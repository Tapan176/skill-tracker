---
title: "Multi-timeframe analysis"
summary: "Top-down analysis across timeframes: use a higher timeframe for trend and context, a middle one for the setup, and a lower one for the entry. Covers choosing timeframe ratios, alignment, Elder's Triple Screen idea, worked INR/USD numbers and a pandas resampling example."
parent: technical-analysis
order: 100
level: intermediate
tags: [trading, technical-analysis, multi-timeframe, top-down-analysis]
updated: 2026-12-09
sources:
  - https://www.oreilly.com/library/view/trading-systems-and/9781119605355/c19.xhtml
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.resample.html
---

## TL;DR

The same market can be in an uptrend on the weekly chart, a pullback on the daily chart and a downtrend on the 15-minute chart, all at once. **Multi-timeframe analysis (MTFA)** deals with this by reading charts **top-down**: a **higher timeframe** sets the direction and the key levels, a **middle timeframe** finds the setup, and a **lower timeframe** times the entry and stop. The goal is to trade *with* the bigger picture and use the smaller picture only for precision. A common rule of thumb is a ratio of about 4–6x between neighbouring timeframes, for example weekly / daily / 1-hour for swing trading.

## Explained simply

### The problem, before any jargon

Open the same stock on three charts and you can get three different stories. The weekly chart climbs steadily. The daily chart has been falling for a week. The 15-minute chart is bouncing up and down. Which one is "the trend"? All of them, at their own scale. A beginner who watches only the 15-minute chart may sell short into what is actually a small dip inside a six-month rise. A beginner who watches only the weekly chart knows the direction but has no idea where to get in, and ends up with a stop so far away that the position must be tiny.

**Multi-timeframe analysis (MTFA)** fixes this with a simple routine: look at a big chart first to decide the direction, then at smaller charts to decide when and where to act.

### The picture to keep in your head

Think of planning a car journey from Mumbai to Pune with three maps.

- The **country map** is the **higher timeframe (HTF)**. A **timeframe** is how much time each bar (or **candle**) on a chart represents: one week, one day, one hour. The country map tells you the direction (south-east) and the big landmarks. In trading, that is the **trend** (are prices making higher highs and higher lows, or lower ones?) and the major **support** and **resistance** levels (prices where buying or selling has repeatedly stepped in).
- The **city map** is the **middle timeframe (MTF)**. It shows which highway ramp to take right now. In trading, that is the **setup**: a specific situation worth acting on, such as a **pullback** (a temporary dip against the main trend) reaching a support level.
- The **street map** is the **lower timeframe (LTF)**. It tells you the exact moment to pull out of the car park. In trading, that is the **trigger** for your entry, and the nearby price where you place your **stop** (the price at which you accept you are wrong and exit).

You always read the maps **top-down**: country, then city, then street. When all three agree (big trend up, pullback ending, small chart turning up), the timeframes are **aligned**. When the street map points the opposite way from the country map, you are driving against the main direction: a **counter-trend** trade, which deserves smaller size or a pass.

Choosing the maps: start from how long you plan to hold, which sets your middle timeframe, then go one step up and one down. Steps of roughly 4 to 6 times keep the charts different enough to be useful. A swing trader holding for days to weeks might use weekly, daily and 1-hour charts.

### Step by step: a top-down plan for one stock

This follows the hypothetical NSE stock in this topic's example. Your rule is to risk ₹5,000 per trade.

1. **Weekly (direction).** Six months of higher highs and higher lows, price above a rising 30-week moving average. The last high, ₹1,260, is resistance. Decision: **long trades only**, target ₹1,260.
2. **Daily (setup).** Price has pulled back from ₹1,245 to ₹1,200, landing on its rising 50-day moving average and an old breakout level. A momentum gauge (RSI) has cooled to about 42. Decision: **a pullback to support in an uptrend**, worth watching.
3. **1-hour (trigger).** Price forms a small base, and its most recent small peak (swing high) is ₹1,203. Decision: **buy if price breaks above ₹1,203**.
4. **Choose the stop.** You have two sensible places: below the daily swing low at ₹1,160, or below the much closer 1-hour swing low at ₹1,188.
5. **Size the trade from the stop.** Quantity = ₹5,000 ÷ risk per share, rounded down.

| Stop based on | Stop | Risk per share | Shares | Loss if stopped | Profit at ₹1,260 | Reward : risk |
| --- | --- | --- | --- | --- | --- | --- |
| Daily swing low | ₹1,160 | ₹43 | 116 | ₹4,988 | ₹6,612 | 1.3 |
| 1-hour swing low | ₹1,188 | ₹15 | 333 | ₹4,995 | ₹18,981 | 3.8 |

6. **Read the trade-off.** Both plans risk about the same ₹5,000. The tighter 1-hour stop lets you buy almost three times as many shares, so reaching ₹1,260 pays nearly three times as much. But a ₹15 cushion on a stock that can move ₹25 in an ordinary day will be hit by random wiggles much more often. The lower timeframe improves the **reward-to-risk ratio** (profit at target divided by loss at stop) and usually lowers the **win rate**. Only your records over many trades can say which version works better for you.

### When the maps disagree

A US stock is in a weekly downtrend, below a falling 200-day moving average. On the daily chart it has just rallied three days from $80 to $86, heading into its falling 50-day average at $87. Looking only at the daily chart, it looks like a breakout. Looking top-down, it is a bounce into resistance inside a bigger decline. The sensible choices are to skip it, or to treat it as a possible short if the hourly chart turns down below $87.

### Elder's Triple Screen, the classic version

Alexander Elder's **Triple Screen** method (from the 1980s, described in his 1993 book *Trading for a Living*) is the best-known recipe. Screen one: a trend tool on the long timeframe picks the only allowed direction. Screen two: an oscillator on the middle timeframe finds dips against that direction. Screen three: price on the short timeframe confirms that the dip is turning back before you enter.

### A trap when testing it with code

If you build weekly bars from daily data, a weekly bar is only known after Friday's close. If your backtest lets Monday to Friday "see" the finished week, it is using information from the future, called **look-ahead bias**, and results look better than reality. The pandas example in this topic shifts the weekly values by one day to prevent this.

### How you will use this

- Before any trade, write one line per timeframe: direction, setup, trigger.
- Trade with the higher timeframe; treat counter-trend trades as a separate, smaller-size setup or skip them.
- Use the higher timeframe's levels as targets and the lower timeframe's structure for the stop.
- Always size from the stop distance, so a tighter stop means more shares, not more risk.
- Stick to two or three timeframes; more charts give more conflicting signals, not more certainty.

## Core idea

### Why one timeframe is not enough

A **timeframe** is the period each bar or candle represents: 5-minute, 1-hour, daily, weekly. Trends exist on every timeframe at once, and they are **nested**: a daily uptrend is made of several smaller up-and-down swings on the hourly chart, and is itself one swing within the weekly picture.

Looking only at one chart causes two classic errors:

- **Too low**: you see a strong 5-minute downtrend and short it, not noticing price has just reached weekly support in a long-term uptrend. You are swimming against a much bigger current.
- **Too high**: you see a weekly uptrend and buy, but your stop has to be so wide (weekly swing low) that your position is tiny, or you enter right at a short-term top.

### The three roles

| Role | Also called | Question it answers | Typical tools |
| --- | --- | --- | --- |
| **Higher timeframe (HTF)** | Trend / context / "tide" | Which direction should I trade, and where are the big levels? | 50/200 MA slope, market structure, major [[support-and-resistance]] |
| **Middle timeframe (MTF)** | Setup / "wave" | Is there a pullback or pattern worth acting on now? | Pullback to MA, [[chart-patterns]], oscillator dip ([[momentum-indicators]]) |
| **Lower timeframe (LTF)** | Entry / trigger / "ripple" | Exactly where do I enter and where is the stop? | Break of a small swing high, candlestick trigger, VWAP |

### Choosing timeframes

Pick your **main (setup) timeframe** from your holding period, then go one step up and one step down. A factor of roughly 4–6 between levels keeps them distinct without losing the connection; Alexander Elder's **Triple Screen** method (introduced in the 1980s and described in his book *Trading for a Living*, 1993) suggested about five.

| Style | Higher (trend) | Middle (setup) | Lower (entry) |
| --- | --- | --- | --- |
| [[position-trading]] | Monthly | Weekly | Daily |
| [[swing-trading]] | Weekly | Daily | 1-hour (or 4-hour) |
| [[day-trading]] | Daily | 1-hour or 15-minute | 5-minute |
| [[scalping]] | 15-minute | 5-minute | 1-minute or tick |

Fewer is better: three timeframes is plenty, two is often enough.

### Elder's Triple Screen in one paragraph

Screen 1 uses a trend-following tool (Elder used the slope of a weekly MACD histogram or a weekly EMA) on the long timeframe to decide the direction: only longs or only shorts. Screen 2 uses an oscillator on the intermediate timeframe (daily) to find moves *against* that tide, i.e. buy dips in an uptrend. Screen 3 uses price on the short timeframe (or an order such as a buy-stop above the previous bar's high) to enter only when the pullback starts turning back in the trend's direction.

### The process

```mermaid
flowchart TD
  A["Higher TF: trend up, down or range?"] -->|"Range or unclear"| X["Stand aside or trade the range edges only"]
  A -->|"Up"| B["Mark HTF levels: support, resistance, MAs"]
  B --> C["Middle TF: pullback or pattern into a level?"]
  C -->|"No"| W["Wait, set alerts"]
  C -->|"Yes"| D["Lower TF: trigger, e.g. break of small swing high"]
  D --> E["Stop beyond lower or middle TF structure"]
  E --> F["Size from stop distance, target at next HTF level"]
```

**Alignment** means the timeframes agree: HTF up, MTF pullback ending, LTF turning up. When they conflict (HTF down, MTF up), you are trading a counter-trend bounce, which should be treated as a different, usually lower-probability, setup with smaller size or skipped.

### What the lower timeframe buys you

Entering on a lower timeframe usually allows a **tighter stop** for the same idea. A tighter stop means a larger position for the same rupee risk and a better **reward-to-risk** ratio (see [[risk-reward-and-expectancy]]). The cost: tighter stops get hit by noise more often, so the **win rate** usually falls. MTFA is not free improvement; it is a trade-off that you must test.

## Example

### 1. A top-down swing trade plan (INR, hypothetical)

A hypothetical NSE stock:

- **Weekly**: higher highs and higher lows for six months; price is above a rising 30-week MA. Weekly resistance at the prior high ₹1,260. **Bias: long only.**
- **Daily**: price has pulled back from ₹1,245 to ₹1,200, right at the rising 50-day MA and an old breakout level; RSI(14) dipped to about 42. **Setup: pullback to support in an uptrend.**
- **1-hour**: price makes a small base; a break above the 1-hour swing high at ₹1,203 is the trigger. **Entry ₹1,203.**

Two possible stops, with a fixed risk of ₹5,000 per trade:

| Stop based on | Stop price | Risk per share | Quantity = 5,000 / risk | Reward to ₹1,260 | Reward : risk |
| --- | --- | --- | --- | --- | --- |
| Daily swing low | ₹1,160 | 1,203 − 1,160 = ₹43 | 116 shares | ₹57 | 57 / 43 = 1.3 |
| 1-hour swing low | ₹1,188 | 1,203 − 1,188 = ₹15 | 333 shares | ₹57 | 57 / 15 = 3.8 |

The hourly stop gives nearly three times the reward-to-risk ratio, but a ₹15 stop on a stock that might move ₹25 a day (check its ATR, see [[volatility-indicators]]) will be hit by ordinary noise far more often. Neither is "right"; your journal and backtests decide which works for you.

### 2. Conflicting timeframes (USD, hypothetical)

A US stock: weekly downtrend (lower highs, below a falling 200-day MA), but the daily chart shows a sharp three-day rally from $80 to $86 into the falling 50-day MA at $87. A trader looking only at the daily chart sees "breakout momentum". The top-down view says: a counter-trend rally into resistance in a downtrend. Options: skip it, or treat it as a short setup if the hourly chart rolls over beneath $87, with the stop above the 50-day MA.

### 3. pandas: deriving the higher timeframe without look-ahead

You rarely need separate data downloads for each timeframe: resample the lower-timeframe bars. The crucial detail is to use only **completed** higher-timeframe bars; a weekly bar is not known until Friday's close.

```python
import numpy as np
import pandas as pd

# 150 hypothetical trading days for an index-tracking ETF (INR), uptrend with pullbacks
days = pd.bdate_range("2026-01-05", periods=150)
t = np.arange(150)
daily = pd.DataFrame({"close": 250 + 0.4 * t + 8 * np.sin(t / 6)}, index=days).round(2)

# Higher timeframe: resample daily closes to weekly (week ending Friday)
weekly = daily["close"].resample("W-FRI").last().to_frame()
weekly["sma10w"] = weekly["close"].rolling(10).mean()
weekly["trend_up"] = weekly["close"] > weekly["sma10w"]

# Map weekly values onto days, then shift one day so each day only sees COMPLETED weeks
htf = weekly["trend_up"].reindex(daily.index, method="ffill").shift(1)

daily["ema20"] = daily["close"].ewm(span=20, adjust=False).mean()
daily["htf_up"] = htf.fillna(False).astype(bool)
daily["pullback"] = daily["close"] < daily["ema20"]       # lower-TF setup: dip below 20-day EMA
daily["setup"] = daily["htf_up"] & daily["pullback"]

print(weekly.tail(4).round(2))
print(daily.loc["2026-07-01":"2026-07-10"].round(2))
print("days with aligned setup:", int(daily["setup"].sum()))
```

Expected output (pandas 2.x/3.x):

```text
             close  sma10w  trend_up
2026-07-10  300.92  295.04      True
2026-07-17  298.22  295.69      True
2026-07-24  300.36  296.94      True
2026-07-31  307.24  299.27      True
             close   ema20  htf_up  pullback  setup
2026-07-01  306.67  301.04    True     False  False
2026-07-02  306.09  301.52    True     False  False
2026-07-03  305.37  301.89    True     False  False
2026-07-06  304.55  302.14    True     False  False
2026-07-07  303.66  302.28    True     False  False
2026-07-08  302.73  302.33    True     False  False
2026-07-09  301.80  302.28    True      True   True
2026-07-10  300.92  302.15    True      True   True
days with aligned setup: 34
```

What it shows:

- `resample("W-FRI").last()` builds weekly closes labelled by the Friday that ends each week.
- `reindex(..., method="ffill").shift(1)` spreads each weekly value onto the following days, and the one-day shift means Friday itself still uses the *previous* week's trend. Without it, Friday's daily row would "know" the weekly close before the day ends: a subtle **look-ahead bias** that makes MTF backtests look better than reality (see [[backtesting-pitfalls]]).
- The `setup` column flags days when the weekly trend is up and the daily close dips below its 20-day EMA: a basic "buy the pullback in an uptrend" filter. It is a screen, not a strategy: entries, stops and exits still need defining and testing.

## Pitfalls

- **Timeframe hopping.** Looking for *any* timeframe that agrees with the trade you already want, or switching to a lower timeframe to "justify" holding a loser. Fix your timeframes in your trading plan and do not change them mid-trade.
- **Too many timeframes.** Five charts will always disagree somewhere, producing paralysis. Use two or three with clear roles.
- **Ignoring the higher timeframe's levels.** A perfect hourly entry straight into weekly resistance has little room to run. Always mark HTF levels first.
- **Stops too tight for the instrument.** An LTF stop inside normal daily noise turns good ideas into repeated small losses. Compare the stop to ATR on the setup timeframe.
- **Look-ahead in code.** Using an unfinished weekly or daily bar in a backtest; shift HTF data so only completed bars are visible.
- **Mismatched sessions and time zones.** Weekly bars for NSE (Monday–Friday IST) and US stocks (ET) close at different times; crypto trades all week and its "weekly close" depends on the exchange's time zone (often UTC). Be explicit.
- **Assuming alignment is an edge in itself.** It is a sensible filter that keeps you trading with the dominant trend, but it does not guarantee profits. Measure its effect in your own backtest or journal.

> **Note:** MTFA improves *context and precision*; it does not create an edge from nothing. If the underlying setup has no positive expectancy, a nicer entry on the 5-minute chart will not save it.

## Revision questions

<details>
<summary>What is the job of each timeframe in a top-down analysis?</summary>

The higher timeframe sets the trend direction and key levels (where to look and which side to trade). The middle timeframe identifies the setup, such as a pullback to support. The lower timeframe times the entry and defines a tight, structure-based stop.

</details>

<details>
<summary>A swing trader's main chart is daily. Which higher and lower timeframes fit, and why?</summary>

Weekly for trend and 1-hour (or 4-hour) for entry. They are roughly a factor of 4–6 apart, so each adds distinct information while remaining connected to the daily view.

</details>

<details>
<summary>What does "timeframe alignment" mean, and what should you do when timeframes conflict?</summary>

Alignment means the higher timeframe trend, the middle timeframe setup and the lower timeframe trigger all point the same way. When they conflict, the trade is counter-trend relative to the bigger picture; skip it or treat it as a separate, lower-probability setup with smaller size.

</details>

<details>
<summary>Entry ₹800, daily-based stop ₹770, hourly-based stop ₹790, risk ₹3,000. Compare the quantities.</summary>

Daily stop: risk per share ₹30 → 3,000 / 30 = 100 shares. Hourly stop: risk per share ₹10 → 3,000 / 10 = 300 shares. The hourly stop triples the position for the same risk but is more likely to be hit by noise.

</details>

<details>
<summary>How can multi-timeframe logic introduce look-ahead bias in a backtest?</summary>

If a daily bar uses the current week's weekly value, it is using information (the weekly close) that is not known until the week ends. Fix it by using only completed higher-timeframe bars, e.g. shifting the mapped weekly values by one period.

</details>

## Related

- [[trends-and-trendlines]]
- [[moving-averages]]
- [[swing-trading]]
- [[day-trading]]
- [[stop-loss-placement]]
- [[backtesting-pitfalls]]
