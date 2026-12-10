---
title: "Synchronization: locks, semaphores and monitors"
summary: "How concurrent threads share data safely: race conditions, critical sections, mutexes, spinlocks, semaphores, monitors and condition variables, read-write locks, atomics and compare-and-swap, with producer-consumer code."
parent: null
order: 30
level: intermediate
tags: [os, concurrency, locks, threads]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-intro.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-locks.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-sema.pdf
  - https://man7.org/linux/man-pages/man7/futex.7.html
  - https://docs.python.org/3/library/threading.html
  - https://en.cppreference.com/w/cpp/atomic/memory_order
---

## TL;DR

When two or more threads touch the same data and at least one writes, the result can depend on the exact interleaving of their instructions. That bug is a **race condition**. Synchronization primitives (mutexes, spinlocks, semaphores, monitors with condition variables, read-write locks, atomics) force a safe order. Pick the weakest tool that is correct: atomics for one variable, a mutex for a critical section, a condition variable or semaphore to wait for something.

## Explained simply

### The problem, before any jargon

A modern program often runs several **threads**: independent streams of instructions inside one process that share the same memory. Sharing memory is what makes threads fast, and also what makes them dangerous. If two threads update the same variable at the same moment, their steps can interleave in an unlucky order and one update silently disappears. Nothing crashes. The program just gives a wrong answer, sometimes, depending on timing. Run it again and it may be fine.

A bug whose outcome depends on the timing of threads is a **race condition**. **Synchronization** is the set of tools that force threads to take turns (or wait for each other) so the unlucky orders can no longer happen.

### The picture to keep in your head

Picture a small cafe with one single-stall toilet and several customers who need it.

- The toilet is the shared data. The time someone spends inside is a **critical section**: a stretch of code that touches shared data and must not be run by two threads at once.
- A key hangs on a hook by the counter. You take the key before going in and hang it back when you leave. That key is a **mutex** (short for mutual exclusion). Taking it is **lock**; hanging it back is **unlock**. Only the person holding the key may return it, which is called **ownership**. If the key is gone, you sit down and nap until it comes back: the operating system puts a waiting thread to sleep, which is called **blocking**.
- Some customers do not sit down. They stand at the door and try the handle over and over. That is a **spinlock**: the waiting thread loops, burning CPU, instead of sleeping. Fine if the wait is a few seconds, wasteful if it is ten minutes.
- The cafe also has a rack of 3 towels. Anyone can take one if one is there; when the rack is empty you wait until someone returns one. That is a **semaphore**: a counter of available resources, decremented by **wait** and incremented by **signal**. Unlike the key, nobody owns a towel slot, so one person can take and another can return.
- Sometimes you are waiting for a situation rather than a key, such as "a table is free". You tell the host "wake me when a table frees up", give up your seat, and nap. That is a **condition variable**. When the host wakes you, you must look again, because someone may have taken the table first.

The analogy breaks in one useful place: real threads can be paused by the operating system at any instruction, even in the middle of what looks like one line of code. That is the root of the problem.

### Step by step: two threads, one counter

Two threads each run `counter++` once, starting from `counter = 5`. You expect 7. But `counter++` is really three steps: **load** the value into the thread's private register, **add** one, **store** it back.

Without a lock, here is one possible interleaving:

| Step | Thread A | Thread B | counter in memory |
| --- | --- | --- | --- |
| 1 | load 5 into register | | 5 |
| 2 | | load 5 into register | 5 |
| 3 | add: register is 6 | | 5 |
| 4 | | add: register is 6 | 5 |
| 5 | store 6 | | 6 |
| 6 | | store 6 | 6 |

Two increments, final value 6. Thread A's update was overwritten. On a fast machine this might happen once in a million runs, which is why races are so hard to reproduce.

Now wrap the increment in a mutex: `lock(m); counter++; unlock(m);`

1. A calls `lock(m)`. The key is free, so A takes it.
2. B calls `lock(m)`. The key is taken, so B blocks (sleeps).
3. A loads 5, adds to get 6, stores 6, then calls `unlock(m)`.
4. The unlock wakes B, which now takes the key.
5. B loads 6, adds to get 7, stores 7, and unlocks.

Final value 7. The three steps of each increment can no longer interleave with the other thread's steps.

### Where locks come from

A lock cannot be built from ordinary variables alone, because checking "is the key free?" and then taking it is itself two steps that can interleave. CPUs therefore provide **atomic instructions** that do a read and a write as one indivisible step. The most important is **compare-and-swap (CAS)**: "if this memory location still holds the value I expect, replace it with the new value, and tell me whether it worked". A mutex is essentially a CAS on a flag, plus a way to sleep when the CAS fails. For a single counter you can skip the lock and use an **atomic variable** directly (`fetch_add`), which is the cheapest correct tool.

### Waiting for a condition, and why it is a `while`

Suppose a consumer thread must wait until a queue has an item. With a condition variable, the code looks like this:

```python
with lock:
    while len(queue) == 0:
        cond.wait()          # releases the lock, sleeps, re-takes the lock on waking
    item = queue.pop(0)
```

The `while` matters. When the consumer wakes, another consumer may already have taken the item, and systems are also allowed to wake a waiter for no reason (a **spurious wakeup**). So the thread re-checks the condition after every wake-up. Writing `if` instead of `while` is one of the most common concurrency bugs. The producer must add the item and signal under the same lock, otherwise the signal can fire before the consumer has started waiting and be lost (a **lost wakeup**).

### The other tools in one sentence each

- **Read-write lock**: many readers at once, or one writer alone; worth it for data that is read far more than written.
- **Barrier**: N threads wait until all N have arrived, then all continue.
- **Once**: run an initialisation exactly one time, however many threads ask.
- **Lock-free structures**: use CAS in a retry loop instead of locks; fast but subtle, so use a library rather than writing your own.

A rule of thumb: pick the weakest tool that is correct. An atomic for one variable, a mutex for a critical section, a condition variable or semaphore when a thread must wait for something to happen.

### How to spot it

- A total, count or balance is occasionally slightly too low under load: lost updates from an unlocked read-modify-write.
- "Check, then act" code (if the key is not in the map, insert it) run by several threads: the check and the act need to happen under one lock.
- A thread hangs forever waiting: a forgotten `signal`, a lost wakeup, or two threads each holding a lock the other needs (a **deadlock**).
- A bug that disappears when you add print statements or run in a debugger: classic timing-dependent race.
- A limited pool (database connections, worker slots) shared by many threads: a counting semaphore.

## Core idea

### The problem: races and critical sections

A **race condition** is a bug where the outcome depends on the timing of threads. The classic example is `counter++`. It looks like one step but compiles to three: load the value into a register, add one, store it back.

```mermaid
sequenceDiagram
  participant A as Thread A
  participant M as counter = 5
  participant B as Thread B
  A->>M: load 5
  B->>M: load 5
  A->>M: store 6
  B->>M: store 6
  Note over M: two increments, final value 6 not 7
```

A **critical section** is a region of code that touches shared state and must not be run by more than one thread at once. A correct solution to the critical-section problem needs three properties:

1. **Mutual exclusion**: at most one thread inside the critical section.
2. **Progress**: if nobody is inside, a thread that wants in is not blocked forever by threads that do not want in.
3. **Bounded waiting**: a thread that wants in gets in after a bounded number of other threads have entered (no **starvation**).

A **data race** is the narrower, language-level term: two threads access the same memory location concurrently, at least one is a write, and there is no synchronization. In C, C++ and Rust a data race is undefined behaviour (Rust prevents it in safe code); Go and Java define what you may observe but still consider it a bug. A race condition can exist without a data race (for example, check-then-act on a properly locked map done in two separate lock acquisitions).

### Hardware support: atomic instructions

Pure software algorithms (Peterson's algorithm, Lamport's bakery) work on paper but are slow and break on modern CPUs that reorder memory operations. Real locks are built on **atomic read-modify-write instructions**, which the CPU guarantees execute indivisibly:

- **Test-and-set (TAS)**: write 1 to a location and return the old value.
- **Compare-and-swap (CAS)**: "if the location equals `expected`, set it to `new`; report whether it worked". On x86 it is `lock cmpxchg`; on ARM, load-exclusive/store-exclusive pairs (LL/SC), or `CAS` in ARMv8.1 LSE.
- **Fetch-and-add**: atomically add and return the old value (x86 `lock xadd`). Used for ticket locks and counters.

CPUs and compilers also **reorder** memory operations for speed. A **memory model** says what reorderings are visible. In C++/Java/Go/Rust you get ordering guarantees from locks and atomics (for instance `acquire` on lock, `release` on unlock). Plain variables have no such guarantee, which is why "it works on my laptop" races appear on ARM servers.

### Types of synchronization primitives

#### Mutex (mutual exclusion lock)

A **mutex** has two operations: `lock` and `unlock`. Only the owner may unlock. If the lock is held, the caller **blocks**: the OS puts the thread to sleep and runs something else. Modern implementations (Linux **futex**, Windows SRW locks, macOS `os_unfair_lock`) first try an atomic CAS in user space and only call into the kernel when there is contention, so an uncontended lock/unlock costs tens of nanoseconds and no system call.

Variants: **recursive (reentrant) mutex** lets the owner lock again (Java `synchronized`, `RLock` in Python); **error-checking mutex** returns an error on double-lock; **timed mutex** gives up after a timeout (`try_lock_for`, Go `TryLock` since 1.18, use sparingly).

Use when: the critical section is more than a few instructions, or may block (I/O, allocation).

#### Spinlock

A **spinlock** does not sleep; the waiter loops (`while (!CAS(lock, 0, 1)) ;`) burning CPU until the lock is free. It avoids the cost of a context switch (microseconds), so it wins only when the lock is held for a very short time and the holder is guaranteed to be running on another core. On a single core a spinlock is a disaster: the waiter spins until its time slice ends while the holder cannot run.

Improvements: **test-and-test-and-set** (spin on a plain read, CAS only when it looks free, to avoid cache-line ping-pong), **exponential backoff**, **ticket lock** (fetch-and-add a ticket, wait for "now serving" to equal it: fair FIFO order), and **MCS/queue locks** where each waiter spins on its own cache line. The Linux kernel uses spinlocks (ticket, then queued spinlocks) with interrupts disabled for tiny sections; user space usually should not hand-roll them. Hybrid or **adaptive mutexes** spin briefly and then sleep.

Use when: kernel code, interrupt handlers, or lock-free-adjacent code with critical sections of a few dozen instructions.

#### Semaphore

Invented by Dijkstra. A **semaphore** is an integer counter with two atomic operations:

- `wait` / `P` / `down`: if the counter is greater than 0, decrement it; otherwise block.
- `signal` / `V` / `up` / `post`: increment the counter and wake one waiter.

Two flavours:

- **Binary semaphore** (0 or 1): looks like a mutex but has no owner, so one thread can `wait` and another can `signal`. That makes it good for signalling ("data is ready") and bad for protecting data (no ownership checks, no priority inheritance).
- **Counting semaphore**: counts a pool of identical resources (10 database connections, 4 GPU slots) or items in a buffer.

POSIX has unnamed semaphores (`sem_init`, shared between threads or processes) and named semaphores (`sem_open`, shared across unrelated processes).

#### Monitor and condition variable

Semaphores are easy to misuse because the programmer must pair every `wait` with a `signal` correctly. A **monitor** (Hoare, Brinch Hansen) bundles shared data, the procedures that access it, and a lock that is taken automatically on entry. Java's `synchronized` methods and Python's `threading.Condition` are monitor-style.

Inside a monitor, a thread can wait for a **condition** to become true using a **condition variable (CV)** with three operations:

- `wait(cv, lock)`: atomically release the lock and sleep; reacquire the lock before returning.
- `signal(cv)` / `notify`: wake one waiter.
- `broadcast(cv)` / `notifyAll`: wake all waiters.

Two rules that interviewers love:

1. **Always wait in a `while` loop, never an `if`.** Mesa-style monitors (almost every real system: POSIX, Java, Go, C++) only promise the waiter that the condition *might* be true when it wakes: another thread may have consumed it first, and **spurious wakeups** are allowed. Hoare-style monitors (textbook only) hand the lock directly to the signalled thread, so `if` would work, but you cannot rely on that.
2. Signal while holding the lock or right after changing the state, and always change the shared state under the same lock the waiters use. Otherwise you get a **lost wakeup**: the signal fires before the waiter sleeps and is never seen.

#### Read-write lock

A **read-write lock (RW lock)** allows many concurrent readers or one writer. It pays off for read-heavy data with non-trivial read sections (Go `sync.RWMutex`, Java `ReentrantReadWriteLock`, `pthread_rwlock_t`). Design choices: reader preference (writers can starve), writer preference (readers wait), or fair. It is slower than a plain mutex when critical sections are tiny because of extra bookkeeping and cache-line traffic on the shared reader count. Variants: **seqlock** (readers retry if a version counter changed, writers never wait for readers) and **RCU** (read-copy-update, readers take no lock at all, widely used in the Linux kernel).

#### Barrier, latch and other helpers

A **barrier** makes N threads wait until all have arrived (phase-based parallel algorithms). A **countdown latch** lets threads wait until a count reaches zero once. A **once** primitive (`pthread_once`, `sync.Once`) runs initialisation exactly once. These are all built from mutex + condition variable.

#### Atomics and lock-free techniques

An **atomic variable** supports operations such as `fetch_add`, `exchange` and `compare_exchange` that appear indivisible to all threads. For one counter or flag an atomic is faster and simpler than a lock. **Lock-free** data structures (Treiber stack, Michael-Scott queue) use CAS loops: read the current value, compute a new one, and CAS; if another thread changed it, retry. Progress guarantees differ:

- **Blocking**: a stalled thread can stop everyone (locks).
- **Lock-free**: some thread always makes progress.
- **Wait-free**: every thread finishes in a bounded number of steps.

Dangers: the **ABA problem** (value goes A, then B, then A again, so CAS succeeds although the structure changed; fixed with version tags or hazard pointers/epoch reclamation) and subtle memory-ordering bugs. Prefer a well-tested library over writing your own.

### Comparison

| Primitive | Blocks by | Ownership | Best for | Cost when uncontended | Main risk |
| --- | --- | --- | --- | --- | --- |
| Mutex | Sleeping | Yes | General critical sections | Very low (user-space CAS) | Deadlock, priority inversion |
| Spinlock | Busy-waiting | Yes | Tiny sections, kernel | Very low | Burns CPU, bad on one core |
| Binary semaphore | Sleeping | No | Signalling between threads | Low | Misuse as a mutex |
| Counting semaphore | Sleeping | No | Resource pools, bounded buffers | Low | Forgotten `signal` leaks capacity |
| Monitor + CV | Sleeping | Yes (lock) | Waiting for a state change | Low | Lost wakeup, `if` instead of `while` |
| RW lock | Sleeping | Yes | Read-mostly data | Medium | Writer starvation, slower for tiny sections |
| Atomic / CAS | None (retry) | No | One word of shared state | Lowest | ABA, memory ordering |
| RCU / seqlock | None for readers | No | Read-dominated kernel structures | Lowest for reads | Complex, writers pay |

## Example

### 1. The race and its fix (Python)

```python
import threading

counter = 0
lock = threading.Lock()

def work_unsafe(n):
    global counter
    for _ in range(n):
        counter += 1          # load, add, store: not atomic

def work_safe(n):
    global counter
    for _ in range(n):
        with lock:            # critical section
            counter += 1

def run(fn):
    global counter
    counter = 0
    ts = [threading.Thread(target=fn, args=(200_000,)) for _ in range(4)]
    [t.start() for t in ts]; [t.join() for t in ts]
    return counter

print("unsafe:", run(work_unsafe))   # can be < 800000 (depends on CPython version)
print("safe:  ", run(work_safe))     # always 800000
```

Expected: the safe version prints `800000`. The unsafe one may print `800000` on some CPython builds because of the GIL and eval-loop switching, but it is still a race in principle, and it fails readily on free-threaded builds (CPython 3.13+ optional no-GIL mode).

### 2. Bounded producer-consumer with a monitor (Python)

```python
import threading
from collections import deque

class BoundedBuffer:
    def __init__(self, cap):
        self.cap = cap
        self.q = deque()
        self.lock = threading.Lock()
        self.not_full = threading.Condition(self.lock)   # both CVs share one lock
        self.not_empty = threading.Condition(self.lock)

    def put(self, item):
        with self.not_full:                   # acquires the lock
            while len(self.q) == self.cap:    # while, not if
                self.not_full.wait()          # releases lock, sleeps, reacquires
            self.q.append(item)
            self.not_empty.notify()           # wake one consumer

    def get(self):
        with self.not_empty:
            while not self.q:
                self.not_empty.wait()
            item = self.q.popleft()
            self.not_full.notify()
            return item
```

The same structure in TypeScript for Node worker threads would use `Atomics.wait`/`Atomics.notify` on a `SharedArrayBuffer`; on the main event loop you rarely need locks because JavaScript is single-threaded per isolate (see [[nodejs/worker-threads-cluster]]).

### 3. Semaphore version and a CAS spinlock (C)

```c
#include <semaphore.h>
#include <stdatomic.h>
#include <pthread.h>

#define N 8
int buf[N]; int in = 0, out = 0;
sem_t empty_slots, full_slots; pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;

void init(void) { sem_init(&empty_slots, 0, N); sem_init(&full_slots, 0, 0); }

void produce(int x) {
    sem_wait(&empty_slots);            // wait for a free slot
    pthread_mutex_lock(&m);            // protect indices
    buf[in] = x; in = (in + 1) % N;
    pthread_mutex_unlock(&m);
    sem_post(&full_slots);             // announce an item
}
int consume(void) {
    sem_wait(&full_slots);
    pthread_mutex_lock(&m);
    int x = buf[out]; out = (out + 1) % N;
    pthread_mutex_unlock(&m);
    sem_post(&empty_slots);
    return x;
}

// Minimal spinlock with C11 atomics
typedef struct { atomic_flag f; } spin_t;
void spin_lock(spin_t *s)   { while (atomic_flag_test_and_set_explicit(&s->f, memory_order_acquire)) { /* spin */ } }
void spin_unlock(spin_t *s) { atomic_flag_clear_explicit(&s->f, memory_order_release); }
```

Order matters: swapping `sem_wait(&empty_slots)` and `pthread_mutex_lock(&m)` makes a producer sleep on the semaphore while holding the mutex, so consumers can never get in: deadlock (see [[deadlocks]]).

```mermaid
flowchart TD
  A["Need to share data?"] -->|"one word, simple op"| B["Atomic or CAS"]
  A -->|"multi-step update"| C{"Waiting for a condition?"}
  C -->|"no"| D{"Section tiny and holder on another core?"}
  D -->|"yes, kernel or hot path"| E["Spinlock"]
  D -->|"no"| F["Mutex"]
  C -->|"yes, state change"| G["Mutex + condition variable"]
  C -->|"yes, count of resources"| H["Counting semaphore"]
  F --> I{"Mostly reads?"}
  I -->|"yes"| J["RW lock or RCU"]
```

## Pitfalls

- **`if` instead of `while` around `wait`.** Spurious wakeups and stolen conditions break the invariant. Always re-check in a loop.
- **Locking the wrong thing.** Two different mutexes protecting the same data protect nothing. Document which lock guards which data (Go and Java convention: put the mutex next to the fields it protects).
- **Check-then-act across two critical sections** (`if (!map.contains(k)) map.put(k, v)` with separate locking) is still a race. Make the compound action atomic.
- **Holding a lock while doing I/O or calling unknown code** extends contention and invites deadlock. Copy data out under the lock, then work outside.
- **Spinning in user space with more threads than cores**: the lock holder may be descheduled while waiters burn their time slices. Use mutexes or adaptive locks.
- **Using a binary semaphore as a mutex** loses ownership checks and **priority inheritance**, which real-time systems need (see [[deadlocks]] for priority inversion).
- **Assuming plain `volatile` makes things atomic.** In C/C++ `volatile` is not a synchronization tool; in Java `volatile` gives visibility and ordering but `x++` on it is still a race; use `AtomicInteger`.
- **False sharing**: unrelated atomics on the same 64-byte cache line make cores fight over the line. Pad hot counters (see [[cpu-caches-memory-hierarchy]]).

> **Note:** The most reliable concurrency strategy is to share less: message passing (channels, queues), immutable data, and per-thread state avoid most lock bugs. Reach for locks when you must mutate shared state.

## Revision questions

<details>
<summary>What is a race condition, and how does it differ from a data race?</summary>

A race condition is any bug where correctness depends on the relative timing of threads. A data race is the specific case of unsynchronized concurrent access to the same memory location with at least one write. You can have a race condition with no data race (two properly locked steps that should have been one atomic step) and in C/C++ a data race is undefined behaviour.

</details>

<details>
<summary>When would you choose a spinlock over a mutex?</summary>

When the critical section is a handful of instructions, the holder cannot be preempted or is on another core, and the cost of sleeping and waking (a context switch, microseconds) exceeds the expected wait. This is common in kernels and interrupt handlers. In user space, with possible oversubscription, a futex-based or adaptive mutex is the safer choice.

</details>

<details>
<summary>Why must you wait on a condition variable in a while loop?</summary>

Because wake-ups do not guarantee the condition still holds: spurious wakeups are permitted, and in Mesa semantics another thread can run between the signal and the waiter reacquiring the lock and consume the state. The loop re-tests the predicate after every wake-up.

</details>

<details>
<summary>What is the difference between a mutex and a binary semaphore?</summary>

A mutex has an owner: only the thread that locked it may unlock it, which allows recursion checks, ownership diagnostics and priority inheritance. A binary semaphore has no owner, so any thread can signal it, which suits signalling between threads but not protecting data.

</details>

<details>
<summary>Explain compare-and-swap and the ABA problem.</summary>

CAS atomically sets a location to a new value only if it currently equals an expected value, returning success or failure. It underlies lock-free algorithms via retry loops. ABA occurs when the location changes A to B and back to A between a thread's read and its CAS; CAS succeeds although the surrounding structure changed (for example a popped and re-pushed node). Mitigations are version-tagged pointers, hazard pointers or epoch-based reclamation.

</details>

<details>
<summary>How does a futex-based mutex avoid system calls?</summary>

The lock word lives in user memory. Lock and unlock first try an atomic CAS there; only if the lock is contended does the thread call `futex(FUTEX_WAIT)` to sleep, and the unlocker call `futex(FUTEX_WAKE)` if there are waiters. The uncontended path never enters the kernel.

</details>

## Related

- [[deadlocks]] for what goes wrong when locks are combined
- [[classic-sync-problems]] for worked solutions with semaphores and monitors
- [[threads]] for the entities that need synchronizing
- [[cpu-caches-memory-hierarchy]] for cache coherence, false sharing and memory ordering
- [[dbms/concurrency-control]] for the same ideas applied to database transactions
- [[software-engineering/concurrency-concepts]] for the application-level view
- [[golang/sync-package]] for Go's mutexes, WaitGroups and atomics
- [[python/threading-multiprocessing]] for Python's GIL and threading primitives
