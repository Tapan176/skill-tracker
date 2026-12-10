---
title: "Volume analysis"
summary: "How to read trading volume alongside price: volume confirmation, spikes and relative volume, On-Balance Volume (OBV), VWAP and the basics of volume profile, with worked numbers and pandas code."
parent: technical-analysis
order: 60
level: intermediate
tags: [trading, technical-analysis, volume, vwap, obv]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/on-balance-volume-obv
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/volume-weighted-average-price-vwap
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/volume-by-price
  - https://www.tradingview.com/support/solutions/43000502040-volume-profile
  - https://www.cmegroup.com/education/courses/introduction-to-futures/what-is-volume.html
---

## TL;DR

**Volume** is how many shares or contracts changed hands in a period. Price tells you *where* the market went; volume tells you *how many people cared*. A breakout on unusually high volume is more believable than one on thin volume, and a trend whose rallies come on rising volume is healthier than one that rises on fading volume. The common tools are **relative volume**, **On-Balance Volume (OBV)**, **VWAP** (the volume-weighted average price of the session) and **volume profile** (how much traded at each price). None of them predicts the future on its own; they add context to price.

## Explained simply

### The problem, before any jargon

A price chart tells you where the market went. It does not tell you how many people were involved in getting it there. A stock can rise 2% because thousands of buyers pushed it up, or because a handful of small trades nudged it in a quiet hour. The two moves look identical on a line chart, but the first is far more likely to stick.

**Volume** is the missing piece: the number of shares (or futures and options contracts) that changed hands in a period. Reading volume next to price helps you judge whether a move has real participation behind it or is flimsy and likely to fade.

### The picture to keep in your head

Picture a street market where one stall raises the price of mangoes from ₹100 to ₹120 per kilo.

- If a **crowd** keeps buying at ₹120, the new price is probably real. That is **high volume** confirming the move, called **volume confirmation**.
- If **one person** buys a single kilo at ₹120 and everyone else walks away, the new price is flimsy. The next sale may be back at ₹100. That is a move on **low volume**.
- Every kilo sold was also bought. Volume does not say "more buyers than sellers". It says how many people cared enough to trade at that price. It measures **participation**, not direction.
- The stall keeps a running tally: on days the price closed higher, add the kilos sold; on days it closed lower, subtract them. That tally is **On-Balance Volume (OBV)**. If prices keep inching up but the tally stops growing, fewer people are buying the higher prices.
- At the end of the day, the stall works out the average price everyone paid, counting each kilo once, so a busy hour counts more than a quiet one. That is **VWAP** (volume-weighted average price). If the current price is above it, most of today's buyers are in profit.
- Over a week, the stall draws a sideways bar chart of how many kilos sold at each price. That is a **volume profile**. The price with the most trading is the **Point of Control (POC)**: where buyers and sellers felt the deal was fair.

Where the analogy breaks: in real markets volume is only trustworthy where there is a central exchange. Spot forex shows "tick volume" (the number of price changes), which is only a rough stand-in, and some crypto venues inflate their numbers.

### Comparing like with like: relative volume

"2 million shares" means nothing on its own: that is huge for a small company and tiny for a giant one. So traders divide by the usual amount:

```text
RVOL = current volume / average volume over the last N periods
```

**RVOL** (relative volume) of 2.0 means "twice the usual". Take a hypothetical US stock that averages 2,000,000 shares a day and has been stuck below $50 for a month. On Tuesday it closes at $50.80 on 5,000,000 shares: RVOL 2.50. On Thursday it pulls back to $50.90 on 1,400,000 shares: RVOL 0.70. The break above $50 had a crowd behind it, and the pullback was quiet. That pattern fits a genuine breakout, though it is still a clue, not a guarantee.

### Step by step: OBV and VWAP for a morning session

Six hypothetical 5-minute bars for an NSE stock:

| Time | High | Low | Close | Volume |
| --- | --- | --- | --- | --- |
| 09:15 | 1012 | 1000 | 1010 | 50,000 |
| 09:20 | 1015 | 1008 | 1013 | 30,000 |
| 09:25 | 1014 | 1009 | 1010 | 20,000 |
| 09:30 | 1018 | 1012 | 1017 | 45,000 |
| 09:35 | 1022 | 1016 | 1020 | 60,000 |
| 09:40 | 1021 | 1015 | 1016 | 25,000 |

**OBV**, starting the tally at 0:

1. 09:15 has no previous close, so OBV stays **0**.
2. 09:20 closed higher (1013 > 1010): add 30,000. OBV = **30,000**.
3. 09:25 closed lower (1010 < 1013): subtract 20,000. OBV = **10,000**.
4. 09:30 closed higher: add 45,000. OBV = **55,000**.
5. 09:35 closed higher: add 60,000. OBV = **115,000**.
6. 09:40 closed lower: subtract 25,000. OBV = **90,000**.

The number 90,000 itself means nothing (it depends on where you started). What matters is the direction: it rose with price, and the down bars were lighter.

**VWAP**, using each bar's **typical price** (TP) = (high + low + close) / 3:

| Bar | TP | TP × volume | Running total of TP × volume | Running volume | VWAP |
| --- | --- | --- | --- | --- | --- |
| 09:15 | 1007.33 | 50,366,667 | 50,366,667 | 50,000 | 1007.33 |
| 09:20 | 1012.00 | 30,360,000 | 80,726,667 | 80,000 | **1009.08** |
| 09:25 | 1011.00 | 20,220,000 | 100,946,667 | 100,000 | 1009.47 |

Each VWAP is the running total divided by the running volume. The busy first bar pulls VWAP toward its price, and a quiet bar barely moves it. Price stayed above VWAP after the first bar, so the average buyer this morning was in profit.

### The four patterns traders look for

- **Confirmation:** moves in the trend's direction come on rising volume, and pullbacks come on falling volume. The trend has participants behind it.
- **Spike:** one bar trades 2 to 3 times normal volume or more. Something happened: news, a breakout, or a panic sell-off.
- **Divergence:** price makes a new high but volume or OBV does not. Fewer people are pushing, so the move may be tiring. Divergences can last for weeks, so treat them as a warning, not a signal.
- **Dry-up:** volume shrinks to very low levels in a range. Pressure on one side may be exhausted, and a move may follow.

### Why VWAP and the volume profile matter to big players

A fund buying a large order is often judged on whether its average price beat the day's VWAP, so big orders cluster around it and price often reacts there. Intraday VWAP resets every session, so on daily charts traders use an **anchored VWAP** started from a chosen event such as an earnings day. In a volume profile, prices with heavy trading (**high-volume nodes**) often act like support or resistance, because many people hold positions there, while prices with little trading (**low-volume nodes**) tend to be crossed quickly.

### How you will use this

- When price breaks out of a range, check RVOL. Above about 1.5 is participation; below 1 is a weak breakout with higher fakeout risk.
- Compare intraday volume with the average at the same time of day, because the first 15 minutes of a session are always busier than lunchtime.
- Use VWAP as a bias line for the day: above it buyers are in control, below it sellers are.
- Ignore huge volume on index rebalancing days, F&O expiry days and block deals, which tells you little about conviction.
- Treat volume as supporting evidence that filters setups, and test any volume rule before trusting it.

## Core idea

### What volume is (and is not)

- **Volume**: the number of units traded in a bar. For stocks it is shares; for futures and options it is contracts. On a daily chart of an NSE stock, the volume bar under each candle is the total shares traded that day.
- Every trade has a buyer and a seller, so volume is **not** "buying volume minus selling volume". It measures **participation** and **interest**, not direction. Indicators like OBV *infer* direction by tagging volume with whether price closed up or down.
- **Open interest** (futures and options only) is different: it counts contracts still open at the end of the day, not contracts traded. See [[futures-basics]].
- **Delivery volume** (India): NSE and BSE publish how many of the day's traded shares were actually taken into demat accounts rather than squared off intraday. A high **delivery percentage** suggests position-building rather than day-trader churn. This is a useful India-specific extra.
- **Tick volume** (spot forex, many CFDs): there is no central exchange for spot FX, so platforms show the *number of price changes* instead of units traded. It is a rough proxy, not true volume. Crypto exchange volumes can also be inflated by **wash trading** (an entity trading with itself), so treat reported numbers with caution.

### Four classic volume ideas

| Idea | What you look for | What it suggests |
| --- | --- | --- |
| **Volume confirmation** | Price moves in the trend direction on rising volume, pullbacks on falling volume | Trend has participation behind it |
| **Volume spike** | A bar with volume far above normal (e.g. 2–3x average) | An event: news, a breakout, capitulation or a climax |
| **Volume divergence** | Price makes a new high but volume (or OBV) does not | Fewer participants are pushing; the move may be tiring |
| **Dry-up** | Volume shrinks to very low levels during a range or pullback | Selling or buying pressure is exhausted; a move may follow |

```chart
title: Breakout on rising volume
caption: Inside the range volume is ordinary. The breakout bars trade 2 to 3 times normal volume, showing real participation behind the move.
path: [[0,100],[8,106],[14,100.5],[22,106],[28,101],[34,105.5],[37,107],[38,111],[46,116]]
bars: 47
noise: 0.025
volumeBoost: { "37": 2.4, "38": 3.2, "39": 2.2 }
indicators: [volume]
levels: [{ price: 106.5, kind: resistance, label: Range high }]
```


### Relative volume

Raw volume is hard to compare across stocks and days, so traders use **relative volume (RVOL)**:

```text
RVOL = current volume / average volume over the last N periods
```

An RVOL of 2.0 means "twice the usual". Intraday, a fair comparison uses the *same time of day* (the first 15 minutes of the Indian session from 09:15 IST, or the first 15 minutes after the 09:30 ET US open, are always busier than lunchtime), so good scanners compare against the average volume *at that time of day*.

### On-Balance Volume (OBV)

**OBV**, popularised by Joseph Granville in the 1960s, is a running total:

```text
if close > previous close:  OBV = previous OBV + volume
if close < previous close:  OBV = previous OBV - volume
if close = previous close:  OBV = previous OBV
```

The *level* of OBV is meaningless (it depends on where you start counting). What matters is its **direction** and whether it **confirms** price. Rising price with rising OBV is confirmation; rising price with flat or falling OBV is a **bearish divergence**.

```chart
title: On-Balance Volume
caption: OBV adds the day's volume on up-closes and subtracts it on down-closes. Here it keeps rising with price, so buying volume confirms the trend.
path: [[0,100],[15,108],[22,104],[38,114],[45,110],[60,120]]
bars: 61
noise: 0.04
indicators: [volume, obv]
```


### VWAP

**VWAP (volume-weighted average price)** is the average price paid for every unit traded since a starting point, usually the session open:

```text
typical price (TP) = (high + low + close) / 3
VWAP = sum(TP x volume) / sum(volume)      # cumulative from the session open
```

- Intraday VWAP **resets every session**. On a daily chart, a standard VWAP is not meaningful; use an **anchored VWAP** (VWAP started from a chosen bar such as an earnings day or a swing low) instead.
- Institutions use VWAP as an **execution benchmark**: a fund buying a large order tries to pay *at or below* the day's VWAP. That is why price often reacts around it.
- Price above VWAP means the average participant today is in profit on longs; below means the average long is underwater. Many day traders use VWAP as an intraday bias line (see [[day-trading]]).

```chart
title: Intraday VWAP
caption: VWAP is the average price paid today, weighted by volume. Price holding above it means buyers are in control for the session; it resets every morning.
path: [[0,100],[6,98.5],[14,101.5],[22,100.4],[34,103],[42,102],[59,104.5]]
bars: 60
noise: 0.05
volumeBoost: { "0": 3, "1": 2.4, "2": 2, "3": 1.6, "56": 1.6, "57": 1.8, "58": 2, "59": 2.4 }
indicators: [vwap, volume]
```


### Volume profile

A normal volume histogram is plotted *under* the chart, by time. **Volume profile** (StockCharts calls a simple version **Volume-by-Price**) is plotted *sideways*, by price: how many units traded at each price level over a chosen range.

- **Point of Control (POC)**: the price level with the most volume. The market "agreed" on value there.
- **Value Area**: the price range containing a chosen share of volume around the POC, conventionally about 70%.
- **High-volume nodes (HVN)**: prices with heavy trading; often act like [[support-and-resistance]] because many participants have positions there.
- **Low-volume nodes (LVN)**: prices the market moved through quickly; price often travels fast through them again.

```mermaid
flowchart TD
  A["Price breaks a level"] --> B{"Volume vs average?"}
  B -->|"RVOL above 1.5"| C["Participation confirms"]
  B -->|"RVOL below 1"| D["Weak breakout, fakeout risk"]
  C --> E{"OBV making new high too?"}
  E -->|"Yes"| F["Breakout better supported"]
  E -->|"No"| G["Divergence, be cautious"]
  D --> H["Wait for retest or more volume"]
```

## Example

### 1. Volume confirmation, by hand (USD)

A hypothetical US stock has averaged 2,000,000 shares a day over the last 20 days. It has been stuck below $50 for a month.

| Day | Close | Volume | RVOL = volume / 2,000,000 |
| --- | --- | --- | --- |
| Mon | $49.60 | 1,800,000 | 0.90 |
| Tue | $50.80 (breaks $50) | 5,000,000 | 2.50 |
| Wed | $51.20 | 3,200,000 | 1.60 |
| Thu | $50.90 (pullback) | 1,400,000 | 0.70 |

Reading it: Tuesday's breakout came on 2.5x normal volume (participation), and Thursday's pullback came on light volume (sellers not aggressive). That pattern is *consistent with* a genuine breakout. Compare with a breakout on RVOL 0.8, which would be more suspect. It is still only a clue, not a guarantee.

### 2. OBV and VWAP by hand (INR)

Six hypothetical 5-minute bars for an NSE stock:

| Time | High | Low | Close | Volume |
| --- | --- | --- | --- | --- |
| 09:15 | 1012 | 1000 | 1010 | 50,000 |
| 09:20 | 1015 | 1008 | 1013 | 30,000 |
| 09:25 | 1014 | 1009 | 1010 | 20,000 |
| 09:30 | 1018 | 1012 | 1017 | 45,000 |
| 09:35 | 1022 | 1016 | 1020 | 60,000 |
| 09:40 | 1021 | 1015 | 1016 | 25,000 |

**OBV** (start at 0):

- 09:20 close 1013 > 1010 → 0 + 30,000 = **30,000**
- 09:25 close 1010 < 1013 → 30,000 − 20,000 = **10,000**
- 09:30 up → 10,000 + 45,000 = **55,000**
- 09:35 up → 55,000 + 60,000 = **115,000**
- 09:40 down → 115,000 − 25,000 = **90,000**

**VWAP** after two bars:

- TP₁ = (1012 + 1000 + 1010) / 3 = 3022 / 3 = 1007.33
- TP₂ = (1015 + 1008 + 1013) / 3 = 3036 / 3 = 1012.00
- VWAP = (1007.33 × 50,000 + 1012.00 × 30,000) / (50,000 + 30,000) = (50,366,667 + 30,360,000) / 80,000 = **₹1,009.08**

### 3. The same in pandas

```python
import pandas as pd
import numpy as np

# Hypothetical 5-minute bars for an NSE stock (INR), one session
bars = pd.DataFrame({
    "time":   ["09:15","09:20","09:25","09:30","09:35","09:40"],
    "high":   [1012.0, 1015.0, 1014.0, 1018.0, 1022.0, 1021.0],
    "low":    [1000.0, 1008.0, 1009.0, 1012.0, 1016.0, 1015.0],
    "close":  [1010.0, 1013.0, 1010.0, 1017.0, 1020.0, 1016.0],
    "volume": [50_000, 30_000, 20_000, 45_000, 60_000, 25_000],
}).set_index("time")

# On-balance volume: add volume on up closes, subtract on down closes
direction = np.sign(bars["close"].diff()).fillna(0)
bars["obv"] = (direction * bars["volume"]).cumsum().astype(int)

# Session VWAP using the typical price (H+L+C)/3
tp = (bars["high"] + bars["low"] + bars["close"]) / 3
bars["vwap"] = ((tp * bars["volume"]).cumsum() / bars["volume"].cumsum()).round(2)

# Relative volume: this bar vs the average of all bars so far (excluding itself)
bars["rvol"] = (bars["volume"] / bars["volume"].expanding().mean().shift(1)).round(2)

print(bars[["close", "volume", "obv", "vwap", "rvol"]])

# A crude volume profile: total volume traded per 5-rupee price bucket (by close)
bucket = (bars["close"] // 5 * 5).astype(int)
print(bars.groupby(bucket)["volume"].sum())
```

Expected output (pandas 2.x/3.x):

```text
        close  volume     obv     vwap  rvol
time                                        
09:15  1010.0   50000       0  1007.33   NaN
09:20  1013.0   30000   30000  1009.08  0.60
09:25  1010.0   20000   10000  1009.47  0.50
09:30  1017.0   45000   55000  1011.39  1.35
09:35  1020.0   60000  115000  1013.72  1.66
09:40  1016.0   25000   90000  1014.11  0.61
close
1010    100000
1015     70000
1020     60000
Name: volume, dtype: int64
```

What the numbers say: the up-bars at 09:30 and 09:35 had RVOL above 1 (participation on the rise), the 09:40 dip had light volume, and price stayed above VWAP throughout after the first bar. In this tiny profile the ₹1,010–1,015 bucket is the POC. A real volume profile uses every trade or a fine price grid, not bar closes; this is only to show the idea.

## Pitfalls

- **Treating volume as direction.** High volume on a red candle is not "more sellers than buyers"; every share sold was bought. It means more *urgency* and participation at those prices. Read it with price.
- **Ignoring time-of-day effects.** Volume is naturally high near the open and close. Comparing 09:20 volume to the whole-day average will make every morning look like a "spike". Compare like with like.
- **Using standard VWAP on daily or weekly charts.** Session VWAP resets each day; on higher timeframes use anchored VWAP from a meaningful event.
- **Trusting volume where it is not real.** Spot forex tick volume is a proxy. Some crypto venues report inflated volume. Prefer exchange-traded instruments (futures, exchange data) when volume matters to your method.
- **Corporate events distort volume.** Index rebalancing days, F&O expiry days, block deals and stock splits produce huge, non-informative volume. A split also changes share counts, so historical volume must be split-adjusted.
- **Reading OBV levels instead of slope.** The absolute OBV value depends on the start date. Only its direction and divergences matter.
- **Over-trusting divergences.** A volume or OBV divergence can persist for weeks while price keeps trending. Use it as a warning to tighten risk, not as a reversal signal on its own.

> **Note:** Volume is supporting evidence. Academic and practitioner evidence that simple volume rules produce an edge after costs is mixed; use volume to filter setups and size risk sensibly, and test any rule before trusting it (see [[backtesting]]).

## Revision questions

<details>
<summary>If every trade has a buyer and a seller, what does a high-volume down day actually tell you?</summary>

It tells you that many participants were willing to transact at falling prices: sellers were urgent enough to accept lower prices, and buyers only stepped in at those lower levels. It signals strong interest and conviction behind the move, not that "sellers outnumbered buyers".

</details>

<details>
<summary>How is On-Balance Volume calculated, and what part of it matters?</summary>

Start from zero; add the bar's volume when the close is above the previous close, subtract it when below, leave it unchanged when equal. The absolute level is arbitrary; what matters is its trend and whether it confirms or diverges from price.

</details>

<details>
<summary>Calculate the VWAP of two bars: TP ₹200 with volume 1,000 and TP ₹210 with volume 3,000.</summary>

VWAP = (200 × 1,000 + 210 × 3,000) / (1,000 + 3,000) = (200,000 + 630,000) / 4,000 = ₹207.50. The heavier-volume bar pulls VWAP towards ₹210.

</details>

<details>
<summary>Why do institutions care about VWAP?</summary>

It is a standard execution benchmark: a desk filling a large order is often judged by whether its average fill price beat the day's VWAP. Because big participants trade around it, price frequently reacts near VWAP intraday.

</details>

<details>
<summary>What are the Point of Control and Value Area in a volume profile?</summary>

The Point of Control is the price level with the most traded volume over the chosen range. The Value Area is the band of prices around it containing a chosen share of total volume, conventionally about 70%. Both mark where the market spent most of its activity and are often watched as support or resistance.

</details>

<details>
<summary>Why is relative volume better than raw volume for spotting unusual activity?</summary>

Different stocks and different times of day have very different normal volumes. Dividing by the average for that stock (ideally at that time of day) gives a scale-free number, so RVOL 3 means "three times normal" regardless of whether normal is 50,000 or 50 million shares.

</details>

## Related

- [[technical-analysis]]
- [[support-and-resistance]]
- [[chart-patterns]]
- [[day-trading]]
- [[momentum-indicators]]
- [[market-data-with-python]]
