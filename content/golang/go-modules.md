---
title: "Go modules and dependencies"
summary: "How Go manages dependencies: go.mod and go.sum, module paths, semantic versions and the v2+ import path rule, go get and go mod tidy, replace directives, workspaces, private modules with GOPRIVATE, the module proxy and checksum database, and vendoring."
parent: project-layout-go
order: 10
level: intermediate
tags: [golang, modules, dependencies, versioning]
updated: 2026-12-08
sources:
  - https://go.dev/ref/mod
  - https://go.dev/doc/modules/managing-dependencies
  - https://go.dev/blog/using-go-modules
  - https://go.dev/doc/modules/gomod-ref
  - https://go.dev/doc/tutorial/workspaces
  - https://go.dev/blog/module-mirror-launch
---

## TL;DR

A **module** is a tree of Go packages versioned together, described by a `go.mod` file at its root. `go.mod` records the module's path, the Go version and the minimum version of every dependency; `go.sum` stores cryptographic hashes so downloads can be verified. Use `go get` to add or change a dependency, `go mod tidy` to make `go.mod` match your imports, `replace` or `go work` to develop against local copies, `GOPRIVATE` for private code, and `go mod vendor` when you must keep dependencies inside your repository.

## Core idea

### Modules, packages and go.mod

A **package** is a directory of `.go` files that compile together. A **module** is a collection of packages released together, rooted at a directory containing `go.mod`. Create one with:

```text
go mod init github.com/alice/shortener
```

The argument is the **module path**, which is both the module's name and the **import path prefix** of every package in it. It usually matches where the code is hosted, so other people can `go get` it. A package in the subdirectory `store` is imported as `github.com/alice/shortener/store`.

A small `go.mod`:

```text
module github.com/alice/shortener

go 1.24.0

require (
	github.com/google/uuid v1.6.0
	golang.org/x/text v0.21.0 // indirect
)

tool golang.org/x/tools/cmd/stringer
```

| Directive | Purpose |
| --- | --- |
| `module` | the module path |
| `go` | minimum language version (see [[go-tooling]]) |
| `toolchain` | suggested exact toolchain |
| `require` | dependency and its minimum required version; `// indirect` marks ones your code does not import directly |
| `replace` | substitute a module with another path or local directory |
| `exclude` | forbid a specific version |
| `retract` | the author marks their own published versions as broken |
| `tool` | a program the module depends on (Go 1.24+), run with `go tool name` |
| `ignore` | directories the `./...` pattern should skip (Go 1.25+) |

### Semantic versions and minimum version selection

Go modules use **semantic versioning**: `vMAJOR.MINOR.PATCH`, for example `v1.6.0`. Patch releases fix bugs, minor releases add compatible features, major releases may break compatibility. Versions are normally git tags such as `v1.6.0` on the repository. An untagged commit gets a **pseudo-version** like `v0.0.0-20240102150405-abcdef123456`.

When several dependencies require different versions of the same module, Go picks the **highest of the minimum versions** requested, an algorithm called **minimum version selection** (MVS). Unlike `npm` or `pip`, it never picks something newer than someone asked for, so builds are **reproducible**: the same `go.mod` always yields the same dependency versions, with no lock file refresh. `go.mod` therefore acts as both manifest and lock.

```mermaid
flowchart TD
  APP["your module"] --> A["lib A needs C v1.2"]
  APP --> B["lib B needs C v1.4"]
  A --> C14["selected: C v1.4 (highest minimum)"]
  B --> C14
```

### Semantic import versioning (v2 and above)

Go's **import compatibility rule** says: if two packages have the same import path, the newer one must be backward compatible with the older. Therefore a breaking change needs a **new import path**. For major version 2 and higher, the module path must end with `/v2`, `/v3`, and so on:

```text
module github.com/alice/shortener/v2
```

and importers write `import "github.com/alice/shortener/v2/store"`. This lets `v1` and `v2` live in the same build side by side, which is the way to migrate gradually. Versions `v0` and `v1` have no suffix. Two ways to host a v2: change the module path in `go.mod` on the main branch (most common) or keep a `v2/` subdirectory.

### Adding, upgrading and cleaning up dependencies

| Command | Effect |
| --- | --- |
| `go get example.com/lib@v1.2.3` | add or change to an exact version |
| `go get example.com/lib@latest` | newest tagged release |
| `go get -u ./...` | upgrade dependencies of your packages to the newest minor/patch |
| `go get -u=patch ./...` | only patch upgrades |
| `go get example.com/lib@none` | remove the requirement |
| `go mod tidy` | add missing modules, remove unused ones, update `go.sum` |
| `go list -m all` | list every module in the build |
| `go list -m -u all` | show available updates |
| `go mod why -m example.com/lib` | explain why a module is needed |
| `go mod graph` | print the requirement graph |
| `go mod verify` | check cached files against `go.sum` |

Importing a package you have not added fails with `no required module provides package ...`, and `go mod tidy` or `go get` fixes it. Run `go mod tidy` before every commit and commit both `go.mod` and `go.sum`.

### go.sum, the proxy and the checksum database

`go.sum` holds, for every module version used, a **hash** of its contents and of its `go.mod`. If a downloaded module does not match, the build stops with a `SECURITY ERROR`. It is not a lock file; it is a tamper-detection log, and you commit it.

By default `go get` does not talk to GitHub directly. It asks the **module proxy** at `proxy.golang.org` (`GOPROXY`), a public caching mirror that keeps old versions available even if the author deletes the repository. For new entries Go consults the **checksum database** `sum.golang.org` (`GONOSUMDB`/`GOSUMDB`), a public append-only log of module hashes, so every developer in the world sees the same bytes for `v1.6.0`. If someone retags a version with different code, the mismatch is detected.

```mermaid
sequenceDiagram
  participant Dev as go get
  participant Proxy as proxy.golang.org
  participant Sum as sum.golang.org
  participant Mod as go.sum
  Dev->>Proxy: request module v1.6.0
  Proxy-->>Dev: zip and go.mod
  Dev->>Sum: ask for the official hash
  Sum-->>Dev: signed hash
  Dev->>Mod: store and verify the hash
```

### Private modules

Your company's code should not be sent to a public proxy or look-up in a public checksum log. Set **`GOPRIVATE`** to a comma-separated list of path patterns:

```text
go env -w GOPRIVATE=github.com/mycompany/*,gitlab.internal.example/*
```

This sets `GONOPROXY` and `GONOSUMDB` for those paths, so Go fetches them directly with git. You also need git credentials: for HTTPS use a `~/.netrc` or a credential helper, or rewrite to SSH with `git config --global url."git@github.com:".insteadOf "https://github.com/"`. Large organisations often run an internal proxy such as Athens or Artifactory and set `GOPROXY` to point at it, with `,direct` as a fallback.

### replace and workspaces

A **`replace`** directive in `go.mod` swaps a dependency for something else, typically a local directory while you fix a bug in a library:

```text
replace github.com/alice/shortener => ../shortener
```

It is a local override: it applies only to the main module's build (replace directives in dependencies are ignored), and you must not publish a `go.mod` with local-path replaces.

**Workspaces** (Go 1.18+) solve the same problem without editing `go.mod`. `go work init ./app ./lib` creates a **`go.work`** file listing several modules that are built together as one; imports of `lib` from `app` resolve to the local directory. `go.work` is normally not committed (and `go.work.sum` goes with it). Disable it with `GOWORK=off`. `go work use`, `go work sync` and `go work edit` maintain it.

### Vendoring

`go mod vendor` copies all dependencies into a `vendor/` directory and writes `vendor/modules.txt`. When `vendor/` exists and `go.mod` says `go 1.14` or higher, builds use `-mod=vendor` automatically. Reasons to vendor: offline or hermetic builds, auditing dependency code in code review, or protecting against a repository disappearing. The cost is a large repository. Check consistency with `go mod vendor` in CI followed by `git diff --exit-code`.

## Explained simply

Think of a module as a recipe book published under a name and a version, such as "Alice's Shortener, 2nd edition". Your project's `go.mod` is your shopping list: "I need uuid, at least version 1.6.0". Go reads every book's list and buys the highest minimum of each item, never a surprise newer version. `go.sum` is the receipt with a fingerprint of each purchase; if the shop later hands you a different item with the same label, the fingerprints differ and Go refuses.

The proxy is a big warehouse that stocks copies of everything so you do not queue at each author's shop, and the checksum database is a public ledger everyone can check. Private modules are items you bring from your own garage: you tell Go with `GOPRIVATE` to skip the warehouse and ledger. When a book gets a completely new edition that rewrites the recipes (v2), it is catalogued under a new name ending in `/v2`, so old and new editions can sit on the shelf together. A `replace` is a sticky note saying "use my local scribbled copy instead for now".

## Example

### Example 1: create a module, add a dependency, tidy

```bash
mkdir greeter && cd greeter
go mod init example.com/greeter        # creates go.mod
cat > main.go <<'EOF'
package main

import (
	"fmt"

	"github.com/google/uuid"
)

func main() {
	id := uuid.NewSHA1(uuid.NameSpaceDNS, []byte("example.com")) // deterministic UUID
	fmt.Println("id:", id)
}
EOF
go mod tidy                            # finds the import, downloads and records it
cat go.mod
go run .
go list -m all                         # modules in the build
go mod why -m github.com/google/uuid   # why we need it
```

Expected output (your Go version line will match your toolchain):

```text
go: finding module for package github.com/google/uuid
go: found github.com/google/uuid in github.com/google/uuid v1.6.0
module example.com/greeter

go 1.24.7

require github.com/google/uuid v1.6.0
id: cfbff0d1-9375-5685-968c-48ce8b15ae17
example.com/greeter
github.com/google/uuid v1.6.0
# github.com/google/uuid
example.com/greeter
github.com/google/uuid
```

The first lines come from `go mod tidy` (a `downloading` line may also appear on first use); the `go` line in `go.mod` defaults to your installed version. A `go.sum` with two lines for uuid is also created.

### Example 2: developing against a local copy with replace and go work

```bash
# layout: ~/code/lib (module example.com/lib) and ~/code/app (module example.com/app)
cd ~/code/app

# Option A: replace directive, edits app's go.mod
go mod edit -replace example.com/lib=../lib
go mod edit -json | grep -A3 Replace      # confirm the replacement
go run .                                  # now uses ../lib source directly
go mod edit -dropreplace example.com/lib  # remove it before committing

# Option B: workspace, leaves go.mod untouched
cd ~/code
go work init ./app ./lib                  # creates go.work
cat go.work
cd app && go run .                        # lib resolves to ../lib
go env GOWORK                             # path of the active go.work file
```

Expected output of `cat go.work`:

```text
go 1.24.7

use (
	./app
	./lib
)
```

Edit a function in `~/code/lib`, rerun `go run .` in `app`, and the change shows up instantly in both options, with no `git tag` or `go get`.

### Example 3: releasing v2 and using a private module

```bash
# --- publish a breaking v2 of your library ---
cd shortener
go mod edit -module github.com/alice/shortener/v2   # change module path
# update internal imports from .../shortener/store to .../shortener/v2/store
grep -rl 'alice/shortener/store' . | xargs sed -i 's#alice/shortener/store#alice/shortener/v2/store#g'
go build ./... && git tag v2.0.0 && git push origin v2.0.0

# --- consumer imports both major versions side by side ---
go get github.com/alice/shortener/v2@v2.0.0
go list -m all | grep shortener

# --- private repositories ---
go env -w GOPRIVATE='github.com/mycompany/*'        # skip proxy and checksum DB
git config --global url."git@github.com:".insteadOf "https://github.com/"
go get github.com/mycompany/internal-sdk@latest
go env GOPRIVATE GONOPROXY GONOSUMDB
```

Expected output of the last commands:

```text
github.com/alice/shortener/v2 v2.0.0
github.com/mycompany/*
github.com/mycompany/*
github.com/mycompany/*
```

`GOPRIVATE` also fills the defaults of `GONOPROXY` and `GONOSUMDB`, which is why all three print the same pattern. Without it, `go get` would fail with `410 Gone` or `reading sum.golang.org ... 404` for a private repository.

## Pitfalls

- **Wrong module path for v2+.** Tagging `v2.0.0` without changing `module` to end with `/v2` makes Go treat it as `v2.0.0+incompatible` for non-module repos, or refuse it altogether. Change the `module` line, fix internal imports, and tag.
- **Forgetting to commit `go.sum`.** Without it, CI downloads are unverified and `go build` may complain about missing hashes. Commit `go.mod` and `go.sum`, and run `go mod tidy` first.
- **Committing a `replace` to a local path.** It breaks everyone else's build because `../lib` does not exist for them. Prefer `go work` for local development, and keep `go.work` out of git.
- **Private repositories failing with confusing proxy errors.** The cause is almost always missing `GOPRIVATE` or git credentials. Set `GOPRIVATE`, verify `git clone` works non-interactively, and in CI use a token through `.netrc` or `git config url.insteadOf`.
- **Assuming `go get -u` is safe.** It upgrades all transitive dependencies to their latest minor versions, which can pull breaking behaviour. Upgrade deliberately (`go get pkg@version`), review `go list -m -u all`, and run tests.
- **Using `GOFLAGS=-mod=mod` or editing `go.mod` by hand and skipping tidy.** You can end up with unused or missing requirements. Let `go get` and `go mod tidy` edit the file.
- **Deleting a published tag or moving it.** The proxy and checksum database have already cached the original, so a re-tagged version causes `checksum mismatch` for users. Never move tags; publish a new patch version and use `retract` in `go.mod` for bad ones.

> **Note:** The default is `-mod=readonly`: commands like `go build` will not silently modify `go.mod`. If a dependency is missing you must run `go get` or `go mod tidy` yourself.

## Revision questions

<details>
<summary>What do go.mod and go.sum each contain, and should you commit both?</summary>

`go.mod` declares the module path, Go version and the minimum required version of each dependency. `go.sum` stores cryptographic hashes of the module contents so downloads can be verified. Commit both; `go.sum` is not a lock file but protects against tampering.

</details>

<details>
<summary>What is minimum version selection and why does it make builds reproducible?</summary>

When several modules require different versions of a dependency, Go chooses the highest version among those requirements, never anything newer. Because the result depends only on versions recorded in `go.mod` files, not on what is newest today, the same inputs always give the same build.

</details>

<details>
<summary>Why must a module at v2 or higher include /v2 in its path?</summary>

Go's import compatibility rule says packages with the same import path must be backward compatible. A breaking release therefore gets a new import path (`.../v2`). That also lets v1 and v2 of a library coexist in one program during migration.

</details>

<details>
<summary>When would you use replace versus a go.work workspace?</summary>

Both point a dependency at local source. A `replace` edits the module's `go.mod` and is easy to commit by accident; a `go.work` file lists several local modules and applies without touching any `go.mod`, so it is better for multi-module local development and is usually not committed.

</details>

<details>
<summary>How do you fetch a private repository without leaking it to public services?</summary>

Set `GOPRIVATE=github.com/mycompany/*` so the module is not fetched through `proxy.golang.org` and not looked up in `sum.golang.org`, and make sure git can authenticate (SSH key, credential helper or `.netrc`). Optionally point `GOPROXY` at an internal proxy.

</details>

<details>
<summary>What does go mod tidy do, and when should you run it?</summary>

It adds requirements for imports that are missing, removes requirements nothing uses, and updates `go.sum`. Run it after changing imports or dependencies and before committing.

</details>

## Related

- [[project-layout-go]] for how packages, `internal/` and `cmd/` fit inside a module
- [[go-tooling]] for the `go` command, the `go` and `toolchain` lines, and `go install`
- [[go-basics]] for installing Go and creating your first program
- [[testing-go]] for running tests across all packages with `./...`
- [[http-servers-go]] for a typical application that pulls in third-party modules
