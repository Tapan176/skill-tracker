---
title: "Candlestick patterns"
summary: "The common one-, two- and three-candle patterns (doji, hammer and hanging man, engulfing, harami, morning and evening star, inside bars), why context and confirmation matter more than the shape, and what testing says about their reliability."
parent: technical-analysis
order: 20
level: beginner
tags: [trading, technical-analysis, candlesticks, patterns]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/candlestick-bullish-reversal-patterns
  - https://ideas.repec.org:443/a/eee/jbfina/v30y2006i8p2303-2323.html
  - https://ideas.repec.org/a/bla/jecsur/v21y2007i4p786-826.html
  - https://www.nber.org/papers/w7613
---

## TL;DR

A **candlestick pattern** is a recognisable shape made by one to three candles that suggests buyers or sellers may be gaining control. The classics are the **doji** (indecision), **hammer** and **hanging man** (long lower wick), **engulfing** (a body that swallows the previous one), **harami** and **inside bar** (a small candle inside the previous one), and the three-candle **morning star** and **evening star**. A pattern means little on its own: it needs the right **context** (after a clear move, at a key level) and **confirmation** (the next candle follows through). Academic tests, such as Marshall, Young and Rose (2006) on US Dow Jones stocks, found that candlestick patterns alone did not create value after accounting for risk, so treat them as timing aids inside a bigger plan, not as signals.

## Explained simply

### The problem, before any jargon

A price chart summarises a lot of trading into a few shapes. Traders noticed long ago that certain shapes tend to show up when a fall is running out of steam or a rise is meeting sellers, and they gave those shapes names. The appeal is obvious: if one or two bars could warn you that a move is turning, you could time your entries better. The danger is just as obvious: shapes appear all the time by chance, and a beginner who buys every "bullish pattern" usually loses money. This topic teaches the common shapes and, more importantly, the rules that decide when a shape is worth anything.

### The picture to keep in your head

Each **candle** on a chart summarises one period (a day, an hour) with four prices: **open** (first trade), **high**, **low** and **close** (last trade). The thick **body** runs from open to close; it is green if the close is above the open and red if below. Thin **wicks** (or shadows) reach up to the high and down to the low.

Now imagine a tug of war between buyers and sellers, watched through a window that only shows one snapshot per period.

- A **doji** (open and close almost equal, tiny body) is a period where the rope moved both ways but ended where it started. Neither team won. After ten periods of one team winning easily, that tie is news.
- A **hammer** (small body near the top, a lower wick at least twice the body, little or no upper wick) is a period where sellers dragged the rope far down, but buyers pulled it all the way back. After a decline, buyers just showed real strength.
- A **hanging man** is the *same snapshot* after a rise. Now the story is "sellers pulled hard and nearly broke through". Same shape, different name, different meaning.
- An **engulfing** pattern is two periods where the second candle's body fully covers the first's body in the opposite colour: one team not only stopped the other but pulled further than the other managed in the whole previous period.
- A **morning star** is a three-period story after a decline: a long red candle (sellers winning), a small candle (sellers tired), then a long green candle closing well into the first one (buyers pull hard). The **evening star** is its mirror image after a rise.

Three words decide whether any of this matters:

- **Context**: what came before (a clear move up or down) and where the pattern sits, ideally at **support** (a price where buyers stepped in before) or **resistance** (where sellers did).
- **Confirmation**: a later candle that agrees, typically closing beyond the pattern's high (bullish) or low (bearish).
- **Invalidation**: the price that proves the pattern wrong, usually the opposite extreme of the pattern. That becomes your **stop**, the exit you set in advance.

### Step by step: grading a hammer and planning a trade

A hypothetical US stock has fallen 7% over a week and reached an old support area around $46.50. Today's candle: open $48.10, high $48.60, low $46.40, close $48.50.

1. **Measure the body.** 48.50 − 48.10 = **$0.40** (green, since close is above open).
2. **Measure the lower wick.** From the bottom of the body to the low: 48.10 − 46.40 = **$1.70**. That is 1.70 ÷ 0.40 = 4.25 times the body, comfortably over the 2x rule.
3. **Measure the upper wick.** 48.60 − 48.50 = **$0.10**. Small, as required.
4. **Check context.** After a decline, at support: the shape is a hammer, not a hanging man, and it is in a meaningful place.
5. **Wait for confirmation.** The rule: act only if a later candle closes above the hammer's high, $48.60. Two days later one closes at $49.70. Confirmed.
6. **Set entry and stop.** Entry just above the hammer high: **$48.70**. Stop just below the hammer low, the invalidation point: **$46.30**. Risk per share: 48.70 − 46.30 = **$2.40**.
7. **Check the reward.** The next resistance is about $53.50, so the potential reward is 53.50 − 48.70 = **$4.80**. Reward-to-risk is 4.80 ÷ 2.40 = **2.0**, which passes a common "at least 2" filter.
8. **Size the position.** Risking 1% of a $20,000 account is $200. $200 ÷ $2.40 per share ≈ **83 shares**.

| Step | Number |
| --- | --- |
| Body | $0.40 |
| Lower wick | $1.70 (4.25x body) |
| Entry / stop | $48.70 / $46.30 |
| Risk per share | $2.40 |
| Reward to $53.50 | $4.80 (2.0x risk) |
| Shares for $200 risk | 83 |

Compare a bearish case: a bearish engulfing at ₹2,000 resistance with a high of ₹2,012 and low of ₹1,958. Short below the low at ₹1,956, stop above the high at ₹2,014: risk ₹58. If support is at ₹1,880, reward is ₹76, only about 1.3 times the risk. Many traders would skip it, even though the pattern itself looks textbook.

### The families in one sentence each

- **Single-candle**: doji (indecision), hammer and hanging man (long lower wick), inverted hammer and shooting star (long upper wick), marubozu (a long body with almost no wicks, one side dominated).
- **Two-candle**: engulfing (strong takeover), **harami** (a small body inside the previous big body, fading momentum, weaker than engulfing), **inside bar** (the whole second candle, wicks included, inside the first: a pause before a possible breakout either way).
- **Three-candle**: morning and evening star; three white soldiers and three black crows (three strong candles in a row, momentum that is often stretched by the third).

### What testing says

When researchers turned these patterns into exact rules and tested them, the results were poor. A 2006 study of Dow Jones Industrial Average stocks from 1992 to 2002 found that candlestick strategies did not create value once risk was properly accounted for. Studies in other markets found small effects that varied by period and often disappeared after trading costs. So use a pattern as a *trigger* for an idea you already have from the trend and key levels, not as the idea itself.

### How to spot a pattern worth using

- It appears after a clear move, not in the middle of a sideways mess.
- It sits at a level that mattered before: support, resistance or a trendline.
- A following candle confirms it.
- It gives you a natural stop, and the next obstacle is at least about twice as far away as the stop.
- Several clues line up (for example a hammer, then a doji, then a bullish engulfing at the same support), rather than one candle alone.

## Core idea

### Vocabulary

Building on [[candlestick-charts]]:

- **Reversal pattern**: suggests the prior move may stop or turn. A **bullish reversal** appears after a decline; a **bearish reversal** appears after a rise.
- **Continuation pattern**: suggests the prior move will resume after a pause.
- **Context**: what came before (trend direction, distance travelled) and where the pattern sits (at [[support-and-resistance]], at a trendline, in the middle of nowhere).
- **Confirmation**: evidence after the pattern that the market agrees, typically the next candle closing beyond the pattern's high (bullish) or low (bearish), ideally on rising volume.
- **Invalidation**: the price that proves the pattern wrong, usually the other extreme of the pattern. This becomes the natural stop level.

### Single-candle patterns

| Pattern | Shape | Where it matters | Reading |
| --- | --- | --- | --- |
| **Doji** | Open ≈ close (body tiny relative to range) | After a strong move or at a level | Indecision; the prior side lost control for one period |
| **Dragonfly doji** | Doji with a long lower wick, no upper wick | After a decline | Sellers pushed down, buyers took it all back |
| **Gravestone doji** | Doji with a long upper wick, no lower wick | After a rise | Buyers pushed up, sellers took it all back |
| **Hammer** | Small body near the top, lower wick at least 2x the body, little or no upper wick | After a decline | Potential bullish reversal: lower prices were rejected |
| **Hanging man** | Same shape as a hammer | After a rise | Potential bearish warning: sellers appeared during the period |
| **Inverted hammer** | Small body near the bottom, long upper wick | After a decline | Weak bullish hint; needs strong confirmation |
| **Shooting star** | Same shape as inverted hammer | After a rise | Potential bearish reversal: higher prices were rejected |
| **Marubozu** | Long body, almost no wicks | Anywhere | One side dominated the whole period |

Notice that a hammer and a hanging man are the *same shape*. Only the context (after a fall versus after a rise) changes the name and meaning. That is the single most important idea on this page.

```chart
title: Single-candle patterns
caption: The highlighted candle is the pattern. Grey context bars show the trend it appears in, because the same shape means different things in different places.
panels:
  - title: Hammer
    caption: After a fall. Long lower wick, small body near the high.
    candles: [[110,111,106,107],[107.5,108,103.5,104],[104.5,105,100.5,101],[101,101.6,97,97.6],[97.4,98.6,91.5,98.2]]
    highlight: [4,4]
  - title: Inverted hammer
    caption: After a fall. Long upper wick, small body near the low.
    candles: [[110,111,106,107],[107.5,108,103.5,104],[104.5,105,100.5,101],[101,101.6,97,97.6],[97.2,103.4,96.8,98]]
    highlight: [4,4]
  - title: Shooting star
    caption: After a rise. Same shape as the inverted hammer, opposite meaning.
    candles: [[90,94,89.5,93.5],[93,97,92.5,96.5],[96,99.8,95.5,99.5],[99.5,103,99,102.6],[102.9,109,102.2,102.4]]
    highlight: [4,4]
  - title: Hanging man
    caption: After a rise. Same shape as the hammer, warns of weakness.
    candles: [[90,94,89.5,93.5],[93,97,92.5,96.5],[96,99.8,95.5,99.5],[99.5,103,99,102.6],[103,103.6,97,102.4]]
    highlight: [4,4]
  - title: Doji
    caption: Open equals close. Indecision; needs the next candle to mean anything.
    candles: [[96,99,95.5,98.5],[98.5,101,97.8,100.4],[100.4,101.5,99,99.6],[99.8,102.8,96.8,99.8],[99.6,100.8,98.6,100.4]]
    highlight: [3,3]
  - title: Dragonfly doji
    caption: Sellers pushed price down, buyers took it all back.
    candles: [[110,111,106,107],[107.5,108,103.5,104],[104.5,105,100.5,101],[101,101.6,97,97.6],[97.6,97.8,92,97.6]]
    highlight: [4,4]
  - title: Gravestone doji
    caption: Buyers pushed price up, sellers took it all back.
    candles: [[90,94,89.5,93.5],[93,97,92.5,96.5],[96,99.8,95.5,99.5],[99.5,103,99,102.6],[102.6,108.5,102.4,102.6]]
    highlight: [4,4]
  - title: Bullish marubozu
    caption: No wicks. Buyers controlled the whole session.
    candles: [[100,101.5,98,99],[99,100,97.5,98.4],[98.4,99.8,97.6,99.2],[98.8,105.5,98.8,105.5]]
    highlight: [3,3]
  - title: Spinning top
    caption: Small body, wicks both sides. Neither side won.
    candles: [[96,99,95.5,98.5],[98.5,101,97.8,100.4],[100.4,101.5,99,99.6],[99.6,102.6,96.8,100.4],[100.4,101.4,99.4,100.9]]
    highlight: [3,3]
```


### Two-candle patterns

| Pattern | Rule | Reading |
| --- | --- | --- |
| **Bullish engulfing** | After a decline: a red candle, then a green candle whose body fully covers (engulfs) the red body | Buyers overwhelmed the previous period's sellers |
| **Bearish engulfing** | After a rise: a green candle, then a red candle whose body engulfs the green body | Sellers overwhelmed the buyers |
| **Bullish harami** | After a decline: a long red candle, then a small green body contained within the red body | Selling momentum is fading (weaker signal than engulfing) |
| **Bearish harami** | After a rise: a long green candle, then a small red body inside it | Buying momentum fading |
| **Inside bar** | The second candle's high and low are both inside the first candle's high and low (wicks included) | Contraction and pause; traders watch for a breakout of the "mother bar" range in either direction |
| **Piercing line / dark cloud cover** | Second candle opens beyond the first's extreme and closes past the midpoint of the first body | Partial reversal, weaker than engulfing |

"Harami" is Japanese for pregnant: the big first candle "contains" the small one. Harami uses bodies; an inside bar uses the full range including wicks.

```chart
title: Two-candle patterns
caption: Each one compares the second candle with the first. Reversal patterns only count after a move they can reverse.
panels:
  - title: Bullish engulfing
    caption: Green body fully covers the prior red body.
    candles: [[108,108.5,104,104.5],[104.5,105,101,101.5],[101.6,102,98.6,99],[98.6,102.6,98,102.2]]
    highlight: [2,3]
  - title: Bearish engulfing
    caption: Red body fully covers the prior green body.
    candles: [[92,96,91.5,95.5],[95.5,99,95,98.5],[98.4,101.4,98,101],[101.4,102,97.4,97.8]]
    highlight: [2,3]
  - title: Piercing line
    caption: Opens below the low, closes above the midpoint of the red candle.
    candles: [[108,108.5,104,104.5],[104.5,105,101,101.5],[101.5,101.8,97,97.4],[96.4,100.4,96,99.9]]
    highlight: [2,3]
  - title: Dark cloud cover
    caption: Opens above the high, closes below the midpoint of the green candle.
    candles: [[92,96,91.5,95.5],[95.5,99,95,98.5],[98.5,103,98.2,102.6],[103.6,104,99.4,99.9]]
    highlight: [2,3]
  - title: Bullish harami
    caption: Small green body inside the prior big red body.
    candles: [[108,108.5,104,104.5],[104.5,105,101,101.5],[101.6,102,96.5,97],[98,99.8,97.6,99.4]]
    highlight: [2,3]
  - title: Bearish harami
    caption: Small red body inside the prior big green body.
    candles: [[92,96,91.5,95.5],[95.5,99,95,98.5],[98.4,103.5,98,103],[102,102.4,100,100.4]]
    highlight: [2,3]
  - title: Tweezer bottom
    caption: Two candles with the same low. A floor was defended twice.
    candles: [[108,108.5,104,104.5],[104.5,105,101,101.5],[101.5,102,97,97.6],[97.6,100.6,97,100.2]]
    highlight: [2,3]
  - title: Tweezer top
    caption: Two candles with the same high. A ceiling held twice.
    candles: [[92,96,91.5,95.5],[95.5,99,95,98.5],[98.5,103,98.2,102.4],[102.4,103,99.4,99.8]]
    highlight: [2,3]
```


### Three-candle patterns

- **Morning star** (bullish, after a decline): (1) a long red candle, (2) a small-bodied candle (often a doji) that may gap lower, showing selling is exhausting, (3) a long green candle that closes well into the body of candle 1, often beyond its midpoint.
- **Evening star** (bearish, after a rise): the mirror image: long green, small body, long red closing deep into candle 1.
- **Three white soldiers / three black crows**: three consecutive long candles in the same direction, each closing near its extreme. Strong momentum, but often stretched by the third candle.

```chart
title: Three-candle patterns
caption: A trend candle, a pause, then a strong candle the other way (stars), or three strong candles in a row (soldiers and crows).
columns: 2
panels:
  - title: Morning star
    caption: Big red, small gapped-down star, big green closing past the red midpoint.
    candles: [[110,110.5,106.5,107],[107,107.5,104,104.6],[104.8,105,99.6,100],[99,99.6,97.6,98.8],[99.4,104.4,99,104]]
    highlight: [2,4]
  - title: Evening star
    caption: Big green, small gapped-up star, big red closing past the green midpoint.
    candles: [[90,93.5,89.5,93],[93,96,92.5,95.4],[95.2,100.4,95,100],[101,102.4,100.4,101.2],[100.6,101,95.6,96]]
    highlight: [2,4]
  - title: Three white soldiers
    caption: Three long green candles, each closing near its high.
    candles: [[100,100.5,97,97.5],[97.5,98,95.5,96],[96.2,99.2,96,99],[98.8,102.2,98.6,102],[101.8,105.4,101.6,105.2]]
    highlight: [2,4]
  - title: Three black crows
    caption: Three long red candles, each closing near its low.
    candles: [[96,99.5,95.5,99],[99,101,98.5,100.6],[100.4,100.6,97.4,97.6],[97.8,98,94.4,94.6],[94.8,95,91.2,91.4]]
    highlight: [2,4]
```


### How to use a pattern: context, confirmation, invalidation

```mermaid
flowchart TD
  A["Pattern appears"] --> B{"After a clear move?"}
  B -- No --> X["Ignore"]
  B -- Yes --> C{"At a key level? (support, resistance, trendline)"}
  C -- No --> W["Low quality: watch only"]
  C -- Yes --> D{"Next candle confirms?"}
  D -- No --> X
  D -- Yes --> E["Plan: entry beyond pattern, stop beyond the other extreme"]
  E --> F{"Reward at least 2x risk?"}
  F -- No --> X
  F -- Yes --> G["Size the trade and take it"]
```

A pattern only becomes a trade when it gives you a clear stop and enough room to the next obstacle (see [[risk-reward-and-expectancy]]).

### What the evidence says

- **Marshall, Young and Rose (2006, *Journal of Banking & Finance*)** tested candlestick strategies on Dow Jones Industrial Average stocks (1992 to 2002) and concluded they did not create value for investors once risk and returns were properly assessed with bootstrap tests.
- Studies on other markets (Asian stock markets, for example) have found occasional, small effects for some patterns, but results vary by market and period, and often disappear after transaction costs.
- **Park and Irwin (2007)** warn that many positive TA studies suffer from **data snooping**: test enough patterns and some look profitable by chance.

Practical conclusion: candlestick patterns are best used as a *trigger* for an idea you already have from trend and levels, not as an idea generator on their own.

> **Note:** Most published "success rates" for candlestick patterns online come from unstated data, unstated rules and no costs. Treat any number you can't reproduce as marketing.

## Example

### Worked numbers: grading a hammer and planning around it

Hypothetical US stock after a 7% decline over a week, near a prior support area around $46.50:

- Hammer candle: open $48.10, high $48.60, low $46.40, close $48.50.
- Body = 48.50 − 48.10 = **$0.40**
- Lower wick = 48.10 − 46.40 = **$1.70**, which is 4.25x the body (rule: at least 2x)
- Upper wick = 48.60 − 48.50 = **$0.10**, small (rule: little or no upper wick)

Confirmation rule: only act if a later candle closes above the hammer's high ($48.60).

- Entry: $48.70 (just above the hammer high, after confirmation)
- Stop: $46.30 (just below the hammer low, the invalidation point)
- Risk per share = 48.70 − 46.30 = **$2.40**
- Next resistance (a previous swing low that became resistance): $53.50, so reward = 53.50 − 48.70 = **$4.80**
- Reward-to-risk = 4.80 / 2.40 = **2.0**

If you risk 1% of a $20,000 account = $200, quantity = 200 / 2.40 ≈ **83 shares** (see [[position-sizing]]).

The same exercise for an Indian stock: a bearish engulfing at a ₹2,000 resistance after a rally, engulfing candle high ₹2,012, low ₹1,958. Short entry at ₹1,956 (just below the low), stop at ₹2,014 (just above the high): risk = 2,014 − 1,956 = **₹58** per share. If the nearest support is ₹1,880, reward = 1,956 − 1,880 = **₹76**, so reward-to-risk = 76 / 58 ≈ **1.3**, which many traders would skip.

### Python: rule-based pattern detection

Writing exact rules forces you to define what you mean, and lets you test patterns instead of trusting your eye.

```python
import pandas as pd

# Hypothetical daily candles for a US stock (USD): a decline, then a possible reversal
df = pd.DataFrame({
    "open":  [52.00, 51.20, 50.10, 49.40, 48.10, 48.50, 48.00],
    "high":  [52.30, 51.40, 50.30, 49.50, 48.60, 48.70, 49.90],
    "low":   [51.00, 50.00, 49.20, 48.00, 46.40, 48.10, 47.90],
    "close": [51.20, 50.10, 49.40, 48.20, 48.50, 48.45, 49.70],
}, index=pd.date_range("2026-11-16", periods=7, freq="B"))

o, h, l, c = df["open"], df["high"], df["low"], df["close"]
body = (c - o).abs()
rng = h - l
upper = h - pd.concat([o, c], axis=1).max(axis=1)
lower = pd.concat([o, c], axis=1).min(axis=1) - l

# Context filter: was yesterday's close below the close 4 bars ago? (crude "downtrend")
downtrend = c.shift(1) < c.shift(4)

df["doji"] = body <= 0.1 * rng                               # tiny body vs range
df["hammer"] = (lower >= 2 * body) & (upper <= 0.5 * body) \
               & ~df["doji"] & downtrend                      # long lower wick, tiny upper wick, after a decline
df["bull_engulf"] = (c.shift(1) < o.shift(1)) & (c > o) \
                    & (o <= c.shift(1)) & (c >= o.shift(1)) & downtrend  # green body covers prior red body

print(df[["open", "high", "low", "close", "doji", "hammer", "bull_engulf"]])
```

Expected output (pandas 3.0):

```text
            open  high   low  close   doji  hammer  bull_engulf
2026-11-16  52.0  52.3  51.0  51.20  False   False        False
2026-11-17  51.2  51.4  50.0  50.10  False   False        False
2026-11-18  50.1  50.3  49.2  49.40  False   False        False
2026-11-19  49.4  49.5  48.0  48.20  False   False        False
2026-11-20  48.1  48.6  46.4  48.50  False    True        False
2026-11-23  48.5  48.7  48.1  48.45   True   False        False
2026-11-24  48.0  49.9  47.9  49.70  False   False         True
```

Reading it: 20 November is the hammer from the worked example. 23 November is a doji (body 0.05 vs range 0.60), a pause. 24 November is a bullish engulfing (green body 48.00 to 49.70 covers the red body 48.50 to 48.45) and also confirms the hammer by closing above $48.60. Three small bullish clues in a row at support is a stronger story than any one of them.

The thresholds (0.1, 2, 0.5) are choices, not laws. Change them and the signals change, which is exactly why published pattern statistics rarely agree. To test properly, run rules like these over years of data and measure forward returns with costs, as in [[backtesting]].

## Pitfalls

- **Ignoring context.** A hammer in the middle of a sideways range means almost nothing. Require a prior move and a meaningful location.
- **Acting before the candle closes.** A hammer is not a hammer until the period ends. Intraday, the shape can change completely.
- **No confirmation.** Many reversal patterns fail immediately. Waiting for the next candle to close beyond the pattern costs some price but filters many failures.
- **Pattern hunting on tiny timeframes.** On 1-minute charts, random noise produces "patterns" constantly, and costs are large relative to moves. Patterns on daily and weekly charts reflect more participants.
- **Memorising dozens of exotic patterns.** There are 100+ named patterns. A handful (engulfing, hammer/shooting star, doji, inside bar, star patterns) covers nearly every idea; the rest add names, not edge.
- **Stops too tight.** Putting the stop exactly at the pattern low invites being stopped by normal noise. Add a buffer, for example a fraction of [[volatility-indicators|ATR]].
- **Believing unverified success rates.** Test your exact rules on your market and timeframe.

## Revision questions

<details>
<summary>A hammer and a hanging man look identical. What distinguishes them?</summary>

Context. A hammer appears after a decline and hints at a bullish reversal; a hanging man appears after a rise and warns of possible weakness. The shape (small body near the top, long lower wick) is the same.

</details>

<details>
<summary>What is the difference between a bullish harami and an inside bar?</summary>

A harami compares bodies: a small body sits inside the previous long red body. An inside bar compares full ranges: the second candle's high and low (including wicks) are inside the first candle's high and low. Both signal contraction and pause.

</details>

<details>
<summary>Describe a morning star pattern.</summary>

Three candles after a decline: a long red candle, then a small-bodied candle (often a doji) showing selling exhaustion, then a long green candle that closes well into the first candle's body, often past its midpoint. It is a bullish reversal pattern.

</details>

<details>
<summary>What does "confirmation" mean for a bullish candlestick pattern, and why use it?</summary>

A subsequent candle closing above the pattern's high (ideally with good volume). It filters out patterns that fail immediately, at the cost of a slightly worse entry price.

</details>

<details>
<summary>What did Marshall, Young and Rose (2006) find about candlestick strategies?</summary>

Testing candlestick strategies on Dow Jones Industrial Average stocks from 1992 to 2002, they found the strategies did not create value for investors once tested properly with bootstrap methods. Patterns alone are not a reliable edge.

</details>

<details>
<summary>Entry $48.70, stop $46.30, target $53.50. What is the reward-to-risk ratio, and how many shares if you risk $200?</summary>

Risk = $2.40, reward = $4.80, so reward-to-risk = 2.0. Shares = 200 / 2.40 ≈ 83.

</details>

## Related

- [[candlestick-charts]]
- [[support-and-resistance]]
- [[chart-patterns]]
- [[volume-analysis]]
- [[risk-reward-and-expectancy]]
- [[backtesting-pitfalls]]
