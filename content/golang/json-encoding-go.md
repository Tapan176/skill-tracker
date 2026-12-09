---
title: "JSON in Go with encoding/json"
summary: "Convert Go values to and from JSON: Marshal and Unmarshal, struct tags, omitempty, custom MarshalJSON, streaming with Decoder and Encoder, rejecting unknown fields, json.RawMessage, and the status of encoding/json/v2."
parent: http-servers-go
order: 20
level: intermediate
tags: [golang, json, backend]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/encoding/json
  - https://go.dev/blog/json
  - https://go.dev/blog/jsonv2-exp
  - https://pkg.go.dev/encoding/json#Decoder.DisallowUnknownFields
  - https://pkg.go.dev/encoding/json#RawMessage
---

## TL;DR

`encoding/json` turns Go values into JSON text (`json.Marshal`, **marshalling**) and back (`json.Unmarshal`, **unmarshalling**). Only **exported** struct fields are visible, and **struct tags** such as `` `json:"user_id,omitempty"` `` control names and omission. For HTTP bodies and files prefer the streaming `json.NewDecoder` and `json.NewEncoder`. Implement `MarshalJSON` or `UnmarshalJSON` for custom formats, and use `json.RawMessage` to delay decoding part of a document. A new `encoding/json/v2` exists; v1 stays supported.

## Explained simply

### The problem, before any jargon

Programs on different machines need to swap data, and they do not share memory. A browser, a phone app and your Go server can only send each other **text**. **JSON** is the text format almost every web API uses: it looks like `{"id": 7, "name": "Ada"}`. Inside your Go program, though, the same information lives in typed values such as a `User` struct. So you need a translator in two directions: Go value to JSON text, and JSON text back to a Go value. The standard library package `encoding/json` is that translator.

The translation is not trivial, because JSON has only a few types (object, array, string, number, true/false, null) while Go has many (`int`, `time.Time`, pointers, your own structs). Someone has to decide which JSON key matches which Go field and what to do with a missing or extra key.

### The picture to keep in your head

Think of shipping parcels with a label on each.

- Your struct is the **parcel**, with named compartments (fields).
- The JSON text is the **label** that describes the parcel's contents.
- **Marshalling** (`json.Marshal`) means writing the label from the parcel. **Unmarshalling** (`json.Unmarshal`) means unpacking a parcel by reading a label.
- A **struct tag** is a sticky note on a compartment, such as `` `json:"user_id"` ``. It says "on the label, call this compartment `user_id`". Adding `,omitempty` says "if this compartment is empty, leave its line off the label".
- Only **exported** fields (names starting with a capital letter) can be seen by the label printer. Lowercase fields are locked compartments: they are silently skipped. This is because the package works through **reflection**, which means inspecting types while the program runs, and Go only lets other packages touch exported names.

Where the analogy breaks: when reading a label, the package matches keys to compartments ignoring upper and lower case, so `"NAME"` still fills a field tagged `name`.

### Step by step: one round trip

```go
type User struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email,omitempty"`
	Pass  string `json:"-"`
	Nick  *string `json:"nick"`
}
u := User{ID: 7, Name: "Ada", Pass: "secret"}
b, _ := json.Marshal(u)
```

1. `Marshal` looks at each exported field of `u` in order.
2. `ID` is 7, tag says key `id`: writes `"id":7`.
3. `Name` is `"Ada"`: writes `"name":"Ada"`.
4. `Email` is empty and has `omitempty`: skipped.
5. `Pass` is tagged `-`: never written, so the password cannot leak.
6. `Nick` is a nil pointer, with no `omitempty`: written as `null`.
7. Result: `{"id":7,"name":"Ada","nick":null}`.

Going back:

```go
var back User
err := json.Unmarshal([]byte(`{"id": 9, "NAME": "Grace", "extra": true}`), &back)
```

1. You pass `&back`, a **pointer**, because `Unmarshal` must write into your variable. Passing a non-pointer returns an error.
2. Key `id` fills `ID` with 9.
3. Key `NAME` matches `name` ignoring case, so `Name` becomes `"Grace"`.
4. Key `extra` matches no field. By default it is **ignored** without any error.
5. Fields with no key in the text (`Email`, `Nick`) keep their zero values.

### Reading from a stream instead of a whole slice

`Marshal` and `Unmarshal` work on a complete `[]byte` that is already in memory. A web request body or a file is a stream (an `io.Reader`). For those, use `json.NewDecoder(r)` and `json.NewEncoder(w)`.

- `dec.Decode(&v)` reads **one** JSON value from the stream. Call it in a loop to read several values one after another, until it returns `io.EOF` (end of input).
- `enc.Encode(v)` writes one value followed by a newline.
- `dec.DisallowUnknownFields()` turns the "ignore extra keys" default into an error, which is usually what you want for an API.

The belt analogy: `Unmarshal` is a whole box delivered at once, a `Decoder` is a conveyor belt that hands you one label at a time.

### The few things that surprise people

- **Absent versus zero.** A plain `int` field cannot tell "the client sent 0" from "the client sent nothing". Use a pointer (`*int`): `nil` means missing or `null`, a non-nil pointer to 0 means explicitly zero. This matters for PATCH requests.
- **Numbers inside `any`.** If you decode into `any` (a value of unknown type), every JSON number becomes a `float64`, which loses precision for integers above 2^53. Decode into typed fields instead.
- **`omitempty` and times.** `omitempty` never omits a struct, so a zero `time.Time` is still written. Since Go 1.24 the tag option `omitzero` handles this.
- **Custom formats.** If a type needs its own text form (a duration written as `"1m30s"`), give it `MarshalJSON` and `UnmarshalJSON` methods, and the package will call them for you.
- **Delaying work.** `json.RawMessage` keeps a part of the document as unparsed bytes, so you can read a `type` field first and decode the `payload` afterwards.

### How you will use this

- Writing an HTTP handler: decode `r.Body` with a `Decoder`, wrap the body in `http.MaxBytesReader` to cap its size, and return `400 Bad Request` if decoding fails ([[http-servers-go]]).
- A field is missing from the output: check it is capitalised and that its tag is spelled `json:"..."` with no spaces around the colon.
- A date or ID looks wrong: check the field type and whether you are going through `any`.
- Front end gets `null` where it expected `[]`: a nil slice becomes `null`, an empty (non-nil) slice becomes `[]`.
- Errors such as `*json.SyntaxError` or `*json.UnmarshalTypeError` can be inspected with `errors.As` to build helpful messages ([[error-handling-go]]).

## Core idea

**JSON** (JavaScript Object Notation) is the text format almost every web API speaks. Go is statically typed, so the package needs a mapping between JSON types and Go types:

| JSON | Go (when you decode into `any`) | Go (typical target) |
| --- | --- | --- |
| object | `map[string]any` | struct, `map[string]T` |
| array | `[]any` | slice, array |
| string | `string` | `string`, `time.Time`, `[]byte` (base64) |
| number | `float64` | `int`, `int64`, `float64`, `json.Number` |
| true / false | `bool` | `bool` |
| null | `nil` | pointer, slice, map, interface set to nil |

The package uses **reflection** (inspecting types at run time), which is why it can only touch exported (capitalised) fields. A lowercase field is silently ignored.

### Marshal and Unmarshal

```go
func Marshal(v any) ([]byte, error)
func Unmarshal(data []byte, v any) error   // v must be a non-nil pointer
```

`Marshal` returns compact JSON. Use `json.MarshalIndent(v, "", "  ")` for human-readable output. `Unmarshal` fills the value `v` points to. Pass a pointer, otherwise you get an `*json.InvalidUnmarshalError`.

Matching is **case-insensitive** between JSON keys and field names or tags, so `{"NAME":"x"}` fills a field tagged `json:"name"`. This leniency surprises people; v2 makes matching case-sensitive by default.

### Struct tags

A **struct tag** is a string after the field type that libraries read via reflection. The `json` key controls encoding:

```go
type User struct {
	ID        int       `json:"id"`                  // rename the key
	Name      string    `json:"name"`
	Email     string    `json:"email,omitempty"`     // skip if empty
	Password  string    `json:"-"`                   // never encode or decode
	CreatedAt time.Time `json:"created_at"`
	Score     int       `json:"score,string"`        // encode the number as "42"
	Nickname  *string   `json:"nickname"`            // nil pointer encodes as null
	Internal  string    // no tag: key is "Internal"
}
```

Tag options after the comma:

- **`omitempty`** drops the field when its value is the zero-ish "empty" value: `false`, `0`, a nil pointer or interface, and any empty array, slice, map or string. It does **not** drop a zero `time.Time` or an empty struct, because a struct is never "empty" to this rule.
- **`omitzero`** (added in **Go 1.24**) drops the field when it is the Go zero value, or when its `IsZero() bool` method returns true. This finally works for `time.Time` and structs. You can combine `json:"t,omitempty,omitzero"`.
- **`string`** quotes numbers, booleans and strings, useful for APIs that send big integers as strings.
- **`-`** excludes the field; `json:"-,"` means a key literally named "-".

**Embedded structs** are flattened: their fields appear as if declared in the outer struct, unless you give the embedded field a tag, which turns it into a nested object.

### Pointers, null and "missing"

Plain values cannot tell "absent" from "zero". For partial updates (PATCH), use pointers: after unmarshalling, `nil` means the key was missing or `null`, while a non-nil pointer to `0` or `""` means it was explicitly set.

```go
type Patch struct {
	Name  *string `json:"name"`
	Admin *bool   `json:"admin"`
}
```

### Custom encoding: MarshalJSON and UnmarshalJSON

A type controls its own JSON by implementing:

```go
func (t T) MarshalJSON() ([]byte, error)       // value receiver works for values and pointers
func (t *T) UnmarshalJSON(data []byte) error   // pointer receiver, it mutates t
```

The bytes you return from `MarshalJSON` must be valid JSON, so remember to include quotes for strings. Alternatively implement `encoding.TextMarshaler` and `TextUnmarshaler` (`MarshalText`, `UnmarshalText`): the package then uses them for JSON strings and for **map keys**, which saves you hand-quoting.

### Streaming: Decoder and Encoder

`Marshal` and `Unmarshal` work on whole `[]byte` slices in memory. `json.NewDecoder(r io.Reader)` and `json.NewEncoder(w io.Writer)` work on streams, which fits HTTP bodies, files and logs:

- `dec.Decode(&v)` reads **one** JSON value from the stream. Calling it repeatedly reads concatenated values (like **NDJSON**, one object per line) until it returns `io.EOF`.
- `enc.Encode(v)` writes the value followed by a newline. `enc.SetIndent` pretty prints, and `enc.SetEscapeHTML(false)` stops `<`, `>` and `&` being written as `<` and friends.
- `dec.Token()` lets you walk a huge array element by element without loading it all.

### Unknown fields and strictness

By default unknown JSON keys are **ignored**, and trailing data after the first value is not noticed by a Decoder. For APIs you usually want stricter input:

- `dec.DisallowUnknownFields()` makes `Decode` fail with `json: unknown field "x"`.
- After decoding, call `dec.More()` or try a second `Decode` into `struct{}` and expect `io.EOF` to reject trailing garbage.
- Wrap the body in `http.MaxBytesReader` so a client cannot send gigabytes ([[http-servers-go]]).
- `dec.UseNumber()` decodes numbers into `json.Number` (a string) instead of `float64`, avoiding precision loss for integers above 2^53.

### json.RawMessage

`json.RawMessage` is a `[]byte` that holds JSON **unparsed**. It is useful when the shape depends on another field (a **discriminated union**) or when you want to forward a sub-document untouched:

```go
type Event struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"` // decode later, once Type is known
}
```

### Errors you will see

| Error | Meaning |
| --- | --- |
| `*json.SyntaxError` | Invalid JSON; has an `Offset` |
| `*json.UnmarshalTypeError` | Value does not fit the field type, e.g. a string into an `int`; has `Field` and `Offset` |
| `*json.InvalidUnmarshalError` | You passed a non-pointer |
| `*json.UnsupportedTypeError` | Marshalling a `chan`, `func` or complex number |
| `*http.MaxBytesError` | Body exceeded `MaxBytesReader` limit (Go 1.19+) |

Use `errors.As` to inspect them ([[error-handling-go]]) and turn them into a friendly `400 Bad Request`.

### What about encoding/json/v2?

The original package ("v1") has well-known quirks: case-insensitive matching, duplicate keys accepted, invalid UTF-8 tolerated, nil slices becoming `null`, and slow performance. The Go team designed **`encoding/json/v2`** and a lower-level **`encoding/json/jsontext`** package to fix these. The timeline as of December 2026:

- **Go 1.25 (Aug 2025)** and **Go 1.26**: experimental, enabled with `GOEXPERIMENT=jsonv2`. The experiment also made v1 run on the v2 engine.
- **Go 1.27 (Aug 2026)**: per the release notes, no longer an experiment. `encoding/json/v2` ships in the standard library, and the classic `encoding/json` API stays supported and backed by the v2 engine, with a `GOEXPERIMENT=nojsonv2` opt-out for the old implementation that is expected to go away later.

Notable v2 differences: tag option `omitzero` and `format:` options, case-sensitive field matching by default, errors on duplicate object keys, nil slices and maps encode as `[]` and `{}`, and options passed as arguments (`json.Marshal(v, opts...)`). You do **not** have to migrate: write v1 code, and check your Go version's release notes before relying on v2 specifics. If you were relying on the `jsonv2` experiment, test with and without it.

```mermaid
flowchart LR
  GV["Go value"] -->|"Marshal / Encode"| JT["JSON text"]
  JT -->|"Unmarshal / Decode"| GV
  GV -.-> MJ["MarshalJSON hook"]
  JT -.-> UJ["UnmarshalJSON hook"]
```

## Example

### 1. Struct tags, omitempty and omitzero

```go
package main

import (
	"encoding/json"
	"fmt"
	"time"
)

type User struct {
	ID       int       `json:"id"`
	Name     string    `json:"name"`
	Email    string    `json:"email,omitempty"`    // dropped when ""
	Password string    `json:"-"`                  // never serialised
	Joined   time.Time `json:"joined,omitzero"`    // omitzero needs Go 1.24+
	Tags     []string  `json:"tags,omitempty"`
	Nick     *string   `json:"nick"`               // nil -> null
}

func main() {
	u := User{ID: 7, Name: "Ada", Password: "secret"}
	b, err := json.Marshal(u)
	if err != nil {
		panic(err)
	}
	fmt.Println(string(b))

	var back User
	in := `{"id": 9, "NAME": "Grace", "email": "g@x.io", "extra": true}`
	if err := json.Unmarshal([]byte(in), &back); err != nil { // pass a pointer
		panic(err)
	}
	fmt.Printf("%+v\n", back) // "NAME" matched case-insensitively, "extra" ignored
}
```

Expected output:

```text
{"id":7,"name":"Ada","nick":null}
{ID:9 Name:Grace Email:g@x.io Password: Joined:0001-01-01 00:00:00 +0000 UTC Tags:[] Nick:<nil>}
```

### 2. Custom MarshalJSON, UnmarshalJSON and RawMessage

```go
package main

import (
	"encoding/json"
	"fmt"
	"time"
)

// Duration that reads and writes "1m30s" instead of nanoseconds.
type Dur time.Duration

func (d Dur) MarshalJSON() ([]byte, error) {
	return json.Marshal(time.Duration(d).String()) // reuse Marshal to get quotes right
}

func (d *Dur) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return err
	}
	v, err := time.ParseDuration(s)
	if err != nil {
		return fmt.Errorf("bad duration %q: %w", s, err)
	}
	*d = Dur(v)
	return nil
}

type Event struct {
	Type    string          `json:"type"`
	Timeout Dur             `json:"timeout"`
	Payload json.RawMessage `json:"payload"` // keep undecoded for now
}

type Click struct{ X, Y int }

func main() {
	in := `{"type":"click","timeout":"1m30s","payload":{"X":3,"Y":4}}`
	var e Event
	if err := json.Unmarshal([]byte(in), &e); err != nil {
		panic(err)
	}
	fmt.Println(e.Type, time.Duration(e.Timeout), string(e.Payload))

	switch e.Type { // now that we know the type, decode the payload
	case "click":
		var c Click
		_ = json.Unmarshal(e.Payload, &c)
		fmt.Printf("%+v\n", c)
	}

	out, _ := json.Marshal(e)
	fmt.Println(string(out))
}
```

Expected output:

```text
click 1m30s {"X":3,"Y":4}
{X:3 Y:4}
{"type":"click","timeout":"1m30s","payload":{"X":3,"Y":4}}
```

### 3. Streaming with a strict Decoder and an Encoder

```go
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
)

type Item struct {
	Name string `json:"name"`
	Qty  int    `json:"qty"`
}

func main() {
	// Two concatenated JSON values (NDJSON style) and one with an unknown key.
	stream := `{"name":"pen","qty":2}
{"name":"ink","qty":1}
{"name":"bad","qty":1,"colour":"red"}`

	dec := json.NewDecoder(strings.NewReader(stream))
	dec.DisallowUnknownFields() // reject keys not in Item

	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")

	for {
		var it Item
		err := dec.Decode(&it) // reads exactly one value per call
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			fmt.Println("error:", err)
			break
		}
		it.Qty *= 10
		_ = enc.Encode(it) // writes JSON plus a newline
	}
}
```

Expected output:

```text
{
  "name": "pen",
  "qty": 20
}
{
  "name": "ink",
  "qty": 10
}
error: json: unknown field "colour"
```

In an HTTP handler the same pattern reads `r.Body` (wrapped by `http.MaxBytesReader`) and writes to the `ResponseWriter` after setting `Content-Type: application/json`.

## Pitfalls

- **Lowercase fields vanish.** `name string` is never encoded or decoded. Capitalise it and add a tag. `go vet` flags some of these mistakes.
- **Forgetting the pointer in Unmarshal.** `json.Unmarshal(data, v)` with a non-pointer fails or does nothing useful. Always pass `&v`.
- **Numbers become float64 in `any`.** Large IDs lose precision above 2^53. Decode into typed fields, or call `dec.UseNumber()`.
- **`omitempty` on structs and times.** It never omits a struct. Use `omitzero` (Go 1.24+) or switch the field to a pointer.
- **Distinguishing absent from zero.** Plain fields cannot. Use pointers (`*int`) for optional input, or a custom `Optional[T]` type.
- **Silent acceptance of bad input.** Unknown keys and trailing data pass by default. Use `DisallowUnknownFields`, a size limit, and verify EOF afterwards.
- **Infinite recursion in MarshalJSON.** Calling `json.Marshal(t)` on the same type inside its own `MarshalJSON` loops forever. Convert to an alias type first: `type plain T; json.Marshal(plain(t))`.
- **Marshalling `map[any]` or channels.** Map keys must be strings, integers or `TextMarshaler`s. Functions and channels return an `UnsupportedTypeError`.

> **Note:** nil slices marshal to `null` in v1 but empty slices to `[]`. Front-end code often breaks on `null`, so initialise slices with `make([]T, 0)` when the API promises an array.

## Revision questions

<details>
<summary>Why does a struct field not appear in JSON output, and how do you control its key name?</summary>

Only exported (capitalised) fields are visible to `encoding/json`, because it uses reflection. Capitalise the field and add a struct tag such as `` `json:"user_id"` `` to set the key. `json:"-"` explicitly hides a field.

</details>

<details>
<summary>What is the difference between omitempty and omitzero?</summary>

`omitempty` omits false, 0, nil pointers and interfaces, and empty strings, slices, maps and arrays, but never structs, so a zero `time.Time` is still written. `omitzero` (Go 1.24) omits any field equal to its zero value or whose `IsZero()` method returns true, so it works for structs and times.

</details>

<details>
<summary>When would you use json.NewDecoder instead of json.Unmarshal?</summary>

When the data comes from an `io.Reader` such as an HTTP request body or a file, when you want to read several concatenated values, or when you need options like `DisallowUnknownFields` and `UseNumber`. `Unmarshal` suits JSON you already hold as a complete `[]byte`.

</details>

<details>
<summary>How do you reject unknown fields and trailing data in a request body?</summary>

Wrap the body with `http.MaxBytesReader`, call `dec.DisallowUnknownFields()`, decode into your struct, then attempt a second `dec.Decode(&struct{}{})` and require it to return `io.EOF`. Return `400 Bad Request` for any other result.

</details>

<details>
<summary>What is json.RawMessage for?</summary>

It stores a JSON fragment as unparsed bytes. Use it to delay decoding until another field reveals the type (a tagged union), or to pass a sub-document through without decoding and re-encoding it.

</details>

<details>
<summary>What is the status of encoding/json/v2?</summary>

It was experimental behind `GOEXPERIMENT=jsonv2` in Go 1.25 and 1.26, and per the Go 1.27 release notes it became a regular standard-library package alongside `encoding/json/jsontext`. The v1 `encoding/json` API remains supported, so migration is optional, but v2 has stricter defaults such as case-sensitive matching.

</details>

## Related

- [[http-servers-go]] for reading and writing JSON in handlers
- [[web-frameworks-go]] for framework helpers like `c.JSON` and `c.Bind`
- [[structs-methods]] for the structs and methods being encoded
- [[error-handling-go]] for inspecting `*json.SyntaxError` with `errors.As`
- [[backend/rest-api-design]] for designing JSON APIs
