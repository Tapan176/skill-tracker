---
title: "Page faults and page replacement"
summary: "What happens when a page is not in RAM: page fault handling, demand paging, replacement algorithms (FIFO, LRU, clock, optimal, LFU, NRU, 2Q), Belady's anomaly, thrashing, working sets, swap and the Linux OOM killer."
parent: memory-management
order: 10
level: intermediate
tags: [os, memory, paging, linux]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf
  - https://www.kernel.org/doc/html/latest/admin-guide/mm/concepts.html
  - https://www.kernel.org/doc/gorman/html/understand/understand013.html
  - https://www.kernel.org/doc/html/latest/admin-guide/sysctl/vm.html
  - https://www.kernel.org/doc/html/latest/admin-guide/mm/multigen_lru.html
---

## TL;DR

With **demand paging** the OS loads a page into RAM only when a process touches it. A touch of a page that is not mapped triggers a **page fault**; the kernel finds or reads the page, maps it, and resumes the instruction. When RAM is full the kernel must pick a **victim** page to evict: that choice is the **page replacement algorithm** (optimal, FIFO, LRU, clock and friends). If the working sets of running programs do not fit in RAM the system **thrashes**, spending its time swapping instead of working; as a last resort Linux's **OOM killer** kills a process.

## Explained simply

### The problem, before any jargon

Programs together usually ask for more memory than the computer has in RAM. A browser, an editor and a database might reserve 20 GB between them on a 16 GB laptop. This works because no program uses all of its memory at once: most of it sits untouched most of the time.

So the operating system plays a trick. It splits memory into fixed-size pieces called **pages** (usually 4 KiB) and keeps in RAM only the pages that are actually being used. The rest stay on disk until someone needs them. Two questions then decide whether the computer feels fast or frozen:

1. What happens when a program touches a page that is not in RAM?
2. When RAM is full and a new page must come in, which page gets thrown out?

This topic answers both.

### The picture to keep in your head

RAM is a **small desk**. The disk is a **big filing cabinet** down the hall. Each folder is a page.

- You only bring a folder to the desk when you actually need it. That is **demand paging**.
- Reaching for a folder that is not on the desk forces you to stop and fetch it. That interruption is a **page fault**. The hardware notices the page is missing, hands control to the operating system (the **kernel**), which fetches it and then lets the program retry the exact instruction that failed. The program never notices, except for the delay.
- Some fetches are quick, because the folder is already in the room, just not on your pile (a **minor fault**, microseconds). Some need a walk to the cabinet, because the page must be read from disk (a **major fault**, milliseconds on a hard disk). And reaching for a folder that does not exist at all is a real error: the program gets a crash signal (**SIGSEGV**, a segmentation fault).
- Each space on the desk is a **frame**: a slot in RAM that can hold one page.
- When the desk is full, one folder must go back to make room: the **victim**. The rule for choosing it is the **page replacement algorithm**.
- A folder you scribbled on (a **dirty** page) must be filed back before you can clear its space. A clean one you can simply drop, because the cabinet already has an identical copy. Pages of program data that have no file behind them go to a special area of the disk called **swap**.

The perfect rule would be: put back the folder you will not need for the longest time. That is called **OPT** (optimal), but it needs to know the future, so it is used only as a yardstick. Real rules guess:

- **FIFO** (first in, first out): put back the folder that arrived earliest, however much you still use it.
- **LRU** (least recently used): put back the folder you last touched longest ago. It assumes the recent past predicts the near future.
- **Clock**: every folder has a sticky note the hardware sets when you touch it (the **reference bit**). A pointer sweeps around the desk; a folder with a note gets its note removed and a second chance, and the first folder found with no note goes back. This is a cheap approximation of LRU and the basis of most real systems.

### Step by step: three rules, one sequence

The desk holds 3 folders. The program touches pages in this order (a **reference string**): `1 2 3 1 4 1 2`.

**FIFO** (the list shows oldest first):

| Access | Result | Evicted | Desk |
| --- | --- | --- | --- |
| 1 | fault | | 1 |
| 2 | fault | | 1 2 |
| 3 | fault | | 1 2 3 |
| 1 | hit | | 1 2 3 |
| 4 | fault | 1 (oldest) | 2 3 4 |
| 1 | fault | 2 | 3 4 1 |
| 2 | fault | 3 | 4 1 2 |

6 faults. FIFO threw out page 1 even though it had just been used, and paid for it one step later.

**LRU** (the list shows least recently used first):

| Access | Result | Evicted | Desk |
| --- | --- | --- | --- |
| 1, 2, 3 | 3 faults | | 1 2 3 |
| 1 | hit, 1 becomes most recent | | 2 3 1 |
| 4 | fault | 2 (least recent) | 3 1 4 |
| 1 | hit | | 3 4 1 |
| 2 | fault | 3 | 4 1 2 |

5 faults. **OPT** does even better: at the access to 4 it sees that page 3 is never used again, evicts it, and then 1 and 2 are both hits: 4 faults. The first 3 faults are unavoidable for everyone, because the desk starts empty.

You can check these by hand, and the Python on this page computes the same counts for a longer string: FIFO 15, LRU 12, OPT 9.

### A strange result: more desk, more faults

You would expect a bigger desk always to help. For FIFO it does not always. On the string `1 2 3 4 1 2 5 1 2 3 4 5`, FIFO makes 9 faults with 3 frames and 10 faults with 4 frames. This is **Belady's anomaly**. LRU and OPT can never do this: with more frames they always keep a superset of what they kept before.

### When the desk is hopelessly small: thrashing

A program's **working set** is the group of pages it is actively using right now. If the working sets of all running programs fit in RAM, faults are rare and everything is fast. If they do not, every page brought in pushes out a page that is needed again moments later. The machine spends its time moving pages to and from disk and almost none doing work. That is **thrashing**: the disk light stays on and the CPU is mostly waiting. The cures are more RAM or fewer programs running at once.

If memory runs out completely on Linux, the kernel's **OOM killer** (out of memory) picks a process, mostly by how much memory it uses, and kills it outright. In Docker and Kubernetes this shows up as exit code 137.

### How to spot it

- `/usr/bin/time -v` shows "Major" and "Minor" page faults: many minor faults are normal; sustained major faults mean memory pressure.
- `vmstat 1` with high `si`/`so` (swap in and out) and high `wa` (waiting for I/O) suggests thrashing.
- `free` showing little "free" memory is fine; look at "available", because the file cache is given back on demand.
- A container dying with exit code 137 or status `OOMKilled`: it hit its memory limit.
- In interviews: "implement an LRU cache" is this same eviction idea, built with a hash map and a doubly linked list.

## Core idea

### Page faults

A **page fault** is an exception raised by the MMU when a translation cannot complete (see [[memory-management]]). It is not always an error. Three kinds:

| Kind | Cause | Cost | Handling |
| --- | --- | --- | --- |
| **Minor (soft)** | Page is in RAM but not mapped in this process's page table (first touch of anonymous memory gets a zero page; page-cache hit; copy-on-write) | Microseconds | Map the frame, update the PTE |
| **Major (hard)** | Page must be read from disk (file-backed page not cached, or swapped-out anonymous page) | Milliseconds on HDD, tens to hundreds of microseconds on SSD | Block the process, start I/O, schedule another process |
| **Invalid** | Address not in any valid mapping or permission violation (write to read-only, NX execute) | n/a | Deliver `SIGSEGV` (or `SIGBUS` for file truncation or hardware errors) |

Steps for a valid fault:

```mermaid
flowchart TD
  A["CPU access, PTE not present"] --> B["Trap into kernel"]
  B --> C{"Address in a valid VMA?"}
  C -->|"no"| X["SIGSEGV"]
  C -->|"yes"| D{"Permissions OK?"}
  D -->|"no"| X
  D -->|"yes"| E{"Free frame available?"}
  E -->|"no"| R["Run replacement: pick victim, write back if dirty"]
  E -->|"yes"| F["Get frame"]
  R --> F
  F --> G["Fill frame: zero it, read file, or read from swap"]
  G --> H["Update PTE, flush TLB entry"]
  H --> I["Restart the faulting instruction"]
```

Hardware must be able to **restart** the instruction after the handler returns, which is why CPUs save precise state on a fault.

**Demand paging** starts a program with almost nothing resident; code and data are faulted in as needed. **Prepaging / readahead** loads neighbouring pages to hide latency. Effective access time: `EAT = (1 - p) x t_mem + p x t_fault`. With `t_mem = 100 ns`, `t_fault = 8 ms` (illustrative HDD) and one fault per 100,000 accesses (p = 1e-5), EAT is about 180 ns: the fault rate must be tiny for memory to feel fast.

### Backing store and swap

Dirty anonymous pages (stack, heap) have no file, so they are written to **swap** (a partition or swap file); clean file-backed pages are simply dropped, since they can be re-read from the file. Each PTE of a swapped page stores the swap location. Related Linux concepts: the **page cache** (file data cached in RAM; most of "used" memory on a busy server), `swappiness` (0 to 200 in recent kernels: relative preference for reclaiming anonymous vs file pages), **zram/zswap** (compressed swap in RAM), and **mlock** (pin pages so they are never swapped, used for secrets and real-time code).

### Page replacement algorithms

Goal: minimise page faults for a **reference string** (the sequence of pages accessed). Compare algorithms on a fixed number of frames.

#### Optimal (Belady's OPT / MIN)

Evict the page whose next use is farthest in the future. It gives the **minimum possible** faults but needs future knowledge, so it is unimplementable online; used as a benchmark to judge real algorithms.

#### FIFO

Evict the oldest-loaded page (queue). Simple and cheap, but ignores usage: a heavily used old page (like a loop's code) is evicted. Suffers **Belady's anomaly**.

#### LRU (least recently used)

Evict the page not used for the longest time, approximating OPT by assuming the past predicts the future. Exact LRU needs a timestamp or a stack updated on every memory reference, which is too expensive in hardware or kernel, so real systems approximate it. LRU is a **stack algorithm**: the set of pages in memory with `n` frames is always a subset of that with `n+1` frames, so it never shows Belady's anomaly. Weakness: **sequential scans** larger than memory evict everything useful.

#### Second chance and Clock

Pages sit in a circular list with a **reference bit** set by hardware on access. A clock hand sweeps: if the bit is 1, clear it and move on (second chance); if 0, evict. **Enhanced clock (NRU, not recently used)** uses the (reference, dirty) pair and prefers pages with (0, 0), then (0, 1) (need write-back), and so on. Clock is the basis of most real implementations (BSD, Windows working-set trimming, early Linux).

#### LFU and MFU

**Least frequently used** evicts the lowest count; cheap counters suffer because old pages with high counts never leave and a new page has a low count; use **aging** (shift counters). **Most frequently used** assumes pages with small counts were just brought in; rarely used.

#### Aging

Software approximation of LRU: each page has an 8-bit counter; at each tick, shift right and add the reference bit at the top; evict the lowest value.

#### 2Q, ARC, LRU-K, and Linux's multi-generational LRU

To resist scans, policies split pages into "seen once" and "seen multiple times". Linux traditionally keeps **active and inactive lists** (separately for anonymous and file pages), promoting a page to active on second access. Since Linux 6.1 **MGLRU** (multi-generational LRU, enable via `/sys/kernel/mm/lru_gen/enabled`) tracks several generations to better approximate age with less CPU; it is enabled by default on many distributions' kernels. Databases use ARC/2Q/LRU-K-style buffer pool policies (see [[dbms/storage-and-pages]]).

#### Page buffering and global vs local replacement

- **Global replacement**: victim chosen from all frames (better utilisation, one process can steal from another). **Local replacement**: from the faulting process's own frames (isolation, possible waste). Linux is global, with cgroup memory limits adding local boundaries ([[containers-under-the-hood]]).
- Keep a pool of free frames and write dirty pages in the background (`kswapd`, `pdflush`/writeback threads) so faults rarely wait for an eviction.

### Comparison

| Algorithm | Needs | Faults (example below, 3 frames) | Belady anomaly? | Practical? |
| --- | --- | --- | --- | --- |
| OPT | Future knowledge | 9 | No | Benchmark only |
| LRU | Exact recency | 12 | No | Approximated (too costly) |
| Clock / second chance | Reference bit | 14 | Can occur | Yes, widely used |
| FIFO | Load order | 15 | Yes | Cheap but weak |
| LFU | Counters | varies | Can | Rare, with aging |

### Belady's anomaly

For FIFO, adding more frames can **increase** page faults. On the reference string `1 2 3 4 1 2 5 1 2 3 4 5`, FIFO gives 9 faults with 3 frames and 10 faults with 4 frames. Stack algorithms (LRU, OPT) are immune.

### Thrashing, working set and fault-frequency control

**Thrashing** happens when the processes' actively used pages exceed RAM: faults evict pages that are needed again immediately, CPU utilisation drops because processes wait for I/O, and a naive scheduler then admits more processes, making it worse.

- **Locality** is why it works at all: programs reuse a small set of pages for a time (temporal locality) and neighbouring addresses (spatial locality). A **locality** changes as a program moves between phases.
- **Working set model** (Denning): `WS(t, D)` = the set of pages referenced in the last `D` references. If the sum of working set sizes of all processes exceeds frames, **suspend** (swap out) a process; if less, admit more. Implementations approximate with reference bits sampled periodically.
- **Page-fault frequency (PFF)**: track each process's fault rate; above an upper bound give it more frames; below a lower bound take frames away; if no frames are free, suspend a process.
- Cures: add RAM, reduce multiprogramming, local replacement, better locality in code (loop ordering, blocking), pin critical pages.

Detect it with `vmstat 1` (high `si/so` and `wa`, low `us`), `sar -B`, PSI files `/proc/pressure/memory` (kernel 4.20+), and `perf trace -F all`.

### Linux memory reclaim and the OOM killer

Linux **overcommits** by default (`vm.overcommit_memory=0`, heuristic): `malloc` or `mmap` succeeds even if there is not enough RAM+swap, because pages are only allocated on first touch. When the system truly runs out:

1. `kswapd` reclaims in the background when free pages fall below watermarks; direct reclaim stalls the allocating process if it is too late.
2. If reclaim fails, the **OOM killer** chooses a process using `oom_score` (roughly proportional to memory used, adjusted by `oom_score_adj` from -1000 to 1000) and sends `SIGKILL`. `oom_score_adj = -1000` exempts a process.
3. In containers, the cgroup memory limit triggers a cgroup-local OOM kill (exit code 137 in Docker/Kubernetes, `OOMKilled`). Kubernetes ranks pods by QoS class when the node is under pressure.

User-space OOM daemons (`systemd-oomd`, `earlyoom`) act earlier using PSI to avoid the long freeze before the kernel kills something.

## Example

### 1. Page faults per algorithm (Python)

Reference string from the OSTEP / Silberschatz textbooks, 3 frames.

```python
def fifo(refs, n):
    frames, faults = [], 0
    for r in refs:
        if r not in frames:
            faults += 1
            if len(frames) == n: frames.pop(0)   # evict oldest
            frames.append(r)
    return faults

def lru(refs, n):
    frames, faults = [], 0                       # front = least recently used
    for r in refs:
        if r in frames:
            frames.remove(r); frames.append(r)   # refresh recency
        else:
            faults += 1
            if len(frames) == n: frames.pop(0)
            frames.append(r)
    return faults

def opt(refs, n):
    frames, faults = [], 0
    for i, r in enumerate(refs):
        if r in frames: continue
        faults += 1
        if len(frames) == n:
            def next_use(p):
                try: return refs.index(p, i + 1)
                except ValueError: return float("inf")
            frames.remove(max(frames, key=next_use))   # farthest future use
        frames.append(r)
    return faults

refs = [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1]
print(fifo(refs, 3), lru(refs, 3), opt(refs, 3))      # 15 12 9
b = [1,2,3,4,1,2,5,1,2,3,4,5]
print(fifo(b, 3), fifo(b, 4))                         # 9 10  (Belady's anomaly)
```

Complexity: FIFO and clock O(1) per reference with a queue and a hash set; the list-based LRU above is O(n) per reference (use a hash map plus doubly linked list for O(1), the standard "LRU cache" interview structure); OPT is O(frames x trace) per fault and only for analysis.

### 2. Observing page faults on Linux

```bash
$ /usr/bin/time -v python3 -c "x = bytearray(500_000_000); x[::4096] = b'\x01' * len(x[::4096])" 2>&1 | grep -E "Maximum resident|faults"
	Maximum resident set size (kbytes): 490000        # about 500 MB touched
	Major (requiring I/O) page faults: 0              # nothing read from disk
	Minor (reclaiming a frame) page faults: 122000    # roughly one per 4 KiB page
$ cat /proc/pressure/memory
some avg10=0.00 avg60=0.00 avg300=0.00 total=0
$ cat /proc/$(pgrep -n java)/oom_score    # higher is more likely to be killed
```

The numbers above are illustrative. Allocating (`bytearray(N)`) alone mostly shows few faults until the pages are touched.

### 3. Protecting a process from the OOM killer

```bash
# Lower the chance that sshd is killed (needs root); -1000 disables killing it
echo -500 | sudo tee /proc/$(pidof -s sshd)/oom_score_adj
# systemd unit: OOMScoreAdjust=-500, MemoryMax=2G (cgroup limit) MemorySwapMax=0
```

## Pitfalls

- **Treating all page faults as errors.** Minor faults are normal and cheap; only sustained major faults (check `pgmajfault` in `/proc/vmstat`) indicate memory pressure.
- **Reading `free` wrong.** "Used" includes the page cache; look at "available". Cache is reclaimed on demand and is good, not a leak.
- **Believing more frames always help FIFO** (Belady). Use a stack algorithm or approximation.
- **Sequential scan flushing the cache** with plain LRU (a big `cp` or table scan). Use scan-resistant policies (2Q, ARC, MGLRU) or `posix_fadvise(DONTNEED)` / `O_DIRECT`.
- **Disabling swap to "improve performance"** can make OOM kills earlier and leaves cold anonymous pages stuck in RAM; some latency-sensitive systems (Kubernetes by default requires swap off unless NodeSwap is enabled) accept this knowingly.
- **JVM or database heap bigger than RAM** causes swapping, which turns GC pauses into minutes. Size heaps below physical or container limits.
- **Misreading exit code 137** as a crash in your code: it is `SIGKILL`, usually the OOM killer or an orchestrator limit.
- **Overcommit assumptions**: `malloc` returning non-NULL does not guarantee memory exists; code may be killed later at first touch.

> **Note:** Real kernels do not run a single textbook algorithm. Linux combines active/inactive (or generational) lists, reference-bit sampling, writeback, readahead, watermarks and cgroup limits. The textbook algorithms explain the trade-offs; the details change between kernel versions.

## Revision questions

<details>
<summary>Describe exactly what happens on a page fault.</summary>

The MMU traps to the kernel. The handler checks that the address lies in a valid mapping with the right permissions; if not, the process gets SIGSEGV. Otherwise it obtains a free frame (evicting a victim and writing it back if dirty), fills it (zero, from file, or from swap, blocking the process on I/O if needed), updates the PTE and TLB, and restarts the faulting instruction.

</details>

<details>
<summary>What is Belady's anomaly and which algorithms avoid it?</summary>

An increase in the number of frames causing more page faults, seen with FIFO (reference string 1 2 3 4 1 2 5 1 2 3 4 5 gives 9 faults with 3 frames and 10 with 4). Stack algorithms such as LRU and OPT have the inclusion property and cannot show it.

</details>

<details>
<summary>Why is exact LRU rarely implemented, and what approximates it?</summary>

It requires updating recency state on every memory reference, which hardware does not support cheaply. Systems approximate with the hardware reference bit: second chance/clock, NRU with the dirty bit, aging counters, active/inactive lists, or multi-generational LRU.

</details>

<details>
<summary>What is thrashing and how do you detect and fix it?</summary>

Thrashing is when processes' working sets exceed physical memory so the system spends most time handling page faults rather than executing. Detect by high swap in/out, major faults, high I/O wait and low CPU use (vmstat, PSI). Fix by adding memory, reducing the degree of multiprogramming, using the working-set or page-fault-frequency approach to suspend processes, and improving locality.

</details>

<details>
<summary>What is the working set model?</summary>

The working set of a process at time t is the set of distinct pages it referenced in the last D references (or time window). If the total working sets fit in memory, all processes run efficiently; if not, the OS should suspend some. It captures program locality and guides frame allocation.

</details>

<details>
<summary>How does the Linux OOM killer choose a victim, and what does exit code 137 mean?</summary>

It scores each process by memory footprint adjusted by oom_score_adj (-1000 to 1000, -1000 exempt) and kills the highest score with SIGKILL when reclaim cannot free memory; cgroup limits trigger the same inside a container. Exit code 137 equals 128 + 9, meaning the process died from SIGKILL, commonly an OOM kill.

</details>

## Related

- [[memory-management]] for page tables, the TLB and fragmentation
- [[memory-allocation]] for malloc, mmap, overcommit and copy-on-write
- [[cpu-caches-memory-hierarchy]] for the cost gap between RAM, SSD and CPU caches
- [[file-systems]] for the page cache and readahead
- [[storage-devices]] for why a major fault costs what it does
- [[containers-under-the-hood]] for cgroup memory limits and container OOM kills
- [[redis/redis-memory-eviction]] for application-level eviction policies with the same ideas
