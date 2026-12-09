---
title: "gRPC and Protocol Buffers"
summary: "How gRPC works: proto3 schemas, code generation, the four RPC types, HTTP/2 framing, deadlines, status codes, metadata, interceptors, load balancing, gRPC-Web and when to choose it over REST."
parent: null
order: 100
level: intermediate
tags: [networking, grpc, protobuf, api]
updated: 2026-12-09
sources:
  - https://grpc.io/docs/what-is-grpc/core-concepts/
  - https://protobuf.dev/programming-guides/proto3/
  - https://protobuf.dev/programming-guides/encoding/
  - https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md
  - https://grpc.io/docs/guides/status-codes/
  - https://grpc.io/docs/guides/deadlines/
---

## TL;DR

**gRPC** is an RPC framework from Google: you describe services and messages in a `.proto` file, a compiler generates typed client and server code in many languages, and calls travel over **HTTP/2** with **Protocol Buffers** (compact binary) as the default encoding. It supports unary calls plus three streaming modes, built-in deadlines, cancellation and rich status codes. It shines for service-to-service traffic; browsers need gRPC-Web, and REST remains simpler for public APIs.

## Explained simply

### The problem, before any jargon

Two programs on different machines need to talk. The usual way is a REST API: the client builds a URL, sends JSON text, and the server parses it. That works, but it has friction. Nothing forces the client and server to agree on what the JSON looks like, so a renamed field breaks things only at runtime. JSON is also bulky and slow to parse, and every language needs hand-written code to build the requests.

An **RPC (remote procedure call)** makes a call to another machine look like a normal function call: `product = client.GetProduct(id)`. **gRPC** is Google's open-source RPC system. It fixes the friction with one idea: write the contract once in a small file, and let a tool generate the client and server code for every language from that one file.

### The picture to keep in your head

Imagine two offices that speak different languages.

- Instead of free-form letters (JSON), they agree on a **printed form with numbered boxes**. That form is the `.proto` file, written in **Protocol Buffers** (protobuf). Box 1 is the product id, box 2 the name, box 3 the price.
- Each office owns a **rubber-stamp machine** that fills in and reads the form correctly. That is **code generation**: the tool turns the form into classes and a **stub** (a local object whose methods secretly call the remote office).
- The filled form is sent as a compact code (binary), not prose. Only the box numbers and values travel, not the labels.
- All calls share **one phone line** (one HTTP/2 connection) that carries many conversations at once.
- Every call has a **stopwatch** (a deadline), and the line ends with a **status slip** (`grpc-status`) saying whether it worked.

Where it breaks: unlike a form, binary data is not readable by eye, so you need tools like `grpcurl` to look at it.

### Step by step: what 7 bytes mean

Take this schema and a message with `id = "p1"` and `price_cents = 1500`.

```proto
message Product {
  string id = 1;
  string name = 2;
  int64 price_cents = 3;
}
```

On the wire, each field is a **tag** (the field number combined with a wire type) followed by its value:

1. `id` is field 1, a length-delimited type. Tag byte: `0x0A`. Then the length `0x02`, then the two characters `p` and `1` (`0x70 0x31`). That is 4 bytes.
2. `name` is empty, which is the default value, so proto3 sends nothing for it.
3. `price_cents` is field 3, a **varint** type. Tag byte: `0x18`. The value 1500 does not fit in 7 bits, so a varint splits it into 7-bit groups, lowest first, setting the top bit of every byte except the last to say "more follows". 1500 becomes `0xDC 0x0B`. That is 3 bytes with the tag.

Total: 7 bytes. The same data as JSON, `{"id":"p1","price_cents":1500}`, is 30 bytes. The field names never travel, only numbers, which is why you can rename a field freely but must **never reuse or renumber** a deployed field number.

### How a call travels

gRPC runs on HTTP/2. Each call is one HTTP/2 **stream**, always a `POST` to `/<package>.<Service>/<Method>`, for example `/shop.v1.Catalog/GetProduct`.

1. The client sends headers (including a timeout as `grpc-timeout`) and then the request message, with a 5-byte prefix saying "compressed or not" and the message length.
2. The server answers with headers (HTTP status 200), then the response message.
3. Last, it sends **trailers** (headers that come after the body) with `grpc-status` and `grpc-message`.

The HTTP status is almost always 200 even when the call failed. The real result is `grpc-status`, so a proxy that drops trailers breaks gRPC.

### The four call shapes

- **Unary**: one request, one response. The normal case.
- **Server streaming**: one request, many responses (a feed, big result sets).
- **Client streaming**: many requests, one response (uploading in chunks).
- **Bidirectional streaming**: both sides send independently (chat).

### Deadlines and status codes

A **deadline** is the time by which a call must finish. Set one on every call, because the default is infinite, and pass it along so downstream calls share the same budget. Expiry gives `DEADLINE_EXCEEDED`. gRPC has its own 17 status codes; the useful starting set is `OK`, `INVALID_ARGUMENT` (bad input), `NOT_FOUND`, `PERMISSION_DENIED`, `UNAVAILABLE` (transient, retry with backoff) and `INTERNAL` (server bug). Retry only idempotent calls or `UNAVAILABLE`.

### Why load balancers surprise people

Because gRPC keeps one long-lived connection and sends many calls over it, a plain TCP (layer 4) load balancer picks a server once per connection. One client then sends every call to one server. Use client-side balancing or a proxy that understands HTTP/2 and balances per call.

### How to spot it

- A `.proto` file with `message` and `service` blocks: that is the contract.
- Generated files named like `*_pb2.py` or `*.pb.go`: do not edit them.
- Port numbers like 50051 and `grpcurl` in runbooks.
- Browser clients failing: browsers cannot read HTTP/2 trailers, so you need gRPC-Web, Connect, or a REST gateway.
- Public API for outside developers: REST is usually the simpler choice; gRPC shines between your own services.

## Core idea

An **RPC (remote procedure call)** makes a call to another machine look like a local function call: `user = client.GetUser(id)`. The idea is old (Sun RPC, CORBA, Thrift); gRPC is a modern, open-source version built on HTTP/2. This page goes deeper than [[backend/graphql-grpc]]; read that first for the REST vs GraphQL vs gRPC overview, and [[api-styles]] for every style side by side.

### Protocol Buffers

**Protocol Buffers (protobuf)** is the interface definition language (IDL) and binary serialization format. You write a schema:

```proto
syntax = "proto3";
package shop.v1;

message Product {
  string id = 1;            // field number 1
  string name = 2;
  int64 price_cents = 3;
  repeated string tags = 4; // a list
  optional string note = 5; // explicit presence
}
```

Key facts:

- Each field has a **field number** (the `= 1`). On the wire, a field is identified by its number and a **wire type**, not its name. This makes messages small and lets you rename fields freely, but **never reuse or renumber a field** once deployed.
- **Varint** encoding stores small integers in few bytes (7 bits per byte). So `price_cents = 1500` costs 2 bytes for the value plus 1 byte for the tag. Fields with default values (0, empty string, false) are simply not sent in proto3.
- Scalar types: `int32/int64`, `uint32/uint64`, `sint32/sint64` (ZigZag, efficient for negatives), `fixed32/fixed64`, `float/double`, `bool`, `string` (UTF-8), `bytes`.
- Composite: nested `message`, `enum` (first value must be 0), `repeated` (list), `map<K,V>`, `oneof` (at most one of several fields set), and well-known types such as `google.protobuf.Timestamp`, `Duration`, `Any`, `Empty`, `FieldMask`.
- **Presence**: in proto3 a plain scalar cannot distinguish "0" from "not set". Use `optional` (supported again since protobuf 3.15) or wrapper types when that matters.
- **Schema evolution rules**: you can add new fields (old readers skip unknown fields), remove fields (mark the number `reserved` so it is never reused), and rename. You must not change a field's number or incompatibly change its type. This is why protobuf suits services deployed independently.

Size illustration: the JSON `{"id":"p1","price_cents":1500}` is 30 bytes; the protobuf encoding of the same data is about 10 bytes (illustrative, depends on data). Binary is also faster to parse, but it is not human-readable, so you need tooling (`grpcurl`, `buf`) to debug.

### A service definition and code generation

```proto
service Catalog {
  rpc GetProduct(GetProductRequest) returns (Product);                         // unary
  rpc ListProducts(ListProductsRequest) returns (stream Product);              // server streaming
  rpc UploadPrices(stream PriceUpdate) returns (UploadSummary);                // client streaming
  rpc Chat(stream ChatMessage) returns (stream ChatMessage);                   // bidirectional
}
```

The **protoc** compiler (or the friendlier **buf** CLI) with a language plugin generates:

- message classes with getters/setters and serializers,
- a **client stub** (an object whose methods call the remote service),
- a **server base class or interface** you implement.

Because both sides generate code from the same file, the contract is enforced at compile time: change a field type and every consumer fails to build. Supported languages include Go, Java, Kotlin, C++, C#, Python, Node.js, Ruby, PHP, Dart, Swift and Rust (community and official crates).

### The four RPC types

| Type | Shape | Use it for | Example |
| --- | --- | --- | --- |
| **Unary** | 1 request, 1 response | Normal request/response | `GetProduct` |
| **Server streaming** | 1 request, many responses | Large result sets, feeds, progress, subscriptions | Stream search results, watch a config |
| **Client streaming** | Many requests, 1 response | Uploads, batched telemetry, aggregations | Upload a file in chunks, send metrics |
| **Bidirectional streaming** | Both sides send independent streams | Chat, interactive sessions, real-time sync | Chat, collaborative tools, voice transcription |

In bidirectional streaming the two directions are independent: the server may reply after every message, after the client finishes, or any pattern in between. Ordering is preserved inside each stream.

### How it travels: HTTP/2 underneath

gRPC maps calls onto [[http2]]:

```mermaid
sequenceDiagram
  participant C as Client stub
  participant S as Server
  C->>S: HEADERS (POST /shop.v1.Catalog/GetProduct, content-type application/grpc, grpc-timeout 2S)
  C->>S: DATA (5-byte prefix plus protobuf message), END_STREAM
  S-->>C: HEADERS (200, content-type application/grpc)
  S-->>C: DATA (length-prefixed protobuf message)
  S-->>C: HEADERS trailers (grpc-status 0, grpc-message)
```

- Each RPC is one HTTP/2 **stream**, always a `POST` to `/<package>.<Service>/<Method>`. Many RPCs are **multiplexed** over one TCP connection, avoiding head-of-line blocking at the HTTP layer (TCP-level blocking remains, see [[tcp]] and [[http3-quic]]).
- Each message is framed as a 1-byte **compressed flag** plus a 4-byte **length** followed by the protobuf bytes, so streams can carry many messages.
- The final status is sent in HTTP/2 **trailers** (headers sent after the body), `grpc-status` and `grpc-message`. The HTTP status is almost always 200 even when the RPC failed; check `grpc-status`.
- HTTP/2 **flow control** and the transport's keepalive pings give back-pressure and dead-connection detection.
- gRPC normally runs over [[tls]] (with ALPN `h2`), and supports mutual TLS and token credentials. Plaintext HTTP/2 (h2c) is used inside trusted networks and in tests.

### Deadlines, cancellation and retries

A **deadline** is an absolute time by which the call must finish; clients usually set a **timeout** that becomes the `grpc-timeout` header. The deadline propagates: a server that calls other services should pass the context so the whole chain shares the budget. When it expires the call fails with `DEADLINE_EXCEEDED` and the server is told to cancel. Always set deadlines; the default is infinite. See [[backend/resilience-patterns]] for timeouts, retries and circuit breakers.

**Cancellation** is cooperative: when the client cancels (or the deadline passes), the server's context is cancelled and the handler should stop work.

**Retries** are configured with a **service config** (JSON): max attempts, backoff, retryable status codes. Only retry **idempotent** methods or codes like `UNAVAILABLE`. gRPC also supports **hedging** (send a second attempt if the first is slow), and has a retry throttling budget.

### Status codes

gRPC has its own 17 status codes (not HTTP codes). Important ones:

| Code | Meaning | HTTP analogue | Retry? |
| --- | --- | --- | --- |
| `OK` (0) | Success | 200 | n/a |
| `CANCELLED` (1) | Caller cancelled | 499 | no |
| `INVALID_ARGUMENT` (3) | Bad input regardless of state | 400 | no |
| `DEADLINE_EXCEEDED` (4) | Timed out | 504 | maybe (idempotent) |
| `NOT_FOUND` (5) | Resource missing | 404 | no |
| `ALREADY_EXISTS` (6) | Create conflict | 409 | no |
| `PERMISSION_DENIED` (7) | Authenticated but not allowed | 403 | no |
| `RESOURCE_EXHAUSTED` (8) | Quota or rate limit | 429 | with backoff |
| `FAILED_PRECONDITION` (9) | System not in required state | 400 | no, fix state first |
| `ABORTED` (10) | Concurrency conflict | 409 | retry the transaction |
| `UNIMPLEMENTED` (12) | Method not supported | 501 | no |
| `INTERNAL` (13) | Server bug | 500 | no |
| `UNAVAILABLE` (14) | Transient failure, try again | 503 | yes, with backoff |
| `UNAUTHENTICATED` (16) | Missing or bad credentials | 401 | no |

Rich error details use the `google.rpc.Status` model with typed detail messages (for example `BadRequest` listing invalid fields), sent in the `grpc-status-details-bin` trailer.

### Metadata, interceptors and auth

**Metadata** is key/value pairs sent as HTTP/2 headers (auth tokens, trace IDs). Keys ending in `-bin` carry binary values. **Interceptors** (middleware) wrap calls on client or server for logging, auth, metrics, tracing ([[devops/opentelemetry]]) and retries. Typical auth: TLS client certs, or a bearer token in `authorization` metadata.

### Discovery and load balancing

gRPC connections are **long-lived** and multiplexed, which breaks naive **L4** load balancing: a TCP load balancer picks a backend per connection, so one client may send all its calls to a single server. Solutions:

- **Client-side load balancing**: the client resolves several addresses (DNS, xDS) and round-robins calls across them (`round_robin`, `pick_first`, weighted policies).
- **L7 proxy** that understands HTTP/2 (Envoy, NGINX with `grpc_pass`, HAProxy, cloud ALBs): balances per RPC. See [[proxies-load-balancers]].
- **Lookaside / xDS**: a control plane (Istio, Envoy, Traffic Director) pushes endpoint and policy data; gRPC clients can speak xDS directly ("proxyless" mesh). See [[devops/service-mesh]].
- In Kubernetes, a ClusterIP Service is L4, so use a headless Service plus client-side balancing, or a mesh. See [[devops/kubernetes-networking-storage]].

### gRPC in browsers

Browsers do not expose HTTP/2 frames or trailers to JavaScript, so a normal gRPC client cannot run in a page. Options:

- **gRPC-Web**: a slightly modified wire protocol (trailers encoded in the body) with a proxy (Envoy filter, or built-in support in some servers) that translates to gRPC. Supports unary and server streaming, not client or bidirectional streaming.
- **Connect (connectrpc.com)** by Buf: a protocol that serves gRPC, gRPC-Web and a simple JSON-over-HTTP form from the same handlers, so `curl` and browsers work directly.
- **gRPC-Gateway** (Go) or Envoy's **gRPC-JSON transcoder**: generate a REST/JSON facade from annotations in the `.proto` file, so one service exposes both.
- Use WebSockets or SSE if you need streaming to browsers without a proxy (see [[backend/websockets-realtime]]).

### gRPC vs REST

| Aspect | gRPC | REST over JSON |
| --- | --- | --- |
| Contract | Required `.proto`, generated code | Optional (OpenAPI) |
| Encoding | Binary protobuf (compact, fast) | Text JSON |
| Transport | HTTP/2 only | HTTP/1.1, 2 or 3 |
| Streaming | Native, 4 modes | Awkward (SSE, WebSockets) |
| Browser support | Needs gRPC-Web/Connect | Native |
| Debugging | Needs `grpcurl`, reflection | `curl`, browser |
| Caching | Hard (POST, binary) | HTTP caching, CDNs |
| Evolution | Field numbers, reserved | Versioned URLs, additive JSON |
| Best for | Internal microservices, polyglot, low latency, streaming | Public APIs, simple CRUD, browser clients |

For the design side of REST see [[backend/rest-api-design]].

## Example

### A Go-style workflow end to end

`catalog.proto` (abbreviated):

```proto
syntax = "proto3";
package shop.v1;
option go_package = "example.com/shop/gen/shopv1";

message GetProductRequest { string id = 1; }
message Product { string id = 1; string name = 2; int64 price_cents = 3; }

service Catalog {
  rpc GetProduct(GetProductRequest) returns (Product);
}
```

Generate code with `buf` (`buf.gen.yaml` lists the plugins) or `protoc`:

```bash
buf generate
# or: protoc --go_out=. --go-grpc_out=. catalog.proto
```

Python server and client using `grpcio` (stubs generated by `python -m grpc_tools.protoc`):

```python
# server.py
import grpc
from concurrent import futures
import catalog_pb2, catalog_pb2_grpc

class Catalog(catalog_pb2_grpc.CatalogServicer):
    def GetProduct(self, request, context):
        if request.id != "p1":
            context.abort(grpc.StatusCode.NOT_FOUND, "no such product")  # sets grpc-status 5
        return catalog_pb2.Product(id="p1", name="Keyboard", price_cents=4999)

server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
catalog_pb2_grpc.add_CatalogServicer_to_server(Catalog(), server)
server.add_insecure_port("[::]:50051")   # plaintext for local dev only
server.start()
server.wait_for_termination()
```

```python
# client.py
import grpc, catalog_pb2, catalog_pb2_grpc

with grpc.insecure_channel("localhost:50051") as channel:   # use secure_channel + TLS in production
    stub = catalog_pb2_grpc.CatalogStub(channel)
    try:
        product = stub.GetProduct(catalog_pb2.GetProductRequest(id="p1"), timeout=2.0)  # 2 s deadline
        print(product.name)   # Keyboard
    except grpc.RpcError as e:
        print(e.code(), e.details())   # StatusCode.NOT_FOUND no such product
```

### Debugging with grpcurl

```bash
# List services via server reflection (enable reflection only in dev/staging)
grpcurl -plaintext localhost:50051 list
# shop.v1.Catalog
# grpc.reflection.v1.ServerReflection

# Call a unary method with a JSON body
grpcurl -plaintext -d '{"id":"p1"}' localhost:50051 shop.v1.Catalog/GetProduct
# {
#   "id": "p1",
#   "name": "Keyboard",
#   "priceCents": "4999"
# }
```

Note `int64` shows as a string in JSON mapping, because JavaScript numbers lose precision above 2^53.

### Server streaming in TypeScript (Node, @grpc/grpc-js)

```ts
// client side: consume a stream of products
const call = client.listProducts({ category: "keyboards" });
call.on("data", (p: Product) => console.log(p.name));  // fires per message
call.on("error", (e) => console.error(e.code, e.details));
call.on("end", () => console.log("done"));
call.cancel(); // optional: tell the server to stop early
```

## Pitfalls

- **Reusing or renumbering field numbers** corrupts data between versions. Use `reserved` for removed fields and never change types incompatibly.
- **No deadline**: a hung downstream holds threads and connections forever. Set one on every call and propagate it.
- **L4 load balancing** pins a client to one server because of connection reuse. Use client-side balancing or an HTTP/2-aware L7 proxy.
- **Treating HTTP 200 as success**: the real result is `grpc-status` in the trailers; proxies that drop trailers break gRPC.
- **Huge messages**: default max receive size is 4 MB in most libraries. Stream large payloads in chunks instead of raising the limit.
- **Retrying non-idempotent calls** after `DEADLINE_EXCEEDED` can double-charge. Use idempotency keys (see [[system-design/idempotency-exactly-once]]).
- **Leaving server reflection on in production** exposes your API surface.
- **Choosing gRPC for a public API** forces every consumer to adopt protobuf tooling; offer REST/JSON via a gateway if you have outside developers.

> **Note:** Proto3 JSON mapping uses `lowerCamelCase` field names and prints `int64` as strings. Do not assume your REST gateway output matches the field names in the `.proto` file.

## Revision questions

<details>
<summary>Why is gRPC faster than REST over JSON? Is it always?</summary>

Binary protobuf is smaller and cheaper to parse than JSON, HTTP/2 multiplexes many calls on one connection with header compression (HPACK), and generated code avoids reflection. It is not always dramatically faster: for small payloads over fast networks the difference is small, and network latency or the database usually dominates. The bigger wins are typed contracts and streaming.

</details>

<details>
<summary>What are the four kinds of gRPC call and when do you use each?</summary>

Unary (one request, one response, the default), server streaming (feeds, large results, progress updates), client streaming (uploads, batched metrics, final aggregate response) and bidirectional streaming (chat, interactive sessions, real-time sync). All run as a single HTTP/2 stream.

</details>

<details>
<summary>How do you evolve a protobuf schema without breaking old clients and servers?</summary>

Add new fields with new numbers (old code ignores unknown fields), never change a field's number or wire-incompatible type, and `reserve` the numbers and names of deleted fields. Treat missing fields as defaults. Use `buf breaking` in CI to detect incompatible changes.

</details>

<details>
<summary>Why does gRPC need special load balancing in Kubernetes?</summary>

A normal Kubernetes Service balances TCP connections (L4), and gRPC reuses one long-lived HTTP/2 connection for many calls, so all calls from a client land on one pod. Use a headless Service with client-side round robin, an L7 proxy like Envoy that balances per request, or a service mesh/xDS.

</details>

<details>
<summary>How does a deadline differ from a timeout, and how should it propagate?</summary>

A timeout is a duration; a deadline is the absolute time the whole operation must finish. gRPC converts the client's timeout to a deadline, sends the remaining time as `grpc-timeout`, and servers pass the context to downstream calls so each hop sees the shrinking budget and work is cancelled when it expires.

</details>

<details>
<summary>Browsers cannot call gRPC directly. What are your options?</summary>

Use gRPC-Web with an Envoy/proxy translating to gRPC (unary and server streaming only), use Connect which speaks gRPC-Web and JSON on the same server, expose a REST/JSON gateway (gRPC-Gateway or Envoy transcoding), or use WebSockets/SSE for streaming.

</details>

## Related

- [[backend/graphql-grpc]] for the REST vs GraphQL vs gRPC overview
- [[api-styles]] for every API style compared, with an example request each
- [[http2]] for streams, multiplexing, HPACK and flow control that gRPC builds on
- [[proxies-load-balancers]] for L7 balancing of gRPC traffic
- [[tls]] for securing gRPC channels and mTLS
- [[golang/grpc-go]] for building gRPC services in Go
- [[backend/resilience-patterns]] for retries, timeouts and circuit breakers around RPC calls
