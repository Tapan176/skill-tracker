---
title: "Lists, tuples, dicts and sets"
summary: "Python's four built-in collections: what each one is for, how they work under the hood, their time complexity, copying and nesting, and the collections module helpers (Counter, defaultdict, deque)."
parent: python-basics
order: 30
level: beginner
tags: [python]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

Almost every program holds more than one value at a time: the lines of a file, the users who logged in today, the price of each product. You need somewhere to keep them, and the "somewhere" you pick decides what is fast, what is slow and what is impossible. Keep a million usernames in the wrong container and asking "is this name taken?" means checking all million, one by one. Keep them in the right one and the answer is instant.

Python gives you four built-in containers (called **collections**), and each answers a different question well:

- "Keep these in order and let me change them" (a **list**).
- "Keep these in order and never let them change" (a **tuple**).
- "Find the value that belongs to this name" (a **dict**).
- "Is this thing in the group, and keep each thing only once" (a **set**).

Choosing well is mostly about asking those four questions before you write the first line.

### The picture to keep in your head

Picture a small office with four storage systems.

- **A row of numbered lockers (list).** Lockers are numbered from 0. You can open locker 3 instantly, swap its contents, or bolt a new locker on the end cheaply. But "which locker has the blue bag?" means opening them one after another. Inserting a new locker at the front means renumbering every locker after it. The number of a locker is its **index**.
- **A printed receipt (tuple).** The lines are in a fixed order and nobody can edit them. Because it can never change, you can safely use it as an ID, for example a `(latitude, longitude)` pair. A value that can never change is called **immutable**; one that can is **mutable**.
- **A coat check (dict).** You hand in a coat and get ticket "A17". Later you show "A17" and the attendant walks straight to the right hook without searching. The ticket is the **key**, the coat is the **value**, and together they are a **key-value pair**. The attendant finds the hook by running the ticket through a fixed formula that turns it into a hook number. That formula is a **hash function**, and the whole arrangement is a **hash table**. If someone could rewrite the ticket after handing in the coat, the formula would point to the wrong hook, which is why keys must be immutable (Python calls such values **hashable**).
- **A guest list at the door (set).** Each name appears at most once, and the bouncer can answer "is this name on the list?" instantly, using the same hook trick as the coat check, just with no coats. There is no meaningful order to the list.

Where the analogy stretches: a Python list does not hold the objects themselves, only **references** (arrows pointing to objects that live elsewhere). That matters when you copy, as you will see below.

### Step by step: counting visitors by hand

Say a log records these visits, in order:

```python
visits = ["ana", "ben", "ana", "cy", "ben", "ana"]
```

You want three answers: who visited at all, how many times each person came, and whether "dan" visited.

1. **Unique visitors with a set.** Start with an empty set and add each name. Adding a name that is already there does nothing.

| Step | Name read | Set after |
| --- | --- | --- |
| 1 | ana | {ana} |
| 2 | ben | {ana, ben} |
| 3 | ana | {ana, ben} (already there) |
| 4 | cy | {ana, ben, cy} |
| 5 | ben | {ana, ben, cy} |
| 6 | ana | {ana, ben, cy} |

Result: 3 unique visitors. In code, `set(visits)` does all six steps at once.

2. **Visit counts with a dict.** Start with an empty dict. For each name, look up its current count (0 if missing) and add 1.

| Step | Name | Dict after |
| --- | --- | --- |
| 1 | ana | {"ana": 1} |
| 2 | ben | {"ana": 1, "ben": 1} |
| 3 | ana | {"ana": 2, "ben": 1} |
| 4 | cy | {"ana": 2, "ben": 1, "cy": 1} |
| 5 | ben | {"ana": 2, "ben": 2, "cy": 1} |
| 6 | ana | {"ana": 3, "ben": 2, "cy": 1} |

In code: `counts[name] = counts.get(name, 0) + 1`. Each lookup jumps straight to the right slot, so this stays fast even with millions of names. `collections.Counter(visits)` does the same in one call.

3. **"Did dan visit?"** Asking the list (`"dan" in visits`) compares "dan" with all 6 entries before saying no. Asking the set (`"dan" in set(visits)`) hashes "dan", looks at one slot, finds nothing, and says no. With 6 items you cannot feel it; with 6 million you can.

### Why some operations are fast and others slow

Programmers describe speed with **Big-O notation**, which says how the work grows as the number of items *n* grows. **O(1)** means "about the same work no matter how many items". **O(n)** means "work grows in step with the number of items".

- List index access and appending at the end are O(1): the locker number tells Python exactly where to go, and there is usually spare room at the end. Occasionally the row is full and Python moves everything into a bigger row, but that is rare enough that appending is O(1) **on average over many appends** (called **amortised**).
- Inserting or removing at the front of a list is O(n), because every other item shifts by one.
- `x in some_list` is O(n): a scan from the start.
- Dict and set lookups, inserts and deletes are O(1) on average, thanks to hashing.

If you find yourself doing `x in big_list` inside a loop, converting the list to a set once is usually the fix.

### The copying trap

Because collections hold references, `b = a` does not copy anything: both names point to the same list. A **shallow copy** (`a.copy()` or `a[:]`) makes a new outer container but the items inside are still shared. That is fine for a list of numbers, but for a list of lists, changing an inner list through the copy changes the original too. A **deep copy** (`copy.deepcopy(a)`) copies everything, all the way down. The same trap explains why `[[0] * 2] * 2` gives you two references to one inner list rather than two separate rows.

### How you will use this

- Reading rows from a file to process in order: a **list**.
- Returning two values from a function, like `return total, count`: a **tuple**.
- Looking things up by an ID, name or code (user by email, price by product): a **dict**.
- Removing duplicates or checking "have I seen this before?": a **set**.
- Counting things: `collections.Counter`. Grouping things into lists by a key: `collections.defaultdict(list)`. A queue you add to at one end and remove from at the other: `collections.deque`.
- An error saying `unhashable type: 'list'` means you tried to use a mutable list as a dict key or set member; use a tuple instead.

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
