---
title: "Model evaluation and metrics"
summary: "How to measure a model honestly: the confusion matrix, accuracy, precision, recall, F1, thresholds, ROC-AUC and PR-AUC for classifiers; MAE, RMSE, R-squared and MAPE for regression; cross-validation; and choosing the metric that matches the real cost of mistakes."
parent: ml-fundamentals
order: 10
level: intermediate
tags: [ml, metrics]
updated: 2026-12-06
sources:
  - https://scikit-learn.org/stable/modules/model_evaluation.html
  - https://scikit-learn.org/stable/modules/cross_validation.html
  - https://scikit-learn.org/stable/modules/classification_threshold.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.metrics.average_precision_score.html
  - https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall
---

## TL;DR

A **metric** turns "how good is this model?" into a number, and the right number depends on what mistakes cost. For classification, start from the **confusion matrix** (true/false positives and negatives); **precision** asks "when the model says yes, how often is it right?", **recall** asks "of all real yeses, how many did it find?", and **F1** balances them. **ROC-AUC** and **PR-AUC** judge the model's ranking across all **thresholds**. For regression, **MAE** is the average error, **RMSE** punishes big misses more, and **R-squared** compares against predicting the mean. Measure on data the model never trained on, ideally with **cross-validation**, and always compare with a baseline.

## Core idea

### Why "accuracy" is not enough

**Accuracy** is the share of predictions that are correct. It is easy to understand and often misleading. If 1% of card transactions are fraud, a model that always says "not fraud" is 99% accurate and catches nothing. This is the **class imbalance** problem: when one class is rare, accuracy is dominated by the common class. You need metrics that look at each kind of mistake separately.

### The confusion matrix

For a **binary classifier** (two classes), call the class you care about **positive** (fraud, disease, churn) and the other **negative**. Every prediction falls into one of four cells:

| | Predicted negative | Predicted positive |
| --- | --- | --- |
| **Actually negative** | **TN** (true negative) | **FP** (false positive, "false alarm", Type I error) |
| **Actually positive** | **FN** (false negative, "miss", Type II error) | **TP** (true positive) |

From these four counts:

| Metric | Formula | Question it answers |
| --- | --- | --- |
| **Accuracy** | (TP + TN) / all | How often is it right overall? |
| **Precision** | TP / (TP + FP) | When it says positive, how often is it correct? |
| **Recall** (sensitivity, true positive rate) | TP / (TP + FN) | Of all actual positives, how many did it catch? |
| **Specificity** (true negative rate) | TN / (TN + FP) | Of all actual negatives, how many did it correctly clear? |
| **False positive rate** | FP / (FP + TN) | Of all negatives, how many raised a false alarm? (= 1 - specificity) |
| **F1 score** | 2 x precision x recall / (precision + recall) | One number balancing precision and recall |

F1 is the **harmonic mean** of precision and recall, which is pulled towards the smaller of the two: a model with precision 1.0 and recall 0.1 gets F1 of about 0.18, not 0.55. The **F-beta** score generalises it: beta > 1 weights recall more (F2 for screening), beta < 1 weights precision more.

### Precision vs recall: it depends on the cost

| Situation | Costlier mistake | Prioritise |
| --- | --- | --- |
| Cancer screening | missing a cancer (FN) | recall |
| Spam filter | hiding a real email (FP) | precision |
| Fraud alerts sent to a small review team | wasting reviewers on false alarms (FP), but also missing fraud (FN) | precision at a fixed workload, or a cost-weighted metric |
| Search results, top 10 | irrelevant results at the top | precision at k |

### Scores and thresholds

Most classifiers output a **score** or **probability** (from `predict_proba` in scikit-learn), and a **threshold** turns it into a yes/no. `predict()` uses 0.5 by default for binary probabilities. Lowering the threshold flags more cases: recall goes up, precision usually goes down. Raising it does the opposite. The threshold is a business decision, not a model property, so tune it on validation data for the trade-off you need. scikit-learn 1.5 added `TunedThresholdClassifierCV` to choose a threshold by cross-validation, and `FixedThresholdClassifier` to set one explicitly.

### Threshold-free metrics: ROC-AUC and PR-AUC

To judge the model's ranking independently of any one threshold, sweep all thresholds:

- The **ROC curve** (receiver operating characteristic) plots recall (true positive rate) against false positive rate. **ROC-AUC** is the area under it, from 0.5 (random ranking) to 1.0 (perfect). It has a neat meaning: the probability that a randomly chosen positive gets a higher score than a randomly chosen negative.
- The **precision-recall (PR) curve** plots precision against recall. Its area is summarised by **average precision (AP)**, also called PR-AUC. A random model's AP equals the **prevalence** (share of positives), so the baseline is different for every dataset.

With heavy class imbalance, ROC-AUC can look excellent while precision is poor, because the false positive rate divides by the huge number of negatives. PR-AUC focuses on the positive class and is usually more informative for rare events.

**Log loss** (cross-entropy) and the **Brier score** evaluate the probabilities themselves; use them when you need well-**calibrated** probabilities (a predicted 0.8 should be right about 80% of the time).

### Multiclass

With more than two classes, precision, recall and F1 are computed per class and then averaged. **Macro** average treats every class equally (good when small classes matter); **weighted** average weights by class size; **micro** average pools all counts (for single-label problems it equals accuracy). `classification_report` in scikit-learn prints all of them.

### Regression metrics

Here the **error** (or **residual**) is prediction minus actual value.

| Metric | Formula (in words) | Units | Behaviour |
| --- | --- | --- | --- |
| **MAE** (mean absolute error) | average of absolute errors | target units | treats every unit of error equally; robust to outliers |
| **MSE** (mean squared error) | average of squared errors | squared units | heavily punishes large errors |
| **RMSE** (root MSE) | square root of MSE | target units | like MSE but readable; always >= MAE |
| **R-squared** (coefficient of determination) | 1 - (model squared error / squared error of predicting the mean) | none | 1 is perfect, 0 is no better than the mean, negative is worse |
| **MAPE** (mean absolute percentage error) | average of abs(error) / abs(actual) | percent | scale-free; explodes when actuals are near zero |

The gap between RMSE and MAE tells you something: if RMSE is much larger than MAE, a few large errors dominate.

### Honest evaluation: hold-out and cross-validation

Metrics are only meaningful on data the model did not train on. **Hold-out evaluation** uses one validation split. **k-fold cross-validation** splits training data into k folds and rotates which fold is used for validation, giving k scores whose mean and spread are more reliable than one split.

```mermaid
flowchart LR
  D["Training data"] --> F1["Fold 1: validate, folds 2-5 train"]
  D --> F2["Fold 2: validate, others train"]
  D --> F3["Fold 3: validate, others train"]
  D --> F4["Fold 4: validate, others train"]
  D --> F5["Fold 5: validate, others train"]
  F1 --> S["Mean and std of 5 scores"]
  F2 --> S
  F3 --> S
  F4 --> S
  F5 --> S
  S --> T["Final check on held-out test set"]
```

Variants: **StratifiedKFold** keeps class ratios per fold (scikit-learn uses it automatically for classifiers when you pass `cv=5`), **GroupKFold** keeps an entity's rows together, **TimeSeriesSplit** always validates on later data than it trains on. **Nested cross-validation** (an inner loop for tuning inside an outer loop for scoring) gives an unbiased estimate when you also tune hyperparameters.

### Choosing a metric

```mermaid
flowchart TD
  A{"What are you predicting?"} -->|a number| R{"Do big errors matter much more?"}
  R -->|yes| R1[RMSE]
  R -->|no, or outliers present| R2[MAE]
  R -->|need relative error| R3["MAPE, if no zeros"]
  A -->|a class| C{"Are classes balanced?"}
  C -->|yes, equal costs| C1["Accuracy, F1"]
  C -->|no| C2{"Which mistake costs more?"}
  C2 -->|missing positives| C3["Recall, F2, PR-AUC"]
  C2 -->|false alarms| C4["Precision"]
  C2 -->|need good ranking| C5["ROC-AUC or PR-AUC"]
```

Report the main metric plus one or two supporting ones, always next to a baseline.

## Explained simply

Imagine an airport metal detector. Each passenger is either carrying something dangerous (positive) or not (negative).

- **Recall**: of all the dangerous items that passed through, how many did the detector beep for? A detector that beeps for everyone has perfect recall.
- **Precision**: of all the beeps, how many were real? A detector that beeps for everyone has terrible precision, and the queue grinds to a halt.
- **Threshold**: the sensitivity dial. Turn it up and you catch more items but stop more innocent people.
- **ROC-AUC**: how good the detector's underlying "suspicion reading" is, regardless of where you set the dial.
- **Accuracy**: almost meaningless here. If 1 in 10,000 passengers carries something, a broken detector that never beeps is 99.99% accurate.

For predicting numbers, think of a weather forecaster. **MAE** is "on average I am off by 2 degrees". **RMSE** is the same idea but a forecaster who is usually perfect and once misses by 15 degrees gets punished hard, which is right if that one miss ruined a wedding.

## Example

The classification examples use scikit-learn (`pip install scikit-learn`, 1.4 or newer for `root_mean_squared_error`). All numbers shown were checked by computing the same formulas by hand with NumPy.

The data: a model scored 20 customers for churn risk; 7 actually churned (positive class = 1).

```python
import numpy as np

y_true  = np.array([1, 0, 1, 1, 0, 0, 1, 0, 0, 0,  1, 0, 0, 1, 0, 0, 0, 1, 0, 0])
y_score = np.array([0.92, 0.10, 0.75, 0.45, 0.30, 0.05, 0.88, 0.55, 0.20, 0.15,
                    0.35, 0.62, 0.08, 0.81, 0.40, 0.12, 0.25, 0.68, 0.18, 0.03])
```

### 1. Simple: confusion matrix and the basic metrics

```python
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_score, recall_score)

y_pred = (y_score >= 0.5).astype(int)        # the default threshold
print(confusion_matrix(y_true, y_pred))      # rows: actual 0, 1; columns: predicted 0, 1
print("accuracy ", accuracy_score(y_true, y_pred))
print("precision", round(precision_score(y_true, y_pred), 3))
print("recall   ", round(recall_score(y_true, y_pred), 3))
print("f1       ", round(f1_score(y_true, y_pred), 3))
```

```text
[[11  2]
 [ 2  5]]
accuracy  0.8
precision 0.714
recall    0.714
f1        0.714
```

Reading the matrix: 11 TN, 2 FP (customers flagged who stayed), 2 FN (churners missed: their scores were 0.45 and 0.35), 5 TP. Precision is 5 / (5 + 2) and recall is 5 / (5 + 2), so both are 0.714. A "nobody churns" baseline would score accuracy 0.65 (13 of 20) with recall 0.

### 2. Typical: moving the threshold, and threshold-free metrics

```python
from sklearn.metrics import average_precision_score, roc_auc_score

for th in [0.3, 0.4, 0.5, 0.6, 0.7]:
    y_pred = (y_score >= th).astype(int)
    print(f"th={th}  precision={precision_score(y_true, y_pred):.3f}  "
          f"recall={recall_score(y_true, y_pred):.3f}  f1={f1_score(y_true, y_pred):.3f}")

print("ROC-AUC:", round(roc_auc_score(y_true, y_score), 3))            # uses scores, not labels
print("PR-AUC (AP):", round(average_precision_score(y_true, y_score), 3))
print("AP of a random model would be about", y_true.mean())          # the prevalence
```

```text
th=0.3  precision=0.636  recall=1.000  f1=0.778
th=0.4  precision=0.667  recall=0.857  f1=0.750
th=0.5  precision=0.714  recall=0.714  f1=0.714
th=0.6  precision=0.833  recall=0.714  f1=0.769
th=0.7  precision=1.000  recall=0.571  f1=0.727
ROC-AUC: 0.945
PR-AUC (AP): 0.921
AP of a random model would be about 0.35
```

The same model gives very different precision and recall depending on the threshold. If a retention call is cheap and losing a customer is expensive, choose 0.3: you catch every churner at the cost of 4 unnecessary calls. If calls are expensive, 0.7 gives zero wasted calls but misses 3 churners. ROC-AUC of 0.945 means that in about 94.5% of (churner, non-churner) pairs the churner got the higher score. In a real project you would pick the threshold on validation data and confirm it on the test set.

### 3. Real-world: regression metrics that disagree

Two models predict delivery times in minutes. Model A is always a little off; model B is perfect except for one huge miss.

```python
import numpy as np
from sklearn.metrics import (mean_absolute_error, mean_absolute_percentage_error,
                             r2_score, root_mean_squared_error)

y_true = np.array([30, 45, 25, 60, 40, 35, 50, 28])
pred_a = np.array([32, 41, 27, 55, 43, 33, 52, 30])   # small errors everywhere
pred_b = np.array([30, 45, 25, 60, 40, 35, 50, 58])   # perfect, except 58 instead of 28

for name, pred in [("A", pred_a), ("B", pred_b)]:
    print(name,
          "MAE", round(mean_absolute_error(y_true, pred), 2),
          "RMSE", round(root_mean_squared_error(y_true, pred), 2),   # sklearn >= 1.4
          "R2", round(r2_score(y_true, pred), 3),
          "MAPE", f"{mean_absolute_percentage_error(y_true, pred):.1%}")  # returns a fraction
```

```text
A MAE 2.75 RMSE 2.96 R2 0.931 MAPE 7.0%
B MAE 3.75 RMSE 10.61 R2 0.111 MAPE 13.4%
```

By MAE the models look similar (2.75 vs 3.75 minutes). RMSE exposes B's single 30-minute miss (10.61 vs 2.96), and R-squared says B is barely better than always predicting the average. Which model is better depends on the business: if one wildly late estimate means an angry customer, RMSE is the right lens and A wins clearly.

To get any of these metrics with cross-validation, pass their scorer names to `cross_validate`, for example `scoring=["neg_root_mean_squared_error", "neg_mean_absolute_error", "r2"]`. scikit-learn scorers follow a "higher is better" rule, so error metrics come back negated: flip the sign before reporting.

## Pitfalls

- **Using accuracy on imbalanced data.** A 99%-accurate fraud model may catch nothing. Look at the confusion matrix, precision, recall and PR-AUC, and compare with the majority-class baseline.
- **Treating 0.5 as a law.** The default threshold ignores your costs. Tune the threshold on validation data (or with `TunedThresholdClassifierCV`) for the trade-off you need.
- **Passing labels instead of scores to AUC functions.** `roc_auc_score(y_true, y_pred)` with hard 0/1 predictions measures one point, not the curve. Pass `predict_proba(X)[:, 1]` or `decision_function(X)`.
- **Forgetting the negative sign of scikit-learn error scorers.** `cross_val_score(..., scoring="neg_mean_absolute_error")` returns negative numbers; a value of -3.2 means MAE 3.2.
- **Reporting a single split.** One lucky split can be several points better than average. Use cross-validation and report the mean and the spread.
- **Tuning on the test set.** Choosing a threshold, features or hyperparameters by test score makes the test score optimistic. Tune on validation or CV, test once.
- **MAPE with near-zero actuals.** Dividing by tiny values produces enormous percentages. Use MAE, or a weighted or symmetric alternative, when the target can be close to zero.
- **Comparing models across different splits.** Scores are only comparable on the same data. Fix the CV splitter (`KFold(..., shuffle=True, random_state=0)`) when comparing models.

> **Note:** Pick the metric before you build the model, by asking which mistake is more expensive. A model can only be "good" relative to a metric, a baseline and the data it was evaluated on.

## Revision questions

<details>
<summary>Define precision and recall in terms of the confusion matrix.</summary>

Precision = TP / (TP + FP): the share of predicted positives that are truly positive. Recall = TP / (TP + FN): the share of actual positives that the model found.

</details>

<details>
<summary>Why can a model with 99% accuracy be useless?</summary>

With class imbalance, predicting the majority class for every case already gives high accuracy. Such a model has zero recall for the rare class, which is usually the one you care about.

</details>

<details>
<summary>What happens to precision and recall when you lower the classification threshold?</summary>

More cases are predicted positive, so recall usually rises (fewer misses) and precision usually falls (more false alarms).

</details>

<details>
<summary>When is PR-AUC more informative than ROC-AUC?</summary>

When the positive class is rare. ROC-AUC's false positive rate divides by the large number of negatives, so it can stay high even when many flagged cases are false alarms; PR-AUC focuses on precision for the positive class.

</details>

<details>
<summary>Two regression models have similar MAE but very different RMSE. What does that tell you?</summary>

The one with higher RMSE has a few large errors, because RMSE squares errors before averaging. If large misses are costly, prefer the model with lower RMSE.

</details>

<details>
<summary>Practical: given `y_true` and `y_score` arrays, find the threshold that maximises F1 using scikit-learn.</summary>

```python
from sklearn.metrics import precision_recall_curve
p, r, th = precision_recall_curve(y_true, y_score)
f1 = 2 * p * r / (p + r + 1e-12)
best = th[f1[:-1].argmax()]   # last p, r pair has no threshold
```

Do this on validation data, not on the test set.

</details>

## Related

- [[ml-fundamentals]]
- [[scikit-learn]]
- [[feature-engineering]]
- [[inferential-statistics]]
- [[ai-engineering/evals]]
