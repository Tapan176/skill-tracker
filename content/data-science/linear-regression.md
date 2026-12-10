---
title: "Linear and logistic regression"
summary: "Fit a straight line (or plane) to predict numbers, bend it through a sigmoid to predict probabilities, and use L1/L2 regularisation to keep it honest. Covers least squares, Ridge, Lasso, logistic regression and reading coefficients."
parent: supervised-learning
order: 10
level: intermediate
tags: [ml]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/linear_model.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.Ridge.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.Lasso.html
  - https://www.statlearning.com/
---

## TL;DR

**Linear regression** predicts a number as a weighted sum of the inputs plus a constant, choosing the weights that make the squared prediction errors as small as possible. **Logistic regression** uses the same weighted sum but squashes it through an S-shaped curve to output a probability, so it is a classifier despite the name. **Regularisation** (L2 = Ridge, L1 = Lasso) adds a penalty for large weights, which reduces overfitting and, for L1, can switch useless features off entirely. Both models are fast, interpretable baselines you should try before anything fancier.

## Explained simply

### The problem, before any jargon

You have a pile of past examples and you want to guess a number for a new case. A shop owner knows how many cups of lemonade sold on past days and how sunny each day was; tomorrow is forecast to be sunny, so how many cups should she prepare? Guessing by eye, two people looking at the same data guess differently.

Linear regression is the simplest agreed method: draw the straight line that fits the past examples best, then read the answer off the line. Logistic regression is its sibling for yes/no questions ("will this customer default?"), and regularisation is a safety brake that stops either model from reading too much into noise.

### The picture to keep in your head

Picture a scatter of dots on graph paper and a **ruler** you can slide and tilt.

- Each dot is one past example. The thing you measure on the horizontal axis (hours of sun, house size) is a **feature**: one input column. The thing on the vertical axis (cups sold, price) is the **target**: the value you want to predict.
- The ruler is the **model**. Its tilt is the **coefficient** (or **weight**): how much the prediction goes up when the feature goes up by one unit. Where it crosses the vertical axis is the **intercept**: the prediction when the feature is 0.
- For each dot, the vertical gap between the dot and the ruler is the **residual**: true value minus prediction.
- "Best" has a precise meaning: square every residual, add them up, and choose the ruler position that makes this total smallest. That total is the **sum of squared residuals**; the method is **ordinary least squares (OLS)**. Squaring makes every gap positive and punishes one big miss more than several small ones.

With more features the ruler becomes a tilted sheet you cannot draw, but the idea is identical: prediction = intercept + (weight times feature) for each feature, added up. The ruler picture breaks for yes/no targets, which is where logistic regression comes in.

### Step by step: fitting a line by hand

Four days of lemonade sales:

| Day | Hours of sun (x) | Cups sold (y) |
| --- | --- | --- |
| 1 | 1 | 3 |
| 2 | 2 | 5 |
| 3 | 3 | 6 |
| 4 | 4 | 8 |

1. Average x is (1+2+3+4)/4 = 2.5. Average y is (3+5+6+8)/4 = 5.5.
2. For each day, work out how far x and y are from their averages, and multiply: (-1.5)(-2.5) = 3.75, (-0.5)(-0.5) = 0.25, (0.5)(0.5) = 0.25, (1.5)(2.5) = 3.75. Sum: 8.
3. Square the x distances and add: 2.25 + 0.25 + 0.25 + 2.25 = 5.
4. Slope = 8 / 5 = **1.6** cups per extra hour of sun.
5. Intercept = average y minus slope times average x = 5.5 - 1.6 × 2.5 = **1.5**.

So the line is: cups = 1.5 + 1.6 × hours. Check it against the data:

| Hours | Actual | Predicted | Residual | Squared |
| --- | --- | --- | --- | --- |
| 1 | 3 | 3.1 | -0.1 | 0.01 |
| 2 | 5 | 4.7 | 0.3 | 0.09 |
| 3 | 6 | 6.3 | -0.3 | 0.09 |
| 4 | 8 | 7.9 | 0.1 | 0.01 |

The sum of squared residuals is 0.2. Try any other line, for example cups = 1 + 2 × hours (predictions 3, 5, 7, 9), and the total is 2.0, ten times worse. No straight line beats 0.2: that is what "least squares" guarantees. For a 5-hour day the line predicts 1.5 + 1.6 × 5 = 9.5 cups. Be careful with predictions far outside the hours you have seen (say 12 hours): that is **extrapolation**, and the line has no evidence there.

### From a line to a probability: logistic regression

Now a yes/no question: will a loan applicant default? Code "yes" as 1 and "no" as 0. A straight line can predict 1.7 or -0.3, meaningless as probabilities.

Logistic regression keeps the same weighted sum, now called **z** (the **log-odds**), and feeds it through the **sigmoid**, an S-shaped curve that squeezes any number into the range 0 to 1:

| z | -4 | -2 | 0 | 1.2 | 2 | 4 |
| --- | --- | --- | --- | --- | --- | --- |
| sigmoid(z) | 0.018 | 0.119 | 0.5 | 0.769 | 0.881 | 0.982 |

Large negative z means "almost surely no", z = 0 a coin flip. To make a decision you compare the probability to a **threshold**, 0.5 unless you have a reason to move it. For example, if a model computes z = 1.2 for an applicant, the probability of default is about 0.77, above 0.5, so it predicts "default".

A logistic weight says how much z changes per unit of the feature. Raise e to that weight and you get the **odds ratio**: the factor by which the odds are multiplied. An odds ratio of 2 means double the odds, not double the probability.

### Why the brake (regularisation) exists

Suppose the seller also records 50 unrelated things (shirt colour, birds seen). Some will line up with sales by pure chance, and least squares will give them weight. The model then fits the past beautifully and predicts the future badly. That is **overfitting**.

**Regularisation** adds a charge for large weights to the quantity being minimised, so a feature must genuinely reduce error to earn its weight.

- **Ridge** (also called **L2**) charges in proportion to each weight squared. Every weight shrinks towards 0 but almost never reaches it. With near-copy features, Ridge splits the weight between them.
- **Lasso** (**L1**) charges in proportion to the size of each weight. For a weak feature the cheapest option is a weight of exactly 0, so Lasso switches useless features off: free feature selection.
- **Elastic Net** mixes the two.

The strength of the charge is a **hyperparameter** (a setting you choose, not one learned from data): `alpha` in Ridge and Lasso, where bigger means stronger, and `C` in logistic regression, where bigger means *weaker*. You pick it by cross-validation (trying several values on held-out data). Weight size depends on units (grams versus kilograms), so **standardise** features to a common scale first.

### When you will meet this

- **Any "predict a number" task** (prices, demand, durations): fit plain linear regression first as a baseline.
- **Any yes/no task** (churn, fraud, default, spam): logistic regression is the standard first classifier and gives probabilities, not just labels.
- **Explaining a model**: coefficients read as "each extra unit adds this much" (linear) or "multiplies the odds by this" (logistic). They show association, not cause.
- **Many or correlated features**: Ridge to stabilise weights, Lasso when most features may be useless.
- **Warning signs**: weights that flip sign when you resample (correlated features), linear predictions below 0 or above 1 (use logistic), or a curved pattern left in the residuals (not a straight-line relationship).

## Core idea

### The model: a weighted sum

A **feature** is one input column (house size, age, income). A **target** is the value you want to predict (price). Linear regression assumes:

```
prediction = b0 + b1*x1 + b2*x2 + ... + bp*xp
```

- **b0** is the **intercept**: the prediction when every feature is 0.
- **b1 ... bp** are the **coefficients** (also called **weights**): how much the prediction changes when that feature goes up by one unit, holding the others fixed.
- The difference between the true value and the prediction is the **residual**.

With one feature this is a straight line; with two it is a flat plane; with more it is a "hyperplane" you can't draw but which behaves the same way.

### Least squares: how the weights are chosen

**Ordinary least squares (OLS)** picks the coefficients that minimise the **sum of squared residuals**. Squaring makes all errors positive and punishes big misses more than small ones. For OLS there is a closed-form answer (the "normal equations"), so fitting is a single linear-algebra step; scikit-learn's `LinearRegression` solves it with a least-squares routine rather than inverting a matrix directly, which is more numerically stable.

How do you judge the fit?

| Metric | Meaning | Good value |
| --- | --- | --- |
| **MSE** (mean squared error) | Average squared residual | Lower is better; units are target units squared |
| **RMSE** | Square root of MSE | Lower is better; same units as the target |
| **MAE** (mean absolute error) | Average absolute residual | Less sensitive to outliers than RMSE |
| **R²** (coefficient of determination) | Share of the target's variance explained | 1 is perfect, 0 equals predicting the mean, can be negative on test data |

### Assumptions (and what breaks when they fail)

OLS gives good *predictions* under fairly loose conditions, but the classical *statistical* guarantees (confidence intervals, p-values) rely on these assumptions:

1. **Linearity**: the target really changes linearly with each feature (you can add transformed features like `x²` or `log(x)` to bend this).
2. **Independent errors**: one row's residual tells you nothing about another's (often violated in time series).
3. **Constant variance** of residuals (**homoscedasticity**). If errors grow with the prediction, you see a "funnel" in a residual plot.
4. **No severe multicollinearity**: features should not be near-copies of each other. **Multicollinearity** does not hurt predictions much, but it makes individual coefficients unstable and hard to interpret.

### Regularisation: Ridge, Lasso, Elastic Net

When you have many features, or features that are correlated, OLS can **overfit**: it chases noise in the training set and generalises poorly. **Regularisation** adds a penalty on the size of the coefficients to the loss:

| Model | Penalty added to squared error | Effect | scikit-learn |
| --- | --- | --- | --- |
| **Ridge** (L2) | `alpha * sum(b_j²)` | Shrinks all coefficients smoothly towards 0; shares weight between correlated features | `Ridge(alpha=...)` |
| **Lasso** (L1) | `alpha * sum(abs(b_j))` | Pushes some coefficients to exactly 0: automatic feature selection | `Lasso(alpha=...)` |
| **Elastic Net** | Mix of both | Sparse like Lasso but more stable with correlated features | `ElasticNet(alpha=..., l1_ratio=...)` |

`alpha` is a **hyperparameter**: a setting you choose rather than learn from data. Bigger `alpha` means stronger shrinkage. Choose it with cross-validation (`RidgeCV`, `LassoCV`). The intercept is not penalised.

Because the penalty depends on coefficient size, and coefficient size depends on the feature's units, you must **standardise** features (mean 0, standard deviation 1) before regularising. Otherwise a feature measured in grams gets punished differently from the same feature in kilograms.

### Logistic regression: from a line to a probability

For a yes/no target (spam or not, default or not) a straight line is a poor fit: it can predict -0.3 or 1.7. Logistic regression computes the same weighted sum `z = b0 + b·x`, called the **logit** or **log-odds**, and passes it through the **sigmoid** function:

```
p = 1 / (1 + exp(-z))
```

The sigmoid maps any number to the range 0 to 1, so `p` can be read as the probability of the positive class. To classify, you compare `p` to a **threshold** (0.5 by default, but you can move it).

The weights are found by minimising **log loss** (also called **cross-entropy**), which heavily punishes confident wrong answers. There is no closed form, so an iterative **solver** is used (scikit-learn's default is `lbfgs`).

```mermaid
flowchart LR
  X["Features x1..xp"] --> Z["z = b0 + b·x"]
  Z --> L{"Task?"}
  L -->|regression| Y["Predict z directly"]
  L -->|classification| S["Sigmoid: p = 1/(1+e^-z)"]
  S --> T{"p >= threshold?"}
  T -->|yes| C1["Class 1"]
  T -->|no| C0["Class 0"]
```

With more than two classes, scikit-learn fits a **multinomial** (softmax) logistic regression automatically for all solvers except `liblinear`.

### Interpreting coefficients

- **Linear regression**: `b_j` = change in prediction per one-unit increase in `x_j`, others held fixed. If features are standardised, `b_j` is the change per one standard deviation, which lets you compare features.
- **Logistic regression**: `b_j` is the change in **log-odds**. `exp(b_j)` is the **odds ratio**: the factor the odds are multiplied by per unit increase. An odds ratio of 2 means "twice the odds", not "twice the probability".
- Coefficients describe association in your data, not causation.

### Regularisation in LogisticRegression (version note)

`LogisticRegression` is L2-regularised **by default**, with strength set by `C`, the *inverse* of regularisation strength (smaller `C` = stronger penalty). In scikit-learn 1.8 the `penalty` parameter was deprecated (to be removed in 1.10). The current way is:

| Want | scikit-learn 1.8+ |
| --- | --- |
| L2 (default) | `LogisticRegression(C=1.0)` (`l1_ratio=0.0`) |
| L1 | `LogisticRegression(l1_ratio=1, solver="saga")` |
| Elastic Net | `LogisticRegression(l1_ratio=0.5, solver="saga")` |
| No penalty | `LogisticRegression(C=np.inf)` |

```mermaid
flowchart TD
  A["Target type?"] -->|number| B["LinearRegression"]
  A -->|category| G["LogisticRegression"]
  B --> C{"Many or correlated features?"}
  C -->|no| B2["Plain OLS is fine"]
  C -->|yes, keep all| R["Ridge"]
  C -->|yes, want selection| La["Lasso or ElasticNet"]
  G --> H["Tune C with cross-validation"]
```

## Example

All examples use NumPy and scikit-learn (1.8 or later for example 3's API). Install with `pip install scikit-learn numpy`.

### 1. Simple: fit a line to house prices

```python
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score

size = np.array([50, 70, 80, 100, 120, 150]).reshape(-1, 1)  # m², must be 2-D: (rows, features)
price = np.array([150, 200, 230, 270, 330, 400])               # thousands

model = LinearRegression().fit(size, price)
print(f"intercept: {model.intercept_:.2f}")
print(f"slope:     {model.coef_[0]:.3f} per m²")
print(f"R² (train): {r2_score(price, model.predict(size)):.4f}")
print("price for 90 m²: ", model.predict([[90]]).round(1))
print("price for 200 m²:", model.predict([[200]]).round(1))  # extrapolation: outside the data range
```

Expected output:

```
intercept: 25.47
slope:     2.504 per m²
R² (train): 0.9983
price for 90 m²:  [250.8]
price for 200 m²: [526.2]
```

Each extra square metre adds about 2.5 thousand to the price. The 200 m² prediction is an **extrapolation**: the model has never seen a house that big, so treat it with suspicion.

### 2. Typical: Ridge and Lasso with correlated and useless features

Here the target depends only on `x1` and `x3`. `x2` is a near-copy of `x1`, and five more columns are pure noise.

```python
import numpy as np
from sklearn.linear_model import LinearRegression, Ridge, Lasso
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(0)
n = 200
x1 = rng.normal(size=n)
x2 = x1 + rng.normal(scale=0.05, size=n)      # almost identical to x1: multicollinearity
x3 = rng.normal(size=n)
noise = rng.normal(size=(n, 5))               # 5 irrelevant features
X = np.column_stack([x1, x2, x3, noise])
y = 3 * x1 + 2 * x3 + rng.normal(size=n)      # true model ignores x2 and the noise

for name, reg in [("OLS", LinearRegression()), ("Ridge", Ridge(alpha=10.0)), ("Lasso", Lasso(alpha=0.2))]:
    pipe = make_pipeline(StandardScaler(), reg).fit(X, y)   # scale first: penalties are unit-sensitive
    coefs = pipe[-1].coef_
    print(f"{name:6s}", np.round(coefs, 2) + 0.0)            # + 0.0 turns -0.0 into 0.0
```

Expected output:

```
OLS    [ 2.57  0.37  1.78 -0.07  0.2   0.06  0.07  0.08]
Ridge  [ 1.46  1.41  1.7  -0.08  0.19  0.06  0.08  0.08]
Lasso  [2.47 0.24 1.63 0.   0.   0.   0.   0.  ]
```

What to notice:

- OLS splits the `x1` effect arbitrarily between `x1` and `x2` (2.57 and 0.37). A different random sample could flip that split.
- Ridge shares the weight almost evenly between the twin features (1.46 and 1.41). It keeps every feature but shrinks them.
- Lasso sets all five noise features to exactly 0. That is feature selection for free.
- These coefficients are per standard deviation because the features were standardised.

In real work you would pick `alpha` with `RidgeCV(alphas=np.logspace(-3, 3, 13))` or `LassoCV()` instead of guessing.

### 3. Real-world: loan default with logistic regression and odds ratios

```python
import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(42)
m = 1000
income = rng.normal(60, 15, m)            # thousands per year
debt_ratio = rng.uniform(0, 1, m)         # share of income going to debt
logit = -1.0 - 0.05 * (income - 60) + 4.0 * (debt_ratio - 0.5)
default = rng.random(m) < 1 / (1 + np.exp(-logit))   # simulate yes/no outcomes from true probabilities
X = np.column_stack([income, debt_ratio])
print(f"default rate: {default.mean():.3f}")

# C=np.inf means no penalty (scikit-learn 1.8+). newton-cholesky converges fast on few features.
clf = LogisticRegression(C=np.inf, solver="newton-cholesky").fit(X, default)
b_income, b_debt = clf.coef_[0]
print(f"coef income: {b_income:.3f}  odds ratio per +10k: {np.exp(10 * b_income):.2f}")
print(f"coef debt:   {b_debt:.2f}   odds ratio per +0.1:  {np.exp(0.1 * b_debt):.2f}")

applicants = np.array([[40, 0.8], [90, 0.2]])
print("P(default):", clf.predict_proba(applicants)[:, 1].round(3))  # column 1 = class True
```

Expected output (last digit can vary slightly with solver tolerance):

```
default rate: 0.329
coef income: -0.053  odds ratio per +10k: 0.59
coef debt:   4.35   odds ratio per +0.1:  1.55
P(default): [0.79  0.019]
```

Reading it: every extra 10k of income multiplies the odds of default by about 0.59 (a 41% drop in odds); every extra 0.1 of debt ratio multiplies them by about 1.55. The model recovered the true coefficients (-0.05 and 4.0) reasonably well. A low-income, high-debt applicant gets 79% default probability; a high-income, low-debt one gets about 2%. In production you would also split into train and test sets, scale features, and choose the decision threshold from business costs rather than using 0.5.

## Pitfalls

- **Forgetting to scale before regularising.** Ridge, Lasso and penalised logistic regression treat coefficients as comparable, which only works if features share a scale. Put `StandardScaler` inside a `Pipeline` so it is fitted on training data only.
- **Reading coefficients as causes.** A positive coefficient on "ice cream sales" for predicting drownings does not mean ice cream causes drowning; both follow temperature. Coefficients are associations conditional on the other features in the model.
- **Interpreting coefficients under multicollinearity.** When features are highly correlated, individual coefficients can swing wildly or even flip sign between samples. Check correlations or the variance inflation factor, drop or combine duplicates, or use Ridge.
- **Using linear regression for a yes/no target.** It can predict impossible values below 0 or above 1. Use logistic regression (or another classifier) instead.
- **Treating 0.5 as a sacred threshold.** With imbalanced classes or unequal costs (missing a fraud is worse than a false alarm), pick the threshold from a precision-recall curve or cost analysis. scikit-learn's `TunedThresholdClassifierCV` (1.5+) can do this.
- **Mixing up `alpha` and `C`.** In `Ridge`/`Lasso`, bigger `alpha` = more regularisation. In `LogisticRegression` and SVMs, bigger `C` = *less* regularisation.
- **Ignoring non-linearity.** If a residual plot shows a curve, the linear model is missing structure. Add polynomial or log features, or try a tree model.
- **Using the deprecated `penalty=` argument in new code.** It still works in 1.8 and 1.9 with a warning but is scheduled for removal in 1.10; use `l1_ratio` and `C`.

> **Note:** Logistic regression coefficients live on the log-odds scale. Always exponentiate them (`np.exp(coef)`) to get odds ratios before explaining them to anyone, and remember odds are not probabilities.

## Revision questions

<details>
<summary>What exactly does ordinary least squares minimise, and why squares rather than absolute values?</summary>

It minimises the sum of squared residuals (true minus predicted). Squaring makes errors positive, punishes large errors more than small ones, and gives a smooth function with a closed-form solution. Absolute errors (MAE, used by median regression) are more robust to outliers but have no simple closed form.

</details>

<details>
<summary>Why does Lasso produce exactly-zero coefficients while Ridge does not?</summary>

The L1 penalty grows at the same rate however small a coefficient gets, so for a weak feature the cheapest solution is to set it to exactly zero. The L2 penalty becomes tiny near zero (it is squared), so Ridge shrinks coefficients towards zero but almost never reaches it.

</details>

<details>
<summary>What would happen if you fit Lasso on unscaled data where one feature is in millimetres and another in kilometres?</summary>

The penalty would hit the features very unequally. The kilometre feature needs a huge coefficient to matter, so it would be penalised much more and likely zeroed out even if it is important. Standardise first.

</details>

<details>
<summary>A logistic regression has coefficient 0.69 on "has_previous_claim". How do you explain it to a manager?</summary>

exp(0.69) is about 2.0, so having a previous claim roughly doubles the odds of the outcome, holding the other features fixed. It does not mean the probability doubles; that depends on the starting probability.

</details>

<details>
<summary>Why is logistic regression called a regression if it classifies?</summary>

It regresses the log-odds of the positive class on the features with a linear model. The classification only happens afterwards, when you compare the predicted probability to a threshold.

</details>

<details>
<summary>In scikit-learn 1.8+, how do you ask for an L1-penalised logistic regression, and what changes if you lower C?</summary>

Use `LogisticRegression(l1_ratio=1, solver="saga")` (or `solver="liblinear"` for binary). Lowering `C` increases regularisation strength, so more coefficients become zero and the rest shrink.

</details>

<details>
<summary>Practical task: using example 2, replace Lasso(alpha=0.2) with LassoCV(cv=5) and print the chosen alpha and coefficients. What do you expect?</summary>

```python
from sklearn.linear_model import LassoCV
pipe = make_pipeline(StandardScaler(), LassoCV(cv=5)).fit(X, y)
print(pipe[-1].alpha_, np.round(pipe[-1].coef_, 2))
```

Cross-validation typically picks a smaller alpha than 0.2, because it optimises prediction rather than sparsity, so a few noise features may keep tiny non-zero weights while `x1` and `x3` stay dominant.

</details>

## Related

- [[supervised-learning]]
- [[decision-trees-ensembles]]
- [[svm-knn-naive-bayes]]
- [[model-evaluation]]
- [[feature-engineering]]
- [[linear-algebra]]
