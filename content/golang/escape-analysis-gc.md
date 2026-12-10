---
title: "Escape analysis and the garbage collector"
summary: "Where Go allocates (stack vs heap), how to read escape analysis with -gcflags=-m, how the concurrent mark-sweep garbage collector works, tuning with GOGC and GOMEMLIMIT, practical ways to cut allocations, and reusing objects with sync.Pool."
parent: pointers-memory
order: 10
level: advanced
tags: [golang, memory, gc, performance, escape-analysis]
updated: 2026-12-09
sources:
  - https://go.dev/doc/gc-guide
  - https://go.dev/doc/faq#stack_or_heap
  - https://pkg.go.dev/runtime
  - https://pkg.go.dev/sync#Pool
  - https://go.dev/blog/greenteagc
  - https://go.dev/doc/go1.26
---

## TL;DR

Go puts a value on the cheap, self-cleaning **stack** when the compiler can prove it does not outlive its function, and on the garbage-collected **heap** when it **escapes**. You can see each decision with `go build -gcflags=-m`. The **garbage collector** (GC) is a concurrent, non-moving, tri-colour mark-sweep collector that runs alongside your program; `GOGC` controls how much the heap may grow before a cycle and `GOMEMLIMIT` sets a soft memory cap. The best tuning is allocating less: preallocate, avoid needless pointers and interface boxing, and reuse short-lived buffers with `sync.Pool`, always after measuring with benchmarks and profiles.

## Explained simply

### The problem, before any jargon

Every value your Go program creates needs some memory, and that memory must be given back when the value is no longer needed. In C you do this by hand, and forgetting (or freeing too early) causes leaks and crashes. Go does it for you, but "for you" has a price. Some memory is free to clean up; other memory needs a background cleaner that costs CPU time and makes the program use more RAM.

Most of the time you do not care. But in a hot loop, a busy web handler or a container with a memory limit, those costs show up as higher latency, more CPU and out-of-memory kills. Knowing where Go puts your values, and how the cleaner works, tells you which code changes actually help.

### The picture to keep in your head

Picture a restaurant with waiters and tables.

- Each waiter carries a **tray**. That is the **stack**: every goroutine has its own, and each function call gets a section of it. Putting a plate on the tray is instant, and when the trip ends (the function returns) the tray is wiped clean automatically. Nobody has to think about it.
- The **tables** are the **heap**: shared memory where a plate can stay as long as someone is still using it. Placing a plate on a table takes more work, and someone must later clear it.
- Before service, the manager checks each plate: "will anyone still need this after the waiter's trip ends?" That check is **escape analysis**, done by the compiler. If the answer is provably no, the plate rides the tray. If the plate might be kept (returned to the caller, stored somewhere long-lived, handed to an unknown customer), it **escapes** and goes on a table.
- The busboy is the **garbage collector** (GC). He walks the room with a clipboard, marks every table that is still in use (**mark**), then clears the unmarked ones (**sweep**), all while the restaurant keeps serving. Two very short pauses at the start and end of a round are the only times service stops.
- **`GOGC`** decides how messy the room may get before the busboy starts a round. **`GOMEMLIMIT`** is the capacity sign on the wall: as the room gets close to it, the busboy works harder.
- **`sync.Pool`** is a stack of clean plates by the kitchen door: take one, use it, put it back, so new plates are not made every time. Staff may clear that stack during cleanup rounds, so never rely on a particular plate still being there.

Where the picture breaks: Go has no keyword that chooses tray or table. `new(T)`, `&T{}` and `make` do not mean "heap". Only the compiler's analysis decides.

### Step by step: four small functions, four decisions

Take this file, `escape.go`, with `type Point struct{ X, Y int }`:

```go
func byValue() Point    { p := Point{1, 2}; return p }
func byPointer() *Point { p := Point{3, 4}; return &p }
func localOnly() int    { p := &Point{5, 6}; return p.X + p.Y }
func boxed(n int)       { fmt.Println(n) }
```

Ask the compiler to explain itself with `go build -gcflags=-m escape.go`. Walk each one as the manager would:

1. **`byValue`** returns a copy of `p`. The original never leaves the function, so it stays on the stack. No message, no allocation.
2. **`byPointer`** returns `&p`, the address of a local. The caller will use it after the function has returned, so `p` cannot live on the tray. Output: `moved to heap: p`.
3. **`localOnly`** takes an address with `&Point{5, 6}`, which looks like a heap allocation, but the pointer is only used inside the function. Output: `&Point{...} does not escape`. Taking an address is not the same as escaping.
4. **`boxed`** passes `n` to `fmt.Println`, which accepts `any` (an interface). Converting to an interface and calling into code the compiler cannot see through makes it play safe. Output: `n escapes to heap`.

| Function | Where the value lives | Allocations per call |
| --- | --- | --- |
| `byValue` | stack | 0 |
| `byPointer` | heap | 1 |
| `localOnly` | stack | 0 |
| `boxed` | heap (the boxed `n`) | depends on the value |

A benchmark run with `go test -bench . -benchmem` confirms this: `byPointer` shows `1 allocs/op`. That column, not guessing, is how you check.

### How the cleaner decides when to run

The GC's work is proportional to the **live heap**: the data still reachable from your variables, which must all be scanned. Garbage itself costs nothing to skip. So a program with 50 MB live and gigabytes of short-lived garbage still scans only about 50 MB per cycle.

`GOGC` (default 100) is a percentage of growth allowed over the live heap left after the last cycle:

1. After a cycle, 100 MB is still live.
2. With `GOGC=100`, the next cycle aims to start when the heap reaches 100 + 100% of 100 = 200 MB.
3. With `GOGC=200`, it waits until 300 MB: fewer cycles, less CPU, more memory.
4. With `GOGC=50`, it starts at 150 MB: more cycles, less memory.

`GOMEMLIMIT` adds a soft ceiling. In a container limited to 1 GiB, setting it to about 90 to 95 percent (for example `GOMEMLIMIT=900MiB`) makes the GC run more often as memory approaches that line, instead of the kernel killing the process. It cannot save you if the live data itself is too big.

### Why fewer allocations beats tuning

Every heap allocation is work for the allocator now and for the GC later. So the cheapest fix is usually to allocate less, after measuring:

- Preallocate with `make([]T, 0, n)` when you know the size.
- Use values instead of pointers for small structs: a `[]Point` is one allocation, a `[]*Point` is one per element.
- Avoid passing values as `any` in hot paths.
- Reuse buffers (`Reset`, `strings.Builder`, or `sync.Pool`). In the topic's benchmark, a pooled `bytes.Buffer` went from 1 allocation per call to 0.

### When you will meet this

- A benchmark shows `allocs/op` above zero in a function you expected to be free: run `-gcflags=-m` and look for `moved to heap` or `escapes to heap`.
- A profile shows a lot of CPU in `runtime.mallocgc` or GC workers: reduce allocations first, tune second.
- A Go service in a container gets OOM-killed: set `GOMEMLIMIT` a little below the container limit.
- Memory stays high after a big request: a small sub-slice may be keeping a huge backing array alive, so copy what you need.
- Someone proposes `sync.Pool` for database connections: wrong tool, because pooled items can vanish at any GC.

## Core idea

### Stack vs heap

Each goroutine has its own **stack**, a region that grows and shrinks as functions are called and return (it starts at a few kilobytes and Go grows it automatically). Allocating on a stack is just moving a pointer, and freeing is automatic when the function returns. The **heap** is a shared pool of memory whose objects can live as long as someone references them; the garbage collector must find and free them, which costs CPU time.

| | Stack | Heap |
| --- | --- | --- |
| Allocation cost | a few instructions | allocator call, GC bookkeeping |
| Freed by | function return | garbage collector |
| Lifetime | the function call | as long as reachable |
| Cache behaviour | excellent, hot | scattered |
| Visible in `-benchmem` as | nothing | `allocs/op` and `B/op` |

Go has no `stack` or `heap` keyword. `new(T)`, `&T{}` and `make` do **not** mean "heap"; the compiler decides.

### Escape analysis

**Escape analysis** is a compile-time pass that asks, for each variable: could a reference to it still be used after the function returns? If yes, the variable **escapes to the heap**. If the compiler can prove the answer is no, it stays on the stack, even if you took its address.

Common reasons a value escapes:

- You **return a pointer** to a local: `return &x`.
- A pointer is **stored** somewhere that outlives the call (a global, a struct field of a longer-lived object, a channel send, a slice or map element).
- A value is converted to an **interface** (`any`) and the compiler cannot see through the call, as with many `fmt.Println` arguments.
- A **closure** captures a variable and the closure itself escapes (for example it is started with `go func()` or returned).
- The size is **not known at compile time** or too large: `make([]byte, n)` with variable `n`, or objects bigger than the compiler's limits (currently about 64 KB for implicit variables and 10 MB for explicit `new` or `make`).
- A method is called through an interface, so the compiler cannot inline or analyse the callee.

```mermaid
flowchart TD
  A["variable declared in function"] --> B{"reference outlives the function?"}
  B -->|"yes: returned, stored, captured"| H["heap allocation"]
  B -->|"no"| C{"size known and small?"}
  C -->|"yes"| S["stack allocation"]
  C -->|"no"| H
```

### Reading the compiler's decisions

Ask the compiler to explain with `-gcflags=-m`. Repeating the flag, `-m -m`, adds the reason and the data-flow path:

```text
go build -gcflags=-m ./...
go build -gcflags="-m -m" ./pkg/hot 2>&1 | grep -E "escapes|moved to heap"
```

Key messages: `moved to heap: x` (a local variable was promoted), `&T{...} escapes to heap` (an allocation expression), `x does not escape` (stack), `can inline f` (small function that is copied into callers, which often lets values stay on the stack), and `leaking param: p` (the parameter's referent flows to the result or heap). Add `-l` to disable inlining while experimenting, and use `go test -bench . -benchmem` to confirm real allocation counts rather than guessing.

### The garbage collector

The Go GC is a **concurrent, tri-colour, mark-sweep** collector. It is **non-moving** (objects never change address, so pointers stay stable) and **non-generational** (it does not segregate young from old objects). A cycle looks like this:

1. **Sweep termination and start.** A very short stop-the-world pause (typically well under a millisecond) turns on the **write barrier**, a bit of code that records pointer writes while the GC runs.
2. **Concurrent mark.** Background workers use about 25% of available CPU (`GOMAXPROCS`) to colour objects. **White** objects are not yet seen, **grey** are found but their children are unscanned, **black** are fully scanned. Everything reachable from **roots** (globals, goroutine stacks, registers) ends up black. If your program allocates too fast, **mutator assists** make allocating goroutines help mark.
3. **Mark termination.** Another tiny pause finishes marking.
4. **Concurrent sweep.** White objects are unreachable garbage; their memory is returned to be reused. Sweeping happens lazily as allocation needs space.

```mermaid
stateDiagram-v2
  [*] --> Off
  Off --> Mark: "heap reaches target"
  Mark --> Mark: "workers scan, write barrier on"
  Mark --> Sweep: "mark termination pause"
  Sweep --> Off: "garbage reclaimed"
  Off --> [*]
```

The cost of a GC cycle is proportional to the **live heap** (reachable data that must be scanned), not to the amount of garbage. A program with a 50 MB live heap and 5 GB of garbage per second still marks only 50 MB. Go 1.25 shipped an experimental **Green Tea** GC (`GOEXPERIMENT=greenteagc`) that scans memory in larger, more cache-friendly spans, and Go 1.26 makes it the default, reportedly cutting GC CPU cost on many programs by around 10 percent. The semantics you see are unchanged.

### GOGC and GOMEMLIMIT

**`GOGC`** (default 100) is the heap growth percentage: the next cycle starts when the heap has grown by `GOGC`% over the live heap left after the previous cycle. With 100 MB live and `GOGC=100`, the GC aims to start around 200 MB total. Doubling to 200 means fewer cycles but up to 3x live memory; `GOGC=off` disables collection (dangerous without a limit). You can change it from code with `debug.SetGCPercent(n)`.

**`GOMEMLIMIT`** (Go 1.19+) sets a **soft limit** on the Go runtime's total memory, for example `GOMEMLIMIT=900MiB`, or `debug.SetMemoryLimit`. The GC works harder as memory approaches the limit; it is not a hard cap and cannot prevent an OOM from truly live data. The recommended pattern for containers is to set `GOMEMLIMIT` to roughly 90 to 95 percent of the container limit, and leave `GOGC` at default, or use `GOGC=off` with a limit for batch programs that should use all available memory.

A few more tools: `runtime.ReadMemStats` and `runtime/metrics` give heap size and GC counts; `GODEBUG=gctrace=1` prints one line per cycle; `runtime.GC()` forces a collection (use in tests, not production). See [[profiling-go]] for heap profiles that show where allocations come from, using `-sample_index=alloc_space`.

### Reducing allocations

Measure first (`-benchmem`, heap profiles). Then, in order of payoff:

- **Preallocate.** `make([]T, 0, n)` and `make(map[K]V, n)` avoid repeated growth and copying (see [[slices-maps]]).
- **Prefer values over pointers** for small structs: fewer objects for the GC to trace, better locality. A `[]Point` is one allocation; a `[]*Point` is one per element.
- **Avoid interface boxing in hot paths.** Passing an `int` to a function taking `any` can allocate; use concrete types or generics.
- **Reuse buffers**: `bytes.Buffer.Reset`, `strings.Builder` with `Grow`, or a `sync.Pool`.
- **Avoid string/[]byte conversions** in loops; each is a copy. See [[strings-runes-go]].
- **Return values, accept pointers to fill.** An API such as `Read(p []byte)` lets the caller control allocation.
- **Don't retain big backing arrays.** A tiny sub-slice keeps the whole original array alive; copy what you need.
- **Reduce pointer-rich structures.** A slice of structs without pointers (numbers, fixed arrays) need not be scanned at all.

### sync.Pool

**`sync.Pool`** holds a set of temporary objects that can be reused to take pressure off the allocator and GC. `Get` returns a pooled object or calls `New`; `Put` returns it. Facts that matter:

- It is **safe for concurrent use** and designed to scale with per-P (processor) local caches.
- Items may be **dropped at any time**: the pool is cleared across GC cycles (with a one-cycle "victim cache" since Go 1.13). Never use it for state that must persist, such as a connection pool.
- You must **reset** objects before `Put` (or after `Get`) since they hold old data.
- It pays off for objects that are **frequently allocated, medium-sized and short-lived**, like `bytes.Buffer`, encoders and scratch slices. The standard library uses it in `fmt` and `encoding/json`. For tiny objects the overhead is not worth it.

## Example

### Example 1: see escape analysis decisions

```go
// escape.go
package main

import "fmt"

type Point struct{ X, Y int }

// Returns a value: the Point is copied out, nothing escapes.
func byValue() Point {
	p := Point{1, 2}
	return p
}

// Returns a pointer: p must outlive the call, so it escapes.
func byPointer() *Point {
	p := Point{3, 4}
	return &p
}

// Pointer used only locally: stays on the stack.
func localOnly() int {
	p := &Point{5, 6}
	return p.X + p.Y
}

// Boxing into an interface for Println makes the value escape.
func boxed(n int) {
	fmt.Println(n)
}

func main() {
	_ = byValue()
	_ = byPointer()
	_ = localOnly()
	boxed(42)
}
```

```bash
go build -gcflags=-m escape.go 2>&1 | grep -v "^#"
```

Expected output (trimmed to the escape lines; Go 1.24 also prints many `can inline` and `inlining call` lines, and exact line numbers vary):

```text
./escape.go:16:2: moved to heap: p
./escape.go:22:7: &Point{...} does not escape
./escape.go:28:13: ... argument does not escape
./escape.go:28:14: n escapes to heap
```

`moved to heap: p` is the key line: `byPointer` forced `p` to the heap, while `localOnly`'s `&Point{5, 6}` "does not escape" and costs nothing. A benchmark confirms it: `byPointer` shows `1 allocs/op`, the others show `0`.

### Example 2: GC tuning and observing a cycle

```go
// gcdemo.go
package main

import (
	"fmt"
	"runtime"
	"runtime/debug"
)

var keep [][]byte // retained data forms the live heap

func heapMB() uint64 {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	return m.HeapAlloc / 1024 / 1024
}

func main() {
	old := debug.SetGCPercent(100) // same as GOGC=100, returns previous value
	fmt.Println("previous GOGC:", old)
	debug.SetMemoryLimit(512 << 20) // soft limit: 512 MiB (like GOMEMLIMIT=512MiB)

	for i := 0; i < 20; i++ {
		keep = append(keep, make([]byte, 5<<20)) // retain 5 MiB each time
		_ = make([]byte, 5<<20)                  // 5 MiB of garbage
	}
	fmt.Println("live heap MB before GC:", heapMB())

	keep = nil // drop references: everything becomes garbage
	runtime.GC()
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	fmt.Println("live heap MB after GC:", heapMB(), "cycles:", m.NumGC > 0)
}
```

```bash
GODEBUG=gctrace=1 go run gcdemo.go 2>&1 | head -5   # one line per GC cycle
go run gcdemo.go
```

Expected output of the program (trace lines look like `gc 1 @0.012s 2%: 0.010+1.2+0.003 ms clock, ... 4->4->4 MB, 8 MB goal`):

```text
previous GOGC: 100
live heap MB before GC: 100
live heap MB after GC: 0 cycles: true
```

The before value is roughly 100 to 200 (125 in one run) depending on timing; the after value drops to near zero because nothing is reachable. In `gctrace`, the `4->4->4 MB` numbers are heap at start, at end, and live; `8 MB goal` is the next trigger.

### Example 3: sync.Pool versus allocating every time

```go
// pool_test.go
package main

import (
	"bytes"
	"sync"
	"testing"
)

var bufPool = sync.Pool{
	New: func() any { return new(bytes.Buffer) }, // called only when the pool is empty
}

func renderAlloc(name string) int {
	b := new(bytes.Buffer) // new buffer on every call
	b.WriteString("hello, ")
	b.WriteString(name)
	return b.Len()
}

func renderPooled(name string) int {
	b := bufPool.Get().(*bytes.Buffer)
	b.Reset()          // clear leftovers from the previous user
	defer bufPool.Put(b) // return it for reuse
	b.WriteString("hello, ")
	b.WriteString(name)
	return b.Len()
}

func BenchmarkAlloc(b *testing.B) {
	for i := 0; i < b.N; i++ {
		renderAlloc("gopher")
	}
}

func BenchmarkPooled(b *testing.B) {
	for i := 0; i < b.N; i++ {
		renderPooled("gopher")
	}
}
```

```bash
go mod init demo 2>/dev/null
go test -bench=. -benchmem
```

Expected output (numbers vary; the allocation column is what to compare):

```text
BenchmarkAlloc-8      8000000    165 ns/op     64 B/op     1 allocs/op
BenchmarkPooled-8    25000000     42 ns/op      0 B/op     0 allocs/op
```

The unpooled version allocates because `bytes.Buffer` grows its internal 64-byte array on the heap; pooling helps most when objects are large (kilobytes) and used across many goroutines, and matters little for tiny ones.

## Pitfalls

- **Optimising before measuring.** Guessing which values escape wastes time and hurts readability. Use `-benchmem`, `pprof` allocation profiles and `-gcflags=-m` on the hot function only.
- **Believing `&x` means heap and `x` means stack.** The compiler decides by usage. Don't contort APIs to avoid pointers; do avoid needless pointers inside slices and maps of small items.
- **Setting `GOGC=off` or a huge value without a limit.** Memory grows without bound and the process is OOM-killed. Pair with `GOMEMLIMIT`, or leave the default.
- **Treating `GOMEMLIMIT` as a hard limit.** It is soft: if live data exceeds it the program still grows, and the GC may thrash (spend most CPU collecting). Leave headroom for stacks, cgo and OS memory the Go runtime does not count, and monitor.
- **Putting state in `sync.Pool`.** Items disappear at GC time, and an object you forgot to `Reset` leaks data between requests (a security bug). Pool only reusable scratch objects, reset on each use, and don't pool objects that hold large outliers: a buffer that once grew to 100 MB stays in the pool, so cap size before `Put`.
- **Keeping a reference by accident.** A global map, a long-lived slice of pointers, or a sub-slice of a huge array keeps data alive, so memory never drops. Set elements to `nil` when removing from pointer slices, and copy small pieces out of big buffers.
- **Using `runtime.GC()` or finalizers as program logic.** `runtime.SetFinalizer` runs at an unspecified time or never. Use explicit `Close` methods and `defer`, and consider `runtime.AddCleanup` (Go 1.24+) only as a safety net.

> **Note:** Go promises memory safety, not a particular allocation strategy: escape analysis results change between compiler versions, and what escapes today may not tomorrow. Never write code that depends on a value being on the stack. If it matters, write a benchmark with `-benchmem` and keep it in your tests.

## Revision questions

<details>
<summary>How does Go decide whether a variable lives on the stack or the heap?</summary>

The compiler's escape analysis checks whether a reference to the variable can outlive the function (returned, stored in a longer-lived object, captured by an escaping closure, sent on a channel, converted to an interface it cannot see through) or whether its size is unknown or large. If so it is heap allocated; otherwise it stays on the stack.

</details>

<details>
<summary>How do you see escape analysis results?</summary>

Build with `go build -gcflags=-m` (add a second `-m` for reasons). Lines such as `moved to heap: x` and `escapes to heap` mark heap allocations, `does not escape` marks stack values. Confirm with benchmarks using `-benchmem`, which report `allocs/op`.

</details>

<details>
<summary>Describe how Go's garbage collector works and what influences its cost.</summary>

It is a concurrent, non-moving, tri-colour mark-sweep collector with short stop-the-world phases and a write barrier during marking. Workers mark all objects reachable from roots, then unreachable memory is swept and reused. Cost scales with the live heap and pointer density, not the amount of garbage, and with how often cycles run.

</details>

<details>
<summary>What do GOGC and GOMEMLIMIT do, and how do they interact?</summary>

`GOGC` (default 100) sets how much the heap may grow past the live size before the next cycle; higher means fewer cycles and more memory. `GOMEMLIMIT` is a soft total memory cap that makes the GC run more often as the limit nears. Together, `GOGC=off` plus a limit gives "use memory up to the cap", but the limit cannot rescue a program whose live data exceeds it.

</details>

<details>
<summary>Name practical ways to reduce allocations in a hot path.</summary>

Preallocate slices and maps with known capacity, reuse buffers or use `sync.Pool`, avoid converting concrete values to interfaces and repeated string/byte conversions, prefer value types over pointers in slices, avoid retaining large backing arrays, and measure with `-benchmem` and allocation profiles.

</details>

<details>
<summary>When is sync.Pool appropriate, and what must you remember when using it?</summary>

Use it for frequently created, short-lived, reusable objects like buffers shared across goroutines. Items can be evicted at any GC, so you can never rely on getting back what you put in; always reset objects before reuse, and don't pool objects with unbounded size or required lifetime such as database connections.

</details>

## Related

- [[pointers-memory]] for pointers, nil and the basics of stack and heap
- [[profiling-go]] for CPU and heap profiles with pprof
- [[slices-maps]] for capacity, growth and backing arrays
- [[sync-package]] for `sync.Pool` alongside mutexes and `WaitGroup`
- [[strings-runes-go]] for string and byte conversion costs
- [[go-tooling]] for `-gcflags`, `-ldflags` and build flags
- [[testing-go]] for benchmarks with `-benchmem`
