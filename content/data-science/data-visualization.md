---
title: "Data visualisation"
summary: "Choosing the right chart for the question, how Matplotlib's Figure and Axes work, quick statistical plots with seaborn, interactive charts with Plotly, and turning a chart into a clear message."
parent: eda
order: 10
level: beginner
tags: [visualisation]
updated: 2026-12-09
sources:
  - https://matplotlib.org/stable/users/explain/quick_start.html
  - https://matplotlib.org/stable/users/explain/figure/api_interfaces.html
  - https://matplotlib.org/stable/users/explain/colors/colormaps.html
  - https://seaborn.pydata.org/tutorial/function_overview.html
  - https://seaborn.pydata.org/tutorial/distributions.html
  - https://plotly.com/python/plotly-express/
  - https://plotly.com/python/interactive-html-export/
---

## TL;DR

A chart is an answer to a question, so start from the question: **distribution** (histogram, box plot), **comparison** (sorted bar chart), **relationship** (scatter plot), **change over time** (line chart), **composition** (stacked bar). In Python, **Matplotlib** is the foundation (a Figure holding one or more Axes), **seaborn** draws statistical plots straight from a DataFrame in one line, and **Plotly** makes interactive HTML charts. Exploratory charts are for you and can be rough; explanatory charts are for others and need a clear title that states the finding, labelled axes with units, and nothing that distracts.

## Explained simply

### The problem, before any jargon

You have a table of 1,000 online orders: which channel each came from (web, app or store), how many visits the customer made, the basket value in euros, and whether the order was returned. Someone asks, "Are web orders returned more often?" You could hand them the table, but nobody can see a pattern in 1,000 rows. Even a summary table of numbers takes effort to read.

The eye, however, compares lengths and positions almost instantly. A chart translates numbers into shapes so the answer jumps out. The catch is that a translation can also mislead: the wrong chart type hides the point, and a careless axis can invent a difference that is not really there. This topic is about choosing the right shape for the question and drawing it honestly, using Python's main plotting libraries.

### The picture to keep in your head

Think of a chart as a **translation from a table into a picture**, and of the tools as an artist's kit.

- Every chart **maps columns to visual channels** (also called **encodings**): x position, y position, colour, size, shape. Position is read most accurately; colour, angle and area much less so. That ranking, from perception research by Cleveland and McGill in the 1980s, is why a sorted bar chart beats a pie chart.
- The question decides the chart. "How are values spread?" is a **distribution** question: a **histogram** (counts of values falling in equal-width ranges called **bins**) or a **box plot** (median, middle half of the data as a box, outliers as dots). "How do groups compare?" calls for a **bar chart**. "Do two numbers move together?" calls for a **scatter plot**, one dot per row. "How does it change over time?" calls for a **line chart**.
- **Matplotlib** is the sheet of paper and the pencil. The whole sheet is the **Figure**. Each framed picture on it is an **Axes** (singular, despite the spelling), with its own x and y axis. `fig, ax = plt.subplots()` gives you one sheet with one frame, and you draw by calling methods on `ax`. Naming the frame you draw on is the **explicit** (object-oriented) style that the docs recommend.
- **seaborn** is a set of stencils for statistical pictures. You hand it a DataFrame and column names, and it groups, averages, colours and adds the legend for you.
- **Plotly** draws on a screen instead of paper: readers can hover over a point to see its details, zoom and toggle groups. It saves as a self-contained HTML file.

One more distinction matters. **Exploratory** charts are quick sketches you make for yourself to learn what is in the data; dozens of them, no polish. **Explanatory** charts are for other people and make one point clearly. Most bad charts in reports are sketches that skipped the second step.

### Step by step: from question to a chart someone else can read

Question: are web orders returned more often than app or store orders?

1. **Name the question type.** It compares one number (return rate) across three groups. That is a comparison, so a bar chart.
2. **Compute the numbers.** The `returned` column is true or false, and the mean of true/false values is the share that are true. Grouping by channel gives:

| channel | share returned |
| --- | --- |
| store | 0.041 |
| app | 0.050 |
| web | 0.153 |

   Web is about three times the others (0.153 / 0.050 is about 3.1).
3. **Sketch it (exploratory).** A seaborn `barplot` of `returned` by `channel` shows the web bar towering over the others, with error bars (a **confidence interval**, the range the true rate plausibly lies in) that do not overlap. Note that `barplot` draws the *mean*, not a count, which surprises people.
4. **Sort the bars** by value, so the ranking reads at a glance: store, app, web.
5. **Start the axis at zero.** Bar length is the message. If the axis started at 0.03, store's bar would be 0.011 long and web's 0.123, making web look more than ten times bigger instead of about four times.
6. **Use colour on purpose.** Grey for store and app, one strong colour for web, the thing to notice. Choose a colourblind-safe colour; about 1 in 12 men has some colour-vision deficiency, so never rely on red versus green alone.
7. **Label directly.** Write 4%, 5% and 15% at the end of each bar so nobody has to read the axis.
8. **Write a title that states the finding**: "Web orders are returned about 3x as often", not "Return rate by channel". Label the axis with what it measures: "Share of orders returned".
9. **Remove clutter**: top and right borders, heavy gridlines, a legend that repeats the bar labels.

The result is a chart a manager understands in two seconds. If you cannot write the title sentence in step 8, you do not have a finding yet.

### When the data is lopsided

Money is usually **right-skewed**: most baskets here sit between about 15 and 50 euros, but a few reach about 300. On a normal (linear) axis those few stretch the scale, squashing everything else into a couple of bars on the left. A **log scale** spaces 10, 100 and 1,000 evenly, so the bulk of the data becomes visible again. Basket values here look like a symmetric hump on a log axis, a sign of a **log-normal** distribution. Always say "log scale" on the axis.

### Too many points, too many colours

A scatter plot with thousands of solid dots becomes a blob, called **overplotting**. Make dots small and partly transparent, or switch to a hexbin, which counts points per hexagonal cell. If a chart needs six colours to separate groups, draw **small multiples** (also called **faceting**) instead: the same small chart once per group, side by side, sharing axes.

### How you will use this

- Before plotting, write the question. Spread, comparison, relationship, trend or parts of a whole each point to a chart family.
- Exploring a new dataset: histograms of each numeric column, box plots by group, scatter plots of pairs.
- Presenting: one chart per point, sorted bars starting at zero, a title that states the finding, units on the axes.
- Skewed values like prices or counts: try a log axis.
- Sharing something people will poke at: a Plotly HTML file with hover details.
- Use `ax.set_title()` and friends rather than `plt.title()` once a figure has more than one Axes, so you label the right picture.

## Core idea

### Exploratory vs explanatory

**Exploratory** visualisation is part of [[eda]]: dozens of quick plots to find out what is in the data. Speed matters more than polish. **Explanatory** visualisation communicates one finding to an audience: one chart, carefully designed, with a title that says what to notice. Most bad charts in reports are exploratory charts pasted in without that second step.

### Choosing a chart from the question

```mermaid
flowchart TD
  Q{"What is the question?"} --> D["How are values spread?"]
  Q --> C["How do groups compare?"]
  Q --> R["Do two numbers move together?"]
  Q --> T["How does it change over time?"]
  Q --> P["What are the parts of a whole?"]
  D --> D1["Histogram, box plot, ECDF"]
  C --> C1["Sorted bar chart, dot plot"]
  R --> R1["Scatter plot, hexbin if many points"]
  T --> T1["Line chart"]
  P --> P1["Stacked bar, 100 percent bar"]
```

| Chart | Shows | Good for | Avoid when |
| --- | --- | --- | --- |
| **Histogram** | counts of values in **bins** (equal-width ranges) | the shape of one numeric variable | very few points; then use a strip plot |
| **Box plot** | median, quartiles (box), whiskers to 1.5 x IQR, outlier dots | comparing distributions across groups | you need to see multiple peaks (use violin or histogram) |
| **ECDF** (empirical cumulative distribution) | share of values at or below each x | comparing distributions exactly, no bin choice | non-technical audiences |
| **Bar chart** | one number per category | comparing totals, means, rates | the axis does not start at zero (it distorts the comparison) |
| **Line chart** | values connected in order | trends over time | categories with no natural order |
| **Scatter plot** | one dot per row, two numeric axes | relationships, clusters, outliers | 100k+ points (overplotting: use transparency or hexbin) |
| **Heatmap** | colour for values in a grid | correlation matrices, crosstabs | precise comparisons (colour is hard to read exactly) |
| **Pie chart** | parts of a whole as angles | 2 to 3 parts at most | many slices or comparing similar sizes |

Why are pie charts discouraged? People judge **position along a common scale** (bars, dots) much more accurately than **angles or areas**. This ranking of visual encodings comes from perception research by Cleveland and McGill in the 1980s and is the reason sorted bar charts beat pies for almost every comparison.

### The grammar behind every chart

Every chart maps **data columns** to **visual channels** (also called **encodings** or **aesthetics**): x position, y position, colour, size, shape, facet. A scatter plot of basket vs visits coloured by channel maps three columns to three channels. Thinking this way helps: "I have 4 variables; which go on position (most accurate), which on colour, which into separate small panels?"

**Faceting** (also called **small multiples**) draws the same chart once per group in a grid, sharing axes. It is often clearer than cramming 6 colours onto one chart.

### Matplotlib: Figure and Axes

**Matplotlib** is the base plotting library in Python; seaborn and pandas' `.plot()` are built on it. Its key objects:

```mermaid
classDiagram
  class Figure {
    the whole image
    savefig()
    suptitle()
  }
  class Axes {
    one plot area
    plot()
    scatter()
    hist()
    set_title()
    legend()
  }
  class Axis {
    ticks and tick labels
    scale: linear or log
  }
  class Artist {
    anything drawn
    lines, text, patches
  }
  Figure "1" *-- "many" Axes
  Axes "1" *-- "2" Axis
  Axes "1" *-- "many" Artist
```

- The **Figure** is the whole canvas (it can be saved as PNG, SVG or PDF).
- An **Axes** (plural-looking but singular) is one plot inside the figure, with its own x and y **Axis** objects. `plt.subplots(1, 2)` creates a figure with two Axes side by side.
- Matplotlib has two styles. The **pyplot (implicit) style** (`plt.plot(...)`, `plt.title(...)`) acts on "the current" axes. The **object-oriented (explicit) style** (`fig, ax = plt.subplots()`, then `ax.plot(...)`, `ax.set_title(...)`) names the axes you are drawing on. The official docs recommend the explicit style for anything beyond a quick one-off plot, because it stays clear when you have several plots.

### seaborn: statistical plots from DataFrames

**seaborn** (version 0.13 at the time of writing) takes a tidy DataFrame and column names: `sns.histplot(data=df, x="basket", hue="channel")`. It groups, aggregates and colours for you, and adds legends. Its functions come in two levels:

| Level | Examples | Returns | Use |
| --- | --- | --- | --- |
| **Axes-level** | `histplot`, `boxplot`, `scatterplot`, `lineplot`, `barplot`, `heatmap` | a Matplotlib Axes | placing a plot in your own figure layout |
| **Figure-level** | `displot`, `catplot`, `relplot` | a `FacetGrid` | quick small multiples with `col=` and `row=` |

`barplot` and `lineplot` compute a mean and draw a **confidence interval** (error bar) by default; know that they are aggregating.

### Plotly: interactive charts

**Plotly** (the `plotly` package, version 6 at the time of writing) draws charts in the browser with hover tooltips, zoom and legend toggling. Its high-level module **Plotly Express** (`import plotly.express as px`) has a seaborn-like API: `px.scatter(df, x=..., y=..., color=...)`. `fig.write_html("chart.html")` saves a self-contained page you can share. Use it for dashboards and for exploring data where hovering to identify points helps.

### Design rules for explanatory charts

1. **Title states the finding**: "Web orders are returned 3x more often than app orders", not "Return rate by channel".
2. **Label axes with units**: "Basket value (EUR)".
3. **Bar charts start at zero.** Bar length encodes the value; a cut axis exaggerates differences. Line charts may zoom in.
4. **Sort categories** by value unless they have a natural order (months, sizes).
5. **Use colour on purpose**: grey for context, one strong colour for the thing to notice. Use **colourblind-safe** palettes (for example Matplotlib's `viridis` for continuous values, seaborn's `"colorblind"` palette for categories). About 1 in 12 men has some form of colour-vision deficiency, so never rely on red vs green alone.
6. **Remove clutter**: heavy gridlines, 3D effects, borders, redundant legends. Label lines directly when you can.
7. **Use a log scale** for right-skewed data such as money or counts, and say so on the axis.

## Example

Requires `pip install pandas numpy matplotlib seaborn plotly`. The examples use the synthetic `shop.csv` created in [[eda]] (1,000 orders with `channel`, `visits`, `basket`, `returned`); this snippet recreates it if you do not have it:

```python
import numpy as np, pandas as pd
rng = np.random.default_rng(42)
n = 1_000
channel = rng.choice(["web", "app", "store"], size=n, p=[0.5, 0.3, 0.2])
visits = rng.poisson(5, size=n)
basket = rng.lognormal(mean=3.2 + 0.06 * visits, sigma=0.6).round(2)
returned = rng.random(n) < np.where(channel == "web", 0.15, 0.05)
df = pd.DataFrame({"channel": channel, "visits": visits, "basket": basket, "returned": returned})
df.loc[rng.choice(n, 40, replace=False), "basket"] = np.nan
df.to_csv("shop.csv", index=False)
```

### 1. Simple: Matplotlib, explicit style

A histogram of basket values on linear and log scales, side by side.

```python
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("shop.csv")
basket = df["basket"].dropna()                 # hist cannot handle NaN

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))   # one Figure, two Axes

ax1.hist(basket, bins=30, color="steelblue")
ax1.set(title="Basket value", xlabel="EUR", ylabel="Orders")

log_bins = np.logspace(np.log10(basket.min()), np.log10(basket.max()), 30)  # equal width on a log axis
ax2.hist(basket, bins=log_bins, color="steelblue")
ax2.set_xscale("log")
ax2.set(title="Basket value (log scale)", xlabel="EUR, log scale", ylabel="Orders")

fig.tight_layout()                             # stop labels overlapping
fig.savefig("basket_hist.png", dpi=150)
print("saved basket_hist.png")
```

```text
saved basket_hist.png
```

Expected image: on the left, a tall hump between roughly 15 and 50 EUR with a long tail stretching right to about 300, which squashes the bars. On the right, the same data on a log axis looks like a fairly symmetric hump. That symmetric shape on a log scale is the signature of a **log-normal** distribution, which is typical for money.

### 2. Typical: seaborn for comparisons and relationships

```python
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

sns.set_theme(style="whitegrid", palette="colorblind")   # global look and safe colours
df = pd.read_csv("shop.csv")

fig, axes = plt.subplots(1, 3, figsize=(15, 4))

# Distribution per group: box plot on a log axis
sns.boxplot(data=df, x="channel", y="basket", order=["web", "app", "store"],
            log_scale=True, ax=axes[0])
axes[0].set(title="Basket value by channel", ylabel="EUR (log)")

# A rate per group: mean of a boolean column, with a 95% confidence interval
sns.barplot(data=df, x="channel", y="returned", order=["web", "app", "store"],
            errorbar=("ci", 95), ax=axes[1])
axes[1].set(title="Return rate by channel", ylabel="Share returned")

# Relationship: jittered scatter plus a trend line
sns.regplot(data=df, x="visits", y="basket", x_jitter=0.3,
            scatter_kws={"alpha": 0.3, "s": 10}, ax=axes[2])   # alpha reduces overplotting
axes[2].set(title="Basket vs visits", ylabel="EUR")

fig.tight_layout()
fig.savefig("shop_overview.png", dpi=150)
print("saved shop_overview.png")
```

```text
saved shop_overview.png
```

Expected image: left, three boxes with similar medians (about 30 to 34 EUR) and many outlier dots above; middle, the web bar at about 0.15 and app and store bars around 0.04 to 0.05, with error bars that do not overlap web's; right, a cloud of points with a gently rising trend line. `log_scale=` on box plots needs seaborn 0.13 or newer. Every Axes was passed explicitly with `ax=`, so the layout is under your control.

### 3. Real-world: an explanatory chart and an interactive one

Turn the return-rate finding into a chart for a stakeholder, then build an interactive version.

```python
import pandas as pd
import matplotlib.pyplot as plt
import plotly.express as px

df = pd.read_csv("shop.csv")
rates = df.groupby("channel")["returned"].mean().sort_values()   # sorted for easy reading

# Explanatory: highlight one bar, title states the finding, labels on bars
colors = ["#b0b0b0" if c != "web" else "#d55e00" for c in rates.index]  # grey context, one accent
fig, ax = plt.subplots(figsize=(6, 3))
bars = ax.barh(rates.index, rates.values, color=colors)
ax.bar_label(bars, labels=[f"{v:.0%}" for v in rates.values], padding=3)  # direct labels
ax.set_xlim(0, 0.2)                        # bars start at zero
ax.set_title("Web orders are returned about 3x as often", loc="left")
ax.set_xlabel("Share of orders returned")
ax.spines[["top", "right"]].set_visible(False)   # remove clutter
fig.tight_layout()
fig.savefig("returns_by_channel.png", dpi=200)

# Interactive: hover to see each order's details, toggle channels in the legend
fig2 = px.scatter(df.dropna(subset=["basket"]), x="visits", y="basket",
                  color="channel", log_y=True, opacity=0.5,
                  hover_data=["returned"],
                  title="Basket value vs visits (hover for details)")
fig2.write_html("basket_vs_visits.html")   # self-contained file, opens in any browser
print(rates.round(3))
```

```text
channel
store    0.041
app      0.050
web      0.153
Name: returned, dtype: float64
```

Expected result: a PNG with three horizontal bars labelled 4%, 5% and 15%, web in orange and the rest grey, and an HTML file with a zoomable scatter plot where hovering a point shows its channel, visits, basket and returned flag. Horizontal bars leave room for long category names; the orange used here (`#d55e00`) is from a colourblind-safe palette.

## Pitfalls

- **Picking the chart before the question.** Write the question first ("how do channels compare on returns?"), then choose the chart family from it.
- **Truncated bar axes.** A bar chart starting at 95 makes 96 look twice as big as 95.5. Start bars at zero; if small differences matter, use a dot plot or show the differences directly.
- **Overplotting.** Thousands of opaque points become a blob. Use `alpha` transparency, smaller markers, a hexbin (`ax.hexbin`) or a 2D histogram.
- **Misleading histogram bins.** Too few bins hide structure, too many show noise. Try several `bins` values, or compare with an ECDF, which needs no bins.
- **Rainbow colour maps and red vs green.** Rainbow maps (like `jet`) create false boundaries and fail for colourblind readers. Use perceptually uniform maps such as `viridis`, and a colourblind-safe categorical palette.
- **Plotting skewed data on a linear scale.** A few huge values squash everything else. Use a log axis and label it.
- **Mixing pyplot and object-oriented styles.** `plt.title()` after creating several Axes titles whichever is "current", often the wrong one. Use `ax.set_title()` consistently.
- **Too much in one chart.** Eight colours and two y-axes confuse readers. Split into small multiples (`col=` in seaborn figure-level functions, or Plotly's `facet_col`).

> **Note:** For an explanatory chart, the title should state the conclusion. If you cannot write that sentence, you are not ready to present the chart.

## Revision questions

<details>
<summary>Which chart would you use to compare the distribution of a numeric variable across four groups, and why?</summary>

Box plots (or violin plots) side by side: they show median, spread and outliers for each group on a shared axis, so position comparisons are easy. Histograms in small multiples also work when shape details such as multiple peaks matter.

</details>

<details>
<summary>What is the difference between a Matplotlib Figure and an Axes?</summary>

The Figure is the whole image or canvas. An Axes is one plot area inside it with its own x and y axis; a Figure can hold many Axes, for example from `plt.subplots(2, 2)`.

</details>

<details>
<summary>Why are sorted bar charts usually better than pie charts?</summary>

People compare positions along a common scale far more accurately than angles or areas. Sorted bars make ranking and small differences obvious; pies with many similar slices are hard to read.

</details>

<details>
<summary>What would happen if you plotted a 1,000-EUR outlier with 999 values around 30 EUR on a linear histogram?</summary>

The x-axis would stretch to 1,000, so almost all data would be squeezed into one or two bars on the left and the shape would be invisible. A log scale, or clipping the axis with a note, shows the bulk of the data.

</details>

<details>
<summary>What does seaborn's `barplot` show by default, and why can that surprise people?</summary>

It shows the mean of the y column per category with an error bar (a confidence interval), not a count or a sum. If you expected totals you would misread it; use `estimator="sum"` or `countplot` for counts.

</details>

<details>
<summary>Practical: write Matplotlib code for a line chart of monthly revenue from a Series `monthly` indexed by month, with a title and labelled axes.</summary>

```python
fig, ax = plt.subplots(figsize=(8, 3))
ax.plot(monthly.index.astype(str), monthly.values, marker="o")
ax.set(title="Revenue grew every month in Q1", xlabel="Month", ylabel="Revenue (EUR)")
fig.tight_layout()
```

</details>

## Related

- [[eda]]
- [[descriptive-statistics]]
- [[pandas-dataframes]]
- [[python-for-data]]
- [[model-evaluation]]
