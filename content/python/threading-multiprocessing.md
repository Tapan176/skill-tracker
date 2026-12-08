---
title: "Threads and processes in practice"
summary: "A hands-on guide to threading, multiprocessing and concurrent.futures: what the GIL does, how to share data safely, when to pick threads or processes, and where free-threaded builds and subinterpreters stand in 3.13 to 3.15."
parent: concurrency
order: 20
level: intermediate
tags: [python, concurrency, threading, multiprocessing]
updated: 2026-12-08
sources:
  - https://docs.python.org/3/library/threading.html
  - https://docs.python.org/3/library/multiprocessing.html
  - https://docs.python.org/3/library/concurrent.futures.html
  - https://docs.python.org/3/howto/free-threading-python.html
  - https://peps.python.org/pep-0779/
---

## TL;DR

The **GIL** (Global Interpreter Lock) lets only one thread run Python bytecode at a time in the standard CPython build. Use **`threading`** (or a `ThreadPoolExecutor`) for **I/O-bound** work, where threads mostly wait on the network or disk, and **`multiprocessing`** (or a `ProcessPoolExecutor`) for **CPU-bound** work, where separate processes each get their own interpreter and GIL. Share data between threads with locks and `queue.Queue`; between processes, pass pickled messages. Free-threaded builds (officially supported since 3.14) and subinterpreters are the newer alternatives, but they are opt-in.

## Core idea

This topic goes deeper into the tools introduced in [[concurrency]]. Read that page first for the vocabulary (concurrency versus parallelism, race conditions). Here we focus on how to actually use each tool and how to choose between them.

### The problem: Python code and CPU cores

A modern computer has several **CPU cores**, each able to execute instructions independently. A program that wants to use more than one core needs several **threads of execution**. In CPython, the reference implementation, a **thread** is a real operating-system thread, but a global mutex called the **GIL** guards the interpreter's internal state (most importantly, reference counts that decide when objects are freed). Only the thread holding the GIL executes Python bytecode.

Two consequences follow:

- **CPU-bound** code (number crunching, parsing, compression written in pure Python) gains nothing from extra threads, because they take turns on one core.
- **I/O-bound** code (HTTP requests, database queries, file reads) does gain, because a thread that calls a blocking system function **releases the GIL** while it waits. Other threads run during the wait.

Many C extensions (NumPy for large array operations, `hashlib`, `zlib`) also release the GIL during heavy work, so threads can speed those up, too.

### threading: the essentials

The `threading` module gives you these building blocks:

| Tool | Purpose |
| --- | --- |
| `Thread(target=f, args=...)` | create a thread; `.start()` runs it, `.join()` waits for it |
| `Lock` / `RLock` | mutual exclusion: one thread inside a protected block at a time (`RLock` can be re-acquired by the same thread) |
| `Event` | a flag threads can wait on, used for stop signals and "ready" notifications |
| `Semaphore` | allow at most N threads into a section (for example 5 concurrent downloads) |
| `local()` | **thread-local** storage: each thread sees its own value |
| `queue.Queue` | a thread-safe FIFO that does its own locking; the best way to hand work between threads |

A **daemon thread** (`daemon=True`) is killed abruptly when the main thread exits, without cleanup. Use it only for chores you can afford to lose.

The golden rule of threads: **share as little as possible**. A thread that only receives inputs from a queue and puts results on another queue never needs a lock. When you must share mutable state, protect it with a lock, because `counter += 1` is really "read, add, write" and another thread can sneak in between those steps (a **race condition**).

### multiprocessing: real parallelism

`multiprocessing` starts separate **processes**. Each has its own memory, its own interpreter and its own GIL, so on a four-core machine four processes can use four cores at once. The price is that processes do **not** share memory by default. Everything you send them (arguments, results) is **pickled**, which means converted to bytes and rebuilt on the other side. Lambdas, open files, sockets and database connections cannot be pickled.

How a child process starts is the **start method**:

| Start method | How it works | Default on |
| --- | --- | --- |
| `spawn` | launches a fresh interpreter and re-imports your main module | Windows, macOS (since 3.8) |
| `fork` | copies the running parent process | Linux up to 3.13 |
| `forkserver` | asks a clean helper process to fork children | Linux from 3.14 |

Forking a process that has threads can hang the child, which is why Linux moved away from `fork`. Because `spawn` and `forkserver` re-import your script, **top-level code must be guarded by `if __name__ == "__main__":`**, otherwise every child would try to start its own children.

For sharing, `multiprocessing` offers `Queue` and `Pipe` (message passing), `Value` and `Array` (small shared memory with a lock), `shared_memory.SharedMemory` (a raw block of bytes, ideal for big NumPy arrays), and `Manager` (a server process hosting shared lists and dicts, convenient but slow). Prefer message passing.

### concurrent.futures: one interface on top

`concurrent.futures` wraps both worlds in a single API. You create an **executor** (a managed pool of workers), submit work, and receive **Future** objects, placeholders for a result that will exist later.

- `ThreadPoolExecutor(max_workers=N)` runs jobs in threads.
- `ProcessPoolExecutor(max_workers=N)` runs jobs in processes (jobs and results must be picklable).
- `InterpreterPoolExecutor` (new in 3.14) runs jobs in subinterpreters, covered below.

`executor.submit(f, *args)` returns a Future; `future.result()` waits for the value or re-raises the exception the job raised. `executor.map(f, items)` returns results in input order. `as_completed(futures)` yields futures in the order they finish. Always use the executor in a `with` block, so it waits for the workers and cleans up.

```mermaid
flowchart LR
  Main["Your program"] -->|submit| Ex["Executor"]
  Ex --> W1["Worker 1"]
  Ex --> W2["Worker 2"]
  Ex --> W3["Worker 3"]
  W1 -->|result or error| F["Future"]
  W2 -->|result or error| F
  W3 -->|result or error| F
  F -->|"result()"| Main
```

### Choosing: I/O-bound versus CPU-bound

The question to ask is "where does this program spend its time?"

```mermaid
flowchart TD
  A["Is the work slow?"] -->|No| Z["Keep it simple, no concurrency"]
  A -->|Yes| B{"Waiting on I/O or computing?"}
  B -->|"Waiting: network, disk"| C{"Many thousands of connections?"}
  C -->|No| D["threads or ThreadPoolExecutor"]
  C -->|Yes| E["asyncio"]
  B -->|"Computing in Python"| F{"Free-threaded build available?"}
  F -->|No| G["multiprocessing or ProcessPoolExecutor"]
  F -->|Yes| H["threads, then measure"]
  B -->|"Computing in NumPy or C code"| I["Often threads work, or vectorise"]
```

Rule of thumb: for I/O-bound work, use threads for tens or hundreds of simultaneous jobs and [[asyncio]] for thousands. For CPU-bound work, use one process per core (`os.process_cpu_count()` in 3.13+) and make each task big enough that pickling costs little compared with the computation.

### Free-threaded builds and subinterpreters

**Free-threaded CPython** is a build with the GIL removed (PEP 703). It appeared as an experimental option in Python 3.13 (the executable is often named `python3.13t`). In Python 3.14, PEP 779 promoted it to **officially supported** status. It is still a separate build that you choose deliberately; the default `python` still has the GIL, and as of the 3.15 release the project is working toward making it the default only in some future version. Things to know:

- Pure-Python threads run in parallel on multiple cores, so CPU-bound threaded code can scale.
- Single-threaded code runs a few percent slower than on the regular build (roughly 5 to 10 percent in 3.14 benchmarks).
- Extension modules must declare they are safe without the GIL; if one does not, the interpreter turns the GIL back on at import time, with a warning. Check availability with `sys._is_gil_enabled()` and force the behaviour with `python -X gil=0` or `PYTHON_GIL=0`.
- Removing the GIL does not remove the need for locks: multi-step operations on shared data are still not atomic.

**Subinterpreters** are several isolated Python interpreters inside one process. Since PEP 684 (3.12) each can have its **own GIL**, so they run in parallel without the memory cost of full processes. Python 3.14 added the `concurrent.interpreters` module (PEP 734) and `InterpreterPoolExecutor`. Objects are not shared between interpreters, only copied or passed through channels (queues), so it feels like multiprocessing with lower start-up cost. It is young and some extension modules do not support it yet, so evaluate before adopting.

## Explained simply

Imagine a **kitchen with one stove** (the GIL) and several cooks (threads). While a cook is chopping vegetables (waiting for I/O), the stove is free, so another cook uses it. But if every cook needs the stove the whole time (CPU work), they queue up, and adding cooks does not speed up dinner.

**Multiprocessing** is building more kitchens, each with its own stove. Now four dishes really cook at once. But the kitchens are in separate buildings: to share a recipe you must write it on paper and carry it over (pickling), and building a kitchen takes time, so it pays off only for dishes that take a while.

A **free-threaded** build is one kitchen with several stoves and a small tax on efficiency. **Subinterpreters** are separate kitchens inside the same building, each with its own stove and recipe book.

Threads share one pantry (memory). Two cooks reaching for the last egg at the same moment need a rule (a lock).

## Example

### 1. Threads: lock, queue and event

This example shows the three most useful `threading` patterns: a lock around a shared counter, a queue feeding worker threads, and an event as a stop signal.

```python
import queue
import threading
import time

counter = 0
lock = threading.Lock()


def bump(n: int) -> None:
    global counter
    for _ in range(n):
        with lock:                      # only one thread inside at a time
            counter += 1


threads = [threading.Thread(target=bump, args=(100_000,)) for _ in range(4)]
for t in threads:
    t.start()                           # begin running concurrently
for t in threads:
    t.join()                            # wait until each has finished
print("counter =", counter)

# Producer/consumer with a Queue: the thread-safe way to pass work around
jobs: queue.Queue[int | None] = queue.Queue()
results: queue.Queue[tuple[str, int]] = queue.Queue()


def worker() -> None:
    name = threading.current_thread().name
    while True:
        item = jobs.get()               # blocks until work arrives
        if item is None:                # sentinel value: time to stop
            break
        time.sleep(0.1)                 # pretend to wait on the network
        results.put((name, item * item))


pool = [threading.Thread(target=worker, name=f"w{i}") for i in range(3)]
for t in pool:
    t.start()
for n in range(6):
    jobs.put(n)
for _ in pool:
    jobs.put(None)                      # one sentinel per worker
for t in pool:
    t.join()
squares = sorted(r[1] for r in list(results.queue))
print("squares =", squares)

# Event as a clean stop signal
stop = threading.Event()


def ticker() -> None:
    ticks = 0
    while not stop.wait(0.05):          # wait() returns True once the event is set
        ticks += 1
    print("ticker stopped cleanly, ticks >= 3:", ticks >= 3)


t = threading.Thread(target=ticker)
t.start()
time.sleep(0.2)
stop.set()                              # ask the thread to finish
t.join()
```

Expected output:

```text
counter = 400000
squares = [0, 1, 4, 9, 16, 25]
ticker stopped cleanly, ticks >= 3: True
```

Without the `with lock:` line the counter can come out lower than 400000 because increments get lost. Six jobs of 0.1 s finish in about 0.2 s with three workers instead of 0.6 s.

### 2. Processes: Pool and Queue

```python
import multiprocessing as mp
import os


def is_prime(n: int) -> bool:
    if n < 2:
        return False
    return all(n % d for d in range(2, int(n**0.5) + 1))


def count_primes(bounds: tuple[int, int]) -> int:
    lo, hi = bounds
    return sum(is_prime(n) for n in range(lo, hi))


def child(q, label: str) -> None:
    q.put(f"{label} from a different process: {os.getpid() != os.getppid()}")


if __name__ == "__main__":              # REQUIRED with spawn and forkserver
    print("start method:", mp.get_start_method())
    chunks = [(i, i + 50_000) for i in range(0, 200_000, 50_000)]
    with mp.Pool(processes=4) as pool:  # four worker processes
        counts = pool.map(count_primes, chunks)   # one chunk per task
    print("per-chunk:", counts, "total:", sum(counts))

    q = mp.Queue()                      # message passing between processes
    p = mp.Process(target=child, args=(q, "hello"))
    p.start()
    print(q.get())
    p.join()
    print("exit code:", p.exitcode)     # 0 means the child ended normally
```

Expected output (the start method line reads `forkserver` on Linux with 3.14 or later and `spawn` on Windows and macOS):

```text
start method: fork
per-chunk: [5133, 4459, 4256, 4136] total: 17984
hello from a different process: True
exit code: 0
```

Everything crossing a process boundary (the `bounds` tuple, the integer result) is small and picklable.

### 3. concurrent.futures: errors, ordering and the GIL check

```python
import sys
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed


def fetch(i: int) -> str:
    time.sleep(0.2)                     # stands in for a network call
    if i == 3:
        raise ValueError(f"job {i} failed")
    return f"page {i}"


def burn(n: int) -> int:
    return sum(i * i for i in range(n))


if __name__ == "__main__":
    print("GIL enabled:", sys._is_gil_enabled())   # False only on a free-threaded build
    start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=8) as ex:
        futures = {ex.submit(fetch, i): i for i in range(6)}   # Future -> job id
        for fut in as_completed(futures):          # yields in completion order
            i = futures[fut]
            try:
                print(i, "->", fut.result(timeout=5))
            except ValueError as exc:              # a worker's exception is re-raised here
                print(i, "-> error:", exc)
    print(f"6 jobs in {time.perf_counter() - start:.1f}s")

    with ProcessPoolExecutor(max_workers=4) as ex:
        print(list(ex.map(burn, [10, 100, 1000, 10000])))   # results in input order
```

Expected output (the order of the first six lines can vary from run to run, since all jobs finish at nearly the same moment):

```text
GIL enabled: True
0 -> page 0
1 -> page 1
4 -> page 4
2 -> page 2
3 -> error: job 3 failed
5 -> page 5
6 jobs in 0.2s
[285, 328350, 332833500, 333283335000]
```

Six jobs that each sleep 0.2 s finish in about 0.2 s total, not 1.2 s, because the sleeps overlap. The failed job did not stop the others; its error surfaced only when we asked for `fut.result()`.

## Pitfalls

- **Expecting threads to speed up CPU-bound code.** On the standard build, a pure-Python loop split across four threads is no faster, and is often slower because of switching. Avoid it by profiling first (see [[performance]]) and moving CPU work to processes, or to NumPy and other C-backed libraries.
- **Unprotected shared state.** `counter += 1`, `if key not in d: d[key] = ...` and other read-modify-write sequences are not atomic. Avoid it by using a `Lock`, or better, by passing data through a `queue.Queue` so threads never share mutable objects. This still applies on free-threaded builds.
- **Forgetting `if __name__ == "__main__":` with processes.** With `spawn` and `forkserver`, each child re-imports your script; unguarded top-level code launches pools recursively and raises a `RuntimeError`. Always guard the entry point.
- **Unpicklable or huge arguments.** Lambdas, nested functions, open files and connections cannot be sent to a process, and a 1 GB list is copied through a pipe. Pass module-level functions and small inputs, let each worker open its own connection, and use `shared_memory` or files for big data.
- **Deadlocks and lost errors.** Two threads taking two locks in opposite orders can freeze the program, and an exception in a plain `Thread` only prints a traceback. Acquire locks in one agreed order with `with`, and prefer executors, whose futures carry the exception back to you.
- **Too many workers, or tasks that are too small.** Thousands of threads waste memory, and tasks shorter than the pickling cost make processes slower than a loop. Start with one process per core for CPU work and tens of threads for I/O, batch tiny jobs (`chunksize` in `map`), and measure.

> **Note:** Python cannot kill a thread from outside. The only safe way to stop one is to ask it to stop (an `Event`, a sentinel, a flag it checks regularly) and then `join()` it. Plan cancellation into the design from the start.

> **Note:** Free-threading removes the GIL, not the need for locks, and importing an unsupported extension can switch the GIL back on. Check `sys._is_gil_enabled()` in your own environment.

## Revision questions

<details>
<summary>What does the GIL protect, and why do threads still help I/O-bound programs?</summary>

The GIL protects interpreter internals such as reference counts by letting only one thread run Python bytecode at a time. A thread making a blocking call (socket read, `time.sleep`, file read) releases the GIL, so other threads run while it waits. Programs that mostly wait therefore overlap their waits.

</details>

<details>
<summary>You have a function that hashes thousands of large files. How would you decide between ThreadPoolExecutor and ProcessPoolExecutor?</summary>

Measure where the time goes. Reading files is I/O, and `hashlib` releases the GIL for large buffers, so a `ThreadPoolExecutor` often scales fine and avoids pickling. If profiling shows time in pure-Python code (custom parsing per file), use a `ProcessPoolExecutor` with tasks large enough that pickling is cheap. Benchmark both and keep the simpler one that is fast enough.

</details>

<details>
<summary>Why do multiprocessing scripts need `if __name__ == "__main__":`?</summary>

With `spawn` and `forkserver` (the defaults on Windows, macOS, and Linux since 3.14) the child imports your main module. Without the guard, that import re-runs the code that creates the pool, causing recursive process creation (Python raises a `RuntimeError`). The guard ensures only the original process runs the start-up code.

</details>

<details>
<summary>Why is `counter += 1` unsafe across threads, and how do you fix it?</summary>

It is several steps: load, add one, store. The interpreter can switch threads between them, so two threads may read the same old value and one increment is lost. Wrap it in `with lock:`, or avoid shared state by having each thread return a partial count that the main thread sums.

</details>

<details>
<summary>What is a free-threaded build of Python, and what is its status as of 3.14 and later?</summary>

It is a CPython build without the GIL (PEP 703), so threads can run Python code in parallel on several cores. It was experimental in 3.13 and officially supported from 3.14 (PEP 779), but it remains a separate, opt-in build rather than the default. Single-threaded code is a little slower, and extension modules must be updated to declare support. You still need locks for your own shared data.

</details>

<details>
<summary>How do subinterpreters differ from threads and from processes?</summary>

Subinterpreters are isolated interpreters inside one process. Each can have its own GIL (since 3.12), so they run in parallel like processes, but they start faster and use less memory because they live in the same process. Unlike threads they do not share Python objects; data moves by copying or through queues. Python 3.14 exposes them through `concurrent.interpreters` and `InterpreterPoolExecutor`, but support among third-party extension modules is still limited.

</details>

## Related

- [[concurrency]] for the overview, vocabulary and race conditions
- [[asyncio]] for single-threaded concurrency with thousands of connections
- [[performance]] for profiling before you add parallelism
- [[errors-exceptions]] for handling errors that come back from workers
- [[testing-pytest]] for testing concurrent code reliably
