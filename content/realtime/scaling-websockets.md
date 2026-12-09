---
title: "Scaling WebSocket servers"
summary: "Running millions of long-lived connections: file descriptor and memory limits, sticky sessions, pub/sub backplanes (Redis, NATS), fan-out, graceful deploys, heartbeats, backpressure and Socket.IO's scaling model."
parent: websockets-protocol
order: 10
level: advanced
tags: [realtime, websockets, scaling, architecture]
updated: 2026-12-09
sources:
  - https://socket.io/docs/v4/redis-adapter/
  - https://socket.io/docs/v4/using-multiple-nodes/
  - https://redis.io/docs/latest/develop/interact/pubsub/
  - https://docs.nats.io/nats-concepts/core-nats/pubsub
  - https://github.com/websockets/ws
  - https://www.rfc-editor.org/rfc/rfc6455
  - https://nginx.org/en/docs/http/websocket.html
---

## TL;DR

A WebSocket server is **stateful**: each client is pinned to one process for as long as the connection lives. Scaling means (1) raising per-node connection capacity (file descriptors, memory per socket), (2) spreading connections over many nodes with a load balancer, (3) moving messages between nodes with a pub/sub **backplane** so a message published on node A reaches clients on node B, and (4) handling deploys, reconnect storms, slow consumers and heartbeats without dropping users. The connection is a delivery channel; durable state lives elsewhere.

## Explained simply

### The problem, before any jargon

A normal website is forgetful. You ask for a page, the server answers, and the server forgets you. Because it forgets, any of your 20 servers can answer any request, and adding a 21st server is easy.

A WebSocket is the opposite. It is a phone call that stays open for minutes or hours. While it is open, one specific server process holds your end of the call, remembers who you are, and uses a little memory for you. That causes four new problems:

1. **One server has a ceiling.** Each open call costs a file descriptor (the operating system's handle for an open connection) and some memory. So one machine can only hold so many calls.
2. **Messages must find the right server.** If Alice is on server 1 and Bob is on server 2, a message from Alice to Bob has to cross between servers somehow.
3. **Restarting a server hangs up on everyone on it at once.** All those people then try to reconnect at the same moment.
4. **A slow listener can hurt the server.** If a phone on a bad network reads slowly, the messages waiting for it pile up in the server's memory.

Scaling WebSockets means solving these four problems one by one.

### The picture to keep in your head

Picture a hotel with several **switchboards** (the **nodes**, meaning WebSocket server processes). Each guest's phone line plugs into exactly one switchboard and stays plugged in. A **front door attendant** (the **load balancer**) decides which switchboard a new guest plugs into.

- Alice is plugged into switchboard 1, Bob into switchboard 2. They are both in "chat-7".
- Alice says something. Switchboard 1 only knows its own guests, so it also shouts the message onto a **shared announcement wire** that runs to every switchboard. This wire is the **backplane**, usually Redis Pub/Sub or NATS.
- Every switchboard that has a guest in chat-7 hears the shout and delivers it to its own guests.
- The announcement wire has no memory: if a switchboard was not listening at that instant, it never hears the message. So the real record of messages goes in the **front-desk archive** (the database) first, and the shout only says "new letter available".

Where the picture breaks: real switchboards would not drop a guest's call when repainted. Real WebSocket nodes do, so deploys need care (see below).

### Step by step: one message across two nodes

Setup: node 1 holds Alice, node 2 holds Bob. Both joined room `chat-7`, so each node has subscribed to the Redis channel `room:chat-7`.

1. Alice sends `{"type":"say","text":"hi"}` over her socket to node 1.
2. Node 1 writes the message to the database. The database returns a **sequence number**, a counter that only goes up, say `4021`.
3. Node 1 publishes `{"seq":4021,"text":"hi"}` to `room:chat-7` on Redis.
4. Redis hands that message to every subscriber: node 1 and node 2.
5. Node 1 loops over its local sockets in chat-7 (Alice) and sends. Node 2 does the same (Bob).

Now Bob's phone loses signal for ten seconds and misses message 4022. Redis Pub/Sub will not resend it. On reconnect Bob's client says "give me everything after 4021". The server reads rows with `seq > 4021` from the database, then goes back to live delivery. The sequence number is what makes this repair possible.

### Raising what one node can hold

Each open connection costs:

- **A file descriptor.** Linux often defaults to 1024 per process, which is far too low. You raise it (`ulimit -n`, or `LimitNOFILE` in systemd).
- **Memory.** An idle connection may take tens of kilobytes (roughly 10 to 50 KB in Node.js with the `ws` library, illustrative). With compression or per-user state it grows.
- **CPU for TLS** (the encryption). Opening many connections at once is expensive, because each needs a handshake.

A quick check: 50,000 connections at 30 KB each is 50,000 x 30 KB = 1.5 GB of RAM just for sockets. So a node's real limit is usually messages per second and memory, not idle connection count. Test with realistic traffic, and keep spare capacity: if one node dies, the others must absorb its users.

### Choosing which node gets a new connection

Once a WebSocket is open, the connection itself is the stickiness: you stay on that node. So the load balancer only decides at connect time. The best simple rule is **least connections** (send the newcomer to the node with the fewest open connections), because connection count is the real load. Round robin ignores how full each node is.

**Sticky sessions** (always routing the same client to the same node) are needed only when a protocol makes several separate HTTP requests that share memory on one node. The classic case is Socket.IO when it starts with HTTP long-polling before upgrading. If you force the websocket-only transport, you do not need them.

### Deploys without a reconnect stampede

Say a node holds 50,000 users and you restart it. If it drops them all at once, 50,000 clients reconnect in the same second, and the other nodes get hit by handshakes, logins and TLS work together. This is a **thundering herd**.

The gentle way:

1. Tell the load balancer the node is unready, so no new users arrive.
2. Close sockets gradually (for example over a minute) with close code `1012` (service restart).
3. Clients reconnect after a random delay that grows each failure (**jittered exponential backoff**). "Jitter" just means randomness, so clients do not retry in sync.
4. Each client sends its last sequence number and resumes.

Illustrative arithmetic: 50,000 reconnects spread over 30 seconds is about 1,700 handshakes per second, which the other nodes can handle. All 50,000 in one second cannot be handled.

### Slow listeners, heartbeats and big rooms

- **Backpressure** is what you do when a client reads slower than you send. Check how many bytes are queued for that socket (`bufferedAmount`). Above a limit, drop low-value updates or close it. It will reconnect and resync.
- **Heartbeats** are small "are you there?" pings (every 20 to 30 seconds). They detect dead connections and stop load balancers from closing idle ones.
- **Fan-out** means delivering one event to many people. Serialize the message once and send the same bytes to everyone. For huge rooms, let a few edge nodes subscribe and relay locally, so the backplane carries one copy per node, not one per user.

### How you will use this

- Adding a second WebSocket server and seeing chat messages only reach half the users: you need a backplane.
- Using Socket.IO: pick an adapter (Redis is the common one) and either turn on sticky sessions or set the transport to websocket only.
- Seeing "Session ID unknown" errors behind a load balancer: sticky sessions are missing.
- Messages vanishing after a brief disconnect: you relied on Pub/Sub for delivery. Persist with sequence numbers, or use [[redis/redis-streams]].
- Planning a deploy: drain slowly, add jitter, cap new connections per second.

## Core idea

### The shape of the problem

Request/response servers are stateless: any node can serve any request. With WebSockets:

- A connection ties a client to a specific process and holds memory, a file descriptor and often user state.
- To send a message to user U you must know **which node holds U's socket**.
- Deploying a node disconnects everyone on it at once.
- Load is measured in connections and messages per second, not requests per second.

```mermaid
flowchart LR
  C1["Clients"] --> LB["Load balancer"]
  LB --> N1["WS node 1"]
  LB --> N2["WS node 2"]
  LB --> N3["WS node 3"]
  N1 <--> BP["Backplane: Redis or NATS"]
  N2 <--> BP
  N3 <--> BP
  API["API servers"] --> BP
  API --> DB[("Database")]
```

### Step 1: per-node capacity

How many sockets can one node hold? Often 50,000 to several hundred thousand with tuning on event-driven runtimes (Go, Node.js, Erlang/Elixir, Rust). Famous tests have exceeded a million, but real-world limits come from message rate and per-connection state, not idle sockets.

Limits to raise or measure:

| Limit | Where | Notes |
| --- | --- | --- |
| File descriptors | `ulimit -n`, systemd `LimitNOFILE`, `fs.file-max` | One per connection; default 1024 is far too low |
| Ephemeral ports | `net.ipv4.ip_local_port_range` | Matters on the load balancer to backend side (about 64k connections per source IP to one destination IP and port), and for load generators |
| Memory per connection | Runtime and library | Illustrative: 10-50 KB per idle connection in Node.js with `ws`; more with TLS, compression (`permessage-deflate` keeps zlib state) and user state |
| TCP buffers | `net.ipv4.tcp_rmem/tcp_wmem` | Large buffers times many connections adds up |
| CPU for TLS | Terminate TLS at the LB or on the node | Handshake storms after restarts are CPU heavy |
| Connection tracking | NAT/conntrack tables | Raise `nf_conntrack_max` if in the path |

Capacity-plan with a load test using realistic message rates, not just idle connections. Keep headroom: if nodes fail, the survivors must absorb their clients.

### Step 2: load balancing and sticky sessions

WebSockets need the load balancer to support the HTTP `Upgrade` and to use long idle timeouts (nginx: `proxy_http_version 1.1`, `proxy_set_header Upgrade $http_upgrade`, `proxy_set_header Connection "upgrade"`, and a large `proxy_read_timeout`; AWS ALB supports WebSockets natively with an idle timeout setting). See [[system-design/load-balancing]] and [[backend/web-servers-reverse-proxies]].

For **pure WebSocket** connections, **sticky sessions** are not needed once connected: the TCP connection itself is the stickiness. Use "least connections" balancing so new clients go to the emptiest node.

Sticky sessions **are** required when the protocol does several HTTP requests that must reach the same node. The classic case is **Socket.IO with HTTP long-polling fallback**: the handshake and subsequent polling requests share a session ID kept in node memory, so the load balancer must route by cookie or IP hash. If you force the `websocket` transport only, stickiness is not needed (but you lose the fallback).

### Step 3: the pub/sub backplane

Suppose Alice is connected to node 1 and Bob to node 2, both in room "chat-7". Alice sends a message; node 1 only knows its own sockets. The fix is a **backplane**: nodes publish to a shared channel and every node subscribes to channels it has local subscribers for.

```mermaid
sequenceDiagram
  participant A as Alice on node 1
  participant N1 as Node 1
  participant R as Redis or NATS
  participant N2 as Node 2
  participant B as Bob on node 2
  A->>N1: send message to room chat-7
  N1->>R: PUBLISH room:chat-7
  R-->>N1: message
  R-->>N2: message
  N1-->>A: deliver to local members
  N2-->>B: deliver to local members
```

Options:

| Backplane | Delivery | Persistence | Notes |
| --- | --- | --- | --- |
| Redis Pub/Sub | At-most-once, fire and forget | None | Simple, fast; messages lost if a node is disconnected. Sharded Pub/Sub (`SSUBSCRIBE`, Redis 7.0+) scales across a Cluster. See [[redis/redis-pubsub]] |
| Redis Streams | At-least-once with consumer groups or `XREAD` | Yes | Replay by ID for resume; see [[redis/redis-streams]] |
| NATS core | At-most-once, very low latency, wildcards | None | Great fan-out; JetStream adds persistence ([[messaging/nats-jetstream]]) |
| Kafka | Durable log | Yes | Higher latency; good when events are also a system of record ([[messaging/kafka]]) |
| Postgres `LISTEN/NOTIFY` | At-most-once | None | Fine at small scale; payload size limit of 8000 bytes |

**Design rule**: the backplane routes; it does not store. For reliable chat or notifications, write the message to the database (or a log) first, give it a monotonically increasing sequence number, then publish. A client that reconnects says "give me everything after seq 4021" from the store.

#### Presence and routing tables

To send to a specific user, keep a **connection registry**, for example a Redis hash `user:{id} -> node:socket` with a TTL refreshed by heartbeats, or publish to a per-user channel (`user:42`) that the owning node subscribes to when the user connects. The per-channel approach avoids lookups but creates many subscriptions; at very large scale, shard channels by hashing the user ID to one of K topics per node.

### Step 4: fan-out

**Fan-out** is delivering one event to many subscribers. Costs scale with recipients:

- Serializing the message once and writing the same bytes to every socket is much cheaper than serializing per recipient. Libraries differ: `ws` lets you reuse a `Buffer`; Socket.IO's room broadcast serializes once per packet.
- For rooms with 100,000+ members (live events), consider **tiered fan-out**: a few edge nodes subscribe to the topic and relay to their local sockets, so the backplane carries one message per node, not per user.
- **Batching and coalescing**: combine updates within a tick (for example 50 ms) and drop superseded values (latest price wins).
- **Sharded topics**: large rooms split into shards so no single node or channel is a hot spot.
- Per-message filtering (permissions) should happen server-side before sending.

### Step 5: heartbeats, backpressure and slow consumers

- **Heartbeats**: ping every 20-30 s; terminate after one or two missed pongs. Also protects against NAT/LB idle timeouts. Randomize intervals slightly to avoid synchronized spikes.
- **Backpressure**: if a client reads slower than you send, data accumulates in the server's send buffer. Check `ws.bufferedAmount` before sending; if it exceeds a threshold, drop low-priority updates, coalesce, or disconnect the client (it will resync on reconnect). A single slow client must never be able to exhaust node memory.
- **Rate limiting** inbound messages per connection and per user (see [[backend/rate-limiting]]).
- **Message size limits** (`maxPayload`) and a cap on subscriptions per connection.

### Step 6: deploys, draining and reconnect storms

A rolling deploy kills the connections on each node. Without care, 100,000 clients reconnect at once to the remaining nodes, overloading them (and TLS and auth) - a **thundering herd**.

Graceful procedure:

1. Mark the node unready so the load balancer stops sending new connections.
2. **Drain**: send a close frame with code `1001` or `1012` (service restart) to clients **gradually** (for example spread over 1-5 minutes), not all at once.
3. Clients reconnect with **jittered exponential backoff** (first retry random 0-N seconds).
4. On reconnect, clients send their last sequence number and resume (see [[server-sent-events]] for the same pattern).
5. Terminate the process after the drain deadline.

Also useful: blue/green with connection migration, a **connection limit per node** (reject with 1013 "try again later" at a cap), and admission control through a token bucket on new connections per second.

### Socket.IO and similar libraries

**Socket.IO** is a library on top of WebSocket (not a WebSocket-compatible protocol: a plain `WebSocket` client cannot talk to a Socket.IO server without the Socket.IO framing). It adds rooms, namespaces, acknowledgements, automatic reconnection, packet buffering, and a transport fallback (HTTP long-polling to WebSocket upgrade). For multiple nodes (Socket.IO v4):

- Use an **adapter**: `@socket.io/redis-adapter` (Redis Pub/Sub), `@socket.io/redis-streams-adapter`, `@socket.io/postgres-adapter`, `@socket.io/mongo-adapter`, `@socket.io/cluster-adapter` (Node cluster). The adapter relays broadcasts to other nodes.
- Use **sticky sessions** if long-polling is enabled (or set `transports: ["websocket"]` on client and server).
- Newer **connection state recovery** can restore rooms and missed packets after a short disconnect, depending on adapter support.

Alternatives for different needs: raw `ws` (Node) or `uWebSockets.js` (high performance), Go with `gorilla/websocket` or `coder/websocket`, Elixir Phoenix Channels (built-in clustered pub/sub), and managed services ([[realtime-managed-services]]). Check each library's current maintenance status before adopting.

### Load balancing algorithms for WebSockets

Connections are long-lived, so the algorithm only decides placement at connect time; after that the load cannot move without a reconnect.

- **Round robin**: hands connections to nodes in turn. Simple, but ignores that some nodes already hold more connections. Example: nginx default.
- **Weighted round robin**: like round robin but bigger nodes get proportionally more. Use for mixed instance sizes.
- **Least connections**: picks the node with the fewest open connections. Best default for WebSockets, because connection count is the real load.
- **IP hash**: hashes the client IP to a node. Gives rough stickiness without cookies, but NATs and mobile networks skew it.
- **Consistent hash (on room, user or session key)**: maps a key to a node on a hash ring, so everyone in one room lands together and only a few keys move when nodes join or leave. Use for per-room state in memory (games, collaborative editing).
- **Random with two choices**: sample two nodes, pick the less loaded. Near-optimal spread with little coordination.

| Algorithm | Spreads by | Sticky | Best for |
| --- | --- | --- | --- |
| Round robin | Turn order | No | Short, uniform connections |
| Weighted round robin | Turn order and capacity | No | Mixed node sizes |
| Least connections | Open connection count | No | General WebSocket fleets |
| IP hash | Client address | Roughly | Socket.IO polling fallback without cookies |
| Consistent hash | Application key | Yes, by key | Room-affine in-memory state |
| Power of two choices | Sampled load | No | Large fleets, low overhead |

After a deploy or a node loss, new connections pile onto the emptiest nodes, so least connections plus reconnect jitter avoids reconnect storms.

## Example

### Cross-node chat with Redis Pub/Sub and a database log (TypeScript, `ws` + `ioredis`)

```ts
import { WebSocketServer, WebSocket } from "ws";
import Redis from "ioredis";

const pub = new Redis(process.env.REDIS_URL!);
const sub = new Redis(process.env.REDIS_URL!);        // subscriber connections are dedicated
const wss = new WebSocketServer({ port: 8080, maxPayload: 64 * 1024 });

const rooms = new Map<string, Set<WebSocket>>();      // room -> local sockets

function join(room: string, ws: WebSocket) {
  let set = rooms.get(room);
  if (!set) { set = new Set(); rooms.set(room, set); sub.subscribe(`room:${room}`); }
  set.add(ws);
  ws.on("close", () => {
    set!.delete(ws);
    if (set!.size === 0) { rooms.delete(room); sub.unsubscribe(`room:${room}`); } // free subscription
  });
}

sub.on("message", (channel, payload) => {
  const room = channel.slice("room:".length);
  for (const ws of rooms.get(room) ?? []) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (ws.bufferedAmount > 1_000_000) { ws.close(1013, "slow consumer"); continue; } // backpressure
    ws.send(payload);                                 // same string for all: serialized once
  }
});

wss.on("connection", (ws) => {
  ws.on("message", async (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.type === "join") return join(m.room, ws);
    if (m.type === "say") {
      const seq = await saveMessage(m.room, m.text);   // 1) durable write returns seq
      await pub.publish(`room:${m.room}`, JSON.stringify({ seq, text: m.text })); // 2) fan out
    }
  });
});

declare function saveMessage(room: string, text: string): Promise<number>;
```

On reconnect the client sends `{ "type": "join", "room": "7", "afterSeq": 4021 }` and the server first replays rows with `seq > 4021` from the database, then starts live delivery (subscribe first, then query, and deduplicate by `seq`, to avoid a gap).

### Graceful drain on SIGTERM

```ts
process.on("SIGTERM", async () => {
  server.close();                                     // stop accepting new connections
  const clients = [...wss.clients];
  const spreadMs = 60_000;                            // drain over one minute
  clients.forEach((ws, i) =>
    setTimeout(() => ws.close(1012, "service restart"), (i / clients.length) * spreadMs));
  setTimeout(() => process.exit(0), spreadMs + 5_000);
});
```

### Back-of-envelope sizing (illustrative)

Target: 1,000,000 concurrent users, 1 message per user per minute inbound, each message fanned out to 20 users.

- Inbound: 1,000,000 / 60 = about 16,700 msgs/s.
- Outbound: 16,700 x 20 = about 333,000 deliveries/s.
- If one node handles 50,000 connections: 20 nodes; add 30% headroom, so about 26.
- Memory at 30 KB per connection: 50,000 x 30 KB = 1.5 GB per node for sockets.
- Reconnect storm if one node dies: 50,000 reconnects; spread over 30 s that is about 1,700 handshakes per second across the surviving nodes, which is manageable. If the entire fleet restarts at once, it is 1,000,000 reconnects, so draining and jitter are mandatory.

## Pitfalls

- **Relying on in-process room state only.** Works on one node, silently breaks when you add a second. Introduce the backplane before scaling out.
- **Treating Redis Pub/Sub as reliable.** It is fire-and-forget: a subscriber that is briefly disconnected misses messages. Persist and resume with sequence numbers, or use Streams/JetStream.
- **Forgetting sticky sessions with Socket.IO polling.** Symptoms: "Session ID unknown" errors or flapping connections behind a multi-node LB.
- **Restart storms.** Deploying all nodes at once or closing all sockets simultaneously causes cascading failure. Drain gradually, add jitter, cap new connections per second.
- **Unbounded per-connection buffers and subscriptions.** One slow or malicious client can consume gigabytes. Enforce limits and disconnect offenders.
- **Idle timeouts mismatched across layers.** Browser, CDN, load balancer, nginx and app each have timers; heartbeats must be shorter than the smallest.
- **Hot rooms.** A single huge room pins one Redis channel or node CPU. Shard the topic, use tiered fan-out, or move to a log-based design.
- **No capacity test with realistic traffic.** Idle-connection benchmarks hide CPU, GC and TLS costs.

> **Note:** Redis Cluster before 7.0 broadcasts regular Pub/Sub messages to all nodes, which limits scaling; sharded Pub/Sub (Redis 7.0+) keeps messages within a slot's shard. Check how your client and Socket.IO adapter version use it.

## Revision questions

<details>
<summary>Why can't you simply put WebSocket servers behind a round-robin load balancer and add nodes?</summary>

Connections are stateful and a message published on one node must reach sockets held by other nodes. You need a pub/sub backplane (Redis, NATS, Kafka) or a routing registry so every node can deliver to its local clients, plus a load balancer that supports `Upgrade`, long timeouts and ideally least-connections balancing.

</details>

<details>
<summary>When do you need sticky sessions with WebSockets?</summary>

Not for pure WebSocket traffic once the connection is established, because the TCP connection is already pinned. They are needed when a protocol makes multiple HTTP requests that depend on in-memory session state, the typical case being Socket.IO with long-polling fallback before upgrade. Forcing the websocket-only transport removes the requirement.

</details>

<details>
<summary>How do you design delivery so a client does not miss messages across a reconnect?</summary>

Persist each message first and assign a monotonically increasing sequence number per room or user, then publish through the backplane. The client remembers the last seq and sends it on reconnect; the server replays from storage and then switches to live. Subscribe before replaying and dedupe by seq to close the gap.

</details>

<details>
<summary>How would you deploy a new version of a WebSocket service serving 500,000 connections without an outage?</summary>

Roll node by node: mark unready so the LB stops new connections, send close 1001/1012 to clients gradually over minutes, have clients reconnect with jittered exponential backoff and resume from the last seq, enforce per-node connection caps and admission rate limits, and keep spare capacity so survivors can absorb the migrated clients.

</details>

<details>
<summary>What is backpressure in a WebSocket server and how do you handle a slow consumer?</summary>

When the server writes faster than a client reads, data piles up in memory. Monitor the socket's buffered bytes; above a threshold, drop or coalesce low-priority updates, pause producers, or close the connection so it resyncs later. Never let unbounded queues grow per client.

</details>

<details>
<summary>Compare Redis Pub/Sub, Redis Streams and Kafka as a WebSocket backplane.</summary>

Pub/Sub: lowest latency, at-most-once, no history, simplest. Streams: persistent log with IDs, consumer groups and replay, still Redis-fast. Kafka: durable, partitioned, very high throughput and retention, but higher latency and operational weight; good if the same events feed other systems. Often use Pub/Sub or NATS for live fan-out and a database or log for durability.

</details>

## Related

- [[websockets-protocol]] for frames, heartbeats and close codes
- [[server-sent-events]] for a simpler one-way channel with the same scaling concerns
- [[realtime-overview]] for choosing a technique
- [[realtime-managed-services]] for buying instead of building
- [[redis/redis-pubsub]] for Pub/Sub semantics
- [[messaging/nats-jetstream]] for NATS as a backplane
- [[system-design/design-chat-system]] for a full chat design using these ideas
- [[system-design/load-balancing]] for balancing algorithms and health checks
