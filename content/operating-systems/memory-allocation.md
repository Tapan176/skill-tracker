---
title: "Heap, stack and memory allocation"
summary: "Where program data lives: stack vs heap, how malloc works (brk, mmap, free lists, arenas, size classes, buddy and slab allocators), fragmentation, copy-on-write, and an overview of garbage collection strategies."
parent: memory-management
order: 20
level: advanced
tags: [os, memory, allocator, gc]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man3/malloc.3.html
  - https://man7.org/linux/man-pages/man2/mmap.2.html
  - https://man7.org/linux/man-pages/man2/brk.2.html
  - https://sourceware.org/glibc/wiki/MallocInternals
  - https://www.kernel.org/doc/html/latest/mm/slab.html
  - https://jemalloc.net/
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-freespace.pdf
---

## TL;DR

Each thread has a **stack** (automatic, LIFO, tiny cost, fixed limit) and the process shares a **heap** (dynamic lifetime, managed by an allocator such as glibc `malloc`, jemalloc, tcmalloc or mimalloc). The allocator asks the kernel for big regions with `brk` or `mmap` and carves them into blocks using free lists, size classes and per-thread caches. **Fragmentation**, **copy-on-write** and **garbage collection** are the three ideas that explain most memory behaviour you see in `top`.

## Explained simply

### The problem, before any jargon

Every variable your program creates has to live somewhere in memory, and that memory has to be handed back when it is no longer needed. Some data has an obvious lifetime: a loop counter inside a function is needed only while that function runs. Other data does not: a web server loads a user's shopping cart, and nobody knows in advance how big it will be or how long it must stay around.

So programs use two very different kinds of memory. One is fast and automatic but small and strictly ordered. The other is flexible but needs a manager to keep track of which pieces are in use. Most mysterious memory behaviour (a crash from deep recursion, a server whose memory use never goes down, a forked process that suddenly doubles its memory) comes from how those two areas, and the manager, work.

### The picture to keep in your head

Think of a cafeteria.

- The **stack** is the pile of trays at your table. When you start a task (call a function), you put a tray on top holding everything that task needs: its local variables, its arguments and where to return to. That tray is a **stack frame**. When the task finishes, you remove the top tray. You can only add or remove at the top, which is called **LIFO** (last in, first out). It is extremely fast, there is no bookkeeping, but the pile has a height limit, commonly 8 MiB for a program's main thread on Linux. Pile too high (very deep recursion, a huge local array) and it topples: a **stack overflow**. Each thread has its own pile.
- The **heap** is a big shared storage room with a manager at the desk. You ask for a shelf space of some size; the manager finds a free spot and gives you its location (a **pointer**). You must tell the manager when you are done (`free` in C), or a cleaner (the **garbage collector**) walks around and reclaims spaces nobody points to any more. The manager is the **allocator**; `malloc` is the C library's version.
- The manager does not own the building. When the room runs out, they ask the landlord, the **kernel**, for more, and the kernel only hands out whole **pages** (usually 4 KiB). Small requests are served from a heap area the allocator extends with the `brk` system call; big ones (128 KiB and up by default in glibc) get their own fresh region via `mmap`.
- To find free spots fast, the manager keeps lists of empty spaces sorted by size, called **free lists** or **bins**.

### Step by step: how holes appear

The Example section simulates a tiny 100-byte heap with a first-fit allocator: for each request it takes the first free gap (a **hole**) big enough, and splits off what is left. Trace it:

| Step | Action | Blocks in use | Free holes |
| --- | --- | --- | --- |
| 0 | start | none | [0, 100) |
| 1 | a = alloc(30) | a at 0..30 | [30, 100) |
| 2 | b = alloc(30) | a, b at 30..60 | [60, 100) |
| 3 | c = alloc(30) | a, b, c at 60..90 | [90, 100) |
| 4 | free(a) | b, c | [0, 30), [90, 100) |
| 5 | free(c) | b | [0, 30), [60, 100) |
| 6 | alloc(50) | b | fails: "no hole big enough" |

In step 5, the freed block c (60..90) touched the hole at 90..100, so the allocator merged them into one 40-byte hole. That merging is called **coalescing**. Even so, at step 6 there are 70 bytes free in total (30 + 40), yet no single hole holds 50, because the live block b sits in the middle. That is **external fragmentation**: plenty of free memory, all in pieces that are too small.

The other kind, **internal fragmentation**, is waste inside a block you were given. Allocators round sizes up and add a small header to each block, so in glibc `malloc(1)` actually uses 24 to 32 bytes.

### Why freeing does not always shrink memory

This explains a common puzzle. A long-running server frees most of its objects, yet tools like `top` still show the same memory use (the **RSS**, resident set size, the RAM the process actually occupies). The allocator keeps freed blocks for reuse instead of giving them back, and memory in the middle of the heap cannot be returned while a live block sits above it, just like hole [0, 30) above. Multi-threaded programs make it worse: glibc gives threads separate **arenas** (separate storage rooms) to avoid waiting on one lock, and each one fragments on its own. Switching to an allocator like jemalloc or tcmalloc, or limiting arenas with `MALLOC_ARENA_MAX`, often helps.

### Copy-on-write: sharing until someone writes

When a Unix process calls `fork()`, the child gets a copy of the parent's entire memory, instantly. The trick is **copy-on-write (COW)**: parent and child initially share every physical page, marked read-only. The moment either one writes to a page, the kernel makes a private copy of just that page for the writer. If the child immediately runs another program with `exec`, almost nothing is ever copied. But if the parent keeps writing heavily while the child is alive (Redis saving a snapshot in a forked child is the classic case), many pages get copied and memory use can approach double.

### Who cleans up the heap

There are three broad approaches:

- **Manual**: you call `free` yourself (C). Fast, but forgetting causes a **leak**, and freeing too early causes a **use-after-free** bug.
- **Ownership rules**: the compiler inserts the cleanup for you when a value's owner goes out of scope (Rust, and C++ with RAII and smart pointers).
- **Garbage collection (GC)**: the runtime periodically finds objects no longer reachable from your variables and frees them (Java, Go, Python, JavaScript). Simple strategies count references to each object; others trace everything reachable from the stacks and globals and sweep the rest. Most modern collectors are tuned around the fact that most objects die young.

Languages also decide which data goes where. Python and JavaScript put almost all objects on the heap. Go and Java use **escape analysis**: if the compiler can prove a value never outlives its function, it stays on the cheap stack.

### When you will meet this

- `RecursionError`, "stack overflow" or a segfault in deeply recursive code: the stack limit.
- A server's memory climbing over days with no obvious leak: fragmentation, arenas or an unbounded cache.
- Memory use spiking during a background save or snapshot in a forked process: copy-on-write.
- "Use-after-free" or "double free detected" crashes in C or C++: manual heap management gone wrong; run AddressSanitizer or Valgrind.
- Tuning garbage collector settings (`GOGC`, JVM collector choice) because of pause times or memory use.
- Interview questions comparing stack and heap, or asking why `fork` is cheap.

## Core idea

### Stack versus heap

| | Stack | Heap |
| --- | --- | --- |
| Holds | Function frames: locals, arguments, return address, saved registers | Objects whose lifetime or size is not known at compile time |
| Allocation | Move the stack pointer (one instruction) | Allocator search, possibly a system call |
| Freed | Automatically when the function returns | Manually (`free`, `delete`), by RAII/ownership (Rust, C++), or by a garbage collector |
| Size | Small and fixed per thread (commonly 8 MiB main thread on Linux `ulimit -s`; 1 MiB default on Windows; Go goroutine stacks start at a few KiB and grow; Java `-Xss`, default about 1 MiB on 64-bit Linux) | Limited by virtual address space and RAM+swap |
| Shared across threads | No, one per thread | Yes, so needs synchronization |
| Failure mode | **Stack overflow** (deep recursion, huge local arrays) | Out of memory, fragmentation, leaks, use-after-free |
| Locality | Excellent (hot, contiguous, in cache) | Depends on allocator and usage |

A function call pushes a **stack frame**; return pops it. A **buffer overflow** on the stack can overwrite the saved return address, the classic exploit that mitigations such as stack canaries, NX stacks and ASLR target. Stacks grow downward on x86 and ARM; a guard page below the stack turns overflow into a clean `SIGSEGV`.

Languages blur the line: Go and Java use **escape analysis** to put objects on the stack when they provably do not outlive the function ([[golang/escape-analysis-gc]]); Rust and C++ allocate on the stack by default and use `Box` or `unique_ptr` for the heap; Python, JavaScript and Java allocate nearly all objects on the heap.

### How the kernel hands out memory

A process cannot ask for "10 bytes". The kernel gives memory in pages through two system calls:

- **`brk` / `sbrk`**: move the end of the **data segment** (the program break). The classic heap grows contiguously upward. Cheap, but can only shrink from the top: a live block at the top pins everything below it.
- **`mmap` (anonymous)**: map a new region of zero-filled pages anywhere in the address space. Can be returned independently with `munmap`. Also used to map files (shared libraries, data files, shared memory) with `MAP_SHARED` or `MAP_PRIVATE`.

Pages are not backed by physical frames until first touched (lazy allocation, see [[page-replacement]]). So `malloc(1 GiB)` followed by touching nothing uses almost no RAM; RSS grows as you write.

```mermaid
flowchart TD
  A["malloc(n)"] --> B{"n large? glibc default 128 KiB mmap threshold, dynamic"}
  B -->|"yes"| M["mmap a fresh region"]
  B -->|"no"| C{"Thread cache or bin has a fitting free chunk?"}
  C -->|"yes"| R["Return chunk"]
  C -->|"no"| D{"Top of arena big enough?"}
  D -->|"yes"| S["Split top chunk"]
  D -->|"no"| E["Grow arena with brk or mmap"]
  S --> R
  E --> S
  M --> R
```

### Inside malloc

The allocator tracks **chunks** (blocks) with a small header (size, status bits) before each, and maintains data structures to find a free chunk quickly. Core design choices:

#### Free-space management

- **Implicit free list**: walk the heap block by block using headers; simple, O(blocks).
- **Explicit free list**: linked list of free blocks only, often doubly linked (pointers stored inside the free chunk itself).
- **Segregated free lists / bins**: one list per size class (glibc **fastbins**, **smallbins**, **largebins**, **unsorted bin**, and per-thread **tcache** since glibc 2.26). A request goes straight to the right bin: O(1) for common sizes.
- **Placement policy**: first fit, next fit, best fit.
- **Splitting and coalescing**: split a big free block to satisfy a small request; merge adjacent free blocks on `free` using **boundary tags** (size repeated at the end of block) to fight external fragmentation.

#### Fragmentation in the heap

- **Internal**: alignment (16-byte on x86-64 glibc) and size-class rounding waste bytes; `malloc(1)` actually consumes 24-32 bytes including header.
- **External**: freed holes interleaved with live blocks; total free is large but no hole fits a big request. Long-running servers with mixed lifetimes show RSS that never shrinks even though the program "freed" memory: free chunks in the middle of the heap cannot be returned to the OS (`malloc_trim` can release whole free pages).

#### Concurrency in allocators

A single global lock makes `malloc` a bottleneck. Remedies: **per-thread arenas** (glibc creates up to 8 x cores arenas; `MALLOC_ARENA_MAX` tunes it), **per-thread caches** (tcache, tcmalloc thread caches, jemalloc tcache), and size classes shared via central lists. Tradeoff: more arenas means more fragmentation and RSS. jemalloc and tcmalloc are commonly used to reduce fragmentation and contention (Firefox, Redis ships jemalloc by default; Rust formerly bundled jemalloc; mimalloc is another modern choice). Swap allocators without recompiling using `LD_PRELOAD`.

#### Kernel allocators

- **Buddy allocator** (physical pages): memory is managed as blocks of 2^k pages; split a block into two "buddies" on demand, merge buddies on free. Fast and limits external fragmentation; wastes up to 50% internally for odd sizes. Linux uses it for page frames (`/proc/buddyinfo`).
- **Slab / SLUB allocator**: for frequently allocated kernel objects of fixed size (inodes, task structs, sockets); caches of pre-initialised objects avoid fragmentation and init cost (`/proc/slabinfo`, `slabtop`).
- `kmalloc` (physically contiguous, small), `vmalloc` (virtually contiguous, large).

### Allocator types at a glance

| Allocator | Idea | Strengths | Weaknesses | Where |
| --- | --- | --- | --- | --- |
| Bump / arena (region) | Increment a pointer, free everything at once | Fastest, no per-object free, great locality | Cannot free individually | Compilers, per-request memory, game frames |
| Free-list (first/best fit) | Search list of holes, split and coalesce | General purpose | Fragmentation, O(n) scans | Teaching, embedded |
| Segregated size classes (dlmalloc, jemalloc, tcmalloc) | Per-size bins and thread caches | Fast, low fragmentation | Internal waste, tuning | glibc, FreeBSD, browsers, Redis |
| Buddy | Power-of-two splitting/merging | Fast coalescing | Internal fragmentation | Kernel page allocator |
| Slab | Cache of same-size objects | No fragmentation for fixed objects | Only fixed sizes | Kernel objects |
| Pool / object pool | Preallocated array of fixed objects | Deterministic, no fragmentation | Fixed capacity | Real-time, networking, DB buffer pools |
| Garbage-collected heap | Runtime reclaims unreachable objects (often bump-allocates in a nursery) | No manual free, no dangling pointers | Pauses, memory overhead | Java, Go, C#, JS, Python |

### Sharing and copy-on-write

**Copy-on-write (COW)**: share a physical page between two mappings, mark it read-only in both page tables, and copy it only when someone writes (a protection fault whose handler allocates a new frame and copies). Uses:

- **`fork()`**: the child gets a copy of the parent's address space instantly, since every page is shared COW; `exec` right afterwards then discards it (why `fork`+`exec` is cheap, and why `vfork`/`posix_spawn` exist). A fork of a big process still copies page tables, and a write-heavy child (a Redis background save while the parent keeps writing) can double memory use.
- Shared libraries mapped `MAP_PRIVATE`; zero page for untouched anonymous memory; same-page merging (KSM) for VMs; filesystem snapshots and reflinks (see [[file-systems]]); language-level COW strings and persistent data structures.

### Garbage collection overview

When freeing is automatic, the runtime must find unreachable objects. The main families:

| Strategy | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Reference counting** | Each object tracks the number of references; free at zero | Immediate, predictable reclamation | Cannot reclaim cycles, count updates cost (atomic in threads) |
| **Mark and sweep** | Trace from **roots** (stacks, globals, registers), mark reachable, sweep unmarked | Handles cycles | Pauses, fragmentation |
| **Mark and compact** | Mark, then slide live objects together | No fragmentation, bump allocation | Moves objects, more work |
| **Copying (semi-space)** | Copy live objects from from-space to to-space, swap | Fast allocation, compacts automatically, cost proportional to live data | Uses 2x memory |
| **Generational** | Young objects collected often (most die young: the **weak generational hypothesis**), survivors promoted to old generation | Short pauses for most collections | Needs **write barriers** and remembered sets |
| **Concurrent / incremental** | Collector runs alongside the program using barriers and tri-colour marking | Low pauses | Throughput cost, complexity |

Real runtimes: CPython uses reference counting plus a cyclic collector (and, since 3.13, an optional no-GIL build; since 3.14 an incremental cyclic GC was added); Go uses a concurrent tri-colour mark-sweep collector, non-generational and non-moving, tuned with `GOGC` and `GOMEMLIMIT`; the JVM offers G1 (default since JDK 9), ZGC and Shenandoah (low-pause, concurrent) and generational ZGC (JDK 21+); V8 uses a generational collector (Scavenger plus Mark-Compact with concurrent marking). Verify defaults for your specific runtime version.

Manual and ownership alternatives: **RAII** in C++, **ownership and borrowing** in Rust (compile-time, no GC), **arena allocation**, **smart pointers** (`shared_ptr` = reference counting).

### Memory bugs

| Bug | Description | Tool |
| --- | --- | --- |
| Memory leak | Allocated, never freed (or reachable but unused in GC languages) | Valgrind `--leak-check=full`, ASan LeakSanitizer, heap profilers |
| Use-after-free | Dereferencing freed memory | AddressSanitizer, Valgrind |
| Double free | `free` twice, corrupts allocator metadata | glibc aborts with "free(): double free detected" |
| Buffer overflow | Writing past an allocation (heap or stack) | ASan, stack canaries, bounds-checked languages |
| Uninitialized read | Using memory before writing | MemorySanitizer, Valgrind |
| Fragmentation bloat | RSS much higher than live data | `malloc_stats`, jemalloc stats, switch allocator |

## Example

### 1. Observe the stack, heap and mmap in C

```c
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>

int global = 1;                                   // data segment

int main(void) {
    int local = 2;                                // stack
    int *small = malloc(64);                      // heap via brk (small request)
    void *big = malloc(10 * 1024 * 1024);         // above mmap threshold: its own mmap region
    void *anon = mmap(NULL, 1 << 20, PROT_READ | PROT_WRITE,
                      MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);   // explicit anonymous mapping
    printf("global %p\nstack  %p\nheap   %p\nbig    %p\nmmap   %p\n",
           (void*)&global, (void*)&local, (void*)small, big, anon);
    free(small); free(big); munmap(anon, 1 << 20);
    return 0;
}
```

Typical output on 64-bit Linux (illustrative, differs per run due to ASLR): `global 0x55d1...`, `stack 0x7ffd...` (highest addresses), `heap 0x55d1...` just above the program image, `big` and `mmap` near `0x7f...` (the mmap region). Run it under `strace -e trace=brk,mmap,munmap ./a.out` to see the system calls.

### 2. A minimal bump (arena) allocator and a free-list sketch (Python simulation)

```python
class Arena:
    """Bump allocator: O(1) alloc, free everything at once."""
    def __init__(self, size):
        self.buf = bytearray(size); self.top = 0
    def alloc(self, n, align=8):
        start = (self.top + align - 1) & ~(align - 1)    # round up to alignment
        if start + n > len(self.buf): raise MemoryError
        self.top = start + n
        return start                                      # "pointer" = offset
    def reset(self): self.top = 0                         # free all at once

class FreeList:
    """First-fit with splitting and coalescing: shows how fragmentation arises."""
    def __init__(self, size): self.free = [(0, size)]      # (start, length), sorted
    def alloc(self, n):
        for i, (s, l) in enumerate(self.free):
            if l >= n:
                self.free[i:i+1] = [(s + n, l - n)] if l > n else []
                return s
        raise MemoryError("no hole big enough")
    def free_block(self, s, n):
        self.free.append((s, n)); self.free.sort()
        merged = []
        for st, ln in self.free:                           # coalesce adjacent holes
            if merged and merged[-1][0] + merged[-1][1] == st:
                merged[-1] = (merged[-1][0], merged[-1][1] + ln)
            else: merged.append((st, ln))
        self.free = merged

fl = FreeList(100)
a, b, c = fl.alloc(30), fl.alloc(30), fl.alloc(30)       # a=0, b=30, c=60
fl.free_block(a, 30); fl.free_block(c, 30)               # holes [0,30) and [60,100)
try: fl.alloc(50)                                        # 70 bytes free, but no hole >= 50
except MemoryError as e: print(e)                        # external fragmentation
```

### 3. Copy-on-write fork visible in Python

```python
import os, mmap
m = mmap.mmap(-1, 4096)                    # anonymous shared page
m.write(b"parent")
data = bytearray(b"parent")                # ordinary private memory (COW after fork)
pid = os.fork()
if pid == 0:                               # child
    data[:] = b"child!"                    # write triggers a page copy; parent keeps its copy
    m.seek(0); m.write(b"CHILD!")          # shared mapping: parent sees this change
    os._exit(0)
os.waitpid(pid, 0)
print(data.decode(), m[:6].decode())       # parent CHILD!
```

## Pitfalls

- **Stack overflow from deep recursion or big locals** (`char buf[10<<20]` in C). Use iteration, heap allocation or raise limits knowingly (`ulimit -s`, thread attributes).
- **Returning a pointer to a local variable**: the stack frame is gone; the pointer dangles. Modern compilers warn; Rust forbids it.
- **Equating `free` with returning memory to the OS.** Allocators keep freed memory for reuse; RSS may stay high. Check with allocator stats, `malloc_trim(0)`, or a different allocator.
- **Per-thread arenas inflating RSS** in multithreaded servers (a common reason for "glibc memory leak" reports): try `MALLOC_ARENA_MAX=2` or jemalloc/tcmalloc, measure before and after.
- **Assuming `malloc` returns zeroed memory** (it does not; `calloc` does, and fresh `mmap` pages are zero).
- **Leaks in garbage-collected languages**: unbounded caches, listeners never removed, global maps. GC frees unreachable objects only.
- **Fork in large or multi-threaded processes**: only the calling thread is copied, locks held by other threads stay locked in the child (async-signal-safe functions only until `exec`).
- **Misleading metrics**: VSZ, RSS, PSS and "working set" mean different things; containers count page cache against the cgroup limit.

> **Note:** Memory safety bugs (use-after-free, overflows) are a leading source of security vulnerabilities in C/C++ code. This is a major reason for the industry shift toward memory-safe languages such as Rust and Go for new systems code, plus sanitizers (ASan, UBSan, MSan) in CI for existing code.

## Revision questions

<details>
<summary>Compare stack and heap allocation. Why is stack allocation faster?</summary>

Stack allocation just adjusts the stack pointer and memory is reclaimed automatically in LIFO order on return; the region is hot in cache and per-thread so needs no locking. The heap requires the allocator to find a suitable free block, may take locks or make system calls, has variable lifetimes and fragments. The trade-off is the stack's fixed small size and scoped lifetime.

</details>

<details>
<summary>How does malloc get memory from the operating system?</summary>

Through `brk`/`sbrk` to extend the heap for small requests and `mmap` of anonymous pages for large ones (glibc's mmap threshold starts at 128 KiB and adapts). The allocator then splits that memory into chunks, tracks free ones in bins and thread caches, coalesces neighbours on free, and only occasionally returns memory with `munmap` or by trimming the top of the heap.

</details>

<details>
<summary>What is copy-on-write and how does fork use it?</summary>

Pages are shared read-only between parent and child. A write causes a protection fault; the kernel allocates a new frame, copies the page, and maps it writable for the writer only. fork therefore avoids copying the whole address space and `fork` plus `exec` is cheap, though page tables are still copied and write-heavy children can duplicate lots of memory.

</details>

<details>
<summary>Explain internal vs external fragmentation in an allocator and how to reduce each.</summary>

Internal: wasted bytes inside allocated blocks from alignment and size-class rounding; reduce with finer size classes or exact-fit pools. External: free memory split into small non-adjacent holes; reduce with coalescing, best-fit or segregated bins, arenas with matching lifetimes, compaction in a moving GC, or paging.

</details>

<details>
<summary>What are the main garbage collection strategies and their trade-offs?</summary>

Reference counting (immediate but cycles and update overhead), mark and sweep (handles cycles, pauses, fragmentation), mark-compact and copying (compact, allow bump allocation, cost memory or movement), generational (exploits that most objects die young, needs write barriers), and concurrent/incremental collectors that reduce pause times at the cost of throughput and complexity.

</details>

<details>
<summary>Why might a long-running process's RSS keep growing even though it has no leaks?</summary>

Allocator fragmentation and retained free memory (freed chunks in the middle of the heap cannot be returned), per-thread arenas, caches, or unbounded growth of live data structures. Diagnose with allocator statistics, heap profilers and `/proc/<pid>/smaps`, and compare live bytes to RSS.

</details>

## Related

- [[memory-management]] for the virtual memory machinery under the allocator
- [[page-replacement]] for lazy allocation, swap and the OOM killer
- [[processes]] for fork, exec and address space layout
- [[threads]] for per-thread stacks and thread-local storage
- [[cpu-caches-memory-hierarchy]] for locality, false sharing and allocator cache effects
- [[golang/escape-analysis-gc]] for Go's stack versus heap decisions and its collector
- [[golang/pointers-memory]] for pointers and memory in Go
- [[redis/redis-memory-eviction]] for how Redis manages memory with jemalloc
