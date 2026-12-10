---
title: "Regular expressions with re"
summary: "Describe text patterns with the re module: syntax, groups and named groups, search vs match vs fullmatch, findall and finditer, sub with functions, flags, greedy vs lazy matching, compile, lookarounds and common recipes."
parent: python-basics
order: 60
level: intermediate
tags: [python, regex, strings, text-processing]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/re.html
  - https://docs.python.org/3/howto/regex.html
  - https://docs.python.org/3/library/re.html#re.sub
  - https://docs.python.org/3/library/re.html#flags
---

## TL;DR

A **regular expression** (regex) is a small pattern language for finding and extracting text. In Python you use the standard `re` module: `re.search(pattern, text)` finds the first match, `re.findall` returns all matches, `re.sub` replaces them, and **groups** `( )` capture the parts you care about. Always write patterns as raw strings (`r"\d+"`), prefer `fullmatch` when validating whole strings, and remember that `.*` is **greedy** while `.*?` is **lazy**.

## Explained simply

### The problem, before any jargon

Plain string methods handle exact text well. `"error" in line` tells you whether a log line contains the word "error", and `line.split(",")` breaks a line at commas. But many real questions are about the *shape* of text, not exact words: "find every order number, which is a `#` followed by some digits", "is this string a date like 2026-12-08?", "replace every run of spaces with one space". Writing those with `find`, slicing and loops gets long and fragile fast.

A **regular expression** (regex) is a tiny language for describing a shape of text. You write the shape once, for example `#\d+` ("a hash, then one or more digits"), and Python's built-in `re` module finds, extracts, checks or replaces every piece of text with that shape.

### The picture to keep in your head

Think of a regex as a **stencil** that you slide along a line of text, one character at a time.

- Plain letters in the pattern are holes cut in exactly that letter's shape. `cat` only fits "cat".
- Some holes accept a whole family of characters. `\d` accepts any **digit**, `\w` any **word character** (letter, digit or underscore), `\s` any **whitespace**, and `.` any character except a newline. Square brackets make your own family, a **character class**: `[aeiou]` accepts one vowel, `[^0-9]` accepts anything that is not a digit.
- A **quantifier** stretches the hole before it: `+` means one or more, `*` zero or more, `?` zero or one, `{4}` exactly four.
- `^` and `$` are the left and right edges of the paper: the start and end of the string.
- Parentheses are **sticky notes**. Whatever text lands inside a parenthesised part of the stencil, you peel off a copy to read later. That is a **capturing group**. A **named group**, `(?P<year>\d{4})`, is a sticky note with a label written on it.
- The program sliding the stencil is the **regex engine**. Each time the stencil fits, it hands you a **match object**: a small record of what matched, where, and what each sticky note captured. If the stencil never fits, you get `None`.

One practical rule before anything else: write every pattern as a **raw string**, with an `r` in front (`r"\d+"`). Regexes use lots of backslashes, and without the `r` Python's own string rules would change some of them before the regex engine ever sees them.

### Step by step: finding an order number

```python
import re
m = re.search(r"#(\d+)", "Order #1042 shipped")
print(m.group(), m.group(1), m.span())
```

`re.search` slides the stencil from the left until it first fits.

| Start position | Character there | Does `#` fit? | Result |
| --- | --- | --- | --- |
| 0 | O | no | slide right |
| 1 to 5 | r, d, e, r, space | no | slide right |
| 6 | # | yes | try the rest |

1. At position 6, `#` matches.
2. `\d+` now takes digits for as long as it can: 1, 0, 4, 2. At position 11 it sees a space, which is not a digit, so it stops.
3. The whole pattern has fitted, so the engine stops searching (search only wants the first match).
4. Because `\d+` was inside parentheses, the sticky note holds "1042".

Output:

```text
#1042 1042 (6, 11)
```

`m.group()` is the whole match, `m.group(1)` is the first sticky note, and `m.span()` gives start and end positions: the match covers positions 6 up to (but not including) 11.

The same pattern with `re.findall` on `"Order #1042 shipped on 2026-12-08; order #1043"` gives `['1042', '1043']`. Notice it returns only the sticky-note contents, not `#1042`. That is the `findall` rule: with one group you get that group's text; with no groups you get the whole matches; with several groups you get tuples.

### Greedy and lazy, traced

Quantifiers are **greedy** by default: they grab as much as possible, then give characters back only if the rest of the pattern needs them. Take the text `<b>bold</b>` and the pattern `<.+>`:

1. `<` matches the first character.
2. `.+` grabs everything to the end: `b>bold</b>`.
3. The pattern still needs a `>`, and there is nothing left, so `.+` gives back one character. Now the last `>` is free, and it matches.
4. Result: the whole string `<b>bold</b>`, one giant match.

Add a `?` after the quantifier to make it **lazy**: `<.+?>` takes as little as possible and grows only when forced. It stops at the first `>`, so `findall` returns `['<b>', '</b>']`. Often clearer still is a negated class, `<[^>]+>`: "a `<`, then anything that is not `>`, then `>`".

### Which function to call

- `re.search`: the first match anywhere in the text.
- `re.match`: only a match that starts at position 0. `re.match(r"\d+", "abc123")` is `None`.
- `re.fullmatch`: the pattern must cover the entire string. Use it to *validate* input.
- `re.findall` and `re.finditer`: every match, as a list of strings or as match objects.
- `re.sub`: replace matches, for example `re.sub(r"\s+", " ", text)` to collapse runs of spaces.
- `re.split`: split on a pattern instead of a fixed character.

**Flags** tweak the rules: `re.IGNORECASE` ignores case, `re.MULTILINE` makes `^` and `$` work per line, `re.DOTALL` lets `.` match newlines too.

### How you will use this

- Pulling fields out of log lines, file names or loosely formatted text, ideally with named groups so the code reads `m["status"]`.
- Validating simple formats (IDs, dates, postcodes) with `fullmatch`.
- Cleaning text: collapsing whitespace, reformatting dates with `re.sub`.
- Always check for `None` before calling `.group()`.
- Use `re.escape` when the pattern contains user input, so `.` and `*` are treated as plain characters.
- Do not use regex for nested formats like HTML or JSON; use a real parser.

## Core idea

### What a regex is

A regex is a string that describes a *set* of strings. The pattern `\d{4}-\d{2}-\d{2}` describes "four digits, a dash, two digits, a dash, two digits", which matches `2026-12-08`. The **regex engine** scans your text and reports where the pattern fits. Regexes are ideal for loosely structured text such as logs, emails, dates and identifiers. They are the wrong tool for deeply nested formats such as HTML or JSON; use a real parser for those.

### Raw strings

Regex syntax uses backslashes (`\d`, `\b`, `\.`), and Python string literals also treat backslash specially. Write patterns as **raw strings** (a string prefixed with `r`) so Python leaves backslashes alone: `r"\d+"`, not `"\\d+"`. See [[strings-and-formatting]] for string literal basics.

### The building blocks

| Piece | Meaning | Example |
| --- | --- | --- |
| `abc` | Literal characters | `cat` matches "cat" |
| `.` | Any character except newline | `a.c` matches "abc", "a-c" |
| `\d` `\w` `\s` | Digit, word character (letter, digit, underscore), whitespace | `\d\d` matches "42" |
| `\D` `\W` `\S` | The opposites of the above | `\S+` matches a run of non-space |
| `[abc]` `[a-z]` `[^0-9]` | Character class: one char from the set, a range, or anything *not* in the set | `[aeiou]` matches a vowel |
| `^` `$` | Start and end of the string (or of each line with `re.MULTILINE`) | `^Dear` |
| `\b` | **Word boundary**: the edge between a word character and a non-word character | `\bcat\b` |
| `*` `+` `?` | **Quantifiers**: 0 or more, 1 or more, 0 or 1 | `ab+` matches "abbb" |
| `{n}` `{n,m}` | Exactly n, or between n and m, repetitions | `\d{2,4}` |
| `a\|b` | Alternation: a or b | `cat\|dog` |
| `( )` | Group | `(ab)+` |
| `\.` `\(` | Backslash makes a special character literal | `3\.14` |

### The functions of the re module

```mermaid
flowchart TD
  Q["What do you need?"] --> A["Is a pattern at the start?"]
  Q --> B["Does the whole string fit?"]
  Q --> C["First match anywhere?"]
  Q --> D["All matches?"]
  Q --> E["Replace or split?"]
  A --> A1["re.match"]
  B --> B1["re.fullmatch"]
  C --> C1["re.search"]
  D --> D1["re.findall or re.finditer"]
  E --> E1["re.sub or re.split"]
```

- `re.search(pattern, text)` scans the whole text and returns a **match object** for the *first* match anywhere, or `None`.
- `re.match(pattern, text)` only tries at the **start** of the text.
- `re.fullmatch(pattern, text)` succeeds only if the pattern matches the **entire** string. Use this for validation.
- `re.findall(pattern, text)` returns a **list** of all non-overlapping matches (see the groups rule below).
- `re.finditer(pattern, text)` returns an iterator of match objects, so you get positions and named groups for every match.
- `re.sub(pattern, repl, text)` replaces matches; `repl` can be a string or a function. `re.subn` also returns the replacement count.
- `re.split(pattern, text)` splits on matches.
- `re.escape(text)` backslash-escapes every special character so user input can be used as a literal pattern.

Because `search`, `match` and `fullmatch` return `None` on failure, always test the result before calling `.group()` on it.

### Match objects

A **match object** describes one successful match:

- `m.group()` or `m[0]`: the whole matched text.
- `m.group(1)`, `m[2]`: the text captured by group 1, group 2, and so on.
- `m.groups()`: a tuple of all groups.
- `m.groupdict()`: a dict of named groups.
- `m.start()`, `m.end()`, `m.span()`: positions in the original string.

### Groups

Parentheses create a **capturing group**: the engine remembers what that part matched. Groups serve three purposes: applying a quantifier to a chunk (`(ab)+`), extracting parts (`(\d+)-(\d+)`), and referring back to earlier text.

- **Named group**: `(?P<year>\d{4})` gives the group a name, so you read `m["year"]` instead of counting parentheses. Names survive pattern edits; numbers do not.
- **Non-capturing group**: `(?:...)` groups for structure only, without capturing. Use it when you need grouping for `|` or a quantifier but do not want an extra number.
- **Backreference**: `\1` (or `(?P=name)`) matches the *same text* that group 1 captured: `(\w+) \1` finds a repeated word.
- **Optional group**: `(a)?b` is fine, but `m.group(1)` is `None` when the group did not take part.

**Important `findall` rule:** if the pattern has no groups, `findall` returns the matched strings; with exactly one group it returns the contents of that group; with several groups it returns a list of **tuples**. If you want the whole match back while still grouping, use `(?:...)`.

### Greedy versus lazy

Quantifiers are **greedy** by default: they match as much as possible, then give back characters if the rest of the pattern needs them. Adding `?` after a quantifier (`*?`, `+?`, `??`, `{n,m}?`) makes it **lazy**: it matches as little as possible.

```mermaid
flowchart LR
  T["Text: b1 and i2"] --> G["Greedy: .+ <br/>grabs to the last x"]
  T --> L["Lazy: .+? <br/>stops at the first x"]
```

The classic example is `<.+>` on `<b>bold</b>`: greedy matches the whole string from the first `<` to the last `>`, while `<.+?>` matches just `<b>`. A frequently better alternative to laziness is a negated class: `<[^>]+>` says "anything except `>`", which is faster and has no surprises.

Python 3.11 added **possessive quantifiers** (`a++`) and **atomic groups** (`(?>...)`) that never give characters back. They help avoid catastrophic slowdowns (see Pitfalls).

### Lookarounds

A **lookaround** checks what is next to the current position without consuming characters:

| Syntax | Name | Meaning |
| --- | --- | --- |
| `X(?=Y)` | Positive lookahead | X followed by Y |
| `X(?!Y)` | Negative lookahead | X not followed by Y |
| `(?<=Y)X` | Positive lookbehind | X preceded by Y |
| `(?<!Y)X` | Negative lookbehind | X not preceded by Y |

Lookbehind patterns must have a fixed width in the `re` module.

### Flags

**Flags** change how the engine interprets a pattern. Pass them as the `flags=` argument or inline at the start of the pattern like `(?i)`.

| Flag | Inline | Effect |
| --- | --- | --- |
| `re.IGNORECASE` / `re.I` | `(?i)` | Case-insensitive |
| `re.MULTILINE` / `re.M` | `(?m)` | `^` and `$` match at each line |
| `re.DOTALL` / `re.S` | `(?s)` | `.` also matches newline |
| `re.VERBOSE` / `re.X` | `(?x)` | Ignore whitespace and allow `#` comments in the pattern |
| `re.ASCII` / `re.A` | `(?a)` | `\w`, `\d`, `\s` match ASCII only |

Combine flags with `|`: `re.I | re.M`. By default, string patterns are Unicode-aware, so `\w` matches letters like `é` and `\d` matches digits from other scripts too.

### Compiling

`re.compile(pattern, flags)` returns a **pattern object** with the same methods (`search`, `findall`, `sub`...). Python caches recently used patterns internally, so compiling is not needed for speed in small scripts. Compile when you reuse a pattern in many places, want to give it a descriptive name, or want to use `re.VERBOSE` for a long pattern.

Since Python 3.13, passing `count` or `flags` as *positional* arguments to `re.sub`, `re.subn` and `re.split` is deprecated; pass them by keyword (`re.sub(p, r, s, count=1, flags=re.I)`).

## Example

### Example 1: search, groups, named groups and validation

```python
import re

text = "Order #1042 shipped on 2026-12-08; order #1043 ships 2026-12-15."

# findall with ONE group returns just the group's contents
print(re.findall(r"#(\d+)", text))

# search finds the first match; named groups make the code self-documenting
m = re.search(r"(?P<year>\d{4})-(?P<month>\d{2})-(?P<day>\d{2})", text)
print(m.group())          # the whole match
print(m["year"])          # one named group
print(m.groupdict())      # all named groups as a dict
print(m.span())           # (start, end) positions in text

# match anchors at the START; search does not
print(re.match(r"\d+", "123abc").group())
print(re.match(r"\d+", "abc123"))

# fullmatch requires the WHOLE string to fit: use it to validate
print(re.fullmatch(r"\d+", "123abc"))
print(bool(re.fullmatch(r"\d+", "123")))

# A repeated word, found with a backreference
print(re.search(r"(\w+) \1", "this is is a test").group())
```

Expected output:

```text
['1042', '1043']
2026-12-08
2026
{'year': '2026', 'month': '12', 'day': '08'}
(23, 33)
123
None
None
True
is is
```

### Example 2: substitution, splitting, greedy versus lazy

```python
import re

text = "Order #1042 shipped on 2026-12-08; order #1043 ships 2026-12-15."

# sub with group references: reorder YYYY-MM-DD to DD/MM/YYYY
print(re.sub(r"(\d{4})-(\d{2})-(\d{2})", r"\3/\2/\1", text))

# sub with a FUNCTION: it receives each match object and returns the replacement
print(re.sub(r"\d+", lambda m: str(int(m.group()) * 2), "a1 b22 c333"))

# Collapse runs of whitespace into a single space
print(re.sub(r"\s+", " ", "  too   many \n spaces  ").strip())

# split on a pattern: a comma or semicolon with optional spaces around it
print(re.split(r"\s*[,;]\s*", "a , b;c,  d"))

# Greedy versus lazy on HTML-like text
html = "<b>bold</b> and <i>italic</i>"
print(re.findall(r"<.+>", html))      # greedy: one giant match
print(re.findall(r"<.+?>", html))     # lazy: each tag separately
print(re.findall(r"<[^>]+>", html))   # negated class: same result, usually better

# Lookarounds: numbers followed by " USD", and numbers after a "$"
print(re.findall(r"\d+(?= USD)", "10 USD 20 EUR 30 USD"))
print(re.findall(r"(?<=\$)\d+", "cost $15 and $20 or 30"))
```

Expected output:

```text
Order #1042 shipped on 08/12/2026; order #1043 ships 15/12/2026.
a2 b44 c666
too many spaces
['a', 'b', 'c', 'd']
['<b>bold</b> and <i>italic</i>']
['<b>', '</b>', '<i>', '</i>']
['<b>', '</b>', '<i>', '</i>']
['10', '30']
['15', '20']
```

### Example 3: a compiled, commented pattern for log parsing

```python
import re

# re.VERBOSE lets us spread the pattern over lines and add comments.
# Note the raw triple-quoted string: whitespace and # comments are ignored.
LOG_LINE = re.compile(
    r"""
    (?P<ip>\d{1,3}(?:\.\d{1,3}){3})   # IPv4-looking address
    \s.*?                             # ident and user fields (lazy)
    \[(?P<ts>[^\]]+)\]                # timestamp inside [ ]
    \s"(?P<method>[A-Z]+)\s           # HTTP method
    (?P<path>\S+)\s[^"]*"             # request path, then protocol
    \s(?P<status>\d{3})\s(?P<size>\d+)
    """,
    re.VERBOSE,
)

line = ('192.168.1.5 - - [08/Dec/2026:10:15:32 +0000] '
        '"GET /index.html HTTP/1.1" 200 512')

m = LOG_LINE.match(line)
if m:                                   # always check for None
    print(m.groupdict())
    print(int(m["status"]) < 400)

# finditer: every match with its named groups (simple email finder)
EMAIL = re.compile(r"(?P<user>[\w.+-]+)@(?P<domain>[\w-]+(?:\.[\w-]+)+)")
for hit in EMAIL.finditer("mail ann@example.com, bob.smith@mail.example.org now"):
    print(hit["user"], "at", hit["domain"])

# Safely use user input as a literal pattern with re.escape
needle = "a.b*c"
print(re.escape(needle))
print(bool(re.search(re.escape(needle), "xx a.b*c yy")))
```

Expected output:

```text
{'ip': '192.168.1.5', 'ts': '08/Dec/2026:10:15:32 +0000', 'method': 'GET', 'path': '/index.html', 'status': '200', 'size': '512'}
True
ann at example.com
bob.smith at mail.example.org
a\.b\*c
True
```

## Pitfalls

- **Forgetting raw strings.** `"\b"` in a normal string is a backspace character, not a word boundary. Always write `r"\bword\b"`. Python also warns about invalid escape sequences like `"\d"` in normal strings.
- **Using `match` when you meant `search`.** `re.match` only tries at position 0, so `re.match(r"\d+", "abc123")` is `None`. Use `search` to look anywhere and `fullmatch` to validate an entire string. Validating with `search` and a loose pattern accepts text with junk around it.
- **Calling `.group()` on `None`.** A failed match returns `None`, which raises `AttributeError`. Check `if m:` first, or use `m := re.search(...)` in an `if` statement.
- **Greedy `.*` eating too much.** `".*"` on `"a" and "b"` matches both quoted strings as one. Use a lazy quantifier (`".*?"`) or a negated class (`"[^"]*"`).
- **Surprising `findall` output with groups.** Adding a group changes what `findall` returns (group contents or tuples, not full matches). Use `finditer` and match objects, or make groups non-capturing with `(?:...)`.
- **Forgetting special characters need escaping.** `.`, `?`, `+`, `(`, `$` and friends are operators. Searching for a literal `1.5` with `1.5` also matches "125". Use `1\.5` or `re.escape`.
- **Catastrophic backtracking.** Nested quantifiers such as `(a+)+$` can take exponential time on a non-matching input, which becomes a denial-of-service risk when patterns meet untrusted text. Avoid nested open-ended quantifiers, anchor patterns, prefer negated classes, and consider possessive quantifiers or atomic groups (Python 3.11+).
- **Parsing nested formats.** Regexes cannot reliably handle HTML, JSON or balanced parentheses. Use `html.parser`, `json`, or a real parser.

> **Note:** `.` does not match a newline, and `^`/`$` only match the start and end of the *whole string* unless you pass `re.MULTILINE`. In `re.MULTILINE` mode `$` matches before a trailing newline too. When a multi-line pattern "mysteriously" fails, check `re.DOTALL` and `re.MULTILINE` first.

## Revision questions

<details>
<summary>What is the difference between re.match, re.search and re.fullmatch?</summary>

`match` succeeds only if the pattern matches at the very start of the string (it may stop early). `search` scans the whole string and returns the first match anywhere. `fullmatch` requires the pattern to match the entire string from start to end, which makes it the right choice for validating input. All three return a match object or `None`.

</details>

<details>
<summary>What does re.findall return when the pattern contains groups?</summary>

With no groups it returns a list of the whole matched strings. With exactly one group it returns a list of that group's text. With two or more groups it returns a list of tuples, one element per group. If you want whole matches but need grouping for structure, use non-capturing groups `(?:...)` or use `finditer`.

</details>

<details>
<summary>Explain greedy versus lazy quantifiers with an example.</summary>

Greedy quantifiers (`*`, `+`, `?`, `{n,m}`) match as much text as possible and backtrack only if needed; adding `?` makes them lazy, matching as little as possible. On `<b>bold</b>`, the pattern `<.+>` matches the whole string, while `<.+?>` matches only `<b>`. A negated class such as `<[^>]+>` gives the same result without backtracking.

</details>

<details>
<summary>What is a named group and why use one?</summary>

A named group is written `(?P<name>...)`. You retrieve it with `m["name"]` or `m.groupdict()` instead of by position, so code stays readable and does not break when you add or remove other groups. You can also reference it inside the pattern with `(?P=name)` and in `re.sub` replacements with `\g<name>`.

</details>

<details>
<summary>When should you use re.compile?</summary>

When the same pattern is used in several places, when the pattern is long enough to deserve a name or `re.VERBOSE` formatting, or when you call it in a hot loop and want to skip the cache lookup. For one-off use in small scripts it makes no practical difference because the `re` module caches recently used patterns.

</details>

<details>
<summary>What is catastrophic backtracking and how do you avoid it?</summary>

It happens when a pattern with nested or overlapping open-ended quantifiers, such as `(a+)+$`, is tried against a non-matching string, forcing the engine to try an exponential number of ways to split the input. Avoid nested quantifiers, make alternatives mutually exclusive, anchor the pattern, use negated character classes instead of `.*`, and in Python 3.11+ use possessive quantifiers or atomic groups. Limit input size when matching untrusted text.

</details>

## Related

- [[strings-and-formatting]] for string methods that are often simpler than a regex (`startswith`, `split`, `replace`)
- [[python-basics]] for the language foundations used here
- [[comprehensions]] for turning `findall` or `finditer` results into dicts and lists
- [[file-io]] for reading log files line by line before matching
- [[testing-pytest]] for testing patterns against a table of good and bad inputs
