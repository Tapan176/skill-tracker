---
title: "Design a chat system (WhatsApp/Slack)"
summary: "End-to-end design of a messaging service: WebSocket gateways, message routing, Cassandra-style storage, ordering, sent/delivered/read receipts, presence, 1:1 and group fanout, offline push, media and end-to-end encryption."
parent: case-studies
order: 30
level: advanced
tags: [system-design, case-study, websocket, cassandra]
updated: 2026-12-09
sources:
  - https://datatracker.ietf.org/doc/html/rfc6455
  - https://cassandra.apache.org/doc/latest/cassandra/data-modeling/intro.html
  - https://signal.org/docs/
  - https://developer.apple.com/documentation/usernotifications
  - https://firebase.google.com/docs/cloud-messaging
  - https://discord.com/blog/how-discord-stores-trillions-of-messages
---

## TL;DR

A chat system keeps a **persistent connection** (WebSocket) from each online client to a **gateway** server, routes each message to the recipient's gateway through a **session registry** and a message bus, stores messages durably in a write-optimized partitioned store (Cassandra, ScyllaDB, DynamoDB, HBase), and falls back to **push notifications** when the recipient is offline. The hard parts are ordering, delivery guarantees (at-least-once plus de-duplication), presence at scale, and fanout for big groups.

## Explained simply

### The problem, before any jargon

A normal website only talks when you ask it something: you click, your browser sends a request, the server answers. Chat breaks that pattern. When Bob sends you a message, *the server* has to reach out to *your* phone, right now, without you asking. And it must do this for tens of millions of people at once, never lose a message, never show one twice, and keep each conversation in the right order even when phones lose signal in tunnels and reconnect.

So designing a chat system is mostly about four questions: how does the server keep a line open to every online phone, how does it find the right line for a given person, where does it keep messages so none are lost, and what happens when the person is not online at all.

### The picture to keep in your head

Picture an old-fashioned **post office with a pneumatic tube** running to every customer's house.

- The tube is a **WebSocket**: a connection the phone opens once and keeps open, so either side can send at any time. Asking the server "anything new?" every few seconds (polling) would be like walking to the post office every five minutes.
- The tube stations the tubes plug into are **gateway servers**. Each one holds open connections for many users (around 100,000 each in the topic's estimate). If a station breaks, customers plug into another station.
- The big book that says "Bob's tube is connected at station 2" is the **session registry**, usually kept in Redis. Entries vanish automatically if not refreshed, so a dead phone is soon marked as gone.
- The clerk who checks letters, stamps them with a number and decides where they go is the **chat service**. It holds no state of its own, so you can run as many clerks as you like.
- The archive room where every letter is filed is the **message store**, a database built for huge numbers of writes (Cassandra, ScyllaDB or similar).
- The conveyor belt between the clerk and the stations is the **message bus** (for example Kafka), which carries letters reliably to the right station.
- When a house has no tube connected, the clerk rings the doorbell instead: a **push notification** through Apple's APNs or Google's FCM.

The ticks on a message map onto this too: one tick (**SENT**) means "filed in the archive", two ticks (**DELIVERED**) means "Bob's house said got it", and **READ** means Bob opened the chat.

### Step by step: Alice sends "hi" to Bob

Alice and Bob are both online but connected to different gateways.

1. **Alice's app gives the message a label.** Before sending, the app invents a unique **client_msg_id**, say `c-77`. It sends "hi" with `c-77` down its WebSocket to gateway 1.
2. **Gateway 1 hands it to the chat service.** The service checks whether it has already seen (Alice, `c-77`). It has not, so this is a new message.
3. **The service assigns a server message ID**, say 5013, which sorts after every earlier message in the conversation.
4. **It files the message in the store first.** Only after the write succeeds does it reply to Alice: "SENT, id 5013". Alice sees one tick. This order (store, then acknowledge) is the most important rule: if the server crashed before storing, Alice would never get a tick and her app would simply resend.
5. **It looks up Bob in the registry.** Answer: gateway 2.
6. **It routes the message to gateway 2** over the bus, and gateway 2 pushes it down Bob's WebSocket.
7. **Bob's phone replies "got it"**, the service records delivery and sends a small status message back to Alice. Two ticks.

Now the messy version. Alice's acknowledgement in step 4 is lost in a tunnel, so her app resends "hi" with the same `c-77`. In step 2 the service sees (Alice, `c-77`) again and just returns "SENT, id 5013" without storing a second copy. The network delivered the message **at least once**; checking the label makes the duplicate harmless. Doing an operation twice with the same effect as once is called being **idempotent**.

Next, Bob goes offline. Alice sends three more messages, 5014 to 5016. In step 5 the registry has no entry for Bob, so the service stores them and asks the push service to ring Bob's doorbell (one combined notification, not three). When Bob opens the app, it says "give me everything in this chat after 5013" and receives 5014 to 5016 in order. Each device remembers its own **last synced ID**, which is also how a laptop and a phone stay in step.

### Why storage looks the way it does

Chat is write-heavy: the topic estimates 500 million daily users sending 40 messages each, which is 20 billion messages a day, about 230,000 per second on average. Reads are almost always "the newest 50 messages in this chat" or "the 50 before message X". So messages are stored grouped by conversation and sorted by ID, newest first. A very busy channel would make one group grow forever, so the group is also split by a time window (a **bucket**, such as 10 days), keeping each piece a manageable size.

### Ordering

Phones' clocks are unreliable, so the order comes from IDs the server assigns, never from the sender's timestamp. Either one owner per conversation hands out sequence numbers 1, 2, 3, or the system uses IDs that already sort by time (Snowflake-style IDs or UUIDv7) and accepts that two messages sent within the same millisecond might swap.

### Groups: copies or a notice board

For a 5-person group, the clerk can put a copy (or pointer) into each member's inbox and send it to each member's gateway. This is **fanout on write**. For a channel with 100,000 members, writing 100,000 copies of every message would swamp the system, so the message is stored once and pinned to the channel's **notice board**; online members subscribed to the channel see it immediately and offline members read it when they return. This is **fanout on read**.

### Presence and typing

"Online" and "typing..." change constantly and are worthless a minute later, so they are never written to the archive. Each gateway refreshes a short-lived Redis key every 5 to 30 seconds; if the refreshes stop, the user drops to offline after a grace period so a brief signal loss does not make them flicker. Clients only ask for presence of contacts currently on screen.

### How you will use this

- In an interview, start with requirements and the numbers (messages per second, concurrent connections, storage per day), then draw gateways, registry, chat service, store, bus and push.
- Say "persist before acknowledging" and "at-least-once plus a client message ID" early; those two sentences answer most "what if" questions.
- When groups come up, state the size where you switch from copies to a shared channel.
- When failures come up, describe reconnect with random delays (so millions of phones do not reconnect in the same second) and sync from the last ID.
- The same blocks reappear in notifications, live comments and multiplayer games.

## Core idea

### Requirements

**Functional**
- 1:1 chat and group chat (WhatsApp up to 1,024 members as of 2025; Slack channels can be tens of thousands).
- Send text, images, files; message **delivery status** (sent, delivered, read).
- Online/offline **presence** and typing indicators.
- Multi-device sync (phone, laptop) and message history.
- Push notifications when offline.

**Non-functional**
- Low latency: end-to-end delivery under 200 ms for online users.
- **No message loss** (durable), no duplicates visible to the user, per-conversation **ordering**.
- High availability, horizontal scale to hundreds of millions of users.
- (Optional) end-to-end encryption.

### Estimates (illustrative)

| Quantity | Assumption | Result |
| --- | --- | --- |
| Daily active users | 500 million | |
| Messages per user per day | 40 | 20 billion messages/day, about 230,000 per second average, peak 3x = 700,000/s |
| Concurrent connections | 10% of DAU online at peak | 50 million WebSockets |
| Gateway capacity | about 100,000 connections per server (memory-bound, tunable up to ~1M with tuning) | about 500 gateway servers |
| Storage | 20B x ~200 B (text + metadata) | about 4 TB/day, 1.5 PB/year before replication x3 |
| Media | 10% of messages carry media, stored in blob store, not the message DB | separate pipeline ([[storage-blob-and-file]]) |

### High-level architecture

```mermaid
flowchart LR
  A["Client A"] <-->|"WebSocket"| G1["Gateway 1"]
  B["Client B"] <-->|"WebSocket"| G2["Gateway 2"]
  G1 --> MS["Chat service"]
  MS --> ID["ID generator"]
  MS --> DB[("Message store: Cassandra")]
  MS --> SR[("Session registry: Redis")]
  MS --> BUS["Message bus: Kafka"]
  BUS --> G2
  BUS --> PN["Push service"]
  PN --> APNS["APNs / FCM"]
  MS --> PR[("Presence: Redis")]
```

Components:
- **Gateway (connection) servers**: terminate WebSocket (see [[backend/websockets-realtime]] and [[realtime/scaling-websockets]]), authenticate, keep an in-memory map `user_id to connection`, push messages down. Stateful but disposable.
- **Session registry**: maps `user_id -> gateway_id(s)` (one entry per device) in Redis with a TTL refreshed by heartbeats.
- **Chat service**: stateless; validates, assigns IDs, persists, routes.
- **Message bus**: Kafka topics or a per-gateway queue to deliver to the right gateway reliably (see [[messaging/kafka]]).
- **Push service**: sends via **APNs** (Apple) and **FCM** (Google) when no live connection exists.
- **Media service**: upload via pre-signed URL to object storage; the chat message carries only a reference and thumbnail.

### Why not HTTP polling?

Clients need server-initiated messages. Options for pushing data to a client:

| Technique | How it works | Fit for chat |
| --- | --- | --- |
| **Short polling** | Client asks every few seconds | Wasteful, high latency |
| **Long polling** | Request held open until data arrives, then re-issued | Works through any proxy; a decent fallback |
| **Server-Sent Events** | One-way server-to-client stream | Fine for receiving, send via separate POST |
| **WebSocket** | Full-duplex over one TCP connection | Standard choice for chat |
| **MQTT** | Lightweight pub/sub over TCP, built for flaky mobile links (Facebook Messenger used it) | Good for battery-constrained devices |

See [[realtime/realtime-overview]] for the full comparison.

### Message flow: 1:1

```mermaid
sequenceDiagram
  participant A as Sender A
  participant G1 as Gateway 1
  participant C as Chat service
  participant D as Message store
  participant R as Registry
  participant G2 as Gateway 2
  participant B as Recipient B
  A->>G1: send(msg, client_msg_id)
  G1->>C: forward
  C->>C: assign message_id
  C->>D: persist
  C-->>A: ack SENT
  C->>R: where is B
  R-->>C: Gateway 2
  C->>G2: deliver(msg)
  G2->>B: push over WebSocket
  B-->>G2: ack
  G2->>C: delivered
  C-->>A: status DELIVERED
```

Key rule: **persist before acknowledging**. The sender's single tick means "stored", not "delivered". If B is offline, the message sits in storage and a push notification is sent; when B reconnects it syncs everything after its last seen message ID.

### Delivery guarantees and deduplication

Networks drop acks, so you can only provide **at-least-once** delivery and make the client **idempotent** (see [[idempotency-exactly-once]]).

- The client attaches a unique **client_msg_id** to each send. The server de-duplicates on `(sender, client_msg_id)`; a retry after a lost ack returns the original message ID.
- Each receiver ack removes the message from the pending set. Unacked messages are retransmitted on reconnect.
- Receipts: **SENT** (server persisted), **DELIVERED** (recipient device acked), **READ** (recipient opened the chat; sent as a batch "read up to message X"). Receipts are themselves small messages routed back to the sender, and can be lossy without harm.

### Ordering and message IDs

Users expect messages in a chat to appear in a consistent order. You need IDs that are unique and sortable within a conversation.

- **Per-conversation sequence number** assigned by one owner (the shard that owns the conversation): strictly increasing, simple, requires routing a chat to a single sequencer.
- **Time-sortable IDs** (Snowflake or UUIDv7; see [[unique-id-generation]]): roughly ordered by time, no coordination; clock skew can mis-order messages sent within milliseconds, which the client can tolerate by sorting on `(server_ts, id)`.
- Cross-device ordering for the same user is solved by storing the server-assigned order and syncing by "give me everything after ID X".

### Storage

Chat is **write-heavy**, append-mostly, queried by "latest N messages in conversation X" and "messages before ID Y" (pagination). That matches an LSM-tree wide-column store (see [[databases/cassandra]], [[dbms/lsm-trees]]).

```
messages (
  channel_id   bigint,
  bucket       int,        -- e.g. 10-day time window to bound partition size
  message_id   bigint,     -- snowflake, clustering key, DESC
  sender_id    bigint,
  body         text,
  type         text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
```

- **Partition key** `(channel_id, bucket)`: all messages for a window live together and one query reads the newest. The **bucket** prevents a busy channel from creating an unbounded partition (Discord's published design uses a similar bucketing idea).
- Per-user data (inbox list, last read pointer, unread counts) is stored separately, keyed by `user_id`.
- Small teams can use PostgreSQL; Slack historically used sharded MySQL (Vitess) while Discord moved from MongoDB to Cassandra and then to ScyllaDB. The choice follows from write volume and operational skill, not dogma.
- **Hot partitions** (a famous channel) need further bucketing or rate limits.

### Presence and typing

**Presence** (online/last seen) is high-churn, low-value data: do not persist it in the main store.

- Gateway sends a **heartbeat** every ~5 to 30 s; Redis key `presence:user` with TTL slightly above the interval. Missing heartbeats means offline automatically.
- To avoid flapping on brief disconnects, mark offline only after a grace period (for example 30 s).
- **Fanout problem**: telling every friend about every status change is O(friends). Subscribe-based model: clients only subscribe to presence of contacts currently visible on screen; for large groups show "online count" computed lazily or sampled.
- **Typing indicators** are ephemeral events: sent over the same channel, never stored, throttled to one per few seconds.

### Group chat fanout

| Group size | Strategy | Detail |
| --- | --- | --- |
| Small (up to ~100s) | **Fanout on write** | Chat service looks up members, writes one copy (or one pointer) per recipient inbox and routes to each member's gateway |
| Large (1,000s to millions, Slack/Discord channels) | **Fanout on read / subscription** | Store each message once in the channel; connected clients subscribe to the channel topic on their gateway; offline users catch up by pulling |

Fanout on write gives fast reads but amplifies writes 100x for a 100-member group. For large channels, store once and use a pub/sub topic per channel mapped to gateways that host at least one member (see [[design-news-feed]] for the same trade-off and [[realtime/presence-and-fanout]]).

### Offline users and push

If the registry has no live session, the chat service enqueues a push job. The push service sends a notification through **APNs** or **FCM** (a "wake up" with a short payload or just a "new message" hint, since end-to-end encrypted content cannot be read by the server) and the app fetches messages on open. Collapse keys avoid 50 notifications for 50 messages. Rate-limit and batch (see [[design-notification-system]]).

### Multi-device

Each device has its own connection and its own **last_synced_id**. The registry holds a set of gateways per user; delivery goes to all. Read state syncs across devices as "read up to X" events. With end-to-end encryption, each device has its own keys, so the sender encrypts a copy per recipient device (Signal's **sender keys** optimize group fanout).

### End-to-end encryption (E2EE) briefly

The server relays ciphertext it cannot read. Signal protocol: X3DH key agreement plus **Double Ratchet** (new keys for every message, giving forward secrecy). Costs: server cannot search or moderate content, key management across devices, and backups need separate encryption.

### Failure handling

- **Gateway crash:** clients reconnect (exponential backoff with jitter) through the load balancer to another gateway, registry entries expire by TTL, and the client resyncs from its last message ID.
- **Reconnect storms** after an outage: stagger with jitter, rate-limit handshakes.
- **Partition/regional outage:** chat service and store replicated across zones; Cassandra with `LOCAL_QUORUM` writes keeps working in the region (see [[consistency-models]]).
- **Message bus lag:** deliveries are delayed but persisted messages are never lost, since the store is the source of truth.

## Example

### Minimal gateway: WebSocket server with ack and dedupe (TypeScript, `ws`)

```ts
import { WebSocketServer, WebSocket } from "ws";
import { createClient } from "redis";

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();
const GATEWAY_ID = process.env.GATEWAY_ID!;
const conns = new Map<string, WebSocket>(); // userId -> socket

const wss = new WebSocketServer({ port: 8080 });
wss.on("connection", async (ws, req) => {
  const userId = authenticate(req);                       // verify token from the handshake
  conns.set(userId, ws);
  const heartbeat = setInterval(() =>
    redis.set(`sess:${userId}`, GATEWAY_ID, { EX: 60 }), 20_000); // registry entry, refreshed

  ws.on("message", async (raw) => {
    const m = JSON.parse(raw.toString());                 // { clientMsgId, to, body }
    // dedupe: SET NX returns null if this client_msg_id was already accepted
    const first = await redis.set(`dedupe:${userId}:${m.clientMsgId}`, "1", { NX: true, EX: 3600 });
    if (first === null) return ws.send(JSON.stringify({ type: "ack", clientMsgId: m.clientMsgId }));
    const id = await persistMessage(userId, m);           // assigns id, writes to Cassandra
    ws.send(JSON.stringify({ type: "ack", clientMsgId: m.clientMsgId, id, status: "SENT" }));
    await routeToRecipient(m.to, id, m.body);             // registry lookup, bus publish, or push
  });

  ws.on("close", () => { clearInterval(heartbeat); conns.delete(userId); redis.del(`sess:${userId}`); });
});
```

### Worked numbers: group of 200 members

If every member posts 20 messages a day, a chat with 200 members produces 4,000 messages/day. Fanout on write to 199 recipients is about 800,000 inbox writes per day for that one group. With 1 million such groups that is 800 billion writes per day (9 million per second), too much. Hence: store each message once per group and give members a pointer/cursor (`last_read_id`), the model most large chat systems use for groups.

### Sync after reconnect

```
Client:  sync(channel=42, after=5012)
Server:  SELECT * FROM messages WHERE channel_id=42 AND bucket=... AND message_id > 5012 LIMIT 100
         -> returns 5013..5040, has_more=false
Client:  stores them, updates last_synced_id = 5040, sends ack(5040)
```

## Pitfalls

- **Acknowledging before persisting.** A crash then loses a message the sender believes was sent. Persist first, then ack.
- **Relying on exactly-once delivery.** Use at-least-once with a client-generated ID and idempotent handling.
- **Unbounded partitions.** A single `channel_id` partition grows forever and degrades Cassandra; add a time bucket.
- **Persisting presence and typing events.** They are high-volume, low-value, ephemeral; keep them in memory or Redis with TTL.
- **Fanout on write for huge groups.** Amplification kills the write path; switch to channel-level storage and subscribe-based delivery.
- **Sticky load balancing assumptions.** WebSockets are long-lived; rolling deploys of gateways need graceful draining and jittered reconnects to avoid thundering herds.
- **Trusting client timestamps for ordering.** Clocks lie; order by server-assigned IDs.
- **Forgetting push limits.** APNs/FCM throttle, payloads are small (about 4 KB), and tokens expire; handle token invalidation.

> **Note:** WhatsApp is known for an Erlang-based architecture with very high connections per server, and Signal's protocol underlies its E2EE. Treat vendor architectures as inspiration; specifics change, and interviewers care about your reasoning, not trivia.

## Revision questions

<details>
<summary>How does a message from user A reach user B when they are connected to different gateway servers?</summary>

A's gateway forwards to the chat service, which persists the message, then looks up B's gateway in the session registry (Redis, user to gateway, TTL by heartbeat) and publishes to that gateway through a message bus. B's gateway pushes it down B's WebSocket; B's ack travels back and updates the status to delivered.

</details>

<details>
<summary>How do you guarantee no message loss and no duplicates?</summary>

Persist before acking the sender, retransmit unacked messages (at-least-once), and deduplicate by a client-generated message ID so retries are idempotent. Clients sync from their last known message ID after reconnect. Effectively-once delivery results from at-least-once plus idempotency.

</details>

<details>
<summary>How would you model message storage in Cassandra?</summary>

Partition by (channel_id, time bucket) with message_id as a clustering key in descending order, so the newest N messages are one contiguous read and partitions stay bounded. Store per-user inbox, read pointers and unread counts in separate tables keyed by user.

</details>

<details>
<summary>How do you scale presence?</summary>

Use heartbeats with a TTL in Redis rather than persistent writes, a grace period to avoid flapping, and subscription-based updates so you only notify users who are watching that contact. For large groups show approximate counts instead of per-user presence.

</details>

<details>
<summary>How does fanout differ for a 5-person chat and a 100,000-member channel?</summary>

For small groups, deliver a copy to each member's inbox and gateway (fanout on write). For huge channels, store the message once and let connected members receive it through a per-channel pub/sub subscription; offline members pull on return, because writing 100,000 copies per message is infeasible.

</details>

<details>
<summary>What do you do when the recipient is offline?</summary>

Message is stored; the push service sends an APNs/FCM notification (often only a hint if E2EE); on reconnect the client fetches everything after its last synced ID. Notifications are collapsed and rate-limited.

</details>

## Related

- [[backend/websockets-realtime]] and [[realtime/websockets-protocol]] for the connection protocol
- [[realtime/scaling-websockets]] for gateway scaling and sticky routing
- [[realtime/presence-and-fanout]] for presence and group delivery patterns
- [[databases/cassandra]] for the storage model
- [[design-notification-system]] for the push path
- [[design-news-feed]] for fanout trade-offs
- [[unique-id-generation]] for ordering IDs
- [[case-studies]] for the framework used on this page
