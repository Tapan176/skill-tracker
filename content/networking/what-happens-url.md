---
title: "What happens when you type a URL"
summary: "The classic interview walk-through: URL parsing, caches, DNS, TCP or QUIC, TLS, HTTP, CDN and load balancers, server work, response and browser rendering, with the latency cost of each step."
parent: null
order: 20
level: beginner
tags: [networking, http, dns, interview]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview
  - https://www.rfc-editor.org/rfc/rfc9293
  - https://www.rfc-editor.org/rfc/rfc8446
  - https://web.dev/articles/critical-rendering-path
---

## TL;DR

Typing `https://www.example.com/shop` and pressing Enter triggers a chain: the browser parses the URL, checks caches, resolves the name to an IP with **DNS**, opens a **TCP** (or **QUIC**) connection, sets up **TLS**, sends an **HTTP** request, which may pass a CDN and load balancer before reaching an application server. The response travels back and the browser parses HTML, fetches subresources and renders pixels. Each step has a cost in round trips, so performance work is mostly about skipping or shortening steps.

## Core idea

### Step 0: parse the input

The browser decides whether what you typed is a URL or a search query. A **URL (Uniform Resource Locator)** has parts:

```text
https://www.example.com:443/shop/item?id=42#reviews
 scheme   host           port path     query   fragment
```

- **Scheme** (`https`) selects the protocol. Browsers also keep an **HSTS list** (HTTP Strict Transport Security): if the host is on it, an `http://` URL is silently upgraded to `https://` before any request leaves.
- **Host** is resolved to an IP. **Port** defaults to 443 for HTTPS, 80 for HTTP.
- **Fragment** (`#reviews`) is never sent to the server; it is used by the browser after the page loads.

Non-ASCII hostnames are converted to **Punycode** (IDNA), for example `münchen.de` becomes `xn--mnchen-3ya.de`.

### Step 1: local caches

Before touching the network the browser checks, in roughly this order:

1. **HTTP cache**: a fresh cached copy (per `Cache-Control`/`Expires`) means no request at all.
2. **Service worker**, if one controls the page.
3. **Browser DNS cache**, then the **OS resolver cache**, then the **hosts file** (`/etc/hosts`).

### Step 2: DNS resolution

**DNS (Domain Name System)** maps `www.example.com` to an IP address. Your machine's **stub resolver** asks a **recursive resolver** (your ISP's, your router's, or a public one such as 1.1.1.1 or 8.8.8.8). On a cache miss the recursive resolver walks the hierarchy:

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as Recursive resolver
  participant Root as Root server
  participant TLD as .com TLD server
  participant Auth as example.com authoritative
  B->>R: www.example.com A?
  R->>Root: www.example.com A?
  Root-->>R: ask .com servers
  R->>TLD: www.example.com A?
  TLD-->>R: ask example.com nameservers
  R->>Auth: www.example.com A?
  Auth-->>R: 93.184.215.14, TTL 300
  R-->>B: 93.184.215.14
```

Answers are cached according to their **TTL**. Modern browsers may also query **HTTPS/SVCB records** (which advertise HTTP/3 support and ECH keys) and ask for both A (IPv4) and AAAA (IPv6) in parallel. Deep dive: [[dns-deep-dive]]. Typical cost: 0 ms if cached, 20-120 ms uncached.

### Step 3: choose an address and connect

With several IPs available, the browser uses **Happy Eyeballs** (RFC 8305): it starts connecting over IPv6, and if that is not established within a few hundred milliseconds it also tries IPv4, using whichever wins. See [[ipv6]].

The packet has to leave your network. The OS sees the destination is not on your subnet, so it sends the frame to the **default gateway** (resolving its MAC with ARP, see [[ethernet-arp-switching]]); routers forward it hop by hop using longest-prefix match ([[routing-and-bgp]]). Your home router does **NAT** to share one public IP ([[nat-and-firewalls]]).

### Step 4: TCP handshake (or QUIC)

For HTTP/1.1 and HTTP/2, the browser opens a **TCP** connection with the three-way handshake: SYN, SYN-ACK, ACK. That costs **1 round trip (RTT)** before data can flow. See [[tcp]].

For HTTP/3 the browser uses **QUIC** over UDP, which merges the transport and TLS handshakes. Browsers learn that a server supports HTTP/3 from an `Alt-Svc` header or an HTTPS DNS record, and race or fall back to TCP when QUIC is blocked. See [[http3-quic]].

### Step 5: TLS handshake

For `https`, **TLS** negotiates keys and authenticates the server. With **TLS 1.3** (RFC 8446) this takes **1 RTT** on top of TCP: the client sends `ClientHello` with its key share and the SNI (server name); the server replies with `ServerHello`, its certificate and `Finished`; the client verifies the certificate chain against trusted roots ([[certificates-pki]]) and both derive session keys. With **session resumption**, TLS 1.3 can send **0-RTT** early data (replayable, so only for idempotent requests). TLS 1.2 needs 2 RTT. See [[tls]].

```mermaid
sequenceDiagram
  participant C as Browser
  participant S as Server
  C->>S: SYN
  S-->>C: SYN-ACK
  C->>S: ACK + ClientHello
  S-->>C: ServerHello, Certificate, Finished
  C->>S: Finished + HTTP request
  S-->>C: HTTP response
```

Counting round trips for a cold HTTPS page over TCP with TLS 1.3: 1 (DNS, if uncached, plus recursion) + 1 (TCP) + 1 (TLS) + 1 (HTTP request/response) = about 4 RTT before the first byte of HTML arrives. HTTP/3 with 1-RTT QUIC saves one; 0-RTT resumption saves another.

### Step 6: the HTTP request

The browser sends something like:

```http
GET /shop HTTP/2
Host: www.example.com
Accept: text/html
Accept-Encoding: gzip, br
Cookie: session=...
```

Version differences: HTTP/1.1 is text, one request at a time per connection (browsers open ~6 connections per host); HTTP/2 multiplexes many streams on one connection with binary framing and header compression (HPACK); HTTP/3 does the same over QUIC. See [[http-evolution]] and [[http2]].

### Step 7: edge, load balancer, server

The IP that DNS returned is often not your origin but a **CDN edge** or **anycast** address ([[routing-and-bgp]]). The path then looks like:

```mermaid
flowchart LR
  B["Browser"] --> E["CDN edge: cache"]
  E -->|"miss"| LB["Load balancer"]
  LB --> W1["Web server 1"]
  LB --> W2["Web server 2"]
  W1 --> A["App code"]
  A --> C["Cache: Redis"]
  A --> DB[("Database")]
```

- The **CDN** serves cached static content and terminates TLS close to the user; on a miss it fetches from the origin.
- The **load balancer** picks a backend (see [[proxies-load-balancers]]); a **reverse proxy** such as nginx may terminate TLS, compress and route.
- The **application** authenticates the request (cookie, token), runs business logic, queries a cache and database ([[backend/caching]]), and renders HTML or JSON.
- It returns a response such as `200 OK` with headers (`Content-Type`, `Cache-Control`, `Set-Cookie`) and body, or `301`/`302` redirects (the browser repeats the process for the new URL), or `4xx`/`5xx` errors.

### Step 8: browser rendering

When the HTML arrives (streamed, so parsing starts before the last byte):

1. **Parse HTML** into the **DOM** tree. The **preload scanner** looks ahead for resources (CSS, JS, images, fonts) and starts fetching them early. Each new hostname repeats DNS, TCP and TLS, unless connections are reused or hinted with `preconnect`.
2. **Parse CSS** into the **CSSOM**. CSS is **render-blocking**: no pixels until the CSS needed is loaded.
3. **JavaScript** blocks the parser unless marked `async` or `defer` (or `type="module"`, which defers by default).
4. DOM + CSSOM produce the **render tree**; the browser runs **layout** (geometry), **paint** (pixels per layer) and **composite** (layers combined on the GPU).
5. Metrics: **TTFB** (time to first byte), **FCP** (first contentful paint), **LCP** (largest contentful paint), **INP** (interaction to next paint).

JavaScript may then fetch more data (`fetch`, WebSocket), repeating HTTP steps on the already open connection.

### Where time goes

| Phase | Typical cost (illustrative) | How to reduce |
| --- | --- | --- |
| DNS | 0-100 ms | Longer TTLs, `dns-prefetch`, fewer hostnames |
| TCP handshake | 1 RTT | Keep-alive, HTTP/2 reuse, HTTP/3 |
| TLS handshake | 1 RTT (TLS 1.3) | TLS 1.3, session resumption, CDN edge near user |
| Request to first byte | RTT + server time | CDN, caching, faster backend |
| Download | size / bandwidth | Compression (br, gzip), image formats, HTTP caching |
| Render | CPU-bound | Less JS, critical CSS, defer scripts |

### Kinds of DNS records, resolvers and HTTP versions involved

The DNS step returns different **record types** depending on what is asked:

| Record | Holds | Used for |
| --- | --- | --- |
| **A** / **AAAA** | IPv4 / IPv6 address | The address the browser connects to |
| **CNAME** | Alias to another name | `www` pointing at a CDN hostname; cannot sit at the zone apex |
| **NS** | Delegated nameservers | Walking from root to TLD to the domain's servers |
| **MX** | Mail servers | Email routing (not used for web) |
| **TXT** | Free text | SPF, DKIM, domain verification |
| **HTTPS / SVCB** | Service parameters (HTTP/3, ECH keys) | Lets the browser skip discovery |
| **SOA**, **PTR**, **SRV**, **CAA** | Zone metadata, reverse lookup, service location, allowed certificate authorities | Operations and security |

Servers also differ by role: a **stub resolver** (in the OS) forwards to a **recursive resolver**, which queries **root**, **TLD** and **authoritative** servers **iteratively**, following referrals. Queries can travel over classic UDP/53, TCP/53, or encrypted transports (**DoH**, **DoT**) that hide the question from the local network.

The HTTP version in step 6 changes the connection pattern:

| Version | Transport | Key traits |
| --- | --- | --- |
| HTTP/1.1 | TCP (+ TLS) | Text, one in-flight request per connection, keep-alive, about 6 parallel connections |
| HTTP/2 | TCP + TLS | Binary multiplexed streams, HPACK headers; TCP head-of-line blocking remains |
| HTTP/3 | QUIC over UDP | Per-stream loss recovery, 0-RTT and 1-RTT setup, connection migration ([[http3-quic]]) |

Redirects also come in kinds: `301` and `308` are permanent (cached by the browser), `302` and `307` are temporary; `307` and `308` preserve the HTTP method while `301` and `302` historically let clients change POST to GET.

## Explained simply

Imagine ordering a pizza by phone.

1. You look up the shop's name in a phone book (**DNS**). If you called last week and remember the number, you skip this (**cache**).
2. You dial and wait for them to pick up and say "hello, can you hear me?" "yes" (**TCP handshake**).
3. You agree on a secret code word so nobody listening on the line can understand the order, and you check the shop is really the shop (**TLS**).
4. You say the order (**HTTP request**). The call may be answered by a local franchise outlet with the standard menu ready (**CDN**), or forwarded to the busiest kitchen's free line (**load balancer**).
5. The kitchen cooks (**application and database**) and the pizza arrives in a box (**response**).
6. You open the box and set the table: plates, drinks, then eat (**rendering** - and extra items like drinks are extra orders, which are the **subresources**).

## Example

### 1. Timing each phase with curl

```bash
# -w prints timing variables, -o /dev/null discards the body, -s silences progress
curl -s -o /dev/null -w "dns: %{time_namelookup}s\nconnect: %{time_connect}s\ntls: %{time_appconnect}s\nttfb: %{time_starttransfer}s\ntotal: %{time_total}s\nhttp: %{http_version}\n" https://www.example.com/
```

Illustrative output:

```text
dns: 0.021s
connect: 0.045s
tls: 0.092s
ttfb: 0.140s
total: 0.151s
http: 2
```

The numbers are cumulative: connect 45 ms means TCP took about 24 ms after DNS (one RTT), TLS ended at 92 ms (about 47 ms for TLS, one RTT plus crypto), and the server needed about 48 ms (TTFB minus TLS). Run it twice: `dns` drops to about 0 on the second run because of the cache.

### 2. Seeing every step by hand

```bash
dig +short www.example.com            # step 2: DNS answer
nc -vz 93.184.215.14 443              # step 4: TCP connect only
openssl s_client -connect www.example.com:443 -servername www.example.com </dev/null 2>/dev/null | head -20   # step 5: TLS, certificate chain
curl -sv https://www.example.com/ -o /dev/null 2>&1 | grep -E "^[<>]"   # step 6-7: HTTP request and response headers
```

`-servername` sets the SNI; without it a multi-site server may return the wrong certificate.

### 3. Round-trip arithmetic

A user in Sydney (RTT to a US origin 200 ms) opens an HTTPS page for the first time, HTTP/2 over TCP, TLS 1.3, resolver cached:

- TCP: 200 ms, TLS: 200 ms, request and first byte: 200 ms + server time 50 ms = **650 ms** before HTML starts arriving.
- With a CDN edge 15 ms away that has the page cached: 15 + 15 + 15 + ~2 = **about 47 ms**.
- With HTTP/3 and a resumed connection to the edge (0-RTT): roughly one RTT, about 17 ms.

This is why CDNs and connection reuse dominate web performance.

## Pitfalls

- **Skipping the "caches first" step.** Many answers jump straight to DNS. Mention browser/HTTP cache, service worker, and HSTS.
- **Forgetting the redirect chain.** `http://` to `https://`, apex to `www`, then to a locale path can cost several full round trips; use HSTS and canonical URLs.
- **Saying the server IP is the origin.** It is commonly a CDN, anycast, or load balancer VIP.
- **Mixing up TCP and TLS round trips.** TCP: 1 RTT. TLS 1.3: 1 more. TLS 1.2: 2 more. QUIC combines them.
- **Assuming rendering starts after the full download.** HTML is parsed as it streams; blocking CSS/JS decide when pixels appear.
- **Ignoring the fragment.** It is never sent to the server, so you cannot use it for server-side logic.
- **Treating 0-RTT as free.** TLS 1.3 0-RTT early data can be replayed by an attacker, so servers should accept it only for safe, idempotent requests.

> **Note:** Interviewers use this question to see how deep you can go and in which direction. Offer the 8-step outline first, then ask "Would you like me to go deeper into DNS, the TLS handshake, or browser rendering?"

## Revision questions

<details>
<summary>Walk me through what happens when you type https://example.com into a browser and press Enter.</summary>

Parse URL (and HSTS check), check HTTP cache and service worker, resolve DNS (browser, OS, recursive resolver, then root/TLD/authoritative on a miss), connect via TCP handshake (or QUIC), do TLS (SNI, certificate validation, key exchange), send the HTTP request, which hits a CDN/load balancer/web server/app/database, return a response, then the browser parses HTML and CSS, fetches subresources, builds DOM/CSSOM, lays out, paints and composites.

</details>

<details>
<summary>How many round trips before the first byte of a cold HTTPS page over TCP with TLS 1.3?</summary>

DNS (if uncached) plus 1 RTT TCP, 1 RTT TLS 1.3, and 1 RTT for the HTTP request and first response byte, so roughly 3 RTT to the server plus DNS. TLS 1.2 adds one more, HTTP/3 removes one.

</details>

<details>
<summary>What is SNI and why does it exist?</summary>

Server Name Indication is a field in the TLS ClientHello that names the host the client wants. It lets one IP address serve many HTTPS sites with different certificates. Without it the server cannot know which certificate to present before decrypting anything. With ECH (Encrypted Client Hello) the name can be hidden from observers.

</details>

<details>
<summary>Why might the same URL hit a different server in different countries?</summary>

DNS-based geo routing or anycast sends the client to the nearest CDN edge or data centre, where a local load balancer picks a backend. The IP in DNS is just an entry point.

</details>

<details>
<summary>What blocks rendering in the browser and how do you avoid it?</summary>

CSS is render-blocking and synchronous scripts block HTML parsing. Inline critical CSS, load the rest asynchronously, mark scripts `defer` or `async`, preload key resources and keep JavaScript small.

</details>

<details>
<summary>What does HSTS do and why does it matter for the first request?</summary>

The `Strict-Transport-Security` header tells the browser to use HTTPS only for the host for a set time, upgrading `http://` locally without a network redirect that an attacker could intercept. The first visit is still exposed unless the domain is in the browser's preload list.

</details>

## Related

- [[network-models]] for the layers each step lives in
- [[dns-deep-dive]], [[tcp]], [[tls]], [[http-evolution]] for the deep dives
- [[proxies-load-balancers]] for the server side of the path
- [[http3-quic]] for how QUIC skips handshakes
- [[backend/how-the-web-works]] and [[backend/http-fundamentals]] for the overview
- [[backend/dns-and-hosting]] for DNS in practice
- [[network-debugging]] for the tools used above
