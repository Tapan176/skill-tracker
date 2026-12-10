---
title: "Market microstructure"
summary: "How prices are actually formed trade by trade: Level 2 depth, the tape, order flow imbalance, makers and takers, tick size, market makers and HFT, opening and closing auctions (incl. India's 2026 closing auction), iceberg orders, and US dark pools and PFOF."
parent: how-markets-work
order: 10
level: advanced
tags: [trading, market-microstructure, order-book, order-flow, auctions, python]
updated: 2026-12-09
sources:
  - https://www.nseindia.com/products-services/equity-market-pre-open
  - https://newsonair.gov.in/sebi-revises-timings-and-operational-framework-of-closing-auction-session/
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/dark-pool-alternative-trading-system
  - https://www.sec.gov/files/rules/final/2024/34-101070.pdf
  - https://support.zerodha.com/category/trading-and-markets/general-kite/others-kite/articles/what-is-disclosed-quantity-feature-and-how-to-use-it
  - https://www.sec.gov/files/algo_trading_report_2020.pdf
---

## TL;DR

**Market microstructure** studies the mechanics of trading: who posts orders, who takes them, how the matching rules and fees shape behaviour, and how all of that turns into a price. The key ideas for a trader: the visible **order book** (Level 2) shows *intentions* that can be cancelled in milliseconds, while the **tape** (time and sales) shows what actually traded; **takers** pay the spread to **makers**; **tick size**, fees and auctions shape where liquidity sits; and a large share of liquidity comes from market makers and HFT firms that are faster and better informed than any retail screen. Reading microstructure helps you execute better and avoid traps; it rarely gives retail traders a reliable edge on its own.

## Explained simply

### The problem, before any jargon

A price chart makes it look as if a stock simply "is" ₹1,250, then drifts to ₹1,252. In reality there is no single price. At every moment there are people willing to buy a little lower and people willing to sell a little higher, and a trade only happens when one of them gives in and accepts the other's price. Who gives in, how much is waiting at each price, and what the exchange's rules allow all decide where the next trade prints.

**Market microstructure** is the study of those mechanics. You do not need it to buy an index fund. You do need it the moment you place a market order in a thin stock, trade near the open or close, or wonder why a big order on your screen vanished just as price reached it.

### The picture to keep in your head

Picture a busy vegetable market at dawn.

- Stallholders shout the prices they will sell at: these are **asks**. Restaurant buyers shout what they will pay: these are **bids**. The full list of shouted prices and quantities, several levels deep on each side, is **Level 2** (also called market depth). The best bid and best ask alone are **Level 1**.
- Shouts are only intentions. People change their minds every second, so most shouts are withdrawn without any sale.
- The market clerk writes every completed sale in a notebook: time, price, quantity, and whether the buyer paid the asking price or the seller accepted the bid. That notebook is **the tape** (time and sales). It records what actually happened.
- A stallholder who waits for a buyer is a **maker** (adds liquidity). A buyer who walks up and pays the asking price is a **taker** (removes liquidity), also called the **aggressor**. Price only moves when takers clear out everything waiting at a price.
- The smallest step anyone may change a price by, say ₹0.05, is the **tick size**.
- Some fast professional traders shout both a buy and a sell price all day and update instantly when a big hotel buyer appears. These are **market makers**, and the fastest use computers: **high-frequency trading (HFT)**.
- A wholesaler may keep a huge stock behind the stall and show only one crate at a time. That is an **iceberg order**.
- At opening and closing, the market master stops one-to-one deals, collects everyone's offers for a few minutes and announces one price that clears the most produce. That is a **call auction**.

Where the analogy breaks: a real market's shouting is slow. On an exchange, quotes appear and disappear in milliseconds, far faster than any human screen.

### Step by step: finding the auction price

Here are hypothetical orders collected during an auction.

- Buyers (limit price × shares): 1,255 × 400; 1,252 × 600; 1,250 × 800; 1,248 × 500.
- Sellers: 1,246 × 300; 1,249 × 700; 1,250 × 400; 1,254 × 900.

The rule: pick the single price at which the most shares can trade. At any candidate price, **demand** is every buyer willing to pay at least that much, and **supply** is every seller willing to accept that much or less. The shares that can trade are the smaller of the two.

1. **Try ₹1,249.** Buyers at 1,255, 1,252 and 1,250 are willing: 400 + 600 + 800 = 1,800. Sellers at 1,246 and 1,249 are willing: 300 + 700 = 1,000. Matched = **1,000**.
2. **Try ₹1,250.** Demand is still 1,800. The seller at 1,250 joins: supply = 1,400. Matched = **1,400**.
3. **Try ₹1,251.** The buyer at 1,250 drops out: demand = 1,000. Supply stays 1,400. Matched = **1,000**.
4. **Compare.**

| Price | Demand | Supply | Matched |
| --- | --- | --- | --- |
| 1,249 | 1,800 | 1,000 | 1,000 |
| 1,250 | 1,800 | 1,400 | **1,400** |
| 1,251 | 1,000 | 1,400 | 1,000 |

5. **Result.** Everyone trades at **₹1,250**, and 1,400 shares change hands. 400 shares of buy interest at ₹1,250 or better are left unfilled.

Real exchanges add tie-break rules (smallest leftover quantity, then closeness to a reference price) and price bands, but "maximise matched quantity" is the heart of it.

### Reading the shouts: book imbalance

On a hypothetical 5-level book, buyers show 6,300 shares and sellers 3,150. **Book imbalance** = (6,300 − 3,150) ÷ (6,300 + 3,150) = **+0.33**, on a scale from −1 (all sellers) to +1 (all buyers). It hints that buyers are keener, and it does have some predictive value for the next few seconds. But that edge belongs to firms with fast, full data. A retail screen gets a few snapshots a second and only 5 or 20 levels, so for you imbalance is mainly an execution guide: do not fire a market order into a thin, shrinking ask side. And remember the shouts can vanish. Placing orders you intend to cancel to fool others (**spoofing**) is illegal in India and the US.

### Who you are trading against

Market makers earn the spread, but they lose money to traders who know something they do not. That risk is called **adverse selection**, and covering it is one reason spreads exist. HFT firms generally tighten spreads in calm markets, but their quotes can disappear quickly under stress.

Rules also differ by country (as of December 2026). In the US, many retail brokers send orders to large market makers who pay for them (**payment for order flow**, PFOF), and institutions trade blocks in **dark pools** that show no quotes before trading. India has neither for retail equities: orders go to the exchange's visible book. India added a **closing auction session** for stocks with derivatives in 2026; from 7 December 2026 it runs 15:30 to 15:40. Timings changed twice in 2026, so check current NSE circulars.

### How you will use this

- Before a market order, glance at Level 2 to see how far your size would push through the levels.
- Watch the tape, not just the book: trades are facts, quotes are intentions.
- If aggressive buying keeps printing at one price but the ask never shrinks, a hidden seller may be refilling there (called **absorption**).
- Remember the official close is an auction price, which can differ from the last trade, and stops or backtests using the close inherit that.
- Treat microstructure as a way to execute better, not as a standalone trading signal.

## Core idea

[[how-markets-work]] introduced the order book, price-time priority, market makers and the pre-open auction. This topic goes one level deeper.

### Level 1, Level 2 and the tape

| Data | What it shows | Use |
| --- | --- | --- |
| **Level 1** | Best bid, best ask, their sizes, last trade | Spread and current price |
| **Level 2 / market depth / DOM** | Resting limit orders at several price levels on each side. NSE shows most retail users the top 5 levels; some brokers offer 20-level depth | Where liquidity sits; how far a market order would walk |
| **Time and sales (the tape)** | Every executed trade: time, price, size, and often whether it hit the bid or lifted the offer | Who is aggressive right now |
| **Order-by-order (Level 3 / full book)** | Every individual order add, modify and cancel | Mostly used by professionals and HFT; expensive |

A **DOM (depth of market)** ladder is the vertical display of Level 2 many futures traders use.

### Makers, takers and aggressors

- A **maker** posts a limit order that rests in the book, *adding* liquidity.
- A **taker** sends an order that executes immediately against a resting order (a market order or a marketable limit), *removing* liquidity.
- The taker is the **aggressor**: an aggressive buyer lifts the ask, an aggressive seller hits the bid. Price only moves when aggressors consume all the quantity at a level.
- Many US exchanges use **maker-taker pricing**: takers pay an **access fee** and makers receive a **rebate**. US Regulation NMS has capped access fees at $0.003 per share; SEC amendments adopted in 2024 lower the cap (to $0.001 for most stocks priced $1 or more) and introduce a $0.005 tick for certain highly liquid stocks, with compliance set for November 2026 after an extension. Check whether these are in force when you read this. Indian exchanges charge transaction fees on turnover rather than paying retail-visible rebates.

### Order flow imbalance

**Order flow** means the stream of aggressive buys and sells. Two common measures:

- **Book imbalance** = (bid quantity − ask quantity) ÷ (bid quantity + ask quantity) over the top N levels. Ranges from −1 (all asks) to +1 (all bids).
- **Trade imbalance (delta)** = aggressive buy volume − aggressive sell volume over a period. **Cumulative delta** sums it over the session.

Research and practitioner experience show book imbalance has some short-horizon predictive value for the *next tick* or next few seconds, which is useful to market makers and HFT. For a retail trader with a delayed, 5-level, snapshot feed, that edge is mostly gone before you can act. Imbalance is more useful as an execution guide (avoid buying with a market order into a thin, collapsing ask side) than as a signal.

### Tick size

The **tick size** is the minimum price step. It shapes the market:

- A **large tick relative to price** (e.g. ₹0.05 on a ₹50 stock = 10 bps) makes the spread "tick-constrained": the spread is often one tick, queues at each price are long, and queue position matters a lot.
- A **small tick relative to price** lets the spread narrow but makes the book thinner at each level and easier to step in front of (**pennying**).
- NSE sets tick sizes by price band and revises them by circular; US stocks priced $1 or more trade in $0.01 ticks (with the 2024 half-penny change above for some names).

### Market makers, HFT and price discovery

**Price discovery** is the process by which new information gets into the price. Informed traders (who know or analysed something), liquidity traders (who just need to trade) and market makers interact; spreads exist partly because market makers must charge liquidity traders enough to cover losses to informed traders (**adverse selection**).

**High-frequency trading (HFT)** firms use co-location and very fast systems to make markets, arbitrage between venues and products (e.g. index futures vs constituents), and trade short-term order flow. Effects commonly discussed in research and the SEC's 2020 staff report on algorithmic trading: tighter spreads in normal times, but liquidity that can withdraw quickly in stress, and quotes that are cancelled far more often than they trade.

### Auctions: the open and the close

Continuous trading is not the only mechanism. **Call auctions** collect orders for a period and then match them all at one **equilibrium price**: the price that maximises traded quantity (ties are broken by smallest unmatched quantity, then closeness to a reference price).

| Auction | India (NSE/BSE) | US (NYSE/Nasdaq) |
| --- | --- | --- |
| **Opening** | Pre-open session 09:00–09:15. From 7 September 2026 it has four phases: order entry (09:00), limit-orders-only entry with a random close between 09:08 and 09:10, matching (09:10), then transition to continuous trading | Opening auction/cross at 09:30 ET |
| **Closing** | **Closing Auction Session (CAS)** for stocks with derivatives, introduced in August 2026. SEBI revised it in October 2026: from 7 December 2026 the CAS runs 15:30–15:40 with order entry ending at a random time between 15:38 and 15:40; post-closing session 15:50–16:00 at the closing price. Other stocks still use the 30-minute VWAP close | Closing auction/cross at 16:00 ET; huge volume from index funds and ETFs |

Why it matters to traders: closing auctions concentrate volume (index rebalancing, fund flows), and the official close, used for index values, settlement and many stop and backtest calculations, is the auction price. In the early days of India's CAS, thin participation caused noticeable jumps between the last continuous price and the official close. Check current NSE circulars before relying on these timings; they were changed twice in 2026.

### Hidden and iceberg orders

An **iceberg order** shows only part of its size; when the visible part fills, the next slice appears. On NSE and BSE cash equity you can set a **disclosed quantity** (minimum 10% of the order); this is not available in F&O, where brokers offer iceberg orders that split a large order into up to tens of legs sent one after another. Under SEBI's revised CAS framework, iceberg orders carried into the closing auction become fully disclosed limit orders. Tape readers watch for **absorption**: repeated aggressive volume printing at a price where the visible quantity barely shrinks, a sign of a hidden or refilling order.

### Dark pools and payment for order flow (US)

- A **dark pool** is an alternative trading system (ATS) that does not display quotes before trades; institutions use them to trade large blocks without signalling. Trades are reported to the tape after execution.
- **Payment for order flow (PFOF)**: many US retail brokers route orders to **wholesalers** (large market makers) who pay for the flow and fill internally, often with small price improvement versus the public quote. Critics point to conflicts of interest; supporters to zero commissions and price improvement. Brokers disclose routing and payments in **Rule 606** reports.
- India has no PFOF in equities and no dark pools for retail; orders go to the exchange's lit book.

```mermaid
sequenceDiagram
  participant T as Retail trader
  participant B as Broker
  participant W as Wholesaler (US)
  participant E as Exchange book
  T->>B: Market buy 100
  alt US retail with PFOF
    B->>W: Route order
    W-->>B: Fill at or slightly better than best ask
  else India or direct routing
    B->>E: Order to lit book
    E-->>B: Match vs best ask by price-time priority
  end
  B-->>T: Fill confirmation
```

## Example

> **Note:** The order book and auction orders below are hypothetical.

### 1. Reading a 5-level book

| Bid qty | Bid | Ask | Ask qty |
| --- | --- | --- | --- |
| 1,200 | 1,249.90 | 1,250.00 | 300 |
| 900 | 1,249.80 | 1,250.10 | 450 |
| 1,500 | 1,249.70 | 1,250.20 | 800 |
| 700 | 1,249.60 | 1,250.30 | 600 |
| 2,000 | 1,249.50 | 1,250.40 | 1,000 |

- Total bids 6,300 vs asks 3,150: book imbalance = (6,300 − 3,150) ÷ 9,450 = **+0.33**.
- Top level: (1,200 − 300) ÷ 1,500 = **+0.60**.
- **Microprice** (size-weighted mid) = (ask × bid qty + bid × ask qty) ÷ (bid qty + ask qty) = (1,250.00 × 1,200 + 1,249.90 × 300) ÷ 1,500 = **₹1,249.98**, slightly above the plain mid of ₹1,249.95, because more is waiting to buy than to sell at the top.
- Caveat: any of these orders can be cancelled before you act. A big bid can be a genuine buyer, an iceberg's visible tip, or a quote that vanishes when approached. Deliberately placing orders you intend to cancel to mislead others (**spoofing**) is illegal in India and the US.

### 2. Finding an auction price

Buy orders (limit, qty): 1,255 × 400; 1,252 × 600; 1,250 × 800; 1,248 × 500.
Sell orders: 1,246 × 300; 1,249 × 700; 1,250 × 400; 1,254 × 900.

At each candidate price, **demand** = buy quantity with limit ≥ price, **supply** = sell quantity with limit ≤ price, matched = min(demand, supply).

- At 1,249: demand 400 + 600 + 800 = 1,800; supply 300 + 700 = 1,000 → matched 1,000
- At 1,250: demand 1,800; supply 1,000 + 400 = 1,400 → matched **1,400**
- At 1,251: demand 400 + 600 = 1,000; supply 1,400 → matched 1,000

So the equilibrium price is **₹1,250** with 1,400 shares matched; 400 shares of buy interest at ₹1,250 or better remain unfilled.

### 3. Both calculations in Python

```python
import pandas as pd

# --- 1. Order book imbalance from top-5 depth (hypothetical NSE stock, Rs) ---
bids = pd.DataFrame({"price": [1249.9, 1249.8, 1249.7, 1249.6, 1249.5],
                     "qty":   [1200,   900,    1500,   700,    2000]})
asks = pd.DataFrame({"price": [1250.0, 1250.1, 1250.2, 1250.3, 1250.4],
                     "qty":   [300,    450,    800,    600,    1000]})
bq, aq = bids.qty.sum(), asks.qty.sum()
imbalance = (bq - aq) / (bq + aq)               # +1 = all bids, -1 = all asks
top_imb = (bids.qty[0] - asks.qty[0]) / (bids.qty[0] + asks.qty[0])
mid = (bids.price[0] + asks.price[0]) / 2
micro = (asks.price[0] * bids.qty[0] + bids.price[0] * asks.qty[0]) / (bids.qty[0] + asks.qty[0])
print(f"Depth bid {bq}, ask {aq}, imbalance {imbalance:+.2f}, top-level {top_imb:+.2f}")
print(f"Mid {mid:.3f}, size-weighted 'microprice' {micro:.3f}")

# --- 2. Call auction: find the price that maximises matched quantity ---
buy_orders  = [(1255, 400), (1252, 600), (1250, 800), (1248, 500)]   # (limit, qty)
sell_orders = [(1246, 300), (1249, 700), (1250, 400), (1254, 900)]
rows = []
for p in range(1245, 1257):
    demand = sum(q for lim, q in buy_orders if lim >= p)    # buyers willing at p
    supply = sum(q for lim, q in sell_orders if lim <= p)   # sellers willing at p
    rows.append((p, demand, supply, min(demand, supply), abs(demand - supply)))
book = pd.DataFrame(rows, columns=["price", "demand", "supply", "matched", "imbalance"])
best = book.sort_values(["matched", "imbalance"], ascending=[False, True]).iloc[0]
print(book[(book.price >= 1248) & (book.price <= 1253)].to_string(index=False))
print(f"Equilibrium price {best.price}, matched {best.matched} shares")
```

Expected output:

```text
Depth bid 6300, ask 3150, imbalance +0.33, top-level +0.60
Mid 1249.950, size-weighted 'microprice' 1249.980
 price  demand  supply  matched  imbalance
  1248    2300     300      300       2000
  1249    1800    1000     1000        800
  1250    1800    1400     1400        400
  1251    1000    1400     1000        400
  1252    1000    1400     1000        400
  1253     400    1400      400       1000
Equilibrium price 1250, matched 1400 shares
```

Real exchanges apply further tie-break rules (for example, closeness to the previous close) and price bands; this sketch shows the core "maximise matched quantity" idea.

### 4. Reading the tape (US, hypothetical)

A stock is quoted $40.00 × $40.01. Over 20 seconds the tape prints 15 trades at $40.01 totalling 18,000 shares, all at the ask (aggressive buyers), yet the ask size shown stays around 500–1,000 shares and the price does not rise. Possible reading: a large seller is refilling at $40.01 (an iceberg or a market maker with inventory). If the buyers finally exhaust it and $40.01 disappears from the book, the price can move quickly; if the buyers stop, the absorbed buying is a warning sign for longs. Either way, this is a probabilistic read, not a certainty.

## Pitfalls

- **Treating displayed depth as real.** Quotes are cancelled constantly. Big visible orders often disappear as price approaches; hidden orders don't show at all.
- **Trading microstructure "signals" on slow data.** Retail feeds are snapshots (often a few updates per second) and only 5 or 20 levels deep. Signals that work at microsecond speed are gone by the time they reach your screen.
- **Ignoring auctions.** The official close (and in India now the CAS price for F&O stocks) can differ from the last continuous trade. Stops, backtests and option settlement that use the close inherit this.
- **Assuming the same rules everywhere.** Tick sizes, auction timings, fee models, PFOF and order types differ between NSE, BSE, NYSE, Nasdaq and crypto venues, and change over time. Check the current circulars.
- **Confusing correlation with intent on the tape.** A big print could be a hedge, an index rebalance or a crossing trade, not a directional bet.
- **Manipulative tactics.** Spoofing and layering are illegal and actively surveilled by SEBI, the SEC, FINRA and the CFTC; don't experiment with them, even with small size.

> **Note:** For most retail traders, microstructure knowledge pays off through better execution (see [[execution-and-slippage]]): when to use limits, when to avoid the open and close, how much size the book can take.

## Revision questions

<details>
<summary>What is the difference between Level 2 data and time and sales?</summary>

Level 2 shows resting limit orders at several price levels: intentions that can be modified or cancelled. Time and sales (the tape) shows executed trades with price, size and time, often marked as buyer- or seller-initiated: what actually happened.

</details>

<details>
<summary>Define maker, taker and aggressor. Which one moves the price?</summary>

A maker posts a resting limit order (adds liquidity); a taker trades immediately against resting orders (removes liquidity) and is the aggressor of that trade. Price moves when aggressors consume all the quantity at the best level, so aggressive takers move the price.

</details>

<details>
<summary>How does a call auction choose its price?</summary>

It collects orders without matching, then picks the single price that maximises the quantity that can trade (demand at or above vs supply at or below that price). Ties are broken by the smallest unmatched quantity and then a reference price such as the previous close.

</details>

<details>
<summary>What changed about India's closing price in 2026?</summary>

NSE and BSE introduced a Closing Auction Session for stocks with derivatives in August 2026, so the official close for those stocks is an auction equilibrium price instead of the last-30-minute VWAP. SEBI revised the framework in October 2026; from 7 December 2026 the auction runs 15:30–15:40 with a randomised end of order entry.

</details>

<details>
<summary>What are dark pools and payment for order flow, and do they apply in India?</summary>

Dark pools are US alternative trading systems that don't display quotes before trades, used for large block trades. PFOF is when a US broker routes retail orders to a wholesaler that pays for the flow and fills internally. Neither is part of Indian retail equity trading, where orders go to the exchange's lit order book.

</details>

<details>
<summary>Why is order book imbalance more useful to HFT firms than to retail traders?</summary>

Its predictive power is very short-lived (ticks or seconds). HFT firms see full-depth, low-latency data and can act in microseconds; retail traders see delayed snapshots of 5–20 levels, so the information is stale. Retail traders use it mainly to avoid bad executions.

</details>

## Related

- [[how-markets-work]]
- [[execution-and-slippage]]
- [[order-types]]
- [[scalping]]
- [[volume-profile]]
- [[algorithmic-trading]]
