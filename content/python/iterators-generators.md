---
title: "Iterators and generators"
summary: "How for loops really work: iterables vs iterators, the __iter__/__next__ protocol, generator functions with yield, generator expressions, lazy pipelines, yield from, and the itertools toolkit."
parent: functions-and-scope
order: 20
level: intermediate
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/glossary.html#term-iterator
  - https://docs.python.org/3/library/stdtypes.html#iterator-types
  - https://docs.python.org/3/reference/expressions.html#yield-expressions
  - https://docs.python.org/3/howto/functional.html
  - https://docs.python.org/3/library/itertools.html
  - https://peps.python.org/pep-0255/
  - https://peps.python.org/pep-0380/
---

## TL;DR

An **iterable** is anything you can loop over (lists, strings, dicts, files); an **iterator** is the object that actually hands out the items one at a time via `next()` and remembers its position. A `for` loop calls `iter()` on the iterable, then `next()` repeatedly until `StopIteration`. A **generator** is the easiest way to write an iterator: a function with `yield` that pauses and resumes, producing values **lazily** (only when asked). Lazy pipelines of generators and `itertools` process huge or infinite data with tiny memory.

## Core idea

### Iterable vs iterator

| | Iterable | Iterator |
| --- | --- | --- |
| Definition | Can produce an iterator | Produces the next item |
| Required method | `__iter__()` returning an iterator (or a `__getitem__` sequence) | `__next__()` plus `__iter__()` returning itself |
| Examples | `list`, `str`, `dict`, `set`, `range`, `tuple` | File objects, generators, `zip(...)`, `map(...)`, `enumerate(...)`, `iter(list)` |
| Reusable? | Yes, each `iter()` gives a fresh iterator | No, single pass; once exhausted, stays empty |
| Knows its length? | Often (`len(list)`) | Usually not |

The **iterator protocol** is just these two methods (Python's "**dunder**" methods, named with double underscores; see [[data-model-dunder]]):

- `iter(obj)` calls `obj.__iter__()` and returns an iterator.
- `next(it)` calls `it.__next__()` and returns the next item, or raises `StopIteration` when there are no more.

### What a for loop really does

```python
for x in items:
    body(x)
```

is roughly:

```python
it = iter(items)
while True:
    try:
        x = next(it)
    except StopIteration:
        break
    body(x)
```

Everything that consumes iterables uses this protocol: `for`, `list()`, `sum()`, `sorted()`, `in`, unpacking `a, b = ...`, `str.join`, comprehensions.

```mermaid
sequenceDiagram
  participant L as for loop
  participant I as iterator
  L->>I: iter(items)
  loop until exhausted
    L->>I: next()
    I-->>L: item
    L->>L: run body
  end
  L->>I: next()
  I-->>L: raises StopIteration
  L->>L: exit loop
```

### Generators: iterators written as functions

Writing a class with `__iter__` and `__next__` works, but is verbose. A **generator function** is any function containing `yield`. Calling it does **not** run the body; it returns a **generator object** (which is an iterator). Each `next()` runs the body until the next `yield`, hands that value out, and **freezes** the function's state (local variables, position). The next `next()` resumes exactly there. When the function returns, the generator raises `StopIteration`.

```mermaid
stateDiagram-v2
  [*] --> Created: call gen()
  Created --> Running: next()
  Running --> Suspended: yield value
  Suspended --> Running: next()
  Running --> Finished: return or end of body
  Finished --> [*]: StopIteration
```

### Lazy vs eager

**Eager** evaluation computes everything now and stores it (a list). **Lazy** evaluation computes each value only when requested (a generator). Laziness means:

- **Memory**: a generator over a 10 GB log file holds one line at a time.
- **Infinite sequences** are possible: `itertools.count()` never ends, and that is fine if you only take what you need.
- **Early exit**: if you stop after the first match, the rest is never computed.
- **Single pass**: you cannot rewind or reuse a generator. Store results in a list if you need them twice.

### Generator expressions

A **generator expression** is a comprehension in parentheses: `(x * x for x in nums)`. It is lazy, unlike the list comprehension `[x * x for x in nums]`. When it is the only argument to a function, you can drop the extra parentheses: `sum(x * x for x in nums)`.

### Pipelines

Because each generator pulls items from the one before it, you can chain small generators into a **pipeline**, like Unix pipes. Nothing happens until the final consumer (a `for` loop, `sum`, `list`) starts pulling; then one item at a time flows through all stages.

### yield from and generator extras

- `yield from other` delegates to another iterable, yielding each of its items (and passing through `send`/`throw` for advanced use). It flattens recursive generators neatly.
- A generator's `return value` becomes the `value` of the `StopIteration`, and the result of `yield from`.
- `gen.send(x)` resumes a generator and makes the paused `yield` expression evaluate to `x`; `gen.close()` stops it early (running any `finally`). These power coroutine patterns, though modern async code uses `async`/`await` (see [[asyncio]]).

### The itertools toolkit

`itertools` is a standard library module of fast, lazy building blocks:

| Function | Produces |
| --- | --- |
| `count(start, step)` | Infinite counter |
| `islice(it, stop)` / `islice(it, start, stop)` | A slice of any iterator (like `[:n]` for lazy data) |
| `chain(a, b, ...)` | `a`'s items then `b`'s |
| `batched(it, n)` (3.12+) | Tuples of up to `n` items |
| `pairwise(it)` (3.10+) | Overlapping pairs `(a, b), (b, c), ...` |
| `groupby(it, key)` | Runs of consecutive items with equal keys (sort first!) |
| `accumulate(it)` | Running totals |
| `takewhile(pred, it)` / `dropwhile` | Items while a condition holds / after it stops holding |
| `zip_longest(a, b)` | Like `zip` but pads the shorter one |
| `product`, `permutations`, `combinations` | Combinatorics |
| `tee(it, n)` | Split one iterator into `n` independent ones |

Built-ins `zip`, `map`, `filter`, `enumerate`, `reversed` are also lazy iterators.

## Explained simply

An iterable is a book. An iterator is a bookmark in that book. You can have several bookmarks in the same book at different pages, and each knows only where *it* is. When a bookmark reaches the last page, it is done; to read again you take a fresh bookmark (call `iter()` again).

A generator is a storyteller who tells a story one sentence at a time. You say "next", they say one sentence and pause, remembering exactly where they were. They do not write the whole story down first, so they can tell an endless story without running out of paper. But once a sentence is told, it is gone; if you want to hear it again, you need to have written it down yourself.

A pipeline is an assembly line where each worker takes one item from the previous worker, does their job, and passes it on. The line only moves when the last worker asks for the next item.

## Example

### 1. The protocol by hand, and a generator function

```python
nums = [10, 20, 30]
it = iter(nums)            # get an iterator (a "bookmark")
print(next(it), next(it))
print(list(it))            # consumes what is left
print(list(it))            # exhausted: nothing left

def countdown(n):
    print("starting")      # does not run until the first next()
    while n > 0:
        yield n            # pause here, hand out n
        n -= 1
    print("liftoff")

gen = countdown(3)
print(type(gen).__name__)
print(next(gen))
for value in gen:          # the for loop continues where next() left off
    print(value)
```

Expected output:

```text
10 20
[30]
[]
generator
starting
3
2
1
liftoff
```

### 2. Lazy vs eager, infinite sequences and itertools

```python
import sys
from itertools import count, islice, batched, pairwise, accumulate, takewhile

eager = [n * n for n in range(1_000_000)]
lazy = (n * n for n in range(1_000_000))
print(sys.getsizeof(eager) > 1_000_000, sys.getsizeof(lazy) < 500)   # list is huge, generator tiny

def fibonacci():
    a, b = 0, 1
    while True:                       # infinite: fine because we only take a few
        yield a
        a, b = b, a + b

print(list(islice(fibonacci(), 10)))
print(list(takewhile(lambda x: x < 50, fibonacci())))
print(list(batched("ABCDEFG", 3)))                    # Python 3.12+
print([b - a for a, b in pairwise([3, 7, 8, 15])])    # differences between neighbours
print(list(accumulate([5, 10, 20])))                  # running total
print(next(n for n in count(1) if n * n > 200))       # first square above 200, lazily
```

Expected output:

```text
True True
[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
[('A', 'B', 'C'), ('D', 'E', 'F'), ('G',)]
[4, 1, 7]
[5, 15, 35]
15
```

### 3. Real-world: a streaming log-processing pipeline

This processes lines one at a time, so it would work identically on a file with a billion lines (replace the list with `open("app.log", encoding="utf-8")`, which is itself a lazy iterator over lines).

```python
from itertools import groupby

raw_lines = [
    "2026-12-06T10:00:01 INFO user=ada action=login",
    "2026-12-06T10:00:02 ERROR user=bob action=pay code=502",
    "",
    "2026-12-06T10:05:10 ERROR user=ada action=pay code=500",
    "# comment line",
    "2026-12-06T11:00:00 ERROR user=eve action=login code=401",
    "2026-12-06T11:20:00 INFO user=bob action=logout",
]

def non_empty(lines):
    for line in lines:
        line = line.strip()
        if line and not line.startswith("#"):
            yield line

def parse(lines):
    for line in lines:
        timestamp, level, *pairs = line.split()        # star-unpack the key=value parts
        yield {"hour": timestamp[11:13], "level": level, **dict(p.split("=") for p in pairs)}

def only(level, records):
    return (r for r in records if r["level"] == level)  # generator expression stage

def walk(tree):
    """Recursive generator using yield from to flatten nested lists."""
    for node in tree:
        if isinstance(node, list):
            yield from walk(node)
        else:
            yield node

errors = only("ERROR", parse(non_empty(raw_lines)))    # nothing has run yet
for hour, group in groupby(errors, key=lambda r: r["hour"]):   # input already in time order
    items = list(group)
    print(hour, len(items), sorted(r["code"] for r in items))

print(list(walk([1, [2, [3, 4]], 5])))
```

Expected output:

```text
10 2 ['500', '502']
11 1 ['401']
[1, 2, 3, 4, 5]
```

## Pitfalls

- **Iterating a generator or iterator twice.** The second pass is silently empty. Convert to a list if you need multiple passes, or call the generator function again to get a fresh one.
- **Calling `len()` or indexing a generator.** Generators have no length and no `[0]`. Use `list(...)` (if finite and small), `next(...)` for the first item, or `itertools.islice` for a slice.
- **Using `groupby` on unsorted data.** It only groups *consecutive* equal keys. Sort by the same key first (or use a dict/`defaultdict` to group).
- **Expecting a generator function to run when called.** `gen = countdown(3)` runs nothing; code before the first `yield` executes on the first `next()`. Validation errors therefore surface late. Put argument checks in a normal wrapper function that returns the generator if you need them to fail fast.
- **Consuming an infinite iterator eagerly.** `list(count())` or `sorted(fibonacci())` never finishes. Always bound it with `islice`, `takewhile` or a `break`.
- **Closing a file while a lazy pipeline still needs it.** If a generator reads from a file opened in a `with` block, consume it *inside* that block; once the block exits, the next read raises `ValueError: I/O operation on closed file`.
- **Raising `StopIteration` inside a generator.** Since Python 3.7 (PEP 479) it is turned into `RuntimeError`. Use `return` to end a generator.

> **Note:** Iterables can be looped many times; iterators (including every generator) are single-use. Most iterator bugs are a second loop over something that was already consumed.

## Revision questions

<details>
<summary>What is the difference between an iterable and an iterator?</summary>

An iterable can produce an iterator via `iter()` (it has `__iter__`). An iterator produces items via `next()` (it has `__next__`), remembers its position, and is exhausted after one pass. Every iterator is also iterable (its `__iter__` returns itself).

</details>

<details>
<summary>What happens, step by step, when you call a generator function and then call next() on the result?</summary>

Calling it creates a generator object without running the body. Each `next()` runs the body until the next `yield`, returns that value, and suspends with all local state saved. When the body finishes, `next()` raises `StopIteration`.

</details>

<details>
<summary>Why would you choose a generator expression over a list comprehension?</summary>

When the data is large, infinite, or only needed once (for example fed into `sum`, `any` or a `for` loop): a generator produces items lazily with constant memory and can stop early. Use a list when you need to reuse, index or measure the results.

</details>

<details>
<summary>What would happen if you ran sum(gen) twice on the same generator?</summary>

The first call consumes all the items and returns the total; the second sees an exhausted iterator and returns `0`, with no error.

</details>

<details>
<summary>What does yield from do?</summary>

It delegates to another iterable or generator, yielding each of its values in turn, and evaluates to that sub-generator's return value. It is the clean way to write recursive generators and to compose generators.

</details>

<details>
<summary>Practical: write a generator chunks(iterable, n) that yields lists of n items (last one may be shorter), without using itertools.batched.</summary>

```python
def chunks(iterable, n):
    chunk = []
    for item in iterable:
        chunk.append(item)
        if len(chunk) == n:
            yield chunk
            chunk = []
    if chunk:
        yield chunk

print(list(chunks(range(7), 3)))   # [[0, 1, 2], [3, 4, 5], [6]]
```

</details>

## Related

- [[functions-and-scope]]
- [[control-flow]]
- [[data-structures]]
- [[data-model-dunder]]
- [[asyncio]]
- [[file-io]]
