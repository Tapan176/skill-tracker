---
title: "gRPC in Go"
summary: "Define services with Protocol Buffers, generate Go code with buf or protoc, and build unary and streaming RPCs, interceptors, deadlines and status codes with grpc-go, plus a short look at grpc-gateway for REST."
parent: http-servers-go
order: 40
level: intermediate
tags: [golang, grpc, protobuf, backend]
updated: 2026-12-09
sources:
  - https://grpc.io/docs/languages/go/quickstart/
  - https://grpc.io/docs/guides/status-codes/
  - https://grpc.io/docs/guides/deadlines/
  - https://protobuf.dev/programming-guides/proto3/
  - https://buf.build/docs/
  - https://github.com/grpc-ecosystem/grpc-gateway
---

## TL;DR

**gRPC** is a framework for calling functions on another machine as if they were local. You describe the API once in a `.proto` file using **Protocol Buffers**, generate Go client and server code with `buf generate` (or `protoc`), then implement the generated interface. It runs over HTTP/2, supports four call shapes (unary and three kinds of streaming), carries **deadlines** and rich **status codes**, and lets you add cross-cutting logic with **interceptors**. Use **grpc-gateway** when you also need a REST and JSON front.

## Explained simply

### The problem, before any jargon

Two services in your system need to talk: an orders service wants to ask a users service "who is user 7?". With a typical JSON-over-HTTP API, each team writes its own idea of the URL, the JSON field names and the client code by hand. Then someone renames `userName` to `name`, the other side keeps sending the old field, and nothing complains until production breaks. On top of that, JSON is bulky text, and a new connection or request setup for every call adds up when services make thousands of calls a second.

**gRPC** fixes this by making a remote call look like calling an ordinary Go function. Both sides agree on one schema file, the computer generates the client and server code from it, and a mismatch becomes a compile error instead of an outage.

### The picture to keep in your head

Picture two companies that trade using a **standard printed order form**.

- The template for the form is the **`.proto` file**, written in **Protocol Buffers** (protobuf), a schema language. A **message** is one form layout, such as `SayHelloRequest` with a field `name`. A **service** is the list of things you can order, and each item on that list is an **RPC** (remote procedure call), such as `SayHello`.
- Every box on the form has a number printed next to it, the **field number** (`string name = 1;`). On the wire only the number is sent, never the name. So you may rename a box freely, but you must never give an old number a new meaning, or old and new forms will be misread.
- Both companies print their forms from the same template. That is **code generation**: a tool (**buf**, or Google's older **protoc**) reads the `.proto` and writes Go files for you. One file holds the message structs; the other holds a **client stub** (a Go object whose methods send the call) and a **server interface** (the methods you must implement).
- Filled-in forms travel in a compact shorthand, the protobuf **binary format**, much smaller than JSON.
- The companies keep one phone line open instead of redialling for every order: gRPC runs on **HTTP/2**, which carries many calls at once over a single connection and supports **streaming** (a running conversation instead of one letter and one reply).
- Each form says "I need an answer by 3 p.m.": the **deadline**. If the supplier has to ask its own suppliers, it passes that same time along.
- Replies come back with a standard stamp, a **status code** such as `OK`, `NotFound`, `InvalidArgument` or `Unavailable` (gRPC's own list, not HTTP numbers).
- The mailroom staff who log, check identity and time every form passing through are **interceptors**: gRPC's version of middleware.

### Step by step: one call, with and without enough time

The service has one method, `SayHello`. The server rejects an empty name with `InvalidArgument`, and otherwise takes about 200 ms before answering with "Hello, " plus the name. A logging interceptor prints every call.

1. **Write the schema.** In `greeter.proto`: a `SayHelloRequest` with `string name = 1`, a `SayHelloResponse` with `string message = 1`, and `service GreeterService { rpc SayHello(...) returns (...); }`.
2. **Generate code.** Run `buf generate`. You get `greeter.pb.go` (structs with getters like `GetName()`) and `greeter_grpc.pb.go` (the `GreeterServiceClient` and `GreeterServiceServer` interfaces, plus an `UnimplementedGreeterServiceServer` to embed so that adding methods later does not break your server).
3. **Implement and start the server.** Your `server` struct gets a `SayHello(ctx, req)` method. You register it and listen on `localhost:50051`, with the logging interceptor chained in.
4. **Create a client once.** `grpc.NewClient("localhost:50051", ...)` returns a connection that actually connects on the first call and is safe to share across goroutines.
5. **Call with a 1-second deadline.** You create a `context.Context` with a 1 s timeout and call `c.SayHello(ctx, &SayHelloRequest{Name: "Ada"})`. Here is what happens:

| moment | client | server |
| --- | --- | --- |
| 0 ms | sends request, "time left: 1 s" travels in a header | interceptor starts a timer, handler begins |
| 200 ms | | handler returns "Hello, Ada" |
| ~201 ms | receives `Hello, Ada`, error is `nil` | interceptor logs `code=OK took=201ms` |

6. **Call with a 50 ms deadline.** Same request, but the context times out after 50 ms.

| moment | client | server |
| --- | --- | --- |
| 0 ms | sends request, "time left: 50 ms" | handler begins its 200 ms of work |
| 50 ms | gives up, error code `DeadlineExceeded` | its `ctx` is cancelled; the handler notices `ctx.Done()` and stops |
| ~51 ms | | interceptor logs `code=Canceled took=51ms` |

   Note the two sides see different codes: the client says "I ran out of time", the server says "the caller went away". Both mean the same thing.
7. **Call with an empty name.** The handler returns `status.Error(codes.InvalidArgument, "name must not be empty")`. The client reads it with `status.FromError(err)` and gets the code and message back. Had the handler returned a plain `errors.New`, the client would only see `Unknown`.

### The four call shapes

- **Unary**: one request, one response. Most calls.
- **Server streaming**: one request, many responses (a countdown, a large download). The server sends messages and returns `nil` to finish.
- **Client streaming**: many requests, one response (uploading numbers 1, 2, 3, 4 and getting back a total of 10). The client calls `CloseAndRecv()` to say "that is all".
- **Bidirectional streaming**: both sides send whenever they like (chat). The receiver knows the other side is done when `Recv()` returns `io.EOF`.

### Rules that keep you out of trouble

- Always set a deadline on client calls; the default is to wait forever.
- Pass the incoming `ctx` into any calls the server makes, so the deadline flows through the whole chain.
- Convert errors to status codes, ideally in one interceptor.
- Never reuse or renumber a field; add new numbers and mark removed ones `reserved`. `buf breaking` checks this for you.
- In proto3, a plain number or string field cannot tell "not set" from zero or empty. Mark it `optional` when that difference matters.
- Create one client connection at startup and reuse it.

### Where gRPC does not fit on its own

Browsers cannot call gRPC directly, and you cannot poke it with plain `curl`. When you also need a REST and JSON front door, **grpc-gateway** generates a proxy from annotations in the same `.proto`, so one service serves both internal gRPC callers and outside REST callers.

### When you will meet this

- Service-to-service calls inside a backend, especially in Go and Kubernetes-heavy shops.
- Any repo with a `proto/` folder, `buf.yaml`, or files ending in `.pb.go`.
- Streaming needs: live updates, uploads, long-running feeds.
- Error dashboards that group by codes like `Unavailable` or `DeadlineExceeded`.
- Interview questions on schema evolution, deadlines and retries.

## Core idea

### What problem gRPC solves

With a JSON REST API, both sides hand-write URL paths, JSON shapes and client code, and drift apart silently. With gRPC the contract is a single schema file and both sides are **generated** from it, so a field rename that breaks a caller is a compile error, not a 3 a.m. incident. The wire format is compact binary, and HTTP/2 gives multiplexing of many calls over one connection and native streaming. The price is that browsers cannot call it directly (without gRPC-Web or a gateway) and you cannot test it with plain `curl`.

### Protocol Buffers

**Protocol Buffers** ("protobuf") is the schema language and binary format. A **message** is a typed record; each field has a name, a type and a **field number**. The number, not the name, identifies the field on the wire, so you can rename fields freely but must never reuse or change a number.

```proto
syntax = "proto3";
package greeter.v1;
option go_package = "example.com/greeter/gen/greeter/v1;greeterv1";

message SayHelloRequest { string name = 1; }
message SayHelloResponse { string message = 1; }

service GreeterService {
  rpc SayHello(SayHelloRequest) returns (SayHelloResponse);
}
```

Useful facts about proto3: scalar fields have no "unset" state (they read as `0`, `""`, `false`), so use `optional` or wrapper messages when you must tell absent from zero; `repeated` makes a list; `map<string, int32>` makes a map; `oneof` allows exactly one of several fields; enums should start with a `_UNSPECIFIED = 0` value. Evolve schemas by only **adding** new fields with new numbers, and mark removed ones `reserved`.

### Code generation: buf and protoc

Generating code needs a compiler plus two Go plugins: **`protoc-gen-go`** (messages) and **`protoc-gen-go-grpc`** (client and server stubs). You can drive them with Google's `protoc` binary, or with **buf**, a modern tool that adds linting, formatting and breaking-change detection and needs no manual include paths. Most new projects use buf.

| Task | protoc | buf |
| --- | --- | --- |
| Install plugins | `go install google.golang.org/protobuf/cmd/protoc-gen-go@latest` and `google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest` | same plugins |
| Generate | `protoc --go_out=. --go-grpc_out=. x.proto` | `buf generate` |
| Lint | none | `buf lint` |
| Detect breaking changes | none | `buf breaking --against .git#branch=main` |

Generation produces two files per proto: `x.pb.go` (message structs with getters like `GetName()`) and `x_grpc.pb.go` (the `GreeterServiceClient` interface, the `GreeterServiceServer` interface, `RegisterGreeterServiceServer`, and an `UnimplementedGreeterServiceServer` struct you embed so adding RPCs later does not break old servers). Commit the generated code or generate in CI, but be consistent.

### The four RPC shapes

| Kind | Proto | Meaning | Use for |
| --- | --- | --- | --- |
| **Unary** | `rpc A(Req) returns (Res)` | one request, one response | most calls |
| **Server streaming** | `rpc A(Req) returns (stream Res)` | one request, many responses | feeds, large downloads |
| **Client streaming** | `rpc A(stream Req) returns (Res)` | many requests, one response | uploads, batching |
| **Bidirectional streaming** | `rpc A(stream Req) returns (stream Res)` | both sides stream independently | chat, live sync |

A stream ends when the sender stops: the client calls `CloseSend()` (or `CloseAndRecv()`), and the server ends by returning from the handler (`nil` means status `OK`). On the receiving side, `Recv()` returns `io.EOF` when the peer is done.

### Deadlines and cancellation

A **deadline** is the point in time by which a call must finish. In Go it is simply a `context.Context` with a timeout ([[context]]): `ctx, cancel := context.WithTimeout(ctx, 2*time.Second)`. gRPC sends the remaining time to the server in a header, so the server's `ctx` is cancelled too, and when a server calls another service with that `ctx` the deadline propagates through the whole chain. **Always set a deadline** on client calls; the default is unlimited. A call that runs out of time fails with `codes.DeadlineExceeded`. If the client cancels, the server sees `ctx.Err()` and should stop work.

### Status codes and errors

A gRPC error carries a **status code** (a fixed enum, not HTTP numbers) plus a message. Create them with `status.Error(codes.NotFound, "user 7")` or `status.Errorf`. Read them with `status.Code(err)` or `status.FromError(err)`. Returning a plain `errors.New` becomes `codes.Unknown`, which hides your intent, so always convert.

| Code | Use when |
| --- | --- |
| `InvalidArgument` | Caller sent bad input (like HTTP 400) |
| `NotFound` | Entity does not exist (404) |
| `AlreadyExists` | Create conflicts (409) |
| `PermissionDenied` | Authenticated but not allowed (403) |
| `Unauthenticated` | Missing or invalid credentials (401) |
| `ResourceExhausted` | Quota or rate limit hit (429) |
| `FailedPrecondition` | State forbids the operation (not retryable as is) |
| `DeadlineExceeded` | Time ran out (504) |
| `Unavailable` | Transient failure, safe to retry (503) |
| `Internal` | Bug on the server (500) |
| `Unimplemented` | RPC not supported (501) |
| `Canceled` | The caller cancelled |

For structured details (field-level validation errors), use `status.New(...).WithDetails(...)` with messages from the `errdetails` package.

### Interceptors

An **interceptor** is gRPC's middleware ([[web-frameworks-go]] shows the HTTP version). There are four kinds: unary and stream, on the server and on the client. A server unary interceptor has this shape:

```go
func(ctx context.Context, req any, info *grpc.UnaryServerInfo, handler grpc.UnaryHandler) (any, error)
```

Call `handler(ctx, req)` to proceed. Register with `grpc.NewServer(grpc.ChainUnaryInterceptor(a, b))` and `grpc.ChainStreamInterceptor(...)`; on clients use `grpc.WithChainUnaryInterceptor`. Typical uses: logging ([[logging-slog]]), metrics, authentication via **metadata** (the gRPC equivalent of headers, read with `metadata.FromIncomingContext(ctx)`), panic recovery, and retries. The `grpc-ecosystem/go-grpc-middleware` module ships ready-made ones.

### Client connections

Use `grpc.NewClient(target, opts...)` (gRPC-Go 1.63 and later). It replaces the deprecated `grpc.Dial` and `DialContext`, and unlike them it does **not** connect immediately: the connection is established on the first RPC. One `*grpc.ClientConn` is safe for concurrent use and should be created once and reused; it handles reconnection and load balancing. For local development use `insecure.NewCredentials()`; in production use TLS (`credentials.NewClientTLSFromCert`) or mTLS.

### grpc-gateway, briefly

**grpc-gateway** (`github.com/grpc-ecosystem/grpc-gateway/v2`) is a plugin that reads `google.api.http` annotations in your proto and generates a **reverse proxy** exposing the same service as REST and JSON:

```proto
rpc SayHello(SayHelloRequest) returns (SayHelloResponse) {
  option (google.api.http) = { post: "/v1/hello" body: "*" };
}
```

You then serve both: gRPC for internal clients and REST for browsers and third parties. Alternatives include **ConnectRPC** (`connectrpc.com/connect`), which speaks gRPC, gRPC-Web and plain JSON-over-HTTP from one handler and works with `net/http`.

### The shape of a call

```mermaid
sequenceDiagram
  participant C as Client stub
  participant I as Interceptors
  participant S as Server handler
  C->>I: SayHello with ctx deadline 2s
  I->>S: handler(ctx, req)
  S-->>I: response or status error
  I-->>C: response plus trailers
```

```mermaid
flowchart LR
  P["greeter.proto"] -->|"buf generate"| G1["greeter.pb.go<br/>messages"]
  P -->|"buf generate"| G2["greeter_grpc.pb.go<br/>client and server"]
  G2 --> SV["your server implements<br/>GreeterServiceServer"]
  G2 --> CL["your client calls<br/>GreeterServiceClient"]
```

## Example

All three examples share one project. Layout:

```text
greeter/
  go.mod
  buf.yaml
  buf.gen.yaml
  proto/greeter/v1/greeter.proto
  server/main.go
  client/main.go
```

### 1. Schema, generation and a unary RPC

`proto/greeter/v1/greeter.proto` (the full service with all four shapes; the Go code below uses all four):

```proto
syntax = "proto3";

package greeter.v1;

option go_package = "example.com/greeter/gen/greeter/v1;greeterv1";

service GreeterService {
  rpc SayHello(SayHelloRequest) returns (SayHelloResponse);
  rpc Countdown(CountdownRequest) returns (stream CountdownResponse);
  rpc Sum(stream SumRequest) returns (SumResponse);
  rpc Chat(stream ChatRequest) returns (stream ChatResponse);
}

message SayHelloRequest { string name = 1; }
message SayHelloResponse { string message = 1; }
message CountdownRequest { int32 from = 1; }
message CountdownResponse { int32 value = 1; }
message SumRequest { int64 value = 1; }
message SumResponse { int64 total = 1; }
message ChatRequest { string text = 1; }
message ChatResponse { string text = 1; }
```

`buf.yaml` and `buf.gen.yaml`:

```yaml
# buf.yaml
version: v2
modules:
  - path: proto
lint:
  use:
    - STANDARD
```

```yaml
# buf.gen.yaml
version: v2
plugins:
  - local: protoc-gen-go
    out: gen
    opt: paths=source_relative
  - local: protoc-gen-go-grpc
    out: gen
    opt: paths=source_relative
```

Install tools and generate:

```bash
go install github.com/bufbuild/buf/cmd/buf@latest
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
buf lint && buf generate     # writes gen/greeter/v1/greeter.pb.go and greeter_grpc.pb.go
go mod tidy                  # pulls google.golang.org/grpc and protobuf
```

The unary server method, using `status` for errors and `ctx` for cancellation:

```go
type server struct {
	greeterv1.UnimplementedGreeterServiceServer // embed for forward compatibility
}

func (s *server) SayHello(ctx context.Context, req *greeterv1.SayHelloRequest) (*greeterv1.SayHelloResponse, error) {
	if strings.TrimSpace(req.GetName()) == "" {
		return nil, status.Error(codes.InvalidArgument, "name must not be empty")
	}
	select {
	case <-time.After(200 * time.Millisecond): // simulate work
	case <-ctx.Done(): // caller deadline or cancel
		return nil, status.FromContextError(ctx.Err()).Err()
	}
	return &greeterv1.SayHelloResponse{Message: "Hello, " + req.GetName()}, nil
}

func main() {
	lis, _ := net.Listen("tcp", "localhost:50051")
	s := grpc.NewServer(grpc.ChainUnaryInterceptor(logging)) // logging is defined in Example 3
	greeterv1.RegisterGreeterServiceServer(s, &server{})
	log.Fatal(s.Serve(lis))
}
```

The client:

```go
conn, err := grpc.NewClient("localhost:50051",
	grpc.WithTransportCredentials(insecure.NewCredentials())) // dev only
if err != nil { log.Fatal(err) }
defer conn.Close()
c := greeterv1.NewGreeterServiceClient(conn)

ctx, cancel := context.WithTimeout(context.Background(), time.Second) // always set a deadline
defer cancel()
r, err := c.SayHello(ctx, &greeterv1.SayHelloRequest{Name: "Ada"})
fmt.Println(r.GetMessage(), err)
```

Output:

```text
Hello, Ada <nil>
```

### 2. Streaming: server, client and bidirectional

```go
// Server streaming: send many responses, then return nil to end with OK.
func (s *server) Countdown(req *greeterv1.CountdownRequest,
	stream grpc.ServerStreamingServer[greeterv1.CountdownResponse]) error {
	for i := req.GetFrom(); i > 0; i-- {
		if err := stream.Send(&greeterv1.CountdownResponse{Value: i}); err != nil {
			return err // the client went away
		}
	}
	return nil
}

// Client streaming: receive until io.EOF, then reply once.
func (s *server) Sum(stream grpc.ClientStreamingServer[greeterv1.SumRequest, greeterv1.SumResponse]) error {
	var total int64
	for {
		msg, err := stream.Recv()
		if err == io.EOF { // the client called CloseAndRecv
			return stream.SendAndClose(&greeterv1.SumResponse{Total: total})
		}
		if err != nil {
			return err
		}
		total += msg.GetValue()
	}
}
```

The generic stream types such as `grpc.ServerStreamingServer[T]` come from recent `protoc-gen-go-grpc` versions (1.4 and later, with gRPC-Go 1.64+); older generated code uses names like `GreeterService_CountdownServer`. Client side:

```go
stream, err := c.Countdown(context.Background(), &greeterv1.CountdownRequest{From: 3})
if err != nil { log.Fatal(err) }
for {
	m, err := stream.Recv()
	if err == io.EOF { break } // server finished
	if err != nil { log.Fatal(err) }
	fmt.Println("tick", m.GetValue())
}

sum, _ := c.Sum(context.Background())
for _, v := range []int64{1, 2, 3, 4} {
	sum.Send(&greeterv1.SumRequest{Value: v})
}
res, err := sum.CloseAndRecv() // signals end of input and waits for the reply
fmt.Println("total", res.GetTotal(), err)
```

Output:

```text
tick 3
tick 2
tick 1
total 10 <nil>
```

The bidirectional `Chat` handler is a loop that calls `Recv()` and `Send()`; run the two directions in separate goroutines if they are independent ([[goroutines-and-channels]]).

### 3. Interceptor, deadline and status handling

Server side logging interceptor:

```go
func logging(ctx context.Context, req any, info *grpc.UnaryServerInfo,
	handler grpc.UnaryHandler) (any, error) {
	start := time.Now()
	resp, err := handler(ctx, req) // run the real method
	log.Printf("method=%s code=%s took=%v", info.FullMethod, status.Code(err),
		time.Since(start).Round(time.Millisecond))
	return resp, err
}
```

Client side, a too-short deadline and a bad argument:

```go
// 50ms deadline against a handler that needs 200ms.
ctx2, cancel2 := context.WithTimeout(context.Background(), 50*time.Millisecond)
defer cancel2()
_, err = c.SayHello(ctx2, &greeterv1.SayHelloRequest{Name: "Ada"})
fmt.Println("short deadline:", status.Code(err))

// Empty name triggers InvalidArgument on the server.
_, err = c.SayHello(context.Background(), &greeterv1.SayHelloRequest{})
if st, ok := status.FromError(err); ok && st.Code() == codes.InvalidArgument {
	fmt.Println("invalid:", st.Message())
}
```

Client output, then the server log lines:

```text
short deadline: DeadlineExceeded
invalid: name must not be empty
```

```text
method=/greeter.v1.GreeterService/SayHello code=OK took=201ms
method=/greeter.v1.GreeterService/SayHello code=InvalidArgument took=0s
method=/greeter.v1.GreeterService/SayHello code=Canceled took=51ms
```

Note the server sees the timed-out call as `Canceled` (the client abandoned the stream) while the client sees `DeadlineExceeded`. Dashboards should treat both as "caller gave up", not as a server bug.

## Pitfalls

- **Reusing or renumbering field numbers.** It silently corrupts data between old and new binaries. Add new numbers, `reserved` the old ones, and run `buf breaking` in CI.
- **No deadline on client calls.** A hung server then hangs your goroutine forever. Wrap every call in `context.WithTimeout` and pass the context into downstream calls so the deadline propagates.
- **Returning plain errors from handlers.** They become `Unknown`. Return `status.Error(codes.X, msg)` and map domain errors to codes in one place, ideally an interceptor.
- **Using deprecated `grpc.Dial`.** New code should use `grpc.NewClient`, which connects lazily and defaults to the `dns` resolver. Remember `Dial` defaulted to `passthrough`, so addresses may need an explicit scheme such as `passthrough:///host:port` when migrating.
- **Creating a connection per request.** A `ClientConn` is heavyweight and concurrency safe. Create one at startup and share it.
- **Treating zero values as "missing".** proto3 cannot tell `0` from unset for plain scalars. Use `optional` fields, wrapper types or field masks for partial updates.
- **Forgetting to end streams.** A client that never calls `CloseSend` or `CloseAndRecv`, or a handler that never returns, leaks the stream. Always cancel the stream context when done.
- **Mixing insecure credentials into production.** `insecure.NewCredentials()` sends everything in clear text. Use TLS, and load balancers must support HTTP/2.

> **Note:** gRPC reflection (`reflection.Register(s)`) lets tools such as `grpcurl` and Postman discover and call your service without the proto file. Enable it in development, and think twice before leaving it on in production.

## Revision questions

<details>
<summary>Why do protobuf field numbers matter, and what are the rules for changing a schema?</summary>

The binary format identifies fields by number, not name. You may rename fields, but must never change or reuse a number for a different meaning. Add new fields with new numbers and mark deleted ones `reserved`, so old and new programs stay compatible.

</details>

<details>
<summary>What are the four kinds of gRPC call?</summary>

Unary (one request, one response), server streaming (one request, many responses), client streaming (many requests, one response), and bidirectional streaming (both sides send streams independently). Streams end when the sender closes (`CloseSend` or handler return), and `Recv` reports `io.EOF`.

</details>

<details>
<summary>How do deadlines work in gRPC and why should you always set one?</summary>

A Go `context` with a timeout is passed to the call, its remaining time travels to the server in a header, and the server's context is cancelled when it expires, even for downstream calls that reuse the context. Without a deadline a call can wait forever on a stuck server. Expiry yields `codes.DeadlineExceeded`.

</details>

<details>
<summary>What does a handler return so the client sees NotFound, and what happens if it returns errors.New?</summary>

Return `status.Error(codes.NotFound, "message")`. A plain error is converted to `codes.Unknown`, which loses the meaning, so wrap or map errors to status codes explicitly.

</details>

<details>
<summary>What is an interceptor and how do you register several?</summary>

An interceptor wraps RPC handling like HTTP middleware, for logging, auth, metrics or recovery. Unary and stream variants exist for both server and client. Register chains with `grpc.ChainUnaryInterceptor` and `grpc.ChainStreamInterceptor` on the server, or `grpc.WithChainUnaryInterceptor` on the client.

</details>

<details>
<summary>Why use buf rather than raw protoc, and when would you add grpc-gateway?</summary>

buf bundles dependency management, linting, formatting and breaking-change detection with a simple `buf generate`, whereas `protoc` needs manually managed include paths and plugins. Add grpc-gateway when you also need REST and JSON access, for example for browsers or external partners, generated from `google.api.http` annotations on the same service.

</details>

## Related

- [[http-servers-go]] for the HTTP side of Go services
- [[web-frameworks-go]] for REST frameworks and middleware compared with interceptors
- [[json-encoding-go]] for JSON payloads when you expose a REST gateway
- [[context]] for deadlines and cancellation
- [[goroutines-and-channels]] for running bidirectional stream directions concurrently
- [[error-handling-go]] for wrapping and inspecting errors
- [[backend/rest-api-design]] for REST design, the alternative style
