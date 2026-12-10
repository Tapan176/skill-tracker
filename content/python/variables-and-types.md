---
title: "Variables and built-in types"
summary: "How Python names refer to objects, the core built-in types (int, float, str, bool, None), mutability, identity vs equality, truthiness and type conversion."
parent: python-basics
order: 10
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/reference/datamodel.html#objects-values-and-types
  - https://docs.python.org/3/library/stdtypes.html
  - https://docs.python.org/3/library/functions.html
  - https://docs.python.org/3/tutorial/floatingpoint.html
  - https://docs.python.org/3/library/decimal.html
---

## TL;DR

In Python a **variable** is just a name attached to an **object**; the object has the type, not the name. Assignment (`=`) never copies data, it makes a name point at an object, so two names can share one object. The everyday built-in types are `int`, `float`, `str`, `bool` and `None`; some types are **mutable** (can change in place, like `list`) and others are **immutable** (like `int` and `str`). Convert between types explicitly with `int()`, `float()`, `str()` and `bool()`.

## Explained simply

### The problem, before any jargon

A program has to remember things: a price, a user's name, a list of items in a basket. A **variable** is how you give a piece of data a name so you can use it later. Beginners usually picture a variable as a box that holds a value. In Python that picture causes real bugs. You write `b = a`, change `b`, and `a` changes too. Or you compare two things with `is` and it works for small numbers but not big ones. Or `"3" + 4` crashes while `3 + 4.0` works fine.

All of these make sense once you know two things: what a Python variable really is, and what kind of data (its **type**) each value has.

### The picture to keep in your head

Imagine a warehouse full of boxes, and a pad of sticky notes.

- Each **box** is an **object**: a piece of data living in memory. Everything in Python is an object, from the number `42` to a whole list.
- Every box has a serial number (its **identity**, shown by `id(x)`), a label saying what kind of thing is inside (its **type**, shown by `type(x)`), and the contents (its **value**).
- A **variable** (Python people often just say **name**) is a sticky note with a word on it. `x = 42` means "find or make a box containing 42, and stick the note `x` on it". This act is called **binding**.
- You can peel a note off and stick it on a different box at any time: `x = "hello"`. The note itself has no type. Only boxes do. This is **dynamic typing**.
- Two notes can sit on the same box: `b = a` sticks `b` onto whatever box `a` is on. Nothing is copied.
- Some boxes are sealed glass cases: you can see inside but nobody can change the contents. These are **immutable** objects (numbers, strings, `True`/`False`, `None`, tuples). Others are open crates: anyone with a note on the crate can reach in and rearrange things. These are **mutable** objects (lists, dicts, sets).

Python is also **strongly typed**: a box never quietly turns into a different kind of box. `"3" + 4` is a string plus a number, so Python raises a `TypeError` instead of guessing what you meant.

### Step by step: three tiny assignments

Run this in your head, then in Python:

```python
a = [1, 2]
b = a
b.append(3)
print(a, a is b)

s = "hi"
t = s
t += "!"
print(s, t)
```

1. `a = [1, 2]` creates a list box (an open crate) holding 1 and 2 and sticks note `a` on it.
2. `b = a` sticks a second note `b` on the **same** crate. There is still only one list.
3. `b.append(3)` reaches into the crate through note `b` and adds 3. The crate now holds `[1, 2, 3]`.
4. `print(a, a is b)` looks through note `a` at the same crate, so it prints `[1, 2, 3] True`. The `is` check asks "are these notes on the very same box?", and they are.
5. `s = "hi"` creates a string box (a sealed glass case) and sticks `s` on it.
6. `t = s` sticks `t` on the same glass case.
7. `t += "!"` cannot change a sealed case. Instead Python builds a **new** box `"hi!"` and moves note `t` onto it. Note `s` stays on the old `"hi"`.
8. `print(s, t)` prints `hi hi!`.

| After step | Note `a` | Note `b` | Note `s` | Note `t` |
| --- | --- | --- | --- | --- |
| 2 | list box #1 `[1, 2]` | list box #1 | | |
| 3 | list box #1 `[1, 2, 3]` | list box #1 | | |
| 6 | | | str box `"hi"` | str box `"hi"` |
| 7 | | | str box `"hi"` | new str box `"hi!"` |

Same operator idea, opposite outcome, purely because one box is mutable and the other is not.

### The everyday types in one sentence each

- **`int`**: whole numbers like `42` or `-7`. They never overflow; they just grow, so `2 ** 100` works exactly.
- **`float`**: numbers with a decimal point like `3.14`. They are stored in binary, so many decimals are slightly off: `0.1 + 0.2 == 0.3` is `False`. For money, use `Decimal` or whole cents.
- **`str`**: text, like `"hello"`. Immutable.
- **`bool`**: `True` or `False`. Secretly a kind of `int`, so `True == 1`.
- **`None`**: the single object meaning "no value here". A function with no `return` gives back `None`.

Two division operators trip people up: `/` always gives a float (`7 / 2` is `3.5`, `4 / 2` is `2.0`), while `//` rounds down to a whole number (`7 // 2` is `3`, and `-7 // 2` is `-4` because rounding down goes toward negative infinity).

### Same value or same box?

`==` asks "do these boxes contain equal values?". `is` asks "are these notes on the same box?". Two separate lists `[1, 2]` and `[1, 2]` are `==` but not `is`. Use `is` almost only for `x is None`. Python reuses boxes for some small numbers and short strings to save memory, so `is` can appear to work on values and then fail on others. Never rely on it.

### Truthiness and conversion

Python can treat any value as true or false in an `if`. The "falsy" ones are `False`, `None`, zero (`0`, `0.0`), and anything empty (`""`, `[]`, `{}`, `()`, `set()`). Everything else is truthy, which is why `if items:` means "if the list is not empty". The trap: `bool("False")` is `True`, because it is a non-empty string.

Converting between types is always something you ask for by calling the type: `int("42")` gives `42`, `float("4.2")` gives `4.2`, `str(3)` gives `"3"`. `int("4.2")` fails with `ValueError`, and `int(4.9)` gives `4` (it chops toward zero, it does not round). `input()` always returns a string, so numbers typed by a user must be converted.

### How to spot it

- Changing one variable unexpectedly changes another: two names share one mutable object. Use `.copy()`.
- `TypeError: can only concatenate str (not "int") to str`: you mixed text and numbers. Convert explicitly.
- A money total is off by a tiny fraction: float rounding. Use `Decimal("19.99")` built from a string.
- `if x is 257:` behaving oddly or a `SyntaxWarning`: use `==` for values, `is` only for `None`.
- `'list' object is not callable`: you named a variable `list` and hid the built-in type.

## Core idea

### Names point at objects

Everything in Python is an **object**: a chunk of memory with three properties:

- an **identity** (which object it is; `id(x)` gives a number unique while the object lives),
- a **type** (what kind of thing it is; `type(x)`), which decides what operations it supports,
- a **value** (its data).

A **variable** (Python people often say **name**) is a label stored in a **namespace** (a dictionary from names to objects). `x = 42` means "create or find the int object 42, then bind the name `x` to it". The name has no type of its own: later you can write `x = "hello"` and `x` simply points somewhere else. This is **dynamic typing**.

Python is also **strongly typed**: objects never silently change type. `"3" + 4` raises `TypeError` instead of guessing.

```mermaid
flowchart LR
  subgraph Names
    a[a]
    b[b]
    c[c]
  end
  subgraph Objects
    L["list object [1, 2]"]
    I["int object 7"]
  end
  a --> L
  b --> L
  c --> I
```

After `a = [1, 2]; b = a; c = 7`, the names `a` and `b` share one list. Changing the list through `b` is visible through `a` because there is only one list.

### The core scalar types

| Type | Example literals | Notes |
| --- | --- | --- |
| `int` | `0`, `-12`, `1_000_000`, `0xFF`, `0b1010` | Arbitrary precision: never overflows, just gets bigger. Underscores are visual separators. |
| `float` | `3.14`, `1e-3`, `float("inf")` | 64-bit IEEE 754 double. About 15 to 17 significant digits; many decimals are not exact. |
| `complex` | `2+3j` | Rarely needed outside maths and signal processing. |
| `bool` | `True`, `False` | A subclass of `int`: `True == 1`, `False == 0`. |
| `str` | `'hi'`, `"hi"`, `"""multi line"""` | Immutable sequence of Unicode characters. See [[strings-and-formatting]]. |
| `NoneType` | `None` | The single "no value here" object. Functions without `return` give `None`. |

Arithmetic rules worth memorising:

- `/` is **true division** and always returns a `float`: `7 / 2` is `3.5`, `4 / 2` is `2.0`.
- `//` is **floor division** (rounds toward negative infinity): `7 // 2` is `3`, `-7 // 2` is `-4`.
- `%` is the remainder that matches `//`: `-7 % 2` is `1`.
- `**` is power: `2 ** 10` is `1024`.
- Mixing `int` and `float` gives a `float`.

### Mutable vs immutable

An object is **mutable** if its value can change after creation without creating a new object, and **immutable** if not.

| Immutable | Mutable |
| --- | --- |
| `int`, `float`, `bool`, `complex`, `str`, `bytes`, `tuple`, `frozenset`, `None` | `list`, `dict`, `set`, `bytearray`, most user-defined class instances |

"Changing" an immutable object really creates a new object and rebinds the name. `s = "hi"; s += "!"` builds a new string `"hi!"` and points `s` at it; the old `"hi"` is untouched. With a list, `nums += [3]` modifies the same list in place, so every name sharing it sees the change.

Only immutable (more precisely, **hashable**) objects can be dict keys or set members, which is one practical reason the distinction matters.

### Identity vs equality

- `==` asks "do these have **equal values**?" (calls `__eq__`, see [[data-model-dunder]]).
- `is` asks "are these the **same object**?" (compares identity).

Use `is` only for singletons: `x is None`, `x is True` (rare). Small integers and some strings are cached by CPython, so `a is b` might be `True` for `256` and `False` for `257`. That is an implementation detail; never rely on it for values.

### Truthiness

Any object can be tested in an `if` or `while`. These are **falsy** (treated as false): `False`, `None`, `0`, `0.0`, `0j`, `""`, `[]`, `()`, `{}`, `set()`, `range(0)`. Almost everything else is **truthy**. So `if items:` means "if the list is not empty".

### Type conversion

**Conversion** (often called **casting**) is always explicit, by calling the type:

| Call | Result | Fails with |
| --- | --- | --- |
| `int("42")` | `42` | `int("4.2")` raises `ValueError` |
| `int(4.9)` | `4` (truncates toward zero) | |
| `float("4.2")` | `4.2` | `float("abc")` raises `ValueError` |
| `str(3.0)` | `'3.0'` | never for built-ins |
| `bool("False")` | `True` (non-empty string!) | |
| `round(2.675, 2)` | `2.67` (binary float, not a bug) | |

`input()` always returns a `str`, so user numbers need `int(...)` or `float(...)`.

### Type hints (a preview)

You can annotate the expected type: `age: int = 30`. Hints are **not enforced** at runtime; tools like mypy or your editor check them. They are covered in [[dataclasses-typing]].

## Example

### 1. Types, arithmetic and conversion

```python
price = 19.99          # float
qty = 3                # int
total = price * qty    # int * float -> float
print(type(qty).__name__, type(total).__name__)
print(round(total, 2))
print(7 / 2, 7 // 2, -7 // 2, 7 % 3)   # true div, floor div, floor of negative, remainder
print(int("12") + 1, str(12) + "1")   # number addition vs string concatenation
print(0.1 + 0.2 == 0.3, abs((0.1 + 0.2) - 0.3) < 1e-9)  # floats are approximate
```

Expected output:

```text
int float
59.97
3.5 3 -4 1
13 121
False True
```

### 2. Aliasing: shared mutable objects vs immutable rebinding

```python
a = [1, 2]
b = a                  # no copy: b and a name the same list
b.append(3)            # mutate the shared list
print(a, a is b)

c = a.copy()           # a new list with the same items
c.append(4)
print(a, c, a == c, a is c)

s = "hi"
t = s
t += "!"               # str is immutable: builds a NEW string, rebinds t only
print(s, t)

x = None
print(x is None, bool(""), bool("0"), bool([]))   # truthiness rules
```

Expected output:

```text
[1, 2, 3] True
[1, 2, 3] [1, 2, 3, 4] False False
hi hi!
True False True False
```

### 3. Real-world: parsing messy input safely

User input and CSV fields arrive as strings. This function converts them carefully and uses `Decimal` for money, because binary floats cannot represent most cents exactly.

```python
from decimal import Decimal, InvalidOperation


def parse_quantity(raw):
    """Convert text like ' 3 ' to int; return None if it is not a whole number."""
    try:
        return int(raw.strip())         # strip() removes surrounding whitespace
    except ValueError:
        return None


def parse_price(raw):
    """Convert text like '19.99' to an exact Decimal, or None if invalid."""
    try:
        return Decimal(raw.strip())     # build Decimal from str, never from float
    except InvalidOperation:
        return None


rows = [(" 3 ", "19.99"), ("two", "5.00"), ("2", "0.10")]
grand = Decimal("0")
for raw_qty, raw_price in rows:
    qty, price = parse_quantity(raw_qty), parse_price(raw_price)
    if qty is None or price is None:    # 'is None' is the correct check
        print(f"skip: {raw_qty!r}, {raw_price!r}")   # !r shows the repr, with quotes
        continue
    grand += qty * price                # int * Decimal -> Decimal
print("total:", grand)
print("float version:", 3 * 19.99 + 2 * 0.10)
```

Expected output:

```text
skip: 'two', '5.00'
total: 60.17
float version: 60.17
```

Here both happen to print `60.17`, but try `print(0.1 * 3)` and you get `0.30000000000000004`; `Decimal("0.1") * 3` gives exactly `0.3`.

## Pitfalls

- **Thinking `b = a` copies.** It only adds a second name. For lists and dicts use `.copy()` (shallow) or `copy.deepcopy()` for nested data.
- **Using `is` to compare values.** `x is 257` or `name is "bob"` may work in the REPL and fail in a program (CPython even emits a `SyntaxWarning` for `is` with a literal). Use `==` for values; keep `is` for `None`.
- **Expecting exact decimal floats.** `0.1 + 0.2 != 0.3`. Compare with a tolerance (`math.isclose`) and use `decimal.Decimal` (built from strings) or integer cents for money.
- **Forgetting `input()` returns a string.** `input("age? ") + 1` raises `TypeError`. Convert first: `int(input("age? "))`.
- **`bool("False")` is `True`.** Any non-empty string is truthy. To parse a flag, compare the text: `raw.strip().lower() in {"1", "true", "yes"}`.
- **Shadowing built-ins.** Writing `list = [1, 2]` or `str = "x"` hides the built-in type for the rest of that scope, and later `list(...)` fails with "object is not callable". Pick other names (`items`, `text`).
- **Expecting `int(4.9)` to round.** It truncates toward zero (4). Use `round()` (which rounds halves to even: `round(2.5)` is `2`) or `math.floor`/`math.ceil`.

> **Note:** Variables are names, not boxes. Assignment binds a name to an object and never copies. Whether sharing an object is safe depends on whether it is mutable.

## Revision questions

<details>
<summary>What three properties does every Python object have?</summary>

An identity (`id()`), a type (`type()`), and a value. Names are bound to objects; the type belongs to the object, not the name.

</details>

<details>
<summary>What is the difference between == and is?</summary>

`==` compares values (via `__eq__`), `is` compares identity (same object). Use `is` for `None` and other singletons, `==` for everything else.

</details>

<details>
<summary>Why does s += "x" not affect another name t that pointed to the same string, while lst += [1] does affect another name pointing to the same list?</summary>

Strings are immutable, so `+=` creates a new string and rebinds only `s`. Lists are mutable and `+=` extends the existing list in place, so every name bound to it sees the change.

</details>

<details>
<summary>Which values are falsy in Python?</summary>

`False`, `None`, numeric zeros (`0`, `0.0`, `0j`), and empty containers or sequences: `""`, `[]`, `()`, `{}`, `set()`, `range(0)`. Objects can also define `__bool__` or `__len__` to control this.

</details>

<details>
<summary>What would happen if you ran int("3.7")? How do you get 3 from that text?</summary>

It raises `ValueError` because `"3.7"` is not an integer literal. Use `int(float("3.7"))` to truncate, or `round(float("3.7"))` to get `4`.

</details>

<details>
<summary>Practical: write a one-liner that turns ["1", " 2", "x", "4 "] into [1, 2, 4], skipping non-numbers.</summary>

```python
[int(s) for s in ["1", " 2", "x", "4 "] if s.strip().isdigit()]
# [1, 2, 4]
```

</details>

## Related

- [[python-basics]]
- [[data-structures]]
- [[strings-and-formatting]]
- [[dataclasses-typing]]
- [[data-model-dunder]]
