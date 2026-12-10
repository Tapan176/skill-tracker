---
title: "NAT, firewalls and VPNs"
summary: "How private networks share public IPs with NAT (SNAT, DNAT, PAT), why NAT breaks peer-to-peer and how it is traversed, how stateful firewalls and cloud security groups work, and VPN and WireGuard basics."
parent: ip-addressing-subnetting
order: 30
level: intermediate
tags: [networking, nat, firewall, vpn, wireguard]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc3022
  - https://www.rfc-editor.org/rfc/rfc4787
  - https://www.rfc-editor.org/rfc/rfc8489
  - https://www.wireguard.com/papers/wireguard.pdf
  - https://www.netfilter.org/documentation/
  - https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html
---

## TL;DR

**NAT (Network Address Translation)** rewrites IP addresses and ports in packets as they cross a boundary, mainly so many private hosts can share one public IP. **SNAT** rewrites the source on the way out; **DNAT** rewrites the destination on the way in (port forwarding, load balancers). NAT keeps a **state table**, which is why inbound connections to a host behind NAT fail unless you forward a port or use traversal tricks. **Stateful firewalls** track connections and allow replies automatically; **security groups** are the cloud version. **VPNs** like WireGuard tunnel packets inside encrypted packets to join private networks.

## Explained simply

### The problem, before any jargon

Every device on the internet is reached by an **IP address**, and the older version, IPv4, has only about 4.3 billion of them. That is fewer than the phones, laptops, TVs and servers in the world. So most homes and offices do not give each device its own internet address. Instead the devices get **private addresses** (ranges such as 192.168.x.x or 10.x.x.x that are reused in millions of networks and never travel across the internet), and the whole network shares one **public IP address** at its edge.

That raises three practical questions this topic answers. How does a reply from a website find the right laptop when everything shares one address? How do you decide which traffic is allowed in at all? And how do you connect two private networks safely over the public internet? The answers are **NAT**, **firewalls** and **VPNs**.

### The picture to keep in your head

Think of a company with one public phone number at the front desk and hundreds of staff with internal extensions.

- The main number is the **public IP**. The internal extensions are **private IPs**.
- Every call also has a line number, so the desk can run many calls at once. In networking that is a **port**: a number from 0 to 65535 that identifies one conversation on an address. A web server listens on port 443; your laptop picks a random high port such as 51000 for its side.
- The receptionist is the **NAT** device (usually your router). **Network Address Translation** means rewriting the addresses on calls as they pass the desk. When Alice dials out, the receptionist notes "extension 51000 is talking to the pizza shop on outside line 40001", and places the call from the main number. That notebook is the **NAT table** (also called the **conntrack table**, short for connection tracking).
- Rewriting the *caller* on the way out is **source NAT (SNAT)**. When many staff share one number and are told apart by line number, it is **PAT** (Port Address Translation), the thing almost every home router does.
- A standing instruction such as "calls arriving on line 8080 always go to Bob's desk" is **port forwarding**, a kind of **destination NAT (DNAT)**: rewriting the *destination* on the way in.
- The receptionist also follows a guest list: let in anyone *replying* to a call the company started, turn away unexpected callers unless a rule allows them. That is a **stateful firewall**: a filter that remembers conversations and automatically allows their replies.
- A **VPN** (Virtual Private Network) is a sealed, armoured pipe between two offices. Ordinary calls travel inside it, encrypted, so outsiders see only the pipe.

### Step by step: following packets through a home router

The router's public address is 203.0.113.5. Two laptops sit behind it, at 192.168.1.20 and 192.168.1.21, and both open a secure web page on the server 198.51.100.10, port 443.

1. **Laptop A sends** a packet from `192.168.1.20:51000` to `198.51.100.10:443`.
2. **The router rewrites the source** to its own public address and picks a free outside port: `203.0.113.5:40001`. It writes the mapping in its table.
3. **Laptop B happens to choose the same port**, 51000. The router cannot reuse 40001, so it maps B to `203.0.113.5:40002`.
4. **The server replies** to `203.0.113.5:40001`. It has never seen a private address.
5. **The router looks up 40001**, finds laptop A, rewrites the destination back to `192.168.1.20:51000`, and delivers it. Replies to 40002 go to laptop B the same way.
6. **A stranger at 198.51.100.99 sends a packet** to `203.0.113.5:40001`. That doesn't match the conversation recorded for 40001 (wrong sender), so a typical home router's "replies only" rule drops it. (A rare permissive kind of NAT, called full cone, would let it through.) Anything sent to a port with no entry at all is also dropped. This is why outsiders cannot simply reach a machine behind NAT.
7. **You add a port forward**: outside port 8080 goes to `192.168.1.30:80`, a small web server at home. Now a packet to `203.0.113.5:8080` is rewritten to `192.168.1.30:80` and let in.

| Inside address | Outside address | Talking to |
| --- | --- | --- |
| 192.168.1.20:51000 | 203.0.113.5:40001 | 198.51.100.10:443 |
| 192.168.1.21:51000 | 203.0.113.5:40002 | 198.51.100.10:443 |
| 192.168.1.30:80 | 203.0.113.5:8080 | anyone (port forward) |

Entries made by outgoing traffic are not permanent. Each one is deleted after an **idle timeout** (minutes for UDP, often hours for an established TCP connection, depending on the device).

### Why this breaks some apps

Video calls, multiplayer games and file sharing often want two devices to talk *directly*. If both are behind NAT, each router drops the other's first packet, as in step 6. Apps work around this with **NAT traversal**: a public **STUN** server tells each device what its outside address looks like, both devices then send to each other at the same moment so each router creates a matching entry (**hole punching**), and if that fails a **TURN** relay server forwards the traffic. **ICE** is the procedure that tries these options in order; WebRTC uses it. A further twist is **carrier-grade NAT (CGNAT)**: your internet provider puts another NAT in front of yours, so your router's "public" address is itself private and port forwarding cannot work.

### Firewalls, beyond the home router

A **firewall** is a set of allow and block rules. A **stateless** filter judges every packet on its own, so you must write rules for both directions. A **stateful** one remembers connections, so allowing "outbound to port 443" automatically allows the replies. Good practice is **default deny**: block everything, then open only what is needed. In the cloud, a **security group** is a stateful firewall attached to each virtual machine. Note that NAT hiding your addresses is a side effect, not security; the firewall rules are the security.

### What a VPN adds

A VPN wraps each packet inside another, encrypted packet addressed to the other end of the tunnel. The far end unwraps it and delivers it on its private network, so a laptop at a café behaves as if it were in the office. **WireGuard** is a small modern VPN where each side has a key pair, and each peer's **AllowedIPs** setting lists which addresses travel through that tunnel. The wrapping adds bytes to every packet, which can cause large packets to fail if sizes are not adjusted.

### When you will meet this

- Your home server works on the local network but not from outside: you need a port forward, or you are behind CGNAT.
- A cloud server cannot be reached: check the security group allows the port and source.
- Many outbound connections fail from containers behind one NAT gateway: the gateway may be running out of ports.
- Peer-to-peer calls fall back to a relay or fail on some networks: NAT traversal could not punch through.
- Remote access to office systems or linking two sites: a VPN such as WireGuard or IPsec.

## Core idea

### Why NAT exists

IPv4 has about 4.3 billion addresses ([[ip-addressing-subnetting]]), far fewer than devices. Home and company networks use **private ranges** (RFC 1918: 10/8, 172.16/12, 192.168/16) that are not routable on the internet. A NAT device at the edge translates between private and public addresses. It also hides internal addressing, though that is a side effect and not a security feature.

### Source NAT and port address translation

The common case is **PAT (Port Address Translation)**, also called NAT overload, **masquerade** or **NAPT**: many private hosts share **one** public IP, distinguished by **source port**.

```mermaid
sequenceDiagram
  participant H as Host 192.168.1.20
  participant N as NAT router 203.0.113.5
  participant S as Server 198.51.100.10
  H->>N: src 192.168.1.20:51000 to 198.51.100.10:443
  Note over N: table maps 192.168.1.20:51000 to 203.0.113.5:40001
  N->>S: src 203.0.113.5:40001 to 198.51.100.10:443
  S-->>N: src 198.51.100.10:443 to 203.0.113.5:40001
  N-->>H: src 198.51.100.10:443 to 192.168.1.20:51000
```

The NAT keeps a **translation (conntrack) table** keyed by the connection's **5-tuple** (protocol, source IP, source port, destination IP, destination port). A mapping is created by the first outbound packet and removed after an **idle timeout** (for example a few minutes for UDP, hours for established TCP, depending on the device). Return packets are matched against the table. A single public IP supports at most about 65,000 simultaneous mappings per destination address and protocol, so large NATs use pools of IPs; port exhaustion is a real operational problem (for example many outbound connections from a Kubernetes cluster behind one NAT gateway).

**Carrier-grade NAT (CGNAT)** puts another NAT layer in the ISP (using 100.64.0.0/10), meaning your home router's "public" IP is itself private; you cannot host servers or forward ports.

### Destination NAT and port forwarding

**DNAT** rewrites the **destination** of inbound packets. Typical uses:

- **Port forwarding**: public `203.0.113.5:8080` goes to private `192.168.1.30:80`.
- **Load balancing**: a virtual IP is rewritten to one of several backends (Kubernetes `kube-proxy` and `iptables` mode services do this; see [[devops/kubernetes-networking-storage]]).
- **Transparent proxying**.

NAT flavours at a glance:

| Type | What changes | Typical use |
| --- | --- | --- |
| SNAT / masquerade | Source IP (and port) outbound | Home router, VPC NAT gateway |
| DNAT | Destination IP (and port) inbound | Port forward, service VIP |
| Static (1:1) NAT | One private IP to one public IP | Elastic IP on a cloud VM |
| NAT64 | IPv6 clients to IPv4 servers | IPv6-only networks ([[ipv6]]) |

### Why NAT breaks the end-to-end model

Because inbound packets without a matching mapping are dropped, two hosts behind different NATs cannot simply connect to each other. This is the **NAT traversal** problem for peer-to-peer apps (video calls, games, file sharing). Solutions, in order:

1. **UPnP / NAT-PMP / PCP**: the app asks the router to open a port.
2. **STUN (RFC 8489)**: a client asks a public server "what address and port do you see me as?" then shares it with the peer.
3. **UDP hole punching**: both peers send UDP to each other's learned public address at the same time; each NAT creates a mapping that admits the other's packets. It works with "cone" NATs and fails with **symmetric NAT** (a different mapping per destination).
4. **TURN**: a public relay forwards the traffic when direct paths fail (costly but reliable).
5. **ICE (RFC 8445)**: the framework that tries all candidates (host, server-reflexive via STUN, relayed via TURN) and picks the best. WebRTC uses it ([[realtime/webrtc]]).

Other protocols embed IP addresses in payloads (FTP active mode, SIP) and need **ALGs** (application-layer gateways) or avoid it. IPv6 largely removes the need for NAT but keeps the need for firewalls ([[ipv6]]).

### Firewalls

A **firewall** allows or blocks traffic using rules. Generations:

- **Packet filter (stateless)**: each packet judged on its own header fields (source, destination, port, protocol, flags). You must write rules for both directions.
- **Stateful firewall**: tracks connections (the same conntrack idea as NAT). A rule allows `outbound to 443`; replies are automatically permitted because they belong to an ESTABLISHED connection. Connection states: NEW, ESTABLISHED, RELATED, INVALID.
- **Application-layer firewall / WAF / NGFW**: inspects layer 7 (HTTP, TLS SNI, signatures). A **WAF** targets web attacks (see [[software-engineering/owasp-top-10|OWASP Top 10]]).

Principles: **default deny** (drop unless allowed), least privilege (open only needed ports), rule order matters (first match wins in many systems, or priority numbers), and log drops.

On Linux the kernel firewall is **netfilter**, configured with **nftables** (the modern tool; `iptables` is the older front end, still widespread) or wrappers like `ufw`/`firewalld`. Packets traverse hooks (prerouting, input, forward, output, postrouting); NAT and filtering are tables over those hooks.

```mermaid
flowchart LR
  IN["Packet in"] --> PRE["prerouting: DNAT"]
  PRE --> R{"for this host?"}
  R -->|"yes"| INP["input: filter"] --> APP["Local process"]
  R -->|"no"| FWD["forward: filter"] --> POST["postrouting: SNAT"] --> OUT["Packet out"]
  APP --> OUTP["output: filter"] --> POST
```

### Cloud firewalls: security groups and NACLs

| | Security group (AWS) | Network ACL (AWS) |
| --- | --- | --- |
| Attached to | Network interface / instance | Subnet |
| State | **Stateful** (replies allowed automatically) | **Stateless** (need rules both ways, ephemeral ports 1024-65535) |
| Rules | Allow only (default deny inbound, allow all outbound) | Allow and deny, numbered in order |
| Source can be | CIDR or **another security group** | CIDR only |

Referencing another security group as a source ("allow port 5432 from the app tier's group") scales better than IP lists. Other clouds have equivalents (GCP firewall rules, Azure NSGs). See [[devops/aws-vpc-iam]].

### VPNs and WireGuard

A **VPN (Virtual Private Network)** creates an encrypted **tunnel**: packets are encapsulated inside outer packets between two endpoints, so remote machines behave as if on one private network (**site-to-site** or **remote access**). Choices:

| Protocol | Notes |
| --- | --- |
| **IPsec** (IKEv2 + ESP) | Standard for site-to-site; works at L3; complex but ubiquitous |
| **OpenVPN** | TLS-based, userspace, flexible; heavier |
| **WireGuard** | Small modern kernel-level VPN (in Linux since 5.6), UDP only |
| TLS-based SSL VPNs, **Tailscale / ZeroTier** | Mesh overlays, often WireGuard-based, with NAT traversal and identity |

**WireGuard** model: each peer has a **key pair** (Curve25519). A config lists peers with their **public key**, **AllowedIPs** (which destination IPs to route through that peer, and which source IPs to accept from it: this works as both routing table and ACL), and an optional **Endpoint** (IP:port). It uses the Noise protocol framework with ChaCha20-Poly1305, is silent to unauthenticated packets and re-handshakes about every couple of minutes. `PersistentKeepalive` (for example 25 seconds) keeps NAT mappings alive for peers behind NAT.

VPN tunnels cost MTU: encapsulation adds overhead (WireGuard about 60-80 bytes), so tunnel MTU is lower than 1500; this causes "large packets hang" bugs if MSS clamping or PMTU discovery fails.

### NAT behaviour types, NAT traversal and VPN topologies

Besides SNAT and DNAT, NAT implementations differ in how they **allocate** and **filter** mappings.

| Kind | Mapping | Use |
| --- | --- | --- |
| **Static NAT** | Fixed 1:1 private-to-public | Servers that must keep one public IP |
| **Dynamic NAT** | Private hosts borrow from a pool of public IPs, 1:1 while in use | Older enterprise setups |
| **PAT / NAPT** | Many hosts share one IP via ports | Home routers, cloud NAT gateways |

For UDP and peer-to-peer apps, the **NAT behaviour** (RFC 4787, older "cone" names) matters:

| Type | Inbound rule | P2P friendliness |
| --- | --- | --- |
| **Full cone** | Any outside host may send to the mapped public port | Easiest |
| **Address-restricted cone** | Only IPs the inside host already contacted | Good |
| **Port-restricted cone** | Only IP and port already contacted | Needs hole punching |
| **Symmetric** | A different mapping per destination | Direct P2P usually fails; needs a relay |

**NAT traversal** techniques: **UDP hole punching** (both peers send to each other's mapped address at the same time), **STUN** (discover your public address and NAT type), **TURN** (relay traffic when direct fails), and **ICE** (try direct, then STUN-derived, then relay candidates; used by WebRTC). Also relevant: **hairpin NAT** (inside host reaching an inside server via its public IP), **UPnP/NAT-PMP** (a host asks the router to open a port) and **ALGs** (the router rewrites addresses embedded in FTP or SIP payloads).

VPNs also come in topologies: **remote access** (one user to a network), **site-to-site** (network to network), **hub-and-spoke** vs **full mesh** (as in Tailscale), and **full tunnel** (all traffic through the VPN) vs **split tunnel** (only corporate prefixes). Firewalls can be **host-based** (iptables, Windows Firewall), **network** appliances at a perimeter, **cloud-native** (security groups), or **next-generation** with application awareness, intrusion prevention and TLS inspection.

## Example

### 1. Linux NAT gateway with nftables

```bash
sudo sysctl -w net.ipv4.ip_forward=1       # allow the box to route between interfaces

sudo nft add table ip nat
sudo nft 'add chain ip nat postrouting { type nat hook postrouting priority 100 ; }'
sudo nft add rule ip nat postrouting oifname "eth0" masquerade     # SNAT private hosts out via eth0

sudo nft 'add chain ip nat prerouting { type nat hook prerouting priority -100 ; }'
sudo nft add rule ip nat prerouting iifname "eth0" tcp dport 8080 dnat to 192.168.1.30:80   # port forward

sudo conntrack -L | head -3
# tcp 6 431999 ESTABLISHED src=192.168.1.20 dst=198.51.100.10 sport=51000 dport=443 \
#   src=198.51.100.10 dst=203.0.113.5 sport=443 dport=40001 [ASSURED]
```

The conntrack line shows both directions: the original tuple and the reply tuple with the translated address and port.

### 2. A stateful default-deny host firewall

```bash
sudo nft add table inet filter
sudo nft 'add chain inet filter input { type filter hook input priority 0 ; policy drop ; }'
sudo nft add rule inet filter input ct state established,related accept   # replies to our traffic
sudo nft add rule inet filter input iif lo accept                         # loopback
sudo nft add rule inet filter input tcp dport 22 accept                   # SSH
sudo nft add rule inet filter input tcp dport { 80, 443 } accept          # web
sudo nft list ruleset
```

`policy drop` is default deny. The `ct state` rule is what makes it stateful.

### 3. A WireGuard tunnel between two hosts

```ini
# /etc/wireguard/wg0.conf on host A (10.10.0.1)
[Interface]
Address = 10.10.0.1/24
PrivateKey = $WG_PRIVATE_KEY_A        # generate with: wg genkey ; never commit it
ListenPort = 51820

[Peer]
PublicKey = $WG_PUBLIC_KEY_B
AllowedIPs = 10.10.0.2/32, 192.168.50.0/24   # route these through B, accept these sources from B
Endpoint = vpn.example.com:51820
PersistentKeepalive = 25                     # keep NAT mapping alive
```

```bash
sudo wg-quick up wg0
sudo wg show           # latest handshake, transfer counters
ping 10.10.0.2
```

### 4. Port exhaustion arithmetic (illustrative)

A NAT gateway with one public IP, ephemeral port range about 1024-65535 (~64,500 ports) to one destination IP:port. At 64,500 simultaneous connections to that destination it cannot create more mappings. If connections linger in TIME_WAIT for 60 s ([[tcp]]), sustained rate is limited to around 1,000 new connections per second to a single destination per IP. Fixes: connection pooling and keep-alive, more public IPs, spread destinations.

## Pitfalls

- **Treating NAT as a firewall.** NAT blocks unsolicited inbound traffic as a side effect, but port forwards, UPnP and misconfiguration open holes. Use an explicit firewall with default deny; this matters even more with IPv6, where hosts are directly addressable.
- **NAT table timeouts killing idle connections.** Long-idle TCP connections (databases, SSH, WebSockets) behind a NAT gateway or load balancer silently break when the mapping expires. Enable TCP keepalives shorter than the idle timeout.
- **Port exhaustion and "connection timed out" under load.** Outbound calls from many pods through one NAT gateway IP hit the port limit. Reuse connections, add IPs, use VPC endpoints.
- **Stateless NACL surprises.** Forgetting ephemeral return ports in a stateless ACL breaks replies while the security group looks right.
- **Rules order and "allow any" leftovers.** `0.0.0.0/0` on SSH (22) or database ports is among the most common cloud breaches. Restrict by security group or VPN.
- **Overlapping subnets across a VPN.** Tunnelling two sites that both use 192.168.1.0/24 fails; renumber or use NAT inside the tunnel.
- **Leaking private keys or putting WireGuard keys in repos.** Keep them out of source control; use a secrets manager ([[devops/secrets-management]]).
- **Source IP loss.** Behind SNAT/proxies, the app sees the NAT's IP; use `X-Forwarded-For`/PROXY protocol and trust only known proxies.

> **Note:** "Hiding" private hosts with NAT is not a security boundary. The security property comes from the stateful default-deny filtering that usually accompanies NAT, not from the address translation itself.

## Revision questions

<details>
<summary>How does a NAT router let many private hosts share one public IP?</summary>

It rewrites the source IP and port of outbound packets to its public IP and a unique port, and stores the mapping (5-tuple) in a translation table. Replies are matched against the table and translated back. Mappings expire after idle timeouts.

</details>

<details>
<summary>SNAT vs DNAT?</summary>

SNAT changes the source address of outbound packets (internet access for private hosts, masquerade). DNAT changes the destination of inbound packets (port forwarding, virtual IP to backend load balancing).

</details>

<details>
<summary>Why can't two peers behind NATs connect directly, and how do WebRTC apps work around it?</summary>

Each NAT drops unsolicited inbound packets. WebRTC uses ICE: gather candidates, use STUN to learn public mappings, attempt UDP hole punching so both NATs create mappings, and fall back to a TURN relay when it fails (for example symmetric NAT).

</details>

<details>
<summary>Stateful vs stateless firewall, and AWS security group vs NACL?</summary>

Stateful tracks connections and automatically allows return traffic; stateless judges each packet independently, so rules are needed both ways. Security groups are stateful, allow-only and attach to instances; NACLs are stateless, support allow and deny with ordered rules and apply per subnet.

</details>

<details>
<summary>What do AllowedIPs mean in WireGuard?</summary>

For outgoing packets it is the routing table: a destination in a peer's AllowedIPs is sent through that peer. For incoming packets it is an ACL: a decrypted packet is accepted only if its source IP is in that peer's AllowedIPs.

</details>

<details>
<summary>Why might long-lived idle connections behind a NAT gateway break, and how do you prevent it?</summary>

The NAT's mapping times out and later packets are dropped or reset. Use TCP keepalives or application heartbeats with intervals below the NAT idle timeout, and make clients reconnect gracefully.

</details>

## Related

- [[ip-addressing-subnetting]] for private ranges and CIDR
- [[tcp]] for connection state, TIME_WAIT and keepalive
- [[ipv6]] for a world without NAT
- [[proxies-load-balancers]] for L4/L7 devices that also rewrite addresses
- [[network-security-attacks]] for what firewalls defend against
- [[devops/aws-vpc-iam]] and [[devops/kubernetes-networking-storage]] for cloud NAT and security groups
- [[realtime/webrtc]] for ICE, STUN and TURN in practice
- [[tls]] for the encryption that VPN-less access relies on
