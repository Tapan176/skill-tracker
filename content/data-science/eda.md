---
title: "Exploratory data analysis"
summary: "A repeatable EDA checklist: understand the question, check data quality, look at each variable's distribution, then relationships and segments, and write down what you found before modelling."
parent: null
order: 50
level: beginner
tags: [eda]
updated: 2026-12-09
sources:
  - https://www.itl.nist.gov/div898/handbook/eda/eda.htm
  - https://pandas.pydata.org/docs/user_guide/basics.html#descriptive-statistics
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.describe.html
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.corr.html
  - https://seaborn.pydata.org/tutorial/distributions.html
  - https://seaborn.pydata.org/tutorial/relational.html
---

## TL;DR

**Exploratory data analysis (EDA)** is getting to know a dataset before you trust it or model it. Follow the same checklist every time: (1) what question and what is one row, (2) data quality (types, missing, duplicates), (3) each variable on its own (**univariate**), (4) pairs of variables and the target (**bivariate**), (5) segments and time, (6) write down findings and next steps. Combine summary numbers with plots, because numbers alone hide shapes.

## Explained simply

### The problem, before any jargon

Imagine someone hands you a spreadsheet with 1,000 rows and says, "Build me something that predicts which orders get returned." The tempting move is to run a model straight away. But you do not yet know what a row is, whether prices are in dollars or cents, whether a whole month is blank, or whether one customer makes up 90% of the data. A model will happily learn from all of that and give you confident, wrong answers.

**Exploratory data analysis (EDA)** is the habit of getting to know the data first. You are not testing a theory you already had. You are looking around to see what is there, what is broken and what is surprising. It costs an hour and saves days of confusion later.

### The picture to keep in your head

Think of a doctor's check-up before any treatment. Each step of the check-up matches one step of EDA.

- **Who is the patient?** This is the **grain**: what one row of the table stands for (one order, one customer, one customer per day). If you get this wrong, you average the wrong things.
- **Is the paperwork complete?** This is **data quality**: how many rows and columns, what type each column is (number, text, date), how many values are missing, and whether any rows are repeated.
- **Each vital sign alone.** This is **univariate** analysis (one variable at a time): temperature, pulse and so on. For data, it means the typical value and the spread of each column.
- **Vital signs in combination.** This is **bivariate** analysis (two variables at a time): is the pulse high because of the fever? For data, it means comparing one column with another, especially with the **target**, the thing you want to explain or predict.
- **Compare with similar patients and last year.** These are **segments and time**: repeat the checks for each group (web, app, store) and across months.
- **Write notes in the chart.** These are your **findings**, so the next person does not repeat the work.

Where the picture breaks: a doctor has normal ranges to compare against. In data you often have to discover what "normal" looks like for this dataset yourself.

### Step by step: seven orders by hand

Suppose you have seven basket values, in dollars: 20, 22, 25, 28, 30, 35, 300.

1. **Count and sort.** Seven values, already sorted. Nothing is missing.
2. **Mean (the average).** Add them: 20 + 22 + 25 + 28 + 30 + 35 + 300 = 460. Divide by 7: about 65.7.
3. **Median (the middle value).** With seven sorted values, the middle is the 4th one: 28.
4. **Compare.** The mean (65.7) is more than double the median (28). A few huge values pull the mean upward, while the median stays near the pack. This pattern is called **right skew**: most values are small and a long tail stretches to the right. Money is often like this.
5. **Spot the odd one.** Only the 300 is far from the others. It could be a real big order, a typo (30.0 entered as 300) or a bulk buyer. EDA does not delete it. It flags it as a question for whoever owns the data.
6. **Quartiles.** The **25th percentile (Q1)** is the value with a quarter of the data below it, here about 23.5. The **75th percentile (Q3)** is about 32.5. The **IQR** (Q3 minus Q1) is 9. A common rule calls anything above Q3 + 1.5 x IQR = 46 an outlier, which flags only the 300.
7. **Write the finding.** "Basket is right-skewed. Median is 28, mean is 65.7. One value of 300 needs checking. Use the median as the typical value."

Now add a second column, the sales channel, and compare. If the first three orders (20, 22, 25) came from the web and the other four from stores, the web average is about 22.3 and the store average is 98.25, so you have a **bivariate** finding: channel seems to matter. That is a hypothesis to check, not a proof.

### Why numbers alone are not enough

Summary numbers squash a whole column into one or two figures, and different shapes can squash to the same figures. **Anscombe's quartet** is four small datasets with almost identical means, spreads and correlations that look completely different when drawn: a clean line, a curve, a line with one outlier, and a vertical stack with one far point. So the rule is to pair every summary with a plot, such as a **histogram** (bars showing how many values fall in each range) or a **scatter plot** (one dot per row, two columns on the axes).

### Correlation in one paragraph

**Correlation** is a number from -1 to +1 saying how strongly two columns move together. +1 means they rise together perfectly, -1 means one rises as the other falls, and 0 means no straight-line pattern. **Pearson** correlation measures straight-line patterns and is thrown off by outliers. **Spearman** correlation uses ranks instead of raw values, so it handles any steadily rising or falling pattern and is robust to outliers. A U-shaped relationship can be strong but score near 0, so always look at the scatter plot. And a high correlation never proves one thing causes the other.

### Two traps worth knowing early

- **Simpson's paradox.** A trend in the overall data can reverse inside every group. Checking each segment separately is how you catch it.
- **Peeking at the test set.** If you will build a model, set aside the test rows before exploring. Otherwise your choices are tuned to the test data and the final score looks better than reality.

### How you will use this

- Start every new dataset with the same order: grain, quality, one column at a time, pairs, segments and time, written notes.
- Look at mean versus median: a big gap means skew, so consider a log scale for plots.
- Check missing values per column and whether they cluster in one segment.
- Look for placeholder codes (0, 999, 1900-01-01) as spikes in a histogram.
- Finish with a short list of data issues, patterns and next steps. See [[data-wrangling]] for fixing problems and [[data-visualization]] for choosing charts.

## Core idea

### Why EDA exists

The statistician John Tukey popularised EDA in the 1970s as the opposite of **confirmatory analysis**. In confirmatory work you test a hypothesis you already had. In exploratory work you let the data show you what is there: surprises, errors, patterns and new questions. The NIST Engineering Statistics Handbook describes the goal as gaining insight into the data's structure, spotting outliers and anomalies, and checking assumptions before you choose a model.

EDA catches problems that would otherwise silently ruin an analysis: a column in the wrong units, a month of missing data, a target that leaks the answer, a "random" sample that is 90% one customer type.

### The checklist

```mermaid
flowchart TD
  A["1. Question and grain"] --> B["2. Data quality"]
  B --> C["3. Univariate: each column"]
  C --> D["4. Bivariate: pairs and target"]
  D --> E["5. Segments and time"]
  E --> F["6. Findings and next steps"]
  F -.->|new question| A
  B -.->|bad data| G["Clean: data wrangling"]
  G -.-> B
```

**1. Question and grain.** Write down the business question ("why are web returns high?") and the **grain**: what one row represents (one order? one customer per day?). Many mistakes come from misunderstanding the grain, for example averaging per-order values when the question is per customer.

**2. Data quality.** Shape, dtypes, missing values per column, duplicates, impossible values, number of unique values per column (**cardinality**). Fix what you can in [[data-wrangling]] and note what you cannot.

**3. Univariate analysis** (one variable at a time).

| Variable type | Summary numbers | Plots |
| --- | --- | --- |
| **Numeric continuous** (price, time) | mean, median, standard deviation, min/max, percentiles, skew | histogram, box plot, density (KDE) |
| **Numeric discrete** (counts) | same, plus value counts | bar chart of counts |
| **Categorical** (channel, country) | counts, proportions, number of categories | bar chart (sorted) |
| **Datetime** | min, max, gaps, rows per period | line chart of counts per day/week |
| **Boolean / target** | proportion True | bar chart; check **class balance** |

Look for: **skew** (a long tail on one side; money is usually **right-skewed**, with a few very large values), multiple peaks (**multimodal**, often a sign of mixed populations), spikes at suspicious values (0, 999, 1900-01-01 are often placeholder codes), and rare categories.

**4. Bivariate analysis** (two variables at a time), especially each feature against the **target** (the thing you want to predict or explain).

| Pair | Numbers | Plot |
| --- | --- | --- |
| numeric vs numeric | correlation (Pearson, Spearman) | scatter plot, hexbin for big data |
| categorical vs numeric | group mean/median, spread per group | box plot or violin per group |
| categorical vs categorical | crosstab, proportions | stacked or grouped bar, heatmap |

**Correlation** measures how strongly two variables move together, from -1 to +1. **Pearson** correlation measures *linear* relationships and is sensitive to outliers. **Spearman** correlation works on ranks, so it captures any *monotonic* relationship (always increasing or always decreasing) and resists outliers. A correlation near 0 does not mean "no relationship": a U-shape has near-zero Pearson correlation. And correlation never proves causation.

**5. Segments and time.** Repeat key summaries per segment (channel, region, customer type) and over time. Patterns that hold overall can reverse inside segments (**Simpson's paradox**), and many datasets drift: a metric that changed in March may reflect a tracking change, not customer behaviour.

**6. Findings.** End with a short written list: data issues found, key patterns, hypotheses to test, decisions for cleaning and features. EDA without notes is forgotten in a week.

### Summary statistics in one minute

- **Mean**: the average. Pulled by extreme values.
- **Median**: the middle value when sorted. Robust to extremes. If mean is much larger than median, the data is right-skewed.
- **Standard deviation**: typical distance of values from the mean.
- **Percentiles / quartiles**: the 25th percentile (**Q1**) is the value below which 25% of the data lies; the 75th is **Q3**. The **IQR** (Q3 - Q1) is the spread of the middle half.
- **Skewness**: a number for asymmetry. Around 0 is symmetric; above about 1 is strongly right-skewed.

More detail in [[descriptive-statistics]].

### Numbers and pictures together

The famous **Anscombe's quartet** is four small datasets with almost identical means, variances and correlations that look completely different when plotted (a line, a curve, a line with one outlier, a vertical cluster with one far point). Always plot. The chart choices are covered in [[data-visualization]]; this page focuses on the process and the numbers.

## Example

Requires pandas 3.0 and NumPy (`pip install pandas numpy`). The data is synthetic but realistic: 1,000 online orders with a sales channel, number of site visits before buying, basket value and whether the order was returned. The seed makes the numbers reproducible.

### 1. Simple: first look and univariate summaries

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)              # seeded: same numbers every run
n = 1_000
channel = rng.choice(["web", "app", "store"], size=n, p=[0.5, 0.3, 0.2])
visits = rng.poisson(5, size=n)              # count data: 0, 1, 2, ...
basket = rng.lognormal(mean=3.2 + 0.06 * visits, sigma=0.6).round(2)  # right-skewed money
returned = rng.random(n) < np.where(channel == "web", 0.15, 0.05)    # web returns more
df = pd.DataFrame({"channel": channel, "visits": visits,
                   "basket": basket, "returned": returned})
df.loc[rng.choice(n, 40, replace=False), "basket"] = np.nan   # 4% missing
df.to_csv("shop.csv", index=False)           # saved for the next examples

print(df.shape)
print(df.head(3))
print(df.describe().round(2))                # numeric columns only by default
print(df["channel"].value_counts(normalize=True).round(3))
print("skew:", round(df["basket"].skew(), 2))
```

```text
(1000, 4)
  channel  visits  basket  returned
0     app       2   23.10     False
1     web       6   80.59     False
2   store       7     NaN     False
        visits  basket
count  1000.00  960.00
mean      4.93   38.91
std       2.28   26.20
min       0.00    4.68
25%       3.00   22.18
50%       5.00   31.36
75%       6.00   48.98
max      13.00  303.78
channel
web      0.503
app      0.300
store    0.197
Name: proportion, dtype: float64
skew: 2.61
```

How to read it: `basket` count is 960, so 40 are missing. Its mean (38.91) is well above its median (31.36) and skew is 2.61: a long right tail, confirmed by a max of 303.78. On a histogram you would see a hump around 20 to 40 and a long tail. For modelling or plotting, a log scale will help. `visits` looks symmetric (mean and median both about 5).

### 2. Typical: relationships and segments

```python
import pandas as pd

df = pd.read_csv("shop.csv")

# Numeric vs numeric: linear and rank correlation
print(df[["visits", "basket"]].corr(method="pearson").round(2))
print(df[["visits", "basket"]].corr(method="spearman").round(2))

# Category vs target: return rate and typical basket per channel
seg = (df.groupby("channel")
         .agg(n=("basket", "size"),               # size counts rows, including NaN
              return_rate=("returned", "mean"),   # mean of True/False = proportion True
              median_basket=("basket", "median"))
         .sort_values("return_rate", ascending=False)
         .round(3))
print(seg)

# Turn a numeric column into bands to see a trend without a plot
df["visit_band"] = pd.cut(df["visits"], bins=[-1, 2, 5, 8, 100],
                          labels=["0-2", "3-5", "6-8", "9+"])
print(df.groupby("visit_band", observed=True)["basket"].median().round(2))
```

```text
        visits  basket
visits    1.00    0.17
basket    0.17    1.00
        visits  basket
visits    1.00    0.16
basket    0.16    1.00
           n  return_rate  median_basket
channel
web      503        0.153         31.365
app      300        0.050         30.080
store    197        0.041         33.840
visit_band
0-2    26.60
3-5    30.56
6-8    34.30
9+     40.62
Name: basket, dtype: float64
```

The correlation of 0.17 is weak, yet the banded medians climb steadily from 26.60 to 40.62. A weak correlation can still hide a consistent trend when there is a lot of noise around it. Web orders are returned about three times as often as app or store orders: a finding worth reporting and investigating (sizing guides? delivery?).

### 3. Real-world: a reusable data-quality report

Wrap the quality checks in a function you can reuse on any new table.

```python
import pandas as pd

def quality_report(df: pd.DataFrame) -> pd.DataFrame:
    """One row per column: type, missingness, cardinality and an example value."""
    return pd.DataFrame({
        "dtype": df.dtypes.astype(str),
        "missing_pct": (df.isna().mean() * 100).round(1),   # mean of booleans = share missing
        "n_unique": df.nunique(),                            # cardinality, NaN excluded
        "example": df.apply(lambda s: s.dropna().iloc[0] if s.notna().any() else None),
    })

df = pd.read_csv("shop.csv")
print(quality_report(df))
print("duplicate rows:", df.duplicated().sum())

# Is missingness related to another column? Compare the missing rate per channel
print(df["basket"].isna().groupby(df["channel"]).mean().round(3))

# IQR outlier count for each numeric column
num = df.select_dtypes("number")
q1, q3 = num.quantile(0.25), num.quantile(0.75)
iqr = q3 - q1
print(((num < q1 - 1.5 * iqr) | (num > q3 + 1.5 * iqr)).sum())
```

```text
            dtype  missing_pct  n_unique example
channel       str          0.0         3     app
visits      int64          0.0        14       2
basket    float64          4.0       891    23.1
returned     bool          0.0         2   False
duplicate rows: 19
channel
app      0.037
store    0.041
web      0.042
Name: basket, dtype: float64
visits    14
basket    42
dtype: int64
```

Three lessons. First, missingness is about 4% in every channel, so it looks random (MCAR) rather than tied to a channel: dropping or median-filling is reasonably safe. Second, the 19 "duplicate rows" are mostly (12 of them) rows with a missing basket and the same channel, visits and return flag; the rest are coincidences where two orders share the same basket value to the cent. With so few columns, identical rows can be legitimate. Without an `order_id` you cannot tell; that is a question for the data owner, not something to delete. Third, 42 basket "outliers" are expected for right-skewed data: the IQR rule flags the natural tail, not errors.

## Pitfalls

- **Jumping straight to modelling.** You will train on errors and leakage you never saw. Spend real time on steps 1 to 3 first.
- **Trusting summary numbers without plots.** Identical means and correlations can describe very different data (Anscombe's quartet). Plot every important variable.
- **Reading correlation as causation.** Web orders have more returns, but the channel may not cause it: maybe web buyers order clothing more. Treat patterns as hypotheses.
- **Using only Pearson correlation.** It misses curved relationships and is distorted by outliers. Check Spearman, and look at a scatter plot.
- **Misunderstanding the grain.** Averaging order-level values gives an "average order", not an "average customer". Decide which question you are answering and aggregate to that level first.
- **Doing EDA on the test set.** If you will build a model, split off the test data first and explore only the training part. Otherwise your choices are tuned to the test data and your evaluation becomes optimistic.
- **Ignoring time.** A column that suddenly changes level often means a tracking or definition change. Plot counts and key metrics over time.
- **Not writing findings down.** End every EDA with a short list of issues, patterns and decisions. It becomes the plan for cleaning and feature engineering.

> **Note:** EDA is a checklist, not a mood. Question and grain, quality, univariate, bivariate, segments and time, findings. Doing the same steps every time is what makes you catch the problems that matter.

## Revision questions

<details>
<summary>What is the "grain" of a dataset and why check it first?</summary>

The grain is what one row represents, such as one order or one customer per day. If you misunderstand it you aggregate wrongly, for example computing an average order value when the question was about customers.

</details>

<details>
<summary>The mean of a column is much larger than its median. What does that tell you?</summary>

The distribution is right-skewed: a few large values pull the mean up. The median is a better "typical" value, and a log scale may help for plots and models.

</details>

<details>
<summary>Why can a correlation near zero still hide a strong relationship?</summary>

Pearson correlation only measures linear relationships. A U-shaped or other non-monotonic pattern can be strong but have near-zero correlation, so you need a scatter plot to see it.

</details>

<details>
<summary>What would happen if you explored the full dataset, including the test set, before building a model?</summary>

Your decisions about features, cleaning and models would be influenced by the test data, so the final test score would be optimistic and not a fair estimate of real-world performance.

</details>

<details>
<summary>What is Simpson's paradox and how does EDA guard against it?</summary>

A trend that appears in the overall data reverses or disappears inside every subgroup, because the groups have different sizes or mixes. Looking at key metrics per segment, not only overall, reveals it.

</details>

<details>
<summary>Practical: write one pandas line that shows the percentage of missing values per column, largest first.</summary>

```python
(df.isna().mean() * 100).sort_values(ascending=False).round(1)
```

</details>

## Related

- [[data-wrangling]]
- [[data-visualization]]
- [[descriptive-statistics]]
- [[pandas-dataframes]]
- [[feature-engineering]]
