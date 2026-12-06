---
title: "Performance and profiling"
summary: "Make Python fast the disciplined way: measure first with timeit and profilers (cProfile, the 3.15 sampling profiler, py-spy), pick the right data structure using Big-O of built-ins, watch memory with tracemalloc, and know when to reach for NumPy, caching or compiled extensions."
parent: null
order: 90
level: advanced
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/library/profile.html
  - https://docs.python.org/3/library/profiling.sampling.html
  - https://docs.python.org/3/library/timeit.html
  - https://docs.python.org/3/library/tracemalloc.html
  - https://wiki.python.org/moin/TimeComplexity
  - https://docs.python.org/3/whatsnew/3.15.html
  - https://numpy.org/doc/stable/user/whatisnumpy.html
  - https://github.com/benfred/py-spy
---

## TL;DR

Don't guess where a program is slow: **measure**. Use `timeit` to compare small snippets, a **profiler** (`cProfile`, the new sampling profiler in Python 3.15, or py-spy) to find which functions eat the time, and `tracemalloc` to find memory hogs. Most big wins come from **algorithms and data structures** (a `set` lookup is O(1), a `list` scan is O(n)), from doing less work (caching, generators), and from moving hot loops into compiled code (NumPy, or a C/Rust/Cython extension). Micro-tweaks to syntax rarely matter.

## Core idea

### The workflow: measure, fix the biggest thing, measure again

Performance work follows a loop. First define "fast enough" (a request under 200 ms, a nightly job under 10 minutes). Then **benchmark** to get a baseline number, **profile** to find the **hotspot** (the small part of the code where most time goes; often one function out of hundreds), fix that, and re-measure. Stop when you meet the target. Optimising code that is not on the hot path makes it harder to read and gains nothing; that is what Donald Knuth meant by "premature optimisation is the root of all evil".

```mermaid
flowchart LR
  A["Set a target"] --> B["Benchmark baseline"]
  B --> C["Profile: find hotspot"]
  C --> D["Fix: algorithm, data structure, less work, compiled code"]
  D --> E["Re-measure"]
  E -->|still slow| C
  E -->|target met| F[Stop]
```

### Big-O for the built-ins you use every day

**Big-O notation** describes how the cost of an operation grows with the size `n` of the data. **O(1)** (constant) means the cost does not depend on size; **O(n)** (linear) means twice the data takes twice as long; **O(n log n)** is typical of good sorting; **O(n²)** (quadratic) usually means a loop inside a loop and becomes painful quickly: 10,000 items means 100 million steps.

| Operation | `list` | `dict` / `set` | `collections.deque` |
| --- | --- | --- | --- |
| index `x[i]` | O(1) | n/a | O(n) in the middle |
| `append` / add at end | O(1) amortised | O(1) average | O(1) |
| insert or pop at the **front** | **O(n)** | n/a | **O(1)** |
| `x in container` | **O(n)** | **O(1) average** | O(n) |
| delete by value | O(n) | O(1) average | O(n) |
| `sort` | O(n log n) | n/a | n/a |
| `len` | O(1) | O(1) | O(1) |

**Amortised** means "on average over many operations": a list occasionally has to grow its underlying array, but that cost spread over all appends is constant. Dicts and sets are **hash tables**: they compute a hash of the key and jump straight to its slot, which is why membership is O(1) on average. Two lessons that fix a surprising amount of slow code: test membership in a `set` (or `dict`), not a `list`; and use `deque` for queues, never `list.pop(0)`.

### Measuring small things: timeit

**`timeit`** runs a snippet many times and reports the total, which smooths out the noise of a single run. Use it from the command line (`python -m timeit "sum(range(1000))"`) or from code. Run several repeats and take the **minimum**, the run with the least interference from other programs. Use `time.perf_counter()` for ad-hoc timing of larger blocks; never `time.time()`, which can jump when the system clock is adjusted.

### Finding the hotspot: profilers

A **profiler** records where time is spent across a whole program run. There are two kinds:

- A **deterministic (tracing) profiler** hooks every function call and return. **`cProfile`** (standard library) is one: exact call counts, but it adds overhead to every call, which can distort programs with many tiny functions. Run it with `python -m cProfile -s cumulative app.py`, or around a block of code, and read the results with `pstats`.
- A **sampling (statistical) profiler** interrupts the program many times per second and notes which function is running. Overhead is tiny, so it can be used on production processes. Python 3.15 (October 2026) ships one in the standard library: **`profiling.sampling`** (PEP 799, nicknamed Tachyon), for example `python -m profiling.sampling run --flamegraph -o profile.html app.py`, or `attach <PID>` for a running process (attaching needs elevated permissions on most systems). In 3.15 `cProfile` also lives on as `profiling.tracing`. For older versions, the third-party **py-spy** does the same job (`py-spy record -o profile.svg -- python app.py`), and **Scalene** adds per-line CPU and memory.

Key columns in `cProfile` output: **`ncalls`** (how many times the function ran), **`tottime`** (time in the function itself, excluding functions it called), and **`cumtime`** (cumulative: including everything it called). Sort by `cumtime` to find the expensive top-level path, then by `tottime` to find the function actually burning CPU.

A **flame graph** visualises samples as stacked bars: the width of each bar is the share of time spent in that function (including its callees), so wide bars at the top of a stack are your hotspots.

### Memory

Python objects carry overhead: every `int` is a full object (28 bytes for small values on 64-bit CPython), and a list stores 8-byte pointers to those objects. `sys.getsizeof(obj)` reports the size of one object (not what it references). **`tracemalloc`** (standard library) tracks memory allocations and their source lines; `get_traced_memory()` returns current and **peak** usage, and snapshots can be compared to find leaks. Practical memory savers: process data as a stream with **generators** instead of building lists; use `__slots__` (or `@dataclass(slots=True)`) for millions of small objects; and store numeric data in NumPy arrays (8 bytes per float, no per-element object).

### The toolbox of fixes, cheapest first

| Fix | When | Typical gain |
| --- | --- | --- |
| Better algorithm or data structure | O(n²) loops, list membership, `pop(0)` | 10x to 1000x |
| Do less work: cache with `functools.cache` / `lru_cache`, hoist work out of loops, early exit | repeated identical calculations | large, varies |
| Use built-ins and the standard library (`sum`, `sorted`, `str.join`, `collections.Counter`) | hand-written loops doing the same | 2x to 10x |
| Batch I/O (one query instead of N, bulk inserts) | database or API calls inside loops | often the biggest real-world win |
| Concurrency for waiting (threads, asyncio) | I/O-bound programs | proportional to overlap |
| Vectorise with NumPy or pandas | numeric loops over arrays | 10x to 100x |
| Multiprocessing | CPU-bound pure Python on many cores | up to number of cores |
| Compiled extensions: Cython, mypyc, Numba, Rust via PyO3 | a proven hot loop that must stay in Python's ecosystem | 10x to 100x |
| Alternative runtime: PyPy | long-running pure-Python code | often several times |

**Vectorisation** means expressing an operation on a whole array at once (`prices * qty`) so that the loop runs inside NumPy's compiled C code instead of the Python interpreter, avoiding per-element interpreter overhead.

CPython itself keeps getting faster: 3.11 brought a large speed-up through the **specialising adaptive interpreter**, and 3.13 onward include an **experimental JIT** compiler, off by default and still evolving in 3.15. Upgrading Python is often a free win; re-measure after you do.

```mermaid
flowchart TD
  A["Hotspot found"] --> B{"Waiting on I/O?"}
  B -->|yes| C["Batch calls, cache, asyncio or threads"]
  B -->|no| D{"Wrong complexity?"}
  D -->|yes| E["Better algorithm or data structure"]
  D -->|no| F{"Numeric array work?"}
  F -->|yes| G[NumPy vectorisation]
  F -->|no| H["Multiprocessing or compiled extension"]
```

## Explained simply

Imagine a slow supermarket checkout. You could buy the cashier faster shoes (micro-optimisation), but first stand and **watch** for ten minutes (profile). You might discover the cashier walks to the back room to check the price of every item, because the price list is a stack of paper they flip through page by page (a list scan, O(n)). Giving them a barcode scanner (a set/dict lookup, O(1)) fixes it far better than any shoes.

A sampling profiler is a manager glancing at the cashier every few seconds and writing down what they're doing; after an hour the notes show where the time goes, without slowing the cashier down. A tracing profiler is someone timing every single movement with a stopwatch: exact, but the cashier gets self-conscious and slower. NumPy is replacing "scan each item by hand" with a conveyor belt that weighs the whole basket at once.

## Example

### 1. Big-O in practice with timeit

```python
import timeit
from collections import deque

n = 100_000
data_list = list(range(n))
data_set = set(data_list)
target = n - 1                          # worst case for the list: the last element

# timeit runs the statement `number` times and returns the total seconds
t_list = timeit.timeit(lambda: target in data_list, number=200)
t_set = timeit.timeit(lambda: target in data_set, number=200)
print(f"list membership: {t_list * 1e6 / 200:8.1f} µs per lookup")   # O(n) scan
print(f"set membership:  {t_set * 1e6 / 200:8.3f} µs per lookup")    # O(1) hash lookup


def drain_list(k: int) -> None:
    q = list(range(k))
    while q:
        q.pop(0)                        # O(n): shifts every remaining element left


def drain_deque(k: int) -> None:
    q = deque(range(k))
    while q:
        q.popleft()                     # O(1): deque is built for both ends


for fn in (drain_list, drain_deque):
    best = min(timeit.repeat(lambda: fn(50_000), number=1, repeat=3))   # min = least noisy
    print(f"{fn.__name__:<11} {best * 1000:7.1f} ms")
```

```text
list membership:    414.8 µs per lookup
set membership:     0.048 µs per lookup
drain_list    180.7 ms
drain_deque     1.4 ms
```

Measured on CPython 3.13 on a laptop-class machine; your absolute numbers will differ, but the ratios (thousands of times for membership, over 100x for the queue) are what matter, and they grow with `n`.

### 2. Profiling a slow report with cProfile

A report computes revenue from VIP customers. It "feels slow". Profile it instead of guessing:

```python
import cProfile
import pstats
import random

random.seed(0)
ORDERS = [{"customer": f"c{random.randrange(2000)}", "amount": random.randrange(1, 500)}
          for _ in range(20_000)]
VIP_IDS = [f"c{i}" for i in range(0, 2000, 7)]          # a list of 286 ids


def is_vip(customer: str) -> bool:
    return customer in VIP_IDS                          # O(len(VIP_IDS)) per call


def vip_revenue(orders) -> int:
    total = 0
    for order in orders:
        if is_vip(order["customer"]):
            total += order["amount"]
    return total


if __name__ == "__main__":
    with cProfile.Profile() as prof:                    # 3.8+: profiler as a context manager
        print("VIP revenue:", vip_revenue(ORDERS))
    stats = pstats.Stats(prof).strip_dirs().sort_stats("cumulative")
    stats.print_stats(3)                                # top 3 rows
```

```text
VIP revenue: 722903
         20004 function calls in 0.052 seconds

   Ordered by: cumulative time

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
        1    0.005    0.005    0.051    0.051 report.py:15(vip_revenue)
    20000    0.047    0.000    0.047    0.000 report.py:11(is_vip)
        1    0.000    0.000    0.000    0.000 {built-in method builtins.print}
```

`is_vip` has 90% of the `tottime`: each call scans a list. Change one line:

```python
VIP_IDS = frozenset(f"c{i}" for i in range(0, 2000, 7))   # O(1) membership
```

```text
VIP revenue: 722903
         20004 function calls in 0.005 seconds
```

Same answer, ten times faster, and the gap widens as the VIP list grows. On Python 3.15 you could get a flame graph of the same run with `python -m profiling.sampling run --flamegraph -o profile.html report.py`.

### 3. Real world: memory with tracemalloc, then NumPy for numeric work

```python
import sys
import time
import tracemalloc

import numpy as np          # third-party: pip install numpy

N = 1_000_000

# 1) memory: a list materialises every value, a generator produces them one at a time
tracemalloc.start()
total = sum([x * x for x in range(N)])          # builds a 1M-element list first
_, peak_list = tracemalloc.get_traced_memory()  # returns (current, peak) in bytes
tracemalloc.reset_peak()
total_gen = sum(x * x for x in range(N))        # generator expression: no list
_, peak_gen = tracemalloc.get_traced_memory()
tracemalloc.stop()
print(f"same result: {total == total_gen}")
print(f"peak with list:      {peak_list / 1e6:6.1f} MB")
print(f"peak with generator: {peak_gen / 1e6:6.3f} MB")

# 2) size of individual objects
print(f"one int object: {sys.getsizeof(12345)} bytes, "
      f"numpy int64 element: {np.dtype(np.int64).itemsize} bytes")

# 3) speed: pure Python loop vs NumPy vectorised arithmetic
prices = np.random.default_rng(0).uniform(1, 100, N)
qty = np.random.default_rng(1).integers(1, 10, N)

start = time.perf_counter()
revenue_py = sum(p * q for p, q in zip(prices.tolist(), qty.tolist()))
t_py = time.perf_counter() - start

start = time.perf_counter()
revenue_np = float(np.dot(prices, qty))        # one call; the loop runs in compiled C
t_np = time.perf_counter() - start

print(f"python loop: {t_py * 1000:6.1f} ms")
print(f"numpy:       {t_np * 1000:6.1f} ms  (~{t_py / t_np:.0f}x faster)")
print(f"close enough: {abs(revenue_py - revenue_np) / revenue_np < 1e-9}")
```

```text
same result: True
peak with list:        40.4 MB
peak with generator:  0.001 MB
one int object: 28 bytes, numpy int64 element: 8 bytes
python loop:   68.5 ms
numpy:          2.6 ms  (~27x faster)
close enough: True
```

The generator version needs almost no memory because only one value exists at a time. NumPy stores raw 8-byte numbers contiguously and runs the multiply-and-sum loop in C, so it is both smaller and much faster. The results differ only in the last floating-point digits, because the additions happen in a different order.

## Pitfalls

- **Optimising without profiling.** Intuition about hotspots is wrong surprisingly often; you rewrite a function that took 2% of the time. Profile first, then fix the top entry.
- **Benchmarking badly.** A single run with `time.time()` on a busy laptop is noise. Use `timeit` or `perf_counter`, repeat several times, take the minimum, and benchmark with realistic data sizes, because O(n²) code looks fine on 100 items.
- **Membership tests on lists inside loops.** `if x in some_list` inside a loop is a hidden O(n²). Convert to a `set` once, outside the loop.
- **`list.pop(0)` or `list.insert(0, x)` as a queue.** Every call shifts all elements. Use `collections.deque`.
- **N+1 queries and calls in loops.** One database query or HTTP request per item dwarfs any CPU work. Fetch in bulk, join in the database, or cache.
- **Looping over NumPy arrays element by element.** That throws away NumPy's advantage and is often slower than plain lists. Express the operation on whole arrays.
- **Unbounded caches.** `@functools.cache` on a function called with ever-new arguments grows forever. Use `lru_cache(maxsize=...)` and only cache pure functions (same input, same output).
- **Reaching for C or Rust too early.** Extensions add build complexity and a second language. Exhaust algorithm, data-structure and NumPy fixes first.

> **Note:** The order of attack is: measure, then fix the algorithm or data structure, then do less work (cache, batch), then move hot loops into compiled code. Re-measure after every change, and stop as soon as you meet your target.

## Revision questions

<details>
<summary>What is the difference between `tottime` and `cumtime` in cProfile output?</summary>

`tottime` is the time spent inside the function's own code, excluding the functions it calls. `cumtime` includes everything it called. A high `cumtime` but low `tottime` means the cost is in callees; a high `tottime` means the function itself is the hotspot.

</details>

<details>
<summary>Why is `x in my_set` O(1) on average but `x in my_list` O(n)?</summary>

A set is a hash table: Python hashes `x` and jumps directly to the slot where it would be stored. A list has no index by value, so Python must compare `x` with each element in turn until it finds a match or reaches the end.

</details>

<details>
<summary>When would you choose a sampling profiler over cProfile?</summary>

When the overhead of tracing every call would distort or slow the program too much (many small functions, latency-sensitive code), or when you need to profile a running production process without restarting it. Sampling profilers such as `profiling.sampling` (3.15+) or py-spy have very low overhead at the cost of approximate counts.

</details>

<details>
<summary>What would happen to memory if you replaced a generator expression with a list comprehension when summing 100 million numbers?</summary>

The list comprehension builds the entire list first: roughly 100 million object pointers plus the integer objects, several gigabytes, possibly exhausting RAM. The generator yields one value at a time, so memory stays constant regardless of size.

</details>

<details>
<summary>Why is NumPy so much faster than a Python loop for array arithmetic?</summary>

NumPy stores numbers as raw, contiguous machine values and runs the loop in compiled C (often using SIMD instructions), avoiding the interpreter's per-element work: creating int or float objects, type checks and dispatch on every operation.

</details>

<details>
<summary>Practical: a function `fib(n)` uses naive recursion and `fib(35)` takes seconds. Make it fast with one line from the standard library.</summary>

```python
from functools import cache

@cache                      # remembers results: each n computed once
def fib(n: int) -> int:
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(35))              # 9227465, instantly
```

Caching turns the exponential number of repeated calls into one call per `n` (linear).

</details>

## Related

- [[data-structures]]
- [[concurrency]]
- [[iterators-generators]]
- [[data-science/numpy-arrays]]
- [[golang/profiling-go]]
- [[nodejs/performance-node]]
