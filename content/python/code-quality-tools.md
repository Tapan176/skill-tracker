---
title: "Code quality tools: Ruff, Black, mypy, pre-commit"
summary: "Automate code quality in Python: lint and format with Ruff (and how Black fits), type check with mypy or pyright, run them before every commit with pre-commit hooks, configure all in pyproject.toml, and enforce them in CI."
parent: modules-packages
order: 20
level: intermediate
tags: [python, ruff, mypy, pre-commit, linting, typing]
updated: 2026-12-09
sources:
  - https://docs.astral.sh/ruff/
  - https://black.readthedocs.io/en/stable/
  - https://mypy.readthedocs.io/en/stable/
  - https://microsoft.github.io/pyright/
  - https://pre-commit.com/
---

## TL;DR

Four jobs keep a Python codebase healthy: a **linter** finds likely bugs and style problems, a **formatter** rewrites code into one consistent layout, a **type checker** verifies your type hints, and **pre-commit hooks** run them automatically before each commit. **Ruff** does linting and formatting in one very fast tool (replacing flake8, isort, pyupgrade and Black for most teams), **mypy** or **pyright** check types, and everything is configured in `pyproject.toml`. Run the same commands in CI so nothing slips through.

## Explained simply

### The problem, before any jargon

Picture a team of five people working on the same Python project. One uses single quotes, another double quotes. One leaves unused imports everywhere. One writes `def load(items=[])`, which looks fine but secretly shares the same list between every call. One passes the text `"2"` to a function that expects the number `2`, and nothing complains until that line runs in production. Code reviews turn into arguments about spacing, while real bugs slip past.

None of these problems need a human to find them. A few tools can read the code without running it, which is called **static analysis**, and flag or fix them in seconds. The trick is to agree on the tools once, configure them in one file, and make them run automatically so nobody has to remember.

### The picture to keep in your head

Think of a newspaper preparing an article for print, with three desks and two checkpoints.

- The **formatter** is the layout desk. Whatever you submit, it rewrites the spacing, line breaks and quotes into the house style. It never changes what the code does. Tools: **Ruff** (`ruff format`) or the older **Black**, which produce almost identical output.
- The **linter** is the proofreader. It circles things that are probably mistakes or outdated: an unused import, a variable name that does not exist, a risky default argument. Some circles come with a suggested correction it can apply for you (an **auto-fix**). Tool: Ruff (`ruff check`). Each kind of problem has a **rule code** such as `F401` (unused import) or `B006` (mutable default argument), and rules are grouped by their letter prefix.
- The **type checker** is the fact-checker. Python lets you write **type hints** such as `def add(a: int, b: int) -> int`, but Python itself ignores them when running. The type checker reads them and reports contradictions, like passing a string where an int is promised. Tools: **mypy** or **pyright**.
- **pre-commit** is the rule "nothing goes to print until it passed the desks". It installs a **Git hook**, a small script Git runs automatically, so every `git commit` first runs the tools on the files you are committing and stops the commit if something fails.
- **CI** (continuous integration) is the printing room's own inspector. A server runs the same checks on every push and pull request and blocks merging if they fail. It exists because anyone can skip the hook with `git commit --no-verify`.

All of the tools read their settings from one file, `pyproject.toml`, except pre-commit, which has its own `.pre-commit-config.yaml`.

### Step by step: cleaning up one messy file

```python
# app.py
import sys
import os
from typing import List, Optional

def total(prices: List[float], tax: Optional[float] = None) -> float:
    if tax is None:
        tax = 0.2
    return sum(prices) * (1 + tax)

def load(items=[]):
    items.append(1)
    return items

print(total([1.0, 2.0]), load(), os.name)
```

`pyproject.toml` selects the rule groups `E`, `F`, `I`, `B`, `UP` and `SIM` and sets `target-version = "py312"`, meaning "the code only needs to run on Python 3.12 or newer".

1. **Run the linter**: `ruff check app.py`. It reports six problems:
   - `I001`: the imports are not sorted.
   - `F401`: `sys` is imported but never used.
   - `UP035` and `UP006`: `typing.List` is old style; since Python 3.9 you can write `list[float]`.
   - `UP045`: `Optional[float]` can be written `float | None` on modern Python.
   - `B006`: `items=[]` creates one list when the function is defined, so every call to `load()` appends to the *same* list. Call it twice and you get `[1]`, then `[1, 1]`.
2. **Apply the fixes**: `ruff check --fix --unsafe-fixes app.py`. The safe fixes (sorting, removing `sys`, modern type syntax) cannot change behaviour. The `B006` fix rewrites `load` to take `items=None` and create a new list inside. That changes behaviour (for the better here), which is why Ruff labels it **unsafe** and only applies it when asked. Review the diff.
3. **Format**: `ruff format app.py` normalises spacing and blank lines.
4. **Type check** a different file that calls `add(1, "2")` and `name: str = None`: `mypy --strict` reports an `arg-type` error for the string and an `assignment` error for `None`, with line numbers, without running anything.
5. **Commit**: with pre-commit installed, `git commit` runs Ruff and mypy on the staged files. If a hook fixed something, the commit stops with "files were modified by this hook". You run `git add -u` and commit again; this time every hook passes.
6. **Push**: CI runs `ruff check .`, `ruff format --check .` (report only, never rewrite), `mypy .` and the tests. Green means the pull request can merge.

| Problem | Found by | Fixed how |
| --- | --- | --- |
| Unsorted imports, unused `sys` | Linter (`I001`, `F401`) | Safe auto-fix |
| `List[float]`, `Optional[float]` | Linter (`UP` rules) | Safe auto-fix |
| `items=[]` shared list | Linter (`B006`) | Unsafe fix, reviewed by you |
| Inconsistent spacing | Formatter | Rewritten automatically |
| `add(1, "2")` | Type checker | You fix the call |

### Choosing rules without surprises

Ruff's default rule set has changed between versions, so an upgrade could suddenly add or remove findings. List the rule groups you want with `select` and pin the tool version. To silence a rule on one line, write `# noqa: B006` with the specific code, never a bare `# noqa`. To read what any rule means, run `ruff rule B006`.

### Adding types without drowning

Turning on mypy's `strict` mode on an old codebase can produce hundreds of errors on day one. Start in the default mode, fix errors in new code, then switch on stricter checking module by module. Libraries that ship without type hints need small **stub packages** (for example `types-requests`) so the checker understands them.

### How you will use this

- Starting a project: add Ruff and mypy as development dependencies, put their settings in `pyproject.toml`, and run `pre-commit install` once per clone.
- A pull request fails on formatting: run `ruff format .` locally and push again.
- Adopting a formatter on old code: do it in one dedicated commit, so real changes are not buried in layout noise.
- Seeing the same check pass locally and fail in CI: tool versions differ; install from the same lock file in both places.
- Never run Black and `ruff format` on the same files; pick one.
- Remember the limits: these tools catch whole classes of mistakes, but only tests prove the code does the right thing.

## Core idea

### Why automate

Code review time is better spent on design than on arguing about quotes or finding unused imports. Tools make those decisions once, apply them to every file, and give a fast yes or no. The result is cleaner diffs, fewer trivial bugs (an unused variable is often a typo), and a codebase that looks like one person wrote it.

### The three kinds of tool

| Kind | Question it answers | Changes your code? | Examples |
| --- | --- | --- | --- |
| **Formatter** | "Is the layout consistent?" | yes, always safely | Ruff format, Black |
| **Linter** | "Does this look buggy or outdated?" | sometimes (auto-fixes) | Ruff check, flake8, pylint |
| **Type checker** | "Do the types line up?" | no | mypy, pyright |

**Static analysis** means examining code without running it. All three work this way, which is why they are quick and can run on every save. They complement tests ([[testing-pytest]]): tests prove behaviour on chosen inputs; static tools catch whole classes of mistakes across every code path.

### Ruff: linter and formatter

**Ruff** (from Astral, written in Rust) is typically 10 to 100 times faster than the Python tools it replaces. It has two commands:

- `ruff check` lints. `--fix` applies **safe fixes**; **unsafe fixes** (which might change behaviour) need `--unsafe-fixes` and a review of the diff.
- `ruff format` formats, with a style that is intentionally almost identical to Black's. `ruff format --check` and `--diff` report without writing.

Linting rules are grouped into **rule sets** identified by a code prefix, borrowed from older tools:

| Prefix | From | Catches |
| --- | --- | --- |
| `E`, `W` | pycodestyle | style errors and warnings |
| `F` | pyflakes | unused imports and variables, undefined names |
| `I` | isort | unsorted imports |
| `B` | flake8-bugbear | likely bugs, such as mutable default arguments |
| `UP` | pyupgrade | outdated syntax (`List[int]` instead of `list[int]`) |
| `SIM` | flake8-simplify | needlessly complex code |
| `N` | pep8-naming | naming conventions |
| `S` | bandit | security smells |
| `PT` | flake8-pytest-style | pytest conventions |

Which rules run by default has changed between Ruff releases: older versions enabled only a small core of `E` and `F` rules, and the 0.16 release I tested enables a much broader set. Do not rely on defaults. **Set `select` explicitly** so your results do not change when you upgrade. Typical starting point: `["E", "F", "I", "B", "UP", "SIM"]`. You can silence one occurrence with a comment, `# noqa: F401`, or a whole file or folder with `per-file-ignores`. Use `ruff rule B006` to read an explanation of any rule.

Ruff also reads `target-version` (or infers it from `requires-python`) so that `UP` rules only suggest syntax your minimum Python supports.

### Black: the original formatter

**Black** popularised "the uncompromising code formatter": almost no options, so teams stop debating style. Its calendar-versioned releases (such as 26.x) keep the same core style, with yearly style updates. Ruff's formatter is a drop-in replacement for nearly all code, much faster, and one less dependency, so new projects usually choose `ruff format` alone. Keep Black if your team already uses it; never run both on the same files. The one option worth knowing in either tool is **line length** (Black and Ruff default to 88 characters).

### Type checking: mypy and pyright

Python's type hints (see [[dataclasses-typing]]) are ignored at runtime. A **type checker** reads them and reports contradictions: passing a `str` where `int` is expected, forgetting that a value can be `None`, calling a method that does not exist.

- **mypy** is the reference checker from the Python community. It is configurable and has a large plugin ecosystem. `strict = true` turns on a bundle of checks (every function must be annotated, no implicit `Any`, and so on).
- **pyright** (Microsoft) is a fast checker that also powers the Pylance editor extension. Its `basic` mode is lenient; `standard` and `strict` are tighter.
- Newer Rust-based checkers such as Astral's **ty** and Meta's **Pyrefly** aim for much higher speed. They are young, so check their current status before standardising on them.

Adopt types **gradually**: start with the default mode on new code, fix errors, enable `strict` per module (`[[tool.mypy.overrides]]`) as files are annotated. Use `# type: ignore[code]` sparingly, always with the error code. Third-party libraries without hints need **stub packages** (`types-requests`) or `ignore_missing_imports` for that one module.

### pre-commit: catch problems before they are committed

**pre-commit** is a framework that installs a **Git hook** (a script Git runs at a chosen moment). With `pre-commit install`, every `git commit` first runs the hooks listed in `.pre-commit-config.yaml` on the staged files. If a hook fails or modifies a file, the commit stops; you review, `git add` again and commit. Each hook is pinned by `rev` (a tag) and runs in its own isolated environment that pre-commit builds and caches. `pre-commit run --all-files` checks the whole repository, and `pre-commit autoupdate` bumps the pinned versions.

Hooks are quick feedback for the developer, but they can be skipped (`git commit --no-verify`), so they never replace CI.

```mermaid
flowchart LR
  A["git commit"] --> B["pre-commit hooks"]
  B --> C{"All pass?"}
  C -->|"No: files fixed or errors"| D["Fix, git add, retry"]
  D --> A
  C -->|Yes| E["Commit created"]
  E --> F["git push"]
  F --> G["CI runs same checks"]
```

### Configuration in pyproject.toml

Each tool reads its own `[tool.<name>]` table in `pyproject.toml` (see [[packaging-uv-poetry]]), so one file holds the whole policy. Ruff accepts `[tool.ruff]`, `[tool.ruff.lint]` and `[tool.ruff.format]`; mypy reads `[tool.mypy]`; pyright reads `[tool.pyright]`. The pre-commit config is the exception: it stays in `.pre-commit-config.yaml`.

### CI integration

In **continuous integration** (CI), a server runs the same checks for every push and pull request, and blocks the merge if they fail. Use the **non-modifying** forms there: `ruff check`, `ruff format --check`, `mypy .`. Install tools through your project manager so versions match local development (for example `uv sync --locked`, then `uv run ruff check`), and put the tools in a `dev` dependency group. Making the same commands available locally and in CI is the key: if a check fails in CI, the developer can reproduce it with one command. See [[devops/ci-cd-pipelines]].

```mermaid
flowchart TD
  P["Pull request"] --> L["ruff check"]
  P --> F["ruff format --check"]
  P --> T["mypy"]
  P --> U["pytest"]
  L --> G{"All green?"}
  F --> G
  T --> G
  U --> G
  G -->|Yes| M["Merge allowed"]
  G -->|No| X["Fix and push again"]
```

## Example

### 1. Configure Ruff in pyproject.toml, then lint and format

```toml
# pyproject.toml
[project]
name = "qa-demo"
version = "0.1.0"
requires-python = ">=3.12"

[tool.ruff]
line-length = 100                      # applies to linter and formatter
target-version = "py312"               # UP rules suggest syntax valid for 3.12+

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP", "SIM"]   # be explicit; defaults vary by version
ignore = ["E501"]                      # the formatter handles line length

[tool.ruff.lint.per-file-ignores]
"tests/*" = ["B011"]                   # allow `assert False` in tests

[tool.ruff.format]
quote-style = "double"
```

```python
# app.py: deliberately messy
import sys
import os
from typing import List, Optional

def total(prices: List[float], tax: Optional[float] = None) -> float:
    if tax is None:
        tax = 0.2
    return sum(prices) * (1 + tax)

def load(items=[]):
    items.append(1)
    return items

print(total([1.0, 2.0]), load(), os.name)
```

```bash
ruff check --output-format concise app.py   # one line per problem
ruff check --fix --unsafe-fixes app.py      # apply fixes (review the diff afterwards)
ruff format app.py                          # then fix the layout
```

Typical output of the first command (rule codes and wording can differ slightly between Ruff versions):

```text
app.py:1:1: I001 [*] Import block is un-sorted or un-formatted
app.py:1:8: F401 [*] `sys` imported but unused
app.py:3:1: UP035 `typing.List` is deprecated, use `list` instead
app.py:5:19: UP006 [*] Use `list` instead of `List` for type annotation
app.py:5:37: UP045 [*] Use `X | None` for type annotations
app.py:11:16: B006 Do not use mutable data structures for argument defaults
Found 6 errors.
```

After the fix and format commands the file begins `import os`, uses `list[float]` and `float | None`, and `load(items=None)` creates its list inside the function. The `[*]` marker means a fix is available; `B006` is the one that needs the `--unsafe-fixes` flag because it changes behaviour.

### 2. Type checking with mypy and pyright

```python
# bad2.py
def add(a: int, b: int) -> int:
    return a + b


def shout(text: str) -> str:
    return text.upper()


n: int = add(1, "2")        # wrong argument type
print(shout(5))             # wrong argument type
name: str = None            # None is not a str
```

```bash
mypy --strict bad2.py       # or set strict = true under [tool.mypy]
pyright bad2.py             # same file, different checker
```

mypy output:

```text
bad2.py:9: error: Argument 2 to "add" has incompatible type "str"; expected "int"  [arg-type]
bad2.py:10: error: Argument 1 to "shout" has incompatible type "int"; expected "str"  [arg-type]
bad2.py:11: error: Incompatible types in assignment (expression has type "None", variable has type "str")  [assignment]
Found 3 errors in 1 file (checked 1 source file)
```

pyright reports the same three problems in its own wording, ending with `3 errors, 0 warnings, 0 informations`. None of these lines would be caught by running the program until the bad branch actually executed; the checker finds them without running anything. Configuration lives in `pyproject.toml`:

```toml
[tool.mypy]
strict = true                          # require annotations, forbid implicit Any
python_version = "3.12"

[[tool.mypy.overrides]]                # relax one noisy third-party module
module = ["legacy_lib.*"]
ignore_missing_imports = true
```

### 3. pre-commit hooks and a CI workflow

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.16.9                       # pin a tag; run `pre-commit autoupdate` to refresh
    hooks:
      - id: ruff-check                 # lint
        args: [--fix]                  # apply safe fixes
      - id: ruff-format                # format
  - repo: https://github.com/pre-commit/mirrors-mypy
    rev: v2.3.1
    hooks:
      - id: mypy
        additional_dependencies: [types-requests]   # stubs must be listed: hooks are isolated
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v6.0.0
    hooks:
      - id: end-of-file-fixer
      - id: trailing-whitespace
      - id: check-yaml
```

```bash
uv add --dev pre-commit              # or: pip install pre-commit
pre-commit install                   # writes .git/hooks/pre-commit (once per clone)
pre-commit run --all-files           # check every file now, e.g. on first setup
git commit -m "add feature"          # hooks run automatically on staged files
```

On a commit with an unused import the hooks report something like:

```text
ruff check...............................................................Failed
- hook id: ruff-check
- files were modified by this hook

Found 1 error (1 fixed, 0 remaining).

ruff format..............................................................Passed
mypy.....................................................................Passed
```

The commit is blocked because a hook changed a file; `git add -u` and commit again. The matching GitHub Actions workflow runs the same tools with no modification allowed:

```yaml
# .github/workflows/quality.yml
name: quality
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6        # installs uv; pin to the current major
      - run: uv sync --locked              # exact versions from uv.lock
      - run: uv run ruff check .
      - run: uv run ruff format --check .  # fail if formatting would change
      - run: uv run mypy .
      - run: uv run pytest
```

## Pitfalls

- **Letting defaults decide your rules.** Ruff's default rule set differs between versions, so an upgrade can suddenly add or remove findings. Pin the tool version in the lock file and set `select` explicitly.
- **Running two formatters.** Black and `ruff format` (or isort rules and Ruff's `I`) fighting over the same files produce endless diffs. Choose one, and remove the other from hooks and CI.
- **Blindly applying unsafe fixes or blanket `# noqa`.** An unsafe fix can alter behaviour, and a bare `# noqa` hides every rule on that line. Review diffs, name the code (`# noqa: B006`), and add a short reason.
- **Turning on `strict` everywhere on day one.** Hundreds of errors make people give up. Start lenient, fix new code, then tighten per module with overrides, tracking progress as you go.
- **Mismatched tool versions between local, hooks and CI.** A check passes on your laptop and fails in CI. Install tools from the same lock file in CI, and let `pre-commit autoupdate` plus review keep hook versions current.
- **Hook environments missing dependencies.** The mypy hook runs in an isolated environment without your project's packages, so imports look unresolved. List needed stubs in `additional_dependencies`, or run mypy through `uv run` as a local hook or in CI instead.
- **Treating hooks as enforcement.** Anyone can `--no-verify` or never install them. CI must run the same checks and be required before merging.

> **Note:** Type hints never affect runtime behaviour, and a clean type check does not prove correctness. Treat the type checker as a very thorough proofreader, not a replacement for tests.

> **Note:** Formatting commits can swamp history. When adopting a formatter on an old codebase, do it in one dedicated commit and list that commit in a `.git-blame-ignore-revs` file so `git blame` skips it.

## Revision questions

<details>
<summary>What is the difference between a linter, a formatter and a type checker?</summary>

A formatter rewrites layout (spacing, quotes, line breaks) to one consistent style and never changes meaning. A linter reports suspicious or outdated code, such as unused imports, mutable default arguments or bad naming, and can auto-fix some. A type checker reads type hints and reports inconsistent use of types without running the code. All three are static analysis and complement tests.

</details>

<details>
<summary>Why set `select` explicitly in a Ruff configuration?</summary>

The default rule set has changed between Ruff releases, so relying on it means upgrades can add or remove findings unexpectedly. Listing the rule families you want (for example `E`, `F`, `I`, `B`, `UP`) makes the policy explicit, reviewable and stable. Combine it with a pinned Ruff version in your lock file.

</details>

<details>
<summary>How does pre-commit work, and why is it not enough on its own?</summary>

`pre-commit install` adds a Git hook that runs the hooks from `.pre-commit-config.yaml`, each in an isolated environment, on staged files before each commit; a failure or a modified file stops the commit. It is not enough because developers can skip it with `--no-verify` or never install it, so CI should run the same checks and be a required status before merging.

</details>

<details>
<summary>Your mypy hook reports "Cannot find implementation or library stub for module" in pre-commit but passes locally. Why?</summary>

pre-commit runs hooks in their own isolated virtual environment, which does not contain your project's dependencies or type stubs. Add the needed packages (for example `types-requests`) to `additional_dependencies` for the hook, or run mypy as a local hook through your project environment (`uv run mypy`) so it sees the same packages as you do.

</details>

<details>
<summary>How would you adopt strict type checking in a large untyped codebase?</summary>

Start with mypy or pyright in a lenient mode and fix the errors it reports, require annotations for new code, then enable `strict` module by module using `[[tool.mypy.overrides]]` as each module is annotated. Use `# type: ignore[code]` only with the specific error code, and add stub packages for untyped dependencies. Track the remaining unchecked modules so the migration finishes.

</details>

<details>
<summary>Which commands should CI run, and how do they differ from what you run locally?</summary>

CI should run non-modifying commands: `ruff check .`, `ruff format --check .`, `mypy .` and the tests, installed from the lock file so versions match. Locally you additionally use `ruff check --fix` and `ruff format` to change files. The principle is that CI only reports and fails, while the developer fixes locally and pushes again.

</details>

## Related

- [[packaging-uv-poetry]] for the `pyproject.toml` and dev dependency groups that hold these tools
- [[dataclasses-typing]] for the type hints that mypy and pyright check
- [[testing-pytest]] for the tests that run beside these checks in CI
- [[modules-packages]] for imports, which isort and Ruff's `I` rules organise
- [[devops/ci-cd-pipelines]] for general CI pipeline design
- [[devops/git-workflows|Git workflows]] for Git hooks and branching
