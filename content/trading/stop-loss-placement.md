---
title: "Stop-loss placement"
summary: "Where to put the exit that admits a trade is wrong: structure-based stops beyond swing points, ATR volatility stops, time stops, trailing stops (fixed, ATR, chandelier, swing), how gaps and order types affect fills, and mental vs hard stops."
parent: risk-management
order: 20
level: intermediate
tags: [trading, risk-management, stop-loss, atr]
updated: 2026-12-09
sources:
  - https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15
  - https://www.finra.org/investors/investing/investment-products/stocks/order-types
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-true-range-atr
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/chandelier-exit
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
---

## TL;DR

A **stop-loss** is the price at which your trade idea is proven wrong, decided *before* you enter. Put it where the market would have to go to invalidate the setup (beyond a swing low, support level or a volatility buffer), not at a round amount of money you "don't mind losing". Then size the position so that hitting the stop costs your fixed risk (see [[position-sizing]]). Stops limit losses but do not guarantee the exit price: gaps and fast markets can fill you worse. Trailing stops and time stops handle the exit when the trade goes right or goes nowhere.

## Explained simply

### The problem, before any jargon

Every trade starts with a reason: "the stock pulled back to a level where buyers usually step in, so I expect it to bounce." Sometimes the reason is simply wrong. The danger is not being wrong; it is staying in while the loss grows, hoping it comes back. A small loss you accept quickly is a cost of doing business. A small loss you refuse to accept can become the one that empties your account.

A **stop-loss** (or just **stop**) solves this by deciding the exit *before* you enter, while you are calm. It is the price at which you say "my reason for this trade has been proven wrong, I am out". The hard part, and the subject of this topic, is choosing *where* that price goes: too close and normal wobbles throw you out of good trades; too far and each loss is needlessly large.

### The picture to keep in your head

Think of a hiker who plans: "if I reach the river and the bridge is gone, I turn back."

- The **river** is a real feature on the map, not "when I feel tired". In trading the map is the price chart, and the features are levels the market cares about. A **swing low** is a local bottom on the chart, a bar with higher lows on both sides; a **support** level is a price where buying has repeatedly appeared. If price falls clearly below the swing low that your bounce trade depends on, the idea is broken. That point is the **invalidation level**.
- **Puddles** are normal daily wiggles. Every stock moves around a certain amount each day just from noise. The usual ruler for that is **ATR (Average True Range)**: the average size of a day's move over the last 14 days, including overnight jumps. A stop closer than about 1 ATR will be splashed by puddles often.
- A little **buffer** beyond the river (often a fraction of ATR) keeps you from turning back because a wave lapped one step past the bank. Many traders put stops exactly at obvious levels, so price often pokes just through them before reversing.
- A **trailing stop** is moving your turn-back point forward as you climb, so a fall only takes you back to the last ledge, not to the car park. It only ever moves in your favour.
- A **gap** is an overnight landslide: next morning the price opens already past your line, with no trades in between, and you leave from wherever you are.

Where the picture breaks: a hiker can always stop on the bank. A trader often cannot, because a stop is an instruction to sell, not a guarantee of the price.

### Step by step: placing a stop on a real-looking trade

A stock is in an uptrend. It closes at ₹1,060 and you plan to buy there. All figures are hypothetical. Your account is ₹5,00,000 and you risk 1% per trade, which is ₹5,000.

1. **Find the invalidation level.** The most recent swing low is ₹1,038. If price drops below it, the uptrend pattern you are betting on has failed.
2. **Measure the noise.** ATR(14) is about ₹17.4. Half an ATR is about ₹8.7.
3. **Add the buffer.** 1,038 − 8.7 = ₹1,029.3. Round *down* (further from price) to **₹1,029**.
4. **Check it is outside the noise.** Stop distance = 1,060 − 1,029 = ₹31. That is 31 / 17.4 ≈ 1.8 ATR, comfortably more than 1 ATR.
5. **Size the position from the stop.** Quantity = risk ÷ stop distance = 5,000 ÷ 31 = 161.3, so **161 shares**. If the stop is hit, you lose about 161 × 31 = ₹4,991, your planned 1%. This planned loss is called **1R**.
6. **Place the stop as a real order** with the broker at the same time as the entry.

| Step | Value |
| --- | --- |
| Entry | ₹1,060 |
| Swing low | ₹1,038 |
| ATR(14) | ₹17.4 |
| Stop (swing low − 0.5 ATR, rounded down) | ₹1,029 |
| Distance | ₹31 (≈1.8 ATR) |
| Shares | 161 |

Notice the order: the chart chose the stop, and the *quantity* absorbed the money side. The common beginner mistake runs backwards: "I'll lose ₹2,000 at most, so stop ₹20 below", which puts the stop at a price the market does not care about.

### What happens next: trailing and gaps

**If the trade works.** Say price climbs and the highest close reaches ₹1,100. A 2 × ATR trailing stop sits at 1,100 − 2 × 17.4 = ₹1,065.2, above your entry, so the trade can now only close in profit (ignoring gaps). If price makes a new high, the stop rises; if price falls, the stop stays put. Tight trails lock in more but shake you out more often; loose trails catch bigger trends but give more back.

**If the trade goes nowhere.** A **time stop** says "if this has not moved my way in, say, 5 bars, I leave anyway". The reason for the trade (fresh momentum) has expired, even if the price stop was never touched.

**If bad news arrives overnight.** You hold 100 shares bought at ₹1,000 with a stop at ₹950, so 1R is ₹5,000. Weak results come out after the close and the stock opens at ₹900.

- With a **stop-market order** (becomes a market sell once triggered), you sell near ₹900. Loss: 100 × 100 = ₹10,000, which is 2R.
- With a **stop-limit order** (becomes a limit sell at, say, ₹945 or better), nobody buys at ₹945, so nothing happens. You are still holding at ₹900, and the loss can keep growing.

That is why a protective stop in a liquid market is usually a stop-market order, and why you trade smaller before known events like earnings or central bank decisions.

### Hard stops versus mental stops

A **hard stop** is an actual order sitting with the broker; it fires even if you are asleep or your internet drops. A **mental stop** is a price you plan to act on yourself. Mental stops fail exactly when they matter: at a loss, people hesitate and hope. Beginners should use hard stops. The worry that "someone is hunting my stop" mostly disappears once stops sit beyond levels with a buffer, rather than exactly on them.

### How you will use this

- Decide in order: setup, invalidation level (the stop), size from the stop distance, then the exit plan.
- If the stop is less than about 1 ATR away, it is likely inside the noise: widen it and trade fewer shares, or skip.
- Never move a stop further from price once the trade turns against you. Stops only move in the risk-reducing direction.
- Expect the occasional 2R or 3R loss from gaps, and size down before scheduled news.
- If you keep cancelling your stops, your size is too big: shrink it until honouring the stop is easy.

## Core idea

### The order of decisions

Beginners often decide quantity first and then put a stop wherever the loss "feels OK". That puts the stop in a random place. The professional order is:

1. **Setup**: why enter here? (e.g. pullback to support in an uptrend)
2. **Invalidation**: what price would prove that reason wrong? That is the stop.
3. **Size**: quantity = risk amount ÷ (entry − stop).
4. **Target or exit plan**: where you take profit or how you trail.

The stop belongs to the *trade logic*; the position size absorbs the money side.

### Key terms

| Term | Meaning |
| --- | --- |
| **Initial stop** | The stop set at entry. Defines 1R, the risk of the trade |
| **Swing low / swing high** | A local bottom (or top) on the chart: a bar with higher lows (or lower highs) on both sides |
| **Buffer** | Extra distance beyond a level to avoid being stopped by small noise, often a fraction of ATR |
| **ATR (Average True Range)** | Average of the **true range** (the largest of high − low, \|high − previous close\|, \|low − previous close\|) over N bars, usually 14. Measures typical movement including gaps |
| **Trailing stop** | A stop that moves in your favour as price moves your way and never moves back |
| **Breakeven stop** | Moving the stop to the entry price so the trade can no longer lose (ignoring costs and gaps) |
| **Time stop** | Exit if the trade has not worked after N bars or by a set time, regardless of price |
| **Hard stop** | A real stop order resting with the broker or exchange |
| **Mental stop** | A stop price you keep in your head and execute manually |
| **Gap** | Price opening beyond the previous close (or a stop level) with no trades in between |

### Types of initial stop

**1. Structure-based stops.** Place the stop just beyond the chart point that defines the setup.

- Long pullback in an uptrend: below the most recent swing low (or below the support zone), plus a buffer.
- Breakout above resistance: below the breakout level or below the breakout bar's low (if price falls back into the range, the breakout failed). See [[support-and-resistance]] and [[trends-and-trendlines]].
- Short trades: mirror image, above a swing high or resistance.

Strength: the stop has meaning. Weakness: obvious levels attract many stops, so price often pokes just through them before reversing; a buffer helps.

**2. Volatility (ATR) stops.** Place the stop k × ATR from entry, commonly k = 1.5 to 3. A stock that normally moves ₹20 a day needs a wider stop than one that moves ₹5. Strength: adapts to the instrument and current conditions, and works well with ATR position sizing. Weakness: it ignores chart structure, so many traders combine both ("below the swing low or 2 × ATR, whichever is further, then size down").

**3. Percentage stops.** "Always 5% below entry." Simple, but arbitrary: 5% is noise for a volatile small cap and a huge move for a sleepy large-cap index ETF. Better than no stop; worse than structure or volatility.

**4. Time stops.** If a breakout has not moved in your favour after, say, 5 bars, the reason for the trade (momentum) is probably gone. Time stops free capital and attention, and are common in intraday trading ("flat by 15:15 IST" on NSE, or before the US close for day traders, see [[day-trading]]).

```chart
title: Structure stop below the swing low
caption: Buy the bounce at 104, stop at 100.5 just under the swing low (101.5) with a buffer, target 112 at the prior high. Risk 3.5 to make 8.
path: [[0,112],[10,100],[16,106],[22,101.5],[26,104],[40,114]]
bars: 41
noise: 0.025
trade: { side: long, entry: 104, stop: 100.5, target: 112, from: 26, to: 40 }
marks: [{ at: 22, text: Swing low, pos: below }]
```


### Trailing stops: managing winners

| Trailing method | Rule (for a long) | Suits |
| --- | --- | --- |
| Fixed % or amount | Stop = highest price since entry − X% | Simple; same weakness as % stops |
| ATR trail | Stop = highest close − k × ATR | Trend following |
| **Chandelier exit** | Stop = highest high of last 22 bars − 3 × ATR(22) (StockCharts default) | Trend following on daily charts |
| Swing trail | Move stop below each new higher swing low | Swing trading in clean trends |
| Moving average | Exit on close below e.g. the 20 EMA | Trend following (see [[moving-averages]]) |

A trailing stop only ever moves in the direction that reduces risk. Tight trails lock in more of each move but get shaken out more often; loose trails give back more but catch bigger trends. There is no free lunch: test the choice (see [[backtesting]]).

Moving to **breakeven** too early is a common trap: it feels safe, but the stop is now inside normal noise and many trades that would have worked get stopped at zero.

### Gaps and order types

A stop order is a trigger, not a guaranteed price. The SEC's investor bulletin on stop orders makes this explicit:

- A **stop (stop-market) order** becomes a market order once the stop price is reached. It will almost certainly execute, but the fill can be significantly worse than the stop price in a fast or illiquid market.
- A **stop-limit order** becomes a limit order once triggered. You control the worst price, but the order may not fill at all if price jumps past your limit, leaving you in a losing position.

In India, brokers offer **SL** (stop-loss limit) and **SL-M** (stop-loss market) orders; availability by segment depends on the exchange and broker, so check your platform. Details of each order type are in [[order-types]].

What happens in a gap down for a long position:

```mermaid
sequenceDiagram
  participant T as Trader
  participant B as Broker or exchange
  participant M as Market
  T->>B: Long at 1000, stop-market at 950
  Note over M: Overnight bad news
  M->>B: Opens at 900 (gap below stop)
  B->>M: Stop triggered, sell at market
  M-->>B: Filled near 900
  B-->>T: Loss is 100 per share, not 50 (2R)
```

Ways to reduce gap damage: smaller size before known events (earnings, RBI or Fed decisions, budget day), avoid holding leveraged positions overnight if you cannot afford a 2R–3R loss, or use options as defined-risk hedges (see [[options-and-derivatives]]).

### Mental vs hard stops

| | Hard stop (order with broker) | Mental stop |
| --- | --- | --- |
| Executes if you are away or your internet fails | Yes | No |
| Visible as a resting order | Yes, to your broker/exchange | No |
| Discipline required | Low: it just happens | High: you must click "sell" while losing |
| Typical problem | Occasionally triggered by a brief spike | Hesitation, hope, "I'll give it a bit more room" |

For beginners, hard stops are strongly preferred. The worry that "market makers hunt my stop" is mostly a symptom of placing stops at the most obvious levels with no buffer. Mental stops are mainly used by experienced traders in illiquid instruments, and even then they need iron discipline and an alert.

### Stop decision flow

```mermaid
flowchart TD
  A["Setup identified"] --> B["Find invalidation level (swing point or S/R)"]
  B --> C["Add buffer, e.g. 0.25 to 0.5 x ATR"]
  C --> D{"Distance under 1 ATR?"}
  D -- "Yes" --> E["Likely inside noise: widen to structure or 1.5 x ATR"]
  D -- "No" --> F["Keep stop"]
  E --> F
  F --> G["Size position from stop distance"]
  G --> H{"Event or gap risk ahead?"}
  H -- "Yes" --> I["Reduce size or avoid holding"]
  H -- "No" --> J["Place hard stop order with entry"]
  I --> J
```

## Example

All prices are hypothetical.

### 1. Structure stop with buffer (Indian stock)

A stock is in an uptrend (the same data as the Python example below). Its most recent swing low is ₹1,038 (bar 12, with higher lows on both sides) and it closes at ₹1,060, where you plan to buy. ATR(14) is about ₹17.4.

- Structure: just below the swing low at ₹1,038.
- Buffer: 0.5 × ATR ≈ ₹8.7, so stop ≈ ₹1,029.3; round *down* to **₹1,029**.
- Stop distance = 1,060 − 1,029 = ₹31 (about 1.8 × ATR, so not inside the noise).
- With ₹5,00,000 equity and 1% risk (₹5,000): 5,000 ÷ 31 = 161.3, so **161 shares**.

### 2. Percentage stop vs ATR stop (US)

You buy two stocks at $100 each with a 5% stop ($95).

- Stock A has ATR $1.20: the stop is about 4.2 ATRs away, quite wide.
- Stock B has ATR $6.00: the stop is less than 1 ATR away; an ordinary day can hit it.

A 2 × ATR stop would be $97.60 for A and $88.00 for B: same logic, very different prices.

### 3. Gap through the stop

Long 100 shares at ₹1,000, stop-market at ₹950. Planned risk: 100 × 50 = ₹5,000 (1R). Weak results come out after the close; next day the stock opens at ₹900.

- Stop-market: sells near ₹900, loss = 100 × 100 = ₹10,000 = **2R**.
- Stop-limit (stop 950, limit 945): triggered, but no buyer at ₹945 or above; you are still long at ₹900 and the loss keeps growing until you act.

### 4. Computing ATR stops and a chandelier exit in Python

```python
import pandas as pd

# 15 days of hypothetical daily OHLC for a stock (Rs)
df = pd.DataFrame({
    "high":  [1012,1020,1018,1030,1035,1028,1040,1046,1042,1050,1058,1055,1062,1068,1065],
    "low":   [ 995,1004,1001,1012,1018,1010,1022,1030,1025,1033,1040,1038,1045,1050,1047],
    "close": [1008,1015,1010,1026,1030,1020,1036,1041,1034,1047,1052,1049,1058,1061,1060],
})

prev_close = df["close"].shift(1)
true_range = pd.concat([
    df["high"] - df["low"],                 # today's range
    (df["high"] - prev_close).abs(),        # gap up from yesterday's close
    (df["low"] - prev_close).abs(),         # gap down from yesterday's close
], axis=1).max(axis=1)

n = 14
# Wilder's smoothing = exponential average with alpha = 1/n
df["atr"] = true_range.ewm(alpha=1/n, adjust=False, min_periods=n).mean()

last = df.iloc[-1]
entry = last["close"]
atr = last["atr"]
print(f"entry {entry:.0f}  ATR(14) {atr:.2f}")
for k in (1.5, 2, 3):
    print(f"{k}x ATR stop: {entry - k*atr:.2f}  (distance {k*atr:.2f})")

# Chandelier exit (classic: 22-bar highest high - 3 x ATR(22)).
# With only 15 bars we use the highest high available and ATR(14).
print(f"chandelier: {df['high'].max() - 3*atr:.2f}")
```

Expected output (pandas 2.x/3.x):

```text
entry 1060  ATR(14) 17.44
1.5x ATR stop: 1033.83  (distance 26.17)
2x ATR stop: 1025.11  (distance 34.89)
3x ATR stop: 1007.67  (distance 52.33)
chandelier: 1015.67
```

Notes on the code: the first bar has no previous close, so its true range is just high − low. Wilder's original method seeds the average with a simple mean of the first 14 true ranges; `ewm(adjust=False)` seeds from the first value instead, so early values differ slightly from charting platforms, and the difference fades after a few dozen bars. For real data, see [[market-data-with-python]].

## Pitfalls

- **Stop based on money, not market.** "I'll risk ₹2,000, so stop is ₹2,000 ÷ 100 shares = ₹20 away" puts the stop at a meaningless price. Choose the stop from the chart or volatility, then change *quantity*.
- **Stops inside the noise.** A stop less than about 1 ATR away will be hit by ordinary movement often. If the logical stop is too wide for your risk budget, trade smaller or skip.
- **Exactly at the obvious level.** Many stops cluster just under round numbers and visible swing lows. Add a buffer beyond the level.
- **Moving the stop away from price** once the trade goes against you. This is the single most destructive habit in trading; it turns small losses into large ones. Stops may only move in the risk-reducing direction.
- **Assuming the stop price is the exit price.** Gaps, circuit limits, thin order books and fast news can fill you far beyond it. Plan for occasional 2R–3R losses.
- **Stop-limit orders as protection.** They can leave you holding a falling position. For protective stops in liquid markets, a stop-market order is usually the safer choice; in illiquid ones, reduce size instead.
- **Moving to breakeven too fast.** It feels safe but increases the number of scratched trades that would have been winners. Use a rule (e.g. only after +1R or a new swing low forms) and test it.

> **Note:** A stop you are not willing to let execute is not a stop. If you find yourself cancelling stops, reduce size until honouring them is easy, and record every override in your [[trading-journal]].

## Revision questions

<details>
<summary>What is the correct order of decisions when placing a trade with a stop?</summary>

Setup first, then the invalidation level (the stop), then the position size from the stop distance and your risk amount, then the target or exit plan. The stop comes from the market; the size absorbs the money side.

</details>

<details>
<summary>How is ATR calculated, and how do you set a 2 × ATR stop for a long trade?</summary>

True range is the largest of high − low, |high − previous close| and |low − previous close|. ATR is its average over N bars (Wilder used 14 with his smoothing). A 2 × ATR long stop is entry − 2 × ATR.

</details>

<details>
<summary>What is the difference between a stop-market and a stop-limit order when price gaps through your stop?</summary>

A stop-market order becomes a market order and fills at the next available price, which may be far below the stop. A stop-limit order becomes a limit order and may not fill at all if price is already beyond the limit, leaving you still in the trade.

</details>

<details>
<summary>What is the chandelier exit?</summary>

A trailing stop for long trades set at the highest high of the last 22 bars minus 3 × ATR(22) (StockCharts' default parameters). It hangs from the high like a chandelier and rises as new highs are made, never falling.

</details>

<details>
<summary>When would you use a time stop?</summary>

When the trade's premise depends on something happening soon, such as momentum after a breakout or an intraday move. If nothing happens within N bars or by a set time, you exit, freeing capital and avoiding a slow drift into the stop. Day traders also use a hard end-of-day time stop.

</details>

<details>
<summary>Why are hard stops usually recommended over mental stops for beginners?</summary>

A hard stop executes even if you are away, distracted or emotionally unwilling to take the loss. Mental stops depend on clicking "sell" at the worst moment, which is exactly when loss aversion and hope make people hesitate.

</details>

## Related

- [[position-sizing]]
- [[risk-management]]
- [[order-types]]
- [[volatility-indicators]]
- [[support-and-resistance]]
- [[trading-psychology]]
