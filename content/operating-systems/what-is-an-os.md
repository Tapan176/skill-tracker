---
title: "What an operating system does"
summary: "The operating system is the software that shares hardware between programs and hides its details: kernel vs user space, system calls, monolithic vs microkernel vs hybrid designs, and the boot process."
parent: null
order: 10
level: beginner
tags: [os, kernel, linux, fundamentals]
updated: 2026-12-09
sources:
  - https://pages.cs.wisc.edu/~remzi/OSTEP/intro.pdf
  - https://www.kernel.org/doc/html/latest/admin-guide/index.html
  - https://man7.org/linux/man-pages/man7/boot.7.html
  - https://uefi.org/specifications
  - https://www.kernel.org/doc/html/latest/process/howto.html
---

## TL;DR

An **operating system (OS)** is the software layer between programs and hardware. It does three jobs: **virtualize** hardware (every program believes it owns the CPU and memory), **share** it fairly and safely between programs, and **abstract** it (you open a "file", not a disk sector). The privileged core is the **kernel**; programs run in **user space** and ask the kernel for services through **system calls**.

## Explained simply

### The problem, before any jargon

A bare computer is a pile of hardware: a processor, memory chips, a disk, a network card, a screen. Imagine every program had to drive all of that by itself. Your browser would need code for your exact disk model. Your music player would need to share the processor with the browser by politely taking turns, and one bug or one greedy program could overwrite the other program's memory, or simply never give the processor back. The whole machine would freeze.

The **operating system (OS)** is the software that sits between programs and hardware and fixes this. It does three jobs. It **shares** the hardware safely between many programs. It **virtualizes** it, so every program behaves as if it had the processor and memory all to itself. And it **abstracts** it, so a program says "open the file `notes.txt`" instead of "read sector 81,920 of disk 2".

### The picture to keep in your head

Think of a busy restaurant.

- The **kitchen** is the hardware. It has dangerous equipment: knives, ovens, the freezer. Customers must not walk in and use the stove themselves.
- The **customers** are programs (browser, shell, database). They want food, but they stay in the dining room. The dining room is **user space**, and being there means the processor runs them in **user mode**, where it refuses dangerous instructions and blocks access to memory that is not theirs.
- The **manager** is the **kernel**: the core of the OS, always present, and the only one allowed in the kitchen. The kernel runs in **kernel mode**, where the processor allows everything.
- To get food, a customer writes an order slip and hands it through a hatch. That order slip is a **system call** (syscall): the only official doorway from a program into the kernel. The manager checks the slip ("are you allowed to read that file?"), does the work, and passes back the result.
- A **kitchen timer** rings every few milliseconds whatever is happening. This is the hardware **timer interrupt**. Each ring forces the processor back to the manager, who can decide that one customer has had the stove long enough and serve someone else. Without that timer, a program stuck in an endless loop would keep the processor forever.

Where the analogy is a little off: the kernel is not a separate person. When your program makes a syscall, the *same* thread of execution keeps going, just at higher privilege, running kernel code. It is more like the customer being briefly handed a chef's badge for one supervised task.

### Step by step: what happens when you run `cat /etc/hostname`

`cat` just prints a file. Here is the conversation it has with the kernel (you can watch it yourself with the tool `strace`):

1. `cat` cannot touch the disk, so it makes the syscall `openat("/etc/hostname")`. The processor switches to kernel mode. The kernel checks permissions, finds the file through the file system, and returns the number **3**. That small integer is a **file descriptor**, a ticket meaning "the file you opened".
2. `cat` calls `read(3, buffer, 131072)`, meaning "fill my buffer from ticket 3". The kernel copies the file's contents, `myhost\n`, into the program's memory and returns **7** (seven bytes).
3. `cat` calls `write(1, "myhost\n", 7)`. Descriptor **1** is standard output, which is your terminal. The kernel puts the text on screen and returns 7.
4. `cat` calls `read(3, ...)` again. The kernel returns **0**, which means end of file.
5. `cat` calls `close(3)`. The kernel frees the ticket and returns 0.

| Syscall | Argument that matters | Returned |
| --- | --- | --- |
| `openat` | `/etc/hostname` | 3 (new descriptor) |
| `read` | descriptor 3 | 7 (bytes read) |
| `write` | descriptor 1 | 7 (bytes written) |
| `read` | descriptor 3 | 0 (end of file) |
| `close` | descriptor 3 | 0 (success) |

Five round trips through the hatch, each one a switch from user mode into kernel mode and back. Even a tiny program depends on the kernel for every interaction with the outside world. That idea of treating files, terminals, pipes and network sockets all as numbered descriptors with the same `read` and `write` calls is the Unix motto "**everything is a file**".

### How much belongs in the kitchen: kernel designs

OS designers argue about how much code should run with full kitchen privileges.

- A **monolithic kernel** puts everything in the kitchen: the scheduler, memory manager, file systems, network stack and all device **drivers** (the code that controls specific hardware). Parts talk by ordinary function calls, so it is fast. But a bug in one driver can corrupt the whole kernel and crash the machine. Linux works this way, with **loadable modules** so drivers can be added without rebooting.
- A **microkernel** keeps only the bare minimum in the kitchen (memory spaces, scheduling, message passing). Drivers and file systems run as separate programs outside it and talk by passing messages. If the disk driver crashes, it is restarted like any program. The cost is extra message passing. QNX and seL4 are examples, popular where failure is expensive (cars, aircraft, medical devices).
- A **hybrid kernel** is a compromise: a modular structure, but many services still inside the kernel for speed. Windows and macOS are hybrids.

### How the OS gets started

At power-on there is no OS in memory yet, so a chain of ever larger programs hands over control. Firmware on the motherboard (**UEFI**, the successor of BIOS) checks the hardware and loads a **bootloader** such as GRUB from a special disk partition. The bootloader loads the kernel plus a small temporary file system (the **initramfs**, holding drivers needed to reach the real disk). The kernel sets up memory, scheduling and drivers, mounts the real disk, and starts the first program, **PID 1** (usually systemd on Linux). PID 1 starts every service and eventually the login screen.

### When you will meet this

- Interview questions such as "what is the difference between the kernel and the OS?" (the kernel is the privileged core; the OS also includes libraries, shell and tools).
- `strace` output, where each line is one syscall into the kernel.
- A whole system crash caused by a bad driver, which happens because drivers in a monolithic kernel run with full privilege.
- Choosing a platform: Linux for general servers, a microkernel RTOS when a crash must never take down the device.
- Boot problems, where knowing the chain (firmware, bootloader, kernel, PID 1) tells you which stage failed.

## Core idea

### The problem an OS solves

A bare computer has a CPU, RAM, disks, network cards and other devices. Without an OS, every program would need to know how to drive each device, and any bug in one program could overwrite another program's memory or crash the machine. The OS exists to solve this with three ideas (the framing used in the OSTEP book):

1. **Virtualization.** One physical CPU is made to look like many (processes take turns), and one pool of RAM is made to look like a private, huge address space per process.
2. **Concurrency.** The OS lets many things happen at once and gives tools to coordinate them (see [[threads]] and [[synchronization]]).
3. **Persistence.** Data survives power loss, via **file systems** and drivers (see [[file-systems]]).

Plus the cross-cutting duties: **protection** (one program cannot read or corrupt another or the kernel), **resource management** (CPU time, memory, disk and network bandwidth) and **abstraction** (uniform interfaces over diverse hardware).

### Kernel space and user space

Modern CPUs have at least two **privilege modes**. In **kernel mode** (also called supervisor mode, ring 0 on x86) code may execute any instruction and touch any memory or device. In **user mode** (ring 3) the CPU blocks privileged instructions (such as changing page tables, disabling interrupts, or talking to hardware ports) and restricts memory access to what the OS granted.

- **Kernel**: the always-resident core of the OS. It manages processes, memory, devices, file systems and networking. It runs in kernel mode and its memory is protected from programs.
- **User space**: where applications, libraries (like glibc) and most system software (shells, daemons) run in user mode.
- **System call (syscall)**: the controlled doorway from user mode into the kernel. A program that wants to read a file cannot touch the disk, so it asks the kernel: `read(fd, buf, n)`. The CPU switches to kernel mode, the kernel validates the request, does the work and returns. Details are in [[system-calls]].
- **Interrupt**: a signal from hardware (a timer ticked, a packet arrived, a key was pressed) that makes the CPU stop what it is doing and run a kernel **interrupt handler**. The timer interrupt is how the kernel regains control from a program that never gives up the CPU, which is what makes **preemptive multitasking** possible.
- **Exception / trap**: a synchronous event caused by the running instruction itself, such as divide-by-zero or a **page fault** (see [[page-replacement]]).

```mermaid
flowchart TB
  subgraph US["User space (ring 3)"]
    A["Applications: browser, database, shell"]
    L["Libraries: libc, runtime"]
  end
  subgraph KS["Kernel space (ring 0)"]
    S["System call interface"]
    P["Process and CPU scheduler"]
    M["Memory manager"]
    F["File systems and VFS"]
    N["Network stack"]
    D["Device drivers"]
  end
  H["Hardware: CPU, RAM, disk, NIC"]
  A --> L
  L -->|"syscall"| S
  S --> P
  S --> M
  S --> F
  S --> N
  F --> D
  N --> D
  D --> H
```

### What the kernel manages

| Resource | Kernel subsystem | Key abstraction | Where to learn more |
| --- | --- | --- | --- |
| CPU time | Scheduler | Process / thread | [[processes]], [[cpu-scheduling]] |
| RAM | Memory manager | Virtual address space | [[memory-management]] |
| Persistent storage | VFS + file systems | File, directory | [[file-systems]] |
| Network | Network stack | Socket | [[networking/sockets-and-ports]] |
| Devices | Drivers | Device file (`/dev/...`) | [[io-models]] |
| Isolation | Namespaces, cgroups, permissions | Container, user, capability | [[containers-under-the-hood]] |

A famous Unix idea is that "**everything is a file**": devices, pipes and sockets are all accessed through **file descriptors** (small integers) with the same `read`/`write`/`close` calls. It is not literally true (sockets have extra calls), but it explains why tools compose so well.

### Kernel architectures

How much code should run in kernel mode? That is the central design trade-off.

#### Monolithic kernel

All major OS services (scheduler, memory, file systems, network stack, drivers) live in one big program running in kernel mode and call each other as ordinary function calls.

- **Example**: Linux, traditional Unix (BSDs), most of the kernel of Android.
- **How it works**: a driver bug can corrupt any kernel memory, but calls between subsystems are cheap (no context switch or message passing). Linux adds **loadable kernel modules** (`.ko` files, see `lsmod`) so drivers can be added at runtime without rebooting, which keeps the design flexible even though modules run with full kernel privilege.
- **Use when**: performance matters most and the team can control driver quality.

#### Microkernel

The kernel keeps only the minimum: address spaces, thread scheduling and **IPC** (inter-process communication). File systems, drivers and network stacks run as separate user-space **servers** that talk by messages.

- **Example**: Mach (original), QNX, seL4, MINIX 3, Fuchsia's Zircon (microkernel-like), Redox.
- **How it works**: a crashed driver is just a crashed user process and can be restarted; the small trusted code base is easier to verify formally (seL4 has machine-checked proofs). The cost is more context switches and message copies per operation.
- **Use when**: safety, security or reliability dominate (automotive, avionics, embedded).

#### Hybrid kernel

A pragmatic mix: a microkernel-inspired structure, but many services still run in kernel space for speed.

- **Example**: Windows NT family, macOS/iOS (XNU = Mach microkernel + BSD layer in one address space).
- **Use when**: you want a modular design but cannot pay the full IPC cost.

#### Exokernel and unikernel (research and niche)

- **Exokernel**: the kernel only multiplexes hardware securely; applications link **library OSes** that implement abstractions themselves. Mostly research (MIT).
- **Unikernel**: an application is compiled together with just the OS pieces it needs into one single-address-space image that runs on a hypervisor (MirageOS, Unikraft). Tiny and fast to boot, hard to debug.

#### Layered and modular

Older teaching designs (THE system) stack layers where each uses only the one below. Real systems rarely follow this strictly, but you will see "layered" in textbooks.

| Design | Kernel size | Speed | Fault isolation | Real examples |
| --- | --- | --- | --- | --- |
| Monolithic | Large | Fastest | Weak (one bug can crash all) | Linux, FreeBSD |
| Microkernel | Tiny | Slower (IPC) | Strong | QNX, seL4, MINIX 3 |
| Hybrid | Medium | Fast | Medium | Windows NT, XNU (macOS) |
| Exokernel | Tiny | Fast for custom apps | Strong | Research systems |
| Unikernel | App + libs | Very fast boot | One app per VM | MirageOS, Unikraft |

Since Linus Torvalds and Andrew Tanenbaum debated it in 1992, the practical outcome is: monolithic kernels won on general-purpose servers and desktops, microkernels won where failure is expensive.

### Types of operating systems

OSes are also classified by purpose:

- **General-purpose** (Linux, Windows, macOS): interactive and batch work, time-sharing.
- **Batch**: jobs queued and run without interaction (early mainframes; the idea lives on in HPC schedulers like Slurm).
- **Real-time (RTOS)**: guarantee a response within a deadline. **Hard real-time** (missing a deadline is a failure, e.g. airbag control) vs **soft real-time** (occasional misses tolerated, e.g. video). Examples: FreeRTOS, Zephyr, VxWorks, QNX. Linux has `PREEMPT_RT`, merged into mainline in 6.12.
- **Embedded**: small devices with fixed functions; often an RTOS or stripped-down Linux.
- **Mobile**: Android (Linux kernel) and iOS (XNU), with aggressive power management and app sandboxing.
- **Distributed / cloud**: a layer that makes many machines look like one (Kubernetes is sometimes called a "datacenter OS", but it is not a kernel).
- **Hypervisor**: a "OS for operating systems" that runs virtual machines (KVM, Xen, Hyper-V, ESXi).

### The boot process

How does a powered-off machine become a running OS? Every step hands control to a larger, smarter program.

```mermaid
sequenceDiagram
  participant FW as UEFI firmware
  participant BL as Bootloader
  participant K as Kernel
  participant I as init (PID 1)
  FW->>FW: Power-on self test, init hardware
  FW->>BL: Load from EFI System Partition
  BL->>K: Load kernel and initramfs into RAM
  K->>K: Set up memory, scheduler, drivers
  K->>I: Mount root FS, start PID 1
  I->>I: Start services, login prompt
```

1. **Power-on and firmware.** The CPU starts at a fixed address that maps to firmware stored on the motherboard. Modern PCs use **UEFI** (the successor to legacy **BIOS**). The firmware runs a **POST** (power-on self test), initializes basic hardware and picks a boot device from its boot entries. With **Secure Boot**, the firmware verifies cryptographic signatures on the bootloader and kernel to stop tampering.
2. **Bootloader.** UEFI loads a small program from the **EFI System Partition (ESP)**, a FAT-formatted partition. Common bootloaders: GRUB 2, systemd-boot, Windows Boot Manager. It finds the kernel image, loads it and an **initramfs** (a small temporary root file system containing drivers needed to reach the real disk, such as NVMe, RAID or LUKS decryption) into memory, passes a **kernel command line** (like `root=UUID=... quiet`), and jumps into the kernel.
3. **Kernel initialization.** The kernel switches to protected/long mode if needed, sets up page tables and memory, initializes the scheduler, interrupts, and drivers, then runs code from the initramfs.
4. **Root file system and init.** The kernel mounts the real root file system and starts the first user process, **PID 1**, usually `/sbin/init` which is **systemd** on most distributions. PID 1 starts services (network, logging, SSH, display manager) and is the ancestor of every other process. It also adopts **orphan** processes (see [[processes]]).
5. **Login or service ready.** A login prompt, graphical session or your server application appears.

On ARM, embedded boards and phones the chain is similar but uses different firmware (U-Boot, ARM Trusted Firmware, Android's bootloader).

### Shells, libraries and the "OS" boundary

People say "the OS" and mean different things. The **kernel** is the core. The **distribution** (Ubuntu, Fedora, Debian) bundles a kernel with libc, shell, init system, package manager and utilities. The **C library** (glibc, musl) wraps syscalls into functions like `fopen`. Windows and macOS ship the kernel and system libraries together; on Linux they come from different projects, which is why "GNU/Linux" is sometimes used.

## Example

### Seeing the kernel and user boundary on Linux

```bash
# Kernel version and architecture
$ uname -srm
Linux 6.8.0-45-generic x86_64

# Loaded kernel modules (drivers running inside the monolithic kernel)
$ lsmod | head -3
Module                  Size  Used by
nvme                   57344  3
xfs                  2002944  1

# The first user-space process (PID 1) and what it is
$ ps -p 1 -o pid,comm,args
  PID COMMAND         COMMAND
    1 systemd         /sbin/init splash

# How the kernel was booted: the command line the bootloader passed
$ cat /proc/cmdline
BOOT_IMAGE=/boot/vmlinuz-6.8.0-45-generic root=UUID=<uuid> ro quiet splash

# Everything is a file: kernel info exposed as files in the /proc pseudo file system
$ head -2 /proc/meminfo
MemTotal:       16318472 kB
MemFree:         2201344 kB
```

(Version numbers and sizes will differ on your machine.)

### Watching a program cross into the kernel

```bash
# strace lists every system call a command makes
$ strace -e trace=openat,read,write,close cat /etc/hostname 2>&1 | tail -6
openat(AT_FDCWD, "/etc/hostname", O_RDONLY) = 3
read(3, "myhost\n", 131072)             = 7
write(1, "myhost\n", 7myhost
)                = 7
read(3, "", 131072)                     = 0
close(3)                                = 0
```

A simple `cat` triggers `openat` (get a file descriptor, 3), `read`, `write` to standard output (fd 1) and `close`. Each line is one transition from user mode to kernel mode and back.

### A tiny program that makes syscalls without libc helpers

```c
// hello.c : write(2) directly, then exit
#include <unistd.h>
int main(void) {
    const char msg[] = "hello from user space\n";
    write(1, msg, sizeof msg - 1);   // fd 1 = stdout; kernel does the I/O
    return 0;                        // libc calls exit_group() for us
}
```

```bash
$ gcc -o hello hello.c && ./hello
hello from user space
```

### Choosing a kernel design

Worked scenario: you are building the controller for a medical infusion pump. A driver crash must not stop the pump, and the code must be certifiable. A microkernel RTOS (QNX, seL4-based) fits: the driver runs as an isolated process the kernel can restart, and the small kernel is easier to certify. For a general web server farm where throughput matters and ops tooling is mature, Linux (monolithic) is the pragmatic choice.

## Pitfalls

- **Confusing the OS with the kernel.** The kernel is one part; shells, libc and GUI are user-space. Interviewers like the precise answer.
- **Saying "microkernels are always slower, so they are bad".** They trade speed for isolation; modern L4-family kernels have very cheap IPC, and the cost model changes by workload.
- **Believing a program can run "without" the OS by being fast.** Even `printf` ends in a `write` syscall; only firmware and bare-metal code skip the kernel.
- **Thinking user mode means the program has no power.** A user process can still do heavy damage inside its own address space, and root in user space is "root" because the kernel trusts the user ID, not because the CPU is in kernel mode.
- **Assuming kernel modules are safe because they are loadable.** A module runs in ring 0 with full privilege; a buggy or malicious one can take over the machine.
- **Mixing up BIOS and UEFI terms.** Legacy BIOS reads a 512-byte MBR; UEFI loads executables from an ESP and supports Secure Boot and GPT disks larger than 2 TiB.
- **Treating Android as "not Linux".** Android uses the Linux kernel with a different user space (Bionic libc, ART runtime).

> **Note:** "Kernel mode" is a CPU state, not a separate process. When your process makes a syscall, the same thread of execution continues, now at a higher privilege, running kernel code on a kernel stack. Understanding this removes most confusion about "who runs the kernel".

## Revision questions

<details>
<summary>What is the difference between kernel space and user space, and why does it exist?</summary>

Kernel space runs in the CPU's privileged mode (ring 0) and can access all memory and devices; user space runs unprivileged (ring 3) with restricted memory. The split provides protection: a buggy application cannot corrupt other programs or the kernel. Programs reach kernel services only through system calls, which the kernel validates.

</details>

<details>
<summary>Compare monolithic and microkernel designs. Which does Linux use, and what are the trade-offs?</summary>

A monolithic kernel (Linux) runs all services in kernel mode in one address space, so calls are fast function calls but any driver bug can crash the whole system. A microkernel keeps only scheduling, address spaces and IPC in the kernel and runs drivers and file systems as user-space servers, giving isolation and a small trusted code base at the cost of extra IPC and context switches. Linux is monolithic but modular (loadable kernel modules); Windows and macOS are hybrid.

</details>

<details>
<summary>What happens, step by step, from pressing the power button to a login prompt?</summary>

Firmware (UEFI) runs POST and initializes hardware, then loads a bootloader (GRUB, systemd-boot) from the EFI System Partition, optionally verifying signatures via Secure Boot. The bootloader loads the kernel and an initramfs and passes a command line. The kernel initializes memory, scheduler and drivers, mounts the root file system and starts PID 1 (systemd), which starts services and finally a login prompt.

</details>

<details>
<summary>What is the role of the timer interrupt, and why is it essential for multitasking?</summary>

The hardware timer interrupts the CPU at regular intervals (or at programmed deadlines), forcing control into the kernel regardless of what the user program is doing. The scheduler can then preempt a running process and switch to another. Without it, a program in an infinite loop would hold the CPU forever (cooperative multitasking).

</details>

<details>
<summary>What is a system call, and how is it different from a normal function call?</summary>

A syscall is a request from user mode to the kernel for a privileged service, implemented with a special instruction (`syscall` on x86-64) that switches to kernel mode at a fixed entry point and returns afterwards. A normal function call stays in the same privilege level and address-space context and costs a few nanoseconds; a syscall must switch modes, validate arguments and can cost hundreds of nanoseconds or more.

</details>

<details>
<summary>What is the difference between hard and soft real-time systems?</summary>

Hard real-time means missing a deadline is a system failure (airbag, flight control), so the OS must guarantee bounded worst-case latency. Soft real-time tolerates occasional misses with degraded quality (audio/video playback). Neither means "fast"; both mean "predictable".

</details>

## Related

- [[system-calls]] for the exact path across the user-kernel boundary
- [[processes]] for the main abstraction the kernel provides
- [[memory-management]] for virtual memory and protection
- [[containers-under-the-hood]] for isolation built from kernel features
- [[devops/linux-essentials|Linux essentials]] for day-to-day Linux commands
- [[backend/how-the-web-works]] for how this fits a request's life
- [[os-interview-questions]] for a rapid-fire question bank
