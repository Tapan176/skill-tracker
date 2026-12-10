---
title: "SOLID principles"
summary: "The five SOLID design principles (SRP, OCP, LSP, ISP, DIP) with before and after examples in TypeScript, Python and Java, the related principles (DRY, KISS, YAGNI) and when to deliberately bend the rules."
parent: oop-principles
order: 10
level: intermediate
tags: [solid, design, oop, clean-code]
updated: 2026-12-09
sources:
  - https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html
  - https://en.wikipedia.org/wiki/SOLID
  - https://www.cs.cmu.edu/~wing/publications/LiskovWing94.pdf
  - https://martinfowler.com/bliki/Yagni.html
---

## TL;DR

**SOLID** is five guidelines for class and module design, popularised by Robert C. Martin: **S**ingle responsibility, **O**pen/closed, **L**iskov substitution, **I**nterface segregation, **D**ependency inversion. They all push toward the same goal: code where a change touches one place, parts are swappable, and tests do not need a database. They are heuristics, not laws; over-applying them creates needless abstraction.

## Explained simply

### The problem, before any jargon

Code is read and changed far more often than it is first written. The trouble starts when one change forces edits in many places, when a small fix in one feature breaks another, or when you cannot test a rule without a real database and a real email server. Picture a class that checks an order total, saves to Postgres and sends an email, all in one method. Change the email provider and you risk the pricing rule. Switch databases and you rewrite business logic.

**SOLID** is five guidelines for designing classes and modules so that a change touches one place and parts can be swapped. The letters stand for Single responsibility, Open/closed, Liskov substitution, Interface segregation and Dependency inversion. They are rules of thumb, not laws. The goal behind all five: **high cohesion** (things that belong together are together) and **low coupling** (few dependencies between parts).

### The picture to keep in your head

Think of a restaurant.

- **S, Single responsibility.** The chef cooks and the cashier takes money. If one person does both, a change in the billing rules interrupts the cooking. The unit here is "one group of people who ask for changes", not "one tiny action".
- **O, Open/closed.** To add a new dish, you add a recipe card. You do not rebuild the kitchen. The code is **open for extension, closed for modification**.
- **L, Liskov substitution.** The menu promises "any soup comes with bread". A substitute soup that arrives without bread breaks that promise. A **subtype** (a class that stands in for a more general one) must keep every promise of the general one.
- **I, Interface segregation.** Give the pizza chef a pizza order slip, not a form with 30 fields for every kind of kitchen job. Many small, focused interfaces beat one fat one.
- **D, Dependency inversion.** The head chef says "I need an oven" and does not hard-wire "I need the Acme gas oven model 7". Whoever sets up the kitchen plugs in an oven that fits.

Where the analogy breaks: restaurants can improvise, code cannot. A class that "almost" keeps its promise still fails at runtime.

### Step by step: untangling one class

Start with this class (from the Example): `place(order)` checks `total > 0`, creates a Postgres client with `new`, inserts a row and sends a mail with `new SmtpMailer()`.

1. **Count the reasons to change (SRP).** The pricing rule belongs to the business people, the SQL to the database people, the email to the marketing people. Three actors, one class. That is a violation.
2. **Name what the rule needs (DIP).** The rule needs "something that saves an order" and "something that announces an order". Write those as interfaces: `OrderRepository` with `save`, `Notifier` with `orderPlaced`. The business class now owns the abstractions it depends on.
3. **Inject them.** The constructor takes a repository and a notifier. It no longer calls `new` on infrastructure. (This technique of passing dependencies in is called **dependency injection**. It is the most common way to achieve dependency inversion, but they are different things: one is a principle about which way dependencies point, the other is a wiring technique.)
4. **Test it.** Pass a fake repository that pushes orders into an array, and a fake notifier that does nothing. Call `place({ id: "1", total: 10, ... })`. The array now has length 1. No database, no network.
5. **Check the rule still holds.** Call it with `total: 0`. It throws "invalid total" before anything is saved.

Production code passes a real Postgres repository and an SMTP notifier into the same constructor. The business class never changed.

### Open/closed in one small trace

Discount code starts as `if kind == "vip": amount * 0.9`. Each new discount edits that function, risking the old ones. The fix: an interface `Discount` with an `apply(amount)` method, and one class per case. `Regular` returns the amount, `Vip` returns 90, and a later `BlackFriday` class returns 0.7 times the amount, so `checkout(100, BlackFriday())` gives 70.0. Adding the new case meant adding a class, and no existing line changed. Do not build such extension points before you need them: wait until the second or third case appears (the **rule of three**).

### The Liskov trap: matching signatures are not enough

A `Square` that extends `Rectangle` seems natural. But client code does `setWidth(5)`, `setHeight(4)` and expects an area of 20. A square ties both sides together, so the last call makes it 4 by 4, and the area is 16. The code compiles and fails at runtime. A subtype must not demand more than its parent (stronger preconditions), promise less (weaker postconditions) or break the parent's invariants. The fix is to stop using inheritance there: make `Rect` and `Sq` separate types that both implement a small `Shape` interface.

### The companions, in a sentence each

- **DRY** (don't repeat yourself): one authoritative home for each piece of knowledge. Do not merge code that merely looks alike but changes for different reasons.
- **KISS**: keep it simple.
- **YAGNI** (you aren't gonna need it): do not build for imagined futures.

### How to spot it

- A class named `Manager` or `Util`, or one importing HTTP, SQL and email code together (SRP).
- An `if/else` or `switch` over types that grows with every feature (OCP).
- A subclass that throws "not implemented" or ignores an argument (LSP).
- Implementers with empty methods because the interface is too fat (ISP).
- `new` on a database or mail client inside business logic (DIP).
- The opposite smell too: an interface with exactly one implementation and no test double, or a change that now touches six files instead of one. You over-applied the rules.

## Core idea

The shared theme is **managing change**. Software is modified far more than it is written, so you want **high cohesion** (related things together) and **low coupling** (few dependencies between parts). See [[oop-principles]] for those terms.

```mermaid
flowchart LR
  S["SRP: one reason to change"] --> O["OCP: extend, don't edit"]
  O --> L["LSP: subtypes keep promises"]
  L --> I["ISP: small interfaces"]
  I --> D["DIP: depend on abstractions"]
```

### S: Single Responsibility Principle (SRP)

> A module should have one, and only one, **reason to change** (Martin later phrased it: one **actor** or stakeholder that requests changes).

A "responsibility" is not "does one thing" in a micro sense; it is "answers to one group of people". An `Employee` class with `calculatePay()` (accounting), `reportHours()` (HR) and `save()` (DBAs) changes for three different reasons, and a tweak for one team can break another's behaviour (they share helper code).

**Fix**: split by actor: `PayCalculator`, `HourReporter`, `EmployeeRepository`. A thin facade can still present one entry point.

**Smells**: a class named `Manager`/`Util`; imports from unrelated layers (HTTP, SQL, email) in one file; a test needing many mocks.

### O: Open/Closed Principle (OCP)

> Software entities should be **open for extension, closed for modification** (Bertrand Meyer, 1988).

Adding a new case should mean adding new code, not editing tested code. The usual tool is **polymorphism**: replace an `if/else` or `switch` over types with an interface and one class per case (Strategy, see [[design-patterns-behavioral]]).

**Fix pattern**: identify the axis that changes (new payment methods), put an interface on it, and have the caller depend on the interface.

Caveat: you cannot close a design against every change. Close it against the changes you have actually seen or can reasonably predict (**rule of three**: abstract on the third occurrence).

### L: Liskov Substitution Principle (LSP)

> If `S` is a subtype of `T`, objects of type `T` can be replaced with objects of type `S` **without breaking the program** (Barbara Liskov, 1987).

Subtyping is about **behaviour**, not just matching signatures. A subtype must honour the parent's **contract**:

- **Preconditions** (what the method requires) cannot be strengthened.
- **Postconditions** (what it guarantees) cannot be weakened.
- **Invariants** of the parent must be preserved.
- No new checked exceptions or surprising exceptions; no `throw new UnsupportedOperationException()` for inherited methods.
- Parameter types are **contravariant** and return types **covariant** in theory (a subtype may accept more and return more specific).

Classic violation: `Square extends Rectangle`. Code that sets width to 5 and height to 4 and expects area 20 breaks, because the square silently ties the two sides. Another: `Penguin extends Bird` where `Bird.fly()` exists.

**Fix**: restructure the hierarchy (a `Flyer` interface only for birds that fly), use composition, or make shapes immutable.

### I: Interface Segregation Principle (ISP)

> Clients should not be forced to depend on methods they do not use.

One fat interface (`Worker { work(); eat(); sleep(); }`) forces robots to implement `eat()`. Split into role interfaces (`Workable`, `Eatable`). Benefits: smaller mocks, fewer recompiles, honest contracts. In Go, small interfaces (`io.Reader`) are idiomatic; in TypeScript you can express small shapes structurally and pass any object that fits.

### D: Dependency Inversion Principle (DIP)

> High-level modules should not depend on low-level modules. Both should depend on **abstractions**. Abstractions should not depend on details; details should depend on abstractions.

Without DIP, `OrderService` does `new MySqlOrderRepository()` itself, so business logic is welded to MySQL. With DIP, `OrderService` declares what it needs (`OrderRepository` interface), and something else supplies an implementation.

Three related, often confused terms:

| Term | Meaning |
| --- | --- |
| **Dependency Inversion (DIP)** | A design principle: depend on abstractions; the *source code dependency* points toward the abstraction owned by the high-level module |
| **Dependency Injection (DI)** | A technique: pass dependencies in (constructor, setter, parameter) rather than creating them inside |
| **IoC container** | A framework that does the wiring (Spring, NestJS, .NET DI, Guice) |

DI is the most common way to achieve DIP. See DI in [[design-patterns-creational]].

### Related principles

| Principle | Statement | Warning |
| --- | --- | --- |
| **DRY** | Every piece of knowledge has one authoritative representation | Do not merge code that merely looks similar but changes for different reasons (wrong abstraction costs more than duplication) |
| **KISS** | Keep it simple | Simple is not the same as short |
| **YAGNI** | You aren't gonna need it: do not build for hypothetical futures | Not a licence to ignore known requirements |
| **Law of Demeter** | Talk only to immediate collaborators | Do not create pure pass-through wrappers everywhere |
| **Composition over inheritance** | Prefer has-a to is-a | See [[oop-principles]] |
| **Separation of concerns** | Different concerns in different modules | Basis of layered and hexagonal architectures |

### When to bend the rules

- **Small scripts and prototypes**: an interface with one implementation and a factory is noise. Start concrete, extract when the second case arrives.
- **Performance-critical inner loops**: virtual dispatch and indirection cost; measure before accepting a rule.
- **Stable, unlikely-to-change code**: OCP buys nothing.
- **Frameworks that impose structure**: follow the framework's grain.
- **Team size**: SRP-level fragmentation into 40 tiny classes hurts a three-person team that has to navigate it.

Signs you over-applied SOLID: interfaces named `IFoo` with exactly one implementation and no test double, factories creating factories, and changes that now touch six files instead of one.

## Example

### SRP and DIP together: TypeScript

Before: one class does everything and is welded to the database and email provider.

```ts
class OrderService {
  place(order: { id: string; total: number; email: string }) {
    if (order.total <= 0) throw new Error("invalid total");        // business rule
    const db = new PostgresClient(process.env.DATABASE_URL!);      // hard-wired detail
    db.query("INSERT INTO orders ...", [order.id, order.total]);   // persistence
    new SmtpMailer().send(order.email, "Thanks!");                 // notification
  }
}
```

After: business rule separated; dependencies are abstractions injected through the constructor.

```ts
interface OrderRepository { save(o: Order): Promise<void>; }
interface Notifier { orderPlaced(o: Order): Promise<void>; }
type Order = { id: string; total: number; email: string };

class OrderService {
  constructor(private repo: OrderRepository, private notifier: Notifier) {}
  async place(order: Order) {
    if (order.total <= 0) throw new Error("invalid total");
    await this.repo.save(order);
    await this.notifier.orderPlaced(order);
  }
}

// In a test, no database needed:
const saved: Order[] = [];
const svc = new OrderService(
  { save: async (o) => { saved.push(o); } },
  { orderPlaced: async () => {} },
);
await svc.place({ id: "1", total: 10, email: "a@example.com" });
console.log(saved.length); // 1
```

### OCP: replace a switch with polymorphism (Python)

```python
from abc import ABC, abstractmethod

# Before: every new discount edits this function (violates OCP)
def price_old(kind: str, amount: float) -> float:
    if kind == "regular": return amount
    if kind == "vip": return amount * 0.9
    raise ValueError(kind)

# After: new discount = new class; nothing existing changes
class Discount(ABC):
    @abstractmethod
    def apply(self, amount: float) -> float: ...

class Regular(Discount):
    def apply(self, amount): return amount

class Vip(Discount):
    def apply(self, amount): return amount * 0.9

class BlackFriday(Discount):          # added later, zero edits elsewhere
    def apply(self, amount): return amount * 0.7

def checkout(amount: float, d: Discount) -> float:
    return d.apply(amount)

print(checkout(100, BlackFriday()))   # 70.0
```

### LSP violation and fix: Java

```java
// Violation: Square breaks Rectangle's contract (width and height independent)
class Rectangle {
    protected int w, h;
    void setWidth(int w)  { this.w = w; }
    void setHeight(int h) { this.h = h; }
    int area() { return w * h; }
}
class Square extends Rectangle {
    @Override void setWidth(int w)  { this.w = w; this.h = w; }
    @Override void setHeight(int h) { this.w = h; this.h = h; }
}
// Client: r.setWidth(5); r.setHeight(4); assert r.area() == 20;  // fails for Square (16)

// Fix: drop the inheritance; share only what is really common
interface Shape { int area(); }
record Rect(int w, int h) implements Shape { public int area() { return w * h; } }
record Sq(int side)       implements Shape { public int area() { return side * side; } }
```

### Summary table

| Letter | One-line test | Typical fix |
| --- | --- | --- |
| S | "How many different reasons/actors can force this class to change?" | Split by actor |
| O | "Does adding a case mean editing old code?" | Interface plus new class |
| L | "Can every subtype be used where the parent is expected, without surprises?" | Re-model hierarchy, composition |
| I | "Does any implementer leave methods empty or throw?" | Split interface |
| D | "Does business logic use `new` on infrastructure?" | Inject abstraction |

## Pitfalls

- **Treating SOLID as a checklist** and producing an interface for every class. Abstract when there is a real axis of change or a testing need.
- **Reading SRP as "one method per class"**. The unit is a reason to change, not a line count.
- **Confusing DIP with DI**. DI without inverted ownership (interface defined in the low-level module) only moves the coupling.
- **LSP violations hidden behind matching signatures**: a subclass that throws `NotImplemented`, ignores arguments, or tightens validation compiles fine and fails at runtime.
- **Premature OCP**: building plugin points for variations that never come. Wait for the second or third case.
- **Wrong DRY**: merging two similar-looking functions that evolve independently forces flags and branches into the shared one.
- **Interface pollution**: `IUserService` with 30 methods defeats ISP; split by consumer.
- **Ignoring runtime cost**: in hot paths, indirection and allocation matter; benchmark.

> **Note:** A good interview answer gives, for each principle, the violation smell, a two-line fix and a counterexample where applying it would be overkill. Showing that you know when to stop is the senior signal.

## Revision questions

<details>
<summary>State the five SOLID principles and give a one-line meaning of each.</summary>

SRP: a class has one reason to change (one actor). OCP: extend behaviour by adding code, not editing existing code. LSP: subtypes must be usable wherever the base type is expected without breaking correctness. ISP: prefer several small client-specific interfaces to one fat one. DIP: depend on abstractions, not concrete implementations; high-level policy should not depend on low-level detail.

</details>

<details>
<summary>Why does Square extending Rectangle violate LSP?</summary>

Rectangle's contract lets width and height vary independently, so code can set width 5, height 4 and expect area 20. Square must keep sides equal, so setting one changes the other and the postcondition breaks. The subtype strengthens the invariant, so it cannot safely substitute. Fix by modelling immutable shapes or a shared Shape interface instead of inheritance.

</details>

<details>
<summary>What is the difference between Dependency Inversion, Dependency Injection and an IoC container?</summary>

DIP is the principle that high-level and low-level code both depend on an abstraction owned by the high-level side. DI is a technique for supplying a class's dependencies from outside (constructor, setter, parameter). An IoC container is a library that automates DI by constructing and wiring objects from configuration, such as Spring or NestJS.

</details>

<details>
<summary>You see a long switch on a type code that grows with every feature. Which principle does it violate and how do you refactor?</summary>

It violates OCP (each new type edits existing code) and often SRP. Refactor with polymorphism: define an interface for the varying behaviour, create one implementation per case, and select the implementation via a map or factory. The calling code then depends only on the interface.

</details>

<details>
<summary>When would you deliberately not follow SOLID?</summary>

In small scripts and prototypes, stable code unlikely to change, performance-critical loops where indirection hurts, and when a framework dictates structure. Abstractions have a maintenance cost; add them when a second implementation or a testing seam is actually needed (rule of three), not speculatively (YAGNI).

</details>

<details>
<summary>How does ISP relate to LSP?</summary>

A fat interface forces some implementers to stub methods with no-ops or exceptions, which is exactly an LSP violation because those implementers cannot honour the contract. Splitting the interface (ISP) removes the pressure to write dishonest implementations.

</details>

## Related

- [[oop-principles]] for encapsulation, inheritance and polymorphism that SOLID builds on
- [[design-patterns-creational]] for factories, builders and dependency injection
- [[design-patterns-behavioral]] for Strategy and other OCP-friendly patterns
- [[design-patterns-structural]] for Decorator and Adapter, which extend without modifying
- [[clean-code-refactoring]] for refactoring toward these principles
- [[testing-strategy]] for why injected dependencies make tests easy
- [[low-level-design]] for applying SOLID in design interviews
- [[backend/architecture-styles]] for SOLID ideas at architecture scale (layered, hexagonal)
