---
title: "Concurrency in Python"
summary: "Doing several things at once in Python: what the GIL is, when threads help (waiting on I/O) and when processes help (CPU work), race conditions and locks, concurrent.futures pools, and the free-threaded and multi-interpreter builds of 3.13 to 3.15."
parent: null
order: 70
level: advanced
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/threading.html
  - https://docs.python.org/3/library/multiprocessing.html
  - https://docs.python.org/3/library/concurrent.futures.html
  - https://docs.python.org/3/library/concurrent.interpreters.html
  - https://docs.python.org/3/howto/free-threading-python.html
  - https://docs.python.org/3/whatsnew/3.14.html
  - https://peps.python.org/pep-0703/
  - https://peps.python.org/pep-0779/
---

## TL;DR

**Concurrency** means structuring a program so several tasks make progress during the same period; **parallelism** means they literally run at the same instant on different CPU cores. In standard CPython, the **GIL** (Global Interpreter Lock) lets only one thread run Python bytecode at a time, so **threads** speed up work that mostly *waits* (network, disk, databases) but not pure Python number-crunching. For **CPU-bound** work use **processes** (`ProcessPoolExecutor`), which each have their own interpreter and GIL, or push the work into libraries like NumPy that release the GIL. `concurrent.futures` gives one simple API for both. Since Python 3.14 an officially supported **free-threaded** build without the GIL exists, but it is a separate install and not yet the default.

## Explained simply

### The problem, before any jargon

Most programs spend their time in one of two ways. Some mostly **wait**: for a web page to download, a database to answer, a file to arrive from disk. Others mostly **compute**: parsing, compressing, resizing images, crunching numbers in loops. A plain Python script does one thing at a time, so if it downloads 8 pages that each take a third of a second, it sits idle for almost 3 seconds while the network does the work.

**Concurrency** means arranging a program so several tasks make progress during the same stretch of time (one waits while another works). **Parallelism** is the stronger version: tasks literally run at the same instant on different CPU **cores** (the independent processors inside your computer's chip). Python gives you tools for both, but in standard Python they behave very differently, because of one design decision called the **GIL**. Picking the wrong tool gives you either no speed-up at all or a program that is slower and harder to debug.

### The picture to keep in your head

Picture a kitchen.

- The kitchen is a **process**: a running program with its own private memory. Everything inside one kitchen (the fridge, the whiteboard) is shared by whoever works there. A second kitchen cannot see the first one's fridge.
- Each cook is a **thread**: a sequence of instructions running inside the process. All threads of one process share its memory, which makes sharing data easy and dangerous.
- The kitchen has **one chef's knife**, and only the cook holding it may chop. That knife is the **GIL** (Global Interpreter Lock). In **CPython**, the standard Python interpreter, a thread must hold the GIL to run Python code, so only one thread runs Python at any moment.
- When a cook has to wait (for water to boil, for a delivery), they put the knife down. In Python, a thread **releases the GIL** when it blocks on input/output (**I/O**: network, disk, `time.sleep`) and inside many C libraries such as NumPy, hashlib and zlib.
- Opening a second kitchen means a second knife. That is **multiprocessing**: separate processes, each with its own interpreter and its own GIL, so they truly run on separate cores. But setting up a kitchen is expensive, and passing ingredients between kitchens means packing them into boxes. In Python that packing is **pickling**: turning objects into bytes to send to another process.
- A whiteboard says "eggs: 5". Two cooks read it, each uses an egg, and each writes "4". One egg vanished from the records. That is a **race condition**: a bug where the result depends on the unlucky timing of threads. The fix is a rule that only the cook holding the marker may read and update the board. The marker is a **lock** (also called a **mutex**).

Where the analogy breaks: a real cook puts the knife down politely. the operating system's **scheduler** can switch threads between almost any two steps, at moments you do not choose.

### Step by step: three downloads, with and without threads

Suppose each "download" is really `time.sleep(1.0)`, a stand-in for waiting on the network.

**Sequential** (one cook, one task after another):

| Time (s) | What happens |
| --- | --- |
| 0.0 | start download 0, wait |
| 1.0 | download 0 done, start download 1, wait |
| 2.0 | download 1 done, start download 2, wait |
| 3.0 | download 2 done, total 3.0 s |

**Three threads**:

1. At 0.0 s, thread 0 holds the GIL, calls `sleep`, and releases the GIL because it is now waiting.
2. Thread 1 grabs the GIL almost immediately, calls `sleep`, and releases it.
3. Thread 2 does the same. All three are now waiting *at the same time*.
4. At about 1.0 s all three waits end. Each briefly takes the GIL to print "finished".
5. Total: about 1.0 s instead of 3.0 s.

Now change the task to pure Python arithmetic (counting primes up to 200,000, four times). Nobody ever waits, so nobody puts the knife down willingly; the threads just take turns. In the topic's measurement on a 4-core machine: serial 0.9 s, four threads 1.0 s (no gain, slight overhead), four processes 0.3 s (four kitchens, four knives).

### Step by step: losing an increment

Two threads each run `counter += 1`, which is really three steps: read, add, write. Start with `counter = 5`.

| Step | Thread A | Thread B | `counter` |
| --- | --- | --- | --- |
| 1 | reads 5 | | 5 |
| 2 | | reads 5 | 5 |
| 3 | computes 6 | | 5 |
| 4 | writes 6 | | 6 |
| 5 | | computes 6, writes 6 | 6 |

Two increments ran, but the counter only went up by one. The GIL did not prevent this: it stops two threads running Python *at the same instant*, not a switch between the read and the write. Wrapping the update in `with lock:` makes steps 1 to 4 finish before Thread B may start its read, so the result is 7.

### The other moving parts

- **A Future** is a ticket for a result that will exist later. `concurrent.futures` gives you **executors** (pools of reusable workers): `ThreadPoolExecutor` and `ProcessPoolExecutor` share one interface. `pool.submit(fn, arg)` returns a Future at once; `future.result()` waits and returns the value, or re-raises the error the worker hit.
- **A queue** (`queue.Queue`) is the safest way to share work between threads: one side `put()`s items, the other `get()`s them, and the queue does the locking for you.
- **A deadlock** happens when thread A holds lock 1 and waits for lock 2 while thread B holds lock 2 and waits for lock 1. Both wait forever. Always take locks in the same order.
- **The `if __name__ == "__main__":` guard** is required with processes on Windows, macOS, and Linux since Python 3.14, because each new process re-imports your main file. Without the guard, every child tries to start its own pool.
- **asyncio** is a third model: one thread, and tasks pause voluntarily at `await`. It shines with thousands of network connections and has its own topic, [[asyncio]].
- **Free-threaded Python**: since 3.14 there is an officially supported separate build with no GIL (about 5 to 10 percent slower for single-threaded code). The default `python` still has the GIL as of December 2026.

### How to choose

- Ask first: is the task **waiting** or **computing**?
- Waiting on network, disk or a database, tens to hundreds of tasks: `ThreadPoolExecutor`.
- Waiting on thousands of connections, with async libraries available: asyncio.
- Computing in pure Python: `ProcessPoolExecutor`, with module-level functions and small, picklable arguments.
- Computing in NumPy or another C library: try one thread first; these libraries are fast and often release the GIL.
- Any shared variable that more than one thread writes: protect it with a lock or replace it with a queue.
- Always call `result()` on every Future, or worker errors disappear silently.

## Core idea

### Vocabulary first

- A **process** is a running program with its own private memory. Two processes cannot see each other's variables; they communicate by sending data (pipes, queues, files, sockets).
- A **thread** is a sequence of instructions running *inside* a process. All threads of one process share the same memory, which makes sharing data easy and dangerous.
- **I/O-bound** work spends most of its time waiting for something outside the CPU: an HTTP response, a disk read, a database query.
- **CPU-bound** work spends its time computing: parsing, compressing, image processing, loops of arithmetic.
- The **scheduler** (in the operating system) decides which thread runs on which core and switches between them, possibly at any moment.

### The GIL

**CPython**, the standard Python interpreter, protects its internal data (such as reference counts used for memory management) with one big lock: the **Global Interpreter Lock**. A thread must hold the GIL to execute Python bytecode. Consequences:

1. Two threads running pure Python code take turns; they never execute Python simultaneously, so a CPU-bound job split across 4 threads is no faster (often slightly slower) than one thread.
2. A thread **releases the GIL** whenever it blocks on I/O (`time.sleep`, socket reads, file reads) and inside many C extensions (NumPy, hashlib, zlib, image libraries). While one thread waits, another runs. That is why threads work well for I/O-bound work.

The GIL does **not** make your code thread-safe. The interpreter can switch threads between any two bytecode instructions, so a statement such as `counter += 1` (read, add, write) can be interrupted halfway.

### Free-threading and subinterpreters (3.13 to 3.15)

PEP 703 introduced an optional **free-threaded build** of CPython with no GIL, first as experimental in 3.13 (installed as `python3.13t`). In 3.14, PEP 779 made it **officially supported**, with a single-threaded slowdown of roughly 5 to 10 percent. It is still a separate build that you choose explicitly; the default `python` keeps the GIL, and some C extensions do not yet support free-threading. You can check at runtime with `sys._is_gil_enabled()`.

Python 3.14 also added **`concurrent.interpreters`** (PEP 734) and **`InterpreterPoolExecutor`**: several isolated interpreters inside one process, each with its own GIL, giving process-like isolation with lower overhead. They are new, with limits on what objects can be shared, so for now treat them as an option to watch.

### Three tools compared

| | `threading` | `multiprocessing` | `asyncio` |
| --- | --- | --- | --- |
| Unit of work | OS thread | OS process | coroutine on one thread |
| Memory | shared | separate (copy or send data) | shared, single thread |
| Runs Python in parallel? | no with GIL, yes with free-threaded build | yes | no |
| Best for | blocking I/O, tens to hundreds of tasks | CPU-bound pure Python | thousands of network connections |
| Start-up cost | small | large (new interpreter) | tiny |
| Main risk | race conditions | pickling errors, memory use | blocking the event loop |

[[asyncio]] is covered in its own topic: it gets concurrency by having tasks *voluntarily* pause at `await` points, rather than by the OS switching threads.

```mermaid
flowchart TD
  A[Slow task] --> B{"Waiting or computing?"}
  B -->|"waiting on I/O"| C{"Many connections, async libraries?"}
  C -->|yes| D[asyncio]
  C -->|no| E[ThreadPoolExecutor]
  B -->|computing| F{"Can NumPy or a C library do it?"}
  F -->|yes| G["vectorise, often releases the GIL"]
  F -->|no| H[ProcessPoolExecutor]
```

### Race conditions and synchronisation

A **race condition** is a bug where the result depends on the unpredictable timing of threads. The classic one: two threads read `counter` (both see 5), both add 1, both write 6, and one increment is lost. A **critical section** is code that must not run in two threads at once; you protect it with a **lock** (`threading.Lock`, also called a **mutex**): `with lock:` lets only one thread inside at a time.

Other primitives in `threading`: `RLock` (a lock the same thread can re-acquire), `Event` (one thread signals others), `Semaphore` (at most N threads inside), `Condition`. The safest pattern is to avoid shared mutable state entirely and pass data through a **`queue.Queue`**, which is already thread-safe: producers `put()` items, consumers `get()` them.

A **deadlock** happens when two threads each hold a lock the other needs and both wait forever. Avoid it by always acquiring locks in the same order, holding them briefly, and preferring queues.

### Processes and pickling

`multiprocessing` starts real OS processes, each with its own interpreter and GIL, so they run on separate cores in parallel. Arguments and results travel between processes by **pickling** (serialising objects to bytes), so they must be picklable: lambdas, open files, sockets and locks are not. The way child processes start is the **start method**: `spawn` (fresh interpreter; default on Windows and macOS), `fork` (copy of the parent, fast but unsafe with threads) and `forkserver` (default on Linux since 3.14). With `spawn` and `forkserver`, the child re-imports your main module, which is why process code must sit under `if __name__ == "__main__":`.

### concurrent.futures: one interface for both

`concurrent.futures` (standard library) wraps threads and processes in **executors**, pools of reusable workers. `ThreadPoolExecutor` and `ProcessPoolExecutor` share one API:

- `pool.submit(fn, *args)` schedules a call and immediately returns a **Future**, an object representing a result that will exist later.
- `future.result()` waits for and returns the value, or **re-raises** the exception the worker hit.
- `as_completed(futures)` yields futures in the order they finish; `pool.map(fn, items)` returns results in input order.
- Using the executor in a `with` block waits for all work and shuts the workers down.

```mermaid
sequenceDiagram
  participant M as Main thread
  participant P as Executor pool
  participant W as Worker
  M->>P: submit(fetch, url)
  P-->>M: Future (pending)
  P->>W: run fetch(url)
  M->>M: keep working
  W-->>P: result or exception
  M->>P: future.result()
  P-->>M: value, or re-raised error
```

## Example

### 1. Threads make waiting overlap

`time.sleep` stands in for a network call. Sleeping releases the GIL, so three threads wait at the same time.

```python
import threading
import time


def fake_download(name: str, seconds: float) -> None:
    time.sleep(seconds)                    # blocking wait releases the GIL
    print(f"{name} finished")


start = time.perf_counter()
for i in range(3):
    fake_download(f"seq-{i}", 1.0)
print(f"sequential: {time.perf_counter() - start:.1f}s")

start = time.perf_counter()
threads = [threading.Thread(target=fake_download, args=(f"thr-{i}", 1.0)) for i in range(3)]
for t in threads:
    t.start()                              # begins running in the background
for t in threads:
    t.join()                               # wait until each thread is done
print(f"threaded:   {time.perf_counter() - start:.1f}s")
```

```text
seq-0 finished
seq-1 finished
seq-2 finished
sequential: 3.0s
thr-0 finished
thr-1 finished
thr-2 finished
threaded:   1.0s
```

The order of the `thr-` lines can vary between runs: the scheduler decides.

### 2. A race condition, then the fix

```python
import threading
import time

counter = 0
lock = threading.Lock()


def unsafe_increment(n: int) -> None:
    global counter
    for _ in range(n):
        value = counter          # read
        value += 1               # modify
        time.sleep(0)            # yield to other threads, making the race easy to see
        counter = value          # write: another thread may have written in between


def safe_increment(n: int) -> None:
    global counter
    for _ in range(n):
        with lock:               # only one thread at a time inside this block
            counter += 1


for worker in (unsafe_increment, safe_increment):
    counter = 0
    threads = [threading.Thread(target=worker, args=(10_000,)) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print(f"{worker.__name__}: {counter} (expected 40000)")
```

```text
unsafe_increment: 10003 (expected 40000)
safe_increment: 40000 (expected 40000)
```

The unsafe number changes from run to run. Without the `sleep(0)` the bug often hides for thousands of runs and then appears in production, which is exactly what makes races so nasty.

### 3. CPU-bound work: threads versus processes

```python
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed


def count_primes(limit: int) -> int:
    """Deliberately CPU-heavy: pure Python arithmetic, no I/O."""
    count = 0
    for n in range(2, limit):
        if all(n % d for d in range(2, int(n ** 0.5) + 1)):
            count += 1
    return count


def run(executor_cls, label: str) -> None:
    chunks = [200_000] * 4
    start = time.perf_counter()
    with executor_cls(max_workers=4) as pool:
        futures = [pool.submit(count_primes, c) for c in chunks]
        results = [f.result() for f in as_completed(futures)]
    print(f"{label:<9} {sum(results)} primes in {time.perf_counter() - start:.1f}s")


if __name__ == "__main__":                 # required: child processes re-import this file
    start = time.perf_counter()
    total = sum(count_primes(200_000) for _ in range(4))
    print(f"{'serial':<9} {total} primes in {time.perf_counter() - start:.1f}s")
    run(ThreadPoolExecutor, "threads")
    run(ProcessPoolExecutor, "processes")
```

```text
serial    71936 primes in 0.9s
threads   71936 primes in 1.0s
processes 71936 primes in 0.3s
```

Measured on a 4-core machine with the normal (GIL) build of Python 3.13; your timings will differ. Threads gave no speed-up because only one can run Python at a time; processes used all four cores. On a free-threaded build, the thread version would also scale.

### 4. Real world: many requests with a thread pool and per-task errors

A crawler fetching pages. The pool caps concurrency at 4 (to be polite to the server), and one failing page does not lose the others.

```python
import random
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

URLS = [f"https://example.com/page/{i}" for i in range(8)]


def fetch(url: str) -> int:
    """Stand-in for an HTTP call (e.g. httpx.get): waits, sometimes fails."""
    time.sleep(random.uniform(0.2, 0.5))
    if url.endswith("/5"):
        raise ConnectionError("server reset the connection")
    return len(url) * 100                   # pretend byte count


start = time.perf_counter()
ok, failed = {}, {}
with ThreadPoolExecutor(max_workers=4) as pool:   # at most 4 requests in flight
    future_to_url = {pool.submit(fetch, u): u for u in URLS}
    for future in as_completed(future_to_url):     # yields futures as they finish
        url = future_to_url[future]
        try:
            ok[url] = future.result()             # re-raises the worker's exception here
        except ConnectionError as e:
            failed[url] = str(e)

print(f"{len(ok)} ok, {len(failed)} failed in {time.perf_counter() - start:.1f}s")
print("failed:", failed)
```

```text
7 ok, 1 failed in 0.7s
failed: {'https://example.com/page/5': 'server reset the connection'}
```

Sequentially this would take about 2.8 seconds (8 pages times roughly 0.35 s). The exception raised inside a worker thread is stored in its Future and re-raised by `result()`, so you handle it in the main thread.

## Pitfalls

- **Using threads to speed up pure Python computation.** With the GIL, they take turns; you get no gain and extra overhead. Measure, then use processes, NumPy, or a free-threaded build.
- **Assuming the GIL makes code thread-safe.** Compound operations (`x += 1`, check-then-act on a dict, appending based on a length check) can interleave. Protect shared state with a `Lock`, or share nothing and use `queue.Queue`.
- **Missing `if __name__ == "__main__":` with processes.** With the `spawn` and `forkserver` start methods (Windows, macOS, and Linux since 3.14), children re-import the main module; without the guard they try to start pools of their own and you get a `RuntimeError` or runaway processes.
- **Sending unpicklable or huge objects to processes.** Lambdas, local functions, open connections and locks cannot be pickled. Large arguments are copied for every task. Use module-level functions and pass small inputs (a file path rather than file contents).
- **Ignoring exceptions in workers.** A `threading.Thread` that raises just prints a traceback and dies; a Future whose `result()` you never call hides the error completely. Always collect results with `result()`.
- **Too many workers.** Thousands of threads waste memory and thrash the scheduler, and more processes than cores slows CPU work. Typical starting points: processes equal to `os.process_cpu_count()` (3.13+) or `os.cpu_count()`, threads in the tens for I/O.
- **Deadlocks from inconsistent lock order.** Thread A takes lock 1 then 2 while thread B takes 2 then 1. Acquire locks in one global order, keep critical sections short, or redesign around a queue.
- **Relying on `fork` with threads.** Forking a process that has running threads can copy a lock in a held state and hang the child; this is why Linux moved its default to `forkserver` in 3.14. Don't force `fork` unless you know why.

> **Note:** Decide by asking "is this task waiting or computing?" Waiting: threads or asyncio. Computing in pure Python: processes. Computing in NumPy or another C library: often a single thread is already fast, and threads can help because those libraries release the GIL.

## Revision questions

<details>
<summary>What is the GIL, and why do threads still speed up downloading files?</summary>

The Global Interpreter Lock lets only one thread execute Python bytecode at a time in standard CPython. Threads release it while blocked on I/O, so while one thread waits for the network, others run; the waiting periods overlap and total time drops.

</details>

<details>
<summary>What is the difference between concurrency and parallelism?</summary>

Concurrency is structuring work so multiple tasks are in progress over the same period, possibly by interleaving on one core. Parallelism is tasks executing at the same instant on multiple cores. Threads under the GIL give concurrency; processes give parallelism.

</details>

<details>
<summary>Why can `counter += 1` from several threads produce a wrong total even with the GIL?</summary>

It is a read, an addition and a write, and the interpreter can switch threads between those steps. Two threads may read the same old value and both write the same new value, losing an increment. A lock around the operation prevents it.

</details>

<details>
<summary>What would happen if you ran a `ProcessPoolExecutor` at the top level of a script without the `__main__` guard on macOS?</summary>

macOS uses the `spawn` start method, so each child process re-imports the script, reaches the top-level pool code again and tries to start its own workers. Python detects this and raises a `RuntimeError` about the bootstrapping phase, or you get cascading process creation.

</details>

<details>
<summary>What does free-threaded Python (PEP 703 and 779) change, and why isn't it the default yet?</summary>

It is a CPython build without the GIL, so threads can run Python code in parallel on several cores. As of 3.14 it is officially supported but separate: it is slightly slower for single-threaded code, and some C extensions still need updates to be safe without the GIL.

</details>

<details>
<summary>Practical: use `ProcessPoolExecutor.map` to compute `count_primes` for limits 50_000, 100_000 and 150_000 and print the results in input order.</summary>

```python
from concurrent.futures import ProcessPoolExecutor

def count_primes(limit: int) -> int:
    return sum(1 for n in range(2, limit)
               if all(n % d for d in range(2, int(n ** 0.5) + 1)))

if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        print(list(pool.map(count_primes, [50_000, 100_000, 150_000])))
# [5133, 9592, 13848]
```

`map` returns results in the order of the inputs, unlike `as_completed`.

</details>

## Related

- [[asyncio]]
- [[performance]]
- [[errors-exceptions]]
- [[golang/goroutines-and-channels]]
- [[nodejs/worker-threads-cluster]]
- [[backend/message-queues]]
