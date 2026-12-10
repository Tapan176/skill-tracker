---
title: "Support and resistance"
summary: "Price areas where buying or selling has repeatedly shown up: how to find levels and zones, why broken support becomes resistance, round numbers, telling breakouts from fakeouts, and how classic pivot points are calculated."
parent: technical-analysis
order: 30
level: beginner
tags: [trading, technical-analysis, support-resistance, pivot-points]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/support-and-resistance
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/pivot-points
  - https://www.fidelity.com/learning-center/trading-investing/technical-analysis/support-and-resistance
  - https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/pivot-points-resistance-support
  - https://www.aaii.com/journal/article/support-and-resistance-levels
---

## TL;DR

**Support** is a price area where falling prices have tended to stop because buyers step in; **resistance** is an area where rising prices have tended to stall because sellers appear. They are **zones**, not exact lines. When a level breaks decisively, it often flips role: old resistance becomes new support and vice versa (**role reversal**). Traders use levels to place entries, stops and targets, and to judge whether a move has room to run. Many breakouts fail (**fakeouts**), so require a close beyond the zone, and plan what you'll do if price comes back inside. **Pivot points** are a formula-based alternative that turns yesterday's high, low and close into today's reference levels.

## Explained simply

### The problem, before any jargon

A price chart looks like random wiggles, but if you stare at a few months of it you notice something odd: price keeps turning around near the same prices. It falls to roughly ₹1,000 and bounces, again and again. It climbs to roughly ₹1,200 and stalls, again and again. If you buy or sell without knowing where those turning areas are, you end up buying just under a ceiling that has stopped every rally, or selling in panic just above a floor where buyers have always appeared.

This topic gives names to those turning areas, explains why they form, and shows how traders use them to decide where to enter, where to exit, and where to admit they were wrong.

### The picture to keep in your head

Picture a ball bouncing in a room.

- The **floor** is **support**: a price area below the current price where falling prices have tended to stop, because buyers step in.
- The **ceiling** is **resistance**: a price area above the current price where rising prices have tended to stall, because sellers appear.
- The floor and ceiling are not thin lines. They are thick boards, so think of them as **zones** (for example ₹985 to ₹1,000), because each bounce stops at a slightly different price.
- Each time the ball comes back to a board, that is a **test** of the level.
- If the ball smashes through the ceiling and keeps going, that is a **breakout**. A real breakout means price *closes* beyond the zone, not just touches it.
- If the ball pokes through a crack and drops straight back into the room, that is a **fakeout** (false breakout). Anyone who ran through the gap early is trapped on the wrong side.
- After a breakout, the broken ceiling becomes the floor of the room above. The ball lands on it and bounces. That switch is **role reversal**, and the moment price comes back to check the old level is the **retest**.

Where the analogy breaks: a real ceiling is solid. A price level is only a crowd of people with orders and memories, so it can wear thin as those orders get used up, and it can vanish if the crowd changes its mind.

### Why the crowd gathers at the same prices

- **Breakeven sellers.** Imagine you bought a phone for ₹30,000, watched its resale price drop to ₹22,000, and felt bad about it. When it climbs back to ₹30,000, you sell, relieved to get your money back. Thousands of people in that situation create resistance at their purchase price.
- **Regret buyers.** If price pushes through and keeps rising, those same sellers regret it and want back in on any dip to ₹30,000. That creates the new support.
- **Big unfilled orders.** A fund that bought heavily at ₹1,000 and wants more will place buy orders there again.
- **Everyone sees the same chart.** An obvious high or low attracts orders, including stop orders placed just beyond it.
- **Round numbers.** People like round prices (Nifty 25,000, a $100 stock), so orders cluster there.

### Step by step: one stock, one ceiling

Take a hypothetical stock with a ceiling in the zone $98.50 to $100.00. It has turned down there three times in two months, and $100 is also a round number. Its **ATR** (Average True Range, the typical daily price swing) is $2.00.

1. **Set a breakout rule before anything happens.** A breakout needs a daily close above $100.00 plus half an ATR: 100.00 + 0.5 × 2.00 = **$101.00**.
2. **Watch the days unfold.**

| Day | What happened | Close | Verdict |
| --- | --- | --- | --- |
| A | Spikes to $101.80 intraday | $99.60 | Fakeout: closed back inside the zone |
| B | Rallies on 1.8x average volume | $101.70 | Breakout: close above $101.00 |
| C, D | Pulls back toward the old ceiling | about $100.60 | Retest: is the ceiling now a floor? |

3. **Plan the entry on the retest.** Buy around $100.60 if a bullish candle shows buyers defending the old ceiling.
4. **Place the stop below the zone, with a buffer.** $98.50 − 0.5 × 2.00 = **$97.50**. If price gets there, role reversal has failed.
5. **Measure the risk.** 100.60 − 97.50 = **$3.10** per share.
6. **Find the target and compare.** The next ceiling is the 52-week high at $109.00. Reward = 109.00 − 100.60 = **$8.40**. Reward divided by risk = 8.40 / 3.10 ≈ **2.7**, so you stand to make about 2.7 times what you risk.

Notice that the level did three jobs: it told you when to act (the breakout close), where to get in (the retest), and where you were wrong (below the zone).

### Not all floors are equally strong

A level is more trustworthy when it is visible on a daily or weekly chart rather than only a 5-minute one, when price turned sharply and on heavy volume there, when it is recent, and when several kinds of level agree at the same price (an old high, a round number and a moving average together, called **confluence**). Two or three clean tests are a good sign. Many tests can mean the waiting orders are being used up, so the board is wearing thin.

### Pivot points: levels from a formula

Some traders skip chart-reading and calculate levels from yesterday's high (H), low (L) and close (C). The **pivot** is their average, and the other levels are built around it. With a hypothetical Nifty 50 day of H = 24,350, L = 24,050, C = 24,290:

1. P = (24,350 + 24,050 + 24,290) / 3 = 72,690 / 3 = **24,230**
2. R1 (first resistance) = 2 × 24,230 − 24,050 = **24,410**
3. S1 (first support) = 2 × 24,230 − 24,350 = **24,110**

If the index trades above 24,230, pivot users treat the day as leaning bullish and watch 24,410 as the first upside reference. Pivots work, when they do, mainly because many people watch the same numbers.

### How you will use this

- Before entering a trade, mark the nearest support below and resistance above. If the ceiling is just overhead, there may be little room to profit.
- Wait for a candle close beyond a zone, not just a wick, before calling a breakout.
- Put stops beyond the zone plus a buffer, not exactly at the obvious line where everyone else's stops sit.
- Decide in advance: if price closes back inside the zone, the breakout failed and you exit.
- Keep only a few obvious levels. If you draw 15 lines, price is always "at a level" and the lines tell you nothing.

## Core idea

### Why levels exist

Levels are footprints of memory and orders:

- **Unfilled orders**: large buyers who bought at ₹1,000 and want more will place limit orders there again.
- **Regret and breakeven**: people who bought at ₹1,200 and watched it fall will sell when price returns to ₹1,200 to "get out at breakeven", creating resistance.
- **Anchoring**: everyone sees the same obvious high or low, so orders cluster there (including stop orders just beyond it).
- **Round numbers**: humans prefer round prices (Nifty 25,000, a $100 stock, Bitcoin $100,000), so orders and options strikes cluster there.

### Key terms

| Term | Meaning |
| --- | --- |
| **Support** | Price area below the current price where demand has absorbed selling before |
| **Resistance** | Price area above the current price where supply has capped rallies before |
| **Swing high / swing low** | A local peak or trough: a high (low) with lower highs (higher lows) on both sides |
| **Zone** | A band (for example ₹985 to ₹1,000) rather than one number, because reactions are never exact |
| **Test** | Price returning to a level. More tests make a level visible but can also wear it down as orders get filled |
| **Breakout** | Price closing decisively beyond a level, ideally with higher volume |
| **Fakeout (false breakout)** | Price pokes beyond a level and quickly returns inside, trapping breakout traders |
| **Role reversal (polarity)** | A broken resistance later acts as support (or broken support as resistance) |
| **Retest** | The pullback to the broken level after a breakout, where role reversal is tested |
| **Pivot points** | Levels calculated from the previous period's high, low and close |

```chart
title: Support and resistance zones
caption: Price turned down near 110 and up near 100 several times. Levels are zones, not exact lines, because each touch stops at a slightly different price.
path: [[0,104],[5,110],[10,100.5],[16,109.6],[22,100.3],[28,110],[33,101],[40,106]]
bars: 45
noise: 0.03
zones:
  - { from: 109.2, to: 110.8, label: Resistance zone, kind: resistance }
  - { from: 99.4, to: 101, label: Support zone, kind: support }
```


### Kinds of levels

1. **Horizontal (static) levels** from prior swing highs and lows, gaps, and all-time or 52-week highs and lows.
2. **Round numbers**, especially big ones (Nifty 24,000 / 25,000; S&P 500 6,000; stocks at $50, $100).
3. **Dynamic levels** that move with time: trendlines (see [[trends-and-trendlines]]) and moving averages (see [[moving-averages]]).
4. **Volume-based levels**: prices where a lot of volume traded, such as **VWAP** or high-volume nodes on a **volume profile** (see [[volume-analysis]]).
5. **Calculated levels**: pivot points, previous day's high/low/close, opening range.

### What makes a level "strong"

| Factor | Stronger level | Weaker level |
| --- | --- | --- |
| Timeframe | Visible on weekly or daily charts | Only on a 5-minute chart |
| Reaction | Price reversed sharply and far from it | Price drifted slightly |
| Volume | Heavy volume at the turn | Thin volume |
| Recency | Recent | Years ago, with much trading since |
| Confluence | Several kinds of level agree (round number + old high + moving average) | Stand-alone |
| Number of tests | 2 to 3 clean tests | Many tests (orders being used up) or only one |

### Role reversal

```mermaid
stateDiagram-v2
  [*] --> Resistance: price fails at level
  Resistance --> Breakout: close above zone
  Breakout --> Retest: pullback to old resistance
  Retest --> Support: buyers defend, price rises
  Retest --> Fakeout: close back below zone
  Fakeout --> Resistance: level still caps price
  Support --> [*]
```

Why it happens: traders who sold short at resistance are now losing and buy back near the level; traders who missed the breakout buy the pullback; and people who sold too early want back in. All of them create demand at the old ceiling.

```chart
title: Role reversal
caption: Resistance at 100 held twice. After the breakout, the same price acted as support on the retest.
path: [[0,92],[6,100],[10,95],[16,100],[20,96],[27,106],[33,100.6],[38,108],[45,112]]
bars: 46
noise: 0.025
levels:
  - { price: 100, to: 24, kind: resistance, label: Resistance }
  - { price: 100, from: 24, kind: support, label: New support }
marks: [{ at: 33, text: Retest, pos: below, kind: support }]
```


### Breakouts versus fakeouts

There is no rule that cleanly separates them in real time, but these filters help:

- **Close, not touch**: require a candle *close* beyond the zone on your timeframe, not just a wick.
- **Distance buffer**: require the close to be some distance beyond, for example 0.5x the **Average True Range (ATR)** (see [[volatility-indicators]]).
- **Volume**: breakouts on volume well above average are more credible.
- **Context**: breakouts in the direction of the higher-timeframe trend succeed more often than counter-trend ones.
- **Tight consolidation before**: a breakout from a tight range (price compressing just below resistance) is generally more convincing than one from a wide, sloppy range.
- **Plan for failure**: decide in advance that if price closes back inside the zone, the breakout has failed and you exit.

Fakeouts are themselves a tradable idea for some traders ("failed breakout, trade the other way"), because trapped traders' stops add fuel.

```chart
title: A fakeout
caption: Price pokes above resistance, traps breakout buyers, then closes back inside the range and falls. Waiting for a close (or a retest) filters many of these.
path: [[0,100],[6,109],[11,102],[17,109.5],[22,103],[28,109],[31,112.5],[33,108],[42,97]]
bars: 43
noise: 0.025
levels: [{ price: 110, kind: resistance, label: Resistance }]
marks: [{ at: 31, text: Fakeout, pos: above, kind: bear }]
```


### Pivot points (classic / floor-trader formula)

Pivot points were popularised by floor traders, who computed them each morning from the previous day's high (H), low (L) and close (C):

- **Pivot (P)** = (H + L + C) / 3
- **R1** = 2P − L
- **S1** = 2P − H
- **R2** = P + (H − L)
- **S2** = P − (H − L)
- **R3** = H + 2(P − L), **S3** = L − 2(H − P)

Day traders use daily pivots; swing traders sometimes use weekly or monthly pivots calculated from the previous week or month. Other variants exist (Fibonacci, Woodie, Camarilla, DeMark), and platforms label them differently, so check which formula your chart uses. Pivots are popular partly because so many people watch them, which can make them self-fulfilling on liquid index futures and forex; there is no deeper reason they should work.

## Example

### Worked numbers: classic pivots for Nifty 50

Hypothetical previous-day Nifty 50 candle: H = 24,350, L = 24,050, C = 24,290.

- P = (24,350 + 24,050 + 24,290) / 3 = 72,690 / 3 = **24,230**
- R1 = 2 × 24,230 − 24,050 = 48,460 − 24,050 = **24,410**
- S1 = 48,460 − 24,350 = **24,110**
- Range H − L = 300, so R2 = 24,230 + 300 = **24,530** and S2 = 24,230 − 300 = **23,930**

If the index opens at 24,280 (above P), intraday traders who use pivots would view the day as having a bullish bias while above 24,230, watch 24,410 as the first upside reference, and treat a sustained move below 24,230 as weakening the bias. Note also the round number 24,500 sits between R1 and R2: a confluence zone around 24,500 to 24,530 is more interesting than either number alone.

### Worked numbers: a breakout and retest on a US stock

Hypothetical stock with resistance in a zone $98.50 to $100.00 (tested three times over two months; $100 is also a round number). ATR(14) = $2.00.

- Breakout rule: daily close above $100.00 + 0.5 × ATR = **$101.00**. A day that spikes to $101.80 but closes at $99.60 is a fakeout, not a breakout.
- Day 1: close $101.70 on 1.8x average volume: breakout confirmed.
- Retest plan: buy if price pulls back into $100.00 to $101.00 and shows a bullish candle (see [[candlestick-patterns]]).
- Stop: below the zone with a buffer: $98.50 − 0.5 × 2.00 = **$97.50**.
- Entry on retest $100.60. Risk = 100.60 − 97.50 = **$3.10** per share.
- If the next resistance is the 52-week high at $109.00, reward = 109.00 − 100.60 = **$8.40**, so reward-to-risk = 8.40 / 3.10 ≈ **2.7**.

### Python: pivots and swing levels

```python
import pandas as pd

def classic_pivots(high, low, close):
    p = (high + low + close) / 3
    return {
        "R2": p + (high - low),
        "R1": 2 * p - low,
        "P":  p,
        "S1": 2 * p - high,
        "S2": p - (high - low),
    }

# Yesterday's hypothetical Nifty 50 daily candle
levels = classic_pivots(high=24350, low=24050, close=24290)
for name, value in levels.items():
    print(f"{name}: {value:,.2f}")

# Finding swing highs/lows: a bar whose high (low) is the highest (lowest) of the 2 bars on each side
closes = [100, 104, 108, 105, 101, 99, 103, 107, 109, 106, 102, 100, 104, 108.5, 111]
highs  = [x + 1 for x in closes]
lows   = [x - 1 for x in closes]
df = pd.DataFrame({"high": highs, "low": lows})
w = 5  # window = 2 bars left + the bar + 2 bars right
df["swing_high"] = df["high"] == df["high"].rolling(w, center=True).max()
df["swing_low"] = df["low"] == df["low"].rolling(w, center=True).min()
print("Swing highs at:", df.loc[df["swing_high"], "high"].tolist())
print("Swing lows at: ", df.loc[df["swing_low"], "low"].tolist())
```

Expected output:

```text
R2: 24,530.00
R1: 24,410.00
P: 24,230.00
S1: 24,110.00
S2: 23,930.00
Swing highs at: [109.0, 110.0]
Swing lows at:  [98.0, 99.0]
```

The swing highs at 109 and 110 form a resistance **zone** of about $109 to $110, not a single line, and the swing lows at 98 and 99 form a support zone. The last bar (high 112) has broken above the resistance zone; whether that is a breakout or a fakeout depends on the close and what follows.

> **Note:** `rolling(w, center=True)` looks two bars into the future. That is fine for drawing levels on a historical chart, but in a backtest a swing point is only *known* two bars after it happens. Using it earlier is **look-ahead bias** (see [[backtesting-pitfalls]]).

## Pitfalls

- **Drawing lines instead of zones.** Expecting price to reverse at exactly ₹1,000.00 leads to stops placed exactly where everyone else's are. Think in bands and add buffers.
- **Too many levels.** If you draw 15 lines, price is always "at a level". Keep the few most obvious ones from higher timeframes.
- **Stops just beyond obvious levels.** Clusters of stops just below support are targets for quick sweeps. Use a volatility buffer, and accept that sometimes you'll still be swept.
- **Treating touches as breakouts.** Intraday spikes through a level often reverse. Use candle closes on your chosen timeframe.
- **Buying support in a strong downtrend.** In a downtrend, support levels break more often than they hold. Trade levels in the direction of the bigger trend (see [[trends-and-trendlines]]).
- **Assuming pivots are magic.** Pivot levels work, when they do, because many traders watch them. Without other confluence they are just arithmetic.
- **Look-ahead in code.** Swing points and "levels" found with centred windows use future data. Shift them before using them in a backtest.

## Revision questions

<details>
<summary>What is role reversal in support and resistance?</summary>

When a level breaks decisively, it often switches roles: former resistance acts as support on a pullback, and former support acts as resistance on a rally. It happens because trapped traders, late buyers and early sellers all react at the old level.

</details>

<details>
<summary>Why should support and resistance be treated as zones rather than lines?</summary>

Orders are spread around a level, different traders draw lines from wicks or closes, and reactions are never exact. A zone with a buffer avoids being fooled by small overshoots and avoids placing stops exactly where everyone else does.

</details>

<details>
<summary>Calculate the classic pivot, R1 and S1 for H = 520, L = 500, C = 515.</summary>

P = (520 + 500 + 515) / 3 = 1,535 / 3 ≈ 511.67. R1 = 2P − L ≈ 1,023.33 − 500 = 523.33. S1 = 2P − H ≈ 1,023.33 − 520 = 503.33.

</details>

<details>
<summary>Name three ways to reduce the chance of acting on a fakeout.</summary>

Require a candle close beyond the zone (not just a wick); require the close to clear the zone by a buffer such as 0.5x ATR; look for above-average volume and alignment with the higher-timeframe trend. Also predefine an exit if price closes back inside the zone.

</details>

<details>
<summary>Which factors make a support level stronger?</summary>

Being visible on higher timeframes, sharp reactions with heavy volume, recency, confluence with other levels (round numbers, moving averages, old highs), and a few clean tests rather than many.

</details>

## Related

- [[trends-and-trendlines]]
- [[candlestick-patterns]]
- [[chart-patterns]]
- [[volume-analysis]]
- [[stop-loss-placement]]
- [[day-trading]]
