---
title: "defer, panic and recover"
summary: "How defer schedules cleanup (LIFO order, arguments evaluated immediately, loop pitfalls), what panic does to a goroutine, how recover turns a panic back into an error, when to panic versus return an error, and protecting HTTP handlers and goroutines."
parent: error-handling-go
order: 10
level: intermediate
tags: [golang, errors, defer, panic, recover]
updated: 2026-12-09
sources:
  - https://go.dev/blog/defer-panic-and-recover
  - https://go.dev/ref/spec#Defer_statements
  - https://go.dev/ref/spec#Handling_panics
  - https://pkg.go.dev/net/http#Server
  - https://go.dev/doc/effective_go#recover
---

## TL;DR

`defer f()` schedules a function call to run when the surrounding function returns, which is how Go guarantees cleanup such as closing files and unlocking mutexes. Deferred calls run last-in-first-out, and their arguments are evaluated at the `defer` statement, not when they run. `panic` aborts normal execution and unwinds the stack running deferred calls; `recover`, called directly inside a deferred function, stops the panic. Use ordinary `error` values for expected failures and keep panics for programmer bugs and impossible states; at boundaries such as HTTP handlers and goroutines, recover so one failure does not crash everything.

## Explained simply

### The problem, before any jargon

Most functions grab something and must give it back: open a file and close it, lock a mutex and unlock it. Write the cleanup at the bottom of the function and it is easy to miss. A function with five `return` statements needs the cleanup five times, and one forgotten copy leaks a file handle or leaves a lock held forever.

A second problem is the truly unexpected: indexing past the end of a slice, writing to a nil map, dividing an integer by zero. The program cannot sensibly carry on, but you still want files closed on the way out, and you may not want one bad web request to kill a server handling thousands of others.

Go answers both with three small tools: `defer` for guaranteed cleanup, `panic` for "something is badly wrong, stop", and `recover` for "I will handle this one here".

### The picture to keep in your head

Think of a kitchen in a large building.

- As you start each task, you stick a note on the wall: "turn off the stove", "wash the pan". That note is a **deferred call**. Writing `defer f.Close()` sticks up a note saying "close this file when I leave".
- When you leave the kitchen, for any reason, you follow the notes from the **newest to the oldest**. This is **LIFO** (last in, first out) order.
- A note records exactly what was written when you stuck it up. If it says "put out 3 plates", it stays 3 even if you later lay out 5. In Go: **arguments are evaluated at the `defer` line**. A note that says "count the plates now" is read fresh when you leave: that is a deferred **closure** (`defer func() { ... }()`), which reads variables when it runs.
- A **panic** is the fire alarm. You stop your task immediately, follow your sticky notes on the way out, then the floor below does the same, and so on down the building. Leaving floor by floor like this is called **unwinding** the call stack.
- **`recover`** is a fire marshal at one floor's exit who says "false alarm, I have this". Everyone below that floor carries on with their normal day. The marshal only works if they are standing in a deferred function, the only place still running during a panic.
- If no marshal is found, the alarm reaches the street: the program prints the panic and a **stack trace** (the list of floors it passed through) and exits with status 2.
- An ordinary **error** is someone saying "we are out of milk": an expected event you plan for, not a reason to evacuate.

Where the analogy breaks: each **goroutine** (a lightweight thread) is its own building. A marshal in `main` cannot stop an alarm in a goroutine you started, and if that alarm reaches the street, the whole program dies, not just that goroutine.

### Step by step: when do the notes run?

```go
func main() {
	i := 1
	defer fmt.Println("deferred arg:", i)
	defer func() { fmt.Println("closure sees:", i) }()
	i = 2
	for n := 1; n <= 3; n++ {
		defer fmt.Println("loop defer", n)
	}
	fmt.Println("main body done, i =", i)
}
```

1. `i` is 1. The first `defer` evaluates its arguments now, so the note reads "print deferred arg: 1". Stack: [arg 1].
2. The second `defer` sticks up a closure. Nothing is evaluated yet. Stack: [arg 1, closure].
3. `i` becomes 2.
4. The loop sticks up three notes with `n` = 1, 2, 3, each evaluated at its own `defer` line. Stack: [arg 1, closure, loop 1, loop 2, loop 3].
5. The body prints `main body done, i = 2`.
6. `main` returns, and the notes run newest first:

| Order | Note | Prints |
| --- | --- | --- |
| 1 | loop 3 | `loop defer 3` |
| 2 | loop 2 | `loop defer 2` |
| 3 | loop 1 | `loop defer 1` |
| 4 | closure | `closure sees: 2` (reads `i` now) |
| 5 | arg 1 | `deferred arg: 1` (captured earlier) |

If you can reproduce that table on paper, you understand `defer`.

### Step by step: turning a panic into an error

```go
func safeDivide(a, b int) (result int, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	return a / b, nil
}
```

1. `safeDivide(10, 2)`: the closure is stuck up, `10 / 2` is 5, the function returns `5, nil`. The closure runs, `recover()` returns `nil` (no alarm), nothing changes.
2. `safeDivide(1, 0)`: the closure is stuck up, then `1 / 0` raises a runtime panic before `return` finishes.
3. The function stops. Its deferred closure runs. `recover()` returns the panic value, "runtime error: integer divide by zero", and the alarm stops here.
4. The closure sets the **named result** `err`. Because `result` and `err` have names, deferred code can change them after the panic.
5. The caller receives `0, recovered: runtime error: integer divide by zero`, an ordinary error.

### Panic or error?

The Go rule: **expected failures are errors; bugs are panics.** Bad user input, a missing file or a network timeout are normal, so return an `error` and let the caller decide. Panic only for states that should be impossible, or at startup when a hard-coded value is broken (`regexp.MustCompile` with a typo). Libraries should not let panics escape their public functions.

### Two traps worth knowing early

- **`defer` in a loop.** Notes run when the *function* returns, not at the end of each loop pass. Opening 10,000 files in a loop with `defer f.Close()` keeps all 10,000 open until the end. Move the loop body into its own small function.
- **`recover` in the wrong place.** It only works when called directly inside the deferred function. `defer recover()` or a helper called from the deferred function does not stop the panic.

### When you will meet this

- Every `os.Open`, `mu.Lock()` or `rows, err := db.Query(...)` is followed by a `defer` to close or unlock.
- Wrapping errors on every return path with a deferred closure and a named `err` result.
- HTTP servers: `net/http` already recovers handler panics and logs them; you add middleware to return a clean 500.
- Background workers started with `go`: each needs its own deferred `recover`, or one bug crashes the process.
- Reading a crash log: "panic: ... goroutine 1 [running]" followed by a stack trace tells you which floor the alarm started on.

## Core idea

### defer: run this later, no matter what

A **defer statement** pushes a function call onto a per-function stack. When the function returns, whether normally, through `return`, or because of a panic, the deferred calls run. This puts cleanup right next to the acquisition it belongs to:

```go
f, err := os.Open(name)
if err != nil {
	return err
}
defer f.Close() // runs on every return path below
```

Three rules explain nearly everything about `defer`:

1. **LIFO order.** Deferred calls run in last-in-first-out order, like stacked plates. A resource acquired later is released earlier, matching the usual dependency order.
2. **Arguments are evaluated immediately.** `defer fmt.Println(i)` captures the value of `i` when the `defer` line executes. The function value and its receiver are also evaluated then. Only the call itself is postponed.
3. **Closures see the latest variable value.** `defer func() { fmt.Println(i) }()` evaluates nothing up front; when the closure finally runs it reads `i` as it is at that time.

```mermaid
flowchart TD
  A["function starts"] --> B["defer A: push"]
  B --> C["defer B: push"]
  C --> D["defer C: push"]
  D --> E["return"]
  E --> F["run C"]
  F --> G["run B"]
  G --> H["run A"]
  H --> I["function exits"]
```

A deferred function can also modify the function's **named result parameters**, because it runs after the return value is set but before the function really exits. This is the standard way to wrap or annotate an error on all return paths:

```go
func load(path string) (err error) {
	defer func() {
		if err != nil {
			err = fmt.Errorf("load %s: %w", path, err)
		}
	}()
	// ...
	return errors.New("boom")
}
```

Defer cost is small: since Go 1.14 most defers are "open-coded" and cost close to a normal call. Still, a defer inside a loop is not open-coded, and more importantly it does not run until the **function** returns, which leads to the classic loop pitfall below.

### panic: stop the world, politely

A **panic** is Go's mechanism for unrecoverable run-time errors. It is raised automatically by things like an out-of-range slice index, a nil map write, a nil pointer dereference, a failed type assertion `x.(T)`, division of integers by zero, or closing a closed channel. You can raise one yourself with the built-in `panic(v)`, where `v` can be any value (often an `error` or string).

When a panic occurs in a goroutine:

1. The current function stops running immediately.
2. Its deferred calls run, as for a normal return.
3. The panic continues up to the caller, which also runs its deferred calls, and so on up the call stack. This is called **unwinding**.
4. If it reaches the top of the goroutine without being recovered, the program prints the panic value and a **stack trace** to stderr and exits with status 2. It does not matter that other goroutines were healthy; the whole process dies.

### recover: catching a panic

The built-in **`recover()`** returns the value passed to `panic` and stops the unwinding, but only when called **directly by a deferred function** while the goroutine is panicking. Called anywhere else, or when there is no panic, it returns `nil`. After a recover the function that deferred it returns normally to its caller (with named results whatever they hold at that point).

```go
func safeDivide(a, b int) (result int, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	return a / b, nil // panics when b == 0
}
```

```mermaid
stateDiagram-v2
  [*] --> Running
  Running --> Panicking: "panic called or runtime error"
  Panicking --> Panicking: "run next deferred call"
  Panicking --> Recovered: "deferred call invokes recover"
  Panicking --> Crashed: "stack exhausted"
  Recovered --> Running: "caller continues normally"
  Crashed --> [*]: "print trace, exit 2"
```

Since Go 1.21 you can also call `panic(nil)`; it is converted into a `*runtime.PanicNilError` so `recover` never returns `nil` for a real panic. Since Go 1.25, if a panic is recovered and re-panicked with the same value, the crash message is shortened to `panic: ... [recovered, repanicked]` instead of printing the value twice.

### panic or error?

The Go convention is: **expected failures are errors; bugs are panics.**

| Return an `error` when | Panic when |
| --- | --- |
| input can be bad (user, network, file, parse) | an invariant that should be impossible is violated |
| the caller can decide what to do | continuing could corrupt data |
| the failure is part of normal operation | program start-up cannot proceed (`regexp.MustCompile`, `template.Must`) |
| the code is a library others call | you are inside a package that uses panic internally and converts to error at its API edge (as `encoding/json` does) |

Libraries should almost never let a panic escape across their public API. A `Must...` function that panics on bad constant input, evaluated at package initialisation, is the common acceptable exception: if the hard-coded regular expression is wrong, you want to know on first run.

### Recovering in HTTP handlers and goroutines

The standard `net/http` server runs each request in its own goroutine and **recovers panics from handlers itself**: it logs the stack trace and closes that connection, so one bad request does not take down the server. That is why a panic in a handler appears as a log line but the process lives. For a proper API you usually add your own **recovery middleware** that logs, returns a 500 with a JSON body and perhaps records a metric. Note one exception: `http.ErrAbortHandler` is a special panic value used to abort a response silently.

Goroutines you start yourself get no such protection. A panic in a goroutine you launched with `go` crashes the whole process unless that goroutine defers its own `recover`. A `recover` in `main` cannot catch it, because panics do not cross goroutine boundaries. Wrap long-lived workers in a helper that recovers, logs and either restarts or reports the failure through a channel. Libraries such as `golang.org/x/sync/errgroup` do not recover for you; recovering is your job.

### Re-panicking and runtime errors

A recovered value is `any`. For a runtime panic it is a `runtime.Error`, so you can test `if re, ok := r.(runtime.Error)`. A common pattern is to recover, handle only the panics you expected, and **re-panic** anything else with `panic(r)`. Do not swallow panics silently: you can hide data corruption. Always log the stack, available with `debug.Stack()` from `runtime/debug`.

## Example

### Example 1: order and evaluation time of defer

```go
package main

import "fmt"

func main() {
	i := 1
	defer fmt.Println("deferred arg:", i) // i is evaluated NOW (1)
	defer func() {
		fmt.Println("closure sees:", i) // i is read when the closure runs
	}()

	i = 2

	for n := 1; n <= 3; n++ {
		defer fmt.Println("loop defer", n) // runs last-in-first-out
	}
	fmt.Println("main body done, i =", i)
	fmt.Println(namedResult()) // deferred code can change named results
}

func namedResult() (x int) {
	defer func() { x *= 2 }() // runs after "return 21" sets x
	return 21
}
```

Expected output:

```text
main body done, i = 2
42
loop defer 3
loop defer 2
loop defer 1
closure sees: 2
deferred arg: 1
```

The `Println` of 42 happens in the body; all deferred calls fire when `main` returns, in reverse order of registration.

### Example 2: the loop pitfall and its fix

```go
package main

import (
	"fmt"
	"os"
)

// BAD: with 10,000 files, all descriptors stay open until the function ends.
func readAllBad(paths []string) {
	for _, p := range paths {
		f, err := os.Open(p)
		if err != nil {
			continue
		}
		defer f.Close() // does NOT run at end of each iteration
		_ = f
	}
}

// GOOD: put the loop body in its own function so defer runs per file.
func readOne(p string) error {
	f, err := os.Open(p)
	if err != nil {
		return err
	}
	defer f.Close() // runs when readOne returns
	buf := make([]byte, 5)
	n, _ := f.Read(buf)
	fmt.Printf("%s: %q\n", p, buf[:n])
	return nil
}

func main() {
	os.WriteFile("a.txt", []byte("alpha"), 0o644)
	os.WriteFile("b.txt", []byte("bravo"), 0o644)
	for _, p := range []string{"a.txt", "b.txt", "missing.txt"} {
		if err := readOne(p); err != nil {
			fmt.Println("error:", err)
		}
	}
	readAllBad(nil) // shown only for contrast
}
```

Expected output:

```text
a.txt: "alpha"
b.txt: "bravo"
error: open missing.txt: no such file or directory
```

An alternative to a helper function is an immediately invoked closure `func() { ...; defer f.Close() }()` in the loop body, or calling `f.Close()` explicitly at the end of each iteration.

### Example 3: recover in a function, a goroutine and an HTTP handler

```go
package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"runtime/debug"
	"sync"
)

// safeDivide converts a runtime panic into an ordinary error.
func safeDivide(a, b int) (res int, err error) {
	defer func() {
		if r := recover(); r != nil {
			err = fmt.Errorf("recovered: %v", r)
		}
	}()
	return a / b, nil
}

// go runs fn in a goroutine that cannot crash the process.
func safeGo(wg *sync.WaitGroup, fn func()) {
	wg.Add(1)
	go func() {
		defer wg.Done()
		defer func() {
			if r := recover(); r != nil {
				fmt.Printf("worker panic: %v (stack %d bytes)\n", r, len(debug.Stack()))
			}
		}()
		fn()
	}()
}

// recoverMiddleware wraps any handler with panic protection.
func recoverMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				fmt.Println("handler panic:", rec)
				http.Error(w, "internal error", http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func main() {
	fmt.Println(safeDivide(10, 2))
	fmt.Println(safeDivide(1, 0))

	var wg sync.WaitGroup
	safeGo(&wg, func() {
		var m map[string]int
		m["x"] = 1 // panic: assignment to entry in nil map
	})
	wg.Wait()

	h := recoverMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		panic("db exploded")
	}))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	fmt.Println("status:", rec.Code)
}
```

Expected output (the stack size varies):

```text
5 <nil>
0 recovered: runtime error: integer divide by zero
worker panic: assignment to entry in nil map (stack 1234 bytes)
handler panic: db exploded
status: 500
```

## Pitfalls

- **`defer` in a loop.** Deferred calls pile up until the whole function returns, holding file handles or locks far too long. Move the body into a helper function, or call the cleanup explicitly each iteration.
- **Expecting arguments to be evaluated late.** `defer log.Println(time.Since(start))` prints about zero because `time.Since` ran at the defer line. Wrap it in a closure: `defer func() { log.Println(time.Since(start)) }()`.
- **Ignoring errors from deferred calls.** `defer f.Close()` on a file you wrote may lose a flush error. For writes, check it: `defer func() { if cerr := f.Close(); err == nil { err = cerr } }()` using a named result.
- **Calling `recover` in the wrong place.** It only works when invoked directly by the deferred function. `defer recover()` does nothing useful, and a helper called by the deferred function also does not recover. Write `defer func() { recover() }()` with the call inside the closure.
- **Expecting a recover to catch another goroutine's panic.** It cannot; each goroutine needs its own deferred recover, otherwise the process dies. Wrap `go` statements with a helper like `safeGo`.
- **Using panic for ordinary errors.** Callers cannot handle or test for it with `errors.Is`, and it hurts API stability. Return an `error`, and reserve panic for bugs and `Must` initialisation.
- **Swallowing panics silently.** `recover()` with no logging hides memory corruption and logic bugs. Log the value and `debug.Stack()`, report metrics, and re-panic what you do not recognise.

> **Note:** A panic with a stack trace is not always a bug in your code: out-of-memory, concurrent map writes and deadlocks ("all goroutines are asleep") are **fatal errors**, not panics. They cannot be recovered at all, so prevent them with correct synchronisation (see [[sync-package]]).

## Revision questions

<details>
<summary>In what order do deferred calls run, and when are their arguments evaluated?</summary>

Last-in-first-out, when the surrounding function returns. The function value and arguments are evaluated at the `defer` statement itself, so `defer fmt.Println(i)` prints the value `i` had at that line, unlike a closure, which reads variables when it runs.

</details>

<details>
<summary>What is wrong with using defer inside a long loop, and how do you fix it?</summary>

Deferred calls run only when the enclosing function returns, so resources opened in each iteration stay open (and locks stay held) until the loop is done. Extract the loop body into its own function, or use an immediately invoked closure, so the defer runs per iteration.

</details>

<details>
<summary>How exactly does recover work, and where must it be called?</summary>

`recover()` returns the panic value and stops unwinding only if it is called directly inside a deferred function while the goroutine is panicking; otherwise it returns nil. The function that deferred the recover then returns normally to its caller, and named result values can be set by the deferred function.

</details>

<details>
<summary>When should you panic and when should you return an error?</summary>

Return an error for anything that can reasonably fail at runtime: bad input, I/O, network. Panic for programmer mistakes and impossible states, or during initialisation with `Must...` helpers. Libraries should convert internal panics to errors before returning to the caller.

</details>

<details>
<summary>Does a panic in a goroutine you started crash the whole program? How do you prevent that?</summary>

Yes. An unrecovered panic in any goroutine terminates the process, and `main` cannot recover it. Add `defer func() { if r := recover(); r != nil { ... } }()` at the top of each goroutine (usually through a helper) and log or report the failure.

</details>

<details>
<summary>What does net/http do if a handler panics?</summary>

The server recovers it per connection, logs the panic and stack trace, and closes the connection, so the process continues. Production services usually add recovery middleware to return a clean 500 response and record metrics.

</details>

## Related

- [[error-handling-go]] for the `error` interface, wrapping and `errors.Is`
- [[goroutines-and-channels]] for why panics do not cross goroutine boundaries
- [[http-servers-go]] for middleware in which recovery usually lives
- [[sync-package]] for `defer mu.Unlock()` and other defer idioms
- [[functions-go]] for closures and named results used by deferred functions
- [[context]] for cancellation instead of panics in long-running work
