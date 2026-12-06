---
title: "Project layout and packages"
summary: "How Go code is organised: packages and import paths, exported names, modules and go.mod, the internal/ and cmd/ conventions, semantic import versioning for v2+, go get and go mod tidy, go.sum, proxies, workspaces and the tool directive."
parent: null
order: 80
level: intermediate
tags: [golang]
updated: 2026-12-06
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

## Explained simply

Think of a module as a **book**, packages as its **chapters**, and files as the **pages** of each chapter. The book has a title and an ISBN on the cover (the module path in `go.mod`) and a bibliography listing the exact editions of other books it quotes (the `require` lines), with a fingerprint of each edition so nobody can swap in a fake copy (`go.sum`).

Inside a chapter, words in capitals are in the index for anyone to look up (exported); lowercase notes in the margin are just for that chapter (unexported).

The `internal/` folder is the author's private notebook bound into the book: other chapters of *this* book can refer to it, but other authors are not allowed to quote it.

When a book changes so much that old quotes no longer make sense, it gets a new title, "Volume 2" (`/v2`), so existing readers keep the edition they rely on.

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
