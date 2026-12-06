---
title: "Error handling"
summary: "Errors as ordinary values, the error interface, creating errors with errors.New and fmt.Errorf, wrapping with %w, inspecting chains with errors.Is, errors.As and errors.AsType (Go 1.26), custom error types, errors.Join, and when panic and recover are appropriate."
parent: null
order: 30
level: beginner
tags: [golang]
updated: 2026-12-06
sources:
  - https://go.dev/blog/error-handling-and-go
  - https://go.dev/blog/go1.13-errors
  - https://pkg.go.dev/errors
  - https://go.dev/blog/defer-panic-and-recover
  - https://go.dev/doc/effective_go#errors
  - https://go.dev/doc/go1.20
  - https://go.dev/doc/go1.26
---

## TL;DR

In Go, an **error** is just a value returned as the last result of a function, and callers check `if err != nil`. Add context as an error travels up with `fmt.Errorf("doing X: %w", err)`, which **wraps** the original so it can still be recognised. Use `errors.Is` to check for a specific **sentinel** error and `errors.As` (or the generic `errors.AsType` in Go 1.26+) to extract a specific error type from the chain. `panic` is reserved for programming bugs and impossible states, not for expected failures like "file not found".

## Core idea

### Errors are values

Many languages use **exceptions**: a failure jumps out of the current function to some handler far away. Go instead treats failure as ordinary data. A function that can fail returns an extra result of type `error`:

```go
f, err := os.Open("config.yaml")
if err != nil {
	return fmt.Errorf("load config: %w", err)
}
defer f.Close()
```

`error` is a tiny built-in **interface** (see [[interfaces]]):

```go
type error interface {
	Error() string
}
```

Any type with an `Error() string` method is an error. A `nil` error means success. By convention:

- `error` is the **last** result.
- When `err != nil`, the other results should be treated as invalid (usually zero values) unless documented otherwise. One documented exception: `io.Reader.Read` may return `n > 0` bytes together with `io.EOF`.
- Error strings start lowercase and have no trailing punctuation, because they get chained: `"load config: open config.yaml: no such file or directory"`.

The benefit is that every failure point is **visible** in the code and the compiler forces you to receive the error (you may discard it with `_`, but you must do so explicitly).

### Creating errors

| Way | Example | Use for |
| --- | --- | --- |
| `errors.New` | `errors.New("empty name")` | a fixed message |
| `fmt.Errorf` | `fmt.Errorf("user %d not found", id)` | a formatted message |
| `fmt.Errorf` with `%w` | `fmt.Errorf("save user: %w", err)` | adding context while **keeping** the cause |
| **sentinel error** | `var ErrNotFound = errors.New("not found")` | a named, package-level error callers compare against |
| **custom error type** | `type ValidationError struct{ Field string }` | errors carrying structured data |
| `errors.Join` (Go 1.20) | `errors.Join(err1, err2)` | combining several errors into one |

Standard library sentinels you will meet: `io.EOF`, `os.ErrNotExist`, `sql.ErrNoRows`, `context.Canceled`, `context.DeadlineExceeded`.

### Wrapping and the error chain

**Wrapping** means creating a new error that contains the old one. With `%w`, `fmt.Errorf` produces an error whose message includes the original *and* whose `Unwrap()` method returns it. Repeated wrapping forms an **error chain**:

```mermaid
flowchart LR
  H["handler: get profile: ..."] -->|Unwrap| S["service: load user 42: ..."]
  S -->|Unwrap| R["repo: query users: ..."]
  R -->|Unwrap| B["sql.ErrNoRows"]
```

Formatting verbs matter:

| Verb | Message includes cause | Cause can be found by `errors.Is`/`As` |
| --- | --- | --- |
| `%w` | yes | **yes** |
| `%v` | yes | no (the chain is cut) |

Since Go 1.20 one `fmt.Errorf` call may contain several `%w` verbs, producing an error that wraps all of them.

Use `%v` deliberately when you do **not** want callers to depend on an internal error (for example hiding a database driver's error type behind your package's API).

### Inspecting errors: `errors.Is`, `errors.As`, `errors.AsType`

Never compare error **strings**; messages change. Instead walk the chain:

| Function | Question it answers | Example |
| --- | --- | --- |
| `errors.Is(err, target)` | Is `target` anywhere in the chain? (compares with `==`, or a custom `Is` method) | `errors.Is(err, os.ErrNotExist)` |
| `errors.As(err, &target)` | Is there an error of `target`'s type in the chain? If so, store it in `target`. | `var pe *fs.PathError; errors.As(err, &pe)` |
| `errors.AsType[E](err)` (Go 1.26) | Generic version of `As`: returns `(E, bool)` | `pe, ok := errors.AsType[*fs.PathError](err)` |
| `errors.Unwrap(err)` | The next error down one level (single-wrap only) | rarely needed directly |

`errors.AsType` is type-safe (no pointer-to-pointer argument to get wrong) and faster. If your module targets Go 1.25 or earlier, use `errors.As`.

A plain `err == ErrNotFound` still works when the error is not wrapped, but it breaks as soon as anyone adds context, so prefer `errors.Is` everywhere.

### Custom error types

When callers need **data** about the failure (which field was invalid, what HTTP status to return, whether to retry), define a type:

```go
type ValidationError struct {
	Field string
	Msg   string
}

func (e *ValidationError) Error() string { return e.Field + ": " + e.Msg }
```

Return it as `error` (`return &ValidationError{...}`) and let callers extract it with `errors.As`/`AsType`. If your type wraps another error, give it an `Unwrap() error` method so the chain continues through it.

### Handle each error once

At each level you should do **one** of these, not several:

1. **Handle** it (retry, use a default, return an HTTP 404) and carry on.
2. **Wrap and return** it with context about what this level was doing.
3. **Log** it, only at the top level where it finally stops (HTTP handler, `main`, worker loop).

Logging and returning the same error produces duplicate log lines for one failure.

```mermaid
sequenceDiagram
  participant H as HTTP handler
  participant S as Service
  participant R as Repository
  participant DB as Database
  H->>S: GetProfile(42)
  S->>R: FindUser(42)
  R->>DB: SELECT
  DB-->>R: sql.ErrNoRows
  R-->>S: wrapped as find user 42
  S-->>H: wrapped as get profile
  H->>H: errors.Is ErrNotFound, respond 404 and log once
```

### `panic` and `recover`

A **panic** stops normal execution of the current goroutine: deferred functions run, the stack unwinds, and if nothing stops it the program crashes with a stack trace. The runtime panics on bugs like index out of range, nil pointer dereference or writing to a nil map. You can also call `panic(v)` yourself.

`recover()`, called **inside a deferred function**, stops a panic in progress and returns the panic value. Outside a deferred call, or when no panic is happening, it returns `nil`.

| Situation | Use |
| --- | --- |
| Expected failure: bad input, missing file, network timeout | return an `error` |
| Programmer bug or impossible state: "this switch must be exhaustive" | `panic` |
| Package initialisation that cannot proceed: `regexp.MustCompile` with a constant pattern | `panic` (the `Must` convention) |
| Keep a server alive if one request handler panics | `recover` at the boundary (`net/http` already does this per request) |

Important limits: `recover` only catches panics in the **same goroutine**. A panic in a goroutine you started crashes the whole program unless that goroutine recovers itself. Some failures, such as "concurrent map writes" or running out of memory, are **fatal errors**, not panics, and cannot be recovered.

## Explained simply

Imagine ordering food through a chain of people: you ask a waiter, the waiter asks the kitchen, the kitchen checks the store room. If the store room has no eggs, Go's style is that each person passes back a note rather than ringing a fire alarm.

The store room writes "no eggs". The kitchen staples its own note on top: "omelette for table 4: no eggs". The waiter staples another: "order 17: omelette for table 4: no eggs". That stapled bundle is **wrapping**. You, the customer, can read the whole bundle as one sentence, and you can also leaf through it to check "is the real reason 'no eggs'?" (`errors.Is`) or "is there a note from the kitchen with a list of substitutes?" (`errors.As`).

A **panic** is the fire alarm. You use it when something is truly broken (the kitchen is on fire), not when you are out of eggs. `recover` is the fire marshal at the door who can stop the alarm from emptying the whole building, but only in their own building (goroutine).

## Example

### 1. Returning, wrapping and checking errors

```go
package main

import (
	"errors"
	"fmt"
	"strconv"
)

var ErrNegative = errors.New("negative quantity") // sentinel error

func parseQty(s string) (int, error) {
	n, err := strconv.Atoi(s)
	if err != nil {
		return 0, fmt.Errorf("parse quantity %q: %w", s, err) // wrap with context
	}
	if n < 0 {
		return 0, fmt.Errorf("parse quantity %q: %w", s, ErrNegative)
	}
	return n, nil
}

func main() {
	for _, in := range []string{"3", "abc", "-2"} {
		n, err := parseQty(in)
		switch {
		case err == nil:
			fmt.Println("ok:", n)
		case errors.Is(err, ErrNegative): // finds the sentinel inside the chain
			fmt.Println("rejected:", err)
		case errors.Is(err, strconv.ErrSyntax): // strconv's own sentinel
			fmt.Println("not a number:", err)
		}
	}

	wrapped := fmt.Errorf("outer: %w", ErrNegative)
	cut := fmt.Errorf("outer: %v", ErrNegative) // %v does not wrap
	fmt.Println(errors.Is(wrapped, ErrNegative), errors.Is(cut, ErrNegative))
}
```

Expected output:

```text
ok: 3
not a number: parse quantity "abc": strconv.Atoi: parsing "abc": invalid syntax
rejected: parse quantity "-2": negative quantity
true false
```

### 2. Custom error types, errors.As and errors.Join

```go
package main

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
)

type ValidationError struct {
	Field string
	Msg   string
}

func (e *ValidationError) Error() string { return e.Field + ": " + e.Msg }

type SignupForm struct {
	Email string
	Age   int
}

// validate collects every problem instead of stopping at the first.
func validate(f SignupForm) error {
	var errs []error
	if f.Email == "" {
		errs = append(errs, &ValidationError{"email", "required"})
	}
	if f.Age < 13 {
		errs = append(errs, &ValidationError{"age", "must be at least 13"})
	}
	return errors.Join(errs...) // nil if errs is empty
}

func main() {
	err := validate(SignupForm{Age: 9})
	fmt.Println(err) // Join separates messages with newlines

	var ve *ValidationError
	if errors.As(err, &ve) { // finds the first *ValidationError in the tree
		fmt.Println("first bad field:", ve.Field)
	}
	fmt.Println("valid form error is nil:", validate(SignupForm{"a@b.io", 30}) == nil)

	_, err = os.Open("/definitely/missing.txt")
	var pe *fs.PathError
	if errors.As(err, &pe) {
		fmt.Println("op:", pe.Op, "| not exist:", errors.Is(err, fs.ErrNotExist))
	}
	// Go 1.26+: pe, ok := errors.AsType[*fs.PathError](err)
}
```

Expected output:

```text
email: required
age: must be at least 13
first bad field: email
valid form error is nil: true
op: open | not exist: true
```

### 3. Real-world: layered service, HTTP-style status mapping, and recover

A repository, service and handler, each adding context. The top layer maps errors to status codes and is the only place that logs. A `safe` wrapper recovers from a panic in one job so the rest keep running.

```go
package main

import (
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("not found")

type User struct{ ID int; Name string }

// Repository layer.
func findUser(id int) (User, error) {
	users := map[int]User{1: {1, "Ana"}}
	u, ok := users[id]
	if !ok {
		return User{}, fmt.Errorf("find user %d: %w", id, ErrNotFound)
	}
	return u, nil
}

// Service layer: adds what it was trying to do.
func greeting(id int) (string, error) {
	u, err := findUser(id)
	if err != nil {
		return "", fmt.Errorf("build greeting: %w", err)
	}
	return "Hi, " + u.Name, nil
}

// Handler layer: decides the response and logs once.
func handle(id int) {
	msg, err := greeting(id)
	switch {
	case errors.Is(err, ErrNotFound):
		fmt.Printf("404 %v\n", err)
	case err != nil:
		fmt.Printf("500 %v\n", err)
	default:
		fmt.Println("200", msg)
	}
}

// safe converts a panic in job into an ordinary error.
func safe(name string, job func()) (err error) {
	defer func() {
		if r := recover(); r != nil { // only non-nil while panicking
			err = fmt.Errorf("job %s panicked: %v", name, r) // set named result
		}
	}()
	job()
	return nil
}

func main() {
	handle(1)
	handle(7)

	jobs := map[string]func(){
		"ok":    func() {},
		"buggy": func() { var s []int; _ = s[3] }, // index out of range
	}
	for _, name := range []string{"ok", "buggy"} {
		fmt.Println(name, "->", safe(name, jobs[name]))
	}
	fmt.Println("program still running")
}
```

Expected output:

```text
200 Hi, Ana
404 build greeting: find user 7: not found
ok -> <nil>
buggy -> job buggy panicked: runtime error: index out of range [3] with length 0
program still running
```

## Pitfalls

- **Comparing error strings.** `err.Error() == "not found"` breaks when wording or wrapping changes. Use sentinels with `errors.Is` or types with `errors.As`.
- **Using `%v` when you meant `%w`.** The message looks identical, but `errors.Is` can no longer see the cause. Use `%w` unless you deliberately hide it.
- **Returning a typed nil pointer as `error`.** `var e *MyErr; return e` is a non-nil interface. Return literal `nil` on success (see [[interfaces]]).
- **Logging and returning.** Each failure then appears several times in logs. Either handle, or wrap and return; log only at the top.
- **Ignoring errors with `_`.** Especially from `Close` on files you wrote to, where a failed close can mean lost data. Check it, or at least document why it is safe to ignore.
- **Panicking for ordinary failures.** Callers cannot handle a panic as easily as an error, and an unrecovered panic in any goroutine kills the process. Reserve `panic` for bugs.
- **Expecting `recover` to work across goroutines.** Each goroutine must recover its own panics; start goroutines through a helper that defers a recover if needed.
- **Passing `errors.As` a non-pointer.** `errors.As(err, ve)` panics; it needs `&ve`. On Go 1.26+, `errors.AsType` avoids the mistake.

> **Note:** At every level, either handle the error or add context with `%w` and return it, and check for specific errors only with `errors.Is` and `errors.As`/`AsType`. That single habit gives you readable messages and reliable checks.

## Revision questions

<details>
<summary>What is the error type in Go?</summary>

A built-in interface with one method, `Error() string`. Any type with that method is an error, and a nil error value means success.

</details>

<details>
<summary>What is the difference between %w and %v in fmt.Errorf?</summary>

Both include the original message, but `%w` also wraps it so `errors.Is`, `errors.As` and `errors.Unwrap` can find it. `%v` only copies the text and cuts the chain.

</details>

<details>
<summary>When do you use errors.Is versus errors.As?</summary>

`errors.Is` checks whether a specific error value (a sentinel like `os.ErrNotExist`) is in the chain. `errors.As` (or `errors.AsType` in Go 1.26+) looks for an error of a specific type and gives you that value so you can read its fields.

</details>

<details>
<summary>What would happen if a goroutine you started panics and only main has a deferred recover?</summary>

The whole program crashes. `recover` only stops panics in its own goroutine, so the goroutine must defer its own recover.

</details>

<details>
<summary>Why should error strings be lowercase without punctuation?</summary>

Because errors get wrapped into longer messages like `"save order: connect db: timeout"`. Capitals and full stops in the middle of that chain read badly.

</details>

<details>
<summary>When is panic the right choice?</summary>

For programmer bugs and truly impossible states, and for `Must`-style helpers used during initialisation with constant inputs. Expected runtime failures such as bad input, missing files or network errors should be returned as errors.

</details>

<details>
<summary>Practical: write a NotFoundError type with a Resource field, return it wrapped, and extract it at the top.</summary>

```go
type NotFoundError struct{ Resource string }

func (e *NotFoundError) Error() string { return e.Resource + " not found" }

func load() error {
	return fmt.Errorf("load page: %w", &NotFoundError{Resource: "article 9"})
}

err := load()
var nf *NotFoundError
if errors.As(err, &nf) {
	fmt.Println("missing:", nf.Resource) // missing: article 9
}
```

</details>

## Related

- [[interfaces]]
- [[functions-go]]
- [[control-flow-go]]
- [[context]]
- [[testing-go]]
