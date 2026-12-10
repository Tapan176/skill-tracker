---
title: "Dataclasses and type hints"
summary: "Write small data-holding classes with @dataclass, describe your code's types with hints (generics, Protocols, TypedDict, Literal), and let mypy catch bugs before you run anything."
parent: oop
order: 20
level: intermediate
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/dataclasses.html
  - https://docs.python.org/3/library/typing.html
  - https://typing.python.org/en/latest/
  - https://peps.python.org/pep-0695/
  - https://peps.python.org/pep-0544/
  - https://peps.python.org/pep-0649/
  - https://mypy.readthedocs.io/en/stable/
---

## TL;DR

`@dataclass` writes the boring parts of a class for you (`__init__`, `__repr__`, `__eq__`, optionally ordering, hashing and immutability) from a list of annotated fields. **Type hints** are labels such as `x: int` or `def f() -> str` that describe what values a variable or function expects. Python itself ignores them at runtime; a separate **type checker** such as mypy or pyright reads them and reports mistakes before you run the code. Together they make data-heavy code shorter, self-documenting and safer to refactor.

## Explained simply

### The problem, before any jargon

Much of a real program is about passing small bundles of data around: a point with `x` and `y`, an order with an id, a price and a list of items, a config with a host and a port. In plain Python each bundle needs the same chores written by hand: a constructor that copies every argument onto the object, a way to print it readably, and a way to check whether two of them hold the same data. Add a field and you must remember to update all three places.

A second, separate problem: Python does not check what kind of value you pass around. If a function expects a number and you hand it the text `"3"`, nothing complains until that exact line runs, perhaps in production at 3 a.m. Large codebases need a way to say "this is a number, this is a list of strings" and have a tool catch mismatches before the code runs.

**Dataclasses** solve the first problem. **Type hints** plus a **type checker** solve the second. They are usually used together because dataclass fields are written with type hints.

### The picture to keep in your head

Think of a form template and a building inspector.

- A **dataclass** is a form template. You list the boxes once (`name: str`, `price: float`, `currency: str = "EUR"`) and Python builds the form machinery for you. Each listed box is a **field**. A box with a pre-filled value has a **default**.
- The machinery it builds is a set of special methods (Python calls them **dunder methods** because their names have double underscores): `__init__` (fill in a new form), `__repr__` (print the form readably) and `__eq__` (are these two forms identical?).
- A **frozen** dataclass is a form filled in pen: once created it cannot be changed, and to "change" it you make an edited copy.
- A **type hint** (or **annotation**) is a label on a box or a pipe: `count: int`, `def greet(name: str) -> str`. The label says what should go there. Python stores the label but never enforces it: a pipe labelled "water" still lets oil through.
- The **type checker** (mypy or pyright) is an inspector who reads the building plans without turning on any taps and says "line 36 connects a water pipe to the oil tank". Because it reads the code rather than running it, this is called **static** checking.
- A **Protocol** is a job advert that says "must be able to drive" rather than "must have graduated from Driving School X". Any class with the required attributes qualifies, without inheriting from anything.

### Step by step: what one decorator writes for you

Start with this:

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: float
    y: float = 0.0
```

1. Python creates the class normally. It has two annotated class attributes, `x` and `y`, with `y` defaulting to `0.0`.
2. `@dataclass` reads those annotations top to bottom and treats each as a field, in that order.
3. It generates `__init__(self, x, y=0.0)` that sets `self.x = x` and `self.y = y`. Because the order is the signature order, a field without a default cannot come after one with a default (same rule as `def f(a=1, b)` being illegal).
4. It generates `__repr__`, so `print(Point(3, 4))` shows `Point(x=3, y=4)` instead of `<Point object at 0x...>`.
5. It generates `__eq__`, which compares fields in order, so `Point(3, 4) == Point(3, 4)` is `True`. Without it, two separate objects are never equal.

Written by hand, those steps would be about 12 lines; with the decorator they are 4, and adding a field updates everything automatically.

Now notice what did not happen. `Point(3, 4)` passed integers where the hints say `float`, and Python printed `Point(x=3, y=4)` without complaint. Hints are not checked at runtime. To see them used, save this as `shop.py`:

```python
def total(prices: list[float]) -> float:
    return sum(prices)

total([1.5, 2.0])
total([1.5, "2.0"])
```

6. Run `mypy shop.py` (after `python -m pip install mypy`). Without running anything, mypy reports that the list item `"2.0"` is a `str` where a `float` is expected, and points at the last line.
7. Run `python shop.py`. The first call works. The second crashes with a `TypeError` only when `sum` hits the string.

The checker found the bug one step earlier and without needing the bad line to execute.

### A few rules that trip people up

- **Mutable defaults are refused.** `tags: list[str] = []` raises `ValueError`, because one shared list would be reused by every object. Use `field(default_factory=list)`, which builds a fresh list per object.
- **`__post_init__`** is a method you may add; the generated `__init__` calls it right after filling the fields. It is where you validate real input (a port between 1 and 65535, say), since hints will not.
- **Frozen is shallow.** A frozen dataclass blocks `obj.items = ...` but not `obj.items.append(...)` if `items` is a list. Use tuples inside frozen objects.
- **A plain dataclass is not hashable** (it cannot be a dict key or set member). `frozen=True` makes it hashable.

### The hints you will see most

- Basic types: `int`, `str`, `float`, `bool`.
- Containers with element types: `list[int]`, `dict[str, float]`, `tuple[int, ...]`.
- Either-or: `int | None` (a **union**: an int, or nothing).
- Exact values only: `Literal["dev", "prod"]`.
- Dicts with known keys, typical for JSON: `TypedDict`.
- **Generics**: `def first[T](items: list[T]) -> T | None` (Python 3.12+ syntax) means "you get back whatever type the list holds"; `T` is a placeholder the checker fills in at each call.
- One surprise: a function that takes `list[Priced]` will not accept a `list[Book]`, even if every `Book` has a price, because the function might add a non-book to your list. If you only read the items, type the parameter as `Sequence[Priced]` and it works.

### How you will use this

- Internal data objects (domain models, results, configs): `@dataclass`, often `frozen=True`.
- JSON-shaped dicts you receive: describe them with `TypedDict`, then convert to a dataclass.
- Untrusted input at an API boundary: validate in `__post_init__`, or use Pydantic, which checks at runtime.
- Functions that work with "anything that has X": a `Protocol` instead of a shared base class.
- Every project: run mypy or pyright in your editor and in CI; without a checker, hints are only comments.

## Core idea

### The problem dataclasses solve

A class that mainly holds data needs the same boilerplate every time: an `__init__` that copies arguments onto `self`, a `__repr__` so it prints nicely, and an `__eq__` so two objects with the same data compare equal. Writing these by hand is repetitive and easy to get out of sync when you add a field.

A **dataclass** is a normal class decorated with `@dataclass` (from the standard library module `dataclasses`, available since Python 3.7). The decorator looks at the class's **annotated class attributes** (lines like `x: float`), treats each one as a **field**, and generates the methods for you. The result is still an ordinary class: you can add methods, properties and inheritance.

| You write | `@dataclass` generates |
| --- | --- |
| `x: float` | a required `__init__` parameter `x` |
| `y: float = 0.0` | an optional parameter with default `0.0` |
| nothing | `__repr__` like `Point(x=3, y=4)` |
| nothing | `__eq__` comparing fields in order |
| `order=True` | `<`, `<=`, `>`, `>=` comparing fields as a tuple |
| `frozen=True` | assignment after creation raises `FrozenInstanceError`, plus `__hash__` |
| `slots=True` (3.10+) | `__slots__`, so instances use less memory and reject unknown attributes |
| `kw_only=True` (3.10+) | every field must be passed by keyword |

### Fields, defaults and `field()`

Fields are ordered top to bottom, and that order becomes the `__init__` signature. A field without a default cannot come after one with a default, for the same reason a normal function can't have `def f(a=1, b)`.

A **mutable default** (a list, dict or set) is refused: `tags: list = []` raises `ValueError` at class creation, because one shared list would be reused by every instance. Use `field(default_factory=list)` instead; the factory is called once per new object.

`field()` also lets you tune a single field: `compare=False` excludes it from `__eq__` and ordering, `repr=False` hides it from printing (useful for passwords), and `init=False` removes it from `__init__` so you can compute it later.

**`__post_init__`** is a method you may define; the generated `__init__` calls it right after setting the fields. It is the natural place for validation or derived values.

Helpers in the module: `asdict(obj)` converts to a dict (recursively), `astuple(obj)` to a tuple, `replace(obj, **changes)` returns a copy with some fields changed (ideal with frozen dataclasses), and `fields(obj)` lists field metadata.

### What type hints are (and are not)

A **type hint** (or **annotation**) is extra syntax attached to a name: `count: int = 0`, `def greet(name: str) -> str:`. The interpreter stores annotations (you can read them with `typing.get_type_hints` or `annotationlib` in 3.14+) but does **not** check them. `count: int = "oops"` runs without complaint.

The checking is done by a **static type checker**: a separate program that reads your source code without running it. The main ones are **mypy** (the original, run with `mypy yourfile.py`), **pyright** (used inside VS Code's Pylance) and newer Rust-based checkers. They follow the shared typing specification at typing.python.org.

The hints themselves are the shared language:

| Hint | Meaning | Since |
| --- | --- | --- |
| `int`, `str`, `float`, `bool`, `bytes` | built-in types | always |
| `list[int]`, `dict[str, float]`, `tuple[int, ...]` | containers with element types | 3.9 |
| `int \| None` | either an int or None (a **union**) | 3.10 |
| `Literal["dev", "prod"]` | only these exact values | 3.8 |
| `Callable[[int], str]` | a function taking int, returning str | 3.5 |
| `Any` | opt out of checking for this value | 3.5 |
| `TypedDict` | a dict with known string keys and value types | 3.8 |
| `Protocol` | "anything with these methods/attributes" | 3.8 |
| `class Box[T]:`, `def f[T](x: T) -> T` | generics with the new syntax | 3.12 |
| `type Pair = tuple[int, int]` | a type alias statement | 3.12 |

Older code imports `List`, `Dict`, `Optional`, `Union` from `typing`. They still work, but the lowercase built-ins and `X | None` are the modern spelling.

### Generics

A **generic** is a function or class that works with many types while keeping the relationship between them. `def first[T](items: list[T]) -> T | None` says "whatever type the list holds, you get that type back". `T` is a **type variable**: a placeholder the checker fills in at each call. The bracket syntax arrived in Python 3.12 (PEP 695); before that you wrote `T = TypeVar("T")` at module level.

### Protocols: duck typing for the checker

Python has always used **duck typing**: if an object has a `.price`, you can use its price, whatever its class. A **Protocol** (PEP 544) lets a type checker understand that. You declare a class inheriting from `Protocol` listing the required members; any class with matching members is accepted, with no inheritance needed. This is called **structural typing**, in contrast to **nominal typing** (accepted only if it inherits from a named base class).

### Variance in one paragraph

`list[Book]` is **not** accepted where `list[Priced]` is expected, even if every `Book` is `Priced`. The reason: the function could append a `Coffee` to your list of books. Mutable containers are **invariant**. Read-only views such as `Sequence[Priced]` and `Iterable[Priced]` are **covariant** and accept `list[Book]`. Rule of thumb: accept the most general read-only type (`Sequence`, `Mapping`, `Iterable`) in parameters, return concrete types.

### Annotations at runtime in 3.14

Since Python 3.14 (PEP 649 and PEP 749), annotations are evaluated **lazily**: only when something asks for them. That means a class can refer to itself or to a class defined later without quotes, and `from __future__ import annotations` is no longer needed for that purpose. On 3.13 and earlier you still write `-> "AppConfig"` as a string or use the `__future__` import.

```mermaid
flowchart LR
  A["Source with hints"] --> B["Type checker: mypy / pyright"]
  B -->|errors found| C["Fix before running"]
  B -->|clean| D["python app.py"]
  A --> D
  D --> E["Hints ignored at runtime"]
```

### Dataclass, NamedTuple, TypedDict or Pydantic?

| Tool | Mutable? | Runtime validation | Best for |
| --- | --- | --- | --- |
| `@dataclass` | yes, or `frozen=True` | none (add `__post_init__`) | internal domain objects |
| `typing.NamedTuple` | no | none | small immutable records that should also behave as tuples |
| `TypedDict` | it is a plain dict | none | describing JSON or dict-shaped data |
| Pydantic `BaseModel` (third party) | yes | yes, parses and coerces | untrusted input at API boundaries |

```mermaid
classDiagram
  class Priced {
    <<Protocol>>
    price float
  }
  class Book {
    title str
    price float
  }
  class Coffee {
    size str
    price float
  }
  Priced <.. Book : matches structurally
  Priced <.. Coffee : matches structurally
```

## Example

### 1. A first dataclass, frozen and ordered variants

```python
from dataclasses import dataclass, field

@dataclass
class Point:
    x: float
    y: float = 0.0           # optional field with a default

p = Point(3, 4)
print(p)                     # generated __repr__
print(p == Point(3, 4))      # generated __eq__ compares fields
print(Point(1))

@dataclass(frozen=True, slots=True)
class Money:
    amount: int
    currency: str = "EUR"

m = Money(500)
try:
    m.amount = 10            # frozen: assignment is refused
except Exception as e:
    print(type(e).__name__)
print({m: "ok"}[Money(500, "EUR")])   # frozen + eq => hashable, usable as dict key

@dataclass(order=True)
class Task:
    priority: int
    name: str = field(compare=False)              # not used when sorting
    tags: list[str] = field(default_factory=list, compare=False)  # new list per Task

    def __post_init__(self):
        if self.priority < 0:
            raise ValueError("priority must be >= 0")

tasks = sorted([Task(3, "write"), Task(1, "plan"), Task(2, "test")])
print([t.name for t in tasks])
tasks[0].tags.append("urgent")
print(tasks[0], tasks[1].tags)       # other tasks have their own empty list
try:
    Task(-1, "bad")
except ValueError as e:
    print("ValueError:", e)
```

```text
Point(x=3, y=4)
True
Point(x=1, y=0.0)
FrozenInstanceError
ok
['plan', 'test', 'write']
Task(priority=1, name='plan', tags=['urgent']) []
ValueError: priority must be >= 0
```

Note `Point(x=3, y=4)`: the hint said `float` but we passed ints, and nothing complained. Hints are not runtime checks.

### 2. Protocols, generics and running mypy

Save as `inventory.py`:

```python
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol


class Priced(Protocol):
    """Anything with a float .price attribute counts as Priced."""
    @property
    def price(self) -> float: ...


@dataclass(frozen=True)
class Book:
    title: str
    price: float


@dataclass(frozen=True)
class Coffee:
    size: str
    price: float


def total(items: Sequence[Priced]) -> float:      # Sequence: read-only, so covariant
    return sum(item.price for item in items)


def first[T](items: list[T]) -> T | None:          # PEP 695 generic syntax, Python 3.12+
    return items[0] if items else None


books: list[Book] = [Book("Fluent Python", 59.0)]
print(total(books))                                # list[Book] is fine for Sequence[Priced]
print(total([Book("SICP", 45.0), Coffee("large", 3.5)]))
print(first(["a", "b"]))                           # checker infers str | None
print(first([]))

total([Book("x", 1.0), "not priced"])              # bug: a str has no .price
```

```bash
python -m pip install mypy      # once, inside your virtual environment
mypy inventory.py
python inventory.py
```

```text
inventory.py:38: error: List item 1 has incompatible type "str"; expected "Priced"  [list-item]
Found 1 error in 1 file (checked 1 source file)
```

```text
59.0
48.5
a
None
Traceback (most recent call last):
  ...
AttributeError: 'str' object has no attribute 'price'
```

mypy found the bug without running anything; Python only found it when the line executed. Neither `Book` nor `Coffee` inherits from `Priced`: they match it structurally.

### 3. Real world: a validated, immutable app config

JSON from a file or environment is untyped. Here a `TypedDict` describes the raw shape, a frozen keyword-only dataclass is the clean object the rest of the app uses, and `__post_init__` does the runtime validation that hints cannot do.

```python
import json
from dataclasses import dataclass, field, asdict, replace
from typing import Literal, TypedDict, NotRequired

Mode = Literal["dev", "prod"]          # only these two strings are allowed


class RawConfig(TypedDict):            # shape of the JSON we expect
    host: str
    port: int
    mode: NotRequired[Mode]            # key may be missing


@dataclass(frozen=True, kw_only=True)  # every field must be passed by name
class AppConfig:
    host: str
    port: int
    mode: Mode = "dev"
    allowed_origins: tuple[str, ...] = field(default_factory=tuple)

    def __post_init__(self) -> None:
        # hints are not checked at runtime, so validate real input ourselves
        if not 1 <= self.port <= 65535:
            raise ValueError(f"port out of range: {self.port}")
        if self.mode not in ("dev", "prod"):
            raise ValueError(f"unknown mode: {self.mode!r}")

    @classmethod
    def from_raw(cls, raw: RawConfig) -> "AppConfig":   # quotes needed before 3.14
        return cls(host=raw["host"], port=raw["port"], mode=raw.get("mode", "dev"))


raw: RawConfig = json.loads('{"host": "0.0.0.0", "port": 8000}')
cfg = AppConfig.from_raw(raw)
print(cfg)

prod = replace(cfg, mode="prod", port=443)   # copy with changes; cfg is unchanged
print(asdict(prod))

for bad in ('{"host": "x", "port": 70000}', '{"host": "x", "port": 80, "mode": "staging"}'):
    try:
        AppConfig.from_raw(json.loads(bad))
    except ValueError as e:
        print("rejected:", e)
```

```text
AppConfig(host='0.0.0.0', port=8000, mode='dev', allowed_origins=())
{'host': '0.0.0.0', 'port': 443, 'mode': 'prod', 'allowed_origins': ()}
rejected: port out of range: 70000
rejected: unknown mode: 'staging'
```

mypy reports no issues for this file. If you wrote `replace(cfg, mode="test")` it would flag the invalid literal. The second bad config shows why runtime validation still matters: `json.loads` returns `Any`, so the checker cannot see what is inside the file.

## Pitfalls

- **Expecting hints to be enforced.** `def f(x: int)` happily accepts a string at runtime. Run mypy or pyright in your editor and in CI, and validate untrusted input explicitly (in `__post_init__` or with Pydantic).
- **Mutable defaults.** `tags: list[str] = []` raises `ValueError` in a dataclass. Use `field(default_factory=list)`. In plain functions the same mistake silently shares one list between calls.
- **Field order errors.** `TypeError: non-default argument 'y' follows default argument 'x'` means a required field comes after an optional one. Reorder, or use `kw_only=True` (or the `KW_ONLY` sentinel) so order no longer matters.
- **Frozen is shallow.** `frozen=True` stops `obj.items = ...` but not `obj.items.append(...)` if `items` is a list. Use tuples or `frozenset` inside frozen dataclasses.
- **Invariance surprises.** Passing `list[Book]` to a parameter typed `list[Priced]` is an error. Type parameters as `Sequence[...]`, `Iterable[...]` or `Mapping[...]` when you only read them.
- **Overusing `Any` and `# type: ignore`.** Each one switches the checker off at that spot, and errors spread silently from there. Prefer narrowing with `isinstance`, or a precise `TypedDict`/`Literal`.
- **Unhashable by surprise.** A plain `@dataclass` with `eq=True` (the default) sets `__hash__` to `None`, so instances cannot go in sets or be dict keys. Make it `frozen=True` if you need hashing.
- **Inheritance and defaults.** If a base dataclass has a field with a default, every field in the subclass must also have a default (or be keyword-only).

> **Note:** Type hints are documentation that a tool can verify. They never change what Python does at runtime, so the value comes only from actually running a type checker, ideally on every save and in CI.

## Revision questions

<details>
<summary>Which methods does a plain @dataclass generate, and which options add more?</summary>

By default `__init__`, `__repr__` and `__eq__`. `order=True` adds the comparison operators, `frozen=True` blocks assignment and (with `eq`) adds `__hash__`, `slots=True` adds `__slots__`, and `kw_only=True` makes every `__init__` parameter keyword-only.

</details>

<details>
<summary>Why does Python refuse `tags: list = []` in a dataclass, and what is the fix?</summary>

A default is evaluated once at class definition, so every instance would share the same list object and changes on one would leak into others. Use `tags: list[str] = field(default_factory=list)`, which calls `list()` for each new instance.

</details>

<details>
<summary>What happens if you call `def area(r: float) -> float` with the string "3"?</summary>

Python runs the function anyway, because hints are not enforced at runtime; you get whatever error the body produces (for example a `TypeError` when multiplying strings by floats). A type checker would flag the call before you ran it.

</details>

<details>
<summary>Why is `list[Book]` rejected where `list[Priced]` is expected, but accepted for `Sequence[Priced]`?</summary>

`list` is mutable, so the function could insert a non-Book `Priced` item into your list of books; mutable containers are therefore invariant. `Sequence` is read-only, so it is covariant: a sequence of books is safely a sequence of priced things.

</details>

<details>
<summary>What is the difference between a Protocol and an abstract base class?</summary>

An abstract base class uses nominal typing: a class must inherit from it to count. A Protocol uses structural typing: any class with the right methods and attributes matches, with no inheritance, which suits third-party classes you cannot modify.

</details>

<details>
<summary>Practical: write a frozen dataclass `Temperature` with a `celsius: float` field that rejects values below -273.15, and a method returning Fahrenheit.</summary>

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Temperature:
    celsius: float

    def __post_init__(self) -> None:
        if self.celsius < -273.15:
            raise ValueError("below absolute zero")

    def fahrenheit(self) -> float:
        return self.celsius * 9 / 5 + 32

print(Temperature(100).fahrenheit())   # 212.0
```

</details>

## Related

- [[oop]]
- [[data-model-dunder]]
- [[variables-and-types]]
- [[testing-pytest]]
- [[web-frameworks]]
- [[nodejs/typescript-node]]
