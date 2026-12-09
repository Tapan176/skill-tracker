---
title: "Machine learning fundamentals"
summary: "What machine learning is: supervised vs unsupervised learning, features and labels, train/validation/test splits, baselines, overfitting and underfitting, the bias-variance trade-off, and the end-to-end ML workflow."
parent: null
order: 70
level: beginner
tags: [ml]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/tutorial/basic/tutorial.html
  - https://scikit-learn.org/stable/modules/cross_validation.html
  - https://scikit-learn.org/stable/auto_examples/model_selection/plot_underfitting_overfitting.html
  - https://scikit-learn.org/stable/common_pitfalls.html
  - https://developers.google.com/machine-learning/crash-course
  - https://hastie.su.domains/ISLP/ISLP_website.pdf.download.html
---

## TL;DR

**Machine learning (ML)** is getting a computer to learn a rule from examples instead of writing the rule by hand. In **supervised learning** you have inputs (**features**) and known answers (**labels**) and learn to predict the answer for new inputs; in **unsupervised learning** there are no answers and you look for structure such as groups. The central challenge is **generalisation**: doing well on data the model has never seen. You measure it by holding data back (**train / validation / test** splits), comparing against a simple **baseline**, and steering between **underfitting** (too simple) and **overfitting** (memorising noise), which is the **bias-variance trade-off**.

## Explained simply

### The problem, before any jargon

Some rules are easy to write by hand: "if the order total is over 50, shipping is free". Others are not. How do you write a rule that says which emails are spam, or what a house will sell for? You could try listing suspicious words or pricing formulas forever, and you would always be behind.

**Machine learning (ML)** flips the job around. Instead of writing the rule, you collect many examples where you already know the answer, and an algorithm finds a rule that fits them. The catch is that fitting old examples is easy; a program can just memorise them. What you actually need is a rule that works on examples it has **never seen**. Almost every idea in this topic exists to measure that honestly and to avoid fooling yourself.

### The picture to keep in your head

Think of a student preparing for an exam using a book of past questions with answers at the back.

- Each past question is an **example** (one row of data: one email, one house).
- The facts given in a question are the **features** (the inputs, such as a house's size). All of them together are written **X**.
- The answer at the back is the **label** or **target**, written **y** (the price, or "spam"/"not spam").
- The student's way of answering is the **model**: a rule with adjustable numbers called **parameters**. Practising until answers match the back of the book is **training** (or **fitting**).
- Choices the student makes *before* practising, such as how many hours or which method, are **hyperparameters**.
- Learning from questions that come with answers is **supervised learning**. If you predict a number it is **regression**; if you predict a category it is **classification**. Being handed a pile of questions with no answers and asked to sort them into groups is **unsupervised learning**.
- A **mock exam** the student uses to decide how to study is the **validation set**. The **real exam**, sat once at the end, is the **test set**. The practice book is the **training set**.
- A student who learns one lazy rule ("always answer C") is **underfitting**: bad on practice and on the exam. A student who memorises every answer word for word is **overfitting**: perfect on practice, lost when the exam rewords a question.
- What a student who never studied would score is the **baseline**. If you barely beat it, studying did not help.
- Doing well on new questions is **generalisation**, the whole point.

### Step by step: predicting house prices with four houses

Training set, size in m² and price in thousands:

| Size | Price |
| --- | --- |
| 50 | 180 |
| 80 | 245 |
| 100 | 305 |
| 120 | 345 |

Validation set (kept hidden while fitting): a 60 m² house that sold for 195 and a 140 m² house that sold for 405. To keep the arithmetic simple, measure error as the average distance between prediction and truth.

1. **Baseline**: always predict the training average, (180 + 245 + 305 + 345) / 4 = 268.75. Training errors: 88.75, 23.75, 36.25, 76.25, average **56.25**. Validation errors: 73.75 and 136.25, average **105**.
2. **Straight-line model**: the best-fitting line through the training points is about price = 58 + 2.4 × size. Training predictions 178, 250, 298, 346; errors 2, 5, 7, 1, average **3.75**. Validation: 58 + 2.4 × 60 = 202 (error 7) and 58 + 2.4 × 140 = 394 (error 11), average **9**.
3. **Memoriser**: answer with the price of the most similar training house. On training data it looks up the exact house, so error **0**. Validation: 60 m² is closest to 50 m², predicts 180 (error 15); 140 m² is closest to 120 m², predicts 345 (error 60). Average **37.5**.

| Model | Training error | Validation error |
| --- | --- | --- |
| Baseline (always 268.75) | 56.25 | 105 |
| Straight line | 3.75 | 9 |
| Memoriser | 0 | 37.5 |

Read the table the way an ML practitioner does. The memoriser has the best training score and is still four times worse than the line on unseen houses: classic overfitting. The line beats the baseline by a wide margin, and its training and validation errors are close, which is what a good fit looks like. Choosing by training error alone would have picked the worst real-world model.

### Why there are three splits, not two

Every time you compare models on the validation set and keep the winner, your choices bend a little toward that particular data. After twenty rounds, the validation score flatters you. So a separate **test set** stays locked away and is used once, at the end, for the number you report. Typical shares are 60 to 80% training, 10 to 20% validation and 10 to 20% test. With little data, **cross-validation** reuses the training data: split it into, say, 5 **folds**, train 5 times, each time validating on a different fold, and average.

How you split matters too. Keep class proportions equal across splits (**stratified**) when one class is rare. Keep all rows of one customer or patient in the same split (**group** split). For anything over time, train on the past and test on the future, or the model gets to peek ahead.

### Bias and variance in plain words

A model's error on new data comes from three sources. **Bias** is being systematically wrong because the model is too simple (the lazy student). **Variance** is being jumpy: retrain on slightly different examples and the answers change a lot (the memoriser). **Irreducible error** is pure noise no model can predict, such as one buyer who simply loved the garden. Making a model more flexible lowers bias but raises variance, so validation error first falls, then rises: a U-shape whose bottom is the model you want. Against overfitting: more data, simpler models, **regularisation** (a penalty on large parameters that keeps the model smooth). Against underfitting: more flexible models and better features.

### The workflow in one pass

Frame the question and pick a success metric, collect and explore data, split **before** any processing that learns from data, build features from training data only, fit a baseline, try models, compare on validation, test once, deploy, and keep monitoring, because real-world data drifts over time.

### How to spot it

- Training score near perfect, validation much worse: overfitting.
- Both scores poor and close together: underfitting.
- "95% accurate" with no baseline quoted: check how often the most common class appears; it may be 95%.
- A test score that keeps improving as you tweak things: the test set is being used as a validation set.
- Suspiciously good results on a forecasting problem: a random split let the model see the future.
- Scaling or filling missing values on the full dataset before splitting: information leaked from validation and test into training.

## Core idea

### From rules to learning

Traditional programming: you write rules, the computer applies them to data. Machine learning: you give data and answers, and an algorithm finds the rules. A spam filter written by hand needs someone to list suspicious words forever; a learned spam filter infers which patterns matter from thousands of emails already marked as spam or not.

Key terms:

- An **example** (or **sample**, **instance**, **observation**) is one row: one email, one house, one customer.
- A **feature** is one input column; together they form the **feature matrix**, written **X** (rows = examples, columns = features).
- The **label** or **target**, written **y**, is the answer you want to predict.
- A **model** is a function with adjustable numbers called **parameters** (for example the slope and intercept of a line).
- **Training** (or **fitting**) is adjusting parameters to make predictions close to the labels, usually by minimising a **loss function** that measures error.
- **Hyperparameters** are settings you choose before training rather than learn from data, such as the degree of a polynomial or the depth of a tree.
- **Inference** (or **prediction**) is using the trained model on new data.

### Types of machine learning

| Type | Data | Goal | Examples | Typical algorithms |
| --- | --- | --- | --- | --- |
| **Supervised: regression** | X and numeric y | predict a number | house price, delivery time | linear regression, gradient boosting |
| **Supervised: classification** | X and categorical y | predict a class | spam or not, disease type | logistic regression, random forest |
| **Unsupervised: clustering** | X only | find groups | customer segments | k-means, DBSCAN |
| **Unsupervised: dimensionality reduction** | X only | compress features | visualising 100 features in 2D | PCA, UMAP |
| **Reinforcement learning** | an environment and rewards | learn actions | game playing, robotics | Q-learning, policy gradients |

**Self-supervised learning**, used to pre-train large language models, creates labels from the data itself (predict the next word), blurring the line between the first two rows. Details in [[supervised-learning]] and [[unsupervised-learning]].

### Generalisation and data splits

A model that scores 100% on the data it trained on may simply have memorised it. What you care about is performance on **new, unseen data**: **generalisation**. To estimate it you hide some data from training.

| Split | Typical share | Used for | Rule |
| --- | --- | --- | --- |
| **Training set** | 60 to 80% | fitting parameters | the model sees it |
| **Validation set** | 10 to 20% | choosing features, models, hyperparameters | look as often as you like; it gets "used up" gradually |
| **Test set** | 10 to 20% | one final, honest estimate | look **once**, at the very end |

Why three sets? Every time you pick the model that does best on validation data, you tune your choices to that data a little. After many rounds the validation score is optimistic. The untouched test set gives the honest number.

**Cross-validation** makes better use of small datasets: split the training data into k **folds** (commonly 5), train k times, each time validating on a different fold, and average the scores. It replaces a single validation set; you still keep a separate test set. See [[model-evaluation]].

How you split matters:

- **Random split**: fine when rows are independent.
- **Stratified split**: keeps class proportions the same in each split; important for imbalanced classes.
- **Group split**: keeps all rows of one entity (a patient, a customer) in the same split, so the model cannot recognise individuals.
- **Time-based split**: train on the past, test on the future. Mandatory for forecasting; a random split would let the model "see the future".

### Baselines

A **baseline** is the simplest reasonable prediction: the mean (regression), the most frequent class (classification), or "same as yesterday" (forecasting). Any model must beat it. If 95% of transactions are legitimate, a model that always says "legitimate" is 95% accurate and useless. Without a baseline, you cannot tell whether 95% is impressive.

### Underfitting, overfitting and the bias-variance trade-off

- **Underfitting**: the model is too simple to capture the pattern. Error is high on training *and* validation data. Example: fitting a straight line to a curve.
- **Overfitting**: the model is so flexible that it fits the noise in the training data. Training error is low, validation error is high. Example: a degree-15 polynomial through 40 noisy points.
- **Good fit**: both errors are low and close to each other.

The **bias-variance trade-off** explains why. A model's expected error on new data splits into three parts:

- **Bias**: error from wrong assumptions; the model is systematically off (underfitting).
- **Variance**: error from sensitivity to the particular training sample; retrain on slightly different data and predictions change a lot (overfitting).
- **Irreducible error** (noise): randomness no model can predict.

More flexible models (higher **model complexity**) lower bias but raise variance. Plotted against complexity, training error keeps falling while validation error falls and then rises again: a U-shape. The bottom of the U is the sweet spot.

```mermaid
stateDiagram-v2
  direction LR
  Underfit: Underfitting
  Underfit: high train error, high val error
  Good: Good fit
  Good: low train error, low val error
  Overfit: Overfitting
  Overfit: very low train error, high val error
  Underfit --> Good: more complexity or better features
  Good --> Overfit: too much complexity
  Overfit --> Good: regularise, simplify, more data
```

Tools against overfitting: more training data, simpler models, fewer or better features, **regularisation** (a penalty on large parameters that keeps the model smooth, such as L1/L2 penalties), early stopping, and ensembles that average many models. Tools against underfitting: more expressive models, better features, less regularisation.

### The ML workflow

```mermaid
flowchart TD
  A["Frame the problem and metric"] --> B["Collect and understand data"]
  B --> C["Split: train, validation, test"]
  C --> D["Clean and engineer features on train"]
  D --> E["Baseline model"]
  E --> F["Train candidate models"]
  F --> G["Evaluate on validation or CV"]
  G -->|not good enough| D
  G --> H["Final check on test set"]
  H --> I["Deploy and monitor"]
  I -->|data drifts| B
```

1. **Frame the problem**: what decision will the prediction support, what is one example, which **metric** defines success (and what error costs more)?
2. **Data**: gather, explore ([[eda]]), clean ([[data-wrangling]]).
3. **Split** early, before any learned preprocessing, to avoid leakage.
4. **Features**: build them using training data only ([[feature-engineering]]).
5. **Baseline**, then candidate models.
6. **Evaluate and iterate** with validation or cross-validation.
7. **Test once**, report that number.
8. **Deploy and monitor**: real-world data changes over time (**data drift**), so performance must be tracked and models retrained. See [[mlops]].

## Example

Examples 1 and 2 use only NumPy and pandas (run with NumPy 2.x and pandas 3.0). Example 3 uses scikit-learn; its numbers are approximate because they can shift slightly between library versions.

### 1. Simple: split, baseline, model, test once

Predict a house price (in thousands) from its size.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(7)
n = 500
df = pd.DataFrame({"size_m2": rng.uniform(30, 150, n).round()})
df["price_k"] = (50 + 2.5 * df["size_m2"] + rng.normal(0, 25, n)).round(1)  # true rule + noise

# Shuffle, then split 60 / 20 / 20
df = df.sample(frac=1, random_state=0).reset_index(drop=True)
train, val, test = df.iloc[:300], df.iloc[300:400], df.iloc[400:]
print(len(train), len(val), len(test))

def rmse(pred, actual):          # root mean squared error, in the target's units
    return float(np.sqrt(np.mean((pred - actual) ** 2)))

# Baseline: always predict the training mean
baseline = train["price_k"].mean()
print("baseline val RMSE:", round(rmse(baseline, val["price_k"]), 1))

# Model: a straight line, fitted on training data only
slope, intercept = np.polyfit(train["size_m2"], train["price_k"], deg=1)
print("learned:", round(intercept, 1), "+", round(slope, 2), "* size")
print("model val RMSE:", round(rmse(intercept + slope * val["size_m2"], val["price_k"]), 1))

# Only at the very end: one look at the test set
print("model test RMSE:", round(rmse(intercept + slope * test["size_m2"], test["price_k"]), 1))
```

```text
300 100 100
baseline val RMSE: 91.0
learned: 45.3 + 2.54 * size
model val RMSE: 23.5
model test RMSE: 23.2
```

The model learned parameters (45.3 and 2.54) close to the true rule (50 and 2.5) from noisy data. Its error of about 23 is close to the noise level we added (standard deviation 25), which is the irreducible error: no model could do much better. It beats the baseline by a factor of four, and validation and test errors agree, a sign of a good fit.

### 2. Typical: watching overfitting happen

Fit polynomials of increasing degree to 40 noisy points from a sine curve and compare training and validation error.

```python
import numpy as np

rng = np.random.default_rng(1)
n = 60
x = rng.uniform(0, 1, n)
y = np.sin(2 * np.pi * x) + rng.normal(0, 0.3, n)   # true pattern + noise (std 0.3)

x_tr, y_tr = x[:40], y[:40]                          # x is already random, so slicing is a random split
x_va, y_va = x[40:], y[40:]

def rmse(a, b):
    return np.sqrt(np.mean((a - b) ** 2))

print("degree  train_rmse  val_rmse")
for degree in [1, 3, 5, 9, 15]:                      # degree is a hyperparameter
    coefs = np.polyfit(x_tr, y_tr, deg=degree)       # fit on training data only
    tr = rmse(np.polyval(coefs, x_tr), y_tr)
    va = rmse(np.polyval(coefs, x_va), y_va)
    print(f"{degree:>6}  {tr:>10.3f}  {va:>8.3f}")
```

```text
degree  train_rmse  val_rmse
     1       0.502     0.444
     3       0.208     0.257
     5       0.203     0.247
     9       0.181     0.254
    15       0.140     0.349
```

Read it as the U-shape. Degree 1 (a line) **underfits**: both errors are high. Degrees 3 to 5 fit well: errors are low and near the noise level of 0.3. Degree 15 **overfits**: training error keeps dropping (0.140, below the noise level, which means it is fitting noise) while validation error rises to 0.349. If you only looked at training error you would pick the worst model. We picked the degree with validation data; the test set would still be needed for an honest final number.

### 3. Real-world: the workflow with scikit-learn

A classification problem: predict whether a breast tumour is malignant or benign from 30 measurements (a dataset bundled with scikit-learn). Install with `pip install scikit-learn`.

```python
from sklearn.datasets import load_breast_cancer
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True, as_frame=True)
print(X.shape, y.value_counts().to_dict())          # 1 = benign, 0 = malignant

# Hold out a test set first; stratify keeps the class ratio in both parts
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, stratify=y, random_state=0)

baseline = DummyClassifier(strategy="most_frequent")   # always predicts "benign"
model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))

# Compare with 5-fold cross-validation on the TRAINING data only
for name, est in [("baseline", baseline), ("logreg", model)]:
    scores = cross_val_score(est, X_train, y_train, cv=5, scoring="accuracy")
    print(f"{name}: CV accuracy {scores.mean():.3f} +/- {scores.std():.3f}")

# Final, single evaluation on the untouched test set
model.fit(X_train, y_train)
print("test accuracy:", round(model.score(X_test, y_test), 3))
```

Expected output (approximately; the last digits may differ by version):

```text
(569, 30) {1: 357, 0: 212}
baseline: CV accuracy 0.627 +/- 0.004
logreg: CV accuracy 0.977 +/- 0.015
test accuracy: 0.97
```

The baseline gets about 63% by always saying "benign", because 357 of 569 tumours are benign. The scaled logistic regression gets about 97 to 98%, far above it. The cross-validation spread (+/- about 0.01 to 0.02) tells you how much the score depends on which rows land in which fold, so a 0.5% difference between two models would be noise. For a medical problem, accuracy is not enough: missing a malignant tumour is far worse than a false alarm, which is why [[model-evaluation]] covers recall and precision.

## Pitfalls

- **Evaluating on training data.** Training scores reward memorisation. Always report validation or cross-validated scores, and a final test score.
- **Peeking at the test set.** Using it to choose features or hyperparameters turns it into a second validation set and makes the final number optimistic. Lock it away until the end.
- **No baseline.** "92% accuracy" means nothing if the majority class is 93%. Always compute the dumbest reasonable prediction first.
- **Random splits for time series or grouped data.** Random splits leak future information or let the model memorise individuals. Use time-based or group-based splits when rows are related.
- **Preprocessing before splitting.** Fitting scalers, imputers or encoders on all the data leaks test information. Split first and use pipelines.
- **Chasing tiny score differences.** A 0.3% gain within the cross-validation spread is noise. Compare means *and* spreads, and prefer the simpler model when scores tie.
- **Optimising the wrong metric.** Accuracy on imbalanced data, or RMSE when the business cares about relative error, leads to models that are good on paper and bad in practice. Choose the metric when framing the problem.
- **Assuming the world stays still.** Customer behaviour, prices and sensors drift. Monitor production performance and plan for retraining.

> **Note:** The goal of machine learning is not to fit the data you have; it is to predict data you have not seen. Every practice in this topic (splits, baselines, cross-validation, regularisation) exists to measure or improve that.

## Revision questions

<details>
<summary>What is the difference between supervised and unsupervised learning? Give one example of each.</summary>

Supervised learning uses labelled examples (features plus known answers) to learn to predict the answer, for example predicting house prices. Unsupervised learning has no labels and finds structure in the features, for example grouping customers into segments.

</details>

<details>
<summary>Why do we need a test set in addition to a validation set?</summary>

Choosing models and hyperparameters by validation score gradually tunes your choices to the validation data, so its score becomes optimistic. The test set is used once at the end to give an unbiased estimate of performance on new data.

</details>

<details>
<summary>How do you recognise overfitting and underfitting from training and validation errors?</summary>

Underfitting: both errors are high and similar. Overfitting: training error is low but validation error is much higher. A good fit has both low and close together.

</details>

<details>
<summary>Explain the bias-variance trade-off in one or two sentences.</summary>

Simple models make strong assumptions and are systematically wrong (high bias); very flexible models fit the noise of their particular training sample and change a lot with new samples (high variance). Increasing complexity lowers bias but raises variance, so the best model balances the two.

</details>

<details>
<summary>What would happen if you randomly split a sales forecasting dataset instead of splitting by time?</summary>

Training data would include days after some test days, so the model could use future information (later trends, seasonality already observed) to predict the past. The evaluation would look much better than real forecasting performance.

</details>

<details>
<summary>Practical: given a pandas Series `y_train` of class labels, write code for the accuracy of a most-frequent-class baseline on `y_val`.</summary>

```python
majority = y_train.mode()[0]
baseline_acc = (y_val == majority).mean()
```

</details>

## Related

- [[model-evaluation]]
- [[scikit-learn]]
- [[feature-engineering]]
- [[supervised-learning]]
- [[unsupervised-learning]]
- [[linear-regression]]
