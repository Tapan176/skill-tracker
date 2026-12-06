---
title: "The data model (dunder methods)"
summary: "How Python's syntax maps to special methods: __repr__ and __str__, __eq__ and __hash__, ordering, __len__, __getitem__ and __iter__, __contains__, __bool__, operator overloading with NotImplemented, __call__, context managers, and duck-typed protocols."
parent: oop
order: 10
level: intermediate
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/reference/datamodel.html
  - https://docs.python.org/3/library/functools.html#functools.total_ordering
  - https://docs.python.org/3/library/collections.abc.html
  - https://docs.python.org/3/library/typing.html#typing.Protocol
  - https://docs.python.org/3/library/stdtypes.html#context-manager-types
  - https://peps.python.org/pep-0544/
---

## TL;DR

Python's **data model** is the set of rules that turns syntax into method calls: `len(x)` calls `x.__len__()`, `a + b` calls `a.__add__(b)`, `x[i]` calls `x.__getitem__(i)`, `for` uses `__iter__`. These **special methods** are called **dunder methods** ("double underscore"). Implement them in your classes and your objects work with built-in functions, operators, loops and `with` statements just like native types. Python cares about which methods an object has, not what it inherits from: that is **duck typing**, formalised as **protocols**.

## Core idea

### Syntax is sugar for method calls

You never call dunder methods directly in normal code. You use the syntax, and Python calls the method on the object's **type**.

| You write | Python calls | Protocol / purpose |
| --- | --- | --- |
| `repr(x)`, REPL echo | `type(x).__repr__(x)` | Developer-facing representation |
| `str(x)`, `print(x)`, `f"{x}"` | `__str__` (falls back to `__repr__`) | User-facing text |
| `f"{x:spec}"` | `__format__` | Custom format specs |
| `x == y`, `x != y` | `__eq__`, `__ne__` | Equality |
| `x < y` etc. | `__lt__`, `__le__`, `__gt__`, `__ge__` | Ordering, `sorted()` |
| `hash(x)`, dict key, set member | `__hash__` | Hashability |
| `bool(x)`, `if x:` | `__bool__`, else `__len__` | Truthiness |
| `len(x)` | `__len__` | Sized |
| `x[k]`, `x[k] = v`, `del x[k]` | `__getitem__`, `__setitem__`, `__delitem__` | Container access, slicing |
| `item in x` | `__contains__` (else falls back to iterating) | Membership |
| `for i in x`, `iter(x)` | `__iter__`, then `__next__` on the iterator | Iteration |
| `x + y`, `x * y`, `x @ y` | `__add__`, `__mul__`, `__matmul__` | Arithmetic |
| `y + x` when `y` cannot | `x.__radd__(y)` | Reflected arithmetic |
| `x += y` | `__iadd__` (else `__add__` and rebind) | In-place |
| `-x`, `abs(x)` | `__neg__`, `__abs__` | Unary |
| `x(args)` | `__call__` | Callable objects |
| `with x as v:` | `__enter__`, `__exit__` | Context management |
| `x.attr` (missing) | `__getattr__` | Fallback attribute lookup |

Because Python looks the method up on the **type**, not the instance, assigning `obj.__len__ = ...` on one instance does not change `len(obj)`.

### __repr__ vs __str__

- `__repr__` should be **unambiguous** and, when practical, look like the code that recreates the object: `Money('12.50', 'EUR')`. It is used in the REPL, in containers (`print([m])` shows the reprs of items), in debuggers and logs. Always define it.
- `__str__` is **readable** output for end users: `€12.50`. If you do not define it, `str()` uses `__repr__`.

### Equality and hashing go together

By default, `==` compares identity (an object equals only itself) and `hash()` is based on identity. If you define `__eq__` to compare **values**, Python sets `__hash__` to `None`, making instances **unhashable**, because equal objects must have equal hashes and the identity-based hash would break that rule. If your objects are immutable and you want them in sets or as dict keys, define `__hash__` from the same fields `__eq__` uses, typically `hash((self.a, self.b))`.

| You define | Result |
| --- | --- |
| Nothing | Identity equality, identity hash, usable in sets |
| `__eq__` only | Value equality, **unhashable** |
| `__eq__` and `__hash__` (same fields, immutable object) | Value equality, usable in sets and as keys |

### NotImplemented: letting the other side try

Binary operator methods should return the special singleton `NotImplemented` (not raise) when they do not know how to handle the other operand. Python then tries the **reflected** method on the right operand (`__radd__`, `__eq__` on the other object, and so on), and only if both decline does it raise `TypeError` (or, for `==`, fall back to identity comparison).

```mermaid
flowchart TD
  A["a + b"] --> B["a.__add__(b)"]
  B -->|"returns a value"| R[Result]
  B -->|"returns NotImplemented"| C["b.__radd__(a)"]
  C -->|"returns a value"| R
  C -->|"returns NotImplemented"| E["TypeError: unsupported operand"]
```

This is how `2 * vector` can work: `int.__mul__` returns `NotImplemented` for an unknown type, so Python calls `vector.__rmul__(2)`.

### Ordering

Implement `__lt__` (and `__eq__`) and `sorted()`, `min()`, `max()` work. To get all six comparisons from two, decorate the class with `@functools.total_ordering`. For data classes, `@dataclass(order=True)` generates them from the fields in order (see [[dataclasses-typing]]).

### Container protocols

- `__len__` makes `len()` work and, without `__bool__`, defines truthiness (length 0 is falsy).
- `__getitem__` with integer indexes alone is enough for `for` loops and `in` to work (Python falls back to calling it with 0, 1, 2... until `IndexError`). Slices arrive as a `slice` object.
- `__iter__` is the preferred way to support iteration. Writing it as a generator (with `yield`) is the simplest implementation (see [[iterators-generators]]).
- `__contains__` gives a fast `in` check instead of scanning.

The `collections.abc` module names these groupings (`Sized`, `Iterable`, `Container`, `Sequence`, `Mapping`...). Inheriting from, say, `collections.abc.Sequence` and implementing `__getitem__` and `__len__` gives you `__contains__`, `__iter__`, `__reversed__`, `index` and `count` for free.

### Protocols and duck typing

**Duck typing**: "if it walks like a duck and quacks like a duck, treat it as a duck". Python functions like `len`, `sum` or `json.dump` do not check your class's ancestry, only whether the needed methods exist. A **protocol** is the informal (or, with `typing.Protocol`, formal) set of methods a role requires: the iterator protocol is `__iter__` + `__next__`, the context manager protocol is `__enter__` + `__exit__`. `typing.Protocol` (PEP 544) lets type checkers verify that a class provides the methods, with no inheritance needed.

```mermaid
classDiagram
  class Sized {
    <<protocol>>
    +__len__()
  }
  class Iterable {
    <<protocol>>
    +__iter__()
  }
  class Container {
    <<protocol>>
    +__contains__(item)
  }
  class Playlist {
    +__len__()
    +__iter__()
    +__contains__(item)
    +__getitem__(i)
  }
  Sized <|.. Playlist
  Iterable <|.. Playlist
  Container <|.. Playlist
```

### Callables and context managers

- `__call__` makes instances callable like functions, useful for configurable function-like objects or stateful decorators (see [[decorators]]).
- `__enter__` runs at the start of a `with` block (its return value is bound by `as`); `__exit__(exc_type, exc, tb)` always runs at the end, even on exceptions. Returning `True` from `__exit__` suppresses the exception; return `None`/`False` to let it propagate. `contextlib.contextmanager` builds the same thing from a generator.

## Explained simply

Think of Python's built-in syntax as a set of standard sockets in a wall: a `len` socket, a `+` socket, a `for` socket, a `with` socket. Built-in types already have the right plugs. When you write a class, each dunder method is a plug you can fit: add `__len__` and your object now fits the `len` socket; add `__iter__` and it fits the `for` socket.

Python does not care what brand your appliance is (its class hierarchy). It only checks whether the plug fits. That is duck typing.

`NotImplemented` is your appliance saying "this socket is the wrong shape for me, try the other one", so Python asks the other object before giving up.

## Example

### 1. A value object: repr, str, equality, hashing and ordering

```python
from functools import total_ordering

@total_ordering                               # fills in <=, >, >= from __eq__ and __lt__
class Version:
    def __init__(self, text):
        self.parts = tuple(int(p) for p in text.split("."))

    def __repr__(self):                       # for developers: looks like constructor code
        return f"Version({'.'.join(map(str, self.parts))!r})"

    def __str__(self):                        # for users
        return "v" + ".".join(map(str, self.parts))

    def __eq__(self, other):
        if not isinstance(other, Version):
            return NotImplemented             # let Python try the other side
        return self.parts == other.parts

    def __lt__(self, other):
        if not isinstance(other, Version):
            return NotImplemented
        return self.parts < other.parts       # tuples compare element by element

    def __hash__(self):                       # same fields as __eq__, so equal -> same hash
        return hash(self.parts)

vs = [Version("3.13.1"), Version("3.9.0"), Version("3.14.0"), Version("3.13.1")]
print(sorted(vs))
print(max(vs), Version("3.9") < Version("3.10"), Version("3.12") >= Version("3.12"))
print(len(set(vs)), Version("1.0") == "1.0")
```

Expected output:

```text
[Version('3.9.0'), Version('3.13.1'), Version('3.13.1'), Version('3.14.0')]
v3.14.0 True True
3 False
```

Note `Version("3.9") < Version("3.10")` is `True`, whereas the strings `"3.9" < "3.10"` would be `False`.

### 2. Operator overloading with reflected operators

```python
import math

class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"

    def __add__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x + other.x, self.y + other.y)

    def __mul__(self, k):                      # vector * number
        if not isinstance(k, (int, float)):
            return NotImplemented
        return Vector(self.x * k, self.y * k)

    __rmul__ = __mul__                          # number * vector uses the same logic

    def __abs__(self):
        return math.hypot(self.x, self.y)

    def __bool__(self):                         # zero vector is falsy
        return bool(self.x or self.y)

    def __eq__(self, other):
        return isinstance(other, Vector) and (self.x, self.y) == (other.x, other.y)

v = Vector(3, 4)
print(v + Vector(1, 1), v * 2, 2 * v, abs(v))
print(bool(Vector(0, 0)), v == Vector(3, 4))
try:
    v + 5
except TypeError as e:
    print("TypeError:", e)
```

Expected output:

```text
Vector(4, 5) Vector(6, 8) Vector(6, 8) 5.0
False True
TypeError: unsupported operand type(s) for +: 'Vector' and 'int'
```

### 3. Real-world: a container that behaves like a built-in, plus a context manager

```python
import time

class Playlist:
    def __init__(self, name, songs=()):
        self.name = name
        self._songs = list(songs)

    def __repr__(self):
        return f"Playlist({self.name!r}, {len(self)} songs)"

    def __len__(self):
        return len(self._songs)

    def __getitem__(self, index):              # supports p[0], p[-1] and slices
        result = self._songs[index]
        if isinstance(index, slice):
            return Playlist(f"{self.name} (part)", result)
        return result

    def __iter__(self):                        # generator-based iterator
        yield from self._songs

    def __contains__(self, title):             # case-insensitive membership
        return title.casefold() in (s.casefold() for s in self._songs)

    def __add__(self, other):
        if not isinstance(other, Playlist):
            return NotImplemented
        return Playlist(f"{self.name} + {other.name}", self._songs + other._songs)

    def __call__(self, n=1):                   # calling the playlist "plays" n songs
        return [f"playing {s}" for s in self._songs[:n]]


class Timer:
    """Context manager that reports how long the block took."""
    def __enter__(self):
        self.start = time.perf_counter()
        return self                            # bound by 'as'
    def __exit__(self, exc_type, exc, tb):
        self.elapsed = time.perf_counter() - self.start
        print(f"block finished, error={exc_type.__name__ if exc_type else None}")
        return False                           # do not swallow exceptions


road = Playlist("Road trip", ["Highway Star", "Born to Run", "Roadrunner"])
chill = Playlist("Chill", ["Weightless"])

with Timer() as t:
    print(road, len(road), road[0], road[-1])
    print(road[1:], list(road[1:]))
    print("born to run" in road, [s.upper() for s in road][:1])
    mix = road + chill
    print(mix, bool(Playlist("empty")))        # no __bool__, so __len__ == 0 means False
    print(mix(2))
print(t.elapsed < 1)
```

Expected output:

```text
Playlist('Road trip', 3 songs) 3 Highway Star Roadrunner
Playlist('Road trip (part)', 2 songs) ['Born to Run', 'Roadrunner']
True ['HIGHWAY STAR']
Playlist('Road trip + Chill', 4 songs) False
['playing Highway Star', 'playing Born to Run']
block finished, error=None
True
```

## Pitfalls

- **Defining `__eq__` and losing hashability.** Instances suddenly raise `TypeError: unhashable type` in sets and dict keys. Add a `__hash__` based on the same immutable fields, or leave it unhashable deliberately if the object is mutable.
- **Hashing mutable state.** If the fields used in `__hash__` change after the object is in a set or dict, it is filed under the wrong hash and becomes unfindable. Only hash objects you treat as immutable.
- **Raising `TypeError` instead of returning `NotImplemented`.** Raising blocks Python from trying the reflected method on the other operand. Return `NotImplemented` for unsupported types. (And do not confuse it with `NotImplementedError`, the exception for unfinished abstract methods.)
- **Skipping `__repr__`.** Debug output and logs show `<__main__.Thing object at 0x7f...>`. A good repr is the cheapest debugging aid there is.
- **Calling dunders directly.** Write `len(x)`, not `x.__len__()`. The built-ins add checks (for example `len` requires a non-negative int) and handle fallbacks.
- **Returning the wrong type.** `__len__` must return a non-negative `int`, `__bool__` must return a `bool`, `__repr__`/`__str__` must return a `str`, or Python raises `TypeError`.
- **Swallowing exceptions in `__exit__`.** Returning a truthy value hides every error raised in the `with` block. Return `False` (or nothing) unless suppression is the point.
- **Writing everything by hand.** For simple data holders, `@dataclass` generates `__init__`, `__repr__`, `__eq__` (and ordering/hash with options), and inheriting from `collections.abc` classes fills in container methods.

> **Note:** Operators and built-ins look up dunder methods on the object's type. Implement the protocol (the right set of methods), return `NotImplemented` for operands you do not handle, and keep `__eq__` and `__hash__` consistent.

## Revision questions

<details>
<summary>What is the difference between __repr__ and __str__, and which one should you always define?</summary>

`__repr__` is an unambiguous developer representation (ideally valid constructor code) used in the REPL, containers and logs; `__str__` is friendly user-facing text for `print` and `str()`. Always define `__repr__`; `str()` falls back to it.

</details>

<details>
<summary>Why does defining __eq__ make instances unhashable?</summary>

Objects that compare equal must have equal hashes. The default hash is identity-based, which would break that rule once equality is value-based, so Python sets `__hash__` to `None` unless you define a matching `__hash__` yourself.

</details>

<details>
<summary>What does returning NotImplemented from __add__ cause Python to do?</summary>

It tells Python this operand cannot handle the operation, so Python tries the reflected method on the right operand (`other.__radd__(self)`). If that also returns `NotImplemented`, Python raises `TypeError`.

</details>

<details>
<summary>Which methods make an object work in a for loop, and what is the minimal option?</summary>

Preferably `__iter__` returning an iterator (often written as a generator). Minimally, `__getitem__` accepting 0, 1, 2... and raising `IndexError` at the end also works through the legacy sequence protocol.

</details>

<details>
<summary>What would happen if __exit__ returned True while an exception was raised inside the with block?</summary>

The exception would be suppressed: execution continues after the `with` statement as if nothing went wrong. That is useful only for deliberate cases like `contextlib.suppress`; otherwise it hides bugs.

</details>

<details>
<summary>Practical: add __len__ and __contains__ to a Deck class that stores cards in self.cards.</summary>

```python
class Deck:
    def __init__(self, cards):
        self.cards = list(cards)

    def __len__(self):
        return len(self.cards)

    def __contains__(self, card):
        return card in self.cards

d = Deck(["AS", "KH"])
print(len(d), "KH" in d, bool(Deck([])))   # 2 True False
```

</details>

## Related

- [[oop]]
- [[iterators-generators]]
- [[dataclasses-typing]]
- [[decorators]]
- [[variables-and-types]]
- [[errors-exceptions]]
