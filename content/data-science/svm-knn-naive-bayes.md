---
title: "SVM, k-NN and Naive Bayes"
summary: "Three classic classifiers with very different ideas: k-NN copies its nearest neighbours, SVMs draw the widest possible boundary (and bend it with kernels), and Naive Bayes multiplies simple probabilities. Covers distance metrics, scaling, kernels, C and gamma, and text classification."
parent: supervised-learning
order: 30
level: intermediate
tags: [ml]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/neighbors.html
  - https://scikit-learn.org/stable/modules/svm.html
  - https://scikit-learn.org/stable/modules/naive_bayes.html
  - https://scikit-learn.org/stable/auto_examples/svm/plot_rbf_parameters.html
  - https://www.statlearning.com/
---

## TL;DR

**k-nearest neighbours (k-NN)** classifies a new point by a vote among the k most similar training points, so it depends entirely on how you measure distance and on feature scaling. A **support vector machine (SVM)** finds the boundary with the widest margin between classes, and the **kernel trick** lets it draw curved boundaries cheaply. **Naive Bayes** applies Bayes' rule while assuming features are independent given the class; the assumption is usually wrong, yet the model is fast and very good for text. All three are worth knowing as baselines and as building blocks for intuition.

## Explained simply

### The problem, before any jargon

A **classifier** is a program that looks at an example (a customer, an email, a photo) and puts it into a category: "will buy" or "won't buy", "spam" or "normal". It learns how to do this from **training data**: past examples whose correct category, the **label**, is already known.

There are many ways to turn past examples into a rule. This topic covers three classic ones with completely different ideas. **k-nearest neighbours** copies what similar past examples did. A **support vector machine** draws the safest possible dividing line between the categories. **Naive Bayes** adds up simple probability clues. Knowing the idea behind each one tells you when it will work, when it will fail, and which settings matter.

### The picture to keep in your head

Imagine a map of a region where every past customer is a house. Two numbers place each house on the map; these numbers are the **features** (say age and income). Houses of buyers are painted blue and non-buyers red.

- **k-NN** (k-nearest neighbours) handles a newcomer by asking the k closest houses on the map and going with the majority colour. Nothing is learned in advance; the map itself is the model. "Closest" is measured by a **distance**, usually the straight-line (**Euclidean**) distance.
- An **SVM** (support vector machine) builds a road between the blue village and the red village, as wide as possible without running over any house. The road's centre line is the **decision boundary**, and its width is the **margin**. Only the houses touching the road's edges decide where it goes; they are the **support vectors**. When the villages are tangled together, the SVM imagines lifting one village into a third dimension so a flat sheet can slide between them. That shortcut is the **kernel trick**.
- **Naive Bayes** ignores the map and acts like a detective with a list of clues. For each clue separately it asks "how much more common is this clue among buyers than non-buyers?", then multiplies all those answers together with how common each category is to begin with. It is **naive** because it treats every clue as independent, even when clues tend to come in pairs.

### Step by step: why k-NN needs scaling

Six past customers, given as (age in years, income in dollars) and whether they bought the premium plan:

| # | Age | Income | Bought? |
| --- | --- | --- | --- |
| 0 | 25 | 40,000 | no |
| 1 | 30 | 42,000 | no |
| 2 | 35 | 41,000 | no |
| 3 | 50 | 80,000 | yes |
| 4 | 55 | 82,000 | yes |
| 5 | 60 | 79,000 | yes |

The newcomer is 57 years old with an income of 47,000. Use k = 3.

1. **Raw distances.** Distance to customer 1 is sqrt((57 - 30)² + (47,000 - 42,000)²). The age part is 27² = 729; the income part is 5,000² = 25,000,000. Age barely registers. The distances come out at roughly 7,000, 5,000, 6,000, 33,000, 35,000, 32,000.
2. The three nearest are customers 1, 2 and 0, all "no". Prediction: **no**. The age of 57, close to the buyers, was ignored because dollars are bigger numbers than years.
3. **Standardise** each feature: subtract its average and divide by its spread (standard deviation). Age has mean 42.5 and spread about 13.15; income has mean about 60,667 and spread about 19,695. Now one unit means "one typical spread" for both features.
4. The newcomer becomes about (1.10, -0.69): older than average, poorer than average.
5. New distances: customer 5 is 1.64, customer 2 is 1.70, customer 3 is 1.76, the rest are further.
6. Votes: yes, no, yes. Prediction: **yes**.

Same data, same k, opposite answer. Neither answer is automatically right, but only the scaled one uses both features as intended. The same applies to SVMs, which also measure distances.

### The settings that matter

- **k in k-NN.** k = 1 copies every noisy point; a very large k blurs everything into the most common class. Choose it by **cross-validation** (testing on held-out slices of the training data). With hundreds of raw features, all points end up roughly equally far apart, so "nearest" stops meaning much; this is the **curse of dimensionality**.
- **C in an SVM.** Real villages overlap, so a few houses are allowed on the road or the wrong side, at a cost. A large C makes those mistakes expensive, so the road narrows to fit the training data tightly (risk of **overfitting**, memorising noise). A small C allows a wider, more tolerant road.
- **The kernel and gamma.** A `linear` kernel gives a straight road. The default `rbf` kernel allows smooth curved boundaries; its **gamma** sets how far each house's influence reaches. High gamma gives wiggly boundaries that overfit; low gamma gives smooth, almost straight ones. Tune C and gamma together on values like 0.01, 0.1, 1, 10, 100. On two interleaving half-moon shapes, the topic's example gets about 85% accuracy with a straight boundary and about 93% with RBF.
- **Smoothing in Naive Bayes.** If the word "lunch" never appeared in a spam email during training, its spam probability would be zero, and one zero multiplied in vetoes the whole category. **Laplace smoothing** (`alpha=1.0`) adds a small pretend count to every word to prevent that.

### Naive Bayes on an email, in words

Train on three spam emails ("win a free prize now", and similar) and three normal ones ("meeting moved to monday", and similar). For "free lunch with the team", the word "free" is a strong spam clue, but "lunch", "with", "the" and "team" all point to normal mail. Multiplying the clues gives about 18% spam, so it is classified as normal. Its probabilities tend to be too extreme, because the clues are not really independent, but its decisions are often good and it trains in a single pass over the data.

### When you will meet this

- **k-NN**: small, low-dimensional data, or "find similar items" over embeddings. Always scale first.
- **SVM**: medium-size data with many features, such as text or genomics. Kernel SVMs become impractical beyond tens of thousands of rows; switch to a linear SVM.
- **Naive Bayes**: text classification and spam filtering, very large or streaming data, and as a quick baseline to beat.
- A model's predictions change completely after you rescale a feature: it is distance-based, so put the scaler inside the pipeline.
- Need trustworthy probabilities from an SVM or Naive Bayes: calibrate them separately.

## Core idea

### k-nearest neighbours: "you are like your neighbours"

k-NN is an **instance-based** (or **lazy**) learner: training just stores the data. To predict for a new point:

1. Compute its **distance** to every training point.
2. Take the **k** closest ones (its **neighbours**).
3. Classification: majority vote of their labels. Regression: average of their targets. Optionally weight closer neighbours more (`weights="distance"`).

**Distance metrics** decide what "close" means:

| Metric | Formula idea | Good for |
| --- | --- | --- |
| **Euclidean** (L2) | Straight-line distance: `sqrt(sum((a-b)²))` | Continuous, scaled features (default) |
| **Manhattan** (L1) | Sum of absolute differences, like city blocks | Robust to single large differences |
| **Minkowski** | Generalises both via a power `p` (p=1 Manhattan, p=2 Euclidean) | scikit-learn's default metric with p=2 |
| **Cosine** | Angle between vectors, ignores length | Text and embedding vectors |
| **Hamming** | Fraction of positions that differ | Binary or categorical codes |

Choosing **k**: small k (1 to 3) follows every noisy point (high variance); large k smooths too much (high bias). Pick k with cross-validation; odd k avoids ties in binary problems.

Two big caveats:

- **Scaling is mandatory.** A feature measured in dollars (range 40,000) completely drowns one measured in years (range 40) in a Euclidean distance. Standardise first.
- **The curse of dimensionality.** In high dimensions (hundreds of features), all points become roughly equally far apart, so "nearest" stops meaning much. k-NN works best with a modest number of informative features, or on dense embeddings.

Prediction cost grows with the training set size, because every query compares against stored points. Tree indexes (KD-tree, ball tree) help in low dimensions; for millions of vectors people use approximate nearest-neighbour libraries.

### Support vector machines: the widest street

For two classes that can be separated by a straight line (a **hyperplane** in more dimensions), many lines work. An SVM picks the one with the largest **margin**: the distance from the boundary to the closest points of each class. Those closest points are the **support vectors**; they alone define the boundary, and moving any other point does not change it.

```mermaid
flowchart LR
  A["Training points"] --> B["Find hyperplane with max margin"]
  B --> C["Support vectors: points on or inside the margin"]
  C --> D["Decision function: sign of w·x + b"]
  A --> K{"Linearly separable?"}
  K -->|no| E["Kernel: implicit map to higher dimension"]
  E --> B
```

Real data overlaps, so SVMs use a **soft margin**: some points may sit inside the margin or on the wrong side, at a cost. The hyperparameter **C** sets that cost:

- **Large C**: misclassifications are expensive, so the margin narrows to fit the training data closely (risk of overfitting).
- **Small C**: a wider, more tolerant margin (more regularisation).

**The kernel trick.** Some data is not linearly separable in its original space (think of one class forming a ring around the other). If you map points into a higher-dimensional space (for example add `x² + y²` as a third feature), a flat plane can separate them. A **kernel** computes similarities as if the points were mapped, without ever building the big feature vectors.

| Kernel | Shape of boundary | Key hyperparameters |
| --- | --- | --- |
| `linear` | Straight hyperplane | C |
| `rbf` (Gaussian, the default) | Smooth, flexible blobs | C, **gamma** |
| `poly` | Polynomial curves | C, degree, coef0 |
| `sigmoid` | Rarely used | C, gamma, coef0 |

**gamma** controls how far one training point's influence reaches in the RBF kernel. High gamma: each point influences only a tiny area, giving wiggly boundaries that overfit. Low gamma: smooth, almost linear boundaries. The default `gamma="scale"` uses `1 / (n_features * X.var())`. Always tune C and gamma together, on a log grid.

Practical notes:

- Scale features (SVMs are distance-based just like k-NN).
- `SVC` training time grows somewhere between quadratically and cubically with the number of rows, so it becomes impractical beyond tens of thousands of samples. For large data use `LinearSVC` or `SGDClassifier(loss="hinge")`, or approximate the kernel (`Nystroem`).
- SVMs output decision scores, not probabilities. `probability=True` adds an internal cross-validated calibration step that is slow and can disagree with `predict`; prefer `CalibratedClassifierCV` if you need probabilities.
- For regression there is `SVR`, which fits a tube of width epsilon around the data.

### Naive Bayes: probabilities with a shortcut

**Bayes' rule** says:

```
P(class | features) = P(features | class) * P(class) / P(features)
```

- **Prior** `P(class)`: how common the class is overall.
- **Likelihood** `P(features | class)`: how typical these features are for that class.
- **Posterior** `P(class | features)`: what we want.

Estimating `P(features | class)` for all combinations of features is impossible with realistic data. The **naive** assumption is that features are **conditionally independent** given the class, so the likelihood becomes a simple product of one-feature probabilities: `P(x1|c) * P(x2|c) * ...`. In practice the computer adds log-probabilities to avoid multiplying many tiny numbers.

| Variant | Feature type | Typical use |
| --- | --- | --- |
| `GaussianNB` | Continuous, assumes a normal distribution per class | Quick baseline on numeric data |
| `MultinomialNB` | Counts (word counts, TF-IDF) | Text classification, spam filtering |
| `BernoulliNB` | Binary present/absent | Short texts, binary features |
| `ComplementNB` | Counts, imbalanced classes | Text with skewed classes |
| `CategoricalNB` | Categorical codes | Categorical tabular data |

**Laplace smoothing** (`alpha=1.0`) adds a pseudo-count to every word so a word never seen with a class does not make its probability exactly zero (which would veto the whole class).

The independence assumption is rarely true ("free" and "prize" co-occur in spam), so Naive Bayes probabilities are often too extreme and poorly **calibrated**. Its *rankings* and class decisions, however, are often surprisingly good, and it trains in one pass over the data.

### Choosing between them

| | k-NN | SVM | Naive Bayes |
| --- | --- | --- | --- |
| Training cost | None (stores data) | High for kernel SVMs on big data | Very low |
| Prediction cost | High (search neighbours) | Depends on number of support vectors | Very low |
| Needs scaling | Yes | Yes | No |
| Handles non-linearity | Yes, naturally | Yes, via kernels | Limited |
| Probabilities | Vote shares | Not native | Native but often miscalibrated |
| Sweet spot | Small, low-dimensional data; recommendation by similarity | Medium-size, high-dimensional data (text, genomics) | Text, very large or streaming data, quick baselines |

## Example

Uses scikit-learn 1.8+ and NumPy. Install with `pip install scikit-learn numpy`.

### 1. Simple: k-NN and why scaling changes the answer

```python
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# age (years), income (dollars) -> bought premium plan?
X = np.array([[25, 40000], [30, 42000], [35, 41000],
              [50, 80000], [55, 82000], [60, 79000]])
y = np.array(["no", "no", "no", "yes", "yes", "yes"])
new = np.array([[57, 47000]])              # an older customer with modest income

raw = KNeighborsClassifier(n_neighbors=3).fit(X, y)
dist, idx = raw.kneighbors(new)
print("unscaled neighbours:", idx[0], "->", raw.predict(new))   # distance dominated by income

scaled = make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=3)).fit(X, y)
dist, idx = scaled[-1].kneighbors(scaled[0].transform(new))
print("scaled neighbours:  ", idx[0], "->", scaled.predict(new))
print("scaled distances:   ", dist[0].round(2))
```

Expected output:

```
unscaled neighbours: [1 2 0] -> ['no']
scaled neighbours:   [5 2 3] -> ['yes']
scaled distances:    [1.64 1.7  1.76]
```

Without scaling, a 5,000-dollar income gap outweighs a 30-year age gap, so the three young customers are "nearest". After standardising, age counts equally and the prediction flips. Neither is automatically "right", but only the scaled version uses both features as intended.

### 2. Typical: linear vs RBF SVM, tuning C and gamma

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

X, y = make_moons(n_samples=600, noise=0.25, random_state=0)   # two interleaving half-circles
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=0)

linear = make_pipeline(StandardScaler(), SVC(kernel="linear", C=1.0)).fit(X_tr, y_tr)
print(f"linear SVM test acc: {linear.score(X_te, y_te):.2f}")

pipe = make_pipeline(StandardScaler(), SVC(kernel="rbf"))
grid = {"svc__C": [0.1, 1, 10, 100], "svc__gamma": [0.01, 0.1, 1, 10]}  # log-spaced grid
search = GridSearchCV(pipe, grid, cv=5).fit(X_tr, y_tr)
print("best params:", search.best_params_)
print(f"RBF SVM test acc:    {search.score(X_te, y_te):.2f}")
print("support vectors:", search.best_estimator_[-1].n_support_.sum(), "of", len(X_tr))
```

Expected output (approximate; the best C and gamma can differ):

```
linear SVM test acc: 0.85
best params: {'svc__C': 10, 'svc__gamma': 1}
RBF SVM test acc:    0.93
support vectors: 120 of 450
```

A straight line cannot follow the moon shapes, so the linear SVM tops out around 85%. The RBF kernel bends the boundary and gains about 8 points. Only a fraction of the training points end up as support vectors; the rest could be deleted without changing the model.

### 3. Real-world: a tiny spam filter with Naive Bayes

```python
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline

train = ["win a free prize now", "free money claim your prize", "limited offer win cash now",
         "meeting moved to monday", "can you review my report", "lunch on monday with the team"]
labels = np.array([1, 1, 1, 0, 0, 0])      # 1 = spam, 0 = ham (normal mail)

# CountVectorizer turns text into word counts (default ignores 1-letter tokens like "a")
model = make_pipeline(CountVectorizer(), MultinomialNB(alpha=1.0)).fit(train, labels)
print("vocabulary size:", len(model[0].vocabulary_))

tests = ["claim your free cash prize", "team meeting on monday", "free lunch with the team"]
for text, p in zip(tests, model.predict_proba(tests)):
    print(f"{text:30s} P(spam) = {p[1]:.3f}")
```

Expected output:

```
vocabulary size: 24
claim your free cash prize     P(spam) = 0.988
team meeting on monday         P(spam) = 0.044
free lunch with the team       P(spam) = 0.176
```

The third message contains "free", a strong spam word, but "lunch", "with", "the" and "team" all point to normal mail, and the evidence adds up to 18% spam. Smoothing (`alpha=1.0`) is why words never seen in spam still get a small non-zero probability. On a real corpus (thousands of emails) you would use `TfidfVectorizer`, evaluate with precision and recall, and compare against logistic regression, which often wins on accuracy while Naive Bayes wins on speed.

## Pitfalls

- **Forgetting to scale for k-NN and SVM.** Both rely on distances, so a large-range feature dominates. Put `StandardScaler` in a pipeline (not needed for Naive Bayes or trees).
- **Using k-NN on hundreds of raw features.** Distances become uninformative in high dimensions. Reduce dimensions first ([[dimensionality-reduction]]) or use a different model.
- **Tuning C without gamma (or on a linear grid).** For RBF SVMs the two interact; search both on a log scale like 0.01, 0.1, 1, 10, 100.
- **Running kernel SVC on a million rows.** Training time explodes. Use `LinearSVC`, `SGDClassifier`, kernel approximation, or a gradient-boosted tree model.
- **Trusting Naive Bayes probabilities.** They are usually too close to 0 or 1. Use them for ranking or decisions, or calibrate with `CalibratedClassifierCV`.
- **Setting Naive Bayes smoothing to zero.** With `alpha=0`, a single unseen word gives the class probability 0. Keep a positive alpha and tune it.
- **Picking k = 1 because training accuracy is perfect.** 1-NN always scores 100% on its own training data because each point is its own neighbour. Choose k by cross-validation.

> **Note:** k-NN and SVMs measure geometry, so scaling is part of the model, not an optional extra. If you remember one rule from this page, make it "scale inside the pipeline".

## Revision questions

<details>
<summary>What happens during "training" for k-NN, and where does the computational cost go?</summary>

Training only stores the data (and maybe builds a search index). The cost moves to prediction time, where each query must find its nearest neighbours among all stored points.

</details>

<details>
<summary>What are support vectors and why are they important?</summary>

They are the training points that lie on or inside the margin (or are misclassified). The SVM's decision boundary depends only on them, so removing any other point would not change the model.

</details>

<details>
<summary>What would happen to an RBF SVM if you set gamma very high and C very high?</summary>

Each point's influence would be tiny and errors very expensive, so the model would draw small islands around individual training points. It would score near 100% on training data and generalise poorly: severe overfitting.

</details>

<details>
<summary>Why is Naive Bayes called naive, and why does it still work well for text?</summary>

It assumes features are independent given the class, which is false for words. It still works because classification only needs the correct class to have the highest score, not accurate probabilities, and with many weakly informative words the errors in the assumption tend not to change the ranking.

</details>

<details>
<summary>Which of the three would you pick for 5 million short product reviews to classify quickly, and why?</summary>

Naive Bayes (or a linear model like logistic regression or `SGDClassifier`) on TF-IDF features. It trains in one pass and predicts fast; kernel SVMs would be too slow to train and k-NN too slow to predict.

</details>

<details>
<summary>Explain the kernel trick in one or two sentences.</summary>

A kernel computes the similarity between two points as if they had been mapped into a higher-dimensional feature space, without computing that mapping explicitly. This lets a linear method like an SVM learn non-linear boundaries at modest cost.

</details>

<details>
<summary>Practical task: in example 1, change n_neighbors to 5 on the scaled pipeline. What do you predict, and why?</summary>

The five nearest (scaled) neighbours of the new customer are rows 5, 2, 3, 4 and 1: three "yes" and two "no", so the prediction stays "yes". Check with `scaled.set_params(kneighborsclassifier__n_neighbors=5).fit(X, y).predict(new)`.

</details>

## Related

- [[supervised-learning]]
- [[linear-regression]]
- [[decision-trees-ensembles]]
- [[dimensionality-reduction]]
- [[nlp-and-transformers]]
- [[model-evaluation]]
