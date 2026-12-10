---
title: "CPU scheduling"
summary: "How the OS decides which ready task gets the CPU: FCFS, SJF, SRTF, round robin, priority, MLFQ, lottery and fair-share schedulers, Linux CFS and EEVDF, real-time classes, preemption and the metrics that judge them."
parent: processes
order: 20
level: intermediate
tags: [os, scheduling, linux, performance]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-sched.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-sched-mlfq.pdf
  - https://docs.kernel.org/scheduler/sched-eevdf.html
  - https://docs.kernel.org/scheduler/sched-design-CFS.html
  - https://man7.org/linux/man-pages/man7/sched.7.html
  - https://www.kernel.org/doc/html/latest/scheduler/sched-deadline.html
---

## TL;DR

A computer usually has more runnable tasks than CPU cores, so the **scheduler** decides who runs, for how long, and on which core. Different algorithms optimize different metrics: SJF minimizes average waiting time, round robin gives fairness and responsiveness, MLFQ approximates SJF without knowing job lengths, and Linux uses a fair scheduler (CFS until kernel 6.5, **EEVDF** from 6.6) plus real-time classes. You judge a scheduler by **turnaround time**, **waiting time**, **response time**, **throughput** and **fairness**.

## Explained simply

### The problem, before any jargon

Your laptop might have 8 processor cores, but right now it is running hundreds of programs and background services. Most of them are asleep, waiting for a key press or a disk read, yet at any moment there are often more programs that *want* to compute than there are cores to compute on. Something has to decide who gets a core, for how long, and who waits. Decide badly and the music stutters, typing lags, or a long video export never finishes. That decision maker is the **scheduler**, a part of the operating system kernel.

There is no single "best" rule, because people want different things. A person typing wants an instant reaction. A batch job wants to finish as early as possible. Everyone wants to be treated fairly. Each scheduling algorithm is a different trade-off between these wishes.

### The picture to keep in your head

Picture one coffee machine (one CPU core) and a line of customers (programs).

- Each customer's order takes some amount of machine time. A stretch of continuous machine use is a **CPU burst**. Some customers order one espresso and leave to read a newspaper (an **I/O-bound** task: short bursts, then waiting on disk or network). Others order twelve custom drinks (a **CPU-bound** task: long bursts).
- The line of customers who are ready to order is the **run queue** (or ready queue). People reading their newspaper are not in it; they are **blocked**.
- The barista who decides who is next is the **scheduler**. Physically swapping one customer's cups for the next customer's is a **context switch**, and it costs a little time on every swap.
- If the barista may interrupt a customer mid-order and send them to the back, the scheduling is **preemptive**. If each customer keeps the machine until they finish or step away, it is **non-preemptive**.
- A fixed maximum turn ("you get 4 minutes, then back of the line") is a **time slice**, also called a **quantum**.
- A customer who never gets served because others keep jumping ahead is **starving**.

To judge the barista, you measure: **waiting time** (time spent standing in line), **turnaround time** (from joining the line to walking away with everything), and **response time** (from joining the line to getting your *first* drink). **Throughput** is how many customers finish per hour.

### Step by step: three customers, three rules

Three tasks all arrive at time 0: P1 needs 24 ms, P2 needs 3 ms, P3 needs 3 ms.

**Rule 1: first come, first served (FCFS)**, in the order P1, P2, P3.

1. P1 runs from 0 to 24. It waited 0.
2. P2 runs from 24 to 27. It waited 24.
3. P3 runs from 27 to 30. It waited 27.
4. Average wait = (0 + 24 + 27) / 3 = **17 ms**.

Two quick customers stood behind one huge order. That is the **convoy effect**. If the same jobs had arrived as P2, P3, P1, the waits would be 0, 3, 6 and the average just **3 ms**.

**Rule 2: shortest job first (SJF).** The barista picks the shortest order first: P2, P3, P1. Waits 0, 3, 6, average **3 ms**. This is provably the lowest possible average wait. The catch: the barista must know each order's length in advance, which a real computer does not, and a long job could wait forever if short ones keep arriving.

**Rule 3: round robin (RR) with a 4 ms quantum.** Everyone gets at most 4 ms, then goes to the back.

| Time | Who runs | Why it stops |
| --- | --- | --- |
| 0 to 4 | P1 | quantum used, 20 ms left, back of line |
| 4 to 7 | P2 | finished |
| 7 to 10 | P3 | finished |
| 10 to 30 | P1 | alone, keeps getting turns until done |

Waits: P1 = 6 (it sat idle from 4 to 10), P2 = 4, P3 = 7, average about **5.67 ms**. Response times are 0, 4 and 7: everyone got a first sip quickly. Round robin is not the best on average wait, but nobody is ever stuck behind a giant order, which is exactly what an interactive computer needs.

### Choosing the quantum

A tiny quantum means very frequent swaps. If a context switch costs 5 microseconds and the quantum is 10 microseconds, a third of all time goes to swapping cups instead of making coffee. A huge quantum means a long job holds the machine for ages and round robin turns back into FCFS. Real systems use a few to tens of milliseconds, far larger than the switch cost.

### Guessing who is quick: MLFQ

Since the scheduler cannot see order lengths, the **multilevel feedback queue (MLFQ)** learns from behaviour. There are several lines with different priority. Every newcomer starts in the top line. If you use your whole turn, you look like a big order and drop one line lower. If you step away early (to wait for disk or keyboard), you look interactive and stay on top. Every so often the barista moves everyone back to the top line (a **priority boost**), so nobody starves and a task whose behaviour changes gets a fresh chance. The result approximates SJF without knowing the future.

### What Linux actually does

Linux uses a **fair** approach for ordinary programs. Picture the barista keeping a notebook of how much machine time each customer has had, adjusted by how important they are. Importance comes from the **nice value**, from -20 (greedy) to +19 (polite). The notebook number is called **vruntime** (virtual runtime). The older scheduler, **CFS**, always served whoever had the smallest number, meaning whoever was owed the most. Since kernel 6.6 (October 2023), Linux uses **EEVDF**, which keeps the fairness idea but also lets a task ask for shorter turns so it can start sooner without getting more total time. On top of that, special **real-time** classes (`SCHED_FIFO`, `SCHED_RR`) always beat ordinary tasks, which is powerful and dangerous.

With many cores, each core has its own line, and the kernel moves tasks between lines to balance load while trying to keep a task on the same core so its cached data stays warm (**affinity**).

### When you will meet this

- Exam and interview questions that ask you to draw a timeline and compute average waiting, turnaround or response time: always check the job order first.
- A laptop that stays responsive during a big compile: the scheduler favours tasks that sleep often, like your editor.
- `nice -n 19 long_job` to make a background job polite, and `top` to see the effect.
- Kubernetes CPU limits that cause latency spikes even on an idle machine, because a hard quota pauses the container until the next period.
- Talking about Linux internals: say "CFS before 6.6, EEVDF from 6.6" rather than "Linux uses CFS".

## Core idea

### Vocabulary

- **Scheduler**: kernel code that picks the next task. The **dispatcher** performs the actual **context switch** to it.
- **Burst**: a stretch of continuous CPU use. Tasks alternate **CPU bursts** and **I/O bursts**. **CPU-bound** tasks (video encoding) have long CPU bursts; **I/O-bound** tasks (editors, web servers) have short ones and sleep often.
- **Preemptive** scheduling can forcibly take the CPU away from a running task (timer interrupt or a higher-priority arrival). **Non-preemptive** (cooperative) scheduling lets a task run until it blocks, exits or yields.
- **Time slice (quantum)**: the maximum time a task runs before being preempted.
- **Run queue**: the list of ready tasks (one per CPU core in Linux).

### Metrics

| Metric | Definition | Who cares |
| --- | --- | --- |
| **CPU utilization** | % of time CPU is busy | Cost efficiency |
| **Throughput** | Jobs completed per unit time | Batch systems |
| **Turnaround time** | Completion time minus arrival time | Batch users |
| **Waiting time** | Time spent in the ready queue | All |
| **Response time** | First run time minus arrival time | Interactive users |
| **Fairness** | Each task gets a fair share, no **starvation** (never running) | Multiuser systems |
| **Latency / jitter** | Time to start after becoming ready; its variation | Real-time and media |
| **Deadline misses** | Tasks finishing after their deadline | Real-time |

Goals conflict: favouring short jobs improves averages but can starve long ones; small time slices improve response but increase context switch overhead.

### Classic algorithms

Use this workload for the worked numbers (all arrive at t = 0): P1 = 24 ms, P2 = 3 ms, P3 = 3 ms.

#### FCFS (first come, first served)

Non-preemptive; run in arrival order. Order P1, P2, P3: waits are 0, 24, 27, average **17 ms**. Order P2, P3, P1: waits 0, 3, 6, average **3 ms**. This sensitivity is the **convoy effect**: short jobs stuck behind a long one. Simple, fair in the arrival sense, poor response. Use when jobs are similar in length or for simple queues.

#### SJF (shortest job first) and SRTF

**SJF** (non-preemptive) runs the shortest next burst first; it provably minimizes average waiting time. Here: P2, P3, P1, average wait **3 ms**. **SRTF** (shortest remaining time first) is its preemptive form: when a shorter job arrives, it preempts the current one. Problems: you cannot know the future burst length (systems estimate it with **exponential averaging**: next estimate = a x last burst + (1 - a) x previous estimate), and long jobs may **starve**.

#### Round robin (RR)

Each task gets a quantum q, then goes to the back of the queue. With q = 4 ms: P1 runs 0 to 4, P2 4 to 7, P3 7 to 10, P1 then runs the remaining 20 ms. Waits: P1 = 10 - 4 = 6, P2 = 4, P3 = 7, average about **5.67 ms**. Response times are 0, 4, 7. Pick q too small and context switch overhead dominates (if a switch costs 5 microseconds, q = 10 microseconds wastes a third of the CPU); too large and it degrades into FCFS. Typical quanta are a few to tens of milliseconds. Good for interactive/time-sharing; turnaround of equal-length jobs is worse than FCFS.

#### Priority scheduling

Each task has a priority; the highest runs first (preemptive or not). Static priorities risk **starvation** of low-priority tasks, solved by **aging** (gradually raising the priority of waiting tasks). It also suffers **priority inversion** (see [[deadlocks]]). Linux exposes this as **nice values** from -20 (greedy) to +19 (nice to others) for normal tasks.

#### Multilevel queue

Separate queues for classes of work (system, interactive, batch), each with its own algorithm, and fixed priority between queues. Tasks do not move between queues. Simple but inflexible.

#### MLFQ (multilevel feedback queue)

The textbook answer to "schedule well without knowing job lengths". Multiple queues of different priority; a task starts at the top. Rules (OSTEP):

1. Higher-priority queue runs first; equal priority uses round robin.
2. A new task enters the top queue.
3. If a task uses up its full time allotment at a level, its priority drops (it looks CPU-bound).
4. If it gives up the CPU before the quantum ends (I/O), it stays (it looks interactive).
5. **Priority boost**: after a period S, move everything to the top to prevent starvation and to adapt if a task changes behaviour.

Short and interactive jobs stay on top and finish quickly (approximating SJF); long jobs sink and run in big slices. Gaming is prevented by tracking total time used per level rather than per quantum. Used in variants in BSD, Solaris and Windows.

```mermaid
flowchart TB
  N["New task"] --> Q1
  Q1["Q1 high priority, quantum 8 ms"] -->|"used full quantum"| Q2
  Q2["Q2 medium, quantum 16 ms"] -->|"used full quantum"| Q3
  Q3["Q3 low, quantum 32 ms"] -.->|"periodic boost"| Q1
  Q1 -->|"blocks for I/O: stays"| Q1
```

#### Lottery and stride scheduling

**Lottery**: each task holds tickets; each quantum a random ticket picks the winner, so CPU share is proportional to tickets in expectation. Simple, probabilistic, cheap. **Stride** is its deterministic cousin: each task has a stride (inverse of tickets) and the task with the smallest accumulated "pass" runs next. Both inspired fair-share schedulers such as CFS.

#### Other families

- **Fair-share**: allocate CPU per user or group rather than per process (Linux cgroups `cpu.weight`, Kubernetes CPU requests map to shares).
- **Earliest deadline first (EDF)**: runs the task with the nearest deadline; optimal for single-CPU real-time if utilization at most 100%.
- **Rate-monotonic (RM)**: fixed priorities by period (shorter period, higher priority); schedulable if utilization is under about 69% (n(2^(1/n) - 1) limit) for sure.
- **Gang scheduling**: runs the related threads of one job at the same time on many cores (HPC).
- **Work stealing**: per-core queues with idle cores stealing from busy ones (Go runtime, Java fork/join, Tokio).

| Algorithm | Preemptive | Starvation? | Strength | Weakness |
| --- | --- | --- | --- | --- |
| FCFS | No | No | Simple | Convoy effect |
| SJF | No | Yes (long jobs) | Optimal avg wait | Needs burst knowledge |
| SRTF | Yes | Yes | Optimal avg wait among preemptive | Needs burst knowledge, overhead |
| Round robin | Yes | No | Fair, good response | Quantum tuning, worse turnaround |
| Priority | Either | Yes without aging | Honours importance | Starvation, inversion |
| MLFQ | Yes | Boost fixes | Adaptive, no length knowledge | Many tunables |
| Lottery / stride | Yes | Unlikely | Proportional share | Short-term variance (lottery) |
| EDF | Yes | n/a | Optimal real-time | Overload behaviour is poor |

### Multicore scheduling

With many cores each has its own run queue to avoid a global lock. The scheduler must then balance:

- **Load balancing**: move tasks from busy to idle cores (push or pull migration).
- **Processor affinity**: prefer running a task on the same core to reuse its warm caches (**soft affinity**), or enforce it with `taskset` / `sched_setaffinity` (**hard affinity**).
- **NUMA awareness**: keep tasks near the memory they use (see [[cpu-caches-memory-hierarchy]]).
- **Energy awareness and heterogeneous cores**: big.LITTLE and Intel hybrid CPUs (performance and efficiency cores) need capacity-aware placement.
- **SMT (hyper-threading)**: two hardware threads share a core, so placing two busy tasks on siblings is less than 2x the throughput.

### Linux scheduling

Linux has several **scheduling classes**, checked in priority order:

| Class | Policies | Use |
| --- | --- | --- |
| Stop | internal | CPU hotplug, migration |
| Deadline (`SCHED_DEADLINE`) | EDF with runtime/deadline/period | Hard-ish real-time |
| Real-time | `SCHED_FIFO`, `SCHED_RR` (priority 1 to 99) | Latency-critical tasks |
| Fair (CFS/EEVDF) | `SCHED_OTHER` (normal), `SCHED_BATCH`, `SCHED_IDLE` | Almost everything |

#### CFS (Completely Fair Scheduler), Linux 2.6.23 to 6.5

CFS models an ideal CPU where each of N runnable tasks gets 1/N of the processor. It tracks **vruntime** (virtual runtime): the time a task has run, scaled by its weight (derived from nice). Tasks sit in a **red-black tree** ordered by vruntime, and the scheduler always picks the leftmost (smallest vruntime, the one most "owed" CPU). When a task runs, its vruntime grows slower if its weight is higher. Lower nice value (higher weight) means more CPU: each nice step is roughly a 10% change in share (weights follow a table, nice 0 = 1024). A task that sleeps and wakes is placed near the minimum vruntime so it does not get an unfair burst, but still gets priority soon after waking, which makes interactive tasks feel responsive. Slice length scales with `sched_latency` (target period) divided among tasks, with a minimum granularity.

#### EEVDF (Linux 6.6 onward)

Linux 6.6 (October 2023) replaced CFS's fair-class logic with **EEVDF** (Earliest Eligible Virtual Deadline First), based on a 1990s paper by Stoica and Abdel-Wahab and merged by Peter Zijlstra. Each task has a **lag** (how much CPU it is owed versus its fair share). A task is **eligible** when its lag is not negative (it has not overrun its share). Each task also gets a **virtual deadline** = eligible time + its requested slice / weight. The scheduler runs the eligible task with the earliest virtual deadline. The key improvement: a task can request a **shorter slice** (via `sched_setattr` `sched_runtime`) to get lower latency without more total CPU share, so latency-sensitive tasks no longer depend on heuristics for wakeup preemption. Later kernels continued to refine it (for example delayed dequeue, proportional slices). Details move between releases; check the kernel docs for your version.

#### Real-time classes

`SCHED_FIFO` runs until it blocks or a higher-priority RT task arrives (no time slicing between equals); `SCHED_RR` adds round-robin among equal priorities. RT tasks can starve normal tasks, so Linux throttles them by default (`sched_rt_runtime_us` = 950000 out of 1,000,000 microseconds). Mainline `PREEMPT_RT` (merged in 6.12) makes most of the kernel preemptible for lower worst-case latency.

#### Tools

`nice -n 10 cmd`, `renice`, `chrt -f 50 cmd` (RT), `taskset -c 0,1 cmd`, `ionice` (I/O priority), `systemd-run -p CPUWeight=50`, cgroup v2 `cpu.weight` and `cpu.max` (hard quota, which is what Kubernetes CPU limits use and why they cause **throttling** even when the node has idle CPU).

### Preemption points in the kernel

User code is always preemptible by the timer tick. Kernel code historically was not; configurable models are `PREEMPT_NONE` (servers: best throughput), `PREEMPT_VOLUNTARY`, `PREEMPT` (desktop) and `PREEMPT_RT`. The timer tick (`CONFIG_HZ`, often 250 or 1000 Hz) plus tickless idle (`NO_HZ`) decides how often the scheduler reconsiders.

### Windows and macOS in one paragraph

Windows uses a priority-based preemptive scheduler with 32 priority levels, round robin within a level, and dynamic boosts for foreground windows and I/O completion. macOS (XNU) uses priority bands with a decay-based scheduler and QoS classes (user-interactive, utility, background) to steer Apple silicon performance vs efficiency cores.

## Example

### 1. Computing metrics by hand (Round robin, q = 4)

```text
Processes (arrive t=0): P1=24, P2=3, P3=3

Gantt: | P1 | P2 | P3 | P1 | P1 | P1 | P1 | P1 |
       0    4    7   10   14   18   22   26   30

Completion: P2=7, P3=10, P1=30
Turnaround (completion - arrival): P1=30, P2=7, P3=10  -> avg 15.67
Waiting (turnaround - burst):      P1=6,  P2=4, P3=7   -> avg 5.67
Response (first run - arrival):    P1=0,  P2=4, P3=7   -> avg 3.67
```

### 2. Simulating schedulers (Python)

```python
from collections import deque

def fcfs(jobs):                       # jobs: list of (name, burst), all arrive at 0
    t, waits = 0, {}
    for name, burst in jobs:
        waits[name] = t
        t += burst
    return waits

def sjf(jobs):
    return fcfs(sorted(jobs, key=lambda j: j[1]))

def round_robin(jobs, q):
    remaining = dict(jobs)
    q_ = deque(n for n, _ in jobs)
    t, finish = 0, {}
    while q_:
        n = q_.popleft()
        run = min(q, remaining[n])
        t += run
        remaining[n] -= run
        if remaining[n]: q_.append(n)
        else: finish[n] = t
    burst = dict(jobs)
    return {n: finish[n] - burst[n] for n in finish}   # waiting = finish - burst

jobs = [("P1", 24), ("P2", 3), ("P3", 3)]
for f in (fcfs, sjf):
    w = f(jobs); print(f.__name__, w, sum(w.values()) / len(w))
w = round_robin(jobs, 4); print("rr", w, round(sum(w.values()) / len(w), 2))
# fcfs {'P1': 0, 'P2': 24, 'P3': 27} 17.0
# sjf  {'P2': 0, 'P3': 3, 'P1': 6} 3.0
# rr   {'P2': 4, 'P3': 7, 'P1': 6} 5.67
```

### 3. Weighted fair scheduling in TypeScript (CFS-style vruntime)

```ts
// Pick the task with the smallest virtual runtime, charge it for the slice scaled by weight.
type Task = { name: string; weight: number; vruntime: number };

const tasks: Task[] = [
  { name: "nice0", weight: 1024, vruntime: 0 },
  { name: "nice5", weight: 335, vruntime: 0 },   // lower weight (nice 5 is about 335 in Linux's table)
];

const used: Record<string, number> = {};
for (let tick = 0; tick < 1000; tick++) {          // 1000 ms of 1 ms slices
  tasks.sort((a, b) => a.vruntime - b.vruntime);   // real CFS uses a red-black tree
  const t = tasks[0];
  t.vruntime += 1 * (1024 / t.weight);             // heavier weight => vruntime grows slower
  used[t.name] = (used[t.name] ?? 0) + 1;
}
console.log(used); // roughly { nice0: 753, nice5: 247 }, a 3:1 CPU split
```

### 4. Observing and changing scheduling on Linux

```bash
$ nice -n 19 sha256sum /dev/zero &       # low priority hog
$ nice -n 0  sha256sum /dev/zero &       # normal hog
$ top -b -n1 | grep sha256sum            # on one core, normal gets far more CPU%
$ chrt -p $$                              # show my scheduling policy
pid 2210's current scheduling policy: SCHED_OTHER
$ taskset -cp 0 $$                        # pin the shell to CPU 0
$ cat /proc/$$/sched | head -5            # per-task scheduler stats (vruntime, switches)
```

## Pitfalls

- **Quoting "CFS" for every Linux version.** Since 6.6 the fair class uses EEVDF; CFS knowledge is still useful but say which kernel you mean.
- **Using FCFS averages without checking order.** The same jobs give 17 ms or 3 ms average waiting depending on order; interviewers test this.
- **Forgetting context switch overhead when choosing quantum.** The best quantum is much larger than switch cost, commonly 10 to 100 times.
- **Confusing waiting, turnaround and response time.** Waiting excludes execution; turnaround includes it; response stops at first run.
- **Setting real-time priorities casually.** A busy-looping `SCHED_FIFO` task can lock up a core and starve everything normal (subject to RT throttling).
- **Kubernetes CPU limits causing throttling.** Hard quotas (`cpu.max`) pause a container mid-period even if the node is idle, producing latency spikes; consider requests without limits for latency-sensitive services, or set limits generously.
- **Assuming nice value gives strict ordering.** It changes proportional share; a nice 19 task still runs when others use less than their share.
- **Ignoring I/O-bound vs CPU-bound.** Schedulers deliberately favour tasks that sleep; a CPU hog sharing a core with an interactive task will mostly lose.

> **Note:** SJF is optimal for average waiting time only if all jobs are known and available. Real systems approximate it (MLFQ, vruntime boosts for sleepers, EEVDF short slices) because burst lengths are unknown.

## Revision questions

<details>
<summary>Compare FCFS, SJF and round robin on average waiting time, response time and starvation.</summary>

FCFS is simple but suffers the convoy effect (high average wait if a long job is first). SJF gives the minimum average waiting time but needs burst knowledge and can starve long jobs. Round robin gives good response time and no starvation, with turnaround worse than SJF and sensitive to quantum size.

</details>

<details>
<summary>How does a multilevel feedback queue work, and why does it need a priority boost?</summary>

Tasks start in the highest-priority queue and are demoted when they use their whole quantum; those that block for I/O stay high. This favours short and interactive jobs without knowing burst lengths. Without periodic boosts, long jobs would starve at the bottom, and a task that turns from CPU-bound to interactive would never move back up.

</details>

<details>
<summary>How did Linux's CFS decide which task runs next, and what changed with EEVDF?</summary>

CFS keeps tasks in a red-black tree keyed by weighted virtual runtime and always runs the leftmost (least-served) task; nice values scale the weight. EEVDF (Linux 6.6+) picks, among tasks whose lag is non-negative (eligible), the one with the earliest virtual deadline, which depends on its requested slice, so latency-sensitive tasks can ask for short slices to run sooner without a larger overall share, removing many heuristics.

</details>

<details>
<summary>What is priority inversion and how is it fixed?</summary>

A high-priority task waits on a lock held by a low-priority task, which in turn is preempted by medium-priority tasks, so the high-priority task is effectively blocked by lower ones. Fix with **priority inheritance** (the lock holder temporarily gets the waiter's priority, as in Linux `PTHREAD_PRIO_INHERIT` and RT mutexes) or priority ceiling. The Mars Pathfinder resets in 1997 were this bug.

</details>

<details>
<summary>What are the trade-offs when choosing a time quantum?</summary>

Small quanta improve response time and fairness but increase the proportion of time lost to context switches and cache cooling; large quanta improve throughput but approach FCFS behaviour with poor responsiveness. A common guideline is that most CPU bursts should finish within one quantum, with the quantum much larger than the switch cost.

</details>

<details>
<summary>Why can Kubernetes CPU limits hurt latency?</summary>

Limits are enforced with cgroup CPU quota (CFS bandwidth control): a container may use quota microseconds per period (100 ms default). Multithreaded apps can burn the whole quota in a few milliseconds across cores and are then throttled until the next period, even if cores are idle, causing latency spikes. Remedies: raise or remove limits for latency-critical pods, use requests for proportional share, and watch `container_cpu_cfs_throttled_periods_total`.

</details>

## Related

- [[processes]] for the tasks being scheduled and their states
- [[threads]] for context switch cost and thread pools
- [[synchronization]] for locks that make tasks block and wake
- [[deadlocks]] for priority inversion and starvation
- [[cpu-caches-memory-hierarchy]] for affinity, NUMA and cache warmth
- [[containers-under-the-hood]] for cgroup CPU weights and quotas
- [[devops/linux-processes-systemd]] for nice, renice and resource control in practice
- [[os-interview-questions]] for related interview drills
