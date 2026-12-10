---
title: "Chart gaps"
summary: "Price gaps on charts: full vs partial gaps, the four classic types (common, breakaway, runaway, exhaustion), island reversals, why 'gaps always fill' is a myth, overnight and earnings gaps, how gaps break stop-losses, and a Python gap detector."
parent: technical-analysis
order: 120
level: intermediate
tags: [trading, technical-analysis, gaps, gap-risk, earnings]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/gaps-and-gap-analysis
  - https://en.wikipedia.org/wiki/Gap_(chart_pattern)
  - https://en.wikipedia.org/wiki/Island_reversal
  - https://www.nber.org/papers/w7613
---

## TL;DR

A **gap** is an empty space on a chart where price jumped from one level to another with no trading in between, usually because news arrived while the market was closed. Classic technical analysis sorts gaps into **common** (noise inside a range, usually filled quickly), **breakaway** (price leaves a range and starts a trend), **runaway** or **measuring** (mid-trend, a sign of strength) and **exhaustion** (a last burst before a trend ends), plus the **island reversal** (a gap one way followed by a gap the other way). The saying "all gaps get filled" is not reliable, especially for breakaway and runaway gaps. The most practical lesson is about risk: a stop-loss does not protect you from a gap, because the market can open far beyond your stop.

## Explained simply

### The problem, before any jargon

A stock exchange is not open all the time. Indian stocks trade from 09:15 to 15:30 IST, and between one session and the next the market is shut. News does not stop at closing time: a company announces results in the evening, a US index falls overnight, a regulator issues an order. When the market reopens, buyers and sellers have already changed their minds, so the very first trade can be far from yesterday's last trade.

On a price chart that jump shows up as a **gap**: an empty stretch of prices at which nobody traded. Gaps matter for two reasons. Traders read them as clues about what crowds are doing, and, more practically, they are where the worst surprises in risk happen, because no order you placed can be filled at a price that never traded.

### The picture to keep in your head

Think of a ticket resale market for a concert that closes every evening.

- On Friday the last ticket sells at ₹2,000. That last price of the day is the **close**.
- Over the weekend the band announces this is their final show. On Monday the first ticket sells at ₹3,500. That first price is the **open**. Nobody ever traded at ₹2,500 or ₹3,000: that empty space is the gap.
- If Monday's first price is above Friday's close, it is a **gap up**; below, a **gap down**.
- If Monday's *lowest* price of the day stays above Friday's *highest* price, the two days never overlap at all. That is a **full gap**, and on a bar chart you can see daylight between the bars. If Monday opens higher but later dips back into Friday's range, it is a **partial gap**.
- If, days later, the price drifts back down to ₹2,000, the gap is **filled** (or closed).

Now the four story types. A gap inside a quiet, sideways stretch of prices (a **range**) is usually noise: a **common** gap. A gap that leaves a long range and starts a new trend is a **breakaway** gap. A gap in the middle of a strong move is a **runaway** gap. A gap at the end of a long, frantic run, when the last excited buyers pile in, is an **exhaustion** gap. Where the ticket analogy breaks: tickets have a fixed event date, while a stock's "news" never stops, so you only learn which story you were in afterwards.

### Step by step: reading one gap by hand

These are the topic's own hypothetical numbers for an NSE stock (in ₹).

| Day | Open | High | Low | Close |
| --- | --- | --- | --- | --- |
| 3 March | 503 | 507 | 500 | 505 |
| 4 March | 516 | 522 | 514 | 520 |

1. **Is there a gap?** The 4 March open (516) is above the 3 March close (505), so yes, a gap up.
2. **How big?** Gap % = (open ÷ previous close − 1) × 100 = (516 ÷ 505 − 1) × 100 = **2.18%**.
3. **Full or partial?** The 4 March low (514) is above the 3 March high (507). The bars do not overlap, so it is a **full** gap.
4. **Where is the fill level?** Using the previous close, ₹505. Watch for a later low at or below 505.
5. **Did it fill?** Three sessions later (9 March) the low reaches ₹499, below 505. Filled after 3 bars.
6. **What kind was it?** Context decides. If the stock had been stuck between ₹480 and ₹508 for two months and volume was three times normal, it looked like a breakaway; the quick fill says the breakout failed. If it came after a 30% run in three weeks, exhaustion is the better label.

There is a twist in the same data. On 9 March the stock opened at 503 after closing at 510, and that day's high (506) stayed below the previous day's low (508): a full gap *down*. So the bars of 4 to 6 March are cut off by a gap on each side. That pattern is an **island reversal** (here an island top: a gap up, a few days of trading, then a gap down, which traps whoever bought on the island).

### Why a stop-loss does not save you from a gap

A **stop-loss** is an order to sell automatically if the price falls to a level you chose. The common kind, a **stop-market** order, turns into "sell at whatever the market pays" once the stop level is touched. After a gap, the first price available may be far below your level.

Walk through the topic's US example:

1. You buy 100 shares at $80 and place a stop-market at $76. Planned worst loss: (80 − 76) × 100 = $400.
2. After the close the company reports weak results.
3. Next morning the stock opens at $68. Nobody traded at $76, $72 or anywhere in between.
4. Your stop triggers and sells near $68. Actual loss: (80 − 68) × 100 = **$1,200**, three times the plan.

A **stop-limit** order (sell, but not below a stated price) avoids the bad fill but may not fill at all, leaving you holding a falling stock. The fix is about size, not order type: when you hold through a known event like results, size the position for a plausible gap, not for the distance to your stop. The topic shows a Nifty futures case where one lot fits the normal stop but zero lots fit a plausible 400-point gap.

### Gaps that mean nothing

Some gaps are bookkeeping, not crowd behaviour:

- On the day a stock goes **ex-dividend** (the first day a buyer no longer gets the dividend), the price drops by about the dividend.
- A **stock split** (one share becomes two, each worth half) looks like a 50% crash on unadjusted data.
- A continuous futures chart jumps when it switches from one expiry month to the next (a **roll**).
- On a 1-minute chart of a thinly traded stock, empty space just means no trades happened.

Always check that your chart data is adjusted for dividends and splits before reading anything into a gap.

### The "all gaps fill" saying

It often holds for small common gaps. Breakaway and runaway gaps, though, often stay open for months or years, because the news really changed what the stock is worth. Treat any fill-rate figure you read online as unproven until you have measured it on your own data with your own definition, which is what the topic's Python detector is for.

### How you will use this

- Before holding a position overnight, check the calendar for results or central-bank decisions, and size for a gap.
- When scanning charts, note whether a gap is full or partial and where its fill level is.
- Label the gap type tentatively and plan for both outcomes (trend continues, or gap fills fast).
- Make sure your data is split- and dividend-adjusted before trusting any gap.
- Test gap-fading or gap-following ideas on history rather than trusting a proverb.

## Core idea

### What a gap is

On a daily chart, each bar covers one session. Between sessions the exchange is closed (or, for Indian stocks, in a short **pre-open call auction** before 09:15 IST that sets the opening price). News, results, global markets and overnight orders accumulate, so the first trade of the new session can be far from the last trade of the previous one.

Two definitions are in common use:

| Term | Gap up | Gap down |
| --- | --- | --- |
| **Opening gap** (loose definition, used by most traders and scanners) | Today's open > yesterday's close | Today's open < yesterday's close |
| **Partial gap** | Open above yesterday's close but today's low dips back into yesterday's range | Mirror image |
| **Full (true) gap** | Today's *low* > yesterday's *high*: a visible empty space on the bar chart | Today's *high* < yesterday's *low* |

**Gap size** is usually quoted in percent: gap % = (open ÷ previous close − 1) × 100.

A gap is **filled** (or **closed**) when price later trades back to the pre-gap level. Traders differ on which level counts: the previous close (common for opening gaps) or the previous high/low (for full gaps). Be consistent.

### The four classic types

| Type | Where it appears | Typical volume | What it suggests | Fill tendency (descriptive, not a statistic) |
| --- | --- | --- | --- | --- |
| **Common** (area, pattern) gap | Inside a trading range | Normal or low | Little; often noise or a minor news item | Usually filled soon |
| **Breakaway** gap | Out of a range or chart pattern (e.g. above a triangle or a long base) | High | Start of a new trend; demand overwhelmed supply | Often not filled for a long time, especially on heavy volume |
| **Runaway** / **measuring** / **continuation** gap | Midway through a strong trend, away from congestion | Moderate to high | Trend strength; late participants chasing | Usually not filled soon |
| **Exhaustion** gap | Late in an extended move, often after a sharp run | Very high (climactic) | Last buyers (or sellers) rushing in; trend may be ending | Often filled quickly as the trend stalls |

You can rarely tell a runaway gap from an exhaustion gap on the day it happens. The difference shows up in the following days: an exhaustion gap is followed by stalling and a quick fill; a runaway gap is followed by more trend.

**Measuring gap rule of thumb**: a runaway gap often appears around the middle of a move, so some traders project the distance from the start of the move to the gap again beyond the gap. It is a rough guideline with no guarantee.

```chart
title: Gap types in one trend
caption: A breakaway gap leaves the base, a runaway gap appears mid-trend, an exhaustion gap comes near the end. When a gap down follows soon after, the bars between are an island reversal.
path: [[0,100],[6,102],[12,100],[12,106],[19,112],[19,117],[27,125],[27,130],[30,131],[33,129.5],[33,124],[44,114]]
bars: 45
noise: 0.025
marks:
  - { at: 12, text: Breakaway, pos: below, kind: bull }
  - { at: 19, text: Runaway, pos: below, kind: bull }
  - { at: 27, text: Exhaustion, pos: below, kind: neutral }
  - { at: 30, text: Island, pos: above, kind: bear }
highlight: [27, 32]
```


### Island reversal

An **island reversal** forms when price gaps in one direction, trades for one or more bars, and then gaps in the opposite direction, leaving a cluster of bars isolated by gaps on both sides, like an island. An **island top** (gap up, then gap down) traps the buyers who bought on the island; an **island bottom** is the mirror image. They are rare and visually striking, which is partly why they are remembered more than their reliability may justify.

```mermaid
flowchart LR
    A["Range or base"] -->|"Breakaway gap (high volume)"| B["New trend"]
    B -->|"Runaway gap (mid-trend)"| C["Trend continues"]
    C -->|"Exhaustion gap (climax volume)"| D["Stall"]
    D -->|"Gap the other way"| E["Island reversal"]
    D -->|"Gap filled quickly"| F["Trend likely over"]
```

### Gaps that are not "real" signals

- **Ex-dividend gaps**: on the ex-date the price drops by roughly the dividend amount. On an unadjusted chart this looks like a gap down but carries no signal. Most charting platforms can show dividend-adjusted prices.
- **Splits and bonus issues**: an unadjusted 1:2 split looks like a 50% crash. Always check whether your data is split-adjusted ([[market-data-with-python]]).
- **Futures roll gaps**: a continuous futures chart that jumps from one expiry to the next shows gaps that are just the price difference between contracts ([[futures-basics]]).
- **Intraday "gaps"** on illiquid stocks: a 1-minute chart of a thinly traded stock has gaps everywhere simply because nobody traded.
- **24/7 markets**: crypto trades continuously, so true session gaps are rare, but CME bitcoin futures (which have a daily break and are closed at weekends) do show gaps. Spot forex trades around the clock on weekdays and can gap at the weekend open.

### Overnight and earnings gaps

Most large gaps come from **scheduled** events (quarterly results, central-bank decisions, budget day) or **unscheduled** ones (regulatory action, a large order win, a fraud allegation, global market moves overnight). For Indian traders, US data releases and the US close happen during the Indian night, so their effect usually appears in the next 09:15 IST open. Results are often announced after market hours, making the next open the first chance to react. The broader topic of trading around events is in [[macro-and-news-events]].

### Gap risk and stop-losses

A **stop-market order** becomes a market order when the stop price is touched. If the market opens beyond the stop, the order fills at or near the open, not at the stop price. A **stop-limit order** may not fill at all, leaving you in a losing position ([[order-types]]). Either way, the loss can be a multiple of what you planned.

```mermaid
sequenceDiagram
    participant T as Trader
    participant B as Broker
    participant M as Market
    T->>B: Long 100 at 80 USD, stop-market at 76
    Note over M: After the close, weak results
    M-->>B: Next open 68 (gap down)
    B->>M: Stop triggered, sell at market
    M-->>T: Filled near 68, loss 1,200 instead of 400
```

Ways traders manage it: smaller size when holding through known events, closing before results, using defined-risk options (a long put caps the loss at the strike, see [[hedging-strategies]]), or sizing for a plausible gap rather than for the stop distance.

### "All gaps get filled": a myth

The saying survives because many *common* gaps do fill quickly, and because every chart has some old gap that eventually filled, sometimes years later. But:

- Breakaway and runaway gaps, by definition, can mark the start or middle of long trends and may stay open for a very long time. StockCharts explicitly warns that the adage may not hold for those types.
- "Eventually" is not a trading plan: a gap that fills in two years is useless for a swing trade with a stop.
- Gap-fill percentages quoted online vary wildly with the market, the definition of a gap, the minimum size and the time allowed. Treat any single number with suspicion unless you can reproduce it on your own data.

**Gap fading** (trading for a fill) and **gap-and-go** (trading in the gap's direction) are both real day-trading styles ([[day-trading]]). Which one works depends on the market, the gap size, the catalyst and volume. That is a question for testing, not for a proverb.

## Example

All prices are hypothetical.

### 1. Classify a gap by hand (INR)

Yesterday an NSE stock had high ₹507 and close ₹505. Today it opens at ₹516, trades between ₹514 and ₹522, and closes at ₹520.

- Gap % = (516 ÷ 505 − 1) × 100 = 0.02178 × 100 = **2.18%** gap up.
- Today's low (514) > yesterday's high (507) → **full gap**.
- Fill level (previous close) = ₹505. Three sessions later the low reaches ₹499, so the gap is **filled after 3 bars**.

Context decides the label: if the stock had been in a ₹480 to ₹508 range for two months and today's volume was three times normal, this was a candidate *breakaway* gap; the quick fill argues it failed. If it came after a 30% run in three weeks, it was more likely an *exhaustion* gap.

### 2. Gap risk on a US stock and on Nifty futures

**US stock (USD).** Long 100 shares at $80, stop-market at $76. Planned risk = (80 − 76) × 100 = **$400**. Results disappoint; the stock opens at $68. The stop fills near $68. Actual loss = (80 − 68) × 100 = **$1,200**, three times the plan (3R instead of 1R).

**Nifty futures (INR).** The NSE Nifty 50 lot size is 65 units (from January 2026). A trader holds one long lot overnight with a stop 100 points below entry: planned risk = 100 × 65 = **₹6,500**. A global sell-off gaps the index down 300 points at the open: loss ≈ 300 × 65 = **₹19,500** per lot, before costs and slippage. With five lots, that is ₹97,500.

**Sizing for the gap instead of the stop.** If your maximum acceptable loss is ₹20,000 and you think a 400-point gap is plausible on this event, maximum lots = 20,000 ÷ (400 × 65) = 20,000 ÷ 26,000 = 0.77, so **zero** lots: the position is too large for the event, even though one lot fits the normal stop. See [[position-sizing]] and [[drawdown-management]].

### 3. Measuring-gap projection (USD)

A stock breaks out of a base at $40 and runs to $46, where it gaps up from $46 to $47.50 on strong volume. Treating it as a runaway gap, the move from start to the gap is 46 − 40 = $6. Projecting that from the top of the gap: 47.50 + 6 = **$53.50** as a rough objective. It is a guideline for where to reassess, not a target to bet on.

### 4. Python gap detector

The function finds opening gaps above a minimum size, classifies them as full or partial, checks whether and when they filled (back to the previous close), and flags a possible island.

```python
import pandas as pd

# Hypothetical daily bars for an NSE stock (INR)
df = pd.DataFrame({
    "date":  pd.date_range("2026-03-02", periods=10, freq="B"),
    "open":  [500, 503, 516, 519, 517, 503, 500, 498, 488, 492],
    "high":  [505, 507, 522, 523, 520, 506, 503, 501, 494, 497],
    "low":   [498, 500, 514, 515, 508, 499, 495, 490, 485, 489],
    "close": [503, 505, 520, 516, 510, 501, 499, 492, 491, 495],
}).set_index("date")

def find_gaps(df, min_pct=0.5):
    out = []
    for i in range(1, len(df)):
        prev, bar = df.iloc[i - 1], df.iloc[i]
        gap_pct = (bar["open"] / prev["close"] - 1) * 100     # open vs previous close
        if abs(gap_pct) < min_pct:
            continue
        up = gap_pct > 0
        # Full gap: the whole bar range clears the previous bar's range
        full = bar["low"] > prev["high"] if up else bar["high"] < prev["low"]
        # Filled when a later bar (incl. this one) trades back to the previous close
        later = df.iloc[i:]
        hit = later["low"] <= prev["close"] if up else later["high"] >= prev["close"]
        fill_day = hit.idxmax() if hit.any() else None
        out.append({
            "date": df.index[i].date(),
            "dir": "up" if up else "down",
            "gap_%": round(gap_pct, 2),
            "type": "full" if full else "partial",
            "filled_on": fill_day.date() if fill_day is not None else "open",
            "bars_to_fill": (df.index.get_loc(fill_day) - i) if fill_day is not None else None,
        })
    res = pd.DataFrame(out)
    res["bars_to_fill"] = res["bars_to_fill"].astype("Int64")   # nullable integer
    return res

gaps = find_gaps(df)
print(gaps.to_string(index=False))

# Island reversal: a full gap one way, then a full gap the other way within a few bars
full = gaps[gaps["type"] == "full"].reset_index(drop=True)
for a, b in zip(full.index[:-1], full.index[1:]):
    if full.loc[a, "dir"] != full.loc[b, "dir"]:
        print(f"Possible island: {full.loc[a, 'date']} gap {full.loc[a, 'dir']}, "
              f"{full.loc[b, 'date']} gap {full.loc[b, 'dir']}")
```

Expected output (pandas 2.x/3.x):

```text
      date  dir  gap_%    type  filled_on  bars_to_fill
2026-03-04   up   2.18    full 2026-03-09             3
2026-03-09 down  -1.37    full       open          <NA>
2026-03-12 down  -0.81 partial 2026-03-12             0
Possible island: 2026-03-04 gap up, 2026-03-09 gap down
```

Reading the result:

- **4 March**: a full 2.18% gap up (low 514 > previous high 507).
- **9 March**: open 503 vs previous close 510 = −1.37%; high 506 < previous low 508, so a full gap down. The bars of 4 to 6 March are now isolated: an **island top**. This gap is still open at the end of the data (no later high reached 510).
- **12 March**: a small partial gap down (−0.81%) that filled the same day because the high (494) reached the previous close (492).

Run this on real data across hundreds of stocks and you can measure fill rates for *your* definition instead of trusting folklore. Remember to use split- and dividend-adjusted data, or corporate actions will show up as fake gaps.

## Pitfalls

- **Believing every gap fills.** It is a tendency of some common gaps, not a law. Fading a breakaway gap on heavy volume can mean standing in front of a new trend.
- **Labelling the type in real time.** Runaway versus exhaustion is often only clear afterwards. Plan for both outcomes with a defined invalidation.
- **Assuming a stop caps your loss.** Stop-market orders fill at the next available price, which after a gap can be far worse. Stop-limit orders may not fill at all.
- **Ignoring the calendar.** Holding a full-size position through results or a central-bank decision is a gap bet whether you meant it or not ([[macro-and-news-events]]).
- **Using unadjusted data.** Dividends, splits, bonus issues and futures rolls create artificial gaps that pollute any scan or backtest.
- **Confusing illiquidity with gaps.** On thin intraday charts, empty space between bars just means no trades. Gaps are most meaningful on liquid instruments and daily bars.
- **Cherry-picked gap statistics.** Fill rates depend on definitions and markets. Test on your own data with the exact definition you will trade.

## Revision questions

<details>
<summary>What is the difference between a partial gap and a full gap?</summary>

A partial gap opens beyond the previous close but the bar's range overlaps the previous bar's range. A full gap leaves empty space on the chart: for a gap up, today's low is above yesterday's high; for a gap down, today's high is below yesterday's low.

</details>

<details>
<summary>Name the four classic gap types and where each tends to appear.</summary>

Common gaps appear inside ranges and usually fill quickly. Breakaway gaps appear when price leaves a range or pattern, often on high volume. Runaway (measuring) gaps appear mid-trend and show strength. Exhaustion gaps appear late in an extended move, often on climactic volume, and tend to fill quickly as the trend stalls.

</details>

<details>
<summary>What is an island reversal?</summary>

A cluster of one or more bars separated from the rest of the chart by a gap on each side: a gap in one direction followed, after some bars, by a gap in the opposite direction. An island top (gap up then gap down) traps buyers; an island bottom is the mirror image.

</details>

<details>
<summary>You are long 100 shares at $80 with a stop-market at $76. The stock opens at $68. What happens and what is the loss?</summary>

The stop is triggered at the open and becomes a market order, filling near $68, not $76. The loss is about (80 − 68) × 100 = $1,200, three times the planned $400 risk, before slippage and costs.

</details>

<details>
<summary>Why is "all gaps get filled" a poor trading rule?</summary>

Many breakaway and runaway gaps stay unfilled for a very long time because they mark real changes in supply and demand. Even gaps that do fill may take months or years, which is useless for a trade with a stop and a time horizon. Fill statistics also vary greatly with the definition and market.

</details>

<details>
<summary>Name three causes of gaps on a chart that are not trading signals.</summary>

Ex-dividend price drops, unadjusted stock splits or bonus issues, futures contract rolls on continuous charts, and empty space on illiquid intraday charts where simply no trades happened.

</details>

## Related

- [[macro-and-news-events]]
- [[stop-loss-placement]]
- [[order-types]]
- [[day-trading]]
- [[chart-patterns]]
- [[volume-analysis]]
