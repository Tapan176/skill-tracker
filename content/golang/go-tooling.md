---
title: "The go command and toolchain"
summary: "The everyday Go toolchain: go build, run and install, go vet, gofmt and goimports, golangci-lint, go generate, build tags, cross-compiling with GOOS and GOARCH, injecting versions with -ldflags, and the go and toolchain directives in go.mod."
parent: go-basics
order: 50
level: beginner
tags: [golang, tooling, build, cross-compilation]
updated: 2026-12-09
sources:
  - https://go.dev/doc/cmd
  - https://pkg.go.dev/cmd/go
  - https://go.dev/doc/toolchain
  - https://pkg.go.dev/cmd/link
  - https://go.dev/blog/generate
  - https://golangci-lint.run/
---

## TL;DR

Go ships with one command, `go`, that builds, runs, tests, formats, vets and installs code, so you rarely need external build tools. Use `go run` while developing, `go build` for binaries, `go vet` and `gofmt` to catch mistakes and keep style uniform, `go generate` to run code generators, **build tags** to select files per platform, and `GOOS`/`GOARCH` to cross-compile for another operating system with no extra setup. `-ldflags "-X ..."` stamps a version into the binary, and the `go`/`toolchain` lines in `go.mod` pin which compiler is used.

## Explained simply

### The problem, before any jargon

To turn source code into a program people can run, a lot has to happen: find the libraries the code depends on, compile every file, link the pieces into one executable, and do it again for each kind of computer you want to support. Along the way you also want the code formatted consistently, obvious mistakes caught before they reach users, and a way to tell which version of the program someone is running.

In many languages each of those jobs needs a separate tool, chosen and configured by hand: a build system, a formatter, a linter, a cross-compiler, a script to stamp versions. Go took a different route. One program, called `go`, comes with the language and does nearly all of it. This topic is a tour of that one command and the handful of extra tools around it.

### The picture to keep in your head

Think of the `go` command as the **foreman of a workshop**. You hand over a folder of source files and say what you want.

- A **package** is one folder of `.go` files; a **module** is a project made of packages, described by a `go.mod` file at its root. Most commands take a pattern saying which packages to work on: `.` means "this folder", `./...` means "this folder and everything below it".
- "Try it now and throw it away" is `go run .`: compile to a temporary place, run, delete.
- "Give me a finished product" is `go build`: write an **executable** (a binary file the computer can run directly).
- "Put the product on the shared shelf" is `go install`: build and copy the binary to `~/go/bin`, which you add to your `PATH` so any terminal can run it.
- Before shipping, the foreman can **tidy the paperwork** (`gofmt` rewrites code into Go's one standard layout, with nothing to configure) and send in an **inspector** (`go vet` reports code that compiles but is very likely wrong).
- **Sticky notes on files** say "only use me on Linux" or "only when the `integration` flag is on". These are **build tags** (also called build constraints), written as a `//go:build` line at the top of a file.
- An **engraver** at the end writes the version number onto the finished product: the linker flag `-ldflags "-X ..."`.
- An **instruction card pinned to the project** says which foreman version to use: the `go` and `toolchain` lines in `go.mod`. If your installed Go is older, the `go` command downloads the right one automatically (since Go 1.21).

Where the analogy stretches: the foreman can build for a completely different machine just by changing two labels. That is **cross-compilation**, and it needs no extra tools.

### Step by step: from new folder to a release for two platforms

You are writing a tiny program, `app`, that prints its version and the platform it was built for. You develop on Linux and need to hand a colleague a Windows build.

1. **Create the module.** `go mod init example.com/demo` writes a `go.mod` naming the module and the minimum Go version, for example `go 1.24`.
2. **Write the code.** `main.go` declares `var version = "dev"` and `var commit = "none"` (string variables, not constants, so the linker can replace them later) and prints them. You also add two files: `platform_linux.go` with the tag `//go:build linux`, and `platform_other.go` with `//go:build !linux` (the `!` means "not"). Each defines a `platform()` function returning a different message. Exactly one of them is compiled in any build.
3. **Try it.** `go run .` prints:

```text
app dev (none)
Linux build
```

   The version is still the default `dev`, and the Linux file was chosen because you are on Linux.
4. **Tidy and inspect.** `gofmt -l .` lists files whose layout is off; silence means all good. `go vet ./...` checks for suspicious code. If you had written `fmt.Printf("%d", "text")`, vet would answer `Printf format %d has arg "text" of wrong type string`, a bug the compiler alone does not catch.
5. **Build with a version stamp.**

```bash
go build -trimpath -ldflags "-X main.version=1.4.2 -X main.commit=abc123 -s -w" -o app .
./app
```

   Output now begins `app 1.4.2 (abc123)`. `-X main.version=1.4.2` overwrote the variable at link time; `-s -w` stripped debug data to shrink the file; `-trimpath` removed your local folder paths from the binary.
6. **Cross-compile for Windows.**

```bash
GOOS=windows GOARCH=amd64 go build -o app.exe .
```

   **`GOOS`** is the target operating system and **`GOARCH`** the target CPU type. Because `GOOS` is now `windows`, the tag `linux` is false and `!linux` is true, so `platform_other.go` is compiled instead. The Windows binary prints `non-Linux build`, even though you built it on Linux.

| Build | GOOS | File chosen | version printed |
| --- | --- | --- | --- |
| `go run .` | linux | platform_linux.go | dev |
| `go build -ldflags ...` | linux | platform_linux.go | 1.4.2 |
| `GOOS=windows go build` | windows | platform_other.go | dev (no -X given) |

Notice the last row: the Windows build did not get the version, because the `-ldflags` flag was not passed that time. Each build command needs its own flags, which is why release scripts set them once in a variable.

### Why cross-compiling is so easy, and when it is not

Go's compiler already knows how to produce code for every supported pair; `go tool dist list` prints them all (48 pairs on Go 1.24). The catch is **cgo**, Go's way of calling C code. If your code or a dependency uses C, building for another platform needs a C cross-compiler too. Setting `CGO_ENABLED=0` turns cgo off and gives a **static binary** (one file with no outside library needs), which is also ideal for tiny container images.

### The helpers in one sentence each

- **`goimports`**: `gofmt` plus adding missing imports and removing unused ones; editors usually run it on save.
- **`golangci-lint`**: a separate tool that runs dozens of extra checkers at once; pin its version in CI because it is not part of Go.
- **`go generate`**: runs commands written in `//go:generate` comments (for example `stringer` to create names for enum values); it only runs when you call it, never during `go build`, and you commit what it produces.
- **`go env`**: shows settings such as `GOOS`, `GOARCH` and where downloaded modules live.
- **`go version -m app`**: shows the build information Go embedded in a binary, including the commit it was built from.

### How you will use this

- During development: `go run .` and `go test ./...`.
- In CI: `gofmt -l .` (fail if it prints anything), `go vet ./...`, and optionally `golangci-lint run`.
- For releases: `go build -trimpath -ldflags "-X main.version=$VERSION"` once per `GOOS`/`GOARCH` pair.
- For platform-specific code: file names like `file_windows.go` or a `//go:build` line, followed by a blank line before `package`.
- When a teammate's build says it needs a newer Go: check the `go` and `toolchain` lines in `go.mod`; the `go` command will usually fetch the right version itself.

## Core idea

### One command, many subcommands

The **Go toolchain** is the set of programs installed with Go: the compiler, linker, formatter and the `go` command that orchestrates them. The `go` command works on **packages** (directories of `.go` files) and **modules** (see [[go-modules]]), so most commands take a package pattern such as `.` (current package), `./...` (current directory and everything below it) or an import path.

| Command | What it does |
| --- | --- |
| `go run .` | compiles to a temp location and runs it; the binary is thrown away |
| `go build` | compiles; for `package main` writes an executable, otherwise only checks it compiles |
| `go install` | builds and puts the binary in `$GOBIN` (default `$GOPATH/bin`, usually `~/go/bin`) |
| `go test` | builds and runs tests (see [[testing-go]]) |
| `go vet` | static analysis for suspicious code |
| `go fmt` | runs `gofmt -l -w` on packages |
| `go generate` | runs commands named in `//go:generate` comments |
| `go env` | prints toolchain settings such as `GOOS`, `GOARCH`, `GOMODCACHE` |
| `go version` | prints the toolchain version; `go version -m binary` prints the build info embedded in a binary |
| `go doc` | shows documentation from the terminal, e.g. `go doc strings.Builder` |
| `go tool` | runs low-level tools, and since Go 1.24 also tools declared in `go.mod` with the `tool` directive |

```mermaid
flowchart LR
  SRC["*.go files"] --> VET["go vet / lint"]
  SRC --> FMT["gofmt"]
  SRC --> GEN["go generate"]
  GEN --> SRC
  SRC --> BUILD["go build"]
  BUILD --> BIN["executable"]
  BIN --> INST["go install: copy to GOBIN"]
```

### build, run and install

`go build` with no arguments builds the package in the current directory. The binary is named after the module's last path element (or the directory). Useful flags:

- `-o name` sets the output file.
- `-v` prints package names as they compile; `-x` prints every command the toolchain runs.
- `-race` enables the **race detector** (needs cgo on most platforms, slows the program 5 to 10 times).
- `-trimpath` removes local file system paths from the binary, giving reproducible builds.
- `-ldflags` passes flags to the linker; `-gcflags` passes flags to the compiler.

The build **cache** stores compiled packages, so a second build of unchanged code is nearly instant; `go clean -cache` empties it.

`go install example.com/tool@latest` downloads, builds and installs a program from a module without touching your current `go.mod`. Make sure `~/go/bin` is on your `PATH`.

### Formatting: gofmt and goimports

**`gofmt`** rewrites source into the one canonical Go layout (tabs for indentation, spacing, sorted import blocks). There is nothing to configure, which ends style arguments. Run `gofmt -l .` to list unformatted files, `gofmt -w .` to fix them, and `gofmt -s -w .` to also apply simplifications such as `[]T{T{1}}` to `[]T{{1}}`. **`goimports`** (from `golang.org/x/tools`) does everything gofmt does and also adds missing imports and removes unused ones; most editors run it on save through the `gopls` language server.

### Static checks: go vet and golangci-lint

**`go vet`** reports code that compiles but is probably wrong: `Printf` format mismatches, copying a `sync.Mutex`, unreachable code, misuse of struct tags, loop variables captured by goroutines (in older semantics), and the `string(int)` conversion. `go test` automatically runs a small subset of vet checks. Add `go vet ./...` to continuous integration.

**golangci-lint** is a community tool that runs dozens of linters (`staticcheck`, `errcheck`, `gosec`, `revive`, `govet` and more) in parallel with caching. It is configured with a `.golangci.yml` file (version 2 of the config format uses `version: "2"` at the top) listing which linters to enable. It is not part of the Go distribution, so pin its version in CI.

Since Go 1.24 you can track dev tools in `go.mod` itself:

```text
go get -tool honnef.co/go/tools/cmd/staticcheck@latest   # adds a tool directive
go tool staticcheck ./...                                # runs the pinned version
```

### go generate

Go has no macro system. Instead, **`go generate`** scans files for comments of the form `//go:generate command args` and runs each command in the package's directory. It never runs automatically during `go build`; you run it explicitly and commit the generated files. Typical uses: `stringer` (string names for enums), `mockgen` or `mockery` (mocks), `sqlc` and protobuf compilers. By convention generated files start with `// Code generated ... DO NOT EDIT.` so tools skip linting them.

### Build tags and file naming

A **build constraint** (also called a **build tag**) tells the compiler to include a file only in certain builds. Write a line before the `package` clause, followed by a blank line:

```go
//go:build linux && amd64
```

The expression supports `&&`, `||`, `!` and parentheses. Tags come from the platform (`linux`, `windows`, `darwin`, `amd64`, `arm64`, `cgo`), from Go release tags (`go1.21` means "toolchain at least 1.21"), and from your own `-tags` flag, for example `go build -tags integration`.

File names also act as implicit constraints: `file_linux.go` builds only on Linux, `file_windows_amd64.go` only on Windows on amd64, and `file_test.go` only for tests. This is how the standard library keeps OS-specific code apart.

### Cross-compilation

Go's compiler is itself a cross-compiler. Set two environment variables and build:

- **`GOOS`**: target operating system (`linux`, `windows`, `darwin`, `freebsd`, `js`, `wasip1`...).
- **`GOARCH`**: target CPU architecture (`amd64`, `arm64`, `386`, `arm`, `riscv64`, `wasm`...).

`go tool dist list` prints every valid pair. As long as your code and dependencies do not use **cgo** (C code), no other compiler or SDK is needed. With cgo enabled, cross-compiling needs a C cross-compiler, so many projects set `CGO_ENABLED=0` to get a static, portable binary, ideal for minimal container images.

### Injecting a version with -ldflags

The linker can overwrite a package-level **string variable** at link time with `-X importpath.name=value`. This stamps a version, commit hash or build date into a binary without editing source:

```go
// in package main
var version = "dev" // must be a string variable, not a const
```

```text
go build -ldflags "-X main.version=1.4.2 -s -w" -o app .
```

`-s` strips the symbol table and `-w` strips DWARF debug info, shrinking the binary. For modules the Go tool also embeds VCS information automatically since Go 1.18, readable through `runtime/debug.ReadBuildInfo()` or `go version -m app`, so `-X` is only needed when you want a custom format.

### The go and toolchain directives

`go.mod` contains a `go` line giving the minimum Go language version the module needs, for example `go 1.24`. Since Go 1.21 this line is **enforced**, and it can carry a patch version (`go 1.24.3`). A separate optional **`toolchain`** line, such as `toolchain go1.24.7`, suggests the exact toolchain to use.

Go 1.21 introduced **toolchain switching**: if your installed `go` is older than the module requires, the `go` command downloads the needed toolchain (verified through the checksum database) and runs it. The `GOTOOLCHAIN` environment variable controls this: `local` forbids switching, `auto` (the default) switches when `go.mod` demands it, and `go1.25.0+auto` sets a minimum. Change them with `go get go@1.25.0` or `go get toolchain@go1.25.0`. Newer releases are always used with the **`go` line deciding the language features** (for example, per-iteration loop variables appeared with `go 1.22`).

## Example

### Example 1: build with a version stamp and inspect it

```go
// main.go
package main

import (
	"fmt"
	"runtime"
	"runtime/debug"
)

// Overridden at link time with -ldflags "-X main.version=..."
var (
	version = "dev"
	commit  = "none"
)

func main() {
	fmt.Printf("app %s (%s)\n", version, commit)
	fmt.Println(runtime.GOOS, runtime.GOARCH, runtime.Version())

	// ReadBuildInfo exposes module and VCS data embedded by the go tool
	if bi, ok := debug.ReadBuildInfo(); ok {
		fmt.Println("main module:", bi.Main.Path)
	}
}
```

```bash
mkdir demo && cd demo && go mod init example.com/demo   # create a module
go run .                                                 # uses the defaults
go build -trimpath -ldflags "-X main.version=1.4.2 -X main.commit=abc123 -s -w" -o app .
./app
```

Expected output (the last line depends on your platform and Go version):

```text
app dev (none)
linux amd64 go1.24.7
main module: example.com/demo
app 1.4.2 (abc123)
linux amd64 go1.24.7
main module: example.com/demo
```

The first three lines come from `go run .`; the next three from `./app`. In a real pipeline you would set the values from `git describe --tags` and `git rev-parse --short HEAD`.

### Example 2: build tags and cross-compiling

Create three files in one package. Only one of the first two is compiled on each platform.

```go
// platform_linux.go
//go:build linux

package main

func platform() string { return "Linux build" }
```

```go
// platform_other.go
//go:build !linux

package main

func platform() string { return "non-Linux build" }
```

```go
// main.go
package main

import "fmt"

func main() { fmt.Println(platform()) }
```

```bash
go run .                                       # host is Linux in this example
GOOS=windows GOARCH=amd64 go build -o app.exe . # cross-compile for Windows
GOOS=darwin  GOARCH=arm64 go build -o app-mac . # Apple silicon macOS
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -o app-arm . # static ARM64 Linux binary
file app.exe app-mac                           # shows what each file is
go tool dist list | grep -c .                  # number of supported OS/ARCH pairs
```

Expected output (the `file` text varies by system, and the last number by Go version (48 on Go 1.24)):

```text
Linux build
app.exe: PE32+ executable (console) x86-64, for MS Windows
app-mac: Mach-O 64-bit executable arm64
48
```

The Windows build picked `platform_other.go` because `!linux` was true for `GOOS=windows`, even though you compiled on Linux.

### Example 3: go generate, vet and gofmt in a workflow

```go
// color.go
package main

import "fmt"

//go:generate stringer -type=Color

// Color is an enum; stringer will generate color_string.go with a String method.
type Color int

const (
	Red Color = iota
	Green
	Blue
)

func main() {
	fmt.Println(Green) // uses the generated String method
}
```

```bash
go install golang.org/x/tools/cmd/stringer@latest  # install the generator
go generate ./...                                  # runs: stringer -type=Color
go run .
gofmt -l .                                         # list files that need formatting
go vet ./...                                       # static analysis, silent when clean
```

Expected output:

```text
Green
```

`gofmt -l .` and `go vet ./...` print nothing when everything is fine. If you add `fmt.Printf("%d", "text")`, vet reports `Printf format %d has arg "text" of wrong type string`. A single bad `gofmt -l` line, such as `color.go`, means that file is not formatted; run `gofmt -w color.go`.

## Pitfalls

- **Forgetting the blank line after `//go:build`.** Without an empty line before `package`, the comment is treated as the package doc and the constraint is ignored. Always leave a blank line, and run `go vet`, which reports malformed constraints.
- **`-X` on the wrong target.** `-X` works only on package-level `string` variables that are not initialised with a function call, and the path must be the full import path (`example.com/app/internal/buildinfo.Version`), not the directory. For package `main` use `main.version`. Constants and non-strings are silently unchanged.
- **Cross-compiling with cgo.** Setting only `GOOS`/`GOARCH` while code uses cgo fails with compiler errors or builds a broken binary. Either set `CGO_ENABLED=0` (and prefer pure Go dependencies such as `modernc.org/sqlite`) or supply a C cross-compiler via `CC`.
- **Running `go generate` and expecting it in `go build`.** It is never automatic. Commit generated files so consumers can `go get` without needing the generator, and add a CI step that runs `go generate ./...` followed by `git diff --exit-code`.
- **Unpinned linter versions.** A new golangci-lint release adds checks and breaks CI unexpectedly. Pin its version, or use the `tool` directive (Go 1.24+) so the whole team uses identical versions.
- **Misreading the `go` line.** `go 1.24` in `go.mod` is a minimum requirement, not a recommendation, and raising it forces everyone, and everyone who imports your library, onto a newer toolchain. Keep it as low as your code truly needs for libraries.
- **Using `go build ./...` to produce a binary.** With multiple packages the result is discarded; name the main package, for example `go build -o bin/app ./cmd/app`.

> **Note:** `go install pkg@version` ignores the current directory's `go.mod`, which is exactly why it is the right way to install tools, while `go get` changes your module's dependencies. Since Go 1.17 `go get` no longer builds or installs programs.

## Revision questions

<details>
<summary>What is the difference between go run, go build and go install?</summary>

`go run` compiles to a temporary location, runs the program and discards the binary. `go build` compiles and leaves an executable in the current directory (for `package main`). `go install` builds and copies the executable into `$GOBIN` (default `~/go/bin`) so you can run it from your `PATH`.

</details>

<details>
<summary>How do you cross-compile a Go program for Windows on a Linux machine?</summary>

Set the target through environment variables: `GOOS=windows GOARCH=amd64 go build -o app.exe .`. No extra toolchain is needed if the code does not use cgo; if it does, you also need a C cross-compiler, or set `CGO_ENABLED=0` and use pure Go dependencies.

</details>

<details>
<summary>How do you embed a version string into a binary at build time?</summary>

Declare `var version = "dev"` in package main and build with `go build -ldflags "-X main.version=1.2.3"`. The linker overwrites the string variable. The variable must be a package-level string, not a constant.

</details>

<details>
<summary>What does a //go:build line do and where must it go?</summary>

It is a build constraint that includes the file only when its boolean expression is true, for example `//go:build linux && amd64` or `//go:build integration` with `-tags integration`. It must appear before the `package` clause and be followed by a blank line.

</details>

<details>
<summary>What do the go and toolchain lines in go.mod mean?</summary>

The `go` line is the minimum Go version the module requires and also selects language semantics (such as per-iteration loop variables from 1.22). The optional `toolchain` line suggests the exact toolchain; since Go 1.21 the `go` command can download and switch to the required toolchain automatically, controlled by `GOTOOLCHAIN`.

</details>

## Related

- [[go-basics]] for installing Go and writing your first program
- [[go-modules]] for `go.mod`, dependencies and versioning
- [[project-layout-go]] for where `cmd/` and `internal/` packages live
- [[testing-go]] for `go test`, which shares flags like `-race` and `-tags`
- [[profiling-go]] for `go build -gcflags` and `pprof` based analysis
- [[escape-analysis-gc]] for the `-gcflags=-m` compiler diagnostics
