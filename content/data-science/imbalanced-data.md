---
title: "Imbalanced data"
summary: "What to do when one class is rare: why accuracy misleads, better metrics (precision, recall, PR curves), resampling (undersampling, oversampling, SMOTE), class weights, and threshold tuning, with leakage-safe pipelines."
parent: feature-engineering
order: 10
level: intermediate
tags: [data-science, ml, imbalanced-data, classification, smote]
updated: 2026-12-09
sources:
  - https://imbalanced-learn.org/stable/user_guide.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.utils.class_weight.compute_class_weight.html
  - https://scikit-learn.org/stable/modules/classification_threshold.html
  - https://scikit-learn.org/stable/auto_examples/model_selection/plot_precision_recall.html
  - https://jair.org/index.php/jair/article/view/10302
---

## TL;DR

In **imbalanced data** one class (the **minority**, often the one you care about: fraud, disease, churn) is far rarer than the other (the **majority**). Accuracy then hides failure, so you judge with precision, recall, F1 and precision-recall curves. To help the model, you can reweight classes, resample the training data (undersample the majority, oversample the minority, or synthesise points with SMOTE), and tune the decision threshold. Resample only inside training folds, never before splitting, and always keep the validation and test sets at the real class ratio.

## Explained simply

### The problem, before any jargon

Many of the things worth predicting are rare. Most card payments are honest, most machines do not break today, most patients screened do not have the disease. In data terms, one outcome (the **majority class**) massively outnumbers the other (the **minority class**), and the minority is usually the one you care about. That situation is **imbalanced data**.

Two things go wrong. First, the usual score, **accuracy** (the share of predictions that are correct), stops meaning anything. If 1 payment in 100 is fraud, a "model" that says "not fraud" to everything is 99% accurate and catches nothing. Second, a learning algorithm tries to make as few mistakes as possible on average, and with 99 honest examples for every fraud, the cheapest way to do that is to get good at "honest" and mostly ignore fraud.

So this topic has two halves: measure the model honestly, then nudge it to pay attention to the rare class.

### The picture to keep in your head

Imagine a security guard at a shop door. On a typical day 1,000 people walk in and 10 of them are thieves. For each person, the guard looks at them and forms a gut **score** of how suspicious they seem, from 0 to 1. The guard stops anyone whose score is above a chosen bar, the **threshold**.

Every decision lands in one of four boxes, together called the **confusion matrix**. Treat "thief" as **positive**.

- **True positive (TP)**: stopped a real thief.
- **False negative (FN)**: let a thief walk in. A miss.
- **False positive (FP)**: stopped an honest customer. A false alarm.
- **True negative (TN)**: let an honest customer in.

From these boxes come two questions that matter far more than accuracy:

- **Recall** = TP ÷ (TP + FN): of all the thieves, how many did the guard catch?
- **Precision** = TP ÷ (TP + FP): of everyone the guard stopped, how many were really thieves?

**F1** combines the two into one number (their harmonic mean, 2 × P × R ÷ (P + R)), which is high only when both are reasonable.

The shop manager has three ways to change the guard's behaviour, and each maps onto a technique:

- Tell the guard "missing a thief is 100 times worse than bothering a customer". Same visitors, new priorities. That is **class weights**.
- Train the guard on a curated set of examples with fewer honest customers, or more thief examples. That is **resampling**.
- Move the bar for stopping people up or down. That is **threshold tuning**.

### Step by step: one day at the door

1,000 visitors, 10 thieves, 990 honest customers.

1. **The lazy guard** stops nobody. TP = 0, FN = 10, FP = 0, TN = 990. Accuracy = 990 ÷ 1,000 = **99.0%**. Recall = 0 ÷ 10 = **0**. High accuracy, zero usefulness.
2. **A trained guard with the bar at 0.5.** They stop 10 people: 4 thieves and 6 customers. TP = 4, FN = 6, FP = 6, TN = 984. Accuracy = 988 ÷ 1,000 = 98.8%. Precision = 4 ÷ 10 = **0.40**. Recall = 4 ÷ 10 = **0.40**. F1 = 0.40.
3. **Same guard, bar lowered to 0.2.** Now they stop 40 people: 8 thieves and 32 customers. TP = 8, FN = 2, FP = 32, TN = 958. Accuracy = 966 ÷ 1,000 = 96.6%. Precision = 8 ÷ 40 = **0.20**. Recall = 8 ÷ 10 = **0.80**. F1 = 2 × 0.2 × 0.8 ÷ 1.0 = 0.32.

| Guard | Accuracy | Precision | Recall |
| --- | --- | --- | --- |
| Lazy | 0.990 | 0 | 0 |
| Bar at 0.5 | 0.988 | 0.40 | 0.40 |
| Bar at 0.2 | 0.966 | 0.20 | 0.80 |

Read the table carefully. The useless guard has the best accuracy. Lowering the bar doubled the thieves caught but made accuracy *worse*. Whether step 2 or step 3 is better depends on costs: if a missed thief costs far more than an annoyed customer, step 3 wins. That is a business decision, not a statistics one, and accuracy cannot make it for you.

### How each fix works

**Class weights.** The common "balanced" rule gives each class the weight total ÷ (number of classes × class count). Here that is 1,000 ÷ (2 × 990) ≈ 0.505 for honest customers and 1,000 ÷ (2 × 10) = 50 for thieves, so each thief example counts about 99 times as much during training. The data does not change. One side effect: the model's scores stop being honest probabilities (a "0.7" no longer means 70%), so if you need real probabilities you **recalibrate** afterwards.

**Resampling** changes the training set itself. **Undersampling** throws away majority rows (for example, keep 50 customers per 10 thieves); it is fast but loses information. **Oversampling** repeats minority rows; it keeps everything but the model may memorise those exact rows. **SMOTE** creates new, in-between minority examples: take a thief example, pick one of its nearest thief neighbours, and place a new point part-way along the line between them. With two features, a point at (2, 4), a neighbour at (4, 8) and a random fraction 0.25, the new point is (2 + 0.25 × 2, 4 + 0.25 × 4) = (2.5, 5).

**Threshold tuning** keeps the model and moves the bar, exactly as in steps 2 and 3. The default 0.5 assumes the classes are balanced and the two mistakes cost the same, which is rarely true. It is often the simplest fix that works.

### The one rule you must not break

Split your data into training and test sets *first*, and resample only the training part. The test set must keep the real 1-in-100 mix, because that is what the model will face. If you run SMOTE before splitting, new points built from a test-set thief end up in training, the model has effectively seen the answer, and your scores look better than they are. This mistake is called **leakage**. Pick the threshold on validation data, never on the test set.

### How to spot it

- The positive class is a few percent or less of your rows: check the class counts before anything else.
- A model reports 98 to 99% accuracy on a rare-event problem: compare it with "always predict the majority" before celebrating.
- A model with an impressive ROC-AUC still floods you with false alarms: look at precision and the precision-recall curve instead.
- Results that collapse in production after looking great offline: check whether resampling happened before the split.
- Someone asks "is this model good?": ask back which mistake costs more, a miss or a false alarm.

## Core idea

### What counts as imbalanced

The **class imbalance ratio** compares class sizes. 60/40 is mild and usually needs nothing special. 90/10 is moderate. 99/1 or 99.9/0.1 is severe, typical for fraud, machine failure, rare diseases, click-through and conversion. Imbalance is not a bug in your data; it reflects reality. The problem is that training algorithms optimise average loss, and with 99% negatives the cheapest way to lower the loss is to be right about negatives and mostly ignore positives.

### Why accuracy misleads

**Accuracy** is correct predictions divided by all predictions. If only 1% of transactions are fraud, a model that says "not fraud" for everything scores 99% accuracy while catching zero fraud. That useless model is the **baseline** to beat. This is the **accuracy paradox**.

Use the **confusion matrix** counts, with the rare class as "positive":

| | Predicted positive | Predicted negative |
| --- | --- | --- |
| **Actually positive** | TP (true positive) | FN (false negative, missed case) |
| **Actually negative** | FP (false positive, false alarm) | TN (true negative) |

- **Recall** (sensitivity, true positive rate) = TP / (TP + FN): of all real positives, how many did we catch?
- **Precision** = TP / (TP + FP): of all alarms, how many were real?
- **F1** = harmonic mean of precision and recall; **F-beta** weights recall more (beta > 1) or precision more (beta < 1).
- **Balanced accuracy** = average recall over classes; **Matthews correlation coefficient (MCC)** is a single score robust to imbalance; **Cohen's kappa** measures agreement beyond chance.

Which error costs more decides the metric. Missing a cancer (FN) is worse than an extra screening (FP): favour recall. Blocking a legitimate customer (FP) may cost more than a missed small fraud: favour precision. See [[model-evaluation]] for the full menu.

### ROC curve vs precision-recall curve

A classifier usually outputs a **probability** or score. A **threshold** turns it into a class: predict positive when score >= threshold. Sweeping the threshold from 1 to 0 traces curves:

- **ROC curve**: true positive rate (recall) vs false positive rate. **ROC-AUC** = probability a random positive is ranked above a random negative.
- **Precision-recall (PR) curve**: precision vs recall. **Average precision (AP)** summarises it.

With severe imbalance, ROC-AUC can look great (0.95) while precision is dreadful, because the false positive rate divides by the huge negative count: 1,000 false alarms among 1,000,000 negatives is a tiny 0.1% rate but may swamp 100 true positives. The PR curve has no true-negative term, so it exposes this. Its **no-skill baseline** is a horizontal line at the positive prevalence (1% here), not 0.5. Prefer PR curves and AP when positives are rare and you care about them.

```mermaid
flowchart TD
  A["Imbalanced problem"] --> B["Pick metrics:<br/>recall, precision, PR-AUC"]
  B --> C["Split first, keep<br/>test at real ratio"]
  C --> D["Try class weights"]
  D --> E{"Good enough?"}
  E -->|no| F["Add resampling inside<br/>training folds only"]
  E -->|yes| G["Tune threshold"]
  F --> G
  G --> H["Check calibration and<br/>evaluate on test set"]
```

### Fixing it at the data level: resampling

**Resampling** changes the training set's class mix.

**Random undersampling** deletes majority rows until classes are closer (for example 1:1 or 1:3). It is fast and shrinks training time, but throws information away. Smarter variants delete only majority points that are redundant or noisy: **Tomek links** (remove majority points that are the nearest neighbour of a minority point), **Edited Nearest Neighbours**, **NearMiss**.

**Random oversampling** duplicates minority rows. It keeps all information but copies make the model memorise those exact points, which encourages overfitting.

**SMOTE** (Synthetic Minority Over-sampling Technique, Chawla et al. 2002) creates new, plausible minority points instead of copies. For a minority sample `x`, pick one of its `k` nearest minority neighbours `x_nn` (default `k_neighbors=5`), pick a random number `u` between 0 and 1, and create `x_new = x + u * (x_nn - x)`: a point somewhere on the line segment between them. Variants: **Borderline-SMOTE** (focus near the class boundary), **ADASYN** (more samples where the minority is hard to learn), **SMOTENC** (handles categorical columns), and combinations like SMOTE + Tomek or SMOTE + ENN that oversample then clean.

SMOTE needs numeric, scaled features (distances must make sense), can generate points in overlapping regions that blur the boundary, and can amplify noise. It often helps linear models and neural networks less than people expect, and it frequently does **not** beat simple class weights or threshold tuning with strong tree models such as gradient boosting. Treat it as one option to cross-validate, not a default.

```mermaid
flowchart LR
  subgraph Before
    M1["Majority: 990"]
    N1["Minority: 10"]
  end
  Before --> U["Undersample majority<br/>990 to 50"]
  Before --> O["Oversample minority<br/>10 to 50 with SMOTE"]
  U --> R["Training set:<br/>50 vs 10"]
  O --> R2["Training set:<br/>990 vs 50"]
```

**The golden rule of resampling:** split first, resample only the **training** portion, and leave validation and test sets untouched. If you SMOTE before splitting, synthetic points built from a minority row can land in training while that row itself is in validation: leakage that inflates scores. In cross-validation, use the `imbalanced-learn` **Pipeline** (`imblearn.pipeline.Pipeline`), which applies samplers only when fitting, not when predicting or scoring.

### Fixing it at the algorithm level: class weights

**Class weights** make mistakes on the minority class cost more in the loss, with no change to the data. In scikit-learn many estimators accept `class_weight="balanced"`, which sets each class's weight to `n_samples / (n_classes * class_count)`. With 9,900 negatives and 100 positives out of 10,000 rows the weights are 0.505 for the majority and 50.0 for the minority. A positive example then counts 99 times as much as a negative. Equivalents elsewhere: `scale_pos_weight` in XGBoost (set to negatives / positives), `is_unbalance` or `scale_pos_weight` in LightGBM, `class_weights` or `auto_class_weights="Balanced"` in CatBoost, and `sample_weight` in `fit` for any estimator that supports it.

Weights raise recall but distort the predicted probabilities: the model's "0.7" no longer means 70%. If you need real probabilities (for expected-cost decisions, ranking, risk scores), **recalibrate** afterwards with `CalibratedClassifierCV` or isotonic/Platt scaling.

### Threshold tuning

The default 0.5 threshold assumes balanced classes and equal costs, which is rarely true. **Threshold tuning** keeps the model fixed and moves the cut-off to pick the precision-recall trade-off you need:

- Choose the threshold maximising F1 (or F2) on validation data.
- Or find the threshold giving at least 90% recall with the best precision.
- Or minimise expected cost: `cost = c_fn * FN + c_fp * FP` with business costs.

Use **validation** data (or cross-validated predictions), never the test set, to pick it. scikit-learn 1.5 added `TunedThresholdClassifierCV`, which wraps a classifier and picks the best cutoff for a chosen metric by cross-validation; `FixedThresholdClassifier` applies a threshold you set. Threshold tuning alone often recovers most of what resampling promises, at no data distortion.

### Putting it together

A sensible order of attack: (1) stratified splits and the right metric; (2) a strong baseline with and without `class_weight`; (3) threshold tuning; (4) only then try resampling variants inside a pipeline; (5) consider collecting more minority data or better features, which beats any trick. Also remember **stratification** so every fold has minority examples (see [[cross-validation-tuning]]).

## Example

### Example 1: The accuracy trap in numbers (pure Python)

10,000 transactions, 100 fraudulent. Compare a lazy "never fraud" rule with a real model that catches 60 of the 100 frauds but raises 120 false alarms.

```python
n_pos, n_neg = 100, 9900

def report(name, tp, fn, fp, tn):
    total = tp + fn + fp + tn
    acc = (tp + tn) / total
    prec = tp / (tp + fp) if tp + fp else 0.0     # avoid dividing by zero
    rec = tp / (tp + fn)
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
    print(f"{name:12s} acc={acc:.3f} precision={prec:.3f} recall={rec:.3f} f1={f1:.3f}")

report("always-no", tp=0, fn=100, fp=0, tn=9900)     # predicts the majority class
report("real model", tp=60, fn=40, fp=120, tn=9780)  # catches 60 of 100 frauds

# Class weights that scikit-learn's "balanced" would use: n / (k * count)
n = n_pos + n_neg
print("weights:", round(n / (2 * n_neg), 3), "for majority,", n / (2 * n_pos), "for minority")
```

Expected output:

```text
always-no    acc=0.990 precision=0.000 recall=0.000 f1=0.000
real model   acc=0.984 precision=0.333 recall=0.600 f1=0.429
weights: 0.505 for majority, 50.0 for minority
```

The useless rule has the higher accuracy (0.990 versus 0.984). Only recall and F1 reveal which model is actually doing work.

### Example 2: Sweep the threshold (pure Python)

Ten scored examples, four of them truly positive. Watch the precision-recall trade-off as the cut-off moves.

```python
# (model score, true label) sorted for readability
rows = [(0.90, 1), (0.80, 1), (0.70, 0), (0.60, 1), (0.50, 0),
        (0.40, 0), (0.30, 1), (0.20, 0), (0.10, 0), (0.05, 0)]

for t in [0.75, 0.55, 0.35, 0.15]:
    tp = sum(1 for s, y in rows if s >= t and y == 1)   # flagged and truly positive
    fp = sum(1 for s, y in rows if s >= t and y == 0)   # flagged but negative
    fn = sum(1 for s, y in rows if s < t and y == 1)    # positive but missed
    precision = tp / (tp + fp)
    recall = tp / (tp + fn)
    print(f"threshold {t:.2f}: TP={tp} FP={fp} FN={fn} "
          f"precision={precision:.2f} recall={recall:.2f}")
```

Expected output:

```text
threshold 0.75: TP=2 FP=0 FN=2 precision=1.00 recall=0.50
threshold 0.55: TP=3 FP=1 FN=1 precision=0.75 recall=0.75
threshold 0.35: TP=3 FP=3 FN=1 precision=0.50 recall=0.75
threshold 0.15: TP=4 FP=4 FN=0 precision=0.50 recall=1.00
```

Moving the threshold down buys recall and pays in precision. A hospital screening test would choose the last row, a spam filter that must not lose real mail would choose the first.

### Example 3: Class weights, SMOTE in a leakage-safe pipeline, and tuned threshold

```python
# pip install scikit-learn imbalanced-learn
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline   # NOT sklearn's Pipeline
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, classification_report
from sklearn.model_selection import (StratifiedKFold, TunedThresholdClassifierCV,
                                     cross_val_score, train_test_split)
from sklearn.preprocessing import StandardScaler

# Synthetic data: 2,000 rows, about 3% positives
X, y = make_classification(n_samples=2000, n_features=10, n_informative=4,
                           weights=[0.97, 0.03], flip_y=0.01, random_state=0)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25,
                                          stratify=y, random_state=0)   # keeps the 3%
cv = StratifiedKFold(5, shuffle=True, random_state=0)

candidates = {
    "plain": RandomForestClassifier(random_state=0),
    "class_weight": RandomForestClassifier(class_weight="balanced_subsample",
                                           random_state=0),
    "smote": ImbPipeline([                      # SMOTE runs on training folds only
        ("scale", StandardScaler()),            # SMOTE uses distances, so scale first
        ("smote", SMOTE(k_neighbors=5, random_state=0)),
        ("clf", LogisticRegression(max_iter=1000)),
    ]),
}
for name, est in candidates.items():
    ap = cross_val_score(est, X_tr, y_tr, cv=cv, scoring="average_precision")
    print(f"{name:13s} CV average precision = {ap.mean():.2f}")

# Tune the decision threshold for F1 by cross-validation (scikit-learn >= 1.5)
tuned = TunedThresholdClassifierCV(
    RandomForestClassifier(class_weight="balanced_subsample", random_state=0),
    scoring="f1", cv=cv).fit(X_tr, y_tr)
print("best threshold:", round(float(tuned.best_threshold_), 2))

# Final, one-time look at the untouched test set
print("test AP:", round(average_precision_score(y_te, tuned.predict_proba(X_te)[:, 1]), 2))
print(classification_report(y_te, tuned.predict(X_te), digits=2))
```

Expected output (approximate, depends on versions and seeds):

```text
plain         CV average precision = 0.7x
class_weight  CV average precision = 0.7x
smote         CV average precision = 0.5x to 0.7x
best threshold: 0.3x      # typically below 0.5 for the rare class
test AP: 0.7x
              precision    recall  f1-score   support
           0       0.9x      0.99      0.99       485
           1       0.8x      0.6x      0.7x        15
```

Note the 500 test rows contain only about 15 positives, so every number here is noisy. That is typical of imbalanced problems and a reason to use repeated stratified CV. Do not expect SMOTE to beat the simpler options; compare them, as above.

## Pitfalls

- **Judging with accuracy or ROC-AUC alone.** Both can look excellent on a useless model. Fix: report precision, recall, F1 and average precision, compared to the "always majority" and prevalence baselines.
- **Resampling before splitting.** Synthetic or duplicated rows leak into validation. Fix: resample only inside training folds, using an `imblearn` Pipeline.
- **Resampling the test set.** It no longer reflects production. Fix: keep validation and test at the natural class ratio.
- **Treating SMOTE as magic.** It can add noise and does not fix missing information. Fix: compare against class weights and threshold tuning; use SMOTENC for categorical data and scale numeric features first.
- **Using weighted or resampled probabilities as true probabilities.** They are shifted. Fix: recalibrate, or only use them for ranking and thresholding.
- **Tuning the threshold on the test set.** That leaks. Fix: choose it on validation data or with cross-validated predictions, then test once.
- **Too few minority examples to evaluate.** A test set with 15 positives gives wild estimates. Fix: stratified, repeated CV, confidence intervals, and collecting more minority data.

> **Note:** If your minority class has fewer than a few dozen examples, consider whether this is really classification. **Anomaly detection** (isolation forest, one-class models) and rule-based or human-in-the-loop systems can work better than a supervised model with almost no positives.

## Revision questions

<details>
<summary>Why is accuracy a poor metric for imbalanced data, and what should you use instead?</summary>

A model that always predicts the majority class gets high accuracy (99% with 1% positives) while detecting nothing. Use metrics focused on the minority class: recall, precision, F1 or F-beta, average precision (PR-AUC), balanced accuracy or MCC, and compare them to the always-majority and prevalence baselines.

</details>

<details>
<summary>Why prefer a precision-recall curve over a ROC curve when positives are rare?</summary>

ROC's false positive rate divides by the huge number of negatives, so even many false alarms look like a small rate and ROC-AUC stays high. The PR curve uses precision, which directly shows what fraction of alarms are real, and it has no true-negative term. Its baseline equals the prevalence, so it reflects how hard the problem really is.

</details>

<details>
<summary>How does SMOTE work and what are its risks?</summary>

For a minority sample, SMOTE picks one of its k nearest minority neighbours and creates a new point at a random position on the line between them. It adds variety instead of duplicates. Risks: it needs scaled numeric features, can create points in overlapping regions or amplify noise, does not add real information, and must be applied only to training data inside the cross-validation loop.

</details>

<details>
<summary>What do class weights do and how do they compare with resampling?</summary>

They make errors on the minority class count more in the loss (for example `class_weight="balanced"` sets weight n / (k * class_count)), so the model pays more attention to rare cases without changing the data. They are simple, cheap and avoid duplicates or synthetic points, but shift predicted probabilities, so recalibrate if you need real probabilities.

</details>

<details>
<summary>How and on which data do you choose a classification threshold?</summary>

Take predicted probabilities for validation data (or cross-validated predictions), sweep thresholds, and pick the one that optimises your goal: maximum F1, minimum recall target with best precision, or minimum expected cost. Do it on validation data, never the test set, then evaluate once on the test set. scikit-learn 1.5's `TunedThresholdClassifierCV` automates this.

</details>

<details>
<summary>Why must resampling happen inside cross-validation folds?</summary>

If you oversample before splitting, copies or synthetic neighbours of a minority row can appear in training while the original row is in validation, so the model effectively sees its test data. Resampling inside each training fold, via an imbalanced-learn Pipeline, keeps validation folds untouched and the estimate honest.

</details>

## Related

- [[feature-engineering]] for the parent topic on preparing inputs
- [[model-evaluation]] for precision, recall, F1 and curves in depth
- [[cross-validation-tuning]] for stratified splits and pipelines that prevent leakage
- [[gradient-boosting]] for `scale_pos_weight` and boosted classifiers on skewed data
- [[supervised-learning]] for the classifiers that these techniques are applied to
- [[scikit-learn]] for estimators, pipelines and the tuned-threshold wrapper
- [[time-series]] for rare-event problems where order also matters
