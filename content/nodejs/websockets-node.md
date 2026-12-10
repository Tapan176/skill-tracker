---
title: "WebSockets in Node"
summary: "Real-time two-way communication in Node: how the HTTP upgrade works, the ws library, Socket.IO rooms and acknowledgements, broadcasting, heartbeats, scaling across servers with Redis pub/sub, and Server-Sent Events as a simpler alternative."
parent: http-module
order: 40
level: intermediate
tags: [nodejs, websockets, realtime]
updated: 2026-12-09
sources:
  - https://github.com/websockets/ws
  - https://socket.io/docs/v4/
  - https://socket.io/docs/v4/redis-adapter/
  - https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
  - https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
  - https://datatracker.ietf.org/doc/html/rfc6455
---

## TL;DR

Plain HTTP is request and response: the browser asks, the server answers, and the server cannot speak first. A **WebSocket** is a long-lived two-way connection that starts as an HTTP request and is **upgraded**, after which either side can send messages at any time. In Node you use the `ws` library for a lean, standards-based server, or **Socket.IO** for extras such as rooms, automatic reconnection and fallbacks. To scale beyond one process you need a shared message bus like Redis. If you only need the server to push updates to the browser, **Server-Sent Events** (SSE) are simpler.

## Explained simply

### The problem, before any jargon

Normal web traffic (**HTTP**) works like a shop counter: the browser asks, the server answers, and the conversation is over. The server can never speak first. That is a problem for anything live: a chat message from a friend, a stock price that just moved, a teammate's cursor in a shared document. The server has the news, but it has no way to tell you until you ask.

The old workaround is **polling**: the browser asks "anything new?" every few seconds. Most answers are "no", which wastes requests, and when something does happen you still wait until the next check. What you actually want is one connection that stays open, where either side can send a message the instant it has one. That is a **WebSocket**.

### The picture to keep in your head

HTTP is like sending letters. A WebSocket is a **phone call**.

- The call starts with a normal letter that says "can we switch to the phone?". In WebSocket terms this is an ordinary HTTP request with an `Upgrade: websocket` header. If the server agrees, it replies with status `101 Switching Protocols`. This exchange is the **upgrade handshake**.
- After that, the same underlying network connection (a **TCP connection**) stays open, and both sides can talk whenever they like. Each thing said is a **message**; on the wire it travels as one or more **frames**.
- Your Node server is a **switchboard operator** with many open lines. Speaking the same thing into every open line is **broadcasting**. Speaking only to the lines tagged "room 1" is sending to a **room**.
- Some lines go silent because the caller's phone died, and nobody hung up properly. The operator says "still there?" every 30 seconds (a **ping**). A live caller automatically answers (a **pong**). Lines with no answer get cut. This routine is the **heartbeat**.
- If the company has two switchboards in two buildings (two Node processes), an operator in building A cannot reach callers in building B. They need an intercom between buildings. That intercom is usually **Redis pub/sub** (publish and subscribe): each building publishes announcements to it and hears everyone else's.

Where the analogy breaks: a phone call is one person to one person, but a WebSocket server holds thousands of lines at once, and each line is just an open socket object in memory inside one process.

### Step by step: two clients and a broadcast

Here is what happens with a small `ws` chat server listening on port 3000, path `/chat`, when two clients called `a` and `b` connect and `a` says hello.

1. Client `a` sends `GET /chat` with headers `Upgrade: websocket` and a random `Sec-WebSocket-Key`.
2. Node's built-in HTTP server sees the upgrade header and fires an `'upgrade'` event. The `ws` library handles it, replies `101 Switching Protocols`, and creates a WebSocket object for `a`. The server's `connection` handler runs and sends `a` a greeting.
3. Client `b` does the same. Now the server's set of clients, `wss.clients`, holds 2 sockets. The greeting sent to `b` says `{"type":"hello","clients":2}`.
4. `a` calls `send('hi from a')`. On the server, the `message` event fires with the data as a `Buffer` (raw bytes) plus an `isBinary` flag set to false.
5. The handler loops over `wss.clients`, skips the sender `a`, skips any socket whose `readyState` is not `OPEN`, and sends the text to `b`.
6. `b`'s `message` handler prints `b got: hi from a`.
7. Thirty seconds later the heartbeat timer runs. For each socket it checks a custom `isAlive` flag. Both are true, so it sets them to false and sends a ping. Both clients answer with a pong, which sets `isAlive` back to true.
8. If `b`'s laptop went to sleep, no pong arrives. At the next round `b` is still false, so the server calls `terminate()` and the ghost connection is gone.

| After step | Sockets in `wss.clients` | What `b` has printed |
| --- | --- | --- |
| 2 | 1 (a) | nothing |
| 3 | 2 (a, b) | `{"type":"hello","clients":2}` |
| 6 | 2 | plus `hi from a` |
| 8, b asleep | 1 (a) | (connection dropped) |

### ws versus Socket.IO

**`ws`** is a lean library that speaks the standard WebSocket protocol. It gives you sockets, `send`, events and pings, and nothing else: no rooms, no message names. You invent a message format, usually JSON like `{ "type": "chat", "text": "hi" }`.

**Socket.IO** is a bigger library with its own protocol on top. It adds named events (`emit('chat', data)`), **acknowledgements** (the receiver confirms it handled a message), rooms, automatic reconnection, and a fallback to plain HTTP requests if WebSockets are blocked. The catch: a plain WebSocket client cannot talk to a Socket.IO server. Both ends must use Socket.IO.

### Why running two servers breaks broadcasting

A WebSocket is **stateful**: it lives inside one Node process. With two processes behind a **load balancer** (a component that spreads incoming connections across servers), a broadcast on process A only reaches sockets connected to A. The fix is the intercom: every process subscribes to a Redis channel, and a broadcast is published there so every process delivers it to its own local sockets. Socket.IO ships this as a ready-made **adapter**. With `ws` you write a few lines yourself.

### The simpler option: Server-Sent Events

If only the server needs to talk (notifications, live feeds, streaming AI text), use **Server-Sent Events** (SSE). It is a normal HTTP response with type `text/event-stream` that never finishes; the server keeps writing `data:` lines. The browser's `EventSource` reads them and reconnects on its own, telling the server the last event ID it saw. Think radio broadcast instead of phone call: one direction, no special setup, works through ordinary proxies and cookies.

### How to spot it

- The app shows things that change without a page refresh (chat, live scores, collaborative cursors): WebSockets or SSE.
- Code with `new WebSocketServer`, `wss.clients`, `ws.on('message')`: the `ws` library.
- Code with `socket.emit`, `socket.join(room)`, `io.to(room)`: Socket.IO.
- A response header `Content-Type: text/event-stream`, or `new EventSource(...)` in the browser: SSE.
- Memory slowly growing and broadcasts getting slower: probably missing heartbeats and piling-up ghost sockets.
- Messages "sometimes" not arriving after adding a second server: missing Redis pub/sub.

## Core idea

### Why not just poll?

Before WebSockets, apps simulated real time by **polling**: the browser asks "anything new?" every few seconds. That wastes requests when nothing changed and still adds delay when something did. A WebSocket keeps one **TCP connection** open, so the server can send data the instant it exists, with only a few bytes of overhead per message. Typical uses: chat, live dashboards, multiplayer games, collaborative editing, notifications. See [[backend/websockets-realtime]] for the architecture-level comparison.

### The HTTP upgrade handshake

A WebSocket connection begins life as a normal HTTP/1.1 request carrying special headers. If the server agrees, it replies `101 Switching Protocols`, and from then on the same TCP socket speaks the WebSocket protocol instead of HTTP.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Node server
  B->>S: GET /chat with Upgrade websocket and Sec-WebSocket-Key
  S-->>B: 101 Switching Protocols with Sec-WebSocket-Accept
  Note over B,S: Same TCP socket, now WebSocket frames
  B->>S: text frame hello
  S->>B: text frame hi there
  S->>B: ping
  B->>S: pong
  B->>S: close frame
  S-->>B: close frame
```

In Node, the `node:http` server emits an `'upgrade'` event when it sees such a request. Libraries like `ws` listen for it, finish the handshake and hand you a WebSocket object. This is why one HTTP server can serve normal pages and WebSockets on the same port (see [[http-module]]).

Key vocabulary:

- **Frame**: the unit of data on the wire. Frames are text, binary, or control frames (ping, pong, close).
- **Message**: one or more frames reassembled; this is what your code sees.
- **`ws://` and `wss://`**: plain and TLS-encrypted WebSockets. Use `wss://` in production; terminate TLS at a reverse proxy or load balancer.
- **Subprotocol**: an optional agreed message format, sent in `Sec-WebSocket-Protocol`.

### The ws library

`ws` is the most widely used WebSocket server for Node (it is also what Socket.IO uses underneath on the server). It gives you a `WebSocketServer`, and each connection is a `WebSocket` with `send()`, `close()`, `terminate()`, `ping()` and events `message`, `close`, `error`, `pong`. Browsers and Node 22+ also include a global `WebSocket` client, so a Node script can connect without installing anything.

Important details:

- Incoming `message` data is a `Buffer` by default (with an `isBinary` flag). Call `data.toString()` for text.
- `ws` has no concept of rooms, usernames or message names. You define a message format, usually JSON like `{ "type": "chat", "text": "hi" }`.
- Set `maxPayload` to cap message size (default is 100 MiB, far too large for most apps).
- **`readyState`** tells you if the socket is `CONNECTING`, `OPEN`, `CLOSING` or `CLOSED`. Only send when `OPEN`.

### Broadcasting

**Broadcasting** means sending one message to many connected clients. With `ws` the server tracks clients in `wss.clients` (a `Set`), so you loop and send. You usually skip the sender and skip sockets that are not open. For targeted groups (a chat room), you maintain your own `Map<room, Set<socket>>`, or let Socket.IO do it.

### Heartbeats

A connection can die silently: a phone loses signal, a laptop sleeps, a NAT router drops idle connections. TCP may not notice for minutes, so the server keeps a "ghost" connection that never closes. A **heartbeat** fixes this: every ~30 seconds the server sends a **ping**; a live client automatically answers with a **pong** (browsers do this for you). If no pong arrived since the last ping, the server calls `terminate()` to destroy the socket. Heartbeats also keep idle connections open through proxies, which often close silent connections after 60 seconds.

### Socket.IO

**Socket.IO** is a library with its own protocol on top of WebSocket (it is *not* a plain WebSocket: a `ws` client cannot talk to a Socket.IO server, and vice versa). It adds:

| Feature | What it means |
| --- | --- |
| **Named events** | `socket.emit('chat', data)` and `socket.on('chat', fn)` instead of parsing JSON by hand |
| **Acknowledgements** | A callback or `await emitWithAck()` confirms the receiver handled the event |
| **Rooms** | Named groups: `socket.join('room1')`, then `io.to('room1').emit(...)` |
| **Namespaces** | Separate channels on one connection, such as `/admin` |
| **Auto-reconnect** | The client reconnects with backoff after drops |
| **Fallback** | Can start with HTTP long-polling when WebSockets are blocked, then upgrade |
| **Connection state recovery** | Optionally replays missed events after a short disconnect (opt-in in v4.6+) |

Choose `ws` when you control both ends, want the smallest overhead or must speak the standard protocol (for example to a third-party service). Choose Socket.IO when you want rooms, reconnection and a friendlier API quickly and own both client and server.

### Scaling beyond one server

A WebSocket is a **stateful** connection pinned to one Node process. If you run two instances behind a load balancer, a user on instance A cannot receive a message sent by a user on instance B, because broadcasting only reaches clients connected to the same process. The usual fix is a **pub/sub** (publish and subscribe) channel, most often **Redis**: every instance subscribes to a channel; when one instance wants to broadcast, it publishes to Redis, and every instance (including itself) delivers to its local sockets.

```mermaid
flowchart LR
  C1["Client 1"] --> N1["Node instance A"]
  C2["Client 2"] --> N2["Node instance B"]
  C3["Client 3"] --> N2
  N1 -->|publish| R[("Redis pub/sub")]
  R -->|deliver| N1
  R -->|deliver| N2
```

Socket.IO ships this as `@socket.io/redis-adapter`; with `ws` you write the few lines yourself. Also handle **sticky sessions**: with Socket.IO long-polling, the HTTP requests of one session must reach the same instance, so the load balancer needs session affinity (or you disable polling with `transports: ['websocket']`). Plain WebSocket connections are one TCP connection, so they are naturally pinned. Reconnection after a deploy also causes a **thundering herd** (all clients return at once), so clients should use randomised backoff, which Socket.IO does by default.

### Server-Sent Events: the simpler alternative

**Server-Sent Events** (SSE) are a one-way stream from server to browser over ordinary HTTP. The response has `Content-Type: text/event-stream` and stays open; the server writes lines like `data: {...}` followed by a blank line. The browser's `EventSource` API parses them and **reconnects automatically**, resending the last event ID in a `Last-Event-ID` header so you can resume.

| | WebSocket | SSE |
| --- | --- | --- |
| Direction | Two-way | Server to client only |
| Transport | Upgraded TCP connection | Plain HTTP response |
| Data | Text and binary | Text (UTF-8) |
| Reconnect | You or Socket.IO implement it | Built into `EventSource` |
| Works through proxies and auth | Needs upgrade support, custom auth | Normal HTTP, cookies and headers work (custom headers need a fetch-based client) |
| Best for | Chat, games, collaboration | Notifications, live feeds, progress bars, AI token streaming |

Rule of thumb: if the client only listens and sends occasional normal HTTP requests, use SSE. If both sides send frequent messages with low latency, use WebSockets. Over HTTP/1.1 browsers allow only about 6 connections per host, which limits many SSE streams; HTTP/2 removes that limit.

## Example

Install once: `npm i ws socket.io socket.io-client`. Examples use ES modules (`.mjs` files) and Node 22 or newer.

### Example 1: a chat room with ws, broadcast and heartbeat

```js
// ws-chat.mjs
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

const server = createServer((req, res) => res.end('plain HTTP still works\n'));
// Attach to the HTTP server; only upgrade requests for /chat are accepted
const wss = new WebSocketServer({ server, path: '/chat', maxPayload: 64 * 1024 });

function broadcast(data, isBinary, sender) {
  for (const client of wss.clients) {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      client.send(data, { binary: isBinary }); // keep text as text
    }
  }
}

wss.on('connection', (ws) => {
  ws.isAlive = true;                      // custom flag used by the heartbeat
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (data, isBinary) => broadcast(data, isBinary, ws));
  ws.on('error', console.error);          // without this an error would crash the process
  ws.send(JSON.stringify({ type: 'hello', clients: wss.clients.size }));
});

// Heartbeat: every 30 s, kill sockets that did not answer the previous ping
const timer = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
wss.on('close', () => clearInterval(timer));

server.listen(3000, async () => {
  console.log('listening on 3000');
  // Demo clients using the same library (Node 22+ also has a global WebSocket)
  const a = new WebSocket('ws://localhost:3000/chat');
  const b = new WebSocket('ws://localhost:3000/chat');
  b.on('message', (m) => {
    console.log('b got:', m.toString());
    if (!m.toString().includes('hello')) { a.close(); b.close(); wss.close(); server.close(); }
  });
  await Promise.all([a, b].map((s) => new Promise((r) => s.on('open', r))));
  a.send('hi from a');
});
```

```bash
node ws-chat.mjs
```

Expected output:

```text
listening on 3000
b got: {"type":"hello","clients":2}
b got: hi from a
```

### Example 2: Socket.IO rooms and acknowledgements

```js
// sio-rooms.mjs
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';

const httpServer = createServer();
const io = new Server(httpServer); // CORS is off by default; add { cors: { origin } } for browser clients on other origins

io.on('connection', (socket) => {
  socket.on('join', (room, ack) => {
    socket.join(room);              // a socket can be in many rooms
    ack({ ok: true, room });        // acknowledgement back to the sender
  });
  socket.on('say', (room, text) => {
    io.to(room).emit('message', { text }); // only sockets in that room receive it
  });
});

httpServer.listen(3001, async () => {
  const [a, b, c] = [1, 2, 3].map(() => connect('http://localhost:3001'));
  await Promise.all([a, b, c].map((s) => new Promise((r) => s.on('connect', r))));
  console.log('joined a:', await a.emitWithAck('join', 'room1')); // promise form of an ack
  await b.emitWithAck('join', 'room1');
  await c.emitWithAck('join', 'room2');
  b.on('message', (m) => console.log('b (room1) got:', m.text));
  c.on('message', (m) => console.log('c (room2) got:', m.text)); // never fires
  a.emit('say', 'room1', 'hello room1');
  setTimeout(() => { [a, b, c].forEach((s) => s.close()); io.close(); }, 300);
});
```

```bash
node sio-rooms.mjs
```

Expected output (client `c` is in another room and receives nothing):

```text
joined a: { ok: true, room: 'room1' }
b (room1) got: hello room1
```

To run several server instances, install `@socket.io/redis-adapter` and `redis`, then add this before `io.on('connection', ...)`. No other code changes:

```js
import { createClient } from 'redis';
import { createAdapter } from '@socket.io/redis-adapter';

const pubClient = createClient({ url: 'redis://localhost:6379' });
const subClient = pubClient.duplicate(); // a subscribed connection cannot run normal commands
await Promise.all([pubClient.connect(), subClient.connect()]);
io.adapter(createAdapter(pubClient, subClient)); // io.to(room).emit now reaches all instances
```

### Example 3: Server-Sent Events with plain node:http

```js
// sse.mjs
import { createServer } from 'node:http';

const clients = new Set(); // open response objects
let n = 0;

createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream', // marks this as an SSE stream
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write('retry: 3000\n\n');          // tell the browser to reconnect after 3 s
    clients.add(res);
    req.on('close', () => clients.delete(res)); // client left: stop writing to it
    return;
  }
  res.writeHead(404).end();
}).listen(3002, () => console.log('SSE on 3002'));

setInterval(() => {
  n++;
  // Each event: optional id, optional event name, data line, then a blank line
  for (const res of clients) res.write(`id: ${n}\nevent: tick\ndata: ${JSON.stringify({ n })}\n\n`);
}, 1000);
```

```bash
node sse.mjs &
curl -N http://localhost:3002/events   # -N disables curl's buffering
```

Expected output (one event per second, until you press Ctrl+C):

```text
retry: 3000

id: 1
event: tick
data: {"n":1}

id: 2
event: tick
data: {"n":2}
```

In a browser, the client side is three lines: `const es = new EventSource('/events'); es.addEventListener('tick', (e) => console.log(JSON.parse(e.data))); es.onerror = () => {}` (it reconnects by itself).

## Pitfalls

- **Forgetting the `error` handler.** An `error` event with no listener on a `ws` socket throws and can crash the process. Always attach `ws.on('error', ...)`.
- **No heartbeat.** Dead connections pile up and leak memory, and broadcasts waste time on ghosts. Ping every 30 seconds and terminate sockets that skip a pong.
- **Trusting incoming messages.** Messages are untrusted input, exactly like HTTP bodies. Parse JSON in `try/catch`, validate against a schema, and set a small `maxPayload` (see [[security-node]]).
- **Skipping authentication on the upgrade.** Browsers cannot set custom headers on a WebSocket, so people put tokens in the URL (which can end up in logs). Prefer a short-lived one-time ticket obtained from an authenticated HTTP call, or a session cookie, and verify it in the `upgrade` event before accepting (see [[auth-node]]). Also check the `Origin` header, since WebSockets are not blocked by CORS and are open to **cross-site WebSocket hijacking**.
- **Assuming one process.** In-memory room maps and `wss.clients` only know about local sockets. Once you run two instances, add Redis pub/sub and think about sticky sessions.
- **Mixing up Socket.IO and WebSocket.** A plain `WebSocket` client cannot connect to a Socket.IO server. Use matching libraries on both sides.
- **Ignoring backpressure.** `ws.send()` queues data in memory if the client is slow. For large or frequent sends, check `ws.bufferedAmount` and drop or pause when it grows.

> **Note:** Closing a WebSocket does not mean the user left for good; reconnects are normal (mobile networks, deploys, laptop sleep). Design messages so the client can recover state after reconnecting, for example by asking for events after the last ID it saw, just as SSE does with `Last-Event-ID`.

## Revision questions

<details>
<summary>How does a WebSocket connection start, and what status code signals success?</summary>

The client sends a normal HTTP GET with `Upgrade: websocket` and `Sec-WebSocket-Key` headers. If the server accepts, it replies `101 Switching Protocols` with `Sec-WebSocket-Accept`, and the same TCP connection then carries WebSocket frames. In Node the `http` server fires an `'upgrade'` event, which `ws` handles.

</details>

<details>
<summary>Why do you need a heartbeat, and how is it implemented with ws?</summary>

Connections can die silently without TCP noticing, leaving ghost sockets, and idle connections may be dropped by proxies. The server pings every client periodically, marks each `isAlive = false` before pinging, sets it back to true on `pong`, and calls `terminate()` on any socket still false at the next round.

</details>

<details>
<summary>What does Socket.IO add on top of ws, and what is the catch?</summary>

It adds named events, acknowledgements, rooms, namespaces, automatic reconnection and HTTP long-polling fallback. The catch is that it uses its own protocol, so a plain WebSocket client cannot talk to a Socket.IO server; both ends must use Socket.IO, and it carries a bit more overhead.

</details>

<details>
<summary>Why does broadcasting break when you run two Node instances, and how do you fix it?</summary>

Each process knows only its own connected sockets, so a broadcast from instance A never reaches clients on instance B. Add a shared pub/sub layer such as Redis: every instance subscribes and publishes broadcasts there, then delivers them to its local sockets. Socket.IO provides `@socket.io/redis-adapter` for this.

</details>

<details>
<summary>When would you choose Server-Sent Events over WebSockets?</summary>

When data only flows from server to client, such as notifications, live feeds or streaming text. SSE runs over normal HTTP, works with cookies and standard proxies, and the browser's `EventSource` reconnects automatically and resumes using `Last-Event-ID`. WebSockets are better for frequent two-way or binary messaging.

</details>

<details>
<summary>How should you authenticate a WebSocket connection from a browser?</summary>

Browsers cannot set an `Authorization` header on `new WebSocket()`. Use a session cookie, or request a short-lived single-use ticket over an authenticated HTTP endpoint and pass it in the URL or first message, then verify it during the upgrade or on the first message and reject otherwise. Also validate the `Origin` header.

</details>

## Related

- [[http-module]] for the server and the `upgrade` event that WebSockets build on
- [[express-fastify]] for sharing one HTTP server between a framework and `ws`
- [[auth-node]] for sessions and tokens to protect connections
- [[security-node]] for validating messages and limiting abuse
- [[streams]] for the backpressure ideas behind `bufferedAmount`
- [[deploying-node]] for load balancers, proxies and zero-downtime restarts
- [[backend/websockets-realtime]] for the broader real-time design choices
- [[backend/message-queues]] for pub/sub beyond Redis
