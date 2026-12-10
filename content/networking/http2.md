---
title: "HTTP/2"
summary: "HTTP/2 in depth: binary frames, streams and multiplexing, HPACK, stream states, flow control, prioritisation (RFC 7540 vs RFC 9218), the deprecated server push, and attacks such as Rapid Reset."
parent: http-evolution
order: 10
level: advanced
tags: [networking, http2, hpack, multiplexing]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9113
  - https://www.rfc-editor.org/rfc/rfc7541
  - https://www.rfc-editor.org/rfc/rfc9218
  - https://developer.chrome.com/blog/removing-push
  - https://nvd.nist.gov/vuln/detail/CVE-2023-44487
  - https://nghttp2.org/documentation/
---

## TL;DR

**HTTP/2** (RFC 9113) keeps HTTP's semantics but replaces the text format with **binary frames** that belong to numbered **streams**, so many requests share one TCP connection concurrently (**multiplexing**). **HPACK** compresses headers, per-stream and per-connection **flow control** prevents a fast sender from overwhelming a receiver, and prioritisation hints order delivery. Server push is effectively dead. Its weakness is TCP head-of-line blocking, which HTTP/3 fixes.

## Explained simply

### The problem, before any jargon

With HTTP/1.1, a browser connection to a server can carry only one request and its answer at a time. If the server takes two seconds to send a big JavaScript file, a tiny 200-byte API reply queued behind it waits two seconds too. Browsers work around this by opening about six connections per website, which costs extra setup time and memory and still caps you at six things in flight. On top of that, every request repeats the same hundreds of bytes of text headers (browser name, cookies, accepted formats).

**HTTP/2** keeps everything that HTTP *means* (the same `GET`, `POST`, status codes and headers) but changes how it is carried, so that many requests can share one connection at the same time without blocking each other, and repeated headers cost almost nothing.

### The picture to keep in your head

Think of a single wide road between the browser and the server, carrying crates.

- The road is one **TCP connection**, the reliable, ordered byte pipe that HTTP/2 runs on (usually inside TLS encryption).
- Every request-and-response pair is a **shipment**, called a **stream**. Each stream has a number, its **stream ID**. Streams the browser starts get odd numbers (1, 3, 5, ...), and numbers are never reused on a connection.
- Shipments are cut into small labelled crates called **frames**. Every frame starts with a 9-byte label saying how long it is, what kind it is, and which stream it belongs to. The two kinds you meet most: a **HEADERS** frame (the request or response headers) and **DATA** frames (the body). A flag called **END_STREAM** on the last frame says "this side is finished".
- Crates from different shipments travel mixed together and are sorted by label at the other end. That mixing is **multiplexing**.
- Instead of writing the full paperwork on every shipment, both ends share a codebook. That is **HPACK**, the header compression scheme. It has a fixed **static table** of 61 common entries (entry 2 is `:method GET`), plus a **dynamic table** that remembers headers already sent on this connection, so a repeated cookie becomes a one- or two-byte reference.
- The receiving dock has limited storage, so it hands out credit: "you may send me 65,535 more bytes for this shipment". When the credit runs out the sender must wait for a **WINDOW_UPDATE** frame topping it up. That is **flow control**, and it exists both per stream and for the whole connection.
- A few crates are about the road itself rather than any shipment, and use stream 0: **SETTINGS** (each side's limits), **PING** (are you there, and how far away?) and **GOAWAY** (closing soon, no new shipments).

Where the analogy breaks badly: the road has no overtaking. TCP delivers bytes strictly in order, so if one packet is lost, every crate behind it, from every shipment, waits until it is resent. That is **TCP head-of-line blocking**, the one problem HTTP/2 cannot fix and the reason HTTP/3 exists.

### Step by step: three requests on one connection

The browser needs `/app.js` (big), `/style.css` (medium) and `/api/me` (a tiny JSON reply).

1. **Agree on HTTP/2.** During the TLS handshake the browser offers `h2` and `http/1.1`; the server picks `h2`. This negotiation is called **ALPN**.
2. **Exchange settings.** The browser sends a fixed opening string (the **connection preface**) and a SETTINGS frame; the server answers with its own, for example "at most 128 streams at once".
3. **Send three requests at once.** HEADERS on stream 1 (`GET /app.js`), stream 3 (`GET /style.css`) and stream 5 (`GET /api/me`). The browser does not wait for any answer before sending the next.
4. **The server answers as each is ready.** The frames on the wire might look like this:

| Order on the wire | Frame | Stream | Note |
| --- | --- | --- | --- |
| 1 | HEADERS `:status 200` | 5 | API reply is ready first |
| 2 | DATA (small JSON), END_STREAM | 5 | Stream 5 finished |
| 3 | HEADERS `:status 200` | 3 | |
| 4 | DATA chunk 1 | 1 | Script starts arriving |
| 5 | DATA (all CSS), END_STREAM | 3 | Stream 3 finished |
| 6 | DATA chunk 2, END_STREAM | 1 | Stream 1 finished |

   The tiny API reply arrived first even though it was requested last. Under HTTP/1.1 on one connection, it would have waited for the whole script.
5. **The next request is cheaper.** When the browser later requests `/api/orders`, most headers (`user-agent`, `accept`, the cookie) are already in the dynamic table and are sent as short indexes. Hundreds of bytes shrink to a few dozen.

Notice the new header names: `:method`, `:path`, `:status`, `:authority` (which replaces `Host`). These **pseudo-headers** start with a colon, and all header names in HTTP/2 are lowercase.

### Step by step: running out of credit

The default window is 65,535 bytes, and by default a DATA frame carries at most 16,384 bytes of body.

1. The server sends three full frames: 3 × 16,384 = 49,152 bytes. Credit left: 65,535 − 49,152 = 16,383.
2. It sends one more frame of 16,383 bytes. Credit left: 0. It must stop sending on this stream.
3. The browser processes the data and sends WINDOW_UPDATE granting more credit. Only then can sending continue.

If the server is 100 ms away, at most 65,535 bytes can be in flight per round trip, so one stream tops out at about 65,535 ÷ 0.1 s ≈ 655 KB/s, around **5 Mbit/s**, however fast the line is. That is why real browsers and servers announce much larger windows.

### Things that did not survive

- **Server push** let a server send files before the browser asked. It often sent files the browser already had cached. Chrome removed it in version 106 (2022) and others followed; the replacement is the `103 Early Hints` response, which tells the browser what to fetch early.
- **The original priority tree** (which stream depends on which, with weights) was complex and inconsistently implemented, and is deprecated. The simpler replacement is a `Priority: u=3` header (urgency 0 to 7).

### Why servers had to add limits

Because opening a stream is cheap, attackers abused it. In **Rapid Reset** (CVE-2023-44487, 2023), a client opens a stream and instantly cancels it with **RST_STREAM**, again and again; the server does the work but the stream limit never fills. Servers now cap how fast streams may be reset and close abusive connections with GOAWAY.

### When you will meet this

- `curl -v --http2` printing `ALPN: server accepted h2` and `using HTTP/2`.
- `nghttp -nv` showing SETTINGS, HEADERS and DATA frames with their stream IDs.
- nginx config: `http2 on;` and `http2_max_concurrent_streams 128;`.
- gRPC, which runs on HTTP/2 streams, often as cleartext **h2c** inside a data centre.
- Large downloads that are slow on high-latency links: check the flow-control window sizes.
- A mobile app that stalls on lossy networks even on HTTP/2: TCP head-of-line blocking, a case for HTTP/3.

## Core idea

### Connection setup

HTTP/2 is negotiated through **ALPN** in the TLS handshake (identifier `h2`, see [[tls]]). Browsers only use it over TLS. After the handshake each side sends a **connection preface**: the client sends the magic string `PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n` followed by a `SETTINGS` frame; the server sends its own `SETTINGS`. Cleartext HTTP/2 (**h2c**) exists via prior knowledge (the old `Upgrade: h2c` path was deprecated in RFC 9113) and is used between proxies and in gRPC deployments.

### Frames, streams and messages

Three layers of vocabulary:

- A **frame** is the smallest unit: a 9-byte header (24-bit length, 8-bit type, 8-bit flags, 31-bit stream ID) plus a payload. Default maximum payload is 16,384 bytes (peers can raise it up to 16,777,215 with `SETTINGS_MAX_FRAME_SIZE`).
- A **stream** is an independent, bidirectional sequence of frames inside one connection, identified by a **stream ID**. Client-initiated streams use odd IDs (1, 3, 5...), server-initiated (push) use even IDs; IDs only increase and are never reused. Stream 0 is the connection itself.
- A **message** is a full request or response: a `HEADERS` frame (optionally followed by `CONTINUATION`), then zero or more `DATA` frames.

Frame types you should know:

| Frame | Purpose |
| --- | --- |
| `HEADERS` | Opens a stream and carries compressed header block |
| `DATA` | Body bytes; the `END_STREAM` flag marks the last frame |
| `SETTINGS` | Connection parameters (max concurrent streams, initial window size, max frame size, header table size); each side must ACK |
| `WINDOW_UPDATE` | Grants more flow-control credit for a stream or the connection |
| `RST_STREAM` | Abruptly cancels one stream (for example the user navigated away) without closing the connection |
| `PING` | Liveness check and RTT measurement |
| `GOAWAY` | Graceful shutdown: "no new streams; I processed up to stream N" so clients can retry the rest elsewhere |
| `PRIORITY` | Dependency/weight hints (deprecated in RFC 9113) |
| `PUSH_PROMISE` | Server announces a pushed resource |
| `CONTINUATION` | Continues a header block too big for one frame |

HTTP/1.1 pseudo-structure becomes **pseudo-headers** starting with a colon: `:method`, `:scheme`, `:authority` (replaces `Host`), `:path` for requests; `:status` for responses. Header names must be lowercase.

### Multiplexing in action

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: HEADERS stream 1 GET /app.js
  C->>S: HEADERS stream 3 GET /style.css
  C->>S: HEADERS stream 5 GET /api/me
  S-->>C: HEADERS stream 5 200
  S-->>C: DATA stream 5 small JSON END_STREAM
  S-->>C: HEADERS stream 3 200
  S-->>C: DATA stream 1 chunk 1
  S-->>C: DATA stream 3 CSS END_STREAM
  S-->>C: DATA stream 1 chunk 2 END_STREAM
```

Frames from different streams interleave on the wire, so a small API response is not stuck behind a large script. The server limits concurrency with `SETTINGS_MAX_CONCURRENT_STREAMS` (RFC recommends at least 100; nginx defaults to 128). Exceeding it makes the client queue requests.

### Stream lifecycle

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> open: send or receive HEADERS
  idle --> reserved: PUSH_PROMISE
  reserved --> half_closed_remote: HEADERS
  open --> half_closed_local: send END_STREAM
  open --> half_closed_remote: receive END_STREAM
  half_closed_local --> closed: receive END_STREAM
  half_closed_remote --> closed: send END_STREAM
  open --> closed: RST_STREAM
  closed --> [*]
```

Typical GET: client sends `HEADERS` with `END_STREAM` (half-closed local), server replies `HEADERS` + `DATA` with `END_STREAM`, stream closed.

### HPACK header compression

HPACK (RFC 7541) shrinks headers three ways:

1. **Static table**: 61 predefined entries (`:method GET` is index 2, `:status 200` is index 8).
2. **Dynamic table**: a per-connection, per-direction table of recently sent header fields (default 4,096 bytes, `SETTINGS_HEADER_TABLE_SIZE`). A repeated `cookie` or `user-agent` becomes a one- or two-byte index.
3. **Huffman coding** for literal strings.

Because both ends must keep tables synchronized, header blocks must be processed in order and `CONTINUATION` frames cannot be interleaved with other frames, which is why HPACK state is shared connection-wide. Typical repeated-request header overhead falls from hundreds of bytes to a few dozen. Sensitive headers can be marked **never indexed** so intermediaries do not put them into compression tables (reduces CRIME-style leaks).

### Flow control

TCP has connection-level flow control, but multiplexing needs finer control so one slow consumer stream does not force the receiver to buffer unbounded data for it. HTTP/2 adds **credit-based flow control** applied to `DATA` frames only, both **per stream** and **per connection**:

- The default initial window is **65,535 bytes** per stream and for the connection.
- The sender may not send more `DATA` bytes than the remaining window; the receiver sends `WINDOW_UPDATE` to replenish.
- A tiny default window limits throughput on high-latency links: at 100 ms RTT and 64 KiB window, one stream tops out near 5 Mbit/s (65,535 bytes / 0.1 s). Servers and clients therefore raise windows (browsers announce multi-megabyte windows; proxies tune `http2_*` or `initial_window_size`).

Flow control is per-hop: a proxy sees and manages windows separately for client and upstream connections.

### Prioritisation

A page needs critical CSS and JS before images. HTTP/2 originally (RFC 7540) used a **dependency tree** with weights, expressed in `PRIORITY` frames. It proved complex and inconsistently implemented, so RFC 9113 deprecated it. The replacement is **Extensible Priorities** (RFC 9218): a simple `Priority: u=3, i` header (urgency 0 to 7, default 3, and an `i` incremental flag) usable in both HTTP/2 and HTTP/3. Servers may ignore priorities, so real behaviour varies by server and CDN.

### Server push (deprecated in practice)

**Server push** let a server send resources it expected the client to need (`PUSH_PROMISE` then `DATA` on an even stream), saving a round trip. In practice it often pushed already-cached files, wasted bandwidth and was hard to tune. **Chrome removed push support in version 106 (2022)** and other browsers and servers followed (nginx removed `http2_push` in 1.25.1). The modern replacements are **`103 Early Hints`** (server sends `Link: rel=preload` before the final response) and `<link rel=preload>`. The client can also disable push with `SETTINGS_ENABLE_PUSH = 0`.

### Operational limits and attacks

- **Rapid Reset** (CVE-2023-44487, Aug-Oct 2023): attackers open streams and instantly send `RST_STREAM`, so the server does work for requests while stream-concurrency limits never fill, producing record-size DDoS. Mitigations: limit stream-reset rates, `GOAWAY` abusive connections; vendors patched in late 2023.
- **CONTINUATION flood** (2024): endless `CONTINUATION` frames with no `END_HEADERS` force servers to buffer headers; fixed by limiting header block size and frame counts.
- **Settings/ping floods, zero-window slowloris** variants: limit rates and idle times.
- **Connection coalescing**: browsers reuse one connection for several hostnames that resolve to the same IP and share a certificate, saving handshakes but complicating routing and `421 Misdirected Request` handling.
- **TCP head-of-line blocking** remains: this is the reason for [[http3-quic]].

## Example

### Inspecting HTTP/2 with curl and nghttp

```bash
$ curl -sv --http2 https://example.com -o /dev/null 2>&1 | grep -E "ALPN|HTTP/2|stream"
* ALPN: curl offers h2,http/1.1
* ALPN: server accepted h2
* using HTTP/2
* [HTTP/2] [1] OPENED stream for https://example.com/
> GET / HTTP/2
< HTTP/2 200

# nghttp (from nghttp2) prints frames; -v shows HEADERS, DATA, SETTINGS
$ nghttp -nv https://example.com/ | head -20
[  0.045] send SETTINGS frame <length=12, flags=0x00, stream_id=0>
[  0.058] recv SETTINGS frame <length=18, flags=0x00, stream_id=0>
[  0.058] send HEADERS frame <length=33, flags=0x25, stream_id=13>
```

### Enabling HTTP/2 in nginx

```nginx
server {
    listen 443 ssl;
    http2 on;                         # nginx 1.25.1+; older: "listen 443 ssl http2;"
    ssl_certificate     /etc/ssl/example.pem;
    ssl_certificate_key /etc/ssl/example.key;
    http2_max_concurrent_streams 128;     # default 128
    keepalive_timeout 65s;
}
```

### A Node.js HTTP/2 server and client

```js
// server.mjs: node:http2 with TLS (use your own cert paths)
import http2 from "node:http2";
import fs from "node:fs";

const server = http2.createSecureServer({
  key: fs.readFileSync(process.env.TLS_KEY),
  cert: fs.readFileSync(process.env.TLS_CERT),
});
server.on("stream", (stream, headers) => {     // one callback per stream, not per connection
  if (headers[":path"] === "/hello") {
    stream.respond({ ":status": 200, "content-type": "text/plain" });
    stream.end("hi over h2\n");
  } else {
    stream.respond({ ":status": 404 });
    stream.end();
  }
});
server.listen(8443);

// client.mjs: two concurrent requests, one TCP connection
const session = http2.connect("https://localhost:8443");
for (const p of ["/hello", "/missing"]) {
  const req = session.request({ ":path": p });
  req.on("response", (h) => console.log(p, h[":status"]));   // /hello 200, /missing 404
  req.resume();
}
```

### Worked flow-control number (illustrative)

```
Window 65,535 B, RTT 50 ms:  max throughput per stream = 65,535 / 0.05 = about 1.3 MB/s (10.5 Mbit/s)
Raise window to 1 MiB:       1,048,576 / 0.05 = about 21 MB/s (168 Mbit/s)
```

## Pitfalls

- **Leaving the default 64 KiB initial window** on a high-latency link: transfers crawl even though bandwidth is plentiful.
- **Counting on server push** or `PRIORITY` trees: both are deprecated and unreliable across browsers and CDNs.
- **One huge connection as a single point of failure.** All requests share one TCP connection; loss or a stuck middlebox stalls everything. Set sensible `GOAWAY`/`max requests per connection` recycling.
- **Not setting limits** on concurrent streams, header size, reset rate and idle time, exposing the server to Rapid Reset and CONTINUATION floods. Use patched versions of nginx, Envoy, Go (`net/http` 1.21.3+/x/net), Node, HAProxy.
- **Load balancers and long-lived connections.** Because one HTTP/2 connection carries many requests, L4 balancing sends all requests from a client to one backend; gRPC users need L7 balancing or client-side balancing ([[grpc-protobuf]]).
- **Keeping HTTP/1.1 hacks** such as domain sharding, which prevents connection reuse.
- **Upper-case header names** or connection-specific headers (`Connection`, `Keep-Alive`, `Transfer-Encoding`) in HTTP/2 messages: they are invalid and rejected by strict peers.

> **Note:** HTTP/2 multiplexing makes many small requests cheap, but it does not make a slow backend fast. The bottleneck usually moves to server concurrency, database latency, or TCP loss recovery.

## Revision questions

<details>
<summary>What is the difference between a frame, a stream and a message in HTTP/2?</summary>

A frame is the binary unit with a 9-byte header and payload. A stream is a bidirectional, independently flow-controlled sequence of frames identified by a stream ID. A message is one full HTTP request or response, made of a `HEADERS` frame and optional `DATA` frames on a single stream. Frames of different streams interleave on one TCP connection.

</details>

<details>
<summary>How does HPACK work, and why is it not just gzip?</summary>

It encodes headers using a 61-entry static table, a connection-scoped dynamic table of recently seen fields, and Huffman coding for strings. gzip over headers allowed attackers to infer secrets from compressed sizes (CRIME), so HPACK avoids matching across fields and supports never-indexed headers for sensitive values.

</details>

<details>
<summary>Why does HTTP/2 still suffer head-of-line blocking?</summary>

HTTP/2 removes HTTP-level blocking via streams, but all streams ride one TCP connection that delivers a single ordered byte stream. A single lost packet blocks delivery of all later bytes, across all streams, until it is retransmitted. HTTP/3 over QUIC fixes this with per-stream loss recovery.

</details>

<details>
<summary>Explain HTTP/2 flow control and why the default window can hurt performance.</summary>

Receivers advertise a byte window for each stream and for the whole connection; senders may transmit `DATA` only within it and the receiver replenishes it with `WINDOW_UPDATE`. The default 65,535 bytes limits throughput to window/RTT, about 1.3 MB/s at 50 ms RTT, so implementations raise windows for fast, high-latency paths.

</details>

<details>
<summary>What happened to HTTP/2 server push, and what replaced it?</summary>

It was rarely a net win (pushing resources already in cache, hard to predict needs) and was removed from Chrome 106 and many servers. `103 Early Hints` and `<link rel=preload>` now let the client fetch critical resources early while keeping control over caching.

</details>

<details>
<summary>What was the HTTP/2 Rapid Reset attack and how do you defend against it?</summary>

An attacker repeatedly opens streams and immediately cancels them with `RST_STREAM`. Cancelled streams do not count against `MAX_CONCURRENT_STREAMS`, but the server still starts work, enabling huge request rates (CVE-2023-44487). Defences are patched servers, limiting reset rates per connection, sending `GOAWAY` and closing abusive connections, and DDoS protection at the edge.

</details>

## Related

- [[http-evolution]] for the version-by-version context
- [[http3-quic]] for the successor that removes TCP head-of-line blocking
- [[tls]] for ALPN negotiation of `h2`
- [[tcp]] for the transport whose single stream limits HTTP/2
- [[grpc-protobuf]] for gRPC built on HTTP/2 streams
- [[proxies-load-balancers]] for terminating and balancing HTTP/2
- [[network-security-attacks]] for DDoS techniques such as Rapid Reset
- [[backend/http-fundamentals]] for HTTP semantics
