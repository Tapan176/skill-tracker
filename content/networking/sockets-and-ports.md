---
title: "Sockets and ports"
summary: "How programs talk over a network: the 5-tuple that identifies a connection, port ranges, ephemeral ports, the bind/listen/accept/connect API, socket types, backlog queues, I/O models and port exhaustion."
parent: null
order: 60
level: intermediate
tags: [networking, sockets, tcp, linux]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man7/socket.7.html
  - https://man7.org/linux/man-pages/man2/listen.2.html
  - https://man7.org/linux/man-pages/man7/ip.7.html
  - https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml
  - https://docs.python.org/3/howto/sockets.html
  - https://nodejs.org/api/net.html
---

## TL;DR

A **socket** is the operating system's handle that lets a program send and receive network data. An IP address finds the machine and a **port** (0-65535) finds the program on it; a TCP connection is uniquely identified by the **5-tuple** protocol, source IP, source port, destination IP, destination port. Servers `bind`, `listen` and `accept`; clients `connect`. Most production problems here come from backlog overflow, too many connections in TIME_WAIT, or running out of ephemeral ports.

## Explained simply

### The problem, before any jargon

A server machine might be running a web server, a database and an SSH daemon at the same time, all reachable over one network card. A packet arrives. Which program should get it? And the web server alone may be talking to thousands of browsers at once: when a packet arrives for it, which of those thousands of conversations does it belong to?

The network address of the machine (its **IP address**) cannot answer either question, because it is the same for all of them. Two extra ideas solve this. A **port** is a number that picks the program on the machine. A **socket** is the handle the operating system gives a program so it can send and receive on one particular conversation. Almost every networked program you will ever write, from a Python script calling an API to a database driver, sits on top of sockets.

### The picture to keep in your head

Think of a large office building with one street address and a reception desk.

- The street address is the machine's **IP address**, for example `203.0.113.10`.
- Each department has a numbered door: door 443 is the web team, door 5432 is the database team, door 22 is SSH. Those door numbers are **ports**, any number from 0 to 65535. `IP:port`, like `203.0.113.10:443`, says "this building, this door".
- Low door numbers (0 to 1023) are the **well-known ports**, reserved for standard services, and on Linux a program needs extra privileges to open one. 1024 to 49151 are **registered ports** (PostgreSQL 5432, Redis 6379). The highest numbers are used for temporary purposes.
- When a visitor walks in, the receptionist does not lump everyone at door 443 together. Each visitor gets their own meeting room, and the receptionist keeps a register of who is in which room. A meeting room is a **connected socket**. The register entry that identifies it is the **5-tuple**: protocol, visitor's address, visitor's return door, building address, door. Two visitors can both walk through door 443 because their return addresses differ.
- The visitor also needs a return door number on their own building so replies can find them. Their operating system picks one automatically from a pool of temporary numbers, an **ephemeral port**.
- The web team does not greet visitors at the door themselves. They tell reception "we take visitors at door 443" (**bind** and **listen**). Reception completes the introductions and seats finished arrivals in a waiting area. The waiting area is the **accept queue**, and its maximum size is the **backlog**. Whenever the web team is free, it calls the next person in (**accept**), and gets a fresh meeting room for them while the door stays open for others.

Where the analogy breaks: a "room" is just a few kilobytes of kernel memory and an integer called a **file descriptor**, so one machine can hold tens of thousands of them.

### Step by step: one server, two browsers

A web server on `203.0.113.10` serves HTTPS. Two clients connect.

1. **Server starts.** It calls `socket()` and gets descriptor 3. It calls `bind("0.0.0.0", 443)`: `0.0.0.0` means "on every network interface of this machine". It calls `listen(backlog)`. Descriptor 3 is now a **listening socket**. It never carries data; it only produces new connections.
2. **Laptop connects.** On `198.51.100.7`, the browser calls `connect("203.0.113.10", 443)`. The laptop's kernel picks a free ephemeral port, say 52814, and does TCP's three-message handshake with the server.
3. **The server's kernel finishes the handshake** without the program doing anything and puts the new connection in the accept queue. The connection is identified by `(TCP, 198.51.100.7, 52814, 203.0.113.10, 443)`.
4. **Server calls `accept()`.** It gets a new descriptor, 4, for exactly that conversation. Descriptor 3 keeps listening.
5. **Phone connects** from `192.0.2.50`, ephemeral port 40112. New 5-tuple `(TCP, 192.0.2.50, 40112, 203.0.113.10, 443)`. After `accept()`, the server holds descriptor 5.

| Descriptor | Role | 5-tuple |
| --- | --- | --- |
| 3 | listening | none, waits on port 443 |
| 4 | connected | TCP, 198.51.100.7:52814 to 203.0.113.10:443 |
| 5 | connected | TCP, 192.0.2.50:40112 to 203.0.113.10:443 |

6. **A packet arrives** from `192.0.2.50:40112` to port 443. The kernel looks up the full 5-tuple, finds descriptor 5, and hands the bytes to it. That is the answer to the opening question.
7. **Laptop finishes** and closes. Descriptor 4 is released. The side that closed first keeps that 5-tuple reserved in a state called **TIME_WAIT** for 60 seconds on Linux, so a late, delayed packet from the old conversation cannot be mistaken for a new one.

With 1,000 clients the server holds 1,001 sockets: one listening, one per client.

### Bytes, not messages

TCP sockets carry a **byte stream**. If the laptop sends 100 bytes in one call, the server may receive 60 bytes and then 40, or two sends may arrive glued together. Your program has to mark where each message ends, for example with a length prefix or a newline. UDP sockets are the other common type: each send is a separate, self-contained message that may be lost but is never split. Local programs on the same machine can also use **Unix domain sockets**, which use a file path instead of an IP and port.

### What goes wrong in production

- **"Works locally, not in Docker"**: the server bound to `127.0.0.1`, which only accepts connections from the same machine. Bind to `0.0.0.0`.
- **"Address already in use" after a restart**: old connections are still in TIME_WAIT. Setting the `SO_REUSEADDR` option before `bind` fixes it.
- **Connect timeouts while the server "is up"**: the program is too slow to call `accept`, the waiting area fills, and new arrivals are dropped.
- **Port exhaustion**: a client making many short connections to one destination uses a new ephemeral port each time, and each stays reserved for 60 seconds. Linux's default ephemeral range (as of December 2026) is 32768 to 60999, which is 28,232 ports, so 28,232 / 60 is about 470 new connections per second before `connect()` fails with "Cannot assign requested address". The real fix is reusing connections (keep-alive, connection pools).
- **"Too many open files"**: the process hit its file descriptor limit, separate from ports.

### How you will use this

- `ss -ltnp` on Linux lists listening sockets and which program owns each port.
- Choose a port in tests by binding to port 0 and letting the kernel pick a free one.
- Use connection pools for databases and HTTP clients instead of opening a new connection per request.
- When a service handles thousands of idle connections in one process (nginx, Node.js, Python asyncio), it is using an event loop that asks the kernel "which sockets are ready?" (`epoll` on Linux) rather than one thread per socket.

## Core idea

### Addresses, ports and the 5-tuple

An **IP address** identifies a network interface on a host. One host runs many networked programs at once, so the transport layer ([[tcp]], [[udp]]) adds a **port**: a 16-bit number (0-65535) that selects the receiving program. A socket address is `IP:port`, for example `203.0.113.10:443`.

A **connection** is not identified by the server port alone. It is identified by the **5-tuple**:

```
(protocol, source IP, source port, destination IP, destination port)
(TCP,      198.51.100.7, 52814,     203.0.113.10,   443)
```

This is why one server port (443) can serve thousands of clients: every client brings a different source IP and/or source port, so each 5-tuple is unique. The kernel uses the 5-tuple to hash an incoming packet to the right socket. The practical limit for one client IP talking to one server `IP:port` is the number of distinct source ports, roughly 28,000 by default on Linux (see port exhaustion below).

### Port ranges

| Range | Name | Use |
| --- | --- | --- |
| 0-1023 | **Well-known** (system) ports | 22 SSH, 25 SMTP, 53 DNS, 80 HTTP, 443 HTTPS. On Linux, binding needs root or `CAP_NET_BIND_SERVICE` (or lowering `net.ipv4.ip_unprivileged_port_start`) |
| 1024-49151 | **Registered** ports | 5432 PostgreSQL, 6379 Redis, 3306 MySQL, 8080 alt-HTTP; assigned by IANA on request |
| 49152-65535 | **Dynamic / private** | IANA's suggested ephemeral range |

**Ephemeral ports** are the temporary source ports the OS picks for outgoing connections. Linux does not use IANA's range by default; it uses `net.ipv4.ip_local_port_range`, default `32768 60999` (about 28,000 ports). Windows and modern BSDs use 49152-65535. Port 0 passed to `bind` means "kernel, pick a free one", which is how tests grab a free port.

### Socket types

A socket is created with `socket(domain, type, protocol)`.

| Kind | Domain / type | What it is | Example use |
| --- | --- | --- | --- |
| **Stream socket** | `AF_INET` + `SOCK_STREAM` (TCP) | Reliable, ordered byte stream; no message boundaries | HTTP, SSH, databases |
| **Datagram socket** | `AF_INET` + `SOCK_DGRAM` (UDP) | Individual unreliable messages, boundaries kept | DNS, game state, QUIC |
| **Raw socket** | `SOCK_RAW` | You build the IP/ICMP header yourself; needs privileges | `ping`, `traceroute`, packet crafting |
| **Unix domain socket** | `AF_UNIX` | Local IPC through a filesystem path or abstract name, no network stack, supports passing file descriptors | Docker daemon `/var/run/docker.sock`, PostgreSQL local, nginx to PHP-FPM |
| **IPv6 socket** | `AF_INET6` | Same types over IPv6; a dual-stack socket can accept IPv4 too (`IPV6_V6ONLY=0`) | See [[ipv6]] |
| **Netlink / packet sockets** | `AF_NETLINK`, `AF_PACKET` | Kernel configuration and link-layer capture | `ip` command, tcpdump |

Because a TCP socket is a **byte stream**, one `send` of 100 bytes may arrive as two `recv` calls of 60 and 40 bytes, and two sends may merge into one recv. Applications must add their own framing (length prefix, delimiter, HTTP's `Content-Length`).

### The server and client API

```mermaid
sequenceDiagram
  participant S as Server
  participant K as Kernel
  participant C as Client
  S->>K: socket()
  S->>K: bind(0.0.0.0:8080)
  S->>K: listen(backlog)
  C->>K: socket()
  C->>K: connect(server:8080)
  K-->>C: SYN, SYN-ACK, ACK
  S->>K: accept()
  K-->>S: new connected socket
  C->>S: send / recv data
  C->>S: close()
```

- **`socket()`** creates the endpoint and returns a **file descriptor** (an integer handle; on Linux sockets are files).
- **`bind(addr, port)`** attaches a local address and port. Binding to `0.0.0.0` (or `::`) means "all interfaces"; binding to `127.0.0.1` means loopback only and is unreachable from other machines, a classic "works locally, not in Docker" bug.
- **`listen(backlog)`** turns the socket into a **listening socket** that the kernel completes handshakes for.
- **`accept()`** removes one completed connection from the queue and returns a **new** socket for that client. The listening socket keeps listening. So a server with 1,000 clients holds 1,001 sockets.
- **`connect(addr, port)`** (client) triggers the three-way handshake. If the client never called `bind`, the kernel picks the source IP by routing and the source port from the ephemeral range.
- **`send` / `recv`** (also `read` / `write`) move bytes. **`close`** releases the descriptor; **`shutdown(SHUT_WR)`** half-closes, telling the peer "I am done sending" while still reading.

UDP skips `listen`/`accept`/`connect`: call `bind`, then `recvfrom` and `sendto` with an address each time.

### Backlog: the two queues

A TCP server's kernel keeps two queues per listening socket:

1. **SYN queue** (half-open): connections that received a SYN and sent SYN-ACK, waiting for the final ACK.
2. **Accept queue** (completed): connections whose handshake finished but the application has not called `accept()` yet.

The `backlog` argument of `listen()` caps the **accept queue**; the kernel also caps it to `net.core.somaxconn` (default 4096 since Linux 5.4, earlier kernels 128). If the application is slow to `accept` and the queue fills, new handshakes are dropped or ignored, and clients see connect timeouts or retries with 1, 3, 7 second backoffs even though the server "is up". Check with `ss -ltn`: for listening sockets `Recv-Q` is the current accept queue length and `Send-Q` is its maximum. `netstat -s | grep -i listen` shows overflow counters. The SYN queue is protected by **SYN cookies** (`net.ipv4.tcp_syncookies`), which encode state into the sequence number so a SYN flood does not exhaust memory (see [[network-security-attacks]]).

### I/O models for many connections

A blocking `accept`/`recv` per connection works, but one thread per connection stops scaling at thousands of clients.

| Model | How it works | Used by |
| --- | --- | --- |
| **Blocking, thread per connection** | Each thread blocks in `recv` | Classic Apache prefork, simple Java servers |
| **Non-blocking + `select` / `poll`** | One thread asks "which of these N sockets is ready?"; cost grows with N, `select` limited to 1024 fds | Older servers, portable code |
| **`epoll`** (Linux), **`kqueue`** (BSD/macOS) | Kernel keeps the interest list; you get only ready sockets, O(ready) per call | nginx, Node.js (libuv), Redis, Python asyncio |
| **`io_uring`** (Linux 5.1+) | Shared submission/completion rings; batch syscalls, true async | High-performance servers, newer runtimes |
| **IOCP** (Windows) | Completion-based async I/O | .NET, Windows servers |

This event-loop design is what lets one Node.js or nginx process hold tens of thousands of idle connections (the "C10K problem").

### Useful socket options

- **`SO_REUSEADDR`**: allow `bind` to a port that has old connections in TIME_WAIT. Without it, restarting a server often fails with `Address already in use`. (It does not let two live listeners share a port.)
- **`SO_REUSEPORT`** (Linux 3.9+): multiple sockets/processes bind the **same** port and the kernel load-balances incoming connections among them; used by nginx (`reuseport`) and some Go/Rust servers to scale across cores.
- **`TCP_NODELAY`**: disable Nagle's algorithm so small writes are sent immediately; important for latency-sensitive RPC.
- **`SO_KEEPALIVE`** and `TCP_KEEPIDLE/INTVL/CNT`: probe idle connections to detect dead peers and keep NAT entries alive.
- **`SO_RCVBUF` / `SO_SNDBUF`**: buffer sizes, which cap throughput on high-latency links (bandwidth-delay product).
- **`SO_LINGER`**: control what `close` does with unsent data; a zero linger sends RST instead of FIN.

### Port exhaustion and TIME_WAIT

The side that closes a TCP connection first enters **TIME_WAIT** for 60 seconds on Linux (2 times the maximum segment lifetime). The 5-tuple stays reserved so delayed packets from the old connection cannot corrupt a new one. If a client opens and closes many short connections to the same destination `IP:port`, each holds a source port for about a minute:

```
28,232 ephemeral ports / 60 s  =  about 470 new connections per second sustained
```

Beyond that, `connect()` fails with `EADDRNOTAVAIL` ("Cannot assign requested address"). This is **port exhaustion**. It commonly appears on load balancers, reverse proxies talking to one upstream, or a service hammering one database without a pool. Fixes, in order of preference:

1. **Reuse connections**: HTTP keep-alive, connection pools, HTTP/2 multiplexing ([[http2]]).
2. **Widen the range**: `sysctl -w net.ipv4.ip_local_port_range="1024 65000"` (about 64,000 ports).
3. **Add destination or source IPs**: a second upstream IP or extra source IPs multiplies the 5-tuple space.
4. **`net.ipv4.tcp_tw_reuse=1`**: lets outgoing connections reuse TIME_WAIT sockets when safe (uses TCP timestamps). Avoid the long-removed `tcp_tw_recycle`, which broke clients behind NAT.
5. Let the **server** close first so TIME_WAIT lands there (only if it has few clients).

Servers can also exhaust **file descriptors** (`ulimit -n`, `EMFILE: too many open files`), a separate limit from ports.

## Example

### Echo server and client in Python

```python
# server.py: handles clients one at a time with a thread each
import socket, threading

def handle(conn, addr):
    with conn:                                    # closes the socket on exit
        while data := conn.recv(4096):            # b"" means peer closed
            conn.sendall(data.upper())            # sendall loops until all bytes are sent

srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)   # restart without "Address in use"
srv.bind(("0.0.0.0", 9000))                       # all interfaces
srv.listen(128)                                   # accept-queue size hint
print("listening on :9000")
while True:
    conn, addr = srv.accept()                     # blocks; returns a NEW socket
    print("client", addr)
    threading.Thread(target=handle, args=(conn, addr), daemon=True).start()
```

```python
# client.py
import socket
with socket.create_connection(("127.0.0.1", 9000)) as s:   # resolves + connect
    s.sendall(b"hello")
    print(s.recv(4096))                           # b'HELLO'
    print(s.getsockname())                        # ('127.0.0.1', 51734): ephemeral port
```

### The same in Node.js (event loop, no threads)

```js
// server.mjs
import net from "node:net";
net.createServer((sock) => {
  console.log("client", sock.remoteAddress, sock.remotePort);
  sock.on("data", (buf) => sock.write(buf.toString().toUpperCase()));
  sock.on("error", () => sock.destroy());          // never leave errors unhandled
}).listen(9000, "0.0.0.0", () => console.log("listening on :9000"));

// client.mjs
import net from "node:net";
const c = net.connect(9000, "127.0.0.1", () => c.write("hello"));
c.on("data", (b) => { console.log(b.toString()); c.end(); });   // HELLO
```

### Inspecting sockets on Linux

```bash
$ ss -ltnp 'sport = :9000'                # listening sockets on port 9000
State   Recv-Q  Send-Q  Local Address:Port  Peer Address:Port  Process
LISTEN  0       128     0.0.0.0:9000       0.0.0.0:*          users:(("python3",pid=4121,fd=3))

$ ss -tan state established '( dport = :9000 )'      # live connections to it
$ ss -s                                               # totals incl. timewait count
$ sysctl net.ipv4.ip_local_port_range net.core.somaxconn
net.ipv4.ip_local_port_range = 32768	60999
net.core.somaxconn = 4096
```

In `ss -ltn` output the `Recv-Q` of a LISTEN socket staying near `Send-Q` means the accept queue is full: the app is not calling `accept` fast enough.

## Pitfalls

- **Assuming one `send` equals one `recv`.** TCP has no message boundaries. Always frame messages and loop until you have read the full length.
- **Using `send` instead of `sendall`** in Python (or ignoring partial writes in C): `send` may write only part of the buffer.
- **Binding to `127.0.0.1` inside a container** and wondering why the published port is unreachable. Bind `0.0.0.0` in containers.
- **Forgetting `SO_REUSEADDR`** so a quick restart fails with `Address already in use` while old sockets sit in TIME_WAIT.
- **No connection pooling** to a database or upstream, which burns ephemeral ports and TIME_WAIT slots and adds a handshake per request.
- **Ignoring `EMFILE`/file descriptor limits.** Each connection is a descriptor; raise `ulimit -n` and `LimitNOFILE` for busy servers.
- **Listening on a public interface by accident.** Binding Redis or a debug port to `0.0.0.0` without auth is a common incident cause; bind to private interfaces or use firewalls.
- **Blocking calls with no timeout.** A half-open connection can block `recv` forever; set timeouts and keepalives.

> **Note:** A listening port does not mean a service is healthy, and a successful `connect` only proves the kernel completed a handshake, which can happen even when the application is hung (the kernel completes handshakes into the accept queue). Health checks should send a real request.

## Revision questions

<details>
<summary>What uniquely identifies a TCP connection, and why can one server port handle many clients?</summary>

The 5-tuple: protocol, source IP, source port, destination IP, destination port. Each client has a different source IP/port, so every connection to the same server `IP:443` has a unique tuple and the kernel can demultiplex packets to the right socket.

</details>

<details>
<summary>What is the difference between the listening socket and the socket returned by accept()?</summary>

The listening socket only represents the server's `IP:port` and a queue of completed handshakes. Each `accept()` returns a new connected socket bound to one specific 5-tuple, used for data exchange with that client. The listener keeps accepting more.

</details>

<details>
<summary>Clients intermittently time out connecting to a healthy server under load. How do you investigate the backlog?</summary>

Run `ss -ltn` and look at the LISTEN socket: `Recv-Q` close to `Send-Q` means the accept queue is full. Check `netstat -s` for listen overflows/drops. Fixes: make the app accept faster (more workers, non-blocking event loop), raise the `listen` backlog and `net.core.somaxconn`, and check SYN cookies for floods.

</details>

<details>
<summary>What is port exhaustion, and how do you fix it?</summary>

A client running out of free ephemeral ports to a given destination because closed connections linger in TIME_WAIT (60 s on Linux). With about 28,000 default ports that is roughly 470 new connections per second to one destination. Fix by reusing connections (keep-alive, pools, HTTP/2), widening `ip_local_port_range`, using more destination/source IPs, or enabling `tcp_tw_reuse` for outgoing connections.

</details>

<details>
<summary>What is the difference between SO_REUSEADDR and SO_REUSEPORT?</summary>

`SO_REUSEADDR` lets you bind a port that has lingering TIME_WAIT connections, so restarts work; it does not allow two active listeners. `SO_REUSEPORT` (Linux 3.9+) lets several sockets bind the identical `IP:port` simultaneously and the kernel distributes incoming connections among them, used to scale accept across processes or cores.

</details>

<details>
<summary>Why do epoll-based servers scale better than select-based ones?</summary>

`select` and `poll` pass the full set of descriptors to the kernel and scan all of them on every call (O(N), select capped at 1024). `epoll` registers interest once and returns only the ready descriptors, so cost scales with active connections, not total connections.

</details>

## Related

- [[tcp]] for the handshake, TIME_WAIT and state machine behind these calls
- [[udp]] for datagram sockets
- [[nat-and-firewalls]] for how NAT rewrites the 5-tuple and port mappings
- [[network-debugging]] for `ss`, `nc`, `tcpdump` in practice
- [[proxies-load-balancers]] for proxies that exhaust ports toward upstreams
- [[network-models]] for where the transport layer sits
- [[backend/web-servers-reverse-proxies]] for server processes built on these sockets
