---
title: "What data science is"
summary: "The data science workflow end to end: framing a question, getting and cleaning data, exploring it, modelling, evaluating against a baseline and communicating a decision. Also how data science differs from analytics, ML and data engineering."
parent: null
order: 10
level: beginner
tags: [workflow]
updated: 2026-12-09
sources:
  - https://www.datascience-pm.com/crisp-dm-2/
  - https://pandas.pydata.org/docs/user_guide/10min.html
  - https://numpy.org/doc/stable/reference/generated/numpy.linalg.lstsq.html
  - https://www.ibm.com/think/topics/data-science
---

## TL;DR

Data science is using data to answer a question well enough that someone can make a better decision. The work follows a loop: frame the question, get the data, clean it, explore it, build a model (or just a good chart), evaluate it honestly against a simple baseline, and communicate the result. Most of the time goes into the unglamorous middle steps, and the loop usually runs several times before anything is shipped.

## Explained simply

### The problem, before any jargon

Every organisation records things: sales, clicks, sensor readings, survey answers. Recorded facts like these are **data**. But a spreadsheet with a million rows does not tell anyone what to do. A shop manager still has to guess how much stock to order, a bank still has to decide which transactions look like fraud, and a doctor still wants to know whether a treatment works.

**Data science** is the work of turning data into an answer good enough to make a better decision. It mixes three skills: **statistics** (telling a real pattern from luck), **programming** (handling data too big or messy to do by hand, mostly Python in this roadmap) and **domain knowledge** (understanding the business well enough to ask the right question and to notice nonsense). The hard part is rarely the fancy model. It is asking a useful question and checking the answer honestly.

### The picture to keep in your head

Think of a doctor seeing a patient.

- The patient says "I feel bad". The doctor turns that into a specific question: is it an infection? That is **framing the question**.
- The doctor orders tests and reads the patient's records. That is **getting the data**.
- Some lab results are missing or were entered twice; the doctor sorts that out before reading them. That is **cleaning**.
- The doctor looks over the results for anything unusual before deciding anything. That is **exploration**, or **exploratory data analysis (EDA)**: summaries and charts to understand the data.
- The doctor applies a rule of thumb or a scoring system to reach a diagnosis. That is the **model**: a simplified description of how inputs relate to an output.
- A good doctor checks whether the diagnosis beats a lazy guess ("it's probably just a cold") and whether it holds for new patients, not just the textbook case. That is **evaluation against a baseline**.
- Finally the doctor explains the decision and the uncertainty to the patient. That is **communication** (or, when a model runs automatically inside a product, **deployment**).

Real doctors loop back: a test result can change the question. Data science does the same. The standard description of these steps is called **CRISP-DM**, published in 1999 and still the default.

A doctor gives one of three kinds of answer, and so does data science. A **description**: what happened ("weekend sales fell 12%"). A **prediction**: what will happen ("this customer will probably cancel"). A **causal estimate**: what would happen if we act ("the discount raised sales by 5%"). They need different methods, and mixing them up is a classic mistake.

### Step by step: a coffee shop that keeps running out of milk

A coffee shop with two stores (North and South) sometimes runs out of milk and sometimes pours it away.

1. **Frame.** The real question is "how many cups will each store sell tomorrow?", because milk follows cups. Success means less waste and fewer shortages.
2. **Get the data.** The till exports 9 rows: date, store, temperature in °C, whether a promotion ran, and cups sold. Each row is an **observation**; each column is a **feature**; cups sold is the **target**, the thing to predict.
3. **Clean.** One day's temperature is blank (a **missing value**), and one row was exported twice. Drop the duplicate, leaving 8 rows. Fill the blank with the median temperature, 8 °C.
4. **Explore.** Promotion days average 233.3 cups versus 186.4 without, about 47 more. Temperature and cups have a correlation of -0.62: colder days sell more. With 8 rows this is a hint, not proof.
5. **Hold data back.** Keep the last 2 days aside as **test data**. Fit only on the first 6, the **training data**. Otherwise you would be marking your own homework.
6. **Baseline.** The laziest sensible guess is "always predict the training average", 191.2 cups.
7. **Model.** Fit a straight-line rule on the 6 training days: cups = 237.4 - 7.1 × temperature + 55.9 × promotion.
8. **Evaluate on the 2 unseen days.**

| Test day | Actual | Baseline guess | Model guess |
| --- | --- | --- | --- |
| 3 °C, no promo | 223 | 191.2 (off by 31.8) | 216.2 (off by 6.8) |
| 4 °C, promo | 262 | 191.2 (off by 70.8) | 265.0 (off by 3.0) |

The average miss (the **mean absolute error**) is 51.3 cups for the baseline and 4.9 for the model. The model clearly earns its place.

9. **Communicate.** Tell the manager: "order milk for the predicted cups plus a 10% buffer", then watch whether waste goes down. With two test days this is a promising start, not a guarantee, and saying so is part of the job.

### Why evaluation is the heart of it

Anyone can draw a line through points. The core skill is knowing whether a pattern will hold on new data, and whether it means what it seems to mean. Three traps catch most beginners:

- **Overfitting**: a model memorises quirks of the training rows and does badly on new ones. Testing on held-back data catches it.
- **No baseline**: 95% accuracy sounds great until you learn that 95% of customers never cancel, so "predict nobody cancels" also scores 95%.
- **Correlation is not causation**: promo days sell more, but maybe promotions only ran on cold days. Prediction does not care; the decision "run more promotions" does.

### Who does what

- A **data analyst** asks "what happened and why?" and produces reports and dashboards, mostly with SQL and BI tools.
- A **data scientist** asks "what will happen and what should we do?" and produces models, experiments and analyses.
- An **ML engineer** makes models run reliably in production.
- A **data engineer** builds the pipelines that deliver clean data to everyone on time.

The titles overlap a lot in practice.

### How you will use this

- Before any analysis, write down the decision it will change and how you will measure success.
- Expect more than half the time to go into getting and cleaning data.
- Always keep test data aside and report a simple baseline next to your model.
- For data over time, train on the past and test on the future.
- For each feature ask: "would I know this at the moment I need the prediction?" If not, it is **leakage** and will make results look falsely good.
- Give ranges, not single numbers, when you report a prediction.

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
