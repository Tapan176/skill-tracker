---
title: "System calls and kernel mode"
summary: "How a program asks the kernel for work: privilege rings, the syscall instruction path, libc wrappers, categories of syscalls, strace, the vDSO fast path, and what a syscall really costs."
parent: what-is-an-os
order: 10
level: intermediate
tags: [os, syscalls, linux, performance]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man2/syscalls.2.html
  - https://man7.org/linux/man-pages/man7/vdso.7.html
  - https://man7.org/linux/man-pages/man1/strace.1.html
  - https://docs.kernel.org/arch/x86/entry_64.html
  - https://docs.kernel.org/arch/x86/pti.html
---

## TL;DR

A **system call (syscall)** is the only legitimate way for a user-space program to ask the kernel to do something privileged: read a file, allocate memory, create a process, send a packet. On x86-64 Linux the program loads a syscall number and arguments into registers and executes the `syscall` instruction; the CPU jumps into the kernel at a fixed entry point, the kernel does the work and returns with `sysret`. A syscall costs on the order of a hundred nanoseconds to a few microseconds, so high-performance code reduces how many it makes (batching, buffering, `io_uring`, the **vDSO**).

## Explained simply

### The problem, before any jargon

Many programs run on one computer at the same time, and they share the same disk, network card and memory. If any program could talk to the hardware directly, one buggy or malicious program could overwrite another program's memory, read files it has no right to, or crash the whole machine.

So the CPU itself enforces a split. Ordinary programs run in a restricted state where they physically cannot touch hardware or other programs' memory. Only the **kernel**, the core of the operating system, runs with full power. That raises an obvious question: how does your program open a file or send a network packet at all? It has to ask the kernel, through a narrow, controlled doorway. Each such request is a **system call** (syscall).

### The picture to keep in your head

Think of a **bank with a teller window**.

- The lobby is **user mode** (on x86 CPUs, **ring 3**). Your program lives here. It can do anything that only involves its own memory: arithmetic, loops, building strings.
- The vault is the hardware and the kernel's own memory. Only staff behind the counter can enter. That is **kernel mode** (**ring 0**). If a program in the lobby tries a forbidden instruction or touches kernel memory, the CPU raises an alarm and the kernel usually kills it (a segmentation fault).
- To get something from the vault you fill in a **numbered request slip**: the **syscall number** says what you want (on x86-64 Linux, 0 means `read`, 1 means `write`, 60 means `exit`) and the rest of the slip holds the **arguments** (which file, where to put the data, how much).
- You pass the slip through the window by executing a special CPU instruction, `syscall` on x86-64. The window is the only way in, and it always leads to the same fixed kernel entry point.
- The teller, the kernel, **checks everything** before acting: is this a real file you opened, does the memory address you gave really belong to you, are you allowed to do this?
- The result comes back through the window: a number of bytes, or an error code.
- Most people never fill slips by hand. A helper at the desk, the **C library (libc)**, offers friendly functions like `read()` and `printf()` and fills in the slips for you. These helpers are called **wrappers**.

### Step by step: what happens when you call `read()`

Your program wants up to 100 bytes from a file it already opened, which the kernel identified as file descriptor 3 (a **file descriptor** is just a small number naming an open file).

1. **Your code calls the libc wrapper** `read(3, buf, 100)`. Ordinary function call, still in the lobby.
2. **The wrapper fills in the slip** by loading CPU registers:

| register | value | meaning |
| --- | --- | --- |
| `rax` | 0 | syscall number for `read` |
| `rdi` | 3 | file descriptor |
| `rsi` | address of `buf` | where to put the data |
| `rdx` | 100 | maximum bytes |

3. **The wrapper executes `syscall`.** The CPU saves where to come back to, switches to ring 0, and jumps to the kernel's entry point. This switch is called a **mode switch**.
4. **The kernel moves onto its own stack** (each thread has a private kernel stack), saves your registers, and looks up entry 0 in its table of handlers: the `read` handler.
5. **The handler validates.** Is 3 an open file for this process? Does `buf` point into this program's memory, not the kernel's? If anything is wrong it prepares an error instead.
6. **The handler does the work.** If the file data is already cached in memory, it copies, say, 42 bytes into `buf` (the file only had 42 left). If the data must come from disk, the thread is put to sleep and the CPU runs another program until the disk answers. That is called **blocking**.
7. **The kernel returns** with the instruction `sysret`: back to ring 3, with 42 in `rax`.
8. **The wrapper hands back 42.** If the kernel had returned an error (a negative code such as "no such file"), the wrapper would return -1 and store the reason in a variable called `errno`.

Notice that 42 is less than the 100 you asked for. That is a **short read**, and it is normal, especially for pipes and network sockets. Correct code loops until it has what it needs.

### Why syscalls are slow, and what people do about it

Each trip through the window costs far more than a normal function call: the mode switch, saving registers, security checks, and, on CPUs that need protection against the 2018 Meltdown flaw, switching page tables. The kernel's code also pushes your data out of the CPU's fast caches. A trivial syscall costs roughly 50 to 300 nanoseconds on a modern x86 machine, and several times that with heavy mitigations (illustrative; measure your own hardware). A function call costs a nanosecond or two.

That adds up. Writing 200,000 bytes one byte at a time means 200,000 trips. Writing them in one call means one. So high-performance code makes fewer, bigger requests:

- **Buffering**: collect small writes in memory and send them together (this is what `printf` and Go's `bufio` do).
- **Batching**: one call that handles many items, such as `writev` or `sendmmsg`.
- **Asynchronous submission**: `io_uring` lets a program queue many operations through shared memory.

### The clock on the lobby wall

Some requests only read harmless information, such as the current time. Going through the window for that would be wasteful. So the kernel maps a tiny read-only library into every program, the **vDSO** (virtual dynamic shared object), plus a data page the kernel keeps updated. Calling `clock_gettime` reads that page directly in user mode, with no mode switch, in tens of nanoseconds. It is like a clock on the lobby wall.

### Watching the slips go by

The tool `strace` prints every syscall a program makes, with arguments and results. Even `ls` makes around a hundred, mostly loading shared libraries at start-up. `strace -c` gives a summary table, `-f` follows child processes, and `-e trace=file` or `-e trace=network` filters. It slows the target a lot, so lighter tools such as `perf trace` or eBPF are preferred on busy production machines.

### Where you will meet this

- A program hangs: `strace -p PID` shows which syscall it is stuck in (waiting on `connect`, `read` from a pipe, or `futex`, a lock).
- A program is slow on lots of tiny reads or writes: count syscalls and add buffering.
- Errors like `ENOENT`, `EACCES`, `EINTR` or `EAGAIN` are syscall error codes surfacing through your language.
- Containers use **seccomp** filters to block risky syscalls, so a program may fail with "operation not permitted" inside Docker but not outside.
- Interview questions like "what happens when you call `read()`?" or "why is a syscall slower than a function call?".

## Core idea

### Privilege levels

x86 CPUs define four **protection rings** (0 to 3). Operating systems use only two: **ring 0** (kernel mode, full privilege) and **ring 3** (user mode, restricted). ARM calls them **exception levels** (EL0 for apps, EL1 for the kernel, EL2 for hypervisors, EL3 for secure monitor), RISC-V uses **U/S/M modes**. Newer x86 virtualization adds a "ring -1" (VMX root mode) where the hypervisor runs, which is why people say hypervisors run below the kernel.

In user mode the CPU refuses privileged instructions (`hlt`, `lgdt`, writing control registers, `in`/`out` port I/O) and any access to kernel memory. A violation raises an exception and the kernel typically kills the process (a segmentation fault, `SIGSEGV`).

### Why system calls are needed

A user program cannot touch the disk, network card or page tables directly. It must ask the kernel, and the kernel must not trust the request. The syscall interface is therefore a **narrow, validated gate**: a fixed table of numbered entry points (a few hundred on x86-64 Linux, growing with each kernel release; see `man 2 syscalls`).

### The path of a syscall on x86-64 Linux

```mermaid
sequenceDiagram
  participant App as User code
  participant Libc as libc wrapper
  participant CPU
  participant K as Kernel entry
  participant H as sys_read handler
  App->>Libc: read(fd, buf, n)
  Libc->>CPU: rax=0 (read), rdi, rsi, rdx, then syscall
  CPU->>K: Switch to ring 0, jump to entry_SYSCALL_64
  K->>K: Save registers, switch to kernel stack
  K->>H: Dispatch via sys_call_table[rax]
  H->>H: Validate fd and pointers, do the work
  H-->>K: Return value or -errno
  K->>CPU: Restore registers, sysret
  CPU-->>Libc: Back in ring 3, result in rax
  Libc-->>App: Return n, or -1 and set errno
```

Step by step:

1. The program calls a **libc wrapper** such as `read()`. Wrappers exist so you do not write assembly; they also handle `errno`.
2. The wrapper places the **syscall number** in `rax` (0 = `read`, 1 = `write`, 2 = `open`, 60 = `exit` on x86-64) and up to six arguments in `rdi, rsi, rdx, r10, r8, r9`. (The calling convention differs from the normal C ABI: the 4th argument is `r10`, not `rcx`, because `syscall` clobbers `rcx` and `r11`.)
3. The `syscall` instruction saves the return address in `rcx` and flags in `r11`, switches to ring 0 and jumps to the address stored in a model-specific register (`MSR_LSTAR`), which is the kernel entry `entry_SYSCALL_64`.
4. The kernel switches to the current thread's **kernel stack** (each thread has its own, 16 KiB on x86-64), saves user registers, and indexes the syscall table with `rax`.
5. The handler **validates** everything: is the file descriptor valid, does the user pointer really point to user memory (`copy_from_user` and `copy_to_user` check and handle faults), does the caller have permission.
6. The result (or a negative errno such as `-ENOENT`) goes back in `rax`. The kernel executes `sysret` (or `iret` on a slow path), returning to ring 3. libc converts a negative result into `-1` with `errno` set.

Older mechanisms: 32-bit x86 used `int 0x80` (a software interrupt) and then `sysenter`; ARM64 uses `svc #0`. All do the same job: a controlled mode switch.

### Categories of system calls

| Category | Examples (Linux) | Purpose |
| --- | --- | --- |
| Process control | `fork`, `clone`, `execve`, `exit_group`, `wait4`, `kill` | Create, run, end, signal processes |
| File management | `open`, `openat`, `read`, `write`, `close`, `lseek`, `stat`, `fsync` | Files and directories |
| Memory | `brk`, `mmap`, `munmap`, `mprotect`, `madvise` | Grow heap, map files and anonymous memory |
| Device management | `ioctl`, `read`/`write` on `/dev` | Control devices |
| Information | `getpid`, `uname`, `clock_gettime`, `sysinfo` | Query system state |
| Communication | `pipe`, `socket`, `connect`, `send`, `recv`, `shmget`, `mq_open` | IPC and networking (see [[ipc]]) |
| Synchronization | `futex`, `semop` | Block and wake threads (see [[synchronization]]) |
| Event waiting | `epoll_wait`, `poll`, `io_uring_enter` | Wait for I/O (see [[io-models]]) |
| Security and isolation | `setuid`, `prctl`, `seccomp`, `unshare`, `setns` | Privileges, sandboxes (see [[containers-under-the-hood]]) |

### Wrappers, `syscall(2)` and the C library

You almost never invoke the raw instruction. Instead:

- **Thin wrappers**: `read`, `write`, `getpid` map one-to-one.
- **Thick wrappers**: `fopen`, `printf`, `malloc` are libc functions that may make zero, one or many syscalls. `printf` buffers in user space and calls `write` only when the buffer flushes. `malloc` calls `brk` or `mmap` only when it needs more memory from the kernel (see [[memory-allocation]]).
- **Version differences**: glibc `fork()` actually calls `clone`; `open()` calls `openat`.
- The generic `syscall(SYS_xxx, ...)` function lets you call syscalls that have no wrapper yet.

Other languages sit on top: Python's `os.read`, Go's `syscall` package and runtime (Go on Linux calls syscalls directly without libc), Node's libuv, Rust's `libc` crate. On Windows the stable API is `ntdll`/Win32, not raw syscall numbers, because numbers change between releases. Linux, by contrast, promises **a stable syscall ABI** to user space ("we do not break userspace").

### Return values and errors

A failed syscall returns a negative errno internally; libc sets the global (thread-local) `errno` and returns -1. Common ones: `ENOENT` (no such file), `EACCES` (permission), `EINTR` (interrupted by a signal; you must retry), `EAGAIN` (non-blocking operation would block), `EPIPE`, `ENOMEM`. Always check return values; `read` may return fewer bytes than requested (a **short read**), which is normal for pipes and sockets.

### Blocking and the scheduler

Many syscalls **block**: `read` on an empty socket, `wait`, `futex`. The kernel marks the thread as sleeping, removes it from the run queue and runs another thread (see [[cpu-scheduling]]). When the data arrives, an interrupt wakes the thread. Syscalls are thus both a protection gate and the main place where threads yield the CPU.

### Observing syscalls: strace and friends

`strace` uses the `ptrace` syscall to stop the tracee at every syscall entry and exit and print it. It is invaluable for "why does this program hang / fail to find a config file / open so many sockets?" It slows the target heavily (often 2 to 10 times or more), so avoid it on hot production processes.

Useful flags: `-f` follow forks/threads, `-e trace=network` or `-e trace=file` filter by category, `-c` summary table of counts and times, `-T` time spent in each call, `-tt` timestamps, `-p PID` attach. Lower-overhead alternatives: `perf trace`, `bpftrace`, `bcc`/`eBPF` tools, `ltrace` (library calls, not syscalls). On macOS use `dtruss`; on Windows use Process Monitor or ETW.

### vDSO: syscalls without the syscall

Some "syscalls" only read data the kernel can safely expose read-only, like the current time. Entering the kernel for that is wasteful. The **vDSO** (virtual dynamic shared object) is a small shared library the kernel maps into every process. Functions like `clock_gettime`, `gettimeofday`, `time` and `getcpu` execute entirely in user space by reading a kernel-maintained data page (`vvar`), with no mode switch. That is why `clock_gettime(CLOCK_MONOTONIC)` costs tens of nanoseconds while `getpid` (a real syscall on modern glibc) costs far more. You can see it in `/proc/self/maps` as `[vdso]` and `[vvar]`. (The older **vsyscall** page is a legacy, mostly disabled mechanism.) Caveat: on some virtualized setups the clock source (for example Xen or a misconfigured VM) may force a real syscall.

### What does a syscall cost?

Components:

- **Mode switch** itself: tens of cycles for `syscall`/`sysret`.
- **Entry/exit work**: saving registers, auditing, seccomp filters, tracing hooks.
- **Mitigations**: after the Meltdown and Spectre disclosures (2018), kernels added **KPTI** (kernel page-table isolation; separate page tables for user and kernel, so entering the kernel may swap CR3 and flush parts of the **TLB**; see [[memory-management]]) and indirect-branch mitigations. Newer CPUs with hardware fixes need less. Cost depends on CPU and kernel config.
- **Cache and TLB pollution**: kernel code evicts user data from L1/L2, hurting the work after the call (see [[cpu-caches-memory-hierarchy]]).
- **The work itself**: a `read` of cached data is a memory copy; a `read` that misses goes to disk.

Rule of thumb (illustrative, hardware dependent): a trivial syscall like `getppid` costs roughly 50 to 300 ns on modern x86 without heavy mitigations and can be several times that with them; a context switch caused by a blocking call costs more (see [[threads]]). Measure on your own machine.

Ways to cut syscall overhead:

| Technique | How it helps | Example |
| --- | --- | --- |
| Buffering | Many small writes become one | `BufferedWriter`, libc `stdio`, `bufio` in Go |
| Batching | One call handles many items | `writev`/`readv`, `sendmmsg`, `recvmmsg` |
| Avoid the kernel | vDSO | `clock_gettime` |
| Bigger reads | Fewer calls per byte | 64 KiB reads instead of 1 byte |
| Async submission | Submit many operations at once | `io_uring` (shared ring buffers) |
| Zero copy | Skip copying between kernel and user buffers | `sendfile`, `splice`, `mmap` |
| Readiness APIs | One wait covers many sockets | `epoll` |

### Syscalls as a security boundary

Because every privileged action passes the gate, the gate is also a control point:

- **Permission checks** (file modes, capabilities, LSMs such as SELinux and AppArmor).
- **seccomp-bpf**: a process (or container runtime) installs a filter that allows only listed syscalls and kills or errors on the rest. Docker's default profile blocks dozens of risky ones (for example `reboot`, `kexec_load`, `mount` in many setups).
- **Syscall attacks**: kernel bugs in a handler (privilege escalation), time-of-check/time-of-use races on user pointers, and **confused deputy** problems. This is why sandboxes reduce the exposed syscall surface (gVisor even reimplements the Linux syscall interface in user space).

### Interrupts, exceptions and syscalls compared

| Event | Triggered by | Synchronous? | Example | Handler returns to |
| --- | --- | --- | --- | --- |
| System call | Program executes `syscall` | Yes | `read()` | Next instruction |
| Exception (fault) | Faulting instruction | Yes | Page fault, divide by zero | Same instruction (retry) or kill |
| Exception (trap) | Debug or `int3` | Yes | Breakpoint | Next instruction |
| Hardware interrupt | A device or timer | No | NIC packet arrived, timer tick | Interrupted instruction |
| Signal (software) | Kernel to process | Delivered on return to user mode | `SIGINT`, `SIGSEGV` | Handler, then resume |

## Example

### 1. Counting syscalls with strace

```bash
$ strace -c -f ls /usr > /dev/null
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 24.10    0.000120           4        27           mmap
 15.60    0.000078           6        13           openat
 ...
------ ----------- ----------- --------- --------- ----------------
100.00    0.000499           5        98         7 total
```

(Numbers vary.) Even `ls` needs about a hundred syscalls; most of the start-up ones (`mmap`, `openat`, `read`) are the dynamic linker loading shared libraries.

### 2. The cost of small writes: unbuffered vs buffered

```python
import os, time

N = 200_000
fd = os.open("/dev/null", os.O_WRONLY)

t = time.perf_counter()
for _ in range(N):
    os.write(fd, b"x")                    # one syscall per byte
a = time.perf_counter() - t

buf = b"x" * N
t = time.perf_counter()
os.write(fd, buf)                         # one syscall total
b = time.perf_counter() - t

print(f"{N} syscalls: {a:.3f}s, 1 syscall: {b:.6f}s")
```

Typical result on a laptop is roughly 0.05 to 0.15 s for the loop versus microseconds for the single call (illustrative; Python's own loop overhead is part of the first number, but the order-of-magnitude gap is the syscall cost). `strace -c python3 script.py` will show 200,000 `write` calls.

### 3. Calling a syscall directly (Linux x86-64, C)

```c
#define _GNU_SOURCE
#include <unistd.h>
#include <sys/syscall.h>
#include <stdio.h>

int main(void) {
    long pid = syscall(SYS_getpid);          // raw syscall, number 39
    const char msg[] = "hi\n";
    syscall(SYS_write, 1, msg, 3);           // same as write(1, msg, 3)
    printf("pid=%ld\n", pid);
    return 0;
}
```

```bash
$ gcc -o sc sc.c && strace -e trace=getpid,write ./sc
getpid()                                = 41327
write(1, "hi\n", 3hi
)                     = 3
write(1, "pid=41327\n", 10pid=41327
)             = 10
+++ exited with 0 +++
```

### 4. Seeing the vDSO

```bash
$ grep -E "vdso|vvar" /proc/self/maps
7ffd5a3f1000-7ffd5a3f5000 r--p 00000000 00:00 0   [vvar]
7ffd5a3f5000-7ffd5a3f7000 r-xp 00000000 00:00 0   [vdso]

$ strace -e trace=clock_gettime date +%s   # prints no clock_gettime line: it never entered the kernel
1765190400
```

## Pitfalls

- **Assuming a libc call equals one syscall.** `printf` may do none; `fopen` does several. Use `strace` to see reality.
- **Ignoring `EINTR` and short reads/writes.** Signals can interrupt blocking calls and `read`/`write` may transfer fewer bytes than asked. Always loop, or use libraries that do.
- **Unbuffered tiny I/O.** Writing one byte at a time is the classic way to make a program 100x slower than it needs to be.
- **Running `strace` in production on a hot process.** It can slow the target dramatically; prefer `perf trace` or eBPF with low overhead.
- **Forgetting `-f` in strace.** Without it you miss syscalls from child processes and threads.
- **Believing syscall numbers are portable.** They differ by architecture (x86-64 `read` is 0, ARM64 is 63) and OS. Use the symbolic `SYS_*` constants or libc.
- **Thinking the vDSO makes all time calls free.** It only applies to certain clock sources; `CLOCK_REALTIME` and `CLOCK_MONOTONIC` are fast, but unusual clock sources in VMs may fall back to real syscalls.
- **Treating "kernel mode" as "faster"**. Kernel code is not magical; a syscall adds overhead and the work inside still takes time (disk, locks).

> **Note:** Linux's syscall ABI is stable, but the libc and kernel can add wrappers or change which syscall a wrapper uses (`open` to `openat`, `fork` to `clone`). When an interviewer asks "what syscall does X call?", answer with the family and mention the wrapper nuance.

## Revision questions

<details>
<summary>Walk me through what happens when a program calls <code>read()</code> on a file.</summary>

libc places the syscall number and arguments in registers and executes `syscall`. The CPU switches to ring 0 and jumps to the kernel entry point, which saves registers, switches to the kernel stack and dispatches to the `read` handler. The handler validates the file descriptor and user buffer, copies data from the page cache (or blocks while the disk is read, letting the scheduler run other threads), then returns a byte count or negative errno. `sysret` returns to user mode and libc sets `errno` if needed.

</details>

<details>
<summary>Why are system calls more expensive than function calls?</summary>

They change privilege level, save and restore register state, switch stacks, run validation, audit and seccomp hooks, and (with KPTI after Meltdown) may switch page tables and flush TLB entries. They also pollute CPU caches. A function call is a few instructions within the same context. The fix is to make fewer, bigger calls: buffering, `writev`, `sendmmsg`, `epoll`, `io_uring`.

</details>

<details>
<summary>What is the vDSO and which calls benefit?</summary>

The vDSO is a kernel-provided shared object mapped into every process containing user-space implementations of calls like `clock_gettime`, `gettimeofday`, `time` and `getcpu`. They read a kernel-updated shared memory page, avoiding the mode switch entirely, so they cost tens of nanoseconds.

</details>

<details>
<summary>How would you debug a program that hangs at startup without source code?</summary>

Run `strace -f -tt -T ./prog` (or attach with `-p`) and see which syscall it is blocked in: a `connect` to an unreachable host, a `futex` wait (lock), `read` on a pipe nobody writes, or `openat` on a network file system. `-e trace=network` or `file` narrows output. For production use `perf trace` or `bpftrace` to reduce overhead.

</details>

<details>
<summary>What is seccomp and why do container runtimes use it?</summary>

seccomp-bpf lets a process install a filter, written in BPF, that is evaluated on each syscall to allow, deny or kill. Container runtimes apply a default profile that blocks dangerous or rarely needed syscalls, shrinking the kernel attack surface so that a compromised container has fewer ways to exploit kernel bugs.

</details>

<details>
<summary>Difference between an interrupt, an exception and a system call?</summary>

A syscall is a deliberate, synchronous request by the running program. An exception is synchronous too but is caused by an instruction misbehaving or needing help (page fault, divide by zero). An interrupt is asynchronous, raised by hardware (timer, NIC) at any moment. All three transfer control to kernel code through the CPU's interrupt/trap machinery or a dedicated instruction.

</details>

## Related

- [[what-is-an-os]] for kernel vs user space basics
- [[processes]] for fork, exec and wait, which are syscalls
- [[io-models]] for epoll, io_uring and how servers cut syscall counts
- [[memory-management]] for TLB and page-table effects such as KPTI
- [[containers-under-the-hood]] for seccomp and capabilities
- [[cpu-caches-memory-hierarchy]] for cache pollution from mode switches
- [[golang/goroutines-and-channels]] for how Go handles blocking syscalls
- [[nodejs/event-loop]] for libuv and the thread pool behind blocking calls
