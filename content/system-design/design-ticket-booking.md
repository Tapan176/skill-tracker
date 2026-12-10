---
title: "Design a ticket booking system"
summary: "Case study: booking seats for concerts, movies or flights under heavy contention. Temporary seat holds with TTL, pessimistic vs optimistic locking vs unique constraints, queues and a virtual waiting room for flash sales, payment timeouts, and overselling prevention."
parent: case-studies
order: 120
level: advanced
tags: [system-design, booking, concurrency, case-study]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/explicit-locking.html
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://redis.io/docs/latest/commands/set/
  - https://aws.amazon.com/blogs/architecture/build-a-virtual-waiting-room-with-amazon-dynamodb-and-aws-lambda-at-scale/
  - https://martinfowler.com/articles/patterns-of-distributed-systems/
---

## TL;DR

Ticket booking is a **contention** problem: many users want the same scarce seats at the same instant, and a seat must never be sold twice. The pattern is: show availability from a cache, let a user **hold** a seat for a short time (for example 5 to 10 minutes) using an atomic claim, take payment, then **confirm**; expired holds are released automatically. Protect the database from flash-sale stampedes with a **virtual waiting room** and queues. Final correctness comes from the database (a unique constraint or locked row), not from the cache.

## Explained simply

### The problem, before any jargon

Selling concert tickets online sounds like a normal shop, but two things make it hard. First, every seat is unique: seat A12 can be sold exactly once, and selling it twice means two angry people at the venue holding the same ticket. Second, demand arrives all at once. A stadium with 60,000 seats might see 1 million people click "buy" in the first minute of the sale, and most of them want the same good seats.

When many people fight over the same scarce thing at the same instant, that is called **contention**. The whole design of a booking system is about handling contention without either selling a seat twice (**double booking** or **overselling**) or collapsing under the crowd.

### The picture to keep in your head

Think of a cinema box office on the opening night of a big film.

- The paper **seat chart** on the wall is the **database**: the single, official record of who has which seat. It has exactly one box per seat, so two names can never be written in the same box. In software that rule is a **unique constraint**: the database itself refuses a second record for the same event and seat.
- When you point at a seat, the clerk puts a card on it saying "reserved for 8 minutes". That is a **hold**: a temporary claim that blocks others while you pay. The time limit is a **TTL** (time to live). If you do not pay in time, the card is removed automatically and the seat is free again.
- When you pay, the card becomes a "sold" sticker. That is **confirm**.
- A screen in the lobby shows which seats look free. It might be a few seconds out of date, and that is fine, because the clerk's card is what really decides. That screen is the **cache**: a fast copy used for browsing, never for the final decision.
- On a huge night the manager does not let the crowd push through the doors. People take a numbered ticket in the foyer and are let in a few at a time. That is the **virtual waiting room**: a queue in front of the booking system that admits users at a rate the system can handle.

Where the analogy breaks: a human clerk naturally serves one person at a time. Servers handle thousands of requests in parallel, so "only one person can put a card on A12" has to be enforced with an **atomic** operation, meaning one that checks and changes in a single step nobody can interrupt.

### Step by step: two people click seat A12 at the same moment

First, the broken version, where the server checks and then writes in two separate steps:

| Time | Alice's request | Bob's request | Seat A12 |
| --- | --- | --- | --- |
| 1 | Reads A12: AVAILABLE | | AVAILABLE |
| 2 | | Reads A12: AVAILABLE | AVAILABLE |
| 3 | Writes HELD by Alice | | HELD (Alice) |
| 4 | | Writes HELD by Bob | HELD (Bob) |

Both were told "you have it". This is the **check-then-act race**: the check and the write were separate, and the other request slipped in between.

Now the fixed version, where the check is part of the write:

```sql
UPDATE seats SET status = 'HELD', hold_id = 'alice-1'
 WHERE event_id = 'evt1' AND seat_label = 'A12' AND status = 'AVAILABLE';
```

1. Alice's statement runs first. A12 is AVAILABLE, so 1 row is updated. Alice gets the hold.
2. Bob's identical statement runs a moment later. The database applies it to the row as it is now, which is HELD, so the `WHERE` no longer matches and 0 rows are updated.
3. The server sees "0 rows" and tells Bob "that seat was just taken". No second booking, no lock held, no waiting.

### Step by step: the life of one hold

1. **10:00:00.** Alice holds A12 and A13. The hold expires at 10:08:00. Her screen shows a countdown, but the server's clock is the authority.
2. **10:03:00.** Alice clicks pay. The server extends the hold a little so the payment cannot outlive it.
3. **10:03:05.** The payment provider confirms the charge.
4. **10:03:06.** In one database transaction the server marks both seats SOLD and inserts Alice's order. If either seat is no longer held by Alice, the whole transaction is undone and her payment is refunded.
5. If Alice had closed the tab instead, at 10:08:00 the hold would simply expire. Queries treat an expired hold as available, so Bob can take the seats at 10:08:01 without waiting for any cleanup job.

### Why the system needs layers

One database row can only be updated so fast, and 1 million people at once would bury any database. So each layer protects the one behind it:

- **The waiting room** limits arrivals. Admitting 500 users per second, it takes 1,000,000 / 500 = 2,000 seconds (about 33 minutes) to let everyone through, but the 60,000 seats are usually gone long before that, and the backend is never overloaded.
- **Redis**, a very fast in-memory store, takes the holds. The command `SET hold:evt1:A12 alice-1 NX EX 480` succeeds only for the first caller (`NX`) and deletes itself after 480 seconds, which is 8 minutes (`EX`).
- **The database** with its unique constraint is the final authority. If Redis ever loses a key during a failure, two people might both think they hold a seat, but only one confirmation can succeed in the database.

### The ticket types in one sentence each

- **Reserved seating** (concerts, cinema, flights): one row per seat, and contention is per seat.
- **General admission** (standing areas): one counter of remaining capacity, decreased atomically with a guard such as `remaining >= 4`.
- **Best available**: the server picks adjacent free seats for you, then holds them as above.

### How you will use this

- In an interview, name the three layers: waiting room limits arrival rate, Redis makes holds cheap, the database constraint guarantees correctness.
- In code, look for any "read status, then update later" pattern and turn it into one conditional update or a locked transaction.
- Never hold a database lock while waiting for a payment provider; use a hold status with an expiry instead.
- Treat expired holds as free in queries rather than relying on a cleanup job.
- Plan for "paid, but the hold expired": extend the hold at payment start, and refund automatically if the seat is gone.

## Core idea

### Step 1: Requirements

**Functional**

- Browse events/shows/flights and see seat availability (a seat map).
- Select seats, **hold** them temporarily, pay, receive tickets (QR code, email).
- Release held seats if payment fails or the timer expires; cancellations and refunds.
- Admin: create events, venues, price tiers, seat maps.

**Non-functional**

- **No double booking** (strong consistency per seat).
- Handles flash sales: tens of thousands of users hitting one event at on-sale time.
- Fair: first come first served, bots limited.
- Availability and low latency for browsing (eventually consistent view is fine).
- Auditable orders and payments.

### Step 2: Estimates (illustrative)

A stadium event: 60,000 seats, 1 million users arrive in the first minute of on-sale.

| Quantity | Calculation | Result |
| --- | --- | --- |
| Peak requests | 1M users x about 10 requests each in 60 s | about 170,000 requests per second at the edge |
| Seat-hold attempts | each user tries maybe 2 seats | about 2M attempts for 60,000 seats; 97% must fail fast |
| Bookings | 60,000 seats | 60,000 successful orders, mostly in the first minutes |
| Normal day | 10M tickets per year across many events | about 0.3 per second average |

The workload is extremely spiky: average load is trivial, peak is thousands of times higher, and nearly all of it competes for the same rows. Hence the design focus: **admit a controlled number of users** and make the contended operation cheap.

### Step 3: Ticket types (inventory models)

| Model | Example | Contention unit | Approach |
| --- | --- | --- | --- |
| Reserved seating | Concert, theater, cinema, flight seat map | Individual seat row | Hold specific seats; unique constraint per (event, seat) |
| General admission (GA) | Festival standing area | Counter of remaining capacity per tier | Atomic decrement of a counter (`UPDATE ... SET remaining = remaining - n WHERE remaining >= n`) |
| Best available | Cinema "any 3 seats together" | System picks seats | Server-side search for adjacent free seats, then hold them |
| Timed-slot / capacity | Museum entry, restaurant | Counter per time slot | Same as GA per slot |
| Overbooking (airlines) | Flights | Statistical limit above capacity | Business rule with compensation; not for events |
| Dynamic pricing | Surge tickets | Price changes with demand | Price locked into the hold |

### Step 4: API

```
GET  /v1/events/{id}/seats                       -> seat map with status (available | held | sold)
POST /v1/events/{id}/holds   { seat_ids:[...] } + Idempotency-Key -> { hold_id, expires_at }
POST /v1/holds/{hold_id}/checkout { payment_method_token }       -> { order_id, status }
DELETE /v1/holds/{hold_id}                        (release)
GET  /v1/orders/{id}                              -> status, tickets
POST /v1/payments/webhook                         (PSP result)
```

### Step 5: Data model

```mermaid
erDiagram
  EVENT ||--o{ SEAT : has
  EVENT {
    uuid id PK
    string name
    timestamp starts_at
    timestamp onsale_at
  }
  SEAT {
    uuid event_id FK
    string seat_label
    string status
    uuid hold_id
    timestamp hold_expires_at
    uuid order_id
    int version
  }
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER {
    uuid id PK
    uuid user_id
    string status
    bigint amount_minor
    string idempotency_key UK
  }
  ORDER_ITEM {
    uuid order_id FK
    uuid event_id
    string seat_label
  }
```

`SEAT` has primary key `(event_id, seat_label)`. Status values: `AVAILABLE`, `HELD`, `SOLD`. A relational database with ACID transactions (PostgreSQL, MySQL) is the right source of truth; see [[backend/transactions-isolation]]. Shard by `event_id` so one event's contention stays within one shard and cross-event queries are rare (see [[sharding-partitioning]]).

### Step 6: The core problem: preventing double booking

Two users click seat A12 at the same time. Each reads "available" and then writes "held". Without protection, both succeed. This is the classic **lost update / check-then-act race**. Four approaches:

#### A. Pessimistic locking (`SELECT ... FOR UPDATE`)

Lock the seat rows when reading, so concurrent transactions wait.

```sql
BEGIN;
SELECT seat_label, status FROM seats
 WHERE event_id = $1 AND seat_label = ANY($2)
 FOR UPDATE;                                   -- other transactions block here
-- app checks all are AVAILABLE (or hold expired), else ROLLBACK
UPDATE seats SET status='HELD', hold_id=$3, hold_expires_at = now() + interval '8 minutes'
 WHERE event_id=$1 AND seat_label = ANY($2);
COMMIT;
```

Pros: simple and correct. Cons: waiters queue up behind the lock, causing latency under contention; **deadlocks** if two transactions lock seats in different orders (fix: always lock in sorted order); locks held across a network call to a PSP are dangerous, so never hold a row lock while waiting for payment. Variant: `FOR UPDATE SKIP LOCKED` (PostgreSQL 9.5+, MySQL 8+) skips rows locked by others, useful for "best available" and work queues.

#### B. Optimistic locking (version check)

Read the seat with its `version`; update only if the version is unchanged.

```sql
UPDATE seats SET status='HELD', hold_id=$3, version = version + 1
 WHERE event_id=$1 AND seat_label=$2 AND status='AVAILABLE' AND version=$4;
-- rows affected = 1: success; 0: someone else won, tell the user the seat was just taken
```

Pros: no locks held, great when conflicts are rare. Cons: under heavy contention (a hot seat) many attempts fail and retry, wasting work. For seats where the conflict is the norm and failure is an acceptable answer ("seat taken"), a single conditional UPDATE is already atomic and does not even need an explicit version: `WHERE status='AVAILABLE'` suffices.

#### C. Unique constraint / insert-based claims

Create a `bookings(event_id, seat_label)` table with a **unique constraint**; booking is an `INSERT`, and the database rejects the second insert. The constraint is the ultimate backstop that makes double booking physically impossible regardless of application bugs. Use it for the final confirmed state even if you use faster mechanisms for holds.

#### D. Atomic claims in Redis (for holds)

`SET hold:{event}:{seat} {hold_id} NX EX 480` returns OK only to the first caller, and the key expires by itself after 8 minutes. To hold several seats atomically use a Lua script (all or nothing) or `MSETNX` without TTL (then set expiry separately, less safe). Redis is fast (100,000+ ops per second per node) which absorbs the stampede, and the DB is touched only for confirmed bookings. See [[redis/distributed-locks]] for caveats about lock correctness.

```mermaid
sequenceDiagram
  participant U as User
  participant API as Booking API
  participant R as Redis
  participant DB as Database
  participant PSP as Payment provider
  U->>API: hold seats A12 A13
  API->>R: Lua: claim A12 and A13 with TTL 8 min
  R-->>API: OK
  API-->>U: hold id and expiry timer
  U->>API: checkout with payment token
  API->>PSP: charge with idempotency key
  PSP-->>API: success
  API->>DB: tx insert order and mark seats SOLD (unique constraint)
  DB-->>API: committed
  API->>R: delete hold keys
  API-->>U: tickets
```

| Approach | Where | Contention behavior | Correctness backstop | Best for |
| --- | --- | --- | --- | --- |
| Pessimistic `FOR UPDATE` | DB | Waiters queue, deadlock risk | Strong | Moderate contention, multi-row consistency |
| Optimistic version / conditional update | DB | Losers fail fast, retry | Strong | Low to medium contention, single seat |
| Unique constraint | DB | Losers get an error | Strongest | Final booking record |
| Redis `SET NX EX` | Cache | Very fast first-wins | Weak alone (cache can lose data), pair with DB | Holds under flash-sale load |
| Distributed lock (Redlock, ZooKeeper) | External | Coordinated | Debated, needs fencing tokens | Rarely needed here |

A robust combination: **Redis for fast temporary holds, the database with a unique constraint as the final authority.** If Redis loses a key (failover), the worst case is two users both believing they hold a seat, and the DB constraint makes the second confirmation fail cleanly, at which point you refund or void that payment (so confirm the seat in the DB before charging when you can: hold, then **reserve in DB, then charge, then confirm**).

### Step 7: Seat hold expiry

Holds must release themselves:

- Redis keys with TTL expire automatically. For the DB `HELD` status store `hold_expires_at` and treat an expired hold as available in queries (`status='AVAILABLE' OR (status='HELD' AND hold_expires_at < now())`), and run a sweeper job to clean up. Avoid relying only on a cron sweep, which leaves seats unavailable until it runs.
- The client shows a countdown; the server is the authority on expiry.
- Extend the hold only while a payment is actively in progress, and never after it expires without re-checking availability.

### Step 8: Payment flow and state

An order passes through `PENDING_PAYMENT`, `PAID` or `FAILED`/`EXPIRED`. Use the payment practices from [[design-payment-system]]: idempotency keys, webhooks, and reconciliation. Handle the race **payment succeeds but hold already expired**: either re-acquire the seats if still free (and otherwise auto-refund), which is why you extend the hold when the payment begins. Handle PSP timeouts by leaving the order pending, extending the hold a little, and resolving with the webhook.

Use a saga for the multi-step flow with compensations: release seats if payment fails, refund if seat confirmation fails (see [[distributed-transactions]]).

### Step 9: Surviving the flash sale

Even an excellent locking scheme fails if 1 million requests hit the database at once. Layered defenses:

1. **CDN and static content**: event pages, seat-map images and static assets served from the edge ([[cdn-and-edge]]).
2. **Read availability from a cache**: seat map status from Redis or a read replica, updated on each change and via short polling or WebSocket/SSE push; slightly stale is fine because the hold step is the authority.
3. **Virtual waiting room**: before the on-sale time, users are placed in a queue; the system admits users at a controlled rate matching what the booking backend can handle (for example 500 per second), giving each a signed token to access the booking page. Order in the queue is randomized for those who arrived before the sale opens (lottery) or by arrival time after.
4. **Rate limiting and bot defense** per IP, account and device ([[design-rate-limiter]]), CAPTCHAs or verified-fan accounts, limits per order (max 4 tickets).
5. **Queue the writes**: put hold requests on a partitioned queue keyed by event, processed by a single consumer per partition so seat claims for one event are serialized without lock contention (single-writer principle). See [[backend/message-queues]].
6. **Autoscale and pre-warm** before the known on-sale time; capacity can be planned since sales are scheduled.
7. **Degrade gracefully**: return "sold out" quickly once inventory hits zero (a cached counter), shed load with 429/503 plus `Retry-After`.

```mermaid
flowchart LR
  U["Users"] --> E["CDN and edge"]
  E --> WR["Virtual waiting room"]
  WR -->|"admit N per second with token"| API["Booking API"]
  API --> RL["Rate limiter"]
  RL --> H["Hold service: Redis claims"]
  H --> Q[("Per-event queue")]
  Q --> W["Booking worker"]
  W --> DB[("Orders and seats DB")]
  API --> CA[("Availability cache")]
  W --> CA
```

**Waiting room mechanics**: user arrives, gets a queue position token (signed, with timestamp); the page polls `GET /queue/status` (or receives pushes) with backoff; a controller admits tokens at the allowed rate by incrementing a "now serving" counter; a user is admitted when `position <= now_serving`; the admission token is a signed JWT with a short expiry validated at the booking API. Because the queue state is a few counters and sorted positions, it can run on Redis or a serverless key-value store and is far cheaper than serving full pages.

### Step 10: Trade-offs and extra concerns

- **Consistency**: strong for holds and sales; eventual for the seat-map view.
- **Hold duration**: longer holds reduce checkout failures but let abandoned carts block inventory; 5 to 10 minutes is common; shorten under high demand.
- **Fairness vs throughput**: strict FIFO queue vs randomized admission; randomization reduces the advantage of faster connections and bots.
- **Overselling prevention for GA**: atomic counter decrement in the DB or Redis `DECRBY` with a check; ensure the total never goes below zero.
- **Idempotency**: a retried hold or checkout request must not create duplicates ([[idempotency-exactly-once]]).
- **Ticket delivery**: signed QR codes with an id, validated at entry; guard against duplicates and resale fraud (rotating barcodes).
- **Multi-region**: keep each event's authoritative inventory in one region (a home region per event), with other regions serving reads; avoids cross-region write conflicts.

## Example

### Example 1: Atomic multi-seat hold in Redis with Lua

```bash
# KEYS = seat keys, ARGV[1] = hold id, ARGV[2] = ttl seconds. All-or-nothing.
redis-cli --eval hold.lua hold:evt1:A12 hold:evt1:A13 , hold_7f3 480
```

```lua
-- hold.lua
for i = 1, #KEYS do
  if redis.call("EXISTS", KEYS[i]) == 1 then
    return 0                          -- a seat is taken: claim nothing
  end
end
for i = 1, #KEYS do
  redis.call("SET", KEYS[i], ARGV[1], "EX", tonumber(ARGV[2]))
end
return 1                              -- all seats held
```

Redis executes a Lua script atomically, so no other client can interleave between the check and the sets. Complexity: O(S) for S seats.

### Example 2: Confirming a booking with a conditional update (Python, psycopg)

```python
def confirm(conn, event_id, seats, hold_id, order_id):
    with conn.transaction():                       # one atomic transaction
        cur = conn.execute(
            """UPDATE seats
                  SET status='SOLD', order_id=%s, hold_id=NULL
                WHERE event_id=%s AND seat_label = ANY(%s)
                  AND status='HELD' AND hold_id=%s AND hold_expires_at > now()""",
            (order_id, event_id, seats, hold_id))
        if cur.rowcount != len(seats):            # any seat lost or expired
            raise ConflictError("hold no longer valid")   # rolls back everything
        conn.execute("INSERT INTO orders(id, status) VALUES (%s, 'PAID')", (order_id,))
```

The `WHERE` clause makes the check and the write one atomic statement, so there is no gap for a race. If fewer rows than requested were updated, the transaction aborts and no partial booking is left.

### Example 3: General admission counter

```sql
-- Atomically take n tickets if enough remain. rows affected = 0 means sold out.
UPDATE ticket_tiers
   SET remaining = remaining - 4
 WHERE event_id = 'evt1' AND tier = 'GA' AND remaining >= 4;
```

A single hot row serializes at maybe a few thousand updates per second per row. If that is too slow, pre-split the inventory into sub-counters (like sharded counters, see [[design-typeahead-leaderboard]]) assigned to different shards and allocate from any shard with stock.

## Pitfalls

- Check-then-act without atomicity: reading "available" and updating later in separate statements is the classic double-booking bug.
- Holding a database row lock while waiting for the payment provider; locks pile up and the DB stalls. Hold with a status and TTL instead.
- Trusting Redis alone for sold status. Redis can lose a key on failover; the database constraint must be the authority.
- Locking multiple seats in inconsistent order, causing deadlocks. Sort seat ids before locking.
- Relying on a periodic cleanup job for hold expiry so seats appear unavailable for minutes; treat expired holds as free in the query.
- Counting bookings from the cache for sold-out decisions; use the DB counter or conditional update.
- No limit per user/IP/device, letting bots grab inventory in seconds.
- Auto-retrying failed holds in the client with no backoff, which turns a failure into a retry storm.
- Ignoring the "paid but hold expired" race, resulting in charged customers without seats.

> **Note:** For interviews, name the hierarchy: waiting room limits arrival rate, Redis makes holds cheap, and a DB constraint guarantees correctness. Each layer exists because the layer below cannot handle the raw load.

## Revision questions

<details>
<summary>How do you prevent two users from booking the same seat?</summary>

Make the claim atomic: a conditional UPDATE (`WHERE status='AVAILABLE'`), `SELECT ... FOR UPDATE` in a transaction, or a unique constraint on (event, seat). For high load, use an atomic Redis `SET NX EX` for the temporary hold, but keep a database constraint as the final authority.

</details>

<details>
<summary>Compare pessimistic and optimistic locking for seat booking.</summary>

Pessimistic locks rows up front so others wait; it is simple and safe but causes queueing and deadlock risk, and must not be held across slow external calls. Optimistic locking checks a version at write time with no locks; it is cheap when conflicts are rare but wasteful when many users fight for the same seat, though for seats a failed conditional update is simply "seat taken".

</details>

<details>
<summary>How does a seat hold work and what happens when it expires?</summary>

A hold marks the seat as temporarily reserved for one user with an expiry (for example 8 minutes) via a Redis key with TTL and/or a DB row with `hold_expires_at`. Expired holds are treated as available automatically; a sweeper cleans up; payment start can extend the hold, and any late payment re-checks availability and refunds if the seat is gone.

</details>

<details>
<summary>How do you handle 1 million users arriving at the on-sale time?</summary>

Serve static content from a CDN, put a virtual waiting room in front that admits users at a controlled rate with signed tokens, rate-limit and bot-filter, take seat holds in Redis or a per-event serialized queue, read availability from a cache, and let the database handle only confirmed bookings. Pre-scale for the known time and fail fast with "sold out" when inventory ends.

</details>

<details>
<summary>The payment succeeds but the user's hold has expired. What do you do?</summary>

Prevent it by extending the hold when payment starts. If it still happens, re-check seat availability and confirm if still free; otherwise automatically refund and notify the user. Resolve using the PSP webhook and idempotent order state transitions.

</details>

<details>
<summary>How would you model general admission vs reserved seating?</summary>

Reserved seating has one row per seat with status and holds; contention is per seat. GA uses a counter of remaining capacity per tier decremented atomically with a guard (`remaining >= n`), possibly split into sub-counters when one row is too hot.

</details>

## Related

- [[design-payment-system]] for charging, idempotency and refunds
- [[backend/transactions-isolation]] for locks, isolation levels and deadlocks
- [[dbms/concurrency-control]] for optimistic vs pessimistic concurrency theory
- [[redis/distributed-locks]] for Redis locks and fencing
- [[design-rate-limiter]] for bot and flood protection
- [[backend/message-queues]] for per-event serialized queues
- [[distributed-transactions]] for sagas and compensation
- [[idempotency-exactly-once]] for retry-safe endpoints
