---
title: "Presence, typing indicators and fan-out"
summary: "How real-time apps know who is online and deliver one event to many clients: heartbeat and TTL presence in Redis, typing indicators, rooms and channels, fan-out on write vs read vs hybrid, and delivery and read receipts."
parent: null
order: 60
level: intermediate
tags: [realtime, presence, fanout, redis]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - https://redis.io/docs/latest/develop/pubsub/
  - https://redis.io/docs/latest/develop/data-types/streams/
  - https://socket.io/docs/v4/rooms/
  - https://socket.io/docs/v4/redis-adapter/
---

## TL;DR

**Presence** answers "who is online or active right now?"; **fan-out** means delivering one event to many recipients. Presence is soft state that must expire on its own, because clients vanish without saying goodbye, so it is built from heartbeats plus TTLs. Fan-out is a choice about where you spend work: copy the message to every recipient at write time (fan-out on write), assemble it at read time (fan-out on read), or a hybrid. Rooms, channels, typing indicators and receipts are all small variations on these two ideas.

## Explained simply

### The problem, before any jargon

Two questions come up in every chat, game or collaboration app.

1. **Who is here right now?** The green dot beside a name, the "Ana is typing..." line.
2. **How do I get one event to many people?** One message sent to a room of 200 people, one post shown to 10 million followers.

The first is harder than it looks, because people disappear without saying goodbye: a phone loses signal, a laptop lid closes, a server crashes. If you rely on a "user went offline" message, you will show ghosts as online forever. The second is hard because the work multiplies: one input becomes many outputs, and you must decide where to spend that work.

### The picture to keep in your head

Think of a school.

**Presence** is the attendance sheet, but with a twist: students do not get ticked present once. Each student must wave every few seconds. If someone stops waving for a while, you tick them absent without asking them. The waving is a **heartbeat**, and the "for a while" is a **TTL** (time to live, an expiry timer).

**Fan-out** is the teacher making an announcement. There are three ways to do it:

- Shout once so the whole room hears (**pub/sub**: publish once, everyone subscribed receives it).
- Hand every student a personal note (**fan-out on write**: copy the item to each recipient's inbox when it is created).
- Pin it on a board that students check when they walk past (**fan-out on read**: store it once, and gather it when someone looks).

A **read receipt** is like each student keeping a bookmark of the last page they read, rather than the teacher initialling every page.

### Step by step: presence with a heartbeat

Rules: the client sends a heartbeat every 15 seconds. The server treats a user as online if their last heartbeat is less than 45 seconds old. (The interval is one third of the TTL, so one lost heartbeat does not flip someone offline.) The server keeps a Redis sorted set where each user's score is the time of their last heartbeat.

| Time (s) | Event | Score of user 42 | Online? |
| --- | --- | --- | --- |
| 0 | User 42 connects, server stores `ZADD presence 0 user42` | 0 | yes |
| 15 | Heartbeat | 15 | yes |
| 30 | Heartbeat | 30 | yes |
| 35 | Phone loses signal. No more heartbeats, and no "goodbye" arrives | 30 | yes (not noticed yet) |
| 60 | Someone asks who is online: cutoff = 60 - 45 = 15. Score 30 is above the cutoff | 30 | yes |
| 80 | A sweep removes everyone with a score at or below 80 - 45 = 35 | removed | no |

So the ghost disappears about 45 seconds after the last heartbeat, with nobody having to clean up. That is the **self-healing** property presence needs.

To avoid flicker, wait 5 to 10 seconds before announcing "offline". A phone switching networks reconnects within that time and nobody ever sees the blip.

### Typing indicators

A typing indicator is presence with a very short life. Send "typing" when the user starts, then repeat at most every 2 to 3 seconds while they continue. Receivers show it and clear it themselves after about 5 seconds unless refreshed. Do not depend on a "stopped typing" message, since it can be lost. Never store these, and send them only to people in that conversation.

### Fan-out: where do you spend the work?

Within one server, a **room** (or **channel**) is a named group of connections, and sending to the room loops over its members. With several servers, a message published on server A must reach clients on server B, so servers share it through a **backplane** such as Redis Pub/Sub (see [[scaling-websockets]]).

For feeds, compare the strategies with numbers. A normal user has 200 followers. A celebrity has 10 million.

| | Fan-out on write | Fan-out on read |
| --- | --- | --- |
| Normal user posts | 200 inbox writes, reads are one cheap lookup | 1 write, but each reader merges many people's posts |
| Celebrity posts | 10,000,000 inbox writes for one post | 1 write |
| Reading a feed | cheap | expensive |

Most real systems use a **hybrid**: push for normal accounts, pull for very large ones, and merge both at read time.

One more rule: a slow client must never stall a broadcast. Give each connection an outbound limit, and when it is reached, drop old messages, send only the latest state (**conflation**, good for prices and positions), or disconnect that client.

### Delivery and read receipts

A chat message moves through three states:

1. **Sent**: the server stored it and replied with an ID. The client attached its own generated ID first, so a retry does not create a duplicate.
2. **Delivered**: the recipient's device acknowledged it.
3. **Read**: store one number per user per conversation, the **read cursor** (the ID of the last message seen). One tiny write marks thousands of messages as read, and group chats stay cheap.

If the recipient is offline, queue the message and send a push notification (see [[push-notifications-webhooks]]). When they reconnect, resume from the last ID they have.

### How to spot it

- Any "online", "typing" or "viewing now" feature is presence: expect heartbeats, TTLs and a debounce.
- Any "send to everyone in the room" feature is fan-out: ask how many recipients, and whether work happens at write time or read time.
- Beware status changes for users with thousands of contacts: only push presence for what is on screen, and let clients ask for the rest.
- If the design stores a flag per message per reader, suggest a read cursor instead.

## Core idea

### Presence

**Presence** is information about the state of a user or device: online, offline, away, typing, in a given room, on a given page. It differs from normal data in three ways: it changes very often, it is only valuable while fresh, and it must be **self-healing**: if a server crashes, the users it hosted must eventually show as offline without anyone cleaning up.

#### Detecting liveness

| Method | How it works | Detection speed | Weakness |
| --- | --- | --- | --- |
| **Connection events** | Mark online on connect, offline on disconnect | Instant on clean close | Crashes, power loss and half-open TCP connections never emit a close |
| **Heartbeat + TTL** | Client or server refreshes a key with expiry every N seconds; absence means offline | N to 2N seconds | Traffic overhead; flapping on slow networks |
| **Protocol keep-alive** | WebSocket ping/pong or MQTT keep-alive plus Last Will ([[mqtt-iot]]) | Seconds | Tells you the socket is alive, not that the user is active |
| **Activity-based** | Send "active" when the user moves the mouse or types; idle after M minutes | Minutes | Needs client logic; tabs in background are throttled |
| **Server-side sweep** | Scan a sorted set for entries older than a threshold | Sweep interval | Needs a janitor job |

Best practice combines them: use connection events for fast updates and a heartbeat TTL as the safety net.

#### Heartbeat + TTL in Redis

Redis (see [[redis/redis-basics]]) is the usual store because keys expire automatically and operations are fast. There are two common layouts.

**Layout A: one key per connection with TTL.** `SET presence:user:42:conn:abc 1 EX 45` refreshed every 20 seconds. A user is online if any `presence:user:42:conn:*` key exists (use a small per-user set or a `SCAN`; avoid `KEYS` in production). Handles multiple devices and tabs naturally.

**Layout B: one sorted set, score = last heartbeat time.** `ZADD presence:online <now> user:42` on each heartbeat, then `ZRANGEBYSCORE presence:online <now-45> +inf` lists the online users, and `ZREMRANGEBYSCORE presence:online -inf <now-45>` cleans up. Cheaper for "list everyone online in this room" because it is one command. Per-room sets (`presence:room:7`) scale well. Sorted-set members do not expire individually, which is why the sweep is needed.

Choose the heartbeat interval at about one third of the TTL so one lost beat does not flip a user offline.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as WS server
  participant R as Redis
  participant O as Other clients
  C->>S: connect
  S->>R: ZADD presence room7 now user42
  S->>O: publish presence online user42
  loop every 15s
    C->>S: ping
    S->>R: ZADD presence room7 now user42
  end
  Note over C,S: client crashes, no more pings
  S->>R: sweep ZREMRANGEBYSCORE older than 45s
  S->>O: publish presence offline user42
```

#### Presence at scale

- **Debounce transitions**: a phone switching networks disconnects and reconnects within seconds. Delay announcing "offline" by 5 to 10 seconds, and only publish when the aggregate state (any device online) changes.
- **Avoid the fan-out explosion**: a user with 5,000 friends changing status triggers 5,000 notifications. Only push presence for visible entities (the open room, the visible contact list), and let clients poll or subscribe lazily for the rest. This is the core scaling issue in real chat products; see [[system-design/design-chat-system]].
- **Per-node ownership**: each gateway node tracks its own connections and periodically refreshes them; if a node dies, its keys expire together.
- **CRDT-style presence**: libraries such as Yjs Awareness ([[collaborative-editing]]) store ephemeral presence per client with timeouts and merge it peer to peer.

### Typing indicators and other ephemeral signals

Typing indicators are presence with a 3-second lifespan. Rules of thumb:

1. Send `typing: true` when the user starts typing, then **throttle** (at most one per 2-3 seconds) while they continue.
2. Receivers show the indicator and auto-clear it after about 5 seconds unless refreshed. Do not rely on a `typing: false` message, which will get lost.
3. Never persist or acknowledge them. Use at-most-once delivery (Redis Pub/Sub, MQTT QoS 0).
4. Send them only to participants of that conversation.

### Fan-out

**Fan-out** is one input producing many outputs. Examples: a chat message to 200 room members, a post to 10 million followers, a price tick to 50,000 dashboards.

#### Within one server: rooms and channels

A **room** (Socket.IO) or **channel** (Ably, Pusher, Phoenix) is a named group of connections. Joining adds a connection to the group; broadcasting to the room iterates its members. Typical variants:

- **Public channel**: anyone may subscribe (a live score).
- **Private channel**: subscription requires authorization by your backend.
- **Presence channel**: like private, plus the member list and join/leave events (Pusher presence channels).
- **User-targeted channel**: one per user (`user:42`) for notifications across all that user's devices.
- **Broadcast to all** and **broadcast except sender**.

#### Across servers: the backplane

With several WebSocket servers behind a load balancer, a message published on server A must reach clients connected to server B. A **backplane** forwards it. See [[scaling-websockets]].

| Backplane | Semantics | Notes |
| --- | --- | --- |
| **Redis Pub/Sub** | At-most-once, no history, subscribers must be connected | Simplest; Socket.IO Redis adapter uses it; in Redis Cluster use sharded Pub/Sub (`SSUBSCRIBE`) to avoid broadcasting to every node |
| **Redis Streams** | Persistent log, consumer groups, replay | Lets a gateway catch up after a restart; see [[redis/redis-streams]] |
| **Kafka / NATS** | Durable or fast brokers | Better when the same events feed other services; see [[messaging/kafka]] and [[messaging/nats-jetstream]] |
| **Database triggers** (Postgres `LISTEN/NOTIFY`) | Small payloads, limited scale | Fine for modest systems |

#### Fan-out strategies for feeds and notifications

- **Fan-out on write (push model)**: when an item is created, write a copy (or pointer) into each recipient's inbox or timeline. Reads are cheap. Writes cost N operations, painful for celebrities with millions of followers.
- **Fan-out on read (pull model)**: store the item once; when a user opens their feed, gather and merge items from everyone they follow. Writes are cheap; reads are expensive.
- **Hybrid**: push for normal accounts, pull for high-follower accounts, and merge at read time. This is the standard answer in [[system-design/design-news-feed]].
- **Fan-out via pub/sub**: for ephemeral live events, publish once to a topic; each gateway delivers to its local subscribers. Nothing is stored per recipient.
- **Fan-out via queue per consumer**: each consumer has its own durable queue bound to an exchange (a RabbitMQ fanout exchange, SNS to SQS); see [[messaging/sns-eventbridge]].
- **Multicast tree / hierarchical fan-out**: large broadcasts are relayed through intermediate nodes (a root sends to 100 relays, each sends to 100 clients) to bound per-node work.

```mermaid
flowchart LR
  P["Publisher"] --> A["WS server A"]
  A -->|"publish room:7"| R[("Redis Pub/Sub")]
  R --> B["WS server B"]
  R --> C["WS server C"]
  A --> a1["clients in room 7 on A"]
  B --> b1["clients in room 7 on B"]
  C --> c1["clients in room 7 on C"]
```

#### Back-pressure and slow consumers

If one client is slow, its send buffer grows. Set a per-connection outbound limit and drop, coalesce (keep only the latest price) or disconnect the slow client; never let one phone stall a room broadcast. Prefer **conflation** (send latest state) for state-like data and queues for event-like data.

### Delivery and read receipts

Chat apps show a progression: sent, delivered, read.

1. **Sent**: the server accepted and persisted the message. Return an ack with a server-assigned ID and timestamp. Clients attach a **client-generated ID** so retries are idempotent ([[system-design/idempotency-exactly-once]]).
2. **Delivered**: the recipient's device received it. The device sends a small ack; the server records it and notifies the sender.
3. **Read**: store a **read cursor** per user per conversation (the last message ID seen) rather than a flag per message. One tiny write marks thousands of messages as read, and group chats stay cheap.
4. **Offline recipients**: queue the message, send a push notification ([[push-notifications-webhooks]]), and deliver on reconnect, resuming from the last ID the client has (`since=<id>`), as in SSE's `Last-Event-ID` ([[server-sent-events]]).

Group receipts multiply by N, so many products show "read by 5" only for small groups and aggregate for large ones.

## Example

### Presence with a sorted set (Python, redis-py)

```python
import os, time, redis

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
TTL = 45  # seconds without a heartbeat before we call a user offline

def heartbeat(room: str, user: str) -> None:
    r.zadd(f"presence:{room}", {user: time.time()})  # score = last seen

def online(room: str) -> list[str]:
    cutoff = time.time() - TTL
    r.zremrangebyscore(f"presence:{room}", "-inf", cutoff)  # sweep dead entries
    return r.zrangebyscore(f"presence:{room}", cutoff, "+inf")

heartbeat("room7", "alice"); heartbeat("room7", "bob")
print(online("room7"))   # ['alice', 'bob']
time.sleep(46)           # nobody beats
print(online("room7"))   # []
```

### Rooms across servers (TypeScript, Socket.IO with Redis adapter)

```ts
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";

const pub = createClient({ url: process.env.REDIS_URL });
const sub = pub.duplicate();
await Promise.all([pub.connect(), sub.connect()]);

const io = new Server(3000, { adapter: createAdapter(pub, sub) });

io.on("connection", (socket) => {
  socket.on("join", (room: string) => socket.join(room));
  socket.on("typing", (room: string) => {
    // volatile: drop if the client is slow, ephemeral by nature
    socket.volatile.to(room).emit("typing", { user: socket.data.userId });
  });
  socket.on("msg", (room: string, text: string) => {
    io.to(room).emit("msg", { from: socket.data.userId, text }); // reaches all nodes
  });
});
```

### Read cursor receipts

```sql
-- One row per (user, conversation): the highest message id they have read
INSERT INTO read_cursor (user_id, convo_id, last_read_id)
VALUES (42, 7, 1051)
ON CONFLICT (user_id, convo_id)
DO UPDATE SET last_read_id = GREATEST(read_cursor.last_read_id, EXCLUDED.last_read_id);

-- Unread count for the user in that conversation
SELECT count(*) FROM message WHERE convo_id = 7 AND id > 1051;
```

### Worked numbers (illustrative)

A celebrity with 20 million followers posts. Fan-out on write means 20 million inbox writes; at 100,000 writes per second that is 200 seconds of work for one post. Hybrid avoids it: skip the push, store the post once, and merge it into followers' feeds at read time.

## Pitfalls

- Relying only on disconnect events for presence; crashes and mobile network loss leave users "online" forever. Always add TTLs.
- Heartbeat interval equal to the TTL, causing flapping on one delayed beat.
- Using `KEYS presence:*` in production; it blocks Redis. Use sets, sorted sets or `SCAN`.
- Announcing every presence change to every contact. Limit to visible entities and debounce.
- Using Redis Pub/Sub for things that must not be lost (messages). It has no persistence or replay; use Streams, Kafka or a database plus catch-up.
- Per-message read flags in large groups, which create write amplification; use cursors.
- Forgetting multi-device: a user is offline only when all connections are gone.
- Unbounded outbound buffers for slow clients, allowing one bad connection to exhaust server memory.

> **Note:** Presence is an approximation. Show "last seen" timestamps and accept a delay of a few seconds, rather than chasing perfect accuracy, which would cost far more than it is worth.

## Revision questions

<details>
<summary>How would you build online/offline presence that survives a server crash?</summary>

Store a heartbeat per connection or user with a TTL (Redis key with `EX`, or a sorted set scored by last-seen time with a sweeper). Clients or the gateway refresh it every TTL/3. If a server dies its entries stop refreshing and expire, so users appear offline without cleanup. Combine with connection events for fast transitions and debounce announcements to avoid flapping.

</details>

<details>
<summary>Compare fan-out on write and fan-out on read. When do you use a hybrid?</summary>

Fan-out on write copies the item to each recipient's inbox at post time: fast reads, expensive writes, bad for accounts with huge audiences. Fan-out on read stores once and merges at read time: cheap writes, slower reads. A hybrid pushes for normal accounts and pulls for high-follower accounts, merging both at read time, which bounds both write and read cost.

</details>

<details>
<summary>How do messages published on one WebSocket server reach clients on another?</summary>

Through a backplane: each server publishes to a shared pub/sub system (Redis Pub/Sub, NATS, Kafka) and every server subscribes and forwards to its local connections in that room. Redis Pub/Sub is at-most-once, so use Streams or a log if you need replay for reconnecting clients.

</details>

<details>
<summary>How do you implement read receipts efficiently in a group chat?</summary>

Store a read cursor (last read message ID) per user per conversation and update it monotonically. Unread counts and "read by" become range comparisons against the cursor, and one write covers many messages. Per-message-per-user flags cost O(messages x members).

</details>

<details>
<summary>How should typing indicators be delivered?</summary>

As ephemeral, unacknowledged, throttled events sent only to the conversation's participants, with a receiver-side timeout of a few seconds instead of relying on a "stopped typing" message. They should never be persisted.

</details>

## Related

- [[realtime-overview]] for the bigger picture
- [[scaling-websockets]] for backplanes and sticky sessions
- [[websockets-protocol]] for ping/pong keep-alive
- [[redis/redis-pubsub]] for the pub/sub semantics used here
- [[redis/redis-streams]] for durable fan-out
- [[system-design/design-chat-system]] for the full chat case study
- [[system-design/design-notification-system]] for notification fan-out
- [[collaborative-editing]] for awareness and cursors
