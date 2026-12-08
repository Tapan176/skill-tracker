---
title: "Scalping"
summary: "Trading for tiny price moves held for seconds to minutes. Why costs, spread and execution speed dominate everything, the order-flow basics scalpers watch, and why the style is so hard for retail traders."
parent: trading-strategies
order: 10
level: advanced
tags: [trading, scalping, order-flow, execution, costs]
updated: 2026-12-08
sources:
  - https://www.nasdaq.com/glossary/s/scalp
  - https://corporatefinanceinstitute.com/resources/wealth-management/scalping-day-trading-technique
  - https://www.sebi.gov.in/media-and-notifications/press-releases/jul-2024/sebi-study-finds-that-7-out-of-10-individual-intraday-traders-in-equity-cash-segment-make-losses_84948.html
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/day-trading-your-dollars-at-risk
  - https://www.icicidirect.com/ilearn/futures-and-options/articles/stt-changes-in-budget-2026-what-f-o-traders-should-know
  - https://www.sec.gov/files/algo_trading_report_2020.pdf
---

## TL;DR

**Scalping** means taking many very short trades, held for seconds to a few minutes, to capture moves of a few **ticks** (the smallest price increment). Because each gross profit is tiny, **transaction costs**, the **bid-ask spread** and **slippage** decide whether you win or lose. Scalpers read the **order book** and the flow of trades rather than chart patterns. It is the hardest style for retail traders: you compete directly with market makers and high-frequency firms that have faster connections, lower costs and better data.

## Core idea

### What a scalper is trying to do

A scalper tries to buy slightly below where the price will be in the next minute (or sell slightly above), dozens to hundreds of times a day, and get out quickly. The trade idea usually comes from short-term **order flow**: who is aggressively buying or selling right now, and where large resting orders sit.

Key terms:

- **Tick size**: the minimum price step. most US stocks priced above $1 are quoted in $0.01 ticks (an SEC rule adopted in 2024 adds a half-cent tick for some of the most liquid stocks); NSE equities use price-band-based tick sizes starting at ₹0.01 (exchanges revise these bands, so check the current circular).
- **Bid / ask (offer)**: the best price a buyer is willing to pay / a seller is willing to accept. The difference is the **spread**.
- **Order book (Level 2 / market depth)**: all resting **limit orders** at each price. NSE shows the top 5 levels to most retail users; some platforms offer 20-level depth.
- **Time and sales (the tape)**: the stream of executed trades with price, size and time.
- **Aggressor**: the side that crosses the spread with a market or marketable order. Many aggressive buys hitting the ask is **buying pressure**.
- **Liquidity**: how much you can trade without moving the price. Scalping only works in very liquid instruments (index futures, the most active large-cap stocks, major forex pairs, large crypto pairs).
- **Slippage**: the difference between the price you expected and the price you got.
- **Adverse selection**: your limit order is more likely to fill exactly when the price is about to move against you, because informed traders are taking your liquidity.

### How costs dominate

Every round trip (buy then sell) pays:

| Cost | What it is | Notes |
| --- | --- | --- |
| Brokerage | Fee per order | Often ₹20 or 0.03% per order at Indian discount brokers; $0 commission at many US brokers (paid partly via **payment for order flow**) |
| Spread | Buying at the ask, selling at the bid | One full spread per round trip if you use market orders both ways |
| Taxes and levies | India: STT, stamp duty, exchange charges, SEBI fee, 18% GST on fees; US: small SEC and FINRA fees on sales | Indian STT on **futures** is 0.05% of sell value and on **intraday equity** 0.025% of sell value (rates from 1 April 2026 for F&O; check the current schedule) |
| Slippage | Worse fill than intended | Grows in fast markets and when stops trigger |

With a target of a few ticks, these costs can equal or exceed the expected gross profit. A scalper's strategy is really a cost-management strategy.

### Order flow basics

Scalpers typically watch:

1. **Imbalance at the top of the book**: much larger size on the bid than on the ask suggests short-term upward pressure (but large orders are often cancelled; this is called **spoofing** when done deliberately, and it is illegal).
2. **Absorption**: aggressive sellers keep hitting a bid level and it does not break, suggesting a large buyer is soaking up supply.
3. **Tape speed**: a sudden burst of aggressive buys can precede a short move.
4. **Key levels**: round numbers, the day's high and low, **VWAP**, and the opening range, where many orders cluster (see [[support-and-resistance]] and [[volume-analysis]]).

```mermaid
sequenceDiagram
  participant S as Scalper
  participant B as Order book
  participant M as Other traders
  S->>B: Limit buy at bid 100.00
  M->>B: Aggressive sell hits the bid
  B-->>S: Filled at 100.00
  S->>B: Limit sell at 100.05, a one tick target
  alt Buyers step in
    M->>B: Aggressive buy lifts the offer
    B-->>S: Filled at 100.05, plus 1 tick minus costs
  else Price drops
    S->>B: Market sell to cut the loss
    B-->>S: Filled at 99.95 or worse, minus 1 tick minus costs
  end
```

### Why it is so hard for retail

- **Speed**: professional firms co-locate servers in the exchange data centre and react in microseconds. A retail order through a mobile app takes tens to hundreds of milliseconds. You are always last in the queue for the best opportunities.
- **Costs**: market makers often earn exchange rebates and pay far lower fees; a retail scalper pays full brokerage and taxes on every trade.
- **Adverse selection**: when your passive order fills, it is often because someone faster knows the price is moving.
- **Psychology and fatigue**: hundreds of decisions a day under time pressure lead to errors and revenge trading (see [[trading-psychology]]).
- **Evidence**: SEBI's July 2024 study found that 7 out of 10 individual intraday traders in NSE's equity cash segment lost money in FY23. Among those making more than 500 trades a year, 80% lost money, and loss-makers paid trading costs equal to a further 57% of their trading losses.

Some retail scalping does persist, mostly by very disciplined traders in a single liquid instrument with low costs, but it is a full-time skill, not a side activity.

## Explained simply

Imagine a crowded vegetable market where the price of onions wobbles by a few paise every minute. A scalper stands at the stall, buys a sack when a seller is desperate to dump, and resells it seconds later when a buyer arrives, pocketing 5 paise a kilo.

Now add the catches:

- The market charges an entry fee every time you buy or sell (brokerage and taxes).
- There is a wholesaler next to you with a direct phone line to every farmer (the HFT firm). When a really good deal appears, he hears about it before you.
- When someone sells you a sack quickly and cheerfully, it is often because they know prices are about to fall (adverse selection).

Five paise of profit minus a four-paise fee is one paise. Get one sack wrong and you lose 20 paise, which wipes out 20 good trades. That is scalping in one picture.

## Example

### 1. Index futures: what costs mean in points

Hypothetical Nifty futures price: 25,000. NSE's Nifty lot size is 65 (revised effective 30 December 2025).

- Contract value = 25,000 × 65 = ₹16,25,000
- A 5-point scalp gross profit = 5 × 65 = ₹325
- STT alone on the sell side at 0.05% (rate effective 1 April 2026) = 0.0005 × 16,25,000 = **₹812.50**

STT alone is 812.50 / 65 = **12.5 points** of breakeven per round trip, before brokerage, exchange charges, GST, stamp duty and slippage. A 5-point scalp in Nifty futures loses money after tax. Because STT is charged per trade on traded value, any increase in it hurts high-frequency styles far more than slower ones.

### 2. A US stock: the spread as a cost

Hypothetical stock with bid $100.00 and ask $100.01, zero commission. You buy 500 shares at the ask and sell at the bid of a price 4 cents higher.

- Buy 500 × $100.01 = $50,005
- Price moves up: bid now $100.05. Sell 500 × $100.05 = $50,025
- Profit = $20, but the market moved 5 cents on the bid side and you captured only 4 cents per share: one cent per share ($5) went to the spread.
- If the market had moved 5 cents against you and you exited at the bid of $99.95: loss = 500 × ($100.01 − $99.95) = $30. The asymmetry ($20 win, $30 loss for the same 5-cent move) is the spread at work.

### 3. Simulating a scalper with no edge

This simulation shows what happens with a 50/50 coin-flip market (no edge), a 4-tick target and a 4-tick stop, at different costs.

```python
import numpy as np

rng = np.random.default_rng(42)

def scalp(n_trades, target_ticks, stop_ticks, cost_ticks, p_up=0.5):
    """Each trade: price random-walks 1 tick at a time until it hits target or stop."""
    results = []
    for _ in range(n_trades):
        pos = 0
        while -stop_ticks < pos < target_ticks:
            pos += 1 if rng.random() < p_up else -1
        results.append(pos - cost_ticks)   # P&L in ticks after costs
    return np.array(results)

for cost in [0.0, 0.5, 1.0]:
    r = scalp(20_000, target_ticks=4, stop_ticks=4, cost_ticks=cost)
    win_rate = (r > 0).mean()
    print(f"cost={cost:.1f} ticks  win rate={win_rate:.1%}  avg P&L/trade={r.mean():+.2f} ticks  total={r.sum():+,.0f} ticks")
```

Expected output:

```text
cost=0.0 ticks  win rate=50.0%  avg P&L/trade=-0.00 ticks  total=-56 ticks
cost=0.5 ticks  win rate=50.3%  avg P&L/trade=-0.48 ticks  total=-9,552 ticks
cost=1.0 ticks  win rate=50.0%  avg P&L/trade=-1.00 ticks  total=-20,072 ticks
```

With no edge, the average result is exactly minus the cost per trade, multiplied by a huge number of trades. A 50% win rate looks fine on a dashboard while the account bleeds. To be profitable, a scalper's real edge per trade must be larger than costs, and that gap is usually a fraction of a tick.

## Pitfalls

- **Ignoring the full cost stack.** Brokerage is the visible part; STT, spread and slippage are often bigger. Check your **contract note** (India) or trade confirmations for the real cost per trade.
- **Scalping illiquid instruments.** A wide spread means you start every trade several ticks behind. Stick to the most liquid contracts, at the most liquid times of day.
- **Wide stops, tiny targets.** "I'll take 3 ticks profit but give it 15 ticks room" needs an extremely high win rate; one loss erases five wins.
- **Holding losers "to get back to breakeven".** A scalp that becomes an intraday swing trade breaks the strategy and the risk model.
- **Trading on stale or delayed data.** Free charting data can lag. Scalping on delayed data is gambling.
- **Believing visible order book size.** Large resting orders can vanish instantly. Treat them as hints, not facts.
- **Overtrading after losses.** The fast pace makes **tilt** (emotional trading) very likely; use a hard daily loss limit.

> **Note:** If your average gross profit per trade is not clearly larger than your all-in cost per trade over a few hundred trades, you do not have a scalping edge. Measure it from your journal before increasing size.

## Revision questions

<details>
<summary>What is scalping, and what typically drives a scalper's entries?</summary>

Scalping is taking many very short trades (seconds to minutes) for moves of a few ticks. Entries are usually driven by short-term order flow: order book imbalances, aggressive buying or selling on the tape, absorption at a level, and reactions at key intraday levels such as VWAP or the day's high and low.

</details>

<details>
<summary>Why do costs matter more in scalping than in any other style?</summary>

The gross profit per trade is tiny, often a few ticks, while costs (brokerage, spread, taxes, slippage) are paid on every round trip. Costs can be a large fraction of, or larger than, the gross edge, and they are multiplied by hundreds or thousands of trades.

</details>

<details>
<summary>With Nifty futures at 25,000, a lot size of 65 and STT of 0.05% on the sell side, how many points does STT alone cost per round trip?</summary>

STT = 0.0005 × 25,000 × 65 = ₹812.50, which is 812.50 / 65 = 12.5 points. A scalp aiming for fewer than about 13 points loses money from STT alone, before other charges.

</details>

<details>
<summary>What is adverse selection, and why does it hurt passive scalpers?</summary>

Adverse selection means your resting limit order tends to get filled when better-informed or faster traders know the price is about to move against you. You get filled on the bad trades and miss the good ones, so the realised edge is worse than the order book suggested.

</details>

<details>
<summary>Give three reasons retail scalpers are at a structural disadvantage.</summary>

Slower execution than co-located HFT firms; higher costs per trade than market makers who may receive rebates; worse data (delayed or limited depth); and adverse selection on passive fills. Any three of these.

</details>

## Related

- [[trading-strategies]]
- [[day-trading]]
- [[how-markets-work]]
- [[order-types]]
- [[volume-analysis]]
- [[risk-reward-and-expectancy]]
