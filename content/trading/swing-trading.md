---
title: "Swing trading"
summary: "Holding trades for a few days to a few weeks to capture one 'swing' of a trend: pullback and breakout setups on daily charts, screening for candidates, sizing around gap risk, and a pandas screen you can run."
parent: trading-strategies
order: 30
level: intermediate
tags: [trading, swing-trading, pullback, breakout, screening]
updated: 2026-12-08
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/swing-trading
  - https://www.fidelity.com/learning-center/trading-investing/trading/swing-trading-setups
  - https://www.schwab.com/learn/story/swing-trading-strategies
  - https://www.nasdaq.com/glossary/s/swing-trading
  - https://www.cmegroup.com/education/courses/technical-analysis.html
---

## TL;DR

**Swing trading** means holding a position for roughly 2 days to a few weeks to capture one leg (a **swing**) of a larger move. Swing traders mostly use **daily charts**, enter on **pullbacks** within a trend or on **breakouts** from a range, and size positions knowing that prices can **gap** overnight past their stop. It fits people with a day job: analysis can be done in the evening, orders placed before the open. Costs matter much less than in day trading, but overnight and event risk matter much more.

## Core idea

### Where swing trading sits

Markets rarely move in straight lines. Even a strong uptrend is a series of **impulse** legs (sharp moves in the trend direction) and **pullbacks** (counter-trend dips). A swing trader tries to catch one impulse leg: buy near the end of a pullback, sell into strength a few days or weeks later.

| | Day trading | Swing trading | Position trading |
| --- | --- | --- | --- |
| Hold | Hours | 2 days to ~4 weeks | Weeks to months |
| Main chart | 1 to 15-minute | Daily (4-hour or hourly for timing) | Weekly |
| Typical target | 0.5 to 2% | 3 to 15% | 15% and up |
| Screen time | Hours during the session | 30 to 60 minutes a day | An hour a week |
| Overnight risk | None | Yes: gaps, earnings | Yes, plus long-term news |
| Cost drag | High | Low to moderate | Low |

### The two core setups

**1. Pullback in an uptrend (buy the dip in a trend).**

- **Trend filter**: price above a rising 50-day **SMA** (simple moving average), or a sequence of higher highs and higher lows (see [[trends-and-trendlines]] and [[moving-averages]]).
- **Pullback**: 3 to 7 days of decline toward the 20-day SMA, a prior breakout level, or a rising trendline, often with falling volume (sellers are not aggressive).
- **Trigger**: a reversal sign, such as the close moving above the previous day's high, or a bullish candle (see [[candlestick-patterns]]).
- **Stop**: below the pullback's low.
- **Exit**: a multiple of risk (2R to 3R), the prior swing high, or a trailing stop.

**2. Breakout from a base.**

- **Base**: a tight range or consolidation (for example 3 to 8 weeks) near a 52-week high, with shrinking volatility.
- **Trigger**: a daily close above the range high on above-average volume (see [[volume-analysis]]).
- **Stop**: below the range midpoint or the last swing low inside the base.
- **Risk**: many breakouts fail and fall back into the range (a **false breakout**), so a quick exit if price re-enters the base is common.

Short-side versions (selling rallies in a downtrend, breakdowns from a base) work the same way in reverse. In India, short positions held overnight in stocks need futures or options (equity cash shorts must be squared off the same day); in the US, overnight short selling of stocks is possible in a margin account if shares can be borrowed.

### Screening

With thousands of stocks, swing traders use a **screener** (a filter over the whole universe) each evening:

1. **Liquidity**: minimum average daily traded value, so spreads are tight and exits are possible.
2. **Trend**: e.g. close > 50-day SMA > 200-day SMA.
3. **Setup condition**: e.g. close below the 20-day SMA after a pullback, or within 5% of a 52-week high with a narrow 15-day range.
4. **Event filter**: no earnings or major corporate announcement inside the expected holding period.

The screener produces candidates; the trader then reviews charts manually or applies further rules.

### Gap and event risk

A **gap** is when a stock opens far from the previous close, usually because of news while the market was shut. A stop order cannot fill at a price the market never traded at, so a stop at ₹1,440 can fill at ₹1,400 if the stock opens there. Swing traders manage this by:

- Avoiding holding through **earnings** results and scheduled events (central bank decisions, budget day) unless that is the plan.
- Keeping risk per trade modest (0.5 to 1% of equity) so that a 2R gap loss is survivable.
- Spreading positions across sectors so that one piece of news does not hit all of them (see [[risk-management]]).

```mermaid
stateDiagram-v2
  [*] --> Screening
  Screening --> Watchlist: setup found
  Watchlist --> Screening: setup fails
  Watchlist --> InTrade: trigger hit and filled
  InTrade --> Exited: stop hit
  InTrade --> Exited: target hit
  InTrade --> Exited: time stop after 10 days
  InTrade --> Exited: gap through stop
  Exited --> Review
  Review --> [*]
```

## Explained simply

Picture a child on a swing in a park. Someone is pushing steadily (the trend), so the swing goes higher over time, but on each push it comes back towards you before going up again. A swing trader does not try to predict where the swing ends up at the end of the afternoon (that is the position trader's job) or every wobble of the chains (the scalper's). They wait for the swing to come back toward them, check that someone is still pushing, then ride the next upward arc and step off.

The danger: you are holding on overnight. If the park closes and reopens with the swing somewhere else entirely (a gap), you can't step off at the point you planned.

## Example

### 1. A pullback screen in pandas

This builds a hypothetical daily price series (a steady uptrend, then a 5-day pullback) and checks the setup: uptrend (close above the 50-day SMA, 20-day SMA above the 50-day) and pullback (close below the 20-day SMA with RSI(14) below 45). RSI uses Wilder's smoothing (see [[momentum-indicators]]).

```python
import numpy as np
import pandas as pd

# Hypothetical daily closes: a steady uptrend, then a 5-day pullback
rng = np.random.default_rng(7)
trend = 1000 + np.arange(80) * 4 + rng.normal(0, 6, 80)   # rises ~4 per day
pullback = trend[-1] - np.array([15, 35, 50, 62, 70])     # five down days
close = pd.Series(np.concatenate([trend, pullback]).round(1))

sma20 = close.rolling(20).mean()
sma50 = close.rolling(50).mean()

# RSI(14) with Wilder's smoothing
delta = close.diff()
gain = delta.clip(lower=0).ewm(alpha=1/14, adjust=False).mean()
loss = (-delta.clip(upper=0)).ewm(alpha=1/14, adjust=False).mean()
rsi = 100 - 100 / (1 + gain / loss)

last = close.index[-1]
uptrend = close[last] > sma50[last] and sma20[last] > sma50[last]
pulled_back = close[last] < sma20[last] and rsi[last] < 45
print(f"close={close[last]:.1f} sma20={sma20[last]:.1f} sma50={sma50[last]:.1f} rsi14={rsi[last]:.1f}")
print("uptrend:", uptrend, "| pullback:", pulled_back, "| setup:", uptrend and pulled_back)
```

Expected output:

```text
close=1255.1 sma20=1285.8 sma50=1233.2 rsi14=44.8
uptrend: True | pullback: True | setup: True
```

In a real screener you would loop this over every stock in your universe (or use a DataFrame per symbol with `groupby`) and output only the symbols where `setup` is `True`. The setup is a reason to look, not a reason to buy; the entry still needs its trigger.

### 2. Planning the trade

Hypothetical stock, account ₹5,00,000, risk 1% = ₹5,000 per trade.

- Pullback low 1,440; trigger: close above the previous day's high, entry **1,500**
- Stop just below the pullback low: **1,440**. Risk per share = 1,500 − 1,440 = ₹60
- Quantity = 5,000 / 60 = 83.3, round down to **83 shares**; position value = 83 × 1,500 = ₹1,24,500 (about 25% of the account)
- Target 2R = 1,500 + 2 × 60 = **1,620**; profit if hit = 83 × 120 = ₹9,960
- Time stop: exit at the close of day 10 if neither stop nor target is hit

**What a gap does:** suppose bad news arrives overnight and the stock opens at **1,400**, below the stop. The stop order triggers at the open and fills near 1,400.

- Loss = 83 × (1,500 − 1,400) = ₹8,300 = 8,300 / 5,000 = **1.66R**

The plan risked 1R but lost 1.66R. This is why swing traders keep risk per trade modest and avoid known events: a few gap losses can erase many normal wins.

### 3. US example: a breakout

Hypothetical US stock in a 6-week base between $92 and $100, near its 52-week high. Account $40,000, risk 1% = $400.

- Entry on a close above the base: **$101**. Stop at the base midpoint, $96. Risk = $5 per share
- Shares = 400 / 5 = **80**; position value = $8,080
- If price falls back below $100 within two days (a failed breakout), exit early: say at $99.50, loss = 80 × 1.50 = $120 = 0.3R
- If it works, trail the stop under each new higher swing low, or exit at 3R = $116

## Pitfalls

- **Buying "pullbacks" in downtrends.** A pullback setup needs a real uptrend first. Without the trend filter, you are catching falling knives.
- **Holding through earnings by accident.** Always check the results calendar (NSE/BSE corporate announcements; company investor-relations pages in the US) before entering.
- **Stops placed where everyone else's are.** Stops exactly at an obvious low often get hit by a brief dip. Give a little room (for example a fraction of the **ATR**, average true range; see [[volatility-indicators]]) and size down accordingly.
- **Moving the stop further away.** Widening a stop after entry turns a 1R loss into a 2R or 3R loss. Stops move only in the direction of the trade.
- **Too many correlated positions.** Five bank stocks are close to one big bank position. A single sector headline hits them all.
- **Over-screening.** Adding conditions until only a "perfect" chart remains leads to few trades and curve-fitted rules. Keep the screen simple and judge the rules by many trades.

> **Note:** For Indian swing traders, positions held overnight in the cash segment are delivery trades, so they need full payment (or a separate margin trading facility) and you receive the shares in your demat account; profits are generally taxed as short-term capital gains rather than speculative income. Check [[taxes-and-regulation]] for current rates.

## Revision questions

<details>
<summary>What is swing trading, and what holding period does it typically use?</summary>

Swing trading tries to capture one leg ("swing") of a larger move, holding from about 2 days to a few weeks. It mainly uses daily charts, sometimes with 4-hour or hourly charts to time entries.

</details>

<details>
<summary>Describe the components of a pullback-in-uptrend setup.</summary>

A trend filter (price above a rising 50-day SMA or higher highs and higher lows), a pullback of several days toward support such as the 20-day SMA, a trigger showing the pullback is ending (e.g. close above the previous day's high), a stop below the pullback low, and a target or trailing exit.

</details>

<details>
<summary>Why can a swing trade lose more than its planned 1R?</summary>

Because positions are held overnight, the price can gap past the stop. The stop then fills at the first available price, which can be far below the stop level, so the realised loss exceeds the planned risk.

</details>

<details>
<summary>Entry ₹1,500, stop ₹1,440, risk budget ₹5,000. What is the quantity, and what is the loss in R if the stock gaps to ₹1,400?</summary>

Risk per share = 60, so quantity = 5,000 / 60 = 83 shares. Loss at 1,400 = 83 × 100 = ₹8,300, which is 8,300 / 5,000 = 1.66R.

</details>

<details>
<summary>What filters would you put in a swing-trading screener, and why?</summary>

Liquidity (tight spreads and exits), a trend condition (trade with the larger move), the setup condition (pullback or tight base near highs), and an event filter (no earnings within the holding period) to reduce gap risk.

</details>

## Related

- [[trading-strategies]]
- [[trends-and-trendlines]]
- [[support-and-resistance]]
- [[stop-loss-placement]]
- [[position-sizing]]
- [[multi-timeframe-analysis]]
