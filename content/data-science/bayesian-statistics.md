---
title: "Bayesian statistics"
summary: "Bayes' theorem, priors, likelihoods and posteriors, conjugate priors, how Bayesian differs from frequentist thinking, credible intervals, Bayesian A/B testing, and a first model in PyMC."
parent: math-for-data-science
order: 60
level: intermediate
tags: [data-science, statistics, bayesian, probability, pymc]
updated: 2026-12-09
sources:
  - https://www.pymc.io/projects/docs/en/stable/learn.html
  - https://www.pymc.io/projects/examples/en/latest/gallery.html
  - https://python.arviz.org/en/stable/
  - https://www.stat.columbia.edu/~gelman/book/
  - https://greenteapress.com/wp/think-bayes/
---

## TL;DR

**Bayesian statistics** treats unknown quantities (a conversion rate, a coefficient) as having probability distributions that express your uncertainty. You start with a **prior** belief, combine it with the **likelihood** of the observed data using **Bayes' theorem**, and get an updated belief called the **posterior**. The result is a full distribution, so you can say "there is a 97% probability that B is better than A" directly, which is often what people actually want to know. Tools like PyMC handle models too hard to solve with algebra.

## Explained simply

### The problem, before any jargon

You almost never know the true value of the thing you care about. What fraction of visitors will buy? Is this coin fair? Does this patient have the disease? You only have some data, and often you also have some knowledge from before the data arrived. Two mistakes are common. One is to ignore what you knew before and trust a small sample completely ("7 heads in 10 flips, so the coin lands heads 70% of the time"). The other is to stick with what you believed before no matter what the data says.

**Bayesian statistics** is a method for doing what a sensible person does informally: start with a belief, look at the evidence, and update the belief by exactly the right amount. Its answers come out as probabilities you can say out loud, such as "there is a 97% chance version B is better than version A".

### The picture to keep in your head

Think of a detective with a list of suspects.

- Before any clues, the detective has a hunch about how likely each suspect is. That starting belief is the **prior**: your probabilities for each possible answer before seeing the data.
- A clue arrives: muddy boots. For each suspect, the detective asks "if this person did it, how likely is it I would find muddy boots?" That score is the **likelihood**: how well each possible answer explains the data you actually saw.
- The detective multiplies hunch by clue score for each suspect, then rescales so the probabilities add up to 1. The result is the **posterior**: your updated belief after the data.
- The rescaling number is the **evidence**: the overall probability of seeing those clues at all, across every suspect.
- When the next clue comes in, today's posterior becomes tomorrow's prior. This is **sequential updating**.

In symbols this is **Bayes' theorem**: posterior = likelihood × prior / evidence, written P(H | D) = P(D | H) × P(H) / P(D). Here H is a hypothesis (a suspect, a coin bias) and D is the data. The bar "|" reads "given".

The detective picture has one weak spot. Real suspects form a short list, but an unknown like a conversion rate can be any number between 0 and 1. Then the prior and posterior are smooth curves over all those values, called **distributions**, rather than a list of numbers. The logic is the same.

### Step by step: a positive medical test

A disease affects 1% of people. The test catches 99% of ill people, and it correctly says "negative" for 95% of healthy people. You test positive. How worried should you be?

The easiest way to do it by hand is to imagine 10,000 people.

1. **Prior.** 1% are ill: 100 ill people and 9,900 healthy people.
2. **Likelihood for the ill.** 99% of the 100 ill people test positive: 99 true positives.
3. **Likelihood for the healthy.** 5% of the 9,900 healthy people wrongly test positive: 495 false positives.
4. **Evidence.** Total positives: 99 + 495 = 594 out of 10,000, so P(positive) = 0.0594.
5. **Posterior.** Of the 594 positives, 99 are ill: 99 / 594 = 0.1667, about 17%.

| Group | People | Test positive |
| --- | --- | --- |
| Ill | 100 | 99 |
| Healthy | 9,900 | 495 |
| Total | 10,000 | 594 |

A "99% accurate" test gives only a 17% chance of illness, because healthy people vastly outnumber ill ones and 5% of a big group beats 99% of a small one. Ignoring the starting rate like this is called the **base-rate fallacy**.

6. **Update again.** Take a second, independent test and it is also positive. Now the prior is 17%, not 1%. Running the same steps gives about 80%. Two clues together are much stronger than one.

### Updating by counting: the coin

For a probability between 0 and 1 (a coin's chance of heads, a conversion rate), there is a convenient shortcut. Describe your belief with a **Beta distribution**, written Beta(a, b). Read it as "I have already seen a imaginary successes and b imaginary failures". Its average is a / (a + b).

You flip a coin 10 times and get 7 heads and 3 tails.

- Start with Beta(2, 2): a mild belief that the coin is roughly fair (average 0.5).
- Add the real counts: 2 + 7 = 9 successes, 2 + 3 = 5 failures. The posterior is Beta(9, 5).
- Its average is 9 / 14 = 0.643. Not the raw 0.7, because the prior pulled it slightly toward 0.5.

When the prior and posterior come from the same family like this, the prior is called a **conjugate prior**, and updating is just adding counts. With a strong prior of Beta(20, 20) (like 40 imaginary fair flips), the same data only moves the average to 27 / 50 = 0.54. With 1,000 real flips, any reasonable prior would barely matter. That is the core lesson: **the more data you have, the less your starting point matters**.

From the posterior you can read a **95% credible interval**: a range that contains the true value with 95% probability, given your data and prior. For Beta(9, 5) it is roughly 0.39 to 0.86. That wide range honestly says 10 flips cannot settle the question.

### How this differs from the usual approach

The more common school, **frequentist statistics**, treats the true value as a fixed unknown number, not something with a probability. It produces **p-values** and **confidence intervals**. A 95% confidence interval comes from a recipe that captures the true value in 95% of repeated experiments, but for one interval you cannot say "95% probability the value is in here". With a credible interval you can. With plenty of data both methods usually give similar numbers. The Bayesian approach helps most with small samples, useful prior knowledge, or when people want a direct probability such as "chance B beats A".

### When the algebra runs out

Most realistic models have no counting shortcut. Then software draws thousands of random samples whose spread matches the posterior, using a family of methods called **MCMC** (Markov chain Monte Carlo). In Python the main library is **PyMC**. You declare priors and data, call `pm.sample()`, and treat the samples as the posterior. Any answer, such as an average or P(B > A), is then a simple calculation over the samples. You must check that the sampler behaved, using diagnostics such as **R-hat**, which should be close to 1.00.

### When you will meet this

- A/B testing: "P(B beats A) = 97%" and "expected loss of shipping B" come from Bayesian models.
- Medical tests, spam filters and fraud alerts, where rare events make the base rate decisive.
- Small datasets, where a sensible prior keeps estimates from swinging wildly.
- Regularised regression: a prior on coefficients acts like a penalty that keeps them small.
- Anywhere someone confuses "the test is 99% accurate" with "a positive result is 99% likely to be right".

## Core idea

### Bayes' theorem

Bayes' theorem comes straight from the definition of **conditional probability** (the probability of A given that B happened, written P(A | B); see [[probability]]). It tells you how to flip a conditional around:

```text
P(H | D) = P(D | H) * P(H) / P(D)
```

where `H` is a **hypothesis** (or parameter value) and `D` is the **data** you observed. In words:

```text
posterior = likelihood * prior / evidence
```

- **Prior** `P(H)`: what you believed about H before seeing the data. Example: 1% of people have a disease.
- **Likelihood** `P(D | H)`: how probable the observed data would be if H were true. Example: the test is positive 99% of the time when the person is ill.
- **Evidence** (or **marginal likelihood**) `P(D)`: the overall probability of seeing the data under all hypotheses. It is a normalising constant that makes the posterior sum (or integrate) to 1.
- **Posterior** `P(H | D)`: your updated belief after seeing the data.

Because the evidence is just a constant for a given dataset, you will often see the proportional form:

```text
posterior  is proportional to  likelihood * prior
```

A famous consequence is the **base rate** effect: even a 99% sensitive test gives mostly false alarms when the condition is rare, because the prior is so low (Example 1 below shows the number: about 17%).

```mermaid
flowchart LR
  P["Prior<br/>belief before data"] --> M["Multiply"]
  L["Likelihood<br/>how well H explains data"] --> M
  M --> N["Normalise by evidence"]
  N --> PO["Posterior<br/>updated belief"]
  PO -->|"new data arrives"| P
```

The arrow back shows **sequential updating**: today's posterior becomes tomorrow's prior, and processing data all at once or one batch at a time gives the same answer.

### Priors

The prior is where subjective judgement enters, and the most debated part of the method. Common kinds:

- **Uninformative (flat) prior**: gives equal weight to all values, such as `Beta(1, 1)` for a probability. Lets the data dominate.
- **Weakly informative prior**: rules out absurd values without being strongly opinionated, for example `Normal(0, 2.5)` on a standardised regression coefficient. A popular default in modern practice.
- **Informative prior**: encodes real knowledge, such as last year's conversion rate or a published effect size.

With plenty of data the prior washes out and reasonable priors give nearly the same posterior. With little data the prior matters, which is honest: it shows how much your conclusion depends on assumptions. Good practice is **prior sensitivity analysis**: try several sensible priors and check whether conclusions change. A prior also acts as **regularisation**: a Gaussian prior on coefficients gives ridge regression and a Laplace prior gives lasso (see [[regularization]]).

### Posterior and conjugate priors

The posterior is the whole answer: a distribution over the unknown. You summarise it by its mean, median, or mode (the **MAP**, maximum a posteriori estimate), and by intervals.

For a few model families the posterior has a closed form in the same family as the prior. These are **conjugate priors**:

| Data model (likelihood) | Parameter | Conjugate prior | Posterior after data |
| --- | --- | --- | --- |
| Binomial (k successes in n trials) | success probability p | Beta(a, b) | Beta(a + k, b + n - k) |
| Poisson (counts) | rate | Gamma(a, b) | Gamma(a + sum of counts, b + n) |
| Normal with known variance | mean | Normal | Normal (precision-weighted average) |

The Beta-Binomial pair is the workhorse. Think of `Beta(a, b)` as "a pseudo-successes and b pseudo-failures seen before". Updating is just **adding counts**: observe 7 heads and 3 tails and `Beta(2, 2)` becomes `Beta(9, 5)`. The mean of `Beta(a, b)` is `a / (a + b)`. Conjugacy is delightful when it applies, but most realistic models (regression with many predictors, hierarchical models) have no closed form, which is why we need **sampling**.

### Credible intervals vs confidence intervals

A **95% credible interval** is a range that contains the parameter with 95% **posterior probability**: "given the data and prior, there is a 95% chance p lies in [0.39, 0.86]." That is the sentence people want to say. Two common types: the **equal-tailed interval** (2.5th to 97.5th percentile) and the **HDI** (highest density interval, the narrowest range holding 95% of the mass).

A **95% confidence interval** from frequentist statistics is trickier: it is a procedure that, over many repeated experiments, would capture the true fixed parameter 95% of the time. For one computed interval you cannot say there is a 95% probability it contains the truth, since the truth is fixed and the interval is the random part. See [[inferential-statistics]].

### Bayesian vs frequentist

| | Frequentist | Bayesian |
| --- | --- | --- |
| Probability means | Long-run frequency of events | Degree of belief, updated by evidence |
| Parameters are | Fixed unknown constants | Random variables with distributions |
| Main outputs | p-values, confidence intervals, point estimates | Posterior distributions, credible intervals |
| Prior knowledge | Not formally included | Included through the prior |
| Question answered | "How surprising is this data if the null is true?" | "How probable is each hypothesis given this data?" |
| Small samples | Can be unstable | Priors stabilise, but influence results |
| Computation | Often closed form | Often needs MCMC sampling |

Neither is "right". With lots of data and weak priors they usually agree numerically. Bayesian methods shine with small data, prior knowledge, hierarchical structure (many groups with few observations each) and when decision-makers want probabilities of hypotheses and expected losses.

### Bayesian A/B testing

In a classic A/B test you compare conversion rates of variants A and B. The Bayesian version models each rate with a Beta prior, updates with the observed conversions and visitors, and gets two posteriors, `p_A` and `p_B`. Then you simply draw many samples from each and compute quantities of interest:

- **P(B > A)**: the probability B really has a higher rate.
- The posterior of the **difference** `p_B - p_A` and its credible interval.
- The **expected loss** of choosing B: the average amount you would lose if B is actually worse. Many teams ship when P(B > A) is high *and* expected loss is below a tolerance.

Advantages: the answer is direct, there is no fixed sample size required in principle, and you can include prior knowledge from earlier tests. Caveat: **peeking** (checking after every visitor and stopping as soon as the result looks good) still inflates the false-positive rate if you use a fixed probability cutoff as the stopping rule, so pre-register the stopping rule or use decision-theoretic rules. See [[inferential-statistics]] for the frequentist counterpart.

### MCMC and PyMC

When there is no conjugate shortcut, we approximate the posterior with **samples**. **MCMC** (Markov chain Monte Carlo) algorithms wander through parameter space so that the amount of time spent in each region is proportional to its posterior probability. The modern default is **NUTS** (No-U-Turn Sampler), a form of Hamiltonian Monte Carlo that uses gradients to move efficiently. After sampling, the draws *are* the posterior: a mean, an interval, or P(B > A) is just a calculation on the draws.

**PyMC** (version 5.x) is the main Python library: you write the model with `with pm.Model():`, declare priors as random variables, attach the data using `observed=`, and call `pm.sample()`. It returns an **InferenceData** object that **ArviZ** summarises and plots. Always check **diagnostics**:

- **R-hat** (`r_hat`): should be close to 1.00 (below about 1.01) across several chains.
- **Effective sample size** (`ess_bulk`, `ess_tail`): how many independent draws you effectively have; hundreds or more.
- **Divergences**: warnings that the sampler hit trouble regions; the posterior may be unreliable until the model is reparameterised.
- **Posterior predictive checks** (`pm.sample_posterior_predictive`): simulate data from the fitted model and compare with the real data to see whether the model is plausible.

```mermaid
flowchart TD
  A["Define priors and<br/>likelihood"] --> B["pm.sample: NUTS<br/>runs several chains"]
  B --> C["Check r_hat, ESS,<br/>divergences"]
  C --> D{"Healthy?"}
  D -->|no| E["Reparameterise or<br/>tighten priors"]
  E --> A
  D -->|yes| F["Posterior predictive<br/>check"]
  F --> G["Summarise: means,<br/>intervals, P(B>A)"]
```

## Example

### Example 1: Bayes' theorem on a medical test (pure Python)

A disease affects 1% of people. The test detects it 99% of the time (sensitivity) and is correct on healthy people 95% of the time (specificity). If you test positive, what is the chance you are ill?

```python
prevalence = 0.01      # prior: 1% of people have the disease
sensitivity = 0.99     # likelihood: P(positive | disease)
specificity = 0.95     # P(negative | no disease)

p_pos_given_d = sensitivity
p_pos_given_not_d = 1 - specificity                      # false positive rate = 0.05
evidence = p_pos_given_d * prevalence + p_pos_given_not_d * (1 - prevalence)
posterior = p_pos_given_d * prevalence / evidence        # Bayes' theorem

print(f"P(positive test) = {evidence:.4f}")
print(f"P(disease | positive) = {posterior:.4f}")

# Sequential updating: use yesterday's posterior as today's prior (second independent test)
prior2 = posterior
evidence2 = sensitivity * prior2 + (1 - specificity) * (1 - prior2)
print(f"after a second positive: {sensitivity * prior2 / evidence2:.4f}")
```

Expected output:

```text
P(positive test) = 0.0594
P(disease | positive) = 0.1667
after a second positive: 0.7984
```

Only about 17% of positives are truly ill, because healthy people are so numerous that 5% of them outnumber the 99% of the few ill ones. A second independent positive lifts the probability to about 80%.

### Example 2: Conjugate Beta-Binomial update and prior sensitivity (pure Python)

Seven heads in ten flips. Compare three priors, then get a credible interval by sampling from the posterior.

```python
import random

# Prior Beta(a, b) + data (k successes in n trials) -> posterior Beta(a + k, b + n - k)
k, n = 7, 10                                  # 7 heads in 10 flips
for a, b, label in [(1, 1, "flat prior"), (2, 2, "weak prior"), (20, 20, "strong fair-coin prior")]:
    post_a, post_b = a + k, b + n - k         # conjugate update: just add counts
    mean = post_a / (post_a + post_b)         # posterior mean of a Beta
    print(f"{label:22s} posterior Beta({post_a},{post_b})  mean={mean:.3f}")

random.seed(1)
post_a, post_b = 2 + k, 2 + n - k             # weak prior case: Beta(9, 5)
draws = sorted(random.betavariate(post_a, post_b) for _ in range(100_000))
lo, hi = draws[2_500], draws[97_500]          # 2.5th and 97.5th percentiles
print(f"95% credible interval for P(heads): [{lo:.3f}, {hi:.3f}]")
print("P(coin favours heads, p > 0.5) =", round(sum(d > 0.5 for d in draws) / len(draws), 3))
```

Expected output:

```text
flat prior             posterior Beta(8,4)  mean=0.667
weak prior             posterior Beta(9,5)  mean=0.643
strong fair-coin prior posterior Beta(27,23)  mean=0.540
95% credible interval for P(heads): [0.387, 0.861]
P(coin favours heads, p > 0.5) = 0.869
```

(The last two lines come from random sampling, so a different seed changes the third decimal.) The strong prior, equivalent to 40 imaginary flips, dominates the 10 real ones and holds the estimate near 0.5; the flat prior follows the data. The wide interval honestly says 10 flips cannot settle the question.

### Example 3: Bayesian A/B test by sampling, then the same model in PyMC

Variant A converted 120 of 2,400 visitors (5.0%), variant B 150 of 2,400 (6.25%). With flat priors the posteriors are `Beta(121, 2281)` and `Beta(151, 2251)`.

```python
import random
random.seed(42)
N = 100_000
# Posterior samples for each variant: Beta(1 + conversions, 1 + non-conversions)
a = [random.betavariate(1 + 120, 1 + 2400 - 120) for _ in range(N)]
b = [random.betavariate(1 + 150, 1 + 2400 - 150) for _ in range(N)]

print("P(B beats A) =", round(sum(y > x for x, y in zip(a, b)) / N, 3))
diff = sorted(y - x for x, y in zip(a, b))
print(f"mean difference = {sum(diff)/N:.4f}")
print(f"95% credible interval = [{diff[int(0.025*N)]:.4f}, {diff[int(0.975*N)]:.4f}]")
lift = sorted(y / x - 1 for x, y in zip(a, b))
print(f"median relative lift = {lift[N//2]:.1%}")
```

Expected output:

```text
P(B beats A) = 0.97
mean difference = 0.0125
95% credible interval = [-0.0005, 0.0256]
median relative lift = 24.9%
```

B is probably better (97%), with a typical gain of 1.25 percentage points, but the interval barely touches zero, so a careful team might gather more data or weigh the expected loss before shipping. The same model in PyMC (5.x), which scales to far richer models:

```python
# pip install pymc arviz
import pymc as pm
import arviz as az

with pm.Model():
    p_a = pm.Beta("p_a", alpha=1, beta=1)                       # prior for A
    p_b = pm.Beta("p_b", alpha=1, beta=1)                       # prior for B
    pm.Binomial("obs_a", n=2400, p=p_a, observed=120)           # likelihood for A
    pm.Binomial("obs_b", n=2400, p=p_b, observed=150)           # likelihood for B
    pm.Deterministic("diff", p_b - p_a)                         # derived quantity
    idata = pm.sample(2000, tune=1000, chains=4, random_seed=0) # NUTS sampling

print(az.summary(idata, var_names=["p_a", "p_b", "diff"], hdi_prob=0.95))
print("P(B > A) =", float((idata.posterior["diff"] > 0).mean()))
```

Expected output (approximate; digits vary with version and seed):

```text
        mean     sd  hdi_2.5%  hdi_97.5%  ...  ess_bulk  r_hat
p_a    0.050  0.004     0.042      0.059  ...    ~8000    1.0
p_b    0.063  0.005     0.053      0.073  ...    ~8000    1.0
diff   0.012  0.006    -0.000      0.025  ...    ~8000    1.0
P(B > A) = 0.97
```

Agreement with the pure-Python sampler confirms the setup; here the conjugate maths makes MCMC unnecessary, but the PyMC code keeps working when you add covariates, hierarchies or non-conjugate priors.

## Pitfalls

- **Treating the prior as "bias to eliminate".** Every analysis makes assumptions; Bayesian ones are explicit. Fix: state the prior, use weakly informative defaults, and run a sensitivity analysis.
- **Confusing P(D | H) with P(H | D).** "The test is 99% accurate" does not mean a positive result is 99% likely to be correct (the base-rate fallacy). Fix: always write out the prior and use Bayes' theorem.
- **Interpreting credible and confidence intervals the same way.** Only the credible interval supports "95% probability the parameter is in here". Fix: use the correct language for the method you used.
- **Trusting MCMC output without diagnostics.** Bad chains give confident wrong answers. Fix: run multiple chains, check `r_hat` near 1.00, adequate ESS, no divergences, and run posterior predictive checks.
- **Flat priors everywhere.** A flat prior on a scale that spans many orders of magnitude is not "neutral" and can produce silly posteriors with little data. Fix: use weakly informative priors on a sensible scale, usually after standardising variables.
- **Peeking in A/B tests.** Stopping at the first moment P(B > A) crosses 95% overstates certainty. Fix: decide the stopping rule in advance, require a minimum sample, and consider expected loss.
- **Ignoring model fit.** A posterior is only as good as the model. Fix: compare posterior predictive simulations with actual data.

> **Note:** "Bayesian" and "frequentist" are tools, not teams. Many practitioners use both: frequentist methods for quick, well-understood tests, Bayesian methods when they need probabilities of hypotheses, prior information or hierarchical models.

## Revision questions

<details>
<summary>State Bayes' theorem and name each term.</summary>

P(H | D) = P(D | H) * P(H) / P(D). P(H) is the prior, the belief before data; P(D | H) is the likelihood, how probable the data are if H is true; P(D) is the evidence, a normalising constant; P(H | D) is the posterior, the updated belief. In practice the posterior is proportional to likelihood times prior.

</details>

<details>
<summary>Why does a positive result from a 99% accurate test often mean only a small chance of disease?</summary>

Because of the base rate. If the disease is rare (1%), the healthy majority produces more false positives (5% of 99%) than the ill minority produces true positives (99% of 1%). The posterior combines the likelihood with the low prior, giving about 17% in the example, not 99%.

</details>

<details>
<summary>What is a conjugate prior? Give an example.</summary>

A prior whose posterior is in the same distribution family after seeing data under a given likelihood, giving a closed-form update. A Beta(a, b) prior with binomial data (k successes in n trials) gives a Beta(a + k, b + n - k) posterior, so updating is just adding counts.

</details>

<details>
<summary>How is a credible interval different from a confidence interval?</summary>

A 95% credible interval contains the parameter with 95% posterior probability given the data and prior. A 95% confidence interval is a procedure that captures the fixed true value in 95% of repeated experiments, so a single computed interval does not carry that probability statement.

</details>

<details>
<summary>How would you run a Bayesian A/B test on conversion rates?</summary>

Give each variant a Beta prior (for example Beta(1,1)), update with conversions and visitors to get Beta posteriors, draw many samples from both, and compute P(B > A), the posterior of the difference with a credible interval, and optionally the expected loss of picking B. Pre-define the stopping and decision rule to avoid peeking bias.

</details>

<details>
<summary>What do you check after running MCMC in PyMC?</summary>

R-hat close to 1.00 across several chains, large enough effective sample sizes, no divergences, and trace plots that look well mixed. Then run posterior predictive checks to see whether data simulated from the model resembles the real data, and test sensitivity to priors.

</details>

## Related

- [[probability]] for conditional probability and distributions that Bayes builds on
- [[inferential-statistics]] for the frequentist approach and A/B testing basics
- [[descriptive-statistics]] for summarising the posterior draws
- [[regularization]] for priors seen as penalties on coefficients
- [[linear-regression]] for the model that Bayesian regression extends
- [[math-for-data-science]] for the wider mathematical toolkit
- [[cross-validation-tuning]] for Bayesian optimisation of hyperparameters, a related but distinct use of the idea
