---
title: "HTTP/3 and QUIC"
summary: "QUIC is a UDP-based, encrypted, multiplexed transport; HTTP/3 maps HTTP onto it. Covers handshakes (1-RTT, 0-RTT), streams, connection IDs and migration, QPACK, loss recovery, Alt-Svc discovery and deployment issues."
parent: http-evolution
order: 20
level: advanced
tags: [networking, http3, quic, udp]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9000
  - https://www.rfc-editor.org/rfc/rfc9001
  - https://www.rfc-editor.org/rfc/rfc9002
  - https://www.rfc-editor.org/rfc/rfc9114
  - https://www.rfc-editor.org/rfc/rfc9204
  - https://www.rfc-editor.org/rfc/rfc7838
  - https://www.rfc-editor.org/rfc/rfc9460
---

## TL;DR

**QUIC** (RFC 9000) is a general-purpose transport built on UDP that provides reliable, ordered **streams**, congestion control and mandatory TLS 1.3 encryption in user space. **HTTP/3** (RFC 9114) is HTTP carried over QUIC. Compared with HTTP/2 over TCP it needs one round trip (or zero on resumption) to start, avoids TCP head-of-line blocking because loss is handled per stream, and survives IP changes through **connection IDs**. Clients learn about it from `Alt-Svc` or DNS HTTPS records and fall back to TCP if UDP is blocked.

## Explained simply

### The problem, before any jargon

When your browser loads a page, it fetches dozens of things from one server: the HTML, stylesheets, scripts, images. For decades these travelled over **TCP**, the internet's standard way to deliver a reliable, in-order stream of bytes, with **TLS** layered on top for encryption. Three things about that combination hurt, especially on phones:

1. **Slow start-up.** TCP first exchanges a greeting (its handshake), then TLS does its own greeting. Each costs a **round trip (RTT)**: the time for a message to reach the server and a reply to come back. Two round trips pass before the first request can even be sent.
2. **One lost packet stalls everything.** TCP promises one single ordered stream. If packet 2 goes missing, packets 3, 4 and 5 are held back until 2 is resent, even if they belong to a completely different file. This is **head-of-line blocking**.
3. **Changing network kills the connection.** TCP identifies a connection by the two IP addresses and ports. Walk out of the house, switch from Wi-Fi to mobile data, your IP changes, and every connection has to start over.

Fixing TCP itself is nearly impossible: it lives inside operating-system kernels and is inspected and rewritten by firewalls and routers all over the internet (people call this **ossification**). So engineers built a new transport, **QUIC**, on top of **UDP**, a bare "send this packet, no promises" protocol that those devices already let through. QUIC adds reliability, ordering and encryption itself, in ordinary application code. **HTTP/3** is simply HTTP running over QUIC.

### The picture to keep in your head

Think of shipping goods between two warehouses.

- **TCP** is a single conveyor belt. Boxes come off in exactly the order they went on. If one box falls off, the belt stops until a replacement is put in its place, and every box behind it waits, whatever it contains.
- **QUIC** is one truck convoy holding many separate belts, one per order. Each belt is a **stream**: a numbered, reliable, in-order channel. If a box falls off the CSS belt, only the CSS belt pauses. The image belt keeps unloading.
- The convoy rides on **UDP**, the open road that every checkpoint already allows.
- The convoy's cargo is locked: **TLS 1.3** encryption is built into QUIC itself, so the security greeting and the connection greeting happen together in one exchange.
- Each convoy carries a **connection ID**, a ticket number painted on the side. The receiving warehouse recognises the convoy by that ticket, not by which road it came on. If the convoy changes roads (your phone changes network), the warehouse checks the new road is real (**path validation**) and keeps unloading. That is **connection migration**.
- A returning customer can hand over an order together with their saved pass at the gate, before the gate is fully open. That is **0-RTT**. The catch: someone who copies that order slip can hand it in again (**replay**), so only harmless orders (like "show me this page") are accepted that way.

Where the picture breaks: QUIC is still one connection with one shared speed limit (**congestion control**). Separate belts avoid waiting on each other's losses, but they do not get extra bandwidth.

### Step by step: one page load, with and without QUIC

Assume a round trip takes 50 ms and we fetch a page for the first time.

| Step | TCP + TLS 1.3 (HTTP/2) | QUIC (HTTP/3), first visit | QUIC, returning visit (0-RTT) |
| --- | --- | --- | --- |
| Handshakes before request | TCP 1 RTT + TLS 1 RTT = 2 RTT | 1 RTT (combined) | 0 RTT (request rides in first flight) |
| Request leaves client at | 100 ms | 50 ms | 0 ms |
| First response byte back at | 150 ms | 100 ms | 50 ms |

Now suppose the response comes in five packets, and packet 2 is lost:

| Packet | Carries | TCP: when the app sees it | QUIC: when the app sees it |
| --- | --- | --- | --- |
| 1 | HTML | at once | at once |
| 2 | CSS | lost, resent about 1 RTT later | lost, resent about 1 RTT later |
| 3 | image | waits for packet 2 | at once |
| 4 | image | waits for packet 2 | at once |
| 5 | script | waits for packet 2 | at once |

With TCP, the kernel holds packets 3 to 5 in a buffer because it promised strict order across the whole connection. With QUIC, only the CSS stream waits; the image and script streams are already in the browser's hands. On a clean network the difference is small. On a lossy mobile link, where losses happen often, it adds up.

One more detail makes QUIC's recovery cleaner: every packet gets a **packet number that is never reused**. A resent piece of data travels in a new packet with a new number, so the sender always knows which copy an acknowledgement refers to and can measure round-trip time accurately. TCP reuses sequence numbers and has to guess.

### How HTTP/3 uses the streams

Each HTTP request and its response get their own two-way QUIC stream. HTTP/2 had to invent its own multiplexing layer on top of TCP; HTTP/3 does not, because QUIC already provides streams. Each side also opens a few one-way control streams: one for settings and shutdown notices, and two for **QPACK**, the header compression scheme. QPACK replaced HTTP/2's HPACK because HPACK assumed headers arrive in one strict order, which would have brought head-of-line blocking right back.

### How a browser finds out a server speaks HTTP/3

A browser cannot know in advance. Two ways it learns:

1. A normal HTTP/1.1 or HTTP/2 response includes the header `Alt-Svc: h3=":443"; ma=86400`, meaning "HTTP/3 is on UDP port 443, remember this for 86,400 seconds (one day)". The next connection tries QUIC.
2. A DNS **HTTPS record** advertises `alpn="h3,h2"`, so the browser can try QUIC on the very first visit, usually racing a TCP connection in parallel.

If UDP is blocked (some company firewalls do this), the browser quietly falls back to TCP.

### What it costs

QUIC is not free. Encrypting and handling every packet in application code uses more CPU than kernel TCP, which has had decades of hardware offload. Encrypted headers also mean a packet capture shows almost nothing useful, so debugging relies on **qlog** files and exported TLS keys.

### When you will meet this

- In browser developer tools, the Protocol column shows `h3` for HTTP/3 requests.
- Configuring a server or CDN: nginx 1.25+, Caddy, HAProxy 2.6+, Cloudflare and others support HTTP/3 as of December 2026; you must open UDP 443 in the firewall, not just TCP 443.
- Mobile apps where users move between networks: connection migration avoids reconnect stalls.
- Security reviews of 0-RTT: any request that changes data must not be accepted as early data.
- Debugging "works at home, slow at the office": UDP may be blocked, forcing TCP fallback.

## Core idea

### Why not just fix TCP?

TCP is implemented in operating-system kernels and in middleboxes (firewalls, NATs, load balancers) that inspect and sometimes rewrite its headers. This **ossification** means new TCP features take a decade to deploy. QUIC runs in **user space** on top of UDP (which middleboxes pass through), encrypts almost everything including most of its own headers, and can ship updates with an app or library release. QUIC started at Google (gQUIC, 2012-13) and was standardised by the IETF in 2021 as RFC 9000, 9001 (TLS), 9002 (loss detection and congestion control); HTTP/3 followed as RFC 9114 in 2022.

### What QUIC provides

| Feature | TCP + TLS 1.3 | QUIC |
| --- | --- | --- |
| Transport and crypto | Separate layers, handshakes in sequence | TLS 1.3 integrated in the transport handshake |
| Handshake to first request | TCP 1 RTT + TLS 1 RTT = 2 RTT | **1 RTT** (new), **0 RTT** (resumption) |
| Streams | One ordered byte stream | Many independent streams, loss only blocks the affected stream |
| Connection identity | 4-tuple of IPs and ports | **Connection ID** chosen by endpoints |
| Network change (Wi-Fi to LTE) | Connection dies, reconnect | **Connection migration**, same connection continues |
| Visibility to middleboxes | Headers readable and mutable | Mostly encrypted; only a few header fields visible |
| Evolution | Kernel and middlebox updates | Library updates, version negotiation, greasing |
| Packet loss detection | Per connection, ack-based plus timers | Per packet number space, unique packet numbers (no retransmission ambiguity) |

### Packets, frames and streams

QUIC sends **UDP datagrams** containing one or more **QUIC packets**, each carrying **frames** (`STREAM`, `ACK`, `CRYPTO`, `MAX_DATA`, `NEW_CONNECTION_ID`, `PING`, `CONNECTION_CLOSE`...). Packet types:

- **Initial**: first handshake packets, protected with keys derived from the destination connection ID; the client's Initial must be padded to at least 1200 bytes (limits amplification attacks).
- **0-RTT**: early application data using a resumption secret.
- **Handshake**: rest of the TLS handshake.
- **Retry**: server asks the client to prove its address with a token before the server commits state.
- **1-RTT (short header)**: all application data after the handshake.

A **stream** is a numbered, ordered, reliable byte channel inside the connection. Two low bits of the stream ID encode who started it (client or server) and whether it is bidirectional or unidirectional. Each stream and the connection have **flow-control** credit, like HTTP/2. Unlike TCP, a lost packet only delays the streams whose frames it carried; others keep delivering to the application.

QUIC also offers **unreliable datagrams** (RFC 9221), used by MASQUE tunnelling and some real-time cases, and is the base of **WebTransport** ([[realtime/webtransport]]).

### Handshake: 1-RTT and 0-RTT

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  Note over C,S: Fresh connection, 1 RTT
  C->>S: Initial CRYPTO ClientHello key share
  S-->>C: Initial ServerHello, Handshake EncryptedExtensions Cert Finished
  C->>S: Handshake Finished, 1-RTT HTTP request
  S-->>C: 1-RTT HTTP response
  Note over C,S: Resumed connection, 0 RTT
  C->>S: Initial ClientHello, 0-RTT HTTP GET request
  S-->>C: Handshake plus 1-RTT response
```

The client sends the first request in the same flight as the handshake finish (one round trip total). With a **session ticket** from a previous visit the client can send a request in its very first flight (**0-RTT**). 0-RTT data is **replayable**: an attacker who records the packet can resend it, and the server cannot tell. Servers must only accept idempotent requests in 0-RTT (for example GET without side effects) and clients must not send unsafe ones; many deployments disable it or limit it. The same trade-off exists in [[tls]] 1.3 early data. Servers also enforce an **anti-amplification limit**: before the client's address is validated they send at most 3 times the bytes received.

### Connection IDs and migration

A QUIC packet carries a **destination connection ID** (a few to 20 bytes) that tells the server which connection it belongs to, independent of the IP and port. When a phone moves from Wi-Fi to cellular its source IP changes, the client sends a packet from the new address with the same connection ID, the server runs **path validation** (`PATH_CHALLENGE`/`PATH_RESPONSE`) and continues. Endpoints rotate connection IDs (`NEW_CONNECTION_ID`) so on-path observers cannot link the old and new paths. Load balancers can encode routing info in the connection ID (QUIC-LB drafts) so all packets of a connection reach the same backend even when addresses change. NAT rebinding, which kills TCP flows silently, is also handled transparently.

### HTTP/3 mapping

- Each HTTP request/response pair uses its own **bidirectional QUIC stream**, so there is no HTTP-level multiplexing layer of its own (HTTP/2 needed one).
- Each side opens **unidirectional streams** for control: one **control stream** (`SETTINGS`, `GOAWAY`), a **QPACK encoder stream** and a **QPACK decoder stream**.
- HTTP/3 frames: `HEADERS`, `DATA`, `SETTINGS`, `GOAWAY`, `PUSH_PROMISE`, `CANCEL_PUSH`, `MAX_PUSH_ID`. There is no per-stream flow control frame because QUIC handles it.
- **QPACK** (RFC 9204) replaces HPACK. HPACK's single ordered table update path would reintroduce head-of-line blocking if a header block referenced a table entry carried on a delayed stream. QPACK sends table updates on the encoder stream, lets the encoder choose to reference only entries the decoder acknowledged (avoiding blocking) or accept some blocked streams for better compression (`SETTINGS_QPACK_BLOCKED_STREAMS`).
- Server push exists in the spec but is barely supported, consistent with [[http2]].

### Discovery: Alt-Svc and HTTPS records

A browser cannot know ahead of time that a server speaks QUIC. Two mechanisms:

1. **`Alt-Svc` header** (RFC 7838) in any HTTP/1.1 or HTTP/2 response: `Alt-Svc: h3=":443"; ma=86400` means "HTTP/3 is available on UDP 443 for the next 86,400 seconds". The next connection attempt tries QUIC.
2. **DNS HTTPS record** (RFC 9460, see [[dns-deep-dive]]): `example.com. HTTPS 1 . alpn="h3,h2"` lets the client attempt QUIC on the very first connection, with TCP started in parallel as a fallback.

Clients remember failures and fall back to TCP when UDP is blocked or QUIC fails.

### Loss recovery and congestion control

QUIC uses packet numbers that never repeat (a retransmitted frame goes in a **new** packet), removing TCP's retransmission ambiguity for RTT estimation. Loss is detected by packet and time thresholds and a **probe timeout (PTO)**. The RFC 9002 default is NewReno-style, but implementations choose CUBIC or BBR (see [[tcp-congestion-control]]); because congestion control is in user space, operators can change it without a kernel upgrade. QUIC also supports **ECN** and **pacing** natively.

### Deployment realities (as of December 2026)

- Major browsers, Cloudflare, Google, Meta, Fastly, Akamai, AWS CloudFront, and servers such as nginx (1.25+ with `listen ... quic`), Caddy, LiteSpeed, HAProxy (2.6+) and Envoy support HTTP/3. Popular libraries include quiche (Cloudflare), msquic (Microsoft), ngtcp2, quic-go and Quinn (Rust).
- Public traffic share of HTTP/3 is substantial (roughly a quarter to a third of requests in public CDN statistics, a figure that changes monthly).
- **UDP issues**: some enterprise firewalls and networks drop or throttle UDP/443; CPU cost is higher than TCP because kernel offloads (TSO, checksum, GRO) matured later for UDP (UDP GSO/GRO helps); user-space crypto per packet adds load.
- **Observability** is harder: packet capture shows encrypted payloads, so debugging uses **qlog** and TLS key logs (`SSLKEYLOGFILE`) with Wireshark.
- **QUIC v2** (RFC 9369) exists mainly to keep the version field exercised and avoid ossification.

## Example

### Checking HTTP/3 support from the command line

```bash
# 1. What does the server advertise?
$ curl -sI https://cloudflare.com | grep -i alt-svc
alt-svc: h3=":443"; ma=86400

# 2. DNS HTTPS record, if any
$ dig +short HTTPS cloudflare.com
1 . alpn="h3,h2" ipv4hint=104.16.132.229 ...

# 3. Force HTTP/3 (curl must be built with HTTP/3: look for "HTTP3" in `curl -V`)
$ curl -sI --http3-only https://cloudflare.com -o /dev/null -w "%{http_version} %{time_connect}s\n"
3 0.018s
```

### Serving HTTP/3 with nginx 1.25+ (concept)

```nginx
server {
    listen 443 ssl;                 # TCP: HTTP/1.1 and HTTP/2
    listen 443 quic reuseport;      # UDP: HTTP/3
    http2 on;
    http3 on;
    ssl_certificate     /etc/ssl/example.pem;
    ssl_certificate_key /etc/ssl/example.key;
    ssl_protocols TLSv1.3;          # QUIC requires TLS 1.3
    add_header Alt-Svc 'h3=":443"; ma=86400' always;   # advertise to clients
}
```

Remember to open **UDP 443** in security groups and firewalls, not only TCP 443.

### Worked latency comparison (RTT 80 ms, illustrative)

```
HTTP/2 over TCP + TLS 1.3, new connection:  TCP 1 RTT + TLS 1 RTT + request 1 RTT = 240 ms to response
HTTP/3 over QUIC, new connection:           handshake+request 1 RTT + response     = 160 ms
HTTP/3 over QUIC, resumption with 0-RTT:    request in first flight                =  80 ms
TCP Fast Open and TLS 1.3 resumption can narrow the gap for repeat visits.
```

### Inspecting QUIC with Wireshark

```bash
# Capture on UDP 443, with a TLS key log so Wireshark can decrypt
$ export SSLKEYLOGFILE=$HOME/keys.log
$ chromium --enable-quic &            # or Firefox; both honour SSLKEYLOGFILE
$ sudo tcpdump -i any -w quic.pcap udp port 443
# In Wireshark: Preferences > Protocols > TLS > (Pre)-Master-Secret log filename = keys.log
```

## Pitfalls

- **Only opening TCP 443.** HTTP/3 needs UDP 443; blocked UDP means silent fallback and no benefit. Keep both and monitor the share of h3 requests.
- **Allowing 0-RTT for non-idempotent endpoints.** Replays can double a payment or a POST. Restrict early data to safe methods, and use the `Early-Data: 1` header (RFC 8470) so the app can reject with `425 Too Early`.
- **Assuming HTTP/3 is always faster.** On clean, low-latency links the difference is small; CPU use on servers is higher, and some networks rate-limit UDP.
- **Forgetting `Alt-Svc` or the DNS HTTPS record** so clients never try QUIC.
- **Load balancers that hash on source IP:port only**, which breaks connection migration and sends packets of a migrated connection to a different backend. Use connection-ID-aware (QUIC-LB) or L7 termination.
- **Small UDP MTU problems.** QUIC keeps packets near 1200-1350 bytes and uses path MTU discovery; broken tunnels can still drop larger datagrams.
- **Debugging without keys.** Encrypted packets look opaque; capture key logs and qlog from the start.

> **Note:** QUIC is a transport, not only an HTTP feature. DNS over QUIC (RFC 9250), WebTransport, MASQUE proxying and SMB over QUIC all reuse it. HTTP/3 does not remove TLS: TLS 1.3 is built into the handshake and cannot be disabled.

## Revision questions

<details>
<summary>Why does HTTP/3 use UDP and QUIC instead of improving TCP?</summary>

TCP is implemented in kernels and inspected or modified by middleboxes, so new features deploy very slowly (ossification). UDP passes through networks, and building the transport in user space lets QUIC integrate TLS 1.3, offer independent streams, use connection IDs and evolve through library updates. Building a new transport directly on IP would be blocked by NATs and firewalls.

</details>

<details>
<summary>How does QUIC avoid head-of-line blocking that HTTP/2 over TCP has?</summary>

QUIC delivers multiple streams and tracks sequencing and retransmission per stream. A lost packet only holds back data on the streams it carried; frames of other streams already received are delivered to the application immediately, whereas TCP withholds all bytes after a gap.

</details>

<details>
<summary>What is 0-RTT, and what is its security trade-off?</summary>

With a resumption ticket from a prior connection, the client sends application data in its first flight, saving a round trip. That early data is not protected against replay: an attacker can resend the captured packets. Servers should accept only idempotent requests there, signal replays with `425 Too Early`, or disable 0-RTT.

</details>

<details>
<summary>How does connection migration work?</summary>

Packets carry a connection ID instead of relying on the IP/port tuple. When the client's address changes, it sends from the new address with the same connection ID, the server validates the new path with PATH_CHALLENGE and PATH_RESPONSE, and the connection continues without a new handshake. Connection IDs rotate to limit tracking.

</details>

<details>
<summary>How does a browser learn that a server supports HTTP/3?</summary>

Through an `Alt-Svc: h3=":443"` response header received over HTTP/1.1 or HTTP/2, or through a DNS HTTPS/SVCB record with `alpn="h3"`. The client then tries QUIC on UDP and keeps TCP as fallback.

</details>

<details>
<summary>Why does HTTP/3 need QPACK rather than HPACK?</summary>

HPACK assumes header blocks are processed in a single ordered stream so the dynamic table stays consistent. With independent QUIC streams arriving in any order, that would force streams to wait on each other. QPACK moves table updates to dedicated streams and lets the encoder reference only acknowledged entries, balancing compression against blocking.

</details>

## Related

- [[http-evolution]] for how HTTP/1.1, 2 and 3 compare
- [[http2]] for the multiplexing design QUIC builds on
- [[udp]] for the datagram transport underneath
- [[tls]] for the TLS 1.3 handshake integrated into QUIC
- [[tcp-congestion-control]] for the algorithms QUIC reuses
- [[realtime/webtransport]] for the browser API over HTTP/3
- [[nat-and-firewalls]] for why UDP and NAT rebinding matter
- [[proxies-load-balancers]] for load balancing QUIC traffic
