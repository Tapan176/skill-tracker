---
title: "Ethernet, MAC addresses, ARP and switching"
summary: "How devices on one local network talk: Ethernet frames, MAC addresses, ARP, how switches learn and forward, switches vs routers, broadcast domains, VLANs and loop prevention."
parent: ip-addressing-subnetting
order: 10
level: intermediate
tags: [networking, ethernet, arp, vlan, switching]
updated: 2026-12-09
sources:
  - https://standards.ieee.org/ieee/802.3/7071/
  - https://www.rfc-editor.org/rfc/rfc826
  - https://standards.ieee.org/ieee/802.1Q/10323/
  - https://www.kernel.org/doc/html/latest/networking/ip-sysctl.html
  - https://www.cloudflare.com/learning/network-layer/what-is-a-lan/
---

## TL;DR

On a local network, devices deliver **Ethernet frames** to each other using **MAC addresses**. A host uses **ARP** to find the MAC that owns an IP on its subnet. A **switch** learns which MAC lives behind which port and forwards frames only where needed, while a **router** connects separate subnets and forwards by IP. A **broadcast domain** is the set of devices that receive each other's broadcasts; **VLANs** split one physical switch into several isolated broadcast domains.

## Explained simply

### The problem, before any jargon

Your laptop wants to send data to the printer down the hall. It knows the printer's IP address, say `192.168.1.30`, because you typed it or a name lookup supplied it. But an IP address is a logical address that can be reassigned at any time. The cable and the network card do not deliver by IP. On a local network, data is carried in chunks called **frames**, and each frame is addressed to a hardware address burned into the receiving network card.

So three questions arise. How does your laptop find out which hardware address belongs to `192.168.1.30`? Once a frame is on the wire, how does the box in the middle know which cable to send it down, without copying it to everyone? And how do you stop one big office network from drowning in messages meant for everybody? Those are answered by **ARP**, **switching** and **VLANs**.

### The picture to keep in your head

Picture an office floor with a mailroom.

- Every desk is a **host** (a computer, printer or phone). Each desk has a badge number printed at the factory that never changes: the **MAC address**, 48 bits written as six hex pairs like `08:00:27:aa:bb:cc`. The desk's phone extension, which can be reassigned, is its **IP address**.
- Notes passed between desks are **Ethernet frames**. Each frame carries a destination badge, a source badge and the content. A normal frame holds up to 1,500 bytes of content, a limit called the **MTU**.
- To learn a badge number, you shout down the corridor: "Who has extension 30? Tell extension 20." That is an **ARP request** (Address Resolution Protocol). It goes to the special **broadcast** address `ff:ff:ff:ff:ff:ff`, which means "everyone". Only the owner answers, directly to you: an **ARP reply**. You jot the answer in your notebook, the **ARP cache**, so you do not have to shout next time.
- The mail clerk in the middle is the **switch**. Every time a note passes through, the clerk writes down "badge X came in through door N". That list is the **MAC address table**. When a note arrives for a badge the clerk knows, it goes out one door only. For an unknown badge, or a broadcast, the clerk copies it to every door except the one it came from. That copying is **flooding**.
- Everyone who can hear the same shout is in one **broadcast domain**.
- To reach another building, you never shout across. You hand the note to the doorman, the **router**, whose job is to forward by IP address between separate networks. From your desk, that doorman is your **default gateway**.
- **VLANs** (virtual LANs) are coloured corridors in the same building. Red-corridor desks never hear blue-corridor shouting, even though one clerk serves both. Crossing between colours needs the doorman.

Where the analogy breaks: a switch works in hardware in microseconds, and nobody "hears" a frame the switch did not send down their cable.

### Step by step: the first ping on a fresh network

A switch has 4 ports. Host A (`192.168.1.20`, MAC `aa:..:01`) is on port 1, host B (`192.168.1.30`, MAC `08:..:cc`) on port 2, host C on port 3, and the router on port 4. Everything has just been powered on: A's ARP cache and the switch's table are empty. A pings B.

1. **A checks its subnet.** B's IP is in the same subnet as A's, so B is reachable directly, not through the router.
2. **A checks its ARP cache.** Empty. It cannot build a frame yet.
3. **A sends an ARP request** to `ff:ff:ff:ff:ff:ff`: "Who has 192.168.1.30? Tell 192.168.1.20."
4. **The switch learns** that `aa:..:01` is on port 1. The destination is broadcast, so it floods out ports 2, 3 and 4.
5. **B recognises its own IP** and sends an ARP reply addressed straight to `aa:..:01`: "192.168.1.30 is at `08:..:cc`." C and the router ignore the request.
6. **The switch learns** that `08:..:cc` is on port 2. It already knows `aa:..:01` is on port 1, so the reply goes out port 1 only.
7. **A caches** "192.168.1.30 is at `08:..:cc`" and sends the ping inside a frame addressed to B's MAC.
8. **The switch** knows B is on port 2 and sends it out port 2 only. C never sees it.

| Step | Frame | Switch learns | Sent out of |
| --- | --- | --- | --- |
| 4 | ARP request, A to broadcast | A is on port 1 | ports 2, 3, 4 (flood) |
| 6 | ARP reply, B to A | B is on port 2 | port 1 only |
| 8 | Ping, A to B | (nothing new) | port 2 only |

The second ping skips steps 2 to 6 entirely. Entries do not last forever: switch table entries typically expire after about 300 seconds of silence, and ARP cache entries after seconds to minutes.

### What changes when the target is elsewhere

If A pings `8.8.8.8`, which is outside its subnet, A does **not** ARP for `8.8.8.8`. It ARPs for its default gateway's IP and sends the frame to the **router's MAC**, with `8.8.8.8` still written as the destination IP inside. The router strips the frame, decides where the packet goes next by IP, and wraps it in a brand-new frame for the next link. MAC addresses only mean something on their own local link. That is why a packet capture showing your gateway's MAC as the destination for a remote server is normal.

### Switch versus router, and why networks get split

A switch forwards by MAC address within one broadcast domain and leaves frames unchanged. A router forwards by IP address between networks, does not pass broadcasts along, and rewrites the frame at each hop. On a flat network with thousands of hosts, every ARP request and other broadcast reaches every machine, and one fault can affect everyone. Splitting the network with routers or VLANs limits how far each shout travels. A VLAN usually maps to one IP subnet, and a cable carrying several VLANs between switches (a **trunk**) marks each frame with a small **802.1Q tag** holding its VLAN number.

Wiring switches in a loop is a classic disaster: frames have no expiry counter, so a broadcast circles forever and multiplies, a **broadcast storm**. The **Spanning Tree Protocol (STP)** prevents this by blocking redundant links until they are needed.

### How to spot it

- `ip neigh show` on Linux (or `arp -a`) lists the ARP cache: IP, MAC and state such as REACHABLE or STALE.
- In `tcpdump -e arp`, requests go to `ff:ff:ff:ff:ff:ff` and replies are unicast.
- Traffic works for a moment after a server failover and then breaks: neighbours still hold the old MAC in their ARP caches.
- The whole network crawls and switch lights blink constantly: possibly a loop and a broadcast storm.
- Two devices on different VLANs cannot talk without a router: that is VLANs working as intended.
- ARP has no authentication, so a hostile device can answer for someone else's IP (**ARP spoofing**). Managed switches can inspect ARP to block this.

## Core idea

### Ethernet frames and MAC addresses

**Ethernet (IEEE 802.3)** is the dominant wired link-layer technology (Wi-Fi, 802.11, uses a similar addressing scheme). Data at this layer is a **frame**.

```text
| Dst MAC 6B | Src MAC 6B | [802.1Q tag 4B] | EtherType 2B | Payload 46-1500B | FCS 4B |
```

- **MAC address**: a 48-bit **link-layer** address, written as six hex bytes `3c:22:fb:12:ab:cd`. The first 3 bytes are the **OUI** (vendor), the rest are assigned by the vendor. The least significant bit of the first byte marks **multicast/group** addresses; the next bit marks **locally administered** (often randomised, e.g. Wi-Fi privacy MACs on phones).
- **Broadcast MAC**: `ff:ff:ff:ff:ff:ff` - delivered to every device in the broadcast domain.
- **EtherType** says what the payload is: `0x0800` IPv4, `0x86DD` IPv6, `0x0806` ARP, `0x8100` a VLAN tag follows.
- **FCS (frame check sequence)** is a CRC-32 used to detect corrupted frames; bad frames are silently dropped.
- **MTU**: the maximum payload, normally **1500 bytes**. **Jumbo frames** (up to about 9000 bytes) are used in data centres and storage networks, but every device on the path must agree.

MAC addresses identify an interface only on its **own link**; they are rewritten at every router hop. They are not globally routable; IP is.

### ARP: mapping IP to MAC

A host knows the destination's IP (from DNS) and that it is on its subnet, but a frame needs a MAC. **ARP (Address Resolution Protocol, RFC 826)** resolves it, for IPv4 (IPv6 uses **NDP** with ICMPv6 instead, see [[ipv6]]).

```mermaid
sequenceDiagram
  participant A as Host A 192.168.1.20
  participant SW as Switch
  participant B as Host B 192.168.1.30
  A->>SW: ARP request broadcast: who has 192.168.1.30?
  SW->>B: flooded to all ports
  B-->>A: ARP reply unicast: 192.168.1.30 is at MAC-B
  Note over A: caches the mapping for 192.168.1.30
  A->>B: IP packet in frame to MAC-B
```

1. A checks its **ARP cache** (`ip neigh` on Linux, `arp -a`). On a miss it sends an **ARP request** to `ff:ff:ff:ff:ff:ff`.
2. Every host in the broadcast domain receives it; only the owner of the IP answers, unicast.
3. A caches the mapping (entries typically live seconds to minutes, Linux uses reachability states such as REACHABLE, STALE).

To reach an off-subnet destination, A ARPs for the **default gateway's** IP, not the final destination. A **gratuitous ARP** is an unsolicited announcement ("IP x is at MAC y") used on failover (for example VRRP or a floating IP moving servers) to update neighbours' caches. **Proxy ARP** is a router answering ARP on behalf of another network; mostly legacy.

ARP has no authentication, so a malicious host can send false replies (**ARP spoofing / poisoning**) and become a man-in-the-middle. Mitigations: **Dynamic ARP Inspection** on managed switches, static entries for critical hosts, and encryption (TLS) end to end. See [[network-security-attacks]].

### Switches: learning and forwarding

A **hub** repeats every bit to every port (one **collision domain**). A **switch** (a multi-port **bridge**) operates at layer 2 and builds a **MAC address table** (also CAM table):

- **Learn**: for each incoming frame, record `source MAC -> ingress port` (with an ageing timer, around 300 s by default on many devices).
- **Forward**: look up the destination MAC; if known, send out only that port. If unknown (**unknown unicast**), **broadcast**, or multicast, **flood** out all ports except the ingress port.
- **Filter**: if the destination is on the same port it arrived on, drop it.

Because each switch port is its own collision domain and modern links are **full duplex**, collisions (and CSMA/CD) no longer matter on switched Ethernet.

```mermaid
flowchart LR
  A["Host A"] --- P1["port 1"]
  B["Host B"] --- P2["port 2"]
  C["Host C"] --- P3["port 3"]
  P1 --- SW(("Switch"))
  P2 --- SW
  P3 --- SW
  SW --- R["Router / gateway"]
```

### Loops and Spanning Tree

If switches are wired in a loop, broadcasts circulate forever (a **broadcast storm**), because Ethernet frames have no TTL. **STP (Spanning Tree Protocol, 802.1D)** and its faster successor **RSTP (802.1w)** elect a root bridge and block redundant ports to form a loop-free tree; blocked ports activate on failure. Modern data centres avoid large L2 domains using **leaf-spine** fabrics with routed links, or **VXLAN** overlays.

### Broadcast domains, switches vs routers

A **broadcast domain** is the set of devices a broadcast frame reaches. A switch does **not** split it; a router **does**. Large flat L2 networks suffer from broadcast noise, ARP table limits and wide failure domains, so networks are divided.

| | Switch (L2) | Router (L3) |
| --- | --- | --- |
| Forwards by | Destination MAC | Destination IP (longest prefix match) |
| Table | MAC address table, learned automatically | Routing table, configured or learned by protocols |
| Broadcasts | Flooded within the domain | Not forwarded (separates domains) |
| Rewrites | Nothing (frame unchanged) | New L2 header per hop; TTL decremented |
| Typical role | Connect hosts in one subnet | Connect subnets and networks |

A **layer 3 switch** is a switch with routing capability in hardware, commonly used for inter-VLAN routing.

### VLANs and trunks

A **VLAN (Virtual LAN, 802.1Q)** logically splits a switch into separate broadcast domains: hosts in VLAN 10 never see frames of VLAN 20 without passing through a router. Each VLAN normally maps to one IP subnet.

- **Access port**: carries one VLAN, untagged to the host.
- **Trunk port**: carries many VLANs between switches or to a router/server, each frame carrying a **802.1Q tag** with a 12-bit **VLAN ID** (1-4094). One VLAN may be the **native VLAN** (untagged).
- **Inter-VLAN routing**: a router or L3 switch has an interface (or a sub-interface, "router on a stick") in each VLAN acting as that subnet's gateway.

```mermaid
flowchart TB
  subgraph SW["Switch"]
    V10["VLAN 10 Staff: 10.0.10.0/24"]
    V20["VLAN 20 Guests: 10.0.20.0/24"]
  end
  SW -->|"802.1Q trunk"| R["Router: gateway for each VLAN"]
```

Uses: segmentation (guests vs staff, IoT vs servers), reducing broadcast scope and applying firewall policy between segments. VLANs are a convenience for traffic separation, not by themselves a strong security boundary (misconfigured trunks allow **VLAN hopping**). In overlays, **VXLAN** extends L2 segments across L3 networks with a 24-bit ID (about 16 million segments).

### Other link-layer odds and ends

- **DHCP** (UDP 67/68) hands out IP, mask, gateway and DNS; the first message is a broadcast because the client has no IP yet.
- **Link aggregation (LACP, 802.1AX)** bundles several links into one logical link.
- **PoE** delivers power over Ethernet cables for access points and cameras.
- **Wi-Fi** adds association, encryption (WPA2/WPA3) and shared-medium contention (CSMA/CA), but the frames the IP layer sees look like Ethernet frames.

### Frame delivery types, forwarding modes and STP variants

An Ethernet frame is addressed in one of three ways, and the switch handles each differently:

| Type | Destination MAC | Switch behaviour |
| --- | --- | --- |
| **Unicast** | One device | Forward to the learned port; if the MAC is not in the table (**unknown unicast**), flood to all ports in the VLAN |
| **Broadcast** | `ff:ff:ff:ff:ff:ff` | Always flooded within the broadcast domain (ARP, DHCP discover) |
| **Multicast** | Group MAC (`01:00:5e:...` for IPv4, `33:33:...` for IPv6) | Flooded by default, or sent only to subscribers with **IGMP/MLD snooping** |

Switches also differ in how they forward:

| Mode | How it works | Trade-off |
| --- | --- | --- |
| **Store-and-forward** | Receive the whole frame, check the CRC, then send | Drops corrupt frames; adds latency; the usual default |
| **Cut-through** | Start sending once the destination MAC is read | Lowest latency (data centres, trading); may forward corrupt frames |
| **Fragment-free** | Read the first 64 bytes, then forward | Compromise, mostly historic |

Loop prevention has several flavours: classic **STP (802.1D)** converges in 30 to 50 seconds, **RSTP (802.1w)** in about a second, **MSTP (802.1s)** maps groups of VLANs to separate trees, and Cisco's **PVST+** runs one tree per VLAN. Alternatives avoid blocked links: **LACP** bundles, **MLAG** across two switches, and routed leaf-spine fabrics with ECMP.

VLAN-related variants: **access** vs **trunk** ports (above), **voice VLANs** for IP phones, **private VLANs** to isolate hosts inside one subnet, and **QinQ (802.1ad)** stacking two tags for service providers.

## Example

### 1. Looking at ARP and neighbours on Linux

```bash
ip neigh show
# 192.168.1.1 dev eth0 lladdr 3c:22:fb:12:ab:cd REACHABLE   <- gateway
# 192.168.1.30 dev eth0 lladdr 08:00:27:aa:bb:cc STALE

ip neigh flush all                         # clear cache (needs root)
sudo arping -I eth0 -c 2 192.168.1.30      # ARP-level ping
# Unicast reply from 192.168.1.30 [08:00:27:AA:BB:CC]  0.612ms
```

Capture the exchange:

```bash
sudo tcpdump -i eth0 -nn -e arp
# 10:00:01 aa:bb:cc:dd:ee:01 > ff:ff:ff:ff:ff:ff, ethertype ARP, Request who-has 192.168.1.30 tell 192.168.1.20, length 28
# 10:00:01 08:00:27:aa:bb:cc > aa:bb:cc:dd:ee:01, ethertype ARP, Reply 192.168.1.30 is-at 08:00:27:aa:bb:cc, length 28
```

The request goes to the broadcast MAC, the reply is unicast.

### 2. A tiny learning-switch simulation

```python
class Switch:
    def __init__(self, ports):
        self.ports = ports
        self.table = {}          # MAC -> port

    def receive(self, in_port, src, dst):
        self.table[src] = in_port                    # learn
        if dst != "ff:ff" and dst in self.table:     # known unicast
            out = [self.table[dst]] if self.table[dst] != in_port else []
        else:                                        # unknown unicast or broadcast: flood
            out = [p for p in self.ports if p != in_port]
        print(f"{src}->{dst} in={in_port} out={out}")

sw = Switch([1, 2, 3])
sw.receive(1, "A", "B")   # B unknown -> flood: out=[2, 3]
sw.receive(2, "B", "A")   # A learned on 1 -> out=[1]
sw.receive(1, "A", "B")   # B learned on 2 -> out=[2]
```

### 3. Configuring a VLAN on Linux (iproute2)

```bash
sudo ip link add link eth0 name eth0.10 type vlan id 10   # 802.1Q sub-interface for VLAN 10
sudo ip addr add 10.0.10.2/24 dev eth0.10                  # host address inside VLAN 10
sudo ip link set eth0.10 up
ip -d link show eth0.10                                    # shows "vlan protocol 802.1Q id 10"
```

Frames leaving `eth0.10` carry an 802.1Q tag with VID 10, so the switch trunk delivers them into VLAN 10 only.

## Pitfalls

- **Assuming MAC addresses cross routers.** The destination MAC in a frame to a remote server is your gateway's MAC. Seeing the "wrong" MAC in a capture is normal.
- **Confusing broadcast and collision domains.** Switches split collision domains (per port) but not broadcast domains; routers and VLANs split broadcast domains.
- **Large flat L2 networks.** Thousands of hosts in one /16 means big ARP and broadcast load and a single failure domain. Segment with VLANs plus routing or use routed fabrics.
- **Duplicate IP or stale ARP after failover.** A VIP moving to another machine requires a gratuitous ARP, otherwise traffic keeps going to the old MAC until the cache expires.
- **Spanning-tree misconfiguration.** One rogue unmanaged switch looped to itself can take down a network via a broadcast storm. Enable BPDU guard on access ports.
- **Treating VLANs as a security boundary.** They isolate broadcast domains, but misconfigured native VLANs, trunk negotiation and shared infrastructure can leak traffic. Pair VLANs with firewall rules between them.
- **MTU mismatches** (jumbo frames on some hops only, or VLAN tags and tunnels shrinking the effective MTU) cause connections that work for small packets and stall for large ones.

> **Note:** Cloud networks (AWS VPC, GCP, Azure) emulate L2 differently: there is no real broadcast, ARP is answered by the virtual network, and you cannot run STP or arbitrary VLANs. Do not assume data-centre L2 tricks work in the cloud.

## Revision questions

<details>
<summary>What does ARP do and how does a host use it to send to an off-subnet IP?</summary>

ARP resolves an IPv4 address to a MAC on the local link via broadcast request and unicast reply. For an off-subnet destination the host ARPs for its default gateway and sends the frame to the gateway's MAC while keeping the final destination IP in the packet.

</details>

<details>
<summary>How does a switch build and use its forwarding table?</summary>

It learns by recording each frame's source MAC against the ingress port (with ageing). For forwarding it looks up the destination MAC: known goes out one port, unknown unicast and broadcast are flooded to all other ports, and a destination on the ingress port is filtered.

</details>

<details>
<summary>Difference between a switch and a router?</summary>

A switch forwards by MAC within one broadcast domain, learns automatically, and does not alter frames. A router forwards by IP using a routing table between subnets, does not forward broadcasts, rewrites L2 headers and decrements TTL.

</details>

<details>
<summary>What is a VLAN, and how does a trunk work?</summary>

A VLAN is a logical L2 broadcast domain on shared switches. A trunk carries multiple VLANs on one link by inserting an 802.1Q tag (12-bit VLAN ID) into frames. Communication between VLANs needs a router or L3 switch.

</details>

<details>
<summary>What is ARP spoofing and how can you defend against it?</summary>

An attacker sends forged ARP replies to associate its MAC with another host's IP (often the gateway) to intercept traffic. Defences: Dynamic ARP Inspection with DHCP snooping, port security, static ARP entries for critical hosts, and end-to-end encryption.

</details>

<details>
<summary>Why do Ethernet loops cause broadcast storms and how does STP prevent them?</summary>

Ethernet frames have no TTL, so a looped broadcast is forwarded forever and multiplies. STP elects a root and blocks redundant links to form a loop-free tree, unblocking if an active link fails.

</details>

## Related

- [[network-models]] for the link layer in the stack
- [[ip-addressing-subnetting]] for the subnet that defines the broadcast domain
- [[routing-and-bgp]] for what routers do beyond the LAN
- [[ipv6]] for NDP, the IPv6 replacement for ARP
- [[nat-and-firewalls]] for filtering between segments
- [[network-security-attacks]] for ARP spoofing and other L2 attacks
- [[devops/kubernetes-networking-storage]] for overlay networks built on these ideas
