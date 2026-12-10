---
title: "Disks, SSDs and RAID"
summary: "How storage hardware behaves: HDD vs SATA SSD vs NVMe, IOPS, throughput and latency, queue depth, write amplification and TRIM, block devices and I/O schedulers, and RAID 0, 1, 5, 6, 10 with trade-offs."
parent: file-systems
order: 10
level: intermediate
tags: [os, storage, raid, ssd]
updated: 2026-12-09
sources:
  - https://nvmexpress.org/specifications/
  - https://docs.kernel.org/block/index.html
  - https://raid.wiki.kernel.org/index.php/Linux_Raid
  - https://fio.readthedocs.io/en/latest/
  - https://www.snia.org/educational-library
---

## TL;DR

Storage speed is described by three numbers: **latency** (time for one operation), **IOPS** (operations per second) and **throughput** (bytes per second). An HDD is limited by mechanical seeks (about 100 to 200 IOPS), an SSD by flash and controller behaviour (tens of thousands to millions of IOPS), and NVMe removes the SATA bottleneck with many parallel queues. **RAID** combines disks for speed (striping), safety (mirroring or parity), or both, but it is not a backup.

## Explained simply

### The problem, before any jargon

Memory (RAM) is fast but forgets everything when the power goes off. Anything you want to keep (files, databases, photos) must live on a **storage device**: a spinning hard disk or a flash-based SSD. These devices are thousands to hundreds of thousands of times slower than RAM, and, more surprisingly, their speed depends heavily on *how* you use them. The same disk can deliver 200 MB per second when you read a big file from start to finish, and less than 1 MB per second when you read small pieces scattered all over it.

Disks also fail. In a fleet of a few hundred drives, one dying every few weeks is normal. So two questions run through this whole topic: how do I get the speed I need, and how do I avoid losing data when a drive dies?

### The picture to keep in your head

- A **hard disk drive (HDD)** is a record player. Data sits on spinning **platters**, and an arm with a head moves across them. To read a spot, the arm must move to the right track (**seek time**, about 3 to 10 ms) and then wait for the spot to spin underneath (**rotational latency**, on average half a turn: 4.2 ms at 7,200 RPM). Playing one album straight through (**sequential** access) is fast. Jumping between songs (**random** access) is slow, because every jump pays the arm and spin cost again.
- A **solid-state drive (SSD)** is a huge grid of tiny memory cells (**NAND flash**) with no moving parts, so any cell can be read in tens of microseconds. The catch: you can only write into blank cells, and you can only blank a whole row (a **block**, a few MB) at a time, not a single cell. So the drive's built-in controller constantly shuffles data in the background to make blank space. That shuffling is **garbage collection**, and the extra writing it causes is **write amplification**.
- **NVMe** is a faster doorway into an SSD. The older **SATA** doorway has one queue holding 32 requests and tops out around 550 MB/s. NVMe connects through PCIe and allows thousands of queues, so many CPU cores can send requests in parallel.
- **RAID** (Redundant Array of Independent Disks) is like keeping your homework in several folders. Spread the pages across folders so several people can fetch them at once (**striping**). Keep photocopies (**mirroring**). Or keep one summary page from which any single lost page can be rebuilt (**parity**).

The operating system hides all of this behind one simple view: a **block device**, a long numbered list of fixed-size blocks (often 4,096 bytes) that can be read or written by number. On Linux these appear as `/dev/sda` or `/dev/nvme0n1`.

### Three numbers that describe speed

- **Latency**: how long one request takes.
- **IOPS** (input/output operations per second): how many requests complete per second, usually measured with small 4 KB random reads.
- **Throughput**: how many bytes per second move, usually measured with big sequential reads.

Two formulas tie them together: throughput = IOPS x block size, and IOPS = **queue depth** / latency, where queue depth is how many requests are in flight at once.

### Step by step: reading 1,000 scattered 4 KB blocks

Your program reads 1,000 small blocks from random places, one at a time (queue depth 1). That is 1,000 x 4 KB = 4 MB in total.

1. **HDD.** Each read pays a seek plus rotational wait, about 10 ms. IOPS = 1 / 0.010 s = 100. Time = 1,000 x 10 ms = **10 seconds**. Throughput = 100 x 4 KB = 400 KB/s, even though the same disk streams 150 MB/s sequentially.
2. **SATA SSD.** Each read takes about 100 microseconds. IOPS = 1 / 0.0001 s = 10,000. Time = **0.1 seconds**. A hundred times faster, with no change to the program.
3. **NVMe SSD, still one request at a time.** Latency about 20 microseconds, so 50,000 IOPS and **0.02 seconds**.
4. **Same NVMe drive, 32 requests in flight.** The drive works on many requests in parallel. Even if each now takes 100 microseconds, IOPS = 32 / 0.0001 s = 320,000, until the drive saturates. Time for 1,000 reads drops to about 3 ms.

| Device | Latency per read | Queue depth | IOPS | Time for 1,000 reads |
| --- | --- | --- | --- | --- |
| 7,200 RPM HDD | 10 ms | 1 | 100 | 10 s |
| SATA SSD | 100 µs | 1 | 10,000 | 0.1 s |
| NVMe SSD | 20 µs | 1 | 50,000 | 0.02 s |
| NVMe SSD | 100 µs | 32 | 320,000 | about 0.003 s |

Two lessons. Random access on an HDD is brutal, which is why databases write logs sequentially. And a fast SSD only shows its speed when the program keeps many requests in flight, using several threads or asynchronous I/O.

### Why SSDs slow down and wear out

Because flash cannot overwrite in place, rewriting a page means writing a fresh copy elsewhere and marking the old one invalid. Later, garbage collection copies the still-valid pages out of a mostly-invalid block and erases it. If the drive is nearly full, there is little blank space, so it copies more and slows down, sometimes with sudden latency spikes. Each cell also survives only a limited number of erase cycles, quoted as **TBW** (terabytes written). Two things help: hidden spare capacity (**over-provisioning**), and **TRIM**, where the operating system tells the drive which blocks are no longer used so it does not bother copying them.

### RAID levels in one sentence each

- **RAID 0**: stripes only. Fast, but one dead disk loses everything.
- **RAID 1**: mirror. Every disk holds a full copy; usable space is one disk.
- **RAID 5**: stripes plus one parity chunk per stripe. Survives one failure; usable space is (n - 1) disks.
- **RAID 6**: two parity chunks. Survives two failures; usable space is (n - 2) disks.
- **RAID 10**: a stripe across mirrored pairs. Fast for writes and the usual choice for databases; usable space is half.

Parity uses XOR, a bit operation where matching bits give 0 and different bits give 1. With chunks A = `1010` and B = `0110`, the parity is P = A XOR B = `1100`. If the disk holding B dies, B = A XOR P = `1010` XOR `1100` = `0110`. Three 4 TB disks in RAID 5 give (3 - 1) x 4 = 8 TB usable.

RAID protects against a disk dying. It does not protect against deleting a file, ransomware or a fire, because the mistake is copied to every disk instantly. You still need separate backups.

### How you will use this

- A database feels slow: check whether its disk is an HDD or a network volume with low provisioned IOPS, and measure with `fio`.
- An app does not get faster on NVMe: it probably issues one request at a time; add concurrency.
- An SSD's write speed drops over time: check how full it is and whether TRIM runs (`fstrim`).
- Choosing a RAID level: RAID 10 for write-heavy databases, RAID 6 for large arrays of big disks, never RAID 0 for data you care about.
- Health checks: `smartctl -a /dev/sda` or `nvme smart-log` for wear and errors, `cat /proc/mdstat` for Linux software RAID status.

## Core idea

### Block devices

The OS sees a disk as a **block device**: a numbered array of fixed-size blocks (traditionally 512 bytes, now often 4096 bytes, "4K native" or "512e" emulation) that you can read or write at random by block number. On Linux they appear as `/dev/sda` (SCSI/SATA), `/dev/nvme0n1` (NVMe), `/dev/vda` (virtio). File systems ([[file-systems]]) are built on top; **partitions** (MBR or GPT tables) and volume managers (LVM, device-mapper, mdadm) can slice or combine devices. Contrast with **character devices**, which stream bytes (terminals).

The kernel's **block layer** queues requests, merges adjacent ones, and applies an **I/O scheduler**:

| Scheduler (blk-mq era, Linux 5.0+) | Behaviour | Typical use |
| --- | --- | --- |
| `none` | No reordering; hand requests to the device | NVMe and fast SSDs (device is parallel) |
| `mq-deadline` | Sorts and enforces per-request deadlines, prevents starvation | SATA SSDs, databases, HDDs |
| `bfq` | Fair queuing with per-process budgets, good interactivity | Desktops with HDDs |
| `kyber` | Latency-target based, lightweight | Fast multi-queue devices |

Check with `cat /sys/block/nvme0n1/queue/scheduler`.

### Hard disk drives (HDD)

An HDD has spinning **platters** (5,400, 7,200 or 10,000+ RPM) and an **actuator arm** with read/write heads. An access costs:

- **Seek time**: moving the arm to the right track, about 3 to 10 ms.
- **Rotational latency**: waiting for the sector to spin under the head; on average half a rotation, 4.2 ms at 7,200 RPM.
- **Transfer time**: reading the data, which is small for small blocks.

So a random 4 KB read costs about 8 to 12 ms, giving roughly 80 to 200 IOPS, while a sequential read can stream 150 to 250 MB/s. Sequential access is orders of magnitude faster than random access, which is why file systems try to keep files contiguous, databases use sequential logs, and the classic scheduler elevator algorithms (SCAN, C-SCAN) sort requests by position. HDDs still win on cost per terabyte for bulk, cold and backup storage (**SMR** shingled drives add slow rewrites; **CMR** drives are conventional).

### Solid-state drives (SSD)

An SSD has no moving parts: data lives in **NAND flash** cells arranged as:

- **Page** (typically 4 to 16 KB): smallest unit you can read or **program** (write).
- **Block** (hundreds of pages, a few MB): smallest unit you can **erase**. Flash cannot overwrite in place; a page must be erased (as part of its whole block) before being programmed again.

Cell types trade density for speed and endurance: **SLC** (1 bit per cell, fastest, most durable, expensive), **MLC** (2), **TLC** (3, most consumer and many enterprise drives), **QLC** (4, cheapest, slowest writes, lowest endurance). Each cell survives a limited number of program/erase (P/E) cycles, quoted as **TBW** (terabytes written) or **DWPD** (drive writes per day).

The **FTL (flash translation layer)** in the controller hides the awkward rules:

- **Logical-to-physical mapping**: a rewrite goes to a fresh page and the old one is marked invalid.
- **Garbage collection**: copies valid pages out of mostly-invalid blocks and erases them. This causes **write amplification**: the flash writes more than the host asked (ratio `WA = flash writes / host writes`).
- **Wear leveling**: spreads erases evenly.
- **Over-provisioning**: hidden spare capacity (often 7 to 28%) that keeps garbage collection efficient.
- **TRIM / discard**: the OS tells the SSD which blocks are no longer used so GC can skip them (`fstrim` weekly via systemd timer, or `discard` mount option).
- A **DRAM or SLC cache** absorbs bursts; when it fills, sustained write speed can drop sharply, especially on QLC drives.

Behaviour to remember: reads are fast (tens of microseconds), random and sequential similar; writes are fast until the drive is full or the cache is exhausted; **latency spikes** occur during garbage collection; a nearly full SSD is slower and wears faster.

### Interfaces: SATA, SAS, NVMe

| | SATA SSD | SAS | NVMe SSD |
| --- | --- | --- | --- |
| Protocol | AHCI | SCSI commands | NVMe |
| Link | SATA III, 6 Gb/s (about 550 MB/s max) | 12 or 24 Gb/s | PCIe: Gen3 x4 about 3.5 GB/s, Gen4 x4 about 7 GB/s, Gen5 x4 about 14 GB/s |
| Queues | 1 queue, 32 commands | Deeper queues, dual port | Up to 65,535 queues, each up to 65,535 commands |
| Typical latency | about 70 to 100 microseconds | similar | about 10 to 30 microseconds |
| Form factors | 2.5-inch | 2.5-inch, enterprise | M.2, U.2/U.3, E1.S, add-in cards |

**NVMe** (Non-Volatile Memory Express) was designed for flash: instead of one queue with 32 slots (AHCI), each CPU core can have its own submission and completion queue pair, avoiding lock contention. **NVMe over Fabrics (NVMe-oF)** carries the protocol across a network (RDMA, TCP). Newer media such as **3D XPoint/Optane** were discontinued by Intel in 2022; **CXL**-attached memory is the emerging tier.

### The three performance numbers

- **Latency**: time for one request, microseconds (SSD) to milliseconds (HDD). Matters for single-threaded and transactional workloads (a database commit waits on a write+flush).
- **IOPS**: operations per second at a given block size (usually 4 KB random). Matters for databases and many small files.
- **Throughput (bandwidth)**: bytes per second, usually measured with large sequential I/O (128 KB to 1 MB). Matters for backups, video, analytics.

They are linked by **block size** and **queue depth (QD)**, the number of outstanding requests:

`throughput = IOPS x block size` and, from Little's law, `IOPS = queue depth / latency`.

Example (illustrative): latency 100 microseconds at QD1 gives 10,000 IOPS; at QD32, if the device can parallelise, 32 / 100 microseconds = 320,000 IOPS (until the device saturates). At 4 KB, 100,000 IOPS = about 400 MB/s. So an HDD with 10 ms latency has only 100 IOPS at QD1, and a single-threaded app waiting on each read cannot exploit a fast SSD; **concurrency** (async I/O, multiple threads, [[io-models]]) is needed.

| Medium | Random 4 KB read latency | 4 KB random IOPS (rough) | Sequential throughput (rough) | Cost per TB |
| --- | --- | --- | --- | --- |
| 7,200 RPM HDD | 8 to 12 ms | 100 to 200 | 150 to 280 MB/s | lowest |
| SATA SSD | 70 to 100 microseconds | 50,000 to 100,000 | 500 to 550 MB/s | medium |
| NVMe SSD (consumer to enterprise) | 10 to 100 microseconds | 300,000 to 1,500,000+ | 3 to 14 GB/s | higher |
| Cloud network block volume (EBS-class) | about 0.5 to a few ms | provisioned, e.g. thousands to 100,000+ | provisioned | pay per IOPS/GB |

All figures are order-of-magnitude illustrations; check the vendor datasheet and measure with `fio`.

### RAID

**RAID** (Redundant Array of Independent Disks) combines several disks into one logical device. Two building blocks:

- **Striping**: split data into **chunks** (stripe unit, e.g. 64 to 512 KB) and spread them across disks, so reads and writes happen in parallel (performance).
- **Redundancy**: **mirroring** (copies) or **parity** (computed XOR information) so data survives disk failures.

| Level | Layout | Min disks | Usable capacity (n disks of size S) | Survives | Read | Write | Use |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **RAID 0** | Striping only | 2 | n x S | 0 failures (one failure loses all) | Fast | Fast | Scratch, caches, never for important data |
| **RAID 1** | Mirroring | 2 | S | n-1 failures | Fast (read from either) | Same as one disk | Boot disks, small critical data |
| **RAID 5** | Striping plus single distributed parity | 3 | (n-1) x S | 1 failure | Fast | Slower (read-modify-write: 4 I/Os per small write) | Read-heavy, moderate capacity |
| **RAID 6** | Striping plus double parity | 4 | (n-2) x S | 2 failures | Fast | Slower still (6 I/Os per small write) | Large arrays of big disks |
| **RAID 10 (1+0)** | Stripe of mirrors | 4 | n/2 x S | 1 per mirror pair (at least 1, up to n/2) | Very fast | Fast | Databases, write-heavy |
| **RAID 01 (0+1)** | Mirror of stripes | 4 | n/2 x S | Less resilient than 10 | Fast | Fast | Rarely preferred |
| **JBOD / concatenation** | Disks appended | 1+ | sum | No redundancy | Per disk | Per disk | Simple capacity pooling |
| RAID 2, 3, 4 | Bit/byte striping or dedicated parity disk | | | | | | Obsolete, textbook only |

```mermaid
flowchart TB
  subgraph R10["RAID 10"]
    direction LR
    subgraph M1["Mirror A"]
      D1["Disk 1"] --- D2["Disk 2"]
    end
    subgraph M2["Mirror B"]
      D3["Disk 3"] --- D4["Disk 4"]
    end
  end
  W["Write stripe: chunk 1, chunk 2"] --> M1
  W --> M2
```

**RAID 5 parity** uses XOR: for chunks A, B, C the parity is `P = A xor B xor C`. If B is lost, `B = A xor C xor P`. Parity rotates across disks so no single disk is a bottleneck. The **small-write penalty** arises because updating one chunk requires reading old data and old parity, then writing new data and new parity (4 I/Os). The **write hole**: if power fails between writing data and parity, the stripe is inconsistent; fixes are battery-backed cache on hardware RAID, a write-intent bitmap or journal in Linux `md`, or CoW systems (ZFS RAID-Z has no write hole).

**Rebuilds and risk.** When a disk fails, the array runs **degraded**, then **rebuilds** onto a spare, which can take many hours for multi-TB disks and stresses the survivors. With big disks, the chance of an **unrecoverable read error (URE)** during a RAID 5 rebuild is non-trivial, one reason RAID 6 or RAID 10 is preferred for large arrays.

**Implementations:**

- **Hardware RAID**: a controller card with cache and battery; opaque, tied to the vendor.
- **Software RAID**: Linux `mdadm`/`md`, LVM RAID, Windows Storage Spaces; flexible and transparent.
- **File-system level**: ZFS (RAID-Z1/2/3 are single, double and triple parity; mirrors), btrfs profiles (RAID1, RAID10; avoid RAID5/6 per the project's own status page).
- **Distributed redundancy**: object stores and cloud systems use **erasure coding** (Reed-Solomon) and replication across machines, a network-scale analogue of parity ([[system-design/storage-blob-and-file]]).

> **Note:** RAID protects against **disk failure**, not against deletion, corruption, ransomware, bugs, or a fire. You still need versioned, offsite **backups**.

### Reliability numbers

- **MTBF** and **AFR** (annualised failure rate; real-world fleet data from Backblaze and academic studies show roughly 1 to 2 percent per year for HDDs, higher in the early and late life) are statistical, so a large fleet fails daily.
- **SMART** attributes (`smartctl -a /dev/sda`, `nvme smart-log`) expose reallocated sectors, wear level and temperature as early warnings.
- Most arrays plan for **hot spares** and monitoring (`/proc/mdstat`, `mdadm --detail`).

## Example

### 1. Benchmark with fio

```bash
# 4 KB random reads, queue depth 32, 30 seconds, direct I/O (bypass page cache)
$ fio --name=randread --filename=/dev/nvme0n1 --rw=randread --bs=4k \
      --iodepth=32 --ioengine=libaio --direct=1 --runtime=30 --time_based --readonly
randread: (groupid=0, jobs=1): err= 0
  read: IOPS=412k, BW=1609MiB/s
  lat (usec): min=18, avg=77.4, max=1210
# Output is illustrative; --readonly protects the device. Never point write tests at a device holding data.
```

Change `--iodepth=1` and watch IOPS fall to about 1 / latency, proving that IOPS depends on concurrency.

### 2. Building a software RAID 10 with mdadm (on spare test disks only)

```bash
$ sudo mdadm --create /dev/md0 --level=10 --raid-devices=4 /dev/sd[b-e]
$ cat /proc/mdstat
md0 : active raid10 sde[3] sdd[2] sdc[1] sdb[0]
      1953260544 blocks super 1.2 512K chunks 2 near-copies [4/4] [UUUU]
$ sudo mkfs.ext4 /dev/md0 && sudo mount /dev/md0 /data
$ sudo mdadm /dev/md0 --fail /dev/sdc --remove /dev/sdc   # simulate a failure; array keeps working
$ cat /proc/mdstat                                          # shows [4/3] [U_UU]: degraded
```

### 3. Worked parity example

Data chunks on a 3-disk RAID 5 stripe: A = `1010`, B = `0110`, so P = A xor B = `1100`. If disk B dies, B = A xor P = `1010 xor 1100` = `0110`. Capacity: three 4 TB disks give (3 - 1) x 4 = 8 TB usable.

## Pitfalls

- Quoting sequential MB/s for a database workload; transactional systems care about latency and random IOPS at realistic queue depths.
- Benchmarking through the page cache: without `--direct=1` you measure RAM.
- Filling an SSD to 100 percent: write amplification and latency rise; keep 10 to 20 percent free or over-provision.
- Treating RAID as a backup, or running RAID 0 for data you care about.
- Using RAID 5 with very large disks and long rebuild times; prefer RAID 6, RAID 10 or erasure-coded distributed storage.
- Mixing drives with different speeds in an array: the slowest dominates.
- Not testing restores or monitoring SMART and degraded arrays; a second failure during rebuild is the classic outage.
- Forgetting write caches: drives or controllers with volatile caches and disabled barriers can lose acknowledged writes on power failure ([[file-systems]] fsync).
- In the cloud, assuming the instance's disk limits equal the volume's limits; instance-level IOPS and bandwidth caps apply as well.

## Revision questions

<details>
<summary>Why are random reads so much slower than sequential reads on an HDD but not on an SSD?</summary>

An HDD must physically move the head (seek, several ms) and wait for rotation for each random access, while sequential reads stream without moving. An SSD has no mechanical parts, so random 4 KB reads cost a similar tens of microseconds as sequential ones, though larger sequential transfers still reach higher bandwidth.

</details>

<details>
<summary>What is write amplification on an SSD and how do TRIM and over-provisioning help?</summary>

NAND can only be erased by block and written by page, so the controller must relocate valid pages during garbage collection, writing more flash than the host requested. TRIM tells the drive which blocks the file system freed, so GC does not copy dead data. Over-provisioning gives GC more free blocks to work with, lowering amplification and latency spikes.

</details>

<details>
<summary>How do IOPS, throughput, latency and queue depth relate?</summary>

Throughput equals IOPS times block size. By Little's law, IOPS equals queue depth divided by latency, so a device with 100 microsecond latency does 10,000 IOPS at QD1 and up to 32 times that at QD32 if it can parallelise. This is why a single synchronous thread cannot saturate an NVMe drive.

</details>

<details>
<summary>Compare RAID 0, 1, 5, 6 and 10: capacity, fault tolerance and write cost.</summary>

RAID 0: n x S capacity, no fault tolerance. RAID 1: S capacity, survives n-1 failures. RAID 5: (n-1) x S, survives one disk, small writes cost 4 I/Os. RAID 6: (n-2) x S, survives two, small writes cost 6 I/Os. RAID 10: n/2 x S, survives one failure per mirror pair, best for write-heavy random workloads.

</details>

<details>
<summary>Why is RAID 5 considered risky with large modern disks?</summary>

Rebuilds read every remaining disk completely and can take many hours or days, during which a second failure or an unrecoverable read error causes data loss. Large capacity raises the probability of hitting such an error. RAID 6, RAID 10 or erasure coding give more margin.

</details>

<details>
<summary>What advantage does NVMe have over SATA SSDs?</summary>

NVMe talks over PCIe with a protocol built for flash: many parallel queues (up to 65,535, each deep) so every core can submit I/O without locking, lower per-command overhead, and several times the bandwidth of the 6 Gb/s SATA link. The result is lower latency and far higher IOPS.

</details>

## Related

- [[file-systems]] for how files, journals and the page cache sit on block devices
- [[io-models]] for the asynchronous APIs (io_uring, libaio) used to keep fast devices busy
- [[memory-management]] for swap and the paging traffic that hits storage
- [[cpu-caches-memory-hierarchy]] for where storage sits in the hierarchy of latencies
- [[dbms/storage-and-pages]] for how databases organise pages for these devices
- [[dbms/lsm-trees]] for write patterns designed around flash and sequential I/O
- [[system-design/storage-blob-and-file]] for distributed storage, replication and erasure coding
- [[devops/linux-essentials]] for lsblk, df, mount and related commands
