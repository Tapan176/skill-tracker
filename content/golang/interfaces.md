---
title: "Interfaces"
summary: "Implicit interfaces as method sets, how an interface value stores a type and a value, the empty interface any, type assertions and type switches, the nil-interface trap, and why Go favours small interfaces like io.Reader."
parent: structs-methods
order: 10
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Interface_types
  - https://go.dev/tour/methods/9
  - https://go.dev/doc/effective_go#interfaces_and_types
  - https://go.dev/doc/faq#nil_error
  - https://go.dev/blog/laws-of-reflection
  - https://pkg.go.dev/io
---

## TL;DR

An **interface** is a type defined by a list of method signatures. Any type that has those methods **automatically** satisfies the interface; there is no `implements` keyword. An interface value holds two things: a concrete **type** and a **value** of that type, and it is `nil` only when both are empty. Use **type assertions** and **type switches** to get the concrete type back out. Keep interfaces small (often one method) and define them where they are used.

## Explained simply

### The problem, before any jargon

Say you write a function that saves a report. Today it writes to a file. Tomorrow someone wants it sent over the network, and in tests you want it kept in memory so you can check the text. Without help you would write three nearly identical functions, one per destination, and every new destination means another copy.

What the function really needs is not "a file" but "something I can write bytes to". If the language lets you say exactly that, one function works for every destination, including ones invented later. That is what a Go **interface** is: a description of *behaviour* ("has these methods") that many different types can fit. Using one piece of code with many types like this is called **polymorphism**.

### The picture to keep in your head

Think of a wall **socket**.

- The socket does not care whether you plug in a lamp, a kettle or a laptop charger. It only cares that the plug has the right shape. The socket is the **interface**: a list of method names and signatures, such as `Write(p []byte) (n int, err error)`. That exact one is `io.Writer` from the standard library.
- An appliance with the right plug is a **concrete type** (a real struct or other type with real code). If its set of methods (its **method set**) includes everything the interface lists, it **satisfies** the interface. Files, in-memory buffers and network connections all have that `Write` method, so they all fit `io.Writer`.
- Nobody registers the kettle with the socket maker. In Go, a type never writes "I implement Writer"; having the methods is enough. This is **implicit satisfaction**, and it means you can write an interface *after* the types exist, even for types in packages you cannot change.
- A socket with something plugged in is an **interface value**. It holds two things: *what kind* of appliance is plugged in (the **dynamic type**) and *the appliance itself* (the **dynamic value**). Calling a method looks up the plugged-in type's version and runs it (**dynamic dispatch**).
- Unplugging the device to ask "is this a kettle?" is a **type assertion**, written `x.(T)`.

Where the analogy helps with the famous trap: an interface value is `nil` only when *nothing at all* is plugged in. A plug with an empty cable attached (a typed pointer that happens to be `nil`) still counts as "something plugged in".

### Step by step: shapes and the totalling function

```go
type Shape interface {
	Area() float64
	Perimeter() float64
}
type Rect struct{ W, H float64 }
type Circle struct{ R float64 }
```

`Rect` and `Circle` each get `Area` and `Perimeter` methods. Neither mentions `Shape`. Then:

```go
shapes := []Shape{Rect{3, 4}, Circle{1}}
total := 0.0
for _, s := range shapes {
	total += s.Area()
}
```

Trace it:

| Step | `s` dynamic type | `s` dynamic value | Method actually run | `s.Area()` | `total` |
| --- | --- | --- | --- | --- | --- |
| start | | | | | 0 |
| 1 | `Rect` | `{3 4}` | `Rect.Area`: 3 * 4 | 12.00 | 12.00 |
| 2 | `Circle` | `{1}` | `Circle.Area`: pi * 1 * 1 | 3.14 | 15.14 |

1. Putting `Rect{3, 4}` into the slice wraps it in a `Shape` value: type `Rect`, value `{3 4}`. The compiler checked that `Rect` has both methods; if it did not, this line would not compile.
2. In the loop, `s.Area()` looks at the stored type, finds `Rect.Area`, and runs it.
3. Same for the circle, with `Circle.Area`.
4. The loop's code never names `Rect` or `Circle`. Add a `Triangle` with the two methods and it works unchanged.

One restriction: through `s` you can only call methods `Shape` lists. `Circle` might also have a `String` method, but `s.String()` will not compile, because the static type of `s` is `Shape`.

### Step by step: the nil trap

```go
type MyErr struct{}
func (*MyErr) Error() string { return "my error" }

func mayFail(fail bool) error {
	var e *MyErr        // a nil pointer of type *MyErr
	if fail { e = &MyErr{} }
	return e
}
```

Call `mayFail(false)`:

1. `e` is a `*MyErr` pointer whose value is `nil`.
2. `return e` converts it to the interface type `error`. The interface value now holds: type `*MyErr`, value `nil`.
3. The caller checks `err != nil`. An interface is nil only when **both** parts are nil. The type part is `*MyErr`, so the check says "not nil", and the caller treats success as a failure.

| Returned | Type part | Value part | `== nil`? |
| --- | --- | --- | --- |
| `return e` (e is nil `*MyErr`) | `*MyErr` | nil | false |
| `return nil` | nil | nil | true |

The fix is simple: on success, write `return nil` literally.

### Getting the concrete type back

Sometimes you need the real type out of an interface value.

- `v := x.(string)` says "I am sure this is a string". If it is not, the program **panics** (crashes).
- `v, ok := x.(string)` is the safe form: `ok` is false and `v` is the zero value if the guess was wrong.
- A **type switch**, `switch v := x.(type) { case int: ... case string: ... }`, tries several types in turn, and inside each case `v` has that case's type.

`any` (the same as `interface{}`) is the interface with no methods, so every type fits it. It is used for truly unknown data such as decoded JSON, but you give up compile-time checks and must assert your way back to real types.

### How the pieces fit in real code

- **Keep interfaces small.** One or two methods (`io.Reader`, `io.Writer`, `fmt.Stringer`) fit thousands of types; a 15-method interface usually fits one.
- **Accept interfaces, return concrete types.** A function takes the smallest behaviour it needs, which makes it easy to call and to test, and returns a real struct so callers get everything.
- **Define the interface where it is used.** An `OrderService` that only needs `Notify(to, msg string) error` declares that one-method interface itself. In tests you pass a tiny fake that records the messages; in production, a real email sender.

### How to spot it

- A function parameter typed as an interface (`io.Writer`, `error`, your own `Notifier`): any type with those methods can be passed.
- `var _ io.Writer = (*MyWriter)(nil)` near a type: a compile-time check that it really satisfies the interface.
- `if err != nil` behaving strangely: suspect a typed nil pointer returned as `error`.
- `x.(T)` or `switch x.(type)`: code recovering a concrete type from an interface value.
- `map[string]any` or `...any` parameters: data whose type is only known at run time.

## Core idea

### What problem interfaces solve

Suppose a function needs "something it can write bytes to". It could be a file, a network connection, an in-memory buffer or a gzip compressor. Instead of writing four versions, you describe the **behaviour** you need as an interface and accept anything that has it. This is **polymorphism**: one piece of code working with many concrete types.

```go
type Writer interface {
	Write(p []byte) (n int, err error)
}
```

That is `io.Writer` from the standard library. `*os.File`, `*bytes.Buffer`, `net.Conn`, `*gzip.Writer` and `http.ResponseWriter` all have a `Write` method with that signature, so they all **satisfy** `io.Writer`.

### Implicit satisfaction

In Java or C# a class must declare `implements Writer`. In Go, a type satisfies an interface **implicitly** if its **method set** (see [[structs-methods]]) includes every method in the interface, with exactly matching names and signatures. This has big consequences:

- You can define an interface **after** the types exist, even for types from other packages you cannot modify.
- Packages do not need to import each other just to declare a relationship.
- The idiom becomes "define the interface where it is **consumed**, not where the type is implemented".

You can ask the compiler to verify satisfaction with a **compile-time assertion**:

```go
var _ io.Writer = (*MyWriter)(nil) // fails to compile if *MyWriter lacks Write
```

```mermaid
classDiagram
  class Writer {
    <<interface>>
    Write(p)
  }
  class File
  class Buffer
  class Conn
  Writer <|.. File : "satisfies implicitly"
  Writer <|.. Buffer : "satisfies implicitly"
  Writer <|.. Conn : "satisfies implicitly"
```

### What an interface value really is

An **interface value** is a pair, sometimes drawn as two words in memory:

| Part | Holds | Example after `var w io.Writer = os.Stdout` |
| --- | --- | --- |
| **dynamic type** | the concrete type stored | `*os.File` |
| **dynamic value** | the value (or pointer to it) | the `*os.File` for stdout |

Calling `w.Write(...)` looks up `Write` for the dynamic type and calls it; this is **dynamic dispatch**. The static type of `w` is `io.Writer`, so you can only call methods the interface declares, even if the underlying value has more.

An interface value is `nil` **only when both parts are nil**. This leads to the most famous Go trap:

```go
func find() error {
	var e *MyErr = nil
	return e // interface holds (type=*MyErr, value=nil): NOT nil!
}
find() != nil // true
```

```mermaid
stateDiagram-v2
  [*] --> NilInterface: var err error
  NilInterface --> TypedNil: assign typed nil pointer
  NilInterface --> Holding: assign real pointer
  TypedNil --> Holding: assign real pointer
  NilInterface: type nil, value nil, err == nil
  TypedNil: type MyErr pointer, value nil, err != nil
  Holding: type MyErr pointer, value set, err != nil
```

The fix: return a literal `nil` for "no error", never a typed nil pointer stored in a variable.

### The empty interface and `any`

`interface{}` has **no methods**, so every type satisfies it. Since Go 1.18, `any` is a built-in **alias** for `interface{}`. It is used where values of truly unknown type flow through: `fmt.Println(a ...any)`, decoded JSON (`map[string]any`), and containers before generics existed.

`any` gives up static type safety: to do anything useful with the value you must get the concrete type back. With generics available (see [[generics-go]]), prefer type parameters for containers and algorithms, and reserve `any` for genuinely heterogeneous data.

### Type assertions

A **type assertion** `x.(T)` extracts the concrete value of type `T` from interface value `x`:

| Form | If `x` holds a `T` | If not |
| --- | --- | --- |
| `v := x.(T)` | `v` is the value | **panics** |
| `v, ok := x.(T)` | `v` is the value, `ok` true | `v` is zero, `ok` false |

`T` can also be an interface type, which asks "does the dynamic value **also** satisfy this other interface?" That is how code checks for optional capabilities, for example whether an `io.Writer` is also an `io.StringWriter`, or an error has an `Unwrap` method.

### Type switches

A **type switch** branches on the dynamic type:

```go
switch v := x.(type) {
case int:
	// v is an int here
case string, []byte:
	// v is still the interface type here (several types in one case)
case nil:
	// x was a nil interface
default:
	// v has the same type as x
}
```

### Common standard-library interfaces

| Interface | Method(s) | Used by |
| --- | --- | --- |
| `fmt.Stringer` | `String() string` | `fmt` prints values with it |
| `error` | `Error() string` | every error (see [[error-handling-go]]) |
| `io.Reader` | `Read(p []byte) (int, error)` | files, sockets, HTTP bodies, decompressors |
| `io.Writer` | `Write(p []byte) (int, error)` | files, buffers, hashes, HTTP responses |
| `io.Closer` | `Close() error` | anything holding a resource |
| `sort.Interface` | `Len`, `Less`, `Swap` | `sort.Sort` (older API; `slices.SortFunc` is simpler now) |
| `http.Handler` | `ServeHTTP(w, r)` | HTTP servers |

Interfaces can **embed** other interfaces to combine them: `io.ReadWriteCloser` is `Reader` + `Writer` + `Closer`.

### Design guidelines

- **Small interfaces.** "The bigger the interface, the weaker the abstraction" is a Go proverb. One-method interfaces like `io.Reader` have thousands of implementations; a 15-method interface has one.
- **Accept interfaces, return concrete types.** Functions take the smallest interface they need (easy to call and to test) and return concrete structs (callers get full functionality, and you can add methods later without breaking anyone).
- **Define interfaces at the consumer.** The package that *uses* a dependency declares the narrow interface it needs. This makes **mocking** in tests trivial: write a tiny fake type with the same methods.
- **Do not create an interface for a single implementation "just in case".** Introduce it when a second implementation or a test needs it.
- Name one-method interfaces with **-er**: `Reader`, `Formatter`, `Notifier`.

## Example

### 1. Implicit interfaces and polymorphism

```go
package main

import (
	"fmt"
	"math"
)

type Shape interface {
	Area() float64
	Perimeter() float64
}

type Rect struct{ W, H float64 }
type Circle struct{ R float64 }

// Neither type mentions Shape; having the methods is enough.
func (r Rect) Area() float64        { return r.W * r.H }
func (r Rect) Perimeter() float64   { return 2 * (r.W + r.H) }
func (c Circle) Area() float64      { return math.Pi * c.R * c.R }
func (c Circle) Perimeter() float64 { return 2 * math.Pi * c.R }

// String satisfies fmt.Stringer, so fmt uses it automatically.
func (c Circle) String() string { return fmt.Sprintf("Circle(r=%g)", c.R) }

var _ Shape = Rect{} // compile-time check

func totalArea(shapes ...Shape) float64 {
	sum := 0.0
	for _, s := range shapes {
		sum += s.Area() // dynamic dispatch
	}
	return sum
}

func main() {
	shapes := []Shape{Rect{3, 4}, Circle{1}}
	for _, s := range shapes {
		fmt.Printf("%v area=%.2f perim=%.2f\n", s, s.Area(), s.Perimeter())
	}
	fmt.Printf("total=%.2f\n", totalArea(shapes...))
}
```

Expected output:

```text
{3 4} area=12.00 perim=14.00
Circle(r=1) area=3.14 perim=6.28
total=15.14
```

### 2. Type assertions, type switches and the nil trap

```go
package main

import (
	"fmt"
	"strconv"
)

func describe(x any) string {
	switch v := x.(type) {
	case nil:
		return "nil"
	case int:
		return "int " + strconv.Itoa(v*2) // v is an int here
	case string:
		return "string of length " + strconv.Itoa(len(v))
	case fmt.Stringer: // interface case: any type with String()
		return "stringer " + v.String()
	default:
		return fmt.Sprintf("other %T", v)
	}
}

type ID int

func (i ID) String() string { return "ID-" + strconv.Itoa(int(i)) }

type MyErr struct{}

func (*MyErr) Error() string { return "my error" }

func mayFail(fail bool) error {
	var e *MyErr // typed nil pointer
	if fail {
		e = &MyErr{}
	}
	return e // BUG: always non-nil interface
}

func fixed(fail bool) error {
	if fail {
		return &MyErr{}
	}
	return nil // literal nil: a truly nil interface
}

func main() {
	for _, x := range []any{nil, 21, "héllo", ID(7), 3.5} {
		fmt.Println(describe(x))
	}

	var x any = "go"
	s, ok := x.(string) // safe form
	n, ok2 := x.(int)
	fmt.Println(s, ok, n, ok2)

	fmt.Println(mayFail(false) == nil, fixed(false) == nil)
}
```

Expected output:

```text
nil
int 42
string of length 6
stringer ID-7
other float64
go true 0 false
false true
```

### 3. Real-world: accept small interfaces, fake them in tests

A notification service that depends on a one-method interface. Production code would plug in an email or SMS sender; here we use a fake that records messages, exactly as a unit test would. It also shows an `io.Writer` used to send output anywhere.

```go
package main

import (
	"bytes"
	"fmt"
	"io"
	"os"
	"strings"
)

// Notifier is defined by the consumer, and kept tiny.
type Notifier interface {
	Notify(to, msg string) error
}

// OrderService depends on the behaviour, not a concrete sender.
type OrderService struct {
	n   Notifier
	log io.Writer // could be a file, os.Stdout, a buffer...
}

func NewOrderService(n Notifier, log io.Writer) *OrderService {
	return &OrderService{n: n, log: log}
}

func (s *OrderService) Place(customer string, items int) error {
	if items <= 0 {
		return fmt.Errorf("order for %s: no items", customer)
	}
	fmt.Fprintf(s.log, "order placed: %s x%d\n", customer, items) // Fprintf takes any io.Writer
	return s.n.Notify(customer, fmt.Sprintf("Your %d item(s) are on the way", items))
}

// fakeNotifier records calls; perfect for tests.
type fakeNotifier struct{ sent []string }

func (f *fakeNotifier) Notify(to, msg string) error {
	f.sent = append(f.sent, to+": "+msg)
	return nil
}

// consoleNotifier is a "real" implementation.
type consoleNotifier struct{ w io.Writer }

func (c consoleNotifier) Notify(to, msg string) error {
	_, err := fmt.Fprintf(c.w, "-> %s | %s\n", strings.ToUpper(to), msg)
	return err
}

func main() {
	// Test-style wiring: fake notifier, log captured in a buffer.
	fake := &fakeNotifier{}
	var logBuf bytes.Buffer // *bytes.Buffer satisfies io.Writer
	svc := NewOrderService(fake, &logBuf)
	_ = svc.Place("ana", 2)
	err := svc.Place("bo", 0)
	fmt.Println("sent:", fake.sent)
	fmt.Print("log: ", logBuf.String())
	fmt.Println("err:", err)

	// Production-style wiring: same service, different implementations.
	prod := NewOrderService(consoleNotifier{w: os.Stdout}, io.Discard)
	_ = prod.Place("cy", 1)
}
```

Expected output:

```text
sent: [ana: Your 2 item(s) are on the way]
log: order placed: ana x2
err: order for bo: no items
-> CY | Your 1 item(s) are on the way
```

## Pitfalls

- **Returning a typed nil as an error.** A nil `*MyErr` stored in an `error` makes `err != nil` true. Return the literal `nil` on success.
- **Pointer-receiver methods and interface satisfaction.** If methods use pointer receivers, store `&v`, not `v`, in the interface, or you get "does not implement".
- **Unchecked type assertions.** `x.(T)` panics on a mismatch. Use the comma-ok form unless a mismatch is truly a programming bug.
- **Huge interfaces.** Large interfaces are hard to implement and fake. Split them and accept only what each function needs.
- **Defining interfaces next to the implementation "for mocking".** Prefer declaring them in the consuming package; Go's implicit satisfaction makes that free.
- **Overusing `any`.** It moves type errors from compile time to runtime. Use concrete types or generics when the set of types is known.
- **Comparing interfaces holding uncomparable values.** `==` on two interfaces holding slices or maps panics at runtime. Avoid comparing such interface values.

> **Note:** An interface value is a (type, value) pair and equals `nil` only when both are nil. Keep that picture in mind and both the "non-nil nil error" trap and type assertions become obvious.

## Revision questions

<details>
<summary>How does a type implement an interface in Go?</summary>

Implicitly: if its method set contains every method in the interface with matching signatures, it satisfies the interface. There is no `implements` declaration.

</details>

<details>
<summary>What two things does an interface value contain, and when is it nil?</summary>

A dynamic type and a dynamic value. It is nil only when both are nil; holding a nil pointer of some type makes it non-nil.

</details>

<details>
<summary>What would happen if you run s := x.(string) when x holds an int?</summary>

The program panics with an "interface conversion" error. The two-value form `s, ok := x.(string)` returns `ok == false` instead.

</details>

<details>
<summary>Why does Go recommend small interfaces and "accept interfaces, return structs"?</summary>

Small interfaces are easy to satisfy, so more types can be used and faked in tests. Accepting interfaces keeps functions flexible; returning concrete types gives callers full functionality and lets you add methods without breaking implementers.

</details>

<details>
<summary>What is any, and when should you prefer generics instead?</summary>

`any` is an alias for `interface{}`, the interface every type satisfies. When the code works the same way for a known family of types (containers, algorithms), generics keep compile-time type safety and avoid assertions.

</details>

<details>
<summary>How do you check at compile time that *Cache implements Store?</summary>

Add `var _ Store = (*Cache)(nil)` at package level. Compilation fails if `*Cache` lacks any method of `Store`.

</details>

<details>
<summary>Practical: write a Logger interface with Log(string), and a function that accepts it plus a prefixLogger implementation.</summary>

```go
type Logger interface{ Log(msg string) }

type prefixLogger struct{ prefix string }

func (p prefixLogger) Log(msg string) { fmt.Println(p.prefix + msg) }

func process(l Logger) { l.Log("processing started") }

// process(prefixLogger{prefix: "[app] "}) prints "[app] processing started"
```

</details>

## Related

- [[structs-methods]]
- [[generics-go]]
- [[error-handling-go]]
- [[testing-go]]
- [[http-servers-go]]
