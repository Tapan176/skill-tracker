---
title: "Event-driven architecture"
summary: "Designing systems around events: events versus commands and queries, notification versus state-transfer events, schema design and versioning, choreography versus orchestration, event sourcing and CQRS links, plus testing and tracing async flows."
parent: null
order: 80
level: advanced
tags: [event-driven, architecture, events, microservices]
updated: 2026-12-09
sources:
  - https://martinfowler.com/articles/201701-event-driven.html
  - https://cloudevents.io/
  - https://www.asyncapi.com/docs
  - https://microservices.io/patterns/data/saga.html
  - https://opentelemetry.io/docs/concepts/signals/traces/
  - https://www.enterpriseintegrationpatterns.com/
---

## TL;DR

In an **event-driven architecture (EDA)**, components communicate by publishing **events** (facts that something happened) which other components react to, instead of calling each other directly. This decouples services in time and knowledge, enabling independent scaling, extension and resilience, at the price of eventual consistency, harder debugging, and the need for careful event design, schema versioning, idempotent consumers and distributed tracing.

## Explained simply

### The problem, before any jargon

Picture an online shop. When a customer places an order, several things must happen: stock is reserved, the card is charged, a confirmation email goes out, the analytics dashboard is updated. The obvious design is for the order code to call each of those services in turn, one after another.

That works until it does not. If the email service is down, the order fails even though email has nothing to do with taking money. If analytics is slow, every checkout is slow. And every time a team adds something new (a loyalty-points service, a fraud check), someone has to edit the order code to call it. The order service ends up knowing about, and depending on, everyone.

**Event-driven architecture (EDA)** flips this around. The order service does not call anyone. It announces "an order was placed" and carries on. Whoever cares listens and reacts on their own schedule.

### The picture to keep in your head

Think of a shared notice board in an office building.

- When something happens, a team pins a notice: "Order o-1001 was placed at 09:30, total 49.90 EUR". That notice is an **event**: a fact about something that already happened, named in the past tense (`OrderPlaced`). It cannot be argued with or refused; it is history.
- The team that pins it is the **producer** (or publisher). It does not know or care who reads the board.
- The teams who read the board and act are **consumers** (or subscribers). Billing, email and analytics each watch for the notices they care about.
- The board itself is the **broker**: the software that stores events and delivers them (Kafka, RabbitMQ, Amazon SNS and SQS, and so on).
- Compare this with walking to someone's desk and saying "please charge this card". That is a **command**: a request to do something, sent to exactly one handler, named as an instruction (`ChargeCard`). The sender depends on the receiver. With an event, the dependency runs the other way: readers depend on the notice's format, but the writer depends on nobody.

Where the analogy breaks: a real broker may deliver the same notice twice, and notices about different orders can arrive in a different order than they were pinned. Consumers must be built to cope with both.

### Step by step: one order through an event-driven shop

1. The customer clicks "Buy". The order service saves the order in its own database and publishes `OrderPlaced` with an event ID (say `e-1`), the order ID `o-1001`, the customer and the total. It replies "order received" to the customer straight away.
2. The broker stores the event and hands a copy to each subscriber: inventory, payment, email, analytics.
3. Inventory reserves two units of `sku-1` and publishes `StockReserved`.
4. Payment, which listens for `StockReserved`, charges the card and publishes `PaymentCaptured`.
5. Email sends "Thanks for your order". At the same moment, analytics adds 49.90 EUR to today's sales. Neither waited for the other.
6. The email service crashes before telling the broker it finished, so the broker redelivers `e-1`. The email service checks a small table of event IDs it has already handled, finds `e-1`, and skips it. The customer gets one email, not two. A consumer that can safely receive the same event twice is called **idempotent**.
7. Next month a loyalty team wants to award points. They subscribe to `PaymentCaptured`. Nobody touches the order, payment or email code.

Notice what changed for the customer. For a few hundred milliseconds the order exists but the dashboard does not show it yet. The parts of the system agree *eventually*, not instantly. That is **eventual consistency**, and it is the main price of EDA.

### Who runs a multi-step process?

The walkthrough above has no boss: each service reacts to the previous service's event. That style is **choreography**, like dancers who each know their cue. It is easy to extend, but nobody can see the whole dance in one place, so "why did this order get stuck?" means reading several services' logs.

The alternative is **orchestration**: one coordinator (the **orchestrator**) holds a checklist and sends commands step by step: "reserve stock", then "charge card", and if the charge fails, "release the stock". Undoing an earlier step like that is a **compensating action**. A long business process with steps and compensations is called a **saga**. Orchestration is easier to follow and audit; choreography keeps services more independent. Many systems use both.

### What goes into a good event

A notice is only useful if readers can rely on its format, so its design matters:

- A unique **event ID**, so consumers can spot duplicates.
- A **type with a version**, such as `order.placed.v1`, so the format can change later without breaking old readers.
- A **timestamp**, and a **correlation ID** that ties together every event from one customer action, so you can trace the whole flow.
- Either a thin pointer ("order o-1001 changed, ask me for details") or the full data readers need. Thin events keep notices small but make readers call back; full events let readers work alone but copy data around.

Changing an event's format is risky because you do not control every reader. The safe rule is: add new optional fields, never remove or rename existing ones.

### The traps that come with it

- **Saving and announcing are two separate steps.** If the order is saved but the publish fails, nobody hears about it. The usual fix is the **transactional outbox**: write the event into the same database transaction as the order, and let a separate process publish it.
- **Order is only guaranteed per key.** Events for the same order can be kept in sequence; events for different orders cannot.
- **Debugging spans many services.** You need tracing that follows an event across the broker, plus metrics on how far behind each consumer is.

### When you will meet this

- A design review where one service calls five others in a row, and a single slow one drags down the rest.
- Adding a feature that only needs to *react* to something (send a receipt, update a search index, record an audit trail).
- Absorbing traffic spikes: the broker holds events while consumers catch up.
- When it is the wrong tool: a simple app with one database, or a user action that needs an immediate, definite answer. A plain function call is simpler there.

## Core idea

### Messages: events, commands, queries

A **message** is data sent between components. There are three kinds with different intent (see also [[messaging-fundamentals]]):

| Kind | Meaning | Naming | Sender expects | Receivers | Example |
| --- | --- | --- | --- | --- | --- |
| **Command** | Request to do something | Imperative: `ReserveStock` | An action (and often an outcome) | Exactly one handler | `ChargeCard` |
| **Event** | A fact that already happened | Past tense: `OrderPlaced` | Nothing; publisher does not know consumers | Zero to many | `PaymentCaptured` |
| **Query** | Request for information | `GetOrder` | A reply | One responder | `GetPrice` (request-reply) |

The key difference: a command says what to do and the sender depends on the receiver; an event says what happened and the receiver depends on the publisher's contract. Events invert dependencies: the order service does not need to know that billing, email and analytics exist.

### Types of event

Not all events carry the same information; the choice determines coupling.

1. **Event notification**: a thin signal with an identifier: `{"type":"OrderPlaced","orderId":"o-1"}`. Consumers call back the source for details. Small and low coupling in data, but creates a runtime dependency and load on the source, and may see data newer than the event.
2. **Event-carried state transfer**: the event contains all data consumers need (`customer`, `lines`, `total`), so they keep a local copy and never call back. Great for autonomy and availability, but bigger events, copies that may drift, and schema coupling.
3. **Domain event**: a meaningful business fact inside a bounded context (`InvoicePaid`), expressed in domain language; see [[backend/ddd-cqrs-event-sourcing]].
4. **Integration event**: a deliberately published, versioned contract between services, derived from domain events but stable and minimal; do not leak internal models.
5. **Change data capture (CDC) event**: a row-level change (`before` and `after`) emitted from the database log; low-level and table-shaped, not business meaning ([[kafka-ecosystem]]). Wrap or translate it before exposing outside the owning service.
6. **Event-sourced event**: the persisted source of truth from which state is derived (below).
7. **Command-style or "document" message in event clothing**: `SendEmailEvent` is a command in disguise; avoid, since it hides coupling.

### Event schema design

A good event envelope separates metadata from the business payload. **CloudEvents** (a CNCF specification) standardises the envelope:

```json
{
  "specversion": "1.0",
  "id": "9f2c1a60-3c1d-4f6e-8a01-5b7e1d0b1c11",
  "source": "/services/orders",
  "type": "com.example.order.placed.v1",
  "time": "2026-12-08T09:30:00Z",
  "subject": "order/o-1001",
  "datacontenttype": "application/json",
  "traceparent": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
  "data": {
    "orderId": "o-1001",
    "customerId": "c-77",
    "total": { "amount": "49.90", "currency": "EUR" },
    "lines": [{ "sku": "sku-1", "qty": 2 }]
  }
}
```

Design guidance:

- Include a unique **event ID** (consumer deduplication), a **type** with a version, a **timestamp** (state whether it is occurrence time or publish time), a **correlation ID** (the whole business flow) and a **causation ID** (which event or command caused this one).
- Use stable identifiers, not internal database details. Use decimal strings or integers for money, ISO 8601 UTC for times.
- Define schemas formally (Avro, Protobuf, JSON Schema) and document the async API with **AsyncAPI** (the OpenAPI equivalent for messaging). Register them in a schema registry with compatibility rules.
- Choose the partition or ordering key as the aggregate ID so events of one entity stay ordered ([[delivery-guarantees]]).

### Schema evolution and versioning

Events are kept (logs, event stores, archives) and consumed by teams you do not control, so contracts must evolve safely. Strategies:

| Strategy | How | When |
| --- | --- | --- |
| **Compatible evolution** | Add optional fields with defaults; never remove, rename or retype existing fields | Default approach; enforce with registry `BACKWARD` or `FULL` compatibility |
| **Tolerant reader** | Consumers ignore unknown fields and accept missing optional ones | Always, as the consumer side of the above |
| **Versioned event types** | Publish `order.placed.v2` beside `v1`, migrate consumers, retire `v1` | Breaking change; dual-publish during migration |
| **Upcasting** | When reading old events from a store, a function transforms `v1` payloads to the current shape | Event sourcing |
| **Versioned topics or streams** | `orders.v2` topic | Large breaking change; costly because of two pipelines |
| **Copy-and-transform migration** | Rewrite history into a new stream with the new schema | Rare; when old formats must disappear |

Rules: never reuse the meaning of a field; add, do not change; keep deprecated fields until consumers are measured to have moved on; test contracts in CI (see testing below).

### Event sourcing and CQRS (links)

**Event sourcing** stores the sequence of events as the system of record, deriving current state by replaying them; **CQRS** separates write models from read models. They are often combined with EDA: read models are **projections** built by consumers. Introduced in [[backend/ddd-cqrs-event-sourcing]]. Be clear that publishing events (EDA) does not require event sourcing, and event sourcing's internal events are not automatically good public integration events.

### Choreography versus orchestration

How a multi-step business process (place order, reserve stock, charge, ship) is coordinated:

**Choreography**: each service reacts to events and emits its own; no central controller.

```mermaid
flowchart LR
  O["Order service"] -->|"OrderPlaced"| I["Inventory"]
  I -->|"StockReserved"| P["Payment"]
  P -->|"PaymentCaptured"| S["Shipping"]
  P -->|"PaymentFailed"| I
  I -->|"StockReleased"| O
```

**Orchestration**: a central **orchestrator** (a saga coordinator or workflow engine) sends commands and handles replies.

```mermaid
sequenceDiagram
  participant O as Orchestrator
  participant I as Inventory
  participant P as Payment
  participant S as Shipping
  O->>I: ReserveStock
  I-->>O: StockReserved
  O->>P: ChargeCard
  P-->>O: PaymentFailed
  O->>I: ReleaseStock
  I-->>O: StockReleased
```

| Aspect | Choreography | Orchestration |
| --- | --- | --- |
| Coupling | Low between services, but the flow is implicit | Services depend on commands; flow is explicit in one place |
| Visibility | Hard: the process is spread across handlers | Easy: one definition and state, a clear audit |
| Adding a step | Add a subscriber, no edits elsewhere | Edit the orchestrator |
| Failure and compensation | Each service publishes and handles failure events; cyclic dependencies risk | Orchestrator drives compensations |
| Best for | Simple, few steps, many independent reactions (notifications, projections) | Long, business-critical, branching processes with timeouts and human steps |
| Tools | Plain broker | Temporal, AWS Step Functions, Camunda or Zeebe, Netflix Conductor, MassTransit and NServiceBus sagas |

Many systems mix them: choreography between bounded contexts, orchestration within a complex workflow. The saga pattern and compensating actions are summarised in [[messaging-patterns]] and expanded in [[system-design/distributed-transactions]].

### Consistency and reliability concerns

- **Eventual consistency**: read models and other services lag behind the write. Show pending states, use read-your-writes tricks (return the new state in the command response, or route reads to the primary), and set expectations.
- **Dual writes**: updating a database and publishing an event are two systems. Use the **transactional outbox** ([[messaging-patterns]]), with CDC or a relay. Never "save then publish" without it.
- **Idempotent consumers**: duplicates are normal. Deduplicate by event ID or make handlers naturally idempotent ([[delivery-guarantees]]).
- **Ordering**: only per key or partition. Design handlers to tolerate out-of-order arrival using version numbers or timestamps (ignore events older than stored state).
- **Poison and failed events**: retries with backoff, then dead-letter queue and alerting.
- **Replay**: reprocessing history needs side effects (emails) to be suppressed or idempotent.
- **Event storms and cascades**: events triggering events can loop or amplify. Add loop guards (causation chains, hop counters), rate limits and circuit breakers ([[backend/resilience-patterns]]).

### Testing event-driven systems

| Level | What to test | How |
| --- | --- | --- |
| Unit | Handler logic as pure functions: given event and state, expected new state and emitted events | Plain tests, no broker |
| Contract | Producer's event matches the schema consumers rely on | **Consumer-driven contracts** (Pact supports message pacts), schema registry compatibility checks in CI, AsyncAPI validation |
| Integration | Real broker and handler | Testcontainers running Kafka, RabbitMQ or NATS; assert eventual results with polling and timeouts, not sleeps |
| Idempotency and ordering | Duplicate, reordered and delayed deliveries | Replay the same event twice, shuffle events, kill consumer before ack |
| End to end | A business flow across services | A few critical flows in a staging environment; poll for final state |
| Failure | Broker down, consumer crash, poison message | Fault injection, chaos tests; verify DLQ and recovery |
| Evolution | Old events still processed by new code | Keep a corpus of historical event samples as fixtures |

Use **eventual assertions** (retry until condition or timeout) instead of fixed sleeps, and test handlers with deterministic clocks and IDs.

### Observability and tracing async flows

Synchronous request tracing breaks at the broker boundary unless context is propagated. With **OpenTelemetry**:

- Inject the W3C **`traceparent`** header into message headers on publish; extract it on consume and start a **span** as child (for a single message) or **link** (for batches, where one consumer span relates to many producer spans).
- Follow messaging semantic conventions (span kinds `PRODUCER` and `CONSUMER`, attributes like `messaging.system`, `messaging.destination.name`, `messaging.operation`).
- Add **correlation IDs** to logs so one business flow can be queried across services.
- Metrics that matter: consumer lag or queue depth, oldest message age (the best staleness indicator), processing time, retry and DLQ rates, publish error rate, end-to-end latency from event time to projection update.
- Alert on age and DLQ growth rather than just depth.
- Build an **event catalogue** (AsyncAPI documents) so teams can find who publishes and consumes what.

See [[backend/observability]] for the three signals in general.

### Benefits, costs and when to avoid

Benefits: loose coupling, independent deployability, easy extension (add a consumer), buffering of spikes, resilience to downstream outages, audit trail and replay. Costs: eventual consistency, complexity of debugging, many moving contracts, operational load of brokers, duplicate and ordering handling, and difficulty understanding the whole flow. Avoid EDA for simple CRUD apps with one database, strictly synchronous user flows needing an immediate answer, and teams without the tooling to observe async flows. Prefer a modular monolith with in-process events before distributing.

## Example

### 1. Event envelope and a tolerant, idempotent consumer (TypeScript)

```ts
import { z } from "zod";

// Tolerant reader: unknown fields are ignored (zod strips them by default).
const OrderPlacedV1 = z.object({
  id: z.string().uuid(),              // event id for dedupe
  type: z.literal("com.example.order.placed.v1"),
  time: z.string().datetime(),
  data: z.object({
    orderId: z.string(),
    total: z.object({ amount: z.string(), currency: z.string().length(3) }),
    coupon: z.string().optional(),    // added later with a safe default
  }),
});

const seen = new Set<string>();       // use a DB table with unique key in real code

export async function onMessage(raw: unknown, ack: () => void) {
  const evt = OrderPlacedV1.parse(raw);
  if (seen.has(evt.id)) return ack();  // duplicate: skip but still ack
  await reserveStock(evt.data.orderId);
  seen.add(evt.id);
  ack();
}
```

### 2. Saga orchestration state (Python sketch)

```python
from enum import Enum

class S(Enum):
    STARTED = 1; STOCK_RESERVED = 2; PAID = 3; DONE = 4; COMPENSATING = 5; FAILED = 6

def on_event(order, event):
    """Pure transition function: easy to unit test without a broker."""
    s, t = order.state, event["type"]
    if s == S.STARTED and t == "StockReserved":
        order.state = S.STOCK_RESERVED; return [("ChargeCard", order.id)]
    if s == S.STOCK_RESERVED and t == "PaymentCaptured":
        order.state = S.PAID; return [("CreateShipment", order.id)]
    if s == S.STOCK_RESERVED and t == "PaymentFailed":
        order.state = S.COMPENSATING; return [("ReleaseStock", order.id)]
    if s == S.COMPENSATING and t == "StockReleased":
        order.state = S.FAILED; return []
    return []   # unknown or out-of-order event: ignore, never crash

# test: failed payment releases stock
class O: id = "o1"; state = S.STOCK_RESERVED
o = O()
assert on_event(o, {"type": "PaymentFailed"}) == [("ReleaseStock", "o1")]
assert o.state == S.COMPENSATING
```

### 3. Trace propagation through a message (Python, OpenTelemetry)

```python
from opentelemetry import trace, propagate
tracer = trace.get_tracer("orders")

# producer
with tracer.start_as_current_span("orders publish", kind=trace.SpanKind.PRODUCER):
    headers = {}
    propagate.inject(headers)             # adds traceparent
    broker.publish("orders.placed", body, headers=headers)

# consumer
def handle(msg):
    ctx = propagate.extract(msg.headers)  # recover the producer's context
    with tracer.start_as_current_span("orders process", context=ctx, kind=trace.SpanKind.CONSUMER):
        process(msg)
# Result: one trace shows publish -> broker gap -> process across both services.
```

## Pitfalls

- **Events that are really commands.** `SendWelcomeEmail` published as an event couples publisher to one consumer and hides the dependency. Publish `UserRegistered` and let the email service decide.
- **Leaking internal models.** Publishing database rows or ORM entities as events freezes your schema. Publish deliberate integration events.
- **Breaking changes without versions.** Renaming or retyping a field breaks unknown consumers silently. Enforce compatibility in a registry and CI.
- **Fat events everywhere or thin events everywhere.** Pure notifications cause call-back storms; huge state-transfer events couple schemas and leak data. Choose per event based on consumers.
- **Distributed monolith.** Services that must be deployed together or whose flow is a hidden chain of events are still coupled. Map flows and put complex ones under an orchestrator.
- **No end-to-end ownership of the flow.** In pure choreography nobody can answer "where is order 1001?". Add correlation IDs, tracing and a process view.
- **Ignoring duplicates, order and failure.** Handlers that assume exactly-once, in-order delivery fail in production. Design for idempotency and tolerate reordering.
- **Event storms.** Chains and loops of events amplify load. Guard with causation tracking and rate limiting.

> **Note:** "Event-driven" is an architectural style, not a product. You can implement it with Kafka, RabbitMQ, SQS and SNS, NATS, cloud event buses such as EventBridge, or even in-process buses in a modular monolith. Choose the transport by the guarantees you need ([[choosing-a-broker]]).

## Revision questions

<details>
<summary>What is the difference between a command, an event and a query?</summary>

A command asks one handler to do something and is named imperatively. An event states a fact that already happened, is named in the past tense and can have zero or many consumers unknown to the publisher. A query asks for information and expects a reply. Events invert dependency; commands keep the sender dependent on the receiver.

</details>

<details>
<summary>Compare event notification and event-carried state transfer.</summary>

Notification sends a minimal signal and consumers call back for details, giving small events and fresh data but runtime coupling and load on the source. State transfer includes the data consumers need, so they can work from a local copy without calling the source, increasing availability and autonomy at the cost of larger events, schema coupling and possibly stale copies.

</details>

<details>
<summary>When do you choose orchestration over choreography?</summary>

Choose orchestration for long, multi-step, business-critical processes needing explicit visibility, timeouts, branching, retries and compensations (payment and fulfilment flows), where a central definition and state ease operation. Choreography suits simple flows and many independent reactions where adding subscribers without changing the publisher is valuable. Large systems often combine both.

</details>

<details>
<summary>How do you evolve event schemas without breaking consumers?</summary>

Make only compatible changes: add optional fields with defaults, never remove, rename or retype fields, and have consumers ignore unknown fields. Enforce backward or full compatibility in a schema registry and contract tests. For truly breaking changes, publish a new versioned event type alongside the old one, migrate consumers, then retire the old one; use upcasting when replaying stored history.

</details>

<details>
<summary>How do you handle the dual-write problem in event publishing?</summary>

Write the business change and an outbox row in one database transaction, then publish from the outbox via a relay or CDC (Debezium). This guarantees an event is published if and only if the state change committed, giving at-least-once publishing; consumers handle duplicates by being idempotent.

</details>

<details>
<summary>How do you trace and test an asynchronous flow?</summary>

Propagate the W3C traceparent and a correlation ID in message headers, creating producer and consumer spans (links for batches), and monitor lag, oldest message age and DLQ rates. Test with unit tests on pure handlers, contract tests for schemas, integration tests with Testcontainers using eventual assertions, and fault tests for duplicates, reordering and crashes.

</details>

## Related

- [[messaging-fundamentals]] for the queue, pub/sub and log models behind events
- [[messaging-patterns]] for outbox, inbox and saga messaging in depth
- [[delivery-guarantees]] for idempotency, ordering and dead letters
- [[kafka-ecosystem]] for Debezium CDC and Schema Registry
- [[choosing-a-broker]] for transport options
- [[backend/ddd-cqrs-event-sourcing]] for domain events, CQRS and event sourcing
- [[system-design/distributed-transactions]] for sagas and two-phase commit
- [[backend/observability]] for logs, metrics and traces
