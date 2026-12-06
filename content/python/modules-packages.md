---
title: "Modules, packages and environments"
summary: "How import finds code, how to organise files into packages, and how to isolate and declare dependencies with virtual environments, pip, pyproject.toml, and tools like uv and Poetry."
parent: null
order: 50
level: beginner
tags: [python]
updated: 2026-12-06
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

## Explained simply

A module is a **recipe card**; a package is a **recipe binder** with an index page (`__init__.py`) that tells you where the most popular recipes are. `import` is asking the librarian for a binder: the librarian checks the shelf by the desk first (`sys.modules`, already fetched), then searches the library's aisles in a fixed order (`sys.path`).

A virtual environment is giving each project its **own kitchen**. Project A can keep a 2019 oven while project B gets the newest model, and neither cook trips over the other's equipment. `pyproject.toml` is the shopping list stuck to the fridge ("flour, any brand from 2024 on"); the lock file is the till receipt ("FlourCo 1.5 kg, batch 7741"), so anyone restocking the kitchen buys exactly the same items.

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
