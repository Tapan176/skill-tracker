---
title: "How markets work"
summary: "The plumbing behind every trade: exchanges vs OTC markets, the order book, bid, ask and spread, depth and liquidity, slippage, market makers, the matching engine, trading sessions, circuit breakers and T+1 settlement in India and the US."
parent: trading-basics
order: 10
level: beginner
tags: [trading, market-structure, order-book, settlement]
updated: 2026-12-08
sources:
  - https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/new-t1-settlement-cycle-what-investors-need-know-investor-bulletin
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/stock-market-circuit-breakers
  - https://bseindia.com/static/about/mwcb.htm
  - https://www.nseindia.com/products-services/equity-market-pre-open
  - https://www.nseindia.com/products/content/equities/equities/mrkt_timing_holidays.htm
---

## TL;DR

Most stocks and listed derivatives trade on an **exchange**, where a computer called the **matching engine** pairs buy and sell orders from a central **order book** by price, then time. The highest price a buyer will pay is the **bid**, the lowest price a seller will accept is the **ask**, and the gap is the **spread**, a cost you pay every time you trade immediately. **Liquidity** (how much is offered near the best prices) decides how much **slippage** you suffer. After the trade, a **clearing corporation** guarantees it and **settlement** moves shares and cash: **T+1** (one business day later) in both India (since January 2023) and the US (since 28 May 2024).

## Core idea

### Exchanges vs OTC

| | Exchange | OTC (over the counter) |
| --- | --- | --- |
| Where | Central venue: NSE, BSE, NYSE, Nasdaq, CME | Dealer networks, bank platforms, broker apps |
| Prices | Public order book, everyone sees the same quotes | Quotes from a dealer; can differ between dealers |
| Counterparty | **Central counterparty** (clearing house) guarantees the trade | The dealer or broker itself |
| Standardisation | Standard contracts (lot size, expiry) | Can be customised |
| Examples | Shares, index futures and options, exchange currency futures | Spot forex, CFDs, many bonds, swaps |

A **counterparty** is whoever is on the other side of your trade. With **counterparty risk**, they might fail to pay. On an exchange, the clearing corporation (NSE Clearing, Indian Clearing Corporation, the US DTCC/NSCC, CME Clearing) steps in between buyer and seller and guarantees both sides, so you do not care who the other trader was. In OTC markets, if your dealer fails, you may lose money (a common story with offshore forex and crypto platforms).

### The order book

The **order book** is the live list of all waiting **limit orders** (orders to buy or sell at a stated price or better). It has two sides:

- **Bids**: buy orders, sorted from highest price down.
- **Asks** (or **offers**): sell orders, sorted from lowest price up.

| Bid qty | Bid (INR) | Ask (INR) | Ask qty |
| --- | --- | --- | --- |
| 300 | **249.90** | **250.10** | 100 |
| 450 | 249.85 | 250.20 | 150 |
| 800 | 249.70 | 250.35 | 200 |
| 1,200 | 249.50 | 250.60 | 300 |

- **Best bid** 249.90 and **best ask** 250.10 together are the **top of book** (or the **quote**).
- **Spread** = best ask − best bid = 250.10 − 249.90 = ₹0.20.
- **Mid price** = (250.10 + 249.90) / 2 = ₹250.00.
- **Market depth** is the quantity at each level. Indian brokers show 5 levels by default ("market depth"); some offer 20.
- The smallest allowed price step is the **tick size** (for example ₹0.05 for many NSE stocks in this price range, $0.01 for most US stocks above $1).

A **market order** ("buy now at whatever price") **takes** liquidity from the opposite side. A limit order that waits in the book **makes** liquidity. Details are in [[order-types]].

### Matching engine: price-time priority

The exchange's **matching engine** applies **price-time priority**: the best price trades first; among orders at the same price, the earliest one trades first (first in, first out). It does this in microseconds.

```mermaid
sequenceDiagram
  participant T as Trader
  participant B as Broker
  participant E as Matching engine
  participant C as Clearing corporation
  T->>B: Buy 100 at limit 250.10
  B->>B: Risk checks on funds, margin and limits
  B->>E: Order sent
  E->>E: Match with best ask by price then time
  E-->>B: Trade confirmation
  B-->>T: Filled 100 at 250.10
  E->>C: Trade reported
  C-->>T: Settlement on T+1, shares to demat and cash debited
```

### Liquidity, spread and slippage

**Liquidity** is how easily you can trade a meaningful size without moving the price. Liquid instruments (Nifty 50 stocks, SPY, EUR/USD, Bitcoin on major venues) have tight spreads and deep books. Illiquid ones (small caps, far out-of-the-money options) have wide spreads and thin books.

**Slippage** is the difference between the price you expected (usually the quote when you clicked) and your actual average fill price. It comes from:

- **Walking the book**: your order is larger than the quantity at the best level, so it fills at several worse levels.
- **Latency**: price moves between your decision and the fill.
- **Gaps and news**: no orders exist at the prices in between.

Every round trip at market costs you roughly the full spread plus slippage, on top of fees.

### Market makers and HFT

A **market maker** keeps posting both bids and asks, aiming to buy at the bid and sell at the ask many times a day. They earn the spread and take the risk of holding inventory when prices move. Exchanges often have formal market maker programmes for less liquid contracts. Much of today's market making is done by **high-frequency trading (HFT)** firms whose servers sit inside the exchange data centre (**co-location**). In the US, many retail orders are routed to **wholesalers** who fill them off-exchange, a practice called **payment for order flow (PFOF)**; this is not a feature of Indian equity markets, where retail orders are routed to the exchange.

### Trading sessions

| Market | Pre-open / pre-market | Regular session | After close |
| --- | --- | --- | --- |
| **NSE/BSE equities** (IST) | 09:00 to 09:15 call auction (since 7 Sep 2026 NSE closes order entry at a random time between 09:08 and 09:10) | 09:15 to 15:30 | F&O stocks: closing auction 15:30 to 15:40 (timings from 7 Dec 2026); post-close session 15:50 to 16:00; **AMO** (after-market orders) queued for next day |
| **NYSE/Nasdaq** (US Eastern time) | Pre-market from 04:00 (broker-dependent) | 09:30 to 16:00 | After-hours to 20:00 |

The **pre-open session** is a **call auction**: orders are collected, then one **equilibrium price** that maximises traded quantity is calculated, which becomes the opening price. This reduces chaos at the open after overnight news. Extended-hours sessions in the US have thinner liquidity and wider spreads, and Nasdaq announced plans in 2026 for a near-24-hour weekday session; check the current status before relying on it.

### Circuit breakers

**Circuit breakers** pause trading when prices fall (or rise) too fast, to let people digest information.

**India, market-wide (index-based)**, triggered when the Nifty 50 or Sensex moves from the previous close by:

| Move | Before 13:00 | 13:00 to 14:30 | After 14:30 |
| --- | --- | --- | --- |
| 10% | 45 min halt | 15 min halt | No halt |
| 15% | 1 h 45 min halt | 45 min halt (if before 14:00) | Rest of day (from 14:00) |
| 20% | Rest of day | Rest of day | Rest of day |

Each halt is followed by a 15-minute pre-open session. Individual Indian stocks also have **price bands** (for example 2%, 5%, 10% or 20%); stocks in the F&O segment use dynamic bands instead.

**US, market-wide**, based on the S&P 500: **Level 1** at −7% and **Level 2** at −13% halt trading for 15 minutes (if before 15:25 ET); **Level 3** at −20% halts for the rest of the day. Individual US stocks have **Limit Up-Limit Down (LULD)** bands.

### Clearing and settlement

The **trade date** is T. **Clearing** works out who owes what; **settlement** is the actual exchange of securities and money.

- **India**: fully on **T+1** since 27 January 2023. Shares arrive in your **demat account** (electronic holding account) the next business day. SEBI also introduced an **optional T+0** for a limited list of stocks from March 2024.
- **US**: **T+1** since 28 May 2024 (it was T+2).

Settlement matters for traders because you cannot always sell shares before they settle in some account types, and because short sellers must deliver shares by settlement (see [[stocks-and-equities]]).

```mermaid
flowchart LR
  O["Order placed"] --> M["Matched on exchange (T)"]
  M --> CL["Clearing: obligations netted"]
  CL --> S["Settlement (T+1)"]
  S --> D["Shares in demat / brokerage account"]
```

## Explained simply

Think of an auction hall for one item, say Reliance shares.

- On the left, buyers stand in a queue holding signs with the price they are willing to pay. The highest sign is at the front: that is the **bid**.
- On the right, sellers hold signs with the price they want. The lowest sign is at the front: that is the **ask**.
- The auctioneer (**matching engine**) only does a deal when a buyer's price meets a seller's price. If two sellers ask the same price, the one who arrived first goes first.
- If you walk in and shout "I'll buy 600 at any price!" (a **market order**), the auctioneer sells you the 100 from the front seller, then the next seller's shares at a slightly higher price, and so on. Your average price ends up worse than the front sign: that is **slippage**.
- **Market makers** are professional stallholders standing on both sides all day, happy to buy a little cheaper and sell a little dearer.
- The **clearing house** is the hall's guarantor: once the hammer falls, it makes sure the seller gets paid and the buyer gets the goods, even if one of them disappears.
- If prices crash too fast, the hall manager rings a bell and stops the auction for a while (**circuit breaker**).

## Example

### Worked example: spread and slippage on a market order

Using the ask side above, you send a **market buy for 600 shares** of a hypothetical NSE stock. The best ask has only 100, so the order walks the book:

| Level | Price (INR) | Qty taken | Cost (INR) |
| --- | --- | --- | --- |
| 1 | 250.10 | 100 | 25,010 |
| 2 | 250.20 | 150 | 37,530 |
| 3 | 250.35 | 200 | 50,070 |
| 4 | 250.60 | 150 (of 300) | 37,590 |
| **Total** | | **600** | **150,200** |

- Average fill = 150,200 / 600 = **₹250.3333**
- Slippage vs best ask = 250.3333 − 250.10 = ₹0.2333 per share, × 600 = **₹140**
- Spread = 250.10 − 249.90 = ₹0.20, which is 0.20 / 250.00 = **0.08%** of the mid price

If you immediately sold all 600 at market, you would hit the bids at 249.90 and below, losing the spread plus slippage again. A **limit order** at 250.10 would have filled only 100 shares and waited for the rest, trading certainty of fill for certainty of price.

```python
import pandas as pd

# Hypothetical ask side of the order book for a thinly traded NSE stock (INR)
asks = pd.DataFrame({
    "price": [250.10, 250.20, 250.35, 250.60, 251.00],
    "qty":   [100,    150,    200,    300,    500],
})
best_bid = 249.90
best_ask = asks["price"].iloc[0]

def market_buy(book, qty_wanted):
    """Fill a market buy by walking up the ask levels; return fills and average price."""
    fills, remaining = [], qty_wanted
    for price, qty in zip(book["price"], book["qty"]):
        take = min(qty, remaining)          # take what this level offers
        fills.append((price, take))
        remaining -= take
        if remaining == 0:
            break
    filled = pd.DataFrame(fills, columns=["price", "qty"])
    avg = (filled["price"] * filled["qty"]).sum() / filled["qty"].sum()
    return filled, avg

filled, avg = market_buy(asks, 600)
print(filled)
print(f"Spread       : {best_ask - best_bid:.2f} INR "
      f"({(best_ask - best_bid) / ((best_ask + best_bid) / 2):.3%} of mid)")
print(f"Average fill : {avg:.4f}")
print(f"Slippage     : {avg - best_ask:.4f} INR/share, "
      f"{(avg - best_ask) * 600:.2f} INR total")
```

Expected output:

```text
    price  qty
0  250.10  100
1  250.20  150
2  250.35  200
3  250.60  150
Spread       : 0.20 INR (0.080% of mid)
Average fill : 250.3333
Slippage     : 0.2333 INR/share, 140.00 INR total
```

### Worked example: liquid vs illiquid in the US

A hypothetical S&P 500 ETF quotes $500.00 bid / $500.01 ask: spread $0.01, or 0.002%. A hypothetical small-cap stock quotes $10.00 / $10.10: spread $0.10, or about 1%. A round trip of $10,000 at market costs about $0.20 in spread on the ETF but about $100 on the small cap, before any commission. That 1% must be earned back by your edge on every single trade.

## Pitfalls

- **Using market orders in thin books.** You can be filled far from the last traded price. Check depth first, or use limit orders.
- **Confusing last traded price with what you can trade at.** The **LTP** is history; the bid and ask are what is available now.
- **Trading the open and the close blindly.** Spreads are wider and prices jumpier right after the open and around news. The pre-open auction price can be far from the previous close.
- **Ignoring extended-hours risk.** Pre-market and after-hours sessions have far less liquidity; quotes can be stale and spreads wide.
- **Assuming a stop protects you through a halt or gap.** If trading stops or price gaps, your order fills at the next available price, possibly far worse.
- **Forgetting counterparty risk off-exchange.** An OTC broker, CFD provider or offshore app can fail or freeze withdrawals; an exchange trade is guaranteed by the clearing corporation.

> **Note:** The spread and slippage are invisible costs: they never appear as a line on your contract note, but they are often larger than brokerage for active traders. Measure them by comparing your fill prices with the mid price at the moment you sent the order.

## Revision questions

<details>
<summary>What are the bid, the ask and the spread?</summary>

The bid is the highest price buyers are currently willing to pay; the ask is the lowest price sellers will accept. The spread is ask minus bid, the cost of trading immediately in both directions.

</details>

<details>
<summary>How does a matching engine decide which order trades first?</summary>

By price-time priority: the best price trades first, and among orders at the same price, the one that arrived earliest trades first.

</details>

<details>
<summary>Why might a market order to buy 600 shares fill at a worse average price than the best ask?</summary>

If the best ask has fewer than 600 shares, the order consumes the next, higher-priced levels of the book too. The difference between the average fill and the expected price is slippage.

</details>

<details>
<summary>What is the difference between exchange trading and OTC trading in terms of counterparty risk?</summary>

On an exchange, the clearing corporation becomes the counterparty to both sides and guarantees settlement. In OTC trading you face the dealer or broker directly, so if it fails you may not be paid.

</details>

<details>
<summary>What does T+1 mean, and since when do India and the US use it?</summary>

Settlement (shares and cash actually changing hands) happens one business day after the trade date. India completed its move to T+1 on 27 January 2023; the US moved from T+2 to T+1 on 28 May 2024.

</details>

<details>
<summary>What happens in India if the Nifty falls 10% at 11:00?</summary>

The index-based market-wide circuit breaker halts equity and derivatives trading across exchanges for 45 minutes, followed by a 15-minute pre-open call auction before normal trading resumes.

</details>

## Related

- [[trading-basics]]
- [[order-types]]
- [[stocks-and-equities]]
- [[brokers-and-platforms]]
- [[futures-basics]]
- [[volume-analysis]]
