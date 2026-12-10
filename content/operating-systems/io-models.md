---
title: "I/O models: blocking, non-blocking, epoll and io_uring"
summary: "How programs wait for I/O: blocking, non-blocking, multiplexing with select, poll, epoll and kqueue, signal-driven, asynchronous I/O and io_uring; the reactor and proactor patterns; how Node, Go and nginx use them; C10K."
parent: null
order: 70
level: advanced
tags: [os, io, networking, performance]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man7/epoll.7.html
  - https://man7.org/linux/man-pages/man7/io_uring.7.html
  - https://kernel.dk/io_uring.pdf
  - http://www.kegel.com/c10k.html
  - https://man.freebsd.org/cgi/man.cgi?query=kqueue
  - https://docs.libuv.org/en/v1.x/design.html
---

## TL;DR

Every program that reads a socket or file must decide what to do while the data is not ready. **Blocking I/O** parks the thread; **non-blocking I/O** returns immediately and you retry; **multiplexing** (`select`, `poll`, `epoll`, `kqueue`) waits on many descriptors with one thread; **asynchronous I/O** (Linux `io_uring`, Windows IOCP) lets the kernel perform the operation and notify you on completion. Servers such as nginx, Node.js and Redis use event loops over epoll; Go hides the same machinery behind goroutines.

## Explained simply

### The problem, before any jargon

A server reads from a network connection. Often there is nothing to read yet, because the other side has not sent anything. What should your program do while it waits?

The obvious answer is to wait on that connection. That is simple, but a thread stuck waiting does nothing else, and a server with 10,000 connections would need 10,000 threads. Each thread costs memory (about 1 MB of stack by default on Linux) and scheduling effort. This was famously called the **C10K problem** (serving 10,000 clients at once). The different **I/O models** are the different answers to "what does my thread do while the data is not ready?"

### The picture to keep in your head

A restaurant waiter is the thread, and each table is a connection.

- **Blocking**: the waiter stands at your table until you decide, serving nobody else. Simple, but you need one waiter per table.
- **Non-blocking with polling**: the waiter keeps walking back to ask "ready yet?" Nothing is blocked, but the waiter wastes effort running around.
- **Multiplexing** (`select`, `poll`, `epoll`): every table gets a bell. The waiter waits in one place, and when any bell rings goes to that table. One waiter serves thousands of tables, but still carries the plates.
- **Asynchronous** (`io_uring`, Windows IOCP): you put your order on a conveyor belt. The kitchen cooks it and delivers it to the table, and the waiter just collects "order complete" notes.

Where it breaks: a real kitchen is also a single resource. The point is only about what the waiter does while waiting.

### Step by step: one thread serving three clients with epoll

An I/O operation has two phases: **wait** until data is ready, then **copy** it from a kernel buffer into your program. Here is a single thread with an **epoll** instance (a list of file descriptors the kernel watches for you).

1. The server creates a listening socket and registers it with epoll. It calls `epoll_wait`, which sleeps until something is ready.
2. Client A connects. The listening socket becomes readable. `epoll_wait` returns it. The server calls `accept` (it will not block, because epoll said it is ready) and registers A's socket too.
3. Clients B and C connect the same way. Now three sockets are registered.
4. A sends "hi". `epoll_wait` returns only A's socket, not B or C. The server calls `recv`, gets "hi", and `send`s it back.
5. B disconnects. Its socket becomes readable, and `recv` returns zero bytes, which means "the peer closed". The server unregisters and closes it.
6. The loop goes back to `epoll_wait`.

One thread handled three clients without ever blocking on any single one. This loop of wait, dispatch, wait is the **reactor** pattern, and it is how nginx, Node.js and Redis work. Rule one: never block inside the loop. A slow handler stalls every client.

### Level-triggered versus edge-triggered

By default epoll is **level-triggered**: it keeps reporting a socket as long as unread data remains, which is forgiving. **Edge-triggered** mode reports only when the state changes (new data arrives), so you must read until you get `EAGAIN` ("nothing more right now") or the connection can hang with data left unread. It gives fewer wakeups at the cost of more care.

### Readiness versus completion

epoll and kqueue tell you the socket is **ready**, and then you do the copy yourself (**readiness**, the reactor style). **io_uring** (Linux 5.1+) and Windows **IOCP** work differently: you submit an operation with a buffer, the kernel performs it, including the copy, and posts a result when it is **done** (**completion**, the proactor style). io_uring uses two shared ring buffers, one for submitted requests and one for results, so many operations can be queued with one system call. It also works for regular files, which epoll cannot do: regular files always look "ready" and can still block on the disk. That is why Node.js uses a thread pool (4 threads by default) for file system calls and DNS lookups. As of December 2026, check your kernel version and container security policy before adopting io_uring, since some sandboxes restrict it.

### How languages hide this

- **Node.js**: one JavaScript thread, an event loop built on epoll, and a thread pool for files.
- **Go**: you write blocking-looking code. The runtime parks the goroutine, registers the socket with its poller, and runs other goroutines meanwhile.
- **Python asyncio, Rust Tokio**: `await` suspends your coroutine, not the thread.
- **Thread per connection**: still fine for a few hundred connections, and Java 21 virtual threads make blocking-style code scale.

### How to spot it

- Server freezes for everyone when one request is slow: something blocked inside an event loop.
- A connection that stalls with unread data: edge-triggered epoll without reading until `EAGAIN`.
- Half a message received: TCP is a byte stream, so one `recv` can return a partial message.
- `epoll_wait` dominating a `strace`: an idle event-loop server.
- Memory growing when clients are slow: missing backpressure.
- "Too many open files": raise the file descriptor limit.
- Interview wording: epoll is readiness-based multiplexing; io_uring and IOCP are completion-based asynchronous I/O.

## Core idea

### The five classic Unix I/O models

From W. Richard Stevens' *UNIX Network Programming*, an I/O operation has two phases: **(1) wait for data** to be ready, and **(2) copy data** from the kernel buffer into user space. The models differ in what the calling thread does during each phase.

| Model | Phase 1 (wait) | Phase 2 (copy) | Example call |
| --- | --- | --- | --- |
| **Blocking** | Thread blocked | Thread blocked | `read(fd, ...)` on a normal socket |
| **Non-blocking** | Returns `EAGAIN` immediately; you poll in a loop | Blocked during copy | `read` on fd with `O_NONBLOCK` |
| **I/O multiplexing** | Blocked in `select`/`poll`/`epoll_wait`, but watching many fds | Blocked during copy (after readiness) | `epoll_wait` then `read` |
| **Signal-driven** | Returns immediately, kernel sends `SIGIO` when ready | Blocked during copy | `fcntl(O_ASYNC)` |
| **Asynchronous (true AIO)** | Returns immediately | Kernel does the copy too, then notifies | `io_uring`, Windows IOCP, POSIX `aio_read` |

Terminology trap: **blocking vs non-blocking** is about whether the call returns without waiting; **synchronous vs asynchronous** is about who completes the work and whether you are notified later. Multiplexing is synchronous (you still call `read` yourself) even though your program feels "async" at a higher level.

### Blocking I/O and thread-per-connection

The simplest server accepts a connection and handles it with a dedicated thread that calls blocking `read`/`write`. Code is linear and easy to debug. The cost: each thread needs a stack (about 1 MB virtual by default on Linux, 8 MB for the main thread), kernel structures, and context switches ([[threads]], [[cpu-scheduling]]). At tens of thousands of mostly-idle connections, memory and scheduling overhead dominate. This is the **C10K problem**, posed by Dan Kegel in 1999: how to serve 10,000 concurrent connections on one machine. Today the target is C10M, and the answer is event-driven I/O (or cheap user-level threads).

### Non-blocking sockets

Set `O_NONBLOCK` and `read` returns `-1` with `errno == EAGAIN` (or `EWOULDBLOCK`) if nothing is available. Busy-polling this wastes CPU, so you pair non-blocking descriptors with a readiness notification mechanism.

### Multiplexing: select, poll, epoll, kqueue

All of these answer "which of my file descriptors are ready?" from one thread.

| API | OS | Interface | Scaling | Notes |
| --- | --- | --- | --- | --- |
| `select` | POSIX | Bitmaps of fds, `FD_SETSIZE` (usually 1024) | O(n) per call; kernel and user copy the set every call | Portable, limited, legacy |
| `poll` | POSIX | Array of `struct pollfd` | O(n) per call | No fd number limit; still scans all |
| `epoll` | Linux | Kernel keeps an interest list (`epoll_ctl`), `epoll_wait` returns only ready fds | O(1) to add, O(ready) to wait | Level- or edge-triggered; the Linux standard since 2.5.44 |
| `kqueue` | BSD, macOS | Register filters (`EVFILT_READ`, timers, signals, vnodes) | O(ready) | One API for sockets, files, timers, signals |
| IOCP | Windows | Completion port: you submit overlapped ops, get completions | Scales well | **Completion** model, not readiness |
| `io_uring` | Linux 5.1+ | Shared ring buffers; submit ops, reap completions | Fewest syscalls | **Completion** model, see below |

**Level-triggered vs edge-triggered (epoll).**

- **Level-triggered (default)**: `epoll_wait` reports the fd as long as data remains. Forgiving; you can read part of the data and be told again.
- **Edge-triggered (`EPOLLET`)**: reports only when the state **changes** (new data arrives). You must read until `EAGAIN` or you can hang forever with unread data. Fewer wakeups, more care. With multiple threads sharing an epoll instance, use `EPOLLONESHOT` or `EPOLLEXCLUSIVE` to avoid thundering herds.

Important limitation: **epoll does not work for regular files**. Regular disk files are always reported "ready", so reading them can still block on the disk. That is why Node.js uses a thread pool for file I/O and DNS, and why io_uring was a major step: it can do truly asynchronous file reads.

### The reactor pattern

The **reactor** pattern is the architecture built on readiness notifications:

1. Register interest in events (fd readable/writable) with an **event demultiplexer** (epoll).
2. Run an **event loop**: wait, then dispatch each ready event to its **handler** (callback).
3. Handlers must never block; long computations go to worker threads.

```mermaid
flowchart LR
  subgraph Loop["Event loop (single thread)"]
    W["epoll_wait"] --> D["Dispatch ready events"]
    D --> H1["Handler: accept"]
    D --> H2["Handler: read request"]
    D --> H3["Handler: write response"]
    H1 --> W
    H2 --> W
    H3 --> W
  end
  K["Kernel: sockets, timers"] --> W
  H2 -.->|"CPU or disk work"| P["Worker thread pool"]
  P -.->|"result queued"| W
```

The **proactor** pattern is its completion-based sibling: you start an operation with a buffer, and the OS (or io_uring, IOCP) tells you when it is **done**, rather than when it is **ready**. Windows IOCP and `io_uring` are proactor-style; epoll and kqueue are reactor-style. Frameworks like Boost.Asio, libuv and Tokio present a proactor-like API on top of reactors where needed.

### io_uring

**io_uring** (merged in Linux 5.1, 2019, by Jens Axboe) addresses the limits of epoll and the old Linux AIO (`libaio`, which only worked with `O_DIRECT` files). Key ideas:

- Two lock-free ring buffers shared between user space and kernel memory: the **submission queue (SQ)** holds **SQEs** (requests), the **completion queue (CQ)** holds **CQEs** (results).
- You can queue many operations (read, write, accept, recv, send, fsync, openat, timeouts...) and submit them with **one** `io_uring_enter` syscall, or none at all with **SQPOLL** mode, where a kernel thread polls the submission ring.
- Features such as **registered buffers and files**, **linked operations**, **multishot accept/recv**, and **fixed buffers** reduce per-operation overhead.
- Works for sockets **and** regular files, so one mechanism handles both.

```mermaid
sequenceDiagram
  participant App
  participant SQ as Submission ring
  participant K as Kernel
  participant CQ as Completion ring
  App->>SQ: write SQE: read fd 5 into buf
  App->>SQ: write SQE: send on socket 7
  App->>K: io_uring_enter, submit 2
  K->>K: perform operations
  K->>CQ: post CQE with result
  App->>CQ: reap completions, no syscall needed
```

Trade-offs: higher performance potential for high-IOPS storage and network servers, but a large and evolving API surface, and a **security** concern: several container runtimes and Google have restricted or disabled io_uring in sandboxes after kernel vulnerabilities (Docker's default seccomp profile blocks it in recent versions, as do some cloud platforms; check your environment). Adoption includes RocksDB options, Tokio-uring, liburing, and newer versions of some databases and proxies, but epoll remains the portable default.

### Windows and others

- **IOCP (I/O completion ports)**: threads wait on a completion port; the kernel posts results for overlapped operations. The Windows equivalent of a proactor; used by .NET, libuv on Windows and IIS.
- **POSIX AIO**: on Linux, glibc's implementation is just a user-space thread pool; do not mistake it for kernel AIO.
- **Linux native AIO (`io_submit`)**: only truly async for direct I/O on files; superseded by io_uring.

### Concurrency models built on these primitives

| Model | How it handles many connections | Where used |
| --- | --- | --- |
| **Thread per connection** (blocking) | One OS thread each | Classic Apache prefork/worker, simple Java servers |
| **Thread pool + blocking** | Bounded pool; each request occupies a thread | Tomcat (before NIO), many JVM apps |
| **Single-threaded event loop** | One thread, epoll, callbacks | Node.js (libuv), Redis (mostly), nginx worker |
| **Multi-process event loops** | N workers, each with its own epoll, sharing a listen socket (`SO_REUSEPORT`) | nginx, HAProxy, Envoy (threads) |
| **Event loop plus worker pool** | Loop for I/O, pool for CPU and blocking calls | Node.js (4 libuv threads by default), Netty |
| **User-level threads / coroutines on epoll** | Runtime multiplexes many lightweight tasks over few OS threads | Go goroutines, Rust async (Tokio), Python asyncio, Java virtual threads (Java 21+) |

### How real systems use this

- **nginx**: a master process plus several worker processes, each running an event loop on epoll (kqueue on BSD), handling thousands of connections without threads; it can use thread pools for blocking disk I/O.
- **Node.js**: V8 runs JavaScript on one thread. **libuv** provides the event loop; network I/O uses epoll/kqueue/IOCP, while file system calls, DNS lookups (`getaddrinfo`), and some crypto/zlib run in a thread pool (default size 4, `UV_THREADPOOL_SIZE`). See [[nodejs/event-loop]].
- **Go**: the runtime has a **netpoller** that uses epoll/kqueue/IOCP. A goroutine that does `conn.Read` looks blocking, but the runtime parks that goroutine, registers the fd with the poller, and runs other goroutines on the OS thread. When the fd is ready, the goroutine becomes runnable. Blocking syscalls (such as file reads) hand the OS thread off so other goroutines continue (the P/M/G scheduler).
- **Redis**: a single-threaded command execution loop on its own event library (`ae`, using epoll/kqueue); since Redis 6, optional I/O threads handle reads and writes of sockets.
- **Python asyncio**: a selector-based event loop (`selectors` picking epoll/kqueue) with coroutines; `uvloop` replaces it with libuv for speed.
- **Java**: NIO `Selector` (epoll underneath), used by Netty and Vert.x; Java 21 virtual threads let blocking-style code scale.

## Example

### 1. A minimal epoll echo server in Python

```python
import select, socket

srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(("127.0.0.1", 9000))
srv.listen()
srv.setblocking(False)                      # never block the loop

ep = select.epoll()                         # Linux only
ep.register(srv.fileno(), select.EPOLLIN)
conns = {}

while True:
    for fd, ev in ep.poll():                # blocks until at least one fd is ready
        if fd == srv.fileno():
            c, _ = srv.accept()             # will not block: epoll said it is readable
            c.setblocking(False)
            conns[c.fileno()] = c
            ep.register(c.fileno(), select.EPOLLIN)
        elif ev & select.EPOLLIN:
            c = conns[fd]
            data = c.recv(4096)
            if data:
                c.send(data)                # simplification: a real server buffers partial writes
            else:                           # empty bytes = peer closed
                ep.unregister(fd); c.close(); del conns[fd]
```

Test: `echo hi | nc 127.0.0.1 9000` prints `hi`. One thread serves every client.

### 2. The same idea through asyncio (what most developers write)

```python
import asyncio

async def handle(reader, writer):
    while data := await reader.read(4096):   # suspends this coroutine, not the thread
        writer.write(data)
        await writer.drain()                 # respects backpressure
    writer.close()

async def main():
    server = await asyncio.start_server(handle, "127.0.0.1", 9000)
    async with server:
        await server.serve_forever()

asyncio.run(main())
```

### 3. Observing system calls with strace

```bash
$ strace -f -e trace=epoll_create1,epoll_ctl,epoll_wait,accept4,read,write node server.js 2>&1 | head
epoll_create1(EPOLL_CLOEXEC)            = 3
epoll_ctl(3, EPOLL_CTL_ADD, 9, {...})   = 0
epoll_wait(3, [{events=EPOLLIN, data={u32=9}}], 1024, -1) = 1
accept4(9, ...)                          = 11
```

The output is abbreviated and illustrative, but a long-running `epoll_wait` call is the signature of an event-loop server idling.

## Comparison: choosing an approach

| Need | Pick |
| --- | --- |
| A few hundred connections, simple code | Blocking with threads (or virtual threads) |
| Tens of thousands of mostly idle connections | Event loop on epoll/kqueue, or goroutines, async/await |
| CPU-heavy per request work | Worker pool; keep the event loop free |
| Maximum disk and network IOPS on Linux 5.x+ | io_uring (check kernel and sandbox policy) |
| Portable across Linux, macOS, Windows | A library: libuv, Tokio/mio, Boost.Asio, Java NIO |
| File I/O inside an event loop | Thread pool or io_uring (epoll cannot wait on regular files) |

## Pitfalls

- Blocking inside an event loop (synchronous file read, CPU-heavy JSON parse, `time.sleep`): every connection stalls. Offload or chunk the work.
- Edge-triggered epoll without reading until `EAGAIN`: the connection silently stalls.
- Assuming "async" means parallel. A single event loop uses one core; scale with multiple processes or threads.
- Forgetting to handle partial reads and writes: TCP is a byte stream, so one `recv` may return half a message and `send` may accept fewer bytes than requested.
- Ignoring **backpressure**: a fast producer filling a slow client's buffer exhausts memory; use `drain()`, bounded queues or flow-control signals.
- Thundering herd: many threads or processes woken for a single connection; use `EPOLLEXCLUSIVE` or `SO_REUSEPORT`.
- Exhausting file descriptors (`ulimit -n` defaults to 1024 in many shells); raise limits for servers.
- Adopting io_uring because it is new without checking the kernel version, container seccomp policy and security posture.

> **Note:** "Non-blocking" and "asynchronous" are often used loosely. In interviews, say precisely: epoll is **readiness-based multiplexing** (you do the read), while io_uring and IOCP are **completion-based asynchronous I/O** (the kernel does the read).

## Revision questions

<details>
<summary>Explain the difference between blocking, non-blocking and asynchronous I/O.</summary>

Blocking: the call does not return until the operation completes. Non-blocking: the call returns immediately, possibly with EAGAIN, and you must retry. Asynchronous: you submit the operation and the kernel performs it entirely, notifying you on completion (io_uring, IOCP). Multiplexing (epoll) is non-blocking plus readiness notification, but you still perform the data copy with a synchronous call.

</details>

<details>
<summary>Why is epoll more scalable than select and poll?</summary>

select and poll pass the full set of descriptors on every call and the kernel scans all of them, so cost grows with the number watched (select is also capped at FD_SETSIZE). epoll keeps the interest list inside the kernel, registered once with epoll_ctl, and epoll_wait returns only ready descriptors, so cost grows with the number of active events.

</details>

<details>
<summary>What is the difference between level-triggered and edge-triggered epoll?</summary>

Level-triggered reports a descriptor as long as it is ready, so partial reads are safe. Edge-triggered reports only on a state change, so you must drain the socket until EAGAIN (using non-blocking mode) or you may never be notified again. Edge-triggered reduces wakeups but is easier to get wrong.

</details>

<details>
<summary>How does Node.js handle thousands of connections with one thread, and where does it still use threads?</summary>

libuv runs an event loop on epoll/kqueue/IOCP and dispatches callbacks as sockets become ready. Operations that have no non-blocking OS API, such as file system calls, DNS lookup, and some crypto or compression, run in libuv's thread pool (default 4 threads). CPU-bound JavaScript still blocks the loop, so use worker threads.

</details>

<details>
<summary>How does Go's runtime make blocking-looking network code scale?</summary>

Network descriptors are non-blocking underneath and registered with the runtime netpoller (epoll/kqueue/IOCP). When a goroutine would block, the runtime parks it and runs another goroutine on the same OS thread; when the poller reports readiness the goroutine is made runnable again. Goroutines are cheap (a few KB of stack), so hundreds of thousands are practical.

</details>

<details>
<summary>What problem does io_uring solve that epoll does not?</summary>

epoll only reports readiness and does not work for regular files; each operation still costs a syscall. io_uring provides shared submission and completion rings so many operations (network and file) can be batched in one syscall or none, and the kernel completes them asynchronously, reducing syscall and copy overhead for high-IOPS workloads.

</details>

## Related

- [[system-calls]] for the cost of crossing into the kernel that these APIs try to amortise
- [[threads]] for the thread-per-connection alternative
- [[synchronization]] for protecting state shared between event-loop workers
- [[file-systems]] for the page cache and why regular file I/O is not pollable
- [[storage-devices]] for the NVMe queues that io_uring is designed to saturate
- [[nodejs/event-loop]] for Node's phases on top of libuv
- [[networking/sockets-and-ports]] for the socket API underneath
- [[python/asyncio]] and [[golang/goroutines-and-channels]] for language-level views of the same ideas
