---
title: "OSI and TCP/IP models"
summary: "The layered models that organise networking: OSI's seven layers, the TCP/IP four-layer model, encapsulation, PDUs, which protocol lives at which layer, and how a packet is built and peeled."
parent: null
order: 10
level: beginner
tags: [networking, osi, tcp-ip, fundamentals]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc1122
  - https://www.rfc-editor.org/rfc/rfc1958
  - https://www.iso.org/standard/20269.html
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview
---

## TL;DR

Networking is split into **layers**, each solving one problem and talking only to the layer directly above and below it. The **OSI model** has seven layers (a teaching reference), the **TCP/IP model** has four or five (what the internet actually runs). When you send data, every layer wraps it in its own header (**encapsulation**); the receiver strips the headers in reverse order (**decapsulation**). Interviewers use the layers as a shared vocabulary: "L4 load balancer", "L7 firewall", "L2 switch".

## Explained simply

### The problem, before any jargon

When your phone loads a web page from a server in another country, a lot of different problems get solved at once. Something has to turn bits into radio waves or light. Something has to get data from your phone to the Wi-Fi router. Something has to find a path through dozens of routers across the world. Something has to notice lost data and resend it. And something has to say "please send me the home page" in a language the server understands.

No single program could handle all of that, and nobody would want it to: the web would have to be rewritten every time a new kind of Wi-Fi appeared. So networking is split into **layers**. Each layer solves one problem, relies on the layer below it, and offers a simple service to the layer above. A **network model** is just a numbered list of those layers. Learning it gives you a shared vocabulary ("that is a layer 7 problem") and a systematic way to debug: start at the bottom and climb.

### The picture to keep in your head

Think of sending a letter from one company office to another in a different city.

- You write the letter. That is the **application data**: for the web, an HTTP request such as "GET the home page".
- Your assistant puts it in an envelope marked "to Desk 12, reply to Desk 7". Desks are **ports**: numbers that say which program on a machine should receive the data (web servers use port 443 or 80). This is the **transport layer**, where **TCP** also numbers the pages so lost ones can be resent.
- The mailroom puts that envelope inside a bigger one with the full street address of the destination office. That is the **IP address**, handled by the **network layer** (also called the internet layer). It gets the letter across many cities.
- The courier sticks on a label for the *next depot only*, because each driver only needs to know the next stop. That label carries a **MAC address**, the hardware address of the next device on the same local link. This is the **data link layer** (Ethernet, Wi-Fi).
- The truck and the road are the **physical layer**: the actual signals on copper, fibre or radio.

Wrapping each layer's envelope inside the next is **encapsulation**. Each wrapper is a **header** (the link layer also adds a short **trailer**), and whatever is inside a wrapper is its **payload**. Opening the envelopes in reverse at the other end is **decapsulation**.

There are two common numbered lists. The **OSI model** has seven layers: 1 Physical, 2 Data link, 3 Network, 4 Transport, 5 Session, 6 Presentation, 7 Application. It is a teaching reference. The **TCP/IP model**, which the internet actually runs, has four: Link (OSI 1 and 2), Internet (3), Transport (4) and Application (5, 6 and 7 merged). The numbers people say out loud ("L4 load balancer", "L7 firewall") come from OSI.

Each layer's unit of data has its own name, a **PDU** (protocol data unit): bits at layer 1, a **frame** at layer 2, a **packet** at layer 3, a **segment** (TCP) or **datagram** (UDP) at layer 4, and data or message at the top.

### Step by step: building and sending one request

Your laptop asks a web server for a page. Assume the HTTP request is 100 bytes, and use the minimum header sizes.

1. **Application.** The browser produces 100 bytes of HTTP request. Size: 100.
2. **Transport.** TCP adds a 20-byte header with source port 51000, destination port 80 and a sequence number. Now it is a **segment** of 120 bytes.
3. **Network.** IP adds a 20-byte header with your laptop's IP address, the server's IP address and a **TTL** (a hop counter that drops by one at every router). Now it is a **packet** of 140 bytes.
4. **Data link.** Ethernet adds a 14-byte header (source MAC: your laptop; destination MAC: your home router, the next hop) and a 4-byte trailer that checks for corruption. Now it is a **frame** of 158 bytes.
5. **Physical.** The network card turns those 158 bytes into electrical or radio signals.
6. **At your router.** The router reads the frame, strips the Ethernet wrapper, reads the IP header, decides the next hop, lowers the TTL by one, and wraps the *same* packet in a *new* frame with new MAC addresses. The IP addresses and ports inside stay the same (unless the router also does address translation, NAT).
7. **Step 6 repeats** at every router on the way.
8. **At the server**, the layers peel off in reverse: Ethernet checks the frame and passes up the packet, IP confirms "this is my address" and passes up the segment, TCP checks the order and hands 100 bytes to the web server program on port 80.

| Layer | Adds | Running size | Changes at each router? |
| --- | --- | --- | --- |
| Application | HTTP request | 100 | No |
| Transport | TCP header, 20 | 120 | No |
| Network | IP header, 20 | 140 | Only the TTL |
| Data link | Ethernet header 14 + trailer 4 | 158 | Yes, new MAC addresses |

The key idea to remember: **outer wrappers are rewritten hop by hop, inner ones travel end to end.**

### Why big messages get split

A standard Ethernet frame can carry at most 1,500 bytes of payload, called the **MTU** (maximum transmission unit). Take away 20 bytes of IP header and 20 of TCP header and each segment can carry at most 1,460 bytes of application data, the **MSS** (maximum segment size). So if the server replies with a 4,000-byte page, TCP sends it as three segments: 1,460 + 1,460 + 1,080 bytes. The receiver's TCP puts them back in order before the browser sees them.

### Where devices sit

A device's layer is the highest header it reads to decide where to send something. A **switch** reads only MAC addresses (layer 2). A **router** reads IP addresses (layer 3). An **L4 load balancer** chooses a backend by IP address and port. An **L7 load balancer** or web application firewall reads the HTTP request itself, so it can route by URL path or block suspicious requests. The fuzzy middle layers, 5 and 6, have no separate home in TCP/IP: jobs like encryption (TLS) are done by the application or a library, so "TLS is layer 6" is a convention, not a rule.

### How you will use this

- Debugging "the site is down": check the link (Wi-Fi up?), then IP (can you `ping` the gateway?), then transport (is the port open?), then application (does HTTP return an error?).
- Reading job descriptions and docs: "L4" means ports and connections, "L7" means HTTP-aware.
- Packet captures in tools like Wireshark show exactly these nested headers, outermost first.
- Odd failures where small requests work but large ones hang usually point at MTU problems, often inside VPN tunnels.
- Interviews: be ready to name the PDU at each layer and to walk through encapsulation as in the steps above.

## Core idea

### Why layers exist

Sending a web page from a server in Frankfurt to a phone on Wi-Fi involves copper, fibre, radio, addressing, routing, reliability, encryption and an application protocol. No single piece of software can do all of that. **Layering** divides the job so that:

- Each layer offers a **service** to the layer above ("deliver these bytes reliably") and uses the service of the layer below ("send this frame to the next device").
- A layer can be replaced without touching the others: HTTP does not care whether IP runs over Wi-Fi, Ethernet or 5G; Wi-Fi does not care whether the payload is HTTP or a video call.
- Each layer has a small, testable job, which makes debugging systematic: start at the bottom ("is the cable or Wi-Fi up?") and climb.

A **protocol** is an agreed set of message formats and rules between two peers at the same layer. A **protocol stack** is the set of protocols across all layers on one machine. An **interface** is the boundary between adjacent layers on the same machine (for example the sockets API between your app and the transport layer).

### The OSI model

The **OSI (Open Systems Interconnection) model** was published by ISO in the 1980s as a seven-layer reference. The full OSI protocol suite lost to TCP/IP in practice, but the layer numbering survived as vocabulary.

| # | Layer | Job | PDU | Examples |
| --- | --- | --- | --- | --- |
| 7 | Application | Protocols that apps talk | Data / message | HTTP, DNS, SMTP, SSH, gRPC |
| 6 | Presentation | Encoding, compression, encryption format | Data | TLS (often placed here), JSON, UTF-8 |
| 5 | Session | Open, manage and close dialogues | Data | RPC sessions, TLS session resumption (debated) |
| 4 | Transport | Process-to-process delivery, reliability, ports | Segment (TCP) / datagram (UDP) | TCP, UDP, QUIC |
| 3 | Network | Host-to-host delivery across networks, routing | Packet | IP, ICMP, IPsec |
| 2 | Data link | Delivery between neighbours on one link, MAC addressing | Frame | Ethernet, Wi-Fi (802.11), ARP (borderline L2/L3) |
| 1 | Physical | Bits as signals | Bit | Copper, fibre, radio, hubs |

A **PDU (protocol data unit)** is the name for a unit of data at a given layer. Learn the names: bit, frame, packet, segment, data. In everyday speech people say "packet" for all of them, but interviewers notice precision.

Layers 5 and 6 are the vague ones. In the TCP/IP world, there is no separate session or presentation layer: the application (or a library such as a TLS library) does those jobs. Treat "TLS is layer 6" as a convention, not a fact.

### The TCP/IP model

The **TCP/IP model** (also the **Internet protocol suite**) is described in RFC 1122 (host requirements) and matches how the internet is built. It is usually drawn with four layers, sometimes five when the bottom is split:

| TCP/IP layer | OSI layers covered | What it does |
| --- | --- | --- |
| Application | 5, 6, 7 | Everything the program speaks: HTTP, DNS, TLS handshake data, SSH |
| Transport | 4 | Ports, reliability (TCP), or just ports and checksums (UDP) |
| Internet | 3 | IP addressing and routing between networks |
| Link (or Network access) | 1, 2 | Getting a frame across one hop: Ethernet, Wi-Fi, PPP |

Many textbooks use a **five-layer hybrid**: Application, Transport, Network, Data link, Physical. It is the most convenient for interviews because it keeps the physical/link split and drops 5/6.

```mermaid
flowchart TB
  subgraph OSI
    O7["7 Application"] --> O6["6 Presentation"] --> O5["5 Session"] --> O4["4 Transport"] --> O3["3 Network"] --> O2["2 Data link"] --> O1["1 Physical"]
  end
  subgraph TCPIP["TCP/IP"]
    T4["Application"] --> T3["Transport"] --> T2["Internet"] --> T1["Link"]
  end
  O5 -.- T4
  O4 -.- T3
  O3 -.- T2
  O2 -.- T1
```

### Encapsulation and decapsulation

When an application sends data, each layer adds its own **header** (and the link layer also a **trailer**) around what it received from above. The thing it received is now called the **payload** of the new unit. This wrapping is **encapsulation**.

1. The app produces data, for example an HTTP request.
2. Transport adds a TCP header (source port, destination port, sequence number, flags...). Result: a **segment**.
3. Network adds an IP header (source IP, destination IP, TTL, protocol number). Result: a **packet**.
4. Data link adds an Ethernet header (source MAC, destination MAC, EtherType) and a trailer (frame check sequence, a CRC). Result: a **frame**.
5. The physical layer turns the frame into signals.

The receiver does the opposite (**decapsulation**): the NIC checks the frame, hands the payload up, IP checks the destination, TCP reassembles the byte stream, and the application sees the HTTP request. Each layer reads only its own header; it treats the payload as opaque bytes.

```mermaid
flowchart LR
  A["App data: GET /"] --> B["TCP header + data = segment"]
  B --> C["IP header + segment = packet"]
  C --> D["Eth header + packet + FCS = frame"]
  D --> E["Bits on the wire"]
```

Sizes matter: a typical Ethernet frame carries at most **1500 bytes** of payload (the **MTU**, maximum transmission unit). IPv4 header is 20 bytes minimum, TCP header 20 bytes minimum, so a TCP segment can carry at most 1460 bytes of application data (**MSS**, maximum segment size) on a standard link. Bigger application messages are split across many segments.

### Where devices operate

The "layer" of a device is the highest layer whose header it reads in order to make a forwarding decision.

| Device | Layer | Looks at | Decides based on |
| --- | --- | --- | --- |
| Hub (obsolete) | 1 | Nothing | Repeats bits to all ports |
| Switch | 2 | Ethernet header | Destination MAC |
| Router | 3 | IP header | Destination IP, routing table |
| Stateful firewall / NAT | 3-4 | IP and TCP/UDP header | Addresses, ports, connection state |
| L4 load balancer | 4 | IP + port | 5-tuple hashing |
| L7 load balancer / reverse proxy / WAF | 7 | HTTP | Host, path, headers, cookies |

The "layer" labels for load balancers come directly from this table; see [[proxies-load-balancers]] for the trade-offs.

### Peers talk "horizontally", data moves "vertically"

Logically, the HTTP client talks to the HTTP server, the TCP stack to the TCP stack, IP to IP. Physically, every message goes down the sender's stack, across links, and up the receiver's stack. Routers in the middle only go up to layer 3 and back down. This is the **end-to-end principle** (RFC 1958 and Saltzer, Reed, Clark): put intelligence such as reliability at the endpoints; keep the network core simple and fast.

### Kinds of networks, topologies and switching

Networks are classified by **scope**, by **shape** and by how they carry data.

| Scope | Name | Reach | Example |
| --- | --- | --- | --- |
| PAN | Personal area network | A few metres | Bluetooth earbuds |
| LAN | Local area network | Room, building, campus | Office Ethernet and Wi-Fi |
| MAN | Metropolitan area network | City | City-wide fibre ring |
| WAN | Wide area network | Countries and continents | ISP backbone, the internet, corporate MPLS or SD-WAN |
| SAN | Storage area network | Data centre | Fibre Channel or iSCSI to disk arrays |

| Topology | Shape | Trade-off |
| --- | --- | --- |
| **Bus** | All hosts on one shared cable | Cheap, one fault or collision domain (historic) |
| **Star** | Every host to a central switch | Standard today; the switch is a single point of failure |
| **Ring** | Each host to two neighbours | Predictable, but one break hurts (Token Ring, FDDI, historic) |
| **Mesh** (full or partial) | Many direct links | Resilient but costly; the internet core is a partial mesh |
| **Tree / hierarchical** | Core, distribution, access layers | Office campus design |
| **Leaf-spine** | Every leaf connects to every spine | Data centres: uniform hop count, easy to scale ([[ethernet-arp-switching]]) |

**Switching methods**: **circuit switching** reserves a dedicated path for the whole call (old telephone network, predictable but wasteful when idle); **packet switching** splits data into independently routed packets that share links (the internet, efficient but variable delay and loss). **Virtual circuits** (MPLS, ATM) sit in between: a path is set up, but the capacity is still shared.

**Transport protocols at layer 4** are another family worth recognising: **TCP** (reliable ordered stream, see [[tcp]]), **UDP** (unreliable datagrams, low overhead; DNS, VoIP, games), **QUIC** (reliable multiplexed streams over UDP with built-in TLS; HTTP/3) and **SCTP** (message-oriented, multi-stream, multi-homed; telecom signalling and WebRTC data channels).

## Example

### 1. Seeing the layers in a real capture

Using `tcpdump` (or Wireshark) on a Linux box while running `curl http://example.com`:

```bash
# -e prints the link-layer (MAC) header, -nn disables name resolution, -v adds IP details
sudo tcpdump -i eth0 -e -nn -v -c 3 'tcp port 80 and host example.com'
```

Illustrative output for the first packet (the SYN of the TCP handshake):

```text
10:02:11.123456 aa:bb:cc:dd:ee:01 > 11:22:33:44:55:66, ethertype IPv4 (0x0800), length 74:
    (tos 0x0, ttl 64, id 5821, offset 0, flags [DF], proto TCP (6), length 60)
    192.168.1.20.51234 > 93.184.215.14.80: Flags [S], seq 3120981223, win 64240, length 0
```

Reading it layer by layer:

- Layer 2: source MAC `aa:bb:...`, destination MAC `11:22:...` (this is your **default gateway's** MAC, not the web server's), EtherType `0x0800` means "IPv4 inside".
- Layer 3: `proto TCP (6)` tells the receiver which transport protocol is inside; `ttl 64` is the hop limit; source 192.168.1.20, destination the server IP.
- Layer 4: ports 51234 (ephemeral, chosen by your OS) to 80, flag `S` = SYN.

The "next header" fields (EtherType, IP protocol number, TCP/UDP port) are how each layer knows what the layer above is: **demultiplexing**.

### 2. Encapsulation in code

Python sketch that builds the three headers by hand to show the nesting (educational, not a real stack):

```python
import struct

app_data = b"GET / HTTP/1.1\r\nHost: example.com\r\n\r\n"

# TCP header (simplified: 20 bytes, checksum left 0)
tcp = struct.pack("!HHIIBBHHH", 51234, 80, 1, 0, 5 << 4, 0x18, 64240, 0, 0) + app_data

# IPv4 header (20 bytes, checksum left 0); protocol 6 = TCP
total_len = 20 + len(tcp)
ip = struct.pack("!BBHHHBBH4s4s", 0x45, 0, total_len, 1, 0x4000, 64, 6, 0,
                 bytes([192,168,1,20]), bytes([93,184,215,14])) + tcp

# Ethernet header: dst MAC, src MAC, EtherType 0x0800
eth = bytes.fromhex("112233445566") + bytes.fromhex("aabbccddee01") + b"\x08\x00" + ip

print(len(app_data), len(tcp), len(ip), len(eth))
# 38 58 78 92   -> each layer adds its header size (20 TCP, 20 IP, 14 Ethernet)
```

### 3. Diagnosing by layer

A user says "the site is down". Walk up the stack:

| Layer | Check | Command |
| --- | --- | --- |
| 1-2 | Link up? Wi-Fi associated? | `ip link`, `ethtool eth0` |
| 3 | Do I have an IP and a route? Can I reach the gateway? | `ip addr`, `ip route`, `ping 192.168.1.1` |
| 3 | Can I reach the internet by IP? | `ping 1.1.1.1` |
| 7 (DNS) | Does the name resolve? | `dig example.com` |
| 4 | Is the port open? | `nc -vz example.com 443` |
| 6-7 | Does TLS and HTTP work? | `curl -v https://example.com` |

If `ping 1.1.1.1` works but `ping example.com` fails, layers 1-3 are fine and the problem is DNS. This is why the model is useful.

## Pitfalls

- **Treating OSI as how the internet is built.** The internet runs TCP/IP; OSI layers 5 and 6 have no real counterpart. If asked "which layer is TLS?", say "it sits between the application and TCP, usually called layer 6 or 5-6 in OSI terms, but TCP/IP has no such layer".
- **Using "packet" for everything.** Strictly: frame (L2), packet (L3), segment (TCP) or datagram (UDP) at L4. Use the right word when it matters.
- **Thinking MAC addresses are end to end.** They only mean something on one link; a router rewrites them at every hop. IP addresses (without NAT) stay end to end.
- **Calling a "layer 7 switch" a switch in the L2 sense.** Marketing blurs the terms. A device's layer is decided by what it inspects.
- **Placing ARP, ICMP and routing protocols wrongly.** ARP resolves IP to MAC and sits between L2 and L3. ICMP is carried inside IP (so it is "L3-ish"). BGP runs over TCP port 179 (so it is an application-layer protocol that serves the network layer).
- **Forgetting the MTU.** A larger-than-MTU packet is either fragmented (IPv4) or dropped with an ICMP message (IPv6, or IPv4 with DF set). "Small requests work, big ones hang" is a classic PMTU black-hole symptom.
- **Believing layers are strict.** Real systems cross layers: NAT edits L4 ports, firewalls track state, QUIC implements reliability and encryption over UDP in user space.

> **Note:** QUIC breaks the textbook picture. It is a transport protocol (reliability, congestion control, streams) built on UDP datagrams and integrates TLS 1.3. See [[http3-quic]].

## Revision questions

<details>
<summary>Name the OSI layers from top to bottom and give one protocol for each.</summary>

7 Application (HTTP), 6 Presentation (TLS/encoding), 5 Session (RPC sessions), 4 Transport (TCP/UDP), 3 Network (IP), 2 Data link (Ethernet), 1 Physical (fibre/radio). In TCP/IP, layers 5-7 merge into Application and 1-2 into Link.

</details>

<details>
<summary>What is encapsulation, and what is the PDU at each layer?</summary>

Each layer wraps the data from above with its own header (and trailer at L2). PDUs: application data/message, TCP segment (UDP datagram), IP packet, Ethernet frame, bits on the physical layer.

</details>

<details>
<summary>At which layer do a switch, a router, and an application load balancer operate, and what do they use to forward?</summary>

Switch: L2, destination MAC. Router: L3, destination IP and longest prefix match. Application (L7) load balancer: HTTP content such as host, path, headers, cookies. An L4 load balancer uses IP and port only.

</details>

<details>
<summary>A packet crosses three routers. Which addresses change along the way, and which do not?</summary>

The Ethernet source and destination MAC change at every hop. The IP source and destination stay the same (unless NAT rewrites them), the TTL decreases by one per router, and the TCP/UDP ports stay the same (again barring NAT).

</details>

<details>
<summary>How does a receiving host know which protocol to hand a payload to?</summary>

Through demultiplexing keys: the EtherType in the Ethernet header (0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP), the protocol number in the IP header (6 TCP, 17 UDP, 1 ICMP), and the destination port for the application.

</details>

<details>
<summary>Ping to an IP works, but the website does not load by name. Which layers do you suspect?</summary>

Layers 1-3 work. Suspect DNS (application layer) first, then L4/L7 problems such as a closed port, firewall, or TLS failure.

</details>

## Related

- [[what-happens-url]] walks through every layer end to end
- [[ip-addressing-subnetting]] for the network layer addressing
- [[ethernet-arp-switching]] for the link layer
- [[tcp]] and [[udp]] for the transport layer
- [[proxies-load-balancers]] for L4 vs L7 devices
- [[backend/how-the-web-works]] for the high-level web view
- [[network-debugging]] for tools that map to each layer
