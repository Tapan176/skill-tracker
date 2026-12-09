---
title: "Distributed transactions: 2PC, sagas and outbox"
summary: "Keeping data consistent across services and databases: two-phase commit and its blocking problem, 3PC, TCC, sagas (choreography vs orchestration), compensations, the transactional outbox, inbox and CDC."
parent: null
order: 100
level: advanced
tags: [system-design, transactions, saga, distributed-systems]
updated: 2026-12-08
sources:
  - https://microservices.io/patterns/data/saga.html
  - https://microservices.io/patterns/data/transactional-outbox.html
  - https://www.postgresql.org/docs/current/sql-prepare-transaction.html
  - https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
  - https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf
  - https://pubs.opengroup.org/onlinepubs/009680699/toc.pdf
---

## TL;DR

A single database gives **ACID** transactions. Once an operation spans several services or databases (create order, charge card, reserve stock), there is no single commit. **Two-phase commit (2PC)** gives atomicity but blocks if the coordinator dies. **Sagas** replace one big transaction with a chain of local transactions plus **compensating** actions. The **transactional outbox** (with CDC) reliably turns "update the database and publish an event" into one atomic step.

## Core idea

### The problem

In a monolith: `BEGIN; insert order; decrement stock; insert payment; COMMIT;` is atomic. In microservices each service owns its database ([[backend/architecture-styles]]), so the same business action spans three databases. If payment succeeds but stock reservation fails, you have inconsistent state. The "dual write" version, `db.save(); broker.publish();`, fails the same way: crash between them loses the event or publishes without saving.

Two families of answers exist: **strong atomic commit** (2PC, XA) and **eventual consistency with compensation** (saga, outbox, TCC). See [[consistency-models]] for what each guarantees.

### Two-phase commit (2PC)

A **coordinator** drives **participants** (resource managers).

1. **Prepare (vote) phase**: the coordinator asks every participant "can you commit?" Each does the work, writes a durable prepare record (a promise it will commit if told) and replies yes or no. Locks stay held.
2. **Commit phase**: if all said yes, the coordinator logs the decision and sends commit; otherwise abort.

```mermaid
sequenceDiagram
  participant C as Coordinator
  participant A as Participant A
  participant B as Participant B
  C->>A: prepare
  C->>B: prepare
  A-->>C: yes
  B-->>C: yes
  C->>C: log commit decision
  C->>A: commit
  C->>B: commit
```

**The blocking problem.** After voting yes a participant is **in doubt**: it cannot unilaterally commit or abort. If the coordinator crashes before sending the decision, participants hold locks until it recovers. 2PC also adds latency (two round trips, forced log writes), reduces availability (all participants must be up), and holds locks across network delays, hurting throughput.

Implementations: **XA** standard (Java JTA, MySQL XA, `PREPARE TRANSACTION` in PostgreSQL with `max_prepared_transactions` set above zero), and built into distributed SQL databases (Spanner, CockroachDB use 2PC across shards, layered on consensus so the coordinator state is replicated; see [[consensus-raft]] and [[databases/newsql-distributed-sql]]).

**Three-phase commit (3PC)** adds a pre-commit phase to avoid indefinite blocking under crash failures, but assumes bounded network delay and is vulnerable to partitions, so it is rarely used in practice. Consensus-based commit (Paxos Commit) is the modern fix.

### Sagas

A **saga** (Garcia-Molina and Salem, 1987) splits a long transaction into steps T1, T2, ... Tn, each a local ACID transaction in one service, with a **compensating transaction** Ci that semantically undoes Ti. If Tk fails, run Ck-1 ... C1 in reverse.

Properties and cautions:

- Sagas give **ACD without the I**: no isolation. Other transactions can see intermediate state (an order that is "pending" while payment runs), causing anomalies such as dirty reads and lost updates.
- Compensations are business actions, not rollbacks: refund a payment, release a reservation, send a cancellation email. Some steps cannot be undone (an email sent), so order steps with the **pivot** and **retriable** concept: put steps that can fail first, the **pivot transaction** (point of no return) in the middle, and make steps after it retriable and guaranteed to succeed.
- Every step and compensation must be **idempotent** and retriable ([[idempotency-exactly-once]]), because messages are delivered at least once.
- Countermeasures for lack of isolation: **semantic locks** (status flags like `PENDING`), **commutative updates**, **pessimistic view** (reorder steps to reduce risk), **reread value** before overwriting, **versioning**.

#### Choreography versus orchestration

| Aspect | Choreography | Orchestration |
| --- | --- | --- |
| Control | Services react to each other's events; no central brain | A central orchestrator tells each service what to do |
| Coupling | Services know event contracts, not each other | Orchestrator knows all participants |
| Visibility | Hard to see the whole flow; risk of cyclic dependencies | One place shows saga state and status |
| Best for | Few steps (2 to 4), simple flows | Many steps, branches, timeouts, complex compensation |
| Tools | Kafka, RabbitMQ, SNS/SQS events | Temporal, AWS Step Functions, Camunda, Netflix Conductor, Azure Durable Functions |
| Failure handling | Each service must handle failure events | Orchestrator persists state and drives compensation |

```mermaid
flowchart LR
  O["Orchestrator"] --> S1["1 Create order"]
  O --> S2["2 Reserve stock"]
  O --> S3["3 Charge payment"]
  S3 -->|fails| X["Compensate: release stock, cancel order"]
```

### TCC (Try-Confirm/Cancel)

**TCC** is a reservation-style pattern: **Try** reserves resources (hold 50 dollars, lock 1 seat) without finalising; **Confirm** commits the reservation if all tries succeed; **Cancel** releases it, with timeouts so reservations expire. It is like 2PC at the application level, with explicit business reservations instead of database locks, so it avoids holding database locks but requires every service to implement three operations. Common in payment and travel booking.

### The dual write problem and the transactional outbox

To change state **and** publish an event atomically, write both to the **same database transaction**:

1. In one local transaction, update the business table and insert a row into an `outbox` table.
2. A separate **relay** reads new outbox rows and publishes them to the broker, then marks them sent.

Because the outbox row is committed with the business change, either both exist or neither does. The relay publishes **at least once** (it may crash after publishing but before marking), so consumers must be idempotent.

Relay options:

- **Polling publisher**: a job runs `SELECT ... WHERE sent = false ORDER BY id LIMIT n` (use `FOR UPDATE SKIP LOCKED` for multiple relays). Simple, but adds polling load and latency.
- **Log-based CDC (change data capture)**: a tool such as **Debezium** tails the database's write-ahead log (PostgreSQL logical decoding, MySQL binlog) and emits outbox rows to Kafka, giving low latency and no polling. Debezium ships an outbox event router transform.
- **Listen/notify tricks** and database-native streams (DynamoDB Streams, MongoDB change streams) serve similar roles.

The mirror pattern is the **inbox**: the consumer records processed message IDs in the same transaction as its effect, giving idempotency.

```mermaid
flowchart LR
  S["Service"] -->|"1 tx: update + outbox row"| DB[("Database")]
  DB -->|"2 CDC or poller"| K["Kafka"]
  K --> C["Consumers (idempotent)"]
```

### Other approaches

- **Avoid the need**: redesign service boundaries so one aggregate lives in one database (Domain-Driven Design, [[backend/ddd-cqrs-event-sourcing]]).
- **Event sourcing**: the event log is the single write, so there is no dual write.
- **Reconciliation**: periodic jobs compare systems and fix drift; essential as a safety net for any saga, especially with payments.
- **Pessimistic distributed locks** (Redis, ZooKeeper): coordination without atomic commit; mind lease expiry and fencing tokens.
- **Deterministic databases and consensus-based transactions** (Spanner, FoundationDB, Calvin): global ordering instead of per-transaction coordination.

### Choosing

| Approach | Atomicity | Isolation | Availability | Complexity | Use when |
| --- | --- | --- | --- | --- | --- |
| Local ACID | Full | Full | High | Low | Single database |
| 2PC / XA | Full | Locks held | Lower, blocking | Medium | Few homogeneous databases, short transactions |
| Consensus-backed 2PC (Spanner, Cockroach) | Full | Serializable | High within the system | Hidden in DB | You can adopt distributed SQL |
| Saga | Eventual, compensated | None | High | High | Microservices, long-lived flows |
| TCC | Eventual, reserved | Business-level | High | High | Payments, bookings |
| Outbox + CDC | Atomic DB + event | n/a | High | Medium | Reliable event publication |

## Explained simply

Booking a holiday: flight, hotel and car from three companies. 2PC is a conference call where each company says "I am holding it, ready", the organiser says "confirm all", and everyone is stuck on the line, rooms held, if the organiser's phone dies. A saga is booking one by one and, if the car fails, calling the hotel and airline to cancel (maybe with a cancellation fee: compensation is not a perfect undo). The outbox is writing your to-do note "tell the hotel" in the same notebook page as the booking itself, so you can never book without the note, and a helper reads the notebook and makes the calls, repeating a call if unsure.

## Example

### Orchestrated saga (pseudo-Python, durable-workflow style)

```python
def place_order_saga(order):
    done = []
    try:
        reserve_stock(order.id, order.items)        # T1 (idempotent by order.id)
        done.append(lambda: release_stock(order.id)) # C1
        charge_card(order.id, order.total)          # T2 (pivot-like)
        done.append(lambda: refund_card(order.id))   # C2
        confirm_order(order.id)                     # T3 retriable, must eventually succeed
    except Exception:
        for compensate in reversed(done):           # reverse order
            retry_forever(compensate)               # compensations must be retriable
        mark_order_failed(order.id)
        raise
```

In a real engine (Temporal, Step Functions) the orchestrator state is persisted, so a crash resumes the saga instead of losing it.

### Transactional outbox in SQL

```sql
BEGIN;
UPDATE orders SET status = 'PAID' WHERE id = 42;
INSERT INTO outbox (id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), 42, 'OrderPaid', '{"orderId":42,"total":5000}');
COMMIT;   -- both rows or neither
```

```sql
-- polling relay, safe for several workers
SELECT id, type, payload FROM outbox
WHERE published_at IS NULL ORDER BY created_at
LIMIT 100 FOR UPDATE SKIP LOCKED;
-- publish each to the broker, then: UPDATE outbox SET published_at = now() WHERE id = ANY($1);
```

### PostgreSQL two-phase commit primitives

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
PREPARE TRANSACTION 'tx-001';     -- phase 1: durable promise (needs max_prepared_transactions > 0)
-- coordinator decides later, possibly from another session:
COMMIT PREPARED 'tx-001';         -- phase 2 (or ROLLBACK PREPARED 'tx-001')
```

An orphaned prepared transaction keeps its locks and blocks vacuum until resolved, which illustrates the in-doubt problem.

## Pitfalls

- Publishing to a broker inside the database transaction block (dual write). Use an outbox.
- Non-idempotent saga steps or compensations. Retries then double-refund.
- Assuming compensation always succeeds or is a perfect undo. Plan for manual intervention and dead-letter queues.
- Ignoring saga isolation anomalies; use semantic locks and status fields.
- Using XA across heterogeneous systems with long transactions, which stalls under failures.
- Choreography spread over many services with no overview. Add a correlation ID and tracing, or switch to orchestration.
- Never cleaning the outbox table, letting it grow forever.
- No reconciliation job to detect stuck sagas and drift.

> **Note:** Interviewers often ask "why not 2PC?" Answer with the blocking in-doubt state, lowered availability, lock holding across the network, and mixed support across modern datastores and brokers, then offer sagas plus outbox.

## Revision questions

<details>
<summary>Explain two-phase commit and its main weakness.</summary>

A coordinator asks participants to prepare (do the work, persist a promise, vote), then if all vote yes it logs commit and tells them to commit; otherwise abort. If the coordinator fails after participants voted yes, they are in doubt and must hold locks until it recovers, so 2PC blocks and reduces availability.

</details>

<details>
<summary>Saga: choreography versus orchestration, and when do you choose each?</summary>

Choreography has services react to each other's events with no central controller: low coupling, fine for two to four steps, hard to trace. Orchestration uses a coordinator that sequences steps, handles timeouts and compensations and holds the state: better for complex flows and visibility, at the cost of a central component (Temporal, Step Functions).

</details>

<details>
<summary>What is the dual write problem and how does the outbox pattern fix it?</summary>

Writing to a database and a broker separately can leave one without the other if a crash occurs between them. The outbox stores the event in the same local transaction as the state change; a relay (poller or CDC such as Debezium) then publishes it at least once, and consumers dedupe.

</details>

<details>
<summary>Which isolation guarantee do sagas lack and how do you mitigate it?</summary>

Isolation: other transactions can read intermediate state before compensation. Mitigate with semantic locks (pending status flags), commutative updates, reordering steps so risky ones come first, rereading values before update, and versioning.

</details>

<details>
<summary>What is a pivot transaction in a saga?</summary>

The step after which the saga must complete rather than roll back. Steps before it are compensatable; steps after it are retriable and must eventually succeed. Placing failure-prone steps before the pivot minimises compensation.

</details>

<details>
<summary>How does TCC differ from 2PC?</summary>

TCC is application-level: Try reserves resources with business meaning and expiry, Confirm finalises, Cancel releases. It avoids long-held database locks and XA support, but every service must implement three operations and handle timeouts and idempotency.

</details>

## Related

- [[idempotency-exactly-once]] for the idempotent steps sagas require
- [[consistency-models]] for the guarantees you trade away
- [[consensus-raft]] for replicated coordinators and distributed SQL commits
- [[backend/transactions-isolation]] for local ACID and isolation levels
- [[backend/ddd-cqrs-event-sourcing]] for aggregates and event sourcing
- [[messaging/event-driven-architecture]] for the event backbone sagas use
- [[design-payment-system]] for sagas and reconciliation in payments
- [[design-ticket-booking]] for reservations with expiry
