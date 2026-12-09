---
title: "Low-level design (LLD) interviews"
summary: "A repeatable method for object-oriented design rounds: clarify requirements, find entities, draw a UML class diagram, apply patterns, write code, and discuss extensions and concurrency. Includes all UML relationship types."
parent: null
order: 50
level: intermediate
tags: [lld, oop, design-patterns, interview]
updated: 2026-12-09
sources:
  - https://www.uml-diagrams.org/class-diagrams-overview.html
  - https://mermaid.js.org/syntax/classDiagram.html
  - https://refactoring.guru/design-patterns
  - https://martinfowler.com/books/uml-distilled.html
---

## TL;DR

A **low-level design (LLD)** round asks you to design the classes, interfaces and interactions for a small system (parking lot, elevator, chess, ATM) and write clean code for the core. Follow a fixed routine: clarify requirements, list entities and relationships, sketch a **UML class diagram**, choose patterns only where they pay off, code the main flows, then discuss extensibility and concurrency. Interviewers grade structure, naming, [[solid-principles]] and your reasoning, not a perfect diagram.

## Explained simply

### The problem, before any jargon

In a low-level design (LLD) interview you get a small, familiar system, such as a parking lot, an elevator or an ATM. You are not asked how to scale it to millions of users. You are asked: "Which classes would you create, what does each one do, and how do they work together? Then write the core of it."

People fail this round in predictable ways. They start typing code before they understand what is being asked. They create one giant class that does everything. Or they sprinkle design pattern names with no reason. The fix is a repeatable routine, and a small amount of drawing notation to explain your classes.

### The picture to keep in your head

Planning a design is like planning a **house before building it**.

1. You ask the family what they need (**requirements**).
2. You list the kinds of room (**entities**, the things in the problem).
3. You decide which rooms connect (**relationships**).
4. You draw the floor plan (**class diagram**).
5. You pick standard fixtures from a catalogue only where they fit (**design patterns**).
6. You build one room completely, so there is proof it works (**code the core flow**).
7. You ask "what if there is a third child, or a power cut?" (**extensions and concurrency**).

Where the picture breaks: a house plan is mostly fixed, while software must keep changing. That is why the interviewer cares about extension questions at the end.

**Low-level design** zooms inside one program: classes, methods, interfaces. **High-level design** (system design) is about whole machines: services, databases, queues. Different questions, different answers.

### Step by step: designing a tiny notification service

Prompt: "Send a message to a user by email or SMS."

1. **Clarify.** Ask: who uses it? Can users choose channels? Will more channels come (push)? Should failures be retried? In memory only? Write down the assumptions: users choose preferred channels, more channels will come, retry on failure, one process.
2. **Find the nouns.** `User`, `Notification`, `Channel`, `NotificationService`. Underline the verbs too: *send* and *retry* become methods.
3. **Spot the part that varies.** The way you send (email vs SMS vs push) varies, but "loop over a user's channels and retry" does not. Put the varying part behind an **interface** (`Channel` with a `send` method). That is the **Strategy pattern**: you justify it by naming the force, "new channels will arrive and I do not want to edit the service each time".
4. **Draw the classes.** `EmailChannel` and `SmsChannel` implement `Channel`. `NotificationService` holds a map from channel type to `Channel`. `User` has a list of preferred channel types.
5. **Code the core flow.** Interface first, then the two channels, then the service with a retry loop. The service is given its channels through its constructor, so a test can pass in fakes.
6. **Run one scenario.** `notify(user u1 with ["email","sms"], "Your order shipped")` prints one email line and one sms line.
7. **Extension talk.** Add `PushChannel` by writing one new class. Move retry into a `RetryingChannel` wrapper. Make sending asynchronous with a queue. Persist notifications for audit.

### Reading a class diagram (UML)

**UML** is a standard drawing notation. A class box has a name, **attributes** (fields) and **operations** (methods). Visibility markers: `+` public, `-` private. The relationship between boxes is what trips people up. From weakest to strongest:

- **Dependency** (dashed arrow): "uses temporarily", such as a method parameter.
- **Association** (solid line): "knows about" through a field.
- **Aggregation** (hollow diamond): whole and parts, but the parts can live alone. A team has players.
- **Composition** (filled diamond): whole and parts, and the parts die with the whole. A house has rooms.
- **Inheritance** (solid line with hollow triangle): "is a", one class extends another.
- **Realisation** (dashed line with hollow triangle): a class implements an interface.

A quick test for aggregation versus composition: if you delete the whole, does the part still make sense? If not, it is composition. Numbers on the lines (multiplicity), like `1` and `1..*`, say how many.

### Rules of thumb that score well

- Use **enums** for fixed sets (vehicle types), and use an interface when each value needs different behaviour.
- Entities hold state, services hold behaviour. Prefer "tell, don't ask": call `spot.park(vehicle)` rather than poking the spot's fields from outside.
- Prefer composition (has-a) over inheritance (is-a) unless it is a true is-a.
- Avoid the God class (one class with 40 methods) and the opposite, a pile of tiny classes with no behaviour.
- When the prompt says "multiple users at once", there is shared state. Name the **race condition** (two threads read and write shared data and the result depends on timing) and show where the lock or atomic operation goes. See [[lld-movie-ticket-booking]].

### How you will use this

- Open the round with a 45-second plan: "I will confirm requirements, list entities, draw classes, code the core flow, then discuss extensions." Interviewers score that structure.
- Protect this order if time runs short: requirements, entities, class diagram, one working flow. Extensions can be discussed aloud, a missing flow cannot.
- Every pattern you name needs the reason: "Strategy, because fee rules vary". A pattern with no force behind it reads as memorising.
- Practise on the standard problems: [[lld-parking-lot]], [[lld-elevator-system]], [[lld-movie-ticket-booking]]. Use [[solid-principles]] as your checklist when judging your own design.

## Core idea

### LLD versus HLD

**High-level design (HLD)**, or system design, chooses services, databases, queues and scaling (see [[system-design/system-design-interview]]). **Low-level design** zooms inside one service: classes, methods, interfaces, relationships, and sometimes the schema. An HLD answer is boxes and arrows across machines; an LLD answer is a class diagram and working code in one process.

| Aspect | HLD | LLD |
| --- | --- | --- |
| Unit | Services, databases, caches | Classes, interfaces, methods |
| Concerns | Scale, availability, latency | Cohesion, coupling, extensibility |
| Output | Architecture diagram, estimates | Class diagram, code, patterns |
| Typical prompt | Design Twitter | Design a parking lot |

### The seven-step method

1. **Clarify requirements (5 minutes).** Ask about actors (who uses it), core use cases, scale of the in-memory model, and what is out of scope. Separate **functional requirements** (what it does) from **non-functional** (concurrency, extensibility, performance). State assumptions aloud.
2. **Identify entities (nouns).** Underline nouns in the requirements: `Vehicle`, `Spot`, `Ticket`, `Gate`. Nouns become classes or enums; verbs (park, unpark, pay) become methods or services.
3. **Define responsibilities and relationships.** Give each class one reason to change (Single Responsibility). Decide whether a relationship is **is-a** (inheritance), **has-a** (composition/aggregation) or **uses** (dependency).
4. **Draw the class diagram.** Boxes with fields and methods, arrows with the right relationship type and multiplicity. Keep it small enough to fit on a whiteboard.
5. **Pick patterns deliberately.** Name the pattern *and the force that justified it*: "fee calculation varies, so Strategy". See [[design-patterns-creational]], [[design-patterns-structural]], [[design-patterns-behavioral]].
6. **Write code for the core flow.** Interfaces first, then the main service class, then one end-to-end scenario. Use meaningful names, small methods, no god classes.
7. **Discuss extensions and edge cases.** New vehicle types, pricing rules, concurrency, persistence, failure cases, testing.

```mermaid
flowchart LR
  A["Clarify requirements"] --> B["Find entities and enums"]
  B --> C["Assign responsibilities"]
  C --> D["Class diagram"]
  D --> E["Choose patterns"]
  E --> F["Code core flow"]
  F --> G["Extensions and concurrency"]
  G -.-> A
```

### UML class diagram basics

**UML (Unified Modeling Language)** is a standard notation. For LLD you mostly need the **class diagram**.

A class box has three compartments: name, **attributes** (fields), **operations** (methods). Visibility markers: `+` public, `-` private, `#` protected, `~` package. Mark interfaces with `<<interface>>` and abstract classes in italics or `<<abstract>>`. Enums use `<<enumeration>>`.

**Relationships** (weakest to strongest coupling):

| Relationship | Meaning | Arrow style | Lifetime link | Example |
| --- | --- | --- | --- | --- |
| Dependency | "uses" temporarily (parameter, local variable) | dashed arrow | none | `ReportPrinter` uses `Report` |
| Association | long-term "knows about" via a field | solid line | independent | `Teacher` and `Student` |
| Aggregation | whole-part, parts can exist alone | hollow diamond at whole | parts outlive whole | `Team` has `Player`s |
| Composition | whole-part, parts die with whole | filled diamond at whole | owned | `House` has `Room`s |
| Inheritance (generalisation) | is-a, extends a class | solid line, hollow triangle | n/a | `Car` extends `Vehicle` |
| Realisation | implements an interface | dashed line, hollow triangle | n/a | `CardPayment` implements `Payment` |

**Multiplicity** labels how many: `1`, `0..1`, `*` or `0..*`, `1..*`. Example: one `Floor` has `1..*` `Spot`s.

Mermaid syntax cheat sheet for these:

```mermaid
classDiagram
  class Vehicle {
    <<abstract>>
    -String plate
    +getType() VehicleType
  }
  class Car
  class Garage {
    -List~Vehicle~ vehicles
  }
  class Engine
  class Payment {
    <<interface>>
    +pay(amount) bool
  }
  class CardPayment
  Vehicle <|-- Car : inheritance
  Payment <|.. CardPayment : realisation
  Garage o-- Vehicle : aggregation
  Car *-- Engine : composition
  Garage --> Payment : association
  Garage ..> Car : dependency
```

Other UML diagram types worth recognising in interviews: **sequence diagram** (messages over time between objects), **state diagram** (lifecycle of one object, ideal for elevators and orders), **use case diagram** (actors and goals), **activity diagram** (flowchart of a process), and **component/deployment diagrams** (HLD level). In LLD rounds the class diagram plus an optional sequence or state diagram is enough.

### Choosing entities and responsibilities

Rules of thumb that interviewers reward:

- **Enums for fixed sets** (`VehicleType`, `SpotType`, `Status`) instead of strings.
- **Interfaces at variation points** (payment, pricing, allocation). Concrete classes elsewhere.
- **Entities hold state; services hold behaviour.** `ParkingSpot` knows if it is free; `ParkingService` coordinates assignment.
- **Tell, don't ask.** Prefer `spot.park(vehicle)` over reading spot fields and mutating them from outside.
- **Prefer composition over inheritance**; use inheritance only for true is-a.
- **Avoid God classes** (`ParkingLotManager` with 40 methods) and **anemic models** (all data, no behaviour) alike.
- **Immutable value objects** (`Money`, `TimeRange`) avoid bugs and ease concurrency.

### Typical pattern map for common LLD problems

| Problem | Likely patterns | Key design question |
| --- | --- | --- |
| Parking lot | Strategy (fee, spot allocation), Factory (vehicle/spot), Singleton-as-injected service | How to find the nearest free spot? |
| Elevator | State, Strategy (scheduling), Observer | Which elevator serves a request? |
| Movie ticket booking | Strategy, Observer, locking | How to avoid double booking? |
| Chess / Tic-tac-toe | Template Method, Command (moves, undo), State | How are rules and turns modelled? |
| ATM | State, Chain of Responsibility (cash notes), Command | What happens when cash runs out mid-transaction? |
| Vending machine | State, Strategy | Which transitions are valid? |
| Splitwise | Strategy (split types), Observer | How to simplify debts? |
| Rate limiter / LRU cache | Strategy, Decorator, data structures | What is O(1)? |
| Logger framework | Chain of Responsibility, Singleton, Strategy | How are levels and sinks decoupled? |
| Notification service | Observer, Strategy, Decorator | How to add a channel without editing core? |

### Concurrency in LLD

Most LLD prompts say "multiple users at once". Know the vocabulary: a **race condition** happens when two threads read and write shared state and the result depends on timing; a **critical section** is code that must run by one thread at a time; a **lock** (mutex) serialises access; **optimistic locking** uses a version number and retries on conflict; **atomic operations** do a read-modify-write indivisibly. In examples: guard "claim the last free spot" with a lock per spot or an atomic compare-and-set, never "check then act" without protection. See [[concurrency-concepts]] and [[lld-movie-ticket-booking]].

### What interviewers score

```mermaid
flowchart TD
  S["Score"] --> R["Requirements clarity"]
  S --> M["Domain modelling"]
  S --> P["Principles and patterns used with reasons"]
  S --> C["Clean working code"]
  S --> X["Extensibility and edge cases"]
  S --> T["Communication"]
```

## Example

### Worked mini-design: a notification service

**Step 1, requirements (asked and assumed)**: send a message to a user over email or SMS; users choose preferred channels; more channels (push) will come; sending can fail and should be retried; in-memory only; single process.

**Step 2, nouns**: `User`, `Notification`, `Channel`, `NotificationService`, `ChannelType`.

**Step 3 and 5, relationships and patterns**: `Channel` is an interface (**Strategy**) so new channels need no change in the service (Open/Closed). `NotificationService` depends on the interface (Dependency Inversion) and receives channels by constructor injection.

```mermaid
classDiagram
  class Channel {
    <<interface>>
    +send(user, message) bool
  }
  class EmailChannel
  class SmsChannel
  class NotificationService {
    -Map~ChannelType, Channel~ channels
    +notify(user, message) void
  }
  class User {
    +String id
    +ChannelType[] preferred
  }
  Channel <|.. EmailChannel
  Channel <|.. SmsChannel
  NotificationService o-- Channel
  NotificationService ..> User
```

**Step 6, code (TypeScript)**:

```ts
type ChannelType = "email" | "sms";

interface Channel { send(userId: string, message: string): boolean }

class EmailChannel implements Channel {
  send(userId: string, message: string) { console.log(`email to ${userId}: ${message}`); return true; }
}
class SmsChannel implements Channel {
  send(userId: string, message: string) { console.log(`sms to ${userId}: ${message}`); return true; }
}

class User { constructor(readonly id: string, readonly preferred: ChannelType[]) {} }

class NotificationService {
  constructor(private readonly channels: Map<ChannelType, Channel>, private readonly maxRetries = 2) {}

  notify(user: User, message: string): void {
    for (const type of user.preferred) {
      const channel = this.channels.get(type);
      if (!channel) continue;                                  // unknown channel: skip, do not crash
      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        if (channel.send(user.id, message)) break;             // retry on failure
      }
    }
  }
}

const svc = new NotificationService(new Map<ChannelType, Channel>([
  ["email", new EmailChannel()], ["sms", new SmsChannel()],
]));
svc.notify(new User("u1", ["email", "sms"]), "Your order shipped");
// email to u1: Your order shipped
// sms to u1: Your order shipped
```

**Step 7, extension talk**: add `PushChannel` by implementing the interface and registering it; add a `RetryingChannel` decorator to move retry logic out of the service; make `notify` asynchronous with a queue; add an `Observer` so order events trigger notifications; persist notifications for audit.

### How to talk during the round

A good opening script (about 45 seconds): "I will first confirm the requirements, then list entities, then draw the class diagram, then code the core flow, and finish with extensions. Is that fine?" Then keep narrating decisions as trade-offs: "I made `Channel` an interface because we expect new channels; otherwise a plain function would do."

### Comparison: inheritance versus composition choices

| Choice | Use when | Avoid when |
| --- | --- | --- |
| Inheritance | True is-a, shared behaviour, stable hierarchy | Only reusing code, or hierarchy depth over about 3 |
| Interface plus composition | Behaviour varies, runtime swap, easy testing | Only one implementation will ever exist |
| Enum | Closed set, no behaviour per value | Each value needs different logic (use polymorphism) |
| Strategy object | Algorithm varies | One trivial branch |
| State pattern | Behaviour changes by lifecycle state | Two states and one flag |

## Pitfalls

- **Starting to code before clarifying**: the first five minutes of questions are scored. Silent coding often solves the wrong problem.
- **Pattern name-dropping**: forcing Factory, Observer and Singleton into a design with no force behind them reads as memorisation. Justify each with the change it enables.
- **Class explosion or God class**: either extreme loses marks. Aim for classes with one reason to change and roughly 5 to 10 entities.
- **Wrong relationship arrows**: confusing aggregation with composition, or inheritance with realisation, is a common slip. Know the lifetime test: if the part dies with the whole, it is composition.
- **Ignoring concurrency when prompted**: "multiple users" means shared mutable state. Show where the lock or atomic operation goes.
- **No end-to-end scenario**: finish by running one scenario through your code (park a car, then unpark and pay) to show the pieces connect.
- **Using strings and `if/else` for types**: use enums and polymorphism; it also signals you know the Open/Closed Principle.
- **Over-engineering persistence**: unless asked, keep it in memory behind a repository interface, and say you would swap in a database.

> **Note:** If time is short, protect this order: requirements, entities, class diagram, one working flow. Extensions can be discussed verbally, but a missing flow cannot.

## Revision questions

<details>
<summary>What steps do you follow in an LLD interview?</summary>

Clarify requirements and state assumptions; identify entities from the nouns; assign responsibilities and relationships; draw a class diagram; choose patterns with explicit justification; code the core flow with interfaces first; run an end-to-end scenario; then discuss extensibility, concurrency and testing.

</details>

<details>
<summary>What is the difference between aggregation and composition in UML?</summary>

Both are whole-part relationships. In aggregation (hollow diamond) the part can exist independently of the whole, like players and a team. In composition (filled diamond) the part's lifetime is owned by the whole and ends when the whole is destroyed, like rooms in a house or line items in an order.

</details>

<details>
<summary>How do association, dependency and realisation differ?</summary>

Association is a lasting relationship held through a field (a `Student` has a list of `Course`). Dependency is a temporary use, such as a parameter or local variable, drawn with a dashed arrow. Realisation is a class implementing an interface, drawn with a dashed line and a hollow triangle. Inheritance is the solid-line counterpart for extending a class.

</details>

<details>
<summary>How do you decide between an interface and an enum for a "type" in your design?</summary>

If the values are just labels with no differing behaviour, an enum is enough. If each value needs different logic (different fee, different movement rules), model them as implementations of an interface so adding one does not require editing a switch statement, which follows the Open/Closed Principle.

</details>

<details>
<summary>An interviewer says "now make it thread safe". What do you do?</summary>

Identify shared mutable state and the check-then-act sequences on it. Protect critical sections with a lock (per resource rather than one global lock to keep throughput), use atomic operations or compare-and-set for single fields, or use optimistic versioning with retries. Prefer immutable value objects, keep lock scope small, and avoid calling unknown code while holding a lock to prevent deadlocks.

</details>

<details>
<summary>How is LLD different from system design, and when do they overlap?</summary>

System design picks services, storage and scaling approaches; LLD designs classes and interfaces inside one service. They overlap at the service boundary: a repository interface in LLD maps to a database choice in HLD, and an Observer in LLD maps to a message queue in HLD. Senior candidates move between both levels.

</details>

## Related

- [[lld-parking-lot]] for a complete worked design with code
- [[lld-elevator-system]] for state machines and scheduling strategies
- [[lld-movie-ticket-booking]] for concurrency on shared resources
- [[oop-principles]] for encapsulation, inheritance and polymorphism
- [[solid-principles]] for the guidelines used to judge a design
- [[design-patterns-behavioral]] for Strategy, State and Observer
- [[concurrency-concepts]] for locks, races and atomics
- [[swe-interview-prep]] for how LLD fits in the overall interview loop
