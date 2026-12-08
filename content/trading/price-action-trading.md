---
title: "Price action trading"
summary: "Trading from bare price bars: market structure (HH/HL, break of structure, change of character), pin bars, inside and outside bars, pullbacks, breakout-retest, liquidity grabs and stop runs, supply and demand zones, plus an honest look at the evidence."
parent: technical-analysis
order: 110
level: intermediate
tags: [trading, technical-analysis, price-action, market-structure, supply-demand]
updated: 2026-12-08
sources:
  - https://en.wikipedia.org/wiki/Price_action_trading
  - https://britannica.com/money/price-action-trading-explained
  - https://www.newyorkfed.org/research/staff_reports/sr150.html
  - https://www.newyorkfed.org/research/epr/00v06n2/0007osle.html
  - https://www.nber.org/papers/w7613
---

## TL;DR

**Price action trading** means making decisions from the bars themselves (their highs, lows, closes and the sequence of swings) instead of from indicators. The toolkit is small: **market structure** (is price making higher highs and higher lows?), a few **signal bars** (pin bars, inside bars, outside bars), **locations** where those bars matter (pullbacks to support, retests of broken levels, **supply and demand zones**), and an awareness of **liquidity**: stop orders cluster just beyond obvious highs and lows, and price often runs those stops before reversing. Done well it gives precise entries and clear invalidation. Its weakness is subjectivity: two traders can label the same chart differently, and rigorous evidence that it beats the market after costs is thin.

## Core idea

This topic assumes you know candles ([[candlestick-charts]]), basic patterns ([[candlestick-patterns]]), levels ([[support-and-resistance]]) and swings ([[trends-and-trendlines]]). Here we combine them into a way of trading.

### 1. Market structure: the backbone

A **swing high** is a bar whose high is higher than the bars around it; a **swing low** is the mirror image. Labelling consecutive swings gives:

| Label | Meaning |
| --- | --- |
| **HH** (higher high) | New swing high above the previous swing high |
| **HL** (higher low) | New swing low above the previous swing low |
| **LH** (lower high) | New swing high below the previous swing high |
| **LL** (lower low) | New swing low below the previous swing low |

Uptrend = HH + HL. Downtrend = LH + LL. Mixed = range or transition.

Two terms are popular in modern price action (often under the label "smart money concepts", a retail-trading vocabulary, not an academic one):

- **Break of structure (BOS)**: price breaks a swing *in the direction of the trend*, e.g. a new higher high in an uptrend. It signals continuation. (Some books, including our [[trends-and-trendlines]] page, use "break of structure" more loosely for any decisive break of the trend-defining swing.)
- **Change of character (CHoCH)**: the *first* break against the trend, e.g. in an uptrend price closes below the most recent higher low and prints a lower low. It is an early warning that the trend may be ending, not proof.

```mermaid
stateDiagram-v2
    [*] --> Range
    Range --> Uptrend: HH and HL appear
    Range --> Downtrend: LH and LL appear
    Uptrend --> Uptrend: BOS up (new HH)
    Uptrend --> Weakening: Lower high forms
    Weakening --> Uptrend: New HH
    Weakening --> Downtrend: CHoCH, close below last HL
    Downtrend --> Downtrend: BOS down (new LL)
    Downtrend --> Range: Swings overlap
    Uptrend --> Range: Swings overlap
```

### 2. Signal bars

A **signal bar** is the bar that triggers an entry. Price action traders care less about the name than about *where* it appears and *what it says about who was in control*.

| Bar | Definition (one common version) | What it suggests | Typical entry and stop |
| --- | --- | --- | --- |
| **Pin bar** (bullish) | Small body in the top third of the range; long lower wick at least about two thirds of the range | Sellers pushed price down, buyers rejected it strongly by the close | Buy stop just above the bar's high; stop just below the wick's low |
| **Pin bar** (bearish) | Small body in the bottom third; long upper wick | Buyers pushed up, sellers rejected it | Sell stop just below the low; stop above the wick |
| **Inside bar** | High below and low above the previous bar's high and low | Contraction, indecision; energy building | Stop order beyond the **mother bar** (the previous, larger bar) in the trend direction |
| **Outside bar** | High above *and* low below the previous bar | Volatility expansion; a battle that one side won by the close | Trade in the direction of the close, stop beyond the opposite extreme |

A pin bar is essentially a hammer or shooting star (see [[candlestick-patterns]]) defined by range proportions rather than strict body rules. An inside bar's previous bar is called the **mother bar**.

```chart
title: Common signal bars
caption: A signal bar is only worth acting on at a meaningful location, such as support, resistance or a supply/demand zone.
panels:
  - title: Pin bar at support
    caption: Long wick rejects the level; close back above it.
    candles: [[108,108.5,104.5,105],[105,105.5,101.5,102],[102,102.6,99.8,100.4],[100.2,101,94.6,100.8]]
    levels: [{ price: 99.8, kind: support }]
    highlight: [3,3]
  - title: Inside bar
    caption: Range inside the prior bar. A pause; trade the break.
    candles: [[96,99,95.5,98.5],[98.4,104,98,103.6],[103,103.4,100.6,101.4],[101.6,106,101.2,105.6]]
    highlight: [1,2]
  - title: Outside bar
    caption: Engulfs the prior bar's whole range. Shows a shift in control.
    candles: [[103,104,100.5,101],[101,102,99,99.5],[99.2,100.6,98.6,100.2],[100.8,101.4,96.6,97]]
    highlight: [2,3]
```


### 3. Location: where signals matter

A pin bar in the middle of nowhere means little. The same bar at a level the market has respected before carries more weight. Classic locations:

- **Pullback in a trend**: in an uptrend, price retraces towards a prior breakout level, a rising moving average or a demand zone, then prints a bullish signal bar. Al Brooks, whose *Reading Price Charts Bar by Bar* (2009) popularised much of this vocabulary, counts pullback attempts as "high 1, high 2" entries.
- **Breakout-retest**: price breaks through resistance, comes back to test it from above, and the old resistance holds as support (**role reversal**). The retest gives a tighter stop than buying the breakout itself.
- **Range edges**: buying near range support and selling near range resistance, with signal bars as triggers, until the range breaks.
- **Failed breakouts** ("trapped traders"): price breaks a level, attracts breakout buyers, then reverses back inside. Those trapped buyers' stops add fuel to the reversal.

### 4. Liquidity grabs and stop runs

**Liquidity** here means resting orders. Traders place stop-losses just below obvious lows (equal lows, double bottoms, round numbers) and just above obvious highs. Research by Carol Osler at the New York Fed found that, in currency markets, stop-loss and take-profit orders cluster at particular levels, and that trends speed up when stop-loss levels are hit because triggered stops become market orders that push price further (**price cascades**). Take-profit orders, by contrast, tend to slow or reverse moves.

A **liquidity grab** (also **stop run** or **stop hunt**) is a quick move beyond an obvious level that triggers those stops and then reverses. On the chart it often looks like a long wick through equal lows that closes back above them. It is the same idea as the Wyckoff **spring** ([[wyckoff-method]]). Calling it "hunting" implies intent; often it is just mechanics: stops are where the liquidity is, and large orders need liquidity to fill.

```chart
title: Liquidity grab below support
caption: Stops sit just under the obvious support. Price dips through, triggers them, and snaps back. The reclaim of the level is the signal, not the dip.
path: [[0,108],[6,100.6],[12,106],[18,100.8],[24,105],[28,100.4],[30,97.4],[31,101.6],[40,110]]
bars: 41
noise: 0.025
levels: [{ price: 100, kind: support, label: Support }]
zones: [{ from: 98, to: 99.6, kind: stop, label: Stops here }]
marks: [{ at: 30, text: Stop run, pos: below, kind: bear }, { at: 31, text: Reclaim, pos: above, kind: bull }]
```


### 5. Supply and demand zones

A **demand zone** is a price area where price previously left *quickly upward* after a short pause (a **base** of one to a few small candles). The theory: unfilled buy orders remain there. A **supply zone** is the mirror image. Common labels:

| Pattern | Sequence | Zone type |
| --- | --- | --- |
| Rally-base-rally (RBR) | up, pause, up | Demand (continuation) |
| Drop-base-rally (DBR) | down, pause, up | Demand (reversal) |
| Drop-base-drop (DBD) | down, pause, down | Supply (continuation) |
| Rally-base-drop (RBD) | up, pause, down | Supply (reversal) |

The zone is usually drawn from the base's lowest low (or body low) to its highest body. Practitioners consider **fresh** zones (not yet revisited) stronger than zones that have been tested several times. Supply and demand zones are essentially support and resistance drawn as areas with a story about unfilled orders attached; that story is plausible but not directly observable on a retail chart.

### 6. How it fits together

A complete price action setup answers: *structure* (which side am I on?), *location* (am I at a meaningful zone?), *signal* (did a bar show rejection or acceptance?), *trigger* (what order, at what price?), *invalidation* (where is it wrong?) and *target* (next opposing zone or swing). The [[chart-reading-workflow]] is the routine that produces these answers.

### What the evidence says

Be realistic:

- Price action is **discretionary**: the Wikipedia summary of the field notes that the behavioural explanations behind setups are essentially unproven rationalisations, and that two traders often disagree on the same chart.
- Academic work on patterns, such as Lo, Mamaysky and Wang (2000), found some patterns add *a little* information about returns, but not enough by itself to establish a profitable strategy after costs.
- Osler's work supports the *mechanism* of stop clustering and cascades in FX, which gives liquidity-based ideas a reasonable basis, but this does not mean any particular retail setup is profitable.
- Survivorship bias is strong in trading education: you hear from the few who succeeded, not from the many who did not.

> **Note:** Treat every price action rule as a hypothesis. Define it precisely enough to code or at least log consistently, then test it with [[backtesting]] and a [[trading-journal]] before risking real money.

## Explained simply

Picture a busy road crossing. Market structure is the direction of traffic: if cars keep going north in waves, you do not step into the road expecting them to go south. Locations are the zebra crossings: places where traffic has stopped before and is likely to slow again. Signal bars are the traffic lights at those crossings: a pin bar at support is a light turning green for buyers.

Liquidity grabs are like a crowd that all stands at exactly the same spot on the kerb. A bus swerves close, everyone jumps back at once (their stops trigger), and a moment later the bus has passed and the road is clear. If you know crowds gather at the obvious spot, you stand a little further back, or you wait to cross until after the swerve.

## Example

All prices are hypothetical.

### 1. A pin bar at a demand zone (NSE stock, INR)

- **Structure (daily)**: higher highs and higher lows; last swing high ₹812.
- **Location**: pullback into a demand zone at ₹720 to ₹735 (the base of an earlier rally-base-rally).
- **Signal**: a bullish pin bar with high ₹748, low ₹718, open ₹740, close ₹744. Range = 748 − 718 = ₹30; body = 744 − 740 = ₹4 (13% of range); lower wick = 740 − 718 = ₹22 (73% of range). It qualifies.
- **Trigger**: buy-stop at ₹748.50, just above the pin's high, so you only enter if buyers follow through.
- **Invalidation**: below the wick low with a small buffer: ₹716.
- **Target**: the last swing high, ₹812.

Arithmetic:

- Risk per share = 748.50 − 716 = ₹32.50
- Reward per share = 812 − 748.50 = ₹63.50
- Reward : risk = 63.50 / 32.50 ≈ **1.95R**
- Account ₹5,00,000, risking 1% = ₹5,000 → quantity = 5,000 / 32.50 = 153.8 → **153 shares** (round down). Position value = 153 × 748.50 = ₹1,14,520.50. See [[position-sizing]].

If price never trades above ₹748.50, the order never fills: no follow-through, no trade.

### 2. Breakout-retest (US stock, USD)

A stock ranged between $45 and $50 for two months. It breaks out to $52 on strong volume, then drifts back to $50.20 over four days on light volume and prints an inside bar with low $49.70.

- Entry on a break above the inside bar's high: **$50.60**
- Stop below the retest low and the level: **$49.40**
- Measured-move target: range height $50 − $45 = $5, added to the breakout level: **$55**
- Risk = 50.60 − 49.40 = $1.20; reward = 55 − 50.60 = $4.40; ratio = 4.40 / 1.20 ≈ **3.7R**

Compare buying the original breakout at $51 with a stop under the range at $48.80: risk $2.20, reward $4.00, ratio about 1.8R. Waiting for the retest improved the ratio but means you miss the trades that never come back.

### 3. A liquidity grab (Nifty stock, INR)

Two swing lows at ₹1,200 and ₹1,201 form obvious "equal lows". Many longs have stops at about ₹1,198. One morning price drops to ₹1,194, then closes the day at ₹1,208 with a long lower wick.

Reading: stops below ₹1,200 were triggered and absorbed; sellers could not hold price below the level. A price action trader might treat a move above the wick bar's high as a long trigger, with invalidation below ₹1,194. If instead the next day closes at ₹1,190, the "grab" was simply a breakdown, which is exactly why the invalidation level matters.

### 4. Python: label signal bars and structure

```python
import pandas as pd

# Hypothetical daily bars for a US stock (USD)
bars = pd.DataFrame({
    "open":  [100.0, 101.5, 101.6, 101.9, 103.6, 105.4, 105.2, 105.5, 104.0],
    "high":  [102.0, 103.5, 102.0, 103.8, 105.8, 107.0, 106.2, 105.9, 104.3],
    "low":   [ 99.5, 101.0,  99.0, 101.5, 103.3, 105.0, 105.1, 103.6, 102.0],
    "close": [101.6, 103.2, 101.8, 103.6, 105.5, 105.2, 105.6, 104.0, 102.4],
})

def classify(df):
    rng = df["high"] - df["low"]
    body = (df["close"] - df["open"]).abs()
    upper = df["high"] - df[["open", "close"]].max(axis=1)   # upper wick
    lower = df[["open", "close"]].min(axis=1) - df["low"]    # lower wick
    prev_h, prev_l = df["high"].shift(1), df["low"].shift(1)
    labels = []
    for i in range(len(df)):
        tags = []
        if body.iloc[i] <= rng.iloc[i] / 3:                  # small body
            if lower.iloc[i] >= 2 * rng.iloc[i] / 3:
                tags.append("bullish pin")
            elif upper.iloc[i] >= 2 * rng.iloc[i] / 3:
                tags.append("bearish pin")
        if i > 0 and df["high"].iloc[i] < prev_h.iloc[i] and df["low"].iloc[i] > prev_l.iloc[i]:
            tags.append("inside")
        if i > 0 and df["high"].iloc[i] > prev_h.iloc[i] and df["low"].iloc[i] < prev_l.iloc[i]:
            tags.append("outside")
        labels.append(", ".join(tags) or "-")
    return pd.Series(labels, index=df.index)

bars["pattern"] = classify(bars)
print(bars)

# Market structure from a list of alternating swing points (already identified)
swings = [("L", 99.0), ("H", 107.0), ("L", 103.6), ("H", 109.5),
          ("L", 105.8), ("H", 108.2), ("L", 102.9)]

def label_structure(swings):
    last = {"H": None, "L": None}      # most recent swing high and swing low
    trend = None
    for kind, price in swings:
        prev = last[kind]
        if prev is None:
            tag = "first " + kind
        elif kind == "H":
            tag = "HH" if price > prev else "LH"
        else:
            tag = "HL" if price > prev else "LL"
        note = ""
        if tag == "HH":
            note = "CHoCH up" if trend == "down" else "BOS up (continuation)"
            trend = "up"
        elif tag == "LL":
            note = "CHoCH down" if trend == "up" else "BOS down (continuation)"
            trend = "down"
        elif (tag == "LH" and trend == "up") or (tag == "HL" and trend == "down"):
            note = "warning: momentum fading"
        print(f"{kind} {price:>6.1f}  {tag:<8} {note}".rstrip())
        last[kind] = price

label_structure(swings)
```

Expected output (pandas 2.x/3.x):

```text
    open   high    low  close      pattern
0  100.0  102.0   99.5  101.6            -
1  101.5  103.5  101.0  103.2            -
2  101.6  102.0   99.0  101.8  bullish pin
3  101.9  103.8  101.5  103.6            -
4  103.6  105.8  103.3  105.5            -
5  105.4  107.0  105.0  105.2  bearish pin
6  105.2  106.2  105.1  105.6       inside
7  105.5  105.9  103.6  104.0            -
8  104.0  104.3  102.0  102.4            -
L   99.0  first L
H  107.0  first H
L  103.6  HL
H  109.5  HH       BOS up (continuation)
L  105.8  HL
H  108.2  LH       warning: momentum fading
L  102.9  LL       CHoCH down
```

Check bar 2 by hand: range = 102.0 − 99.0 = 3.0; body = |101.8 − 101.6| = 0.2 (≤ 1.0); lower wick = 101.6 − 99.0 = 2.6 (≥ 2.0). So it is a bullish pin. Bar 6 is inside because 106.2 < 107.0 and 105.1 > 105.0. In the swing list, the drop to 102.9 breaks below the last higher low (105.8) after an uptrend, so it is flagged as a change of character.

The code makes the definitions explicit, which is the real benefit: once a rule is code, you can count how often it worked instead of remembering the best examples.

## Pitfalls

- **Signal bars without location.** Pin bars and inside bars appear constantly. Without structure and a meaningful zone, they are close to noise. Require all three: structure, location, signal.
- **Hindsight labelling.** Swing points are only confirmed after later bars form. A "higher low" is not known in real time until price rallies away from it. Code that labels swings using future bars has look-ahead bias ([[backtesting-pitfalls]]).
- **Stops exactly at the obvious level.** If you put your stop one rupee below equal lows, you are part of the liquidity pool. Use a buffer (for example a fraction of ATR, see [[stop-loss-placement]]) or place the stop beyond the structure that truly invalidates the idea.
- **Seeing "stop hunts" everywhere.** Every failed breakdown is not a manipulation. If price keeps going, the "grab" was a real breakdown. Decide in advance what confirms a reversal (for example a close back inside the range plus a break of the signal bar's high).
- **Over-refining zones.** Drawing supply and demand zones on five timeframes until one fits is curve-fitting. Pick one method for drawing a zone and stick to it.
- **Buying the course, not the evidence.** Much price action education is marketed with cherry-picked charts. Ask for a written rule set and a track record, or test the rules yourself.
- **Ignoring costs and gaps.** Tight price action stops mean larger position sizes; brokerage, STT, spreads and slippage ([[execution-and-slippage]]) take a bigger bite, and overnight gaps can jump straight past a tight stop ([[chart-gaps]]).

## Revision questions

<details>
<summary>What is the difference between a break of structure (BOS) and a change of character (CHoCH)?</summary>

In the common "smart money" vocabulary, a BOS breaks a swing in the direction of the existing trend (a new higher high in an uptrend) and signals continuation. A CHoCH is the first break against the trend (in an uptrend, a close below the latest higher low) and is an early warning of a possible reversal.

</details>

<details>
<summary>Define a bullish pin bar and say where it is most meaningful.</summary>

A bar with a small body near the top of its range and a long lower wick (commonly at least about two thirds of the range), showing that sellers pushed price down and buyers rejected the lower prices. It matters most at a meaningful location in line with structure, such as a pullback to support or a demand zone in an uptrend.

</details>

<details>
<summary>Entry ₹748.50, stop ₹716, target ₹812, risk budget ₹5,000. Compute R:R and quantity.</summary>

Risk = 748.50 − 716 = ₹32.50; reward = 812 − 748.50 = ₹63.50; R:R ≈ 1.95. Quantity = 5,000 / 32.50 = 153.8, rounded down to 153 shares.

</details>

<details>
<summary>What is a liquidity grab, and what research supports the mechanism behind it?</summary>

A quick move beyond an obvious high or low that triggers clustered stop orders and then reverses, often leaving a long wick. Osler's New York Fed research on currency markets found that stop-loss orders cluster at certain levels and that triggered stops create positive-feedback "price cascades", which supports the mechanism, though not the profitability of any specific setup.

</details>

<details>
<summary>What is a drop-base-rally zone and how is it usually drawn?</summary>

A demand zone where price fell, paused briefly (the base of one to a few small candles), and then rallied sharply. It is usually drawn around the base, from its low to the top of its bodies, on the idea that unfilled buy orders remain there. Untested ("fresh") zones are considered stronger.

</details>

<details>
<summary>Why is price action trading hard to evaluate, and how can you make it testable?</summary>

It is discretionary and subjective: swing points, zones and "good" signal bars are open to interpretation, and examples are often chosen in hindsight. Making it testable means writing precise rules (bar proportions, zone definitions, entry, stop, target) that can be coded or logged consistently, then backtesting and journaling them.

</details>

## Related

- [[chart-reading-workflow]]
- [[trends-and-trendlines]]
- [[candlestick-patterns]]
- [[support-and-resistance]]
- [[wyckoff-method]]
- [[stop-loss-placement]]
