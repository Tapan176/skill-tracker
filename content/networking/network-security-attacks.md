---
title: "Common network attacks"
summary: "How the classic network attacks work and how to defend: DDoS (SYN flood, UDP amplification, HTTP floods), MITM, ARP and DNS spoofing, DNS cache poisoning, BGP hijacking, port scans, sniffing, session hijacking, TCP RST injection and mitigations."
parent: null
order: 140
level: intermediate
tags: [networking, security, ddos, mitm]
updated: 2026-12-08
sources:
  - https://www.cloudflare.com/learning/ddos/what-is-a-ddos-attack/
  - https://www.rfc-editor.org/rfc/rfc4987
  - https://www.rfc-editor.org/rfc/rfc5961
  - https://www.rfc-editor.org/rfc/rfc2827
  - https://www.cisa.gov/news-events/news/understanding-denial-service-attacks
  - https://attack.mitre.org/techniques/T1557/
---

## TL;DR

Most network attacks exploit trust that the protocols never verified: ARP and DNS accept unauthenticated answers, IP source addresses can be forged, TCP keeps state per half-open connection, and BGP believes route announcements. Attacks fall into three families: **denial of service** (exhaust a resource), **interception and impersonation** (man-in-the-middle, spoofing) and **reconnaissance** (scanning, sniffing). Defences are layered: encryption and authentication (TLS, DNSSEC, mTLS), filtering (firewalls, ingress filtering), rate limiting, and absorbing capacity (CDNs, scrubbing).

## Core idea

This page is a defender's overview. The goal is to understand why each attack works at the protocol level so you can design and debug systems; do not test on networks you do not own or have written permission to test.

A useful frame is the **CIA triad**: **confidentiality** (nobody reads it), **integrity** (nobody alters it), **availability** (it works when needed). DoS attacks target availability; sniffing and MITM target confidentiality and integrity.

```mermaid
flowchart TD
  A["Network attacks"] --> B["Availability: DoS and DDoS"]
  A --> C["Interception and impersonation"]
  A --> D["Reconnaissance"]
  B --> B1["Volumetric: UDP amplification, floods"]
  B --> B2["Protocol: SYN flood, ACK flood, fragmentation"]
  B --> B3["Application: HTTP flood, Slowloris, API abuse"]
  C --> C1["ARP spoofing"]
  C --> C2["DNS spoofing and cache poisoning"]
  C --> C3["BGP hijack, rogue DHCP, SSL stripping, session hijack, TCP RST injection"]
  D --> D1["Port scans, banner grabbing, sniffing"]
```

### Denial of service and DDoS

A **DoS** attack makes a service unavailable; a **DDoS (distributed DoS)** does it from many sources at once, often a **botnet** of compromised devices (IoT cameras, routers, servers). Three categories, by what they exhaust:

#### Volumetric attacks

Saturate bandwidth so legitimate traffic cannot get through. Measured in bits per second (Tbps-scale attacks are now reported publicly by CDNs).

- **UDP flood**: huge volumes of UDP packets to random ports.
- **Reflection and amplification**: the attacker sends small requests with a **spoofed source IP** (the victim's address) to many public servers; the servers send much larger replies to the victim. **Amplification factor** = response size / request size.

| Vector | Abused service | Typical amplification (order of magnitude) |
| --- | --- | --- |
| **DNS amplification** | Open resolvers (`ANY` or large DNSSEC responses) | tens of times (up to ~50x) |
| **NTP amplification** | `monlist` command on old NTP servers | hundreds of times |
| **Memcached amplification** | UDP port 11211 exposed to the internet | up to tens of thousands of times (2018 attacks) |
| **SSDP / CLDAP / Portmap / CharGen** | Discovery and legacy UDP services | tens to hundreds of times |

Figures are indicative ranges from public analyses, not exact. The root enabler is **IP spoofing**, which works because UDP has no handshake (see [[udp]]). QUIC adds address validation to limit this ([[http3-quic]]).

#### Protocol (state exhaustion) attacks

Consume state in servers or middleboxes (firewalls, load balancers).

- **SYN flood**: the attacker sends many TCP SYN packets (often spoofed) and never completes the handshake. The server allocates a half-open entry in its **SYN queue** for each and waits for the ACK, until the backlog is full and real clients are refused. Defence: **SYN cookies** (the server encodes connection data in the initial sequence number and stores nothing until a valid ACK returns; Linux `net.ipv4.tcp_syncookies=1`), larger backlogs, shorter SYN-RECV timeouts, and upstream filtering (see [[tcp]], RFC 4987).
- **ACK / RST / FIN floods and TCP state exhaustion**: stress connection-tracking tables.
- **Fragmentation attacks** (teardrop, Ping of Death): malformed or overlapping IP fragments crash old stacks or exhaust reassembly buffers.
- **Smurf / ICMP flood**: ICMP echo to broadcast addresses with spoofed victim source; mostly fixed by disabling directed broadcast.

#### Application-layer (L7) attacks

Look like normal requests, so they are hardest to filter, and need far less bandwidth.

- **HTTP flood**: many valid requests to expensive endpoints (search, login, large reports). HTTP/2 **Rapid Reset** (CVE-2023-44487, October 2023) abused stream cancellation to produce record-sized request rates; servers and CDNs patched by limiting stream resets (see [[http2]]).
- **Slowloris and slow POST (RUDY)**: open many connections and send headers or body one byte at a time to hold worker slots. Defences: timeouts, event-driven servers (NGINX), per-IP connection limits.
- **Cache-busting and ReDoS**: random query strings bypass CDN caches; crafted inputs trigger catastrophic regex backtracking.
- **DNS water torture (random subdomain attacks)**: queries for random names under a victim domain force its authoritative servers to answer uncached lookups.
- **Credential stuffing and API abuse**: not strictly DDoS but resource abuse; use rate limiting ([[backend/rate-limiting]]).

#### DDoS mitigation

| Layer | Technique |
| --- | --- |
| Network edge | **Anycast** spreads attack traffic over many scrubbing locations; upstream **scrubbing centres**; **BGP blackholing/RTBH** as a last resort (drops all traffic to the victim IP) and **BGP Flowspec** for fine rules |
| Source validation | **BCP 38 / ingress filtering (RFC 2827)** drops packets leaving a network with a source address not belonging to it; **uRPF** on routers |
| Transport | SYN cookies, connection limits, connection-tracking tuning ([[nat-and-firewalls]]) |
| Application | CDN/WAF, caching, **rate limiting**, bot detection and challenges, **autoscaling** with budget caps, request size/time limits ([[system-design/cdn-and-edge]]) |
| Design | Hide origin IPs (accept traffic only from the CDN), separate public and admin endpoints, degrade gracefully ([[backend/resilience-patterns]]) |
| Operations | A runbook, an on-call contact at your CDN/ISP, traffic baselines for detecting anomalies |

### Man-in-the-middle (MITM)

In a **man-in-the-middle** attack the attacker sits between two parties, reading or modifying traffic while each believes it is talking to the other. It needs a way to get on-path. Techniques:

- **ARP spoofing / poisoning** (local network): **ARP** maps IP addresses to MAC addresses on a LAN and has no authentication. The attacker sends unsolicited (gratuitous) ARP replies claiming "the gateway's IP is at my MAC", so victims send gateway traffic to the attacker, who forwards it onward. Works only on the same broadcast domain ([[ethernet-arp-switching]]). Defences: **Dynamic ARP Inspection (DAI)** with DHCP snooping on switches, static ARP for critical hosts, port security, **802.1X**, VLAN segmentation, client isolation on Wi-Fi, and end-to-end encryption so interception reveals nothing.
- **Rogue access point / evil twin** and **rogue DHCP**: the attacker offers a Wi-Fi network or DHCP lease that sets themselves as gateway or DNS server. Defences: WPA3/enterprise Wi-Fi with certificate validation, DHCP snooping, VPN on untrusted networks.
- **DNS spoofing** (below), **BGP hijacking** (below), **compromised or malicious proxies** and **TLS-intercepting middleboxes**.
- **SSL stripping**: the attacker downgrades the user's HTTPS to HTTP by rewriting links and redirects while talking HTTPS to the server. Defences: **HSTS** (and the preload list) so browsers refuse plain HTTP, and HTTPS everywhere.
- **Session hijacking / sidejacking**: stealing a session cookie sent over plain HTTP or leaked, then replaying it. Defences: HTTPS only, `Secure`, `HttpOnly`, `SameSite` cookies, short sessions ([[backend/web-security-cors-csp]]).
- **TCP RST/data injection**: an on-path or blind attacker forges TCP segments with correct IPs, ports and a sequence number inside the window to reset or poison a connection. Randomised initial sequence numbers and RFC 5961 challenge ACKs make blind injection hard; on-path attackers can still do it, which is why TLS (integrity) matters.

**Why TLS defeats most MITM**: with valid [[certificates-pki]] and verification enabled, an interceptor cannot present a certificate for your domain signed by a trusted CA, and cannot alter encrypted data without detection ([[tls]]). MITM then succeeds mainly when users click through warnings, clients disable verification, a rogue or compromised CA exists (mitigated by Certificate Transparency), or the attacker controls an installed root (corporate or malware).

### DNS attacks

- **DNS spoofing / cache poisoning**: the attacker tricks a **recursive resolver** into caching a forged answer, so everyone using it is sent to the attacker's IP. A forged response must match the query's transaction ID and source port. The **Kaminsky attack (2008)** showed that with a 16-bit ID the odds were practical; **source port randomisation** and 0x20 case randomisation raised the entropy, and **DNSSEC** (digital signatures over records, validated up the chain of trust) cryptographically prevents it where deployed ([[dns-deep-dive]]).
- **Local spoofing** via ARP/DHCP/hosts-file tampering, **rogue resolvers** from malware, **typosquatting** and **domain hijacking** (registrar account takeover, dangling DNS records leading to subdomain takeover).
- **DNS tunnelling**: encode data in DNS queries to exfiltrate data or reach C2 through firewalls; detect by query volume and entropy.
- **DoS on DNS** (e.g., 2016 Dyn attack) shows the value of multiple DNS providers.
- Defences: DNSSEC validation, DoT/DoH/DoQ (encrypted transport to the resolver, protects the client-resolver hop only), patched resolvers, closed (non-open) resolvers, short exposure of dangling CNAMEs, registrar locks and MFA.

### BGP hijacking and route leaks

**BGP** announces which networks can reach which IP prefixes ([[routing-and-bgp]]). A network can falsely announce someone else's prefix (hijack), or a more specific one, and attract their traffic; **route leaks** do this by mistake (e.g., a 2008 Pakistan Telecom incident took YouTube offline globally; many later leaks). Defences: **RPKI** with **ROA (Route Origin Authorization)** and route origin validation (ROV), prefix filters, MANRS practices, monitoring services (BGPStream, RIPE RIS).

### Reconnaissance and passive attacks

- **Port scanning**: probing ports to find open services (`nmap`). SYN scan sends SYN and watches for SYN-ACK (open) or RST (closed); filtered ports give no reply. Defences: expose only what is needed, default-deny firewall rules, intrusion detection, rate limiting; scans themselves are not harm but a precursor.
- **Banner grabbing / fingerprinting**: reading service versions; hide versions, patch.
- **Packet sniffing**: capturing traffic on shared media (Wi-Fi, mirrored ports, compromised hosts) to read unencrypted protocols (HTTP, FTP, Telnet, SMTP without TLS). Defence: encrypt everything ([[network-debugging]] shows the same tools used legitimately).
- **Traffic analysis**: even encrypted traffic leaks sizes, timing and the **SNI** hostname (unless ECH), see [[tls]].
- **Replay attacks**: capturing a valid message and resending it. Defences: nonces, timestamps, TLS's per-record sequence numbers.

### Comparison

| Attack | Layer | Needs | Core weakness | Main defence |
| --- | --- | --- | --- | --- |
| SYN flood | L4 | Raw packets, often spoofed | Per-connection state before handshake completes | SYN cookies, filtering |
| UDP amplification | L3/L4 | Spoofing and open UDP services | No source validation, big replies | BCP 38, close open servers, scrubbing |
| HTTP flood / Rapid Reset | L7 | Valid requests | Expensive handlers, stream reset cost | CDN/WAF, rate limits, patches |
| Slowloris | L7 | Many slow connections | Limited worker slots | Timeouts, event-driven server |
| ARP spoofing | L2 | Same LAN | Unauthenticated ARP | DAI, 802.1X, encryption |
| DNS cache poisoning | L7 (DNS) | Race the real answer | Unauthenticated UDP answers | DNSSEC, randomisation |
| BGP hijack | L3 control plane | A BGP speaker | Trust in announcements | RPKI/ROV, filtering |
| SSL stripping | L7 | On-path position | Users start on HTTP | HSTS, HTTPS redirect with preload |
| Port scan / sniffing | L4 / any | Network access | Exposed services, plaintext | Default-deny, encryption |

## Explained simply

Think of a town with a post office. A **flood** is a crowd filling the doors so nobody else can get in. A **SYN flood** is people who knock, hear "who's there", and run away before answering, while the receptionist keeps a seat reserved for each of them. **Amplification** is shouting in a stranger's name at a thousand shops that each reply with a long catalogue to that stranger. **ARP spoofing** is someone telling everyone at the office "I'm the new mailroom, give me your mail" and since nobody checks IDs, people comply. **DNS spoofing** is replacing a phone book entry so "Bank" dials the scammer. The antidotes are checking IDs (authentication), sealing envelopes (encryption), bouncers who count the crowd (rate limiting), and many wide doors with security at each (CDN).

## Example

### Defender's view: spot a SYN flood and enable SYN cookies

```bash
# Many half-open connections is the symptom
ss -tan state syn-recv | wc -l
# 4821   (normal is near 0; illustrative)

# Linux: confirm SYN cookies and tune the backlog
sysctl net.ipv4.tcp_syncookies
# net.ipv4.tcp_syncookies = 1
sudo sysctl -w net.ipv4.tcp_max_syn_backlog=4096

# Kernel log when cookies kick in
dmesg | grep -i "SYN flooding"
# TCP: request_sock_TCP: Possible SYN flooding on port 443. Sending cookies.
```

### Defender's view: detect ARP spoofing on a LAN

```bash
ip neigh show
# 192.168.1.1  dev eth0 lladdr aa:bb:cc:dd:ee:01 REACHABLE
# 192.168.1.50 dev eth0 lladdr aa:bb:cc:dd:ee:01 REACHABLE   <- same MAC for gateway and another host: suspicious

sudo tcpdump -i eth0 -nn arp
# ARP, Reply 192.168.1.1 is-at aa:bb:cc:dd:ee:01   (repeated unsolicited replies = gratuitous ARP storm)
```

Mitigation on a managed switch (Cisco-style, illustrative):

```text
ip dhcp snooping
ip dhcp snooping vlan 10
ip arp inspection vlan 10
interface GigabitEthernet0/1
 ip dhcp snooping trust      ! only the uplink/DHCP server port is trusted
```

### Defender's view: check whether your DNS resolver is open (amplification risk)

```bash
# From OUTSIDE your network, an open resolver answers a query for a domain it does not host
dig @203.0.113.10 example.com A +short +time=2 +tries=1
# 93.184.216.34   -> it answered an outsider: restrict recursion to internal clients
```

In BIND restrict with `allow-recursion { 10.0.0.0/8; };` and enable response rate limiting (`rate-limit {}`); in Unbound use `access-control`.

### Worked amplification arithmetic

An attacker sends a 60-byte DNS query that triggers a 3,000-byte response. Amplification factor is 3,000 / 60 = 50. With 100 Mbit/s of spoofed query traffic across many open resolvers, the victim receives about 5 Gbit/s. This is why closing open resolvers and enforcing BCP 38 matter (illustrative numbers).

## Pitfalls

- **Assuming a firewall stops DDoS**: stateful firewalls become the bottleneck; volumetric floods must be absorbed upstream (CDN or scrubbing provider).
- **Exposing the origin IP** behind a CDN (via old DNS records, email headers, certificate logs) lets attackers bypass protection. Restrict origin ingress to the CDN ranges or use tunnels/mTLS.
- **Leaving UDP services (memcached, SSDP, NTP, open DNS) reachable from the internet**, making you an amplifier.
- **Disabling certificate verification** (`verify=False`) to get around dev errors turns TLS into a MITM invitation.
- **Trusting the local network**: ARP, DHCP and Wi-Fi are attackable on "internal" or café networks. Treat every network as hostile (zero trust).
- **Rate limiting by IP only** misses botnets and hurts users behind NAT ([[nat-and-firewalls]]); combine IP, user, token and behavioural signals.
- **Relying on DoH/DoT or a VPN as a complete fix**: they protect one hop; the destination and endpoints still need TLS and patching.
- **No DDoS plan**: figure out the escalation path, spend limits for autoscaling and a status page before an incident.

> **Note:** Even with strong crypto, availability attacks work. Design for graceful degradation: static fallbacks, queueing, shedding low-priority traffic, and caches. See [[backend/resilience-patterns]].

## Revision questions

<details>
<summary>How does a SYN flood work and why do SYN cookies defend against it?</summary>

The attacker sends many SYNs (often with spoofed sources) and never completes the three-way handshake, so the server fills its half-open connection queue until real clients are refused. With SYN cookies the server encodes the connection parameters into the SYN-ACK's initial sequence number and allocates no state; only a valid final ACK carrying the cookie creates the connection, so spoofed SYNs cost nothing.

</details>

<details>
<summary>Explain reflection and amplification attacks. What enables them and what stops them?</summary>

The attacker spoofs the victim's IP as the source of small requests to public UDP services; those servers send large replies to the victim. They require IP spoofing (no ingress filtering) and open services with high amplification (DNS, NTP, memcached). Prevent by BCP 38 filtering, closing or rate limiting open resolvers and disabling risky features, and absorbing the traffic via anycast/scrubbing.

</details>

<details>
<summary>How does ARP spoofing work and how do you defend against it?</summary>

ARP replies are unauthenticated, so an attacker on the LAN sends forged replies mapping the gateway's IP to their own MAC, making victims forward traffic through them. Defences: Dynamic ARP Inspection with DHCP snooping, port security and 802.1X, segmentation or client isolation, and encrypting traffic end to end with TLS so interception yields nothing useful.

</details>

<details>
<summary>What is DNS cache poisoning and how do DNSSEC and port randomisation help?</summary>

An attacker races to deliver a forged response to a resolver, matching the transaction ID and source port, so the resolver caches a wrong record. Randomising source ports and IDs increases the guessing space; DNSSEC adds signatures that the resolver validates against a chain of trust, so forged data is rejected regardless of guessing.

</details>

<details>
<summary>Why doesn't TLS make MITM impossible, and what remaining ways exist?</summary>

TLS prevents undetected interception only if the client validates the certificate chain and hostname. MITM still works if users accept warnings, apps disable verification, a malicious or compromised CA issues a certificate (Certificate Transparency helps detect it), the attacker installs a root on the device, or the first request is plain HTTP and gets stripped (mitigated by HSTS).

</details>

<details>
<summary>What is the difference between a volumetric attack and an application-layer attack, and how do mitigations differ?</summary>

Volumetric attacks saturate bandwidth with sheer traffic and need upstream capacity (anycast CDN, scrubbing, blackholing). Application-layer attacks send fewer, legitimate-looking requests that exhaust CPU, DB or workers, so they need request-level controls: caching, WAF, rate limiting, bot detection, timeouts and efficient handlers.

</details>

## Related

- [[tcp]] for the handshake and state that SYN floods exploit
- [[udp]] for why spoofing and amplification are easy
- [[ethernet-arp-switching]] for ARP and the LAN mechanisms attackers abuse
- [[dns-deep-dive]] for resolution, caching and DNSSEC
- [[routing-and-bgp]] for BGP hijacks and RPKI
- [[nat-and-firewalls]] for filtering and stateful inspection
- [[tls]] for the main protection against interception
- [[backend/web-security-cors-csp]] for HSTS, cookies and web-layer defences
