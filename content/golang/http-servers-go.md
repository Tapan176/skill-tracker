---
title: "HTTP servers in Go"
summary: "Building web servers with only the standard library: the Handler interface, ServeMux routing with methods and path wildcards (Go 1.22+), middleware, reading and writing JSON, server timeouts and graceful shutdown."
parent: null
order: 70
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/net/http
  - https://go.dev/blog/routing-enhancements
  - https://pkg.go.dev/net/http#ServeMux
  - https://pkg.go.dev/net/http#Server.Shutdown
  - https://pkg.go.dev/encoding/json
  - https://pkg.go.dev/os/signal#NotifyContext
  - https://go.dev/doc/tutorial/web-service-gin
---

## TL;DR

Go's `net/http` package is production-grade on its own. Anything with a `ServeHTTP(w, r)` method is a **handler**; a `ServeMux` routes requests to handlers, and since Go 1.22 it understands methods and path wildcards like `GET /users/{id}`. **Middleware** is a function that wraps a handler to add logging, auth or recovery. Decode JSON with `json.NewDecoder(r.Body)`, encode with `json.NewEncoder(w)`. In production, always set server **timeouts** and use `Server.Shutdown` for **graceful shutdown**.

## Explained simply

### The problem, before any jargon

A web server's job sounds simple: wait for requests like "GET /users/42", work out which piece of your code should answer, run it, and send back a response. In practice several things have to be right at once. Thousands of requests may arrive at the same moment. Some code (logging, login checks) should run for every request, not be copied into each endpoint. A slow or hostile client must not be able to tie up the server forever. And when you deploy a new version, people halfway through a request should not get cut off.

Many languages need a framework for this. Go's standard library package `net/http` covers all of it: a common shape for request-handling code, a router, a pattern for shared steps, JSON helpers, timeouts and a clean shutdown.

### The picture to keep in your head

Think of a restaurant.

- The building with its front door is the **server** (`http.Server`). It listens on an address like `:8080` and accepts guests (connections).
- The host at the door reads each guest's request ("GET /users/42") and walks them to the right waiter. That is the **router**, called a **mux** (short for multiplexer); Go's is `http.ServeMux`.
- Each waiter knows how to serve one kind of order. That is a **handler**: anything with a method `ServeHTTP(w, r)`. `r` (the `*http.Request`) is the order slip: method, path, headers, body. `w` (the `http.ResponseWriter`) is the tray you put the answer on: headers, a **status code** such as 200 OK or 404 Not Found, and the body.
- Every guest gets their own waiter at the same time. Go runs **each request in its own goroutine** (a lightweight concurrent function), so handlers that touch shared data, like an in-memory map, must take turns with a lock (`sync.Mutex`).
- Between the door and the table there are checks every guest passes: a coat check (logging), a bouncer (authentication), a first-aider in case something goes wrong (panic recovery). These are **middleware**: functions that wrap a handler and do something before and after calling it.
- House rules like "if you stand in the doorway for 5 minutes without ordering, you must leave" are **timeouts**.
- Closing time, where you lock the front door but let seated guests finish, is **graceful shutdown**.

Most handlers are plain functions with the signature `func(w http.ResponseWriter, r *http.Request)`. The adapter `http.HandlerFunc` turns such a function into a handler, which is why you can write `mux.HandleFunc("GET /todos/{id}", s.get)`.

### Step by step: one POST through the stack

Take the topic's to-do API, wrapped as `logging(recoverer(mux))`, with routes `POST /todos` and `GET /todos/{id}`. A client sends:

```bash
curl -s -X POST localhost:8080/todos -d '{"title":"learn net/http"}'
```

1. **The server accepts the connection** and reads the headers. If they took longer than `ReadHeaderTimeout` (5 seconds in the production example), it would close the connection here.
2. **A new goroutine starts** and calls the outermost handler, `logging`. It notes the start time and calls the next handler.
3. **`recoverer`** sets up a safety net (`defer` with `recover()`) so that if anything below crashes with a panic, the client gets a 500 error instead of the whole process dying. It calls the mux.
4. **The mux matches the route.** Method POST and path `/todos` match the pattern `"POST /todos"`, so it calls `s.create`. Had the client sent `DELETE /todos`, no pattern would allow that method, and the mux would answer `405 Method Not Allowed` by itself.
5. **The handler reads the body.** It caps the size at 1 MB with `http.MaxBytesReader`, then decodes the JSON into a struct with a `Title` field. Struct tags such as `` `json:"title"` `` tell Go which JSON key goes into which field.
6. **It validates.** The title is not empty, so it carries on. (`{"titel":"typo"}` would fail at step 5 with 400 Bad Request, because unknown fields are refused.)
7. **It updates shared state under a lock**: `nextID` goes from 0 to 1 and the to-do is stored in the map.
8. **It writes the response in the right order**: headers first (`Content-Type: application/json`, `Location: /todos/1`), then the status `201 Created`, then the body `{"id":1,"title":"learn net/http","done":false}`.
9. **Control returns up the stack.** `recoverer` has nothing to catch; `logging` prints the method, path and how long it took.

That order in step 8 matters: once anything is written to the body, Go has already sent the status and headers (with 200 OK if you never set one), and later header changes are silently ignored.

### Routing patterns in one line each (Go 1.22 and later)

- `"GET /users"`: only GET (and HEAD) requests for exactly `/users`.
- `"GET /users/{id}"`: matches `/users/42`; read `42` with `r.PathValue("id")`.
- `"GET /files/{path...}"`: captures the rest of the path, like `a/b.txt`.
- `"/static/"`: a trailing slash means "everything under this folder".
- When two patterns match, the more specific one wins.

These only work if your `go.mod` declares Go 1.22 or newer; older versions only did prefix matching, which is why many older projects use third-party routers.

### Why the server needs timeouts and a shutdown plan

`http.ListenAndServe(":8080", mux)` is fine for experiments, but it has no timeouts: a client that sends one byte every 10 seconds keeps a connection and goroutine alive forever, and many such clients can exhaust the server (a **Slowloris** attack). Build an `http.Server` with `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout` and `IdleTimeout` set.

When Docker or Kubernetes stops your program it sends a **SIGTERM** signal. Catch it with `signal.NotifyContext`, then call `srv.Shutdown(ctx)`: the server stops accepting new connections, waits for in-flight requests to finish (up to the time limit in `ctx`), and returns. `ListenAndServe` then returns `http.ErrServerClosed`, which is the normal outcome, not an error.

### How you will use this

- Any Go backend, API or internal tool you write starts with a `ServeMux`, a few handlers and a middleware chain.
- Whenever you write a handler, remember it runs concurrently with every other request: protect shared state and `return` right after writing an error.
- Pass `r.Context()` to database calls and outgoing requests so work stops when the client disconnects.
- In production code review, look for an explicit `http.Server` with timeouts, a body size limit and a `Shutdown` call.
- When a framework like chi or echo is in use, the same ideas apply: they are built on the same `Handler` interface.

## Core idea

This page assumes you know HTTP basics: methods, paths, status codes and headers (see [[backend/http-fundamentals]]).

### The Handler interface

Everything in `net/http` revolves around one tiny interface:

```go
type Handler interface {
	ServeHTTP(w http.ResponseWriter, r *http.Request)
}
```

- **`*http.Request`** is the incoming request: `r.Method`, `r.URL`, `r.Header`, `r.Body` (a stream you read once), `r.Context()` (cancelled when the client goes away, see [[context]]).
- **`http.ResponseWriter`** is how you reply: `w.Header().Set(...)` to set headers, `w.WriteHeader(code)` to send the status, `w.Write(bytes)` for the body.

Writing a whole type for each handler would be tedious, so **`http.HandlerFunc`** is an adapter: any function with the signature `func(w http.ResponseWriter, r *http.Request)` becomes a `Handler`. That is why `mux.HandleFunc(pattern, fn)` exists.

Order matters on the writer: set headers, **then** `WriteHeader`, **then** `Write`. If you call `Write` first, Go sends `200 OK` automatically and later header changes are ignored.

The server runs **each request in its own goroutine**. Any shared state your handlers touch (a map, a counter) must be protected ([[sync-package]]).

### Routing with ServeMux (Go 1.22+)

A **router** (or **multiplexer**, "mux") picks which handler serves a request. Before Go 1.22 the standard mux matched only path prefixes, so most projects used third-party routers. Since **Go 1.22** patterns can include:

| Pattern | Matches |
| --- | --- |
| `"/health"` | Exactly `/health`, any method |
| `"GET /users"` | GET (and HEAD) on `/users` |
| `"POST /users"` | POST on `/users` |
| `"GET /users/{id}"` | `/users/42`; read with `r.PathValue("id")` |
| `"GET /files/{path...}"` | Rest of the path, e.g. `/files/a/b.txt` |
| `"GET /posts/{$}"` | Exactly `/posts/`, not deeper paths |
| `"/static/"` | Trailing slash: everything under `/static/` |
| `"api.example.com/"` | Host-specific routes |

When two patterns match, the **most specific** wins. If the path matches but the method does not, the mux replies `405 Method Not Allowed` with an `Allow` header. Third-party routers such as chi or echo are still popular for extras like route groups, but are no longer required.

### Middleware

**Middleware** is a function that takes a handler and returns a new handler that does something before and/or after calling the original:

```go
func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r) // call the wrapped handler
		log.Printf("%s %s %v", r.Method, r.URL.Path, time.Since(start))
	})
}
```

Wrapping forms an onion: `logging(recoverer(mux))` runs logging first, then recovery, then routing. Typical middleware: logging, panic recovery, authentication, CORS, request IDs, compression, rate limiting.

```mermaid
flowchart LR
  C[Client] --> S["http.Server"]
  S --> L["logging"]
  L --> R["recover"]
  R --> A["auth"]
  A --> M["ServeMux"]
  M -->|"GET /users/{id}"| H1["getUser"]
  M -->|"POST /users"| H2["createUser"]
```

### JSON in and out

The `encoding/json` package maps JSON to Go structs using **struct tags** such as `` `json:"name"` ``. Only **exported** (capitalised) fields are encoded.

- **Decode**: `json.NewDecoder(r.Body).Decode(&v)`. Wrap the body with `http.MaxBytesReader` to cap its size, and call `dec.DisallowUnknownFields()` if you want strict input.
- **Encode**: set `Content-Type: application/json`, write the status, then `json.NewEncoder(w).Encode(v)`.
- **Validate** after decoding: JSON being well-formed does not mean the data makes sense.

### The Server and its timeouts

`http.ListenAndServe(addr, handler)` is fine for experiments, but it uses a server with **no timeouts**: a slow or malicious client can hold connections open forever. In production, build an `http.Server` explicitly:

| Field | Limits |
| --- | --- |
| `ReadHeaderTimeout` | Time to read request headers (defends against "Slowloris" attacks) |
| `ReadTimeout` | Time to read the whole request including body |
| `WriteTimeout` | Time from end of header read to end of response write |
| `IdleTimeout` | How long a keep-alive connection may sit idle |

For per-handler limits, use `http.TimeoutHandler` or a context timeout inside the handler.

### Graceful shutdown

When you deploy a new version, the old process receives **SIGTERM**. A **graceful shutdown** stops accepting new connections, lets in-flight requests finish, then exits. `srv.Shutdown(ctx)` does exactly this; the context bounds how long you wait. After `Shutdown` is called, `ListenAndServe` returns `http.ErrServerClosed`, which is not a real error.

```mermaid
sequenceDiagram
  participant OS
  participant Main as main
  participant Srv as http.Server
  participant Req as in-flight request
  Main->>Srv: ListenAndServe in goroutine
  OS->>Main: SIGTERM
  Main->>Srv: Shutdown(ctx 10s)
  Srv-->>Srv: close listeners
  Req-->>Srv: finishes response
  Srv-->>Main: Shutdown returns nil
  Main->>Main: close DB, exit 0
```

## Example

### 1. The smallest server

```go
package main

import (
	"fmt"
	"log"
	"net/http"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /hello/{name}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "hello, %s\n", r.PathValue("name")) // Go 1.22+
	})
	log.Println("listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", mux)) // fine for local experiments only
}
```

```bash
curl -i localhost:8080/hello/gopher
curl -i -X POST localhost:8080/hello/gopher
```

```text
HTTP/1.1 200 OK
Content-Type: text/plain; charset=utf-8
...
hello, gopher

HTTP/1.1 405 Method Not Allowed
Allow: GET, HEAD
...
Method Not Allowed
```

### 2. A small JSON API with validation and shared state

```go
package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"sync"
)

type Todo struct {
	ID    int    `json:"id"`
	Title string `json:"title"`
	Done  bool   `json:"done"`
}

type store struct {
	mu     sync.Mutex // handlers run concurrently
	nextID int
	todos  map[int]Todo
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json") // headers first
	w.WriteHeader(status)                              // then status
	json.NewEncoder(w).Encode(v)                       // then body
}

func (s *store) create(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // max 1 MB
	var in struct {
		Title string `json:"title"`
	}
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if in.Title == "" {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": "title is required"})
		return
	}
	s.mu.Lock()
	s.nextID++
	t := Todo{ID: s.nextID, Title: in.Title}
	s.todos[t.ID] = t
	s.mu.Unlock()
	w.Header().Set("Location", "/todos/"+strconv.Itoa(t.ID))
	writeJSON(w, http.StatusCreated, t)
}

func (s *store) get(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id must be a number"})
		return
	}
	s.mu.Lock()
	t, ok := s.todos[id]
	s.mu.Unlock()
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	writeJSON(w, http.StatusOK, t)
}

func main() {
	s := &store{todos: map[int]Todo{}}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /todos", s.create)
	mux.HandleFunc("GET /todos/{id}", s.get)
	err := http.ListenAndServe(":8080", mux)
	if !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
```

```bash
curl -s -X POST localhost:8080/todos -d '{"title":"learn net/http"}'
curl -s localhost:8080/todos/1
curl -s -X POST localhost:8080/todos -d '{"titel":"typo"}'
curl -s localhost:8080/todos/99
```

```text
{"id":1,"title":"learn net/http","done":false}
{"id":1,"title":"learn net/http","done":false}
{"error":"json: unknown field \"titel\""}
{"error":"not found"}
```

### 3. Production shape: middleware, timeouts and graceful shutdown

```go
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func logging(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		logger.Info("request", "method", r.Method, "path", r.URL.Path, "dur", time.Since(start))
	})
}

func recoverer(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if v := recover(); v != nil { // a panic in one handler must not kill the process
				logger.Error("panic", "value", v)
				http.Error(w, "internal error", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stdout, nil))

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	mux.HandleFunc("GET /slow", func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-time.After(3 * time.Second):
			w.Write([]byte("finished slow work\n"))
		case <-r.Context().Done(): // client gave up
			return
		}
	})

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           logging(logger, recoverer(logger, mux)),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	// ctx is cancelled on Ctrl+C (SIGINT) or SIGTERM from Docker/Kubernetes.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		logger.Info("listening", "addr", srv.Addr)
		if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server error", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done() // wait for a signal
	logger.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil { // waits for in-flight requests
		logger.Error("forced shutdown", "err", err)
	}
	logger.Info("bye")
}
```

Start it, run `curl localhost:8080/slow` in another terminal, then press Ctrl+C in the server terminal within 3 seconds. The curl still receives its response:

```text
time=2026-12-06T10:00:00.000Z level=INFO msg=listening addr=:8080
time=2026-12-06T10:00:01.200Z level=INFO msg="shutting down"
time=2026-12-06T10:00:03.010Z level=INFO msg=request method=GET path=/slow dur=3.001s
time=2026-12-06T10:00:03.011Z level=INFO msg=bye
```

## Pitfalls

- **Using `http.ListenAndServe` in production.** It has no timeouts. Build an `http.Server` with at least `ReadHeaderTimeout`, plus read, write and idle timeouts.
- **Forgetting to `return` after writing an error.** The handler keeps running and writes a second response; Go logs `superfluous response.WriteHeader call`. Always `return` right after `http.Error` or your error helper.
- **Setting headers after writing the body.** Once `Write` or `WriteHeader` is called, headers are sent. Set them first.
- **Unprotected shared state.** Each request runs in its own goroutine, so a plain map written by handlers is a data race. Use a mutex or a database.
- **Reading unbounded request bodies.** A client can send gigabytes. Wrap with `http.MaxBytesReader`.
- **Treating `http.ErrServerClosed` as a failure.** It is the expected result after `Shutdown`; check with `errors.Is`.
- **Ignoring `r.Context()`.** Pass it to database calls and outgoing requests so work stops when the client disconnects.
- **Using the old mux mental model.** With Go 1.22+ patterns, `"/"` still matches everything as a fallback, but `"/users"` without a trailing slash matches only that exact path. If your `go.mod` says `go 1.21` or lower, the new pattern syntax is disabled.

> **Note:** A Go HTTP handler is just a function that runs concurrently with every other request. Treat every handler as concurrent code: no unguarded shared state, and respect `r.Context()`.

## Revision questions

<details>
<summary>What is the http.Handler interface, and what does http.HandlerFunc do?</summary>

`Handler` is any type with `ServeHTTP(http.ResponseWriter, *http.Request)`. `HandlerFunc` is a function type that implements that method by calling itself, so an ordinary function can be used as a handler.

</details>

<details>
<summary>How do you route GET /users/{id} and read the id with the standard library?</summary>

Since Go 1.22: `mux.HandleFunc("GET /users/{id}", h)` and inside `h` call `r.PathValue("id")`. A request with a different method gets `405 Method Not Allowed` automatically.

</details>

<details>
<summary>What is middleware and how is it written in Go?</summary>

A function `func(http.Handler) http.Handler` that returns a new handler doing work before and/or after calling the wrapped one. It is used for cross-cutting concerns like logging, auth and panic recovery.

</details>

<details>
<summary>What would happen if a slow client sent headers one byte every 10 seconds to a server with no timeouts?</summary>

The connection and its goroutine would be held open indefinitely. Many such clients can exhaust file descriptors or memory (a Slowloris attack). `ReadHeaderTimeout` closes such connections.

</details>

<details>
<summary>How does Server.Shutdown differ from just exiting the process?</summary>

`Shutdown` stops accepting new connections, closes idle ones, and waits for active requests to finish (bounded by its context). Exiting immediately cuts off in-flight requests and clients see errors.

</details>

<details>
<summary>Practical task: write middleware that rejects requests without the header X-API-Key: secret with 401.</summary>

```go
func requireKey(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-API-Key") != "secret" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}
```

</details>

## Related

- [[databases-go]]
- [[context]]
- [[testing-go]]
- [[backend/rest-api-design]]
- [[backend/http-fundamentals]]
- [[nodejs/express-fastify]]
