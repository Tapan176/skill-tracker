---
title: "Control flow"
summary: "How Python decides what runs next: if/elif/else, conditional expressions, for and while loops, break/continue/else, structural pattern matching with match (3.10+), and comprehensions."
parent: python-basics
order: 20
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/controlflow.html
  - https://docs.python.org/3/reference/compound_stmts.html
  - https://peps.python.org/pep-0636/
  - https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions
  - https://docs.python.org/3/library/functions.html#enumerate
---

## TL;DR

**Control flow** is the order in which statements run. Python gives you `if`/`elif`/`else` to choose a branch, `for` to loop over the items of any iterable, `while` to loop until a condition becomes false, `break`/`continue` to steer loops, and `match` (Python 3.10+) to branch on the *shape* of data. **Comprehensions** like `[x * 2 for x in nums if x > 0]` compress a build-a-collection loop into one readable expression.

## Explained simply

### The problem, before any jargon

A Python file runs from top to bottom, one line after another. That is enough for a recipe with fixed steps, but almost every real program needs two more abilities:

- **Choose**: do one thing if the temperature is above 30, something else otherwise.
- **Repeat**: do the same thing for every item in a list, or keep trying until something succeeds.

**Control flow** is the name for the statements that change the plain top-to-bottom order. Python has only a handful of them: `if`, `for`, `while`, `break`, `continue`, and (since Python 3.10) `match`. Learn how each one moves the "current line", and you can read almost any Python program.

### The picture to keep in your head

Picture a train on tracks. With no control flow, it goes straight ahead, station by station: line 1, line 2, line 3.

- An **`if` statement** is a junction. A signal, the **condition**, decides which track the train takes. `elif` ("else if") adds more tracks checked in order, and `else` is the track for "none of the above". Only the first matching track is used, then the tracks rejoin.
- A **`for` loop** is a circular track with a list of stops. The train visits each item of a list, string, range or dict once, in order, then leaves the circle. Anything that can hand out items one by one is called an **iterable**.
- A **`while` loop** is a circle the train keeps going round as long as a light stays green (the condition is true). If nothing inside ever turns the light red, it goes round forever: an **infinite loop**.
- **`break`** is an emergency exit off the circle. **`continue`** skips the rest of this lap and starts the next one.
- A loop's **`else`** block is a station the train reaches only if it left the circle normally, without using the emergency exit.
- **`match`** is a sorting yard: each wagon is checked against signs ("a dict with type click", "a two-item list"), top to bottom, and goes down the first track whose sign fits.

A condition does not have to be exactly `True` or `False`. Python asks whether the value is **truthy**: `0`, `""`, `[]`, `{}` and `None` count as false, almost everything else as true.

### Step by step: tracing a search loop

Here is a function from this page that looks for the first negative number and skips missing values:

```python
def first_negative(values):
    for i, v in enumerate(values):
        if v is None:
            continue
        if v < 0:
            print("found", v, "at index", i)
            break
    else:
        print("no negatives")
```

`enumerate` hands out pairs of (position, item), so `i` is the index and `v` the value. Call it with `[3, None, 7, -2, -9]`:

| Lap | i | v | What happens |
| --- | --- | --- | --- |
| 1 | 0 | 3 | not None, not negative: end of lap |
| 2 | 1 | None | `continue`: skip to next lap |
| 3 | 2 | 7 | not None, not negative: end of lap |
| 4 | 3 | -2 | negative: print `found -2 at index 3`, then `break` |
| | | | loop exited by `break`, so `else` is skipped |

The `-9` is never looked at: `break` ended the loop. Now call it with `[1, 2, 3]`. Three laps, nothing negative, no `break`, so the loop ends normally and the `else` block prints `no negatives`.

A `while` loop traced the same way. Start with `size = 1000`, `steps = 0`, and repeat `size //= 2` (halve, dropping any remainder) while `size > 100`:

| Check | size before | size > 100? | size after | steps |
| --- | --- | --- | --- | --- |
| 1 | 1000 | yes | 500 | 1 |
| 2 | 500 | yes | 250 | 2 |
| 3 | 250 | yes | 125 | 3 |
| 4 | 125 | yes | 62 | 4 |
| 5 | 62 | no: stop | | |

It prints `62 4`. Notice the condition is checked before every lap, including the one that finally fails.

### Choosing between for and while

Use `for` when you have a collection or a known count: "for each order", "for i in `range(5)`" (which gives 0, 1, 2, 3, 4: the stop value is never included). Use `while` when you do not know how many laps you need: "keep reading until the file ends", "retry until it works". If you find yourself writing `for i in range(len(items))` just to get positions, `enumerate(items)` is clearer.

### match and comprehensions in one paragraph each

`match` (Python 3.10 and later) compares one value against a list of **patterns**. A pattern can be a literal (`case 404:`), a shape (`case [w, h]:` matches any two-item list and stores the items in `w` and `h`), or a dict with certain keys. A bare name in a pattern does not compare against a variable: it **captures** whatever is there, so `case RED:` matches everything. `case _:` is the catch-all at the end.

A **comprehension** is a loop that builds a collection in one expression. `[n * n for n in range(5)]` gives `[0, 1, 4, 9, 16]`. Read it as "this expression, for each item, in this iterable", optionally followed by "if this condition": `[w for w in words if len(w) > 3]` keeps only words longer than three letters. Curly braces build a set or dict instead of a list.

### How to spot it

- `if x == 5 or 6:` is always true, because it means `(x == 5) or 6` and `6` is truthy. Write `if x in (5, 6):`.
- A `while` loop that never ends: check that something inside changes the condition.
- Items mysteriously skipped while removing from a list inside a `for` loop: loop over a copy, or build a new list with a comprehension.
- A loop `else` that runs when you did not expect it: it means "no break happened", not "the loop did not run".
- A comprehension that needs three lines to read: turn it back into a normal loop.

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
