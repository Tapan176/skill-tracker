---
title: "Lists, tuples, dicts and sets"
summary: "Python's four built-in collections: what each one is for, how they work under the hood, their time complexity, copying and nesting, and the collections module helpers (Counter, defaultdict, deque)."
parent: python-basics
order: 30
level: beginner
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/tutorial/datastructures.html
  - https://docs.python.org/3/library/stdtypes.html#sequence-types-list-tuple-range
  - https://docs.python.org/3/library/stdtypes.html#mapping-types-dict
  - https://docs.python.org/3/library/stdtypes.html#set-types-set-frozenset
  - https://docs.python.org/3/library/collections.html
  - https://wiki.python.org/moin/TimeComplexity
---

## TL;DR

Python has four core collections. A **list** is an ordered, changeable sequence (`[1, 2, 3]`). A **tuple** is an ordered, unchangeable sequence (`(1, 2, 3)`), good for fixed records. A **dict** maps unique keys to values (`{"a": 1}`) with near-instant lookup by key. A **set** is an unordered bag of unique items (`{1, 2, 3}`) with near-instant membership tests. Pick by asking: do I need order, do I need to change it, do I look things up by key, do I need uniqueness?

## Core idea

### The four at a glance

| | list | tuple | dict | set |
| --- | --- | --- | --- | --- |
| Literal | `[1, 2]` | `(1, 2)` or `1, 2` | `{"k": 1}` | `{1, 2}` (empty: `set()`) |
| Ordered | Yes | Yes | Yes, insertion order (3.7+) | No |
| Mutable | Yes | No | Yes | Yes (`frozenset` is the immutable version) |
| Duplicates | Allowed | Allowed | Keys unique | Not allowed |
| Access by | Index `xs[0]` | Index `t[0]` | Key `d["k"]` | Membership only `x in s` |
| Typical use | Growing sequence of similar things | Fixed record, dict key, multiple return values | Lookup table, JSON-like records, counting | Deduplication, fast `in`, set maths |

A **sequence** is an ordered collection you can index by position (list, tuple, str, range). **Indexing** starts at 0, and negative indexes count from the end (`xs[-1]` is the last item). **Slicing** `xs[start:stop:step]` returns a new sequence from `start` up to but not including `stop`: `xs[1:3]`, `xs[::-1]` (reversed copy), `xs[:]` (shallow copy).

### Lists: dynamic arrays

Under the hood a list is a **dynamic array**: a contiguous block of pointers to objects, with spare room at the end. Appending usually just fills the spare room; when full, Python allocates a bigger block and copies. That makes `append` **amortised O(1)**.

**Big-O notation** describes how the cost of an operation grows with the number of items *n*. **O(1)** means constant time regardless of size; **O(n)** means time grows in proportion to size.

| list operation | Cost | Why |
| --- | --- | --- |
| `xs[i]`, `xs[i] = v` | O(1) | Jump straight to slot i |
| `xs.append(v)`, `xs.pop()` | O(1) amortised | Work at the end |
| `xs.insert(0, v)`, `xs.pop(0)` | O(n) | Every other item shifts |
| `v in xs`, `xs.index(v)` | O(n) | Scans from the start |
| `xs.sort()` | O(n log n) | Timsort, stable |

Useful methods: `append`, `extend`, `insert`, `pop`, `remove`, `sort` (in place, returns `None`), `reverse`, `count`, `index`. The built-ins `sorted(xs)`, `len`, `sum`, `min`, `max` work on any iterable.

### Tuples: fixed records

A tuple is like a list you cannot change. The commas make the tuple, not the parentheses: `point = 3, 4` is a tuple, and a one-item tuple needs a trailing comma: `(5,)`. Tuples are used for:

- **Records** of fixed shape: `("Ada", 1815)`.
- **Multiple return values**: `return total, count`.
- **Unpacking**: `name, year = person` or `first, *rest = items`.
- **Dict keys and set members**, because tuples of immutable items are **hashable**.

For readable records, `collections.namedtuple` or a dataclass (see [[dataclasses-typing]]) gives fields names.

### Dicts: hash tables

A dict stores **key-value pairs**. It uses a **hash table**: Python calls `hash(key)` to turn the key into a number, uses that number to pick a slot, and stores the pair there. Looking up a key repeats the calculation and jumps straight to the slot, so `d[key]`, `d[key] = v`, `key in d` and `del d[key]` are all **O(1) on average**, no matter how big the dict is.

```mermaid
flowchart LR
  K["key 'apple'"] --> H["hash('apple')"]
  H --> I["slot index = hash mod size"]
  I --> S["slot 5: ('apple', 3)"]
  Q["d['apple']"] --> H
  S --> V["value 3"]
```

This is why keys must be **hashable**: their hash must never change, which in practice means immutable (`str`, `int`, `tuple` of immutables, `frozenset`). A list as a key raises `TypeError: unhashable type: 'list'`.

Since Python 3.7, dicts remember **insertion order**. Key methods:

| Method | Does |
| --- | --- |
| `d.get(k, default)` | Value or default, no `KeyError` |
| `d.setdefault(k, default)` | Get, inserting default if missing |
| `d.items()`, `d.keys()`, `d.values()` | Live **views** for looping |
| `d.update(other)` / `d \| other` (3.9+) | Merge (right side wins) |
| `d.pop(k, default)` | Remove and return |

### Sets: hash tables without values

A set is a dict with only keys. Membership (`x in s`), `add` and `remove` are **O(1) on average**. Sets support maths-style operations:

| Operation | Operator | Meaning |
| --- | --- | --- |
| Union | `a \| b` | In either |
| Intersection | `a & b` | In both |
| Difference | `a - b` | In a, not b |
| Symmetric difference | `a ^ b` | In exactly one |
| Subset | `a <= b` | Every item of a is in b |

`{}` is an empty **dict**, not a set. Use `set()`.

### Copying and nesting

Collections hold **references** to objects, not copies (see [[variables-and-types]]). A **shallow copy** (`xs.copy()`, `list(xs)`, `xs[:]`, `dict(d)`) creates a new outer container but shares the inner objects. A **deep copy** (`copy.deepcopy(x)`) recursively copies everything. With nested data (a list of lists, a dict of lists), a shallow copy is often not enough.

### The collections module

| Helper | Use it for |
| --- | --- |
| `Counter` | Counting hashable items: `Counter(words).most_common(3)` |
| `defaultdict(list)` | Grouping: missing keys get a fresh default automatically |
| `deque` | Queue with O(1) append and pop at **both** ends |
| `namedtuple` | Lightweight tuple with named fields |
| `OrderedDict` | Rarely needed now; has `move_to_end` for LRU-style ordering |

## Explained simply

- A **list** is a numbered row of lockers. You can add lockers at the end cheaply, swap what is inside, and find locker 7 instantly. Finding "the locker with the blue bag" means opening them one by one.
- A **tuple** is a printed receipt. The lines are in order and you cannot edit it, which is exactly why you can trust it as an ID or a key.
- A **dict** is a coat check. You hand in a coat and get ticket "A17"; later you show "A17" and the attendant walks straight to the right hook. They never search every hook. The ticket (key) must not change, or the attendant would look on the wrong hook.
- A **set** is a guest list. Each name appears once, and the bouncer can check "is this name on it?" instantly, but the list has no meaningful order.

## Example

### 1. Basic operations on all four

```python
langs = ["python", "go", "rust"]
langs.append("zig")
langs[1] = "golang"                 # lists are mutable
print(langs, langs[-1], langs[1:3])

point = (3, 4)
x, y = point                        # tuple unpacking
print(x + y, len(point))

ages = {"ada": 36, "alan": 41}
ages["grace"] = 85                  # add a key
print(ages.get("linus", "unknown"), "alan" in ages, list(ages))

a, b = {1, 2, 3, 4}, {3, 4, 5}
print(a & b, a | b, a - b)
print(set("mississippi") == {"m", "i", "s", "p"})   # duplicates collapse
```

Expected output:

```text
['python', 'golang', 'rust', 'zig'] zig ['golang', 'rust']
7 2
unknown True ['ada', 'alan', 'grace']
{3, 4} {1, 2, 3, 4, 5} {1, 2}
True
```

(Small-integer sets usually print in ascending order in CPython, but set order is never guaranteed.)

### 2. Shallow vs deep copy, and why it bites

```python
import copy

grid = [[0, 0], [0, 0]]
shallow = grid.copy()               # new outer list, SAME inner lists
deep = copy.deepcopy(grid)          # everything copied
shallow[0][0] = 99                  # mutates an inner list shared with grid
print(grid, deep)

bad = [[0] * 2] * 2                 # repeats the SAME inner list twice
bad[0][0] = 1
print(bad)
good = [[0] * 2 for _ in range(2)]  # comprehension makes separate inner lists
good[0][0] = 1
print(good)
```

Expected output:

```text
[[99, 0], [0, 0]] [[0, 0], [0, 0]]
[[1, 0], [1, 0]]
[[1, 0], [0, 0]]
```

### 3. Real-world: analysing an access log with the right structures

```python
from collections import Counter, defaultdict, deque

log = [
    ("10.0.0.1", "/home", 200),
    ("10.0.0.2", "/login", 401),
    ("10.0.0.1", "/cart", 200),
    ("10.0.0.3", "/home", 200),
    ("10.0.0.2", "/login", 401),
    ("10.0.0.2", "/login", 200),
]

hits = Counter(path for _, path, _ in log)          # count by path
print(hits.most_common(2))

paths_by_ip = defaultdict(list)                     # group without checking for missing keys
for ip, path, _ in log:
    paths_by_ip[ip].append(path)
print(dict(paths_by_ip))

failed_ips = {ip for ip, _, status in log if status >= 400}   # set: unique IPs
print(sorted(failed_ips))

blocklist = {"10.0.0.9", "10.0.0.2"}                 # O(1) membership checks
print([ip for ip in paths_by_ip if ip in blocklist])

recent = deque(maxlen=3)                            # keeps only the last 3 items
for entry in log:
    recent.append(entry[1])
print(list(recent))
```

Expected output:

```text
[('/login', 3), ('/home', 2)]
{'10.0.0.1': ['/home', '/cart'], '10.0.0.2': ['/login', '/login', '/login'], '10.0.0.3': ['/home']}
['10.0.0.2']
['10.0.0.2']
['/home', '/login', '/login']
```

## Pitfalls

- **`{}` is an empty dict.** Write `set()` for an empty set.
- **Forgetting the comma in a one-item tuple.** `(5)` is just the int 5; `(5,)` is a tuple.
- **`[[0] * n] * m` shares inner lists.** All rows are the same object. Build nested lists with a comprehension.
- **`sort()` returns `None`.** `xs = xs.sort()` loses your list. Use `xs.sort()` alone, or `ys = sorted(xs)` for a new list.
- **Using a list for frequent membership tests.** `if user in big_list` is O(n) per check; convert to a set once and checks become O(1).
- **Using a list as a queue.** `pop(0)` is O(n). Use `collections.deque` and `popleft()`.
- **Mutating a dict while iterating over it.** Adding or removing keys during `for k in d:` raises `RuntimeError: dictionary changed size during iteration`. Iterate over `list(d)` or build a new dict.
- **Using mutable objects as keys.** Lists and dicts are unhashable. Convert to a tuple or frozenset first.

> **Note:** Choose the structure by the operation you do most. Lookups by key or membership tests want a dict or set (O(1) average); ordered processing wants a list; fixed records and keys want tuples.

## Revision questions

<details>
<summary>Why are dict lookups fast regardless of size?</summary>

A dict is a hash table: the key's hash tells Python which slot to look in, so it jumps there directly instead of scanning. Lookups, inserts and deletes are O(1) on average.

</details>

<details>
<summary>Why can a tuple be a dict key but a list cannot?</summary>

Keys must be hashable, meaning their hash never changes. Tuples of immutable items cannot change, so their hash is stable; lists are mutable, so they are deliberately unhashable.

</details>

<details>
<summary>What is the difference between a shallow and a deep copy?</summary>

A shallow copy creates a new outer container that still references the same inner objects. A deep copy (`copy.deepcopy`) recursively copies the inner objects too, so changes to nested items do not leak between copies.

</details>

<details>
<summary>What would happen if you used a list as a FIFO queue with append and pop(0) for a million items?</summary>

Each `pop(0)` shifts every remaining element, costing O(n), so the whole run is O(n^2) and very slow. `collections.deque` with `popleft()` is O(1) per operation.

</details>

<details>
<summary>Which structure would you pick for: the unique tags on a blog, the ordered steps of a recipe, and a phone book?</summary>

Tags: a set (uniqueness, fast membership). Recipe steps: a list (order matters and may change) or a tuple if fixed. Phone book: a dict from name to number.

</details>

<details>
<summary>Practical: given words = ["b", "a", "b", "c", "a", "b"], print the most common word and its count in one line.</summary>

```python
from collections import Counter
print(Counter(words).most_common(1)[0])   # ('b', 3)
```

</details>

## Related

- [[variables-and-types]]
- [[control-flow]]
- [[iterators-generators]]
- [[dataclasses-typing]]
- [[performance]]
- [[data-model-dunder]]
