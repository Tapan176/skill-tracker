---
title: "Gradient boosting: XGBoost, LightGBM and CatBoost"
summary: "How boosting builds many small trees in sequence, each correcting the last, step by step; the three main libraries (XGBoost, LightGBM, CatBoost), key hyperparameters, early stopping, and how it compares with random forests."
parent: supervised-learning
order: 40
level: intermediate
tags: [data-science, ml, gradient-boosting, xgboost, lightgbm, catboost]
updated: 2026-12-08
sources:
  - https://xgboost.readthedocs.io/en/stable/tutorials/model.html
  - https://xgboost.readthedocs.io/en/stable/parameter.html
  - https://lightgbm.readthedocs.io/en/stable/Parameters-Tuning.html
  - https://catboost.ai/docs/en/concepts/python-reference_catboostclassifier
  - https://scikit-learn.org/stable/modules/ensemble.html#histogram-based-gradient-boosting
---

## TL;DR

**Gradient boosting** builds a strong predictor by adding many small decision trees one at a time, where each new tree is trained to fix the errors the current ensemble still makes. A **learning rate** scales every tree's contribution, and **early stopping** halts adding trees when validation error stops improving. XGBoost, LightGBM and CatBoost are fast, regularised implementations, and on tabular data they are usually the strongest default model, often ahead of random forests, though they need more careful tuning.

## Core idea

### Boosting: learning from mistakes

An **ensemble** combines many models into one. There are two main styles:

- **Bagging** (as in random forests): train many deep trees **in parallel** on random resamples of the data and average them. This reduces **variance**.
- **Boosting**: train many **weak learners** (shallow trees, often depth 3 to 8, sometimes called **stumps** when depth is 1) **in sequence**, each focusing on what the previous ones got wrong. This mainly reduces **bias**.

The first famous boosting algorithm, **AdaBoost**, re-weighted misclassified rows so the next learner paid more attention to them. **Gradient boosting** (Friedman, 2001) generalises this: instead of re-weighting, each new tree is fitted to the **negative gradient of the loss** with respect to the current predictions.

### Gradient boosting step by step

For regression with squared error, the negative gradient is simply the **residual**: `actual - predicted`. The algorithm:

1. **Start** with a constant prediction `F0`, the mean of the target (for squared error).
2. **Compute residuals**: `r = y - F`, the current errors.
3. **Fit a small tree** `h` to predict those residuals from the features.
4. **Update**: `F = F + learning_rate * h(x)`.
5. **Repeat** steps 2 to 4 for `n_estimators` rounds.

The final model is `F0 + lr*h1 + lr*h2 + ... + lr*hM`. The **learning rate** (also called **shrinkage** or `eta`) is a number like 0.05 or 0.1 that takes only a small step each round. Small steps need more trees but generalise better than big steps, a trade-off that is the single most important lever in boosting.

```mermaid
flowchart LR
  F0["F0: average of y"] --> R1["Residuals 1"]
  R1 --> T1["Tree 1 fits<br/>residuals"]
  T1 --> F1["F1 = F0 + lr * tree1"]
  F1 --> R2["Residuals 2"]
  R2 --> T2["Tree 2 fits<br/>residuals"]
  T2 --> F2["F2 = F1 + lr * tree2"]
  F2 --> MORE["... until early stopping"]
```

For other losses the idea is identical, only the **gradient** changes. For binary classification with **log loss**, trees fit the gradient in **log-odds** space and the final raw score goes through a sigmoid to become a probability. This is why one framework handles regression, classification, ranking and more by swapping the loss, called the **objective**.

### What XGBoost added

**XGBoost** (eXtreme Gradient Boosting, Chen and Guestrin, 2016) made boosting production-grade:

- A **regularised objective**: the loss plus a penalty for the number of leaves (`gamma`) and the size of leaf weights (L2 `reg_lambda`, L1 `reg_alpha`). See [[regularization]].
- A **second-order** (Newton) approximation: it uses both the gradient and the Hessian (curvature) of the loss to pick splits and leaf values.
- Fast **split finding**, including a histogram method (`tree_method="hist"`, the default from XGBoost 2.0), column and row subsampling, parallelism, GPU support (`device="cuda"`).
- Built-in handling of **missing values**: each split learns a default direction for missing entries.
- Native support for categorical features (`enable_categorical=True`) in recent versions.

### LightGBM

**LightGBM** (Microsoft) is built for speed and memory efficiency on large data:

- **Histogram-based** splits: bucket continuous values into at most `max_bin` bins (255 by default) so scanning candidate splits is cheap.
- **Leaf-wise (best-first) growth**: it always splits the leaf with the biggest loss reduction, producing deeper, lopsided trees that reach lower loss with fewer splits than level-wise growth, but that overfit small data more easily. So the key complexity parameter is `num_leaves` (default 31), not depth.
- **GOSS** (gradient-based one-side sampling) and **EFB** (exclusive feature bundling) speed things up further.
- Native categorical handling (pass `category` dtype columns or `categorical_feature`).

### CatBoost

**CatBoost** (Yandex) focuses on **categorical features** and on reducing overfitting:

- **Ordered target statistics**: categories are encoded with the target mean computed only from rows that come earlier in a random permutation, avoiding the **target leakage** of naive target encoding.
- **Ordered boosting**: a variant that avoids the prediction-shift bias that arises when the same rows are used to compute residuals and to fit the tree.
- **Symmetric (oblivious) trees**: every node at a level uses the same split, which makes trees balanced, fast at prediction time and a bit regularised.
- Strong defaults: often decent without tuning. Pass `cat_features=[...]` and leave strings as they are.

| Aspect | XGBoost | LightGBM | CatBoost |
| --- | --- | --- | --- |
| Tree growth | Level-wise by default (`max_depth` 6) | Leaf-wise (`num_leaves` 31) | Symmetric, depth 6 |
| Categorical features | Supported, needs `enable_categorical` | Supported natively | Best-in-class, ordered target stats |
| Speed on big data | Fast, GPU option | Usually fastest on CPU | Fast, strong GPU, slower on CPU |
| Out-of-the-box quality | Good | Good | Often best with little tuning |
| Missing values | Learned default direction | Handled | Handled |

Defaults to know (check the docs for your version): XGBoost `learning_rate=0.3`, `max_depth=6`, `n_estimators=100` in the scikit-learn API; LightGBM `learning_rate=0.1`, `num_leaves=31`, `n_estimators=100`, `min_child_samples=20`; CatBoost `iterations=1000` with an automatically chosen learning rate. scikit-learn's own `HistGradientBoostingClassifier/Regressor` follows the LightGBM design and needs no extra install.

### Key hyperparameters

| Hyperparameter | What it does | Typical direction |
| --- | --- | --- |
| `learning_rate` (`eta`) | Step size per tree | 0.01 to 0.1; lower needs more trees |
| `n_estimators` / `iterations` | Number of trees | Set high and let early stopping choose |
| `max_depth` / `num_leaves` | Tree complexity | Depth 3 to 8; `num_leaves` below `2^max_depth` |
| `min_child_weight` / `min_child_samples` | Minimum evidence in a leaf | Raise to fight overfitting on noisy data |
| `subsample` / `bagging_fraction` | Row fraction per tree | 0.6 to 0.9 adds randomness |
| `colsample_bytree` / `feature_fraction` | Column fraction per tree | 0.5 to 0.9 |
| `reg_lambda`, `reg_alpha`, `gamma` | Penalties on leaf weights and splits | Increase to regularise |
| `scale_pos_weight` / `class_weight` | Reweights the positive class | See [[imbalanced-data]] |

A practical recipe: fix `learning_rate` at 0.05 to 0.1, set a large number of trees, use early stopping to find the right count, then tune depth/leaves, `min_child_*`, subsampling and regularisation with random search or Optuna ([[cross-validation-tuning]]), and finally lower the learning rate and retrain for a small extra gain.

### Early stopping

More trees keep lowering training error but eventually raise validation error. **Early stopping** evaluates a metric on a **validation set** after each round and stops when it has not improved for `early_stopping_rounds` rounds (the **patience**), keeping the best iteration. Always use a validation set that is separate from the final test set, and remember the best iteration was chosen on that validation set, so its score is slightly optimistic.

```mermaid
flowchart TD
  A["Add tree"] --> B["Score on validation set"]
  B --> C{"Improved in last<br/>N rounds?"}
  C -->|yes| A
  C -->|no| D["Stop, use best iteration"]
```

### Boosting vs random forests

| | Random forest | Gradient boosting |
| --- | --- | --- |
| Trees | Deep, built independently | Shallow, built sequentially |
| Main effect | Cuts variance by averaging | Cuts bias by correcting errors |
| Tuning needs | Low: works well by default | Higher: learning rate, depth, trees interact |
| Overfitting | Rarely gets worse with more trees | Can overfit with too many trees |
| Noisy labels | More robust | More sensitive, tune carefully |
| Accuracy on tabular data | Strong | Often a few points better when tuned |
| Training | Parallel | Sequential per tree (parallel inside a tree) |

If you need a quick robust baseline, a random forest is great. If you need the best tabular accuracy, gradient boosting is usually the next step. See [[decision-trees-ensembles]] for the forest side.

## Explained simply

Imagine guessing house prices. Your first guess for every house is the average price, say 250k. You are off by a lot for mansions and for flats. A junior analyst studies only your mistakes and finds a simple rule: "houses with more than 4 bedrooms are about 120k above your guess." You adopt only **a fraction** of that rule (the learning rate), so you do not overreact. Now a second analyst studies your *remaining* mistakes and finds: "houses near the station are 30k above." You again adopt a fraction. After a hundred such analysts, each fixing a small leftover pattern, your estimates are good.

Random forest is different: it is a hundred independent experts each giving a full opinion and you take the average. Boosting is an assembly line of specialists, each fixing the previous one's leftover mistakes.

**Early stopping** is noticing that the 80th analyst is now only fixing random noise in your sample of houses, so you stop hiring.

## Example

### Example 1: Gradient boosting by hand (pure Python)

Six data points, squared-error loss, learning rate 0.5, and a hand-written depth-1 tree (stump) that picks the split minimising squared error of the residuals.

```python
x = [1, 2, 3, 4, 5, 6]
y = [3, 4, 5, 10, 11, 12]
lr = 0.5

F = [sum(y) / len(y)] * len(y)              # step 1: F0 = mean(y) = 7.5

def best_stump(res):
    """Try each threshold; return (threshold, left_mean, right_mean)."""
    best = None
    for s in [1.5, 2.5, 3.5, 4.5, 5.5]:
        left = [r for xi, r in zip(x, res) if xi < s]
        right = [r for xi, r in zip(x, res) if xi >= s]
        lm, rm = sum(left) / len(left), sum(right) / len(right)
        sse = sum((r - lm) ** 2 for r in left) + sum((r - rm) ** 2 for r in right)
        if best is None or sse < best[0] - 1e-12:
            best = (sse, s, lm, rm)
    return best[1:]

for m in range(1, 4):
    res = [a - b for a, b in zip(y, F)]            # step 2: residuals
    s, lm, rm = best_stump(res)                    # step 3: fit stump to residuals
    F = [f + lr * (lm if xi < s else rm)           # step 4: F = F + lr * tree(x)
         for f, xi in zip(F, x)]
    mse = sum((a - b) ** 2 for a, b in zip(y, F)) / len(y)
    print(f"round {m}: split at x<{s}, F={[round(f, 2) for f in F]}, MSE={mse:.2f}")
```

Expected output:

```text
round 1: split at x<3.5, F=[5.75, 5.75, 5.75, 9.25, 9.25, 9.25], MSE=3.73
round 2: split at x<3.5, F=[4.88, 4.88, 4.88, 10.12, 10.12, 10.12], MSE=1.43
round 3: split at x<2.5, F=[4.19, 4.19, 5.22, 10.47, 10.47, 10.47], MSE=0.72
```

The MSE falls each round (starting at 12.92 for the plain mean). Round 3 picks a different split because the leftover error is now in the left group. After many rounds the sum of stumps approximates the true step pattern.

### Example 2: XGBoost with early stopping

```python
# pip install xgboost scikit-learn   (XGBoost 2.x or 3.x)
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

X, y = load_breast_cancer(return_X_y=True)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2,
                                          stratify=y, random_state=0)
X_tr, X_val, y_tr, y_val = train_test_split(X_tr, y_tr, test_size=0.25,
                                            stratify=y_tr, random_state=0)

model = XGBClassifier(
    n_estimators=2000,            # upper bound; early stopping picks the real number
    learning_rate=0.05,           # small steps
    max_depth=3,                  # shallow trees
    subsample=0.8,                # row sampling per tree
    colsample_bytree=0.8,         # column sampling per tree
    reg_lambda=1.0,               # L2 penalty on leaf weights
    eval_metric="logloss",
    early_stopping_rounds=30,     # stop after 30 rounds without improvement
    random_state=0,
)
model.fit(X_tr, y_tr, eval_set=[(X_val, y_val)], verbose=False)

print("best iteration:", model.best_iteration)
print("test accuracy: ", round(model.score(X_te, y_te), 3))
```

Expected output (approximate; exact values depend on the version):

```text
best iteration: 150   # typically somewhere between 50 and 400, far below 2000
test accuracy:  0.96x # roughly 0.95 to 0.98 on this dataset
```

Note that `early_stopping_rounds` is a constructor argument in XGBoost 2.x and later, not an argument of `fit`. The test set is touched only once, at the end.

### Example 3: LightGBM, CatBoost and a random forest side by side

```python
# pip install lightgbm catboost scikit-learn
import lightgbm as lgb
from catboost import CatBoostClassifier
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import cross_val_score, StratifiedKFold

X, y = load_breast_cancer(return_X_y=True)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=0)

models = {
    "random forest": RandomForestClassifier(n_estimators=300, random_state=0),
    "lightgbm": lgb.LGBMClassifier(
        n_estimators=300, learning_rate=0.05,
        num_leaves=15,            # main complexity control in LightGBM
        min_child_samples=10,     # small data, so lower than the default 20
        subsample=0.8, subsample_freq=1,   # bagging only works if freq > 0
        colsample_bytree=0.8, random_state=0, verbose=-1),
    "catboost": CatBoostClassifier(
        iterations=300, learning_rate=0.05, depth=4,
        random_seed=0, verbose=0),         # silence per-iteration logging
}
for name, model in models.items():
    scores = cross_val_score(model, X, y, cv=cv, scoring="roc_auc")
    print(f"{name:14s} AUC {scores.mean():.3f} +/- {scores.std():.3f}")
```

Expected output (approximate):

```text
random forest  AUC 0.99x +/- 0.00x
lightgbm       AUC 0.99x +/- 0.00x
catboost       AUC 0.99x +/- 0.00x
```

On a small, clean dataset like this all three score within noise of each other, which is itself the lesson: gradient boosting wins by a visible margin mostly on larger, messier tabular data with interactions and categorical features. Always compare with cross-validation and look at the standard deviation before declaring a winner. For LightGBM early stopping, pass `callbacks=[lgb.early_stopping(30)]` to `fit` together with an `eval_set`.

## Pitfalls

- **Too many trees with no early stopping.** Training error keeps falling while validation error rises. Fix: set a large `n_estimators`, use a separate validation set and `early_stopping_rounds`.
- **Big learning rate.** Fast to train but noisy and overfit-prone. Fix: use 0.05 to 0.1, and lower it near the end for the final model.
- **Tuning `max_depth` and `num_leaves` inconsistently in LightGBM.** `num_leaves` above `2^max_depth` has no effect, and large `num_leaves` overfits small data. Fix: tune `num_leaves` and `min_child_samples` together, keep `num_leaves` modest.
- **Label-encoding categories blindly.** Integer codes imply an order that trees may split on meaninglessly. Fix: use native categorical support (CatBoost `cat_features`, LightGBM `category` dtype, XGBoost `enable_categorical`) or one-hot encode low-cardinality columns.
- **Leaking through target encoding.** Hand-made target means computed on all rows leak labels. Fix: use CatBoost's ordered statistics, or compute target encoding inside cross-validation folds with scikit-learn's `TargetEncoder`.
- **Reading the validation score of the early-stopped model as final.** The best iteration was selected on it. Fix: report on an untouched test set.
- **Ignoring imbalance.** Default objectives favour the majority class. Fix: see [[imbalanced-data]] for class weights and threshold choice.

> **Note:** Library defaults and API details change between releases, for example the move of `early_stopping_rounds` into the XGBoost constructor and the `hist` default in XGBoost 2.0. When behaviour surprises you, check the version with `xgboost.__version__` and read that version's parameter docs.

## Revision questions

<details>
<summary>Explain how gradient boosting works in one minute.</summary>

Start with a constant prediction, then repeat: compute the errors (negative gradients of the loss, which are residuals for squared error), fit a small tree to predict those errors, and add that tree's output times a learning rate to the ensemble. Each tree corrects what the previous ensemble still gets wrong, and the final prediction is the sum of all trees. Early stopping decides how many to add.

</details>

<details>
<summary>What is the difference between bagging (random forest) and boosting?</summary>

Bagging trains deep trees independently on bootstrap samples and averages them, mainly reducing variance. Boosting trains shallow trees sequentially, each fitted to the previous ensemble's errors, mainly reducing bias. Boosting usually gives higher accuracy when tuned but is more sensitive to hyperparameters and noise, and it can overfit with too many rounds.

</details>

<details>
<summary>What does the learning rate do, and how does it interact with the number of trees?</summary>

It scales each tree's contribution. A small learning rate takes cautious steps, which generalises better but needs more trees to reach the same fit. They trade off: halve the learning rate and you roughly need twice as many trees. The usual approach is to fix a small learning rate and let early stopping choose the number of trees.

</details>

<details>
<summary>How do XGBoost, LightGBM and CatBoost differ?</summary>

XGBoost is the mature all-rounder with a regularised second-order objective, level-wise trees and GPU support. LightGBM uses histogram binning and leaf-wise growth, making it very fast on large data, with `num_leaves` as the key complexity parameter. CatBoost uses symmetric trees, ordered boosting and ordered target statistics, giving best-in-class handling of categorical features and strong default settings.

</details>

<details>
<summary>How does early stopping work and what risk does it carry?</summary>

After each round the model is scored on a validation set, and training stops once the metric has not improved for a set number of rounds, keeping the best iteration. The risk is that the validation set influenced the model, so its score is optimistic. Keep a separate test set for the final estimate.

</details>

<details>
<summary>When might you prefer a random forest over gradient boosting?</summary>

When you want a robust baseline with almost no tuning, when labels are noisy, when you need easy parallel training, or when overfitting from too many iterations is a concern. Random forests rarely get worse as you add trees, while boosted models can.

</details>

## Related

- [[supervised-learning]] for where boosting fits among supervised methods
- [[decision-trees-ensembles]] for trees and random forests
- [[regularization]] for the L1 and L2 penalties inside boosting
- [[cross-validation-tuning]] for tuning learning rate, depth and rounds
- [[imbalanced-data]] for class weights with boosted trees
- [[model-interpretability]] for TreeSHAP on boosted models
- [[scikit-learn]] for `HistGradientBoostingClassifier`
- [[model-evaluation]] for the metrics used above
