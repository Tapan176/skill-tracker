---
title: "Forex basics"
summary: "How the currency market works: pairs, base and quote, pips and lots, the 24-hour sessions, majors vs minors vs exotics, leverage, rollover swaps, spot vs CFDs vs exchange futures, and what Indian residents are and are not allowed to trade."
parent: trading-basics
order: 30
level: beginner
tags: [trading, forex, currencies, leverage]
updated: 2026-12-08
sources:
  - https://www.bis.org/media-releases/20250930-global-fx-trading-hits-96-trillion-day-april-2025-and-otc-interest-rate-derivatives-surge-79
  - https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=146
  - https://cftc.gov/CFTC/PressRoom/PressReleases/forexfinalrule_qa
  - https://www.fca.org.uk/news/press-releases/fca-confirms-permanent-restrictions-sale-cfds-and-cfd-options-retail-consumers
  - https://icicidirect.com/currency-forex-trading/currency-futures
---

## TL;DR

The **foreign exchange (forex, FX)** market is where currencies are exchanged; at about **$9.6 trillion a day** (BIS survey, April 2025) it is the largest market in the world. You always trade a **pair**, such as EUR/USD: buying it means buying euros and selling dollars. Price moves are measured in **pips** and position size in **lots**, and retail forex is usually traded with high **leverage**, which is why it is so dangerous. For Indian residents the rules are strict: currency trading is allowed only on recognised Indian exchanges (NSE, BSE, MSE) in permitted pairs, and RBI warns that trading on overseas online forex platforms is illegal.

## Core idea

### Currency pairs: base and quote

A quote like **EUR/USD = 1.0850** means 1 euro (the **base currency**, first) costs 1.0850 US dollars (the **quote currency**, second).

- **Buy (go long) EUR/USD**: you buy euros and sell dollars, betting the euro strengthens against the dollar.
- **Sell (go short) EUR/USD**: the opposite.
- Your profit or loss arrives in the **quote currency** (dollars for EUR/USD, yen for USD/JPY), and must be converted to your account currency.

Brokers quote a **bid** and **ask**, for example 1.0849 / 1.0850. The difference is the **spread**, often the main cost in spot forex.

### Pips, pipettes and lots

- A **pip** (percentage in point) is the standard unit of price movement: **0.0001** for most pairs, **0.01** for pairs quoted in Japanese yen (USD/JPY, EUR/JPY). Many brokers show a fifth decimal, a **pipette** (one tenth of a pip).
- A **lot** is a standard position size measured in units of the base currency.

| Lot | Units of base currency | Pip value on EUR/USD |
| --- | --- | --- |
| **Standard lot** | 100,000 | $10 |
| **Mini lot** | 10,000 | $1 |
| **Micro lot** | 1,000 | $0.10 |

**Pip value** = pip size × units, in the quote currency. For 100,000 EUR/USD: 0.0001 × 100,000 = $10 per pip. For 100,000 USD/JPY: 0.01 × 100,000 = ¥1,000 per pip, which is about $6.67 at a rate of 150.00 (1,000 / 150).

### Majors, minors and exotics

| Category | Definition | Examples | Typical spread and liquidity |
| --- | --- | --- | --- |
| **Majors** | Pairs with USD and another major currency | EUR/USD, USD/JPY, GBP/USD, USD/CHF, AUD/USD, USD/CAD, NZD/USD | Tightest spreads, deepest liquidity |
| **Minors (crosses)** | Two major currencies without USD | EUR/GBP, EUR/JPY, GBP/JPY | Slightly wider |
| **Exotics** | A major plus an emerging-market currency | USD/INR, USD/TRY, USD/ZAR, USD/MXN | Wide spreads, gap risk, capital controls |

The US dollar is on one side of about 89% of all FX trades (BIS 2025).

### Sessions: a 24-hour, 5-day market

Spot forex has no central exchange: it is an **OTC** network of banks, dealers and electronic platforms, so it trades around the clock from Monday morning in Sydney to Friday evening in New York.

| Session | Approx. hours (GMT) | Approx. hours (IST, GMT+5:30) | Character |
| --- | --- | --- | --- |
| Sydney | 22:00 to 07:00 | 03:30 to 12:30 | Quieter |
| Tokyo | 00:00 to 09:00 | 05:30 to 14:30 | JPY, AUD active |
| London | 08:00 to 17:00 | 13:30 to 22:30 | Largest volume |
| New York | 13:00 to 22:00 | 18:30 to 03:30 | USD data releases |

Hours shift by an hour when Europe and the US change daylight saving time. The **London/New York overlap** (about 13:00 to 17:00 GMT) is usually the most liquid period. Major data releases (US jobs report, CPI, central bank decisions) cause sudden jumps; see [[macro-and-news-events]].

```mermaid
flowchart LR
  SYD["Sydney"] --> TOK["Tokyo"]
  TOK --> LON["London"]
  LON --> OVL["London and New York overlap: peak liquidity"]
  OVL --> NY["New York"]
  NY --> SYD
```

### Leverage and margin

Retail forex is traded on **margin**: you put up a small deposit and the broker lets you control a much larger position. **Leverage** = position value / margin.

| Region (retail clients) | Maximum leverage on major pairs | Others |
| --- | --- | --- |
| **US** (CFTC/NFA rules since 2010) | 50:1 (2% margin) | 20:1 (5%) on non-major pairs |
| **UK** (FCA) and **EU** (ESMA-based rules) | 30:1 (3.33% margin) | 20:1 on non-major pairs, gold and major indices; brokers must also close out positions at 50% of required margin and provide **negative balance protection** |
| **India** (exchange-traded currency derivatives) | Set by exchange margin (SPAN plus extreme loss margin), typically only a few percent | Not offered as "leverage ratio" products |

At 30:1, a 1% move against you costs 30% of your margin; a 3.33% move wipes it out. Full maths in [[margin-and-leverage]].

### Rollover and swap

Holding a spot or CFD position past the daily cut-off (usually 17:00 New York time) means it is **rolled over** to the next day. You receive or pay a **swap** (rollover interest) based roughly on the interest-rate difference between the two currencies, minus the broker's markup:

swap per day ≈ position notional × (interest rate of currency bought − interest rate of currency sold) / 365 − broker fee

Wednesday rollovers are usually tripled to cover the weekend. Strategies that hold high-yielding currencies to earn the swap are called **carry trades**; they can unwind violently.

### Spot vs CFD vs exchange-traded futures

| | Spot forex (OTC) | CFD (contract for difference) | Exchange currency futures/options |
| --- | --- | --- | --- |
| What you own | A position with a dealer | A contract with the broker paying the price difference | A standardised exchange contract |
| Counterparty | Dealer or bank | The CFD broker | Clearing corporation |
| Prices | Dealer quotes | Broker's own prices | Public order book |
| Costs | Spread, swap | Spread, swap, sometimes commission | Brokerage, exchange fees, taxes |
| Who regulates (examples) | CFTC/NFA (US) | FCA (UK); CFDs are not allowed for US retail | SEBI and RBI (India), CFTC (US) |

In a CFD you never own any currency; you have a bet with your broker, which may be the other side of your trade.

### India: what is legal

Under the Foreign Exchange Management Act (**FEMA**) and RBI rules (RBI FAQ on forex transactions, as of 2026):

- Residents may trade **currency futures and options on recognised Indian exchanges** (NSE, BSE, MSE). Pairs offered include **USD/INR, EUR/INR, GBP/INR and JPY/INR**, and cross pairs **EUR/USD, GBP/USD and USD/JPY**.
- Derivatives on **INR pairs** are permitted for **hedging exchange rate risk**; RBI's FAQ says **foreign-currency pairs** (like EUR/USD) have no purpose restriction.
- Forex trades must be done only with RBI-authorised persons, on RBI-authorised **electronic trading platforms (ETPs)** or on recognised exchanges. Using unauthorised platforms (most overseas forex and CFD apps advertised on social media) exposes residents to penal action under FEMA.
- RBI publishes an **Alert List** of unauthorised forex platforms, and says the list is not exhaustive: not being on it does not mean a platform is authorised.
- Remitting money abroad under the **Liberalised Remittance Scheme (LRS)** for margin or margin calls on overseas exchanges or counterparties is **not permitted**.

NSE's USD/INR futures: lot size **USD 1,000**, tick size **₹0.0025**, trading 09:00 to 17:00 IST, **cash-settled** in INR at the RBI reference rate.

## Explained simply

Imagine you are at an airport exchange counter. The board says "1 EUR = 1.0850 USD". If you think the euro will become more expensive tomorrow, you swap dollars for euros today and swap back tomorrow. That is a long EUR/USD trade.

Now imagine the counter offers to let you "control" €100,000 while only handing over €3,333 as a deposit (30:1 leverage). If the euro moves 1% in your favour you make €1,000, a 30% gain on your deposit. If it moves 1% against you, you lose €1,000, which is 30% of your deposit, and a 3.3% move takes all of it. The counter keeps a small cut on every swap (the spread), and charges or pays you a little interest if you leave the swap open overnight (rollover).

For someone in India, the rule is simple: only use the regulated counter inside the country (an Indian exchange through a SEBI-registered broker), not an app run from overseas.

## Example

### Worked example: pips and P&L

1. **Long EUR/USD, 1 mini lot (10,000 EUR)**: buy 1.0850, sell 1.0890.
   - Move = 1.0890 − 1.0850 = 0.0040 = **40 pips**.
   - P&L = 0.0040 × 10,000 = **+$40** (or 40 pips × $1 per pip).
2. **Short GBP/USD, 1 mini lot**: sell 1.2700, buy back 1.2745.
   - Move against you = 0.0045 = **45 pips**. P&L = −0.0045 × 10,000 = **−$45**.
3. **Long USD/JPY, 1 standard lot (100,000 USD)**: buy 150.00, sell 149.40.
   - Move = −0.60 = **−60 pips** (yen pip = 0.01).
   - P&L in yen = −0.60 × 100,000 = **−¥60,000**; in USD = −60,000 / 149.40 = **−$401.61**.

```python
import pandas as pd

def pip_size(pair):
    """JPY-quoted pairs use 0.01 as one pip; most others use 0.0001."""
    return 0.01 if pair.endswith("JPY") else 0.0001

trades = pd.DataFrame([
    # pair,     side, units (base currency), entry,  exit
    ("EURUSD", "long",  10_000, 1.0850, 1.0890),
    ("GBPUSD", "short", 10_000, 1.2700, 1.2745),
    ("USDJPY", "long", 100_000, 150.00, 149.40),
], columns=["pair", "side", "units", "entry", "exit"])

sign = trades["side"].map({"long": 1, "short": -1})
trades["pips"] = sign * (trades["exit"] - trades["entry"]) / trades["pair"].map(pip_size)
# P&L arrives in the QUOTE currency (the second one in the pair)
trades["pnl_quote"] = sign * (trades["exit"] - trades["entry"]) * trades["units"]
# Convert to USD: USD-quoted pairs are already USD; for USDJPY divide by the exit rate
trades["pnl_usd"] = trades.apply(
    lambda r: r.pnl_quote if r.pair.endswith("USD") else r.pnl_quote / r.exit, axis=1)
print(trades.round({"pips": 1, "pnl_quote": 2, "pnl_usd": 2}).to_string(index=False))
print("Total P&L in USD:", round(trades["pnl_usd"].sum(), 2))
```

Expected output:

```text
  pair  side  units   entry     exit  pips  pnl_quote  pnl_usd
EURUSD  long  10000   1.085   1.0890  40.0       40.0    40.00
GBPUSD short  10000   1.270   1.2745 -45.0      -45.0   -45.00
USDJPY  long 100000 150.000 149.4000 -60.0   -60000.0  -401.61
Total P&L in USD: -406.61
```

Notice the USD/JPY standard lot: a modest 60-pip move cost ten times the EUR/USD trade because the position was ten times larger.

### Worked example: leverage on a UK-style 30:1 account

Long 1 standard lot EUR/USD at 1.0850. Position value = 100,000 × 1.0850 = **$108,500**. Required margin at 30:1 = 108,500 / 30 = **$3,616.67**.

- A 50-pip move against you (to 1.0800) = 0.0050 × 100,000 = **−$500**, which is 500 / 3,616.67 = **13.8%** of the margin.
- If the account held only $4,000, the margin close-out rule (50% of required margin) would start closing positions once equity fell to 3,616.67 × 0.5 = **$1,808.33**. That is a loss of 4,000 − 1,808.33 = $2,191.67, or 2,191.67 / $10 per pip = **about 219 pips**, a move of only 0.0219 / 1.0850 = **about 2%** in the price.

Leverage turns ordinary daily moves into large account swings.

### Worked example: USD/INR futures on NSE

You buy 2 lots of USD/INR futures at a hypothetical **88.5000** and sell at **88.7500**.

- Move = 0.2500 INR per USD. Contract size = 2 × 1,000 = 2,000 USD.
- P&L = 0.2500 × 2,000 = **+₹500**, before brokerage, exchange fees, stamp duty and GST.
- Each tick (₹0.0025) is worth 0.0025 × 1,000 = **₹2.50 per lot**.

## Pitfalls

- **Using an unauthorised offshore forex or CFD app from India.** It is illegal under FEMA, you have no investor protection, and many such platforms are outright scams that block withdrawals. Check RBI's Alert List and use only SEBI-registered brokers on Indian exchanges.
- **Maximum leverage by default.** Just because a broker allows 30:1 (or 500:1 offshore) does not mean you should use it. Size by risk, not by available margin (see [[position-sizing]]).
- **Forgetting the quote currency.** P&L arrives in the quote currency; on JPY or INR pairs it must be converted, and pip values change with the exchange rate.
- **Ignoring swaps.** Holding a position for weeks can cost more in negative swap than the spread.
- **Trading through news.** Spreads widen sharply around central bank decisions and data releases; stops can fill far away.
- **Weekend gaps.** Spot FX closes Friday evening and reopens Sunday evening; political news over the weekend can gap prices past your stop.

> **Note:** The leverage maths in the 30:1 example above shows why EU and UK regulators require brokers to publish the percentage of retail CFD accounts that lose money; those disclosures commonly show a large majority losing.

## Revision questions

<details>
<summary>In EUR/USD = 1.0850, which is the base and which is the quote currency, and what does buying the pair mean?</summary>

EUR is the base and USD is the quote: 1 euro costs 1.0850 dollars. Buying the pair means buying euros and selling dollars, profiting if the euro strengthens against the dollar.

</details>

<details>
<summary>What is a pip on EUR/USD and on USD/JPY, and what is the pip value of one standard lot of EUR/USD?</summary>

0.0001 on EUR/USD and 0.01 on USD/JPY. One standard lot is 100,000 units, so one pip on EUR/USD is 0.0001 × 100,000 = $10.

</details>

<details>
<summary>What is a rollover swap and what determines its sign?</summary>

It is the interest paid or received for holding a spot or CFD position overnight. Its sign depends mainly on whether the currency you bought has a higher interest rate than the one you sold, minus the broker's markup.

</details>

<details>
<summary>How does a CFD differ from an exchange-traded currency future?</summary>

A CFD is a private contract with a broker that pays the price difference, with the broker as counterparty and its own prices. A future is a standardised exchange contract with public prices, guaranteed by a clearing corporation.

</details>

<details>
<summary>What forex trading is legal for an Indian resident?</summary>

Currency futures and options on recognised Indian exchanges (NSE, BSE, MSE) in permitted pairs such as USD/INR, EUR/INR, GBP/INR, JPY/INR and EUR/USD, GBP/USD, USD/JPY, through a SEBI-registered broker. Trading on unauthorised online platforms or remitting margin abroad under LRS is not permitted.

</details>

<details>
<summary>At 30:1 leverage, roughly what percentage price move against you wipes out your margin?</summary>

About 1/30 = 3.33%. In practice you are closed out earlier, for example at 50% of required margin under UK and EU rules.

</details>

## Related

- [[trading-basics]]
- [[how-markets-work]]
- [[margin-and-leverage]]
- [[futures-basics]]
- [[macro-and-news-events]]
- [[taxes-and-regulation]]
