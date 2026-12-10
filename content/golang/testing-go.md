---
title: "Testing and benchmarking"
summary: "How Go's built-in testing works: _test.go files, go test, table-driven tests and subtests, helpers and cleanup, httptest, coverage and the race detector, benchmarks with b.Loop, testable examples and native fuzzing."
parent: null
order: 60
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/testing
  - https://pkg.go.dev/cmd/go#hdr-Test_packages
  - https://go.dev/doc/tutorial/add-a-test
  - https://go.dev/doc/security/fuzz/
  - https://go.dev/blog/subtests
  - https://go.dev/blog/testing-b-loop
  - https://pkg.go.dev/net/http/httptest
  - https://go.dev/wiki/TableDrivenTests
---

## TL;DR

Go ships its own test runner: put functions named `TestXxx(t *testing.T)` in files ending in `_test.go` and run `go test ./...`. The idiomatic style is the **table-driven test**: a slice of cases looped over with `t.Run` subtests. The same package gives you **benchmarks** (`BenchmarkXxx(b *testing.B)`, run with `-bench`), **fuzz tests** (`FuzzXxx(f *testing.F)`, run with `-fuzz`) and **examples** that double as documentation. Add `-race` and `-cover` and you have most of what a real project needs without third-party libraries.

## Explained simply

### The problem, before any jargon

You write a function, try it once by hand, and it works. A week later you change it to handle a new case, and something that used to work quietly breaks. Nobody notices until a user does. Checking every old case by hand after every change is slow and boring, so people stop doing it.

A **test** is a small piece of code that calls your function with a known input and complains if the answer is not the expected one. Once written, it costs nothing to rerun, so you can check every old case after every change in under a second. Many languages need an extra library for this. Go builds it in: the `testing` package plus the `go test` command are enough for most projects.

### The picture to keep in your head

Think of a kitchen that writes down its recipes and checks them.

- The function you are checking is the **recipe**. Its file is `textutil.go`.
- A **test function** is one tasting: cook the dish, compare it with the description, and write a note if it is wrong. In Go it is a function named `TestXxx(t *testing.T)`, kept in a file ending in `_test.go`. Those files are only compiled when you run tests, never into your real program.
- `t` is the **tasting notebook**. `t.Errorf` writes "this is wrong" and lets you keep tasting other things. `t.Fatalf` writes "this is wrong" and stops this tasting at once, for when going on makes no sense.
- A **table-driven test** is a tasting sheet: a list of rows, each saying "this input, expect that result". You loop over the rows, so adding a case is one new line.
- A **subtest**, made with `t.Run(name, ...)`, gives each row its own name. When one row fails, the report names exactly that row, and you can rerun just it.
- `go test` is the **head chef** who walks through every `_test.go` file, runs every `TestXxx`, and reports `ok` or `FAIL` for each package.

Three more tools use the same kitchen. A **benchmark** times the recipe many times over so one slow attempt does not mislead you. **Fuzzing** hands the recipe to an apprentice who tries strange ingredients (empty input, odd symbols, long text) and writes down anything that breaks. An **example** is the photo in the recipe book that Go also checks: if the printed output stops matching, the test fails.

### Step by step: one table test catching one bug

Take the `Slug` function from this page: it turns `"Hello, World!"` into `"hello-world"` by keeping letters and digits and turning runs of anything else into a single dash.

First, trace it by hand on `"Hi, Go!"`, to see what the test will check:

| Character | Kept? | Output so far |
| --- | --- | --- |
| `h` | letter | `h` |
| `i` | letter | `hi` |
| `,` | separator, first in a row | `hi-` |
| space | separator, dash already written | `hi-` |
| `g` | letter | `hi-g` |
| `o` | letter | `hi-go` |
| `!` | separator, first in a row | `hi-go-` |
| end | trailing dash trimmed | `hi-go` |

Now the test, step by step:

1. Create `textutil_test.go` in the same package, with a slice of rows: `{"simple", "Hello World", "hello-world"}`, `{"punctuation", "Hi, Go!", "hi-go"}`, `{"empty", "", ""}`.
2. Loop over the rows. For each, call `t.Run(tc.name, ...)` and inside it compare `Slug(tc.in)` with `tc.want`. If they differ, call `t.Errorf("Slug(%q) = %q, want %q", tc.in, got, tc.want)`. That message shape, "got X, want Y" with the input included, is the Go convention.
3. Run `go test -v`. All three rows print `--- PASS`, and the package prints `ok`.
4. Now break the code on purpose: delete the last line's `TrimSuffix`, so the trailing dash stays. Run `go test` again.
5. The `simple` and `empty` rows still pass (they never produce a trailing dash). The `punctuation` row fails with `Slug("Hi, Go!") = "hi-go-", want "hi-go"`, and the package prints `FAIL`.
6. You read the message, see the trailing dash, put the trim back, rerun, and see `ok` again.

That loop (change code, run `go test`, read the exact failing row) is most of daily testing. A good habit: every time you fix a bug, add a row that reproduces it, so it can never come back unnoticed.

### White-box and black-box tests

The test file can declare the same package (`package textutil`), which lets it call unexported, lowercase functions. That is **white-box testing**. Or it can declare `package textutil_test`, a separate package that only sees exported names, exactly like a real user of your code. That is **black-box testing**. Both kinds can sit in the same directory.

### The extra tools in one sentence each

- **Benchmarks**: `func BenchmarkXxx(b *testing.B)` with a `for b.Loop() { ... }` loop (Go 1.24 and later) runs only when you pass `-bench`, and reports **ns/op**, the average nanoseconds per run.
- **Fuzzing**: `func FuzzXxx(f *testing.F)` starts from **seed inputs** you give with `f.Add`, and `go test -fuzz=FuzzXxx` then invents new inputs; any input that fails is saved under `testdata/fuzz/` and replayed by every later `go test`.
- **Examples**: `func ExampleXxx()` ending with a `// Output:` comment is run and checked, and appears in your package's documentation.
- **Race detector**: `go test -race` watches for two goroutines touching the same memory without coordination, a bug that ordinary tests often miss.
- **Coverage**: `go test -cover` reports what share of your lines ran during tests. It shows what ran, not whether anything was checked.

### How you will use this

- Run `go test ./...` before every commit; it tests every package in the module.
- If the output says `(cached)`, Go reused an earlier passing result because nothing changed. Add `-count=1` when a test depends on a network or database.
- When one case fails, rerun just it with `go test -run 'TestSlug/punctuation'`.
- Add `-race` in CI so concurrency bugs fail the build.
- Reach for a benchmark only when you need to compare two versions of the same code, and run it several times before trusting the numbers.
- Write a fuzz test for anything that parses outside input, with a simple rule such as "never panics" or "decoding what I encoded gives back the original".

## Core idea

### Files, packages and the runner

- A **test file** is any file whose name ends in `_test.go`. It is compiled only by `go test`, never into your normal binary.
- A **test function** has the signature `func TestXxx(t *testing.T)` where `Xxx` starts with an uppercase letter.
- `go test` builds a temporary test binary for each package, runs every test function, and reports `ok` or `FAIL`.

The test file can use the same package name (`package shop`) to reach unexported identifiers (**white-box testing**), or the `_test` suffix (`package shop_test`) to test only the public API like a real user would (**black-box testing**). Both can live in the same directory.

Common commands:

| Command | What it does |
| --- | --- |
| `go test ./...` | Test every package in the module |
| `go test -v` | Verbose: list each test and its logs |
| `go test -run 'TestAdd/negative'` | Run tests matching a regular expression (slash selects subtests) |
| `go test -count=1` | Disable the test result cache |
| `go test -race` | Enable the race detector |
| `go test -cover` / `-coverprofile=c.out` | Coverage percentage / profile for `go tool cover -html=c.out` |
| `go test -short` | Let tests skip slow parts via `testing.Short()` |
| `go test -bench . -benchmem` | Run benchmarks and report allocations |
| `go test -fuzz FuzzParse` | Run one fuzz target until stopped or it finds a failure |

`go test` caches successful results of package tests run with cacheable flags; you will see `(cached)`. Use `-count=1` to force a rerun.

### Reporting failures

`*testing.T` has two families of methods:

- **`t.Error` / `t.Errorf`**: record a failure and **keep going**. Good for checking several independent things.
- **`t.Fatal` / `t.Fatalf`**: record a failure and **stop this test** immediately (it calls `runtime.Goexit`). Use when continuing makes no sense, for example after a failed setup. Call it only from the test's own goroutine.

Go's convention for messages is `got X, want Y`, including the input: `Add(2, 3) = 6, want 5`. There is no built-in assertion library; plain `if` statements are idiomatic. Many teams add `github.com/google/go-cmp/cmp` for readable diffs of structs.

### Table-driven tests and subtests

A **table-driven test** puts the inputs and expected outputs in a slice of structs and loops over them. Adding a case becomes one line.

A **subtest** is created with `t.Run(name, func(t *testing.T) {...})`. Each case gets its own name in the output, can be run alone with `-run`, and a `t.Fatal` inside it stops only that case.

`t.Parallel()` marks a test or subtest as safe to run in parallel with others marked the same way. Since Go 1.22 the loop variable is per-iteration, so capturing `tc` in a parallel subtest is safe.

### Helpers and cleanup

- **`t.Helper()`** marks a function as a helper so failure lines point at the caller, not inside the helper.
- **`t.Cleanup(f)`** registers a function to run when the test (and its subtests) finish. Better than `defer` inside helpers.
- **`t.TempDir()`** returns a fresh directory deleted automatically.
- **`t.Setenv(k, v)`** sets an environment variable for the test's duration.
- **`t.Context()`** (Go 1.24+) returns a context cancelled just before cleanup runs.
- **`TestMain(m *testing.M)`** lets you do package-wide setup, like starting a test database, before `m.Run()`.
- Files in a directory named **`testdata`** are ignored by the go tool, so it is the standard place for fixtures and **golden files** (expected output stored on disk).

### Testing HTTP code

`net/http/httptest` provides `httptest.NewRecorder()`, a fake `ResponseWriter` you pass to a handler directly, and `httptest.NewServer(handler)`, a real server on a local port for client tests. See [[http-servers-go]].

### Benchmarks

A **benchmark** measures how long code takes. It has the signature `func BenchmarkXxx(b *testing.B)`. Since **Go 1.24** the recommended loop is:

```go
func BenchmarkJoin(b *testing.B) {
	parts := []string{"a", "b", "c"} // setup is not timed
	for b.Loop() {
		strings.Join(parts, ",")
	}
}
```

`b.Loop()` runs the body enough times to get a stable measurement, excludes setup before the loop, and stops the compiler from optimising away the body. Older code uses `for i := 0; i < b.N; i++`, which still works but needs `b.ResetTimer()` after setup and care to keep results alive.

Output columns: iterations, **ns/op** (nanoseconds per operation), and with `-benchmem` **B/op** (bytes allocated) and **allocs/op**. Benchmarks are noisy; run with `-count=10` and compare runs with `golang.org/x/perf/cmd/benchstat`. See [[profiling-go]] for what to do with the numbers.

### Examples

An **example function** `func ExampleReverse()` with a trailing `// Output:` comment is compiled, run as a test, checked against the output, and shown in the package's documentation on pkg.go.dev.

### Fuzzing

**Fuzzing** (Go 1.18+) automatically generates inputs to find crashes and broken invariants. A fuzz target is `func FuzzXxx(f *testing.F)`: you add **seed inputs** with `f.Add`, then `f.Fuzz` with a function taking `*testing.T` plus arguments. Under plain `go test` only the seeds run, so it acts as a regular test. With `go test -fuzz=FuzzXxx` the engine mutates inputs; any failing input is saved under `testdata/fuzz/FuzzXxx/` and replays forever after as a regression test.

Good fuzz properties: "never panics", "decode(encode(x)) == x", "result is always valid UTF-8".

```mermaid
flowchart LR
  W["write foo.go"] --> T["foo_test.go: TestXxx"]
  T --> R["go test ./..."]
  R -->|"FAIL"| W
  R -->|"ok"| RC["go test -race -cover"]
  RC --> B["BenchmarkXxx with -bench"]
  RC --> F["FuzzXxx with -fuzz"]
  F -->|"crash saved to testdata/fuzz"| T
```

### Test types at a glance

| Kind | Signature | Run by default? | Purpose |
| --- | --- | --- | --- |
| Test | `TestXxx(t *testing.T)` | Yes | Correctness |
| Benchmark | `BenchmarkXxx(b *testing.B)` | No, needs `-bench` | Speed and allocations |
| Fuzz | `FuzzXxx(f *testing.F)` | Seeds only; `-fuzz` to mutate | Find unexpected inputs |
| Example | `ExampleXxx()` | Yes, if it has `// Output:` | Docs that are verified |

## Example

Create a module: `go mod init example.com/textutil`, then add the files below.

### 1. A first test and a table-driven test with subtests

```go
// textutil.go
package textutil

import "strings"

// Slug turns "Hello, World!" into "hello-world".
func Slug(s string) string {
	var b strings.Builder
	dash := false
	for _, r := range strings.ToLower(s) {
		if ('a' <= r && r <= 'z') || ('0' <= r && r <= '9') {
			b.WriteRune(r)
			dash = false
		} else if !dash && b.Len() > 0 {
			b.WriteByte('-') // collapse runs of separators into one dash
			dash = true
		}
	}
	return strings.TrimSuffix(b.String(), "-")
}
```

```go
// textutil_test.go
package textutil

import "testing"

func TestSlug(t *testing.T) {
	tests := []struct {
		name, in, want string
	}{
		{"simple", "Hello World", "hello-world"},
		{"punctuation", "Hello, World!", "hello-world"},
		{"leading spaces", "   Go  1.24 ", "go-1-24"},
		{"empty", "", ""},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel() // safe: tc is per-iteration since Go 1.22
			if got := Slug(tc.in); got != tc.want {
				t.Errorf("Slug(%q) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}
```

```bash
go test -v -run TestSlug
```

```text
=== RUN   TestSlug
=== RUN   TestSlug/simple
=== PAUSE TestSlug/simple
...
--- PASS: TestSlug (0.00s)
    --- PASS: TestSlug/simple (0.00s)
    --- PASS: TestSlug/punctuation (0.00s)
    --- PASS: TestSlug/leading_spaces (0.00s)
    --- PASS: TestSlug/empty (0.00s)
PASS
ok  	example.com/textutil	0.002s
```

Note how spaces in subtest names become underscores.

### 2. Benchmark two implementations

```go
// bench_test.go
package textutil

import (
	"regexp"
	"strings"
	"testing"
)

var nonAlnum = regexp.MustCompile(`[^a-z0-9]+`)

func slugRegexp(s string) string { // the "obvious" version, for comparison
	return strings.Trim(nonAlnum.ReplaceAllString(strings.ToLower(s), "-"), "-")
}

func BenchmarkSlug(b *testing.B) {
	for b.Loop() { // Go 1.24+
		Slug("The Quick Brown Fox, Jumps Over 13 Lazy Dogs!")
	}
}

func BenchmarkSlugRegexp(b *testing.B) {
	for b.Loop() {
		slugRegexp("The Quick Brown Fox, Jumps Over 13 Lazy Dogs!")
	}
}
```

```bash
go test -run '^$' -bench . -benchmem   # -run '^$' skips normal tests
```

Numbers depend on your machine; the shape looks like:

```text
BenchmarkSlug-8          	 3140382	       377 ns/op	     168 B/op	       5 allocs/op
BenchmarkSlugRegexp-8    	  774330	      1380 ns/op	     233 B/op	       7 allocs/op
PASS
```

The `-8` suffix is `GOMAXPROCS`. The hand-written loop is roughly 3 to 4 times faster than the regexp and allocates less.

### 3. Fuzz for invariants, plus an example for the docs

```go
// fuzz_test.go
package textutil

import (
	"fmt"
	"strings"
	"testing"
)

func FuzzSlug(f *testing.F) {
	for _, seed := range []string{"Hello World", "", "--a--", "Ünïcødé"} {
		f.Add(seed) // seed corpus: also runs under plain go test
	}
	f.Fuzz(func(t *testing.T, s string) {
		got := Slug(s)
		if strings.HasPrefix(got, "-") || strings.HasSuffix(got, "-") {
			t.Errorf("Slug(%q) = %q has edge dash", s, got)
		}
		if strings.Contains(got, "--") {
			t.Errorf("Slug(%q) = %q has double dash", s, got)
		}
		if Slug(got) != got { // idempotent: slugging a slug changes nothing
			t.Errorf("not idempotent: %q -> %q", got, Slug(got))
		}
	})
}

func ExampleSlug() {
	fmt.Println(Slug("Hello, Gophers!"))
	// Output: hello-gophers
}
```

```bash
go test -fuzz FuzzSlug -fuzztime 10s
```

```text
fuzz: elapsed: 0s, gathering baseline coverage: 0/4 completed
fuzz: elapsed: 0s, gathering baseline coverage: 4/4 completed, now fuzzing with 8 workers
fuzz: elapsed: 3s, execs: 412345 (137000/sec), new interesting: 12 (total: 16)
fuzz: elapsed: 10s, execs: 1398210 (140000/sec), new interesting: 14 (total: 18)
PASS
ok  	example.com/textutil	10.2s
```

If the fuzzer had found a failing input, it would print it, save it under `testdata/fuzz/FuzzSlug/`, and `go test` would fail on it until fixed.

## Pitfalls

- **Using `t.Fatal` from a goroutine you started.** It only stops that goroutine, not the test, and can cause confusing results. Send errors back over a channel or use `t.Error`, then return.
- **Testing only the happy path.** Table tests make edge cases cheap: empty input, nil, zero, Unicode, very large values, invalid data. Add a row for every bug you fix.
- **Being fooled by the test cache.** `(cached)` means the code and inputs did not change, not that external systems still work. Use `-count=1` for tests touching networks or databases.
- **Benchmarks the compiler optimises away.** With the old `b.N` loop, an unused result may be eliminated and you measure nothing. Use `b.Loop()` (Go 1.24+), which keeps the body alive.
- **Timing setup inside a benchmark.** Expensive preparation inside the loop inflates ns/op. Do it before `b.Loop()`, or call `b.ResetTimer()` in the old style.
- **Flaky tests from shared state or real time.** Parallel subtests writing to a package-level variable race; `time.Sleep` makes timing tests unreliable. Run with `-race`, inject clocks, and for concurrent code consider `testing/synctest` (stable in Go 1.25), which runs goroutines in a bubble with a fake clock.
- **Chasing 100% coverage.** Coverage shows which lines ran, not whether you asserted anything meaningful. Aim for good coverage of logic and error paths.

> **Note:** Make `go test -race ./...` part of every CI run. It is the cheapest way to catch concurrency bugs that tests alone would pass.

## Revision questions

<details>
<summary>What is the difference between t.Error and t.Fatal?</summary>

`t.Error` records a failure and lets the test continue so you can see more problems. `t.Fatal` records a failure and stops the current test (or subtest) immediately.

</details>

<details>
<summary>Why are table-driven tests with t.Run the idiomatic style in Go?</summary>

Cases become data, so adding one is a single line; each case gets its own name, can be run alone with `-run Test/name`, can run in parallel, and a fatal failure only stops that case.

</details>

<details>
<summary>What does b.Loop() do better than the classic b.N loop?</summary>

It manages iteration count, automatically excludes setup before the loop from timing, and prevents the compiler from optimising away the loop body, so measurements are more reliable with less boilerplate. It needs Go 1.24+.

</details>

<details>
<summary>What happens to a fuzz input that makes the test fail?</summary>

The fuzzer minimises it, writes it to `testdata/fuzz/FuzzName/`, and reports the failure. From then on plain `go test` replays it as a regression test.

</details>

<details>
<summary>What would happen if your test file used package shop_test and tried to call an unexported function?</summary>

It would not compile: `shop_test` is a separate package that sees only exported identifiers. Use `package shop` for white-box tests, or export a helper via an `export_test.go` file in package `shop`.

</details>

<details>
<summary>Practical task: write a table-driven test for func Max(a, b int) int with three cases.</summary>

```go
func TestMax(t *testing.T) {
	for _, tc := range []struct{ a, b, want int }{
		{1, 2, 2}, {5, -3, 5}, {4, 4, 4},
	} {
		if got := Max(tc.a, tc.b); got != tc.want {
			t.Errorf("Max(%d, %d) = %d, want %d", tc.a, tc.b, got, tc.want)
		}
	}
}
```

</details>

## Related

- [[profiling-go]]
- [[http-servers-go]]
- [[sync-package]]
- [[project-layout-go]]
- [[backend/testing-backend]]
