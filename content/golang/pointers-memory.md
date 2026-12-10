---
title: "Pointers and memory"
summary: "What pointers are (& and *), when to pass pointers vs values, nil pointers, how Go decides between stack and heap with escape analysis, how the garbage collector works (including Green Tea in Go 1.26), and practical ways to reduce allocations."
parent: null
order: 40
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Pointer_types
  - https://go.dev/tour/moretypes/1
  - https://go.dev/doc/faq#stack_or_heap
  - https://go.dev/doc/gc-guide
  - https://go.dev/doc/go1.26
  - https://go.dev/doc/diagnostics
  - https://pkg.go.dev/runtime
---

## TL;DR

A **pointer** holds the memory address of a value: `&x` takes the address, `*p` reads or writes the value it points to, and the zero value is `nil`. Pass pointers when a function must modify the caller's value or when copying would be expensive; otherwise values are simpler and often faster. Go decides automatically whether a value lives on the cheap **stack** or the garbage-collected **heap** using **escape analysis**, and the **garbage collector** frees heap memory for you. You influence performance by allocating less, not by managing memory by hand.

## Explained simply

### The problem, before any jargon

When you call a function in Go and pass it a variable, the function receives a **copy**. That is usually what you want: the function cannot accidentally change your data. But sometimes you *want* it to change your data, for example "add 10 to this account balance" or "fill in the missing fields of this config". And sometimes the value is a big struct, and copying all its fields on every call is wasteful.

Both needs have the same answer: instead of handing over the value, hand over *where the value lives*. That is a **pointer**. Once pointers exist, two more questions follow naturally: where in memory should values live so that they stay valid as long as someone points at them, and who cleans up values nobody needs anymore? Go answers both automatically, and this topic explains how, so that you can read and predict what your code does.

### The picture to keep in your head

Think of memory as a long street of houses.

- Each house has a number, its **address**. A value (say the integer 21) is the family living in a house.
- A **pointer** is a slip of paper with a house number written on it. Its type says what kind of family lives there: `*int` is "a slip pointing to a house holding an int".
- `&x` (the **address-of** operator) means "write down the house number of `x`".
- `*p` (**dereference**) means "go to the house written on slip `p`" so you can read or change what is inside.
- Copying a slip is cheap, and everyone holding a copy reaches the same house. That is how a function can change the caller's variable.
- A **nil** pointer is a blank slip. Trying to visit it makes the program **panic** (crash with "nil pointer dereference").
- Go has two neighbourhoods. The **stack** is like a hotel room booked for one function call: instant check-in, wiped the moment the call returns. The **heap** is long-term storage that stays as long as somebody still holds a slip pointing there.

Unlike in C, you cannot do arithmetic on a slip ("house number plus one") without the special `unsafe` package, so a non-nil Go pointer always points to a real value of the right type.

### Step by step: copy versus pointer

```go
func doubleValue(n int)    { n *= 2 }
func doublePointer(n *int) { *n *= 2 }

x := 21
p := &x
doubleValue(x)
doublePointer(&x)
fmt.Println(x, *p)
```

Pretend `x` lives in house number 100.

| Step | What happens | `x` (house 100) | Other values |
| --- | --- | --- | --- |
| 1 | `x := 21` | 21 | |
| 2 | `p := &x` | 21 | `p` holds 100 |
| 3 | `doubleValue(x)`: the function gets its own copy `n = 21` in a new place, doubles it to 42, returns, and the copy is thrown away | 21 | |
| 4 | `doublePointer(&x)`: the function gets a copy of the slip, `n = 100`. `*n *= 2` goes to house 100 and doubles what is there | 42 | |
| 5 | `fmt.Println(x, *p)`: `*p` visits house 100 too | 42 | prints `42 42` |

Notice that Go still copied something in step 4: the slip itself. Go always passes **by value**; with a pointer, the value being copied is an address.

### Where values live: escape analysis

In C, returning the address of a local variable is a classic bug: the hotel room is wiped when the function returns, and the slip points to garbage. In Go this is safe:

```go
func newCounter() *int {
	n := 0
	return &n
}
```

Before the program runs, the compiler performs **escape analysis**: for each value it asks "could anything still refer to this after the function returns?". If not, the value stays on the stack, which costs almost nothing. If yes, the value **escapes** to the heap. Here `&n` is returned, so `n` goes to the heap. Other common reasons to escape: a closure that outlives the function captures the variable, the value is stored in a global or sent to another goroutine, or its size is not known when compiling. You can watch these decisions with `go build -gcflags=-m`, which prints lines like `moved to heap: n`.

### Who cleans up the heap

Stack memory is freed automatically when a call returns. Heap memory is freed by the **garbage collector (GC)**. Picture a caretaker who starts from every slip currently held by the program (the **roots**: global variables and each goroutine's stack), follows each slip to its house, then follows any slips found inside those houses, marking every house reached. This is the **mark** phase. Every unmarked house is unreachable, so its space is reclaimed in the **sweep** phase. Go's collector does this mostly at the same time as your code runs, with pauses typically well under a millisecond.

Since Go 1.26 the default marking algorithm is **Green Tea**, which cleans small objects a whole page at a time and cuts GC overhead by roughly 10 to 40% in GC-heavy programs. Your code does not change.

Two settings control when the caretaker starts. **`GOGC`** (default 100) means "collect once the heap has grown 100% since the last collection's live data". **`GOMEMLIMIT`** sets a soft memory ceiling, useful in containers.

### Value or pointer?

- Use a **value** when the function only reads the data and the type is small (numbers, small structs, `time.Time`).
- Use a **pointer** when the function must modify the caller's value, when the struct is large, when it holds something that must not be copied (such as `sync.Mutex`), or when "not set" (`nil`) is a meaningful answer, as in optional JSON fields.
- Slices, maps, channels and interfaces already contain pointers inside, so you rarely need a pointer *to* them.
- Pointers are not automatically faster: they can force heap allocation and extra GC work, while copying a small struct on the stack is very cheap.

### How to spot it

- A panic reading "invalid memory address or nil pointer dereference": some pointer was nil when a field was accessed.
- A function changes a struct but the caller sees no change: it received a copy, not a pointer.
- `go build -gcflags=-m` output says `moved to heap`, and a profile shows the GC using a lot of CPU: reduce allocations by preallocating slices with `make([]T, 0, n)`, reusing buffers, and storing `[]Item` instead of `[]*Item` (one allocation instead of one per element).
- Memory keeps growing: something (a global map, a small slice of a huge array) still points at data you thought was gone, so the GC cannot free it.

## Core idea

### Memory, addresses and pointers

Every variable lives somewhere in memory, and that location has a numeric **address**. A **pointer** is a variable whose value is such an address. The pointer's type records what it points to: `*int` is "pointer to int", `*User` is "pointer to User".

| Syntax | Name | Meaning |
| --- | --- | --- |
| `*T` (in a type) | pointer type | "pointer to a T" |
| `&x` | **address-of** operator | the address of variable `x` |
| `*p` (in an expression) | **dereference** | the value stored at the address in `p` |
| `p.Field` | automatic dereference | same as `(*p).Field` for struct pointers |
| `new(T)` | allocate | a pointer to a new zeroed `T` |
| `nil` | zero value | a pointer that points to nothing |

Go 1.26 extended `new` to accept an expression: `new(42)` or `new(time.Now())` returns a pointer to a new variable initialised to that value, which is handy for optional pointer fields. On older versions, write a small helper or a temporary variable.

```mermaid
flowchart LR
  P["p (type *int) holds address 0xc000012345"] -->|"*p"| X["x (type int) = 42 at 0xc000012345"]
```

Unlike C, Go has **no pointer arithmetic** (you cannot do `p + 1` to move through memory) unless you use the `unsafe` package. That makes pointers much safer: a non-nil Go pointer always points to a valid value of the right type.

### Value semantics vs pointer semantics

Go passes everything **by value** (see [[functions-go]]). A pointer argument is still copied, but the copy holds the same address, so the function can reach the caller's data.

| Use a value when | Use a pointer when |
| --- | --- |
| the function only reads the data | the function must modify the caller's value |
| the type is small (numbers, small structs, `time.Time`) | the struct is large (copying many fields per call) |
| you want immutability and no shared state | the type contains something that must not be copied (`sync.Mutex`) |
| you want to avoid `nil` checks | "no value" (`nil`) is a meaningful state, e.g. optional JSON fields |

Slices, maps, channels, functions and interfaces already contain internal pointers, so you rarely need a pointer *to* them. `*[]T` is needed only when a function must replace the caller's slice header (for example, append and have the caller see the new length), and returning the slice is usually cleaner.

### Nil pointers

Dereferencing a `nil` pointer causes a runtime **panic**: "invalid memory address or nil pointer dereference". Methods with pointer receivers can still be *called* on a nil pointer; the panic happens only if the method touches a field. Some types use this deliberately (a nil `*Tree` method can return 0 for `Size()`).

Guard against nil where a pointer may legitimately be absent, and prefer designs where it cannot be (constructors that always return a valid value or an error).

### Stack and heap

A running Go program stores data in two main areas:

| | **Stack** | **Heap** |
| --- | --- | --- |
| What it holds | local variables of a function call | values that must outlive the call that created them, or are too big or of unknown size |
| Allocation cost | almost free (move a pointer) | more work: find space, later scanned by the GC |
| Freed when | the function returns, automatically | the garbage collector finds it unreachable |
| Per | **goroutine** (each starts small, around 2 KB in current releases, and grows as needed) | whole program, shared |

You never choose explicitly. In Go it is perfectly safe to return a pointer to a local variable, which would be a dangling-pointer bug in C:

```go
func newCounter() *int {
	n := 0
	return &n // fine: n "escapes" to the heap
}
```

### Escape analysis

**Escape analysis** is a compile-time pass that asks, for each value: "can anything refer to this after the function returns?" If not, it stays on the stack. If yes, it **escapes** to the heap. Common reasons a value escapes:

- its address is returned or stored in a global, a heap object or a long-lived struct
- it is captured by a closure that outlives the function
- it is stored in an interface value and the compiler cannot prove it stays local (for example, passed to `fmt.Println`)
- its size is unknown at compile time or too large (big `make([]T, n)` with variable `n`)
- it is sent on a channel or used by a goroutine

You can see the compiler's decisions with `go build -gcflags=-m`:

```mermaid
flowchart TD
  V["value created in function"] --> Q1{"address outlives the call?"}
  Q1 -->|no| Q2{"size known and small?"}
  Q2 -->|yes| ST["stack: freed on return"]
  Q2 -->|no| HP["heap: managed by GC"]
  Q1 -->|yes| HP
```

Escape decisions are implementation details that change between compiler versions, so treat `-m` output as a profiling aid, not a guarantee.

### The garbage collector

The **garbage collector (GC)** automatically frees heap memory that the program can no longer reach. Go's collector is a **concurrent, tri-color mark-and-sweep** collector:

1. **Mark**: starting from **roots** (global variables, goroutine stacks, registers), it follows every pointer and marks reachable objects. "Tri-color" refers to how it tracks progress: white (not yet seen), grey (seen, children not yet scanned), black (fully scanned).
2. **Sweep**: memory of objects still white is reclaimed for reuse.

It runs **concurrently** with your goroutines, using a small slice of CPU and brief **stop-the-world** pauses that are typically well under a millisecond. Go's GC is **non-moving** and **non-generational**: objects are not relocated, and there is no separate "young generation".

```mermaid
stateDiagram-v2
  [*] --> Running: program allocates
  Running --> Marking: heap reaches GOGC target
  Marking --> Sweeping: reachable objects marked
  Sweeping --> Running: unreachable memory reused
```

**Green Tea GC.** Go 1.25 introduced an experimental new marking algorithm called **Green Tea**, which scans small objects page by page for better memory locality. In **Go 1.26 it became the default**, cutting GC overhead by roughly 10 to 40% in GC-heavy programs (more on recent CPUs with vector instructions). It can be disabled with `GOEXPERIMENT=nogreenteagc` at build time, an opt-out the Go team plans to remove. The programming model is unchanged; your code does not need to change.

Two knobs control **when** the GC runs:

| Setting | Default | Meaning |
| --- | --- | --- |
| `GOGC` | `100` | start a cycle when the heap has grown 100% since the last cycle's live heap. Higher = less GC CPU, more memory. `off` disables it. |
| `GOMEMLIMIT` (Go 1.19) | no limit | a soft total memory limit; the GC works harder as you approach it. Useful in containers. |

### Reducing allocations

You usually do not need to think about memory. When profiling (see [[profiling-go]]) shows the GC is a bottleneck, the effective techniques are:

- **Preallocate** slices and maps when you know the size: `make([]T, 0, n)`, `make(map[K]V, n)`.
- **Reuse buffers**, for example with `sync.Pool` for short-lived objects in hot paths, or `bytes.Buffer.Reset()`.
- **Avoid needless pointers** in large slices: `[]Point` is one allocation; `[]*Point` is one per element and gives the GC more pointers to chase.
- **Use `strings.Builder`** instead of `+=` in loops.
- **Avoid converting to interfaces** in hot loops when the value would otherwise stay on the stack.
- Measure with `go test -bench . -benchmem` (shows `allocs/op`) before and after.

## Example

### 1. Pointer basics

```go
package main

import "fmt"

func doubleValue(n int)    { n *= 2 }  // gets a copy
func doublePointer(n *int) { *n *= 2 } // writes through the address

type Config struct {
	Port    int
	Verbose *bool // pointer: distinguishes "not set" (nil) from false
}

func main() {
	x := 21
	p := &x // p holds x's address
	fmt.Println(*p, p != nil)

	doubleValue(x)
	fmt.Println("after doubleValue:", x)
	doublePointer(&x)
	fmt.Println("after doublePointer:", x)

	q := new(int) // pointer to a zeroed int
	*q = 5
	fmt.Println(*q)

	var cfg Config
	if cfg.Verbose == nil {
		fmt.Println("verbose not set, using default")
	}
	on := true
	cfg.Verbose = &on
	fmt.Println("verbose:", *cfg.Verbose)
	// Go 1.26+: cfg.Verbose = new(true) does the same in one step.

	var missing *Config
	fmt.Println(missing == nil)
	// fmt.Println(missing.Port) would panic: nil pointer dereference
}
```

Expected output:

```text
21 true
after doubleValue: 21
after doublePointer: 42
5
verbose not set, using default
verbose: true
true
```

### 2. Seeing escape analysis

Save as `main.go` inside a module and build with `-gcflags=-m` to print the compiler's decisions.

```go
package main

import "fmt"

type point struct{ X, Y int }

func sumLocal() int {
	p := point{1, 2} // never leaves the function: stack
	return p.X + p.Y
}

func newPoint() *point {
	p := point{3, 4}
	return &p // address outlives the call: heap
}

func makeAdder() func(int) int {
	total := 0 // captured by a returned closure: heap
	return func(n int) int { total += n; return total }
}

func main() {
	fmt.Println(sumLocal(), newPoint().X)
	add := makeAdder()
	add(10)
	fmt.Println(add(5))
}
```

```bash
go build -gcflags=-m . 2>&1 | grep -E "moved to heap|escapes|does not escape"
go run .
```

Expected output (compiler messages vary slightly between Go versions; file positions omitted here):

```text
./main.go: moved to heap: p
./main.go: moved to heap: total
./main.go: func literal escapes to heap
./main.go: ... argument does not escape
...
3 3
15
```

The key lines are `moved to heap: p` (from `newPoint`) and `moved to heap: total` (captured by the closure). Nothing is reported for `sumLocal`'s `p`, so it stays on the stack.

### 3. Real-world: measuring allocations and the GC

A program that builds a large slice two ways and reports allocation counts and GC cycles using `runtime.MemStats`. In a real project you would use benchmarks with `-benchmem`; this shows the same idea in a single runnable file.

```go
package main

import (
	"fmt"
	"runtime"
)

type Item struct {
	ID    int
	Score float64
}

// pointers allocates one heap object per item.
func pointers(n int) []*Item {
	var out []*Item // no preallocation: grows repeatedly
	for i := range n {
		out = append(out, &Item{ID: i, Score: float64(i) / 2})
	}
	return out
}

// values allocates one backing array, sized up front.
func values(n int) []Item {
	out := make([]Item, 0, n) // preallocate capacity
	for i := range n {
		out = append(out, Item{ID: i, Score: float64(i) / 2})
	}
	return out
}

func measure(name string, f func()) {
	var before, after runtime.MemStats
	runtime.GC() // start from a clean state
	runtime.ReadMemStats(&before)
	f()
	runtime.ReadMemStats(&after)
	fmt.Printf("%-8s mallocs=%-7d gc_cycles=%d\n",
		name, after.Mallocs-before.Mallocs, after.NumGC-before.NumGC)
}

var sink any // keeps results alive so the compiler cannot skip the work

func main() {
	const n = 200_000
	measure("pointers", func() { sink = pointers(n) })
	measure("values", func() { sink = values(n) })
}
```

Expected output (exact numbers vary by Go version, platform and `GOGC`; the shape is what matters):

```text
pointers mallocs=200032  gc_cycles=3
values   mallocs=2       gc_cycles=0
```

`pointers` performs roughly one allocation per item plus the slice regrowths, and triggers several GC cycles; `values` makes one allocation for the backing array (plus one tiny one for storing the slice in the `any` variable). Fewer, larger allocations mean less GC work.

## Pitfalls

- **Nil pointer dereference.** Accessing a field through a nil pointer panics. Check for nil where a pointer may be absent, and return errors instead of nil pointers from constructors.
- **Pointer to a loop variable in old code.** Before Go 1.22, `for _, v := range xs { ptrs = append(ptrs, &v) }` stored the same address every time. Since 1.22 each iteration has a new `v`, but taking `&xs[i]` is clearer about intent.
- **Pointers to slices and maps "for performance".** They already contain pointers internally; `*map[K]V` just adds indirection. Pass them directly.
- **Assuming pointers are always faster.** Pointers can force heap allocation and GC work, while copying a small struct on the stack is very cheap. Measure.
- **Keeping large data alive by accident.** A small sub-slice, a pointer into a big struct, or a forgotten entry in a global map keeps the whole thing reachable, so the GC cannot free it. Copy what you need and delete map entries.
- **Calling `runtime.GC()` to "fix" memory.** It rarely helps in production code and costs CPU. Tune `GOGC`/`GOMEMLIMIT` or reduce allocations instead.
- **Sharing pointers between goroutines without synchronisation.** Two goroutines writing through the same pointer is a **data race**. Use a mutex or channels, and test with `go test -race` (see [[sync-package]]).

> **Note:** In Go you decide *what* to share (value or pointer); the compiler decides *where* it lives (stack or heap) and the GC decides *when* it is freed. Pick pointers for mutation, size or optional values, not out of habit.

## Revision questions

<details>
<summary>What do & and * mean in Go?</summary>

`&x` produces the address of `x` (a pointer). `*p` dereferences pointer `p` to read or write the value it points to; in a type, `*T` means "pointer to T".

</details>

<details>
<summary>Is it safe to return a pointer to a local variable in Go? Why?</summary>

Yes. Escape analysis sees that the address outlives the call and allocates the variable on the heap, where it stays alive while anything references it.

</details>

<details>
<summary>What is escape analysis and how can you see its decisions?</summary>

A compile-time analysis that decides whether each value can stay on the function's stack or must be allocated on the heap because something may refer to it after the function returns. `go build -gcflags=-m` prints its decisions.

</details>

<details>
<summary>What would happen if you call a pointer-receiver method on a nil pointer?</summary>

The call itself succeeds; it panics only if the method dereferences the receiver (reads or writes a field). Methods can check `if r == nil` to handle that case deliberately.

</details>

<details>
<summary>How does Go's garbage collector decide what to free, and what changed in Go 1.26?</summary>

It marks everything reachable from roots (globals, stacks, registers) and sweeps the rest, concurrently with the program. In Go 1.26 the Green Tea marking algorithm became the default, scanning small objects more efficiently and reducing GC overhead in GC-heavy programs.

</details>

<details>
<summary>What do GOGC and GOMEMLIMIT control?</summary>

`GOGC` sets how much the heap may grow (as a percentage of the live heap) before the next collection; default 100. `GOMEMLIMIT` sets a soft overall memory limit that makes the GC run more often as the program approaches it.

</details>

<details>
<summary>Practical: write a function Swap(a, b *int) that swaps two integers in place.</summary>

```go
func Swap(a, b *int) {
	*a, *b = *b, *a
}

x, y := 1, 2
Swap(&x, &y)
fmt.Println(x, y) // 2 1
```

</details>

## Related

- [[structs-methods]]
- [[functions-go]]
- [[slices-maps]]
- [[profiling-go]]
- [[sync-package]]
