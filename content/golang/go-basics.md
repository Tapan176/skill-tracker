---
title: "Go basics and tooling"
summary: "What Go is, how to install it, how modules and packages organise code, and the everyday commands: go run, build, test, fmt, vet and mod tidy. Start here before any other Go topic."
parent: null
order: 10
level: beginner
tags: [golang]
updated: 2026-12-06
sources:
  - https://go.dev/doc/install
  - https://go.dev/doc/tutorial/getting-started
  - https://go.dev/doc/code
  - https://go.dev/ref/mod
  - https://pkg.go.dev/cmd/go
  - https://go.dev/doc/go1.27
  - https://go.dev/doc/go1.26
---

## TL;DR

Go is a small, statically typed, compiled language from Google that builds a single native binary. Code lives in **packages** (one folder each), packages are grouped into a **module** (described by `go.mod`), and one `go` command does everything: `go run` to try code, `go build` to produce a binary, `go test` to test, `gofmt`/`go vet` to keep code tidy and correct, and `go mod tidy` to manage dependencies. Every program starts in `func main()` inside `package main`.

## Core idea

### What Go is and why it exists

Go (often called **Golang** because of the website golang.org, now go.dev) was designed at Google and released as open source in 2009. Its designers wanted a language that compiles fast, is easy to read in large teams, and handles many simultaneous tasks well (servers, command-line tools, cloud infrastructure). Docker, Kubernetes and Terraform are all written in Go.

A few properties shape everything else you will learn:

- **Statically typed**: every variable has a type known at compile time. The compiler rejects `"5" + 3` before the program ever runs.
- **Compiled**: the `go` tool turns your source into a **native binary**, a machine-code file your operating system runs directly. There is no interpreter or virtual machine to install on the target machine.
- **Garbage collected**: you do not free memory by hand. A **garbage collector (GC)** finds memory that is no longer used and reclaims it (see [[pointers-memory]]).
- **Small on purpose**: Go has 25 keywords, one loop keyword (`for`), and no classes or inheritance. Many design choices trade cleverness for readability.
- **Concurrency built in**: lightweight threads called **goroutines** and **channels** to pass data between them are part of the language (see [[goroutines-and-channels]]).

Go releases a new major version every six months (February and August). As of December 2026 the current stable release is **Go 1.27** (August 2026). Go promises **backward compatibility**: code written for Go 1.0 still compiles today.

### Installing Go

Download the installer for your OS from go.dev/dl, or use a package manager (`brew install go` on macOS, `winget install GoLang.Go` on Windows). Then check it works:

```bash
go version      # prints e.g. "go version go1.27.x darwin/arm64"
go env GOPATH   # where downloaded modules are cached, usually ~/go
```

You do not need to set `GOPATH` or put your code in any special folder. Since **modules** became the default (Go 1.16), a project can live anywhere on disk.

A useful related feature is **toolchain switching**: if a project's `go.mod` says it needs a newer Go than the one installed, the `go` command (since 1.21) can download and use the right toolchain automatically.

### Packages, modules and the `go.mod` file

These three words are easy to confuse, so here they are side by side:

| Term | What it is | Where you see it |
| --- | --- | --- |
| **Package** | A folder of `.go` files that are compiled together and share one namespace | `package greet` at the top of each file |
| **Module** | A collection of packages released and versioned together | The folder containing `go.mod` |
| **Module path** | The module's unique name, usually a repository URL | `module github.com/tapan/hello` in `go.mod` |
| **Import path** | Module path plus the folder of a package inside it | `import "github.com/tapan/hello/greet"` |

Rules that follow from this:

- All `.go` files in one folder must declare the **same package name**.
- A package called `main` is special: it builds into an executable, and it must contain `func main()`, the **entry point** where the program starts.
- Any other package name produces a **library** package that other code imports.
- A name starting with an **uppercase letter** (`Hello`, `MaxSize`) is **exported**, meaning visible to other packages. A lowercase name (`helper`) is **unexported**, private to its package. There are no `public`/`private` keywords; capitalisation is the rule.

`go.mod` records the module path, the minimum Go version, and dependencies:

```text
module github.com/tapan/hello

go 1.26

require github.com/google/uuid v1.6.0
```

Next to it, `go.sum` stores **checksums** (cryptographic hashes) of every dependency so a build fails if downloaded code was tampered with. Commit both files.

### The `go` command

One binary does nearly everything. The table lists the commands you will use daily:

| Command | What it does |
| --- | --- |
| `go mod init <path>` | Create a new module (writes `go.mod`) |
| `go run .` | Compile the current package to a temporary binary and run it |
| `go build` | Compile and write the binary into the current folder |
| `go install` | Compile and put the binary in `$GOPATH/bin` (or `$GOBIN`) |
| `go test ./...` | Run all tests in this module (`./...` means "this folder and all below") |
| `go fmt ./...` / `gofmt -w .` | Rewrite files in the one official style |
| `go vet ./...` | Report suspicious code the compiler allows, like wrong `Printf` verbs |
| `go get pkg@version` | Add or change a dependency in `go.mod` |
| `go mod tidy` | Add missing and remove unused dependencies |
| `go doc fmt.Println` | Show documentation in the terminal |
| `go fix ./...` | Update code to newer idioms (rewritten as "modernizers" in Go 1.26) |

```mermaid
flowchart LR
  SRC["main.go + go.mod"] --> FMT["gofmt / go vet"]
  FMT --> COMPILE["go build"]
  COMPILE --> BIN["native binary"]
  SRC --> RUN["go run ."]
  RUN --> TMP["temp binary, executed"]
  SRC --> TEST["go test ./..."]
```

### Anatomy of a Go file

Every Go source file has the same three-part shape: a **package clause**, then **imports**, then **declarations** (functions, types, variables, constants).

```mermaid
flowchart TD
  A["package main"] --> B["import block"]
  B --> C["top-level declarations"]
  C --> D["func main()"]
  D --> E["program exits when main returns"]
```

The compiler is strict in two ways beginners notice immediately: an **unused import** is a compile error, and an **unused local variable** is a compile error. This keeps code clean but means you cannot leave half-finished lines around.

### Cross-compiling

Because Go builds native binaries, you choose the target with two environment variables: **GOOS** (operating system) and **GOARCH** (CPU architecture). From a Mac you can build a Linux server binary with `GOOS=linux GOARCH=amd64 go build`. No extra toolchain is needed for pure-Go code.

## Explained simply

Think of a Go project like a bookshelf.

- A **package** is one book. All its pages (`.go` files) are bound together, and the title on the spine is the package name.
- A **module** is the whole bookshelf, labelled with an address (the module path) so others can find it. `go.mod` is the label plus a list of other bookshelves (dependencies) you borrowed books from.
- Capitalised words in a book are the ones written in the table of contents: other books can refer to them. Lowercase words are notes in the margins, only for that book.
- The `go` command is a librarian who can read a book aloud (`go run`), print a bound copy you can give away (`go build`), check it for typos (`go vet`), and reformat every page to the house style (`gofmt`).

And `package main` with `func main()` is the book that says "start reading here".

## Example

### 1. Hello, world as a module

```bash
mkdir hello && cd hello
go mod init example.com/hello   # module path; a repo URL in real projects
```

Create `main.go`:

```go
// Package main builds an executable program.
package main

import "fmt" // fmt = formatted I/O from the standard library

func main() {
	fmt.Println("Hello, Go!")
	fmt.Printf("%d + %d = %d\n", 2, 3, 2+3) // %d formats an integer
}
```

```bash
go run .      # compile to a temp location and run
go build      # writes an executable named "hello" (hello.exe on Windows)
./hello
```

Expected output (for each run):

```text
Hello, Go!
2 + 3 = 5
```

### 2. A second package inside the module

Now split code into a library package. Folder layout:

```text
hello/
├── go.mod
├── main.go
└── greet/
    └── greet.go
```

`greet/greet.go`:

```go
package greet

import "strings"

// Hello is exported (capital H), so main can call it.
func Hello(name string) string {
	return "Hello, " + titleCase(name) + "!"
}

// titleCase is unexported (lowercase), usable only inside package greet.
func titleCase(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
```

`main.go`:

```go
package main

import (
	"fmt"

	"example.com/hello/greet" // module path + folder name
)

func main() {
	fmt.Println(greet.Hello("tapan"))
	// greet.titleCase("x") would fail: "undefined: greet.titleCase"
}
```

Expected output of `go run .`:

```text
Hello, Tapan!
```

### 3. Add a dependency, a test, and run the tools

Add a third-party module and a test, the everyday real-world loop.

```bash
go get github.com/google/uuid@latest   # adds a require line to go.mod and go.sum
```

`main.go`:

```go
package main

import (
	"fmt"

	"example.com/hello/greet"
	"github.com/google/uuid"
)

func main() {
	id := uuid.New() // random version-4 UUID
	fmt.Println(greet.Hello("tapan"), "request id length:", len(id.String()))
}
```

`greet/greet_test.go` (test files end in `_test.go` and are ignored by `go build`):

```go
package greet

import "testing"

func TestHello(t *testing.T) {
	got := Hello("go")
	want := "Hello, Go!"
	if got != want {
		t.Errorf("Hello(%q) = %q, want %q", "go", got, want)
	}
}
```

```bash
gofmt -l .        # lists files that are not formatted (empty = all good)
go vet ./...      # static checks
go test ./...     # run every test in the module
go mod tidy       # keep go.mod and go.sum in sync with the imports
go run .
```

Expected output:

```text
?   	example.com/hello	[no test files]
ok  	example.com/hello/greet	0.002s
Hello, Tapan! request id length: 36
```

The timing number will differ on your machine, and the order of the `?` and `ok` lines follows package order.

## Pitfalls

- **Running `go run main.go` in a multi-file package.** It compiles only that one file, so functions in sibling files are "undefined". Use `go run .` to compile the whole package.
- **Mismatched import path.** The import must be the module path from `go.mod` plus the folder, not the folder alone. `import "greet"` fails; `import "example.com/hello/greet"` works.
- **Expecting lowercase names to be visible.** `greet.helper()` will not compile from another package. Capitalise anything another package needs.
- **Unused imports and variables.** These are compile errors, not warnings. Delete them, or use the blank identifier `_` temporarily (`_ = x`). Most editors with `gopls` (the Go language server) add and remove imports on save.
- **Hand-editing `go.mod` and forgetting `go.sum`.** Let `go get` and `go mod tidy` edit them, and commit both files together.
- **Fighting the formatter.** Go code is formatted by `gofmt`, tabs and all. Configure your editor to run it on save instead of arguing about style.
- **Two `package` names in one folder.** Every non-test file in a folder must declare the same package. (A test file may use `package foo_test` for black-box tests; that is the one exception.)

> **Note:** "Module = `go.mod` folder, package = any folder of `.go` files, import path = module path + folder". If you remember that sentence, almost every "cannot find package" error becomes easy to fix.

## Revision questions

<details>
<summary>What is the difference between a package and a module?</summary>

A package is one folder of `.go` files compiled together under one name. A module is a versioned collection of packages, rooted at the folder containing `go.mod`, and its module path is the prefix of every package's import path.

</details>

<details>
<summary>What makes a Go program executable rather than a library?</summary>

It is in `package main` and defines `func main()`. `go build` on that package produces a binary; any other package name produces an importable library.

</details>

<details>
<summary>How does Go decide whether a function is visible from another package?</summary>

By the first letter of its name. Uppercase means exported (public); lowercase means unexported (private to the package). There are no access-modifier keywords.

</details>

<details>
<summary>Why commit go.sum, and what would happen if a dependency's code changed on the server?</summary>

`go.sum` holds checksums of every dependency version. If the downloaded code does not match the recorded hash, the `go` command refuses to build, protecting you from tampered or silently changed dependencies.

</details>

<details>
<summary>What is the difference between go run, go build and go install?</summary>

`go run` compiles to a temporary location and runs immediately, keeping no binary. `go build` writes the binary into the current folder. `go install` writes it into `$GOBIN` (default `$GOPATH/bin`) so it is on your PATH.

</details>

<details>
<summary>What would happen if you declared a variable you never use?</summary>

Compilation fails with "declared and not used". Go treats unused local variables and imports as errors to keep code clean.

</details>

<details>
<summary>Practical: build your hello program for Linux on ARM from any machine. What command?</summary>

`GOOS=linux GOARCH=arm64 go build -o hello-linux-arm64 .` Setting `GOOS` and `GOARCH` cross-compiles without any extra toolchain for pure-Go code.

</details>

## Related

- [[go-syntax-and-types]]
- [[control-flow-go]]
- [[functions-go]]
- [[project-layout-go]]
- [[testing-go]]
