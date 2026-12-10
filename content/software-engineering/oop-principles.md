---
title: "Object-oriented programming principles"
summary: "Encapsulation, abstraction, inheritance and polymorphism explained with TypeScript, Java and Python, plus every kind of inheritance and polymorphism, object relationships, coupling, cohesion and why composition beats inheritance."
parent: null
order: 10
level: beginner
tags: [oop, design, fundamentals]
updated: 2026-12-09
sources:
  - https://docs.oracle.com/javase/tutorial/java/concepts/index.html
  - https://www.typescriptlang.org/docs/handbook/2/classes.html
  - https://docs.python.org/3/tutorial/classes.html
  - https://en.wikipedia.org/wiki/Design_Patterns
  - https://martinfowler.com/bliki/TellDontAsk.html
---

## TL;DR

**Object-oriented programming (OOP)** organises code as **objects**: bundles of data (**fields**) and behaviour (**methods**) that talk to each other by sending messages. Four classic ideas make it work: **encapsulation** (hide internals), **abstraction** (expose only what matters), **inheritance** (reuse by specialising) and **polymorphism** (one call, many behaviours). In practice, good OOP leans on small interfaces and composition, and uses inheritance sparingly.

## Explained simply

### The problem, before any jargon

Imagine a program with 200 variables and 500 functions, all visible to each other. Any function can change any variable. A bug shows up: the account balance went negative. Which of the 500 functions did it? You have no idea, because all of them could have.

**Object-oriented programming (OOP)** is a way of organising code to prevent this. You group data together with the functions that are allowed to change it, into units called **objects**. Other code talks to the object through a small set of methods rather than reaching in. The four classic ideas below are tools for keeping big programs understandable.

### The picture to keep in your head

Think of a **coffee machine** in a shop.

- A **class** is the design drawing for a machine. An **object** (also called an **instance**) is one real machine built from it. Each has its own state: how much water, how many beans. The data an object holds are its **fields**; what it can do are its **methods**.
- **Encapsulation**: the pump, heater and grinder are inside a case. You cannot jam your hand in and rewire it. In code: make fields `private` and let only the object's own methods change them. That way the object can guarantee its own rules (its **invariants**), for example "the balance is never negative".
- **Abstraction**: you see three buttons (espresso, latte, off), not the pressure curves. In code: expose what a thing does, hide how, using **interfaces** (a list of methods a class promises to have) or **abstract classes** (a partly built class you cannot use directly).
- **Inheritance**: a premium machine is the basic machine plus a milk frother, reusing everything else. In code: a **subclass** extends a **superclass** (`Dog extends Animal`) and gets its fields and methods. This models "is-a".
- **Polymorphism** ("many forms"): you press "make drink" on any machine in the shop, and each does it its own way. In code: you call `speak()` on something typed as `Animal`, and the actual `Dog` or `Cat` code runs.
- **Composition**: rather than build a "frother machine" subclass, you plug a frother module into the base machine, and unplug it later. In code: an object holds another object as a part ("has-a").

Where the picture breaks: a real machine is built once. In code, an object's parts can be swapped while the program runs, which is the main benefit of composition.

### Step by step: polymorphism in a few lines

```ts
interface Shape { area(): number }

class Circle implements Shape {
  constructor(private readonly radius: number) {}
  area() { return Math.PI * this.radius ** 2 }
}
class Rect implements Shape {
  constructor(private readonly w: number, private readonly h: number) {}
  area() { return this.w * this.h }
}

function totalArea(shapes: Shape[]) {
  return shapes.reduce((sum, s) => sum + s.area(), 0)
}
console.log(totalArea([new Circle(1), new Rect(2, 3)]).toFixed(2))
```

Trace it:

1. `new Circle(1)` builds an object with radius 1. `new Rect(2, 3)` builds one with w 2, h 3.
2. `totalArea` starts with `sum = 0`.
3. First shape: it is a `Circle`, so `s.area()` runs the Circle's code: 3.14159... `sum` is now 3.14159.
4. Second shape: a `Rect`, so `s.area()` runs the Rect's code: 2 x 3 = 6. `sum` is 9.14159.
5. `toFixed(2)` prints `9.14`.

The function `totalArea` was written without knowing about circles or rectangles. Add a `Triangle` tomorrow and it still works. That is polymorphism paying off. Also note `radius` is `private`, so nobody outside can set it to a nonsense value after construction.

### Inheritance, and why people warn about it

Inheritance comes in shapes: **single** (one parent), **multilevel** (a chain, `Puppy` to `Dog` to `Animal`), **hierarchical** (many children, one parent), and **multiple** (several parents, allowed in Python and C++ but not for classes in Java, C# or TypeScript). With multiple parents you can hit the **diamond problem**: two parents both inherit from one grandparent and both override a method, so which version should the child get? Python settles this with a fixed order called the **MRO** (method resolution order, visible as `Class.__mro__`). Java avoids it by allowing only one parent class.

The bigger warning: a child is tied to its parent's internals. Change the parent and children may silently break (the **fragile base class problem**). So the advice from the famous Design Patterns book is **favour composition over inheritance**: build behaviour from swappable parts behind interfaces. Use inheritance only when there is a genuine, stable "is-a" and the child honours the parent's promises (see [[solid-principles]]).

### Overriding versus overloading

- **Overriding**: a subclass replaces a parent's method (same signature). Which one runs is decided **at runtime** from the object's real class. This is the polymorphism above.
- **Overloading**: several methods with the same name but different parameters in one class (Java `print(int)` and `print(String)`). The compiler picks one **at compile time**.

### Two measures of good design

- **Cohesion**: do the things inside one class belong together? Aim for high cohesion, one clear purpose.
- **Coupling**: how much does a class depend on the details of others? Aim for low coupling: depend on interfaces, not concrete classes.

A handy rule is the **Law of Demeter**: talk to your friends, not strangers. `order.getCustomer().getAddress().getCity()` reaches through three objects. Add `order.shippingCity()` instead.

### How you will use this

- "Tell, don't ask": instead of reading a balance, deciding, then writing it back, call `account.withdraw(50)` and let the object enforce its rules. Getters and setters for every field are not encapsulation, just public fields with extra typing.
- Reach for an interface where behaviour varies (payment methods, pricing), and for a plain class everywhere else.
- Interview staples: abstraction versus encapsulation (design-level simple view versus implementation-level data protection), abstract class versus interface (shared code and state versus a pure contract), overloading versus overriding, aggregation versus composition (does the part outlive the whole?).
- Warning signs in code review: inheritance trees four levels deep, `Stack extends ArrayList`, calling overridable methods from a constructor, long `a.b().c().d()` chains.
- Next steps: [[design-patterns-behavioral]] (Strategy is composition in action) and [[low-level-design]].

## Core idea

### Classes and objects

A **class** is a blueprint: it declares fields and methods. An **object** (or **instance**) is a concrete thing built from that blueprint, with its own field values. The act of building one is **instantiation**, done by a **constructor**.

- **State**: the current values of an object's fields.
- **Behaviour**: what the object can do (its methods).
- **Identity**: two objects with equal fields are still different objects (`a === b` compares identity, `a.equals(b)` compares value).
- **Message passing**: calling `account.deposit(50)` means "send the `deposit` message to `account`". The object decides how to respond.

### Pillar 1: Encapsulation

**Encapsulation** bundles data with the methods that operate on it and **restricts direct access** to the data, so the object protects its own **invariants** (rules that must always hold, such as "balance never negative"). The public surface is small; the internals can change without breaking callers.

**Access modifiers** control visibility:

| Modifier | Java | TypeScript | Python |
| --- | --- | --- | --- |
| Visible everywhere | `public` | `public` (default) | no prefix |
| Subclasses only | `protected` | `protected` | `_name` (convention only) |
| Same class only | `private` | `private` or `#name` (runtime private) | `__name` (name mangling, not real privacy) |
| Same package | package-private (default) | none (use modules) | none |

Related rule: **Tell, don't ask**. Instead of reading an object's data, deciding something, and writing back (`if (acct.getBalance() > x) acct.setBalance(...)`), tell the object what you want (`acct.withdraw(x)`) and let it enforce its rules.

### Pillar 2: Abstraction

**Abstraction** means exposing *what* something does and hiding *how*. You drive a car with a steering wheel without knowing the engine. In code, abstraction is achieved with:

- **Abstract classes**: partially implemented base classes that cannot be instantiated; they may hold state and concrete methods.
- **Interfaces**: pure contracts (a set of method signatures). A class **implements** an interface by providing the methods. Java 8+ interfaces can have `default` methods, but still no instance state.
- **Naming and modules**: even a well-named function is an abstraction.

| | Abstract class | Interface |
| --- | --- | --- |
| Instance state (fields) | Yes | No (constants only in Java) |
| Constructors | Yes | No |
| Multiple per class | No (single inheritance in Java/TS/C#) | Yes |
| Typical meaning | "is-a" with shared code | "can-do" capability/contract |
| Python equivalent | `abc.ABC` with `@abstractmethod` | `typing.Protocol` or ABC with only abstract methods |

**Encapsulation vs abstraction** is a classic interview confusion. Encapsulation is about *protecting and bundling* data (implementation level: private fields). Abstraction is about *simplifying the view* (design level: public contract). They support each other.

### Pillar 3: Inheritance

**Inheritance** lets a **subclass** (child) acquire the fields and methods of a **superclass** (parent) and add or change behaviour. It models an **is-a** relationship (a `Dog` is an `Animal`). The kinds you must know:

- **Single**: one parent. `class Dog extends Animal`.
- **Multilevel**: a chain. `Puppy` extends `Dog` extends `Animal`. Deep chains become fragile.
- **Hierarchical**: many children share one parent. `Dog` and `Cat` extend `Animal`.
- **Multiple**: one class extends several parents. Supported in Python and C++; not for classes in Java, C# or TypeScript/JavaScript (they allow multiple *interfaces* instead). The **diamond problem** arises when two parents share a grandparent and both override a method: which one wins? Python resolves it with the **MRO** (method resolution order, C3 linearisation, see `Class.__mro__`). C++ uses virtual inheritance. Java sidesteps it, and resolves default-method clashes by forcing the class to override.
- **Hybrid**: a mix of the above, usually the diamond.
- **Mixins**: small classes that add one capability and are combined (Python multiple inheritance, TypeScript mixin functions). Cheaper than a deep tree.

```mermaid
classDiagram
  class Animal {
    +String name
    +speak() String
  }
  class Dog {
    +speak() String
  }
  class Cat {
    +speak() String
  }
  Animal <|-- Dog
  Animal <|-- Cat
```

Inheritance has two flavours worth separating: **implementation inheritance** (reuse code from the parent) and **interface/subtype inheritance** (promise to behave like the parent). The first is the risky one.

### Pillar 4: Polymorphism

**Polymorphism** ("many forms") lets code written against a general type work with many specific types. The kinds:

1. **Subtype (runtime) polymorphism**: a variable of type `Animal` holds a `Dog`; calling `speak()` runs `Dog.speak()`. Implemented with **method overriding** and **dynamic dispatch** (usually a **vtable**, a per-class table of method pointers, looked up at runtime).
2. **Ad-hoc (compile-time) polymorphism**: **method overloading** (same name, different parameter lists, chosen by the compiler, e.g. Java `print(int)` vs `print(String)`) and **operator overloading** (Python `__add__`, C++ `operator+`). TypeScript overloads are signatures only; there is one runtime body.
3. **Parametric polymorphism**: **generics**. `List<T>` works for any `T` with full type safety.
4. **Duck typing / structural typing**: "if it walks like a duck". Python and JavaScript check at runtime; TypeScript and Go check structurally at compile time (any object with the right shape fits an interface, no `implements` needed).
5. **Coercion**: implicit conversion (int to float). Often listed in textbooks; usually the least interesting.

**Overriding vs overloading**: overriding replaces a parent method in a subclass (same signature, resolved at runtime). Overloading adds several methods with different signatures in the same scope (resolved at compile time in Java).

### Object relationships

Beyond inheritance, objects relate by:

| Relationship | Meaning | Lifetime | Example |
| --- | --- | --- | --- |
| **Dependency** | uses temporarily (parameter, local var) | per call | `Report` uses a `Formatter` |
| **Association** | holds a long-lived reference | independent | `Teacher` knows `Student`s |
| **Aggregation** | "has-a", part can exist alone | independent | `Team` has `Player`s |
| **Composition** | "has-a", part dies with the whole | owned | `House` has `Room`s |

### Composition over inheritance

The famous advice from the Gang of Four book: **favour object composition over class inheritance**. Reasons:

- Inheritance is **static** (fixed at compile time); composition lets you swap parts at runtime.
- Inheritance exposes the parent's internals to the child (the **fragile base class problem**: changing the parent can silently break children).
- Single inheritance gives you one axis of reuse; composition lets you combine many.
- It avoids **class explosions** (`FlyingSwimmingDuck`, `FlyingDuck`, `SwimmingDuck`...).

Use inheritance when there is a genuine, stable is-a relationship and the child honours the parent's contract (see the Liskov rule in [[solid-principles]]).

### Coupling and cohesion

- **Cohesion**: how strongly the things inside one class belong together. Aim for **high cohesion** (one clear purpose).
- **Coupling**: how much one class depends on others' details. Aim for **low coupling** (depend on interfaces, not concrete classes).
- **Law of Demeter** (principle of least knowledge): talk to your friends, not strangers. `order.getCustomer().getAddress().getCity()` is a **train wreck**; add `order.shippingCity()` instead.

## Example

### Encapsulation and polymorphism in TypeScript

```ts
interface Shape {
  area(): number; // contract: every shape can compute its area
}

class Circle implements Shape {
  constructor(private readonly radius: number) {
    if (radius <= 0) throw new Error("radius must be positive"); // invariant
  }
  area(): number { return Math.PI * this.radius ** 2; }
}

class Rect implements Shape {
  constructor(private readonly w: number, private readonly h: number) {}
  area(): number { return this.w * this.h; }
}

// Written against the abstraction; works for any current or future Shape.
function totalArea(shapes: Shape[]): number {
  return shapes.reduce((sum, s) => sum + s.area(), 0);
}

console.log(totalArea([new Circle(1), new Rect(2, 3)]).toFixed(2)); // 9.14
```

### Inheritance, overriding and the diamond in Python

```python
class Animal:
    def speak(self) -> str:
        return "..."

class Dog(Animal):
    def speak(self) -> str:          # override
        return "Woof"

class Loud:                           # a mixin: adds one capability
    def speak(self) -> str:
        return super().speak().upper() + "!"

class LoudDog(Loud, Dog):             # multiple inheritance
    pass

print(LoudDog().speak())              # WOOF!
print([c.__name__ for c in LoudDog.__mro__])
# ['LoudDog', 'Loud', 'Dog', 'Animal', 'object']
```

`super()` follows the MRO, so `Loud.speak` calls `Dog.speak`, not `Animal.speak`.

### Replacing inheritance with composition in Java

```java
// Inheritance version: one subclass per behaviour combination.
// Composition version: behaviour is a part you plug in.
interface FlyBehavior { String fly(); }
class Wings implements FlyBehavior { public String fly() { return "flap"; } }
class NoFly implements FlyBehavior { public String fly() { return "cannot fly"; } }

class Duck {
    private FlyBehavior flyBehavior;                 // has-a
    Duck(FlyBehavior fb) { this.flyBehavior = fb; }
    void setFlyBehavior(FlyBehavior fb) { this.flyBehavior = fb; } // swap at runtime
    String perform() { return flyBehavior.fly(); }
}

public class Demo {
    public static void main(String[] a) {
        Duck d = new Duck(new Wings());
        System.out.println(d.perform());   // flap
        d.setFlyBehavior(new NoFly());     // e.g. injured duck
        System.out.println(d.perform());   // cannot fly
    }
}
```

This is the **Strategy** pattern (see [[design-patterns-behavioral]]).

### Summary of the four pillars

| Pillar | Question it answers | Main tools |
| --- | --- | --- |
| Encapsulation | Who may touch my data? | private fields, methods enforcing invariants |
| Abstraction | What is the simple view? | interfaces, abstract classes |
| Inheritance | How do I reuse and specialise? | `extends`, mixins |
| Polymorphism | How do I treat different things uniformly? | overriding, generics, duck typing |

## Pitfalls

- **Getters and setters for everything** is not encapsulation; it is public fields with extra typing. Expose behaviour (`withdraw`), not raw state.
- **Deep inheritance trees** (4+ levels) are hard to understand and change. Prefer shallow hierarchies and composition.
- **Inheriting to reuse code** when the relationship is not is-a (`Stack extends ArrayList` leaks `add(index, x)` and breaks the stack contract; Java's own `java.util.Stack extends Vector` is a famous mistake).
- **Overriding a method that the parent calls internally** can break the parent's assumptions (the fragile base class problem). Document or `final` such methods.
- **Calling overridable methods from a constructor**: in Java and C#, the subclass override runs before the subclass fields are initialised.
- **Confusing overloading with overriding**; also, in TypeScript overload signatures do not create separate runtime functions.
- **Python's `_x` and `__x` are conventions**, not enforcement; do not rely on them for security.
- **Treating OOP as the only paradigm**: functional style (immutability, pure functions) often gives simpler code for data transformation.

> **Note:** Interviewers often ask "difference between abstraction and encapsulation" and "abstract class vs interface". Answer with purpose (hide complexity vs protect state; shared code vs contract) and one concrete example each.

## Revision questions

<details>
<summary>What are the four pillars of OOP, and what problem does each solve?</summary>

Encapsulation protects state and invariants by hiding fields behind methods. Abstraction exposes a simple contract and hides complexity. Inheritance reuses and specialises behaviour through an is-a relation. Polymorphism lets one piece of code operate on many types, each responding in its own way.

</details>

<details>
<summary>What is the difference between abstraction and encapsulation?</summary>

Abstraction is a design-level idea: show only what the user needs (an interface). Encapsulation is an implementation-level mechanism: bundle data with methods and restrict access (private fields). A class can be well encapsulated yet poorly abstracted, for example by exposing every internal step as a public method.

</details>

<details>
<summary>Explain method overloading versus overriding, and which kind of polymorphism each is.</summary>

Overloading: same method name with different parameters in one scope; the compiler picks one at compile time (ad-hoc, static polymorphism). Overriding: a subclass redefines an inherited method with the same signature; the runtime picks it via dynamic dispatch based on the object's actual class (subtype, dynamic polymorphism).

</details>

<details>
<summary>What is the diamond problem and how do Java and Python handle it?</summary>

When a class inherits from two parents that both derive from one grandparent and override the same method, it is ambiguous which version is inherited. Java avoids it by disallowing multiple class inheritance (interfaces with conflicting default methods force an explicit override). Python allows it and resolves the order deterministically with the C3 MRO, visible through `__mro__`.

</details>

<details>
<summary>Why is "favour composition over inheritance" good advice?</summary>

Inheritance couples the child to the parent's implementation, is fixed at compile time, and can cause class explosions. Composition builds behaviour from swappable parts behind interfaces, so it is more flexible, easier to test with fakes, and avoids fragile base classes. Use inheritance only for a true, stable is-a relationship that honours the parent's contract.

</details>

<details>
<summary>What is the difference between aggregation and composition?</summary>

Both are has-a. In composition the part's lifetime is owned by the whole (delete the House, its Rooms go too). In aggregation the part can exist independently (a Player survives if the Team is disbanded).

</details>

## Related

- [[solid-principles]] for the five design rules that keep OOP code flexible
- [[design-patterns-creational]] for patterns that control object creation
- [[design-patterns-structural]] for patterns that compose objects
- [[design-patterns-behavioral]] for Strategy, Observer and other collaboration patterns
- [[low-level-design]] for applying OOP to interview design problems
- [[python/oop]] for Python-specific classes and dunder methods
- [[javascript/prototypes-classes]] for how JavaScript classes sit on prototypes
- [[dsa/design-data-structures]] for OOP applied to data-structure design questions
