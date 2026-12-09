---
title: "Generics"
summary: "Type parameters for functions and types, constraints (any, comparable, cmp.Ordered, ~ and union types), type inference, generic data structures, what changed in Go 1.24 to 1.27 (including generic methods), and when generics are or are not the right tool."
parent: structs-methods
order: 20
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/doc/tutorial/generics
  - https://go.dev/ref/spec#Type_parameter_declarations
  - https://go.dev/blog/intro-generics
  - https://go.dev/blog/when-generics
  - https://pkg.go.dev/cmp
  - https://go.dev/doc/go1.24
  - https://go.dev/doc/go1.26
  - https://go.dev/doc/go1.27
---

## TL;DR

**Generics** (added in Go 1.18) let you write one function or type that works for many types while keeping full compile-time type checking. You declare **type parameters** in square brackets, `func Max[T cmp.Ordered](a, b T) T`, and each one has a **constraint**, an interface that says which types are allowed and therefore which operations you may use. The compiler usually **infers** the type arguments. Use generics for containers and algorithms that are identical across types; use interfaces when the behaviour differs per type.

## Explained simply

### The problem, before any jargon

Go checks types when it compiles. That is great for catching mistakes, but it used to force a choice. Say you want a function that adds up a slice of numbers. You could write `SumInts` for `[]int`, then `SumFloats` for `[]float64`, then another for your own money type, copying the same five lines each time. Or you could write one function that takes `[]any` (a slice of "anything"), but then the compiler can no longer check what goes in, and you must convert values back by hand, with a crash if you guess wrong.

**Generics**, added in Go 1.18, remove that choice. You write the logic once, mark the type as a blank to be filled in, and the compiler still checks every call.

### The picture to keep in your head

Think of a cookie cutter with a label on it.

- The cutter is the **generic function**: one shape, written once.
- The blank "dough goes here" is the **type parameter**. You declare it in square brackets after the function name: in `func Sum[T Number](xs []T) T`, the name `T` stands for "some type, to be decided".
- The label on the cutter, "only for dough soft enough to cut", is the **constraint**. In Go a constraint is an **interface** that says which types are allowed. Here `Number` says "only integer or float types". The label works both ways: callers may only bring allowed dough, and the cutter may only do things that work on every allowed dough.
- Choosing chocolate dough is supplying a **type argument**: `int` in `Sum[int]`.
- Making the specific chocolate version of the cutter is **instantiation**: the compiler substitutes `int` for `T`.
- Usually the baker does not need to say "this is chocolate", because the compiler can look at the values you pass. That is **type inference**: `Sum([]int{1, 2, 3})` needs no `[int]`.
- And you get chocolate stars back, an `int`, not "some cookie, check the flavour yourself". That is the advantage over `any`.

### Step by step: three calls to one function

```go
type Number interface {
	~int | ~int64 | ~float64
}

func Sum[T Number](xs []T) T {
	var total T // zero value of whatever T is
	for _, x := range xs {
		total += x
	}
	return total
}

type Cents int
```

The constraint uses a **union** (`|`, meaning "any one of these") and a **tilde** (`~int` means "`int`, or any type defined on top of `int`"). The type something is built on is its **underlying type**: `Cents` is declared as `int`, so its underlying type is `int`.

1. `Sum([]int{1, 2, 3})`. The compiler sees a `[]int`, so it infers `T = int`. Is `int` in `Number`? Yes. Inside, `var total T` becomes `var total int`, which starts at 0. The loop gives 0+1 = 1, 1+2 = 3, 3+3 = 6. Returns `6`, typed as `int`.
2. `Sum([]float64{1.5, 2.25})`. Inferred `T = float64`, allowed. Total goes 0, 1.5, 3.75. Returns `3.75` as a `float64`.
3. `Sum([]Cents{199, 250})`. Inferred `T = Cents`. `Cents` is not literally `int`, but its underlying type is `int`, and `~int` accepts that. Total goes 0, 199, 449. Returns `449` as `Cents`, not as plain `int`.
4. Now remove the tildes: `int | int64 | float64`. Call 3 fails to compile, because `Cents` is not exactly one of those three types.
5. Now change the constraint to `any`. All three calls are allowed in, but the function body fails to compile at `total += x`, because some types (for example a struct) have no `+`. The compiler only lets you use operations that the constraint guarantees.

| Call | Inferred T | Allowed by `~int \| ~int64 \| ~float64`? | Result |
| --- | --- | --- | --- |
| `Sum([]int{1,2,3})` | `int` | Yes | `6` (int) |
| `Sum([]float64{1.5,2.25})` | `float64` | Yes | `3.75` (float64) |
| `Sum([]Cents{199,250})` | `Cents` | Yes, thanks to `~int` | `449` (Cents) |

### The common constraints in one sentence each

- **`any`**: every type is allowed, so you may only store, pass and return values, not compare or add them.
- **`comparable`**: types that support `==` and `!=`, which is what you need for map keys and "find this item" functions.
- **`cmp.Ordered`** (package `cmp`, since Go 1.21): integers, floats and strings, so you may use `<` and `>`; good for `Max` or sorting.
- **A union like `~int | ~float64`**: exactly the listed type families, and you may use operators all of them share.
- **A method interface like `fmt.Stringer`**: any type with a `String()` method, which you may call.

Interfaces that contain unions, `~` or `comparable` can only be used as constraints. `var n Number` does not compile.

### Generic types, not just functions

Types can have type parameters too. `type Stack[T any] struct{ items []T }` is a stack of anything, and `Stack[int]` and `Stack[string]` are separate concrete types. Its `Pop` returns a `T` directly, so no conversion is needed. When there is nothing to infer from, such as a constructor with no arguments, you write the type argument yourself: `NewStack[string]()`. Note that you cannot write `return nil` for a generic result, because `nil` is not a valid value for every `T`; declare `var zero T` and return that.

Recent versions added more as of December 2026: generic type aliases in Go 1.24, and in Go 1.27 (August 2026) a method may declare its own type parameters, although such a method cannot satisfy an interface.

### Generics or interfaces?

Use generics when the code is **the same** for every type and only the type changes: containers (stack, set, cache) and algorithms (`Map`, `Filter`, `Max`). Use an ordinary interface when each type **behaves differently**, for example writing to a file versus a network socket. If only one type will ever be used, use neither. The Go team's advice is to write concrete code first and add a type parameter when you catch yourself copying the same code for a second type.

### How to spot it

- You have two or more functions that differ only in a type name: a candidate for one generic function.
- You see `[]any` plus type assertions like `v.(int)` scattered around: generics can usually make that type-safe.
- A compile error says an operator is "not defined" for `T`: your constraint is too loose; tighten it.
- A compile error says your custom type "does not satisfy" a constraint: you probably need `~`.
- The standard library already has generic helpers (`slices`, `maps`, `cmp`, built-in `min` and `max`); check there before writing your own.

## Core idea

### The problem generics solve

Before 1.18 a function to sum a slice had to be written once per type (`SumInts`, `SumFloats`) or take `[]any` and lose type safety. Generics let you write the logic once:

```go
func Sum[T int | float64](xs []T) T {
	var total T // zero value of whatever T is
	for _, x := range xs {
		total += x
	}
	return total
}
```

Vocabulary:

| Term | Meaning | In `Sum[T int \| float64](xs []T) T` |
| --- | --- | --- |
| **type parameter** | a placeholder for a type, declared in `[ ]` | `T` |
| **constraint** | an interface limiting which types `T` may be | `int \| float64` |
| **type argument** | the actual type used at a call site | `int` in `Sum[int](...)` |
| **instantiation** | substituting type arguments to get a concrete function or type | `Sum[int]` |
| **type inference** | the compiler deducing type arguments from the values passed | `Sum([]int{1,2})` |
| **generic type** | a type with type parameters | `Stack[T any]` |

### Constraints are interfaces

A **constraint** is an interface, but interfaces gained a new ability for this purpose: they can list **type sets**, not just methods.

| Constraint | Allows | Operations you may use |
| --- | --- | --- |
| `any` | every type | assignment, passing around, `var x T` |
| `comparable` | types supporting `==` and `!=` | `==`, `!=`, use as map key |
| `cmp.Ordered` (package `cmp`, Go 1.21) | integers, floats, strings | `<`, `>`, `<=`, `>=`, `==` |
| `int \| float64` (a **union**) | exactly those types | operations all of them support (`+`, `<`...) |
| `~int` | `int` and every type whose **underlying type** is `int` | as for `int` |
| `fmt.Stringer` | types with `String() string` | calling `.String()` |
| `interface{ ~int \| ~int64; String() string }` | mix: type set and methods | both |

The **tilde** `~T` means "any type whose underlying type is `T`". Without it, `type UserID int` would not satisfy `int | int64`. Most numeric constraints should use `~`.

Interfaces that contain unions or `~` terms (or `comparable`) can **only be used as constraints**, not as ordinary variable types.

The rule of thumb: inside a generic function you may only do what the constraint **guarantees** is valid for every allowed type. With `any`, you cannot use `+` or `<`, because some types do not support them.

```mermaid
flowchart TD
  A["any: every type"] --> C["comparable: supports =="]
  C --> O["cmp.Ordered: supports less-than"]
  O --> N["Number: ~int or ~float64"]
  N --> I["int"]
  N --> U["UserID with underlying int"]
```

### Type inference

The compiler infers type arguments from function arguments in most calls, so `slices.Max([]int{3, 9, 2})` needs no `[int]`. You must write them explicitly when there is nothing to infer from, for example a constructor with no arguments: `NewStack[string]()`. Go 1.21 improved inference considerably, and Go 1.27 extends it to assignments: a generic function assigned to a variable of a specific function type now has its type arguments inferred.

### Generic types

Types can have type parameters too. Methods on a generic type use the type's parameters in the receiver:

```go
type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }
```

A generic type must be instantiated before use: `Stack[int]`, `Stack[string]` are distinct concrete types.

### What changed in recent versions

Generics have been extended step by step since 1.18:

| Version | Change |
| --- | --- |
| 1.18 (2022) | Type parameters, constraints, `any`, `comparable` |
| 1.21 (2023) | `cmp`, `slices`, `maps` packages; built-in `min`, `max`, `clear`; better inference |
| 1.23 (2024) | Iterators (`iter.Seq[V]`) used with range-over-func |
| 1.24 (2025) | **Generic type aliases**: `type Set[T comparable] = map[T]struct{}` |
| 1.26 (2026) | A generic type may refer to itself in its own type parameter list, e.g. `type Adder[A Adder[A]] interface{ Add(A) A }` |
| 1.27 (Aug 2026) | **Generic methods**: a method may declare its own type parameters, e.g. `func (r *Rand) N[Int intType](n Int) Int` |

Generic methods (Go 1.27) have two limits you need to know: an **interface** method cannot declare type parameters, and a generic method **cannot be used to satisfy** an interface method. They are useful for helpers that hang naturally off a type; for anything that must satisfy an interface, keep using ordinary methods. If your `go.mod` says an older `go` version, these newer features are not available.

### Generics vs interfaces vs `any`

| Need | Use | Why |
| --- | --- | --- |
| Same algorithm for many element types (`Map`, `Filter`, `Max`) | generics | one implementation, typed results, no assertions |
| Containers (stack, set, cache, tree) | generics | type-safe `Get` returns `T`, not `any` |
| Different behaviour per type (`Write` to file vs network) | interfaces | dynamic dispatch on methods |
| Truly unknown data (decoded JSON, `fmt.Println`) | `any` | no fixed set of types |
| Only one type ever used | neither | plain code is clearest |

The Go team's advice: "write code, not types". Start concrete; introduce a type parameter when you find yourself writing the same code a second time for a different type.

### How it is compiled (briefly)

Go compiles generics with a hybrid approach called **GC shape stenciling**: types with the same memory "shape" (for example, all pointer types) share one compiled copy, which receives a hidden dictionary describing the actual type. The practical takeaway: generic code is usually as fast as hand-written code, but calling methods through a type parameter can be slightly slower than a direct call. Measure before worrying.

## Example

### 1. Generic functions with different constraints

```go
package main

import (
	"cmp"
	"fmt"
	"strings"
)

// Number allows any type whose underlying type is int or float64.
type Number interface {
	~int | ~int64 | ~float64
}

func Sum[T Number](xs []T) T {
	var total T // zero value of T
	for _, x := range xs {
		total += x // allowed: every type in Number supports +
	}
	return total
}

// MaxOf works for anything ordered: ints, floats, strings.
func MaxOf[T cmp.Ordered](first T, rest ...T) T {
	m := first
	for _, v := range rest {
		if v > m {
			m = v
		}
	}
	return m
}

// Index needs only == so comparable is enough.
func Index[T comparable](xs []T, target T) int {
	for i, x := range xs {
		if x == target {
			return i
		}
	}
	return -1
}

// Map transforms []T into []U with a function; two type parameters.
func Map[T, U any](xs []T, f func(T) U) []U {
	out := make([]U, 0, len(xs))
	for _, x := range xs {
		out = append(out, f(x))
	}
	return out
}

type Cents int // underlying type int, accepted thanks to ~int

func main() {
	fmt.Println(Sum([]int{1, 2, 3}))          // T inferred as int
	fmt.Println(Sum([]float64{1.5, 2.25}))    // T inferred as float64
	fmt.Println(Sum([]Cents{199, 250}))       // works because of ~
	fmt.Println(MaxOf(3, 9, 4), MaxOf("pear", "apple", "zoo"))
	fmt.Println(Index([]string{"a", "b", "c"}, "c"))
	fmt.Println(Map([]string{"go", "rust"}, strings.ToUpper))
	fmt.Println(Map([]int{1, 2, 3}, func(n int) string { return strings.Repeat("*", n) }))
}
```

Expected output:

```text
6
3.75
449
9 zoo
2
[GO RUST]
[* ** ***]
```

### 2. A generic data structure: Stack[T]

```go
package main

import "fmt"

type Stack[T any] struct {
	items []T
}

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }

// Pop returns the top item and false if the stack is empty.
func (s *Stack[T]) Pop() (T, bool) {
	var zero T // the only way to name "the zero value of T"
	if len(s.items) == 0 {
		return zero, false
	}
	top := s.items[len(s.items)-1]
	s.items = s.items[:len(s.items)-1]
	return top, true
}

func (s *Stack[T]) Len() int { return len(s.items) }

type point struct{ X, Y int }

func main() {
	var ints Stack[int] // zero value is ready to use
	ints.Push(1)
	ints.Push(2)
	v, ok := ints.Pop()
	fmt.Println(v, ok, ints.Len())

	words := &Stack[string]{}
	words.Push("hello")
	w, _ := words.Pop()
	_, ok = words.Pop() // empty now
	fmt.Println(w, ok)

	pts := Stack[point]{}
	pts.Push(point{1, 2})
	p, _ := pts.Pop()
	fmt.Println(p.X+p.Y) // p is a point, no type assertion needed
	// ints.Push("x") would not compile: cannot use "x" as int
}
```

Expected output:

```text
2 true 1
hello false
3
```

### 3. Real-world: a typed in-memory cache with expiry and generic helpers

A small cache like the ones used in front of slow database queries. The key must be `comparable` (it is a map key); the value can be anything. A generic `GroupBy` helper shows two type parameters working with the `slices` package.

```go
package main

import (
	"fmt"
	"slices"
	"sync"
	"time"
)

type entry[V any] struct {
	value   V
	expires time.Time
}

type Cache[K comparable, V any] struct {
	mu   sync.Mutex
	data map[K]entry[V]
	ttl  time.Duration
	now  func() time.Time // injectable clock for tests
}

func NewCache[K comparable, V any](ttl time.Duration) *Cache[K, V] {
	return &Cache[K, V]{data: make(map[K]entry[V]), ttl: ttl, now: time.Now}
}

func (c *Cache[K, V]) Set(k K, v V) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.data[k] = entry[V]{value: v, expires: c.now().Add(c.ttl)}
}

func (c *Cache[K, V]) Get(k K) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.data[k]
	if !ok || c.now().After(e.expires) {
		var zero V
		return zero, false
	}
	return e.value, true
}

// GroupBy buckets items by a key function.
func GroupBy[T any, K comparable](items []T, key func(T) K) map[K][]T {
	out := make(map[K][]T)
	for _, it := range items {
		k := key(it)
		out[k] = append(out[k], it)
	}
	return out
}

type User struct {
	Name string
	Team string
}

func main() {
	clock := time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	users := NewCache[int, User](time.Minute) // explicit: no arguments to infer from
	users.now = func() time.Time { return clock }

	users.Set(1, User{"Ana", "core"})
	u, ok := users.Get(1)
	fmt.Println(u.Name, ok) // u is a User, not any

	clock = clock.Add(2 * time.Minute) // advance fake clock past TTL
	_, ok = users.Get(1)
	fmt.Println("after expiry:", ok)

	team := []User{{"Ana", "core"}, {"Bo", "web"}, {"Cy", "core"}}
	groups := GroupBy(team, func(u User) string { return u.Team })
	keys := make([]string, 0, len(groups))
	for k := range groups {
		keys = append(keys, k)
	}
	slices.Sort(keys) // stable output
	for _, k := range keys {
		fmt.Println(k, len(groups[k]))
	}
	fmt.Println(min(3, 1, 2), max("a", "b")) // built-in generic-like min/max (Go 1.21)
}
```

Expected output:

```text
Ana true
after expiry: false
core 2
web 1
1 b
```

## Pitfalls

- **Using operators the constraint does not allow.** With `T any`, `a < b` or `a + b` fails to compile. Pick `cmp.Ordered`, a numeric union, or pass a comparison function.
- **Forgetting `~` in numeric constraints.** `int | float64` rejects `type Cents int`. Use `~int | ~float64` unless you really mean only the exact types.
- **Trying to use a constraint interface as a normal type.** `var n Number` fails for interfaces containing unions. Constraints with type sets are only for type parameter lists.
- **Writing `T(nil)` or `return nil` for a generic result.** `nil` is not valid for every `T`. Declare `var zero T` and return `zero`.
- **Genericising too early.** A type parameter used with exactly one type adds noise. Wait until you have at least two real uses.
- **Replacing interfaces with generics for behaviour.** If each type does something different, an interface method is simpler than a type switch on `T`.
- **Expecting generic methods everywhere.** Before Go 1.27 methods cannot have their own type parameters, and even in 1.27 they cannot satisfy interface methods. Use a package-level generic function when in doubt.
- **Type switches on a type parameter.** `switch any(v).(type)` works but usually means generics were the wrong tool.

> **Note:** The constraint is a contract in both directions: callers may only pass types in its type set, and the function body may only use operations every one of those types supports. If the compiler rejects an operation, the fix is almost always a tighter constraint.

## Revision questions

<details>
<summary>What is a type parameter and what is a constraint?</summary>

A type parameter is a placeholder type declared in square brackets, such as `T`. A constraint is the interface attached to it that defines which type arguments are allowed and which operations the body may perform on values of `T`.

</details>

<details>
<summary>What does the tilde in ~int mean?</summary>

"Any type whose underlying type is `int`", so defined types like `type Cents int` are included. Without the tilde only `int` itself matches.

</details>

<details>
<summary>Why can't you write a < b when T is constrained by any?</summary>

Not every type supports `<` (structs, slices, maps do not), and the body may only use operations valid for all types in the constraint. Use `cmp.Ordered` to allow ordering.

</details>

<details>
<summary>What would happen if you call NewCache(time.Minute) without type arguments?</summary>

It fails to compile with "cannot infer K", because no argument mentions `K` or `V`. You must write `NewCache[int, User](time.Minute)`.

</details>

<details>
<summary>When should you choose an interface instead of generics?</summary>

When each type behaves differently and you want to call a method that each type implements its own way, such as `Write` or `ServeHTTP`. Generics fit when the code is identical for every type.

</details>

<details>
<summary>What did Go 1.27 add to generics, and what are its limits?</summary>

Generic methods: a method may declare its own type parameters. Interface methods cannot have type parameters, and a generic method cannot be used to satisfy an interface method.

</details>

<details>
<summary>Practical: write Filter[T any](xs []T, keep func(T) bool) []T.</summary>

```go
func Filter[T any](xs []T, keep func(T) bool) []T {
	var out []T
	for _, x := range xs {
		if keep(x) {
			out = append(out, x)
		}
	}
	return out
}

// Filter([]int{1, 2, 3, 4}, func(n int) bool { return n%2 == 0 }) -> [2 4]
```

</details>

## Related

- [[interfaces]]
- [[structs-methods]]
- [[slices-maps]]
- [[functions-go]]
- [[testing-go]]
