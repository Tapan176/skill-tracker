---
title: "Logging with log/slog"
summary: "Structured logging in Go: the old log package versus log/slog (Go 1.21+), Text and JSON handlers, attributes, levels, groups, context, writing a custom handler, and how slog compares with zap and zerolog."
parent: null
order: 75
level: intermediate
tags: [golang, logging, observability]
updated: 2026-12-08
sources:
  - https://pkg.go.dev/log/slog
  - https://go.dev/blog/slog
  - https://pkg.go.dev/log
  - https://github.com/golang/example/tree/master/slog-handler-guide
  - https://pkg.go.dev/testing/slogtest
---

## TL;DR

The classic `log` package prints lines of free text. **`log/slog`** (standard library since **Go 1.21**) prints **structured** records: a message, a **level**, and key-value **attributes**, written by a **handler** as readable text or as JSON for log systems. Create a logger with `slog.New(slog.NewJSONHandler(os.Stdout, opts))`, add context with `logger.With(...)`, group fields with `slog.Group`, pass a `context.Context` with `InfoContext`, and plug in a custom `slog.Handler` when you need special behaviour. For most services slog is enough; zap and zerolog still win on raw speed.

## Core idea

### Why structured logging

A line such as `2026/12/08 user ada paid 30 EUR` is easy for a human but hard for a machine: finding all payments over 20 EUR means writing a regular expression that breaks as soon as someone changes the wording. **Structured logging** keeps the message constant and puts the variable parts in named fields:

```json
{"time":"2026-12-08T09:00:00Z","level":"INFO","msg":"payment","user":"ada","amount":30,"currency":"EUR"}
```

Log platforms (Loki, Elasticsearch, Cloud Logging, Datadog) index those fields so you can filter and aggregate. This is the foundation of observability ([[backend/observability]]).

### The log package and its limits

The `log` package offers `log.Println`, `log.Printf`, `log.Fatal` (logs then calls `os.Exit(1)`), and `log.Panic`. You can set a prefix and flags, and write to any `io.Writer`. It has no levels, no fields, no JSON, and no way to carry a request ID. It is fine for tiny tools and scripts, and `log.Fatal` is still a convenient way to exit from `main`.

### Anatomy of slog

slog has three parts:

- **Logger** (`*slog.Logger`): what your code calls. Methods: `Debug`, `Info`, `Warn`, `Error`, their `...Context` variants, `Log`, and `LogAttrs`.
- **Handler** (`slog.Handler` interface): decides how records are formatted and where they go. The standard library ships `TextHandler` (`key=value` pairs) and `JSONHandler`.
- **Record** (`slog.Record`): one log event: time, level, message, attributes, and the call site.

The package also has a **default logger** used by top-level functions such as `slog.Info("...")`. By default it behaves like `log` (text line, Info level). `slog.SetDefault(l)` replaces it and, importantly, **also redirects the old `log` package** through your handler, so legacy `log.Println` calls become structured too.

### Levels

A **level** is an integer severity. Built-in constants:

| Level | Value | Use |
| --- | --- | --- |
| `slog.LevelDebug` | -4 | Developer detail, off in production |
| `slog.LevelInfo` | 0 | Normal events (the default minimum) |
| `slog.LevelWarn` | 4 | Something odd but handled |
| `slog.LevelError` | 8 | An operation failed |

The gaps of 4 leave room for custom levels such as `Trace = -8`. Set the minimum with `HandlerOptions.Level`. To change it at run time (an admin endpoint, a signal handler) use a **`slog.LevelVar`**, a level you can `Set` safely from any goroutine. `slog.SetLogLoggerLevel` (Go 1.22) sets the level used when the legacy `log` package is bridged into slog.

### Attributes

An **attribute** (`slog.Attr`) is a key and a value. You can pass them two ways:

1. **Alternating key-value pairs:** `logger.Info("paid", "user", "ada", "amount", 30)`. Short, but a dangling or mistyped key becomes `!BADKEY` and `go vet` is the only protection.
2. **Typed attributes:** `logger.Info("paid", slog.String("user", "ada"), slog.Int("amount", 30))`. Safer.

For the hot path, `logger.LogAttrs(ctx, slog.LevelInfo, "paid", slog.String(...), ...)` takes only `Attr` values and avoids some allocations.

Values can be strings, numbers, bools, `time.Time`, `time.Duration`, errors, nested groups, and any value (formatted by the handler). A type can implement **`slog.LogValuer`** (`LogValue() slog.Value`) to control how it is logged, which is the right place to **redact secrets**.

### With, groups and ReplaceAttr

- **`logger.With(args...)`** returns a new logger that adds those attributes to every record. Do this once per request or component (`log := slog.With("service", "billing")`). Handlers process the shared attributes once, which is cheaper than repeating them on each call.
- **Groups** nest attributes under a name. `slog.Group("client", ...)` groups for one record; `logger.WithGroup("http")` namespaces everything logged afterwards. JSON shows nested objects; Text shows `http.client.ip=...`.
- **`HandlerOptions.ReplaceAttr`** is a hook that sees every attribute (including the built-in time, level, message and source) before output. Use it to rename keys (`msg` to `message` for a vendor), remove the timestamp in tests, change level names, or mask values.
- **`HandlerOptions.AddSource`** adds the file and line of the call site.

### Context

`logger.InfoContext(ctx, ...)` passes a `context.Context` into the handler. The built-in handlers ignore it, but a **custom handler** can read request IDs, trace IDs or the authenticated user out of the context ([[context]]) and add them automatically, so you never thread a logger through every function. This is the idiomatic way to correlate logs with traces.

### Writing a custom handler

The `slog.Handler` interface has four methods:

```go
type Handler interface {
	Enabled(context.Context, slog.Level) bool
	Handle(context.Context, slog.Record) error
	WithAttrs(attrs []slog.Attr) slog.Handler
	WithGroup(name string) slog.Handler
}
```

`Enabled` lets the logger skip building the record entirely. `Handle` formats and outputs it. `WithAttrs` and `WithGroup` return a new handler that remembers the extra attributes or group. Writing all of that by hand is error prone (grouping rules are subtle), so the usual approach is **embedding**: wrap an existing handler and override only `Handle`, as in Example 3. If you do build one from scratch, validate it with `testing/slogtest`. Third-party handlers exist for pretty console output, Slack, OpenTelemetry and more.

Other useful handler options in the standard library: `slog.DiscardHandler` (Go 1.24) to silence logs in tests, and `slog.NewLogLogger` to hand a `*log.Logger` to code that insists on one (for example `http.Server.ErrorLog`).

### slog versus zap and zerolog

**zap** (Uber) and **zerolog** predate slog and are built for minimum allocations. Both still have a real speed edge in micro-benchmarks, though slog narrowed the gap, especially with `LogAttrs`.

| | `log` | `log/slog` | zap | zerolog |
| --- | --- | --- | --- | --- |
| Dependency | stdlib | stdlib (1.21+) | third-party | third-party |
| Structured | no | yes | yes | yes |
| Levels | no | 4 plus custom | yes | yes |
| JSON output | no | `JSONHandler` | yes | yes (default) |
| API style | printf | key-value or `Attr` | `zap.String()` fields or sugared | fluent chain `log.Info().Str().Msg()` |
| Speed | fine | good | very fast | very fast |
| Ecosystem | none | growing, common interface | large, sampling, rotation hooks | small and focused |

A key point: slog defines a **common front end** (`slog.Handler`). You can write libraries against `*slog.Logger` and let applications choose the backend. Adapters exist to run slog on top of zap (`go.uber.org/zap/exp/zapslog`) and zerolog (community handlers), so choosing slog does not lock you out of their performance. For a new project in December 2026 the default recommendation is slog; keep zap or zerolog if you already depend on them or have measured logging as a bottleneck.

```mermaid
flowchart LR
  A["logger.Info(msg, attrs)"] --> B{"Enabled for level?"}
  B -->|"no"| X["skip: no work done"]
  B -->|"yes"| C["Record: time, level, msg, attrs"]
  C --> D["Handler.Handle"]
  D --> E["TextHandler"]
  D --> F["JSONHandler"]
  D --> G["custom handler"]
  E --> O["io.Writer: stdout, file"]
  F --> O
  G --> O
```

```mermaid
classDiagram
  class Logger
  class Handler {
    <<interface>>
    Enabled()
    Handle()
    WithAttrs()
    WithGroup()
  }
  class TextHandler
  class JSONHandler
  class ContextHandler
  Logger --> Handler
  Handler <|.. TextHandler
  Handler <|.. JSONHandler
  Handler <|.. ContextHandler
  ContextHandler o-- Handler : wraps
```

## Explained simply

Think of a hospital. The old `log` package is a nurse scribbling free text on a sticky note: "patient ada paid 30". slog is a **form** with fixed boxes: event, severity, patient, amount. Anyone, including a computer, can find all forms where severity is high. The **handler** is the clerk who files the forms: one clerk types them neatly for humans (Text), another stores them as database rows (JSON), and a custom clerk stamps each with the visitor badge number from the door log (context). The **level** is a rule such as "only file warnings and worse today". `With` is pre-printing the ward name on a stack of forms so you do not rewrite it each time.

## Example

### 1. Text and JSON handlers, levels, and the log bridge

```go
package main

import (
	"log"
	"log/slog"
	"os"
	"time"
)

// dropTime removes the time attribute so the output below is reproducible.
func dropTime(groups []string, a slog.Attr) slog.Attr {
	if a.Key == slog.TimeKey && len(groups) == 0 {
		return slog.Attr{} // an empty Attr is omitted
	}
	return a
}

func main() {
	opts := &slog.HandlerOptions{Level: slog.LevelDebug, ReplaceAttr: dropTime}

	text := slog.New(slog.NewTextHandler(os.Stdout, opts))
	text.Debug("cache miss", "key", "user:7")
	text.Info("server started", "addr", ":8080", "tls", false)
	text.Warn("slow query", slog.Duration("took", 2*time.Second), slog.Int("rows", 1200))
	text.Error("save failed", "err", os.ErrNotExist)

	js := slog.New(slog.NewJSONHandler(os.Stdout, opts))
	js.Info("server started", "addr", ":8080", "tls", false)

	// Bridge: make the old log package print through slog.
	slog.SetDefault(js)
	log.Println("legacy message")
}
```

Expected output:

```text
level=DEBUG msg="cache miss" key=user:7
level=INFO msg="server started" addr=:8080 tls=false
level=WARN msg="slow query" took=2s rows=1200
level=ERROR msg="save failed" err="file does not exist"
{"level":"INFO","msg":"server started","addr":":8080","tls":false}
{"level":"INFO","msg":"legacy message"}
```

In real programs drop `ReplaceAttr` and the output includes `time=...` (Text) or `"time":"..."` (JSON). The last line shows the bridge: after `slog.SetDefault`, the legacy `log.Println` is emitted by the JSON handler at Info level.

### 2. With, LogValuer redaction, runtime level and groups

```go
package main

import (
	"log/slog"
	"os"
)

type User struct {
	ID       int
	Email    string
	Password string
}

// LogValue controls how User appears in logs: hide the password.
func (u User) LogValue() slog.Value {
	return slog.GroupValue(slog.Int("id", u.ID), slog.String("email", u.Email))
}

func main() {
	var level slog.LevelVar // starts at Info, can change at run time
	h := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: &level,
		ReplaceAttr: func(g []string, a slog.Attr) slog.Attr {
			if a.Key == slog.TimeKey && len(g) == 0 {
				return slog.Attr{}
			}
			return a
		},
	})
	logger := slog.New(h).With("service", "billing") // attached to every record

	logger.Debug("not shown at Info level")
	level.Set(slog.LevelDebug)
	logger.Debug("now visible")

	u := User{ID: 7, Email: "ada@x.io", Password: "hunter2"}
	logger.Info("login", "user", u)

	req := logger.WithGroup("http") // everything below nests under "http"
	req.Info("request", slog.String("method", "GET"), slog.Int("status", 200),
		slog.Group("client", slog.String("ip", "10.0.0.1")))
}
```

Expected output:

```text
{"level":"DEBUG","msg":"now visible","service":"billing"}
{"level":"INFO","msg":"login","service":"billing","user":{"id":7,"email":"ada@x.io"}}
{"level":"INFO","msg":"request","service":"billing","http":{"method":"GET","status":200,"client":{"ip":"10.0.0.1"}}}
```

The first `Debug` line is silent because the level starts at Info; after `level.Set(slog.LevelDebug)` it appears. The password never reaches the log because `LogValue` decides what `User` looks like.

### 3. A custom handler that adds a request ID from the context

```go
package main

import (
	"context"
	"log/slog"
	"os"
)

type ctxKey struct{}

func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, ctxKey{}, id)
}

// ContextHandler wraps another Handler and adds request_id from the context.
type ContextHandler struct{ slog.Handler }

func (h ContextHandler) Handle(ctx context.Context, r slog.Record) error {
	if id, ok := ctx.Value(ctxKey{}).(string); ok {
		r.AddAttrs(slog.String("request_id", id))
	}
	return h.Handler.Handle(ctx, r)
}

// WithAttrs and WithGroup must return our wrapper again, not the inner handler.
func (h ContextHandler) WithAttrs(a []slog.Attr) slog.Handler {
	return ContextHandler{h.Handler.WithAttrs(a)}
}
func (h ContextHandler) WithGroup(n string) slog.Handler {
	return ContextHandler{h.Handler.WithGroup(n)}
}

func main() {
	base := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		ReplaceAttr: func(g []string, a slog.Attr) slog.Attr {
			if a.Key == slog.TimeKey && len(g) == 0 {
				return slog.Attr{}
			}
			return a
		},
	})
	logger := slog.New(ContextHandler{base})

	ctx := WithRequestID(context.Background(), "req-42")
	logger.InfoContext(ctx, "handling request", "path", "/users")
	logger.Info("no context, no id")
}
```

Expected output:

```text
{"level":"INFO","msg":"handling request","path":"/users","request_id":"req-42"}
{"level":"INFO","msg":"no context, no id"}
```

Use it in an HTTP middleware: generate an ID, store it with `WithRequestID`, call `next.ServeHTTP(w, r.WithContext(ctx))`, and every handler that logs with `InfoContext(r.Context(), ...)` gets the ID for free ([[web-frameworks-go]]).

## Pitfalls

- **Odd number of key-value arguments.** `logger.Info("x", "key")` logs `!BADKEY`. Run `go vet` (it checks slog calls) or use typed `slog.String`-style attributes.
- **Forgetting the context variant.** `logger.Info` passes `context.Background()`, so a context-aware handler cannot see the request ID. Use `InfoContext(ctx, ...)` consistently.
- **Logging secrets and big objects.** Passwords, tokens and whole request bodies end up in log storage. Implement `LogValue` on sensitive types, or redact in `ReplaceAttr`.
- **Expensive arguments evaluated at disabled levels.** `logger.Debug("x", "dump", expensive())` runs `expensive()` even when Debug is off. Guard with `logger.Enabled(ctx, slog.LevelDebug)` or pass a `LogValuer` that computes lazily.
- **Wrong WithGroup interaction.** Attributes added after `WithGroup("http")` are nested under `http`, including ones added by a custom handler's `Handle`. Plan where request-level IDs sit relative to groups.
- **Custom handler that drops WithAttrs.** If your wrapper embeds `slog.Handler` but does not override `WithAttrs` and `WithGroup`, `logger.With(...)` returns the inner handler and your `Handle` override silently disappears. Override both to return your wrapper, as in Example 3.
- **Using `log.Fatal` deep in libraries.** It skips deferred functions and exits the process. Return errors instead and let `main` decide ([[error-handling-go]]).
- **Concurrent writes to one file.** The built-in handlers serialise writes with a mutex, but two separate handlers writing to one file can interleave. Share one handler.

> **Note:** Logs are for events you want to read later, metrics are for counting, and traces follow one request across services. Log with enough fields (request ID, user ID, operation) to join the three, but not so many that every line is huge.

## Revision questions

<details>
<summary>What is structured logging and what does slog add over the log package?</summary>

Structured logging records a constant message plus named key-value attributes instead of a formatted sentence, so tools can filter and aggregate by field. `log/slog` adds levels, attributes, groups, JSON and text handlers, context support, and a pluggable `Handler` interface, none of which the `log` package has.

</details>

<details>
<summary>What are the four slog levels and how do you change the level at run time?</summary>

Debug (-4), Info (0), Warn (4) and Error (8), with room for custom levels in between. Set the minimum in `HandlerOptions.Level`; to change it while running, give the handler a `*slog.LevelVar` and call `Set` on it.

</details>

<details>
<summary>How do With, WithGroup and slog.Group differ?</summary>

`With` returns a logger that adds given attributes to every future record. `WithGroup` returns a logger that nests all future attributes under a group name. `slog.Group` builds a single group attribute for one record.

</details>

<details>
<summary>How would you add a request ID to every log line without passing it around?</summary>

Store the ID in the request context in middleware, log with the `...Context` methods, and use a custom handler (wrapping a standard one) whose `Handle` reads the ID from the context and calls `r.AddAttrs`. Override `WithAttrs` and `WithGroup` so the wrapper survives `With`.

</details>

<details>
<summary>How do you stop a struct from leaking a password into logs?</summary>

Implement `LogValue() slog.Value` on the type and return only safe fields, for example with `slog.GroupValue`. Alternatively redact keys in `HandlerOptions.ReplaceAttr`.

</details>

<details>
<summary>When would you still choose zap or zerolog over slog?</summary>

When logging is a measured bottleneck, you need features slog lacks such as built-in sampling, or the codebase already depends on them. Even then you can often keep slog as the API and use an adapter handler such as zapslog, so libraries remain backend-agnostic.

</details>

## Related

- [[context]] for the values and cancellation a context-aware handler reads
- [[web-frameworks-go]] for logging middleware in HTTP services
- [[error-handling-go]] for errors worth logging, and `log.Fatal` alternatives
- [[http-servers-go]] for request handling and `http.Server.ErrorLog`
- [[testing-go]] for silencing or capturing logs in tests
- [[profiling-go]] for diagnosing performance beyond logs
- [[backend/observability]] for how logs fit with metrics and traces
