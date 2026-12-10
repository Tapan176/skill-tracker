---
title: "Descriptive statistics"
summary: "How to summarise a dataset honestly: centre (mean, median, mode), spread (range, variance, standard deviation, IQR), percentiles and outliers, shape (skew), and relationships (covariance, Pearson and Spearman correlation), plus traps like Simpson's paradox."
parent: math-for-data-science
order: 40
level: beginner
tags: [statistics]
updated: 2026-12-09
sources:
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.describe.html
  - https://numpy.org/doc/stable/reference/routines.statistics.html
  - https://docs.python.org/3/library/statistics.html
  - https://openstax.org/details/books/introductory-statistics-2e
  - https://www.itl.nist.gov/div898/handbook/eda/section3/eda35.htm
---

## TL;DR

**Descriptive statistics** summarise data you already have, without claiming anything about a wider population. A good summary reports a **centre** (mean or median), a **spread** (standard deviation or interquartile range), the **shape** (is it skewed, are there outliers?) and, for pairs of columns, a **correlation**. The mean and standard deviation are pulled around by extreme values, so for skewed data such as salaries or delivery times, report the median and percentiles too. And always plot the data: very different datasets can share identical summary numbers.

## Explained simply

### The problem, before any jargon

You have a column of numbers: delivery times, salaries, test scores. Nobody wants to read all of them, so you want two or three numbers that tell the story. The danger is that a short summary can lie without containing a single wrong number. "The average salary here is 9,000 a month" can be perfectly true and still describe nobody, because the founder earns 58,500 and the nine other staff earn 3,500 each.

**Descriptive statistics** is the craft of summarising the data you actually have, honestly. It does not try to say anything about people or events you did not measure (that is **inferential statistics**, a separate topic). An honest summary answers four questions:

1. What is a **typical** value? (the **centre**)
2. How far do values usually stray from it? (the **spread**)
3. Is the pile lopsided, and are there strange values? (the **shape** and **outliers**)
4. If there are two columns, do they move together? (the **relationship**)

### The picture to keep in your head

Imagine describing the house prices on your street to a friend who has never visited.

- You could say "the **mean** price is X", meaning you add all the prices and divide by how many houses there are. That is the familiar "average".
- Or "the **median** price is Y": line the houses up from cheapest to most expensive and point at the one in the middle.
- Now a mansion is built at the end of the street. The mean jumps, because the mansion's huge price is added into the total. The median barely moves, because the mansion just becomes one more house at the expensive end of the line. A value far from the rest, like the mansion, is an **outlier**. A summary that outliers cannot drag around is called **robust**. The median is robust; the mean is not.
- For spread, you could say "prices typically differ from the mean by about Z". That is the **standard deviation**, and the mansion inflates it as well. Or you could say "the middle half of houses cost between A and B". That gap, B minus A, is the **interquartile range (IQR)**, and like the median it ignores the mansion.
- "Bigger houses cost more" is a **correlation**: two columns rising together. It does not prove that adding a room raises the price by itself; bigger houses might simply sit on nicer streets.

Keep this street in mind: mean and standard deviation listen to every house, including the mansion; median and IQR describe what you would see walking down the street.

### Step by step: seven coffee orders by hand

You timed how many minutes your coffee order took on seven mornings:

```text
3, 4, 4, 5, 6, 8, 26
```

On the last morning the machine broke. Work through the summary on paper.

1. **Mean.** Add them: 3 + 4 + 4 + 5 + 6 + 8 + 26 = 56. Divide by the count, 7: mean = **8 minutes**.
2. **Median.** The values are already sorted. With 7 values the middle one is the 4th: median = **5 minutes**. Six of the seven mornings took 8 minutes or less, so 5 is a far better "typical" than 8.
3. **Mode.** The most frequent value: **4** (it appears twice).
4. **Variance and standard deviation.** For each value, find its distance from the mean (8), square it, add the squares:

| Value | Distance from 8 | Squared |
| --- | --- | --- |
| 3 | -5 | 25 |
| 4 | -4 | 16 |
| 4 | -4 | 16 |
| 5 | -3 | 9 |
| 6 | -2 | 4 |
| 8 | 0 | 0 |
| 26 | 18 | 324 |
| | **Total** | **394** |

Divide by n - 1 = 6 (the reason for n - 1 is below): 394 / 6 = 65.67. That is the **variance**. Its square root, about **8.1 minutes**, is the **standard deviation**. Notice that 324 of the 394 came from the one bad morning.
5. **Quartiles and IQR.** The 25th **percentile** (called **Q1**) is the value a quarter of the way up the sorted list; the 75th percentile (**Q3**) is three quarters of the way. Using the method pandas uses by default, Q1 = 4 and Q3 = 7, so IQR = 7 - 4 = **3 minutes**. The middle half of your mornings fall in a 3-minute window.
6. **Flag outliers.** A common rule (**Tukey's fences**) flags anything more than 1.5 × IQR beyond the quartiles: below 4 - 4.5 = -0.5 or above 7 + 4.5 = 11.5. The 26 is above 11.5, so it is flagged.
7. **Check the effect.** Drop the 26 and the mean falls from 8 to 5, the median moves only from 5 to 4.5, and the standard deviation falls from 8.1 to about 1.8.

An honest one-line summary: "Usually about 5 minutes (middle half between 4 and 7), with one 26-minute morning when the machine broke."

### Why divide by n - 1

When you measure distances from the mean of the same data, those distances come out slightly too small, because the mean was computed to sit in the middle of exactly these values. Dividing by n - 1 instead of n nudges the result up to compensate (**Bessel's correction**). It matters for small samples and almost not at all for large ones. The practical trap: NumPy's `np.std` divides by n by default, while pandas `.std()` divides by n - 1, so the same data gives two different answers.

### Shape and relationships in one sentence each

- **Skew** describes a lopsided pile. Right-skewed data (salaries, delivery times, house prices) has a long tail of big values, and the mean sits above the median, as in the coffee example.
- A **z-score** says how many standard deviations a value is from the mean; it is another outlier rule, but the outlier itself inflates the standard deviation, so it is less reliable on skewed data than the IQR rule.
- **Pearson correlation** (r, from -1 to +1) measures how close two columns are to a straight-line relationship. **Spearman correlation** does the same on the ranks of the values, so it catches any steadily rising or falling pattern and shrugs off outliers.
- **Correlation is not causation**: a hidden third factor (a **confounder**) can drive both columns, as summer heat drives both ice cream sales and drownings.
- **Simpson's paradox**: a trend inside every group can reverse when the groups are pooled. **Anscombe's quartet**: four datasets with nearly identical summaries that look nothing alike when plotted.

### How you will use this

- Run `df.describe()` first on any new dataset, then compare mean and median for each column: a big gap means skew or outliers.
- For skewed quantities (incomes, latencies, prices), report the median and percentiles such as the 90th, not just the mean.
- Report spread next to every centre; a mean with no spread hides most of the story.
- Investigate flagged outliers before deleting them: they may be typos or the most important rows you have.
- Always draw a histogram or scatter plot before trusting a correlation number.

## Core idea

### Descriptive versus inferential

- **Descriptive statistics** describe the data in front of you: "the 120 orders this week took a median of 31 minutes".
- **Inferential statistics** use a sample to draw conclusions about a larger **population**: "orders generally take between 29 and 33 minutes" ([[inferential-statistics]]).

A **population** is the full group you care about (all orders ever); a **sample** is the part you observed. A number computed from a sample is a **statistic**; the corresponding true value for the population is a **parameter**.

Data also comes in different types, which decide which summaries make sense:

| Type | Examples | Sensible summaries |
| --- | --- | --- |
| **Numerical continuous** | Height, price, time | Mean, median, std, percentiles |
| **Numerical discrete** | Number of children, clicks | Mean, median, counts |
| **Categorical nominal** | Country, colour | Counts, proportions, mode |
| **Categorical ordinal** | Rating 1 to 5, size S/M/L | Median, percentiles, counts |

### Measures of centre

| Measure | Definition | Strength | Weakness |
| --- | --- | --- | --- |
| **Mean** (average) | Sum divided by count: `x̄ = Σxᵢ / n` | Uses every value; works with algebra | Dragged by outliers |
| **Median** | Middle value after sorting (average of the two middle ones if `n` is even) | **Robust**: barely affected by outliers | Ignores how extreme the tails are |
| **Mode** | Most frequent value | Works for categories | Can be non-unique or meaningless for continuous data |
| **Trimmed mean** | Mean after dropping a fixed percentage from each end | Compromise between mean and median | Choice of trim is arbitrary |

An **outlier** is a value far from the rest. A statistic is **robust** if a few outliers cannot move it much. The median is robust; the mean is not. One billionaire walking into a cafe makes the mean wealth of the customers enormous while the median barely changes.

### Measures of spread

Two datasets can have the same centre and totally different spread: `[50, 50, 50]` and `[0, 50, 100]` both have mean 50.

- **Range**: maximum minus minimum. Simple, but determined entirely by the two most extreme values.
- **Variance**: the average squared distance from the mean. For a sample: `s² = Σ(xᵢ - x̄)² / (n - 1)`.
- **Standard deviation (std)**: the square root of the variance, `s`. It is in the same units as the data, so it is easier to interpret: "a typical delivery is about 19 minutes away from the average".
- **Percentile** (quantile): the value below which a given percentage of data falls. The 90th percentile of response time is the time that 90% of requests beat.
- **Quartiles**: the 25th (`Q1`), 50th (the median, `Q2`) and 75th (`Q3`) percentiles.
- **Interquartile range (IQR)**: `Q3 - Q1`, the spread of the middle half of the data. Robust to outliers.

Why divide by `n - 1`? The sample mean is computed from the same data, so deviations around it are slightly smaller than deviations around the true population mean. Dividing by `n - 1` (**Bessel's correction**) compensates so the sample variance is unbiased. The number subtracted is called **ddof** (delta degrees of freedom) in NumPy and pandas, and the two libraries have **different defaults**:

| Function | Default ddof | Divides by |
| --- | --- | --- |
| `np.var`, `np.std` | 0 | `n` (population formula) |
| `pandas.Series.var`, `.std` | 1 | `n - 1` (sample formula) |
| `statistics.variance`, `stdev` | sample | `n - 1` |
| `statistics.pvariance`, `pstdev` | population | `n` |

### Shape: skew and outliers

The **distribution** of a column is the pattern of how often each value occurs; a **histogram** shows it.

- **Symmetric**: mean is about equal to median (heights).
- **Right-skewed** (positive skew): a long tail of large values; mean is greater than median (incomes, house prices, delivery times, page views).
- **Left-skewed** (negative skew): a long tail of small values; mean is less than median (exam scores on an easy test).

A common rule for flagging outliers is **Tukey's fences**: anything below `Q1 - 1.5·IQR` or above `Q3 + 1.5·IQR`. A **box plot** draws exactly this: a box from Q1 to Q3, a line at the median, whiskers to the fences and dots for outliers. Another rule uses the **z-score** `z = (x - x̄) / s`, the number of standard deviations from the mean; `|z| > 3` is often called extreme. Z-scores are themselves distorted by the outliers they are looking for, so the IQR rule is safer for skewed data.

An outlier is a flag, not a verdict. It may be an error (a typo) or the most important row in the dataset (a fraud case, a viral post).

### Relationships between two variables

```mermaid
flowchart TD
  Q{What kind of columns?} -->|two numeric| N[Scatter plot first]
  N --> L{Roughly linear?}
  L -->|yes, no big outliers| P[Pearson correlation]
  L -->|monotonic, curved or outliers| S[Spearman correlation]
  Q -->|numeric and category| G["Group summaries: median per group, box plots"]
  Q -->|two categories| C["Crosstab of counts or proportions"]
```

- **Covariance**: `cov(x, y) = Σ(xᵢ - x̄)(yᵢ - ȳ) / (n - 1)`. Positive when the two tend to be above their means together. Its size depends on the units, so it is hard to read on its own.
- **Pearson correlation** `r`: covariance divided by both standard deviations, so it ranges from -1 to +1. It measures the strength of a **linear** relationship. `r = 0` means no linear relationship, not no relationship at all (a perfect U-shape can have `r = 0`).
- **Spearman correlation** `ρ` (rho): Pearson correlation computed on the **ranks** of the values. It measures any **monotonic** relationship (always increasing or always decreasing) and is more robust to outliers.

Rough guide to reading `|r|`: below 0.3 weak, 0.3 to 0.7 moderate, above 0.7 strong. Context matters more than these labels.

**Correlation is not causation.** Ice cream sales and drowning deaths are correlated because both rise in summer: a **confounding variable** (temperature) drives both.

### Simpson's paradox and Anscombe's quartet

Two famous warnings about summary numbers:

- **Simpson's paradox**: a trend that appears in every subgroup can reverse when the groups are combined, because the groups have different sizes and a confounder decides who lands in which group. Example 3 shows a real case.
- **Anscombe's quartet** (1973): four small datasets with almost identical means, variances and correlations (`r ≈ 0.82`) that look completely different when plotted: one linear, one curved, one with an outlier, one with a single influential point. Moral: plot before you summarise.

## Example

These examples need Python 3.11+, NumPy 2.x and pandas 2.x or 3.x (`pip install numpy pandas`). Outputs were produced with pandas 3.0.

### 1. Mean versus median with an outlier

Nine employees and a founder. Which number describes a "typical" salary?

```python
import numpy as np
import statistics as st

# Monthly salaries (thousand euros) of 9 employees, plus the founder at the end
salaries = np.array([2.8, 3.0, 3.1, 3.1, 3.4, 3.6, 3.9, 4.2, 4.5, 60.0])

print("mean:  ", salaries.mean())
print("median:", np.median(salaries))                      # average of the 5th and 6th sorted values
print("mode:  ", st.mode(salaries.tolist()))               # most frequent value
print("mean without founder:", round(salaries[:-1].mean(), 2))
print("trimmed mean (drop top and bottom 10%):", round(np.sort(salaries)[1:-1].mean(), 2))
```

```text
mean:   9.16
median: 3.5
mode:   3.1
mean without founder: 3.51
trimmed mean (drop top and bottom 10%): 3.6
```

One extreme value nearly triples the mean, while the median stays at 3.5, right where most salaries are. For skewed data report the median (and say what the outliers are).

### 2. Spread, percentiles and outliers with pandas

Twelve delivery times, one of which is suspiciously long.

```python
import numpy as np
import pandas as pd

times = pd.Series([22, 25, 27, 28, 30, 31, 31, 33, 35, 38, 41, 95], name="minutes")

print(times.describe().round(2))          # count, mean, std, min, quartiles, max
# pandas divides by n-1 by default; NumPy divides by n. Same data, different numbers:
print("variance (ddof=1):", round(times.var(), 2), " np.var default (ddof=0):", round(np.var(times.to_numpy()), 2))

q1, q3 = times.quantile([0.25, 0.75])
iqr = q3 - q1                                      # interquartile range: spread of the middle half
low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr         # Tukey's fences
print("IQR:", iqr, " fences:", low, high)
print("outliers:", times[(times < low) | (times > high)].tolist())
print("skew:", round(times.skew(), 2))             # > 0 means a long right tail
```

```text
count    12.00
mean     36.33
std      19.23
min      22.00
25%      27.75
50%      31.00
75%      35.75
max      95.00
Name: minutes, dtype: float64
variance (ddof=1): 369.7  np.var default (ddof=0): 338.89
IQR: 8.0  fences: 15.75 47.75
outliers: [95]
skew: 3.0
```

The mean (36.3) sits above the median (31) and the skew is strongly positive: classic right-skewed data. The standard deviation of 19 is inflated by one order; the IQR of 8 says the middle half of deliveries are within 8 minutes of each other. Next step in real work: find out why that order took 95 minutes before deciding to keep or drop it.

### 3. Correlation pitfalls and Simpson's paradox

Three short demonstrations of how relationship summaries mislead.

```python
import pandas as pd

# 1) One data-entry error can wreck a correlation
df = pd.DataFrame({"ad_spend": [1, 2, 3, 4, 5, 6, 7, 8],
                   "sales":    [10, 12, 15, 17, 20, 22, 25, 2]})   # last value should be about 27
print("pearson with error:   ", round(df["ad_spend"].corr(df["sales"]), 2))
print("pearson without error:", round(df.iloc[:-1]["ad_spend"].corr(df.iloc[:-1]["sales"]), 2))

# 2) Monotonic but curved: Pearson < 1, Spearman = 1
g = pd.DataFrame({"week": range(1, 9), "users": [2**w for w in range(1, 9)]})  # doubling growth
r = g.rank()                                  # Spearman is Pearson computed on the ranks
print("pearson: ", round(g["week"].corr(g["users"]), 2))
print("spearman:", round(r["week"].corr(r["users"]), 2))

# 3) Simpson's paradox: kidney stone treatment success (Charig et al., 1986)
k = pd.DataFrame({
    "treatment": ["A", "A", "B", "B"],
    "stone":     ["small", "large", "small", "large"],
    "success":   [81, 192, 234, 55],
    "patients":  [87, 263, 270, 80],
})
k["rate"] = (k["success"] / k["patients"]).round(2)
print(k.pivot(index="stone", columns="treatment", values="rate"))   # success rate per subgroup

overall = k.groupby("treatment")[["success", "patients"]].sum()
print((overall["success"] / overall["patients"]).round(2))          # success rate overall
```

```text
pearson with error:    0.13
pearson without error: 1.0
pearson:  0.85
spearman: 1.0
treatment     A     B
stone                
large      0.73  0.69
small      0.93  0.87
treatment
A    0.78
B    0.83
dtype: float64
```

A single typo drags a near-perfect correlation (0.999, shown rounded as 1.0) down to 0.13. For the doubling growth, Pearson says 0.85 because the curve is not a straight line, while Spearman correctly reports a perfect monotonic relationship. (pandas can also compute this with `corr(method="spearman")`, which requires SciPy to be installed.) In the kidney stone data, treatment A wins for small stones and for large stones, yet B looks better overall, because A was mostly given to the harder, large-stone cases. The fix is to compare within subgroups or adjust for the confounder.

## Pitfalls

- **Reporting only the mean for skewed data.** Income, latency and sales are skewed; the mean describes almost nobody. Report the median and a high percentile (such as p90 or p99) alongside it.
- **Mixing up population and sample formulas.** `np.std` divides by `n` while pandas `.std()` divides by `n - 1`, so the same column gives two answers. Be explicit with `ddof=` when it matters.
- **Deleting outliers automatically.** The 1.5·IQR rule flags values; it does not prove they are errors. Investigate first, and document every removal.
- **Reading r = 0 as "no relationship".** Pearson only measures linear association. Plot the scatter; a strong curve or U-shape can hide behind a near-zero `r`.
- **Treating correlation as causation.** Look for confounders and reverse causation; use experiments ([[inferential-statistics]]) to establish cause.
- **Averaging averages.** The mean of group means is not the overall mean when groups differ in size. Recompute from totals, as in the Simpson's paradox example.
- **Summarising without plotting.** Anscombe's quartet shows identical statistics for very different data. A histogram and a scatter plot take seconds ([[data-visualization]]).

> **Note:** An honest summary has four parts: a typical value (median or mean), a typical spread (IQR or standard deviation), the shape (skew, outliers) and a plot. If the mean and median disagree a lot, say so and explain why.

## Revision questions

<details>
<summary>When should you prefer the median over the mean?</summary>

When the data are skewed or contain outliers, such as incomes, prices or response times. The median is robust (a few extreme values barely move it), so it represents a typical observation better. The mean is preferable for symmetric data and when you need totals (mean times count equals total).

</details>

<details>
<summary>What is the interquartile range and how is it used to detect outliers?</summary>

The IQR is `Q3 - Q1`, the range covered by the middle 50% of the data. Tukey's rule flags values below `Q1 - 1.5·IQR` or above `Q3 + 1.5·IQR` as potential outliers; this is what box plot whiskers show.

</details>

<details>
<summary>Why does the sample variance divide by n - 1 instead of n?</summary>

Deviations are measured from the sample mean, which is fitted to the same data and so sits closer to the points than the true mean does. Dividing by `n` would systematically underestimate the population variance; dividing by `n - 1` (Bessel's correction) removes that bias.

</details>

<details>
<summary>What would happen to the Pearson and Spearman correlations if y = x² for x from 1 to 10? And for x from -5 to 5?</summary>

For x from 1 to 10 the relationship is monotonic, so Spearman is exactly 1 and Pearson is high but below 1 (about 0.97) because it is curved. For x from -5 to 5 the relationship is a symmetric U-shape: Pearson is 0 and Spearman is 0 too, even though y is completely determined by x.

</details>

<details>
<summary>Explain Simpson's paradox in your own words with an example.</summary>

A comparison that holds within every subgroup reverses when the subgroups are pooled, because the groups differ in size and composition. In the kidney stone study, treatment A had higher success for both small and large stones, but B looked better overall because B was mostly given easy small-stone cases.

</details>

<details>
<summary>Practical: given a pandas DataFrame df with columns "city" and "price", write one line that shows the median, 90th percentile and count of price per city.</summary>

```python
df.groupby("city")["price"].agg(median="median", p90=lambda s: s.quantile(0.9), n="count")
```

</details>

## Related

- [[math-for-data-science]]
- [[probability]]
- [[inferential-statistics]]
- [[eda]]
- [[data-visualization]]
- [[pandas-dataframes]]
