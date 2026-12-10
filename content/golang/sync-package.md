---
title: "sync, mutexes and WaitGroups"
summary: "Protecting shared data with sync.Mutex and RWMutex, waiting for goroutines with WaitGroup, running setup once with Once, lock-free counters with sync/atomic, plus sync.Map, sync.Pool and the race detector."
parent: goroutines-and-channels
order: 10
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/sync
  - https://pkg.go.dev/sync/atomic
  - https://go.dev/ref/mem
  - https://go.dev/doc/articles/race_detector
  - https://go.dev/doc/go1.25
---

## TL;DR

When several goroutines touch the same variable and at least one writes, you have a **data race** and the result is undefined. The `sync` package fixes that: a `Mutex` lets one goroutine in at a time, an `RWMutex` allows many readers or one writer, a `WaitGroup` waits for a group of goroutines to finish, and `Once` runs initialisation exactly once. For single counters and flags, `sync/atomic` is faster. Always test with `go test -race`.

## Explained simply

### The problem, before any jargon

A Go program can run many functions at the same time. Each one runs in a **goroutine**, a lightweight thread managed by the Go runtime. That is great for speed, but it creates a problem the moment two goroutines share a variable. If goroutine A is changing a counter while goroutine B is also changing it, their steps can interleave, and the final value can be wrong without any error or crash.

The situation has a name: a **data race**. It happens when two goroutines touch the same memory at the same time, at least one of them writes, and nothing forces them to take turns. Go's rules say a program with a data race has no guaranteed behaviour at all. The `sync` package exists to force goroutines to take turns, or to wait for each other, so shared data stays correct.

### The picture to keep in your head

Picture a small office with one shared notebook where staff record how many coffees were made.

- The notebook is the **shared state**: a variable, map or struct that several goroutines use.
- The moment when someone has the notebook open and is reading or writing it is the **critical section**: the piece of code that must never run in two goroutines at once.
- Hanging next to the notebook is a single key. You must take the key before opening the notebook and hang it back when done. That key is a **mutex** (short for mutual exclusion). In Go it is `sync.Mutex`, with `Lock()` to take the key and `Unlock()` to hang it back. If the key is gone, `Lock()` makes you wait.
- Some days most people only want to read the notebook. A different rule lets any number of readers look at once, but a writer must have the room to themselves. That is an **RWMutex** (`RLock` for readers, `Lock` for the writer).
- The manager keeps a tally sheet: "5 people went to fetch supplies". Each person ticks a box when they return, and the manager waits until every box is ticked. That is a **WaitGroup**: `Add(n)` sets how many to wait for, `Done()` ticks one box, `Wait()` blocks until all are ticked.
- The first person in each morning switches on the coffee machine; everyone after just uses it. That is **`sync.Once`**: a function that runs exactly once no matter how many goroutines ask.
- On the wall is a mechanical clicker. Pressing it is one indivisible action, so nobody needs the key to use it. That is an **atomic** counter from `sync/atomic`.

### Step by step: how an increment gets lost

The line `count++` looks like one action, but the CPU does three: read the value, add 1, write it back. Start with `count = 5` and two goroutines, G1 and G2, each running `count++` with no lock.

| Step | G1 | G2 | count in memory |
| --- | --- | --- | --- |
| 1 | reads 5 | | 5 |
| 2 | | reads 5 | 5 |
| 3 | adds 1, has 6 | | 5 |
| 4 | | adds 1, has 6 | 5 |
| 5 | writes 6 | | 6 |
| 6 | | writes 6 | 6 |

Two increments ran, but the count only went up by one. Now add a mutex around `count++`:

1. G1 calls `mu.Lock()`. The key is free, so G1 takes it.
2. G2 calls `mu.Lock()`. The key is taken, so G2 waits.
3. G1 reads 5, adds 1, writes 6, then calls `mu.Unlock()`.
4. G2 now gets the key, reads 6, writes 7, unlocks.

Final value: 7, which is correct. The topic's first example does this 1000 times and prints `count: 1000`; remove the lock and the result is often below 1000.

### Why WaitGroup needs Add before go

`main` usually starts goroutines and then must wait for them before printing results. If you call `wg.Add(1)` inside the new goroutine, `main` might reach `wg.Wait()` before that goroutine has even started. At that moment the counter is still 0, so `Wait()` returns immediately and `main` carries on too early. Calling `Add(1)` before the `go` statement means the tally sheet already shows the person as "out" before they leave. Since Go 1.25 the shortcut `wg.Go(f)` does the `Add`, the `go` and the `Done` for you.

### Atomic or mutex?

An atomic operation is a single hardware instruction that reads, changes and writes a value in one indivisible step, so two goroutines cannot interleave inside it. The typed versions, such as `atomic.Int64` with `Add` and `Load`, are perfect for one counter or one on/off flag, and are faster than a lock. They stop being enough when several values must change together: if you update a total and a count separately with atomics, another goroutine can see the new total with the old count. In that case use a mutex so both changes happen inside one critical section.

### A few rules that prevent most bugs

- Keep the mutex next to the fields it protects, and never copy a struct that contains one (use pointer receivers like `func (c *Counter)`), otherwise each copy has its own key and nothing is protected.
- Write `defer mu.Unlock()` right after `mu.Lock()`, so an early return or panic still hangs the key back.
- Do not do slow work (network calls, channel sends) while holding a lock; everyone else is stuck waiting.
- If you ever need two locks, always take them in the same order everywhere, or two goroutines can each hold one and wait forever for the other (a **deadlock**).
- Go mutexes are not reentrant: locking the same mutex twice in one goroutine deadlocks.

### How you will use this

- A map or struct updated from several goroutines: add a `sync.Mutex` field named `mu`.
- A cache read constantly and updated rarely: `sync.RWMutex`.
- Starting N goroutines and waiting for all of them: `sync.WaitGroup` (or `errgroup` when they return errors).
- Loading config or opening a database connection on first use: `sync.Once` or `sync.OnceValue`.
- Request counters and feature flags: `atomic.Int64`, `atomic.Bool`.
- Always run `go test -race ./...`: the race detector reports the two conflicting accesses even when the output happens to look right.

## Core idea

### The problem: data races

A **data race** happens when two goroutines access the same memory at the same time, at least one access is a write, and nothing orders them. Even `count++` is not one step: it is *read*, *add*, *write*. Two goroutines can both read 5, both add 1 and both write 6, losing an increment. Worse, the Go memory model says a racy program can behave in surprising ways, including reading half-written values for multi-word types like strings, slices and interfaces.

Channels ([[goroutines-and-channels]]) avoid races by passing ownership. The `sync` package takes the other approach: keep the data shared, but **guard** it so only safe orderings happen.

A **critical section** is the piece of code that touches shared state and must not run in two goroutines at once.

### Mutex

`sync.Mutex` is a **mutual exclusion lock**. `Lock()` waits until the lock is free and takes it; `Unlock()` releases it. Only one goroutine can hold it.

```go
type Counter struct {
	mu sync.Mutex
	n  map[string]int
}

func (c *Counter) Inc(key string) {
	c.mu.Lock()
	defer c.mu.Unlock() // released even if the code below panics
	c.n[key]++
}
```

Conventions:

- Put the mutex next to the fields it protects, usually as an unexported field named `mu`, with a comment if not obvious.
- The zero value is an unlocked mutex; no constructor needed.
- **Never copy** a mutex after first use. Use pointer receivers (`*Counter`) so methods share one lock. `go vet` (the `copylocks` check) warns about copies.
- Go mutexes are **not reentrant**: locking twice in the same goroutine deadlocks.

### RWMutex

`sync.RWMutex` has two modes. `RLock`/`RUnlock` take a **read lock**; any number of readers can hold it together. `Lock`/`Unlock` take the **write lock**, which is exclusive with everything. Use it when reads vastly outnumber writes, for example a configuration cache. For short critical sections or balanced workloads a plain `Mutex` is often as fast, because `RWMutex` has more bookkeeping.

### WaitGroup

A `sync.WaitGroup` is a counter of outstanding goroutines. `Add(n)` increases it, `Done()` decreases it by one, and `Wait()` blocks until it reaches zero.

```go
var wg sync.WaitGroup
for _, url := range urls {
	wg.Add(1) // before starting the goroutine, not inside it
	go func() {
		defer wg.Done()
		fetch(url)
	}()
}
wg.Wait()
```

Since **Go 1.25** there is a shortcut, `wg.Go(f)`, which does the `Add(1)`, starts the goroutine and calls `Done` for you:

```go
for _, url := range urls {
	wg.Go(func() { fetch(url) })
}
wg.Wait()
```

A `WaitGroup` does not collect errors or cancel the others when one fails; for that use `errgroup` (see [[concurrency-patterns]]).

### Once, OnceFunc and OnceValue

`sync.Once` guarantees a function runs exactly once, even if many goroutines call it concurrently; the others wait until it finishes. It is the standard tool for **lazy initialisation**.

```go
var (
	once sync.Once
	db   *sql.DB
)

func getDB() *sql.DB {
	once.Do(func() { db = openDB() })
	return db
}
```

Go 1.21 added helpers that wrap this pattern: `sync.OnceFunc(f)`, `sync.OnceValue(f)` and `sync.OnceValues(f)` return a function that calls `f` once and caches its result (and error).

### sync/atomic

**Atomic operations** are single CPU-level instructions that read-modify-write a value without a lock. Since Go 1.19 the package has typed wrappers: `atomic.Int64`, `atomic.Int32`, `atomic.Uint64`, `atomic.Bool`, `atomic.Pointer[T]` and `atomic.Value`.

```go
var hits atomic.Int64
hits.Add(1)
fmt.Println(hits.Load())
```

Atomics are perfect for counters, flags and swapping a pointer to an immutable config. They are not a replacement for a mutex when you must update *several* fields consistently.

### sync.Map, sync.Pool and sync.Cond

- **`sync.Map`** is a concurrent map. The docs recommend it only for two cases: keys written once and read many times, or goroutines working on disjoint key sets. Otherwise a plain `map` plus `Mutex` is simpler and type-safe.
- **`sync.Pool`** is a cache of reusable temporary objects (like `bytes.Buffer`) that reduces allocations. The garbage collector may empty it at any time, so never store anything you cannot recreate.
- **`sync.Cond`** lets goroutines wait for a condition to become true. It is rarely needed; channels usually express the same thing more clearly.

### Choosing a tool

| Situation | Tool |
| --- | --- |
| Hand data from one goroutine to another | Channel |
| Several goroutines update one map or struct | `Mutex` |
| Many readers, rare writers | `RWMutex` |
| Wait for N goroutines | `WaitGroup` (or `errgroup` if they return errors) |
| Initialise something lazily, once | `Once` / `OnceValue` |
| Single counter or flag | `atomic.Int64`, `atomic.Bool` |
| Reuse short-lived buffers | `sync.Pool` |

```mermaid
flowchart TD
  Q["Shared data between goroutines?"] -->|no| N["No sync needed"]
  Q -->|yes| T["Transferring ownership?"]
  T -->|yes| CH["Use a channel"]
  T -->|no| S["Single number or pointer?"]
  S -->|yes| AT["sync/atomic"]
  S -->|no| R["Mostly reads?"]
  R -->|yes| RW["RWMutex"]
  R -->|no| MU["Mutex"]
```

### How a mutex serialises access

```mermaid
sequenceDiagram
  participant G1 as Goroutine 1
  participant M as Mutex
  participant G2 as Goroutine 2
  G1->>M: Lock
  M-->>G1: acquired
  G2->>M: Lock
  Note over G2,M: G2 blocks
  G1->>M: Unlock
  M-->>G2: acquired
  G2->>M: Unlock
```

## Example

### 1. Seeing the race, then fixing it with a Mutex

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var (
		mu    sync.Mutex
		count int
		wg    sync.WaitGroup
	)
	for range 1000 { // range over int: Go 1.22+
		wg.Add(1)
		go func() {
			defer wg.Done()
			mu.Lock() // remove these two lines and run with -race to see the bug
			count++
			mu.Unlock()
		}()
	}
	wg.Wait()
	fmt.Println("count:", count)
}
```

```text
count: 1000
```

Without the lock, `go run -race main.go` prints a `WARNING: DATA RACE` report showing the two conflicting accesses, and the count is often below 1000.

### 2. A thread-safe cache with RWMutex and atomic stats

```go
package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

type Cache struct {
	mu     sync.RWMutex // guards data
	data   map[string]string
	hits   atomic.Int64 // atomics need no lock
	misses atomic.Int64
}

func NewCache() *Cache { return &Cache{data: make(map[string]string)} }

func (c *Cache) Get(k string) (string, bool) {
	c.mu.RLock() // many readers at once
	v, ok := c.data[k]
	c.mu.RUnlock()
	if ok {
		c.hits.Add(1)
	} else {
		c.misses.Add(1)
	}
	return v, ok
}

func (c *Cache) Set(k, v string) {
	c.mu.Lock() // exclusive
	defer c.mu.Unlock()
	c.data[k] = v
}

func main() {
	c := NewCache()
	c.Set("lang", "go")

	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if i%10 == 0 {
				c.Get("missing")
			} else {
				c.Get("lang")
			}
		}()
	}
	wg.Wait()
	fmt.Println("hits:", c.hits.Load(), "misses:", c.misses.Load())
}
```

```text
hits: 90 misses: 10
```

### 3. Lazy, concurrency-safe config loading with OnceValues

A real service often loads configuration on first use. `sync.OnceValues` (Go 1.21+) runs the loader once and caches both the value and the error, even under concurrent calls.

```go
package main

import (
	"fmt"
	"os"
	"sync"
)

type Config struct{ Port string }

var loadConfig = sync.OnceValues(func() (Config, error) {
	fmt.Println("loading config...") // printed only once
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	return Config{Port: port}, nil
})

func main() {
	var wg sync.WaitGroup
	for range 3 {
		wg.Go(func() { // Go 1.25+; on older versions use Add/Done
			cfg, err := loadConfig()
			if err != nil {
				panic(err)
			}
			fmt.Println("port", cfg.Port)
		})
	}
	wg.Wait()
}
```

```text
loading config...
port 8080
port 8080
port 8080
```

## Pitfalls

- **Copying a struct that contains a mutex.** A value receiver like `func (c Counter) Inc()` locks a *copy*, so nothing is protected. Use pointer receivers and let `go vet` catch `copylocks` issues.
- **Calling `wg.Add` inside the goroutine.** `Wait` may run before the goroutine has called `Add`, see a zero counter and return early. Call `Add` before `go`, or use `wg.Go` (Go 1.25+).
- **Forgetting to unlock on an early return.** Use `defer mu.Unlock()` right after `Lock()` unless you have measured that the defer matters (it is very cheap since Go 1.14).
- **Holding a lock while doing slow work.** Network calls or channel sends inside a critical section block every other goroutine and can cause deadlocks. Copy what you need, unlock, then do the slow work.
- **Locking in inconsistent order.** If goroutine A locks `x` then `y` and goroutine B locks `y` then `x`, they can deadlock. Always acquire multiple locks in the same order.
- **Mixing atomic and non-atomic access** to the same variable. Every access must be atomic, or none. The typed `atomic.Int64` makes this hard to get wrong.
- **Reaching for `sync.Map` by default.** It loses type safety and is slower for mixed read/write workloads. Start with `map` + `Mutex`.
- **Trusting tests without `-race`.** Races often do not show up as wrong output on your laptop. Run `go test -race ./...` in CI.

> **Note:** A mutex protects *data*, not code. Decide which fields each lock guards, write it down in a comment, and make every access to those fields go through the lock.

## Revision questions

<details>
<summary>What is a data race and why is count++ from two goroutines unsafe?</summary>

A data race is concurrent access to the same memory, at least one a write, with no synchronisation. `count++` is read, add, write; two goroutines can interleave and both write the same new value, losing an update.

</details>

<details>
<summary>When would you choose RWMutex over Mutex?</summary>

When reads are far more frequent than writes and critical sections are not tiny, so letting many readers proceed in parallel pays off. Otherwise `Mutex` is simpler and often just as fast.

</details>

<details>
<summary>Why must wg.Add be called before the go statement?</summary>

If `Add` runs inside the goroutine, `Wait` may execute first, see a counter of zero and return before the work has even started.

</details>

<details>
<summary>What would happen if a method with a value receiver locked a mutex field?</summary>

The method gets a copy of the struct, including a copy of the mutex, so it locks a lock nobody else uses. There is no protection and the race remains. `go vet` reports this.

</details>

<details>
<summary>When is sync/atomic a better choice than a mutex, and when is it not enough?</summary>

It is better for a single counter, flag or pointer swap: faster and lock-free. It is not enough when several values must change together consistently, because each atomic operation is independent.

</details>

<details>
<summary>Practical task: make this type safe for concurrent use: type Stats struct{ m map[string]int }.</summary>

```go
type Stats struct {
	mu sync.Mutex
	m  map[string]int
}

func (s *Stats) Inc(k string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.m[k]++
}
```

</details>

## Related

- [[goroutines-and-channels]]
- [[context]]
- [[concurrency-patterns]]
- [[testing-go]]
- [[pointers-memory]]
