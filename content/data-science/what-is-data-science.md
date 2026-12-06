---
title: "What data science is"
summary: "The data science workflow end to end: framing a question, getting and cleaning data, exploring it, modelling, evaluating against a baseline and communicating a decision. Also how data science differs from analytics, ML and data engineering."
parent: null
order: 10
level: beginner
tags: [workflow]
updated: 2026-12-06
sources:
  - https://www.datascience-pm.com/crisp-dm-2/
  - https://pandas.pydata.org/docs/user_guide/10min.html
  - https://numpy.org/doc/stable/reference/generated/numpy.linalg.lstsq.html
  - https://www.ibm.com/think/topics/data-science
---

## TL;DR

Data science is using data to answer a question well enough that someone can make a better decision. The work follows a loop: frame the question, get the data, clean it, explore it, build a model (or just a good chart), evaluate it honestly against a simple baseline, and communicate the result. Most of the time goes into the unglamorous middle steps, and the loop usually runs several times before anything is shipped.

## Core idea

### What problem data science solves

Organisations collect huge amounts of **data** (recorded facts: sales, clicks, sensor readings, survey answers). On its own, data does not tell anyone what to do. **Data science** is the discipline of turning that raw data into knowledge and decisions, using a mix of three skills:

- **Statistics and maths**: reasoning about uncertainty, so you can tell a real pattern from noise.
- **Programming**: loading, cleaning and transforming data that is too big or messy to handle by hand (in this roadmap, mostly Python).
- **Domain knowledge**: understanding the business or science well enough to ask the right question and to notice when an answer is nonsense.

A useful way to see the output: data science produces one of three things. A **description** (what happened, for example "weekend sales fell 12%"), a **prediction** (what will happen, for example "this customer is likely to cancel"), or a **causal estimate** (what would happen if we act, for example "the discount raised sales by 5%"). These need different methods, and mixing them up is one of the most common mistakes in the field.

### The workflow

The most widely used description of the process is **CRISP-DM** (Cross-Industry Standard Process for Data Mining), published in 1999 and still the default mental model. It has six phases: business understanding, data understanding, data preparation, modelling, evaluation and deployment. The version below uses plainer names but is the same idea.

```mermaid
flowchart LR
  Q[Frame the question] --> D[Get the data]
  D --> C[Clean and prepare]
  C --> E[Explore]
  E --> M[Model]
  M --> V[Evaluate]
  V --> R[Communicate or deploy]
  V -->|not good enough| C
  E -->|question was wrong| Q
  R -->|new questions| Q
```

1. **Frame the question.** Turn a vague wish ("use AI to grow sales") into something measurable ("predict tomorrow's cups sold per store so we can order the right amount of milk"). Decide what success looks like and what decision the answer will change.
2. **Get the data.** Query a database with SQL, read files, call an API. Record where every column came from; this is called **data lineage**.
3. **Clean and prepare.** Fix types, handle **missing values** (empty cells), remove duplicates, join tables, create useful columns (**feature engineering**). This often takes more than half of the project time.
4. **Explore.** **Exploratory data analysis (EDA)** means summarising and plotting the data to understand it before modelling: distributions, outliers, relationships between columns.
5. **Model.** A **model** is a simplified mathematical description of how inputs relate to an output. It may be a simple average, a linear regression or a neural network.
6. **Evaluate.** Measure how well the model works on data it has not seen, and compare it with a **baseline** (the simplest reasonable prediction, such as "always predict the average"). A model that cannot beat the baseline is not worth deploying.
7. **Communicate or deploy.** Present the findings to decision makers, or put the model into a product so it makes predictions automatically (**deployment**). Then monitor it, because the world changes.

The arrows going backwards matter: real projects loop. Exploration often reveals that the question needs rewording, and evaluation often sends you back to cleaning.

### Related roles compared

Job titles overlap a lot, but the centre of gravity differs.

| Role | Main question | Typical tools | Main output |
| --- | --- | --- | --- |
| Data analyst | What happened and why? | SQL, spreadsheets, BI dashboards | Reports, dashboards |
| Data scientist | What will happen, and what should we do? | Python, statistics, ML libraries | Models, experiments, analyses |
| ML engineer | How do we run this model reliably at scale? | Python, cloud, serving frameworks | Production ML systems |
| Data engineer | How does clean data get to everyone on time? | SQL, Spark, orchestration tools | Pipelines, data warehouses |

### Key vocabulary

| Term | Meaning |
| --- | --- |
| **Observation** (row, sample) | One unit you measured, such as one day at one store |
| **Feature** (column, variable, input) | A property of each observation, such as temperature |
| **Target** (label, output) | The thing you want to predict, such as cups sold |
| **Training data** | Rows the model learns from |
| **Test data** | Rows held back to check the model honestly |
| **Overfitting** | A model memorises training noise and does badly on new data |

### Why "honest" evaluation is the heart of it

Anyone can draw a line through points. The core skill of a data scientist is knowing whether a pattern will hold up on new data and whether it means what it seems to mean. That is why this roadmap spends so long on [[probability]], [[inferential-statistics]] and [[model-evaluation]] before the fancy models.

## Explained simply

Imagine you run a coffee shop and you keep running out of milk on some days and pouring it away on others. You want to know how much milk to order.

- **Frame the question:** "How many cups will I sell tomorrow?" is the real question, because milk follows cups.
- **Get the data:** your till already records every sale. You export a spreadsheet.
- **Clean it:** one day the thermometer broke so the temperature is blank, and one day was exported twice. You fix both.
- **Explore it:** you notice cold days and promotion days sell more coffee.
- **Model it:** you write a rule: "start at about 237 cups, take off 7 for every degree warmer, add 56 if there is a promotion".
- **Evaluate it:** you check the rule on the last two days, which you did not use to build it. It is off by about 5 cups. Simply guessing "the usual average" would have been off by about 51. The rule is clearly better.
- **Communicate:** you tell the manager "order milk for the predicted cups plus a 10% buffer" and you watch whether waste goes down.

That is data science in miniature. Real projects have more rows, more columns and more mess, but the steps are the same.

## Example

The three examples below follow the coffee shop story. They need Python 3.11 or newer with **pandas** 2.x or 3.x and **NumPy** 2.x (`pip install pandas numpy`). Outputs shown are from pandas 3.0 and NumPy 2.x.

### 1. Get the data and inspect it

First look at the shape, the column types and the obvious problems before doing anything clever.

```python
import io
import pandas as pd

# A tiny export from a coffee shop's till system (inline so the example is self-contained)
csv = io.StringIO("""date,store,temp_c,promo,cups_sold
2026-11-02,North,8,no,182
2026-11-02,South,9,yes,240
2026-11-03,North,5,no,201
2026-11-03,South,,no,175
2026-11-04,North,12,yes,198
2026-11-04,South,13,no,151
2026-11-05,North,3,no,223
2026-11-05,South,4,yes,262
2026-11-05,South,4,yes,262
""")
df = pd.read_csv(csv, parse_dates=["date"])  # parse_dates turns text into real dates

print(df.shape)                    # (rows, columns)
print(df.dtypes)                   # the type pandas inferred for each column
print(df.isna().sum()["temp_c"], df.duplicated().sum())  # missing temps, duplicate rows
```

```text
(9, 5)
date         datetime64[us]
store                   str
temp_c              float64
promo                   str
cups_sold             int64
dtype: object
1 1
```

`temp_c` became `float64` because the missing value is stored as `NaN` (not a number), which only exists for floats. There is one missing temperature and one duplicated row. (In pandas 2.x text columns show as `object` instead of `str`.)

### 2. Clean and explore

Fix the problems, then ask simple questions with group averages and a correlation.

```python
df = df.drop_duplicates()                                   # the last row was exported twice
df["temp_c"] = df["temp_c"].fillna(df["temp_c"].median())   # fill the one gap with the median (8)
df["promo"] = df["promo"].eq("yes")                         # "yes"/"no" text -> True/False

print(df.groupby("promo")["cups_sold"].mean().round(1))     # average cups with and without promo
print(round(df["temp_c"].corr(df["cups_sold"]), 2))         # correlation, from -1 to +1
```

```text
promo
False    186.4
True     233.3
Name: cups_sold, dtype: float64
-0.62
```

Promotion days sell about 47 more cups on average, and colder days sell more (negative correlation). With only 8 rows this is a hint, not proof: see [[inferential-statistics]] for how to check whether a difference is real.

### 3. Model, evaluate against a baseline

Fit a linear model on the first 6 days and test it on the last 2, which the model never saw.

```python
import numpy as np

# Cleaned data from the previous step (8 rows)
temp  = np.array([8, 9, 5, 8, 12, 13, 3, 4], dtype=float)
promo = np.array([0, 1, 0, 0, 1, 0, 0, 1], dtype=float)
cups  = np.array([182, 240, 201, 175, 198, 151, 223, 262], dtype=float)

train, test = slice(0, 6), slice(6, 8)          # first 6 days to fit, last 2 to check

# Baseline: always predict the training average
baseline = np.full(2, cups[train].mean())

# Model: cups = b0 + b1*temp + b2*promo, fitted by least squares
X = np.column_stack([np.ones(8), temp, promo])  # the column of ones gives the intercept b0
coef, *_ = np.linalg.lstsq(X[train], cups[train], rcond=None)
pred = X[test] @ coef                           # @ is matrix multiplication

mae = lambda y, p: np.abs(y - p).mean()         # mean absolute error, in cups
print("coef:", coef.round(1))
print("baseline MAE:", round(mae(cups[test], baseline), 1))
print("model MAE:   ", round(mae(cups[test], pred), 1))
```

```text
coef: [237.4  -7.1  55.9]
baseline MAE: 51.3
model MAE:    4.9
```

The coefficients read as "237 cups at 0 degrees with no promo, minus 7.1 per degree, plus 56 on promo days". The model's average error on unseen days is about 5 cups versus 51 for the baseline. On a real project you would use far more data, a proper train/test split over time, and a library such as scikit-learn, but the logic is identical.

## Pitfalls

- **Starting with the model instead of the question.** Teams pick a fancy algorithm and then look for a use. Write down the decision the analysis will change and the metric for success before touching data.
- **Skipping the baseline.** An accuracy of 95% sounds great until you learn that 95% of customers never churn, so "predict nobody churns" also scores 95%. Always report a naive baseline next to your model.
- **Testing on the data you trained on.** A model always looks good on rows it has memorised. Keep a test set aside from the start, and for time-based data split by time (train on the past, test on the future).
- **Confusing correlation with causation.** Promo days sell more, but maybe promos are only run on cold days. Prediction does not need causation; deciding "should we run more promos?" does. Use experiments ([[inferential-statistics]]) or careful causal methods for that.
- **Silently "cleaning" away the signal.** Dropping every row with a missing value or every outlier can remove exactly the cases you care about (for example fraud). Count and justify every row you remove.
- **Data leakage.** **Leakage** is when a feature contains information that would not be available at prediction time, such as using "refund issued" to predict "order was faulty". The model looks brilliant in testing and fails in production. Ask of each feature: "would I know this at the moment I need the prediction?"
- **Not communicating uncertainty.** "Sales will be 240" is less useful and less honest than "between 220 and 260 on most days". Give ranges.

> **Note:** A data science result is only as good as its evaluation. If you remember one thing, remember: unseen test data, a simple baseline, and the question "would this decision change if I am wrong?".

## Revision questions

<details>
<summary>Name the main steps of the data science workflow and explain why it is drawn as a loop.</summary>

Frame the question, get data, clean and prepare, explore, model, evaluate, communicate or deploy. It is a loop because later steps often reveal problems with earlier ones: exploration can show the question is wrong, evaluation can send you back to cleaning or feature engineering, and deployed results raise new questions.

</details>

<details>
<summary>What is a baseline and why must you always report one?</summary>

A baseline is the simplest reasonable prediction, such as always predicting the mean or the most common class. It shows how much your model actually adds. Without it, a number like "95% accuracy" is meaningless because a trivial rule may score the same.

</details>

<details>
<summary>What is the difference between a descriptive, a predictive and a causal question? Give one example of each.</summary>

Descriptive asks what happened ("how many cups did we sell last month?"). Predictive asks what will happen ("how many will we sell tomorrow?"). Causal asks what would happen if we intervene ("would a promotion increase sales, and by how much?"). Causal questions need experiments or causal methods; a predictive model alone cannot answer them.

</details>

<details>
<summary>What would happen if you evaluated a model on the same rows you trained it on?</summary>

The error would look much smaller than it really is, because the model has already seen those exact rows and may have memorised their noise (overfitting). You would deploy a model that disappoints on new data. Always evaluate on held-out data.

</details>

<details>
<summary>What is data leakage? Give an example.</summary>

Leakage is when the training data contains information that would not be available when the model is used for real, so evaluation is unrealistically good. Example: predicting whether a loan will default using a column "number of collection calls", which only gets filled in after the borrower has already stopped paying.

</details>

<details>
<summary>Practical: in Example 3, change the split so the model trains on days 3 to 8 and tests on the first two days. What do you need to change?</summary>

Set `train, test = slice(2, 8), slice(0, 2)`. The baseline becomes the mean of rows 2 to 7 and the model is refitted on those rows; the errors will differ because the test days differ. (For real time-series data you should not train on the future to predict the past, so this is only an exercise.)

</details>

## Related

- [[math-for-data-science]]
- [[python-for-data]]
- [[eda]]
- [[ml-fundamentals]]
- [[model-evaluation]]
- [[data-wrangling]]
