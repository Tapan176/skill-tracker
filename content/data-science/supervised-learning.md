---
title: "Supervised learning"
summary: "Learning a mapping from inputs to known answers. Regression predicts numbers, classification predicts categories; this page covers the workflow, the main algorithm families, the bias-variance trade-off and how to pick a model."
parent: null
order: 80
level: intermediate
tags: [ml]
updated: 2026-12-06
sources:
  - https://scikit-learn.org/stable/supervised_learning.html
  - https://scikit-learn.org/stable/machine_learning_map.html
  - https://scikit-learn.org/stable/modules/cross_validation.html
  - https://scikit-learn.org/stable/common_pitfalls.html
  - https://www.statlearning.com/
---

## TL;DR

In **supervised learning** you give an algorithm many examples where you already know the right answer, and it learns a rule that maps inputs to answers so it can predict answers for new inputs. If the answer is a number it is **regression**; if it is a category it is **classification**. The craft is less about the algorithm and more about the workflow: split data honestly, start with a simple baseline, validate with cross-validation, and pick the simplest model that is good enough.

## Core idea

### Vocabulary first

- A **sample** (row, observation, example) is one thing you want to make a prediction about: a customer, an email, a house.
- **Features** (inputs, predictors, `X`) are the columns describing each sample.
- The **label** or **target** (`y`) is the known answer for each training sample.
- A **model** is a function with adjustable **parameters**. **Training** (fitting) means adjusting the parameters so the model's predictions match the labels on the training data.
- **Hyperparameters** are settings you choose before training (tree depth, regularisation strength). They are not learned from the data directly.
- **Generalisation** is how well the model does on data it has never seen. This is the only thing that matters in the end.

"Supervised" means the labels supervise the learning, like a teacher marking answers. In [[unsupervised-learning]] there are no labels.

### Regression vs classification

| | Regression | Classification |
| --- | --- | --- |
| Target | Continuous number | Discrete category |
| Examples | House price, demand next week, delivery time | Spam or not, churn or not, digit 0-9 |
| Typical output | A number | A class, often with a probability |
| Common metrics | MAE, RMSE, R² | Accuracy, precision, recall, F1, ROC AUC, log loss |
| Baseline | Predict the mean | Predict the most frequent class |

Classification with two classes is **binary**; with more it is **multiclass**; when each sample can have several labels at once it is **multilabel**.

### The workflow

```mermaid
flowchart TD
  A["Define the question and the target"] --> B["Collect and clean data"]
  B --> C["Split: train / test"]
  C --> D["Baseline model"]
  D --> E["Feature engineering + candidate models"]
  E --> F["Cross-validate on train set"]
  F --> G{"Good enough?"}
  G -->|no| E
  G -->|yes| H["Final check on test set (once)"]
  H --> I["Deploy and monitor"]
```

Three ideas carry most of the weight:

1. **Hold-out test set.** Before doing anything, set aside a **test set** (often 20%) that you touch only once at the very end. It estimates how the model will do on new data.
2. **Cross-validation.** To compare models and tune hyperparameters without touching the test set, use **k-fold cross-validation**: split the training data into k parts, train on k-1, validate on the remaining one, rotate, and average the k scores.
3. **Baseline.** A model that ignores the features (predict the mean or the majority class). If your fancy model cannot beat it clearly, something is wrong.

### Overfitting, underfitting and the bias-variance trade-off

- **Underfitting**: the model is too simple to capture the pattern. Training and validation errors are both high. This is high **bias** (systematic error from wrong assumptions).
- **Overfitting**: the model memorises noise in the training data. Training error is low but validation error is high. This is high **variance** (the model would change a lot if trained on a different sample).
- **Model complexity** (deeper trees, more features, smaller regularisation) usually lowers bias and raises variance. The best model sits in between.

| Symptom | Diagnosis | Try |
| --- | --- | --- |
| Train bad, validation bad | Underfitting | More features, more flexible model, less regularisation |
| Train great, validation much worse | Overfitting | More data, simpler model, more regularisation, fewer features |
| Train and validation both good and close | Healthy | Check the test set, then ship |

### The main algorithm families

| Family | Idea | Strengths | Weaknesses | Page |
| --- | --- | --- | --- | --- |
| Linear / logistic regression | Weighted sum of features | Fast, interpretable, strong baseline | Misses non-linear patterns unless you engineer features | [[linear-regression]] |
| Decision trees | Series of if/else splits | Handles mixed data, no scaling needed, readable | Single trees overfit easily | [[decision-trees-ensembles]] |
| Ensembles (random forest, gradient boosting) | Combine many trees | Usually the best on tabular data | Less interpretable, more tuning | [[decision-trees-ensembles]] |
| k-nearest neighbours | Copy the answer of similar samples | No training, simple | Slow on big data, needs scaling | [[svm-knn-naive-bayes]] |
| Support vector machines | Widest possible margin between classes | Strong on medium-size, high-dimensional data | Slow beyond ~100k rows, needs scaling | [[svm-knn-naive-bayes]] |
| Naive Bayes | Probability with an independence shortcut | Very fast, good for text | Probabilities poorly calibrated | [[svm-knn-naive-bayes]] |
| Neural networks | Stacked non-linear layers | Images, text, audio, huge data | Data-hungry, costly, harder to tune | [[neural-network-basics]] |

A rough rule for **tabular data** (rows and columns, like a spreadsheet) in 2026: start with logistic or linear regression as a baseline, then try a gradient-boosted tree model (`HistGradientBoostingClassifier`, XGBoost, LightGBM, CatBoost). For **unstructured data** (images, audio, free text) deep learning dominates.

### Data leakage

**Data leakage** is when information that would not be available at prediction time sneaks into training. Examples: scaling using the mean of the whole dataset (including the test set), a feature like "refund_issued" when predicting whether a customer will complain, or random splitting of time-ordered data so the model sees the future. Leakage produces great validation scores and a model that fails in production. The scikit-learn defence is to put every preprocessing step inside a **Pipeline** so it is fitted only on the training folds.

```mermaid
flowchart LR
  subgraph Pipeline
    P1["Imputer"] --> P2["Scaler / Encoder"] --> P3["Model"]
  end
  TR["Training fold"] -->|fit| Pipeline
  VA["Validation fold"] -->|"transform + predict only"| Pipeline
```

## Explained simply

Think of learning to identify mushrooms with an expert. The expert shows you 500 mushrooms and tells you, for each one, "edible" or "poisonous" (labels). You notice patterns: cap colour, gill shape, smell (features). After a while you form your own rule of thumb (the model).

How do you know your rule of thumb works? You must not test yourself on the same 500 mushrooms: you might simply have memorised them (overfitting). So the expert keeps 100 mushrooms hidden (test set) and only shows them at the end. While practising, you can quiz yourself by covering a different fifth of your 500 each time (cross-validation).

A "baseline" is the lazy rule "everything is edible". If 80% of mushrooms are edible, that rule is 80% accurate and still deadly. That is why you compare against it and why accuracy alone can mislead when classes are imbalanced.

Regression is the same game with numbers: instead of "edible or not", the expert tells you each mushroom's weight, and you learn to guess weight from size and shape.

## Example

All examples use scikit-learn 1.8+ and pandas. Install with `pip install scikit-learn pandas`.

### 1. Simple: your first classifier

```python
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import accuracy_score

X, y = load_iris(return_X_y=True)            # 150 flowers, 4 measurements, 3 species
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42)    # fixed seed so the split is repeatable

model = KNeighborsClassifier(n_neighbors=5)  # predict by majority vote of 5 nearest flowers
model.fit(X_train, y_train)                  # "training" = storing the examples for k-NN
pred = model.predict(X_test)

print("train size:", X_train.shape, "test size:", X_test.shape)
print("test accuracy:", accuracy_score(y_test, pred))
```

Expected output:

```
train size: (120, 4) test size: (30, 4)
test accuracy: 1.0
```

Iris is an easy dataset and this particular split happens to be perfect; other random splits typically give 0.93 to 1.0. That variation is exactly why the next example uses cross-validation instead of a single split.

### 2. Typical: baseline vs model with cross-validation

```python
from sklearn.datasets import load_diabetes
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import cross_val_score

X, y = load_diabetes(return_X_y=True)        # 442 patients, 10 features, disease progression score

models = {
    "baseline (mean)": DummyRegressor(strategy="mean"),
    "linear regression": LinearRegression(),
    "gradient boosting": HistGradientBoostingRegressor(max_iter=200, learning_rate=0.05),
}
for name, m in models.items():
    # 5-fold CV; scikit-learn maximises scores, so errors are returned negated
    scores = cross_val_score(m, X, y, cv=5, scoring="neg_root_mean_squared_error")
    print(f"{name:18s} RMSE = {-scores.mean():.0f} (fold std {scores.std():.0f})")
```

Expected output (approximate; your numbers may differ by a few units):

```
baseline (mean)    RMSE = 78 (fold std 3)
linear regression  RMSE = 55 (fold std 3)
gradient boosting  RMSE = 59 (fold std 3)
```

Both real models beat the baseline by a wide margin. On this small, mostly linear dataset plain linear regression is as good as or better than boosting: a reminder that the fanciest model does not always win, and that the fold-to-fold spread tells you whether a difference is meaningful.

### 3. Real-world: churn prediction with a leak-proof pipeline

A realistic table has numeric and categorical columns. A `ColumnTransformer` scales numbers and one-hot encodes categories, and the whole thing sits in a `Pipeline` so cross-validation cannot leak.

```python
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.dummy import DummyClassifier
from sklearn.model_selection import cross_validate

# Simulated customer table (in real life: pd.read_csv / read_parquet)
rng = np.random.default_rng(7)
n = 2000
df = pd.DataFrame({
    "tenure_months": rng.integers(1, 72, n),
    "monthly_fee": rng.normal(50, 20, n).clip(10, 150).round(2),
    "support_calls": rng.poisson(1.5, n),
    "plan": rng.choice(["basic", "standard", "premium"], n, p=[0.5, 0.3, 0.2]),
})
logit = (0.5 - 0.06 * df.tenure_months + 0.02 * (df.monthly_fee - 50)
         + 0.6 * df.support_calls - 0.8 * (df.plan == "premium"))
df["churned"] = rng.random(n) < 1 / (1 + np.exp(-logit))

X, y = df.drop(columns="churned"), df["churned"]
print(f"churn rate: {y.mean():.3f}")

prep = ColumnTransformer([
    ("num", StandardScaler(), ["tenure_months", "monthly_fee", "support_calls"]),
    ("cat", OneHotEncoder(handle_unknown="ignore"), ["plan"]),  # unseen categories -> all zeros
])

candidates = {
    "majority class": DummyClassifier(strategy="most_frequent"),
    "logistic regression": LogisticRegression(),
    "gradient boosting": HistGradientBoostingClassifier(),
}
for name, clf in candidates.items():
    pipe = Pipeline([("prep", prep), ("clf", clf)])
    res = cross_validate(pipe, X, y, cv=5, scoring=["accuracy", "roc_auc"])
    print(f"{name:20s} acc={res['test_accuracy'].mean():.3f}  auc={res['test_roc_auc'].mean():.3f}")
```

Expected output (the first two lines are exact; model scores are approximate):

```
churn rate: 0.338
majority class       acc=0.662  auc=0.500
logistic regression  acc=0.76   auc=0.83
gradient boosting    acc=0.74   auc=0.81
```

The data was generated from a logistic formula, so logistic regression is the "right" model and edges out boosting; the best achievable accuracy for this data is about 0.77. The majority-class baseline already scores 66% accuracy but has AUC 0.5 (no ranking ability), which shows why you report more than one metric. Next steps would be tuning with `GridSearchCV` on the same pipeline, then one final evaluation on a held-out test set.

## Pitfalls

- **Evaluating on training data.** Training accuracy says how well the model memorised, not how well it generalises. Always report validation or test scores.
- **Tuning on the test set.** If you look at test scores, change something, and look again, the test set becomes part of training and its score becomes optimistic. Tune with cross-validation; use the test set once.
- **Preprocessing outside the pipeline.** Calling `StandardScaler().fit(X)` on all data before splitting leaks test statistics. Put every step that learns from data in a `Pipeline`.
- **Random splits on time-ordered or grouped data.** For time series use `TimeSeriesSplit`; when several rows belong to the same patient or user, use `GroupKFold` so one person never appears in both train and validation.
- **Trusting accuracy on imbalanced data.** With 1% fraud, predicting "never fraud" is 99% accurate and useless. Use precision, recall, F1, PR AUC, and `stratify=y` when splitting.
- **Skipping the baseline.** Without a dummy model you cannot tell whether 0.85 is impressive or trivial.
- **Leaky features.** A column that is only known after the outcome (for example "account_closed_date" when predicting churn) gives a near-perfect but useless model. Ask, for each feature: would I have this value at prediction time?

> **Note:** The single most important habit is to keep evaluation honest: split first, fit all preprocessing inside a pipeline, compare against a baseline, and touch the test set only once.

## Revision questions

<details>
<summary>What distinguishes supervised from unsupervised learning, and regression from classification?</summary>

Supervised learning trains on examples that come with known answers (labels); unsupervised learning has no labels and looks for structure. Within supervised learning, regression predicts a continuous number and classification predicts a category.

</details>

<details>
<summary>Why do we need both cross-validation and a separate test set?</summary>

Cross-validation is used repeatedly to compare models and tune hyperparameters, so its score is slightly optimistic for the chosen model. The test set is touched once at the end to give an unbiased estimate of performance on new data.

</details>

<details>
<summary>Your model has 99% training accuracy and 70% validation accuracy. What is happening and what would you try?</summary>

It is overfitting (high variance). Try a simpler model or stronger regularisation, fewer or better features, more training data, or for trees a smaller depth or more trees in an ensemble.

</details>

<details>
<summary>What would happen if you standardised the full dataset before calling train_test_split?</summary>

The scaler's mean and standard deviation would include test-set rows, so information from the test set would leak into training. The effect is often small for scaling but can be large for steps like target encoding or feature selection, and it makes the evaluation dishonest. Fit preprocessing inside a pipeline on training data only.

</details>

<details>
<summary>For a new tabular problem with 50,000 rows and mixed numeric and categorical columns, which models would you try first and why?</summary>

A dummy baseline, then logistic or linear regression as an interpretable baseline, then a gradient-boosted tree model such as `HistGradientBoostingClassifier` or LightGBM, which usually performs best on tabular data and handles non-linearities and interactions.

</details>

<details>
<summary>Practical task: in example 3, add a k-NN classifier to the candidates and compare. What do you expect?</summary>

Add `"knn": KNeighborsClassifier(n_neighbors=25)` (import from `sklearn.neighbors`). Because the pipeline already scales numeric features, k-NN works; expect accuracy somewhat below logistic regression, since the true relationship is a smooth linear one that k-NN can only approximate locally.

</details>

## Related

- [[ml-fundamentals]]
- [[linear-regression]]
- [[decision-trees-ensembles]]
- [[svm-knn-naive-bayes]]
- [[model-evaluation]]
- [[scikit-learn]]
