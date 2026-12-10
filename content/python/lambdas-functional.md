---
title: "Lambdas and functional programming"
summary: "Anonymous lambda functions, first-class and higher-order functions, map, filter and reduce, key functions for sorted/min/max, closures, partial application, and when functional style beats (or loses to) loops and comprehensions."
parent: functions-and-scope
order: 30
level: intermediate
tags: [python, functions, functional-programming, lambda]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/reference/expressions.html#lambda
  - https://docs.python.org/3/howto/functional.html
  - https://docs.python.org/3/library/functions.html
  - https://docs.python.org/3/library/functools.html#functools.partial
  - https://docs.python.org/3/library/operator.html
  - https://docs.python.org/3/howto/sorting.html
---

## TL;DR

In Python, functions are ordinary values: you can store them in variables, pass them to other functions, and return them. A **lambda** is a tiny unnamed function written as one expression (`lambda x: x * 2`), mostly used as a throwaway **key function** for `sorted`, `min` and `max`. **Higher-order functions** such as `map`, `filter` and `functools.reduce` take functions as arguments, but in Python a [[comprehensions|comprehension]] is usually more readable. Use `functools.partial` to pre-fill arguments of an existing function.

## Explained simply

### The problem, before any jargon

You have a list of people as `(name, age)` pairs and want them sorted oldest first. Python's `sorted` knows how to compare numbers and strings, but it cannot guess that "oldest first" means "look at the second item and reverse it". You need a way to hand `sorted` a small rule: *for each person, here is what to compare*.

The same need shows up everywhere: "apply this to every item", "keep only items that pass this test", "combine all items into one total". In each case one piece of code (sorting, looping) is general, and you want to plug in a small, specific piece of behaviour. Python lets you do this because **functions are values**: you can pass a function to another function just like you pass a number. A **lambda** is the shortest way to write such a small function on the spot.

### The picture to keep in your head

Think of a workshop where tools are not bolted to the wall but lie loose on the bench.

- A **first-class function** is a loose tool: you can put it in a variable, store it in a list or dict, hand it to someone, or get one back. `len` is the tool itself; `len("abc")` is using it. When you hand a tool over, you write it **without parentheses**.
- A **higher-order function** is a worker who accepts a tool from you (or makes one for you). `sorted`, `map` and `filter` are such workers.
- A **lambda** is a sticky note with a one-line instruction: `lambda x: x * 2` means "take x, give back x times 2". It has no name, contains a single **expression** (something that produces a value), and returns that value automatically. You write it, hand it over, and throw it away. If you need it again tomorrow, write a proper `def` with a name.
- `map(f, xs)` is an assembly line: the same instruction applied to every item. `filter(f, xs)` is a quality gate: keep items where the answer is truthy. `functools.reduce(f, xs, start)` is a funnel: squeeze all items into one value, two at a time.
- A **key function** is the question asked of each item before lining them up: "how old are you?" The sorter orders items by the answers but hands back the original items.
- **Partial application** (`functools.partial`) is a pre-set tool: lock a drill to a 6 mm bit and you have a "6 mm drill" that needs fewer choices each time.

### Step by step: squares, evens, total

```python
from functools import reduce
nums = [1, 2, 3, 4, 5, 6]
squares = map(lambda x: x * x, nums)
evens = filter(lambda x: x % 2 == 0, squares)
total = reduce(lambda acc, x: acc + x, evens, 0)
print(total)
```

1. `map` does not compute anything yet. It returns a **lazy iterator**, a promise to produce values one at a time when asked.
2. `filter` wraps that iterator, also lazily.
3. `reduce` starts pulling values. Trace it:

| Pulled from nums | After map (square) | Passes filter (even)? | acc |
| --- | --- | --- | --- |
| (start) | | | 0 |
| 1 | 1 | no | 0 |
| 2 | 4 | yes | 4 |
| 3 | 9 | no | 4 |
| 4 | 16 | yes | 20 |
| 5 | 25 | no | 20 |
| 6 | 36 | yes | 56 |

4. It prints `56`. The `0` passed to `reduce` is the starting value; without it, an empty list would raise `TypeError`.

The everyday Python way to write the same thing is `sum(x * x for x in nums if x * x % 2 == 0)`: a [[comprehensions|comprehension]]-style expression plus the built-in `sum`. Most Python programmers find that easier to read, which is why `map` and `filter` with lambdas are less common in Python than in other languages. `map` stays nice when you already have a named function: `map(int, parts)`.

### Step by step: sorting with a key

```python
people = [("Ann", 31), ("bob", 25), ("Cy", 31)]
sorted(people, key=lambda p: (-p[1], p[0].lower()))
```

1. Python calls the key once per item (not once per comparison): `("Ann", 31)` becomes `(-31, "ann")`, `("bob", 25)` becomes `(-25, "bob")`, `("Cy", 31)` becomes `(-31, "cy")`.
2. Tuples compare item by item. `-31` is smaller than `-25`, so both 31-year-olds come first: that is how negating a number reverses one criterion.
3. Ann and Cy tie on `-31`, so the names break the tie: `"ann"` before `"cy"`. Lowercasing avoids uppercase letters sorting before lowercase ones.
4. Result: `[('Ann', 31), ('Cy', 31), ('bob', 25)]`, the original tuples, not the keys.

For simple keys, the `operator` module has ready-made versions: `itemgetter(1)` does what `lambda p: p[1]` does.

### The one famous trap: late binding

A function that uses a variable from the code around it is a **closure**. It remembers the *variable*, not the value it had when the function was created, and looks the value up only when called. So:

```python
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])   # [2, 2, 2]
```

All three lambdas read `i` after the loop finished, when it is 2. This is **late binding**. Fix it by freezing the value as a default argument, `lambda i=i: i`, or with `functools.partial`, which captures values immediately. Both print `[0, 1, 2]`.

### What "functional style" means here

**Imperative** code says *how*: loop, update a variable, append. **Functional** code says *what*: build the result by combining small functions, without changing existing data. The useful ideas to borrow are **pure functions** (same input, same output, no side effects such as printing or changing globals), preferring new values over mutating shared ones, and composing small functions. Python is not a purely functional language: it has no tail-call optimisation (deep recursion stops at about 1000 frames by default), and loops are often the clearest choice.

### How you will use this

- `key=` on `sorted`, `list.sort`, `min` and `max`: the most common place you will write a lambda.
- A dict of functions as a dispatch table, for example `{"add": add, "mul": mul}`, instead of a long `if`/`elif`.
- `map(str.strip, lines)` or `map(int, parts)` when a named function already exists.
- `functools.partial` to pre-fill arguments for callbacks.
- Spotting smells: a lambda assigned to a name (use `def`), a lambda too long for one line, `reduce` where `sum`, `max` or `any` would do, lambdas built in a loop.

## Core idea

### Functions are first-class objects

A language has **first-class functions** when functions are treated like any other value (an int or a string). In Python that means you can:

- assign a function to a variable: `f = len`
- store functions in lists and dicts: `handlers = {"add": add, "sub": sub}`
- pass a function as an argument: `sorted(items, key=len)`
- return a function from another function (a **closure** factory, see [[functions-and-scope]])

A function that **accepts or returns another function** is called a **higher-order function**. Decorators (see [[decorators]]) are higher-order functions too.

Notice the difference between *naming* a function and *calling* it: `len` is the function object; `len("abc")` is the result of calling it. When you pass a function as an argument you pass it **without parentheses**.

### Lambda syntax

A **lambda expression** creates a small anonymous function (a function without a name):

```python
lambda parameters: expression
```

```python
square = lambda x: x * x      # same as: def square(x): return x * x
```

Rules to remember:

- The body is a **single expression**; its value is automatically returned. No `return`, no statements (`if` blocks, `for` loops, assignment `=`, `try`).
- It can take any parameters, including defaults, `*args` and `**kwargs`.
- It can use a conditional expression: `lambda n: "even" if n % 2 == 0 else "odd"`.
- The resulting function has the name `<lambda>`, which makes tracebacks harder to read. If you assign a lambda to a name just to reuse it, a `def` is better (PEP 8 recommends this).

So lambdas are best for **short, one-off functions passed directly as arguments**.

### map, filter and reduce

These three are the classic higher-order tools of functional programming.

| Function | What it does | Example | Result |
| --- | --- | --- | --- |
| `map(f, xs)` | Apply `f` to each item | `map(lambda x: x*x, [1,2,3])` | 1, 4, 9 |
| `filter(f, xs)` | Keep items where `f(item)` is truthy | `filter(lambda x: x>1, [1,2,3])` | 2, 3 |
| `reduce(f, xs, init)` | Fold items into one value using a two-argument `f` | `reduce(lambda a,b: a+b, [1,2,3])` | 6 |

Key facts:

- `map` and `filter` return **lazy iterators** in Python 3 (see [[iterators-generators]]). Wrap them in `list(...)` to see the values.
- `map` accepts several iterables: `map(f, xs, ys)` calls `f(x, y)` and stops at the shortest one.
- `filter(None, xs)` keeps the truthy items.
- `reduce` lives in `functools`, not the built-ins, because Guido van Rossum considered it hard to read. Give it an initial value (the third argument) so an empty input does not raise `TypeError`.

```mermaid
flowchart LR
  A["1, 2, 3, 4"] --> M["map: square"]
  M --> B["1, 4, 9, 16"]
  B --> F["filter: even"]
  F --> C["4, 16"]
  C --> R["reduce: add"]
  R --> D["20"]
```

### Map and filter versus comprehensions

`list(map(lambda x: x * x, xs))` and `[x * x for x in xs]` do the same thing. Most Python programmers prefer the comprehension because it reads more like English and avoids the lambda. Prefer `map` when you already have a named function, such as `map(str.strip, lines)` or `map(int, parts)`; then it is shorter and clear. Prefer a comprehension when you would otherwise write a lambda or need both a transform and a filter.

For summing, `sum`, `min`, `max`, `any` and `all` are specialised reductions and nearly always better than `reduce`.

### Key functions

The most important everyday use of lambdas is the **key function** argument. `sorted`, `list.sort`, `min`, `max`, `heapq.nlargest` and `itertools.groupby` all accept `key=`: a function called once per item whose return value is used for comparison.

```python
sorted(people, key=lambda p: p["age"])
```

Python calls the key function once per item (not per comparison), sorts by the results, and returns the original items. Return a **tuple** to sort by several criteria: `key=lambda p: (p.age, p.name)`. To reverse only one criterion, negate a number: `(-p.age, p.name)`. Python's sort is **stable**: items with equal keys keep their original relative order, which lets you sort in several passes.

The **`operator` module** provides ready-made, faster key functions: `itemgetter(1)` replaces `lambda x: x[1]`, `attrgetter("name")` replaces `lambda p: p.name`, and `methodcaller("lower")` replaces `lambda s: s.lower()`.

### Closures and late binding

A lambda that uses a variable from its surrounding scope is a **closure**: it remembers the *variable*, not the value it had at creation. This causes the most famous lambda bug:

```python
funcs = [lambda: i for i in range(3)]
[f() for f in funcs]       # [2, 2, 2], not [0, 1, 2]
```

All three lambdas look up `i` when *called*, by which time the loop has finished and `i` is 2. This is called **late binding**. Fix it by binding the current value as a default argument (`lambda i=i: i`) or with `functools.partial`.

### Partial application and currying

**Partial application** means fixing some arguments of a function to get a new function with fewer parameters. `functools.partial(func, *args, **kwargs)` does exactly this:

```python
from functools import partial
def power(base, exp):
    return base ** exp

square = partial(power, exp=2)   # new function: square(7) calls power(7, exp=2)
```

A partial object is callable, keeps the original function in `.func`, and is easier to inspect and pickle than an equivalent lambda. **Currying** is the related idea of turning `f(a, b, c)` into `f(a)(b)(c)`. Python has no built-in currying, but closures and `partial` cover most real needs. More tools are in [[itertools-functools]].

### Functional versus imperative style

**Imperative** code tells the computer *how*, step by step, mutating variables as it goes. **Functional** code describes *what* the result is, by combining functions and avoiding changes to existing data.

| | Imperative | Functional |
| --- | --- | --- |
| State | Variables updated in loops | New values returned from functions |
| Building a list | `for` + `append` | Comprehension, `map`, `filter` |
| Data | Often mutated in place | Often treated as read-only |
| Focus | Steps | Transformations |

The central functional ideas worth borrowing in Python are:

- **Pure functions**: same input always gives the same output and no side effects (no printing, no changing globals, no mutating arguments). They are easy to test with [[testing-pytest]] and safe to cache.
- **Immutability**: prefer tuples and building new lists over mutating shared ones.
- **Composition**: building bigger functions out of small ones.

Python is a multi-paradigm language, not a purely functional one. It has no tail-call optimisation (deep recursion hits the recursion limit, about 1000 frames by default), and its idiomatic answer to `map`/`filter` is the comprehension. Use functional ideas where they make code shorter and clearer; use loops where they are clearer.

## Example

### Example 1: lambda basics, map, filter, reduce

```python
from functools import reduce      # reduce is not a built-in in Python 3
from operator import mul

nums = [1, 2, 3, 4, 5, 6]

# A lambda is just a function; the name shows what it is
add = lambda a, b: a + b
print(add(2, 3))
print(add.__name__)               # '<lambda>' (why def is nicer for reuse)

# map / filter return lazy iterators; list() forces them
print(list(map(lambda x: x * x, nums)))
print(list(filter(lambda x: x % 2 == 0, nums)))

# map with two iterables stops at the shortest
print(list(map(lambda a, b: a + b, [1, 2, 3], [10, 20, 30])))

# reduce folds left to right: ((((1*2)*3)*4)*5)*6
print(reduce(mul, nums))
print(reduce(lambda acc, x: acc + x, nums, 0))   # 0 is the starting value
print(reduce(lambda acc, x: acc + x, [], 0))     # safe on empty input

# Named functions with map need no lambda at all
print(list(map(str.upper, ["a", "b"])))
print(list(filter(None, [0, 1, "", None, "a"])))   # keep truthy items

# The comprehension equivalent of map+filter
print([x * x for x in nums if x % 2 == 0])
```

Expected output:

```text
5
<lambda>
[1, 4, 9, 16, 25, 36]
[2, 4, 6]
[11, 22, 33]
720
21
0
['A', 'B']
[1, 'a']
[4, 16, 36]
```

### Example 2: key functions and the operator module

```python
from operator import itemgetter

people = [("Ann", 31), ("bob", 25), ("Cy", 31)]

# Sort by age (the second item of each tuple)
print(sorted(people, key=lambda p: p[1]))

# Sort by age descending, then name case-insensitively: key returns a tuple
print(sorted(people, key=lambda p: (-p[1], p[0].lower())))

# itemgetter is a faster, clearer replacement for simple lambdas
print(sorted(people, key=itemgetter(1, 0)))

# min/max also take key=
print(max(people, key=lambda p: p[1]))     # first maximum wins on ties
print(min(["pear", "fig", "apple"], key=len))

# Default sort is case-sensitive (uppercase sorts before lowercase)
words = ["banana", "Cherry", "apple"]
print(sorted(words))
print(sorted(words, key=str.lower))        # a method passed as a key function
```

Expected output:

```text
[('bob', 25), ('Ann', 31), ('Cy', 31)]
[('Ann', 31), ('Cy', 31), ('bob', 25)]
[('bob', 25), ('Ann', 31), ('Cy', 31)]
('Ann', 31)
fig
['Cherry', 'apple', 'banana']
['apple', 'banana', 'Cherry']
```

### Example 3: higher-order functions, closures, late binding and partial

```python
from functools import partial

# A function that RETURNS a function (a closure remembers n)
def make_multiplier(n):
    return lambda x: x * n

triple = make_multiplier(3)
print(triple(5))

# A function that TAKES functions: compose(f, g)(x) == f(g(x))
def compose(*funcs):
    def run(x):
        for f in reversed(funcs):    # apply the rightmost function first
            x = f(x)
        return x
    return run

inc = lambda x: x + 1
dbl = lambda x: x * 2
print(compose(inc, dbl)(5))          # dbl first (10), then inc (11)

# A dispatch table: functions stored as dict values instead of if/elif
ops = {"add": lambda a, b: a + b, "mul": lambda a, b: a * b}
print(ops["mul"](3, 4))

# partial pre-fills arguments of a normal function
def power(base, exp):
    return base ** exp

square = partial(power, exp=2)       # fix the keyword argument
two_to = partial(power, 2)           # fix the first positional argument
print(square(7))
print(two_to(10))
print(square.func.__name__, square.keywords)

# Late binding: every lambda sees the final value of i
late = [lambda: i for i in range(3)]
print([f() for f in late])

# Fix 1: bind the current value with a default argument
bound = [lambda i=i: i for i in range(3)]
print([f() for f in bound])

# Fix 2: partial captures the value immediately
fixed = [partial(lambda i: i, i) for i in range(3)]
print([f() for f in fixed])
```

Expected output:

```text
15
11
12
49
1024
power {'exp': 2}
[2, 2, 2]
[0, 1, 2]
[0, 1, 2]
```

## Pitfalls

- **Assigning a lambda to a name.** `f = lambda x: x + 1` gives you a function called `<lambda>` in tracebacks and no docstring. Use `def f(x): return x + 1` whenever the function is reused or named.
- **Cramming logic into a lambda.** Nested conditionals or several operations in one lambda are unreadable and untestable. If it does not fit comfortably on one short line, write a `def`.
- **Late binding in loops.** Lambdas created in a loop all share the loop variable (`[lambda: i for i in range(3)]`). Bind the value with a default argument or `functools.partial`.
- **Treating `map` and `filter` as lists.** In Python 3 they return one-shot iterators: you cannot index them, `len()` them, or loop over them twice. Wrap in `list()` when you need a list, and note that a second pass over the same iterator yields nothing.
- **Using `reduce` where a built-in exists.** `reduce(lambda a, b: a + b, xs)` is `sum(xs)`; `reduce(max, xs)` is `max(xs)`. Reserve `reduce` for genuinely custom folds, and always pass an initial value.
- **Side effects inside `map` or a lambda.** `map(print, items)` does nothing until consumed, and hiding mutation in a lambda surprises readers. Keep pure transformations in `map`/`filter` and put side effects in a plain loop.
- **Wrong key return type.** A key function must return values that can be compared with each other. Mixing `None` and numbers, or strings and ints, raises `TypeError`. Return a consistent type, for example `(x is None, x)` style tuples with a sensible default.

> **Note:** `sorted(key=...)` calls the key function once per element, so even a slowish key is cheap compared with calling it on every comparison. Passing `reverse=True` keeps the sort **stable**, so equal items stay in their original order. That means you can sort by a secondary field first and then by the primary field in a second pass.

## Revision questions

<details>
<summary>What is a first-class function, and what is a higher-order function?</summary>

A first-class function is one the language treats like any other value: it can be assigned to a variable, stored in a data structure, passed as an argument, and returned from another function. A higher-order function is a function that takes a function as an argument, returns a function, or both. `sorted(key=...)`, `map`, `filter` and decorators are all higher-order.

</details>

<details>
<summary>What can and can't a lambda contain?</summary>

A lambda body is exactly one expression whose value is returned automatically. It can contain calls, arithmetic, conditional expressions (`a if c else b`) and comprehensions, but no statements: no `return`, assignment with `=`, `for` or `while` blocks, `try`, `raise` or `assert`. If you need any of those, use a `def`.

</details>

<details>
<summary>Why do `[lambda: i for i in range(3)]` all return 2, and how do you fix it?</summary>

Closures capture the variable `i`, not its value at creation time. By the time the lambdas are called, the loop has ended and `i` is 2 (late binding). Bind the current value at creation time with a default argument, `lambda i=i: i`, or wrap with `functools.partial`.

</details>

<details>
<summary>When would you choose a list comprehension over map and filter, and when the reverse?</summary>

Choose a comprehension when you would otherwise need a lambda, or when you want to transform and filter in one expression: `[x * x for x in xs if x > 0]`. Choose `map` or `filter` when the function already has a name (`map(int, parts)`, `filter(str.isdigit, tokens)`) or when you want a lazy iterator, though a generator expression also gives you laziness.

</details>

<details>
<summary>How does a key function work in sorted(), and how do you sort by multiple fields?</summary>

`sorted` calls the key function once per item and orders the items by the returned values, leaving the items themselves unchanged. Return a tuple to sort by several fields (`key=lambda p: (p.age, p.name)`), and negate a numeric field to reverse just that field (`(-p.age, p.name)`). Because the sort is stable, equal keys keep their original order. `operator.itemgetter` and `attrgetter` are efficient replacements for simple lambdas.

</details>

<details>
<summary>What does functools.partial do and how does it differ from a lambda?</summary>

`partial(func, *args, **kwargs)` returns a new callable with some arguments pre-filled. A lambda can do the same (`lambda x: power(x, 2)`), but a partial keeps `.func`, `.args` and `.keywords` for inspection, supports pickling, avoids the late-binding trap because it captures values immediately, and does not hide a call inside a second function body.

</details>

## Related

- [[functions-and-scope]] for parameters, closures and the LEGB scope rules behind lambdas
- [[decorators]] for higher-order functions used as wrappers with the `@` syntax
- [[iterators-generators]] for the lazy iterators that `map` and `filter` return
- [[itertools-functools]] for `partial`, `reduce`, `cache` and the iterator toolbox
- [[comprehensions]] for the usual, more readable alternative to `map` and `filter`
- [[data-structures]] for the lists, dicts and tuples these functions transform
