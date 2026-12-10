---
title: "Execution and slippage"
summary: "What it really costs to get filled: spread, slippage, market impact, partial fills and queue position, the market-vs-limit trade-off, implementation shortfall, how to measure your execution quality, and a realistic per-trade cost model for backtests, with a Python cost calculator."
parent: order-types
order: 10
level: intermediate
tags: [trading, execution, slippage, transaction-costs, backtesting, python]
updated: 2026-12-09
sources:
  - https://www.finra.org/rules-guidance/guidance/reports/2026-finra-annual-regulatory-oversight-report/best-execution
  - https://www.sec.gov/newsroom/press-releases/2018-253
  - https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/types-orders
  - https://www.icicidirect.com/ilearn/futures-and-options/articles/stt-changes-in-budget-2026-what-f-o-traders-should-know
  - https://www.sebi.gov.in/reports-and-statistics/research/jul-2024/study-analysis-of-intraday-trading-by-individuals-in-equity-cash-segment_84946.html
---

## TL;DR

The price on your screen is not the price you get. Between deciding to trade and being filled you pay the **spread**, suffer **slippage** from fast prices and thin books, may **move the price yourself** (market impact), and sometimes don't get filled at all. A market order buys certainty of execution at the cost of price; a limit order buys price at the cost of maybe missing the trade. **Implementation shortfall** adds all of this up against the price at the moment you decided. For short-term strategies these costs are often bigger than the edge, so measure them in your journal and put realistic numbers into every backtest.

## Explained simply

### The problem, before any jargon

Your chart says a stock is at ₹500. You click "buy" and your account shows you paid ₹500.11 a share. Nobody cheated you. The number on the chart is usually the last trade or a midpoint, not a price anyone is offering you right now. Between the moment you decide and the moment you own the shares, small costs pile up: the gap between buyers and sellers, prices moving while your order travels, your own order pushing the price, fees and taxes, and sometimes the part of the order that never fills at all.

Each cost looks tiny on one trade, often a few hundredths of a percent. But a short-term strategy also earns only a small amount per trade, so these costs can be the whole difference between a strategy that makes money and one that loses it. This topic is about naming those costs, measuring them and putting honest numbers into your tests.

### The picture to keep in your head

Think of selling a used car.

- If you need cash today, you drive to a dealer. The dealer buys from people at one price and sells to people at a higher price. The gap between those two prices is the **spread**. In a market, the best price buyers are offering is the **bid**, the best price sellers are asking is the **ask**, and halfway between them is the **mid price**. Selling instantly to the dealer is a **market order**: you are certain to be paid, but at the dealer's price, not the middle.
- If used-car prices are dropping while you drive across town, you get even less than you expected when you set out. That is **slippage**: the fill is worse than the price you expected because the market moved, your order was slow, or prices jumped (a **gap**).
- If you arrive with 50 identical cars, the dealer pays less per car because you are flooding the market. That is **market impact**: a big order uses up all the sellers (or buyers) at the best price and has to accept worse ones.
- Instead you could list the car online at your own price and wait. That is a **limit order**: you set the worst price you will accept. You may get a better price, or no buyer may come. The buyer who does show up quickly may know something about that model that you do not; your patient order tends to fill exactly when the price is about to move against you. That is **adverse selection**.
- The commission, paperwork fee and tax are the **explicit costs**: brokerage, exchange fees and, in India, taxes like STT and stamp duty.

Finally, the honest total bill is **implementation shortfall**: the difference between the price on the day you decided to sell and what actually landed in your account, counting fees and counting the cars you never managed to sell (**opportunity cost**).

Costs are usually written in **basis points (bps)**. One basis point is 0.01%, so 5 bps on a ₹1,00,000 trade is ₹50.

### Step by step: one market buy, by hand

Your signal fires when the mid is ₹499.80. By the time you send the order, the best bid is ₹499.90 and the best ask is ₹500.00, so the **arrival mid** is ₹499.95. You send a market buy for 1,000 shares. The sellers waiting in the **order book** (the list of everyone's resting orders) are:

| Ask price (₹) | Shares offered |
| --- | --- |
| 500.00 | 400 |
| 500.10 | 300 |
| 500.25 | 500 |

Your order takes the cheapest shares first, then moves up. This is called **walking the book**.

1. Take all 400 at ₹500.00: 400 × 500.00 = ₹2,00,000. Still need 600.
2. Take all 300 at ₹500.10: ₹1,50,030. Still need 300.
3. Take 300 of the 500 at ₹500.25: ₹1,50,075. Done.
4. Total paid: ₹5,00,105 for 1,000 shares, an **average fill** of ₹500.105.
5. Cost versus the arrival mid: (500.105 − 499.95) ÷ 499.95 ≈ **3.1 bps**, or ₹155 on the whole order. About 1 bp of that is simply the half-spread (₹500.00 versus ₹499.95); the rest is your order walking up the book.
6. Cost versus the decision price: (500.105 − 499.80) ÷ 499.80 ≈ **6.1 bps**, or ₹305. The extra 3 bps came from the price drifting while you hesitated.
7. Add brokerage and taxes from your broker's charge sheet, and you have the true cost of this one buy. Selling later costs a similar amount again.

Notice what each reference price tells you. Arrival mid isolates the cost of the order itself. Decision price also counts your delay. Neither is visible if you only look at the chart.

### Why a limit order is not free

A limit order at ₹500.00 would have bought only 400 shares immediately and saved most of that ₹155. But if the price then rose and the other 600 never filled, you missed the move on those shares. That missed profit is opportunity cost. If the stock later trades ₹1 higher, those 600 unfilled shares cost you ₹600 of missed gain, far more than the ₹155 you saved. Limit orders also wait in a **queue**: at the same price, earlier orders fill first (**price-time priority**), so the price touching your limit does not mean you were filled.

A common compromise is the **marketable limit order**: a limit placed a little beyond the current ask. It fills at once in normal conditions but refuses an absurd price if the book is thin or prices gap.

### Why size matters

For a small order in a busy stock, impact is close to zero because the shares at the best ask cover you. Once your order is bigger than what is visible at the top of the book, or more than roughly 1% of the stock's daily volume, you start eating into worse prices, as steps 2 and 3 showed. Large traders split such orders into pieces over time.

### How you will use this

- Log three prices for every trade: the decision price, the arrival mid and your average fill. Compute both slippage numbers in bps.
- In a backtest, charge each side half the spread plus slippage plus fees, and add taxes on the side where they apply. Never assume you trade at the mid or at a closing price you only learn afterwards.
- Compare your average profit per trade to your round-trip cost. If the profit is not comfortably larger, the strategy is unproven.
- In thin markets, at the open, or in cheap options, prefer limit or marketable limit orders over plain market orders.
- Track how often your limit orders fill. A low fill rate is a hidden cost.

## Core idea

### Where the money goes

[[order-types]] explained what each order does; [[how-markets-work]] showed how a market order "walks the book". This topic is about the *cost* of execution and how to measure and control it.

| Cost | What it is | Typical size (liquid large cap) | Typical size (illiquid stock or option) |
| --- | --- | --- | --- |
| **Spread cost** | Paying the ask to buy and hitting the bid to sell. A round trip at market costs one full spread | 1–5 bps | 20–200+ bps |
| **Slippage** | Fill worse than the price you expected (latency, fast markets, gaps) | 0–5 bps | Large and unpredictable |
| **Market impact** | Your own order moving the price, by taking liquidity and signalling demand | ~0 for small retail size | Can dominate |
| **Explicit costs** | Brokerage, exchange fees, regulatory fees, taxes (STT, stamp duty, GST in India) | Fixed per order or % | Same, but larger relative to tiny edges |
| **Opportunity cost** | Profit missed when an order is not filled or only partly filled | Hidden | Hidden |

A **basis point (bp)** is 0.01%. Costs are easiest to compare in bps of the trade's value.

### Key terms

- **Mid price**: (best bid + best ask) ÷ 2. The usual "fair" reference at a moment.
- **Quoted spread**: ask − bid. **Half-spread**: what you pay versus mid on one side of a market order.
- **Effective spread**: 2 × |fill price − mid at order arrival|. Captures price improvement or slippage on top of the quoted spread.
- **Arrival price**: the mid price when your order reached the market (or when you decided). The most honest benchmark.
- **Price improvement**: a fill better than the quoted price (common in US retail routing, and on limit orders that cross a better price).
- **Partial fill**: only part of a limit order executes; the rest waits or expires.
- **Queue position**: where your limit order sits among others at the same price. Exchanges match by **price-time priority**: at a given price, earlier orders fill first.
- **Adverse selection**: your passive limit order tends to fill precisely when the price is about to move against you (someone better informed is happy to trade with you), and not fill when it would have been profitable.
- **Implementation shortfall (IS)**: the difference between a "paper" portfolio that trades instantly at the decision price with no costs and what you actually achieved. Introduced by André Perold (1988).

### Market vs limit: the core trade-off

```mermaid
flowchart TD
  A["Need to buy"] --> B{"Is missing the trade worse than paying the spread?"}
  B -->|"yes: breakout, stop exit, news"| C["Market or marketable limit"]
  B -->|"no: patient entry"| D["Passive limit at bid or better"]
  C --> E["Certain fill, pay half-spread plus slippage"]
  D --> F{"Filled?"}
  F -->|"yes"| G["Save the spread, but beware adverse selection"]
  F -->|"partly or no"| H["Opportunity cost: missed move"]
```

A practical middle ground is the **marketable limit order**: a limit order priced slightly through the current ask (for a buy), e.g. ask + 0.1%. It fills immediately like a market order in normal conditions but cannot fill at an absurd price in a gap or thin book. Many Indian brokers convert market orders into limit orders with a price protection band for this reason; check yours.

### Market impact grows with size

For small retail orders in liquid stocks, impact is negligible. It matters when your order is a noticeable share of the volume available. A widely used empirical rule of thumb (the **square-root law** from institutional trading research) says impact cost grows roughly with the square root of your order size relative to daily volume:

impact ≈ k × σ_daily × √(order quantity ÷ daily volume)

where k is roughly of order 1. Doubling the size raises impact by about 41%, not 100%, but the *total* rupee cost still grows faster than linearly. Treat this as an order-of-magnitude guide, not a precise model. In practice: if your order is more than about 1% of the stock's average daily volume, or larger than the visible top-of-book quantity, expect impact and consider splitting it over time.

### Measuring execution quality

Log three prices for every trade in your [[trading-journal]]: the **decision price** (when your signal fired), the **arrival mid** (when the order was sent) and the **average fill**. From these you can compute:

| Metric | Formula (for a buy; flip signs for a sell) | Tells you |
| --- | --- | --- |
| Slippage vs decision | (fill − decision) ÷ decision | Total delay + spread + impact |
| Slippage vs arrival | (fill − arrival mid) ÷ arrival mid | Pure execution cost |
| Effective spread | 2 × \|fill − arrival mid\| | Comparable to the quoted spread |
| Fill rate (limit orders) | filled qty ÷ ordered qty | How often passive orders miss |
| Implementation shortfall | execution cost + opportunity cost + fees | The whole bill |

In the US, brokers and market centres publish order-routing reports under SEC **Rule 606** and execution-quality statistics under **Rule 605** (amended in 2024 to cover larger brokers and more detail). FINRA requires brokers to seek **best execution** and to review execution quality regularly. In India, orders go to exchanges with price-time priority, so your controls are mostly order type, timing and size.

### A cost model for backtests

[[backtesting-pitfalls]] shows how ignoring costs makes losing strategies look profitable. A simple, conservative per-side model:

cost per side (bps) = half-spread + slippage + fees (+ taxes on the side where they apply)

For Indian trades, include STT: for futures 0.05% on the sell side and for options sold 0.15% of premium (rates from 1 April 2026), plus exchange charges, SEBI fees, stamp duty on buys and GST on brokerage and charges. Use your broker's current charge sheet. For low-priced options, a single tick of spread can be several percent of the premium, which overwhelms most short-term edges.

## Example

> **Note:** Order books, prices and costs below are hypothetical, chosen to make the arithmetic clear.

### 1. Walking the book (India)

Best bid ₹499.90, best ask ₹500.00, so mid = ₹499.95. Ask side: 400 @ 500.00, 300 @ 500.10, 500 @ 500.25, 800 @ 500.40. A market buy for 1,500 shares fills:

- 400 × 500.00 = 2,00,000
- 300 × 500.10 = 1,50,030
- 500 × 500.25 = 2,50,125
- 300 × 500.40 = 1,50,120
- Total = 7,50,275 → average = 7,50,275 ÷ 1,500 = **₹500.1833**

Cost versus mid = (500.1833 − 499.95) ÷ 499.95 ≈ **4.7 bps**, about ₹350 on a ₹7.5 lakh order, before any fees. A limit order at ₹500.10 would have filled only 700 shares immediately.

### 2. Implementation shortfall (US)

You decide to buy 2,000 shares at a decision price of $50.00. You send a limit order; 800 fill at $50.03 and 700 at $50.06; the price runs away and the last 500 never fill. Later the stock is at $50.40. Fees are $3.

- Execution cost = 800 × 0.03 + 700 × 0.06 = 24 + 42 = **$66**
- Opportunity cost = 500 unfilled × (50.40 − 50.00) = **$200**
- Implementation shortfall = 66 + 200 + 3 = **$269**, or 269 ÷ 100,000 = **26.9 bps** of the $100,000 paper order

The biggest cost was the shares you *didn't* buy. Being too stingy with limit prices is not free.

### 3. Python cost calculator

```python
# --- 1. Walk the book: average fill for a market buy of 1,500 shares ---
asks = [(500.00, 400), (500.10, 300), (500.25, 500), (500.40, 800)]  # (price, qty)
want, cost, filled = 1_500, 0.0, 0
for price, qty in asks:
    take = min(qty, want - filled)       # take what this level offers, up to what's left
    cost += take * price
    filled += take
    if filled == want:
        break
avg = cost / filled
mid = (499.90 + 500.00) / 2           # best bid 499.90, best ask 500.00
print(f"Average fill Rs {avg:.4f}; vs mid {mid:.2f}: {(avg - mid) / mid * 1e4:.1f} bps")

# --- 2. Implementation shortfall on a US order ---
decision_px = 50.00        # price when you decided to buy
target = 2_000             # shares you wanted
fills = [(50.03, 800), (50.06, 700)]   # what actually filled
close_px = 50.40           # later price; unfilled shares missed this move
fees = 3.00
filled = sum(q for _, q in fills)
exec_cost = sum((p - decision_px) * q for p, q in fills)
opportunity = (close_px - decision_px) * (target - filled)
total = exec_cost + opportunity + fees
paper = target * decision_px
print(f"Execution cost ${exec_cost:.2f}, opportunity cost ${opportunity:.2f}, fees ${fees:.2f}")
print(f"Implementation shortfall ${total:.2f} = {total / paper * 1e4:.1f} bps of the ${paper:,.0f} paper order")

# --- 3. Round-trip cost model for a backtest (bps of notional, per side) ---
def round_trip_bps(spread_bps, slip_bps, fee_bps_per_side, tax_bps_sell=0.0):
    # pay half the spread + slippage + fees on each side, plus sell-side taxes
    return 2 * (spread_bps / 2 + slip_bps + fee_bps_per_side) + tax_bps_sell

liquid = round_trip_bps(spread_bps=2, slip_bps=1, fee_bps_per_side=1.5, tax_bps_sell=2.5)
smallcap = round_trip_bps(spread_bps=30, slip_bps=10, fee_bps_per_side=1.5, tax_bps_sell=2.5)
print(f"Round trip: liquid {liquid:.1f} bps, small cap {smallcap:.1f} bps")
for name, rt in (("liquid", liquid), ("small cap", smallcap)):
    gross = 20   # strategy's average gross edge per trade, bps
    print(f"  {name:9s}: gross {gross} bps -> net {gross - rt:+.1f} bps per trade")
```

Expected output:

```text
Average fill Rs 500.1833; vs mid 499.95: 4.7 bps
Execution cost $66.00, opportunity cost $200.00, fees $3.00
Implementation shortfall $269.00 = 26.9 bps of the $100,000 paper order
Round trip: liquid 9.5 bps, small cap 55.5 bps
  liquid   : gross 20 bps -> net +10.5 bps per trade
  small cap: gross 20 bps -> net -35.5 bps per trade
```

The same 20 bps edge is profitable in a liquid stock and a clear loser in a wide-spread small cap. Use your own journal's measured slippage to set these inputs, and when unsure, round costs up.

## Pitfalls

- **Backtesting at the close or mid price.** You can't trade at the mid, and you can't trade at a close you only know after it prints. Charge at least half the spread plus slippage per side, and use the next bar's open for signals computed on a close.
- **Assuming limit orders always fill when price touches them.** Price touching your limit doesn't mean you were filled; you may have been behind a long queue. Conservative backtests require price to trade *through* the limit.
- **Ignoring opportunity cost.** Missed fills on your best trades can cost more than slippage. Measure fill rates on limit orders.
- **Market orders in thin books or at the open.** Opening minutes, illiquid stocks and deep out-of-the-money options have wide spreads and thin depth. Use limits or marketable limits.
- **Trading size beyond visible depth.** If your order is larger than the top few levels, split it, or accept that you will move the price.
- **Stop orders as guaranteed exits.** A stop becomes a market order when triggered; in gaps it fills far beyond the stop price (see [[stop-loss-placement]]).
- **Forgetting taxes and fixed fees on small trades.** A flat ₹20 brokerage is 0.4% of a ₹5,000 trade. SEBI's July 2024 study found loss-making intraday traders' trading costs added about 57% on top of their trading losses.

> **Note:** If your strategy's average profit per trade is smaller than about three times your measured round-trip cost, small errors in the cost estimate decide whether it makes money. Treat such edges as unproven.

## Revision questions

<details>
<summary>What are the components of execution cost for a single trade?</summary>

Spread cost (crossing from mid to bid or ask), slippage (fill worse than expected due to latency, fast markets or gaps), market impact (your order moving the price), explicit costs (brokerage, exchange and regulatory fees, taxes), and opportunity cost from orders that are not filled or only partly filled.

</details>

<details>
<summary>Explain the market vs limit order trade-off in one or two sentences.</summary>

A market order guarantees execution but not price, so you pay the spread and any slippage. A limit order guarantees a price but not execution, so you risk missing the trade and suffer adverse selection: passive fills tend to happen when the price is about to move against you.

</details>

<details>
<summary>What is implementation shortfall and why is it a better measure than slippage alone?</summary>

It compares actual results with a paper trade executed instantly at the decision price with no costs, adding execution cost, fees and the opportunity cost of unfilled shares. Slippage alone ignores the trades you missed; IS captures the full cost of turning a decision into a position.

</details>

<details>
<summary>A market buy of 1,500 shares fills 400 @ 500.00, 300 @ 500.10, 500 @ 500.25 and 300 @ 500.40. What is the average price?</summary>

Total = 2,00,000 + 1,50,030 + 2,50,125 + 1,50,120 = 7,50,275; average = 7,50,275 ÷ 1,500 = ₹500.1833.

</details>

<details>
<summary>How would you build a simple, conservative cost model for a backtest?</summary>

Per side, charge half the typical spread plus an estimate of slippage plus fees, add taxes on the side where they apply (e.g. STT on sells in India), and multiply by two for a round trip. Use measured values from your own fills where possible, round up when unsure, and require limit orders to trade through the price before counting them as filled.

</details>

## Related

- [[order-types]]
- [[how-markets-work]]
- [[market-microstructure]]
- [[backtesting-pitfalls]]
- [[scalping]]
- [[trading-journal]]
