---
title: "Reflection with the reflect package"
summary: "How Go programs inspect and modify values at run time: reflect.Type and reflect.Value, Kind, struct tags, settability, calling methods, how encoding/json uses reflection under the hood, the performance cost, and when to prefer generics or interfaces."
parent: structs-methods
order: 30
level: advanced
tags: [golang, reflection, struct-tags, json]
updated: 2026-12-09
sources:
  - https://go.dev/blog/laws-of-reflection
  - https://pkg.go.dev/reflect
  - https://go.dev/ref/spec#Struct_types
  - https://pkg.go.dev/encoding/json
  - https://go.dev/doc/go1.22
---

## TL;DR

**Reflection** lets a program examine its own types and values at run time. The `reflect` package gives you `reflect.TypeOf` (what is this?) and `reflect.ValueOf` (what does it hold, and can I change it?), plus the **Kind** of a value (struct, slice, int...) and the **struct tags** attached to fields. It powers `encoding/json`, `database/sql` scanning, validators and ORMs, but it is slower than ordinary code, bypasses compile-time type checking and can panic. Reach for it in generic infrastructure code; otherwise prefer plain code, interfaces or generics.

## Explained simply

### The problem, before any jargon

Go checks types when you compile. If a function takes a `User`, the compiler knows exactly which fields a `User` has, and you write `u.Name` directly. That is fast and safe.

But some code has to work with types it has never seen. `json.Marshal` must turn *your* struct into JSON, even though it was written years before your struct existed. A database library must fill *any* struct from a row. A validator must check *any* struct's fields. These functions accept `any` (a value of any type at all), and then they need a way to ask, while the program runs: "what type is this, what fields does it have, what is in them, and can I change them?"

**Reflection** is that way. The `reflect` package lets a running program look at its own types and values.

### The picture to keep in your head

Imagine a parcel arriving in a sealed box labelled only "something". That box is a value of type `any`. Inside every such box Go keeps two things: the **dynamic type** (what kind of thing is inside) and the **dynamic value** (the thing itself).

- `reflect.TypeOf(x)` is the **X-ray**. It returns a `reflect.Type` that tells you the item's name (`Server`), its category, and for a struct, its fields and their types. It does not let you touch anything.
- `reflect.ValueOf(x)` is your **hand inside the box**. It returns a `reflect.Value` that lets you read the actual data, and sometimes change it.
- The **Kind** is the broad category printed on the X-ray: struct, slice, map, int, string, pointer and so on. Two different named types can share a Kind: `type Celsius float64` has the name `Celsius` but the Kind `float64`.
- **Struct tags** are sticky labels the maker wrote on each part, such as `` `json:"host"` ``. The compiler ignores them; libraries read them with `field.Tag.Get("json")`.
- **Settable** means you were handed the real item, not a photograph of it. When you pass `x` to `ValueOf`, Go hands over a copy (a photo), so changing it would achieve nothing, and reflection refuses with a panic. Pass a pointer `&x` and step through it with `Elem()` and you are holding the real thing.

Where the analogy breaks: an X-ray cannot see some parts at all. Fields whose names start with a lowercase letter (**unexported** fields) are private to their package, so reflection from outside can see they exist but cannot read or change them.

### Step by step: inspecting and changing a struct

Take this type and value:

```go
type Server struct {
	Host string `json:"host" env:"APP_HOST"`
	Port int    `json:"port,omitempty"`
	tags []string
}
s := Server{Host: "localhost", Port: 8080}
```

1. **X-ray it.** `t := reflect.TypeOf(s)`. `t.Name()` is `"Server"`, `t.Kind()` is `struct`, and `t.NumField()` is `3`.
2. **Walk the fields.** Loop `i` from 0 to 2 and call `t.Field(i)`:

| i | Field name | Field type | `Tag.Get("json")` | Exported? |
| --- | --- | --- | --- | --- |
| 0 | Host | string | `host` | yes |
| 1 | Port | int | `port,omitempty` | yes |
| 2 | tags | []string | (none) | no, skip it |

3. **Read the values.** `v := reflect.ValueOf(s)`. `v.Field(0).Interface()` gives `"localhost"`. `v.Field(1).Int()` gives `8080`. Calling `v.Field(1).String()` would not panic but would print a placeholder like `<int Value>`, and calling `.Int()` on the `Host` field would panic: always check `Kind()` before picking an accessor.
4. **Try to change Port on the copy.** `v.Field(1).SetInt(9090)` panics with "unaddressable value", because `v` holds a photo of `s`.
5. **Change it properly.** `p := reflect.ValueOf(&s).Elem()` follows the pointer to the real struct. `p.Field(1).CanSet()` is `true`. `p.Field(1).SetInt(9090)` succeeds, and `s.Port` is now `9090`.
6. **Go back to normal Go.** `p.Interface()` returns an `any` holding the struct, which you can convert back with `p.Interface().(Server)`.

These six moves (TypeOf, walk fields, read, check settable, set via pointer, Interface) are the whole core of reflection. Everything else builds on them.

### How encoding/json uses exactly this

When you call `json.Marshal(user)`:

1. It X-rays the type once, walks the exported fields and reads each `json` tag to get the output name and options such as `omitempty` (skip if empty) or `-` (never include).
2. It saves that field list in a cache, so the slow discovery happens once per type, not once per call.
3. For each value it first checks whether the type has its own `MarshalJSON` method. If not, it switches on `Kind()`: write a number, a string, a list, or recurse into a nested struct.
4. `json.Unmarshal(data, &user)` needs a pointer for the same reason as step 5 above: it has to set fields on the real thing.

### What it costs

- **Speed.** Reading a field through reflection is typically 10 to 100 times slower than `s.Port`, especially if you look fields up by name every time. Caching field positions per type closes much of the gap.
- **Safety.** Mistakes the compiler would normally catch become panics at run time, and renaming a field in your editor will not update a string like `"Port"`.
- **Clarity.** Reflective code is harder to read and test.

So prefer simpler tools first: a **type switch** for a few known types, an **interface** with a method such as `Validate() error`, **generics** for containers and algorithms, or **code generation** when you want tag-driven convenience without the run-time cost.

### When you will meet this

- Writing struct tags (`json`, `db`, `validate`, `env`) and wondering how the library reads them.
- Debugging a panic like "reflect: call of reflect.Value.Int on string Value" or "using unaddressable value".
- A JSON field silently missing from output because its name starts with a lowercase letter.
- Writing a small config loader, validator or test helper that must handle any struct.
- Profiling a hot path and finding `reflect` calls near the top.

## Core idea

### Why reflection exists

Go is statically typed: the compiler knows every type. But some code must work on **any** type: print any value, encode any struct to JSON, fill any struct from a database row. Such functions take `any` (the empty interface, see [[interfaces]]) and need a way to look inside. Every interface value internally stores a pair, the **dynamic type** and the **dynamic value**. Reflection is the API that exposes that pair, which is the first of the "laws of reflection" in the official Go blog:

1. Reflection goes from interface value to reflection object (`TypeOf`, `ValueOf`).
2. Reflection goes from reflection object to interface value (`Value.Interface()`).
3. To modify a reflection object, the value must be settable.

```mermaid
flowchart LR
  X["any value x"] -->|"reflect.TypeOf"| T["reflect.Type<br/>name, kind, fields, methods"]
  X -->|"reflect.ValueOf"| V["reflect.Value<br/>the data itself"]
  V -->|"Interface()"| X
  V -->|"Elem() and Set()"| M["modify original"]
```

### Type, Value and Kind

`reflect.Type` describes a type: its name (`Name()`), package path, **Kind**, size, and for structs the fields, for functions the parameters, and so on. `reflect.Value` holds an actual value and lets you read or set it.

The **Kind** is the underlying category of a type, a small enumeration: `Bool`, `Int`, `Int8`..., `Uint`..., `Float64`, `String`, `Slice`, `Array`, `Map`, `Struct`, `Pointer`, `Interface`, `Func`, `Chan`, and a few more Two different types can share a Kind:

```go
type Celsius float64
// reflect.TypeOf(Celsius(1)).Name() == "Celsius"
// reflect.TypeOf(Celsius(1)).Kind() == reflect.Float64
```

Always switch on `Kind()` for structural logic, and on `Type` only when you need the identity of a named type.

| Task | API |
| --- | --- |
| type name and kind | `t.Name()`, `t.Kind()`, `t.String()` |
| number of struct fields | `t.NumField()`, `t.Field(i)` returns a `reflect.StructField` |
| field value | `v.Field(i)`, `v.FieldByName("Name")` |
| slice/array length and element | `v.Len()`, `v.Index(i)` |
| map keys and values | `v.MapKeys()`, `v.MapIndex(k)`, `v.MapRange()` |
| follow a pointer or interface | `v.Elem()` |
| convert to concrete number | `v.Int()`, `v.Uint()`, `v.Float()`, `v.String()`, `v.Bool()` |
| back to `any` | `v.Interface()` |
| type of a generic parameter (Go 1.22+) | `reflect.TypeFor[T]()` |

Calling the wrong accessor, such as `v.Int()` on a string, **panics**. Check `Kind()` first, and `v.IsValid()` before using a Value that may be the zero Value (for example from `ValueOf(nil)`).

### Struct tags

A **struct tag** is a string literal after a field that attaches metadata, conventionally a space-separated list of `key:"value"` pairs:

```go
type User struct {
	Name  string `json:"name" validate:"required"`
	Email string `json:"email,omitempty"`
	age   int    // unexported: reflection cannot read or set it
}
```

The compiler ignores tags; libraries read them with `field.Tag.Get("json")` or `field.Tag.Lookup("json")` (which tells you whether the key exists at all). `go vet` checks that tags are well formed.

### Setting values

Passing a value to `ValueOf` hands over a **copy**, so changing it would be pointless; reflection refuses with a panic. A Value is **settable** only if it is **addressable** and was not obtained through an unexported field. To change a variable, pass a pointer, then call `Elem()` to get the thing it points to:

```go
x := 3.4
v := reflect.ValueOf(&x).Elem() // v is addressable
v.SetFloat(7.1)                  // x is now 7.1
```

Check with `v.CanSet()`. Other setters: `SetInt`, `SetString`, `SetBool`, `Set(otherValue)` and `SetZero` (Go 1.20+). You can also create things: `reflect.New(t)` allocates a new zero value and returns a pointer to it, `reflect.MakeSlice`, `reflect.MakeMap`, `reflect.Append`, and `reflect.Zero(t)`.

### Methods and function calls

`v.NumMethod()` and `v.Method(i)` expose exported methods, and `v.MethodByName("Hello").Call([]reflect.Value{...})` invokes one dynamically. Function values can be called the same way. This is how template engines and RPC frameworks dispatch by name. It is slow and easy to get wrong: the argument count and types are checked only at run time.

### How encoding/json uses reflection

`json.Marshal(v)` receives `any`, so it must discover the shape at run time:

1. It calls `reflect.TypeOf` and builds, once per type, a list of **fields** from the struct's exported fields, reading each `json:"..."` tag for the name and options such as `omitempty`, `omitzero` (Go 1.24+) and `-`.
2. The field list and an encoder function for each type are **cached** in a `sync.Map`, so the expensive part runs once per type.
3. For each value it checks first for the `json.Marshaler` or `encoding.TextMarshaler` interface (fast, no reflection), otherwise it switches on `Kind()` to write numbers, strings, slices, maps or nested structs, recursing with `Value.Field(i)`.
4. `json.Unmarshal(data, &v)` needs a pointer so it can `Set` values; it allocates maps and slices with `reflect.MakeMap` and `reflect.MakeSlice` as it parses.

```mermaid
sequenceDiagram
  participant App
  participant JSON as json.Marshal
  participant Cache as type cache
  participant R as reflect
  App->>JSON: Marshal(user)
  JSON->>Cache: encoder for User?
  Cache-->>JSON: miss on first call
  JSON->>R: TypeOf, NumField, Tag.Get
  R-->>JSON: fields and names
  JSON->>Cache: store encoder
  JSON->>R: Field(i) of each value
  JSON-->>App: bytes
```

An experimental `encoding/json/v2` shipped behind `GOEXPERIMENT=jsonv2` in Go 1.25, with the same reflection basis but faster; check the release notes before relying on it.

### Costs and when to avoid it

Reflection costs you in four ways:

- **Speed.** Reading a field through reflection is typically 10 to 100 times slower than direct access, and `Call` allocates. `Value.Interface()` may allocate too.
- **Safety.** Mistakes become **run-time panics** instead of compile errors, and refactoring tools cannot see string-based names.
- **Clarity.** Reflective code is harder to read, test and reason about.
- **Optimisations.** The linker can eliminate unused methods to shrink binaries, but a program that uses `MethodByName` or similar forces it to keep them.

Alternatives to consider first: a **type switch** for a small fixed set of types, an **interface** with a method (`Validate() error`), **generics** (see [[generics-go]]) for container and algorithm code, and **code generation** (`go generate`, see [[go-tooling]]) when you want the convenience of tags without the run-time cost. When reflection is justified, do the expensive discovery once (cache the field list per type) and keep the hot path to direct accessors.

## Example

### Example 1: inspect any value

```go
package main

import (
	"fmt"
	"reflect"
)

type Celsius float64

type Server struct {
	Host string `json:"host" env:"APP_HOST"`
	Port int    `json:"port,omitempty"`
	tags []string
}

func describe(x any) {
	t, v := reflect.TypeOf(x), reflect.ValueOf(x)
	fmt.Printf("type=%s name=%q kind=%s\n", t, t.Name(), t.Kind())

	switch v.Kind() {
	case reflect.Struct:
		for i := 0; i < t.NumField(); i++ {
			f := t.Field(i)
			// only exported fields can be read with Interface()
			if !f.IsExported() {
				fmt.Printf("  %s (unexported, skipped)\n", f.Name)
				continue
			}
			env, _ := f.Tag.Lookup("env") // second return reports presence
			fmt.Printf("  %s %s = %v json=%q env=%q\n",
				f.Name, f.Type, v.Field(i).Interface(), f.Tag.Get("json"), env)
		}
	case reflect.Slice, reflect.Array:
		fmt.Printf("  len=%d first=%v\n", v.Len(), v.Index(0))
	case reflect.Map:
		for _, k := range v.MapKeys() {
			fmt.Printf("  %v => %v\n", k, v.MapIndex(k))
		}
	case reflect.Pointer:
		fmt.Printf("  points to %s\n", v.Elem().Type())
	}
}

func main() {
	describe(Celsius(21.5))                   // Name is Celsius, Kind is float64
	describe(Server{Host: "localhost", Port: 8080})
	describe([]int{7, 8, 9})
	describe(map[string]int{"a": 1})
	describe(&Server{})
}
```

Expected output:

```text
type=main.Celsius name="Celsius" kind=float64
type=main.Server name="Server" kind=struct
  Host string = localhost json="host" env="APP_HOST"
  Port int = 8080 json="port,omitempty" env=""
  tags (unexported, skipped)
type=[]int name="" kind=slice
  len=3 first=7
type=map[string]int name="" kind=map
  a => 1
type=*main.Server name="" kind=ptr
  points to main.Server
```

`Kind` prints as `ptr` for pointers, even though the constant is named `reflect.Pointer` since Go 1.18.

### Example 2: set values and call methods

```go
package main

import (
	"errors"
	"fmt"
	"reflect"
)

type Config struct {
	Name    string
	Retries int
	Debug   bool
}

func (c Config) Greet(who string) string { return "hello " + who + " from " + c.Name }

// setField sets a struct field by name using reflection.
func setField(obj any, name string, value any) error {
	v := reflect.ValueOf(obj)
	if v.Kind() != reflect.Pointer || v.Elem().Kind() != reflect.Struct {
		return errors.New("need a pointer to a struct") // a copy cannot be modified
	}
	f := v.Elem().FieldByName(name)
	if !f.IsValid() {
		return fmt.Errorf("no field %q", name)
	}
	if !f.CanSet() {
		return fmt.Errorf("field %q is not settable", name)
	}
	val := reflect.ValueOf(value)
	if !val.Type().AssignableTo(f.Type()) {
		return fmt.Errorf("cannot assign %s to %s", val.Type(), f.Type())
	}
	f.Set(val)
	return nil
}

func main() {
	c := Config{Name: "api"}
	fmt.Println(setField(&c, "Retries", 3))       // <nil>
	fmt.Println(setField(&c, "Debug", true))      // <nil>
	fmt.Println(setField(&c, "Retries", "three")) // type mismatch
	fmt.Println(setField(&c, "Nope", 1))          // unknown field
	fmt.Println(setField(c, "Retries", 1))        // passed by value
	fmt.Printf("%+v\n", c)

	// call a method by name
	m := reflect.ValueOf(c).MethodByName("Greet")
	out := m.Call([]reflect.Value{reflect.ValueOf("Gopher")})
	fmt.Println(out[0].String())

	// reflect.TypeFor (Go 1.22+) gets a Type without needing a value
	fmt.Println(reflect.TypeFor[Config](), reflect.TypeFor[error]().Kind())
}
```

Expected output:

```text
<nil>
<nil>
cannot assign string to int
no field "Nope"
need a pointer to a struct
{Name:api Retries:3 Debug:true}
hello Gopher from api
main.Config interface
```

### Example 3: a tiny validator using tags, and a benchmark of the cost

```go
// validate.go
package main

import (
	"fmt"
	"reflect"
	"strconv"
	"strings"
)

type Signup struct {
	Name string `validate:"required"`
	Age  int    `validate:"min=18"`
	Bio  string `validate:"max=10"`
}

func Validate(x any) []string {
	var problems []string
	v := reflect.ValueOf(x)
	t := v.Type()
	for i := 0; i < t.NumField(); i++ {
		rule, ok := t.Field(i).Tag.Lookup("validate")
		if !ok {
			continue
		}
		name, fv := t.Field(i).Name, v.Field(i)
		switch {
		case rule == "required" && fv.IsZero():
			problems = append(problems, name+" is required")
		case strings.HasPrefix(rule, "min="):
			n, _ := strconv.Atoi(strings.TrimPrefix(rule, "min="))
			if fv.Int() < int64(n) {
				problems = append(problems, fmt.Sprintf("%s must be >= %d", name, n))
			}
		case strings.HasPrefix(rule, "max="):
			n, _ := strconv.Atoi(strings.TrimPrefix(rule, "max="))
			if fv.Len() > n {
				problems = append(problems, fmt.Sprintf("%s longer than %d", name, n))
			}
		}
	}
	return problems
}

func main() {
	fmt.Println(Validate(Signup{Name: "Ann", Age: 30}))
	fmt.Println(Validate(Signup{Age: 12, Bio: "a very long biography"}))
}
```

```go
// validate_test.go: compare reflective and direct access
package main

import (
	"reflect"
	"testing"
)

var sink int64

func BenchmarkDirect(b *testing.B) {
	s := Signup{Age: 30}
	for i := 0; i < b.N; i++ {
		sink = int64(s.Age)
	}
}

func BenchmarkReflect(b *testing.B) {
	s := Signup{Age: 30}
	for i := 0; i < b.N; i++ {
		sink = reflect.ValueOf(s).FieldByName("Age").Int() // name lookup each time
	}
}
```

```bash
go run .                       # run the validator
go test -bench=. -benchmem     # compare costs
```

Expected output (benchmark numbers vary by machine, the ratio is the point):

```text
[]
[Name is required Age must be >= 18 Bio longer than 10]
BenchmarkDirect-8      1000000000     0.25 ns/op   0 B/op   0 allocs/op
BenchmarkReflect-8       20000000    60.00 ns/op   0 B/op   0 allocs/op
```

Direct access is typically two orders of magnitude faster. Caching the field index (`t.FieldByName` once, then `v.Field(idx)`) closes much of the gap, which is exactly what `encoding/json` does.

## Pitfalls

- **Modifying a copy.** `reflect.ValueOf(x).SetInt(1)` panics with "unaddressable value". Pass `&x` and use `.Elem()`, and check `CanSet()` first.
- **Touching unexported fields.** `v.Field(i).Interface()` or `Set` on a lowercase field panics because the package cannot expose it. Skip them with `StructField.IsExported()`.
- **Confusing Type with Kind.** `type Celsius float64` has Kind `float64` but a different Type. Switch on `Kind()` for structural handling, and handle named types (like `time.Time`) before the Kind switch.
- **Panics from wrong accessors.** `Int()` on a string, `Elem()` on a non-pointer, `NumField()` on a non-struct all panic. Check `Kind()` and `IsValid()` first, and consider a deferred recover at your API boundary (see [[panic-recover-defer]]).
- **Reflecting in hot paths.** Calling `FieldByName` or `MethodByName` per request is slow. Resolve field indexes once per type, cache them in a `sync.Map`, or generate code.
- **nil handling.** `reflect.ValueOf(nil)` returns the zero Value whose `Kind()` is `Invalid`, and a nil pointer's `Elem()` is invalid too. Test `IsNil()` for pointers, maps, slices and interfaces before dereferencing.
- **Using reflection when generics would do.** Writing `Map`, `Filter` or `Max` with reflect throws away type safety; use type parameters.

> **Note:** `reflect.DeepEqual(a, b)` is convenient in tests but treats a nil slice and an empty slice as different, compares unexported fields, and does not handle `time.Time` monotonic clocks the way `==` or `Equal` would. For tests prefer `slices.Equal`, `maps.Equal` or `go-cmp`.

## Revision questions

<details>
<summary>What are reflect.Type, reflect.Value and Kind, and how do they relate?</summary>

`reflect.Type` describes a type (name, fields, methods), `reflect.Value` holds a concrete value that you can read or set, and `Kind` is the underlying category such as `Struct`, `Slice` or `Int`. You obtain Type and Value from an `any` with `TypeOf` and `ValueOf`; both expose `Kind()`. Different named types can share a Kind.

</details>

<details>
<summary>Why does reflect.ValueOf(x).SetInt(5) panic, and how do you fix it?</summary>

`ValueOf` receives a copy of `x`, which is not addressable, so setting is refused. Pass a pointer, call `reflect.ValueOf(&x).Elem()` and verify `CanSet()` before calling `SetInt`.

</details>

<details>
<summary>How are struct tags defined and read?</summary>

A tag is a string after a field, by convention `key:"value"` pairs such as `json:"name,omitempty"`. The compiler ignores it; code reads it at run time with `reflect.Type.Field(i).Tag.Get("json")` or `Lookup`, which also reports whether the key exists.

</details>

<details>
<summary>How does encoding/json use reflection, and how does it keep it fast?</summary>

It inspects the value's type through `reflect`, builds the list of exported fields with their tag options, and chooses an encoder per Kind. The result is cached per type, so reflection discovery happens once; types implementing `json.Marshaler` skip reflection entirely.

</details>

<details>
<summary>What are the downsides of reflection and what do you use instead?</summary>

It is slower, loses compile-time type safety (errors become panics), is hard to read and can block dead-code elimination. Prefer type switches, interfaces with methods, generics, or code generation, and reserve reflection for infrastructure code that must handle arbitrary types.

</details>

## Related

- [[structs-methods]] for struct fields, tags and methods that reflection examines
- [[interfaces]] for the dynamic type and value pair behind `any`
- [[generics-go]] for type-safe alternatives to reflection
- [[panic-recover-defer]] for guarding reflective code against panics
- [[testing-go]] for benchmarks and `reflect.DeepEqual` in tests
- [[go-tooling]] for `go generate`, which can replace run-time reflection
