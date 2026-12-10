---
title: "Project layout and packages"
summary: "How Go code is organised: packages and import paths, exported names, modules and go.mod, the internal/ and cmd/ conventions, semantic import versioning for v2+, go get and go mod tidy, go.sum, proxies, workspaces and the tool directive."
parent: null
order: 80
level: intermediate
tags: [golang]
updated: 2026-12-09
sources:
  - https://go.dev/doc/modules/layout
  - https://go.dev/ref/mod
  - https://go.dev/doc/code
  - https://go.dev/doc/modules/managing-dependencies
  - https://go.dev/doc/modules/version-numbers
  - https://go.dev/blog/v2-go-modules
  - https://go.dev/doc/tutorial/workspaces
  - https://go.dev/doc/go1.24
---

## TL;DR

A **package** is a directory of `.go` files compiled together; a **module** is a tree of packages with a `go.mod` file at its root that names the module and pins its dependencies. Capitalised names are exported, everything else is private to the package, and anything under an `internal/` directory can only be imported by code near it. Executables live in `cmd/<name>/`. Dependencies are added with `go get`, cleaned with `go mod tidy`, and verified by `go.sum`. Major versions 2 and up change the import path (`/v2`). Start flat and add structure only when you need it.

## Explained simply

### The problem, before any jargon

A program that fits in one file needs no organisation. Real programs do not stay that small. You split code into pieces, you reuse code written by other people, you build more than one program from the same code (a web server and a background worker), and you want some pieces to be private so you can change them without breaking anyone. Every language needs answers to four questions: how do I group code, how does one piece find another, how do I say what is private, and how do I pin exactly which version of someone else's code I use?

Go answers all four with a small set of rules that the compiler and the `go` command enforce. Most "cannot find package", "not allowed" and "import cycle" errors come from not knowing these rules, so it pays to learn them before your project grows.

### The picture to keep in your head

Think of a module as a **published book**.

- The book's chapters are **packages**. A package is one directory of `.go` files compiled together. Each file starts with `package name`, and by convention the name matches the directory (files in `internal/store/` say `package store`).
- The pages of a chapter are the `.go` files inside the directory.
- The book has a title and catalogue number on the cover. That is the **module path**, written on the first line of a file called **`go.mod`** at the root of the project (for example `module example.com/shop`). It is usually the repository URL. The whole tree under that root is the **module**: a set of packages versioned and released together.
- To cite a chapter, you use the catalogue number plus the chapter's folder. That is the **import path**: `example.com/shop/internal/price`.
- Words written in capitals are in the book's index: anyone may look them up. In Go, a name starting with an uppercase letter (`price.WithVAT`) is **exported**, visible to other packages. A lowercase name (`price.round`) is **unexported**, usable only inside its own package. There are no `public` or `private` keywords.
- The bibliography lists other books you quote and the exact edition of each. These are the **`require`** lines in `go.mod`, each a **dependency** with a version. A fingerprint of each edition goes in **`go.sum`**, so a swapped copy is detected.
- The author's private notebook is bound into the back of the book. Chapters of this book may refer to it, but other authors may not quote it. That is a directory named **`internal/`**: the compiler only lets code rooted at the parent of `internal` import it.
- When a book changes so much that old citations stop making sense, it is published as "Volume 2" with a new catalogue number. In Go, major version 2 and up adds `/v2` (or `/v3`...) to the module path, so old and new users keep working. This is **semantic import versioning**.

Where the analogy breaks: chapters in a book can refer back and forth freely. Go packages cannot: if `a` imports `b`, then `b` may not import `a`, directly or through others. That is an **import cycle** and it is a compile error.

### Step by step: growing a small shop project

1. **One file.** `go mod init example.com/shop` writes `go.mod`. Add `main.go` with `package main` and `func main()`. `go run .` works. This is the right layout for a tiny tool; do not add folders yet.
2. **Pull out a package.** Money logic is getting long, so move it to `internal/price/price.go` with `package price`. It defines `type Cents int64`, an exported `WithVAT` and an unexported helper `round`.
3. **Import it.** In `main.go`, write `import "example.com/shop/internal/price"`. The `go` command reads the module path from `go.mod`, sees the import starts with it, and looks in the folder `internal/price`. Now `price.WithVAT(1999, 20)` is allowed. `price.round(...)` is not: lowercase, so unexported.
4. **Check the arithmetic.** 1999 cents at 20 percent VAT: 1999 × 20 = 39,980; dividing by 100 with rounding gives 400 (399.8 rounds up); 1999 + 400 = 2399, printed as `23.99`.
5. **Add a second program.** A background worker needs its own `main`. Move the first one to `cmd/shop/main.go` and add `cmd/worker/main.go`. Each directory under **`cmd/`** is one executable; build one with `go build ./cmd/shop`. Both can import `internal/price`.
6. **Someone else tries to import it.** A different module, `example.com/other`, adds `import "example.com/shop/internal/price"`. The build fails with "use of internal package ... not allowed". You can now rename or rewrite `price` without breaking strangers.
7. **Borrow code.** `go get github.com/google/uuid@v1.6.0` adds a `require` line to `go.mod` and hashes to `go.sum`. Later, `go mod tidy` adds anything your imports need and removes anything they no longer use.

| After step | Layout | Who may import `price` |
| --- | --- | --- |
| 1 | `go.mod`, `main.go` | (no package yet) |
| 2-4 | + `internal/price/` | code under `example.com/shop` |
| 5 | `cmd/shop/`, `cmd/worker/`, `internal/price/` | both programs |
| 6 | unchanged | not `example.com/other` |
| 7 | + `go.sum` | unchanged |

### How Go picks a dependency version

Versions follow **semantic versioning**: `vMAJOR.MINOR.PATCH`, where a MAJOR bump means breaking changes. Suppose your code needs library X at v1.2.0 or newer, and another dependency needs X at v1.4.0 or newer, while v1.7.0 is the latest release. Go uses **Minimal Version Selection**: it picks the highest of the *minimums* anyone asked for, v1.4.0, not the newest. Because the answer only depends on what is written in `go.mod` files, the same build happens on every machine without a separate lock file.

Downloads go through a **module proxy** (`proxy.golang.org` by default) and are checked against a public **checksum database**. For private company repositories you set `GOPRIVATE` so they are fetched directly instead.

### Naming and organising packages

- Short, lowercase, one-word names that say what the package provides: `store`, `auth`, `order`.
- Avoid `util`, `common` and `helpers`; they become junk drawers.
- Callers write `store.New()`, so `store.NewStore()` repeats itself ("stutters").
- Organise by what code does in your domain (`order`, `billing`), not by technical layer (`models`, `controllers`), which tends to create import cycles.
- `pkg/` and the popular "golang-standards/project-layout" repository are not official Go conventions. Treat them as one opinion.

### When you will meet this

- A new repository: start with `go.mod` and `main.go`, then grow one step at a time as above.
- "cannot find package": the import path does not equal module path plus folder.
- "use of internal package not allowed": you are importing another module's private code.
- "import cycle not allowed": move shared types into a third package, or define a small interface where it is used.
- Upgrading a library to v2: change the import path to `.../v2`, not just the version number.
- Pull requests that touch dependencies: `go.mod` and `go.sum` should change together, after `go mod tidy`.

## Core idea

### Packages

A **package** is the unit of code organisation and compilation in Go. Rules:

- All `.go` files in one directory belong to the same package (test files may use the `_test` suffix, see [[testing-go]]).
- The first line of each file is `package name`. By convention the name matches the directory's last element: files in `internal/store/` say `package store`.
- `package main` is special: it builds an **executable**, and must contain `func main()`.
- A package is imported by its **import path**, which is the module path plus the directory: `example.com/shop/internal/store`.

**Exported identifiers** start with an uppercase letter (`store.New`, `store.User`) and are visible to importers. Lowercase identifiers (`store.connect`) are **unexported**, visible only inside the same package. This one rule replaces `public`/`private` keywords. It applies to struct fields too, which is why JSON encoding ignores lowercase fields.

Good package names are short, lowercase, single words that describe what the package *provides*: `store`, `auth`, `httpapi`. Avoid `util`, `common`, `helpers`, which become junk drawers. Callers write `store.New()`, so do not repeat the package name: `store.NewStore()` stutters.

**Import cycles are forbidden**: if package `a` imports `b`, `b` cannot import `a`, directly or indirectly. The compiler rejects it. The usual fix is to move the shared types into a third package or define a small interface on the consumer side (see [[interfaces]]).

### Modules and go.mod

A **module** is a collection of packages released and versioned together. Its root contains `go.mod`:

```text
module example.com/shop

go 1.25.0

require (
	github.com/jackc/pgx/v5 v5.7.4
	golang.org/x/sync v0.16.0
)

require golang.org/x/text v0.26.0 // indirect

tool golang.org/x/tools/cmd/stringer
```

| Directive | Meaning |
| --- | --- |
| `module` | The module path, used as the prefix of every import path. Usually the repo URL. |
| `go` | Minimum Go version for this module. Since Go 1.21 it is enforced, and it switches language features (e.g. per-iteration loop variables need 1.22+). |
| `toolchain` | Optional: preferred Go toolchain to download and use if newer than the local one. |
| `require` | Dependencies and their minimum versions. `// indirect` marks deps needed only by other deps. |
| `replace` | Swap a dependency for another version or a local directory. Only honoured in the main module. |
| `exclude` / `retract` | Skip a version / mark your own published versions as broken. |
| `tool` (Go 1.24+) | Register developer tools, run with `go tool name`. |

**`go.sum`** records cryptographic hashes of every module version you depend on. The go command checks downloads against it and, by default, against the public **checksum database** (`sum.golang.org`), so a tampered dependency is detected. Commit both `go.mod` and `go.sum`.

### Versions and Minimal Version Selection

Go modules use **semantic versioning**: `vMAJOR.MINOR.PATCH`. Bump PATCH for fixes, MINOR for backwards-compatible additions, MAJOR for breaking changes.

When several dependencies need different versions of the same module, Go uses **Minimal Version Selection (MVS)**: it picks the *highest of the minimum versions* that anyone requires, not the newest available. Builds are therefore reproducible without a separate lock file.

**Semantic import versioning**: from v2 onwards, the major version is part of the module path. `github.com/jackc/pgx/v5` and `github.com/jackc/pgx/v4` are different modules and can even be used together. Versions v0 and v1 have no suffix. A v0 version promises no stability.

### Common commands

| Command | Effect |
| --- | --- |
| `go mod init example.com/shop` | Create `go.mod` |
| `go get pkg@v1.2.3` | Add or change a dependency (`@latest`, `@none` to remove) |
| `go get -u ./...` | Upgrade direct and indirect deps to latest minor/patch |
| `go mod tidy` | Add missing and remove unused requirements; update `go.sum` |
| `go list -m all` | Show the full resolved dependency graph |
| `go mod why -m mod` | Explain why a module is needed |
| `go mod vendor` | Copy deps into `vendor/` for offline or audited builds |
| `go work init ./a ./b` | Create a **workspace** to develop several modules together |
| `go get -tool pkg` (1.24+) | Add a tool to `go.mod` |

Downloads go through a **module proxy**, `proxy.golang.org` by default (`GOPROXY`). For private repositories set `GOPRIVATE=github.com/yourorg/*` so they are fetched directly and not checked against the public checksum database.

### Directory conventions

Go does not enforce a layout beyond packages and `internal`. The official "Organizing a Go module" guide describes a few shapes:

| Directory | Purpose |
| --- | --- |
| `go.mod` at root | Defines the module |
| `cmd/<app>/main.go` | One directory per executable; keep `main` thin |
| `internal/` | Private packages: importable only by code rooted at the parent of `internal` |
| Root-level packages | Public library packages others may import |
| `testdata/` | Fixtures, ignored by the go tool |
| `pkg/` | Seen in many projects to signal "public"; not an official convention and optional |

The **`internal/` rule** is enforced by the compiler: `example.com/shop/internal/store` can be imported by `example.com/shop/...` but not by `example.com/other`. It lets you refactor freely without breaking outside users.

A popular GitHub repo called "golang-standards/project-layout" is **not** an official Go standard; the Go team has said so. Treat it as one opinion.

```mermaid
flowchart TD
  R["shop/ (module root, go.mod)"] --> CMD["cmd/"]
  CMD --> API["api/main.go (package main)"]
  CMD --> WK["worker/main.go (package main)"]
  R --> INT["internal/"]
  INT --> ST["store/ (package store)"]
  INT --> HT["httpapi/ (package httpapi)"]
  INT --> DM["order/ (package order)"]
  R --> CL["client/ (public package)"]
  API --> HT
  HT --> DM
  HT --> ST
  WK --> ST
```

### Growing a layout

1. **Tiny tool**: `go.mod` + `main.go`. Done.
2. **Command with helpers**: add packages in subdirectories, or under `internal/` if no one outside should import them.
3. **Several binaries**: move each `main` into `cmd/<name>/`.
4. **Library + server**: public packages at the root (or a clear subdirectory), everything else in `internal/`.

Organise packages by **what they do in your domain** (`order`, `billing`) rather than by technical layer (`models`, `controllers`), which tends to cause import cycles and huge packages.

## Example

### 1. A one-package module

```bash
mkdir greet && cd greet
go mod init example.com/greet
```

```go
// main.go
package main

import "fmt"

func main() {
	fmt.Println("hello from", "example.com/greet")
}
```

```bash
go run .
cat go.mod
```

```text
hello from example.com/greet
module example.com/greet

go 1.25.0
```

(With Go 1.26, `go mod init` writes the previous release, `go 1.25.0`, so the module also builds on slightly older toolchains; earlier toolchains write their own version.)

### 2. Splitting into packages with internal/ and cmd/

```text
shop/
  go.mod                  module example.com/shop
  cmd/shop/main.go        package main
  internal/price/price.go package price
  internal/price/price_test.go
```

```go
// internal/price/price.go
package price

import "fmt"

// Cents is an amount of money in cents. Exported: capital C.
type Cents int64

// WithVAT returns the amount including VAT at the given percentage.
func WithVAT(c Cents, percent int64) Cents {
	return c + round(c*Cents(percent), 100)
}

// round is unexported: only package price can call it.
func round(n, d Cents) Cents { return (n + d/2) / d }

func (c Cents) String() string { return fmt.Sprintf("%d.%02d", c/100, c%100) }
```

```go
// cmd/shop/main.go
package main

import (
	"fmt"

	"example.com/shop/internal/price" // module path + directory
)

func main() {
	net := price.Cents(1999)
	fmt.Println("net:  ", net)
	fmt.Println("gross:", price.WithVAT(net, 20))
	// price.round(1, 2) would not compile: round is unexported
}
```

```bash
go run ./cmd/shop
go build -o bin/shop ./cmd/shop   # binary named after the directory
```

```text
net:   19.99
gross: 23.99
```

If another module tried `import "example.com/shop/internal/price"`, the build would fail with `use of internal package example.com/shop/internal/price not allowed`.

### 3. Managing dependencies and tools in a real project

```bash
# add a dependency at a specific version
go get github.com/google/uuid@v1.6.0
```

```go
// cmd/shop/id.go
package main

import "github.com/google/uuid"

func newOrderID() string { return uuid.NewString() }
```

```bash
go mod tidy                       # sync go.mod/go.sum with imports
go list -m all | head -3          # resolved module graph
go get -tool golang.org/x/tools/cmd/stringer@latest   # Go 1.24+: record a dev tool
go tool stringer -help 2>&1 | head -1                 # runs the pinned version
go mod verify                     # check downloaded modules against go.sum
```

```text
example.com/shop
github.com/google/uuid v1.6.0
Usage of stringer:
all modules verified
```

(After `go get -tool`, `go list -m all` also shows golang.org/x/tools and its dependencies; versions depend on the date you run it.)

When you need to fix a bug in a dependency locally, temporarily point to your checkout instead of editing the module cache:

```text
// go.mod
replace github.com/google/uuid => ../uuid-fork
```

For working on several of your own modules at once, prefer a **workspace** (`go work init . ../uuid-fork`), which keeps `replace` lines out of `go.mod`. Do not commit `go.work` for a single-module repo.

## Pitfalls

- **Copying a big "standard layout" on day one.** Empty `pkg/`, `api/`, `configs/` folders add noise. Start flat; add `cmd/` and `internal/` when you have a reason.
- **Package names like `utils` or `models`.** They attract unrelated code and import cycles. Name packages after what they provide.
- **Import cycles.** Two packages that need each other usually mean a missing third package or a misplaced type. Extract shared types, or depend on a small interface defined by the consumer.
- **Forgetting `go mod tidy`.** CI fails with missing `go.sum` entries, or `go.mod` keeps unused deps. Run it before committing, and check in CI that it produces no diff.
- **Releasing a breaking change as v1.x.** Users' builds break on upgrade. For breaking changes, create a `/v2` module path and tag `v2.0.0`.
- **Leaving `replace` directives pointing at local paths.** They break everyone else's build. Use `go.work` locally instead.
- **Editing files in the module cache** (`$GOPATH/pkg/mod`). It is read-only for a reason, and `go mod verify` will flag it.
- **Huge `main` packages.** Logic in `main` cannot be imported or easily tested. Keep `main` to wiring: read config, build dependencies, start the server.

> **Note:** The two layout rules Go actually enforces are "one package per directory" and "`internal/` is private". Everything else is convention, so choose the simplest structure that keeps packages small and free of cycles.

## Revision questions

<details>
<summary>What is the difference between a package and a module?</summary>

A package is one directory of Go files compiled together and imported by path. A module is a versioned collection of packages defined by a `go.mod` file at its root, which declares the module path and its dependencies.

</details>

<details>
<summary>How does Go decide whether an identifier is visible outside its package?</summary>

If it starts with an uppercase letter it is exported; otherwise it is visible only within its own package. This applies to functions, types, variables, constants, methods and struct fields.

</details>

<details>
<summary>What does the internal/ directory enforce?</summary>

Packages under `a/b/internal/...` can be imported only by code rooted at `a/b`. The compiler rejects imports from anywhere else, so internal packages can change without breaking outside users.

</details>

<details>
<summary>Why does a v2 module have /v2 in its import path?</summary>

Semantic import versioning: a new major version is incompatible, so it is treated as a different module path. Old code keeps importing v1, new code imports `/v2`, and both can coexist in one build.

</details>

<details>
<summary>What would happen if two dependencies required golang.org/x/text v0.20.0 and v0.24.0, and v0.30.0 existed?</summary>

Minimal Version Selection picks v0.24.0, the highest version that is actually required. It does not jump to v0.30.0 unless something requires it or you run `go get` to upgrade.

</details>

<details>
<summary>Practical task: create a module with a public package greeting exposing Hello(name) and a command in cmd/hi that uses it.</summary>

```bash
go mod init example.com/hi
mkdir -p greeting cmd/hi
cat > greeting/greeting.go <<'EOF'
package greeting

func Hello(name string) string { return "hello, " + name }
EOF
cat > cmd/hi/main.go <<'EOF'
package main

import (
	"fmt"
	"example.com/hi/greeting"
)

func main() { fmt.Println(greeting.Hello("gopher")) }
EOF
go run ./cmd/hi
```

</details>

## Related

- [[go-basics]]
- [[interfaces]]
- [[testing-go]]
- [[error-handling-go]]
- [[devops/ci-cd-pipelines]]
- [[nodejs/npm-packages]]
