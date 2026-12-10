---
title: "Processes"
summary: "A process is a running program with its own address space and resources: the PCB, memory layout, states, fork/exec/wait, zombies and orphans, signals, and how Linux represents it."
parent: null
order: 20
level: beginner
tags: [os, processes, linux, unix]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man2/fork.2.html
  - https://man7.org/linux/man-pages/man2/execve.2.html
  - https://man7.org/linux/man-pages/man2/wait.2.html
  - https://man7.org/linux/man-pages/man7/signal.7.html
  - https://man7.org/linux/man-pages/man5/proc.5.html
  - https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-intro.pdf
---

## TL;DR

A **program** is a file on disk; a **process** is that program in execution, with its own private **address space**, open files, and an identity (**PID**). The kernel tracks each process in a **process control block (PCB)** and moves it between states (ready, running, waiting). On Unix you create processes with `fork()` (clone the caller) and `exec()` (replace the program image), and parents collect exit codes with `wait()`. Mishandling that last step creates **zombies**.

## Explained simply

### The problem, before any jargon

Your computer runs dozens of programs at once: a browser, a terminal, a music player, background services. They all share one set of CPUs and one block of RAM. Without some control, a bug in the music player could overwrite the browser's memory, and nothing would decide whose turn it is to use the CPU. The operating system's answer is the **process**: a running program wrapped in its own private box. Each box gets its own memory that nobody else can touch, its own list of open files, and a number that identifies it. The operating system **kernel** (the core part of the OS that controls the hardware) keeps track of every box, switches the CPU between them, and cleans up when one finishes.

The key distinction: a **program** is a file on disk, just bytes of machine code. A **process** is that program actually running. Start the same program twice and you get two processes with separate memory.

### The picture to keep in your head

Think of a busy restaurant kitchen.

- The cookbook is full of **programs** (recipes). They do nothing on their own.
- A cook following one recipe is a **process**. Each cook has their own counter space (the **address space**, the private memory the process sees), their own ingredients and tools laid out (open **file descriptors**: numbered handles for files, pipes and network connections, with 0, 1 and 2 meaning keyboard input, normal output and error output), and a bookmark showing which step they are on (the **program counter**).
- Every cook wears a badge number, the **PID** (process ID), and remembers who hired them, the **PPID** (parent's PID).
- The kitchen manager is the **kernel**. For each cook the manager keeps an index card with the badge number, the bookmark, the state of the cook's hands and where their counter is. That card is the **process control block (PCB)**; Linux calls it `task_struct`.
- There is one stove (a CPU). When the manager moves a cook off the stove so another can use it, the manager writes the first cook's exact position on their card and later restores it. That swap is a **context switch**.
- A cook is always in one **state**: **running** (at the stove), **ready** (could cook, waiting for the stove), **waiting** (blocked, for example until the oven preheats, which in a computer means until a disk or network read completes), or **terminated** (finished).

How new cooks arrive is unusual on Unix. An existing cook **forks**: they are photocopied, notes and all, so now there are two identical cooks (the original is the **parent**, the copy is the **child**). Then the copy can **exec**: throw away the recipe and start a different one, keeping the same badge number. When the child finishes, it leaves a short report (the **exit status**, a number from 0 to 255 where 0 means success) and the parent must collect it with **wait**.

### Step by step: what the shell does for `ls > out.txt`

Say your shell is PID 4000 and you type `ls > out.txt`.

1. The shell calls `fork()`. The kernel creates a child, PID 4001, PPID 4000. Its memory is not copied up front: both share the same pages and a page is duplicated only if one of them writes to it (**copy-on-write**), which keeps `fork` cheap.
2. `fork()` returns twice: in the parent it returns 4001 (the child's PID), in the child it returns 0. That is how each copy knows which one it is.
3. The parent calls `wait()` and goes to the waiting state.
4. The child, still running shell code, opens `out.txt` and makes it file descriptor 1, so anything it prints goes to the file. This rearranging between fork and exec is exactly why Unix splits them into two calls.
5. The child calls `execve("/bin/ls", ...)`. Its code, heap and stack are replaced by `ls`. The PID is still 4001, and file descriptor 1 still points at `out.txt`.
6. `ls` writes the directory listing to descriptor 1 (the file) and calls `exit(0)`.
7. Process 4001 is now dead but its PCB entry remains, holding the status 0. In this brief moment it is a **zombie** (shown as `Z` in `ps`).
8. The kernel wakes the shell. `wait()` returns status 0, the kernel frees 4001's last entry, and the shell prints the next prompt.

| Moment | PID 4000 (shell) | PID 4001 |
| --- | --- | --- |
| After step 1 | running | ready (copy of the shell) |
| After step 3 | waiting | running shell code |
| After step 5 | waiting | running `ls` |
| After step 6 | waiting | zombie, status 0 |
| After step 8 | running | gone |

### Zombies and orphans

If a parent never calls `wait()`, its finished children stay as zombies. A zombie uses no CPU or memory beyond its PCB entry, but a long-running server that forgets to reap can fill the table of available PIDs. You cannot kill a zombie (it is already dead); the fix is to make the parent reap it, or to stop the parent so PID 1 takes over. **PID 1** (`systemd` or `init`) is the first process and the root of the process tree.

The reverse case is an **orphan**: the parent exits first while the child still runs. The kernel re-parents the orphan to PID 1, which will reap it later. Orphans are normal; many background services start this way.

### Signals: tapping a cook on the shoulder

A **signal** is a small notification sent to a process, by the kernel, by another process, or by your terminal. Each has a default action. Ctrl-C sends `SIGINT`. `kill` sends `SIGTERM` by default, a polite "please shut down" that a program can catch to finish its work. `SIGKILL` (number 9) cannot be caught or ignored; the kernel ends the process immediately with no cleanup. Good practice is `SIGTERM` first and `SIGKILL` only after a grace period, which is what systemd and Kubernetes do (Kubernetes waits 30 seconds by default).

### How you will use this

- `ps -o pid,ppid,stat,cmd` and `pstree -p` show PIDs, parents and states; a `Z` in the STAT column means a zombie whose parent is not reaping.
- `/proc/<pid>/status`, `/proc/<pid>/fd` and `/proc/<pid>/maps` on Linux show a process's state, open files and memory regions.
- When writing code that starts child processes (`subprocess`, `fork`, `exec`), always collect their exit status.
- Handle `SIGTERM` in services so deployments shut them down cleanly.
- When a container's PID 1 ignores Ctrl-C or leaks zombies, add an init shim such as Docker's `--init`.

## Core idea

### Program vs process

A program is passive: bytes of machine code and data in an executable file (ELF on Linux, PE on Windows, Mach-O on macOS). A process is active: the kernel loaded the program, gave it memory, a stack and a CPU share. Run the same program twice and you get two processes with separate memory. Each process has:

- A unique **PID** (process ID) and a **PPID** (parent's PID).
- An **address space**: its private view of memory (see [[memory-management]]).
- One or more **threads** of execution (see [[threads]]).
- Open **file descriptors** (stdin 0, stdout 1, stderr 2, plus files, pipes, sockets).
- **Credentials**: user ID, group ID, capabilities.
- **Environment variables**, current working directory, resource limits (`ulimit`), signal handlers.

### Address space layout

On a typical 64-bit Linux process, from low to high addresses:

```mermaid
flowchart TB
  K["Kernel space (not accessible to user code)"]
  S["Stack: local variables, return addresses, grows down"]
  M["Memory-mapped region: shared libraries, mmap files"]
  H["Heap: malloc and new, grows up"]
  B["BSS: zero-initialized globals"]
  D["Data: initialized globals"]
  T["Text: machine code, read-only"]
  K --- S --- M --- H --- B --- D --- T
```

| Segment | Contents | Permissions | Size changes? |
| --- | --- | --- | --- |
| Text (code) | Instructions | read + execute | Fixed |
| Data | Globals with initial values (`int x = 5;`) | read + write | Fixed |
| BSS | Globals initialized to zero (`int y;`), stored as just a size in the file | read + write | Fixed |
| Heap | Dynamic allocations (`malloc`) | read + write | Grows via `brk` or `mmap` |
| Memory-mapped | Shared libraries, `mmap`'d files, big allocations | varies | Dynamic |
| Stack | Call frames, locals | read + write | Grows automatically, up to a limit (8 MiB default, `ulimit -s`) |

Because of **ASLR** (address space layout randomization) the stack, heap and library addresses change on every run to make exploits harder. You can view the real layout in `/proc/<pid>/maps`.

### The process control block

The kernel keeps a data structure per process, the **PCB** (called `task_struct` in Linux, defined in `include/linux/sched.h`; it is very large, several kilobytes). It holds:

| PCB field | Meaning |
| --- | --- |
| PID, PPID, process group, session | Identity and relationships |
| State | Running, sleeping, stopped, zombie |
| Saved CPU registers and program counter | So the process can resume after being switched out |
| Memory info (`mm_struct`) | Page tables, memory regions |
| File descriptor table | Open files |
| Scheduling info | Priority, nice value, runtime statistics |
| Signal state | Pending signals, handlers, mask |
| Credentials, namespaces, cgroup | Permissions and isolation (see [[containers-under-the-hood]]) |
| Accounting | CPU time used, memory high-water mark |

A **context switch** saves the running process's registers into its PCB and loads another's (cost is discussed in [[threads]]). In Linux, threads are also `task_struct`s that share some resources, which is why the kernel calls everything a **task**.

### Process states

```mermaid
stateDiagram-v2
  [*] --> New
  New --> Ready: admitted
  Ready --> Running: scheduler dispatch
  Running --> Ready: preempted or yield
  Running --> Waiting: I/O or lock wait
  Waiting --> Ready: event completes
  Running --> Terminated: exit
  Terminated --> [*]: parent calls wait
```

The classic textbook model has five states: **new**, **ready** (can run, waiting for a CPU), **running**, **waiting/blocked** (waiting for I/O or an event) and **terminated**. Linux's `ps` shows letters:

| Code | State | Meaning |
| --- | --- | --- |
| `R` | Running or runnable | On a CPU or in the run queue |
| `S` | Interruptible sleep | Waiting for an event; can be woken by a signal |
| `D` | Uninterruptible sleep | Waiting on I/O (disk, NFS); cannot be killed until it finishes; counts toward load average |
| `T` | Stopped | Paused by `SIGSTOP` or a debugger |
| `Z` | Zombie | Exited, waiting for the parent to collect its status |
| `I` | Idle kernel thread | Kernel threads sleeping |

There are also **suspended** states in textbook models (swapped out to disk) which on Linux correspond to the memory manager reclaiming pages instead (see [[page-replacement]]).

### Creating processes: fork, exec, wait

Unix splits "start a program" into two steps, which gives the shell a chance to rearrange file descriptors in between (that is how `>` and `|` work).

- **`fork()`**: creates a near-exact copy of the calling process (the **child**). It returns the child's PID to the parent and `0` to the child, `-1` on error. Memory is not copied up front: pages are shared **copy-on-write** (COW), so a page is duplicated only when one side writes to it (see [[memory-allocation]]). That makes `fork` cheap even for large processes, though copying page tables still costs time for huge address spaces.
- **`exec` family** (`execve` is the syscall): replaces the current process image with a new program. PID stays the same; code, heap and stack are replaced; open file descriptors stay open unless marked **close-on-exec**. It only returns on error.
- **`wait()` / `waitpid()`**: the parent blocks until a child exits and receives its **exit status**, which also frees the child's remaining kernel data.
- **`exit()`**: ends the process, closing its files and freeing memory; the exit code (0 to 255) goes to the parent.

Variants and alternatives:

| API | What it does | Notes |
| --- | --- | --- |
| `fork` | Copy the process | Classic; COW makes it cheap |
| `vfork` | Child shares the parent's memory until it `exec`s or exits; parent is suspended | Faster, dangerous; mostly superseded |
| `clone` / `clone3` | Fine-grained control over what is shared (memory, files, namespaces) | Linux; used to create threads and containers |
| `posix_spawn` | Fork+exec in one call | Portable, efficient; used by many runtimes |
| `CreateProcess` | Windows equivalent of fork+exec | Windows has no `fork` |

```mermaid
sequenceDiagram
  participant Sh as Shell (parent)
  participant Ch as Child
  Sh->>Ch: fork()
  Note over Ch: copy of shell, same code
  Ch->>Ch: redirect fds, then execve("/bin/ls")
  Note over Ch: now running ls
  Ch-->>Sh: exit(0)
  Sh->>Sh: wait() returns status 0
```

### The process tree, PID 1 and process groups

Every process except PID 1 has a parent, so processes form a tree (`pstree`). **PID 1** (systemd or init) is the root. Processes also belong to a **process group** (a job, for example one shell pipeline) and a **session** (usually tied to a terminal). Ctrl-C sends `SIGINT` to the foreground process group.

A **daemon** is a background service process, traditionally created by double-forking, calling `setsid()` and detaching from the terminal; under systemd you simply run in the foreground and let systemd supervise.

### Zombies and orphans

- **Zombie process**: a child that has exited, but its parent has not yet called `wait()`. It uses no CPU or memory except a PCB entry holding the exit status, shown as `Z` / `<defunct>`. You cannot kill it (it is already dead); you remove it by making the parent reap it or by killing the parent so that `init` adopts and reaps it. Many zombies can exhaust the PID table (default `pid_max` is 32768 on older kernels, up to about 4 million on 64-bit systems).
- **Orphan process**: a child whose parent exited first. The kernel **re-parents** it to PID 1 (or the nearest **subreaper**, set with `prctl(PR_SET_CHILD_SUBREAPER)`), which reaps it when it finishes. Orphans are normal and often intentional (daemons).

In containers the process running as PID 1 inside the PID namespace has init duties: it must reap zombies and handle signals. Apps not written for that can leak zombies, which is why Docker offers `--init` (tini) and Kubernetes pods may share a process namespace with a pause container.

### Signals

A **signal** is a small asynchronous notification sent to a process: by the kernel (illegal memory access), by another process (`kill`), or by the terminal (Ctrl-C). Each signal has a default action: terminate, ignore, dump core, stop or continue. A process may install a **signal handler**, block signals with a **mask**, or ignore them (except two).

| Signal | Number (x86 Linux) | Default | Typical meaning |
| --- | --- | --- | --- |
| `SIGHUP` | 1 | Terminate | Terminal closed; daemons reload config |
| `SIGINT` | 2 | Terminate | Ctrl-C |
| `SIGQUIT` | 3 | Core dump | Ctrl-\ |
| `SIGKILL` | 9 | Terminate | Cannot be caught, blocked or ignored; immediate kill |
| `SIGSEGV` | 11 | Core dump | Invalid memory access |
| `SIGPIPE` | 13 | Terminate | Write to a pipe or socket with no reader |
| `SIGTERM` | 15 | Terminate | Polite request to shut down; default of `kill` |
| `SIGCHLD` | 17 | Ignore | A child exited, stopped or continued |
| `SIGSTOP` | 19 | Stop | Cannot be caught or ignored; pauses |
| `SIGCONT` | 18 | Continue | Resume a stopped process |
| `SIGUSR1`/`SIGUSR2` | 10 / 12 | Terminate | User-defined |

Good shutdown practice: handle `SIGTERM` by finishing in-flight work and exiting; the orchestrator (systemd, Kubernetes) follows with `SIGKILL` after a grace period (Kubernetes defaults to 30 s). Handlers must be **async-signal-safe** (only call a small set of functions, no `malloc` or `printf`); the common safe pattern is to set a flag or write a byte to a pipe and handle it in the main loop. Signals are described further as an IPC mechanism in [[ipc]].

### Process vs thread vs program, quick table

| | Program | Process | Thread |
| --- | --- | --- | --- |
| What | File on disk | Running instance | Execution path inside a process |
| Memory | None | Own address space | Shares the process's address space |
| Creation cost | n/a | Heavier | Lighter |
| Crash isolation | n/a | Strong | One thread can crash the whole process |

## Example

### 1. fork, exec, wait in C

```c
#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();                  // clone this process
    if (pid < 0) { perror("fork"); exit(1); }

    if (pid == 0) {                      // child: fork returned 0
        printf("child pid=%d ppid=%d\n", getpid(), getppid());
        execlp("echo", "echo", "hello from exec", (char *)NULL);
        perror("execlp");                // only reached if exec failed
        _exit(127);
    }
    int status;
    waitpid(pid, &status, 0);            // parent reaps the child
    if (WIFEXITED(status))
        printf("parent: child %d exited with %d\n", pid, WEXITSTATUS(status));
    return 0;
}
```

```bash
$ gcc -o forkdemo forkdemo.c && ./forkdemo
child pid=5120 ppid=5119
hello from exec
parent: child 5120 exited with 0
```

### 2. Creating a zombie and an orphan (Python)

```python
import os, time

pid = os.fork()
if pid == 0:
    os._exit(0)          # child exits immediately
else:
    print("parent pid", os.getpid(), "child pid", pid)
    time.sleep(60)       # parent never calls wait(): child stays a zombie
```

```bash
$ python3 zombie.py &
parent pid 7001 child pid 7002
$ ps -o pid,ppid,stat,cmd -p 7002
  PID  PPID STAT CMD
 7002  7001 Z    [python3] <defunct>
```

Fix: call `os.waitpid(pid, 0)` in the parent, or install a `SIGCHLD` handler that reaps, or `signal.signal(signal.SIGCHLD, signal.SIG_IGN)` which tells the kernel to auto-reap.

### 3. Inspecting a process on Linux

```bash
$ sleep 300 &
[1] 8123
$ ls -l /proc/8123/fd              # open file descriptors (0,1,2 -> terminal)
$ head -5 /proc/8123/status
Name:   sleep
Umask:  0022
State:  S (sleeping)
Tgid:   8123
Pid:    8123
$ cat /proc/8123/maps | head -3     # address space regions
$ kill -TERM 8123                   # polite shutdown
$ pstree -p $$                      # tree under the current shell
```

### 4. Graceful shutdown with a signal handler (Python)

```python
import signal, time

running = True
def on_term(signum, frame):
    global running
    running = False                  # only set a flag; do the cleanup in the main loop

signal.signal(signal.SIGTERM, on_term)
signal.signal(signal.SIGINT, on_term)

while running:
    time.sleep(0.5)                  # pretend to work
print("flushing buffers, closing connections, bye")
```

## Pitfalls

- **Forgetting to `wait()` for children.** Zombies pile up in long-running servers that spawn helpers; reap them or ignore `SIGCHLD`.
- **Doing too much in a signal handler.** Only async-signal-safe calls are allowed; set a flag or write to a pipe.
- **Using `kill -9` as the default.** `SIGKILL` skips cleanup (flush, lock release, temp files). Send `SIGTERM` first and escalate after a timeout.
- **`fork()` in multithreaded programs.** Only the calling thread exists in the child; locks held by other threads stay locked forever. Call `exec` right after fork, or use `posix_spawn`.
- **Believing forked memory is a full copy.** It is COW, so `fork` is cheap, but a heavy writer afterward (for example Redis snapshotting with `fork`) can double memory use as pages are duplicated.
- **PID 1 in containers ignoring signals.** A process running as PID 1 gets no default signal actions, so `SIGTERM` may do nothing unless a handler is installed; use an init shim.
- **Mistaking load average for CPU use.** It counts runnable (`R`) and uninterruptible (`D`) tasks, so a stuck NFS mount can raise it with idle CPUs.
- **Assuming PIDs are unique forever.** PIDs wrap and get reused; do not hold a bare PID as a long-lived handle (Linux offers `pidfd` for race-free references).

> **Note:** A zombie cannot be killed because it is already dead. `kill -9 <zombie>` does nothing; the fix is always on the parent side.

## Revision questions

<details>
<summary>What is the difference between a program and a process?</summary>

A program is a static executable file; a process is a running instance with its own address space, registers, open files and PID, tracked by a PCB. One program can have many simultaneous processes.

</details>

<details>
<summary>Explain fork() and exec(). Why are they separate calls?</summary>

`fork` duplicates the calling process (returning the child PID to the parent and 0 to the child); `exec` replaces the process image with a new program in the same PID. Keeping them separate lets the child set up file descriptors, environment and limits between the two steps, which is how shells implement redirection and pipelines. COW makes the fork cheap.

</details>

<details>
<summary>What is a zombie process, how does it arise and how do you get rid of it?</summary>

It is a terminated child whose exit status has not been collected by its parent via `wait`; only its process table entry remains. It arises when parents forget to reap children. You cannot kill it; make the parent call `wait` or handle `SIGCHLD`, or terminate the parent so that PID 1 adopts and reaps the zombie.

</details>

<details>
<summary>What is an orphan process and who adopts it?</summary>

A process whose parent died first. The kernel re-parents it to PID 1 (or the nearest subreaper such as a container init), which will reap it on exit. Orphans are harmless and common for daemons.

</details>

<details>
<summary>What is the difference between SIGTERM, SIGKILL and SIGINT?</summary>

`SIGINT` is the terminal interrupt (Ctrl-C) and can be handled. `SIGTERM` is a polite termination request that can be caught for graceful shutdown. `SIGKILL` cannot be caught, blocked or ignored; the kernel terminates the process immediately without cleanup.

</details>

<details>
<summary>Describe the memory layout of a process. Which parts grow and in which direction?</summary>

From low to high: text (code), data, BSS, heap, then memory-mapped regions and the stack near the top, with kernel space above. The heap grows upward (via `brk`/`mmap`), the stack grows downward. Text is read-only and executable; ASLR randomizes the base addresses.

</details>

## Related

- [[threads]] for the lighter-weight execution units inside a process
- [[cpu-scheduling]] for how the kernel chooses which ready process runs
- [[ipc]] for how isolated processes communicate
- [[memory-management]] for how each process gets its private address space
- [[system-calls]] for fork, exec and wait as syscalls
- [[containers-under-the-hood]] for PID namespaces and PID 1 behaviour
- [[devops/linux-processes-systemd]] for operating processes with ps, top and systemd
- [[python/threading-multiprocessing]] for processes as a concurrency tool in Python
