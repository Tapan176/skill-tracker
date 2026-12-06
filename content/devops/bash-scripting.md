---
title: "Bash scripting"
summary: "Writing Bash scripts that are safe to run unattended: variables and quoting, conditionals, loops, functions, exit codes, pipes, strict mode, traps and ShellCheck."
parent: linux-essentials
order: 10
level: beginner
tags: [devops]
updated: 2026-12-06
sources:
  - https://www.gnu.org/software/bash/manual/bash.html
  - https://www.shellcheck.net/wiki/
  - https://mywiki.wooledge.org/BashGuide
  - https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html
---

## TL;DR

A **Bash script** is a text file of shell commands that runs top to bottom, so you can automate what you would otherwise type by hand: backups, deploys, health checks, CI steps. The core pieces are variables, `if`/`case`, loops, functions and exit codes. Scripts that run unattended must be defensive: quote every variable, start with `set -euo pipefail`, clean up with `trap`, and lint with **ShellCheck**.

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

## Explained simply

A Bash script is a recipe card you hand to a very literal kitchen assistant. The assistant reads each line, does exactly that, and moves on. Variables are labelled bowls: `flour=200` puts 200 into the bowl named flour, and `$flour` means "whatever is in that bowl".

Quoting is about how the assistant reads your handwriting. If a bowl contains "brown sugar" and you write `$sugar` without quotes, the assistant sees two separate items, "brown" and "sugar". Writing `"$sugar"` keeps it as one item.

By default this assistant is dangerously cheerful: if a step fails ("the oven did not turn on"), it keeps going and serves raw dough. `set -e` tells it to stop at the first failure, `set -u` tells it to complain about an empty bowl it was never given, and `pipefail` makes it notice failures in the middle of an assembly line. A `trap` is the instruction "whatever happens, clean the counter before you leave".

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
