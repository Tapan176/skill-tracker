---
title: "Forex basics"
summary: "How the currency market works: pairs, base and quote, pips and lots, the 24-hour sessions, majors vs minors vs exotics, leverage, rollover swaps, spot vs CFDs vs exchange futures, and what Indian residents are and are not allowed to trade."
parent: trading-basics
order: 30
level: beginner
tags: [trading, forex, currencies, leverage]
updated: 2026-12-09
sources:
  - https://www.bis.org/media-releases/20250930-global-fx-trading-hits-96-trillion-day-april-2025-and-otc-interest-rate-derivatives-surge-79
  - https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=146
  - https://cftc.gov/CFTC/PressRoom/PressReleases/forexfinalrule_qa
  - https://www.fca.org.uk/news/press-releases/fca-confirms-permanent-restrictions-sale-cfds-and-cfd-options-retail-consumers
  - https://icicidirect.com/currency-forex-trading/currency-futures
---

## TL;DR

The **foreign exchange (forex, FX)** market is where currencies are exchanged; at about **$9.6 trillion a day** (BIS survey, April 2025) it is the largest market in the world. You always trade a **pair**, such as EUR/USD: buying it means buying euros and selling dollars. Price moves are measured in **pips** and position size in **lots**, and retail forex is usually traded with high **leverage**, which is why it is so dangerous. For Indian residents the rules are strict: currency trading is allowed only on recognised Indian exchanges (NSE, BSE, MSE) in permitted pairs, and RBI warns that trading on overseas online forex platforms is illegal.

## Explained simply

### The problem, before any jargon

Every country has its own money, and people constantly need to swap one for another: a company in India paying a supplier in Germany, a tourist landing in Tokyo, a fund buying US shares. Those swaps happen at a price, the **exchange rate**, and that price moves all day. Some people trade currencies only because they need the other money. Others trade purely to profit from the moves. Together they make the **foreign exchange (forex, FX)** market, about $9.6 trillion of trades a day (BIS survey, April 2025), the biggest market there is.

The trouble for a beginner is that currency prices usually move by tiny fractions, like 0.0040 of a dollar in a day. To make those moves feel worth trading, the industry invented special units (pips and lots) and lets retail traders borrow heavily (leverage). Those two inventions are exactly what make forex both confusing and dangerous. This section builds them up one at a time.

### The picture to keep in your head

Picture an airport exchange counter with a board of prices.

- The board says "EUR/USD 1.0850". This is a **currency pair**: two currencies quoted against each other. The first one, EUR, is the **base currency**, the thing being priced. The second one, USD, is the **quote currency**, the money you pay with. So 1 euro costs 1.0850 dollars.
- If you hand over dollars and take euros, you have **bought the pair** (gone **long**): you win if the euro becomes more expensive. If you do the reverse, you have **sold the pair** (gone **short**).
- The counter shows two prices: it buys euros from you at 1.0849 (the **bid**) and sells euros to you at 1.0850 (the **ask**). The gap between them is the **spread**, the counter's built-in fee.
- The smallest move the board normally shows in the fourth decimal place, 0.0001, is called a **pip**. For pairs priced in Japanese yen, where numbers look like 150.00, a pip is 0.01 instead.
- The counter only deals in fixed bundle sizes, called **lots**: a **standard lot** is 100,000 units of the base currency, a **mini lot** 10,000 and a **micro lot** 1,000.

Now the dangerous part. This counter lets you control a bundle worth $10,850 while only leaving a deposit of $361.67 on the desk. The deposit is the **margin**, and the ratio of the bundle to the deposit is the **leverage** (here 30:1, the retail limit on major pairs in the UK and EU). Your gains and losses are on the whole bundle, not on the deposit.

Finally, if you keep your bundle overnight, the counter pays you or charges you a small interest amount, the **swap** (or **rollover**). It depends on whether the currency you hold earns more interest than the one you borrowed.

Where the picture breaks: a real airport counter hands you actual cash. Most retail forex apps never give you any currency. You hold a position or a **CFD** (contract for difference), which is a private bet with the broker on the price difference, and the broker may be on the other side of your bet.

### Step by step: one mini-lot trade

You think the euro will strengthen against the dollar. You buy 1 mini lot (10,000 euros) of EUR/USD on a 30:1 account.

1. **Entry.** The quote is 1.0849 / 1.0850. You buy at the ask, 1.0850. The position is worth 10,000 × 1.0850 = $10,850.
2. **Margin locked.** At 30:1, the broker holds 10,850 / 30 = **$361.67** of your money as margin.
3. **Pip value.** One pip is 0.0001. On 10,000 units, 0.0001 × 10,000 = **$1 per pip**. Profit is counted in the quote currency, dollars here.
4. **Instant cost.** If you closed at once, you would sell at the bid, 1.0849: a 1-pip loss, $1. That is the spread.
5. **Price rises.** The next day you sell at 1.0890. Move = 1.0890 − 1.0850 = 0.0040 = **40 pips**. Profit = 40 × $1 = **$40**.
6. **Compare to margin.** $40 / $361.67 = **about 11%** gain on the money you put down, from a price move of under 0.4%.
7. **Overnight.** Because you held past the daily cut-off (usually 17:00 New York time), a swap was added or subtracted. It is small for one night but adds up over weeks.

Run it in reverse: a 40-pip fall loses $40, about 11% of the margin. About 362 pips against you (a move of roughly 3.3%) would erase the whole deposit, and in practice the broker closes you out before that.

| Step | Value |
| --- | --- |
| Position value | $10,850 |
| Margin at 30:1 | $361.67 |
| Pip value (mini lot) | $1 |
| Move | +40 pips |
| P&L | +$40 (about +11% of margin) |

### Why the quote currency matters

Your profit always arrives in the second currency of the pair. For EUR/USD that is dollars, which is convenient. For USD/JPY it is yen: a 60-pip move on a standard lot is 0.60 × 100,000 = ¥60,000, which you then convert back to dollars at the current rate. This is why pip values are fixed on some pairs and drift on others.

### The kinds of pairs and when they trade

- **Majors** pair the US dollar with another big currency (EUR/USD, USD/JPY, GBP/USD). They have the tightest spreads.
- **Minors** or **crosses** pair two big currencies without the dollar (EUR/GBP).
- **Exotics** pair a major with an emerging-market currency (USD/INR, USD/TRY). Spreads are wide and prices can jump.

There is no central building. Banks and dealers trade with each other electronically, which is called **OTC** (over the counter), so the market follows the sun from Sydney to Tokyo to London to New York, five days a week. The busiest stretch is when London and New York are both open.

### What this means in India

For Indian residents the rules are strict (RBI FAQ, as of 2026). You may trade currency futures and options only on recognised Indian exchanges (NSE, BSE, MSE), through a SEBI-registered broker, in permitted pairs such as USD/INR or EUR/USD. These are **exchange-traded futures**: standard contracts with public prices, guaranteed by a clearing corporation instead of a broker. Overseas forex and CFD apps advertised on social media are unauthorised, and sending money abroad under LRS to fund them is not permitted.

### How to spot it

- A price with four decimals (or two for yen) and a "/" between currency codes: you are looking at a pair, base first.
- An app quoting "1:500 leverage" or "trade with $100": that is margin trading, and your losses run on the full position size.
- "Swap" or "rollover" lines in your statement: interest for holding overnight.
- Two prices side by side: the gap is the spread you pay on every trade.
- From India, any platform that is not an Indian exchange via a SEBI-registered broker: treat it as off limits.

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
