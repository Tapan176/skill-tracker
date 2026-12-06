---
title: "Syntax, types and variables"
summary: "Go's basic types (bool, numbers, string, byte, rune), zero values, var vs :=, constants and iota, and explicit type conversion. The vocabulary every other Go topic builds on."
parent: go-basics
order: 10
level: beginner
tags: [golang]
updated: 2026-12-06
sources:
  - https://go.dev/ref/spec
  - https://go.dev/tour/basics/1
  - https://go.dev/doc/effective_go
  - https://go.dev/blog/strings
  - https://go.dev/blog/constants
---

## TL;DR

Every Go variable has a fixed **type** decided at compile time, and every variable starts at its type's **zero value** (`0`, `""`, `false`, `nil`) so there is no "uninitialised" state. Declare with `var x int` (anywhere) or `x := 5` (inside functions, type inferred). Constants are compile-time values, often numbered with `iota`. Go never converts types silently: you write `float64(n)` yourself.

## Core idea

### Static typing in one paragraph

A **type** says what values something can hold and what operations make sense on it. Go is **statically typed**: the compiler knows every variable's type before the program runs and refuses code that mixes types incorrectly. Go is also **strongly typed** in the sense that it never performs **implicit conversion**: you cannot add an `int` to a `float64`, or even an `int` to an `int64`, without converting one of them explicitly.

### The basic types

| Category | Types | Notes |
| --- | --- | --- |
| Boolean | `bool` | `true` or `false` only; no "truthy" numbers |
| Signed integers | `int`, `int8`, `int16`, `int32`, `int64` | `int` is 64 bits on 64-bit systems; use it by default |
| Unsigned integers | `uint`, `uint8`, `uint16`, `uint32`, `uint64`, `uintptr` | Cannot be negative; wrap around on overflow |
| Floating point | `float32`, `float64` | Use `float64` by default |
| Complex | `complex64`, `complex128` | Rare outside scientific code |
| Text | `string` | Immutable sequence of **bytes**, normally UTF-8 |
| Aliases | `byte` = `uint8`, `rune` = `int32` | A **rune** is one Unicode code point |

**Overflow** means a value grew past what its type can hold. Go integers silently **wrap around**: an `int8` holding 127 plus 1 becomes -128. Constants are checked at compile time, so `var x int8 = 200` is a compile error, but arithmetic at runtime is not checked.

### Strings, bytes and runes

A **string** in Go is a read-only slice of bytes. It is usually UTF-8 text, where English letters take 1 byte but characters like `é` take 2 and emoji take 4. This creates a classic surprise:

- `len(s)` returns the number of **bytes**, not characters.
- `s[i]` returns a **byte**.
- `for i, r := range s` walks the string by **rune** (code point), and `i` is the byte offset.
- `utf8.RuneCountInString(s)` counts characters (code points).

Strings are **immutable**: you cannot change `s[0]`. To build strings efficiently use `strings.Builder`, or convert to `[]byte`/`[]rune`, modify, and convert back.

Double quotes make an **interpreted string literal** with escapes like `\n`. Backticks make a **raw string literal** where backslashes are literal and newlines are allowed, ideal for regexes, JSON and SQL.

### Zero values

Every declared variable gets a **zero value** automatically:

| Type | Zero value |
| --- | --- |
| numbers | `0` |
| `bool` | `false` |
| `string` | `""` (empty string) |
| pointers, slices, maps, channels, functions, interfaces | `nil` (means "no value") |
| arrays and structs | each element or field set to its own zero value |

This is a design principle: types should be useful at their zero value. A `sync.Mutex` or `bytes.Buffer` declared with `var` is ready to use.

### Declaring variables: `var` vs `:=`

| Form | Where allowed | Example | Use it when |
| --- | --- | --- | --- |
| `var name Type` | anywhere | `var count int` | you want the zero value |
| `var name = expr` | anywhere | `var debug = false` | package-level variables |
| `var name Type = expr` | anywhere | `var ratio float64 = 1` | the inferred type would be wrong |
| `name := expr` | inside functions only | `count := 10` | most local variables |

`:=` is the **short variable declaration**. It both declares and assigns, inferring the type from the right-hand side. With multiple names on the left, `:=` needs **at least one new** variable; the others are simply assigned. That rule makes the common `x, err := f()` then `y, err := g()` pattern work.

**Type inference** picks a **default type** for untyped literals: `42` becomes `int`, `4.2` becomes `float64`, `'a'` becomes `rune`, `"hi"` becomes `string`.

**Scope** is the region of code where a name is visible. Go uses **block scope**: a variable declared inside `{ }` exists only inside those braces. Redeclaring a name in an inner block with `:=` creates a new variable that **shadows** the outer one, a common source of bugs.

```mermaid
flowchart TD
  Q1{"Inside a function?"} -->|no| V1["use var"]
  Q1 -->|yes| Q2{"Need zero value only?"}
  Q2 -->|yes| V2["var x T"]
  Q2 -->|no| Q3{"Inferred type OK?"}
  Q3 -->|yes| S["x := value"]
  Q3 -->|no| V3["var x T = value"]
```

### Constants and `iota`

A **constant** (`const`) is a value fixed at compile time: numbers, strings, booleans or runes. You cannot take its address or change it.

Constants can be **untyped**, meaning they have a kind (integer, float...) but no fixed Go type until used. An untyped constant behaves like an exact mathematical number with high precision, and it adopts whatever type the context needs. That is why `const big = 1 << 100` compiles, and `const half = 0.5; var f float32 = half` works without conversion.

`iota` is a counter usable inside a `const ( ... )` block. It starts at 0 and goes up by one on each line. If a line omits its expression, it repeats the previous one with the new `iota`. This is Go's way to write **enumerations** (named sets of related constants).

### Type conversion

**Conversion** turns a value of one type into another with the syntax `T(v)`.

| Conversion | Behaviour |
| --- | --- |
| `float64(i)` | int to float, exact for reasonable sizes |
| `int(f)` | float to int, **truncates** toward zero (3.9 becomes 3) |
| `int8(x)` | narrowing integer: keeps only the low bits (wraps) |
| `string(r)` for a rune | the UTF-8 character for that code point |
| `string(i)` for an int | also a code point, **not** decimal digits; `go vet` warns |
| `strconv.Itoa(i)` / `strconv.Atoi(s)` | int to decimal text and back |
| `[]byte(s)` / `string(b)` | copy between string and byte slice |

Text-to-number conversion is not a type conversion: it can fail, so it lives in the `strconv` package and returns an error.

### Defining your own types

`type Celsius float64` creates a **defined type**: a brand new type with `float64` as its **underlying type**. You cannot mix `Celsius` and `Fahrenheit` without converting, which catches unit bugs at compile time, and you can attach methods to it (see [[structs-methods]]). In contrast, `type MyInt = int` (with `=`) is a **type alias**, just another name for the same type.

## Explained simply

Imagine a kitchen where every container is labelled before anything goes in: "flour (kg)", "milk (litres)". You can never pour milk into the flour jar without someone explicitly relabelling it. That is static typing with no implicit conversion.

Every jar also arrives pre-filled with its "nothing" amount: 0 kg of flour, an empty label for text, "no" for a yes/no switch. You never open a jar and find random garbage. That is the zero value.

`var` is filling in the label form completely. `:=` is the shortcut where the kitchen guesses the label from what you are pouring in: pour in `42`, and the jar becomes "whole number".

A constant is the recipe printed in the cookbook: it never changes while you cook.

## Example

### 1. Declarations, zero values and printing types

```go
package main

import "fmt"

var appName = "learnbook" // package-level: must use var

func main() {
	var count int     // zero value 0
	var price float64 // zero value 0
	var ok bool       // zero value false
	var name string   // zero value ""

	city := "Pune"     // inferred string
	year := 2026       // inferred int
	ratio := 0.75      // inferred float64
	initial := 'T'     // inferred rune (int32)

	fmt.Println(count, price, ok, name == "")
	fmt.Printf("%T %T %T %T\n", city, year, ratio, initial) // %T prints the type
	fmt.Println(appName, city, year)

	a, b := 1, 2
	b, c := 3, 4 // OK: c is new, b is just assigned
	fmt.Println(a, b, c)
}
```

Expected output:

```text
0 0 false true
string int float64 int32
learnbook Pune 2026
1 3 4
```

### 2. Strings, runes and conversions

```go
package main

import (
	"fmt"
	"strconv"
	"unicode/utf8"
)

func main() {
	s := "café"
	fmt.Println(len(s), utf8.RuneCountInString(s)) // bytes vs characters

	for i, r := range s { // i is a byte offset, r is a rune
		fmt.Printf("%d:%c ", i, r)
	}
	fmt.Println()

	n := 7
	avg := float64(n) / 2 // must convert before mixing with float
	f := 3.9
	fmt.Println(avg, int(f)) // int() truncates (int(3.9) on a constant would not compile)

	text := strconv.Itoa(n) + " items" // int to decimal text
	parsed, err := strconv.Atoi("42x")  // text to int can fail
	fmt.Println(text, parsed, err)

	var small int8 = 127
	small++ // overflow wraps at runtime
	fmt.Println(small)

	raw := `C:\temp\new` // raw string: backslashes kept as-is
	fmt.Println(raw)
}
```

Expected output:

```text
5 4
0:c 1:a 2:f 3:é 
3.5 3
7 items 0 strconv.Atoi: parsing "42x": invalid syntax
-128
C:\temp\new
```

Notice `é` starts at byte 3 and takes two bytes, so `len` is 5.

### 3. Real-world: typed constants with iota and a defined type

A log level type like the ones in many logging libraries. The defined type prevents passing a random `int` where a level is expected by accident, and `iota` numbers the levels.

```go
package main

import "fmt"

type Level int // defined type with underlying type int

const (
	Debug Level = iota // 0
	Info               // 1 (repeats "Level = iota")
	Warn               // 2
	Error              // 3
)

// String makes Level print nicely with fmt (see the interfaces topic).
func (l Level) String() string {
	switch l {
	case Debug:
		return "DEBUG"
	case Info:
		return "INFO"
	case Warn:
		return "WARN"
	case Error:
		return "ERROR"
	}
	return fmt.Sprintf("Level(%d)", int(l))
}

const (
	_  = iota             // skip 0 with the blank identifier
	KB = 1 << (10 * iota) // 1 << 10
	MB                    // 1 << 20
	GB                    // 1 << 30
)

func logAt(min, lvl Level, msg string) {
	if lvl >= min { // Levels compare like ints
		fmt.Printf("[%v] %s\n", lvl, msg)
	}
}

func main() {
	logAt(Info, Debug, "cache warmed") // filtered out
	logAt(Info, Warn, "disk 91% full")
	logAt(Info, Level(7), "unknown level")
	fmt.Println(KB, MB, GB)
	fmt.Printf("upload limit: %.1f MB\n", float64(5_500_000)/MB) // _ is a digit separator
}
```

Expected output:

```text
[WARN] disk 91% full
[Level(7)] unknown level
1024 1048576 1073741824
upload limit: 5.2 MB
```

## Pitfalls

- **Using `:=` and accidentally shadowing.** Inside an `if` or `for` block, `err := ...` creates a new `err`; the outer one stays unchanged. Use `=` when you mean to assign to an existing variable. Editor hints from `gopls` and the optional `shadow` analyzer from `golang.org/x/tools` help catch it.
- **Treating `len(s)` as a character count.** It counts bytes. Use `utf8.RuneCountInString` or range over the string for characters.
- **`string(65)` to get "65".** It produces `"A"` (code point 65). Use `strconv.Itoa` or `fmt.Sprint` for decimal text.
- **Forgetting that `int(f)` truncates.** `int(2.99)` is 2, and `int(-2.99)` is -2. Use `math.Round` first if you want rounding.
- **Silent integer overflow.** Runtime arithmetic wraps without error. Choose a type wide enough (`int64`) or check bounds before arithmetic on untrusted input.
- **Mixing `int` and `int64`.** They are different types even on 64-bit machines. Convert explicitly at the boundary rather than sprinkling conversions everywhere.
- **Comparing floats with `==`.** `0.1 + 0.2 == 0.3` is false for `float64` variables. Compare with a small tolerance, or store money as integer cents.

> **Note:** Go never converts types for you. If the compiler says "mismatched types", the fix is an explicit `T(v)` conversion or a `strconv` call, and the choice of which side to convert is a decision about precision you should make deliberately.

## Revision questions

<details>
<summary>What is a zero value, and what is the zero value of a string, a bool, a pointer and a struct?</summary>

The value a variable holds when declared without an initial value. A string is `""`, a bool is `false`, a pointer is `nil`, and a struct has every field set to its own zero value.

</details>

<details>
<summary>When must you use var instead of :=?</summary>

At package level (outside functions), where `:=` is not allowed, and when you want a type different from the one inference would pick, such as `var f float64 = 1`. Also when you only want the zero value.

</details>

<details>
<summary>Why does len("héllo") return 6?</summary>

`len` counts bytes, and `é` is encoded as two bytes in UTF-8, so the five characters take six bytes.

</details>

<details>
<summary>What would happen if you wrote var total int64 = count where count is an int?</summary>

It fails to compile with a type mismatch, because `int` and `int64` are different types and Go performs no implicit conversion. Write `int64(count)`.

</details>

<details>
<summary>How does iota work in a const block, and what does a line with no expression mean?</summary>

`iota` starts at 0 on the first line of the block and increases by one per line. A line with no expression repeats the previous line's expression with the new `iota` value.

</details>

<details>
<summary>What is the difference between type Celsius float64 and type Celsius = float64?</summary>

The first is a defined type: a distinct type that needs explicit conversion to and from `float64` and can have its own methods. The second is an alias: just another name for `float64`, fully interchangeable.

</details>

<details>
<summary>Practical: declare constants Sunday through Saturday as a Weekday type numbered 0 to 6.</summary>

```go
type Weekday int

const (
	Sunday Weekday = iota
	Monday
	Tuesday
	Wednesday
	Thursday
	Friday
	Saturday
)
```

</details>

## Related

- [[go-basics]]
- [[control-flow-go]]
- [[slices-maps]]
- [[structs-methods]]
- [[pointers-memory]]
