---
title: "Iterators and generators"
summary: "How for loops really work: iterables vs iterators, the __iter__/__next__ protocol, generator functions with yield, generator expressions, lazy pipelines, yield from, and the itertools toolkit."
parent: functions-and-scope
order: 20
level: intermediate
tags: [python]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

Suppose you need the total of a number computed from every line of a 10 GB log file. The obvious approach, read all lines into a list and then loop over the list, needs 10 GB of memory before you add the first number. Or you need "the first square number above 200": building a list of squares first means guessing how long the list must be.

Both problems have the same fix: produce items **one at a time, only when asked**, instead of building everything up front. Python's `for` loop is already built around this idea, which is why it works the same on lists, strings, dicts and open files. Iterators are the mechanism underneath, and generators are the easy way to write your own.

### The picture to keep in your head

Think of a book and a bookmark.

- An **iterable** is the book: something that *can* be read from start to end. Lists, strings, tuples, dicts, sets, ranges and open files are all iterables. You can read the same book many times.
- An **iterator** is a bookmark in that book. It knows only one thing: where it is. Each time you ask it for the next item, it hands one over and moves forward. When it passes the last page, it is used up. To read again you need a fresh bookmark. You can have several bookmarks in one book, each at a different page.
- The built-in **`iter(book)`** gives you a new bookmark. The built-in **`next(bookmark)`** hands you the next item. When nothing is left, `next()` signals the end by raising **`StopIteration`** (a special exception that means "finished", not "something went wrong").
- A **generator** is a storyteller who tells a story one sentence at a time. You say "next", they say one sentence and pause, remembering exactly where they were. They never write the whole story down, so they can tell an endless one. But a sentence once told is gone. A generator is just an iterator you write as a function, using the keyword **`yield`**.
- Computing items only when asked is called **lazy** evaluation. Building everything at once, as a list does, is **eager**.

### What a `for` loop really does

```python
for x in [10, 20, 30]:
    print(x)
```

Python turns this into: get a bookmark with `iter(...)`, call `next()` on it, run the body with the result, repeat, and stop quietly when `StopIteration` appears. Every tool that walks through items (`list()`, `sum()`, `sorted()`, `in`, unpacking like `a, b = pair`) uses those same two steps.

### Step by step: tracing a generator

```python
def evens_up_to(limit):
    print("  [start]")
    n = 0
    while n <= limit:
        print(f"  [about to yield {n}]")
        yield n
        n += 2
    print("  [done]")

gen = evens_up_to(4)
print("created")
print(next(gen))
print(next(gen))
for x in gen:
    print(x)
print(list(gen))
```

1. `gen = evens_up_to(4)` runs **none** of the function body. Because the function contains `yield`, calling it just returns a **generator object**, paused before the first line. So the first output is `created`, not `[start]`.
2. The first `next(gen)` starts the body: it prints `[start]`, sets `n = 0`, prints `[about to yield 0]`, reaches `yield 0`, hands 0 out, and **freezes**. The local variable `n` and the position in the loop are saved.
3. The second `next(gen)` resumes right after the `yield`: `n += 2` makes `n` 2, the loop check passes, it prints `[about to yield 2]` and yields 2.
4. The `for` loop keeps calling `next()` on the same generator. It resumes, `n` becomes 4, it yields 4, and the loop prints 4.
5. The `for` loop asks again. `n` becomes 6, the `while` condition fails, `[done]` prints, and the function ends. Ending the function raises `StopIteration`, which the `for` loop treats as "finished".
6. `list(gen)` gives `[]`. The generator is used up, and asking it again gives nothing, with no error.

| Call | Resumes at | `n` when paused | Value handed out |
| --- | --- | --- | --- |
| `next` #1 | top of body | 0 | 0 |
| `next` #2 | after `yield` | 2 | 2 |
| `for` loop | after `yield` | 4 | 4 |
| `for` loop | after `yield` | (finished) | `StopIteration` |
| `list(gen)` | (finished) | | `[]` |

Two lessons from this trace: generator code runs only when someone asks for a value, and a generator can be walked through exactly once.

### Generator expressions and pipelines

A **generator expression** looks like a list comprehension in round brackets: `(x * x for x in nums)`. It is lazy, while `[x * x for x in nums]` builds the whole list. Inside a function call you can drop the extra brackets: `sum(x * x for x in nums)`. On a million numbers, the list version holds a million results in memory; the generator holds one at a time.

Because each generator pulls items from the one before it, you can chain small generators into a **pipeline**: one stage reads lines, the next drops blank lines, the next parses them, the next keeps only errors. Nothing runs until the last step (a `for` loop or `sum`) starts asking. Then a single line travels through every stage before the next line is read, so memory stays tiny however big the file is.

### Laziness has a price

- **Single use.** Looping over a generator a second time silently gives nothing. If you need the items twice, store them in a list.
- **No length or indexing.** `len(gen)` and `gen[0]` fail. Use `next(gen)` for the first item or `itertools.islice` for a slice.
- **Late surprises.** Because the body only runs on the first `next()`, an error in it shows up later than you might expect.
- **Infinite is fine, until it isn't.** An endless generator is safe if you only take what you need, but `list()` on it never finishes.

The `itertools` module is a toolbox of ready-made lazy pieces: `count()` counts forever, `islice()` takes the first n items of anything, `chain()` joins iterables, `batched()` (Python 3.12+) groups items into fixed-size tuples, and `pairwise()` gives neighbouring pairs.

### How you will use this

- Reading big files line by line: `for line in open(path)` is already lazy; write generator stages to filter and parse.
- Feeding totals and checks: `sum(...)`, `any(...)`, `max(...)` with a generator expression instead of a list.
- Finding the first match: `next(x for x in items if condition)` stops as soon as it finds one.
- Writing a custom sequence (pages from an API, nodes in a tree): a generator function with `yield`, and `yield from` to hand over to a nested generator.
- Debugging "my second loop does nothing": you are reusing a used-up iterator.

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
