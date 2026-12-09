---
title: "LLD: elevator system"
summary: "Worked low-level design of a multi-elevator controller: requirements, entities, the elevator state machine, SCAN scheduling and dispatch as swappable strategies, the observer for displays, and TypeScript code."
parent: low-level-design
order: 20
level: advanced
tags: [lld, design-patterns, state-machine, interview]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/strategy
  - https://refactoring.guru/design-patterns/state
  - https://en.wikipedia.org/wiki/Elevator_algorithm
  - https://www.uml-diagrams.org/state-machine-diagrams.html
---

## TL;DR

An elevator system is the classic LLD problem about **state** and **scheduling**. Model each car as a small state machine (idle, moving up, moving down, doors open), keep its pending stops in an ordered structure, and put "which car answers this call" and "which stop next" behind **strategy** interfaces so you can swap algorithms. The hard parts interviewers probe are the SCAN ordering of stops, dispatching hall calls to the best car, and keeping state transitions legal.

## Explained simply

### The problem, before any jargon

"Design an elevator system" is a favourite **low-level design (LLD)** interview question. LLD means turning a problem into concrete classes, their data and their methods, as opposed to high-level design, which is about servers and databases. The elevator is popular because it looks simple and is not.

Think about what goes wrong with the obvious approach, "serve requests in the order they were pressed". Someone at floor 9 presses the button, then someone at floor 2, then floor 8. A car serving them in arrival order goes 9, down to 2, back up to 8: it zigzags, wastes time and annoys everyone inside. With three cars it gets worse: which car should answer floor 7? And a car must never do something physically absurd, like moving with its doors open. A good design answers three questions cleanly: what situation is each car in, in what order does a car visit its floors, and which car gets each new request.

### The picture to keep in your head

Picture three buses that only drive up and down one long street, plus a dispatcher with a radio.

- Each bus is an **elevator car**. A bus can only be in a few situations: parked, driving, or stopped with doors open (plus "broken down"). A fixed set of situations with clear rules for moving between them is a **state machine**. The situations are **states** (`IDLE`, `MOVING`, `DOORS_OPEN`, `OUT_OF_SERVICE`); the rules are **transitions** (a moving car that reaches a stop goes to `DOORS_OPEN`, never straight to `IDLE`).
- Each bus driver follows one rule: keep going the way you are going and stop for everyone on the way; when nobody ahead wants anything, turn around. This is the **elevator algorithm**, also called **SCAN**. The version that turns at the last request rather than at the end of the street is called **LOOK**, and it is what real elevators and this topic's code do.
- Someone waving from the pavement at stop 7 and saying "I want to go up" is a **hall call** (floor plus direction). A passenger already on board pressing "8" is a **car call** (just a destination).
- The dispatcher decides which bus answers each hall call. The decision rule is kept separate, behind an interface with one method `pickCar(...)`, so you can swap "nearest bus" for "cheapest bus" without touching the buses. That swappable rule is the **Strategy pattern**.
- Signs at each stop showing where the bus is subscribe to the bus's announcements. Whenever the bus changes floor or state, it tells every subscriber. That is the **Observer pattern**.

Where the analogy breaks: buses pick up anyone at any stop. An elevator travelling up should not stop for a hall call that wants to go *down*, which is why hall calls carry a direction.

### Step by step: one car sweeping its stops

To make SCAN work, each car keeps two sorted lists: `up` (floors above to visit, ascending) and `down` (floors to visit after turning, descending). A new stop goes into the list for the sweep that will pass it.

Start: car at floor 4, direction UP, `up = [6, 9]`, `down = []`. A passenger inside presses 2. Since 2 is below the car while it moves up, it goes into `down = [2]` to be served after the turn. Each **tick** is one time unit: move one floor, or run one door cycle.

| Tick | What happens | Floor | State | up | down |
| --- | --- | --- | --- | --- | --- |
| 1 | move up | 5 | MOVING | [6, 9] | [2] |
| 2 | reach 6, remove it, open doors | 6 | DOORS_OPEN | [9] | [2] |
| 3 | close doors; stops remain ahead, keep going UP | 6 | MOVING | [9] | [2] |
| 4 | move up | 7 | MOVING | [9] | [2] |
| 5 | move up | 8 | MOVING | [9] | [2] |
| 6 | reach 9, open doors | 9 | DOORS_OPEN | [] | [2] |
| 7 | close doors; nothing ahead, `down` not empty, reverse | 9 | MOVING (DOWN) | [] | [2] |
| 8 to 13 | move down one floor each tick | 8 to 3 | MOVING | [] | [2] |
| 14 | reach 2, open doors | 2 | DOORS_OPEN | [] | [] |
| 15 | close doors; nothing left anywhere | 2 | IDLE | [] | [] |

Arrival order would have gone 6, 9, 2 here too, but add a later press of 5 while the car is at 7 going up and the difference shows: SCAN puts 5 in `down` and serves it on the way back, instead of reversing in the middle of the up sweep.

### Choosing which car answers a hall call

The topic's `CostBasedStrategy` gives each car a score and picks the lowest:

`cost = distance to the floor + 2 × pending stops + 20 if the car is not "on the way"`

"On the way" means idle, or already heading toward the floor in the requested direction. In the topic's trace, car 1 is idle at floor 0 and car 2 is idle at floor 10. A hall call "UP at floor 3" costs car 1: 3 + 0 + 0 = 3, and car 2: 7 + 0 + 0 = 7. Car 1 wins. The weights (2 and 20) are illustrative: real systems tune them. Simpler strategies exist (nearest car, fewest pending stops), but nearest car ignores direction and can pick a car heading away.

### How the pieces fit

- `ElevatorController` receives hall calls, asks the strategy for a car, and calls `tick()` on every car.
- `ElevatorCar` owns its floor, direction, state and the two stop lists, and enforces legal transitions.
- `DispatchStrategy` is the swappable "which car" rule.
- Display panels implement `CarObserver` and react to `onChange`.
- For concurrency, the simplest safe design is one loop: button presses go into a queue, and a single loop drains it and ticks the cars, so no locks are needed.

### How you will use this

- In an interview, state requirements first (floors, cars, hall versus car calls, what is out of scope), then draw the state machine, then explain SCAN, then dispatch.
- Name the patterns where they appear: State for car behaviour, Strategy for dispatch, Observer for displays.
- Mention **starvation** (a request never served because others keep winning): SCAN avoids it, "shortest trip first" does not.
- Outside interviews, the same shape (a state machine plus a swappable scheduling rule) fits disk schedulers, job queues and delivery routing.

## Core idea

### Step 1: requirements and scope

Always clarify before drawing classes. A reasonable scope for a 45-minute interview:

- A building has `F` floors and `N` elevator cars (for example 20 floors, 3 cars).
- **Hall call**: a passenger on a floor presses UP or DOWN outside the car. **Car call** (also called a cabin or destination request): a passenger inside presses a floor button.
- The system decides which car serves each hall call and in what order each car visits its floors.
- Doors open at a stop, wait, close, then the car continues.
- Out of scope unless asked: weight limits, fire mode, destination-dispatch keypads, maintenance mode (mention them as extensions).

Non-functional points to state aloud: requests arrive concurrently, a car never reverses direction with passengers still wanting to go the current way, and no request starves forever (**starvation** means a request that is never served because others keep winning).

### Step 2: find the entities (nouns)

| Noun | Becomes | Responsibility |
| --- | --- | --- |
| Building / system | `ElevatorController` | Receives hall calls, dispatches to a car |
| Elevator car | `ElevatorCar` | Owns current floor, direction, state, stop set |
| Button press | `Request` (hall or car) | Floor plus direction (hall) or destination (car) |
| Direction | `Direction` enum | UP, DOWN, IDLE |
| Door | `Door` | open/close; can be part of the car |
| Display / panel | `Observer` | Shows floor and direction |

### Step 3: the elevator as a state machine

A **state machine** is a model with a fixed set of states and rules for which events move you between them. For a car the states are:

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> MovingUp: stop above
  Idle --> MovingDown: stop below
  Idle --> DoorsOpen: stop at this floor
  MovingUp --> DoorsOpen: arrived at a stop
  MovingDown --> DoorsOpen: arrived at a stop
  DoorsOpen --> MovingUp: stops remain above
  DoorsOpen --> MovingDown: stops remain below
  DoorsOpen --> Idle: no stops left
  Idle --> OutOfService: fault
  OutOfService --> Idle: reset
```

Two implementation styles:

1. **Enum plus switch** in `ElevatorCar.step()`. Simple, fine for four states.
2. **State pattern**: each state is a class (`IdleState`, `MovingUpState`, ...) implementing `handle(car)`. Adding `OutOfService` means adding a class, not editing a giant switch. Use this when you are asked to show patterns or when behaviour per state differs a lot.

### Step 4: SCAN scheduling inside one car

How should a car order its stops? Naive first-come-first-served makes the car zigzag. The **elevator algorithm (SCAN)** is the standard answer and is literally named after this problem:

- Keep going in the current direction, serving every stop on the way.
- When no stops remain ahead, reverse direction (or go idle).

Implementation: keep two sorted sets per car, `upStops` (floors above that we visit ascending) and `downStops` (floors below, visited descending). A request goes into the set matching where it lies relative to the current floor and the car's direction. A min-heap for up and a max-heap for down give O(log n) insertion and O(1) peek; a `TreeSet`-like sorted structure also works. In TypeScript, a sorted array with binary insertion is fine for a building with dozens of floors.

Rules for placing a stop at floor `f` given car at floor `c` moving direction `d`:

- Moving UP and `f > c`: add to `upStops` (served on this sweep).
- Moving UP and `f <= c`: add to `downStops` (served after reversing).
- Moving DOWN: mirror image.
- IDLE: pick direction toward `f`.

Variants to name: **LOOK** (reverse at the last request instead of the building end, which is what real cars do and what the above describes), **C-SCAN** (serve one direction only, then jump back), **FCFS** and **SSTF** (shortest seek time first, which can starve far floors).

### Step 5: dispatching hall calls across cars

When a passenger presses UP on floor 7, the controller must choose a car. Put this behind a **strategy**: an interface with one method, `pickCar(cars, request)`. Concrete strategies:

| Strategy | Rule | Pros | Cons |
| --- | --- | --- | --- |
| Nearest car | Minimum `abs(car.floor - f)` | Trivial | Ignores direction; may pick a car moving away |
| Direction-aware nearest | Prefer idle cars or cars moving toward `f` in the same direction; else nearest | Realistic, cheap | Needs careful tie-breaking |
| Least loaded | Fewest pending stops | Balances work | May choose a far car |
| Cost function | `cost = distance + stopsBefore * penalty` | Tunable, best results | Needs tuning |
| Zoning | Each car owns floor ranges | Predictable | Wasteful off-peak |

The cost-function approach is what most real controllers approximate: estimate the time for each car to reach the floor given its current sweep, pick the minimum.

### Step 6: class diagram

```mermaid
classDiagram
  class ElevatorController {
    -cars: ElevatorCar[]
    -dispatch: DispatchStrategy
    +handleHallCall(floor, dir)
    +tick()
  }
  class ElevatorCar {
    -id: number
    -floor: number
    -direction: Direction
    -state: CarState
    -upStops: SortedSet
    -downStops: SortedSet
    +addStop(floor)
    +step()
    +subscribe(observer)
  }
  class DispatchStrategy {
    <<interface>>
    +pickCar(cars, request) ElevatorCar
  }
  class NearestCarStrategy
  class CostBasedStrategy
  class CarObserver {
    <<interface>>
    +onChange(carId, floor, direction)
  }
  class DisplayPanel
  ElevatorController --> ElevatorCar
  ElevatorController --> DispatchStrategy
  DispatchStrategy <|.. NearestCarStrategy
  DispatchStrategy <|.. CostBasedStrategy
  ElevatorCar --> CarObserver
  CarObserver <|.. DisplayPanel
```

Patterns in play: **Strategy** (dispatch, and optionally stop ordering), **State** (car behaviour), **Observer** (displays and logging subscribe to car events), and optionally **Command** (each request as an object that can be queued, logged and cancelled). See [[design-patterns-behavioral]] for each.

### Step 7: concurrency

Calls arrive from many threads or an event loop while a `tick()` loop moves cars. Options, from simplest:

1. **Single-threaded controller loop**: requests go into a queue, one loop drains the queue and ticks cars. No locks, easiest to reason about, and what you should propose first.
2. **Per-car lock**: `addStop` and `step` synchronise on the car. Dispatch reads car state without a lock, which is fine if slightly stale (the decision is a heuristic).
3. **Actor per car**: a mailbox processed sequentially. See [[concurrency-concepts]].

## Example

### Core types and the car (TypeScript)

```ts
type Direction = "UP" | "DOWN" | "IDLE";
type CarState = "IDLE" | "MOVING" | "DOORS_OPEN" | "OUT_OF_SERVICE";

interface CarObserver {
  onChange(carId: number, floor: number, dir: Direction, state: CarState): void;
}

class ElevatorCar {
  floor = 0;
  direction: Direction = "IDLE";
  state: CarState = "IDLE";
  private up: number[] = [];   // ascending, floors to visit going up
  private down: number[] = []; // descending, floors to visit going down
  private observers: CarObserver[] = [];

  constructor(readonly id: number) {}

  subscribe(o: CarObserver) { this.observers.push(o); }

  addStop(f: number): void {
    if (this.state === "OUT_OF_SERVICE") throw new Error("car unavailable");
    if (f === this.floor && this.state !== "MOVING") { this.openDoors(); return; }
    const goesUp =
      this.direction === "UP" ? f > this.floor :
      this.direction === "DOWN" ? false :
      f > this.floor; // idle: choose by relative position
    const list = goesUp ? this.up : this.down;
    if (!list.includes(f)) {
      list.push(f);
      goesUp ? list.sort((a, b) => a - b) : list.sort((a, b) => b - a);
    }
    if (this.direction === "IDLE") this.direction = goesUp ? "UP" : "DOWN";
  }

  /** One time unit: move one floor or run the door cycle. */
  step(): void {
    if (this.state === "OUT_OF_SERVICE") return;
    if (this.state === "DOORS_OPEN") { this.closeDoorsAndPlan(); return; }
    if (this.direction === "IDLE") return;
    this.state = "MOVING";
    this.floor += this.direction === "UP" ? 1 : -1;
    const list = this.direction === "UP" ? this.up : this.down;
    if (list[0] === this.floor) { list.shift(); this.openDoors(); }
    else this.notify();
  }

  private openDoors() { this.state = "DOORS_OPEN"; this.notify(); }

  private closeDoorsAndPlan() {
    // SCAN/LOOK: continue while stops remain in this direction, else reverse, else idle
    const ahead = this.direction === "UP" ? this.up : this.down;
    const behind = this.direction === "UP" ? this.down : this.up;
    if (ahead.length > 0) { this.state = "MOVING"; }
    else if (behind.length > 0) {
      this.direction = this.direction === "UP" ? "DOWN" : "UP";
      this.state = "MOVING";
    } else { this.direction = "IDLE"; this.state = "IDLE"; }
    this.notify();
  }

  pendingStops(): number { return this.up.length + this.down.length; }
  private notify() {
    this.observers.forEach(o => o.onChange(this.id, this.floor, this.direction, this.state));
  }
}
```

Complexity: `addStop` is O(k log k) with the sort (k is pending stops, tiny); use a heap to get O(log k). `step` is O(1).

### Dispatch strategies and the controller

```ts
interface DispatchStrategy {
  pickCar(cars: ElevatorCar[], floor: number, dir: "UP" | "DOWN"): ElevatorCar;
}

class CostBasedStrategy implements DispatchStrategy {
  pickCar(cars: ElevatorCar[], floor: number, dir: "UP" | "DOWN") {
    const usable = cars.filter(c => c.state !== "OUT_OF_SERVICE");
    if (usable.length === 0) throw new Error("no cars in service");
    const cost = (c: ElevatorCar) => {
      const dist = Math.abs(c.floor - floor);
      const onTheWay =
        c.direction === "IDLE" ||
        (c.direction === dir && (dir === "UP" ? c.floor <= floor : c.floor >= floor));
      return dist + c.pendingStops() * 2 + (onTheWay ? 0 : 20); // penalty: illustrative weights
    };
    return usable.reduce((best, c) => (cost(c) < cost(best) ? c : best));
  }
}

class ElevatorController {
  constructor(private cars: ElevatorCar[], private strategy: DispatchStrategy) {}
  handleHallCall(floor: number, dir: "UP" | "DOWN") {
    this.strategy.pickCar(this.cars, floor, dir).addStop(floor);
  }
  tick() { this.cars.forEach(c => c.step()); }
}
```

### Trace

```ts
const cars = [new ElevatorCar(1), new ElevatorCar(2)];
cars[1].floor = 10;
const ctl = new ElevatorController(cars, new CostBasedStrategy());
ctl.handleHallCall(3, "UP"); // car 1: dist 3, idle -> cost 3; car 2: dist 7 -> cost 7
cars[0].addStop(8);          // passenger inside presses 8
for (let i = 0; i < 12; i++) ctl.tick();
// Car 1 climbs 0->3 (doors), continues to 8 (doors), then goes idle.
```

Expected: car 1 stops at 3, then 8, and is `IDLE` at floor 8. Car 2 never moves.

## Pitfalls

- Jumping into classes without clarifying scope. Ask about number of cars, hall versus destination dispatch, and whether to model doors, weight and emergencies.
- Putting the algorithm inside `ElevatorCar` with `if` chains. Dispatch and stop ordering are exactly the variation points; hide them behind interfaces.
- Allowing illegal transitions such as moving with doors open. Centralise transitions in one method and reject invalid ones.
- Letting a car reverse when stops remain ahead, which causes zigzagging and starvation. Test with a car going up with a stop behind it.
- Treating hall calls and car calls the same. A hall call carries a direction and the car should only pick the passenger up when its sweep matches (or it has nothing further ahead).
- Ignoring concurrency. Say how requests are serialised, even if you choose a single loop.
- Duplicate stops: pressing the same button ten times must not create ten entries.
- Sorting on every insert is fine at this scale but name the heap alternative and its complexity.

> **Note:** Interviewers rarely want every feature. They want clean entities, one correct state machine, one scheduling algorithm explained well, and clear extension points. State what you left out and how you would add it.

## Revision questions

<details>
<summary>Which patterns fit an elevator system and where do you use each?</summary>

State pattern for the car lifecycle (idle, moving, doors open, out of service), Strategy for hall-call dispatch and optionally stop ordering, Observer so displays and loggers react to car changes, and optionally Command to model requests as queueable objects.

</details>

<details>
<summary>Explain the SCAN (elevator) algorithm and why it beats FCFS.</summary>

SCAN keeps moving in one direction serving all stops on the way, then reverses when none remain ahead. FCFS serves requests in arrival order, so the car may zigzag across the building. SCAN reduces total travel and bounds waiting time, since every request is reached within one sweep in each direction.

</details>

<details>
<summary>How would you choose which car answers a hall call?</summary>

Compute a cost per car: distance to the floor, plus a penalty for each pending stop, plus a large penalty if the car is moving away or in the opposite direction. Idle cars and cars heading toward the caller in the same direction are cheapest. Pick the minimum. Hide this behind a `DispatchStrategy` so nearest-car, zoning or cost-based can be swapped.

</details>

<details>
<summary>How do you make the system thread-safe?</summary>

Simplest: requests go into a queue and a single controller loop owns all car state, so no locks are needed. Alternatives are a lock per car (guard `addStop` and `step`) or an actor per car with a mailbox. Dispatch can read slightly stale car state because it is only a heuristic.

</details>

<details>
<summary>How do you prevent starvation?</summary>

Use a sweep-based algorithm (SCAN/LOOK), which guarantees every pending floor is reached within a bounded number of sweeps. SSTF or pure nearest-first can starve far floors, so add aging (raise priority with waiting time) if you use them.

</details>

## Related

- [[low-level-design]] for the general LLD method and UML basics
- [[lld-parking-lot]] for another worked design with a different shape
- [[lld-movie-ticket-booking]] for concurrency on shared resources
- [[design-patterns-behavioral]] for Strategy, State, Observer and Command
- [[solid-principles]] for why the strategy seams follow open/closed
- [[concurrency-concepts]] for queues, locks and actors
