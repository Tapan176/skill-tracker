---
title: "Behavioural design patterns"
summary: "Patterns for how objects communicate and share responsibility: all eleven GoF patterns (strategy, observer, command, state, template method, iterator, chain of responsibility, mediator, memento, visitor, interpreter) with code."
parent: null
order: 40
level: intermediate
tags: [design-patterns, oop, lld]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/behavioral-patterns
  - https://www.oreilly.com/library/view/design-patterns-elements/0201633612/
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols
  - https://docs.python.org/3/library/collections.abc.html
---

## TL;DR

**Behavioural patterns** describe how objects interact and divide responsibility, so behaviour can change without rewriting the callers. The eleven classic ones are **Strategy**, **Observer**, **Command**, **State**, **Template Method**, **Iterator**, **Chain of Responsibility**, **Mediator**, **Memento**, **Visitor** and **Interpreter**. The most common in interviews and real code are Strategy, Observer, State, Command and Chain of Responsibility.

## Explained simply

### The problem, before any jargon

Picture a parking garage app. On day one there is one way to charge: 20 per hour. Then the owner adds a flat day rate, then a member discount, then a weekend price. Each time, a developer opens the same function and adds another `if`. Soon the same `if (type === ...)` chain appears in five places, every new rule risks breaking an old one, and nobody dares touch the file.

The same kind of mess appears whenever objects need to talk to each other: a price change must update three screens, an editor needs undo, a request must pass through login checks and logging before it reaches the real code. Written by hand, each of these turns into tangled calls where every object knows too much about every other object.

**Behavioural design patterns** are eleven named, proven ways to organise that communication. They come from the 1994 "Gang of Four" (GoF) book. Each one answers a recurring question of the form "who decides what happens, and who needs to know about it?" Their shared goal: let you add or change behaviour by **adding** a new piece, not by **editing** a growing pile of conditions.

### The picture to keep in your head

Think of a restaurant kitchen that runs smoothly because everyone follows a few rules about who talks to whom.

- The head chef does not care *how* a sauce is made, only that "the sauce station" makes one. Swap the cook, keep the station. That is **Strategy**: the object that needs the work (the **context**) holds a replaceable worker behind a fixed **interface** (a promise of which methods exist, such as `fee(hours)`).
- An order slip carries everything needed to cook a dish. It can wait in a queue, be logged or be torn up. That is **Command**: a request turned into an object.
- When a dish is ready, a bell rings and every waiter who cares hears it. The kitchen does not keep track of which waiters are listening. That is **Observer**: a **subject** keeps a list of **observers** (subscribers) and notifies all of them on a change.
- A complaint goes to the waiter, then the manager, then the owner, until someone deals with it. That is **Chain of Responsibility**: a request passes along a line of **handlers**.
- The kitchen behaves differently when it is "open", "closing" or "closed", and the same request ("one burger") gets a different answer in each mode. That is **State**.

Two ideas sit underneath all of them. **Polymorphism** means many different classes can stand behind one interface, so the caller treats them the same. **Delegation** means one object hands a job to another instead of doing it itself. Every behavioural pattern is a particular arrangement of those two moves.

### Step by step: replacing an `if` chain with Strategy

Start with the parking fee. A `Ticket` needs a price for a number of hours. Instead of an `if` inside `Ticket`, define an interface `FeeStrategy` with one method, `fee(hours)`, and two implementations:

- `HourlyFee(20)`: round the hours up, multiply by 20.
- `FlatDayFee(100, 6)`: if you stayed 6 hours or more, pay 100; otherwise round up and pay 10 per hour.

The ticket just holds "some strategy" and calls `strategy.fee(hours)`.

1. Create a ticket with `HourlyFee(20)`.
2. Ask for the total for 2.5 hours. The ticket forwards to the strategy (delegation).
3. The strategy rounds 2.5 up to 3 and computes 3 × 20 = **60**.
4. Swap in `FlatDayFee(100, 6)` with one line, `setStrategy(...)`. The ticket's code has not changed.
5. Ask for 8 hours. 8 is at least 6, so the answer is **100**.
6. Ask the same strategy for 4 hours: 4 is under 6, so 4 × 10 = **40**.

| Call | Strategy in use | Rule applied | Result |
| --- | --- | --- | --- |
| total(2.5) | HourlyFee(20) | ceil(2.5) = 3, 3 × 20 | 60 |
| total(8) | FlatDayFee(100, 6) | 8 ≥ 6, flat | 100 |
| total(4) | FlatDayFee(100, 6) | 4 < 6, 4 × 10 | 40 |

Adding a member discount next month means writing one new class. Nothing that already works is opened again. That is the payoff every behavioural pattern is chasing.

### The eleven patterns in one sentence each

- **Strategy**: swap a whole algorithm at runtime by passing a different object (or just a function).
- **Observer**: one object announces changes; any number of listeners react, and the announcer does not know who they are.
- **Command**: wrap "do this, to that, with these arguments" in an object so it can be queued, retried, logged or undone.
- **State**: give each mode of an object its own class; the object hands every call to its current mode, and modes switch themselves.
- **Template Method**: a base class fixes the order of steps (read, transform, write) and subclasses fill in individual steps.
- **Iterator**: walk through a collection one item at a time without knowing whether it is an array, a tree or a database cursor.
- **Chain of Responsibility**: pass a request through a line of handlers, each of which may handle it, change it, or pass it on.
- **Mediator**: objects talk to one central coordinator instead of to each other, like planes talking only to the control tower.
- **Memento**: take a sealed snapshot of an object's state so you can restore it later (a save-game slot).
- **Visitor**: add new operations over a fixed set of types (for example, "compute area" over circles and squares) without editing those types.
- **Interpreter**: represent a tiny language as one class per grammar rule and evaluate it by walking the resulting tree.

### The pairs people mix up

- **State vs Strategy**: the code shape is identical. The difference is who chooses. With Strategy the *caller* picks the algorithm and it rarely changes. With State the *object itself* moves from one mode to the next (a vending machine goes from Idle to HasMoney when a coin is inserted).
- **Template Method vs Strategy**: Template Method uses inheritance and varies *parts* of an algorithm; Strategy uses composition (holding another object) and swaps the *whole* algorithm.
- **Observer vs publish/subscribe**: in Observer the subject calls its listeners directly, in the same program. Pub/sub puts a broker in between so senders and receivers never know each other and can run on different machines.

### How to spot them

- You see the same `switch(type)` in several files: think **Strategy**.
- "When X changes, update A, B and C": **Observer**.
- Someone asks for undo, redo, retry or a job queue: **Command**, often with **Memento**.
- A method starts with `if (status === ...)` and the status changes over time: **State**.
- A request passes through auth, logging and rate limiting before the real handler (Express middleware with `next()`): **Chain of Responsibility**.
- You write `for (const x of collection)` or a generator with `yield`: you are using **Iterator**.
- In an interview, listen for the trigger phrase ("swap algorithm", "notify many", "undo", "depends on state", "pipeline of handlers") rather than trying to recall class diagrams.

## Core idea

### The shared theme

Behavioural patterns replace `if/else` and `switch` chains, hard-wired call sequences and tight coupling with **polymorphism** (many classes behind one interface) and **delegation** (one object forwards work to another). Terms: a **context** is the object that uses a pluggable behaviour; a **handler** processes a request; a **subject** is the thing observed; a **receiver** is the object that actually does the work.

| Pattern | Problem it solves | Core move |
| --- | --- | --- |
| Strategy | Swap an algorithm at runtime | Put each algorithm behind an interface |
| Observer | Notify many dependents of a change | Subject keeps a subscriber list |
| Command | Treat a request as an object | Wrap action plus parameters |
| State | Behaviour depends on internal state | One class per state, context delegates |
| Template Method | Fixed skeleton, variable steps | Base class calls overridable hooks |
| Iterator | Traverse without exposing structure | Separate traversal object |
| Chain of Responsibility | Several handlers, unknown which acts | Pass request along a chain |
| Mediator | Many-to-many coupling | Central coordinator |
| Memento | Save and restore state | Opaque snapshot object |
| Visitor | New operations on a stable class hierarchy | Double dispatch |
| Interpreter | Evaluate a small language | Grammar rule per class |

### Strategy

**What it is**: define a family of interchangeable algorithms behind one interface and let the context pick one at runtime.

**How it works**: `Cart` holds a `PricingStrategy`. `RegularPricing`, `BlackFridayPricing`, `MemberPricing` each implement `price(cart)`. Swapping behaviour means passing a different object, not editing an `if`. In languages with first-class functions the strategy is often just a function parameter (`sort(items, compareFn)`).

**Examples**: sorting comparators, payment methods, compression algorithms, routing algorithms (fastest vs cheapest), retry policies, parking-fee calculators.

**When to use**: you have `switch(type)` repeated across code or algorithm variants that change independently.

### Observer

**What it is**: a **subject** keeps a list of **observers** (subscribers) and notifies them when its state changes. One-to-many, loose coupling.

**Variants**:

- **Push model**: subject sends the data in the notification. **Pull model**: subject sends just "changed" and observers query it.
- **Synchronous in-process** (event emitters, UI listeners, RxJS) vs **asynchronous distributed** (publish/subscribe through a broker such as Kafka or RabbitMQ). Pub/sub adds a middleman so publishers and subscribers do not know each other at all; see [[backend/message-queues]].
- **Reactive streams** (RxJS, Reactor): observer plus operators like map, debounce, merge.

**Examples**: DOM `addEventListener`, Node `EventEmitter`, React state subscriptions, model-view updates, stock price alerts, webhooks (observer across the internet).

**Watch for**: memory leaks from forgotten subscriptions, notification order, cascading updates, and exceptions in one observer blocking others.

### Command

**What it is**: turn a request into an object containing the action, its receiver and its arguments, so you can queue, log, retry, schedule or undo it.

**How it works**: a `Command` interface has `execute()` (and optionally `undo()`). A **invoker** (button, scheduler, queue worker) calls `execute()` without knowing what it does; the **receiver** does the real work. A history stack of executed commands gives you undo/redo.

**Examples**: editor undo/redo, task queues and job systems, macro recording, transactional scripts, database migrations (up/down), CLI sub-commands, Redux actions (commands as data).

### State

**What it is**: let an object change behaviour when its internal state changes, as if it changed class. Each state is a class implementing the same interface; the context delegates to the current state object and states transition by setting a new one.

**How it works**: a `Vending Machine` has `Idle`, `HasMoney`, `Dispensing`, `OutOfStock`. `insertCoin()` does different things in each. Instead of a growing `if (state === ...)` in every method, each state class owns its rules and the next state.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> HasMoney: insertCoin
  HasMoney --> HasMoney: insertCoin
  HasMoney --> Dispensing: selectItem
  HasMoney --> Idle: refund
  Dispensing --> Idle: itemTaken
  Dispensing --> OutOfStock: lastItem
```

**State vs Strategy**: structurally identical (context delegates to an interface). In Strategy the *client* picks the algorithm and it rarely changes; in State the states know each other and switch *themselves*. Elevators, orders, traffic lights, TCP connections and media players are state machines (see [[lld-elevator-system]]).

### Template Method

**What it is**: a base class defines the skeleton of an algorithm in one method and lets subclasses override specific steps ("hooks") without changing the order.

**How it works**: `DataExporter.export()` calls `read()`, `transform()`, `write()` in fixed order; `CsvExporter` and `JsonExporter` override the steps. Frameworks use it everywhere (test runners calling `setUp`/`test`/`tearDown`, servlet `doGet`, React class lifecycle).

**Template Method vs Strategy**: Template Method uses inheritance and varies *parts* of an algorithm at compile time; Strategy uses composition and swaps the *whole* algorithm at runtime. Prefer Strategy when you need runtime flexibility or fear deep hierarchies.

### Iterator

**What it is**: gives sequential access to elements of a collection without exposing its internal representation (array, tree, hash table, database cursor).

**How it works**: the collection supplies an iterator with `next()` and `hasNext()` (or the language protocol). JavaScript's iteration protocol uses `[Symbol.iterator]()` returning an object with `next()` that gives `{ value, done }`; Python uses `__iter__`/`__next__`; generators (`function*`, `yield`) write iterators with no boilerplate. Types you will meet: **internal** (callback-based `forEach`) vs **external** (client calls `next()`), **lazy** (generators, produce on demand and allow infinite sequences) vs eager, and tree traversal iterators (in-order, level-order).

### Chain of Responsibility

**What it is**: pass a request along a chain of handlers; each decides to handle it, modify it, or pass it on.

**Variants**: **first handler wins** (exception handling, support tiers: level 1, 2, 3) versus **everyone participates** (middleware pipeline where each handler runs then calls `next()`, as in Express, Koa, ASP.NET, servlet filters).

**Examples**: HTTP middleware (auth, logging, rate limit, CORS), approval workflows (manager, director, VP by amount), validation chains, event bubbling in the DOM, ATM cash dispensing (hundreds, then fifties, then twenties).

### Mediator

**What it is**: an object that encapsulates how a set of objects interact, so they talk to the mediator instead of each other. It turns many-to-many wiring into many-to-one.

**Examples**: air-traffic control tower, a chat room server, a form controller coordinating widgets (when "country" changes, reset "state"), message buses, MediatR-style request handlers. Risk: the mediator can become a god object.

### Memento

**What it is**: capture an object's internal state in an opaque snapshot (the **memento**) so it can be restored later without breaking encapsulation. The **originator** creates and restores; a **caretaker** stores mementos without looking inside.

**Examples**: undo in editors (paired with Command), game save points, database transaction savepoints, form draft recovery. Cost: snapshots use memory, so store diffs or cap history.

### Visitor

**What it is**: add new operations to a stable class hierarchy without modifying the classes, by moving the operation into a **visitor** object and using **double dispatch** (the call depends on both the visitor's type and the element's type).

**How it works**: each element has `accept(visitor)` which calls `visitor.visitCircle(this)`. `AreaVisitor`, `ExportXmlVisitor`, `RenderVisitor` each implement the visit methods. Used in compilers (AST passes), document exporters, and tax calculators over item types.

**Trade-off**: adding a new operation is easy; adding a new element type forces changes in every visitor. In TypeScript, a discriminated union with an exhaustive `switch` often replaces Visitor more simply.

### Interpreter

**What it is**: represent a grammar as classes (one per rule) and evaluate sentences by building and walking an abstract syntax tree (AST). Suits small, stable DSLs: arithmetic, search filters, rule engines, regular expressions, SQL fragments. For anything larger use a parser generator instead of hand-written classes.

### Choosing quickly

```mermaid
flowchart TD
  A["Need flexible behaviour"] --> B{"Behaviour depends on object's own lifecycle?"}
  B -- yes --> S["State"]
  B -- no --> C{"Swap whole algorithm chosen by client?"}
  C -- yes --> ST["Strategy"]
  C -- no --> D{"Fixed steps, variable parts?"}
  D -- yes --> T["Template Method"]
  D -- no --> E{"Notify many on change?"}
  E -- yes --> O["Observer"]
  E -- no --> F{"Request needs queueing or undo?"}
  F -- yes --> CM["Command, Memento"]
  F -- no --> G{"Several possible handlers?"}
  G -- yes --> CR["Chain of Responsibility"]
  G -- no --> H["Iterator, Mediator, Visitor or Interpreter by need"]
```

## Example

### 1. Strategy (TypeScript)

```ts
interface FeeStrategy { fee(hours: number): number }

class HourlyFee implements FeeStrategy {
  constructor(private rate: number) {}
  fee(h: number) { return Math.ceil(h) * this.rate; }
}
class FlatDayFee implements FeeStrategy {
  constructor(private flat: number, private cap: number) {}
  fee(h: number) { return h >= this.cap ? this.flat : Math.ceil(h) * 10; }
}

class Ticket {
  constructor(private strategy: FeeStrategy) {}
  setStrategy(s: FeeStrategy) { this.strategy = s; }     // swap at runtime
  total(hours: number) { return this.strategy.fee(hours); }
}

const t = new Ticket(new HourlyFee(20));
console.log(t.total(2.5));   // 60  (3 hours * 20)
t.setStrategy(new FlatDayFee(100, 6));
console.log(t.total(8));     // 100
```

### 2. Observer with typed events (TypeScript)

```ts
type Listener<T> = (payload: T) => void;

class Subject<T> {
  private listeners = new Set<Listener<T>>();
  subscribe(l: Listener<T>) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);               // return an unsubscribe function: prevents leaks
  }
  emit(p: T) { this.listeners.forEach(l => l(p)); }
}

const price = new Subject<number>();
const unsub = price.subscribe(p => console.log("alert if > 100:", p > 100));
price.emit(120);   // alert if > 100: true
unsub();
price.emit(130);   // no output
```

### 3. Command with undo (Python)

```python
class Editor:
    def __init__(self): self.text = ""

class Append:                           # concrete command
    def __init__(self, ed, s): self.ed, self.s = ed, s
    def execute(self): self.ed.text += self.s
    def undo(self): self.ed.text = self.ed.text[:-len(self.s)]

history, ed = [], Editor()
for chunk in ["Hello", ", world"]:
    cmd = Append(ed, chunk); cmd.execute(); history.append(cmd)
print(ed.text)          # Hello, world
history.pop().undo()
print(ed.text)          # Hello
```

### 4. Chain of Responsibility as middleware (TypeScript)

```ts
type Req = { user?: string; path: string };
type Next = () => string;
type Handler = (req: Req, next: Next) => string;

const auth: Handler = (req, next) => req.user ? next() : "401 unauthorised";
const log: Handler = (req, next) => { console.log("->", req.path); return next(); };
const final: Handler = (req) => `200 ok ${req.path}`;

function run(handlers: Handler[], req: Req): string {
  const dispatch = (i: number): string => handlers[i](req, () => dispatch(i + 1));
  return dispatch(0);
}
console.log(run([log, auth, final], { path: "/me" }));
// -> /me
// 401 unauthorised
console.log(run([log, auth, final], { path: "/me", user: "u1" }));
// -> /me
// 200 ok /me
```

### Comparison across all eleven

| Pattern | Coupling reduced between | Mechanism | Real-world sighting | Easy to add | Hard to add |
| --- | --- | --- | --- | --- | --- |
| Strategy | Context and algorithm | Composition | `sort(compareFn)` | New algorithm | Nothing special |
| Observer | Subject and listeners | Subscription list | DOM events | New listener | Ordering guarantees |
| Command | Invoker and receiver | Request as object | Undo stack, job queue | New command | Undo for side effects |
| State | Context and state logic | Delegation + transitions | Order lifecycle | New state | Many cross-state rules |
| Template Method | Skeleton and steps | Inheritance | Test framework hooks | New subclass | Changing the skeleton |
| Iterator | Client and collection | Traversal object | `for...of` | New traversal | Mutation during iteration |
| Chain of Responsibility | Sender and handler | Linked handlers | HTTP middleware | New handler | Debugging order |
| Mediator | Peers | Central hub | Chat room | New peer | Avoiding god object |
| Memento | Originator and history | Snapshot | Save game | New snapshot use | Memory cost |
| Visitor | Operations and elements | Double dispatch | Compiler passes | New operation | New element type |
| Interpreter | Grammar and evaluator | Class per rule | Rule engine DSL | New rule | Large grammars |

## Pitfalls

- **Strategy where a function would do**: a one-method interface plus three classes for something that is `(a, b) => number` is ceremony. In TS, Python or Go, pass a function.
- **Observer leaks and storms**: forgotten unsubscriptions keep objects alive; observers that mutate the subject cause infinite loops or cascades. Return an unsubscribe function and avoid mutating inside handlers.
- **Mixing up State and Strategy**: if the object itself decides transitions, it is State; if callers choose behaviour, it is Strategy. Naming it wrong confuses reviewers.
- **State explosion**: more than about eight states or many cross-state conditions suggests using a table-driven state machine or a library (XState) instead of a class per state.
- **Command undo that ignores side effects**: undoing "send email" or "charge card" is impossible; use compensating actions (refund) and see sagas in [[backend/ddd-cqrs-event-sourcing]].
- **Chain without a terminator**: if no handler handles the request, define the default (error, 404). Also guard against cycles in the chain.
- **Mediator or Visitor as dumping ground**: all logic piles up in one class. Keep mediators coordinating, not computing.
- **Mutating a collection while iterating**: causes skipped elements or exceptions; copy first or use iterator-safe removal.

> **Note:** Do not memorise class diagrams; memorise the *trigger phrase* for each pattern ("swap algorithm", "notify many", "queue or undo a request", "behaviour depends on state", "pipeline of handlers"). That is what an interviewer is checking.

## Revision questions

<details>
<summary>How do State and Strategy differ, given their diagrams look the same?</summary>

Both delegate to an interface implemented by interchangeable classes. In Strategy, the client chooses the algorithm and typically keeps it; strategies do not know each other. In State, the behaviour changes as the object moves through its lifecycle, state classes usually trigger transitions to other states, and the context's current state is internal. Strategy is "how", State is "what mode am I in".

</details>

<details>
<summary>Explain Observer, and how it differs from publish/subscribe.</summary>

In Observer the subject holds direct references to its observers and calls them, usually in the same process. In publish/subscribe a broker or event bus sits between publishers and subscribers, so they do not know each other, may run on different machines, and can be asynchronous, durable and filtered by topic. Pub/sub is the distributed generalisation of Observer.

</details>

<details>
<summary>How would you implement undo/redo?</summary>

Use Command: each action is an object with `execute()` and `undo()`, pushed onto an undo stack when executed. Undo pops and calls `undo()`, pushing onto a redo stack; any new command clears the redo stack. For complex state, use Memento snapshots or store diffs. Side effects that cannot be reversed need compensating commands.

</details>

<details>
<summary>What is the difference between Template Method and Strategy?</summary>

Template Method fixes the algorithm skeleton in a base class and lets subclasses override steps; it uses inheritance and is decided at compile time. Strategy extracts a whole algorithm into a separate object chosen at runtime; it uses composition. Strategy is more flexible and avoids deep hierarchies; Template Method is simple when the skeleton is truly invariant.

</details>

<details>
<summary>Describe Chain of Responsibility and give two real examples.</summary>

A request travels through a chain of handlers; each can handle it, transform it, or call the next handler. Examples: web middleware (logging, auth, rate limiting, then the route handler) and approval workflows where the approver depends on the amount. It decouples the sender from knowing which handler acts and lets you reorder or add handlers.

</details>

<details>
<summary>What is the Visitor pattern, what is double dispatch, and when is it a bad fit?</summary>

Visitor moves operations out of an element hierarchy into visitor classes. Each element's `accept(v)` calls `v.visitX(this)`, so the executed code depends on both the element type and the visitor type: double dispatch. It is good when the element types are stable and operations keep growing (compiler passes). It is a bad fit when new element types are added often, because every visitor must change.

</details>

## Related

- [[design-patterns-creational]] for patterns about building objects
- [[design-patterns-structural]] for patterns about composing objects
- [[solid-principles]] for the Open/Closed and Single Responsibility ideas these implement
- [[lld-elevator-system]] for State and Strategy applied together
- [[lld-parking-lot]] for Strategy in a fee calculator
- [[low-level-design]] for the interview approach that selects patterns
- [[backend/message-queues]] for Observer at distributed scale
- [[backend/ddd-cqrs-event-sourcing]] for commands and events in architecture
