---
title: "Functions and scope"
summary: "Defining and calling functions, positional and keyword arguments, defaults, *args and **kwargs, keyword-only and positional-only parameters, LEGB name lookup, global/nonlocal, closures, lambdas and first-class functions."
parent: null
order: 20
level: beginner
tags: [python]
updated: 2026-12-06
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

## Explained simply

A function is a recipe card with blanks: "Bake *flavour* cake for *minutes* minutes (default 30)". Calling it fills in the blanks. Positional arguments fill blanks in order; keyword arguments fill them by name; defaults fill any blank you skip. `*args` is a "and any other toppings" basket; `**kwargs` is a "plus any special instructions, labelled" envelope.

Scope is like looking for your keys. First you check your own pockets (local). Then the room you are in (enclosing function). Then the whole house (global module). Finally the shared neighbourhood lost-and-found (built-ins). You stop at the first place you find them.

A closure is a backpack. When an inner function is handed out, it packs the outer variables it needs into a backpack and carries them wherever it goes, even after the outer function has finished.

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
