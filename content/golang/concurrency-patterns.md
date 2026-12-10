---
title: "Concurrency patterns"
summary: "Reusable shapes for concurrent Go: generators, pipelines, fan-out/fan-in, worker pools, bounded parallelism with semaphores, errgroup for error handling and cancellation, and rate limiting with tickers and x/time/rate."
parent: goroutines-and-channels
order: 30
level: advanced
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/blog/pipelines
  - https://go.dev/talks/2012/concurrency.slide
  - https://pkg.go.dev/golang.org/x/sync/errgroup
  - https://pkg.go.dev/golang.org/x/sync/semaphore
  - https://pkg.go.dev/golang.org/x/time/rate
  - https://go.dev/wiki/RateLimiting
---

## TL;DR

Most concurrent Go programs are built from a few patterns. A **pipeline** chains stages connected by channels. **Fan-out** starts several goroutines reading the same input; **fan-in** merges their outputs into one channel. A **worker pool** is a fixed number of goroutines pulling jobs, which bounds concurrency. **errgroup** runs a group of goroutines, returns the first error and cancels the rest. **Rate limiting** controls how often work happens. Every pattern must answer: who closes each channel, and how does everything stop on cancellation?

## Explained simply

### The problem, before any jargon

Go makes it cheap to start a **goroutine** (a function that runs at the same time as the rest of your program) and to connect goroutines with a **channel** (a pipe that one goroutine sends values into and another receives them from). Cheap does not mean safe. Start one goroutine per item for a million items and you can exhaust memory or knock over the database they all call. Forget to stop a goroutine and it waits forever, quietly holding memory (a **goroutine leak**). Close the same channel twice and the program panics.

Experienced Go developers avoid this by reusing a handful of standard shapes, the way carpenters reuse standard joints. Each shape answers the same two questions: who closes each channel, and how does every goroutine stop when the work is cancelled? Learn the shapes and most concurrent Go code becomes readable at a glance.

### The picture to keep in your head

Picture a sandwich shop.

- Each member of staff is a **goroutine**. The counters between them, where a sandwich is put down and picked up, are **channels**.
- The **pipeline** is the assembly line: one person slices bread, the next adds fillings, the next wraps. Each step is a **stage**. Each person passes the sandwich on and immediately starts the next one, so all three are busy at once.
- If fillings is the slow step, the manager puts three people on fillings, all taking bread from the same counter. That is **fan-out**. A sandwich put on a counter is picked up by exactly one person, so nobody does the same sandwich twice.
- The three filling people put finished sandwiches onto one shared tray for wrapping. Merging several outputs into one is **fan-in**.
- "We have exactly four staff today, however long the queue is" is a **worker pool**: a fixed number of goroutines pulling jobs from one channel.
- A rule like "only four people may use the slicer at once", enforced with four tokens on a hook, is a **semaphore**: a counter that limits how many goroutines are inside a section at the same time.
- The manager who shouts "we are out of bread, everybody stop" is **errgroup**: it runs a group of goroutines, remembers the first error, and tells the others to stop.
- The delivery driver who may leave at most once every five minutes (with a small burst allowed because unused trips were saved up) is **rate limiting**: a cap on how *often* something starts.

The shout itself is a **context** (`ctx`): an object passed to every goroutine whose `ctx.Done()` channel closes when the work is cancelled. Every worker keeps one ear on it.

Where the analogy breaks: real staff notice when the shop closes. Goroutines do not. If nobody reads from a counter, a goroutine trying to put something down waits forever, which is exactly the leak described above.

### Step by step: three workers, five words

The worker pool in this topic's Example turns five words into upper case using 3 workers, and each job takes about 10 ms (simulated I/O). Trace it by hand:

1. `main` makes two channels: `jobs` (work in) and `results` (work out).
2. It starts 3 workers. Each runs `for j := range jobs`, which means "take the next job until the `jobs` channel is closed".
3. A producer goroutine sends 5 jobs, each tagged with its index (0 to 4), then closes `jobs`. The producer created `jobs` and sends on it, so the producer is the one that closes it.
4. Another goroutine waits on a `WaitGroup` (a counter of running workers) and closes `results` only when all 3 workers have finished.
5. `main` reads `results` and puts each answer into slot `idx` of a 5-slot slice.

| Time | Worker 1 | Worker 2 | Worker 3 | Waiting jobs |
| --- | --- | --- | --- | --- |
| 0 ms | job 0 "go" | job 1 "channels" | job 2 "select" | 3, 4 |
| 10 ms | job 3 "mutex" | job 4 "context" | idle, sees `jobs` closed, exits | none |
| 20 ms | exits | exits | | none |

Results may arrive in the order 1, 0, 2, 4, 3, because workers finish in any order. Slotting by index fixes that, so the printed output is always `[GO CHANNELS SELECT MUTEX CONTEXT]`. Total time is about 20 ms instead of 50 ms one after another, and never more than 3 jobs run at once.

### Who closes what, and how everything stops

Three rules keep every shape safe:

1. **The goroutine that creates a channel and sends on it closes it.** Receivers never close. In the trace, the producer closes `jobs`, and a single goroutine closes `results` after the `WaitGroup` says every sender is done. If each worker closed `results`, the second close would panic.
2. **Every goroutine has an exit path**: its input channel closes, or `ctx.Done()` fires.
3. **Every send that might block sits in a `select` with `ctx.Done()`**. A `select` waits on several channel operations and takes whichever is ready first. So if the reader goes away and the context is cancelled, the sender gives up instead of waiting forever.

### How many at once versus how often

These are different limits, and people mix them up.

- A **concurrency limit** (worker pool, semaphore, `errgroup`'s `SetLimit(n)`) caps how many operations are in flight. With a limit of 5 and calls that take 10 ms each, you can still start 500 calls per second.
- A **rate limit** caps how many start per second. Go's `golang.org/x/time/rate` uses a **token bucket**: tokens drip in at a steady rate up to a maximum (the **burst**), and each call spends one. `Wait(ctx)` blocks until a token arrives; `Allow()` answers yes or no immediately.

If an API documents both ("at most 3 concurrent, at most 20 per second"), use both, as the URL-fetching example in this topic does.

### Why errgroup is the everyday choice

A plain `WaitGroup` only waits. `errgroup.WithContext` also returns the first error from any task, cancels a shared context so the other tasks stop early, and with `SetLimit` acts as a built-in worker pool. It keeps only the first error: if you need all of them, collect them yourself.

### How to spot which shape you need

- "Do these steps to each item, in order": a pipeline.
- "One step is slow and independent per item": fan-out to several copies of that stage, then fan-in.
- "Process 10,000 items but only N may hit the database at once": a worker pool, a semaphore, or `errgroup` with `SetLimit`.
- "Run these tasks, and if one fails, stop the rest": `errgroup.WithContext`, and use the `ctx` it returns, not the parent.
- "The API allows 20 requests per second": `rate.Limiter`.
- Review check: for every channel, point at the single line that closes it, and for every goroutine, say how it exits on cancel.

## Core idea

This page assumes you know [[goroutines-and-channels]], [[sync-package]] and [[context]]. A **pattern** here is a standard arrangement of those primitives that experienced Go developers recognise instantly.

### Ownership rules that make patterns safe

Three rules prevent most bugs:

1. **The goroutine that creates a channel and sends on it owns it, and closes it** when done. Receivers never close.
2. **Every goroutine has an exit path**: its input closes, or `ctx.Done()` fires.
3. **Every send that might block is in a `select` with `ctx.Done()`**, so a cancelled consumer cannot strand a producer (a **goroutine leak**).

### Generator

A **generator** is a function that starts a goroutine and returns a receive-only channel of results. The caller just ranges over it.

```go
func count(ctx context.Context, n int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for i := 1; i <= n; i++ {
			select {
			case out <- i:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}
```

### Pipeline

A **pipeline** is a series of **stages**. Each stage receives values from an inbound channel, does some work, and sends results on an outbound channel. Stages run concurrently, so while stage 2 processes item 1, stage 1 is already producing item 2. This is like an assembly line.

```mermaid
flowchart LR
  G["generate"] -->|"chan int"| S["square"]
  S -->|"chan int"| F["filter even"]
  F -->|"chan int"| P["print in main"]
```

Stages compose because they share one signature: `func(ctx, <-chan In) <-chan Out`.

### Fan-out and fan-in

If one stage is slow (say it calls an API), you can **fan out**: start several copies of that stage, all reading from the same input channel. Go channels deliver each value to exactly one receiver, so work is shared automatically.

Then you **fan in** (also called **merge**): combine several output channels into one. A `WaitGroup` tracks the forwarding goroutines, and a final goroutine closes the merged channel when they are all done.

```mermaid
flowchart LR
  IN["jobs"] --> W1["worker 1"]
  IN --> W2["worker 2"]
  IN --> W3["worker 3"]
  W1 --> M["merge"]
  W2 --> M
  W3 --> M
  M --> OUT["results"]
```

Results come out **unordered**. If order matters, attach an index to each job and sort or slot results afterwards.

### Worker pool

A **worker pool** is fan-out with a fixed number of workers, typically sized to the resource you are protecting (CPU cores, DB connections, an API's concurrency limit). It answers the question "how do I process 10,000 items without starting 10,000 goroutines that all hit the database at once?"

### Bounded parallelism with a semaphore

A **semaphore** is a counter that limits how many goroutines can be inside a section at once. A buffered channel of capacity N is the simplest one: send to acquire a slot, receive to release.

```go
sem := make(chan struct{}, 4) // at most 4 at a time
for _, f := range files {
	sem <- struct{}{} // acquire; blocks when 4 are busy
	go func() {
		defer func() { <-sem }() // release
		process(f)
	}()
}
```

`golang.org/x/sync/semaphore` provides a weighted version that also accepts a context.

### errgroup

`golang.org/x/sync/errgroup` is the most useful package for real code. An `errgroup.Group` is like a `WaitGroup` that also:

- collects the **first non-nil error** returned by any goroutine (`Wait` returns it);
- with `errgroup.WithContext(ctx)`, **cancels a derived context** as soon as one goroutine fails, so siblings stop early;
- with `g.SetLimit(n)`, caps the number of goroutines running at once (a built-in semaphore); `g.Go` blocks when the limit is reached, and `g.TryGo` returns false instead.

```mermaid
sequenceDiagram
  participant M as main
  participant G as errgroup
  participant A as task A
  participant B as task B
  M->>G: Go(A), Go(B)
  G->>A: run with ctx
  G->>B: run with ctx
  A-->>G: error
  G->>B: ctx cancelled
  B-->>G: returns ctx.Err
  M->>G: Wait
  G-->>M: first error from A
```

### Rate limiting

**Rate limiting** controls how *often* something happens, which is different from how *many at once*.

- `time.Ticker` gives a steady rate: one event per tick.
- `golang.org/x/time/rate` implements a **token bucket**: tokens are added at rate `r` per second up to a **burst** size `b`. `limiter.Wait(ctx)` blocks until a token is available; `limiter.Allow()` says yes or no immediately (useful for rejecting requests with HTTP 429).

### Choosing a pattern

| Need | Pattern |
| --- | --- |
| Process a stream in steps | Pipeline |
| Speed up one slow stage | Fan-out + fan-in |
| Process many items, cap concurrency | Worker pool or `errgroup.SetLimit` |
| Run N tasks, fail fast on first error | `errgroup.WithContext` |
| At most N requests per second | `rate.Limiter` or `time.Ticker` |
| Return the fastest of several replicas | Buffered channel, take first result |

## Example

### 1. A cancellable pipeline: generate, square, merge

```go
package main

import (
	"context"
	"fmt"
	"sort"
	"sync"
)

func gen(ctx context.Context, nums ...int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for _, n := range nums {
			select {
			case out <- n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
	out := make(chan int)
	go func() {
		defer close(out)
		for n := range in {
			select {
			case out <- n * n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return out
}

// merge fans in any number of channels into one.
func merge(ctx context.Context, cs ...<-chan int) <-chan int {
	out := make(chan int)
	var wg sync.WaitGroup
	for _, c := range cs {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for v := range c {
				select {
				case out <- v:
				case <-ctx.Done():
					return
				}
			}
		}()
	}
	go func() { wg.Wait(); close(out) }() // close once all forwarders finish
	return out
}

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	in := gen(ctx, 1, 2, 3, 4, 5, 6)
	// fan out: two square stages read the same input
	out := merge(ctx, square(ctx, in), square(ctx, in))

	var got []int
	for v := range out {
		got = append(got, v)
	}
	sort.Ints(got)
	fmt.Println(got)
}
```

```text
[1 4 9 16 25 36]
```

### 2. Worker pool with ordered results

```go
package main

import (
	"fmt"
	"strings"
	"sync"
	"time"
)

type job struct {
	idx  int
	word string
}
type result struct {
	idx int
	out string
}

func main() {
	words := []string{"go", "channels", "select", "mutex", "context"}
	jobs := make(chan job)
	results := make(chan result)

	const workers = 3
	var wg sync.WaitGroup
	for w := 1; w <= workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs { // exits when jobs is closed
				time.Sleep(10 * time.Millisecond) // simulate I/O
				results <- result{j.idx, strings.ToUpper(j.word)}
			}
		}()
	}

	go func() { // producer owns jobs
		for i, w := range words {
			jobs <- job{i, w}
		}
		close(jobs)
	}()
	go func() { wg.Wait(); close(results) }()

	ordered := make([]string, len(words)) // slot by index to keep order
	for r := range results {
		ordered[r.idx] = r.out
	}
	fmt.Println(ordered)
}
```

```text
[GO CHANNELS SELECT MUTEX CONTEXT]
```

### 3. Real-world: fetch URLs with errgroup, a concurrency limit and a rate limiter

Run `go get golang.org/x/sync/errgroup golang.org/x/time/rate` first. The fake `fetch` fails for one URL to show fail-fast cancellation.

```go
package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"golang.org/x/sync/errgroup"
	"golang.org/x/time/rate"
)

func fetch(ctx context.Context, url string) (int, error) {
	select {
	case <-time.After(30 * time.Millisecond):
	case <-ctx.Done():
		return 0, ctx.Err()
	}
	if url == "/bad" {
		return 0, errors.New("fetch /bad: 500 Internal Server Error")
	}
	return len(url), nil
}

func main() {
	urls := []string{"/a", "/bb", "/ccc", "/dddd", "/bad", "/e"}
	sizes := make([]int, len(urls)) // each goroutine writes its own index: no race

	limiter := rate.NewLimiter(rate.Limit(20), 2) // 20 req/s, burst of 2
	g, ctx := errgroup.WithContext(context.Background())
	g.SetLimit(3) // at most 3 fetches in flight

	for i, u := range urls {
		g.Go(func() error {
			if err := limiter.Wait(ctx); err != nil { // waits for a token or ctx
				return err
			}
			n, err := fetch(ctx, u)
			if err != nil {
				return err
			}
			sizes[i] = n
			return nil
		})
	}

	if err := g.Wait(); err != nil { // first error; ctx was cancelled for others
		fmt.Println("error:", err)
	}
	fmt.Println("sizes:", sizes)
}
```

The first four finish; `/bad` fails and the context cancels `/e` while it waits for a token, so its slot stays 0. Timing can vary slightly:

```text
error: fetch /bad: 500 Internal Server Error
sizes: [2 3 4 5 0 0]
```

## Pitfalls

- **Leaking stages when the consumer stops early.** If `main` breaks out of a `range` loop, upstream goroutines block forever on their sends. Every send must `select` on `ctx.Done()`, and the consumer must `cancel()`.
- **Closing a shared output channel from each worker.** The second close panics. Close once, after a `WaitGroup` confirms all senders are done.
- **Unbounded fan-out.** `for _, x := range million { go f(x) }` can exhaust memory, file descriptors or a downstream service. Bound it with a pool, semaphore or `SetLimit`.
- **Assuming result order.** Concurrent workers finish in any order. Carry an index and reassemble.
- **Forgetting that `errgroup` returns only the first error.** Others are discarded. If you need all of them, collect them yourself (for example with `errors.Join`).
- **Using the parent context inside an `errgroup.WithContext` task.** Then cancellation on failure does not reach the task. Use the `ctx` returned by `WithContext`.
- **Pipelines for trivially cheap work.** Channel operations cost tens to hundreds of nanoseconds. Squaring an int does not deserve a goroutine; batch work or use a plain loop. Measure with [[profiling-go]].
- **Confusing rate limits and concurrency limits.** A semaphore of 5 allows 5 in flight, which could be 500 per second if each is fast. Use both when an API documents both.

> **Note:** For every channel in your design, you should be able to point at the single place where it is closed and explain how each goroutine exits when the context is cancelled.

## Revision questions

<details>
<summary>What is the difference between fan-out and fan-in?</summary>

Fan-out starts several goroutines reading from one channel to share the work. Fan-in merges several channels into one, usually with a forwarding goroutine per input and a `WaitGroup` to close the output once all inputs are drained.

</details>

<details>
<summary>What does errgroup.WithContext add over a plain WaitGroup?</summary>

It returns the first error from any goroutine, cancels a shared context as soon as one fails so the others can stop early, and with `SetLimit` it bounds how many run concurrently.

</details>

<details>
<summary>Why must pipeline stages select on ctx.Done() when sending?</summary>

If the downstream consumer stops reading, a plain send blocks forever and the goroutine leaks. Selecting on `ctx.Done()` gives the stage an exit path when the pipeline is cancelled.

</details>

<details>
<summary>How is a rate limit different from a concurrency limit?</summary>

A concurrency limit caps how many operations are in flight at once. A rate limit caps how many start per unit of time. Fast operations under a concurrency limit can still exceed a rate limit.

</details>

<details>
<summary>What would happen if every worker in a pool called close(results) when its input ran out?</summary>

The first close succeeds; the second panics with "close of closed channel", and any worker still sending would panic with "send on closed channel".

</details>

<details>
<summary>Practical task: limit a loop that calls process(item) to 8 concurrent goroutines using only the standard library.</summary>

```go
sem := make(chan struct{}, 8)
var wg sync.WaitGroup
for _, it := range items {
	sem <- struct{}{}
	wg.Add(1)
	go func() {
		defer wg.Done()
		defer func() { <-sem }()
		process(it)
	}()
}
wg.Wait()
```

</details>

## Related

- [[goroutines-and-channels]]
- [[sync-package]]
- [[context]]
- [[profiling-go]]
- [[backend/message-queues]]
