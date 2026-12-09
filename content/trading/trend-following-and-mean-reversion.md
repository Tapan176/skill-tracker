---
title: "Trend following and mean reversion"
summary: "The two big families of trading edge: betting that moves continue versus betting that stretched moves snap back. Why each can work, their very different win rates and risks, how to detect the market regime, and a Python test of both."
parent: trading-strategies
order: 50
level: intermediate
tags: [trading, trend-following, mean-reversion, momentum, regime]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/trading-and-analysis/trend-vs-anti-trend.html
  - https://www.aqr.com/Insights/Research/Journal-Article/A-Century-of-Evidence-on-Trend-Following-Investing
  - https://papers.ssrn.com/abstract=2089463
  - https://www.nasdaq.com/articles/mean-reversion:-definition-strategies-and-indicators
  - https://www.cmegroup.com/education/articles-and-reports/trend-following-with-managed-futures-historical-perspectives.html
---

## TL;DR

Most systematic trading strategies belong to one of two families. **Trend following** (momentum) bets that a price move will continue: buy strength, sell weakness. **Mean reversion** bets that a stretched move will snap back toward an average: buy weakness, sell strength. They are opposites, so each works in a different **market regime**: trend following in persistent directional moves, mean reversion in choppy, range-bound markets. They also feel completely different: trend following loses often but wins big; mean reversion wins often but occasionally loses big.

## Explained simply

### The problem, before any jargon

A price has just moved a long way. Do you expect it to keep going, or to come back? Almost every systematic trading rule is a bet on one of those two answers, and they are exact opposites. If you buy a stock because it broke to a new high, you are betting the move continues. If you buy it because it fell "too far", you are betting the move reverses. Many beginners mix the two without noticing, for example buying a breakout and then grabbing a small profit, and end up with the downsides of both.

Neither answer is right all the time. Markets go through stretches where moves keep running and stretches where they keep snapping back. Knowing which bet you are making, how it tends to win and lose, and what kind of market it needs is the whole topic.

### The picture to keep in your head

Think of price as a ball rolling over ground you cannot see.

- On a **slope**, a ball that starts rolling keeps rolling. Betting that it continues is **trend following** (also called **momentum**): buy strength, sell weakness.
- In a **bowl**, a ball pushed up the side rolls back to the bottom. Betting on that return is **mean reversion**: buy weakness, sell strength. The bottom of the bowl is the **mean**, usually a moving average.
- How far up the side the ball is, measured in "typical distances", is the **z-score**: (price minus average) divided by the **standard deviation** (the normal size of the wiggles). A z-score of −2.4 means "2.4 typical distances below the average".
- The shape of the ground (slope or bowl, calm or bumpy) is the **market regime**.
- The catch: the ground can change shape. A bowl can tip into a slope (a crash, a fraud, a profit warning), and a mean-reversion trader keeps buying a ball that is never coming back. That is a **regime break**.
- You only ever see the path the ball has already taken, never the ground ahead. So every regime label is **backward-looking**.

The two bets also *feel* different. Trend following loses small and often, then occasionally wins huge: that shape of results is **positive skew**. Mean reversion wins small and often, then occasionally loses big: **negative skew**, like selling insurance.

### Step by step: one setup for each family

**A trend trade** (hypothetical, from this topic's example). An S&P 500 ETF at $500 makes a new 50-day high. The daily **ATR** (average true range, the typical daily move) is $6.

1. Stop-loss at 2 × ATR below entry: 500 − 12 = $488. Risk per share = $12.
2. Account $50,000, risking 1% = $500. Shares = 500 / 12 = 41.7, so 41 shares. Call the amount at risk **1R**.
3. If it fizzles: stopped at $488, loss 41 × 12 = $492, about −1R.
4. If it runs to $560 and the trailing stop (2 × ATR below the highest close) at $548 is hit: profit 41 × 48 = $1,968, about +4R.

**A mean-reversion trade.** A Nifty stock has a 20-day average of ₹1,000 and standard deviation of ₹25. It drops to ₹940.

1. z-score = (940 − 1,000) / 25 = −2.4. The rule says buy below −2.
2. Target: back to the mean, ₹1,000 (₹60 gain).
3. Stop at z = −3.5: 1,000 − 3.5 × 25 = ₹912.50 (₹27.50 risk).

### Step by step: twenty trades of each

Now play each rule 20 times with typical numbers from this topic: trend following wins 35% of the time at +4R and loses at −1R; mean reversion wins 70% of the time but, since many trades only revert partway and some losers gap through the stop, averages +0.8R per win and −1.5R per loss.

| | Trend following | Mean reversion |
| --- | --- | --- |
| Wins | 7 × +4R = +28R | 14 × +0.8R = +11.2R |
| Losses | 13 × −1R = −13R | 6 × −1.5R = −9R |
| Net over 20 trades | +15R | +2.2R |
| Per trade (**expectancy**) | +0.75R | +0.11R |

Two lessons hide in the table. The trend trader is wrong almost two times in three and still makes more, because a few big winners pay for everything. Cutting those winners early at +2R would wipe out the edge. The mean-reversion trader feels right most days, but the edge is thin: if the average loss grows from −1.5R to −1.9R, expectancy becomes 0.7 × 0.8 − 0.3 × 1.9 = −0.01R, a losing system. Costs also bite it harder, because it trades more often for smaller moves.

### Why each one can work at all

Trends exist because people react slowly to news, chase rising prices, and because big forces like interest-rate cycles unfold over months. Snap-backs exist because crowds overreact, because forced sellers push prices below fair value and someone gets paid for buying from them, and because some prices are tied together (two share classes of one company, a stock and its futures contract). Research finds both, at different time scales: short-term reversal over about a week to a month, momentum over about 3 to 12 months, and long-term reversal over 3 to 5 years.

### Telling the regimes apart

One simple measure is Kaufman's **efficiency ratio**: net move over N bars divided by the sum of every bar-to-bar move. Two five-bar examples:

- Prices 100, 102, 104, 103, 106: net move 6, total travel 2 + 2 + 1 + 3 = 8, ratio 0.75. Smooth and directional, slope-like.
- Prices 100, 103, 99, 102, 101: net move 1, total travel 3 + 4 + 3 + 1 = 11, ratio 0.09. Lots of motion, little progress, bowl-like.

Other common checks: price above a rising 200-day average, the **ADX** indicator (above about 25 suggests a trend, below about 20 a range), and whether volatility has jumped. All of them lag, so practitioners use them to shrink position size or pause a strategy, not to flip perfectly between the two. Many simply run both families side by side, because their returns often move in opposite directions.

### How you will use this

- Before writing any rule, say which bet it makes: "the move continues" or "the move comes back". Keep entry and exit on the same side.
- For a trend rule, expect long losing streaks and never cap the winners with small fixed targets.
- For a reversion rule, always use a hard stop and never average down; ask "what does the worst week look like?"
- Be suspicious of a reversion backtest with a beautiful win rate: the rare big loss may simply not be in the sample yet.
- Test every rule on several markets and periods, because a rule that worked only in one bull run is a regime bet, not an edge.

## Core idea

### Two opposite bets

| | Trend following (momentum) | Mean reversion |
| --- | --- | --- |
| Core belief | What has been going up keeps going up | What has moved too far comes back |
| Buys | Strength: new highs, price above moving averages | Weakness: oversold, far below an average |
| Typical tools | Moving-average crossovers, breakouts (Donchian channels), 12-month return | Z-scores, Bollinger Bands, RSI extremes, pairs spreads |
| Win rate | Low (often 30 to 45%) | High (often 60 to 75%) |
| Payoff shape | Small losses, occasional huge wins (**positive skew**) | Small wins, occasional large loss (**negative skew**) |
| Best regime | Persistent trends, crises that unfold over months | Ranges, mean-reverting spreads, calm markets |
| Worst regime | Choppy sideways markets (whipsaws) | Strong trends and regime breaks ("it can stay cheap longer than you can stay solvent") |
| Psychological challenge | Sitting through many small losses; letting winners run | Taking the rare big loss instead of averaging down |

**Skew** describes the shape of returns. Positive skew means most outcomes are small losses but a few are very large gains, like a lottery that actually pays. Negative skew means many small gains and a few large losses, like selling insurance.

```chart
title: The same tools in two regimes
caption: In a trend, buying pullbacks to the moving average works and fading the bands loses. In a range, the bands mark the edges and breakouts tend to fail.
columns: 2
panels:
  - title: Trending market
    caption: Price rides above SMA 20.
    path: [[0,90],[12,100],[18,97],[30,110],[36,106],[50,122]]
    bars: 51
    noise: 0.04
    indicators: [sma 20]
  - title: Ranging market
    caption: Price swings between Bollinger bands.
    path: [[0,100],[6,106],[13,96],[20,105],[27,95],[34,104],[41,96],[50,103]]
    bars: 51
    noise: 0.05
    indicators: [bb 20 2]
```


### Why trends exist

- **Underreaction**: news is absorbed slowly as investors update gradually, so prices drift in the direction of the news.
- **Herding and feedback**: rising prices attract buyers, and fund flows chase performance.
- **Slow-moving fundamentals**: rate cycles, earnings upgrades and commodity supply shocks unfold over months.
- **Hedging and risk management flows**: forced selling in falls and forced buying in squeezes extend moves.

Evidence: **cross-sectional momentum** (stocks that outperformed peers over the past 3 to 12 months keep outperforming for a few months) was documented by Jegadeesh and Titman (1993). **Time-series momentum** (an asset's own past 12-month return predicts its next month) was documented across 58 futures and forward markets by Moskowitz, Ooi and Pedersen (2012). AQR simulated diversified trend following back to 1880 and found it consistently profitable.

### Why mean reversion exists

- **Overreaction**: crowds overshoot on news, then correct.
- **Liquidity provision**: a large forced seller pushes price below fair value; whoever buys from them is paid for providing liquidity when the pressure ends.
- **Economic anchors**: some things are tied together. Two share classes of one company, a stock and its futures contract, or two closely related companies cannot drift apart forever. Trading the gap between them is **pairs trading** or **statistical arbitrage**.
- **Bounded quantities**: interest rate spreads, volatility (the VIX) and some commodity spreads tend to revert to long-run ranges.

Evidence: **short-term reversal** (last week's or last month's biggest losers tend to bounce relative to winners) and **long-term reversal** (3 to 5-year losers outperforming, De Bondt and Thaler, 1985) are well documented. Notice that the timescales differ: reversal at very short and very long horizons, momentum in between. The same stock can be trending on the weekly chart and mean-reverting on the 5-minute chart.

### Regime detection

A **regime** is a period where the market behaves in a consistent way: trending, ranging, calm or volatile. Tools to classify it:

- **Price vs a long average**: above a rising 200-day SMA suggests an uptrend regime.
- **ADX** (Average Directional Index): readings above about 25 suggest a trend; below about 20 suggest a range.
- **Efficiency ratio** (Kaufman): `|price change over N bars| / sum of |bar-to-bar changes| over N bars`. Near 1 means a smooth, directional move; near 0 means lots of back-and-forth for little net progress.
- **Volatility regime**: realised volatility (or India VIX / CBOE VIX) high versus low. Mean reversion strategies often suffer when volatility jumps.
- **Statistical tests**: the **Hurst exponent** (above 0.5 trending, below 0.5 mean-reverting) and variance ratio tests. These are noisy on short samples.

Regime detection is always **backward-looking**: you learn the regime changed only after it has. Most practitioners therefore use regime filters to reduce position size or pause a strategy, not to switch perfectly between them. Many combine both families in one portfolio because their returns are often negatively correlated.

```mermaid
flowchart TD
  M["Market data"] --> R{"Regime check"}
  R -->|"ADX above 25 or efficiency ratio high"| T["Trend following: buy breakouts, trail stops"]
  R -->|"ADX below 20 or efficiency ratio low"| MR["Mean reversion: fade extremes, fixed targets"]
  R -->|"Volatility spike"| S["Reduce size or stand aside"]
  T --> P["Combined portfolio"]
  MR --> P
  S --> P
```

## Example

### 1. Testing both rules in both kinds of market

This script generates two synthetic markets: a **trending** one (daily returns positively correlated with the previous day's return) and a **mean-reverting** one (price is pulled back toward 100 each day, an Ornstein-Uhlenbeck style process). It then runs a trend rule (10/50-day SMA crossover, long or short) and a mean-reversion rule (fade 20-day z-scores beyond ±1) on each. Positions are shifted by one bar so each trade uses only information available at the time, and costs are ignored to keep it simple.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
n = 2000

# Regime A: trending -- daily returns are positively autocorrelated (momentum)
r_trend = np.zeros(n)
for t in range(1, n):
    r_trend[t] = 0.3 * r_trend[t - 1] + rng.normal(0, 0.01)

# Regime B: mean-reverting -- price is pulled back toward 100 (Ornstein-Uhlenbeck style)
p_mr = np.empty(n); p_mr[0] = 100
for t in range(1, n):
    p_mr[t] = p_mr[t - 1] + 0.1 * (100 - p_mr[t - 1]) + rng.normal(0, 1)

prices = {
    "trending": pd.Series(100 * np.exp(np.cumsum(r_trend))),
    "mean-reverting": pd.Series(p_mr),
}

def trend_rule(p):        # long if 10-day SMA > 50-day SMA, else short
    return np.sign(p.rolling(10).mean() - p.rolling(50).mean())

def mr_rule(p):           # z-score vs 20-day mean: buy when stretched down, sell when stretched up
    z = (p - p.rolling(20).mean()) / p.rolling(20).std()
    return -np.sign(z).where(z.abs() > 1, 0)

def efficiency_ratio(p, k=20):   # |net move| / sum of |daily moves|: near 1 = trending, near 0 = choppy
    return (p.diff(k).abs() / p.diff().abs().rolling(k).sum()).mean()

rows = []
for name, p in prices.items():
    ret = p.pct_change()
    row = {"market": name, "eff_ratio": round(efficiency_ratio(p), 2)}
    for rule_name, rule in [("trend_rule", trend_rule), ("mr_rule", mr_rule)]:
        pos = rule(p).shift(1)              # trade on the NEXT bar: no look-ahead
        row[rule_name + "_%"] = round((pos * ret).sum() * 100, 1)   # sum of daily returns, %
    rows.append(row)
print(pd.DataFrame(rows).to_string(index=False))
```

Expected output:

```text
        market  eff_ratio  trend_rule_%  mr_rule_%
      trending       0.29          87.6     -176.2
mean-reverting       0.15        -221.9      171.3
```

Read it as a 2 × 2 grid: each rule makes money in the regime that matches its belief and loses heavily in the other. The efficiency ratio is higher in the trending market (0.29) than the mean-reverting one (0.15), so even this simple statistic separates them. Real markets switch between regimes and are much noisier than this toy, and adding costs would hurt the higher-turnover mean-reversion rule more.

### 2. Worked trade: trend following on the S&P 500

Hypothetical: an S&P 500 ETF trades at $500 and makes a new 50-day high. Rule: buy the breakout, initial stop at 2 × ATR, where daily ATR = $6, so stop = 500 − 12 = **$488**. Trail the stop at 2 × ATR below the highest close.

- Account $50,000, risk 1% = $500; shares = 500 / 12 = 41.7, so **41 shares**
- Scenario A (fizzles, which happens most of the time): stop hit at $488, loss = 41 × 12 = **$492 ≈ −1R**
- Scenario B (trend runs): price climbs to $560, the trailing stop sits at 560 − 12 = $548, then is hit. Profit = 41 × 48 = **$1,968 ≈ +4R**

With a 35% win rate and these sizes: 0.35 × 4 − 0.65 × 1 = 1.40 − 0.65 = **+0.75R per trade** before costs. Low win rate, positive expectancy.

### 3. Worked trade: mean reversion on a Nifty stock

Hypothetical: a large-cap Nifty stock's 20-day mean is ₹1,000 with a 20-day standard deviation of ₹25. It falls to ₹940, so its **z-score** = (940 − 1,000) / 25 = **−2.4**. Rule: buy when z < −2, exit at the mean (₹1,000) or stop at z = −3.5 (1,000 − 3.5 × 25 = ₹912.50).

- Planned reward = 1,000 − 940 = ₹60; planned risk = 940 − 912.50 = ₹27.50, so 1R = ₹27.50 and a full reversion would be about 2.2R
- In practice many trades revert only partway before a time exit, and some losers gap through the stop. Suppose a sample of such trades shows a 70% win rate with an average win of +0.8R and an average loss of −1.5R
- Expectancy = 0.7 × 0.8 − 0.3 × 1.5 = 0.56 − 0.45 = **+0.11R per trade**, before costs

High win rate, thin edge: a slightly bigger average loss (say −1.9R) makes it 0.56 − 0.57 = −0.01R, negative. And if the stock is falling because of a genuine fundamental change (fraud, a profit warning), the "mean" itself is moving down, and the rule keeps buying a falling price. That rare trend that never comes back is the real danger of mean reversion.

## Pitfalls

- **Mixing the two in one trade.** Entering on a breakout (trend logic) but exiting at a small fixed target (mean-reversion logic) gets the worst of both: losses of a trend system, small wins of a reversion system.
- **Averaging down without a stop.** Mean-reversion traders who keep buying as price falls are one regime break away from ruin.
- **Cutting trend winners early.** A trend system's expectancy depends on a few huge winners; taking profit at 2R destroys it.
- **Over-trusting regime filters.** They lag. Expect to be wrong at turning points and size accordingly.
- **Testing on one market or one period.** A strategy that only worked in the 2020 to 2021 bull market is a regime bet, not an edge (see [[backtesting-pitfalls]]).
- **Ignoring costs on reversion strategies.** They trade more often, for smaller moves, so costs bite harder.

> **Note:** Negative-skew strategies (many small wins) look wonderful in short backtests because the rare big loss may not have happened yet in the sample. Always ask, "what does the worst week look like?"

## Revision questions

<details>
<summary>What is the core difference between trend following and mean reversion?</summary>

Trend following bets that a move will continue (buy strength, sell weakness). Mean reversion bets that a stretched move will return toward an average (buy weakness, sell strength). They make opposite bets and therefore succeed in opposite market regimes.

</details>

<details>
<summary>Why does trend following usually have a low win rate but still make money?</summary>

Most breakouts fail and are stopped out for small losses, but the few that become long trends produce very large wins. The payoff is positively skewed: average win far exceeds average loss, so expectancy can be positive even with a 30 to 40% win rate.

</details>

<details>
<summary>What is the main danger of mean-reversion strategies?</summary>

Negative skew: many small wins and occasional very large losses when a stretched price keeps going (a regime change or fundamental shock). The danger is worst when traders average down or remove stops.

</details>

<details>
<summary>How does Kaufman's efficiency ratio help identify the regime?</summary>

It divides the absolute net price change over N bars by the sum of the absolute bar-to-bar changes. Values near 1 mean price moved efficiently in one direction (trending); values near 0 mean lots of movement with little net progress (choppy, mean-reverting).

</details>

<details>
<summary>A stock's 20-day mean is 1,000 and standard deviation is 25. The price is 940. What is the z-score, and what would a mean-reversion rule with a −2 threshold do?</summary>

z = (940 − 1,000) / 25 = −2.4. Since −2.4 < −2, the rule would buy, targeting a return toward 1,000, with a stop at a more extreme z (e.g. −3.5, at 912.50).

</details>

<details>
<summary>At which horizons do studies find momentum and at which reversal in stock returns?</summary>

Short-term reversal at about one week to one month, momentum at about 3 to 12 months (Jegadeesh and Titman), and long-term reversal at 3 to 5 years (De Bondt and Thaler).

</details>

## Related

- [[trading-strategies]]
- [[position-trading]]
- [[moving-averages]]
- [[volatility-indicators]]
- [[algorithmic-trading]]
- [[backtesting]]
