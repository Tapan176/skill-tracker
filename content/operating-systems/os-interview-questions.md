---
title: "OS interview question bank"
summary: "The operating-systems questions interviewers actually ask, with crisp answers: processes, threads, scheduling, synchronization, deadlocks, memory, file systems, I/O and containers, plus a rapid-fire table and follow-up probes."
parent: null
order: 90
level: intermediate
tags: [os, interview, revision]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/
  - https://man7.org/linux/man-pages/index.html
  - https://www.kernel.org/doc/html/latest/
  - https://os.phil-opp.com/
---

## TL;DR

OS interviews test whether you can explain how the machine runs your code: processes and threads, scheduling, locks and deadlocks, virtual memory, file I/O and containers. Answer in three layers: a one-line definition, the mechanism, and a trade-off or real example (Linux, a database, a web server). This page collects the most common questions grouped by topic, with links to the deep-dive notes.

## Explained simply

### The problem, before any jargon

An operating system (OS) interview does not really ask you to recite definitions. It asks whether you understand what the machine does when your code runs. "Process versus thread", "what is a deadlock", "what is virtual memory" are all the same question in disguise: what is the OS managing, and what goes wrong when it is shared? If you only memorised a sentence for each term, a follow-up like "what if there were only one CPU?" leaves you stuck. This page gives you a mental model that makes most answers reconstructable, plus a method for answering.

### The picture to keep in your head

Treat the OS as the **city manager** of one small city (your computer).

- **Land** is memory. The manager gives each tenant a private map of the land (**virtual memory**), so no tenant can wander onto another's plot. A **page** is one fixed-size plot (typically 4 KB).
- **The one road** is the CPU. The manager decides which **process** (a running program with its own private land) gets the road and for how long. This is **scheduling**. Switching who is on the road is a **context switch**, and it has a cost.
- **Workers inside a house** are **threads**. They share the same land and furniture but each has their own notepad (stack). Sharing is cheap, but two workers grabbing the same item at once is a **race condition**.
- **A padlock on a shared item** is a **mutex**. When two trucks each wait for the other to move at an intersection, that is a **deadlock**.
- **The city office window** is the **system call**. Tenants are not allowed to touch the road signals or the records themselves (the **kernel** does that, in privileged mode). They fill out a request at the window, and the manager does it on their behalf.
- **Walls and meters** around a tenant are **containers**: namespaces limit what they can see, cgroups limit how much they can use.

Nearly every interview question is "what does the manager do when X goes wrong?"

### Step by step: answer "what happens when you type `ls`?"

Use the four-layer answer: define, explain the mechanism, give a trade-off or example, invite a follow-up. Here is the mechanism part, traced:

1. The **shell** (a normal process) reads your line and calls `fork()`. The kernel duplicates the shell. Memory pages are shared and marked read-only (**copy-on-write**), so the copy is nearly free. `fork` returns 0 in the child and the child's pid in the parent.
2. The child calls `execve("/bin/ls")`. The kernel throws away the copied program, loads the `ls` binary, sets up a fresh stack and heap, and maps the shared libraries.
3. The parent calls `wait4()` and blocks, so it is not using the CPU while it waits.
4. `ls` makes system calls: `openat` the directory, `getdents64` to read entries, `write` to file descriptor 1 (the terminal). Each crosses from user mode to kernel mode and back.
5. `ls` calls `exit_group`. The kernel frees its memory, closes its files and sends the parent `SIGCHLD`. The parent's `wait` returns and the shell prints the next prompt.

Expect the follow-ups: "where does the page cache come in?" (directory blocks are read through it) and "what if the program is not found?" (`execve` fails with `ENOENT` after the shell searched `$PATH`).

### Step by step: a scheduling calculation

Three processes arrive at time 0 with CPU bursts P1 = 6, P2 = 2, P3 = 4. **Waiting time** is how long each sat ready but not running.

| Algorithm | Run order | Waits (P1, P2, P3) | Average |
| --- | --- | --- | --- |
| FCFS (first come, first served) | P1, P2, P3 | 0, 6, 8 | 4.67 |
| SJF (shortest job first) | P2, P3, P1 | 6, 0, 2 | 2.67 |
| Round robin, quantum 2 | P1, P2, P3, P1, P3, P1 | 6, 2, 6 | 4.67 |

For round robin, each process runs at most 2 time units, then goes to the back. P2 finishes at 4, P3 at 10, P1 at 12. Waiting is finish minus burst. SJF has the best average wait, but it needs to know burst lengths in advance and can starve long jobs. Round robin trades average wait for fairness and good response time.

### Why "deadlock" has exactly four conditions

Two threads, two locks. Thread A holds lock 1 and wants lock 2. Thread B holds lock 2 and wants lock 1. Neither can proceed. That needs all four of: mutual exclusion (locks are exclusive), hold and wait (you keep what you have while waiting), no preemption (you cannot be forced to give it up) and circular wait (a cycle of waiting). Break any one to prevent it. The most practical fix is to make every thread acquire locks in the same order, which breaks circular wait.

### A reusable answer shape

For any question: one-sentence definition, then the mechanism, then a failure mode or real example (Linux, a database, a web server), then offer to go deeper. A question about a mutex is stronger if you add that it has an owner and why a semaphore does not.

### How to spot it

- "Process or thread?": do they need separate address spaces, or cheap shared state with locking?
- Program hangs with no CPU use: suspect deadlock or a blocked read.
- Latency high but CPU low: waiting on I/O, locks, or a container CPU throttle.
- "Killed" with exit code 137: the out-of-memory killer.
- Disk full after deleting files: a process still holds them open (`lsof +L1`).
- Load average high with idle CPU: tasks stuck in uninterruptible I/O wait count toward load.
- Interviewers changing one condition ("one CPU?", "quantum of zero?"): they want reasoning, not recall.

## Core idea

### How to answer OS questions

1. **Define** the term in one sentence.
2. **Explain the mechanism** (what the kernel and hardware actually do).
3. **Give the trade-off or failure mode** and a concrete example.
4. **Offer to go deeper**; interviewers often follow with "what happens if...?".

### 1. Basics and system calls

**What does an operating system do?** It manages hardware and shares it safely among programs: CPU scheduling, memory management, file systems and storage, device I/O, protection and security, plus abstractions (processes, files, sockets). See [[what-is-an-os]].

**Kernel space versus user space?** The CPU has privilege levels. The kernel runs in privileged mode and can touch hardware and all memory; applications run unprivileged and ask the kernel for services through **system calls**. This protects the system from buggy or malicious programs.

**What happens on a system call?** The program executes a trap instruction (`syscall` on x86-64). The CPU switches to kernel mode, jumps to the kernel's entry point, which saves registers, validates arguments, runs the handler (for example `read`), and returns with `sysret`. A syscall costs hundreds of nanoseconds, more than a function call, because of the mode switch and side-channel mitigations. See [[system-calls]].

**Monolithic kernel vs microkernel vs hybrid?** Monolithic (Linux): all services (scheduler, memory, file systems, drivers) run in kernel space; fast, but a driver bug can crash everything. Microkernel (Minix, seL4, QNX): only minimal services in the kernel, everything else as user-space servers with IPC; safer and modular, slower on message passing. Hybrid (Windows NT, macOS XNU): a mix. Loadable modules give monolithic kernels some flexibility.

### 2. Processes and threads

**Process vs thread?** A **process** is a running program with its own virtual address space, file descriptor table and resources. A **thread** is a schedulable unit of execution inside a process; threads share the address space (code, heap, globals, open files) but have their own stack, registers and thread-local storage. Thread creation and switching are cheaper, but shared memory demands synchronization. See [[processes]] and [[threads]].

**What is in a PCB (process control block)?** PID, state, saved registers and program counter, scheduling info (priority, accounting), memory-management info (page table pointer), open files, credentials, parent and children.

**Process states?** New, ready, running, waiting (blocked), terminated; Linux adds sleeping variants (interruptible and uninterruptible `D`), stopped (`T`) and zombie (`Z`).

**What do `fork`, `exec` and `wait` do?** `fork()` duplicates the process (copy-on-write pages) and returns 0 in the child and the child's PID in the parent. `exec()` replaces the current program image with a new one. `wait()` lets the parent collect the child's exit status. Shells fork, exec, and wait.

**Zombie vs orphan?** A **zombie** has exited but its parent has not called `wait`, so its PCB entry remains (it uses no memory but holds a PID). An **orphan** is a live process whose parent died; `init` (PID 1) adopts it. Fix zombies by reaping children or handling `SIGCHLD`.

**Context switch: what is saved, and why is it expensive?** Registers, program counter and stack pointer are saved to the PCB, and another's are restored; switching processes also changes the address space (TLB flush or tagging), and the new process finds cold caches. Direct cost is about microseconds; indirect cache and TLB warm-up costs are often larger.

**User-level vs kernel-level threads; mapping models?** Kernel threads are scheduled by the OS (Linux, Windows). User-level threads are scheduled by a runtime (Go goroutines, green threads) and are multiplexed onto kernel threads (M:N). 1:1 is simple and uses multiple cores; M:N is lighter but needs runtime cooperation for blocking calls.

### 3. CPU scheduling

**Goals and metrics?** CPU utilisation, throughput, turnaround time, waiting time, response time, fairness. Interactive systems favour response time; batch favours throughput.

| Algorithm | Preemptive? | Idea | Weakness |
| --- | --- | --- | --- |
| FCFS | No | First come first served | **Convoy effect**: short jobs wait behind a long one |
| SJF | No | Shortest job first; optimal average waiting time | Needs burst prediction; starves long jobs |
| SRTF | Yes | Preemptive SJF | Same starvation, overhead |
| Round Robin | Yes | Fixed time quantum, cycle through | Quantum too small = switch overhead; too large = FCFS |
| Priority | Either | Highest priority first | **Starvation**, fixed with **aging** |
| MLFQ | Yes | Multiple queues, jobs move by behaviour | Tuning; gaming |
| Linux CFS / EEVDF | Yes | Fair share by virtual runtime (CFS until 6.5, EEVDF from 6.6) | Complexity; latency tuning |

**What is starvation and how do you fix it?** A process never gets the resource; aging gradually raises priority of waiting processes. **Priority inversion?** A high-priority task waits for a lock held by a low-priority task that a medium-priority task keeps preempting; fix with **priority inheritance** (Mars Pathfinder, 1997). See [[cpu-scheduling]].

### 4. Synchronization

**What is a race condition and a critical section?** A race condition is when the result depends on the unpredictable interleaving of threads accessing shared data. A **critical section** is code touching shared data that must not run concurrently. A correct solution needs **mutual exclusion, progress and bounded waiting**.

**Mutex vs semaphore vs monitor?** A **mutex** is a lock with ownership: only the locker unlocks. A **semaphore** is a counter with `wait`/`signal`; counting semaphores limit access to N resources, binary semaphores resemble locks but have no owner and can signal across threads. A **monitor** bundles data, a lock and condition variables (Java `synchronized` plus `wait/notify`). See [[synchronization]].

**Spinlock vs blocking lock?** A spinlock busy-waits and suits very short critical sections on multiple cores (kernel code, no sleeping allowed); a blocking mutex puts the thread to sleep, which costs a context switch but saves CPU. Adaptive/hybrid locks spin briefly, then sleep (futex on Linux).

**Why do condition variables use a `while` loop?** **Spurious wakeups** and stolen wakeups mean the predicate may be false again when the thread runs, so recheck it in a loop.

**What is a lost wakeup?** A signal sent before the waiter starts waiting is missed; avoid by holding the mutex while checking and waiting on the condition.

**Atomic operations and compare-and-swap?** Hardware instructions (`CAS`, `fetch_add`) that read-modify-write indivisibly; the basis of lock-free structures. Beware the **ABA problem**.

**Classic problems?** Producer-consumer (bounded buffer), readers-writers, dining philosophers. See [[classic-sync-problems]].

### 5. Deadlocks

**Four Coffman conditions?** Mutual exclusion, hold and wait, no preemption, circular wait. All four must hold for deadlock.

**Handling strategies?**

| Strategy | How | Example |
| --- | --- | --- |
| Prevention | Break one condition | Lock ordering (breaks circular wait); acquire all locks at once (breaks hold-and-wait) |
| Avoidance | Grant only if the state stays **safe** | Banker's algorithm |
| Detection and recovery | Build a wait-for graph, find cycles, kill or roll back | Databases abort a victim transaction |
| Ignore (ostrich) | Rare, reboot | Many general-purpose OSes |

**Deadlock vs livelock vs starvation?** Deadlock: nobody progresses and all wait. Livelock: threads keep changing state in response to each other without progress. Starvation: one thread is perpetually denied. See [[deadlocks]].

### 6. Memory management

**What is virtual memory?** Each process sees a private, contiguous address space; the MMU translates **virtual** to **physical** addresses using page tables, so memory can be isolated, shared, over-committed and partly stored on disk. See [[memory-management]].

**Paging vs segmentation?** Paging divides memory into fixed-size pages (4 KB) and frames, eliminating external fragmentation (some **internal** fragmentation remains). Segmentation uses variable-size logical units (code, stack) and suffers external fragmentation. Modern x86-64 uses paging with flat segments.

**What is a TLB?** A small cache of recent page-table translations. A **TLB hit** avoids walking the multi-level page table (4 or 5 memory accesses). Context switches may flush it unless entries are tagged (ASID/PCID).

**Page fault: what happens?** The CPU traps to the kernel; if the address is valid but the page is not present (first touch, swapped out, file-backed) the kernel allocates or loads a frame, updates the page table and restarts the instruction. If the address is invalid, the process gets `SIGSEGV`. **Minor fault**: no disk I/O. **Major fault**: disk read.

**Page replacement algorithms?** FIFO (suffers **Belady's anomaly**: more frames, more faults), Optimal (theoretical benchmark), LRU, Clock/second chance (practical approximation), LFU, working set. See [[page-replacement]].

**Thrashing?** The system spends more time swapping pages than executing because the combined working sets exceed RAM; fix by adding memory, reducing multiprogramming or using working-set control.

**Stack vs heap?** The stack holds call frames and locals, grows automatically, and is fast, with a fixed limit (`ulimit -s`, typically 8 MB). The heap is dynamically allocated through `malloc`/`new`, lives until freed, and can fragment. See [[memory-allocation]].

**What is copy-on-write?** Parent and child share pages marked read-only after `fork`; a write triggers a page fault and the kernel copies that single page. It makes `fork` cheap.

**What is the OOM killer?** When memory and swap are exhausted, Linux selects a process by `oom_score` and kills it (also per cgroup limits in containers).

**Internal vs external fragmentation?** Internal: wasted space inside an allocated unit (a 4 KB page for 1 byte). External: free space exists but not contiguous.

### 7. Hardware and caches

**Why are caches fast and what is locality?** Small SRAM close to the CPU keeps recently and nearby-used data (temporal and spatial locality), hiding DRAM latency of around 100 ns versus about 1 ns for L1. **False sharing?** Two threads write different variables on one 64-byte cache line, causing coherence traffic. See [[cpu-caches-memory-hierarchy]].

### 8. File systems and storage

**What is an inode?** The metadata structure for a file (owner, mode, size, timestamps, block pointers) without its name. **Hard vs soft link?** Hard: another name for the same inode, same file system only; soft: a file holding a path. See [[file-systems]].

**What does journaling do?** Logs changes before applying them so the file system recovers quickly and consistently after a crash. **fsync?** Forces data to stable storage; `write()` only reaches the page cache.

**RAID levels?** 0 stripe, 1 mirror, 5 single parity, 6 double parity, 10 stripe of mirrors; none replace backups. See [[storage-devices]].

**HDD vs SSD?** HDD latency is dominated by seek and rotation (ms), so sequential access is far faster than random; SSDs have microsecond random reads, erase-before-write constraints, wear and garbage collection.

### 9. I/O and concurrency models

**Blocking vs non-blocking vs async I/O?** Blocking waits; non-blocking returns `EAGAIN`; async lets the kernel complete the work and notify. **select vs poll vs epoll?** select/poll scan all fds each call (O(n)); epoll keeps an in-kernel interest list and returns only ready fds. **What is the C10K problem?** Serving 10,000 concurrent connections; solved with event loops or lightweight threads instead of thread-per-connection. See [[io-models]].

**Interrupts vs polling?** An **interrupt** is a hardware signal that makes the CPU run a handler; polling repeatedly checks device status. Interrupts suit infrequent events; polling (or NAPI, hybrid) suits very high rates. **DMA** lets devices copy data to memory without the CPU.

### 10. IPC

**IPC mechanisms?** Pipes and named pipes (FIFOs), Unix domain sockets, TCP sockets, shared memory, message queues, signals, memory-mapped files, semaphores. Shared memory is fastest (no copy) but needs synchronization; pipes and sockets are simpler. See [[ipc]].

### 11. Containers and virtualization

**Container vs VM?** A container is an isolated process using namespaces and cgroups on a shared kernel; a VM runs a full guest OS on a hypervisor. See [[containers-under-the-hood]].

**What are namespaces and cgroups?** Namespaces isolate what a process sees (PID, network, mount, user...); cgroups limit and account for resources (CPU, memory, I/O, PIDs).

### 12. Linux practice questions

| Question | Short answer |
| --- | --- |
| Find which process uses port 8080 | `ss -ltnp 'sport = :8080'` or `lsof -i :8080` |
| Why is load average high but CPU idle? | Load counts runnable plus uninterruptible (`D`) tasks, so I/O waits count |
| See open files of a process | `ls -l /proc/<pid>/fd`, `lsof -p <pid>` |
| Why is my process in `D` state? | Waiting on uninterruptible I/O (disk, NFS); cannot be killed until it returns |
| Disk shows 100% but files are deleted | A process still holds them open (`lsof +L1`) |
| Check memory by process | `ps aux --sort=-rss`, `/proc/<pid>/smaps`; "available" in `free -h` is what matters |
| Trace system calls | `strace -p <pid>`, `strace -c` for a summary |
| Why does `kill -9` not work? | Process in `D` state, or zombie (kill the parent / reap it) |

### Rapid-fire comparison table

| Pair | Key difference |
| --- | --- |
| Process vs thread | Separate vs shared address space |
| Mutex vs semaphore | Owned lock vs signalling counter |
| Paging vs segmentation | Fixed vs variable size units |
| Deadlock vs starvation | Circular waiting vs perpetual denial |
| Preemptive vs cooperative | Kernel can take the CPU vs the task yields voluntarily |
| Hard vs soft link | Same inode vs path pointer |
| Interrupt vs trap vs exception | Async from hardware vs deliberate (syscall) vs fault (page fault, divide by zero) |
| Minor vs major page fault | No disk I/O vs disk I/O |
| Reactor vs proactor | Notify when ready vs notify when done |
| Container vs VM | Shared kernel vs separate kernel |

## Example

### A model answer with the three-layer structure

Question: "What happens when you type `ls` in a shell?"

1. **Shell** parses the line and calls `fork()` to create a child process (copy-on-write address space).
2. The child calls `execve("/bin/ls", ...)`: the kernel loads the ELF binary, sets up a fresh address space with stack and heap, maps shared libraries via the dynamic linker.
3. The parent calls `wait4()` and blocks (state: waiting).
4. `ls` calls `openat`, `getdents64`, `write` (system calls) to list the directory through the VFS and dentry/inode caches, writing to file descriptor 1 (a terminal or pipe).
5. On `exit_group`, the kernel frees memory, closes files, sends `SIGCHLD`; the parent's `wait` returns and the shell prints the prompt.

Follow-ups to expect: "where does the page cache come in?" (the directory blocks are read through it), "what if the binary is not found?" (the shell searches `$PATH`; `execve` fails with `ENOENT`).

```bash
$ strace -f -e trace=execve,openat,getdents64,write ls 2>&1 | head -6
execve("/usr/bin/ls", ["ls"], ...) = 0
openat(AT_FDCWD, "/lib/x86_64-linux-gnu/libselinux.so.1", O_RDONLY|O_CLOEXEC) = 3
openat(AT_FDCWD, ".", O_RDONLY|O_NONBLOCK|O_CLOEXEC|O_DIRECTORY) = 3
getdents64(3, ..., 32768) = 120
write(1, "file1  file2\n", 13) = 13
```

(Output abbreviated and illustrative.)

### A worked scheduling calculation

Processes P1 (burst 6), P2 (burst 2), P3 (burst 4), all arriving at t=0.

- FCFS (P1, P2, P3): waits are 0, 6, 8, average **4.67**.
- SJF (P2, P3, P1): waits are 0, 2, 6, average **2.67**.
- Round robin, quantum 2: order P1, P2, P3, P1, P3, P1. Completion: P2 at 4, P3 at 10, P1 at 12. Waiting = completion minus burst: P1 6, P2 2, P3 6, average **4.67**.

Interviewers like seeing that SJF minimises average waiting, and that round robin trades it for better response time.

```mermaid
flowchart LR
  Q["Question"] --> D["Define"]
  D --> M["Mechanism"]
  M --> T["Trade-off or example"]
  T --> F["Invite follow-up"]
```

## Pitfalls

- Reciting definitions with no mechanism. "A semaphore is a counter" is incomplete without `wait`/`signal` semantics and an example.
- Mixing up concurrency (interleaving) and parallelism (simultaneous execution on multiple cores).
- Saying threads "run faster" than processes. They are cheaper to create and share memory, which also makes them harder to get right.
- Claiming Linux has "no deadlocks" or that mutexes solve all races; ordering, memory visibility and lock granularity still matter.
- Confusing virtual memory with swap. Virtual memory is the address translation abstraction; swap is one backing store.
- Mixing up trap, interrupt and exception, or calling every kill signal catchable (`SIGKILL` and `SIGSTOP` cannot be caught).
- Quoting outdated facts: Linux CFS was replaced by EEVDF as the default scheduler in 6.6, and cgroups v2 is the default in modern distributions.
- Not asking clarifying questions in design-style OS questions ("is this multi-core? real-time? what is the workload?").

> **Note:** Interviewers care about reasoning under changed conditions ("what if there were one CPU?", "what if the quantum were zero?"). Practising modifications of each answer is more valuable than memorising text.

## Revision questions

<details>
<summary>Explain the difference between a process and a thread and when you would use each.</summary>

A process has its own address space and resources; threads in a process share the address space but have separate stacks and registers. Use processes for isolation and fault containment (browser tabs, workers), threads for cheap concurrency that shares state, and be ready to discuss synchronization costs and the GIL or event-loop alternatives.

</details>

<details>
<summary>What are the four conditions for deadlock, and how would you prevent each in practice?</summary>

Mutual exclusion, hold and wait, no preemption, circular wait. In practice you break circular wait with a global lock ordering, break hold-and-wait by acquiring all locks together or using try-lock with back-off, and allow preemption through timeouts. Databases instead detect cycles and abort a victim.

</details>

<details>
<summary>Walk through what happens on a page fault.</summary>

The MMU finds the page not present or the access not permitted, and traps to the kernel. The kernel checks the faulting address against the process's memory regions. If valid, it finds a free frame (evicting one via page replacement if needed), loads data from swap or file or zero-fills, updates the page table and TLB, and restarts the instruction. If invalid, it sends SIGSEGV.

</details>

<details>
<summary>How would you debug a server that has high latency, but CPU usage is low?</summary>

Look for waiting rather than computing: check I/O wait and disk latency (`iostat -x`), processes in D state, memory pressure and swapping (`vmstat`, `free`), lock contention and thread states (stack dumps, `perf`, `strace -c`), network and connection pool saturation (`ss`), and cgroup CPU throttling (`cpu.stat`). Load average includes uninterruptible waits, so it can be high with idle CPUs.

</details>

<details>
<summary>Why can a successful write() still lose data on a power failure, and what is the fix?</summary>

write() only copies data into the kernel's page cache. The kernel flushes it later, and drives may also cache it. Call fsync or fdatasync (and fsync the directory for new files), or use O_DSYNC, and use atomic rename for replacing files.

</details>

<details>
<summary>How do containers achieve isolation, and what are its limits?</summary>

Namespaces isolate views of PIDs, mounts, network, users and more; cgroups limit resources; capabilities, seccomp and LSMs restrict privileges. Because all containers share one kernel, a kernel vulnerability or privileged misconfiguration can break isolation, so untrusted workloads need VMs, microVMs or gVisor.

</details>

## Related

- [[what-is-an-os]] and [[system-calls]] for the foundations
- [[processes]], [[threads]] and [[cpu-scheduling]] for the first third of most interviews
- [[synchronization]], [[deadlocks]] and [[classic-sync-problems]] for concurrency questions
- [[memory-management]], [[page-replacement]] and [[memory-allocation]] for memory questions
- [[file-systems]], [[storage-devices]] and [[io-models]] for storage and I/O
- [[containers-under-the-hood]] for modern infrastructure questions
- [[dsa/dsa-interview-patterns]] and [[software-engineering/swe-interview-prep]] for the other interview rounds
