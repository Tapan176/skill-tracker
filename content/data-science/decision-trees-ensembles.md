---
title: "Decision trees and ensembles"
summary: "How a decision tree learns if/else rules, why single trees overfit, and how random forests (bagging) and gradient boosting (XGBoost, LightGBM, HistGradientBoosting) fix that. Plus how to read feature importance without being fooled."
parent: supervised-learning
order: 20
level: intermediate
tags: [ml]
updated: 2026-12-06
sources:
  - https://scikit-learn.org/stable/modules/tree.html
  - https://scikit-learn.org/stable/modules/ensemble.html
  - https://scikit-learn.org/stable/modules/permutation_importance.html
  - https://xgboost.readthedocs.io/en/stable/
  - https://lightgbm.readthedocs.io/en/stable/
  - https://www.statlearning.com/
---

## TL;DR

A **decision tree** predicts by asking a sequence of yes/no questions about the features ("income > 50k?"), learned by repeatedly choosing the split that makes the groups purest. Single trees are easy to read but overfit. **Ensembles** combine many trees: a **random forest** averages hundreds of deliberately different trees to cut variance, and **gradient boosting** builds trees one after another, each fixing the previous ones' errors. Gradient-boosted trees (scikit-learn's `HistGradientBoosting*`, XGBoost, LightGBM, CatBoost) are the default strong choice for tabular data.

## Core idea

### Anatomy of a tree

```mermaid
flowchart TD
  R["Root: income <= 50?"] -->|yes| L1["Leaf: reject (5 of 5)"]
  R -->|no| N["has_debt?"]
  N -->|no| L2["Leaf: approve (3 of 3)"]
  N -->|yes| L3["Leaf: 1 approve, 1 reject"]
```

- The **root node** is the first question; **internal nodes** ask further questions; **leaves** (terminal nodes) hold the prediction.
- A **split** is a rule on one feature: `feature <= threshold` for numbers.
- **Depth** is the number of questions from the root to the deepest leaf.
- In a **classification tree** a leaf predicts the majority class (and class proportions as probabilities). In a **regression tree** a leaf predicts the average target of its training samples.

### How a tree chooses splits

Training is **greedy**: at each node, try every feature and every candidate threshold, and keep the split that reduces **impurity** the most. Then repeat for each child. This algorithm is called **CART** (Classification and Regression Trees) and is what scikit-learn uses.

**Impurity** measures how mixed a node is:

| Criterion | Formula (for class proportions p_k) | Used for |
| --- | --- | --- |
| **Gini impurity** | `1 - sum(p_k²)` | Classification (scikit-learn default) |
| **Entropy** / log loss | `-sum(p_k * log2(p_k))` | Classification; the drop is called **information gain** |
| **Squared error** | Variance of the target in the node | Regression (default) |

A pure node (all one class) has Gini 0. A 50/50 node has Gini 0.5. The quality of a split is the parent's impurity minus the weighted average impurity of the children.

Growth stops when a node is pure or a **stopping rule** hits: `max_depth`, `min_samples_leaf`, `min_samples_split`, `max_leaf_nodes`. Alternatively you grow fully and **prune** back (`ccp_alpha`, cost-complexity pruning).

Good properties of trees: they need **no feature scaling**, capture **non-linear** relationships and **interactions** (a split inside a split), and are readable. Since scikit-learn 1.3, trees also handle missing values natively.

The big weakness: a deep tree has **high variance**. Change a few training rows and you can get a completely different tree. It will happily carve out a leaf for a single noisy sample.

### Ensembles: many trees beat one

An **ensemble** combines the predictions of many models. Two main strategies:

```mermaid
flowchart LR
  subgraph Bagging["Bagging / Random forest (parallel)"]
    D1["Bootstrap sample 1"] --> T1["Tree 1"]
    D2["Bootstrap sample 2"] --> T2["Tree 2"]
    D3["Bootstrap sample N"] --> T3["Tree N"]
    T1 --> AV["Average or vote"]
    T2 --> AV
    T3 --> AV
  end
  subgraph Boosting["Gradient boosting (sequential)"]
    B1["Tree 1 on y"] --> E1["Residuals"]
    E1 --> B2["Tree 2 on residuals"]
    B2 --> E2["New residuals"]
    E2 --> B3["Tree M"]
    B3 --> SUM["Sum of all trees"]
  end
```

**Bagging** (bootstrap aggregating): train each tree on a **bootstrap sample** (rows drawn with replacement, same size as the data), then average. Averaging many noisy but roughly correct models cancels out much of the noise, reducing variance.

A **random forest** is bagging plus one extra trick: at each split, a tree may only consider a random subset of features (`max_features`; default `"sqrt"` for classification and `1.0`, meaning all, for regression in scikit-learn). This makes the trees less similar to each other, so averaging helps more. Bonus: each tree never saw roughly a third of the rows, so those **out-of-bag** (OOB) rows give a free validation score (`oob_score=True`).

**Boosting** trains trees **sequentially**. **Gradient boosting** starts with a simple prediction (e.g. the mean), then fits a small tree to the current errors (more precisely, to the gradient of the loss), adds a shrunken version of it to the model, and repeats. The **learning rate** (shrinkage, e.g. 0.05 to 0.1) controls how much each tree contributes. Boosted trees are usually shallow (depth 3 to 8 or a limit on leaves) and there are hundreds to thousands of them. Boosting mainly reduces bias, and with regularisation and **early stopping** (stop adding trees when validation loss stops improving) it controls variance too.

| | Single tree | Random forest | Gradient boosting |
| --- | --- | --- | --- |
| Trees built | 1 | Many, independently (parallel) | Many, one after another |
| Main effect | Low bias, high variance | Reduces variance | Reduces bias (and variance with tuning) |
| Typical depth | Limited for readability | Deep | Shallow |
| Tuning effort | Low | Low: works well with defaults | Medium: learning rate, trees, depth/leaves |
| Overfits with more trees? | n/a | No, just plateaus | Yes, without early stopping |
| Typical accuracy on tabular data | Lowest | Good | Usually best |

### The gradient boosting libraries

| Library | Notes |
| --- | --- |
| scikit-learn `HistGradientBoostingClassifier/Regressor` | Bins features into histograms (fast on large data), native missing values and categorical support, early stopping on by default for more than 10,000 samples. No extra install. |
| **XGBoost** (3.x) | Mature, regularised boosting; GPU support; `XGBClassifier` has a scikit-learn-compatible API. |
| **LightGBM** (4.x) | Leaf-wise tree growth and histogram binning; very fast on large data. |
| **CatBoost** | Strong built-in handling of categorical features with ordered target statistics. |

All four are excellent; differences on a given dataset are usually small compared with good features and honest validation.

### Feature importance

Ensembles are harder to read than one tree, so we ask "which features matter?" Two common answers:

- **Impurity-based importance** (`feature_importances_`, also called mean decrease in impurity, MDI): how much each feature reduced impurity across all splits. Free to compute, but **biased** towards features with many unique values (continuous IDs, high-cardinality categories) and computed on training data, so it can rank pure noise highly.
- **Permutation importance** (`sklearn.inspection.permutation_importance`): shuffle one feature's column in a validation set and measure how much the score drops. Model-agnostic and computed on held-out data, so it is more trustworthy. Caveat: when two features are strongly correlated, shuffling one barely hurts because the other covers for it, so both can look unimportant.
- **SHAP values** (the `shap` package) explain individual predictions additively and are popular for boosted trees.

Importance tells you what the *model* relies on, not what *causes* the outcome.

## Explained simply

A decision tree is the game "20 Questions". To guess an animal you first ask the question that splits the possibilities best ("Does it live in water?"), then the next best question for each answer, and so on. A tree learns which questions to ask, and in which order, from labelled examples.

The trouble is that a tree trained to answer every past example perfectly will invent oddly specific questions ("Was it seen on a Tuesday at 3 pm?") that only fit one case. That is overfitting.

A random forest is like asking 500 people who each studied a slightly different random subset of the examples and were only allowed to consider random subsets of clues. Each one is a bit wrong in their own way, but when they vote, the individual quirks cancel out. This is the "wisdom of crowds".

Gradient boosting is more like a relay of tutors. The first tutor gives a rough answer. The second looks only at what the first got wrong and tries to correct that. The third corrects what is still wrong, and so on. Each tutor is told to be modest (the learning rate), so no single one can wreck the answer, and you stop the relay once corrections no longer help on fresh questions (early stopping).

## Example

Uses scikit-learn 1.8+. Install with `pip install scikit-learn pandas`. Example 3 optionally uses `pip install xgboost lightgbm`.

### 1. Simple: watch a tree pick its splits

```python
import numpy as np
from sklearn.tree import DecisionTreeClassifier, export_text

# 10 loan applicants: income (k), has_debt (0/1) -> approved (0/1)
X = np.array([[20, 1], [25, 0], [30, 1], [35, 0], [40, 1],
              [60, 1], [70, 0], [80, 1], [90, 0], [100, 0]])
y = np.array([0, 0, 0, 0, 0, 1, 1, 0, 1, 1])

def gini(labels):
    p = labels.mean()
    return 1 - p**2 - (1 - p)**2

print(f"root Gini: {gini(y):.2f}")
left, right = y[X[:, 0] <= 50], y[X[:, 0] > 50]
weighted = (len(left) * gini(left) + len(right) * gini(right)) / len(y)
print(f"after 'income <= 50': {weighted:.2f}")   # impurity drops from 0.48 to 0.16

tree = DecisionTreeClassifier(random_state=0).fit(X, y)   # no depth limit: grows until pure
print(export_text(tree, feature_names=["income", "has_debt"]))
```

Expected output:

```
root Gini: 0.48
after 'income <= 50': 0.16
|--- income <= 50.00
|   |--- class: 0
|--- income >  50.00
|   |--- has_debt <= 0.50
|   |   |--- class: 1
|   |--- has_debt >  0.50
|   |   |--- income <= 70.00
|   |   |   |--- class: 1
|   |   |--- income >  70.00
|   |   |   |--- class: 0
```

The first two splits are sensible rules. The last split (`income <= 70`) exists only to separate two applicants, 60k and 80k with debt: a textbook case of a tree memorising individual rows. With `max_depth=2` that split disappears.

### 2. Typical: one tree vs a forest vs boosting

```python
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import cross_val_score
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier

X, y = load_breast_cancer(return_X_y=True)   # 569 tumours, 30 numeric features

models = {
    "single tree": DecisionTreeClassifier(random_state=0),
    "random forest": RandomForestClassifier(n_estimators=300, n_jobs=-1, random_state=0),
    "hist gradient boosting": HistGradientBoostingClassifier(random_state=0),
}
for name, m in models.items():
    acc = cross_val_score(m, X, y, cv=5, scoring="accuracy")
    print(f"{name:24s} {acc.mean():.3f} ± {acc.std():.3f}")
```

Expected output (approximate; third decimal varies by version):

```
single tree              0.92 ± 0.02
random forest            0.96 ± 0.02
hist gradient boosting   0.97 ± 0.02
```

The ensembles beat the single tree by 4 to 5 percentage points, with no scaling and almost no tuning. That gap is typical.

### 3. Real-world: tuned boosting and honest feature importance

Here we add a column of pure random noise to see which importance method is fooled by it.

```python
import numpy as np
import pandas as pd
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import roc_auc_score

data = load_breast_cancer(as_frame=True)
X = data.data.copy()
X["random_noise"] = np.random.default_rng(0).normal(size=len(X))   # useless by construction
X_train, X_test, y_train, y_test = train_test_split(
    X, data.target, test_size=0.25, stratify=data.target, random_state=0)

# Boosting with early stopping: holds out 10% of training data to decide when to stop
hgb = HistGradientBoostingClassifier(
    learning_rate=0.05, max_iter=1000, max_leaf_nodes=15,
    early_stopping=True, validation_fraction=0.1, n_iter_no_change=20, random_state=0)
hgb.fit(X_train, y_train)
print("trees actually built:", hgb.n_iter_)
print(f"test ROC AUC: {roc_auc_score(y_test, hgb.predict_proba(X_test)[:, 1]):.3f}")

rf = RandomForestClassifier(n_estimators=300, random_state=0, n_jobs=-1).fit(X_train, y_train)
mdi = pd.Series(rf.feature_importances_, index=X.columns)
perm = permutation_importance(rf, X_test, y_test, n_repeats=10, random_state=0, n_jobs=-1)
perm = pd.Series(perm.importances_mean, index=X.columns)

print("noise rank by impurity importance:   ", int(mdi.rank(ascending=False)["random_noise"]), "of", len(mdi))
print("noise permutation importance (test):", round(perm["random_noise"], 4))
print("top 3 by permutation:", list(perm.sort_values(ascending=False).index[:3]))
```

Expected output (approximate; exact ranks and features vary with seeds and versions):

```
trees actually built: 100 to 300 (varies)
test ROC AUC: 0.99
noise rank by impurity importance:    somewhere mid-table, e.g. 18 of 31
noise permutation importance (test): 0.0 (or a tiny value either side of 0)
top 3 by permutation: ['worst concave points', 'worst area', 'worst texture']
```

The key lesson does not depend on exact numbers: impurity importance gives the noise column a non-zero score and ranks it above several genuine features, because the forest did use it for some splits on training data. Permutation importance on the test set gives it about zero, because shuffling noise cannot hurt test performance. Early stopping built far fewer than the allowed 1,000 trees.

The same workflow with XGBoost or LightGBM uses their scikit-learn wrappers, for example:

```python
from xgboost import XGBClassifier            # pip install xgboost
xgb = XGBClassifier(n_estimators=1000, learning_rate=0.05, max_depth=4,
                    early_stopping_rounds=50, eval_metric="auc")
xgb.fit(X_train, y_train, eval_set=[(X_test, y_test)], verbose=False)  # use a separate validation set in real work
print(xgb.best_iteration)
```

Expected output (approximate; a number well below 1000, often around 100 to 300):

```
120
```

## Pitfalls

- **Growing a single tree without limits.** It will reach 100% training accuracy by memorising noise. Set `max_depth`, `min_samples_leaf` or use `ccp_alpha`, or use an ensemble.
- **Trusting impurity-based importance.** It favours high-cardinality and continuous features and is computed on training data. Prefer permutation importance on a held-out set, or SHAP.
- **Reading importance as causation.** "The model relies on X" is not "X causes Y". Correlated features also share or steal importance from each other.
- **Boosting with too many trees and no early stopping.** Unlike random forests, gradient boosting can overfit as trees are added. Use early stopping and a lower learning rate.
- **Using the test set for early stopping.** The XGBoost snippet above does it for brevity; in real work, carve a validation set out of the training data, or you leak test information.
- **Expecting trees to extrapolate.** A tree predicts leaf averages, so a regression tree can never predict above the largest target it saw in training. For trending data (prices that keep rising) add trend features or use a linear model.
- **One-hot encoding very high-cardinality categories for trees.** Thousands of sparse columns slow training and dilute splits. Use native categorical support (`categorical_features="from_dtype"` in `HistGradientBoosting*`, LightGBM, CatBoost) or target encoding inside a pipeline.

> **Note:** For tabular data, a well-validated gradient-boosted tree model with early stopping is the strongest default. Random forests are the robust, low-tuning runner-up. A single tree is for explanation, not for accuracy.

## Revision questions

<details>
<summary>How does a decision tree decide where to split?</summary>

At each node it tries every feature and candidate threshold and picks the split with the largest reduction in impurity (Gini or entropy for classification, squared error for regression), weighting each child by its number of samples. It repeats greedily for each child.

</details>

<details>
<summary>Why does a random forest generalise better than one deep tree?</summary>

Each tree is trained on a bootstrap sample and considers only random subsets of features at each split, so the trees make different errors. Averaging many such low-bias, high-variance trees cancels much of the variance while keeping bias low.

</details>

<details>
<summary>What is the key difference between bagging and boosting?</summary>

Bagging trains models independently on resampled data and averages them, mainly reducing variance. Boosting trains models sequentially, each one fitting the remaining errors of the ensemble so far, mainly reducing bias.

</details>

<details>
<summary>What would happen if you set learning_rate=1.0 and max_iter=5000 in gradient boosting without early stopping?</summary>

Each tree would make large corrections and thousands would be added, so the model would fit training noise and overfit badly. Validation error would fall at first and then rise. Lower the learning rate and use early stopping.

</details>

<details>
<summary>Why might a feature that is genuinely important get low permutation importance?</summary>

If another feature is strongly correlated with it, the model can use that other feature when one is shuffled, so the score barely drops. Grouping correlated features or using SHAP helps.

</details>

<details>
<summary>A house price regression tree was trained on prices up to 900k. Can it predict 1.2M for a mansion?</summary>

No. Every leaf predicts the average of training targets in that leaf, so predictions are bounded by the training range. Trees and tree ensembles cannot extrapolate beyond it.

</details>

<details>
<summary>Practical task: in example 1, refit the tree with max_depth=2 and print it. What changes?</summary>

```python
tree = DecisionTreeClassifier(max_depth=2, random_state=0).fit(X, y)
print(export_text(tree, feature_names=["income", "has_debt"]))
```

The final `income <= 70` split is gone. The `has_debt > 0.5` leaf now holds one approved and one rejected applicant, a tie, which scikit-learn resolves by predicting the first class (0).

</details>

## Related

- [[supervised-learning]]
- [[linear-regression]]
- [[svm-knn-naive-bayes]]
- [[model-evaluation]]
- [[feature-engineering]]
- [[scikit-learn]]
