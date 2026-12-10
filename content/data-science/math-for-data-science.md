---
title: "Math for data science"
summary: "The four areas of maths a data scientist actually uses (linear algebra, calculus, probability and statistics), what each one is for, how they fit together inside a model, and how much depth you need before moving on."
parent: null
order: 20
level: beginner
tags: [math]
updated: 2026-12-09
sources:
  - https://mml-book.github.io/
  - https://www.statlearning.com/
  - https://numpy.org/doc/stable/user/absolute_beginners.html
  - https://openstax.org/details/books/introductory-statistics-2e
---

## TL;DR

Data science rests on four areas of maths. **Linear algebra** stores data and models as vectors and matrices. **Calculus** tells a model which way to adjust itself to reduce its error. **Probability** describes randomness and uncertainty. **Statistics** turns samples of data into conclusions you can trust. You do not need to be a mathematician: you need to understand what each tool does, read the formulas, and recognise when a result is nonsense. The child topics go into each area in depth.

## Explained simply

### The problem, before any jargon

Modern libraries let you train a model in one line: `model.fit(X, y)`. That line hides a lot of maths, and while everything works you never see it. The trouble starts when something goes wrong. The model refuses to improve, two columns in your data say almost the same thing and the results become unstable, an experiment shows a 2% improvement that might just be luck, or your manager asks "how sure are you?". Each of those questions has a mathematical answer. Without the maths you can only guess.

The good news is that you do not need to be a mathematician. Data science leans on four areas of maths, and for most work you need **reading fluency**: you can look at a formula, say in plain words what it does, and compute it with a few lines of NumPy (Python's library for arrays of numbers).

### The picture to keep in your head

Think of training a model as learning to throw darts at a board.

- **Linear algebra is the bookkeeping.** Where did each dart land, where is the bullseye, how far apart are they? With a thousand darts you want a compact way to store all those positions and do arithmetic on them in one go. A **vector** is an ordered list of numbers (one dart's position, or one row of a dataset). A **matrix** is a grid of numbers (every dart, or a whole dataset with one row per observation and one column per **feature**, meaning a measured property such as size or price).
- **Calculus is the coach.** After each round the coach says "a bit more to the left, a bit lower". A **derivative** is exactly that: which direction to adjust and how strongly. When the model has many knobs, the list of all those directions together is the **gradient**.
- **Probability is your shaking hand.** Even with perfect aim, darts scatter. Probability describes that scatter: most darts land near the aim point, a few land far away.
- **Statistics is the honest scorekeeper.** You tried a new grip for 20 throws and your average improved a little. Is the grip really better, or was that a lucky round? Statistics answers with a number plus a range, such as a **confidence interval**.

Two more words complete the picture. The knobs the model adjusts are its **parameters** (also called **weights**). The single number that says how badly the current throws missed is the **loss**. Training means turning the knobs until the loss is small. The analogy breaks in one place: a dart player aims at a visible bullseye, while a model never sees the "true" answer directly. It only sees noisy examples, which is why probability and statistics are needed at all.

### Step by step: one round of training by hand

Take four data points where `y` is roughly twice `x`. The model is `prediction = w × x`, with one weight `w` to learn.

| x | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| y | 2.1 | 3.9 | 6.2 | 7.8 |

1. **Store the data (linear algebra).** `x = [1, 2, 3, 4]` and `y = [2.1, 3.9, 6.2, 7.8]` are two vectors.
2. **Make a bad first guess.** Start with `w = 0`. Every prediction is `0 × x = 0`, so predictions are `[0, 0, 0, 0]`.
3. **Measure the miss (the loss).** Errors are prediction minus truth: `[-2.1, -3.9, -6.2, -7.8]`. Square them so negatives do not cancel: `[4.41, 15.21, 38.44, 60.84]`. Their average is **29.725**. This is the **mean squared error**.
4. **Ask the coach (calculus).** The derivative of that loss with respect to `w` is the average of `2 × error × x`: `[-4.2, -15.6, -37.2, -62.4]`, average **-29.85**. A negative value means "increasing `w` will lower the loss".
5. **Take a small step.** Move `w` against the gradient, scaled by a **learning rate** of 0.02 (how big each step is): `w = 0 - 0.02 × (-29.85) = 0.597`.
6. **Check again.** With `w = 0.597` the predictions are `[0.597, 1.194, 1.791, 2.388]`, and the loss drops to about **14.578**. Half the error is gone after one step.
7. **Repeat.** The next gradient is about -20.895, so `w` moves to about 1.015. After 200 rounds `w` settles near **1.990**, very close to the 2 hidden in the data.

You have just done gradient descent with a pencil: linear algebra to hold the numbers, calculus to choose the direction, and a loss to keep score.

### Where probability and statistics come in

Two questions remain after step 7.

**Why squared error, and not something else?** This is where probability sneaks in. Choosing the mean squared error is the same as assuming the leftover noise (how far real points scatter around the line) follows a bell-shaped **normal distribution**. For yes/no outcomes (did the customer buy?) the matching loss is **log loss**, which assumes a coin-flip style outcome. The loss is not an arbitrary choice; it is a statement about how the randomness behaves.

**Is the result real?** Suppose 500 website visitors arrive and 12.2% of them buy. That 12.2% is an **estimate** from one **sample** (the data you happened to collect). A different 500 visitors would give a slightly different number. Statistics measures that wobble: here the 95% confidence interval runs from about 9.3% to 15.1%, so the honest answer is "about 12%, give or take 3 points". With ten times more visitors the range shrinks by about √10, roughly 3.2 times.

### Symbols you will keep meeting

- `ŷ` ("y hat") is a predicted value; plain `y` is the real one.
- `Σ` means "add these up".
- `∂L/∂w` reads "how the loss L changes when only w changes".
- `μ` and `σ` describe the whole population (usually unknown). `x̄` and `s` are the mean and spread you compute from your sample. Mixing them up leads to overconfidence.

### How you will use this

- When a model will not train, look at the loss and the learning rate: a step that is too big makes `w` overshoot and the loss explode.
- When multiplying arrays, write the shapes down first. A `(rows, features)` matrix times a `(features,)` vector gives one prediction per row; most linear algebra bugs are shape mismatches.
- When reporting any number from data, add a range (a standard error or confidence interval).
- When choosing a test or model, ask what it assumes (independent rows, a roughly straight-line relationship) and check with a plot.
- When studying, learn each idea as you need it and code it immediately in NumPy; the code makes the formula concrete.

## Core idea

### Why maths at all?

You can call `model.fit()` in a library without knowing any maths, and for a while it will seem to work. The maths matters when things go wrong: when a model will not train, when two features are nearly identical, when a 2% uplift in an experiment might be noise, or when someone asks "how sure are you?". Every one of those questions has a mathematical answer, and without the maths you can only guess.

A good target for a beginner is **reading fluency**: being able to read a formula like `ŷ = Xw + b` or `p(A|B) = p(B|A)p(A)/p(B)`, say what it means in words, and compute it in NumPy.

### The four pillars

| Area | Core question it answers | Key ideas | Where it shows up |
| --- | --- | --- | --- |
| [[linear-algebra]] | How do I represent and transform lots of numbers at once? | Vectors, matrices, dot product, matrix multiplication, eigenvectors | Datasets as matrices, linear regression, PCA, neural network layers, embeddings |
| [[calculus-for-ml]] | How do I change a model to make it better? | Derivatives, partial derivatives, chain rule, gradient | Gradient descent, backpropagation, finding minima |
| [[probability]] | How do I describe uncertainty and randomness? | Random variables, distributions, conditional probability, Bayes, expectation | Naive Bayes, logistic regression outputs, simulation, generative models |
| [[descriptive-statistics]] and [[inferential-statistics]] | What does my data say, and how sure can I be? | Mean, variance, correlation, sampling, confidence intervals, hypothesis tests | EDA, A/B tests, model comparison, reporting |

A few terms used throughout:

- **Scalar**: a single number, such as `3.5`.
- **Vector**: an ordered list of numbers, such as one row of a dataset `[size, bedrooms]`.
- **Matrix**: a rectangular grid of numbers; a whole dataset with rows (observations) and columns (features).
- **Function**: a rule that maps inputs to an output. A model is a function from features to a prediction.
- **Loss function** (cost function): a number that measures how wrong a model's predictions are. Training means making it small.
- **Parameter** (weight): a number inside the model that training adjusts.

### How they fit together inside one model

Even the simplest machine learning model uses all four pillars in a single training loop.

```mermaid
flowchart TD
  D["Data as a matrix X"] -->|linear algebra| P["Predictions = X times w"]
  P --> L["Loss: how wrong?"]
  L -->|calculus| G["Gradient of the loss"]
  G --> U["Update weights w"]
  U --> P
  L -->|probability| N["Noise model behind the loss"]
  U -->|statistics| E["Is the result real or luck?"]
```

1. The data is a **matrix** and the model's weights a **vector**; multiplying them gives every prediction at once (linear algebra).
2. The loss compares predictions with reality. The choice of loss comes from probability: mean squared error corresponds to assuming normally distributed noise, and log loss to a Bernoulli (yes/no) outcome.
3. The **gradient** (calculus) says which direction to nudge each weight to reduce the loss.
4. After training, statistics answers whether the model is genuinely better than a baseline or just got lucky on this particular test set.

### How deep do you need to go?

| Level | What you can do | Enough for |
| --- | --- | --- |
| Reading fluency | Read formulas, compute them in NumPy, explain them in words | Analytics, applying standard ML |
| Working fluency | Derive simple gradients, choose tests correctly, spot violated assumptions | Most data scientist roles |
| Research fluency | Prove properties, invent new losses or estimators | ML research |

This roadmap aims for **working fluency**. A reasonable study order is: descriptive statistics, probability, linear algebra, calculus, then inferential statistics. Statistics first, because you will use it from day one in [[eda]].

### Notation cheat sheet

| Symbol | Read as | Meaning |
| --- | --- | --- |
| `x`, `w` (lowercase, often bold) | vector x | A list of numbers |
| `X` (uppercase) | matrix X | A table of numbers, rows are observations |
| `x_i` | x sub i | The i-th element or i-th observation |
| `Σ` | sum | Add up a series of terms |
| `ŷ` | y hat | A predicted or estimated value |
| `∂L/∂w` | partial L by partial w | How L changes when only w changes |
| `P(A)`, `P(A or B)` | probability of A | A number between 0 and 1 |
| `E[X]` | expected value of X | The long-run average |
| `μ`, `σ` | mu, sigma | Population mean, population standard deviation |
| `x̄`, `s` | x bar, s | Sample mean, sample standard deviation |

## Example

Three small NumPy programs, one per pillar, each a preview of a child topic. They need Python 3.11+ and NumPy 2.x (`pip install numpy`).

### 1. Linear algebra: all predictions in one multiplication

A linear model predicts a house price as a weighted sum of features. Writing the data as a matrix lets NumPy compute every prediction at once.

```python
import numpy as np

# Each row is a house: [size in 100 m^2, bedrooms]
X = np.array([[0.8, 2],
              [1.2, 3],
              [2.0, 4]])
w = np.array([150.0, 20.0])   # weights: thousand euros per 100 m^2, per bedroom
b = 50.0                      # bias (base price), thousand euros

prices = X @ w + b            # @ = matrix-vector product: each row dotted with w
print(prices)
```

```text
[210. 290. 430.]
```

The first house: `0.8*150 + 2*20 + 50 = 210`. The same line of code works for three houses or three million. See [[linear-algebra]].

### 2. Calculus: gradient descent finds the best weight

We want the weight `w` in `y = w*x` that makes the squared error smallest. The derivative of the loss tells us which way to move `w` each step.

```python
import numpy as np

x = np.array([1.0, 2.0, 3.0, 4.0])
y = np.array([2.1, 3.9, 6.2, 7.8])     # roughly y = 2x

w = 0.0                                # start with a bad guess
lr = 0.02                              # learning rate: how big each step is
for step in range(200):
    pred = w * x
    loss = np.mean((pred - y) ** 2)    # mean squared error, computed before the update
    grad = np.mean(2 * (pred - y) * x) # dLoss/dw, derived with the chain rule
    w -= lr * grad                     # move against the gradient (downhill)
    if step in (0, 1, 10, 199):
        print(f"step {step:3d}  w={w:.3f}  loss={loss:.3f}")
```

```text
step   0  w=0.597  loss=29.725
step   1  w=1.015  loss=14.578
step  10  w=1.951  loss=0.048
step 199  w=1.990  loss=0.024
```

The loss falls quickly and `w` settles near 2, the slope hidden in the data. See [[calculus-for-ml]].

### 3. Probability and statistics: an estimate with an honest range

We simulate 500 website visitors who each buy with probability 0.12, then estimate that rate from the sample and attach a 95% confidence interval.

```python
import numpy as np

rng = np.random.default_rng(seed=42)      # seeded random generator: same numbers every run
true_rate = 0.12                          # real conversion rate (unknown in practice)
visits = rng.random(500) < true_rate      # 500 visitors: True means they bought

p_hat = visits.mean()                     # sample proportion = estimate of the true rate
se = np.sqrt(p_hat * (1 - p_hat) / visits.size)   # standard error of the estimate
print(f"estimate {p_hat:.3f}, 95% CI {p_hat - 1.96*se:.3f} to {p_hat + 1.96*se:.3f}")
```

```text
estimate 0.122, 95% CI 0.093 to 0.151
```

The estimate is close to the truth (0.12), and the interval says that with 500 visitors we can only pin the rate down to about plus or minus 3 percentage points. Probability created the randomness ([[probability]]); statistics measured it ([[inferential-statistics]]).

## Pitfalls

- **Trying to learn all the maths before any data science.** You can spend a year on proofs and never touch data. Learn each idea when you need it and immediately implement it in NumPy; the code makes the formula concrete.
- **Skipping the maths entirely.** Libraries hide it until something breaks: a model that will not converge, wildly unstable coefficients, an A/B test that "wins" by chance. Aim for at least reading fluency in all four areas.
- **Confusing population and sample symbols.** `μ` and `σ` describe the whole population (usually unknown); `x̄` and `s` are computed from your sample. Mixing them up leads to overconfident conclusions.
- **Reading formulas without checking shapes.** Most linear algebra bugs are shape mismatches. Before multiplying, write the shapes down: `(n, d) @ (d,)` gives `(n,)`.
- **Treating a single number as the answer.** An estimate without a measure of uncertainty (standard error, interval) is half an answer. Make reporting a range a habit.
- **Forgetting that maths assumes things.** A t-test assumes independent observations; linear regression assumes a roughly linear relationship. Check assumptions with plots before trusting results.

> **Note:** The goal is not to do maths by hand. It is to know what each operation means, so you can choose the right one, read the output and notice when it is wrong.

## Revision questions

<details>
<summary>Name the four maths areas used in data science and give one job each does.</summary>

Linear algebra represents data and models as vectors and matrices (predictions are a matrix product). Calculus gives gradients that tell training how to adjust weights. Probability models randomness and uncertainty (for example noise or class probabilities). Statistics draws conclusions from samples and measures how confident to be (for example confidence intervals and tests).

</details>

<details>
<summary>In one training step of a linear model, where does each pillar appear?</summary>

Linear algebra computes predictions `Xw + b`. Probability motivates the loss (squared error matches Gaussian noise). Calculus computes the gradient of the loss with respect to `w`, and the weights move a small step against it. Statistics is used afterwards to decide whether the trained model is reliably better than a baseline.

</details>

<details>
<summary>Why is it risky to report an estimate without a range?</summary>

Any estimate from a sample would come out differently with a different sample. Without a standard error or confidence interval, the reader cannot tell whether "conversion is 12.2%" is precise to 0.1 points or only to 3 points, and may make decisions on noise.

</details>

<details>
<summary>What would happen in Example 2 if the learning rate were 0.2 instead of 0.02?</summary>

The steps would be too large: each update would overshoot the minimum by more than it corrects, so `w` would bounce back and forth with growing size and the loss would explode towards infinity (divergence). Try it and print `w` every step.

</details>

<details>
<summary>What is the difference between μ and x̄?</summary>

`μ` is the population mean, a fixed but usually unknown number. `x̄` is the sample mean computed from the data you collected; it is an estimate of `μ` and varies from sample to sample.

</details>

<details>
<summary>Practical: in Example 3, increase the sample from 500 to 5000 visitors. What happens to the confidence interval, and by roughly how much?</summary>

The interval becomes narrower. The standard error shrinks with the square root of the sample size, so 10 times more data makes it about `√10 ≈ 3.2` times narrower: roughly plus or minus 1 percentage point instead of 3.

</details>

## Related

- [[linear-algebra]]
- [[calculus-for-ml]]
- [[probability]]
- [[descriptive-statistics]]
- [[inferential-statistics]]
- [[what-is-data-science]]
