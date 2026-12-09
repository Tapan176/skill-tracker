---
title: "Fibonacci retracements and extensions"
summary: "How Fibonacci retracement (23.6, 38.2, 50, 61.8, 78.6%) and extension (127.2, 161.8%) levels are calculated and drawn, why 50% is not a Fibonacci ratio, using confluence, the weak evidence behind the levels, and a Python level calculator."
parent: technical-analysis
order: 130
level: intermediate
tags: [trading, technical-analysis, fibonacci, retracement, levels]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-annotation-tools/fibonacci-retracements
  - https://en.wikipedia.org/wiki/Fibonacci_retracement
  - https://britannica.com/money/fibonacci-trading-strategies
  - https://www.babypips.com/learn/forex/fibonacci-retracements
---

## TL;DR

A **Fibonacci retracement** tool takes a completed price swing (low to high, or high to low) and draws horizontal lines at fixed percentages of it: **23.6%, 38.2%, 50%, 61.8% and 78.6%**. Traders watch these as possible places for a pullback to stop. **Extensions** (127.2%, 161.8%, sometimes 261.8%) project how far the next leg might go. The ratios come from the Fibonacci sequence and the golden ratio (1.618…), except 50%, which is not a Fibonacci ratio at all. The levels are easy to compute and widely watched, which may make them mildly self-fulfilling, but careful studies have not found that pullbacks stop at Fibonacci levels more often than at other depths. Use them as one input for **confluence**, not as a signal.

## Explained simply

### The problem, before any jargon

Prices rarely move in a straight line. A stock that climbs from ₹200 to ₹250 usually does not keep going; it falls back some of the way, pauses, and only then (maybe) climbs again. That falling back is a **pullback**. If you missed the first rise and want to buy, the obvious question is: how far might it fall back before it turns up again? Buy too early and you sit through the rest of the drop. Wait too long and the move leaves without you.

Nobody can know the answer. But traders like having a few pre-planned prices to watch instead of staring at every tick. **Fibonacci retracements** are one popular way to pick those prices: a fixed set of percentages of the move, drawn as horizontal lines on the chart. This topic is about how those lines are calculated, how people use them, and why the evidence that markets respect them is weak.

### The picture to keep in your head

Picture a runner who sprints up a long staircase, then walks back down a few steps to catch their breath before continuing.

- The climb from the bottom step to the top step is the **swing**. The bottom is the **swing low**, the top is the **swing high**, and the distance between them is the **range**.
- Walking back down is the **retracement**: how much of the climb the runner gives back. Giving back a third of the climb is a 33% retracement.
- Someone paints marks on the staircase at fixed fractions of the way back down: 23.6%, 38.2%, 50%, 61.8% and 78.6%. These are the **Fibonacci retracement levels**, and the claim is "runners often rest near these marks".
- Marks painted *above* the top step, at 127.2% and 161.8% of the climb measured from the bottom, guess how high the next climb might reach. These are **extensions**.
- If a painted mark also lines up with something else that might make the runner stop (a landing, a water fountain), the spot is more interesting. Traders call several independent reasons pointing at the same price **confluence**.

Where the analogy is honest: with five marks on the staircase, almost every rest stop will be "near a mark". The marks help you organise where to look. They are not why the runner stopped.

### Where the strange percentages come from

The **Fibonacci sequence** is 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, ..., where each number is the sum of the two before it. Divide one term by the next and you get close to 0.618: 55 / 89 = 0.618. Divide by the term two places later: 34 / 89 = 0.382. Three places later: 21 / 89 = 0.236. The square root of 0.618 gives 0.786. Above 100%, 1.618 is the **golden ratio** (often written φ, "phi"), and the square root of 1.618 is 1.272.

One level is the odd one out: **50% is not a Fibonacci ratio**. It comes from Dow Theory, an older idea that markets often give back about half of a move. Charting tools include it out of habit.

### Step by step: drawing levels on a ₹200 to ₹250 rally

A hypothetical stock rises from a swing low of ₹200 to a swing high of ₹250, then starts to pull back.

1. **Confirm the swing is finished and obvious.** You can see a clear low and a clear high on the chart you trade from. Decide whether you use candle wicks or closing prices, and stick with that choice.
2. **Measure the range.** R = 250 − 200 = ₹50.
3. **For each level, take that share of the range away from the high.** Level = high − ratio × range.
4. **For extensions, add a multiple of the range to the low.** Extension = low + ratio × range.

| Level | Arithmetic | Price |
| --- | --- | --- |
| 23.6% | 250 − 0.236 × 50 = 250 − 11.80 | ₹238.20 |
| 38.2% | 250 − 0.382 × 50 = 250 − 19.10 | ₹230.90 |
| 50% | 250 − 0.5 × 50 = 250 − 25.00 | ₹225.00 |
| 61.8% | 250 − 0.618 × 50 = 250 − 30.90 | ₹219.10 |
| 78.6% | 250 − 0.786 × 50 = 250 − 39.30 | ₹210.70 |
| 127.2% extension | 200 + 1.272 × 50 = 200 + 63.60 | ₹263.60 |
| 161.8% extension | 200 + 1.618 × 50 = 200 + 80.90 | ₹280.90 |

5. **Look for confluence.** Suppose ₹225 was also the top of an earlier trading range, so old sellers there may now be buyers. The 50% line and that old level agree, so ₹225 deserves attention. ₹219.10 has nothing else nearby, so it gets little weight.
6. **Wait for price to show something.** Say the stock falls to ₹226, a 48% pullback ((250 − 226) / 50 = 0.48), and the next day closes back above ₹230. A trader might buy there, with a stop below the 78.6% level at ₹210.70 so that ordinary noise around 61.8% does not knock them out, and a first target at the old high, ₹250, then the 127.2% extension at ₹263.60.
7. **If price falls through ₹200**, the swing has failed. The old lines are no longer useful; you would redraw on the next clear swing.

For a falling market, everything flips: you measure bounces up from the low (level = low + ratio × range) and extensions below it.

### Why the evidence is weak

Five levels spread between 23.6% and 78.6% cover a lot of ground. If "near a level" means within 2 percentage points either side, each level owns a 4-point band, and five bands cover 20 out of 100 possible pullback depths. So one pullback in five lands "on a Fib level" by pure chance, before you add the 50% habit, round numbers or a second grid. Careful studies (Merrill in 1977, Kempen in 2016) did not find pullbacks stopping at Fibonacci depths more often than at other depths. The best argument for the levels is that so many traders watch them that orders may cluster there, an effect that is probably small and unreliable.

### How you will use this

- Before a pullback starts, mark the 38.2% to 61.8% zone so you know where to watch, instead of reacting to every candle.
- Give a level weight only when something independent agrees with it: an old support or resistance level, a moving average, a round number.
- Still require a reason in price (a strong close, a change in structure) before entering, and place the stop where your idea is wrong, not exactly on a line.
- Use extensions as places to reassess or take partial profit, not as forecasts.
- Be suspicious of any chart, including your own, where the swing was chosen after the fact so that a level lines up perfectly.

## Core idea

### Where the numbers come from

The **Fibonacci sequence** starts 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, … where each number is the sum of the previous two. Ratios between its terms quickly approach constants linked to the **golden ratio** φ (phi) ≈ 1.618:

| Level | How it is derived | Value |
| --- | --- | --- |
| 61.8% | A number divided by the next one (55 / 89); equals 1 / φ | 0.618 |
| 38.2% | A number divided by the one two places higher (34 / 89); equals 1 − 0.618 = 0.618² | 0.382 |
| 23.6% | A number divided by the one three places higher (21 / 89); equals 0.618³ | 0.236 |
| 78.6% | Square root of 0.618 | 0.786 |
| 50% | **Not a Fibonacci ratio.** Borrowed from Dow Theory's observation that markets often retrace about half of a move | 0.500 |
| 100% | The full swing (a "double bottom" or "double top" if price returns there) | 1.000 |
| 127.2% | Square root of 1.618 | 1.272 |
| 161.8% | φ itself | 1.618 |
| 261.8% | φ² (= φ + 1) | 2.618 |

Some platforms also show 88.6% (the fourth root of 0.618) or 200%; they are conventions, not laws. The mathematics is real; the claim that markets obey it is the part that needs evidence.

### Key terms

- **Swing**: a completed move from a **swing low** to a **swing high** (an up-swing) or the reverse. You need a finished swing to draw retracements.
- **Retracement**: a pullback against the swing. A 38.2% retracement of a ₹100 rally gives back ₹38.20 of it.
- **Extension** (two-point): levels beyond the end of the original swing, measured as a multiple of the same swing. In an up-swing, the 161.8% extension = swing low + 1.618 × range.
- **Projection** (three-point, often called a "trend-based Fib extension"): uses a swing A→B plus a pullback end C, and projects C + ratio × (B − A). Different platforms name these tools differently, so check which one you are using.
- **Golden pocket**: popular slang for the zone between 61.8% and roughly 65%; it has no special status in research.
- **Confluence**: a Fibonacci level that coincides with something independent, such as a prior support zone, a rising 50-day moving average, a gap edge or a high-volume node ([[volume-profile]]).

### The formulas

For an **up-swing** from low L to high H, with range R = H − L:

```text
retracement level at ratio r = H − r × R      (r = 0.236, 0.382, 0.5, 0.618, 0.786)
extension level at ratio e   = L + e × R      (e = 1.272, 1.618, 2.618)
3-point projection           = C + p × (B − A) (A = swing start, B = swing end, C = pullback end)
```

For a **down-swing** from high H to low L, flip the direction: retracement = L + r × R (bounces measured up from the low), extension = H − e × R.

### How traders use them

```mermaid
flowchart TD
    A["Identify a clear, completed swing on your timeframe"] --> B["Draw from swing low to swing high (up-swing)"]
    B --> C["Note 38.2, 50, 61.8 percent zone"]
    C --> D{"Confluence with prior level, MA or volume node?"}
    D -- "No" --> E["Low weight: just a reference line"]
    D -- "Yes" --> F["Watch for a signal bar or structure shift in the zone"]
    F --> G["Stop beyond the zone (often beyond 78.6 percent or the swing low)"]
    G --> H["Targets: swing high, then 127.2 or 161.8 percent extension"]
```

Common interpretations (folklore rather than findings):

- **Shallow pullbacks** (23.6% to 38.2%) are associated with strong trends.
- **38.2% to 61.8%** is the zone most traders watch. It is wide: on a 2,000-point Nifty swing it spans about 470 points.
- **Beyond 78.6%** many traders treat the swing as failing; a full 100% retracement erases it.
- **Extensions** are used as profit-taking zones, not predictions.

```chart
title: Fibonacci retracement of an up-swing
caption: Levels are drawn from the swing low to the swing high. Here the pullback stalls near the 61.8% level before the trend resumes. Many pullbacks ignore every level, so treat them as zones to watch, not signals.
path: [[0,90],[28,120],[42,101.5],[59,126]]
bars: 60
noise: 0.03
fib: { from: [0,89.5], to: [28,120.5] }
marks: [{ at: 42, text: Bounce, pos: below, kind: bull }]
```


### Drawing it consistently

1. Pick the timeframe you trade on and a **significant** swing: one that is obvious without squinting. Tiny swings produce meaningless levels.
2. Decide once whether you anchor on **wicks** (highs and lows) or **closing prices**, and always do the same. Different anchors move every level.
3. Draw in the direction of the swing: low to high for an up-swing (the tool then measures pullbacks down from the high). Drawing it backwards inverts the levels.
4. Keep it until the swing is invalidated (price makes a new extreme, which means you redraw on the new swing).

### What the evidence says

- Arthur Merrill (*Filtered Waves*, 1977) found no reliably standard retracement depth, and backtests over thousands of stocks (summarised on Wikipedia's Fibonacci retracement page) found 38%, 50% and 62% retracements were no more likely than other values.
- René Kempen (IFTA Journal, 2016) tested whether prices respect Fibonacci levels and concluded their significance could not be confirmed in the data.
- A basic **base-rate** problem: five levels spread between 23.6% and 78.6% cover a lot of the possible pullback depths. If you allow ±2 percentage points around each level, 20% of all possible depths count as a "Fib touch" by chance alone (see the code below). With confluence, round numbers and a wide 38.2 to 61.8 zone, almost any pullback can be made to fit afterwards.
- The best case for Fibonacci levels is **reflexivity**: because many traders watch them, orders may cluster there. That effect, if it exists, is likely small and inconsistent.

> **Note:** Use Fibonacci levels to pre-define *where to look*, not *what will happen*. Your entry still needs a reason in price (structure, a signal bar) and your stop needs a reason beyond the level.

## Example

All prices are hypothetical.

### 1. Retracements on a Nifty 50 swing (index points)

The Nifty rallies from a swing low of 24,000 to a swing high of 26,000. Range R = 26,000 − 24,000 = 2,000 points.

| Level | Arithmetic | Price |
| --- | --- | --- |
| 23.6% | 26,000 − 0.236 × 2,000 = 26,000 − 472 | 25,528 |
| 38.2% | 26,000 − 0.382 × 2,000 = 26,000 − 764 | 25,236 |
| 50.0% | 26,000 − 0.5 × 2,000 = 26,000 − 1,000 | 25,000 |
| 61.8% | 26,000 − 0.618 × 2,000 = 26,000 − 1,236 | 24,764 |
| 78.6% | 26,000 − 0.786 × 2,000 = 26,000 − 1,572 | 24,428 |
| 127.2% ext. | 24,000 + 1.272 × 2,000 = 24,000 + 2,544 | 26,544 |
| 161.8% ext. | 24,000 + 1.618 × 2,000 = 24,000 + 3,236 | 27,236 |

**Confluence check.** Suppose 25,000 is also a round number and the breakout level of an earlier range, and the 50-day moving average is rising through about 25,050. The 50% level (not a Fibonacci ratio at all) sits in a genuine confluence zone of 25,000 to 25,050. The 61.8% level at 24,764 has nothing else nearby, so it gets little weight.

**A plan from it (one lot of Nifty futures, lot size 65 from January 2026).** If price pulls back into 25,000 to 25,050 and a daily candle closes back above 25,050, a trader might go long near 25,060 with a stop below the 61.8% level at 24,740 and a first target at the swing high, 26,000.

- Risk = 25,060 − 24,740 = 320 points × 65 = ₹20,800 per lot
- Reward = 26,000 − 25,060 = 940 points × 65 = ₹61,100 per lot
- Reward : risk = 940 / 320 ≈ 2.9

The stop sits beyond the *next* level so that normal noise around 61.8% does not trigger it. Whether ₹20,800 per lot is acceptable depends on your account and your risk rules ([[position-sizing]]).

### 2. A three-point projection on a US stock (USD)

A stock rises from A = $100 to B = $130 (a $30 leg), then pulls back to C = $118 (a 40% retracement: (130 − 118) / 30 = 0.40). Projected targets for the next leg = C + ratio × (B − A):

- 61.8%: 118 + 0.618 × 30 = 118 + 18.54 = **$136.54**
- 100%: 118 + 30 = **$148.00** (equal legs, "AB = CD")
- 161.8%: 118 + 1.618 × 30 = 118 + 48.54 = **$166.54**

These are areas to reassess or take partial profits, not forecasts.

### 3. Python: level calculator and the base-rate check

```python
import numpy as np
import pandas as pd

RETRACE = [0.236, 0.382, 0.5, 0.618, 0.786]
EXTEND = [1.272, 1.618, 2.618]

def fib_levels(swing_low, swing_high, trend="up"):
    """Retracement and 2-point extension prices for a completed swing."""
    rng = swing_high - swing_low
    rows = []
    for r in RETRACE:
        # In an uptrend, pullbacks are measured down from the high
        price = swing_high - r * rng if trend == "up" else swing_low + r * rng
        rows.append(("retracement", f"{r:.1%}", round(price, 2)))
    for e in EXTEND:
        # Extensions project beyond the end of the swing
        price = swing_low + e * rng if trend == "up" else swing_high - e * rng
        rows.append(("extension", f"{e:.1%}", round(price, 2)))
    return pd.DataFrame(rows, columns=["kind", "level", "price"])

def projection(a, b, c, ratios=(0.618, 1.0, 1.618)):
    """3-point (trend-based) projection: C + ratio * (B - A)."""
    return {f"{r:.1%}": round(c + r * (b - a), 2) for r in ratios}

# Hypothetical Nifty 50 swing: 24,000 -> 26,000 (index points)
print(fib_levels(24_000, 26_000).to_string(index=False))
# Hypothetical US stock: A=$100 low, B=$130 high, C=$118 pullback low
print(projection(100, 130, 118))

# Base rate: what share of all possible pullback depths (0-100%) lands within
# +/- tol percentage points of at least one of the five retracement levels?
depths = np.linspace(0, 1, 100_001)
for tol in (0.01, 0.02, 0.03):
    near = np.zeros_like(depths, dtype=bool)
    for r in RETRACE:
        near |= np.abs(depths - r) <= tol
    print(f"within +/-{tol * 100:.0f} pp of a level: {near.mean():.1%} of all depths")
```

Expected output (pandas 2.x/3.x, NumPy 2.x):

```text
       kind  level   price
retracement  23.6% 25528.0
retracement  38.2% 25236.0
retracement  50.0% 25000.0
retracement  61.8% 24764.0
retracement  78.6% 24428.0
  extension 127.2% 26544.0
  extension 161.8% 27236.0
  extension 261.8% 29236.0
{'61.8%': 136.54, '100.0%': 148.0, '161.8%': 166.54}
within +/-1 pp of a level: 10.0% of all depths
within +/-2 pp of a level: 20.0% of all depths
within +/-3 pp of a level: 30.0% of all depths
```

The last three lines are the key lesson. With a ±3 percentage-point tolerance (on a 2,000-point swing that is ±60 Nifty points, less than a typical day's range), **30% of all possible pullback depths** would count as "respecting a Fib level" purely by chance. A real edge has to beat that base rate, after costs. To test it properly, collect many swings from real data, measure where each pullback actually ended, and compare the frequency near Fibonacci levels with the frequency near arbitrary levels such as 30%, 45% or 70% ([[backtesting]]).

## Pitfalls

- **Choosing the swing after the fact.** If you redraw from a different low or high until a level lines up with a past reversal, you will always find a fit. Decide the anchor rule in advance (most obvious swing on your timeframe, wicks or closes) and stick to it.
- **Treating 50% as Fibonacci.** It is a Dow Theory idea. It may still be useful, but do not credit the golden ratio for it.
- **Using the 38.2 to 61.8 zone as a single "level".** It is a wide band. Narrow it with confluence or accept that it is a zone of interest, not an entry price.
- **Stops exactly on a level.** If many traders stop out just beyond 61.8%, that is where liquidity sits ([[price-action-trading]]). Place stops where the *idea* is invalidated, with a buffer based on volatility ([[stop-loss-placement]]).
- **Ignoring the trend.** Fibonacci pullback trades are trend-continuation trades. In a range or a downtrend, buying a 61.8% retracement of an old up-swing is just catching a falling price.
- **Too many grids.** Drawing Fibonacci tools on every swing on several timeframes creates a dense mesh of lines where price is always "at a level".
- **Over-trusting extensions as targets.** A 161.8% extension is an arbitrary place to reassess. Trends can stop well short or run far beyond it.

## Revision questions

<details>
<summary>How are the 61.8%, 38.2% and 23.6% levels derived from the Fibonacci sequence?</summary>

Dividing a Fibonacci number by the next one approaches 0.618 (1/φ); dividing by the number two places higher approaches 0.382; dividing by the number three places higher approaches 0.236. Equivalently, 0.382 = 0.618² and 0.236 = 0.618³.

</details>

<details>
<summary>Why is 50% "not Fibonacci", and where does it come from?</summary>

It does not come from the golden ratio or the limiting ratios of the sequence. It comes from Dow Theory's observation that averages often retrace about half of a prior move. Charting tools include it by convention.

</details>

<details>
<summary>A stock rallies from ₹400 to ₹500. Compute the 38.2% and 61.8% retracements and the 161.8% extension.</summary>

Range = ₹100. 38.2% retracement = 500 − 38.2 = ₹461.80. 61.8% retracement = 500 − 61.8 = ₹438.20. 161.8% extension = 400 + 1.618 × 100 = ₹561.80.

</details>

<details>
<summary>What is a three-point Fibonacci projection and how is it calculated?</summary>

It projects the next leg from a pullback end C using the size of the first leg A to B: target = C + ratio × (B − A). For A = $100, B = $130, C = $118, the 100% projection is 118 + 30 = $148.

</details>

<details>
<summary>What is the base-rate problem with Fibonacci levels?</summary>

Five levels with a tolerance band cover a large share of all possible pullback depths. With ±3 percentage points per level, 30% of depths count as "at a Fib level" by chance. Seeing reversals near the levels proves nothing unless they happen more often than this chance rate, which careful studies have not found.

</details>

<details>
<summary>What does "confluence" mean in Fibonacci trading, and why does it matter?</summary>

A Fibonacci level coinciding with an independent reason for buyers or sellers to act, such as a prior support zone, a round number, a widely watched moving average or a high-volume node. Independent reasons make a zone more credible than a single calculated line, though confluence can also be manufactured by drawing too many tools.

</details>

## Related

- [[support-and-resistance]]
- [[trends-and-trendlines]]
- [[elliott-wave-basics]]
- [[price-action-trading]]
- [[stop-loss-placement]]
- [[chart-reading-workflow]]
