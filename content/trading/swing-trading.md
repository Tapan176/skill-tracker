---
title: "Swing trading"
summary: "Holding trades for a few days to a few weeks to capture one 'swing' of a trend: pullback and breakout setups on daily charts, screening for candidates, sizing around gap risk, and a pandas screen you can run."
parent: trading-strategies
order: 30
level: intermediate
tags: [trading, swing-trading, pullback, breakout, screening]
updated: 2026-12-09
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/swing-trading
  - https://www.fidelity.com/learning-center/trading-investing/trading/swing-trading-setups
  - https://www.schwab.com/learn/story/swing-trading-strategies
  - https://www.nasdaq.com/glossary/s/swing-trading
  - https://www.cmegroup.com/education/courses/technical-analysis.html
---

## TL;DR

**Swing trading** means holding a position for roughly 2 days to a few weeks to capture one leg (a **swing**) of a larger move. Swing traders mostly use **daily charts**, enter on **pullbacks** within a trend or on **breakouts** from a range, and size positions knowing that prices can **gap** overnight past their stop. It fits people with a day job: analysis can be done in the evening, orders placed before the open. Costs matter much less than in day trading, but overnight and event risk matter much more.

## Explained simply

### The problem, before any jargon

Prices almost never move in a straight line. Even a stock that doubles over a year gets there in a zig-zag: a sharp rise for a week or two, a dip of a few days, another rise, another dip. Two common ways to trade that zig-zag both have drawbacks for most people. Watching every tick during market hours (day trading) needs hours of screen time and pays a lot in costs. Buying and holding for months means sitting through every dip with no plan for when to leave.

**Swing trading** sits in between. You try to catch one leg of the zig-zag: get in near the end of a dip, get out a few days or weeks later when the rise has run. The analysis fits in an evening, so it suits people with a day job. The new problem it brings is that you hold positions overnight, while the market is closed and news can arrive.

### The picture to keep in your head

Think of a surfer on a beach where the tide is coming in.

- The rising tide is the **trend**: the overall direction over weeks or months. A stock in an uptrend makes higher highs and higher lows, and usually trades above its 50-day **moving average** (the average closing price of the last 50 days, a smoothed line of where price has been).
- The waves are the **swings**. A wave rushing up the beach is an **impulse** leg (a sharp move with the trend). The water sliding back is a **pullback** (a short dip against the trend).
- The surfer does not try to ride the whole tide (that is a long-term investor) or every ripple (that is a day trader). They wait for the water to slide back, check that the tide is still rising, then catch the next wave in and step off before it breaks. Holding time: roughly 2 days to a few weeks.
- Before paddling out, the surfer decides two points: where they will bail out if the wave collapses (the **stop**, a price where you exit to cap your loss) and where they will step off if it works (the **target**).
- The beach closes at night. Next morning the water may be somewhere completely different. That jump is a **gap**: the stock opens far from yesterday's close because of news while the market was shut. You cannot bail out at a level the water skipped over.

A second way in is the **breakout**: price has been stuck in a tight range for weeks (a **base**), and one day it closes above the top of that range on strong trading volume. The surfer here is catching a wave that has just cleared a sandbar.

### Step by step: one pullback trade

Hypothetical stock, account ₹5,00,000. The trader risks 1% of the account per trade: ₹5,000 is the most they accept losing if the stop is hit. That amount is called **1R**.

1. **Evening screen.** A **screener** (a filter run over all stocks) lists names that are liquid, trading above a rising 50-day average, and have dipped for several days toward their 20-day average. This stock qualifies. Earnings are not due in the next two weeks, so no scheduled event falls inside the trade.
2. **Wait for a trigger.** The dip's lowest point is ₹1,440. The trader will buy only if price closes above the previous day's high, a sign buyers are back. That happens at **₹1,500**.
3. **Place the stop** just below the dip's low: **₹1,440**. Risk per share = 1,500 − 1,440 = ₹60.
4. **Size the position** from the risk, not from a hunch: 5,000 ÷ 60 = 83.3, rounded down to **83 shares**. Position value = 83 × 1,500 = ₹1,24,500, about a quarter of the account.
5. **Set the target** at 2R: 1,500 + 2 × 60 = **₹1,620**. If hit, profit = 83 × 120 = ₹9,960.
6. **Set a time stop**: if neither stop nor target is reached by the close of day 10, exit anyway. A swing that is not moving is tying up money.

Now three possible endings:

| Ending | Exit price | Result | In R |
| --- | --- | --- | --- |
| Target hit | 1,620 | +₹9,960 | +2R |
| Stop hit during the day | 1,440 | −₹4,980 | about −1R |
| Bad news overnight, opens at 1,400 | about 1,400 | −₹8,300 | −1.66R |

The third row is the special risk of swing trading. The plan said "lose at most 1R", but the stock jumped straight past the stop, so the stop order filled at the first available price. That is why swing traders keep risk per trade modest (0.5 to 1%), avoid holding through earnings and big scheduled announcements unless that is the plan, and spread positions across different sectors.

### Why the daily chart

Each bar on a **daily chart** shows one day's open, high, low and close. It filters out the minute-to-minute noise that day traders fight, and it can be read once after the market closes. Swing traders sometimes glance at a 4-hour or 1-hour chart to time the entry more precisely, but decisions come from the daily view.

### Costs, time and the trade-off

Because a swing trade aims for a move of several percent (often 3 to 15%) rather than a fraction of a percent, brokerage and taxes eat a much smaller share of the profit than in day trading. Screen time drops to 30 to 60 minutes a day. In exchange you accept overnight risk, and you need patience: many evenings produce no trade, and some setups fail. Breakouts in particular often slip back into the range (a **false breakout**), so a fast exit when that happens is part of the plan.

Short trades (betting on a fall) work the same way in reverse, but the mechanics depend on the market. In India, a short in the cash market must be closed the same day, so overnight shorts need futures or options; in the US, a margin account can hold a short stock position overnight if shares can be borrowed.

### How you will use this

- Run the same screen every evening: liquidity, trend, setup, and no earnings inside the holding period.
- For every candidate, write down entry trigger, stop, size and target before the market opens. If the numbers do not fit 1R, skip it.
- Check the calendar for results dates, central bank meetings and budget day.
- Keep a journal with the R result of each trade, including gap losses, so you can see whether the method works for you.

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
