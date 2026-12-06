---
title: "Strings and formatting"
summary: "Python's str type: literals, indexing and slicing, the most useful methods, f-strings and the format mini-language, Unicode code points, and converting between str and bytes with encodings."
parent: python-basics
order: 40
level: beginner
tags: [python]
updated: 2026-12-06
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

## Explained simply

A string is a word written on a strip of paper and laminated. You can read any letter, cut out a section (slice) to make a new strip, or glue strips together, but you cannot erase a letter on the original.

f-strings are fill-in-the-blank forms: `f"Dear {name}, you owe {amount:.2f}"` has blanks, and the bit after the colon is a formatting instruction ("two decimal places", "right-align in 10 spaces").

Unicode and bytes: imagine every character in the world has a catalogue number (code point). To ship text, you pack catalogue numbers into a box of bytes using a packing method (encoding). If the receiver unpacks with a different method, the items come out wrong. UTF-8 is the packing method almost everyone agreed on.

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
