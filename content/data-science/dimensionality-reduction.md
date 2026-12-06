---
title: "Dimensionality reduction"
summary: "Describing data with fewer columns while keeping what matters. PCA finds directions of greatest variance (linear, fast, reusable); t-SNE and UMAP make 2-D neighbourhood maps for looking, not measuring. What each preserves and when to use which."
parent: unsupervised-learning
order: 20
level: intermediate
tags: [ml]
updated: 2026-12-06
sources:
  - https://scikit-learn.org/stable/modules/decomposition.html#pca
  - https://scikit-learn.org/stable/modules/manifold.html#t-sne
  - https://umap-learn.readthedocs.io/en/latest/
  - https://distill.pub/2016/misread-tsne/
  - https://www.statlearning.com/
---

## TL;DR

**Dimensionality reduction** turns data with many columns into data with a few new columns that keep most of the useful information. **PCA** rotates the data onto the directions of greatest variance and keeps the top few: it is linear, fast, deterministic and can transform new data, so it is the default for compression and preprocessing. **t-SNE** and **UMAP** are non-linear methods that build 2-D or 3-D maps where similar points stay close; they are great for visual exploration, but distances between clusters and cluster sizes in their plots are not trustworthy.

## Core idea

### Why reduce dimensions?

A **dimension** here is a feature (column). Datasets with tens to thousands of columns (pixel values, gene expression, sensor readings, text embeddings) cause problems:

- **Visualisation**: humans can only see 2 or 3 dimensions.
- **The curse of dimensionality**: as dimensions grow, data becomes sparse and distances between points become similar, which hurts distance-based methods like k-NN and clustering.
- **Redundancy and noise**: many columns are correlated (height in cm and in inches) or mostly noise.
- **Speed and memory**: fewer columns mean faster training.

There are two broad strategies:

| Strategy | What it does | Examples |
| --- | --- | --- |
| **Feature selection** | Keep a subset of the original columns | Variance threshold, Lasso, mutual information |
| **Feature extraction** | Build new columns as combinations of the old ones | PCA, t-SNE, UMAP, autoencoders |

This page is about feature extraction. Selection is covered in [[feature-engineering]].

### PCA: principal component analysis

**PCA** finds new axes, called **principal components (PCs)**, with three properties:

1. Each PC is a **linear combination** of the original features (a weighted sum).
2. PC1 points in the direction along which the data varies the most; PC2 is the direction of most remaining variance that is **orthogonal** (at right angles, uncorrelated) to PC1; and so on.
3. There are as many PCs as original features, but usually the first few capture most of the variance.

Under the hood, PCA centres the data (subtracts each column's mean) and computes a **singular value decomposition (SVD)**, equivalent to finding the **eigenvectors** of the covariance matrix. Each component's **explained variance ratio** says what fraction of total variance it captures. The weights of the original features in a component are called **loadings**; they tell you what a component "means".

```mermaid
flowchart LR
  X["Data: n rows x p features"] --> S["Standardise columns"]
  S --> C["Centre: subtract means"]
  C --> D["SVD / eigen decomposition"]
  D --> V["Components ranked by variance"]
  V --> K["Keep top k (e.g. 95% variance)"]
  K --> Z["Scores: n rows x k columns"]
  Z -->|"inverse_transform"| R["Approximate reconstruction"]
```

How many components to keep?

- Pick a **variance target**: `PCA(n_components=0.95)` keeps just enough PCs for 95% of the variance.
- Look at a **scree plot** (explained variance per component) for an elbow.
- For a downstream model, treat k as a hyperparameter and tune it with cross-validation.

Important properties:

- PCA is sensitive to **scale**: standardise features unless they are already in the same units (like pixel intensities).
- It only captures **linear** structure. A spiral or a curved surface needs a non-linear method.
- It is **deterministic** (up to sign flips of components) and has a `transform` for new data, so it fits inside a pipeline.
- Variants: `IncrementalPCA` for data that doesn't fit in memory, `TruncatedSVD` for sparse matrices such as TF-IDF text (no centring), `KernelPCA` for some non-linear structure.

### t-SNE: neighbourhood maps for visualisation

**t-SNE** (t-distributed stochastic neighbour embedding) converts distances between points into probabilities of being neighbours, both in the original space and in a 2-D map, and moves the map points until the two sets of probabilities match as well as possible. It uses a heavy-tailed Student-t distribution in the map, which pushes dissimilar points apart and produces well-separated clumps.

- Main knob: **perplexity** (scikit-learn default 30), roughly the effective number of neighbours each point considers. Typical values 5 to 50.
- Preserves **local** structure (who is near whom). Does **not** reliably preserve global structure: the distance between two clusters, cluster sizes and densities in the plot can be misleading.
- Stochastic: different runs give different layouts. Fix `random_state`.
- No `transform` for new data in scikit-learn; you must refit with the new points included.
- Slow on large datasets (scikit-learn uses the Barnes-Hut approximation by default). Running PCA to ~50 dimensions first is common practice.
- Version note: in scikit-learn 1.5 the iteration parameter was renamed from `n_iter` to `max_iter`.

### UMAP: faster, a bit more global

**UMAP** (uniform manifold approximation and projection, the `umap-learn` package) builds a weighted nearest-neighbour graph in the original space and lays out a low-dimensional graph that is as similar as possible.

- Knobs: `n_neighbors` (default 15; larger = more global structure) and `min_dist` (default 0.1; smaller = tighter clumps).
- Usually **faster** than t-SNE on large data and tends to keep more of the **global** arrangement, though still not faithfully.
- Has a `transform` method for new points, so it can be used as a preprocessing step (with care), not just for plots.
- Like t-SNE, it is stochastic and its plots should not be over-interpreted.

### Comparison

| | PCA | t-SNE | UMAP |
| --- | --- | --- | --- |
| Type | Linear | Non-linear | Non-linear |
| Preserves | Global variance structure | Local neighbourhoods | Local, some global |
| Deterministic | Yes (up to sign) | No | No (unless seeded, then slower) |
| Transform new data | Yes | No (scikit-learn) | Yes |
| Speed on 100k rows | Seconds | Minutes or more | About a minute |
| Interpretable axes | Yes, via loadings | No | No |
| Main use | Compression, denoising, preprocessing | 2-D visual exploration | Visual exploration, sometimes preprocessing |
| Package | scikit-learn | scikit-learn, openTSNE | umap-learn |

```mermaid
flowchart TD
  G["Goal?"] -->|"compress / speed up a model"| P["PCA (TruncatedSVD if sparse)"]
  G -->|"look at clusters in 2-D"| V{"Dataset size"}
  V -->|"up to ~50k rows"| T["t-SNE after PCA to 50 dims"]
  V -->|"larger, or need transform"| U["UMAP"]
  G -->|"interpret what drives variation"| L["PCA loadings"]
```

## Explained simply

Imagine photographing a teapot. A 3-D object becomes a 2-D picture, and some information is lost. A good photographer turns the teapot so the picture shows as much as possible: the spout, the handle and the lid all visible. Photographing it from directly above would show only a circle. PCA is the photographer who finds the most informative angle automatically: the angle along which the object is most spread out.

t-SNE and UMAP are more like drawing a subway map of a city. The map keeps who is next to whom (which stations connect), and that is what you need to navigate. But the distances on a subway map are distorted: two stations far apart on the map might be close in reality, and a big blob on the map might be a small neighbourhood. Use the map to see connections, not to measure distances.

## Example

Uses scikit-learn 1.8+ and NumPy. Example 3 optionally uses `pip install umap-learn`.

### 1. Simple: PCA on two correlated measurements

Height and weight are strongly correlated, so most of their variation lies along a single diagonal direction ("overall size").

```python
import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(3)
height = rng.normal(170, 10, 200)                       # cm
weight = 0.9 * height - 85 + rng.normal(0, 4, 200)      # kg, mostly determined by height
X = np.column_stack([height, weight])
print("correlation:", np.corrcoef(X.T)[0, 1].round(3))

Xs = StandardScaler().fit_transform(X)                  # put both on the same scale
pca = PCA().fit(Xs)
print("explained variance ratio:", pca.explained_variance_ratio_.round(3))
print("PC1 loadings (abs):", np.abs(pca.components_[0]).round(3))  # sign of a component is arbitrary

Z = PCA(n_components=1).fit_transform(Xs)               # keep only "overall size"
print("reduced shape:", Z.shape)
```

Expected output:

```
correlation: 0.922
explained variance ratio: [0.961 0.039]
PC1 loadings (abs): [0.707 0.707]
reduced shape: (200, 1)
```

One component keeps 96% of the variance of two columns. With two standardised features, PC1 always has equal-magnitude loadings (0.707 each, i.e. 1/√2): it is "height and weight together". PC2 (the remaining 4%) is "heavier or lighter than expected for your height".

### 2. Typical: compress 64 pixel features with PCA

Each handwritten digit image is 8x8 = 64 pixel intensities.

```python
import numpy as np
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA

X, y = load_digits(return_X_y=True)          # 1797 images x 64 pixels (already same units)
pca = PCA(n_components=0.95).fit(X)          # keep enough components for 95% of variance
print("components kept:", pca.n_components_, "of", X.shape[1])
print("first two PCs explain:", pca.explained_variance_ratio_[:2].round(3))

Z = pca.transform(X)                         # compressed representation
X_back = pca.inverse_transform(Z)            # map back to 64 pixels
err = np.mean((X - X_back) ** 2)
print(f"compressed shape: {Z.shape}, mean squared reconstruction error: {err:.2f}")
```

Expected output (reconstruction error is approximate):

```
components kept: 29 of 64
first two PCs explain: [0.149 0.136]
compressed shape: (1797, 29), mean squared reconstruction error: 0.9
```

Fewer than half the columns retain 95% of the variance, and reconstructed digits are still clearly readable. The pixels were not standardised here because they share the same 0-16 scale; standardising would boost near-constant border pixels that carry almost no information. Note that only 29% of variance lives in the first two PCs, so a 2-D PCA scatter plot of digits will look crowded.

### 3. Real-world: 2-D maps of the digits with PCA, t-SNE and UMAP

Visual maps are judged here with **trustworthiness** (scikit-learn's `trustworthiness`, 1.0 = every point's map neighbours were also its true neighbours) and with how well a simple 5-NN classifier works in the 2-D map.

```python
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE, trustworthiness
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import cross_val_score

X, y = load_digits(return_X_y=True)
X50 = PCA(n_components=50, random_state=0).fit_transform(X)   # common pre-step before t-SNE

maps = {
    "PCA": PCA(n_components=2).fit_transform(X),
    "t-SNE": TSNE(n_components=2, perplexity=30, init="pca", random_state=0).fit_transform(X50),
}
try:
    import umap                                               # pip install umap-learn
    maps["UMAP"] = umap.UMAP(n_neighbors=15, min_dist=0.1, random_state=0).fit_transform(X)
except ImportError:
    print("umap-learn not installed, skipping UMAP")

for name, Z in maps.items():
    tw = trustworthiness(X, Z, n_neighbors=10)
    knn = cross_val_score(KNeighborsClassifier(5), Z, y, cv=5).mean()
    print(f"{name:6s} trustworthiness={tw:.2f}  5-NN accuracy in 2-D={knn:.2f}")
# To look at a map: import matplotlib.pyplot as plt; plt.scatter(Z[:, 0], Z[:, 1], c=y, s=5, cmap="tab10")
```

Expected output (approximate; t-SNE and UMAP layouts change with seeds and versions):

```
PCA    trustworthiness=0.83  5-NN accuracy in 2-D=0.63
t-SNE  trustworthiness=0.99  5-NN accuracy in 2-D=0.97
UMAP   trustworthiness=0.98  5-NN accuracy in 2-D=0.96
```

The linear 2-D PCA map mixes most digits together; t-SNE and UMAP produce ten clean islands, one per digit, without ever being shown the labels. That is their strength. Their weakness is invisible in these numbers: the distance between, say, the "0" island and the "6" island, or the size of each island, does not mean anything reliable. For the classifier you would actually train, use the 29-component PCA from example 2 or the raw pixels, not the 2-D map.

## Pitfalls

- **Skipping standardisation before PCA on mixed units.** A column in millimetres will dominate one in metres. Standardise unless all features share a unit and scale that matters (like pixels).
- **Reading t-SNE or UMAP cluster sizes and gaps as real.** Both methods distort density and global distances. Use them to generate hypotheses, then check clusters on the original or PCA data.
- **Judging t-SNE from one perplexity.** Different perplexities can tell different stories. Try a few values (for example 5, 30, 50) and several seeds before concluding anything.
- **Fitting PCA on the whole dataset before a train/test split.** That leaks test information into the components. Put `PCA` inside the `Pipeline` with the model.
- **Assuming PCA components mean something obvious.** Look at the loadings; a component can mix many features in non-intuitive ways, and signs are arbitrary.
- **Using t-SNE output as features for a model.** scikit-learn's t-SNE cannot transform new data and its coordinates are unstable between runs. Use PCA (or UMAP with care) for preprocessing.
- **Expecting PCA to unfold curved structure.** For data on a curved manifold (a "Swiss roll"), linear PCA squashes it. Use UMAP, Isomap or kernel PCA if the goal is to unfold.

> **Note:** PCA is for compression and preprocessing; t-SNE and UMAP are for looking. Never measure distances or sizes on a t-SNE or UMAP plot.

## Revision questions

<details>
<summary>What does the first principal component represent, and how is the second one constrained?</summary>

PC1 is the direction (linear combination of features) along which the centred data has the largest variance. PC2 is the direction of largest remaining variance that is orthogonal to PC1, and so on for later components.

</details>

<details>
<summary>Why should you usually standardise before PCA?</summary>

PCA maximises variance, and variance depends on units. Without scaling, a feature with a large numeric range dominates the first components regardless of how informative it is.

</details>

<details>
<summary>Two clusters are far apart in a t-SNE plot. Can you conclude they are very different in the original space?</summary>

No. t-SNE preserves local neighbourhoods, not global distances, so the gap between clusters (and their sizes) can be misleading. Check distances in the original or PCA space.

</details>

<details>
<summary>What would happen if you ran PCA(n_components=0.95) on data where all 100 features are independent random noise of equal variance?</summary>

Every component would explain about 1% of the variance, so PCA would need about 95 components to reach 95%. There is no low-dimensional structure to find, and the reduction is nearly useless.

</details>

<details>
<summary>When would you choose UMAP over t-SNE?</summary>

For large datasets (it is faster), when you want somewhat better preservation of global layout, or when you need to project new points with `transform`. t-SNE remains a fine choice for small to medium datasets purely for visualisation.

</details>

<details>
<summary>Practical task: in example 2, find how many components are needed for 80% and 99% of variance.</summary>

```python
import numpy as np
cum = np.cumsum(PCA().fit(X).explained_variance_ratio_)
print(np.argmax(cum >= 0.80) + 1, np.argmax(cum >= 0.99) + 1)
```

Expect roughly a dozen components for 80% and around 40 for 99%: the last few percent of variance needs many more components, a typical diminishing-returns curve.

</details>

## Related

- [[unsupervised-learning]]
- [[clustering]]
- [[linear-algebra]]
- [[feature-engineering]]
- [[data-visualization]]
- [[svm-knn-naive-bayes]]
