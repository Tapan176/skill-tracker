---
title: "Risk-reward and expectancy"
summary: "Measuring trades in R-multiples, how win rate and reward-to-risk trade off, the expectancy formula and breakeven win rate, why costs matter, and drawdown maths showing that a loss needs a bigger gain to recover."
parent: risk-management
order: 30
level: beginner
tags: [trading, risk-management, expectancy, r-multiple]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
  - https://www.cmegroup.com/education/courses/trade-and-risk-management/the-2-percent-rule
  - https://en.wikipedia.org/wiki/Kelly_criterion
  - https://www.sebi.gov.in/media-and-notifications/press-releases/sep-2024/updated-sebi-study-reveals-93-of-individual-traders-incurred-losses-in-equity-fando-between-fy22-and-fy24-aggregate-losses-exceed-1-8-lakh-crores-over-three-years_86906.html
---

## TL;DR

Measure every trade in **R**, where 1R is the amount you risked. A trade that makes twice its risk is +2R; a full stop-out is −1R. A strategy's **expectancy** is its average R per trade: win rate × average win − loss rate × average loss. Positive expectancy (after costs) is the only thing that makes a strategy worth trading. A high win rate is not required, and does not guarantee profit: what matters is win rate *and* payoff together. And because losses compound against you, a 50% drawdown needs a 100% gain to recover.

## Explained simply

### The problem, before any jargon

Most new traders judge themselves by two questions: "how often do I win?" and "how much did I make this week?" Both mislead. You can win 7 trades out of 10 and still lose money, if the 3 losses are big. You can lose 6 out of 10 and do well, if the 4 wins are large. And a good week can come from luck, while a bad week can come from a sound plan that hit a normal losing streak.

What you need instead is one number that says whether a way of trading makes money *on average over many trades*, after costs, and a unit that lets you compare a ₹10,000 trade with a $250 trade. This page gives you both, plus the arithmetic of why big losses are so hard to climb out of.

### The picture to keep in your head

Picture a throwing game at a fair, played many times.

- What you put down on each throw is your **risk**. In trading it is the money you lose if the price hits your **stop-loss** (the exit you set in advance): (entry price minus stop price) times quantity. Call that amount **1R**. Every result is then measured in R: a win of twice your risk is **+2R**, a full stop-out is **−1R**. That result is the trade's **R-multiple**.
- The prize you are hoping for, divided by the stake, is the **reward-to-risk ratio**. Buy at ₹500, stop at ₹490 (risk ₹10), target ₹530 (reward ₹30): a **3:1** plan. It is a plan, not a result; you may exit early or never reach the target.
- How often you hit is the **win rate**, written **W** (a fraction such as 0.40).
- What you actually win when you hit, on average, divided by what you actually lose when you miss, is the **payoff**, written **b**.
- The fair-ground fee taken on every throw, hit or miss, is your **costs**: brokerage, exchange fees, taxes such as India's STT (securities transaction tax), the spread and **slippage** (getting filled at a worse price than planned).
- The average result per throw over many throws is the **expectancy**:

```text
Expectancy = W × average win − (1 − W) × average loss
```

Positive expectancy after costs means the game is worth playing. The size of each stake, compared with your wallet, decides whether you survive the inevitable bad streaks long enough for that average to show up.

### Step by step: ten real-looking trades

Suppose every trade risks ₹5,000, so 1R = ₹5,000. Here are ten closed trades:

| Trade | Profit or loss | R-multiple (P&L ÷ 5,000) | Running total |
| --- | --- | --- | --- |
| 1 | +₹10,000 | +2.0R | +2.0R |
| 2 | −₹5,000 | −1.0R | +1.0R |
| 3 | −₹5,000 | −1.0R | 0.0R |
| 4 | +₹12,500 | +2.5R | +2.5R |
| 5 | −₹5,000 | −1.0R | +1.5R |
| 6 | −₹2,500 | −0.5R | +1.0R |
| 7 | +₹7,500 | +1.5R | +2.5R |
| 8 | −₹5,000 | −1.0R | +1.5R |
| 9 | −₹6,000 | −1.2R | +0.3R |
| 10 | +₹15,000 | +3.0R | +3.3R |

1. **Win rate.** 4 winners out of 10, so W = 0.40. You lost more often than you won.
2. **Average win.** (2.0 + 2.5 + 1.5 + 3.0) ÷ 4 = **2.25R**.
3. **Average loss.** (1.0 + 1.0 + 1.0 + 0.5 + 1.0 + 1.2) ÷ 6 = **0.95R** (written as a positive number).
4. **Expectancy.** 0.40 × 2.25 − 0.60 × 0.95 = 0.90 − 0.57 = **+0.33R per trade**. Self-check: the plain average of the R column is 3.3 ÷ 10 = 0.33R. Same answer.
5. **Spot the rule break.** Trade 9 lost 1.2R, more than the planned 1R. Either the stop slipped through a gap or it was ignored. Measuring in R makes this jump out.
6. **Breakeven win rate.** The win rate at which this payoff would earn exactly zero is average loss ÷ (average win + average loss) = 0.95 ÷ 3.2 ≈ **29.7%**. At 40% there is a cushion.
7. **Be humble about the sample.** Ten trades is far too few to trust +0.33R. Treat it as a hypothesis to keep testing over dozens or hundreds of trades.

### Win rate and payoff only matter together

If every loss is exactly 1R and every win is b R, the breakeven win rate is 1 ÷ (1 + b). With b = 1 you need to win 50% of the time; with b = 2, 33.3%; with b = 3, 25%. Flip it around: an intraday strategy that wins 70% of the time with an average win of ₹1,200 and an average loss of ₹3,000 has b = 0.4, needs 71.4% just to break even, and so loses about ₹60 per trade (0.70 × 1,200 − 0.30 × 3,000 = 840 − 900) before costs.

### Costs are charged on every throw

Write costs in R too. If 1R is ₹2,000 and a round trip costs ₹200, every trade loses an extra 0.1R. A strategy with +0.08R before costs is −0.02R after. Strategies with many small trades suffer most, which is part of why SEBI's 2024 study found 93% of individual F&O traders lost money between FY22 and FY24.

### Why big losses are so hard to recover

After losing a fraction L of your account, the gain needed to get back is L ÷ (1 − L). Lose 10% and you need 11.1%. Lose 30% and you need 42.9%: an account that falls from $40,000 to $28,000 must make $12,000 on $28,000. Lose 50% and you need 100%. This asymmetry is why sizing each trade small (for example 1% of the account as 1R) matters as much as finding positive expectancy.

### How you will use this

- Log every trade's planned 1R and its result in R, not just in money.
- Compute expectancy from closed trades, not from the reward-to-risk you planned.
- Check the breakeven win rate for your actual payoff before celebrating a high win rate.
- Subtract costs, expressed in R, before deciding a strategy works.
- Treat any loss bigger than −1R as a process problem to investigate.
- Keep 1R small enough that a run of eight or ten losses would not create a drawdown you cannot recover from.

## Core idea

### R-multiples: a common unit for every trade

**R** (popularised by trader-psychologist Van K. Tharp) is your initial risk on a trade: (entry − stop) × quantity. Dividing the result by R gives the **R-multiple**:

```text
R-multiple = profit or loss ÷ initial risk
```

| Trade | Risk (1R) | Result | R-multiple |
| --- | --- | --- | --- |
| Nifty stock, long | ₹5,000 | +₹10,000 | +2.0R |
| US stock, long | $250 | −$250 | −1.0R |
| US stock, short | $250 | −$400 (gap through stop) | −1.6R |
| Indian stock, long | ₹5,000 | +₹2,500 (exited early) | +0.5R |

Why bother? R makes trades comparable across instruments, currencies and account sizes. A ₹10,000 win and a $120 win can't be compared directly, but +2R and +0.5R can. It also shows rule-breaking: losses much bigger than −1R mean you moved or ignored stops, or got gapped.

### Reward-to-risk ratio

The **reward-to-risk ratio** (often written R:R, or "risk-reward" though the order varies) is the planned profit divided by planned risk before entry. Buying at ₹500 with stop ₹490 and target ₹530 is 30 ÷ 10 = **3:1**, a planned +3R trade.

This is a *plan*, not an outcome. Targets often aren't reached, and setups with far-away targets tend to win less often. So what matters in the end is the *realised* average win and average loss.

```chart
title: A short trade with 1:2.5 reward to risk
caption: Short at 105 under a lower high, stop at 109 above it, target 95. The red box is the risk (4 points), the green box the reward (10 points).
path: [[0,92],[12,108],[18,101],[24,106],[40,93]]
bars: 41
noise: 0.025
trade: { side: short, entry: 105, stop: 109, target: 95, from: 24, to: 40 }
```


### Expectancy

**Expectancy** is the average amount you expect to make per trade over many trades:

```text
Expectancy = (W × average win) − ((1 − W) × average loss)
```

where **W** is the win rate (fraction of trades that are profitable) and average loss is written as a positive number. In R units, expectancy is simply the **average R-multiple** of all trades.

If every loss is exactly −1R and every win is +b R:

```text
Expectancy (in R) = W × b − (1 − W)
```

Expectancy × number of trades ≈ expected total profit (in R). A strategy with +0.2R expectancy that trades 200 times a year expects about +40R, or about 40% of the account at 1% risk per trade before compounding, if, and only if, the edge is real and stays real.

### Win rate vs payoff: the trade-off

Setting the expectancy to zero gives the **breakeven win rate** for a given payoff ratio b:

```text
Breakeven win rate = 1 ÷ (1 + b)       (or avg loss ÷ (avg win + avg loss))
```

| Payoff b (avg win ÷ avg loss) | Breakeven win rate | Expectancy at 40% win rate | Expectancy at 55% win rate |
| --- | --- | --- | --- |
| 0.5 | 66.7% | −0.40R | −0.18R |
| 1.0 | 50.0% | −0.20R | +0.10R |
| 1.5 | 40.0% | 0.00R | +0.38R |
| 2.0 | 33.3% | +0.20R | +0.65R |
| 3.0 | 25.0% | +0.60R | +1.20R |

Read across: a strategy that wins 55% of the time but whose winners are half the size of its losers still loses money. A trend-following system that wins only 35% can be profitable if its winners average 2.5R or more.

```mermaid
flowchart LR
  A["Win rate W"] --> C["Expectancy = W x avg win - (1 - W) x avg loss"]
  B["Payoff b = avg win / avg loss"] --> C
  D["Costs and slippage"] --> C
  C --> E{"Positive after costs?"}
  E -- "Yes" --> F["Possible edge: size with risk rules"]
  E -- "No" --> G["No edge: more trades lose more"]
```

### Costs eat expectancy

Brokerage, exchange fees, taxes such as India's **STT** (securities transaction tax), spreads and slippage come out of every trade. Express them in R: if 1R is ₹2,000 and round-trip costs are ₹200, every trade loses an extra 0.1R. A strategy with a gross expectancy of +0.08R becomes −0.02R net. This is a big reason short-term trading is so hard; SEBI's 2024 F&O study found individual traders spent around ₹50,000 crore on transaction costs over FY22–FY24 while 93% of them lost money overall.

### Drawdown maths: losses need bigger gains

A **drawdown** is the percentage fall from a peak. After losing a fraction L of your capital, the gain needed to get back is:

```text
Required gain = L ÷ (1 − L)
```

| Loss | Gain needed to recover |
| --- | --- |
| 10% | 11.1% |
| 20% | 25.0% |
| 30% | 42.9% |
| 50% | 100% |
| 75% | 300% |
| 90% | 900% |

This asymmetry is why [[risk-management]] puts survival first. With 1% risk per trade, it takes a long losing streak to reach −20%; with 10% risk, a handful of losses gets you to −50%.

A related trap is **volatility drag**: +50% followed by −50% does not get you back to even. ₹100 → ₹150 → ₹75, a 25% net loss. The *order* doesn't matter, but large swings in both directions destroy compound growth.

### Sample size: is the expectancy real?

Expectancy from 20 trades is mostly noise. With a true 50% win rate, a 20-trade sample can easily show anything from about 30% to 70% wins. You need dozens to hundreds of trades (from a [[trading-journal]] or a [[backtesting]] run) before taking a positive number seriously, and even then market conditions change.

## Example

### Worked numbers

**Case 1 (high win rate, small wins).** An Indian intraday strategy wins 70% of trades. Average win ₹1,200, average loss ₹3,000.

- Expectancy = 0.70 × 1,200 − 0.30 × 3,000 = 840 − 900 = **−₹60 per trade**.
- Payoff b = 1,200 ÷ 3,000 = 0.4, so breakeven win rate = 1 ÷ 1.4 = 71.4%. At 70% it loses, and that's before costs.

**Case 2 (low win rate, big wins).** A US swing strategy wins 38% of trades. Average win $750, average loss $250 (b = 3).

- Expectancy = 0.38 × 750 − 0.62 × 250 = 285 − 155 = **+$130 per trade**, which is +0.52R with 1R = $250.
- Breakeven win rate = 1 ÷ (1 + 3) = 25%.

**Case 3 (costs).** Strategy with W = 0.5 and b = 1.2: gross expectancy = 0.5 × 1.2 − 0.5 = +0.10R. If costs are 0.12R per round trip, net expectancy = −0.02R.

**Case 4 (drawdown).** An account falls from $40,000 to $28,000. Drawdown = 12,000 ÷ 40,000 = 30%. Needed gain = 0.30 ÷ 0.70 = 42.9%, i.e. $12,000 on $28,000.

### Expectancy from a list of trades in Python

```python
import pandas as pd

# 10 closed trades: planned risk (1R) and actual profit/loss in rupees
trades = pd.DataFrame({
    "risk_rs": [5000]*10,
    "pnl_rs":  [10000, -5000, -5000, 12500, -5000, -2500, 7500, -5000, -6000, 15000],
})
trades["r"] = trades["pnl_rs"] / trades["risk_rs"]         # R-multiple of each trade

wins = trades[trades["r"] > 0]["r"]
losses = trades[trades["r"] <= 0]["r"]
win_rate = len(wins) / len(trades)
avg_win, avg_loss = wins.mean(), -losses.mean()
expectancy = win_rate * avg_win - (1 - win_rate) * avg_loss

print(trades["r"].tolist())
print(f"win rate {win_rate:.0%} | avg win {avg_win:.2f}R | avg loss {avg_loss:.2f}R")
print(f"expectancy {expectancy:.2f}R per trade (check: mean R = {trades['r'].mean():.2f})")
print(f"breakeven win rate at this payoff: {avg_loss/(avg_win+avg_loss):.1%}")

for dd in (0.10, 0.20, 0.30, 0.50, 0.75, 0.90):
    print(f"lose {dd:.0%} -> need +{dd/(1-dd):.1%} to recover")
```

Expected output:

```text
[2.0, -1.0, -1.0, 2.5, -1.0, -0.5, 1.5, -1.0, -1.2, 3.0]
win rate 40% | avg win 2.25R | avg loss 0.95R
expectancy 0.33R per trade (check: mean R = 0.33)
breakeven win rate at this payoff: 29.7%
lose 10% -> need +11.1% to recover
lose 20% -> need +25.0% to recover
lose 30% -> need +42.9% to recover
lose 50% -> need +100.0% to recover
lose 75% -> need +300.0% to recover
lose 90% -> need +900.0% to recover
```

Points to notice: expectancy computed from the formula equals the plain average R (0.33R), which is a good self-check. The −1.2R trade is a stop that slipped (a gap or late exit), which the R column exposes immediately. And 10 trades is far too few to trust the +0.33R; treat it as a hypothesis to keep testing.

## Pitfalls

- **Chasing win rate.** A 70–80% win rate feels great, but if the few losses are large (no stops, averaging down, short options without hedges) expectancy can be negative. Always look at win rate and payoff together.
- **Using planned R:R instead of realised results.** A "1:3 setup" means nothing if you usually exit at +1R or hold losers past −1R. Compute expectancy from actual closed trades.
- **Forgetting costs.** Express costs in R and subtract them. Strategies with small targets and many trades (scalping, intraday options) are most exposed.
- **Small samples.** Expectancy from a handful of trades, especially a lucky streak, is unreliable. Wait for a meaningful sample and compare with a backtest.
- **Mixing currencies or position sizes.** Average P&L in rupees across trades of very different sizes is misleading. Use R so each trade counts equally.
- **Thinking losses and gains are symmetric.** −50% then +50% leaves you at −25%. Protect against deep drawdowns instead of planning to "make it back".

> **Note:** Expectancy describes the past sample. Markets change, and an edge can disappear. Recompute regularly from your [[trading-journal]] and see [[performance-metrics]] for related measures like profit factor and Sharpe ratio.

## Revision questions

<details>
<summary>What is an R-multiple and why is it useful?</summary>

It is the trade's profit or loss divided by the initial risk (1R = entry-to-stop distance × quantity). It puts trades of different sizes, instruments and currencies on one scale and makes rule-breaking (losses worse than −1R) visible.

</details>

<details>
<summary>Write the expectancy formula. What is the expectancy of a strategy with 45% wins, average win 1.8R and average loss 1R?</summary>

Expectancy = W × average win − (1 − W) × average loss. Here 0.45 × 1.8 − 0.55 × 1 = 0.81 − 0.55 = +0.26R per trade (before costs).

</details>

<details>
<summary>What is the breakeven win rate for a payoff ratio of 2:1, and why?</summary>

1 ÷ (1 + 2) = 33.3%. At that win rate, one 2R winner pays for two 1R losers, so expectancy is zero.

</details>

<details>
<summary>An account drops 40%. What gain is needed to recover?</summary>

0.40 ÷ 0.60 = 66.7%. For example, ₹10 lakh → ₹6 lakh needs a ₹4 lakh gain on ₹6 lakh.

</details>

<details>
<summary>A strategy has gross expectancy of +0.08R and round-trip costs of 0.1R. Should you trade it?</summary>

No. Net expectancy is −0.02R per trade, so the more you trade it the more you lose on average. You would need to cut costs, improve the payoff or win rate, or trade less often with larger targets.

</details>

## Related

- [[risk-management]]
- [[position-sizing]]
- [[stop-loss-placement]]
- [[performance-metrics]]
- [[trading-journal]]
- [[backtesting]]
