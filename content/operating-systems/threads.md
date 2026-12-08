---
title: "Threads and concurrency models"
summary: "Threads share one address space and run concurrently inside a process: threads vs processes, kernel vs user threads, M:N models, goroutines, async event loops, thread pools and the real cost of context switches."
parent: processes
order: 10
level: intermediate
tags: [os, threads, concurrency, performance]
updated: 2026-12-08
sources:
  - https://man7.org/linux/man-pages/man7/pthreads.7.html
  - https://man7.org/linux/man-pages/man2/clone.2.html
  - https://go.dev/src/runtime/HACKING
  - https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-intro.pdf
---

## TL;DR

A **thread** is an independent flow of execution inside a process. All threads of a process share its memory, open files and heap, but each has its own stack and registers. Threads let you use many CPU cores and overlap waiting with work, but shared memory introduces races (see [[synchronization]]). Threads can be managed by the kernel (1:1 model, the norm), by a language runtime (user-level or green threads, goroutines, virtual threads, M:N), or replaced by an event loop (async I/O). Choose based on whether the work is CPU-bound or I/O-bound and how many concurrent tasks you need.

## Core idea

### What a thread owns and shares

| Per-thread (private) | Shared by all threads in the process |
| --- | --- |
| Program counter and CPU registers | Code (text) and global data |
| Stack (local variables, call frames) | Heap |
| Thread ID, scheduling priority | Open file descriptors, sockets |
| Signal mask, `errno`, thread-local storage (TLS) | Signal handlers, working directory |
| Stack-protector canary | Process ID, user ID |

On Linux a thread is a `task_struct` created with `clone()` and flags (`CLONE_VM | CLONE_FILES | CLONE_SIGHAND | CLONE_THREAD`...) that say "share memory, files and signal handlers with the creator". A process is the same call without sharing flags. So to the Linux scheduler there are only **tasks**; "thread" and "process" differ in what they share. The POSIX threads API (**pthreads**) is implemented on top by NPTL in glibc.

```mermaid
flowchart LR
  subgraph P["One process"]
    direction TB
    SH["Shared: code, heap, globals, file descriptors"]
    T1["Thread 1: stack + registers"]
    T2["Thread 2: stack + registers"]
    T3["Thread 3: stack + registers"]
    T1 --> SH
    T2 --> SH
    T3 --> SH
  end
```

### Why use threads

- **Parallelism**: use multiple cores for CPU-heavy work (image processing, simulations).
- **Concurrency over I/O**: while one thread waits on a database or network, others make progress.
- **Responsiveness**: keep a UI thread free while a worker does slow work.
- **Cheap sharing**: threads read the same data structures without copying or serializing through IPC (see [[ipc]]).

**Concurrency** means managing many tasks at once (possibly interleaved on one core). **Parallelism** means literally running tasks at the same instant on different cores. You can have concurrency without parallelism (one core, time-sliced).

### Processes vs threads

| | Process | Thread |
| --- | --- | --- |
| Memory | Private address space | Shared with siblings |
| Creation cost | Higher (new page tables, COW setup) | Lower (reuses address space) |
| Communication | IPC: pipes, sockets, shared memory | Direct memory access plus locks |
| Isolation | A crash or memory bug stays inside | A segfault or corruption affects the whole process |
| Context switch | Switches address space (TLB effects) | Same address space: cheaper |
| Typical use | Isolation, security, many services (Chrome tabs, PostgreSQL backends) | Parallel work in one app (JVM, game engines) |

### Threading models

How do user-visible threads map onto kernel-schedulable entities?

#### 1:1 (kernel-level threads)

Each user thread is one kernel thread. The kernel schedules them across cores, and a blocking syscall blocks only that thread. **Examples**: Linux NPTL, Windows threads, macOS, Java platform threads (before and alongside virtual threads), Rust `std::thread`. **Downsides**: each costs kernel memory and a stack (default 8 MiB of virtual address space on Linux; 1 MiB on Windows and 512 KiB to 1 MiB for Java), so tens of thousands strain a system. **Use when**: the default for CPU-bound work and a modest number of threads.

#### N:1 (user-level / green threads)

Many user threads multiplexed on one kernel thread by a library. Context switches are cheap (no kernel entry), but they cannot use multiple cores, and one blocking syscall blocks all. **Examples**: old Java "green threads", early Ruby 1.8, Python generators/coroutines in a single loop (conceptually). **Use when**: a single-core embedded environment or cooperative designs.

#### M:N (hybrid)

M user-level tasks scheduled on N kernel threads by a runtime scheduler. Gets cheap tasks plus multicore parallelism. Harder to build: when a task blocks in a syscall, the runtime must hand the kernel thread's other work to another thread.

- **Go**: **goroutines** scheduled by the Go runtime using the **G-M-P** model: G (goroutine), M (OS thread, "machine"), P (logical processor with a local run queue; the number of Ps defaults to `GOMAXPROCS`, equal to the number of CPUs). Goroutines start with a small stack (about 2 KiB, growable and shrinkable), so hundreds of thousands are practical. If a goroutine blocks in a syscall, its P is handed to another M. Since Go 1.14 the scheduler is **asynchronously preemptible** via signals. Idle Ps **steal work** from others' queues. See [[golang/goroutines-and-channels]].
- **Java 21+ virtual threads** (Project Loom, final in Java 21): lightweight threads scheduled onto a pool of carrier (platform) threads; blocking calls park the virtual thread so the carrier is reused.
- **Erlang/Elixir** processes on the BEAM: millions of isolated lightweight processes, preemptive via reduction counting.
- **Rust async** tasks (Tokio) and **Kotlin coroutines** are similar in spirit (cooperative, on a thread pool).

#### Async event loop (single thread, non-blocking)

One thread waits on many I/O sources using `epoll` and runs callbacks when they are ready, never blocking. **Examples**: Node.js (libuv), nginx, Python `asyncio`, Redis's command processing. It scales to tens of thousands of connections with tiny memory but only uses one core per loop, and any long CPU task or blocking call stalls everyone. See [[io-models]] and [[nodejs/event-loop]].

| Model | Memory per task | Uses multiple cores | Blocking call effect | Examples |
| --- | --- | --- | --- | --- |
| 1:1 kernel threads | ~100 KiB to MiB (stack committed lazily) | Yes | Blocks one thread | C/C++, Java platform threads, Rust threads |
| N:1 green threads | Small | No | Blocks all | Legacy green threads |
| M:N runtime | ~2 KiB (Go) | Yes | Runtime compensates | Go, Java virtual threads, BEAM |
| Async event loop | Bytes to KiB per connection | One per loop (run several loops) | Stalls the loop | Node.js, nginx, asyncio |
| Multi-process | Full process | Yes | Isolated | PostgreSQL, Apache prefork, Gunicorn workers |

### Thread lifecycle and states

```mermaid
stateDiagram-v2
  [*] --> New
  New --> Runnable: start
  Runnable --> Running: scheduled
  Running --> Runnable: time slice ends
  Running --> Blocked: wait on lock or I/O
  Blocked --> Runnable: signalled
  Running --> Terminated: return or exit
  Terminated --> [*]: joined
```

A thread that finishes but is never **joined** (or detached) leaks its resources, like a zombie process.

### Thread pools

Creating a thread per task is expensive and unbounded. A **thread pool** keeps a fixed set of worker threads that pull tasks from a queue.

```mermaid
flowchart LR
  C["Clients and tasks"] --> Q["Bounded task queue"]
  Q --> W1["Worker 1"]
  Q --> W2["Worker 2"]
  Q --> W3["Worker N"]
  W1 --> R["Results or side effects"]
  W2 --> R
  W3 --> R
```

Sizing rules of thumb (starting points, then measure):

- **CPU-bound** tasks: about the number of cores (or cores + 1).
- **I/O-bound** tasks: cores x (1 + wait time / compute time). If a task waits 90 ms for each 10 ms of CPU, that is cores x 10.
- Always bound the queue, and decide a policy when full (block the caller, reject, drop oldest, run in the caller thread as Java's `CallerRunsPolicy` does).
- Separate pools for different workloads (bulkheads) so slow downstream calls cannot starve fast ones.

Examples: Java `ExecutorService`, Python `concurrent.futures.ThreadPoolExecutor`, .NET `ThreadPool`, Node's libuv pool (default 4 threads for fs, DNS lookups, crypto), Go worker pools with channels.

### Context switching cost

A **context switch** is when the CPU stops running one thread and starts another. Steps: enter the kernel (timer interrupt or blocking syscall), save registers, pick the next thread ([[cpu-scheduling]]), restore its registers and return to user mode. Costs:

- **Direct**: roughly 1 to 5 microseconds for a kernel thread switch on modern Linux hardware (illustrative; measure with `perf bench sched pipe`). A switch between threads of the same process avoids switching page tables; a switch between processes changes the address space and may flush TLB entries (mitigated by PCID tags).
- **Indirect (usually larger)**: the new thread finds cold CPU caches and TLB, so its first microseconds run slowly (see [[cpu-caches-memory-hierarchy]]).
- **Goroutine or green thread switch**: about 100 to 300 ns, because it happens in user space and saves only a few registers.
- **Too many runnable threads** (thousands per core) makes switching and cache thrash dominate. Watch `vmstat` column `cs` and `pidstat -w` for voluntary vs involuntary switches. High voluntary switches indicate blocking (I/O, locks); high involuntary indicates CPU contention.

### Thread safety essentials

Because memory is shared, any two threads touching the same variable, where at least one writes, create a **data race** unless synchronized. Tools: mutexes, semaphores, atomics, read-write locks ([[synchronization]]), message passing (Go channels, actor mailboxes), and immutable data. **Thread-local storage** gives each thread its own copy of a variable (`thread_local` in C++, `threading.local` in Python, `ThreadLocal` in Java). Functions are **thread-safe** if concurrent calls are safe; **reentrant** if they can be interrupted and called again safely (no static state).

A language-level wrinkle: CPython's **GIL** (global interpreter lock) lets only one thread run Python bytecode at a time, so threads help I/O-bound code but not CPU-bound code; use processes for that (see [[python/threading-multiprocessing]]). CPython 3.13 introduced an experimental free-threaded build (PEP 703); check your version before relying on it. Node.js has worker threads for CPU work ([[nodejs/worker-threads-cluster]]).

## Explained simply

A process is a house. Threads are people living in it. They share the kitchen, fridge and living room (memory), so passing a message is easy: just leave a note on the table. But two people reaching for the last egg at the same moment is a problem (a race), so they need house rules (locks). Each person has their own bedroom and private thoughts (stack and registers).

If you want strict privacy you build separate houses (processes) and communicate by phone (IPC). Goroutines are like having thousands of tiny helpers who each need just a sticky note of space, and a smart house manager (the Go runtime) assigns them to whichever real people (OS threads) are free. An event loop is one very fast waiter who never stands still waiting for a single table, and instead checks every table in turn.

## Example

### 1. Threads sharing memory, with and without a lock (Python)

```python
import threading

counter = 0
lock = threading.Lock()

def work(n, use_lock):
    global counter
    for _ in range(n):
        if use_lock:
            with lock:                 # critical section protected
                counter += 1
        else:
            counter += 1               # read-modify-write is not atomic

def run(use_lock):
    global counter
    counter = 0
    ts = [threading.Thread(target=work, args=(200_000, use_lock)) for _ in range(4)]
    [t.start() for t in ts]
    [t.join() for t in ts]             # wait for all threads
    return counter

print("no lock:", run(False))          # often < 800000 on some versions/builds
print("lock:   ", run(True))           # always 800000
```

Whether the unlocked version loses updates depends on the Python version (the interpreter's switching behaviour changes between releases and in the free-threaded build), but `counter += 1` is never guaranteed atomic. The lock makes the answer correct everywhere.

### 2. Thread pool for I/O-bound work (Python)

```python
from concurrent.futures import ThreadPoolExecutor
import time

def fetch(i):
    time.sleep(1)                      # stand-in for a network call
    return i * i

start = time.perf_counter()
with ThreadPoolExecutor(max_workers=10) as pool:
    results = list(pool.map(fetch, range(10)))
print(results, f"{time.perf_counter() - start:.1f}s")
# [0, 1, 4, ..., 81] 1.0s   (sequential would take 10s)
```

### 3. Goroutines are cheap (Go)

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var wg sync.WaitGroup
	var mu sync.Mutex
	total := 0
	for i := 1; i <= 100000; i++ { // 100,000 goroutines is fine; 100,000 OS threads is not
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			mu.Lock()
			total += n
			mu.Unlock()
		}(i)
	}
	wg.Wait()
	fmt.Println(total) // 5000050000
}
```

### 4. Seeing threads and context switches on Linux

```bash
$ ps -L -o pid,tid,psr,stat,comm -p $(pgrep -n java) | head -4   # TID per thread, PSR = CPU
$ cat /proc/$(pgrep -n java)/status | grep -E "Threads|ctxt"
Threads:                  54
voluntary_ctxt_switches:  81230
nonvoluntary_ctxt_switches: 1204
$ pidstat -w -t -p $(pgrep -n java) 1 3     # per-thread switches per second (sysstat package)
```

## Pitfalls

- **Unbounded thread creation.** One thread per request collapses under load (memory, scheduling). Use pools, queues with limits, or async I/O.
- **Sizing pools by guesswork.** CPU-bound work with more threads than cores only adds switching; blocking work with too few threads leaves cores idle. Measure and size per workload.
- **Data races dressed as "works on my machine".** Races depend on timing and CPU architecture; use race detectors (Go `-race`, ThreadSanitizer, Java `jcstress`).
- **Blocking the event loop.** One synchronous CPU task or blocking call in Node or `asyncio` freezes every connection. Offload to workers or processes.
- **Using threads for CPU-bound Python.** The GIL prevents parallel bytecode execution in standard CPython builds; use `multiprocessing` or native extensions.
- **Forking in threaded programs.** Only the forking thread survives in the child and locks held by other threads stay held; prefer `exec` immediately or `spawn`.
- **Leaking threads.** Unjoined, undetached or never-ending threads (and goroutines blocked forever on a channel) accumulate; always give them an exit condition (cancellation, `context`).
- **Assuming more threads is faster.** Past core count, throughput usually plateaus or drops because of lock contention and cache misses (Amdahl's law: the serial fraction limits speedup to 1 / (s + (1 - s)/N)).

> **Note:** Virtual or green threads make blocking-style code scale, but they do not remove data races. They also do not help CPU-bound code beyond the number of cores.

## Revision questions

<details>
<summary>What is the difference between a process and a thread?</summary>

A process has its own address space and resources; a thread is an execution path inside a process that shares the process's memory, heap and file descriptors but has its own stack, registers and thread ID. Threads are cheaper to create and switch and communicate through shared memory, but one faulty thread can corrupt or crash the whole process; processes isolate faults but need IPC.

</details>

<details>
<summary>Explain kernel-level, user-level and hybrid threading models.</summary>

Kernel-level (1:1): the kernel schedules each thread, so they run in parallel and a blocking call blocks only one, but each is costly. User-level (N:1): a library multiplexes many threads on one kernel thread: cheap switches, but no parallelism and one blocking call stalls all. Hybrid (M:N): a runtime schedules many lightweight tasks over a few kernel threads (Go, Java virtual threads, BEAM), combining cheapness and parallelism at the cost of runtime complexity.

</details>

<details>
<summary>How do goroutines differ from OS threads?</summary>

Goroutines are scheduled by the Go runtime (G-M-P) over a small set of OS threads. They begin with a stack of about 2 KiB that grows dynamically, switch in user space in a few hundred nanoseconds, and are multiplexed so blocking syscalls do not stall other goroutines. OS threads have large fixed-size stacks (reserved virtual memory), cost a kernel entry to switch and are limited to thousands rather than hundreds of thousands.

</details>

<details>
<summary>What does a context switch cost, and how can you reduce it?</summary>

Direct cost is saving/restoring registers and running the scheduler (about microseconds); the larger hidden cost is lost cache and TLB warmth. Reduce it by using fewer threads than runnable work demands (pools sized to cores), batching work, avoiding lock contention that causes blocking, using async I/O, CPU pinning/affinity for latency-sensitive threads, and lightweight tasks.

</details>

<details>
<summary>How do you size a thread pool?</summary>

For CPU-bound tasks use about the number of cores. For I/O-bound tasks use cores x (1 + wait/compute), then validate by load testing. Always use a bounded queue with a clear rejection or back-pressure policy, and isolate pools by workload.

</details>

<details>
<summary>When would you pick an event loop over threads, and vice versa?</summary>

Event loops fit workloads with many mostly idle connections and little CPU per request (proxies, chat, API gateways): low memory, no locks. Threads fit CPU-heavy work and code that must use multiple cores or that relies on blocking libraries. Many systems combine them: an event loop per core plus a worker pool for CPU or blocking tasks.

</details>

## Related

- [[processes]] for the heavier isolation unit and fork/exec
- [[synchronization]] for locks, semaphores and atomics that protect shared memory
- [[cpu-scheduling]] for how the kernel picks the next thread
- [[io-models]] for event loops, epoll and why they scale
- [[golang/goroutines-and-channels]] for the goroutine model in practice
- [[golang/sync-package]] for Go's mutexes and wait groups
- [[python/threading-multiprocessing]] for the GIL and process pools
- [[nodejs/worker-threads-cluster]] for threads in Node.js
