---
title: "scikit-learn workflow"
summary: "The scikit-learn way of working: the estimator API (fit, predict, transform), Pipelines and ColumnTransformer for leakage-free preprocessing, cross-validation, hyperparameter search with GridSearchCV, and saving reproducible models."
parent: ml-fundamentals
order: 20
level: intermediate
tags: [ml, sklearn]
updated: 2026-12-06
sources:
  - https://scikit-learn.org/stable/getting_started.html
  - https://scikit-learn.org/stable/developers/develop.html
  - https://scikit-learn.org/stable/modules/compose.html
  - https://scikit-learn.org/stable/modules/grid_search.html
  - https://scikit-learn.org/stable/modules/cross_validation.html
  - https://scikit-learn.org/stable/common_pitfalls.html
  - https://scikit-learn.org/stable/model_persistence.html
  - https://scikit-learn.org/stable/auto_examples/miscellaneous/plot_set_output.html
---

## TL;DR

**scikit-learn** (imported as `sklearn`) is Python's standard library for classical machine learning. Everything is an **estimator** with the same few methods: `fit` learns from data, `predict` makes predictions, `transform` changes data. Because the interface is uniform, you can chain preprocessing and a model into a **Pipeline**, apply different preprocessing to different columns with a **ColumnTransformer**, score the whole thing with **cross-validation**, tune it with **GridSearchCV**, and save it as one object. Doing it this way prevents data leakage and makes experiments reproducible.

## Core idea

### What scikit-learn is (and is not)

scikit-learn covers classical ML on tabular data: linear models, trees and ensembles, SVMs, nearest neighbours, clustering, dimensionality reduction, preprocessing, model selection and metrics. It runs on NumPy and SciPy and accepts pandas DataFrames. It is **not** a deep learning library (use [[pytorch]] for neural networks) and it does not run on GPUs by default. Version 1.x has been stable for years; the examples here assume scikit-learn 1.4 or newer, and newer features are marked with the version that introduced them.

### The estimator API

The whole library follows a few conventions, described in its developer guide:

- An **estimator** is any object that learns from data with `fit(X, y)` (or `fit(X)` for unsupervised methods). Settings are passed to the constructor as **hyperparameters**: `LogisticRegression(C=1.0)`.
- After `fit`, learned values are stored as attributes ending in an **underscore**: `coef_`, `classes_`, `mean_`, `feature_names_in_`. The underscore means "this exists only after fitting".
- A **predictor** also has `predict(X)`, and classifiers usually `predict_proba(X)` (class probabilities) and `score(X, y)` (accuracy for classifiers, R-squared for regressors).
- A **transformer** has `transform(X)` and the shortcut `fit_transform(X)`. Scalers, encoders, imputers and PCA are transformers.
- **X** is a 2D table of shape (n_samples, n_features); **y** is a 1D array of length n_samples.

```mermaid
classDiagram
  class BaseEstimator {
    get_params()
    set_params()
  }
  class Transformer {
    fit(X, y)
    transform(X)
    fit_transform(X, y)
  }
  class Predictor {
    fit(X, y)
    predict(X)
    score(X, y)
  }
  class Pipeline {
    steps
    fit()
    predict()
  }
  BaseEstimator <|-- Transformer
  BaseEstimator <|-- Predictor
  BaseEstimator <|-- Pipeline
  Pipeline o-- Transformer : steps
  Pipeline o-- Predictor : final step
```

Examples of each:

| Role | Examples |
| --- | --- |
| Transformer | `StandardScaler`, `OneHotEncoder`, `SimpleImputer`, `PCA`, `TfidfVectorizer` |
| Classifier | `LogisticRegression`, `RandomForestClassifier`, `HistGradientBoostingClassifier`, `KNeighborsClassifier` |
| Regressor | `LinearRegression`, `Ridge`, `RandomForestRegressor`, `HistGradientBoostingRegressor` |
| Clusterer | `KMeans`, `DBSCAN` |
| Meta-estimator (wraps others) | `Pipeline`, `ColumnTransformer`, `GridSearchCV`, `TransformedTargetRegressor` |

### Pipelines

A **Pipeline** is a list of named steps: zero or more transformers followed by a final estimator. Calling `pipe.fit(X, y)` runs `fit_transform` on each transformer in turn, passing the output on, then `fit` on the model. Calling `pipe.predict(X_new)` runs only `transform` on each step (using what was learned during `fit`) and then `predict`.

Why this matters:

1. **No leakage.** When a pipeline is cross-validated, preprocessing is refitted inside each training fold, so validation rows never influence the learned means or categories.
2. **One object.** The fitted pipeline carries its preprocessing with it, so production code cannot forget a step or apply it differently.
3. **Tunable as a whole.** Hyperparameters of any step can be searched with the `step__param` naming convention (two underscores), for example `model__C` or `pre__num__impute__strategy`.

`make_pipeline(StandardScaler(), LogisticRegression())` builds a pipeline with automatic step names (`standardscaler`, `logisticregression`); `Pipeline([("scale", ...), ("model", ...)])` lets you name them.

### ColumnTransformer

Real tables mix numeric and categorical columns that need different treatment. A **ColumnTransformer** takes a list of `(name, transformer, columns)` triples, applies each transformer to its columns, and concatenates the results side by side. Columns not listed are dropped unless you set `remainder="passthrough"`. `make_column_selector(dtype_include="number")` can pick columns by type.

Calling `.set_output(transform="pandas")` (scikit-learn 1.2+) makes transformers return DataFrames with readable column names, and `get_feature_names_out()` lists the output names, such as `num__monthly_fee` and `cat__plan_basic`.

### Cross-validation and search

- `cross_val_score(estimator, X, y, cv=5, scoring="roc_auc")` returns one score per fold.
- `cross_validate(...)` returns several metrics, fit times and optionally the fitted models.
- **`GridSearchCV`** tries every combination in a **parameter grid**, cross-validates each, and refits the best on all the training data. **`RandomizedSearchCV`** samples a fixed number of combinations, which scales better to many hyperparameters. `HalvingGridSearchCV` (experimental) discards weak candidates early.

```mermaid
flowchart TD
  A["X_train, y_train"] --> B["GridSearchCV(pipeline, param_grid, cv=5)"]
  B --> C["For each parameter combination"]
  C --> D["For each of 5 folds"]
  D --> E["pipeline.fit on 4 folds: preprocessing + model"]
  E --> F["score on held-out fold"]
  F --> G["mean score per combination"]
  G --> H["best_params_ and best_score_"]
  H --> I["refit best pipeline on all X_train"]
  I --> J["evaluate once on X_test"]
```

After fitting, `search.best_params_`, `search.best_score_` (mean CV score), `search.cv_results_` (all results, easy to load into a DataFrame) and `search.best_estimator_` are available, and `search.predict` uses the refitted best pipeline.

### Reproducibility

- **`random_state`**: many estimators and splitters use randomness (shuffling, bootstrap samples, initialisation). Passing an integer such as `random_state=0` makes results repeatable.
- **Fix the CV splitter** (`KFold(n_splits=5, shuffle=True, random_state=0)` or `StratifiedKFold`) so different models are compared on identical folds.
- **Pin versions** (`scikit-learn==1.x.y` in requirements) because defaults and results can change between releases.
- **Save the fitted pipeline** with `joblib.dump(pipe, "model.joblib")` and load with `joblib.load`. Only load files you trust: like Python's `pickle`, loading can execute arbitrary code. Load with the same scikit-learn version that saved the model; the docs also describe `skops.io` as a safer format and ONNX for serving without Python.

### Choosing a first model for tabular data

| Situation | Good first choice | Why |
| --- | --- | --- |
| Any problem | `DummyClassifier` / `DummyRegressor` | baseline to beat |
| Need interpretability, roughly linear signal | `LogisticRegression` / `Ridge` (with scaling) | fast, coefficients are readable |
| Mixed features, non-linear effects, medium or large data | `HistGradientBoostingClassifier` / `Regressor` | strong accuracy, handles missing values natively, little preprocessing |
| Small data, robust default | `RandomForestClassifier` / `Regressor` | few hyperparameters to tune |

## Explained simply

Think of a kitchen where every appliance has the same two buttons: **learn** (`fit`) and **use** (`transform` or `predict`). A peeler learns nothing and just peels; a "season to taste" machine learns the right amount of salt from a sample; the oven (the model) learns how long to bake. Because every appliance has the same buttons, you can bolt them into a conveyor belt (a **Pipeline**): put raw ingredients in one end, get a finished dish out of the other.

**ColumnTransformer** is a sorting station at the start of the belt: potatoes go to the peeler, herbs to the chopper, then everything rejoins.

**Cross-validation** is cooking the same recipe five times with different taste-testers, so one picky tester does not decide everything. **GridSearchCV** is trying every combination of oven temperature and time, five tastings each, and keeping the best recipe. Crucially, the "season to taste" machine is re-tuned for each tasting using only that round's ingredients, so it never sneaks a taste of the judges' plates. That is what "no leakage" means.

## Example

Requires `pip install scikit-learn pandas numpy` (scikit-learn 1.4+). Example 1's output is exact for the classic Iris split; examples 2 and 3 train on random synthetic data, so the scores are approximate and may differ slightly between library versions.

### 1. Simple: the estimator API in five lines

```python
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)                 # 150 flowers, 4 measurements, 3 species
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42)         # 120 train, 30 test

clf = LogisticRegression(max_iter=1000)           # hyperparameters go in the constructor
clf.fit(X_train, y_train)                         # learn
print(clf.classes_)                               # learned attribute (note the underscore)
print(clf.predict(X_test[:5]))                    # predicted species for 5 flowers
print(clf.predict_proba(X_test[:1]).shape)        # one row, one probability per class
print("test accuracy:", clf.score(X_test, y_test))
```

Expected output:

```text
[0 1 2]
[1 0 2 1 1]
(1, 3)
test accuracy: 1.0
```

`max_iter=1000` gives the solver enough iterations to converge and avoids a `ConvergenceWarning`. Iris is very easy, which is why accuracy is perfect here; do not expect that on real data.

### 2. Typical: a full preprocessing + model Pipeline, cross-validated

A synthetic churn table with numbers, categories and missing values.

```python
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

rng = np.random.default_rng(0)
n = 1_000
df = pd.DataFrame({
    "tenure_months": rng.integers(1, 72, n),
    "monthly_fee": rng.normal(50, 15, n).round(2),
    "plan": rng.choice(["basic", "plus", "pro"], n),
    "region": rng.choice(["north", "south", "east", "west"], n),
})
logit = (1.0 - 0.06 * df["tenure_months"] + 0.04 * (df["monthly_fee"] - 50)
         + np.where(df["plan"] == "basic", 1.0, 0.0))          # the hidden true rule
df["churned"] = (rng.random(n) < 1 / (1 + np.exp(-logit))).astype(int)
df.loc[rng.choice(n, 50, replace=False), "monthly_fee"] = np.nan  # 5% missing

X, y = df.drop(columns="churned"), df["churned"]
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=0)

num_cols = ["tenure_months", "monthly_fee"]
cat_cols = ["plan", "region"]
pre = ColumnTransformer([
    ("num", Pipeline([("impute", SimpleImputer(strategy="median")),
                      ("scale", StandardScaler())]), num_cols),
    ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
])
pipe = Pipeline([("pre", pre), ("model", LogisticRegression(max_iter=1000))])

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=0)   # fixed folds
scores = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="roc_auc")
print(f"churn rate: {y.mean():.3f}")
print(f"CV ROC-AUC: {scores.mean():.3f} +/- {scores.std():.3f}")

pipe.fit(X_train, y_train)                                 # fit everything on all train data
print(pipe.named_steps["pre"].get_feature_names_out())     # what the model actually sees
```

Expected output (CV score approximate):

```text
churn rate: 0.357
CV ROC-AUC: 0.79 +/- 0.03
['num__tenure_months' 'num__monthly_fee' 'cat__plan_basic' 'cat__plan_plus'
 'cat__plan_pro' 'cat__region_east' 'cat__region_north'
 'cat__region_south' 'cat__region_west']
```

The imputer, scaler and encoder are refitted inside each of the 5 folds, so the CV score is leakage-free. A ROC-AUC near 0.79 is close to the best possible for this data, because the true rule itself only reaches about 0.80: the rest is noise. One-hot categories are listed alphabetically.

### 3. Real-world: tune, evaluate once, save

Continue from example 2: tune the regularisation strength and the imputation strategy together, then compare with gradient boosting.

```python
import joblib
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GridSearchCV

param_grid = {
    "model__C": [0.01, 0.1, 1.0, 10.0],                    # step name + "__" + parameter
    "pre__num__impute__strategy": ["mean", "median"],      # reach into nested steps
}
search = GridSearchCV(pipe, param_grid, cv=cv, scoring="roc_auc", n_jobs=-1)
search.fit(X_train, y_train)                               # 8 combinations x 5 folds = 40 fits
print("best params:", search.best_params_)
print(f"best CV ROC-AUC: {search.best_score_:.3f}")

# A different model family through the same preprocessing
hgb = Pipeline([("pre", pre), ("model", HistGradientBoostingClassifier(random_state=0))])
print(f"HGB CV ROC-AUC: {cross_val_score(hgb, X_train, y_train, cv=cv, scoring='roc_auc').mean():.3f}")

# Final, single test evaluation of the chosen pipeline, then save it
best = search.best_estimator_                              # already refitted on all X_train
test_auc = roc_auc_score(y_test, best.predict_proba(X_test)[:, 1])
print(f"test ROC-AUC: {test_auc:.3f}")
joblib.dump(best, "churn_model.joblib")

loaded = joblib.load("churn_model.joblib")                 # only load files you trust
new_customer = pd.DataFrame([{"tenure_months": 3, "monthly_fee": 80.0,
                              "plan": "basic", "region": "mars"}])  # unseen region is fine
print("churn probability:", loaded.predict_proba(new_customer)[0, 1].round(1))
```

Expected output (approximate: the chosen `C` and the last digits can differ by version):

```text
best params: {'model__C': 1.0, 'pre__num__impute__strategy': 'median'}
best CV ROC-AUC: 0.79
HGB CV ROC-AUC: 0.77
test ROC-AUC: 0.78
churn probability: 0.9
```

What to take from it: the grid's scores sit within about 0.01 of each other for `C` of 0.1 and above, so do not over-read the "best" one; `pd.DataFrame(search.cv_results_)` shows every combination with its mean and standard deviation, which is how you check this. Gradient boosting does not win here because the true rule is linear in the features; on real data with interactions it often does. The region `"mars"` never appeared in training, and `handle_unknown="ignore"` turns it into all zeros instead of crashing. A new 3-month customer on an expensive basic plan gets a very high churn probability, consistent with the hidden rule. The saved file contains preprocessing and model together, so the production code is just `load` and `predict_proba`.

## Pitfalls

- **Preprocessing outside the pipeline.** `StandardScaler().fit_transform(X)` before `cross_val_score` leaks validation data into the scaler. Put every learned step inside the `Pipeline`.
- **Calling `fit_transform` on test data.** That relearns parameters from test data. On new data always call `transform` (or `predict` on the whole pipeline).
- **Wrong parameter names in grids.** Grid keys must follow `step__param` exactly, with two underscores (`model__C`, not `C` or `model_C`). Use `pipe.get_params().keys()` to list valid names.
- **Ignoring `ConvergenceWarning`.** It means the solver stopped early and the model may be poor. Scale the features and/or raise `max_iter`.
- **Comparing models on different folds.** Without a fixed splitter, each `cross_val_score` call may split differently. Create one `KFold`/`StratifiedKFold` with `random_state` and reuse it.
- **Reporting `best_score_` as the final result.** It is the best of many tries on the same folds, so it is optimistically biased. Report the test score of `best_estimator_`, or use nested cross-validation.
- **Loading untrusted model files.** `joblib.load` and `pickle.load` can run arbitrary code. Only load files you created or trust, and keep the scikit-learn version the same between saving and loading.
- **Forgetting `handle_unknown="ignore"`.** New categories in production make a default `OneHotEncoder` raise an error at prediction time.

> **Note:** Put everything that learns from data inside one `Pipeline`, and do every fit, cross-validation and search on that pipeline. That single habit prevents most leakage bugs and gives you one object to tune, test and deploy.

## Revision questions

<details>
<summary>What do the methods `fit`, `transform`, `fit_transform` and `predict` do?</summary>

`fit` learns parameters from data. `transform` applies learned parameters to change data (transformers). `fit_transform` does both on the same data, usually the training set. `predict` uses a fitted model to produce predictions for new data.

</details>

<details>
<summary>Why does a trailing underscore appear on attributes such as `coef_` and `mean_`?</summary>

It is a scikit-learn convention marking attributes that are learned during `fit`. They do not exist before fitting, which helps distinguish learned values from hyperparameters set in the constructor.

</details>

<details>
<summary>How does a Pipeline prevent data leakage during cross-validation?</summary>

Cross-validation fits the whole pipeline on each training fold, so every preprocessing step learns its parameters (means, categories, medians) from that fold only, and the validation fold is only transformed, never learned from.

</details>

<details>
<summary>What would happen if a category appears at prediction time that the OneHotEncoder never saw, and how do you handle it?</summary>

With the default `handle_unknown="error"`, `transform` raises an error and the prediction fails. Setting `handle_unknown="ignore"` encodes the unknown category as all zeros so prediction continues.

</details>

<details>
<summary>Why is `GridSearchCV.best_score_` an optimistic estimate of real performance?</summary>

It is the maximum over many candidates scored on the same folds, so some of its advantage is luck in fitting those particular folds. A separate test set, or nested cross-validation, gives an unbiased estimate.

</details>

<details>
<summary>Practical: build a pipeline that imputes missing numbers with the median, scales them, and fits a Ridge regression, then score it with 5-fold CV on `X`, `y` using RMSE.</summary>

```python
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

pipe = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), Ridge())
rmse = -cross_val_score(pipe, X, y, cv=5, scoring="neg_root_mean_squared_error")
print(rmse.mean())
```

</details>

## Related

- [[ml-fundamentals]]
- [[model-evaluation]]
- [[feature-engineering]]
- [[supervised-learning]]
- [[decision-trees-ensembles]]
- [[mlops]]
