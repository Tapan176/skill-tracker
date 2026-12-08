---
title: "itertools and functools"
summary: "The standard-library toolbox for iterators and functions: chain, islice, groupby, product, combinations, accumulate and batched (3.12), plus partial, reduce, cache, cached_property, singledispatch and total_ordering."
parent: functions-and-scope
order: 40
level: intermediate
tags: [python, itertools, functools, iterators, caching]
updated: 2026-12-08
sources:
  - https://docs.python.org/3/library/itertools.html
  - https://docs.python.org/3/library/functools.html
  - https://docs.python.org/3/library/operator.html
  - https://docs.python.org/3/howto/functional.html
---

## TL;DR

`itertools` is a set of fast, **lazy** building blocks for looping: chaining, slicing, grouping, combining and accumulating iterables without building big lists. `functools` is a set of tools for working with functions: `partial` pre-fills arguments, `cache`/`lru_cache` memoize results, `cached_property` computes an attribute once, `singledispatch` picks an implementation by argument type, and `total_ordering` fills in comparison methods. Learn the half-dozen you will use weekly and look up the rest.

## Core idea

### Why two modules

Python's `for` loop works on any **iterable** (see [[iterators-generators]]). `itertools` provides ready-made iterables that combine or reshape other iterables. Because they are **lazy** (they produce one item at a time), they use constant memory and work on infinite streams. `functools` is the companion for *higher-order functions* (functions that take or return functions, see [[lambdas-functional]]).

Both modules replace hand-written loops with named, tested, C-speed operations. The rule of thumb: if you are about to write nested loops, index juggling, or a manual cache dictionary, check these modules first.

```mermaid
flowchart LR
  S["Source iterables"] --> T1["chain / islice / groupby"]
  T1 --> T2["product / combinations"]
  T2 --> T3["accumulate / batched"]
  T3 --> C["Consumer: for, list, sum"]
```

### itertools: infinite iterators

| Function | Result |
| --- | --- |
| `count(start=0, step=1)` | start, start+step, ... forever |
| `cycle(iterable)` | repeats the items over and over |
| `repeat(x, times)` | `x` repeated (forever if `times` omitted) |

Infinite iterators must be limited, usually with `islice` or by pairing with a finite `zip`.

### itertools: combining and slicing

- `chain(a, b, c)` walks `a`, then `b`, then `c` as one stream. `chain.from_iterable(list_of_lists)` flattens one level.
- `islice(it, stop)` or `islice(it, start, stop, step)` is slicing for any iterator (no negative indexes). It consumes items from the iterator as it goes.
- `zip_longest(a, b, fillvalue=...)` is like `zip` but runs until the *longest* input ends.
- `pairwise(it)` (3.10+) yields overlapping neighbours: `(a,b), (b,c), (c,d)`.
- `batched(it, n)` (**3.12+**) yields tuples of length `n`; the last may be shorter. Python 3.13 added `strict=True` to raise an error if the last batch is short.
- `takewhile(pred, it)` yields while the predicate is true, `dropwhile` skips while it is true, `compress(data, selectors)` filters by a parallel list of booleans, and `filterfalse(pred, it)` is the opposite of `filter`.
- `starmap(f, iterable_of_tuples)` is `map` where each tuple is unpacked as arguments.
- `tee(it, n)` splits one iterator into `n` independent ones (buffering the items in between, so use it with care).

### itertools: grouping

`groupby(iterable, key=None)` collects **consecutive** items that share the same key into `(key, group)` pairs. It does not sort for you. If equal keys are not adjacent they end up in separate groups, so sort by the same key first. Each `group` is itself a lazy iterator that becomes invalid when you advance to the next group, so convert it with `list(group)` if you need it later.

### itertools: combinatorics

These generate every arrangement of the input. They are lazy, but the number of results grows very fast.

| Function | What it yields | `("abc", 2)` gives |
| --- | --- | --- |
| `product(a, b)` | Cartesian product (every pair of choices) | n/a, see below |
| `permutations(x, r)` | Ordered selections, no repeats | `ab ac ba bc ca cb` (6) |
| `combinations(x, r)` | Unordered selections, no repeats | `ab ac bc` (3) |
| `combinations_with_replacement(x, r)` | Unordered, items may repeat | `aa ab ac bb bc cc` (6) |

`product("ab", [1, 2])` gives `('a',1) ('a',2) ('b',1) ('b',2)`. `product(x, repeat=n)` multiplies an iterable with itself. A `product` replaces nested loops cleanly.

### itertools: accumulate

`accumulate(it)` yields **running totals**: `1, 2, 3, 4` becomes `1, 3, 6, 10`. Pass a two-argument function to change the operation (`operator.mul` for running products, `max` for a running maximum) and `initial=` (3.8+) to start from a seed value, which is also emitted first. It is like `functools.reduce` that shows every intermediate step.

### functools: partial and reduce

`functools.partial(func, *args, **kwargs)` returns a new callable with some arguments fixed (**partial application**). It is cleaner than a lambda for pre-filling and keeps `.func`, `.args`, `.keywords`.

`functools.reduce(func, iterable, initial)` folds an iterable into a single value by repeatedly applying a two-argument function. For common cases, `sum`, `max`, `min`, `any`, `all` and `math.prod` are clearer. The `operator` module (`operator.add`, `operator.mul`) supplies function versions of operators for use with `reduce` and `accumulate`.

### functools: caching with cache and lru_cache

**Memoization** means storing the result of a function call keyed by its arguments so repeated calls with the same arguments skip the work.

- `@functools.cache` (3.9+) is an unbounded cache. It is the same as `lru_cache(maxsize=None)` but simpler and faster.
- `@functools.lru_cache(maxsize=128)` keeps at most `maxsize` results and discards the **least recently used** when full. It is the safe choice for functions with many possible arguments. `maxsize=None` makes it unbounded.
- Both expose `f.cache_info()` (hits, misses, size) and `f.cache_clear()`.

Rules: the function's arguments must be **hashable** (no lists or dicts), and the function should be **pure** (same arguments always give the same result without side effects), or you will serve stale answers. Caching methods with `@cache` keeps `self` alive for the life of the cache, which can leak memory.

```mermaid
flowchart TD
  A["Call f with args"] --> B{"Args in cache?"}
  B -- "yes" --> C["Return stored result"]
  B -- "no" --> D["Run the function"]
  D --> E["Store result"]
  E --> C
```

### functools: cached_property

`@functools.cached_property` (3.8+) turns a method into an attribute that is computed **once per instance** on first access and then stored in the instance's `__dict__`. Later reads are plain attribute reads. It needs an instance `__dict__` (so it does not work with `__slots__` classes lacking one), and to refresh it you delete the attribute (`del obj.heavy`). Unlike `@property` plus `@cache`, it does not keep the instance alive in a global cache. See [[oop]] for properties.

### functools: singledispatch

`@functools.singledispatch` turns a function into a **generic function** whose implementation is chosen by the **type of its first argument**. You write a default, then register type-specific versions with `@fn.register`. It replaces long `if isinstance(...)` chains. A registered implementation can take its type from the annotation of the first parameter (`def _(x: int)`) or from `register(int)`. For methods, use `singledispatchmethod`.

### functools: total_ordering

If a class defines `__eq__` and **one** of `__lt__`, `__le__`, `__gt__` or `__ge__`, `@functools.total_ordering` generates the remaining comparison methods. It is a convenience for hand-written classes; for data-holding classes, `@dataclass(order=True)` (see [[dataclasses-typing]]) is usually better. Generated methods are slightly slower than hand-written ones. The underlying dunder methods are covered in [[data-model-dunder]].

### Other useful functools pieces

- `functools.wraps` preserves metadata inside decorators (see [[decorators]]).
- `functools.cmp_to_key` converts an old-style comparison function into a `key=` function.
- `functools.partialmethod` is `partial` for methods.

## Explained simply

Imagine a **kitchen** with a conveyor belt of ingredients (an iterable).

- `chain` is joining two belts end to end. `islice` is saying "just take items 3 to 7 off the belt". `batched` is putting items in boxes of three.
- `groupby` is a worker who puts a divider after every run of the same kind of item. If the belt is `apple, apple, pear, apple`, you get three groups, not two, because the second apple run is separated. Sort first to bring the apples together.
- `product` is a menu: every starter paired with every main. `combinations` is picking a team of two from four people, order not mattering; `permutations` cares who is first.
- `accumulate` is a running tab at a bar: after each drink you see the total so far.

`functools` is about the **cook**, not the ingredients.

- `partial` is a pre-set blender: "always the smoothie speed".
- `cache` is a notepad by the stove: before cooking a dish you check whether you already wrote down the result. `cached_property` is the same notepad attached to one specific customer.
- `singledispatch` is a head waiter who looks at who walked in (child, adult, vegan) and sends them to the right chef.
- `total_ordering` is a ruler: tell it how to compare "less than" and it works out "greater than or equal" itself.

## Example

### Example 1: itertools in action

```python
from itertools import (accumulate, batched, chain, combinations,
                       groupby, islice, count, pairwise, product)
import operator

# chain: one stream out of several iterables; from_iterable flattens one level
print(list(chain([1, 2], (3,), "ab")))
print(list(chain.from_iterable([[1, 2], [3]])))

# islice on an infinite iterator: start=10, take 3 values
print(list(islice(count(10), 3)))

# product replaces nested loops; combinations picks unordered pairs
print(list(product("ab", [1, 2])))
print(list(combinations("abcd", 2)))

# accumulate: running totals, running product, running maximum, with a seed
print(list(accumulate([1, 2, 3, 4])))
print(list(accumulate([1, 2, 3, 4], operator.mul)))
print(list(accumulate([3, 1, 4, 1, 5], max)))
print(list(accumulate([1, 2, 3], initial=100)))

# batched (Python 3.12+): fixed-size chunks; the last one may be shorter
print(list(batched(range(7), 3)))

# pairwise (3.10+): consecutive differences without index arithmetic
prices = [10, 12, 9, 15]
print([b - a for a, b in pairwise(prices)])

# groupby needs SORTED data; each group is a lazy iterator, so list() it
words = sorted(["avocado", "apple", "banana", "blueberry", "cherry"])
for letter, group in groupby(words, key=lambda w: w[0]):
    print(letter, list(group))

# Without sorting, equal keys that are not adjacent form separate groups
print([(k, len(list(g))) for k, g in groupby("aabaa")])
```

Expected output:

```text
[1, 2, 3, 'a', 'b']
[1, 2, 3]
[10, 11, 12]
[('a', 1), ('a', 2), ('b', 1), ('b', 2)]
[('a', 'b'), ('a', 'c'), ('a', 'd'), ('b', 'c'), ('b', 'd'), ('c', 'd')]
[1, 3, 6, 10]
[1, 2, 6, 24]
[3, 3, 4, 4, 5]
[100, 101, 103, 106]
[(0, 1, 2), (3, 4, 5), (6,)]
[2, -3, 6]
a ['apple', 'avocado']
b ['banana', 'blueberry']
c ['cherry']
[('a', 2), ('b', 1), ('a', 2)]
```

### Example 2: memoization with cache, lru_cache and cached_property

```python
import functools

# Naive recursive Fibonacci is exponential; the cache makes it linear
@functools.cache                      # Python 3.9+; unbounded
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80))
print(fib.cache_info())               # hits and misses show the cache working

# lru_cache with a small limit evicts the least recently used entry
@functools.lru_cache(maxsize=2)
def slow_square(x):
    return x * x

slow_square(1); slow_square(2)        # two misses
slow_square(1)                        # hit (1 is now most recent)
slow_square(3)                        # miss; evicts 2, the least recently used
print(slow_square.cache_info())
slow_square.cache_clear()             # empty the cache

# cached_property: computed once per instance, then a plain attribute
class Report:
    def __init__(self):
        self.calls = 0

    @functools.cached_property
    def total(self):
        self.calls += 1               # count how often the body really runs
        return 42

r = Report()
print(r.total, r.total, r.calls)      # body ran only once
del r.total                           # invalidate the cached value
print(r.total, r.calls)
```

Expected output:

```text
23416728348467685
CacheInfo(hits=78, misses=81, maxsize=None, currsize=81)
CacheInfo(hits=1, misses=3, maxsize=2, currsize=2)
42 42 1
42 2
```

### Example 3: partial, reduce, singledispatch and total_ordering

```python
import functools
import operator

# partial: a base-2 integer parser built from int()
parse_binary = functools.partial(int, base=2)
print(parse_binary("101"))

# reduce with an operator function and an initial value
print(functools.reduce(operator.add, [1, 2, 3], 10))

# singledispatch: behaviour chosen by the type of the first argument
@functools.singledispatch
def describe(x):                      # the fallback for unregistered types
    return f"object {x!r}"

@describe.register                    # type taken from the annotation
def _(x: int):
    return f"int {x}"

@describe.register(list)              # type passed explicitly
def _(x):
    return f"list of {len(x)}"

print(describe(3))
print(describe([1, 2]))
print(describe("s"))

# total_ordering: define __eq__ and ONE ordering method, get the rest
@functools.total_ordering
class Version:
    def __init__(self, n):
        self.n = n

    def __eq__(self, other):
        return self.n == other.n

    def __lt__(self, other):
        return self.n < other.n

print(Version(1) <= Version(2))       # derived from __lt__ and __eq__
print(Version(3) > Version(2))
print(Version(2) >= Version(3))
```

Expected output:

```text
5
16
int 3
list of 2
object 's'
True
True
False
```

## Pitfalls

- **Using `groupby` on unsorted data.** It only groups *adjacent* equal keys, so `"aabaa"` yields three groups. Sort with the same key first, or use a `defaultdict(list)` to group without ordering.
- **Consuming a group after advancing.** The group iterators from `groupby` share the underlying stream, so `[g for k, g in groupby(...)]` gives empty groups. Convert each group with `list(g)` inside the loop.
- **Reusing an exhausted iterator.** Most `itertools` results are one-shot. Looping twice over `chain(...)` gives nothing the second time. Build a list, call `tee` (which buffers memory), or recreate the iterator.
- **Combinatorial explosions.** `permutations(range(12))` has about 479 million items, and `product` of several large inputs multiplies sizes. Lazy iteration saves memory, not time. Check the size first and filter early.
- **Caching impure or unhashable functions.** `@cache` on a function that reads files, the clock or a database returns stale data forever, and passing a list or dict argument raises `TypeError: unhashable type`. Cache only pure functions and pass tuples or frozen values.
- **Unbounded caches and cached methods.** `@cache` on a method stores `self` in a global cache, preventing garbage collection, and an unbounded cache on user-supplied arguments grows without limit. Prefer `lru_cache(maxsize=...)`, or `cached_property` for per-instance values.
- **Expecting `singledispatch` to look at every argument.** It dispatches only on the first argument's type, and it dispatches on the class (so `int` handles `bool` too unless you register `bool`).

> **Note:** `batched` was added in Python 3.12, and its `strict=` argument in 3.13. On older versions use the "grouper" recipe from the `itertools` documentation or `islice` in a loop. Also, `functools.cache` appeared in 3.9; before that use `lru_cache(maxsize=None)`.

## Revision questions

<details>
<summary>What does itertools.groupby do, and why must you usually sort first?</summary>

`groupby(iterable, key)` yields `(key, group)` pairs, where each group contains *consecutive* items with the same key value. It never looks back or reorders, so if equal keys are separated by other keys they form separate groups. Sort the data by the same key function first. Also, each group is a lazy iterator that is invalidated when you move on, so wrap it in `list()` if you need to keep it.

</details>

<details>
<summary>What is the difference between permutations, combinations and product?</summary>

`product` is the Cartesian product: one item from each input, in every possible combination (like nested loops), and items can repeat across inputs. `permutations(x, r)` picks `r` items from one input where order matters and no item is reused, so `ab` and `ba` are different. `combinations(x, r)` also picks without reuse but ignores order, so `ab` and `ba` count once.

</details>

<details>
<summary>How do cache, lru_cache and cached_property differ, and what must be true of the functions you cache?</summary>

`cache` stores every result forever; `lru_cache(maxsize=n)` keeps only the `n` most recently used results and evicts the least recently used; `cached_property` computes a method's value once per instance and stores it as an attribute. A cached function's arguments must be hashable and the function should be pure (deterministic with no side effects), otherwise stale or wrong results are returned.

</details>

<details>
<summary>What does functools.partial give you that a lambda does not?</summary>

A partial captures the argument values at creation (avoiding late-binding bugs), exposes `.func`, `.args` and `.keywords` for introspection, is picklable, and produces clearer reprs. A lambda is fine for one-off use but is an opaque wrapper around a call.

</details>

<details>
<summary>When would you use singledispatch, and what is its main limitation?</summary>

Use it to replace an `if isinstance(x, A) ... elif isinstance(x, B)` chain with separately registered implementations that other modules can extend. Its limitation is that it dispatches on the type of the first argument only (use `singledispatchmethod` for methods), and subclasses match their parent's registration unless you register them explicitly.

</details>

<details>
<summary>Which Python versions introduced batched and cache?</summary>

`functools.cache` arrived in Python 3.9. `itertools.batched` arrived in Python 3.12 and gained a `strict` keyword in 3.13. `itertools.pairwise` came in 3.10 and the `initial` parameter of `accumulate` in 3.8.

</details>

## Related

- [[iterators-generators]] for the iterator protocol that `itertools` builds on
- [[lambdas-functional]] for lambdas, `map`, `filter` and the idea of higher-order functions
- [[decorators]] for how `@cache` and `@singledispatch` work as decorators
- [[comprehensions]] for the everyday alternatives to simple `chain`, `product` and `filter` uses
- [[performance]] for measuring whether caching or lazy iteration actually helps
- [[data-model-dunder]] for the comparison methods that `total_ordering` completes
