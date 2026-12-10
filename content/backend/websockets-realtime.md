---
title: "WebSockets and real-time"
summary: "How servers push data to clients: polling, long polling, Server-Sent Events and WebSockets, how the WebSocket upgrade works, heartbeats and reconnection, and how to scale real-time connections across many servers with a pub/sub backplane."
parent: rest-api-design
order: 20
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc6455
  - https://www.rfc-editor.org/rfc/rfc8441
  - https://html.spec.whatwg.org/multipage/server-sent-events.html
  - https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
  - https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
  - https://websockets.readthedocs.io/en/stable/
  - https://redis.io/docs/latest/develop/pubsub/
---

## TL;DR

Plain HTTP is "client asks, server answers", so the server cannot speak first. To push updates you can **poll** (ask repeatedly), **long poll** (ask and let the server hold the request until there is news), use **Server-Sent Events** (one long HTTP response the server keeps writing events to, one direction only) or open a **WebSocket** (an upgraded connection where both sides send messages at any time). Use SSE for server-to-client feeds such as notifications and streaming AI tokens, WebSockets for two-way interaction such as chat and games. To run more than one server you need a **pub/sub backplane** (for example Redis) so a message reaches users connected to any instance.

## Explained simply

### The problem, before any jargon

Ordinary web traffic follows one rule: the browser asks, the server answers. The server can never speak first. That is fine for loading a page, but many features need the opposite: a chat message from a friend, a goal in a live match, a progress bar for a long upload, or an AI answer appearing word by word. In each case something happens **on the server**, and the user should see it within a fraction of a second, without pressing refresh. The delay between "it happened" and "the user sees it" is called **latency**.

So the question this topic answers is: how does a server **push** news to a browser when the web was built for the browser to **pull**? There are four answers, each a different trade-off, and then a second problem once you run more than one server.

### The picture to keep in your head

You are waiting for a parcel, and the courier company is the server.

- **Short polling**: you walk to the front door every five minutes to check. Most trips find nothing, and the parcel can sit outside for almost five minutes. In web terms, the browser sends a normal request every few seconds asking "anything new?".
- **Long polling**: you phone the courier and say "stay on the line until there is news". When they finally speak, you hang up and immediately call again. The browser sends a request, the server **holds** it open until there is something to say (or a timeout, say 30 seconds), answers, and the browser asks again.
- **Server-Sent Events (SSE)**: you subscribe to the courier's text updates. They message you whenever something happens; you cannot reply on that channel. If your phone loses signal, it reconnects and says "the last update I got was number 5". Technically, the browser makes one ordinary request, and the server answers with a response that never ends, writing small text **events** into it whenever it likes. The browser's built-in `EventSource` reconnects automatically and sends the last event ID it saw.
- **WebSocket**: you and the courier open a walkie-talkie channel. Either side can talk at any moment, in both directions. But if the line drops, nobody calls back for you; you must reconnect yourself.

A WebSocket begins life as a normal web request that asks to **upgrade**: "can we switch this connection to walkie-talkie mode?". The server replies with status `101 Switching Protocols`, and from then on the same connection carries small messages called **frames** both ways. Some frames carry data (text or binary); others are housekeeping: **ping** ("are you still there?"), **pong** ("yes"), and **close** (with a code such as `1000` for a normal goodbye). Use `wss://` (encrypted) in production, never plain `ws://`.

### Step by step: one chat message across two servers

Asha and Ben are in the same chat room, but the load balancer happened to connect Asha to server A and Ben to server B. Both servers subscribe to a shared channel `chat:lobby` in Redis.

1. Asha's browser sends `GET /chat` with `Upgrade: websocket` and a random `Sec-WebSocket-Key`. Server A checks the `Origin` header (is this our own website?), checks her login cookie, and replies `101 Switching Protocols`. The socket is open.
2. Ben does the same with server B.
3. Asha types "hello". Her browser sends one text frame: `{"name":"Asha","text":"hello"}`.
4. Server A validates and trims the message, then **publishes** it to `chat:lobby` in Redis instead of only sending it to its own users.
5. Redis delivers the message to every subscriber: servers A and B.
6. Server A forwards it to its local connections (Asha sees her own message). Server B forwards it to Ben.
7. Twenty seconds of silence pass. Server A sends a **ping**; Asha's browser answers **pong**. The connection is known to be alive, and the load balancer sees traffic, so it does not cut the "idle" connection.
8. Server B is restarted for a deploy. It sends close code `1001` ("going away"). Ben's client starts reconnecting.

Without step 4 and 5 (the shared channel), Ben would never see Asha's message, because server A only knows its own connections. That shared channel is called a **pub/sub backplane**: every server publishes what it receives and relays whatever it hears.

### Step by step: reconnecting politely

When server B restarted, it was not just Ben who got disconnected; perhaps 20,000 users were. If they all reconnect instantly, they hit the servers at the same moment and can knock them over again (a **thundering herd**). So clients use **exponential backoff with jitter**: wait 1 second, then 2, 4, 8, 16, capped at 30, adding a random extra delay to each so clients spread out.

| Attempt | Base wait | With jitter (example) | Result |
| --- | --- | --- | --- |
| 1 | 1 s | 1.4 s | failed, server still starting |
| 2 | 2 s | 2.3 s | failed |
| 3 | 4 s | 4.9 s | connected to server A |

Once connected, Ben's client **resyncs**: it asks "give me everything after message 812", the last ID it processed. That only works if messages are stored somewhere (a database or Redis Streams), because plain Redis Pub/Sub is fire-and-forget: anything published while a server was down is simply gone.

### Choosing between them

- **SSE** fits one-way feeds: notifications, dashboards, progress, and streaming AI tokens. It is plain HTTP, reconnects by itself, and passes through proxies easily, but it is text only and server-to-client only.
- **WebSocket** fits genuinely two-way, frequent traffic: chat, multiplayer games, collaborative editing. Each message costs only a few bytes of framing, but you build reconnection, message IDs and rooms yourself (or use a library).
- **Long polling** is a fallback that works through almost any network.
- **Short polling** is fine when updates are rare and a delay of a few seconds does not matter.

### Why real-time connections are harder to run

A normal request lasts milliseconds; a WebSocket or SSE connection can stay open for hours. That changes things. Each open connection costs memory and a file handle on the server. Load balancers and proxies must allow the upgrade and have idle timeouts longer than your ping interval, and proxies such as Nginx must not **buffer** SSE responses (or events arrive in bursts). Every deploy disconnects everyone on that server, so clients must expect to reconnect. And the browser `WebSocket` API sends cookies but CORS rules do not apply, which is why checking `Origin` matters: otherwise another website could open a socket as your logged-in user (**cross-site WebSocket hijacking**).

### How to spot it

- A browser network tab showing a request with status `101` (WebSocket) or a request of type `text/event-stream` that never finishes (SSE).
- Users on one server not seeing messages from users on another: a missing backplane.
- Connections dying after exactly 60 seconds of quiet: a proxy idle timeout and no heartbeat.
- A huge spike of connections right after each deploy: no backoff or jitter.
- Close code `1006` in client logs: the connection dropped without a proper goodbye, usually a network or proxy problem.

## Core idea

### The problem: HTTP is pull, real-time needs push

In normal HTTP the client sends a request and the server responds; the server cannot send anything unless asked. **Real-time** features (chat, live scores, dashboards, collaborative editing, progress bars, notifications) need the server to tell the client "something changed" with low **latency** (delay between the event and the user seeing it).

### Four techniques

**Short polling**: the client asks every few seconds, "anything new?". Simple and works everywhere, but most requests return nothing, and updates arrive up to one interval late.

**Long polling**: the client asks, and the server **holds** the request open until there is news or a timeout (say 30 seconds), then responds. The client immediately asks again. Latency is low, it works over any HTTP infrastructure, but each message costs a full request-response cycle and servers must hold many pending requests.

**Server-Sent Events (SSE)**: the client makes one ordinary `GET` request; the server responds with `Content-Type: text/event-stream` and never finishes the response, writing events as text whenever it wants. Browsers expose it through the built-in **`EventSource`** API, which **reconnects automatically** and resends the last event ID it saw (`Last-Event-ID` header) so the server can catch it up. It is one-way (server to client) and text only. Over HTTP/1.1, browsers limit each site to about 6 connections, which limits open SSE tabs; over HTTP/2 or HTTP/3 the streams share one connection so this mostly disappears.

**WebSocket** (RFC 6455): starts as an HTTP request that asks to **upgrade** the connection. After the server agrees with `101 Switching Protocols`, the TCP connection stops speaking HTTP and carries **frames** (small binary-framed messages) in both directions at any time. Messages can be text or binary. There is no built-in reconnection, message IDs or rooms: you build those or use a library.

| | Short polling | Long polling | SSE | WebSocket |
| --- | --- | --- | --- | --- |
| Direction | Client pulls | Client pulls, server delays answer | Server to client | Both ways |
| Latency | Up to the interval | Low | Low | Lowest |
| Overhead per message | Full HTTP request | Full HTTP request | A few bytes | A few bytes (2 to 14 byte frame header) |
| Browser API | `fetch` | `fetch` | `EventSource` | `WebSocket` |
| Auto reconnect | n/a | You build it | Built in | You build it |
| Binary data | Yes | Yes | No (text) | Yes |
| Works through every proxy | Yes | Yes | Mostly (needs buffering off) | Mostly (proxy must support Upgrade) |
| Typical use | Rare updates, simple jobs | Fallback | Notifications, feeds, LLM token streaming | Chat, games, collaborative editing |

### How the WebSocket handshake works

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: GET /chat with Upgrade websocket, Sec-WebSocket-Key
    S-->>B: 101 Switching Protocols, Sec-WebSocket-Accept
    Note over B,S: Same TCP connection, now WebSocket frames
    B->>S: text frame hello
    S-->>B: text frame hi Asha
    S-->>B: ping
    B->>S: pong
    B->>S: close frame 1000
    S-->>B: close frame 1000
```

The request carries:

```http
GET /chat HTTP/1.1
Host: example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Origin: https://app.example.com
```

The server proves it understands WebSockets by hashing the key with a fixed GUID and returning it as `Sec-WebSocket-Accept`. This is not security; it just prevents confusion with ordinary HTTP. The URL schemes are `ws://` (plain) and `wss://` (over TLS; always use this in production). On HTTP/2, RFC 8441 defines an equivalent "extended CONNECT" mechanism; HTTP/3 has a similar one (RFC 9220).

Key WebSocket terms:

- **Frame**: the unit on the wire. **Data frames** carry text or binary; **control frames** are `ping`, `pong` and `close`.
- **Ping/pong (heartbeat)**: one side sends `ping`, the other must answer `pong`. This detects dead connections and keeps idle connections from being cut by proxies and load balancers that close silent connections (often after 60 seconds).
- **Close codes**: `1000` normal, `1001` going away (server shutting down, page closing), `1006` abnormal (connection dropped without a close frame, seen only by the application, never sent), `1008` policy violation, `1011` server error.
- **Subprotocol**: an agreed message format negotiated with `Sec-WebSocket-Protocol` (for example `graphql-transport-ws`).

### Connection lifecycle

```mermaid
stateDiagram-v2
    [*] --> Connecting
    Connecting --> Open: 101 received
    Connecting --> Closed: handshake failed
    Open --> Open: messages, ping and pong
    Open --> Closing: close frame sent
    Closing --> Closed: close frame received
    Open --> Closed: network drop, code 1006
    Closed --> Connecting: client reconnects with backoff
    Closed --> [*]
```

Because networks drop, every real client needs **reconnection with exponential backoff and jitter**: wait 1 s, then 2 s, 4 s, 8 s up to a cap (say 30 s), each with a random extra delay, so thousands of clients do not reconnect at the same instant after a server restart (a **thundering herd**). After reconnecting, the client must **resync**: ask for anything it missed since the last message ID it processed.

### Scaling real-time connections

A WebSocket or SSE connection is **stateful** and **long-lived**: one user is pinned to one server process for minutes or hours. That changes how you scale:

1. **Many open connections per server.** Each connection costs memory (buffers, per-connection state) and a file descriptor. Event-driven servers (Node.js, Python asyncio, Go) can hold tens of thousands per process; raise OS limits such as `ulimit -n`.
2. **Messages must cross servers.** If Asha is connected to server A and Ben to server B, a message from Asha must reach B. The standard answer is a **pub/sub backplane**: every server subscribes to a shared channel (Redis Pub/Sub, NATS, Kafka, or a managed service), publishes incoming messages there, and forwards whatever it receives to its own local connections.
3. **Load balancers must support long connections.** Enable WebSocket upgrades, raise idle timeouts above your heartbeat interval, and for SSE turn off response buffering (in Nginx, `proxy_buffering off;` or the `X-Accel-Buffering: no` header).
4. **Deployments disconnect everyone.** Restarting a server drops all its connections. Drain gracefully (send close `1001`, let clients reconnect elsewhere) and rely on client backoff.
5. **Delivery guarantees.** Redis Pub/Sub is fire-and-forget: if a server is down, messages are lost. If messages matter, persist them (database, Redis Streams, Kafka) and let clients resync by last ID.

```mermaid
flowchart LR
    U1[Asha] -->|wss| LB[Load balancer]
    U2[Ben] -->|wss| LB
    U3[Chen] -->|SSE| LB
    LB --> A[Server A]
    LB --> B[Server B]
    A <-->|"publish, subscribe"| R[(Redis Pub/Sub)]
    B <-->|"publish, subscribe"| R
    A --> DB[(Message store)]
```

**Sticky sessions** (routing a client to the same server each time) are needed for some long-polling libraries such as Socket.IO's fallback mode, but plain WebSockets and SSE only need each individual connection to stay put, which happens naturally.

### Security basics

- Authenticate during the handshake: a session cookie, or a short-lived token. The browser `WebSocket` API cannot set custom headers, so tokens are often sent as the first message or a short-lived query parameter (avoid long-lived secrets in URLs; they end up in logs).
- **Check the `Origin` header** on upgrade requests. Browsers send cookies with WebSocket handshakes, and CORS does not apply to WebSockets, so a malicious site could otherwise open a socket as your user (**cross-site WebSocket hijacking**).
- Validate and size-limit every incoming message; rate-limit per connection.

## Example

### 1. Server-Sent Events with plain Node.js

No dependencies; Node.js 20 or newer.

```js
// sse.mjs  -  run with: node sse.mjs
import http from "node:http";

let eventId = 0;

http.createServer((req, res) => {
  if (req.url !== "/events") { res.writeHead(404).end(); return; }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",   // tells the client this is SSE
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",             // ask Nginx not to buffer the stream
  });
  res.write("retry: 3000\n\n");            // client should wait 3 s before reconnecting

  const timer = setInterval(() => {
    eventId++;
    // Each event: optional id and event name, data line(s), then a blank line
    res.write(`id: ${eventId}\nevent: price\ndata: ${JSON.stringify({ symbol: "ACME", price: 100 + eventId })}\n\n`);
  }, 1000);

  req.on("close", () => clearInterval(timer)); // stop work when the client disconnects
}).listen(3000, () => console.log("SSE on http://localhost:3000/events"));
```

```bash
# -N disables curl's output buffering so events appear as they arrive
curl -N http://localhost:3000/events
```

Expected output (one event per second; stop with Ctrl+C):

```text
retry: 3000

id: 1
event: price
data: {"symbol":"ACME","price":101}

id: 2
event: price
data: {"symbol":"ACME","price":102}
```

In a browser it takes three lines, and reconnection plus `Last-Event-ID` are automatic:

```js
const source = new EventSource("http://localhost:3000/events");
source.addEventListener("price", (e) => console.log(e.lastEventId, JSON.parse(e.data)));
source.onerror = () => console.log("connection lost, browser will retry");
```

### 2. A WebSocket chat server in Python

Uses the `websockets` library (version 14 or newer, which has the `websockets.asyncio` API) with Python 3.10 or newer.

```bash
pip install "websockets>=14"
```

```python
# chat_server.py  -  run with: python chat_server.py
import asyncio
import json
from websockets.asyncio.server import serve, broadcast

CLIENTS = set()

async def handler(ws):
    # Reject connections from unknown web origins (cross-site WebSocket hijacking)
    origin = ws.request.headers.get("Origin")
    if origin not in (None, "http://localhost:8000"):
        await ws.close(code=1008, reason="origin not allowed")
        return

    CLIENTS.add(ws)
    try:
        async for raw in ws:                         # loop ends when the client disconnects
            msg = json.loads(raw)
            text = str(msg.get("text", ""))[:500]    # validate and limit size
            out = json.dumps({"from": msg.get("name", "anon"), "text": text})
            broadcast(CLIENTS, out)                  # send to every connected client
    finally:
        CLIENTS.discard(ws)

async def main():
    # ping_interval sends a ping every 20 s; no pong within 20 s closes the connection
    async with serve(handler, "localhost", 8765, ping_interval=20, ping_timeout=20) as server:
        print("ws://localhost:8765")
        await server.serve_forever()

asyncio.run(main())
```

```python
# chat_client.py  -  run with: python chat_client.py (open two terminals)
import asyncio
import json
from websockets.asyncio.client import connect

async def main():
    async with connect("ws://localhost:8765") as ws:
        await ws.send(json.dumps({"name": "Asha", "text": "hello everyone"}))
        reply = await asyncio.wait_for(ws.recv(), timeout=5)  # our own message comes back
        print("received:", reply)

asyncio.run(main())
```

Expected output from the client:

```text
received: {"from": "Asha", "text": "hello everyone"}
```

Every connected client receives the broadcast. Command-line clients send no `Origin` header, so they are allowed; a browser page served from another site would be rejected with close code `1008`.

### 3. Scaling across processes with Redis Pub/Sub

Run the chat server twice on different ports. Without a backplane, users on port 8765 never see messages from users on 8766. With Redis, each instance publishes incoming messages and relays everything it hears to its own clients. Requires a Redis server (`docker run -p 6379:6379 redis:8`) and `pip install "redis>=5"`.

```python
# scaled_chat.py  -  run as: python scaled_chat.py 8765   and   python scaled_chat.py 8766
import asyncio
import json
import sys
import redis.asyncio as redis
from websockets.asyncio.server import serve, broadcast

PORT = int(sys.argv[1])
CHANNEL = "chat:lobby"
CLIENTS = set()
r = redis.Redis()                                   # localhost:6379

async def handler(ws):
    CLIENTS.add(ws)
    try:
        async for raw in ws:
            msg = json.loads(raw)
            payload = json.dumps({"from": msg.get("name", "anon"),
                                  "text": str(msg.get("text", ""))[:500],
                                  "via": PORT})
            await r.publish(CHANNEL, payload)       # do NOT broadcast locally: Redis echoes it back
    finally:
        CLIENTS.discard(ws)

async def relay_from_redis():
    pubsub = r.pubsub()
    await pubsub.subscribe(CHANNEL)
    async for item in pubsub.listen():             # first item is the subscribe confirmation
        if item["type"] == "message":
            broadcast(CLIENTS, item["data"].decode())

async def main():
    asyncio.create_task(relay_from_redis())
    async with serve(handler, "localhost", PORT) as server:
        print(f"instance on ws://localhost:{PORT}")
        await server.serve_forever()

asyncio.run(main())
```

Connect one client to each port (change the URL in `chat_client.py`, and for the listener use a client that only calls `await ws.recv()`). A message sent to 8765 reaches the client on 8766:

```text
# client connected to 8766 receives:
{"from": "Asha", "text": "hello everyone", "via": 8765}
```

Remember that Redis Pub/Sub does not store messages: anyone not subscribed at that moment misses them. For chat history, also write each message to a database (or use Redis Streams) and let reconnecting clients fetch what they missed.

## Pitfalls

- **Choosing WebSockets when SSE is enough.** For one-way feeds (notifications, progress, LLM streaming), SSE is plain HTTP, reconnects automatically and passes through proxies more easily. Use WebSockets when the client also sends frequent messages.
- **No heartbeat.** Load balancers and NAT routers silently drop idle connections, leaving "zombie" sockets on both ends. Send pings every 20 to 30 seconds and set proxy idle timeouts above that.
- **No reconnection strategy.** Mobile networks and deploys break connections constantly. Reconnect with exponential backoff plus jitter, and resync from the last message ID.
- **Keeping state only in server memory.** With several instances, an in-memory set of clients or rooms only knows about local users. Use a backplane for fan-out and a shared store for presence and history.
- **Proxy buffering breaking SSE.** Nginx and some CDNs buffer responses, so events arrive in bursts or not at all. Disable buffering for event-stream routes and send a comment line (`: keep-alive`) periodically.
- **Skipping the Origin check.** Cookies are sent with WebSocket handshakes and CORS does not apply. Validate `Origin` and authenticate every connection.
- **Trusting message contents.** A WebSocket is just another input channel. Validate, size-limit and rate-limit messages exactly as you would HTTP bodies.
- **Treating Redis Pub/Sub as durable.** It drops messages for disconnected subscribers. Persist important messages and design for at-least-once delivery with deduplication by ID.

> **Note:** Real-time connections are long-lived and stateful. Design for them to break: heartbeats, client reconnection with backoff, resync by last event ID, and a backplane so any server can reach any user.

## Revision questions

<details>
<summary>Compare long polling, SSE and WebSockets in one sentence each.</summary>

Long polling: the client sends a request that the server holds until there is news, then the client asks again. SSE: one long-lived HTTP response that the server streams text events into, server-to-client only, with built-in reconnection. WebSocket: an upgraded TCP connection carrying framed messages in both directions at any time.

</details>

<details>
<summary>What happens, step by step, when a browser opens a WebSocket?</summary>

It sends an HTTP `GET` with `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Key` and `Sec-WebSocket-Version: 13`. The server replies `101 Switching Protocols` with a matching `Sec-WebSocket-Accept`. From then on, the same TCP connection carries WebSocket frames (text, binary, ping, pong, close) in both directions.

</details>

<details>
<summary>Why do real-time apps need ping/pong heartbeats?</summary>

To detect dead connections that were dropped without a close frame, and to keep idle connections alive through load balancers and NAT devices that close silent connections. Without heartbeats, servers leak "zombie" connections and clients think they are connected when they are not.

</details>

<details>
<summary>You run two chat servers behind a load balancer and users complain that only some people see their messages. Why, and how do you fix it?</summary>

Each server only broadcasts to clients connected to itself, so users on the other instance miss messages. Add a pub/sub backplane such as Redis: every server publishes incoming messages to a shared channel and forwards everything it receives from that channel to its local clients.

</details>

<details>
<summary>What would happen if 50,000 clients reconnected immediately, with no delay, after a server restart?</summary>

They would all hit the servers at the same instant (a thundering herd), overloading handshakes, authentication and resync queries, possibly crashing the servers again. Exponential backoff with random jitter spreads the reconnections out.

</details>

<details>
<summary>Practical: write the raw text an SSE server sends for an event named "order" with id 42 and JSON data {"status":"shipped"}.</summary>

```text
id: 42
event: order
data: {"status":"shipped"}

```

The trailing blank line ends the event. The browser fires an `order` event, and on reconnect sends `Last-Event-ID: 42`.

</details>

## Related

- [[http-fundamentals]]
- [[rest-api-design]]
- [[graphql-grpc]]
- [[message-queues]]
- [[system-design]]
- [[nodejs/event-loop]]
