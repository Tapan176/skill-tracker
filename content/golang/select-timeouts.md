---
title: "Select, timeouts and tickers"
summary: "Use select to wait on several channels at once: default for non-blocking operations, time.After and timers for timeouts, tickers for periodic work, nil channels to switch cases off, and how to avoid deadlocks."
parent: goroutines-and-channels
order: 40
level: intermediate
tags: [golang, concurrency, channels]
updated: 2026-12-08
sources:
  - https://go.dev/ref/spec#Select_statements
  - https://pkg.go.dev/time#After
  - https://pkg.go.dev/time#Ticker
  - https://pkg.go.dev/time#Timer
  - https://go.dev/blog/pipelines
---

## TL;DR

`select` lets one goroutine wait on several channel operations at once and run whichever is ready first. Add a `default` case to make it non-blocking, or a `case <-time.After(d)` to give up after a deadline. Tickers fire repeatedly, timers fire once, and a `nil` channel in a `select` is never ready, which is the trick for switching a case off. A program where every goroutine is blocked forever is a **deadlock**, and Go detects the total version of it at run time.

## Core idea

This page builds on [[goroutines-and-channels]]. A **channel** is a typed pipe between goroutines, and a plain send (`ch <- v`) or receive (`<-ch`) **blocks**, meaning the goroutine pauses until the other side is ready. That is fine when you wait for exactly one thing. Real programs usually wait for several: a result, a cancel signal, a timeout. `select` solves that.

### The select statement

`select` looks like a `switch`, but every `case` is a channel operation (a send or a receive):

```go
select {
case v := <-results:     // a receive
	fmt.Println("result", v)
case errs <- err:        // a send
	fmt.Println("error reported")
case <-done:             // a receive that ignores the value
	return
}
```

The rules, straight from the language spec:

1. All channel expressions and send values are evaluated **once**, in source order, when the `select` begins.
2. The statement **blocks** until at least one case can proceed.
3. If several cases are ready, Go picks one **uniformly at random**. There is no priority by position, so no case can starve the others.
4. If none is ready and there is a `default` case, the `default` runs immediately; otherwise the goroutine sleeps.
5. A `select {}` with no cases blocks forever.

Receiving can use the two-value form `v, ok := <-ch` inside a case. `ok` is `false` once the channel is **closed** and drained.

### The default case: non-blocking operations

A `default` case runs when nothing else is ready, so the whole `select` never blocks. This gives you a **try-send** and a **try-receive**:

```go
select {
case ch <- v:
	// sent
default:
	// channel full or no receiver: drop the value or do something else
}
```

Use it for "do this if possible, otherwise skip" logic such as dropping log lines when a buffer is full. Be careful with `default` inside a `for` loop: the loop spins at 100% CPU because it never waits (see Pitfalls).

### Timeouts with time.After

`time.After(d)` returns a channel that receives the current time once, after duration `d`. Because it is just a channel, it slots into `select`:

```go
select {
case res := <-work:
	fmt.Println(res)
case <-time.After(2 * time.Second):
	fmt.Println("timed out")
}
```

This is the classic timeout pattern. Two things to know:

- The timeout covers only the `select`. The goroutine producing `work` keeps running unless you tell it to stop. In real code pass a [[context]] with a deadline (`context.WithTimeout`) so the worker is cancelled, not just abandoned.
- Before **Go 1.23**, a `time.After` timer that had not fired stayed alive until it expired, so calling it in a hot loop leaked memory. Since Go 1.23 unreferenced timers are garbage collected even if they have not fired, which removed most of that worry. If your `go.mod` says an older `go` version, the old behaviour still applies.

### Timers and tickers

A **timer** fires once. A **ticker** fires repeatedly at a fixed interval.

| Type | Create | Fires | Stop it with |
| --- | --- | --- | --- |
| `*time.Timer` | `time.NewTimer(d)` | Once, on channel `t.C` | `t.Stop()`, `t.Reset(d)` to reuse |
| `*time.Ticker` | `time.NewTicker(d)` | Every `d`, on channel `t.C` | `t.Stop()` |
| `<-chan Time` | `time.After(d)` | Once | Cannot be stopped; use a Timer if you need that |
| `<-chan Time` | `time.Tick(d)` | Every `d` | Cannot be stopped; use a Ticker instead |

Always call `ticker.Stop()` (usually with `defer`) when you are done, or the runtime keeps feeding it. A ticker drops ticks if the receiver is slow: it never queues a backlog, so a slow loop just misses beats.

`time.NewTimer` is the better choice than `time.After` when the select sits in a loop and you want to reset the deadline each iteration, for example "stop if no message arrives for 5 seconds" (an **idle timeout**).

### Nil channels in select

A **nil channel** is a channel variable that was declared but never created with `make`. Sending to or receiving from it blocks forever. Inside `select` that means a case on a nil channel is simply **never ready**. You can set a channel variable to `nil` to disable its case:

```go
for a != nil || b != nil {
	select {
	case v, ok := <-a:
		if !ok { a = nil; continue } // a is closed: stop listening to it
		fmt.Println("a:", v)
	case v, ok := <-b:
		if !ok { b = nil; continue }
		fmt.Println("b:", v)
	}
}
```

Without the `a = nil` step, a closed channel would be "ready" forever (it returns the zero value instantly) and the loop would spin.

### Closing channels and select

Closing is a **broadcast**. `close(ch)` wakes every goroutine waiting on `<-ch`, which makes a closed channel ideal as a "stop" signal: `case <-quit:` in each worker, one `close(quit)` in the controller. The standard library's `ctx.Done()` is exactly this pattern.

Rules to remember: only the sender should close; sending on a closed channel panics; closing a closed or nil channel panics; receiving from a closed channel never blocks.

### Buffered vs unbuffered inside select

The channel type changes when a send case is ready:

| Channel | Send case ready when | Receive case ready when |
| --- | --- | --- |
| Unbuffered | A receiver is already blocked waiting | A sender is already blocked waiting |
| Buffered (cap n) | Buffer has free space | Buffer has at least one value |
| Closed | Never (it panics if chosen) | Always (zero value) |
| Nil | Never | Never |

A common trick: a buffer of size 1 turns a send into a "latest value wins" slot when combined with a try-send, as shown in Example 1.

### Deadlocks

A **deadlock** is when goroutines wait on each other so nothing can progress. If *every* goroutine is blocked and none can ever wake, the runtime stops the program with:

```text
fatal error: all goroutines are asleep - deadlock!
```

Typical causes: sending on an unbuffered channel with no receiver, receiving from a channel nobody closes or sends on, `select {}` in `main` with no other goroutines, or a lock cycle ([[sync-package]]).

The detector only fires when **all** goroutines are stuck. If even one goroutine (an HTTP server, a ticker) is alive, a partial deadlock just hangs silently and leaks the stuck goroutines. Prevent it with timeouts, `context` cancellation, buffered channels where a send must not block, and a clear owner for closing each channel.

### The overall picture

```mermaid
flowchart TD
  S["select begins"] --> E["evaluate all channel exprs once"]
  E --> R{"any case ready?"}
  R -->|"one"| Run["run that case"]
  R -->|"several"| Rand["pick one at random"]
  Rand --> Run
  R -->|"none"| D{"default present?"}
  D -->|"yes"| Def["run default"]
  D -->|"no"| Block["block until a case is ready"]
  Block --> Run
```

## Explained simply

Imagine you wait at a restaurant for a table, but you also want to leave if it takes more than 20 minutes and you want to answer if your phone rings. You cannot stare at only one of these. `select` is you watching all three at once: table ready, phone ringing, 20-minute alarm. Whichever happens first, you act on it.

- **default** is checking quickly and moving on: "is the table ready? No? Then I will browse the menu instead."
- **time.After** is setting the alarm.
- **Ticker** is a clock that chimes every minute and does not wait for you.
- A **nil channel** is covering one of your three signals with tape: it can no longer interrupt you.
- A **deadlock** is two people each waiting for the other to speak first, forever.

## Example

### 1. Non-blocking send, timeout and latest-value slot

```go
package main

import (
	"fmt"
	"time"
)

func main() {
	// Try-send: a buffered channel of size 1 acts as a "latest value" mailbox.
	mailbox := make(chan int, 1)
	for i := 1; i <= 3; i++ {
		select {
		case mailbox <- i:
			fmt.Println("queued", i)
		default: // buffer full: drop this value instead of blocking
			fmt.Println("dropped", i)
		}
	}
	fmt.Println("received", <-mailbox)

	// Timeout: the worker takes 300ms but we only wait 100ms.
	slow := make(chan string)
	go func() {
		time.Sleep(300 * time.Millisecond)
		slow <- "done" // would block forever if nobody receives, see Pitfalls
	}()

	select {
	case msg := <-slow:
		fmt.Println(msg)
	case <-time.After(100 * time.Millisecond):
		fmt.Println("timed out waiting for worker")
	}
}
```

Expected output:

```text
queued 1
dropped 2
dropped 3
received 1
timed out waiting for worker
```

Note the worker goroutine is left blocked on its send when `main` exits. In a long-running program that would be a **goroutine leak**; Example 3 shows the fix.

### 2. Ticker plus nil channels to merge two streams

```go
package main

import (
	"fmt"
	"time"
)

func gen(name string, n int) <-chan string {
	ch := make(chan string)
	go func() {
		defer close(ch) // sender closes
		for i := 1; i <= n; i++ {
			ch <- fmt.Sprintf("%s%d", name, i)
		}
	}()
	return ch
}

func main() {
	a, b := gen("a", 2), gen("b", 3)

	ticker := time.NewTicker(50 * time.Millisecond)
	defer ticker.Stop() // always stop tickers
	ticks := 0

	for a != nil || b != nil { // loop until both are closed
		select {
		case v, ok := <-a:
			if !ok {
				a = nil // disable this case: a nil channel is never ready
				continue
			}
			fmt.Println("got", v)
		case v, ok := <-b:
			if !ok {
				b = nil
				continue
			}
			fmt.Println("got", v)
		case <-ticker.C:
			ticks++ // may or may not fire; producers are fast
		}
	}
	fmt.Println("all streams closed")
}
```

Expected output (the interleaving of `a` and `b` lines varies between runs because `select` chooses randomly; the order within each stream is fixed):

```text
got a1
got b1
got b2
got a2
got b3
all streams closed
```

### 3. A cancellable worker with an idle timeout

```go
package main

import (
	"fmt"
	"time"
)

func worker(jobs <-chan int, quit <-chan struct{}, out chan<- string) {
	idle := time.NewTimer(200 * time.Millisecond)
	defer idle.Stop()
	for {
		select {
		case j := <-jobs:
			out <- fmt.Sprintf("job %d", j)
			// Reset the idle timer. Since Go 1.23 Reset is safe without draining.
			idle.Reset(200 * time.Millisecond)
		case <-idle.C:
			out <- "idle timeout, exiting"
			return
		case <-quit: // closed channel: broadcast stop
			out <- "quit received"
			return
		}
	}
}

func main() {
	jobs := make(chan int)
	quit := make(chan struct{})
	out := make(chan string, 10) // buffered so the worker never blocks reporting

	go worker(jobs, quit, out)
	jobs <- 1
	jobs <- 2
	time.Sleep(300 * time.Millisecond) // let the idle timer fire
	close(quit)                        // no effect now: the worker already left

	time.Sleep(20 * time.Millisecond)
	close(out)
	for s := range out {
		fmt.Println(s)
	}
}
```

Expected output:

```text
job 1
job 2
idle timeout, exiting
```

If you remove the `time.Sleep(300ms)`, the `close(quit)` runs first and the last line becomes `quit received`. Run `go run -race` to confirm there are no data races.

The same shape as a diagram:

```mermaid
sequenceDiagram
  participant M as main
  participant W as worker
  M->>W: send job 1
  W-->>M: "job 1" via out
  M->>W: send job 2
  W-->>M: "job 2" via out
  Note over W: no jobs for 200ms
  W-->>M: "idle timeout" via out
```

## Pitfalls

- **Busy loop with `default`.** A `for { select { ...; default: } }` never sleeps and burns a CPU core. Remove `default` so the select blocks, or add a short wait on a ticker case.
- **Leaking the worker after a timeout.** Timing out the `select` does not stop the goroutine behind it, and if it later sends on an unbuffered channel nobody reads, it blocks forever. Give the result channel a buffer of 1, or pass a `context` the worker checks.
- **`time.After` in a hot loop on old Go versions.** Before Go 1.23 each call created a timer that lived until it fired. Use one `time.NewTimer` and `Reset` it, or make sure your module's `go` line is 1.23 or later.
- **Forgetting to stop tickers.** A ticker you never stop is only freed in modern Go once unreferenced, and it can still wake a goroutine you meant to be idle. `defer ticker.Stop()`.
- **Assuming select order means priority.** With several ready cases the choice is random. If "quit" must win over "work", check `quit` in a separate non-blocking `select` first.
- **Spinning on a closed channel.** A closed channel is always ready. Set the variable to `nil` after you see `ok == false`, as in Example 2.
- **Relying on the deadlock detector.** It only triggers when every goroutine is blocked. A server with one idle listener masks leaks, so use timeouts and `pprof` goroutine dumps ([[profiling-go]]).

> **Note:** Prefer `context.WithTimeout` and `ctx.Done()` over hand-rolled `time.After` for anything that crosses function or package boundaries. A `Context` carries cancellation and deadlines through the whole call tree, and its `Done()` channel works in `select` exactly like the ones here.

## Revision questions

<details>
<summary>What happens when two cases of a select are ready at the same time, and why?</summary>

Go chooses one of the ready cases uniformly at random. This prevents starvation: a busy channel listed first cannot permanently block a quieter one listed later. If you need priority, test the important channel in a separate non-blocking `select` first.

</details>

<details>
<summary>How do you implement a timeout for waiting on a channel, and what does it not do?</summary>

Add `case <-time.After(d):` to a `select` next to the receive. It only stops the waiting goroutine from blocking longer than `d`. The goroutine producing the value keeps running and may leak, so use a `context` with a deadline or a buffered result channel to let it finish or exit cleanly.

</details>

<details>
<summary>Why would you set a channel variable to nil inside a select loop?</summary>

Operations on a nil channel block forever, so its `select` case is never chosen. Setting a channel to nil after it is closed (when `ok` is false) removes it from the select, preventing a busy loop on the always-ready closed channel, and lets the loop end once all channels are nil.

</details>

<details>
<summary>What is the difference between time.Timer and time.Ticker, and what must you do with a Ticker?</summary>

A Timer fires once after a duration; a Ticker fires repeatedly at an interval. Call `Stop()` on a Ticker (typically with `defer`) when finished so it stops sending and its resources are released. A Ticker also drops ticks rather than queueing them if the receiver is slow.

</details>

<details>
<summary>When does Go report "all goroutines are asleep - deadlock!" and when does it stay silent?</summary>

The runtime reports it only when every goroutine is blocked and none can wake up, such as `main` sending on an unbuffered channel with no receiver. If any other goroutine is still alive (an HTTP server, a ticker, a timer), the stuck goroutines just hang or leak with no error.

</details>

<details>
<summary>How does a buffered channel change a non-blocking send compared with an unbuffered one?</summary>

With `select { case ch <- v: default: }`, an unbuffered channel succeeds only if a receiver is already waiting, while a buffered channel succeeds whenever it has free space. So a buffer of 1 gives you a mailbox that accepts a value even with no receiver ready, and the default branch handles "full".

</details>

## Related

- [[goroutines-and-channels]] for goroutine and channel basics
- [[context]] for cancellation and deadlines that propagate through call trees
- [[concurrency-patterns]] for worker pools, pipelines and fan-in built on select
- [[sync-package]] for mutexes and WaitGroups, the other half of Go concurrency
- [[profiling-go]] for finding leaked goroutines
