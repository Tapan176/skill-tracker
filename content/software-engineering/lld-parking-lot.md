---
title: "LLD: parking lot"
summary: "Worked low-level design of a multi-floor parking lot: requirements, entities, class diagram, spot allocation and fee strategies, thread-safe TypeScript code, tests and extensions."
parent: low-level-design
order: 10
level: intermediate
tags: [lld, design-patterns, oop, interview]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/strategy
  - https://www.uml-diagrams.org/class-diagrams-overview.html
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
---

## TL;DR

The parking lot is the standard LLD warm-up. Model `Vehicle`, `ParkingSpot`, `Floor`, `Ticket` and a `ParkingLot` service; use **Strategy** for spot allocation and fee calculation, enums for fixed types, and an atomic "claim the spot" step so two cars can never take the same spot. Park returns a ticket; unpark takes the ticket, computes the fee, frees the spot.

## Explained simply

### The problem, before any jargon

"Design a parking lot" is the classic first low-level design (LLD) exercise. You are not asked for a database or servers. You are asked to decide which **classes** exist, what each one is responsible for, and how they talk, so that the code is easy to extend.

The lot has to answer a few everyday questions:

- A car arrives. Which free spot should it get, and what proof (ticket) does it receive?
- The car leaves. How much does it owe, and how does its spot become free again?
- Two entry gates at the same moment: how do we make sure both cars do not get the same spot?

The design challenge is that the *rules* (how to choose a spot, how to price) change from lot to lot, but the *flow* (park, ticket, unpark, pay) does not. A good design keeps those two things separate.

### The picture to keep in your head

Think of a real multi-storey car park building.

- A **guard at the entrance** (the `ParkingLot` class) looks at your vehicle, asks each floor which compatible spaces are free, picks one using a house rule, marks it taken and hands you a paper **ticket** with the time.
- A **floor** (`Floor`) owns many **spots** (`ParkingSpot`). A spot is small, big or motorcycle-sized, and either empty or holding one vehicle.
- The **house rule** for picking a spot, for example "lowest floor first" or "smallest spot that fits", is a replaceable policy. In code this is the **Strategy pattern**: put each rule behind an interface (`SpotAllocationStrategy`) so you can swap rules without editing the guard.
- The **price list** is another Strategy (`FeeStrategy`): hourly rate, free first 15 minutes, daily cap.
- At exit, a guard reads the ticket, checks it is real and unused, looks up the price list, and marks the spot free.

Which vehicle fits which spot (the assumption used in this topic): a motorcycle fits any spot, a car fits compact or large, a truck fits large only.

Where the picture breaks: a human guard does one thing at a time. Software has several gates running at once, so "is the spot free? then take it" must be one **atomic** step (indivisible: nothing can sneak in between the check and the take).

### Step by step: park, then unpark

Setup: one floor with three spots: `0-M1` (motorcycle), `0-C1` (compact), `0-L1` (large). Rates per hour: motorcycle 10, car 20, truck 50. First 15 minutes are free. Strategy: smallest compatible spot first. Clock starts at 10:00.

1. A car (plate KA01AB1234) arrives. A car may use compact or large.
2. `park` gathers free compatible spots: `0-C1` and `0-L1`.
3. The allocation strategy prefers the smallest size: it picks `0-C1`.
4. `park` calls `tryOccupy` on `0-C1`. That checks "is it empty?" and sets the occupant in one step. It returns true.
5. A `Ticket` is created and stored as active: id `T1`, plate, spot `0-C1`, entry time 10:00. The ticket is **immutable** (never changed after creation) so nobody can tamper with the entry time.
6. A second car arrives. `0-C1` is taken, so it gets `0-L1`.
7. A truck arrives. It needs a large spot, none is free, so `park` fails with a clear "lot is full" message.
8. At 12:20 (140 minutes later) the first car leaves with ticket `T1`. `unpark` finds the ticket, computes the fee: minus 15 grace minutes gives 125 billable minutes, divided by 60 and rounded up gives 3 hours, 3 x 20 = **60**.
9. The spot `0-C1` is released and the ticket is removed from the active set, so using it a second time throws an error.

### Why the claim step is atomic

Suppose two gates both look, both see `0-C1` free, and both then set it. That is a **check-then-act race**: the world changed between "check" and "act". The fix is to put the check and the set inside one method (`tryOccupy`) guarded by a lock or an atomic compare-and-set. `park` then loops: choose a candidate, try to occupy it, and if someone else won, choose again. Exactly one gate wins any given spot.

If the lot later runs as several servers, the lock moves into the database as a conditional update, `UPDATE spot SET vehicle = ? WHERE id = ? AND vehicle IS NULL`, and you check how many rows changed. See [[backend/transactions-isolation]].

### Stacking pricing rules

Rather than a class per combination, wrap rules like layers: a `DailyCap` that wraps an `HourlyFee`. This is the **Decorator pattern**: the wrapper has the same interface as the thing inside it and adjusts its result. Adding a new rule means adding a class and changing the wiring, not editing the lot.

### Keep these small habits

- Use enums for fixed sets (vehicle types, spot types).
- Inject a clock function instead of calling "now" inside the logic, so tests can move time.
- Do not create a subclass per vehicle type if they behave identically. An enum field is enough.
- State rounding rules out loud: does a partial hour round up, and does the grace period apply before rounding?

### How you will use this

- In an interview: ask requirements first, list nouns (entities) and verbs (services), draw the class diagram, then say where the two Strategies plug in and where atomicity is enforced. The concurrency answer is usually the "one more thing" the interviewer wants.
- Expected follow-ups and one-line answers: EV spots (a flag plus an allocation strategy that filters on it), a new vehicle type (add an enum value and a compatibility row), display boards (Observer pattern: spots publish events), lost ticket (look up by plate, charge the maximum daily rate).
- Faster lookup: keep a free-spot index per spot type instead of scanning every spot. The interface stays the same.
- See also [[low-level-design]], [[lld-movie-ticket-booking]] and [[solid-principles]].

## Core idea

### Step 1: requirements

Always ask first. For this problem, state these assumptions:

**Functional**

- A lot has multiple **floors**, each with many **spots**.
- Spot types: `MOTORCYCLE`, `COMPACT`, `LARGE`, plus an `EV` flag (charging) as an extension. A vehicle may use a spot of its own size or larger.
- Vehicle types: `MOTORCYCLE`, `CAR`, `TRUCK`.
- `park(vehicle)` assigns a free spot and returns a **ticket** (entry time, spot). If full, return a clear failure.
- `unpark(ticket)` computes the fee from duration and vehicle type, takes payment, frees the spot.
- Entry and exit gates may be several and used concurrently.
- Show free spot counts per type.

**Non-functional**

- Thread safe: two gates cannot hand out the same spot.
- Extensible: new vehicle types, pricing rules and allocation rules without editing core classes.
- In memory (a repository interface lets us swap storage later).

**Out of scope**: reservations, real payment integration, hardware sensors.

### Step 2: entities (nouns) and services (verbs)

| Noun | Kind | Responsibility |
| --- | --- | --- |
| `Vehicle` | entity | Plate number and `VehicleType` |
| `VehicleType` | enum | MOTORCYCLE, CAR, TRUCK |
| `SpotType` | enum | MOTORCYCLE, COMPACT, LARGE |
| `ParkingSpot` | entity | Id, type, current vehicle; atomic `tryOccupy` and `release` |
| `Floor` | entity | Owns spots, finds free spots by type |
| `Ticket` | value object | Id, plate, spot id, entry time (immutable) |
| `ParkingLot` | service/facade | `park` and `unpark`, orchestrates strategies |
| `SpotAllocationStrategy` | interface | Chooses a spot among free ones |
| `FeeStrategy` | interface | Computes price from duration and type |
| `PaymentProcessor` | interface | Charges the fee (extension point) |

Which compatibility rule applies: motorcycle fits any spot; car fits COMPACT or LARGE; truck fits LARGE only.

### Step 3: class diagram

```mermaid
classDiagram
  class ParkingLot {
    -Floor[] floors
    -SpotAllocationStrategy allocation
    -FeeStrategy feeStrategy
    -Map~string, Ticket~ activeTickets
    +park(vehicle) Ticket
    +unpark(ticketId, exitTime) number
    +availability() Map
  }
  class Floor {
    +int number
    -ParkingSpot[] spots
    +freeSpots(type) ParkingSpot[]
  }
  class ParkingSpot {
    +string id
    +SpotType type
    -Vehicle occupant
    +tryOccupy(vehicle) bool
    +release() void
    +isFree() bool
  }
  class Vehicle {
    +string plate
    +VehicleType type
  }
  class Ticket {
    +string id
    +string plate
    +string spotId
    +Date entryTime
  }
  class SpotAllocationStrategy {
    <<interface>>
    +choose(candidates, vehicle) ParkingSpot
  }
  class FeeStrategy {
    <<interface>>
    +fee(type, minutes) number
  }
  class NearestFirstAllocation
  class HourlyFee
  class FlatPlusHourlyFee
  ParkingLot "1" *-- "1..*" Floor
  Floor "1" *-- "1..*" ParkingSpot
  ParkingSpot "0..1" o-- Vehicle
  ParkingLot ..> Ticket
  ParkingLot --> SpotAllocationStrategy
  ParkingLot --> FeeStrategy
  SpotAllocationStrategy <|.. NearestFirstAllocation
  FeeStrategy <|.. HourlyFee
  FeeStrategy <|.. FlatPlusHourlyFee
```

Relationship notes: floors and spots are **composition** (a spot has no meaning outside its floor); the vehicle is only an **aggregation** because it exists outside the lot; strategies are **associations** held through interfaces.

### Step 4: design decisions and the patterns behind them

#### Strategy for allocation

Different lots want different rules: nearest to the entrance, lowest floor, fill one floor before opening the next, or reserve spots near the lift for EVs. Each is a `SpotAllocationStrategy`. Common variants:

| Allocation strategy | Idea | Good for |
| --- | --- | --- |
| Nearest-first | Lowest floor, lowest spot number | Simple, short walks |
| Best-fit by size | Smallest spot that fits the vehicle | Keeps large spots free for trucks |
| Fill-floor-first | Fill one floor before the next | Shut down unused floors, save lighting |
| Spread / balanced | Pick the floor with most free spots | Reduce congestion at ramps |
| Nearest-to-exit or nearest-to-lift | Pre-ranked by distance | Malls and airports |
| Reserved or EV-aware | Filter by flags first | Charging, disabled bays |

#### Strategy for fees

| Fee strategy | Formula | Example |
| --- | --- | --- |
| Hourly flat rate | `ceil(hours) * rate[type]` | Car at 20 per hour |
| Free grace plus hourly | First 15 minutes free | Short pick-ups |
| Tiered / slab | Cheaper rate after N hours | Long stay |
| Daily cap | `min(computed, dailyMax)` | Airports |
| Peak and off-peak | Rate depends on time window | City centre |
| Flat entry plus hourly | Entry fee plus rate | Events |
| Subscription / membership | Zero or discounted | Residents |

A **Decorator** can stack these (`DailyCap(Grace(Hourly))`) so rules combine without a class per combination.

#### Atomic claim, no check-then-act

Never write "if spot is free, then set occupant" from two places; between the check and the set another thread can interleave. Put the check and set inside `ParkingSpot.tryOccupy` so it is one atomic step (a lock or, in JavaScript's single-threaded model, one synchronous block; in Java a `compareAndSet` or `synchronized`; in Go a mutex). `ParkingLot.park` retries with the next candidate if `tryOccupy` loses a race.

#### Immutable Ticket

`Ticket` is a value object: created once, never mutated. `activeTickets` in the lot maps ticket id to ticket so `unpark` can validate that the ticket is real and not used twice.

### Step 5: sequence of the main flows

```mermaid
sequenceDiagram
  participant G as Entry gate
  participant L as ParkingLot
  participant A as AllocationStrategy
  participant S as ParkingSpot
  G->>L: park(vehicle)
  L->>A: choose(free compatible spots)
  A-->>L: spot
  L->>S: tryOccupy(vehicle)
  S-->>L: true
  L-->>G: Ticket
  Note over G,S: later, at the exit gate
  G->>L: unpark(ticketId)
  L->>L: feeStrategy.fee(type, minutes)
  L->>S: release()
  L-->>G: amount due
```

## Example

### Complete TypeScript implementation

```ts
// ---------- enums and value types ----------
enum VehicleType { MOTORCYCLE = "MOTORCYCLE", CAR = "CAR", TRUCK = "TRUCK" }
enum SpotType { MOTORCYCLE = "MOTORCYCLE", COMPACT = "COMPACT", LARGE = "LARGE" }

// Which spot sizes may hold which vehicle, ordered smallest to largest (best-fit first)
const COMPATIBLE: Record<VehicleType, SpotType[]> = {
  [VehicleType.MOTORCYCLE]: [SpotType.MOTORCYCLE, SpotType.COMPACT, SpotType.LARGE],
  [VehicleType.CAR]: [SpotType.COMPACT, SpotType.LARGE],
  [VehicleType.TRUCK]: [SpotType.LARGE],
};

class Vehicle {
  constructor(readonly plate: string, readonly type: VehicleType) {}
}

class Ticket {
  constructor(
    readonly id: string,
    readonly plate: string,
    readonly spotId: string,
    readonly vehicleType: VehicleType,
    readonly entryTime: Date,
  ) {}
}

// ---------- entities ----------
class ParkingSpot {
  private occupant: Vehicle | null = null;
  constructor(readonly id: string, readonly type: SpotType, readonly floor: number) {}

  isFree() { return this.occupant === null; }

  // Check and set in ONE step. In Java use synchronized/CAS; in Go a mutex.
  tryOccupy(v: Vehicle): boolean {
    if (this.occupant !== null) return false;
    this.occupant = v;
    return true;
  }
  release() { this.occupant = null; }
}

class Floor {
  constructor(readonly number: number, readonly spots: ParkingSpot[]) {}
  freeSpots(types: SpotType[]): ParkingSpot[] {
    return this.spots.filter(s => s.isFree() && types.includes(s.type));
  }
}

// ---------- strategies ----------
interface SpotAllocationStrategy {
  choose(candidates: ParkingSpot[], vehicle: Vehicle): ParkingSpot | undefined;
}

// Best-fit: smallest compatible size first, then lowest floor/id
class BestFitAllocation implements SpotAllocationStrategy {
  choose(candidates: ParkingSpot[], vehicle: Vehicle) {
    const order = COMPATIBLE[vehicle.type];
    return [...candidates].sort((a, b) =>
      order.indexOf(a.type) - order.indexOf(b.type) ||
      a.floor - b.floor || a.id.localeCompare(b.id))[0];
  }
}

interface FeeStrategy { fee(type: VehicleType, minutes: number): number }

class HourlyFee implements FeeStrategy {
  constructor(private rates: Record<VehicleType, number>, private graceMinutes = 0) {}
  fee(type: VehicleType, minutes: number) {
    const billable = Math.max(0, minutes - this.graceMinutes);
    return Math.ceil(billable / 60) * this.rates[type];
  }
}

// Decorator-style cap, stackable on any FeeStrategy
class DailyCap implements FeeStrategy {
  constructor(private inner: FeeStrategy, private capPerDay: number) {}
  fee(type: VehicleType, minutes: number) {
    const days = Math.floor(minutes / 1440);
    const rest = minutes % 1440;
    return days * this.capPerDay + Math.min(this.inner.fee(type, rest), this.capPerDay);
  }
}

// ---------- service / facade ----------
class ParkingLot {
  private active = new Map<string, Ticket>();
  private seq = 0;

  constructor(
    private floors: Floor[],
    private allocation: SpotAllocationStrategy,
    private feeStrategy: FeeStrategy,
    private now: () => Date = () => new Date(),     // injectable clock for tests
  ) {}

  park(vehicle: Vehicle): Ticket {
    const types = COMPATIBLE[vehicle.type];
    if ([...this.active.values()].some(t => t.plate === vehicle.plate))
      throw new Error(`vehicle ${vehicle.plate} is already parked`);

    // Retry loop: another gate may grab our choice between choose() and tryOccupy()
    for (;;) {
      const candidates = this.floors.flatMap(f => f.freeSpots(types));
      const spot = this.allocation.choose(candidates, vehicle);
      if (!spot) throw new Error("lot is full for " + vehicle.type);
      if (spot.tryOccupy(vehicle)) {
        const ticket = new Ticket(`T${++this.seq}`, vehicle.plate, spot.id, vehicle.type, this.now());
        this.active.set(ticket.id, ticket);
        return ticket;
      }
    }
  }

  unpark(ticketId: string): number {
    const ticket = this.active.get(ticketId);
    if (!ticket) throw new Error("invalid or already used ticket");
    const minutes = Math.ceil((this.now().getTime() - ticket.entryTime.getTime()) / 60000);
    const amount = this.feeStrategy.fee(ticket.vehicleType, minutes);
    this.floors.flatMap(f => f.spots).find(s => s.id === ticket.spotId)!.release();
    this.active.delete(ticketId);                    // ticket can only be used once
    return amount;
  }

  availability(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const t of Object.values(SpotType)) {
      out[t] = this.floors.reduce((n, f) => n + f.freeSpots([t]).length, 0);
    }
    return out;
  }
}

// ---------- demo with a fake clock ----------
let clock = new Date("2026-12-08T10:00:00Z");
const floor0 = new Floor(0, [
  new ParkingSpot("0-M1", SpotType.MOTORCYCLE, 0),
  new ParkingSpot("0-C1", SpotType.COMPACT, 0),
  new ParkingSpot("0-L1", SpotType.LARGE, 0),
]);
const lot = new ParkingLot(
  [floor0],
  new BestFitAllocation(),
  new DailyCap(new HourlyFee({ MOTORCYCLE: 10, CAR: 20, TRUCK: 50 }, 15), 150),
  () => clock,
);

const t1 = lot.park(new Vehicle("KA01AB1234", VehicleType.CAR));
console.log(t1.spotId, lot.availability());
// 0-C1 { MOTORCYCLE: 1, COMPACT: 0, LARGE: 1 }

const t2 = lot.park(new Vehicle("KA05XY9999", VehicleType.CAR));
console.log(t2.spotId);
// 0-L1   (compact is taken, a car may use a large spot)

try { lot.park(new Vehicle("KA09ZZ0001", VehicleType.TRUCK)); }
catch (e) { console.log((e as Error).message); }
// lot is full for TRUCK

clock = new Date("2026-12-08T12:20:00Z");           // 140 minutes later
console.log(lot.unpark(t1.id));
// 3 hours billable after 15 min grace: ceil(125/60)=3 -> 3 * 20 = 60
```

Complexity of `park`: scanning candidates is O(S) for S spots, plus a sort of the free ones. To make it O(1) or O(log S), keep a **free-spot index** per spot type (a min-heap or sorted set keyed by floor and number) and pop from it; the interface stays the same, only `Floor.freeSpots` changes.

### Scaling the allocation: indexed version sketch

```ts
// Per-type min-heap of free spots keyed by (floor, id). park = pop O(log S), unpark = push O(log S).
// With threads, guard each heap with its own lock or use a concurrent priority queue.
class FreeIndex {
  private byType = new Map<SpotType, ParkingSpot[]>();  // keep sorted, or swap for a real heap
  take(types: SpotType[]): ParkingSpot | undefined {
    for (const t of types) {
      const list = this.byType.get(t);
      if (list && list.length) return list.shift();     // smallest compatible type first = best fit
    }
  }
  give(spot: ParkingSpot) {
    const list = this.byType.get(spot.type) ?? [];
    list.push(spot);
    list.sort((a, b) => a.floor - b.floor || a.id.localeCompare(b.id));
    this.byType.set(spot.type, list);
  }
}
```

### Tests worth stating aloud

| Test | Expectation |
| --- | --- |
| Park until full, then park again | Clear "lot is full" error, no state corruption |
| Unpark twice with the same ticket | Second call throws |
| Truck with only compact spots free | Rejected |
| Motorcycle with only large free | Allowed, uses the large spot |
| Fee at 14 minutes with 15 grace | 0 |
| Fee over 24 hours with daily cap | Capped per day |
| Two concurrent parks for the last spot | Exactly one succeeds |

### Extension talk (what interviewers ask next)

| Follow-up | Answer |
| --- | --- |
| Add EV charging spots | Add `isEV` flag on spot, an `EvAwareAllocation` filtering strategy; billing adds a charge strategy via Decorator |
| Add a new vehicle type (bus) | Add enum value and a compatibility row; no change in `ParkingLot` |
| Multiple payment methods | `PaymentProcessor` interface with cash, card, UPI implementations (Strategy), chosen at exit |
| Display boards | Observer: spots publish "occupied/freed" events; boards subscribe |
| Reservations | `Reservation` entity with time window; allocation excludes reserved spots; expiry job releases no-shows |
| Persistence | `TicketRepository` interface with in-memory and SQL implementations; unique constraint on active spot id is the database equivalent of `tryOccupy` |
| Distributed gates | A database with a conditional update (`UPDATE spot SET vehicle=? WHERE id=? AND vehicle IS NULL`) replaces the in-memory lock; see [[backend/transactions-isolation]] |
| Lost ticket | Look up by plate in `active`, charge max daily rate |

## Pitfalls

- **Check-then-act race**: separate `isFree()` and `occupy()` calls from the lot allow double assignment. Combine into `tryOccupy` and handle failure by retrying.
- **Vehicle subclasses per type with no behaviour**: `Car extends Vehicle` with nothing different is noise. An enum field is enough until types differ in behaviour.
- **Fee logic inside `ParkingLot`**: a growing `switch` on vehicle type breaks Open/Closed. Keep pricing behind `FeeStrategy`.
- **Using the real clock in logic**: untestable fees. Inject a clock function as shown.
- **Mutable Ticket**: if anyone can change entry time, fees can be tampered with. Keep it immutable and validated against `active`.
- **Wrong rounding rule**: decide whether partial hours round up and whether grace applies before rounding; state it in requirements.
- **Spot lookup by scanning everything on each unpark**: fine for a demo, but store `spotId -> spot` in a map in production code.
- **Global Singleton lot**: tempting but makes tests share state. Construct one lot in `main` and inject it.

> **Note:** The expected "one more thing" is concurrency. Say explicitly where atomicity is enforced (`tryOccupy`) and what changes if the lot becomes a distributed service (a conditional database write instead of an in-memory lock).

## Revision questions

<details>
<summary>Walk me through the classes in a parking lot design and their relationships.</summary>

`ParkingLot` composes `Floor`s, which compose `ParkingSpot`s (composition: spots do not outlive floors). A spot may hold a `Vehicle` (aggregation). `park` returns an immutable `Ticket`. `ParkingLot` depends on two interfaces, `SpotAllocationStrategy` and `FeeStrategy`, injected through the constructor, so rules can change without touching the lot.

</details>

<details>
<summary>How do you prevent two vehicles from being given the same spot?</summary>

Make claiming atomic: `ParkingSpot.tryOccupy` checks and sets the occupant in a single synchronised step (lock, compare-and-set, or a conditional database update). `park` loops: choose a candidate, try to occupy, and pick again if another thread won. Never do an unsynchronised "is free" then "occupy".

</details>

<details>
<summary>How would you support different pricing models without changing the core class?</summary>

Define a `FeeStrategy` interface and implement hourly, tiered, peak/off-peak, grace-period and daily-cap variants. Combine rules with the Decorator pattern (cap wrapping hourly). `ParkingLot` only calls `fee(type, minutes)`, so adding a rule means adding a class and changing the wiring.

</details>

<details>
<summary>How would you make spot allocation faster than scanning all spots?</summary>

Maintain a free-spot index per spot type, such as a min-heap or sorted set keyed by floor and number. `park` pops the best candidate in O(log S) and `unpark` pushes the spot back. Guard each index with a lock or use a concurrent structure, and keep the allocation interface unchanged.

</details>

<details>
<summary>How would this design change if the lot ran as a distributed service with several servers?</summary>

In-memory locks no longer protect shared state, so the source of truth moves to a database. Claiming a spot becomes a conditional update that succeeds only if the spot is still free (or optimistic version check), and tickets are rows with a unique active constraint. Add idempotency keys on `park` requests so retries do not create duplicate tickets.

</details>

<details>
<summary>Why model Ticket as immutable?</summary>

Entry time, vehicle and spot must not change after issue, otherwise fees could be tampered with or the wrong spot released. Immutable value objects are also safe to share across threads and easy to reason about in tests.

</details>

## Related

- [[low-level-design]] for the general method used here
- [[lld-elevator-system]] for another worked design with state and scheduling
- [[lld-movie-ticket-booking]] for seat locking under concurrency
- [[design-patterns-behavioral]] for Strategy and Observer
- [[design-patterns-structural]] for the Decorator used to stack fee rules
- [[design-patterns-creational]] for factories and dependency injection
- [[solid-principles]] for Open/Closed and Dependency Inversion in this design
- [[backend/transactions-isolation]] for the database version of the atomic claim
