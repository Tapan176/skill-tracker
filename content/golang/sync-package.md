---
title: "sync, mutexes and WaitGroups"
summary: "Protecting shared data with sync.Mutex and RWMutex, waiting for goroutines with WaitGroup, running setup once with Once, lock-free counters with sync/atomic, plus sync.Map, sync.Pool and the race detector."
parent: goroutines-and-channels
order: 10
level: intermediate
tags: [golang]
updated: 2026-12-06
sources:
  - https://pkg.go.dev/sync
  - https://pkg.go.dev/sync/atomic
  - https://go.dev/ref/mem
  - https://go.dev/doc/articles/race_detector
  - https://go.dev/doc/go1.25
---

## TL;DR

When several goroutines touch the same variable and at least one writes, you have a **data race** and the result is undefined. The `sync` package fixes that: a `Mutex` lets one goroutine in at a time, an `RWMutex` allows many readers or one writer, a `WaitGroup` waits for a group of goroutines to finish, and `Once` runs initialisation exactly once. For single counters and flags, `sync/atomic` is faster. Always test with `go test -race`.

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

## Explained simply

Imagine a shared notebook in an office where people record the coffee count. If two people grab it at the same moment, each reads "5", writes "6", and one cup goes missing. A **mutex** is a single key on a hook: you take the key, update the notebook, hang the key back. Anyone else wanting to write waits for the key.

An **RWMutex** is a reading room rule: any number of people may read at the same time, but when someone needs to write, everyone else leaves until they are done.

A **WaitGroup** is the manager's tally sheet: "five people went out for lunch". Each one ticks a box when back, and the manager waits until all five are ticked before starting the meeting.

**Once** is the first person in the morning switching on the coffee machine; everyone after just uses it.

An **atomic counter** is a mechanical clicker: pressing it is one indivisible action, so you never need a key for it.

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
