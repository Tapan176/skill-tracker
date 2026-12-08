---
title: "Strings, bytes and runes"
summary: "How Go strings really work: immutable byte sequences holding UTF-8, bytes vs runes, ranging over text, the strings, strconv, unicode and utf8 packages, strings.Builder, and converting between numbers and strings without the classic string(int) trap."
parent: go-basics
order: 35
level: beginner
tags: [golang, strings, unicode, utf8]
updated: 2026-12-08
sources:
  - https://go.dev/blog/strings
  - https://go.dev/ref/spec#String_types
  - https://pkg.go.dev/strings
  - https://pkg.go.dev/strconv
  - https://pkg.go.dev/unicode/utf8
---

## TL;DR

A Go `string` is an **immutable** sequence of **bytes**, and by convention those bytes hold **UTF-8** encoded text. `len(s)` counts bytes, not characters; a **rune** (`int32`) is one Unicode code point, and `for i, r := range s` decodes runes for you. Use the `strings` package for searching and editing, `strconv` to convert to and from numbers, `utf8` to count or decode runes, and `strings.Builder` to build large strings efficiently. Never write `string(65)` to turn a number into digits: use `strconv.Itoa`.

## Core idea

### What a string actually is

At runtime a string is a tiny two-word struct: a pointer to some bytes and a length. The bytes are read-only, so `s[0] = 'x'` does not compile. "Changing" a string always creates a new one.

```mermaid
flowchart LR
  S["string header<br/>ptr + len=6"] --> B["bytes: 48 65 6C 6C 6F 21"]
  B --> T["text: Hello!"]
```

The language itself does not insist the bytes are valid text. A string can hold any bytes, including `\x00` or a JPEG header. But **string literals** in source code are always UTF-8, because Go source files are UTF-8, and all the standard library text functions assume UTF-8.

### Bytes, runes and UTF-8

Early computers used **ASCII**, one byte per character, 128 symbols. **Unicode** assigns a number, called a **code point**, to every character in every writing system, for example `A` is U+0041 and the euro sign is U+20AC. **UTF-8** is the encoding that stores each code point in 1 to 4 bytes: ASCII stays one byte, so ASCII text is valid UTF-8, while other characters take more.

Go has two vocabulary words you must know:

| Term | Go type | Meaning |
| --- | --- | --- |
| **byte** | `byte` (alias of `uint8`) | one 8-bit unit of the encoded data |
| **rune** | `rune` (alias of `int32`) | one Unicode code point |

So the string `"héllo"` has 5 runes but 6 bytes, because `é` (U+00E9) needs two bytes in UTF-8 (`C3 A9`).

```mermaid
flowchart LR
  R1["rune h"] --> B1["68"]
  R2["rune é"] --> B2["C3 A9"]
  R3["rune l"] --> B3["6C"]
  R4["rune l"] --> B4["6C"]
  R5["rune o"] --> B5["6F"]
```

A **grapheme cluster** (what a human calls "one character") can even be several runes: a flag emoji is two code points, and `e` plus a combining accent is two. Go's standard library does not segment graphemes; for that you need a third-party package such as `golang.org/x/text`. For most programs, counting runes is close enough.

### Indexing, slicing and len

| Expression | Result | Notes |
| --- | --- | --- |
| `len(s)` | number of **bytes** | O(1) |
| `s[i]` | the i-th **byte** (`byte`) | not a character |
| `s[a:b]` | substring by **byte** offsets | cheap: shares memory, no copy |
| `utf8.RuneCountInString(s)` | number of runes | O(n) |
| `len([]rune(s))` | number of runes | allocates, prefer `utf8` |

Slicing at a byte offset in the middle of a multi-byte rune produces invalid UTF-8. Go does not stop you; it is your job to cut on rune boundaries.

### Iterating: bytes vs runes

A plain `for i := 0; i < len(s); i++` loop walks **bytes**. A `for range` loop over a string walks **runes**: `i` is the byte offset where the rune starts, and `r` is the decoded `rune`. Invalid UTF-8 yields the replacement character `utf8.RuneError` (U+FFFD) with width 1.

### Converting between string, []byte and []rune

| Conversion | What happens |
| --- | --- |
| `[]byte(s)` | copies the bytes into a new mutable slice |
| `string(b)` | copies the bytes into a new immutable string |
| `[]rune(s)` | decodes the string into a slice of code points |
| `string(rs)` | encodes the runes back into UTF-8 |
| `string(r)` where `r` is a `rune` | the UTF-8 encoding of that single code point |

The copies matter for performance: converting back and forth in a hot loop allocates. The compiler removes some copies when it can prove they are not observable (for example in `for range []byte(s)` or map lookups like `m[string(b)]`).

### The standard library tour

**`strings`** (all functions work on UTF-8 text and never modify their input):

- Searching: `Contains`, `ContainsRune`, `ContainsAny`, `HasPrefix`, `HasSuffix`, `Index`, `LastIndex`, `Count`.
- Splitting and joining: `Split`, `SplitN`, `Fields` (splits on any whitespace run), `Join`, `Cut` (split once around a separator, added in Go 1.18).
- Editing: `Replace`, `ReplaceAll`, `TrimSpace`, `Trim`, `TrimPrefix`, `TrimSuffix`, `ToUpper`, `ToLower`, `Title` (deprecated), `Repeat`, `Map`.
- Comparing: `==` and `<` compare bytes; `EqualFold` compares ignoring case using Unicode folding.
- Iterating (Go 1.24 and later): `Lines`, `SplitSeq`, `FieldsSeq` return iterators that avoid allocating a whole slice.

**`unicode`** classifies single runes: `unicode.IsLetter`, `IsDigit`, `IsSpace`, `IsUpper`, `ToUpper`. **`unicode/utf8`** works with the encoding: `RuneCountInString`, `DecodeRuneInString`, `DecodeLastRuneInString`, `EncodeRune`, `ValidString`, `RuneLen`.

**`strconv`** converts between strings and basic types: `Itoa`, `Atoi`, `ParseInt`, `ParseFloat`, `ParseBool`, `FormatInt`, `Quote`.

### strings.Builder

Because strings are immutable, `s += "x"` in a loop copies the whole string every time, giving O(n^2) work. **`strings.Builder`** keeps a growing `[]byte` internally and hands it over as a string at the end without copying. Call `Grow(n)` first if you know the final size, and never copy a non-zero Builder (it panics on use after copy).

## Explained simply

Imagine a string is a printed ribbon of numbered beads. Each bead is a byte with a value between 0 and 255. English letters fit on a single bead, but a letter like `é` or a symbol like the euro sign needs two or three beads that must stay together to mean anything.

Asking `len` counts beads, not letters. Asking for `s[3]` hands you bead number 3, which might be half of a letter. Using `range` is like asking an assistant who reads the ribbon, groups the beads into letters, and tells you "a letter starts at bead 1, it is é; the next starts at bead 3, it is l". The ribbon is glued: you cannot swap a bead; to change it you print a new ribbon.

A **rune** is simply the number of the letter in the Unicode catalogue. Converting a string to `[]rune` re-prints the ribbon with one fixed-size slot (4 bytes) per letter, which makes indexing by letter easy but uses up to four times the memory.

## Example

### Example 1: bytes vs runes

```go
package main

import (
	"fmt"
	"unicode/utf8"
)

func main() {
	s := "héllo, 世界" // é takes 2 bytes; each Chinese character takes 3

	fmt.Println("bytes:", len(s))                    // counts bytes
	fmt.Println("runes:", utf8.RuneCountInString(s)) // counts code points
	fmt.Printf("s[1] = %d (0x%X)\n", s[1], s[1])    // first byte of é, not a letter

	// range decodes runes; i is the BYTE offset where each rune starts
	for i, r := range s {
		fmt.Printf("%2d %c U+%04X (%d bytes)\n", i, r, r, utf8.RuneLen(r))
	}

	// converting to []rune lets us index by character
	rs := []rune(s)
	fmt.Println(string(rs[1]), string(rs[len(rs)-1])) // é 界

	// safe reverse: reverse runes, not bytes
	for i, j := 0, len(rs)-1; i < j; i, j = i+1, j-1 {
		rs[i], rs[j] = rs[j], rs[i]
	}
	fmt.Println(string(rs))
}
```

Expected output:

```text
bytes: 14
runes: 9
s[1] = 195 (0xC3)
 0 h U+0068 (1 bytes)
 1 é U+00E9 (2 bytes)
 3 l U+006C (1 bytes)
 4 l U+006C (1 bytes)
 5 o U+006F (1 bytes)
 6 , U+002C (1 bytes)
 7   U+0020 (1 bytes)
 8 世 U+4E16 (3 bytes)
11 界 U+754C (3 bytes)
é 界
界世 ,olléh
```

Notice the byte offsets jump from 1 to 3 after `é`. Byte count: 1+2+1+1+1+1+1+3+3 = 14.

### Example 2: the strings, unicode and Builder toolkit

```go
package main

import (
	"fmt"
	"strings"
	"unicode"
)

// wordFreq counts case-insensitive words, ignoring punctuation.
func wordFreq(text string) map[string]int {
	// FieldsFunc splits on every rune where the function returns true
	words := strings.FieldsFunc(text, func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	})
	freq := make(map[string]int)
	for _, w := range words {
		freq[strings.ToLower(w)]++
	}
	return freq
}

func main() {
	text := "Go is fun. Go is fast, and GO is simple!"
	f := wordFreq(text)
	fmt.Println(f["go"], f["is"], f["fun"]) // 3 3 1

	// Cut splits around the first separator, with an ok flag
	key, val, ok := strings.Cut("name=Gopher", "=")
	fmt.Println(key, val, ok)

	// EqualFold compares ignoring case using Unicode folding
	fmt.Println(strings.EqualFold("Straße", "STRASSE"), strings.EqualFold("Go", "GO"))

	// Builder: O(n) concatenation instead of O(n^2) with +=
	var sb strings.Builder
	sb.Grow(32) // optional hint to avoid regrowth
	for i := 1; i <= 5; i++ {
		fmt.Fprintf(&sb, "%d,", i) // Builder implements io.Writer
	}
	out := strings.TrimSuffix(sb.String(), ",")
	fmt.Println(out)

	// Fields splits on runs of whitespace; Split keeps empty pieces
	fmt.Printf("%q\n", strings.Fields("  a   b  c "))
	fmt.Printf("%q\n", strings.Split("a,,b", ","))
}
```

Expected output:

```text
3 3 1
name Gopher true
false true
1,2,3,4,5
["a" "b" "c"]
["a" "" "b"]
```

`EqualFold("Straße", "STRASSE")` is `false` because it uses simple case folding (one rune to one rune), not full folding where `ß` becomes `ss`.

### Example 3: converting numbers and strings with strconv

```go
package main

import (
	"fmt"
	"strconv"
)

func main() {
	// number -> string
	fmt.Println(strconv.Itoa(65))                 // "65"
	fmt.Println(strconv.FormatInt(255, 2))        // binary: 11111111
	fmt.Println(strconv.FormatFloat(3.14159, 'f', 2, 64)) // 3.14

	// string -> number: always check the error
	n, err := strconv.Atoi("42")
	fmt.Println(n, err)

	_, err = strconv.Atoi("42abc")
	fmt.Println(err) // strconv.Atoi: parsing "42abc": invalid syntax

	// ParseInt with base 0 understands 0x, 0o, 0b prefixes; bitSize limits range
	v, err := strconv.ParseInt("0xFF", 0, 64)
	fmt.Println(v, err)

	_, err = strconv.ParseInt("300", 10, 8) // does not fit in int8
	fmt.Println(err)

	// The trap: string(int) converts to a RUNE, not to digits
	fmt.Println(string(rune(65))) // "A" (go vet warns about string(int))

	// Numeric conversions between types truncate or wrap, silently
	big := 300
	fmt.Println(int8(big), uint8(big)) // 44 44
	f := 3.99
	fmt.Println(int(f)) // 3: truncates toward zero

	// Quote for debugging output with escapes
	fmt.Println(strconv.Quote("tab\there é"))
}
```

Expected output:

```text
65
11111111
3.14
42 <nil>
strconv.Atoi: parsing "42abc": invalid syntax
255 <nil>
strconv.ParseInt: parsing "300": value out of range
A
44 44
3
"tab\there é"
```

## Pitfalls

- **Using `len(s)` as a character count.** It counts bytes, so `"é"` has length 2. Use `utf8.RuneCountInString(s)` when you need code points, and remember that even runes are not always what users perceive as characters.
- **Slicing or indexing in the middle of a rune.** `s[:n]` for a truncation limit can cut a multi-byte rune in half and produce invalid UTF-8. Truncate by converting to `[]rune`, or walk with `range` and keep the last valid byte offset.
- **`string(i)` for an integer.** It yields the Unicode character with that code, so `string(65)` is `"A"`, not `"65"`. Use `strconv.Itoa(i)` or `fmt.Sprint(i)`. Since Go 1.15 `go vet` flags `string(int)` conversions; do not ignore that warning.
- **Concatenating with `+=` in a loop.** Each iteration copies the whole string. Use `strings.Builder`, or `strings.Join` when you already have a slice of parts.
- **Ignoring errors from `strconv`.** `Atoi("")` and `Atoi(" 12")` fail; whitespace is not trimmed. Always check `err`, and `strings.TrimSpace` the input first if appropriate.
- **Assuming numeric conversions are checked.** `int8(300)` and `uint(-1)` for variables silently wrap, and float to int truncates. Validate ranges yourself, or use `ParseInt` with a `bitSize`.
- **Copying a `strings.Builder` after use.** It records its own address and panics if copied then written to. Pass `*strings.Builder` or keep it in a struct by pointer.

> **Note:** Comparing strings with `==` is a byte comparison, so `"é"` written as one rune (U+00E9) and as `e` plus a combining accent (U+0065 U+0301) look identical but are not equal. If you compare user input from different sources, normalise it first with `golang.org/x/text/unicode/norm`.

## Revision questions

<details>
<summary>What does len("héllo") return, and why?</summary>

It returns 6, because `len` counts bytes and `é` is encoded in UTF-8 as two bytes (`C3 A9`). The string has 5 runes, which you get with `utf8.RuneCountInString`.

</details>

<details>
<summary>What is the difference between byte and rune, and what does for i, r := range s give you?</summary>

A `byte` is an alias of `uint8`, one unit of encoded data; a `rune` is an alias of `int32`, one Unicode code point. A range loop over a string decodes UTF-8: `i` is the byte offset where each rune starts and `r` is the decoded rune, with invalid bytes yielding U+FFFD.

</details>

<details>
<summary>Why is building a string with += in a loop slow, and what should you use instead?</summary>

Strings are immutable, so each `+=` allocates a new string and copies all previous content, which is O(n^2) overall. Use `strings.Builder` (optionally with `Grow`), or collect pieces in a slice and call `strings.Join`.

</details>

<details>
<summary>What does string(65) produce and how do you get "65"?</summary>

A conversion from an integer to string yields the UTF-8 encoding of that code point, so `string(65)` is `"A"`. To get the digits use `strconv.Itoa(65)` or `fmt.Sprint(65)`; `go vet` warns about the misleading conversion.

</details>

<details>
<summary>How would you safely reverse or truncate a string containing non-ASCII text?</summary>

Convert to `[]rune`, operate on the runes, then convert back with `string(rs)`. Reversing or cutting the raw bytes can split multi-byte characters and produce invalid UTF-8. For user-visible characters with combining marks you would need grapheme segmentation from a package such as `golang.org/x/text`.

</details>

## Related

- [[go-syntax-and-types]] for the numeric types and conversion rules used here
- [[slices-maps]] because strings, `[]byte` and `[]rune` share slicing ideas
- [[interfaces]] for `io.Writer`, which `strings.Builder` implements
- [[error-handling-go]] for handling the errors that `strconv` returns
- [[testing-go]] for testing string functions with table-driven tests
- [[profiling-go]] for finding string allocation hot spots
