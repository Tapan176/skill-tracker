---
title: "Creational design patterns"
summary: "Patterns that control how objects are created: singleton, simple factory, factory method, abstract factory, builder, prototype, object pool and dependency injection, with TypeScript code and when each is worth using."
parent: null
order: 20
level: intermediate
tags: [design-patterns, oop, lld]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/creational-patterns
  - https://www.oreilly.com/library/view/design-patterns-elements/0201633612/
  - https://martinfowler.com/articles/injection.html
  - https://www.typescriptlang.org/docs/handbook/2/classes.html
---

## TL;DR

**Creational patterns** hide or control *how* an object is built so the calling code does not depend on concrete classes. The classic set from the Gang of Four (GoF) book is **Singleton**, **Factory Method**, **Abstract Factory**, **Builder** and **Prototype**; in practice you also meet **Simple Factory**, **Object Pool** and, most importantly, **Dependency Injection (DI)**. Use them when construction is complex, varies by context, or needs to be swappable in tests; do not use them to wrap a plain constructor call.

## Explained simply

### The problem, before any jargon

Every program makes objects. The obvious way is to write `new SomeClass(...)` right where you need it. That works until one of three things happens:

- You want to **swap** the thing being made. In a test you want a fake database instead of the real one, but the real class name is written inside your business code, so you have to edit that code to change it.
- The thing is **awkward to make**. It needs ten settings, most optional, and a call like `new Pizza(true, false, true, null, 2)` tells the reader nothing.
- You care about **how many** exist. You want exactly one logger, or a small set of database connections reused again and again, or a quick copy of an object that took a long time to set up.

**Creational patterns** are named, well-known answers to these three problems. Each one moves the decision "which class, built how, and how many" out of the code that uses the object and into one dedicated place.

### The picture to keep in your head

Think of a restaurant kitchen. You (the diner) are the **client**: the code that needs something. The dish you get is the **product**: the object being created. You care that it is "a pizza" (the **interface**, the promise of what it can do), not which cook made it or which supplier the flour came from (the **concrete class**, the real implementation).

- **Simple Factory**: you say "pizza" to the waiter and the kitchen decides how to make it. One function with a `switch` or a lookup map picks the class.
- **Factory Method**: every franchise branch follows the same ordering process, but each branch overrides one step, "make the signature dish". A base class calls an overridable `createX()` method, and subclasses decide.
- **Abstract Factory**: a themed menu. The Italian kitchen sends a matching starter, main and dessert; you cannot get a Japanese dessert by accident. One object creates a whole **family** of products that must match.
- **Builder**: building a burger at a counter. Bun? Patty? Cheese? You answer step by step, and only at the end do you receive one finished burger, checked for sense.
- **Prototype**: photocopying a form that is already half filled out instead of writing it again from scratch. You create by **cloning** an existing object.
- **Object Pool**: a stack of clean plates. Take one, use it, wash it, put it back.
- **Singleton**: the restaurant has exactly one head chef and everybody talks to the same person.
- **Dependency Injection (DI)**: the manager hands the chef the ingredients. The chef never walks to the market to pick a supplier, so you can test the chef with fake ingredients.

### Step by step: from a hard-wired class to an injected one

Take a tiny invoice checker that decides whether a bill is overdue. The first version builds what it needs itself:

```ts
class InvoiceService {
  isOverdue(due: Date) { return new Date() > due; } // reads the real clock
}
```

1. **Spot the hidden dependency.** `new Date()` reads the computer's real clock. A test written today that checks a due date of 2026-01-01 passes or fails depending on when it runs. You cannot control "now".
2. **Name what you need as an interface.** The service only needs "something that tells me the time":
   ```ts
   interface Clock { now(): Date }
   class SystemClock implements Clock { now() { return new Date(); } }
   ```
3. **Receive it instead of building it.** This is **constructor injection**, the most common form of DI:
   ```ts
   class InvoiceService {
     constructor(private readonly clock: Clock) {}
     isOverdue(due: Date) { return this.clock.now() > due; }
   }
   ```
4. **Wire the real thing once.** Near program start, in the **composition root** (the single place where the app connects its objects), write `new InvoiceService(new SystemClock())`.
5. **Wire a fake in tests.** Pass `{ now: () => new Date("2026-01-10") }`. Now `isOverdue(new Date("2026-01-01"))` always returns `true`, on any day and any machine.

| Version | Who picks the clock? | Can a test control "now"? |
| --- | --- | --- |
| Hard-wired | The service itself | No |
| Injected | The composition root (or the test) | Yes |

Nothing about the service's logic changed. Only *who creates the collaborator* moved, and that is the whole idea of this family.

### Picking the class at runtime: a factory

Now say a checkout must charge by card or by UPI depending on what the user chose. A **Simple Factory** is a function like `createPayment("upi")` that returns the right object behind a shared `PaymentMethod` interface. The checkout code only ever sees `pay(amountCents)`. If new payment types keep arriving, store the choices in a map (`"card"` to a function that makes a `CardPayment`, and so on) so adding a type means adding an entry rather than editing a growing `switch`. That keeps to the **Open/Closed Principle**: open to extension, closed to editing.

### Why Singleton is the one to be careful with

A Singleton makes its constructor private and hands out the same instance to everyone through something like `getInstance()`. It feels tidy, but it is a global variable with a nicer name. Tests start sharing its state, and the day you need two of them (two tenants, parallel tests) the design fights you. The usual better answer: create one instance in the composition root and inject it. You still have "only one", but as a choice made at wiring time, not a rule baked into the class. In Java or Go, a lazily created singleton also needs locking, or two threads may each create one.

### Two subtle details worth knowing early

- **Builders should check at the end.** The point of `build()` is to validate the whole object once (for example "a GET request cannot have a body") and then return something that cannot be changed. A builder that hands back half-built objects only moves the original mess.
- **Copies can be shallow or deep.** A **shallow copy** duplicates the outer object but still shares anything nested inside it, such as a list. Append to the copy's list and the original's list changes too. A **deep copy** duplicates everything. Prototype bugs almost always come from this.

### How to spot the need

- You cannot test a class without a real database, network or clock: inject that collaborator.
- A constructor call has more than about four arguments, several optional or easy to mix up: use a builder, or an options object in TypeScript or Python.
- The same `if type == ...` decides which class to create in several places: gather it into one factory.
- Several objects must always come from the same "family" (all dark theme, all one cloud vendor): consider an abstract factory.
- Creating the object is slow (opens a connection, loads data) and you make many: pool it or clone a template.
- If none of these apply, a plain `new` is right. Wrapping it in a factory adds files and no value.

## Core idea

### The problem creational patterns solve

Writing `new PostgresRepository(...)` directly inside business code welds that code to one concrete class. Three pains follow:

1. **Coupling**: you cannot swap the class (for a fake in tests, or another database) without editing the caller.
2. **Complex construction**: a class needs ten parameters, many optional, or a multi-step setup.
3. **Lifetime control**: you want exactly one instance, a pool of reusable instances, or a cheap copy of an expensive one.

Each creational pattern attacks one of these. The unifying principle is the **Dependency Inversion Principle** from [[solid-principles]]: depend on an abstraction (interface), let something else decide the concrete class.

Vocabulary used below: a **product** is the object being created; a **client** is the code that needs the product; a **concrete class** is a real implementation; an **interface** (or abstract class) is the contract clients depend on.

### Overview of the family

| Pattern | Intent in one line | Typical trigger |
| --- | --- | --- |
| Singleton | One instance, global access | Config, logger, connection pool manager |
| Simple Factory (idiom) | One function decides which class to build | `createPayment("card")` |
| Factory Method | Subclasses decide which class to build | Framework calls an overridable `createX()` |
| Abstract Factory | Build a family of related objects that must match | UI themes, cross-database drivers |
| Builder | Assemble a complex object step by step | Many optional fields, immutable objects |
| Prototype | Create by copying an existing object | Expensive setup, runtime-configured templates |
| Object Pool | Reuse expensive instances | DB connections, threads, buffers |
| Dependency Injection | Receive collaborators instead of building them | Almost every service class |

### Singleton

**What it is**: a class that allows only one instance and gives global access to it.

**How it works**: make the constructor private, keep the instance in a static field, expose `getInstance()`. In JavaScript and TypeScript the module system already caches modules, so exporting one object from a file is a singleton with no ceremony.

**Variants**:

- **Eager**: create at class load. Simple, thread safe, but pays startup cost even if unused.
- **Lazy**: create on first `getInstance()`. In multithreaded languages (Java, C++, Go) you need synchronisation, for example **double-checked locking** with a `volatile` field in Java, `sync.Once` in Go, or the initialiser-on-demand holder idiom. Python and Node are effectively single threaded for this, so lazy is trivial there.
- **Enum singleton** (Java): the JVM guarantees one instance and also protects against reflection and serialisation attacks.

**Example uses**: application configuration, a logger, an in-process cache.

**When to avoid**: a singleton is **global mutable state** with a nice name. It hides dependencies, makes unit tests share state, and breaks when you later need two instances (multi-tenant, parallel tests). Prefer creating one object at the **composition root** (the single place where the application wires objects together) and injecting it. This is "singleton as a lifetime" rather than "singleton as a pattern", and it is what DI containers do.

### Simple Factory (an idiom, not a GoF pattern)

A function or static method with a `switch` that returns the right implementation of an interface. It centralises the `new` calls so clients only know the interface.

It is the pattern you will write most often. Its weakness: adding a type means editing the switch, which violates the **Open/Closed Principle**. For a handful of stable types that is fine. If types keep growing, use a registry map (`Map<string, () => Product>`) so new types register themselves.

### Factory Method

**What it is**: a base class defines an abstract method `createProduct()` that subclasses override; the base class's own logic calls it without knowing the concrete type.

**How it works**: this is inheritance-based. The **creator** class has business logic (`processOrder()`) that needs a product; it calls `this.createPayment()`, and `CardCheckout` or `UpiCheckout` subclasses return the right one. Frameworks use this a lot: you override a hook and the framework calls it.

**Versus Simple Factory**: Simple Factory is one function with a switch; Factory Method pushes the decision into subclasses via polymorphism. In modern code with first-class functions, you often replace Factory Method with passing a factory function as a parameter.

**When to use**: a base class cannot anticipate the concrete class, and you want subclasses to decide.

### Abstract Factory

**What it is**: an interface with several creation methods, each producing one product in a **family**; concrete factories produce a consistent family.

**How it works**: a `UIFactory` has `createButton()` and `createCheckbox()`. `DarkFactory` returns dark variants of both; `LightFactory` returns light ones. The client holds a `UIFactory` and can never accidentally mix a dark button with a light checkbox. Real-world examples: JDBC-style database drivers (connection, statement, result set all from one vendor), cross-platform UI toolkits, cloud-provider SDK abstractions (storage + queue + secrets for AWS vs GCP).

**Trade-off**: adding a new product kind (`createSlider()`) forces changing every factory. Use it only when products genuinely must be used together.

### Builder

**What it is**: a separate object that constructs a complex product step by step, then returns the finished product with `build()`.

**Why**: avoids the **telescoping constructor** problem (`new Pizza(true, false, true, null, 2)` where nobody knows what each argument means) and lets you create **immutable** products with validation at the end.

**Variants**:

- **Fluent builder**: each setter returns `this` so calls chain. Most common (`HttpRequest.builder().url(...).header(...).build()`).
- **Director + builder** (classic GoF): a **director** class knows the recipe (`makeVegPizza`) and drives any builder. Rare outside document converters and compilers.
- **Step builder**: types force an order (`withUrl()` returns an interface that only has `withMethod()`), so invalid states cannot compile.
- **Options object** (JS/TS/Python idiom): pass a single object or keyword arguments. Often replaces a builder entirely in languages with named parameters.

**When to use**: more than about four parameters with several optional, or construction needing validation across fields.

### Prototype

**What it is**: create new objects by cloning an existing instance instead of calling a constructor.

**How it works**: the object exposes `clone()`. The central subtlety is **shallow vs deep copy**: a shallow copy shares nested objects with the original (mutating one changes both); a deep copy duplicates everything. JavaScript has `structuredClone(obj)` for deep copies (no functions, no class prototypes preserved). Python has `copy.copy` and `copy.deepcopy`.

**Example uses**: game enemies cloned from a configured template, document templates, test fixtures, a registry of pre-configured objects ("prototype registry") where users duplicate a shape in a drawing app.

**When to use**: building from scratch is expensive (loads data, calls network) or the class to instantiate is only known at runtime.

### Object Pool

**What it is**: keep a set of initialised, reusable objects; clients **borrow** and **return** them instead of creating and destroying.

**How it works**: a pool holds idle instances, hands one out, and takes it back. Real examples: database connection pools (HikariCP, pgbouncer, see [[backend/databases-relational]]), thread pools, buffer pools. Key concerns are pool size, borrow timeout, **resetting state** before reuse, and leaking (forgetting to return). Pools only pay off when creation is truly expensive.

### Dependency Injection

**What it is**: a class receives its collaborators from outside instead of building or looking them up itself. It is a creational technique in the sense that *someone else* does the creating, and it is the single most valuable idea on this page.

**Types of injection**:

| Type | How | Pros | Cons |
| --- | --- | --- | --- |
| Constructor injection | Dependencies are constructor parameters | Object always valid, immutable fields, obvious dependencies | Long parameter lists reveal a class doing too much |
| Setter / property injection | Call `setX()` after construction | Allows optional dependencies and cycles | Object can be used half-configured |
| Interface injection | Dependency implements an `inject(x)` interface | Explicit contract | Rare, verbose, framework specific |
| Method injection | Pass the dependency as an argument to the one method that needs it | Smallest scope | Repeats at each call |

**Related terms**:

- **Inversion of Control (IoC)**: the umbrella idea that a framework calls your code rather than you calling it. DI is one form.
- **DI container** (Spring, NestJS, Guice, .NET `IServiceProvider`): builds the object graph from registrations and manages **lifetimes**: transient (new each time), scoped (one per request) and singleton (one per app).
- **Composition root**: one place near program start where the whole graph is wired.
- **Service Locator**: classes ask a global registry (`Locator.get(Db)`). It works but hides dependencies, which makes it an anti-pattern for most teams.
- **Manual DI** ("pure DI"): write the wiring yourself. For small apps this is clearer than any container.

### Choosing a creational pattern

```mermaid
flowchart TD
  A["Need to create objects"] --> B{"Need exactly one shared instance?"}
  B -- yes --> C["Inject one instance from the composition root. Singleton only if truly unavoidable"]
  B -- no --> D{"Many optional fields or steps?"}
  D -- yes --> E["Builder or options object"]
  D -- no --> F{"Must produce matching families?"}
  F -- yes --> G["Abstract Factory"]
  F -- no --> H{"Type chosen at runtime?"}
  H -- yes --> I["Simple Factory or Factory Method"]
  H -- no --> J{"Expensive to create?"}
  J -- yes --> K["Prototype or Object Pool"]
  J -- no --> L["Plain constructor"]
```

## Example

### 1. Simple factory with a registry (TypeScript)

```ts
interface PaymentMethod {
  pay(amountCents: number): string;
}

class CardPayment implements PaymentMethod {
  pay(amountCents: number) { return `card charged ${amountCents}`; }
}
class UpiPayment implements PaymentMethod {
  pay(amountCents: number) { return `upi charged ${amountCents}`; }
}

// Registry: new methods register themselves, no switch to edit (Open/Closed).
const registry = new Map<string, () => PaymentMethod>([
  ["card", () => new CardPayment()],
  ["upi", () => new UpiPayment()],
]);

function createPayment(kind: string): PaymentMethod {
  const make = registry.get(kind);
  if (!make) throw new Error(`unknown payment kind: ${kind}`);
  return make();
}

console.log(createPayment("upi").pay(1500));
// -> upi charged 1500
```

### 2. Fluent builder with validation (TypeScript)

```ts
class HttpRequest {
  private constructor(
    readonly url: string,
    readonly method: "GET" | "POST",
    readonly headers: Readonly<Record<string, string>>,
    readonly body?: string,
  ) {}

  static builder() { return new HttpRequestBuilder(); }

  // Only the builder in the same file can call the private constructor via this helper.
  static _create(...a: ConstructorParameters<typeof HttpRequest>) { return new HttpRequest(...a); }
}

class HttpRequestBuilder {
  private url = "";
  private method: "GET" | "POST" = "GET";
  private headers: Record<string, string> = {};
  private body?: string;

  withUrl(u: string) { this.url = u; return this; }
  withMethod(m: "GET" | "POST") { this.method = m; return this; }
  header(k: string, v: string) { this.headers[k] = v; return this; }
  withBody(b: string) { this.body = b; return this; }

  build(): HttpRequest {
    if (!this.url) throw new Error("url is required");           // validation happens once, at the end
    if (this.method === "GET" && this.body) throw new Error("GET cannot have a body");
    return HttpRequest._create(this.url, this.method, { ...this.headers }, this.body);
  }
}

const req = HttpRequest.builder()
  .withUrl("https://api.example.com/orders")
  .withMethod("POST")
  .header("Content-Type", "application/json")
  .withBody('{"item":"book"}')
  .build();
console.log(req.method, req.url);
// -> POST https://api.example.com/orders
```

### 3. Prototype: shallow vs deep copy (Python)

```python
import copy

class Enemy:
    def __init__(self, name, hp, loot):
        self.name, self.hp, self.loot = name, hp, loot   # loot is a list (mutable, nested)

    def clone(self, deep=True):
        return copy.deepcopy(self) if deep else copy.copy(self)

template = Enemy("goblin", 30, ["coin"])
shallow = template.clone(deep=False)
deep = template.clone(deep=True)

shallow.loot.append("sword")     # mutates the list shared with template!
print(template.loot)             # ['coin', 'sword']  <- surprise
print(deep.loot is template.loot)  # False: deep copy owns its own list
```

### 4. Dependency injection with a fake in tests (TypeScript)

```ts
interface Clock { now(): Date }
class SystemClock implements Clock { now() { return new Date(); } }

class InvoiceService {
  constructor(private readonly clock: Clock) {}      // constructor injection
  isOverdue(due: Date) { return this.clock.now() > due; }
}

// Production wiring (composition root)
const service = new InvoiceService(new SystemClock());

// Test: deterministic fake, no mocking library, no real time
const fixed: Clock = { now: () => new Date("2026-01-10") };
const testSvc = new InvoiceService(fixed);
console.log(testSvc.isOverdue(new Date("2026-01-01")));
// -> true
```

### Comparison across the family

| Pattern | Mechanism | Decision made | Adds a class per variant? | Main risk |
| --- | --- | --- | --- | --- |
| Singleton | static instance | none, restricts count | No | Hidden global state |
| Simple Factory | function with switch/map | which concrete class | No | Switch grows |
| Factory Method | inheritance | subclass picks class | Yes (creator subclass) | Parallel class hierarchies |
| Abstract Factory | object composition | which family | Yes (factory per family) | Hard to add new product kinds |
| Builder | step-by-step object | which parts and values | No | Boilerplate, duplicated fields |
| Prototype | clone | copy from template | No | Shallow copy bugs, cyclic refs |
| Object Pool | reuse | borrow or create | No | Leaks, stale state |
| DI | external wiring | who creates | No | Over-abstraction, container magic |

## Pitfalls

- **Singleton as a global variable**: tests leak state into each other and parallel test runs fail. Inject a shared instance instead, and give it a `reset()` only if you must.
- **Lazy singleton races**: in Java or Go, an unsynchronised `if (instance == null)` can create two instances. Use `sync.Once`, a holder class, or an enum.
- **Pattern for its own sake**: wrapping `new User()` in `UserFactory.createUser()` with no variation adds files and zero value. Introduce a factory when there are at least two real variants or when construction is non-trivial.
- **Builder that does not validate**: a builder that happily returns a half-built object just moves the telescoping problem. Validate in `build()` and make the product immutable.
- **Shallow clone surprises**: prototype copies that share nested arrays or maps cause spooky mutations. Decide deep or shallow per field, and watch for cyclic references (`structuredClone` handles cycles; naive recursion does not).
- **Service Locator disguised as DI**: passing the whole container into classes and calling `container.get()` brings back hidden dependencies. Inject only what the class uses.
- **Pools that never reset state**: a recycled connection with an open transaction or leftover session variables causes cross-request bugs. Reset on return and add a borrow timeout.
- **Constructor over-injection**: seven or more constructor parameters usually mean the class violates the Single Responsibility Principle. Split it, do not hide it behind setter injection.

> **Note:** In an interview, say when you would *not* use a pattern. "A singleton here is global state; I would create it once in main and inject it" is a stronger answer than reciting the GoF definition.

## Revision questions

<details>
<summary>What is the difference between Factory Method and Abstract Factory?</summary>

Factory Method is one overridable method in a class hierarchy: a subclass decides which single product to create. Abstract Factory is an interface with several creation methods that returns a whole family of related products (dark button plus dark checkbox), so the client cannot mix families. Factory Method uses inheritance; Abstract Factory uses composition (you pass in a factory object).

</details>

<details>
<summary>Why is Singleton often called an anti-pattern, and what do you do instead?</summary>

It is global mutable state: it hides dependencies, couples every caller to the concrete class, and makes tests share state. Instead, create one instance at the composition root and inject it, or let a DI container manage a singleton lifetime. The class itself is then a normal class that does not enforce its own uniqueness.

</details>

<details>
<summary>How would you make a lazy Singleton thread safe in Java or Go?</summary>

Java: use an enum singleton, the initialisation-on-demand holder idiom (a static nested class holds the instance and the JVM guarantees safe lazy initialisation), or double-checked locking with a `volatile` field. Go: use `sync.Once` so the initialiser runs exactly once even with concurrent callers. Without these, two threads can both see null and create two instances.

</details>

<details>
<summary>When is the Builder pattern better than a constructor with optional parameters?</summary>

When there are many optional or related parameters, when parameters of the same type are easily mixed up, or when the object must be validated as a whole and then be immutable. Languages with named and default arguments (Python, Kotlin) or TypeScript options objects often make a full builder unnecessary.

</details>

<details>
<summary>Explain shallow versus deep copy in the Prototype pattern and give a bug it causes.</summary>

A shallow copy duplicates the object but its nested references still point to the same inner objects; a deep copy recursively duplicates them. With a shallow clone of an enemy template, appending to the clone's `loot` list also changes the template's list. Use deep copy (or immutable nested data) for anything the clone may mutate.

</details>

<details>
<summary>What are the types of dependency injection and which do you prefer?</summary>

Constructor, setter (property), interface and method injection. Constructor injection is the default: dependencies are explicit, required, and the object is fully valid after construction. Setter injection is for genuinely optional dependencies; method injection for per-call values. A container is optional; manual wiring in a composition root is fine for small apps.

</details>

## Related

- [[solid-principles]] for the Dependency Inversion and Open/Closed ideas behind these patterns
- [[oop-principles]] for the encapsulation and polymorphism they rely on
- [[design-patterns-structural]] for the next pattern family
- [[design-patterns-behavioral]] for patterns about interaction between objects
- [[low-level-design]] for how patterns fit into an LLD interview
- [[lld-parking-lot]] for a worked design that uses a factory and a strategy
- [[backend/architecture-styles]] for where DI and composition roots sit in larger systems
