---
title: "Deadlocks"
summary: "When threads wait on each other forever: the four Coffman conditions, prevention, avoidance with the banker's algorithm, detection and recovery, lock ordering, plus livelock, starvation and priority inversion."
parent: synchronization
order: 10
level: intermediate
tags: [os, deadlock, concurrency, locks]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/threads-bugs.pdf
  - https://www.cs.rochester.edu/~sandhya/csc256/seminars/E_G_Coffman_Deadlocks.pdf
  - https://www.kernel.org/doc/html/latest/locking/lockdep-design.html
  - https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html
  - https://www.postgresql.org/docs/current/explicit-locking.html
---

## TL;DR

A **deadlock** is a state where every thread in a group waits for a resource held by another thread in the group, so none can ever proceed. It needs four conditions at once (mutual exclusion, hold and wait, no preemption, circular wait). You defeat it by breaking one condition (usually circular wait via **lock ordering**), by avoiding unsafe states (banker's algorithm), or by detecting and recovering (kill a victim, roll back, time out).

## Explained simply

### The problem, before any jargon

Programs often run several **threads** at once: independent streams of work inside one program that share the same memory. To stop two threads from changing the same data at the same moment, each piece of shared data is guarded by a **lock** (also called a **mutex**): a thread must take the lock before touching the data and give it back afterwards. If the lock is taken, the next thread waits.

Waiting is normally fine, because the holder finishes and lets go. But sometimes a group of threads ends up waiting on each other in a circle. Thread 1 waits for something Thread 2 holds, and Thread 2 waits for something Thread 1 holds. Neither will ever let go, because each is stuck waiting. The program does not crash or print an error: it just stops, using no CPU, forever. That frozen state is a **deadlock**, and it is one of the nastiest bugs in concurrent code because it may appear once in a thousand runs.

### The picture to keep in your head

Picture two cooks sharing a tiny kitchen that has exactly one knife and one cutting board. Each dish needs both.

- The knife and board are **resources**: anything a thread holds and others must wait for. Locks, database rows, files, connections in a pool and slots in a queue all count.
- Only one cook can use the knife at a time. This is **mutual exclusion**.
- Cook 1 grabs the knife and, still holding it, reaches for the board. This is **hold and wait**: holding one resource while waiting for another.
- Nobody may snatch a tool out of another cook's hand. This is **no preemption**: a resource is only given back voluntarily.
- Cook 2 grabbed the board first and is reaching for the knife. Cook 1 waits for Cook 2, who waits for Cook 1. This loop is **circular wait**.

These four are the **Coffman conditions**. A deadlock can only happen when all four are true at once. Remove any one and deadlock becomes impossible. Each fix maps onto the kitchen:

- Rule "always pick up the knife before the board" (a **lock ordering**): now nobody can hold the board while waiting for the knife, so no circle can form.
- Rule "grab both at once or neither": removes hold and wait.
- Rule "if you cannot get the second tool, put the first one down and try later": removes no preemption.
- Give each cook their own knife: removes mutual exclusion (often impossible in real systems, such as a single bank balance).

### Step by step: two threads, two locks, opposite order

```python
import threading, time

a, b = threading.Lock(), threading.Lock()

def worker1():
    with a:
        time.sleep(0.1)
        with b:
            print("w1 done")

def worker2():
    with b:
        time.sleep(0.1)
        with a:
            print("w2 done")
```

Start both threads together and trace what each holds and waits for:

| Time | Thread 1 | Thread 2 | Lock a held by | Lock b held by |
| --- | --- | --- | --- | --- |
| 0.00 s | takes `a` | takes `b` | T1 | T2 |
| 0.00 to 0.10 s | sleeping | sleeping | T1 | T2 |
| 0.10 s | asks for `b`: taken, waits | asks for `a`: taken, waits | T1 | T2 |
| forever | waiting for T2 | waiting for T1 | T1 | T2 |

Nothing is printed and the program hangs. The `sleep` only widens the timing window; without it the bug still exists but shows up rarely.

Now change `worker2` to take `a` first, then `b` (the same order as `worker1`):

1. T1 takes `a`. T2 asks for `a` and waits, holding nothing.
2. T1 sleeps, takes `b`, prints `w1 done`, releases `b` then `a`.
3. T2 now gets `a`, then `b`, and prints `w2 done`.

Both lines print. Because both threads agree on one global order, a circle is impossible. For a dynamic pair, such as a transfer between two bank accounts, order by id: always lock the account with the smaller id first, whichever direction the money moves.

### Four strategies, from strict to relaxed

1. **Prevention**: design the code so one condition can never hold. Lock ordering is the everyday tool. The Linux kernel even checks lock order at runtime with a tool called **lockdep**, which warns the first time two locks are taken in conflicting orders, before a real hang occurs.
2. **Avoidance**: allow the conditions, but refuse any request that could lead to a deadlock. The classic method, the **banker's algorithm**, needs each process to declare its maximum needs in advance; it grants a request only if the system stays in a **safe state**, one where some order still exists in which every process can finish. General-purpose operating systems do not use it because programs never declare their maximum needs.
3. **Detection and recovery**: let deadlocks happen, find the cycle in a **wait-for graph** (an arrow from each waiting thread to the thread it waits for), then pick a **victim** to abort or roll back. Databases do this: PostgreSQL checks after a `deadlock_timeout` (default 1 second) of waiting and cancels one transaction with an error, which your code must retry.
4. **Ignore it**: most operating systems do nothing about deadlocks among user programs, because they are rare and detection is expensive. The user kills the process. That is a reasonable trade-off for the OS, not an excuse in your own code.

### Look-alikes that are not quite deadlock

- **Livelock**: threads keep moving but make no progress, like two people in a corridor stepping aside in the same direction again and again. Common when every thread retries in lock-step; random delays fix it.
- **Starvation**: the system makes progress, but one thread is always passed over. Fair (first-come, first-served) locks or gradually raising a waiting thread's priority fix it.
- **Priority inversion**: a high-priority thread waits for a lock held by a low-priority one, which keeps getting interrupted by medium-priority work. The fix, **priority inheritance**, temporarily lends the holder the waiter's priority. This bug famously reset the Mars Pathfinder lander repeatedly in 1997.

### How to spot it

- A process hangs with near-zero CPU usage and no error.
- A thread dump shows threads parked inside lock acquisition, each holding a lock another one wants (`jstack` for Java, `py-spy dump` for Python, `gdb` with `thread apply all bt` for native code).
- A database returns a deadlock error and aborts one transaction (PostgreSQL error code 40P01).
- Code takes two locks in different orders in different places, or calls a callback or `await` while holding a lock.
- A thread pool whose tasks wait for other tasks queued in the same, full pool.
- "Fixes" made of `sleep` calls or longer timeouts: the real fix is usually a consistent lock order.

## Core idea

### The simplest deadlock

Two threads, two locks, opposite order:

```mermaid
sequenceDiagram
  participant T1 as Thread 1
  participant LA as Lock A
  participant LB as Lock B
  participant T2 as Thread 2
  T1->>LA: lock A (ok)
  T2->>LB: lock B (ok)
  T1->>LB: lock B (blocks, T2 holds it)
  T2->>LA: lock A (blocks, T1 holds it)
  Note over T1,T2: both wait forever
```

Deadlock is not limited to locks. Any resource that is held while waiting for another can deadlock: semaphores, database row locks, file locks, bounded queues, connection pools, even a thread pool whose tasks wait for other tasks in the same pool (**thread-pool starvation deadlock**).

### The four Coffman conditions

Coffman, Elphick and Shoshani (1971) showed that deadlock can occur only if all four hold simultaneously:

| Condition | Meaning | Break it by |
| --- | --- | --- |
| **Mutual exclusion** | A resource can be held by only one thread at a time | Make resources shareable (read-only data, lock-free structures, copy-on-write) |
| **Hold and wait** | A thread holds one resource while waiting for another | Acquire everything at once (all-or-nothing), or release before waiting |
| **No preemption** | A resource cannot be forcibly taken away | Allow preemption: back off with `try_lock`, abort and retry |
| **Circular wait** | A cycle of threads, each waiting for the next one's resource | Impose a global ordering on resources |

Preventing any one condition makes deadlock impossible. In practice mutual exclusion cannot usually be removed (a printer or a mutable account balance really is exclusive), so engineers attack circular wait first, hold-and-wait second.

### Resource allocation graph

A **resource allocation graph (RAG)** has thread nodes and resource nodes. A **request edge** goes from thread to resource; an **assignment edge** goes from resource to thread. If every resource has a single instance, a **cycle means deadlock**. If resources have multiple instances, a cycle is necessary but not sufficient (another thread may release an instance).

```mermaid
flowchart LR
  T1((T1)) -->|"requests"| R2["R2"]
  R2 -->|"held by"| T2((T2))
  T2 -->|"requests"| R1["R1"]
  R1 -->|"held by"| T1
```

### Strategies: prevent, avoid, detect, ignore

#### 1. Prevention (design the system so one condition can never hold)

- **Lock ordering (breaks circular wait).** Give every lock a rank (by address, by ID, by level in a hierarchy). Always acquire in increasing rank. If two threads need A and B, both take A first. For a dynamic set (transfer between two accounts), order by account ID: `first = min(a.id, b.id)`. The Linux kernel documents lock order and checks it at runtime with **lockdep**, which records the order of acquisition between lock classes and warns the first time an inversion is possible, even if the deadlock never actually fires.
- **Acquire all at once (breaks hold and wait).** Take a "master" lock, grab all needed locks, release the master. Or use `std::scoped_lock(a, b)` in C++17, which uses a deadlock-avoidance algorithm internally. Cost: reduced concurrency and you must know the set up front.
- **`try_lock` and back off (breaks no preemption).** If the second lock is unavailable, release the first and retry after a randomized delay. Prevents deadlock but can cause livelock (below).
- **Reduce sharing (breaks mutual exclusion).** Message passing, immutable data and lock-free structures.

#### 2. Avoidance (allow the conditions, refuse unsafe allocations)

The OS knows each process's maximum claim in advance and only grants a request if the system stays in a **safe state**: a state where there exists some order (a **safe sequence**) in which every process can finish even if each asks for its maximum. An unsafe state is not a deadlock yet, but may lead to one.

**Banker's algorithm** (Dijkstra, generalized by Habermann) for multiple resource types. Data: `Available[m]`, `Max[n][m]`, `Allocation[n][m]`, `Need = Max - Allocation`. Safety check:

1. `Work = Available`; `Finish[i] = false` for all.
2. Find `i` with `Finish[i] = false` and `Need[i] <= Work`. If none, go to step 4.
3. `Work += Allocation[i]`; `Finish[i] = true`; go to step 2.
4. If all `Finish` are true, the state is safe.

On a request, pretend to grant it, run the safety check, and only grant it if the result is safe; otherwise the process waits. Complexity is O(m n^2). Real general-purpose OSes do not use it, because processes do not declare maximum needs and the process set is not fixed. It is used in teaching and in some closed embedded or batch systems.

For single-instance resources the avoidance variant uses a RAG with **claim edges**: grant a request only if converting it to an assignment edge creates no cycle.

#### 3. Detection and recovery

Let deadlocks happen, find them, then fix them.

- **Detection**: periodically build a **wait-for graph** (a RAG with resource nodes collapsed: edge T1 to T2 means T1 waits for something T2 holds) and search for cycles (DFS, O(n^2) in the worst case). For multi-instance resources use an algorithm like the banker's safety check on current requests. Databases do exactly this: PostgreSQL checks for deadlock after `deadlock_timeout` (default 1 second) of waiting, MySQL InnoDB runs detection on each blocked lock request by default (`innodb_deadlock_detect`). See [[dbms/deadlocks-in-databases]].
- **Recovery**: (a) **terminate** all deadlocked processes, or one at a time until the cycle breaks; (b) **preempt** resources from a **victim** and roll it back to a checkpoint. Victim choice: lowest priority, least work done, fewest resources held, and avoid starving the same victim repeatedly (include a rollback count in the cost).
- **Timeouts** are the cheap practical version: `lock(timeout)`, database `lock_timeout`, RPC deadlines. They do not distinguish a deadlock from slowness, so timeouts must be paired with retry and idempotence.

#### 4. Ostrich algorithm (ignore it)

Linux, Windows and most application code do this for OS resources: deadlocks are rare, detection is costly, so the system does nothing and the user reboots or kills the process. It is a legitimate engineering trade-off for general-purpose systems, not a joke, but you still must prevent deadlocks in your own code.

### Related hazards that look like deadlock

| Hazard | What happens | Typical fix |
| --- | --- | --- |
| **Livelock** | Threads keep running and reacting to each other but make no progress (two people stepping aside in a corridor; two threads that `try_lock`, fail, release and retry in lock-step) | Randomized exponential backoff; asymmetric priority |
| **Starvation** | One thread is perpetually denied a resource while others proceed (writer starved by readers, low-priority task never scheduled) | Fair locks (FIFO/ticket), **aging** (raise priority over time), writer-preference |
| **Priority inversion** | A high-priority thread waits for a lock held by a low-priority thread, which is preempted by a medium-priority thread, so the high one is effectively blocked by the medium one | **Priority inheritance** (holder temporarily runs at the waiter's priority; POSIX `PTHREAD_PRIO_INHERIT`, Linux `rt_mutex`), **priority ceiling** protocol, avoid locks in RT paths |
| **Lost wakeup / missed signal** | A waiter sleeps forever because the signal came first | Predicate in a `while` loop under the lock (see [[synchronization]]) |
| **Convoy** | Threads queue behind a slow lock holder, throughput collapses | Shorter critical sections, finer-grained locks |

The famous real-world priority inversion was on the Mars Pathfinder lander (1997): a low-priority meteorological task held a mutex needed by a high-priority bus-management task, medium tasks kept preempting it, a watchdog reset the system repeatedly. JPL fixed it remotely by enabling priority inheritance on the VxWorks mutex.

## Example

### 1. Reproducing and fixing a lock-order deadlock (Python)

```python
import threading, time

a, b = threading.Lock(), threading.Lock()

def worker1():
    with a:
        time.sleep(0.1)       # widen the window so the bug is reproducible
        with b:
            print("w1 done")

def worker2():
    with b:                   # opposite order: deadlock
        time.sleep(0.1)
        with a:
            print("w2 done")

# Fix: both use the same global order (a before b)
def worker2_fixed():
    with a:
        time.sleep(0.1)
        with b:
            print("w2 done")
```

Running `worker1` and `worker2` together hangs. Running `worker1` and `worker2_fixed` prints both lines. Diagnose a hung Python process with `py-spy dump --pid <PID>` (shows each thread waiting in `acquire`), a Java one with `jstack <PID>` (prints "Found one Java-level deadlock"), and a native one with `gdb -p <PID>` then `thread apply all bt`.

### 2. Ordered transfer between accounts (TypeScript-style pseudocode)

```ts
// Each account has a unique numeric id and a mutex.
async function transfer(from: Account, to: Account, amt: number) {
  // Always lock the lower id first, regardless of transfer direction
  const [first, second] = from.id < to.id ? [from, to] : [to, from];
  await first.mutex.acquire();
  try {
    await second.mutex.acquire();
    try {
      if (from.balance < amt) throw new Error("insufficient funds");
      from.balance -= amt;
      to.balance += amt;
    } finally { second.mutex.release(); }
  } finally { first.mutex.release(); }
}
```

Transfers A to B and B to A at the same time both lock the lower id first, so no cycle can form. This is the same trick databases recommend: update rows in a consistent order.

### 3. Banker's algorithm worked numerically

Three resource types (A, B, C), `Available = [3, 3, 2]`, five processes (a classic textbook state):

| Process | Allocation | Max | Need = Max - Alloc |
| --- | --- | --- | --- |
| P0 | 0 1 0 | 7 5 3 | 7 4 3 |
| P1 | 2 0 0 | 3 2 2 | 1 2 2 |
| P2 | 3 0 2 | 9 0 2 | 6 0 0 |
| P3 | 2 1 1 | 2 2 2 | 0 1 1 |
| P4 | 0 0 2 | 4 3 3 | 4 3 1 |

Find a safe sequence: Work = [3,3,2]. P1 needs [1,2,2] <= Work, so run P1, Work = [3,3,2]+[2,0,0] = [5,3,2]. P3 needs [0,1,1], run, Work = [7,4,3]. P4 needs [4,3,1], run, Work = [7,4,5]. P0 needs [7,4,3], run, Work = [7,5,5]. P2 needs [6,0,0], run, Work = [10,5,7]. Safe sequence: P1, P3, P4, P0, P2. Now P1 requests [1,0,2]: pretend to grant it, Available = [2,3,0]; P3 needs [0,1,1] fits, and the check continues to succeed, so the request is granted. A request by P0 for [0,2,0] right after would leave Available = [2,1,0] where no process's Need fits, an unsafe state, so P0 must wait.

```python
def is_safe(available, alloc, need):
    work, n = available[:], len(alloc)
    finish, seq = [False] * n, []
    progress = True
    while progress:
        progress = False
        for i in range(n):
            if not finish[i] and all(need[i][j] <= work[j] for j in range(len(work))):
                work = [work[j] + alloc[i][j] for j in range(len(work))]
                finish[i] = True; seq.append(i); progress = True
    return all(finish), seq        # O(m * n^2)
```

## Pitfalls

- **Assuming deadlock needs two locks.** One non-reentrant mutex locked twice by the same thread (self-deadlock), or a callback invoked while holding a lock that the callback also takes, is enough.
- **Hidden lock order.** `a.sync()` calls `b.sync()` which calls back into `a`: the order is hidden inside library code. Never call callbacks, virtual methods or `await` while holding a lock.
- **Fixing deadlock with `sleep` or longer timeouts.** That hides the bug and turns a hang into intermittent latency. Fix the ordering.
- **Retry loops without jitter** convert deadlock into livelock; add randomized backoff.
- **Thread-pool deadlock**: tasks block on futures of tasks queued in the same bounded pool. Use a separate pool or non-blocking composition.
- **Forgetting to unlock on error paths.** Use RAII (`lock_guard`), `with`, `defer mu.Unlock()`, `try/finally`.
- **Treating detection output as the cause.** A wait-for graph shows who waits, but the root cause is usually missing ordering rules; add lockdep-style checks in tests (Go `-race` finds data races but not lock-order bugs; ThreadSanitizer reports lock-order inversion; Java has JCStress and `jstack`).
- **Database deadlocks need retries.** Transactions chosen as victims get an error (PostgreSQL SQLSTATE 40P01); application code must retry.

> **Note:** Mutual exclusion is rarely removable, so the practical hierarchy is: reduce the number of locks held at once, then enforce a global order, then add timeouts and monitoring as a safety net.

## Revision questions

<details>
<summary>State the four necessary conditions for deadlock and how you would break each.</summary>

Mutual exclusion (make resources shareable or lock-free), hold and wait (acquire all locks at once or release before waiting), no preemption (allow back-off with `try_lock` or forcible rollback), circular wait (impose a global lock order). All four must hold for deadlock, so removing one prevents it. Circular wait is the most practical to eliminate.

</details>

<details>
<summary>What is the difference between deadlock prevention, avoidance and detection?</summary>

Prevention structurally ensures one Coffman condition cannot hold. Avoidance lets all conditions be possible but grants a request only if the resulting state is safe (banker's algorithm), needing advance knowledge of maximum demands. Detection allows deadlock, finds cycles in a wait-for graph periodically and then recovers by killing or rolling back a victim.

</details>

<details>
<summary>Walk through the banker's algorithm: what is a safe state?</summary>

A safe state has at least one ordering of the processes in which each can obtain its remaining Need from Available plus what earlier processes release, and finish. The algorithm simulates this: repeatedly pick a process whose Need fits Work, add its Allocation back, mark it finished. If all finish the state is safe. A request is granted only if the state after the tentative grant is still safe.

</details>

<details>
<summary>How is livelock different from deadlock, and from starvation?</summary>

In deadlock threads are blocked and make no state changes. In livelock they keep changing state (retrying, backing off) but still make no progress. In starvation the system as a whole makes progress but one thread is perpetually passed over. Fixes: randomized backoff for livelock, fairness or aging for starvation.

</details>

<details>
<summary>Explain priority inversion and how priority inheritance fixes it.</summary>

A high-priority task blocks on a mutex held by a low-priority task; a medium-priority task preempts the low one, so the high one waits for the medium one indirectly. With priority inheritance the lock holder temporarily inherits the highest priority among its waiters, so it finishes quickly and releases the lock. Priority ceiling is an alternative that raises the holder to a preset ceiling.

</details>

<details>
<summary>Your service hangs in production and you suspect a deadlock. How do you confirm and find it?</summary>

Take thread dumps (`jstack`, `py-spy dump`, `kill -QUIT` for Go goroutine dumps, `gdb thread apply all bt`) and look for threads parked in lock acquisition whose held locks form a cycle. For database deadlocks check the engine log or `pg_locks`. Then fix lock ordering, narrow critical sections, and add tests with lock-order checkers such as ThreadSanitizer.

</details>

## Related

- [[synchronization]] for the primitives that deadlock
- [[classic-sync-problems]] where dining philosophers is the textbook deadlock
- [[cpu-scheduling]] for priorities, aging and starvation
- [[dbms/deadlocks-in-databases]] for wait-for graphs and victim selection in SQL engines
- [[dbms/concurrency-control]] for two-phase locking and why it can deadlock
- [[golang/sync-package]] for Go mutex patterns
- [[redis/distributed-locks]] for lock leases and why distributed deadlock detection is harder
