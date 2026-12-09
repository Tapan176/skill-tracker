---
title: "Structs and methods"
summary: "Grouping data with structs, struct literals and tags, attaching behaviour with methods, choosing value vs pointer receivers, method sets, constructors, and composition through embedding instead of inheritance."
parent: null
order: 20
level: beginner
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/ref/spec#Struct_types
  - https://go.dev/ref/spec#Method_declarations
  - https://go.dev/tour/methods/1
  - https://go.dev/doc/effective_go#embedding
  - https://go.dev/doc/faq#methods_on_values_or_pointers
  - https://go.dev/wiki/CodeReviewComments#receiver-type
---

## TL;DR

A **struct** groups named fields into one type, like a record. A **method** is a function attached to a type through a **receiver**. Use a **pointer receiver** (`func (a *Account) Deposit(...)`) when the method must change the value or the struct is large, and a **value receiver** when it only reads a small value; keep one style per type. Go has no classes or inheritance: you build bigger types by **embedding** smaller ones, which promotes their fields and methods.

## Explained simply

### The problem, before any jargon

Real programs deal with things that have several properties at once. A user has an ID, a name and an email. A bank account has an owner and a balance. If you keep those as separate variables (`userID`, `userName`, `userEmail`), every function needs a long list of parameters, and nothing stops you from mixing one user's name with another user's email. You want one value that carries all the pieces together, plus a tidy place to put the code that works on that value ("deposit money", "format a display name").

Many languages solve this with classes and inheritance. Go deliberately does not have classes. It gives you three smaller tools instead: **structs** to group data, **methods** to attach behaviour, and **embedding** to build bigger types out of smaller ones.

### The picture to keep in your head

Think of a paper form with labelled boxes.

- The blank form design is a **struct type**: "a User has an ID box, a Name box and an Email box". Each box is a **field**, with a name and a type.
- A filled-in form is a **struct value**. A form where nobody wrote anything is the **zero value**: every box holds its empty default (`0`, `""`, `false`, `nil`).
- Instructions printed on the back of the form ("to make a badge, take Name and Email from the front") are **methods**. The form the instructions act on is the **receiver**, written in brackets before the method name: `func (u User) DisplayName() string`.
- Handing someone a **photocopy** of the form is a **value receiver** (`func (c Counter) ...`). They can read it, even scribble on it, but your original never changes.
- Telling someone **which drawer the original is in** is a **pointer receiver** (`func (c *Counter) ...`). Whatever they write lands on the real form. A **pointer** is just the address of a value.
- **Embedding** is stapling a small standard form (an "address block" or a "timestamps block") onto a bigger one. Readers can use the stapled fields and instructions as if they were part of the big form. This is called **promotion**.

Where the analogy breaks: in Go, copying a struct is automatic and silent. Every assignment (`q := p`) and every call with a value receiver makes a photocopy, whether you meant to or not. That is the source of most beginner surprises.

### Step by step: the counter that does not count

```go
type Counter struct{ n int }

func (c Counter) IncValue()    { c.n++ } // works on a copy
func (c *Counter) IncPointer() { c.n++ } // works on the original

var c Counter
c.IncValue()
c.IncValue()
fmt.Println(c.n) // ?
c.IncPointer()
c.IncPointer()
fmt.Println(c.n) // ?
```

Trace it:

| Step | What happens | Copy's `n` | Original `c.n` |
| --- | --- | --- | --- |
| 1 | `var c Counter` creates a zero value | | 0 |
| 2 | `c.IncValue()`: Go copies `c`, increments the copy, throws it away | 1 | 0 |
| 3 | `c.IncValue()` again: a fresh copy of the original | 1 | 0 |
| 4 | Print | | **0** |
| 5 | `c.IncPointer()`: Go quietly passes `&c` (the address) | | 1 |
| 6 | `c.IncPointer()` again | | 2 |
| 7 | Print | | **2** |

Output: `0`, then `2`. Notice step 5: you wrote `c.IncPointer()`, not `(&c).IncPointer()`. Go inserts the `&` for you because `c` is a variable with an address (it is **addressable**). The reverse also works: on a pointer `pc`, calling a value-receiver method makes Go read the value behind the pointer for you. This convenience hides the copy-versus-original difference, so you must read the receiver in the method signature to know which one you get.

### Choosing value or pointer receivers

Ask one question: "does this method need to change the original, or is the struct big or unsafe to copy?"

- **Pointer receiver** when the method mutates state, when the struct is large (copying one pointer is cheaper than copying many fields), or when it contains something that must never be copied, such as a `sync.Mutex` (a lock that protects data from concurrent access).
- **Value receiver** for small values that behave like numbers: a `Point`, a temperature, a money amount, `time.Time`.
- If any method on a type needs a pointer receiver, give **all** its methods pointer receivers so the type behaves consistently. When unsure, choose a pointer.

Methods are not only for structs. Any type you declare in your own package can have them, for example `type Celsius float64` with a `Fahrenheit()` method. You cannot add methods to types from other packages, such as `int` or `time.Time`.

### Why receivers decide which interfaces you satisfy

An **interface** is a list of method names; any type that has those methods fits it automatically. The list of methods a type actually offers is its **method set**. A plain `User` value offers only its value-receiver methods. A `*User` (pointer) offers both kinds. So if `Save()` has a pointer receiver, only `*User` fits an interface that requires `Save()`, and passing a plain `User` gives the compiler error "method Save has pointer receiver". The fix is to pass `&u`.

### Building bigger types without inheritance

Go has no special constructor syntax. By convention you write a function called `NewAccount(...)` that checks its inputs and returns a ready-to-use pointer. Better still, design types so the zero value already works, as `var mu sync.Mutex` does.

For reuse, embed instead of inheriting. If `Post` embeds `Timestamps`, then `post.CreatedAt` and `post.Touch()` work directly. But a `Post` *has* timestamps; it *is not* a kind of `Timestamps`. You cannot pass a `*Post` where a `*Timestamps` is expected, and the embedded `Touch()` method knows nothing about the post around it. Sharing behaviour across different types is the job of interfaces, not embedding.

Two smaller pieces you will see everywhere: **uppercase field names are exported** (visible outside the package, and to libraries like `encoding/json`), lowercase ones are private. And a **struct tag** such as `` `json:"id"` `` is a label after a field that libraries read to decide names and options; it does nothing on its own.

### How to spot it

- A method "does nothing" and values never change: it probably has a value receiver and should have a pointer receiver.
- The compiler says a type "does not implement" an interface because a method "has pointer receiver": pass a pointer (`&x`).
- `go vet` warns about copying a lock: a struct holding a `sync.Mutex` is being passed or assigned by value.
- JSON output is missing fields: they start with a lowercase letter, so the encoder cannot see them.
- You find yourself wanting `super` or a base class: reach for embedding for shared fields, and an interface for shared behaviour.

## Core idea

### Structs: named fields grouped together

A **struct** is a composite type made of **fields**, each with a name and a type:

```go
type User struct {
	ID       int
	Name     string
	Email    string
	IsAdmin  bool
	tags     []string // lowercase: unexported, invisible outside the package
}
```

Field visibility follows the usual rule: **uppercase fields are exported**, lowercase fields are private to the package. This matters for packages like `encoding/json`, which can only see exported fields.

Ways to create a struct value:

| Code | Result |
| --- | --- |
| `var u User` | zero value: every field zeroed |
| `u := User{ID: 1, Name: "Ana"}` | **keyed literal**; unspecified fields are zero. Preferred. |
| `u := User{1, "Ana", "a@x.io", false, nil}` | positional literal; must list every field in order; fragile |
| `p := &User{Name: "Ana"}` | pointer to a new struct (very common) |
| `p := new(User)` | pointer to a zeroed struct |

Access fields with a dot: `u.Name`. Through a pointer, Go **automatically dereferences**: `p.Name` means `(*p).Name`.

Structs are **values**: assigning or passing a struct copies all its fields. Two structs are comparable with `==` if all their fields are comparable.

An **anonymous struct** has no type name: `point := struct{ X, Y int }{1, 2}`. Handy for one-off data such as test tables.

### Struct tags

A **tag** is a string literal after a field that carries metadata read by libraries via **reflection** (runtime inspection of types). The most common use is controlling JSON names:

```go
type Product struct {
	ID    int     `json:"id"`
	Price float64 `json:"price,omitempty"` // omit when zero
	Note  string  `json:"-"`               // never encode
}
```

Tags do nothing by themselves; each library defines what keys it reads (`json`, `db`, `yaml`, `validate`...).

### Methods and receivers

A **method** is a function with a **receiver**, a special parameter written before the method name that binds the function to a type:

```go
func (u User) DisplayName() string { return u.Name + " <" + u.Email + ">" }
```

You can define methods on any **defined type** declared in the same package, not only structs: `type Celsius float64` can have a `String()` method. You cannot add methods to types from other packages (like `int` or `time.Time`); define your own type instead.

There are two kinds of receivers:

| | Value receiver `func (u User) M()` | Pointer receiver `func (u *User) M()` |
| --- | --- | --- |
| Method gets | a copy of the value | the address of the original |
| Can modify the caller's value | no (changes the copy) | yes |
| Cost per call | copies the whole struct | copies one pointer |
| Safe on a nil receiver | no (dereference panics) | the method runs; it can check `u == nil` |
| Typical use | small, immutable values: `time.Time`, `Point` | anything with state, mutexes, large structs |

Go inserts `&` or `*` for you when calling: if `u` is an addressable `User` variable, `u.SetName("x")` works with a pointer-receiver method (Go calls `(&u).SetName`). The automatic `&` fails for values that are not **addressable**, such as map elements or function return values.

Guidelines from the Go team:

1. If any method needs a pointer receiver (it mutates, or the struct contains a `sync.Mutex`), make **all** methods on that type pointer receivers for consistency.
2. Small, immutable value types (coordinates, money amounts, time) can use value receivers everywhere.
3. When in doubt, use a pointer receiver.

### Method sets

The **method set** of a type is the list of methods that can be called on a value of that type through an interface. It decides whether a type **satisfies an interface** (see [[interfaces]]):

| Type | Its method set contains |
| --- | --- |
| `T` | methods with value receivers only |
| `*T` | methods with value receivers **and** pointer receivers |

So if `Save` has a pointer receiver, only `*User` (not `User`) satisfies an interface requiring `Save()`. This is the source of the common error "User does not implement Saver (method Save has pointer receiver)".

### Constructors

Go has no special constructor syntax. By convention a function named `NewThing` returns a ready-to-use value, usually a pointer, and often validates input:

```go
func NewAccount(owner string) (*Account, error) { ... }
```

A good design aim is to make the **zero value useful** so many types need no constructor at all (`var buf bytes.Buffer`, `var mu sync.Mutex`).

### Embedding: composition, not inheritance

**Embedding** places a type inside a struct without a field name. The embedded type's fields and methods are **promoted**: they can be accessed as if declared on the outer struct.

```go
type Timestamps struct{ CreatedAt, UpdatedAt time.Time }
func (t *Timestamps) Touch() { t.UpdatedAt = time.Now() }

type Post struct {
	Timestamps // embedded: post.Touch() and post.CreatedAt work
	Title string
}
```

```mermaid
classDiagram
  class Timestamps {
    CreatedAt time
    UpdatedAt time
    Touch()
  }
  class Post {
    Title string
  }
  class Comment {
    Body string
  }
  Post *-- Timestamps : embeds
  Comment *-- Timestamps : embeds
```

This is **composition**: a `Post` *has* `Timestamps`, it is not a kind of `Timestamps`. Key differences from inheritance in languages like Java:

- You can still reach the inner value explicitly: `post.Timestamps.Touch()`. The field name of an embedded type is the type name.
- The outer type can **shadow** a promoted method by defining its own method with the same name; there is no `super`, you call the inner one explicitly.
- Inside a promoted method, the receiver is the **inner** value. The inner method knows nothing about the outer struct, so there is no virtual dispatch back to the outer type.
- A `*Post` cannot be passed where a `*Timestamps` is expected. Polymorphism in Go comes from interfaces, not embedding.

If two embedded types promote the same name at the same depth, using that name is an **ambiguous selector** compile error; you must qualify it.

You can also embed an interface in a struct (to delegate or partially implement it) and embed interfaces in interfaces (like `io.ReadWriter`).

## Example

### 1. Struct basics, literals and copying

```go
package main

import "fmt"

type Point struct {
	X, Y int // two fields of the same type
}

type Rect struct {
	Min, Max Point // structs can contain structs
}

func main() {
	var zero Point                    // {0 0}
	p := Point{X: 3, Y: 4}            // keyed literal
	r := Rect{Min: Point{}, Max: p}   // nested literal
	q := p                            // copy
	q.X = 100                         // does not affect p
	ptr := &p
	ptr.Y = 40 // automatic dereference, same as (*ptr).Y

	fmt.Println(zero, p, q, r)
	fmt.Printf("%+v\n", r) // %+v prints field names
	fmt.Println(p == Point{3, 40}) // structs compare field by field

	config := struct { // anonymous struct
		Host string
		Port int
	}{"localhost", 8080}
	fmt.Println(config.Host, config.Port)
}
```

Expected output:

```text
{0 0} {3 40} {100 4} {{0 0} {3 4}}
{Min:{X:0 Y:0} Max:{X:3 Y:4}}
true
localhost 8080
```

Note that `r` was built from `p` before `ptr.Y = 40`, so it holds a copy with `Y: 4`.

### 2. Value vs pointer receivers

```go
package main

import "fmt"

type Counter struct {
	n int
}

func (c Counter) IncValue()   { c.n++ } // changes a copy: useless
func (c *Counter) IncPointer() { c.n++ } // changes the original
func (c Counter) Value() int   { return c.n }

type Celsius float64 // methods work on any defined type

func (t Celsius) Fahrenheit() float64 { return float64(t)*9/5 + 32 }

func main() {
	var c Counter
	c.IncValue()
	c.IncValue()
	fmt.Println("after IncValue:", c.Value())

	c.IncPointer() // Go takes &c automatically
	c.IncPointer()
	fmt.Println("after IncPointer:", c.Value())

	pc := &Counter{}
	pc.IncPointer()
	fmt.Println("via pointer:", pc.Value()) // Go dereferences for value methods

	fmt.Println(Celsius(100).Fahrenheit())

	inc := c.IncPointer // method value: receiver bound now
	inc()
	fmt.Println("after method value:", c.n)
}
```

Expected output:

```text
after IncValue: 0
after IncPointer: 2
via pointer: 1
212
after method value: 3
```

### 3. Real-world: a bank account with a constructor, validation, a mutex and embedding

```go
package main

import (
	"errors"
	"fmt"
	"sync"
	"time"
)

// Audit is reusable metadata embedded in several types.
type Audit struct {
	CreatedAt time.Time
	UpdatedAt time.Time
}

func (a *Audit) touch(now time.Time) { a.UpdatedAt = now }

type Account struct {
	Audit // embedded: fields and touch() are promoted

	mu      sync.Mutex // guards balance; never copy an Account after use
	Owner   string
	balance int64 // cents; unexported so only methods can change it
}

var ErrInsufficient = errors.New("insufficient funds")

// NewAccount is the constructor: validates and sets defaults.
func NewAccount(owner string, now time.Time) (*Account, error) {
	if owner == "" {
		return nil, errors.New("owner required")
	}
	return &Account{Owner: owner, Audit: Audit{CreatedAt: now, UpdatedAt: now}}, nil
}

// All methods use pointer receivers because Account holds a mutex and mutates.
func (a *Account) Deposit(cents int64, now time.Time) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.balance += cents
	a.touch(now) // promoted from Audit
}

func (a *Account) Withdraw(cents int64, now time.Time) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if cents > a.balance {
		return fmt.Errorf("withdraw %d: %w", cents, ErrInsufficient)
	}
	a.balance -= cents
	a.touch(now)
	return nil
}

func (a *Account) Balance() int64 {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.balance
}

// String makes fmt print accounts nicely.
func (a *Account) String() string {
	return fmt.Sprintf("%s: %d.%02d", a.Owner, a.Balance()/100, a.Balance()%100)
}

func main() {
	t0 := time.Date(2026, 12, 6, 9, 0, 0, 0, time.UTC)
	acct, err := NewAccount("Tapan", t0)
	if err != nil {
		fmt.Println(err)
		return
	}
	acct.Deposit(10_050, t0.Add(time.Hour))
	if err := acct.Withdraw(20_000, t0.Add(2*time.Hour)); err != nil {
		fmt.Println("error:", err, "| is insufficient:", errors.Is(err, ErrInsufficient))
	}
	_ = acct.Withdraw(2_525, t0.Add(3*time.Hour))

	fmt.Println(acct)
	fmt.Println("updated at:", acct.UpdatedAt.Format(time.Kitchen)) // promoted field
	_, err = NewAccount("", t0)
	fmt.Println("constructor error:", err)
}
```

Expected output:

```text
error: withdraw 20000: insufficient funds | is insufficient: true
Tapan: 75.25
updated at: 12:00PM
constructor error: owner required
```

The failed withdrawal did not call `touch`, so `UpdatedAt` reflects the last successful change at 12:00.

## Pitfalls

- **Mutating through a value receiver.** `func (c Counter) Inc() { c.n++ }` changes a copy and silently does nothing. Use a pointer receiver for any method that modifies state.
- **Mixing receiver kinds on one type.** It confuses readers and method sets. Pick pointer receivers for all methods if any one needs it.
- **Copying structs that contain a mutex.** Copying a `sync.Mutex` copies its locked/unlocked state. `go vet` reports this (`copylocks`). Pass such structs by pointer.
- **"does not implement (method has pointer receiver)".** Pass `&value` instead of `value` to the interface, since only `*T`'s method set includes pointer-receiver methods.
- **Positional struct literals.** `User{1, "Ana", "a@x", false, nil}` breaks when a field is added or reordered. Use keyed literals.
- **Treating embedding as inheritance.** Promoted methods run on the inner value and cannot call "overridden" methods of the outer type. Use interfaces for polymorphism.
- **Unexported fields and JSON.** `encoding/json` ignores lowercase fields, so they silently disappear from output. Export them and use tags for the JSON names.
- **Modifying a struct in a map.** `m["k"].Count++` does not compile because map values are not addressable. Store pointers (`map[string]*T`) or read, modify, write back.

> **Note:** Choose the receiver by asking "does this method change the value, or is the value big or uncopyable?" If yes to any, use a pointer receiver, and then use pointer receivers for every method on that type.

## Revision questions

<details>
<summary>What is the difference between a value receiver and a pointer receiver?</summary>

A value receiver gets a copy of the value, so changes do not affect the caller and the whole struct is copied per call. A pointer receiver gets the address, so it can modify the original and avoids copying.

</details>

<details>
<summary>Why does *T satisfy an interface when T does not?</summary>

The method set of `T` includes only value-receiver methods, while the method set of `*T` includes both value- and pointer-receiver methods. If the interface needs a pointer-receiver method, only `*T` has it.

</details>

<details>
<summary>How is embedding different from inheritance?</summary>

Embedding is composition: the inner type's fields and methods are promoted for convenience, but the outer type is not a subtype of the inner one, promoted methods operate on the inner value, and there is no virtual dispatch. Polymorphism comes from interfaces instead.

</details>

<details>
<summary>What would happen if you copy a struct containing a sync.Mutex after locking it?</summary>

The copy gets the mutex in its locked state but is a separate lock, so the two values no longer protect the same data and the copy may deadlock when locked. `go vet` warns about copying locks.

</details>

<details>
<summary>Why are struct tags like `json:"id"` useful, and what reads them?</summary>

They attach metadata to fields. Libraries read them via reflection: `encoding/json` uses them for key names and options like `omitempty`; database and validation libraries define their own keys.

</details>

<details>
<summary>What is the convention for constructors in Go?</summary>

A function named `NewT` that validates input, sets defaults and returns `*T` (often with an error). Ideally the zero value is useful enough that many types need no constructor.

</details>

<details>
<summary>Practical: define a Rectangle with Width and Height and an Area method, then a Scale method that doubles both sides in place.</summary>

```go
type Rectangle struct{ Width, Height float64 }

func (r *Rectangle) Area() float64 { return r.Width * r.Height }
func (r *Rectangle) Scale(f float64) { r.Width *= f; r.Height *= f }

r := Rectangle{Width: 2, Height: 3}
r.Scale(2)
fmt.Println(r.Area()) // 24
```

Both use pointer receivers for consistency, since `Scale` must modify the value.

</details>

## Related

- [[interfaces]]
- [[generics-go]]
- [[pointers-memory]]
- [[functions-go]]
- [[sync-package]]
