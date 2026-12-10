---
title: "Regularization"
summary: "How to stop models from memorising noise: L1 (lasso), L2 (ridge), elastic net, the strength knob (alpha or C), dropout and early stopping for neural nets, and how all of it connects to the bias-variance trade-off."
parent: ml-fundamentals
order: 30
level: intermediate
tags: [data-science, ml, regularization, overfitting]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/linear_model.html
  - https://scikit-learn.org/stable/auto_examples/linear_model/plot_lasso_model_selection.html
  - https://pytorch.org/docs/stable/generated/torch.nn.Dropout.html
  - https://www.deeplearningbook.org/contents/regularization.html
  - https://jmlr.org/papers/v15/srivastava14a.html
---

## TL;DR

**Regularization** is any technique that deliberately limits how flexible a model can be, so it fits the real pattern instead of the noise in the training set. For linear models you add a **penalty** on the size of the coefficients: **L2 (ridge)** shrinks them smoothly, **L1 (lasso)** shrinks them and pushes many to exactly zero, **elastic net** mixes both. For neural networks the usual tools are **dropout**, **weight decay** (L2 in disguise) and **early stopping**. One knob, the regularization strength, controls how hard you push, and you choose it with validation data.

## Explained simply

### The problem, before any jargon

You train a model to predict house prices. On the houses it learned from, it is almost perfect. On next month's houses, it is badly off. What happened is that the model learned the real pattern (bigger houses cost more) *and* a lot of accidents in that particular data (one odd sale, one typo in a price). Those accidents do not repeat, so the predictions built on them fail. This is **overfitting**: great on the training data, worse on new data.

The opposite failure is **underfitting**: the model is too simple to capture even the real pattern, so it is bad everywhere.

Overfitting is most likely when the model is very flexible (many features, a big neural network) and the dataset is small or noisy. **Regularization** is the family of tricks that deliberately limits how flexible a model is allowed to be, so it keeps the pattern and ignores the accidents.

### The picture to keep in your head

Think of a student revising for an exam from past papers.

- One student memorises every answer word for word, including a typo. On a new paper, they fall apart. That is overfitting.
- Another barely reads the material. That is underfitting.
- Regularization is a teacher who says: "You may only bring a limited amount of notes." Now the student has to keep the ideas that keep coming up and drop the odd details that appeared once.

In a model, the "notes" are the **coefficients** (also called **weights**): the numbers that say how strongly each input feature pushes the prediction. In a linear model, `prediction = w1*x1 + w2*x2 + ... + b`. An overfit model often has huge weights that cancel each other out (+5000 on one feature, -4980 on an almost identical one), so a tiny change in the input swings the prediction wildly.

The note limit becomes a **penalty**: an extra cost added to the model's error that grows as the weights grow. The model now minimises:

```text
objective = data loss + strength * penalty
```

The **data loss** (for example mean squared error, **MSE**) measures how wrong the predictions are. The **strength** is how strict the teacher is. In scikit-learn's regressors it is called `alpha`.

There are different kinds of note limits:

- **L2, or ridge**: the penalty is the sum of the *squared* weights. Like an ink budget: every note gets thinner, but none disappears entirely.
- **L1, or lasso**: the penalty is the sum of the *absolute* weights. Like a word limit: weak notes get crossed out completely, set to exactly zero. That makes lasso a built-in **feature selector**.
- **Elastic net**: a mix of both, controlled by `l1_ratio` (1.0 is pure lasso, 0.0 is pure ridge).

### Step by step: shrinking one weight by hand

Take four points that roughly follow y = 2x: x = 1, 2, 3, 4 and y = 2.1, 3.9, 6.2, 7.8. Fit a line through the origin, `y = w * x`. With a ridge penalty, this simple case has a formula you can do on paper:

```text
w = sum(x*y) / (sum(x*x) + alpha)
```

1. sum(x*y) = 1(2.1) + 2(3.9) + 3(6.2) + 4(7.8) = 2.1 + 7.8 + 18.6 + 31.2 = **59.7**
2. sum(x*x) = 1 + 4 + 9 + 16 = **30**
3. Now vary the strength:

| alpha | Calculation | w |
| --- | --- | --- |
| 0 | 59.7 / 30 | 1.9900 |
| 1 | 59.7 / 31 | 1.9258 |
| 10 | 59.7 / 40 | 1.4925 |
| 100 | 59.7 / 130 | 0.4592 |

With no penalty you get the plain best fit, about 2. As alpha grows, the weight is pulled smoothly towards zero but never reaches it. At alpha = 100 the model barely uses x at all: it is underfitting.

Lasso behaves differently. Its effect on each weight is roughly "subtract a fixed amount from its size, and stop at zero" (**soft-thresholding**). With a threshold of 0.5 and starting weights 3.0, -1.5, 0.4 and 0.05:

| Before | After | Why |
| --- | --- | --- |
| 3.0 | 2.5 | shrunk by 0.5 |
| -1.5 | -1.0 | size shrunk by 0.5 |
| 0.4 | 0 | smaller than 0.5, snapped to zero |
| 0.05 | 0 | snapped to zero |

The two small weights are gone. Those features have been removed from the model.

### Why a "worse" fit predicts better

Error on new data comes from three sources: **bias** (wrong assumptions, like fitting a straight line to a curve), **variance** (how much the model would change if trained on a different sample) and **irreducible noise** (randomness no model can predict). Regularization makes a deliberate trade: it adds a little bias, because the weights are pulled away from their unconstrained best values, in exchange for a big drop in variance, because the model can no longer bend to fit noise. When the variance saved is larger than the bias added, total error on new data falls. Too much strength flips the trade and you underfit.

### Two practical rules

- **Scale your features first.** The penalty looks at raw weight sizes, and those depend on units. The same distance in millimetres gets a tiny weight (barely penalised) and in kilometres a huge one (heavily penalised). Standardise with `StandardScaler` inside a `Pipeline`.
- **Choose the strength with validation data**, never the test set. Try values on a log scale (0.01, 0.1, 1, 10...) and keep the best cross-validated one; `RidgeCV` and `LassoCV` do this for you. Watch the naming: in `LogisticRegression` and SVMs the knob is `C`, the *inverse* of strength, so a smaller `C` means more regularization.

### Neural networks have their own versions

- **Weight decay** shrinks every weight a little at each update step, which is L2 in disguise (use `AdamW` in PyTorch).
- **Dropout** randomly switches off each neuron with probability `p` on every training step, like a study group where a random member is absent each session, so nobody can lean on one star student. It is turned off at prediction time.
- **Early stopping** watches the validation loss each epoch and stops once it has not improved for a set number of epochs (the **patience**), then restores the best weights.

### How to spot when you need it

- Training score is much better than validation score: overfitting, so add or increase regularization.
- Both scores are poor: underfitting, so reduce the strength or use a more flexible model.
- Some weights are huge with opposite signs on similar features: try ridge.
- You suspect only a few of many features matter: try lasso or elastic net and see which weights reach zero.
- A neural network's validation loss starts rising while training loss keeps falling: use early stopping and dropout.

## Core idea

### Recap: overfitting and why we need a brake

A model **overfits** when it scores very well on the data it trained on but noticeably worse on new data. It has memorised quirks (noise) of the training set instead of the underlying signal. The opposite problem is **underfitting**: the model is too simple to capture the signal, so it is bad on both training and new data.

Overfitting is most likely when:

- the model is flexible (many features, deep trees, big networks),
- the dataset is small, or
- features are noisy or highly correlated with each other.

Regularization attacks the first cause. Instead of only asking "minimise the training error", we ask "minimise the training error **plus** a cost for complexity".

```text
objective = data loss + strength * complexity penalty
```

A **loss function** measures how wrong the predictions are (for example mean squared error). The **penalty** (or **regulariser**) is a number that grows as the model becomes more complex. The **regularization strength** (written lambda, called `alpha` in most scikit-learn regressors, and inverted as `C` in logistic regression and SVMs) decides how much the penalty counts relative to the data loss.

### Why small coefficients mean simpler models

In a linear model `prediction = w1*x1 + w2*x2 + ... + b`, the **coefficients** (or **weights**) `w` say how strongly each feature moves the prediction. When a model overfits, you often see huge coefficients that cancel each other out (for example +5000 on one feature and -4980 on a nearly identical one). A tiny change in the input then makes the prediction swing wildly. Keeping coefficients small keeps predictions stable.

### L2 regularization (ridge)

**Ridge regression** adds the **sum of squared coefficients** to the loss:

```text
loss = MSE + alpha * (w1^2 + w2^2 + ... + wp^2)
```

This is called the **L2 norm** penalty (strictly its square). Effects:

- Coefficients shrink toward zero smoothly but almost never reach exactly zero.
- With correlated features, ridge spreads the weight among them instead of giving one a huge positive and another a huge negative value.
- It has a closed-form solution and is always numerically stable, which also helps when features outnumber rows.
- The intercept `b` is not penalised.

### L1 regularization (lasso)

**Lasso** (least absolute shrinkage and selection operator) adds the **sum of absolute values**:

```text
loss = MSE + alpha * (|w1| + |w2| + ... + |wp|)
```

This is the **L1 norm**. Because the penalty has a sharp corner at zero, the optimum often lands exactly on zero for weak features. Lasso therefore performs **feature selection** automatically: the zeroed features are removed from the model. The price: with a group of strongly correlated features, lasso tends to keep one arbitrarily and drop the rest, and the choice can flip between data samples.

A useful picture: for two weights, the allowed region under an L2 budget is a circle, under an L1 budget it is a diamond. The loss contours usually touch a diamond at a corner, where one weight is zero.

```mermaid
flowchart LR
  A["Penalty on coefficients"] --> B["L2: sum of squares"]
  A --> C["L1: sum of absolute values"]
  A --> D["Elastic net: both"]
  B --> B1["Shrinks all weights<br/>rarely exactly zero"]
  C --> C1["Zeroes weak weights<br/>built-in feature selection"]
  D --> D1["Sparse and stable<br/>with correlated features"]
```

### Elastic net

**Elastic net** combines both penalties with a mixing ratio. In scikit-learn the parameter is `l1_ratio`: 1.0 is pure lasso, 0.0 is pure ridge, and 0.5 is an even blend. It is a good default when you have many correlated features and still want some sparsity.

| Method | Penalty | Sparse result? | Correlated features | scikit-learn class |
| --- | --- | --- | --- | --- |
| Ridge | L2 | No | Shares weight evenly | `Ridge`, `RidgeCV` |
| Lasso | L1 | Yes | Picks one, drops others | `Lasso`, `LassoCV` |
| Elastic net | L1 + L2 | Yes | Keeps groups together | `ElasticNet`, `ElasticNetCV` |

### The strength knob

The strength controls the trade-off:

- **Strength near zero:** no regularization, the model is as flexible as before, risk of overfitting.
- **Strength very large:** all coefficients are crushed to (nearly) zero, the model just predicts the mean, risk of underfitting.
- **In between:** a sweet spot, found by trying a range of values on validation data (see [[cross-validation-tuning]]).

Naming differences matter:

- Ridge, lasso and elastic net regressors: bigger `alpha` means **stronger** regularization.
- `LogisticRegression`, `SVC`, `LinearSVC`: the parameter is `C`, the **inverse** of strength. Smaller `C` means **stronger** regularization. `LogisticRegression` applies L2 by default (`C=1.0`).
- XGBoost uses `reg_lambda` (L2, default 1) and `reg_alpha` (L1, default 0) on leaf weights, and LightGBM has `lambda_l2` and `lambda_l1`.

**Always standardise features first.** The penalty treats all coefficients equally, but a coefficient's size depends on the feature's units. A feature measured in millimetres gets a tiny coefficient and is barely penalised, while the same feature in kilometres gets a huge one and is penalised heavily. Use `StandardScaler` inside a `Pipeline` so it is fitted only on training folds.

### Regularization for neural networks

Neural networks have millions of weights, so they overfit easily. The standard toolbox:

- **Weight decay**: shrinks weights a little at every update step. With plain gradient descent it is equivalent to L2 regularization. In PyTorch it is the `weight_decay` argument of the optimiser; with Adam you should prefer `AdamW`, which decouples the decay from the gradient update so it behaves like a real penalty.
- **Dropout**: during training, randomly set each neuron's output to zero with probability `p` at every step. The network cannot rely on any single neuron, so it learns redundant, robust features. It behaves like training and averaging a huge ensemble of thinned networks. At test time dropout is switched off. PyTorch uses **inverted dropout**: surviving activations are scaled by `1/(1-p)` during training so no rescaling is needed at inference.
- **Early stopping**: monitor the validation loss each epoch and stop when it stops improving. A common rule is a **patience** counter: stop if there is no improvement for N epochs, then restore the best weights. Early stopping limits how far the weights travel from their small initial values, which is another form of regularisation.
- **Data augmentation, smaller models, batch normalisation, label smoothing** also help, but are covered in [[deep-learning]].

```mermaid
flowchart TD
  S["Start training"] --> E["Train one epoch"]
  E --> V["Compute validation loss"]
  V --> Q{"Better than best so far?"}
  Q -->|yes| SV["Save weights<br/>reset patience"]
  Q -->|no| PC["patience counter + 1"]
  SV --> E
  PC --> P{"Counter reached limit?"}
  P -->|no| E
  P -->|yes| R["Stop and restore best weights"]
```

### The bias-variance link

Prediction error on new data can be split into three parts:

```text
expected error = bias^2 + variance + irreducible noise
```

- **Bias** is error from wrong assumptions: a straight line cannot fit a curve however much data you give it. High bias means underfitting.
- **Variance** is how much the fitted model changes if you retrain on a different sample. High variance means overfitting.
- **Irreducible noise** is randomness no model can predict.

Regularization is a deliberate trade: it **adds a little bias** (coefficients are pulled away from their unconstrained best values) in exchange for a **large drop in variance** (the model becomes steadier across samples). When the variance reduction exceeds the added bias squared, total error goes down. That is why a slightly "wrong" shrunken model often predicts better than the unbiased one.

```mermaid
flowchart LR
  L["Low strength"] --> LV["Low bias<br/>high variance<br/>overfit"]
  M["Medium strength"] --> MV["Balanced<br/>lowest validation error"]
  H["High strength"] --> HV["High bias<br/>low variance<br/>underfit"]
  L --> M --> H
```

## Example

### Example 1: Shrinkage by hand (pure Python, no libraries)

Fit a one-feature line through the origin, `y = w * x`. Ridge has a neat closed form for this case: `w = sum(x*y) / (sum(x*x) + alpha)`. Watch the weight shrink as alpha grows.

```python
x = [1, 2, 3, 4]
y = [2.1, 3.9, 6.2, 7.8]          # roughly y = 2x with noise

sxy = sum(a * b for a, b in zip(x, y))   # sum of x*y = 59.7
sxx = sum(a * a for a in x)              # sum of x*x = 30

for alpha in [0, 1, 10, 100]:
    w = sxy / (sxx + alpha)              # ridge solution (L2 penalty on w)
    print(f"alpha={alpha:>3}  w={w:.4f}")

# Lasso's effect: soft-thresholding. Subtract t from |w|, clip at zero.
def soft_threshold(v, t):
    sign = 1 if v > 0 else -1
    return sign * max(abs(v) - t, 0)

raw = [3.0, -1.5, 0.4, 0.05]             # pretend unpenalised coefficients
print([soft_threshold(v, 0.5) for v in raw])
```

Expected output:

```text
alpha=  0  w=1.9900
alpha=  1  w=1.9258
alpha= 10  w=1.4925
alpha=100  w=0.4592
[2.5, -1.0, 0, 0]
```

Ridge scales the weight down smoothly toward zero. Lasso's soft-threshold shrinks big weights by a fixed amount and snaps the small ones (0.4 and 0.05) to exactly zero. That snapping is the feature selection.

### Example 2: Ridge, lasso and elastic net in scikit-learn

Ten features, only three informative. We expect lasso to zero out most of the seven useless ones.

```python
import numpy as np
from sklearn.datasets import make_regression
from sklearn.linear_model import Ridge, Lasso, ElasticNet, LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = make_regression(n_samples=120, n_features=10, n_informative=3,
                       noise=15.0, random_state=0)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=0)

models = {
    "ols":     LinearRegression(),
    "ridge":   Ridge(alpha=10.0),
    "lasso":   Lasso(alpha=2.0),
    "elastic": ElasticNet(alpha=2.0, l1_ratio=0.5),
}
for name, est in models.items():
    # Scale inside the pipeline so the penalty treats all features fairly
    pipe = make_pipeline(StandardScaler(), est).fit(X_tr, y_tr)
    coef = pipe[-1].coef_
    zeros = int(np.sum(np.isclose(coef, 0.0)))
    print(f"{name:8s} test R2={pipe.score(X_te, y_te):.2f}  zero coefs={zeros}")
```

Expected output shape (exact numbers depend on your scikit-learn version, so treat these as approximate):

```text
ols      test R2=0.9x  zero coefs=0
ridge    test R2=0.9x  zero coefs=0
lasso    test R2=0.9x  zero coefs=6 or 7
elastic  test R2=0.9x  zero coefs=3 to 6
```

The pattern is what matters: OLS and ridge keep all 10 features, lasso removes most of the noise features, elastic net sits in between. To pick `alpha` properly use `LassoCV`, `RidgeCV`, `ElasticNetCV`, or a grid search as described in [[cross-validation-tuning]].

### Example 3: Dropout and early stopping in PyTorch

First, see what dropout actually does to a tensor. Then see a patience-based early stopping loop on a list of validation losses.

```python
import torch
from torch import nn

torch.manual_seed(0)
drop = nn.Dropout(p=0.5)           # each element zeroed with probability 0.5
x = torch.ones(8)

drop.train()                        # training mode: dropout active
print("train:", drop(x))            # survivors are scaled by 1/(1-p) = 2

drop.eval()                         # evaluation mode: dropout disabled
print("eval: ", drop(x))            # identity, nothing dropped

# Early stopping with patience, using made-up validation losses per epoch
val_losses = [0.90, 0.70, 0.55, 0.50, 0.51, 0.52, 0.53, 0.54]
best, patience, wait, best_epoch = float("inf"), 3, 0, -1
for epoch, loss in enumerate(val_losses):
    if loss < best:
        best, wait, best_epoch = loss, 0, epoch   # improved: save weights here
    else:
        wait += 1                                  # no improvement
        if wait >= patience:
            print(f"stop at epoch {epoch}, restore epoch {best_epoch} (loss {best})")
            break
```

Expected output (the dropped positions in the `train:` line vary with the seed, but every value is either 0 or 2):

```text
train: tensor([0., 2., 2., 0., 0., 2., 0., 2.])
eval:  tensor([1., 1., 1., 1., 1., 1., 1., 1.])
stop at epoch 6, restore epoch 3 (loss 0.5)
```

In a real model you place `nn.Dropout` between layers, call `model.train()` before the training loop and `model.eval()` before validation or prediction, and use `torch.optim.AdamW(model.parameters(), weight_decay=0.01)` for weight decay.

## Pitfalls

- **Forgetting to scale features.** The penalty depends on coefficient size, which depends on units. Fix: put `StandardScaler` in a `Pipeline` before any ridge, lasso or elastic net.
- **Penalising the wrong thing, or tuning on the test set.** Picking `alpha` by looking at test scores leaks information. Fix: choose strength with cross-validation on training data only and touch the test set once at the end.
- **Mixing up `alpha` and `C`.** In `Ridge` bigger `alpha` means more regularization, in `LogisticRegression` bigger `C` means less. Fix: check the docs of the estimator whenever you set it.
- **Trusting lasso's feature selection blindly.** With correlated features the chosen subset is unstable and does not mean the dropped features are unimportant. Fix: use elastic net, or check stability across bootstrap samples.
- **Leaving dropout on at inference.** Predictions become random. Fix: always call `model.eval()` (and `torch.no_grad()`) before validation and prediction.
- **Early stopping on the training loss.** Training loss almost always keeps falling, so you would never stop. Fix: monitor a held-out validation loss and keep the best weights.
- **Over-regularizing.** If both training and validation scores are poor, the model is underfitting and more regularization makes it worse. Fix: lower the strength or add model capacity.

> **Note:** Regularization cures high variance, not bad data. If the training set is biased, mislabelled or leaks the target, no penalty will fix it. First make sure your validation split is honest, then regularise.

## Revision questions

<details>
<summary>What is the difference between L1 and L2 regularization, and when would you choose each?</summary>

L2 (ridge) adds the sum of squared coefficients to the loss and shrinks all weights smoothly without making them exactly zero. L1 (lasso) adds the sum of absolute values and drives weak coefficients to exactly zero, so it selects features. Use ridge when most features carry some signal or are correlated, lasso when you believe only a few matter and want a sparse, interpretable model, and elastic net when you want both behaviours.

</details>

<details>
<summary>Why does regularization reduce overfitting even though it makes the fit to the training data worse?</summary>

It trades a small increase in bias for a large decrease in variance. The constrained model cannot bend to fit noise, so it changes less when retrained on a different sample and generalises better. Training error goes up slightly while validation error goes down, until the strength becomes so large that the added bias dominates.

</details>

<details>
<summary>Why must you standardise features before ridge or lasso?</summary>

The penalty is applied to raw coefficient sizes, and those depend on the feature's scale. Features with small units get large coefficients and are penalised heavily, while features with large units get tiny coefficients and are barely penalised. Standardising puts all features on the same footing. Do it inside a pipeline so the scaler is fitted only on training data.

</details>

<details>
<summary>How does dropout work, and why is it disabled at test time?</summary>

During training each neuron output is zeroed with probability p at every step, which forces the network to learn redundant features and acts like averaging many thinned sub-networks. In PyTorch the surviving activations are scaled by 1/(1-p) so their expected magnitude is unchanged. At test time you want deterministic predictions using the full network, so dropout is turned off with `model.eval()`.

</details>

<details>
<summary>How do you choose the regularization strength?</summary>

Treat it as a hyperparameter. Try a range of values, usually on a log scale, and pick the one with the best cross-validated score on training data. Scikit-learn offers `RidgeCV`, `LassoCV` and `ElasticNetCV` that do this efficiently, and for other models you can use grid, random or Bayesian search. Evaluate the final choice once on an untouched test set.

</details>

<details>
<summary>How does early stopping act as a regularizer?</summary>

Training starts from small, simple weights and gradually fits more detail. Stopping when validation loss stops improving halts the model before it begins fitting noise, which limits its effective complexity much like a penalty would. You use a patience counter and restore the weights from the best epoch.

</details>

## Related

- [[ml-fundamentals]] for the overall picture of training, overfitting and generalisation
- [[cross-validation-tuning]] for choosing the strength with validation data
- [[linear-regression]] for the models that ridge and lasso modify
- [[model-evaluation]] for the metrics used to judge the result
- [[neural-network-basics]] and [[deep-learning]] for dropout, weight decay and training loops
- [[gradient-boosting]] for the L1 and L2 leaf penalties in XGBoost and LightGBM
