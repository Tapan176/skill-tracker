---
title: "UDP"
summary: "The minimal transport protocol: connectionless datagrams with no handshake, ordering, or retransmission. Header, checksum, MTU and fragmentation, use cases (DNS, games, VoIP, QUIC), multicast and building reliability on top."
parent: null
order: 50
level: beginner
tags: [networking, udp, transport, interview]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc768
  - https://www.rfc-editor.org/rfc/rfc8085
  - https://www.rfc-editor.org/rfc/rfc9000
  - https://www.rfc-editor.org/rfc/rfc3828
  - https://man7.org/linux/man-pages/man7/udp.7.html
---

## TL;DR

**UDP (User Datagram Protocol)** sends independent messages called **datagrams** with almost no overhead: no handshake, no connection state, no retransmission, no ordering and no congestion control. Packets may be lost, duplicated or reordered, and the application must cope. That is exactly why it is used for DNS, real-time voice and video, games, and as the base for **QUIC**, which rebuilds reliability in user space.

## Explained simply

### The problem, before any jargon

Sending data over a network is not free. Reliable delivery (TCP) first does a handshake, then numbers every byte, resends anything lost, and makes sure the receiver gets everything in order. That is exactly what you want for a web page or a file. But it is a poor fit when old data is worthless. In a live phone call, a word that arrives two seconds late is useless; it is better to skip it than to make the whole conversation wait for a resend.

**UDP (User Datagram Protocol)** is the minimal alternative. It sends independent messages called **datagrams** and does almost nothing else. It is also why simple one-shot exchanges such as DNS lookups are cheap.

### The picture to keep in your head

TCP is a **phone call**: dial, wait for the other side to pick up, talk in order, hang up. UDP is **posting postcards**.

- Each postcard stands alone. There is no setup and no goodbye.
- You do not find out whether it arrived. Two postcards can arrive in swapped order, and one may never arrive.
- Each postcard keeps its shape: the receiver gets exactly the postcard you wrote, never half of one or two glued together. (TCP, by contrast, is a stream of bytes with no message boundaries.)
- The post office adds only two things: the **port number** (which program at the address should get it) and an optional **checksum** (a small number that lets the receiver detect corruption, in which case the postcard is thrown away silently).

If delivery matters, you add your own rules: number the postcards, ask for a reply, resend after a timeout. If it does not matter (a live score replaced a second later), you just send the next one.

Where it breaks: the postal service in this story would also slow down when roads are jammed. UDP does not. A UDP sender can flood the network, so well-behaved programs pace themselves.

### Step by step: a lost datagram

Trace the echo client from the example, with a 1 second timeout and up to 3 attempts.

1. The client calls `sendto("hello")`. The kernel wraps it in an 8-byte UDP header (source port, destination port, length, checksum) and hands it to IP. The call returns immediately. It only means "handed to the kernel", not "delivered".
2. The server's `recvfrom` returns exactly one datagram, `hello`, and the sender's address. The server sends back `HELLO` to that address.
3. Suppose the reply is lost. The client's `recvfrom` waits 1 second, then raises a timeout.
4. The client catches the timeout, prints "timeout, retrying 1", and sends again (attempt 2).
5. This time the reply arrives and the client prints `reply b'HELLO'`.

If the server is not running at all, `sendto` still succeeds, and the client simply times out three times. This retry loop is **do-it-yourself reliability**, and it is the same idea DNS clients use.

### Size: why 1200 bytes keeps coming up

An IPv4 UDP datagram can be up to 65,507 bytes (65,535 minus 20 bytes of IP header and 8 of UDP header). But the typical Ethernet **MTU** (maximum transmission unit, the biggest packet a link carries) is 1500 bytes. That leaves about 1472 bytes of payload over IPv4 without **fragmentation** (IP splitting a datagram into pieces). If any fragment is lost, the whole datagram is lost, and many firewalls drop fragments. So practical advice is to stay under about 1200 bytes, which is also the minimum packet size QUIC assumes.

### Ways to address UDP traffic

- **Unicast**: one sender, one receiver.
- **Broadcast**: to everyone on the local network (DHCP discovery uses this).
- **Multicast**: to a group of receivers who joined it (service discovery, market data).
- **Anycast**: the same address announced from many places, the network delivers to the nearest (public DNS resolvers).

### Why people build on it anyway

QUIC and HTTP/3 are built on UDP: they use it as a delivery channel and rebuild reliability, encryption and congestion control in software. Games, voice and video, and VPNs like WireGuard use it because a late packet is worthless or because running TCP inside TCP behaves badly.

### How to spot it

- A protocol described as "request and reply with retries": DNS, NTP, DHCP, syslog.
- A `SOCK_DGRAM` socket, or `recvfrom` and `sendto` instead of `listen` and `accept`.
- Real-time media where a stutter is preferable to a delay.
- Missing data with no error: UDP never reports loss, so check receive-buffer errors (`netstat -su`) and keep your read buffer larger than the biggest datagram, or it is silently truncated.
- Long-lived UDP flows breaking after idle time: a NAT mapping expired; send keepalives.
- A small request producing a huge reply to a spoofed address: an amplification attack, which is why open UDP services need rate limiting.

## Core idea

### What UDP gives you

UDP (RFC 768, 1980) adds only two things on top of IP ([[network-models]]): **port numbers** (to deliver to the right process) and an optional **checksum**. Everything else is up to the application.

| Property | UDP | TCP ([[tcp]]) |
| --- | --- | --- |
| Connection setup | None | 3-way handshake |
| Delivery guarantee | No | Yes (retransmission) |
| Ordering | No | Yes |
| Message boundaries | **Preserved** (one send = one datagram) | Not preserved (byte stream) |
| Congestion and flow control | None | Yes |
| Header size | 8 bytes | 20+ bytes |
| Per-peer state in kernel | None | Yes |
| Supports multicast/broadcast | Yes | No |

Message boundaries are a quiet advantage: a `recvfrom()` returns exactly one datagram, never half of one or two glued together.

### The header

```mermaid
flowchart LR
  A["Source port<br/>16 bits"] --> B["Destination port<br/>16 bits"] --> C["Length<br/>16 bits"] --> D["Checksum<br/>16 bits"] --> E["Payload"]
```

Eight bytes total. **Length** covers header plus data. The **checksum** is a 16-bit ones-complement sum over a pseudo-header (source and destination IPs, protocol), the UDP header and the data. In IPv4 the checksum may be zero (meaning "not computed"), but in IPv6 it is mandatory because IPv6 has no header checksum ([[ipv6]]). A datagram failing the checksum is silently dropped. The checksum catches corruption, not loss, and is weak, so serious protocols add their own integrity checks (QUIC authenticates every packet with AEAD encryption).

### Size limits, MTU and fragmentation

The maximum UDP payload is 65,507 bytes over IPv4 (65,535 minus 20 IP and 8 UDP header bytes). But Ethernet's **MTU (maximum transmission unit)** is typically 1500 bytes, so the useful payload without **IP fragmentation** is about **1472 bytes** (IPv4) or **1452 bytes** (IPv6, which also forbids router fragmentation). Large datagrams are fragmented by IP; if any fragment is lost the entire datagram is lost, and many firewalls drop fragments. Practical rule: keep datagrams under about **1200 bytes** (the QUIC minimum maximum-packet size) to survive tunnels and VPNs, or do **path MTU discovery**. DNS historically limited UDP responses to 512 bytes; **EDNS0** (RFC 6891) raised it, and large answers fall back to TCP ([[dns-deep-dive]]).

### Kinds of UDP communication

UDP is not only one-to-one. The addressing mode defines the "type":

- **Unicast**: one sender to one receiver (DNS query, game client to server).
- **Broadcast**: to every host on a local subnet (IPv4 `255.255.255.255` or the subnet's broadcast address); used by DHCP discovery. IPv6 has no broadcast.
- **Multicast**: to a **group** of subscribed receivers (IPv4 224.0.0.0/4, IPv6 `ff00::/8`). Hosts join groups through IGMP (IPv4) or MLD (IPv6). Used for mDNS (service discovery), IPTV, financial market data and stock tickers.
- **Anycast**: the same address announced from many places; the network delivers to the nearest. Not a UDP feature but ideal with it: DNS root servers and public resolvers use it ([[routing-and-bgp]]).
- **Connected UDP**: calling `connect()` on a UDP socket does not send anything; it only fixes the peer, so `send()` can be used and the kernel filters other senders and delivers ICMP errors (for example "port unreachable").

There is also **UDP-Lite** (RFC 3828), which lets a checksum cover only the header and the start of the payload so corrupted but usable video frames are delivered rather than dropped; support is limited.

### Typical use cases

| Use case | Why UDP |
| --- | --- |
| **DNS** | One tiny question, one tiny answer: a handshake would triple the cost; the client just retries |
| **DHCP, NTP, SNMP, syslog, TFTP** | Simple request/response, broadcast or fire-and-forget |
| **VoIP and video calls (RTP, WebRTC)** | A late packet is useless; skipping it beats waiting. See [[realtime/webrtc]] |
| **Online games** | Latest position matters, not old ones; low latency ([[realtime/realtime-game-networking]]) |
| **Streaming and live video (SRT, RIST)** | Add selective retransmission or FEC on top |
| **VPNs (WireGuard, OpenVPN-UDP)** | Avoid running TCP inside TCP ("TCP meltdown") |
| **QUIC / HTTP/3** | Build streams, TLS and congestion control in user space ([[http3-quic]]) |
| **Discovery (mDNS, SSDP, DHCP)** | Multicast or broadcast |

### Building reliability on top of UDP

When you need some reliability but want control, you build exactly what you need. Typical ingredients:

1. **Sequence numbers** to detect loss, duplication and reorder.
2. **Acknowledgements and retransmission** (selective, with timers and a retry cap), or **FEC (forward error correction)**, sending redundant data so the receiver repairs loss without a round trip.
3. **Flow and congestion control**: mandatory in practice. RFC 8085 tells UDP applications not to flood the network; use a TCP-friendly rate controller or a known algorithm ([[tcp-congestion-control]]).
4. **Deduplication, timestamps and a jitter buffer** for media.
5. **Security**: authentication and encryption (DTLS, or QUIC's TLS 1.3 integration, see [[tls]]).

Examples: **QUIC** (full reliable streams), **ENet, KCP, RakNet** (game networking), **SRT** (video contribution), **RTP + RTCP** (media with feedback), **TFTP** (stop-and-wait).

### Security aspects

UDP's lack of handshake means source addresses are easy to **spoof**. Attackers send a small request with the victim's address and a server replies with a much bigger answer: an **amplification attack** (DNS, NTP monlist, memcached, CLDAP, SSDP). Mitigations: do not run open resolvers, rate-limit responses (RRL), enable ingress filtering (BCP 38), require handshakes for expensive replies (QUIC's Retry and address validation limits the server to responding with 3 times the bytes it received before validating the client). See [[network-security-attacks]].

Firewalls and NAT treat UDP differently: there is no connection to track, so NATs keep a **time-limited mapping** (often 30 to 120 seconds) refreshed by traffic. Long-lived UDP flows need **keepalives** (WireGuard's `PersistentKeepalive`, STUN) ([[nat-and-firewalls]]).

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: datagram 1 (query)
  S-->>C: datagram 2 (reply)
  Note over C,S: no handshake, no teardown
  C->>S: datagram 3 (lost in transit)
  Note over C: timer fires, application retries
  C->>S: datagram 3 again
```

## Example

### 1. A UDP echo server and client in Python

```python
# udp_echo.py: run "python udp_echo.py server" then "python udp_echo.py client"
import socket, sys

ADDR = ("127.0.0.1", 9999)

def server():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)  # SOCK_DGRAM = UDP
    s.bind(ADDR)                                          # no listen()/accept()
    while True:
        data, peer = s.recvfrom(2048)                     # one call = one datagram
        print("got", data, "from", peer)
        s.sendto(data.upper(), peer)                      # reply to whoever sent it

def client():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.settimeout(1.0)                                     # UDP never tells you about loss
    for attempt in range(3):                              # retry loop = DIY reliability
        s.sendto(b"hello", ADDR)
        try:
            data, _ = s.recvfrom(2048)
            print("reply", data)
            return
        except socket.timeout:
            print("timeout, retrying", attempt + 1)

(server if sys.argv[1] == "server" else client)()
```

Expected client output: `reply b'HELLO'`. Stop the server and the client prints three timeouts, showing that `sendto` succeeds even when nobody is listening (an ICMP "port unreachable" may surface as `ConnectionRefusedError` only on a connected UDP socket).

### 2. The same in Node.js (TypeScript)

```ts
import dgram from "node:dgram";

const server = dgram.createSocket("udp4");
server.on("message", (msg, rinfo) => {
  // one "message" event per datagram
  server.send(msg.toString().toUpperCase(), rinfo.port, rinfo.address);
});
server.bind(9999, "127.0.0.1");

const client = dgram.createSocket("udp4");
client.on("message", (msg) => { console.log("reply", msg.toString()); client.close(); server.close(); });
client.send("hello", 9999, "127.0.0.1");
```

### 3. Poke UDP from the command line

```bash
# listen (terminal 1) and send (terminal 2) using netcat; -u = UDP
nc -u -l 9999
echo "ping" | nc -u -w1 127.0.0.1 9999
# a DNS query is just a UDP datagram to port 53
dig @1.1.1.1 example.com +notcp
# see UDP sockets
ss -uanp
```

### Choosing between transports

```mermaid
flowchart TD
  Q["Need every byte, in order?"] -->|yes| T["TCP or QUIC streams"]
  Q -->|no| L["Is latest data more valuable than old data?"]
  L -->|yes| U["UDP: add timestamps, skip old"]
  L -->|"some loss OK, some not"| P["UDP plus selective reliability, or QUIC datagrams"]
```

## Pitfalls

- Assuming `sendto()` success means delivery. It only means the datagram was handed to the kernel. Add acknowledgements, timeouts and retries where loss matters.
- Sending datagrams larger than the path MTU and relying on fragmentation. Fragment loss kills the whole datagram; stay near 1200 bytes.
- Forgetting congestion control. A UDP sender that blasts at line rate harms others and gets rate-limited or dropped. Use paced sending and feedback (RFC 8085).
- Running UDP services open to the internet without thinking about spoofing and amplification. Rate-limit and avoid replies much larger than requests.
- Forgetting NAT mapping timeouts for long-lived flows, which silently break after idle periods. Send keepalives.
- Using UDP simply "because it is faster". A hand-built reliable protocol is usually slower and buggier than TCP or QUIC; only choose UDP when late data is worthless or you need multicast, or you adopt a proven library.
- Receiving into a buffer smaller than the datagram: the excess is silently truncated on most platforms. Use a buffer of at least the maximum expected size.
- Ignoring the socket receive buffer: a burst larger than `SO_RCVBUF` is dropped by the kernel; tune `net.core.rmem_max` and watch `netstat -su` for "receive buffer errors".

> **Note:** QUIC is not "UDP with extras you must write yourself". It is a full transport protocol that merely uses UDP as the delivery substrate to pass through existing middleboxes and to ship updates in user space ([[http3-quic]]).

## Revision questions

<details>
<summary>What are the main differences between TCP and UDP, and when would you pick UDP?</summary>

TCP is connection-oriented, reliable, ordered, and has flow and congestion control; it is a byte stream. UDP is connectionless, unreliable, unordered, message-oriented, with an 8-byte header and no congestion control. Pick UDP when low latency matters more than completeness (real-time media, games), for simple request/response (DNS), for multicast/broadcast, or as a base for protocols like QUIC.

</details>

<details>
<summary>Why is the safe UDP payload around 1200 bytes, not 65,507?</summary>

The Ethernet MTU is typically 1500 bytes, so larger datagrams are IP-fragmented; losing any fragment loses the whole datagram, and some networks drop fragments. Tunnels and VPNs reduce the MTU further. About 1200 bytes fits IPv6's 1280-byte minimum MTU with headers and is QUIC's minimum.

</details>

<details>
<summary>How does a UDP amplification (reflection) attack work?</summary>

The attacker sends small requests with the victim's spoofed source IP to servers that give large responses (open DNS resolvers, NTP, memcached). The servers send the big replies to the victim. Mitigations include ingress filtering (BCP 38), response rate limiting, closing open services, and address validation before large responses.

</details>

<details>
<summary>How would you add reliability to a UDP protocol?</summary>

Use sequence numbers, ACKs (often selective) with timers and retransmission limits, optional FEC, deduplication and reordering buffers, and importantly congestion and flow control. Add authentication and encryption (DTLS or equivalent). Or use an existing protocol such as QUIC, SRT or RTP/RTCP.

</details>

<details>
<summary>Why does DNS use UDP, and when does it use TCP?</summary>

Queries and answers fit in one packet, and UDP avoids a handshake round trip and per-connection state on servers. DNS falls back to TCP when a response is truncated (TC bit) or is too large for the advertised EDNS0 size, for zone transfers (AXFR), and with DNS over TLS.

</details>

<details>
<summary>What does connect() do on a UDP socket?</summary>

It sends no packets. It records a default peer, lets you use `send`/`recv`, makes the kernel discard datagrams from other addresses, and enables delivery of ICMP errors such as port unreachable to the application.

</details>

## Related

- [[tcp]] and [[tcp-congestion-control]] for the reliable alternative
- [[sockets-and-ports]] for the socket API, ports and the 5-tuple
- [[http3-quic]] for the modern reliable transport built on UDP
- [[dns-deep-dive]] for the most common UDP application
- [[realtime/webrtc]] and [[realtime/realtime-game-networking]] for real-time use cases
- [[network-security-attacks]] for amplification and spoofing
