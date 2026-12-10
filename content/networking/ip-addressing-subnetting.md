---
title: "IP addressing, subnets and CIDR"
summary: "How IPv4 addresses work: binary, subnet masks, CIDR prefixes, private ranges, gateways, worked subnetting and VLSM, plus a first look at IPv6 addresses."
parent: null
order: 30
level: beginner
tags: [networking, ip, subnetting, cidr]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc791
  - https://www.rfc-editor.org/rfc/rfc4632
  - https://www.rfc-editor.org/rfc/rfc1918
  - https://www.rfc-editor.org/rfc/rfc5737
  - https://docs.python.org/3/library/ipaddress.html
---

## TL;DR

An **IPv4 address** is a 32-bit number written as four decimal bytes (`192.168.10.37`). A **prefix length** (`/24`) says how many leading bits identify the **network**; the remaining bits identify the **host**. This notation is **CIDR**. A host sends directly to addresses in its own subnet and sends everything else to its **default gateway** (a router). Subnetting is dividing address space by moving the prefix boundary; it is mostly binary arithmetic on powers of two.

## Explained simply

### The problem, before any jargon

When your laptop sends something, it has to answer one question before anything else: is the destination right here on my local network, or somewhere else? If it is local, the laptop can hand the data straight to that device. If it is elsewhere, it must give the data to a router and let the router carry it onward. Getting this decision wrong means the data goes nowhere.

To make that decision, every device needs an address that says two things at once: which network it belongs to, and which device it is on that network. IP addresses do exactly this. Subnetting is the skill of deciding where the "which network" part ends and the "which device" part begins, and of slicing a big range of addresses into smaller, sensibly sized networks.

### The picture to keep in your head

Think of a postal address. The country and town tell the postal system which sorting office the letter goes to. The street and house number tell the local postman which door.

- An **IPv4 address** is that whole postal address, packed into a 32-bit number. It is written as four numbers from 0 to 255 separated by dots, like `192.168.10.70`. Each of the four numbers is an **octet** (8 bits).
- The **network part** is the "town": the leading bits shared by every device on the same local network. The **host part** is the "house number": the remaining bits, unique to one device in that town.
- A **subnet** is one such town: a block of consecutive addresses that share the network part. Devices in the same subnet can talk directly.
- The **prefix length**, written after a slash as in `/26`, says how many leading bits are the town. Writing addresses this way is **CIDR** notation. A bigger number means a longer town name and fewer houses: `/24` is a village of 256 addresses, `/16` a city of 65,536.
- The **subnet mask** says the same thing as the prefix, in dotted form: 26 ones followed by 6 zeros is `255.255.255.192`. Ones mark the town, zeros mark the house.
- Two addresses in each subnet are reserved. The first (house bits all zero) is the **network address**, the name of the town itself. The last (house bits all one) is the **broadcast address**, meaning "every house in town".
- The **default gateway** is the post office at the end of your street: a router. Anything not for your own town goes there.

Where the analogy breaks: real towns come in any size. Subnets only come in powers of two (1, 2, 4, 8, 16, 32, 64, 128, 256 and so on), and each one must start at a multiple of its own size.

### Step by step: working out 192.168.10.70/26

1. **Count the house bits.** 32 total bits minus 26 town bits leaves 6 host bits.
2. **Size of the town.** 2^6 = 64 addresses. This number is the **block size**.
3. **Mask.** 26 ones: the first three octets are full (255.255.255) and the last octet has 2 ones then 6 zeros: `11000000` = 192. Mask = `255.255.255.192`. Shortcut: block size = 256 minus the mask octet, and 256 − 192 = 64.
4. **Find the network address.** Only the last octet matters here. Write 70 in binary and keep only the bits where the mask has ones (this is an AND):

| | Binary | Decimal |
| --- | --- | --- |
| Last octet of address | 01000110 | 70 |
| Last octet of mask | 11000000 | 192 |
| AND (keep where mask is 1) | 01000000 | 64 |

   So the network address is `192.168.10.64`. The shortcut gives the same answer: the largest multiple of 64 that is not above 70 is 64.
5. **Broadcast address.** The next town starts at 64 + 64 = 128, so this one ends at 127: `192.168.10.127`.
6. **Usable addresses.** Everything between: `.65` to `.126`, which is 64 − 2 = **62** hosts.

### Step by step: the "same town?" decision

The device `192.168.10.70/26` wants to send to two addresses.

1. **To 192.168.10.100.** 100 in binary is `01100100`; AND with `11000000` gives `01000000` = 64. Same network address as mine (64), so it is local. The laptop finds the neighbour's hardware address with **ARP** (a "who has this IP?" shout on the local network) and sends directly.
2. **To 192.168.10.130.** 130 is `10000010`; AND gives `10000000` = 128. Network 128 is not my 64, so it is in a different town. The laptop sends the data to its default gateway, leaving the destination IP unchanged, and the router takes over.

That AND-and-compare is all a host ever does to choose between "deliver it myself" and "send it to the router". A wrong mask breaks it: a host that wrongly believes it is on a `/16` will try to deliver off-subnet traffic directly, and it will fail.

### Splitting a block into smaller subnets

**Subnetting** means making the prefix longer. Each extra bit doubles the number of towns and halves their size. Take `192.168.10.0/24` (256 addresses) and split it into 4: you need 2 extra bits (2^2 = 4), so the new prefix is `/26` and each piece has 64 addresses, starting at .0, .64, .128 and .192. Our example address .70 sits in the second piece.

When the pieces need different sizes, use **VLSM** (variable-length subnet masks): give out the biggest block first, at a multiple of its own size, then the next biggest. Going the other way, four neighbouring `/24` blocks that line up correctly can be advertised as one `/22`. This is called **summarisation** and keeps router tables small.

### Ranges you will see everywhere

- **Private ranges** `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16` are reused inside every home and office. They are never routed on the public internet; a **NAT** device swaps them for a public address on the way out.
- `127.0.0.1` is **loopback**: the machine talking to itself.
- `169.254.x.x` is a self-assigned address, usually a sign that automatic setup (**DHCP**) failed.
- `0.0.0.0/0` means "every address": the default route in a routing table, or a wide-open firewall rule.

**IPv6**, the successor, uses 128-bit addresses written in hexadecimal (like `2001:db8::1`), and almost every IPv6 subnet is a `/64`. The same town-and-house idea applies.

### How you will use this

- Reading `ip addr` output such as `192.168.1.20/24` and knowing which neighbours are directly reachable.
- Writing firewall rules and cloud security groups with CIDR blocks, using the network address of the block.
- Designing cloud networks: sizing each subnet with headroom (cloud providers such as AWS reserve 5 addresses per subnet, not 2) and making sure two networks you may connect later do not overlap.
- Debugging "can reach some hosts but not others": check the mask and gateway first.
- Interview and certification questions: almost all of them reduce to finding the block size and the multiple of it below the address.

## Core idea

### What an IP address is

**IP (Internet Protocol)** gives every interface on a network a logical address so routers can deliver packets across networks. IPv4 (RFC 791, 1981) addresses are **32 bits**, giving 2^32 = about 4.3 billion addresses. They are written in **dotted decimal**: four **octets** (8 bits each), 0 to 255.

```text
192      .168      .10       .37
11000000 10101000 00001010 00100101
```

Addresses are assigned to **interfaces**, not machines: a laptop with Wi-Fi and Ethernet has two. Public addresses are handed out by **IANA** to **RIRs** (ARIN, RIPE NCC, APNIC, LACNIC, AFRINIC) and then to ISPs and organisations. IPv4 free pools are exhausted at the RIR level, which is why NAT and [[ipv6]] exist.

### Network part and host part

Every address splits into a **network portion** (shared by all devices on the same subnet) and a **host portion** (unique within it). The **subnet mask** marks the split: ones for network bits, zeros for host bits.

```text
Address    192.168.10.37   11000000.10101000.00001010.00100101
Mask       255.255.255.0   11111111.11111111.11111111.00000000
Network    192.168.10.0    (address AND mask)
```

The **network address** is address AND mask. A **subnet** is a contiguous block of addresses sharing the network portion; devices in it can reach each other without a router (at layer 2, see [[ethernet-arp-switching]]).

### CIDR notation

Originally addresses had fixed **classes** (A: /8, B: /16, C: /24), which wasted space. **CIDR (Classless Inter-Domain Routing, RFC 4632)** replaced classes in 1993: any prefix length from /0 to /32 is allowed. `192.168.10.0/24` means "the first 24 bits are the network". Class names are historical; do not use them to reason about modern networks.

Key formulas for an IPv4 prefix `/p`:

- Total addresses in the block: **2^(32 - p)**.
- Usable hosts (traditional subnets): **2^(32 - p) - 2** (minus the **network address**, the all-zeros host, and the **broadcast address**, the all-ones host).
- **Block size** in the interesting octet: 256 minus the mask value in that octet.

| Prefix | Mask | Addresses | Usable hosts |
| --- | --- | --- | --- |
| /8 | 255.0.0.0 | 16,777,216 | 16,777,214 |
| /16 | 255.255.0.0 | 65,536 | 65,534 |
| /20 | 255.255.240.0 | 4,096 | 4,094 |
| /22 | 255.255.252.0 | 1,024 | 1,022 |
| /24 | 255.255.255.0 | 256 | 254 |
| /25 | 255.255.255.128 | 128 | 126 |
| /26 | 255.255.255.192 | 64 | 62 |
| /27 | 255.255.255.224 | 32 | 30 |
| /28 | 255.255.255.240 | 16 | 14 |
| /29 | 255.255.255.248 | 8 | 6 |
| /30 | 255.255.255.252 | 4 | 2 |
| /31 | 255.255.255.254 | 2 | 2 (point-to-point links, RFC 3021) |
| /32 | 255.255.255.255 | 1 | 1 (a single host or route) |

Cloud caveat: AWS reserves **5 addresses** per subnet (network, VPC router, DNS, future use, broadcast), so a /28 has 11 usable, and the smallest allowed subnet is /28. Azure and GCP reserve some too. See [[devops/aws-vpc-iam]].

### Special and private ranges

| Range | Purpose |
| --- | --- |
| 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 | **Private** (RFC 1918): not routed on the public internet; reused in every home and company |
| 100.64.0.0/10 | **Carrier-grade NAT** shared space (RFC 6598) |
| 127.0.0.0/8 | **Loopback** (`127.0.0.1` = localhost) |
| 169.254.0.0/16 | **Link-local** (self-assigned when DHCP fails; cloud metadata at 169.254.169.254) |
| 0.0.0.0 | "This host / any address" (bind to all interfaces; also the default route `0.0.0.0/0`) |
| 255.255.255.255 | Limited broadcast |
| 224.0.0.0/4 | **Multicast** |
| 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 | Documentation only (RFC 5737); used in examples |

Private addresses cannot be used on the internet directly; **NAT** translates them ([[nat-and-firewalls]]). Overlapping private ranges are a common headache when connecting two companies' networks or VPCs.

### Hosts, gateways and the "same subnet?" decision

A host is configured with an IP, a mask, a **default gateway** and DNS servers (usually delivered by **DHCP**). To send a packet it computes:

1. Is the destination IP in my subnet (dest AND mask == my network)?
2. If yes, send it directly: ARP for its MAC, put it in a frame.
3. If no, send the frame to the default gateway's MAC, keeping the destination IP unchanged. The router takes over ([[routing-and-bgp]]).

```mermaid
flowchart TD
  A["Packet to send: dest IP"] --> B{"dest AND mask == my network?"}
  B -->|"yes"| C["ARP for dest MAC, send frame directly"]
  B -->|"no"| D["ARP for gateway MAC, send frame to gateway"]
  D --> E["Router forwards using its routing table"]
```

A wrong mask is a classic bug: if a host thinks `10.0.1.5/16` while the real subnet is `/24`, it tries ARP for off-subnet hosts directly and fails.

### Subnetting

**Subnetting** splits a block into smaller blocks by lengthening the prefix. Each extra bit doubles the number of subnets and halves their size.

Procedure to subnet `192.168.10.0/24` into 4 equal subnets:

1. 4 subnets need 2 extra bits (2^2 = 4), so the new prefix is /26.
2. Block size is 2^(32 - 26) = 64 addresses.
3. Subnets start at multiples of 64 in the last octet.

| Subnet | Range | Usable hosts | Broadcast |
| --- | --- | --- | --- |
| 192.168.10.0/26 | .0 - .63 | .1 - .62 | .63 |
| 192.168.10.64/26 | .64 - .127 | .65 - .126 | .127 |
| 192.168.10.128/26 | .128 - .191 | .129 - .190 | .191 |
| 192.168.10.192/26 | .192 - .255 | .193 - .254 | .255 |

**Quick method for any address**: find the "magic number" (block size) in the octet where the mask is not 0 or 255, then the network address is the largest multiple of the block size not exceeding the address.

### VLSM and summarisation

**VLSM (variable-length subnet masks)** lets you carve different-sized subnets from one block so you do not waste space: allocate the largest requirement first, aligned to its size, then the next. The reverse is **route aggregation (supernetting)**: adjacent blocks combine into one shorter prefix, which keeps routing tables small. `192.168.0.0/24` through `192.168.3.0/24` (four contiguous, aligned blocks) summarise to `192.168.0.0/22`. Blocks must be contiguous and aligned to the summary's size.

### IPv6 in one page

**IPv6** uses **128-bit** addresses written as eight groups of four hex digits, with `::` replacing one run of zero groups: `2001:db8:0:0:0:0:0:1` is `2001:db8::1`. The convention is a **/64** for every subnet (64-bit network, 64-bit interface ID), a /48 per site and a /32 for an ISP. There is no broadcast and (normally) no NAT; hosts self-configure. `2001:db8::/32` is reserved for documentation, `fe80::/10` is link-local and `::1` is loopback. Details in [[ipv6]].

### Delivery types and address classes

An IPv4 destination can be reached in four ways:

| Type | Destination | How it works | Example |
| --- | --- | --- | --- |
| **Unicast** | One host | Normal address, routed hop by hop | `203.0.113.7` |
| **Broadcast** | All hosts on a subnet | Host bits all ones (directed) or `255.255.255.255` (limited); routers do not forward it | DHCP discover, ARP request |
| **Multicast** | A group of subscribers | `224.0.0.0/4`; hosts join via IGMP, routers replicate along a tree | Service discovery (mDNS 224.0.0.251), IPTV |
| **Anycast** | The nearest of several hosts sharing one address | Same prefix announced from many places ([[routing-and-bgp]]) | Public DNS 1.1.1.1 |

Addresses are also described by **assignment**: **static** (set by hand, for servers and routers), **dynamic** (leased through DHCP) and **link-local** (self-assigned `169.254.0.0/16`). By **visibility** they are **public** (globally routable) or **private** (RFC 1918, needs NAT).

Before CIDR, addresses were split into fixed **classes** by the leading bits. You still meet the names in exams and old documentation:

| Class | First octet | Default mask | Hosts per network | Use |
| --- | --- | --- | --- | --- |
| A | 1 to 126 | /8 | about 16.7 million | Very large networks |
| B | 128 to 191 | /16 | 65,534 | Medium networks |
| C | 192 to 223 | /24 | 254 | Small networks |
| D | 224 to 239 | n/a | n/a | Multicast |
| E | 240 to 255 | n/a | n/a | Reserved |

Classful addressing wasted space (a company needing 300 hosts took a class B). **CIDR** removed the fixed boundaries, which is why you now subnet with arbitrary prefix lengths.

## Example

### 1. Work an address by hand

Given `10.1.2.77/20`: what are the network, broadcast, range and host count?

- Mask /20 = 255.255.240.0. The interesting octet is the third: 240, so block size = 256 - 240 = **16**.
- Third octet is 2: the largest multiple of 16 not above 2 is 0. Network = **10.1.0.0**.
- Next block starts at 10.1.16.0, so broadcast = **10.1.15.255**.
- Usable range 10.1.0.1 - 10.1.15.254, hosts = 2^12 - 2 = **4,094**.

### 2. Python's ipaddress module

```python
import ipaddress

iface = ipaddress.ip_interface("10.1.2.77/20")
net = iface.network
print(net)                    # 10.1.0.0/20
print(net.netmask)            # 255.255.240.0
print(net.broadcast_address)  # 10.1.15.255
print(net.num_addresses)      # 4096

# split a /24 into four /26 subnets
for s in ipaddress.ip_network("192.168.10.0/24").subnets(new_prefix=26):
    print(s)
# 192.168.10.0/26 ... 192.168.10.192/26

# is an address inside a network? (what a host/router does)
print(ipaddress.ip_address("192.168.10.70") in ipaddress.ip_network("192.168.10.64/26"))  # True

# summarise contiguous blocks
nets = [ipaddress.ip_network(f"192.168.{i}.0/24") for i in range(4)]
print(list(ipaddress.collapse_addresses(nets)))   # [IPv4Network('192.168.0.0/22')]
```

The same membership check in TypeScript, bit-wise:

```ts
const toInt = (ip: string) =>
  ip.split(".").reduce((acc, o) => (acc << 8) + Number(o), 0) >>> 0; // >>> 0 keeps it unsigned

function inCidr(ip: string, cidr: string): boolean {
  const [base, bits] = cidr.split("/");
  const mask = bits === "0" ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (toInt(ip) & mask) >>> 0 === (toInt(base) & mask) >>> 0;
}

console.log(inCidr("192.168.10.70", "192.168.10.64/26")); // true
console.log(inCidr("192.168.10.200", "192.168.10.64/26")); // false
```

### 3. VLSM design

Allocate from `172.16.0.0/22` (1,024 addresses): subnets needing 500, 200, 50 and 2 hosts (a router link).

| Need | Smallest block | Subnet |
| --- | --- | --- |
| 500 hosts | /23 (510 usable) | 172.16.0.0/23 (0.0 - 1.255) |
| 200 hosts | /24 (254 usable) | 172.16.2.0/24 |
| 50 hosts | /26 (62 usable) | 172.16.3.0/26 |
| 2 hosts | /30 (2 usable) | 172.16.3.64/30 |

Everything fits in the /22 with 172.16.3.68 - 172.16.3.255 left over. Allocating largest first keeps each block aligned.

### 4. Inspecting your own host

```bash
ip -4 addr show eth0     # inet 192.168.1.20/24 brd 192.168.1.255 scope global eth0
ip route                 # default via 192.168.1.1 dev eth0 ; 192.168.1.0/24 dev eth0 scope link
```

The routing table shows the two rules from the decision diagram: the connected subnet (send directly) and the default route via the gateway.

## Pitfalls

- **Forgetting the minus 2** (network and broadcast) when sizing subnets, and forgetting cloud providers reserve more. Size with headroom.
- **Mistaking an address for its network.** `10.1.2.77/20` is a host inside `10.1.0.0/20`; the CIDR block you write in a firewall rule or route must use the network address (many tools reject or silently normalise a non-aligned block).
- **Wildcard `0.0.0.0/0`** means "everything" in a route or security rule, which is dangerously open in a firewall rule and is the default route in a routing table. Check the context.
- **Overlapping private ranges.** Two VPCs or an office and a VPN both on 10.0.0.0/16 cannot be peered or routed. Plan address space across the organisation early; avoid 192.168.0.0/24 and 192.168.1.0/24 at work because home routers use them.
- **Non-contiguous masks and unaligned blocks.** Subnets start at multiples of their size; `192.168.10.32/26` is invalid because 32 is not a multiple of 64.
- **Using /31 or /32 without knowing the platform** supports them; some old gear and cloud services do not.
- **Mixing up private and "internal".** RFC 1918 space is just non-routable on the public internet; it says nothing about security. A private address is not authentication.

> **Note:** For IPv4 interview problems, memorise the powers of two up to 2^12 and the mask table for /24 to /30. Almost every question reduces to "find the multiple of the block size".

## Revision questions

<details>
<summary>How many usable hosts are in a /27, and what is the mask?</summary>

32 addresses (2^5), 30 usable after removing the network and broadcast addresses. Mask 255.255.255.224.

</details>

<details>
<summary>Given 172.16.37.200/21, what are the network and broadcast addresses?</summary>

/21 mask is 255.255.248.0, block size 8 in the third octet. 37 falls in the block starting at 32 (multiples of 8: 32, 40). Network 172.16.32.0, broadcast 172.16.39.255.

</details>

<details>
<summary>How does a host decide whether to send a packet directly or to its gateway?</summary>

It ANDs the destination with its own subnet mask and compares to its own network address. If equal, the destination is on-link and it ARPs for it; otherwise it sends the frame to the default gateway's MAC, leaving the destination IP unchanged.

</details>

<details>
<summary>What is CIDR and why was it introduced?</summary>

Classless Inter-Domain Routing: variable-length prefixes instead of fixed classes A/B/C. It reduced address waste (a company needing 2,000 addresses no longer needed a /16) and allowed route aggregation, which slowed routing table growth.

</details>

<details>
<summary>What are the RFC 1918 private ranges, and how do private hosts reach the internet?</summary>

10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16. They are not routable on the internet; a NAT device rewrites the source address to a public one for outbound traffic and maps replies back.

</details>

<details>
<summary>Can you summarise 10.0.0.0/24, 10.0.1.0/24 and 10.0.2.0/24 into one route?</summary>

Not exactly. Three /24s need a /22 (four blocks), which would also cover 10.0.3.0/24. Summarise only if announcing the extra block is acceptable; otherwise advertise a /23 plus a /24.

</details>

## Related

- [[network-models]] for where IP sits in the stack
- [[ethernet-arp-switching]] for how IP maps to MAC on a subnet
- [[routing-and-bgp]] for how routers use prefixes
- [[nat-and-firewalls]] for private-to-public translation
- [[ipv6]] for the 128-bit successor
- [[devops/networking-basics]] and [[devops/aws-vpc-iam]] for cloud subnet design
- [[sockets-and-ports]] for the port half of an endpoint
