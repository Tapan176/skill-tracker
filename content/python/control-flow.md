---
title: "Control flow"
summary: "How Python decides what runs next: if/elif/else, conditional expressions, for and while loops, break/continue/else, structural pattern matching with match (3.10+), and comprehensions."
parent: python-basics
order: 20
level: beginner
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/tutorial/controlflow.html
  - https://docs.python.org/3/reference/compound_stmts.html
  - https://peps.python.org/pep-0636/
  - https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions
  - https://docs.python.org/3/library/functions.html#enumerate
---

## TL;DR

**Control flow** is the order in which statements run. Python gives you `if`/`elif`/`else` to choose a branch, `for` to loop over the items of any iterable, `while` to loop until a condition becomes false, `break`/`continue` to steer loops, and `match` (Python 3.10+) to branch on the *shape* of data. **Comprehensions** like `[x * 2 for x in nums if x > 0]` compress a build-a-collection loop into one readable expression.

## Core idea

### Branching with if / elif / else

An `if` statement evaluates a **condition** (any expression) for **truthiness** (see [[variables-and-types]]). The first branch whose condition is truthy runs, and the rest are skipped. `elif` ("else if") adds more conditions; `else` catches everything left over. All of them are optional except the first `if`.

```python
if temp > 30:
    label = "hot"
elif temp > 15:
    label = "mild"
else:
    label = "cold"
```

Conditions combine with the **boolean operators** `and`, `or`, `not`. They **short-circuit**: `a and b` does not evaluate `b` if `a` is falsy, and `a or b` does not evaluate `b` if `a` is truthy. They also return one of the operands, not necessarily `True`/`False`: `name or "anonymous"` gives a default for empty names.

Comparisons can be **chained**: `0 <= x < 10` means `0 <= x and x < 10`, with `x` evaluated once.

The **conditional expression** (Python's ternary) picks a value inline: `label = "even" if n % 2 == 0 else "odd"`.

### for loops: iterate over things

Python's `for` is a "for each" loop. It works with any **iterable**: an object that can hand out its items one by one (lists, strings, dicts, files, ranges, generators; see [[iterators-generators]]).

| You want | Write |
| --- | --- |
| Numbers 0..4 | `for i in range(5):` |
| Numbers 2, 4, 6, 8 | `for i in range(2, 10, 2):` |
| Items of a list | `for item in items:` |
| Index and item | `for i, item in enumerate(items):` |
| Two lists in step | `for a, b in zip(xs, ys):` |
| Dict keys and values | `for key, value in d.items():` |
| Backwards | `for item in reversed(items):` |

`range(start, stop, step)` stops *before* `stop`. `for i in range(len(items))` works but is rarely the Pythonic choice; `enumerate` is clearer.

### while loops: repeat until a condition fails

`while condition:` re-checks the condition before every iteration. Use it when you do not know in advance how many iterations you need (retrying, reading until a sentinel, game loops). Make sure something inside the loop eventually makes the condition false, or use `while True:` with an explicit `break`.

### break, continue, pass and loop else

- `break` exits the innermost loop immediately.
- `continue` skips the rest of this iteration and goes to the next one.
- `pass` does nothing; it is a placeholder where a block is syntactically required.
- A loop's `else` block runs only if the loop finished **without** hitting `break`. It reads as "no break". It is the idiomatic way to write search loops.

```mermaid
flowchart TD
  S[Start loop] --> N{"Next item?"}
  N -->|no| E["else block (no break happened)"]
  N -->|yes| B[Run body]
  B --> C{"break?"}
  C -->|yes| X[Exit loop, skip else]
  C -->|no| K{"continue?"}
  K -->|yes| N
  K -->|no| R[Rest of body]
  R --> N
  E --> D[After loop]
  X --> D
```

### match: structural pattern matching (3.10+)

`match` compares a value (the **subject**) against a series of **patterns**, top to bottom, and runs the first `case` that matches. It is far more than a switch statement: patterns can test literal values, sequence shapes, dict keys, object types and attributes, and can **capture** parts into variables.

| Pattern | Matches | Example |
| --- | --- | --- |
| Literal | Equal value | `case 404:` |
| Or | Any alternative | `case 401 \| 403:` |
| Capture | Anything, binds a name | `case other:` |
| Wildcard | Anything, binds nothing | `case _:` |
| Sequence | Lists/tuples of that shape | `case [x, y]:` or `case ["go", *rest]:` |
| Mapping | Dicts with these keys (extra keys allowed) | `case {"type": "click", "x": x}:` |
| Class | Instance with attributes | `case Point(x=0, y=y):` |
| Guard | Pattern plus a condition | `case [x, y] if x == y:` |

A bare name in a pattern **captures**, it does not compare. To compare against a constant, use a dotted name such as `Color.RED` or `http.HTTPStatus.OK`.

### Comprehensions

A **comprehension** builds a collection from an iterable in one expression:

```python
squares = [n * n for n in range(5)]            # list
evens = {n for n in nums if n % 2 == 0}         # set
lengths = {w: len(w) for w in words}            # dict
total = sum(n * n for n in range(5))            # generator expression, no brackets needed
```

Read them left to right as: "*expression* **for** *each item* **in** *iterable* **if** *condition*". They are usually faster and clearer than an explicit loop with `.append()`. Variables used inside a comprehension do not leak into the surrounding scope. Keep them to one or two clauses; nest loops beyond that and a normal loop is easier to read.

### The walrus operator

`:=` (the **assignment expression**, 3.8+) assigns and returns a value in one step, handy in `while` conditions and comprehensions: `while (line := f.readline()):` reads until an empty string.

## Explained simply

Picture a train on tracks. Normally it goes straight ahead, station by station: that is your code running top to bottom.

- An `if` is a junction: the signal (condition) decides which track the train takes, and the tracks rejoin afterwards.
- A `for` loop is a circular track with a list of stops: the train visits each stop once, in order, then leaves the circle.
- A `while` loop is a circle the train keeps going round as long as a light stays green. If nobody ever turns the light red, it goes round forever.
- `break` is an emergency exit off the circle. `continue` skips the rest of this lap.
- `match` is a sorting yard: each incoming wagon is checked against signs ("two-item wagon", "wagon labelled click with an x"), and goes down the first track whose sign fits.

## Example

### 1. Branching and loops basics

```python
def fizzbuzz(n):
    if n % 15 == 0:            # check the most specific case first
        return "FizzBuzz"
    elif n % 3 == 0:
        return "Fizz"
    elif n % 5 == 0:
        return "Buzz"
    return str(n)

print(" ".join(fizzbuzz(i) for i in range(1, 16)))

for i, fruit in enumerate(["apple", "kiwi", "fig"], start=1):   # start numbering at 1
    size = "short" if len(fruit) <= 3 else "long"                # conditional expression
    print(i, fruit, size)
```

Expected output:

```text
1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz
1 apple long
2 kiwi long
3 fig short
```

### 2. while, break, continue and loop else

```python
def first_negative(values):
    for i, v in enumerate(values):
        if v is None:
            continue            # skip missing data
        if v < 0:
            print("found", v, "at index", i)
            break               # stop searching
    else:
        print("no negatives")   # runs only if the loop never hit break

first_negative([3, None, 7, -2, -9])
first_negative([1, 2, 3])

# Retry loop: keep halving until under a limit
size, steps = 1000, 0
while size > 100:
    size //= 2
    steps += 1
print(size, steps)
```

Expected output:

```text
found -2 at index 3
no negatives
62 4
```

### 3. Real-world: routing events with match and summarising with comprehensions

```python
events = [
    {"type": "click", "x": 10, "y": 20},
    {"type": "key", "key": "q"},
    {"type": "key", "key": "a", "shift": True},
    {"type": "scroll", "dy": -3},
    ["resize", 800, 600],
    {"type": "unknown"},
]

def describe(event):
    match event:
        case {"type": "click", "x": x, "y": y}:          # mapping pattern, captures x and y
            return f"click at ({x}, {y})"
        case {"type": "key", "key": "q"}:                # literal inside a mapping
            return "quit"
        case {"type": "key", "key": k, "shift": True}:
            return f"key {k.upper()}"
        case {"type": "scroll", "dy": dy} if dy < 0:     # guard condition
            return f"scroll up {-dy}"
        case ["resize", int(w), int(h)]:                 # sequence + class pattern checks type
            return f"resize to {w}x{h}"
        case _:                                          # wildcard: anything else
            return "ignored"

labels = [describe(e) for e in events]
print(labels)

counts = {}
for e in events:
    kind = e["type"] if isinstance(e, dict) else e[0]
    counts[kind] = counts.get(kind, 0) + 1
print(counts)
print({k: v for k, v in counts.items() if v > 1})      # dict comprehension with a filter
```

Expected output:

```text
['click at (10, 20)', 'quit', 'key A', 'scroll up 3', 'resize to 800x600', 'ignored']
{'click': 1, 'key': 2, 'scroll': 1, 'resize': 1, 'unknown': 1}
{'key': 2}
```

## Pitfalls

- **Using `=` instead of `==` in a condition.** `if x = 5:` is a `SyntaxError` in Python (good), but writing `if x == 5 or 6:` is a silent bug: it is `(x == 5) or 6`, always truthy. Write `if x in (5, 6):`.
- **Modifying a list while looping over it.** Removing items during `for item in items:` skips elements. Loop over a copy (`for item in items[:]`) or build a new list with a comprehension.
- **Infinite `while` loops.** Forgetting to update the loop variable keeps the condition true forever. Make sure every path changes the state, or use `for` when the number of steps is known.
- **Bare names in `match` capture instead of compare.** `case RED:` matches *everything* and binds it to `RED`. Use dotted constants (`Color.RED`) or literals. Python reports an error if an irrefutable capture comes before other cases, which helps catch this.
- **Misreading loop `else`.** It does not mean "if the loop did not run"; it means "if the loop did not `break`". An empty loop also runs `else`.
- **Over-nested comprehensions.** `[f(x, y) for x in a if p(x) for y in b if q(y)]` is legal but hard to read. Switch to a normal loop when a comprehension does not fit comfortably on one or two lines.
- **Expecting `range(1, 10)` to include 10.** The stop value is exclusive. Use `range(1, 11)`.

> **Note:** Python's `for` loops over items, not indices. Reach for `enumerate`, `zip`, `.items()` and `reversed()` before you reach for `range(len(...))`.

## Revision questions

<details>
<summary>What does short-circuiting mean for and/or, and what do they return?</summary>

`a and b` stops at `a` if it is falsy; `a or b` stops at `a` if it is truthy. Each returns the last operand it evaluated, so `name or "guest"` returns `name` when it is non-empty and `"guest"` otherwise.

</details>

<details>
<summary>When does the else block of a for loop run?</summary>

When the loop finishes normally, that is, without executing `break`. That makes it a clean way to handle "searched everything, found nothing".

</details>

<details>
<summary>Why is case RED: dangerous inside a match statement?</summary>

A bare name is a capture pattern: it matches any subject and assigns it to `RED`. To compare with a constant, use a dotted name like `Color.RED` or a literal value.

</details>

<details>
<summary>What is the difference between [x * 2 for x in nums] and (x * 2 for x in nums)?</summary>

The first is a list comprehension: it builds the whole list immediately. The second is a generator expression: it produces values lazily, one at a time, using almost no memory, and can only be iterated once.

</details>

<details>
<summary>What would happen if you removed items from a list while iterating over it with for?</summary>

The loop's internal index keeps advancing while items shift left, so some elements are skipped. Iterate over a copy or build a filtered new list instead.

</details>

<details>
<summary>Practical: use a comprehension to build a dict mapping each word in "the quick brown fox" to its length, keeping only words longer than 3.</summary>

```python
{w: len(w) for w in "the quick brown fox".split() if len(w) > 3}
# {'quick': 5, 'brown': 5}
```

</details>

## Related

- [[python-basics]]
- [[variables-and-types]]
- [[data-structures]]
- [[iterators-generators]]
- [[errors-exceptions]]
