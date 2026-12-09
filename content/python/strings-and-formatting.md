---
title: "Strings and formatting"
summary: "Python's str type: literals, indexing and slicing, the most useful methods, f-strings and the format mini-language, Unicode code points, and converting between str and bytes with encodings."
parent: python-basics
order: 40
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/stdtypes.html#text-sequence-type-str
  - https://docs.python.org/3/library/string.html#formatspec
  - https://docs.python.org/3/reference/lexical_analysis.html#f-strings
  - https://docs.python.org/3/howto/unicode.html
  - https://peps.python.org/pep-0701/
  - https://peps.python.org/pep-0750/
---

## TL;DR

A Python `str` is an **immutable** sequence of Unicode characters: you can index and slice it, but every "change" creates a new string. String **methods** (`split`, `join`, `strip`, `replace`, `startswith`...) handle most text work. **f-strings** (`f"{name}: {total:.2f}"`) are the modern way to build text from values. Text (`str`) and raw data (`bytes`) are different types; you convert with `.encode()` and `.decode()`, and you should almost always use UTF-8.

## Explained simply

### The problem, before any jargon

Almost every program reads text and writes text: a line from a CSV file, a name typed into a form, a log message, a price shown with two decimals. Text arrives messy (extra spaces, inconsistent capitals, commas in the wrong place) and has to leave tidy (aligned columns, thousands separators, a fixed number of decimals).

Three things confuse beginners. First, "changing" a string never changes it; you always get a new one back, and forgetting to keep that new one is a classic silent bug. Second, building nicely formatted output used to mean awkward string gluing, until **f-strings** arrived. Third, text inside your program and text inside a file or network message are stored differently, and mixing them up produces garbled characters like `cafÃ©`.

### The picture to keep in your head

Think of a label printer.

- A **string** (`str`) is a printed label: a row of characters in a fixed order. You can read any character by its position, counted from 0, which is **indexing** (`s[0]`), or read a stretch of it, which is **slicing** (`s[2:5]`, from position 2 up to but not including 5). Negative positions count from the end: `s[-1]` is the last character.
- You cannot rub out one letter on a printed label. Strings are **immutable**: `s[0] = "H"` is an error. Every tidy-up operation, such as `strip()` or `upper()`, prints a **new** label and hands it to you. The old label is unchanged. If you do not keep the new one (`s = s.strip()`), the work is thrown away.
- The printer's built-in buttons are **methods**: `strip` (trim spaces at both ends), `split` (cut one label into a list of pieces at a separator), `join` (glue a list of pieces into one label with a separator), `replace`, `lower`, `startswith`, and so on.
- An **f-string** is a print template with blanks: `f"Total: {total:.2f}"`. Whatever is inside the braces is worked out when the line runs and printed into the blank. The part after the colon is a **format spec**: printing instructions such as "two decimals" (`.2f`), "add thousands commas" (`,`), or "right-align in 9 spaces" (`>9`).

Where the analogy stops: labels have to be stored and shipped somehow. Inside Python, a `str` is a sequence of **code points**, the numbers that the **Unicode** standard assigns to every character (é is 233). On disk or over the network, text must become **bytes**, raw numbers from 0 to 255. The rule for turning one into the other is an **encoding**, and **UTF-8** is the one almost everyone uses. `.encode("utf-8")` turns a `str` into `bytes`; `.decode("utf-8")` turns `bytes` back into a `str`.

### Step by step: tidying one line of a CSV file

A file line arrives as `" widget , 3 , 9.5\n"`: a leading space, spaces around commas, a newline at the end. We want an aligned receipt line.

```python
line = " widget , 3 , 9.5\n"
parts = line.strip().split(",")
name, qty, price = [p.strip() for p in parts]
name = name.title()
total = int(qty) * float(price)
print(f"{name:<10}|{int(qty):>4}|{total:>9,.2f}|")
```

| Step | Expression | Result |
| --- | --- | --- |
| 1 | `line.strip()` | `'widget , 3 , 9.5'` (outer spaces and newline gone) |
| 2 | `.split(",")` | `['widget ', ' 3 ', ' 9.5']` (three pieces, still padded) |
| 3 | `p.strip()` on each piece | `'widget'`, `'3'`, `'9.5'` |
| 4 | `name.title()` | `'Widget'` (a new string, saved back into `name`) |
| 5 | `int('3') * float('9.5')` | `28.5` (text must be converted before maths) |
| 6 | `{name:<10}` | `'Widget    '` (left-aligned in 10 characters) |
| 7 | `{int(qty):>4}` | `'   3'` (right-aligned in 4) |
| 8 | `{total:>9,.2f}` | `'    28.50'` (2 decimals, commas if needed, right-aligned in 9) |

Printed output:

```text
Widget    |   3|    28.50|
```

Notice step 5. `"3" * 2` would give `"33"` (repeating text), not 6. Values read from files are always strings until you convert them.

### The format spec, piece by piece

The part after the colon follows a fixed order: fill character, alignment, sign, width, grouping, precision, type. You rarely need all of them. The common ones:

- `.2f`: fixed point with 2 decimals. `3.14159` prints as `3.14`.
- `,`: thousands separator. Combined, `f"{1234567.891:,.2f}"` prints `1,234,567.89`.
- `.1%`: multiply by 100 and add `%`. `0.256` prints as `25.6%`.
- `<10`, `>10`, `^10`: left, right or centre in 10 characters.
- `05d`: pad a whole number with zeros to width 5. `42` prints as `00042`.

Two extras worth knowing: `!r` shows the value with quotes (handy in logs to spot stray spaces), and `f"{x=}"` prints both the name and the value, like `x=42`, for quick debugging.

### Why text and bytes must not be mixed

The string `"café"` is 4 code points. Encoded as UTF-8 it becomes 5 bytes, because é needs 2 bytes: `b'caf\xc3\xa9'`. If someone decodes those bytes with the wrong encoding (Latin-1), each of é's two bytes is read as a separate character and you get `cafÃ©`. That garbling is called **mojibake**.

The safe habit is a sandwich: decode bytes into `str` as soon as they enter your program, work only with `str` inside, and encode back to bytes only when writing out. Always name the encoding when opening files: `open(path, encoding="utf-8")`.

One more Unicode surprise: some characters can be written in two ways that look identical. "é" can be one code point, or "e" followed by a separate accent mark. They compare as unequal until you **normalise** them with `unicodedata.normalize("NFC", s)`.

### How you will use this

- Cleaning input: `strip`, `split`, `lower` or `casefold`, then convert numbers with `int()` or `float()`.
- Building output: one f-string per line, with format specs for money, percentages and aligned columns.
- Building long text in a loop: collect pieces in a list and call `"".join(pieces)` once, instead of repeated `+=`.
- Reading files and web responses: name the encoding, and decode at the edge.
- Spotting bugs: a method call whose result was not saved; `"3" + "4"` giving `"34"`; characters like `Ã©` in output, which point to a wrong encoding.

## Core idea

### Literals

| Literal | Meaning |
| --- | --- |
| `'hi'` or `"hi"` | Identical; pick one and switch to avoid escaping (`"it's"`) |
| `"""..."""` | Triple-quoted: may span lines; used for docstrings |
| `"a\tb\n"` | **Escape sequences**: `\t` tab, `\n` newline, `\\` backslash, `\u00e9` a Unicode character |
| `r"C:\new\dir"` | **Raw string**: backslashes are literal (great for regex and Windows paths) |
| `f"{x}"` | **f-string**: evaluates expressions inside braces |
| `b"data"` | A `bytes` literal, not a str |
| `t"{x}"` | **Template string** (Python 3.14+): like an f-string but returns a `Template` object instead of a str, so a library can process the parts safely |

Adjacent literals are joined at compile time: `("abc" "def")` is `"abcdef"`, useful for splitting long strings across lines.

### Strings are immutable sequences

Strings support everything sequences do: `len(s)`, `s[0]`, `s[-1]`, slicing `s[2:5]`, `s[::-1]`, `in` (substring test), iteration, `+` (concatenate) and `*` (repeat). But `s[0] = "H"` raises `TypeError`. To change a string you build a new one: `"H" + s[1:]` or `s.replace(...)`.

Because each `+` creates a new string, building a big string in a loop with `+=` can be slow. Collect pieces in a list and call `"".join(pieces)` once.

### The methods you will use constantly

| Task | Method | Example result |
| --- | --- | --- |
| Remove surrounding whitespace | `s.strip()`, `lstrip`, `rstrip` | `"  hi \n".strip()` gives `"hi"` |
| Split into a list | `s.split()` (any whitespace), `s.split(",")` | `"a,b".split(",")` gives `['a', 'b']` |
| Join a list into one string | `sep.join(items)` | `"-".join(["a", "b"])` gives `"a-b"` |
| Replace | `s.replace(old, new)` | |
| Case | `lower`, `upper`, `title`, `casefold` (for caseless comparison) | |
| Test prefix/suffix | `startswith`, `endswith` (accept a tuple) | `name.endswith((".jpg", ".png"))` |
| Remove a prefix/suffix (3.9+) | `removeprefix`, `removesuffix` | `"v1.2".removeprefix("v")` gives `"1.2"` |
| Find | `s.find(sub)` returns -1 if missing; `s.index(sub)` raises | |
| Count | `s.count(sub)` | |
| Check content | `isdigit`, `isalpha`, `isalnum`, `isspace` | |
| Split once from the left/right | `partition`, `rpartition` | `"k=v=w".partition("=")` gives `('k', '=', 'v=w')` |
| Pad | `ljust`, `rjust`, `center`, `zfill` | `"7".zfill(3)` gives `"007"` |

None of these modify the original string; they all return new strings (or lists).

### f-strings and the format mini-language

An **f-string** is a string literal prefixed with `f`. Anything inside `{}` is a Python expression evaluated at runtime and converted to text. After the expression you can add:

- a **conversion**: `!r` uses `repr()` (shows quotes, useful in logs), `!s` uses `str()`,
- a **format spec** after a colon, written in the **format specification mini-language**,
- `=` for self-documenting debug output: `f"{x=}"` prints `x=42`.

The format spec has the shape `[[fill]align][sign][width][,|_][.precision][type]`:

| Spec | Meaning | `f"{v:SPEC}"` with v | Result |
| --- | --- | --- | --- |
| `.2f` | Fixed point, 2 decimals | `3.14159` | `3.14` |
| `,` | Thousands separator | `1234567` | `1,234,567` |
| `,.2f` | Both | `1234.5` | `1,234.50` |
| `.1%` | Percentage | `0.256` | `25.6%` |
| `>8` | Right-align in 8 chars | `"id"` | `      id` |
| `<8` / `^8` | Left / centre | | |
| `*^9` | Centre, fill with `*` | `"hi"` | `***hi****` |
| `05d` | Zero-pad integer to width 5 | `42` | `00042` |
| `+d` | Always show sign | `5` | `+5` |
| `x`, `b`, `o` | Hex, binary, octal | `255` with `#x` | `0xff` |
| `.3e` | Scientific | `12345.678` | `1.235e+04` |

The same mini-language works with `format(value, spec)` and `str.format()`. You will also see older styles: `"{} {}".format(a, b)` and `"%s is %d" % (name, n)`. They still work, but f-strings are clearer and faster. Since Python 3.12 (PEP 701), f-strings can contain the same quote type inside the braces and can span lines.

### Unicode: characters vs code points

**Unicode** is a standard that assigns every character in every writing system a number called a **code point**, written like `U+00E9` (é). A Python `str` is a sequence of code points. `ord("é")` gives `233`, `chr(233)` gives `"é"`.

What *looks* like one character can be several code points. `"é"` can be one code point (U+00E9) or two: `e` followed by a combining accent (U+0301). They look identical but compare unequal and have different `len()`. `unicodedata.normalize("NFC", s)` converts text to a consistent form before comparing. Emoji with skin tones or flags are also multiple code points.

### Bytes and encodings

Files, network sockets and hashes deal in **bytes**: raw numbers 0 to 255. An **encoding** is the rule for turning code points into bytes. **UTF-8** is the dominant encoding: ASCII characters use 1 byte, é uses 2, many Asian characters 3, emoji 4.

```mermaid
flowchart LR
  T["str 'café' (4 code points)"] -->|".encode('utf-8')"| B["bytes 63 61 66 C3 A9 (5 bytes)"]
  B -->|".decode('utf-8')"| T
  B -->|".decode('latin-1')"| M["'cafÃ©' (mojibake)"]
```

Decoding with the wrong encoding produces **mojibake** (garbled text) or a `UnicodeDecodeError`. The rule: **decode bytes to str as early as possible, work with str, encode back to bytes as late as possible**, and name the encoding explicitly (`open(path, encoding="utf-8")`), because the default used to depend on the operating system. (Python 3.15 is planned to make UTF-8 the default for `open()` everywhere; until you are sure of your version, pass it explicitly.)

## Example

### 1. Slicing and common methods

```python
s = "  Hello, World!  "
clean = s.strip()
print(repr(clean), len(clean))
print(clean[0], clean[-1], clean[7:12], clean[::-1])
print(clean.lower().replace("world", "python"))
print(clean.split(", "), "-".join(["2026", "12", "06"]))
print("report.final.pdf".rpartition(".")[2], "v3.14".removeprefix("v"))
print("World" in clean, clean.find("xyz"))
```

Expected output:

```text
'Hello, World!' 13
H ! World !dlroW ,olleH
hello, python!
['Hello', 'World!'] 2026-12-06
pdf 3.14
True -1
```

### 2. f-strings and the format mini-language

```python
item, qty, price, rate = "Widget", 1234, 9.5, 0.0825
print(f"{item!r} x{qty:,} @ {price:.2f}")         # !r adds quotes; , groups thousands
print(f"tax rate: {rate:.1%}")                    # percentage with 1 decimal
print(f"|{item:<10}|{qty:>8}|{price:^8.1f}|")      # left, right, centre alignment
print(f"{255:#x} {255:08b} {7:03d}")              # hex with prefix, padded binary, zero pad
total = qty * price
print(f"{total=:,.2f}")                           # '=' shows the expression text too
```

Expected output:

```text
'Widget' x1,234 @ 9.50
tax rate: 8.2%
|Widget    |    1234|  9.5   |
0xff 11111111 007
total=11,723.00
```

### 3. Real-world: a Unicode-safe report from raw bytes

You receive bytes (from a file or HTTP response), need to normalise names, and print an aligned table.

```python
import unicodedata

raw = "name,city,amount\nZoë,Köln,1520.5\nJose\u0301,São Paulo,980\nAmélie,Paris,12000.75\n".encode("utf-8")
print(len(raw), "bytes")

text = raw.decode("utf-8")                              # bytes -> str at the boundary
lines = text.strip().splitlines()                       # splitlines handles \n and \r\n
header, rows = lines[0].split(","), [ln.split(",") for ln in lines[1:]]

print(f"{header[0]:<8}{header[1]:<11}{header[2]:>10}")
print("-" * 29)
for name, city, amount in rows:
    name = unicodedata.normalize("NFC", name)           # merge e + accent into one code point
    print(f"{name:<8}{city:<11}{float(amount):>10,.2f}")

print("José" == unicodedata.normalize("NFC", "Jose\u0301"), len("Jose\u0301"))
```

Expected output:

```text
80 bytes
name    city           amount
-----------------------------
Zoë     Köln         1,520.50
José    São Paulo      980.00
Amélie  Paris       12,000.75
True 5
```

Without the `normalize` call, `"José"` written with a combining accent has 5 code points, so it would be padded one space short and would not equal a "José" typed normally.

## Pitfalls

- **Trying to modify a string in place.** `s[0] = "X"` fails, and `s.upper()` on its own does nothing useful because the result is thrown away. Assign it: `s = s.upper()`.
- **Building big strings with `+=` in a loop.** Each step copies. Append parts to a list and `"".join(parts)` at the end.
- **Mixing up `split()` and `split(" ")`.** `split()` splits on any run of whitespace and drops empty strings; `split(" ")` splits on every single space and keeps empty strings: `"a  b".split(" ")` is `['a', '', 'b']`.
- **Opening files without `encoding=`.** On some systems the default is not UTF-8, so a file that works on your Mac breaks on a Windows server. Always pass `encoding="utf-8"`.
- **Confusing `str` and `bytes`.** `b"abc" + "def"` raises `TypeError`. Decode at the input boundary, encode at the output boundary.
- **Comparing user text naively.** Different Unicode forms and cases make equal-looking strings unequal. Normalise with `unicodedata.normalize("NFC", s)` and use `casefold()` for case-insensitive comparison.
- **Building SQL or shell commands with f-strings.** `f"SELECT * FROM users WHERE name = '{name}'"` invites injection. Use parameterised queries (`cursor.execute(sql, (name,))`) or `subprocess.run([...])` with a list of arguments.

> **Note:** Strings are immutable: every method returns a new string. And text is not bytes: decode early, work in `str`, encode late, and always say `utf-8`.

## Revision questions

<details>
<summary>Why is "".join(parts) preferred over += in a loop?</summary>

Strings are immutable, so each `+=` may copy the whole string built so far, giving quadratic time. `join` computes the total size once and copies each piece once.

</details>

<details>
<summary>What does f"{price:>10,.2f}" produce for 1234.5?</summary>

`'  1,234.50'`: right-aligned in a field 10 characters wide, with a thousands separator and 2 decimal places.

</details>

<details>
<summary>What is the difference between a code point and a byte?</summary>

A code point is Unicode's number for an abstract character (é is U+00E9). A byte is an 8-bit storage unit. An encoding such as UTF-8 maps code points to one or more bytes; é becomes two bytes in UTF-8.

</details>

<details>
<summary>What would happen if you decoded UTF-8 bytes as latin-1?</summary>

It would not raise an error (latin-1 accepts every byte), but non-ASCII characters would turn into garbage such as `cafÃ©`. This is mojibake.

</details>

<details>
<summary>When would you use !r in an f-string?</summary>

In logs and error messages, to see the `repr` of a value: strings show their quotes and escapes, so empty strings, trailing spaces and newlines become visible.

</details>

<details>
<summary>Practical: turn "  Jane DOE " into "Doe, Jane" using string methods.</summary>

```python
first, last = "  Jane DOE ".split()
print(f"{last.title()}, {first.title()}")   # Doe, Jane
```

</details>

## Related

- [[variables-and-types]]
- [[data-structures]]
- [[file-io]]
- [[data-model-dunder]]
- [[python-basics]]
