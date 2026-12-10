---
title: "Goroutines and channels"
summary: "How Go runs many tasks at once with cheap goroutines, how channels pass values safely between them, the difference between unbuffered and buffered channels, closing and ranging, and select for waiting on several channels."
parent: null
order: 50
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Go_statements
  - https://go.dev/ref/spec#Channel_types
  - https://go.dev/ref/spec#Select_statements
  - https://go.dev/ref/mem
  - https://go.dev/doc/effective_go#concurrency
  - https://go.dev/tour/concurrency/1
  - https://go.dev/blog/codelab-share
---

## TL;DR

A **goroutine** is a function running concurrently with the rest of your program, started with the `go` keyword; it costs a few kilobytes, so you can run thousands. A **channel** is a typed pipe that lets goroutines send values to each other and, at the same time, synchronise. Unbuffered channels make sender and receiver meet; buffered channels let the sender run ahead up to a capacity. `select` waits on several channel operations and runs whichever is ready first.

## Explained simply

### The problem, before any jargon

Many programs spend most of their time waiting: for a web page to download, for a database to answer, for a user to click. If the program does one thing at a time, it sits idle during every wait. A web server handling 10,000 visitors cannot afford to finish visitor 1 completely before even looking at visitor 2.

So you want several tasks in progress at once. That raises two new problems. First, how do you start a background task cheaply? Second, how do tasks hand results to each other without both scribbling on the same variable at the same moment and corrupting it? Go answers the first with **goroutines** and the second with **channels**.

**Concurrency** means organising a program as several tasks that make progress during overlapping periods. **Parallelism** means literally running at the same instant on several CPU cores. Go gives you concurrency; you get parallelism too when the machine has more than one core.

### The picture to keep in your head

Picture a restaurant kitchen.

- Each **cook** is a **goroutine**: a function running on its own, alongside the rest of the program. You hire one by writing `go` in front of a function call, as in `go cook(order)`. Hiring is cheap: a goroutine starts with a few kilobytes of memory, so thousands are fine.
- The head chef is the **main goroutine**, the one that runs `main`. When the head chef goes home, the restaurant shuts, even if cooks are mid-dish. In Go, when `main` returns, the whole program exits and nothing waits for other goroutines.
- Cooks never reach into each other's pots. They hand plates across a counter. The counter is a **channel**: a typed pipe, such as `chan int`, that carries values from one goroutine to another. `ch <- v` puts a plate down (a **send**). `v := <-ch` picks one up (a **receive**).
- An **unbuffered channel**, `make(chan int)`, is a counter with no room for plates. The cook must wait until a waiter is standing there with free hands, then hands the plate over directly. Waiting like this is called **blocking**.
- A **buffered channel**, `make(chan int, 3)`, is a counter with room for 3 plates. The cook can put down up to 3 and go back to cooking. Only a full counter makes the cook wait; only an empty counter makes the waiter wait. The 3 is the **capacity**.
- At closing time, the cook rings a bell: `close(ch)`, meaning "no more plates are coming". Waiters still collect plates already on the counter, then go home.
- A **select** is a waiter watching several counters at once and walking to whichever gets a plate first.

The analogy misses one thing: a channel hand-over also guarantees that everything the sender did before sending is visible to the receiver afterwards. That is what makes channels safe without extra locks.

### Step by step: a buffered channel, then closing it

It runs in one goroutine, so the output never varies.

```go
ch := make(chan int, 2)
ch <- 10
ch <- 20
fmt.Println("queued:", len(ch), "capacity:", cap(ch))
close(ch)
for i := 0; i < 3; i++ {
	v, ok := <-ch
	fmt.Println(v, ok)
}
```

1. `make(chan int, 2)` creates a counter with room for 2 integers. It is empty.
2. `ch <- 10` puts 10 down. There is room, so the send does not block.
3. `ch <- 20` puts 20 down. The counter is now full.
4. `len(ch)` is the number of queued values (2) and `cap(ch)` is the capacity (2), so it prints `queued: 2 capacity: 2`.
5. `close(ch)` rings the bell. The two values are still there.
6. The loop receives three times using the two-value form `v, ok := <-ch`. The `ok` says whether a real value was received.

| Receive | Counter before | `v` | `ok` | Why |
| --- | --- | --- | --- | --- |
| 1 | [10, 20] | 10 | true | values come out in the order they went in |
| 2 | [20] | 20 | true | last queued value |
| 3 | [] | 0 | false | closed and empty: you get the **zero value** for `int` |

Output:

```text
queued: 2 capacity: 2
10 true
20 true
0 false
```

Two experiments to try. Add a third send, `ch <- 30`, before the close: the counter is full and no other goroutine exists to take a plate, so the program stops with `fatal error: all goroutines are asleep - deadlock!`. Instead, add `ch <- 30` after the close: sending on a closed channel causes a **panic** (a crash). Now change the channel to unbuffered, `make(chan int)`: even the very first send blocks, because an unbuffered send needs a receiver waiting in another goroutine.

### How goroutines and channels work together

The usual pattern: start goroutines to do work, have each one send its result on a channel, and have `main` receive.

```go
done := make(chan string)
go func() { done <- "hello, gopher" }()
fmt.Println(<-done)
```

`main` starts the goroutine, then blocks on `<-done` until the goroutine sends. Without that receive, `main` would likely exit before the goroutine ever ran, and nothing would print. The receive both delivers the value and makes `main` wait.

To read every value until the sender is finished, write `for v := range ch`. The loop ends once the channel is closed and empty. This is why the **sender closes**, never the receiver: only the sender knows when there is nothing more to send.

### Waiting on several things at once

`select` looks like a `switch`, but each case is a channel operation. It waits until one case can proceed and runs it. If several are ready, it picks one at random so none is starved. A common use is a timeout: one case receives data, another receives from `time.After(time.Second)`, and whichever is ready first wins. A `default` case runs immediately when nothing is ready, so the `select` never waits.

### Two questions before every `go`

A goroutine cannot be stopped from outside. It ends only when its function returns. A goroutine stuck forever on a send or receive nobody will complete is a **goroutine leak**: it holds memory until the program exits. So before starting one, answer: how will it stop (a closed channel, or a cancellation signal from the `context` package), and who waits for it (a channel receive or a `sync.WaitGroup`)?

### How to spot it

- `go someFunc()` anywhere: a goroutine starts here. Check who waits for it.
- `make(chan T)` with no number: unbuffered, so sender and receiver must meet.
- `make(chan T, n)`: buffered, the sender can run ahead by up to n values.
- `for v := range ch`: this loop only ends if someone calls `close(ch)`.
- `v, ok := <-ch`: the code is checking whether the channel was closed.
- `fatal error: all goroutines are asleep - deadlock!`: every goroutine is waiting on a channel nobody will serve.
- `panic: send on closed channel`: someone closed too early, or the wrong goroutine closed.

## Core idea

### Concurrency vs parallelism

**Concurrency** means structuring a program as several independent tasks that can make progress in overlapping time periods. **Parallelism** means actually running things at the same instant on several CPU cores. Go gives you tools for concurrency; whether the tasks run in parallel depends on how many cores you have and on `GOMAXPROCS` (the number of OS threads allowed to execute Go code at once, by default the number of available CPUs; since Go 1.25 it also respects container CPU limits on Linux).

A web server that handles 10,000 open connections is concurrent even on one core, because most of those connections are waiting on the network at any moment.

### Goroutines

A **goroutine** is a function call that runs independently of the caller. You start one by putting `go` in front of a call:

```go
go sendEmail(user)   // returns immediately; sendEmail runs in the background
```

Key facts:

- Goroutines are managed by the **Go runtime scheduler**, not directly by the operating system. The scheduler multiplexes many goroutines onto a small number of OS threads (this is called **M:N scheduling**).
- A new goroutine starts with a small stack (about 2 KB to 8 KB depending on version) that grows and shrinks automatically. An OS thread typically reserves megabytes. That is why goroutines are "cheap".
- When `main` returns, the program exits, **even if other goroutines are still running**. Nothing waits for them automatically.
- A goroutine cannot be killed from outside. It stops only when its function returns, so you must design a way to tell it to stop (a closed channel or a [[context]]).
- The return value of a function started with `go` is thrown away. To get results back you use a channel or shared memory protected by a lock ([[sync-package]]).

| | OS thread | Goroutine |
| --- | --- | --- |
| Created by | Operating system | Go runtime (`go f()`) |
| Initial stack | Usually 1 to 8 MB, fixed | A few KB, growable |
| Switching cost | Kernel context switch | Cheap, done in user space |
| Typical count | Hundreds | Hundreds of thousands |

### Channels

A **channel** is a value of type `chan T` that carries values of type `T`. You create it with `make`:

```go
ch := make(chan int)      // unbuffered
buf := make(chan int, 3)  // buffered, capacity 3
ch <- 42                  // send
v := <-ch                 // receive
```

The Go proverb is: "Do not communicate by sharing memory; instead, share memory by communicating." Instead of two goroutines both touching a variable, one goroutine *sends* the value and the other *receives* it, so only one owns it at a time.

A channel operation is also a **synchronisation point**: the Go memory model guarantees that everything the sender did before sending is visible to the receiver after it receives. That is what makes channels safe without extra locks.

### Unbuffered vs buffered

An **unbuffered channel** has no storage. A send blocks until another goroutine is ready to receive, and vice versa. The two goroutines meet at that moment; this is called a **rendezvous**.

A **buffered channel** has a queue of fixed capacity. A send blocks only when the buffer is full; a receive blocks only when it is empty.

| Behaviour | Unbuffered `make(chan T)` | Buffered `make(chan T, n)` |
| --- | --- | --- |
| Send blocks when | No receiver is waiting | Buffer is full |
| Receive blocks when | No sender is waiting | Buffer is empty |
| Guarantees | Receiver has the value when send returns | Only that the value is queued |
| Typical use | Handing off work, signalling "done" | Smoothing bursts, limiting concurrency (semaphore) |

`len(ch)` gives the number of queued items and `cap(ch)` the capacity, but these are snapshots that can be stale by the time you use them; do not build logic on them.

### Direction types

A function can restrict how it uses a channel. `chan<- T` is **send-only** and `<-chan T` is **receive-only**. A bidirectional channel converts to either automatically. This turns misuse into a compile error and documents who owns what:

```go
func producer(out chan<- int) { out <- 1 }
func consumer(in <-chan int)  { fmt.Println(<-in) }
```

### Closing and ranging

`close(ch)` says "no more values will be sent". After closing:

- Receivers still get any values left in the buffer.
- Once empty, a receive returns immediately with the **zero value**. The two-value form `v, ok := <-ch` sets `ok` to `false` to tell you the channel is closed and drained.
- `for v := range ch` loops until the channel is closed and drained.
- Sending on a closed channel **panics**. Closing an already closed channel also panics.

Rule of thumb: **only the sender closes**, and only when receivers need to know that no more data is coming. You do not have to close every channel; an unreachable channel is garbage collected.

### The nil channel

A channel variable whose value is `nil` (declared but never made) blocks forever on both send and receive. That sounds useless, but inside `select` it is a handy way to switch a case off.

### select

`select` is like a `switch` for channel operations. It blocks until one of its cases can proceed, then runs that case. If several are ready, it picks one **at random**, so no case starves. A `default` case runs immediately if nothing is ready, which makes the operation non-blocking.

```go
select {
case msg := <-messages:
    fmt.Println("got", msg)
case <-time.After(time.Second):
    fmt.Println("timeout")
}
```

### How it fits together

```mermaid
flowchart LR
  M["main goroutine"] -->|"go worker()"| W1["worker 1"]
  M -->|"go worker()"| W2["worker 2"]
  W1 -->|"results <- v"| C[("results channel")]
  W2 -->|"results <- v"| C
  C -->|"range results"| M
```

### Channel state machine

```mermaid
stateDiagram-v2
  [*] --> Nil: "var ch chan int"
  Nil --> Open: "make(chan int)"
  Open --> Open: send or receive
  Open --> Closed: "close(ch)"
  Closed --> Closed: "receive gives zero, ok=false"
  Closed --> Panic: "send or close again"
```

## Example

### 1. Your first goroutine and channel

```go
package main

import "fmt"

func greet(name string, done chan<- string) {
	done <- "hello, " + name // blocks until main receives
}

func main() {
	done := make(chan string) // unbuffered
	go greet("gopher", done)  // runs concurrently
	msg := <-done             // waits for the goroutine; also synchronises memory
	fmt.Println(msg)
}
```

Without the channel, `main` would likely return before `greet` ran and print nothing.

```text
hello, gopher
```

### 2. Fan out work and collect results with range and close

Several goroutines compute squares. A `sync.WaitGroup` (see [[sync-package]]) tells us when all of them are done, so a helper goroutine can close the results channel and end the `range` loop.

```go
package main

import (
	"fmt"
	"sort"
	"sync"
)

func main() {
	nums := []int{1, 2, 3, 4, 5}
	results := make(chan int, len(nums)) // buffered: workers never block on send

	var wg sync.WaitGroup
	for _, n := range nums { // since Go 1.22 each iteration has its own n
		wg.Add(1)
		go func() {
			defer wg.Done()
			results <- n * n
		}()
	}

	go func() {
		wg.Wait()      // wait for every worker
		close(results) // only now is it safe to close: no more senders
	}()

	var got []int
	for r := range results { // stops when results is closed and empty
		got = append(got, r)
	}
	sort.Ints(got) // goroutines finish in any order
	fmt.Println(got)
}
```

```text
[1 4 9 16 25]
```

### 3. select with timeout and a quit signal

A ticker goroutine produces values until told to stop. `main` uses `select` to combine data, a timeout and a stop signal. A closed `quit` channel works as a broadcast: every receiver sees it at once.

```go
package main

import (
	"fmt"
	"time"
)

func producer(out chan<- int, quit <-chan struct{}) {
	defer close(out) // producer owns out, so producer closes it
	for i := 1; ; i++ {
		select {
		case out <- i:
			time.Sleep(30 * time.Millisecond)
		case <-quit: // closed channel is always ready
			return
		}
	}
}

func main() {
	data := make(chan int)
	quit := make(chan struct{}) // struct{} carries no data, only a signal
	go producer(data, quit)

	timeout := time.After(100 * time.Millisecond)
	for {
		select {
		case v := <-data:
			fmt.Println("value", v)
		case <-timeout:
			fmt.Println("timeout, stopping producer")
			close(quit)
			for range data { // drain: select is random, so the producer may send a few more
			}
			fmt.Println("producer finished")
			return
		}
	}
}
```

Exact counts depend on timing, but a typical run prints:

```text
value 1
value 2
value 3
value 4
timeout, stopping producer
producer finished
```

In real code, the `quit` channel is usually replaced by `ctx.Done()` from [[context]].

## Pitfalls

- **Main exits before goroutines finish.** Nothing waits for background goroutines. Wait explicitly with a channel, a `sync.WaitGroup` or an `errgroup`.
- **Goroutine leaks.** A goroutine blocked forever on a send nobody receives (or a receive nobody sends) never exits and holds its memory. Classic case: a function starts a goroutine that sends on an unbuffered channel, then returns early on a timeout. Give the channel a buffer of 1 or make the goroutine also watch a cancel signal.
- **Deadlock.** Sending on an unbuffered channel in the same goroutine that should receive it blocks forever. If *all* goroutines are blocked, the runtime aborts with `fatal error: all goroutines are asleep - deadlock!`. A partial deadlock is not detected; it is just a leak.
- **Closing from the receiver or closing twice.** Both can cause a "send on closed channel" or "close of closed channel" panic. Let the single sender close, or, with many senders, close after a `WaitGroup` says they are all done.
- **Forgetting the zero value after close.** `v := <-ch` on a closed channel returns `0`, `""` or `nil` forever. Use `v, ok := <-ch` or `range`.
- **Loop variable capture before Go 1.22.** In modules declaring `go 1.21` or older, `for _, n := range nums { go func(){ use(n) }() }` shares one `n` across all iterations. Go 1.22 made each iteration a new variable. Check the `go` line in `go.mod`.
- **`time.After` in a hot loop.** Each call creates a timer. Before Go 1.23 unfired timers were not collected until they expired; it is still clearer to create one `time.NewTimer` or use a context deadline.
- **Using a buffered channel to "fix" a deadlock.** A buffer hides the bug until the buffer fills under load. Understand who receives first.

> **Note:** Before you write `go`, answer two questions: how will this goroutine stop, and who waits for it? If you cannot answer both, you have a leak waiting to happen.

## Revision questions

<details>
<summary>What is the difference between an unbuffered and a buffered channel?</summary>

An unbuffered channel has no storage: a send waits until a receiver takes the value, so both goroutines synchronise at that moment. A buffered channel queues up to `cap` values; a send blocks only when it is full and a receive only when it is empty.

</details>

<details>
<summary>Why are goroutines cheaper than OS threads?</summary>

They start with a tiny growable stack (a few KB) and are scheduled by the Go runtime in user space onto a small pool of OS threads, so creating and switching them avoids kernel work and large fixed stacks.

</details>

<details>
<summary>What happens if you send on a closed channel? Receive from one?</summary>

Sending panics. Receiving returns any buffered values first, then the zero value immediately with `ok == false` forever.

</details>

<details>
<summary>What does select do when two cases are ready at once, and what does a default case change?</summary>

It picks one of the ready cases at random. A `default` case runs immediately when no case is ready, so the select never blocks.

</details>

<details>
<summary>What would happen if a function started a goroutine that sends on an unbuffered channel, and the caller returned early after a timeout?</summary>

The goroutine would block forever on the send because nobody will ever receive: a goroutine leak. Fix it with a buffer of 1 so the send always completes, or have the goroutine also select on a cancellation channel or `ctx.Done()`.

</details>

<details>
<summary>Practical task: write a function that returns the first result from two "mirror" functions and ignores the slower one without leaking.</summary>

```go
func first(a, b func() string) string {
	ch := make(chan string, 2) // buffer 2: the slower send never blocks
	go func() { ch <- a() }()
	go func() { ch <- b() }()
	return <-ch
}
```

</details>

## Related

- [[sync-package]]
- [[context]]
- [[concurrency-patterns]]
- [[profiling-go]]
- [[nodejs/event-loop]]
