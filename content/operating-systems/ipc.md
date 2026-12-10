---
title: "Inter-process communication"
summary: "How isolated processes exchange data: pipes, FIFOs, signals, shared memory, message queues, Unix domain and network sockets, memory-mapped files, eventfd and D-Bus, with when to pick each."
parent: processes
order: 30
level: intermediate
tags: [os, ipc, linux, sockets]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man7/pipe.7.html
  - https://man7.org/linux/man-pages/man7/fifo.7.html
  - https://man7.org/linux/man-pages/man7/shm_overview.7.html
  - https://man7.org/linux/man-pages/man7/mq_overview.7.html
  - https://man7.org/linux/man-pages/man7/unix.7.html
  - https://pages.cs.wisc.edu/~remzi/OSTEP/
---

## TL;DR

Processes have separate address spaces, so they cannot just read each other's variables. **Inter-process communication (IPC)** is the set of kernel-provided mechanisms for moving data or signals between them. The main ones are **pipes** (byte streams between related processes), **FIFOs** (named pipes), **signals** (tiny notifications), **shared memory** (fastest, needs synchronization), **message queues**, and **sockets** (Unix domain for same host, TCP/UDP across hosts). Pick based on data volume, direction, relationship between the processes and whether they are on the same machine.

## Explained simply

### The problem, before any jargon

A **process** is a running program: your browser, a database server, a `grep` command. The operating system gives every process its own private memory, called its **address space**. A variable at some address in one process means nothing in another, and one process cannot read or overwrite another's memory. This isolation is deliberate: a crash or bug in one program cannot corrupt another.

But programs constantly need to cooperate. `ls | grep txt` needs `ls`'s output to reach `grep`. A web server needs to send queries to a database on the same machine. A supervisor needs to tell a worker "shut down now". Since they cannot just share variables, they have to ask the **kernel** (the core of the OS, the only code allowed to touch every process's memory) to carry data or notifications across. The set of mechanisms for that is **inter-process communication (IPC)**.

### The picture to keep in your head

Picture each process in its own soundproof room. Nobody can shout through the walls. The building manager (the kernel) installs different ways to pass things between rooms:

- A **pipe** is a one-way tube through the wall. One person drops items in; the other takes them out in the same order. The tube is a small buffer in the kernel. It carries a **byte stream**: a continuous flow with no built-in gaps between "messages".
- A **FIFO** (named pipe) is the same tube with a label on the door, a name in the file system like `/tmp/myfifo`, so people in unrelated rooms can find it.
- A **signal** is a doorbell. It says "something happened" (`SIGTERM` means "please stop") but carries no letter.
- **Shared memory** is a window onto a shared whiteboard. Both rooms read and write it directly, with no manager carrying anything, which makes it the fastest. But if two people write at once, the board turns to garbage, so they need a rule about whose turn it is. That rule is **synchronization** (locks, semaphores or atomic operations).
- A **message queue** is a mailbox of separate letters. Unlike the tube, each letter keeps its edges: you always get one whole message.
- A **socket** is a telephone. It is two-way. A **Unix domain socket** is an internal extension that only works inside the building (same machine, addressed by a file path such as `/var/run/docker.sock`). A **TCP or UDP socket** dials an IP address and port, so it can reach another building entirely.

This splits IPC into two styles. With **message passing** (pipes, sockets, queues), the manager copies every item from one room to the other: simple and safe, but each transfer costs a system call and a copy. With **shared memory**, the manager only sets up the window once, and after that no copying happens at all.

Where the analogy breaks: when a tube is full, the person putting things in is made to wait until there is space. That waiting (**back-pressure**) is useful: a fast writer cannot overwhelm a slow reader.

### Step by step: a parent and child talk through a pipe

This is the Python pipe example from this topic. A **file descriptor** (fd) is a small number a process uses to refer to an open file, pipe or socket. Every process starts with 0 (input), 1 (output) and 2 (errors), so new ones typically get 3, 4 and so on.

1. `r, w = os.pipe()`: the kernel creates a pipe buffer (64 KiB by default on Linux) and gives the process two fds, say `r = 3` (read end) and `w = 4` (write end).
2. `os.fork()`: the process is copied. Now parent and child each hold fds 3 and 4, pointing at the same pipe. The pipe has two write ends open.
3. Child closes 3 (it will only write). Parent closes 4 (it will only read). Now there is exactly one write end (the child's) and one read end (the parent's).
4. Parent calls `os.read(3, 100)`. The pipe is empty, so the parent **blocks** (sleeps) until data arrives.
5. Child writes 17 bytes, `hello from child\n`. The kernel copies them into the buffer and wakes the parent.
6. Parent's `read` returns those 17 bytes and prints `hello from child`.
7. Child exits, which closes the last write end. Any further `read` by the parent would now return 0 bytes, meaning **EOF** (end of input).

| After step | Write ends open | Read ends open | Bytes in pipe | Parent is |
| --- | --- | --- | --- | --- |
| 2 | 2 | 2 | 0 | running |
| 3 | 1 | 1 | 0 | running |
| 4 | 1 | 1 | 0 | blocked |
| 5 | 1 | 1 | 17 | woken |
| 6 | 1 | 1 | 0 | printing |
| 7 | 0 | 1 | 0 | would see EOF |

Step 3 is the one people forget. If the parent kept its own copy of fd 4 open, step 7 would never reach zero write ends, and a parent waiting for EOF would hang forever.

The shell does the same thing for `ls | grep txt`: it creates a pipe, starts both programs, and connects `ls`'s fd 1 to the write end and `grep`'s fd 0 to the read end.

### Streams versus messages

A pipe or a TCP socket does not remember where one write ended and the next began. Two writes of "ab" and "cd" may come out as one read of "abcd", or "a" then "bcd". If your data has messages, you must mark them yourself, for example with a newline after each or a length prefix in front. Message queues and datagram sockets keep boundaries for you.

### Picking a mechanism

- Data flowing one way from parent to child, or between shell commands: a pipe.
- Unrelated programs on the same machine in a client-server style: a Unix domain socket. It is faster than TCP to `localhost`, and it can tell the server which user is connecting.
- Large data at a high rate (video frames, database buffers): shared memory, plus a lock or atomic flag so readers never see half-written data.
- Just an event ("reload your config", "your child exited"): a signal.
- Different machines: TCP or UDP sockets, usually with a protocol like HTTP or gRPC on top.

### When you will meet this

- A script hangs waiting for output that never ends: an unused pipe write end is still open somewhere.
- A process dies silently with `SIGPIPE` after the reader went away (for example `myprog | head -1`).
- "Address already in use" when binding a Unix socket after a crash: a stale socket file is left behind.
- `docker` talks to its daemon through `/var/run/docker.sock`; anyone who can open that file controls Docker.
- PostgreSQL keeps its shared buffers in shared memory so all its worker processes see the same cached pages.

## Core idea

### Two fundamental styles

1. **Message passing**: the kernel copies data between processes (pipes, sockets, message queues). Safer and simpler, works across machines, but each message costs syscalls and copies.
2. **Shared memory**: the kernel maps the same physical pages into several address spaces. After setup there are no syscalls or copies, so it is the fastest option, but the processes must coordinate access themselves with locks or atomics (see [[synchronization]]).

Orthogonal properties to compare mechanisms:

- **Direction**: unidirectional (pipe) or bidirectional (socket pair).
- **Data model**: byte stream (pipe, stream socket) vs discrete messages with boundaries (message queue, datagram socket).
- **Naming**: anonymous (inherited by children) vs named (path, key) so unrelated processes can find it.
- **Scope**: same host or across the network.
- **Persistence**: ends with the last process, or **kernel-persistent** until removed (System V objects, POSIX shm names) or **filesystem-persistent** (FIFO nodes, Unix socket files).
- **Blocking behaviour**: readers block on empty, writers block when full (back-pressure).

### Pipes (anonymous pipes)

A **pipe** is a kernel buffer with a read end and a write end, created by `pipe(fds)` which returns two file descriptors. It is a one-way byte stream. Typically a process creates a pipe, forks, and parent and child each close the end they do not use.

- Capacity on Linux: **64 KiB** by default (16 pages), adjustable with `fcntl(F_SETPIPE_SZ)` up to `/proc/sys/fs/pipe-max-size` (1 MiB default for unprivileged users).
- Writes of up to `PIPE_BUF` (4096 bytes on Linux) are **atomic**: they will not interleave with other writers' data.
- When the buffer is full, `write` blocks; when empty, `read` blocks. If all write ends close, `read` returns 0 (EOF). If all read ends close, `write` raises `SIGPIPE` / `EPIPE`.
- The shell `|` builds a pipe between two processes: `ls | grep txt` connects `ls`'s stdout (fd 1) to `grep`'s stdin (fd 0).

### Named pipes (FIFOs)

A **FIFO** is a pipe that has a name in the file system (`mkfifo /tmp/myfifo`). Unrelated processes open it by path, one for reading and one for writing; `open` blocks until both ends are present (unless `O_NONBLOCK`). Data is still in kernel memory, not on disk. Still unidirectional and byte-oriented, with one reader typically.

### Signals

Described in [[processes]]: tiny asynchronous notifications (`SIGTERM`, `SIGUSR1`, `SIGCHLD`). They carry (almost) no data, which makes them good only for events, not for data transfer. **Real-time signals** (`SIGRTMIN` to `SIGRTMAX`) queue and can carry an integer or pointer via `sigqueue`. Plain signals of the same type coalesce. Signal handlers are tricky (async-signal-safety), so many programs convert signals into events on a pipe (the self-pipe trick) or use `signalfd`.

### Shared memory

Processes map the same memory region. Interfaces:

- **POSIX shared memory**: `shm_open("/name", ...)` then `ftruncate` and `mmap(MAP_SHARED)`. Appears as files in `/dev/shm` (a tmpfs). Preferred modern API.
- **System V shared memory**: `shmget`, `shmat`, `shmdt` with numeric keys; legacy; inspect with `ipcs -m`.
- **Anonymous shared mapping**: `mmap(MAP_SHARED | MAP_ANONYMOUS)` before `fork`, so parent and child share it.
- **memfd_create** (Linux): an anonymous file in memory you can pass between processes over a Unix socket (used by Wayland, Chrome).
- **Memory-mapped files** (`mmap` on a regular file with `MAP_SHARED`): changes become visible to other mappers and are written back to disk by the page cache (see [[file-systems]]).

Because there is no kernel mediation after mapping, you need **synchronization** (process-shared mutexes, semaphores, futexes, atomics) and careful data layout (no raw pointers, since each process may map at a different address; use offsets). It powers databases (PostgreSQL's shared buffers), high-speed pipelines and lock-free ring buffers.

### Message queues

A queue where processes send and receive **discrete messages with boundaries**, optionally prioritized.

- **POSIX message queues**: `mq_open`, `mq_send`, `mq_receive` with a name like `/jobs`; messages have priorities; notification via `mq_notify`; file descriptor based so `poll`/`epoll` works (Linux). Limits in `/proc/sys/fs/mqueue/`.
- **System V message queues**: `msgget`, `msgsnd`, `msgrcv` with typed messages (receive by type); legacy.
- Contrast with application-level brokers (RabbitMQ, Kafka; see [[backend/message-queues]]), which are separate services with persistence and networking, not an OS primitive.

### Sockets

A **socket** is an endpoint for bidirectional communication, created with `socket()`. Families:

| Socket type | Address | Scope | Semantics | Use |
| --- | --- | --- | --- | --- |
| **Unix domain, stream** (`AF_UNIX`, `SOCK_STREAM`) | File path or abstract name | Same host | Reliable byte stream, like TCP | Local services: Docker (`/var/run/docker.sock`), PostgreSQL, nginx to PHP-FPM |
| **Unix domain, datagram** (`SOCK_DGRAM`, `SOCK_SEQPACKET`) | Path | Same host | Message boundaries (and ordered with SEQPACKET) | Logging (`/dev/log`), D-Bus-style protocols |
| **TCP** (`AF_INET`, `SOCK_STREAM`) | IP + port | Anywhere | Reliable, ordered stream | Network services |
| **UDP** (`SOCK_DGRAM`) | IP + port | Anywhere | Unreliable datagrams | DNS, games, QUIC |
| **Socketpair** (`socketpair()`) | Anonymous | Related processes | Bidirectional pipe | Parent and child talking both ways |
| **Netlink** (`AF_NETLINK`) | Kernel family | Process to kernel | Messages | Routing tables, network config (`ip` command) |

Unix domain sockets are faster than TCP loopback (no network stack, no checksums) and uniquely support **file descriptor passing** (`SCM_RIGHTS`) and **credential passing** (`SCM_CREDENTIALS`, `SO_PEERCRED`), so a server can verify the client's UID. Details of TCP/UDP are in [[networking/sockets-and-ports]] and [[networking/tcp]].

### Other mechanisms worth knowing

- **eventfd**: a counter file descriptor for lightweight wake-ups between threads/processes (used with epoll loops).
- **futex** (fast userspace mutex): the kernel primitive behind mutexes and semaphores; waits only enter the kernel on contention.
- **Semaphores** (POSIX named `sem_open`, System V): counting synchronization across processes.
- **File locking** (`flock`, `fcntl` locks, lock files): coordinating through the file system.
- **Files and databases**: the simplest "IPC" is writing a file or a SQLite row and having another process read it; slow, but easy to debug.
- **D-Bus**: a message bus over Unix sockets used by desktop Linux and systemd (method calls, signals, properties).
- **Binder**: Android's IPC (a kernel driver) with object references and permission checks.
- **Mach ports** (macOS/iOS) and **XPC**; **named pipes and ALPC** on Windows; **COM**.
- **RPC** frameworks (gRPC, Cap'n Proto, Thrift, JSON-RPC) layered over sockets so that remote calls look like function calls (see [[networking/grpc-protobuf]]).
- **cross-memory attach** (`process_vm_readv`) and **pidfd** for fine-grained cross-process access, debuggers and sandboxes.

### Choosing an IPC mechanism

```mermaid
flowchart TD
  A["Need to communicate"] --> B{"Same machine?"}
  B -->|"No"| N["TCP, UDP, gRPC, HTTP"]
  B -->|"Yes"| C{"Large data at high rate?"}
  C -->|"Yes"| SH["Shared memory + sync"]
  C -->|"No"| D{"Related processes, one direction?"}
  D -->|"Yes"| P["Pipe"]
  D -->|"No"| E{"Need two-way or many clients?"}
  E -->|"Yes"| U["Unix domain socket"]
  E -->|"No"| F{"Only an event?"}
  F -->|"Yes"| S["Signal or eventfd"]
  F -->|"No"| M["Named pipe or message queue"]
```

| Mechanism | Direction | Message boundaries | Related processes only? | Speed | Typical use |
| --- | --- | --- | --- | --- | --- |
| Pipe | One-way | No (stream) | Yes (inherited) | Fast | Shell pipelines, parent-child output |
| FIFO | One-way | No | No | Fast | Simple local plumbing, logging |
| Signal | Event only | n/a | No | Very light | Shutdown, reload, child exit |
| Shared memory | Both | You define | No | Fastest | Large data, databases, video frames |
| POSIX message queue | Both (with queue) | Yes | No | Medium | Prioritized local job passing |
| Unix socket | Both | Optional | No | Fast | Local client-server, FD passing |
| TCP/UDP socket | Both | UDP yes, TCP no | No | Slower, network | Distributed systems |

Performance order for large payloads on one machine is typically: shared memory (zero-copy) > Unix socket / pipe (one or two copies) > TCP loopback (full stack) > network. Always measure; small messages are dominated by syscall and wakeup cost, not copying.

### Synchronization in IPC

Message-passing mechanisms synchronize implicitly via blocking reads and back-pressure. Shared memory does not; you must add:

- **Process-shared mutexes** (`PTHREAD_PROCESS_SHARED`) placed in the shared region. Use robust mutexes (`PTHREAD_MUTEX_ROBUST`) so a crashed holder does not deadlock others.
- **Semaphores** or **futex** words.
- **Lock-free ring buffers** (single-producer single-consumer needs only atomics and memory ordering; see [[cpu-caches-memory-hierarchy]] for false sharing).

## Example

### 1. Pipe between parent and child (Python)

```python
import os

r, w = os.pipe()                        # r: read end, w: write end
pid = os.fork()
if pid == 0:                            # child: writer
    os.close(r)                         # close the unused end
    os.write(w, b"hello from child\n")
    os._exit(0)
os.close(w)                             # parent: reader
print(os.read(r, 100).decode().strip()) # blocks until data arrives
os.waitpid(pid, 0)
# hello from child
```

### 2. Shell pipelines and FIFOs

```bash
$ ls /usr/bin | grep -c python          # pipe: count entries mentioning python
7

$ mkfifo /tmp/jobs.fifo                 # create a named pipe
$ (while read line; do echo "got: $line"; done < /tmp/jobs.fifo) &
$ echo "task-1" > /tmp/jobs.fifo
got: task-1
$ rm /tmp/jobs.fifo
```

### 3. POSIX shared memory between two processes (Python 3.8+)

```python
# writer.py
from multiprocessing import shared_memory
shm = shared_memory.SharedMemory(name="demo_shm", create=True, size=16)
shm.buf[:5] = b"hello"                  # write bytes directly into shared pages
input("run reader.py, then press Enter to clean up ")
shm.close(); shm.unlink()               # unlink removes the name from /dev/shm
```

```python
# reader.py (separate process)
from multiprocessing import shared_memory
shm = shared_memory.SharedMemory(name="demo_shm")
print(bytes(shm.buf[:5]))               # b'hello'  (no copy through the kernel)
shm.close()
```

There is no locking here: real use needs a semaphore or an atomic flag so the reader does not see half-written data.

### 4. Unix domain socket server and client (Python)

```python
# server.py
import os, socket
path = "/tmp/demo.sock"
if os.path.exists(path): os.unlink(path)
srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
srv.bind(path)                          # creates a socket file in the file system
srv.listen()
conn, _ = srv.accept()
print("received:", conn.recv(100).decode())
conn.sendall(b"pong")
conn.close(); srv.close(); os.unlink(path)
```

```python
# client.py
import socket
c = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
c.connect("/tmp/demo.sock")
c.sendall(b"ping")
print(c.recv(100).decode())             # pong
```

```bash
$ curl --unix-socket /var/run/docker.sock http://localhost/version   # real-world use of a Unix socket
```

## Pitfalls

- **Forgetting to close unused pipe ends.** The reader never sees EOF while any write end remains open (including in the child you forked), causing hangs.
- **Treating a stream as messages.** Pipes and TCP do not preserve boundaries; a `read` may return half a message or two merged ones. Frame messages with length prefixes or delimiters.
- **Shared memory without synchronization.** Data races and torn reads. Use process-shared mutexes or atomics, and put offsets, not pointers, in shared structures.
- **Leaking System V and POSIX IPC objects.** They survive process death; clean up with `ipcrm`, `shm_unlink`, `mq_unlink` (check `ipcs`, `/dev/shm`).
- **Writing to a closed pipe or socket.** Raises `SIGPIPE`, which kills the process by default; ignore it and handle `EPIPE`.
- **Exposing a Unix socket with loose permissions.** Access to `docker.sock` is effectively root on the host; permissions on the socket file are the access control.
- **Using signals to transport data.** Standard signals coalesce and carry no payload; use them only as wake-ups.
- **Stale socket files.** `bind` fails with `EADDRINUSE` if the path exists after a crash; unlink first or use abstract sockets (Linux, name starting with a null byte).

> **Note:** On Linux, "everything is a file descriptor" lets you wait on pipes, sockets, signals (`signalfd`), timers (`timerfd`) and `eventfd` together with a single `epoll` call; see [[io-models]].

## Revision questions

<details>
<summary>What IPC mechanisms exist, and when would you choose each?</summary>

Pipes for parent-child one-way streams (shell pipelines); FIFOs for unrelated local processes needing a simple stream; signals for events like shutdown; shared memory for large, high-rate data when you can synchronize; message queues for discrete, prioritized local messages; Unix sockets for local two-way client/server, FD passing and credentials; TCP/UDP sockets when processes are on different machines.

</details>

<details>
<summary>Why is shared memory the fastest IPC and what does it cost you?</summary>

After the one-time setup the processes read and write the same physical pages, so there are no syscalls or copies per message. The cost is that you must provide synchronization and a safe data layout yourself (process-shared locks, atomics, no raw pointers), and bugs become data races or corruption instead of clean errors.

</details>

<details>
<summary>What is the difference between a pipe and a FIFO?</summary>

Both are kernel byte-stream buffers. A pipe is anonymous and only reachable by processes that inherit its file descriptors; a FIFO has a path in the file system so unrelated processes can open it. Neither stores data on disk; both are unidirectional.

</details>

<details>
<summary>What happens when a process writes to a pipe whose reader has exited? And when a reader reads from a pipe with all writers closed?</summary>

The writer gets `SIGPIPE` (default: terminate) or `EPIPE` if the signal is ignored. The reader gets end-of-file: `read` returns 0 once the buffered data is consumed.

</details>

<details>
<summary>Why prefer Unix domain sockets over TCP loopback for local services?</summary>

They skip the TCP/IP stack, so they have lower latency and CPU cost, they are controlled by file permissions, they support peer credential checks (`SO_PEERCRED`) and file descriptor passing (`SCM_RIGHTS`), and they do not consume a port number or get exposed on a network interface by misconfiguration.

</details>

<details>
<summary>How do you make sure a message sent over a TCP or pipe stream is read whole?</summary>

Streams do not preserve message boundaries, so the protocol must frame messages: length-prefix (read a fixed header with the size, then that many bytes), delimiter (newline, null) or fixed-size records. Loop on `read` until the complete frame is received since short reads are normal.

</details>

## Related

- [[processes]] for fork, signals and the isolation IPC bridges
- [[threads]] for the alternative of sharing memory directly
- [[synchronization]] for locks and semaphores that protect shared memory
- [[io-models]] for waiting on many descriptors with epoll
- [[containers-under-the-hood]] for IPC namespaces and sockets across containers
- [[backend/message-queues]] for broker-based messaging between services
- [[networking/sockets-and-ports]] for the network side of sockets
- [[networking/grpc-protobuf]] for RPC over sockets
