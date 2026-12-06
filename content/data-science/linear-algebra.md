---
title: "Linear algebra essentials"
summary: "Vectors, matrices, the dot product, matrix multiplication and shapes, solving linear systems, and eigenvectors, with NumPy code for each, and why so much of machine learning is linear algebra underneath."
parent: math-for-data-science
order: 10
level: intermediate
tags: [math]
updated: 2026-12-06
sources:
  - https://numpy.org/doc/stable/reference/routines.linalg.html
  - https://mml-book.github.io/
  - https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/
  - https://www.3blue1brown.com/topics/linear-algebra
---

## TL;DR

Linear algebra is the maths of lists of numbers (**vectors**) and grids of numbers (**matrices**). A dataset is a matrix, a model's weights are a vector, and a prediction is a matrix times a vector. The **dot product** measures how much two vectors point the same way, **matrix multiplication** applies a transformation to many vectors at once, solving **linear systems** fits models like linear regression, and **eigenvectors** find the directions along which data varies most (the basis of PCA). In code it is all NumPy's `@` operator and `np.linalg`.

## Core idea

### Vectors

A **vector** is an ordered list of numbers, for example `v = [3, 2, 0]`. Two views are both useful:

- **As data**: one observation's features. A house might be `[size, bedrooms, age]`.
- **As an arrow**: a point in space, with a direction and a length. `[3, 2]` is an arrow from the origin to x=3, y=2.

The number of entries is the vector's **dimension**. A word embedding in a language model may have 1,024 or more dimensions; the maths is the same as for 2.

Basic operations work **element-wise** (entry by entry):

- Addition: `[1, 2] + [3, 4] = [4, 6]` (placing arrows head to tail).
- **Scalar multiplication**: `2 * [1, 2] = [2, 4]` (stretching the arrow).
- **Norm** (length): `||v|| = sqrt(v1² + v2² + ...)`. This is the **L2 norm** or Euclidean length. The **L1 norm** is the sum of absolute values, used in lasso regression.

### The dot product

The **dot product** of two vectors of the same dimension multiplies matching entries and adds them up:

`a · b = a1*b1 + a2*b2 + ... + an*bn`

It is the single most important operation in ML. Two ways to read it:

1. **Weighted sum**: if `x` is features and `w` is weights, `w · x` is a linear model's prediction (before adding a bias).
2. **Similarity**: `a · b = ||a|| ||b|| cos(θ)`, where `θ` is the angle between the arrows. Dividing by the lengths gives the **cosine similarity**, between -1 (opposite) and 1 (same direction). Search engines and RAG systems rank documents by the cosine similarity of their embeddings.

If `a · b = 0`, the vectors are **orthogonal** (at right angles): they share no direction.

### Matrices and shapes

A **matrix** is a rectangular grid with `m` rows and `n` columns; its **shape** is `(m, n)`. In data science a dataset `X` has shape `(n_samples, n_features)`: each row is an observation vector, each column a feature.

The **transpose** `Xᵀ` (NumPy `X.T`) swaps rows and columns, turning shape `(m, n)` into `(n, m)`.

Special matrices worth knowing:

| Matrix | Property | Why it matters |
| --- | --- | --- |
| **Square** | Same number of rows and columns | Only square matrices have inverses and eigenvalues |
| **Identity** `I` | 1 on the diagonal, 0 elsewhere | `I @ x = x`, the "do nothing" transformation |
| **Diagonal** | Non-zero only on the diagonal | Scales each axis independently |
| **Symmetric** | Equal to its transpose | Covariance matrices are symmetric, so their eigenvectors are orthogonal |
| **Inverse** `A⁻¹` | `A⁻¹ @ A = I` | "Undoes" `A`; exists only if `A` is not singular |

### Matrix multiplication

To compute `C = A @ B`, each entry `C[i, j]` is the dot product of row `i` of `A` with column `j` of `B`. That is only possible when the inner dimensions match:

`(m, k) @ (k, n) -> (m, n)`

```mermaid
flowchart LR
  A["A: shape (m, k)"] --> M["A @ B"]
  B["B: shape (k, n)"] --> M
  M --> C["C: shape (m, n)"]
  K["inner sizes k must match"] -.-> M
```

Key facts:

- It is **not commutative**: `A @ B` is usually different from `B @ A`, and one of them may not even be defined.
- It **is associative**: `(A @ B) @ C = A @ (B @ C)`, which lets you choose the cheaper order.
- A matrix times a vector is a **linear transformation**: it can rotate, stretch, shear or project the vector. A neural network layer is exactly `activation(W @ x + b)`: a linear transformation followed by a non-linear function.

In NumPy, `@` means matrix multiplication and `*` means element-wise multiplication. Confusing the two is the classic beginner bug.

### Solving linear systems and linear regression

A **system of linear equations** such as `2a + b = 5`, `a - b = 1` can be written `A @ x = y`. If `A` is square and **invertible** (not **singular**), there is exactly one solution, and `np.linalg.solve(A, y)` finds it.

Linear regression has more equations (rows) than unknowns (weights), so there is usually no exact solution. Instead we want the `w` that minimises the squared error `||Xw - y||²`. Setting the derivative to zero gives the **normal equations**:

`(XᵀX) w = Xᵀy`

In practice use `np.linalg.lstsq`, which is more numerically stable than forming `XᵀX`. If two features are almost identical (**multicollinearity**), `XᵀX` is close to singular and the weights become huge and unstable; regularisation (ridge regression) fixes this by adding a small value to the diagonal.

The **rank** of a matrix is the number of linearly independent columns: columns that cannot be built as weighted sums of the others. A dataset with a duplicated column has lower rank than its number of columns.

### Eigenvectors and eigenvalues

For a square matrix `A`, an **eigenvector** `v` is a direction that `A` only stretches, never turns:

`A @ v = λ v`

The stretch factor `λ` (lambda) is the **eigenvalue**. For a **covariance matrix** (a symmetric matrix describing how features vary together, see [[descriptive-statistics]]), the eigenvectors are the directions in which the data spreads, and the eigenvalues are how much variance lies along each. The eigenvector with the largest eigenvalue is the first **principal component**. This is exactly how **PCA** reduces many correlated features to a few ([[dimensionality-reduction]]).

A closely related tool, the **singular value decomposition (SVD)**, factors any matrix (not just square ones) as `U Σ Vᵀ`. Libraries usually compute PCA with SVD because it is more stable.

### Where linear algebra shows up in ML

```mermaid
flowchart TD
  LA[Linear algebra] --> R["Linear regression: solve for w"]
  LA --> N["Neural layers: W @ x + b"]
  LA --> S["Similarity search: cosine of embeddings"]
  LA --> P["PCA: eigenvectors of covariance"]
  LA --> G["GPUs: fast matrix multiply"]
```

GPUs are valuable for deep learning precisely because they multiply large matrices extremely fast.

## Explained simply

Picture a shopping list as a vector: `[3 apples, 2 loaves, 0 cakes]`. A price list is another vector: `[0.50, 2.00, 4.00]`. The total bill is the dot product: `3*0.50 + 2*2.00 + 0*4.00 = 5.50`. Multiply matching items, add them up.

Now imagine a hundred customers. Stack their shopping lists as rows of a table: that is a matrix. Multiplying the table by the price vector gives a hundred bills in one operation. That is all a linear model's prediction step is.

Now imagine three shops, each with its own price list. Put the three price lists side by side as columns of a second matrix. Multiplying customers (100 × 3 items) by prices (3 items × 3 shops) gives a 100 × 3 table of what every customer would pay in every shop. The "3 items" in the middle must match: you cannot price a list of 3 items with a price list for 4.

Eigenvectors are easiest to imagine with a cloud of data points shaped like a rugby ball. The longest axis of the ball is the first eigenvector of its covariance matrix: the direction in which points differ most. If you could keep only one number per point, its position along that axis would lose the least information.

## Example

All examples need Python 3.11+ and NumPy 2.x (`pip install numpy`).

### 1. Dot product, norm and cosine similarity

Three tiny "documents" are represented by how often they use the words `data`, `model` and `cake`. Cosine similarity tells us which documents are about the same thing.

```python
import numpy as np

# Word counts for [data, model, cake]
doc_a = np.array([3.0, 2.0, 0.0])
doc_b = np.array([4.0, 3.0, 0.0])
doc_c = np.array([0.0, 1.0, 5.0])

def cosine(u, v):
    return u @ v / (np.linalg.norm(u) * np.linalg.norm(v))   # dot product divided by both lengths

print("a.b =", doc_a @ doc_b)                      # 3*4 + 2*3 + 0*0
print("|a| =", round(np.linalg.norm(doc_a), 3))   # sqrt(9 + 4 + 0)
print("cos(a, b) =", round(cosine(doc_a, doc_b), 3))
print("cos(a, c) =", round(cosine(doc_a, doc_c), 3))
```

```text
a.b = 18.0
|a| = 3.606
cos(a, b) = 0.998
cos(a, c) = 0.109
```

Documents a and b point in almost the same direction (both about data and models); c is about cake. Embedding search does exactly this with vectors of hundreds of dimensions.

### 2. Shapes and solving a linear regression

Fit `price = w0 + w1*size + w2*age` to four houses by solving the normal equations, then confirm with the more robust `lstsq`.

```python
import numpy as np

# 4 houses x 2 features: [size in 100 m^2, age in decades]
X = np.array([[1.0, 1.0],
              [1.5, 0.5],
              [2.0, 3.0],
              [2.5, 2.0]])
y = np.array([300.0, 400.0, 420.0, 550.0])   # price in thousand euros

Xb = np.column_stack([np.ones(len(X)), X])    # prepend a column of ones for the intercept w0
print("shapes:", X.shape, Xb.shape, (Xb.T @ Xb).shape)   # (4,3).T @ (4,3) -> (3,3)

# Normal equations: (X^T X) w = X^T y. Use solve; never compute the inverse explicitly.
w = np.linalg.solve(Xb.T @ Xb, Xb.T @ y)
print("w =", w.round(2))
print("fitted =", (Xb @ w).round(1))          # (4,3) @ (3,) -> (4,)

# Least squares directly on X: same answer, better numerical behaviour
w2, *_ = np.linalg.lstsq(Xb, y, rcond=None)
print(np.allclose(w, w2))
```

```text
shapes: (4, 2) (4, 3) (3, 3)
w = [138.97 187.13 -30.11]
fitted = [296.  404.6 422.9 546.6]
True
```

Each extra 100 m² adds about 187k and each decade of age removes about 30k. Notice how writing shapes in comments catches mistakes before they happen.

### 3. Eigenvectors of a covariance matrix (PCA by hand)

Generate two strongly correlated features, compute their covariance matrix, and find the direction of greatest spread.

```python
import numpy as np

rng = np.random.default_rng(0)
# 200 points stretched along the diagonal direction (1, 1)
t = rng.normal(size=200)
data = np.column_stack([t + 0.3 * rng.normal(size=200),
                        t + 0.3 * rng.normal(size=200)])

centered = data - data.mean(axis=0)            # subtract each column's mean
cov = centered.T @ centered / (len(data) - 1)  # (2,200) @ (200,2) -> 2x2 covariance matrix
vals, vecs = np.linalg.eigh(cov)               # eigh is for symmetric matrices; ascending order

print("covariance:\n", cov.round(2))
print("eigenvalues:", vals.round(3))
print("top eigenvector:", vecs[:, -1].round(3))  # eigenvectors are the COLUMNS of vecs
print("share of variance on top direction:", round(vals[-1] / vals.sum(), 3))
```

```text
covariance:
 [[0.99 0.93]
 [0.93 1.05]]
eigenvalues: [0.087 1.952]
top eigenvector: [0.694 0.72 ]
share of variance on top direction: 0.957
```

The top eigenvector is close to `[0.707, 0.707]`, the diagonal, and it carries 95.7% of the variance. Projecting the data onto it (`centered @ vecs[:, -1]`) would compress two features into one while keeping almost all the information. The sign of an eigenvector is arbitrary, so on another machine you might see `[-0.694, -0.72]`: same direction, flipped arrow.

## Pitfalls

- **Using `*` when you meant `@`.** `A * B` multiplies element by element (and broadcasts), `A @ B` is matrix multiplication. Both may run without error and give different answers. Write the expected output shape in a comment and check it.
- **Ignoring shapes of 1-D arrays.** NumPy's 1-D arrays of shape `(n,)` are neither rows nor columns; `v.T` does nothing to them. When you need a column, use `v.reshape(-1, 1)` or `v[:, None]`.
- **Computing the inverse to solve a system.** `np.linalg.inv(A) @ y` is slower and less accurate than `np.linalg.solve(A, y)`, and for regression `lstsq` is better still.
- **Near-singular matrices from correlated features.** If two columns are almost copies, `XᵀX` is nearly singular and coefficients explode. Check the **condition number** (`np.linalg.cond`), drop or combine features, or use ridge regularisation.
- **Assuming `A @ B == B @ A`.** Matrix multiplication order matters; transformations applied in a different order give a different result.
- **Reading eigenvectors from rows.** `np.linalg.eig` and `eigh` return eigenvectors as **columns** of the matrix. Also, `eigh` sorts eigenvalues in ascending order while `eig` does not sort at all.
- **Forgetting to centre data before PCA.** The covariance and PCA directions assume each feature has mean zero; without centring, the first component mostly points at the mean.

> **Note:** Before any matrix operation, say the shapes out loud: `(n, d) @ (d, k) -> (n, k)`. Most linear algebra bugs in data science are shape bugs.

## Revision questions

<details>
<summary>What does the dot product of two vectors measure, and how do you turn it into cosine similarity?</summary>

It is the sum of element-wise products, and equals `||a|| ||b|| cos(θ)`. It measures both alignment and size. Dividing by the two norms removes the size and leaves `cos(θ)`, the cosine similarity, from -1 (opposite) to 1 (same direction).

</details>

<details>
<summary>A has shape (32, 128) and B has shape (128, 10). What is the shape of A @ B, and is B @ A defined?</summary>

`A @ B` has shape `(32, 10)` because the inner dimensions (128) match. `B @ A` would need `(128, 10) @ (32, 128)`; the inner sizes 10 and 32 do not match, so it is not defined.

</details>

<details>
<summary>Why prefer np.linalg.solve or lstsq over computing an explicit inverse?</summary>

Computing the inverse does more work than needed and amplifies rounding errors, especially for nearly singular matrices. `solve` uses a factorisation to solve the system directly, and `lstsq` handles non-square and rank-deficient problems, so both are faster and more accurate.

</details>

<details>
<summary>What is an eigenvector of a covariance matrix telling you about the data?</summary>

It is a direction along which the data varies independently of the other eigen-directions; its eigenvalue is the variance along that direction. The eigenvector with the largest eigenvalue is the first principal component, the single direction that captures the most spread.

</details>

<details>
<summary>What would happen in Example 2 if you added a fifth column that is exactly 2 times the size column?</summary>

The columns would be linearly dependent, so the matrix rank would stay 3 while there are 4 columns, and `XᵀX` would be singular. `np.linalg.solve` would raise a `LinAlgError` (or give enormous unstable numbers if rounding hides the exact singularity), while `lstsq` would still return the minimum-norm solution.

</details>

<details>
<summary>Practical: write one NumPy line that computes the cosine similarity between every pair of rows of a matrix E of shape (n, d).</summary>

Normalise rows, then multiply by the transpose:

```python
En = E / np.linalg.norm(E, axis=1, keepdims=True)
sims = En @ En.T   # shape (n, n); diagonal is 1
```

</details>

## Related

- [[math-for-data-science]]
- [[calculus-for-ml]]
- [[numpy-arrays]]
- [[linear-regression]]
- [[dimensionality-reduction]]
- [[neural-network-basics]]
