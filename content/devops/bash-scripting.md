---
title: "Bash scripting"
summary: "Writing Bash scripts that are safe to run unattended: variables and quoting, conditionals, loops, functions, exit codes, pipes, strict mode, traps and ShellCheck."
parent: linux-essentials
order: 10
level: beginner
tags: [devops]
updated: 2026-12-09
sources:
  - https://www.gnu.org/software/bash/manual/bash.html
  - https://www.shellcheck.net/wiki/
  - https://mywiki.wooledge.org/BashGuide
  - https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html
---

## TL;DR

A **Bash script** is a text file of shell commands that runs top to bottom, so you can automate what you would otherwise type by hand: backups, deploys, health checks, CI steps. The core pieces are variables, `if`/`case`, loops, functions and exit codes. Scripts that run unattended must be defensive: quote every variable, start with `set -euo pipefail`, clean up with `trap`, and lint with **ShellCheck**.

## Explained simply

### The problem, before any jargon

Much of operations work is typing the same commands again and again: make a backup, check whether a service is up, copy a build somewhere, clean old logs. Typing them by hand is slow and error-prone, and it cannot happen at 3 a.m. while you sleep. A **Bash script** is simply those commands saved in a text file, so a computer can run them for you, top to bottom, the same way every time.

The catch is that a script runs **unattended**. Nobody is watching to notice that a step failed, that a file name had a space in it, or that a setting was never filled in. Bash's default behaviour in those cases is to carry on quietly, which is how scripts end up deleting the wrong folder or "succeeding" with a half-finished job. Writing good Bash is mostly about learning those defaults and switching them off.

### The picture to keep in your head

A script is a recipe card handed to a very literal kitchen assistant.

- The assistant is the **shell**, the program that reads commands and runs them. Bash is one shell. The first line of the card, the **shebang** (`#!/usr/bin/env bash`), says which assistant should read it.
- **Variables** are labelled bowls. `flour=200` puts 200 into the bowl named `flour` (no spaces around `=`). Writing `$flour` means "whatever is in that bowl". Swapping in the contents is called **expansion**.
- **Quoting** is how the assistant reads your handwriting. If the bowl `sugar` holds "brown sugar" and you write `$sugar` without quotes, the assistant sees two items, `brown` and `sugar` (this is **word splitting**). Writing `"$sugar"` keeps it as one item. Single quotes (`'$sugar'`) mean "take these exact characters, do not look in any bowl".
- Every step ends with a thumbs-up or thumbs-down: the **exit code**. `0` means success; anything else is a failure. `if` just looks at that thumb.
- By default the assistant is dangerously cheerful. If the oven fails to turn on, it keeps going and serves raw dough. Three switches fix this, together called **strict mode**: `set -e` (stop at the first failed step), `set -u` (complain about a bowl that was never filled instead of treating it as empty), and `set -o pipefail` (notice a failure anywhere on an assembly line of commands, not just at the end).
- A **trap** is the instruction "whatever happens, clean the counter before you leave". It runs when the script exits, success or failure.

### Step by step: a tiny file checker

```bash
#!/usr/bin/env bash
set -euo pipefail
file="${1:-notes.txt}"
echo "Checking $file"
if [[ -f "$file" ]]; then
  lines=$(wc -l < "$file")
  echo "$file has $lines lines"
else
  echo "missing: $file" >&2
  exit 1
fi
```

Save it as `check.sh`, run `chmod +x check.sh` (give it permission to run), and create a 3-line file called `my notes.txt` (note the space).

**Run 1:** `./check.sh "my notes.txt"`

1. The quotes on the command line make `my notes.txt` a single **argument**. Inside the script, the first argument is `$1`.
2. `${1:-notes.txt}` means "use `$1`, or `notes.txt` if none was given". So `file` holds `my notes.txt`.
3. `echo` prints `Checking my notes.txt`.
4. `[[ -f "$file" ]]` tests "is this a regular file?". It is, so the exit code is 0 and `if` takes the first branch.
5. `$(wc -l < "$file")` runs a command and captures its output (**command substitution**): `3`.
6. Output: `my notes.txt has 3 lines`. The script ends with exit code 0.

**Run 2:** `./check.sh` with no argument

1. `$1` is unset, so `file` becomes `notes.txt`. Thanks to the `:-` default, `set -u` does not complain.
2. The test fails, so the `else` branch prints `missing: notes.txt` to **stderr** (`>&2`, the error output stream, kept separate from normal output).
3. `exit 1` reports failure. A cron job or CI system sees the non-zero code and can alert.

**What if you forget the quotes?** Change the test to `[[ -f $file ]]` and it still works, because `[[ ]]` is special. But write `ls $file` and Bash splits the value into `my` and `notes.txt`, then looks for two files that do not exist. Write `wc -l < $file` and Bash stops with `ambiguous redirect`. The quotes are the whole fix.

| Run | `$1` | `file` | Branch | Output | Exit code |
| --- | --- | --- | --- | --- | --- |
| 1 | `my notes.txt` | `my notes.txt` | if | `... has 3 lines` | 0 |
| 2 | (unset) | `notes.txt` | else | `missing: notes.txt` | 1 |

### Loops, functions and pipes in plain words

A `for` loop repeats steps for each item: `for f in *.log; do ...; done` runs once per log file (`*.log` is a **glob**, a filename pattern). A `while read -r line` loop processes a file line by line. A **function** is a named mini-recipe you call like a command; inside it, its own arguments are `$1`, `$2`. It hands back text by printing it, which the caller captures with `$(...)`. Use `local` for its variables so they do not leak out.

A **pipe** `a | b` feeds the output of `a` into `b`. Without `pipefail`, only the last command's result counts, so `curl URL | tar xz` looks successful even when the download failed.

### Why the safety habits matter

- `set -e` has blind spots: it ignores failures inside `if` conditions and in commands joined with `&&` or `||`. Check critical steps explicitly.
- `"${dir:?}"` aborts if `dir` is empty, so `rm -rf "${dir:?}"/*` can never turn into `rm -rf /*`.
- `mktemp` makes a unique temporary file or folder; pair it with `trap 'rm -rf "$tmp"' EXIT`.
- **ShellCheck** is a free tool that reads your script and flags these mistakes (unquoted variables, Bash-only syntax in a `#!/bin/sh` script) before you run it.

### How you will use this

- Backups, deploy steps, health checks and cron jobs: start every script with `set -euo pipefail`.
- Any variable holding a path or user input: wrap it in double quotes.
- A CI step "passes" but nothing happened: look for a pipe without `pipefail`.
- A script works on your laptop but fails in an Alpine or Debian container: it uses Bash syntax under `#!/bin/sh`.
- Before committing a script: run `shellcheck script.sh`.
- When the script needs JSON parsing or real data structures: switch to Python or Go.

## Core idea

### What a script is and how it runs

A **script** is a file containing commands. The first line, the **shebang**, tells the kernel which interpreter to use:

```bash
#!/usr/bin/env bash
```

`/usr/bin/env bash` finds `bash` on the `PATH` (the list of directories searched for programs), which is more portable than hard-coding `/bin/bash`. To run the file directly you need the execute bit (`chmod +x script.sh`), then call it with `./script.sh`. Running `bash script.sh` also works without the execute bit.

Bash is not the same as **POSIX sh**, the standardised minimal shell. Features such as `[[ ]]`, arrays and `${var,,}` are Bash-only. If the shebang says `#!/bin/sh`, many systems (Debian, Ubuntu, Alpine) run `dash` or `ash`, and Bash syntax will fail. Current Bash is the 5.x series (5.3 was released in 2025); macOS still ships the very old 3.2 as `/bin/bash`, so install a newer one with Homebrew if you script on a Mac.

### Variables, quoting and expansion

A **variable** is assigned with no spaces around `=`: `name="web"`. You read it with `$name` or `${name}`. This substitution is called **parameter expansion**.

**Quoting** controls what the shell does with text:

| Form | Behaviour | Example result for `name=web` |
| --- | --- | --- |
| `"double $name"` | Expands variables and `$(...)`, keeps spaces together | `double web` |
| `'single $name'` | Completely literal | `single $name` |
| `$name` unquoted | Expands, then **splits on spaces** and **expands globs** like `*` | Dangerous if the value contains spaces |

The rule: always write `"$var"` unless you specifically want splitting.

**Command substitution** `$(command)` captures a command's output: `today=$(date +%F)`. **Arithmetic expansion** `$(( 2 + 3 ))` does integer maths.

Useful expansions:

| Syntax | Meaning |
| --- | --- |
| `${var:-default}` | Use `default` if `var` is unset or empty |
| `${var:?message}` | Abort with `message` if `var` is unset or empty |
| `${file%.txt}` | Remove the shortest `.txt` suffix |
| `${path##*/}` | Remove everything up to the last `/` (basename) |
| `${#var}` | Length of the string |

**Special parameters**: `$0` is the script name, `$1`, `$2`... are **positional arguments**, `$#` is how many there are, `"$@"` is all of them as separate quoted words, and `$?` is the exit code of the last command.

**Environment variables** are variables exported to child processes with `export NAME=value`. Plain variables stay local to the current shell.

### Exit codes and conditionals

Every command returns an **exit status**: `0` is success (true), non-zero is failure (false). `if` simply runs a command and checks that status:

```bash
if grep -q "ERROR" app.log; then echo "found errors"; fi
```

`[[ ... ]]` is Bash's **test** command for comparisons:

| Test | True when |
| --- | --- |
| `[[ -f path ]]` | Regular file exists |
| `[[ -d path ]]` | Directory exists |
| `[[ -z "$s" ]]` / `[[ -n "$s" ]]` | String is empty / not empty |
| `[[ "$a" == "$b" ]]` | Strings are equal (right side may be a glob pattern) |
| `[[ "$s" =~ ^v[0-9]+$ ]]` | Regular expression match |
| `(( n > 5 ))` | Arithmetic comparison |

`&&` runs the next command only if the previous succeeded, `||` only if it failed: `mkdir -p out || exit 1`.

`case` matches one value against several patterns, which is cleaner than a long `if/elif` chain for subcommands.

### Loops and functions

```bash
for f in *.log; do echo "$f"; done        # loop over files (glob)
for i in {1..3}; do echo "$i"; done       # brace expansion
while read -r line; do echo "$line"; done < file.txt   # read a file line by line
```

A **function** groups commands and is called like a command. Its arguments are `$1`, `$2`... inside the function. Use `local` so variables do not leak into the rest of the script. A function "returns" data by printing it (captured with `$(...)`) and returns success or failure with `return N`.

### Pipes and pipelines

A **pipeline** `a | b | c` connects stdout of each command to stdin of the next. By default the pipeline's exit code is that of the **last** command only, so `false | true` "succeeds". That hides failures, which is why strict mode adds `pipefail`.

### Strict mode and cleanup

Unsafe defaults in Bash: unset variables silently become empty strings, and the script keeps running after a failed command. The common defensive header is:

```bash
set -euo pipefail
```

| Option | Effect |
| --- | --- |
| `-e` (errexit) | Exit when a command fails (with exceptions: inside `if` conditions, before `&&`/`||`, and so on) |
| `-u` (nounset) | Treat use of an unset variable as an error |
| `-o pipefail` | A pipeline fails if any command in it fails |

`trap 'commands' EXIT` registers commands to run when the script exits for any reason, perfect for deleting temp files. `trap ... ERR` runs on a failing command, useful for printing the line number.

```mermaid
flowchart TD
  A["Start: set -euo pipefail"] --> B[Parse arguments]
  B -->|invalid| U["Print usage, exit 2"]
  B --> C["mktemp + trap cleanup EXIT"]
  C --> D[Do the work]
  D -->|any command fails| E["errexit: script stops"]
  D -->|success| F["exit 0"]
  E --> G[trap runs cleanup]
  F --> G
  U --> G
```

### Linting with ShellCheck

**ShellCheck** is a static analyser for shell scripts. It catches unquoted variables, useless `cat`, `cd` without error handling, Bash-isms in `sh` scripts and dozens of other bugs. Run `shellcheck script.sh` locally and in CI. Each warning has a code like `SC2086` with an explanation page on the ShellCheck wiki.

## Example

### 1. A first script with arguments and a default

```bash
cat > greet.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

name="${1:-world}"                 # first argument, or "world" if none given
count="$#"                         # number of arguments
echo "Hello, ${name}! (got ${count} argument(s))"
echo "Today is $(date +%A)"        # command substitution
EOF
chmod +x greet.sh
./greet.sh
./greet.sh "Tapan Shah"            # quotes keep the two words as ONE argument
```

Expected output (weekday will vary):

```text
Hello, world! (got 0 argument(s))
Today is Sunday
Hello, Tapan Shah! (got 1 argument(s))
Today is Sunday
```

### 2. Loops, functions and `case`: a log summariser

```bash
mkdir -p logs
printf 'INFO start\nERROR db down\nINFO retry\nERROR db down\n' > logs/app-1.log
printf 'INFO start\nWARN slow\n' > logs/app-2.log

cat > logsum.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

count_level() {                    # usage: count_level LEVEL FILE
  local level="$1" file="$2"
  grep -c "^${level} " "$file" || true   # grep -c exits 1 when count is 0; don't let -e kill us
}

usage() { echo "usage: $0 {errors|summary} DIR" >&2; exit 2; }

[[ $# -eq 2 ]] || usage
mode="$1" dir="$2"
[[ -d "$dir" ]] || { echo "not a directory: $dir" >&2; exit 1; }

case "$mode" in
  errors)
    for f in "$dir"/*.log; do
      printf '%-12s %s\n' "${f##*/}" "$(count_level ERROR "$f")"   # ${f##*/} = file name only
    done
    ;;
  summary)
    cat "$dir"/*.log | cut -d' ' -f1 | sort | uniq -c
    ;;
  *) usage ;;
esac
EOF
chmod +x logsum.sh
./logsum.sh errors logs
./logsum.sh summary logs
./logsum.sh nope logs; echo "exit code: $?"
```

Expected output:

```text
app-1.log    2
app-2.log    0
      2 ERROR
      3 INFO
      1 WARN
usage: ./logsum.sh {errors|summary} DIR
exit code: 2
```

### 3. A production-style backup script with cleanup and retries

This is the kind of script a cron job or CI step runs unattended. It archives a directory, retries an upload step, always cleans its temp directory, and reports the failing line if something breaks.

```bash
cat > backup.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'                                   # split only on newlines and tabs, not spaces

SRC="${1:?usage: backup.sh SOURCE_DIR DEST_DIR}"
DEST="${2:?usage: backup.sh SOURCE_DIR DEST_DIR}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

workdir="$(mktemp -d)"                        # unique temp dir, never a fixed /tmp/backup
trap 'rm -rf "$workdir"' EXIT                 # runs on success, failure or Ctrl+C
trap 'echo "failed at line $LINENO" >&2' ERR

log() { printf '%s %s\n' "$(date -u +%T)" "$*" >&2; }   # logs go to stderr

retry() {                                     # usage: retry N command args...
  local attempts="$1"; shift
  local n=1
  until "$@"; do
    (( n >= attempts )) && return 1
    log "attempt $n failed, retrying in $n s"
    sleep "$n"; n=$(( n + 1 ))
  done
}

archive="$workdir/backup-$STAMP.tar.gz"
log "archiving $SRC"
tar -czf "$archive" -C "$(dirname "$SRC")" "$(basename "$SRC")"

mkdir -p "$DEST"
log "copying to $DEST"
retry 3 cp "$archive" "$DEST/"                # in real life: aws s3 cp, rsync, etc.

ls "$DEST" | sort | head -n -5 | while read -r old; do   # keep only the newest 5
  log "pruning $old"; rm -f "$DEST/$old"
done
log "done: $(basename "$archive")"
EOF
chmod +x backup.sh
shellcheck --severity=warning backup.sh && echo "shellcheck: clean"   # hide info-level notes
./backup.sh logs /tmp/backups
./backup.sh; echo "exit code: $?"
```

Expected output (timestamps will differ):

```text
shellcheck: clean
10:14:02 archiving logs
10:14:02 copying to /tmp/backups
10:14:02 done: backup-20261206T101402Z.tar.gz
./backup.sh: line 5: 1: usage: backup.sh SOURCE_DIR DEST_DIR
exit code: 1
```

Note `head -n -5` (print all but the last 5 lines) is a GNU coreutils feature; it does not exist on macOS/BSD `head`. Without `--severity=warning`, ShellCheck adds an info note (SC2012) suggesting `find` instead of parsing `ls`; for timestamped names you created yourself, `ls` is acceptable.

## Pitfalls

- **Unquoted variables.** `rm -rf $dir/*` with an empty or space-containing `dir` can delete the wrong things. Always quote (`"$dir"`), and guard critical ones with `${dir:?}` so an empty value aborts instead of expanding to `/*`.
- **Spaces around `=`.** `name = web` runs a command called `name` with arguments `=` and `web`. Assignments must be `name=web`.
- **Assuming `set -e` catches everything.** It is ignored in `if` conditions, in commands joined by `&&`/`||`, and in some subshells; `local x=$(cmd)` also hides `cmd`'s failure because `local` itself succeeds. Declare first (`local x`), then assign (`x=$(cmd)`), and check critical results explicitly.
- **Forgetting `pipefail`.** `curl ... | tar xz` reports success even if `curl` failed, because only `tar`'s status counts. Enable `set -o pipefail`.
- **Using Bash features under `#!/bin/sh`.** `[[ ]]`, arrays and `{1..3}` break under dash/ash, common in Debian and Alpine containers. Match the shebang to the syntax, and let ShellCheck tell you which is which.
- **Fixed temp file names.** `/tmp/out.txt` collides when two runs overlap and is a security risk. Use `mktemp` plus a `trap` for cleanup.
- **Printing logs to stdout in functions that return data.** Callers capturing `$(func)` get the log lines mixed into the value. Send logs to stderr (`>&2`).
- **Scripts that grow into programs.** Once you need data structures, JSON parsing or unit tests, move to Python or Go. Bash is glue, not an application language.

> **Note:** Quote every expansion (`"$var"`, `"$@"`, `"$(cmd)"`) and start every script with `set -euo pipefail`. Those two habits prevent most real-world Bash disasters.

## Revision questions

<details>
<summary>What is the difference between `"$@"` and `$*` when passing arguments on?</summary>

`"$@"` expands to each original argument as a separate, intact word, so `"my file.txt"` stays one argument. Unquoted `$*` joins and re-splits everything on whitespace, breaking arguments that contain spaces. Use `"$@"` to forward arguments.

</details>

<details>
<summary>Why does `set -o pipefail` matter for `curl -s URL | grep ok`?</summary>

Without it, the pipeline's exit status is `grep`'s alone, so a failed download looks like success if grep's result is used. With `pipefail`, the pipeline returns the first non-zero status, so the curl failure is visible and `set -e` can stop the script.

</details>

<details>
<summary>What would happen if `DIR` is unset and the script runs `rm -rf "$DIR"/cache` without `set -u`?</summary>

`$DIR` expands to an empty string, so the command becomes `rm -rf /cache`, operating on the root filesystem. With `set -u` the script aborts on the unset variable, and `"${DIR:?}"` gives the same protection explicitly.

</details>

<details>
<summary>How does a Bash function return a string value?</summary>

It prints the value to stdout and the caller captures it with command substitution: `result=$(myfunc)`. The `return` keyword only sets a numeric exit status (0 to 255), which signals success or failure.

</details>

<details>
<summary>Why prefer `trap 'rm -rf "$tmp"' EXIT` over an `rm` at the end of the script?</summary>

The final `rm` never runs if the script exits early because of an error, `exit`, or `set -e`. An EXIT trap runs whenever the shell exits, including on Ctrl+C (SIGINT), so temp files are always cleaned up.

</details>

<details>
<summary>Practical: write a loop that pings three hosts and prints `UP` or `DOWN` for each.</summary>

```bash
for h in example.com localhost 10.255.255.1; do
  if ping -c1 -W1 "$h" >/dev/null 2>&1; then echo "$h UP"; else echo "$h DOWN"; fi
done
```

`ping -c1` sends one packet and `-W1` waits one second (Linux iputils syntax); the `if` checks ping's exit code.

</details>

## Related

- [[linux-essentials]]
- [[ci-cd-pipelines]]
- [[git-workflows]]
- [[dockerfile-best-practices]]
- [[python/python-basics]]
