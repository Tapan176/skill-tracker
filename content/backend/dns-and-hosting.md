---
title: "DNS and hosting"
summary: "How a domain name becomes an IP address: the resolution chain, record types (A, AAAA, CNAME, MX, TXT, NS), TTL and caching, registrars, and the main ways to host a backend: VPS, PaaS, serverless, containers and CDNs."
parent: how-the-web-works
order: 20
level: beginner
tags: [backend, dns, hosting, networking]
updated: 2026-12-09
sources:
  - https://www.cloudflare.com/learning/dns/what-is-dns/
  - https://developer.mozilla.org/en-US/docs/Glossary/DNS
  - https://www.rfc-editor.org/rfc/rfc1034
  - https://www.rfc-editor.org/rfc/rfc9460
  - https://developers.cloudflare.com/cache/
---

## TL;DR

**DNS** (Domain Name System) is the internet's phone book: it turns a name like `api.example.com` into an IP address by asking a chain of servers, and it caches every answer for a time set by the **TTL**. You control a domain by creating **records** (A, AAAA, CNAME, MX, TXT, NS) at your DNS provider. Once the name points somewhere, your code runs on a **host**: a VPS you manage, a PaaS that manages it for you, serverless functions, or containers, usually fronted by a **CDN**.

## Explained simply

### The problem, before any jargon

Computers on the internet find each other by **IP address**, a number such as `203.0.113.10` (IPv4) or `2001:db8::10` (IPv6). People cannot remember numbers like that, and the numbers change whenever a service moves to a new server. So we use names like `api.example.com`. Something has to turn the name into the current address before your browser can connect, and it has to do it in milliseconds, for billions of names, without one central computer that everyone depends on.

That something is **DNS**, the Domain Name System: a worldwide, distributed phone book. Once a name points at an address, the second question is what actually sits at that address and answers requests. That is **hosting**: the server, platform or service that runs your code.

### The picture to keep in your head

Imagine you want to phone a friend but only know her name.

- You ask a directory enquiries service. That service is the **recursive resolver**: a server, run by your internet provider or a public service such as Cloudflare's `1.1.1.1` or Google's `8.8.8.8`, that does the searching for you and remembers answers.
- Your phone itself keeps a tiny list of recent numbers. That is the **stub resolver**, the small DNS client built into your operating system and browser.
- Directory enquiries does not know every number. It starts at the top: a national index that only knows which regional directory handles each surname. That is a **root server**. Names are read right to left, so for `api.example.com.` the root (the final dot) comes first, then `com`.
- The regional directory for `.com` is the **TLD server** (top-level domain). It does not know the number either, but it knows which office keeps the records for `example.com`. Each "ask over there instead" answer is a **referral**.
- That office is the **authoritative nameserver**: the server that holds the real entries for the domain, usually run by your DNS provider. It gives the final answer.
- Each entry in the office's book is a **record**. An **A** record maps a name to an IPv4 address, **AAAA** to an IPv6 address, **CNAME** says "this name is an alias, look up that other name instead", **MX** says where email goes, **TXT** holds free text (often used to prove you own the domain), **NS** says which nameservers are responsible.
- Every answer comes with a "good for N seconds" note: the **TTL** (time to live). Until it runs out, anyone who cached the answer reuses it without asking again.

### Step by step: the first and second lookup of api.example.com

Assume the authoritative record is `api.example.com. 300 IN A 203.0.113.10` (TTL 300 seconds) and every cache starts empty.

1. The browser checks its own cache, then the operating system's cache. Nothing. It asks the recursive resolver.
2. The resolver checks its cache. Nothing (a **cache miss**). It asks a root server: "api.example.com?" The root replies: "I do not know; ask the `.com` servers", with their addresses.
3. The resolver asks a `.com` TLD server. Reply: "ask `ns1.dnsprovider.net`", which is the domain's **NS record**.
4. The resolver asks `ns1.dnsprovider.net`. Reply: `203.0.113.10`, TTL 300.
5. The resolver stores that answer for 300 seconds and returns it. The browser now opens a connection to `203.0.113.10`. DNS is done; HTTP takes over.
6. Two minutes later, someone else using the same resolver asks for the same name. The resolver still has it, with about 180 seconds left, and answers instantly. Steps 2 to 4 are skipped.
7. After 300 seconds the cached entry expires and the next lookup repeats steps 2 to 4 (though the resolver usually still remembers the `.com` and `example.com` referrals, which have much longer TTLs).

| Lookup | Who answers | Servers contacted by the resolver | TTL returned |
| --- | --- | --- | --- |
| First (t = 0 s) | authoritative, via resolver | root, `.com`, authoritative | 300 |
| Second (t = 120 s) | resolver cache | none | about 180 |
| Third (t = 310 s) | authoritative again | authoritative only (referrals cached) | 300 |

You can watch this yourself: `dig +trace api.example.com` walks the chain, and two plain `dig` queries 10 seconds apart show the TTL counting down.

### Why changes are not instant

When you edit a record, nothing is pushed to the world. Old answers simply stay in caches until their TTL runs out. That delay is what people call **propagation**. The standard trick before moving a server: lower the TTL to 60 to 300 seconds a day ahead, wait for the old TTL to pass, change the record, then raise the TTL again. Also check where your records actually live: the registry lists your domain's nameservers, and only records at that provider count.

Two rules that catch beginners: a CNAME cannot share a name with other records, so you usually cannot put one at the bare domain (`example.com`) and must use an A record or your provider's ALIAS feature instead; and for MX records the lowest priority number is tried first.

### Who sells you the name

You rent a domain yearly from a **registrar** (a retailer such as Namecheap or Cloudflare Registrar), which tells the **registry** (the operator of the TLD, such as Verisign for `.com`) which nameservers are responsible. Your **DNS host** runs those nameservers; it may be the registrar or a different company. Turn on auto-renew and registrar lock so nobody else can grab the name.

### Hosting options in one sentence each

- **VPS** (virtual private server): you rent a virtual machine and handle the operating system, security patches and deploys yourself. Full control, most work.
- **PaaS** (platform as a service, such as Render or Fly.io): you push code; the platform runs it, handles TLS and scaling. Less control, much less work.
- **Serverless functions** (such as AWS Lambda): you upload a function that runs per request and scales to zero; the first request after idling waits for a **cold start**.
- **Managed containers** (such as Cloud Run): you ship a container image; the provider runs and scales it.
- **CDN** (content delivery network): a worldwide fleet of edge servers that keep copies of your content near users and fetch from your **origin** server only on a cache miss.

### How you will use this

- Pointing a new domain at your app: add an A/AAAA record for the bare domain and CNAMEs for subdomains like `www` or `api`.
- Setting up email or verifying a domain for a service: add the MX and TXT records the provider gives you.
- Something is "unreachable": run `dig` against your resolver and against the authoritative server; if they disagree, you are looking at caching, not code.
- Planning a migration: lower the TTL first.
- Choosing hosting: weigh how much operations work you can take on, how spiky traffic is, and whether you need long-running connections.

## Core idea

Computers talk to each other with **IP addresses** (`93.184.216.34` for IPv4, `2606:2800:220:1:248:1893:25c8:1946` for IPv6). Humans remember names. DNS is a globally distributed database that maps names to data, most often addresses. Nothing in HTTP or TCP knows about names; the browser resolves the name first and only then connects to the address.

### The cast of servers

- **Stub resolver**: a tiny client built into your operating system or browser. It asks a recursive resolver and keeps a small cache.
- **Recursive resolver** (also **recursor**): a server, usually run by your ISP or a public service such as Cloudflare `1.1.1.1` or Google `8.8.8.8`, that does the legwork of walking the hierarchy and caches the results for many users.
- **Root servers**: 13 named server identities (`a.root-servers.net` to `m.root-servers.net`), each served by hundreds of machines through **anycast** (many machines sharing one IP, the network sends you to the nearest). They know who runs each top-level domain.
- **TLD servers**: servers for a **top-level domain** such as `.com`, `.org` or `.dev`. They know which servers are responsible for each domain registered below them.
- **Authoritative nameservers**: the servers that hold the real records for a domain (for example the ones at your DNS provider). They give the final answer.

A domain is read right to left, forming a tree: `api.example.com.` means the root (the trailing dot), then `com`, then `example`, then `api`. Each dot-separated piece is a **label**. A **zone** is the part of the tree one set of nameservers is responsible for, and a **subdomain** is any name below your domain (`api`, `www`, `staging.api`).

### Resolution step by step

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as Recursive resolver
  participant Root as Root server
  participant TLD as com TLD server
  participant Auth as Authoritative NS
  B->>R: A record for api.example.com?
  Note over R: Cache miss
  R->>Root: api.example.com?
  Root-->>R: Ask the com servers
  R->>TLD: api.example.com?
  TLD-->>R: Ask ns1.dnsprovider.net
  R->>Auth: api.example.com?
  Auth-->>R: 203.0.113.10 TTL 300
  R-->>B: 203.0.113.10
  Note over R: Cached for 300 seconds
```

1. The browser checks its own cache, then the OS cache (and the `hosts` file). If it finds nothing, it asks the recursive resolver.
2. The resolver checks its cache. On a miss it asks a **root server**, which replies with a **referral**: "I do not know, but here are the `.com` servers."
3. The resolver asks a `.com` TLD server, which replies with another referral: the **NS records** for `example.com`.
4. The resolver asks the authoritative nameserver, which returns the actual answer.
5. The resolver caches the answer and returns it. Next time anyone asks, steps 2 to 4 are skipped until the TTL expires.

DNS normally runs over **UDP port 53** (small, fast) and falls back to **TCP** for large answers. Plain DNS is unencrypted; **DNS over HTTPS (DoH)** and **DNS over TLS (DoT)** encrypt the stub-to-resolver hop. **DNSSEC** adds cryptographic signatures so a resolver can detect forged answers; it protects integrity, not privacy.

### Record types

A **resource record** is one line of data in a zone: a **name**, a **type**, a **TTL** and a **value**.

| Type | Maps | Example value | Used for |
| --- | --- | --- | --- |
| **A** | name to IPv4 address | `203.0.113.10` | Pointing a name at a server |
| **AAAA** | name to IPv6 address | `2001:db8::10` | Same, for IPv6 ("quad-A") |
| **CNAME** | name to another name (an alias) | `myapp.herokuapp.com.` | Pointing a subdomain at a provider |
| **MX** | domain to mail server, with priority | `10 mail.example.com.` | Where email for the domain goes |
| **TXT** | name to free text | `"v=spf1 include:_spf.google.com ~all"` | Email auth (SPF, DKIM, DMARC), domain ownership proofs |
| **NS** | zone to its nameservers | `ns1.dnsprovider.net.` | Delegation: who is authoritative |
| **SOA** | zone metadata | serial, refresh, retry | One per zone; managed by your provider |
| **CAA** | which CAs may issue certificates | `0 issue "letsencrypt.org"` | Restricting TLS certificate issuance |
| **SRV** | service to host and port | `10 5 5060 sip.example.com.` | Service discovery for some protocols |

Details that trip people up:

- A **CNAME** says "this name is really that other name; look up that one instead." A CNAME cannot coexist with any other record at the same name. That is why you usually cannot put a CNAME at the **apex** (also called the root or naked domain, `example.com` itself), where NS, SOA and MX records must live. Many providers work around this with a non-standard **ALIAS** or **ANAME** record, or "CNAME flattening", which resolves the target for you and returns plain A/AAAA records.
- An **MX** record's priority is a number; **lower wins**. Mail goes to the lowest number first and falls back to higher ones.
- **TXT** records can hold several strings; email providers ask you to add them to prove you own the domain.
- A name can have several A records. Resolvers return them all (often rotated), which is a crude form of **DNS round robin** load balancing with no health checks.
- Newer **HTTPS** and **SVCB** records (RFC 9460) let a name advertise HTTP/3 support and alternative endpoints so browsers can skip a step.

### TTL and caching

The **TTL** (time to live) is a number of seconds telling every cache how long it may keep the answer. A TTL of `300` means up to 5 minutes. Caches exist at every level (browser, OS, resolver), so a change you make is not seen everywhere at once. This is called **propagation**, though nothing is really pushed: old cached answers simply expire.

| TTL | Effect |
| --- | --- |
| Low (60 to 300 s) | Changes take effect quickly, more queries hit your nameservers, slightly slower first lookups |
| High (3600 to 86400 s) | Fewer queries, faster on average, but a wrong or outdated record lingers |

The standard migration trick: a day before moving a server, **lower the TTL** to 60 to 300 seconds. Wait for the old TTL to pass, then change the record, then raise the TTL again afterwards. Resolvers also cache **negative answers** (`NXDOMAIN`, "this name does not exist"), so creating a record right after someone looked it up can appear broken for a while. Some resolvers and ISPs ignore very low TTLs; never rely on DNS for instant failover.

### Domains and registrars

A **domain name** is something you rent, usually yearly, not buy. Three roles are involved:

- **Registry**: the organisation that runs a TLD (Verisign for `.com`). It keeps the master database of who has which domain.
- **Registrar**: a retail company authorised to sell domains (Namecheap, Porkbun, Cloudflare Registrar, Google/Squarespace Domains successors, GoDaddy). You pay them and they update the registry.
- **DNS host**: the provider that runs the authoritative nameservers with your records. It is often the registrar by default, but it does not have to be.

The link between them is the **NS records at the registry**. If you buy `example.com` at registrar A but want Cloudflare to serve the DNS, you add the domain at Cloudflare, get two nameserver names, and set those as the domain's nameservers in registrar A's panel. From then on, records you edit at Cloudflare are what the world sees; records left in registrar A's panel are ignored. Remember to enable **auto-renew** and **registrar lock**, and verify the contact email: an expired domain can be taken by someone else.

### Hosting options

Once DNS points at an IP, something must answer. The options trade control against effort:

| Option | You manage | Provider manages | Examples | Good for |
| --- | --- | --- | --- | --- |
| **Bare metal / VPS** (virtual private server) | OS, patching, firewall, runtime, deploys, backups | Hardware, virtualisation | Hetzner, DigitalOcean, Linode, AWS EC2, Vultr | Full control, predictable cost, learning |
| **PaaS** (platform as a service) | Your code and config | OS, runtime, scaling, TLS, routing | Render, Railway, Fly.io, Heroku, Google App Engine | Shipping fast with little ops |
| **Serverless functions** | Function code only | Everything else, scales to zero | AWS Lambda, Cloudflare Workers, Vercel Functions | Spiky traffic, event handlers, small APIs |
| **Containers (managed)** | Container image and its config | Servers, scheduling, networking | AWS ECS/Fargate, Google Cloud Run, Azure Container Apps, Kubernetes | Portable services, microservices |
| **Static hosting + CDN** | Built files | Everything | Cloudflare Pages, Netlify, GitHub Pages, S3 + CDN | Sites and SPAs with no server code |

Questions that guide the choice: how much operations work can you afford, does traffic spike or stay steady, do you need long-running processes or WebSockets (awkward on some serverless platforms), and how worried are you about **lock-in** (how hard it is to move away). A **cold start** is the extra delay when a serverless function or scale-to-zero container must boot for the first request. See [[devops/docker-basics]] for containers and [[devops/deployment-strategies]] for rolling out new versions.

### CDNs

A **CDN** (content delivery network) is a worldwide fleet of **edge servers** that cache copies of your content close to users. Because of anycast and smart DNS, a user in Tokyo reaches a Tokyo edge instead of your origin in Virginia. On a **cache hit** the edge answers directly; on a **miss** it fetches from the **origin** (your server), stores the copy and serves it. Headers such as `Cache-Control: public, max-age=3600` tell the CDN how long to keep a response, as explained in [[caching]].

Beyond caching, CDNs terminate TLS near the user, absorb **DDoS** (distributed denial-of-service) floods, compress responses, and run code at the edge. The usual setup is `www.example.com` as a CNAME to the CDN, and the CDN configured with your origin address.

```mermaid
flowchart LR
  U["User"] --> E["CDN edge"]
  E -->|"cache hit"| U
  E -->|"cache miss"| O["Origin server"]
  O --> E
  D["DNS"] -.->|"CNAME to CDN"| E
```

## Example

You need `dig` (Linux and macOS: package `dnsutils` or `bind-utils`; Windows: use `nslookup` or WSL). Replace `example.com` with a domain you own where noted.

### 1. Walk the resolution chain yourself

```bash
# +trace makes dig act like a recursive resolver: root -> TLD -> authoritative
dig +trace www.example.com A
```

Abridged expected output:

```text
.                  518400 IN NS a.root-servers.net.        # step 1: root servers
com.               172800 IN NS a.gtld-servers.net.        # step 2: referral to .com
example.com.       172800 IN NS a.iana-servers.net.        # step 3: referral to the zone's NS
www.example.com.     300  IN A  93.184.216.34              # step 4: the final answer (TTL 300)
```

The number in the second column is the TTL in seconds. Run a normal query twice against a resolver and watch it count down:

```bash
dig @1.1.1.1 example.com A +noall +answer   # first query, shows the full TTL
sleep 10
dig @1.1.1.1 example.com A +noall +answer   # TTL is now about 10 lower, proving it is cached
```

### 2. Inspect each record type

```bash
dig example.com A    +short   # IPv4 address(es)
dig example.com AAAA +short   # IPv6 address(es)
dig example.com MX   +short   # mail servers, e.g. "10 mail.example.com."
dig example.com NS   +short   # who is authoritative
dig example.com TXT  +short   # SPF and verification strings
dig www.github.com CNAME +short   # alias chain: prints the target name
```

Expected shape of the output (values vary):

```text
93.184.216.34
2606:2800:21f:cb07:6820:80da:af6b:8b2c
0 .
a.iana-servers.net.
b.iana-servers.net.
"v=spf1 -all"
```

An MX of `0 .` is a "null MX": the domain explicitly accepts no email.

### 3. A zone file and a safe migration plan

This is what records for your own domain look like at a provider (BIND zone file syntax; most dashboards show the same fields in a table).

```text
; name           ttl   class type  value
@                3600  IN    A     203.0.113.10            ; apex -> your VPS
@                3600  IN    AAAA  2001:db8::10            ; same host over IPv6
www              3600  IN    CNAME example.com.              ; www is an alias for the apex
api              300   IN    CNAME myapp.onrender.com.       ; subdomain pointing at a PaaS
@                3600  IN    MX    10 mail.example.com.      ; lowest number is tried first
@                3600  IN    TXT   "v=spf1 include:_spf.google.com ~all"
@                3600  IN    CAA   0 issue "letsencrypt.org" ; only Let's Encrypt may issue certs
```

Moving `api` from one host to another with little downtime:

```bash
dig api.example.com +noall +answer      # 1. note the current TTL (say 3600)
# 2. at the DNS provider: set the api TTL to 60, then wait at least 3600 s (the OLD TTL)
# 3. change the CNAME value to the new host
dig @ns1.dnsprovider.net api.example.com +short   # 4. verify the authoritative server serves the new value
dig @1.1.1.1 api.example.com +short               # 5. check a public resolver; repeat until it matches
# 6. after a day of stability, raise the TTL back to 3600
```

## Pitfalls

- **Putting a CNAME at the apex.** It breaks MX and NS records at that name and is rejected by most providers. Use an A/AAAA record, or your provider's ALIAS/ANAME or CNAME-flattening feature.
- **Expecting changes to be instant.** Cached answers live until their TTL ends, including negative answers. Lower the TTL before a planned change, and wait out the old TTL.
- **Editing records at the wrong place.** Records only matter at the provider whose nameservers the registry lists. Check with `dig example.com NS +short` before debugging anything else.
- **Forgetting the trailing dot in zone files.** `mail.example.com` without a dot is read as `mail.example.com.example.com.`. Always end fully-qualified names with a dot in raw zone files.
- **Letting a domain expire or sit unlocked.** Enable auto-renew, a registrar lock and a monitored contact address. Dangling DNS records pointing at deleted cloud resources can also be hijacked (a **subdomain takeover**); remove records when you delete the service.
- **Using DNS round robin as high availability.** DNS does not know whether a server is healthy. Use a load balancer or health-checked DNS failover; see [[web-servers-reverse-proxies]].
- **Picking hosting only by price or hype.** Check cold starts, connection limits, WebSocket support, egress costs and exit paths before committing.

> **Note:** DNS is the most common hidden cause of "it works on my machine" outages. When something is mysteriously unreachable, run `dig` against both your resolver and the authoritative server first: if they disagree, you are looking at a caching problem, not a code problem.

## Revision questions

<details>
<summary>Walk me through what happens when a browser resolves www.example.com for the first time.</summary>

The browser and OS caches miss, so the stub resolver asks the recursive resolver. The recursive resolver asks a root server, which refers it to the `.com` TLD servers; the TLD servers refer it to the authoritative nameservers for `example.com`; those return the A or AAAA record with a TTL. The recursive resolver caches the answer for that TTL and returns it to the browser, which then opens a connection to the IP address.

</details>

<details>
<summary>Why can't you normally create a CNAME record at the root of a domain, and what do people do instead?</summary>

A CNAME must be the only record at its name, but the apex already needs SOA and NS records (and usually MX). Providers offer ALIAS/ANAME records or CNAME flattening, which resolve the target on the server side and answer with plain A/AAAA records, or you simply use A/AAAA records with a fixed IP.

</details>

<details>
<summary>You are moving a site to a new server. How do you use TTL to minimise downtime?</summary>

A day or so before the move, lower the record's TTL to something like 60 to 300 seconds and wait for the old TTL to expire so every cache holds the short-lived value. Then change the record, verify with `dig` against the authoritative server and public resolvers, and raise the TTL again once things are stable.

</details>

<details>
<summary>What is the difference between a registrar and a DNS host?</summary>

The registrar sells and renews the domain and tells the registry which nameservers are responsible for it. The DNS host runs those nameservers and stores your records. They can be the same company, but separating them is common, for example buying at one registrar and pointing the NS records at Cloudflare.

</details>

<details>
<summary>Compare a VPS, a PaaS and serverless functions for hosting a small API.</summary>

A VPS gives full control and flat pricing but you patch, secure and deploy it yourself. A PaaS runs your code with TLS, scaling and deploys handled for you, at a higher price per unit and with some lock-in. Serverless scales to zero and charges per invocation, which suits spiky traffic, but has cold starts, execution time limits and awkward support for long-lived connections.

</details>

<details>
<summary>What does a CDN do on a cache miss, and how does a user end up at the nearest edge?</summary>

On a miss the edge server fetches the resource from the origin, stores it according to the cache headers and returns it, so later users get it from the edge. Users reach the nearest edge through anycast routing or DNS answers that depend on the resolver's location, so the same hostname maps to different machines in different regions.

</details>

## Related

- [[how-the-web-works]] for the full journey from URL to rendered page
- [[web-servers-reverse-proxies]] for what runs behind the IP address DNS gives you
- [[http-fundamentals]] for the requests sent once the name is resolved
- [[caching]] for browser, CDN and application caching strategies
- [[devops/networking-basics]] for IP addressing, ports and subnets
- [[devops/deployment-strategies]] for releasing new versions to your hosts
