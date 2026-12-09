---
title: "LLD: movie ticket booking"
summary: "Low-level design of a BookMyShow-style booking system: entities, class diagram, the seat lifecycle, and the central problem of preventing double booking with seat holds, locks, expiry and payment confirmation."
parent: low-level-design
order: 30
level: advanced
tags: [lld, concurrency, interview, design-patterns]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/state
  - https://www.postgresql.org/docs/current/explicit-locking.html
  - https://redis.io/docs/latest/commands/set/
  - https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html
---

## TL;DR

A movie booking system looks like a catalogue app but its real challenge is **concurrency**: two people must never buy the same seat. The standard design gives every seat in a show a small lifecycle (available, held, booked), makes the hold an atomic compare-and-set with an expiry, and confirms the booking only after payment succeeds. Classes are straightforward; the interview depth is in the lock or hold mechanism and what happens when payment fails or times out.

## Explained simply

### The problem, before any jargon

A movie booking site looks like a catalogue: list cities, theatres, movies and showtimes, then let people pick seats. The classes are easy. The hard part is that on a Friday night, hundreds of people want the same twenty good seats in the same show. The system must **never sell the same seat twice**. That is a correctness rule, not a speed target.

Two more facts make it tricky:

- People take several minutes to pay. While they are on the payment page, their seats must not be given to someone else.
- People abandon the page. Those seats must come back automatically, or they stay blocked forever.

So each seat needs a tiny life story, and the step "take this seat for me" must be impossible to do for two people at once.

### The picture to keep in your head

A cinema counter with a **clipboard**.

- You say "seats A5 and A6". The clerk pencils your name next to them with a time limit. Anyone else asking for A5 hears "taken for the next 8 minutes". That pencil mark is a **hold**.
- If you pay in time, the clerk inks it in. The seat is **booked**.
- If the time runs out, the clerk rubs out the pencil. The seat is **available** again.

So a seat has three states: **Available**, **Held**, **Booked**.

The hard part in software: many clerks (servers) work at once. If two clerks both look at the clipboard, both see A5 free, and both write a name, you have double booked. "Look, then write" must be one **indivisible** step, called **atomic**. Atomic means it happens entirely or not at all, with nothing able to sneak in between.

One modelling detail matters a lot. A physical **Seat** (row A, number 5, in Screen 2) exists forever. But whether it is free depends on the **show**. So availability lives on a record called **ShowSeat** (a seat in one specific show), with fields for status, who holds it, when the hold expires, and a version number. ShowSeat is the thing you lock.

### Step by step: two people click the same seat

Say Alice and Bob both click seat A5 in show 42 at the same instant. The database table `show_seat` has a row for (show 42, A5) with status `AVAILABLE`. Both servers run the same statement:

```sql
UPDATE show_seat
   SET status = 'HELD', held_by = $user, hold_expires_at = now() + interval '8 minutes'
 WHERE show_id = 42 AND seat_id = 10 AND status = 'AVAILABLE';
```

1. The database processes updates to one row one at a time.
2. Alice's runs first. The row matched (`status` was `AVAILABLE`), so it reports **1 row affected**. Alice has the hold.
3. Bob's runs second. The row now says `HELD`, so the `WHERE` clause matches nothing: **0 rows affected**.
4. The server sees 0 and tells Bob "seat just taken", then shows a refreshed seat map.

The `WHERE status = 'AVAILABLE'` condition does the check and the write in one atomic step. That is a **compare-and-set**. The application never says "if free, then write" in two separate steps.

### The ways to make it atomic

- **In-process lock** (a mutex): fine inside one program, useless with two servers, because each has its own lock.
- **Database row lock** (`SELECT ... FOR UPDATE`): the database makes other buyers wait on those rows. Simple and correct, but locks are held and can **deadlock** (two transactions each hold a seat the other wants). Avoid it by always locking seats in sorted order.
- **Conditional update with a version or status check** (the example above): no lock held while the user thinks. Usually the best database approach.
- **Redis `SET key value NX EX 480`**: `NX` means "only if it does not exist", `EX 480` means "expire in 480 seconds". One caller wins, the rest get nothing, and expiry releases the seat with no cleanup job. Fast, but the database must stay the source of truth for booked seats.

For several seats, make it **all-or-nothing**: if you get A5 but not A6, release A5. Otherwise a customer ends up with 3 of 4 seats.

### The full booking flow

1. User selects seats. The service tries the atomic hold. On failure, say so.
2. On success, tell the user "held for 8 minutes".
3. User pays. The service calls the payment gateway with an **idempotency key** (use the booking id). Idempotent means a repeated request has no extra effect, so a retried callback cannot charge or book twice.
4. On payment success, in one transaction re-check that the hold still belongs to this user and has not expired, then mark the seats `BOOKED` and create the booking.
5. On any failure, release the seats. A background **sweeper** also resets any hold whose `hold_expires_at` has passed.

The tricky edge: payment succeeds but the hold already expired and someone else took the seat. You must refund automatically (a **compensating action**). You reduce the chance by extending the hold when payment starts.

### How you will use this

- In an interview, state the requirement "no double booking" first, then name `ShowSeat` and the three-state lifecycle, then say how Available to Held is made atomic. That is the part they are testing.
- Spotting bugs: "read availability, then update" in two statements (a **check-then-act race**), holds with no expiry, locking `Seat` instead of `ShowSeat`, locking seats in random order, charging before holding.
- Choosing a mechanism: one process, mutex; one database, conditional update; very high traffic, Redis hold plus durable database write at confirmation. For the larger distributed version see [[system-design/design-ticket-booking]].

## Core idea

### Requirements

Functional:

- Browse cities, theatres, movies and **shows** (one screening of a movie on a screen at a time).
- View the seat map of a show with availability.
- Select seats, pay, and receive a booking confirmation.
- Cancel a booking and release the seats (refund rules out of scope unless asked).

Non-functional, stated explicitly:

- **No double booking**, ever. This is a correctness requirement, not a performance one.
- Seats selected but not yet paid are temporarily reserved so other users cannot grab them, and released automatically after a timeout (commonly 5 to 10 minutes).
- Read-heavy browsing (many users look at seat maps), write-contended booking (many users fight for the same popular show).

### Entities

```mermaid
classDiagram
  class City
  class Theatre {
    +name
    +address
  }
  class Screen {
    +number
    +seats: Seat[]
  }
  class Seat {
    +row
    +number
    +type: SeatType
  }
  class Movie {
    +title
    +duration
  }
  class Show {
    +startTime
    +movie
    +screen
  }
  class ShowSeat {
    +status: SeatStatus
    +price
    +heldBy
    +holdExpiresAt
    +version
  }
  class Booking {
    +id
    +status
    +total
  }
  class Payment {
    +status
    +amount
  }
  class User
  City "1" --> "*" Theatre
  Theatre "1" --> "*" Screen
  Screen "1" --> "*" Seat
  Show "*" --> "1" Movie
  Show "*" --> "1" Screen
  Show "1" --> "*" ShowSeat
  ShowSeat "*" --> "1" Seat
  Booking "*" --> "1" User
  Booking "1" --> "*" ShowSeat
  Booking "1" --> "1" Payment
```

The key modelling insight is the **`ShowSeat`**. A physical `Seat` belongs to a screen forever, but whether seat A5 is free depends on the show. So availability and price live on `ShowSeat` (seat times show), and that is the row you lock.

### Seat lifecycle

```mermaid
stateDiagram-v2
  [*] --> Available
  Available --> Held: hold(user)
  Held --> Booked: payment succeeded
  Held --> Available: timeout or payment failed
  Booked --> Available: cancelled
```

Only three states are needed. The transition `Available to Held` is the contended one: it must succeed for exactly one caller.

### Preventing double booking

Four mechanisms, from simple to scalable. Know all of them and when each fits.

#### 1. In-process mutex

Guard seat selection with a lock (a `synchronized` block, `Mutex`, per-show lock). Correct for a single process and a good first answer for an LLD whiteboard where the interviewer asks for a thread-safe class. It breaks as soon as you run two servers, because each has its own lock.

#### 2. Pessimistic locking in the database

Run in a transaction and lock the rows before checking them:

```sql
BEGIN;
SELECT * FROM show_seat
 WHERE show_id = 42 AND seat_id IN (10, 11) AND status = 'AVAILABLE'
 FOR UPDATE;               -- blocks other transactions touching these rows
-- if row count = 2: UPDATE status = 'HELD', held_by, hold_expires_at
COMMIT;
```

`FOR UPDATE` makes concurrent buyers queue on the same rows. Always lock seats in a consistent order (for example sorted by seat id) to avoid **deadlock**, where two transactions each hold a seat the other wants. `FOR UPDATE SKIP LOCKED` exists but is for work queues, not seat contention. See [[backend/transactions-isolation]].

#### 3. Optimistic locking

Add a `version` column. Read, then update with a condition and check how many rows changed:

```sql
UPDATE show_seat
   SET status = 'HELD', held_by = $user, hold_expires_at = now() + interval '8 minutes',
       version = version + 1
 WHERE show_id = 42 AND seat_id = 10 AND status = 'AVAILABLE';
-- affected rows = 1 means you won; 0 means someone else did
```

The conditional update (`status = 'AVAILABLE'`) is itself an atomic **compare-and-set**, so even without a version column it is safe. No lock is held while the user thinks. This is usually the best DB approach for hot but not extreme contention.

#### 4. Distributed hold with TTL (Redis)

For very high traffic, hold seats in a fast store and write to the database only at confirmation:

```text
SET hold:show42:seatA5 <userId> NX EX 480
```

`NX` sets only if the key does not exist, `EX 480` expires it in 480 seconds. One caller wins; losers get nil. Expiry gives automatic release with no cleanup job. For multi-seat selections you need all-or-nothing: acquire seats one by one in sorted order, and if any fails, release those you took. A Lua script can do this atomically. See [[redis/distributed-locks]].

| Approach | Scope | Pros | Cons |
| --- | --- | --- | --- |
| In-process mutex | One process | Trivial | Fails with multiple servers |
| Pessimistic (`FOR UPDATE`) | One DB | Simple correctness | Holds locks, deadlock risk, contention |
| Optimistic (CAS update) | One DB | No long locks, scales | Retries on conflict |
| Redis `SET NX EX` | Cluster | Very fast, auto expiry | Extra system; DB must remain the source of truth |

### Booking flow

```mermaid
sequenceDiagram
  participant U as User
  participant S as BookingService
  participant DB as Database
  participant P as PaymentGateway
  U->>S: select seats A5 A6
  S->>DB: atomic hold seats with expiry
  DB-->>S: held
  S-->>U: seats held for 8 min
  U->>S: pay
  S->>P: charge with idempotency key
  P-->>S: success
  S->>DB: mark seats BOOKED, create booking
  S-->>U: confirmation
```

Rules that make it correct:

- **Hold before payment.** Never take money for seats you have not reserved.
- **Check the hold at confirmation.** If the hold expired while the user was on the payment page, the seat may now belong to someone else. Re-verify `held_by == user && hold_expires_at > now()` inside the confirming transaction.
- **Idempotency**: payment callbacks are retried. Use an idempotency key (the booking id) so a duplicate callback does not book twice or charge twice. See [[system-design/idempotency-exactly-once]].
- **Release on failure** and by a background sweeper for any holds missed (`UPDATE ... SET status='AVAILABLE' WHERE status='HELD' AND hold_expires_at < now()`).

## Example

### A thread-safe in-memory model (TypeScript)

This is the whiteboard-level answer: correct inside one process, with the seams where a database would plug in.

```ts
type SeatStatus = "AVAILABLE" | "HELD" | "BOOKED";

class ShowSeat {
  status: SeatStatus = "AVAILABLE";
  heldBy: string | null = null;
  holdExpiresAt = 0;
  constructor(readonly id: string, readonly price: number) {}
}

class Show {
  private seats = new Map<string, ShowSeat>();
  constructor(seatIds: string[], price: number) {
    seatIds.forEach(id => this.seats.set(id, new ShowSeat(id, price)));
  }

  /** All-or-nothing hold. Node runs this synchronously, so it is atomic in one process. */
  hold(user: string, ids: string[], ttlMs: number, now = Date.now()): boolean {
    const sorted = [...ids].sort(); // consistent order avoids deadlocks in lock-based languages
    const picked: ShowSeat[] = [];
    for (const id of sorted) {
      const s = this.seats.get(id);
      if (!s) return false;
      this.expireIfNeeded(s, now);
      if (s.status !== "AVAILABLE") return false; // nothing mutated yet
      picked.push(s);
    }
    picked.forEach(s => { s.status = "HELD"; s.heldBy = user; s.holdExpiresAt = now + ttlMs; });
    return true;
  }

  confirm(user: string, ids: string[], now = Date.now()): boolean {
    const picked = ids.map(id => this.seats.get(id));
    const ok = picked.every(s => s && s.status === "HELD" && s.heldBy === user && s.holdExpiresAt > now);
    if (!ok) return false;
    picked.forEach(s => { s!.status = "BOOKED"; });
    return true;
  }

  release(user: string, ids: string[]) {
    ids.forEach(id => {
      const s = this.seats.get(id);
      if (s && s.status === "HELD" && s.heldBy === user) { s.status = "AVAILABLE"; s.heldBy = null; }
    });
  }

  private expireIfNeeded(s: ShowSeat, now: number) {
    if (s.status === "HELD" && s.holdExpiresAt <= now) { s.status = "AVAILABLE"; s.heldBy = null; }
  }
}

const show = new Show(["A5", "A6"], 250);
console.log(show.hold("alice", ["A5", "A6"], 480_000)); // true
console.log(show.hold("bob", ["A6"], 480_000));         // false, held by alice
console.log(show.confirm("alice", ["A5", "A6"]));       // true
```

In Java or Go you would add a lock (per show, or per seat in sorted order). JavaScript's single thread makes the method atomic, but the same code split across `await` points would not be.

### Booking service with a strategy for pricing and payment

```ts
interface PricingStrategy { price(seat: ShowSeat, showTime: Date): number; }
class WeekendSurge implements PricingStrategy {
  price(seat: ShowSeat, t: Date) { return [0, 6].includes(t.getDay()) ? seat.price * 1.2 : seat.price; }
}

interface PaymentGateway { charge(amount: number, idempotencyKey: string): Promise<boolean>; }

class BookingService {
  constructor(private pay: PaymentGateway, private pricing: PricingStrategy) {}
  async book(show: Show, user: string, seatIds: string[], bookingId: string, total: number) {
    if (!show.hold(user, seatIds, 8 * 60_000)) throw new Error("seats unavailable");
    try {
      const paid = await this.pay.charge(total, bookingId); // idempotency key = booking id
      if (!paid || !show.confirm(user, seatIds)) throw new Error("payment or hold failed");
      return { bookingId, seatIds };
    } catch (e) {
      show.release(user, seatIds); // always free the seats on failure
      throw e;
    }
  }
}
```

Note the edge case this exposes: if payment succeeds but `confirm` fails because the hold expired, you have charged someone for seats you cannot give. Mitigations: extend the hold when payment starts, or refund automatically (a **compensating action**).

### Worked contention scenario

Two users click seat A5 at the same instant with an optimistic update:

1. Both run `UPDATE ... WHERE status='AVAILABLE'`.
2. The database serialises row updates. The first sees 1 row affected; the second finds the status is now `HELD` and reports 0 rows.
3. The second user gets "seat just taken" and is shown a refreshed seat map.

## Pitfalls

- Locking the `Seat` instead of the `ShowSeat`. A seat is free or taken per show.
- Check-then-act race: reading availability and then updating in two statements without a lock or conditional update.
- No expiry on holds, so abandoned carts block seats forever. Always pair a hold with a TTL and a sweeper.
- Charging before holding, or confirming without re-checking the hold after payment returns.
- Multi-seat holds that are not all-or-nothing, leaving a user with 3 of 4 seats. Roll back partial holds.
- Locking multiple seats in random order, which deadlocks. Sort the ids first.
- Using only a cache (Redis) as the source of truth. Redis holds are an optimisation; the booked state must be durable in the database.
- Forgetting idempotency on payment callbacks and on client retries.

> **Note:** Do not claim you "prevent" the race with an `if` in application code. The guarantee must come from an atomic primitive: a mutex in one process, a row lock or conditional update in a database, or `SET NX` in Redis.

## Revision questions

<details>
<summary>How do you prevent two users booking the same seat?</summary>

Make the transition Available to Held atomic. In one process use a mutex; across servers use a database conditional update (`WHERE status='AVAILABLE'` and check affected rows), `SELECT ... FOR UPDATE`, or a Redis `SET NX EX`. The loser gets a clear failure and a refreshed seat map.

</details>

<details>
<summary>Why model ShowSeat separately from Seat?</summary>

A Seat is a physical chair that belongs to a screen. Availability and price depend on the show, so the per-show state lives in `ShowSeat`. It is also the unit you lock and the row that carries status, holder, expiry and version.

</details>

<details>
<summary>Optimistic versus pessimistic locking here: which and why?</summary>

Pessimistic locks rows up front, simple but it blocks and risks deadlocks under hot contention. Optimistic uses a conditional update or version check and retries or fails on conflict, with no lock held during user think time. For seat holds, a conditional update is usually best because conflicts are quick to detect and the user just picks another seat.

</details>

<details>
<summary>What happens if payment succeeds after the hold has expired?</summary>

The seat may have been re-held or booked by someone else. Verify the hold inside the confirming transaction. If it fails, issue an automatic refund (compensating action). Reduce the window by extending the hold when payment starts and by using generous timeouts.

</details>

<details>
<summary>How would you scale this to a blockbuster opening?</summary>

Serve seat maps from cache, do holds in Redis with TTL, shard by show id, queue users in a virtual waiting room to cap concurrent bookers, and keep the database as the durable source of truth written at confirmation. See the ticket booking system design case study.

</details>

## Related

- [[low-level-design]] for the LLD approach and UML
- [[lld-parking-lot]] and [[lld-elevator-system]] for the other worked designs
- [[concurrency-concepts]] for races, atomicity and locking trade-offs
- [[backend/transactions-isolation]] for isolation levels and row locks
- [[redis/distributed-locks]] for `SET NX EX` and its failure modes
- [[system-design/idempotency-exactly-once]] for safe payment retries
- [[system-design/design-ticket-booking]] for the system-design (distributed) version
