---
title: "Kelly criterion"
summary: "The bet size that maximises long-run compound growth: the formula f* = W − (1 − W)/R, where it comes from (maximising log growth), a simulation of quarter, half, full and double Kelly, the continuous mu over sigma-squared version, estimation error, and why traders use a small fraction."
parent: risk-management
order: 70
level: advanced
tags: [trading, risk-management, kelly, position-sizing, python]
updated: 2026-12-09
sources:
  - https://homepage.sns.it/marmi/esameIUE/kelly.pdf
  - https://sites.oxy.edu/lengyel/M330/thorp/paper.htm
  - https://www.stat.berkeley.edu/~aldous/157/Papers/Good_Bad_Kelly.pdf
  - https://rpc.cfainstitute.org/blogs/enterprising-investor/2018/the-kelly-criterion-you-dont-know-the-half-of-it
  - https://en.wikipedia.org/wiki/Kelly_criterion
---

## TL;DR

The **Kelly criterion** (J. L. Kelly Jr., 1956) is the fraction of capital to risk on each bet that maximises the long-run **compound growth rate**. For a trade that loses 1R or wins R times that: **f\* = W − (1 − W) ÷ R**, where f\* is the fraction of equity *risked* (lost if the stop is hit). Betting less than Kelly gives up a little growth for a lot less risk; betting more than Kelly gives *more* risk and *less* growth, and at about twice Kelly growth falls to zero. Because you never know W and R precisely, and full Kelly is a stomach-churning ride (about a 50% chance of halving your money at some point), practitioners use **fractional Kelly** (half or less) as an upper limit, not a target.

## Explained simply

### The problem, before any jargon

Suppose you have found a trade that wins slightly more often than it loses. You know you should take it. The harder question is **how much** to put on each trade.

- Bet too little and your edge barely moves your account.
- Bet everything and one loss wipes you out, no matter how good the edge.
- Bet "a lot but not everything" and something surprising happens: you can lose money over time even though every single bet favours you.

The **Kelly criterion**, published by J. L. Kelly Jr. in 1956, answers the question precisely: it is the fraction of your money to risk on each bet that makes your account grow fastest over many bets. It also explains why most professionals deliberately bet well below that number.

### The picture to keep in your head

Imagine a game with a bent coin that lands heads 55% of the time. Each round you choose what share of your current money to bet. Heads, you win the amount you bet; tails, you lose it. You play many rounds, always betting a share of whatever you have *now*.

- The **win probability** is called **W** (here 0.55).
- The **payoff ratio** is called **R**: how much you win for every 1 you lose. Even money means R = 1. In trading terms, if your stop loss costs you 1 unit of risk and your target pays 2, R = 2.
- The fraction you bet is **f**. In trading, f is the share of your account you would **lose** if the stop is hit, not the size of the position.
- Kelly's answer is **f\* = W − (1 − W) ÷ R**. For the coin: 0.55 − 0.45 ÷ 1 = **0.10**, so bet 10% of your money each round.
- The **edge** is how much you expect to make per unit risked: W × R − (1 − W). If the edge is zero or negative, Kelly says bet nothing.

The key insight is that wealth **multiplies**. A win at 10% multiplies your money by 1.10; a loss multiplies it by 0.90. Losses hurt more than equal gains help: 1.10 × 0.90 = 0.99, so a win followed by a loss leaves you 1% down. At 50% bets, a win and a loss give 1.5 × 0.5 = 0.75, a 25% loss. The bigger the bet, the bigger this drag. Kelly is the size where the edge outweighs the drag by the largest margin.

### Step by step: twenty flips, seven bet sizes

Start with ₹1,00,000 and play 20 rounds of the 55% coin. Suppose you get exactly the expected-ish result: 11 heads and 9 tails. Because wealth multiplies, the order of wins and losses does not matter, only the count. Final wealth = 1,00,000 × (1 + f)^11 × (1 − f)^9.

1. **f = 0%**: you never bet. You end with **₹1,00,000**.
2. **f = 5%** (half Kelly): 1.05^11 × 0.95^9. You end with about **₹1,07,794**.
3. **f = 10%** (full Kelly): 1.10^11 × 0.90^9. You end with about **₹1,10,536**, the best of the lot.
4. **f = 20%** (twice Kelly): 1.20^11 × 0.80^9. You end with about **₹99,725**, slightly **below** where you started, even though you won more flips than you lost.
5. **f = 30%**: about **₹72,320**. A favourable game, and you lost over a quarter of your money.
6. **f = 50%**: about **₹16,894**.
7. **f = 100%**: the first tails takes everything. **₹0**.

| Fraction bet | Multiple of Kelly | Final wealth after 11 wins, 9 losses |
| --- | --- | --- |
| 0% | 0 | ₹1,00,000 |
| 5% | 0.5× | ₹1,07,794 |
| 10% | 1× | ₹1,10,536 |
| 20% | 2× | ₹99,725 |
| 30% | 3× | ₹72,320 |
| 50% | 5× | ₹16,894 |
| 100% | 10× | ₹0 |

Three lessons from one table. Growth peaks at Kelly. Betting **twice Kelly** gives roughly **zero** growth. And half Kelly keeps most of the growth (₹7,794 of the ₹10,536 gain here) while risking only half as much per round.

### Why traders use a fraction of Kelly

**First, the ride is brutal.** Even when your edge is real, full Kelly swings wildly. A standard result says a full-Kelly bettor has about a **50%** chance of seeing their account halve at some point. At half Kelly that falls to about **12.5%**, while keeping about **75%** of the growth rate. Most people (and most brokers' margin rules) cannot sit through repeated 50% drops.

**Second, you never really know W and R.** You estimate them from past trades, and estimates are noisy. With 100 trades and a 55% observed win rate, the true rate could easily be anywhere from 45% to 65%. If you size at 10% for a coin you think is 55% but is really 52%, you are betting about two and a half times the true Kelly amount, and you slowly lose money despite a genuine edge. At 5%, you still grow. Betting a fraction of Kelly is insurance against your own optimism.

**Third, real trades are messier than coins.** Price gaps can blow through a stop and lose several times the planned amount. Several open trades on related stocks act like one big bet. Both push the safe size lower still.

### Risk fraction versus position size

Kelly's f is the money you **lose at the stop**, not the amount you invest. If Kelly (or your fraction of it) says risk 2% and your stop is 4% below the entry price, the position is worth 2% ÷ 4% = **50%** of your account. Mixing these two up is the most common mistake in articles about Kelly.

### How you will use this

- Compute Kelly from your trade journal: W = win rate, R = average win ÷ average loss.
- Redo it with a pessimistic W (a few points lower) to allow for estimation error.
- Take a quarter to a half of that pessimistic figure as an absolute **ceiling**, then apply your normal risk limit (often 1 to 2% per trade), whichever is smaller.
- If your current risk per trade is above half of Kelly, you are taking more risk for less growth: cut it.
- If Kelly comes out at zero or negative, you have no measurable edge: do not trade the strategy.

## Core idea

[[position-sizing]] introduced the formula and a quick example. This topic explains *why* it works, what it costs, and how badly it breaks when your inputs are wrong.

### What Kelly maximises

If you risk a fraction f of equity on each of many trades, your final wealth is the *product* of many factors like (1 + fR) and (1 − f). Products are awkward, so take logs: the **log growth per trade** is the average of the log factors:

```text
g(f) = W × ln(1 + f × R) + (1 − W) × ln(1 − f)
```

Over n trades, wealth grows roughly like e^(n × g). Maximising g maximises the **median** (typical) outcome and, over a long enough run, beats any other fixed-fraction strategy with probability approaching 1. Note it does *not* maximise the average outcome; maximising the average would mean betting everything every time, which almost surely ends in ruin.

### Deriving the formula

Set the derivative of g to zero:

```text
dg/df = W × R / (1 + f R) − (1 − W) / (1 − f) = 0
W R (1 − f) = (1 − W)(1 + f R)
W R − W R f = 1 − W + f R − W f R
W R − (1 − W) = f R
f* = W − (1 − W) / R
```

| Term | Meaning |
| --- | --- |
| **W** | Win probability |
| **R** | Payoff ratio: average win ÷ average loss, in R-multiples |
| **f\*** | Fraction of equity to **risk** (the amount lost if the stop is hit), not the position value |
| **Edge** | W × R − (1 − W), the expectancy in R. Kelly = edge ÷ R ("edge over odds") |

If the edge is zero or negative, f\* ≤ 0: Kelly says do not trade.

> **Note:** f\* is the fraction of equity that you *lose* when the trade fails. If your stop is 4% below entry and f\* = 2%, the position value is 2% ÷ 4% = 50% of equity. A CFA Institute blog post (Bochman, 2018) points out that many articles confuse these two quantities.

### The growth curve

For W = 0.55, R = 1 (f\* = 10%), growth per trade at multiples of Kelly:

| Sizing | f (risk per trade) | g per trade | Share of max growth |
| --- | --- | --- | --- |
| 1/4 Kelly | 2.5% | 0.00219 | 44% |
| 1/2 Kelly | 5% | 0.00375 | 75% |
| Full Kelly | 10% | 0.00501 | 100% |
| 1.5× Kelly | 15% | 0.00374 | 75% |
| 2× Kelly | 20% | −0.00014 | about 0% |
| 2.5× Kelly | 25% | −0.00673 | negative |

```mermaid
flowchart LR
    U["Under-bet (below Kelly)"] --> K["Full Kelly: max growth"]
    K --> O["Over-bet (1x to 2x Kelly)"]
    O --> Z["About 2x Kelly: zero growth"]
    Z --> L["Beyond 2x: shrinking wealth"]
    U -.- U1["Less growth, much less risk"]
    O -.- O1["Less growth AND more risk"]
```

The curve is roughly symmetric near the top: half Kelly and 1.5× Kelly give the same growth, but 1.5× has far larger drawdowns. Since errors in estimating your edge can push you either side, it is much safer to aim low. MacLean, Thorp and Ziemba ("Good and bad properties of the Kelly criterion") note that betting exactly twice Kelly drives the growth rate to (approximately) the risk-free rate.

### The pain of full Kelly

A standard result for the continuous-time approximation: if you bet c times the Kelly fraction, the probability that your wealth *ever* falls to a fraction x of its starting value is about **x^(2/c − 1)**.

| Sizing | P(ever halve, x = 0.5) | P(ever lose 30%, x = 0.7) |
| --- | --- | --- |
| 1/4 Kelly (c = 0.25) | 0.8% | 8.2% |
| 1/2 Kelly (c = 0.5) | 12.5% | 34% |
| Full Kelly (c = 1) | 50% | 70% |
| 2× Kelly (c = 2) | 100% | 100% |

Full Kelly is a coin flip on halving. Half Kelly keeps 75% of the growth and cuts the halving risk to 1 in 8. That trade-off is the main reason **fractional Kelly** is the professional norm. The exact fixed-fractional calculation in [[risk-of-ruin]] gives the same 50% and about 12.4% figures.

### The continuous version: leverage on an asset

For an asset with expected excess return μ (above the risk-free rate) and volatility σ, the Kelly *exposure* (position value ÷ equity) is approximately:

```text
f* = μ / σ²
```

Example with hypothetical numbers for an S&P 500 index fund: μ = 5% a year, σ = 18%. f\* = 0.05 ÷ 0.0324 ≈ **1.54**, i.e. 154% exposure (leveraged). But if μ is really 2%, f\* = 0.62; if 8%, f\* = 2.47. Nobody knows the equity risk premium to within a few percentage points, so the "optimal" leverage spans 0.6× to 2.5×. This is estimation error in its purest form.

### Estimation error: the real problem

Kelly assumes you know W and R. You don't. With 100 trades and an observed 55% win rate, the standard error is √(0.55 × 0.45 ÷ 100) ≈ **5 percentage points**, so the true rate could plausibly be anywhere from about 45% to 65%. With 500 trades it is still about ±2.2 points.

Suppose you size at f = 10% (Kelly for W = 0.55, R = 1), but the truth is different:

| True W | True Kelly | g at f = 10% | g at f = 5% (half) |
| --- | --- | --- | --- |
| 0.50 | 0% | −0.0050 (losing) | −0.0013 (losing slowly) |
| 0.52 | 4% | −0.0010 (losing) | +0.0008 (growing) |
| 0.55 | 10% | +0.0050 | +0.0038 |
| 0.58 | 16% | +0.0110 | +0.0068 |

A 3-point overestimate of the win rate turns full Kelly into a losing strategy, while half Kelly still grows. Fractional Kelly is insurance against your own optimism.

## Example

### Worked numbers: from Kelly to a position

A swing strategy has a 50-trade backtest with W = 0.50 and R = 2.0.

1. Kelly: f\* = 0.50 − 0.50 ÷ 2 = **0.25** (risk 25% per trade). Clearly not usable.
2. Shrink for estimation error: with 50 trades the win rate has a standard error of √(0.25 ÷ 50) ≈ 7 points. At W = 0.43 (one standard error down), f\* = 0.43 − 0.57 ÷ 2 = **0.145**.
3. Fractional Kelly: quarter of that pessimistic figure ≈ **3.6%**.
4. Apply your hard cap (say 1–2% per trade from [[risk-management]]): risk **1.5%**. Kelly confirms you are well below the growth-maximising level; it does not set your size.

Converting to orders (education only):

- **Indian stock**, equity ₹10,00,000, risk 1.5% = ₹15,000. Entry ₹1,000, stop ₹960, risk per share ₹40. Quantity = 15,000 ÷ 40 = **375 shares** (position value ₹3,75,000, 37.5% of equity).
- **Nifty futures**, lot size 65 (from January 2026), stop 150 points: risk per lot = 150 × 65 = ₹9,750. Lots = 15,000 ÷ 9,750 = 1.54, round down to **1 lot** (actual risk ₹9,750, about 1%).
- **US stock**, equity $40,000, risk 1.5% = $600. Entry $80, stop $76, risk $4 per share: **150 shares**.

### Python: full vs fractional Kelly simulation

```python
import numpy as np

p, R = 0.55, 1.0                      # win rate, payoff ratio (win = 1R, loss = 1R)
kelly = p - (1 - p) / R               # 0.10 -> risk 10% of equity per trade
rng = np.random.default_rng(2026)
wins = rng.random((10_000, 500)) < p  # 10,000 paths x 500 trades, same luck for every sizing

print(f"Full Kelly f* = {kelly:.2f}")
print("sizing      risk/trade  median_x  p10_x   P(end<start)  median_maxDD  P(maxDD>=50%)")
for name, mult in [("1/4 Kelly", 0.25), ("1/2 Kelly", 0.5), ("Full Kelly", 1.0), ("2x Kelly", 2.0)]:
    f = mult * kelly
    factors = np.where(wins, 1 + f * R, 1 - f)          # equity multiplier per trade
    equity = np.cumprod(factors, axis=1)
    final = equity[:, -1]
    peak = np.maximum.accumulate(equity, axis=1)
    max_dd = (1 - equity / peak).max(axis=1)
    print(f"{name:<11} {f:>9.1%} {np.median(final):>9.2f} {np.percentile(final, 10):>6.2f}"
          f" {np.mean(final < 1):>12.1%} {np.median(max_dd):>13.1%} {np.mean(max_dd >= 0.5):>14.1%}")
```

Expected output (NumPy 2.x, seed 2026):

```text
Full Kelly f* = 0.10
sizing      risk/trade  median_x  p10_x   P(end<start)  median_maxDD  P(maxDD>=50%)
1/4 Kelly        2.5%      2.99   1.48         2.9%         30.1%           3.8%
1/2 Kelly        5.0%      6.53   1.61         5.1%         53.0%          60.1%
Full Kelly      10.0%     12.23   0.74        13.3%         82.6%          99.9%
2x Kelly        20.0%      0.93   0.00        50.7%         99.3%         100.0%
```

How to read it:

- **Median final wealth** peaks at full Kelly (×12.2, matching e^(500 × 0.00501) ≈ 12.2), as theory says.
- But the **10th percentile** is better at half Kelly (×1.61) than full Kelly (×0.74): the unlucky full-Kelly trader ends *below* where they started despite a real edge.
- **Drawdowns**: the median full-Kelly path suffers an 83% peak-to-trough fall at some point within 500 trades. Almost no human or broker margin policy survives that.
- **2× Kelly**: median wealth is *below* the start despite a 10% edge per trade. Over-betting destroyed the edge.
- Even quarter Kelly here is 2.5% risk per trade with a ~30% median max drawdown, which is why many traders sit below quarter Kelly in practice.

And remember this simulation *knows* the true edge. In reality the uncertainty in the edge pushes the sensible fraction even lower.

## Pitfalls

- **Treating f\* as position size.** Kelly gives the fraction to *risk*. A 10% Kelly with a 5% stop is a 200% (leveraged) position, not a 10% position.
- **Feeding in backtest numbers.** Backtests overstate edge (overfitting, look-ahead, ignored costs; see [[backtesting-pitfalls]]). Kelly applied to an inflated edge over-bets, which is the worst side of the growth curve.
- **Ignoring fat tails and gaps.** The formula assumes a loss is exactly 1R. Overnight gaps, limit moves and option-writing blow-ups can lose many R at once. For such payoffs, the simple formula overstates the safe size.
- **Ignoring correlation.** Kelly for one bet is not Kelly for five correlated bets at once. Three trades at "Kelly each" on related stocks are one over-sized bet. Total open risk must be considered together ([[correlation-and-portfolio-risk]]).
- **Assuming a stable edge.** Win rates drift as markets change. A Kelly fraction from last year's regime may be wrong this year.
- **Using Kelly to justify big bets.** The most common misuse: "Kelly says 15%, so 5% is conservative." With realistic uncertainty, it isn't. Most retail traders have no proven edge at all (SEBI found about 91% of individual F&O traders lost money in FY25 and about 88% in FY26), and Kelly with zero edge is zero.

> **Note:** Use Kelly as a ceiling and a sanity check: "my risk per trade is well below half of a pessimistic Kelly estimate". If your current size is above that, you are taking more risk for less growth.

## Revision questions

<details>
<summary>Write the Kelly formula for a trade with win rate W and payoff ratio R, and compute it for W = 0.40, R = 2.5.</summary>

f\* = W − (1 − W) ÷ R. For W = 0.40, R = 2.5: f\* = 0.40 − 0.60 ÷ 2.5 = 0.40 − 0.24 = 0.16, i.e. risk 16% of equity per trade (in theory). Half Kelly would be 8%, still well above typical 1–2% risk limits.

</details>

<details>
<summary>What quantity does Kelly maximise, and why not maximise expected (average) wealth instead?</summary>

It maximises the expected logarithm of wealth, equivalently the long-run compound growth rate and the median outcome. Maximising expected wealth means betting everything on every favourable bet, which makes eventual ruin almost certain even though the average is pulled up by a few huge outcomes.

</details>

<details>
<summary>What happens to growth and risk if you bet twice the Kelly fraction?</summary>

Growth falls to about zero (roughly the risk-free rate), while risk and drawdowns are far larger than at Kelly. Beyond twice Kelly, wealth tends to shrink even though each bet has a positive edge.

</details>

<details>
<summary>Give two reasons traders use half Kelly or less.</summary>

First, W and R are estimated with large error, and over-estimating the edge pushes you onto the over-betting side where growth falls and risk soars. Second, full Kelly has extreme drawdowns (about a 50% chance of halving at some point), while half Kelly keeps about 75% of the growth with only about a 12.5% chance of halving.

</details>

<details>
<summary>Kelly says risk 4% of equity. Your stop is 8% below entry. What fraction of equity is the position worth?</summary>

Position value = risk fraction ÷ stop distance = 4% ÷ 8% = 50% of equity. Kelly's f\* is the amount lost at the stop, not the amount invested.

</details>

<details>
<summary>State the continuous-time Kelly formula and explain why it is hard to use for an index fund.</summary>

f\* = μ ÷ σ², the optimal exposure as a multiple of equity, where μ is expected excess return and σ is volatility. For an index the expected excess return is very uncertain (a few percentage points either way), and because σ² is small, that uncertainty swings f\* across a huge range, for example from about 0.6× to 2.5× leverage.

</details>

## Related

- [[position-sizing]]
- [[risk-of-ruin]]
- [[drawdown-management]]
- [[risk-reward-and-expectancy]]
- [[correlation-and-portfolio-risk]]
- [[data-science/probability]]
