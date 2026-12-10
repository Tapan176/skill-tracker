---
title: "Cross-validation and hyperparameter tuning"
summary: "How to split data honestly (train, validation, test), use k-fold, stratified and time-series CV, avoid data leakage, and tune hyperparameters with grid search, random search, Bayesian optimisation (Optuna) and nested CV."
parent: ml-fundamentals
order: 40
level: intermediate
tags: [data-science, ml, cross-validation, hyperparameters, optuna]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/cross_validation.html
  - https://scikit-learn.org/stable/modules/grid_search.html
  - https://scikit-learn.org/stable/common_pitfalls.html
  - https://scikit-learn.org/stable/auto_examples/model_selection/plot_nested_cross_validation_iris.html
  - https://optuna.readthedocs.io/en/stable/
---

## TL;DR

A model's score on its own training data is flattering and useless. To estimate how it will do on new data, hold some data back: **train/validation/test** splits, or better, **k-fold cross-validation**, which rotates the held-out part. Use the validation scores to pick **hyperparameters** (settings you choose before training) with grid, random or Bayesian search, keep the test set untouched until the very end, and put all preprocessing inside a pipeline so no information **leaks** from validation into training.

## Explained simply

### The problem, before any jargon

You train a model and ask it to predict the same rows it learned from. It scores 99%. That number is almost worthless, because the model may simply have memorised those rows. What you actually want to know is how it will do on rows it has never seen, such as next month's customers.

There is a second problem. Most models come with knobs you set before training, such as "how strongly to keep the model simple" or "how deep a decision tree may grow". These knobs are **hyperparameters**. They are different from **parameters**, which the model learns by itself during training (like the coefficients of a line). You cannot pick hyperparameters by looking at training accuracy, because the training data always rewards the most flexible setting, the one that memorises best.

Both problems have the same answer: judge the model only on data it did not train on, and be careful that this judging data never leaks into training.

### The picture to keep in your head

Picture a teacher preparing a class for a final exam.

- The textbook exercises the students practise on are the **training set**. The model learns its parameters here.
- The weekly quizzes the teacher uses to decide how to teach (more examples? a faster pace?) are the **validation set**. Choosing the teaching method is choosing hyperparameters. Because the teacher keeps adjusting the method to raise quiz scores, quiz results slowly become a bit flattering.
- The final exam, kept in a sealed envelope until the very end, is the **test set**. It is used **once**. If you open it early and adjust the lessons, it stops measuring anything.
- One quiz can be lucky or unlucky. So the teacher splits the material into 5 chunks, called **folds**, and runs 5 quizzes: each time students practise on 4 chunks and are quizzed on the fifth. Every chunk is used as a quiz exactly once. That rotation is **k-fold cross-validation** (CV), here with k = 5. The result is an average plus a spread.
- A student who finds the answer sheet taped under the desk gets a great grade and learns nothing. That is **data leakage**: information from the judging data sneaking into training, so the score looks better than reality.

### Step by step: choosing one setting with 5-fold CV

You have 1,250 labelled rows and a logistic regression with one hyperparameter, `C` (smaller `C` means a simpler, more restrained model). You want to choose between `C = 0.1`, `1` and `10`.

1. **Lock away the test set.** Set aside 20%: 250 rows. Do not look at them again until step 7. The remaining 1,000 rows are the training pool.
2. **Cut the pool into 5 folds** of 200 rows. For a classification problem, use **stratified** folds, meaning each fold keeps the same mix of classes as the whole pool. With only 2% positives, a random fold might otherwise contain almost none.
3. **For each value of `C`, run 5 rounds.** In round 1, train on folds 2 to 5 (800 rows) and score on fold 1 (200 rows). In round 2, train on folds 1, 3, 4, 5 and score on fold 2. And so on.
4. **Write down the scores** (accuracy on each held-out fold):

| `C` | Fold 1 | Fold 2 | Fold 3 | Fold 4 | Fold 5 | Mean | Std |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1 | 0.78 | 0.82 | 0.74 | 0.80 | 0.76 | 0.780 | 0.028 |
| 1 | 0.84 | 0.80 | 0.86 | 0.82 | 0.83 | 0.830 | 0.020 |
| 10 | 0.85 | 0.79 | 0.88 | 0.81 | 0.84 | 0.834 | 0.031 |

5. **Read the table honestly.** `C = 0.1` is clearly worse: 0.05 below the others, more than the fold-to-fold spread (the **standard deviation**, Std). But `C = 10` beats `C = 1` by only 0.004, far smaller than either spread. That difference is noise. Pick the simpler model, `C = 1`.
6. **Refit.** Train one final model with `C = 1` on all 1,000 pool rows. The 15 CV models (3 settings times 5 folds) were only for measuring and are thrown away.
7. **Open the envelope once.** Score that one model on the 250 test rows and report that number.

### Where leakage hides

Steps that learn from data, not just the model, must also only see training rows. A **scaler** learns averages, an **imputer** learns what to fill missing values with, a **feature selector** learns which columns look useful. If you run them on all 1,250 rows before splitting, the held-out rows have already influenced training. In the topic's own experiment, labels are pure coin flips, so honest accuracy is about 50%, but picking the best 20 of 2,000 random columns on the full data first produces a fake score around 80%.

The fix is mechanical: put every learning step plus the model into a scikit-learn **Pipeline**, then cross-validate the pipeline. Each round refits everything on that round's training folds only.

Other leaks need judgement. Ask of each column: "would I know this at the moment of prediction?" Keep all rows of one customer or patient in the same fold (**group** splits). For data ordered in time, never train on the future: a **time-series split** always trains on earlier periods and validates on the period right after.

### Ways to search for good settings

- **Grid search** tries every combination from lists you give. 4 values for each of 4 hyperparameters is 4 × 4 × 4 × 4 = 256 combinations, each run k times. Simple but expensive.
- **Random search** tries a fixed number of random combinations. With the same budget it usually finds settings as good or better, because it tries many different values of each knob instead of repeating the same few.
- **Bayesian optimisation** (for example the Optuna library) remembers how earlier tries scored and proposes the next setting near promising areas. Worth it when each try is slow or there are many knobs.

### One more trap: the best score is flattering

If you try 100 settings and report the best CV score, you picked the luckiest of 100 noisy numbers, just as the teacher's tuned quizzes flatter the class. The sealed test set fixes this. When you want to compare whole procedures (for example "SVM with tuning" versus "random forest with tuning"), **nested cross-validation** runs the whole search inside each outer fold and scores the winner on an outer fold the search never saw.

### How you will use this

- Never quote training accuracy as model quality.
- Always print mean and standard deviation of CV scores; treat gaps smaller than the spread as ties.
- Put scaling, imputation, encoding and feature selection inside a Pipeline before calling `cross_val_score` or `GridSearchCV`.
- Use stratified folds for classification, group folds when one entity has several rows, time-series splits for dated data.
- Start with random search over wide ranges, then narrow down.
- Touch the test set once, at the end.

## Core idea

### Parameters vs hyperparameters

**Parameters** are learned from data during training (the coefficients of a linear model, the splits of a tree). **Hyperparameters** are settings you choose before training that control how learning happens: the regularization strength `C`, the maximum depth of a tree, the learning rate, the number of layers. The model cannot learn them from the training loss, because the training loss always prefers more flexibility. You choose them by measuring performance on data the model did not train on.

### Train, validation and test

Three roles for data, three separate sets:

- **Training set**: the model learns its parameters here.
- **Validation set**: you compare models and hyperparameters here. Each time you pick the best-scoring option, the validation score becomes a little optimistic, because you chose it for scoring well.
- **Test set**: used **once**, at the end, to report the final expected performance. If you keep tuning after looking at it, it stops being a test set and becomes a second validation set.

A typical split is 60/20/20 or 70/15/15, or just train/test (for example 80/20) with cross-validation replacing the fixed validation set. Split **before** any exploration that could influence modelling choices, using `train_test_split(..., random_state=42)` so results are reproducible.

### k-fold cross-validation

One validation split is noisy: a lucky or unlucky split can mislead you, especially with small data. **k-fold cross-validation** (CV) uses every training row for validation exactly once:

1. Split the training data into **k folds** (parts), commonly k = 5 or 10.
2. For each fold: train on the other k-1 folds, score on the held-out fold.
3. Report the **mean** and **standard deviation** of the k scores.

The mean is a steadier estimate of generalisation than one split. The spread tells you how much to trust it: if one model beats another by less than the standard deviation, you have not shown a real difference.

```mermaid
flowchart LR
  D["Dataset"] --> T["Test set<br/>locked away"]
  D --> TR["Training pool"]
  TR --> K["k-fold CV<br/>tune and compare"]
  K --> B["Best settings"]
  B --> RF["Refit on full<br/>training pool"]
  RF --> FT["Score once on test set"]
  T --> FT
```

After choosing settings with CV, **refit** on the whole training pool (scikit-learn's `GridSearchCV` does this by default with `refit=True`) and evaluate once on the test set.

### Choosing the right splitter

The right way to split depends on how the data was generated. Using the wrong splitter is a common source of inflated scores.

| Splitter | Use when | Key point |
| --- | --- | --- |
| `KFold` | Rows are independent, regression | Optionally `shuffle=True` |
| `StratifiedKFold` | Classification, especially imbalanced | Keeps class proportions in every fold |
| `GroupKFold`, `StratifiedGroupKFold` | Several rows per patient, user, device | All rows of one group stay in the same fold |
| `TimeSeriesSplit` | Data ordered in time | Train always comes before validation |
| `RepeatedStratifiedKFold` | Small data, want a steadier mean | Repeats k-fold with different shuffles |
| `LeaveOneOut` | Tiny datasets | n fits, high variance, slow |

**Stratified** means each fold has about the same class mix as the whole dataset. With 2% positives, a plain random fold might contain almost none; stratification guarantees each fold has some. When you pass an integer `cv=5` to scikit-learn for a classifier, it uses stratified k-fold automatically.

For **time series**, shuffling is wrong. Predicting last Tuesday using a model trained on data from next Friday is impossible in production, and it makes scores look better than they will be. `TimeSeriesSplit` uses an **expanding window**: each split trains on everything up to a point and validates on the period right after.

```mermaid
flowchart TD
  A["Split 1"] --> A1["Train: t1 to t2<br/>Validate: t3"]
  B["Split 2"] --> B1["Train: t1 to t3<br/>Validate: t4"]
  C["Split 3"] --> C1["Train: t1 to t4<br/>Validate: t5"]
```

### Data leakage

**Data leakage** is when information from outside the training set, usually from the validation or test data, sneaks into model building. The score looks great during development and collapses in production. Common forms:

- **Preprocessing leakage**: fitting a scaler, imputer, encoder or feature selector on the whole dataset before splitting. The statistics (mean, top features) were computed using validation rows.
- **Target leakage**: a feature that would not exist at prediction time or is derived from the target (for example a "refund issued" flag when predicting fraud).
- **Duplicate or grouped rows**: the same customer in train and validation, so the model recognises them rather than generalising.
- **Temporal leakage**: using future data to predict the past.

The fix for the first kind is mechanical: wrap every step that learns from data and the model in a scikit-learn **`Pipeline`**. Then in cross-validation each fold re-fits the whole pipeline on that fold's training rows only. For the other kinds you need judgement: ask of every feature, "would I know this at the moment of prediction?", and use group or time splits to match how the model will be used.

### Searching for hyperparameters

You rarely know the best settings in advance, so you search.

**Grid search** tries every combination from lists you provide. It is simple and exhaustive but cost multiplies: 4 values for each of 4 hyperparameters is 256 combinations, times k folds. It wastes effort when only one or two hyperparameters matter, because it repeats the same values of the important one.

**Random search** samples combinations at random from ranges or distributions (`RandomizedSearchCV`, with `n_iter` trials). Bergstra and Bengio (2012) showed that with the same budget it usually finds equal or better settings than a grid, because it tries many different values of every hyperparameter. Use log-uniform distributions for scale parameters such as `C`, learning rate and `alpha`.

**Successive halving** (`HalvingGridSearchCV`, `HalvingRandomSearchCV`, still marked experimental in scikit-learn) starts many candidates on small budgets and keeps only the best fraction for bigger budgets, saving time.

**Bayesian optimisation** builds a model of "settings to score" from the trials so far and uses it to choose the next, most promising setting. Libraries such as **Optuna** (4.x as of this writing) default to the **TPE** sampler (Tree-structured Parzen Estimator), keep a **study** (the whole search) made of **trials** (single attempts), and can **prune** trials that are clearly bad part-way through training. It shines when each evaluation is expensive, there are many hyperparameters, or the search space is conditional (for example "the number of units in layer 3 only exists if the model has 3 layers").

```mermaid
flowchart LR
  S["Search space"] --> P["Sampler proposes<br/>a trial"]
  P --> E["Train and score<br/>with CV"]
  E --> H["Record result<br/>in study"]
  H --> Q{"Budget left?"}
  Q -->|yes| P
  Q -->|no| BEST["Best parameters"]
```

A sensible workflow: start with a coarse random search over wide ranges, look at which hyperparameters matter, then narrow ranges or switch to Optuna for fine-tuning.

### Nested cross-validation

If you tune hyperparameters with CV and then report the best CV score, that number is optimistic: you picked the maximum of many noisy estimates. **Nested cross-validation** fixes this with two loops:

- **Inner loop**: runs the hyperparameter search (for example `GridSearchCV` with 3 folds) on the outer training portion only.
- **Outer loop**: for each outer fold, runs the whole inner search, then scores the winning model on the outer held-out fold, which the search never saw.

The mean outer score estimates how well the *entire procedure* (including tuning) will generalise. You do not deploy a nested-CV model; you use it to compare procedures honestly, then run the tuning once more on all training data to produce the final model. Nested CV costs `outer_k * inner_k * candidates` fits, so use it for small and medium data or for the final comparison between model families.

## Example

### Example 1: See exactly which rows land where

Print the indices so the behaviour of each splitter is no longer a mystery.

```python
import numpy as np
from sklearn.model_selection import KFold, StratifiedKFold, TimeSeriesSplit

X6 = np.arange(6).reshape(-1, 1)             # 6 rows, ids 0..5
for tr, te in KFold(n_splits=3).split(X6):   # no shuffle: consecutive blocks
    print("KFold       train", tr, "test", te)

y6 = np.array([0, 0, 0, 0, 1, 1])            # 2 positives out of 6
for tr, te in StratifiedKFold(n_splits=2).split(X6, y6):
    print("Stratified  test", te, "labels", y6[te])   # 1 positive in each test fold

X8 = np.arange(8).reshape(-1, 1)             # 8 ordered time points
for tr, te in TimeSeriesSplit(n_splits=3).split(X8):
    print("TimeSeries  train", tr, "test", te)        # train always precedes test
```

Expected output:

```text
KFold       train [2 3 4 5] test [0 1]
KFold       train [0 1 4 5] test [2 3]
KFold       train [0 1 2 3] test [4 5]
Stratified  test [0 1 4] labels [0 0 1]
Stratified  test [2 3 5] labels [0 0 1]
TimeSeries  train [0 1] test [2 3]
TimeSeries  train [0 1 2 3] test [4 5]
TimeSeries  train [0 1 2 3 4 5] test [6 7]
```

### Example 2: Leakage, and the pipeline that prevents it

Here the labels are pure coin flips, so no model can honestly beat 50% accuracy. Selecting the "best" 20 of 2000 random features on the full data first produces a fake result.

```python
import numpy as np
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(0)
X = rng.normal(size=(100, 2000))      # 100 rows, 2000 noise features
y = rng.integers(0, 2, size=100)      # random labels: nothing to learn

# WRONG: feature selection sees all labels, including the validation rows
X_sel = SelectKBest(f_classif, k=20).fit_transform(X, y)
leaky = cross_val_score(LogisticRegression(), X_sel, y, cv=5).mean()

# RIGHT: selection is refitted inside each training fold only
pipe = make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression())
honest = cross_val_score(pipe, X, y, cv=5).mean()

print(f"leaky  accuracy: {leaky:.2f}")
print(f"honest accuracy: {honest:.2f}")
```

Expected output (values vary a little with the seed, but the gap is the lesson):

```text
leaky  accuracy: 0.8x   (looks impressive, is meaningless)
honest accuracy: 0.5x   (about chance, the truth)
```

### Example 3: Grid, random and Optuna search, then nested CV

```python
import optuna
from scipy.stats import loguniform
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import (GridSearchCV, RandomizedSearchCV,
                                     cross_val_score, train_test_split)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

X, y = load_breast_cancer(return_X_y=True)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2,
                                          stratify=y, random_state=42)
pipe = make_pipeline(StandardScaler(), SVC())      # scaler is refitted per fold

# 1) Grid search: 4 x 4 = 16 combinations, 5 folds each
grid = GridSearchCV(pipe, {"svc__C": [0.1, 1, 10, 100],
                           "svc__gamma": [0.001, 0.01, 0.1, 1]}, cv=5)
grid.fit(X_tr, y_tr)
print("grid  ", grid.best_params_, round(grid.best_score_, 3))

# 2) Random search: 20 samples from log-uniform ranges
rand = RandomizedSearchCV(pipe, {"svc__C": loguniform(1e-2, 1e3),
                                 "svc__gamma": loguniform(1e-4, 1e1)},
                          n_iter=20, cv=5, random_state=0)
rand.fit(X_tr, y_tr)
print("random", rand.best_params_, round(rand.best_score_, 3))

# 3) Optuna: TPE sampler proposes the next trial from past results
def objective(trial):
    C = trial.suggest_float("C", 1e-2, 1e3, log=True)
    gamma = trial.suggest_float("gamma", 1e-4, 1e1, log=True)
    model = make_pipeline(StandardScaler(), SVC(C=C, gamma=gamma))
    return cross_val_score(model, X_tr, y_tr, cv=5).mean()

optuna.logging.set_verbosity(optuna.logging.WARNING)   # quiet output
study = optuna.create_study(direction="maximize",
                            sampler=optuna.samplers.TPESampler(seed=0))
study.optimize(objective, n_trials=30)
print("optuna", study.best_params, round(study.best_value, 3))

# 4) Final, one-time test score of the grid winner (refit on all training data)
print("test  ", round(grid.score(X_te, y_te), 3))

# 5) Nested CV: honest estimate of "SVC plus grid search" as a procedure
inner = GridSearchCV(pipe, {"svc__C": [0.1, 1, 10], "svc__gamma": [0.001, 0.01]}, cv=3)
nested = cross_val_score(inner, X_tr, y_tr, cv=5)
print("nested mean", round(nested.mean(), 3), "std", round(nested.std(), 3))
```

Expected output (approximate; the exact parameters and the third decimal depend on library versions):

```text
grid   {'svc__C': 10, 'svc__gamma': 0.01} 0.97x
random {'svc__C': ..., 'svc__gamma': ...} 0.97x
optuna {'C': ..., 'gamma': ...} 0.97x
test   0.97x to 0.99x
nested mean 0.97x std 0.01
```

All three searches typically land on similar scores around 97%. That is a hint that for this easy dataset the search method matters less than having a clean pipeline. The nested score is usually equal to or slightly below the best inner score, and it is the one to quote when comparing procedures.

## Pitfalls

- **Fitting preprocessing before the split.** Scalers, imputers, encoders, PCA and feature selectors all learn from data. Fix: put them in a `Pipeline` and cross-validate the pipeline, not the bare model.
- **Reusing the test set.** Every time you look at the test score and change something, you tune to it. Fix: lock it away; if you need more evaluation rounds, use more CV or a second hold-out set.
- **Random k-fold on grouped or time-ordered data.** Rows from the same user or neighbouring days leak into both sides. Fix: use `GroupKFold` or `TimeSeriesSplit` matching how the model will be used.
- **Reporting the best CV score from a big search as the expected performance.** It is biased upward. Fix: confirm on the test set or with nested CV.
- **Ignoring the standard deviation.** Differences smaller than the fold-to-fold spread are noise. Fix: print mean and std, repeat CV with different seeds for close calls, and prefer the simpler model when scores tie.
- **Grid search on a huge grid.** The cost explodes and most points are wasted. Fix: start with random search over wide log-scale ranges, then refine.
- **Optimising the wrong metric.** Tuning for accuracy on imbalanced data gives a useless model. Fix: set `scoring=` to the metric you actually care about (for example `"average_precision"` or `"f1"`), see [[model-evaluation]].

> **Note:** Cross-validation estimates how well a *training procedure* generalises. It does not produce a final model by itself. After you pick settings, refit once on all training data and, if you have a test set, score that single model once.

## Revision questions

<details>
<summary>Why do we need separate validation and test sets?</summary>

The validation set is used repeatedly to choose models and hyperparameters, so its score becomes optimistically biased as you select whatever scores best on it. The test set is used only once at the end, so it gives an unbiased estimate of performance on unseen data. If you tune on the test set it stops being a fair judge.

</details>

<details>
<summary>How does k-fold cross-validation work, and what are its advantages over a single split?</summary>

The training data is divided into k folds. Each fold takes a turn as the validation set while the model trains on the other k-1 folds, and the k scores are averaged. Every row is used for both training and validation, the estimate is less dependent on a lucky split, and the standard deviation shows how stable it is. The cost is k model fits instead of one.

</details>

<details>
<summary>What is data leakage and how do you prevent it in a scikit-learn workflow?</summary>

Leakage is any way information from validation or test data, or from the future or the target, influences training. A classic case is fitting a scaler or feature selector on the full dataset before splitting. Prevent it by putting all learned preprocessing and the model into a `Pipeline` so each CV fold fits them on training rows only, by removing features not available at prediction time, and by using group or time-aware splits where rows are not independent.

</details>

<details>
<summary>When should you use stratified, group or time-series splitting?</summary>

Use stratified k-fold for classification, particularly with imbalanced classes, so each fold keeps the class ratio. Use group k-fold when multiple rows belong to the same entity (patient, user) so an entity never appears in both train and validation. Use time-series split when data is ordered in time so the model always trains on the past and validates on the future.

</details>

<details>
<summary>Compare grid search, random search and Bayesian optimisation.</summary>

Grid search tries every combination on a fixed grid and is exhaustive but expensive. Random search samples combinations randomly and usually finds comparable or better settings with the same budget because it explores more distinct values of each hyperparameter. Bayesian optimisation (for example Optuna's TPE sampler) uses past trial results to choose promising next trials and can prune bad trials early, which pays off when each evaluation is costly or the space is large or conditional.

</details>

<details>
<summary>What is nested cross-validation and when do you need it?</summary>

It wraps a hyperparameter search (inner CV loop) inside an outer CV loop that scores the search's winner on folds the search never saw. This removes the optimistic bias of reporting the best tuned score, so it estimates how the whole tune-then-fit procedure will perform. Use it when comparing model families or reporting an honest estimate on small data, accepting the extra compute.

</details>

## Related

- [[ml-fundamentals]] for the training and generalisation basics
- [[model-evaluation]] for choosing the metric that CV should optimise
- [[regularization]] for hyperparameters like alpha and C that CV usually tunes
- [[scikit-learn]] for the Pipeline, GridSearchCV and splitters used here
- [[time-series]] for forecasting-specific validation
- [[gradient-boosting]] for tuning learning rate, depth and early stopping rounds
- [[imbalanced-data]] for stratification and metrics with rare classes
- [[mlops]] for automating retraining and tuning in production
