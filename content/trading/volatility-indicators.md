---
title: "Volatility indicators: ATR, Bollinger Bands and Keltner Channels"
summary: "How to measure how much price moves: True Range and ATR, Bollinger Bands, Keltner Channels and the squeeze, historical vs implied volatility (VIX, India VIX), and using ATR to set stops and position size."
parent: technical-analysis
order: 90
level: intermediate
tags: [trading, technical-analysis, volatility, atr, bollinger-bands]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-true-range-atr
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/bollinger-bands
  - https://www.bollingerbands.com/bollinger-band-rules
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/keltner-channels
  - https://www.cboe.com/tradable-products/vix/
  - https://www.nseindia.com/products-services/indices-indiavix-index
---

## TL;DR

**Volatility** is how much and how fast price moves, regardless of direction. Volatility indicators do not tell you *which way* price will go; they tell you *how far* it typically goes, which is exactly what you need to place stops, size positions and set realistic targets. **ATR** measures the average bar range including gaps. **Bollinger Bands** put bands two standard deviations around a 20-period average; **Keltner Channels** put bands a multiple of ATR around an EMA. **Historical volatility** is measured from past returns; **implied volatility** (VIX, India VIX) is the market's forecast priced into options. The single most useful practical idea here: set stops in ATR units and size the position so a stop-out costs a fixed amount.

## Explained simply

### The problem, before any jargon

Suppose a stock drops ₹5 today. Is that a big deal? You cannot say without knowing what is normal for that stock. If it usually moves ₹40 a day, ₹5 is nothing. If it usually moves ₹3, ₹5 is a lot. Every practical trading decision depends on this sense of "normal": how far away to put a stop so ordinary wobbles do not knock you out, how many shares to buy so one losing trade does not hurt too much, and whether a target is realistic.

**Volatility** is that sense of normal, measured: how much and how fast price moves, *regardless of direction*. Volatility indicators never tell you whether price will go up or down. They tell you how far it typically travels, which is exactly what stops and position sizes need.

### The picture to keep in your head

Think of your daily commute. On an ordinary day the trip takes 40 minutes, give or take 5. In the monsoon it takes 40 minutes, give or take 25.

- **ATR (Average True Range)** is "how much does my trip time usually vary these days?". It is the average size of a day's price move over the last 14 days, in rupees or dollars. A 5-minute buffer is fine on dry days and hopeless in the monsoon; likewise a stop tighter than the market's normal daily move will be hit by noise.
- The "move" ATR averages is the **True Range (TR)** of each bar (a bar is one day's open, high, low and close). It is the day's high minus low, but stretched to include any overnight jump from the previous close, called a **gap**. If traffic was already terrible before you left home, that still counts toward your trip.
- **Bollinger Bands** draw a "normal range" around your average trip time: an average line with a band above and below whose width grows and shrinks with recent variation. Width is set by the **standard deviation**, the usual statistical measure of how spread out numbers are.
- A **squeeze** is when that range becomes unusually narrow. Long calm stretches tend to end in a big move, but the range does not tell you whether you will be early or late.
- **Historical volatility** is how variable your trips *were* last month. **Implied volatility** is what the traffic forecast *expects* next month; in markets the forecast is read from option prices. The **VIX** (for the S&P 500) and **India VIX** (for Nifty 50) are such forecasts, quoted as yearly percentages.

Volatility also **clusters** (wild weeks follow wild weeks) and **mean-reverts** (extremes do not last forever), just like rainy seasons.

### Step by step: from one day's prices to a stop and a share count

**Part 1: the True Range of a gap day.** Yesterday's close was ₹100. Today the stock opened higher, with a high of ₹106 and a low of ₹103.

1. High minus low: 106 − 103 = 3.
2. High minus yesterday's close: |106 − 100| = 6.
3. Low minus yesterday's close: |103 − 100| = 3.
4. TR is the largest of the three: **6**. Plain high minus low would have said 3 and missed the overnight jump.

**Part 2: updating ATR.** ATR uses Wilder's smoothing, a running average where today's TR gets a weight of 1/14: new ATR = (yesterday's ATR × 13 + today's TR) / 14. If yesterday's ATR was ₹4.00:

5. (4.00 × 13 + 6) / 14 = (52 + 6) / 14 = 58 / 14 ≈ **₹4.14**. One gap day nudged it up, but did not jump it to 6. ATR reacts steadily, not wildly.

**Part 3: using ATR for a stop and size.** A different stock: entry ₹2,000, ATR(14) = ₹40. Account ₹5,00,000, and you risk 1% per trade, which is ₹5,000.

6. Stop 2 × ATR below entry: distance 2 × 40 = ₹80, stop at ₹1,920.
7. Shares = rupee risk ÷ stop distance = 5,000 ÷ 80 = 62.5, rounded down to **62**.
8. Loss if the stop is hit: 62 × 80 = ₹4,960, just under the budget (before costs, and more if price gaps through the stop).

| Stock | ATR | Stop distance (2 × ATR) | Shares for ₹5,000 risk |
| --- | --- | --- | --- |
| Jumpy | ₹40 | ₹80 | 62 |
| Calm | ₹20 | ₹40 | 125 |

Same rupee risk, very different share counts. That is the main practical payoff of this topic: the volatile stock automatically gets a wider stop and a smaller position.

### Reading Bollinger Bands without fooling yourself

The default bands use the last 20 closes: the middle line is their simple average, and the outer bands are 2 standard deviations above and below. Say Nifty's 20-day average is 22,000 and the standard deviation is 250 points.

- Upper band: 22,000 + 2 × 250 = 22,500. Lower band: 21,500.
- If today's close is 22,400, it sits 90% of the way up the band. That position is called **%b** (0 = lower band, 1 = upper band), so %b = 0.90.
- **BandWidth** is the band's width as a fraction of the middle: 1,000 / 22,000 ≈ 4.55%. If that is the narrowest in six months, it is a squeeze.

Touching the upper band is **not** a sell signal by itself. In a strong trend, price can ride along the band for weeks. And market returns have more extreme days than a textbook bell curve, so more than 5% of closes land outside the bands.

**Keltner Channels** are the same idea built from ATR instead of standard deviation: an exponential moving average (EMA, an average that weights recent prices more) with bands a multiple of ATR above and below. They move more smoothly. When Bollinger Bands shrink inside the Keltner Channels, volatility is very compressed.

### Turning a yearly number into a daily one

Volatility figures like VIX are quoted per year. To get a typical one-day move, divide by √252 ≈ 15.9 (252 is roughly the number of trading days in a year). VIX at 16 means about a 1% daily move for the S&P 500; India VIX at 13 means about 0.8% a day for Nifty. These are one standard deviation, so many days will be bigger.

### How you will use this

- Set stops a multiple of ATR from entry (commonly 1.5 to 3), or check that a chart-based stop is at least about 1 ATR away.
- Size every position from the stop distance so each loss costs the same amount.
- Compare instruments with ATR% (ATR divided by price) rather than raw ATR.
- Treat a squeeze as "a big move may be coming", never as "it will go up".
- Before buying options, compare implied volatility with recent historical volatility: if implied is much higher, you are paying for a storm the market already expects.

## Core idea

### Why volatility matters for a trader

- A ₹5 move means nothing on a stock that typically moves ₹40 a day and a lot on one that moves ₹3. Volatility gives you a **yardstick** for "normal".
- Volatility **clusters**: calm periods tend to follow calm periods and wild ones follow wild ones. It also tends to **mean-revert**: extremes of low or high volatility do not last forever.
- Volatility drives risk. The same number of shares in a more volatile stock is a bigger bet. See [[position-sizing]] and [[risk-management]].

### True Range and ATR

J. Welles Wilder Jr. introduced the **Average True Range** in 1978 (in *New Concepts in Technical Trading Systems*). The **True Range (TR)** of a bar is the largest of:

```text
TR = max( high - low,
          |high - previous close|,
          |low  - previous close| )
```

The last two terms capture **gaps**: if a stock closed at ₹100 and opened at ₹105 the next day, the overnight move counts as range.

**ATR** is the Wilder-smoothed average of TR, default 14 periods:

```text
first ATR = mean of the first 14 TRs
ATR(today) = (ATR(yesterday) x 13 + TR(today)) / 14
```

ATR is in **price units** (rupees, dollars, points). To compare instruments, use **ATR%** = ATR / close × 100.

```chart
title: ATR rises when ranges widen
caption: The same trend, first calm, then with wide swings. ATR 14 roughly doubles, so a stop of "2 x ATR" automatically moves further away.
path: [[0,100],[30,104],[34,98],[37,106],[40,97],[43,106],[46,96],[50,104],[54,97],[60,102]]
bars: 61
noise: 0.03
height: 200
indicators: [atr 14]
```


### Bollinger Bands

Created by John Bollinger in the 1980s. Default 20 periods, 2 standard deviations:

```text
middle band = 20-period SMA of close
upper band  = middle + 2 x (20-period standard deviation of close)
lower band  = middle - 2 x (20-period standard deviation of close)

%b        = (close - lower) / (upper - lower)     # 1 = at upper band, 0 = at lower band
BandWidth = (upper - lower) / middle               # width as a fraction of price
```

The standard deviation is the **population** formula (divide by N, not N − 1). Key points:

- Bands widen when volatility rises and contract when it falls.
- Price touching the upper band is **not** automatically a sell. Bollinger's own rules say tags of the bands are not signals in themselves; in strong trends price can "walk the band".
- A **squeeze** (BandWidth at a multi-month low) signals unusually low volatility, which often precedes a bigger move. It does not tell you the direction.
- Because returns have fat tails, more than about 5% of closes fall outside the bands; the "95% inside" rule from the normal distribution is only a rough guide.

```chart
title: Bollinger squeeze, then expansion
caption: Bands (20-period SMA plus or minus 2 standard deviations) narrow during the quiet range, then widen sharply when price breaks out.
path: [[0,96],[14,104],[20,99.5],[48,100.5],[52,100],[72,118]]
bars: 73
noise: 0.03
indicators: [bb 20 2]
marks: [{ at: 40, text: Squeeze, pos: below }]
```


### Keltner Channels

The original version is from Chester Keltner's 1960 book; the modern version, popularised by Linda Bradford Raschke, uses ATR:

```text
middle = 20-period EMA of close
upper  = middle + 2 x ATR(10)
lower  = middle - 2 x ATR(10)
```

(Those are StockCharts' defaults; many platforms use ATR period equal to the EMA period.) Keltner Channels are smoother than Bollinger Bands because ATR changes more slowly than standard deviation. A popular combination: when the Bollinger Bands contract *inside* the Keltner Channels, volatility is very compressed (the idea behind John Carter's "TTM Squeeze").

### Historical vs implied volatility

| | Historical (realised) volatility | Implied volatility |
| --- | --- | --- |
| Source | Past price returns | Current option prices |
| Looks | Backward | Forward (market's expectation) |
| Formula | Std dev of daily log returns × √252 | Solved from an option pricing model or a VIX-style formula |
| Example | 20-day HV of Reliance | India VIX (from Nifty options), Cboe VIX (from S&P 500 options) |

- **Historical volatility (HV)**: compute daily **log returns** ln(Cₜ / Cₜ₋₁), take their standard deviation over N days, multiply by √252 (approximate trading days per year) to annualise.
- **Implied volatility (IV)**: the volatility that, plugged into an option model, reproduces the option's market price. See [[options-greeks]].
- **Cboe VIX** estimates the 30-day expected volatility of the S&P 500 from SPX option prices. **India VIX**, published by NSE, applies a similar method to Nifty 50 options. Both are quoted as annualised percentages.
- Rule of thumb: divide an annualised figure by √252 ≈ 15.9 to get a typical one-day move. VIX at 16 implies roughly a 1% daily move in the S&P 500; India VIX at 13 implies roughly 0.8% a day for Nifty (about one standard deviation, so many days will be bigger).

### Using ATR for stops and sizing

```mermaid
flowchart LR
  A["Entry price"] --> B["ATR(14)"]
  B --> C["Stop = entry - k x ATR"]
  C --> D["Risk per share = k x ATR"]
  E["Account risk, e.g. 1%"] --> F["Quantity = account risk / risk per share"]
  D --> F
```

- **ATR stop**: place the stop k × ATR away from entry (k is commonly 1.5–3). It adapts automatically: wider in volatile markets, tighter in calm ones.
- **Chandelier exit** (Chuck LeBeau): a trailing stop for longs at the highest high of the last 22 bars (or since entry) minus 3 × ATR(22).
- **ATR sizing**: risk the same money on every trade by dividing your rupee risk by the ATR-based stop distance. Volatile stocks automatically get smaller positions. Detail in [[stop-loss-placement]] and [[position-sizing]].

## Example

### 1. True Range with a gap, and the next ATR (INR)

Yesterday's close: ₹100. Today: high ₹106, low ₹103 (the stock gapped up).

- high − low = 106 − 103 = 3
- |high − previous close| = |106 − 100| = 6
- |low − previous close| = |103 − 100| = 3
- **TR = 6** (the gap is counted; plain high − low would have said 3)

If yesterday's ATR(14) was ₹4.00: ATR = (4.00 × 13 + 6) / 14 = (52 + 6) / 14 = 58 / 14 = **₹4.14**.

### 2. Bollinger Bands on Nifty (hypothetical)

20-day SMA of Nifty 50 = 22,000; 20-day standard deviation = 250 points; today's close = 22,400.

- Upper = 22,000 + 2 × 250 = **22,500**; lower = 22,000 − 500 = **21,500**
- %b = (22,400 − 21,500) / (22,500 − 21,500) = 900 / 1,000 = **0.90** (near the upper band)
- BandWidth = 1,000 / 22,000 = **0.0455**, i.e. 4.55% of price. If this were the lowest BandWidth in six months, it would be a squeeze.

### 3. ATR stop and position size (INR)

Account ₹5,00,000; risk 1% per trade = ₹5,000. Hypothetical entry ₹2,000; ATR(14) = ₹40; stop at 2 × ATR.

- Stop distance = 2 × 40 = ₹80 → stop at 2,000 − 80 = **₹1,920**
- Quantity = 5,000 / 80 = 62.5 → round down to **62 shares**
- Position value = 62 × 2,000 = ₹1,24,000; loss if stopped = 62 × 80 = ₹4,960 (before costs and slippage; a gap through the stop can lose more)

A calmer stock with ATR ₹20 would get a ₹40 stop and 125 shares for the same rupee risk.

### 4. Historical vs implied (USD)

A hypothetical US stock's daily log returns over 20 days have a standard deviation of 1.2%. Annualised HV = 1.2% × √252 = 1.2% × 15.87 = **19.0%**. If its options imply 30%, the market is pricing more movement than recently realised (perhaps an earnings date is coming); see [[options-greeks]] for IV crush.

### 5. pandas: ATR, Bollinger Bands, Keltner Channels, HV

```python
import numpy as np
import pandas as pd

# 40 hypothetical daily bars for an S&P 500 stock (USD)
t = np.arange(40)
close = pd.Series(200 + 0.5 * t + 6 * np.sin(t / 3), name="close").round(2)
high = (close + 2 + (t % 5) * 0.4).round(2)
low = (close - 2 - (t % 4) * 0.5).round(2)

# True range: the largest of three distances, so gaps are counted
prev_close = close.shift(1)
tr = pd.concat([high - low, (high - prev_close).abs(), (low - prev_close).abs()], axis=1).max(axis=1)
atr = tr.ewm(alpha=1 / 14, adjust=False).mean()    # Wilder smoothing (seeded from first TR, not an SMA)

mid = close.rolling(20).mean()
sd = close.rolling(20).std(ddof=0)                   # Bollinger uses population standard deviation
upper, lower = mid + 2 * sd, mid - 2 * sd
pct_b = (close - lower) / (upper - lower)
bandwidth = (upper - lower) / mid

ema20 = close.ewm(span=20, adjust=False).mean()
kc_upper, kc_lower = ema20 + 2 * atr, ema20 - 2 * atr

log_ret = np.log(close / close.shift(1))
hv20 = log_ret.rolling(20).std() * np.sqrt(252)      # annualised historical volatility

out = pd.DataFrame({"close": close, "atr14": atr, "bb_up": upper, "bb_low": lower,
                    "%b": pct_b, "kc_up": kc_upper, "kc_low": kc_lower, "hv20": hv20})
print(out.tail(5).round(2))
```

Expected output:

```text
     close  atr14   bb_up  bb_low    %b   kc_up  kc_low  hv20
35  212.80   5.49  220.59  204.36  0.52  222.35  200.40  0.11
36  214.78   5.41  219.99  206.13  0.62  222.52  200.88  0.11
37  217.11   5.40  219.74  207.58  0.78  223.02  201.41  0.11
38  219.60   5.46  220.15  208.41  0.95  223.84  202.00  0.11
39  222.02   5.58  221.29  208.49  1.06  224.94  202.63  0.11
```

Reading it: on the last bar %b = 1.06, so the close is just above the upper Bollinger Band but still inside the Keltner Channel; HV is about 11% annualised; ATR is about $5.6, so a 2-ATR stop from $222 would sit near $210.8. Note `pandas.rolling().std()` defaults to `ddof=1` (sample); pass `ddof=0` to match Bollinger's definition. The `ewm(alpha=1/14)` ATR is seeded from the first TR rather than a 14-bar mean, so early values differ slightly from charting platforms.

## Pitfalls

- **Reading volatility as direction.** A band touch, a squeeze or a high ATR says nothing about up or down. Pair it with trend and structure.
- **Fixed-point or fixed-percentage stops everywhere.** A 1% stop is huge for a sleepy utility and tiny for a small-cap or crypto. Scale stops by ATR.
- **"Price hit the upper band, so short it."** In trends price walks along the band. Bollinger himself warns that band tags are not signals on their own.
- **Ignoring gap risk.** ATR is an average; overnight gaps on results or news (see [[macro-and-news-events]]) can blow straight through an ATR stop. Size for the possibility.
- **Using sample vs population std or different seeds and wondering why values differ** from your platform. Check `ddof` and the smoothing method.
- **Treating VIX levels as timing signals.** High VIX means expensive options and big expected moves, not a guaranteed bottom. Volatility can stay elevated for weeks.
- **Annualising wrongly.** Use √252 for trading days with daily returns (√52 for weekly). Crypto trades every day, so √365 is often used there.

> **Note:** ATR-based stops and sizing are among the few TA tools with a clear, non-predictive job: keeping each loss to a planned size. That makes them more valuable than most signal indicators.

## Revision questions

<details>
<summary>What is True Range and why is it better than high minus low?</summary>

True Range is the largest of high − low, |high − previous close| and |low − previous close|. It includes overnight gaps, so a stock that gaps and then trades in a narrow range still shows its real movement, which plain high − low would miss.

</details>

<details>
<summary>How are Bollinger Bands calculated, and what does a squeeze mean?</summary>

The middle band is a 20-period SMA; the upper and lower bands are 2 population standard deviations above and below it. A squeeze is when the bands are unusually narrow (low BandWidth), signalling low volatility that often precedes a larger move, but not its direction.

</details>

<details>
<summary>How do Keltner Channels differ from Bollinger Bands?</summary>

Keltner Channels use an EMA (typically 20) with bands set at a multiple of ATR, while Bollinger Bands use an SMA with bands at multiples of standard deviation. ATR changes more smoothly, so Keltner Channels are steadier; Bollinger Bands react more sharply to sudden moves.

</details>

<details>
<summary>Account ₹10,00,000, risk 1%, entry ₹500, ATR ₹12, stop at 1.5 × ATR. How many shares?</summary>

Rupee risk = ₹10,000. Stop distance = 1.5 × 12 = ₹18. Quantity = 10,000 / 18 = 555.6, so 555 shares, with the stop at ₹482.

</details>

<details>
<summary>What is the difference between historical and implied volatility?</summary>

Historical volatility is the annualised standard deviation of past returns (backward-looking). Implied volatility is backed out of current option prices and reflects the market's expectation of future volatility (forward-looking). VIX and India VIX are implied-volatility indices.

</details>

<details>
<summary>India VIX is at 18. Roughly how big is a typical one-day Nifty move?</summary>

18 / √252 ≈ 18 / 15.9 ≈ 1.13%, so about a 1.1% move is a one-standard-deviation day. Many days will be smaller and some much larger, since returns are not normally distributed.

</details>

## Related

- [[stop-loss-placement]]
- [[position-sizing]]
- [[momentum-indicators]]
- [[options-greeks]]
- [[risk-management]]
- [[market-data-with-python]]
