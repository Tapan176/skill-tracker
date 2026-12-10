---
title: "Routing and BGP"
summary: "How routers forward packets: routing tables, longest prefix match, static vs dynamic routing, OSPF basics, BGP and autonomous systems, path selection, anycast and famous BGP incidents."
parent: ip-addressing-subnetting
order: 20
level: intermediate
tags: [networking, routing, bgp, ospf, anycast]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc4271
  - https://www.rfc-editor.org/rfc/rfc2328
  - https://www.rfc-editor.org/rfc/rfc4786
  - https://www.rfc-editor.org/rfc/rfc6811
  - https://blog.cloudflare.com/october-2021-facebook-outage/
  - https://www.cloudflare.com/learning/security/glossary/what-is-bgp/
---

## TL;DR

A **router** forwards each packet by looking up its destination IP in a **routing table** and choosing the entry with the **longest matching prefix**. Entries come from direct connections, static configuration or **dynamic routing protocols**. Inside one organisation, **IGPs** such as OSPF compute shortest paths; between organisations, **BGP** exchanges reachability between **autonomous systems** and chooses paths by policy, not speed. BGP is also the system whose mistakes take large parts of the internet offline.

## Explained simply

### The problem, before any jargon

When your laptop sends a packet to a server on the other side of the world, no single machine knows the whole route. The packet hops from box to box, and each box has to answer one question in a few nanoseconds: "which of my cables do I push this out of?" Those boxes are **routers**. Two problems need solving. First, each router needs a fast, unambiguous rule for picking a direction. Second, the routers need some way to *learn* which directions exist, and to notice when a cable breaks, without a human editing every box by hand. On the scale of the whole internet there is a third problem: tens of thousands of separate companies own the networks, and they will only carry each other's traffic on terms they agree to.

### The picture to keep in your head

Think of road signs at a junction.

- Every junction has a board of signs. That board is the router's **routing table**: a list of entries, each saying "for addresses in this range, go to this neighbour". The range is a **prefix**, written like `10.2.0.0/16`: the `/16` means "the first 16 bits must match", so a bigger number means a narrower, more specific range.
- The neighbour you hand the packet to is the **next hop**.
- A sign that says "everything else: take the motorway" is the **default route**, `0.0.0.0/0`, which matches every address.
- When several signs fit, you follow the most specific one: "Berlin Mitte" beats "Berlin", which beats "Germany", which beats "everywhere". That rule is **longest prefix match**.

Now, who paints the signs?

- Inside one country, all the junctions share a full map of the local roads, and each one works out the quickest route itself. That is an **IGP** (interior gateway protocol) such as **OSPF**, which floods a description of every link to every router and then runs a shortest-path calculation.
- Between countries, nobody shares their road map. Each country only tells its neighbours "I can reach these cities, and the route goes through these countries". A country is an **autonomous system (AS)**, a network run under one routing policy and identified by a number (an **ASN**). The protocol for this border talk is **BGP**, and the list of countries a route has crossed is its **AS_PATH**.

Where the analogy breaks: real countries choose borders by geography. BGP routes are chosen by business deals first, so the "best" route is often not the shortest or fastest one.

### Step by step: three packets through one router

Take a router with this table:

```text
Destination    Next hop     Interface
10.2.0.0/16    192.168.1.2  eth1
10.2.5.0/24    192.168.1.3  eth2
0.0.0.0/0      203.0.113.1  eth0       <- default route
```

1. **A packet to `10.2.5.9` arrives.** Check every entry. `10.2.0.0/16` contains it (first 16 bits are `10.2`). `10.2.5.0/24` contains it (first 24 bits are `10.2.5`). The default contains everything. Three matches; the longest prefix is `/24`, so the packet goes to 192.168.1.3 on eth2.
2. **A packet to `10.2.9.9` arrives.** The `/24` needs `10.2.5`, which does not match. The `/16` and the default match. `/16` is longer, so it goes to 192.168.1.2.
3. **A packet to `8.8.8.8` arrives.** Only the default matches, so it goes out to the upstream provider at 203.0.113.1.
4. **Before sending, every time:** the router lowers the packet's **TTL** (a hop counter) by 1. If it hits 0, the packet is dropped and the sender gets a "time exceeded" message. This stops packets looping forever, and it is exactly how `traceroute` discovers each hop.

| Destination | Matching prefixes | Winner | Next hop |
| --- | --- | --- | --- |
| 10.2.5.9 | /16, /24, /0 | /24 | 192.168.1.3 |
| 10.2.9.9 | /16, /0 | /16 | 192.168.1.2 |
| 8.8.8.8 | /0 | /0 | 203.0.113.1 |

Notice that "cost" or "speed" never came into it. A more specific prefix always wins.

### Where the entries come from

A router's table is filled from three places. **Connected** routes appear automatically for the subnets its own interfaces sit on. **Static** routes are typed in by an administrator, which is fine for a small office with one way out but cannot react to a broken link. **Dynamic** routes are learned from other routers by a protocol, which is how large networks fail over automatically. If two sources offer the same prefix, the router trusts the one with the lowest **administrative distance**, a built-in trust ranking.

### How BGP decides between countries

BGP neighbours (**peers**) talk over a TCP connection on port 179. One AS announces "I can reach `203.0.113.0/24`". Its neighbour passes that on with its own number added to the AS_PATH, and so on outward. If a router ever sees its own ASN already in the path, it rejects the route, which prevents loops.

When several routes to the same prefix arrive, BGP first applies policy and only then looks at path length. Money drives the policy: a **customer** pays a **provider** for transit, and two **peers** swap traffic for free. So a network prefers routes learned from customers (they pay), then peers, then providers. It records that preference as **LOCAL_PREF**, which is checked before AS_PATH length.

### Why BGP mistakes take sites offline

Out of the box, BGP believes what peers tell it. If an AS wrongly announces a prefix it does not own, or a *more specific* slice of it, longest prefix match pulls traffic toward the wrong place. That is a **hijack** (or a **route leak** when accidental). The opposite failure is withdrawal: in October 2021 Facebook withdrew the routes to its own DNS servers, so nobody could look up its names. The main defence is **RPKI**: signed records stating which AS may announce which prefix, so routers can drop announcements that do not match.

### When you will meet this

- Running `ip route` on Linux or reading a cloud VPC route table: same longest-prefix rule.
- Reading `traceroute` or `mtr` output: each line is one router decrementing TTL.
- Wondering why traffic takes a slow detour: BGP policy, not distance.
- Using 1.1.1.1 or a CDN: that is **anycast**, the same prefix announced from many sites so BGP delivers you to a nearby one.
- Reading an outage report that says "routes were withdrawn" or "a prefix was hijacked".

## Core idea

### The routing table and forwarding

Each router has a **routing table** (the **RIB**, routing information base; the fast hardware copy is the **FIB**, forwarding information base). Each entry has:

- a **destination prefix** (`10.2.0.0/16`),
- a **next hop** (the neighbour router's IP) or an exit interface,
- a **metric** (cost) and a source (connected, static, OSPF, BGP).

Forwarding algorithm for every packet:

1. Find all entries whose prefix contains the destination IP.
2. Choose the one with the **longest prefix match** (most specific, largest `/n`).
3. Decrement **TTL** (hop limit); if it reaches 0, drop and send an ICMP "time exceeded" (this is how `traceroute` works).
4. Rewrite the Ethernet header (new source MAC = router's interface, destination MAC = next hop's, found via ARP) and send.

```text
Destination    Next hop     Interface
10.2.0.0/16    192.168.1.2  eth1
10.2.5.0/24    192.168.1.3  eth2
0.0.0.0/0      203.0.113.1  eth0       <- default route
```

A packet to `10.2.5.9` matches all three but `/24` is the longest, so it goes to 192.168.1.3. A packet to `10.2.9.9` matches the `/16` and the default; the `/16` wins. A packet to `8.8.8.8` only matches the default route `0.0.0.0/0`. The **default route** is the catch-all "send to my upstream".

Longest prefix match is why more specific routes can override aggregates and why BGP prefix hijacks announce a **more specific** prefix. Lookup is implemented with a **trie** (radix tree) or in hardware with **TCAM**.

```mermaid
flowchart LR
  H["Host 10.1.1.5"] --> R1["Router A"]
  R1 -->|"10.2.0.0/16"| R2["Router B"]
  R1 -->|"0.0.0.0/0"| ISP["ISP"]
  R2 --> S["Server 10.2.5.9"]
```

### Where routes come from

| Source | How | Typical use |
| --- | --- | --- |
| **Connected** | Interface IP and mask | Automatic for attached subnets |
| **Static** | Administrator writes it | Small networks, default route, stub sites |
| **Dynamic** | Routers exchange information with a protocol | Anything larger, automatic failover |

When several sources offer the same prefix, the router prefers the lowest **administrative distance** (a trust ranking: connected 0, static 1, eBGP 20, OSPF 110, iBGP 200 on Cisco-style defaults; values vary by vendor).

### Dynamic routing protocols

- **IGP (Interior Gateway Protocol)**: inside one **autonomous system**. **OSPF** and **IS-IS** are **link-state** protocols; **RIP** is an old **distance-vector** protocol; **EIGRP** is Cisco's hybrid.
- **EGP (Exterior Gateway Protocol)**: between autonomous systems. The only one in use is **BGP**.

**Distance-vector** routers tell neighbours "I can reach X at cost N" and learn by hearsay (slow convergence, count-to-infinity risk). **Link-state** routers flood a description of their links to everyone, each builds the full topology map and runs **Dijkstra's shortest-path** algorithm locally ([[dsa/shortest-paths]]).

### OSPF in a nutshell

**OSPF (Open Shortest Path First, RFC 2328 for v2 on IPv4, OSPFv3 for IPv6)**:

1. Routers find neighbours with Hello packets and form **adjacencies**.
2. They exchange **LSAs (link-state advertisements)** describing links and costs (cost is usually derived from bandwidth).
3. Everyone ends up with the same **LSDB (link-state database)** and runs SPF to compute the lowest-cost path to every prefix.
4. When a link fails, a new LSA floods and routes reconverge in milliseconds to seconds.

Large networks are split into **areas** (backbone area 0) to limit flooding. Data centres commonly use **BGP** even internally (RFC 7938) because it scales and gives policy control.

### Autonomous systems and BGP

An **autonomous system (AS)** is a network under one administrative routing policy, identified by an **ASN** (for example AS15169 Google, AS13335 Cloudflare, AS16509 Amazon). The internet is a mesh of roughly 100,000 ASes. **BGP (Border Gateway Protocol, v4, RFC 4271)** is the protocol they use to tell each other which prefixes they can reach.

Basics:

- BGP runs over **TCP port 179** between configured **peers** (neighbors). It is a **path-vector** protocol: each announcement carries the **AS_PATH**, the list of ASes the route has crossed.
- **eBGP** is BGP between different ASes; **iBGP** is between routers inside the same AS.
- A router announces `prefix + attributes` (**UPDATE** messages) and withdraws prefixes it can no longer reach.
- Loop prevention: if a router sees its own ASN in the AS_PATH it rejects the route.
- Business relationships shape policy: **customer** pays **provider** for transit; **peers** exchange each other's customer routes for free; providers prefer routes learned from customers (revenue) over peers over providers. Policy, not shortest path, drives decisions. The IXPs (internet exchange points) host many peering sessions in one place.

```mermaid
flowchart LR
  A["AS 64500 - You: 203.0.113.0/24"] -->|"announce"| T["AS 64510 - Transit provider"]
  T -->|"AS_PATH 64510 64500"| P["AS 64520 - Another ISP"]
  P -->|"AS_PATH 64520 64510 64500"| U["AS 64530 - End users"]
```

**Path selection** (simplified order of the best-path algorithm): highest **LOCAL_PREF** (set by your policy inside your AS), shortest **AS_PATH**, lowest origin type, lowest **MED** (hint from a neighbouring AS), eBGP over iBGP, lowest IGP cost to the next hop, then tie-breakers. The first steps express business policy; path length is only second.

### Security of BGP

BGP originally trusts whatever peers say. Consequences:

- **Prefix hijack**: an AS announces someone else's prefix (or a more specific one) and attracts their traffic, accidentally (**route leak**) or maliciously. Well-known examples: Pakistan Telecom and YouTube (2008), traffic rerouting incidents involving large providers, and cryptocurrency-related hijacks of DNS prefixes.
- **Outages by withdrawal**: in October 2021 Facebook's backbone configuration change withdrew the routes to its DNS servers; the world could no longer resolve its names, and internal tools died too.

Defences: **RPKI** with **ROAs** (route origin authorisations: a signed statement of which AS may originate which prefix, RFC 6811 origin validation), **max-length** limits in ROAs, prefix filters from customers (IRR data), **MANRS** best practices, and **ASPA/BGPsec** (newer work). Adoption of RPKI origin validation has grown substantially but is not universal.

### Anycast

**Anycast** announces the **same prefix from many locations**; BGP delivers each user's packets to the topologically nearest announcer (by BGP's idea of nearest). Used by DNS root servers, public resolvers (1.1.1.1, 8.8.8.8) and CDNs. Benefits: low latency, automatic failover (withdraw the route when a site fails) and **DDoS absorption** (attack traffic spreads over sites). Limitation: routes can shift mid-connection, so long-lived TCP connections can break; this suits UDP (DNS) and stateless HTTP best, and CDNs use extra mechanisms to cope. Compare to **unicast** (one destination), **multicast** and **broadcast**.

### Putting it together on the way out

A packet from your laptop reaches your ISP's router (default route), then goes through the ISP's IGP to its border router, across eBGP-learned paths between ASes (each AS forwards to the next hop of its best BGP route), into the destination AS, through its IGP to the server's subnet, and finally ARP finds the server's MAC. `traceroute` shows these hops.

### Routing types and protocol families compared

Routing can be classified by **who builds the table**, by **how routers learn**, and by **scope**:

| Kind | Examples | Notes |
| --- | --- | --- |
| **Static** | Admin-entered routes, `0.0.0.0/0` default route | Predictable, no protocol overhead, no automatic failover |
| **Default** | "Anything unknown goes to the ISP" | Typical for edge and stub networks |
| **Dynamic** | RIP, OSPF, IS-IS, EIGRP, BGP | Adapts to failures, costs CPU and configuration |
| **Policy-based** | Route by source or application rather than destination | Multi-ISP selection, traffic steering |
| **Multicast and anycast** | PIM, BGP anycast | Replicate or pick nearest |

| Family | Example | What a router knows | Metric | Convergence | Scale |
| --- | --- | --- | --- | --- | --- |
| **Distance vector** | RIP (hop count, max 15) | Only neighbours' summaries | Hops | Slow, count-to-infinity risk | Small |
| **Link state** | OSPF, IS-IS | Full topology map | Cost (bandwidth) | Fast | One AS, with areas |
| **Advanced distance vector** | EIGRP | Neighbours' tables plus loop-free guarantees (DUAL) | Composite bandwidth and delay | Fast | Enterprise (Cisco) |
| **Path vector** | BGP | Full AS path per prefix | Policy then AS path length | Slow (minutes), by design | The internet |

BGP sessions also come in kinds. **eBGP** crosses AS boundaries; **iBGP** distributes external routes inside an AS and needs a full mesh, **route reflectors** or confederations because iBGP does not re-advertise iBGP routes. Message types are **OPEN**, **UPDATE**, **KEEPALIVE** and **NOTIFICATION**. Common attributes: **AS_PATH** (loop prevention, length), **NEXT_HOP**, **LOCAL_PREF** (prefer exit inside your AS), **MED** (hint to a neighbour about which entry to prefer) and **communities** (tags that trigger policy). Peering relationships are **transit** (customer pays provider), **settlement-free peering** (equal exchange) and **IXP** peering over a shared exchange fabric.

## Example

### 1. Reading a Linux routing table and a route lookup

```bash
ip route
# default via 192.168.1.1 dev eth0 proto dhcp metric 100
# 10.8.0.0/24 via 192.168.1.50 dev eth0          <- a static route
# 192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.20

ip route get 10.8.0.7
# 10.8.0.7 via 192.168.1.50 dev eth0 src 192.168.1.20   <- longest match picks the /24

sudo ip route add 10.9.0.0/16 via 192.168.1.60            # add a static route
```

### 2. Longest prefix match in code

```python
import ipaddress

routes = {
    "0.0.0.0/0":   "isp",
    "10.2.0.0/16": "routerB",
    "10.2.5.0/24": "routerC",
}

def lookup(dest: str) -> str:
    ip = ipaddress.ip_address(dest)
    matches = [(ipaddress.ip_network(p), hop) for p, hop in routes.items()
               if ip in ipaddress.ip_network(p)]
    return max(matches, key=lambda m: m[0].prefixlen)[1]   # longest prefix wins

print(lookup("10.2.5.9"))  # routerC
print(lookup("10.2.9.9"))  # routerB
print(lookup("8.8.8.8"))   # isp
```

Real routers use a trie so lookup is O(prefix bits) rather than O(routes). A TypeScript version of the same idea:

```ts
type Route = { net: number; len: number; hop: string };
const ip = (s: string) => s.split(".").reduce((a, o) => ((a << 8) + +o) >>> 0, 0);
const routes: Route[] = [
  { net: ip("0.0.0.0"), len: 0, hop: "isp" },
  { net: ip("10.2.0.0"), len: 16, hop: "routerB" },
  { net: ip("10.2.5.0"), len: 24, hop: "routerC" },
];
function lookup(dest: string): string {
  const d = ip(dest);
  let best: Route | undefined;
  for (const r of routes) {
    const mask = r.len === 0 ? 0 : (~0 << (32 - r.len)) >>> 0;
    if (((d & mask) >>> 0) === r.net && (!best || r.len > best.len)) best = r;
  }
  return best!.hop;
}
```

### 3. A BGP session (FRRouting-style configuration)

```text
router bgp 64500
 bgp router-id 192.0.2.1
 neighbor 192.0.2.2 remote-as 64510        ! eBGP peer (a different AS)
 address-family ipv4 unicast
  network 203.0.113.0/24                   ! announce our prefix
  neighbor 192.0.2.2 route-map FROM-ISP in ! apply policy to what we accept
 exit-address-family
```

```bash
vtysh -c "show ip bgp summary"           # session state: Established vs Active/Idle
vtysh -c "show ip bgp 8.8.8.0/24"        # AS path and attributes for a prefix
```

### 4. Tracing a path

```bash
traceroute -n 1.1.1.1
#  1  192.168.1.1   1.2 ms          <- your gateway
#  2  100.64.0.1    8.9 ms          <- ISP carrier-grade NAT
#  3  198.51.100.9  10.4 ms
#  ...
```

Each line is a router that returned ICMP "time exceeded" for a packet with TTL = n. Asterisks mean it did not answer (often rate-limited ICMP, not packet loss). Use `mtr` for continuous per-hop loss and latency. See [[network-debugging]].

## Pitfalls

- **Believing BGP picks the fastest path.** It picks the best by policy and then AS_PATH length. A route through a distant transit provider can beat a faster one.
- **Forgetting asymmetry.** Forward and return paths are chosen independently, and traceroute shows only the forward path. Latency or stateful firewalls may break when return traffic takes another route.
- **Accidental route leaks and over-broad announcements.** Announcing a customer's or peer's routes to another provider creates traffic black holes. Always filter by prefix and AS_PATH and apply max-prefix limits.
- **Ignoring RPKI.** Publish ROAs for your prefixes and drop RPKI-invalid routes from peers where you can.
- **Anycast with long-lived stateful connections.** A route change can move a client to another site mid-connection. Keep anycast services stateless or short-lived, or terminate and re-establish state at the edge.
- **Static route typos and loops.** Two routers each pointing at the other for a prefix loop packets until TTL expires. TTL exists to bound this.
- **Overlooking convergence.** After a failure, networks run with partial routing for seconds; BGP can take tens of seconds to minutes to reconverge without tuning (BFD helps detection).

> **Note:** Every host also has a tiny routing table (see example 1). "Routing" is not only for routers: containers, VPNs and cloud route tables (AWS VPC route tables use the same longest-prefix rule) all work this way.

## Revision questions

<details>
<summary>How does a router choose among overlapping routes?</summary>

By longest prefix match: the most specific prefix containing the destination wins, regardless of metric. Metric and administrative distance only decide between routes with the same prefix length from different sources.

</details>

<details>
<summary>Link-state vs distance-vector routing?</summary>

Distance-vector (RIP) shares routing tables with neighbours and learns by hearsay; it converges slowly and can count to infinity. Link-state (OSPF, IS-IS) floods link descriptions so every router has the full topology and runs Dijkstra itself, giving fast, loop-free convergence at the cost of memory and CPU.

</details>

<details>
<summary>What is BGP, and why is it called a path-vector protocol?</summary>

The inter-domain routing protocol, run over TCP 179, that exchanges prefix reachability between autonomous systems. Each route carries its AS_PATH, the list of ASes traversed, which is used for loop detection and as one criterion in path selection, alongside policy attributes like LOCAL_PREF.

</details>

<details>
<summary>How can a BGP hijack happen and what mitigates it?</summary>

An AS announces a prefix it does not own (or a more specific one), and neighbours believe it because BGP has no built-in origin authentication. Mitigate with RPKI ROAs and origin validation, strict customer prefix filters, max-prefix limits, and monitoring.

</details>

<details>
<summary>What is anycast and what are its trade-offs?</summary>

Multiple sites announce the same IP prefix; routing delivers clients to the nearest. It gives low latency, resilience and DDoS dilution, but route changes can shift clients between sites mid-session, so it fits stateless or short transactions best (DNS, HTTP at CDN edges).

</details>

<details>
<summary>Why did the 2021 Facebook outage also take down internal tools?</summary>

A configuration change withdrew the BGP routes to its DNS servers' prefixes, so nobody could resolve its names, and internal systems that depended on the same network and DNS (including remote access and badge systems) failed, which slowed recovery. Lesson: keep out-of-band access independent of the production network.

</details>

## Related

- [[ip-addressing-subnetting]] for prefixes and CIDR aggregation
- [[ethernet-arp-switching]] for what happens within each hop
- [[nat-and-firewalls]] for rewriting at the edge
- [[proxies-load-balancers]] and [[system-design/cdn-and-edge]] for anycast in CDNs
- [[dns-deep-dive]] for anycast DNS and the Facebook outage dependency
- [[network-security-attacks]] for hijacks and DDoS
- [[network-debugging]] for traceroute and mtr
