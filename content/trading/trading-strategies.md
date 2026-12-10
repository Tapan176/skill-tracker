---
title: "Trading strategies: an overview"
summary: "The map of trading styles by holding period (scalping, day, swing, position), what an edge is, and the six things every complete strategy must specify: market, setup, entry, exit, sizing and filters."
parent: null
order: 80
level: beginner
tags: [trading, strategies, edge, trading-plan]
updated: 2026-12-09
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/swing-trading
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/day-trading-your-dollars-at-risk
  - https://www.sebi.gov.in/media-and-notifications/press-releases/sep-2024/updated-sebi-study-reveals-93-of-individual-traders-incurred-losses-in-equity-fando-between-fy22-and-fy24-aggregate-losses-exceed-1-8-lakh-crores-over-three-years_86906.html
  - https://www.sebi.gov.in/media-and-notifications/press-releases/jul-2024/sebi-study-finds-that-7-out-of-10-individual-intraday-traders-in-equity-cash-segment-make-losses_84948.html
  - https://www.cmegroup.com/education/courses/trading-and-analysis/trend-vs-anti-trend.html
  - https://www.aqr.com/Insights/Research/Journal-Article/A-Century-of-Evidence-on-Trend-Following-Investing
---

## TL;DR

A **trading strategy** is a written set of rules that says exactly what you trade, when you enter, when you exit, and how much you risk. Strategies are usually grouped by **holding period**: scalping (seconds to minutes), day trading (within one session), swing trading (days to weeks) and position trading (weeks to months). The shorter the holding period, the more trades you make and the more **costs** eat into any **edge** (a real, repeatable statistical advantage). Most retail traders do not have an edge after costs, so the honest starting point is: write the rules down, test them, size small, and measure.

## Explained simply

### The problem, before any jargon

Most people start trading with an idea rather than a plan: "buy good stocks", "follow the trend", "buy the dip". Then each decision is made in the moment. Buy here? Sell now? Hold a bit longer? Add more? Because every trade is decided differently, there is no way to tell afterwards whether you lost money because the idea is bad, because you broke your own idea, or just because of bad luck. You cannot fix what you cannot measure.

A **trading strategy** solves this. It is a written set of rules precise enough that two people given the same rules and the same chart would place exactly the same trades. Once the rules are fixed, you can test them, count the results and decide honestly whether they work.

### The picture to keep in your head

Think of a strategy as a **recipe**, and trading styles as different kinds of **restaurant**.

A recipe that says "add some spice and cook until done" is useless. A real recipe says what ingredients, how much, at what temperature, for how long, and what to do if it burns. A complete trading strategy has six parts in the same spirit:

1. **Universe** (which ingredients): what you trade, for example Nifty 100 stocks with enough daily trading.
2. **Setup** (the conditions before you start cooking): what must already be true, for example "price above a rising 50-day average and pulled back for 3 to 6 days".
3. **Entry trigger** (the moment you turn the stove on): the exact event that makes you act, such as "close above yesterday's high".
4. **Exit rules** (when to take it off the heat): a **stop** where you admit you are wrong, a profit **target**, and often a **time stop** ("out after 10 days regardless").
5. **Position sizing** (portion size): how much to buy, usually set so a stopped-out trade loses a fixed slice of the account, such as 1%.
6. **Filters** (days the kitchen stays closed): when to stand aside, for example just before a company's earnings.

The restaurants are the styles, grouped by how long you hold a trade (the **holding period**):

- **Scalping** is a street-food stall: thousands of tiny sales lasting seconds to minutes. Each earns a sliver, so rent (costs) decides everything.
- **Day trading** is a lunch café: open in the morning, closed and cleaned by evening, nothing in the fridge overnight.
- **Swing trading** is a bakery taking orders for a few days ahead. Fewer, bigger sales, but a power cut overnight (a price **gap** between one day's close and the next day's open) can ruin a batch.
- **Position trading** is a winery: a handful of big decisions held for weeks to months, and you must survive bad seasons.

Finally, the **edge** is whether the restaurant makes more than it spends across a thousand customers. One great night proves nothing.

### Step by step: does this strategy have an edge?

First, one unit. Traders measure everything in **R**, the amount you risk on a trade. Buy at ₹1,000 with a stop at ₹960, and 1R is ₹40 per share. A 2R target is ₹1,080. Measuring in R lets you compare trades of any size.

Now suppose you paper-trade a swing strategy 100 times and record:

- 42 wins, averaging +2.0R
- 58 losses, averaging −1.0R
- costs (brokerage, taxes, slippage) averaging 0.1R per trade

The yardstick is **expectancy**: the average result per trade.

| Step | Calculation | Result |
| --- | --- | --- |
| 1. What wins contribute | 0.42 × 2.0 | +0.84R |
| 2. What losses cost | 0.58 × 1.0 | −0.58R |
| 3. Gross expectancy | 0.84 − 0.58 | +0.26R |
| 4. Subtract costs | 0.26 − 0.10 | +0.16R per trade |
| 5. Into money (1R = 1% of ₹5,00,000 = ₹5,000) | 0.16 × 5,000 | about ₹800 per trade |
| 6. Over a year of 60 trades | 800 × 60 | about ₹48,000 before tax |

Two lessons. The strategy wins less than half the time and is still positive, so win rate alone tells you nothing. And this only holds if the edge is real and continues, which is why you test on many trades before trusting it.

### Why short holding periods are so hard

Every round trip (buy, then sell) pays costs: brokerage, taxes such as India's Securities Transaction Tax (**STT**), exchange fees and the **bid-ask spread** (the gap between the best buying and selling price). Costs scale with the *number* of trades, while the move you capture per trade shrinks as holding time shrinks.

In a made-up comparison, a scalper capturing 0.04% per trade and paying 0.035% in costs loses 88% of the gross edge to costs, so a hair more slippage turns the strategy negative. A position trader capturing 6% per trade and paying 0.12% barely notices. On short charts, most price movement is also random noise, so short-term styles need a higher hit rate or sharper execution just to survive.

### Where an edge can come from

If you cannot name the source, suspect the edge is an accident of testing:

- **Behavioural**: other traders under- or over-react, which trend following and mean reversion try to exploit.
- **Structural**: someone must trade for reasons other than profit, like index funds rebalancing or hedgers rolling futures.
- **Risk premia**: being paid to hold a risk others avoid, which can mean rare but large losses.
- **Speed**: faster data and execution; realistically out of reach for retail traders.

### The honest base rate

India's market regulator SEBI found in September 2024 that 93% of over one crore individual equity futures and options traders lost money between FY22 and FY24, with aggregate losses above ₹1.8 lakh crore. A July 2024 SEBI study found 7 out of 10 individual intraday traders in the cash market lost money in FY23. Losing is the default outcome, so a strategy has to beat both costs and the people on the other side of each trade.

### How you will use this

- Write all six parts down before risking money. If any part says "use judgement", it is not finished.
- Pick a style that fits your life: day trading NSE equities needs you at a screen from 09:15 to 15:30 IST; with a day job, swing or position trading is realistic.
- Test with costs included, then paper trade, then trade small with real money, and keep a journal.
- Judge results in R over 30 to 100 trades, not after three losses.
- Compare your results with simply buying and holding the index; in a strong bull market almost any buying rule looks clever.

## Core idea

### What a strategy is (and is not)

A strategy is not "buy good stocks" or "follow the trend". Those are ideas. A strategy is precise enough that two people given the same rules and the same chart would place the same trades. If you cannot write it as a checklist (or as code), it is not yet a strategy.

A complete strategy specifies six things:

| Component | Question it answers | Example (swing pullback) |
| --- | --- | --- |
| **Universe / market** | What do I trade? | Nifty 100 stocks with average daily value above ₹50 crore |
| **Setup** | What conditions must be true before I even look for an entry? | Price above a rising 50-day moving average; pulled back 3 to 6 days |
| **Entry trigger** | What exact event makes me buy or sell? | Close above the previous day's high |
| **Exit rules** | When do I get out, in profit and in loss? | Stop below the pullback low; target 2R; time stop after 10 days |
| **Position sizing** | How much? | Risk 1% of capital per trade (see [[position-sizing]]) |
| **Filters** | When do I stand aside? | No entries the day before earnings; no trades if Nifty is below its 200-day average |

The term **R** (one unit of risk) appears everywhere: if you buy at ₹1,000 with a stop at ₹960, then 1R = ₹40 per share. A 2R target is ₹1,080. Measuring results in R makes trades of different sizes comparable (see [[risk-reward-and-expectancy]]).

### Edge

An **edge** is a reason your trades should make money on average over many repetitions, after all costs. It is measured by **expectancy**:

`Expectancy per trade = (win rate × average win) − (loss rate × average loss) − costs`

Edges come from a few broad sources:

- **Behavioural**: other participants under- or over-react (the basis of trend following and mean reversion; see [[trend-following-and-mean-reversion]]).
- **Structural**: someone must trade for non-profit reasons (index rebalancing, hedgers rolling futures, forced liquidations).
- **Risk premia**: you get paid for holding a risk others avoid (for example, selling insurance-like options, which also carries large tail risk).
- **Speed or information**: faster data and execution. This is the domain of high-frequency firms; retail traders essentially cannot compete here.

If you cannot name which of these your strategy exploits, be suspicious that the "edge" is a backtest accident (see [[backtesting-pitfalls]]).

### Styles by holding period

| Style | Typical hold | Trades per year (rough) | Main chart | Main enemy | Overnight risk |
| --- | --- | --- | --- | --- | --- |
| [[scalping]] | Seconds to minutes | Thousands | Tick, 1-minute, order book | Costs and slippage | None |
| [[day-trading]] | Minutes to hours, flat by close | Hundreds | 1 to 15-minute | Costs, noise, overtrading | None |
| [[swing-trading]] | 2 days to a few weeks | Tens | Daily (4-hour for timing) | Gaps, false breakouts | Yes |
| [[position-trading]] | Weeks to months | A handful to ~20 | Weekly and daily | Long drawdowns, patience | Yes, plus event risk |

Two rules of thumb fall out of the table:

1. **Costs scale with frequency.** Every round trip pays brokerage, taxes such as India's **STT** (Securities Transaction Tax), exchange fees and the **bid-ask spread**. A scalper paying 0.03% per round trip 2,000 times a year pays 60% of traded value in costs; a position trader doing 12 trades pays well under 2%.
2. **Noise shrinks with timeframe.** On a 1-minute chart most movement is random. On a weekly chart, trends driven by fundamentals and fund flows have more room to show through. Shorter styles need a much higher hit rate or tighter execution to survive.

Strategies are also grouped by **logic**, which cuts across holding periods: **trend following / momentum** (buy strength, sell weakness), **mean reversion** (fade stretched moves back to an average), **breakout** (trade the escape from a range), **carry** (earn a yield difference) and **event-driven** (earnings, index inclusions). [[algorithmic-trading]] is not a separate style; it is a way of executing any of these with code.

```mermaid
flowchart LR
  I["Idea or observation"] --> R["Write precise rules"]
  R --> B["Backtest with costs"]
  B -->|"no edge"| X["Discard or rethink"]
  B -->|"edge after costs"| P["Paper trade / forward test"]
  P --> S["Trade small, real money"]
  S --> J["Journal and review"]
  J -->|"still working"| G["Scale up slowly"]
  J -->|"degrading"| R
```

### The honest base rates

Regulators have measured how retail traders actually do:

- **SEBI, September 2024**: 93% of over one crore individual equity F&O traders lost money between FY22 and FY24, with aggregate losses above ₹1.8 lakh crore including transaction costs.
- **SEBI, July 2024**: 7 out of 10 individual intraday traders in the equity cash segment made losses in FY23.
- The US SEC's investor guidance "Day Trading: Your Dollars at Risk" warns that day traders typically suffer severe financial losses in their first months of trading.

These numbers do not mean trading is impossible. They mean the default outcome is losing, and that a strategy has to beat costs and the other side of every trade, which is often a professional.

## Example

### 1. Writing a complete strategy spec

Here is a hypothetical swing strategy written as a checklist. It is an illustration of the format, not a recommendation.

```text
Name:        Pullback in uptrend (daily)
Universe:    Nifty 100 stocks; S&P 500 stocks for the US version
Setup:       Close > 50-day SMA, 50-day SMA rising over 20 days,
             close has fallen 3+ days and is below the 20-day SMA
Entry:       Buy-stop 0.1% above the setup day's high, valid next day only
Stop:        Below the lowest low of the pullback
Target:      2R; if not hit, exit at the close of day 10 (time stop)
Sizing:      Risk 1% of account equity per trade
Filters:     No entry if earnings are within 5 trading days;
             max 4 open positions; skip if index < its 200-day SMA
Review:      Weekly journal; stop trading the system after a 10R drawdown
```

### 2. Expectancy arithmetic

Suppose 100 paper trades of this system gave: 42 wins averaging +2.0R, 58 losses averaging −1.0R, and costs averaging 0.1R per trade.

- Gross: 0.42 × 2.0 − 0.58 × 1.0 = 0.84 − 0.58 = **+0.26R per trade**
- Net: 0.26 − 0.10 = **+0.16R per trade**
- With 1R = 1% of a ₹5,00,000 account = ₹5,000, that is about ₹800 per trade before tax, or ₹48,000 over 60 trades in a year, if the edge is real and persists.

Notice the strategy wins less than half the time and is still positive. Win rate alone tells you nothing.

### 3. Why frequency and costs interact

This pandas snippet compares hypothetical styles. Gross edge is the average move captured per trade; cost is the round-trip cost, both as a percentage of the position's value.

```python
import pandas as pd

# Hypothetical average gross edge per trade and round-trip cost, both in % of trade value
styles = pd.DataFrame({
    "style": ["scalping", "day trading", "swing", "position"],
    "trades_per_year": [2500, 500, 60, 12],
    "gross_edge_pct": [0.04, 0.15, 1.50, 6.00],   # average move captured per trade
    "cost_pct": [0.035, 0.05, 0.12, 0.12],        # brokerage + taxes + slippage, round trip
})
styles["net_edge_pct"] = styles["gross_edge_pct"] - styles["cost_pct"]
styles["cost_share_of_edge"] = (styles["cost_pct"] / styles["gross_edge_pct"]).round(2)
styles["costs_per_year_pct"] = styles["trades_per_year"] * styles["cost_pct"]  # % of position value, summed
print(styles.to_string(index=False))
```

Expected output:

```text
      style  trades_per_year  gross_edge_pct  cost_pct  net_edge_pct  cost_share_of_edge  costs_per_year_pct
   scalping             2500            0.04     0.035         0.005                0.88               87.50
day trading              500            0.15     0.050         0.100                0.33               25.00
      swing               60            1.50     0.120         1.380                0.08                7.20
   position               12            6.00     0.120         5.880                0.02                1.44
```

In this made-up scenario the scalper's costs consume 88% of the gross edge, so a tiny increase in slippage flips the strategy negative. The position trader barely notices costs. This is the single most important reason short-horizon retail trading is so hard.

## Pitfalls

- **Strategy hopping.** Switching systems after three losses guarantees you never learn whether any of them works. Decide in advance how many trades (often 30 to 100) and what drawdown will count as evidence.
- **Vague rules.** "Buy near support" invites hindsight. Define support numerically or do not use it.
- **Ignoring costs and slippage.** Paper results without realistic costs flatter short-term strategies the most.
- **Choosing a style that does not fit your life.** Day trading needs you at a screen during market hours (09:15 to 15:30 IST for NSE equities). If you have a day job, swing or position trading is the realistic choice.
- **Confusing a bull market with an edge.** Almost any long-only rule made money in a strong rising market. Compare against simply buying and holding the index.
- **Overfitting.** Adding filters until the backtest looks perfect produces a strategy that fits the past and fails live (see [[backtesting-pitfalls]]).

> **Note:** A strategy without a position-sizing rule and a maximum-loss rule is incomplete. Most blown-up accounts had entries that were fine; what failed was size and the refusal to exit.

## Revision questions

<details>
<summary>What six components must a complete trading strategy specify?</summary>

Universe (what you trade), setup (conditions that must hold first), entry trigger, exit rules (stop, target and time exits), position sizing, and filters (when to stand aside). If any of these is left to "feel", the results cannot be tested or repeated.

</details>

<details>
<summary>What is an edge, and how is it measured?</summary>

An edge is a repeatable reason your trades make money on average after costs. It is measured by expectancy: win rate × average win − loss rate × average loss − costs per trade, ideally in R-multiples over a large sample of trades.

</details>

<details>
<summary>Why do costs matter more for scalpers than for position traders?</summary>

Costs are paid on every round trip, so they scale with trade count, while the gross move captured per trade is tiny for a scalper. Costs can be most of a scalper's gross edge but only a few percent of a position trader's.

</details>

<details>
<summary>A system wins 35% of trades. Can it be profitable? Show with numbers.</summary>

Yes, if winners are large enough. With an average win of 3R and average loss of 1R: 0.35 × 3 − 0.65 × 1 = 1.05 − 0.65 = +0.40R per trade before costs.

</details>

<details>
<summary>What did SEBI's September 2024 study find about individual F&O traders?</summary>

93% of over one crore individual equity F&O traders made losses over FY22 to FY24, with aggregate losses exceeding ₹1.8 lakh crore including transaction costs. It is strong evidence that the default retail outcome in leveraged derivatives is a loss.

</details>

## Related

- [[scalping]]
- [[day-trading]]
- [[swing-trading]]
- [[position-trading]]
- [[trend-following-and-mean-reversion]]
- [[risk-reward-and-expectancy]]
