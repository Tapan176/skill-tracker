---
title: "collections, heapq and bisect"
summary: "The standard library's extra data structures: deque, Counter, defaultdict, namedtuple, OrderedDict and ChainMap, plus heapq priority queues and bisect for sorted lists, with the Big-O cost of common built-in operations."
parent: python-basics
order: 70
level: intermediate
tags: [python, data-structures, collections, algorithms]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/collections.html
  - https://docs.python.org/3/library/heapq.html
  - https://docs.python.org/3/library/bisect.html
  - https://wiki.python.org/moin/TimeComplexity
---

## TL;DR

Beyond `list`, `dict`, `set` and `tuple`, the standard library offers specialised structures that are often the right tool. **`collections`** gives you `deque` (fast at both ends), `Counter` (tallies), `defaultdict` (no missing-key errors), `namedtuple` (tuples with field names), `OrderedDict` and `ChainMap`. **`heapq`** turns a list into a **priority queue** (always get the smallest item fast), and **`bisect`** searches and inserts into a sorted list in O(log n). Knowing the **Big-O** cost of each operation tells you which one to pick.

## Explained simply

### The problem, before any jargon

Python's four everyday containers (`list`, `dict`, `set`, `tuple`) can do almost anything, but some jobs make them slow or clumsy. Three common examples:

1. **A waiting line.** You add people at the back and serve them from the front. A list is one block of slots in a row, so removing the first item makes Python shift every remaining item one place to the left. With a million items, every "serve the next person" moves a million items.
2. **Counting and grouping.** Counting words in a text with a plain dict means writing "if the word is not there yet, start it at 0" every time. It works, but it is boilerplate that hides the real logic.
3. **"Give me the most urgent one" or "where does this value fit?"** Sorting the whole list again every time something new arrives is wasteful when you only need the smallest item or one position.

The `collections`, `heapq` and `bisect` modules are ready-made answers to exactly these jobs. To choose between them you need one more idea: **Big-O**, a way of saying how the work grows as the number of items (called **n**) grows. **O(1)** means "the same work no matter how big n is". **O(n)** means "work proportional to n" (twice the items, twice the work). **O(log n)** means "doubling n adds just one more step", which is wonderfully slow growth: for a million items, log2 of n is about 20.

### The picture to keep in your head

Imagine the front desk of a busy clinic. Every tool on the desk maps onto one of these structures.

- **The corridor with a door at each end** is a **deque** (say "deck", short for double-ended queue). Patients join at one end and leave at the other, and nobody has to shuffle forward, because the corridor just tracks where its two ends are. Adding or removing at either end is O(1). Give it a `maxlen` and it becomes a short corridor: when it is full and someone new enters, the person at the far end is pushed out. Peering at the person in the middle, though, means walking down the corridor (O(n)).
- **The tally sheet on the wall** is a **Counter**: a dict that maps each thing to how many times it has been seen. Asking about something never seen simply gives 0.
- **The filing cabinet that grows a new folder the moment you ask for one** is a **defaultdict**. You give it a **factory** (something like `list` or `int` that makes an empty starting value), and the first time you look up a missing key it creates that value for you. The catch: merely looking creates the folder.
- **A form with labelled boxes** is a **namedtuple**: a tuple whose positions also have names, so you can write `p.x` instead of `p[0]`.
- **The triage board** is a **heap**. The nurse does not keep every patient in perfect order; she only guarantees that the most urgent patient is always on top. That weaker promise is cheaper to keep: adding a patient or taking the top one is O(log n). A **priority queue** is just this idea used for jobs: "always hand me the most urgent task next".
- **The appointment book, kept in time order** is what **bisect** works on. To find where 14:30 goes, you open the book in the middle, see whether you are too early or too late, and throw away the wrong half. That halving trick is **binary search**, and it only works because the book is already sorted.

Two lesser tools sit in the drawer: **OrderedDict** (a dict that can move a key to the end, handy for "least recently used" caches) and **ChainMap** (a stack of see-through sheets, such as command-line options over defaults, read top-down until one has an answer).

### Step by step: the triage board as a list

Python's `heapq` keeps the heap inside an ordinary list. The rule it maintains: the item at position `i` is never bigger than its two "children" at positions `2i+1` and `2i+2`. That rule alone guarantees the smallest item sits at position 0. Smaller numbers mean more urgent here.

Push the numbers 5, 1, 8, 3, 2 one at a time with `heappush`. Each new item goes on the end of the list, then swaps upward with its parent while it is smaller than the parent.

| Step | Push | What happens | List afterwards |
| --- | --- | --- | --- |
| 1 | 5 | first item, nothing to compare | `[5]` |
| 2 | 1 | lands at index 1, parent (index 0) is 5, 1 is smaller, swap | `[1, 5]` |
| 3 | 8 | lands at index 2, parent is 1, 8 is bigger, stay | `[1, 5, 8]` |
| 4 | 3 | lands at index 3, parent (index 1) is 5, swap; new parent is 1, stay | `[1, 3, 8, 5]` |
| 5 | 2 | lands at index 4, parent (index 1) is 3, swap; new parent is 1, stay | `[1, 2, 8, 5, 3]` |

Notice the final list is **not sorted** (8 comes before 5), yet `h[0]` is 1, the smallest. Now `heappop` takes the 1 off the top, moves the last item into its place and lets it sink down to where it belongs, leaving `[2, 3, 8, 5]` with 2 on top. Each swap moves one level up or down a tree of about log2(n) levels, which is where O(log n) comes from.

### Step by step: binary search with bisect

Take the sorted list `a = [10, 20, 20, 30, 40]` and ask `bisect_left(a, 25)`: "at which index could 25 be inserted while keeping the list sorted?" The search keeps a window from `lo` to `hi`.

1. Start with `lo = 0`, `hi = 5` (the whole list).
2. Middle is index 2, value 20. 20 is less than 25, so the answer is to the right: `lo = 3`.
3. Middle of 3 to 5 is index 4, value 40. 40 is not less than 25: `hi = 4`.
4. Middle of 3 to 4 is index 3, value 30. Not less than 25: `hi = 3`.
5. `lo` equals `hi`, so the answer is **3**: 25 belongs between 20 and 30.

Three comparisons for five items. For a million sorted items it is about 20. `bisect_left` and `bisect_right` differ only when the value already exists: for 20 in this list, `bisect_left` gives 1 (before the existing 20s) and `bisect_right` gives 3 (after them). `insort` does the search and the insertion in one call, but remember that inserting into a list still shifts the later items, so the insert itself is O(n).

### How you will use this

- Writing `queue.pop(0)` in a loop, or a breadth-first search? Use `deque` and `popleft()`.
- Keeping "the last N log lines" or a sliding window? `deque(maxlen=N)`.
- Counting words, votes or errors, then asking for the top few? `Counter(...).most_common(n)`.
- Grouping records by a key? `defaultdict(list)`, and test for keys with `in`, not `d[key]`.
- Always needing the smallest (or most urgent) item next, as in a job scheduler or Dijkstra's shortest path? `heapq`, pushing `(priority, counter, task)` tuples so equal priorities never compare the tasks themselves.
- Looking up which bucket a score falls into (grades, tax bands, price tiers) in a sorted list of boundaries? `bisect`.

## Core idea

This page builds on [[data-structures]], which covers the four core built-ins. Here we add the specialised tools, and the cost model that explains why they exist.

### Big-O in one minute

**Big-O notation** describes how the work an operation needs grows as the number of items, **n**, grows. It ignores constant factors and focuses on the shape of the growth.

| Notation | Name | Meaning | Example |
| --- | --- | --- | --- |
| O(1) | constant | same work for any n | `d[key]`, `lst[i]`, `lst.append(x)` (amortised) |
| O(log n) | logarithmic | doubling n adds one step | `bisect` search, `heappush` |
| O(n) | linear | work proportional to n | `x in lst`, `lst.insert(0, x)`, `lst.pop(0)` |
| O(n log n) | linearithmic | sorting | `sorted(lst)`, `lst.sort()` |

**Amortised** O(1) means that a single operation occasionally costs more (when a list grows its internal array) but averages out to constant over many operations.

Typical costs for the built-ins, using CPython's documented behaviour:

| Operation | list | dict / set | deque |
| --- | --- | --- | --- |
| index / lookup | O(1) | O(1) average | O(n) in the middle |
| append at end | O(1) amortised | O(1) average (insert) | O(1) |
| insert or pop at front | O(n) | n/a | O(1) |
| `x in container` | O(n) | O(1) average | O(n) |
| delete by value | O(n) | O(1) average | O(n) |
| iterate | O(n) | O(n) | O(n) |
| `len` | O(1) | O(1) | O(1) |

The big lesson: a `list` is a dynamic array, so touching the front means shifting everything. A `dict` or `set` is a **hash table**, so membership is a direct jump rather than a scan.

### collections.deque: a double-ended queue

A **deque** (pronounced "deck") supports `append`, `appendleft`, `pop` and `popleft` in O(1). Use it for queues (first in, first out), sliding windows and breadth-first search, where a list's `pop(0)` would cost O(n). With `maxlen=N` it becomes a **bounded buffer** that automatically discards from the opposite end when full, perfect for "last N items". It also has `rotate(k)` and `extend`/`extendleft`. Two caveats: indexing into the middle is O(n), and `deque` is thread-safe for the individual `append` and `pop` calls but not for compound steps (see [[threading-multiprocessing]]).

### Counter: counting things

A **Counter** is a `dict` subclass mapping each element to how many times it appears. Build one from any iterable, query counts (missing items give 0, not `KeyError`), and use `most_common(n)`. Counters support arithmetic: `+` adds counts, `-` subtracts and drops results at or below zero, `&` takes minimums, `|` maximums. `Counter.total()` (3.10+) sums all counts.

### defaultdict: automatic defaults

A **defaultdict** takes a **factory** (a zero-argument callable such as `list`, `int` or `set`) and uses it to create a value the first time you read a missing key. That removes the "if key not in d" boilerplate when grouping (`defaultdict(list)`) or counting (`defaultdict(int)`). Reading a missing key *inserts* it, which is a common surprise. `d.get(key)` does not insert.

### namedtuple: tuples with names

A **namedtuple** creates a tuple subclass whose fields can be read by name as well as by index. It is immutable, lightweight, and unpackable like a tuple. Helpers: `_replace(**changes)` for a modified copy, `_asdict()`, and `_fields`. Since the typed version `typing.NamedTuple` allows annotations and defaults, prefer that, or a frozen `dataclass`, for new code (see [[dataclasses-typing]]). Plain `namedtuple` remains useful for quick, dynamic definitions.

### OrderedDict: when order is part of equality

Since Python 3.7 every plain `dict` remembers insertion order, so `OrderedDict` is no longer needed for that. It still differs in three ways: equality between two `OrderedDict`s **checks order**; it has `move_to_end(key, last=True)`; and `popitem(last=False)` pops from the front. That makes it handy for simple **LRU caches** (least-recently-used: move a key to the end on every use, pop from the front when full). For function memoisation use `functools.lru_cache`.

### ChainMap: layered lookups

A **ChainMap** groups several dicts into one view without copying. Lookups search the maps in order and return the first hit; writes and deletes affect only the **first** map. It models layered configuration: command-line arguments over environment variables over defaults. `cm.new_child()` pushes a new layer (like a nested scope) and `cm.parents` drops the first.

```mermaid
flowchart LR
  Q["Look up color"] --> A["cli options"]
  A -->|not found| B["environment"]
  B -->|not found| C["defaults"]
  C -->|found| R["red"]
```

### heapq: priority queues

A **heap** is a tree-shaped arrangement where each parent is less than or equal to its children, so the smallest item is always at the root. Python's `heapq` stores a **binary min-heap** inside an ordinary list: `heap[0]` is the smallest item, and the list is *not* fully sorted otherwise. Operations:

- `heappush(heap, item)` and `heappop(heap)` are O(log n); `heap[0]` peek is O(1).
- `heapify(list)` rearranges a list into a heap in place in O(n).
- `heappushpop` and `heapreplace` combine push and pop efficiently.
- `nlargest(k, iterable, key=...)` and `nsmallest(k, ...)` get the top k in about O(n log k), better than sorting everything.
- `merge(*sorted_iterables)` lazily merges already-sorted inputs.

`heapq` has **no max-heap**: store negated numbers, or wrap items in a tuple like `(-priority, item)`. For a **priority queue** of tasks, push tuples `(priority, tie_breaker, task)`. The tie-breaker (a counter from `itertools.count()`) keeps order stable and prevents Python from comparing the tasks themselves when priorities are equal, which would raise `TypeError` for objects that cannot be ordered. For thread-safe use, `queue.PriorityQueue` wraps the same idea with locks.

```mermaid
flowchart TD
  H1["1"] --> H2["3"]
  H1 --> H3["2"]
  H2 --> H4["8"]
  H2 --> H5["5"]
```

The picture shows the heap `[1, 3, 2, 8, 5]`: the node at list index `i` has children at `2i+1` and `2i+2`. The root is always the minimum.

### bisect: binary search on sorted lists

**Binary search** repeatedly halves the search range, so finding a position in a sorted list of a million items takes about 20 steps instead of up to a million. `bisect.bisect_left(a, x)` returns the leftmost index where `x` could be inserted keeping order (so existing equal items stay to the right), and `bisect_right` (alias `bisect`) returns the rightmost. `insort_left` and `insort_right` (alias `insort`) do the search and insertion together. Since 3.10 they accept a `key=` function. The list **must already be sorted**, or the results are meaningless.

Note that `insort` finds the spot in O(log n), but inserting into a list still shifts elements, so the insertion costs O(n) overall. It is excellent for searching and for cheap occasional inserts, not for millions of inserts (use a heap or a tree-based package such as `sortedcontainers` then).

Typical uses: range lookups ("which grade bucket does this score fall into?"), "does this sorted list contain x?", and counting items below a threshold.

## Example

### 1. The collections toolbox

```python
from collections import ChainMap, Counter, OrderedDict, defaultdict, deque, namedtuple

# deque: bounded buffer that keeps the last 3 items
recent = deque(maxlen=3)
for n in range(1, 6):
    recent.append(n)                        # 1,2,3 then pushes out 1, then 2
print(recent)
recent.appendleft(99)                       # full, so the right end (5) falls off
print(recent)
print(recent.popleft())                     # O(1) removal from the left
d = deque([1, 2, 3, 4])
d.rotate(1)                                 # last item moves to the front
print(d)

# Counter: tally and arithmetic
c = Counter("mississippi")
print(c.most_common(2), c["z"])             # missing key gives 0, no KeyError
c.update("ss")                              # add more counts
print(c["s"])
print(Counter(a=3, b=1) - Counter(a=1, b=5))   # subtraction drops zero or negative

# defaultdict: grouping without "if key not in"
groups = defaultdict(list)
for word in ["apple", "avocado", "banana", "blueberry", "cherry"]:
    groups[word[0]].append(word)            # missing key creates an empty list
print(dict(groups))

# namedtuple: tuple with field names
Point = namedtuple("Point", ["x", "y"])
p = Point(1, y=2)
print(p, p.x + p.y, p._replace(x=10), p._asdict())
x, y = p                                    # still unpacks like a tuple
print(x, y)

# OrderedDict: order matters for equality, plus move_to_end
od = OrderedDict(a=1, b=2, c=3)
od.move_to_end("a")                         # a becomes most recent
print(list(od))
od.popitem(last=False)                      # drop the oldest
print(list(od))
print(OrderedDict(a=1, b=2) == OrderedDict(b=2, a=1), {"a": 1, "b": 2} == {"b": 2, "a": 1})

# ChainMap: layered settings, writes go to the first layer only
defaults = {"color": "red", "user": "guest"}
cli = {"user": "ana"}
cm = ChainMap(cli, defaults)
print(cm["user"], cm["color"])
cm["debug"] = True
print(cli, defaults)
print(dict(cm))
```

Expected output:

```text
deque([3, 4, 5], maxlen=3)
deque([99, 3, 4], maxlen=3)
99
deque([4, 1, 2, 3])
[('i', 4), ('s', 4)] 0
6
Counter({'a': 2})
{'a': ['apple', 'avocado'], 'b': ['banana', 'blueberry'], 'c': ['cherry']}
Point(x=1, y=2) 3 Point(x=10, y=2) {'x': 1, 'y': 2}
1 2
['b', 'c', 'a']
['c', 'a']
False True
ana red
{'user': 'ana', 'debug': True} {'color': 'red', 'user': 'guest'}
{'color': 'red', 'user': 'ana', 'debug': True}
```

### 2. heapq: priority queue, top-k and Dijkstra

```python
import heapq
import itertools

h = []
for n in [5, 1, 8, 3, 2]:
    heapq.heappush(h, n)                    # O(log n) each
print(h[0], heapq.heappop(h), heapq.heappop(h))   # peek, then two smallest
print(heapq.nlargest(2, [5, 1, 8, 3, 2]), heapq.nsmallest(2, [5, 1, 8, 3, 2]))
print(list(heapq.merge([1, 4, 7], [2, 5, 8], [0, 9])))   # inputs must be sorted

# Task queue: (priority, tie-breaker, task). Lower number = more urgent.
counter = itertools.count()                 # 0, 1, 2... keeps FIFO order for ties
pq = []


def add(priority: int, task: str) -> None:
    heapq.heappush(pq, (priority, next(counter), task))


add(2, "write report")
add(1, "fix outage")
add(2, "answer email")
add(3, "lunch")
while pq:
    prio, _, task = heapq.heappop(pq)
    print(prio, task)

# Max-heap trick: negate the numbers
mh = [-x for x in [5, 1, 8]]
heapq.heapify(mh)                           # in-place, O(n)
print(-heapq.heappop(mh))

# Top-k by a key function
print(heapq.nlargest(2, ["a", "bb", "ccc", "dddd", "ee", "fff"], key=len))

# Dijkstra's shortest paths: the heap always yields the closest unvisited node
graph = {"A": {"B": 1, "C": 4}, "B": {"C": 2, "D": 5}, "C": {"D": 1}, "D": {}}


def dijkstra(g, src):
    dist = {src: 0}
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist.get(u, float("inf")):   # stale entry, a shorter path was found
            continue
        for v, w in g[u].items():
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return dist


print(dijkstra(graph, "A"))
```

Expected output:

```text
1 1 2
[8, 5] [1, 2]
[0, 1, 2, 4, 5, 7, 8, 9]
1 fix outage
2 write report
2 answer email
3 lunch
8
['dddd', 'ccc']
{'A': 0, 'B': 1, 'C': 3, 'D': 4}
```

### 3. bisect: searching and bucketing

```python
import bisect

a = [10, 20, 20, 30, 40]                    # must already be sorted
print(bisect.bisect_left(a, 20), bisect.bisect_right(a, 20), bisect.bisect_left(a, 25))
bisect.insort(a, 25)                        # find the spot and insert
print(a)


def grade(score, breakpoints=(60, 70, 80, 90), letters="FDCBA"):
    return letters[bisect.bisect(breakpoints, score)]   # which bucket is the score in?


print([grade(s) for s in [33, 60, 75, 89, 90, 100]])

# key= works since Python 3.10 (the key applies to the list items, not to x)
people = sorted([("ana", 31), ("bo", 25), ("cy", 40)], key=lambda p: p[1])
i = bisect.bisect_left(people, 30, key=lambda p: p[1])
print(i, people[i])                         # first person aged 30 or more


def contains(sorted_list, x):
    i = bisect.bisect_left(sorted_list, x)
    return i < len(sorted_list) and sorted_list[i] == x   # check the found slot


print(contains(a, 25), contains(a, 26))
```

Expected output:

```text
1 3 3
[10, 20, 20, 25, 30, 40]
['F', 'D', 'C', 'B', 'A', 'A']
1 ('ana', 31)
True False
```

On a sorted list of one million integers, `contains` takes about 20 comparisons, while `x in big_list` may scan all one million.

## Pitfalls

- **Using a list as a queue.** `lst.pop(0)` and `lst.insert(0, x)` are O(n). Use `collections.deque` and `popleft()`. Only the ends are fast: avoid `deque[i]` indexing in the middle.
- **Comparing unorderable items in a heap.** Pushing `(priority, task)` where two priorities tie makes Python compare the tasks, which fails for dicts or custom objects. Add a unique tie-breaker such as `next(counter)` as the second element.
- **Assuming a heap list is sorted.** Only `heap[0]` is guaranteed to be the minimum. To get sorted order, pop repeatedly or call `sorted(heap)`. Never modify a heap list with ordinary `append` or `sort`; use the `heapq` functions.
- **Using `bisect` on an unsorted list.** It silently returns nonsense. Sort first (and keep it sorted), and remember that the `key` function must be consistent with the list's order.
- **Reading a `defaultdict` to test for a key.** `d[missing]` creates the entry, so a later `len(d)` or `in` check changes. Use `key in d` or `d.get(key)` to test without creating.
- **Expecting `Counter` subtraction operators to keep negatives.** `-` and `&` drop zero and negative counts. Use `Counter.subtract()` to keep them, which updates in place.
- **Reaching for `OrderedDict` out of habit.** Plain dicts keep insertion order since Python 3.7. Choose `OrderedDict` only when you need order-sensitive equality or `move_to_end`.

> **Note:** Big-O hides constants. For small n a list scan can beat a set lookup, and `sorted()` is highly optimised. Use these structures when n is large or the operation repeats often, and confirm with `timeit` (see [[performance]]).

## Revision questions

<details>
<summary>Why is `list.pop(0)` slow and what should you use instead?</summary>

A list is a contiguous array, so removing the first element shifts every remaining element one place, which takes O(n) time. `collections.deque` is built for both ends: `popleft()` and `appendleft()` are O(1). Use a deque for queues, sliding windows and breadth-first search.

</details>

<details>
<summary>How do you build a max-heap with heapq, and why do you need a tie-breaker in a priority queue?</summary>

`heapq` only provides a min-heap, so store negated priorities (for example `(-priority, item)`). When two entries have equal priority, Python compares the next tuple element; if that is an object that cannot be ordered, you get a `TypeError`. A unique counter as the second element avoids that and gives first-in, first-out order among equals.

</details>

<details>
<summary>What is the difference between `bisect_left` and `bisect_right`?</summary>

Both return an insertion index that keeps the list sorted. When the value already exists, `bisect_left` returns the index before the existing equal items and `bisect_right` returns the index after them. For `[10, 20, 20, 30]` and `20`, the results are 1 and 3. The list must be sorted for either to be meaningful.

</details>

<details>
<summary>When would you choose Counter over defaultdict(int), and ChainMap over merging dicts?</summary>

Use `Counter` when counting is the whole job: it builds from an iterable, offers `most_common`, and supports count arithmetic. `defaultdict(int)` is fine for custom counting logic inside a loop. Use `ChainMap` when you want a live, layered view (CLI over environment over defaults) without copying, and when writes should hit only the top layer; merging copies the data and loses the layering.

</details>

<details>
<summary>What are the average time complexities of `x in list`, `x in set` and `x in dict`?</summary>

`x in list` is O(n) because it scans item by item. `x in set` and `x in dict` are O(1) on average because they use a hash table; the worst case degrades only with many hash collisions. Converting a list to a set once pays off when you do many membership tests.

</details>

<details>
<summary>Is a heapq list sorted? How would you get the 5 largest items of a million numbers efficiently?</summary>

No. Only the first element is guaranteed to be the smallest; the rest satisfy the heap property but are not in order. For the 5 largest of a large iterable use `heapq.nlargest(5, numbers)`, which runs in about O(n log 5) and uses little memory, instead of sorting everything in O(n log n).

</details>

## Related

- [[data-structures]] for list, tuple, dict and set fundamentals
- [[dataclasses-typing]] for `NamedTuple` and dataclasses as namedtuple alternatives
- [[performance]] for measuring and Big-O in practice
- [[iterators-generators]] for lazy pipelines that pair well with `heapq.merge`
- [[threading-multiprocessing]] for thread-safe queues
