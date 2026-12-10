---
title: "context.Context"
summary: "How Go passes cancellation signals, deadlines and request-scoped values down a call chain with context.Context: Background, WithCancel, WithTimeout, WithDeadline, WithValue, the Done channel, errors and causes, and the conventions every API follows."
parent: goroutines-and-channels
order: 20
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/context
  - https://go.dev/blog/context
  - https://go.dev/blog/context-and-structs
  - https://pkg.go.dev/net/http#Request.Context
  - https://go.dev/doc/go1.21
---

## TL;DR

A `context.Context` is a value you pass as the first argument of functions so that a caller can say "stop now", "stop by this time" or "here is the request ID" to everything running underneath it. You derive child contexts with `WithCancel`, `WithTimeout` or `WithDeadline`; cancelling a parent cancels all children. Long-running code watches `ctx.Done()` and returns `ctx.Err()`. Always call the `cancel` function you get back, usually with `defer`.

## Explained simply

### The problem, before any jargon

A web request arrives at your Go server. The handler runs a database query, calls two other services, and starts a few goroutines (Go's lightweight concurrent functions) to do parts of the work in parallel. Then the user closes the browser tab. Nobody will ever read the answer, yet every one of those pieces keeps running, holding database connections and CPU for nothing.

Three related needs show up in almost every server:

1. A way to tell everything started for this request to **stop now**.
2. A way to say **"give up if this is not done within 2 seconds"**.
3. A way to carry a small piece of request information, such as a **request ID**, so log lines from every layer can be matched up.

Go solves all three with one value, a `context.Context`, passed as the first argument down the **call chain** (the sequence of functions calling each other).

### The picture to keep in your head

Think of a film shoot where everyone on set carries a walkie-talkie tuned to the director's channel.

- The walkie-talkie is the **context**. Every function that might take a while receives one as its first parameter, named `ctx`.
- When the director shouts "Cut!", everyone hears it at the same moment. That is **cancellation**. In code, `ctx.Done()` returns a channel that gets closed at that moment; a closed channel wakes up every goroutine waiting on it at once, like a broadcast.
- After "Cut!", anyone can ask why: `ctx.Err()` returns `context.Canceled` if someone called cancel, or `context.DeadlineExceeded` if time ran out. Before that, it returns `nil`.
- "We must wrap by 6 pm" is a **deadline** (an absolute time) or a **timeout** (a duration from now, such as 2 seconds). A department head can give their own team an earlier wrap time, but cannot push back the producer's 6 pm. In code, a **child** context made from a **parent** can only have an earlier deadline, never a later one.
- The call sheet clipped to the walkie-talkie says "Scene 42". That is a **context value**: small request-scoped data, like a request ID, readable by anyone down the chain.

Contexts are never changed in place. To add a timeout or a value you wrap the existing one in a new child context, and the wrapping forms a **tree**. Cancelling a context cancels every context below it in the tree, but never its parent or siblings.

Where the analogy breaks: real crew members hear the shout automatically. In Go, cancellation is **cooperative**. A function only stops if it checks `ctx.Done()` or passes `ctx` to something that does. A function that ignores its context keeps running, like a crew member with headphones on.

### Step by step: a 50 ms timeout on 200 ms of work

This is Example 1 from the topic, traced along a clock:

```go
ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
defer cancel()

select {
case <-time.After(200 * time.Millisecond):
	return "done", nil
case <-ctx.Done():
	return "", ctx.Err()
}
```

| Time | What happens | `ctx.Err()` |
| --- | --- | --- |
| 0 ms | `context.Background()` gives an empty root context that is never cancelled. `WithTimeout` wraps it in a child that will cancel itself at 50 ms, and returns that child plus a `cancel` function. | `nil` |
| 0 ms | `slowWork` enters the `select`, which waits for whichever of its two channels becomes ready first: the 200 ms timer or `ctx.Done()`. | `nil` |
| 50 ms | The timeout fires. The context closes its `Done` channel. | `context deadline exceeded` |
| 50 ms | The `select` wakes on the `ctx.Done()` branch and returns `"", ctx.Err()`. | |
| 50 ms | `main` prints `result:  error: context deadline exceeded`. The deferred `cancel()` runs, releasing the timer. | |
| 200 ms | The old timer would have fired here, but nobody is waiting any more. | |

The work stopped at 50 ms, not 200 ms. Change the timeout to 500 ms and the timer branch wins at 200 ms instead, returning `"done"`.

### What happens in a real request

In an HTTP server you do not create the root yourself: `r.Context()` is already cancelled when the client disconnects or the handler returns. A typical handler:

1. Takes `r.Context()` and wraps it: `ctx, cancel := context.WithTimeout(r.Context(), 500*time.Millisecond)`, then `defer cancel()`.
2. Passes `ctx` to everything that might wait: `db.QueryContext(ctx, ...)`, `http.NewRequestWithContext(ctx, ...)`.
3. If the client hangs up at 120 ms, the request context is cancelled, which cancels the 500 ms child, which makes the database driver abort the query with "context canceled". The handler returns early.
4. If the database is just slow, the 500 ms timeout fires instead, with "context deadline exceeded".

### Why you must always call cancel

Every `With...` function that adds cancellation (`WithCancel`, `WithTimeout`, `WithDeadline`) returns a `cancel` function. Calling it tells the parent "you can forget about me" and stops any timer. If you never call it, the parent keeps a reference to the child until the parent itself ends, which for `context.Background()` is never: a slow memory leak. The habit is to write `defer cancel()` on the very next line. `go vet` warns when you forget.

### Values: a small call sheet, not a toolbox

`context.WithValue(parent, key, value)` attaches data that crosses API boundaries: request IDs, trace information, the logged-in user. Use a private key type (`type ctxKey int`) so no other package can accidentally use the same key. Do not hide dependencies like loggers or database handles in a context; pass those as normal parameters so the code stays readable.

### How you will use this

- Every function that does I/O or may wait takes `ctx context.Context` as its first parameter.
- In handlers, start from `r.Context()`, never `context.Background()`, so client disconnects stop the work.
- Wrap slow calls (database, other services) in `WithTimeout` so one slow dependency cannot hang a request forever.
- In your own long loops, check `ctx.Err()` every so often and return it.
- To cancel a group of goroutines when one fails, use `WithCancelCause` or `errgroup.WithContext`.
- For work that must outlive the request (an audit log written after responding), use `context.WithoutCancel(ctx)` with its own timeout.

## Core idea

### The problem

A web request arrives. Your handler queries a database, calls two other services and starts a few goroutines. Then the user closes their browser tab. Without a shared signal, all that work keeps running and burns resources for a response no one will read. You also want an upper time limit for the whole request, and you want log lines from every layer to carry the same **request ID**.

`context` solves this with one value passed down the **call chain** (the sequence of functions calling each other).

### The interface

```go
type Context interface {
	Deadline() (deadline time.Time, ok bool) // when it will be cancelled, if set
	Done() <-chan struct{}                   // closed when cancelled or timed out
	Err() error                              // nil, context.Canceled or context.DeadlineExceeded
	Value(key any) any                       // request-scoped data
}
```

- **`Done()`** returns a channel that is closed when the context ends. Because a closed channel is always ready to receive from (see [[goroutines-and-channels]]), any number of goroutines can `select` on it and all wake up together. This is a **broadcast**.
- **`Err()`** explains why: `context.Canceled` if someone called cancel, `context.DeadlineExceeded` if time ran out. It is `nil` while the context is still alive.
- **`Deadline()`** lets code check how much time is left, for example to skip a slow fallback.
- **`Value(key)`** looks up a value stored by an ancestor.

Contexts are **immutable** and safe to use from many goroutines. You never modify one; you create a **derived** (child) context that wraps it.

### Root contexts

Every tree starts from a root:

- **`context.Background()`**: an empty context that is never cancelled. Use it in `main`, in tests and at the top of background jobs.
- **`context.TODO()`**: identical behaviour, but signals "I have not decided which context belongs here yet". Linters and reviewers can find it later.

In an HTTP server you do not create the root yourself: `r.Context()` gives you a context that is cancelled when the client disconnects or the handler returns.

### Deriving contexts

| Function | Ends when | Typical use |
| --- | --- | --- |
| `WithCancel(parent)` | You call `cancel()` or parent ends | Stop workers when one fails or on shutdown |
| `WithTimeout(parent, d)` | `d` elapses, `cancel()`, or parent ends | Limit a database query to 2 seconds |
| `WithDeadline(parent, t)` | Clock passes `t`, `cancel()`, or parent ends | Same as above with an absolute time |
| `WithValue(parent, k, v)` | Never adds cancellation | Attach request ID, auth info, trace span |
| `WithCancelCause(parent)` (1.20) | `cancel(err)` | Record *why* it was cancelled |
| `WithTimeoutCause` / `WithDeadlineCause` (1.21) | Timeout, with custom cause | Clearer errors in logs |
| `WithoutCancel(parent)` (1.21) | Never | Keep values but outlive the request, e.g. async audit log |
| `AfterFunc(ctx, f)` (1.21) | Runs `f` after ctx ends | Cleanup hook without a goroutine you manage |

Each `With*` that adds cancellation returns a new context **and** a `cancel` function. Calling `cancel` releases the timer and the link to the parent. Call it as soon as the work is finished, typically `defer cancel()`. `go vet` warns if you drop it (the `lostcancel` check).

Use `context.Cause(ctx)` to read the cause set by `WithCancelCause` and friends; it falls back to `ctx.Err()` if no cause was given.

### The tree

Cancellation flows **downward only**. Cancelling a child never affects the parent or siblings. A child's deadline can only be *earlier* than its parent's; asking for a longer timeout than the parent has left just gets the parent's deadline.

```mermaid
flowchart TD
  B["Background"] --> R["request ctx (r.Context)"]
  R --> T["WithTimeout 2s"]
  T --> DB["db query"]
  T --> V["WithValue requestID"]
  V --> S1["call service A"]
  V --> S2["call service B"]
  R -.->|"client disconnects: cancels all below"| T
```

### Checking for cancellation

A function honours a context in one of two ways:

1. **Pass it on** to something that already respects it: `db.QueryContext(ctx, ...)`, `http.NewRequestWithContext(ctx, ...)`, `exec.CommandContext(ctx, ...)`.
2. **Watch `ctx.Done()`** in your own loops and blocking `select`s, and return `ctx.Err()` when it fires.

```go
for _, item := range items {
	select {
	case <-ctx.Done():
		return ctx.Err()
	default: // not cancelled: keep going
	}
	process(item)
}
```

Cancellation in Go is **cooperative**: nothing is forcibly stopped. A function that ignores its context will just keep running.

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Handler
  participant D as Database
  C->>H: GET /report
  H->>D: QueryContext(ctx)
  C--xH: closes connection
  Note over H: r.Context() is cancelled
  H-->>D: driver aborts query
  D-->>H: error context canceled
  H-->>H: return early
```

### Values: use sparingly

`WithValue` is for **request-scoped** data that crosses API boundaries: request IDs, trace spans, the authenticated user. It is not for optional function parameters or dependencies like a logger or DB handle; pass those explicitly.

Keys should be an **unexported custom type** so other packages cannot collide with yours:

```go
type ctxKey int
const requestIDKey ctxKey = 0
```

Lookups walk up the chain one parent at a time, so deep chains with many values are slow-ish; that is fine for a handful of values.

### Conventions

- `ctx context.Context` is the **first parameter**, named `ctx`.
- Do **not store a context in a struct** field; pass it to each method call. (Exception: types whose lifetime is a single request, which the Go blog discusses.)
- Never pass `nil`. Use `context.TODO()` if unsure.
- Since Go 1.24, tests can use `t.Context()`, which is cancelled just before the test finishes.

## Example

### 1. Timeout on a slow operation

```go
package main

import (
	"context"
	"fmt"
	"time"
)

// slowWork pretends to do 200ms of work but respects cancellation.
func slowWork(ctx context.Context) (string, error) {
	select {
	case <-time.After(200 * time.Millisecond):
		return "done", nil
	case <-ctx.Done():
		return "", ctx.Err() // Canceled or DeadlineExceeded
	}
}

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel() // always release resources

	res, err := slowWork(ctx)
	fmt.Println("result:", res, "error:", err)
}
```

```text
result:  error: context deadline exceeded
```

### 2. Cancel all workers when one fails, with a cause

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

func worker(ctx context.Context, id int, fail context.CancelCauseFunc) {
	for step := 1; ; step++ {
		select {
		case <-ctx.Done():
			fmt.Printf("worker %d stopping\n", id)
			return
		case <-time.After(20 * time.Millisecond):
		}
		if id == 2 && step == 3 {
			fail(errors.New("worker 2: disk full")) // cancels everyone
			return
		}
	}
}

func main() {
	ctx, cancel := context.WithCancelCause(context.Background()) // Go 1.20+
	defer cancel(nil)

	var wg sync.WaitGroup
	for id := 1; id <= 3; id++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			worker(ctx, id, cancel)
		}()
	}
	wg.Wait()
	fmt.Println("err:  ", ctx.Err())
	fmt.Println("cause:", context.Cause(ctx))
}
```

Worker order varies:

```text
worker 1 stopping
worker 3 stopping
err:   context canceled
cause: worker 2: disk full
```

`errgroup.WithContext` (see [[concurrency-patterns]]) packages this exact pattern.

### 3. Real-world: HTTP handler with request ID and a downstream deadline

```go
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
	"time"
)

type ctxKey int

const requestIDKey ctxKey = 0

func withRequestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx := context.WithValue(r.Context(), requestIDKey, "req-123")
		next.ServeHTTP(w, r.WithContext(ctx)) // pass the enriched context on
	})
}

func lookupUser(ctx context.Context, id string) (string, error) {
	reqID, _ := ctx.Value(requestIDKey).(string) // type assertion; "" if missing
	log.SetFlags(0)
	log.Printf("[%s] looking up user %s", reqID, id)
	select {
	case <-time.After(10 * time.Millisecond): // pretend DB call
		return "Ada", nil
	case <-ctx.Done():
		return "", ctx.Err()
	}
}

func handler(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 500*time.Millisecond)
	defer cancel()
	name, err := lookupUser(ctx, r.PathValue("id"))
	if err != nil {
		http.Error(w, err.Error(), http.StatusGatewayTimeout)
		return
	}
	fmt.Fprintf(w, "hello %s\n", name)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /users/{id}", handler) // Go 1.22 pattern syntax
	srv := httptest.NewServer(withRequestID(mux))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/users/7")
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()
	var body [64]byte
	n, _ := resp.Body.Read(body[:])
	fmt.Print(resp.StatusCode, " ", string(body[:n]))
}
```

```text
[req-123] looking up user 7
200 hello Ada
```

## Pitfalls

- **Not calling `cancel`.** The timer and parent link live until the parent ends, which for `Background` is forever: a leak. Write `defer cancel()` on the very next line.
- **Ignoring `ctx` in your own loops.** Passing a context around is useless if nothing checks `Done()`. Long loops and blocking selects must watch it.
- **Using `context.Background()` deep inside a request.** It disconnects the work from the request's cancellation and deadline. Thread the incoming `ctx` through.
- **Starting background work with the request context.** Once the handler returns, `r.Context()` is cancelled and your goroutine's DB call fails. Use `context.WithoutCancel(ctx)` (Go 1.21+) or a fresh context with its own timeout.
- **Stuffing dependencies into `WithValue`.** Loggers, DB pools and config hidden in context make code hard to read and test. Pass them as parameters or struct fields.
- **Using built-in types as keys** like `"userID"`. Another package can use the same string and overwrite yours. Use an unexported key type.
- **Storing `ctx` in a struct.** The struct outlives one call and the context's meaning gets confused. Pass it per call.
- **Expecting a longer child timeout to extend the parent.** The earliest deadline in the chain always wins.

> **Note:** Context cancellation is a polite request, not a kill switch. It only works if every blocking call either takes `ctx` or selects on `ctx.Done()`.

## Revision questions

<details>
<summary>What do Done() and Err() return, and when?</summary>

`Done()` returns a channel that is closed when the context is cancelled or its deadline passes. `Err()` is `nil` while alive, then `context.Canceled` or `context.DeadlineExceeded`.

</details>

<details>
<summary>Why must you always call the cancel function, even if the work finished successfully?</summary>

It releases the resources tied to the derived context: the timer for timeouts and the parent's reference to the child. Without it they linger until the parent is cancelled, which may be never.

</details>

<details>
<summary>What happens if a parent has 1 second left and you call WithTimeout(parent, 5*time.Second)?</summary>

The child is still cancelled after about 1 second, because cancellation of the parent always propagates. A child can shorten the deadline but never extend it.

</details>

<details>
<summary>Why should context keys be an unexported custom type?</summary>

Value lookup compares keys with `==` including type. A private type means no other package can create an equal key, so there are no accidental collisions.

</details>

<details>
<summary>What would happen if a handler launched a goroutine using r.Context() to write an audit log after responding?</summary>

When the handler returns, the request context is cancelled, so the audit write would likely fail with `context canceled`. Use `context.WithoutCancel(r.Context())` plus its own timeout.

</details>

<details>
<summary>Practical task: write a function that sums a slice but returns early with ctx.Err() if cancelled.</summary>

```go
func sum(ctx context.Context, xs []int) (int, error) {
	total := 0
	for i, x := range xs {
		if i%1000 == 0 { // check periodically, not every item
			if err := ctx.Err(); err != nil {
				return 0, err
			}
		}
		total += x
	}
	return total, nil
}
```

</details>

## Related

- [[goroutines-and-channels]]
- [[concurrency-patterns]]
- [[http-servers-go]]
- [[databases-go]]
- [[error-handling-go]]
