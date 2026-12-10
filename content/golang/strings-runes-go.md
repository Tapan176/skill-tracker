---
title: "Strings, bytes and runes"
summary: "How Go strings really work: immutable byte sequences holding UTF-8, bytes vs runes, ranging over text, the strings, strconv, unicode and utf8 packages, strings.Builder, and converting between numbers and strings without the classic string(int) trap."
parent: go-basics
order: 35
level: beginner
tags: [golang, strings, unicode, utf8]
updated: 2026-12-09
sources:
  - https://go.dev/blog/strings
  - https://go.dev/ref/spec#String_types
  - https://pkg.go.dev/strings
  - https://pkg.go.dev/strconv
  - https://pkg.go.dev/unicode/utf8
---

## TL;DR

A Go `string` is an **immutable** sequence of **bytes**, and by convention those bytes hold **UTF-8** encoded text. `len(s)` counts bytes, not characters; a **rune** (`int32`) is one Unicode code point, and `for i, r := range s` decodes runes for you. Use the `strings` package for searching and editing, `strconv` to convert to and from numbers, `utf8` to count or decode runes, and `strings.Builder` to build large strings efficiently. Never write `string(65)` to turn a number into digits: use `strconv.Itoa`.

## Explained simply

### The problem, before any jargon

Computers store everything as numbers. To store text, every character has to be turned into numbers in an agreed way. In the early days that was easy: English letters, digits and punctuation fit in 128 symbols, so one **byte** (a number from 0 to 255) per character was plenty. Ask "how long is this word?" and the number of bytes was the number of letters.

Then software had to handle `é`, `ß`, `世`, emoji and every other writing system. There are far more than 256 characters, so many of them now need *several* bytes each. Suddenly "length", "the third character" and "reverse this word" mean different things depending on whether you count bytes or characters. Go makes the difference explicit, and most string bugs in Go come from mixing the two up.

### The picture to keep in your head

Imagine a string as a **ribbon of beads**.

- Each bead is a **byte**. A Go `string` is that ribbon: a read-only sequence of bytes plus its length.
- **Unicode** is a giant catalogue that gives every character a number, called a **code point**. `A` is U+0041 (65), `é` is U+00E9 (233), `世` is U+4E16.
- **UTF-8** is the rule for turning a catalogue number into beads: 1 bead for plain English characters, 2 for letters like `é`, 3 for characters like `世`, up to 4 for emoji. Go source code and string literals are UTF-8.
- A **rune** is Go's name for one catalogue number. It is just an `int32`. So a rune is a *character's number*; a byte is *one bead of its encoding*.
- The ribbon is **glued** (**immutable**): you cannot swap a bead in place. "Changing" a string always makes a new ribbon.

Now the key operations in this picture:

- `len(s)` counts **beads**, not letters.
- `s[i]` hands you **bead number i**, which might be half a letter.
- `for i, r := range s` is an assistant who reads the ribbon, groups beads into letters, and tells you "a letter starts at bead `i`, and it is `r`".

Where the picture stops: even one "letter" as a human sees it can be several runes (a flag emoji is two code points). Go's standard library counts runes, not those human-level characters (called **grapheme clusters**); for most programs runes are close enough.

### Step by step: taking apart `"héllo"`

Start with `s := "héllo"`. Five letters. Here are its beads in hexadecimal (base 16, the usual way to show bytes):

| Byte index | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Byte (hex) | 68 | C3 | A9 | 6C | 6C | 6F |
| Belongs to | h | é | é | l | l | o |

1. **`len(s)`** is **6**, because `é` takes two bytes (`C3 A9`).
2. **`utf8.RuneCountInString(s)`** is **5**: it walks the bytes and counts how many characters they decode into.
3. **`s[1]`** is **195** (hex `C3`), the first half of `é`. It is a `byte`, not a letter, and printing it as a character would show nonsense.
4. **`s[0:2]`** slices bytes 0 and 1: `h` plus half of `é`. That is invalid UTF-8, and Go does not stop you.
5. **`for i, r := range s`** decodes as it goes:

| Loop turn | `i` (byte where it starts) | `r` (rune) | Bytes used |
| --- | --- | --- | --- |
| 1 | 0 | h (U+0068) | 1 |
| 2 | 1 | é (U+00E9) | 2 |
| 3 | 3 | l (U+006C) | 1 |
| 4 | 4 | l (U+006C) | 1 |
| 5 | 5 | o (U+006F) | 1 |

   Notice `i` jumps from 1 to 3: it is a **byte offset**, not a letter number.
6. **Reversing.** Reverse the 6 bytes and you get `6F 6C 6C A9 C3 68`. The pair for `é` is now backwards (`A9 C3`), which is not valid UTF-8, so it prints as garbage. Convert to runes first, `rs := []rune(s)`, reverse the 5 runes, then `string(rs)` gives `olléh` correctly.

The same applies to `"héllo, 世界"` in this topic's example: 9 runes but 14 bytes, because each of the two Chinese characters takes 3 bytes.

### The conversions in one sentence each

- `[]byte(s)` copies the beads into a slice you *can* change.
- `string(b)` copies a byte slice back into a new, glued string.
- `[]rune(s)` decodes into one 4-byte slot per character, so you can index by character, at up to four times the memory.
- `string(r)` for a single rune gives that character's UTF-8 beads.
- `strconv.Itoa(65)` gives the text `"65"`. By contrast, `string(rune(65))` gives `"A"`, because it treats 65 as a catalogue number. Writing `string(65)` to get digits is a classic mistake, and `go vet` warns about it.

### Why building strings in a loop needs care

Since a string cannot change, `s += "x"` makes a fresh copy of the whole string every time. In a loop of n steps that copies roughly 1 + 2 + ... + n characters, which grows like n squared. **`strings.Builder`** keeps one growing byte buffer and turns it into a string once at the end. For 5 numbers it hardly matters; for 100,000 lines it is the difference between instant and slow.

### The toolkit at a glance

- **`strings`**: search (`Contains`, `Index`, `HasPrefix`), split (`Split`, `Fields`, `Cut`), edit (`TrimSpace`, `ReplaceAll`, `ToLower`), compare ignoring case (`EqualFold`). None of them change the input; they return new strings.
- **`unicode`**: questions about one rune, such as `IsLetter`, `IsDigit`, `IsSpace`.
- **`unicode/utf8`**: questions about the encoding, such as `RuneCountInString`, `RuneLen`, `ValidString`.
- **`strconv`**: text to numbers and back (`Atoi`, `ParseInt`, `ParseFloat`, `Itoa`, `FormatFloat`); always check the error when parsing.

### How to spot it

- A "length" check on user names or messages that rejects `José` too early: someone used `len` where they meant runes.
- `s[i]` inside a loop over text that may contain non-English letters: probably should be `for range`.
- Garbled characters after truncating or reversing text: bytes were cut in the middle of a rune.
- `string(n)` with an integer `n`: almost always meant `strconv.Itoa(n)`.
- `+=` on a string inside a big loop: switch to `strings.Builder`.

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
