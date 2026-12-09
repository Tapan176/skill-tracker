---
title: "IPv6"
summary: "The 128-bit successor to IPv4: address notation and types, /64 subnets, SLAAC and NDP, why NAT is not needed, dual stack, transition mechanisms, Happy Eyeballs and common operational gotchas."
parent: ip-addressing-subnetting
order: 40
level: intermediate
tags: [networking, ipv6, ndp, slaac]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc8200
  - https://www.rfc-editor.org/rfc/rfc4291
  - https://www.rfc-editor.org/rfc/rfc4861
  - https://www.rfc-editor.org/rfc/rfc4862
  - https://www.rfc-editor.org/rfc/rfc8305
  - https://www.google.com/intl/en/ipv6/statistics.html
---

## TL;DR

**IPv6** uses 128-bit addresses (about 3.4 x 10^38), so every device can have a globally unique address and NAT becomes unnecessary. Subnets are almost always **/64**. Hosts configure themselves with **SLAAC** using **NDP** (which replaces ARP and broadcast), and every interface usually has several addresses (link-local, global, temporary). IPv4 and IPv6 coexist through **dual stack**, and clients use **Happy Eyeballs** to pick whichever connects first. Firewalls still matter, because end-to-end reachability means hosts are no longer hidden by NAT.

## Core idea

### Why IPv6

IPv4's 32-bit space ran out: IANA allocated its last free blocks in 2011 and the regional registries followed. Workarounds (NAT, CGNAT, address trading) add cost and break end-to-end connectivity ([[nat-and-firewalls]]). IPv6 (RFC 8200) fixes the address shortage and simplifies the header. Global adoption as measured by Google's statistics has been growing steadily and was in the region of 40-50% of users in recent years, but varies widely by country and network; you must support both for the foreseeable future.

### Address format

128 bits written as **eight groups of four hexadecimal digits**, separated by colons:

```text
2001:0db8:0000:0000:0000:ff00:0042:8329
```

Shortening rules:

1. Drop leading zeros in each group: `2001:db8:0:0:0:ff00:42:8329`.
2. Replace **one** run of consecutive all-zero groups with `::`: `2001:db8::ff00:42:8329`. Use `::` only once, otherwise it is ambiguous.

A prefix uses CIDR notation: `2001:db8:1234::/48`. In URLs an IPv6 literal goes in brackets: `http://[2001:db8::1]:8080/`. Notable ranges:

| Prefix | Meaning |
| --- | --- |
| `::1/128` | Loopback |
| `::/128` | Unspecified (like 0.0.0.0) |
| `fe80::/10` | **Link-local** (valid on one link only, automatically assigned) |
| `fc00::/7` (mostly `fd00::/8`) | **Unique local addresses (ULA)**, private-like |
| `2000::/3` | **Global unicast** (public) |
| `ff00::/8` | **Multicast** (replaces broadcast) |
| `2001:db8::/32` | Documentation |
| `::ffff:0:0/96` | IPv4-mapped addresses (API representation, not on the wire) |

### Address types and subnet layout

- **Unicast**: one interface. **Multicast**: a group of interfaces. **Anycast**: the same address on several nodes, nearest one answers ([[routing-and-bgp]]). **There is no broadcast**; multicast groups such as `ff02::1` (all nodes) and solicited-node multicast replace it.
- Typical allocation: an ISP gets a /32, gives a customer site a **/48** (65,536 /64 subnets) or /56 (home), and each LAN gets a **/64**.

```text
|        48 bits        | 16 bits |        64 bits         |
|  global routing prefix| subnet  |  interface identifier  |
```

The /64 boundary is a convention baked into SLAAC and many implementations; do not subnet a LAN smaller than /64 except for point-to-point links (/127) or special cases. You will not run out: one /64 holds 2^64 hosts. Subnetting is by hex digits (nibble boundaries /48, /52, /56, /60, /64) and there are no "usable minus 2" calculations.

### IPv6 header

The base header is a fixed **40 bytes** (IPv4: 20 to 60). Fields: version, traffic class, flow label, payload length, **next header** (like the IPv4 protocol field, also chains **extension headers**), **hop limit** (TTL), source, destination. There is **no header checksum** (L2 and L4 already check) and **no fragmentation by routers**: only the source host may fragment, using a Fragment extension header. This makes **Path MTU Discovery** essential: the minimum MTU is **1280 bytes**, and ICMPv6 "Packet Too Big" messages must not be filtered. Practically this means blocking ICMPv6 wholesale breaks IPv6.

### NDP and autoconfiguration

The **Neighbor Discovery Protocol (NDP, RFC 4861)** runs on ICMPv6 and replaces ARP, router discovery and parts of DHCP:

- **Neighbor Solicitation / Advertisement (NS/NA)**: resolve an IPv6 address to a MAC (ARP's job), using solicited-node multicast instead of broadcast, and check for **duplicate addresses (DAD)**.
- **Router Solicitation / Advertisement (RS/RA)**: hosts discover routers and learn the prefix, hop limit, MTU and whether to use DHCPv6.

**SLAAC (Stateless Address Autoconfiguration, RFC 4862)**:

1. The interface creates a **link-local** address `fe80::.../64`, checks it with DAD.
2. It sends an RS (or waits for periodic RAs). The router replies with an RA containing the prefix (say `2001:db8:1:1::/64`) and sets flags.
3. The host forms a global address from the prefix plus an interface ID, checks it with DAD, and uses the router as default gateway (its link-local address).

The interface ID can be derived from the MAC (**EUI-64**; exposes the hardware address and enables tracking), random and stable per network (RFC 7217, common default), or **temporary** (RFC 8981, rotated for outbound privacy). Hence a host usually has several global addresses. **DHCPv6** exists for stateful addressing, or just to supply DNS and other options (**stateless DHCPv6**). Android historically supports SLAAC but not DHCPv6 addresses, so plan for SLAAC.

```mermaid
sequenceDiagram
  participant H as Host
  participant R as Router
  H->>H: create fe80:: link-local address, run DAD
  H->>R: Router Solicitation to ff02::2
  R-->>H: Router Advertisement with prefix 2001:db8:1:1::/64
  H->>H: build global address, run DAD
  H->>R: traffic to default gateway fe80::1
```

### No NAT, but firewalls

IPv6 restores **end-to-end addressing**: a laptop's global address is reachable from the internet unless something blocks it. Home routers ship a default-deny inbound stateful firewall; cloud platforms use security groups. **Never rely on obscurity**: scanning a /64 is impractical, but addresses leak through logs, DNS and temporary addresses still reach the outside. Translation still exists in transitional forms: **NAT64/DNS64** let IPv6-only clients reach IPv4-only servers (used by mobile carriers and Apple's App Store requirement that apps work on IPv6-only networks), and **NPTv6** translates prefixes statelessly for multihoming.

### Coexistence: dual stack and transition

| Mechanism | Idea | Status |
| --- | --- | --- |
| **Dual stack** | Hosts and networks run IPv4 and IPv6 side by side | Default approach |
| **Tunnelling** (6in4, 6rd, Teredo) | Carry IPv6 inside IPv4 | Mostly legacy (Teredo is deprecated) |
| **NAT64 + DNS64** | IPv6-only host talks to IPv4 server through a translator | Common in mobile |
| **464XLAT** | Client-side IPv4 translation over IPv6-only network | Mobile networks |
| **IPv6-only** | No IPv4 at all | Growing in data centres and Kubernetes clusters |

Dual stack means two sets of everything: routes, firewall rules, monitoring, security groups, DNS records. DNS publishes **AAAA** records (the IPv6 counterpart of A). If a service has an AAAA record but its IPv6 path is broken, users get slow or failed connections, which is why clients use **Happy Eyeballs v2 (RFC 8305)**: resolve A and AAAA in parallel, start the IPv6 connection first (preferred), and if it has not completed within about 250 ms (the RFC 8305 recommended connection attempt delay), start IPv4 in parallel and use the winner.

```mermaid
flowchart TD
  A["Resolve AAAA and A in parallel"] --> B["Try IPv6 first"]
  B --> C{"Connected within ~250 ms?"}
  C -->|"yes"| D["Use IPv6"]
  C -->|"no"| E["Start IPv4 attempt too"]
  E --> F["Use whichever finishes first"]
```

### Application consequences

- Store IP addresses as **strings or 16-byte values**, not 32-bit integers; databases need `inet`/`cidr` (PostgreSQL) or `VARBINARY(16)`. Rate limiters and allow-lists must treat an IPv6 **/64** as one customer (a user can rotate within a /64 easily).
- Listen on `::` (dual-stack socket accepts IPv4 via mapped addresses depending on `IPV6_V6ONLY`) rather than `0.0.0.0` only. See [[sockets-and-ports]].
- Log parsers, regexes for IPs and "X-Forwarded-For" handling must handle colons and brackets.
- Kubernetes supports dual-stack clusters (stable since v1.23) and IPv6-only clusters; AWS VPCs support IPv6 CIDR blocks (a /56 from Amazon) and egress-only internet gateways.

### IPv6 address types in detail

| Type | Prefix | Scope | Notes |
| --- | --- | --- | --- |
| **Global unicast (GUA)** | `2000::/3` (today mostly `2001::/16`, `2a00::/12`...) | Internet | Publicly routable, the normal address |
| **Unique local (ULA)** | `fc00::/7` (in practice `fd00::/8`) | Private network | Like RFC 1918 but with a random 40-bit prefix to avoid overlap; not routed on the internet |
| **Link-local** | `fe80::/10` | One link | Auto-created on every interface; used by NDP and as next hop |
| **Loopback** | `::1/128` | Host | Like 127.0.0.1 |
| **Unspecified** | `::/128` | Host | "No address yet", used as source during DAD |
| **Multicast** | `ff00::/8` | Flag and scope bits | `ff02::1` all nodes, `ff02::2` all routers (link scope), `ff05::` site scope, `ff0e::` global scope |
| **Solicited-node multicast** | `ff02::1:ff00:0/104` plus last 24 bits | Link | Replaces ARP broadcast |
| **Anycast** | Taken from unicast space | Any | Same address on several nodes (subnet-router anycast, DNS) |
| **IPv4-mapped** | `::ffff:0:0/96` | Host | Dual-stack sockets showing IPv4 peers as `::ffff:203.0.113.7` |
| **Documentation** | `2001:db8::/32` | None | Examples only |

Interfaces typically hold several addresses at once: a link-local, one or more stable global addresses, and rotating **temporary** addresses for outbound privacy. Address **lifetimes** (preferred and valid) let a renumbering fade old prefixes out gracefully.

## Explained simply

IPv4 is a phone system that ran out of numbers, so households share one number and use extensions (NAT). IPv6 is a phone system with so many digits that every device gets its own full number, and your router simply tells every device the "area code" for your house (the prefix) - the device picks the rest of the number itself (SLAAC) and checks nobody else has it (DAD). Because everybody has a real number, anyone could dial you, so you keep a doorman (firewall) who only admits calls you started.

Running both systems at once is dual stack: you carry two phones. Happy Eyeballs is the habit of dialling the new phone first and, if it does not connect within a quarter of a second, dialling the old one too, and then using whichever answers.

## Example

### 1. Inspecting IPv6 on Linux

```bash
ip -6 addr show eth0
# inet6 2001:db8:1:1:4c2a:9fff:fe03:1b2c/64 scope global dynamic mngtmpaddr     <- stable SLAAC address
# inet6 2001:db8:1:1:81a5:77d2:aa10:4e5f/64 scope global temporary dynamic      <- privacy address (used for outgoing)
# inet6 fe80::4c2a:9fff:fe03:1b2c/64 scope link                                 <- link-local

ip -6 route
# default via fe80::1 dev eth0 proto ra metric 1024      <- router learned via Router Advertisement

ip -6 neigh              # NDP cache (ARP replacement)
ping -6 -c 2 ipv6.google.com
```

### 2. Address handling in Python

```python
import ipaddress

a = ipaddress.ip_address("2001:0db8:0000:0000:0000:ff00:0042:8329")
print(a.compressed)   # 2001:db8::ff00:42:8329
print(a.exploded)     # 2001:0db8:0000:0000:0000:ff00:0042:8329

net = ipaddress.ip_network("2001:db8:1234::/48")
print(net.num_addresses == 2**80)                       # True: a /48 has 2^80 addresses
print(len(list(net.subnets(new_prefix=52))))            # 16 subnets of /52 (not a /64 explosion)

# a rate limiter should bucket by /64, not by full address
def bucket(ip: str) -> str:
    addr = ipaddress.ip_address(ip)
    return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if addr.version == 6 else ip

print(bucket("2001:db8:1:1:aaaa:bbbb:cccc:dddd"))       # 2001:db8:1:1::/64
```

### 3. Testing both stacks of a service

```bash
dig +short AAAA example.com          # does it publish IPv6?
curl -6 -sI https://example.com | head -1   # force IPv6
curl -4 -sI https://example.com | head -1   # force IPv4
curl -sv --connect-timeout 5 https://example.com -o /dev/null 2>&1 | grep -i "trying"
# * Trying 2606:2800:...:443...         <- curl implements Happy Eyeballs too
```

### 4. Subnet plan from a /48

```text
2001:db8:1234::/48 (site)
  2001:db8:1234:0001::/64   servers
  2001:db8:1234:0002::/64   office wifi
  2001:db8:1234:0010::/64   IoT
  2001:db8:1234:ffff::/127  router-to-router link
```

Only the 4th hextet changes per subnet, so plans are readable and nibble-aligned.

## Pitfalls

- **Blocking ICMPv6.** NDP, PMTU discovery ("Packet Too Big") and RAs depend on it. Allow the required types (RFC 4890) and filter only what you must.
- **Assuming no NAT means secure.** Without a stateful inbound default deny, every host is exposed. Apply the same policy discipline as IPv4.
- **IPv6 half-enabled.** An AAAA record pointing at a service whose IPv6 firewall, load balancer or health check is not configured creates intermittent slow connects. Test with `curl -6` and monitor both families.
- **Per-IP assumptions in code.** Rate limits, abuse blocks, geo databases and allow-lists keyed on a full IPv6 address are trivially bypassed by rotating within a /64 or give wrong granularity; aggregate at /64 (or /56, /48 for abusers).
- **Storing addresses in a 32-bit column or varchar(15).** IPv6 text can be up to 45 characters (with IPv4-mapped suffix) and zone IDs like `fe80::1%eth0` appear in link-local contexts.
- **Subnetting smaller than /64.** SLAAC and neighbour discovery assume /64 on LANs; it breaks autoconfiguration.
- **Forgetting dual-stack DNS and certificates.** Clients prefer IPv6 whenever there is an AAAA record; the same cert covers both, but logs, WAF rules and metrics need both.
- **EUI-64 privacy leak.** Using MAC-derived addresses lets third parties track a device across networks; prefer stable-opaque or temporary addresses.

> **Note:** Do not shorten a documentation or test address into something ambiguous. `::` can appear only once, and `2001:db8::` is reserved for documentation (RFC 3849), so never use it in production configs.

## Revision questions

<details>
<summary>How is an IPv6 address written, and how do you shorten 2001:0db8:0000:0000:0000:0000:0000:0001?</summary>

Eight 16-bit hex groups. Drop leading zeros and replace one longest run of zero groups with `::`: `2001:db8::1`. `::` may be used only once.

</details>

<details>
<summary>How does a host get an IPv6 address without DHCP?</summary>

SLAAC: it builds a link-local address and checks it with DAD, receives a Router Advertisement with the /64 prefix, forms a global address from the prefix plus an interface identifier (random or stable-opaque, plus temporary privacy addresses), checks DAD again and uses the router's link-local address as default gateway.

</details>

<details>
<summary>What replaces ARP and broadcast in IPv6?</summary>

NDP over ICMPv6: Neighbor Solicitation/Advertisement sent to solicited-node multicast addresses. Broadcast does not exist; multicast groups like ff02::1 (all nodes) and ff02::2 (all routers) are used.

</details>

<details>
<summary>Do we still need firewalls with IPv6 if there is no NAT?</summary>

Yes. NAT was never the security control; stateful filtering was. Global addresses are reachable end to end, so you need default-deny inbound with explicit allows, plus allowing essential ICMPv6.

</details>

<details>
<summary>What is Happy Eyeballs and why was it needed?</summary>

A client algorithm (RFC 8305) that queries A and AAAA in parallel, tries IPv6 first, and starts an IPv4 attempt after a short delay (about 250 ms) if IPv6 has not connected, using the first success. It prevents broken IPv6 paths from adding multi-second delays for dual-stack users.

</details>

<details>
<summary>Why can't routers fragment IPv6 packets and what does that imply?</summary>

To simplify forwarding, only the source fragments. Senders must use Path MTU Discovery (ICMPv6 Packet Too Big, minimum MTU 1280), so filtering ICMPv6 breaks large transfers over tunnels or links with smaller MTUs.

</details>

## Related

- [[ip-addressing-subnetting]] for IPv4 addressing and CIDR
- [[ethernet-arp-switching]] for ARP, which NDP replaces
- [[nat-and-firewalls]] for NAT, NAT64 and firewalls
- [[dns-deep-dive]] for AAAA records and DNS64
- [[sockets-and-ports]] for dual-stack sockets
- [[what-happens-url]] for Happy Eyeballs in a page load
- [[devops/aws-vpc-iam]] for IPv6 in cloud VPCs
