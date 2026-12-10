---
title: "Order types"
summary: "Market, limit, stop, stop-limit, trailing stop, bracket/OCO and validity flags (DAY, GTC, IOC, FOK, AMO): what each one promises, what it does not, and how each behaves when price gaps or liquidity is thin."
parent: null
order: 20
level: beginner
tags: [trading, execution, orders]
updated: 2026-12-09
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/types-orders
  - https://www.investor.gov/additional-resources/news-alerts/alerts-bulletins/investor-bulletin-stop-stop-limit-trailing-stop
  - https://www.finra.org/investors/insights/order-six-common-types-stock-orders
  - https://www.nyse.com/publicdocs/NYSE_Client_Notice_Removal_of_Stop_and_GTC_orders_112015.pdf
  - https://www.angelone.in/announcements/market/sl-m-orders-for-options-to-be-discontinued-by-nse
---

## TL;DR

An **order** is an instruction to your broker to buy or sell. Every order type trades off **certainty of execution** (will it fill?) against **certainty of price** (at what price?). A **market order** almost always fills but at whatever price is available; a **limit order** guarantees the price (or better) but may never fill. **Stop** orders sit dormant until a trigger price is touched, then become a market order (stop-market) or a limit order (stop-limit). Learn how each behaves when price **gaps** or the order book is **thin**, because that is where beginners get hurt.

## Explained simply

### The problem, before any jargon

Clicking "buy" feels like one action, but it hides a choice you are making whether you know it or not. Do you care more about getting the trade done right now, or about the price you pay? You cannot have both guaranteed at once. If you insist on a price, the market may never come to you. If you insist on trading now, you take whatever price is on offer, which can be worse than you expected.

**Order types** are the different instructions you can give your broker to make that trade-off on purpose. Most beginner losses from orders come from not knowing what an instruction does and does not promise, especially when the price suddenly jumps or very few people are trading.

### The picture to keep in your head

Imagine sending a personal shopper (your **broker**) into a busy market to buy or sell mangoes for you. You hand over a written note. The note is your **order**.

- The market has buyers shouting what they will pay (**bids**) and sellers shouting what they want (**asks**). The gap between the best bid and the best ask is the **spread**. The list of all these waiting prices is the **order book**.
- **Market order** note: "Buy a dozen now, whatever the price." The shopper always comes back with mangoes, but may pay more than you saw a moment ago. The difference between the price you expected and the price you got is **slippage**.
- **Limit order** note: "Buy a dozen at ₹600 or less." For a sell, "at ₹600 or more". You never pay worse than your **limit price**, but if no seller agrees, the shopper comes home empty-handed.
- **Stop order**: a note in a sealed envelope with an alarm on it. "If the price ever touches ₹500 (the **trigger price**), open this envelope and act." Until then, nothing is sent to the market. A **stop-market** envelope says "then sell at whatever price you can". A **stop-limit** envelope says "then sell, but not below ₹480". (Indian brokers call these **SL-M** and **SL**.)
- **Trailing stop**: an alarm you tie to the highest price so far, for example "₹50 below the best price since I bought". It follows the price up but never moves down.
- **OCO** (one-cancels-other): two notes linked so that when one is used, the other is torn up. A **bracket order** is an entry plus an OCO pair of exits: a **take-profit** above and a **stop-loss** below.
- Every note also has an expiry, its **validity** or **time-in-force**: **DAY** (today only), **GTC** (good till cancelled), **IOC** (fill what you can right now, cancel the rest) or **FOK** (fill all of it right now or nothing).

The most important lesson of the picture: a stop is an **alarm that sends a note**, not a promise of a price.

### Step by step: the night the price jumped

You hold 100 shares of a hypothetical Indian stock bought at ₹1,000. You decide to risk at most ₹20 a share, so you want out at ₹980.

1. **Planned loss.** (1,000 − 980) × 100 = **₹2,000**.
2. **You place a protective sell stop with trigger ₹980.** It sits with your broker, invisible to the market, while the price stays above ₹980.
3. **Overnight, the company reports weak results.** The market is closed, so no trades happen at ₹990, ₹980 or ₹970.
4. **Next morning the stock opens at ₹950.** Price jumped from one level to another with nothing in between. That is a **gap**.
5. **What each choice of note does now:**

| Exit order | What happens at the open | Exit price | Loss |
| --- | --- | --- | --- |
| Stop-market (SL-M), trigger 980 | Alarm fires, sells at whatever is available | about ₹950 | (1,000 − 950) × 100 = **₹5,000** |
| Stop-limit (SL), trigger 980, limit 975 | Alarm fires, but nobody pays ₹975 | No fill | Still holding, loss keeps growing |
| No stop | Nothing | n/a | Whatever happens until you act |

6. **Compare to the plan.** The stop-market loss was 2.5 times the ₹2,000 you planned. The stop-limit "protected the price" but did not get you out at all.

The same logic works in dollars: long 50 shares at $200 with a stop at $190, the stock opens at $172 after an earnings miss, and the loss is (200 − 172) × 50 = **$1,400** instead of the planned $500.

### Limits can surprise you the good way

A buy limit at ₹952 means "₹952 or lower". If the stock opens at ₹950, you are filled at about ₹950. This is called **price improvement**. A limit never fills at a worse price than you set, only the same or better.

### How a trailing stop climbs

Long at $100 with a 5% trailing stop (stop = highest price × 0.95):

| Highest price since entry | Stop level |
| --- | --- |
| $100 | $95.00 |
| $110 | $104.50 |
| $120 | $114.00 |

If price then falls to $114, the alarm fires and you sell near $114, locking in about **$14 per share** (less in a gap). The catch is that ordinary noise can trigger it too early; that is called a **whipsaw**.

### Thin markets and exchange safeguards

**Thin liquidity** means few orders waiting on the book. A market order there eats through several price levels to fill, so slippage grows. Deep out-of-the-money options, small-cap stocks and pre-market sessions are typical examples; use limits there. NSE discontinued SL-M orders for index and stock options from 27 September 2021, so options stops in India are stop-limits.

Exchanges also have brakes. Indian exchanges set daily **price bands** (circuit limits), and orders priced outside them are rejected. US stocks have **Limit Up-Limit Down** trading pauses. During a halt nothing fills, so no stop can protect you.

Finally, a stop or GTC order is often held by your broker rather than the exchange. In India, multi-day triggers are a broker feature called **GTT** (good till triggered); in the US, the NYSE stopped accepting stop and GTC orders in February 2016, so brokers hold them.

### How you will use this

- Entering a liquid stock with no rush: a limit order at or near the best bid lets you avoid paying the whole spread.
- Needing out immediately: a market order, accepting some slippage.
- Protecting a position: a stop-market, sized on the assumption that it can slip in a gap (results days, weekends).
- Using a stop-limit: only with the limit set well beyond the trigger, and while you watch the position.
- Placing an order while the market is closed (an **AMO**, after market order): give it a limit price, because the open can be far from yesterday's close.
- Every day: review open GTC and GTT orders so a forgotten note does not fill weeks later.

## Core idea

### The two guarantees you cannot have at once

Every order lives on the [[how-markets-work|order book]]: buyers' **bids** on one side, sellers' **asks** (offers) on the other. The gap between the best bid and best ask is the **spread**.

- If you want to trade **now**, you must take someone else's resting price: you cross the spread. You get speed, not price control.
- If you want a **specific price**, you post your order and wait for someone to trade with you. You get price control, not a guaranteed fill.

Orders that execute immediately against resting orders **take liquidity** (they are "marketable"). Orders that rest on the book **provide liquidity**. Some exchanges and brokers price these differently.

### The core order types

| Order | What you say | Fills? | Price? | Main risk |
| --- | --- | --- | --- | --- |
| **Market** | "Buy/sell now at the best available price" | Almost always | Not guaranteed | **Slippage** in fast or thin markets |
| **Limit** | "Buy at ₹X or lower / sell at ₹X or higher" | Only if price reaches your limit | Your limit or better | Missing the trade entirely |
| **Stop (stop-market)**, India: **SL-M** | "When price touches the trigger, send a market order" | Yes, once triggered | Not guaranteed | Gaps: fill can be far past the trigger |
| **Stop-limit**, India: **SL** | "When price touches the trigger, send a limit order at ₹Y" | Only if price is still at or better than Y | Y or better | Gaps: no fill, so no protection |
| **Trailing stop** | "Keep my stop X% (or ₹X) behind the best price since entry" | Like a stop once hit | Not guaranteed | Whipsaw: noise triggers it |

Definitions in plain words:

- **Trigger price (stop price)**: the level that activates a stop order. Before it is touched, the order is not on the exchange's visible book at all (or is held by the broker).
- **Slippage**: the difference between the price you expected and the price you got.
- A **buy stop** sits **above** the current price (used to enter breakouts or to protect a short position). A **sell stop** sits **below** the current price (used to cut a long position's loss).
- A **limit price** on a buy is the maximum you will pay; on a sell it is the minimum you will accept.

### Combination orders

- **Bracket order**: one entry order plus two attached exits: a **take-profit** limit above and a **stop-loss** below (for a long). When the entry fills, both exits go live.
- **OCO (one-cancels-other)**: two orders linked so that when one fills, the other is cancelled automatically. A bracket's two exits are an OCO pair.
- **Cover order** (common at Indian brokers): an intraday entry with a compulsory stop-loss, which lets the broker charge lower margin.
- **GTT (good till triggered)**: an Indian broker feature in which the broker stores your trigger for up to about a year and only sends an order to the exchange when the trigger is hit. It is a broker convenience, not an exchange order type.

Availability of brackets, cover orders and trailing stops varies by broker and changes over time; check your broker's current order screen.

### Validity (time-in-force)

| Flag | Meaning |
| --- | --- |
| **DAY** | Expires at the end of today's session if not filled |
| **GTC (good till cancelled)** | Stays open across days until filled or cancelled (many brokers cap it, for example at 60 to 180 days) |
| **IOC (immediate or cancel)** | Fill whatever you can right now; cancel the rest |
| **FOK (fill or kill)** | Fill the entire quantity right now, or cancel the whole order |
| **AMO (after market order)** | Placed when the market is closed; the broker sends it to the exchange at the next session's open |

In India, NSE equity orders are DAY or IOC at the exchange level; multi-day behaviour (GTT) is provided by brokers. In the US, the NYSE stopped accepting stop and GTC orders in February 2016, so brokers now hold those orders themselves and send them to the market when triggered. Either way, a "stop" you see in your app is often held by your broker, not by the exchange.

### How an order flows

```mermaid
flowchart LR
  A["You place order"] --> B{"Broker risk checks: margin, price band"}
  B -->|"rejected"| R["Rejected"]
  B -->|"ok"| C{"Stop order?"}
  C -->|"yes"| D["Held until trigger touched"]
  D --> E["Becomes market or limit order"]
  C -->|"no"| E
  E --> F["Exchange matching engine"]
  F -->|"marketable"| G["Filled (fully or partially)"]
  F -->|"not marketable"| H["Rests on order book"]
  H -->|"price reaches limit"| G
  H -->|"validity ends"| X["Expired or cancelled"]
```

### Gaps and thin liquidity

A **gap** is when price jumps from one level to another with no trades in between, typically at the open after overnight news, results or a macro surprise ([[macro-and-news-events]]). **Thin liquidity** means few orders on the book, so a modest order eats through several price levels.

| Situation | Market | Limit | Stop-market | Stop-limit |
| --- | --- | --- | --- | --- |
| Price gaps through your level | Fills at the new price | Fills at your limit or better if price reaches it | Triggers and fills at the gapped price (big slippage) | Triggers but may not fill: you stay in the losing trade |
| Thin order book | Walks the book: large slippage | Waits; may fill partially | Large slippage once triggered | Partial or no fill |
| Fast spike then reversal | Filled at the extreme | Unaffected unless touched | Can be stopped out at the worst tick | May not fill at all |

Exchange safeguards also matter. Indian exchanges have **price bands (circuit limits)**; an order priced outside the band is rejected. US stocks have **Limit Up-Limit Down (LULD)** pauses. During a halt nothing fills, and your stop cannot protect you.

## Example

### 1. Worked numbers: a gap through a stop

You hold 100 shares of a hypothetical Indian stock bought at ₹1,000. You want to risk at most ₹20 per share.

- Planned exit: ₹980, so planned loss = (1,000 − 980) × 100 = **₹2,000**.
- Overnight, the company reports weak results. Next morning the stock **opens at ₹950**.

| Exit order you used | What happens | Exit price | Loss |
| --- | --- | --- | --- |
| Sell stop-market (SL-M), trigger 980 | Triggered at the open, fills near 950 | ≈ ₹950 | (1,000 − 950) × 100 = **₹5,000** |
| Sell stop-limit (SL), trigger 980, limit 975 | Triggered, but price never gets back to 975 | No fill | Still holding; loss keeps floating |
| No stop | Nothing happens | n/a | Unlimited until you act |

The stop-market loss was 2.5 times the plan. The stop-limit "protected the price" but provided no protection at all.

A US example with the same logic: long 50 shares of a hypothetical S&P 500 stock at $200 with a sell stop at $190. Earnings miss; the stock opens at $172. A stop-market fills near $172: loss = (200 − 172) × 50 = **$1,400** instead of the planned (200 − 190) × 50 = $500.

### 2. Worked numbers: a buy limit fills better than its price

You place a buy limit at ₹952. The stock opens at ₹950. A buy limit means "₹952 **or lower**", so you are filled at about ₹950. Limits can give **price improvement**; they never fill worse.

### 3. A trailing stop

Long at $100 with a 5% trailing stop:

| Highest price since entry | Stop level (high × 0.95) |
| --- | --- |
| $100 | $95.00 |
| $110 | $104.50 |
| $120 | $114.00 |
| Price falls to $114 | Triggered; market sell near $114 (or lower in a gap) |

Locked-in profit if filled at the trigger: 114 − 100 = **$14 per share**.

### 4. Simulating fills on bars with pandas

This toy simulator shows the gap problem on five hypothetical 5-minute bars. Bar 3 opens at ₹950 after a news gap.

```python
import pandas as pd

# Hypothetical 5-minute bars for a stock (INR). Bar 3 gaps down after news.
bars = pd.DataFrame({
    "open":  [1000, 998, 996, 950, 955],
    "high":  [1002, 999, 997, 958, 962],
    "low":   [ 997, 995, 990, 945, 950],
    "close": [ 998, 996, 992, 955, 960],
})

def sell_stop_market(bars, trigger):
    for i, b in bars.iterrows():
        if b.open <= trigger:            # gapped through the trigger: fill near the open
            return i, int(b.open)
        if b.low <= trigger:             # traded down through it inside the bar
            return i, trigger            # (optimistic: real fills can be worse)
    return None, None

def sell_stop_limit(bars, trigger, limit):
    armed = False
    for i, b in bars.iterrows():
        if not armed and b.low <= trigger:
            armed = True                 # trigger hit: now a limit sell at `limit`
        if armed and b.high >= limit:    # a sell limit needs price >= limit
            return i, limit
    return None, None

def buy_limit(bars, limit):
    for i, b in bars.iterrows():
        if b.open <= limit:              # opened below our limit: we get the better price
            return i, int(b.open)
        if b.low <= limit:
            return i, limit
    return None, None

print("Stop-market sell, trigger 980   :", sell_stop_market(bars, 980))
print("Stop-limit sell, 980 / limit 975:", sell_stop_limit(bars, 980, 975))
print("Buy limit at 952                :", buy_limit(bars, 952))
```

Expected output:

```text
Stop-market sell, trigger 980   : (3, 950)
Stop-limit sell, 980 / limit 975: (None, None)
Buy limit at 952                : (3, 950)
```

The stop-market exits at bar 3 at ₹950 (₹30 of slippage per share); the stop-limit never fills because price never trades back up to ₹975. Real backtests ([[backtesting]]) should model fills this conservatively; assuming every stop fills exactly at its trigger flatters results.

### 5. Order state over its life

```mermaid
stateDiagram-v2
  [*] --> Pending: placed
  Pending --> Open: accepted by exchange
  Pending --> Rejected: failed checks
  Open --> PartiallyFilled: some quantity traded
  PartiallyFilled --> Filled: rest traded
  Open --> Filled: all traded
  Open --> Cancelled: you cancel
  PartiallyFilled --> Cancelled: you cancel rest
  Open --> Expired: validity ends
  Filled --> [*]
  Cancelled --> [*]
  Expired --> [*]
  Rejected --> [*]
```

## Pitfalls

- **Treating a stop as a guaranteed price.** A stop-market guarantees an exit attempt, not a price. Size positions assuming the stop can slip, especially through results days and weekends ([[position-sizing]], [[stop-loss-placement]]).
- **Using stop-limits as protective stops without understanding them.** In a gap, a stop-limit can leave you holding a fast-falling position. If you use one, set the limit well beyond the trigger, and watch the position.
- **Market orders in illiquid instruments.** Deep out-of-the-money options, small-cap stocks and pre-market sessions can have wide spreads. A market order can fill many ticks away. Use limits there. Some Indian brokers block market orders in illiquid stock options for this reason, and NSE discontinued SL-M orders for index and stock options from 27 September 2021, so options stops are SL (stop-limit) orders.
- **Placing stops at obvious round numbers.** Many traders put stops at ₹1,000 or $50. Price often spikes through those levels. Consider structure and volatility instead ([[volatility-indicators]]).
- **Forgetting the order is still live.** A GTC or GTT order you forgot about can fill weeks later, after the reason for it is gone. Review open orders daily.
- **AMO and opening prices.** An AMO market order executes at the opening price, which may be far from yesterday's close after news. Use a limit price on AMOs.
- **Partial fills.** A limit order for 500 shares may fill 120 and leave 380 open. Your exits and position size must handle that.
- **Price bands and rejections.** In India, orders outside the day's price band are rejected; in a circuit (locked limit), there may be no counterparty at all.

> **Note:** Before you rely on any order type, place a tiny or paper-traded version and watch how your broker displays, triggers and fills it. Broker implementations differ more than textbooks suggest.

## Revision questions

<details>
<summary>What is the fundamental trade-off between a market order and a limit order?</summary>

A market order gives near-certain execution but no price guarantee, so it can suffer slippage. A limit order guarantees the price (your limit or better) but not execution, so you may miss the trade.

</details>

<details>
<summary>Your sell stop-limit has trigger ₹980 and limit ₹975, and the stock opens at ₹950. What happens?</summary>

The trigger is hit, so a limit sell at ₹975 is placed, but the market is at ₹950 and a sell limit only fills at ₹975 or higher. Unless price rises back to ₹975, the order does not fill and you remain in the losing position.

</details>

<details>
<summary>Where do you place a buy stop and a sell stop relative to the current price, and what is each typically used for?</summary>

A buy stop goes above the current price: to enter on a breakout or to limit losses on a short position. A sell stop goes below the current price: to exit a long position if it falls, or to enter a short on a breakdown.

</details>

<details>
<summary>What is the difference between IOC and FOK?</summary>

IOC (immediate or cancel) fills whatever quantity is available immediately and cancels the rest, so partial fills are allowed. FOK (fill or kill) requires the whole quantity to fill immediately or the entire order is cancelled.

</details>

<details>
<summary>What is an OCO order and how does a bracket order use it?</summary>

OCO (one-cancels-other) links two orders so that when one fills, the other is cancelled. A bracket order places an entry plus a take-profit and a stop-loss; once the entry fills, the two exits form an OCO pair so only one of them can close the trade.

</details>

<details>
<summary>A 5% trailing stop is set on a long bought at $100. Price rises to $130 and then falls. Where is the stop, and what is the locked-in profit if it fills at the trigger?</summary>

The stop trails to 130 × 0.95 = $123.50. If filled there, the profit is 123.50 − 100 = $23.50 per share (less in a gap or fast market).

</details>

## Related

- [[how-markets-work]]
- [[brokers-and-platforms]]
- [[stop-loss-placement]]
- [[position-sizing]]
- [[day-trading]]
- [[broker-apis-and-live-trading]]
