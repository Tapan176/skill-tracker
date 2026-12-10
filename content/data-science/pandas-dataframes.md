---
title: "pandas DataFrames"
summary: "Series and DataFrames from the ground up: building, selecting with loc and iloc, filtering, groupby, merges and reshaping with pivot and melt, as of pandas 3.0."
parent: python-for-data
order: 20
level: beginner
tags: [pandas]
updated: 2026-12-09
sources:
  - https://pandas.pydata.org/docs/user_guide/index.html
  - https://pandas.pydata.org/docs/user_guide/10min.html
  - https://pandas.pydata.org/docs/user_guide/indexing.html
  - https://pandas.pydata.org/docs/user_guide/groupby.html
  - https://pandas.pydata.org/docs/user_guide/merging.html
  - https://pandas.pydata.org/docs/user_guide/reshaping.html
  - https://pandas.pydata.org/docs/user_guide/copy_on_write.html
  - https://pandas.pydata.org/docs/whatsnew/v3.0.0.html
---

## TL;DR

pandas is the Python library for working with tables. A **Series** is one labelled column; a **DataFrame** is a table made of Series that share the same row labels. You select data with `loc` (by label) and `iloc` (by position), filter with boolean masks, summarise with `groupby`, combine tables with `merge`, and change the table's shape with `pivot_table` and `melt`. Think in whole columns, not loops.

## Explained simply

### The problem, before any jargon

Most data you will meet is a table: orders, customers, sensor readings, survey answers. In plain Python you would store it as a list of dictionaries and write a `for` loop for every question: "total sales per region" is a loop with a running total per key, "orders over 100" is a loop with an `if`, "attach each customer's name to their order" is a loop inside a loop. That is slow to write, easy to get wrong, and slow to run on a million rows.

**pandas** is a Python library that gives you a table object with those operations built in. You describe the result you want for a whole column ("price times quantity", "sum the amount per region") and pandas runs the loop for you in fast compiled code.

### The picture to keep in your head

Think of a well-kept spreadsheet with two strict house rules.

- Each column holds one kind of thing: all numbers, all dates or all text. In pandas a single labelled column is a **Series**, and the kind of value it holds is its **dtype** (data type), such as `int64` for whole numbers, `float64` for decimals, `str` for text or `datetime64` for dates.
- Every row has a name tag in the left margin. The set of name tags is the **index**. Often the tags are just 0, 1, 2, 3, but they can be dates, product names or customer IDs.
- The whole sheet, made of Series that share the same name tags, is a **DataFrame**.

Two ways to point at a row follow from this picture. **`loc`** means "find the row whose name tag is X" (selection by **label**). **`iloc`** means "go to the row at position N counting from the top, starting at 0", whatever its tag says (selection by **position**). On a fresh table the tags and positions happen to match, which is why beginners mix them up. After sorting or filtering they no longer match.

The name tags matter for one more reason. When you combine two Series, pandas lines up the values by tag, not by position. This is called **alignment**, and it explains most "where did these empty values come from?" surprises.

### Step by step: a small sales table

Start with four fruits:

```python
import pandas as pd
df = pd.DataFrame({
    "fruit": ["apple", "banana", "cherry", "date"],
    "price": [3.5, 1.2, 4.0, 6.1],
    "qty": [10, 25, 7, 3],
})
```

1. **Add a column for the whole table at once.** `df["revenue"] = df["price"] * df["qty"]` multiplies row by row with no loop. This style, working on entire columns, is called **vectorisation**.

| index | fruit | price | qty | revenue |
| --- | --- | --- | --- | --- |
| 0 | apple | 3.5 | 10 | 35.0 |
| 1 | banana | 1.2 | 25 | 30.0 |
| 2 | cherry | 4.0 | 7 | 28.0 |
| 3 | date | 6.1 | 3 | 18.3 |

2. **Build a filter.** `df["revenue"] > 30` produces one True/False per row: True, False, False, False. A column of True/False values like this is a **boolean mask**. Banana is exactly 30.0, so it is not greater than 30.
3. **Apply the filter.** `df.loc[df["revenue"] > 30, ["fruit", "revenue"]]` keeps the rows where the mask is True and only the two named columns. Result: one row, apple with 35.0.
4. **Compare `loc` and `iloc` slices.** `df.loc[0:2]` returns three rows (tags 0, 1 and 2), because `loc` includes the end label. `df.iloc[0:2]` returns two rows (positions 0 and 1), because `iloc` follows normal Python slicing and excludes the end.

### Summaries per group: split, apply, combine

Now take six orders:

| customer | region | amount |
| --- | --- | --- |
| ana | north | 120.0 |
| ben | south | 80.0 |
| ana | north | 45.5 |
| cy | south | 200.0 |
| ben | south | 60.0 |
| ana | north | 30.0 |

`orders.groupby("region")["amount"].sum()` works in three moves:

1. **Split** the rows into piles by region: north gets 120.0, 45.5 and 30.0; south gets 80.0, 200.0 and 60.0.
2. **Apply** the sum to each pile: north 195.5, south 340.0.
3. **Combine** the answers into a new, smaller table with one row per region.

Sometimes you want the group answer written back onto every original row instead, for example "what share of this customer's total is this order?" That is `transform`: `orders.groupby("customer")["amount"].transform("sum")` gives 195.5 on each of ana's three rows, 140.0 on ben's two and 200.0 on cy's one. Dividing `amount` by it gives ana's first order a share of 120 / 195.5 ≈ 0.61. The rule of thumb: `agg` shrinks to one row per group, `transform` keeps the original number of rows.

### Joining and reshaping

- **`merge`** does what you would do by hand with two sheets: for each order, find the customer card with the same customer number and copy the name across. The shared column is the **key**. A **left** join keeps every order even when no customer card matches; those rows get `NaN`, pandas' marker for a missing value. An **inner** join keeps only orders that found a match.
- **`concat`** just stacks tables on top of each other without matching anything.
- **`pivot_table`** rotates a long list (one row per month and segment) into a grid (months down the side, segments across the top). **`melt`** rotates it back.

### A note on pandas 3.0

As of pandas 3.0 (released in early 2026), any selection behaves like a copy, so editing it never silently changes the original table (this is called **Copy-on-Write**), and text columns get a real `str` dtype instead of the old `object`. Older tutorials full of `.copy()` calls and `SettingWithCopyWarning` were working around behaviour that no longer exists. To change the original, assign through one `loc` call on it: `df.loc[df["qty"] > 5, "price"] = 0`.

### How you will use this

- Right after loading a file, check `df.shape` and `df.dtypes`. A number column that shows as `str` usually hides a stray "n/a".
- Use `loc` with labels and masks, `iloc` only for positions.
- Combine conditions with `&`, `|` and `~`, with each condition in parentheses; Python's `and` and `or` do not work on columns.
- Reach for `groupby` whenever a question contains "per" or "for each".
- After every `merge`, compare row counts before and after and count `NaN`s in the joined columns.
- If you are writing a `for` loop over rows, look for a column-wide method first.

## Core idea

### The two building blocks

A **Series** is a one-dimensional array of values with an **index**: a set of labels, one per value. The index is what makes pandas different from a plain list or a NumPy array. When you add two Series, pandas lines up values by label, not by position. This is called **alignment**.

A **DataFrame** is a two-dimensional table. Every column is a Series, and all columns share one row index. Each column has a single **dtype** (data type), such as `int64`, `float64`, `bool`, `datetime64[ns]` or `str`. Different columns can have different dtypes.

```mermaid
classDiagram
  class DataFrame {
    index : row labels
    columns : column labels
    dtypes : one per column
    loc()
    iloc()
    groupby()
    merge()
  }
  class Series {
    index : row labels
    name : column name
    dtype : one type
    values : array
  }
  class Index {
    labels
    is_unique
  }
  DataFrame "1" o-- "many" Series : columns
  DataFrame --> Index : rows
  Series --> Index : shares
```

Under the hood each column is backed by an array (NumPy, or Apache Arrow for some types). That is why column-wide operations are fast: `df["price"] * df["qty"]` runs as one compiled loop. Writing your own Python `for` loop over rows is usually 10 to 100 times slower. Doing work on whole columns at once is called **vectorisation**.

### What changed in pandas 3.0

pandas 3.0 (released in early 2026) made two changes that matter to beginners:

| Change | What it means for you |
| --- | --- |
| **Copy-on-Write** is always on | Any selection behaves like a copy. Changing it never silently changes the original. The old `SettingWithCopyWarning` is gone. To change the original, assign through `df.loc[...] = ...` on the original. |
| Default **string dtype** `str` | Text columns are now a real string dtype (backed by PyArrow when installed) instead of the generic `object`. Missing text is `NaN`. |

If you read older tutorials you will see `dtype: object` for text and lots of `.copy()` calls to avoid warnings. Both are now mostly unnecessary.

### Selecting data

There are four ways to pick data, and mixing them up is the most common beginner confusion.

| Syntax | Selects by | Example | Returns |
| --- | --- | --- | --- |
| `df["col"]` | column name | `df["price"]` | Series |
| `df[["a", "b"]]` | list of column names | `df[["fruit", "price"]]` | DataFrame |
| `df.loc[rows, cols]` | **labels** (index values and column names) | `df.loc[0:2, "price"]` | depends |
| `df.iloc[rows, cols]` | **integer positions** (0, 1, 2...) | `df.iloc[0:2, 1]` | depends |

One subtle difference: `loc` slices **include** the end label (`0:2` gives rows 0, 1 and 2), while `iloc` slices **exclude** the end, like normal Python (`0:2` gives positions 0 and 1).

A **boolean mask** is a Series of `True`/`False` values, one per row. Passing it to `loc` keeps only the `True` rows: `df.loc[df["price"] > 3]`. Combine conditions with `&` (and), `|` (or) and `~` (not), and wrap each condition in parentheses: `df.loc[(df["price"] > 3) & (df["qty"] < 10)]`. Python's `and`/`or` do not work here because they expect a single True/False, not a column of them.

### Split, apply, combine: groupby

`groupby` follows a pattern called **split-apply-combine**:

1. **Split** the rows into groups by the values in one or more key columns.
2. **Apply** a function to each group (sum, mean, count, a custom function).
3. **Combine** the results into a new table.

```mermaid
flowchart LR
  A[Full table] --> B["Split by key"]
  B --> C1["Group: north"]
  B --> C2["Group: south"]
  C1 --> D1["Apply: sum"]
  C2 --> D2["Apply: sum"]
  D1 --> E["Combine: one row per group"]
  D2 --> E
```

There are three kinds of "apply" step:

| Method | Output shape | Use it for |
| --- | --- | --- |
| `agg` / `aggregate` | one row per group | totals, averages, counts |
| `transform` | same number of rows as the input | adding a group statistic back to every row, e.g. "share of customer total" |
| `filter` | a subset of the original rows | keeping only groups that meet a condition, e.g. customers with 3+ orders |

**Named aggregation** lets you choose the output column names: `.agg(total=("amount", "sum"), avg=("amount", "mean"))`.

### Combining tables: merge and concat

`merge` is pandas' version of a SQL **join**: it matches rows from two tables on a **key** column.

| `how=` | Keeps |
| --- | --- |
| `"inner"` (default) | only rows whose key is in both tables |
| `"left"` | every row of the left table; missing matches become `NaN` |
| `"right"` | every row of the right table |
| `"outer"` | every row from both |

The `validate=` argument (`"one_to_one"`, `"one_to_many"`, `"many_to_one"`) makes pandas raise an error if the key is not unique where you expected it to be. This catches the classic bug where duplicate keys multiply your rows. `indicator=True` adds a `_merge` column telling you where each row came from.

`pd.concat([df1, df2])` is different: it **stacks** tables on top of each other (or side by side with `axis=1`) without matching keys.

### Reshaping: wide and long

The same data can be stored **wide** (one row per entity, one column per measurement, e.g. a column per month) or **long** (one row per entity-measurement pair, with a "month" column and a "value" column). Long format is easier to filter, group and plot; wide format is easier to read.

- `pivot_table(index=..., columns=..., values=..., aggfunc=...)` goes long to wide and aggregates duplicates.
- `melt(id_vars=..., var_name=..., value_name=...)` goes wide to long.

### Missing values

pandas marks missing data as `NaN` (for floats and strings), `NaT` (for datetimes) or `pd.NA` (for nullable dtypes such as `Int64` with a capital I). Useful methods: `isna()`, `notna()`, `dropna()`, `fillna()`. Most aggregations skip missing values by default, so `mean()` is the mean of the values that are present. Missing data handling is covered in depth in [[data-wrangling]].

## Example

All three examples were run with pandas 3.0. Install with `pip install pandas`.

### 1. Simple: build, inspect and select

```python
import pandas as pd

# A Series: one labelled column
prices = pd.Series([3.5, 1.2, 4.0], index=["apple", "banana", "cherry"], name="price")
print(prices)
print(prices["banana"])            # look up by label

# A DataFrame from a dict of columns
df = pd.DataFrame({
    "fruit": ["apple", "banana", "cherry", "date"],
    "price": [3.5, 1.2, 4.0, 6.1],
    "qty": [10, 25, 7, 3],
})
print(df.shape)                    # (rows, columns)
print(df.dtypes)
df["revenue"] = df["price"] * df["qty"]   # vectorised: no loop
print(df)
print(df.loc[df["revenue"] > 30, ["fruit", "revenue"]])  # mask + column list
print(df.iloc[0:2, 0:2])           # first 2 rows, first 2 columns, by position
```

Expected output:

```text
apple     3.5
banana    1.2
cherry    4.0
Name: price, dtype: float64
1.2
(4, 3)
fruit        str
price    float64
qty        int64
dtype: object
    fruit  price  qty  revenue
0   apple    3.5   10     35.0
1  banana    1.2   25     30.0
2  cherry    4.0    7     28.0
3    date    6.1    3     18.3
   fruit  revenue
0  apple     35.0
    fruit  price
0   apple    3.5
1  banana    1.2
```

Notice `fruit` has dtype `str` (pandas 3.0); in pandas 2.x it would show `object`. Banana's revenue is exactly 30.0, so `> 30` excludes it.

### 2. Typical: groupby with agg and transform

```python
import pandas as pd

orders = pd.DataFrame({
    "order_id": [1, 2, 3, 4, 5, 6],
    "customer": ["ana", "ben", "ana", "cy", "ben", "ana"],
    "region": ["north", "south", "north", "south", "south", "north"],
    "amount": [120.0, 80.0, 45.5, 200.0, 60.0, 30.0],
})

# One row per region, with named output columns
summary = (
    orders
    .groupby("region")
    .agg(n_orders=("order_id", "count"),
         total=("amount", "sum"),
         avg=("amount", "mean"))
    .reset_index()                 # turn the group key back into a normal column
)
print(summary)

# transform returns one value per ORIGINAL row, so it can be assigned as a column
orders["cust_total"] = orders.groupby("customer")["amount"].transform("sum")
orders["share"] = (orders["amount"] / orders["cust_total"]).round(2)
print(orders[["customer", "amount", "cust_total", "share"]])
```

Expected output:

```text
  region  n_orders  total         avg
0  north         3  195.5   65.166667
1  south         3  340.0  113.333333
  customer  amount  cust_total  share
0      ana   120.0       195.5   0.61
1      ben    80.0       140.0   0.57
2      ana    45.5       195.5   0.23
3       cy   200.0       200.0   1.00
4      ben    60.0       140.0   0.43
5      ana    30.0       195.5   0.15
```

Writing the steps as a chain inside parentheses (**method chaining**) keeps each step on its own line and avoids lots of temporary variables.

### 3. Real-world: read, join, reshape

Two CSV files: orders and customers. We join them, then build a month-by-segment revenue table.

```python
import pandas as pd
from io import StringIO   # lets us treat a string like a file, so the example is self-contained

orders_csv = StringIO("""order_id,customer_id,order_date,amount
1,10,2026-01-03,120.0
2,11,2026-01-15,80.0
3,10,2026-02-02,45.5
4,12,2026-02-20,200.0
5,11,2026-02-21,60.0
6,13,2026-03-05,99.0
""")
customers_csv = StringIO("""customer_id,name,segment
10,Ana,retail
11,Ben,wholesale
12,Cy,retail
""")

orders = pd.read_csv(orders_csv, parse_dates=["order_date"])  # parse text into datetime64
customers = pd.read_csv(customers_csv)

# Left join keeps every order; validate raises if customer_id is duplicated in customers
merged = orders.merge(customers, on="customer_id", how="left", validate="many_to_one")
print(merged)

merged["month"] = merged["order_date"].dt.to_period("M")   # .dt accessor for date parts
wide = merged.pivot_table(index="month", columns="segment", values="amount",
                          aggfunc="sum", fill_value=0)
print(wide)

long = wide.reset_index().melt(id_vars="month", var_name="segment", value_name="amount")
print(long)
```

Expected output:

```text
   order_id  customer_id order_date  amount name    segment
0         1           10 2026-01-03   120.0  Ana     retail
1         2           11 2026-01-15    80.0  Ben  wholesale
2         3           10 2026-02-02    45.5  Ana     retail
3         4           12 2026-02-20   200.0   Cy     retail
4         5           11 2026-02-21    60.0  Ben  wholesale
5         6           13 2026-03-05    99.0  NaN        NaN
segment  retail  wholesale
month
2026-01   120.0       80.0
2026-02   245.5       60.0
     month    segment  amount
0  2026-01     retail   120.0
1  2026-02     retail   245.5
2  2026-01  wholesale    80.0
3  2026-02  wholesale    60.0
```

Look closely: order 6 (customer 13) has no customer record, so its `segment` is `NaN`, and `pivot_table` silently **dropped** it. March's 99.0 vanished from the report. In real work you would check `merged["segment"].isna().sum()` after every join, or fill unknowns with `fillna("unknown")` before pivoting.

## Pitfalls

- **Chained indexing to assign.** `df[df["qty"] > 5]["price"] = 0` changes a temporary copy, not `df`. Under pandas 3.0 Copy-on-Write this never modifies `df`. Use one `loc` call: `df.loc[df["qty"] > 5, "price"] = 0`.
- **Using `and`/`or` in masks.** `df[df.a > 1 and df.b < 2]` raises "truth value of a Series is ambiguous". Use `&`, `|`, `~` and parentheses around each condition.
- **Forgetting `loc` includes the end.** `df.loc[0:2]` returns three rows, `df.iloc[0:2]` returns two. If your index is not 0, 1, 2... (after filtering or sorting), `loc[0:2]` may return something unexpected. Use `iloc` for positions.
- **Many-to-many merges that explode row counts.** If the key is duplicated on both sides, each match multiplies. Always pass `validate=` and compare `len()` before and after.
- **Silent NaN after joins.** Left joins and type mismatches (key is `int` on one side and `str` on the other) produce missing values or empty results. Check dtypes of key columns and count `NaN`s after merging.
- **Looping with `iterrows` or `apply(axis=1)`.** These run Python code per row and are slow. Look for a vectorised method first (`np.where`, `.str`, `.dt`, `map`, arithmetic on columns).
- **Leaving numbers as text.** A column read from CSV with a stray `"n/a"` becomes `str`, and `sum()` concatenates or fails. Use `pd.to_numeric(col, errors="coerce")` and inspect `df.dtypes` right after loading.
- **Ignoring the index after groupby.** The group keys become the index. Call `.reset_index()` (or pass `as_index=False`) before merging or saving if you want them as normal columns.

> **Note:** pandas aligns on the index. Whenever two Series or DataFrames are combined (arithmetic, assignment, concat), rows are matched by label, not by position. Most "where did these NaNs come from?" moments are alignment surprises.

## Revision questions

<details>
<summary>What is the difference between a Series and a DataFrame, and what role does the index play?</summary>

A Series is a single labelled column with one dtype. A DataFrame is a table of Series that share the same row index. The index holds row labels and is used to align data whenever pandas combines two objects.

</details>

<details>
<summary>Why does `df.loc[0:3]` sometimes return four rows while `df.iloc[0:3]` returns three?</summary>

`loc` slices by label and includes the end label; `iloc` slices by integer position and excludes the end, like Python lists.

</details>

<details>
<summary>When would you use `transform` instead of `agg` after a `groupby`?</summary>

Use `transform` when you want a group-level value attached to every original row (same length as the input), for example each order's share of its customer's total. `agg` returns one row per group.

</details>

<details>
<summary>What would happen if you merged orders with a customers table that accidentally lists one customer twice?</summary>

Every order of that customer would match both customer rows, so those orders would appear twice and totals would be inflated. Passing `validate="many_to_one"` would raise a `MergeError` instead.

</details>

<details>
<summary>Why is `df[df["x"] > 0]["y"] = 1` wrong in pandas 3.0, and how do you fix it?</summary>

It is chained indexing: the first `[]` produces a new object, and the assignment changes that object, not `df`. With Copy-on-Write it never reaches `df`. Write `df.loc[df["x"] > 0, "y"] = 1`.

</details>

<details>
<summary>Practical: given a DataFrame `sales` with columns `store`, `month`, `revenue`, write code for a table with one row per store and one column per month.</summary>

```python
wide = sales.pivot_table(index="store", columns="month",
                         values="revenue", aggfunc="sum", fill_value=0)
```

`melt(id_vars="store")` on `wide.reset_index()` reverses it.

</details>

## Related

- [[python-for-data]]
- [[numpy-arrays]]
- [[sql-for-data-science]]
- [[data-wrangling]]
- [[eda]]
- [[python/data-structures]]
