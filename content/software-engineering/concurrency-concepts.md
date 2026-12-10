---
title: "Concurrency concepts for engineers"
summary: "The ideas behind concurrent programs: concurrency vs parallelism, races, atomicity, locks vs lock-free, memory models, and the main models (threads, async, actors, CSP) with their trade-offs and failure modes."
parent: null
order: 80
level: advanced
tags: [concurrency, parallelism, threads]
updated: 2026-12-09
sources:
  - https://go.dev/ref/mem
  - https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html
  - https://en.cppreference.com/w/cpp/atomic/memory_order
  - https://www.erlang.org/doc/system/conc_prog.html
  - https://www.cs.cmu.edu/~crary/819-f09/Hoare78.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-intro.pdf
---

## TL;DR

**Concurrency** is structuring a program as independently progressing tasks; **parallelism** is running them at the same instant on multiple cores. Bugs appear when tasks share mutable state: **race conditions**, **deadlocks**, **visibility** problems. The toolbox is: avoid sharing (immutability, message passing), make operations **atomic**, use **locks** or **lock-free** structures with care, and understand the **memory model** of your language. Threads, async/await, actors and CSP channels are different answers to the same problem.

## Explained simply

### The problem, before any jargon

A web server handles thousands of requests a second. Most of each request is spent waiting: for the database, for another service, for the disk. If the server handled one request completely before starting the next, the CPU would sit idle most of the time and users would queue. So programs are split into several **tasks** that make progress independently, and the computer switches between them or runs them side by side.

That speed has a price. As soon as two tasks can touch the same piece of data, the order in which their steps happen starts to matter, and that order changes from run to run. Code that passes every test can lose money once a month in production. Concurrency is the study of splitting work into tasks **and** keeping shared data correct while you do it.

### The picture to keep in your head

Picture a bank branch with clerks and one shared ledger book.

- Each clerk is a **thread**: a worker that runs its own list of steps but shares the branch's ledger (a process's memory). A whole separate branch with its own ledger is a **process**.
- One clerk who starts a task, notices the printer is slow, and serves the next customer while waiting is **async** code. A single worker juggles many waiting jobs. That is **concurrency**: dealing with many things at once.
- Several clerks writing at the same moment at different desks is **parallelism**: doing many things at once, which needs several CPU cores.
- A rule that only the clerk holding the single ledger pen may write is a **lock** (or **mutex**, short for mutual exclusion). The lines of work done while holding the pen are the **critical section**.
- A clerk who writes "add 50 only if the balance still says 100, otherwise tell me" is using **compare-and-swap (CAS)**, a single hardware instruction that checks and updates in one indivisible step. Code built from such steps instead of locks is **lock-free**.
- Giving each clerk a private ledger and letting customers pass notes between clerks is the **actor model**. Clerks passing notes through a fixed hatch, where the hatch is the thing you name, is **CSP** (Communicating Sequential Processes), the model Go's channels follow.

Where the picture misleads: real computers also have private caches per core and reorder instructions for speed, so a clerk might see another clerk's note late or in a surprising order. That is the **visibility** and **ordering** problem covered below.

### Step by step: two threads lose an update

`count++` looks like one action, but the machine does three: read the value, add one, write it back. Two threads each run `count++` once, starting from `count = 0`.

| Step | Thread A | Thread B | `count` in memory |
| --- | --- | --- | --- |
| 1 | reads 0 | | 0 |
| 2 | | reads 0 | 0 |
| 3 | computes 0 + 1 = 1 | | 0 |
| 4 | | computes 0 + 1 = 1 | 0 |
| 5 | writes 1 | | 1 |
| 6 | | writes 1 | 1 |

Expected 2, got 1. This is a **race condition**: the result depends on timing. Because both threads touched the same memory with no coordination and at least one wrote, it is also a **data race**. If thread A had finished all three steps before B started, the answer would be 2, which is why the bug hides in testing.

Now add a lock. Thread A takes the lock, does read-add-write (count becomes 1), releases. Thread B was waiting at the lock; it now reads 1, writes 2, releases. Always 2. The cost is that B sat idle while waiting. With an atomic "fetch-and-add" instruction instead, the hardware does read-add-write as one indivisible step, so the result is also always 2, with no lock.

The same shape appears outside memory: "if the username does not exist, insert it" run by two requests at once can create two accounts. That is **check-then-act**, and the fix is the same idea (make the check and the action one atomic step, for example a unique constraint in the database).

### The three guarantees you need

1. **Atomicity**: nobody can see an operation half-done. The lock or the atomic instruction gives this.
2. **Visibility**: when thread A writes, thread B actually sees the new value, not a stale copy in its core's cache.
3. **Ordering**: B sees A's writes in the order A made them. Compilers and CPUs reorder instructions when they think nobody can tell.

A language's **memory model** is the rulebook that says which tools (locks, channels, atomics, Java's `volatile`) guarantee visibility and ordering. The simple rule: if you use your language's mutex, channel or default atomics correctly, all three come with it.

### What goes wrong with locks

- **Deadlock**: clerk 1 holds ledger X and waits for ledger Y; clerk 2 holds Y and waits for X. Both wait forever. The standard cure is to always take locks in the same global order (for example, lower account id first).
- **Contention**: if every task needs the same lock, they queue and adding threads stops helping.
- **Starvation**: an unlucky thread keeps losing the race for the lock and never runs.

Also keep in mind **Amdahl's law**: if 10% of the work must run one step at a time, no number of cores can make the whole job more than 10 times faster.

### The models in one sentence each

- **Threads and locks**: share memory and guard it; fast and universal, easy to get wrong.
- **Async / event loop** (JavaScript, Python asyncio): one thread switches tasks only at `await`, so many races vanish, but one heavy calculation freezes everything.
- **Actors** (Erlang, Akka): no shared memory at all, only messages to a named mailbox.
- **CSP** (Go): tasks meet at channels; "share memory by communicating".
- **Immutability**: data that never changes can be shared freely.

Pick by workload: **I/O-bound** work (waiting on network or disk) needs concurrency, often async; **CPU-bound** work (compression, image processing) needs parallelism across cores.

### How to spot it

- A counter, total or cache that is "sometimes a bit off" under load.
- "If not exists, create" logic without a lock or unique constraint.
- A service that hangs with low CPU and every thread waiting: likely deadlock.
- A Node or asyncio server where one slow endpoint makes every request slow: a blocked event loop.
- A queue between producer and consumer with no size limit, which hides overload until memory runs out.
- Use race detectors (`go run -race`, ThreadSanitizer) and stress tests, because a race may only show up once in thousands of runs.

## Core idea

### Concurrency vs parallelism vs async

- **Concurrency**: dealing with many things at once (design). A single-core machine can be concurrent by interleaving tasks.
- **Parallelism**: doing many things at once (execution). Needs multiple cores.
- **Asynchronous** (non-blocking) code: start an operation and continue; get notified when done. Great for I/O-bound work; a single thread can juggle thousands of waiting connections (see [[operating-systems/io-models]]).
- **CPU-bound** work (compression, ML inference) needs parallelism; **I/O-bound** work (HTTP, DB) needs concurrency.
- **Throughput** is work per second; **latency** is time for one piece. More threads can raise throughput and also raise latency.

Amdahl's law bounds the gain: if a fraction `s` of work is serial, speed-up is at most `1/s` no matter how many cores. With 10% serial work, the cap is 10x.

### Processes, threads, tasks

A **process** has its own memory; a **thread** shares its process's memory and has its own stack; a **green thread / goroutine / coroutine** is scheduled by a runtime on top of OS threads, cheap enough to create in the millions (see [[operating-systems/threads]] and [[golang/goroutines-and-channels]]). Sharing memory is what makes threads fast and dangerous.

### Race conditions and data races

A **race condition** is a bug where the result depends on the timing of operations. A **data race** is the specific case of two threads accessing the same memory without synchronisation, at least one writing. In C, C++, Rust (safe) and Go, data races are undefined or detectable errors; Java defines their behaviour weakly; JavaScript avoids them by being single-threaded per realm (except SharedArrayBuffer and workers).

The classic example is `count++`, which is three steps: read, add, write.

```mermaid
sequenceDiagram
  participant A as Thread A
  participant M as Memory count=0
  participant B as Thread B
  A->>M: read 0
  B->>M: read 0
  A->>M: write 1
  B->>M: write 1
  Note over M: expected 2, got 1 (lost update)
```

Higher-level races exist without data races: **check-then-act** (`if not exists then insert`), **read-modify-write** across a database and application, and **time-of-check to time-of-use (TOCTOU)**. See [[backend/transactions-isolation]] for the database version.

### Atomicity, visibility, ordering

Three separate guarantees:

1. **Atomicity**: an operation appears to happen indivisibly (no one sees it half-done). Hardware gives atomic read/write of word-sized values and instructions such as **compare-and-swap (CAS)** and fetch-and-add.
2. **Visibility**: when one thread's write becomes visible to another. CPU caches and store buffers can delay it (see [[operating-systems/cpu-caches-memory-hierarchy]]).
3. **Ordering**: compilers and CPUs reorder instructions for speed. Without synchronisation another thread may observe writes in a different order than program order.

A **memory model** specifies which reorderings are allowed and which synchronisation gives a **happens-before** relationship (if A happens-before B, B sees A's effects). Examples: the Java Memory Model (`volatile`, `synchronized`, `final` fields), the C++11 model (`std::atomic` with `memory_order_relaxed`, `acquire`, `release`, `seq_cst`), the Go memory model (channel send happens-before the matching receive; mutex unlock happens-before the next lock). Safe default: use the language's mutex, channel or sequentially consistent atomics; reach for relaxed orderings only with expert review.

### Locks and their variants

A **mutex** (mutual exclusion lock) lets one thread at a time into a **critical section**.

| Primitive | What it does | Use for |
| --- | --- | --- |
| Mutex | Exclusive access | Protect shared state |
| Reentrant mutex | Same thread may re-lock | Recursive code (use sparingly) |
| Read-write lock | Many readers or one writer | Read-heavy data |
| Spinlock | Busy-waits instead of sleeping | Very short critical sections in kernels |
| Semaphore | Counter allowing N holders | Limit concurrency, pools |
| Condition variable | Wait until a condition holds | Producer-consumer |
| Barrier / latch | Wait for N tasks | Phases, startup |
| Monitor | Lock plus condition variables bundled with data | Java `synchronized`, `wait`/`notify` |
| Optimistic lock / version check | Detect conflicting writes at commit | DB rows, caches |

Lock hazards:

- **Deadlock**: threads wait for each other forever. Four conditions (Coffman): mutual exclusion, hold and wait, no preemption, circular wait. Break one; the usual fix is a **global lock ordering** or `tryLock` with timeout (see [[operating-systems/deadlocks]]).
- **Livelock**: threads keep reacting to each other and make no progress.
- **Starvation**: a thread never gets the lock; fairness policies help.
- **Priority inversion**: a low-priority thread holds a lock a high-priority one needs.
- **Contention**: many threads queue on one lock, throughput collapses. Shrink critical sections, shard locks, or avoid sharing.

### Lock-free and wait-free

A **lock-free** algorithm guarantees that some thread always makes progress even if others are suspended; **wait-free** guarantees every thread finishes in bounded steps. They are built from CAS loops:

```text
loop:
  old = load(x)
  new = f(old)
  if CAS(x, old, new) succeeded: done
  else retry
```

Benefits: no deadlock, no priority inversion, good scalability. Costs: complexity, the **ABA problem** (value changes A to B back to A, CAS cannot tell), memory reclamation difficulty, and retries under contention. Use well-tested library structures (`ConcurrentHashMap`, `java.util.concurrent.atomic`, crossbeam, `sync/atomic`) rather than writing your own.

### Concurrency models

| Model | Idea | Strengths | Weaknesses | Seen in |
| --- | --- | --- | --- | --- |
| **Threads and locks** | Shared memory, mutual exclusion | Direct, fast, universal | Easy to get wrong, hard to compose | Java, C++, Python threading |
| **Async / event loop** | One thread multiplexes non-blocking I/O with callbacks or `await` | Cheap I/O concurrency, no data races on one thread | CPU-bound work blocks everything; colored functions | JavaScript, Python asyncio, Rust tokio |
| **Actor model** | Isolated actors with private state talk by asynchronous messages; each processes one message at a time | No shared state, location transparent, fault isolation via supervision | Message ordering, mailbox growth, debugging | Erlang/Elixir, Akka, Orleans |
| **CSP (Communicating Sequential Processes)** | Independent processes communicate via synchronous or buffered channels | Clear data flow, `select` on multiple channels | Deadlock on channels, goroutine leaks | Go, Clojure core.async |
| **Software transactional memory (STM)** | Memory changes grouped in atomic transactions with retry | Composable, no manual locks | Overhead, side effects forbidden | Haskell, Clojure |
| **Data parallelism** | Same operation on many items | Easy speed-up for pure work | Needs independent data | OpenMP, `parallel streams`, SIMD, GPU |
| **Fork-join / work stealing** | Split work recursively, idle workers steal tasks | Good CPU utilisation | Needs divisible work | Java ForkJoinPool, Rayon |
| **Immutability and persistent data** | Never mutate shared data; copy-on-write | Race-free by construction | Allocation cost | Clojure, Scala, Rust ownership |

The actor and CSP difference: actors name the receiver (send to an address, asynchronous mailbox); CSP names the channel (anonymous processes meet at a channel, often synchronous). Go's slogan: share memory by communicating, do not communicate by sharing memory (see [[golang/concurrency-patterns]] and [[golang/sync-package]]).

### Async vs parallel in practice

JavaScript and Python's asyncio run on one thread: `await` yields at I/O so many tasks interleave, and there is no preemption inside a synchronous stretch, so many races disappear but a single heavy loop starves everything (see [[nodejs/event-loop]] and [[python/asyncio]]). Python's GIL prevents threads from running Python bytecode in parallel in standard CPython, so use processes for CPU-bound work ([[python/threading-multiprocessing]]); free-threaded builds exist from Python 3.13 as an experimental option and are maturing in later releases. Java 21 added **virtual threads**, making thread-per-request viable again for I/O-bound servers.

### Patterns for safe concurrency

- **Confinement**: keep data owned by one thread or task; pass ownership via a queue.
- **Immutability**: share only data that never changes.
- **Producer-consumer with a bounded queue**: gives **backpressure** so fast producers do not exhaust memory.
- **Thread pools and worker pools** with limited size.
- **Idempotent operations** and **optimistic concurrency** with version columns for distributed state (see [[system-design/idempotency-exactly-once]]).
- **Structured concurrency**: tasks have a scope and parent; when the scope exits, children are finished or cancelled (Kotlin coroutines, Java structured concurrency previews, Python `asyncio.TaskGroup`, Trio).
- **Cancellation and timeouts** everywhere ([[golang/context]]).

## Example

### Example 1: race and fix (Python threads)

```python
import threading

count = 0
lock = threading.Lock()

def unsafe(n):
    global count
    for _ in range(n):
        count += 1             # read, add, write: not atomic

def safe(n):
    global count
    for _ in range(n):
        with lock:             # only one thread in the critical section
            count += 1

def run(fn):
    global count
    count = 0
    ts = [threading.Thread(target=fn, args=(200_000,)) for _ in range(4)]
    [t.start() for t in ts]; [t.join() for t in ts]
    return count

print(run(unsafe))  # can be less than 800000 (interpreter-dependent)
print(run(safe))    # always 800000
```

The unsafe total varies by interpreter version and timing; the point is it is not guaranteed.

### Example 2: lock-free counter and deadlock avoidance (TypeScript, Node worker threads)

```ts
// Shared memory between worker threads uses Atomics for atomic ops
const shared = new SharedArrayBuffer(4);
const counter = new Int32Array(shared);

function increment() {
  Atomics.add(counter, 0, 1);      // atomic fetch-and-add, no lock needed
}

// Consistent lock ordering avoids deadlock (pseudo-API):
async function transfer(a: Account, b: Account, amt: number) {
  const [first, second] = a.id < b.id ? [a, b] : [b, a]; // always lock lower id first
  await first.mutex.run(() =>
    second.mutex.run(() => { a.balance -= amt; b.balance += amt; })
  );
}
```

### Example 3: CSP-style producer-consumer with backpressure (Go)

```go
package main

import ("fmt"; "sync")

func main() {
    jobs := make(chan int, 4) // bounded buffer: producer blocks when full
    var wg sync.WaitGroup
    for w := 0; w < 3; w++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            for j := range jobs { // exits when channel is closed
                _ = j * j
            }
        }(w)
    }
    for i := 0; i < 20; i++ { jobs <- i }
    close(jobs)
    wg.Wait()
    fmt.Println("done")
}
```

Running with `go run -race .` would report any data race.

## Pitfalls

- **Assuming `count++` or `x = x + 1` is atomic.** It is not; use atomics or a lock.
- **Check-then-act without a lock.** `if not exists: create` races; use an atomic operation, unique constraint, or lock.
- **Holding locks across I/O or callbacks.** Long hold times and re-entrancy cause stalls and deadlock. Copy data out, release, then call out.
- **Inconsistent lock order.** The root cause of most deadlocks; define and document one global order.
- **Goroutine or task leaks.** Tasks blocked forever on a channel or await keep memory and handles. Always pair with cancellation and timeouts.
- **Unbounded queues.** They hide overload until memory runs out. Bound them and apply backpressure.
- **Double-checked locking without proper memory semantics.** Broken in old Java; needs `volatile` or an initialisation holder.
- **Blocking the event loop.** One CPU-heavy callback freezes all async tasks; offload to workers.
- **Believing testing proves correctness.** Races are timing dependent. Use race detectors (Go `-race`, ThreadSanitizer), stress tests and model checking (TLA+).

> **Note:** The best concurrency bug is the one designed out. Prefer immutable data, confinement and message passing, and reach for locks and atomics only where sharing is unavoidable.

## Revision questions

<details>
<summary>What is the difference between concurrency and parallelism?</summary>

Concurrency is about structuring a program as multiple tasks that can make progress independently, possibly interleaved on one core. Parallelism is literally executing multiple tasks at the same time on multiple cores. You can have concurrency without parallelism (an event loop) and parallelism without much concurrency structure (SIMD on one task).

</details>

<details>
<summary>What is a race condition versus a data race? Can you have one without the other?</summary>

A data race is unsynchronised conflicting access to the same memory (one write) by multiple threads. A race condition is any bug where correctness depends on timing. You can have a race condition without a data race, for example two correctly locked operations in the wrong logical order (check-then-act across two critical sections), or races between processes via a database.

</details>

<details>
<summary>Name the four conditions for deadlock and how to prevent it.</summary>

Mutual exclusion, hold and wait, no preemption, circular wait. Break one: acquire locks in a fixed global order (no circular wait), acquire all at once or use `tryLock` with timeout and backoff (no hold and wait), or use lock-free or message passing to avoid mutual exclusion.

</details>

<details>
<summary>How does a compare-and-swap loop work, and what is the ABA problem?</summary>

CAS atomically sets a location to a new value only if it still equals an expected old value. A loop reads, computes, and retries if CAS fails. ABA: the value changes A to B and back to A, so CAS succeeds although state changed in between, which can corrupt structures like lock-free stacks. Mitigate with version tags or hazard pointers.

</details>

<details>
<summary>Compare the actor model and CSP.</summary>

Both avoid shared memory by message passing. Actors are named entities with private state and an asynchronous mailbox; you send to an address (Erlang, Akka) and supervision handles failure. CSP uses anonymous processes communicating over first-class channels, often synchronous or bounded, with `select` (Go). Actors suit distributed, fault-tolerant systems; CSP suits in-process pipelines.

</details>

<details>
<summary>Why is a happens-before relationship important in a memory model?</summary>

Compilers and CPUs reorder and cache writes, so without synchronisation one thread may never or out of order see another's writes. Happens-before, created by locks, volatile or atomic operations, and channel operations, guarantees that everything before the synchronising action is visible after it. Programs free of data races under the model behave as if sequentially consistent.

</details>

## Related

- [[operating-systems/threads]] for how threads and the scheduler work
- [[operating-systems/synchronization]] for mutexes and semaphores at OS level
- [[operating-systems/deadlocks]] for deadlock theory
- [[golang/concurrency-patterns]] and [[golang/goroutines-and-channels]] for CSP in practice
- [[nodejs/event-loop]] for the async single-threaded model
- [[backend/transactions-isolation]] for races in databases
- [[testing-strategy]] for testing flaky concurrent code
