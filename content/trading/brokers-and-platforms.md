---
title: "Brokers and platforms"
summary: "How to choose a regulated broker, what trading, demat, cash and margin accounts are, what trading really costs (brokerage, taxes, spreads), and the role of charting platforms, data feeds, APIs and paper trading."
parent: null
order: 30
level: beginner
tags: [trading, execution, brokers, platforms]
updated: 2026-12-08
sources:
  - https://investor.sebi.gov.in/Investor-charter.html
  - https://www.nsdl.com/investor/investor-charter
  - https://www.finra.org/investors/learn-to-invest/brokerage-accounts
  - https://brokercheck.finra.org/
  - https://www.sipc.org/for-investors/what-sipc-protects
  - https://groww.in/blog/what-is-stt
---

## TL;DR

A **broker** is the regulated firm that sends your orders to the exchange and holds your money and securities. Choose one first for **safety** (regulated, segregated client assets, good track record), then for **costs** and **tools**. In India you need a **trading account** with a SEBI-registered broker and a **demat account** with a depository participant (NSDL or CDSL). In the US you open a **cash** or **margin** brokerage account with a SEC-registered, FINRA-member broker-dealer. Charting platforms such as TradingView, data feeds and APIs are separate layers on top. Paper-trade before you risk real money.

## Core idea

### The layers

```mermaid
flowchart TB
  You["You"] --> P["Platform: broker app, TradingView, API script"]
  P --> B["Broker (SEBI / SEC + FINRA registered)"]
  B --> X["Exchange: NSE, BSE, NYSE, Nasdaq"]
  X --> CC["Clearing corporation: guarantees settlement"]
  CC --> D["Depository: NSDL / CDSL (India), DTC (US)"]
  D --> DA["Your demat or brokerage account holdings"]
  F["Data feed"] --> P
```

- **Broker (stock broker / broker-dealer)**: member of the exchange that accepts your orders, checks margin, and routes them. It must be registered with the regulator: **SEBI** in India; the **SEC** and **FINRA** in the US.
- **Clearing corporation**: sits between buyer and seller after a trade and guarantees settlement (NSE Clearing, ICCL in India; NSCC in the US).
- **Depository**: keeps the electronic record of who owns which shares. India has two, **NSDL** and **CDSL**; your **depository participant (DP)**, usually your broker, opens your demat account with one of them.
- **Settlement**: the exchange of cash and shares. Indian equities settle **T+1** (fully since January 2023) and US equities settle **T+1** (since 28 May 2024): one business day after the trade date.

### Account types

| Account | Where | What it is |
| --- | --- | --- |
| **Trading account** | India | Used to place orders on exchanges; holds the money side |
| **Demat account** | India | Holds your shares electronically at NSDL or CDSL |
| **Cash account** | US (and the default idea everywhere) | You can only buy with money you have; no borrowing |
| **Margin account** | US | Broker lends you money against your holdings; enables short selling. See [[margin-and-leverage]] |
| **MTF (margin trading facility)** | India | Broker funds part of a delivery purchase; you pay interest and the shares are pledged |
| **Intraday / F&O product types** | India | Broker "products" (names vary, e.g. CNC for delivery, MIS for intraday, NRML for carried F&O) that decide margin and auto square-off |

US cash-account detail: buying with unsettled sale proceeds and then selling before those funds settle can cause a **good faith violation**, and repeated violations restrict the account. In 2026 US day-trading rules are also changing: FINRA's new intraday margin standards replace the old **pattern day trader** rule and its $25,000 minimum (effective 4 June 2026, with firms allowed to phase in until 20 October 2027), so check how your broker has implemented them ([[day-trading]], [[margin-and-leverage]]).

### Choosing a broker: what actually matters

| Criterion | What to check | Why |
| --- | --- | --- |
| **Regulation** | SEBI registration number (India); SEC registration, FINRA membership via BrokerCheck, SIPC membership (US) | Unregulated or offshore platforms give you no investor protection |
| **Client asset safety** | Segregation of client funds and securities; in the US, SIPC covers up to $500,000 per customer per capacity, of which up to $250,000 for cash, if the broker fails (not market losses) | You care most about this on the day something goes wrong |
| **Costs** | Brokerage, statutory charges, spreads, platform and data fees, interest on margin, DP charges | Costs compound against every trade, especially for active traders |
| **Products** | Equities, F&O, currencies, commodities, US stocks, options | Only open what you will use |
| **Tools** | Order types (brackets, GTT, trailing stops), charting, alerts, mobile app stability | Outages on volatile days are a real risk |
| **API** | Official API, rate limits, paper/sandbox environment, cost | Needed for [[algo-trading-python]] |
| **Support and reporting** | Contract notes, tax P&L reports, grievance process | You need clean records for [[taxes-and-regulation]] and your [[trading-journal]] |

**Discount brokers** charge low flat fees and offer few services; **full-service brokers** charge more (often a percentage) and add research and relationship managers. Research does not make your trading profitable; costs reliably make it less profitable.

### What a trade really costs

- **Brokerage**: the broker's fee. In 2026 many Indian discount brokers charge ₹0 for equity delivery and a flat fee (around ₹20) or a small percentage per executed intraday or F&O order; check current pricing.
- **Statutory charges (India)**: **STT** (securities transaction tax: 0.1% on both sides for equity delivery, 0.025% on the sell side for intraday equity; F&O rates were raised from 1 April 2026 to 0.05% on futures sales and 0.15% on options premium sales), exchange transaction charges, SEBI turnover fee, **stamp duty** on the buy side, and **GST** at 18% on brokerage and exchange/SEBI fees.
- **US**: commission is often $0 for online stock trades, but you still pay the **spread**, small regulatory fees on sales, and options contract fees. "Zero commission" brokers may earn from **payment for order flow (PFOF)**, where market makers pay to execute customer orders.
- **Hidden costs**: spread and **slippage** ([[order-types]]), margin interest, DP charges when you sell from demat, currency conversion for foreign stocks.

### Platforms, data and paper trading

- **Charting platforms**: your broker's app, or third-party tools such as **TradingView**, which can connect to some brokers for order placement. Charts are only as good as the data behind them.
- **Data feeds**: **real-time** data usually costs money or is bundled by the broker; free data is often **delayed** (commonly 15 minutes) or end-of-day. Free libraries such as `yfinance` scrape public pages; fine for learning, not for live trading ([[market-data-with-python]]).
- **APIs**: brokers such as Zerodha (Kite Connect), Interactive Brokers and Alpaca offer APIs. In India, SEBI's February 2025 circular created a framework for retail algo trading through broker APIs (registered algos, order tagging, limits); check its current status before automating ([[broker-apis-and-live-trading]]).
- **Paper trading**: simulated trading with fake money (TradingView, Interactive Brokers and Alpaca offer it). It tests your process and platform skills but not your psychology, and simulated fills are usually kinder than real ones.

## Explained simply

Think of the stock exchange as a wholesale market you are not allowed to enter yourself.

- The **broker** is the licensed agent who walks in and trades on your behalf. You want one with a valid licence, a clean record and honest fees.
- The **demat account** is your locker in a bank vault (the depository). The agent buys the goods, but they are stored in **your** locker, not the agent's shop. That separation is why a broker failing does not automatically mean your shares are gone.
- The **charting platform** is your binoculars: it helps you see the market but does not trade for you unless you connect it to the agent.
- The **data feed** is the live news ticker. A delayed ticker is fine for homework, dangerous for fast decisions.
- **Paper trading** is a flight simulator: excellent for learning the controls, but your heart rate is different when the plane is real.

## Example

### 1. Worked numbers: cost of a small Indian round trip

Buy 100 shares at ₹500, sell at ₹505. Gross profit = (505 − 500) × 100 = **₹500**. Turnover = 50,000 + 50,500 = ₹1,00,500.

Delivery trade at a ₹0-brokerage broker (illustrative 2026 rates):

| Charge | Calculation | Amount |
| --- | --- | --- |
| STT | 0.1% × 1,00,500 | ₹100.50 |
| Exchange transaction charge | ≈0.00297% × 1,00,500 | ₹2.98 |
| SEBI fee | ₹10 per crore × 1,00,500 / 1,00,00,000 | ₹0.10 |
| Stamp duty | 0.015% × 50,000 (buy side) | ₹7.50 |
| GST | 18% × (0 + 2.98 + 0.10) | ₹0.55 |
| **Total** | | **₹111.64** |

Net profit ≈ 500 − 111.64 = **₹388.36**: costs took 22% of the gross profit on this small move. The same move as an intraday trade with ₹20 per order brokerage costs about ₹65, because intraday STT is lower. A US trade of 100 shares at $50 with $0 commission and a $0.02 spread still costs about 100 × 0.02 = **$2** in spread to get in and out at mid-price, plus tiny regulatory fees.

### 2. The same calculation in Python

```python
# Illustrative Indian equity cost model (rates as of 2026; check your broker's
# charges page, exchange circulars and the latest Budget before relying on them).
STT_DELIVERY = 0.001      # 0.1% on buy and on sell
STT_INTRADAY = 0.00025    # 0.025% on sell side only
EXCH_TXN     = 0.0000297  # NSE equity transaction charge, approx.
SEBI_FEE     = 10 / 1e7   # Rs 10 per crore
STAMP_DELIV  = 0.00015    # 0.015% on buy
STAMP_INTRA  = 0.00003    # 0.003% on buy
GST          = 0.18       # on brokerage + exchange + SEBI fees

def round_trip(buy, sell, qty, brokerage_per_order, intraday):
    bv, sv = buy * qty, sell * qty
    turnover = bv + sv
    brokerage = 2 * brokerage_per_order
    stt = sv * STT_INTRADAY if intraday else turnover * STT_DELIVERY
    exch = turnover * EXCH_TXN
    sebi = turnover * SEBI_FEE
    stamp = bv * (STAMP_INTRA if intraday else STAMP_DELIV)
    gst = GST * (brokerage + exch + sebi)
    total = brokerage + stt + exch + sebi + stamp + gst
    gross = sv - bv
    return round(gross, 2), round(total, 2), round(gross - total, 2)

# 100 shares bought at Rs 500, sold at Rs 505
for name, fee, intra in [("Discount, intraday", 20, True),
                         ("Discount, delivery", 0, False),
                         ("Full-service Rs150/order", 150, False)]:
    g, c, n = round_trip(500, 505, 100, fee, intra)
    print(f"{name:30s} gross={g:8.2f} costs={c:7.2f} net={n:8.2f}")
```

Expected output:

```text
Discount, intraday             gross=  500.00 costs=  64.97 net=  435.03
Discount, delivery             gross=  500.00 costs= 111.64 net=  388.36
Full-service Rs150/order       gross=  500.00 costs= 465.64 net=   34.36
```

The full-service line shows how a percentage-style fee can erase a small trade's profit. Run the function on your own typical trade size and holding style, then multiply by how many trades you plan per year.

### 3. A checklist flow for picking a broker

```mermaid
flowchart TD
  A["Shortlist brokers"] --> B{"Registered with SEBI or SEC/FINRA?"}
  B -->|"no"| Z["Reject"]
  B -->|"yes"| C{"Client assets segregated, clean record?"}
  C -->|"no"| Z
  C -->|"yes"| D{"Offers the products you need?"}
  D -->|"no"| Z
  D -->|"yes"| E["Compare total costs for YOUR trade size"]
  E --> F["Test app and paper trade"]
  F --> G["Open account, start small"]
```

## Pitfalls

- **Using unregulated or offshore platforms.** Apps advertising huge leverage on forex, CFDs or crypto derivatives are often not authorised in your country. In India, the RBI publishes an **Alert List** of unauthorised forex trading platforms; trading forex on them is not permitted. Verify registration on the regulator's own website, not the app's claims.
- **Comparing only headline brokerage.** Statutory charges, spreads, data, margin interest and DP fees often matter more. Model a round trip at your size, as above.
- **Leaving large idle cash with a broker.** Protection schemes have limits and conditions. Keep only what you need for trading.
- **Trusting delayed or unofficial data.** A 15-minute-delayed chart can look perfect while the real price has moved. Know which feed you are looking at.
- **Platform outages.** Brokers and apps do go down on volatile days. Have the broker's phone dealing number and a backup way to close positions.
- **Sharing login or API credentials** with "tip" groups or third-party bots. You remain responsible for every trade, and it may breach your broker's terms and regulations.
- **Assuming paper results transfer.** Paper fills ignore queue position, partial fills and emotion; expect live results to be worse ([[trading-psychology]]).

> **Note:** No broker feature, platform or premium data feed gives you an edge by itself. It only removes friction. The edge, if any, has to come from your process, risk management and costs.

## Revision questions

<details>
<summary>What is the difference between a trading account and a demat account in India?</summary>

The trading account is used to place orders on the exchange and handles the money side. The demat account, opened through a depository participant with NSDL or CDSL, holds the shares electronically in your name.

</details>

<details>
<summary>What does SIPC protect in the US, and what does it not?</summary>

If a SIPC-member broker fails, SIPC protects customer securities and cash up to $500,000 per customer (per capacity), including up to $250,000 in cash. It does not protect against market losses from falling prices or bad investment decisions.

</details>

<details>
<summary>Name four cost components of an Indian equity trade besides brokerage.</summary>

Securities transaction tax (STT), exchange transaction charges, SEBI turnover fees, stamp duty on the buy side, GST on brokerage and fees, and DP charges when selling from demat. Spreads and slippage are additional implicit costs.

</details>

<details>
<summary>Why can a "zero-commission" US broker still be expensive to trade with?</summary>

You still pay the bid-ask spread and any slippage, plus small regulatory fees and options contract fees. Brokers may earn via payment for order flow or margin interest, so execution quality and financing costs matter.

</details>

<details>
<summary>What does paper trading test well, and what does it miss?</summary>

It tests your rules, platform skills and order handling without risking money. It misses real emotions, partial fills, queue position and realistic slippage, so live results are usually worse.

</details>

## Related

- [[order-types]]
- [[margin-and-leverage]]
- [[how-markets-work]]
- [[taxes-and-regulation]]
- [[broker-apis-and-live-trading]]
- [[trading-journal]]
