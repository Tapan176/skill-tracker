---
title: "Control flow"
summary: "if with an init statement, for as Go's only loop (counted, while-style, infinite, range over slices, maps, strings, integers and functions), switch without fallthrough, labelled break/continue, and defer."
parent: go-basics
order: 20
level: beginner
tags: [golang]
updated: 2026-12-06
sources:
  - https://go.dev/ref/spec#Statements
  - https://go.dev/tour/flowcontrol/1
  - https://go.dev/doc/effective_go#control-structures
  - https://go.dev/blog/defer-panic-and-recover
  - https://go.dev/blog/loopvar-preview
  - https://go.dev/doc/go1.22
  - https://go.dev/doc/go1.23
---

## TL;DR

Go has very few control structures and each has one shape: `if` (optionally with a short init statement), `for` (the only loop, which covers counting, while-style, infinite and `range` loops), and `switch` (which breaks automatically after each case). `defer` schedules a call to run when the surrounding function returns, which is how Go cleans up files, locks and connections. No parentheses around conditions; braces are always required.

## Core idea

### `if`, with and without an init statement

A **condition** must be a `bool`; Go has no "truthy" values, so `if count {` does not compile. Parentheses are not used, and braces are mandatory even for one line.

`if` can start with an **init statement**, a short statement separated by a semicolon that runs before the condition. Variables declared there are **scoped** to the `if` and all its `else` branches, and disappear afterwards:

```go
if n, err := strconv.Atoi(s); err != nil {
	// handle err; n is visible here too
} else {
	// use n
}
// n and err do not exist here
```

Idiomatic Go prefers the **early return** (also called a **guard clause**): handle the error or special case first and `return`, so the main logic stays unindented. You will see `if err != nil { return err }` everywhere (see [[error-handling-go]]).

### `for`: the only loop

Go removed `while` and `do-while`. One keyword, four forms:

| Form | Syntax | Like in other languages |
| --- | --- | --- |
| Three-part | `for i := 0; i < n; i++ { }` | C-style `for` |
| Condition only | `for x < 100 { }` | `while` |
| Infinite | `for { }` | `while (true)`, exit with `break` or `return` |
| Range | `for i, v := range xs { }` | `for each` |

`break` leaves the innermost loop. `continue` skips to the next **iteration** (one pass through the loop body).

### `range` and what it yields

`range` iterates over a collection and hands you one or two values per iteration:

| Ranging over | First value | Second value | Since |
| --- | --- | --- | --- |
| array / slice | index | copy of element | 1.0 |
| string | byte offset | rune (character) | 1.0 |
| map | key | value (random order) | 1.0 |
| channel | received value | (none) | 1.0 |
| integer `n` | 0 to n-1 | (none) | Go 1.22 |
| iterator function | yielded value(s) | yielded value(s) | Go 1.23 |

Use the **blank identifier** `_` to ignore one: `for _, v := range xs`. If you want only the index, write `for i := range xs`.

Two version notes matter:

- **Go 1.22 per-iteration loop variables.** Before 1.22, a `for` loop had one variable reused on every iteration, so closures or goroutines capturing `i` all saw its final value. Since Go 1.22 (for modules whose `go.mod` says `go 1.22` or later) each iteration gets a fresh variable, which removes that classic bug.
- **Range-over-func (Go 1.23).** You can `range` over functions shaped like `func(yield func(V) bool)`, called **iterators**. Standard library helpers such as `maps.Keys`, `slices.Values` and `slices.Sorted` return or consume them (package `iter` defines the types `iter.Seq` and `iter.Seq2`).

The value `v` in `for _, v := range slice` is a **copy**. Changing `v` does not change the slice; write `slice[i] = ...` instead.

### `switch`

`switch` compares a value against cases from top to bottom and runs the **first match only**. There is **no automatic fallthrough** to the next case (unlike C or JavaScript), so no `break` is needed. Other features:

- A case can list several values: `case "sat", "sun":`.
- Cases can be any expression, not just constants.
- A **tagless switch** (`switch { case x < 0: ... }`) is a clean replacement for long `if/else if` chains.
- `switch` can have an init statement like `if`: `switch os := runtime.GOOS; os { ... }`.
- `default` runs if nothing matched; it can appear anywhere.
- `fallthrough` forces entering the next case's body without checking its condition. It is rarely used.
- A **type switch** (`switch v := x.(type)`) branches on the dynamic type of an interface value (see [[interfaces]]).

```mermaid
flowchart TD
  S["switch value"] --> C1{"case 1 matches?"}
  C1 -->|yes| B1["run case 1 body"] --> OUT["continue after switch"]
  C1 -->|no| C2{"case 2 matches?"}
  C2 -->|yes| B2["run case 2 body"] --> OUT
  C2 -->|no| D["run default (if any)"] --> OUT
```

### Labels, `break` and `continue` in nested loops

Inside nested loops, or a `switch`/`select` inside a loop, a plain `break` only exits the innermost statement. A **label** is a name followed by a colon placed before a loop; `break outer` or `continue outer` then targets that loop. `goto` also exists but is almost never used.

### `defer`

`defer f(args)` schedules `f` to be called when the **surrounding function returns**, whether it returns normally, early, or because of a panic. Typical uses: `file.Close()`, `mu.Unlock()`, `rows.Close()`, stopping a timer.

Three rules explain every `defer` behaviour:

1. **Arguments are evaluated immediately**, at the `defer` line, not when the call finally runs.
2. Deferred calls run in **LIFO** order (last in, first out), like a stack of plates.
3. Deferred functions can read and modify the function's **named result values**, which is how they can adjust what is returned.

```mermaid
sequenceDiagram
  participant F as work function
  participant D as defer stack
  F->>D: defer A
  F->>D: defer B
  F->>F: body runs, then return
  D-->>F: run B
  D-->>F: run A
  F-->>F: function actually exits
```

`defer` pairs with `panic` and `recover` for crash handling, covered in [[error-handling-go]]. Because a deferred call runs at function exit, not at the end of a loop iteration, deferring inside a long loop keeps every resource open until the function ends.

## Explained simply

Think of control flow as giving directions to someone walking through a building.

- `if` is a door with a sign: "only enter if you have a badge". The init statement is checking your badge right at the door; the badge information is only relevant inside that room.
- `for` is a corridor you walk up and down. Go uses the same word whether you count steps (three-part), walk until you hit a wall (condition), walk forever until told to stop (infinite), or visit every room in a list (range).
- `switch` is a receptionist who reads your ticket and sends you to exactly one room, then you leave. You never accidentally wander into the next room.
- `defer` is a sticky note on the exit door: "turn off the lights". No matter which way you leave the building, you see the note on the way out, and if you stuck several notes, you read the top (last) one first.

## Example

### 1. Loops and conditions

```go
package main

import "fmt"

func main() {
	// Three-part loop.
	for i := 0; i < 3; i++ {
		fmt.Print(i, " ")
	}
	fmt.Println()

	// While-style loop.
	n := 1
	for n < 50 {
		n *= 3
	}
	fmt.Println("n =", n)

	// Range over an integer (Go 1.22+).
	for i := range 3 {
		fmt.Print(i*i, " ")
	}
	fmt.Println()

	// Range over a slice with index and value; skip odd numbers.
	nums := []int{4, 7, 10, 13}
	for i, v := range nums {
		if v%2 != 0 {
			continue // jump to next iteration
		}
		fmt.Printf("nums[%d]=%d\n", i, v)
	}

	// if with an init statement.
	if total := sum(nums); total > 30 {
		fmt.Println("big total:", total)
	} else {
		fmt.Println("small total:", total)
	}
}

func sum(xs []int) int {
	t := 0
	for _, x := range xs {
		t += x
	}
	return t
}
```

Expected output:

```text
0 1 2 
n = 81
0 1 4 
nums[0]=4
nums[2]=10
big total: 34
```

### 2. switch forms and labelled break

```go
package main

import "fmt"

func classify(day string) string {
	switch day {
	case "sat", "sun": // several values in one case
		return "weekend"
	case "":
		return "unknown"
	default:
		return "weekday"
	}
}

func grade(score int) string {
	switch { // tagless switch: first true case wins
	case score >= 90:
		return "A"
	case score >= 75:
		return "B"
	default:
		return "C"
	}
}

func main() {
	fmt.Println(classify("sun"), classify("tue"), grade(92), grade(80), grade(10))

	grid := [][]int{{1, 2}, {3, -1}, {5, 6}}
outer: // label for the outer loop
	for r, row := range grid {
		for c, v := range row {
			if v < 0 {
				fmt.Printf("negative at row %d col %d\n", r, c)
				break outer // exits both loops
			}
		}
	}
	fmt.Println("done")
}
```

Expected output:

```text
weekend weekday A B C
negative at row 1 col 1
done
```

### 3. Real-world: defer for cleanup and timing

This program writes and reads a temporary file. `defer` guarantees the file is closed and removed whichever path the function takes, and shows argument evaluation time and LIFO order.

```go
package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func countLines(path string) (n int, err error) {
	f, err := os.Open(path)
	if err != nil {
		return 0, err // early return; nothing to close yet
	}
	defer f.Close() // runs on every return path below

	sc := bufio.NewScanner(f)
	for sc.Scan() {
		if strings.TrimSpace(sc.Text()) == "" {
			continue // skip blank lines
		}
		n++
	}
	return n, sc.Err()
}

func main() {
	f, err := os.CreateTemp("", "demo-*.txt")
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	defer os.Remove(f.Name()) // cleanup when main returns
	f.WriteString("alpha\n\nbeta\ngamma\n")
	f.Close()

	n, err := countLines(f.Name())
	fmt.Println("non-blank lines:", n, "err:", err)

	for i := range 3 {
		defer fmt.Println("deferred", i) // i is evaluated now; runs LIFO
	}
	fmt.Println("main body finished")
}
```

Expected output:

```text
non-blank lines: 3 err: <nil>
main body finished
deferred 2
deferred 1
deferred 0
```

## Pitfalls

- **Expecting fallthrough in `switch`.** Each case ends automatically. Put several values in one `case a, b:` instead of relying on fallthrough.
- **`break` inside `switch` or `select` inside a loop.** It only exits the `switch`, not the loop. Use a labelled `break outer` or `return`.
- **Modifying the range copy.** `for _, v := range items { v.Done = true }` changes a copy. Use `for i := range items { items[i].Done = true }`.
- **Deferring inside a loop.** `for _, p := range paths { f, _ := os.Open(p); defer f.Close() }` keeps every file open until the function ends, and can hit the OS file limit. Move the body into a helper function so each `defer` runs per iteration.
- **Forgetting that deferred arguments are evaluated immediately.** `defer fmt.Println(time.Since(start))` measures zero time. Wrap it: `defer func() { fmt.Println(time.Since(start)) }()`.
- **Relying on map iteration order.** It is deliberately randomised. Sort the keys (`slices.Sorted(maps.Keys(m))`, Go 1.23+) if order matters.
- **Old loop-variable capture behaviour.** In modules with a `go` directive below 1.22, closures in loops share one variable. Upgrade the `go` line in `go.mod` or copy the variable (`i := i`) in old code.

> **Note:** `defer` runs when the function returns, not when the block or loop iteration ends, and its arguments are captured at the `defer` line. Most `defer` surprises come from forgetting one of those two facts.

## Revision questions

<details>
<summary>How do you write a while loop and an infinite loop in Go?</summary>

`for condition { }` acts as a while loop, and `for { }` loops forever until a `break` or `return`. Go has no `while` keyword.

</details>

<details>
<summary>Why doesn't Go's switch need break statements?</summary>

Each case automatically ends the switch after its body runs; there is no implicit fallthrough. You opt in to falling through with the `fallthrough` keyword, which is rare.

</details>

<details>
<summary>In what order do deferred calls run, and when are their arguments evaluated?</summary>

They run in last-in, first-out order when the surrounding function returns. Their arguments are evaluated at the moment the `defer` statement executes.

</details>

<details>
<summary>What would happen if you call break inside a switch inside a for loop?</summary>

It only exits the switch, and the loop continues. To leave the loop, label it and use `break label`, or return.

</details>

<details>
<summary>What changed about loop variables in Go 1.22, and why did it matter?</summary>

Each iteration now has its own copy of the loop variable. Before, closures and goroutines started in a loop all captured the same variable and often saw only its final value.

</details>

<details>
<summary>Where is a variable declared in an if init statement visible?</summary>

In the condition, the `if` body and every `else if`/`else` branch of that statement, but not after the whole `if` statement ends.

</details>

<details>
<summary>Practical: print the numbers 1 to 15, but "Fizz" for multiples of 3, "Buzz" for 5 and "FizzBuzz" for both, using a tagless switch.</summary>

```go
for i := 1; i <= 15; i++ {
	switch {
	case i%15 == 0:
		fmt.Println("FizzBuzz")
	case i%3 == 0:
		fmt.Println("Fizz")
	case i%5 == 0:
		fmt.Println("Buzz")
	default:
		fmt.Println(i)
	}
}
```

The `%15` case must come first because the first matching case wins.

</details>

## Related

- [[go-syntax-and-types]]
- [[slices-maps]]
- [[functions-go]]
- [[error-handling-go]]
- [[goroutines-and-channels]]
