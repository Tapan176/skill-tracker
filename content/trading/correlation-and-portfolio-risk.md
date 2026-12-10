---
title: "Correlation and portfolio risk"
summary: "Why several correlated positions are really one bet: correlation and beta, sector and index exposure, beta-adjusted exposure, total portfolio heat, a correlation matrix and VaR in Python, why correlations jump in crises, and what VaR cannot tell you."
parent: risk-management
order: 60
level: advanced
tags: [trading, risk-management, correlation, portfolio, var, python]
updated: 2026-12-09
sources:
  - https://en.wikipedia.org/wiki/Value_at_risk
  - https://corporatefinanceinstitute.com/resources/knowledge/risk-management/value-at-risk-var/
  - https://www.cmegroup.com/education/courses/introduction-to-equity-index-products/hedging-and-risk-management-for-equity-index-futures.html
  - https://econpapers.repec.org/RePEc:bla:jfinan:v:56:y:2001:i:2:p:649-676
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.corr.html
---

## TL;DR

Risk per trade (see [[risk-management]] and [[position-sizing]]) controls one position. **Portfolio risk** asks what happens to all your positions *together*. If your trades are driven by the same factor (the market, a sector, a currency, an interest-rate view), they win and lose together, so five 1% trades can behave like one 5% trade. Measure this with **correlation** and **beta**, add up your **portfolio heat** by theme and by beta-adjusted exposure, and treat tools like **VaR** as a rough "normal bad day" estimate, not a worst case. Correlations tend to rise exactly when markets fall, so diversification is weakest when you need it most.

## Explained simply

### The problem, before any jargon

Most traders learn to limit risk one trade at a time: "never lose more than 1% of my account on a single position". That rule is good, but it hides a trap. Suppose you hold three bank stocks and a Bank Nifty futures contract, each sized to lose at most 1% if its stop-loss is hit. It feels like four separate, small bets. In reality, all four rise and fall mainly on one thing: how the market feels about Indian banks. On a bad central bank policy day, all four stops can be hit together, and the "1% risk" turns into close to 4% in one afternoon.

**Portfolio risk** is the study of what your positions do together. The question is not "how many positions do I have?" but "how many truly independent bets do I have?". This topic gives you the tools to answer that and to cap the total.

### The picture to keep in your head

Imagine you own a chain of ice-cream stalls.

- Five stalls on five streets of the same beach town look like five businesses, but one rainy week closes all of them. They all depend on the same weather. In trading, that shared driver (the overall market, a sector, a currency, interest rates) is a **common factor**, and risk that comes from it is **systematic risk**. Adding more stalls on the same beach does not reduce it.
- Risk unique to one stall (a broken freezer, a rude employee) is **idiosyncratic risk**. That kind really does shrink as you own more unrelated stalls.
- **Correlation** (written ρ, "rho") is the number that says how much two stalls depend on the same weather. It runs from −1 to +1: +1 means they always move together, 0 means no linear relation, −1 means one rises when the other falls (an umbrella stall next to an ice-cream stall). It is computed on daily **returns** (percentage changes), not on prices.
- **Beta** (β) says how strongly one stall reacts to the weather compared with the average. A stall right on the sand might lose 1.3% of sales for every 1% the town's sales drop: β = 1.3. A stall in a covered mall might lose only 0.5%.
- **Portfolio heat** is "if every stall had its worst allowed week at the same time, how much would I lose in total?". In trading: the sum of (entry price minus stop price) times quantity, across all open positions, as a percentage of your account.
- **Value at Risk (VaR)** is "on a normal bad week, how much do I lose?". A 1-day 95% VaR of ₹20,000 means that on about 1 day in 20 you should expect to lose more than ₹20,000. It was estimated from past weather, so it does not know about the cyclone that comes once a decade.

### Step by step: checking a book before adding a trade

Account: ₹10,00,000. Rules: at most 1% risk per trade, 2% per theme, 5% total heat. All numbers are hypothetical teaching values.

1. **Write down each position's risk.** Bank A: entry 1,600, stop 1,560, 250 shares, so 40 × 250 = ₹10,000 (1.0%). Bank B: entry 820, stop 800, 400 shares, so 20 × 400 = ₹8,000 (0.8%). One Bank Nifty futures lot with a stop worth ₹9,000 (0.9%). IT stock C: entry 1,500, stop 1,455, 150 shares, so 45 × 150 = ₹6,750 (0.675%).
2. **Check each trade alone.** Every one is at or under 1%. A per-trade rule alone would say "all fine".
3. **Add up total heat.** 10,000 + 8,000 + 9,000 + 6,750 = ₹33,750, which is 3.4% of equity. Under the 5% cap.
4. **Group by theme.** Bank A, Bank B and the Bank Nifty future are all "Indian banks": 10,000 + 8,000 + 9,000 = ₹27,000, which is 2.7%. Over the 2% cap.
5. **Decide.** Trim one of the bank positions, or skip the next banking idea, even though no single trade broke a rule.

Now a second check on a different, US account of $100,000: $40,000 in a chip stock (β 1.6), $30,000 in a software stock (β 1.2), $30,000 in a utility (β 0.5).

6. **Beta-adjust.** 40,000 × 1.6 + 30,000 × 1.2 + 30,000 × 0.5 = 64,000 + 36,000 + 15,000 = $115,000. This **beta-adjusted exposure** is the book's size in "index-equivalent" dollars.
7. **Translate to a scenario.** If the S&P 500 falls 5%, the expected loss from the market alone is about 0.05 × 115,000 = $5,750, before any stock-specific news.

### Why high correlation means almost no diversification

For two positions of equal size and equal volatility (how much their returns swing), the combined swing is the single-position swing times √((1 + ρ) / 2). At ρ = 0.8, typical for two banks, that is √0.9 ≈ 0.95: you cut risk by only about 5%. At ρ = 0 it is √0.5 ≈ 0.71, a 29% cut. So two highly correlated stocks are, for risk purposes, close to one double-sized position.

### Why correlations betray you in a crash

Correlations are not fixed. Research on international stock markets (Longin and Solnik, 2001) found they rise in strongly falling markets but not in strongly rising ones. In a sell-off, margin calls and forced selling hit almost everything at once, so positions that looked unrelated during a calm year fall together. That is why traders stress-test with high assumed correlations (0.8 to 0.9 between stock positions) and keep total exposure modest, rather than trusting a correlation measured in quiet times.

### What VaR does and does not tell you

VaR gives a threshold, not a worst case. A 95% VaR is exceeded on roughly 13 trading days a year by definition, and it says nothing about how large those losses are. **Expected shortfall** (the average loss on the days worse than VaR) answers that better. VaR built from a calm period understates risk going into a storm, and a stop-loss does not protect you on a day the price gaps straight past it.

### How you will use this

- Tag every position with a theme (sector, factor, idea) and cap risk per theme, not only per trade.
- Sum your open stop risk daily; that number is your heat.
- Multiply position values by beta to see your real market exposure, and how much index futures would hedge it.
- Compute correlations on returns with `DataFrame.corr()`, over both a short and a long window, and respect the worse one.
- Treat VaR as "a normal bad day", look at expected shortfall and past crash days, and size down when correlations climb.

## Core idea

### The problem: one idea, many tickets

A trader who buys HDFC-style private bank A, private bank B, a PSU bank and a Bank Nifty call option feels diversified: four tickets, four stop-losses. But all four depend mostly on one thing, Indian banking sentiment. On a bad RBI policy day all four stops can be hit together. The *number* of positions is not what matters; the number of *independent* bets is.

### Key terms

| Term | Meaning |
| --- | --- |
| **Correlation (ρ, rho)** | A number from −1 to +1 measuring how two return series move together. +1 = in lockstep, 0 = no linear relation, −1 = opposite. Usually computed on daily returns, not prices |
| **Covariance** | Correlation × volatility of A × volatility of B. Correlation is covariance scaled to −1…+1 |
| **Beta (β)** | How much a stock tends to move for a 1% move in a benchmark index. β = cov(stock, index) ÷ var(index). β 1.3 means "about 1.3% for each 1% index move, on average" |
| **Systematic risk** | Risk shared with the whole market (or a sector). Cannot be diversified away by adding more stocks of the same kind |
| **Idiosyncratic risk** | Stock-specific risk (results, management news). Shrinks as you hold more unrelated positions |
| **Gross exposure** | Sum of the absolute value of all positions (longs + shorts) |
| **Net exposure** | Longs − shorts |
| **Beta-adjusted exposure** | Σ (position value × beta). The "index-equivalent" size of your book |
| **Portfolio heat** | Total money at risk if every open stop is hit, as % of equity |
| **Value at Risk (VaR)** | A loss level that should only be exceeded with a small probability over a set horizon, e.g. "1-day 95% VaR = ₹20,000" |
| **Expected shortfall (ES)** | The average loss on the days that are worse than VaR. Also called **CVaR** |

### Correlation in one picture

The diversification benefit of two positions depends on their correlation. For two positions with equal volatility σ and equal weight, the portfolio volatility is:

σ_portfolio = σ × √((1 + ρ) / 2)

| Correlation ρ | Portfolio vol vs a single position | Interpretation |
| --- | --- | --- |
| +1.0 | 100% | No diversification at all |
| +0.8 | 95% | Almost none (two bank stocks) |
| +0.5 | 87% | Some |
| 0.0 | 71% | Real diversification |
| −0.5 | 50% | Strong offset |
| −1.0 | 0% | Perfect hedge (rare in practice) |

The lesson: correlations of 0.7–0.9, common between stocks in the same sector or between an index and its large constituents, give very little risk reduction.

### Ways to measure total exposure

1. **Group by theme.** Tag each position by sector, factor or idea (Indian banks, US mega-cap tech, "rates falling", "rupee weakening"). Cap risk per theme, e.g. 2% of equity.
2. **Beta-adjust.** Convert every equity position to index-equivalent rupees or dollars. A ₹4 lakh position in a β 1.3 stock is ₹5.2 lakh of "Nifty". Long ₹10 lakh of high-beta stocks and short ₹10 lakh of Nifty futures is not market-neutral; it is still net long roughly ₹3 lakh of beta if the stocks average β 1.3.
3. **Sum the heat.** Add up (entry − stop) × quantity across open positions. Many traders cap total heat at 4–6% of equity and correlated-theme heat at about half that.
4. **Estimate a portfolio loss distribution.** VaR and expected shortfall, from history or a model.

```mermaid
flowchart TD
  A["Open positions"] --> B["Tag by theme and sector"]
  A --> C["Compute beta to index"]
  A --> D["Sum stop risk = heat"]
  B --> E{"Theme risk above cap?"}
  C --> F{"Beta-adjusted exposure above cap?"}
  D --> G{"Total heat above cap?"}
  E -->|"yes"| H["Cut size or skip new trade"]
  F -->|"yes"| H
  G -->|"yes"| H
  E -->|"no"| I["New trade allowed"]
  F -->|"no"| I
  G -->|"no"| I
```

### VaR: what it is and what it is not

**Value at Risk** answers: "On a normal bad day, how much could this portfolio lose?" A **1-day 95% VaR** of ₹20,000 means that on about 1 day in 20 you should expect to lose *more* than ₹20,000. Three common ways to estimate it:

| Method | How | Strength | Weakness |
| --- | --- | --- | --- |
| **Historical** | Take the 5th percentile of past daily portfolio returns | No distribution assumption | Only knows the past window; a calm year gives a low VaR |
| **Parametric (variance-covariance)** | 1.645 × portfolio σ × value (95%, normal) | Fast, uses the correlation matrix | Assumes normal returns; real returns have **fat tails** |
| **Monte Carlo** | Simulate many scenarios from a model | Handles options and non-linear payoffs | Only as good as the model |

Limits you must know:

- VaR says nothing about *how bad* the bad days beyond it are. **Expected shortfall** (the average of the worst 5% of days) fixes part of this; bank regulators under the Basel market-risk framework moved from 99% VaR to 97.5% expected shortfall for this reason.
- Scaling 1-day VaR to 10 days by √10 assumes independent, normal returns. Trends, gaps and volatility clustering break that.
- VaR built from a calm period understates risk going into a storm. Volatility and correlation both change.
- A stop-loss does not cap a portfolio's VaR on a gap day. Overnight gaps skip stops (see [[stop-loss-placement]]).

### Correlations rise in crises

Correlations are not constants. Research on international equity markets (Longin and Solnik, *Journal of Finance*, 2001) found that correlation between markets increases in strongly falling (bear) markets, but not in strongly rising ones. Practitioners see the same within one market: in a sell-off, forced selling, margin calls and risk-off flows hit everything at once. Assets that looked unrelated over a calm year can drop together in a week. Rules that follow from this:

- Stress-test with **crisis correlations** (assume 0.8–0.9 between equity positions) rather than the calm-period estimate.
- Use a short lookback (e.g. 60 days) *and* a long one (e.g. 2–3 years including a crash) and respect the worse of the two.
- True offsets are rare. Gold, cash, government bonds and long volatility have sometimes helped in equity crashes, but not reliably every time.

## Example

> **Note:** All prices and returns below are hypothetical and generated for teaching. They are not forecasts or recommendations.

### 1. Worked numbers: heat by theme (India)

Account equity ₹10,00,000. Rule: max 1% risk per trade, max 2% per theme, max 5% total heat.

| Position | Theme | Entry | Stop | Qty | Risk (₹) | Risk % |
| --- | --- | --- | --- | --- | --- | --- |
| Bank A | Indian banks | 1,600 | 1,560 | 250 | 40 × 250 = 10,000 | 1.0% |
| Bank B | Indian banks | 820 | 800 | 400 | 20 × 400 = 8,000 | 0.8% |
| Bank Nifty future (1 lot) | Indian banks | — | — | — | 9,000 | 0.9% |
| IT stock C | Indian IT | 1,500 | 1,455 | 150 | 45 × 150 = 6,750 | 0.675% |

- Total heat = 10,000 + 8,000 + 9,000 + 6,750 = ₹33,750 = **3.4%**: under the 5% cap.
- Banking theme = 10,000 + 8,000 + 9,000 = ₹27,000 = **2.7%**: over the 2% cap. You would trim one of the three bank positions (or skip the next bank idea), even though every single trade respects the 1% rule.

### 2. Worked numbers: beta-adjusted exposure (US)

A $100,000 account holds $40,000 of a semiconductor stock (β 1.6), $30,000 of a software stock (β 1.2) and $30,000 of a utility (β 0.5).

- Gross long = $100,000.
- Beta-adjusted = 40,000 × 1.6 + 30,000 × 1.2 + 30,000 × 0.5 = 64,000 + 36,000 + 15,000 = **$115,000** of S&P 500 equivalent.
- If the S&P 500 drops 5%, the *expected* hit is about 0.05 × 115,000 = **$5,750**, before any stock-specific news. To neutralise the market part you would need to short about $115,000 of index exposure, e.g. via futures (see [[hedging-strategies]]).

### 3. Correlation matrix, beta and VaR in Python

The data are simulated: a market factor, a shared "banking" shock for two bank stocks, an IT stock and a gold-like asset that barely depends on the market.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(7)
n = 250                                   # about one year of trading days
market = rng.normal(0.0004, 0.010, n)     # hypothetical index daily returns
bank_factor = rng.normal(0, 0.008, n)     # shared "banking" shock

rets = pd.DataFrame({
    "NIFTY":  market,
    "BANK_A": 1.2 * market + bank_factor + rng.normal(0, 0.006, n),
    "BANK_B": 1.1 * market + bank_factor + rng.normal(0, 0.006, n),
    "IT_C":   0.8 * market + rng.normal(0, 0.012, n),
    "GOLD":  -0.1 * market + rng.normal(0, 0.008, n),
})

print(rets.corr().round(2))

# Beta of each stock to the index = cov(stock, index) / var(index)
var_m = rets["NIFTY"].var()
betas = rets.drop(columns="NIFTY").apply(lambda s: s.cov(rets["NIFTY"]) / var_m)
print("\nBeta to NIFTY:\n", betas.round(2))

# Portfolio: rupee value held in each stock
value = pd.Series({"BANK_A": 4_00_000, "BANK_B": 3_00_000, "IT_C": 2_00_000, "GOLD": 1_00_000})
beta_exposure = (value * betas).sum()
print(f"\nGross long: Rs {value.sum():,.0f}  Beta-adjusted exposure: Rs {beta_exposure:,.0f}")

# One-day 95% VaR, two ways
w = value / value.sum()
port = rets[value.index] @ w                       # daily portfolio return
hist_var = -np.percentile(port, 5) * value.sum()   # historical: 5th percentile loss
param_var = 1.645 * port.std() * value.sum()       # parametric: normal assumption
print(f"Historical 1-day 95% VaR: Rs {hist_var:,.0f}")
print(f"Parametric 1-day 95% VaR: Rs {param_var:,.0f}")
es = -port[port <= np.percentile(port, 5)].mean() * value.sum()
print(f"Expected shortfall (avg of worst 5% days): Rs {es:,.0f}")
```

Expected output (numpy 2.x, pandas 2.x/3.x; Python prints Western digit grouping, so 1,000,000 = ₹10 lakh):

```text
        NIFTY  BANK_A  BANK_B  IT_C  GOLD
NIFTY    1.00    0.80    0.75  0.48 -0.02
BANK_A   0.80    1.00    0.85  0.42 -0.04
BANK_B   0.75    0.85    1.00  0.38 -0.07
IT_C     0.48    0.42    0.38  1.00 -0.05
GOLD    -0.02   -0.04   -0.07 -0.05  1.00

Beta to NIFTY:
 BANK_A    1.32
BANK_B    1.19
IT_C      0.72
GOLD     -0.02
dtype: float64

Gross long: Rs 1,000,000  Beta-adjusted exposure: Rs 1,026,944
Historical 1-day 95% VaR: Rs 20,422
Parametric 1-day 95% VaR: Rs 18,598
Expected shortfall (avg of worst 5% days): Rs 24,836
```

How to read it:

- BANK_A and BANK_B correlate at 0.85: for risk purposes, treat them as one position.
- The ₹10 lakh book behaves like about ₹10.3 lakh of Nifty because the two banks have β above 1, even though 10% sits in a near-zero-beta asset.
- Historical VaR is higher than parametric VaR, and expected shortfall is higher still: the worst days are worse than a normal curve suggests, even in simulated data with a few unlucky draws.
- In real data, recompute these on a rolling window (`rets.rolling(60).corr()`) and watch how correlations change around sell-offs.

## Pitfalls

- **Counting tickets instead of bets.** Five stocks in one sector, or a stock plus a call option on the same stock, are one bet. Tag positions by theme and cap theme risk.
- **Correlating prices instead of returns.** Two trending price series show high correlation even if unrelated. Always use returns (percentage or log changes).
- **Trusting calm-period correlations.** Correlations jump in crashes. Stress-test with high correlations, and keep total heat modest.
- **Treating VaR as the maximum loss.** 95% VaR is exceeded about 13 trading days a year by definition, and says nothing about how big those losses are. Look at expected shortfall and at historical worst days.
- **Ignoring derivatives and leverage.** An option's exposure is its delta × underlying value, not its premium (see [[options-greeks]]). One Nifty futures lot (65 units from January 2026) is about ₹16 lakh of exposure at 25,000, far more than its margin.
- **Forgetting hidden common factors.** Exporters all depend on the rupee; rate-sensitive sectors (banks, real estate, autos on finance) all depend on the RBI; US growth stocks all depend on bond yields.
- **Beta is unstable.** Betas from one year can differ a lot from the next. Use them as rough sizing guides, not precise hedge ratios.

> **Note:** Diversification works best against stock-specific risk and worst against market-wide crashes. The only reliable defence against the second is smaller total exposure (or an explicit hedge).

## Revision questions

<details>
<summary>Why are four 1%-risk trades in Indian bank stocks not 4% of diversified risk?</summary>

Bank stocks have high correlation (often 0.7–0.9) because they share drivers like RBI policy and credit sentiment. They tend to hit their stops on the same day, so the combined position behaves like one bet of close to 4%. Cap risk per theme (e.g. 2%) and size each position down.

</details>

<details>
<summary>How do you calculate beta-adjusted exposure, and why is it useful?</summary>

Multiply each position's value by its beta to the index and add them up: Σ(value × β). It converts a mixed book into an "index-equivalent" amount, which tells you how much you gain or lose for a given index move and how much index futures you would need to hedge the market component.

</details>

<details>
<summary>What does "1-day 95% VaR of ₹20,000" mean, and what does it not tell you?</summary>

On about 95% of days the loss should be less than ₹20,000; on about 1 day in 20 it will be more. It does not tell you how much more on those bad days, and it is estimated from past data or a model that may not match future conditions. Expected shortfall (average loss beyond VaR) and stress tests fill some of the gap.

</details>

<details>
<summary>What happens to correlations between risky assets during market crashes, and what should a trader do about it?</summary>

They tend to rise: forced selling and risk-off flows push most risky assets down together, so diversification shrinks when it is most needed. Stress-test with high correlations, cap total heat and beta-adjusted exposure, and do not rely on calm-period correlation estimates.

</details>

<details>
<summary>Two positions have equal size and volatility. How much does diversification reduce risk if their correlation is 0.8 versus 0?</summary>

Portfolio vol = σ × √((1 + ρ) / 2). At ρ = 0.8 that is √0.9 ≈ 0.95, only a 5% reduction. At ρ = 0 it is √0.5 ≈ 0.71, a 29% reduction. High correlation leaves almost no diversification benefit.

</details>

## Related

- [[risk-management]]
- [[position-sizing]]
- [[hedging-strategies]]
- [[drawdown-management]]
- [[options-greeks]]
- [[data-science/pandas-dataframes]]
