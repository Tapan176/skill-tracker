---
title: "Data cleaning and wrangling"
summary: "Turning raw, messy data into a trustworthy table: types, duplicates, missing values (and why they are missing), outliers, text and dates, and tidy data principles, with pandas 3.0."
parent: null
order: 40
level: beginner
tags: [cleaning]
updated: 2026-12-06
sources:
  - https://pandas.pydata.org/docs/user_guide/missing_data.html
  - https://pandas.pydata.org/docs/user_guide/text.html
  - https://pandas.pydata.org/docs/user_guide/timeseries.html
  - https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html
  - https://pandas.pydata.org/docs/reference/api/pandas.to_numeric.html
  - https://www.jstatsoft.org/article/view/v059i10
  - https://scikit-learn.org/stable/modules/impute.html
---

## TL;DR

Real data arrives broken: numbers stored as text, the same customer twice, empty cells, impossible ages, three spellings of "London", dates in two formats. **Data wrangling** is the work of turning that into a clean, **tidy** table (one row per observation, one column per variable) that you can trust. Do it as a repeatable script, never by hand, and record every decision, because each choice (drop or fill, cap or keep) changes your results.

## Core idea

### What "clean" means

**Data cleaning** fixes errors in values. **Data wrangling** (or **munging**) is the broader job of reshaping and combining data into the form your analysis needs. In practice they happen together and take a large share of any data project.

Clean data has five properties:

| Property | Question to ask | Typical fix |
| --- | --- | --- |
| Correct **types** | Is `age` numeric? Is `signup_date` a date? | `pd.to_numeric`, `pd.to_datetime`, `astype` |
| **Unique** records | Is any row or entity repeated? | `drop_duplicates`, dedupe on keys |
| **Complete** enough | Which values are missing, and why? | drop, impute, or flag |
| **Valid** values | Are values possible and consistent? | rules, ranges, outlier handling |
| **Consistent** format | "London", "london", " LONDON " | `.str.strip().str.title()`, mapping tables |

### A cleaning pipeline

```mermaid
flowchart TD
  A["Load raw data"] --> B["Inspect: shape, dtypes, head, isna"]
  B --> C["Fix types: numbers, dates, categories"]
  C --> D["Remove duplicates"]
  D --> E["Standardise text and categories"]
  E --> F["Validate ranges and rules"]
  F --> G["Handle missing values"]
  G --> H["Handle outliers"]
  H --> I["Reshape to tidy"]
  I --> J["Assert checks and save"]
  J -.->|new problem found| B
```

The order matters a little: fix types first (you cannot check `age > 120` on text), and handle impossible values before imputing (otherwise you fill gaps using the median of garbage). The dashed arrow is real: cleaning is iterative.

### Types

When pandas reads a CSV it guesses each column's dtype. One bad cell (`"n/a"`, `"12,5"`, `"?"`) turns a whole numeric column into text. Useful tools:

- `pd.read_csv(..., na_values=["?", "-"])` treats extra strings as missing. pandas already treats common markers such as empty cells, `NA`, `n/a`, `NaN` and `null` as missing by default.
- `pd.to_numeric(col, errors="coerce")` converts what it can and turns the rest into `NaN`, so you can count and inspect failures.
- `pd.to_datetime(col, format="%Y-%m-%d", errors="coerce")` parses dates. Always pass an explicit `format` when you know it: it is faster and avoids day/month guessing (`03/04/2026` is 3 April in Europe and March 4 in the US).
- `astype("category")` stores repeated labels efficiently and documents that a column has a fixed set of values.

### Duplicates

An **exact duplicate** is a row identical in every column, usually from a re-run export or a bad join. A **key duplicate** shares an identifier (same `customer_id`) but differs elsewhere, for example two addresses. `df.duplicated()` finds exact ones; `df.duplicated(subset=["customer_id"])` finds key ones. For key duplicates you must decide a rule, such as "keep the most recent record" (`sort_values("updated_at").drop_duplicates("customer_id", keep="last")`).

### Missing values and why they are missing

The right treatment depends on the **missingness mechanism**, a term from statistics:

| Mechanism | Meaning | Example | Safe to drop rows? |
| --- | --- | --- | --- |
| **MCAR** (missing completely at random) | missingness unrelated to anything | a sensor glitch at random times | yes, you only lose data |
| **MAR** (missing at random) | depends on *other observed* columns | older users skip the "income" field more often | dropping biases results; impute using those columns |
| **MNAR** (missing not at random) | depends on the *missing value itself* | high earners refuse to report income | no simple fix; flag it and treat with care |

Options, from simplest to most careful:

1. **Drop rows** (`dropna(subset=[...])`): fine for a few MCAR rows.
2. **Drop the column**: if most of it is missing and it is not essential.
3. **Simple imputation**: fill with a constant, mean, median (robust to outliers) or mode (most frequent, for categories). **Imputation** means filling in estimated values.
4. **Group-wise imputation**: fill with the median of a similar group (same city, same product).
5. **Model-based imputation**: predict the missing value from other columns (scikit-learn's `KNNImputer`, `IterativeImputer`).
6. **Add a missing indicator**: a boolean column `x_was_missing`. Missingness itself is often informative.

If the cleaned data will feed a machine learning model, compute imputation values from the training data only. Otherwise you leak information from the test set; see [[feature-engineering]].

### Outliers

An **outlier** is a value far from the rest. It is either an **error** (age 230, a price typed in cents) or a **genuine extreme** (a billionaire customer). Never delete outliers just because they are big.

- **Rule-based checks** use domain knowledge: age between 0 and 120, quantity not negative, end date after start date. Violations are errors: set to missing or fix.
- **The IQR rule**: the **interquartile range** (IQR) is Q3 minus Q1, the spread of the middle 50% of values. Points below Q1 - 1.5 x IQR or above Q3 + 1.5 x IQR are flagged. This is the same rule a box plot uses for its whiskers.
- **Z-score**: how many standard deviations from the mean. Values with |z| > 3 are flagged. It assumes roughly bell-shaped data and is itself pulled by the outliers, so prefer IQR or a robust version for skewed data.

Then decide: keep, **cap** (also called **winsorise**: clip to a percentile with `clip(upper=...)`), transform (a log scale shrinks big values), or remove with a documented reason.

### Text and dates

Text columns hide many problems: leading/trailing spaces, inconsistent case, typos, different labels for one thing ("UK", "U.K.", "United Kingdom"). pandas' `.str` accessor applies string methods to a whole column: `strip`, `lower`, `title`, `replace`, `contains`, `extract` (regex), `split`. For known variants, a mapping dictionary with `.replace({...})` is clearer than clever regex.

Dates: parse once into `datetime64`, then use the `.dt` accessor (`.dt.year`, `.dt.dayofweek`, `.dt.to_period("M")`). Be explicit about **time zones**: store in UTC (`tz_localize`/`tz_convert`) and convert only for display.

### Tidy data

**Tidy data**, a term popularised by statistician Hadley Wickham, has three rules:

1. Each **variable** is a column.
2. Each **observation** is a row.
3. Each type of observational unit is a table.

Common untidy patterns: values as column headers (`2024`, `2025` columns), several variables packed into one column (`"S1_Lisbon"`), and one variable spread across rows. `melt` fixes the first, `.str.split(expand=True)` the second, `pivot` the third. Tidy tables are what `groupby`, plotting libraries and scikit-learn expect.

## Explained simply

Imagine someone hands you a shoebox of paper receipts to total by month. Before you can add anything you would: unfold crumpled ones (fix types), throw out photocopies (duplicates), decide what to do about receipts with a torn-off amount (missing values), raise an eyebrow at a coffee that cost 4,000 (outlier: probably 4.000 written European-style, or 40.00 misread), and write all shop names the same way (standardise text). Finally you would copy everything into a ledger with the same columns for every receipt (tidy data).

The important part: write down what you did with the torn receipts. If someone else totals the same box and makes different choices, they get a different answer, and both of you need to be able to explain why.

## Example

Run with pandas 3.0 (`pip install pandas`).

### 1. Simple: inspect a messy file

```python
import pandas as pd
from io import StringIO

raw = StringIO("""id,name,signup_date,age,income,city
1, Ana ,2026-01-05,34,52000,lisbon
2,Ben,2026-01-09,n/a,48000,London
3,Cy,2026-02-30,29,,london
4,Dee,2026-02-11,41,61000,LISBON
4,Dee,2026-02-11,41,61000,LISBON
5,Eve,2026-03-01,230,58000,Paris
6,Finn,,38,1200000,paris
""")
df = pd.read_csv(raw)
print(df.dtypes)        # what pandas guessed
print(df.isna().sum())  # missing values per column
```

```text
id               int64
name               str
signup_date        str
age            float64
income         float64
city               str
dtype: object
id             0
name           0
signup_date    1
age            1
income         1
city           0
dtype: int64
```

`"n/a"` was recognised as missing by default, so `age` became `float64` (integers cannot hold `NaN` in NumPy, hence float). `signup_date` is still text. The counts also hide problems: row 4 is duplicated, `2026-02-30` is not a real date, and age 230 is impossible.

### 2. Typical: fix types, duplicates, text and outliers

```python
import numpy as np   # continue from example 1 (re-create df first)

n_before = len(df)
df = df.drop_duplicates()                       # exact duplicate rows
print("duplicates removed:", n_before - len(df))

df["name"] = df["name"].str.strip()             # " Ana " -> "Ana"
df["city"] = df["city"].str.strip().str.title() # lisbon / LISBON -> Lisbon
df["age"] = pd.to_numeric(df["age"], errors="coerce")
df["signup_date"] = pd.to_datetime(df["signup_date"], format="%Y-%m-%d",
                                   errors="coerce")  # 2026-02-30 -> NaT

# Rule-based: impossible ages become missing (between() is inclusive)
df.loc[~df["age"].between(0, 120), "age"] = np.nan

# Statistical: flag (do not delete) incomes above the IQR fence
q1, q3 = df["income"].quantile([0.25, 0.75])
upper = q3 + 1.5 * (q3 - q1)
df["income_outlier"] = df["income"] > upper
print(df)
print(df.isna().sum())
```

```text
duplicates removed: 1
   id  name signup_date   age     income    city  income_outlier
0   1   Ana  2026-01-05  34.0    52000.0  Lisbon           False
1   2   Ben  2026-01-09   NaN    48000.0  London           False
2   3    Cy         NaT  29.0        NaN  London           False
3   4   Dee  2026-02-11  41.0    61000.0  Lisbon           False
5   5   Eve  2026-03-01   NaN    58000.0   Paris           False
6   6  Finn         NaT  38.0  1200000.0   Paris            True
id                0
name              0
signup_date       2
age               2
income            1
city              0
income_outlier    0
dtype: int64
```

Missing counts went *up*: that is good. Hidden problems (an impossible date, an impossible age) are now visible as `NaT`/`NaN` instead of looking like valid data. Finn's 1.2M income is flagged for a human to check, not deleted. Note the `NaN` in Ben's age stays out of the `between` check because comparisons with `NaN` are false, and `~False` sets it to `NaN` again, which is harmless.

### 3. Real-world: make a report tidy and impute by group

A spreadsheet export with one column per year and store and city glued together.

```python
import pandas as pd
import numpy as np

wide = pd.DataFrame({
    "store_city": ["S1_Lisbon", "S2_Porto", "S3_Lisbon"],
    "2024": [120.0, np.nan, 95.0],
    "2025": [135.0, 80.0, np.nan],
})

# Rule: values as headers -> melt them into a "year" column
tidy = wide.melt(id_vars="store_city", var_name="year", value_name="sales")
# Rule: two variables in one column -> split into two
tidy[["store", "city"]] = tidy["store_city"].str.split("_", expand=True)
tidy = tidy.drop(columns="store_city")
tidy["year"] = tidy["year"].astype(int)          # headers were strings

# Flag first, then fill with the median sales of the same city
tidy["sales_was_missing"] = tidy["sales"].isna()
city_median = tidy.groupby("city")["sales"].transform("median")
tidy["sales"] = tidy["sales"].fillna(city_median)
print(tidy[["store", "city", "year", "sales", "sales_was_missing"]]
      .sort_values(["store", "year"]))
```

```text
  store    city  year  sales  sales_was_missing
0    S1  Lisbon  2024  120.0              False
3    S1  Lisbon  2025  135.0              False
1    S2   Porto  2024   80.0               True
4    S2   Porto  2025   80.0              False
2    S3  Lisbon  2024   95.0              False
5    S3  Lisbon  2025  120.0               True
```

Lisbon's median of the known values (95, 120, 135) is 120, so S3's missing 2025 becomes 120. Porto has only one known value, so the "median" is just that value: a weak estimate, which is exactly why the flag column is worth keeping. In a real project you would end the script with assertions such as `assert tidy["sales"].notna().all()` and `assert tidy.duplicated(["store", "year"]).sum() == 0` so that a future data change fails loudly instead of silently.

## Pitfalls

- **Cleaning by hand in Excel.** Edits are invisible and unrepeatable. Put every step in a script or notebook that runs top to bottom on the raw file, and never overwrite the raw file.
- **Filling everything with 0 or the mean.** Zero is a real value (zero income is not unknown income), and the mean is dragged by outliers. Choose per column, prefer the median for skewed numbers, and add a missing-indicator column.
- **Dropping rows with any missing value.** `df.dropna()` with no arguments can discard most of a wide dataset and bias it if data is not MCAR. Use `subset=` for the columns that truly matter and report how many rows you lost.
- **Deleting outliers automatically.** The extreme customers may be the most important ones. Separate errors (fix or set missing) from genuine extremes (keep, cap or transform) and document the rule.
- **Ambiguous date parsing.** Without `format=`, `01/02/2026` might become January or February depending on the parser. Pass an explicit format and check a few parsed values by eye.
- **Imputing before splitting train and test.** Medians computed on all data leak test information into training. Fit imputers on training data only, ideally inside a scikit-learn pipeline.
- **Silent type coercion.** `errors="coerce"` hides how many values failed. Count `NaN`s before and after, and look at the rows that failed to convert.
- **Fixing symptoms, not sources.** If the same export always has broken dates, report it upstream. Cleaning code should be a safety net, not a permanent patch.

> **Note:** Make problems visible before you fix them. Converting garbage to explicit missing values (`NaN`, `NaT`) and flagging suspicious rows is better than any clever fill, because you can then count, inspect and justify every choice.

## Revision questions

<details>
<summary>What are the three rules of tidy data?</summary>

Each variable forms a column, each observation forms a row, and each type of observational unit forms its own table.

</details>

<details>
<summary>Why does the reason data is missing (MCAR, MAR, MNAR) matter?</summary>

It decides whether dropping or simple filling is safe. If data is MCAR, dropping just loses information; if it is MAR or MNAR, dropping or mean-filling biases results because the missing rows differ systematically from the rest.

</details>

<details>
<summary>Why might the median be a better fill value than the mean for income?</summary>

Income is usually right-skewed with a few huge values. The mean is pulled up by those extremes; the median is the middle value and is not affected by them, so it better represents a typical row.

</details>

<details>
<summary>What would happen if you ran `pd.to_numeric(df["age"])` without `errors="coerce"` on a column containing "unknown"?</summary>

It raises a `ValueError` because "unknown" cannot be parsed. With `errors="coerce"` the value becomes `NaN` instead, which you should then count and investigate.

</details>

<details>
<summary>An income column has one value of 1,200,000 among values around 50,000. How do you decide what to do?</summary>

First check if it is an error (wrong unit, extra zeros, test account) using domain knowledge or the source system. If it is an error, fix it or set it to missing. If it is genuine, keep it, and consider capping or a log transform for models that are sensitive to extremes. Document the decision either way.

</details>

<details>
<summary>Practical: write pandas code that keeps only the latest record per `customer_id`, using an `updated_at` column.</summary>

```python
latest = (df.sort_values("updated_at")
            .drop_duplicates(subset="customer_id", keep="last"))
```

</details>

## Related

- [[pandas-dataframes]]
- [[eda]]
- [[feature-engineering]]
- [[descriptive-statistics]]
- [[sql-for-data-science]]
