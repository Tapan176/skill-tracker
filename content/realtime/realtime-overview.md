---
title: "Real-time on the web: choosing a technique"
summary: "What real-time means, how to set a latency budget, and how polling, long polling, SSE, WebSockets, WebRTC, WebTransport and MQTT compare, with a decision flow for picking one."
parent: null
order: 10
level: beginner
tags: [realtime, networking, websockets, architecture]
updated: 2026-12-08
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
  - https://html.spec.whatwg.org/multipage/server-sent-events.html
  - https://www.rfc-editor.org/rfc/rfc6455
  - https://www.w3.org/TR/webrtc/
  - https://www.w3.org/TR/webtransport/
  - https://mqtt.org/mqtt-specification/
---

## TL;DR

HTTP was designed so the client asks and the server answers. **Real-time** features (chat, live scores, collaborative editing, notifications, multiplayer, video calls) need the server, or another peer, to send data without being asked. The main techniques are polling, long polling, Server-Sent Events (SSE), WebSockets, WebRTC, WebTransport and MQTT. Pick the simplest one that meets your latency, direction (one-way or two-way) and scale needs; SSE or plain polling is enough far more often than people expect.

## Core idea

### What "real-time" actually means

There is no single definition. On the web it usually means **soft real-time**: updates feel instant to a human, and a late update is annoying but not catastrophic. This is different from **hard real-time** systems (an airbag controller) where a missed deadline is a failure.

Useful human-perception numbers (rules of thumb, not guarantees):

| Interaction | Roughly acceptable end-to-end latency |
| --- | --- |
| Click feedback in UI | under 100 ms feels instant |
| Chat message delivery | under 1 s is fine; under 300 ms feels live |
| Live dashboard or score | 1-5 s is usually fine |
| Voice or video call (one way) | under about 150-200 ms to feel natural |
| Fast-paced multiplayer game | tens of ms, input must be predicted locally |
| Typing in a collaborative doc | under about 200 ms for remote cursors |

### The latency budget

A **latency budget** is the total delay you allow from "event happens" to "user sees it", split across the pipeline. Writing it down stops you from over-engineering.

```mermaid
flowchart LR
  E["Event occurs"] --> S["Server detects<br/>and publishes"]
  S --> Q["Broker or backplane"]
  Q --> G["Gateway holds connection"]
  G --> N["Network to client"]
  N --> R["Client renders"]
```

Example (illustrative numbers): a stock-ticker widget with a 2 s budget could spend 100 ms on the server, 50 ms on the broker, 100 ms on the network and 50 ms on rendering, leaving a lot of slack. That slack means a 1-second poll is acceptable; you do not need WebSockets. A budget of 100 ms total changes the answer.

Also consider:

- **Direction**: does only the server push (notifications), or do both sides send often (chat, games)?
- **Frequency**: one update per minute, or sixty per second?
- **Fan-out**: how many clients receive each event? One-to-one, or one-to-a-million (live score)?
- **Reliability and ordering**: can you drop updates (cursor position) or must every message arrive in order (chat, payments)?
- **Payload**: small JSON, binary, or audio/video media?

### The techniques

**Short polling**: the client repeatedly asks "anything new?" on a timer. Simple, works everywhere, wasteful. See [[polling-long-polling]].

**Long polling**: the client asks, and the server holds the request open until there is data or a timeout, then the client immediately asks again. Fewer empty responses, still request/response. See [[polling-long-polling]].

**Server-Sent Events (SSE)**: one long-lived HTTP response where the server streams text events to the browser through the `EventSource` API. One-way (server to client), automatic reconnect, works over plain HTTP. See [[server-sent-events]].

**WebSockets**: an HTTP request upgrades the connection to a persistent, full-duplex (both directions at once) message channel over TCP. See [[websockets-protocol]] and, for operations, [[scaling-websockets]].

**WebRTC**: browser-to-browser connections for audio, video and arbitrary data, usually over UDP, with built-in NAT traversal. Needs a signaling channel you build yourself. See [[webrtc]].

**WebTransport**: an API for bidirectional streams and unreliable datagrams over HTTP/3 (QUIC). Newer; browser support has grown but check current compatibility tables before depending on it (Safari support in particular arrived later than Chromium and Firefox).

**MQTT**: a lightweight publish/subscribe protocol designed for constrained devices and flaky networks (IoT). Browsers speak it over WebSockets. Brokers such as Mosquitto, EMQX and HiveMQ implement it.

### Comparison table

| Technique | Direction | Transport | Browser API | Auto reconnect | Binary | Typical latency | Best for |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Short polling | Client pulls | HTTP | `fetch` | You write the timer | Yes | Up to the interval | Slow-changing data, simplest option |
| Long polling | Client pulls, server delays reply | HTTP | `fetch` | You write the loop | Yes | Near-instant after event | Legacy environments, strict proxies |
| SSE | Server to client | HTTP (text stream) | `EventSource` | Built in, with `Last-Event-ID` | Text only (encode binary) | Near-instant | Feeds, notifications, LLM token streaming |
| WebSockets | Both ways | TCP (after HTTP upgrade) | `WebSocket` | You write it | Yes | Near-instant | Chat, collaboration, trading UIs |
| WebRTC | Both ways, peer to peer | UDP (DTLS, SRTP, SCTP) | `RTCPeerConnection` | ICE restart | Yes | Lowest for media | Calls, screen share, P2P data |
| WebTransport | Both ways | QUIC (HTTP/3) | `WebTransport` | You write it | Yes, plus datagrams | Low | Games, media, many streams without head-of-line blocking |
| MQTT | Pub/sub both ways | TCP (or WebSocket) | Library (MQTT.js) | Client libraries do it | Yes | Low | IoT, mobile, telemetry |

### Decision flow

```mermaid
flowchart TD
  A["Need updates without user action?"] -->|No| Z["Normal request/response"]
  A -->|Yes| B["Audio, video or peer-to-peer?"]
  B -->|Yes| W["WebRTC"]
  B -->|No| C["Devices on bad networks or IoT?"]
  C -->|Yes| M["MQTT"]
  C -->|No| D["Client sends frequent messages?"]
  D -->|Yes| E["Need datagrams or many streams?"]
  E -->|Yes| T["WebTransport with WebSocket fallback"]
  E -->|No| S["WebSockets"]
  D -->|No| F["Updates needed within a few seconds?"]
  F -->|Yes| G["Poll every few seconds"]
  F -->|No| H["SSE"]
```

A shorter rule: start at the top of this list and stop at the first one that works: plain polling, SSE, WebSockets, then the specialised options.

### Where real-time sits in your architecture

Whatever the client-facing technique, the server side needs the same ingredients: something that holds connections (a **gateway**), something that moves events between servers (a **pub/sub backplane** such as Redis pub/sub, NATS or Kafka, see [[redis/redis-pubsub]]), and a source of truth (a database) so clients can catch up after a disconnect. The connection is a delivery channel, not storage. For a first tour of the WebSocket side in a backend context, read [[backend/websockets-realtime]].

## Explained simply

Imagine waiting for a parcel.

- **Short polling** is walking to the door every minute to check. Most trips find nothing.
- **Long polling** is standing at the door until the courier arrives, taking the parcel, going back inside, then immediately returning to the door.
- **SSE** is a mail slot in the door: the courier pushes letters through whenever they like, but you cannot send anything back through it.
- **WebSockets** is a phone call: both of you can talk at any time until someone hangs up.
- **WebRTC** is two neighbours running a string between their windows, with no courier in the middle (a helper may be needed to find each other first).
- **MQTT** is subscribing to a topic at the post office: "tell me about anything marked weather", and the post office delivers even when your address keeps changing.

## Example

### Same feature, three ways: a live counter

Server (Node.js with Express 5, illustrative):

```ts
import express from "express";
const app = express();
let count = 0;
setInterval(() => count++, 1000); // the "event source"

// 1. Polling: client asks, server answers immediately
app.get("/count", (_req, res) => res.json({ count }));

// 2. SSE: server streams
app.get("/count/stream", (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  res.flushHeaders();
  const t = setInterval(() => res.write(`data: ${count}\n\n`), 1000);
  req.on("close", () => clearInterval(t)); // client left
});

app.listen(3000);
```

Client code for each:

```ts
// 1. Polling every 2 s
setInterval(async () => {
  const { count } = await (await fetch("/count")).json();
  render(count);
}, 2000);

// 2. SSE
const es = new EventSource("/count/stream");
es.onmessage = (e) => render(Number(e.data)); // e.data is the text after "data: "

// 3. WebSocket (server side omitted, see websockets-protocol)
const ws = new WebSocket("wss://example.com/ws");
ws.onmessage = (e) => render(Number(e.data));
```

Cost comparison for 10,000 viewers watching for an hour (illustrative arithmetic):

- Polling every 2 s: 10,000 x 1,800 = 18 million HTTP requests, each carrying headers and cookies.
- SSE: 10,000 open connections, 3,600 small writes each. Far fewer bytes, but 10,000 sockets to hold.
- WebSocket: same connection count as SSE, plus a handshake once per client.

### Worked latency budget

Goal: "new order appears on the kitchen screen within 1 s".

1. Order API writes to database and publishes to a broker: 30 ms.
2. Gateway receives broker message and writes to the socket: 20 ms.
3. Network (mobile): 100 to 300 ms.
4. Render: 30 ms.

Total about 200-400 ms, well inside 1 s. Conclusion: SSE is enough; WebSockets add operational cost for nothing, since the kitchen screen only receives.

## Pitfalls

- **Choosing WebSockets by default.** They are stateful, harder to load balance, and need heartbeats, reconnect logic and a backplane. If traffic is one-way, SSE is simpler.
- **Treating the connection as the source of truth.** Connections drop constantly (mobile networks, sleeping laptops, deploys). Store events durably and let clients resume from a cursor or ID.
- **Ignoring fan-out cost.** One event to 100,000 subscribers means 100,000 writes. Plan batching, topic sharding and slow-consumer handling.
- **Forgetting proxies.** Corporate proxies, CDNs and some load balancers buffer or kill idle long-lived connections. Send periodic heartbeats and test through your real infrastructure.
- **Polling too aggressively.** A 100 ms poll across many clients is a self-inflicted denial of service. Add jitter and back off when nothing changes.
- **Assuming ordering and exactly-once delivery.** After reconnect you can get duplicates or gaps. Design messages to be idempotent and carry sequence numbers (see [[system-design/idempotency-exactly-once]]).
- **Skipping authentication on the upgrade or stream request.** A long-lived connection authenticated once can outlive the user's session; re-check or expire it.

> **Note:** WebTransport and some other newer APIs have uneven browser support and server library maturity. Verify current support (caniuse, MDN compatibility tables) before choosing them, and keep a WebSocket or SSE fallback for production.

## Revision questions

<details>
<summary>What is the difference between short polling and long polling, and why would you pick long polling?</summary>

Short polling sends requests on a fixed timer and the server answers immediately, usually with "nothing new". Long polling makes the server hold the request until data exists or a timeout hits, so updates arrive as soon as they happen and there are far fewer empty responses. The cost is held-open requests on the server and still one new request per event.

</details>

<details>
<summary>When would you choose SSE over WebSockets?</summary>

When data flows mainly server to client (notifications, feeds, dashboards, LLM token streaming). SSE runs over ordinary HTTP, gets automatic reconnection and `Last-Event-ID` resume from `EventSource`, and works with existing auth and infrastructure. Choose WebSockets when the client also sends frequent messages, or you need binary frames.

</details>

<details>
<summary>Why does WebRTC need a signaling server if it is peer to peer?</summary>

Peers must exchange session descriptions (SDP) and network candidates (ICE) before they can connect, and they cannot do that without some existing channel. The WebRTC spec deliberately leaves signaling to the application, which typically uses a WebSocket or HTTP endpoint. After connecting, media and data flow directly (or via TURN relay).

</details>

<details>
<summary>How do you decide which real-time technique to use for a new feature?</summary>

Write the latency budget, then ask: direction (one-way or two-way), update frequency, fan-out, need for binary or media, and reliability requirements. Start from the simplest option that fits: polling for slow data, SSE for server push, WebSockets for frequent two-way messaging, WebRTC for media or P2P, MQTT for constrained devices.

</details>

<details>
<summary>A WebSocket connection is open, so can you skip persisting messages? Why or why not?</summary>

No. Connections drop for many reasons and messages sent during the gap are lost. Persist events (or use a log such as a stream) and have clients resume from the last sequence number or ID on reconnect.

</details>

## Related

- [[polling-long-polling]] for the baseline techniques
- [[server-sent-events]] for one-way push over HTTP
- [[websockets-protocol]] for full-duplex messaging
- [[scaling-websockets]] for running connections at scale
- [[webrtc]] for peer-to-peer media and data
- [[backend/websockets-realtime]] for the backend-side overview
- [[networking/http-evolution]] for how HTTP/1.1, 2 and 3 change long-lived connections
- [[redis/redis-pubsub]] for a common backplane
