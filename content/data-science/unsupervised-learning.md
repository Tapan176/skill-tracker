---
title: "Unsupervised learning"
summary: "Finding structure in data without labels: clustering groups similar rows, dimensionality reduction compresses many columns into a few, and anomaly detection flags the odd ones out. Covers when to use each, how to evaluate without ground truth, and a typical workflow."
parent: null
order: 90
level: intermediate
tags: [ml]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/unsupervised_learning.html
  - https://scikit-learn.org/stable/modules/outlier_detection.html
  - https://scikit-learn.org/stable/modules/clustering.html
  - https://scikit-learn.org/stable/modules/decomposition.html
  - https://www.statlearning.com/
---

## TL;DR

**Unsupervised learning** looks for patterns in data that has no labels: nobody tells the algorithm the right answer. The three workhorse tasks are **clustering** (group similar rows, e.g. customer segments), **dimensionality reduction** (squeeze many columns into a few that keep most of the information, e.g. for plotting or speed) and **anomaly detection** (flag rows that don't fit, e.g. fraud). Because there is no answer key, evaluation is harder and human judgement about whether the structure is *useful* matters as much as any metric.

## Explained simply

### The problem, before any jargon

Most machine learning you hear about learns from examples with answers attached: emails marked "spam" or "not spam", houses with their sale prices. Those answers are called **labels**, and learning from them is **supervised learning**.

Often you have no labels at all. A shop has a table of 50,000 customers and what they bought, but nobody has written "bargain hunter" or "loyal regular" next to each row. A bank has 10 million transactions, and nobody has checked which are fraud. Labelling them by hand is too slow or simply impossible, and sometimes you do not even know what the categories should be.

**Unsupervised learning** is the set of methods that find structure in a table using only the columns you have (the **features**), with no answer key. It answers three kinds of question: which rows are alike, can many columns be summarised by a few, and which rows are odd.

### The picture to keep in your head

You are handed a box of 1,000 old photographs with no captions.

- **Clustering** is sorting them into piles of similar photos: beaches, birthdays, city streets. Each pile is a **cluster**. You decide what "similar" means, and two people might sort the same box differently.
- **Dimensionality reduction** is describing each photo with two or three words ("outdoor, sunny, crowd") instead of every detail. Each word stands in for many details at once. You lose some information but can lay all photos on a table by those few properties and see the overall landscape. The best-known method is **PCA** (principal component analysis), which finds the few combined directions along which the data varies most.
- **Anomaly detection** is pulling out the weird ones: the blank photo, the upside-down one. An **anomaly** (or outlier) is a row unlike the bulk of the data.

Underneath all three is one idea: **distance**. Two rows are "similar" if their numbers are close. That sounds harmless, but it means the algorithm's idea of similarity is entirely shaped by which columns you give it and what units they are in.

### Step by step: k-means on six points

**k-means** is the most common clustering method. You choose **k**, the number of clusters, and it repeats two moves: assign each point to its nearest **centre**, then move each centre to the average of its points. It stops when nothing changes.

Six customers, each described by two numbers (say, visits per month and spend in hundreds): A (1,1), B (1,2), C (2,1), D (8,8), E (8,9), F (9,8). Ask for k = 2, and suppose the starting centres are, unluckily, A's and B's positions: (1,1) and (1,2).

1. **Assign.** A and C are closest to centre 1. B is closest to centre 2 (it sits on it). D, E and F are far from both, but a bit closer to (1,2) than to (1,1), so they also join centre 2. Groups: {A, C} and {B, D, E, F}.
2. **Update.** Centre 1 = average of A and C = (1.5, 1). Centre 2 = average of B, D, E, F = (6.5, 6.75).
3. **Assign again.** B is now about 1.1 from centre 1 and much farther from centre 2, so it switches. Groups: {A, B, C} and {D, E, F}.
4. **Update.** Centre 1 = (1.33, 1.33). Centre 2 = (8.33, 8.33).
5. **Assign again.** Nobody switches. Done: two clusters, a "light" group and a "heavy" group.

| Round | Centre 1 | Centre 2 | Groups |
| --- | --- | --- | --- |
| start | (1, 1) | (1, 2) | {A, C} {B, D, E, F} |
| 1 | (1.5, 1) | (6.5, 6.75) | {A, B, C} {D, E, F} |
| 2 | (1.33, 1.33) | (8.33, 8.33) | no change: stop |

Notice that the cluster numbers mean nothing by themselves. The useful step comes after: describe each group in plain words, using the original columns, so a person can act on it. The page's wine example does exactly that, turning "cluster 0" into "high-alcohol, high-proline wines".

### Why scaling decides everything

Suppose two columns are age (in years) and income (in dollars). Customer 1 is 30 years old earning $50,000. Customer 2 is 60 and earns $51,000. Customer 3 is 31 and earns $60,000. By plain distance, customer 1 is about 1,000 away from customer 2 but 10,000 away from customer 3, so the algorithm considers the 30-year-old and the 60-year-old near twins, because a $1,000 gap outweighs a 30-year gap. The fix is **scaling**: rescale each column so its values have comparable spread (standardising: subtract the mean, divide by the standard deviation) before measuring distance.

### How anomaly detection decides what is odd

**Isolation Forest**, used in the page's fraud example, builds many random trees that keep splitting the data on random columns at random values. A normal transaction sits among thousands of similar ones and takes many splits to separate. A 3 a.m. purchase of 1,500, 600 km from home, is alone in an empty region and gets isolated in very few splits. Few splits means a high anomaly score. You set the **contamination** parameter, the fraction of rows you expect to be anomalies, and it decides how many rows get flagged.

### Judging results without an answer key

There is no accuracy to compute, so you check from several angles: a score computed from the data itself (such as the **silhouette score**, which is high when points sit close to their own cluster and far from others), whether the same groups appear with a different random seed or sample, whether the groups differ in real outcomes such as churn or revenue, and whether an expert can describe each group in one sentence. Be warned: clustering always returns clusters, even on random noise, because that is what it was asked to do.

### When you will meet this

- Customer segments for marketing: scale the features, cluster, then profile each cluster.
- Hundreds of sensor or survey columns: PCA to a handful before plotting or modelling.
- Fraud, faulty machines, bad data rows: an anomaly detector whose flagged rows go to a human reviewer.
- Reviewers' verdicts on flagged rows later become labels for a supervised model.
- A pretty 2-D t-SNE or UMAP picture with neat blobs: treat it as a hint, and confirm with a real clustering method.

## Core idea

### What "no labels" changes

In [[supervised-learning]] each training row comes with a **label** (the correct answer) and success is measured by comparing predictions to labels. In **unsupervised learning** you only have the **features** `X`. The algorithm describes the data's own structure: which rows are alike, which directions of variation matter, which rows are unusual.

Why use it?

- Labels are expensive or impossible to get (who labels 10 million transactions?).
- You are exploring: "what kinds of customers do we have?" has no predefined answer.
- As a **preprocessing** step for supervised models: compress features, create cluster-membership features, or remove outliers.

### The main task families

| Task | Question it answers | Popular algorithms | Typical uses |
| --- | --- | --- | --- |
| **Clustering** | Which rows belong together? | k-means, hierarchical (agglomerative), DBSCAN, HDBSCAN, Gaussian mixtures | Customer segmentation, grouping documents, image segmentation |
| **Dimensionality reduction** | Can I describe the data with fewer columns? | PCA, truncated SVD, t-SNE, UMAP, autoencoders | Visualisation, denoising, speeding up models, embeddings |
| **Anomaly (outlier) detection** | Which rows are unusual? | Isolation Forest, Local Outlier Factor, One-Class SVM, robust statistics | Fraud, equipment faults, data-quality checks |
| **Association rules** | Which items occur together? | Apriori, FP-Growth | Market-basket analysis ("bought X, also bought Y") |
| **Density estimation** | How likely is a point under the data distribution? | Kernel density, Gaussian mixtures | Simulation, anomaly scores |

Details live in the child topics: [[clustering]] and [[dimensionality-reduction]]. Anomaly detection is covered on this page.

```mermaid
flowchart TD
  Q["What do you want to learn from unlabeled X?"] --> A{"Goal"}
  A -->|"groups of similar rows"| C["Clustering"]
  A -->|"fewer columns / a 2-D picture"| D["Dimensionality reduction"]
  A -->|"rare, odd rows"| O["Anomaly detection"]
  C --> C1["k-means, HDBSCAN, hierarchical"]
  D --> D1["PCA, t-SNE, UMAP"]
  O --> O1["Isolation Forest, LOF"]
```

### Similarity is everything

Almost every unsupervised method rests on a notion of **similarity** or **distance** between rows. That makes preprocessing decisive:

- **Scaling**: a column in dollars will dominate one in years. Standardise numeric features (or use a robust scaler if there are outliers).
- **Encoding**: categorical columns need one-hot or other encodings, and each one-hot column then counts in the distance.
- **Feature choice**: the algorithm groups by whatever you give it. Feed it purchase behaviour and you get behaviour segments; feed it demographics and you get demographic segments. There is no single "true" clustering.

### Anomaly detection in more detail

An **anomaly** (outlier) is a row that differs markedly from the bulk of the data. Two settings:

- **Outlier detection**: the training data itself is contaminated with some anomalies and you want to find them.
- **Novelty detection**: training data is clean, and you want to flag new rows that look different.

| Method | Idea | Notes |
| --- | --- | --- |
| **Z-score / IQR rules** | Flag values far from the mean or outside the interquartile fences | One feature at a time; simple and explainable |
| **Isolation Forest** | Build random trees that split on random features and thresholds; anomalies get isolated in few splits | Fast, scales well, works in many dimensions |
| **Local Outlier Factor (LOF)** | Compare a point's local density with its neighbours' | Finds local anomalies in clusters of different density |
| **One-Class SVM** | Learn a boundary around normal data | Sensitive to kernel settings; slower |

Most scikit-learn detectors take a `contamination` parameter: the expected fraction of anomalies, which sets the threshold. `predict` returns `1` for normal and `-1` for anomaly; `score_samples` gives a continuous score you can threshold yourself.

### Evaluating without labels

Since there is no answer key, use several angles:

1. **Internal metrics** computed from the data alone: silhouette score for clusters, explained variance for PCA, reconstruction error.
2. **Stability**: do you get similar results on a different sample or random seed?
3. **External checks**, when a few labels or business outcomes exist: do segments differ in churn or revenue? Do flagged anomalies turn out to be fraud when investigated?
4. **Human review**: can a domain expert describe each cluster in a sentence? Clusters nobody can interpret rarely get used.

### A typical workflow

```mermaid
flowchart LR
  R["Raw table"] --> P["Clean, encode, scale"]
  P --> DR["Optional: PCA to fewer dims"]
  DR --> M["Cluster / detect anomalies"]
  M --> E["Metrics + stability checks"]
  E --> I["Profile and name groups"]
  I --> U["Use: targeting, alerts, features"]
  E -->|"not useful"| P
```

## Example

Uses scikit-learn 1.8+, NumPy and pandas. Install with `pip install scikit-learn pandas`.

### 1. Simple: let k-means find groups you didn't label

```python
import numpy as np
from sklearn.cluster import KMeans

rng = np.random.default_rng(0)
# Three hidden groups of points; the algorithm is NOT told which is which
centres = np.array([[0, 0], [5, 5], [0, 6]])
X = np.vstack([c + rng.normal(scale=0.7, size=(50, 2)) for c in centres])

km = KMeans(n_clusters=3, n_init="auto", random_state=0).fit(X)
order = np.argsort(km.cluster_centers_[:, 0] + km.cluster_centers_[:, 1])  # sort for readable output
print("cluster sizes:", np.bincount(km.labels_)[order])
print("found centres:\n", km.cluster_centers_[order].round(1))
```

Expected output (`-0.` is just NumPy printing a tiny negative number rounded to zero):

```
cluster sizes: [50 50 50]
found centres:
 [[-0.   0.1]
 [-0.2  6.1]
 [ 4.9  5. ]]
```

k-means recovers the three hidden centres from unlabeled points. Real data is never this clean, but the mechanics are the same. See [[clustering]] for choosing the number of clusters.

### 2. Typical: compress, then cluster, then profile

Wine chemistry has 13 numeric columns. We standardise, compress to 2 principal components, cluster, and then describe each cluster in the original units.

```python
import pandas as pd
from sklearn.datasets import load_wine
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

X = load_wine(as_frame=True).data            # we deliberately ignore the cultivar labels
pipe = make_pipeline(StandardScaler(), PCA(n_components=2), KMeans(n_clusters=3, n_init="auto", random_state=0))
labels = pipe.fit_predict(X)

Z = pipe[:-1].transform(X)                   # data after scaling + PCA
print(f"variance kept by 2 PCs: {pipe[1].explained_variance_ratio_.sum():.2f}")
print(f"silhouette: {silhouette_score(Z, labels):.2f}")
profile = X.assign(cluster=labels).groupby("cluster")[["alcohol", "color_intensity", "proline"]].mean()
print(profile.round(1))
```

Expected output (approximate; cluster numbers may be permuted):

```
variance kept by 2 PCs: 0.55
silhouette: 0.56
         alcohol  color_intensity  proline
cluster
0           13.7              5.5   1100.0
1           12.3              2.9    510.0
2           13.1              7.4    620.0
```

Two components keep about 55% of the variance, enough to separate three groups clearly. The **profile** table is the step people skip and should not: it turns "cluster 0" into "high-alcohol, high-proline wines", something a human can act on. (These three clusters happen to line up closely with the three real cultivars we ignored.)

### 3. Real-world: flagging suspicious transactions with Isolation Forest

```python
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

rng = np.random.default_rng(1)
normal = pd.DataFrame({
    "amount": rng.lognormal(mean=3.5, sigma=0.6, size=2000),   # typical purchases around 30-40
    "hour": rng.normal(14, 3, 2000).clip(0, 23),               # mostly afternoons
    "km_from_home": rng.exponential(5, 2000),
})
fraud = pd.DataFrame({
    "amount": [950, 1200, 870, 1500, 640],
    "hour": [3, 4, 2, 3, 5],                                   # night time
    "km_from_home": [850, 40, 1200, 600, 300],
})
tx = pd.concat([normal, fraud], ignore_index=True)

iso = IsolationForest(n_estimators=300, contamination=0.005, random_state=0)  # expect ~0.5% anomalies
tx["flag"] = iso.fit_predict(tx)                 # -1 = anomaly, 1 = normal
tx["score"] = iso.score_samples(tx.drop(columns="flag"))   # lower = more anomalous

flagged = tx[tx.flag == -1].sort_values("score")
print("flagged:", len(flagged))
print("injected fraud rows caught:", flagged.index.isin(range(2000, 2005)).sum(), "of 5")
print(flagged.head(5).round(1))
```

Expected output (approximate; scores and the exact extra rows vary):

```
flagged: 10
injected fraud rows caught: 5 of 5
      amount  hour  km_from_home  flag  score
2003  1500.0   3.0         600.0    -1   -0.8
2002   870.0   2.0        1200.0    -1   -0.8
2001  1200.0   4.0          40.0    -1   -0.7
2000   950.0   3.0         850.0    -1   -0.7
2004   640.0   5.0         300.0    -1   -0.7
```

The detector ranks the injected fraud at the top without ever seeing a "fraud" label. A few genuine but unusual purchases are flagged too: in practice these go to a human reviewer, and their verdicts become labels that can later train a supervised model.

## Pitfalls

- **Forgetting to scale.** Distance-based methods (k-means, DBSCAN, LOF, PCA) are dominated by large-range features. Standardise first, inside a pipeline.
- **Believing the algorithm found "the" truth.** Clusters always appear, even in random noise, because the algorithm is asked to produce them. Check stability, compare with random baselines, and ask whether the groups are useful.
- **Interpreting cluster numbers as meaningful.** Cluster 0 vs cluster 2 is an arbitrary naming and can swap between runs. Name clusters by their profiles.
- **Setting contamination blindly.** In anomaly detection, `contamination` directly sets how many rows get flagged. Base it on domain knowledge or choose a threshold on `score_samples` with reviewer capacity in mind.
- **Using t-SNE or UMAP plots as evidence of clusters.** These visualisation methods can create or exaggerate visual clusters. Confirm with a proper clustering method on the original or PCA-reduced data.
- **Leaking into a later supervised model.** If you fit PCA or clustering on all data and then use the outputs as features for a supervised model, fit them inside the supervised pipeline instead, so they only see training folds.

> **Note:** Unsupervised results are hypotheses, not facts. Treat every cluster or anomaly as something to profile, validate against outcomes, and explain to a domain expert before acting on it.

## Revision questions

<details>
<summary>Name the three main unsupervised tasks and a business use for each.</summary>

Clustering (customer segmentation), dimensionality reduction (visualising or compressing hundreds of sensor columns), and anomaly detection (flagging fraudulent transactions or faulty machines).

</details>

<details>
<summary>Why is evaluating unsupervised learning harder than supervised learning?</summary>

There is no ground-truth label to compare against, so no single "accuracy". You rely on internal metrics (silhouette, explained variance), stability across samples and seeds, links to external outcomes, and whether experts find the result interpretable and useful.

</details>

<details>
<summary>What is the difference between outlier detection and novelty detection?</summary>

Outlier detection assumes the training data already contains some anomalies and tries to find them. Novelty detection trains on clean data and flags new observations that differ from it.

</details>

<details>
<summary>What would happen if you ran k-means with k=4 on data that is uniformly random?</summary>

It would still return four clusters, cutting the space into four regions, because k-means always partitions the data. Metrics like a low silhouette score and instability across seeds would reveal that the structure is not real.

</details>

<details>
<summary>How does Isolation Forest decide that a point is anomalous?</summary>

It builds many random trees that split on random features at random thresholds. Anomalies sit in sparse regions, so they get isolated in fewer splits; a short average path length across trees means a high anomaly score.

</details>

<details>
<summary>Practical task: in example 3, set contamination to 0.02. How many rows will be flagged, and what does that tell you about the parameter?</summary>

About 2% of 2,005 rows, so roughly 40. The five fraud rows are still flagged, plus many more unusual-but-normal purchases. `contamination` mainly sets the threshold, so it controls the number of alerts rather than what the model learns.

</details>

## Related

- [[clustering]]
- [[dimensionality-reduction]]
- [[supervised-learning]]
- [[eda]]
- [[feature-engineering]]
- [[ml-fundamentals]]
