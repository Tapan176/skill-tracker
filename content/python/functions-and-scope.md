---
title: "Functions and scope"
summary: "Defining and calling functions, positional and keyword arguments, defaults, *args and **kwargs, keyword-only and positional-only parameters, LEGB name lookup, global/nonlocal, closures, lambdas and first-class functions."
parent: null
order: 20
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/controlflow.html#defining-functions
  - https://docs.python.org/3/reference/compound_stmts.html#function-definitions
  - https://docs.python.org/3/reference/executionmodel.html#naming-and-binding
  - https://docs.python.org/3/faq/programming.html#why-are-default-values-shared-between-objects
  - https://peps.python.org/pep-0570/
  - https://peps.python.org/pep-3102/
---

## TL;DR

A **function** is a named, reusable block of code that takes **arguments** and returns a value (or `None`). Python offers flexible ways to pass arguments: by position, by keyword, with defaults, and with `*args`/`**kwargs` to collect extras. When code uses a name, Python looks it up in four **scopes** in order: Local, Enclosing, Global, Built-in (**LEGB**). Functions are ordinary objects, so you can store them, pass them to other functions and return them; an inner function that remembers variables from its outer function is a **closure**.

## Explained simply

### The problem, before any jargon

Suppose you need to compute a rectangle's area in ten places in your program. You could copy the same two lines ten times, but then a bug fix means ten edits, and you will miss one. A **function** solves this: you write the steps once, give them a name, and run them by name whenever you need them, handing in different values each time.

As soon as functions exist, a second question appears. Inside a function you use names like `width` or `total`. Which `total` do you mean: the one inside this function, one in the function around it, or one at the top of the file? Python needs a fixed rule for "where do I look up a name", and that rule is **scope**. Most confusing errors beginners hit with functions (`UnboundLocalError`, a list that keeps growing between calls) come from not knowing two or three of these rules.

### The picture to keep in your head

Think of a function as a **recipe card with blanks**: "Bake a *flavour* cake for *minutes* minutes (if not told, 30)."

- The blanks written on the card are **parameters** (`flavour`, `minutes`).
- The actual things you fill in when you cook are **arguments** (`"lemon"`, `40`).
- "If not told, 30" is a **default value**.
- Filling blanks in the order they appear is passing **positional arguments**. Filling them by name ("minutes is 40") is passing **keyword arguments**.
- A blank like "any other toppings" that accepts as many items as you like is `*args` (collected into a tuple). "Any other labelled instructions" is `**kwargs` (collected into a dict).
- What the recipe hands back when you are done is the **return value**. If the card never says "hand back", you get `None`.

Now scope. Each time you cook, you get a fresh private worktop, the **local scope**. When the recipe mentions an ingredient, you look for it in this order, stopping at the first hit:

1. **L**ocal: your own worktop (names assigned in this function, including parameters).
2. **E**nclosing: the worktop of the recipe you are nested inside, if any.
3. **G**lobal: the shared kitchen shelf (names at the top level of the module).
4. **B**uilt-in: the supplies Python always has, like `len` and `print`.

That search order is called **LEGB**. If nothing matches, you get `NameError`.

One rule breaks the "just search" picture: if the recipe *puts* something on your worktop anywhere (an assignment), Python decides before cooking starts that this name is local for the whole recipe. It will never look on the shelf for it, even on lines before the assignment.

### Step by step: tracing a call

```python
rate = 0.2

def price_with_tax(price, discount=0):
    net = price - discount
    return net * (1 + rate)

print(price_with_tax(50))
print(price_with_tax(50, discount=10))
```

Walk through the first call:

1. `def` runs once and creates a function object named `price_with_tax`. The default `0` is computed now, once.
2. `price_with_tax(50)` creates a fresh local scope with `price = 50` and `discount = 0` (the default).
3. `net = price - discount` assigns `net = 50` locally.
4. `rate` is not local and there is no enclosing function, so Python finds it in global scope: `0.2`.
5. `50 * 1.2` gives `60.0`, which is returned. The local scope is thrown away.

The second call fills `discount` by keyword: `net = 40`, result `48.0`. Output:

```text
60.0
48.0
```

Now break it on purpose:

```python
count = 0
def bump():
    count += 1     # UnboundLocalError
```

Because `count += 1` assigns to `count`, the whole function treats `count` as local. The read on the right side looks only at the empty local worktop and fails. The fix is to declare `global count` (or better, take a value in and return a new one). For a variable in an *enclosing function* rather than the module, the keyword is `nonlocal`.

### Defaults are made once

A default value is created when `def` runs, not each call. With a number that is harmless. With a list it is a trap:

```python
def add(item, bucket=[]):
    bucket.append(item)
    return bucket

print(add(1))
print(add(2))
```

| Call | `bucket` is | After append |
| --- | --- | --- |
| `add(1)` | the one shared default list `[]` | `[1]` |
| `add(2)` | the same list, now `[1]` | `[1, 2]` |

Output: `[1]` then `[1, 2]`. The fix is `bucket=None` and `if bucket is None: bucket = []` inside the function, so each call gets a new list.

### What happens to what you pass in

Python hands the function the very same object you passed (this is called passing **by object reference**). If the function changes that object in place, for example `lst.append(4)`, the caller sees the change. If it points its own name at something new, `lst = []`, the caller's list is untouched.

### Functions are values, and closures remember

In Python a function is an ordinary object (**first-class**). You can store it in a list, pass it to another function (`sorted(words, key=len)`, note no brackets after `len`), or return it from a function. A tiny unnamed function written on one line is a **lambda**: `lambda x: x * 2`.

When an inner function is returned, it keeps access to the variables of the function that created it. That is a **closure**: picture the inner function packing the outer variables it needs into a backpack.

```python
def make_counter():
    count = 0
    def step():
        nonlocal count
        count += 1
        return count
    return step

c = make_counter()
print(c(), c(), c())   # 1 2 3
```

`make_counter` has finished, yet `count` lives on inside `c`'s backpack. One catch: the backpack holds the *variable*, not a snapshot of its value, so lambdas made in a loop all see the loop variable's final value unless you freeze it with `lambda i=i: i`.

### Parameter markers in one line each

- `*` alone in a signature: everything after it must be passed by keyword (**keyword-only**), good for flags like `reverse=True`.
- `/` in a signature: everything before it must be passed by position (**positional-only**).
- `*` and `**` at a *call*: unpack a list into positional arguments, or a dict into keyword arguments.

### How to spot it

- `UnboundLocalError` means you assigned to a name somewhere in the function that you also read from outside.
- A list or dict that "remembers" earlier calls usually means a mutable default.
- `TypeError: 'NoneType' object ...` far from the function often means a missing `return`.
- `TypeError: ... takes 2 positional arguments but 3 were given` often means you hit a keyword-only parameter.
- Callbacks, `key=` functions, decorators and factories are all first-class functions and closures at work.

## Core idea

### Defining and calling

```python
def area(width, height=1):
    """Return the area of a rectangle."""
    return width * height
```

- `def` creates a **function object** and binds it to the name `area`.
- `width` and `height` are **parameters**: the names in the definition.
- The values you pass when calling, as in `area(3, 4)`, are **arguments**.
- `return` sends a value back and ends the function. With no `return` (or a bare `return`), the function returns `None`.
- The triple-quoted string is the **docstring**, shown by `help(area)`.

Returning several values really returns one tuple: `return lo, hi` and the caller unpacks with `lo, hi = bounds(xs)`.

### Kinds of parameters

| Syntax | Name | How the caller supplies it |
| --- | --- | --- |
| `def f(a)` | Positional-or-keyword | `f(1)` or `f(a=1)` |
| `def f(a=10)` | With a **default** | Optional; `f()` uses 10 |
| `def f(*args)` | **Var-positional** | Extra positional args collected into a tuple |
| `def f(*, key)` | **Keyword-only** (after `*` or `*args`) | Must be `f(key=1)` |
| `def f(**kwargs)` | **Var-keyword** | Extra keyword args collected into a dict |
| `def f(a, /)` | **Positional-only** (before `/`, 3.8+) | Must be `f(1)`, never `f(a=1)` |

The full order in a signature is: positional-only, `/`, normal, `*args` or `*`, keyword-only, `**kwargs`. For example `def connect(host, /, port=5432, *, timeout=10, **options)`.

Keyword-only parameters are great for flags: `sort(items, reverse=True)` is far clearer than `sort(items, True)`, and forcing the keyword prevents mix-ups.

At the **call site**, `*` and `**` do the reverse: they **unpack**. `f(*[1, 2])` is `f(1, 2)` and `f(**{"a": 1})` is `f(a=1)`.

### Default values are evaluated once

Default values are computed **once, when the `def` statement runs**, not on every call. If the default is a mutable object such as a list, every call shares that same list. The standard fix is a `None` **sentinel**:

```python
def add_item(item, bucket=None):
    if bucket is None:
        bucket = []          # fresh list on each call
    bucket.append(item)
    return bucket
```

### Arguments are passed by object reference

Python passes the **reference** to the object (sometimes called "pass by assignment"): the parameter name is bound to the same object the caller passed. If the function **mutates** that object (`lst.append(...)`), the caller sees it. If the function **rebinds** the parameter (`lst = [...]`), the caller's name is unaffected. See [[variables-and-types]] for names vs objects.

### Scope and the LEGB rule

A **scope** is the region of code where a name is visible. A **namespace** is the dictionary that stores those names. When Python sees a name being *read*, it searches:

1. **L**ocal: names assigned inside the current function (including parameters).
2. **E**nclosing: locals of any outer functions, innermost first.
3. **G**lobal: names at the top level of the current module.
4. **B**uilt-in: names Python provides, like `len`, `print`, `ValueError`.

The first match wins. If none match: `NameError`.

```mermaid
flowchart TD
  N["Name used: x"] --> L{"In Local?"}
  L -->|yes| F1[Use it]
  L -->|no| E{"In Enclosing function?"}
  E -->|yes| F2[Use it]
  E -->|no| G{"In module Global?"}
  G -->|yes| F3[Use it]
  G -->|no| B{"In Built-ins?"}
  B -->|yes| F4[Use it]
  B -->|no| X[NameError]
```

The crucial rule: **assignment anywhere in a function makes that name local for the whole function**. Python decides this at compile time. So reading a global and then assigning to it in the same function raises `UnboundLocalError`, because the read now refers to the not-yet-assigned local.

To assign to an outer name you must declare it:

- `global counter` makes `counter` refer to the module-level name.
- `nonlocal total` makes `total` refer to the nearest enclosing function's variable.

Use both sparingly; returning values or using a class is usually clearer than `global`.

Blocks like `if`, `for` and `with` do **not** create new scopes in Python. A variable assigned inside a `for` loop is still visible after it.

### Functions are first-class objects

**First-class** means functions are values like any other. You can:

- assign them: `shout = str.upper`,
- store them in lists and dicts (a **dispatch table**: `{"add": add, "sub": sub}[op](a, b)`),
- pass them as arguments: `sorted(words, key=len)`,
- return them from other functions.

A function that takes or returns another function is a **higher-order function**. `sorted`, `map`, `filter`, `min`, `max` all accept a `key` or function argument.

A **lambda** is a small anonymous function written as an expression: `lambda x: x * 2`. It may contain only one expression and no statements. Use it for short `key=` functions; give anything longer a proper `def` and a name.

### Closures

A **closure** is an inner function that remembers variables from the enclosing function's scope, even after the outer function has returned. Python keeps those variables alive in **cells** attached to the inner function (`fn.__closure__`).

```mermaid
sequenceDiagram
  participant C as Caller
  participant M as make_counter
  participant I as inner increment
  C->>M: make_counter()
  M->>M: count = 0
  M-->>C: returns increment (keeps a cell for count)
  C->>I: increment()
  I->>I: nonlocal count, count += 1
  I-->>C: 1
  C->>I: increment()
  I-->>C: 2
```

Closures power decorators (see [[decorators]]), callbacks and factories. One gotcha: closures capture **variables, not values**. Lambdas created in a loop all see the loop variable's final value unless you bind it as a default argument (`lambda i=i: i`).

## Example

### 1. Parameters, defaults and unpacking

```python
def greet(name, greeting="Hello", *, punctuation="!"):
    return f"{greeting}, {name}{punctuation}"

print(greet("Ada"))
print(greet("Alan", "Hi"))
print(greet(greeting="Hey", name="Grace", punctuation="?"))   # keywords in any order

def stats(*numbers, **options):
    """Collect any number of positional args and keyword options."""
    rounding = options.get("ndigits", 2)
    mean = sum(numbers) / len(numbers)
    return round(mean, rounding), len(numbers)

print(stats(1, 2, 4))
values = [10, 20, 25]
print(stats(*values, ndigits=0))        # * unpacks the list into positional args

try:
    greet("Ada", "Hi", ".")             # punctuation is keyword-only
except TypeError as e:
    print("TypeError:", e)
```

Expected output:

```text
Hello, Ada!
Hi, Alan!
Hey, Grace?
(2.33, 3)
(18.0, 3)
TypeError: greet() takes from 1 to 2 positional arguments but 3 were given
```

### 2. Scope rules: LEGB, UnboundLocalError, global and nonlocal

```python
x = "global"

def outer():
    x = "enclosing"
    def inner():
        print("inner sees:", x)      # found in the Enclosing scope
    inner()

outer()
print(len("abc"))                     # len comes from Built-ins

count = 0
def broken():
    try:
        count += 1                    # assignment makes count local, so the read fails
    except UnboundLocalError as e:
        print("UnboundLocalError:", e)
broken()

def fixed():
    global count                      # opt in to the module-level name
    count += 1
fixed(); fixed()
print("count =", count)

def mutable_default(item, bucket=[]):  # BUG: one list shared by all calls
    bucket.append(item)
    return bucket
print(mutable_default(1), mutable_default(2))
```

Expected output:

```text
inner sees: enclosing
3
UnboundLocalError: cannot access local variable 'count' where it is not associated with a value
count = 2
[1, 2] [1, 2]
```

(The exact `UnboundLocalError` wording is from Python 3.11+; older versions say "local variable 'count' referenced before assignment".)

### 3. Real-world: closures and first-class functions for a pricing pipeline

```python
def make_discount(percent):
    """Factory: returns a function that applies this discount."""
    factor = 1 - percent / 100
    def apply(price):
        return round(price * factor, 2)   # factor is remembered via the closure
    apply.__name__ = f"discount_{percent}"
    return apply

def make_running_total():
    total = 0
    def add(amount):
        nonlocal total                    # rebind the enclosing variable
        total += amount
        return total
    return add

def add_tax(price, rate=0.2):
    return round(price * (1 + rate), 2)

pipeline = [make_discount(10), add_tax]   # functions stored in a list
running = make_running_total()

cart = {"book": 30.0, "pen": 2.5, "lamp": 45.0}
for name, price in sorted(cart.items(), key=lambda kv: kv[1], reverse=True):   # sort by price
    for step in pipeline:
        price = step(price)               # call each function in turn
    print(f"{name:<5} {price:>6.2f}  running total {running(price):.2f}")

print([f.__name__ for f in pipeline])

# Closure gotcha: lambdas capture the variable, not its value
late = [lambda: i for i in range(3)]
bound = [lambda i=i: i for i in range(3)]  # default argument freezes the current value
print([f() for f in late], [f() for f in bound])
```

Expected output:

```text
lamp   48.60  running total 48.60
book   32.40  running total 81.00
pen     2.70  running total 83.70
['discount_10', 'add_tax']
[2, 2, 2] [0, 1, 2]
```

## Pitfalls

- **Mutable default arguments.** `def f(x, acc=[])` shares one list across calls. Use `acc=None` and create the list inside.
- **`UnboundLocalError` from assigning to an outer name.** Any assignment makes the name local for the whole function. Return a new value instead, or declare `nonlocal`/`global` deliberately.
- **Forgetting `return`.** A function that computes a value but does not return it gives `None`, and the bug shows up later as `TypeError: 'NoneType' object ...`.
- **Calling instead of passing a function.** `sorted(words, key=len())` calls `len` immediately and fails. Pass the function object: `key=len`.
- **Late binding in closures.** Functions created in a loop see the loop variable's final value. Bind it with a default argument or use `functools.partial`.
- **Overusing `global`.** Hidden shared state makes functions hard to test. Pass values in and return results out.
- **Positional boolean flags.** `export(data, True, False)` is unreadable. Make flags keyword-only with `*`.
- **Shadowing built-ins with parameter names.** A parameter called `list`, `id` or `type` hides the built-in inside the function. Pick names like `items`, `user_id`, `kind`.

> **Note:** Default values are evaluated once, at definition time, and assignment inside a function makes a name local. Most beginner function bugs trace back to one of those two rules.

## Revision questions

<details>
<summary>What does LEGB stand for, and what happens if a name is not found in any of them?</summary>

Local, Enclosing, Global, Built-in: the order Python searches when reading a name. If no scope has it, Python raises `NameError`.

</details>

<details>
<summary>Why does def f(items=[]) cause bugs?</summary>

The default list is created once when `def` runs and is shared by every call that omits `items`, so mutations accumulate across calls. Use `None` as the default and create a new list inside.

</details>

<details>
<summary>What is the difference between *args and **kwargs in a definition, and * and ** at a call site?</summary>

In a definition they collect extra positional arguments into a tuple and extra keyword arguments into a dict. At a call site they unpack a sequence into positional arguments and a mapping into keyword arguments.

</details>

<details>
<summary>What is a closure, and why is nonlocal sometimes needed?</summary>

A closure is an inner function that keeps access to variables of its enclosing function after that function returns. Reading those variables works automatically; to *reassign* one, the inner function must declare it `nonlocal`, or Python treats it as a new local.

</details>

<details>
<summary>What would happen if a function modified a list parameter with append, versus reassigning it with lst = []?</summary>

`append` mutates the shared list, so the caller sees the change. `lst = []` only rebinds the local name to a new list; the caller's list is untouched.

</details>

<details>
<summary>Practical: write make_multiplier(n) that returns a function multiplying its argument by n, then use it with map to triple [1, 2, 3].</summary>

```python
def make_multiplier(n):
    def multiply(x):
        return x * n
    return multiply

print(list(map(make_multiplier(3), [1, 2, 3])))   # [3, 6, 9]
```

</details>

## Related

- [[decorators]]
- [[iterators-generators]]
- [[control-flow]]
- [[variables-and-types]]
- [[oop]]
- [[dataclasses-typing]]
