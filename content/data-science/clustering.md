---
title: "Clustering"
summary: "Grouping unlabeled rows so that similar ones end up together. Covers k-means (and how it really works), hierarchical clustering, DBSCAN and HDBSCAN, Gaussian mixtures, choosing the number of clusters, and evaluating clusters with silhouette and friends."
parent: unsupervised-learning
order: 10
level: intermediate
tags: [ml]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/clustering.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.cluster.KMeans.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.cluster.HDBSCAN.html
  - https://scikit-learn.org/stable/modules/clustering.html#clustering-performance-evaluation
  - https://www.statlearning.com/
---

## TL;DR

**Clustering** splits unlabeled data into groups (**clusters**) whose members are more similar to each other than to members of other groups. **k-means** is fast and finds round, similar-sized clusters but needs you to choose k. **Hierarchical clustering** builds a tree of merges you can cut at any level. **DBSCAN** and **HDBSCAN** find clusters of any shape as dense regions and label sparse points as noise. Judge results with the **silhouette score**, stability checks and, above all, whether the clusters make sense to someone who knows the domain.

## Explained simply

### The problem, before any jargon

Imagine a spreadsheet of 50,000 customers with columns like age, visits per month and average basket size. Nobody has told you which customers are "bargain hunters" or "loyal regulars". There is no answer column to learn from. You still want to know: do these rows fall into natural groups, and what are they?

Doing it by eye works for two columns and a few hundred rows. It fails for ten columns and thousands of rows. **Clustering** is the family of methods that does this grouping automatically: it splits **unlabeled** rows (rows with no answer column) into **clusters**, groups whose members are more alike than members of other groups. The catch is that a computer only understands "alike" if you define it, usually as **distance** between rows treated as points in space. Two customers with similar numbers are close; very different ones are far apart.

### The picture to keep in your head

Picture a school playground seen from above at break time, with every child standing on a spot. Each child is a **row**, and their position is their feature values.

- **k-means** is a teacher who decides in advance "there are k groups" (k is a number you choose). She plants k flags, tells every child to walk to the nearest flag, then moves each flag to the middle of the children around it. She repeats until nobody switches flag. Each flag is a **centroid** (the average position of its group). The total of each child's squared distance to their own flag is called **inertia**: smaller means tighter groups.
- **Hierarchical (agglomerative) clustering** starts with every child alone, then keeps joining the two closest children or groups, writing down each merge. The record of merges is a tree called a **dendrogram**. You decide afterwards whether you want 2 big groups or 10 small ones by "cutting" the tree at some height.
- **DBSCAN** says: a group is a place where many children stand close together. You set a radius (`eps`) and a head count (`min_samples`). A child with enough others inside the radius is a **core point**; groups grow by chaining core points together. Children standing alone by the fence belong to no group: they are **noise**. **HDBSCAN** is a smarter version that tries many radii and keeps the groups that last.
- A **Gaussian mixture** imagines each group as a fuzzy oval cloud and says "this child is 80% likely in cloud A, 20% in cloud B". That is a **soft** assignment, as opposed to the **hard** one-group-per-child answer of the others.

Where the analogy breaks: real data often has dozens of features, not two, so you cannot just look. And the computer will always draw groups, even on children scattered completely at random.

### Step by step: k-means on six numbers

Take one feature only, so distances are just gaps on a number line: `1, 2, 4, 10, 11, 14`. Choose k = 2, and start the flags at 1 and 4.

1. **Assign.** Each point goes to the nearer flag. 1 and 2 go to flag A (at 1). 4, 10, 11, 14 go to flag B (at 4).
2. **Update.** Move each flag to the mean of its points. A = (1 + 2) / 2 = 1.5. B = (4 + 10 + 11 + 14) / 4 = 9.75. Inertia is now 53.25.
3. **Assign again.** Point 4 is 2.5 from A and 5.75 from B, so it switches to A. Now A = {1, 2, 4}, B = {10, 11, 14}.
4. **Update again.** A = 7 / 3 ≈ 2.33. B = 35 / 3 ≈ 11.67. Inertia drops to about 13.33.
5. **Assign again.** Nobody switches. The algorithm has **converged** and stops.

| Round | Flag A | Flag B | Group A | Inertia |
| --- | --- | --- | --- | --- |
| 1 | 1.5 | 9.75 | 1, 2 | 53.25 |
| 2 | 2.33 | 11.67 | 1, 2, 4 | 13.33 |
| 3 | 2.33 | 11.67 | 1, 2, 4 | 13.33 (no change) |

Notice that inertia can only go down or stay the same each round, which is why k-means always stops. But a bad starting position can leave it stuck in a worse answer, which is why libraries spread the starting flags out (**k-means++**) and can run several starts.

### How do you know the groups are any good?

There is no answer key, so you use scores computed from the data itself. The most common is the **silhouette**. For one point, let `a` be its average distance to its own group and `b` its average distance to the nearest other group. Silhouette = `(b - a) / max(a, b)`, between -1 and 1.

For point 4 above: `a` = average of 3 and 2 = 2.5. `b` = average of 6, 7 and 10 ≈ 7.67. Silhouette ≈ (7.67 - 2.5) / 7.67 ≈ 0.67, so it sits comfortably in its group. Near 0 means it is on a border; negative means it is probably in the wrong group. Averaging over all points lets you compare k = 2, 3, 4 and pick the best.

Another quick check is the **elbow method**: plot inertia against k. Inertia always falls as you add flags, so you look for the point where it stops falling much.

### Why the choice of algorithm matters

k-means only knows "nearest flag", so it always draws straight boundaries between groups. It works well for round groups of similar size, and badly for long curved shapes (two crescent moons get cut in half) or when outliers pull a flag away. Density methods like DBSCAN and HDBSCAN follow a chain of close points, so they can trace curved shapes and set outliers aside as noise. Hierarchical clustering is handy when you want to see structure at several levels, but it gets slow beyond tens of thousands of rows.

One rule applies to all of them: **scale your features first**. If income runs into the tens of thousands and age runs to 90, income alone decides every distance.

### When you will meet this

- **Customer segmentation**: grouping shoppers by behaviour to tailor offers.
- **Exploring a new dataset**: finding natural groups before any modelling.
- **Grouping documents or images** by their embeddings (numeric fingerprints of meaning).
- **Finding anomalies**: points DBSCAN or HDBSCAN label as noise are candidates for a closer look.
- **Any time someone says "how many kinds of X do we have?"** and there is no label column to answer it.

## Core idea

### What a clustering algorithm needs

1. A **similarity** or **distance** measure (usually Euclidean distance on scaled features).
2. A definition of what a good cluster is: compact around a centre (k-means), connected through dense regions (DBSCAN), or generated by a probability distribution (Gaussian mixtures).
3. Usually a hyperparameter controlling granularity: number of clusters k, a distance threshold, or a density threshold.

A **hard** clustering assigns each row to exactly one cluster. A **soft** clustering gives probabilities of belonging to each cluster (Gaussian mixtures).

### k-means

**k-means** represents each cluster by its **centroid** (the mean of its points) and tries to minimise **inertia**, also called within-cluster sum of squares: the total squared distance from each point to its own centroid. It uses **Lloyd's algorithm**:

```mermaid
flowchart TD
  I["Choose k initial centroids (k-means++)"] --> A["Assign each point to nearest centroid"]
  A --> U["Move each centroid to the mean of its points"]
  U --> C{"Assignments changed?"}
  C -->|yes| A
  C -->|no| S["Stop: converged"]
```

Key facts:

- Each iteration can only lower inertia, so it always **converges**, but possibly to a **local minimum** that depends on the starting centroids.
- **k-means++** initialisation (scikit-learn's default) spreads the starting centroids out, which helps a lot. `n_init` runs the whole algorithm several times and keeps the best result; since scikit-learn 1.4 the default is `n_init="auto"` (1 run with k-means++).
- It assumes clusters are roughly **spherical**, of **similar size** and **similar spread**, because it assigns points purely by distance to a centre. Elongated, nested or very unequal clusters break it.
- It is fast: roughly linear in the number of rows. `MiniBatchKMeans` handles millions of rows by updating on small batches.
- Every point is assigned to some cluster; there is no notion of noise, so outliers drag centroids around.

### Hierarchical (agglomerative) clustering

**Agglomerative clustering** starts with every point as its own cluster and repeatedly **merges** the two closest clusters until one remains. The full history of merges is a tree called a **dendrogram**; cutting it at a height gives a flat clustering. You choose a **linkage**, which defines distance between clusters:

| Linkage | Distance between two clusters | Tends to give |
| --- | --- | --- |
| **Ward** (scikit-learn default) | Increase in total within-cluster variance if merged | Compact, similar-sized clusters (like k-means) |
| **Complete** | Largest distance between any two members | Compact clusters, sensitive to outliers |
| **Average** | Average distance between all member pairs | A compromise |
| **Single** | Smallest distance between any two members | Long chains; can follow odd shapes but "chains" through noise |

Pros: no need to fix k in advance (you can inspect the dendrogram), works with any distance, deterministic. Cons: memory and time grow at least quadratically with rows, so it suits thousands rather than millions of points.

### Density-based: DBSCAN and HDBSCAN

**DBSCAN** (Density-Based Spatial Clustering of Applications with Noise) defines clusters as regions where points are packed closely:

- `eps`: the radius of a neighbourhood.
- `min_samples`: how many points must be within `eps` for a point to count as a **core point**.
- Core points that are within `eps` of each other join the same cluster; **border points** are near a core point but not dense themselves; everything else is **noise** (label `-1`).

DBSCAN finds clusters of **arbitrary shape**, does not need k, and explicitly marks outliers. Its weakness is a single global `eps`: clusters with different densities can't all be captured with one radius, and `eps` is hard to pick (a "k-distance plot" helps).

**HDBSCAN** (in scikit-learn since 1.3 as `sklearn.cluster.HDBSCAN`) runs DBSCAN-like logic over all density levels and keeps the most stable clusters. You mainly set `min_cluster_size`. It handles varying densities and is usually the better default among density methods.

### Gaussian mixture models

A **Gaussian mixture model (GMM)** assumes the data was generated by k overlapping bell-shaped (Gaussian) blobs, each with its own centre, shape (covariance) and weight. It is fitted with the **expectation-maximisation (EM)** algorithm and gives **soft** assignments (`predict_proba`). It can model elliptical clusters, and you can choose k with information criteria like **BIC** (lower is better).

### Comparison

| Algorithm | Need k? | Cluster shapes | Handles noise | Scales to | Main knobs |
| --- | --- | --- | --- | --- | --- |
| k-means | Yes | Spherical, similar size | No | Millions (MiniBatch) | `n_clusters` |
| Agglomerative | Yes, or a distance threshold | Depends on linkage | No | Tens of thousands | `n_clusters`, `linkage` |
| DBSCAN | No | Any | Yes | Hundreds of thousands (low dims) | `eps`, `min_samples` |
| HDBSCAN | No | Any, varying density | Yes | Hundreds of thousands (low dims) | `min_cluster_size` |
| Gaussian mixture | Yes | Elliptical | No (soft) | Hundreds of thousands | `n_components`, `covariance_type` |

### Choosing the number of clusters and evaluating

Without labels, use **internal metrics**:

- **Elbow method**: plot inertia against k. Inertia always falls as k grows; look for the "elbow" where gains flatten. Often ambiguous.
- **Silhouette score**: for each point, `a` = mean distance to its own cluster, `b` = mean distance to the nearest other cluster; silhouette = `(b - a) / max(a, b)`. It ranges from -1 to 1: near 1 means well clustered, near 0 means on a border, negative means probably in the wrong cluster. Average over all points and pick the k with the highest value.
- **Davies-Bouldin index** (lower is better) and **Calinski-Harabasz score** (higher is better) are other quick checks.

All of these favour compact, convex clusters, so they can unfairly penalise good DBSCAN results on curved shapes.

When true labels exist (for benchmarking), use **external metrics** that ignore the arbitrary label numbering: **adjusted Rand index (ARI)** and **normalised mutual information (NMI)**, where 1 means perfect agreement and about 0 means random.

```mermaid
flowchart TD
  S["Scaled data"] --> Q1{"Know roughly how many groups?"}
  Q1 -->|yes| Q2{"Round, similar-size groups?"}
  Q2 -->|yes| KM["k-means"]
  Q2 -->|"no, elliptical"| GMM["Gaussian mixture"]
  Q1 -->|no| Q3{"Odd shapes or noise?"}
  Q3 -->|yes| HD["HDBSCAN"]
  Q3 -->|"no, want hierarchy"| AG["Agglomerative + dendrogram"]
```

## Example

Uses scikit-learn 1.8+ and NumPy. Install with `pip install scikit-learn numpy`.

### 1. Simple: k-means by hand, then with scikit-learn

Seeing Lloyd's algorithm run step by step makes k-means stop being magic.

```python
import numpy as np
from sklearn.cluster import KMeans

X = np.array([[1, 1], [1.5, 2], [3, 4], [5, 7], [3.5, 5], [4.5, 5], [3.5, 4.5]])
centroids = X[[0, 3]].copy()          # start: use points 0 and 3 as initial centroids

for step in range(1, 10):
    d = np.linalg.norm(X[:, None, :] - centroids[None, :, :], axis=2)  # (7 points, 2 centroids)
    labels = d.argmin(axis=1)                                          # assign: nearest centroid
    new = np.array([X[labels == k].mean(axis=0) for k in range(2)])    # update: mean of members
    inertia = ((X - new[labels]) ** 2).sum()
    print(f"step {step}: labels={labels}, centroids={new.round(2).tolist()}, inertia={inertia:.2f}")
    if np.allclose(new, centroids):   # centroids stopped moving: converged
        break
    centroids = new

km = KMeans(n_clusters=2, init=X[[0, 3]], n_init=1).fit(X)   # same start, for comparison
print("sklearn:", km.cluster_centers_.round(2).tolist(), f"inertia={km.inertia_:.2f}")
```

Expected output:

```
step 1: labels=[0 0 0 1 1 1 1], centroids=[[1.83, 2.33], [4.12, 5.38]], inertia=12.21
step 2: labels=[0 0 1 1 1 1 1], centroids=[[1.25, 1.5], [3.9, 5.1]], inertia=8.53
step 3: labels=[0 0 1 1 1 1 1], centroids=[[1.25, 1.5], [3.9, 5.1]], inertia=8.53
sklearn: [[1.25, 1.5], [3.9, 5.1]] inertia=8.53
```

In step 1, point `[3, 4]` is closer to the first starting centroid `[1, 1]` than to `[5, 7]`. After the centroids move, it is closer to the second group and switches in step 2, and inertia drops from 12.21 to 8.53. In step 3 nothing changes, so the algorithm stops.

### 2. Typical: choosing k with elbow and silhouette

```python
from sklearn.datasets import make_blobs
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

centres = [[-5, -5], [5, -5], [-5, 5], [5, 5]]              # 4 true, well-separated blobs
X, _ = make_blobs(n_samples=600, centers=centres, cluster_std=1.0, random_state=42)

for k in range(2, 8):
    km = KMeans(n_clusters=k, n_init="auto", random_state=0).fit(X)
    print(f"k={k}  inertia={km.inertia_:8.0f}  silhouette={silhouette_score(X, km.labels_):.3f}")
```

Expected output (approximate, within a few percent; the pattern is what matters):

```
k=2  inertia=   15900  silhouette=0.52
k=3  inertia=    8400  silhouette=0.62
k=4  inertia=    1180  silhouette=0.81
k=5  inertia=    1050  silhouette=0.70
k=6  inertia=     960  silhouette=0.57
k=7  inertia=     860  silhouette=0.45
```

Inertia keeps falling as k grows (more centroids always fit better), but the big drop stops after k=4: that is the elbow. The silhouette peaks at k=4 too. On real data the two signals often disagree or show no clear peak; then you choose by interpretability and stability.

### 3. Real-world: shapes, noise and four algorithms compared

Two crescent-shaped groups plus scattered noise points: a situation that trips up k-means.

```python
import numpy as np
from sklearn.datasets import make_moons
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans, AgglomerativeClustering, DBSCAN, HDBSCAN
from sklearn.metrics import adjusted_rand_score

X, y_true = make_moons(n_samples=500, noise=0.06, random_state=0)
rng = np.random.default_rng(0)
noise = rng.uniform(X.min(0) - 0.5, X.max(0) + 0.5, size=(25, 2))   # 25 random outliers
X = StandardScaler().fit_transform(np.vstack([X, noise]))
y_true = np.concatenate([y_true, np.full(25, -1)])                   # -1 = true noise

models = {
    "k-means (k=2)": KMeans(n_clusters=2, n_init="auto", random_state=0),
    "agglomerative single": AgglomerativeClustering(n_clusters=2, linkage="single"),
    "DBSCAN": DBSCAN(eps=0.3, min_samples=8),
    "HDBSCAN": HDBSCAN(min_cluster_size=20),
}
for name, m in models.items():
    labels = m.fit_predict(X)
    n_clusters = len(set(labels) - {-1})
    print(f"{name:22s} clusters={n_clusters}  noise={np.sum(labels == -1):3d}  "
          f"ARI vs truth={adjusted_rand_score(y_true[:500], labels[:500]):.2f}")
```

Expected output (approximate):

```
k-means (k=2)          clusters=2  noise=  0  ARI vs truth=0.25
agglomerative single   clusters=2  noise=  0  ARI vs truth=0.00
DBSCAN                 clusters=2  noise= 25  ARI vs truth=0.98
HDBSCAN                clusters=2  noise= 30  ARI vs truth=0.97
```

What happened:

- **k-means** cuts the moons with a straight boundary because it only knows "nearest centre", so each cluster contains half of each moon (low ARI).
- **Single linkage** follows chains, so one outlier connected to nothing becomes its own "cluster" and the two moons merge into the other: ARI near 0. Outliers wreck it.
- **DBSCAN and HDBSCAN** follow the dense crescents and label the scattered points as noise. Their exact noise counts depend on `eps` and `min_cluster_size`.

In real projects you rarely have `y_true`; you would plot the clusters (in 2-D or after [[dimensionality-reduction]]), check silhouette or density-based diagnostics, and profile each cluster.

## Pitfalls

- **Not scaling features.** k-means, DBSCAN and agglomerative clustering all use distances. Standardise, or the largest-range column decides the clusters.
- **Using k-means for non-spherical clusters.** Elongated, nested or crescent-shaped groups get chopped up. Try HDBSCAN, DBSCAN or a Gaussian mixture.
- **Picking DBSCAN's eps by guesswork.** Plot the sorted distance to each point's `min_samples`-th neighbour (k-distance plot) and choose `eps` near the bend, or use HDBSCAN.
- **Treating silhouette as ground truth.** It favours convex clusters and can rate a correct crescent clustering poorly. Use several metrics plus visual and domain checks.
- **Running k-means once.** Results depend on initialisation. Fix `random_state` for reproducibility and check stability across seeds (or raise `n_init`).
- **Clustering raw high-dimensional data.** Distances lose meaning with hundreds of features. Reduce with PCA first, or cluster on embeddings.
- **Forgetting that categorical features need care.** Euclidean distance on one-hot columns can behave oddly. Consider Gower distance or k-prototypes (third-party packages) for mixed data.

> **Note:** Clustering always produces clusters, even on random noise. The real test is whether they are stable and whether someone can describe and use them.

## Revision questions

<details>
<summary>Describe the two alternating steps of Lloyd's k-means algorithm and why it always converges.</summary>

Assign each point to its nearest centroid, then move each centroid to the mean of its assigned points. Both steps can only reduce (or keep) inertia, and there are finitely many possible assignments, so it must stop; but it can stop at a local minimum.

</details>

<details>
<summary>What does a silhouette value of -0.2 for a single point mean?</summary>

The point is on average closer to the members of another cluster than to its own, so it is probably assigned to the wrong cluster.

</details>

<details>
<summary>Why can DBSCAN find crescent-shaped clusters while k-means cannot?</summary>

DBSCAN grows clusters by connecting dense neighbourhoods, so a cluster can follow any path of dense points. k-means assigns each point to the nearest centroid, which always produces convex regions separated by straight boundaries.

</details>

<details>
<summary>What would happen if you set DBSCAN's eps far too large? Far too small?</summary>

Too large: neighbourhoods overlap everywhere and almost everything merges into one cluster. Too small: few points have enough neighbours, so most points are labelled noise and you get many tiny clusters.

</details>

<details>
<summary>When would you prefer agglomerative clustering with a dendrogram over k-means?</summary>

When you don't know the number of clusters and want to see structure at several levels (e.g. product categories and sub-categories), when the dataset is small enough (thousands of rows), or when you need a non-Euclidean distance.

</details>

<details>
<summary>Practical task: in example 3, try DBSCAN with eps=0.15 and eps=0.8. Predict the results before running.</summary>

With `eps=0.15` many points fall below the density threshold, so noise jumps and the moons may break into several pieces. With `eps=0.8` neighbourhoods bridge the gap between moons, giving one big cluster and few noise points. Both lower the ARI.

</details>

## Related

- [[unsupervised-learning]]
- [[dimensionality-reduction]]
- [[svm-knn-naive-bayes]]
- [[feature-engineering]]
- [[eda]]
