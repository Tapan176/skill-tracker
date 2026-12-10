---
title: "Arrays, slices and maps"
summary: "Fixed-size arrays, slices as a view (pointer, length, capacity) over an array, how append grows them and when it shares memory, and maps as hash tables, with nil maps, random order, the comma-ok idiom and the slices/maps packages."
parent: go-basics
order: 30
level: beginner
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Slice_types
  - https://go.dev/blog/slices-intro
  - https://go.dev/blog/slices
  - https://go.dev/blog/maps
  - https://pkg.go.dev/slices
  - https://pkg.go.dev/maps
  - https://go.dev/doc/go1.21
  - https://go.dev/doc/go1.24
---

## TL;DR

An **array** has a fixed length that is part of its type and is copied when assigned. A **slice** is a small descriptor (pointer, length, capacity) that views part of an array; slices are what you use 99% of the time, and `append` grows them, sometimes in place and sometimes by copying to a bigger array. A **map** is a hash table from keys to values: reading a missing key returns the zero value, writing to a `nil` map panics, and iteration order is random.

## Explained simply

### The problem, before any jargon

Almost every program needs to keep a bunch of values together: a list of scores, the lines of a file, a word count per word. Go gives you three tools for this, and the confusing part is that two of them look almost the same. An **array** and a **slice** both hold numbered elements, but they behave very differently when you copy them, pass them to a function, or add an element. If you do not know what a slice really is, you will eventually change one variable and see a different variable change too, or add an element and see it "disappear". The third tool, the **map**, finds a value by a key (like a word) instead of a position, and it has its own surprises: a missing key does not cause an error, and writing to an uninitialised map crashes the program.

### The picture to keep in your head

Think of egg cartons and sticky notes.

- An **array** is a printed egg carton with a fixed number of slots, say `[3]int` has exactly 3. The size is part of its type, so a 3-slot carton and a 4-slot carton are different types. When you hand someone your carton (assign it or pass it to a function), they get a photocopy with their own eggs. Changes to the copy do not touch yours.
- A **slice** is a sticky note that points at a carton. It says three things: where to start (a **pointer**), how many eggs you are using now (the **length**, `len(s)`), and how many slots there are from your start to the end of the carton (the **capacity**, `cap(s)`). The carton it points at is the **backing array**. Passing a slice copies only the sticky note, which is cheap, but two notes can point at the same carton and see each other's changes.
- **`append`** adds an egg. If the carton has a free slot after your last egg, the egg goes there, in the same carton. If it is full, Go fetches a bigger carton, moves all the eggs over, adds the new one and gives you a **new** sticky note. Anyone still holding the old note keeps looking at the old carton.
- A **map** is a coat check. You hand in a ticket (the **key**) and get your coat (the **value**). Ask for a ticket nobody handed in and you get an empty hanger: the **zero value** for the type, such as 0 for `int` or `""` for `string`. To tell "no such ticket" from "a ticket for an empty hanger", you ask with the **comma-ok** form: `v, ok := m[key]`, where `ok` is false if the key is missing.
- A **nil map** (declared with `var m map[string]int` but never created) is a coat check with nobody at the desk. You can ask questions and always hear "nothing here", but handing in a coat stops everything: the program **panics** (crashes with an error).

### Step by step: watching append and sharing

Trace this by hand:

```go
s := []int{10, 20, 30, 40, 50}
t := s[1:3]
t[0] = 21
```

1. `s` is a slice literal. Go creates a 5-slot backing array and a note with length 5, capacity 5.
2. `s[1:3]` **slices** it: start at index 1, stop before index 3. So `t` sees `[20 30]`, length 2. Its capacity runs from index 1 to the end of the carton: 4.
3. `t[0] = 21` writes into slot 1 of the shared carton. Printing `s` now shows `[10 21 30 40 50]`. Nothing was copied, so `s` changed too.

Now grow a slice from nothing:

```go
var nums []int
for i := range 5 {
    nums = append(nums, i)
}
```

`var nums []int` is a **nil slice**: length 0, capacity 0. It is safe to append to. Each `append` either fits or moves to a bigger carton:

| After appending | len | cap | What happened |
| --- | --- | --- | --- |
| 0 | 1 | 1 | new carton of 1 |
| 1 | 2 | 2 | full, moved to a carton of 2 |
| 2 | 3 | 4 | full, moved to a carton of 4 |
| 3 | 4 | 4 | fit in the free slot |
| 4 | 5 | 8 | full, moved to a carton of 8 |

(These capacities are what current Go prints; the growth rule is an internal detail, so never rely on exact numbers.)

This is why you must always write `nums = append(nums, i)`: when `append` moves to a new carton, only the returned note points at it.

### The sharing trap in one example

```go
base := make([]int, 3, 10)
a := append(base, 1)
b := append(base, 2)
```

`base` has length 3 but capacity 10, so there are free slots. The first `append` writes 1 into slot 3 of the shared carton. The second `append` also starts from `base`, sees the same free slot 3, and writes 2 there, overwriting the 1. Both `a` and `b` print `[0 0 0 2]`. When you need an independent copy, use `slices.Clone(base)` first.

### Maps in practice

Counting words shows the useful side of the zero value:

```go
counts := make(map[string]int)
for _, w := range strings.Fields("the cat and the hat") {
    counts[w]++
}
```

The first time `"the"` appears, `counts["the"]` reads as 0 (missing key), and `++` stores 1. The second time it becomes 2. No "does the key exist?" check is needed. Three more rules: keys must be comparable with `==` (strings, numbers, arrays and structs work; slices and maps do not), the order of a `for range` loop over a map is deliberately random, and maps are not safe to write from several goroutines at once without a lock.

### How to spot it

- "I changed one slice and another one changed": they share a backing array. Clone it if they must be independent.
- "My appended value vanished": the result of `append` was not assigned back, or a function appended to its own copy of the header and did not return it.
- `panic: assignment to entry in nil map`: the map (often a struct field) was never created with `make` or a literal.
- Test output that changes order between runs: you ranged over a map. Sort the keys first, for example with `slices.Sorted(maps.Keys(m))`.
- `fatal error: concurrent map writes`: several goroutines wrote to one map; guard it with a mutex.
- Arrays show up when the size is truly fixed, such as `[2]int` as a grid coordinate used as a map key. Everywhere else, use slices.

## Core idea

### Arrays: fixed size, value semantics

An **array** is a numbered sequence of elements of one type with a fixed length: `[3]int`, `[5]string`. The length is **part of the type**, so `[3]int` and `[4]int` are different types and cannot be assigned to each other.

Arrays have **value semantics**: assigning an array or passing it to a function **copies every element**. Changing the copy does not affect the original. Arrays are comparable with `==` if their element type is, so they make good map keys (for example `[2]int` as a grid coordinate). In everyday code you rarely use arrays directly; they are the storage underneath slices.

### Slices: a window onto an array

A **slice** (`[]int`, no length in the brackets) is a lightweight **descriptor** with three fields, often called the **slice header**:

| Field | Meaning | Read with |
| --- | --- | --- |
| pointer | address of the first element the slice can see | (internal) |
| **length** | how many elements the slice currently holds | `len(s)` |
| **capacity** | how many elements fit from the pointer to the end of the underlying array | `cap(s)` |

The elements themselves live in a separate **backing array** (also called the underlying array). Copying a slice copies only the header, so two slices can share the same backing array and see each other's writes.

```mermaid
flowchart LR
  H["slice header: ptr, len 3, cap 5"] -->|ptr| A0
  subgraph ARR["backing array"]
    A0["10"] --- A1["20"] --- A2["30"] --- A3["unused"] --- A4["unused"]
  end
```

Ways to create a slice:

| Code | Result |
| --- | --- |
| `var s []int` | **nil slice**: len 0, cap 0, `s == nil` is true. Safe to `append`, `len`, and `range`. |
| `s := []int{}` | empty but non-nil slice |
| `s := []int{1, 2, 3}` | **slice literal**, len 3, cap 3 |
| `s := make([]int, 3)` | len 3 (all zero), cap 3 |
| `s := make([]int, 0, 10)` | len 0, cap 10: room to append 10 items without reallocating |
| `t := s[1:3]` | **slicing**: elements 1 and 2, sharing `s`'s backing array |

**Slicing** with `s[low:high]` includes `low` and excludes `high`. Omitting either end means "from the start" or "to the end". The new slice's capacity runs to the end of the backing array. A **full slice expression** `s[low:high:max]` also caps the capacity at `max - low`.

### How `append` works

`append(s, x...)` returns a slice with the new elements added. What happens inside depends on capacity:

```mermaid
flowchart TD
  A["append(s, x)"] --> B{"len(s) < cap(s)?"}
  B -->|yes| C["write x into existing backing array"]
  C --> D["return header with len+1, same array"]
  B -->|no| E["allocate bigger array"]
  E --> F["copy old elements, then add x"]
  F --> G["return header pointing to new array"]
```

When it grows, the runtime roughly doubles small slices and grows large ones by a smaller factor (about 1.25x); the exact formula is an implementation detail that changed in Go 1.18, so never depend on specific capacities.

Two consequences follow:

1. **Always use the result**: write `s = append(s, x)`. `append` may return a header pointing to a brand new array, and the old variable would not know.
2. **Aliasing**: if two slices share a backing array with spare capacity, appending to one can overwrite elements visible through the other. When in doubt, copy with `slices.Clone(s)` or limit capacity with a full slice expression.

`copy(dst, src)` copies `min(len(dst), len(src))` elements and returns the count. It is the low-level way to duplicate data.

### Maps: hash tables

A **map** `map[K]V` stores **key/value pairs** and finds a value by its key in roughly constant time using a **hash table** (a structure that turns each key into a number, the **hash**, to locate a bucket quickly). Since Go 1.24 the runtime uses a "Swiss table" design internally, which is faster but does not change how you use maps.

Key types must be **comparable** with `==`: numbers, strings, bools, pointers, channels, arrays and structs of comparable fields. Slices, maps and functions cannot be keys.

| Operation | Code | Notes |
| --- | --- | --- |
| create | `m := map[string]int{}` or `make(map[string]int, hint)` | hint pre-sizes, optional |
| set | `m["a"] = 1` | panics if `m` is nil |
| get | `v := m["a"]` | missing key returns the zero value |
| **comma-ok** check | `v, ok := m["a"]` | `ok` is false if the key is absent |
| delete | `delete(m, "a")` | no-op if missing or if `m` is nil |
| size | `len(m)` | number of keys |
| empty it | `clear(m)` | Go 1.21+ |
| iterate | `for k, v := range m` | order is **random** on purpose |

A **nil map** (`var m map[string]int`) can be read, ranged over and measured (all behave as empty), but **writing to it panics**. Always `make` a map or use a literal before writing.

Maps are **reference-like**: a map value is a pointer to the runtime's table, so passing a map to a function lets the function change the caller's map. Maps are **not safe for concurrent use**: writing from several goroutines at once can crash the program with "concurrent map writes". Guard them with a `sync.Mutex` or use `sync.Map` (see [[sync-package]]).

The **value** you get from a map is a copy, and map elements are not addressable: `m["k"].Field = 1` does not compile for struct values. Read, modify, and write back, or store pointers.

### The `slices` and `maps` packages

Since Go 1.21 the standard library has generic helpers that replace many hand-written loops:

| Function | Purpose |
| --- | --- |
| `slices.Sort(s)`, `slices.SortFunc(s, cmp)` | sort in place |
| `slices.Contains(s, v)`, `slices.Index(s, v)` | search |
| `slices.Clone(s)`, `slices.Equal(a, b)` | copy and compare |
| `slices.Insert`, `slices.Delete`, `slices.Compact` | edit in place |
| `slices.Sorted(seq)`, `slices.Collect(seq)` | build a slice from an iterator (Go 1.23) |
| `maps.Keys(m)`, `maps.Values(m)` | iterators over a map (Go 1.23) |
| `maps.Clone(m)`, `maps.Copy(dst, src)` | copy maps |

Built-in `min`, `max` (Go 1.21) also work on numbers and strings.

## Example

### 1. Arrays vs slices, length and capacity

```go
package main

import "fmt"

func main() {
	arr := [3]int{1, 2, 3}
	arrCopy := arr // full copy
	arrCopy[0] = 99
	fmt.Println(arr, arrCopy) // original unchanged

	s := []int{10, 20, 30, 40, 50}
	t := s[1:3] // view of 20, 30; shares memory with s
	fmt.Println(t, len(t), cap(t)) // cap runs to the end of s
	t[0] = 21 // writes through to s
	fmt.Println(s)

	var nums []int // nil slice
	fmt.Println(nums == nil, len(nums))
	for i := range 5 {
		nums = append(nums, i) // always reassign
		fmt.Printf("len=%d cap=%d\n", len(nums), cap(nums))
	}
}
```

Expected output (capacities shown are what current Go releases print; they are an implementation detail):

```text
[1 2 3] [99 2 3]
[20 30] 2 4
[10 21 30 40 50]
true 0
len=1 cap=1
len=2 cap=2
len=3 cap=4
len=4 cap=4
len=5 cap=8
```

### 2. The append aliasing trap and how to avoid it

```go
package main

import (
	"fmt"
	"slices"
)

func main() {
	base := make([]int, 3, 10) // len 3, spare capacity 7
	a := append(base, 1)       // fits: writes into base's array
	b := append(base, 2)       // also fits: overwrites the same slot!
	fmt.Println(a, b)          // both show 2 at index 3

	base2 := make([]int, 3, 10)
	c := append(slices.Clone(base2), 1) // Clone gives c its own array
	d := append(base2[:3:3], 2)         // full slice expr: cap 3 forces a new array
	fmt.Println(c, d)

	// Removing an element with the slices package.
	names := []string{"ana", "bo", "cy", "dee"}
	names = slices.Delete(names, 1, 2) // remove index 1
	fmt.Println(names, slices.Contains(names, "cy"))
}
```

Expected output:

```text
[0 0 0 2] [0 0 0 2]
[0 0 0 1] [0 0 0 2]
[ana cy dee] true
```

### 3. Real-world: counting words with a map

A word-frequency report, the kind of thing you write for log analysis. It shows `make`, the zero-value increment trick, comma-ok, and sorting keys for stable output.

```go
package main

import (
	"fmt"
	"maps"
	"slices"
	"strings"
)

func main() {
	text := "the cat and the hat and the bat"
	counts := make(map[string]int)
	for _, w := range strings.Fields(text) { // split on whitespace
		counts[w]++ // missing key reads as 0, so this just works
	}

	if n, ok := counts["dog"]; !ok {
		fmt.Println("dog not found, n =", n)
	}

	// Sort keys by count (desc), then alphabetically, for deterministic output.
	keys := slices.Collect(maps.Keys(counts))
	slices.SortFunc(keys, func(a, b string) int {
		if counts[a] != counts[b] {
			return counts[b] - counts[a]
		}
		return strings.Compare(a, b)
	})
	for _, k := range keys {
		fmt.Printf("%-4s %d\n", k, counts[k])
	}

	// Grouping: map to slice.
	byLen := map[int][]string{}
	for _, k := range slices.Sorted(maps.Keys(counts)) {
		byLen[len(k)] = append(byLen[len(k)], k) // append to nil slice is fine
	}
	fmt.Println(byLen[3])

	var nilMap map[string]int
	fmt.Println(nilMap["x"], len(nilMap)) // reading a nil map is fine
	// nilMap["x"] = 1 would panic: assignment to entry in nil map
}
```

Expected output:

```text
dog not found, n = 0
the  3
and  2
bat  1
cat  1
hat  1
[and bat cat hat the]
0 0
```

## Pitfalls

- **Ignoring `append`'s result.** `append(s, x)` alone does not even compile ("value is not used"). Always `s = append(s, x)`.
- **Unexpected sharing after slicing or appending.** Sub-slices and appends with spare capacity share memory. Use `slices.Clone` or a full slice expression `s[a:b:b]` when the result must be independent.
- **Writing to a nil map.** `var m map[string]int; m["a"] = 1` panics. Initialise with `make` or a literal, including map fields inside structs.
- **Depending on map order.** Iteration order is randomised on purpose. Sort the keys when output must be stable (tests, reports).
- **Concurrent map writes.** Maps are not goroutine-safe; unsynchronised writes can crash with a fatal error that `recover` cannot catch. Protect with a mutex.
- **Holding a tiny sub-slice of a huge array.** `small := big[:10]` keeps the whole backing array alive in memory. Copy what you need (`slices.Clone(big[:10])`) if `big` is large.
- **Index out of range.** `s[len(s)]` panics at runtime. Check `len` before indexing, and remember slicing allows `high` up to `cap`, but indexing only up to `len-1`.
- **Comparing slices with `==`.** Only `s == nil` compiles. Use `slices.Equal(a, b)` for contents.

> **Note:** A slice is a three-field header (pointer, length, capacity) over a shared backing array. Once you picture the header and the array separately, `append`, sub-slicing and "why did my other slice change?" all make sense.

## Revision questions

<details>
<summary>What are the three parts of a slice header?</summary>

A pointer to the first visible element of the backing array, the length (`len`, elements in use) and the capacity (`cap`, elements available from the pointer to the end of the backing array).

</details>

<details>
<summary>Why must you write s = append(s, x) instead of just append(s, x)?</summary>

`append` returns a new header. If the backing array was full it allocates a new array and the returned slice points there; without reassignment, `s` keeps the old length and old array.

</details>

<details>
<summary>What would happen if you wrote to a map you declared with var m map[string]int?</summary>

The program panics with "assignment to entry in nil map". A nil map can be read but not written; initialise it with `make` or a literal first.

</details>

<details>
<summary>How do you tell "key missing" from "key present with zero value"?</summary>

Use the comma-ok form: `v, ok := m[k]`. `ok` is false if the key is absent, even though `v` is the zero value either way.

</details>

<details>
<summary>Why is passing an array to a function different from passing a slice?</summary>

An array is copied element by element, so the function works on its own copy. A slice passes only the header, so the function modifies the caller's backing array (though appending past capacity inside the function will not be seen by the caller unless the slice is returned).

</details>

<details>
<summary>Which types can be map keys, and why can't a slice be one?</summary>

Any comparable type: numbers, strings, bools, pointers, channels, arrays and structs of comparable fields. Slices are not comparable with `==`, so they cannot be hashed and compared as keys.

</details>

<details>
<summary>Practical: write a function that removes duplicates from a []string while keeping the first occurrence order.</summary>

```go
func unique(in []string) []string {
	seen := make(map[string]struct{}, len(in)) // struct{} uses no memory
	out := make([]string, 0, len(in))
	for _, s := range in {
		if _, ok := seen[s]; ok {
			continue
		}
		seen[s] = struct{}{}
		out = append(out, s)
	}
	return out
}
```

</details>

## Related

- [[go-syntax-and-types]]
- [[control-flow-go]]
- [[generics-go]]
- [[pointers-memory]]
- [[sync-package]]
