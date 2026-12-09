---
title: "Day trading"
summary: "Opening and closing every position within the same session: common setups (opening range breakout, VWAP), intraday leverage in India, the US pattern day trader rule and its 2026 replacement, a daily routine, and the evidence on who profits."
parent: trading-strategies
order: 20
level: intermediate
tags: [trading, day-trading, intraday, vwap, pdt-rule]
updated: 2026-12-09
sources:
  - https://www.finra.org/rules-guidance/notices/26-10
  - https://www.schwab.com/learn/story/sec-approves-scrapping-25000-day-trader-minimum
  - https://www.sebi.gov.in/media-and-notifications/press-releases/jul-2024/sebi-study-finds-that-7-out-of-10-individual-intraday-traders-in-equity-cash-segment-make-losses_84948.html
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/day-trading-your-dollars-at-risk
  - https://ideas.repec.org/p/fgv/eesptd/525.html
  - https://zerodha.com/marketintel/bulletin/304576/changes-in-intraday-leverages-from-september-2021
---

## TL;DR

**Day trading** means every position is opened and closed in the same trading session, so you never hold overnight. Popular setups trade the **opening range** (the first 5 to 30 minutes) and **VWAP** (the volume-weighted average price). The upside is no overnight **gap risk**; the downsides are high costs from frequent trading, lots of noise, and the temptation of **intraday leverage**. Regulators' data is sobering: SEBI found 7 in 10 individual intraday equity traders lost money in FY23. In the US, the old $25,000 **pattern day trader** rule is being replaced by an intraday margin framework from 4 June 2026.

## Explained simply

### The problem, before any jargon

When you own a stock overnight, anything can happen while the market is shut: a company reports bad results at 8 pm, a foreign market crashes, a government announces a new tax. The next morning the stock can open far below where it closed, and your stop-loss order cannot help, because the price simply jumps past it. This jump is called a **gap**, and the risk of it is **gap risk**.

**Day trading** removes that risk with one strict rule: every position you open today is closed today. At the end of the session you hold nothing, which traders call being **flat**. The price you pay for that safety is that you now have to make money from small moves within a few hours, many times a month, against professionals and computer programs who are trying to do the same thing.

### The picture to keep in your head

Think of a market stall that must be emptied and locked every evening.

- You buy goods in the morning and must sell them by evening. Nothing stays on the shelves overnight, so a night-time burglary (news after the close) can never hit you. That is the **no overnight risk** benefit.
- Every time stock moves in or out you pay a delivery fee: brokerage, taxes and exchange charges. These are **trading costs**, and a day trader pays them far more often than an investor.
- Most people walking past are just browsing. Most small price wiggles during the day are random **noise**, not a sign of anything.
- The first half hour is the morning rush when the doors open: overnight orders arrive all at once, prices swing wildly, and the high and low of that period form the **opening range**.
- Behind the counter you keep a running "average price paid today", weighted by how much was traded at each price. That is **VWAP** (volume-weighted average price). Big institutions measure their own buying against it, so it works like the day's fair price.
- The shop owner next door offers to lend you goods worth five times your cash for the day. That is **intraday leverage**. In India it is capped at **5x** on equity cash (you must put up at least 20% of the position). It also multiplies every loss by five.

Where the analogy breaks: a shopkeeper usually makes a small profit on each sale. A day trader loses on many trades and only makes money if the winners are bigger than the losers plus costs.

### Step by step: one opening range breakout

A hypothetical NSE stock, 5-minute bars, account ₹5,00,000. The rule: risk 0.5% of the account (₹2,500) per trade.

1. **09:15 to 09:30: watch, do not trade.** Over the first three bars the highest price is 1,015 and the lowest is 1,003. That is the opening range: high 1,015, low 1,003.
2. **Work out VWAP as you go.** For each bar, typical price = (high + low + close) / 3. The first bar has high 1,012, low 1,003, close 1,010, so typical price = 1,008.33. With one bar, VWAP is just that number. As more bars arrive, VWAP is the running total of (typical price × volume) divided by the running total of volume. By 09:30 it is 1,011.38.
3. **09:30: the signal.** The bar closes at 1,016. That is above the opening range high (1,015) and above VWAP (1,011.38). Buyers have won the opening fight, so you go long at 1,016.
4. **Place the stop.** A common choice is the middle of the opening range: (1,015 + 1,003) / 2 = 1,009. Risk per share = 1,016 − 1,009 = ₹7.
5. **Size from the stop.** ₹2,500 / ₹7 = 357.1, so you buy **357 shares**. The position is worth 357 × 1,016 = ₹3,62,712, which fits inside your own cash. 5x leverage would let you buy up to ₹25,00,000 worth, and that is exactly the temptation to ignore.
6. **Set the target.** "2R" means twice the amount risked: 1,016 + 2 × 7 = **1,030**. If it is hit, gross profit = 357 × 14 = ₹4,998.
7. **Subtract costs.** Brokerage, STT, exchange charges, stamp duty and GST come to about ₹176 for this round trip, so the net is about ₹4,822 before income tax.
8. **If the stop is hit instead**, you lose about ₹2,499 plus about ₹170 in costs, roughly 1.07 times what you planned to risk.
9. **Before the close, be flat.** If neither stop nor target is hit, you exit yourself before the broker's automatic square-off (typically around 15:15 to 15:25 IST, depending on the broker).

| Item | Value |
| --- | --- |
| Opening range | 1,003 to 1,015 |
| Entry / stop / target | 1,016 / 1,009 / 1,030 |
| Shares | 357 |
| Win (net of costs) | ≈ +₹4,822 |
| Loss (with costs) | ≈ −₹2,669 |

### Why costs and noise decide everything

A single trade looks fine. The trouble is volume of trades. If you take several trades a day, costs of 3 to 7% of each trade's risk add up across hundreds of trades, and that drag alone can turn a small edge into a loss. Meanwhile most intraday moves are random, so a setup only works if it is applied to the few moments that are not random: a real catalyst, unusual volume, a clean break of a level. This is why the data is harsh. SEBI found that 7 in 10 individual intraday equity traders in India lost money in FY23, and a Brazilian study found that 97% of people who day traded for more than 300 days lost money.

### The rules around it

- **India:** intraday equity leverage is at most 5x. Intraday equity profits are generally taxed as speculative business income.
- **United States:** the old **pattern day trader** rule said a margin account making 4 or more day trades in 5 business days needed at least $25,000. As of December 2026, that is being replaced by an **intraday margin** standard that took effect on 4 June 2026, but brokers may phase it in until 20 October 2027, so check what your broker applies.

### How you will use this

- Prepare before the open: news, yesterday's high and low, and a short watchlist of stocks with a catalyst.
- Skip the first few minutes and let the opening range form.
- Only act on a clear break with volume, in the same direction as VWAP.
- Size every trade from the stop distance, never from the margin your broker offers.
- Set a maximum loss for the day (for example 2R) and stop trading when you hit it.
- Be flat before the close, then write the day up in your journal.

## Core idea

### What day trading is

A **day trader** uses intraday charts (1, 5 or 15-minute) to catch moves that play out over minutes to hours, and is **flat** (holds no positions) at the close. Compared with [[scalping]], trades are longer and targets bigger (tens of ticks, not one or two), and the trader relies more on chart structure than on reading the order book.

Why traders choose it:

- **No overnight risk.** News after the close (earnings, global moves, policy announcements) cannot gap your position against you.
- **Fast feedback.** Many trades per month means you find out quickly whether you have an edge.
- **Capital efficiency.** Brokers give more buying power for intraday positions because the exposure lasts only hours.

Why it is hard:

- **Costs** are paid many times a month (see [[trading-strategies]]).
- **Noise**: intraday moves are mostly random; an edge has to be found in a small part of them.
- **Competition** with professional desks and algorithms that trade the same levels.
- **Leverage** magnifies mistakes (see [[margin-and-leverage]]).

### Market sessions and the intraday rhythm

| Market | Pre-open | Regular session | Notes |
| --- | --- | --- | --- |
| NSE / BSE equities | 09:00 to 09:15 IST | 09:15 to 15:30 IST | Brokers auto square-off intraday (MIS) positions near the close, typically from about 15:15 to 15:25 (broker-specific) |
| NYSE / Nasdaq | Pre-market from 04:00 ET at many brokers | 09:30 to 16:00 ET | Extended hours have thinner liquidity and wider spreads |

Volume and volatility are usually highest in the first hour, quieter around midday, and pick up again into the close. Many day traders concentrate on the first 60 to 90 minutes.

### Common setups

**Opening range breakout (ORB).** Mark the high and low of the first N minutes (often 15 or 30). Buy if price breaks above the **opening range high**, sell short if it breaks below the low. Stop at the other side of the range or its midpoint. The idea: the open absorbs overnight orders, and a clean break shows which side won. Works best on days with a catalyst; fails often on quiet, range-bound days (a **fakeout**).

**VWAP strategies.** **VWAP** = cumulative (typical price × volume) / cumulative volume, reset each day, where typical price = (high + low + close) / 3. Institutions often benchmark execution against it, so it acts as an intraday fair value.

- **VWAP trend pullback**: in a strong up day (price above a rising VWAP), buy pullbacks to VWAP with a stop just below.
- **VWAP reclaim / loss**: price crosses back above VWAP after trading below it, signalling a change in intraday control.
- **VWAP mean reversion**: on range days, fade moves that stretch far from VWAP, targeting a return toward it (see [[trend-following-and-mean-reversion]]).

**Momentum on news ("stocks in play").** Trade only stocks with unusual volume and a catalyst (results, a large order win, an index event), because ordinary stocks on ordinary days are mostly noise.

```mermaid
flowchart TD
  A["Pre-market: news, levels, watchlist"] --> B["First 15 min: mark opening range, no trades"]
  B --> C{"Break of range with volume?"}
  C -->|"yes, above VWAP"| D["Long: stop at range mid, target 2R"]
  C -->|"no clear break"| E["Wait for VWAP pullback or skip"]
  D --> F{"Daily loss limit hit?"}
  E --> F
  F -->|"yes"| G["Stop trading for the day"]
  F -->|"no"| H["Manage trades, exit all before close"]
  H --> I["Journal and review"]
  G --> I
```

```chart
title: Opening range breakout with VWAP
caption: The first 30 minutes set the opening range. A break above it while price holds above VWAP is a long signal; a fall back inside the range is the exit.
path: [[0,100],[3,102],[6,99.5],[10,101.8],[13,100.4],[17,103.6],[35,107],[48,106],[59,108]]
bars: 60
noise: 0.04
volumeBoost: { "0": 2.8, "1": 2.2, "2": 1.8, "3": 1.5, "16": 2.2, "17": 2.6 }
zones: [{ from: 99.3, to: 102.3, start: 0, end: 11, label: Opening range, kind: neutral }]
indicators: [vwap, volume]
marks: [{ at: 17, text: Breakout, pos: above, kind: bull }]
```


### Leverage and margin rules

**India.** Intraday equity positions (the **MIS** product at many brokers) can use leverage, but since SEBI's peak-margin framework was fully phased in (September 2021), the maximum intraday leverage on equity cash is **5x**: you must have at least 20% of the position value (or the exchange's VaR + ELM margin, if higher) as margin. F&O positions need full exchange margin (SPAN + exposure) whether intraday or overnight. Intraday equity profits are generally taxed as **speculative business income**, and F&O as **non-speculative business income** (see [[taxes-and-regulation]]).

**United States: the PDT rule and its replacement.**

- **Old rule (FINRA Rule 4210):** a **pattern day trader** was a margin customer who made 4 or more day trades within 5 business days (if these were over 6% of their trades). Such accounts needed at least **$25,000** in equity, and below that, day trading was restricted. Cash accounts avoided PDT but could only trade with **settled funds**.
- **New rule:** FINRA Regulatory Notice 26-10 (April 2026) announced that the SEC approved replacing the day-trading margin rules, including the PDT designation and the $25,000 minimum, with an **intraday margin** standard: firms must ensure accounts meet margin requirements on an intraday basis, and accounts that repeatedly fail to cover intraday deficits face a 90-day restriction. The rule took effect on **4 June 2026**, but brokers may phase it in until **20 October 2027**, so the date it applies to you depends on your broker.

### Routine

A professional-style day has structure: pre-market preparation (news, levels from the previous day, a watchlist of at most a handful of instruments), a defined trading window, a **max daily loss** (for example 2R or 1% of equity) after which you stop, and an end-of-day review in the [[trading-journal]].

## Example

### 1. Opening range and VWAP in pandas

Hypothetical 5-minute bars for an NSE stock. The opening range is the first 15 minutes (three bars). A long signal is a close above the opening range high **and** above VWAP.

```python
import pandas as pd

# Hypothetical 5-minute bars for one NSE stock (prices in INR), 09:15 onward
bars = pd.DataFrame({
    "time":   ["09:15", "09:20", "09:25", "09:30", "09:35", "09:40", "09:45"],
    "high":   [1012.0, 1015.0, 1014.0, 1016.5, 1019.0, 1021.0, 1020.0],
    "low":    [1003.0, 1008.0, 1009.5, 1011.0, 1015.5, 1017.0, 1016.0],
    "close":  [1010.0, 1013.0, 1012.0, 1016.0, 1018.5, 1019.5, 1017.0],
    "volume": [90_000, 60_000, 40_000, 70_000, 85_000, 50_000, 30_000],
})

# Opening range = first 15 minutes = first three 5-minute bars
or_high = bars["high"].iloc[:3].max()
or_low = bars["low"].iloc[:3].min()

# VWAP = cumulative(typical price x volume) / cumulative(volume)
typical = (bars["high"] + bars["low"] + bars["close"]) / 3
bars["vwap"] = ((typical * bars["volume"]).cumsum() / bars["volume"].cumsum()).round(2)

# Long signal: a bar after the opening range closes above OR high and above VWAP
after = bars.index >= 3
bars["long_signal"] = after & (bars["close"] > or_high) & (bars["close"] > bars["vwap"])

print(f"Opening range: high={or_high}, low={or_low}")
print(bars[["time", "close", "vwap", "long_signal"]].to_string(index=False))
```

Expected output:

```text
Opening range: high=1015.0, low=1003.0
 time  close    vwap  long_signal
09:15 1010.0 1008.33        False
09:20 1013.0 1009.80        False
09:25 1012.0 1010.23        False
09:30 1016.0 1011.38         True
09:35 1018.5 1012.93         True
09:40 1019.5 1013.72         True
09:45 1017.0 1014.00         True
```

Check the first VWAP by hand: typical price = (1012 + 1003 + 1010) / 3 = 1008.33, and with only one bar VWAP equals it. The first signal is the 09:30 bar; in a real system you would act once, at that bar's close or the next bar's open, not on every `True`.

### 2. Sizing the trade and counting costs

Account: ₹5,00,000. Rule: risk 0.5% per day trade = ₹2,500.

- Entry 1,016; stop at the opening range midpoint (1,015 + 1,003) / 2 = 1,009
- Risk per share = 1,016 − 1,009 = ₹7
- Quantity = 2,500 / 7 = 357.1, round down to **357 shares**
- Position value = 357 × 1,016 = ₹3,62,712, within cash, so no leverage is needed (5x intraday leverage would allow up to ₹25,00,000, which is exactly the temptation to avoid)
- Target 2R = 1,016 + 2 × 7 = **1,030**; profit if hit = 357 × 14 = ₹4,998

Approximate costs if the target is hit (illustrative 2026 rates; your contract note is the authority):

| Item | Calculation | Approx. ₹ |
| --- | --- | --- |
| Brokerage | ₹20 × 2 orders | 40.00 |
| STT (0.025% on sell) | 0.00025 × 357 × 1,030 = 0.00025 × 3,67,710 | 91.93 |
| Exchange charges (~0.003% of turnover) | 0.00003 × 7,30,422 | 21.91 |
| Stamp duty (0.003% on buy) | 0.00003 × 3,62,712 | 10.88 |
| GST (18% on brokerage + exchange charges) | 0.18 × 61.91 | 11.14 |
| Total | | **≈ 176** |

Net ≈ ₹4,998 − ₹176 = ₹4,822 (before income tax). On a losing trade (−₹2,499) costs add roughly another ₹170, so the real loss is about 1.07R. Over hundreds of trades, that 3 to 7% cost drag per trade is the difference between a working system and a losing one.

### 3. US version: the same idea, different rules

Hypothetical US stock, $50,000 margin account, risk 0.5% = $250. Entry $80.40 on an opening range break, stop $79.90 (risk $0.50), so 500 shares ($40,200). Under the old PDT rule, this account was above $25,000 and could day trade freely; a $15,000 account making a fourth day trade in five days would have been flagged. Under the new intraday margin rule (effective from 4 June 2026, phased in by broker), the test is instead whether the position fits the account's intraday margin, so check how your broker has implemented it.

## Pitfalls

- **Trading the first minutes blindly.** The open has the widest spreads and the most fakeouts. Many traders wait for the opening range to form.
- **Using maximum leverage because it is offered.** 5x leverage turns a 2% adverse move into a 10% account loss. Size from the stop (see [[position-sizing]]), not from available margin.
- **No daily loss limit.** Most account blow-ups are one terrible day of revenge trading. Set a hard stop for the day and honour it.
- **Turning a day trade into an investment.** Converting a losing intraday position to delivery "to wait for recovery" breaks the strategy and its risk limits.
- **Relying on broker auto square-off.** It happens at the broker's chosen time and market price, may carry a fee, and can fill badly. Exit on your own terms.
- **Assuming US PDT rules are still the same.** From June 2026 the $25,000 rule is being replaced, but brokers phase in at different dates and may set their own stricter limits.

> **Note:** The best-known study of persistent day traders (Chague, De-Losso and Giovannetti, Brazil 2013 to 2015) found that 97% of individuals who day traded for more than 300 days lost money, and only about 1% earned more than the minimum wage. SEBI's July 2024 study found 7 in 10 Indian intraday equity traders lost money in FY23, rising to 80% for those making more than 500 trades a year.

## Revision questions

<details>
<summary>What defines a day trade, and what is its main risk advantage over swing trading?</summary>

A day trade is opened and closed within the same session, so the trader is flat at the close. The advantage is no overnight gap risk from news released while the market is shut.

</details>

<details>
<summary>How is VWAP calculated, and why do day traders watch it?</summary>

VWAP = cumulative (typical price × volume) / cumulative volume from the session's open, with typical price = (high + low + close) / 3. Institutions benchmark execution against it, so it acts as an intraday fair value: price above a rising VWAP suggests buyers in control, and VWAP often acts as support or resistance.

</details>

<details>
<summary>Describe an opening range breakout and where its stop usually goes.</summary>

Mark the high and low of the first N minutes (often 15 or 30). Go long on a break above the range high (or short below the low), ideally with volume and in the direction of VWAP. The stop typically sits at the range midpoint or the opposite side of the range.

</details>

<details>
<summary>What is the maximum intraday leverage on Indian equity cash, and why?</summary>

5x, because since the peak-margin framework was fully phased in from September 2021, brokers must collect at least 20% of position value (or VaR + ELM, if higher) as upfront margin, even for intraday trades.

</details>

<details>
<summary>What did the US pattern day trader rule require, and what changed in 2026?</summary>

A margin customer making 4 or more day trades in 5 business days (over 6% of their trades) was a pattern day trader and needed at least $25,000 equity. FINRA Regulatory Notice 26-10 replaced this with intraday margin standards effective 4 June 2026, with brokers allowed to phase it in until 20 October 2027.

</details>

<details>
<summary>Your entry is 1,016, stop 1,009, and you risk ₹2,500. How many shares, and what is the 2R target?</summary>

Risk per share = 7, so 2,500 / 7 = 357 shares (rounded down). The 2R target is 1,016 + 14 = 1,030.

</details>

## Related

- [[trading-strategies]]
- [[scalping]]
- [[volume-analysis]]
- [[margin-and-leverage]]
- [[position-sizing]]
- [[trading-psychology]]
