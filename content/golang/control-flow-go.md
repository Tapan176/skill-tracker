---
title: "Control flow"
summary: "if with an init statement, for as Go's only loop (counted, while-style, infinite, range over slices, maps, strings, integers and functions), switch without fallthrough, labelled break/continue, and defer."
parent: go-basics
order: 20
level: beginner
tags: [golang]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

A program normally runs one line after another, top to bottom. Real programs need more than that: do this only if a condition holds, repeat this for every item, pick one of several actions, and always tidy up before leaving. The statements that change the order in which lines run are called **control flow**.

Most languages give you many tools for this (`while`, `do-while`, `for`, `foreach`, `switch` with `break`, `try/finally`), each with its own quirks. Go deliberately gives you very few, and each has exactly one shape. That makes Go code easy to read once you know the handful of forms, but it also means some habits from other languages (writing `while`, expecting a `switch` case to fall into the next one) simply do not apply.

### The picture to keep in your head

Imagine giving directions to someone walking through a building.

- **`if`** is a door with a sign: "enter only if you have a badge". The thing being checked is the **condition**, and in Go it must be a real `bool` (true or false). Go has no "truthy" values, so `if count {` with an integer does not compile. An `if` can also start with an **init statement**: a short line that runs right at the door, such as checking the badge. Anything created there exists only inside that `if` and its `else` branches.
- **`for`** is a corridor you walk along. Go uses this one keyword for every kind of loop: counting steps, walking until you reach a wall (a "while" loop), walking forever until told to stop, or visiting every room on a list. That last form uses **`range`**, which hands you each item of a collection in turn. One pass through the loop body is an **iteration**.
- **`switch`** is a receptionist who reads your ticket, sends you to exactly one room, and then you leave the area. You never wander into the next room by accident. Each room is a **case**; **`default`** is the room for tickets nobody else takes.
- **`defer`** is a sticky note on the exit door: "turn off the lights". However you leave the building (normally, early, or because something went badly wrong), you read the note on the way out. If you stuck up several notes, you read the most recent one first.

Two more words you will need: **`break`** leaves the loop you are in, and **`continue`** skips the rest of this iteration and moves on to the next one.

### Step by step: tracing a short program

```go
func main() {
	defer fmt.Println("bye")
	scores := []int{55, 82, 97}
	for i, s := range scores {
		if s < 60 {
			fmt.Println(i, "skip")
			continue
		}
		switch {
		case s >= 90:
			fmt.Println(i, "A")
		case s >= 75:
			fmt.Println(i, "B")
		}
	}
	fmt.Println("end of main")
}
```

Walk through it line by line:

1. `defer fmt.Println("bye")` does not print anything yet. It sticks a note on the exit door of `main`.
2. `scores` is a slice (a list) of three numbers.
3. The `for ... range` loop starts. `range` gives two values per iteration: the **index** `i` (position, starting at 0) and the **value** `s`.

| Iteration | i | s | `s < 60`? | switch result | Prints |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 55 | yes | not reached | `0 skip` |
| 2 | 1 | 82 | no | `s >= 75` matches | `1 B` |
| 3 | 2 | 97 | no | `s >= 90` matches | `2 A` |

4. In iteration 1, `continue` jumps straight to the next iteration, so the `switch` is never reached.
5. This `switch` has no value after the keyword, so each case is just a condition. Go checks cases from top to bottom and runs the **first** one that is true. For 97, `s >= 90` is true, so it prints `A` and stops. It does not go on to also print `B`, even though 97 is also at least 75.
6. The loop ends and `end of main` prints.
7. `main` returns, and only now does the deferred note run: `bye`.

Output:

```text
0 skip
1 B
2 A
end of main
bye
```

If you can predict that last line, you understand the key fact about `defer`: it runs when the function ends, not where it is written.

### The four shapes of `for`

- `for i := 0; i < 3; i++ { }`: count with a start, a condition and a step.
- `for n < 50 { }`: keep going while the condition is true (this is Go's "while").
- `for { }`: loop forever; leave with `break` or `return`.
- `for i, v := range xs { }`: visit every item. Use `_` (the **blank identifier**) to ignore one of the two values, as in `for _, v := range xs`. Since Go 1.22 you can also write `for i := range 3` to get 0, 1, 2.

The value `v` from `range` is a **copy** of the item. Changing `v` does not change the list; write `xs[i] = ...` to do that.

### Three rules that explain every `defer`

1. The arguments are worked out immediately, at the `defer` line. If you write `defer fmt.Println(x)` when `x` is 1 and later set `x` to 5, it still prints 1.
2. Several deferred calls run in reverse order (last in, first out), like taking plates off a stack.
3. They run at function exit, not at the end of a loop iteration. Deferring a file close inside a long loop keeps every file open until the whole function finishes.

This is why `defer f.Close()` right after successfully opening a file is the standard Go pattern: whichever `return` the function later takes, the file is closed.

### When the shapes nest

A plain `break` exits only the innermost loop or `switch`. When you are two loops deep and want to leave both, put a **label** (a name followed by a colon, like `outer:`) before the outer loop and write `break outer`. The same works with `continue outer`.

### How you will use this

- `if err != nil { return err }` right after a call that can fail. Handling the problem first and returning early (a **guard clause**) keeps the main logic unindented.
- `if v, ok := m[key]; ok { ... }` to look something up and use it in one step, with `v` and `ok` scoped to that `if`.
- A value-less `switch` instead of a long `if / else if / else if` chain.
- `case "sat", "sun":` to match several values in one case, instead of expecting one case to fall into the next.
- `defer` for every cleanup: closing files, unlocking a lock, closing database rows.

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
