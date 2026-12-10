---
title: "Text processing on the command line"
summary: "Pipes, redirection and the classic filter tools (grep, sed, awk, cut, sort, uniq, xargs, find) plus jq for JSON, with practical recipes for analysing logs and API output."
parent: linux-essentials
order: 30
level: intermediate
tags: [devops, linux, shell, grep, awk, sed, jq]
updated: 2026-12-09
sources:
  - https://www.gnu.org/software/grep/manual/grep.html
  - https://www.gnu.org/software/sed/manual/sed.html
  - https://www.gnu.org/software/gawk/manual/gawk.html
  - https://www.gnu.org/software/findutils/manual/html_mono/find.html
  - https://jqlang.github.io/jq/manual/
---

## TL;DR

Unix tools each do one small job on **text streams**, and the **pipe** (`|`) chains them: `grep` selects lines, `cut` and `awk` pick columns, `sort | uniq -c` counts, `sed` rewrites, `xargs` turns output into arguments, `find` locates files, and `jq` does the same for JSON. A one-line pipeline can answer questions like "which IPs hit us most?" in seconds, with no script and no database.

## Explained simply

### The problem, before any jargon

Your web server has written a log file with 200,000 lines, one per request, and your manager asks: "Which visitor sent the most requests, and how many errors did we return?" You could open the file in a text editor and scroll, which is hopeless. You could write a Python script, which takes ten minutes. Or you could type one line into the terminal and have the answer in a second.

Linux and macOS come with a set of small, old, very fast programs that each do one simple thing to text: keep certain lines, pick out a column, sort, count, replace words. On their own each is almost trivial. The power comes from joining them, so the output of one becomes the input of the next. This topic teaches those tools and, more importantly, the habit of building answers out of them one step at a time.

### The picture to keep in your head

Imagine a factory conveyor belt carrying boxes, where each box is one line of text.

- Each worker on the belt does one trivial job. One throws away boxes that do not match a pattern (`grep`). One tears off all but one label, keeping a single column (`awk` or `cut`). One puts the boxes in order (`sort`). One groups identical boxes that sit next to each other and writes how many there were (`uniq -c`). One lets only the first few boxes through (`head`).
- Workers know nothing about each other. They only agree that boxes arrive on the belt and leave on the belt. The incoming belt is **stdin** (standard input), the outgoing belt is **stdout** (standard output). Every program has both.
- The belt between two workers is the **pipe**, written `|`. `a | b` means "send a's output into b's input". All the workers run at once, so even a huge file streams through without being loaded into memory.
- Broken boxes go down a separate chute, **stderr** (standard error), so error messages do not get mixed into your results. It still shows on your screen by default.
- The loading dock is **redirection**: instead of the belt ending at your screen, `> file` sends the finished boxes to a file (replacing it), and `>> file` adds them to the end of an existing file.
- Some workers need a description of what to look for, such as "lines ending in 500". That description is a **regular expression** (regex), a small pattern language: `^` means start of line, `$` end of line, `.` any character, `[0-9]` any digit.
- `jq` is a worker trained to open one special kind of nested box: **JSON**, the format APIs and cloud tools speak. It does for JSON what the others do for lines.

### Step by step: who sent the most requests?

Here is a tiny log, `mini.log`, with four space-separated columns: visitor IP, method, path and status code.

```text
10.0.0.2 GET /home 200
10.0.0.1 GET /login 404
10.0.0.2 POST /cart 200
10.0.0.3 GET /report 500
10.0.0.2 GET /home 200
```

Build the pipeline one stage at a time and look at the output after each stage. This is exactly how experienced people write them.

1. **Pick the first column.** `awk` splits each line on spaces into fields `$1`, `$2` and so on.

```bash
awk '{print $1}' mini.log
```

Output: `10.0.0.2`, `10.0.0.1`, `10.0.0.2`, `10.0.0.3`, `10.0.0.2` (one per line).

2. **Sort them**, so identical IPs sit next to each other: add `| sort`. Output: `10.0.0.1`, `10.0.0.2`, `10.0.0.2`, `10.0.0.2`, `10.0.0.3`.
3. **Count runs of identical lines**: add `| uniq -c`. Output:

```text
      1 10.0.0.1
      3 10.0.0.2
      1 10.0.0.3
```

4. **Rank by count, biggest first**: add `| sort -rn` (`-n` numeric, `-r` reverse). `10.0.0.2` with 3 now comes first.
5. **Keep the top line**: add `| head -n 1`. The full command and answer:

```bash
awk '{print $1}' mini.log | sort | uniq -c | sort -rn | head -n 1
```

```text
      3 10.0.0.2
```

Why step 2 matters: `uniq` only merges *neighbouring* duplicates. Skip the sort and you get five lines each counted once, which is the single most common mistake with this tool.

The second question, "how many errors?", is a filter and a count. `awk '$4 >= 400' mini.log` keeps lines whose fourth field is at least 400 (two lines: the 404 and the 500), and adding `| wc -l` (count lines) prints `2`.

The pattern `sort | uniq -c | sort -rn | head` is worth memorising as a phrase: group, count, rank, show the top. It answers "most common X" for any X you can cut out of a line.

### Which tool for which job

- `grep 'pattern' file`: keep lines that match. `-i` ignores case, `-v` keeps lines that do *not* match, `-c` counts, `-r` searches folders.
- `cut -d',' -f2`: take field 2 of comma-separated text. Fine for one clean delimiter; use `awk` when spacing is irregular.
- `awk`: columns, conditions (`$4 >= 400`) and arithmetic (`{s += $10} END {print s}` sums a column).
- `sed 's/old/new/g'`: replace text on every line. With `-i` it edits the file in place, so preview without `-i` first.
- `find`: list files by name, age or size, for example `find /var/log -name '*.log' -mtime +30` (older than 30 days).
- `xargs`: turn lines of input into arguments for commands that do not read stdin, such as `rm`.
- `jq`: query JSON, for example `jq -r '.items[].name'` prints the `name` of every item.

### Working safely

These tools are fast enough to do damage quickly. Use the order **list, preview, apply, verify**: first see which files match, then run `sed` without `-i` to see the change, then apply it (ideally with a backup such as `-i.bak`), then check the result. Do the same with `find`: run it with `-print` before running it with `-delete`. Always put patterns in single quotes so the shell does not alter them.

### How you will use this

- Incident triage: top IPs, top paths, count of 5xx responses per minute, straight from the access log.
- Finding errors with surrounding context: `grep -n -C2 'ERROR' app.log`.
- Bulk edits across config files: `grep -rl` to find them, `sed` to change them.
- Cleaning up disks: `find` old or large files, preview, then delete.
- Reading API and Kubernetes output: pipe `kubectl ... -o json` or `aws ...` into `jq` to pull out names, IDs or failing items.

## Core idea

### Streams, pipes and redirection

Every process starts with three **file descriptors** (numbered handles to open streams):

| Name | Number | Default | Purpose |
| --- | --- | --- | --- |
| **stdin** | 0 | keyboard | Input |
| **stdout** | 1 | terminal | Normal output |
| **stderr** | 2 | terminal | Errors and diagnostics |

**Redirection** rewires them using the shell:

- `cmd > file` writes stdout to a file, replacing it; `cmd >> file` appends.
- `cmd < file` feeds a file to stdin.
- `cmd 2> err.log` redirects stderr only; `cmd > out.log 2>&1` sends both to the same file (order matters: the `2>&1` must come after `> out.log`); Bash also accepts `&> file`.
- `cmd > /dev/null` discards output; `/dev/null` is a file that swallows everything.
- `cmd <<'EOF' ... EOF` is a **here document**: multi-line literal input. Quoting the marker (`'EOF'`) stops variable expansion.
- `cmd <<< "text"` is a **here string**.

A **pipe** connects the stdout of one command to the stdin of the next: `a | b | c`. All commands run at the same time and data flows through a small kernel buffer, so even huge files are processed without loading them into memory. By default only stdout travels through the pipe, so stderr still appears on the terminal. Use `2>&1 |` or `|&` to pipe both. `tee file` copies stdin to both a file and stdout, useful for saving the middle of a pipeline: `cmd | tee raw.txt | grep ERROR`.

In a pipeline the exit status is that of the last command unless you run `set -o pipefail`, which makes it the last non-zero status. Scripts should enable it (see [[bash-scripting]]).

### Regular expressions in one minute

A **regular expression** (regex) is a pattern language for matching text. Tools differ in dialect:

- **BRE** (basic): `grep`, `sed` default. `+`, `?`, `|` and grouping need backslashes (`\+`, `\|`, `\(...\)`).
- **ERE** (extended): `grep -E`, `sed -E`, `awk`. Operators work unescaped.
- **PCRE** (Perl-compatible): `grep -P` on GNU grep. Adds `\d`, lookaheads, and non-greedy `.*?`.

Building blocks: `.` any character, `*` zero or more, `+` one or more, `?` optional, `^` start of line, `$` end of line, `[abc]` a character class, `[^abc]` anything except those, `(a|b)` alternation, `{3}` exactly three, `\b` word boundary (GNU). Always put the pattern in **single quotes** so the shell does not expand it.

### grep: select lines

`grep PATTERN [files]` prints matching lines. The options you will use daily:

- `-i` ignore case; `-v` invert (lines that do not match); `-w` whole word; `-x` whole line.
- `-n` show line numbers; `-c` count matching lines; `-l` list only file names; `-o` print only the matched part.
- `-r` recurse into directories; `--include='*.log'` restricts files.
- `-A 3`, `-B 3`, `-C 3` show lines After, Before and around (Context) each match.
- `-E` extended regex; `-F` fixed string (no regex, fastest and safest for literals).
- Exit status: 0 when something matched, 1 when nothing matched, 2 for an error. Scripts use this: `if grep -q ERROR app.log; then ...`.

`rg` (ripgrep) is a popular faster alternative that respects `.gitignore`, but `grep` is on every server.

### cut, sort, uniq, tr, wc, head, tail

- `cut -d',' -f1,3` selects delimited fields; `cut -c1-10` selects characters. It only splits on one literal delimiter, so repeated spaces confuse it (use `awk` instead).
- `sort` orders lines: `-n` numeric, `-r` reverse, `-k2` by second field, `-t,` set field separator, `-u` unique, `-h` human sizes like `2K 1G`. Set `LC_ALL=C` for fast byte-order sorting.
- `uniq` collapses **adjacent** duplicates, so you almost always run `sort | uniq`. `uniq -c` prefixes counts; `uniq -d` shows only duplicated lines.
- `tr 'a-z' 'A-Z'` translates characters; `tr -d '\r'` deletes carriage returns from Windows files; `tr -s ' '` squeezes repeated spaces.
- `wc -l` counts lines, `-w` words, `-c` bytes.
- `head -n 5` and `tail -n 5` show the start and end; `tail -f` follows a growing file; `tail -n +2` skips a header line.

The famous **frequency idiom** combines them: `sort | uniq -c | sort -rn | head`. Read it as "group, count, rank, top ten."

### sed: stream editor

`sed` applies commands to each line. The most important is **substitute**: `sed 's/old/new/'` replaces the first match per line; the `g` flag replaces all (`s/old/new/g`). Other facts:

- `-n` turns off automatic printing, `p` prints: `sed -n '10,20p' file` prints lines 10 to 20. `sed '5d'` deletes line 5; `sed '/^#/d'` deletes comment lines.
- `-E` enables extended regex; `&` in the replacement is the whole match; `\1` refers to the first capture group.
- Use another delimiter when text contains slashes: `sed 's|/var/www|/srv/www|g'`.
- `-i` edits the file **in place**. GNU sed: `sed -i 's/a/b/' f`. macOS/BSD sed requires a suffix argument: `sed -i '' 's/a/b/' f`. Writing `-i.bak` keeps a backup and works on both.

### awk: columns and small programs

`awk` reads input line by line, splits each line into **fields** (`$1`, `$2`, ..., `$NF` is the last; `$0` is the whole line) on whitespace by default, and runs `pattern { action }` pairs.

- `-F,` sets the field separator (`-F'\t'` for tabs). `NR` is the current line number, `NF` the number of fields.
- `awk '$9 >= 500'` prints lines where field 9 is at least 500 (default action is print).
- `awk '{print $1, $7}'` prints chosen columns; `awk 'NR>1'` skips a header.
- `BEGIN { ... }` runs before the first line, `END { ... }` after the last. Associative arrays make aggregation easy: `awk '{c[$1]++} END {for (k in c) print k, c[k]}'`.
- `awk '{s+=$3} END {print s/NR}'` computes an average.

Rule of thumb: use `grep` to filter lines, `cut` for simple fixed delimiters, `sed` to rewrite text, and `awk` as soon as you need columns, conditions or arithmetic.

### xargs and find

`find` walks a directory tree and filters by attributes:

- `find /var/log -name '*.log'` by name (quote the glob); `-iname` ignores case.
- `-type f` files, `-type d` directories; `-mtime -1` modified in the last day, `-mtime +30` older than 30 days; `-size +100M`; `-user`, `-perm`.
- `-maxdepth 2` limits depth; `-not` or `!` negates; `-o` is OR (group with `\( ... \)`).
- Actions: `-print` (default), `-delete`, `-exec cmd {} \;` runs `cmd` once per file, `-exec cmd {} +` batches many files into one call.

`xargs` converts lines from stdin into **arguments** of a command, because many commands (like `rm`, `kill`, `gzip`) read arguments, not stdin. `-n 1` passes one argument per call, `-P 4` runs four processes in parallel, `-I {}` places the argument anywhere, and `-r` (GNU) skips running when input is empty. File names with spaces or newlines break the plain version, so use null separators: `find . -name '*.tmp' -print0 | xargs -0 rm`.

```mermaid
flowchart LR
    F["access.log<br/>file"] -->|stdin| G["grep<br/>select lines"]
    G -->|pipe| A["awk<br/>pick columns"]
    A -->|pipe| S1["sort"]
    S1 -->|pipe| U["uniq -c"]
    U -->|pipe| S2["sort -rn"]
    S2 -->|pipe| H["head<br/>top 10"]
    H --> O["terminal<br/>stdout"]
```

### jq: the same idea for JSON

APIs, cloud CLIs (`aws`, `kubectl -o json`) and structured logs emit **JSON**, which line-based tools handle badly. **jq** is a command-line JSON processor with its own small language: a **filter** takes JSON in and emits JSON out, and filters are combined with `|`.

- `.` the whole input (pretty-prints it); `.name` a field; `.a.b.c` nested; `.[0]` first array element; `.items[]` every element of an array (emits many outputs).
- `-r` raw output (strings without quotes), essential in shell scripts; `-c` compact one-line output; `-e` set exit status from the result.
- `select(.status >= 500)` keeps matches; `map(.id)` transforms an array; `length`, `sort_by(.ts)`, `group_by(.user)`, `unique`, `add`, `keys`.
- Construct objects with `{id: .id, host: .meta.host}` and strings with interpolation `"\(.name) is \(.state)"`.
- Pass shell variables safely with `--arg name "$value"` (string) or `--argjson`; never splice variables into the filter text.
- `.field // "default"` provides a fallback for null; `.field?` suppresses errors on missing structure.
- `@csv`, `@tsv` and `@sh` format arrays as CSV, TSV or shell-quoted words. jq 1.7 is the current major line (1.8 is the newest release at the time of writing; the examples here work on both).

### Log analysis recipes

These patterns cover most real log questions. Assume a web log in **combined log format**, where fields split on spaces are: `$1` client IP, `$4` timestamp (starts with `[`), `$6` method (starts with `"`), `$7` path, `$9` status code, `$10` bytes.

| Question | Pipeline |
| --- | --- |
| Top 10 client IPs | `awk '{print $1}' access.log \| sort \| uniq -c \| sort -rn \| head` |
| Requests per status code | `awk '{print $9}' access.log \| sort \| uniq -c \| sort -rn` |
| All 5xx responses | `awk '$9 ~ /^5/' access.log` |
| Most requested paths | `awk '{print $7}' access.log \| sort \| uniq -c \| sort -rn \| head` |
| Requests per minute | `awk '{print substr($4,2,17)}' access.log \| uniq -c` |
| Total bytes served | `awk '{s+=$10} END {print s}' access.log` |
| Errors with context | `grep -n -C2 'ERROR' app.log` |
| Unique users who failed login | `grep 'Failed password' auth.log \| awk '{print $9}' \| sort -u` |

## Example

### Example 1: top talkers and error rates from a web log

```bash
# create a small sample log in combined format
cat > access.log <<'EOF'
203.0.113.5 - - [08/Dec/2026:10:00:01 +0000] "GET /index.html HTTP/1.1" 200 1024 "-" "curl/8.5"
203.0.113.5 - - [08/Dec/2026:10:00:02 +0000] "GET /api/users HTTP/1.1" 200 512 "-" "curl/8.5"
198.51.100.7 - - [08/Dec/2026:10:00:05 +0000] "POST /api/login HTTP/1.1" 401 64 "-" "Mozilla/5.0"
198.51.100.7 - - [08/Dec/2026:10:01:07 +0000] "POST /api/login HTTP/1.1" 401 64 "-" "Mozilla/5.0"
192.0.2.44 - - [08/Dec/2026:10:01:09 +0000] "GET /api/report HTTP/1.1" 500 128 "-" "Go-http-client/2.0"
203.0.113.5 - - [08/Dec/2026:10:01:30 +0000] "GET /api/users HTTP/1.1" 200 512 "-" "curl/8.5"
EOF

echo "--- requests per client IP"
awk '{print $1}' access.log | sort | uniq -c | sort -rn   # group, count, rank

echo "--- status code counts"
awk '{print $9}' access.log | sort | uniq -c | sort -rn

echo "--- 5xx lines"
awk '$9 ~ /^5/ {print $1, $7, $9}' access.log             # regex match on field 9

echo "--- requests per minute"
awk '{print substr($4, 2, 17)}' access.log | uniq -c      # "08/Dec/2026:10:00" = chars 2-18; log is time-ordered so uniq works
```

Expected output:

```text
--- requests per client IP
      3 203.0.113.5
      2 198.51.100.7
      1 192.0.2.44
--- status code counts
      3 200
      2 401
      1 500
--- 5xx lines
192.0.2.44 /api/report 500
--- requests per minute
      3 08/Dec/2026:10:00
      3 08/Dec/2026:10:01
```

(The last command prints `substr($4, 2, 17)`, which is 17 characters starting at position 2, so the minute column ends at `10:00`.)

### Example 2: bulk rename text, find files and clean up safely

```bash
mkdir -p demo/conf && cd demo
printf 'server_name old.example.com;\nroot /var/www/old;\n' > conf/a.conf
printf 'upstream old.example.com;\n# comment line\n' > conf/b.conf
touch -d '40 days ago' conf/stale.tmp                    # GNU touch: fake an old file
touch conf/fresh.tmp

# 1) find files that mention the old host (-l lists names only, -r recurses)
grep -rl 'old.example.com' conf

# 2) preview the substitution without changing anything
sed 's/old\.example\.com/new.example.com/g' conf/a.conf   # escape dots so they are literal

# 3) apply in place to every matching file, keeping .bak backups
grep -rl 'old.example.com' conf --include='*.conf' \
  | xargs sed -i.bak 's/old\.example\.com/new.example.com/g'

grep -rn 'new.example.com' conf --include='*.conf'

# 4) delete .tmp files older than 30 days; preview first with -print
find conf -name '*.tmp' -mtime +30 -print
find conf -name '*.tmp' -mtime +30 -delete
ls conf
```

Expected output:

```text
conf/a.conf
conf/b.conf
server_name new.example.com;
root /var/www/old;
conf/a.conf:1:server_name new.example.com;
conf/b.conf:1:upstream new.example.com;
conf/stale.tmp
a.conf  a.conf.bak  b.conf  b.conf.bak  fresh.tmp
```

The pattern "list, preview, apply, verify" keeps destructive commands safe. For file names that might contain spaces, switch to `grep -rlZ ... | xargs -0 ...`.

### Example 3: querying JSON with jq

```bash
cat > pods.json <<'EOF'
{
  "items": [
    {"name": "api-1",    "ns": "prod",    "phase": "Running", "restarts": 0, "labels": {"app": "api"}},
    {"name": "api-2",    "ns": "prod",    "phase": "Running", "restarts": 7, "labels": {"app": "api"}},
    {"name": "worker-1", "ns": "prod",    "phase": "Pending", "restarts": 0, "labels": {"app": "worker"}},
    {"name": "api-3",    "ns": "staging", "phase": "Failed",  "restarts": 3, "labels": {"app": "api"}}
  ]
}
EOF

# 1) one field from every element, raw strings (-r)
jq -r '.items[].name' pods.json

# 2) filter then reshape: pods that are not Running, as one compact object each
jq -c '.items[] | select(.phase != "Running") | {name, phase}' pods.json

# 3) aggregate: count of pods per namespace
jq -c '.items | group_by(.ns) | map({ns: .[0].ns, count: length})' pods.json

# 4) safe use of a shell variable, output as TSV for spreadsheet or awk
NS=prod
jq -r --arg ns "$NS" '.items[] | select(.ns == $ns and .restarts > 0) | [.name, .restarts] | @tsv' pods.json
```

Expected output:

```text
api-1
api-2
worker-1
api-3
{"name":"worker-1","phase":"Pending"}
{"name":"api-3","phase":"Failed"}
[{"ns":"prod","count":3},{"ns":"staging","count":1}]
api-2	7
```

The same approach works on live data, for example `kubectl get pods -o json | jq -r '.items[] | select(.status.phase != "Running") | .metadata.name'`, or `aws ec2 describe-instances | jq -r '.Reservations[].Instances[].InstanceId'`. For JSON logs (one object per line), `jq -c 'select(.level == "error")' app.jsonl` is the equivalent of `grep ERROR`.

## Pitfalls

- **`uniq` without `sort`.** `uniq` only merges adjacent duplicates, so unsorted input gives wrong counts. Always `sort | uniq -c` unless the data is already ordered (as time-series logs are).
- **Unquoted patterns and variables.** `grep *.log` or `awk $1` are expanded by the shell before the tool sees them. Put patterns in single quotes, and double-quote variables (`"$file"`) so spaces do not split them.
- **`sed -i` portability and no undo.** GNU and BSD/macOS `sed -i` differ, and in-place edits are permanent. Use `-i.bak`, preview without `-i` first, and keep configs in Git.
- **Parsing with the wrong tool.** `cut -d' '` fails on aligned columns with repeated spaces; regex on JSON or HTML breaks on whitespace and nesting. Use `awk` for columns and `jq` for JSON (or `yq` for YAML, `xmllint` for XML).
- **Filenames with spaces or newlines in `xargs`.** Plain `find | xargs rm` mangles them and can delete the wrong files. Use `-print0 | xargs -0`, or `find ... -exec rm {} +`.
- **Regex greediness and dialect surprises.** `.*` is greedy, `\d` does not exist in BRE or ERE, and `+` means a literal plus in BRE. Choose `grep -E` or `-P` deliberately and test on a sample.
- **Masked pipeline failures.** In `cmd | head`, a failure in `cmd` is invisible and `head` may close the pipe early (SIGPIPE). Add `set -o pipefail` in scripts and check the actual stage that failed.
- **Overwriting your input.** `sort file > file` truncates `file` before `sort` reads it and leaves you with an empty file. Write to a temporary file then `mv`, or use `sort -o file file` or `sponge` from moreutils.

> **Note:** `grep` returns exit code 1 when nothing matches, which is not an error in the usual sense. Under `set -e` that would stop your script, so write `grep ... || true` or test with `if grep -q ...` where an empty result is acceptable.

## Revision questions

<details>
<summary>What is the difference between `>` , `>>` and `|`?</summary>

`>` sends stdout to a file and truncates it first, `>>` appends to the file, and `|` connects the stdout of one command to the stdin of another command, with no file involved. All three leave stderr on the terminal unless you also redirect `2>`.

</details>

<details>
<summary>What does `cmd > out.txt 2>&1` do, and why does the order matter?</summary>

It points stdout at `out.txt`, then points stderr at wherever stdout currently goes, so both end up in the file. If you write `2>&1 > out.txt`, stderr is duplicated to the terminal first (the old stdout) and only stdout then moves to the file.

</details>

<details>
<summary>How would you list the 10 most frequent client IPs in an nginx access log?</summary>

`awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10`. The first `sort` is required so `uniq -c` can count adjacent duplicates, and the second `sort -rn` ranks by count descending.

</details>

<details>
<summary>When would you pick awk over cut and grep?</summary>

When you need to split on variable whitespace, test conditions on a column (`$9 >= 500`), or do arithmetic and grouping (sums, averages, counts per key with an associative array). `cut` only handles a single literal delimiter and `grep` only selects whole lines.

</details>

<details>
<summary>Why use `find ... -print0 | xargs -0` instead of `find ... | xargs`?</summary>

Plain `xargs` splits input on whitespace, so file names with spaces or newlines are broken into several wrong arguments. NUL bytes cannot appear in file names, so `-print0` and `-0` pass names through intact.

</details>

<details>
<summary>How do you extract the `name` of every item with `phase` equal to `Failed` from a JSON array under `.items` using jq?</summary>

`jq -r '.items[] | select(.phase == "Failed") | .name'`. `.items[]` iterates the array, `select` filters, `.name` extracts the field, and `-r` prints it without JSON quotes.

</details>

## Related

- [[linux-essentials]] for the shell and filesystem basics these commands rely on
- [[bash-scripting]] for putting pipelines into reusable, safe scripts
- [[linux-processes-systemd]] for reading service logs with journalctl and piping them into these tools
- [[logging-stack]] for when grep on one machine is no longer enough and logs need central search
- [[kubernetes-basics]] for kubectl output you will often filter with jq
