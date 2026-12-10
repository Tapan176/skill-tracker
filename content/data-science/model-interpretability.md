---
title: "Model interpretability and explainability"
summary: "How to see why a model predicts what it does: global vs local explanations, feature importance, permutation importance, partial dependence, SHAP, LIME, inherently interpretable models, and basic fairness checks."
parent: ml-fundamentals
order: 50
level: intermediate
tags: [data-science, ml, interpretability, shap, fairness]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/permutation_importance.html
  - https://scikit-learn.org/stable/modules/partial_dependence.html
  - https://shap.readthedocs.io/en/latest/
  - https://christophm.github.io/interpretable-ml-book/
  - https://fairlearn.org/main/user_guide/assessment/index.html
---

## TL;DR

**Interpretability** is the ability to understand why a model makes its predictions. **Global** explanations describe the model's overall behaviour (which features matter most, how the prediction changes with a feature), while **local** explanations describe one single prediction. Practical tools: permutation importance and partial dependence for global views, SHAP and LIME for local ones, and simple models (linear, small trees) that are readable by design. Explanations show what the model does, not what is causally true, and they should be paired with fairness checks across groups.

## Explained simply

### The problem, before any jargon

A bank trains a model that says yes or no to loan applications. On test data it is right 92% of the time. Then three questions arrive that accuracy cannot answer:

- A rejected customer asks, "Why me?" The law in many places says they are owed a reason.
- A data scientist notices the model is suspiciously good and wonders whether it is secretly using a column it should never see, such as an internal ID that leaks the answer.
- A manager asks whether the model treats younger and older applicants equally well.

Many accurate models (big tree ensembles, neural networks) are **black boxes**: you can feed them inputs and read outputs, but you cannot read their logic like a formula. **Interpretability** is the toolkit for opening them up enough to answer those questions. The key idea is that there are two kinds of question: "what does the model rely on in general?" and "why did it give *this* answer to *this* row?"

### The picture to keep in your head

Think of the model as a chef who cooks a dish (the **prediction**) from ingredients (the **features**, the input columns such as income or age).

- **Global explanations** answer "which ingredients does this chef rely on overall?"
- **Local explanations** answer "why did *this* plate taste the way it did?"
- **Permutation importance** is a global test: secretly swap one ingredient for a random one across all dishes and see how much worse the food gets. A big drop means an important ingredient.
- A **partial dependence plot (PDP)** asks "if I slowly add more salt to every dish, how does the average taste change?" An **ICE plot** draws one line per dish, because some dishes may get worse with salt even if the average gets better.
- **SHAP** explains one plate as a sum: start from the average dish (the **base value**), then each ingredient adds or subtracts points, and the pieces add up exactly to this plate's score.
- **LIME** tastes many small variations of this one plate and writes a simple recipe that is only valid near it.
- **Fairness checks** ask whether guests at different tables (groups of people) get equally good service.

Where the picture breaks: the explanation tells you how the chef cooks, not whether the recipe matches reality. If the model leans on a feature, that is a fact about the model, not proof that the feature *causes* the outcome.

### Step by step: SHAP values by hand

SHAP comes from **Shapley values**, a game theory rule for splitting a team's payout fairly among players. Here the players are features and the payout is the prediction. A feature's share is its average extra contribution over every order in which the features could join.

Take a tiny model `g(a, b) = a*b + a`. We explain the row `a = 3, b = 2`. A feature that has "not joined yet" uses a baseline value, here `a = 1, b = 1`.

1. **Nobody joined**: `g(1, 1) = 1*1 + 1 = 2`. That is the base value.
2. **Only a joined**: `g(3, 1) = 3 + 3 = 6`.
3. **Only b joined**: `g(1, 2) = 2 + 1 = 3`.
4. **Both joined**: `g(3, 2) = 6 + 3 = 9`. That is the actual prediction.

With two features there are two orders. Record what each feature adds when it arrives:

| Order | a adds | b adds |
| --- | --- | --- |
| a first, then b | 6 - 2 = 4 | 9 - 6 = 3 |
| b first, then a | 9 - 3 = 6 | 3 - 2 = 1 |
| Average | **5** | **2** |

5. Check: base value 2, plus 5, plus 2, equals 9, the real prediction. This exact "adds up" property is why SHAP is called additive. Feature a pushed the prediction up by 5, b by 2.

Real models have dozens of features, so the number of orders explodes. The `shap` library's `TreeExplainer` computes the same quantity exactly and quickly for tree models; other explainers approximate it by sampling.

### Step by step: permutation importance in words

Use the same idea on a whole validation set (data the model did not train on):

1. Measure the model's error on that data. Call it the baseline.
2. Shuffle one column, so its values no longer match their rows. Measure the error again.
3. Importance = shuffled error minus baseline. Repeat a few times and average.

In this topic's toy example the model is `2*a + 0.5*b`. Scrambling `a` raises the mean squared error by about 31, scrambling `b` by about 1.5, which matches `a` carrying four times the weight.

### Why some shortcuts mislead

- **Built-in tree importance** (`feature_importances_`) is free but measured on training data, and it favours columns with many distinct values. Use it as a hint only.
- **Correlated features** fool both permutation importance and PDPs. If income and salary say the same thing, shuffling one leaves the other to carry the signal, so both look unimportant. Group them or drop one first.
- **Units matter.** For tree classifiers SHAP often explains **log-odds** (the raw score before it becomes a probability), so "+0.8" is not "+80%".
- **LIME is unstable.** Its random variations can produce different top features each run.

### Readable models and fairness

Sometimes the best explanation is a model you can read directly: a **linear or logistic regression** (each feature has one coefficient), a **shallow decision tree** (a few if/else rules), or a **GAM** (one learned curve per feature, added up). If such a model is nearly as accurate, prefer it for high-stakes decisions.

For fairness, pick the **sensitive attribute** (for example age band) and compute metrics per group: how often each group gets a positive prediction, and the **true positive rate** (of people who truly qualify, what share the model approves). Deleting the sensitive column does not fix bias, because other columns such as postcode can act as **proxies** for it.

### How you will use this

- Before trusting a surprisingly accurate model, check permutation importance for leaked or ID-like columns.
- When someone asks "why this decision?", show the SHAP breakdown for that one row (a waterfall plot).
- When you need to see the direction and shape of an effect, draw a PDP with ICE lines.
- When a **counterfactual** helps ("approved if income were 3,000 higher"), make sure the suggested change is actually possible.
- Before shipping a model that affects people, put per-group metrics side by side.
- In reports, write "the model associates X with Y", never "X causes Y".

## Core idea

### Why explain a model at all?

Good accuracy is not always enough. You may need interpretability to:

- **Debug**: find that a model is using a leaked feature, an ID column or a proxy for something it should not use.
- **Build trust**: doctors, loan officers and regulators want reasons, not just scores.
- **Comply**: rules such as the EU GDPR and AI Act, and credit laws like the US ECOA, expect explanations for some automated decisions.
- **Improve**: surprising dependence on a feature often points to a data problem or a missing feature.
- **Check fairness**: see whether protected attributes, or proxies for them, drive outcomes.

Some vocabulary. A **black-box model** (a deep network, a big gradient-boosted ensemble) is accurate but its internal logic is not directly readable. **Interpretable** (or **white-box**) models such as linear regression or a shallow tree can be read as they are. **Explainability** usually refers to **post-hoc** methods: techniques applied after training to describe a black box.

### Global vs local, model-agnostic vs model-specific

| Question | Scope | Example tools |
| --- | --- | --- |
| "What does the model rely on overall?" | **Global** | Feature importance, permutation importance, mean absolute SHAP |
| "How does the output change as one feature changes?" | **Global** | Partial dependence plot (PDP), ICE, accumulated local effects |
| "Why did it give this customer this score?" | **Local** | SHAP values for one row, LIME, counterfactuals |

A **model-agnostic** method treats the model as a function `predict(X)` and works with any model (permutation importance, PDP, LIME, KernelSHAP). A **model-specific** method uses the model's internals (tree-based impurity importance, TreeSHAP, coefficients of a linear model) and is often faster or exact.

```mermaid
flowchart TD
  Q["What do you need?"] --> G["Global understanding"]
  Q --> L["Explain one prediction"]
  G --> G1["Which features matter:<br/>permutation importance"]
  G --> G2["How features act:<br/>PDP and ICE"]
  L --> L1["SHAP values"]
  L --> L2["LIME"]
  L --> L3["Counterfactual: what<br/>would change the outcome"]
```

### Interpretable models first

Before explaining a black box, ask whether you need one. A **linear or logistic regression** has coefficients you can read: "each extra year of age adds 0.03 to the log-odds" (once features are on a known scale). A **shallow decision tree** is a set of if/else rules. A **generalised additive model (GAM)**, including the **Explainable Boosting Machine** from the InterpretML library, sums one learned curve per feature and often matches boosted trees on tabular data. For high-stakes decisions, Cynthia Rudin and others argue you should prefer inherently interpretable models over explaining black boxes after the fact. If the accuracy gap is small, the readable model wins.

### Feature importance from trees

Tree ensembles expose `feature_importances_`, the **impurity-based importance** (mean decrease in impurity): how much a feature's splits reduce Gini or squared error, averaged over trees. It is free but has known problems: it is computed on **training data**, it favours **high-cardinality** or continuous features, and it splits credit arbitrarily among correlated features. Treat it as a quick hint, not as evidence.

### Permutation importance

**Permutation importance** measures how much the model's **validation score drops** when you shuffle one feature's values, breaking its relationship with the target:

1. Compute the baseline score on held-out data.
2. Shuffle one column, recompute the score.
3. Importance = baseline minus shuffled score. Repeat several times and average.

Advantages: model-agnostic, uses held-out data (so it reflects what generalises), and is on the scale of your metric. Caveats: if two features are **correlated**, shuffling one leaves the other to carry the information, so both look unimportant; shuffling can also create unrealistic rows (a 2-year-old with a PhD). Mitigate by grouping correlated features and shuffling them together, or removing redundant ones first. In scikit-learn: `sklearn.inspection.permutation_importance`.

### Partial dependence and ICE

A **partial dependence plot (PDP)** shows the average predicted outcome as one feature (or two) is varied over a grid while all other features keep their real values. The recipe: for each grid value `v`, set the feature to `v` in every row, predict, then average. An **ICE plot** (individual conditional expectation) draws one line per row instead of the average, revealing when different rows react differently (the average can hide opposite effects). Use `PartialDependenceDisplay.from_estimator(model, X, features, kind="both")` in scikit-learn. PDPs assume the feature is independent from the others, which is false for correlated features. **ALE (accumulated local effects)** plots are a more reliable alternative in that case.

### SHAP

**SHAP** (SHapley Additive exPlanations, Lundberg and Lee 2017) borrows the **Shapley value** from cooperative game theory. Imagine the features are players cooperating to produce the prediction. A feature's Shapley value is its **average marginal contribution** across all possible orders in which features could be added.

For a prediction, SHAP gives each feature a signed number so that:

```text
prediction = base value + sum of the feature SHAP values
```

The **base value** is the average prediction over a background dataset. Positive SHAP values push the prediction above the base value, negative ones push below. Properties: local accuracy (the equation above holds exactly), consistency (if a model relies more on a feature, its attribution does not decrease), and missingness (absent features get zero).

Variants in the `shap` library:

- `TreeExplainer` (**TreeSHAP**): fast and exact for tree models such as XGBoost, LightGBM, CatBoost and scikit-learn forests.
- `LinearExplainer`: for linear models.
- `DeepExplainer` / `GradientExplainer`: for neural networks.
- `KernelExplainer` and the generic `shap.Explainer(model.predict, background)`: model-agnostic but slow because it samples feature coalitions.

Global SHAP views come from aggregating local values: the **bar plot** of mean absolute SHAP value per feature, the **beeswarm** (summary) plot showing the distribution and direction of each feature's impact, and **dependence plots** for one feature. The **waterfall** plot explains a single row. For classifiers, note the units: tree models usually explain **log-odds** (raw margin), not probability.

```mermaid
flowchart LR
  B["Base value<br/>average prediction"] --> A["+ age: +0.8"]
  A --> I["+ income: -0.3"]
  I --> C["+ credit history: +1.1"]
  C --> P["Final prediction<br/>for this row"]
```

### LIME

**LIME** (Local Interpretable Model-agnostic Explanations, Ribeiro et al. 2016) explains one prediction by creating many small **perturbations** of that row, getting the black box's predictions for them, weighting them by closeness to the original row, and fitting a simple interpretable model (usually sparse linear) to that neighbourhood. The linear model's coefficients are the explanation. LIME is model-agnostic and works for tabular data, text and images. Its weakness is **instability**: the random perturbations and the choice of neighbourhood width can change the explanation between runs. SHAP has stronger theory and consistency; LIME is lighter and conceptually simple.

### Counterfactuals

A **counterfactual explanation** answers "what is the smallest change that would flip the decision?" ("approved if income were 3,000 higher"). It is actionable for the affected person, and libraries such as DiCE generate them. Make sure suggested changes are feasible (you cannot change your age).

### Fairness checks

Interpretability connects directly to **fairness**: checking that a model does not systematically disadvantage groups. Define the **sensitive attribute** (gender, age band, ethnicity) and compute metrics **per group**:

- **Demographic parity** (statistical parity difference): do groups get positive predictions at the same rate?
- **Equal opportunity**: do groups have the same **true positive rate** (recall)?
- **Equalized odds**: same true positive and false positive rates across groups.
- **Calibration by group**: does a score of 0.7 mean 70% for everyone?

These criteria **cannot all hold at once** in general when base rates differ, so choose by the harm you want to prevent. Also look for **proxies**: removing the gender column does not help if postcode or purchase history encodes it, and SHAP or permutation importance on such features reveals them. The `fairlearn` library offers `MetricFrame` to compute any scikit-learn metric by group, plus mitigation algorithms.

```mermaid
flowchart TD
  M["Trained model"] --> S["Predict on test set"]
  S --> SP["Split by sensitive group"]
  SP --> MT["Compute metrics per group:<br/>selection rate, recall, FPR"]
  MT --> CMP{"Gaps acceptable?"}
  CMP -->|yes| OK["Document and monitor"]
  CMP -->|no| FIX["Investigate features and data,<br/>mitigate, retest"]
```

## Example

### Example 1: Permutation importance from scratch (pure Python)

A toy "trained model" `2*a + 0.5*b` and five validation rows. We reverse each column in turn (a fixed, repeatable shuffle) and measure how much the mean squared error grows.

```python
X = [(1, 5), (2, 3), (3, 4), (4, 1), (5, 2)]      # columns: a, b
f = lambda a, b: 2 * a + 0.5 * b                  # the model
noise = [0.2, -0.1, 0.0, 0.1, -0.2]
y = [f(a, b) + e for (a, b), e in zip(X, noise)]  # true targets

def mse(rows):
    return sum((f(a, b) - t) ** 2 for (a, b), t in zip(rows, y)) / len(y)

base = mse(X)
print("baseline MSE:", round(base, 2))

for j, name in enumerate(["a", "b"]):
    col = [r[j] for r in X][::-1]                 # "shuffle" = reverse column j
    shuffled = [tuple(col[i] if k == j else r[k] for k in (0, 1))
                for i, r in enumerate(X)]
    print(f"importance of {name}: +{mse(shuffled) - base:.2f} MSE")
```

Expected output:

```text
baseline MSE: 0.02
importance of a: +31.04 MSE
importance of b: +1.46 MSE
```

Breaking feature `a` ruins the model, breaking `b` hurts much less, matching their coefficients (2 versus 0.5). In real use you shuffle randomly and repeat 5 to 30 times, which is what scikit-learn's `permutation_importance` does.

### Example 2: Exact Shapley values for one prediction (pure Python)

Model `g(a, b) = a*b + a`. Explain the instance `(a=3, b=2)` against the baseline `(a=1, b=1)`, where "missing" features take baseline values. With two features there are only two orderings, so we can average by hand.

```python
g = lambda a, b: a * b + a
x, base = (3, 2), (1, 1)

def v(coalition):                                  # value when only these features are "known"
    a = x[0] if 0 in coalition else base[0]
    b = x[1] if 1 in coalition else base[1]
    return g(a, b)

# Marginal contribution of each feature in both orders, then average
phi_a = 0.5 * ((v({0}) - v(set())) + (v({0, 1}) - v({1})))
phi_b = 0.5 * ((v({1}) - v(set())) + (v({0, 1}) - v({0})))

print("baseline prediction:", v(set()))
print("actual prediction:  ", v({0, 1}))
print("phi_a =", phi_a, " phi_b =", phi_b)
print("sum of phis:", phi_a + phi_b, "== difference:", v({0, 1}) - v(set()))
```

Expected output:

```text
baseline prediction: 2
actual prediction:   9
phi_a = 5.0  phi_b = 2.0
sum of phis: 7.0 == difference: 7
```

The two Shapley values add up exactly to the gap between the prediction and the baseline: this is the "additive" in SHAP. The `shap` library computes the same quantity efficiently for real models.

### Example 3: Permutation importance, PDP, SHAP and a fairness table on a real model

```python
# pip install scikit-learn shap fairlearn
import numpy as np, pandas as pd, shap
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance, PartialDependenceDisplay
from sklearn.metrics import recall_score
from sklearn.model_selection import train_test_split

data = load_breast_cancer(as_frame=True)
X, y = data.data, data.target
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25,
                                          stratify=y, random_state=0)
model = RandomForestClassifier(n_estimators=200, random_state=0).fit(X_tr, y_tr)

# Global: permutation importance on HELD-OUT data (10 shuffles per feature)
pi = permutation_importance(model, X_te, y_te, n_repeats=10, random_state=0)
top = pd.Series(pi.importances_mean, index=X.columns).nlargest(3)
print(top.round(3))

# Global: partial dependence of the prediction on one feature (ICE + average)
PartialDependenceDisplay.from_estimator(model, X_te, ["worst radius"], kind="both")

# Local: SHAP values for one row (TreeExplainer is exact and fast for forests)
explainer = shap.TreeExplainer(model)
sv = explainer(X_te.iloc[:1])                      # Explanation object, shape (1, features, classes)
row = sv.values[0, :, 1]                           # contributions toward class 1 (benign)
print("base + sum(shap) =", round(sv.base_values[0, 1] + row.sum(), 3))
print("model probability =", round(model.predict_proba(X_te.iloc[:1])[0, 1], 3))

# Fairness-style check: recall per group (here an arbitrary split by tumour size)
group = np.where(X_te["mean radius"] > X_te["mean radius"].median(), "large", "small")
for g in ["small", "large"]:
    m = group == g
    print(g, "recall:", round(recall_score(y_te[m], model.predict(X_te[m])), 3))
```

Expected output (approximate, values depend on versions):

```text
worst perimeter   0.0xx   # top 3 features differ slightly by run, typically
worst radius      0.0xx   # the "worst ..." and "mean concave points" families
worst concave points 0.0xx
base + sum(shap) = 0.9xx
model probability = 0.9xx    # the two lines match: SHAP is additive
small recall: 0.9x
large recall: 0.9x           # a big gap here would be a fairness flag
```

The key checks are: importance is measured on the test set, the SHAP sum reproduces the model output (for forests the explanation is in probability units), and per-group metrics are looked at side by side. In `shap` the exact array shape for classifiers has changed across versions, so print `sv.values.shape` if indexing fails. The `fairlearn.metrics.MetricFrame` class does the per-group step with less code.

## Pitfalls

- **Trusting impurity-based `feature_importances_`.** It is biased toward high-cardinality features and measured on training data. Fix: use permutation importance on a held-out set, or SHAP.
- **Reading explanations as causation.** SHAP and PDP show how the model uses a feature, not what would happen in the world if you changed it. Fix: reserve causal claims for experiments or causal methods, and say "the model associates".
- **Correlated features.** Permutation importance and PDP can be misleading, and credit is split arbitrarily. Fix: cluster correlated features, permute them as a group, or use ALE plots.
- **Mixing up units in SHAP.** Tree classifiers often explain log-odds, not probabilities, and the base value depends on the background data. Fix: check `explainer.expected_value` and the output type, and state them on charts.
- **Unstable LIME explanations.** Different random seeds give different top features. Fix: fix the seed, increase `num_samples`, run several times, or prefer SHAP.
- **Checking only overall accuracy for fairness.** A model can be accurate overall and bad for a subgroup. Fix: compute metrics per group, with confidence intervals because small groups are noisy.
- **Dropping the sensitive column and calling it fair.** Proxies remain. Fix: keep the attribute for auditing, test for proxy features, and measure outcomes, not inputs.

> **Note:** An explanation is itself a model of the model and can be wrong, unstable or manipulated. Validate it: do known-important features rank high, does randomising a feature drop performance, does a domain expert find it plausible?

## Revision questions

<details>
<summary>What is the difference between global and local interpretability?</summary>

Global interpretability describes how the model behaves overall: which features matter most and how predictions change with them (permutation importance, PDP, mean absolute SHAP). Local interpretability explains a single prediction: why this particular row got this score (SHAP values for one row, LIME, counterfactuals).

</details>

<details>
<summary>How does permutation importance work, and what is its main weakness?</summary>

You score the model on held-out data, shuffle one feature to break its link with the target, rescore, and take the drop as that feature's importance, averaged over repeats. Its main weakness is correlated features: when one is shuffled the model can use its correlated partner, so both look unimportant. It can also evaluate on unrealistic rows. Group correlated features or remove redundancy.

</details>

<details>
<summary>What do SHAP values mean and what property makes them additive?</summary>

A SHAP value is a feature's Shapley value: its average marginal contribution to the prediction over all orders of adding features. For a given row, the base value (average prediction) plus the sum of the SHAP values equals the model's output exactly, so each value says how much that feature pushed this prediction up or down.

</details>

<details>
<summary>How do LIME and SHAP differ?</summary>

LIME fits a simple surrogate model (typically sparse linear) on perturbed samples near one instance, so it is fast and intuitive but can vary between runs and has no formal consistency guarantees. SHAP is grounded in Shapley values, gives additive attributions with consistency guarantees, and has exact fast algorithms for trees (TreeSHAP), but model-agnostic KernelSHAP is slower.

</details>

<details>
<summary>Why can a partial dependence plot mislead, and what complements it?</summary>

PDP averages over rows and assumes the plotted feature is independent of the others, so it can show effects in unrealistic regions and hide opposite effects in different subgroups. ICE curves show per-row behaviour, and ALE plots handle correlated features better.

</details>

<details>
<summary>Name three fairness metrics and explain why you cannot satisfy them all.</summary>

Demographic parity (equal positive prediction rates across groups), equal opportunity (equal true positive rates), and equalized odds (equal true and false positive rates). When groups have different base rates of the true outcome, these criteria, and calibration by group, generally cannot all hold at once, so you must pick based on which kind of error causes the most harm in your context.

</details>

## Related

- [[ml-fundamentals]] for the basics of training and generalisation
- [[model-evaluation]] for the metrics that fairness checks compute per group
- [[decision-trees-ensembles]] and [[gradient-boosting]] for the models TreeSHAP explains
- [[linear-regression]] for the most readable model of all
- [[cross-validation-tuning]] for held-out evaluation done properly
- [[scikit-learn]] for `permutation_importance` and `PartialDependenceDisplay`
- [[ai-engineering/evals]] for evaluating LLM behaviour, a different problem with the same goal of trust
