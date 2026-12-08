---
title: "Momentum indicators: RSI, MACD and Stochastic"
summary: "How RSI, MACD and the Stochastic oscillator measure the speed of price moves, their exact formulas, what overbought, oversold and divergence really mean, and how to compute all three in pandas."
parent: technical-analysis
order: 80
level: intermediate
tags: [trading, technical-analysis, momentum, rsi, macd, stochastic]
updated: 2026-12-08
sources:
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/macd-moving-average-convergence-divergence-oscillator
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/stochastic-oscillator-fast-slow-and-full
  - https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/
  - https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/slow-stochastic
---

## TL;DR

**Momentum** is the speed and persistence of a price move. Momentum indicators turn recent price changes into a single line that rises when buyers are pushing harder and falls when they are losing steam. The three classics are **RSI** (ratio of average gains to average losses, 0–100), **MACD** (the gap between a fast and slow EMA) and the **Stochastic oscillator** (where the close sits in the recent high–low range, 0–100). They are used to spot **overbought/oversold** conditions, **divergences** and momentum shifts. They are all derived from price, so they add no new information; they repackage it. In strong trends, "overbought" can stay overbought for a long time.

## Core idea

### Oscillators and what they measure

An **oscillator** is an indicator that moves within a band or around a centre line, drawn in a separate panel below the price chart. Momentum oscillators answer: *is the recent move accelerating or decelerating?*

- **Overbought**: the indicator is at an extreme high (RSI above 70, Stochastic above 80). It means price has risen fast relative to its recent history, *not* that it must fall.
- **Oversold**: the mirror image (RSI below 30, Stochastic below 20).
- **Divergence**: price and indicator disagree. A **bearish divergence** is price making a higher high while the indicator makes a lower high (the push is weaker). A **bullish divergence** is price making a lower low while the indicator makes a higher low.
- **Centre-line cross**: RSI crossing 50 or MACD crossing 0 indicates which side has had the upper hand recently.

### RSI (Relative Strength Index)

Developed by J. Welles Wilder Jr. and published in 1978 in *New Concepts in Technical Trading Systems* (the same book introduced ATR). Default period 14.

```text
change      = close - previous close
gain        = change if change > 0 else 0
loss        = -change if change < 0 else 0

first average gain = mean of the first 14 gains          # seed
next  average gain = (previous avg gain x 13 + current gain) / 14   # Wilder smoothing
(same for losses)

RS  = average gain / average loss
RSI = 100 - 100 / (1 + RS)
```

RSI is 100 if there were no losses and 0 if there were no gains. Wilder's smoothing is an EMA with α = 1/14, which is slower than a "14-period" EMA (α = 2/15). Using a plain SMA instead gives the "Cutler RSI", which differs slightly from most charting platforms.

Practical readings:

- Classic levels: 70 / 30. Some traders use 80 / 20 for strongly trending assets.
- In uptrends RSI tends to range roughly 40–90 and pullbacks often hold near 40–50; in downtrends it tends to range roughly 10–60 (an observation popularised by Andrew Cardwell and others, not a law).

```chart
title: RSI 14 and bearish divergence
caption: Price makes a higher high on the second rally, but RSI makes a lower high. Momentum is fading even though price is still rising.
path: [[0,92],[14,110],[24,101],[44,112],[58,99]]
bars: 59
noise: 0.1
height: 200
indicators: [rsi 14]
marks: [{ at: 15, text: High 1, pos: above }, { at: 45, text: Higher high, pos: above, kind: bear }]
```


### MACD (Moving Average Convergence Divergence)

Developed by Gerald Appel in the late 1970s. Default 12, 26, 9.

```text
MACD line   = EMA12(close) - EMA26(close)
Signal line = EMA9(MACD line)
Histogram   = MACD line - Signal line
```

- MACD above zero: the 12-EMA is above the 26-EMA (short-term upward momentum).
- **Signal crossover**: MACD crossing above its signal line is read as bullish momentum turning up; below, bearish.
- **Histogram** shrinking towards zero means the gap is narrowing: momentum is fading even if price is still rising.
- MACD is **unbounded** (measured in price units), so you cannot compare values across stocks or define fixed overbought levels. A ₹2,000 stock will have larger MACD values than a ₹200 one. The **PPO** (Percentage Price Oscillator) divides by the 26-EMA to fix this.

```chart
title: MACD 12 26 9
caption: Blue is the MACD line, orange the signal line, bars the histogram (MACD minus signal). MACD crosses above zero during the rally, and the weaker second rally shows up as a lower MACD peak.
path: [[0,100],[30,96],[62,124],[76,112],[92,118],[119,96]]
bars: 120
noise: 0.04
height: 200
indicators: [ema 12, ema 26, macd 12 26 9]
```


### Stochastic oscillator

Developed by George Lane in the 1950s. It asks: *where did we close relative to the recent range?* Default 14, 3, 3.

```text
fast %K = 100 x (close - lowest low over 14) / (highest high over 14 - lowest low over 14)
fast %D = 3-period SMA of fast %K

slow %K = fast %D                       # the version most charts show
slow %D = 3-period SMA of slow %K
```

A %K of 80 means the close is 80% of the way from the 14-bar low to the 14-bar high. Because it uses highs and lows, the Stochastic is faster and choppier than RSI. The **Full Stochastic** lets you set all three numbers.

```chart
title: Stochastic 14 3
caption: In a sideways market %K (blue) and %D (orange) swing between 80 (overbought) and 20 (oversold). In a strong trend they can stay pinned at one end.
path: [[0,100],[8,106],[16,99],[24,105.5],[32,99.5],[40,106],[48,100],[56,105],[64,99]]
bars: 65
noise: 0.05
height: 180
indicators: [stoch 14 3]
```


### Comparison

| | RSI | MACD | Stochastic |
| --- | --- | --- | --- |
| Inputs | Closes | Closes | High, low, close |
| Range | 0–100 | Unbounded, around 0 | 0–100 |
| Default | 14 | 12, 26, 9 | 14, 3, 3 |
| Typical signal | 70/30, 50 cross, divergence | Signal cross, zero cross, histogram | 80/20, %K/%D cross |
| Speed | Medium | Slower (EMA-based) | Fast, noisy |
| Best at | Momentum strength | Trend momentum shifts | Turning points in ranges |

```mermaid
flowchart TD
  A["Indicator at extreme"] --> B{"What is the trend?"}
  B -->|"Strong uptrend"| C["Overbought is normal, do not short on it"]
  B -->|"Range"| D["Extremes can mark range edges"]
  C --> E["Use oversold dips, e.g. RSI near 40, as pullback context"]
  D --> F{"Price confirms with a reversal candle or level?"}
  F -->|"Yes"| G["Setup worth considering"]
  F -->|"No"| H["No trade, extreme alone is not a signal"]
```

## Explained simply

Think of throwing a ball upwards. The ball (price) keeps rising for a while after it starts slowing down. **Momentum** is the ball's speed. Momentum indicators watch the speed, not the height.

- **RSI** asks: over the last 14 throws, how much of the movement was upward vs downward? If almost all of it was upward, RSI is high.
- **MACD** compares a fast-reacting average and a slow one. When the fast one pulls away above the slow one, the ball is speeding up; when the gap starts shrinking, the ball is slowing even though it is still going up.
- **Stochastic** asks: compared with the highest and lowest points of the last 14 throws, is the ball near the top or the bottom right now?

A **divergence** is the ball reaching a slightly higher point than last time but at a slower speed. It hints the push is weakening, but it can still go higher before it falls.

## Example

### 1. RSI step by hand (INR)

A hypothetical NSE stock has a 14-day **average gain of ₹1.20** and **average loss of ₹0.80**.

- RS = 1.20 / 0.80 = 1.5
- RSI = 100 − 100 / (1 + 1.5) = 100 − 40 = **60**

Next day it closes ₹2.00 higher (gain 2.00, loss 0):

- New avg gain = (1.20 × 13 + 2.00) / 14 = (15.60 + 2.00) / 14 = 17.60 / 14 = 1.2571
- New avg loss = (0.80 × 13 + 0) / 14 = 10.40 / 14 = 0.7429
- RS = 1.2571 / 0.7429 = 1.692
- RSI = 100 − 100 / 2.692 = 100 − 37.14 = **62.86**

One strong day moved RSI by under 3 points: Wilder's smoothing makes it steady.

### 2. MACD and Stochastic by hand

**MACD** for a hypothetical stock: EMA12 = ₹1,612.40, EMA26 = ₹1,598.10, signal line = 11.80.

- MACD = 1,612.40 − 1,598.10 = **14.30**
- Histogram = 14.30 − 11.80 = **2.50** (MACD above signal, positive momentum)

**Stochastic** for a hypothetical US stock: 14-day high $155, 14-day low $145, close $153.

- %K = 100 × (153 − 145) / (155 − 145) = 100 × 8 / 10 = **80**: the close sits at 80% of the range, right at the "overbought" line.

### 3. All three in pandas

```python
import numpy as np
import pandas as pd

# 60 hypothetical daily bars for a Nifty 50 stock (INR): uptrend with wiggles
t = np.arange(60)
close = pd.Series(1500 + 3 * t + 25 * np.sin(t / 4), name="close").round(2)
high = close + 8
low = close - 8

def rsi_wilder(close, n=14):
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = pd.Series(np.nan, index=close.index)
    avg_loss = pd.Series(np.nan, index=close.index)
    avg_gain.iloc[n] = gain.iloc[1:n + 1].mean()   # seed: simple average of first n changes
    avg_loss.iloc[n] = loss.iloc[1:n + 1].mean()
    for i in range(n + 1, len(close)):             # Wilder smoothing: (prev*(n-1) + current)/n
        avg_gain.iloc[i] = (avg_gain.iloc[i - 1] * (n - 1) + gain.iloc[i]) / n
        avg_loss.iloc[i] = (avg_loss.iloc[i - 1] * (n - 1) + loss.iloc[i]) / n
    rs = avg_gain / avg_loss
    return 100 - 100 / (1 + rs)

ema12 = close.ewm(span=12, adjust=False).mean()
ema26 = close.ewm(span=26, adjust=False).mean()
macd = ema12 - ema26
signal = macd.ewm(span=9, adjust=False).mean()

lowest = low.rolling(14).min()
highest = high.rolling(14).max()
fast_k = 100 * (close - lowest) / (highest - lowest)
slow_k = fast_k.rolling(3).mean()        # slow %K = 3-period SMA of fast %K
slow_d = slow_k.rolling(3).mean()        # %D = 3-period SMA of slow %K

out = pd.DataFrame({
    "close": close, "rsi14": rsi_wilder(close), "macd": macd,
    "signal": signal, "hist": macd - signal, "stoch_k": slow_k, "stoch_d": slow_d,
})
print(out.tail(6).round(2))
```

Expected output:

```text
      close  rsi14   macd  signal  hist  stoch_k  stoch_d
54  1682.09  91.60  22.91   18.34  4.56    90.70    89.58
55  1688.15  92.24  24.53   19.58  4.95    91.43    90.61
56  1692.77  92.70  25.89   20.84  5.05    91.94    91.35
57  1695.84  93.00  26.91   22.06  4.85    92.23    91.87
58  1697.37  93.15  27.52   23.15  4.37    92.29    92.15
59  1697.45  93.15  27.69   24.06  3.63    92.12    92.21
```

How to read it:

- RSI sits above 90 for days while price keeps climbing: in a strong trend, "overbought" is a description of strength, not a sell signal.
- The MACD histogram peaked at 5.05 (row 56) and is shrinking (3.63): price is still rising, but the acceleration is fading.
- On the last row slow %K (92.12) dipped below %D (92.21): a minor bearish cross, which in a strong trend often means nothing.

Libraries such as `pandas-ta` or `TA-Lib` compute these for you; writing them once yourself is the best way to understand the seeding and smoothing differences that make values disagree between platforms (see [[market-data-with-python]]).

## Pitfalls

- **Shorting because RSI is above 70.** In strong uptrends RSI can stay above 70 for weeks. Fading strength without a trend reason is one of the most common beginner losses. Use extremes for context or in ranges, and confirm with price structure ([[support-and-resistance]], [[candlestick-patterns]]).
- **Treating divergence as a timing signal.** Divergences can repeat two or three times while the trend continues. Wait for price to confirm (e.g. a break of the last swing low) before acting.
- **Stacking similar indicators.** RSI, Stochastic, CCI and Williams %R are all built from the same recent prices. Three agreeing oscillators are one opinion, not three. Combine *different* information: trend (MAs), momentum (one oscillator), volatility (ATR) and volume.
- **Comparing MACD values across instruments.** MACD is in price units; use PPO or normalise if you need comparisons.
- **Expecting values to match your broker exactly.** Seeding, Wilder vs EMA smoothing, and how much history is loaded all shift results, especially in the first 100 bars.
- **Optimising thresholds.** "RSI(9) below 23.5" that worked brilliantly in a backtest is almost certainly curve-fitted. See [[backtesting-pitfalls]].

> **Note:** Evidence on oscillator signals is weak once realistic costs and data-snooping corrections are applied. Treat them as tools for describing momentum and structuring rules, and test any rule out of sample before risking money.

## Revision questions

<details>
<summary>Write the RSI formula and explain Wilder's smoothing.</summary>

RSI = 100 − 100 / (1 + RS), where RS = average gain / average loss over N periods (default 14). The first averages are simple means of the first N gains and losses; after that each average = (previous average × (N−1) + current value) / N, which is an EMA with α = 1/N.

</details>

<details>
<summary>How are the MACD line, signal line and histogram calculated?</summary>

MACD line = 12-period EMA − 26-period EMA of the close. Signal line = 9-period EMA of the MACD line. Histogram = MACD line − signal line; it shows whether the gap between them is widening or narrowing.

</details>

<details>
<summary>Close ₹480, 14-day high ₹500, 14-day low ₹440. What is fast %K and what does it mean?</summary>

%K = 100 × (480 − 440) / (500 − 440) = 100 × 40 / 60 = 66.7. The close is two thirds of the way up the recent range: neither overbought nor oversold.

</details>

<details>
<summary>What is a bearish divergence, and why is it not a sell signal on its own?</summary>

Price makes a higher high while the oscillator makes a lower high, showing the latest push had less momentum. Momentum can fade while the trend continues for a long time, so you need price confirmation (such as a break of structure) before treating it as a reversal.

</details>

<details>
<summary>Why does an RSI above 70 not mean "sell"?</summary>

It only means recent gains have strongly outweighed losses. In a strong uptrend that is exactly what you expect, and RSI can stay above 70 while price keeps rising. Overbought describes strength; it is not a forecast of a fall.

</details>

<details>
<summary>Why is combining RSI with Stochastic less useful than combining RSI with volume or ATR?</summary>

RSI and Stochastic both derive from the same recent prices and largely move together, so they rarely add independent information. Volume and ATR measure different things (participation and volatility), so they can genuinely confirm or contradict a momentum reading.

</details>

## Related

- [[moving-averages]]
- [[volatility-indicators]]
- [[volume-analysis]]
- [[trend-following-and-mean-reversion]]
- [[backtesting-pitfalls]]
- [[market-data-with-python]]
