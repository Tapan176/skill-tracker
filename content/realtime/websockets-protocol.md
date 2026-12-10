---
title: "The WebSocket protocol"
summary: "How WebSockets work on the wire: the HTTP upgrade handshake, frames, opcodes, masking, ping/pong, close codes, subprotocols and authentication patterns, with browser and Node.js (ws) code."
parent: null
order: 20
level: intermediate
tags: [realtime, websockets, protocols, networking]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc6455
  - https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
  - https://websockets.spec.whatwg.org/
  - https://github.com/websockets/ws
  - https://www.rfc-editor.org/rfc/rfc7692
  - https://www.rfc-editor.org/rfc/rfc8441
---

## TL;DR

A **WebSocket** is a persistent, full-duplex message channel between a client and a server, built on TCP. It starts as an HTTP/1.1 `GET` with `Upgrade: websocket`; after the server replies `101 Switching Protocols`, both sides exchange small **frames** (text, binary, ping, pong, close) with very low overhead. The protocol is RFC 6455. You must handle authentication, heartbeats, reconnection and message framing semantics yourself.

## Explained simply

### The problem, before any jargon

Ordinary web traffic (**HTTP**) works like a vending machine: the browser asks, the server answers, and that exchange is over. The server cannot speak first. That is a problem for chat, live scores, multiplayer games, collaborative editors and dashboards, where the server has news the moment it happens. The old workarounds were to ask again and again ("anything new? anything new?"), which wastes bandwidth and adds delay, because every request carries a few hundred bytes of headers even when the answer is "no".

A **WebSocket** fixes this by opening one connection and keeping it open, so that **either side can send at any time**, with only a few bytes of overhead per message. The rules for how this works on the wire are written in a standard called RFC 6455.

### The picture to keep in your head

Think of HTTP as sending letters and a WebSocket as a phone call.

- The call starts with a letter that says "can we switch to a phone call?". This is the **opening handshake**: a normal HTTP `GET` request with the header `Upgrade: websocket`. Because it starts as HTTP, it passes through the usual ports (80 and 443) and existing infrastructure.
- The server writes back "yes, switching now", the status **`101 Switching Protocols`**. From then on the same connection (a **TCP** connection, the reliable byte pipe under most internet traffic) stops carrying HTTP and carries WebSocket data.
- On the call, both people talk whenever they like. This is **full-duplex**: both directions at once.
- What your code sends and receives is a **message**: a piece of text or a chunk of binary data. On the wire, each message travels in one or more **frames**: small packets with a 2 to 14 byte header saying what kind of frame it is (the **opcode**: text, binary, ping, pong, close) and how long it is.
- Every so often one side asks "still there?" and the other says "yes". These are **ping** and **pong** frames. They exist because a phone line can go silently dead: if a phone leaves Wi-Fi without saying goodbye, the server may think the connection is open for minutes.
- To hang up, one side says goodbye with a reason number, the **close code** (1000 means normal), the other repeats it, and the line closes.
- Callers (clients) must scramble each frame they send with a random 4-byte key. This is **masking**. It is not secrecy (the key travels inside the frame). It stops a malicious script from crafting bytes that a confused proxy in the middle could mistake for an HTTP request. Real secrecy comes from using **`wss://`**, which wraps everything in TLS encryption, as `https://` does.

### Step by step: a tiny chat session on the wire

1. **The browser runs** `new WebSocket("wss://example.com/chat")`. It opens a TLS connection and sends:

```http
GET /chat HTTP/1.1
Host: example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Origin: https://app.example.com
```

The key is 16 random bytes, base64 encoded.

2. **The server computes the reply.** It appends the fixed string `258EAFA5-E914-47DA-95CA-C5AB0DC85B11` to the key, takes the SHA-1 hash, and base64 encodes it: `s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`. It answers `HTTP/1.1 101 Switching Protocols` with `Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`. This proves the server really speaks WebSocket (a plain web server or cache could not produce it). It proves nothing about who the user is.
3. **The browser sends "Hello".** The library builds one text frame:

| Bytes | Meaning |
| --- | --- |
| `81` | final frame of the message (FIN = 1), opcode 1 = text |
| `85` | mask bit set (client frame), payload length 5 |
| `37 fa 21 3d` | the random masking key |
| `7f 9f 4d 51 58` | "Hello" XORed byte by byte with the key, repeating every 4 bytes |

Eleven bytes in total, for a five-character message. The server XORs again with the same key to get "Hello" back. If a client frame ever arrives unmasked, the server must close the connection.

4. **The server replies "hi".** Server frames are not masked: `81 02 68 69` (text, length 2, then the letters). Four bytes.
5. **Thirty seconds pass with no chat.** The server sends a ping frame; the browser answers with a pong automatically. If no pong comes back before the next round, the server assumes the peer is gone and drops the connection.
6. **The user closes the tab.** The browser sends a close frame with code 1001 ("going away"), the server echoes a close frame, and the TCP connection ends. If the network had simply died instead, the client would report code 1006 (abnormal closure, no close frame received); that code is never actually sent on the wire.

### What TCP gives you, and what it does not

Because WebSockets run on TCP, messages arrive complete and in order as long as the connection lives. But there is no confirmation that the other side's application processed a message, and no automatic resume after a drop. Messages sent just before a disconnect may be lost. Real apps add their own message ids, acknowledgements and "send me what I missed" logic, plus reconnect with growing, randomised delays (**backoff with jitter**) so thousands of clients do not all reconnect at the same instant.

### The security gaps you must close yourself

- **Browsers do not apply the usual cross-site protections** (the same-origin policy and CORS) to WebSocket handshakes, but they do send the user's cookies. So a page on another site could open a socket to your server as the logged-in user: **cross-site WebSocket hijacking**. Check the `Origin` header against an allow-list.
- **The browser API cannot set an `Authorization` header.** Common patterns: cookies plus an Origin check, a short-lived single-use ticket in the URL fetched from an authenticated HTTP call, or an "auth" message sent first, with the server closing the socket (a private code such as 4401) if it is missing or wrong.
- **Limit message size and rate**, or one client can send gigabytes.

### How to spot it

- In browser developer tools, the Network tab shows a request with status `101` and a Messages panel listing frames.
- URLs that start with `ws://` or `wss://`; production should always use `wss://`.
- Close codes in logs: 1000 normal, 1001 going away, 1006 dropped without goodbye, 1008 policy violation, 4000 to 4999 application-defined.
- Connections that pile up on a server long after users left: missing ping/pong heartbeats.
- Reconnect storms after a deploy: missing backoff, or retrying after an authentication failure that will never succeed.

## Core idea

### Why WebSockets exist

HTTP gives one response per request. Hacks like [[polling-long-polling]] fake push at high overhead (headers on every message). WebSockets keep one TCP connection open and let either side send at any time with 2 to 14 bytes of framing overhead per message (client-to-server frames add a 4-byte mask).

A **message** is what your application sees (a string or binary blob). On the wire a message is carried by one or more **frames**.

### The opening handshake

The handshake reuses HTTP so it passes through ports 80 and 443 and existing infrastructure.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: GET /chat HTTP/1.1 with Upgrade websocket and Sec-WebSocket-Key
  S-->>C: 101 Switching Protocols with Sec-WebSocket-Accept
  Note over C,S: TCP connection now speaks WebSocket frames
  C->>S: text frame hello
  S-->>C: text frame hi
  C->>S: ping
  S-->>C: pong
  C->>S: close 1000
  S-->>C: close 1000
```

Request:

```http
GET /chat HTTP/1.1
Host: example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Origin: https://app.example.com
Sec-WebSocket-Protocol: chat.v2, chat.v1
Sec-WebSocket-Extensions: permessage-deflate
```

Response:

```http
HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
Sec-WebSocket-Protocol: chat.v2
```

How `Sec-WebSocket-Accept` is computed: take the client's `Sec-WebSocket-Key`, append the fixed GUID `258EAFA5-E914-47DA-95CA-C5AB0DC85B11`, SHA-1 hash it, base64 encode. This proves the server understood the WebSocket protocol (it prevents a plain HTTP server or cache from being tricked into "accepting"). It is not authentication or encryption.

Notes:

- The scheme is `ws://` (plain) or `wss://` (TLS). Always use **`wss://`** in production: it prevents proxies mangling traffic and protects data (see [[networking/tls]]).
- **Origin header**: browsers send it; the server should check it against an allow-list, because WebSockets are **not** bound by the same-origin policy or CORS (see Pitfalls).
- **Subprotocol** (`Sec-WebSocket-Protocol`): an application-level agreement (e.g. `graphql-transport-ws`, `mqtt`, your own `chat.v2`). The browser API lets you pass a list; the server picks one.
- **Extensions**: `permessage-deflate` (RFC 7692) compresses messages; it costs CPU and memory per connection.
- Over HTTP/2 and HTTP/3, WebSockets can be bootstrapped with extended CONNECT (RFC 8441, RFC 9220); support varies, and most deployments still use HTTP/1.1 for the upgrade.

### Frames

After the handshake, data moves in frames. Header layout (simplified):

| Part | Size | Meaning |
| --- | --- | --- |
| FIN | 1 bit | 1 = final frame of the message |
| RSV1-3 | 3 bits | Reserved for extensions (RSV1 marks compressed with permessage-deflate) |
| Opcode | 4 bits | Frame type |
| MASK | 1 bit | 1 if payload is masked (must be 1 from client) |
| Payload length | 7 bits, or +16 or +64 bits | 0-125 direct; 126 means the next 2 bytes hold the length; 127 means the next 8 bytes |
| Masking key | 4 bytes, if MASK = 1 | XOR key |
| Payload | N bytes | Data |

Opcodes:

| Opcode | Meaning | Notes |
| --- | --- | --- |
| 0x0 | Continuation | Later fragment of a fragmented message |
| 0x1 | Text | Must be valid UTF-8 |
| 0x2 | Binary | Arbitrary bytes |
| 0x8 | Close | Optional 2-byte status code plus reason |
| 0x9 | Ping | Control frame, up to 125 bytes payload |
| 0xA | Pong | Reply to ping, or unsolicited one-way heartbeat |

**Fragmentation**: a large message can be split across frames (first frame has opcode 1 or 2 and FIN = 0; later frames use opcode 0; the last has FIN = 1). Control frames (close, ping, pong) may be interleaved between fragments but are never fragmented.

**Masking**: every client-to-server frame is XORed with a random 32-bit key (`payload[i] ^ key[i % 4]`). It is not for secrecy (the key is in the frame). It exists to stop malicious scripts from crafting byte sequences that a naive intermediary cache or proxy could misinterpret as HTTP (cache poisoning attacks described in the RFC's security considerations). Server-to-client frames are not masked, and a server must close the connection if it receives an unmasked client frame.

### Ordering and delivery

WebSockets ride on TCP, so messages arrive **in order and reliably, as long as the connection lives**. But there is no application-level acknowledgement, no resume, and no guarantee that a message sent just before a drop was processed. Real systems add message IDs, acks and replay (see [[scaling-websockets]]). Because TCP delivers a byte stream, one lost packet delays everything behind it (**head-of-line blocking**); that is why latency-critical games and media use UDP-based alternatives ([[webrtc]]).

### Heartbeats: ping and pong

Either side can send a **ping**; the peer must reply with a **pong** carrying the same payload. Uses:

1. **Liveness**: a half-open TCP connection (the other side vanished without FIN, e.g. a phone left Wi-Fi) can look "open" for minutes. If no pong arrives within a timeout, terminate the socket.
2. **Keep-alive** through NATs and proxies with idle timeouts (often 30-60 s).

Browsers do not expose ping/pong in JavaScript; the browser answers server pings automatically but you cannot send protocol-level pings from page code. So browser apps usually add application-level heartbeat messages (`{"type":"ping"}`), while servers using `ws` can send real ping frames.

### Close handshake and status codes

Closing is a two-step exchange: one side sends a close frame with a code, the other echoes one back, then TCP closes. Common codes:

| Code | Meaning |
| --- | --- |
| 1000 | Normal closure |
| 1001 | Going away (server shutdown, page navigated away) |
| 1002 | Protocol error |
| 1003 | Unsupported data type |
| 1005 | No status code present (reserved, never sent on the wire) |
| 1006 | Abnormal closure, no close frame (connection dropped); set locally by the client |
| 1007 | Invalid payload data (e.g. non-UTF-8 text) |
| 1008 | Policy violation (a generic choice for auth failures) |
| 1009 | Message too big |
| 1011 | Server error |
| 1012, 1013 | Service restart, try again later (registered later; used by many servers for deploys and overload) |
| 4000-4999 | Private use: your own application codes (e.g. 4001 token expired) |

Browser `ws.close(code, reason)` only allows 1000 or 3000-4999; the reason is at most 123 bytes.

### Authentication and authorization

The browser `WebSocket` constructor cannot set arbitrary headers (no `Authorization`). Common patterns:

| Pattern | How | Trade-off |
| --- | --- | --- |
| Cookie session | Browser sends cookies on the handshake automatically | Simple; must check `Origin` to prevent **cross-site WebSocket hijacking (CSWSH)**; consider `SameSite` cookies |
| Ticket in query string | Client calls `POST /ws-ticket` (authenticated), gets a single-use, 30-second token, connects with `?ticket=...` | Safe if single-use and short-lived; long-lived JWTs in URLs leak into logs |
| First-message auth | Connect, then send `{"type":"auth","token":...}` as the first message; close with 4401 if wrong or late | Unauthenticated sockets exist briefly: enforce a short deadline and limits |
| Subprotocol trick | Pass token as a second subprotocol value | Hacky; shows up in headers; avoid unless required |

Also: re-validate or expire authorization for long-lived connections (token expiry, user logout, permission change), and authorize every channel subscription, not just the connection.

### Browser API essentials

```ts
const ws = new WebSocket("wss://example.com/chat", ["chat.v2"]);
ws.binaryType = "arraybuffer";        // or "blob" (default)
ws.onopen = () => ws.send("hello");   // only valid once readyState is OPEN
ws.onmessage = (e) => console.log(e.data);
ws.onclose = (e) => console.log(e.code, e.reason, e.wasClean);
ws.onerror = () => { /* gives no detail on purpose; onclose follows */ };
```

`readyState`: 0 CONNECTING, 1 OPEN, 2 CLOSING, 3 CLOSED. `ws.bufferedAmount` tells you bytes queued but not yet sent: check it to avoid unbounded buffering (**backpressure**). The classic `WebSocket` API has no built-in backpressure for incoming messages; a newer `WebSocketStream` proposal exists but is not broadly supported, so check compatibility before use.

## Example

### Node.js server with the `ws` library (ws 8.x, Node 20+)

```ts
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "node:http";

const server = createServer();
const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 }); // 1 MiB cap

// Authenticate during the HTTP upgrade, before accepting
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url!, "http://localhost");
  const ticket = url.searchParams.get("ticket");
  const origin = req.headers.origin;
  if (origin !== "https://app.example.com" || !consumeTicket(ticket)) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    return socket.destroy();
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

// Heartbeat: ping every 30 s, terminate if no pong since last round
const alive = new WeakMap<WebSocket, boolean>();
wss.on("connection", (ws) => {
  alive.set(ws, true);
  ws.on("pong", () => alive.set(ws, true));
  ws.on("message", (data, isBinary) => {
    // broadcast to everyone else
    for (const c of wss.clients) {
      if (c !== ws && c.readyState === WebSocket.OPEN) c.send(data, { binary: isBinary });
    }
  });
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.get(ws)) { ws.terminate(); continue; } // no pong: dead
    alive.set(ws, false);
    ws.ping();
  }
}, 30_000);

server.listen(8080);

declare function consumeTicket(t: string | null): boolean; // your single-use token store
```

### Browser client with reconnect and backoff

```ts
function connect(attempt = 0) {
  const ws = new WebSocket(`wss://example.com/ws?ticket=${getTicket()}`);
  let opened = false;
  ws.onopen = () => { opened = true; attempt = 0; };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = (e) => {
    if (e.code === 4401) return;                       // auth failed: do not loop
    const delay = Math.min(30_000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2);
    setTimeout(() => connect(opened ? 0 : attempt + 1), delay); // backoff with jitter
  };
}
connect();
```

### Inspecting the handshake

```bash
$ curl -i -N \
    -H "Connection: Upgrade" -H "Upgrade: websocket" \
    -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
    http://localhost:8080/
HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

The key above is the sample from RFC 6455, and the accept value shown is what the RFC derives for it.

## Pitfalls

- **Skipping the Origin check.** WebSockets ignore the same-origin policy, so if you authenticate with cookies a malicious page can open a socket as the victim (**cross-site WebSocket hijacking**). Validate `Origin`, use `SameSite` cookies or tickets, and require a CSRF-style token.
- **No heartbeat.** Half-open connections linger and leak resources; proxies drop idle sockets silently. Ping from the server and terminate on missed pongs.
- **No size limits.** An unbounded `maxPayload` lets one client send gigabytes. Set limits on message size and rate.
- **Trusting `onerror`.** The browser deliberately gives no detail; rely on `onclose` code and your own logs.
- **Unbounded send buffers.** Sending faster than a slow client reads grows memory. Check `bufferedAmount` (browser) or `ws.bufferedAmount` (Node) and drop or slow down slow consumers.
- **Plain `ws://` in production.** Intermediaries can corrupt or block it, and data is exposed. Use `wss://`.
- **Assuming messages equal frames.** Fragmentation and compression mean your code must treat the library's "message" event as the unit, never packet boundaries. Also, text frames must be valid UTF-8 or the connection is failed with 1007.
- **Reconnect loops without backoff or on permanent errors.** Retry storms hit servers just recovering; do not retry on auth failure codes.

> **Note:** `permessage-deflate` has had memory and CPU cost concerns at scale (each connection keeps compression state). Many high-connection-count deployments disable it or tune its window sizes, and compressing secrets next to attacker-controlled data raises CRIME/BREACH-style risks.

## Revision questions

<details>
<summary>Walk through the WebSocket opening handshake. What does Sec-WebSocket-Accept prove?</summary>

The client sends an HTTP/1.1 GET with `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Version: 13` and a random `Sec-WebSocket-Key`. The server replies `101 Switching Protocols` with `Sec-WebSocket-Accept` = base64(SHA-1(key + fixed GUID)). It proves the server understands WebSockets and is not a confused HTTP cache echoing the request; it does not authenticate anyone.

</details>

<details>
<summary>Why are client-to-server frames masked, and does masking provide security?</summary>

Masking with a random 4-byte key defends intermediaries (proxies, caches) against attacks where script-controlled bytes in a frame look like a valid HTTP request. It is not encryption, since the key travels in the frame. Confidentiality comes from `wss://` (TLS).

</details>

<details>
<summary>How do you authenticate a browser WebSocket connection, given you cannot set an Authorization header?</summary>

Use cookies (with an `Origin` check and `SameSite`), a short-lived single-use ticket in the query string obtained from an authenticated HTTP call, or send an auth message first and close with a 4xxx code if it is missing or invalid. Also re-check authorization when tokens expire and on each subscribe request.

</details>

<details>
<summary>How do you detect a dead connection, and why isn't TCP enough?</summary>

A half-open TCP connection (peer crashed or lost network without sending FIN/RST) can look open for a long time, as no data is flowing to reveal it. Send periodic ping frames and close the socket if no pong arrives within a timeout. Browsers can't send protocol pings, so use application-level heartbeats there.

</details>

<details>
<summary>What do close codes 1000, 1001, 1006 and 1008 mean, and where do app-specific codes go?</summary>

1000 normal, 1001 going away (shutdown or navigation), 1006 abnormal (connection dropped without a close frame; only set locally), 1008 policy violation. Application-defined codes use the 4000-4999 range, for example 4401 for expired auth.

</details>

<details>
<summary>What is cross-site WebSocket hijacking and how do you prevent it?</summary>

Because browsers do not apply the same-origin policy to WebSocket handshakes, a page on `evil.com` can open a socket to your server and the browser attaches the user's cookies. Prevent it by validating the `Origin` header against an allow-list, using `SameSite=Lax/Strict` cookies, and requiring a token that the attacker's page cannot obtain.

</details>

## Related

- [[realtime-overview]] for choosing a technique
- [[scaling-websockets]] for running many connections across servers
- [[server-sent-events]] for the one-way alternative
- [[backend/websockets-realtime]] for the backend overview and chat-style examples
- [[nodejs/websockets-node]] for Node-specific libraries and patterns
- [[networking/tcp]] for head-of-line blocking and half-open connections
- [[networking/http-evolution]] for HTTP/1.1 upgrade versus HTTP/2 and HTTP/3
- [[backend/web-security-cors-csp]] for the same-origin policy and why it excludes WebSockets
