---
title: "Chart-reading workflow"
summary: "A repeatable, step-by-step routine for reading any chart: higher-timeframe context, market structure, key levels, volume, indicators last, then written if/then scenarios with invalidation. Includes an annotated worked example and a pandas helper."
parent: technical-analysis
order: 105
level: beginner
tags: [trading, technical-analysis, chart-reading, workflow, routine]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/overview/technical-analysis
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/support-and-resistance
  - https://www.schwab.com/learn/story/use-support-and-resistance-to-read-stock-charts
  - https://www.nber.org/papers/w7613
---

## TL;DR

Most beginners read charts back to front: they see an indicator signal first and then hunt for reasons to agree with it. A **chart-reading workflow** fixes the order: **(1) context** on a higher timeframe, **(2) structure** (trend or range), **(3) key levels**, **(4) volume**, **(5) indicators last**, and finally **(6) scenarios**: written "if price does X, then I do Y, and I am wrong at Z" plans. The same six questions work on a Nifty stock, the S&P 500, a currency pair or a crypto chart. The output is not a prediction; it is a short plan that tells you what would make you act, what would make you stand aside, and where your idea is invalidated.

## Explained simply

### The problem, before any jargon

A price chart is crowded. There are bars or candles, lines you can draw, dozens of indicators to switch on, and several timeframes to look at. Faced with all that, most beginners start with whatever catches the eye, usually an indicator flashing "buy", and then look for reasons to agree with it. Their mind is made up before the reading starts.

That habit has a name: **confirmation bias**, the tendency to notice evidence that supports what you already believe and skip evidence that does not. Charts make it worse because they contain enough shapes to "prove" almost anything.

A **chart-reading workflow** is a fixed order of questions you answer every time, from the slow and important to the fast and noisy. Each step can stop the trade before you reach the exciting part. The result is not a prediction of where price will go. It is a short written plan: what would make you act, what would make you stand aside, and what would prove you wrong.

### The picture to keep in your head

Think of a careful doctor seeing a patient. They do not order a fancy scan first because the machine is interesting. They follow a routine:

1. **History first: context.** The bigger picture around this one chart: the trend on a **higher timeframe** (each candle covering a longer period, such as a week instead of a day), the broad market index (Nifty 50, S&P 500), and scheduled **events** such as company results or central-bank meetings.
2. **Visible symptoms: structure.** The pattern of turning points. A **swing high** is a peak with lower prices on both sides; a **swing low** is a dip. Higher highs and higher lows mean an **uptrend**; lower highs and lower lows a **downtrend**; overlapping swings a **range**. "No clear structure" is a valid answer and means no trade.
3. **Known danger thresholds: key levels.** Prices where the market reacted before, like a previous swing high (**resistance**, where sellers appeared) or a previous low (**support**, where buyers appeared). Treat them as **zones**, a few rupees wide, not exact ticks.
4. **How strongly the symptoms show: volume.** The number of shares traded. Moves on high volume show real participation; quiet pullbacks suggest nobody is rushing to sell.
5. **Specialised tests last: indicators.** Calculations from price, such as **ATR** (average true range, roughly how far price moves in a typical day) or moving averages. They answer narrow questions; they do not overrule steps 1 to 4.
6. **The treatment plan: scenarios.** Short "if price does X, I do Y, and I am wrong at Z" statements. The "wrong at Z" price is the **invalidation**, and it becomes the stop-loss.

The doctor does not know what tomorrow brings either. What the routine gives them is a calm, quick decision when something happens, and a clear rule for "this plan was wrong".

### Step by step: a hypothetical stock at ₹495

All numbers are made up for teaching. You swing trade from the daily chart, holding for days, not weeks.

1. **Context.** The weekly chart shows higher highs and higher lows. The Nifty is also rising. Results are due in 10 days, after your usual holding period. **Bias: long or flat, no shorts.**
2. **Structure.** Recent daily swings: low ₹460, high ₹520, then a pullback whose low is ₹488. Since ₹488 is above ₹460, the lows are still rising. **The level that must hold is ₹488.**
3. **Key levels.** Resistance zone ₹518 to ₹520 (the swing high). Support zone ₹486 to ₹490 (the pullback low). From ₹495 there is ₹25 of room up to ₹520, and only ₹7 down to ₹488.
4. **Volume.** The rally to ₹520 came on rising volume; the pullback came on falling volume. That supports the uptrend story, without proving it.
5. **Indicators.** ATR is about ₹12, so a normal day moves about ₹12. Use it to set the stop a little below the must-hold level: 488 - 0.5 × 12 = **₹482**.
6. **Scenarios.** The first target is the swing high, ₹520. **Reward-to-risk** compares what you could gain (target minus entry) with what you could lose (entry minus stop).

| Scenario | Entry | Risk (entry - 482) | Reward (520 - entry) | Reward : risk |
| --- | --- | --- | --- | --- |
| A: buy a breakout above ₹500 | ₹501 | ₹19 | ₹19 | 1.0 |
| B: buy a dip into the ₹486 to ₹490 zone that holds | ₹490 | ₹8 | ₹30 | 3.75 |
| C: daily close below ₹488 | none | | | structure broken, stand aside |

**Decision.** A risks as much as it can make, so skip it. B is worth taking *if* price gets there. The written plan: "Alert at ₹491. If price dips into ₹486 to ₹490 and closes back above ₹490, consider a long, stop ₹482, target ₹520. If it closes below ₹488, stand aside and re-read." Then you set the alert and stop watching the screen.

Notice what happened: the most exciting option (the breakout) was rejected by plain arithmetic, and the plan was written before price moved.

### Why the order matters

Each step narrows what the next one is allowed to say. Context sets the direction you will consider. Structure decides whether there is anything to trade at all. Levels decide *where* a trade makes sense, and how much room it has. Volume and indicators come late because they are the noisiest; when they disagree with the earlier steps, that is a reason to trade smaller or wait, not to flip your view. Reading from big to small also keeps moves in proportion: a ₹20 drop that looks dramatic on a 5-minute chart may be invisible on the weekly.

### What the workflow does not do

It does not make you right more often by magic. Research on chart patterns (for example Lo, Mamaysky and Wang, 2000) found they carry a little information, but not a reliable profit after costs. The workflow's value is consistency: it removes avoidable mistakes such as buying straight into resistance, trading the day before results, or setting a stop closer than a normal day's move.

### How you will use this

- Before every trade, answer the six questions in order, in writing, on a one-page checklist.
- Stop at the first veto: unclear structure, an event inside your holding period, or no room to the next level.
- Always compute reward-to-risk before entering; skip ideas well below about 1.5 to 2.
- Use ATR to keep stops beyond normal daily noise.
- Treat "no trade" as a normal, frequent result, as in a market sitting in the middle of a range just before a central-bank decision.
- Keep the written scenarios in your trading journal and compare them with what actually happened.

## Core idea

### Why a fixed order matters

A chart contains far more patterns than any one person can process, and the brain is very good at finding the ones it already wants to see. This is **confirmation bias**: weighting evidence that supports your existing view. A fixed routine is a defence against it. Each step answers one question and can veto the trade before you get to the "exciting" part.

The order goes from **slow and important** to **fast and noisy**:

| Step | Question | Typical tools | Can it veto the trade? |
| --- | --- | --- | --- |
| 1. Context | What is the bigger picture doing? | Weekly/daily chart, index and sector chart, event calendar | Yes: trading against a strong higher-timeframe trend or into an earnings date |
| 2. Structure | Is this market trending, ranging or messy? | Swing highs and lows, [[trends-and-trendlines]] | Yes: "no clear structure" is a valid answer and means no trade |
| 3. Key levels | Where are buyers and sellers likely to act? | [[support-and-resistance]], prior day high/low, round numbers, gaps | Yes: entering right under resistance leaves no room to profit |
| 4. Volume | Is participation confirming the move? | [[volume-analysis]], relative volume | Partly: thin-volume breakouts are suspect |
| 5. Indicators | Do momentum or volatility tools add anything? | [[moving-averages]], [[momentum-indicators]], [[volatility-indicators]] (ATR) | Rarely on their own; mainly used for sizing and stop distance |
| 6. Scenarios | What will I do in each case, and where am I wrong? | If/then statements, [[risk-reward-and-expectancy]] | Yes: poor reward-to-risk means skip |

### Key terms

- **Timeframe**: the period each bar or candle represents (5-minute, daily, weekly). See [[multi-timeframe-analysis]] for how to pick a set of them.
- **Context**: everything outside the single chart that changes how it should be read: the trend on a higher timeframe, the broad index (Nifty 50, S&P 500), the sector, and scheduled events such as results or central-bank decisions ([[macro-and-news-events]]).
- **Market structure**: the sequence of **swing highs** and **swing lows**. Higher highs and higher lows define an uptrend, lower highs and lower lows a downtrend, overlapping swings a **range**.
- **Key level**: a price or zone where the market has reacted before, such as a prior swing high, a breakout level or a gap edge. Treat levels as **zones**, not single ticks.
- **Confluence**: several independent reasons pointing at the same price zone (for example a prior breakout level that also matches a rising 50-day moving average). Confluence is more convincing than one line, but it can be manufactured if you draw enough lines.
- **Scenario**: a conditional plan, written before price gets there. "If the stock closes above ₹1,500 on above-average volume, I will look for a long on the first pullback; the idea is wrong below ₹1,470."
- **Invalidation**: the price or event that proves the scenario wrong. It becomes the basis of the stop-loss ([[stop-loss-placement]]).
- **Bias**: your directional leaning (long only, short only, or neutral) after steps 1 to 3. It filters which scenarios you trade.

### The workflow as a flow

```mermaid
flowchart TD
    A["Clean chart: price only"] --> B["1. Context: higher timeframe, index, events"]
    B --> C{"2. Structure clear?"}
    C -- "No: choppy" --> X["Stand aside, revisit later"]
    C -- "Yes: trend or range" --> D["3. Mark key levels as zones"]
    D --> E["4. Check volume at levels and on breakouts"]
    E --> F["5. Indicators: ATR for stops, momentum as a tie-break"]
    F --> G["6. Write if/then scenarios with invalidation"]
    G --> H{"Reward to risk at least about 2?"}
    H -- "No" --> X
    H -- "Yes" --> I["Add to watchlist with alerts"]
```

### What each step looks for

**1. Context.** Open the higher timeframe first (weekly if you swing trade from the daily, daily if you day trade from 5-minute bars). Note the trend in one word. Check the index: most stocks follow the market on most days, so a long setup in a stock while the Nifty is breaking down is swimming against the current. Check the calendar: results dates, RBI or Fed meetings, budget day, ex-dividend dates. An event inside your holding period changes the risk ([[chart-gaps]]).

**2. Structure.** Mark the last three or four swing highs and lows on your trading timeframe. Label them HH/HL (uptrend), LH/LL (downtrend) or "overlapping" (range). The most useful single fact is often *the last swing that must hold for the trend to stay intact*. In an uptrend that is the most recent higher low.

**3. Key levels.** Draw only the levels that matter for the next few days or weeks: the nearest support zone below, the nearest resistance zone above, the prior day's high and low for intraday work, obvious round numbers (₹1,000, 25,000 on the Nifty, $100), and unfilled gap edges. If you have more than four or five lines on screen, delete some. The distance between the nearest support and resistance is the room the trade has.

**4. Volume.** Ask two things: did volume expand when price left a level (participation), and did it contract on pullbacks (no urgency to exit)? A breakout on low relative volume is weaker evidence than one on two or three times normal volume. Volume is a clue, not a rule.

**5. Indicators last.** By now you have a view. Indicators should answer narrow questions: how far does this stock typically move in a day (ATR, for stop and size), is momentum diverging at a level (RSI, MACD), is price above or below the moving average most participants watch (the 50- or 200-day). If an indicator contradicts steps 1 to 4, that is a reason to reduce size or wait, not to override the structure.

**6. Scenarios.** Write two or three short if/then plans: one bullish, one bearish or neutral, one "nothing happens". For each: trigger, entry, invalidation (stop), first target, and the reward-to-risk ratio. Anything with a ratio well below about 1.5 to 2 usually is not worth taking unless the win rate is very high ([[risk-reward-and-expectancy]]). Then set price alerts and walk away. Your [[trading-plan]] and [[trading-journal]] are where these scenarios live.

> **Note:** The workflow improves *consistency*, not foresight. Academic work such as Lo, Mamaysky and Wang (2000) found that some chart patterns carry a little information, but nothing that makes reading charts reliably profitable after costs. A clean routine mainly stops you from making avoidable mistakes.

## Example

### 1. An annotated walk-through (hypothetical NSE stock, INR)

All prices below are made up for teaching.

**Step 1, context.** Weekly chart: higher highs and higher lows for five months, price above a rising 30-week average. The Nifty 50 is also in an uptrend on the weekly chart and sits above its 50-day average. No results date for the next three weeks. **Bias: long or flat; no shorts.**

**Step 2, structure (daily).** Recent swings: low ₹1,381, high ₹1,490, and now a pullback that has made a low at ₹1,437. That pullback low is above the previous swing low (₹1,381), so structure is still higher lows. **The swing that must hold: ₹1,437.**

**Step 3, key levels.**

| Level | Price zone | Why it matters |
| --- | --- | --- |
| Resistance | ₹1,486 to ₹1,490 | Recent swing high; sellers appeared there twice |
| Support | ₹1,437 to ₹1,445 | Pullback low and an old breakout area from three weeks ago |
| Round number | ₹1,500 | Psychological level just above resistance |

Room to resistance from the current close (₹1,452): 1,490 − 1,452 = ₹38. Room to support: 1,452 − 1,437 = ₹15.

**Step 4, volume.** The rally into ₹1,490 came on rising volume (700k shares on the high day versus roughly 490k average). The three-day pullback came on shrinking volume (380k, 340k, 300k). The latest up day has relative volume about 1.07: normal, not a strong signal.

**Step 5, indicators.** 5-period average true range (ATR) about ₹21.8, so a typical day moves about ₹22. The short moving average (5-day, ₹1,459.4) is above the longer one (10-day, ₹1,454.7). Nothing contradicts the structure.

**Step 6, scenarios.**

- Stop for any long: below the pullback low with a half-ATR buffer: 1,437 − 0.5 × 21.8 = 1,437 − 10.9 = **₹1,426.1**.
- First target: the swing high, **₹1,490**.

| Scenario | Entry | Risk = entry − stop | Reward = 1,490 − entry | Reward : risk |
| --- | --- | --- | --- | --- |
| A: breakout above today's high (₹1,458) | ₹1,459 | 1,459 − 1,426.1 = ₹32.9 | ₹31 | 31 / 32.9 = **0.94** |
| B: dip back into the ₹1,440 to ₹1,445 support zone and hold | ₹1,445 | 1,445 − 1,426.1 = ₹18.9 | ₹45 | 45 / 18.9 = **2.38** |
| C: daily close below ₹1,437 | none | n/a | n/a | Structure broken: no long, re-read the chart |

**Decision.** Scenario A fails the reward-to-risk filter because the target is too close to the entry; chasing the breakout here is poor value. Scenario B is acceptable *if* it happens. The written plan is therefore: "Set an alert at ₹1,446. If price dips into ₹1,440 to ₹1,445 and a daily candle closes back above ₹1,445, consider a long with a stop at ₹1,426; size so that ₹21.8-ish daily noise does not hit the stop by itself. If price closes below ₹1,437, the uptrend is in question; stand aside." Position size then follows from your risk per trade ([[position-sizing]]).

### 2. The same routine on a US index (USD, brief)

A hypothetical S&P 500 daily chart at 6,000. Context: weekly uptrend, but a Fed decision is due in two days. Structure: range between 5,900 and 6,050 for three weeks. Levels: 5,900 support, 6,050 resistance, 6,000 round number in the middle. Volume: falling throughout the range. Indicators: 14-day ATR about 60 points.

Reading: in the middle of a range, just before a scheduled event, with no edge in location. Reward to either boundary is about 50 to 100 points, while a sensible stop (one ATR, 60 points) is similar. **Plan: no trade until after the Fed decision; then reassess with scenarios at the range edges.** "No trade" is a valid and frequent output of a good workflow.

### 3. A small pandas helper that writes the "facts" for you

The code below automates the mechanical parts (steps 2, 4, 5 and the arithmetic of step 6) for the hypothetical stock in example 1. It does not replace looking at the chart; it removes arithmetic mistakes.

```python
import pandas as pd

# Hypothetical daily bars for an NSE stock (INR), oldest first
df = pd.DataFrame({
    "high":   [1402, 1418, 1431, 1440, 1452, 1466, 1478, 1490, 1486, 1472, 1463, 1458],
    "low":    [1381, 1396, 1410, 1421, 1433, 1447, 1459, 1471, 1462, 1449, 1441, 1437],
    "close":  [1398, 1412, 1428, 1436, 1449, 1462, 1475, 1480, 1466, 1453, 1446, 1452],
    "volume": [410, 450, 520, 480, 530, 560, 610, 700, 380, 340, 300, 520],  # thousands of shares
})

def read_chart(df, fast=5, slow=10, atr_n=5):
    last = df.iloc[-1]
    sma_fast = df["close"].rolling(fast).mean().iloc[-1]
    sma_slow = df["close"].rolling(slow).mean().iloc[-1]
    # True range = max(H-L, |H-prevC|, |L-prevC|); simple average for ATR
    pc = df["close"].shift(1)
    tr = pd.concat([df["high"] - df["low"],
                    (df["high"] - pc).abs(),
                    (df["low"] - pc).abs()], axis=1).max(axis=1)
    atr = tr.rolling(atr_n).mean().iloc[-1]
    swing_high = df["high"].max()                  # highest high in the window
    pullback_low = df["low"].iloc[-4:].min()       # lowest low of the recent pullback
    rvol = last["volume"] / df["volume"].iloc[-11:-1].mean()   # vs prior 10 days
    return {
        "trend": "up" if sma_fast > sma_slow else "down/flat",
        "sma_fast": round(sma_fast, 1), "sma_slow": round(sma_slow, 1),
        "atr": round(atr, 1),
        "swing_high": swing_high, "pullback_low": pullback_low,
        "today_high": last["high"], "rvol_today": round(rvol, 2),
    }

facts = read_chart(df)
for k, v in facts.items():
    print(f"{k:>14}: {v}")

# Two if/then scenarios built from the facts (plans, not predictions)
stop = facts["pullback_low"] - 0.5 * facts["atr"]   # below the pullback low plus a buffer
target = facts["swing_high"]                        # first target: the prior swing high
for name, entry in [("A: breakout of today's high", facts["today_high"] + 1),
                    ("B: dip-buy near 1445 zone", 1445)]:
    rr = (target - entry) / (entry - stop)
    print(f"{name:<28} entry {entry}  stop {stop:.1f}  target {target}  R:R {rr:.2f}")
```

Expected output (pandas 2.x/3.x):

```text
         trend: up
      sma_fast: 1459.4
      sma_slow: 1454.7
           atr: 21.8
    swing_high: 1490
  pullback_low: 1437
    today_high: 1458
    rvol_today: 1.07
A: breakout of today's high  entry 1459  stop 1426.1  target 1490  R:R 0.94
B: dip-buy near 1445 zone    entry 1445  stop 1426.1  target 1490  R:R 2.38
```

Check of the ATR by hand: the last five true ranges are 19, 24, 23, 22 and 21, so ATR = 109 / 5 = 21.8. Relative volume: the prior ten days average (450 + 520 + 480 + 530 + 560 + 610 + 700 + 380 + 340 + 300) / 10 = 487, and 520 / 487 = 1.07.

### 4. A one-page checklist to copy

```text
Symbol / timeframe:            Date:
1 Context   HTF trend: up/down/range   Index: up/down   Events before exit date: ___
2 Structure last swings: ____  must-hold level: ____  clear? Y/N (N = stop here)
3 Levels    support zone: ____  resistance zone: ____  room up/down: ____ / ____
4 Volume    breakout RVOL: ___  pullback volume: rising/falling
5 Indicators ATR: ___  MA position: above/below  momentum divergence: Y/N
6 Scenarios A: if ___ then ___ stop ___ target ___ R:R ___
            B: if ___ then ___ stop ___ target ___ R:R ___
            Invalidation of bias: ____
Decision: watch / trade / skip      Alerts set at: ____
```

## Pitfalls

- **Starting with indicators.** If the first thing you see is "RSI oversold", every later step gets bent to fit. Hide indicators until step 5, or use a clean template and add them only after levels are marked.
- **Skipping the higher timeframe.** A perfect-looking daily bull flag directly under a multi-year weekly resistance is a different trade. Always open the slower chart first.
- **Too many lines.** Twenty support and resistance lines guarantee that price is always "at a level". Keep the nearest one or two in each direction and treat them as zones roughly a fraction of an ATR wide.
- **Hindsight reading.** Charts look obvious after the fact. Practise on the right edge: scroll a historical chart so future bars are hidden (most platforms have a bar replay mode), write your scenarios, then reveal the next bars.
- **No invalidation.** A plan without a price that proves it wrong is a hope. Every scenario needs a stop level before entry.
- **Ignoring the event calendar.** Results, budget announcements, RBI and Fed decisions can gap price through every level you drew. Check dates in step 1, not after the trade.
- **Treating the workflow as a signal generator.** It organises evidence; it does not create an edge. Whether your setups make money is a question for a [[trading-journal]] and [[backtesting]], not for the checklist.
- **Forcing a trade every session.** "Stand aside" will be the right answer on many charts. Most of the value of the routine is in the trades it stops you from taking.

> **Note:** SEBI's studies found that about 91% of individual F&O traders lost money in FY25 (and about 88% in FY26). Reading charts carefully did not save most of them; risk and costs dominate. Pair this workflow with [[risk-management]].

## Revision questions

<details>
<summary>What are the six steps of the chart-reading workflow, in order, and why does the order matter?</summary>

Context (higher timeframe, index, events), structure (trend or range), key levels, volume, indicators, then if/then scenarios with invalidation. The order runs from slow, important information to fast, noisy information, and it stops you from forming a view from an indicator first and then bending everything else to fit it.

</details>

<details>
<summary>In an uptrend, what is the "must-hold" level, and why is it useful?</summary>

It is the most recent higher low. If price closes below it, the sequence of higher lows is broken and the uptrend structure is in question. It gives a natural invalidation point for long ideas and a clear trigger to re-read the chart.

</details>

<details>
<summary>Entry ₹1,459, stop ₹1,426.1, target ₹1,490. Compute the reward-to-risk ratio and say whether it passes a "at least 2" filter.</summary>

Risk = 1,459 − 1,426.1 = ₹32.9. Reward = 1,490 − 1,459 = ₹31. Ratio = 31 / 32.9 ≈ 0.94, which fails a filter of 2. Either wait for a better entry nearer support or skip.

</details>

<details>
<summary>What makes a good if/then scenario?</summary>

It is written before price gets there and names a trigger (what must happen), an entry, an invalidation level (where the idea is wrong), a first target and the resulting reward-to-risk ratio. It also says what you will do if the trigger never happens, which is usually nothing.

</details>

<details>
<summary>Why are indicators placed last in the routine, and what are they best used for?</summary>

Because they are derived from price and volume, they add little new information and invite confirmation bias if read first. They are best used to answer narrow questions: ATR for stop distance and position size, momentum divergence at a level as a tie-break, and the position of widely watched moving averages.

</details>

<details>
<summary>Name three situations in which the workflow should end in "no trade".</summary>

Examples: structure is unclear or choppy; price sits in the middle of a range with no room to either edge; a major scheduled event (results, Fed or RBI decision) falls inside the holding period; the best available scenario has a poor reward-to-risk ratio; the trade fights a strong higher-timeframe trend.

</details>

## Related

- [[multi-timeframe-analysis]]
- [[support-and-resistance]]
- [[trends-and-trendlines]]
- [[price-action-trading]]
- [[trading-plan]]
- [[risk-reward-and-expectancy]]
