---
title: "HTTP/1.0 to HTTP/3"
summary: "How HTTP evolved from HTTP/0.9 to HTTP/3: connection reuse, pipelining, multiplexing, head-of-line blocking at two layers, header compression, and what changed in each version and why."
parent: null
order: 80
level: intermediate
tags: [networking, http, http2, http3]
updated: 2026-12-08
sources:
  - https://www.rfc-editor.org/rfc/rfc9110
  - https://www.rfc-editor.org/rfc/rfc9112
  - https://www.rfc-editor.org/rfc/rfc9113
  - https://www.rfc-editor.org/rfc/rfc9114
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Evolution_of_HTTP
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Connection_management_in_HTTP_1.x
---

## TL;DR

HTTP started as a one-line text protocol over a new TCP connection per request. Each version attacked the same bottleneck: **latency from too many round trips and queued requests**. HTTP/1.1 added persistent connections and the `Host` header, HTTP/2 added binary multiplexing and header compression over one TCP connection, and HTTP/3 moved to QUIC over UDP to remove TCP head-of-line blocking. The semantics (methods, status codes, headers) stayed the same; only how messages travel changed.

## Core idea

For the basics of requests, methods and status codes read [[backend/http-fundamentals]] first. This topic is about **how messages are carried**, which is what interviewers mean by "HTTP/1.1 vs 2 vs 3".

### Semantics vs wire format

Since 2022 the IETF separates the two: **HTTP semantics** (RFC 9110: methods, status codes, headers, caching rules in RFC 9111) are shared by all versions, while each version defines a **message syntax and transport mapping**: HTTP/1.1 (RFC 9112, text over TCP), HTTP/2 (RFC 9113, binary frames over TCP+TLS), HTTP/3 (RFC 9114, binary frames over QUIC). An application written against `GET /users` works unchanged on all three.

### The timeline

| Version | Year | Transport | Format | Headline change |
| --- | --- | --- | --- | --- |
| **HTTP/0.9** | 1991 | TCP | Text, one line `GET /page` | Only GET, only HTML, no headers or status codes; connection closed after the response |
| **HTTP/1.0** | 1996 (RFC 1945) | TCP | Text | Headers, status codes, methods (GET, HEAD, POST), content types; **one connection per request** |
| **HTTP/1.1** | 1997, revised 1999 and 2014, now RFC 9112 (2022) | TCP | Text | Persistent connections by default, `Host` header (virtual hosting), chunked transfer, caching controls, range requests, pipelining, `100-continue`, more methods |
| **HTTP/2** | 2015 (RFC 7540, now RFC 9113) | TCP + TLS in practice | **Binary frames** | Multiplexed streams on one connection, HPACK header compression, prioritisation, flow control |
| **HTTP/3** | 2022 (RFC 9114) | **QUIC over UDP** (TLS 1.3 built in) | Binary frames | Per-stream loss recovery (no TCP head-of-line blocking), faster handshake, connection migration, QPACK |

(SPDY, Google's 2009 experiment, was the prototype that became HTTP/2; Google's gQUIC became the IETF QUIC.)

### Problem 1: the cost of connections

Opening a TCP connection costs one round trip (SYN, SYN-ACK, ACK) and HTTPS adds more for TLS ([[tcp]], [[tls]]). With a 100 ms RTT:

```
HTTP/1.0 over TLS 1.2, new connection per request:
  TCP handshake      1 RTT  = 100 ms
  TLS 1.2 handshake  2 RTT  = 200 ms
  Request/response   1 RTT  = 100 ms
  Total               400 ms before the first byte of content arrives, per resource
```

A page with 80 resources paid this 80 times. Also, a fresh TCP connection starts in **slow start** with a small congestion window ([[tcp-congestion-control]]), so short-lived connections never reach full speed.

### Connection management styles

| Style | How it works | Version | Verdict |
| --- | --- | --- | --- |
| **Short-lived connection** | Open, one request, close | HTTP/1.0 default | Wasteful |
| **Persistent (keep-alive) connection** | Reuse one TCP connection for sequential requests; HTTP/1.0 needed `Connection: keep-alive`, HTTP/1.1 does it by default and closes with `Connection: close` | HTTP/1.1 | Removes repeated handshakes, still one request at a time per connection |
| **Parallel connections** | Browser opens up to about 6 connections per host | HTTP/1.1 browsers | Workaround for serial requests; costs memory, handshakes and fairness |
| **Domain sharding** | Spread assets across `static1.`, `static2.` hostnames to get more than 6 parallel connections | HTTP/1.1 hack | Counter-productive on HTTP/2 |
| **Pipelining** | Send several requests without waiting for responses; responses must come back in order | HTTP/1.1 (RFC), effectively unused | Broken by HOL blocking and buggy proxies; browsers disabled it |
| **Multiplexing** | Many request/response pairs interleaved as independent **streams** on one connection | HTTP/2, HTTP/3 | The real fix |

### Head-of-line blocking (two kinds)

**Head-of-line (HOL) blocking** means one slow item at the front of a queue holds up everything behind it.

1. **HTTP-level HOL blocking (HTTP/1.1).** On a connection, a response must finish before the next starts. A slow 5 MB download or a slow API call blocks small requests queued behind it. Browsers mitigate with 6 connections per host. **Fixed by HTTP/2 multiplexing.**
2. **TCP-level HOL blocking (HTTP/2 over TCP).** HTTP/2 interleaves many streams, but TCP delivers one ordered byte stream. If a single packet is lost, TCP holds back **all** later bytes, including data for other streams that already arrived, until the retransmission arrives. On lossy mobile networks one HTTP/2 connection can be worse than six HTTP/1.1 connections. **Fixed by HTTP/3**, where QUIC tracks loss per stream.

```mermaid
flowchart TB
  subgraph H1["HTTP/1.1"]
    A1["Conn 1: req A then B then C"]
    A2["Conn 2: req D then E"]
  end
  subgraph H2["HTTP/2"]
    B1["One TCP conn: streams A B C D E interleaved"]
    B2["One lost packet stalls all streams"]
    B1 --> B2
  end
  subgraph H3["HTTP/3"]
    C1["One QUIC conn: streams A B C D E"]
    C2["Loss stalls only the affected stream"]
    C1 --> C2
  end
```

### Header overhead and compression

HTTP headers are repetitive: every request repeats `User-Agent`, `Accept`, and often multi-kilobyte `Cookie` values. HTTP/1.x sends them uncompressed as text every time, which can exceed the size of a small body and overflow the first TCP congestion window. Compression approaches:

| Scheme | Version | Idea |
| --- | --- | --- |
| None (plain text) | HTTP/1.x | Resend all headers each time |
| **HPACK** | HTTP/2 (RFC 7541) | Static table of 61 common headers, per-connection dynamic table, Huffman coding; deliberately not gzip because of the **CRIME** attack that leaked secrets through compressed size |
| **QPACK** | HTTP/3 (RFC 9204) | Like HPACK but designed so out-of-order stream delivery cannot cause head-of-line blocking; uses dedicated encoder and decoder streams |

### Other notable improvements by version

- **HTTP/1.1**: `Host` header lets many sites share one IP; **chunked transfer encoding** streams bodies of unknown length; **conditional requests** (`ETag`, `If-None-Match`, 304) and `Cache-Control` for caching; **range requests** for resumable downloads and video seeking; **content negotiation**; the `Upgrade` mechanism (used to switch to WebSockets, see [[backend/websockets-realtime]]).
- **HTTP/2**: binary framing (simpler and less error-prone to parse than text), **stream prioritisation**, per-stream and connection **flow control**, server push (later removed in practice), `:authority` pseudo-header, connection coalescing for multiple hostnames sharing one certificate.
- **HTTP/3**: faster setup (1 RTT, or 0 RTT on resumption), **connection migration** (a phone switching from Wi-Fi to cellular keeps its connection thanks to connection IDs), always encrypted, user-space implementation that can evolve faster than kernel TCP.

### How a client chooses a version

- For `https://`, the client and server pick HTTP/1.1 or HTTP/2 during the TLS handshake using **ALPN** (Application-Layer Protocol Negotiation; identifiers `http/1.1`, `h2`, `h3`). See [[tls]].
- HTTP/3 cannot be discovered that way because it uses UDP. The server advertises it with an **Alt-Svc** response header (`Alt-Svc: h3=":443"; ma=86400`) or a DNS **HTTPS** record ([[dns-deep-dive]]), and the client tries QUIC next time, falling back to TCP if UDP is blocked. Browsers often race both ("happy eyeballs" style).
- **h2c** is cleartext HTTP/2 without TLS; browsers do not support it, but gRPC internals and some proxies use it.
- Plain `http://` with no TLS stays HTTP/1.1 in browsers.

Version usage on the open web (as of late 2026, approximate figures from public surveys such as W3Techs and Cloudflare Radar): HTTP/2 is used by a majority of sites, HTTP/3 by a substantial and growing minority, and HTTP/1.1 remains common for APIs, internal traffic, bots and older clients. Treat exact percentages as moving targets.

## Explained simply

Picture ordering food at a counter. **HTTP/1.0** is walking up, ordering one dish, paying, and leaving, then queuing again for the next dish. **HTTP/1.1 keep-alive** is staying at the counter for several orders, but the cook handles them strictly one after another. Browsers open six counters at once to go faster. **HTTP/2** is one counter where the cook works on all your dishes at once and hands them over as they finish, written on a shorthand menu (HPACK) so you do not repeat your full name each time; but all dishes travel on one conveyor belt (TCP), and if one tray falls off, the whole belt stops until it is replaced. **HTTP/3** gives each dish its own lane (QUIC streams), so a dropped tray only delays that lane.

## Example

### Seeing the versions with curl

```bash
# Force HTTP/1.1 and show the request/response lines
$ curl -sI --http1.1 https://example.com -o /dev/null -w "%{http_version}\n"
1.1

# Negotiate HTTP/2 via ALPN
$ curl -sI --http2 https://example.com -o /dev/null -w "%{http_version}\n"
2

# HTTP/3 (needs a curl built with HTTP/3 support: check `curl -V` for HTTP3)
$ curl -sI --http3 https://cloudflare.com -o /dev/null -w "%{http_version}\n"
3

# See what a server advertises for HTTP/3
$ curl -sI https://cloudflare.com | grep -i alt-svc
alt-svc: h3=":443"; ma=86400
```

### Timing the connection reuse benefit

```bash
# Two requests on one connection (keep-alive) vs two separate curls
$ curl -s -o /dev/null -o /dev/null https://example.com https://example.com \
    -w "connect=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s\n"
connect=0.021s tls=0.063s total=0.092s     # first transfer pays handshakes
connect=0.000s tls=0.000s total=0.024s     # second reuses the connection
```

(Numbers illustrative; yours will differ.) The second line shows zero connect and TLS time because curl reused the connection.

### Worked comparison: 100 small resources, 50 ms RTT, no loss (illustrative)

```
HTTP/1.1, 6 connections, requests are serial per connection:
  about ceil(100 / 6) = 17 request waves x 50 ms = 850 ms, plus handshakes for 6 connections
HTTP/2, one connection, all 100 requests sent at once:
  about 1 RTT for requests + transfer time = roughly 50 ms plus bandwidth time
HTTP/3 with 2 percent packet loss:
  HTTP/2 stalls whole connection on each loss; HTTP/3 stalls only affected streams
```

Real results depend on bandwidth, server concurrency limits and loss; the point is the structure of the cost.

### A raw HTTP/1.1 exchange

```
GET /index.html HTTP/1.1          <- request line
Host: example.com                  <- mandatory in 1.1
Connection: keep-alive

HTTP/1.1 200 OK
Content-Type: text/html
Content-Length: 1256
```

## Pitfalls

- **Believing HTTP/2 always beats HTTP/1.1.** On high-loss networks TCP HOL blocking can make it slower; on a single large download it makes no difference.
- **Keeping HTTP/1.1 optimisations on HTTP/2.** Domain sharding, spriting and aggressive file concatenation hurt under multiplexing and cache granularity. Use fewer hostnames so one connection is shared.
- **Treating server push as a feature to use.** It was rarely beneficial and Chrome removed support; use `103 Early Hints` and `<link rel=preload>`.
- **Blocking UDP/443 in firewalls** and then wondering why HTTP/3 never activates. Clients silently fall back to TCP, so also keep TCP 443 open.
- **Assuming pipelining equals multiplexing.** Pipelining still returns responses in order and is effectively dead.
- **Ignoring idle timeouts.** Load balancers and servers close idle keep-alive connections; clients that reuse a connection just closed may get a reset on the first request and need retry logic for idempotent calls.
- **Mixing up semantics and transport** in interviews: status codes and methods did not change between versions.

> **Note:** HTTP/2 and HTTP/3 are almost always deployed in front of the app by a CDN, reverse proxy or load balancer (nginx, Envoy, Cloudflare). Your application often still speaks HTTP/1.1 to that proxy, so check each hop (see [[proxies-load-balancers]]).

## Revision questions

<details>
<summary>What problem did persistent connections in HTTP/1.1 solve, and what problem remained?</summary>

They remove the repeated TCP and TLS handshakes and keep the TCP congestion window warm by reusing a connection for several requests. The remaining problem is HTTP-level head-of-line blocking: requests on one connection are answered serially, so a slow response delays everything behind it, which browsers worked around with about six parallel connections per host.

</details>

<details>
<summary>What is head-of-line blocking, and how do HTTP/2 and HTTP/3 each address it?</summary>

It is a queue where the first item blocks the rest. HTTP/2 removes the HTTP-level form by multiplexing independent streams on one connection, but TCP still delivers a single ordered byte stream, so one lost packet stalls all streams. HTTP/3 runs over QUIC, which retransmits and orders per stream, so loss only delays the affected stream.

</details>

<details>
<summary>Why did HTTP/2 introduce HPACK instead of using gzip for headers?</summary>

Compressing headers with a general-purpose stream compressor made secrets such as cookies recoverable through size changes (the CRIME attack). HPACK uses a static table, a per-connection dynamic table and Huffman coding, which gives good savings without that side channel.

</details>

<details>
<summary>How does a browser end up using HTTP/3 if the first connection is over TCP?</summary>

HTTP/3 cannot be negotiated through TLS ALPN on a TCP connection, so the server advertises it via an `Alt-Svc: h3=":443"` header or a DNS HTTPS record. The client then attempts a QUIC connection on UDP 443 and falls back to HTTP/2 or 1.1 if it fails.

</details>

<details>
<summary>What did the Host header make possible?</summary>

Virtual hosting: many domains served from one IP address and port, because the server can pick the site from the `Host` value. HTTP/1.0 had no such requirement, so each site needed its own IP.

</details>

<details>
<summary>Is HTTP/2 or HTTP/3 faster for a single large file download on a clean network?</summary>

Usually no meaningful difference. Multiplexing and loss isolation help many concurrent small requests and lossy or mobile networks; a single bulk transfer is bounded by bandwidth and congestion control. HTTP/3 can add a small setup gain through a 1-RTT handshake.

</details>

## Related

- [[http2]] for binary framing, HPACK and flow control in depth
- [[http3-quic]] for QUIC, 0-RTT and connection migration
- [[backend/http-fundamentals]] for methods, status codes and headers
- [[tcp]] and [[tcp-congestion-control]] for the transport underneath HTTP/1.1 and HTTP/2
- [[tls]] for ALPN and the handshake costs
- [[what-happens-url]] for the full page-load sequence
- [[api-styles]] for how API styles map onto HTTP versions
- [[backend/web-servers-reverse-proxies]] for terminating HTTP/2 and HTTP/3 at the edge
