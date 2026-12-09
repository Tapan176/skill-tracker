---
title: "DNS in depth"
summary: "How DNS resolves names: the resolver chain, every important record type, TTLs and caching, DNSSEC, encrypted DNS (DoT, DoH, DoQ), GeoDNS and routing policies, and debugging with dig."
parent: null
order: 70
level: intermediate
tags: [networking, dns, dnssec, debugging]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc1034
  - https://www.rfc-editor.org/rfc/rfc1035
  - https://www.rfc-editor.org/rfc/rfc9499
  - https://www.rfc-editor.org/rfc/rfc4033
  - https://www.rfc-editor.org/rfc/rfc8484
  - https://www.rfc-editor.org/rfc/rfc7858
  - https://www.rfc-editor.org/rfc/rfc9460
---

## TL;DR

**DNS** (Domain Name System) is the distributed, hierarchical database that turns names like `example.com` into IP addresses and other data. A client asks a **recursive resolver**, which walks root, TLD and authoritative servers and caches answers for each record's **TTL**. You need to know the record types (A, AAAA, CNAME, MX, TXT, NS, SOA, SRV, CAA, HTTPS and more), the caching layers that make changes slow to propagate, how DNSSEC signs data, how DoT/DoH encrypt queries, and how to debug with `dig`.

## Explained simply

### The problem, before any jargon

Computers on the internet find each other by numeric **IP addresses** such as `93.184.216.34`. People remember names such as `www.example.com`. Something has to translate one into the other, billions of times a day, for names owned by millions of different organisations, and every owner must be able to change their own entries without asking anyone else. No single computer could hold or serve that list.

**DNS** (Domain Name System) is the answer: a huge phone book split into many small volumes held by different owners, plus helpers who look things up and remember answers for a while. Most of what confuses people about DNS (why a change "takes hours to propagate", why a site works for you but not your colleague) comes from that remembering.

### The picture to keep in your head

Imagine an office with a patient receptionist and a phone book split into volumes kept in different buildings.

- Your computer has a tiny helper that only knows one phone number: the receptionist's. That helper is the **stub resolver** (built into your OS or browser).
- The receptionist is the **recursive resolver**: a server run by your ISP, company or a public service such as `1.1.1.1` or `8.8.8.8`. She does the whole lookup for you and keeps a notepad of recent answers, her **cache**.
- Names are read right to left, like a filing hierarchy. At the top is head office, the **root** servers, which only know who handles each ending such as `.com` or `.uk`. Those endings are **top-level domains (TLDs)**, run by **TLD servers**. The TLD servers only know who holds the volume for each name under them. The final holder is the **authoritative server** for that name's **zone** (the slice of names one owner controls). Only it gives the real answer.
- A pointer saying "ask those people instead" is a **referral**, carried in **NS** (nameserver) records.
- Each entry is a **record** with a type. An **A** record maps a name to an IPv4 address; **AAAA** to IPv6; **CNAME** says "this name is an alias for that other name"; **MX** names the mail servers; **TXT** holds free text used for email security and ownership checks.
- Every answer comes with a "throw away after N seconds" sticker, the **TTL** (time to live). Until the sticker expires, the receptionist reads from her notepad instead of asking again. Your OS and browser keep their own small notepads too.
- "This name does not exist" (**NXDOMAIN**) is also written down and remembered, which is called **negative caching**.

Where the picture needs an addition: anyone in the room can overhear or forge an answer, because classic DNS is unencrypted and unsigned. **DNSSEC** adds a tamper-proof seal (digital signatures) to each page, and **DoT/DoH** (DNS over TLS or HTTPS) move your conversation with the receptionist into a private room.

### Step by step: one lookup with an empty cache

You type `www.example.com`. Nobody has asked recently.

1. Your stub asks the recursive resolver: "A record for `www.example.com`?" It asks for the final answer, not a referral.
2. The resolver's cache is empty, so it asks a root server. The root replies with a referral: "`.com` is handled by these servers", plus their addresses.
3. The resolver asks a `.com` TLD server. Referral: "`example.com` is held by `ns1.example.com`", plus that server's address. (When a nameserver's own name sits inside the zone it serves, the parent must include its address, called a **glue record**, or nobody could ever reach it.)
4. The resolver asks the authoritative server. Answer: `93.184.216.34`, TTL 300.
5. The resolver stores the answer for 300 seconds and returns it to your stub. It also remembers the `.com` and `example.com` referrals for their own (much longer) TTLs.
6. A colleague using the same resolver asks 100 seconds later. The resolver answers straight from its notepad and reports the remaining TTL, 200.

All of this normally runs over UDP port 53. If an answer is too big for one UDP packet, the server marks it truncated and the client retries over TCP port 53.

### Step by step: why a change "takes a day"

You move your site to a new server and must change `www`'s A record. The record currently has a TTL of 86,400 seconds (24 hours).

| When | What you do | What a busy resolver does |
| --- | --- | --- |
| Naive plan: Monday 09:00 | Change the IP, nothing else | It cached the old IP at 08:59 with 86,400 s left, so it keeps serving the old IP until Tuesday 08:59 |
| Better plan: Sunday 09:00 | Lower the TTL to 60 s, keep the old IP | Still holds the old 24 h copy; after that expires, its new copies only live 60 s |
| Better plan: Monday 09:00 | Change the IP | Every resolver now refreshes within 60 s |
| Better plan: Monday afternoon | Raise the TTL back to 3,600 s | Fewer queries, still fine for future changes |

Nothing actually "propagates": every cache simply waits out the TTL it already has. Lowering the TTL only helps if you do it at least one old TTL in advance.

### The other moving parts

- **Encryption.** DoT uses TLS on port 853; DoH hides DNS inside ordinary HTTPS on port 443; DoQ uses QUIC. They protect the hop from you to the resolver, not the resolver's own lookups, and the resolver still sees everything you ask.
- **Signatures.** With DNSSEC, each zone signs its records, and the parent zone publishes a fingerprint of the child's key (a **DS** record), forming a chain of trust up to the root. A resolver that checks signatures returns `SERVFAIL` if anything does not verify, so an expired signature or a forgotten DS update takes a whole domain offline for those users.
- **Different answers for different askers.** An authoritative server can answer by location (**GeoDNS**), by weights for a canary release, or by health checks for failover. The answer still gets cached for the TTL, so DNS steering is coarse.
- **CNAME at the top.** A CNAME must be the only record at its name, so it cannot sit at `example.com` itself, which needs NS and SOA records. Providers offer ALIAS or "flattening" instead.

### How to spot it

- A site works on one network but not another: different resolvers holding different cached answers.
- `dig` statuses: `NOERROR` success, `NXDOMAIN` no such name, `SERVFAIL` the resolver failed (often DNSSEC or unreachable nameservers), `REFUSED` not allowed to ask.
- The TTL number in `dig` output counts down if you ask twice: you are seeing a cached copy.
- To see the truth without caches, ask the authoritative server directly (`dig @ns1.example.com www.example.com`); `dig +trace` walks the whole chain yourself.
- Failover never happens even after DNS changed: an application or connection pool resolved the name once at startup and never again.
- Vague timeouts everywhere at once: check name resolution first ("it's always DNS").

## Core idea

For hosting and registrar-level setup (buying a domain, delegating nameservers, managed DNS) see [[backend/dns-and-hosting]]. This page goes deeper into the protocol.

### The namespace is a tree

Names are read right to left. `www.example.com.` has a trailing dot meaning the **root**. Below the root are **top-level domains** (TLDs: `com`, `org`, `uk`), then **second-level** (`example`), then subdomains. Each level is a **zone** that can be **delegated** to different servers with `NS` records. A **zone** is the part of the tree one set of authoritative servers is responsible for; `example.com` may delegate `eu.example.com` to a separate zone.

### The cast of servers

| Role | What it does | Examples |
| --- | --- | --- |
| **Stub resolver** | Tiny client library in your OS or browser; asks one configured resolver and trusts it | `getaddrinfo`, systemd-resolved, Chrome's built-in resolver |
| **Recursive resolver** (recursor) | Does the whole lookup on your behalf and caches | ISP resolver, `1.1.1.1`, `8.8.8.8`, `9.9.9.9`, Unbound, BIND, CoreDNS |
| **Forwarder** | A resolver that forwards to another resolver instead of walking the tree | Home router, corporate DNS forwarding to cloud |
| **Root servers** | Know the TLD servers; 13 named identities (a to m) served by many **anycast** instances worldwide | `a.root-servers.net` |
| **TLD servers** | Know which nameservers are authoritative for each domain under the TLD | Verisign for `.com` |
| **Authoritative server** | Holds the actual records of a zone and gives the final answer | Route 53, Cloudflare DNS, Google Cloud DNS, BIND, NSD, PowerDNS |

**Recursive** query: "give me the final answer or an error". **Iterative** query: "give me your best answer or a referral to someone closer". Stub-to-resolver is recursive (the `RD` flag); resolver-to-authoritative is iterative.

### The resolution chain

```mermaid
sequenceDiagram
  participant S as Stub resolver
  participant R as Recursive resolver
  participant Root as Root server
  participant TLD as com TLD server
  participant A as Authoritative ns
  S->>R: A www.example.com ?
  Note over R: cache miss
  R->>Root: A www.example.com ?
  Root-->>R: referral to com NS plus glue
  R->>TLD: A www.example.com ?
  TLD-->>R: referral to example.com NS plus glue
  R->>A: A www.example.com ?
  A-->>R: 93.184.216.34 TTL 300
  R-->>S: 93.184.216.34
  Note over R: cached for 300 s
```

**Glue records** are A/AAAA records for nameservers that live inside the zone they serve (`ns1.example.com` serves `example.com`); without glue in the parent referral you would have a circular dependency. A resolver also uses **QNAME minimisation** (RFC 9156) to reveal only as much of the name as each server needs, for privacy.

DNS runs on **UDP port 53** by default; if a response is too large the server sets the **TC** (truncated) flag and the client retries over **TCP port 53**. **EDNS(0)** extends the message format and allows UDP payloads up to about 1232 bytes recommended (to avoid fragmentation). TCP is also used for zone transfers (AXFR/IXFR) and, increasingly, for everything with DoT.

### Record types

A **resource record (RR)** has a name, type, class (almost always `IN`), TTL and data.

| Type | Purpose | Example data |
| --- | --- | --- |
| **A** | Name to IPv4 address | `93.184.216.34` |
| **AAAA** | Name to IPv6 address | `2606:2800:220:1:248:1893:25c8:1946` |
| **CNAME** | Alias: this name is another name; resolver restarts lookup there. Cannot coexist with other records at the same name, so not allowed at the zone apex | `www -> example.herokudns.com.` |
| **ALIAS / ANAME** | Provider-specific "CNAME at the apex"; the authoritative server flattens it to A/AAAA | Route 53 alias, Cloudflare CNAME flattening |
| **NS** | Which servers are authoritative for a zone (delegation) | `ns-123.awsdns-45.com.` |
| **SOA** | Start of authority: primary server, admin email, serial, refresh/retry/expire timers, and the **negative-caching TTL** | one per zone |
| **MX** | Mail servers with priority (lower is preferred) | `10 mail.example.com.` See [[email-protocols]] |
| **TXT** | Free text: SPF, DKIM, DMARC, domain verification, ACME challenges | `"v=spf1 include:_spf.google.com ~all"` |
| **PTR** | Reverse lookup: IP to name, under `in-addr.arpa` / `ip6.arpa` | `34.216.184.93.in-addr.arpa -> host.example.com.` |
| **SRV** | Service location with priority, weight, port | `_sip._tcp 10 60 5060 sip.example.com.` Used by Kubernetes, XMPP, Minecraft |
| **CAA** | Which certificate authorities may issue certs for the domain | `0 issue "letsencrypt.org"`; see [[certificates-pki]] |
| **HTTPS / SVCB** (RFC 9460) | Service binding: advertise HTTP/3 (`alpn=h3`), ECH keys, alternative endpoints, allows apex aliasing | `1 . alpn=h3,h2` |
| **DS / DNSKEY / RRSIG / NSEC(3)** | DNSSEC records (below) | signatures and keys |
| **NAPTR, TLSA, SSHFP, LOC** | Niche: telephony mapping, DANE certificate pinning, SSH host key fingerprints, location | rare |

A **zone file** (BIND format) looks like:

```
$TTL 300
@        IN SOA ns1.example.com. admin.example.com. ( 2026120801 3600 600 1209600 300 )
@        IN NS  ns1.example.com.
@        IN A   93.184.216.34
www      IN CNAME example.com.
@        IN MX  10 mail.example.com.
@        IN TXT "v=spf1 mx -all"
```

### TTL and the caches

Every answer carries a **TTL** (seconds). Caches exist at many layers, so a change "propagates" only as old copies expire:

- **Browser** cache (Chrome keeps entries for a short period) and the **OS** cache (systemd-resolved, macOS mDNSResponder).
- **Recursive resolver** cache: the big one, shared by all of an ISP's customers. Some resolvers clamp TTLs (minimum and maximum) or **serve stale** (RFC 8767) during outages.
- **Negative caching** (RFC 2308): `NXDOMAIN` ("name does not exist") and "no data" are cached too, for the SOA's minimum/negative TTL. Creating a record right after someone looked it up can stay invisible for that period.
- **Application** caches: the JVM historically cached lookups for 30 s or forever depending on security settings, Node does not cache `dns.lookup` at all, and long-lived connection pools may pin an IP forever.

Operational rule: **lower the TTL (for example to 60 s) a day or more before a migration**, then change the record, then raise it again. Changing the TTL right before the change does not help because the old 24-hour TTL is already cached everywhere. Very short TTLs raise query load and latency; typical values are 300 s to 1 h for stable records.

### DNSSEC

Plain DNS has no authentication, so a forged response (cache poisoning, see [[network-security-attacks]]) can be accepted. **DNSSEC** adds origin authenticity and integrity (not confidentiality) with public-key signatures:

- **DNSKEY**: the zone's public keys. Usually a **KSK** (key-signing key) and **ZSK** (zone-signing key).
- **RRSIG**: a signature over each record set (RRset).
- **DS** (delegation signer): a hash of the child zone's KSK stored in the **parent** zone, creating a **chain of trust** from the root's published trust anchor down through `.com` to `example.com`.
- **NSEC / NSEC3**: signed proof that a name does **not** exist (authenticated denial); NSEC3 hashes names to hinder zone walking.

A validating resolver sets the `AD` (authenticated data) bit when everything verifies; if validation fails it returns `SERVFAIL`. Misconfigured DNSSEC (expired signatures, forgotten DS update after changing DNS provider) takes the whole domain offline for validating resolvers, a classic outage. Algorithms in common use are ECDSA P-256 (algorithm 13) and Ed25519 (15); RSA/SHA-256 (8) is older but common.

### Encrypted DNS

Classic DNS is plaintext, visible and alterable by anyone on path. Encrypted transports protect the **stub-to-resolver** hop (not the resolver-to-authoritative hop in most deployments):

| Transport | Standard | Port / carrier | Notes |
| --- | --- | --- | --- |
| **DoT** (DNS over TLS) | RFC 7858 | TCP 853 | Dedicated port, easy for networks to identify and block or allow; Android "Private DNS" |
| **DoH** (DNS over HTTPS) | RFC 8484 | TCP 443, HTTP/2 or HTTP/3 | Blends with web traffic, used by Firefox and Chrome; harder for enterprises to monitor |
| **DoQ** (DNS over QUIC) | RFC 9250 | UDP 853 | Lower latency, no head-of-line blocking; newer, less deployed |
| **DNSCrypt** | not an IETF RFC | UDP/TCP 443 | Older alternative |

Related: **ECH** (Encrypted Client Hello) hides the SNI in [[tls]] and relies on HTTPS records to distribute keys, closing another privacy leak.

### GeoDNS and traffic steering

An authoritative server may return **different answers depending on who asks**:

- **GeoDNS / latency-based routing**: answer with the nearest data centre based on the resolver's IP (or the **EDNS Client Subnet**, ECS, which passes a truncated client prefix so the answer matches the user rather than their resolver).
- **Weighted** (canary 5%/95%), **failover** (health-check driven, with low TTL), **multi-value** (return several A records), **geoproximity**, and **round-robin DNS** (rotate record order; crude load balancing without health awareness).
- **Anycast**: the same IP is announced from many places via BGP ([[routing-and-bgp]]); used by root servers, 1.1.1.1 and CDNs, so the "nearest" server answers without DNS tricks.
- **Split-horizon DNS**: different answers for internal and external clients (private IPs inside the VPC).

Traffic steering via DNS is coarse: clients and resolvers cache for the TTL, and the resolver location may be far from the user. Layer-7 load balancers ([[proxies-load-balancers]]) give finer control.

## Example

### Looking up with dig

```bash
$ dig +noall +answer www.example.com A
www.example.com.   300  IN  A   93.184.216.34

$ dig example.com MX +short
10 mail.example.com.

$ dig +trace www.example.com          # walk root -> TLD -> authoritative yourself
.                   518400 IN NS a.root-servers.net.
...
com.                172800 IN NS a.gtld-servers.net.
...
example.com.        172800 IN NS ns1.example.com.
www.example.com.    300    IN A  93.184.216.34

$ dig @1.1.1.1 example.com A +dnssec +multiline   # look for RRSIG and the "ad" flag
;; flags: qr rd ra ad;

$ dig -x 93.184.216.34 +short          # reverse (PTR) lookup
$ dig example.com SOA +short            # check serial and negative TTL
$ dig +tcp example.com A                # force TCP
$ dig @1.1.1.1 example.com +tls         # DoT, needs a recent dig/BIND 9.18+
```

Reading `dig` output: `status: NOERROR` is success, `NXDOMAIN` means the name does not exist, `SERVFAIL` means the resolver failed (often DNSSEC or unreachable authoritative servers), `REFUSED` means the server will not answer you. The number in the answer line (`300`) is the **remaining** TTL in that resolver's cache; ask twice and it counts down.

### Debugging a "my DNS change is not visible" ticket

```bash
# 1. Ask the authoritative server directly (no caches in between)
dig +short @$(dig +short NS example.com | head -1) www.example.com
# 2. Ask several public resolvers and compare
for r in 1.1.1.1 8.8.8.8 9.9.9.9; do echo $r; dig +short @$r www.example.com; done
# 3. Check the old TTL: remaining time tells you when each cache will expire
dig @8.8.8.8 www.example.com | grep -A1 "ANSWER SECTION"
# 4. Flush local caches
resolvectl flush-caches            # systemd-resolved
sudo dscacheutil -flushcache       # macOS
```

If the authoritative server is right and resolvers differ, you are waiting out TTLs. If the authoritative answer is wrong, the change was not published or the zone has a stale NS delegation at the registrar.

### Round-robin and CNAME chains

```mermaid
flowchart LR
  W["www.shop.com CNAME"] --> C["shop.cdn.net CNAME"]
  C --> E["edge.cdn.net A"]
  E --> IP1["198.51.100.10"]
  E --> IP2["198.51.100.11"]
```

Each hop in a CNAME chain adds lookups and the shortest TTL in the chain bounds cache lifetime; keep chains short.

## Pitfalls

- **Putting a CNAME at the zone apex** (`example.com`) breaks MX/NS/SOA there. Use ALIAS/ANAME/flattening or A records.
- **Expecting instant propagation.** Nothing "propagates"; caches expire. Lower TTLs before migrations and remember negative caching.
- **Forgetting the DS record update** when moving DNSSEC-signed zones between providers, or letting signatures expire: validating resolvers return SERVFAIL.
- **Trusting DNS for security decisions** (blocking by resolved IP, allow-lists keyed on a name without TTL awareness). Rebinding attacks make a name flip to an internal IP.
- **Applications caching DNS forever** (JVM defaults, long-lived pools, `nginx` resolving upstreams only at startup) so failover and blue/green switches never take effect. Use the `resolver` directive with `valid=` in nginx, or short JVM `networkaddress.cache.ttl`.
- **Missing trailing dots** in zone files: `ns1.example.com` without the final dot is read as `ns1.example.com.example.com.`.
- **Large TXT/DNSKEY responses over UDP** causing truncation and fragmentation failures when TCP fallback is blocked by a firewall; allow TCP/53.
- **Assuming DoH hides everything.** The resolver still sees all queries, and the destination IP and (without ECH) SNI still leak.

> **Note:** "It's always DNS" is a joke because DNS failures present as vague timeouts. Check resolution first (`dig`, `getent hosts name`) before debugging the network. Also note `dig` uses its own resolver logic, while apps use the OS (`/etc/hosts`, search domains, `nsswitch.conf`), so results can differ; `getent hosts` mirrors what applications see.

## Revision questions

<details>
<summary>Walk through what happens when a resolver with an empty cache looks up www.example.com.</summary>

The stub asks the recursive resolver, which asks a root server and gets a referral to the `.com` TLD servers, asks one of those and gets a referral to `example.com`'s authoritative nameservers (with glue if needed), then asks the authoritative server for the A record. It caches each referral and the final answer for their TTLs and returns the answer to the stub. Later lookups skip the steps it has cached.

</details>

<details>
<summary>Why can't you put a CNAME at the root of a domain, and what are the workarounds?</summary>

A CNAME means the name is an alias for another name and must be the only record at that name, but the apex must also have SOA and NS records (and usually MX). Workarounds are provider-specific ALIAS/ANAME or CNAME flattening, where the authoritative server resolves the target and serves A/AAAA, or HTTPS/SVCB records for apex aliasing in clients that support them.

</details>

<details>
<summary>You changed an A record but some users still see the old IP. Why, and how do you plan changes better?</summary>

Recursive resolvers, OS and browser caches keep the old answer until its TTL expires; negative caching can also delay new names. Plan by lowering the TTL well before the change (at least the old TTL in advance), verifying the authoritative answer, making the change, then raising TTL later. Applications that cache DNS themselves also need attention.

</details>

<details>
<summary>What does DNSSEC protect against, and what does it not do?</summary>

It gives data origin authentication and integrity via signatures chained from the root trust anchor through DS and DNSKEY records, preventing forged or poisoned answers from validating. It does not encrypt queries, hide what you look up, or protect against compromised authoritative servers or registrar accounts. Confidentiality comes from DoT/DoH/DoQ.

</details>

<details>
<summary>Compare DoT and DoH. Which is easier for a network operator to control?</summary>

DoT uses TLS on dedicated port 853, so operators can easily allow, monitor or block it. DoH tunnels DNS inside HTTPS on port 443, mixed with web traffic, so it is harder to distinguish and block, which gives users privacy from the local network but reduces enterprise filtering control. Both only protect the client-to-resolver hop.

</details>

<details>
<summary>How does GeoDNS work, and what are its limits?</summary>

The authoritative server picks an answer based on the querying resolver's IP or the EDNS Client Subnet and returns the nearest or healthiest endpoint. Limits: the resolver may be far from the user if ECS is not used, answers are cached for the TTL so failover is slow, and there is no per-request awareness. Anycast or a layer-7 load balancer complements it.

</details>

## Related

- [[backend/dns-and-hosting]] for registrars, nameserver delegation and hosting setup
- [[what-happens-url]] for DNS as the first step of a page load
- [[udp]] for the transport DNS mostly uses
- [[tls]] for DoT, SNI and ECH
- [[certificates-pki]] for CAA records and ACME DNS challenges
- [[email-protocols]] for MX, SPF, DKIM and DMARC records
- [[network-debugging]] for dig, nslookup and packet captures
- [[network-security-attacks]] for DNS spoofing and amplification
