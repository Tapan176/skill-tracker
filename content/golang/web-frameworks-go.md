---
title: "Web frameworks in Go: stdlib, chi, Gin, Echo, Fiber"
summary: "Routing and middleware with the standard library (ServeMux patterns since Go 1.22), then a comparison of chi, Gin, Echo and Fiber, and how to decide when net/http alone is enough."
parent: http-servers-go
order: 30
level: intermediate
tags: [golang, backend, web]
updated: 2026-12-09
sources:
  - https://go.dev/blog/routing-enhancements
  - https://pkg.go.dev/net/http#ServeMux
  - https://github.com/go-chi/chi
  - https://gin-gonic.com/docs/
  - https://echo.labstack.com/docs
  - https://docs.gofiber.io/
---

## TL;DR

Since Go 1.22 the standard `http.ServeMux` supports methods and path wildcards (`GET /users/{id}`), so many services need no framework. A **middleware** is a function that wraps a handler to add cross-cutting behaviour. **chi** is a thin router that stays fully `net/http` compatible. **Gin** and **Echo** add their own context type with binding and helpers. **Fiber** is built on `fasthttp`, so it is not `net/http` compatible. Start with the standard library and add a framework only for a concrete need.

## Explained simply

### The problem, before any jargon

A Go web service has to answer the same few questions for every request. Which function should handle `GET /users/42`? How do I log every request without copying code into each handler? What if one handler panics, should the whole server die? How do I turn the JSON body into a struct and check it is valid? None of this is your business logic, but every service needs it.

A **web framework** is a library that answers those questions so you do not write the plumbing yourself. The surprise in Go is that the standard library already answers many of them. The real question is not "can Go do this without a framework" but "how much of the plumbing do I want to write by hand".

### The picture to keep in your head

Picture an office building.

- The **router** is the reception desk. It reads where a visitor wants to go ("method GET, path `/users/42`") and sends them to the right office. The offices are your **handlers**: functions that receive the request and write a response.
- **Middleware** are security checkpoints in the lobby: an ID check, a bag scan, a visitor log. A middleware is a function that takes a handler and returns a new handler that wraps it. Every visitor passes through the checkpoints in order on the way in, and back through them in reverse on the way out.
- A **framework** is a full-service front desk that also hands out forms (**binding**: turning the JSON body into a struct), checks them (**validation**) and files complaints in one standard way (error handling).

If the building has three offices, the plain reception desk is plenty. With a hundred offices and many teams, the extra service starts to pay off.

### Step by step: one request through a standard-library service

The setup uses only `net/http`:

```go
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", getUser)
handler := logging(recoverer(mux))   // logging is outermost
```

Since Go 1.22 the standard `ServeMux` understands the method (`GET`) and wildcards (`{id}`), so a framework is no longer needed for basic routing. Now `GET /users/42` arrives:

1. The server calls `logging`. It notes the start time, then calls the handler it wraps.
2. That is `recoverer`. It sets up a safety net (a `defer` that catches panics), then calls the handler it wraps.
3. That is `mux`. It matches the method and path to the pattern `GET /users/{id}` and stores `42` as the value of `id`.
4. `getUser` runs, reads `r.PathValue("id")` (which is `"42"`), and writes a JSON response.
5. Control returns outward: `recoverer` sees no panic and does nothing.
6. `logging` regains control, computes how long it took and prints one log line.

Two edge cases for the same service:

- `POST /users/42`: the path matches but the method does not, so the mux answers `405 Method Not Allowed` and lists the allowed methods in an `Allow` header, without calling your code.
- A handler that panics: `recoverer` catches it and writes `500`, and the server keeps running for the next request.

Order matters. The first middleware you list is the **outermost**, so it runs first on the way in and last on the way out. If you put logging inside recovery in the wrong way, panics can bypass the log line.

```mermaid
flowchart LR
  C["Client"] --> L["logging"]
  L --> R["recoverer"]
  R --> M["mux"]
  M --> H["getUser"]
```

### What the standard router does not give you

Even with Go 1.22 routing, you write by hand: route groups with a shared prefix or shared middleware, automatic request binding and validation, and generated API documentation. These are the gaps the frameworks fill. Two patterns that overlap without one being clearly more specific (for example `GET /users/{id}` and `GET /{x}/42`) make the program panic at startup, so conflicts are caught early.

### The frameworks in one sentence each

- **chi**: a small router built on `net/http`. Handlers stay plain `func(w, r)`, so any standard middleware works. It adds route groups and a pack of ready-made middleware. The lowest-risk first step beyond the standard mux.
- **Gin**: the most widely used framework. Handlers take a `*gin.Context`, and it includes JSON binding with validation tags (`binding:"required,email"`), grouping and a default logger and recovery.
- **Echo**: similar to Gin, but its handlers **return an error**, which gives one central place to turn errors into responses.
- **Fiber**: copies the style of the Node framework Express and is built on `fasthttp`, a different HTTP engine. It is fast, but it is not compatible with `net/http`, so standard middleware and `httptest` do not work directly.

### How you will use this

- A small or medium service (roughly under 30 routes), comfortable writing a helper for JSON in and out: start with the standard `ServeMux` and stay there.
- You want route groups and ready-made middleware but nothing else: add chi.
- A team wants binding, validation and uniform errors built in: Gin or Echo.
- Whatever you choose, keep business logic in plain functions that do not import the framework's context type, so it stays easy to test and to move.
- In production, build your own `http.Server` with timeouts such as `ReadHeaderTimeout` instead of calling bare `http.ListenAndServe`. Frameworks are just handlers, so this applies to them too ([[http-servers-go]]).
- Router speed is almost never your bottleneck. Database and network time dwarf the difference between routers.

## Core idea

A **web framework** is a library that sits between the HTTP server and your business logic. It usually provides four things:

1. A **router** that maps method plus path to a handler.
2. **Middleware** support to run code before and after handlers (logging, auth, recovery).
3. **Helpers** for the request and response: path params, query strings, JSON binding, validation, error responses.
4. Extras such as template rendering, static files, grouped routes, and WebSocket support.

Go's standard library already ships items 1 to 3 in a minimal form. The question is never "can Go do this without a framework" but "how much boilerplate do I want to write myself".

### The standard library router (Go 1.22+)

Before Go 1.22, `http.ServeMux` matched only path prefixes, which pushed most teams to third-party routers. Go 1.22 added method matching, wildcards and host patterns:

```go
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", getUser)        // r.PathValue("id")
mux.HandleFunc("POST /users", createUser)
mux.HandleFunc("GET /files/{path...}", serveFile) // rest of the path
mux.HandleFunc("GET /{$}", home)                  // exactly "/"
```

Precedence rules: the **most specific** pattern wins, and two patterns that overlap without one being more specific panic at registration time (a conflict is caught at startup, not in production). A request whose path matches but whose method does not gets an automatic `405 Method Not Allowed` with an `Allow` header. See [[http-servers-go]] for the basics.

What the standard mux does **not** give you: route groups with shared prefixes or middleware, built-in regexp or typed parameters, automatic request binding and validation, or an OpenAPI generator. Those are the gaps frameworks fill.

### Middleware

A **middleware** takes a handler and returns a new handler that wraps it. Because everything in `net/http` is an `http.Handler`, the idiom is:

```go
type Middleware func(http.Handler) http.Handler

func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r) // call the wrapped handler
		log.Printf("%s %s %v", r.Method, r.URL.Path, time.Since(start))
	})
}
```

Chain them by wrapping from the inside out: `logging(recoverer(mux))`. The **first** middleware you write is the **outermost**, so it runs first on the way in and last on the way out. A tiny helper keeps the order readable:

```go
func chain(h http.Handler, m ...Middleware) http.Handler {
	for i := len(m) - 1; i >= 0; i-- { // wrap last to first
		h = m[i](h)
	}
	return h
}
```

Typical middleware: request ID, structured logging ([[logging-slog]]), panic recovery, CORS, authentication, rate limiting, timeouts via `http.TimeoutHandler` or `context`. To pass data down (the current user), put it in the request `context` ([[context]]) with a private key type, not a global.

### chi

**chi** (`github.com/go-chi/chi/v5`) is a small router built directly on `net/http` and `context`. Handlers are plain `func(w, r)`, so any `net/http` middleware works unchanged. It adds route groups, sub-routers via `r.Route` and `r.Mount`, inline middleware with `r.With`, URL params via `chi.URLParam(r, "id")`, and a `middleware` package (RequestID, RealIP, Logger, Recoverer, Timeout, Compress). It is the lowest-risk upgrade from the standard mux, and its design is the template for how Go 1.22's mux works.

### Gin

**Gin** (`github.com/gin-gonic/gin`) is the most widely used Go web framework. Handlers receive a `*gin.Context` instead of `(w, r)`. It provides fast tree routing, route groups, `c.ShouldBindJSON(&v)` with `binding:"required"` validation tags (via the `validator` library), `c.JSON`, `c.Param`, `c.Query`, and a `gin.Default()` engine that includes a logger and recovery. You can still use standard `http.Handler` through `gin.WrapH`, and Gin implements `http.Handler`, so you can serve it with `http.Server` and your own timeouts.

### Echo

**Echo** (`github.com/labstack/echo`) is similar in spirit: `echo.Context` handlers that **return an error**, which centralises error handling (`return echo.NewHTTPError(404, "not found")`), plus groups, binding, validation hooks, built-in middleware (CORS, JWT, rate limit, gzip), and auto TLS. The error-returning handler signature is its most distinctive feature. Echo's import path includes a major version (`/v4` in most tutorials); a newer major line exists with API changes, so check the current docs for the path and signatures before copying older snippets.

### Fiber

**Fiber** (`github.com/gofiber/fiber`) copies the style of Node's Express. It is built on **fasthttp**, a different HTTP implementation focused on zero-allocation speed. That has real consequences: Fiber's `*fiber.Ctx` is **not** `net/http`, so standard middleware, `httptest`, many observability libraries and HTTP/2 support need adapters or are unavailable, and values from the context must not be kept after the handler returns because they are reused (the context is pooled). Choose it for raw throughput needs or Express familiarity, knowing you leave the standard ecosystem.

### Comparison

| | stdlib `ServeMux` | chi | Gin | Echo | Fiber |
| --- | --- | --- | --- | --- | --- |
| Built on | `net/http` | `net/http` | `net/http` | `net/http` | `fasthttp` |
| Handler signature | `func(w, r)` | `func(w, r)` | `func(*gin.Context)` | `func(echo.Context) error` | `func(*fiber.Ctx) error` |
| Route groups | no (prefix by hand) | yes | yes | yes | yes |
| Path params | `r.PathValue` (1.22+) | `chi.URLParam` | `c.Param` | `c.Param` | `c.Params` |
| JSON binding and validation | manual | manual | built in | built in (bring a validator) | built in |
| Works with std middleware | yes | yes | via adapters | via adapters | no (adapters limited) |
| Dependencies | none | none | several | few | fasthttp and more |
| Best for | small to medium services | stdlib style with groups | rapid CRUD APIs | structured APIs with central errors | extreme throughput, Express fans |

Performance differences between the `net/http`-based options are tiny compared with database and network time. Router speed is almost never your bottleneck.

### When is the standard library enough?

Use `net/http` alone when you have fewer than roughly 30 routes, you are comfortable writing a helper for JSON in and out, and you value zero dependencies and long-term stability (Go's compatibility promise covers the standard library). Add **chi** when you want groups and ready-made middleware but nothing else. Reach for **Gin** or **Echo** when a team wants batteries included: binding, validation, uniform error handling. Consider **Fiber** only when you have measured a need for fasthttp.

```mermaid
flowchart TD
  Q["Need a web service?"] --> A{"Need groups, binding,<br/>validation helpers?"}
  A -->|"no"| STD["net/http ServeMux"]
  A -->|"groups only"| CHI["chi"]
  A -->|"yes, batteries included"| B{"Care about net/http<br/>compatibility?"}
  B -->|"yes"| GE["Gin or Echo"]
  B -->|"no, need raw speed"| F["Fiber"]
```

### Request flow through middleware

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Logging
  participant R as Recover
  participant H as Handler
  C->>L: GET /users/42
  L->>R: next.ServeHTTP
  R->>H: next.ServeHTTP
  H-->>R: 200 JSON
  R-->>L: response
  L-->>C: response plus log line
```

## Example

### 1. A complete service on the standard library with middleware

```go
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type Middleware func(http.Handler) http.Handler

func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		log.Printf("%s %s took %v", r.Method, r.URL.Path, time.Since(start).Round(time.Microsecond))
	})
}

func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if v := recover(); v != nil { // a panic in a handler becomes a 500
				http.Error(w, "internal error", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func chain(h http.Handler, m ...Middleware) http.Handler {
	for i := len(m) - 1; i >= 0; i-- {
		h = m[i](h)
	}
	return h
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"id": r.PathValue("id")})
	})
	mux.HandleFunc("GET /boom", func(http.ResponseWriter, *http.Request) { panic("oops") })

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           chain(mux, logging, recoverer), // logging is outermost
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Fatal(srv.ListenAndServe())
}
```

Try it:

```bash
go run . &
curl -i localhost:8080/users/42      # 200 with {"id":"42"}
curl -i -X POST localhost:8080/users/42   # 405 Method Not Allowed, Allow: GET, HEAD
curl -i localhost:8080/boom          # 500 internal error, server keeps running
```

Expected: `{"id":"42"}`, `HTTP/1.1 405 Method Not Allowed` with `Allow: GET, HEAD`, then `HTTP/1.1 500 Internal Server Error`, and one log line per request.

### 2. The same routes with chi and its middleware package

```go
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

func main() {
	r := chi.NewRouter()
	r.Use(middleware.RequestID, middleware.Logger, middleware.Recoverer) // std-style middleware
	r.Use(middleware.Timeout(10 * time.Second))

	r.Route("/api/v1", func(api chi.Router) { // route group with shared prefix
		api.Get("/users/{id}", func(w http.ResponseWriter, r *http.Request) {
			json.NewEncoder(w).Encode(map[string]string{"id": chi.URLParam(r, "id")})
		})
	})

	log.Fatal(http.ListenAndServe(":8080", r)) // chi.Router is an http.Handler
}
```

Setup and test:

```bash
go mod init demo && go get github.com/go-chi/chi/v5   # fetch the dependency
go run . &
curl localhost:8080/api/v1/users/7                     # {"id":"7"}
```

### 3. Gin with JSON binding and validation

```go
package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type CreateUser struct {
	Name  string `json:"name"  binding:"required,min=2"`   // validator tags
	Email string `json:"email" binding:"required,email"`
}

func main() {
	r := gin.Default() // includes Logger and Recovery middleware

	r.POST("/users", func(c *gin.Context) {
		var in CreateUser
		if err := c.ShouldBindJSON(&in); err != nil { // decode and validate in one call
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusCreated, gin.H{"name": in.Name, "email": in.Email})
	})

	r.Run(":8080")
}
```

```bash
curl -s -X POST localhost:8080/users -d '{"name":"Ada","email":"ada@x.io"}'
# {"email":"ada@x.io","name":"Ada"}      (Gin's gin.H map is encoded with sorted keys)
curl -s -X POST localhost:8080/users -d '{"name":"A","email":"nope"}'
# {"error":"Key: 'CreateUser.Name' Error:Field validation for 'Name' failed on the 'min' tag\nKey: ..."}
```

To get the same result on the standard library you would write about 15 more lines (decode, check, error JSON). That is the trade-off in one example: less code, more dependency. For a deeper treatment of JSON itself, see [[json-encoding-go]].

## Pitfalls

- **Adopting a framework for three routes.** You inherit its release cycle and a custom context type. Start with `ServeMux` and migrate when you feel specific pain. Handlers written as plain `func(w, r)` migrate easily to chi.
- **Wrong middleware order.** Recovery placed inside logging means panics are logged after the response; auth placed after the handler never runs. Remember that the first wrapper is outermost.
- **Pattern conflicts.** In the standard mux, `GET /users/{id}` and `GET /{x}/42` overlap without either being more specific, so registration panics at startup. Run the server once in CI to catch it.
- **Keeping Fiber or fasthttp values after the handler.** The context and byte slices are reused. Copy strings (`utils.CopyString`) or use `Immutable` mode before sending them to a goroutine.
- **Using a bare `http.ListenAndServe` in production.** It has no timeouts. Always construct an `http.Server` with `ReadHeaderTimeout` and friends, also when using Gin, Echo or chi (they are just handlers).
- **Putting everything in the framework context.** Business logic that imports `gin.Context` is hard to test and ties the whole codebase to one framework. Keep handlers thin: parse input, call a service function with plain Go types, write output.
- **Following outdated tutorials.** Import paths and APIs of Echo, Fiber and others change across major versions. Check the `go.mod` major version in the project docs before copying code.

> **Note:** Whatever you choose, middleware that only uses `func(http.Handler) http.Handler` stays portable across the standard mux, chi, and (through adapters) most frameworks. Prefer it for logging, auth and CORS.

## Revision questions

<details>
<summary>What did Go 1.22 add to http.ServeMux, and what does it still lack?</summary>

It added method matching (`GET /users`), path wildcards (`{id}`, `{path...}`, `{$}`) read with `r.PathValue`, and host patterns, with a most-specific-wins rule and automatic 405 responses. It still lacks route groups, built-in middleware chains, typed parameters, and request binding or validation.

</details>

<details>
<summary>What is middleware in net/http and how do you chain it?</summary>

It is a function `func(http.Handler) http.Handler` that wraps a handler to run code before and after it. You chain by wrapping, for example `logging(recoverer(mux))`; the outermost wrapper runs first on the request and last on the response.

</details>

<details>
<summary>Why is Fiber different from Gin, Echo and chi?</summary>

Fiber is built on fasthttp, not `net/http`. Its handlers use `*fiber.Ctx`, standard middleware and `httptest` do not work directly, and its context values are pooled and must not be retained after the handler returns. Gin, Echo and chi all implement `http.Handler`.

</details>

<details>
<summary>What does chi offer over the standard mux while staying compatible with net/http?</summary>

Route groups and sub-routers (`Route`, `Mount`, `With`), a package of ready-made middleware (RequestID, Logger, Recoverer, Timeout, Compress), and URL parameters on Go versions before 1.22. Handlers and middleware keep the standard signatures.

</details>

<details>
<summary>When is the standard library enough for a web service?</summary>

When you have a modest number of routes, are happy to write small helpers for JSON and errors, and want no third-party dependencies. Since Go 1.22 method and wildcard routing is built in, so frameworks are now a convenience rather than a necessity.

</details>

<details>
<summary>How do you pass the authenticated user from middleware to a handler?</summary>

Store it in the request context with `context.WithValue` using an unexported key type, create the new request with `r.WithContext(ctx)`, and read it in the handler with `r.Context().Value(key)`. Wrap this in typed helper functions so callers do not touch the key directly.

</details>

## Related

- [[http-servers-go]] for the Handler interface, timeouts and graceful shutdown
- [[json-encoding-go]] for the JSON encoding that frameworks wrap
- [[grpc-go]] for RPC services as an alternative to REST handlers
- [[context]] for request-scoped values and cancellation
- [[logging-slog]] for structured request logging middleware
- [[testing-go]] for testing handlers with `httptest`
