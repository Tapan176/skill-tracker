---
title: "Comprehensions"
summary: "Build lists, dicts, sets and generators in one readable expression: the syntax, filtering with if, conditional expressions, nested loops, generator expressions, scoping rules, and when a plain for loop is the better choice."
parent: python-basics
order: 50
level: beginner
tags: [python, comprehensions, generators]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions
  - https://docs.python.org/3/reference/expressions.html#displays-for-lists-sets-and-dictionaries
  - https://docs.python.org/3/reference/expressions.html#generator-expressions
  - https://peps.python.org/pep-0202/
  - https://peps.python.org/pep-0289/
  - https://peps.python.org/pep-0709/
---

## TL;DR

A **comprehension** is a compact expression that builds a new collection by looping over something: `[x * 2 for x in nums if x > 0]` creates a list, `{k: v for ...}` a dict, `{x for ...}` a set. Swap the brackets for round parentheses and you get a **generator expression** that produces values lazily instead of storing them. Use comprehensions for simple "transform and filter" jobs; switch to a normal `for` loop when the logic needs several steps, side effects, or more than two nested levels.

## Explained simply

### The problem, before any jargon

A huge amount of everyday code does the same small job: take a list of things, change each one a little, maybe skip some, and collect the results in a new list. Written as an ordinary loop, that job always needs the same four lines: make an empty list, loop, maybe check something, append. The real idea ("the squares of the positive numbers") gets buried in that boilerplate.

A **comprehension** lets you write the whole job as one expression that reads almost like the sentence you would say out loud: `[n * n for n in nums if n > 0]`, "n squared, for each n in nums, if n is positive".

### The picture to keep in your head

Imagine a **bakery conveyor belt** with one worker standing beside it.

- Cookies roll past one at a time. The belt is the **iterable**: anything Python can loop over, such as a list, a string, a `range` or a file.
- The worker gives each cookie a name while holding it, say `n`. That is the **loop variable**, set by the `for n in nums` part.
- A quality inspector throws away broken cookies. That is the **filter**: an `if` written at the *end* of the comprehension. Rejected cookies never reach the box.
- The worker ices each surviving cookie. That is the **expression** at the *front*: whatever you write there (`n * n`, `n.upper()`) is computed for each item, and its result is what gets stored.
- At the end of the belt the cookies land in a container, which is the **result**. The kind of brackets you use picks the container: `[ ]` gives a **list**, `{ }` gives a **set** (duplicates thrown away), `{key: value ...}` gives a **dict** (each cookie goes in a labelled slot).

Round brackets `( )` are special. They give a **generator expression**: instead of icing every cookie now and handing you a full box, the worker waits and ices the next cookie only when you hold out your hand. Nothing is stored in advance, so the belt can be millions of cookies long without filling a warehouse. The catch is that once the belt has run out, it is empty: a generator can be used only once.

### Step by step: tracing one comprehension

```python
nums = [-3, -1, 0, 2, 5, 8]
labels = ["big" if n >= 5 else "small" for n in nums if n % 2 == 0]
print(labels)
```

This uses both kinds of `if`. Read it in the order Python runs it: the `for` first, then the filter at the end, then the expression at the front.

| n | Filter `n % 2 == 0`? | Expression | Added to result |
| --- | --- | --- | --- |
| -3 | no (odd) | skipped | nothing |
| -1 | no (odd) | skipped | nothing |
| 0 | yes | `0 >= 5` is false, so `"small"` | `"small"` |
| 2 | yes | `2 >= 5` is false, so `"small"` | `"small"` |
| 5 | no (odd) | skipped | nothing |
| 8 | yes | `8 >= 5` is true, so `"big"` | `"big"` |

Output:

```text
['small', 'small', 'big']
```

The same thing as a plain loop, so you can see each part's job:

```python
labels = []
for n in nums:                 # the for clause
    if n % 2 == 0:             # the trailing filter
        labels.append("big" if n >= 5 else "small")   # the expression
```

### The two `if`s are different tools

This trips up almost every beginner, so it is worth saying slowly.

- An `if` at the **end** is a **filter**. It decides *whether* an item gets in. It never has an `else`. `[n for n in nums if n > 0]` gives `[2, 5, 8]`: three items out of six.
- An `if ... else` at the **front** is a **conditional expression**. It decides *which value* to store, and every item gets in. It must have an `else`. `[n if n > 0 else 0 for n in nums]` gives `[0, 0, 0, 2, 5, 8]`: still six items.

If you write `[n for n in nums if n > 0 else 0]`, Python raises a `SyntaxError`, because a filter cannot have an `else`.

### More than one `for`

You can chain `for` clauses. They behave like nested loops, and the **leftmost one is the outer loop**, exactly the order you would write them as indented loops. So `[(x, y) for x in range(2) for y in range(3)]` gives `(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2)`: `x` changes slowly, `y` changes fast.

This is how you **flatten** a list of lists. With `matrix = [[1, 2], [3, 4]]`, `[item for row in matrix for item in row]` reads "for each row, for each item in that row, keep the item" and gives `[1, 2, 3, 4]`.

### Two smaller rules

- **The loop variable stays inside.** A comprehension has its own **scope** (the area of code where a name exists). If you already had a variable `x` and then write `[x * x for x in range(3)]`, your outer `x` is untouched afterwards.
- **Generators save memory but have limits.** `sum(x * x for x in nums)` adds up the squares without building a list first. You cannot write `gen[0]` or `len(gen)`, and looping over the same generator a second time gives nothing.

### When to use one, and when not

Reach for a comprehension when:

- You are turning one collection into another: transform each item, drop some, or both.
- You want a dict from pairs, like `{w: len(w) for w in words}`, or the unique values, like `{len(w) for w in words}`.
- You only need a total or a yes/no answer: pass a generator expression to `sum`, `any`, `all`, `min` or `max`.

Write a normal `for` loop instead when:

- You only want side effects, like printing or saving. `[print(x) for x in items]` builds a useless list of `None`.
- The work needs several statements, a `try`/`except`, a `break`, or a running total.
- It nests more than two levels deep, or you have to stop and decode it. If it does not fit comfortably on one or two lines, break it up.

## Core idea

### The problem they solve

Building a new list from an old one is one of the most common tasks in programming. With a plain loop it takes three or four lines of boilerplate:

```python
squares = []
for n in range(5):
    squares.append(n * n)
```

A comprehension says the same thing as one expression: "make a list of `n * n` for each `n` in `range(5)`". The result is shorter, and it states the *what* (a list of squares) instead of the *how* (create, loop, append).

### The anatomy

Every comprehension has the same parts, in this order:

```text
[ expression  for item in iterable  if condition ]
  ^ what to     ^ the loop            ^ optional filter
    store
```

- The **expression** is evaluated once per item and its result is stored.
- The **`for` clause** names a loop variable and an **iterable** (anything you can loop over: a list, a string, a `range`, a file, a generator).
- The optional **`if` clause** (also called the **filter**) skips items for which the condition is false.

You can chain more `for` and `if` clauses after the first one. They read left to right in the same order you would nest them in a plain loop.

```mermaid
flowchart LR
  A["Iterable"] --> B["for item in ..."]
  B --> C{"if condition?"}
  C -- "false" --> B
  C -- "true" --> D["Evaluate expression"]
  D --> E["Add to result"]
  E --> B
```

### Four flavours, one syntax

| Kind | Brackets | Result | Example |
| --- | --- | --- | --- |
| **List comprehension** | `[ ... ]` | `list` | `[x * 2 for x in nums]` |
| **Set comprehension** | `{ ... }` | `set` (unique, unordered) | `{len(w) for w in words}` |
| **Dict comprehension** | `{k: v ...}` | `dict` | `{w: len(w) for w in words}` |
| **Generator expression** | `( ... )` | `generator` (lazy) | `(x * 2 for x in nums)` |

There is no "tuple comprehension". Round brackets create a generator, so write `tuple(x * 2 for x in nums)` when you need a tuple.

### Filtering versus choosing a value

Two different features both use the word `if`, and mixing them up is the most common beginner error.

- A **filter** goes at the *end* and decides whether an item is included at all: `[x for x in nums if x > 0]`.
- A **conditional expression** (`a if cond else b`) goes at the *front*, inside the expression, and decides *which value* to store. Every item is kept: `[x if x > 0 else 0 for x in nums]`.

A conditional expression needs `else`; a filter never has one. You can use both together.

### Nested loops

Multiple `for` clauses behave like nested loops, with the **leftmost clause as the outer loop**:

```python
[(x, y) for x in range(2) for y in range(3)]
```

is the same as:

```python
result = []
for x in range(2):          # first clause = outer loop
    for y in range(3):      # second clause = inner loop
        result.append((x, y))
```

This is also how you **flatten** a list of lists: `[item for row in matrix for item in row]`. Read it as "for each row in matrix, for each item in row, give me item".

A different thing is a comprehension *inside* a comprehension, which builds a list of lists: `[[x * y for y in range(3)] for x in range(3)]`. Here the inner brackets create one row per outer item.

### Generator expressions and laziness

A list comprehension builds the entire list in memory immediately. A **generator expression** builds nothing up front. It creates an object that computes the next value only when asked, as described in [[iterators-generators]].

```mermaid
flowchart TB
  subgraph LIST["List comprehension"]
    L1["Compute all N items now"] --> L2["Store N items in memory"]
  end
  subgraph GEN["Generator expression"]
    G1["Create generator object"] --> G2["Compute one item per request"]
  end
```

Practical consequences:

- Memory use stays small, even for millions of items.
- A generator can be consumed **only once**. After it is exhausted it yields nothing.
- You cannot index it (`gen[0]` fails) or ask for its length with `len()`.
- When a generator expression is the only argument to a function call, you may drop the extra parentheses: `sum(x * x for x in nums)`.
- Functions that stop early, such as `any()`, `all()`, `next()` and `min()` with a key, benefit most because the generator stops producing as soon as the answer is known.

### Scope: the loop variable stays inside

In Python 3 a comprehension has its own **scope** (the region where a name is visible). The loop variable does not leak out:

```python
x = "outer"
squares = [x * x for x in range(3)]
print(x)              # still "outer"
```

Since Python 3.12 (PEP 709) list, dict and set comprehensions are **inlined** into the surrounding function for speed, but the loop variable is still isolated, so behaviour did not change. One related gotcha: inside a class body, a comprehension cannot see other class-level names except in the very first iterable. If you hit a `NameError` in a class body comprehension, compute the values outside the class or in a method. See [[functions-and-scope]] for the full scoping rules.

### The walrus operator inside comprehensions

The **assignment expression** `:=` (Python 3.8+) lets you compute something once and use it twice: in the filter and in the result.

```python
[y for x in data if (y := expensive(x)) is not None]
```

The name `y` is deliberately bound in the *enclosing* scope, not in the comprehension scope. Use it sparingly; it is easy to make a comprehension unreadable.

### When not to use a comprehension

Comprehensions are for building a value. Prefer a plain loop (or another tool) when:

1. **You only want side effects.** `[print(x) for x in items]` builds a throwaway list of `None`. Use `for x in items: print(x)`.
2. **The logic needs several statements**, `try`/`except`, or intermediate variables.
3. **It nests more than two levels** or has several `if` clauses that you must re-read to understand.
4. **You need early exit** (`break`) or to track state between items.
5. **You don't need the whole collection.** Use a generator expression, `any`, `all`, `sum`, or `next(...)` instead of building a list first.
6. **A built-in already does it.** `list(items)` copies, `sorted(items)` sorts, `dict(zip(keys, values))` pairs up two lists.

A good rule: if the comprehension does not fit comfortably on one or two lines, or you have to pause to decode it, break it up.

## Example

### Example 1: lists, filters and conditional expressions

```python
nums = [-3, -1, 0, 2, 5, 8]

# Plain transform: every item is kept
doubled = [n * 2 for n in nums]

# Filter (trailing if): some items are dropped
positives = [n for n in nums if n > 0]

# Conditional expression (leading if/else): every item is kept, value changes
clamped = [n if n > 0 else 0 for n in nums]

# Both together: drop odd numbers, then label the rest
labels = ["big" if n >= 5 else "small" for n in nums if n % 2 == 0]

print(doubled)
print(positives)
print(clamped)
print(labels)

# Same result as the first comprehension, written as a loop
doubled_loop = []
for n in nums:
    doubled_loop.append(n * 2)
print(doubled == doubled_loop)
```

Expected output:

```text
[-6, -2, 0, 4, 10, 16]
[2, 5, 8]
[0, 0, 0, 2, 5, 8]
['small', 'small', 'big']
True
```

`labels` keeps only the even numbers `0`, `2` and `8` (`-3`, `-1` and `5` are odd, so the trailing `if` drops them). Then `8 >= 5` gives `"big"` and the other two give `"small"`.

### Example 2: dict comprehensions, set comprehensions and flattening

```python
words = ["apple", "Banana", "cherry", "avocado", "blueberry", "apple"]

# Dict comprehension: word -> length (duplicate keys collapse to one)
lengths = {w: len(w) for w in words}

# Dict comprehension with a filter: only words longer than 5 letters
long_words = {w: len(w) for w in words if len(w) > 5}

# Set comprehension: the distinct first letters, lower-cased
first_letters = {w[0].lower() for w in words}

# Inverting a dict (swap keys and values; assumes values are unique)
codes = {"a": 1, "b": 2, "c": 3}
inverted = {v: k for k, v in codes.items()}

# Flattening a list of lists: leftmost "for" is the outer loop
matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
flat = [item for row in matrix for item in row]

# A comprehension inside a comprehension: builds a list of lists (transpose)
transposed = [[row[i] for row in matrix] for i in range(3)]

print(lengths)
print(long_words)
print(sorted(first_letters))     # sorted() because sets have no fixed order
print(inverted)
print(flat)
print(transposed)
```

Expected output:

```text
{'apple': 5, 'Banana': 6, 'cherry': 6, 'avocado': 7, 'blueberry': 9}
{'Banana': 6, 'cherry': 6, 'avocado': 7, 'blueberry': 9}
['a', 'b', 'c']
{1: 'a', 2: 'b', 3: 'c'}
[1, 2, 3, 4, 5, 6, 7, 8, 9]
[[1, 4, 7], [2, 5, 8], [3, 6, 9]]
```

### Example 3: generator expressions and memory

```python
import sys

N = 1_000_000

as_list = [n * n for n in range(N)]      # builds a million ints now
as_gen = (n * n for n in range(N))       # builds nothing yet

# Compare the size of the containers themselves (not the ints inside)
print(sys.getsizeof(as_list) > 1_000_000)
print(sys.getsizeof(as_gen) < 500)

# Feed the generator straight into a function: no extra parentheses needed
total = sum(n * n for n in range(N))
print(total)

# any() stops at the first True, so only a few items are ever computed
first_big = any(n * n > 50 for n in range(N))
print(first_big)

# A generator can be consumed only once
g = (n for n in range(3))
print(list(g))     # [0, 1, 2]
print(list(g))     # [] because it is already exhausted

# next() with a default: the first match, or None if there is none
words = ["pear", "fig", "banana"]
first_long = next((w for w in words if len(w) > 4), None)
print(first_long)
```

Expected output:

```text
True
True
333332833333500000
True
[0, 1, 2]
[]
banana
```

## Pitfalls

- **Putting `else` in the wrong place.** `[x for x in nums if x > 0 else 0]` is a `SyntaxError`. A filter has no `else`. If you want to *replace* values, put the conditional expression at the front: `[x if x > 0 else 0 for x in nums]`.
- **Using a comprehension for side effects.** `[send(email) for email in emails]` creates and discards a list. Use a `for` loop so the intent is obvious and no memory is wasted.
- **Unreadable nesting.** Three `for` clauses and two `if` clauses on one line is write-only code. Break it into a helper function or a loop. A common readability trick is to split the comprehension across lines, one clause per line.
- **Reusing a generator.** A generator expression is exhausted after one pass, so `total = sum(g); count = len(list(g))` gives the wrong count. Either build a list when you need several passes, or recreate the generator.
- **Building a huge list you only loop over once.** `sum([x * x for x in big])` allocates the whole list first. Drop the square brackets (`sum(x * x for x in big)`) to stream the values.
- **Forgetting dict and set comprehensions drop duplicates.** `{len(w) for w in words}` has fewer items than `words`, and a dict comprehension keeps only the *last* value for a repeated key. If you need every item, use a list.
- **Late-binding surprises with `lambda`.** `[lambda: i for i in range(3)]` creates three functions that all see the final `i`, because they look the variable up when called. Bind it with a default argument: `[lambda i=i: i for i in range(3)]`.

> **Note:** A comprehension is an *expression*, so it can be used anywhere a value is allowed (as an argument, in a `return`, inside an f-string). It cannot contain statements such as `try`, `break`, or a regular assignment `=`. When you need those, you need a loop.

## Revision questions

<details>
<summary>What is the difference between `[x for x in items if cond]` and `[x if cond else y for x in items]`?</summary>

The trailing `if` is a filter: items failing the condition are skipped, so the result can be shorter than the input. The leading `x if cond else y` is a conditional expression: it picks a value for every item, so the result has the same length as the input. A filter never has an `else`; a conditional expression always does.

</details>

<details>
<summary>How do you read a comprehension with two `for` clauses, and in which order do they nest?</summary>

Read them left to right as nested loops where the leftmost `for` is the outermost loop. `[i for row in matrix for i in row]` is equivalent to `for row in matrix: for i in row: result.append(i)`. This is the standard idiom for flattening a list of lists.

</details>

<details>
<summary>What is the main difference between a list comprehension and a generator expression?</summary>

A list comprehension computes and stores every item immediately, giving a real list you can index, measure and loop over repeatedly. A generator expression computes items lazily one at a time, uses almost no memory, but can be iterated only once and cannot be indexed or measured with `len()`. Use a generator when you only need to stream results into something like `sum`, `any`, `max` or a `for` loop.

</details>

<details>
<summary>Is there a tuple comprehension? How do you build a tuple from a comprehension?</summary>

No. Round brackets create a generator expression, not a tuple. To get a tuple, pass a generator to the constructor: `tuple(x * 2 for x in nums)`.

</details>

<details>
<summary>Does the loop variable of a comprehension leak into the surrounding scope in Python 3?</summary>

No. Each comprehension has its own scope for its loop variable, so `[x for x in range(3)]` does not change an existing `x`. Python 3.12 inlines comprehensions for speed (PEP 709) but keeps this isolation. The exception is a walrus target (`:=`), which deliberately binds in the enclosing scope.

</details>

<details>
<summary>Give three situations where a plain `for` loop is better than a comprehension.</summary>

When you only want side effects such as printing or sending (a comprehension would create a throwaway list), when the body needs several statements, `try`/`except` or `break`, and when the nesting or conditions are complex enough that the one-liner is hard to read. A plain loop is also better when you must track state across items.

</details>

## Related

- [[iterators-generators]] for how generators and lazy evaluation work underneath generator expressions
- [[data-structures]] for the lists, dicts, sets and tuples that comprehensions build
- [[functions-and-scope]] for the scoping rules that apply inside comprehensions
- [[control-flow]] for the `for`, `if` and `else` constructs that comprehensions condense
- [[lambdas-functional]] for `map` and `filter`, the functional alternatives to comprehensions
- [[performance]] for when comprehensions help and when they do not
