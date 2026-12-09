---
title: "Classic synchronization problems"
summary: "The textbook concurrency puzzles and their solutions in code: bounded buffer, readers-writers (three variants), dining philosophers, sleeping barber, plus cigarette smokers, using semaphores and monitors."
parent: synchronization
order: 20
level: advanced
tags: [os, concurrency, semaphores, interview]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-sema.pdf
  - https://greenteapress.com/wp/semaphores/
  - https://docs.python.org/3/library/threading.html
  - https://pkg.go.dev/sync
  - https://man7.org/linux/man-pages/man3/sem_overview.3.html
---

## TL;DR

A handful of small puzzles recur in every OS course and interview because each isolates one concurrency hazard: **bounded buffer** (coordination), **readers-writers** (shared versus exclusive access and starvation), **dining philosophers** (deadlock and fairness), **sleeping barber** (idle/wake-up protocols), **cigarette smokers** (limits of semaphores). Learn the pattern behind each solution, not just the code.

## Explained simply

### The problem, before any jargon

When several threads (independent workers inside one program that share memory) cooperate, two kinds of mistakes keep coming back. Either two of them touch shared data at the same moment and corrupt it, or they wait for each other in a way that means nobody ever moves again. Real systems hit these in pools, queues and caches, where details hide the shape.

So operating systems courses boil each mistake down to a tiny story. Each story isolates one hazard; solve the story and you will recognise the same shape in production code.

### The tools, in plain words

Every solution is built from three tools:

- A **mutex** is a key to a room. Only the thread holding the key may be inside (the **critical section**). Others wait at the door.
- A **semaphore** is a bowl of tokens. `wait` takes a token, and if the bowl is empty the thread sleeps until one appears. `signal` puts a token back and wakes a sleeper. A semaphore starting at 0 makes the first taker wait until someone signals. Because tokens stay in the bowl, a signal sent before anyone is waiting is not lost.
- A **condition variable** is a waiting room attached to a mutex: "sleep here until someone tells you the situation may have changed, then check again".

Three things can go wrong:

- A **race**: two threads update shared data at once and an update is lost.
- A **deadlock**: each thread holds something and waits for something another one holds, in a closed circle, forever.
- **Starvation**: the system keeps moving, but one unlucky thread never gets its turn.

### The picture to keep in your head

One shop, five rooms, one lesson each:

- **Bounded buffer**: a sushi conveyor belt with N plate slots. The chef (the **producer**) must stop when the belt is full; the diner (the **consumer**) must wait when it is empty; only one person may adjust the belt at a time.
- **Readers-writers**: a notice board. Any number of people may read it at once, but while someone repaints it nobody may look. You must decide who gets priority when both are waiting.
- **Dining philosophers**: five people around a table with one fork between each pair; eating needs both neighbouring forks.
- **Sleeping barber**: a barber who naps when there are no customers, and a bell that must never ring just before he lies down and go unheard (a **lost wake-up**).
- **Cigarette smokers**: smokers who each need two ingredients; grabbing them one by one can leave everyone stuck.

### Step by step: the conveyor belt with 2 slots

Three tools: `empty` = semaphore counting free slots (starts at 2), `full` = semaphore counting filled slots (starts at 0), `mutex` = the key to the belt.

Producer: `wait(empty)`, `wait(mutex)`, put plate, `signal(mutex)`, `signal(full)`.
Consumer: `wait(full)`, `wait(mutex)`, take plate, `signal(mutex)`, `signal(empty)`.

| Step | Who | Action | empty | full | Plates on belt |
| --- | --- | --- | --- | --- | --- |
| 0 | | start | 2 | 0 | 0 |
| 1 | Consumer | `wait(full)`: no token, sleeps | 2 | 0 | 0 |
| 2 | Producer | puts plate A | 1 | 1 | 1 |
| 3 | Consumer | wakes, takes plate A | 2 | 0 | 0 |
| 4 | Producer | puts plate B | 1 | 1 | 1 |
| 5 | Producer | puts plate C | 0 | 2 | 2 |
| 6 | Producer | `wait(empty)`: no token, sleeps | 0 | 2 | 2 |
| 7 | Consumer | takes plate B, signals `empty` | 1 | 1 | 1 |
| 8 | Producer | wakes, puts plate D | 0 | 2 | 2 |

Nobody overfills or underflows the belt, and every sleeper is woken by a matching signal.

Now swap the producer's first two lines so it takes the key before checking for a free slot. At step 6 the producer holds `mutex` and sleeps in `wait(empty)`. The consumer needs `mutex` to take a plate, so it waits too. Nobody can ever free a slot: deadlock. The rule to remember: **wait for the resource first, take the key second**.

### Step by step: how philosophers deadlock

Number the philosophers P0 to P4 and forks 0 to 4; P*i* sits between fork *i* (left) and fork *i*+1 (right, with P4's right fork being fork 0). The naive rule is "pick up left, then right".

1. All five get hungry at the same moment.
2. Each picks up their left fork: P0 holds fork 0, P1 holds fork 1, and so on to P4 holding fork 4.
3. P0 reaches for fork 1 (held by P1). P1 reaches for fork 2 (held by P2). The chain continues to P4, who reaches for fork 0 (held by P0).
4. Everyone waits for their right-hand neighbour, in a circle. Nobody ever eats.

The fix that is easiest to remember: **always pick up the lower-numbered fork first**. For P0 to P3 nothing changes. P4 now picks up fork 0 before fork 4. In step 2, P4 and P0 compete for fork 0; one of them loses and holds nothing, so the circle cannot close and at least one philosopher gets both forks. Other fixes: seat only 4 at once, or use a waiter.

Notice what this fix does not promise: a slow philosopher may still be passed over again and again. **No deadlock is not the same as no starvation.**

### The other three in one paragraph each

**Readers-writers**: keep a count of active readers protected by a mutex. The first reader to arrive locks out writers on behalf of everyone; the last reader to leave lets them back in. That favours readers, and a steady stream of them can starve a writer forever. A "fair" version adds a **turnstile** (an extra mutex everyone passes through), which a waiting writer holds so that new readers queue behind it.

**Sleeping barber**: the barber sleeps on a `customers` semaphore. A customer locks the waiting-room count, and if a chair is free, sits down and signals `customers`. Because a semaphore keeps the token, a signal sent a moment before the barber dozes off is still there when he checks, so the lost wake-up cannot happen. If every chair is full, the customer leaves. That is a server with a fixed request queue that rejects the overflow.

**Cigarette smokers**: if each smoker grabs one needed ingredient as soon as it appears, two smokers can each grab one item of the same pair and both get stuck. The fix adds helper threads that look at the table and wake exactly the right smoker.

### When you will meet this

- Any **blocking queue** (Python `queue.Queue(maxsize=N)`, Java `ArrayBlockingQueue`, a Go buffered channel) is the bounded buffer, already written for you.
- A **read-write lock** (`sync.RWMutex`, `ReentrantReadWriteLock`) is readers-writers with a priority policy chosen by the library.
- Code that takes two locks (transferring money between two accounts) is the philosophers' problem; fix it with a global lock order.
- A worker pool with a fixed queue that drops excess work is the sleeping barber.

## Core idea

Each problem tests whether you can combine the primitives from [[synchronization]] (mutex, counting semaphore, condition variable) without causing a race, a deadlock ([[deadlocks]]) or starvation.

| Problem | What it teaches | Hazard | Standard fix |
| --- | --- | --- | --- |
| Bounded buffer (producer-consumer) | Counting resources plus mutual exclusion | Lost items, overflow, consumer on empty buffer, deadlock from wrong order | Two counting semaphores (`empty`, `full`) plus a mutex |
| Readers-writers | Shared versus exclusive access | Writer starvation or reader starvation | Reader count under a mutex; choose a preference policy |
| Dining philosophers | Resource ordering | Deadlock (all hold left fork), starvation | Ordering, asymmetry, limit to N-1, arbitrator, Chandy-Misra |
| Sleeping barber | Idle/wake-up and bounded waiting room | Lost wake-up, customer and barber both asleep | Semaphores `customers`, `barber`, mutex for waiting count |
| Cigarette smokers | Scheduling with a special coordinator | Deadlock when each smoker grabs one ingredient | Pushers (helper threads) or condition variables |

### 1. Bounded buffer (producer-consumer)

**Problem**: producers add items to a fixed-size buffer; consumers remove them. Producers must wait if the buffer is full, consumers if it is empty, and access to the buffer indices must be exclusive.

**Semaphore solution**: `empty = N` (free slots), `full = 0` (filled slots), `mutex = 1`. Producer: `wait(empty); wait(mutex); insert; signal(mutex); signal(full)`. Consumer: `wait(full); wait(mutex); remove; signal(mutex); signal(empty)`. The order of the two `wait`s matters: taking `mutex` before `empty` can deadlock (a producer sleeps in `empty` while holding `mutex`, so consumers cannot enter). Multiple producers and consumers work as-is; with one of each you can drop the mutex.

**Monitor solution**: `not_full` and `not_empty` condition variables with `while` loops (see the example in [[synchronization]]). In real programs use a library queue (`queue.Queue(maxsize=N)`, Java `ArrayBlockingQueue`, Go buffered channel `make(chan T, N)`), which is exactly this.

### 2. Readers-writers

**Problem**: a shared data set; many **readers** may read at once, a **writer** needs exclusive access. Three classic policies:

| Variant | Rule | Consequence |
| --- | --- | --- |
| First (readers-preference) | No reader waits unless a writer is actively writing | Writers can starve while readers keep coming |
| Second (writers-preference) | Once a writer is waiting, no new reader enters | Readers can starve; lower read throughput |
| Third (fair / no starvation) | Requests served roughly in arrival order (a turnstile) | Neither starves; some throughput lost |

**Readers-preference with semaphores**: `rw = 1` (exclusive access), `mutex = 1` (protects `readcount`). Reader: `wait(mutex); readcount++; if readcount == 1: wait(rw); signal(mutex); read; wait(mutex); readcount--; if readcount == 0: signal(rw); signal(mutex)`. The first reader locks out writers on behalf of all readers; the last one lets them back in. Writer: `wait(rw); write; signal(rw)`.

**Fair version**: add a `turnstile = 1` semaphore. Every reader and writer passes `wait(turnstile); signal(turnstile)` (writers hold it while waiting for `rw`, which blocks new readers behind them). Library RW locks (`pthread_rwlock_t`, Java `ReentrantReadWriteLock(true)`, Go `sync.RWMutex`) pick a policy for you; Go blocks new readers once a writer is waiting (writer preference) so a recursive read-lock can deadlock.

### 3. Dining philosophers

**Problem** (Dijkstra, 1965): five philosophers sit around a table, a fork between each pair (five forks). To eat, a philosopher needs both adjacent forks. Philosophers alternate thinking and eating.

```mermaid
flowchart LR
  P0((P0)) --- F0["fork 0"] --- P1((P1)) --- F1["fork 1"] --- P2((P2))
  P2 --- F2["fork 2"] --- P3((P3)) --- F3["fork 3"] --- P4((P4))
  P4 --- F4["fork 4"] --- P0
```

Naive solution: pick up left fork, then right fork. If all five pick up their left fork at once, every philosopher holds one fork and waits for the right one: **deadlock** (all four Coffman conditions). Solutions, each breaking one condition:

| Solution | Idea | Breaks | Trade-off |
| --- | --- | --- | --- |
| **Resource ordering** | Number forks 0 to 4; always pick up the lower-numbered fork first (so the last philosopher picks right then left) | Circular wait | Simple, deadlock-free; can still starve |
| **Asymmetric** | Odd philosophers pick left first, even pick right first | Circular wait | Simple |
| **Limit seats** | Semaphore `room = 4`: at most 4 philosophers try to sit at once | Hold and wait cycle (needs 5 to cycle) | Reduces concurrency slightly |
| **Arbitrator (waiter)** | A global mutex: take both forks only while holding it | Hold and wait | Only one philosopher can pick up forks at a time |
| **Monitor with states** | State per philosopher (thinking, hungry, eating); eat only if both neighbours are not eating; neighbours are tested on release | Hold and wait | Textbook (Tanenbaum/Silberschatz), no starvation guarantee |
| **Chandy-Misra** | Forks are "clean" or "dirty"; request messages; dirty forks must be given up on request | Circular wait, starvation | Distributed, fair, more complex |
| **Try-lock with backoff** | Put down the first fork if the second is busy, retry after random delay | No preemption | Risk of livelock and starvation, mitigated by randomness |

### 4. Sleeping barber

**Problem**: a barbershop with one barber, one chair, and `N` waiting chairs. If no customers, the barber sleeps. A customer arriving finds the barber asleep (wake him), busy (sit in a waiting chair if one is free), or all chairs full (leave). The danger is a **race between customers checking the waiting count and the barber going to sleep**, and a lost wake-up.

Solution: `customers = 0` (waiting customers, barber waits on it), `barber = 0` (barber ready, customer waits on it), `mutex = 1`, shared `waiting = 0`.

- Barber: loop `wait(customers)` (sleeps if none); `wait(mutex); waiting--; signal(barber); signal(mutex); cut_hair()`.
- Customer: `wait(mutex); if waiting < N: waiting++; signal(customers); signal(mutex); wait(barber); get_haircut(); else: signal(mutex); leave()`.

Because `customers` is a counting semaphore, a signal sent while the barber is not yet asleep is remembered, which is what prevents the lost wake-up. This is the model of a bounded request queue with a worker (a server with a fixed accept backlog drops connections beyond it).

### 5. Cigarette smokers

Three smokers each have an infinite supply of one ingredient (tobacco, paper, matches); an agent repeatedly puts two different ingredients on the table. The smoker with the third ingredient may smoke. The naive solution (each smoker waits on the two ingredients it lacks) deadlocks: one smoker grabs the tobacco, another grabs the paper, and the agent put out tobacco and paper, so the matches smoker is stuck. The fix uses three **pusher** threads that track what is on the table and wake exactly the right smoker. Patil's 1971 version was used to argue that semaphores alone have limited expressiveness without conditionals; with condition variables the problem is easy.

### Other problems worth recognising

- **Barrier**: N threads wait until all arrive (two-phase barrier to be reusable).
- **Reusable bounded semaphore / pool**: semaphore initialised to the pool size.
- **Santa Claus, H2O (build water molecules), River crossing**: puzzles from Downey's *Little Book of Semaphores*; each combines counters, barriers and turnstiles.
- **Producer-consumer with priorities, pipelines**: chained bounded buffers.

## Example

### 1. Bounded buffer with semaphores (Python)

```python
import threading, time, random
from collections import deque

N = 5
buf = deque()
empty = threading.Semaphore(N)    # free slots
full = threading.Semaphore(0)     # filled slots
mutex = threading.Lock()

def producer(pid):
    for i in range(5):
        item = f"p{pid}-{i}"
        empty.acquire()           # wait for a free slot first
        with mutex:
            buf.append(item)
        full.release()            # announce an item

def consumer(cid, count):
    for _ in range(count):
        full.acquire()
        with mutex:
            item = buf.popleft()
        empty.release()
        print(cid, "got", item)

ts = [threading.Thread(target=producer, args=(i,)) for i in range(2)]
ts += [threading.Thread(target=consumer, args=(i, 5)) for i in range(2)]
[t.start() for t in ts]; [t.join() for t in ts]   # 10 items produced, 10 consumed
```

Expected: ten "got ..." lines in some interleaved order, and the program exits (no deadlock). Complexity: each operation is O(1); capacity bounds memory.

### 2. Dining philosophers with resource ordering (Go)

```go
package main

import ("fmt"; "sync")

func main() {
    const n = 5
    forks := make([]sync.Mutex, n)
    var wg sync.WaitGroup
    for i := 0; i < n; i++ {
        wg.Add(1)
        go func(id int) {
            defer wg.Done()
            left, right := id, (id+1)%n
            if left > right { left, right = right, left }   // always lock the lower index first
            for meal := 0; meal < 3; meal++ {
                forks[left].Lock()
                forks[right].Lock()
                fmt.Printf("philosopher %d eats meal %d\n", id, meal)
                forks[right].Unlock()
                forks[left].Unlock()
            }
        }(i)
    }
    wg.Wait()    // always terminates: no circular wait is possible
}
```

Philosopher 4 locks fork 0 before fork 4, breaking the cycle. Output has 15 "eats" lines in nondeterministic order. Starvation is theoretically possible but practically unlikely; for a fairness guarantee use Chandy-Misra or a waiter that grants forks in FIFO order.

### 3. Fair readers-writers with a turnstile (Python)

```python
import threading

class FairRWLock:
    def __init__(self):
        self.turnstile = threading.Lock()      # blocks new readers once a writer queues
        self.room_empty = threading.Lock()     # exclusive access to the data
        self.mutex = threading.Lock()          # protects readers count
        self.readers = 0

    def acquire_read(self):
        with self.turnstile: pass              # pass through, writers may be holding it
        with self.mutex:
            self.readers += 1
            if self.readers == 1:
                self.room_empty.acquire()      # first reader locks writers out

    def release_read(self):
        with self.mutex:
            self.readers -= 1
            if self.readers == 0:
                self.room_empty.release()      # last reader lets writers in

    def acquire_write(self):
        self.turnstile.acquire()               # stop new readers
        self.room_empty.acquire()              # wait for existing readers to drain

    def release_write(self):
        self.room_empty.release()
        self.turnstile.release()
```

In Python a `Lock` may be released by another thread, so `room_empty` acts as a binary semaphore here (the first reader's thread need not be the last reader's thread). In C with `pthread_mutex_t` that would be undefined behaviour; use `sem_t`.

### 4. Sleeping barber (C sketch with POSIX semaphores)

```c
sem_t customers, barber, mutex;     // init: 0, 0, 1
int waiting = 0;                    // protected by mutex
#define CHAIRS 3

void *barber_thread(void *a) {
    for (;;) {
        sem_wait(&customers);       // sleep until a customer arrives
        sem_wait(&mutex); waiting--; sem_post(&barber); sem_post(&mutex);
        cut_hair();
    }
}
void *customer_thread(void *a) {
    sem_wait(&mutex);
    if (waiting < CHAIRS) {
        waiting++; sem_post(&customers); sem_post(&mutex);
        sem_wait(&barber);          // wait to be called
        get_haircut();
    } else { sem_post(&mutex); /* shop full, leave */ }
    return NULL;
}
```

## Pitfalls

- **Swapping semaphore and mutex order** in bounded buffer (mutex first, then `empty`/`full`) deadlocks as soon as the buffer is full or empty.
- **Releasing `readcount` without the mutex** in readers-writers produces a race on the counter and a writer admitted while a reader is active.
- **Naive dining philosophers** (everyone left then right) looks correct in testing because the deadlock window is narrow; it appears under load. Add a `sleep` between the two picks to reproduce it deterministically.
- **Confusing "no deadlock" with "no starvation"**: resource ordering fixes deadlock, but a philosopher can still be passed over; readers-preference fixes throughput but starves writers.
- **Using `if` instead of `while` with condition variables** in monitor versions of these puzzles (see [[synchronization]]).
- **Counting wrong**: forgetting to `signal` on an early-return or error path leaks capacity and slowly hangs the system.
- **Reentrancy with RW locks**: a thread holding a read lock that tries to take it again can deadlock if a writer is queued in between (Go `RWMutex`, Java fair mode).

> **Note:** In production code do not hand-roll these. Use blocking queues, channels, library RW locks and thread pools. The puzzles are valuable because the same shapes appear in connection pools, caches, job schedulers and request queues.

## Revision questions

<details>
<summary>Implement a bounded buffer with semaphores. What happens if you swap the order of the two waits in the producer?</summary>

Use `empty = N`, `full = 0`, and a mutex. Producer: wait(empty), lock, insert, unlock, signal(full). Consumer: wait(full), lock, remove, unlock, signal(empty). If the producer locks the mutex first and then waits on `empty` while the buffer is full, it sleeps holding the mutex, so no consumer can enter to free a slot: deadlock.

</details>

<details>
<summary>How do you solve the dining philosophers problem without deadlock? Name at least three ways.</summary>

Impose an order on forks and always pick the lower-numbered first; let odd and even philosophers pick in opposite orders; allow at most N-1 philosophers to compete; use a waiter/arbitrator mutex; use a monitor that lets a philosopher eat only if both neighbours are not eating; or Chandy-Misra's dirty/clean fork protocol. Each breaks circular wait or hold and wait.

</details>

<details>
<summary>What are the three readers-writers variants and which starvation does each risk?</summary>

First (readers-preference) lets readers in whenever no writer is writing and can starve writers. Second (writers-preference) blocks new readers when a writer waits and can starve readers. Third enforces arrival-order fairness (turnstile), avoiding starvation of either side at some throughput cost.

</details>

<details>
<summary>Why does the sleeping barber use counting semaphores rather than a boolean flag?</summary>

A semaphore remembers signals. If a customer signals `customers` before the barber has reached `wait(customers)`, the count is 1 and the barber does not sleep, so there is no lost wake-up. A plain flag or a condition variable without a predicate can miss the notification.

</details>

<details>
<summary>In the readers-writers semaphore solution, why does only the first reader wait on the writer lock?</summary>

The first reader acquires `rw` on behalf of the entire group of concurrent readers, which keeps writers out; later readers just increment `readcount`. The last reader to leave releases `rw`. The `readcount` updates are protected by a separate mutex so the first/last tests are race-free.

</details>

## Related

- [[synchronization]] for the primitives used in every solution
- [[deadlocks]] for why the naive philosophers hang and how to prevent it
- [[threads]] for how these puzzles map to real threads
- [[ipc]] for producer-consumer between processes via pipes and queues
- [[golang/goroutines-and-channels]] for the channel-based version of these patterns
- [[python/threading-multiprocessing]] for Python's `queue.Queue` and semaphores
- [[software-engineering/concurrency-concepts]] for application-level patterns
