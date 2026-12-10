---
title: "Object-oriented Python"
summary: "Classes and instances, __init__ and self, instance vs class attributes, methods (instance, class, static), inheritance and super(), the MRO, composition over inheritance, properties, and abstract base classes."
parent: null
order: 30
level: intermediate
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/classes.html
  - https://docs.python.org/3/library/functions.html#property
  - https://docs.python.org/3/library/functions.html#super
  - https://docs.python.org/3/howto/mro.html
  - https://docs.python.org/3/library/abc.html
  - https://docs.python.org/3/howto/descriptor.html
---

## TL;DR

A **class** is a blueprint that bundles data (**attributes**) with behaviour (**methods**); an **instance** is one object built from that blueprint. `__init__` sets up each new instance, and `self` is the instance a method is working on. **Inheritance** lets a class reuse and specialise another class (an "is-a" relationship), while **composition** builds a class out of other objects ("has-a"), and is usually the more flexible choice. **Properties** let you add validation or computed values behind plain attribute syntax.

## Explained simply

### The problem, before any jargon

Imagine a small banking script. Each account is a dictionary, `{"owner": "ada", "balance": 250}`, and there are ten loose functions that take that dictionary and change it: `deposit(acct, amount)`, `withdraw(acct, amount)`, and so on. It works until someone writes `acct["balance"] = -500` directly, skipping the check in `withdraw`, or a typo creates `acct["balnce"]`. Nothing ties the data to the rules that keep it valid. When you later add savings accounts with interest, you copy half the functions and change a few lines, and now the same bug must be fixed in two places.

**Object-oriented programming (OOP)** is a way to bundle the data and the rules together into one thing, an **object**, and to build new kinds of objects from existing ones without copying code. Python lets you use it when it helps; plain functions and modules are still perfectly normal Python.

### The picture to keep in your head

Picture a bakery with cookie cutters.

- The cutter is a **class**: a blueprint that says what every object of this kind has and can do.
- Each cookie is an **instance**: one object made from the class. `rex = Dog("Rex", 3)` cuts one cookie.
- The icing on one cookie is its **instance attributes**: data belonging to that object only, such as `rex.name`. They are usually set in `__init__`, the setup function Python runs for each new instance.
- Paint on the cutter itself shows on every cookie. That is a **class attribute**, shared by all instances, such as `Dog.species`. A cookie can get its own icing over the paint: assigning `rex.species = "wolf"` creates an instance attribute that **shadows** (hides) the class one for `rex` only.
- What the cookie can do are its **methods**: functions defined inside the class.
- Inside a method, `self` means "this particular cookie". When you write `rex.bark()`, Python quietly calls `Dog.bark(rex)`, so `self` is `rex`.
- A new cutter based on an old one, "Grandma's star, but with a lemon edge", is **inheritance**. The new class is a **subclass** (child) of a **base class** (parent). It gets every parent method and can **override** (replace) some. Calling `super().__init__(...)` means "first do what the parent's setup does".
- A car does not come from an engine cutter; it *contains* an engine. Holding other objects as attributes and handing work to them is **composition**. You can swap the engine without redesigning the car.
- A receptionist in front of a door is a **property**: from outside you seem to just walk in (`t.celsius = 30`), but the receptionist checks your badge (validation) first.

Where the analogy breaks: a cookie never changes once baked. Python objects change all the time, and class attributes can even be changed after instances exist.

### Step by step: building two books

```python
class Book:
    count = 0
    def __init__(self, title, year):
        self.title = title
        self.year = year
        Book.count += 1
    def age(self, today_year=2026):
        return today_year - self.year

b1 = Book("Fluent Python", 2022)
b2 = Book("SICP", 1985)
print(b1.age(), b2.count, b1.__dict__)
```

1. Python runs the `class` block. It creates the class `Book` with one class attribute, `count = 0`, and two functions.
2. `Book("Fluent Python", 2022)` creates a new empty object, then calls `__init__(new_object, "Fluent Python", 2022)`. Inside, `self` is that new object.
3. `self.title = ...` and `self.year = ...` store two instance attributes on that object. `Book.count += 1` changes the class attribute: 0 becomes 1. The object is named `b1`.
4. The same happens for `b2`. `Book.count` becomes 2.
5. `b1.age()` becomes `Book.age(b1)`, so `self.year` is 2022, and it returns 2026 − 2022 = 4.
6. `b2.count`: Python looks on `b2` first and finds no `count`, then looks on the class and finds 2.
7. `b1.__dict__` shows only what is stored on the instance itself: `{'title': 'Fluent Python', 'year': 2022}`. `count` is not there because it lives on the class.

Output: `4 2 {'title': 'Fluent Python', 'year': 2022}`.

| After | `Book.count` | `b1` stores | `b2` stores |
| --- | --- | --- | --- |
| step 1 | 0 | (does not exist) | (does not exist) |
| step 3 | 1 | title, year | (does not exist) |
| step 4 | 2 | title, year | title, year |

The rule from steps 6 and 7 is the core of Python objects: **read** an attribute by checking the instance, then its class, then the parent classes. **Assigning** through `self.x = ...` always writes to the instance.

### The three kinds of methods

- An **instance method** (no decorator) receives the object as `self`. Most methods are this kind.
- A **class method** (`@classmethod`) receives the class as `cls`. It is mostly used for alternative constructors such as `Book.from_string("SICP, 1985")`; using `cls(...)` instead of `Book(...)` makes it build the right type for subclasses too.
- A **static method** (`@staticmethod`) receives neither. It is a helper that lives in the class for tidiness.

### Inheritance, the MRO, and when to compose instead

A class can have more than one parent. Python then needs a fixed order in which to search classes for a method: the **method resolution order (MRO)**. You can print it: for `Square(Rectangle)` where `Rectangle(Shape)`, it is `Square, Rectangle, Shape, object`. `super()` means "the next class in that list", not simply "my parent".

Use inheritance when the child truly *is* a kind of the parent and could be used anywhere the parent is expected (a savings account is an account). Otherwise prefer composition. An `Account` that holds a `notifier` object can send email in production and record messages in a list during tests, just by being handed a different notifier. Deep inheritance trees are fragile: a change in a base class ripples into every child.

### Privacy by convention, and properties

Python has no enforced `private`. A leading underscore (`_balance`) means "internal, please do not touch from outside". Start with plain public attributes; if you later need a check, turn the attribute into a property. Callers keep writing `acct.balance = 50`, but now a setter runs and can raise an error for a negative value. That is why Python code rarely has `get_balance()` and `set_balance()` methods.

An **abstract base class** (inherit from `abc.ABC`, mark methods with `@abstractmethod`) is a cutter that cannot cut: Python refuses to create instances of it, or of any subclass that has not filled in every abstract method. It is how you define "every notifier must have a `send` method".

### When you will use this

- Data plus rules that must stay valid together (an account balance that may not go negative): a class with methods and properties.
- Several variants of the same thing that share most behaviour (shapes with an `area`): inheritance, and the same method call working on each type (**polymorphism**).
- A part you might swap, fake in tests, or configure (a database client, a notifier): composition.
- A list or dict as a class attribute: almost always a bug, because every instance shares the same one. Create it in `__init__`.
- Forgetting `super().__init__(...)` in a subclass: the parent's attributes never get set, and you get an `AttributeError` later.

## Core idea

### Why objects at all

**Object-oriented programming (OOP)** organises code around objects that hold their own state and the operations on it. Instead of passing a dict representing an account into ten loose functions, you create an `Account` class whose methods (`deposit`, `withdraw`) keep the balance valid. This is **encapsulation**: keeping data and the rules that protect it together.

Python is not purely OOP: plain functions and modules are perfectly idiomatic. Reach for a class when you have state plus behaviour that belong together, or several variants of the same kind of thing.

### Classes, instances and self

```python
class Dog:
    species = "Canis familiaris"        # class attribute: shared by all dogs

    def __init__(self, name, age):      # initialiser: runs for each new instance
        self.name = name                # instance attributes: per dog
        self.age = age

    def bark(self):                     # instance method
        return f"{self.name} says woof"

rex = Dog("Rex", 3)                     # create an instance
rex.bark()                              # same as Dog.bark(rex)
```

- `Dog("Rex", 3)` creates a new empty object, then calls `__init__(new_object, "Rex", 3)`. (Strictly, `__new__` creates the object and `__init__` initialises it; you rarely override `__new__`.)
- `self` is not a keyword, just the conventional name for the first parameter. Python passes the instance automatically when you call `rex.bark()`; that is what turns a function into a **bound method**.
- Each instance stores its own attributes in a dict, `rex.__dict__`.

### Attribute lookup: instance, then class

When you read `rex.species`, Python checks the instance's own attributes first, then the class, then its parent classes. That is why class attributes act as shared defaults. **Assigning** `rex.species = "wolf"` creates an instance attribute that **shadows** the class one for `rex` only.

| | Instance attribute | Class attribute |
| --- | --- | --- |
| Defined | `self.x = ...` usually in `__init__` | In the class body |
| Belongs to | One instance | The class, shared by all instances |
| Good for | Per-object state | Constants, defaults, counters |
| Danger | None in particular | A mutable class attribute (list/dict) is shared by every instance |

### Three kinds of methods

| Kind | Decorator | First parameter | Typical use |
| --- | --- | --- | --- |
| Instance method | none | `self` (the instance) | Most behaviour |
| Class method | `@classmethod` | `cls` (the class) | **Alternative constructors** such as `Date.from_string("2026-12-06")`; respects subclasses |
| Static method | `@staticmethod` | none | A helper that lives in the class namespace but needs neither |

### Inheritance and super()

**Inheritance** creates a **subclass** (child) from a **base class** (parent). The child gets all the parent's methods and can **override** (replace) some of them or add new ones. Use it for genuine "is-a" relationships: a `SavingsAccount` is an `Account`.

`super()` returns a proxy that calls the **next** class in line, most commonly to extend rather than replace the parent's `__init__`:

```python
class SavingsAccount(Account):
    def __init__(self, owner, rate):
        super().__init__(owner)        # let Account set up its part
        self.rate = rate               # then add ours
```

`isinstance(obj, Account)` is `True` for subclass instances too; `issubclass(SavingsAccount, Account)` checks classes.

### The MRO

Python supports **multiple inheritance** (a class with several parents). The **method resolution order (MRO)** is the exact order in which classes are searched for an attribute, computed by the **C3 linearisation** algorithm. It guarantees that children come before parents and that the order of bases you wrote is respected. See it with `ClassName.__mro__` or `ClassName.mro()`. `super()` follows the MRO, which is what makes cooperative **mixins** (small classes that add one capability) work.

```mermaid
classDiagram
  class Account {
    +owner
    -_balance
    +balance
    +deposit(amount)
    +withdraw(amount)
  }
  class SavingsAccount {
    +rate
    +add_interest()
  }
  class JSONMixin {
    +to_json()
  }
  class Ledger {
    +record(entry)
  }
  Account <|-- SavingsAccount
  JSONMixin <|-- SavingsAccount
  Account *-- Ledger : has a
```

### Composition over inheritance

**Composition** means an object holds other objects as attributes and **delegates** work to them. A `Car` *has an* `Engine`; it is not an engine. Composition is usually preferred because:

- you can swap the part (a different engine, a fake ledger in tests) without changing the class hierarchy,
- deep inheritance trees become fragile: a change in a base class ripples through every child,
- inheritance exposes all the parent's methods, even ones that make no sense for the child.

Rule of thumb: inherit for "is-a" when the child truly can be used anywhere the parent is expected (the **Liskov substitution principle**); otherwise compose.

### Encapsulation conventions and properties

Python has no enforced `private`. Conventions instead:

- `name`: public.
- `_name`: "internal, please do not touch from outside" (a convention respected by tools and people).
- `__name`: **name mangling**: Python renames it to `_ClassName__name` to avoid accidental clashes in subclasses. Not real privacy.

Start with plain public attributes. If you later need validation or a computed value, turn the attribute into a **property** without changing how callers use it:

```python
class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius           # goes through the setter below

    @property
    def celsius(self):                   # getter: t.celsius
        return self._celsius

    @celsius.setter
    def celsius(self, value):            # setter: t.celsius = 30
        if value < -273.15:
            raise ValueError("below absolute zero")
        self._celsius = value

    @property
    def fahrenheit(self):                # read-only computed attribute
        return self._celsius * 9 / 5 + 32
```

This is why Python code rarely has `get_x()`/`set_x()` methods. Properties are built on the **descriptor protocol** (objects with `__get__`/`__set__` that live on the class), the same mechanism behind methods, `classmethod` and `staticmethod`.

### Abstract base classes

An **abstract base class** (ABC) defines an interface that subclasses must implement. Inherit from `abc.ABC` and mark methods with `@abstractmethod`; Python then refuses to instantiate any subclass that has not implemented them all. For looser "anything with these methods" interfaces, `typing.Protocol` checks structure instead of inheritance (see [[data-model-dunder]] and [[dataclasses-typing]]).

## Example

### 1. A class with instance and class attributes and three kinds of methods

```python
from datetime import date

class Book:
    count = 0                                   # class attribute shared by all books

    def __init__(self, title, year):
        self.title = title
        self.year = year
        Book.count += 1                         # update the shared counter via the class

    def age(self, today=date(2026, 12, 6)):     # instance method uses self
        return today.year - self.year

    @classmethod
    def from_string(cls, text):                 # alternative constructor
        title, year = text.rsplit(",", 1)
        return cls(title.strip(), int(year))    # cls, not Book, so subclasses work

    @staticmethod
    def is_valid_year(year):                    # utility: needs no self or cls
        return 1450 <= year <= 2100

b1 = Book("Fluent Python", 2022)
b2 = Book.from_string("Structure and Interpretation, 1985")
print(b1.title, b1.age(), "|", b2.title, b2.year)
print(Book.count, Book.is_valid_year(1200))
print(b1.__dict__)
```

Expected output:

```text
Fluent Python 4 | Structure and Interpretation 1985
2 False
{'title': 'Fluent Python', 'year': 2022}
```

### 2. Inheritance, super(), overriding and the MRO

```python
class Shape:
    def __init__(self, name):
        self.name = name

    def area(self):
        raise NotImplementedError          # subclasses must override

    def describe(self):
        return f"{self.name} with area {self.area():.2f}"

class Rectangle(Shape):
    def __init__(self, w, h):
        super().__init__("rectangle")      # run Shape's initialiser
        self.w, self.h = w, h

    def area(self):
        return self.w * self.h

class Square(Rectangle):
    def __init__(self, side):
        super().__init__(side, side)
        self.name = "square"

class Circle(Shape):
    def __init__(self, r):
        super().__init__("circle")
        self.r = r

    def area(self):
        return 3.14159 * self.r ** 2

for s in [Rectangle(2, 3), Square(2), Circle(1)]:    # same call, different behaviour
    print(s.describe())

print([c.__name__ for c in Square.__mro__])
print(isinstance(Square(1), Shape), issubclass(Circle, Rectangle))
```

Expected output:

```text
rectangle with area 6.00
square with area 4.00
circle with area 3.14
['Square', 'Rectangle', 'Shape', 'object']
True False
```

Calling the same method name on different types and getting type-appropriate behaviour is called **polymorphism**.

### 3. Real-world: composition, properties and an abstract interface

```python
from abc import ABC, abstractmethod

class Notifier(ABC):                                 # interface every notifier must follow
    @abstractmethod
    def send(self, message): ...

class EmailNotifier(Notifier):
    def __init__(self, address):
        self.address = address
    def send(self, message):
        print(f"email to {self.address}: {message}")

class FakeNotifier(Notifier):                        # handy in tests
    def __init__(self):
        self.sent = []
    def send(self, message):
        self.sent.append(message)

class Account:
    def __init__(self, owner, notifier, balance=0):
        self.owner = owner
        self._notifier = notifier                    # composition: Account HAS a notifier
        self._balance = 0
        self.balance = balance                       # use the property setter for validation

    @property
    def balance(self):
        return self._balance

    @balance.setter
    def balance(self, value):
        if value < 0:
            raise ValueError("balance cannot be negative")
        self._balance = value

    def withdraw(self, amount):
        self.balance = self._balance - amount        # setter rejects overdrafts
        if self._balance < 100:
            self._notifier.send(f"{self.owner}: low balance {self._balance}")

acct = Account("ada", EmailNotifier("ada@example.com"), balance=250)
acct.withdraw(200)
try:
    acct.withdraw(100)
except ValueError as e:
    print("rejected:", e, "| balance still", acct.balance)

fake = FakeNotifier()
Account("bob", fake, 120).withdraw(30)               # swap in a different part, no subclassing
print(fake.sent)

try:
    Notifier()
except TypeError as e:
    print("TypeError:", e)
```

Expected output:

```text
email to ada@example.com: ada: low balance 50
rejected: balance cannot be negative | balance still 50
['bob: low balance 90']
TypeError: Can't instantiate abstract class Notifier without an implementation for abstract method 'send'
```

(The exact `TypeError` wording varies slightly between Python versions; this is 3.12+.)

## Pitfalls

- **Forgetting `self`.** Defining `def bark():` and calling `rex.bark()` raises `TypeError: bark() takes 0 positional arguments but 1 was given`. Every instance method's first parameter receives the instance.
- **Mutable class attributes.** `class Team: members = []` shares one list among all teams. Create per-instance containers in `__init__`: `self.members = []`.
- **Not calling `super().__init__()`.** The parent's setup never runs, so attributes it creates are missing and you get `AttributeError` later.
- **Deep or wide inheritance for code reuse.** Inheriting just to borrow a few methods couples classes tightly. Prefer composition and small helper functions; keep inheritance for true "is-a" relationships.
- **Writing Java-style getters and setters.** `get_name()`/`set_name()` add noise. Use plain attributes, and switch to `@property` only when you need logic. Callers do not change.
- **Property recursion.** Inside a property, assigning `self.balance = value` (the property name) instead of `self._balance` calls the setter again forever, ending in `RecursionError`. Store data in the underscored name.
- **Treating `__name` as private.** Name mangling only prevents accidental clashes; anyone can still reach `obj._Class__name`. Use `_name` and documentation.
- **Writing classes that only hold data.** If a class has `__init__` and nothing else, use a `@dataclass` (see [[dataclasses-typing]]) to get `__init__`, `__repr__` and `__eq__` for free.

> **Note:** Attribute lookup goes instance first, then class, then parents in MRO order. Most class-related surprises (shared lists, shadowed attributes, which method runs) follow from that one rule.

## Revision questions

<details>
<summary>What is self, and how does it get its value?</summary>

It is the conventional name for a method's first parameter, which receives the instance the method was called on. `obj.method(x)` is translated to `Class.method(obj, x)`, so Python passes it automatically.

</details>

<details>
<summary>When would you use a classmethod instead of a staticmethod?</summary>

Use `@classmethod` when the method needs the class itself, typically an alternative constructor that should create instances of whatever subclass it is called on. Use `@staticmethod` for a helper that needs neither the instance nor the class.

</details>

<details>
<summary>Why is composition often preferred over inheritance?</summary>

It couples classes loosely: parts can be swapped (for example a fake in tests) without changing a hierarchy, and you expose only the behaviour you choose. Inheritance ties the child to every detail of the parent and makes deep trees fragile.

</details>

<details>
<summary>What is the MRO and how do you see it?</summary>

The method resolution order is the sequence of classes Python searches for an attribute, computed with C3 linearisation so children come before parents and base order is respected. Inspect it with `Class.__mro__` or `Class.mro()`; `super()` follows it.

</details>

<details>
<summary>What would happen if a class defined tags = [] in its body and two instances each appended to self.tags?</summary>

Both appends go to the same class-level list, so each instance would see the other's tags. Define `self.tags = []` in `__init__` to give each instance its own list.

</details>

<details>
<summary>Practical: add a read-only property area to a Rectangle(w, h) class.</summary>

```python
class Rectangle:
    def __init__(self, w, h):
        self.w, self.h = w, h

    @property
    def area(self):
        return self.w * self.h

print(Rectangle(2, 5).area)   # 10; assigning r.area = 3 raises AttributeError
```

</details>

## Related

- [[data-model-dunder]]
- [[dataclasses-typing]]
- [[decorators]]
- [[functions-and-scope]]
- [[errors-exceptions]]
- [[testing-pytest]]
