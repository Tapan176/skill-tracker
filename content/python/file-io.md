---
title: "Files and I/O"
summary: "Reading and writing text and binary files safely: pathlib paths, open() modes, encodings, line-by-line streaming, and the csv and json modules, plus atomic writes for files that must never end up half-written."
parent: null
order: 60
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files
  - https://docs.python.org/3/library/pathlib.html
  - https://docs.python.org/3/library/functions.html#open
  - https://docs.python.org/3/library/io.html
  - https://docs.python.org/3/library/csv.html
  - https://docs.python.org/3/library/json.html
  - https://docs.python.org/3/howto/unicode.html
  - https://peps.python.org/pep-0686/
---

## TL;DR

Use `pathlib.Path` to build and inspect file paths, and open files with `with open(path, mode, encoding="utf-8") as f:` so they are always closed. **Text mode** gives you `str` and needs an **encoding** (say `utf-8` explicitly); **binary mode** (`"rb"`, `"wb"`) gives you raw `bytes`. Iterate over a file object to stream it line by line instead of loading it all. For structured data use the standard `csv` module (open with `newline=""`) and `json` (`json.load`/`json.dump`). When a file must never be left half-written, write to a temporary file and `os.replace` it into place.

## Explained simply

### The problem, before any jargon

Variables live in memory, and memory is wiped when your program ends. If you want to keep a shopping list, a settings file or a sales report until tomorrow, you have to put it on disk as a **file**. That sounds simple, but a few things go wrong over and over for beginners:

- The text comes back as garbage like `cafÃ©` instead of `café`, or the program crashes with a `UnicodeDecodeError`.
- Opening a file "to write" silently wipes what was in it.
- A program crashes halfway through saving, and the file is left half-empty.
- A 5 GB log file is read all at once and the computer runs out of memory.
- Code that finds `data.csv` on your laptop cannot find it when run from somewhere else.

Each of these has a simple, standard fix in Python. This page is about those fixes.

### The picture to keep in your head

Think of a file as a long strip of numbered boxes on a shelf. Each box holds one whole number from 0 to 255. That is all a file really is: a sequence of **bytes**. The disk has no idea whether those numbers mean letters, pixels or music.

- **Binary mode** (`"rb"`, `"wb"`) hands you the boxes exactly as they are, as a Python `bytes` value. You use it for images, PDFs, zip files.
- **Text mode** (the default) puts a **translator** between you and the boxes. You give it letters (a `str`), it writes numbers; it reads numbers and gives you letters back. Turning letters into bytes is called **encoding**, the reverse is **decoding**.
- The translator needs a dictionary that says which numbers mean which letters. That dictionary is the **encoding name**. **UTF-8** is the modern standard: it covers every character in every language, using 1 byte for plain English letters and 2 to 4 bytes for others. If one program writes with the UTF-8 dictionary and another reads with a different one, you get nonsense.
- The **path** is the shelf address of the strip, like `notes/today.txt`. A **relative path** is looked up starting from the **current working directory** (the folder you launched Python from), not from where your script file sits.
- Opening a file is like borrowing a library book. `with open(...) as f:` is a borrowing slip with automatic return: when the indented block ends, the file is **closed** even if your code crashed inside it. Closing matters because Python collects small writes in a memory **buffer** and only pushes them to disk in bigger chunks; closing pushes the last chunk.

### Step by step: writing and reading a tiny file

Run this in an empty folder:

```python
from pathlib import Path

p = Path("shop.txt")
p.write_text("café\ntea\n", encoding="utf-8")
print(list(p.read_bytes()), p.stat().st_size)
```

1. `Path("shop.txt")` creates a path object. Nothing touches the disk yet.
2. `write_text` opens the file in write mode, encodes the string with UTF-8, writes, and closes. The string has 9 characters (`c a f é \n t e a \n`).
3. The disk now holds 10 bytes: `[99, 97, 102, 195, 169, 10, 116, 101, 97, 10]`. Letters `c`, `a`, `f` are one byte each (99, 97, 102). The `é` became **two** bytes, 195 and 169. Each line break `\n` is byte 10.
4. Append a line:

   ```python
   with p.open("a", encoding="utf-8") as f:
       f.write("cake\n")      # returns 5, the number of characters written
   ```

   Mode `"a"` means **append**: writes go to the end and the old content survives. The file grows from 10 to 15 bytes. Had you used `"w"`, the file would have been emptied the moment it opened, before you wrote anything.
5. Read it back one line at a time:

   ```python
   with p.open(encoding="utf-8") as f:
       for line in f:
           print(repr(line))
   ```

   This prints `'café\n'`, `'tea\n'`, `'cake\n'`. Each line keeps its `\n`; use `line.rstrip("\n")` to drop it. Only one line is in memory at a time, which is why this loop also works for huge files.
6. Now read the same bytes with the wrong dictionary: `p.read_bytes().decode("cp1252")` (an older Windows encoding). Bytes 195 and 169 are read as two separate characters, and `café` comes out as `cafÃ©`. With `encoding="ascii"` it fails outright, because ASCII only knows numbers 0 to 127.

| Step | Mode | File size after | Lesson |
| --- | --- | --- | --- |
| write_text | write (`"w"`) | 10 bytes | `é` takes 2 bytes in UTF-8 |
| append | `"a"` | 15 bytes | `"a"` keeps old content |
| read loop | `"r"` | 15 bytes | lines stream one by one |
| wrong decode | n/a | 15 bytes | wrong encoding gives `cafÃ©` |

### Why you should always say `encoding="utf-8"`

If you leave out `encoding=`, Python picks a default that depends on the machine's settings. On Linux and macOS that is usually UTF-8; on many Windows setups it has historically been `cp1252`. So the same script reads a file correctly on your laptop and produces garbage on a colleague's PC. Python 3.15 makes UTF-8 the default (PEP 686), but writing it explicitly keeps your code correct on every version.

### Modes in one sentence each

- `"r"`: read; fails with `FileNotFoundError` if the file is missing.
- `"w"`: write; **empties an existing file immediately**, or creates a new one.
- `"a"`: append; adds to the end, creating the file if needed.
- `"x"`: create only; fails with `FileExistsError` if the file is already there, so you can never overwrite by accident.
- Add `"b"` to any of these for bytes instead of text.

### Tables, data and safe saving

Two formats come up constantly. **CSV** is a plain-text table, one row per line, values separated by commas. Never split lines on commas yourself, because a value like `"widget, large"` contains a comma inside quotes. The `csv` module handles that, and wants the file opened with `newline=""` so it can manage line endings itself. Every value it gives you is a string, so convert numbers with `float()` or `int()`. **JSON** stores nested dictionaries and lists as text; `json.dump` writes a Python object to a file and `json.load` reads it back.

For files other programs depend on, use an **atomic write**: write everything to a temporary file in the same folder, then swap it into place with `os.replace`. The swap happens in one step, so anyone reading the file sees either the full old version or the full new one, never a half-written mix.

### How you will use this

- Every time you open a text file: `with open(path, mode, encoding="utf-8") as f:`.
- Building paths: `Path("data") / "sales.csv"`, and `Path(__file__).parent / "data"` for files that ship next to your script.
- Big files: `for line in f:` instead of `f.read()`.
- Seeing `Ã©` or similar in output: a file was decoded with the wrong encoding.
- Reading spreadsheets exported as CSV: `csv.DictReader` with `newline=""`, and `utf-8-sig` if Excel added an invisible marker at the start.
- Saving a config or report that something else reads: temp file plus `os.replace`.

## Core idea

### What a file really is

To the operating system, a **file** is a named sequence of **bytes** (numbers from 0 to 255) on disk. Everything else, "text", "lines", "CSV rows", is an interpretation your program puts on those bytes. Python offers layers on top of the raw bytes:

```mermaid
flowchart LR
  A["Your str"] -->|"encode, e.g. UTF-8"| B["bytes"]
  B --> C["buffer in memory"]
  C -->|"OS write"| D[("file on disk")]
  D -->|"OS read"| C
  C --> B
  B -->|decode| A
```

**Text mode** (the default) handles the top layer for you: on write it **encodes** your `str` into bytes, and on read it **decodes** bytes into `str`, also translating line endings. **Binary mode** stops at the bytes layer, which you need for images, PDFs, zip files, or any format that is not text. A **buffer** collects small writes in memory and sends them to the OS in bigger chunks for speed; `close()` (or leaving a `with` block) flushes it.

### Paths with pathlib

A **path** is the address of a file, like `data/2026/sales.csv`. `pathlib.Path` (standard library since 3.4) represents paths as objects rather than plain strings, which removes a lot of error-prone string slicing.

| Task | pathlib | Older `os.path` style |
| --- | --- | --- |
| Join parts | `Path("data") / "sales.csv"` | `os.path.join("data", "sales.csv")` |
| File name, extension | `p.name`, `p.suffix`, `p.stem` | `os.path.basename`, `splitext` |
| Parent folder | `p.parent` | `os.path.dirname(p)` |
| Exists? Is a file? | `p.exists()`, `p.is_file()` | `os.path.exists(p)` |
| Make folders | `p.mkdir(parents=True, exist_ok=True)` | `os.makedirs(p, exist_ok=True)` |
| List matching files | `p.glob("*.csv")`, `p.rglob("*.py")` | `glob.glob(...)` |
| Whole file in one call | `p.read_text()`, `p.write_bytes(b)` | open, read, close |
| Home or current dir | `Path.home()`, `Path.cwd()` | `os.path.expanduser("~")` |

The `/` operator joins path parts with the correct separator on every operating system (`/` on Linux and macOS, `\` on Windows). A **relative path** like `data/x.csv` is resolved against the **current working directory** (where you launched Python), not the folder of your script; use `Path(__file__).parent / "data" / "x.csv"` to find files that ship next to your code. Python 3.14 added `Path.copy()` and `Path.move()`; on older versions use `shutil.copy2` and `shutil.move`.

### open() and modes

`open(path, mode="r", encoding=None, newline=None)` returns a **file object** (also called a stream). The **mode** string says what you want to do:

| Mode | Meaning | If file exists | If missing |
| --- | --- | --- | --- |
| `"r"` | read text (default) | read from start | `FileNotFoundError` |
| `"w"` | write text | **truncated to empty** | created |
| `"a"` | append text | writes go to the end | created |
| `"x"` | exclusive create | `FileExistsError` | created |
| `"r+"` | read and write | kept | `FileNotFoundError` |
| add `"b"` | binary: `"rb"`, `"wb"`, `"ab"` | same as above, but bytes in and out | |

Always use `with open(...) as f:`. The `with` statement is a **context manager** (see [[errors-exceptions]]) that closes the file when the block ends, even if an exception occurs. An unclosed file may lose buffered data and holds an OS handle open.

### Reading and writing methods

- `f.read()` returns everything (careful with big files); `f.read(n)` reads up to `n` characters or bytes.
- `f.readline()` returns one line including its trailing `"\n"`; `f.readlines()` returns a list of all lines.
- `for line in f:` streams lines one by one. This is the idiomatic way to process large files because only one line is in memory at a time.
- `f.write(s)` writes a string and returns the count; it does **not** add a newline. `print(..., file=f)` does.
- `f.seek(offset)` moves the position and `f.tell()` reports it, mostly useful in binary mode.

### Encodings

An **encoding** is the rule for turning characters into bytes. **ASCII** covers only 128 English characters. **UTF-8** covers every Unicode character using 1 to 4 bytes each and is the standard on the web and in modern files. If you call `open()` without `encoding=`, Python uses a **locale-dependent default**, historically something like `cp1252` on Windows, so the same code can read a file correctly on Linux and produce garbage or a `UnicodeDecodeError` on Windows. PEP 686 makes UTF-8 the default in Python 3.15 and later, but passing `encoding="utf-8"` explicitly keeps your code correct on every version. Special encodings worth knowing: `utf-8-sig` strips the **BOM** (an invisible marker) that Excel adds to CSV exports; `errors="replace"` substitutes undecodable bytes instead of failing.

### Newlines

Windows ends lines with `\r\n`, Unix with `\n`. In text mode Python translates any of them to `\n` when reading (**universal newlines**) and writes the platform's convention. The `csv` module manages line endings itself, which is why the docs insist on `newline=""` when opening CSV files: otherwise you get blank lines between rows on Windows, and quoted fields containing newlines break.

### Structured formats: CSV and JSON

**CSV** (comma-separated values) is a plain-text table. Never split lines on commas yourself: fields can contain quoted commas (`"widget, large"`) and newlines. `csv.reader` yields lists; `csv.DictReader` yields a dict per row using the header line as keys. Every value comes back as a `str`, so convert numbers yourself. `csv.writer` and `csv.DictWriter` handle quoting when writing.

**JSON** (JavaScript Object Notation) represents nested objects, arrays, strings, numbers, booleans and null. The `json` module maps them to `dict`, `list`, `str`, `int`/`float`, `True`/`False` and `None`. Functions ending in **s** work with strings (`json.loads`, `json.dumps`); the others with file objects (`json.load(f)`, `json.dump(obj, f)`). Tuples become lists, dict keys become strings, and types like `datetime` or `set` are not serialisable without a `default=` converter.

| Format | Module | Read | Write | Watch out for |
| --- | --- | --- | --- | --- |
| Text | built-in | `p.read_text(encoding=...)` | `p.write_text(s, encoding=...)` | encoding |
| Bytes | built-in | `p.read_bytes()` | `p.write_bytes(b)` | none, raw data |
| CSV | `csv` | `csv.DictReader(f)` | `csv.writer(f)` | `newline=""`, all values are str |
| JSON | `json` | `json.load(f)` | `json.dump(obj, f, indent=2)` | non-serialisable types |
| TOML config | `tomllib` (3.11+) | `tomllib.load(f)` with `"rb"` | needs a third-party library | read-only in stdlib |

### Atomic writes

If your program crashes halfway through `write_text`, the file is left truncated or partial. For files that other processes read (configs, reports, caches), do an **atomic write**: write the full content to a temporary file in the **same folder**, flush it to disk, then call `os.replace(tmp, target)`. Renaming within one filesystem is atomic, so readers see either the complete old file or the complete new one.

```mermaid
sequenceDiagram
  participant P as Program
  participant T as temp file
  participant R as report.json
  P->>T: write all data
  P->>T: flush and fsync
  P->>R: os.replace(tmp, target)
  Note over R: readers never see a half file
```

## Example

### 1. Paths and text files

```python
from pathlib import Path

notes = Path("notes") / "today.txt"        # / joins path parts on any OS
notes.parent.mkdir(parents=True, exist_ok=True)

# write_text opens, writes and closes in one call ("w" semantics: replaces content)
notes.write_text("buy milk\ncall Sam\n", encoding="utf-8")

# append one line with open() in "a" mode
with notes.open("a", encoding="utf-8") as f:
    f.write("book dentist\n")              # write() adds no newline by itself

# stream line by line: memory use stays small even for huge files
with notes.open(encoding="utf-8") as f:
    for number, line in enumerate(f, start=1):
        print(number, line.rstrip("\n"))   # each line keeps its "\n"; strip it

print(notes.name, notes.suffix, notes.stem, notes.parent)
print(notes.exists(), notes.stat().st_size, "bytes")
print(sorted(p.name for p in Path("notes").glob("*.txt")))
```

```text
1 buy milk
2 call Sam
3 book dentist
today.txt .txt today notes
True 31 bytes
['today.txt']
```

### 2. Bytes, encodings and binary files

```python
from pathlib import Path

text = "café ☕"
data = text.encode("utf-8")               # str -> bytes
print(len(text), "characters,", len(data), "bytes:", data)

Path("cafe.txt").write_text(text, encoding="utf-8")
raw = Path("cafe.txt").read_bytes()       # the bytes exactly as stored on disk
print(raw == data)

try:
    Path("cafe.txt").read_text(encoding="ascii")    # wrong codec on purpose
except UnicodeDecodeError as e:
    print("decode failed:", e.reason, "at byte", e.start)

# a binary file: check the PNG signature instead of trusting the extension
png_header = b"\x89PNG\r\n\x1a\n"
Path("fake.png").write_bytes(png_header + b"\x00" * 8)
with open("fake.png", "rb") as f:          # "rb": read binary, no decoding
    first8 = f.read(8)                     # read exactly 8 bytes
    print("is PNG:", first8 == png_header, "| now at offset", f.tell())
```

```text
6 characters, 9 bytes: b'caf\xc3\xa9 \xe2\x98\x95'
True
decode failed: ordinal not in range(128) at byte 3
is PNG: True | now at offset 8
```

"é" takes 2 bytes and the coffee cup 3 in UTF-8, so 6 characters become 9 bytes. Byte 3 is the first byte of "é", where ASCII gives up.

### 3. Real world: CSV in, JSON report out, written atomically

A small reporting job: read a sales CSV (including a quoted field containing a comma), total per region, and save a JSON report that a dashboard reads, without ever exposing a half-written file.

```python
import csv
import json
import os
import tempfile
from collections import defaultdict
from pathlib import Path

# --- create sample input (normally this file already exists) ---
Path("sales.csv").write_text(
    "date,region,product,amount\n"
    "2026-11-01,north,widget,120.50\n"
    "2026-11-01,south,gadget,80.00\n"
    "2026-11-02,north,gadget,45.25\n"
    '2026-11-02,south,"widget, large",200.00\n',   # quoted field containing a comma
    encoding="utf-8",
)


def write_json_atomic(path: Path, payload: object) -> None:
    """Write to a temp file in the same folder, then rename over the target."""
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())           # make sure the bytes reached the disk
        os.replace(tmp, path)              # atomic rename on POSIX and Windows
    except BaseException:
        os.unlink(tmp)                     # do not leave temp files behind
        raise


totals: dict[str, float] = defaultdict(float)
products: dict[str, set[str]] = defaultdict(set)

# newline="" lets the csv module handle line endings and quoted newlines itself
with open("sales.csv", newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):          # each row is a dict keyed by the header
        totals[row["region"]] += float(row["amount"])   # CSV values are always str
        products[row["region"]].add(row["product"])

report = {
    region: {"total": round(total, 2), "products": sorted(products[region])}  # sets are not JSON
    for region, total in sorted(totals.items())
}
out = Path("report.json")
write_json_atomic(out, report)
print(out.read_text(encoding="utf-8"))

# and back: JSON text -> Python objects
loaded = json.loads(out.read_text(encoding="utf-8"))
print(loaded["south"]["total"], type(loaded["south"]["products"]).__name__)

# write a CSV summary too; csv.writer quotes fields when needed
with open("summary.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerow(["region", "total"])
    writer.writerows((r, v["total"]) for r, v in report.items())
print(Path("summary.csv").read_text(encoding="utf-8"), end="")
```

```text
{
  "north": {
    "total": 165.75,
    "products": [
      "gadget",
      "widget"
    ]
  },
  "south": {
    "total": 280.0,
    "products": [
      "gadget",
      "widget, large"
    ]
  }
}
280.0 list
region,total
north,165.75
south,280.0
```

The naive `line.split(",")` would have split `"widget, large"` into two columns and shifted the amount; `csv.DictReader` got it right.

## Pitfalls

- **Forgetting `encoding="utf-8"`.** The default encoding depends on the machine (before Python 3.15), so code that works on your Mac breaks on a Windows server. Always pass it in text mode.
- **Opening with `"w"` when you meant `"a"`.** `"w"` truncates the file to zero bytes the moment it opens, before you write anything. Use `"a"` to append, or `"x"` to refuse to overwrite an existing file.
- **Reading huge files with `read()` or `readlines()`.** A 5 GB log becomes a 5 GB (or larger) string in memory. Iterate with `for line in f:` or read fixed-size chunks with `f.read(1024 * 1024)` in binary mode.
- **Hand-rolled CSV parsing.** `line.split(",")` breaks on quoted commas and embedded newlines. Use the `csv` module and open with `newline=""`.
- **Relative paths that depend on where you run.** `open("data.csv")` looks in the current working directory, which changes with how the script is launched (cron, IDE, another folder). Build paths from `Path(__file__).parent` or take them as arguments.
- **Mixing `str` and `bytes`.** Writing a `str` to a file opened in `"wb"` raises `TypeError: a bytes-like object is required`. Decide the mode first, then encode or decode at the boundary.
- **Half-written files after a crash.** Writing directly over an important file can leave it empty or truncated. Use the temp file plus `os.replace` pattern, with the temp file in the same folder (a rename across filesystems is not atomic).
- **Assuming JSON round-trips every type.** Tuples come back as lists, integer dict keys come back as strings, and `datetime`, `set` and `Decimal` raise `TypeError`. Convert explicitly or pass `default=str`.

> **Note:** Three habits prevent most file bugs: always use `with`, always pass `encoding="utf-8"` in text mode, and use `newline=""` whenever the `csv` module is involved.

## Revision questions

<details>
<summary>What is the difference between text mode and binary mode?</summary>

Text mode reads and writes `str`, encoding and decoding with the given encoding and translating line endings. Binary mode (`"b"` in the mode) reads and writes raw `bytes` with no translation, which is required for non-text formats such as images or archives.

</details>

<details>
<summary>Why should you open files with `with` instead of calling `open()` and `close()` yourself?</summary>

The `with` block guarantees the file is closed (and its buffer flushed) when the block ends, even if an exception is raised partway through. Manual `close()` is easily skipped on error paths, leaking handles and possibly losing data.

</details>

<details>
<summary>What would happen if you opened your only copy of `data.csv` with mode `"w"` to read it?</summary>

The file is truncated to zero bytes as soon as it opens, so its contents are destroyed, and any read attempt fails with `io.UnsupportedOperation: not readable`. Use `"r"` for reading and `"r+"` only when you truly need read and write on the same file.

</details>

<details>
<summary>Why does the `csv` documentation require `newline=""`?</summary>

The csv module handles line endings itself, including newlines inside quoted fields. If Python's text layer also translates newlines, quoted multi-line fields can be corrupted and on Windows you get an extra blank line after every written row.

</details>

<details>
<summary>How does the temp-file plus `os.replace` pattern make a write atomic, and why must the temp file be in the same folder?</summary>

All data is written and synced to a separate file first, and only then renamed onto the target in a single step that the OS performs atomically, so readers never see a partial file. A rename is only atomic within one filesystem; across filesystems it becomes a copy, which can be interrupted.

</details>

<details>
<summary>Practical: count the lines containing "ERROR" in a large `app.log` without loading it into memory.</summary>

```python
from pathlib import Path

with Path("app.log").open(encoding="utf-8", errors="replace") as f:
    count = sum(1 for line in f if "ERROR" in line)
print(count)
```

Iterating streams one line at a time; `errors="replace"` keeps a single bad byte from crashing the scan.

</details>

## Related

- [[errors-exceptions]]
- [[strings-and-formatting]]
- [[data-structures]]
- [[iterators-generators]]
- [[nodejs/fs-and-path]]
- [[data-science/pandas-dataframes]]
