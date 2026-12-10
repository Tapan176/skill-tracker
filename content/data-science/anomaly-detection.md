---
title: "Anomaly detection"
summary: "Finding the rows that do not belong: outliers versus anomalies, z-score and IQR rules, Isolation Forest, Local Outlier Factor, One-Class SVM and autoencoders, plus how to judge a detector when you have no labels."
parent: unsupervised-learning
order: 30
level: intermediate
tags: [data-science, ml, unsupervised, anomaly-detection]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/outlier_detection.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.neighbors.LocalOutlierFactor.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.svm.OneClassSVM.html
---

## TL;DR

**Anomaly detection** finds observations that look very different from the rest of the data: a fraudulent payment, a failing sensor, a hacked account. You rarely have labels, so you model what "normal" looks like and flag whatever fits it badly. Simple rules (z-score, IQR) work for one column; **Isolation Forest**, **Local Outlier Factor**, **One-Class SVM** and **autoencoders** handle many columns. Because labels are scarce, evaluation is half the work.

## Explained simply

### The problem, before any jargon

A bank processes millions of card payments a day. A few are fraud. A factory has thousands of sensors; once in a while one starts failing. A website has millions of logins; a handful are attackers. In all of these, the interesting rows are rare, and nobody has a neat list saying "these are the bad ones". If you waited for labels, the fraud would already be spent.

So instead of learning "what does fraud look like?", you learn "what does **normal** look like?" and raise a flag for anything that fits normal badly. That is **anomaly detection**. The hard parts are deciding what "fits badly" means in numbers, and convincing yourself the flags are useful when you have no answer key to check against.

### The picture to keep in your head

Picture a school canteen where 300 kids eat lunch every day. After a week, the dinner lady knows what a normal lunch looks like: a sandwich, fruit, a drink. One day a kid brings a whole roast chicken. She notices.

- An **outlier** is any lunch far from the usual. That is a statistical fact.
- An **anomaly** is an unusual lunch that matters because something different is going on (fraud, a fault, an attack). The roast chicken could be a birthday treat (legitimate), a mistake, or something to report. The algorithm only spots "unusual"; a person or a business rule decides what it means.
- Some lunches are odd only in **context**: a big lunch is normal at the older kids' table but odd at the Year 1 table. A 3 a.m. login is odd for an office worker. These are **contextual anomalies**.

Different detectors are different ways the dinner lady can look:

- **Z-score** and **IQR**: check one thing at a time, such as "is this lunch much heavier than usual?".
- **Isolation Forest**: play a game of random yes/no questions. The roast chicken is singled out after two questions; one sandwich among hundreds of sandwiches takes many.
- **Local Outlier Factor (LOF)**: compare each lunch with its neighbours at the same table, so a big lunch is fine among the older kids.
- **One-Class SVM**: draw a fence around the area of "normal lunches"; anything outside the fence is flagged.
- **Autoencoder**: an apprentice who has only ever seen normal lunches tries to redraw each lunch from a short note. Normal lunches come out right. The roast chicken comes out as a sandwich, and the big mismatch gives it away.

### Step by step: three rules on ten payments

A customer's last ten card payments, in euros: 28, 30, 31, 29, 32, 30, 27, 33, 30, **400**. The 400 is clearly odd. Let us see which simple rule agrees.

**Rule 1: the z-score.** The **mean** (average) is 670 / 10 = **67**. The **standard deviation** (typical distance from the mean) comes out at about **111**. The z-score of a value is how many standard deviations it sits from the mean: for 400 that is (400 − 67) / 111 ≈ **2.9997**. The usual rule flags `|z| > 3`. So the z-score **misses** it. The 400 dragged the mean up from 30 to 67 and blew the standard deviation up to 111, hiding itself. This is called **masking**. (With only 10 values, no single point can ever reach z = 3.)

**Rule 2: the modified z-score.** Swap the mean for the **median** (the middle value when sorted) and the standard deviation for the **MAD** (median absolute deviation).

1. Sorted values: 27, 28, 29, 30, 30, 30, 31, 32, 33, 400. The median is the average of the 5th and 6th: **30**.
2. Distance of each value from 30: 2, 0, 1, 1, 2, 0, 3, 3, 0, 370.
3. Sorted distances: 0, 0, 0, 1, 1, 2, 2, 3, 3, 370. Their median is (1 + 2) / 2 = **1.5**. That is the MAD.
4. Modified z for 400: 0.6745 × (400 − 30) / 1.5 ≈ **166**. Far above the usual cut-off of 3.5. Flagged.

The 400 barely moved the median or the MAD, so it could not hide.

**Rule 3: the IQR rule.** The **quartiles** split the sorted data into quarters: Q1 = 29.25 and Q3 = 31.75 (using NumPy's default method). The **interquartile range** is IQR = Q3 − Q1 = **2.5**, the spread of the middle half. The fences are Q1 − 1.5 × 2.5 = **25.5** and Q3 + 1.5 × 2.5 = **35.5**. Anything outside is flagged: only the 400.

| Rule | Centre | Spread | Score for 400 | Cut-off | Flagged? |
| --- | --- | --- | --- | --- | --- |
| Z-score | mean 67 | std 111 | 3.00 | 3 | No (masked) |
| Modified z | median 30 | MAD 1.5 | 166 | 3.5 | Yes |
| IQR | Q1 29.25, Q3 31.75 | IQR 2.5 | outside 25.5 to 35.5 | fences | Yes |

### Why you need more than one-column rules

These rules look at one column at a time. Real fraud is often ordinary in every column but strange in **combination**: a normal amount, at a normal shop, but in a country the customer has never visited, five minutes after a payment at home. That needs **multivariate** methods, which look at all columns together. Isolation Forest is the usual first choice because it is fast and needs no scaling. LOF and One-Class SVM measure distances, so you must first put columns on comparable scales (**scaling**), or a column measured in thousands will drown out one measured in single digits. Autoencoders learn how columns normally relate to each other, so they catch rows that break those relationships.

### Two ways to train

If you have a clean set of only normal data, you train on it and flag new rows that differ. That is **novelty detection**. If your data is unlabelled and already contains some anomalies, you look for the odd ones within it. That is **outlier detection**. If you do have plenty of labelled fraud, it is just a classification problem with rare positives, and ordinary classifiers work.

### Checking a detector with no answer key

Without labels you cannot simply compute accuracy (and accuracy is useless anyway: flagging nothing is 99.9% accurate when 0.1% is fraud). Instead, plant fake anomalies in normal data and count how many get caught, rerun with different random seeds to see if the ranking is stable, compare two different detectors, and have an expert review the top 20 flags to estimate how many are truly interesting (**precision at k**).

### When you will meet this

- Fraud screens on payments, insurance claims and expense reports.
- Monitoring servers, sensors and machines for early signs of failure.
- Security: unusual logins, data downloads or network traffic.
- Data cleaning: catching typos like an extra zero before they wreck an average.
- Any time someone says "flag the weird ones" but cannot tell you in advance what weird looks like.

## Core idea

### Outlier or anomaly?

The distinction is useful:

- An **outlier** is a data point far from the bulk of the data. It is a statistical statement: "this value is unusual".
- An **anomaly** is a data point that is unusual *and interesting*, because it was produced by a different process: fraud, a fault, an attack. It is a business statement.

A salary of 10 million may be the CEO (legitimate, keep it), a typo with extra zeros (an error, fix it) or embezzlement (an anomaly, escalate it). The algorithm only sees "unusual"; a human or domain rule decides what to do.

Anomalies come in three flavours:

| Type | Meaning | Example |
| --- | --- | --- |
| **Point anomaly** | One value is odd on its own | A 4,000 euro card payment when the usual is 30 |
| **Contextual anomaly** | Odd only in its context (time, place) | 30 degrees Celsius in January; a login at 3 a.m. |
| **Collective anomaly** | Each point is fine, the group is odd | A flat line of identical heartbeat readings |

Contextual and collective anomalies need time-series methods (see [[time-series]]) or context features such as "amount divided by this customer's usual amount".

### Three learning setups

- **Supervised**: you have labelled normal and anomalous rows. Then it is just imbalanced classification (see [[model-evaluation]]); anomaly-specific methods are not needed.
- **Semi-supervised** (also called **novelty detection**): you have a clean training set of only normal data and must flag new rows that differ. One-Class SVM and autoencoders are typically used this way.
- **Unsupervised** (also called **outlier detection**): the data is unlabelled and already contains some anomalies. Isolation Forest and Local Outlier Factor are typically used this way.

In scikit-learn, `LocalOutlierFactor` is outlier detection by default; setting `novelty=True` switches it to novelty detection so you can call `predict` on new data.

### Statistical methods (one column)

**Z-score.** Express each value as the number of standard deviations from the mean: `z = (x - mean) / std`. A common rule flags `|z| > 3`. It assumes the data is roughly bell-shaped, and it has a flaw: the outliers themselves inflate the mean and standard deviation, which can hide them (called **masking**).

**Modified z-score.** Replace the mean with the **median** and the standard deviation with the **MAD** (median absolute deviation, the median of `|x - median|`): `z = 0.6745 * (x - median) / MAD`. A common cut-off is 3.5. The median and MAD barely move when a few extreme values are present, so this is more robust.

**IQR rule.** The **interquartile range** is `IQR = Q3 - Q1`, the spread of the middle 50% of values. Flag anything below `Q1 - 1.5 * IQR` or above `Q3 + 1.5 * IQR`. This is the rule behind the whiskers of a box plot (see [[data-visualization]]). It makes no bell-curve assumption, but flags about 0.7% of perfectly normal data. Using 3 instead of 1.5 gives "far out" outliers.

These methods look at one column at a time, so they miss rows that are ordinary in every column but odd in combination. For that you need multivariate methods.

### Isolation Forest

**Isolation Forest** rests on a neat observation: anomalies are few and different, so they are *easy to isolate*.

It builds many random **isolation trees**. Each tree picks a random feature and a random split value between that feature's min and max, and keeps splitting until every point is alone in a leaf. A point in a dense cluster needs many splits to be separated from its neighbours. A far-away point is cut off after only a few splits. The **anomaly score** is based on the average depth at which a point gets isolated over all trees: short path means anomalous.

Strengths: fast, needs no scaling or distance metric, handles many columns. Key scikit-learn parameters: `n_estimators` (number of trees, default 100), `max_samples` (rows per tree, default 256 in the "auto" mode, which makes it cheap on huge data) and `contamination` (the expected share of anomalies, which only sets the decision threshold). Weakness: because splits are axis-aligned and random, it can miss anomalies that are only odd in the *relationship* between features.

### Local Outlier Factor

Some datasets have dense and sparse regions side by side. A point that is "far" by absolute distance may be perfectly normal in a sparse region, while a point at the same distance from a tight cluster is suspicious. **Local Outlier Factor (LOF)** compares a point's **local density** to the density of its neighbours.

Roughly: find the `k` nearest neighbours of a point, estimate how crowded that neighbourhood is, and divide the neighbours' average density by the point's own. A **LOF score** near 1 means "as dense as my neighbours"; much greater than 1 means "I am lonelier than my neighbours", an outlier. The main parameter is `n_neighbors` (default 20): too small gives noisy scores, too large blurs local structure. LOF relies on distances, so **scale your features** (see [[feature-engineering]]). It is also slower on large data, since it uses nearest-neighbour search (see [[svm-knn-naive-bayes]] for k-NN basics).

### One-Class SVM

A **One-Class SVM** learns a boundary around the normal training data: with an RBF kernel it finds a region enclosing most normal points, and anything outside is an anomaly. The parameter `nu` (between 0 and 1) is roughly an upper bound on the fraction of training points allowed outside the boundary, and `gamma` controls how wiggly the boundary is. Scale your features first. It suits clean training data but is sensitive to its hyperparameters and scales poorly beyond tens of thousands of rows.

### Autoencoders

An **autoencoder** is a neural network trained to copy its input to its output through a narrow middle layer (the **bottleneck**). To squeeze the data through, it must learn the main patterns of normal data (see [[neural-network-basics]]). Train it only on normal data. At prediction time, compute the **reconstruction error** (how different the output is from the input). Normal rows are rebuilt well, so their error is small. Anomalous rows break the learned patterns, so they are rebuilt badly and get a large error. Set a threshold on the error, often a high percentile of the errors on normal validation data.

```mermaid
flowchart LR
  A["Input row"] --> B["Encoder"] --> C["Bottleneck<br/>few numbers"] --> D["Decoder"] --> E["Reconstruction"]
  A --> F["Error = input vs output"]
  E --> F
```

This is a non-linear cousin of PCA reconstruction error (see [[dimensionality-reduction]]). Autoencoders shine where relationships between features matter, but need more data and tuning. Use PyTorch (see [[pytorch]]) for serious work.

### Evaluating without labels

If you have no labels you cannot compute precision or recall, so you build indirect evidence:

1. **Inject synthetic anomalies.** Take normal rows, corrupt them in realistic ways (shift a value, swap a field, break a correlation) and measure how many the detector catches. This tests recall for the kinds of anomalies you can imagine.
2. **Check stability.** Re-run with different seeds or bootstrap samples. If the top-ranked rows change wildly, the scores are noise. A rank correlation (Spearman) between runs quantifies this.
3. **Compare detectors.** Two different methods agreeing on the top-ranked rows is good evidence; disagreement is informative, because different methods see different anomaly types.
4. **Review a sample by hand.** Look at the top 20 flagged rows with a domain expert. This gives an estimated **precision at k** (how many of the top k are truly interesting).
5. **Use a small labelled set purely for evaluation.** Even 20 confirmed anomalies let you compute **average precision** or ROC AUC on the detector's scores. Prefer precision-recall curves, since anomalies are rare (see [[model-evaluation]]).
6. **Weigh business cost.** Compare a false alarm (analyst time) against a missed anomaly (fraud loss) and set the threshold accordingly.

## Example

Needs `pip install numpy scikit-learn` (SciPy comes with it). Tested with scikit-learn 1.9, NumPy 2.5.

### Example 1: z-score, modified z-score and IQR on one column

```python
import numpy as np

rng = np.random.default_rng(42)
# 200 normal readings around 100, plus two planted bad values
x = np.concatenate([rng.normal(100, 10, 200), [160, 35]])

# Classic z-score: distance from the mean in standard deviations
z = (x - x.mean()) / x.std()
print("z-score flags:", np.round(x[np.abs(z) > 3], 1))

# Modified z-score: median and MAD are robust to the outliers themselves
med = np.median(x)
mad = np.median(np.abs(x - med))           # median absolute deviation
mz = 0.6745 * (x - med) / mad              # 0.6745 rescales MAD to look like a std
print("modified z flags:", np.round(x[np.abs(mz) > 3.5], 1))

# IQR rule: fences 1.5 * IQR beyond the quartiles
q1, q3 = np.percentile(x, [25, 75])
iqr = q3 - q1
lo, hi = q1 - 1.5 * iqr, q3 + 1.5 * iqr
print(f"IQR fences: {lo:.1f} to {hi:.1f}")
print("IQR flags:", np.round(x[(x < lo) | (x > hi)], 1))
```

```text
z-score flags: [160.  35.]
modified z flags: [160.  35.]
IQR fences: 75.4 to 123.4
IQR flags: [129.1 160.   35.]
```

All three catch the two planted values. The IQR rule also flags a normal-looking 129.1, which is the 0.7%-ish false-alarm rate you should expect from a 1.5 multiplier. Use 3.0 for fewer, more extreme flags.

### Example 2: three multivariate detectors on the same data

```python
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

rng = np.random.default_rng(0)
dense = rng.normal([0, 0], 0.5, size=(300, 2))     # tight cluster
sparse = rng.normal([6, 6], 2.0, size=(100, 2))    # loose cluster (normal, just spread out)
planted = np.array([[3.0, 3.0], [-4, 5], [10, -3], [0.0, 2.5], [12, 12]])
X = np.vstack([dense, sparse, planted])            # last 5 rows are the planted outliers

iso = IsolationForest(n_estimators=200, contamination=0.02, random_state=0).fit(X)
iso_flag = iso.predict(X) == -1                    # predict gives -1 for anomalies, 1 for normal

lof_flag = LocalOutlierFactor(n_neighbors=20, contamination=0.02).fit_predict(X) == -1

ocsvm = make_pipeline(StandardScaler(),            # scale first: SVMs are distance based
                      OneClassSVM(kernel="rbf", gamma="scale", nu=0.02)).fit(X)
svm_flag = ocsvm.predict(X) == -1

for name, flag in [("IsolationForest", iso_flag), ("LOF", lof_flag), ("OneClassSVM", svm_flag)]:
    print(f"{name:16s} flagged={flag.sum():2d}  planted caught={int(flag[400:].sum())}/5")

# Lower score_samples = more anomalous
print("planted scores:", np.round(iso.score_samples(X[400:]), 2),
      "| median of all:", round(float(np.median(iso.score_samples(X))), 2))
```

```text
IsolationForest  flagged= 9  planted caught=3/5
LOF              flagged= 9  planted caught=4/5
OneClassSVM      flagged=11  planted caught=2/5
planted scores: [-0.57 -0.72 -0.75 -0.56 -0.79] vs median -0.4
```

Numbers can shift slightly between library versions. No method catches all five: `[0, 2.5]` sits close to the dense cluster, which makes it borderline. All five planted scores are below the median, so a threshold tuned on scores can beat the default `contamination` cut. Each method flags 9 to 11 rows because `contamination=0.02` forces about 2% of 405 rows to be flagged, including some from the loose cluster's edge.

### Example 3: an autoencoder, and evaluating with no labels

This uses scikit-learn's `MLPRegressor` as a tiny linear autoencoder (a 2-unit bottleneck), which keeps the example dependency-free; for real work use PyTorch or Keras.

```python
import numpy as np
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import IsolationForest
from scipy.stats import spearmanr

rng = np.random.default_rng(1)
t = rng.normal(size=(1000, 2))                       # 2 hidden factors drive everything
X = t @ rng.normal(size=(2, 6)) + rng.normal(0, 0.1, size=(1000, 6))  # 6 correlated columns
bad = X[:10].copy()
bad[:, 0] += 4 * rng.choice([-1, 1], size=10)        # 10 rows that break the correlations
Xall = np.vstack([X, bad])

sc = StandardScaler().fit(X)
Z = sc.transform(Xall)

# Autoencoder: input 6 -> bottleneck 2 -> output 6, trained on normal rows only
ae = MLPRegressor(hidden_layer_sizes=(2,), activation="identity", max_iter=2000, random_state=0)
ae.fit(Z[:1000], Z[:1000])                           # target = input
err = ((ae.predict(Z) - Z) ** 2).mean(axis=1)        # reconstruction error per row
thr = np.quantile(err[:1000], 0.99)                  # threshold: 99th percentile on normal data
print("normal flagged:", int((err[:1000] > thr).sum()), "of 1000")
print("bad flagged   :", int((err[1000:] > thr).sum()), "of 10")

# --- Evaluation without labels ---
scores = [-IsolationForest(random_state=s).fit(Z[:1000]).score_samples(Z) for s in range(2)]
print("seed stability (Spearman):", round(float(spearmanr(scores[0], scores[1])[0]), 3))

# Synthetic injection: shift one random column of 50 normal rows by +4 (raw units)
inj = X[:50] + 4 * np.eye(6)[rng.integers(0, 6, 50)]
inj_err = ((ae.predict(sc.transform(inj)) - sc.transform(inj)) ** 2).mean(axis=1)
print("AE catches injected:", int((inj_err > thr).sum()), "of 50")
top10 = set(np.argsort(scores[0])[-10:])
print("iForest top-10 hits among the 10 bad rows:", len(top10 & set(range(1000, 1010))))
```

```text
normal flagged: 10 of 1000
bad flagged   : 10 of 10
seed stability (Spearman): 0.974
AE catches injected: 50 of 50
iForest top-10 hits among the 10 bad rows: 0
```

Two lessons. A high seed-stability correlation (0.97) says Isolation Forest's ranking is reproducible, but not that it is correct: it misses every planted row, because each bad value is within the normal range of its own column and wrong only *in combination with the others*. The autoencoder learned the correlation structure and catches all of them. Synthetic injection is valuable precisely because it exposes such blind spots. Exact numbers vary slightly by version. (Flagging 10 of 1000 normal rows is the 1% threshold by design.)

## Pitfalls

- **Treating every outlier as an error.** Deleting real extreme values (the CEO's salary, a viral sales day) biases your analysis. Investigate first; keep, cap, or flag, and record why.
- **Trusting `contamination` as truth.** It only sets how many rows get labelled anomalous; with `contamination=0.05`, exactly about 5% are flagged even if there are no anomalies at all. Use `score_samples` or `decision_function` and choose a threshold from cost, review capacity, or a labelled sample.
- **Forgetting to scale.** LOF, One-Class SVM and any distance-based method let large-unit columns dominate. Standardise numeric features and encode categoricals sensibly (see [[feature-engineering]]).
- **Training on contaminated data in novelty mode.** Anomalies in the "clean" set are learned as normal. Filter the training data first.
- **Using the z-score on skewed data.** Heavy-tailed values (incomes, latencies) get flagged too often. Log-transform first, or use the IQR.
- **Ignoring drift.** What is normal changes over time. Retrain on a schedule and monitor the alert rate (see [[mlops]]).
- **Reporting accuracy.** Flagging nothing is 99.9% accurate at 0.1% anomalies. Use precision at k and precision-recall curves.

> **Note:** There is no universally best detector. Start with an Isolation Forest as a baseline, add a domain-aware simple rule next to it, and bring in an autoencoder only when feature relationships matter and you have enough data. Always keep a human review step for the top-ranked alerts.

## Revision questions

<details>
<summary>What is the difference between an outlier and an anomaly, and why does it matter?</summary>

An outlier is statistically far from the rest of the data; an anomaly is an observation produced by a different, usually interesting, process such as fraud or a fault. The algorithm only finds the unusual, so a human or business rule must decide whether it is an error to fix, a legitimate extreme to keep, or an anomaly to act on.

</details>

<details>
<summary>Why is the modified z-score (median and MAD) more reliable than the classic z-score?</summary>

The classic z-score uses the mean and standard deviation, which are themselves pulled by extreme values, so large outliers can inflate the standard deviation and hide themselves (masking). The median and MAD are barely affected by a few extreme points, so the modified z-score still flags them. It is also better suited to non-normal data.

</details>

<details>
<summary>How does Isolation Forest decide that a point is anomalous?</summary>

It builds many random trees that split on random features at random thresholds. Anomalies are few and different, so they are separated from the rest after few splits (a short average path length), while normal points in dense regions need many splits. A short average path gives a high anomaly score.

</details>

<details>
<summary>When would you choose Local Outlier Factor over Isolation Forest?</summary>

When the data has regions of very different density and a point should be judged relative to its local neighbourhood rather than globally. LOF compares a point's local density to its neighbours' densities. It needs scaled features and is slower on large data, so Isolation Forest is the usual default for big tables.

</details>

<details>
<summary>How does an autoencoder detect anomalies, and what is its main advantage over Isolation Forest?</summary>

It is trained on normal data to reconstruct its input through a narrow bottleneck. Normal rows are reconstructed with low error, anomalies with high error, and a threshold on the reconstruction error flags them. Because it learns relationships between features, it catches rows whose individual values look normal but whose combination is wrong, which axis-aligned random splits may miss.

</details>

<details>
<summary>You have no labels. How can you gain confidence that your detector works?</summary>

Inject realistic synthetic anomalies and measure recall on them, check the stability of the ranking across seeds or resamples, compare against a second, different detector, have an expert review the top-k flags to estimate precision at k, and, if possible, label a small sample to compute average precision. Monitor the alert rate and analyst feedback after deployment.

</details>

## Related

- [[unsupervised-learning]] for the wider family of label-free methods
- [[clustering]] for density-based clustering (DBSCAN labels noise points as outliers)
- [[dimensionality-reduction]] for PCA reconstruction error as a simple detector
- [[model-evaluation]] for precision, recall and precision-recall curves on imbalanced data
- [[time-series]] for contextual and collective anomalies over time
- [[mlops]] for monitoring detectors and data drift in production
