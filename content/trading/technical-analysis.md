---
title: "Technical analysis"
summary: "Studying price and volume charts to judge supply, demand and trend: what technical analysis is and isn't, Dow theory, price action, timeframes, chart types (line, bar, candle, Heikin-Ashi, Renko) and what the evidence says."
parent: null
order: 40
level: beginner
tags: [trading, technical-analysis, charts]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/overview/technical-analysis
  - https://chartschool.stockcharts.com/table-of-contents/market-analysis/dow-theory
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-types/heikin-ashi-candlesticks
  - https://www.nber.org/papers/w7613
  - https://ideas.repec.org/a/bla/jfinan/v47y1992i5p1731-64.html
  - https://ideas.repec.org/a/bla/jecsur/v21y2007i4p786-826.html
---

## TL;DR

**Technical analysis (TA)** is the study of past price and volume, usually on charts, to estimate the odds of what price does next and, more importantly, to decide *where* to enter, exit and place a stop. It does not tell you what a company is worth (that is [[fundamental-analysis]]) and it does not predict the future with certainty. Its core ideas are that trends tend to persist for a while, that buyers and sellers leave footprints at certain price levels, and that crowd behaviour repeats. The evidence is mixed: a few simple ideas (trend persistence) have decent academic support, while many popular patterns do not survive careful testing once costs are included. Treat TA as a framework for planning trades and managing risk, not as a crystal ball.

## Explained simply

### The problem, before any jargon

Suppose you want to buy a stock or an index fund and you have to decide two things: is now a reasonable moment, and at what point would you admit you were wrong and get out? You could study the company's accounts, but that tells you what the business might be worth, not where the price is likely to go next week. **Technical analysis (TA)** takes a different route. It ignores the business and looks only at the record of trading: how the price moved and how much was traded (the **volume**). From that record it tries to estimate which way buyers and sellers are leaning, where they changed their minds before, and therefore where to enter, where to take profit and where to place a **stop** (a pre-set exit if the trade goes against you).

TA does not predict the future with certainty. At best it tilts the odds a little and, more usefully, forces you to plan the trade before you take it.

### The picture to keep in your head

Think of a busy vegetable market where nobody announces the "true value" of tomatoes. You learn by watching.

- In the morning stalls keep raising prices and buyers still grab them. That is a **trend**: price moving in one direction for a while. An **uptrend** is a staircase of **higher highs and higher lows**.
- At ₹60 per kg buyers walk away every time. That ceiling is **resistance**. At ₹40 buyers always step in. That floor is **support**.
- One day tomatoes sell out at ₹62 and people still queue. Something has changed: a **breakout**.
- A **chart** is the written record of the market. Each time period (a minute, an hour, a day) becomes one bar, and the period length is the **timeframe**. For every period the record keeps four prices, **OHLC**: **open** (first trade), **high**, **low** and **close** (last trade).
- **Chart types** are different ways of writing that record. A **line chart** keeps only the closes. A **bar chart** and a **candlestick chart** show all four prices; a candle's thick **body** runs from open to close and is coloured green if the close is above the open, red if below, with thin **wicks** up to the high and down to the low. **Heikin-Ashi** draws smoothed, averaged candles so you see the mood rather than every outburst. **Renko** ignores the clock and only draws a fixed-size brick when price has moved a set amount.

TA never asks *why* tomatoes got expensive (a bad harvest, a festival). That is **fundamental analysis**. TA only notes *that* buyers are paying more, and plans around it.

### Step by step: reading five days of Nifty 50

Here are five hypothetical daily candles for the Nifty 50 index (index points), 2 to 6 November 2026.

| Day | Open | High | Low | Close | Candle |
| --- | --- | --- | --- | --- | --- |
| 2 Nov | 24,000 | 24,120 | 23,950 | 24,080 | green |
| 3 Nov | 24,080 | 24,200 | 24,040 | 24,160 | green |
| 4 Nov | 24,150 | 24,230 | 24,060 | 24,100 | red |
| 5 Nov | 24,120 | 24,260 | 24,100 | 24,230 | green |
| 6 Nov | 24,210 | 24,300 | 24,180 | 24,280 | green |

1. **Look at one day four ways.** For 4 November, a line chart plots just 24,100. A candle shows a range of 24,230 − 24,060 = 170 points and a close 50 points below the open, so it is red, even though the close is still above 2 November's.
2. **Read the trend.** Highs: 24,120, 24,200, 24,230, 24,260, 24,300, each higher than the last. Lows: 23,950, 24,040, 24,060, 24,100, 24,180, each higher too. Higher highs and higher lows: an uptrend. The red candle on 4 November did not break that staircase; it was a pause.
3. **Smooth it with Heikin-Ashi.** The Heikin-Ashi close is the average of the four prices. For 4 November: (24,150 + 24,230 + 24,060 + 24,100) ÷ 4 = 96,540 ÷ 4 = **24,135**. The Heikin-Ashi open is the midpoint of the previous Heikin-Ashi candle's open and close, which works out to about 24,079. Close above open, so the smoothed candle is **green**. The one-day pullback disappears. Good for staying in a trend, but these are averages, not prices anyone traded at, so never place orders from them.
4. **Decide what would prove you wrong.** The staircase breaks if price falls below the most recent higher low. A trader buying near 24,280 might place a stop below 24,180, about 100 points of risk.
5. **Size the trade from the stop.** If you are willing to lose at most 1% of a ₹5,00,000 account (₹5,000), and the stop is 100 points away, you can only take a position that loses ₹50 per point. The chart produced a plan with a number attached, which is the real point of the exercise.

```mermaid
flowchart LR
  A["Trend"] --> B["Support and resistance"]
  B --> C["Setup and confirmation"]
  C --> D["Entry, stop, target"]
  D --> E["Position size"]
```

### The three old assumptions

Most of TA rests on ideas from Charles Dow, written around 1900 to 1902 and later called **Dow theory**:

- **Price reflects known information.** News and expectations are already in the price, so the chart summarises what everyone thinks.
- **Prices move in trends.** A move is more likely to continue than reverse, until a clear reversal signal appears. Dow saw trends at three scales: the **primary** trend (months to years), **secondary** corrections (weeks to months) and **minor** moves (days).
- **History rhymes.** Fear and greed make people react to similar situations in similar ways, so shapes repeat.

Timeframes matter because the same market can be rising on the weekly chart and falling on the 15-minute chart; both are true. Pick your holding period first, then a chart where one trade spans roughly 10 to 50 bars.

### What the evidence says

Studies find some support for simple, rule-based trend following (for example a 1992 study of moving-average rules on the Dow Jones from 1897 to 1986), but the edge weakened after the study period and once trading costs were counted. Many popular patterns do not survive careful testing, and many early studies tested so many rules that some looked good by luck (**data snooping**). SEBI's studies found that around 9 in 10 individual Indian equity F&O traders lost money; reading charts did not change that.

### How you will use this

- Before any trade, write the trend, the key support and resistance levels, the entry, the stop and the size.
- Use line charts for a clean view of trend, candles for detail, Heikin-Ashi to stay calm in a trend, and the real price chart for orders.
- Treat a pattern as a slight shift in odds, not a promise.
- Test any rule on past data, including costs, before trusting it.

## Core idea

### What TA is, and what it isn't

**Price action** is simply how price has moved: the sequence of highs, lows, opens and closes. A **technical analyst** (or "chartist") assumes three things, which go back to Charles Dow in the late 1800s:

1. **Price discounts everything.** Known news, earnings and expectations are already reflected in the price, so the chart is a summary of what all participants think.
2. **Prices move in trends.** Once a move starts, it is more likely to continue than reverse, until something changes.
3. **History rhymes.** Fear and greed produce recurring shapes on charts because people react to similar situations in similar ways.

| TA is | TA is not |
| --- | --- |
| A way to read supply and demand from price and volume | A way to value a business |
| A toolkit for timing entries, exits and stops | A guarantee or a prediction |
| Probabilistic: "this setup worked X% of the time" | Deterministic: "this pattern means price will go up" |
| Useful on any liquid market (stocks, indices, FX, crypto, futures) | A substitute for [[risk-management]] |

### Dow theory basics

**Dow theory** is the oldest framework in TA, distilled from Charles Dow's *Wall Street Journal* editorials (written roughly 1900 to 1902) and later formalised by William Hamilton and Robert Rhea. Its main tenets:

- **Three kinds of trend**: the **primary trend** (months to years, the "tide"), **secondary reactions** (weeks to months, corrections against the primary trend, the "waves"), and **minor trends** (days to weeks, the "ripples").
- **A primary trend has three phases**: an *accumulation* phase (informed buyers quietly buy), a *public participation* phase (the trend becomes obvious and most money is made), and a *distribution* or *excess* phase (late buyers pile in while early buyers sell).
- **A trend continues until it gives a definite reversal signal.** An uptrend is a series of **higher highs and higher lows**; it is only over when that sequence breaks (see [[trends-and-trendlines]]).
- **Indices must confirm each other.** Dow compared the Industrial and the Rail (now Transportation) averages: a new high in one should be matched by the other.
- **Volume should confirm the trend.** Volume tends to rise in the direction of the main trend (see [[volume-analysis]]).

Modern TA keeps the spirit (trends, structure, confirmation) even if few people follow Dow's exact rules.

### Timeframes

A **timeframe** is how much time one bar or candle represents: 1 minute, 5 minutes, 1 hour, 1 day, 1 week. The same market can be in an uptrend on the weekly chart and a downtrend on the 15-minute chart; both are "true".

| Trader type | Typical chart timeframes | Holding period |
| --- | --- | --- |
| Scalper | Tick, 1 to 5 min | Seconds to minutes |
| Day trader | 1 to 15 min, plus daily for context | Minutes to hours, closed by end of day |
| Swing trader | 1 hour, 4 hour, daily | Days to weeks |
| Position trader / investor | Daily, weekly, monthly | Weeks to years |

Rule of thumb: decide your holding period first, then pick a chart where one trade spans roughly 10 to 50 bars, and use a higher timeframe for context. That is [[multi-timeframe-analysis]].

### Chart types

Every chart is built from the same raw data per period: **OHLC** = **open** (first traded price), **high**, **low**, **close** (last traded price), plus **volume** (number of shares or contracts traded).

| Chart type | What one unit shows | Uses time on x-axis? | Strength | Weakness |
| --- | --- | --- | --- | --- |
| **Line chart** | Closes joined by a line | Yes | Cleanest view of trend; good for comparing assets | Hides intraday range and gaps |
| **Bar chart (OHLC bar)** | Vertical line from low to high, tick left = open, tick right = close | Yes | Full information, compact | Harder to read quickly |
| **Candlestick chart** | Box (body) from open to close, wicks to high and low; coloured up or down | Yes | Same data as a bar, easier to read at a glance | Encourages over-reading single candles |
| **Heikin-Ashi** | Smoothed candles built from averages | Yes | Trend looks cleaner; fewer colour flips | Prices shown are not real traded prices |
| **Renko** | Fixed-size "bricks"; a new brick only when price moves a set amount | No | Filters small noise; clear trend | Ignores time and volume; brick size is arbitrary |

**Heikin-Ashi** ("average bar" in Japanese) uses these formulas, per StockCharts ChartSchool:

- HA close = (open + high + low + close) / 4
- HA open = (previous HA open + previous HA close) / 2
- HA high = max(high, HA open, HA close)
- HA low = min(low, HA open, HA close)

Because each HA candle depends on the previous one, its "open" and "close" are not prices anyone traded at. Never place orders off Heikin-Ashi values; use them to read trend only.

**Renko** bricks: if the brick size is ₹10 and price rises from ₹500 to ₹534, you draw three up-bricks (510, 520, 530); a down-brick typically needs a reversal of two brick sizes, depending on the platform's settings.

### How a TA-based decision flows

```mermaid
flowchart TD
  A["Pick market and timeframe"] --> B["Read trend and structure"]
  B --> C["Mark support and resistance"]
  C --> D["Wait for a setup (pattern or signal)"]
  D --> E{"Confirmed? (close, volume)"}
  E -- No --> D
  E -- Yes --> F["Define entry, stop, target"]
  F --> G["Size position from stop distance"]
  G --> H["Execute and journal"]
```

The part most beginners skip is the last three boxes. The chart reading is only useful if it produces a specific invalidation level (stop) that lets you size the position (see [[position-sizing]]).

### What does the evidence say?

- **Brock, Lakonishok and LeBaron (1992, *Journal of Finance*)** tested simple moving-average and trading-range breakout rules on the Dow Jones Industrial Average from 1897 to 1986 and found they had predictive power, though later work showed the effect weakened after the sample period and with trading costs.
- **Lo, Mamaysky and Wang (2000, *Journal of Finance*; NBER working paper 7613)** used an automated, statistical way to detect patterns like head-and-shoulders on US stocks from 1962 to 1996 and found that several patterns did provide some incremental information about the distribution of returns, but that is not the same as a profitable strategy after costs.
- **Park and Irwin (2007, *Journal of Economic Surveys*)** reviewed many studies: most early ones found TA profitable, but many suffered from **data snooping** (testing so many rules that some look good by chance), ignoring costs, and ex-post selection.
- Trend-following on diversified futures portfolios has one of the stronger long-run records (see [[trend-following-and-mean-reversion]]), but with long losing periods.

> **Note:** Evidence for TA is weakest for single-candle and chart-pattern "signals" on their own, and strongest for systematic, rule-based trend following with disciplined risk control. Always [[backtesting|backtest]] a rule, including costs, before trusting it.

## Example

### Worked numbers: one day, four ways

Hypothetical Nifty 50 daily candle: open 24,150, high 24,230, low 24,060, close 24,100.

- **Line chart** plots just 24,100.
- **Bar or candle** shows a range of 24,230 − 24,060 = **170 points**, and a close **50 points below the open** (24,150 − 24,100), so the candle is red (bearish) even if the index was up from the previous close.
- **Heikin-Ashi close** = (24,150 + 24,230 + 24,060 + 24,100) / 4 = 96,540 / 4 = **24,135**.
- **Renko** with 50-point bricks: if the last brick ended at 24,100, nothing new is drawn today.

### Python: converting candles to Heikin-Ashi

```python
import pandas as pd

# Five hypothetical daily Nifty 50 candles (index points)
df = pd.DataFrame({
    "open":  [24000, 24080, 24150, 24120, 24210],
    "high":  [24120, 24200, 24230, 24260, 24300],
    "low":   [23950, 24040, 24060, 24100, 24180],
    "close": [24080, 24160, 24100, 24230, 24280],
}, index=pd.date_range("2026-11-02", periods=5, freq="B"))

ha = pd.DataFrame(index=df.index)
ha["close"] = (df[["open", "high", "low", "close"]].sum(axis=1)) / 4   # average of OHLC

ha_open = [(df["open"].iloc[0] + df["close"].iloc[0]) / 2]               # seed first HA open
for i in range(1, len(df)):
    ha_open.append((ha_open[i - 1] + ha["close"].iloc[i - 1]) / 2)       # midpoint of previous HA body
ha["open"] = ha_open
ha["high"] = pd.concat([df["high"], ha["open"], ha["close"]], axis=1).max(axis=1)
ha["low"] = pd.concat([df["low"], ha["open"], ha["close"]], axis=1).min(axis=1)
ha["colour"] = (ha["close"] >= ha["open"]).map({True: "green", False: "red"})

print(ha[["open", "high", "low", "close", "colour"]].round(1))
print("Regular red days:", int((df["close"] < df["open"]).sum()),
      "| HA red days:", int((ha["colour"] == "red").sum()))
```

Expected output (pandas 3.0):

```text
               open     high      low    close colour
2026-11-02  24040.0  24120.0  23950.0  24037.5    red
2026-11-03  24038.8  24200.0  24038.8  24120.0  green
2026-11-04  24079.4  24230.0  24060.0  24135.0  green
2026-11-05  24107.2  24260.0  24100.0  24177.5  green
2026-11-06  24142.3  24300.0  24142.3  24242.5  green
Regular red days: 1 | HA red days: 1
```

Read it carefully. On the regular chart, 4 November is a red candle (open 24,150, close 24,100). On Heikin-Ashi it is green, because the smoothed values still point up. The first HA candle is red only because of how it is seeded. This is exactly the trade-off: HA hides a one-day pullback (good for staying in a trend) but also delays reversal signals and shows prices that never traded (bad for precise entries and stops).

### Worked check of the second HA candle

- HA close (3 Nov) = (24,080 + 24,200 + 24,040 + 24,160) / 4 = 96,480 / 4 = 24,120.
- HA open (3 Nov) = (HA open 2 Nov + HA close 2 Nov) / 2 = (24,040 + 24,037.5) / 2 = 24,038.75.
- HA low = min(24,040, 24,038.75, 24,120) = 24,038.75, which is why the HA low is not the real low.

## Pitfalls

- **Treating patterns as predictions.** A pattern shifts odds slightly at best. Always define what would prove you wrong before entering, and size the trade so being wrong is affordable.
- **Seeing what you want to see.** Chart reading is subjective; two people will draw different lines. Write down objective rules (for example "swing low = lowest low of 2 bars on each side") so you can test them.
- **Indicator soup.** Stacking ten indicators that are all calculated from the same closing prices does not add ten independent confirmations. Use a few tools that answer different questions (trend, level, volatility).
- **Ignoring costs.** Brokerage, taxes such as India's STT, spread and slippage can turn a small edge negative, especially on short timeframes. See [[taxes-and-regulation]].
- **Using smoothed charts for orders.** Heikin-Ashi and Renko values are not real prices. Place entries and stops off the actual price chart.
- **Mixing timeframes inconsistently.** Entering on a 5-minute signal while "justifying" it with a weekly chart, then holding the trade with no plan for either, is a common way to turn a small loss into a large one.
- **Survivorship and hindsight.** Famous chart examples are cherry-picked winners. The failed patterns rarely make it into books.

> **Note:** SEBI's studies of Indian equity F&O traders found that the large majority of individual traders lose money (around 9 in 10 in FY22 and again in FY2024-25). Chart skills alone do not change that; costs, leverage and risk control matter more.

## Revision questions

<details>
<summary>What are the three core assumptions of technical analysis?</summary>

Price discounts all known information; prices move in trends that tend to persist; and history tends to repeat because crowd psychology repeats. These come from Charles Dow's work in the late 1800s and early 1900s.

</details>

<details>
<summary>In Dow theory, what are the three kinds of trend and how long does each last?</summary>

The primary trend (months to years), secondary reactions against it (weeks to months), and minor trends (days to weeks). Dow likened them to the tide, waves and ripples.

</details>

<details>
<summary>How is a Heikin-Ashi close calculated, and why should you not place orders from Heikin-Ashi prices?</summary>

HA close = (open + high + low + close) / 4, and HA open is the midpoint of the previous HA candle's open and close. Because they are averages, these values often never actually traded, so stops or limit orders based on them would be at the wrong prices.

</details>

<details>
<summary>What is the main weakness of a line chart compared with a candlestick chart?</summary>

A line chart shows only closing prices, so it hides the open, the intraday range, wicks and gaps. Two days with the same close but very different ranges look identical.

</details>

<details>
<summary>What does the academic evidence broadly say about technical analysis?</summary>

Some simple rules (moving averages, breakouts, trend following) have shown predictive power in some markets and periods, and Lo, Mamaysky and Wang (2000) found some patterns carry information. But many studies suffer from data snooping and ignore costs, and edges tend to shrink after publication. Test rules yourself, with costs.

</details>

<details>
<summary>A Renko chart uses 20-point bricks. Price moves from 1,000 to 1,065 without a 40-point reversal. How many bricks are drawn?</summary>

Three up-bricks (1,020, 1,040, 1,060). The last 5 points are not enough for a fourth brick, and time passing does not create bricks.

</details>

## Related

- [[candlestick-charts]]
- [[support-and-resistance]]
- [[trends-and-trendlines]]
- [[multi-timeframe-analysis]]
- [[fundamental-analysis]]
- [[backtesting-pitfalls]]
