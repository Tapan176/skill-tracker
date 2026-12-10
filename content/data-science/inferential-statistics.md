---
title: "Inferential statistics and A/B testing"
summary: "How to draw conclusions about a population from a sample: sampling distributions, standard errors, confidence intervals, the bootstrap, hypothesis tests and p-values, Type I and II errors, power and sample size, and how to design and analyse an A/B test without fooling yourself."
parent: math-for-data-science
order: 50
level: intermediate
tags: [statistics]
updated: 2026-12-09
sources:
  - https://docs.scipy.org/doc/scipy/reference/stats.html
  - https://www.statsmodels.org/stable/stats.html
  - https://docs.python.org/3/library/statistics.html#normaldist-objects
  - https://www.amstat.org/asa/files/pdfs/p-valuestatement.pdf
  - https://openstax.org/details/books/introductory-statistics-2e
  - https://experimentguide.com/
---

## TL;DR

You almost never see a whole population, only a **sample**. **Inferential statistics** estimates population values from the sample and says how uncertain those estimates are. A **confidence interval** gives a range of plausible values; a **hypothesis test** asks whether an observed difference is bigger than chance alone would usually produce, summarised by a **p-value**. An **A/B test** applies this to a randomised experiment: decide the metric and sample size in advance, randomly split users, run to the planned size, then report the effect with a confidence interval, not just "significant or not".

## Explained simply

### The problem, before any jargon

You change the checkout page of a shop. Out of 4,000 visitors who saw the old page, 200 bought (5.0%). Out of 4,000 who saw the new page, 248 bought (6.2%). Is the new page better?

Maybe. But if you ran the same two pages again next week with different visitors, the numbers would come out a little different, just by luck of who happened to visit. So the real question is: is a gap of 1.2 percentage points bigger than the wobble you would get from luck alone? **Inferential statistics** is the toolkit for answering that. It lets you go from the handful of people you measured to a careful statement about everyone, including how unsure you are.

### The picture to keep in your head

Think of tasting soup from a big pot.

- The whole pot is the **population**: everything you want to know about (all future visitors). You never get to drink all of it.
- A spoonful is the **sample**: the part you actually measured (these 4,000 visitors).
- How salty the whole pot really is, is a **parameter**, such as the true conversion rate `p`. You cannot see it directly.
- How salty your spoonful tastes is the **estimate**, such as `p̂` ("p hat") = 200 / 4,000 = 5.0%.
- You must stir before you taste. If you only sip from the top, where the oil floats, you get a biased answer. Stirring is **random sampling**, and the skimmed-top mistake is **selection bias** (for example, surveying only users who opened your email).
- Two spoonfuls from the same pot taste slightly different. The typical size of that spoon-to-spoon difference is the **standard error (SE)**. A bigger spoon makes it smaller, but slowly: the SE shrinks with the **square root** of the sample size, so halving it needs **four times** as much data.

Comparing two pages is then like tasting spoonfuls from two pots. The question "is pot B saltier?" becomes "is the difference between my two spoonfuls bigger than normal spoon-to-spoon wobble?"

Where the analogy breaks: soup tasting is one quick judgement. In statistics you must decide in advance how big the spoon is and when you will stop tasting, or you will fool yourself (more on that below).

### Step by step: is the new checkout page better?

Use the numbers above: A (old) 200 of 4,000, B (new) 248 of 4,000.

1. **Write down the boring default.** The **null hypothesis** `H0` says "no real difference: both pages convert at the same rate". The **alternative** `H1` says "they differ".
2. **Pick your threshold before looking.** The **significance level** `α` (alpha) is usually 0.05.
3. **Compute the two rates.** `p̂_A` = 0.050, `p̂_B` = 0.062. Difference = **0.012** (1.2 points).
4. **Measure the wobble you would expect if `H0` were true.** If both pages were the same, the best single guess for the shared rate pools everyone: 448 / 8,000 = **0.056**. The standard error of the difference is √(0.056 × 0.944 × (1/4,000 + 1/4,000)) ≈ **0.00514**.
5. **Count how many wobbles the gap is.** The **test statistic** z = 0.012 / 0.00514 ≈ **2.33**. The gap is about 2.3 standard errors wide.
6. **Turn that into a p-value.** The **p-value** is the probability of seeing a gap at least this big, in either direction, if `H0` were true. For z = 2.33 it is about **0.02**.
7. **Decide.** 0.02 is below 0.05, so you **reject `H0`** and call the result **statistically significant**.
8. **Say how big the effect is, with a range.** Without assuming `H0`, the SE is about 0.00514, so a 95% **confidence interval** is 0.012 ± 1.96 × 0.00514, roughly **0.2 to 2.2 points**.

| Quantity | Value |
| --- | --- |
| Difference B − A | 1.2 points |
| Pooled SE | 0.00514 |
| z | 2.33 |
| p-value | 0.02 |
| 95% CI | 0.2 to 2.2 points |

Step 8 is the most useful line. The new page is probably better, but the true lift could be as small as 0.2 points. If launching it is expensive, that low end matters.

### What a confidence interval and a p-value really say

A **95% confidence interval** comes from a recipe that, if you repeated the whole study many times, would capture the true value 95% of the time. In practice, read it as "the range of values compatible with the data". The number 1.96 shows up because, by the **central limit theorem**, estimates like means and proportions follow a roughly normal (bell-shaped) curve for decent sample sizes, and 95% of a normal curve lies within 1.96 standard errors of its centre.

A p-value is **not** the probability that `H0` is true, and it does not say how big or important the effect is. With millions of users, a tiny, worthless lift becomes "significant".

### Two ways to be wrong, and power

- A **Type I error** is a false alarm: rejecting `H0` when nothing is going on. Its rate is `α`.
- A **Type II error** is a miss: failing to spot a real effect.
- **Power** is the chance of catching a real effect of a given size. A common target is 80%.

Power depends on the effect size, the sample size, the noise and `α`, so you solve for the sample size before starting. To detect a lift from 5% to 6% with 80% power needs about **8,155 users per group**. To detect half that lift (5% to 5.5%) needs about **31,231**, roughly four times as many. With 4,000 per group, the test above was underpowered for a 1-point effect, so it got somewhat lucky.

### Running an A/B test without fooling yourself

An **A/B test** shows the old version (the **control**) to one random group and the new one (the **treatment**) to another. Because a coin flip decides who sees what, the groups differ only by chance and by your change, so a real difference can be blamed on the change. That is evidence of cause, not just correlation. The rules:

- Choose one primary metric, the smallest effect you care about, `α`, power and sample size before you start.
- Randomise by user, not page view, so each person always sees the same version.
- Do not peek and stop early. Checking every day and stopping at the first p below 0.05 can push the false alarm rate to 20% or more.
- If a planned 50/50 split comes out lopsided on large numbers, assignment or logging is broken.
- Report the effect with its confidence interval, not just "significant or not".

### When you will meet this

- Product and marketing teams asking "did the new design work?"
- A model evaluation claiming one model beats another on a test set.
- Survey results reported as "52% ± 3%".
- Any time someone says "significant": ask how big the effect is and what the interval is.

## Core idea

### From sample to population

The **population** is everything you want to know about (all customers, all future visitors). A **sample** is the part you measured. A **parameter** is a true population value, such as the true conversion rate `p` or mean `μ`. An **estimate** (or **statistic**) is your best guess computed from the sample, such as `p̂` ("p hat") or `x̄`.

For an estimate to be trustworthy the sample must be **representative**. **Random sampling** (every unit has a known chance of being picked) is the main defence against **selection bias**, where the way data were collected skews the result (for example, surveying only users who opened your email).

### Sampling distribution and standard error

If you repeated your study many times, each sample would give a slightly different estimate. The distribution of those estimates is the **sampling distribution**. Its standard deviation is the **standard error (SE)**: how much the estimate typically wobbles from sample to sample.

| Estimate | Standard error |
| --- | --- |
| Mean `x̄` | `s / √n` |
| Proportion `p̂` | `√(p̂(1 - p̂) / n)` |
| Difference of two proportions | `√(p̂₁(1-p̂₁)/n₁ + p̂₂(1-p̂₂)/n₂)` |

Two crucial facts:

1. The SE shrinks with the **square root** of the sample size. To halve the uncertainty you need **four times** as much data.
2. By the **central limit theorem** ([[probability]]), the sampling distribution of a mean or proportion is approximately normal for reasonably large `n`, even if the raw data are not. That is why the number 1.96 (the 97.5th percentile of the standard normal) appears everywhere.

### Confidence intervals

A **95% confidence interval (CI)** is a range computed by a procedure that, across many repeated samples, captures the true parameter 95% of the time. For a mean with a large sample:

`x̄ ± 1.96 · SE`

For small samples of a mean, statisticians replace 1.96 with a slightly larger value from the **t-distribution** (which accounts for estimating the standard deviation too); `scipy.stats.t.interval` or `statsmodels` do this for you.

The **bootstrap** is a general, assumption-light way to get an interval for almost any statistic (median, ratio, model accuracy): resample your data **with replacement** thousands of times, recompute the statistic each time, and take the 2.5th and 97.5th percentiles of the results.

Correct interpretation: "The procedure I used captures the true value 95% of the time." It is not strictly correct to say "there is a 95% probability the true value is in this particular interval" in the frequentist framework, though for practical decisions the interval is best read as "the range of values compatible with the data".

### Hypothesis testing

A **hypothesis test** is a formal way to ask "could this pattern be just noise?".

```mermaid
flowchart TD
  A["State H0 and H1"] --> B["Choose alpha, e.g. 0.05"]
  B --> C[Collect data]
  C --> D[Compute test statistic]
  D --> E["p-value: chance of a result this extreme if H0 were true"]
  E --> F{"p-value below alpha?"}
  F -->|yes| G[Reject H0: statistically significant]
  F -->|no| H[Fail to reject H0]
  G --> I[Report effect size and CI]
  H --> I
```

- The **null hypothesis** `H0` is the boring default: "no difference", for example `p_B = p_A`.
- The **alternative hypothesis** `H1` is what you suspect: `p_B ≠ p_A` (**two-sided**) or `p_B > p_A` (**one-sided**).
- The **test statistic** measures how far the data are from `H0` in units of standard error, for example `z = (p̂_B - p̂_A) / SE`.
- The **p-value** is the probability of seeing a result at least as extreme as yours **if `H0` were true**.
- The **significance level** `α` (alpha), usually 0.05, is the threshold chosen in advance. If `p < α` you **reject `H0`** and call the result **statistically significant**.

What a p-value is **not**: it is not the probability that `H0` is true, not the probability your result is a fluke, and not a measure of how big or important the effect is. A tiny, useless effect becomes "significant" with enough data. The American Statistical Association's 2016 statement on p-values makes exactly these points.

### Errors, power and sample size

|  | `H0` is actually true | `H0` is actually false |
| --- | --- | --- |
| Reject `H0` | **Type I error** (false positive), rate `α` | Correct detection, rate = **power** |
| Do not reject `H0` | Correct | **Type II error** (false negative), rate `β` |

- **Power** = `1 - β`: the probability your test detects an effect of a given size if it is really there. A common target is 80%.
- **Minimum detectable effect (MDE)**: the smallest effect you care about detecting. Smaller effects need far more data.
- Power depends on four things: effect size, sample size, noise (variance) and `α`. Fix three and you can solve for the fourth; usually you solve for **sample size before the experiment starts**.

For comparing two proportions, an approximate sample size per group is:

`n ≈ (z_{1-α/2} + z_{power})² · (p₁(1-p₁) + p₂(1-p₂)) / (p₂ - p₁)²`

With `α = 0.05` and 80% power, the z-values are 1.96 and 0.84.

### Choosing a test

| Question | Data | Common test | Python |
| --- | --- | --- | --- |
| Do two conversion rates differ? | Two proportions | Two-proportion z-test or chi-square test | `statsmodels.stats.proportion.proportions_ztest`, `scipy.stats.chi2_contingency` |
| Do two group means differ? | Numeric, independent groups | **Welch's t-test** (does not assume equal variances) | `scipy.stats.ttest_ind(a, b, equal_var=False)` |
| Same users before and after? | Numeric, paired | Paired t-test | `scipy.stats.ttest_rel` |
| Skewed data, robust comparison | Numeric | Mann-Whitney U, or a permutation test | `scipy.stats.mannwhitneyu`, `scipy.stats.permutation_test` |
| More than two groups | Numeric | ANOVA (then pairwise tests with correction) | `scipy.stats.f_oneway` |

A **permutation test** needs almost no assumptions: if `H0` is true, group labels are interchangeable, so shuffle them many times and see how often a difference as big as yours appears by chance.

### A/B testing

An **A/B test** (a **randomised controlled experiment**) shows version A (the **control**) to one random group and version B (the **treatment**) to another. Because assignment is random, the groups differ only by chance and by the change you made, so a difference in outcomes can be attributed to the change: this is how you get **causal** evidence, not just correlation.

```mermaid
sequenceDiagram
  participant PM as Team
  participant Sys as Experiment system
  participant U as Users
  PM->>Sys: Pre-register metric, MDE, alpha, sample size
  U->>Sys: Visit site
  Sys->>U: Random 50/50 split into A and B
  U->>Sys: Behaviour logged per user
  Sys->>PM: Check sample ratio and guardrails
  PM->>PM: At planned size, test and report effect with CI
```

Design checklist:

1. **One primary metric** decided in advance (for example purchase conversion per user), plus **guardrail metrics** that must not get worse (page load time, refunds).
2. **Randomisation unit**: usually the user, not the page view, so one person always sees the same version and observations are independent.
3. **Sample size** from a power calculation, and a fixed duration (at least one or two full weeks to cover weekday patterns).
4. **No peeking**: checking the p-value every day and stopping as soon as it dips below 0.05 inflates the false positive rate far above 5%. Either wait for the planned size or use a method designed for continuous monitoring (sequential testing).
5. **Sample ratio mismatch (SRM) check**: if you planned 50/50 but got 52/48 with large numbers, something is broken in assignment or logging; do not trust the result.
6. **Report the effect size with a confidence interval**, and whether it is practically meaningful, not just the p-value.

## Example

These examples need Python 3.11+ and NumPy 2.x. They use only NumPy and the standard library's `statistics.NormalDist` so every number is reproducible; in real projects, `scipy.stats` and `statsmodels` provide ready-made versions of these tests.

### 1. Confidence interval for a mean: formula and bootstrap

Estimate the average session length from 60 skewed observations, first with the normal formula, then with a bootstrap.

```python
import numpy as np
from statistics import NormalDist

rng = np.random.default_rng(42)
# 60 observed session lengths in minutes (exponential = skewed, like most real durations)
sessions = rng.exponential(scale=8.0, size=60)

mean = sessions.mean()
se = sessions.std(ddof=1) / np.sqrt(len(sessions))   # standard error of the mean: s / sqrt(n)
z = NormalDist().inv_cdf(0.975)                      # 1.96 for a two-sided 95% interval
print(f"mean = {mean:.2f}, SE = {se:.2f}")
print(f"normal-approx 95% CI: {mean - z*se:.2f} to {mean + z*se:.2f}")

# Bootstrap: resample WITH replacement 10,000 times and recompute the mean each time
boot = rng.choice(sessions, size=(10_000, len(sessions)), replace=True).mean(axis=1)
lo, hi = np.percentile(boot, [2.5, 97.5])            # middle 95% of the bootstrap means
print(f"bootstrap 95% CI:     {lo:.2f} to {hi:.2f}")
```

```text
mean = 6.58, SE = 0.83
normal-approx 95% CI: 4.96 to 8.21
bootstrap 95% CI:     5.05 to 8.28
```

The true mean in this simulation is 8.0, which lies inside both intervals. The two methods agree closely; the bootstrap interval is slightly shifted to the right because it picks up the skew. Swap `.mean(axis=1)` for `np.median(..., axis=1)` and the same bootstrap code gives an interval for the median, which has no simple formula.

### 2. Analysing an A/B test: z-test, CI and permutation test

A new checkout page (B) is compared with the current one (A), with 4,000 users each.

```python
import numpy as np
from statistics import NormalDist

n_a, conv_a = 4000, 200     # control: 5.0% bought
n_b, conv_b = 4000, 248     # new checkout: 6.2% bought

p_a, p_b = conv_a / n_a, conv_b / n_b
diff = p_b - p_a            # absolute difference, in percentage points

# Two-proportion z-test: under H0 both groups share one rate, so pool them for the SE
p_pool = (conv_a + conv_b) / (n_a + n_b)
se_pool = np.sqrt(p_pool * (1 - p_pool) * (1/n_a + 1/n_b))
z = diff / se_pool
p_value = 2 * (1 - NormalDist().cdf(abs(z)))         # two-sided: extreme in either direction

# The 95% CI for the difference uses the unpooled SE (no H0 assumed)
se = np.sqrt(p_a*(1-p_a)/n_a + p_b*(1-p_b)/n_b)
print(f"rates: A={p_a:.3%}  B={p_b:.3%}  B-A={diff:.3%}")
print(f"z = {z:.2f}, p-value = {p_value:.4f}")
print(f"95% CI for B - A: {diff - 1.96*se:.3%} to {diff + 1.96*se:.3%}")

# Permutation test: if H0 is true, labels are arbitrary, so shuffle them and see what chance does
rng = np.random.default_rng(0)
outcomes = np.r_[np.ones(conv_a + conv_b), np.zeros(n_a + n_b - conv_a - conv_b)]  # 1 = bought
diffs = np.empty(10_000)
for i in range(diffs.size):
    rng.shuffle(outcomes)                                     # random relabelling
    diffs[i] = outcomes[n_a:].mean() - outcomes[:n_a].mean()  # "B" minus "A" after shuffling
print(f"permutation p-value = {np.mean(np.abs(diffs) >= abs(diff)):.4f}")
```

```text
rates: A=5.000%  B=6.200%  B-A=1.200%
z = 2.33, p-value = 0.0196
95% CI for B - A: 0.193% to 2.207%
permutation p-value = 0.0232
```

The p-value of about 0.02 is below 0.05, so the result is statistically significant, and the permutation test agrees. More useful is the interval: B improves conversion by somewhere between about 0.2 and 2.2 percentage points. The low end is small, so if launching B is costly, the team might want more data before deciding. The same z-test is available as `statsmodels.stats.proportion.proportions_ztest([248, 200], [4000, 4000])`.

### 3. Planning: how many users do we need?

Before running the next test, compute the sample size for 80% power, then check the formula by simulating thousands of experiments.

```python
import numpy as np
from statistics import NormalDist

def n_per_group(p1, p2, alpha=0.05, power=0.80):
    """Approximate users needed in EACH group for a two-sided two-proportion test."""
    z_a = NormalDist().inv_cdf(1 - alpha / 2)    # 1.96
    z_b = NormalDist().inv_cdf(power)            # 0.84
    var = p1 * (1 - p1) + p2 * (1 - p2)
    return int(np.ceil((z_a + z_b) ** 2 * var / (p2 - p1) ** 2))

print("5.0% -> 6.0%:", n_per_group(0.05, 0.06))
print("5.0% -> 5.5%:", n_per_group(0.05, 0.055))   # half the effect needs about 4x the data

# Check by simulation: 2,000 fake experiments where B truly converts at 6% vs 5%
rng = np.random.default_rng(1)
n = n_per_group(0.05, 0.06)
wins = 0
for _ in range(2_000):
    a = rng.binomial(n, 0.05); b = rng.binomial(n, 0.06)   # purchases in each group
    pa, pb = a / n, b / n
    pp = (a + b) / (2 * n)
    z = (pb - pa) / np.sqrt(pp * (1 - pp) * 2 / n)
    wins += abs(z) > 1.96                                  # did this experiment detect the effect?
print("simulated power:", wins / 2_000)
```

```text
5.0% -> 6.0%: 8155
5.0% -> 5.5%: 31231
simulated power: 0.7875
```

Detecting a 1-point lift from 5% needs about 8,200 users per group; halving the effect to 0.5 points needs about 31,000, roughly four times as many. The simulation confirms that with 8,155 users per group, the test catches a real effect about 80% of the time (79% here, within simulation noise). The Example 2 test with 4,000 per group was underpowered for a 1-point effect, so it got somewhat lucky.

## Pitfalls

- **Peeking and stopping early.** Checking significance every day and stopping at the first `p < 0.05` can push the real false positive rate to 20% or more. Fix the sample size in advance, or use sequential methods built for continuous monitoring.
- **Treating "not significant" as "no effect".** Failing to reject `H0` may simply mean the test was underpowered. Look at the confidence interval: if it is wide and includes meaningful effects, you have not learned much.
- **Confusing statistical and practical significance.** With millions of users, a 0.01-point lift can be "significant" and still worthless. Always report the effect size and its interval, and compare with what matters to the business.
- **Multiple comparisons.** Testing 20 metrics or 20 segments at `α = 0.05` gives about one false positive by chance. Pre-register one primary metric, and correct for many tests (Bonferroni or the Benjamini-Hochberg procedure, both in `statsmodels.stats.multitest.multipletests`).
- **Wrong unit of analysis.** Randomising by user but analysing page views treats correlated views as independent and shrinks the SE artificially. Analyse at the level you randomised.
- **Ignoring sample ratio mismatch.** If a planned 50/50 split comes out 50.8/49.2 on 200,000 users, assignment or logging is broken. Run a chi-square check on the counts before reading results.
- **Misreading the p-value.** It is not the probability that the null is true or that B is better. It is the probability of data this extreme if there were no real difference.
- **Running too short.** Novelty effects and weekly cycles distort a three-day test. Cover full weeks and consider whether users need time to adapt.

> **Note:** Decide the metric, minimum detectable effect, `α`, power and sample size before the experiment starts, then report the effect with a confidence interval at the end. Most A/B testing mistakes come from making these decisions after seeing the data.

## Revision questions

<details>
<summary>What is a standard error, and how does it change when the sample size grows from 100 to 400?</summary>

The standard error is the standard deviation of an estimate across repeated samples: how much the estimate wobbles. It is proportional to `1/√n`, so quadrupling the sample from 100 to 400 halves the standard error.

</details>

<details>
<summary>Define the p-value precisely. Name one thing it does NOT tell you.</summary>

The p-value is the probability, assuming the null hypothesis is true, of observing a test statistic at least as extreme as the one observed. It does not tell you the probability that the null hypothesis is true, nor how large or important the effect is.

</details>

<details>
<summary>What are Type I and Type II errors, and what is power?</summary>

A Type I error is rejecting a true null (a false positive), with probability α. A Type II error is failing to reject a false null (a false negative), with probability β. Power is `1 - β`, the chance of detecting a real effect of a given size.

</details>

<details>
<summary>Why does randomisation let an A/B test establish causation when observational data cannot?</summary>

Random assignment makes the two groups alike on average in every respect, measured or not, so the only systematic difference between them is the change being tested. Any difference in outcomes beyond chance can then be attributed to that change. In observational data, confounders may drive both the "treatment" and the outcome.

</details>

<details>
<summary>What would happen to the false positive rate if you checked an A/B test every day for a month and stopped the first time p dropped below 0.05?</summary>

It would be much higher than 5%. Each check is another chance for random fluctuation to cross the threshold, and you stop at the first crossing, so you collect false positives that would have disappeared later. Simulations typically show rates of 20% or more with daily peeking.

</details>

<details>
<summary>Practical: modify Example 3 to find how many users per group you need to detect a lift from 10% to 11% with 90% power.</summary>

Call `n_per_group(0.10, 0.11, power=0.90)`. The function uses `z = 1.28` for 90% power; the result is about 19,700 users per group. A higher baseline rate increases the variance term and higher power increases the z-value, so both raise the requirement compared with 5% to 6% at 80% power.

</details>

## Related

- [[probability]]
- [[descriptive-statistics]]
- [[math-for-data-science]]
- [[model-evaluation]]
- [[what-is-data-science]]
- [[ai-engineering/evals]]
