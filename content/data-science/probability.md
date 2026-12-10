---
title: "Probability"
summary: "Probability for data science from the ground up: events and rules, conditional probability, independence, Bayes' theorem, random variables, common distributions (Bernoulli, binomial, Poisson, normal), expectation and variance, and the law of large numbers, with simulations in NumPy."
parent: math-for-data-science
order: 30
level: beginner
tags: [math, statistics]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/statistics.html#normaldist-objects
  - https://numpy.org/doc/stable/reference/random/generator.html
  - https://docs.scipy.org/doc/scipy/reference/stats.html
  - https://www.probabilitycourse.com/
  - https://openstax.org/details/books/introductory-statistics-2e
---

## TL;DR

**Probability** is a number between 0 and 1 that measures how likely something is. Data science uses it to describe uncertainty: noisy measurements, random samples, and model outputs like "83% likely to churn". The essentials are the addition and multiplication rules, **conditional probability** (`P(A|B)`, the probability of A once you know B), **Bayes' theorem** for flipping a conditional around, **random variables** with their **distributions** (binomial, Poisson, normal), and the **expected value** and **variance** that summarise them. When the maths gets hard, you can simulate with NumPy instead.

## Explained simply

### The problem, before any jargon

Data is full of uncertainty. A coin flip, whether a customer clicks, how many support tickets arrive in an hour, a measurement that wobbles a little every time: you cannot predict any single one. But you can say how *often* things happen and how much they vary. **Probability** is the language for that. It is a number from 0 (impossible) to 1 (certain) that says how likely something is.

Without it, people make the same mistakes over and over: they trust a handful of results too much, they think a "95% accurate" test means a positive result is 95% likely to be right, or they expect a coin that landed heads five times to "owe" a tails. Probability gives you rules that stop those mistakes, and a simple trick (count an imaginary crowd, or simulate) that makes most questions easy.

### The picture to keep in your head

Picture a big bag of tickets, or an imaginary crowd of people, where every ticket or person is one possible result.

- Pulling one ticket out is an **experiment**: something with an uncertain result. Each possible ticket is an **outcome**, and the whole bag is the **sample space**.
- A group of tickets you care about, such as "the even numbers", is an **event**.
- The **probability** of an event is the share of the bag it takes up, when every ticket is equally likely. In a bag numbered 1 to 6, the evens are 3 of 6, so P(even) = 0.5.
- **Conditional probability**, written P(A|B) and read "the probability of A given B", means: throw away every ticket where B did not happen, then ask what share of the remaining tickets are A. Knowing B shrinks the bag. For a die, P(6 | even) = 1 out of the 3 even tickets = 1/3.
- Two events are **independent** if shrinking the bag to one of them does not change the share of the other. Two separate coin flips are independent.
- A **random variable** is a ticket with a number printed on it: the die face, the number of emails opened. Its **distribution** is the full list of which numbers are in the bag and how often.
- The **expected value** is the average number you would get if you drew tickets (putting them back) thousands of times. The **variance** is how far typical draws land from that average, and the **standard deviation** is its square root, in the same units as the numbers.

Where the picture breaks: for measurements like height, there are infinitely many possible values. Then we talk about how likely a *range* is (between 162 and 178 cm), not one exact value.

### Step by step: a positive medical test

A disease affects 1% of people. A test catches 95% of sick people (its **sensitivity**) but also wrongly flags 5% of healthy people (its **false positive rate**). You test positive. How worried should you be?

Imagine a crowd of 10,000 people and count.

1. **Split by disease.** 1% are sick: 100 sick, 9,900 healthy.
2. **Test the sick.** 95% of 100 test positive: 95 true positives, 5 missed.
3. **Test the healthy.** 5% of 9,900 test positive: 495 false alarms.
4. **Shrink the crowd to the condition you know.** You tested positive, so keep only positives: 95 + 495 = 590 people.
5. **Count the share.** Of those 590, 95 are sick. P(sick | positive) = 95 / 590 = **0.161**, about 16%.

| Group | People | Test positive |
| --- | --- | --- |
| Sick | 100 | 95 |
| Healthy | 9,900 | 495 |
| Total | 10,000 | 590 |

A positive result raised the chance from 1% to 16%, but most positives are still false alarms. The reason is the **base rate**: healthy people outnumber sick ones 99 to 1, so even a small error rate on the big group swamps the small group.

### The same counting, as Bayes' theorem

**Bayes' theorem** is the crowd count written as a formula:

P(sick | positive) = P(positive | sick) × P(sick) / P(positive)

- P(sick) = 0.01 is the **prior**: your belief before the evidence.
- P(positive | sick) = 0.95 is the **likelihood**: how probable the evidence is if the idea is true.
- P(positive) = 0.95 × 0.01 + 0.05 × 0.99 = 0.059 is the **evidence**: every route to a positive test added up (the **law of total probability**).
- The answer, 0.161, is the **posterior**: your updated belief.

Note that P(positive | sick) = 0.95 and P(sick | positive) = 0.161 are very different numbers. Swapping them is the most common probability error there is.

### The everyday rules in plain words

- **Complement**: the chance something does not happen is 1 minus the chance it does. P(not six) = 1 − 1/6 = 5/6.
- **Either one (addition)**: add the two chances, then subtract the overlap so it is not counted twice.
- **Both (multiplication)**: the chance of the first, times the chance of the second given the first. Two aces from a deck: 4/52 × 3/51. If the events are independent, just multiply the plain chances.

### A few distributions you will see everywhere

- **Bernoulli**: one yes/no trial, such as "did this user click?", with chance p.
- **Binomial**: how many successes in n independent yes/no trials, such as opens out of 20 emails at p = 0.3. Its average is n × p = 6.
- **Poisson**: how many events in a fixed time, such as tickets per hour, when you know the average rate.
- **Normal**: the bell curve, which appears when many small effects add up. About 68% of values fall within one standard deviation of the average, 95% within two and 99.7% within three.

Two results make all of this useful. The **law of large numbers** says the average of many independent draws gets close to the expected value: roll a die 100,000 times and the average lands near 3.5. The **central limit theorem** says that the average of many draws is roughly bell-shaped even if the original data is not, which is why the normal curve shows up in so much of statistics.

### How you will use this

- Any model output like "83% likely to churn" is a probability; ask what the base rate is before acting on it.
- When reading "X% of A are B", write down which way the condition goes before using it.
- If a question confuses you, turn the percentages into counts of an imaginary 1,000 or 10,000 people, or simulate it in a few lines of NumPy.
- Before trusting a result from a small sample, remember that 10 dice rolls can easily show 30% sixes instead of 16.7%.
- Check whether your rows are really independent (several rows from the same customer usually are not).

## Core idea

### Experiments, outcomes and events

- An **experiment** is any process with an uncertain result: rolling a die, a customer visiting a website.
- The **sample space** `S` is the set of all possible **outcomes**: for a die, `{1, 2, 3, 4, 5, 6}`.
- An **event** is a set of outcomes you care about: "roll an even number" is `{2, 4, 6}`.
- `P(A)` is the **probability** of event `A`. If all outcomes are equally likely, `P(A) = (outcomes in A) / (all outcomes)`, so `P(even) = 3/6 = 0.5`.

Two ways to interpret a probability:

| View | Meaning of P = 0.3 | Typical use |
| --- | --- | --- |
| **Frequentist** | In many repetitions, it happens about 30% of the time | Classical hypothesis tests, confidence intervals |
| **Bayesian** | My degree of belief, given what I know, is 0.3 | Bayesian inference, updating beliefs with data |

Both obey the same rules; they differ in how they treat unknown quantities.

### The basic rules

| Rule | Formula | Example |
| --- | --- | --- |
| Range | `0 ≤ P(A) ≤ 1` | Impossible = 0, certain = 1 |
| **Complement** | `P(not A) = 1 - P(A)` | P(not six) = 5/6 |
| **Addition** (either) | `P(A or B) = P(A) + P(B) - P(A and B)` | Subtract the overlap so it is not counted twice |
| **Multiplication** (both) | `P(A and B) = P(A) · P(B given A)` | Draw two aces: 4/52 · 3/51 |

Two events are **mutually exclusive** if they cannot both happen (`P(A and B) = 0`); then the addition rule is just `P(A) + P(B)`.

### Conditional probability and independence

**Conditional probability** `P(A|B)` (read "probability of A given B") is the probability of `A` once we know `B` happened:

`P(A|B) = P(A and B) / P(B)`

Knowing `B` shrinks the world to only the outcomes where `B` is true. For example, `P(roll is 6 | roll is even) = (1/6) / (3/6) = 1/3`.

Events are **independent** when knowing one tells you nothing about the other: `P(A|B) = P(A)`, which is equivalent to `P(A and B) = P(A) · P(B)`. Two separate coin flips are independent. Many statistical methods assume observations are independent; when they are not (for example, repeated visits by the same user), results can be badly overconfident.

Careful: `P(A|B)` is usually **not** equal to `P(B|A)`. Most professional basketball players are tall, so `P(tall | player)` is high. But most tall people are not professional basketball players, so `P(player | tall)` is low. Swapping the two is one of the most common reasoning errors with data.

### Bayes' theorem

**Bayes' theorem** turns one conditional into the other:

`P(A|B) = P(B|A) · P(A) / P(B)`

The parts have names:

- `P(A)`: the **prior**, what you believed before seeing evidence.
- `P(B|A)`: the **likelihood**, how probable the evidence is if `A` is true.
- `P(B)`: the **evidence**, the total probability of seeing `B` by any route. By the **law of total probability**, `P(B) = P(B|A)P(A) + P(B|not A)P(not A)`.
- `P(A|B)`: the **posterior**, your updated belief.

The classic example is a medical test. A disease affects 1% of people. The test catches 95% of sick people (**sensitivity**) but also flags 5% of healthy people (**false positive rate**).

```mermaid
flowchart LR
  P[1000 people] --> S["Sick: 10"]
  P --> H["Healthy: 990"]
  S --> SP["Test positive: 9.5"]
  S --> SN["Test negative: 0.5"]
  H --> HP["Test positive: 49.5"]
  H --> HN["Test negative: 940.5"]
```

Of the 59 people who test positive, only 9.5 are sick: `P(sick | positive) ≈ 9.5 / 59 ≈ 0.16`. A positive result raises the probability from 1% to 16%, but most positives are still false alarms because healthy people vastly outnumber sick ones. This **base rate** effect matters for fraud detection, spam filters and any rare-event classifier. The Naive Bayes classifier ([[svm-knn-naive-bayes]]) is Bayes' theorem applied to features.

### Random variables and distributions

A **random variable** `X` is a number whose value depends on a random outcome: the face of a die, the number of emails opened, a person's height.

- A **discrete** random variable takes countable values (0, 1, 2...). Its **probability mass function (PMF)** gives `P(X = k)` for each value.
- A **continuous** random variable takes any value in a range. Its **probability density function (PDF)** gives density, not probability: the probability of an exact value is 0, and probabilities come from areas under the curve.
- The **cumulative distribution function (CDF)** `F(x) = P(X ≤ x)` works for both.

The distributions you will meet most often:

| Distribution | Type | Models | Parameters | Mean | Variance |
| --- | --- | --- | --- | --- | --- |
| **Bernoulli** | Discrete | One yes/no trial (did this user click?) | `p` | `p` | `p(1-p)` |
| **Binomial** | Discrete | Number of successes in `n` independent trials | `n`, `p` | `np` | `np(1-p)` |
| **Poisson** | Discrete | Count of events in a fixed interval (support tickets per hour) | rate `λ` | `λ` | `λ` |
| **Uniform** | Continuous | Every value in `[a, b]` equally likely | `a`, `b` | `(a+b)/2` | `(b-a)²/12` |
| **Normal** (Gaussian) | Continuous | Sums of many small effects (heights, measurement error) | `μ`, `σ` | `μ` | `σ²` |
| **Exponential** | Continuous | Waiting time between Poisson events | rate `λ` | `1/λ` | `1/λ²` |

The **normal distribution** is the bell curve. About 68% of values fall within 1 standard deviation of the mean, 95% within 2 (more precisely 1.96), and 99.7% within 3. This is the **68-95-99.7 rule**.

### Expectation and variance

The **expected value** `E[X]` is the long-run average of `X`, weighting each value by its probability:

`E[X] = Σ x · P(X = x)`

For a fair die, `E[X] = (1+2+3+4+5+6)/6 = 3.5`, even though you can never roll 3.5. Expectation is **linear**: `E[aX + bY] = a E[X] + b E[Y]`, always, even when `X` and `Y` are dependent.

The **variance** `Var[X] = E[(X - E[X])²]` measures spread: the average squared distance from the mean. The **standard deviation** `σ = sqrt(Var[X])` is in the same units as `X`. For independent variables, variances add: `Var[X + Y] = Var[X] + Var[Y]`.

### Two theorems that make statistics work

- **Law of large numbers**: the average of many independent draws gets closer and closer to the expected value. This is why simulation works and why larger samples give better estimates.
- **Central limit theorem (CLT)**: the average (or sum) of many independent draws is approximately normally distributed, whatever the original distribution looks like, as long as it has finite variance. This is why the normal distribution appears in confidence intervals and A/B tests ([[inferential-statistics]]).

## Example

These examples need Python 3.11+ and NumPy 2.x. The normal distribution uses `statistics.NormalDist` from the standard library; in real projects `scipy.stats` (for example `scipy.stats.binom` and `scipy.stats.norm`) offers the same and much more.

### 1. Law of large numbers with a die

Simulate rolling a fair die and watch the sample average approach the expected value of 3.5.

```python
import numpy as np

rng = np.random.default_rng(seed=7)               # seeded generator: reproducible results
faces = np.arange(1, 7)                           # [1, 2, 3, 4, 5, 6]
expected = np.sum(faces * (1/6))                  # E[X] = sum of value * probability

for n in [10, 1_000, 100_000]:
    rolls = rng.integers(1, 7, size=n)            # integers from 1 to 6 (upper bound excluded)
    print(f"n={n:>7}: mean={rolls.mean():.3f}  P(six)~{np.mean(rolls == 6):.3f}")

print("E[X] =", expected, " Var[X] =", round(np.sum((faces - expected)**2 / 6), 3))
```

```text
n=     10: mean=4.100  P(six)~0.300
n=   1000: mean=3.572  P(six)~0.178
n= 100000: mean=3.506  P(six)~0.168
E[X] = 3.5  Var[X] = 2.917
```

With 10 rolls the estimates are far off (30% sixes instead of 16.7%). With 100,000 they are close to the true values. Small samples lie; this is the root of most statistical caution.

### 2. Bayes' theorem for a medical test, checked by simulation

Compute the probability of disease given a positive test, then confirm it by simulating a million people.

```python
import numpy as np

prior = 0.01          # P(disease): 1% of people have it
sens  = 0.95          # P(positive | disease): sensitivity
fpr   = 0.05          # P(positive | no disease): false positive rate = 1 - specificity

# Law of total probability: every way to get a positive test
p_pos = sens * prior + fpr * (1 - prior)
posterior = sens * prior / p_pos                  # Bayes' theorem
print(f"P(positive) = {p_pos:.4f}")
print(f"P(disease | positive) = {posterior:.3f}")

# Check by simulating one million people
rng = np.random.default_rng(1)
n = 1_000_000
sick = rng.random(n) < prior                      # True for about 1% of people
positive = np.where(sick, rng.random(n) < sens, rng.random(n) < fpr)  # test result per person
print(f"simulated: {sick[positive].mean():.3f}")  # share of positives who are sick
```

```text
P(positive) = 0.0590
P(disease | positive) = 0.161
simulated: 0.162
```

The formula and the simulation agree: only about 16% of positives are true cases. Simulation is a powerful way to check any probability you are unsure of.

### 3. Binomial and normal distributions

An email campaign goes to 20 people, each opening it with probability 0.3. Heights are approximately normal with mean 170 cm and standard deviation 8 cm.

```python
from math import comb
from statistics import NormalDist
import numpy as np

# Binomial PMF: P(X = k) = C(n, k) p^k (1-p)^(n-k)
n, p = 20, 0.3
pmf = [comb(n, k) * p**k * (1-p)**(n-k) for k in range(n + 1)]
print("P(X = 6)  =", round(pmf[6], 4))           # exactly 6 opens (the most likely count)
print("P(X >= 10) =", round(sum(pmf[10:]), 4))   # 10 or more opens
print("mean, var =", n*p, round(n*p*(1-p), 2))

# Normal: heights ~ Normal(mean 170, sd 8)
h = NormalDist(mu=170, sigma=8)
print("P(height < 180) =", round(h.cdf(180), 4))                      # area left of 180
print("P(162 < height < 178) =", round(h.cdf(178) - h.cdf(162), 4))   # within 1 sd
print("95th percentile =", round(h.inv_cdf(0.95), 1))                 # inverse CDF

rng = np.random.default_rng(3)
sample = rng.binomial(n, p, size=100_000)          # simulate 100,000 campaigns
print("simulated P(X >= 10) =", round(np.mean(sample >= 10), 4))
```

```text
P(X = 6)  = 0.1916
P(X >= 10) = 0.048
mean, var = 6.0 4.2
P(height < 180) = 0.8944
P(162 < height < 178) = 0.6827
95th percentile = 183.2
simulated P(X >= 10) = 0.048
```

Getting 10 or more opens happens in under 5% of campaigns if the true open rate is 0.3, so seeing it might suggest the rate is actually higher: that reasoning is the seed of a hypothesis test. The 0.6827 confirms the "68% within one standard deviation" rule.

## Pitfalls

- **Confusing P(A|B) with P(B|A).** "95% of fraud cases are flagged" is not "95% of flagged cases are fraud". Write the conditional out in words before plugging numbers in.
- **Ignoring base rates.** A 99%-accurate classifier for an event that occurs 1 time in 10,000 will produce mostly false positives. Always ask how common the event is.
- **Assuming independence that is not there.** Rows from the same customer, the same day or the same sensor are often correlated. Treating them as independent makes you overconfident. Group or aggregate by the independent unit.
- **Reading a PDF value as a probability.** A density can be greater than 1; probabilities for continuous variables come from areas (CDF differences), not heights.
- **Assuming everything is normal.** Incomes, waiting times, page views and sales are often **skewed** (long right tail). Plot the data first; consider a log transform or a better-suited distribution.
- **The gambler's fallacy.** After five heads in a row, the next fair flip is still 50/50. Independent trials have no memory.
- **Using the global random state.** Old code uses `np.random.seed()` and `np.random.rand()`. Prefer `rng = np.random.default_rng(seed)` and call methods on `rng`, which is the recommended API since NumPy 1.17.

> **Note:** When a probability question feels confusing, turn it into counts of an imaginary population (for example 1,000 people), or simulate it with NumPy. Both methods are hard to get wrong.

## Revision questions

<details>
<summary>What is conditional probability, and how is it different from joint probability?</summary>

Conditional probability `P(A|B)` is the probability of A within the world where B has happened: `P(A and B) / P(B)`. Joint probability `P(A and B)` is the probability that both happen, measured against everything. Conditioning shrinks the denominator to only the B outcomes.

</details>

<details>
<summary>State Bayes' theorem and name its parts.</summary>

`P(A|B) = P(B|A) P(A) / P(B)`. `P(A)` is the prior, `P(B|A)` the likelihood, `P(B)` the evidence (total probability of B), and `P(A|B)` the posterior, the updated belief after seeing B.

</details>

<details>
<summary>Why does a positive result on an accurate test for a rare disease often mean you are probably still healthy?</summary>

Because healthy people vastly outnumber sick ones. Even a small false positive rate applied to the huge healthy group produces more false positives than the true positives from the small sick group. The low prior (base rate) dominates the posterior.

</details>

<details>
<summary>What does the central limit theorem say and why does it matter?</summary>

The mean of many independent draws from almost any distribution with finite variance is approximately normally distributed, with spread shrinking like `σ/√n`. It lets us use normal-based confidence intervals and tests for averages and proportions even when the raw data are not normal.

</details>

<details>
<summary>What would happen to the posterior in Example 2 if the disease affected 10% of people instead of 1%?</summary>

The posterior rises a lot: `0.95·0.10 / (0.95·0.10 + 0.05·0.90) = 0.095 / 0.140 ≈ 0.68`. With a higher base rate, true positives make up a much bigger share of all positives.

</details>

<details>
<summary>Practical: a support desk receives on average 4 tickets per hour (Poisson). Using NumPy, estimate the probability of more than 8 tickets in an hour.</summary>

Simulate many hours and count:

```python
import numpy as np
rng = np.random.default_rng(0)
hours = rng.poisson(lam=4, size=1_000_000)
print(np.mean(hours > 8))   # about 0.021
```

The exact value is `1 - P(X ≤ 8) ≈ 0.0214`.

</details>

## Related

- [[math-for-data-science]]
- [[descriptive-statistics]]
- [[inferential-statistics]]
- [[svm-knn-naive-bayes]]
- [[numpy-arrays]]
- [[linear-algebra]]
