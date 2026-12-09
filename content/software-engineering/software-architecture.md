---
title: "Software architecture styles"
summary: "How code is organised inside a service: layered, hexagonal (ports and adapters), clean and onion, MVC family, modular monolith, event-driven, CQRS, pipes and filters, microkernel and more, with trade-offs and when to choose each."
parent: null
order: 90
level: intermediate
tags: [architecture, design, hexagonal]
updated: 2026-12-08
sources:
  - https://alistair.cockburn.us/hexagonal-architecture/
  - https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
  - https://martinfowler.com/articles/microservices.html
  - https://martinfowler.com/bliki/MonolithFirst.html
  - https://martinfowler.com/articles/201701-event-driven.html
  - https://www.oreilly.com/library/view/software-architecture-patterns/9781491971437/
---

## TL;DR

**Software architecture** is the set of big decisions that are expensive to change: how the system is divided, how the parts depend on each other, and how they communicate. Inside one codebase the main styles are **layered**, **hexagonal / clean / onion** (dependencies point inward to the domain), **modular monolith**, **event-driven**, **CQRS**, **pipes and filters** and **microkernel**. The right style depends on team size, domain complexity and change rate, not fashion. For deployment-level choices (monolith vs microservices vs serverless) see [[backend/architecture-styles]].

## Core idea

### What architecture is for

A good architecture lets you change things cheaply: swap a database, add a feature, scale a hot path, let teams work in parallel. Every style trades something for something else. Useful vocabulary:

- **Component / module**: a unit with a clear interface and hidden internals.
- **Coupling**: how much one module depends on another. **Cohesion**: how related the things inside a module are. Aim for low coupling, high cohesion.
- **Dependency rule**: which direction source-code dependencies may point.
- **Quality attributes** (non-functional requirements): performance, scalability, availability, security, testability, modifiability, cost. Architecture is chosen to satisfy the most important ones.
- **Architecture Decision Record (ADR)**: a short document recording a decision, context and consequences (see [[code-review-collaboration]]).

### Layered (n-tier)

Code is split into horizontal layers where each layer calls only the one below.

```mermaid
flowchart TB
  P["Presentation: controllers, UI"] --> B["Business: services, rules"]
  B --> D["Data access: repositories, ORM"]
  D --> DB[("Database")]
```

- Typical layers: presentation, application/business, persistence, database.
- **Strict layering** allows calls only to the next layer; **relaxed** allows skipping.
- Pros: simple, familiar, easy to onboard. Cons: business logic tends to depend on the database (domain depends on persistence), the "sinkhole anti-pattern" (requests that just pass through layers), and changes cut across all layers. Fine for CRUD apps.

### Hexagonal architecture (ports and adapters)

Alistair Cockburn's pattern puts the **domain** at the centre. The application talks to the outside world only through **ports** (interfaces owned by the core), implemented by **adapters** (HTTP controllers, database repositories, message consumers, test fakes).

- **Driving (primary) adapters** call into the application: REST controller, CLI, queue consumer.
- **Driven (secondary) adapters** are called by the application: SQL repository, email gateway, payment client.
- Dependencies point inward: the core never imports a framework or driver. This is **dependency inversion** (see [[solid-principles]]).

```mermaid
flowchart LR
  subgraph Outside
    H["HTTP controller"]
    Q["Queue consumer"]
    R["SQL repository"]
    E["Email gateway"]
  end
  subgraph Core
    A["Application services / use cases"]
    D["Domain model"]
  end
  H --> A
  Q --> A
  A --> D
  A -->|"port: OrderRepository"| R
  A -->|"port: Notifier"| E
```

Benefits: the core is testable without a database or web server, infrastructure is swappable, and the framework is a detail.

### Clean architecture and onion architecture

Both generalise hexagonal into concentric rings with a strict **dependency rule**: source code dependencies point only inward.

- **Clean Architecture** (Robert C. Martin): Entities (enterprise rules), Use Cases (application rules), Interface Adapters (controllers, presenters, gateways), Frameworks and Drivers (web, DB, UI).
- **Onion Architecture** (Jeffrey Palermo): Domain Model, Domain Services, Application Services, then Infrastructure/UI outermost.
- Differences are mostly vocabulary. The shared idea: **business rules do not know about delivery or persistence mechanisms**. Data crosses boundaries as simple structures (DTOs), not ORM entities.
- Cost: more files, mapping code, indirection. Worth it when the domain is rich or expected to outlive frameworks; overkill for thin CRUD.

### MVC and its relatives (presentation patterns)

| Pattern | Idea | Where seen |
| --- | --- | --- |
| **MVC** | Model (data and rules), View (display), Controller (input handling) | Rails, Spring MVC, Laravel |
| **MVP** | Presenter mediates; the view is passive | Android (older), WinForms |
| **MVVM** | ViewModel exposes bindable state; the view binds to it | WPF, SwiftUI, Vue, Angular |
| **Flux / unidirectional data flow** | Actions go through a store; the view renders state | Redux, React state machines |
| **Component-based UI** | UI as a tree of components with props and state | React, Svelte (see [[react/react-fundamentals]]) |

### Modular monolith

One deployable unit organised into **modules** with enforced boundaries: each module owns its data, exposes a small public API, and other modules may not reach into its internals or tables. It gives most of the maintainability benefits of microservices without network, deployment and consistency costs, and modules can be extracted later if needed. Enforce boundaries with package visibility, architecture tests (ArchUnit, dependency-cruiser, import-linter), and one schema or schema-prefix per module. Martin Fowler's "monolith first" advice and many recent migrations back from microservices make this a strong default for small to mid-sized teams. See [[backend/architecture-styles]] for the monolith versus microservices comparison.

### Event-driven architecture

Components communicate by emitting and reacting to **events** (facts that happened, such as `OrderPlaced`) instead of calling each other directly. Martin Fowler distinguishes four meanings that get conflated:

1. **Event notification**: a thin event tells others something happened; they call back for details.
2. **Event-carried state transfer**: the event carries the data, so consumers keep local copies.
3. **Event sourcing**: state is stored as a log of events (see [[backend/ddd-cqrs-event-sourcing]]).
4. **CQRS**: separate models for commands (writes) and queries (reads).

Topologies: **broker** (producers publish to a broker, consumers subscribe; Kafka, RabbitMQ, see [[messaging/event-driven-architecture]]) and **mediator** (a central orchestrator coordinates a workflow, versus **choreography** where services react to each other's events). Pros: loose coupling, scalability, extensibility, audit trail. Cons: eventual consistency, harder tracing and debugging, ordering and duplicate handling, schema evolution. Use idempotent consumers ([[system-design/idempotency-exactly-once]]).

### CQRS

**Command Query Responsibility Segregation** uses different models for changing state and reading it. Simple form: separate command handlers and query handlers over the same database. Full form: a normalised write store plus denormalised read models updated through events. Good when reads and writes have very different shapes or scale; excessive for ordinary CRUD.

### Other styles worth knowing

| Style | Idea | Example use |
| --- | --- | --- |
| **Pipes and filters** | Data flows through a chain of independent processing steps | Unix pipes, ETL, compilers, stream processing |
| **Microkernel (plug-in)** | Small core plus plug-ins that add features | IDEs (VS Code), browsers, Eclipse |
| **Client-server** | Clients request, servers respond | The web |
| **Peer-to-peer** | Nodes are both clients and servers | BitTorrent, blockchains |
| **Service-oriented / microservices** | Independently deployable services around business capabilities | Large organisations (see [[backend/architecture-styles]]) |
| **Serverless / FaaS** | Event-triggered functions managed by a provider | Glue code, spiky workloads |
| **Space-based** | Replicated in-memory data grids remove the central database | Very high concurrency ticketing, trading |
| **Blackboard** | Specialists read and write a shared knowledge store | Speech recognition, some AI systems |
| **Domain-driven design** | Model the business in bounded contexts | Complex domains |
| **Micro-frontends** | Independently deployed UI slices | Large web apps |

### Choosing a style

```mermaid
flowchart TD
  S["Start: team size, domain, change rate"] --> A{"Simple CRUD?"}
  A -->|yes| L["Layered monolith"]
  A -->|no| B{"Rich domain or long-lived?"}
  B -->|yes| H["Hexagonal or clean core in a modular monolith"]
  B -->|no| L
  H --> C{"Independent scaling or many teams?"}
  C -->|yes| M["Extract services, add events"]
  C -->|no| H
```

Decision factors: team size and Conway's law (system structure mirrors organisation structure), domain complexity, deployment independence needs, scalability and latency targets, operational maturity, and cost. Document the decision as an ADR and revisit when constraints change.

### Comparison

| Style | Dependency direction | Testability | Complexity | Best for |
| --- | --- | --- | --- | --- |
| Layered | Top to bottom (domain depends on data) | Medium | Low | CRUD apps, small teams |
| Hexagonal / clean / onion | Inward to the domain | High | Medium | Rich domains, long-lived apps |
| Modular monolith | Between modules via public APIs | High | Medium | Most teams starting out |
| Event-driven | Via events and a broker | Medium | High | Integration, async workflows |
| CQRS | Split read and write models | Medium | High | Divergent read and write loads |
| Pipes and filters | Along the pipeline | High | Low to medium | Data processing |
| Microkernel | Plug-ins depend on core | High | Medium | Extensible products |
| Microservices | Network calls and events | Per service | Very high | Large orgs with strong platform |

## Explained simply

Layered architecture is a stack of floors in a building: kitchen on the bottom, restaurant on top, each floor only talks to the next. Hexagonal architecture is a restaurant kitchen with standard sockets on the wall (ports): any appliance (adapter) that fits the socket works, and the chef (domain) never cares which brand the oven is. Event-driven is a kitchen with a ticket rail: waiters post tickets, cooks pick them up when ready, nobody shouts directly at anybody. A modular monolith is one restaurant with separate stations and rules about who may use whose ingredients.

## Example

### Example 1: hexagonal core with a fake adapter (TypeScript)

```ts
// --- Domain and port (core: imports nothing from frameworks) ---
export class Order {
  constructor(public id: string, public totalCents: number, public paid = false) {}
  pay() {
    if (this.paid) throw new Error("already paid");
    this.paid = true;
  }
}
export interface OrderRepository {          // port, owned by the core
  get(id: string): Promise<Order | null>;
  save(o: Order): Promise<void>;
}
export interface PaymentGateway {           // another port
  charge(orderId: string, cents: number): Promise<void>;
}

// --- Use case (application layer) ---
export class PayOrder {
  constructor(private repo: OrderRepository, private pay: PaymentGateway) {}
  async execute(id: string) {
    const order = await this.repo.get(id);
    if (!order) throw new Error("not found");
    await this.pay.charge(order.id, order.totalCents);
    order.pay();
    await this.repo.save(order);
  }
}

// --- Adapters: in-memory for tests; a Postgres adapter would implement the same port ---
export class InMemoryOrders implements OrderRepository {
  store = new Map<string, Order>();
  async get(id: string) { return this.store.get(id) ?? null; }
  async save(o: Order) { this.store.set(o.id, o); }
}
```

Test with `new PayOrder(new InMemoryOrders(), fakeGateway)` without a database. In production, an Express controller (driving adapter) builds `PayOrder` with a SQL repository (driven adapter).

### Example 2: enforcing module boundaries in a modular monolith (Python)

```toml
# pyproject.toml -- import-linter contract
[tool.importlinter]
root_package = "shop"

[[tool.importlinter.contracts]]
name = "Billing must not import Orders internals"
type = "forbidden"
source_modules = ["shop.billing"]
forbidden_modules = ["shop.orders.internal"]
```

```bash
$ lint-imports
Billing must not import Orders internals ... KEPT
Contracts: 1 kept, 0 broken.
```

Modules talk through `shop.orders.api`; their tables are never joined across modules.

### Example 3: event-driven flow with choreography

```mermaid
sequenceDiagram
  participant O as Orders
  participant B as Broker
  participant P as Payments
  participant S as Shipping
  O->>B: publish OrderPlaced
  B->>P: OrderPlaced
  P->>B: publish PaymentCaptured
  B->>S: PaymentCaptured
  S->>B: publish OrderShipped
```

Each service reacts to events and emits new ones; no service calls another directly. If payment fails, it emits `PaymentFailed` and Orders compensates (a saga, see [[system-design/distributed-transactions]]).

## Pitfalls

- **Architecture astronauts.** Applying clean architecture and CQRS to a todo app adds files without benefit. Match style to real complexity.
- **Shared database between services or modules.** It silently couples everything; give each module its own tables and expose APIs.
- **Anemic domain model.** Entities with only getters and setters while all logic lives in services; behaviour should live with the data it protects.
- **Leaky ports.** A repository interface returning ORM entities or SQL fragments leaks infrastructure into the core.
- **Microservices too early.** Distributed monolith: services deployed separately but changed together, with network failures added. Start modular.
- **Event spaghetti.** Dozens of events with hidden chains of reactions; document event flows, use a schema registry and tracing.
- **Ignoring consistency.** Event-driven means eventual consistency; design UIs and invariants for it.
- **Never revisiting.** Architecture decays; use fitness functions (automated architecture tests) and ADRs.

> **Note:** Layers are a technical split; modules are a business split. Splitting by business capability (billing, catalogue, shipping) usually ages better than splitting by technical layer across the whole codebase.

## Revision questions

<details>
<summary>What is the dependency rule in clean architecture and why does it matter?</summary>

Source code dependencies must point only inward, toward higher-level policy: entities and use cases never import frameworks, databases or UI code. Outer rings implement interfaces defined by inner rings (dependency inversion). This keeps business rules testable and lets you replace the framework or database without touching the core.

</details>

<details>
<summary>Explain ports and adapters with an example.</summary>

A port is an interface owned by the application core, such as `OrderRepository`. An adapter implements it for a technology (Postgres adapter, in-memory adapter) or drives it (HTTP controller calling a use case). The core depends on ports only, so tests inject fakes and production injects real adapters.

</details>

<details>
<summary>When would you choose a modular monolith over microservices?</summary>

When the team is small or mid-sized, the domain boundaries are not yet stable, and operational maturity (CI/CD, observability, platform) is limited. You get module boundaries and clear ownership with one deployment, in-process calls and ACID transactions. Extract a module into a service later when it needs independent scaling or release cadence.

</details>

<details>
<summary>What is the difference between event notification, event-carried state transfer, event sourcing and CQRS?</summary>

Notification: small event, consumers fetch details. Event-carried state transfer: event includes the data so consumers need not call back. Event sourcing: the event log is the source of truth for state. CQRS: separate read and write models; it can be used with or without events.

</details>

<details>
<summary>Name drawbacks of layered architecture.</summary>

Business logic depends on persistence, features cut across all layers so changes touch everything, layers can degrade into pass-through (sinkhole), and technical layering hides business boundaries. It remains a fine fit for simple CRUD systems.

</details>

<details>
<summary>What is Conway's law and how does it affect architecture?</summary>

Organisations produce systems whose structure mirrors their communication structure. If you want independently deployable services, you need teams that own them end to end; the "inverse Conway manoeuvre" shapes teams to get the desired architecture.

</details>

## Related

- [[backend/architecture-styles]] for monolith, microservices and serverless trade-offs
- [[backend/ddd-cqrs-event-sourcing]] for the domain-driven and event-sourcing details
- [[solid-principles]] for dependency inversion and single responsibility
- [[design-patterns-structural]] for adapter and facade, the building blocks of ports and adapters
- [[messaging/event-driven-architecture]] for brokers and event design
- [[testing-strategy]] for why these designs are easy to test
- [[system-design/system-design-interview]] for applying architecture in interviews
