---
title: "DDD, CQRS and event sourcing"
summary: "Modeling complex business domains: bounded contexts, aggregates, entities and value objects, then CQRS, event sourcing and the outbox pattern, plus a brief tour of SOLID and common design patterns."
parent: architecture-styles
order: 10
level: advanced
tags: [architecture, ddd, cqrs, event-sourcing, design-patterns]
updated: 2026-12-09
sources:
  - https://martinfowler.com/bliki/DomainDrivenDesign.html
  - https://martinfowler.com/bliki/BoundedContext.html
  - https://martinfowler.com/bliki/CQRS.html
  - https://martinfowler.com/eaaDev/EventSourcing.html
  - https://microservices.io/patterns/data/transactional-outbox.html
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing
---

## TL;DR

**Domain-driven design (DDD)** organizes code around the business: a shared language, **bounded contexts** to split big models into consistent pieces, and **aggregates** that protect rules. **CQRS** separates the model for changing data (commands) from the model for reading it (queries). **Event sourcing** stores the sequence of facts (events) instead of the current state. The **outbox pattern** publishes events reliably. All of these add complexity; use them only where the domain is genuinely complex.

## Explained simply

### The problem, before any jargon

Simple apps are forms over tables: save what the user typed, show it again later. But some software models a genuinely complicated business, such as insurance, lending, logistics or trading. There, the hard part is not the database; it is the rules. "An order cannot change once placed." "An account cannot go below its limit." "Sales and billing both say *customer* but mean different things."

When those rules are scattered across controllers and SQL, nobody can find them, and they get broken. When one giant data model serves every department, every change breaks someone. When the screen that lists 10,000 orders uses the same model as the code that checks rules, both are slow. And when the database says "balance 70", nobody can answer "how did it get there?"

This topic is a toolbox for those problems. **Domain-driven design** (DDD) organizes code around the business and its rules. **CQRS** separates writing from reading. **Event sourcing** stores history instead of just the current state. The **outbox** sends messages to other systems without losing any. All four add complexity, so they are for complex domains only.

### The picture to keep in your head

Picture a bank.

- Tellers and developers use the same words: "deposit", "withdrawal", "overdraft". Using those exact words in code (`account.withdraw()`, not `status = 3`) is the **ubiquitous language**.
- The bank has departments. In Lending, "account" means a loan; in Retail, a current account. Each department keeps its own books and its own meaning, and they send formal notes to each other. Each department is a **bounded context**: a boundary inside which one model and one vocabulary are consistent.
- A customer's file can only be changed through one clerk, who checks every rule before accepting a change. The file is an **aggregate**, the clerk is its **aggregate root**, and the rules ("never pay out beyond the limit") are **invariants**, things that must always be true.
- The customer is an **entity**: still the same person after moving house, because identity, not attributes, defines them. A 10-euro note is a **value object**: any two are interchangeable, and you never "edit" one, you swap it.
- Something that happened, like "Deposited 100", is a **domain event**, named in the past tense and never changed afterwards.
- The bank has one counter for transactions (careful, checks rules) and a separate information desk with printed summaries (fast, maybe a few minutes old). That split is **CQRS** (Command Query Responsibility Segregation): **commands** change things, **queries** only read.
- Instead of only noting the balance, the bank keeps a ledger of every transaction, and the balance is just the ledger added up. That is **event sourcing**.

### Step by step: an event-sourced account

The bank stores events in an append-only **event store**, one list (a **stream**) per account. Nothing is ever updated or deleted.

1. Account `acc-1` is new; its stream is empty, version 0.
2. A deposit is saved: append `Deposited(100)`, expecting version 0. The stream is now `[Deposited(100)]`, version 1.
3. A request to withdraw 30 arrives. The code **replays** the stream: start at 0, apply `Deposited(100)`, balance 100. The rule "enough funds" holds.
4. It appends `Withdrew(30)`, expecting version 1. The stream is now version 2.
5. To show the balance, replay again: 0, then +100 = 100, then -30 = 70.
6. "What was the balance after the first event?" Replay only one event: 100. That is a **temporal query**, free with event sourcing.
7. A request to withdraw 500 replays to 70, fails the rule, and nothing is appended.

| Event | Balance after it | Stream version |
| --- | --- | --- |
| (none) | 0 | 0 |
| `Deposited(100)` | 100 | 1 |
| `Withdrew(30)` | 70 | 2 |

The "expecting version 1" in step 4 is **optimistic concurrency**. If two withdrawals both read version 1, the first to append wins and the second fails with a conflict, reloads and retries. No locks are needed.

### Why reads get their own model

The clerk's file is shaped for checking rules, not for screens. A dashboard wanting "all overdrawn accounts in Lyon this week" would have to replay thousands of streams. So a **projection** listens to events and keeps a separate, flat **read model** (a table or search index) that answers queries fast. That is CQRS. The read model is **eventually consistent**: right after a command, it may lag for a moment, so the UI should return the fresh result from the command or show "processing". CQRS does not require event sourcing; most teams just send writes through aggregates and reads through direct SQL in the same database.

### The outbox: telling other systems safely

When an order is placed, the database must save it and a message broker must announce `OrderPlaced` to other services. Those are two systems, so no single transaction covers both. Save then crash before publishing, and nobody hears about the order; publish then fail to save, and everyone hears about an order that does not exist. This is the **dual write** problem.

The **transactional outbox** fixes it:

1. In one database transaction, insert the order row and an `outbox` row containing the event. Both are saved, or neither.
2. A separate **relay** reads unsent outbox rows, publishes each to the broker, and marks it sent.
3. If the relay crashes after publishing but before marking, it publishes again on restart. Delivery is **at least once**, so consumers must ignore duplicates (be **idempotent**).

### Where the pieces fit together

A **repository** loads and saves aggregates and hides the database. An **application service** handles one use case: load the aggregate, call its method, save, publish events. Business rules stay inside the aggregate. One transaction changes one aggregate; other aggregates catch up through events. Principles like **SOLID** (for example "depend on abstractions, not on the database") keep that domain core free of framework code.

### When you will meet this

- Rules are duplicated in many places and keep getting broken: move them into aggregate methods.
- Two teams argue about what "customer" means: you have two bounded contexts, so give each its own model.
- List screens are slow because they load full aggregates: add a read model (CQRS).
- Auditors or users need "what was it on date X": event sourcing may fit, if you can handle event versioning and replays.
- Events are sometimes lost between services: use an outbox and idempotent consumers.
- It is plain CRUD: skip all of this.

## Core idea

### Domain-driven design

DDD (Eric Evans, 2003) is a way to build software for complicated business problems by making the code mirror how domain experts think. It has a **strategic** half (how to split and relate big models) and a **tactical** half (the building blocks inside a model).

#### Ubiquitous language

The **ubiquitous language** is a vocabulary shared by developers and domain experts, used in conversations, documents and code. If the business says "a policy is *underwritten* and then *issued*", your code has `policy.underwrite()` and `PolicyIssued`, not `status = 3`. Disagreements about words reveal misunderstandings early.

#### Bounded contexts

The same word means different things in different parts of a company. A "customer" in sales has a pipeline and a salesperson; in billing it has a payment method and tax number; in support it has tickets. One giant `Customer` class serving all of them becomes a mess. A **bounded context** is an explicit boundary inside which one model and one language are consistent. Each context owns its model (and usually its data), and talks to others through well-defined interfaces. Contexts often become modules in a modular monolith or services in microservices (see [[architecture-styles]]); getting the boundaries right matters more than the deployment style.

**Context mapping** describes relationships: **shared kernel** (a small shared model), **customer-supplier** (upstream serves downstream), **conformist** (downstream accepts upstream's model) and the **anti-corruption layer** (ACL), a translation layer that stops a legacy or foreign model leaking into yours. A **subdomain** is a slice of the business: **core** (your competitive advantage, invest most), **supporting** and **generic** (buy or use off-the-shelf, like authentication).

```mermaid
flowchart LR
  subgraph Sales
    SC["Customer: leads, owner"]
  end
  subgraph Billing
    BC["Customer: payment method, tax id"]
  end
  subgraph Support
    TC["Customer: tickets, plan"]
  end
  Sales -->|"events: CustomerSignedUp"| Billing
  Billing -->|"ACL translation"| Support
```

#### Tactical building blocks

- **Entity**: an object defined by its **identity**, not its attributes. Two `Order`s with the same items are different orders; an order stays the same order as its state changes.
- **Value object**: defined entirely by its values, **immutable**, no identity; two `Money(10, "EUR")` are interchangeable. Examples: `Money`, `Address`, `EmailAddress`, `DateRange`. They validate themselves on creation so invalid values cannot exist, and they remove "primitive obsession" (passing raw strings and ints around).
- **Aggregate**: a cluster of entities and value objects treated as one unit for changes, with one **aggregate root** entity as the only entry point. The root enforces **invariants** (rules that must always hold, like "an order total equals the sum of its lines" or "a booking cannot overlap"). Outside code holds references only to the root, and other aggregates are referenced by id.
- **Aggregate design rules**: keep aggregates small; one transaction modifies one aggregate; consistency *between* aggregates is **eventual**, achieved with domain events ([[distributed-systems-cap]]).
- **Domain event**: a fact that happened, named in past tense (`OrderPlaced`, `PaymentReceived`). Immutable.
- **Repository**: an interface that loads and saves aggregates, hiding the database (`orders.get(id)`, `orders.add(order)`).
- **Domain service**: business logic that does not naturally belong to one entity (for example transferring between two accounts).
- **Application service** (use case): orchestrates a request: load aggregate, call its methods, save, publish events. Contains no business rules itself.

A common layered layout ("onion" or "hexagonal"): domain at the center with no dependency on frameworks or the database; application services around it; infrastructure (HTTP, ORM, queues) outside, depending inward.

### CQRS

**CQRS** (Command Query Responsibility Segregation) separates **commands** (operations that change state, return little) from **queries** (return data, change nothing) into different models. It grew from Bertrand Meyer's command-query separation principle.

Why: the model that is best for enforcing rules on writes (normalized, aggregates) is rarely best for reads (denormalized, joined, shaped for screens). Splitting lets each be optimized, scaled and secured independently.

Levels, from light to heavy:

1. **Same database, separate code paths**: command handlers use aggregates; query handlers run direct SQL or projections returning DTOs. This is the sweet spot for most teams.
2. **Separate read store**: writes go to the main database; a **projection** (a process that listens to changes or events) builds a denormalized read model in another table, search index (Elasticsearch) or cache. The read side is **eventually consistent**: after a command, the screen may briefly show old data, so design the UI for it (return the new state from the command, or show "processing").
3. **Event-sourced write side** (below).

```mermaid
flowchart LR
  UI["Client"] -->|command| CH["Command handler"]
  CH --> AGG["Aggregate"]
  AGG --> WS[("Write store")]
  WS -->|"events or change feed"| PROJ["Projector"]
  PROJ --> RS[("Read store")]
  UI -->|query| QH["Query handler"]
  QH --> RS
```

### Event sourcing

Normally you store the **current state**: a row with `balance = 80`. With **event sourcing** you store the **ordered list of events** that happened (`AccountOpened`, `Deposited 100`, `Withdrew 20`) in an append-only **event store**, and compute the current state by **replaying** them (folding them with an `apply` function). Events are never updated or deleted; a correction is a new event.

Benefits: a complete **audit log** by construction; ability to answer "what did this look like last Tuesday?" (**temporal queries**); rebuild new read models by replaying history; natural fit for domain events and integration. Costs: a steep learning curve; **event schema evolution** (old events must still be readable, so use versioning and **upcasting**); replaying long streams is slow, so take **snapshots** (store the state every N events and replay only later ones); eventual consistency of read models; deleting personal data is hard (GDPR), often handled with **crypto-shredding** (encrypt per-user data and destroy the key); and querying the current state across aggregates needs projections.

**Optimistic concurrency**: each stream has a version. When saving, you say "append these events provided the stream is still at version 5". If another writer got there first, the append fails and you reload and retry. This replaces locks.

Event sourcing and CQRS pair naturally but are independent: you can use CQRS without event sourcing (most common) and event sourcing without a separate read store (rare).

### The outbox pattern

A frequent problem: a command must save to the database **and** publish an event to a message broker ([[message-queues]]). These are two systems and you cannot make a normal transaction across both (the **dual write** problem). If the DB commit succeeds and publishing fails, other services never learn about it; if you publish first and the commit fails, they learn about something that did not happen.

The **transactional outbox** fixes this: in the **same database transaction** that changes the business data, insert the event into an `outbox` table. A separate **relay** process reads unpublished rows and publishes them to the broker, then marks them sent. Delivery is **at-least-once** (the relay may crash after publishing but before marking), so consumers must be idempotent ([[resilience-patterns]]). The relay can poll the table, or use **change data capture** (CDC, for example Debezium reading the database log) to avoid polling. The mirror image, the **inbox**, records processed message ids to dedupe on the consuming side.

```mermaid
sequenceDiagram
  participant App as Application
  participant DB as Database
  participant R as Relay
  participant B as Broker
  App->>DB: BEGIN, update order, insert outbox row, COMMIT
  R->>DB: Poll unsent outbox rows
  R->>B: Publish OrderPlaced
  B->>R: Ack
  R->>DB: Mark row as sent
```

### SOLID and design patterns, briefly

**SOLID** is five object-oriented design principles that keep code changeable:

- **S: Single responsibility**: a class has one reason to change.
- **O: Open/closed**: open for extension, closed for modification (add new behavior by adding code, such as a new strategy, not editing old branches).
- **L: Liskov substitution**: subtypes must be usable wherever the base type is expected without surprises.
- **I: Interface segregation**: many small, focused interfaces beat one fat one.
- **D: Dependency inversion**: high-level logic depends on abstractions, not concrete details; inject dependencies. This is what lets the domain layer not know about the database.

Common **design patterns** (from the Gang of Four book) you will meet in backends:

| Pattern | Idea | Typical backend use |
| --- | --- | --- |
| **Repository** | Collection-like interface to persistence | Loading aggregates |
| **Factory** | Centralize object creation | Building aggregates with valid state |
| **Strategy** | Swap algorithms behind one interface | Pricing rules, payment providers |
| **Adapter** | Convert one interface to another | Wrapping a third-party API (ACL) |
| **Decorator** | Wrap to add behavior | Logging, caching, retry around a client |
| **Observer / pub-sub** | Notify subscribers of events | Domain events, event handlers |
| **Unit of Work** | Track changes, commit as one transaction | ORMs (SQLAlchemy Session) |
| **Singleton** (use sparingly) | One shared instance | Configuration, connection pool |
| **Builder** | Construct complex objects stepwise | Query builders, test data |

Patterns are vocabulary, not goals. Reach for one when you feel the specific pain it solves.

### When not to use all this

For simple CRUD (forms over tables), DDD tactics, CQRS and event sourcing are overkill. Start with a plain modular monolith, introduce aggregates and value objects where rules are complex, add CQRS read models when queries hurt, and event sourcing only when history itself is the product (finance, ledgers, audit-heavy workflows).

## Example

### Example 1: Value object, entity and aggregate with an invariant

Python 3.12+, no libraries.

```python
from dataclasses import dataclass, field
from decimal import Decimal

@dataclass(frozen=True)                     # frozen = immutable value object
class Money:
    amount: Decimal
    currency: str
    def __post_init__(self):
        if self.amount < 0:
            raise ValueError("money cannot be negative")   # invalid values cannot exist
    def __add__(self, other):
        if self.currency != other.currency:
            raise ValueError("currency mismatch")
        return Money(self.amount + other.amount, self.currency)

@dataclass
class OrderLine:                            # lives inside the aggregate only
    sku: str
    qty: int
    price: Money

@dataclass
class Order:                                # aggregate root: identity = id
    id: str
    lines: list[OrderLine] = field(default_factory=list)
    status: str = "draft"
    events: list = field(default_factory=list)     # domain events recorded by the root

    def add_line(self, sku: str, qty: int, price: Money):
        if self.status != "draft":                 # invariant: only drafts can change
            raise ValueError("order already placed")
        if qty <= 0:
            raise ValueError("quantity must be positive")
        self.lines.append(OrderLine(sku, qty, price))

    def place(self):
        if not self.lines:                         # invariant: no empty orders
            raise ValueError("cannot place an empty order")
        self.status = "placed"
        self.events.append(("OrderPlaced", self.id, str(self.total().amount)))

    def total(self) -> Money:
        total = Money(Decimal(0), "EUR")
        for l in self.lines:
            total = total + Money(l.price.amount * l.qty, l.price.currency)
        return total

o = Order("o-1")
o.add_line("book", 2, Money(Decimal("12.50"), "EUR"))
o.place()
print(o.total(), o.events)
try:
    o.add_line("pen", 1, Money(Decimal("1"), "EUR"))
except ValueError as e:
    print("rejected:", e)
```

Expected output:

```text
Money(amount=Decimal('25.00'), currency='EUR') [('OrderPlaced', 'o-1', '25.00')]
rejected: order already placed
```

### Example 2: Event sourcing a bank account with optimistic concurrency

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Deposited: amount: int
@dataclass(frozen=True)
class Withdrew: amount: int

class EventStore:                            # append-only, one list per stream
    def __init__(self): self.streams = {}
    def load(self, sid): return list(self.streams.get(sid, []))
    def append(self, sid, events, expected_version):
        stream = self.streams.setdefault(sid, [])
        if len(stream) != expected_version:  # someone else appended first
            raise RuntimeError("concurrency conflict, reload and retry")
        stream.extend(events)

def apply(balance, e):                       # fold: state = f(state, event)
    return balance + e.amount if isinstance(e, Deposited) else balance - e.amount

def balance_of(events):
    b = 0
    for e in events: b = apply(b, e)
    return b

store = EventStore()
def withdraw(sid, amount):
    history = store.load(sid)                # replay to rebuild current state
    if balance_of(history) < amount:
        raise ValueError("insufficient funds")            # rule checked against rebuilt state
    store.append(sid, [Withdrew(amount)], expected_version=len(history))

store.append("acc-1", [Deposited(100)], expected_version=0)
withdraw("acc-1", 30)
print(store.load("acc-1"), "balance:", balance_of(store.load("acc-1")))
print("balance after first event only:", balance_of(store.load("acc-1")[:1]))   # time travel
try: withdraw("acc-1", 500)
except ValueError as e: print("rejected:", e)
```

Expected output:

```text
[Deposited(amount=100), Withdrew(amount=30)] balance: 70
balance after first event only: 100
rejected: insufficient funds
```

### Example 3: Transactional outbox with SQLite and a relay

```python
import sqlite3, json

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE orders(id TEXT PRIMARY KEY, total INTEGER);
CREATE TABLE outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, payload TEXT, sent INTEGER DEFAULT 0);
""")

def place_order(order_id, total):
    with db:                                  # ONE transaction: both rows or neither
        db.execute("INSERT INTO orders VALUES (?, ?)", (order_id, total))
        db.execute("INSERT INTO outbox(type, payload) VALUES (?, ?)",
                   ("OrderPlaced", json.dumps({"id": order_id, "total": total})))

def relay(publish):                           # run in a loop or separate process
    rows = db.execute("SELECT id, type, payload FROM outbox WHERE sent=0 ORDER BY id").fetchall()
    for row_id, typ, payload in rows:
        publish(typ, payload)                 # may crash after this line: duplicate on restart
        with db:
            db.execute("UPDATE outbox SET sent=1 WHERE id=?", (row_id,))

place_order("o-1", 2500)
try:
    place_order("o-1", 2500)                  # duplicate primary key fails...
except sqlite3.IntegrityError:
    print("second insert rolled back, no orphan outbox row")
print("outbox rows:", db.execute("SELECT count(*) FROM outbox").fetchone()[0])
relay(lambda t, p: print("published", t, p))  # stand-in for a Kafka or RabbitMQ producer
print("unsent:", db.execute("SELECT count(*) FROM outbox WHERE sent=0").fetchone()[0])
```

Expected output:

```text
second insert rolled back, no orphan outbox row
outbox rows: 1
published OrderPlaced {"id": "o-1", "total": 2500}
unsent: 0
```

## Pitfalls

- **Applying DDD everywhere.** Simple CRUD does not need aggregates and repositories. Use full tactical DDD only in the core domain, and keep the rest simple.
- **Giant aggregates.** Loading a whole customer with all orders causes locking and slowness. Keep aggregates small, reference others by id and use events for cross-aggregate consistency.
- **Anemic domain model.** Entities with only getters and setters while all logic sits in services lose the invariants. Put rules in the aggregate methods.
- **One shared model across contexts.** A single `Customer` for everyone recreates the big ball of mud. Let each context have its own model, and translate at the boundaries with an ACL.
- **Treating CQRS read models as immediately consistent.** Users will see stale screens. Return fresh data from commands, show pending states, or read from the write side where needed.
- **Event sourcing without a versioning plan.** Events live forever. Version them, use upcasters, and never edit past events; model corrections as new events.
- **Dual writes instead of an outbox.** Writing to the database and the broker separately will eventually lose or invent events. Use the outbox (or CDC) and idempotent consumers.

> **Note:** CQRS and event sourcing are not required for microservices or for DDD, and they are not default architecture choices. Each adds moving parts (projections, replays, relays); adopt one only when you can name the problem it solves for you.

## Revision questions

<details>
<summary>What is a bounded context and why does it matter?</summary>

A bounded context is an explicit boundary within which a domain model and its language are consistent. The same term (such as customer) can mean different things in different contexts, so each context owns its own model, avoiding one bloated shared model. Contexts are natural candidates for modules or services.

</details>

<details>
<summary>What is the difference between an entity and a value object?</summary>

An entity has a persistent identity and may change over time while remaining the same thing (an order). A value object has no identity, is immutable and is equal to another with the same values (Money, Address). Value objects validate themselves and are freely replaceable.

</details>

<details>
<summary>What is an aggregate and what rules govern it?</summary>

An aggregate is a cluster of related objects with one root that enforces invariants and is the only entry point. Keep it small, change one aggregate per transaction, reference other aggregates by id and keep cross-aggregate consistency eventual via domain events.

</details>

<details>
<summary>What problem does CQRS solve and what does it cost?</summary>

It lets reads and writes use different models, so each can be optimized and scaled (rule-rich aggregates for writes, denormalized projections for reads). The cost is extra code and, when the read store is separate, eventual consistency between a command and its visible effect.

</details>

<details>
<summary>How does event sourcing derive current state, and what are snapshots for?</summary>

Current state is rebuilt by replaying the append-only stream of events through an apply function. Snapshots store the state at some version so replay starts there instead of at the beginning, keeping load time bounded for long streams.

</details>

<details>
<summary>Explain the outbox pattern and why consumers must be idempotent.</summary>

The business change and an event row are written in one local transaction; a relay later publishes outbox rows to the broker and marks them sent. This avoids the dual-write problem but gives at-least-once delivery, since the relay may crash after publishing but before marking, so consumers must tolerate duplicates.

</details>

## Related

- [[architecture-styles]] for monoliths, microservices and service boundaries
- [[message-queues]] for brokers, delivery guarantees and dead letters
- [[distributed-systems-cap]] for eventual consistency and exactly-once myths
- [[resilience-patterns]] for idempotency keys and retries
- [[transactions-isolation]] for the transactions the outbox relies on
- [[orm-migrations]] for repositories, units of work and schema changes
- [[testing-backend]] for testing domain logic in isolation
