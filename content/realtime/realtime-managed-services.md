---
title: "Managed real-time services"
summary: "Hosted options for WebSockets, pub/sub and sync: Pusher, Ably, AWS AppSync and API Gateway WebSockets, Firebase and Supabase Realtime, Cloudflare Durable Objects, and a framework for deciding when to buy versus build."
parent: null
order: 100
level: intermediate
tags: [realtime, managed-services, websockets, pubsub]
updated: 2026-12-09
sources:
  - https://pusher.com/docs/channels/
  - https://ably.com/docs
  - https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-websocket-api.html
  - https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-welcome.html
  - https://supabase.com/docs/guides/realtime
  - https://firebase.google.com/docs/database
  - https://developers.cloudflare.com/durable-objects/
---

## TL;DR

Running your own WebSocket fleet means owning connection scaling, reconnection, fan-out, presence and global latency. **Managed real-time services** sell that as an API: you publish messages from your backend and subscribers receive them over a connection the vendor runs. Choose among pub/sub platforms (Pusher, Ably), cloud-native gateways (AWS API Gateway, AppSync), database-synced products (Firebase, Supabase) and compute-plus-state platforms (Cloudflare Durable Objects). Buy when real-time is not your product's core; build when you need control, cost efficiency at huge scale, or unusual semantics.

## Explained simply

### The problem, before any jargon

Normal web pages work by asking: the browser sends a request, the server answers, and the conversation ends. That is fine for loading a page, but useless for "tell me the moment my order ships" or "show me the other person typing". For that, the browser keeps a connection open so the server can push news at any time. The usual tool is a **WebSocket**: a long-lived, two-way connection between one browser and one server.

Keeping one such connection open is easy. Keeping 100,000 of them open, across many servers and continents, is a whole job. Every server must know which users care about which updates. When a phone switches from Wi-Fi to mobile data, its connection drops and must reconnect without missing messages. Someone has to check who is allowed to listen to what, and someone gets woken at night when it breaks. **Managed real-time services** are companies (Pusher, Ably, Firebase, Supabase, AWS and others) that run all of this for you and sell it as an API.

### The picture to keep in your head

Think of a radio broadcasting company that you rent airtime from.

- **Channels** are radio frequencies with names, such as `private-order-1001` or `room-1`. Listeners tune in to the frequencies they care about. Tuning in is called **subscribing**.
- **Your backend** (your own server) is the studio. When something happens, it sends one message to the broadcaster over ordinary HTTPS: "on channel X, announce Y". That is **publishing**.
- **The vendor's network** is the set of transmitter towers. It holds every listener's open connection, usually from data centres close to them, and copies your one announcement to everyone tuned in. Copying one message to many receivers is **fan-out**.
- Some frequencies are scrambled. A **private channel** can only be received with a key, and the key is handed out by your backend, which checks the user first. That short-lived key is a **token**. Your secret account key never leaves the studio.
- The broadcaster can also offer extras: a list of who is tuned in right now (**presence**), a recording of the last few minutes of announcements (**history**), and the ability for a listener who drove through a tunnel to catch up on what they missed (**connection recovery** or replay).

The key design point: listeners never talk to your servers over the live connection. Your backend stays a plain web service that checks permissions and publishes. Where the analogy breaks: real radio is one-way, while WebSockets are two-way, so some products also let clients send messages to each other on a channel (cursor positions, "typing..." indicators).

### Step by step: "your order has shipped"

A shop wants the order page to update live. Here is the flow with a Pusher-style service, matching the code example further down.

1. **The customer opens the page for order 1001.** The browser loads the vendor's small client library and opens one WebSocket to the vendor (not to the shop).
2. **The browser asks to tune in to `private-order-1001`.** Because the name starts with `private-`, the vendor refuses until the browser proves it is allowed.
3. **The browser asks the shop's backend for permission.** It calls the shop's own endpoint, `/pusher/auth`, sending its connection id and the channel name.
4. **The backend checks the user.** Is this logged-in customer the owner of order 1001? If not, it answers 403 (forbidden). If yes, it signs a short permission slip with the secret key, which only the backend holds, and returns it.
5. **The browser shows the slip to the vendor**, which verifies the signature and subscribes the connection to the channel.
6. **Later, a warehouse worker marks the order shipped.** The shop's backend makes one HTTPS call: publish event `status` with `{ state: "shipped" }` on `private-order-1001`.
7. **The vendor fans out.** It finds every connection subscribed to that channel (perhaps the customer's laptop and phone) and pushes the event down each one.
8. **The page updates** to "shipped" without a refresh.
9. **If the phone briefly lost signal**, the client library reconnects on its own. With a vendor that supports recovery, missed messages are replayed. With one that does not, the page should re-fetch the order from the shop's database, which remains the real record. The vendor is a delivery service, not storage.

### Why fan-out dominates the bill

Vendors typically charge for connections and messages, and many count each delivered copy, not just each publish (check each vendor's pricing page; figures change often). Take a chat room with 200 people, where each person sends one message a minute for an hour:

| Quantity | Calculation | Result |
| --- | --- | --- |
| Messages published | 200 people x 60 minutes | 12,000 |
| Copies delivered (not echoed to the sender) | 12,000 x 199 receivers | 2,388,000 |

Twelve thousand messages in, almost 2.4 million out. That multiplication is the main reason managed services feel cheap for small apps and expensive at very large scale.

### The four kinds of service, one sentence each

- **Pub/sub platforms** (Pusher, Ably, PubNub): pure channels and publishing, quick to adopt; Ably adds history and connection recovery.
- **Cloud gateways** (AWS API Gateway WebSockets, AppSync): AWS holds the connections, but you store connection ids yourself and loop over them to send, and connections close after 10 minutes idle or 2 hours at most (as documented as of December 2026).
- **Database-synced products** (Firebase, Supabase Realtime): clients listen to data in a database and get changes pushed, guarded by database security rules.
- **Compute plus state** (Cloudflare Durable Objects, PartyKit): one small program per room, which every participant connects to, good for games and shared documents.

### Buy or build

Buying makes sense when live updates are a feature of your product rather than the product itself, and your team does not want to run servers that hold connections. Building (or self-hosting an open-source server such as Centrifugo) makes sense at very large scale where per-message pricing dominates, when you need an unusual protocol, or when data must stay in a particular country. Either way, hide the vendor behind two functions of your own, `publish` and `subscribe`, so you can switch later.

### How you will use this

- A product asks for notifications, live dashboards, chat or "who is online": reach for a managed service before building a WebSocket fleet.
- You see a vendor secret in front-end code: move it to the backend and hand clients tokens instead.
- A channel carries user data: make it private (or protect it with row-level rules) and check ownership in your auth endpoint.
- A bill jumps: look at fan-out (receivers per message) and at clients reconnecting in a loop.
- Users report missed updates after going offline: add replay or re-fetch from your database on reconnect.
- You are planning serverless functions to hold sockets: most cannot, so use a gateway or a real-time service.

## Core idea

### What a managed service takes off your plate

From [[scaling-websockets]] you know the hard parts: holding hundreds of thousands of sockets, sticky sessions, cross-node fan-out with a broker, heartbeats and reconnects with resume, presence, auth, rate limits and multi-region delivery. A vendor packages these as:

- **Connections**: they terminate WebSocket (and fall back to HTTP long-poll or SSE) at global edge points.
- **Channels/topics**: named streams clients subscribe to.
- **Publish API**: your server sends events over HTTPS or a server SDK; the vendor fans out.
- **Auth**: your backend mints short-lived tokens or signs subscription requests; the vendor enforces which channels a client may join.
- **Extras**: presence, message history, replay after reconnect, webhooks back to you, and client SDKs.

```mermaid
flowchart LR
  C["Clients"] <-->|"WebSocket"| V["Vendor edge and channels"]
  B["Your backend"] -->|"HTTPS publish"| V
  V -->|"webhooks: presence, events"| B
  C -->|"get token"| B
```

The key architectural shape: **clients never talk to your servers over the real-time connection**. Your backend stays a normal stateless HTTP service that authorises and publishes. That is also the main limitation: low-latency client-to-client logic needs vendor features (client events, or compute at the edge).

### Categories and products

Product features and limits change often. The descriptions below reflect the products as generally documented as of December 2026; always check current docs and pricing pages before committing.

#### 1. Pub/sub platforms: Pusher Channels and Ably

**Pusher Channels** is a long-standing hosted WebSocket pub/sub service. Channel types: **public**, **private** (clients need an auth endpoint on your server to subscribe), **presence** (private plus member list) and **encrypted** channels (end-to-end payload encryption). Server libraries trigger events over REST; client libraries (`pusher-js`) subscribe and handle reconnection. Pusher also has **Beams** for mobile push. Simple, quick to adopt, usage-tiered by connections and messages, with relatively small message size limits and no built-in guaranteed history/replay.

**Ably** is a pub/sub platform positioned for reliability: multi-region architecture, **message history**, **connection state recovery** (resume with missed messages after a short disconnect), **presence**, **channel rules**, **push notifications**, protocols beyond WebSocket (MQTT, SSE), and an **exactly-once-delivery and ordering** story advertised for its message pipeline. It also offers integrations (queue and webhook rules, Kafka, Kinesis) and **Ably Chat / Spaces** SDKs for common product features such as chat rooms and collaborative cursors.

Others in the category: **PubNub** (global pub/sub with functions and message persistence), **Centrifugo** (open-source server you self-host that behaves like Pusher; a build-versus-buy middle path), **Socket.IO** (a library, self-hosted, with an Admin UI), **Soketi** (open-source Pusher-compatible), **Phoenix Channels** (Elixir), and **Liveblocks** and **PartyKit** (collaboration rooms, see below).

#### 2. Cloud gateways: AWS API Gateway WebSockets and AppSync

**Amazon API Gateway WebSocket APIs** keep the client connections open for you and invoke your backend (Lambda, HTTP, or AWS services) per message using **route selection**: a route expression such as `$request.body.action` picks the integration. Built-in routes are `$connect`, `$disconnect` and `$default`. To push data back, your backend calls the **`@connections` management API** (`POST https://{api-id}.execute-api.{region}.amazonaws.com/{stage}/@connections/{connectionId}`) with the stored connection id. You must store connection ids yourself (typically DynamoDB) to know who is subscribed to what.

Documented limits to know (verify current numbers): an idle connection times out after 10 minutes, a connection lasts at most 2 hours (clients must reconnect), message payload up to 128 KB with frames up to 32 KB. Pricing is per message plus per connection-minute. It fits serverless backends with low-to-moderate traffic and you accept that you build presence and fan-out logic yourself (fan-out loops over connection ids).

**AWS AppSync** is managed GraphQL. **GraphQL subscriptions** deliver real-time updates over WebSockets, triggered by mutations: you annotate a subscription with `@aws_subscribe(mutations: [...])`. Resolvers connect to DynamoDB, Lambda, OpenSearch and more, with Cognito or IAM auth. In late 2024 AWS added **AppSync Events**, a serverless **pub/sub API** where you publish to channel namespaces (`/chat/room1`) and clients subscribe with wildcards, without writing GraphQL. Use AppSync when your stack is GraphQL on AWS (see [[backend/graphql-grpc]]).

Related AWS options: **IoT Core** (MQTT, see [[mqtt-iot]]), **Amazon MSK/Kinesis** for streams, **ElastiCache** pub/sub, **SNS/SQS** (not for browser clients). Comparable on other clouds: **Azure Web PubSub** and **SignalR Service**, **Google Cloud Pub/Sub** (server-side; browsers go via Firebase or Cloud Run).

#### 3. Database-synced: Firebase and Supabase

**Firebase Realtime Database** stores one big JSON tree. Clients attach listeners to paths and receive changes in milliseconds; offline writes queue locally and sync later. **Cloud Firestore** is the newer document database with real-time **snapshot listeners**, richer queries, offline persistence, and security rules written in a declarative language. Clients talk directly to the database, protected by **Security Rules** and Firebase Auth, so you can build apps with no custom backend. Trade-offs: pricing by reads/writes/bandwidth (a hot listener on a big result set can be costly), vendor lock-in, and limited query power compared with SQL.

**Supabase Realtime** (Elixir/Phoenix-based) offers three features over WebSockets:

- **Broadcast**: low-latency ephemeral messages between clients on a channel (cursors, typing). Can also be triggered from the database.
- **Presence**: shared state of who is connected, merged with a CRDT-like mechanism (see [[presence-and-fanout]]).
- **Postgres Changes**: streams `INSERT`/`UPDATE`/`DELETE` from Postgres logical replication to subscribed clients, filtered and checked against **Row Level Security** policies. The Supabase docs note that Postgres Changes processes changes on a single thread to preserve order, so Broadcast (optionally driven from database triggers) is recommended for large-scale fan-out.

You enable it per table, and it is open source and self-hostable.

Similar in spirit: **Convex** (reactive queries over a hosted database), **Appwrite Realtime**, **Hasura live queries/subscriptions**, **Electric/PowerSync/Zero** sync engines for local-first apps.

#### 4. Compute plus state: Cloudflare Durable Objects and PartyKit

**Durable Objects** are single-instance, globally addressable stateful actors on Cloudflare: one object per room or document, located near the first user, holding in-memory state and WebSocket connections, with transactional storage. All clients in a room reach the same object, so you get a strongly consistent place to run game logic or a CRDT/OT server without a broker. The **WebSocket Hibernation API** lets idle sockets stay connected while the object is evicted from memory, which cuts duration costs. **PartyKit** (acquired by Cloudflare in 2024) is a developer-friendly framework on this model. Related: **Liveblocks** (rooms, presence, storage with CRDTs, comments), **Yjs providers** such as Hocuspocus or y-sweet, and **Deno/Vercel** do not offer long-lived sockets in all runtimes (serverless functions generally cannot hold a WebSocket for long).

### Server-sent alternatives from the same vendors

Many products also provide fallbacks (long-polling, SSE; see [[server-sent-events]]) and **push notifications** (see [[push-notifications-webhooks]]) alongside WebSockets, so the same channel can reach a closed mobile app.

### Buy versus build

```mermaid
flowchart TD
  A["Need real-time?"] --> B{"Real-time is core product or extreme scale?"}
  B -- yes --> C["Build or self-host: Centrifugo, Phoenix, custom"]
  B -- no --> D{"Heavy compliance or data residency limits?"}
  D -- yes --> E["Self-host or regional vendor plan"]
  D -- no --> F{"Team can operate stateful infra?"}
  F -- no --> G["Buy: Pusher, Ably, Supabase, Firebase"]
  F -- yes --> H["Estimate cost at 10x load, then decide"]
```

Factors:

| Factor | Buy (managed) | Build (self-host) |
| --- | --- | --- |
| Time to first feature | Hours to days | Weeks |
| Operational burden | Low | Ongoing (scaling, upgrades, on-call) |
| Cost at small scale | Low | Higher (engineer time) |
| Cost at very large scale | Can dominate the bill (per-message, per-connection) | Predictable infrastructure |
| Latency control | Vendor's regions | Yours |
| Custom protocol or semantics | Limited | Full |
| Lock-in | Medium to high (SDKs, channel model) | Low |
| Compliance and data residency | Depends on vendor | Full control |
| Reliability features (history, resume) | Often built in | You build them |

Also examine: connection limits and quotas, message size, **fan-out limits** per publish, whether presence and history are included, SLA and status history, SDK quality on your platforms, and exit strategy. Reduce lock-in by hiding the vendor behind a thin interface in your code (`publish(channel, event)`, `subscribe`) and keeping the **source of truth in your database** so a client can always re-fetch.

### Comparison of the services

| Service | Model | Best for | Presence | History/replay | Notes |
| --- | --- | --- | --- | --- | --- |
| Pusher Channels | Hosted pub/sub | Notifications, live dashboards, simple chat | Yes | Limited | Easy start, small message cap |
| Ably | Hosted pub/sub | Reliability-sensitive chat, live updates, multi-protocol | Yes | Yes, with connection recovery | Larger feature set |
| PubNub | Hosted pub/sub | Global messaging with persistence | Yes | Yes | Functions at the edge |
| API Gateway WebSockets | Serverless gateway | AWS-native, low steady traffic | DIY | DIY | 10 min idle, 2 h max connection |
| AppSync (GraphQL / Events) | Managed GraphQL or pub/sub | GraphQL on AWS, event channels | Limited | Limited | Auth via Cognito/IAM |
| Firebase RTDB / Firestore | Synced database | Mobile apps, no custom backend | Via patterns | Persistent data | Per-operation pricing |
| Supabase Realtime | Postgres plus pub/sub | Apps already on Supabase and RLS | Yes | Via tables | Open source |
| Durable Objects / PartyKit | Stateful edge actors | Rooms, games, collaborative docs | DIY | In object storage | Per-room consistency |
| Liveblocks | Collaboration SaaS | Presence, cursors, comments, CRDT storage | Yes | Yes | Product-level SDKs |
| Centrifugo / Soketi (self-host) | Open-source servers | Pusher-like API under your control | Yes | Optional | You run them |

## Example

### 1. Pusher-style server publish and client subscribe (Node.js / TypeScript)

```ts
// server.ts: your backend publishes; secrets come from the environment
import Pusher from "pusher";
const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
});
await pusher.trigger("private-order-1001", "status", { state: "shipped" });

// Auth endpoint for private channels: only logged-in owners may subscribe
app.post("/pusher/auth", (req, res) => {
  const { socket_id, channel_name } = req.body;
  if (!userOwnsChannel(req.user, channel_name)) return res.sendStatus(403);
  res.json(pusher.authorizeChannel(socket_id, channel_name));
});
```

```ts
// client.ts
const p = new Pusher(import.meta.env.VITE_PUSHER_KEY, { cluster: "eu", channelAuthorization: { endpoint: "/pusher/auth" } });
p.subscribe("private-order-1001").bind("status", (d: { state: string }) => render(d.state));
```

### 2. Supabase Realtime: Broadcast and Postgres Changes

```ts
import { createClient } from "@supabase/supabase-js";
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);

const room = supabase.channel("room-1", { config: { broadcast: { self: false } } });

room
  .on("broadcast", { event: "cursor" }, ({ payload }) => drawCursor(payload)) // ephemeral
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "room_id=eq.1" },
      ({ new: row }) => addMessage(row))                                      // RLS applies
  .subscribe();

room.send({ type: "broadcast", event: "cursor", payload: { x: 10, y: 20 } });
```

### 3. API Gateway WebSocket fan-out (Python / boto3)

```python
import boto3, json, os
api = boto3.client("apigatewaymanagementapi", endpoint_url=os.environ["WS_ENDPOINT"])
table = boto3.resource("dynamodb").Table(os.environ["CONN_TABLE"])

def broadcast(room: str, payload: dict):
    items = table.query(KeyConditionExpression="room = :r", ExpressionAttributeValues={":r": room})["Items"]
    for item in items:                       # you own the fan-out loop
        try:
            api.post_to_connection(ConnectionId=item["connectionId"], Data=json.dumps(payload).encode())
        except api.exceptions.GoneException:  # client disconnected: clean up
            table.delete_item(Key={"room": room, "connectionId": item["connectionId"]})
```

## Pitfalls

- **Publishing secrets from the browser.** Server keys must stay on your backend; clients get scoped tokens or signed auth responses.
- **Skipping channel authorisation.** Public channels are readable by anyone with the key; use private channels/RLS for user data.
- **Using the vendor as the database.** Message history retention is limited; persist truth in your own store.
- **Ignoring connection and message quotas.** Spikes (a viral event, a bug that reconnects in a loop) can hit plan limits or inflate bills; add jittered reconnect backoff and alerts.
- **Fan-out loops in serverless gateways.** Posting to 10,000 connection ids one by one is slow and costly; batch, use a broker, or pick a pub/sub product.
- **Assuming serverless functions hold sockets.** Most FaaS runtimes cannot keep a WebSocket open; use a gateway or a real-time service.
- **Deep vendor coupling.** Wrap publish/subscribe behind an interface you control.
- **Not testing reconnect.** Mobile networks drop constantly; verify resume, replay and re-subscribe behaviour.

> **Note:** Plan limits, prices, message sizes and product names in this space change frequently (AppSync Events and PartyKit are examples of recent additions). Treat figures as approximate and re-check vendor documentation before design decisions.

## Revision questions

<details>
<summary>When would you buy a managed real-time service instead of running your own WebSocket servers?</summary>

When real-time is a feature rather than the product, the team lacks capacity to operate stateful infrastructure, and time to market matters. Build or self-host when scale makes per-message pricing dominant, when you need custom protocols or data residency, or when latency control is a core differentiator.

</details>

<details>
<summary>How does AWS API Gateway WebSocket support work and what must you build yourself?</summary>

API Gateway holds the connections, applies a route selection expression and invokes integrations for `$connect`, `$disconnect`, `$default` and custom routes. To send to clients you call the `@connections` API with a connection id. You must store connection ids and subscriptions (for example in DynamoDB), implement fan-out and presence, and handle the idle (10 minutes) and maximum duration (2 hours) limits with reconnects.

</details>

<details>
<summary>What are the three Supabase Realtime features and when do you use each?</summary>

Broadcast for low-latency ephemeral client messages (cursors, typing), Presence for shared who-is-online state, and Postgres Changes for streaming database row changes subject to Row Level Security. For very large fan-out prefer Broadcast over Postgres Changes because change processing is ordered on a single thread.

</details>

<details>
<summary>How do Firebase listeners differ from a pub/sub service like Pusher?</summary>

Firebase clients subscribe to data (paths or queries) and the database pushes diffs, with offline cache and security rules; the unit is stored state. Pusher delivers ephemeral events to named channels published by your backend; it stores no application data and you own persistence.

</details>

<details>
<summary>How can you avoid lock-in with a managed real-time vendor?</summary>

Keep the database as source of truth, put publish and subscribe behind your own interface, avoid vendor-specific features in domain logic, keep message formats vendor-neutral, and know an alternative (Centrifugo, Socket.IO with a broker, or another vendor) that could replace it.

</details>

<details>
<summary>Why do Durable Objects suit rooms and collaborative documents?</summary>

Each room maps to exactly one stateful object, so all participants reach the same single-threaded instance with transactional storage. That removes cross-node coordination and a separate broker, and hibernation keeps idle sockets cheap.

</details>

## Related

- [[scaling-websockets]] for what these services are abstracting away
- [[websockets-protocol]] for the protocol underneath most of them
- [[presence-and-fanout]] for presence and fan-out designs you would otherwise build
- [[collaborative-editing]] for CRDT and OT servers hosted on rooms or objects
- [[push-notifications-webhooks]] for reaching closed apps and servers
- [[mqtt-iot]] for AWS IoT Core style device messaging
- [[backend/websockets-realtime]] for the backend overview
- [[backend/graphql-grpc]] for GraphQL subscriptions used by AppSync
