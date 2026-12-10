---
title: "Functions and closures"
summary: "Declaring functions, pass-by-value, multiple and named return values, variadic parameters, functions as values, anonymous functions and closures that capture variables, plus common patterns like middleware and functional options."
parent: go-basics
order: 40
level: beginner
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Function_declarations
  - https://go.dev/tour/moretypes/24
  - https://go.dev/doc/effective_go#functions
  - https://go.dev/doc/codewalk/functions/
  - https://go.dev/blog/loopvar-preview
---

## TL;DR

Go functions take typed parameters, can return **several values** (the usual pattern is `result, err`), and always receive **copies** of their arguments. Functions are ordinary values: you can store them in variables, pass them to other functions and return them. An **anonymous function** that uses variables from the surrounding scope is a **closure**, and it keeps those variables alive and shared for as long as the closure exists.

## Explained simply

### The problem, before any jargon

As soon as a program does the same job in two places, you want to write that job once, give it a name, and reuse it. That named, reusable piece of code is a **function**. Every language has them, but each language has its own rules about three things that trip up beginners: what happens to the values you hand in (can the function change your variables?), how a function reports both a result and a failure, and what happens when a function remembers something between calls.

Go's answers are simple once you see them, but they differ from Python, Java or JavaScript in small ways that cause real bugs. This section walks through them with one picture and one traced program.

### The picture to keep in your head

Think of a function as a vending machine.

- The coin slots are the **parameters**: named inputs, each with a fixed type. The actual coins you drop in on a particular call are the **arguments**. In `add(2, 3)`, the parameters might be `a` and `b`, and the arguments are 2 and 3.
- The tray where items come out holds the **results** (return values). A Go machine can drop out several items at once. The usual pair is "the thing you asked for" plus an **error** value that is `nil` (meaning "nothing went wrong") when all is well.
- The machine never works on your original coin. It works on a **photocopy**. This is called **pass by value**: the function receives a copy of every argument, so changing a plain number or string inside the function does not change yours.
- But some things you hand over are keys rather than objects. A **pointer** (the address of a variable), a **slice** (a view onto a shared list), or a **map** are small handles to shared data. The machine gets a photocopy of the key, but a copied key still opens the same locker, so the function *can* change the data behind it.
- Machines themselves can be carried around. In Go a function is a **value**: you can store it in a variable, pass it to another function, or return it from one.
- A machine built on the spot, without a name, is an **anonymous function** (a **function literal**). If it uses a variable from the place where it was built, it becomes a **closure**: a machine with a sealed-in counter. It does not copy that variable; it holds on to the variable itself, keeps it alive, and sees every change to it.

### Step by step: copies, keys and a remembering machine

```go
package main

import "fmt"

func double(n int) { n = n * 2 }

func addOne(nums []int) { nums[0]++ }

func makeCounter() func() int {
	count := 0
	return func() int {
		count++
		return count
	}
}

func main() {
	x := 5
	double(x)
	fmt.Println("x:", x)

	s := []int{10, 20}
	addOne(s)
	fmt.Println("s:", s)

	next := makeCounter()
	other := makeCounter()
	fmt.Println(next(), next(), other(), next())
}
```

Trace it line by line.

1. `x := 5`. `double(x)` gets its own copy, `n = 5`. It sets `n` to 10, then returns. The copy disappears; `x` was never touched. Prints `x: 5`.
2. `s := []int{10, 20}`. `addOne(s)` gets a copy of the slice, but a slice is a key: both copies point at the same two numbers. `nums[0]++` changes the shared first element from 10 to 11. Prints `s: [11 20]`.
3. `next := makeCounter()`. Inside, `count := 0` is created, then the anonymous function that uses `count` is returned. `makeCounter` has finished, but `count` survives because the closure still holds it.
4. `other := makeCounter()`. A *second* call creates a *second*, separate `count`, also 0, sealed inside `other`.
5. The `Println` arguments are evaluated left to right:

| Call | Which `count` | Value after the call | Returned |
| --- | --- | --- | --- |
| `next()` | next's | 1 | 1 |
| `next()` | next's | 2 | 2 |
| `other()` | other's | 1 | 1 |
| `next()` | next's | 3 | 3 |

Output:

```text
x: 5
s: [11 20]
1 2 1 3
```

The key lesson of step 5: each call to the outer function builds a new machine with its own sealed counter, and each machine keeps its state between calls without any global variable.

### Several results, and why `err` is everywhere

A Go function can return more than one value, and the caller must take all of them, using `_` (the blank identifier) for any it wants to ignore. The standard shape for anything that can fail is `func parse(s string) (int, error)`: the caller writes `n, err := parse(s)` and immediately checks `if err != nil`. Go has no exceptions for ordinary failures, so this pattern replaces try/catch. Results can also be given names, such as `(n int, err error)`; named results start at their zero value and allow a bare `return`, which is handy only in very short functions.

### A few rules that surprise newcomers

- There are no default parameter values, no named arguments and no **overloading** (two functions with the same name but different parameters). Use different names, or pass a struct of options.
- A **variadic** parameter, written `nums ...int`, accepts any number of arguments and arrives inside the function as a slice. To pass an existing slice into it, spread it: `sum(scores...)`.
- A function variable that was never assigned is `nil`, and calling it crashes the program (a **panic**).
- Since Go 1.22, each loop iteration gets its own loop variable, so closures created inside a loop capture the value you expect. Older code contains `v := v` lines as a workaround; they are no longer needed when `go.mod` says `go 1.22` or later.

### Where closures earn their keep

Because functions are values, you can write a function that takes a function and returns a new, wrapped one. That is **middleware**: a wrapper that logs, times or retries a call before passing it on, exactly how Go web servers add logging to every handler. Another pattern is **functional options**: a constructor such as `NewServer(":8080", WithTimeout(5*time.Second))`, where each option is a small closure that sets one field.

### How you will use this

- Every call that can fail: `value, err := f()` followed by `if err != nil { ... }`.
- Deciding whether to pass a pointer: if the function must change the caller's struct, pass `*T`; otherwise a copy is fine.
- Sorting and searching with a callback, for example `slices.SortFunc(items, func(a, b Item) int { ... })`.
- Wrapping HTTP handlers with logging, authentication or timing middleware.
- Generators and counters that keep private state, such as an ID maker built from a closure.

## Core idea

### Declaring and calling

A **function declaration** names the function, lists **parameters** (inputs, each with a type) and **results** (outputs):

```go
func add(a int, b int) int { return a + b }
func add2(a, b int) int    { return a + b } // same type: list names, one type
```

**Arguments** are the actual values you pass when calling: in `add(2, 3)`, 2 and 3 are arguments. A function's **signature** is its parameter and result types; `func(int, int) int` is the signature of `add`.

Go has no default parameter values, no named arguments, and no **overloading** (two functions with the same name but different parameters). If you need variations, give them different names (`strings.Split`, `strings.SplitN`) or pass an options struct.

### Pass by value

Go passes **every argument by value**: the function receives a **copy**. What that copy contains depends on the type:

| Argument type | What is copied | Can the callee change the caller's data? |
| --- | --- | --- |
| `int`, `string`, `bool`, struct, array | the whole value | no |
| pointer `*T` | the address | yes, through the pointer |
| slice | the header (ptr, len, cap) | elements yes; length/append no |
| map, channel | a reference to the runtime structure | yes |
| function | a reference to the function | (functions are immutable) |

So "Go is pass-by-value" is always true, but some values are themselves small handles to shared data. See [[pointers-memory]] for when to pass pointers.

### Multiple results and named results

A function can return several values; the caller receives them all and must accept or explicitly ignore each one (with `_`):

```go
func divmod(a, b int) (int, int) { return a / b, a % b }
q, r := divmod(17, 5)
q2, _ := divmod(9, 2) // ignore the remainder
```

The most important use is the **error return**: functions that can fail return `(value, error)` and the caller checks `err != nil` (see [[error-handling-go]]).

**Named results** give names to result values: `func parse(s string) (n int, err error)`. Named results start at their zero values, document what is returned, and allow a **naked return** (`return` with no values) that returns their current values. Naked returns hurt readability in long functions; use them only in short ones. Named results are also what lets a deferred closure modify the return value.

### Variadic functions

A **variadic** function accepts zero or more arguments of the last parameter's type, written `...T`. Inside the function the parameter is a `[]T`. `fmt.Println(a ...any)` is variadic.

To pass an existing slice to a variadic parameter, **spread** it with `s...`. Spreading passes the slice itself (no copy), so the function could modify your elements.

### Functions as values

Functions are **first-class values**: they have types, can be assigned to variables, stored in maps and slices, passed as arguments and returned from functions. A function that takes or returns functions is called a **higher-order function**.

```go
type Op func(a, b int) int  // a named function type
ops := map[string]Op{"+": add, "-": func(a, b int) int { return a - b }}
```

The zero value of a function type is `nil`; calling a nil function panics. Functions can only be compared to `nil`, not to each other.

**Methods** can also be used as values. A **method value** like `counter.Inc` binds the receiver, giving a plain `func()`. Methods are covered in [[structs-methods]].

### Anonymous functions and closures

An **anonymous function** (also called a **function literal**) is a function without a name, written inline: `func(x int) int { return x * 2 }`. You can call it immediately, `func() { ... }()`, which is common with `defer` and `go`.

A **closure** is a function literal that refers to variables declared outside its body. It does not copy those variables: it **captures** them by reference, so it sees later changes and can modify them. The compiler moves captured variables to the heap when needed so they outlive the function that declared them (see [[pointers-memory]] on escape analysis).

```mermaid
flowchart LR
  MK["makeCounter()"] -->|declares| C["count := 0"]
  MK -->|returns| F["closure func() int"]
  F -->|reads and writes| C
  CALL1["next()"] --> F
  CALL2["next()"] --> F
```

Each call to the outer function creates a **new** set of captured variables, so two counters made by two calls are independent.

### Closure capture in loops (version note)

Before Go 1.22, a `for` loop variable was a single variable shared across iterations; closures created in the loop all saw the final value. Since Go 1.22 (when `go.mod` declares `go 1.22` or later), each iteration has its own variable, so capturing `i` or `v` in a loop does what beginners expect. You will still see `v := v` in older code; it was the workaround and is no longer needed.

### Common closure patterns

| Pattern | Idea | Where you see it |
| --- | --- | --- |
| Generator / counter | closure keeps private state between calls | ID generators, iterators |
| Callback | pass behaviour into a function | `slices.SortFunc`, `strings.Map` |
| Middleware / decorator | wrap a function with extra behaviour and return a new one | `net/http` handlers, logging, retries |
| **Functional options** | variadic `...Option` where each option is a closure that configures a struct | `grpc.Dial`, many client libraries |
| Deferred cleanup | `defer func() { ... }()` reads final state | timing, recovering panics |

```mermaid
sequenceDiagram
  participant C as Caller
  participant L as withLogging wrapper
  participant H as original handler
  C->>L: call(req)
  L->>L: log start, start timer
  L->>H: call(req)
  H-->>L: result
  L->>L: log duration
  L-->>C: result
```

### Recursion

A function can call itself; this is **recursion**. Go has no tail-call optimisation, but goroutine stacks grow dynamically (up to 1 GB by default on 64-bit), so ordinary recursion depth is fine. Very deep recursion still ends in a fatal "stack overflow".

## Example

### 1. Multiple returns, named results and variadics

```go
package main

import (
	"errors"
	"fmt"
)

// divide returns two values: the result and an error.
func divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, errors.New("division by zero")
	}
	return a / b, nil
}

// stats uses named results and a naked return (fine in a short function).
func stats(nums ...int) (count, total int, avg float64) {
	count = len(nums) // nums is a []int inside the function
	for _, n := range nums {
		total += n
	}
	if count > 0 {
		avg = float64(total) / float64(count)
	}
	return // returns count, total, avg
}

func main() {
	if q, err := divide(10, 4); err == nil {
		fmt.Println("10/4 =", q)
	}
	_, err := divide(1, 0) // ignore the value with _
	fmt.Println("error:", err)

	fmt.Println(stats())          // zero arguments is allowed
	fmt.Println(stats(3, 4, 5))
	scores := []int{90, 70, 80, 100}
	fmt.Println(stats(scores...)) // spread a slice into a variadic call
}
```

Expected output:

```text
10/4 = 2.5
error: division by zero
0 0 0
3 12 4
4 340 85
```

### 2. Closures that keep state

```go
package main

import "fmt"

// makeCounter returns a closure; each closure owns its own count.
func makeCounter(start int) func() int {
	count := start
	return func() int {
		count++ // modifies the captured variable
		return count
	}
}

func main() {
	a := makeCounter(0)
	b := makeCounter(100)
	fmt.Println(a(), a(), a()) // state persists between calls
	fmt.Println(b(), a())      // b is independent of a

	// Closures capture variables, not values.
	x := 1
	show := func() { fmt.Println("x is", x) }
	x = 42
	show() // sees the updated x

	// Each loop iteration has its own i (Go 1.22+).
	var funcs []func()
	for i := range 3 {
		funcs = append(funcs, func() { fmt.Print(i, " ") })
	}
	for _, f := range funcs {
		f()
	}
	fmt.Println()
}
```

Expected output:

```text
1 2 3
101 4
x is 42
0 1 2 
```

### 3. Real-world: middleware and functional options

This mirrors how HTTP servers and client libraries are built: a `Handler` function type, a decorator that adds logging and timing, a retry wrapper, and a constructor configured with functional options.

```go
package main

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

type Handler func(req string) (string, error)

// withLogging wraps any Handler and returns a new Handler.
func withLogging(name string, next Handler) Handler {
	return func(req string) (string, error) {
		start := time.Now()
		resp, err := next(req) // call the wrapped handler
		fmt.Printf("[%s] req=%q err=%v took<1s=%t\n", name, req, err, time.Since(start) < time.Second)
		return resp, err
	}
}

// withRetry retries a failing handler up to n times.
func withRetry(n int, next Handler) Handler {
	return func(req string) (string, error) {
		var err error
		for attempt := 1; attempt <= n; attempt++ {
			var resp string
			if resp, err = next(req); err == nil {
				return resp, nil
			}
		}
		return "", fmt.Errorf("after %d attempts: %w", n, err)
	}
}

// Server is configured with functional options.
type Server struct {
	addr    string
	timeout time.Duration
}

type Option func(*Server) // each option modifies the Server

func WithTimeout(d time.Duration) Option {
	return func(s *Server) { s.timeout = d }
}

func NewServer(addr string, opts ...Option) *Server {
	s := &Server{addr: addr, timeout: 30 * time.Second} // defaults
	for _, opt := range opts {
		opt(s) // apply each option in order
	}
	return s
}

func main() {
	calls := 0
	flaky := func(req string) (string, error) {
		calls++ // closure counts calls across retries
		if calls < 3 {
			return "", errors.New("temporary failure")
		}
		return strings.ToUpper(req), nil
	}

	h := withLogging("api", withRetry(5, flaky))
	resp, err := h("hello")
	fmt.Println(resp, err, "calls:", calls)

	s1 := NewServer(":8080")
	s2 := NewServer(":9090", WithTimeout(5*time.Second))
	fmt.Println(s1.addr, s1.timeout, "|", s2.addr, s2.timeout)
}
```

Expected output:

```text
[api] req="hello" err=<nil> took<1s=true
HELLO <nil> calls: 3
:8080 30s | :9090 5s
```

## Pitfalls

- **Ignoring a returned error with `_`.** It compiles, but silently loses failures. Only discard errors you have consciously decided do not matter.
- **Assuming a function can grow the caller's slice.** Appending inside a function may allocate a new array the caller never sees. Return the new slice (`s = addItem(s, x)`) or pass a pointer.
- **Calling a nil function variable.** A `var f func()` that was never assigned panics when called. Check `if f != nil` for optional callbacks.
- **Overusing naked returns.** In long functions, `return` with named results hides what is returned. Write the values explicitly.
- **Unintended sharing in closures.** A closure captures the variable itself; if code changes it later (or another goroutine does), the closure sees the change. Pass the value as a parameter if you want a snapshot.
- **Capturing loop variables in old modules.** With a `go` directive before 1.22, closures in loops share one variable. Update `go.mod` or copy the variable.
- **Spreading a slice and being surprised by mutation.** `f(s...)` passes your slice directly; if `f` modifies its variadic parameter, your slice changes.

> **Note:** Everything in Go is passed by value. A closure is the one place where a function keeps a live reference to variables: it captures the variables themselves, not their values at creation time.

## Revision questions

<details>
<summary>What is a closure, and what exactly does it capture?</summary>

A function literal that refers to variables from its enclosing scope. It captures the variables themselves (by reference), so it sees and can make later changes, and those variables live as long as the closure does.

</details>

<details>
<summary>How do you pass a []int to a function declared as func sum(nums ...int)?</summary>

Spread it with `sum(xs...)`. Inside `sum`, `nums` is a `[]int` that shares the caller's backing array.

</details>

<details>
<summary>Why does Go return errors as a second result instead of throwing exceptions?</summary>

Multiple return values make failure part of the function's signature, so the caller sees it and must handle or explicitly ignore it. Control flow stays visible in the code rather than jumping to a distant handler.

</details>

<details>
<summary>What would happen if you call makeCounter() twice and use both results?</summary>

Each call creates a new `count` variable, so the two closures have independent state. Calling one does not affect the other.

</details>

<details>
<summary>What are named result parameters useful for, and when should you avoid naked returns?</summary>

They document results, start at zero values, and let a deferred closure modify the returned values. Avoid naked returns in anything longer than a few lines because readers cannot see what is returned.

</details>

<details>
<summary>What is the functional options pattern?</summary>

A constructor takes `...Option`, where `Option` is a function type like `func(*Server)`. Each option is a closure that sets one field, which gives sensible defaults, readable call sites and backward-compatible additions.

</details>

<details>
<summary>Practical: write a memoize helper that wraps func(int) int and caches results.</summary>

```go
func memoize(f func(int) int) func(int) int {
	cache := map[int]int{} // captured by the returned closure
	return func(n int) int {
		if v, ok := cache[n]; ok {
			return v
		}
		v := f(n)
		cache[n] = v
		return v
	}
}
```

The cache is not safe for concurrent use; add a mutex if goroutines share it.

</details>

## Related

- [[control-flow-go]]
- [[structs-methods]]
- [[error-handling-go]]
- [[generics-go]]
- [[http-servers-go]]
