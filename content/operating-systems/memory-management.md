---
title: "Memory management and virtual memory"
summary: "How the OS gives every process its own address space: virtual vs physical addresses, paging, multi-level page tables, the TLB, segmentation, huge pages, protection bits and fragmentation, with worked address translations."
parent: null
order: 40
level: intermediate
tags: [os, memory, paging, virtual-memory]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-paging.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-tlbs.pdf
  - https://pages.cs.wisc.edu/~remzi/OSTEP/vm-smalltables.pdf
  - https://www.kernel.org/doc/html/latest/mm/index.html
  - https://www.kernel.org/doc/html/latest/admin-guide/mm/hugetlbpage.html
  - https://man7.org/linux/man-pages/man5/proc_pid_smaps.5.html
---

## TL;DR

**Virtual memory** gives each process the illusion of a large private contiguous address space. The CPU's **MMU** translates every **virtual address** into a **physical address** using **page tables** maintained by the OS, with a **TLB** caching recent translations. Memory is split into fixed-size **pages** (4 KiB typically), which eliminates external fragmentation, enables isolation, sharing, lazy loading and swapping, and costs a few levels of table lookups that the TLB hides.

## Explained simply

### The problem, before any jargon

Your laptop runs a browser, an editor, a music player and dozens of background programs at the same time, and they all share one set of RAM chips. Three things have to be true for that to work:

1. **No program may read or scribble over another program's memory.** A bug in the music player must not corrupt your unsaved document.
2. **Every program should be written as if it has memory all to itself.** The compiler cannot know where in RAM the program will end up next Tuesday.
3. **Programs should be able to ask for more memory than is physically free right now**, as long as they do not all touch it at once.

Virtual memory is the trick that gives you all three. Each program gets its own **pretend** set of addresses (its **virtual address space**). The hardware quietly translates every pretend address into a real RAM address on every single memory access, using a lookup table the operating system keeps for that program.

### The picture to keep in your head

Think of an office building where every tenant company believes it owns floors 1 to 100. A company's staff only ever say "take me to *our* floor 7". The **receptionist** (the CPU's **MMU**, memory management unit) looks up that company's page in a **directory** (the **page table**, written by the OS) and sends them to the real floor, say floor 53. Company A's floor 7 and company B's floor 7 are different real floors, so they can never wander into each other's offices. That is isolation and relocation in one move.

A few more parts of the analogy map directly onto the real terms:

- The building is divided into identical floors. In memory these equal-sized chunks are **pages** on the virtual side and **frames** on the physical side, usually 4 KiB each. Because every chunk is the same size, any free frame fits any page, so memory never ends up as awkward unusable gaps between allocations.
- Looking things up in the directory is slow, so the receptionist keeps **sticky notes** of the last few lookups. That cache is the **TLB** (translation lookaside buffer). Almost every access hits a sticky note, which is why virtual memory is fast in practice.
- If someone asks for a floor the directory has no entry for, the receptionist calls the building manager (the OS). That call is a **page fault**. The manager either prepares the floor now (first touch of freshly allocated memory), fetches its contents from the archive (a page that was swapped out to disk), or throws the visitor out because the floor was never theirs (a **segmentation fault**).
- Two companies can be given the same real lobby if neither is allowed to repaint it. That is how shared libraries are loaded once in RAM but appear in every process.

### Step by step: translating one address

Say pages are 4 KiB, which is 4096 = 2^12 bytes. So the lowest 12 bits of an address say *where inside the page* you are (the **offset**) and the remaining high bits say *which page* (the **virtual page number**, VPN).

1. The program reads address `0x00403A7C`.
2. Split it: the last three hex digits `A7C` are the offset (12 bits = 3 hex digits). The rest, `0x00403`, is the page number.
3. The MMU checks the TLB for page `0x00403`. Suppose it is a miss.
4. It walks the page table and finds that page `0x00403` lives in physical frame `0x1B2`, and the entry is marked present and readable.
5. It glues the frame number to the unchanged offset: `0x1B2` followed by `A7C` gives physical address `0x001B2A7C`.
6. It stores "page 0x00403 is frame 0x1B2" in the TLB, so the next access to that page skips step 4.

The offset never changes during translation; only the page part is swapped for a frame. That is the whole mechanism.

### Why the table has several levels

A flat table with one entry for every possible page would be huge: a 64-bit program could name trillions of pages, and almost all of them are unused. So the table is a **tree**. The top level covers enormous regions and points to smaller tables only for the regions the program actually uses, like a directory that lists departments and only has detailed pages for departments that exist. x86-64 uses four levels. The cost is that a TLB miss can mean four extra memory reads before the real one, which is exactly why the TLB matters so much.

### What the flags in each entry are for

Each page table entry holds the frame number plus a few yes/no bits the hardware checks on every access: **present** (is it in RAM at all), **writable**, **user-accessible** (or kernel only), **no-execute** (data must not run as code), and **accessed** and **dirty** (set by the hardware when the page is used or written, so the OS can decide what to evict and what must be saved first). Breaking any of these rules causes a fault instead of a silent bug, which is how the OS enforces protection.

### How it all fits

```mermaid
flowchart LR
  P["Program uses a virtual address"] --> T{"In the TLB?"}
  T -->|"yes"| R["Real RAM address"]
  T -->|"no"| W["Walk the page table"]
  W -->|"page present"| R
  W -->|"not present"| F["Page fault: the OS fixes it or kills the program"]
```

### When you will meet this in practice

- A **segfault** in C or a crash with "access violation" is the MMU refusing a translation.
- Memory that a program allocated but never touched does not use RAM yet; it only costs RAM on first touch (that is why `top` shows virtual size far bigger than resident size).
- Databases asking you to configure **huge pages** are trying to get more TLB hits by using 2 MiB pages instead of 4 KiB ones.
- `fork()` is cheap because both processes initially share every page read-only, and a page is copied only when one side writes to it (**copy-on-write**).

## Core idea

### Why not use physical addresses directly?

Early systems let programs use real RAM addresses. Problems: one buggy program could overwrite another or the OS; programs had to be loaded at fixed locations; total memory in use could not exceed RAM; and free memory fragmented. Virtual memory solves four problems at once:

1. **Isolation / protection**: a process can only name memory the OS mapped for it.
2. **Relocation**: every process sees addresses starting from 0 (or a typical base), regardless of where its data lives in RAM.
3. **Abstraction of size**: a process may use more address space than physical RAM (the rest can be on disk or not allocated yet).
4. **Sharing**: two processes can map the same physical frame (shared libraries, shared memory, copy-on-write).

Terms: **address space** (the set of addresses a process may use), **MMU** (memory management unit, hardware in the CPU that translates addresses on every load, store and instruction fetch), **frame** (a fixed-size chunk of physical memory), **page** (a fixed-size chunk of virtual memory; maps to a frame), **page table** (the per-process data structure mapping page numbers to frame numbers), **PTE** (page table entry).

### Memory management schemes, from old to modern

| Scheme | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Contiguous, fixed partitions** | RAM divided into fixed slots; one process per slot | Trivial | **Internal fragmentation**, fixed number of processes |
| **Contiguous, variable partitions** | Each process gets a contiguous chunk of exactly its size; track holes with first-fit, best-fit, worst-fit | No internal fragmentation | **External fragmentation**; needs **compaction** |
| **Base and limit registers** | Hardware adds `base` to each address and checks `< limit` | Simple relocation and protection | Whole process must be contiguous and resident |
| **Segmentation** | Address = (segment, offset); each segment (code, stack, heap) has its own base and limit | Matches program structure; per-segment protection and sharing | External fragmentation, variable-size allocation |
| **Paging** | Fixed-size pages mapped to frames via page tables | No external fragmentation; easy allocation | Internal fragmentation (last page), table memory, translation overhead |
| **Segmentation with paging** | Segments split into pages (Intel IA-32 style) | Both benefits | Complexity; x86-64 largely dropped segmentation (flat model) |
| **Demand paging** | Pages loaded only when touched | Fast start, large address spaces | Page faults cost (see [[page-replacement]]) |

#### Fragmentation

- **Internal fragmentation**: allocated block bigger than needed; wasted space is inside the block. Paging wastes on average half a page per region (for example about 2 KiB per mapped region with 4 KiB pages).
- **External fragmentation**: enough total free space but split into holes too small to satisfy a request (contiguous schemes, segmentation, and also kernel physical allocation for large contiguous buffers).
- Fixes: paging, compaction (move allocations, expensive), and for physically contiguous kernel allocations the **buddy allocator** (see [[memory-allocation]]).

#### Allocation strategies for variable partitions

**First fit** (first hole big enough, fast), **next fit** (continue from last allocation), **best fit** (smallest hole that fits, leaves tiny slivers, needs search), **worst fit** (largest hole, rarely best). Simulations show first fit and best fit have similar utilisation and both are better than worst fit.

### Paging in detail

A virtual address is split into a **virtual page number (VPN)** and a **page offset**. With 4 KiB pages the offset is 12 bits (2^12 = 4096).

`physical address = frame_number * page_size + offset`

```mermaid
flowchart LR
  VA["Virtual address<br/>VPN | offset"] --> TLB{"TLB hit?"}
  TLB -->|"hit"| PA["Physical address<br/>PFN | offset"]
  TLB -->|"miss"| PT["Walk page table"]
  PT -->|"present"| FILL["Fill TLB"] --> PA
  PT -->|"not present"| PF["Page fault: OS handler"]
```

A **page table entry** holds: the physical frame number plus flag bits. Typical x86-64 flags:

- **Present (P)**: if 0, access raises a **page fault**.
- **Read/Write (R/W)**, **User/Supervisor (U/S)**: protection. Writing to a read-only page or touching kernel memory from user mode faults.
- **Accessed (A)** and **Dirty (D)**: set by hardware on use and write; the OS reads them for page replacement and for knowing which pages need writing back.
- **No-execute (NX)**: data pages cannot be run as code (defence against code injection; combined with W^X policies).
- **Global**, **PCD/PWT** (cache control), **PS** (page size bit for huge pages).

#### Worked translation

32-bit address space, 4 KiB pages: a 32-bit address = 20-bit VPN + 12-bit offset. Virtual address `0x00403A7C`: offset = `0xA7C`, VPN = `0x00403`. If the page table maps VPN `0x00403` to frame `0x1B2`, the physical address is `0x1B2 << 12 | 0xA7C = 0x001B2A7C`.

#### Page table size and multi-level tables

A single-level table for a 32-bit space has 2^20 entries; with 4-byte entries that is 4 MiB **per process**, mostly wasted, because most of the space is unused. For 64-bit it is impossible. Solutions:

- **Multi-level (hierarchical) page tables**: the VPN is split into indexes. Only tables for regions actually used are allocated. x86-64 uses **4 levels** (PML4, PDPT, PD, PT) with 9 bits each plus a 12-bit offset = 48-bit virtual addresses (256 TiB); **5-level paging** (57-bit, 128 PiB) is available on newer Intel (Ice Lake and later) and supported in Linux. ARM64 uses a similar 4-level scheme with 4 KiB granule. RISC-V Sv39, Sv48, Sv57 are 3, 4, 5 levels.
- **Inverted page table**: one entry per physical frame (indexed by hash of process ID and VPN); size scales with RAM, not address space; lookup needs hashing and is harder to share pages (used on PowerPC historically, and as an idea in some architectures).
- **Hashed page tables**: for sparse 64-bit spaces, chained buckets.

Each level costs one memory access on a walk: a 4-level walk is up to 4 extra memory reads before the actual access (in virtualised guests with nested paging up to 24). That is why the TLB is essential.

#### TLB (translation lookaside buffer)

The **TLB** is a small, fast, associative cache of recent VPN to frame translations (typically tens of entries in L1, a couple of thousand in L2; illustrative, varies by CPU). Hit time is about one cycle. Terms:

- **TLB hit / miss**; **miss penalty** is a page walk, done by hardware on x86 and ARM, by software on some MIPS/older SPARC.
- **Effective access time** = hit_ratio x (t_TLB + t_mem) + (1 - hit_ratio) x (t_TLB + levels x t_mem + t_mem). With 99% hit rate, 1 ns TLB lookup, 100 ns memory and a 4-level walk: 0.99 x 101 + 0.01 x (1 + 400 + 100) = about 105 ns (illustrative numbers).
- **Context switch**: the TLB holds translations for the old process. Either flush it (slow restart) or tag entries with an **ASID** (ARM) / **PCID** (x86), so entries from several address spaces coexist. After the Meltdown fixes Linux uses separate kernel and user page tables (KPTI), making PCID important.
- **TLB shootdown**: when a mapping changes (munmap, mprotect, page migration) on a multi-core system, the OS sends inter-processor interrupts so other cores invalidate stale entries; a hidden scalability cost for heavily multithreaded programs.
- **Reach** = entries x page size. Larger pages increase reach.

#### Huge pages

Instead of 4 KiB, use 2 MiB or 1 GiB pages on x86-64 (ARM64 has 64 KiB, 2 MiB, 512 MiB, 1 GiB depending on granule). Fewer TLB entries needed, shorter walks, less page-table memory; costs: internal fragmentation, harder to find contiguous physical memory, slower compaction. In Linux: **hugetlbfs** (explicit reservation, used by databases and DPDK) and **Transparent Huge Pages (THP)** that the kernel assembles automatically (modes `always`, `madvise`, `never`; some databases such as Redis and MongoDB recommend disabling or using madvise because of latency spikes and copy-on-write amplification).

### Segmentation

A **segment** is a logical unit (code, data, stack, heap). A logical address is (segment number, offset). A **segment table** maps each segment to a base and limit; hardware checks `offset < limit`. Benefits: natural protection and sharing per logical unit. Costs: variable sizes mean external fragmentation. Modern 64-bit x86 uses a "flat" model: segment bases for code and data are 0, the segment registers survive for thread-local storage (`fs`/`gs`) only. Linux processes still show logical segments (text, data, bss, heap, stack) as virtual memory areas (**VMAs**), visible in `/proc/<pid>/maps`.

### Address space layout of a process (Linux, x86-64)

```mermaid
flowchart TB
  K["Kernel space (upper half)"] --- S["Stack (grows down)"]
  S --- M["mmap region: shared libs, mmap files"]
  M --- H["Heap (grows up via brk)"]
  H --- B["bss and data"]
  B --- T["Text (code), read-only"]
```

Address Space Layout Randomization (**ASLR**) randomizes the base of stack, heap, libraries and executable (PIE) at each exec to make exploits harder.

## Example

### 1. Translating addresses by hand and in code (Python)

```python
PAGE = 4096
OFFSET_BITS = 12

# Toy 2-level table: 10 bits dir | 10 bits table | 12 bits offset (32-bit x86 non-PAE)
page_dir = {
    0x001: {0x003: 0x1B2},      # dir index 1, table index 3 -> frame 0x1B2
}

def translate(va):
    dir_i = (va >> 22) & 0x3FF
    tbl_i = (va >> 12) & 0x3FF
    off   = va & 0xFFF
    table = page_dir.get(dir_i)
    if table is None or tbl_i not in table:
        raise RuntimeError(f"page fault at {va:#x}")
    return (table[tbl_i] << OFFSET_BITS) | off

print(hex(translate(0x00403A7C)))   # dir=1, tbl=3, off=0xA7C -> 0x1b2a7c
try: translate(0x80000000)
except RuntimeError as e: print(e)  # page fault at 0x80000000
```

### 2. Inspect a real process on Linux

```bash
$ cat /proc/self/maps | head -5
55b1c0a00000-55b1c0a22000 r--p 00000000 08:01 1310770  /usr/bin/cat   # text / rodata, read-only
55b1c0a22000-55b1c0a37000 r-xp 00022000 08:01 1310770  /usr/bin/cat   # code: r-x, executable
7f9a2c000000-7f9a2c021000 rw-p 00000000 00:00 0                        # anonymous: heap or mmap
7ffd1e5f0000-7ffd1e611000 rw-p 00000000 00:00 0        [stack]
$ getconf PAGESIZE
4096
$ grep -E 'AnonHugePages|HugePages_Total' /proc/meminfo
AnonHugePages:         0 kB
HugePages_Total:       0
```

(Addresses vary per run because of ASLR; output above is illustrative.) Flags `r`, `w`, `x`, `p` (private) or `s` (shared) are the VMA permissions that become PTE bits.

### 3. Size of page tables, worked

48-bit virtual address, 4 KiB pages, 8-byte entries: each table has 512 entries (4 KiB). A process that uses one small contiguous 4 MiB region needs one PML4, one PDPT, one PD and 2 page tables (each PT covers 2 MiB): 5 tables x 4 KiB = 20 KiB, instead of the 512 GiB a flat table would need. A 16 GiB mapped with 4 KiB pages needs 4 Mi PTEs x 8 B = 32 MiB of leaf tables; with 2 MiB huge pages it needs only 8192 PD entries (64 KiB).

## Pitfalls

- **Confusing virtual size with memory use.** VSZ (virtual size) counts reserved mappings; RSS (resident set size) is what is actually in RAM; shared pages are counted in several processes' RSS. Use PSS from `/proc/<pid>/smaps` for fair sharing accounting.
- **Believing `malloc` returned physical memory.** Linux overcommits: pages are allocated on first touch (see [[page-replacement]] and [[memory-allocation]]).
- **Ignoring TLB cost in data-structure design.** Random access across a huge working set can miss in the TLB on every access; cache-friendly and page-friendly layouts matter ([[cpu-caches-memory-hierarchy]]).
- **THP surprises.** Latency spikes from compaction or large copy-on-write after `fork`; check `/sys/kernel/mm/transparent_hugepage/enabled`.
- **Equating segmentation faults with segmentation hardware.** "Segmentation fault" is the signal `SIGSEGV` for an invalid access, delivered even on flat, paging-only systems.
- **Assuming a context switch is free.** Switching address spaces can flush the TLB or burn PCID slots, which is part of why thread switches are cheaper than process switches ([[threads]]).
- **Forgetting that page tables themselves use memory**, and that forking a huge process copies (or shares and marks copy-on-write) its tables.

> **Note:** Address-translation hardware details differ between architectures, but the model (VPN plus offset, hierarchical tables, TLB, permission bits, ASID tagging) is the same on x86-64, ARM64 and RISC-V. Learn the model once.

## Revision questions

<details>
<summary>What is virtual memory and what problems does it solve?</summary>

An abstraction in which each process uses virtual addresses translated by the MMU through OS-managed page tables to physical addresses. It provides isolation and protection, relocation, the ability to use more memory than physical RAM (demand paging and swap), sharing of frames between processes, and removes the need for contiguous physical allocation.

</details>

<details>
<summary>Walk through address translation with a TLB and a two-level page table.</summary>

The MMU splits the virtual address into indexes plus offset and first looks up the VPN in the TLB. On a hit it gets the frame immediately. On a miss the hardware (or OS) reads the top-level table entry, then the second-level entry, checks the present and permission bits, loads the frame number into the TLB, and forms the physical address. If the entry is not present or the access is not allowed, a page fault or protection fault is raised to the OS.

</details>

<details>
<summary>Why do we use multi-level page tables instead of a single-level table?</summary>

A flat table needs an entry for every virtual page even though most of a sparse address space is unused: 4 MiB per process for 32-bit with 4 KiB pages, and impossible at 48 bits. A hierarchy only allocates the table pages covering used regions, trading extra memory references per walk (hidden by the TLB) for large space savings.

</details>

<details>
<summary>Internal versus external fragmentation: which schemes suffer from which?</summary>

Internal fragmentation is wasted space inside an allocated unit (fixed partitions, paging last-page waste, allocator size classes). External fragmentation is free memory split into unusable holes (variable partitions, segmentation, heap allocators). Paging eliminates external fragmentation of physical memory but has internal fragmentation.

</details>

<details>
<summary>What happens to the TLB on a context switch, and how do ASIDs or PCIDs help?</summary>

Without tags the TLB must be flushed because virtual addresses mean different things in different processes, so the new process starts cold. With ASID or PCID tags each entry records which address space it belongs to, so entries survive a switch and are only used when the tag matches, reducing misses.

</details>

<details>
<summary>When are huge pages worth it and what are the risks?</summary>

For programs with large, hot working sets (databases, JVM heaps, ML) they raise TLB reach, cutting misses and shortening walks. Risks are internal fragmentation, failure to find contiguous physical memory, compaction stalls (THP), and large copy-on-write after fork.

</details>

## Related

- [[page-replacement]] for page faults, demand paging and swapping
- [[memory-allocation]] for stack, heap, malloc, mmap and copy-on-write
- [[cpu-caches-memory-hierarchy]] for how the TLB sits in the memory hierarchy
- [[processes]] for the address-space layout and fork
- [[threads]] for why threads share one page table
- [[containers-under-the-hood]] for cgroup memory limits
- [[golang/pointers-memory]] for how a managed runtime sits on top of virtual memory
