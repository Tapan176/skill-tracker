---
title: "Python basics"
summary: "Installing Python, using the REPL, running scripts, and the core rules of Python syntax: indentation, statements, expressions, comments and the if __name__ == '__main__' idiom."
parent: null
order: 10
level: beginner
tags: [python]
updated: 2026-12-06
sources:
  - https://docs.python.org/3/tutorial/index.html
  - https://docs.python.org/3/tutorial/interpreter.html
  - https://docs.python.org/3/reference/lexical_analysis.html
  - https://docs.python.org/3/using/index.html
  - https://docs.python.org/3/library/venv.html
  - https://peps.python.org/pep-0008/
---

## TL;DR

Python is an **interpreted**, dynamically typed language: you write plain-text `.py` files and the `python` program reads and runs them, top to bottom. You can also type code one line at a time into the **REPL** to experiment. Blocks of code are defined by **indentation** (4 spaces), not braces, so whitespace is part of the syntax. Install a current version (3.13 or 3.14 in late 2026), create a **virtual environment** per project, and run scripts with `python file.py`.

## Core idea

### What Python actually is

**Python** is a programming language; **CPython** is the official program (the **interpreter**) that runs Python code. When you run `python hello.py`, CPython does three things:

1. **Parses** your source text into a tree that represents its structure. Syntax errors are caught here, before anything runs.
2. **Compiles** that tree into **bytecode**, a compact list of simple instructions for a virtual machine. Bytecode for imported modules is cached in `__pycache__/` folders as `.pyc` files so the next import is faster.
3. **Executes** the bytecode one instruction at a time in the CPython virtual machine.

Because there is no separate "build" step you run yourself, Python is called an **interpreted language**. It is also **dynamically typed**: a variable does not have a declared type; the *value* it points to has a type, checked while the program runs.

```mermaid
flowchart LR
  A["hello.py (source)"] --> B[Parser]
  B -->|"SyntaxError?"| X[Stop with error]
  B --> C["Compiler to bytecode"]
  C --> D["CPython virtual machine"]
  D --> E["Output / side effects"]
  C -.->|"imports only"| F["__pycache__/*.pyc"]
```

### Versions and installing

Python 2 is dead (end of life in 2020). Everything here is **Python 3**. New feature releases come out every October (3.12 in 2023, 3.13 in 2024, 3.14 in 2025) and each is supported for about five years. Use 3.12 or newer; the examples on this site were checked on 3.13.

| Platform | Typical way to install |
| --- | --- |
| Windows | Installer or the Python install manager from python.org, or the Microsoft Store |
| macOS | Installer from python.org, or Homebrew (`brew install python`) |
| Linux | Usually preinstalled; use the distro package (`apt install python3`) or a version manager |
| Any | `uv` or `pyenv` to install and switch between several versions |

On macOS and Linux the command is often `python3` rather than `python`. On Windows the `py` launcher picks a version for you (`py -3.13`). Check what you have with `python3 --version`.

### The REPL

**REPL** stands for **Read, Eval, Print, Loop**: it reads one statement, evaluates it, prints the result, and waits for the next. Start it by running `python3` with no arguments. The `>>>` **prompt** means "type a statement"; `...` means "continue the block you started". Since Python 3.13 the default REPL has colours, multi-line editing and paste mode (F3). Exit with `exit()` or Ctrl-D (Ctrl-Z then Enter on Windows).

The REPL automatically prints the value of any **expression** you type, which is why `2 + 3` shows `5` there but does nothing visible inside a script. In a script you must call `print()`.

### Running scripts and modules

| Command | What it does |
| --- | --- |
| `python3 app.py` | Runs the file as the main program |
| `python3 -m pkg.module` | Finds a module on the import path and runs it as main (used for tools: `python3 -m venv`, `python3 -m pip`) |
| `python3 -c "print(1)"` | Runs a one-line string of code |
| `python3 -i app.py` | Runs the file, then drops into the REPL with its variables loaded (great for debugging) |

### Virtual environments and pip

A **package** is reusable code someone published, usually on **PyPI** (the Python Package Index). **pip** is the tool that installs packages. If you install everything globally, projects fight over versions. A **virtual environment** (venv) is a folder containing its own `python` and its own installed packages, isolated per project:

```bash
python3 -m venv .venv            # create the environment in a folder called .venv
source .venv/bin/activate        # macOS/Linux (Windows: .venv\Scripts\activate)
python -m pip install requests   # installs only into .venv
deactivate                       # leave the environment
```

Many people now use **uv**, a fast third-party tool that wraps venv creation, installs and Python versions (`uv venv`, `uv pip install`, `uv run`). The concepts are the same.

### Syntax rules that matter on day one

- **Statements** are instructions (`x = 1`, `import math`, `if ...:`). One per line; no semicolons needed.
- **Expressions** produce a value (`1 + 2`, `len(name)`, `x > 3`). Every expression can be used where a value is expected.
- **Indentation defines blocks.** A line ending with a colon (`if`, `for`, `def`, `class`, `while`, `with`, `try`) starts a block; every line in that block must be indented by the same amount. The standard (from **PEP 8**, Python's style guide) is 4 spaces. Mixing tabs and spaces raises `TabError`.
- **Comments** start with `#` and run to end of line. A string literal as the first statement of a function, class or module is a **docstring**, used by `help()`.
- **Line continuation**: anything inside `()`, `[]` or `{}` may span multiple lines. Prefer that over a trailing backslash.
- **Names are case sensitive**: `total` and `Total` are different. Use `snake_case` for variables and functions, `PascalCase` for classes, `UPPER_CASE` for constants (convention only).
- **Keywords** like `if`, `for`, `class`, `None`, `True`, `and`, `lambda` are reserved and cannot be used as names.

### The `__name__ == "__main__"` idiom

Every module has a built-in variable `__name__`. When a file is run directly, Python sets it to the string `"__main__"`; when the same file is imported by another file, it is set to the module's name. So this check means "only run this part when I am the main program, not when imported":

```python
def main():
    print("running as a script")

if __name__ == "__main__":
    main()
```

This lets one file be both a reusable module and a runnable script.

### Getting help inside Python

`help(obj)` shows documentation, `dir(obj)` lists an object's attributes, and `type(obj)` tells you what kind of object it is. These three, used in the REPL, answer most "what is this thing?" questions faster than a web search.

## Explained simply

Think of Python as a very literal assistant reading a recipe card. You write the recipe (the `.py` file) in plain English-like steps. The assistant reads the whole card first to make sure it is legible (parsing): if a line is gibberish, they hand it back before cooking anything. Then they follow the steps from top to bottom.

Indentation is how the recipe shows which steps belong together. "If the oven is hot:" followed by indented lines means *those* lines only happen if the oven is hot. When the indentation goes back, you are out of that sub-recipe.

The REPL is like talking to the assistant directly: you say one instruction, they do it and tell you the result immediately. It is perfect for "what happens if I...?" questions. A script is the written card you hand over when you want the whole thing done the same way every time.

A virtual environment is a separate kitchen per recipe book. Ingredients (packages) you buy for one book stay in that kitchen and never get mixed into another.

## Example

### 1. First script: input, variables and output

```python
# greet.py: run with  python3 greet.py
name = "Ada"                       # assign a string to the name 'name'
year_born = 1815
age_at_paper = 1843 - year_born    # arithmetic on ints

print("Hello,", name)              # print separates arguments with a space
print(f"{name} published her notes at age {age_at_paper}.")  # f-string inserts values
```

Expected output:

```text
Hello, Ada
Ada published her notes at age 28.
```

### 2. Indentation, blocks and a function

```python
# grades.py
def grade(score):
    """Return a letter grade for a 0-100 score."""   # docstring
    if score >= 90:
        return "A"          # this line belongs to the if-block
    elif score >= 75:
        return "B"
    else:
        return "C"          # back to the function's level after the block

for s in [95, 80, 42]:      # the colon starts the loop's block
    print(s, "->", grade(s))

print("done")               # not indented: runs once, after the loop
```

Expected output:

```text
95 -> A
80 -> B
42 -> C
done
```

### 3. A reusable module that is also a command-line tool

```python
# wordcount.py: python3 wordcount.py "some text here"
import sys                                # standard library module for interpreter details


def count_words(text):
    """Return a dict mapping each lowercase word to how often it appears."""
    counts = {}
    for word in text.lower().split():     # split() breaks on any whitespace
        counts[word] = counts.get(word, 0) + 1   # get() returns 0 if word is new
    return counts


def main(argv):
    text = " ".join(argv[1:]) or "the cat and the hat"   # fall back if no arguments
    for word, n in sorted(count_words(text).items()):
        print(f"{word:<5} {n}")           # :<5 pads the word to 5 characters, left aligned


if __name__ == "__main__":                # True only when run directly
    main(sys.argv)                        # sys.argv[0] is the script name
```

Run it with no arguments (`python3 wordcount.py`). Expected output:

```text
and   1
cat   1
hat   1
the   2
```

Another file can now do `from wordcount import count_words` without triggering the printing, because `__name__` will be `"wordcount"` there, not `"__main__"`.

## Pitfalls

- **Mixing tabs and spaces.** It looks fine in one editor and breaks in another with `IndentationError` or `TabError`. Configure your editor to insert 4 spaces when you press Tab.
- **Forgetting the colon** after `if`, `for`, `def`, `class`. The parser reports `SyntaxError: expected ':'`. Read the caret position in the error; it points at the problem.
- **Expecting a script to print like the REPL.** A bare expression such as `total` on its own line shows a value in the REPL but nothing in a script. Use `print(total)`.
- **Installing packages globally (or with the wrong pip).** `pip install x` may target a different Python than the one you run. Always use a venv and prefer `python -m pip install x`, which guarantees pip belongs to that `python`. Many Linux distros now block global installs entirely (the "externally managed environment" error) for this reason.
- **Naming your file after a module you import.** A script named `random.py` or `requests.py` shadows the real module, so `import random` imports your own file and fails in confusing ways. Pick unique names.
- **Committing the `.venv` folder.** It is large and machine specific. Add it to `.gitignore` and record dependencies in `requirements.txt` or `pyproject.toml` instead.
- **Using `python` when the system means Python 2 or nothing.** On some systems `python` is missing or old. Check `python3 --version` and use whatever command prints 3.12 or newer.

> **Note:** In Python, indentation is not style, it is syntax. A block is defined entirely by lines sharing the same indentation after a line that ends in a colon. Use 4 spaces, always.

## Revision questions

<details>
<summary>What are the steps CPython goes through when you run a .py file?</summary>

It parses the source (reporting syntax errors before anything runs), compiles it to bytecode, and executes that bytecode in its virtual machine. Bytecode for imported modules is cached in `__pycache__` as `.pyc` files.

</details>

<details>
<summary>Why does typing 2 + 3 show 5 in the REPL but nothing in a script?</summary>

The REPL automatically prints the value of each expression you enter. A script evaluates the expression and throws the result away unless you pass it to `print()` or store it.

</details>

<details>
<summary>What does if __name__ == "__main__": do, and why is it useful?</summary>

`__name__` is `"__main__"` only when the file is run directly. Code under that check runs as a script but is skipped when the file is imported, so the same file can be both a library and a program.

</details>

<details>
<summary>What problem does a virtual environment solve?</summary>

It gives each project its own interpreter and installed packages, so two projects can need different versions of the same library without conflict, and you never modify the system Python.

</details>

<details>
<summary>What would happen if one line in a function body were indented with 2 spaces and the rest with 4?</summary>

Python raises `IndentationError` (for example "unindent does not match any outer indentation level") at parse time, so nothing in the file runs.

</details>

<details>
<summary>Practical: create a venv, install the package "rich", and run a script that imports it. Which commands do you use?</summary>

```bash
python3 -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
python -m pip install rich
python -c "from rich import print; print('[bold]hi[/bold]')"
```

</details>

## Related

- [[variables-and-types]]
- [[control-flow]]
- [[functions-and-scope]]
- [[modules-packages]]
- [[errors-exceptions]]
