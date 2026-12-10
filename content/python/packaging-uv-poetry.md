---
title: "Packaging with pyproject.toml, uv and Poetry"
summary: "Manage a Python project end to end: pyproject.toml, venv and pip, the uv workflow (init, add, run, lock, python), Poetry, lock files, the src layout, and building and publishing a package to PyPI."
parent: modules-packages
order: 10
level: intermediate
tags: [python, packaging, uv, poetry, pyproject]
updated: 2026-12-09
sources:
  - https://packaging.python.org/en/latest/guides/writing-pyproject-toml/
  - https://packaging.python.org/en/latest/tutorials/packaging-projects/
  - https://docs.astral.sh/uv/
  - https://python-poetry.org/docs/
  - https://peps.python.org/pep-0735/
  - https://docs.pypi.org/trusted-publishers/
---

## TL;DR

A Python project is described by one file, **`pyproject.toml`**: its name, version, supported Python and **dependencies**, plus which **build backend** turns it into an installable package. Day to day you work in a **virtual environment** and install with `pip`, or let a project manager do it all: **uv** (`uv init`, `uv add`, `uv run`, `uv lock`) is the fast, current default for new projects, and **Poetry** is the long-established alternative. A **lock file** pins exact versions for reproducible installs; `uv build` or `poetry build` makes the files you upload to **PyPI** with `uv publish` or `poetry publish`.

## Explained simply

### The problem, before any jargon

You write a small Python program that uses the `requests` library to fetch web pages. It works on your laptop. A month later a teammate clones it and it fails: they have a different `requests` version, or none at all, or a different Python. Worse, installing `requests` for your project upgraded something another project on the same machine relied on, and that one broke too.

Three questions are hiding here. What does this project need? Where do those things get installed so projects do not trample each other? And which exact versions did we test with, so everyone gets the same thing? A fourth appears if you want others to `pip install` your code: how do you turn a folder of `.py` files into something installable and put it on a public server? Python packaging is the set of files and tools that answer those four questions.

### The picture to keep in your head

Think of your project as a recipe that other cooks must be able to reproduce.

- **`pyproject.toml`** is the **recipe card**. It names the dish (project name and version), states which oven it needs (`requires-python`), and lists ingredients loosely: "flour, version 2.30 or newer". Those listed ingredients are your **direct dependencies**.
- Ingredients have their own ingredients: the flour brand needs a certain yeast. Those are **transitive dependencies**: packages your dependencies need, which you never listed yourself.
- The **virtual environment** (a `.venv` folder) is a **private pantry** for this one recipe. Whatever you stock there does not affect any other recipe on the machine.
- The **lock file** (`uv.lock` or `poetry.lock`) is the **shopping receipt**: the exact brand and batch of every ingredient, direct and transitive, that was actually bought. The card says "flour 2.30 or newer"; the receipt says "flour 2.34.2". A cook with the receipt gets an identical pantry.
- **uv** and **Poetry** are **kitchen assistants**. You tell them "add flour"; they update the card, work out compatible versions of everything (this is **resolving**), write the receipt, and stock the pantry. Plain **pip** is a shopper with no receipt-keeping habit.
- To share the dish, you seal it in a labelled box. That box is a **distribution**: a **wheel** (`.whl`, ready to unpack and use) or an **sdist** (`.tar.gz`, raw source the buyer assembles). The machine that does the boxing is the **build backend** (for example `uv_build`, `hatchling` or `poetry-core`). The card's `[build-system]` section names it.
- **PyPI** is the **public shelf** where boxes go. **TestPyPI** is a practice shelf. Once a box with a given version label is on the shelf, it can never be replaced, only hidden (**yanked**).

Where the analogy breaks: a real receipt describes one shopping trip, but `uv.lock` covers several kitchens at once (Linux, macOS, Windows and every Python version your card allows).

### Step by step: from empty folder to installable package with uv

Suppose you start a library called `demo` that needs `requests`, and you want `pytest` only while developing.

1. `uv python install 3.14` downloads a Python that uv manages. This is the oven.
2. `uv init --lib demo` creates the folder, a `pyproject.toml` (the card) and `src/demo/` for your code. `--lib` also writes a `[build-system]` section so the project can be boxed later.
3. `uv add requests` does four things in one go: it writes `"requests>=2.34.2"` into `dependencies` on the card, resolves versions, writes `uv.lock`, and installs into `.venv`. uv reports "Resolved 6 packages": your own project, `requests`, and the four packages `requests` needs (`urllib3`, `idna`, `certifi` and `charset-normalizer`). You listed one; the receipt holds all of them.
4. `uv add --dev pytest` puts `pytest` in `[dependency-groups]` under `dev`. That group is for you only and is not shipped to users.
5. `uv run pytest` runs the tests inside the pantry. You never "activate" anything; `uv run` first checks the pantry matches the receipt, then runs the command.
6. You commit `pyproject.toml` and `uv.lock`. A teammate runs `uv sync` and gets the same six packages at the same versions.
7. `uv build` produces two boxes in `dist/`: `demo-0.1.0.tar.gz` (sdist) and `demo-0.1.0-py3-none-any.whl` (wheel).

| After step | Card (`pyproject.toml`) | Receipt (`uv.lock`) | Pantry (`.venv`) |
| --- | --- | --- | --- |
| 2 | name, version, Python range | none yet | empty |
| 3 | + `requests>=2.34.2` | 6 exact entries | your project + 5 packages |
| 4 | + dev group with `pytest` | + pytest and its needs | + pytest and its needs |
| 7 | unchanged | unchanged | unchanged; boxes appear in `dist/` |

### Ranges on the card, exact versions on the receipt

Beginners often ask why both files exist. The card states what is *compatible* ("anything from 2.30 up"); the receipt states what was *tested*. An application you deploy should install exactly the receipt, so you commit the lock and use `uv sync --locked` in CI, which fails if the receipt is stale. A library is different: other people's projects install it next to their own ingredients, so its card should keep ranges wide (`>=2.30,<3`) and let their resolver pick. Writing `==1.2.3` in a library forces every user onto that one version and causes conflicts.

### Where the src layout fits

With a **src layout** your code lives in `src/demo/` rather than at the top of the repository. Python cannot import it from the top folder by accident, so your tests only pass if the package is properly installed, the same way a user will get it. That catches files you forgot to include before you publish.

### Shipping to the shelf

You test on TestPyPI first, installing your box into a fresh environment. Then `uv publish` (or `poetry publish`) uploads to PyPI. Instead of keeping a secret upload token, **trusted publishing** lets PyPI recognise your GitHub Actions workflow directly and hand it a short-lived token. Every upload needs a new version number, because PyPI never accepts the same version twice.

### How you will use this

- Starting a new project: `uv init` (or `uv init --lib` for something you will publish), then `uv add` for each library.
- Joining an existing project: look for `uv.lock` (run `uv sync`) or `poetry.lock` (run `poetry install`), and use that tool only.
- Seeing `externally-managed-environment` from pip: you tried to install into the system Python; use a virtual environment or `uv run`.
- Something works for you but not for a teammate: check whether the lock file is committed and up to date.
- Releasing: bump `version`, `uv build`, try TestPyPI, then publish through trusted publishing.

## Core idea

This page continues [[modules-packages]], which explains imports, virtual environments and the basics of `pip`. Here we focus on the project workflow tools and on shipping a package.

### Vocabulary

- A **distribution** (or package, in PyPI language) is the thing you upload and install. There are two kinds: a **wheel** (`.whl`, a ready-to-unpack archive, fast to install) and an **sdist** (source distribution, `.tar.gz`, built on the user's machine when no wheel matches).
- **PyPI** (the Python Package Index) is the public repository that `pip install` talks to. **TestPyPI** is a separate practice server.
- A **build backend** is the program that creates wheels and sdists from your source: `uv_build`, `hatchling`, `setuptools`, `poetry-core`, `flit-core` and others. A **build frontend** (`pip`, `uv build`, `python -m build`) calls the backend. The standard that connects them is PEP 517.
- A **dependency** is another package yours needs. **Direct** dependencies are the ones you list; **transitive** dependencies are the ones they need in turn.
- A **lock file** records the exact version (and hashes) of every direct and transitive dependency that was resolved, so everyone installs the same thing.

### pyproject.toml

`pyproject.toml` (TOML format) has three main tables:

```toml
[build-system]                       # how to build this project
requires = ["uv_build>=0.11,<0.12"]
build-backend = "uv_build"

[project]                            # standard metadata (PEP 621)
name = "demo"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = ["requests>=2.30"]    # runtime dependencies

[dependency-groups]                  # dev-only groups (PEP 735)
dev = ["pytest>=8"]

[tool.ruff]                          # settings for tools live under [tool.<name>]
line-length = 100
```

- `[project]` is the same for every tool. `dependencies` use **version specifiers** such as `>=2.30`, `~=2.30` (compatible release), or `==2.34.2` (exact). Libraries should keep ranges **wide**; applications pin exact versions through the lock file.
- `[project.optional-dependencies]` define **extras** that users opt into (`pip install demo[postgres]`).
- `[project.scripts]` creates command-line commands: `demo = "demo.cli:main"`.
- `[dependency-groups]` (PEP 735) holds development-only dependencies such as test tools. Unlike extras, they are **not published** with the package.

### pip and venv: the baseline

Without any extra tool you can do everything with the standard library and `pip`: `python -m venv .venv` creates an environment, `.venv/bin/pip install ...` installs into it (on Windows, `.venv\Scripts\pip`), and `pip install -e .` makes an **editable install** of your own project, where code changes apply immediately. `pip freeze > requirements.txt` records versions. This works everywhere but gives you no resolver-driven lock file and no one-command workflow, which is why project managers exist.

### uv: the current workflow

**uv** (from Astral, written in Rust) replaces `pip`, `venv`, `pip-tools`, `pipx` and `pyenv` with one fast tool. It is the recommended path for new projects in 2026. The core commands:

| Command | What it does |
| --- | --- |
| `uv init [--lib]` | create a project (`--lib` makes a package with `src/` layout and a build backend) |
| `uv add pkg` / `uv add --dev pkg` | add a dependency to `pyproject.toml`, update the lock, install it |
| `uv remove pkg` | the reverse |
| `uv lock` | resolve dependencies and write `uv.lock` |
| `uv sync` | make `.venv` match the lock file exactly |
| `uv run cmd` | run a command inside the project environment (syncs first, so you never "activate") |
| `uv python install 3.14` | download and manage Python versions; `uv python pin` writes `.python-version` |
| `uv tool install ruff` / `uvx ruff` | install or run command-line tools in isolated environments |
| `uv build` / `uv publish` | build and upload |
| `uv pip install ...` | a drop-in pip interface for legacy workflows |

`uv.lock` is a cross-platform lock file: one file covers Linux, macOS and Windows and every supported Python version in your `requires-python`. Commit it. `uv sync --locked` fails if the lock is out of date (good for CI), and `uv lock --upgrade` moves versions forward. Applications created with `uv init` are not built as packages by default (no `[build-system]`); `uv init --lib` or `--package` adds a build system.

### Poetry

**Poetry** has been the leading all-in-one tool since 2018. Poetry 2.0 (January 2025) adopted the standard `[project]` table, so its `pyproject.toml` looks much like the one above, with `poetry-core` as the build backend. Commands: `poetry new` or `poetry init`, `poetry add`, `poetry add --group dev`, `poetry lock`, `poetry install` (reads `poetry.lock`; `--no-root` skips installing the project itself), `poetry run`, `poetry build`, `poetry publish`, and `poetry env use 3.13`. Since 2.0, `poetry lock` keeps existing locked versions unless you ask for updates (`poetry update`), and `poetry shell` moved to an optional plugin, so prefer `poetry run`.

| | pip + venv | uv | Poetry |
| --- | --- | --- | --- |
| Lock file | none (pip freeze) | `uv.lock` | `poetry.lock` |
| Manages Python versions | no | yes (`uv python`) | no (use `env use`) |
| Speed | baseline | very fast | slower resolver |
| Build and publish | via other tools | built in | built in |
| Best for | quick scripts, simple CI | new projects, most teams | existing Poetry projects |

Pick one tool per project and do not mix their lock files. A **requirements.txt** exported from the lock (`uv export`, `poetry export` plugin) remains useful for platforms that expect it.

```mermaid
flowchart LR
  A["pyproject.toml"] --> B["Resolver"]
  B --> C["Lock file"]
  C --> D["Install into .venv"]
  D --> E["uv run / poetry run"]
  A --> F["Build backend"]
  F --> G["Wheel and sdist"]
  G --> H["Upload to PyPI"]
```

### The src layout

In a **src layout** your package lives in `src/yourpkg/` instead of at the repository root. The benefit: running tests from the repo root cannot accidentally import the uninstalled source folder, so tests exercise the **installed** package, as users will. This catches missing files and wrong imports before release. The alternative **flat layout** (`yourpkg/` next to `pyproject.toml`) is simpler for small apps. See [[modules-packages]] for the folder picture.

### Building and publishing to PyPI

1. Choose a unique **name** (check on pypi.org), set `version`, `description`, `readme`, `license` and `classifiers` in `[project]`.
2. Build: `uv build` (or `poetry build`, or `python -m build`). Output goes to `dist/`: one sdist and one wheel for pure-Python code.
3. Test on **TestPyPI** first, installing from it in a fresh environment.
4. Publish: `uv publish` (or `poetry publish`, or `twine upload dist/*`).
5. Automate with **trusted publishing**: PyPI trusts your GitHub Actions workflow through OpenID Connect, so no long-lived API token is stored in repository secrets. You register the repository and workflow in your PyPI project settings, then the workflow runs `uv publish` (it detects trusted publishing automatically in GitHub Actions) or `pypa/gh-action-pypi-publish`.

Versions follow **PEP 440**, commonly **semantic versioning** (`MAJOR.MINOR.PATCH`). A release is **immutable**: PyPI never lets you re-upload the same version, you can only **yank** it (hide from new resolutions) and publish a new number.

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant GH as GitHub Actions
  participant PyPI as PyPI
  Dev->>GH: push version tag
  GH->>GH: uv build
  GH->>PyPI: request short-lived token (OIDC)
  PyPI-->>GH: token if workflow is trusted
  GH->>PyPI: uv publish dist files
  PyPI-->>Dev: new version is live
```

## Example

### 1. A package described by pyproject.toml (src layout)

Create this tree, then install it in a plain virtual environment with `pip`. This works with only the standard tools.

```text
greeter/
  pyproject.toml
  src/
    greeter/
      __init__.py
      cli.py
```

```toml
# pyproject.toml
[build-system]
requires = ["hatchling"]            # build backend, installed on demand
build-backend = "hatchling.build"

[project]
name = "greeter-demo"               # PyPI name (hyphens ok); the import name is "greeter"
version = "0.1.0"
description = "Tiny demo package"
requires-python = ">=3.10"
dependencies = []

[project.scripts]
greet = "greeter.cli:main"          # creates a "greet" command
```

```python
# src/greeter/__init__.py
def hello(name: str) -> str:
    return f"Hello, {name}!"
```

```python
# src/greeter/cli.py
import sys
from greeter import hello


def main() -> None:
    print(hello(sys.argv[1] if len(sys.argv) > 1 else "world"))
```

```bash
python -m venv .venv                 # isolated environment
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -e .                     # editable install: reads pyproject.toml
greet Ada                            # the console script from [project.scripts]
python -c "import greeter; print(greeter.hello('pip'))"
pip list                             # shows greeter-demo 0.1.0 (editable)
```

Expected output:

```text
Hello, Ada!
Hello, pip!
```

The `pip list` output includes a row such as `greeter-demo 0.1.0 /path/to/greeter/src`. Because of the src layout, `import greeter` works only after installing, which is exactly what you want to test.

### 2. The uv workflow, start to finish

```bash
uv python install 3.14               # download a managed Python (once per machine)
uv init --lib demo                   # new package: src/demo/, pyproject.toml, uv_build backend
cd demo
uv add requests                      # edit pyproject.toml, resolve, write uv.lock, install
uv add --dev pytest                  # goes into [dependency-groups] dev
uv run python -c "import requests; print(requests.__version__)"   # no activation needed
uv tree                              # dependency tree incl. transitive packages
uv build                             # writes dist/*.whl and dist/*.tar.gz
```

Typical output (your version numbers will be newer or older):

```text
Initialized project `demo` at `/tmp/demo`
Resolved 6 packages in 761ms
 + requests==2.34.2
 + urllib3==2.8.0
2.34.2
demo v0.1.0
├── requests v2.34.2
│   ├── certifi v2026.11.20
│   ├── charset-normalizer v3.5.3
│   ├── idna v3.21
│   └── urllib3 v2.8.0
└── pytest v9.2.0 (group: dev)
Successfully built dist/demo-0.1.0.tar.gz
Successfully built dist/demo-0.1.0-py3-none-any.whl
```

After `uv add`, `pyproject.toml` contains the new entries:

```toml
dependencies = [
    "requests>=2.34.2",             # uv records a lower bound; the lock holds the exact version
]

[dependency-groups]
dev = [
    "pytest>=9.2.0",
]
```

A teammate then runs `uv sync` and gets an identical environment from `uv.lock`. In CI use `uv sync --locked` so a stale lock fails the build.

### 3. The Poetry equivalent, and publishing to TestPyPI

```bash
poetry new --src demo-poetry         # creates pyproject.toml and src/demo_poetry/
cd demo-poetry
poetry add requests                  # resolves and writes poetry.lock
poetry add --group dev pytest        # dev-only dependency
poetry install                       # installs from poetry.lock into a managed venv
poetry run python -c "import requests; print('ok')"
poetry build                         # dist/*.whl and dist/*.tar.gz

# Publish to the practice server first, using a TestPyPI API token
poetry config repositories.testpypi https://test.pypi.org/legacy/
poetry publish -r testpypi           # prompts for credentials or uses a configured token
```

The same upload with uv, using a token from the environment (never commit tokens):

```bash
uv build                             # dist/ with sdist and wheel
UV_PUBLISH_TOKEN="pypi-xxxxxxxx" uv publish --publish-url https://test.pypi.org/legacy/
# In GitHub Actions with trusted publishing configured on PyPI, no token is needed:
# uv publish --trusted-publishing always
python -m venv /tmp/check && /tmp/check/bin/pip install -i https://test.pypi.org/simple/ demo
```

Expected result: the package appears at `https://test.pypi.org/project/demo/` and installs into a clean environment. Use a unique project name, since common names are taken.

## Pitfalls

- **Installing into the system Python.** Packages from different projects clash, and modern Linux distributions refuse with an `externally-managed-environment` error (PEP 668). Always use a virtual environment, or let `uv run` or `poetry run` manage one.
- **Not committing the lock file** (or committing it for a library but expecting consumers to use it). Applications should commit `uv.lock` or `poetry.lock` for reproducible deployments; libraries commit it for their own CI, but consumers resolve their own versions, so keep library dependency ranges wide.
- **Mixing tools in one project.** Running `pip install` inside a uv or Poetry environment installs things the lock file does not know about. Use `uv add` or `poetry add`, and if you need pip, use `uv pip` or a separate environment.
- **Overly strict or missing version bounds.** `==1.2.3` in a library breaks other projects that need `1.2.4`; no bounds at all can break on a major release. Use lower bounds and, when justified, an upper bound for the next major version (`>=2.30,<3`).
- **Forgetting that releases are permanent.** PyPI will never accept the same version twice, even after deletion. Test on TestPyPI, bump the version for every upload, and use `yank` rather than hoping to replace files.
- **Leaking tokens.** An API token in a repository or log can be abused. Use trusted publishing, or a project-scoped token stored as a CI secret.
- **Flat layout import surprises.** In a flat layout tests may pass because they import local source, while the built wheel is missing files. Use the src layout and test against an installed build.

> **Note:** Tool versions move quickly (uv ships a new minor release every few weeks and pins its `uv_build` backend range in `[build-system]`). Treat command names as stable but check `uv --version` and the official docs for the flags you rely on.

## Revision questions

<details>
<summary>What goes in `pyproject.toml`, and what are `[build-system]`, `[project]` and `[tool.*]` for?</summary>

`[build-system]` names the build backend and its requirements, so any frontend can build the project. `[project]` holds standard metadata: name, version, `requires-python`, dependencies, scripts and optional extras. `[tool.<name>]` tables hold configuration for individual tools such as Ruff, pytest or mypy. It replaces `setup.py`, `setup.cfg` and most config files.

</details>

<details>
<summary>What is the difference between a lock file and `dependencies` in pyproject.toml?</summary>

`dependencies` lists what your project needs, usually as version ranges. The lock file records the exact resolved versions (with hashes) of those and all their transitive dependencies, so every install is identical. Ranges express compatibility; the lock provides reproducibility. Applications commit the lock to deploy the same set that was tested.

</details>

<details>
<summary>Walk through starting a new project and adding a test dependency with uv.</summary>

`uv init --lib demo` creates the project, `cd demo`, `uv add requests` for a runtime dependency, `uv add --dev pytest` for a development dependency (stored in `[dependency-groups]`), and `uv run pytest` to run tests in the managed environment. `uv.lock` is written automatically and `uv sync` recreates the environment elsewhere.

</details>

<details>
<summary>Why use a src layout?</summary>

With `src/yourpkg/`, the package is not importable from the repository root unless it is installed. Tests therefore run against the installed package, which exposes packaging mistakes (missing files, wrong imports) before users hit them. A flat layout can hide those mistakes because the local source folder is on the import path.

</details>

<details>
<summary>How do you publish a package safely to PyPI?</summary>

Build the sdist and wheel (`uv build`), upload first to TestPyPI and install from it in a clean environment, then publish with `uv publish` or `poetry publish`. Prefer trusted publishing from GitHub Actions (OIDC) so no long-lived token is stored. Remember that versions are immutable: bump the number for each upload.

</details>

<details>
<summary>When would you still choose pip + venv or Poetry over uv?</summary>

pip and venv are enough for small scripts, minimal containers or environments where installing another tool is not possible. Poetry makes sense when an existing project, team workflow or plugin already depends on it, since migrating adds cost for little gain. For new projects uv is usually the faster and more complete choice, and it can also run Python itself (`uv python`).

</details>

## Related

- [[modules-packages]] for imports, `sys.path` and virtual environments
- [[code-quality-tools]] for Ruff, mypy and pre-commit configured in pyproject.toml
- [[testing-pytest]] for the test dependency group
- [[devops/ci-cd-pipelines]] for the CI workflow that builds and publishes
