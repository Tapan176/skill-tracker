---
title: "NumPy arrays and vectorisation"
summary: "What a NumPy ndarray is (one typed block of memory plus shape and strides), dtypes, indexing, slicing views versus copies, boolean masks, axis-wise aggregation, broadcasting rules, and why vectorised code is often 10 to 100 times faster than Python loops."
parent: python-for-data
order: 10
level: beginner
tags: [numpy]
updated: 2026-12-06
sources:
  - https://numpy.org/doc/stable/user/absolute_beginners.html
  - https://numpy.org/doc/stable/user/basics.broadcasting.html
  - https://numpy.org/doc/stable/user/basics.indexing.html
  - https://numpy.org/doc/stable/user/basics.copies.html
  - https://numpy.org/doc/stable/reference/arrays.dtypes.html
  - https://numpy.org/doc/stable/reference/random/generator.html
---

## TL;DR

A NumPy **ndarray** is a grid of numbers that all share one type (**dtype**), stored in one contiguous block of memory. Because of that, NumPy can run an operation over the whole array in compiled C code instead of looping in Python: this is **vectorisation**, and it is often tens to hundreds of times faster. **Broadcasting** lets arrays of different shapes combine without copying (for example subtracting a row of column means from every row). Learn shapes, axes, dtypes, boolean masks, and the difference between a **view** and a **copy**, and most of pandas, scikit-learn and PyTorch will feel familiar.

## Core idea

### Why not just use Python lists?

A Python list holds **references** to separate Python objects scattered in memory. Each number carries type information and a reference count, and every `+` in a loop is dispatched by the interpreter, one element at a time.

An **ndarray** (n-dimensional array) is different:

- All elements have the **same dtype** (for example 64-bit floats), so no per-element type checks are needed.
- The raw numbers sit **contiguously** in one memory buffer, which is friendly to CPU caches and to SIMD instructions (one instruction processing several numbers at once).
- Operations are implemented as compiled loops in C, called **ufuncs** (universal functions, such as `np.add`, `np.exp`, `np.sqrt`).

```mermaid
classDiagram
  class ndarray {
    data : one memory buffer
    dtype : float64
    shape : 3x4
    strides : 32 and 8
    ndim : 2
  }
  class Buffer {
    raw contiguous bytes
  }
  ndarray --> Buffer : points to
```

The **shape** is the size along each dimension: `(3, 4)` means 3 rows and 4 columns. Each dimension is called an **axis**: axis 0 runs down the rows, axis 1 across the columns. The **strides** tell NumPy how many bytes to jump to move one step along each axis (here 32 bytes to the next row, 8 bytes to the next column for 8-byte floats). Reshaping or transposing often only changes shape and strides, not the data, which makes those operations nearly free.

| | Python list | NumPy ndarray |
| --- | --- | --- |
| Element types | Any mix | One dtype for all |
| Memory | Pointers to scattered objects | One contiguous buffer |
| `a + b` | Concatenates lists | Adds element-wise |
| `a * 2` | Repeats the list | Doubles every element |
| Speed of maths | Interpreted, per element | Compiled, whole array |
| Size | Grows with `append` cheaply | Fixed; appending creates a new array |

### dtypes

The **dtype** (data type) fixes how each element is stored.

| dtype | Meaning | Bytes | Notes |
| --- | --- | --- | --- |
| `int64` | Whole numbers | 8 | Default integer on Linux and macOS (and on Windows since NumPy 2.0) |
| `float64` | Double-precision decimals | 8 | Default for decimals; about 15 to 16 significant digits |
| `float32` | Single precision | 4 | Half the memory; standard in deep learning |
| `bool` | True/False | 1 | Result of comparisons; used as masks |
| `<U10` | Unicode string up to 10 characters | 40 | Fixed width; NumPy is not built for text processing |
| `datetime64[D]` | Dates | 8 | Unit in brackets (D = day, s = second, ...) |

NumPy infers a dtype from your data, choosing one type that fits everything. Mixing `1`, `2.5` and `"x"` gives a string array, and maths on it fails. Integers have a fixed range and **overflow** silently wraps around (an `int8` holding 127 plus 1 becomes -128), so pick dtypes deliberately. Missing values are represented by `np.nan`, which only exists for floats.

### Creating arrays

| Function | Creates |
| --- | --- |
| `np.array([1, 2, 3])` | From a Python list (nested lists give 2-D arrays) |
| `np.zeros((3, 4))`, `np.ones(5)`, `np.full((2, 2), 7)` | Filled with a constant |
| `np.arange(0, 10, 2)` | Evenly stepped integers: 0, 2, 4, 6, 8 |
| `np.linspace(0, 1, 5)` | 5 evenly spaced values from 0 to 1 inclusive |
| `np.eye(3)` | 3×3 identity matrix |
| `rng = np.random.default_rng(42)`; `rng.normal(size=(2, 3))` | Random numbers from a seeded generator |

### Indexing, slicing, views and copies

- `a[i]`, `m[i, j]`: single elements (indices start at 0; negative counts from the end).
- `m[1:3, :2]`: **slicing** with `start:stop:step`; the stop is excluded.
- `m[:, 0]`: all rows, first column.
- `m[m > 5]`: **boolean indexing** (a **mask**): keeps elements where the condition is True.
- `m[[0, 2]]`: **fancy indexing** with a list of indices.

A **view** is a new array object that shares the same memory as the original; a **copy** has its own memory.

| Operation | Returns |
| --- | --- |
| Basic slicing `m[1:3]`, `m[:, 0]`, `reshape` (usually), `.T` | View: changing it changes the original |
| Boolean mask `m[m > 5]`, fancy indexing `m[[0, 2]]` | Copy |
| `.copy()` | Always a copy |

Use `np.shares_memory(a, b)` if you are unsure. When you take a slice you intend to modify independently, call `.copy()`.

### Vectorisation and aggregation

**Vectorisation** means expressing a computation as operations on whole arrays rather than writing a Python loop. Instead of `for i in range(n): c[i] = a[i] * b[i]`, write `c = a * b`.

- Element-wise arithmetic: `+ - * / ** %` and comparisons `> == <` all work element by element.
- Ufuncs: `np.exp`, `np.log`, `np.sqrt`, `np.abs`, `np.maximum(a, b)`.
- Conditional logic: `np.where(cond, x, y)` picks from `x` where `cond` is True, else from `y`.
- **Aggregations** (reductions): `sum`, `mean`, `std`, `min`, `max`, `argmax` (position of the maximum). The `axis` argument picks the direction: `axis=0` collapses rows and gives one value per column; `axis=1` gives one value per row.
- Matrix multiplication: `a @ b` ([[linear-algebra]]).

### Broadcasting

**Broadcasting** is how NumPy combines arrays of different shapes. It compares shapes from the **last** dimension backwards. Two dimensions are compatible if they are **equal**, or **one of them is 1** (or missing). A size-1 dimension is virtually stretched to match, without copying data.

```mermaid
flowchart TD
  A["Align shapes from the right"] --> B{"Each pair equal, or one is 1?"}
  B -->|yes| C["Stretch size-1 dims virtually"]
  C --> D["Result shape: max of each pair"]
  B -->|no| E["ValueError: operands could not be broadcast"]
```

| Shape A | Shape B | Result | Typical use |
| --- | --- | --- | --- |
| `(5, 3)` | `()` scalar | `(5, 3)` | `X * 2` |
| `(5, 3)` | `(3,)` | `(5, 3)` | Subtract column means from every row |
| `(5, 3)` | `(5, 1)` | `(5, 3)` | Divide each row by its own total |
| `(5, 1, 3)` | `(1, 5, 3)` | `(5, 5, 3)` | All pairwise differences |
| `(5, 3)` | `(5,)` | Error | Trailing sizes 3 and 5 differ |

The last row is the classic mistake: to apply one value per row, reshape to a column with `v[:, None]` or `v.reshape(-1, 1)`.

### Why loops are slow, and when they are fine

A Python loop pays interpreter overhead on every iteration: fetching the next object, checking types, creating a new Python float for each result. A ufunc pays that overhead once per call and then runs a tight compiled loop. For a million elements the difference is typically 10× to 100× or more.

Loops are still fine for a handful of iterations over big chunks of work (for example, 10 training epochs each doing vectorised maths). When a computation truly cannot be vectorised, tools such as **Numba** (just-in-time compilation of Python loops) or writing the core in a compiled language are the next step ([[python/performance]]).

## Explained simply

Imagine paying 1,000 employees. The "Python list" way is a clerk who walks to each employee's desk, reads their contract, works out their pay with a calculator, writes it down, and walks to the next desk. The "NumPy" way is a spreadsheet where every salary is already in one column in the same format: you type one formula and the whole column updates at once. Same answer, far less walking.

Broadcasting is like giving everyone the same pay rise. You do not write the rise next to every employee; you write it once, and it is applied to each row. If instead every department gets a different rise, you write one number per department (a column of rises) and it is applied across that department's rows. The rule "sizes must match, or one of them must be 1" just says: either give one value per item, or one value for everyone.

A view is like a window onto the same spreadsheet: if you edit a cell through the window, the original spreadsheet changes. A copy is a photocopy: scribble on it and the original is untouched.

## Example

All examples need Python 3.11+ and NumPy 2.x (`pip install numpy`).

### 1. Shapes, dtypes, indexing, masks and views

Create arrays and explore the basic properties and operations.

```python
import numpy as np

a = np.array([1, 2, 3, 4])                    # 1-D array from a list
m = np.arange(12).reshape(3, 4)               # numbers 0..11 arranged as 3 rows x 4 columns

print(a.dtype, a.shape, a.ndim)
print(m)
print(m.shape, m.dtype, m.itemsize, "bytes per item")
print(m[1, 2], m[:, 0], m[-1])                # one element, first column, last row
print(m[m % 2 == 0])                          # boolean mask: only even numbers (a copy)
print(m.sum(), m.sum(axis=0), m.mean(axis=1)) # whole array, per column, per row

f = np.array([1, 2, 3], dtype=np.float32)     # choose the dtype explicitly
print(f / 2, f.dtype)
print(np.array([1, 2.5, "x"]).dtype)          # mixing types forces a common (string) dtype

s = m[0]                                      # basic slicing returns a VIEW, not a copy
s[0] = 99                                     # ...so this also changes m
print(m[0])
```

```text
int64 (4,) 1
[[ 0  1  2  3]
 [ 4  5  6  7]
 [ 8  9 10 11]]
(3, 4) int64 8 bytes per item
6 [0 4 8] [ 8  9 10 11]
[ 0  2  4  6  8 10]
66 [12 15 18 21] [1.5 5.5 9.5]
[0.5 1.  1.5] float32
<U32
[99  1  2  3]
```

`axis=0` summed down the rows to give one total per column; `axis=1` averaged across each row. `<U32` means "Unicode string of up to 32 characters": the numbers were converted to text. The last line shows that editing the slice `s` changed `m` itself.

### 2. Loop versus vectorised code

Compute the total value of a million orders both ways, then apply a conditional discount without a loop.

```python
import time
import numpy as np

rng = np.random.default_rng(0)
prices = rng.uniform(5, 50, size=1_000_000)       # one million prices
qty = rng.integers(1, 10, size=1_000_000)         # quantities 1..9

# 1) Pure Python loop over the elements
t0 = time.perf_counter()
total_loop = 0.0
for p, q in zip(prices, qty):
    total_loop += p * q
t_loop = time.perf_counter() - t0

# 2) Vectorised: one call, the loop runs in compiled C
t0 = time.perf_counter()
total_vec = np.sum(prices * qty)                   # or: prices @ qty
t_vec = time.perf_counter() - t0

print(f"same result: {np.isclose(total_loop, total_vec)}")   # floats: compare with a tolerance
print(f"loop: {t_loop:.3f} s   vectorised: {t_vec:.4f} s   speed-up: {t_loop / t_vec:.0f}x")

# Conditional logic without a loop: 10% discount on orders above 200
order = prices * qty
final = np.where(order > 200, order * 0.9, order)
print(f"discounted orders: {np.count_nonzero(order > 200)}  total after discount: {final.sum():,.0f}")
```

```text
same result: True
loop: 0.229 s   vectorised: 0.0055 s   speed-up: 42x
discounted orders: 249203  total after discount: 130,463,607
```

Timings depend on your machine and vary from run to run; expect a speed-up of roughly 30× to 100× here. The vectorised version is also shorter and harder to get wrong. `np.isclose` is used because adding floats in a different order gives tiny rounding differences.

### 3. Broadcasting: standardise features and compute all pairwise distances

A realistic preprocessing step: scale every feature to mean 0 and standard deviation 1, then find each customer's most similar customer.

```python
import numpy as np

# 5 customers x 3 features: [age, income in k, visits per month]
X = np.array([[25,  40.0,  2],
              [32,  85.0,  5],
              [47, 120.0,  1],
              [51,  60.0,  8],
              [38,  95.0,  4]], dtype=float)

# Broadcasting: (5, 3) - (3,) -> the row of means is stretched over all 5 rows
mu = X.mean(axis=0)
sigma = X.std(axis=0)
Z = (X - mu) / sigma                                 # standardise every column at once
print("means:", mu.round(2))
print(Z.round(2))
print("column means now:", Z.mean(axis=0).round(6), " stds:", Z.std(axis=0).round(6))

# Pairwise distances: (5,1,3) - (1,5,3) broadcasts to (5,5,3), every pair of customers
diff = Z[:, None, :] - Z[None, :, :]                 # None inserts a size-1 axis
D = np.sqrt((diff ** 2).sum(axis=-1))                # sum over features -> (5, 5) distance matrix
print(D.round(2))
nearest = np.argsort(D, axis=1)[:, 1]                # column 0 of each sorted row is the customer itself
print("most similar customer:", nearest)
```

```text
means: [38.6 80.   4. ]
[[-1.43 -1.44 -0.82]
 [-0.69  0.18  0.41]
 [ 0.88  1.44 -1.22]
 [ 1.3  -0.72  1.63]
 [-0.06  0.54  0.  ]]
column means now: [-0.  0.  0.]  stds: [1. 1. 1.]
[[0.   2.16 3.72 3.74 2.54]
 [2.16 0.   2.6  2.51 0.83]
 [3.72 2.6  0.   3.61 1.79]
 [3.74 2.51 3.61 0.   2.47]
 [2.54 0.83 1.79 2.47 0.  ]]
most similar customer: [1 4 4 4 1]
```

Without standardising, income (tens of thousands) would dominate the distance and age would barely count. `-0.` is a tiny negative rounding error displayed as negative zero. This exact pattern (scale, then compute distances) is what k-nearest neighbours and k-means clustering do internally ([[svm-knn-naive-bayes]], [[clustering]]). Note that the `(5, 5, 3)` intermediate grows with the square of the number of rows, so for large data use chunking or `scipy.spatial.distance.cdist`.

## Pitfalls

- **Writing Python loops over array elements.** Look for a whole-array expression, `np.where`, a mask, or an `axis=` aggregation first. Loops are a last resort for element-wise work.
- **Unexpected broadcasting.** Subtracting a `(5,)` array from a `(5, 1)` array silently gives a `(5, 5)` result instead of an error. Print `.shape` after every non-trivial operation while developing.
- **Modifying a view by accident.** Slices share memory, so changing a slice changes the original data. Call `.copy()` when you want independence.
- **Integer overflow and integer division surprises.** Small integer dtypes wrap around silently (`np.int8(127) + np.int8(1)` gives -128, with only a warning for scalars). Use `int64` or `float64` for arithmetic on real-world quantities.
- **Comparing floats with `==`.** `0.1 + 0.2 == 0.3` is False. Use `np.isclose` or `np.allclose`.
- **`nan` poisons aggregations.** `np.mean([1, np.nan])` is `nan`. Use `np.nanmean`, `np.nansum` and friends, or clean missing values first.
- **Growing arrays in a loop with `np.append`.** Each call copies the whole array, making the loop quadratic. Collect into a Python list and convert once, or preallocate with `np.empty(n)`.
- **Using the legacy random API.** `np.random.seed()` and `np.random.rand()` use hidden global state. Prefer `rng = np.random.default_rng(seed)` and pass `rng` around.

> **Note:** Think in shapes and whole arrays. Before writing a loop, ask "what is the shape of my input and of the result I want?" and look for the single NumPy expression that maps one to the other.

## Revision questions

<details>
<summary>Why are NumPy operations so much faster than equivalent Python loops?</summary>

An ndarray stores elements of one dtype contiguously in memory, so NumPy can run a compiled C loop (a ufunc) over the whole buffer without per-element type checks or creating Python objects. A Python loop pays interpreter overhead and object creation for every element.

</details>

<details>
<summary>State the broadcasting rule. Will shapes (4, 3) and (4,) broadcast? What about (4, 3) and (4, 1)?</summary>

Compare shapes from the right; each pair of dimensions must be equal or one of them must be 1 (missing dimensions count as 1). `(4, 3)` with `(4,)` fails because the trailing sizes are 3 and 4. `(4, 3)` with `(4, 1)` works and gives `(4, 3)`: the single column is stretched across the 3 columns.

</details>

<details>
<summary>What is the difference between a view and a copy, and which operations return each?</summary>

A view shares memory with the original array, so changes through it affect the original; a copy has its own memory. Basic slicing, transposing and most reshapes return views; boolean masks, fancy (list) indexing and `.copy()` return copies.

</details>

<details>
<summary>What does axis=0 mean in m.sum(axis=0) for a (3, 4) matrix, and what shape is the result?</summary>

`axis=0` is the row axis; summing along it collapses the rows, giving one total per column. The result has shape `(4,)`.

</details>

<details>
<summary>What would happen if you ran np.array([1, 2, 3]) / 0 and np.array([1, 2, 3]) // 0?</summary>

True division gives `[inf inf inf]` with a `RuntimeWarning` (divide by zero), because floats can represent infinity. Floor division of integers gives `[0 0 0]` with a warning, because integers have no infinity. NumPy warns rather than raising an exception, so check for warnings and `inf` values.

</details>

<details>
<summary>Practical: given an array scores of shape (n_students, n_tests), write vectorised code that gives each student's score as a percentage of their own best test.</summary>

```python
pct = scores / scores.max(axis=1, keepdims=True) * 100
```

`keepdims=True` keeps the row maxima as shape `(n_students, 1)`, so they broadcast across each student's tests.

</details>

## Related

- [[python-for-data]]
- [[pandas-dataframes]]
- [[linear-algebra]]
- [[probability]]
- [[python/performance]]
- [[pytorch]]
