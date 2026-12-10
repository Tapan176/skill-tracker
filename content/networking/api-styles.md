---
title: "API styles compared: REST, GraphQL, gRPC, SOAP, WebSockets, webhooks and more"
summary: "Every major API style with how it works, an example request, strengths and when to use it: REST, GraphQL, gRPC, SOAP, XML-RPC, JSON-RPC, tRPC, WebSockets, SSE, webhooks, AsyncAPI messaging and OData, plus a comparison table and decision guide."
parent: null
order: 95
level: intermediate
tags: [networking, api, rest, graphql, grpc]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9110
  - https://spec.graphql.org/
  - https://grpc.io/docs/what-is-grpc/core-concepts/
  - https://www.w3.org/TR/soap12-part1/
  - https://www.jsonrpc.org/specification
  - https://www.asyncapi.com/docs
  - https://www.odata.org/documentation/
---

## TL;DR

An **API style** is a convention for how a client asks a server to do something and what shape the messages take. **REST** (resources over HTTP) is the default for public APIs, **GraphQL** lets clients pick exactly the fields they need, **gRPC** gives fast typed binary RPC between services, and **WebSockets**, **SSE** and **webhooks** cover push and real-time. **SOAP**, **XML-RPC**, **JSON-RPC**, **tRPC**, **AsyncAPI**-described message brokers and **OData** fill special niches. Choose by who the clients are, how data flows (pull, push, stream) and the cost of change.

## Explained simply

### The problem, before any jargon

Two programs need to work together: a phone app needs order data from a server, or one company's system must tell another that a payment went through. They cannot share memory, so they talk by sending messages over a network. Before they can talk, they must agree on three things: how the bytes travel, what the messages look like, and who speaks first.

An **API** (application programming interface) is that agreement: the set of requests one program accepts from another. An **API style** is a well-known recipe for making the agreement, so every team does not invent its own. There are many styles because there are many situations: a public API used by thousands of strangers, two internal services that exchange millions of calls, a browser that needs live updates, a partner that must be told when something happens. Pick the wrong style and you pay in slow pages or fragile integrations.

### The picture to keep in your head

Think of a restaurant, where the client is the customer and the server is the kitchen.

- **REST** is a printed menu where every dish has a fixed address ("order 42") and you use a few set phrases: get it, add one, change it, remove it. Those phrases are the HTTP verbs `GET`, `POST`, `PUT`/`PATCH` and `DELETE`, and each "dish" is a **resource** identified by a URL. Because the phrases are standard, anyone can order, and a dish already served can be reused (that is **caching**).
- **GraphQL** is telling the waiter exactly which parts of which dishes you want on one plate: "the status of order 42, the item codes, and the customer's name". There is one counter (one URL), a printed list of everything the kitchen can make (the **schema**), and your request is a **query**.
- **gRPC** is the kitchen staff using a shorthand code pad between themselves: compact, fast and strict, but unreadable to a customer. The code pad's definitions live in a `.proto` file (**Protocol Buffers**), and it is a form of **RPC** (remote procedure call): calling a function that runs on another machine as if it were local.
- **SOAP** is a formal, notarised order form in XML with a long official contract (**WSDL**). Banks and governments still use it.
- **JSON-RPC** is shouting a function name and arguments across the pass, in JSON: `{"method":"orders.get","params":{"id":42}}`.
- **WebSockets** is an open phone line between table and kitchen where either side can speak at any time (**full-duplex**).
- **SSE** (server-sent events) is a radio broadcast from the kitchen: you only listen.
- A **webhook** is the restaurant calling your number when your table is ready, instead of you asking every five minutes.
- A **message broker** (Kafka, RabbitMQ, SQS) is the ticket rail: orders are pinned up and whichever cook is free takes the next one. Nobody waits for anybody.

Every style answers the same three questions: the **transport** (how bytes move, usually HTTP), the **contract** (how both sides agree on the shape, from "just docs" to a strict schema file), and the **interaction model**: **request/response** (client asks, server answers), **streaming** (a long-lived flow of messages), or **event push** (the server starts the conversation).

### Step by step: one task in four styles

The task: show order 42 with its item codes and the customer's name.

1. **REST.** The client calls `GET /v1/orders/42`. The server returns the whole order: id, status, items, a customer id of 7, totals, addresses, and more. The client only needed two things, so most of that is wasted (**over-fetching**). The customer's name is not there, so the client makes a second call, `GET /v1/customers/7` (**under-fetching**). Result: 2 round trips, extra bytes, but both responses are plain JSON you can read in a browser and cache.
2. **GraphQL.** The client sends one `POST /graphql` with the query `{ order(id:42){ items{sku} customer{name} } }`. The server runs a small function per field (a **resolver**) and returns exactly `{"order":{"items":[{"sku":"KB-1"}],"customer":{"name":"Asha"}}}`. Result: 1 round trip, no waste. The cost: every request is a `POST` to the same URL, so ordinary HTTP caching no longer helps.
3. **gRPC.** An internal service calls `Orders/GetOrderWithCustomer` with `{"id":42}`. The message travels as compact binary over HTTP/2, and both sides use code generated from the same `.proto` file, so a misspelled field fails at compile time. Result: fast and type-safe, but you cannot call it from a plain browser without a translation layer.
4. **JSON-RPC.** The client posts `{"jsonrpc":"2.0","method":"orders.get","params":{"id":42},"id":1}` and gets back `{"jsonrpc":"2.0","result":{...},"id":1}`. Result: dead simple, but every call is a `POST` that returns 200, so HTTP's built-in meaning (cacheable reads, status codes) is gone.

| Style | Round trips | Bytes wasted | Readable by eye | HTTP caching |
| --- | --- | --- | --- | --- |
| REST | 2 | Yes | Yes | Yes |
| GraphQL | 1 | No | Yes | Hard |
| gRPC | 1 | No | No (binary) | No |
| JSON-RPC | 1 or 2 | Depends on method | Yes | No |

Each style trades something away.

### When the server needs to speak first

Everything above is the client asking. Sometimes the server has news: an order shipped, a chat message arrived, an AI model produced the next word. Options, from simplest:

- **Polling**: the client asks again every few seconds. Wasteful but works everywhere, and often good enough.
- **SSE**: the client opens one normal HTTP request and the server keeps writing events into it. One way only, the browser reconnects automatically, and it is the common way LLM answers stream word by word.
- **WebSockets**: the HTTP connection is upgraded into a two-way pipe. Ideal for chat, games and collaborative editing, but each open connection is state the server must keep, so scaling and reconnecting are your job.
- **Webhooks**: between servers, the provider sends a `POST` to a URL you registered. Because anyone could post to that URL, you must check a **signature** (an HMAC, a code computed with a shared secret) and handle duplicates, because providers retry until you answer.
- **Message brokers**: producers publish events to a topic and any number of consumers read them later, even after downtime. **AsyncAPI** is a spec for documenting these, the way OpenAPI documents REST.

### The niche styles in one sentence each

- **tRPC**: a TypeScript library where the client imports the server's types directly, so calls are autocompleted; only works when you own both ends in TypeScript.
- **XML-RPC**: the 1998 ancestor of SOAP; you will meet it only in old systems.
- **OData**: REST plus a standard query language in the URL (`$filter`, `$select`, `$top`), used by Microsoft and SAP data tools.

Real systems mix styles: REST or GraphQL facing clients, gRPC between internal services, a broker for events, webhooks to partners and SSE for live screens.

### How you will use this

- Building a public API for outside developers: start with REST and an OpenAPI description; add webhooks for events.
- Web and mobile apps that each need different slices of related data: consider GraphQL, and add query depth and cost limits.
- Two internal services trading many calls with a strict contract: gRPC.
- A page that must update live: SSE if only the server talks, WebSockets if both do, plain polling if a few seconds of delay is fine.
- Integrating with a bank, insurer or government system that sends XML envelopes: that is SOAP; wrap it behind an adapter.
- Reading an AI tool protocol such as MCP or the Language Server Protocol: the messages are JSON-RPC 2.0.

## Core idea

Every API answers three questions:

1. **Transport**: how do bytes move (HTTP/1.1, HTTP/2, TCP, WebSocket, a message broker)?
2. **Contract**: how do client and server agree on the shape (OpenAPI, GraphQL schema, `.proto`, WSDL, AsyncAPI, TypeScript types, or just docs)?
3. **Interaction model**: **request/response** (client pulls), **streaming** (a long-lived flow), or **event push** (server initiates).

The styles below differ mainly on those three. This page is the map; follow the links for depth on each: [[backend/rest-api-design]], [[backend/graphql-grpc]], [[grpc-protobuf]], [[backend/websockets-realtime]] and [[backend/api-documentation-openapi]].

```mermaid
flowchart TD
  Q["What does the client need?"] --> A{"Server pushes data?"}
  A -->|"no, client asks"| B{"Public or third-party consumers?"}
  A -->|"yes"| P{"Direction and client type"}
  B -->|"yes"| R["REST (plus OpenAPI), or GraphQL for flexible reads"]
  B -->|"no, internal services"| G["gRPC, or REST/JSON-RPC for simplicity"]
  P -->|"server to browser, one way"| SSE["SSE"]
  P -->|"two way, low latency"| WS["WebSockets"]
  P -->|"server to server, occasional events"| WH["Webhooks"]
  P -->|"decoupled, durable, many consumers"| MQ["Message broker with AsyncAPI"]
```

### REST

**REST (Representational State Transfer)**, described by Roy Fielding (2000), models the system as **resources** identified by URLs and manipulated with standard HTTP verbs. Properties: stateless requests, uniform interface, cacheable responses, layered system. Real-world "REST" is usually **JSON over HTTP** with resource-oriented URLs (Richardson maturity levels 0 to 3; level 3, **HATEOAS** with hypermedia links, is rare).

```http
GET /v1/orders/42?expand=items HTTP/1.1
Host: api.example.com
Authorization: Bearer $TOKEN
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
ETag: "a1b2"
{"id":42,"status":"paid","items":[{"sku":"KB-1","qty":1}]}
```

- **Strengths**: simple, human-debuggable, works with browsers, HTTP caching and CDNs, huge tooling ecosystem (OpenAPI, Postman).
- **Weaknesses**: **over-fetching** (more fields than needed) and **under-fetching** (several round trips), versioning pain, no built-in streaming or typed contract unless you add OpenAPI.
- **Use when**: public APIs, CRUD-style resources, anything where HTTP caching and broad compatibility matter. Details of verbs, status codes, pagination and idempotency are in [[backend/rest-api-design]].

### GraphQL

**GraphQL** (Facebook, open-sourced 2015) exposes one endpoint (usually `POST /graphql`) with a strongly typed **schema**. The client sends a **query** describing exactly which fields it wants across related objects and gets back a JSON shape that mirrors it. Operations: **query** (read), **mutation** (write), **subscription** (push, typically over WebSocket). **Resolvers** on the server fetch each field.

```http
POST /graphql HTTP/1.1
Content-Type: application/json

{"query":"query($id:ID!){ order(id:$id){ status items{ sku qty } customer{ name } } }",
 "variables":{"id":"42"}}
```

- **Strengths**: client-chosen fields (no over/under-fetch), one round trip for nested data, self-documenting schema and introspection, great for varied clients (web, mobile).
- **Weaknesses**: **N+1 query** problem (fix with DataLoader batching), harder HTTP caching (everything is POST; use persisted queries and CDN rules), query cost and depth must be limited to prevent abuse, errors come as `200` with an `errors` array, file upload is awkward.
- **Use when**: many clients with different data needs, aggregating several backends (BFF or federation like Apollo Federation). See [[backend/graphql-grpc]].

### gRPC

Typed binary RPC over HTTP/2 using Protocol Buffers. Four call types (unary, server, client and bidirectional streaming), deadlines, generated clients in many languages. Full details in [[grpc-protobuf]].

```text
# grpcurl equivalent of calling GetOrder
grpcurl -d '{"id":"42"}' api.example.com:443 shop.v1.Orders/GetOrder
```

- **Strengths**: compact and fast, strict contract, streaming, polyglot codegen.
- **Weaknesses**: browser support needs gRPC-Web/Connect, binary is harder to debug, poor HTTP caching, requires HTTP/2-aware load balancing ([[proxies-load-balancers]]).
- **Use when**: internal microservice-to-microservice calls and streaming.

### SOAP

**SOAP (Simple Object Access Protocol)** wraps messages in an **XML envelope**, described by a **WSDL** (Web Services Description Language) contract, usually over HTTP POST (it can also use SMTP or JMS). The **WS-\*** family adds standards for security (WS-Security, signed and encrypted messages), reliable messaging, and transactions.

```xml
POST /OrderService HTTP/1.1
Content-Type: application/soap+xml; charset=utf-8

<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope">
  <soap:Body>
    <GetOrder xmlns="http://example.com/orders"><Id>42</Id></GetOrder>
  </soap:Body>
</soap:Envelope>
```

- **Strengths**: formal contract with strong tooling, message-level security and reliability standards, widely used in banking, insurance, telecom, government, ERP integrations.
- **Weaknesses**: verbose, heavy, steep learning curve, poor browser/JS ergonomics.
- **Use when**: integrating with existing enterprise systems that mandate it. Rarely chosen for new work.

### XML-RPC

**XML-RPC** (1998) is the simple ancestor of SOAP: a method name and parameters encoded as XML, sent in an HTTP POST.

```xml
<methodCall><methodName>orders.get</methodName>
  <params><param><value><int>42</int></value></param></params></methodCall>
```

Simple but limited types and no schema; still found in older systems (WordPress XML-RPC endpoint, which is often disabled for security reasons).

### JSON-RPC

**JSON-RPC 2.0** is a tiny spec for calling methods with JSON: `jsonrpc`, `method`, `params`, `id`. Supports **batch** requests (array) and **notifications** (no `id`, no response). Transport-agnostic (HTTP, WebSocket, stdio).

```json
{"jsonrpc":"2.0","method":"orders.get","params":{"id":42},"id":1}
{"jsonrpc":"2.0","result":{"status":"paid"},"id":1}
{"jsonrpc":"2.0","error":{"code":-32602,"message":"Invalid params"},"id":1}
```

- **Strengths**: minimal, easy to implement, bidirectional-friendly.
- **Weaknesses**: no schema or HTTP semantics (everything is POST/200), no standard auth.
- **Use when**: Ethereum node APIs, editor tooling (**LSP, Language Server Protocol**), and **MCP (Model Context Protocol)** all use JSON-RPC 2.0 messages; see [[ai-engineering/mcp]].

### tRPC

**tRPC** is a TypeScript library for end-to-end typed APIs without a schema file: you define procedures on the server and the client imports the router's **TypeScript types**, so calls are autocompleted and type-checked at compile time. Under the hood it is JSON over HTTP (queries as GET, mutations as POST) with batching.

```ts
// server
export const appRouter = router({
  order: publicProcedure.input(z.object({ id: z.string() })).query(({ input }) => db.order.find(input.id)),
});
// client (types flow from appRouter)
const order = await trpc.order.query({ id: "42" });
```

- **Strengths**: zero codegen, great developer experience in a TypeScript monorepo (Next.js).
- **Weaknesses**: only for TypeScript clients and servers, not a public API, tight coupling between client and server versions.
- **Use when**: full-stack TypeScript apps where you control both ends. Similar ideas: Next.js server actions ([[react/nextjs-server-actions]]).

### WebSockets

A **WebSocket** (RFC 6455) upgrades an HTTP connection (`Upgrade: websocket`) into a persistent, **full-duplex** channel where either side sends frames at any time. Messages are text or binary; the sub-protocol (JSON, Socket.IO, STOMP, GraphQL subscriptions) is up to you.

```text
GET /ws HTTP/1.1
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: <random base64>
Sec-WebSocket-Version: 13

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
```

- **Strengths**: low latency two-way messaging (chat, collaborative editing, games, trading UIs).
- **Weaknesses**: stateful connections are harder to scale and load balance, you must handle reconnection, heartbeats, back-pressure and auth yourself, proxies and some networks interfere.
- **Use when**: bidirectional real-time. See [[backend/websockets-realtime]], [[realtime/websockets-protocol]] and [[realtime/scaling-websockets]].

### Server-Sent Events (SSE)

**SSE** is a one-way stream from server to browser over a normal HTTP response (`Content-Type: text/event-stream`), with the browser `EventSource` API handling automatic reconnect and `Last-Event-ID` resume.

```text
GET /events HTTP/1.1
Accept: text/event-stream

HTTP/1.1 200 OK
Content-Type: text/event-stream

id: 7
event: order.updated
data: {"id":42,"status":"shipped"}

```

- **Strengths**: simple, works over HTTP/2/3 and proxies, built-in reconnect, ideal for notifications and live feeds, and LLM token streaming.
- **Weaknesses**: server-to-client only (use normal POSTs for the other way), text only, browsers limit connections per origin on HTTP/1.1 (about 6).
- **Use when**: dashboards, feeds, progress, AI streaming. See [[realtime/server-sent-events]].

### Webhooks

A **webhook** is a **reverse API**: instead of you polling a provider, the provider sends an HTTP POST to a URL you register when an event happens (payment succeeded, commit pushed).

```http
POST /hooks/payments HTTP/1.1
Content-Type: application/json
X-Signature: t=1733650000,v1=<hmac_sha256_hex>

{"type":"payment.succeeded","id":"evt_123","data":{"order":42}}
```

- **Strengths**: efficient, near real-time, simple HTTP.
- **Weaknesses**: you must expose a public endpoint, **verify the HMAC signature** and timestamp (reject replays), respond fast (2xx within seconds) and process **idempotently** because providers retry at-least-once, possibly out of order. See [[realtime/push-notifications-webhooks]] and [[system-design/idempotency-exactly-once]].
- **Use when**: server-to-server event notification across organisations.

### Message-based and async APIs (AsyncAPI)

Not every API is request/response. **Event-driven** systems communicate through **brokers** (Kafka, RabbitMQ, NATS, SNS/SQS, MQTT): producers publish messages to topics or queues, consumers subscribe. **AsyncAPI** is the OpenAPI-like specification for describing these: channels, messages, payload schemas, bindings for each protocol, and servers; tools generate docs and code.

```yaml
asyncapi: 3.0.0
info: { title: Orders events, version: 1.0.0 }
channels:
  orderCreated:
    address: orders.created
    messages:
      OrderCreated:
        payload: { type: object, properties: { id: { type: string } } }
operations:
  publishOrderCreated: { action: send, channel: { $ref: '#/channels/orderCreated' } }
```

- **Strengths**: decoupling, buffering, fan-out, replay, resilience to consumer downtime.
- **Weaknesses**: eventual consistency, ordering and duplicates to manage, operational complexity of a broker.
- **Use when**: internal event-driven architecture and integrations. See [[messaging/messaging-fundamentals]], [[messaging/event-driven-architecture]] and [[messaging/delivery-guarantees]].

### OData

**OData (Open Data Protocol, OASIS standard)** standardises REST-like data access with a uniform URL query language: `$filter`, `$select`, `$expand`, `$orderby`, `$top`, `$skip`, `$count`, plus a metadata document (`$metadata`) describing entities. Used by Microsoft Dynamics, SAP, Power BI and Office APIs.

```http
GET /odata/Orders?$filter=Status eq 'paid' and Total gt 100&$select=Id,Total&$expand=Items&$top=10
```

- **Strengths**: standardised filtering/paging for data-centric APIs, ready-made clients.
- **Weaknesses**: complex to implement fully, open-ended queries can be expensive and need safeguards.
- **Use when**: exposing tabular business data to tools like Excel or BI platforms.

### Other styles worth knowing

- **HATEOAS / hypermedia APIs** (HAL, JSON:API, Siren): responses carry links to next actions.
- **JSON:API** and **OpenAPI-first REST**: conventions on top of REST for relationships, filtering and errors.
- **RPC-over-HTTP APIs** such as Google-style `POST /v1/orders:cancel` (custom methods).
- **MQTT, AMQP, STOMP** as wire protocols for IoT and messaging ([[realtime/mqtt-iot]]).
- **WebTransport / WebRTC data channels** for low-latency client-server and peer-to-peer ([[realtime/webtransport]], [[realtime/webrtc]]).
- **Long polling** and **short polling** as fallbacks ([[realtime/polling-long-polling]]).

### Comparison table

| Style | Interaction | Format | Contract | Browser native | Cacheable | Streaming | Best for |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **REST** | Request/response | JSON (any) | OpenAPI (optional) | Yes | Yes (HTTP) | No (use SSE) | Public CRUD APIs |
| **GraphQL** | Request/response + subscriptions | JSON | Schema (required) | Yes | Hard | Subscriptions | Varied clients, aggregation |
| **gRPC** | RPC, 4 modes | Protobuf binary | `.proto` (required) | Via gRPC-Web | No | Yes, native | Internal microservices |
| **SOAP** | RPC | XML | WSDL (required) | Awkward | No | No | Enterprise integration |
| **XML-RPC** | RPC | XML | None | Awkward | No | No | Legacy |
| **JSON-RPC** | RPC | JSON | Informal | Yes | No | Via WebSocket | Tooling protocols, blockchains, MCP |
| **tRPC** | RPC | JSON | TypeScript types | Yes | Limited | Subscriptions | TS full-stack apps |
| **WebSockets** | Duplex stream | Any | Custom | Yes | No | Yes | Chat, games, collaboration |
| **SSE** | Server push | Text events | Custom | Yes (EventSource) | No | One-way | Feeds, notifications, LLM streaming |
| **Webhooks** | Event push | JSON | Docs / signature | n/a (server to server) | No | No | Cross-org events |
| **Async/AsyncAPI** | Pub/sub | Any (Avro, JSON, Protobuf) | AsyncAPI | No | No | Yes | Event-driven systems |
| **OData** | Request/response | JSON/XML | `$metadata` | Yes | Yes | No | Data-centric business APIs |

### How to choose

1. **Public or third-party developers?** REST with OpenAPI is the safest default; add webhooks for events.
2. **Many frontends with different data needs, or a BFF over several services?** GraphQL.
3. **Internal service-to-service, strict contracts, high throughput, streaming?** gRPC.
4. **Browser needs live updates?** SSE if one-way, WebSockets if two-way.
5. **TypeScript monorepo, you own both sides?** tRPC (or server actions).
6. **Decoupled, durable, many consumers?** A message broker, documented with AsyncAPI.
7. **Legacy partner mandates XML?** SOAP; keep it behind an adapter.

Styles combine: a typical system has a REST or GraphQL edge for clients, gRPC between services, a broker for events, webhooks to partners and SSE for live UI.

## Example

The same task, "get order 42 with its items and customer name", in four styles:

```bash
# REST: two calls (or one with ?expand), over-fetches fields
curl -s https://api.example.com/v1/orders/42
curl -s https://api.example.com/v1/customers/7

# GraphQL: one call, only the needed fields
curl -s https://api.example.com/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ order(id:42){ items{sku} customer{name} } }"}'
# {"data":{"order":{"items":[{"sku":"KB-1"}],"customer":{"name":"Asha"}}}}

# gRPC (via grpcurl): typed, binary on the wire
grpcurl -d '{"id":42}' api.example.com:443 shop.v1.Orders/GetOrderWithCustomer

# JSON-RPC
curl -s https://api.example.com/rpc -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"orders.get","params":{"id":42},"id":1}'
```

Receiving a webhook safely (Python, Flask style):

```python
import hmac, hashlib, os, time
from flask import Flask, request, abort

app = Flask(__name__)
SECRET = os.environ["WEBHOOK_SECRET"].encode()     # shared signing secret from env

@app.post("/hooks/payments")
def hook():
    ts = request.headers["X-Timestamp"]
    sig = request.headers["X-Signature"]
    if abs(time.time() - int(ts)) > 300:           # reject old messages (replay)
        abort(400)
    expected = hmac.new(SECRET, f"{ts}.".encode() + request.data, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig):     # constant-time compare
        abort(401)
    event = request.get_json()
    # enqueue for async processing; dedupe on event["id"] because delivery is at-least-once
    return "", 204
```

Browser SSE consumer:

```ts
const es = new EventSource("/events");              // auto-reconnects, sends Last-Event-ID
es.addEventListener("order.updated", (e) => {
  console.log(JSON.parse((e as MessageEvent).data)); // { id: 42, status: "shipped" }
});
```

## Pitfalls

- **Picking by hype**: GraphQL or gRPC for a simple internal CRUD service adds tooling cost without benefit.
- **Calling every JSON-over-HTTP API "REST"**: RPC-style endpoints (`POST /doThing`) are fine, but know the trade-offs (caching, idempotency semantics).
- **GraphQL without limits**: unbounded depth, aliases and batching enable expensive queries and DoS. Add depth/cost limits, persisted queries and pagination.
- **Webhooks without signature verification, replay protection or idempotency** are an attack surface and cause double processing.
- **WebSockets without heartbeats, reconnect and auth refresh** break silently on mobile networks and idle timeouts in proxies.
- **gRPC to browsers** without a translation layer simply does not work.
- **Ignoring versioning and compatibility**: decide how you evolve (additive changes, deprecation headers, schema checks) for every style ([[backend/api-security]] covers auth and abuse controls).
- **Streaming through buffering proxies** (SSE/WebSocket) silently breaks unless the proxy is configured accordingly ([[proxies-load-balancers]]).

> **Note:** "Real-time" is a spectrum. Polling every few seconds is often good enough and far simpler to operate than WebSockets; pick the simplest mechanism that meets the latency requirement.

## Revision questions

<details>
<summary>REST vs GraphQL vs gRPC: how do you choose?</summary>

REST for public, cacheable, resource-oriented APIs with the widest compatibility. GraphQL when many clients need different shapes of related data and you want to avoid over/under-fetching, accepting caching and query-cost complexity. gRPC for internal service-to-service calls needing strict typed contracts, performance and streaming. They are often combined: GraphQL or REST at the edge, gRPC inside.

</details>

<details>
<summary>What is the N+1 problem in GraphQL and how do you fix it?</summary>

A list query resolves a field per item and each item triggers its own database/service call (1 query for the list plus N for children). Fix with batching and per-request caching such as DataLoader, joins or look-ahead in resolvers, and by limiting query depth.

</details>

<details>
<summary>WebSockets vs SSE vs long polling: differences and when to use each?</summary>

WebSockets are full-duplex and binary-capable, ideal for chat, games and collaboration, but stateful and harder to scale. SSE is one-way server push over plain HTTP with auto-reconnect, great for notifications, feeds and LLM streaming. Long polling repeats HTTP requests held open until data arrives; it works everywhere and is a fallback. Prefer the simplest that fits.

</details>

<details>
<summary>How do you design a secure, reliable webhook receiver?</summary>

Verify an HMAC signature over the raw body plus a timestamp using a shared secret (constant-time compare), reject stale timestamps, respond quickly with 2xx and process asynchronously via a queue, deduplicate by event ID because providers deliver at least once and out of order, restrict by IP if the provider publishes ranges, and support secret rotation.

</details>

<details>
<summary>What is SOAP, and why is it still around?</summary>

SOAP is an XML-envelope RPC protocol with a WSDL contract and WS-* standards for security, reliable messaging and transactions. It persists in banking, telecom, government and ERP systems because of established contracts, tooling and compliance features, so engineers often wrap it behind modern adapters.

</details>

<details>
<summary>Where do JSON-RPC and OData fit?</summary>

JSON-RPC 2.0 is a minimal method-call protocol over any transport; it underlies Ethereum node APIs, the Language Server Protocol and MCP. OData standardises REST-like query operations (`$filter`, `$select`, `$expand`, paging) and metadata for data-centric APIs, popular in Microsoft and SAP ecosystems and BI tools.

</details>

## Related

- [[backend/rest-api-design]] for resources, verbs, status codes and pagination in depth
- [[backend/graphql-grpc]] for the GraphQL and gRPC overview
- [[grpc-protobuf]] for protobuf, streaming and deadlines
- [[backend/websockets-realtime]] for real-time transport choices
- [[http-evolution]] for the HTTP versions all these ride on
- [[messaging/messaging-fundamentals]] for brokers behind async APIs
- [[backend/api-documentation-openapi]] for describing REST APIs
- [[backend/api-security]] for authentication and abuse protection across API styles
