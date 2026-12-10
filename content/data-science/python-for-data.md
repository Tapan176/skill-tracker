---
title: "Python tooling for data"
summary: "The Python data stack and how to set it up: virtual environments with venv or uv (and when conda helps), Jupyter notebooks versus scripts, and the roles of NumPy, pandas, Matplotlib, seaborn, scikit-learn and Polars, with a reproducible first project."
parent: null
order: 30
level: beginner
tags: [python, tooling]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/venv.html
  - https://docs.astral.sh/uv/
  - https://jupyterlab.readthedocs.io/en/stable/
  - https://numpy.org/doc/stable/
  - https://pandas.pydata.org/docs/
  - https://pandas.pydata.org/docs/whatsnew/v3.0.0.html
  - https://matplotlib.org/stable/users/index.html
  - https://scikit-learn.org/stable/
---

## TL;DR

Python is the default language for data science because of its libraries: **NumPy** for fast numeric arrays, **pandas** for tables, **Matplotlib** and **seaborn** for charts, and **scikit-learn** for machine learning. Install them inside a per-project **virtual environment** (with `venv` + `pip`, or the faster `uv`) so projects do not break each other, and pin versions so results are reproducible. Use **Jupyter** notebooks for exploring and explaining, and move code into `.py` scripts or modules once it needs to be reused, tested or scheduled.

## Explained simply

### The problem, before any jargon

Plain Python can add numbers and read files, but it is not built for data work. Summing a million numbers in a Python loop is slow, there is no built-in table type with named columns, and there is no way to draw a chart. Data scientists solve this by installing **libraries**: bundles of code other people wrote, whose heavy lifting runs in fast compiled languages like C or Rust. You write a short, readable line of Python; the library does the crunching.

Libraries bring a second problem. Project A was written last year against an older version of a library. Project B needs the newest version, which changed some behaviour. If both projects share one Python installation, upgrading for B quietly breaks A. And a colleague who installs "the latest everything" next month may get different results from yours. Most of the setup in this topic exists to stop that from happening.

### The picture to keep in your head

Think of Python as a kitchen.

- Bare Python is a kitchen with a stove and a sink. The libraries are appliances you bring in:
  - **NumPy** is a powerful food processor for numbers. Its core object is the **array**: a grid of numbers of one type that can be processed all at once instead of one by one.
  - **pandas** is a set of labelled containers. Its **DataFrame** is a table with named columns and a row label (the **index**); a single column is a **Series**.
  - **Matplotlib** is the plating station where you make charts; **seaborn** is a pre-set plating style on top of it for common statistical charts.
  - **scikit-learn** is a set of recipe machines that learn patterns from examples (machine learning).
- A **virtual environment** is a separate kitchen for each project, with its own Python and its own appliances. One project's old blender cannot clash with another's new one.
- A **package** is an installable library, fetched from **PyPI** (the Python Package Index). A **dependency** is a package your project needs.
- A **lock file** is the shopping list with exact brands and sizes. It records the precise version of every package, so anyone can rebuild an identical kitchen later. Being able to do that is called **reproducibility**.
- A **Jupyter notebook** is the cook's scratch notebook: try a step, taste, write a note, try the next. Each block is a **cell**, and all cells run against one live Python process called the **kernel**. A **script** (a `.py` file) is the final printed recipe, followed from top to bottom the same way every time.

### Step by step: two projects that need different pandas

You have an old project, `report-2025`, that was written for pandas 2.3, and a new one, `coffee-sales`, that should use pandas 3.0. Here is what happens, with and without environments.

**Without environments:**

1. You run `pip install pandas==2.3` for the old project. Python's one shared installation now has pandas 2.3.
2. Later you start the new project and run `pip install pandas` (latest). The shared installation is upgraded to 3.0.
3. You reopen `report-2025`. A line like `df["price"][df.qty == 0] = 0` used to change the table. Under pandas 3.0 it silently does nothing to `df` and only prints a warning. The old report now shows wrong numbers.

**With environments:**

1. In `report-2025/`, run `python3 -m venv .venv`. This creates a folder `.venv` with a private copy of Python.
2. Run `source .venv/bin/activate`. Your prompt now shows `(.venv)`, meaning `pip` installs go into this folder only.
3. Run `python -m pip install pandas==2.3`, then `python -m pip freeze > requirements.txt`. The file now lists exact versions.
4. In `coffee-sales/`, with uv instead: `uv init`, then `uv add pandas numpy matplotlib`. uv creates its own `.venv` and writes `uv.lock`.
5. Check each project:

| Project | Tool | Environment | pandas | Pinned in |
| --- | --- | --- | --- | --- |
| report-2025 | venv + pip | report-2025/.venv | 2.3 | requirements.txt |
| coffee-sales | uv | coffee-sales/.venv | 3.0 | uv.lock |

6. A teammate clones `coffee-sales` and runs `uv sync`. They get exactly the versions in `uv.lock`, not whatever is newest that day. For the old project they would run `pip install -r requirements.txt`.

Both projects now work side by side, and each can be deleted and rebuilt with one command.

### Three ways to make an environment

- **`venv` + `pip`**: built into Python, always available. Fine for learning and small projects.
- **uv**: a very fast tool that creates the environment, installs packages, manages Python versions and writes a lock file for you. A good default for new projects.
- **conda** (usually installed via Miniforge): has its own package repository (conda-forge) and can install non-Python pieces, such as geospatial or GPU libraries, that are painful with pip. Avoid mixing pip and conda installs of the same package in one environment.

### Notebook or script?

Notebooks shine when you are exploring: you load a file, look at the first rows, draw a quick chart, and the output sits right under the code. Their weakness is **hidden state**. If you run cell 5, then edit and rerun cell 2, the kernel still remembers variables from the old cell 2. The notebook works for you and fails for anyone running it from the top. The fix is **Restart Kernel and Run All** before sharing.

Scripts run top to bottom every time, work well with git, and can be tested and scheduled. A healthy habit: explore in a notebook, then move code that has settled down into functions in a `.py` file that the notebook imports.

### How the libraries pass data along

In a typical first analysis, NumPy generates or holds raw numbers, pandas wraps them into a table with dates and labels so you can group by region and month, Matplotlib draws the result, and scikit-learn fits a model to it. They all share the same underlying array format, so handing data from one to the next is cheap. You rarely write a loop over rows: you operate on whole columns at once (for example `sales["revenue"] = sales["units"] * sales["price"]`), which is called **vectorised** code and is far faster.

### How you will use this

- Starting any new project: create a fresh environment first (`uv init` or `python3 -m venv .venv`), before installing anything.
- After installing or upgrading packages: make sure `uv.lock` or a pinned `requirements.txt` is updated and committed.
- Seeing "it works on my machine" problems: compare library versions first.
- Before sending a notebook to someone: restart the kernel and run all cells.
- Keep original data files in a read-only `data/raw/` folder, and keep large data and secrets out of git.

## Core idea

### Why Python for data?

Python itself is a slow-ish, easy-to-read general-purpose language ([[python/python-basics]]). Its strength for data is the **ecosystem**: libraries whose heavy lifting runs in compiled C, C++, Fortran or Rust code. You write short, readable Python; the library does the number crunching at near-C speed. The same language then carries you from a quick analysis to a web API or a scheduled pipeline.

### The core stack

```mermaid
flowchart TD
  PY[Python interpreter] --> NP["NumPy: n-dimensional arrays"]
  NP --> PD["pandas: labelled tables"]
  NP --> SK["scikit-learn: classic ML"]
  NP --> MPL["Matplotlib: plotting"]
  PD --> SNS["seaborn: statistical charts"]
  MPL --> SNS
  PD --> SK
  NB["Jupyter: interactive notebooks"] -.-> PY
```

| Library | What it gives you | Typical first use |
| --- | --- | --- |
| **NumPy** | The `ndarray`: fast, fixed-type, n-dimensional arrays and vectorised maths | Numeric computation, linear algebra, random numbers ([[numpy-arrays]]) |
| **pandas** | `DataFrame` (a table with named columns and a row index) and `Series` (one column) | Loading CSV/Excel/SQL, cleaning, grouping, joining, time series ([[pandas-dataframes]]) |
| **Matplotlib** | Low-level, fully controllable plotting | Any chart; the foundation others build on |
| **seaborn** | High-level statistical charts on top of Matplotlib | Distributions, box plots, scatter plots by group ([[data-visualization]]) |
| **scikit-learn** | Consistent `fit` / `predict` API for classic ML, preprocessing and evaluation | Regression, classification, clustering ([[scikit-learn]]) |
| **SciPy** | Scientific algorithms: statistics, optimisation, sparse matrices | Statistical tests, distributions |
| **Polars** | A fast DataFrame library written in Rust with a lazy query engine | Larger-than-comfortable data on one machine |
| **Jupyter** (JupyterLab, Notebook) | Browser-based notebooks mixing code, output, charts and text | Exploration, teaching, reports |

All of these share NumPy-style arrays (or the Apache Arrow memory format), so data moves between them cheaply.

A note on **pandas 3.0** (released in early 2026): **Copy-on-Write** is now always on, so a selection like `df[df.x > 0]` behaves as an independent copy and the old `SettingWithCopyWarning` is gone; text columns default to a dedicated string dtype shown as `str` instead of `object`; and datetimes are no longer forced to nanosecond resolution. Most pandas 2 code still runs, but chained assignment such as `df["a"][0] = 1` no longer modifies `df`.

### Environments: why and how

A **package** is installable code (such as `pandas`); a **dependency** is a package your project needs. Different projects need different versions, and installing everything into the system Python eventually breaks something. A **virtual environment** is a self-contained folder with its own Python and its own installed packages, one per project.

```mermaid
flowchart LR
  SYS[System Python] --> V1[".venv of project A: pandas 2.3"]
  SYS --> V2[".venv of project B: pandas 3.0"]
  V1 --> L1["requirements.txt or uv.lock"]
  V2 --> L2["requirements.txt or uv.lock"]
```

Three common tools:

| Tool | What it is | When to choose it |
| --- | --- | --- |
| `venv` + `pip` | Built into Python. `venv` creates the environment; `pip` installs packages from **PyPI** (the Python Package Index) | Always available; fine for learning and small projects |
| **uv** | A very fast package and project manager from Astral, written in Rust. Manages Python versions, environments and a **lock file** | New projects where you want speed and reproducibility with little ceremony |
| **conda** (via Miniforge) | A cross-language package manager with its own repository (conda-forge) | When you need non-Python binaries (for example GDAL, CUDA toolkits) that are painful to install with pip |

A **lock file** (`uv.lock`, or a pinned `requirements.txt`) records the exact version of every package, so a teammate or a server can recreate the same environment months later. **Reproducibility** (someone else can rerun your analysis and get the same results) is a core professional habit.

### Notebooks versus scripts

A **notebook** (`.ipynb` file) is a sequence of **cells**. Each cell runs code against a live Python process called the **kernel**, and shows its output (numbers, tables, charts) right below.

| | Notebook | Script or module (`.py`) |
| --- | --- | --- |
| Best for | Exploring data, explaining results, teaching | Reusable functions, pipelines, scheduled jobs, tests |
| Strength | Instant feedback, charts inline, narrative text | Runs top to bottom the same way every time; works with git, linters, pytest |
| Weakness | Hidden state when cells run out of order; messy diffs in git | Less interactive |

A healthy workflow: explore in a notebook, then move stable logic into functions in a `.py` module that the notebook imports. Before sharing a notebook, use **Restart Kernel and Run All** to prove it runs from top to bottom. Editors such as VS Code and PyCharm can run notebooks and also run `# %%` cells inside plain `.py` files, which gives notebook-style interaction with script-style files.

### A sensible project layout

```text
coffee-sales/
├── pyproject.toml        # project metadata and dependencies (uv or modern pip)
├── uv.lock               # exact pinned versions (uv) - or requirements.txt
├── data/
│   ├── raw/              # original files, never edited by hand
│   └── processed/        # outputs of your cleaning code
├── notebooks/            # exploration: 01-explore.ipynb, 02-model.ipynb
├── src/coffee_sales/     # reusable functions imported by notebooks and scripts
└── reports/figures/      # saved charts
```

Treat raw data as read-only and regenerate everything else with code. Keep large data and secrets (API keys, passwords) out of git.

## Example

### 1. Create a reproducible environment

Two ways to set up the same project. Pick one. Commands are for macOS and Linux; on Windows, activate with `.venv\Scripts\activate`.

```bash
# Option A: built-in venv + pip (needs Python 3.11 or newer installed)
mkdir coffee-sales && cd coffee-sales
python3 -m venv .venv                 # create the environment in a folder called .venv
source .venv/bin/activate             # use it in this shell (prompt shows "(.venv)")
python -m pip install numpy pandas matplotlib seaborn scikit-learn jupyterlab
python -m pip freeze > requirements.txt   # pin exact versions for reproducibility

# Option B: uv (install it once from https://docs.astral.sh/uv/)
uv init coffee-sales && cd coffee-sales   # creates pyproject.toml and a sample main.py
uv add numpy pandas matplotlib seaborn scikit-learn jupyterlab   # installs and writes uv.lock
uv run jupyter lab                        # runs inside the project environment, no activation needed

# Either way, check what you got
python -c "import numpy, pandas; print('numpy', numpy.__version__, '| pandas', pandas.__version__)"
```

```text
numpy 2.x.y | pandas 3.0.z
```

The exact version numbers depend on the day you install; the point is that `requirements.txt` or `uv.lock` now records them. A teammate recreates the environment with `pip install -r requirements.txt` or `uv sync`.

### 2. NumPy and pandas together: build, clean and aggregate a table

Simulate six months of daily sales, compute revenue without a loop, and summarise revenue per region per month.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)                                    # reproducible random numbers
dates = pd.date_range("2026-01-01", periods=180, freq="D")        # 180 consecutive days
sales = pd.DataFrame({
    "date": dates,
    "region": rng.choice(["North", "South", "West"], size=180),
    "units": rng.poisson(lam=40, size=180),                       # daily units sold
    "price": rng.choice([9.99, 12.49], size=180),
})
sales["revenue"] = sales["units"] * sales["price"]                # vectorised: whole columns at once

print(sales.head(3))
print(sales.dtypes)

monthly = (
    sales
    .set_index("date")
    .groupby("region")
    .resample("MS")["revenue"]          # "MS" = group by calendar month, labelled by month start
    .sum()
    .unstack("region")                   # turn regions from rows into columns
    .round(0)
)
print(monthly.head(3))
monthly.to_csv("monthly_revenue.csv")    # hand-off file for the plotting step
```

```text
        date region  units  price  revenue
0 2026-01-01   West     51   9.99   509.49
1 2026-01-02  South     49   9.99   489.51
2 2026-01-03  South     40   9.99   399.60
date       datetime64[us]
region                str
units               int64
price             float64
revenue           float64
dtype: object
region       North   South    West
date                              
2026-01-01  4089.0  4573.0  5920.0
2026-02-01  5021.0  4241.0  3824.0
2026-03-01  2120.0  6109.0  5465.0
```

NumPy generated the raw numbers; pandas gave them labels, dates and grouping. With pandas 2.x the dtypes show `datetime64[ns]` and `object` instead of `datetime64[us]` and `str`; the values are the same.

### 3. Plot and report with Matplotlib

Read the hand-off file, draw a line chart and save it as a PNG, as you would for a report.

```python
import pandas as pd
import matplotlib.pyplot as plt

monthly = pd.read_csv("monthly_revenue.csv", index_col="date", parse_dates=True)

fig, ax = plt.subplots(figsize=(8, 4))         # one figure with one set of axes
monthly.plot(ax=ax, marker="o")                # pandas draws one line per column using Matplotlib
ax.set_title("Monthly revenue by region, H1 2026")
ax.set_xlabel("")
ax.set_ylabel("Revenue (EUR)")
ax.grid(alpha=0.3)                             # light grid helps reading values
fig.tight_layout()                             # avoid clipped labels
fig.savefig("monthly_revenue.png", dpi=150)    # works without a screen, e.g. on a server

print(monthly.shape)
print(monthly.sum().sort_values(ascending=False))
```

```text
(6, 3)
West     30934.0
South    27824.0
North    23502.0
dtype: float64
```

The script also writes `monthly_revenue.png` with three lines, one per region. In Jupyter the chart appears inline below the cell without `savefig`. Using the explicit `fig, ax` style (rather than calling `plt.title()` and friends) scales better to multi-panel figures.

## Pitfalls

- **Installing into the system Python.** `pip install` without an active environment can break OS tools or other projects, and many Linux distributions now block it outright. Always create a `.venv` (or use `uv`) per project.
- **"It works on my machine".** Without pinned versions, a colleague installs newer libraries and gets different results or errors. Commit `uv.lock` or a pinned `requirements.txt`.
- **Out-of-order notebook cells.** A variable defined in a cell you later deleted still lives in the kernel, so the notebook works for you and fails for everyone else. Restart and run all before sharing or committing.
- **Mixing pip and conda carelessly.** Installing the same package with both into one conda environment can produce broken combinations. If you use conda, install as much as possible from conda-forge, then pip for the rest.
- **Looping over rows.** `for i, row in df.iterrows()` is orders of magnitude slower than column operations. Think in whole columns ([[numpy-arrays]]).
- **Relying on old pandas habits after upgrading to 3.0.** Chained assignment (`df["col"][mask] = value`) no longer changes `df` under Copy-on-Write; pandas only prints a `ChainedAssignmentError` warning, which is easy to miss in a long log. Use `df.loc[mask, "col"] = value`.
- **Committing data and secrets.** Large CSVs bloat the repository and API keys leak. Add `data/` and `.env` to `.gitignore`; load secrets from environment variables.

> **Note:** One project, one environment, one lock file. If you can delete the environment and rebuild it with a single command (`uv sync` or `pip install -r requirements.txt`), your work is reproducible.

## Revision questions

<details>
<summary>What problem does a virtual environment solve?</summary>

It isolates a project's Python packages from the system and from other projects, so each project can use the versions it needs without conflicts, and the environment can be deleted and recreated safely.

</details>

<details>
<summary>Name the core data libraries and what each one is for.</summary>

NumPy for fast n-dimensional numeric arrays and vectorised maths; pandas for labelled tables (DataFrames) and data cleaning; Matplotlib for plotting, with seaborn for high-level statistical charts; scikit-learn for classic machine learning; SciPy for scientific algorithms and statistics; Jupyter for interactive notebooks.

</details>

<details>
<summary>When should code move from a notebook into a .py module?</summary>

When it needs to be reused across notebooks, tested, reviewed in git, scheduled or run in production. Notebooks are best for exploration and explanation; modules give reproducible, testable, version-controlled code that notebooks can import.

</details>

<details>
<summary>What would happen if a teammate cloned your project and ran it without your lock file or requirements.txt?</summary>

They would install whatever library versions are newest that day. Behaviour may differ (for example pandas 3.0's Copy-on-Write and string dtype changes), causing errors or silently different results. A lock file pins exact versions so the environment can be reproduced.

</details>

<details>
<summary>Why is pandas 3.0 code like df["price"][df.qty == 0] = 0 a bug, and how do you fix it?</summary>

It is chained assignment: the first indexing step returns a new object under Copy-on-Write, and the assignment modifies that temporary copy, not `df`. Use a single `loc` call: `df.loc[df.qty == 0, "price"] = 0`.

</details>

<details>
<summary>Practical: extend Example 2 to also print the region with the highest average units per day.</summary>

```python
print(sales.groupby("region")["units"].mean().idxmax())
```

`groupby(...).mean()` gives one average per region and `idxmax()` returns the label of the largest.

</details>

## Related

- [[numpy-arrays]]
- [[pandas-dataframes]]
- [[data-visualization]]
- [[scikit-learn]]
- [[what-is-data-science]]
- [[python/modules-packages]]
