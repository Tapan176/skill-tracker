---
title: "GraphQL and gRPC"
summary: "Two alternatives to REST: GraphQL lets clients ask for exactly the fields they need from one typed schema, and gRPC gives fast, strongly typed service-to-service calls over HTTP/2 with Protocol Buffers. What each is, how it works, and when to pick which."
parent: rest-api-design
order: 10
level: intermediate
tags: [api]
updated: 2026-12-09
sources:
  - https://graphql.org/learn/
  - https://spec.graphql.org/
  - https://www.graphql-js.org/docs/
  - https://github.com/graphql/dataloader
  - https://grpc.io/docs/what-is-grpc/core-concepts/
  - https://grpc.io/docs/languages/python/quickstart/
  - https://protobuf.dev/programming-guides/proto3/
  - https://grpc.io/docs/guides/status-codes/
---

## TL;DR

**GraphQL** is a query language plus runtime: the server publishes one typed **schema**, and clients send a query naming exactly the fields they want, usually to a single `POST /graphql` endpoint. It shines for front ends that need flexible, nested data from many sources. **gRPC** is a remote procedure call framework: you define services and messages in a `.proto` file, generate client and server code, and calls travel as compact binary **Protocol Buffers** over HTTP/2. It shines for fast internal service-to-service traffic and streaming. REST remains the simplest default for public, cacheable APIs.

## Explained simply

### The problem, before any jargon

Most web APIs follow the REST style: many URLs, each returning a fixed bundle of JSON. That works well, but two annoyances keep coming up when a phone app builds a screen.

- The app asks for a user and gets 40 fields back when it shows only the name. That waste is **over-fetching**.
- The app needs a user, then their orders, then the product for each order. That is three or more separate requests, one after another. On a mobile network each round trip can cost 100 ms or more. Needing several trips for one screen is **under-fetching**.

Inside a company, a different problem appears. Dozens of back-end services call each other thousands of times a second. Sending wordy JSON text that each side must parse is slow, and the only "contract" between teams is often a wiki page that drifts out of date.

**GraphQL** was built for the first two problems. **gRPC** was built for the third. Neither replaces REST everywhere; they are tools for specific jobs.

### The picture to keep in your head

Imagine three ways to order food.

- **REST** is fixed counters: the sandwich counter hands you the full sandwich plate, the drinks counter the full drinks tray. Simple, predictable, and plates can be prepared in advance (that is **caching**). But you walk to several counters and get things you did not want.
- **GraphQL** is a waiter with a detailed menu. The menu is the **schema**: a typed list of everything you can ask for, such as "a User has a name, an email and a list of orders". You hand over one written order, the **query**, naming exactly the items you want. The waiter visits each kitchen station for you; each station is a **resolver**, a small server function that fetches the value of one field. You get back one tray arranged exactly like your order.
- **gRPC** is the intercom between kitchen stations. Everyone uses a fixed code sheet, the `.proto` file, written in **Protocol Buffers** (protobuf). "3, 7, 2" means "grill, burger, two". Messages are short binary codes instead of sentences, so they are fast to send and read. Calling another station feels like calling a local function; this style is a **remote procedure call** (RPC). A customer walking in off the street cannot use the intercom without a translator.

### Step by step: one screen, three ways

The screen shows "Asha: 2 x Mug". The data: user 42 is Asha, she has order 1, quantity 2, for product 7, a Mug priced 12.5. Assume each network round trip costs 100 ms.

**With REST:**

1. `GET /users/42` returns Asha's full record, including email and many fields the screen ignores (over-fetching). 100 ms.
2. `GET /users/42/orders` returns order 1 with `productId: 7`. Only now does the app know which product to ask for. 100 ms.
3. `GET /products/7` returns the product, including the price the screen does not show. 100 ms.

Three sequential trips, about 300 ms, plus unused data.

**With GraphQL:**

1. The app sends one request, usually `POST /graphql`, with this query:

```graphql
query UserOrders($id: ID!) {
  user(id: $id) { name orders { quantity product { name } } }
}
```

   `$id` is a **variable**, passed separately with the value `"42"`.
2. The server first **validates** the query against the schema. Asking for a field that does not exist (say `age`) is rejected before any code runs.
3. The engine calls resolvers: `Query.user` loads Asha, `User.orders` loads her orders, `Order.product` loads product 7.
4. It returns JSON shaped exactly like the query: `{"data": {"user": {"name": "Asha", "orders": [{"quantity": 2, "product": {"name": "Mug"}}]}}}`. No email, no price.

One trip, about 100 ms. The server still did three lookups, but they happened inside the data centre, not over the phone's slow link.

**With gRPC (between two back-end services):**

1. Both teams share `orders.proto`, which defines `message Order { int64 id = 1; string product = 2; int32 quantity = 3; }` and a **service** with a method `GetOrder`.
2. A tool generates code from that file: a client **stub** with a `GetOrder()` method, and a server base class to fill in.
3. The calling service writes `stub.GetOrder(GetOrderRequest(id=1), timeout=2)`. No URL, no JSON.
4. On the wire, the order travels as compact binary over HTTP/2, labelled by **field numbers** (1, 2, 3), not names. That is why it is small, and why you must never change or reuse a field number once it is live: old code would read the bytes as the wrong field.
5. The reply arrives as a typed `Order` object: `product` is "Mug", `quantity` is 2. If order 99 does not exist, the server returns the gRPC status `NOT_FOUND` rather than an HTTP 404.

### What GraphQL costs you

- **The N+1 problem.** If a query lists 50 orders and each order's product resolver runs its own database query, that is 1 query for the orders plus 50 for products. A tool called **DataLoader** collects all the product IDs requested at the same moment and fetches them in one query.
- **Expensive queries.** Clients choose what to ask for, so someone can ask for friends of friends of friends, ten levels deep. Servers need depth limits, cost limits and timeouts.
- **Caching is harder.** Most requests are `POST` to one URL, which ordinary web caches and CDNs do not store.
- **Errors look different.** A response can be HTTP 200 with an `errors` list inside, so clients must check for it.

### What gRPC costs you

- **Browsers cannot call it directly.** They need **gRPC-Web** or the **Connect** protocol through a proxy, or a REST gateway in front.
- **Every call needs a deadline.** gRPC carries a timeout with each call; without one, a stuck service can tie up callers forever.
- **The `.proto` file must be shared and versioned** across teams, since both sides compile against it.

In exchange you get streaming built in: besides one-request-one-response (**unary**), a server can stream many replies (order status: paid, packed, shipped), a client can stream many requests, or both can stream at once.

### How you will use this

- A public API for partners, simple create-read-update-delete, or responses that benefit from CDN caching: stay with REST.
- A mobile or web front end that needs varied, nested data from many back ends: GraphQL, with DataLoader and query limits from day one.
- High-volume calls between internal services, teams in several languages, or live streams of events: gRPC, with deadlines on every call.
- Many companies use all three: gRPC inside, a GraphQL or REST layer for their own apps, and REST for the public.

## Core idea

### Why not just REST?

REST works well, but two problems keep coming up:

- **Over-fetching**: an endpoint returns more data than the screen needs (`GET /users/42` sends 40 fields when you show 2).
- **Under-fetching**: one screen needs several round trips (`/users/42`, then `/users/42/orders`, then `/products/7` for each order). On a mobile network each round trip can cost 100 ms or more.

Between internal services, a third problem appears: JSON over HTTP/1.1 is relatively verbose and slow to parse, and the contract between services is often just documentation that drifts.

GraphQL attacks the first two, gRPC the third.

### GraphQL: the building blocks

GraphQL was created at Facebook in 2012 and open-sourced in 2015; it is now governed by the GraphQL Foundation. The key parts:

- **Schema**: the full type system of your API, written in **SDL** (Schema Definition Language). It is the contract.
- **Types**: **object types** with **fields** (`type User { id: ID! name: String! }`). `!` means **non-null**; `[Order!]!` is a non-null list of non-null orders. Built-in **scalars** are `Int`, `Float`, `String`, `Boolean` and `ID`.
- **Root operation types**: `Query` (reads), `Mutation` (writes) and `Subscription` (a stream of events, usually over WebSockets).
- **Operation**: the document a client sends, naming the fields it wants. The response mirrors its shape exactly.
- **Resolver**: a function on the server that produces the value of one field. The GraphQL engine walks the query and calls resolvers for each requested field.
- **Variables**: typed parameters passed separately from the query text (`query($id: ID!)`), so queries can be reused and cached.
- **Introspection**: clients can query the schema itself, which powers tools such as GraphiQL and code generators.

```mermaid
flowchart LR
    C["Client query: user(id) name, orders total"] --> G["POST /graphql"]
    G --> P[Parse and validate against schema]
    P --> E[Execute resolvers]
    E --> R1["Query.user resolver"]
    R1 --> DB[(Users DB)]
    E --> R2["User.orders resolver"]
    R2 --> OS[Orders service]
    E --> J["JSON shaped like the query"]
    J --> C
```

Responses are JSON with a `data` key and, if something went wrong, an `errors` array. A partial result (some fields resolved, some failed) is normal in GraphQL, and responses typically use HTTP status `200` even when `errors` is present, unlike REST.

### GraphQL trade-offs

| Strength | Cost |
| --- | --- |
| Clients fetch exactly what they need in one request | Server must protect itself from expensive queries (depth limits, cost analysis, timeouts) |
| Strongly typed schema, great tooling and codegen | HTTP caching is harder: most requests are `POST` to one URL (persisted queries with `GET` help) |
| Evolve without versions: add fields, mark old ones `@deprecated` | **N+1 problem**: naive resolvers make one database call per item; you need batching (DataLoader) |
| Aggregates many back ends behind one endpoint | Authorisation must be enforced per field or per object, not per URL |
| | Monitoring by URL is useless; you track by operation name |

The **N+1 problem**: to resolve `orders { product { name } }` for 50 orders, a naive `Order.product` resolver runs 50 separate queries (1 for orders + N for products). **DataLoader** collects all the keys requested in one tick of the event loop and calls a single batch function (`SELECT ... WHERE id IN (...)`).

### gRPC: the building blocks

**gRPC** (originally from Google, open-sourced in 2015, now a CNCF project) is an **RPC** (Remote Procedure Call) framework: calling a method on another machine looks like calling a local function.

- **Protocol Buffers (protobuf)**: a language-neutral way to define messages and serialise them into a compact binary format. You write a `.proto` file (syntax `proto3` in most projects; newer projects may use **editions**, introduced in 2024).
- **Field numbers**: every field has a number (`string name = 2;`). The binary format stores numbers, not names, which is why it is compact and why you must **never reuse or change** a field number once it is in use.
- **Service**: a set of methods with request and response message types.
- **Code generation**: `protoc` (or `buf`) generates a typed **stub** (client) and a **servicer** base class (server) for each language.
- **Transport**: HTTP/2, so many calls share one connection and both sides can stream.
- **Deadlines**: every call should carry a deadline (timeout); gRPC propagates it and cancels work when it expires.
- **Status codes**: gRPC has its own set (`OK`, `INVALID_ARGUMENT`, `NOT_FOUND`, `ALREADY_EXISTS`, `PERMISSION_DENIED`, `UNAUTHENTICATED`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`...), not HTTP status codes.

The four call types:

| Type | Shape | Example |
| --- | --- | --- |
| Unary | one request, one response | `GetOrder` |
| Server streaming | one request, many responses | Stream price updates for a symbol |
| Client streaming | many requests, one response | Upload sensor readings, get a summary |
| Bidirectional streaming | many both ways, independently | Chat, live collaboration |

```mermaid
sequenceDiagram
    participant C as Client stub
    participant S as Server
    C->>S: HTTP/2 POST /shop.OrderService/GetOrder, protobuf bytes
    S-->>C: headers, protobuf response, trailer grpc-status 0
    C->>S: POST /shop.OrderService/WatchOrder
    S-->>C: message: status paid
    S-->>C: message: status shipped
    S-->>C: trailer grpc-status 0
```

Browsers cannot speak native gRPC directly because they do not expose HTTP/2 trailers and framing to JavaScript. Use **gRPC-Web** (through a proxy such as Envoy) or the **Connect** protocol, or put a REST/JSON gateway in front.

### Comparing the three

| | REST | GraphQL | gRPC |
| --- | --- | --- | --- |
| Contract | OpenAPI (optional) | Schema (required) | `.proto` (required) |
| Payload | JSON (text) | JSON (text) | Protobuf (binary) |
| Endpoints | Many URLs | Usually one | One path per method |
| Transport | HTTP/1.1, 2 or 3 | HTTP (WebSocket for subscriptions) | HTTP/2 |
| HTTP caching | Excellent (`GET`, ETag, CDN) | Hard without persisted queries | None built in |
| Streaming | SSE or WebSocket separately | Subscriptions | Built in, four modes |
| Browser support | Native | Native | Needs gRPC-Web or Connect |
| Best at | Public APIs, simple CRUD, cache-heavy | Product front ends with varied data needs | Internal microservices, low latency, polyglot teams |

A common architecture uses all three: gRPC between internal services, a GraphQL or REST layer (sometimes called a **BFF**, Backend For Frontend) for apps, and REST for public partners.

## Example

### 1. A GraphQL schema and query in Node.js

Uses the reference implementation, `graphql` (graphql-js 16.x), with Node.js 20 or newer.

```bash
mkdir gql-demo && cd gql-demo && npm init -y && npm install graphql
```

```js
// schema.mjs  -  run with: node schema.mjs
import { buildSchema, graphql } from "graphql";

// SDL: the contract. "!" means non-null.
const schema = buildSchema(`
  type Product { id: ID!  name: String!  price: Float! }
  type Order   { id: ID!  quantity: Int!  product: Product! }
  type User    { id: ID!  name: String!  email: String!  orders: [Order!]! }
  type Query   { user(id: ID!): User }
`);

const products = { 7: { id: 7, name: "Mug", price: 12.5 } };
const orders = [{ id: 1, userId: 42, productId: 7, quantity: 2 }];
const users = { 42: { id: 42, name: "Asha", email: "asha@example.com" } };

// rootValue: resolvers for Query fields. Nested fields can be functions too.
const rootValue = {
  user: ({ id }) => {
    const u = users[id];
    if (!u) return null;
    return {
      ...u,
      orders: () =>
        orders
          .filter((o) => o.userId === u.id)
          .map((o) => ({ ...o, product: () => products[o.productId] })),
    };
  },
};

// The client asks only for what the screen needs: no email, no price.
const source = `
  query UserOrders($id: ID!) {
    user(id: $id) { name orders { quantity product { name } } }
  }
`;

const result = await graphql({ schema, source, rootValue, variableValues: { id: "42" } });
console.log(JSON.stringify(result, null, 2));

// Asking for a field that does not exist fails validation before any resolver runs.
const bad = await graphql({ schema, source: "{ user(id: 42) { age } }", rootValue });
console.log(bad.errors[0].message);
```

Expected output:

```text
{
  "data": {
    "user": {
      "name": "Asha",
      "orders": [
        {
          "quantity": 2,
          "product": {
            "name": "Mug"
          }
        }
      ]
    }
  }
}
Cannot query field "age" on type "User".
```

Note how the response has exactly the shape of the query. Over HTTP, a client would send `{"query": "...", "variables": {"id": "42"}}` as JSON to `POST /graphql`.

### 2. Fixing the N+1 problem with DataLoader

With many orders, `product` would be fetched once per order. DataLoader batches those lookups.

```bash
npm install dataloader
```

```js
// n-plus-one.mjs  -  run with: node n-plus-one.mjs
import DataLoader from "dataloader";

let dbCalls = 0;
// Pretend database: one call returns many products by ID (like SELECT ... WHERE id IN (...))
async function fetchProductsByIds(ids) {
  dbCalls++;
  console.log("SQL: SELECT * FROM products WHERE id IN (" + ids.join(", ") + ")");
  return ids.map((id) => ({ id, name: "Product " + id })); // must return in the same order as ids
}

const orders = [1, 2, 3, 4, 5].map((n) => ({ id: n, productId: (n % 3) + 1 }));

// Naive resolver: one query per order
dbCalls = 0;
await Promise.all(orders.map((o) => fetchProductsByIds([o.productId])));
console.log("naive calls:", dbCalls);

// DataLoader: loads requested in the same tick are batched and de-duplicated
const productLoader = new DataLoader(fetchProductsByIds);
dbCalls = 0;
const products = await Promise.all(orders.map((o) => productLoader.load(o.productId)));
console.log("batched calls:", dbCalls, "->", products.map((p) => p.name).join(", "));
```

Expected output:

```text
SQL: SELECT * FROM products WHERE id IN (2)
SQL: SELECT * FROM products WHERE id IN (3)
SQL: SELECT * FROM products WHERE id IN (1)
SQL: SELECT * FROM products WHERE id IN (2)
SQL: SELECT * FROM products WHERE id IN (3)
naive calls: 5
SQL: SELECT * FROM products WHERE id IN (2, 3, 1)
batched calls: 1 -> Product 2, Product 3, Product 1, Product 2, Product 3
```

In a real GraphQL server, create a new DataLoader **per request** (put it in the context object) so cached results never leak between users.

### 3. A gRPC service in Python, unary and server streaming

Uses `grpcio` and `grpcio-tools` (1.6x/1.7x series) with Python 3.10 or newer.

```bash
pip install grpcio grpcio-tools
```

```protobuf
// orders.proto
syntax = "proto3";
package shop;

service OrderService {
  rpc GetOrder (GetOrderRequest) returns (Order);                 // unary
  rpc WatchOrder (GetOrderRequest) returns (stream OrderEvent);   // server streaming
}

message GetOrderRequest { int64 id = 1; }
message Order {
  int64 id = 1;          // field numbers identify fields on the wire: never reuse them
  string product = 2;
  int32 quantity = 3;
}
message OrderEvent { int64 order_id = 1; string status = 2; }
```

```bash
# Generates orders_pb2.py (messages) and orders_pb2_grpc.py (stub and servicer)
python -m grpc_tools.protoc -I. --python_out=. --grpc_python_out=. orders.proto
```

```python
# server.py  -  run with: python server.py
import time
from concurrent import futures
import grpc
import orders_pb2, orders_pb2_grpc

ORDERS = {1: orders_pb2.Order(id=1, product="Mug", quantity=2)}

class OrderService(orders_pb2_grpc.OrderServiceServicer):
    def GetOrder(self, request, context):
        order = ORDERS.get(request.id)
        if order is None:
            # gRPC status code instead of HTTP 404
            context.abort(grpc.StatusCode.NOT_FOUND, f"order {request.id} not found")
        return order

    def WatchOrder(self, request, context):
        for status in ["paid", "packed", "shipped"]:
            yield orders_pb2.OrderEvent(order_id=request.id, status=status)  # one stream message
            time.sleep(0.5)

server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
orders_pb2_grpc.add_OrderServiceServicer_to_server(OrderService(), server)
server.add_insecure_port("[::]:50051")   # use TLS credentials in production
server.start()
print("listening on 50051")
server.wait_for_termination()
```

```python
# client.py  -  run with: python client.py (while server.py runs)
import grpc
import orders_pb2, orders_pb2_grpc

with grpc.insecure_channel("localhost:50051") as channel:
    stub = orders_pb2_grpc.OrderServiceStub(channel)

    order = stub.GetOrder(orders_pb2.GetOrderRequest(id=1), timeout=2)  # always set a deadline
    print("unary:", order.product, order.quantity)

    for event in stub.WatchOrder(orders_pb2.GetOrderRequest(id=1), timeout=5):
        print("stream:", event.status)

    try:
        stub.GetOrder(orders_pb2.GetOrderRequest(id=99), timeout=2)
    except grpc.RpcError as err:
        print("error:", err.code(), err.details())
```

Expected output from the client:

```text
unary: Mug 2
stream: paid
stream: packed
stream: shipped
error: StatusCode.NOT_FOUND order 99 not found
```

The client never builds a URL or parses JSON: the generated stub turns method calls into HTTP/2 requests with binary protobuf bodies, and the types come straight from `orders.proto`. Share that file (or a schema registry such as Buf) between teams so both sides always compile against the same contract.

## Pitfalls

- **Choosing GraphQL or gRPC because it is fashionable.** For a small CRUD API or a public API that benefits from HTTP caching, REST is simpler. Pick GraphQL for varied front-end data needs and gRPC for high-volume internal calls or streaming.
- **Unbounded GraphQL queries.** A malicious or careless query like `friends { friends { friends { ... } } }` can explode in cost. Add depth and complexity limits, pagination on list fields, timeouts, and consider allowing only **persisted queries** (pre-registered by your own clients) in production.
- **Ignoring N+1 in resolvers.** Each nested list multiplies database calls. Use DataLoader (or your library's equivalent), created per request.
- **Auth only at the endpoint in GraphQL.** With one `/graphql` URL, checking auth "per route" protects nothing. Enforce authorisation in resolvers or a business layer, per object and field.
- **Changing protobuf field numbers or types.** Old clients will decode garbage or lose data. Only add new fields with new numbers; mark removed ones as `reserved` so they are never reused.
- **No deadlines on gRPC calls.** Without a timeout, a stuck downstream service ties up threads forever and failures cascade. Always set deadlines and handle `DEADLINE_EXCEEDED`.
- **Expecting browsers to call gRPC directly.** They cannot use native gRPC. Plan for gRPC-Web, Connect or a REST/JSON gateway from the start.
- **Treating HTTP 200 as success in GraphQL.** A GraphQL response can be `200` with an `errors` array. Clients and monitoring must check `errors`.

> **Note:** All three styles are just contracts over HTTP. Decide based on who the client is (browser, mobile, internal service, partner), what it needs (flexible data, caching, speed, streaming), and what your team can operate well.

## Revision questions

<details>
<summary>What are over-fetching and under-fetching, and how does GraphQL address them?</summary>

Over-fetching is getting more fields than you need; under-fetching is needing several requests to assemble one screen. In GraphQL the client lists exactly the fields and nested relations it needs in one query, so the server returns precisely that shape in one round trip.

</details>

<details>
<summary>Why are protobuf field numbers important, and what happens if you change one in a live system?</summary>

The binary format identifies each field by its number, not its name. If you change or reuse a number, old and new code interpret the same bytes as different fields, causing silent data corruption or loss. Add new numbers and mark retired ones `reserved`.

</details>

<details>
<summary>Explain the N+1 problem in GraphQL and how DataLoader solves it.</summary>

Resolving a list of N items, each with a nested field, can trigger 1 query for the list plus N queries for the nested field. DataLoader collects all keys requested during one tick, de-duplicates them and calls a single batch function, turning N queries into one `WHERE id IN (...)` query.

</details>

<details>
<summary>What are the four gRPC call types? Give a use case for bidirectional streaming.</summary>

Unary, server streaming, client streaming and bidirectional streaming. Bidirectional streaming suits chat, multiplayer game state or live collaboration, where both sides send messages independently over one long-lived call.

</details>

<details>
<summary>What would happen to your CDN cache hit rate if you moved a public product catalogue from REST GET endpoints to GraphQL POST queries?</summary>

It would likely collapse: CDNs cache `GET` responses keyed by URL, and GraphQL `POST` requests to one URL are not cached by default. You would need persisted queries sent as `GET` with stable IDs, or a GraphQL-aware cache, to get it back.

</details>

<details>
<summary>Practical: add a server-streaming method to orders.proto that streams all orders for a customer.</summary>

Add `message ListCustomerOrdersRequest { int64 customer_id = 1; }` and, inside the service, `rpc ListCustomerOrders (ListCustomerOrdersRequest) returns (stream Order);`. Regenerate code with `grpc_tools.protoc`, then implement it in the servicer as a generator that `yield`s each `Order`.

</details>

## Related

- [[rest-api-design]]
- [[websockets-realtime]]
- [[http-fundamentals]]
- [[architecture-styles]]
- [[api-security]]
- [[golang/http-servers-go]]
