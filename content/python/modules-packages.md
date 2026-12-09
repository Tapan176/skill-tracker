---
title: "Modules, packages and environments"
summary: "How import finds code, how to organise files into packages, and how to isolate and declare dependencies with virtual environments, pip, pyproject.toml, and tools like uv and Poetry."
parent: null
order: 50
level: beginner
tags: [python]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/modules.html
  - https://docs.python.org/3/reference/import.html
  - https://docs.python.org/3/library/venv.html
  - https://packaging.python.org/en/latest/tutorials/packaging-projects/
  - https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
  - https://pip.pypa.io/en/stable/
  - https://docs.astral.sh/uv/
  - https://python-poetry.org/docs/
  - https://peps.python.org/pep-0751/
---

## TL;DR

A **module** is one `.py` file; a **package** is a folder of modules with an `__init__.py`. `import` finds them by searching the folders in `sys.path` and runs each module only once, caching it. Third-party code is installed from PyPI with **pip** into a **virtual environment** (`.venv`), an isolated folder per project so projects don't fight over versions. Modern projects declare their name, Python version and dependencies in **`pyproject.toml`**, and many teams use **uv** (or Poetry) to create the environment, install, lock exact versions and run commands in one tool.

## Explained simply

### The problem, before any jargon

A program that lives in one file is easy to start, but by a few hundred lines it becomes a scroll of unrelated functions, and you cannot reuse a piece without copying it. You also want code written by other people: an HTTP client, a date library. Two questions follow. How does Python find code that lives in another file or was downloaded from the internet? And how do you keep project A, which needs version 2.28 of a library, from breaking project B, which needs 2.32, on the same laptop?

The answers are **modules and packages** (how code is split and found) and **virtual environments with a dependency file** (how each project gets its own, reproducible set of libraries).

### The picture to keep in your head

Think of a library and a set of kitchens.

- A **module** is one recipe card: a single `.py` file. Its name is the file name without `.py`. Everything defined at the top of the file (variables, functions, classes) lives in the module's own **namespace**, so your `sqrt` and `math.sqrt` never collide.
- A **package** is a binder of recipe cards: a folder of modules with an `__init__.py` file, which acts as the binder's index page and runs when the binder is first opened.
- **`import`** is asking the librarian for a card. The librarian first checks the tray on the desk of cards already fetched, **`sys.modules`**. If it is not there, they search the aisles in a fixed order, the list of folders in **`sys.path`**: first the folder of the script you ran, then the standard library, then **`site-packages`**, the aisle where downloaded libraries are installed.
- **PyPI** is the public warehouse of libraries, and **pip** is the delivery service that fetches a library and puts it in `site-packages`.
- A **virtual environment** (usually a folder called `.venv`) is a private kitchen per project: its own Python link and its own `site-packages`, so each project keeps its own versions.
- **`pyproject.toml`** is the shopping list on the fridge ("httpx, version 0.27 or newer, below 1"). A **lock file** (`uv.lock`, `poetry.lock`) is the till receipt with the exact version of every item, so anyone restocking the kitchen gets identical goods.

### Step by step: what happens when you run a package

Folder layout:

```text
shop/
  __init__.py      # from .pricing import add_vat ; __version__ = "0.1.0"
  pricing.py       # VAT_RATE = 0.20 ; def add_vat(net) ; print("pricing loaded, __name__ =", __name__)
  cli.py           # from . import add_vat ; from .pricing import VAT_RATE ; main()
```

You run `python -m shop.cli 99.5` from the folder that contains `shop/`.

1. `-m` means "run this as a module inside its package". Python puts the current folder at the front of `sys.path` and starts importing `shop`.
2. `shop` is not in `sys.modules`, so Python finds the `shop/` folder and runs `shop/__init__.py`.
3. That file says `from .pricing import add_vat`. The dot means "from my own package", so Python imports `shop.pricing`: it runs `pricing.py` top to bottom. The `print` line fires: `pricing loaded, __name__ = shop.pricing`. The module is stored in `sys.modules` under `"shop.pricing"`.
4. Now `cli.py` runs. Its `__name__` is `"__main__"` because it is the program you asked to run. Its line `from .pricing import VAT_RATE` finds `shop.pricing` already in `sys.modules`, so `pricing.py` does **not** run again and nothing extra is printed.
5. The guard `if __name__ == "__main__": main()` is true, so `main()` runs and prints `99.5 + 20% VAT = 119.4` (99.5 x 1.2 = 119.4).

| Moment | In `sys.modules` | Printed |
| --- | --- | --- |
| After step 2 | `shop` (being set up) | nothing |
| After step 3 | `shop`, `shop.pricing` | `pricing loaded, __name__ = shop.pricing` |
| After step 4 | same, reused | nothing new |
| After step 5 | same | `99.5 + 20% VAT = 119.4` |

Now run `python shop/cli.py 1` instead. Python treats `cli.py` as a loose file, not part of any package, so the leading dot in `from . import add_vat` has nothing to refer to. The result is `ImportError: attempted relative import with no known parent package`. The fix is to run it with `-m`, as above.

### What `if __name__ == "__main__":` is for

Every module has a `__name__`. When imported, it is the module's dotted name, like `"shop.pricing"`. When the file is the program you ran, it is `"__main__"`. So code under the guard runs only when the file is launched directly, not when someone imports it. That lets one file be both a reusable module and a script, and keeps tests from accidentally running your program.

### Step by step: giving a project its own kitchen

1. `python3 -m venv .venv` creates the private folder.
2. `source .venv/bin/activate` (on Windows `.venv\Scripts\activate`) puts the environment's `python` and `pip` first on your `PATH`.
3. `python -m pip install "httpx>=0.27,<1"` downloads httpx and the libraries it needs into `.venv` only. Writing `python -m pip` guarantees you use the pip that belongs to this Python.
4. The dependency goes into `pyproject.toml`, and a lock file records the exact versions. A teammate recreates the same environment from those files.
5. `.venv` itself is never committed to git: it is large and machine-specific. `pyproject.toml` and the lock file are committed.

Many teams now do all of this with **uv**, a single fast tool: `uv init` starts a project, `uv add httpx` edits `pyproject.toml`, updates `uv.lock` and installs into `.venv`, and `uv run pytest` runs a command inside the environment. Poetry offers the same flow with `poetry add` and `poetry run`.

### How you will use this

- Error `module 'random' has no attribute 'randint'`: you named your own file `random.py`, and it was found first in `sys.path`. Rename it.
- Error "attempted relative import with no known parent package": run with `python -m package.module`.
- `ModuleNotFoundError` for a library you "just installed": you installed into a different Python. Activate the venv and use `python -m pip`, or use `uv add`.
- Error "externally-managed-environment" from pip: your system Python refuses global installs; create a venv.
- Splitting a growing script: move related functions into modules inside a package, re-export the public ones in `__init__.py`.
- Starting any new project: one virtual environment, dependencies in `pyproject.toml`, exact versions in a committed lock file.

## Core idea

### Modules: one file, one namespace

A **module** is a file of Python code. Its name is the file name without `.py`. Every module has its own **namespace**: the set of names (variables, functions, classes) defined at its top level. `import math` runs `math`'s code once and binds the name `math` in your file; you reach its contents with `math.sqrt`. This keeps names from colliding: your `sqrt` and `math.sqrt` can coexist.

| Form | What you get | When to use |
| --- | --- | --- |
| `import json` | the module object `json` | default; clear where names come from |
| `import numpy as np` | the module under a short alias | conventional aliases (`np`, `pd`) |
| `from pathlib import Path` | just that name | frequently used names |
| `from .models import User` | a **relative import** from the same package | inside your own package |
| `from os import *` | every public name | avoid: hides where names came from |

### How `import` finds things

When you write `import shop`, Python:

1. Looks in **`sys.modules`**, a dict cache of every module already imported. If found, it reuses it. That is why a module's top-level code runs only once per process, no matter how many files import it.
2. Otherwise asks a series of **finders** to locate it, searching each folder in **`sys.path`** in order. `sys.path` starts with the directory of the script you ran (or the current directory with `python -m`), then the standard library, then **`site-packages`**, the folder where installed third-party packages live.
3. Creates a module object, runs the file's code top to bottom inside it, stores it in `sys.modules`, and binds the name.

```mermaid
flowchart TD
  A["import shop"] --> B{"in sys.modules?"}
  B -->|yes| C[reuse cached module]
  B -->|no| D["search sys.path folders"]
  D -->|found| E["run module code once"]
  E --> F["store in sys.modules"]
  F --> C
  D -->|not found| G[ModuleNotFoundError]
```

### Lazy imports (Python 3.15+)

Python 3.15 (released October 2026) added the `lazy` soft keyword (PEP 810): `lazy import json` binds the name immediately but only loads the module the first time you use it. That speeds up start-up for command-line tools that import many heavy modules but use few of them on each run. It is allowed only at module top level, and code that must run on 3.14 or earlier keeps using normal imports (or imports inside functions for the same effect).

### `__name__` and `if __name__ == "__main__":`

Every module has a variable `__name__`. When imported, it is the module's dotted name (`"shop.pricing"`). When the file is run directly (`python file.py` or `python -m shop.cli`), it is set to `"__main__"`. The idiom `if __name__ == "__main__": main()` therefore means "run this only when the file is the program, not when someone imports it", which lets one file be both a reusable module and a script.

### Packages

A **package** is a directory that groups modules. A **regular package** contains an `__init__.py` file, which runs when the package is first imported and often re-exports the public API so users can write `from shop import add_vat` instead of `from shop.pricing import add_vat`. Sub-folders with their own `__init__.py` are **subpackages**, addressed with dots: `shop.payments.stripe`. (A folder without `__init__.py` becomes a **namespace package**, an advanced feature for splitting one package across several folders; for your own code, always add `__init__.py`.)

**Relative imports** like `from . import add_vat` or `from ..utils import slugify` only work inside a package, meaning when the module was imported with its package name. Running such a file directly (`python shop/cli.py`) fails with "attempted relative import with no known parent package"; run it as a module instead: `python -m shop.cli`.

### The `src` layout

The recommended project layout puts your package under `src/`:

```text
my-shop/
  pyproject.toml
  src/
    shop/
      __init__.py
      pricing.py
      cli.py
  tests/
    test_pricing.py
```

Because `src/` is not on `sys.path` by default, tests can only import `shop` once it is properly installed into the environment. That catches packaging mistakes early (a missing file, wrong package name) instead of silently importing whatever happens to be in the current folder.

### Virtual environments

Without isolation, every project on your machine installs packages into the same global `site-packages`. Project A needs `requests 2.28`, project B needs `2.32`: conflict. A **virtual environment** (venv) is a folder (conventionally `.venv` in the project root) containing a link to a Python interpreter plus its own private `site-packages`. Activating it puts its `bin/` (or `Scripts\` on Windows) first on your `PATH`, so `python` and `pip` refer to the environment's copies. Each project gets its own versions and you can delete the folder at any time and rebuild it.

Create one with the standard library: `python -m venv .venv`. Never commit `.venv` to git.

### pip, PyPI and requirements

**PyPI** (the Python Package Index, pypi.org) is the public registry of packages. **pip** is the standard installer: `python -m pip install httpx` downloads a **wheel** (a pre-built `.whl` archive) or a source distribution and installs it into the active environment. Calling it as `python -m pip` guarantees you use the pip that belongs to the `python` you mean.

A **version specifier** constrains which versions are acceptable: `httpx>=0.27,<1`, `django~=5.2` (compatible release: 5.2 or later within 5.x). Older projects list dependencies in a `requirements.txt` file and capture exact versions with `pip freeze > requirements.txt`.

### pyproject.toml: one file to describe a project

**`pyproject.toml`** is the standard configuration file for Python projects (PEP 518, PEP 621). The `[project]` table holds metadata: `name`, `version`, `requires-python`, `dependencies` (what your code needs at runtime), and `[project.scripts]` to create command-line commands. `[build-system]` names the **build backend** (hatchling, setuptools, flit-core, uv_build, poetry-core) that turns your source into a wheel. Tools also store their settings here: `[tool.pytest.ini_options]`, `[tool.ruff]`, `[tool.mypy]`. **Dependency groups** (`[dependency-groups]`, PEP 735) hold development-only dependencies like pytest that should not ship to users.

### Lock files

`dependencies = ["httpx>=0.27"]` is a range. A **lock file** records the exact version (and hash) of every package, including indirect ones, so every machine and CI run installs the identical set. uv writes `uv.lock`, Poetry writes `poetry.lock`, and PEP 751 (accepted in 2025) defines a standard `pylock.toml` format that tools are adopting.

### Choosing a tool

| Tool | What it does | Notes |
| --- | --- | --- |
| `venv` + `pip` | create env; install packages | built in, universal, no lock file of its own |
| **uv** (Astral) | Python installs, venvs, add/remove deps, lock, run, build, publish | written in Rust, very fast; `uv init`, `uv add`, `uv run`, `uv sync` |
| **Poetry** | dependency management, lock, build, publish | mature; since 2.0 uses the standard `[project]` table |
| pipx / `uv tool` | install command-line apps in their own isolated envs | for tools like `ruff`, `httpie` |
| conda | environments including non-Python libraries | common in data science |

```mermaid
flowchart LR
  P["pyproject.toml (ranges)"] -->|uv lock| L["uv.lock (exact pins)"]
  L -->|uv sync| V[".venv/site-packages"]
  V -->|uv run| R["python with deps"]
```

## Example

### 1. Your own package, imports and `__main__`

Create this structure:

```text
shop/
  __init__.py
  pricing.py
  cli.py
```

```python
# shop/__init__.py
"""shop: a tiny example package."""
from .pricing import add_vat          # re-export: users can write `from shop import add_vat`

__all__ = ["add_vat"]                 # names exported by `from shop import *`
__version__ = "0.1.0"
```

```python
# shop/pricing.py
VAT_RATE = 0.20

def add_vat(net: float) -> float:
    return round(net * (1 + VAT_RATE), 2)

print(f"pricing loaded, __name__ = {__name__}")   # shows when the module runs
```

```python
# shop/cli.py
import sys
from . import add_vat                 # relative import from this package
from .pricing import VAT_RATE

def main() -> None:
    net = float(sys.argv[1]) if len(sys.argv) > 1 else 10.0
    print(f"{net} + {VAT_RATE:.0%} VAT = {add_vat(net)}")

if __name__ == "__main__":            # true only when this file is the program
    main()
```

From the folder containing `shop/`:

```bash
python -m shop.cli 99.5        # run as a module: relative imports work
python -c "import sys, shop; import shop.pricing; print(shop.__version__, 'shop.pricing' in sys.modules)"
python shop/cli.py 1           # run as a plain file: no parent package
```

```text
pricing loaded, __name__ = shop.pricing
99.5 + 20% VAT = 119.4
pricing loaded, __name__ = shop.pricing
0.1.0 True
Traceback (most recent call last):
  File "shop/cli.py", line 2, in <module>
    from . import add_vat
ImportError: attempted relative import with no known parent package
```

In the second command `shop.pricing` is imported twice, but "pricing loaded" prints only once: the second import came from the `sys.modules` cache.

### 2. A virtual environment with venv and pip

```bash
cd my-project
python3 -m venv .venv                  # create the environment folder
source .venv/bin/activate              # Windows: .venv\Scripts\activate
python -c "import sys; print(sys.prefix != sys.base_prefix)"   # True inside a venv
python -m pip install "httpx>=0.27,<1"  # install into .venv only
python -m pip freeze > requirements.txt # record exact versions
deactivate                             # back to the system Python
```

```text
True
Collecting httpx<1,>=0.27
...
Successfully installed anyio-... certifi-... h11-... httpcore-... httpx-... idna-...
```

`pip freeze` lists `httpx` and its dependencies with `==` pins. Another developer recreates the environment with `python -m venv .venv` and `python -m pip install -r requirements.txt`. Version numbers in the output depend on the day you run it.

### 3. Real world: a project managed with uv

uv is installed once per machine (see its docs), then handles Python versions, the venv, dependencies and the lock file.

```bash
uv init --package price-tool     # creates pyproject.toml, src/price_tool/, .python-version
cd price-tool
uv add httpx                     # adds to [project].dependencies, updates uv.lock, syncs .venv
uv add --dev pytest              # adds to [dependency-groups].dev
uv run price-tool                # runs the [project.scripts] entry inside .venv
uv run pytest                    # any command, inside the project's environment
```

```text
Initialized project `price-tool` at `/home/you/price-tool`
Resolved ... packages in ...ms
Installed ... packages in ...ms
 + httpx==...
Hello from price-tool!
```

The resulting `pyproject.toml` (versions abbreviated; yours will differ):

```toml
[project]
name = "price-tool"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = [
    "httpx>=0.28.1",            # range written by `uv add`
]

[project.scripts]
price-tool = "price_tool:main"  # command name = "module:function"

[dependency-groups]
dev = ["pytest>=9.0"]           # installed for development, not for users

[build-system]
requires = ["uv_build>=0.11,<0.12"]
build-backend = "uv_build"
```

Commit `pyproject.toml` and `uv.lock`, not `.venv`. A teammate runs `uv sync` and gets exactly the same package versions. With Poetry the equivalent commands are `poetry new`, `poetry add`, `poetry install` and `poetry run`.

## Pitfalls

- **Naming your file after a module you import.** A file called `random.py`, `json.py` or `requests.py` in your project shadows the real one, because your script's folder is first in `sys.path`. You then get confusing errors like "module 'random' has no attribute 'randint'". Rename the file and delete any stale `__pycache__`.
- **Installing into the wrong Python.** `pip install x` may use a different interpreter than `python`. Always use `python -m pip ...` inside an activated venv, or let uv manage it with `uv add`.
- **Installing packages globally or with `sudo pip`.** This can break tools your operating system depends on; many Linux distributions now block it ("externally-managed-environment", PEP 668). Use a venv per project and `pipx`/`uv tool` for global command-line apps.
- **Running package modules as scripts.** `python shop/cli.py` breaks relative imports. Use `python -m shop.cli`, or install the package and call the console script.
- **Circular imports.** `a.py` imports `b.py`, which imports `a.py` at top level: one of them sees a half-initialised module and you get `ImportError: cannot import name ...`. Move shared code into a third module, or import inside the function that needs it.
- **Heavy work at import time.** Top-level code runs on import, so connecting to a database or reading big files there slows every import and test. Put it inside functions and the `__main__` guard.
- **Committing `.venv` or not committing the lock file.** The environment is machine-specific and huge; the lock file is small and essential for reproducible installs. Add `.venv/` to `.gitignore` and commit `uv.lock`/`poetry.lock`.
- **Unpinned ranges in production.** Without a lock file, a new release of a dependency can break your deploy overnight. Lock, and update deliberately (`uv lock --upgrade`).

> **Note:** One project, one virtual environment, dependencies declared in `pyproject.toml` and pinned in a lock file. If you follow only this rule, most "it works on my machine" problems disappear.

## Revision questions

<details>
<summary>What is the difference between a module and a package?</summary>

A module is a single `.py` file with its own namespace. A package is a directory of modules (and subpackages), normally marked with an `__init__.py` that runs on first import and can re-export the public API.

</details>

<details>
<summary>Why does a module's top-level `print` run only once even if ten files import it?</summary>

After the first import the module object is stored in `sys.modules`. Later imports find it in that cache and reuse it without executing the file again.

</details>

<details>
<summary>What would happen if you created `json.py` in your project folder and then ran `import json` in another script there?</summary>

Python finds your file first, because the script's directory comes before the standard library on `sys.path`, so you import your own (probably empty) module and calls like `json.loads` fail with `AttributeError`. Rename the file and remove its `__pycache__` entry.

</details>

<details>
<summary>Why use a virtual environment instead of installing everything globally?</summary>

Each project gets its own `site-packages`, so different projects can depend on different versions without conflict, you avoid breaking system tools, and the environment can be deleted and rebuilt from the project's declared dependencies.

</details>

<details>
<summary>What is the difference between the dependency list in `pyproject.toml` and a lock file?</summary>

`pyproject.toml` declares acceptable version ranges for direct dependencies. The lock file records the exact resolved version (and hashes) of every package, including transitive ones, so installs are reproducible across machines and over time.

</details>

<details>
<summary>Practical: add a `__main__.py` to the `shop` package so that `python -m shop 50` prints the price with VAT. What do you write?</summary>

```python
# shop/__main__.py
from .cli import main

main()
```

`python -m shop` runs a package's `__main__.py`, which then calls the existing `main()`; it prints `50.0 + 20% VAT = 60.0`.

</details>

## Related

- [[python-basics]]
- [[functions-and-scope]]
- [[testing-pytest]]
- [[web-frameworks]]
- [[nodejs/npm-packages]]
- [[nodejs/modules-esm-commonjs]]
