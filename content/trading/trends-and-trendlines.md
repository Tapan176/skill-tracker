---
title: "Trends and trendlines"
summary: "Reading direction from price structure: higher highs and higher lows, drawing trendlines and channels, market structure and break of structure, ranges, and how to code swing labelling and trendline projection in pandas."
parent: technical-analysis
order: 40
level: beginner
tags: [trading, technical-analysis, trends, market-structure]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/trend-lines
  - https://chartschool.stockcharts.com/table-of-contents/market-analysis/dow-theory
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-patterns/price-channel
  - https://www.fidelity.com/viewpoints/active-investor/trading-in-a-channel
  - https://papers.ssrn.com/abstract=2089463
---

## TL;DR

A **trend** is the direction price is travelling, defined by its swings: an **uptrend** makes **higher highs and higher lows**, a **downtrend** makes **lower highs and lower lows**, and a **range** does neither. A **trendline** connects swing lows in an uptrend (or swing highs in a downtrend) to show the slope and act as dynamic support or resistance; a **channel** adds a parallel line on the other side. **Market structure** is the sequence of swings, and a **break of structure** (for example, a close below the last higher low) is the objective sign that a trend may be over. Trend persistence is one of the better-documented effects in markets, but trends end, and identifying one is always easier in hindsight.

## Explained simply

### The problem, before any jargon

Look at any price chart and it wiggles up and down every day. Somewhere inside the wiggles there is usually a direction: the stock is broadly climbing, broadly falling, or going nowhere. That direction matters, because a buy that goes *with* it has the wind behind it, while a buy against it fights the current. The trouble is that "it looks like it is going up" is a feeling, and feelings change with every candle. You need a definition of direction that two people would agree on, a way to draw it, and a clear rule for when it has stopped being true.

### The picture to keep in your head

Think of someone climbing a staircase in the dark.

- Price never goes straight up. It rises, pauses and dips a little, then rises again. Each peak is a **swing high**: a point with lower prices on both sides. Each dip is a **swing low**: a point with higher prices on both sides.
- If every step lands higher than the last (each swing high above the previous one, a **higher high** or **HH**) and every pause is higher than the last pause (each swing low above the previous one, a **higher low** or **HL**), the climber is going up. That is an **uptrend**.
- The mirror image, **lower highs (LH)** and **lower lows (LL)**, is a **downtrend**. Steps and pauses at roughly the same height make a **range** (sideways market).
- The sequence of swings is called **market structure**.
- A **trendline** is the handrail: a straight line through two or more swing lows in an uptrend (or swing highs in a downtrend). While the climb is steady, price stays above the rail.
- A **channel** is a staircase with a rail on both sides: the trendline plus a parallel line through the opposite swings.
- The decisive moment is when a foot lands *below the last resting point*: price closes below the most recent higher low. That is a **break of structure**, the objective sign the uptrend may be over.

Where the analogy breaks: a staircase has a fixed shape, while a chart only shows you the steps behind you. Trends are always clearer in hindsight.

### Step by step: labelling fifteen closes

Hypothetical daily closes for an Indian stock (₹), bars numbered 0 to 14:

500, 512, 525, 515, 505, 520, 538, 552, 540, 530, 548, 566, 580, 562, 551

Call a bar a swing high if it is the highest of the 2 bars on each side (5 bars in all), and a swing low if it is the lowest.

1. **Find swing highs.** Bar 2 (525) beats 500, 512, 515, 505. Bar 7 (552) beats 520, 538, 540, 530. Bar 12 (580) beats 548, 566, 562, 551. So: 525, 552, 580.
2. **Find swing lows.** Bar 4 (505) is below 525, 515, 520, 538. Bar 9 (530) is below 552, 540, 548, 566. So: 505, 530.
3. **Label them.** 552 > 525 is an HH; 580 > 552 is another HH. 530 > 505 is an HL. Structure: **uptrend**.
4. **Mark the line in the sand.** The last higher low is **₹530**. A close below ₹530 would break the structure.
5. **Draw the trendline** through the two swing lows, (bar 4, 505) and (bar 9, 530). Slope = (530 − 505) / (9 − 4) = 25 / 5 = **₹5 per bar**.
6. **Project it forward.** At bar 14: 505 + 5 × (14 − 4) = **₹555**.
7. **Compare with the latest close.** Bar 14 closed at ₹551, below the trendline (₹555) but above ₹530.

| Check | Level | Close ₹551 | Verdict |
| --- | --- | --- | --- |
| Trendline at bar 14 | ₹555 | below | line broken |
| Last higher low | ₹530 | above | structure intact |

Reading: "uptrend under review; a close below ₹530 would end it". Someone already holding might move their stop-loss to just under ₹530 rather than sell straight away.

### Why the structure break outranks the trendline

A trendline depends on which two points you picked and how steep they make it. Price can slip under a steep line and then just drift sideways or climb at a gentler angle. A structure break is different: once price closes below the last higher low, the "higher lows" part of the definition is gone. So many traders treat a trendline break as "pay attention" and a structure break as "the trend is over". A single lower high in an uptrend is an early warning too, but not a reversal on its own.

### Drawing lines honestly

- Use clear swing points, not random bars. Two points draw a line; a third touch confirms it.
- Pick wicks or candle bodies and stick with your choice.
- Very steep lines break quickly. Compare slopes as numbers (₹ per bar or % per day), because the angle on screen depends on how the chart is stretched.
- For long-term charts of assets that have multiplied in price, use a **logarithmic scale**, where equal heights mean equal percentage moves. A line can look broken on a normal scale and intact on a log scale.
- Do not keep redrawing the line every time price breaks it. That is hoping, not analysing.

### Does any of this work?

Trend persistence is one of the better-supported ideas in technical analysis. Moskowitz, Ooi and Pedersen (2012) found that across 58 liquid futures and forward markets, an instrument's own returns over the past 1 to 12 months tended to continue, with a partial reversal over longer periods. That study measured trends with returns, not hand-drawn lines; trendlines themselves are hard to test because people draw them differently.

### How you will use this

- Before any trade, say which state the market is in: uptrend, downtrend or range.
- In an uptrend, look to buy pullbacks toward the trendline or the last higher low, not far above them.
- Place a stop-loss just beyond the swing whose break would prove your reading wrong.
- Use the far side of a channel as a profit target.
- When highs and lows flatten out, stop treating the chart as a trend and switch to range tools.

## Core idea

### Swings: the building blocks

A **swing high** is a peak with lower highs on either side; a **swing low** is a trough with higher lows on either side. How many bars on each side you require (2, 3, 5...) decides how "big" a swing must be. Smaller settings find more, smaller swings; larger settings find the major turns.

Label each swing compared with the previous swing of the same kind:

| Label | Meaning |
| --- | --- |
| **HH** (higher high) | This swing high is above the previous swing high |
| **HL** (higher low) | This swing low is above the previous swing low |
| **LH** (lower high) | This swing high is below the previous swing high |
| **LL** (lower low) | This swing low is below the previous swing low |

```chart
title: An uptrend is a staircase of higher highs and higher lows
caption: HH = higher high, HL = higher low. The trendline joins the higher lows.
path: [[0,90],[7,100],[12,95],[19,106],[24,100],[31,112],[36,106],[44,118]]
bars: 45
noise: 0.025
lines: [{ from: [12,94.4], to: [36,105], extend: true, kind: support }]
marks:
  - { at: 7, text: H, pos: above }
  - { at: 12, text: HL, pos: below, kind: bull }
  - { at: 19, text: HH, pos: above, kind: bull }
  - { at: 24, text: HL, pos: below, kind: bull }
  - { at: 31, text: HH, pos: above, kind: bull }
  - { at: 36, text: HL, pos: below, kind: bull }
```


### Three market states

| State | Structure | Typical behaviour | Tools that suit it |
| --- | --- | --- | --- |
| **Uptrend** | HH + HL | Pullbacks are bought; breakouts to new highs tend to follow through | Buy pullbacks to rising trendline or prior resistance; trail stops under higher lows |
| **Downtrend** | LH + LL | Rallies are sold; breakdowns tend to follow through | Mirror image; short rallies (where permitted) or stay out |
| **Range (sideways)** | Roughly equal highs and lows | Price oscillates between support and resistance | Fade the edges or wait for a breakout (see [[support-and-resistance]]) |

Markets spend a lot of time in ranges. A common mistake is to force a trend reading onto sideways price.

### Market structure and break of structure

```mermaid
stateDiagram-v2
  [*] --> Uptrend: HH and HL
  Uptrend --> Uptrend: new HH, new HL
  Uptrend --> Warning: lower high forms (LH)
  Warning --> Uptrend: price makes new HH
  Warning --> Downtrend: close below last HL (BOS)
  Uptrend --> Range: highs and lows flatten
  Range --> Uptrend: breakout above range
  Range --> Downtrend: breakdown below range
  Downtrend --> Range: lows stop falling
```

- **Break of structure (BOS)**: price closes beyond the most recent significant swing that defined the trend. In an uptrend, closing below the last higher low is a bearish BOS. In trading jargon this is sometimes called a **change of character (CHoCH)** when it is the *first* break against the prevailing trend; the term "BOS" is then reserved for breaks in the trend's direction. Both terms come from informal trading communities and are used inconsistently.
- A **lower high** in an uptrend is an early warning, not a reversal by itself.
- This is a modern restatement of the Dow theory rule: a trend is in force until it gives a definite reversal signal (see [[technical-analysis]]).

```chart
title: Break of structure
caption: The dashed line is the last higher low. The uptrend holds while each pullback stays above the last higher low. A close below it breaks the structure.
path: [[0,90],[7,102],[12,96],[19,108],[24,101],[30,106],[35,98],[44,92]]
bars: 45
noise: 0.025
levels: [{ price: 101, from: 22, kind: support }]
marks:
  - { at: 19, text: HH, pos: above, kind: bull }
  - { at: 24, text: HL, pos: below, kind: bull }
  - { at: 30, text: Lower high, pos: above, kind: bear }
  - { at: 35, text: Break, pos: below, kind: bear }
```


### Trendlines

A **trendline** is a straight line drawn through at least two swing points:

- **Uptrend line**: connects two (or more) rising swing lows; price stays above it. Acts as dynamic support.
- **Downtrend line**: connects two (or more) falling swing highs; price stays below it. Acts as dynamic resistance.

Drawing rules that keep you honest:

1. Use clear swing points, not random bars.
2. Two points draw a line; a **third touch** validates it.
3. Decide once whether you use wicks or bodies, and stay consistent.
4. Don't cut through candle bodies to make the line fit.
5. Steepness matters: very steep lines (for example, a 60 degree climb on your screen) break quickly and are not sustainable. Note that the visual angle depends on chart scaling, so compare slopes numerically (points per bar, or % per day) rather than by eye.
6. On long-term charts of assets that have moved a lot, use a **logarithmic** price scale, where equal vertical distances mean equal *percentage* moves. A trendline can look broken on a linear scale and intact on a log scale.

**Slope** of a line through (x1, y1) and (x2, y2) = (y2 − y1) / (x2 − x1), in price per bar. The projected value at a future bar x = y1 + slope × (x − x1).

### Channels

A **channel** is a trendline plus a parallel line through the opposite swings:

- **Ascending channel**: uptrend line under the lows, parallel line over the highs.
- **Descending channel**: downtrend line over the highs, parallel line under the lows.
- **Horizontal channel**: a range.

Traders use the channel's far side as a profit target and the near side as the entry zone. A failure to reach the upper channel line in an ascending channel is a sign of weakening momentum.

```chart
title: A falling channel
caption: Two parallel lines contain the downtrend. Traders sell near the top line and watch for a close above it as a sign the trend is ending.
path: [[0,120],[6,112],[10,116],[17,106],[21,110],[28,100],[32,104],[40,94]]
bars: 41
noise: 0.025
lines:
  - { from: [0,121.5], to: [32,104.2], extend: true, kind: resistance }
  - { from: [6,111.2], to: [28,99.2], extend: true, kind: support }
```


### What breaking a trendline means

A trendline break is *weaker* evidence than a structure break. Price can break a rising trendline and simply move sideways, or form a new, shallower trendline. Many traders treat a trendline break as "trend under review" and the structure break (close below the last higher low) as "trend over".

### Evidence

Trend persistence has some of the strongest support of any technical idea. **Moskowitz, Ooi and Pedersen (2012, *Journal of Financial Economics*)** documented **time-series momentum**: across 58 liquid futures and forward contracts (equity indices, currencies, commodities, bonds), an instrument's own past returns over 1 to 12 months tended to predict its future returns, with a partial reversal over longer horizons. That is about trends measured with returns, not hand-drawn lines; subjective trendlines themselves are much harder to test.

## Example

### Worked numbers: labelling structure

Hypothetical daily closes for an Indian stock (₹), bar numbers 0 to 14:

500, 512, 525, 515, 505, 520, 538, 552, 540, 530, 548, 566, 580, 562, 551

Swing points (2 bars each side):

- Swing highs: 525 (bar 2), 552 (bar 7), 580 (bar 12): each higher than the last → **HH, HH**
- Swing lows: 505 (bar 4), 530 (bar 9): **HL**

Structure: uptrend (HH + HL). The last higher low is **₹530**, so a close below ₹530 would be a bearish break of structure.

Trendline through the swing lows (4, 505) and (9, 530):

- Slope = (530 − 505) / (9 − 4) = 25 / 5 = **₹5 per bar**
- Value at bar 14 = 505 + 5 × (14 − 4) = 505 + 50 = **₹555**
- Value at bar 16 = 505 + 5 × 12 = **₹565**

At bar 14, the close is ₹551, *below* the trendline (₹555), so the trendline is broken. But ₹551 is still *above* the last higher low (₹530), so structure is intact. Reading: "uptrend under review; a close below ₹530 would end it". A trader long from lower levels might tighten the stop to just below ₹530 rather than exit immediately.

Measured on a US stock instead: if a stock's two swing lows are $180 (bar 10) and $192 (bar 30), the slope is 12 / 20 = $0.60 per bar, and the line projects to 192 + 0.60 × 15 = **$201** at bar 45.

### Python: swing labels and trendline projection

```python
import pandas as pd

# Hypothetical daily closes for a stock (INR) with clear swings
close = pd.Series([500, 512, 525, 515, 505, 520, 538, 552, 540, 530, 548, 566, 580, 562, 551])
w = 5
swing_hi = close[close == close.rolling(w, center=True).max()]
swing_lo = close[close == close.rolling(w, center=True).min()]

# Label each swing against the previous swing of the same kind
def label(swings, up_word, down_word):
    out = []
    prev = None
    for i, v in swings.items():
        tag = "-" if prev is None else (up_word if v > prev else down_word)
        out.append((i, v, tag))
        prev = v
    return out

print("Swing highs:", label(swing_hi, "HH", "LH"))
print("Swing lows: ", label(swing_lo, "HL", "LL"))

# Draw an up-trendline through the two swing lows and project it forward
(x1, y1), (x2, y2) = list(swing_lo.items())[:2]
slope = (y2 - y1) / (x2 - x1)
for x in (14, 16):
    print(f"Trendline value at bar {x}: {y1 + slope * (x - x1):.1f}")
```

Expected output (pandas 3.0, numpy 2.x):

```text
Swing highs: [(2, 525, '-'), (7, 552, 'HH'), (12, 580, 'HH')]
Swing lows:  [(4, 505, '-'), (9, 530, 'HL')]
Trendline value at bar 14: 555.0
Trendline value at bar 16: 565.0
```

This uses closes for simplicity; with real OHLC data you would find swing highs on the `high` column and swing lows on the `low` column. As in [[support-and-resistance]], a centred window peeks 2 bars into the future, so in a backtest shift swing signals by 2 bars before acting on them.

## Pitfalls

- **Seeing trends in noise.** Two swings do not make a trend. Require a clear sequence, and check a higher timeframe (see [[multi-timeframe-analysis]]).
- **Redrawing the line every time it breaks.** If you keep moving the trendline to avoid admitting it broke, you're not analysing, you're hoping. Decide your rules in advance.
- **Confusing a trendline break with a reversal.** A trendline break often just means the trend is slowing. The structure break is the stronger signal.
- **Linear versus log scale.** Long-term lines can be "broken" on one scale and intact on the other. Use log scale for multi-year charts.
- **Calling tops and bottoms.** Shorting a strong uptrend because it "has gone up too much" fights the one effect with decent evidence. Wait for structure to change.
- **Ranges look like trends early on.** The first leg of a range looks just like a trend move. Be ready for price to stall at the prior high.
- **Late entries.** Buying far above the trendline after a long run puts your logical stop far away. Wait for a pullback toward the line or a recent higher low.

> **Note:** "The trend is your friend until it ends." Trend tools are easy to apply in hindsight and hard in real time. Always know which swing, if broken, proves your trend reading wrong.

## Revision questions

<details>
<summary>How is an uptrend defined in terms of market structure?</summary>

A sequence of higher highs (each swing high above the previous one) and higher lows (each swing low above the previous one). It remains intact until price closes below the most recent higher low.

</details>

<details>
<summary>What is the difference between a trendline break and a break of structure?</summary>

A trendline break is price closing through a drawn line, which can simply mean the trend is slowing. A break of structure is a close beyond the last significant swing (for example below the last higher low in an uptrend), which removes the definition of the trend itself and is stronger evidence.

</details>

<details>
<summary>Two swing lows are at bar 4, price 505 and bar 9, price 530. Where is the trendline at bar 20?</summary>

Slope = (530 − 505) / (9 − 4) = 5 per bar. Value = 505 + 5 × (20 − 4) = 505 + 80 = 585.

</details>

<details>
<summary>Why use a logarithmic scale for long-term trendlines?</summary>

On a log scale equal vertical distances represent equal percentage changes. For assets that have multiplied in price, a linear scale distorts slopes so lines appear broken (or intact) when the percentage trend has not changed.

</details>

<details>
<summary>What is a price channel and how do traders use it?</summary>

A trendline plus a parallel line through the opposite swings. Traders look to enter near the trendline side and take profits near the parallel side; failure to reach the far side warns that momentum is fading.

</details>

<details>
<summary>What did Moskowitz, Ooi and Pedersen (2012) find?</summary>

Time-series momentum: across 58 liquid futures and forwards, an instrument's own past returns over 1 to 12 months tended to continue, partially reversing over longer horizons. That supports the idea that trends persist, at least for a while. It measures trend with returns, not hand-drawn lines.

</details>

## Related

- [[support-and-resistance]]
- [[chart-patterns]]
- [[moving-averages]]
- [[multi-timeframe-analysis]]
- [[trend-following-and-mean-reversion]]
- [[swing-trading]]
