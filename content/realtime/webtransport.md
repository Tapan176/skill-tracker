---
title: "WebTransport and real-time over QUIC"
summary: "WebTransport gives browsers multiplexed reliable streams plus unreliable datagrams over HTTP/3 and QUIC: how sessions work, the JS API, server options, use cases, comparison with WebSockets, SSE and WebRTC, and current support."
parent: null
order: 50
level: advanced
tags: [realtime, webtransport, quic, http3]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/WebTransport_API
  - https://www.w3.org/TR/webtransport/
  - https://datatracker.ietf.org/doc/draft-ietf-webtrans-http3/
  - https://www.rfc-editor.org/rfc/rfc9000
  - https://www.rfc-editor.org/rfc/rfc9114
  - https://www.rfc-editor.org/rfc/rfc9221
---

## TL;DR

**WebTransport** is a browser API (with a matching protocol) for low-latency client-server communication over **HTTP/3**, which runs on **QUIC**. One connection carries many independent **streams** (reliable, ordered, no head-of-line blocking between them) and **datagrams** (unreliable, unordered, like UDP). It fills the gap WebSockets leave: WebSockets are one ordered reliable byte stream over TCP, so one lost packet stalls everything behind it. WebTransport is newer, has a more complex server story, and should be chosen only when you actually need streams plus datagrams.

## Explained simply

### The problem, before any jargon

A WebSocket gives a browser one long pipe to a server. Everything you send goes through that single pipe in order, and delivery is guaranteed. That is great for chat. It is bad for something like a multiplayer game that sends a player's position 60 times a second.

Why bad? The pipe runs on TCP, which promises that bytes arrive in order. If one packet is lost on the network, TCP holds back everything after it until the lost one is re-sent. This is **head-of-line blocking**: one stuck item at the front of the queue blocks all the items behind it. For a position update, the old, lost position is useless anyway, but the new ones are stuck waiting for it.

What a game wants is: "send this, and if it gets lost, never mind, the next one is coming". Browsers could not do that with a normal client-server connection. (WebRTC data channels can, but they bring peer-to-peer machinery you do not need for a plain server.)

**WebTransport** is a browser feature that fixes this. It gives you one connection to a server with many independent lanes plus a "throw it, do not wait" mode.

### The picture to keep in your head

A WebSocket is a **single-lane road**. If one car breaks down, everyone behind waits.

WebTransport is a **multi-lane highway** plus a **toss-it-out-the-window** option:

- The highway is one connection built on **QUIC**, a modern transport protocol that runs on top of UDP and has encryption (TLS 1.3) built in. It carries **HTTP/3**, the newest version of HTTP.
- Each lane is a **stream**: reliable and in order inside that lane. A breakdown in one lane stops only that lane.
- Tossing things out the window is a **datagram**: one small message, sent once, with no guarantee it arrives and no guarantee of order. Nobody waits for it.

So WebTransport has three building blocks:

| Building block | Guaranteed? | Use |
| --- | --- | --- |
| Bidirectional stream | Yes, ordered inside the stream | A request and its answer, a chat channel |
| Unidirectional stream | Yes, ordered inside the stream | One side pushes something one way (a file, a log batch) |
| Datagram | No, may be lost or reordered | Game positions, voice samples, cursor movement |

Where the picture breaks: a datagram is small. It must fit in one network packet (roughly 1,200 bytes). Anything bigger has to go on a stream or be cut into pieces by you.

### Step by step: from connection to first messages

1. The browser runs `new WebTransport("https://rt.example.com:4433/game")`.
2. It opens a QUIC connection to that server. Encryption is set up as part of this (TLS 1.3 is mandatory, so the server needs a certificate).
3. It sends one special HTTP/3 request called an **extended CONNECT** with the protocol set to `webtransport`.
4. The server answers `200`. That request now becomes the **session**: the container for everything that follows. Several sessions can share one connection.
5. `await wt.ready` finishes. You are connected.
6. You send a datagram: `wt.datagrams.writable.getWriter().write(bytes)`. It goes out once.
7. You open a stream: `wt.createBidirectionalStream()`, write `hello`, close the writer. The server reads it and can answer on the same stream.
8. If a packet carrying the datagram is lost, nothing waits. If a packet carrying part of the stream is lost, only that stream pauses until it is re-sent. Other streams carry on.

Check with numbers (illustrative): a game sends a position every 16 ms, round-trip time is 80 ms. A lost TCP packet freezes later updates for at least about 80 ms, which is 5 frames (80 / 16). With datagrams, the lost one is skipped and the next arrives 16 ms later.

### What the API gives you

The browser object has: a `ready` promise (connected) and a `closed` promise, a `datagrams` property for the unreliable messages, methods to create streams, and lists of streams the server opened toward you. It is built on the standard **Streams API** (`ReadableStream` and `WritableStream`), which gives you **back-pressure**: if the receiver is slow, the writer is told to slow down instead of filling memory.

Opening a stream is cheap, so you can use one stream per message or per video frame. You can also cancel a stream if the data is no longer worth sending.

### Where it fits and where it does not

- It is **client to server only**. If you need peer-to-peer or audio and video between browsers, use [[webrtc]].
- If the server only sends updates to the browser, [[server-sent-events]] is simpler.
- For ordinary chat, dashboards and notifications, [[websockets-protocol]] is still the usual answer.
- Server support is thinner: you need an HTTP/3 and QUIC stack (for example Go with `quic-go`, Rust with `wtransport`, Python with `aioquic`). Many load balancers and proxies cannot yet forward it.
- Some networks block UDP. WebTransport can fall back to HTTP/2, but then you lose datagrams and the lane benefit.
- Browser support is newer and uneven (see the topic's support notes, as of December 2026). Always feature-detect and keep a WebSocket fallback.
- There is no automatic reconnect, authentication or message format. You build those yourself.

### How you will use this

- You are building a game, live media, remote desktop, or a high-rate telemetry feed and measured that head-of-line blocking or lost-packet stalls hurt.
- You read about **Media over QUIC (MoQ)**, which builds live media delivery on WebTransport.
- You are choosing between WebSocket, SSE, WebRTC and WebTransport: ask "do I need unreliable datagrams or many independent streams?". If not, pick the simpler tool.

## Core idea

### The problem with WebSockets

A WebSocket ([[websockets-protocol]]) rides on a single TCP connection. TCP delivers bytes in order, so if one packet is lost, everything after it waits for retransmission. This is **head-of-line (HOL) blocking**. For a chat message this is harmless; for a game sending player positions 60 times a second, an old position is worthless and waiting for it makes the new ones late. Browsers also had no way to send UDP-style datagrams to a server, except through WebRTC data channels ([[webrtc]]), which drag in ICE, STUN/TURN and DTLS, designed for peer-to-peer rather than client-server.

### Building blocks

- **QUIC** (RFC 9000): a transport protocol built on UDP with built-in TLS 1.3, multiplexed streams, connection migration (survive a Wi-Fi to cellular change) and per-stream loss recovery. See [[networking/http3-quic]].
- **HTTP/3** (RFC 9114): HTTP semantics mapped onto QUIC. See [[networking/http-evolution]].
- **WebTransport over HTTP/3**: the client sends an **extended CONNECT** request (`:protocol = webtransport`) to a URL. If the server accepts (status 200), that request stream becomes the **session**, and further streams and datagrams are associated with it. Many sessions can share one HTTP/3 connection to the same origin. The specification is an IETF draft (`draft-ietf-webtrans-http3`) with the browser API in a W3C specification, so details can still shift.
- **HTTP/2 fallback**: a companion draft defines WebTransport over HTTP/2 (TCP) for networks that block UDP; the API exposes this through a fallback option, but it loses the datagram and HOL benefits.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: QUIC handshake with TLS 1.3, ALPN h3
  B->>S: HTTP/3 extended CONNECT webtransport
  S->>B: 200 OK, session established
  B->>S: open bidirectional stream, send request
  S->>B: stream data on same stream
  B->>S: datagram, unreliable
  S->>B: server opens unidirectional stream
  Note over B,S: loss on one stream does not stall the others
```

### The three transfer primitives

| Primitive | Reliable? | Ordered? | Direction | Typical use |
| --- | --- | --- | --- | --- |
| **Bidirectional stream** | Yes | Yes, within the stream | Both | Request/response, an RPC call, a chat channel |
| **Unidirectional stream** | Yes | Yes, within the stream | One way (either side opens) | Server pushing a file, one video frame or one log batch |
| **Datagram** | No | No | Both | Game state, voice, sensor samples, cursor positions |

Key properties:

- **Cheap streams**: opening a stream costs no round trip beyond its first bytes; you can open one per message or per video frame. A stream carries its own flow control, and the client can **reset** or **stop** a stream (for example, give up on a late frame).
- **Independent loss recovery**: a lost packet delays only the stream that owned its data.
- **Datagram size limit**: datagrams must fit in one QUIC packet (roughly 1,200 bytes minus overhead; the API exposes `maxDatagramSize`). Larger payloads need your own fragmentation or a stream.
- **Datagrams are congestion-controlled** by QUIC, unlike raw UDP, but they are not retransmitted. You can still be throttled.
- **Stream priorities and `sendOrder`**: the API lets you hint which stream's data goes first when bandwidth is tight.

### The browser API in one look

`new WebTransport(url, options)` returns an object with: `ready` and `closed` promises, `datagrams` (a `readable` and `writable`), `createBidirectionalStream()`, `createUnidirectionalStream()`, `incomingBidirectionalStreams` and `incomingUnidirectionalStreams` (readable streams of streams), and `close()`. It is built on the **Streams API** (`ReadableStream`, `WritableStream`) so you get back-pressure for free. Options include `serverCertificateHashes` (pin a self-signed certificate valid for under 14 days, useful for development and peer-style setups), `congestionControl` (`"throughput"` or `"low-latency"` hint), `allowPooling` and `requireUnreliable` (refuse a fallback to HTTP/2).

### Servers and tooling

- **Go**: `quic-go/webtransport-go`.
- **Rust**: `wtransport`, `quinn`-based stacks; Cloudflare's `quiche`.
- **Node**: community packages built on `@fails-components/webtransport` (the built-in Node QUIC support is still experimental in recent releases).
- **Python**: `aioquic`.
- **Infrastructure**: media and real-time companies (for example LiveKit, Cloudflare Calls) and CDNs are adding support; many load balancers and proxies still do not forward UDP/QUIC with WebTransport extended CONNECT, so check yours. Terminating at a reverse proxy ([[backend/web-servers-reverse-proxies]]) usually will not work unless it understands WebTransport.

### Browser support (as of December 2026, verify on MDN or caniuse)

- Chromium browsers (Chrome, Edge) have supported it since version 97.
- Firefox added it in version 114.
- Safari was the long-time holdout; web platform trackers reported it arriving in Safari 26.4 in early 2026, which pushed WebTransport to Baseline "newly available" status. Treat older Safari and iOS versions in the wild as unsupported for years, so keep a WebSocket or SSE fallback.
- Non-browser clients (native apps, game engines, Go or Rust services) can speak the protocol directly.

### Use cases

1. **Multiplayer games and cloud gaming**: datagrams for state, streams for chat and reliable events ([[realtime-game-networking]]).
2. **Live media**: low-latency broadcast, with **Media over QUIC (MoQ)** being an IETF effort to build pub/sub media delivery on QUIC and WebTransport.
3. **Remote desktop and collaborative cursors**: lossy high-rate updates alongside reliable commands.
4. **Telemetry and bulk upload**: many parallel streams without TCP-level blocking.
5. **Server push of many independent messages** where each should not wait for others.
6. **Client-server real-time without WebRTC's complexity**: no signalling, ICE or SDP.

### How it compares

| Property | WebSocket | SSE | WebRTC data channel | WebTransport |
| --- | --- | --- | --- | --- |
| Transport | TCP (HTTP/1.1 upgrade; HTTP/2 or 3 via extended CONNECT) | HTTP response, any version | SCTP over DTLS over UDP | QUIC (HTTP/3), HTTP/2 fallback |
| Direction | Full duplex | Server to client | Full duplex | Full duplex |
| Reliability | Reliable ordered | Reliable ordered | Configurable per channel | Per stream reliable; datagrams unreliable |
| HOL blocking across messages | Yes | Yes | Avoided with multiple channels | No, across streams |
| Server needs | Any HTTP server | Any HTTP server | ICE, STUN/TURN, DTLS | HTTP/3 and QUIC stack |
| Peer-to-peer | No | No | Yes | No (client-server) |
| Maturity | Very high | Very high | High | Newer, still evolving |
| Auto-reconnect | You build it | Built in | You build it | You build it |

```mermaid
flowchart TD
  A["Need real-time transport"] --> B{"Server to client only?"}
  B -->|"yes"| C["SSE"]
  B -->|"no"| D{"Need peer-to-peer or audio/video?"}
  D -->|"yes"| E["WebRTC"]
  D -->|"no"| F{"Need unreliable datagrams or many independent streams?"}
  F -->|"yes"| G["WebTransport with WebSocket fallback"]
  F -->|"no"| H["WebSocket"]
```

## Example

### Browser client (TypeScript)

```ts
const wt = new WebTransport("https://rt.example.com:4433/game");
await wt.ready; // session established over HTTP/3

wt.closed.then(() => console.log("session closed")).catch((e) => console.error(e));

// 1. Unreliable datagrams: send position updates at ~30 Hz
const dgWriter = wt.datagrams.writable.getWriter();
setInterval(() => {
  const pos = new Float32Array([x, y]);
  dgWriter.write(new Uint8Array(pos.buffer)); // must fit in one packet
}, 33);

// 2. Reliable bidirectional stream for a chat message
const stream = await wt.createBidirectionalStream();
const writer = stream.writable.getWriter();
await writer.write(new TextEncoder().encode("hello"));
await writer.close(); // signals end of this message only

const reader = stream.readable.getReader();
const { value } = await reader.read();
console.log(new TextDecoder().decode(value)); // e.g. "ack: hello"

// 3. Accept streams opened by the server
const incoming = wt.incomingUnidirectionalStreams.getReader();
for (;;) {
  const { value: s, done } = await incoming.read();
  if (done) break;
  handle(s); // each s is a ReadableStream: independent, no HOL blocking
}
```

### Minimal Go server (quic-go/webtransport-go)

```go
package main

import (
    "context"
    "net/http"

    "github.com/quic-go/quic-go/http3"
    "github.com/quic-go/webtransport-go"
)

func main() {
    s := webtransport.Server{
        H3: http3.Server{Addr: ":4433"},
        CheckOrigin: func(r *http.Request) bool { return true }, // restrict in production!
    }
    http.HandleFunc("/game", func(w http.ResponseWriter, r *http.Request) {
        sess, err := s.Upgrade(w, r)
        if err != nil { return }
        go func() { // echo datagrams
            for {
                msg, err := sess.ReceiveDatagram(context.Background())
                if err != nil { return }
                _ = sess.SendDatagram(msg)
            }
        }()
    })
    // TLS certificate is mandatory: QUIC always uses TLS 1.3
    _ = s.ListenAndServeTLS(os.Getenv("TLS_CERT"), os.Getenv("TLS_KEY"))
}
```

### Worked scenario: why datagrams help

Suppose a game sends a position every 16 ms and the network drops 1% of packets with a round-trip time of 80 ms. Over TCP, a loss stalls delivery of later positions for at least one retransmission (about 80 ms or more), so the client sees a freeze of 5 or more frames and then a burst of stale data. With datagrams, the lost update is simply skipped and the next one, 16 ms later, arrives on time. (Numbers are illustrative.)

## Pitfalls

- Assuming it is universally available. Always feature-detect (`"WebTransport" in window`) and provide a WebSocket or SSE fallback, particularly for older Safari, corporate networks and VPNs that block UDP on port 443.
- Sending datagrams larger than `maxDatagramSize`; they are dropped or rejected. Fragment or use a stream.
- Treating datagrams as reliable or ordered. They may be lost, duplicated in rare cases and reordered, so add sequence numbers.
- Expecting a reverse proxy, API gateway or serverless platform to "just work". Many cannot yet proxy HTTP/3 extended CONNECT.
- Using self-signed certificates without `serverCertificateHashes`; browsers reject untrusted certificates for WebTransport as for HTTPS. The hash option requires a short-lived (under 14 days) ECDSA certificate.
- Forgetting that reconnection, authentication and message framing are all yours; there is no auto-reconnect like `EventSource`. Authenticate in the CONNECT request (cookie or token in the URL or headers) and validate Origin.
- Opening unbounded streams per message without back-pressure; QUIC limits concurrent streams, so reuse or cap them.
- Building on the specs as if they were final: the IETF WebTransport drafts and Media over QUIC were still evolving as of this writing.

> **Note:** For most chat, notification and dashboard apps WebSocket or SSE remain the right choice. Reach for WebTransport when head-of-line blocking or unreliable delivery is a measured problem, such as games, live media and high-rate telemetry.

## Revision questions

<details>
<summary>What does WebTransport give you that WebSockets do not?</summary>

Multiple independent streams on one connection (no cross-stream head-of-line blocking), unreliable datagrams, unidirectional streams, per-stream back-pressure via the Streams API, QUIC features like connection migration and 0-RTT resumption, and cheap stream creation. WebSockets provide a single reliable ordered byte stream over TCP.

</details>

<details>
<summary>How is a WebTransport session established?</summary>

The client opens a QUIC connection (TLS 1.3, ALPN `h3`), then sends an HTTP/3 extended CONNECT request with `:protocol` set to `webtransport`. A 200 response makes that request stream the session. Streams and datagrams opened afterwards are tagged with the session ID, so many sessions can share one connection.

</details>

<details>
<summary>Why is UDP-like unreliability useful, and why not just use UDP directly in a browser?</summary>

For real-time state the newest value matters and retransmitting an old one wastes time. Browsers cannot open raw UDP sockets for security reasons (they would enable abuse and bypass origin rules). WebTransport datagrams run inside an authenticated, encrypted, congestion-controlled QUIC connection tied to an origin, so they are safe to expose.

</details>

<details>
<summary>When would you choose WebRTC data channels over WebTransport?</summary>

When you need peer-to-peer connections, NAT traversal and built-in audio/video, or when you must support browsers lacking WebTransport. WebTransport is client-server only and needs no signalling, so it is simpler for server-authoritative designs.

</details>

<details>
<summary>What deployment problems should you expect when adopting WebTransport?</summary>

UDP/443 blocked by firewalls (need HTTP/2 fallback or a different transport), load balancers and CDNs that do not support extended CONNECT, certificate handling, uneven browser support, and immature server libraries. Plan a fallback and test through your real proxy chain.

</details>

## Related

- [[realtime-overview]] to compare all real-time options
- [[websockets-protocol]] for the incumbent transport
- [[server-sent-events]] for the simplest one-way option
- [[webrtc]] for peer-to-peer and media
- [[networking/http3-quic]] for the underlying protocol
- [[networking/udp]] for what datagrams are built on
- [[realtime-game-networking]] for the main use case
