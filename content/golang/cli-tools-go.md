---
title: "Building CLI tools in Go"
summary: "Write command-line programs in Go: the flag package and os.Args, subcommands with FlagSet, Cobra and Viper, reading stdin, exit codes, and building and releasing cross-platform binaries with go build and GoReleaser."
parent: null
order: 85
level: intermediate
tags: [golang, cli, tooling]
updated: 2026-12-09
sources:
  - https://pkg.go.dev/flag
  - https://pkg.go.dev/os#Args
  - https://github.com/spf13/cobra
  - https://github.com/spf13/viper
  - https://goreleaser.com/customization/
  - https://go.dev/doc/tutorial/compile-install
---

## TL;DR

A Go **CLI** (command-line interface) program reads its input from **arguments** (`os.Args`), **flags** (the `flag` package), **environment variables** and **standard input**, writes results to standard output and errors to standard error, and reports success or failure through its **exit code**. For a handful of options the standard `flag` package is enough; use `flag.FlagSet` for subcommands. For big tools with many subcommands, help text and config files use **Cobra** (commands) with **Viper** (configuration). Go compiles to one static binary, and **GoReleaser** automates building it for every OS and publishing it.

## Explained simply

### The problem, before any jargon

A lot of useful software has no window and no buttons. You type a command into a terminal, such as `git commit -m "fix"`, and the program does its job and finishes. Building one of these **command-line interface (CLI)** programs means solving the same small problems every time: how does the program find out what the user typed, how does it accept data piped in from another program, where does it print results versus complaints, and how does it tell a script whether it worked?

If you get these wrong, the tool still "works" when you try it by hand but breaks the moment someone uses it in a script: a progress message pollutes the output, an error returns "success", or `-v` is silently ignored. Go is popular for CLI tools because it compiles to one self-contained file you can copy to any machine, and its standard library already covers most of these problems.

### The picture to keep in your head

Think of a CLI program as a vending machine.

- The **program name** is which machine you walk up to (`git`).
- A **subcommand** is the category button: drinks or snacks (`commit`, `add`). Each category has its own options.
- **Flags** are modifiers: "cold", "no sugar". In text they look like `-v` or `--output=file`. They are named and optional.
- **Positional arguments** are plain values whose meaning comes from their place, like the item number (`file.go`).
- **Standard input (stdin)** is a slot where another machine can feed things in (`cat log.txt | mytool`).
- **Standard output (stdout)** is the tray where the product drops: your real results.
- **Standard error (stderr)** is the small display that says "sold out": messages for humans.
- The **exit code** is a light when you are done: `0` (green) means success, any other number (red) means failure. Scripts read it from `$?`.

The shell splits what you typed into a list of words and hands it to Go as `os.Args`. Element 0 is the program name, the rest are the words. Go's standard **`flag` package** reads that list for you: you declare which flags exist, their types and defaults, and it fills in the values and prints help.

Where the analogy breaks: a real vending machine does not care in what order you press buttons. Go's `flag` package does, as the walkthrough shows.

### Step by step: a tiny greeter

```go
package main

import (
	"flag"
	"fmt"
	"os"
)

func main() {
	n := flag.Int("n", 1, "number of repeats")
	name := flag.String("name", "world", "who to greet")
	flag.Parse()
	if *n < 1 {
		fmt.Fprintln(os.Stderr, "error: -n must be at least 1")
		os.Exit(1)
	}
	for i := 0; i < *n; i++ {
		fmt.Printf("hello, %s\n", *name)
	}
	fmt.Println("leftover:", flag.Args())
}
```

`flag.Int` returns a pointer, which is why the code reads `*n`. Nothing is filled in until `flag.Parse()` runs. Now try four command lines after `go build -o hello .`:

| You type | What `flag.Parse` sees | Output | Exit code |
| --- | --- | --- | --- |
| `./hello -n 2 -name Ada notes.txt` | n=2, name=Ada, leftover `[notes.txt]` | `hello, Ada` twice, then `leftover: [notes.txt]` | 0 |
| `./hello notes.txt -n 2` | stops at `notes.txt` (not a flag) | `hello, world` once, `leftover: [notes.txt -n 2]` | 0 |
| `./hello -n 0` | n=0 | `error: -n must be at least 1` on stderr | 1 |
| `./hello -n x` | cannot parse `x` as a number | `invalid value "x" for flag -n: parse error`, then usage | 2 |

What each row teaches:

1. Flags set values; whatever is left becomes positional arguments, available from `flag.Args()`.
2. The standard parser **stops at the first word that is not a flag**. Everything after it, including `-n 2`, is treated as a plain argument. Users must put flags first. (The third-party library Cobra lifts this rule.)
3. Your own validation decides the exit code. Printing the complaint to stderr keeps stdout clean for pipes.
4. A malformed flag is a usage mistake, and the `flag` package exits with code **2** by itself.

### Subcommands and bigger tools

For several verbs (`tasks add`, `tasks list`), look at `os.Args[1]` to pick the verb, then give each verb its own **`flag.FlagSet`**, an independent set of flags, and parse the remaining words with it.

When a tool grows to dozens of commands, people reach for two libraries:

- **Cobra** builds a tree of commands with generated help, shell completion, flags allowed anywhere on the line, and short/long forms like `-v` and `--verbose`. Tools like kubectl and the GitHub CLI use it.
- **Viper** collects settings from several places and decides who wins. From highest to lowest: flags, **environment variables** (settings inherited from the shell, like `GREET_GREETING=Hola`), a **config file** (YAML, JSON, TOML), then defaults.

For a small tool, `flag` plus `os.Getenv` is enough.

### Why the work should live outside main

`os.Exit` ends the program instantly and **skips deferred cleanup** (`defer` statements that close files or flush buffers). `log.Fatal` does the same. The common pattern is a function like `run(args, stdout, stderr) int` that does all the work, uses `defer` freely, and returns a code. `main` then does one thing: `os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))`. Because `run` writes to whatever it is given, a test can pass in memory buffers and check the output without starting a process.

### Reading piped input

To read data that another program pipes in, wrap `os.Stdin` in `bufio.NewScanner` and loop over lines. Two details matter: the scanner gives up on lines over 64 KiB unless you raise its buffer, and it reports that only through `sc.Err()`, so always check it after the loop.

### Shipping it

`go build` produces one binary for your machine. Setting two environment variables builds for another one: `GOOS=windows GOARCH=amd64 go build` gives a Windows file from a Linux laptop. `CGO_ENABLED=0` avoids depending on C libraries so the binary runs almost anywhere. `-ldflags "-X main.version=1.2.3"` stamps a version string into the binary. **GoReleaser** automates all of this for every platform when you push a git tag, and publishes the files as a release.

### How to spot it

- A flag "does nothing": check whether it came after a positional argument.
- A script continues after a failure: the tool returned 0 on an error.
- `tool | grep x` shows stray text: messages went to stdout instead of stderr.
- Temp files left behind on errors: `os.Exit` or `log.Fatal` skipped a `defer`.
- Very long input lines silently vanish: an unchecked `sc.Err()`.
- Never pass secrets as flags: other users can see command lines with `ps`, and shells save them in history.

## Core idea

### Anatomy of a command line

```text
git commit -m "fix bug" --amend file.go
 |    |     \_________/   \____/  \____/
 |    |      flag + value  flag    positional argument
 |    subcommand
 program
```

- **Arguments** are the words after the program name. The shell splits them and gives your program a list of strings.
- **Flags** (or options) are named arguments such as `-v` or `--output=file`. They are optional and order-independent.
- **Positional arguments** are the remaining values whose meaning depends on position (`file.go`).
- A **subcommand** is a verb that selects a mode (`commit`, `add`), each with its own flags.
- **Standard streams**: **stdin** (input, file descriptor 0), **stdout** (normal output, 1) and **stderr** (diagnostics, 2). Keep data on stdout and messages for humans on stderr so pipes like `tool | grep x` work.

### os.Args

`os.Args` is a `[]string`: element 0 is the program name or path, and the rest are the arguments exactly as the shell passed them. It is the lowest level tool.

```go
fmt.Println(len(os.Args), os.Args[1:]) // ./app a "b c"  ->  3 [a b c]
```

Use it directly only for trivial tools; parsing flags by hand gets messy fast.

### The flag package

The standard `flag` package defines flags, parses them, and generates `-h` help automatically:

```go
n := flag.Int("n", 1, "number of repeats")      // returns *int
name := flag.String("name", "world", "who to greet")
var verbose bool
flag.BoolVar(&verbose, "v", false, "verbose output") // binds to an existing variable
flag.Parse()                                    // must be called before reading values
args := flag.Args()                             // leftover positional arguments
```

Behaviour worth knowing:

- Both `-name x` and `--name x` (and `-name=x`) work; Go's package does not distinguish single and double dashes, and has **no short/long alias** feature and **no combined short flags** (`-abc`).
- Parsing **stops at the first non-flag argument**. In `app file.txt -v`, the `-v` is treated as a positional argument. Flags must come first (or use Cobra, which allows interspersing).
- Boolean flags are set by presence (`-v`) or `-v=false`, not by `-v false`.
- On a bad flag, the default `flag.CommandLine` prints usage and exits with **status 2**.
- `flag.Func`, `flag.Var` and the `flag.Value` interface let you define custom types such as comma-separated lists, and `flag.Duration` parses `1m30s`.

### Subcommands with FlagSet

`flag.NewFlagSet(name, errorHandling)` creates an independent flag collection, perfect for subcommands: pick the `FlagSet` from `os.Args[1]` and parse `os.Args[2:]`. The `errorHandling` argument is `flag.ExitOnError` (exit on bad input), `flag.ContinueOnError` (return the error, best for tests), or `flag.PanicOnError`.

### Cobra and Viper

**Cobra** (`github.com/spf13/cobra`) is the library behind kubectl, Hugo and the GitHub CLI. You define a tree of `*cobra.Command` values, each with `Use`, `Short`, `Args` validation, flags, and a `RunE` function that returns an error. It gives you nested subcommands, POSIX-style flags (`-v`, `--verbose`, combined short flags), flags that can appear anywhere, **persistent flags** inherited by children, generated help and usage, shell completion, `--version`, and typo suggestions ("did you mean ...?"). The `cobra-cli` generator scaffolds a project, though writing the commands by hand, as in Example 3, is just as easy.

**Viper** (`github.com/spf13/viper`) is a configuration library that merges several sources with a fixed precedence, highest first: explicit `Set`, **flags**, **environment variables**, **config file** (YAML, JSON, TOML), **defaults**. `viper.BindPFlags` links Cobra flags to keys, `viper.AutomaticEnv()` plus `SetEnvPrefix("APP")` maps `--log-level` to `APP_LOG_LEVEL`, and `viper.ReadInConfig()` loads a file. It is powerful, though for small tools plain `os.Getenv` is simpler. Alternatives with different styles include `urfave/cli` and `alecthomas/kong` (struct tags). For tiny tools, `flag` plus `os.Getenv` is perfectly workable.

| | `flag` | Cobra | Cobra + Viper |
| --- | --- | --- | --- |
| Dependencies | none | 2 small | several |
| Subcommands | manual with FlagSet | built in | built in |
| Flags after positionals | no | yes | yes |
| Auto help and completion | basic help | rich | rich |
| Env vars and config files | manual | manual | built in |
| Best for | scripts, small tools | multi-command tools | tools configured by file and env |

### Reading stdin

Unix tools often process data piped in: `cat log.txt | mytool`. Read it from `os.Stdin`, which is an `*os.File` and an `io.Reader`:

- `bufio.NewScanner(os.Stdin)` reads **line by line**. Its default maximum line is 64 KiB; raise it with `sc.Buffer(buf, max)`. Always check `sc.Err()` afterwards.
- `io.ReadAll(os.Stdin)` reads everything into memory (fine for small input).
- `io.Copy(os.Stdout, os.Stdin)` streams without storing.
- To know whether input is **piped** or the user is typing at a **terminal**, call `os.Stdin.Stat()` and test `Mode()&os.ModeCharDevice`. A terminal is a character device. Beware that `/dev/null` is also one.
- Write functions against `io.Reader` and `io.Writer`, not `os.Stdin` directly, so tests can pass a `strings.Reader` or `bytes.Buffer`.

### Exit codes

The **exit code** (status) is the integer a program returns to its parent shell. `0` means success; anything else is failure, and scripts check it with `$?`. Common conventions: `1` general error, `2` misuse of the command line (the `flag` package uses 2), `126`/`127` for "cannot execute"/"not found" (set by shells), and `128+N` when killed by signal N (130 for Ctrl-C). Some tools define their own codes, for example `grep` uses 1 for "no match", which is not an error, so document yours.

In Go, return from `main` for success (0) or call `os.Exit(code)`. Remember that **`os.Exit` skips deferred functions**, so do real work in a function that returns an error or a code and call `os.Exit` only once in `main`. That also makes the logic testable ([[testing-go]]). `log.Fatal` is `Println` plus `os.Exit(1)` and has the same defer problem.

For Ctrl-C handling, use `signal.NotifyContext(context.Background(), os.Interrupt)` and pass the context down so work stops cleanly ([[context]]).

### Building and distributing

`go build` produces a single binary for the current platform. **Cross-compile** by setting environment variables, with no extra toolchain:

```bash
GOOS=linux  GOARCH=arm64 go build -o app-linux-arm64 .
GOOS=windows GOARCH=amd64 go build -o app.exe .
CGO_ENABLED=0 go build -ldflags "-s -w" -o app .   # static binary, smaller (strip symbols)
```

`CGO_ENABLED=0` avoids linking C libraries, so the binary runs on minimal containers (`scratch`, `distroless`). **`-ldflags "-X main.version=1.2.3"`** writes a string into a package-level variable at link time, the standard way to embed the version, commit and build date. Since Go 1.18 the binary also carries VCS information readable through `runtime/debug.ReadBuildInfo()`, and `go install example.com/tool@latest` installs a tool straight from source, which is the easiest distribution path for Go developers.

For everyone else you need release artifacts. **GoReleaser** reads `.goreleaser.yaml`, cross-compiles for every target, creates archives (tar.gz, zip), checksums, a changelog, and publishes a GitHub (or GitLab, Gitea) release; it can also update Homebrew taps, build Linux packages (deb, rpm), Docker images, and sign artifacts. A minimal config (GoReleaser v2):

```yaml
# .goreleaser.yaml
version: 2
before:
  hooks:
    - go mod tidy
builds:
  - env: [CGO_ENABLED=0]
    goos: [linux, windows, darwin]
    goarch: [amd64, arm64]
    ldflags:
      - -s -w -X main.version={{.Version}} -X main.commit={{.Commit}}
archives:
  - formats: [tar.gz]
    format_overrides:
      - goos: windows
        formats: [zip]
checksum:
  name_template: checksums.txt
```

Workflow: tag a version (`git tag v1.2.3 && git push --tags`), run `goreleaser release --clean` with a `GITHUB_TOKEN` in CI (usually a GitHub Actions job on tag push), and test locally without publishing using `goreleaser release --snapshot --clean`. Field names change between GoReleaser major versions, so run `goreleaser check` to validate your file.

```mermaid
flowchart LR
  A["argv + env + stdin"] --> P["parse: flag or Cobra"]
  P --> R["run(args, in, out, err)"]
  R --> O["stdout: results"]
  R --> E["stderr: messages"]
  R --> X["exit code: 0, 1, 2"]
```

```mermaid
flowchart TD
  T["git tag v1.2.3"] --> CI["CI job runs goreleaser"]
  CI --> B["cross-compile<br/>linux, macOS, windows"]
  B --> AR["archives and checksums"]
  AR --> GH["GitHub release"]
  AR --> HB["Homebrew tap, deb, rpm, Docker"]
```

## Example

### 1. Subcommands with flag.FlagSet, testable and with exit codes

```go
package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
)

const version = "0.1.0"

// run holds all the logic and returns an exit code, so it is easy to test.
func run(args []string, stdout, stderr io.Writer) int {
	if len(args) == 0 {
		fmt.Fprintln(stderr, "usage: tasks <add|list|version> [flags]")
		return 2
	}
	switch args[0] {
	case "add":
		fs := flag.NewFlagSet("add", flag.ContinueOnError) // do not call os.Exit for us
		fs.SetOutput(stderr)
		prio := fs.Int("priority", 3, "priority from 1 (high) to 5 (low)")
		done := fs.Bool("done", false, "mark as already done")
		if err := fs.Parse(args[1:]); err != nil {
			if errors.Is(err, flag.ErrHelp) {
				return 0 // -h was requested
			}
			return 2 // bad flags: usage error
		}
		if fs.NArg() == 0 {
			fmt.Fprintln(stderr, "add: missing task title")
			return 2
		}
		title := strings.Join(fs.Args(), " ") // positional args after the flags
		fmt.Fprintf(stdout, "added %q priority=%d done=%t\n", title, *prio, *done)
		return 0
	case "list":
		fmt.Fprintln(stdout, "no tasks yet")
		return 0
	case "version":
		fmt.Fprintln(stdout, "tasks", version)
		return 0
	default:
		fmt.Fprintf(stderr, "unknown command %q\n", args[0])
		return 2
	}
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr)) // os.Args[0] is the program name
}
```

Test file `main_test.go` (no process spawning needed because `run` takes writers):

```go
package main

import (
	"bytes"
	"testing"
)

func TestAdd(t *testing.T) {
	var out, errb bytes.Buffer
	code := run([]string{"add", "-priority", "1", "buy", "milk"}, &out, &errb)
	if code != 0 || out.String() != "added \"buy milk\" priority=1 done=false\n" {
		t.Fatalf("code=%d out=%q err=%q", code, out.String(), errb.String())
	}
}
```

Build and run:

```bash
go build -o tasks . && go test ./...        # test passes
./tasks add -priority 1 -done buy milk      # flags first, then the title words
./tasks add; echo "exit=$?"                 # missing title
./tasks version
```

Expected output:

```text
ok  	example.com/tasks	0.002s
added "buy milk" priority=1 done=true
add: missing task title
exit=2
tasks 0.1.0
```

A bad value such as `-priority x` prints `invalid value "x" for flag -priority: parse error`, then the `add` usage, and exits 2.

### 2. A stdin filter that works in pipelines

```go
package main

import (
	"bufio"
	"fmt"
	"os"
	"sort"
	"strings"
)

func main() {
	// If stdin is a terminal (not a pipe or file), nobody is feeding us data.
	if fi, err := os.Stdin.Stat(); err == nil && fi.Mode()&os.ModeCharDevice != 0 {
		fmt.Fprintln(os.Stderr, "usage: some-command | wordfreq")
		os.Exit(2)
	}

	counts := map[string]int{}
	sc := bufio.NewScanner(os.Stdin)
	sc.Buffer(make([]byte, 0, 64*1024), 1024*1024) // allow lines up to 1 MiB
	for sc.Scan() {
		for _, w := range strings.Fields(strings.ToLower(sc.Text())) {
			counts[strings.Trim(w, ".,!?;:\"'")]++
		}
	}
	if err := sc.Err(); err != nil { // always check Err after the loop
		fmt.Fprintln(os.Stderr, "read error:", err)
		os.Exit(1)
	}

	words := make([]string, 0, len(counts))
	for w := range counts {
		words = append(words, w)
	}
	sort.Slice(words, func(i, j int) bool {
		if counts[words[i]] != counts[words[j]] {
			return counts[words[i]] > counts[words[j]]
		}
		return words[i] < words[j]
	})
	for _, w := range words {
		fmt.Printf("%3d %s\n", counts[w], w)
	}
}
```

```bash
go build -o wordfreq .
printf 'the cat. The dog!\nthe end\n' | ./wordfreq
./wordfreq     # run at a terminal with nothing piped: prints usage to stderr, exit 2
```

Expected output of the piped run (count, then word):

```text
  3 the
  1 cat
  1 dog
  1 end
```

Because results go to stdout and the usage message to stderr, `printf ... | ./wordfreq | head -2` keeps working cleanly.

### 3. Cobra and Viper: flags, environment variables and a config file

Setup: `go mod init example.com/greet && go get github.com/spf13/cobra github.com/spf13/viper`.

```go
package main

import (
	"fmt"
	"os"
	"strings"

	"github.com/spf13/cobra"
	"github.com/spf13/viper"
)

var version = "dev" // overwritten at build time with -ldflags "-X main.version=1.2.3"

func newRootCmd() *cobra.Command {
	root := &cobra.Command{
		Use:           "greet",
		Short:         "A tiny greeting CLI",
		SilenceUsage:  true, // do not print usage for runtime errors
		SilenceErrors: true, // we print the error ourselves in main
		Version:       version,
		PersistentPreRunE: func(cmd *cobra.Command, args []string) error {
			// Flags > env vars > config file > defaults (Viper's precedence).
			viper.SetEnvPrefix("GREET")
			viper.SetEnvKeyReplacer(strings.NewReplacer("-", "_"))
			viper.AutomaticEnv()
			if err := viper.BindPFlags(cmd.Flags()); err != nil {
				return err
			}
			if cfg := viper.GetString("config"); cfg != "" {
				viper.SetConfigFile(cfg)
				return viper.ReadInConfig()
			}
			return nil
		},
	}
	root.PersistentFlags().String("config", "", "path to a YAML config file")

	hello := &cobra.Command{
		Use:   "hello [name]",
		Short: "Print a greeting",
		Args:  cobra.MaximumNArgs(1), // built-in argument validation
		RunE: func(cmd *cobra.Command, args []string) error {
			name := viper.GetString("name")
			if len(args) == 1 {
				name = args[0]
			}
			if name == "" {
				return fmt.Errorf("a name is required")
			}
			msg := fmt.Sprintf("%s, %s!", viper.GetString("greeting"), name)
			if viper.GetBool("shout") {
				msg = strings.ToUpper(msg)
			}
			fmt.Fprintln(cmd.OutOrStdout(), msg)
			return nil
		},
	}
	hello.Flags().String("name", "", "who to greet")
	hello.Flags().String("greeting", "Hello", "greeting word")
	hello.Flags().Bool("shout", false, "uppercase the message")
	root.AddCommand(hello)
	return root
}

func main() {
	if err := newRootCmd().Execute(); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}
```

Build with an embedded version and try the configuration layers:

```bash
go build -ldflags "-X main.version=1.2.3" -o greet .
./greet hello Ada                       # defaults
./greet hello --greeting Hi --shout Ada # flags
GREET_GREETING=Hola ./greet hello Ada   # environment variable
printf 'greeting: Bonjour\nname: Zoe\n' > g.yaml
./greet hello --config g.yaml           # config file
./greet hello; echo "exit=$?"           # no name anywhere
./greet --version
```

Expected output:

```text
Hello, Ada!
HI, ADA!
Hola, Ada!
Bonjour, Zoe!
error: a name is required
exit=1
greet version 1.2.3
```

Precedence is flag over environment over file over default, so `GREET_GREETING=Hola ./greet hello --greeting Hi Ada` prints `Hi, Ada!`.

## Pitfalls

- **Calling `flag.Parse` too late or not at all.** Flag variables keep defaults until `Parse` runs. Call it first in `main` (or on your `FlagSet`).
- **Flags after positional arguments.** With the standard `flag` package, `app file -v` leaves `-v` unparsed. Document "flags first", or switch to Cobra.
- **`os.Exit` or `log.Fatal` skipping defers.** Temp files and flushes are never cleaned up. Put the work in `run() error`, `defer` inside it, and exit once in `main`.
- **Mixing data and messages on stdout.** Progress text breaks pipes. Print results to stdout and everything else (usage, errors, progress) to stderr.
- **Silent scanner truncation.** `bufio.Scanner` stops with `bufio.ErrTooLong` on lines over 64 KiB, which you only see by checking `sc.Err()`. Raise the limit with `sc.Buffer` or use `bufio.Reader`.
- **Hidden global state in Cobra and Viper.** Package-level `rootCmd` variables and the global `viper` instance make tests interfere with one another. Build the command tree in a function (`newRootCmd()`) and call `SetArgs`, `SetOut` and `SetErr` in tests.
- **Cgo breaking cross-compiles.** A dependency using cgo fails when targeting another OS. Set `CGO_ENABLED=0` and pick pure-Go libraries when you can.
- **Unhelpful exit codes.** Returning 0 after an error makes scripts think everything worked. Return non-zero for every failure, and keep 2 for usage errors.

> **Note:** Secrets (API tokens, passwords) should come from environment variables or a file, never from flags, because command-line arguments are visible to other users through `ps` and are saved in shell history.

## Revision questions

<details>
<summary>What does os.Args contain, and why is the flag package usually better?</summary>

`os.Args[0]` is the program name and the rest are the raw argument strings. The flag package parses names, values and types, generates `-h` help and validates input, so you avoid hand-written parsing.

</details>

<details>
<summary>How do you implement subcommands with only the standard library?</summary>

Switch on `os.Args[1]`, create a `flag.NewFlagSet` per subcommand, and call `fs.Parse(os.Args[2:])`. Use `ContinueOnError` so errors return to you, and read leftover positional arguments with `fs.Args()`.

</details>

<details>
<summary>What do Cobra and Viper each do, and what is Viper's precedence order?</summary>

Cobra builds the command tree: subcommands, flags, arguments validation, help and completion. Viper merges configuration sources. Precedence from highest to lowest: explicit Set, flags, environment variables, config file, defaults.

</details>

<details>
<summary>Why should logic live in a run function rather than main with os.Exit?</summary>

`os.Exit` terminates immediately without running deferred calls, and `main` cannot be tested easily. A `run(args, stdin, stdout, stderr) int` function can use `defer`, be called from tests with in-memory buffers, and `main` just calls `os.Exit(run(...))` once.

</details>

<details>
<summary>How can a program tell whether stdin is piped or a terminal?</summary>

Call `os.Stdin.Stat()` and check whether `Mode()&os.ModeCharDevice` is non-zero. If it is, stdin is a character device, typically a terminal. Note that `/dev/null` is also a character device.

</details>

<details>
<summary>How do you produce binaries for several platforms and embed a version?</summary>

Set `GOOS` and `GOARCH` for `go build`, optionally `CGO_ENABLED=0`, and inject the version with `-ldflags "-X main.version=1.2.3"`. GoReleaser automates this for all targets from a `.goreleaser.yaml`, builds archives and checksums, and publishes a release when you push a tag.

</details>

## Related

- [[go-basics]] for the language fundamentals used here
- [[error-handling-go]] for returning errors from `run` and choosing exit codes
- [[testing-go]] for testing CLI logic with in-memory readers and writers
- [[context]] for handling Ctrl-C and cancellation
- [[logging-slog]] for structured logging in CLI and service programs
- [[project-layout-go]] for organising `cmd/` directories and packages
