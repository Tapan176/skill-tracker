---
title: "TCP in depth"
summary: "How TCP gives a reliable ordered byte stream over IP: segments, the three-way handshake, sequence and ack numbers, retransmission, flow control, connection states including TIME_WAIT, teardown, Nagle and keepalive."
parent: null
order: 40
level: intermediate
tags: [networking, tcp, transport, interview]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9293
  - https://www.rfc-editor.org/rfc/rfc6298
  - https://www.rfc-editor.org/rfc/rfc7323
  - https://www.rfc-editor.org/rfc/rfc1122
  - https://man7.org/linux/man-pages/man7/tcp.7.html
  - https://datatracker.ietf.org/doc/html/rfc6824
---

## TL;DR

**TCP (Transmission Control Protocol)** turns the unreliable, packet-based IP network into a **reliable, ordered, bidirectional byte stream** between two processes. It does this with a **three-way handshake**, **sequence numbers** and **acknowledgements**, **retransmission** of lost data, a **receive window** for flow control, and (covered in [[tcp-congestion-control]]) congestion control. Connections follow a state machine, and the closing side's **TIME_WAIT** state and options like **Nagle's algorithm** and **keepalive** show up constantly in production incidents and interviews.

## Explained simply

### The problem, before any jargon

The internet underneath your programs is sloppy. It moves data in small chunks called **packets**, and each packet travels on its own. Some get lost, some arrive twice, some arrive in the wrong order, and nothing tells the sender which. If you sent a web page that way, the browser might get paragraph three before paragraph one, or never get paragraph two at all.

Most programs do not want to deal with that. They want to write bytes into one end of a pipe and have exactly those bytes, in exactly that order, come out the other end. **TCP (Transmission Control Protocol)** is the layer that builds that pipe on top of the sloppy packet network. It runs inside the operating system (the **kernel**), so every program on the machine gets it for free.

### The picture to keep in your head

Imagine two people dictating a long letter over a crackly phone line.

- Before dictating, they check that both can hear each other: "Can you hear me?", "Yes, can you hear me?", "Yes." That three-step check is the **three-way handshake**, made of messages called **SYN**, **SYN-ACK** and **ACK**.
- The speaker numbers every *letter* (character) of the dictation, not every sentence. Those numbers are **sequence numbers**. TCP counts bytes.
- Every so often the listener says "I have everything up to character 1499, give me 1500 next." That is an **acknowledgement (ACK)**. It is **cumulative**: one ACK covers everything before it.
- If the speaker hears no confirmation for a while, they repeat the missing part. That is **retransmission**, and the waiting period is the **retransmission timeout (RTO)**.
- The listener also says how much room is left on their notepad: "I can take 64,000 more characters." That is the **receive window**, and respecting it is **flow control**. It stops a fast speaker from overwhelming a slow writer.
- At the end, each person separately says "I'm done talking" (**FIN**) and the other confirms (**ACK**). The person who hung up first stays on the line a little longer in case their last "got it" was lost. That waiting period is **TIME_WAIT**.

Each chunk of dictation, with its number and the bookkeeping attached, is a **segment**: a TCP header plus some data, carried inside one IP packet.

Where the analogy breaks: the listener does not hear "sentences". TCP keeps no record of where one of your messages ends and the next begins. It is a **byte stream**, so your program must mark message boundaries itself.

### Step by step: one lost segment

A sender has 1,500 bytes to send and chops them into three segments of 500 bytes. The first byte is numbered 1000.

| Step | Sender does | Network | Receiver has | Receiver replies |
| --- | --- | --- | --- | --- |
| 1 | Sends seq=1000, 500 bytes | Delivered | bytes 1000 to 1499 | ack=1500 |
| 2 | Sends seq=1500, 500 bytes | **Lost** | still up to 1499 | nothing for this one |
| 3 | Sends seq=2000, 500 bytes | Delivered | 1000 to 1499, plus a gap, plus 2000 to 2499 | ack=1500 again, "and I also hold 2000 to 2500" |
| 4 | Sees ack=1500 repeated | | | |
| 5 | Resends seq=1500 | Delivered | 1000 to 2499, no gap | ack=2500 |

Things to notice:

1. In step 3 the receiver cannot say "ack=2500" because byte 1500 is missing. A cumulative ACK can only point at the first hole, so it repeats 1500. That repeat is a **duplicate ACK**.
2. The extra note "I also hold 2000 to 2500" is **SACK (selective acknowledgement)**. It lets the sender resend only the hole, not everything after it.
3. After three duplicate ACKs, real TCP resends immediately instead of waiting for the timer. This is **fast retransmit**. If no ACKs come back at all, the RTO timer fires instead, and that timer doubles on each retry.
4. The program reading on the receiver side never saw the gap. It got bytes 1000 to 2499 in order, just slightly later. That delay is called **head-of-line blocking**: one missing piece holds up everything behind it.

### Why the window limits speed

The sender may only have as many unacknowledged bytes "in flight" as the receiver's window allows, then it must wait for ACKs. So a single connection can move at most one window per round trip (**RTT**, the time for a message to go and an ACK to come back). With a 64 KB window and a 100 ms RTT, that is about 655,360 bytes per second, roughly 5.2 Mbit/s, even on a fast link. The **window scale** option, agreed during the handshake, allows much bigger windows so long-distance connections can go fast.

Separately, the sender also slows down when the *network* looks overloaded. That is **congestion control**, a different topic; flow control protects the receiver, congestion control protects the network.

### Connection states you will see in tools

The kernel tracks each connection in a named **state**. Three matter most in practice:

- **ESTABLISHED**: handshake done, data flowing.
- **CLOSE_WAIT**: the other side said FIN, but *your* program has not closed its socket yet. Lots of these means your code forgot to call `close()`.
- **TIME_WAIT**: your side closed first and is waiting (60 seconds on Linux) before the connection's address pair can be reused. Thousands of these is usually normal on a busy client.

A connection is identified by four values, the **4-tuple**: source IP, source port, destination IP, destination port. TIME_WAIT blocks that exact 4-tuple, which is why a client opening very many short connections to one server can run out of source ports.

### Two small settings with big effects

- **Nagle's algorithm** holds back tiny writes until earlier data is acknowledged, to avoid sending 40 bytes of headers for 1 byte of data. Combined with the receiver's habit of delaying ACKs, it can add 40 to 200 ms of waiting. Latency-sensitive programs turn it off with `TCP_NODELAY`.
- **Keepalive** sends a probe over an idle connection to check the other side is still there. It is off by default, and on Linux the default first probe comes after 2 hours, which is far too slow behind cloud load balancers.

### When you will meet this

- A protocol bug where one `send()` arrives as two `recv()` calls: TCP is a byte stream, so frame your messages.
- `ss` or `netstat` output full of CLOSE_WAIT (an application leak) or TIME_WAIT (usually fine).
- Random 40 ms delays on small request-response traffic: Nagle plus delayed ACK.
- Long-distance transfers that are slow on a fast link: window divided by RTT.
- Idle connections that die silently behind a NAT or load balancer: keepalive or heartbeats.
- Interview questions about the handshake, retransmission and TIME_WAIT.

## Core idea

### What TCP promises (and what it does not)

IP delivers individual **datagrams** best-effort: they can be lost, duplicated, reordered or corrupted. TCP (RFC 9293, which consolidates the original RFC 793) adds:

- **Connection orientation**: both sides set up state before data flows.
- **Reliability**: every byte is acknowledged or retransmitted.
- **Ordering**: bytes are delivered to the application in the order sent.
- **Flow control**: a fast sender cannot overrun a slow receiver.
- **Congestion control**: the sender slows down when the network is overloaded.
- **Full duplex**: both directions carry data independently.

It does **not** preserve message boundaries. TCP is a **byte stream**: one `send(100)` may arrive as two `recv` calls of 60 and 40 bytes, or two sends may merge into one read. Applications must frame messages (length prefix, delimiters, HTTP's `Content-Length`). It also does not guarantee latency or that data was processed by the application: an ACK means "the remote kernel has it".

A connection is identified by the **4-tuple** (source IP, source port, destination IP, destination port); with the protocol it is the **5-tuple**. Ports are in [[sockets-and-ports]].

### The segment

A **segment** is a TCP header plus data, carried inside an IP packet. The header (20 bytes minimum, up to 60 with options):

| Field | Purpose |
| --- | --- |
| Source / destination port (16 bit each) | Demultiplex to processes |
| **Sequence number** (32 bit) | Byte offset of the first data byte in this segment |
| **Acknowledgement number** (32 bit) | Next byte the sender of this segment expects to receive |
| Data offset, reserved | Header length |
| **Flags** | `SYN` (open), `ACK` (ack field valid), `FIN` (close), `RST` (abort), `PSH` (push), `URG`, `ECE`/`CWR` (congestion signalling) |
| **Window** (16 bit) | Receive window: how many more bytes the sender may send |
| Checksum | Covers header, data and a pseudo-header with IPs |
| Options | **MSS**, **window scale**, **SACK**, **timestamps** |

**MSS (maximum segment size)** is the largest data payload per segment, usually 1460 bytes on Ethernet (1500 MTU minus 20 IP and 20 TCP). It is announced in the SYN.

### Three-way handshake

Before data, both sides agree on starting **initial sequence numbers (ISN)** and options.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: SYN seq=x, MSS, WScale, SACK
  S-->>C: SYN-ACK seq=y, ack=x+1
  C->>S: ACK seq=x+1, ack=y+1
  Note over C,S: ESTABLISHED, data may flow
```

- The client sends **SYN** with a random ISN `x`. A SYN consumes one sequence number.
- The server replies **SYN-ACK** with its own ISN `y` and `ack = x+1`.
- The client sends **ACK** with `ack = y+1` (and may carry data in this packet).

ISNs are randomised for security (so attackers cannot guess sequence numbers and inject packets) and so that stale packets from old connections are unlikely to be accepted. Cost: 1 RTT before the client can send its request. **TCP Fast Open (TFO, RFC 7413)** lets repeat clients send data in the SYN, but middlebox problems limit its use.

**SYN flood**: attackers send many SYNs and never complete the handshake, filling the server's half-open queue. **SYN cookies** encode connection state in the sequence number so no memory is used until the final ACK.

### Sequence numbers, acknowledgements and retransmission

Sequence numbers count **bytes**, not segments. If a segment has `seq=1000` and 500 bytes of data, the receiver replies `ack=1500`: "I have everything up to 1499, send 1500 next". ACKs are **cumulative**.

```mermaid
sequenceDiagram
  participant S as Sender
  participant R as Receiver
  S->>R: seq=1000 len=500
  S->>R: seq=1500 len=500 (lost)
  S->>R: seq=2000 len=500
  R-->>S: ack=1500
  R-->>S: ack=1500 SACK 2000-2500
  Note over S: duplicate ack, fast retransmit seq=1500
  S->>R: seq=1500 len=500
  R-->>S: ack=2500
```

Loss detection:

- **Retransmission timeout (RTO)**: the sender keeps a timer for unacknowledged data. RTO is computed from smoothed RTT and its variance (RFC 6298), has a floor of 1 second in the RFC (Linux uses a minimum of 200 ms) and **doubles on each retransmission** (exponential backoff). RTO events are costly: the sender also collapses its congestion window.
- **Fast retransmit**: three duplicate ACKs for the same number imply a later segment arrived, so the sender retransmits the missing one immediately, without waiting for the timer.
- **SACK (selective acknowledgement, RFC 2018)**: the receiver tells which out-of-order ranges it already holds, so the sender retransmits only the holes.
- **Delayed ACK**: receivers wait up to about 40-200 ms (or until two full segments) to combine ACKs; this interacts with Nagle (below).

### Flow control: the receive window

The receiver advertises a **window** (`rwnd`) in each ACK: how many bytes of buffer space remain. The sender may have at most `rwnd` unacknowledged bytes in flight (a **sliding window**). If the application reads slowly, the window shrinks, possibly to **zero**; the sender then sends **window probes** until the window reopens.

The 16-bit field would limit the window to 64 KB, so the **window scale** option (RFC 7323, negotiated in the SYN) multiplies it by up to 2^14 (about 1 GB). The throughput ceiling for a single connection is `window / RTT`: with a 64 KB window and 100 ms RTT, the maximum is about 5.2 Mbit/s no matter how fast the link is. This is the **bandwidth-delay product (BDP)**: to fill a 1 Gbit/s, 100 ms path you need about 12.5 MB in flight.

Flow control protects the **receiver**; congestion control ([[tcp-congestion-control]]) protects the **network**. The sender's actual limit is `min(rwnd, cwnd)`.

### Connection states

```mermaid
stateDiagram-v2
  [*] --> CLOSED
  CLOSED --> LISTEN: passive open
  CLOSED --> SYN_SENT: active open, send SYN
  LISTEN --> SYN_RCVD: recv SYN, send SYN-ACK
  SYN_SENT --> ESTABLISHED: recv SYN-ACK, send ACK
  SYN_RCVD --> ESTABLISHED: recv ACK
  ESTABLISHED --> FIN_WAIT_1: close, send FIN
  ESTABLISHED --> CLOSE_WAIT: recv FIN, send ACK
  FIN_WAIT_1 --> FIN_WAIT_2: recv ACK
  FIN_WAIT_2 --> TIME_WAIT: recv FIN, send ACK
  CLOSE_WAIT --> LAST_ACK: close, send FIN
  LAST_ACK --> CLOSED: recv ACK
  TIME_WAIT --> CLOSED: 2 x MSL timeout
```

States you must recognise in `ss`/`netstat` output:

| State | Meaning | Trouble sign |
| --- | --- | --- |
| LISTEN | Server waiting for connections | Missing = service not bound |
| SYN_SENT / SYN_RCVD | Handshake in progress | Many SYN_RECV = SYN flood or backlog overflow |
| ESTABLISHED | Data flowing | Normal |
| FIN_WAIT_2 | We closed, waiting for the peer's FIN | Peer never closes |
| CLOSE_WAIT | Peer closed; **our application has not** | A pile-up means a **leak**: app forgot `close()` |
| TIME_WAIT | We closed first and wait before reuse | Many is normal; can exhaust ports |

### Teardown and TIME_WAIT

Each direction is closed separately: **FIN** from one side, **ACK** from the other (a four-step teardown, often 3 packets when the ACK and FIN combine). A **RST** aborts immediately, discarding data, and is sent for packets to closed ports, on application abort (`SO_LINGER` zero), or by middleboxes.

The side that **actively closes first** enters **TIME_WAIT** and stays for **2 x MSL** (maximum segment lifetime; Linux fixes it at **60 seconds**). It exists for two reasons: (1) to retransmit the final ACK if the peer's FIN is repeated, and (2) to let stray old segments from this connection die out so they are not mistaken for a new connection with the same 4-tuple. A sockets in TIME_WAIT costs little memory, but each blocks the 4-tuple, so a client opening thousands of short connections to one server IP:port can exhaust its ephemeral ports (about 28,000 by default on Linux, `net.ipv4.ip_local_port_range` 32768-60999). Mitigation: reuse connections (keep-alive, pooling), spread over more destination IPs, widen the port range, or enable `net.ipv4.tcp_tw_reuse` for outbound connections (safe with timestamps). Avoid the removed `tcp_tw_recycle`, which broke NAT clients. Setting `SO_REUSEADDR` lets a restarted server bind its port while old connections linger in TIME_WAIT.

### Nagle's algorithm and delayed ACK

Sending many tiny segments wastes bandwidth (40 bytes of headers for 1 byte of data). **Nagle's algorithm** says: if there is unacknowledged data in flight, buffer small writes until an ACK arrives or a full MSS accumulates. It combines poorly with the receiver's **delayed ACK**: a write-write-read pattern (two small sends, then waiting for a reply) can stall about 40 ms (Linux) up to 200 ms while each side waits for the other. Latency-sensitive protocols (RPC, games, interactive SSH, Redis clients) set **`TCP_NODELAY`** to disable Nagle, usually combined with batching in the application. Linux also offers `TCP_QUICKACK` and `TCP_CORK`.

### Keepalive and dead connections

An idle TCP connection sends nothing, so a crashed peer or a NAT that dropped state is never noticed. **TCP keepalive** (off by default; enable with `SO_KEEPALIVE`) sends a probe after an idle time. Linux defaults: `tcp_keepalive_time` 7200 s (2 hours), `tcp_keepalive_intvl` 75 s, `tcp_keepalive_probes` 9, so detecting death can take over 2 hours; tune per socket (`TCP_KEEPIDLE`, `TCP_KEEPINTVL`, `TCP_KEEPCNT`) to 30-60 seconds when behind NAT gateways or load balancers, or use application-level heartbeats (more reliable, as they test the app too). `TCP_USER_TIMEOUT` bounds how long unacknowledged data may remain.

### Related options worth knowing

- **Timestamps** (RFC 7323): better RTT measurement and protection against wrapped sequence numbers (PAWS).
- **ECN**: routers mark packets instead of dropping them when congested.
- **Listen backlog**: `listen(fd, backlog)` and `net.core.somaxconn` bound the accept queue; overflow drops SYN or ACK, leading to client retries and slow connects.
- **MPTCP** (RFC 8684): one connection over multiple paths (used by iOS for Siri, and on Linux since 5.6).
- **Limits of TCP**: head-of-line blocking (one lost segment stalls all later bytes), a handshake cost and ossification by middleboxes; motivations for [[http3-quic]].

### Open and close variants, RST causes and timers

The textbook three-way handshake is the common case, but TCP defines others:

| Variant | What happens | Where seen |
| --- | --- | --- |
| **Normal open** | Client SYN, server SYN-ACK, client ACK | Almost always |
| **Simultaneous open** | Both ends send SYN at once and both reach SYN_RCVD, then ESTABLISHED (four segments) | NAT hole punching, rare |
| **TCP Fast Open** (RFC 7413) | Data rides in the SYN with a cookie from a previous connection, saving one RTT | Limited by middlebox support |
| **SYN cookies** | Server encodes state in its sequence number and keeps no half-open entry | Defence against SYN floods |
| **Graceful close** | FIN and ACK in each direction | Normal teardown |
| **Half-close** | One side sends FIN (`shutdown(SHUT_WR)`) but still reads until the peer finishes | Protocols that signal "end of request" then wait for the reply |
| **Simultaneous close** | Both send FIN at once; both pass through CLOSING | Rare |
| **Abortive close** | RST discards pending data | Crashed app, `SO_LINGER` 0, closed port |

Common causes of a **RST**: connecting to a port nobody listens on, data arriving for a connection the host no longer knows (after reboot or NAT timeout), a firewall or load balancer injecting resets on idle timeout, and an application closing a socket with unread data.

TCP runs several **timers**:

| Timer | Purpose | Typical value |
| --- | --- | --- |
| **Retransmission (RTO)** | Resend unacknowledged data | Starts near RTT, min 200 ms on Linux, doubles each retry |
| **Delayed ACK** | Wait to piggyback or batch ACKs | Up to 40 ms on Linux (200 ms on some stacks) |
| **Persist** | Probe a zero window | Exponential backoff |
| **Keepalive** | Test an idle peer | 2 hours by default on Linux, configurable |
| **TIME_WAIT (2 x MSL)** | Absorb stray segments, resend final ACK | 60 s on Linux |
| **Connection establishment** | Give up on SYN retries | About 127 s with default retries on Linux |

## Example

### 1. Watching the handshake and teardown

```bash
sudo tcpdump -i any -nn 'tcp port 8080' &
python3 -m http.server 8080 &
curl -s localhost:8080 -o /dev/null
```

Illustrative output (loopback, sequence numbers relative):

```text
IP 127.0.0.1.51210 > 127.0.0.1.8080: Flags [S],  seq 0, win 65495, options [mss 65483,sackOK,TS val 1 ecr 0,nop,wscale 7], length 0
IP 127.0.0.1.8080 > 127.0.0.1.51210: Flags [S.], seq 0, ack 1, win 65483, options [mss 65483,sackOK,TS val 1 ecr 1,nop,wscale 7], length 0
IP 127.0.0.1.51210 > 127.0.0.1.8080: Flags [.],  ack 1, win 512, length 0
IP 127.0.0.1.51210 > 127.0.0.1.8080: Flags [P.], seq 1:78, ack 1, length 77: HTTP: GET / HTTP/1.1
...
IP 127.0.0.1.8080 > 127.0.0.1.51210: Flags [F.], seq 1204, ack 78, length 0
IP 127.0.0.1.51210 > 127.0.0.1.8080: Flags [F.], seq 78, ack 1205, length 0
```

`S` = SYN, `S.` = SYN-ACK, `.` = ACK, `P.` = PSH+ACK, `F.` = FIN+ACK. Note the options negotiated in the SYNs.

### 2. Inspecting socket states

```bash
ss -tan state time-wait | wc -l          # count TIME_WAIT sockets
ss -tan state close-wait                 # application leaks: peer closed, we did not
ss -ti dst 93.184.215.14                 # per connection: rtt, cwnd, retrans, sack
# ESTAB 0 0 192.168.1.20:51234 93.184.215.14:443
#   cubic wscale:7,7 rto:204 rtt:23.4/3.1 mss:1448 cwnd:10 bytes_sent:1503 retrans:0/0
ss -s                                    # summary by state
```

### 3. A framed TCP echo with TCP_NODELAY (Python and TypeScript)

```python
import socket, struct

srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)   # restart without TIME_WAIT bind error
srv.bind(("127.0.0.1", 9000)); srv.listen(128)               # backlog 128

conn, _ = srv.accept()
conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)   # disable Nagle for small replies
conn.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)   # detect dead peers (tune intervals too)

def recv_exact(sock, n):                 # TCP is a stream: loop until n bytes arrive
    buf = b""
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk: raise ConnectionError("peer closed")
        buf += chunk
    return buf

(length,) = struct.unpack("!I", recv_exact(conn, 4))        # 4-byte length prefix = message frame
msg = recv_exact(conn, length)
conn.sendall(struct.pack("!I", len(msg)) + msg)             # echo back with the same framing
```

```ts
import net from "node:net";

const server = net.createServer((sock) => {
  sock.setNoDelay(true);                  // TCP_NODELAY
  sock.setKeepAlive(true, 30_000);        // first probe after 30 s idle
  let buf = Buffer.alloc(0);
  sock.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);    // chunks may split or merge messages
    while (buf.length >= 4 && buf.length >= 4 + buf.readUInt32BE(0)) {
      const len = buf.readUInt32BE(0);
      sock.write(buf.subarray(0, 4 + len));   // echo one full frame
      buf = buf.subarray(4 + len);
    }
  });
});
server.listen(9000);
```

Both implementations frame messages themselves because TCP does not.

### 4. Throughput arithmetic

Window 64 KB (no scaling), RTT 80 ms: max rate = 65,536 bytes / 0.08 s = 819,200 B/s, about 6.6 Mbit/s. With scaling and a 4 MB window on the same path: 4,194,304 / 0.08 = about 52 MB/s, about 420 Mbit/s, then limited by congestion control and loss.

## Pitfalls

- **Assuming `send()` equals one `recv()`.** TCP preserves bytes, not messages. Always frame.
- **CLOSE_WAIT pile-ups.** They are almost always an application bug (sockets not closed, or connection-pool leak), not a network problem.
- **Blaming TIME_WAIT for everything.** Thousands of TIME_WAIT sockets are normal on busy clients and proxies; they matter only when ephemeral ports or a 4-tuple space run out. Fix by reusing connections, not by `tcp_tw_recycle` (removed in Linux 4.12).
- **Nagle plus delayed ACK latency spikes** of 40-200 ms on request-response protocols with several small writes. Use `TCP_NODELAY` and write whole messages with one call or `writev`.
- **Relying on default keepalive.** Two hours is useless behind NAT or cloud load balancers whose idle timeouts are typically 60 s to 350 s. Set application heartbeats or tuned keepalives.
- **Ignoring backlog and `somaxconn`.** Accept queue overflow causes SYN drops that look like random connect timeouts under load.
- **A lost ACK is not a lost request.** After a timeout the client cannot know whether the server processed the request. Make operations idempotent ([[system-design/idempotency-exactly-once]]).
- **Treating ACK as processed.** It means the peer's kernel buffered the bytes; the app may crash before reading them.

> **Note:** RFC 9293 (2022) is the current TCP specification and obsoletes RFC 793. Congestion control, SACK, window scaling and timestamps are defined in companion RFCs and are expected by it.

## Revision questions

<details>
<summary>Explain the three-way handshake. Why three steps and why random initial sequence numbers?</summary>

SYN (client ISN x), SYN-ACK (server ISN y, ack x+1), ACK (ack y+1). Three steps because both sides must announce and have acknowledged their own ISN; two messages could not confirm the client heard the server. Random ISNs prevent spoofed injection and confusion with old duplicate segments.

</details>

<details>
<summary>How does TCP detect and recover from packet loss?</summary>

Via retransmission timeout (timer from smoothed RTT, doubling on each retry), or earlier via fast retransmit after three duplicate ACKs; SACK lets the sender retransmit only missing ranges. Loss also triggers congestion window reduction.

</details>

<details>
<summary>What is TIME_WAIT, who enters it, and why does it exist?</summary>

The side that closes first enters TIME_WAIT for 2 x MSL (60 s on Linux). It guarantees the last ACK can be retransmitted and old duplicates expire before the 4-tuple is reused. Many TIME_WAIT sockets are normal; avoid exhaustion by reusing connections.

</details>

<details>
<summary>Flow control versus congestion control?</summary>

Flow control (receive window) prevents the sender overrunning the receiver's buffer; congestion control (cwnd) prevents overloading the network. The sender sends at most min(rwnd, cwnd) unacknowledged bytes.

</details>

<details>
<summary>What is Nagle's algorithm and when would you disable it?</summary>

It buffers small writes while earlier data is unacknowledged to avoid tiny packets. Combined with delayed ACKs it adds tens to hundreds of milliseconds to request-response traffic, so latency-sensitive services set TCP_NODELAY and batch writes themselves.

</details>

<details>
<summary>You see thousands of connections in CLOSE_WAIT. What does it mean?</summary>

The remote side sent FIN and the local application has not closed its socket: a resource leak in the app (forgotten close, exception paths, connection pool bug). The kernel cannot fix this; fix the code.

</details>

## Related

- [[network-models]] for where TCP sits
- [[tcp-congestion-control]] for slow start, cwnd and CUBIC/BBR
- [[udp]] for the connectionless alternative
- [[sockets-and-ports]] for the API and port ranges
- [[http3-quic]] for how QUIC avoids TCP's head-of-line blocking
- [[tls]] for what runs on top of the connection
- [[network-debugging]] for tcpdump, ss and Wireshark workflows
- [[operating-systems/os-interview-questions|OS interview questions]] for kernel-side socket buffers
