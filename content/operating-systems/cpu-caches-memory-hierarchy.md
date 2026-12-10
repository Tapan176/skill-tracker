---
title: "CPU caches and the memory hierarchy"
summary: "Why memory access speed dominates performance: registers, L1/L2/L3 caches, RAM and SSD, cache lines, locality, associativity, coherence, false sharing, NUMA, TLBs and branch prediction basics."
parent: null
order: 50
level: advanced
tags: [os, hardware, performance, cache]
updated: 2026-12-09
sources:
  - https://www.akkadia.org/drepper/cpumemory.pdf
  - https://man7.org/linux/man-pages/man7/numa.7.html
  - https://www.kernel.org/doc/html/latest/admin-guide/mm/numa_memory_policy.html
  - https://en.wikipedia.org/wiki/MESI_protocol
  - https://research.google/pubs/pub35290/
---

## TL;DR

A CPU can execute several instructions per nanosecond, but main memory takes about 60 to 100 ns to answer. To hide that gap, hardware stacks small, fast memories (registers, L1, L2, L3 caches) in front of RAM, and moves data in 64-byte **cache lines**. Code that touches memory sequentially and reuses data (good **locality**) runs many times faster than code that jumps around, and multi-threaded code can be slowed badly by **false sharing** and **NUMA** effects.

## Explained simply

### The problem, before any jargon

A modern CPU can do several simple operations every nanosecond (a billionth of a second). Main memory, the RAM sticks in your machine, needs about 60 to 100 nanoseconds to hand back a value it was asked for. If the CPU had to wait for RAM on every read, it would spend almost all its time idle: like a chef who can chop in one second but has to walk to a warehouse across town for each onion.

Hardware designers cannot simply make RAM fast, because fast memory is small and expensive. So they put a few small, fast memories between the CPU and RAM and try to keep the data you are about to use in them. This mostly works without you doing anything. But the way you lay out data and walk through it decides whether it works well, and the difference can easily be several times in speed for the same algorithm.

### The picture to keep in your head

Picture a cook in a kitchen.

- The cutting board in front of the cook holds the few things being worked on right now. These are the **registers**: a few hundred bytes inside the CPU, used instantly.
- A small shelf within arm's reach is the **L1 cache** (32 to 64 KB per core, about 1 ns away).
- A bigger cupboard a step away is the **L2 cache** (256 KB to 2 MB per core, about 3 to 5 ns).
- The pantry shared by all cooks in the kitchen is the **L3 cache** (8 to 100+ MB, shared by all cores, about 10 to 40 ns).
- The warehouse across town is **main memory**, or **DRAM** (gigabytes, about 60 to 100 ns).

This stack of ever bigger, ever slower stores is the **memory hierarchy**. Each level keeps copies of a subset of what is below it.

When the cook fetches something, the hardware never brings a single item. It brings a whole crate: a fixed block of 64 bytes called a **cache line**. Ask for one byte and the 63 bytes next to it come along for free. If the next thing you need is in that crate, it is already on the shelf. Finding what you need on a shelf is a **cache hit**; having to go further down the hierarchy is a **cache miss**.

Two habits make the crates pay off, and together they are called **locality**:

- **Spatial locality**: you tend to use things stored next to each other (walking through an array).
- **Temporal locality**: you tend to reuse things you just used (a loop counter, a hot object).

The kitchen also has a helper, the **prefetcher**, who notices "the cook keeps taking the next crate in the row" and fetches the following crate before being asked. The helper is clueless when you jump around randomly, for example following pointers through a linked list whose nodes are scattered in memory.

### Step by step: walking a tiny matrix two ways

Take an 8 by 8 matrix of 8-byte numbers (doubles), stored row after row in memory (**row-major** order, the default in C and NumPy). One row is 8 x 8 = 64 bytes, so each row fills exactly one cache line. Pretend the cache is tiny and can hold only 4 lines, and throws out the oldest line when full.

**Row by row** (read `a[0][0]`, `a[0][1]`, ... `a[0][7]`, then row 1):

1. Read `a[0][0]`: miss. Line for row 0 is loaded.
2. Read `a[0][1]` to `a[0][7]`: 7 hits, they arrived in the same crate.
3. Move to row 1: one miss, then 7 hits. And so on.

Total: 64 reads, 8 misses, 56 hits. Miss rate 8/64 = 12.5%.

**Column by column** (read `a[0][0]`, `a[1][0]`, ... `a[7][0]`, then column 1):

| Step | Read | Lines in cache after | Result |
| --- | --- | --- | --- |
| 1 | `a[0][0]` | row0 | miss |
| 2 | `a[1][0]` | row0, row1 | miss |
| 3 | `a[2][0]` | row0..row2 | miss |
| 4 | `a[3][0]` | row0..row3 | miss |
| 5 | `a[4][0]` | row1..row4 (row0 evicted) | miss |
| ... | ... | ... | ... |
| 9 | `a[0][1]` | row0 needed again, but evicted at step 5 | miss |

Each column touches 8 different lines, but the cache holds only 4, so by the time you come back for the next column, the line you need has been thrown out. Total: 64 reads, 64 misses. Same arithmetic, same answer, eight times the trips to memory.

Real caches are far bigger than 4 lines, but real matrices are far bigger too (the topic's own example uses 4096 x 4096), so the same effect appears: the column loop uses 8 bytes out of every 64-byte line it pulls in.

### Why small miss rates matter so much

A handy formula is the **average memory access time**: hit time + miss rate x miss penalty. With a 1 ns L1, a 5% miss rate and a 100 ns trip to RAM: 1 + 0.05 x 100 = 6 ns. Five percent of misses made every access six times slower on average. That is why "mostly in cache" is not enough; you want "almost always in cache".

### When several cores share the kitchen

Each core has its own L1 and L2 shelves. If two cores hold copies of the same cache line and one writes to it, the other's copy is now wrong. The hardware fixes this with **cache coherence**: a protocol (the classic one is called **MESI**) that marks each line's state and sends "your copy is invalid" messages between cores. Those messages cost tens to hundreds of cycles (a **cycle** is one tick of the CPU clock, a fraction of a nanosecond).

This causes a nasty surprise called **false sharing**. Two threads each update their own counter, `counter_a` and `counter_b`. The counters have nothing to do with each other, but they sit side by side in the same 64-byte line. Coherence is tracked per line, not per variable, so every write by one core invalidates the other core's copy, and the line ping-pongs back and forth. Adding a second thread makes the program slower. The cure is **padding**: put enough empty bytes between the counters (or align each to 64 bytes) so each owns its own line.

### Two more costs you will hear about

- **NUMA** (non-uniform memory access): on big servers with several CPU sockets, each socket has its own RAM. Memory attached to your own socket is faster than memory attached to another, often by 1.3x to 2x in latency. Like having two warehouses, one near and one far.
- **Branch prediction**: the CPU guesses which way an `if` will go and starts work early. A wrong guess throws that work away and costs roughly 10 to 20 cycles. Predictable data (sorted, or always true) is fast; random data is slow.

### How to spot it

- Iterating a 2D array is slow in one direction and fast in the other: traversal order versus memory layout.
- Linked lists or scattered tree nodes are slow even though the big-O looks fine: pointer chasing defeats the prefetcher.
- A multithreaded counter gets slower as you add threads: suspect false sharing.
- Code runs fine on a laptop but slower on a two-socket server: suspect remote NUMA memory.
- An `if` inside a hot loop over random data is slow: suspect branch mispredictions.
- To measure rather than guess, Linux's `perf stat -e cache-misses,branch-misses ./app` counts these events in hardware.

## Core idea

### The memory hierarchy

Fast memory is small and expensive; big memory is slow and cheap. A computer therefore uses a **memory hierarchy**: each level holds a subset of the level below it.

| Level | Typical size (modern x86 or ARM server core) | Typical latency (order of magnitude) | Managed by |
| --- | --- | --- | --- |
| Registers | a few hundred bytes (16 to 32 general registers plus vector registers) | 0 to 1 cycle | Compiler |
| L1 cache (split instruction and data) | 32 to 64 KB per core | about 1 ns (3 to 5 cycles) | Hardware |
| L2 cache | 256 KB to 2 MB per core | about 3 to 5 ns (12 to 15 cycles) | Hardware |
| L3 cache (last-level cache, LLC) | 8 to 100+ MB shared by cores | about 10 to 40 ns | Hardware |
| Main memory (DRAM) | GBs to TBs | about 60 to 100 ns | OS and hardware |
| NVMe SSD | hundreds of GB to TBs | about 10 to 100 microseconds | OS (page cache) |
| Network or HDD | any | milliseconds | OS and apps |

These numbers are illustrative orders of magnitude, not benchmarks; exact values vary by CPU generation. The ratio is what matters: RAM is roughly 100 times slower than L1, and an SSD is roughly 1,000 times slower than RAM. The famous "latency numbers every programmer should know" list conveys the same shape.

### Cache lines

A cache does not fetch single bytes. It transfers fixed-size blocks called **cache lines**, 64 bytes on virtually all current x86-64 and most ARM cores (Apple silicon uses 128 bytes in some caches). Reading one byte at address `A` loads the whole aligned 64-byte block containing `A`. This is why sequential access is cheap: the next 63 bytes arrive for free.

### Locality

Caches work because programs exhibit **locality of reference**:

- **Temporal locality**: data used recently is likely to be used again soon (loop counters, hot objects).
- **Spatial locality**: data near recently used data is likely to be used soon (array traversal, struct fields).

Hardware also uses a **prefetcher** that detects sequential or strided access patterns and loads lines before you ask. Pointer chasing (linked lists, trees with scattered nodes) defeats it.

### Hits, misses and the three C's

A **cache hit** finds the line in the cache; a **cache miss** does not and must go to the next level. Misses are classified as:

- **Compulsory (cold)**: first touch of a line.
- **Capacity**: the working set is bigger than the cache.
- **Conflict**: too many lines map to the same set (see associativity).
- A fourth kind in multicore systems: **coherence misses**, caused by another core invalidating your copy.

The average memory access time is `hit_time + miss_rate * miss_penalty`. With a 1 ns L1, a 5% L1 miss rate and a 100 ns penalty, the average is about 6 ns, six times slower than a pure hit. Small changes in miss rate have large effects.

### Associativity and replacement

A cache is organised in **sets**. An address picks a set from some of its bits; the line may live in any **way** (slot) of that set.

- **Direct-mapped**: 1 way per set; fast, but conflict misses are common.
- **Fully associative**: any line anywhere; no conflicts, but expensive to search (used for small structures like TLBs).
- **N-way set-associative**: the practical compromise; L1 caches are typically 8-way, L2 and L3 often 8 to 16 way.

When a set is full, a **replacement policy** (approximations of LRU, or pseudo-LRU) picks a victim line.

A classic consequence: if you stride through a big array with a stride equal to a large power of two (say 4096 bytes), many accesses land in the same set and evict each other even though the cache is mostly empty. This is a conflict-miss pathology.

### Write policies

- **Write-through**: every write goes to the cache and the next level. Simple, more traffic.
- **Write-back**: a write only updates the cache and marks the line **dirty**; the line is written to memory when evicted. This is what CPU data caches normally use.
- **Write-allocate**: on a write miss, first load the line, then modify it (normal with write-back).

Special **non-temporal** (streaming) stores bypass the cache for data you will not read again soon, such as large `memcpy` outputs.

### Caches in a multicore CPU and coherence

Each core has private L1 and usually L2 caches; the L3 is typically shared. If core A and core B both cache the same line and A writes it, B's copy is stale. **Cache coherence** protocols keep copies consistent. The classic one is **MESI**; each line in each cache is in one of four states:

```mermaid
stateDiagram-v2
  [*] --> Invalid
  Invalid --> Exclusive: "read, no other copy"
  Invalid --> Shared: "read, others have it"
  Exclusive --> Modified: "local write"
  Shared --> Modified: "local write, invalidate others"
  Modified --> Shared: "other core reads"
  Exclusive --> Shared: "other core reads"
  Shared --> Invalid: "other core writes"
  Modified --> Invalid: "other core writes"
  Exclusive --> Invalid: "other core writes"
```

- **Modified**: only this cache has it, and it differs from memory.
- **Exclusive**: only this cache has it, and it matches memory.
- **Shared**: several caches may have it, read-only.
- **Invalid**: not usable.

Real CPUs use variants (MESIF on Intel, MOESI on AMD) and either snooping buses or directory-based schemes. The key cost: **a write to a line that other cores hold forces invalidation messages and a later cache-to-cache transfer**, which takes tens to hundreds of cycles.

### False sharing

**False sharing** happens when two threads write to different variables that happen to sit in the same cache line. The variables are logically independent, but the hardware tracks coherence per line, so the line ping-pongs between cores.

```mermaid
flowchart LR
  subgraph Line["One 64-byte cache line"]
    A["counter_a (thread 1)"]
    B["counter_b (thread 2)"]
  end
  C1["Core 1 L1"] -->|"write invalidates"| Line
  C2["Core 2 L1"] -->|"write invalidates"| Line
```

The fix is **padding or alignment** so each hot variable owns its own line: `alignas(64)` in C++, `@Contended` in Java, `_ [56]byte` padding in Go, `#[repr(align(64))]` in Rust. The opposite problem, **true sharing**, is when threads really do share data; fix it by redesigning (per-thread counters, sharding, batching) rather than padding.

### TLB: caching address translations

Virtual memory (see [[memory-management]]) needs a page-table lookup for each access. The **TLB** (translation lookaside buffer) caches recent virtual-to-physical translations; a TLB miss triggers a **page walk** of up to four or five levels of tables in memory. **Huge pages** (2 MB or 1 GB on x86-64) let one TLB entry cover far more memory, which helps databases and JVMs with big heaps.

### NUMA

On multi-socket servers (and on chiplet CPUs such as AMD EPYC), memory is attached to specific sockets or nodes. **NUMA** (non-uniform memory access) means that accessing memory on your own node (**local**) is faster than on another node (**remote**), often by 1.3x to 2x latency, plus lower bandwidth over the interconnect.

```mermaid
flowchart LR
  subgraph N0["NUMA node 0"]
    CPU0["CPU socket 0"] --- M0["Local RAM 0"]
  end
  subgraph N1["NUMA node 1"]
    CPU1["CPU socket 1"] --- M1["Local RAM 1"]
  end
  CPU0 <-->|"interconnect: slower remote access"| CPU1
```

Linux's default policy is **first touch**: a page is allocated on the node of the CPU that first writes it. Tools: `numactl --cpunodebind=0 --membind=0 ./app`, `numastat`, `lscpu`, and `set_mempolicy`/`mbind` in code. Automatic NUMA balancing in the kernel migrates pages and threads, at some overhead. Cloud VMs often hide the topology, but large instances expose multiple nodes.

### Branch prediction and the pipeline (basics)

Modern CPUs are **pipelined** and **out-of-order**: they start executing instructions many steps ahead. A conditional branch (`if`, loop condition) creates uncertainty, so the CPU uses a **branch predictor** to guess the outcome and **speculatively** execute along the guess. A **misprediction** flushes the pipeline, costing roughly 10 to 20 cycles. Predictors do well on patterns (loops, always-true checks) and poorly on random data.

The well-known demonstration: summing elements greater than a threshold in a **sorted** array is much faster than in the same array **unsorted**, because the branch becomes predictable. Branchless code (`cmov`, arithmetic masks) or sorted/batched data helps. Speculation also caused the 2018 **Spectre** and **Meltdown** vulnerabilities, where speculative execution leaves traces in the cache that attackers can measure.

### Memory ordering (a short note)

CPUs and compilers reorder memory operations for speed. x86 has a relatively strong model (**TSO**); ARM and POWER are weaker. Correct lock-free code needs **memory barriers** or language-level atomics with ordering (`std::atomic`, Java `volatile`, Go `sync/atomic`). See [[synchronization]].

## Example

### 1. Row-major versus column-major traversal (Python with NumPy to see the effect)

```python
import numpy as np, time

N = 4096
a = np.ones((N, N), dtype=np.float64)   # C order: rows are contiguous in memory

t = time.perf_counter()
s = 0.0
for i in range(N):
    s += a[i, :].sum()          # reads a contiguous row: spatial locality
row = time.perf_counter() - t

t = time.perf_counter()
s = 0.0
for j in range(N):
    s += a[:, j].sum()          # strided read: one element per cache line
col = time.perf_counter() - t

print(f"row-wise {row:.3f}s  column-wise {col:.3f}s  ratio {col/row:.1f}x")
# Illustrative output (varies by machine): row-wise 0.02s  column-wise 0.09s  ratio 4.5x
```

The column loop touches 8 bytes out of every 64-byte line before moving on, so it moves about 8 times more data from memory for the same arithmetic. In C the same effect is far clearer, with no interpreter overhead.

### 2. Demonstrating false sharing in Go

```go
package main

import (
	"fmt"
	"sync"
	"time"
)

type Unpadded struct{ a, b int64 }                 // a and b share one cache line
type Padded struct {
	a int64
	_ [56]byte // pad so b lands on a different 64-byte line
	b int64
}

func run(inc1, inc2 func()) time.Duration {
	var wg sync.WaitGroup
	start := time.Now()
	wg.Add(2)
	go func() { defer wg.Done(); for i := 0; i < 100_000_000; i++ { inc1() } }()
	go func() { defer wg.Done(); for i := 0; i < 100_000_000; i++ { inc2() } }()
	wg.Wait()
	return time.Since(start)
}

func main() {
	var u Unpadded
	var p Padded
	fmt.Println("unpadded:", run(func() { u.a++ }, func() { u.b++ }))
	fmt.Println("padded:  ", run(func() { p.a++ }, func() { p.b++ }))
}
// Illustrative result on a multicore machine: unpadded is commonly 2x to 5x slower than padded.
```

(The two goroutines write different fields, so there is no data race, only a hardware slowdown.)

### 3. Inspecting the hierarchy on Linux

```bash
$ lscpu | grep -E "L1d|L2|L3|NUMA node"
L1d cache:   32 KiB (per core)
L2 cache:    1 MiB (per core)
L3 cache:    32 MiB (shared)
NUMA node(s): 2

$ getconf LEVEL1_DCACHE_LINESIZE
64

$ numactl --hardware        # show nodes, CPUs and free memory per node
$ perf stat -e cache-references,cache-misses,branch-misses ./app   # hardware counters
```

Sizes shown here are an example output; yours will differ.

## Comparison: ways to fix a cache-related slowdown

| Symptom | Likely cause | Typical fix |
| --- | --- | --- |
| Loop over a 2D array is slow | Wrong traversal order | Iterate in memory order; tile or block the loops |
| Linked list or tree traversal is slow | Pointer chasing, no prefetch | Use arrays or contiguous containers; pools; B-tree style wide nodes |
| Adding threads makes it slower | False sharing or contended lock | Pad per-thread data; per-thread counters merged later |
| Slow only on multi-socket machine | Remote NUMA access | Bind threads and memory (`numactl`), allocate per node |
| Many TLB misses with a huge heap | 4 KB pages | Transparent or explicit huge pages |
| `if` on random data is slow | Branch mispredictions | Branchless code, sort or partition data first |
| Stride of a power of two is slow | Conflict misses | Pad row length, change stride |

## Pitfalls

- Treating Big-O as the whole story. A linear scan over a contiguous array often beats a "better" O(log n) pointer-based structure for small n because of cache behaviour.
- Assuming a heap object is contiguous with its neighbours: allocators and garbage collectors scatter objects; arrays of structs usually beat arrays of pointers.
- Fixing false sharing by guessing. Confirm with `perf c2c` (cache-to-cache) or hardware counters before padding everything.
- Over-padding: aligning every variable to 64 bytes wastes memory and increases cache footprint, so apply it only to hot, per-thread-written data.
- Microbenchmarks that fit entirely in L1 or L2 hide memory effects, while benchmarks on a laptop with turbo boost vary run to run.
- Forgetting NUMA in containers and VMs: pods without CPU and memory pinning can straddle nodes (Kubernetes topology manager exists for this).
- Believing volatile or atomics are free: an atomic write to a shared line still triggers coherence traffic.

> **Note:** "Cache" appears at many layers (CPU caches, the OS page cache in [[file-systems]], application caches such as Redis). The same ideas (locality, hit ratio, eviction, invalidation) apply, but the hardware caches are managed automatically; you influence them only through data layout and access patterns.

## Revision questions

<details>
<summary>What is a cache line and why does it matter for performance?</summary>

A cache line is the unit of transfer between memory and cache, normally 64 bytes. Accessing one byte brings in the whole line, so sequential access reuses it (spatial locality) while scattered access wastes most of each line. It also is the unit of coherence, which is why false sharing occurs.

</details>

<details>
<summary>What is false sharing and how do you detect and fix it?</summary>

Two threads write different variables that share a cache line, so the line bounces between cores via coherence invalidations even though no data is logically shared. Symptoms are poor multi-thread scaling; detect with `perf c2c` or cache-miss counters. Fix by padding or aligning hot per-thread fields to separate lines, or by using per-thread data merged later.

</details>

<details>
<summary>Why is iterating a 2D array row by row faster than column by column in C?</summary>

C stores arrays in row-major order, so a row is contiguous. Row iteration uses every byte of each fetched cache line and benefits from the prefetcher; column iteration touches one element per line (or per page for big rows), causing many more misses and TLB misses.

</details>

<details>
<summary>What is NUMA and how does it affect a database or JVM server?</summary>

Non-uniform memory access means each CPU node has local RAM that is faster than remote RAM. A process whose threads run on one node but whose memory was allocated on another pays extra latency and uses interconnect bandwidth. Mitigations: pin threads and memory (`numactl`), allocate per node, use interleaving for shared structures, or run one instance per node.

</details>

<details>
<summary>Why is processing a sorted array faster than an unsorted one when there is a conditional in the loop?</summary>

The branch predictor can guess a sorted array's outcomes almost perfectly (a run of false then a run of true). Random data makes the branch unpredictable, so frequent mispredictions flush the pipeline at about 10 to 20 cycles each.

</details>

<details>
<summary>What does MESI do, and why is a write to a shared line expensive?</summary>

MESI is a coherence protocol where each cached line is Modified, Exclusive, Shared or Invalid. To write a Shared line, a core must first invalidate other cores' copies and gain ownership, and the next reader must fetch the modified line from that core's cache. These cross-core messages cost tens to hundreds of cycles.

</details>

## Related

- [[memory-management]] for virtual memory, page tables and the TLB
- [[memory-allocation]] for how heap layout affects locality
- [[synchronization]] for locks, atomics and memory ordering
- [[threads]] for the threads whose data you need to keep on separate lines
- [[cpu-scheduling]] for CPU affinity and why migrating threads loses warm caches
- [[file-systems]] for the OS page cache, a software cache of disk data
- [[software-engineering/computer-architecture-basics]] for the CPU basics this builds on
- [[backend/caching]] for application-level caching with the same principles
