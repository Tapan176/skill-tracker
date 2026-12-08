---
title: "Futures basics"
summary: "How futures contracts work: lot size and contract value, expiry, initial and maintenance margin, daily mark-to-market, fair value and cost of carry, contango and backwardation, basis, rollover, and hedging vs speculation, using Nifty and E-mini S&P 500 examples."
parent: trading-basics
order: 50
level: intermediate
tags: [trading, futures, derivatives, margin, hedging]
updated: 2026-12-08
sources:
  - https://www.cmegroup.com/markets/equities/sp/e-mini-sandp500.contractSpecs.html
  - https://www.sebi.gov.in/sebi_data/attachdocs/oct-2024/1727786261636.pdf
  - https://www.angelone.in/news/market-updates/nse-revises-lot-sizes-for-index-derivatives-from-december-2025-nifty-lot-size-to-reduce-to-65
  - https://www.icicidirect.com/ilearn/futures-and-options/articles/stt-changes-in-budget-2026-what-f-o-traders-should-know
  - https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1787233601328.pdf
---

## TL;DR

A **futures contract** is an exchange-traded agreement to buy or sell a fixed quantity of something (an index, a stock, a commodity, a currency) at a price agreed today, for settlement on a future **expiry** date. You do not pay the full value up front: you post **margin**, a deposit of roughly 10 to 20% for Indian index futures, so futures are **leveraged**. Every day the exchange **marks to market**: gains are credited and losses debited in cash, and if your margin runs low you must top it up or be closed out. Futures are used by **hedgers** to reduce risk and by **speculators** to bet on direction; for speculators they are zero-sum before costs, and SEBI data shows most individual derivatives traders lose.

## Core idea

### What a futures contract specifies

| Term | Meaning | Nifty 50 futures (NSE, 2026) | E-mini S&P 500 (CME) |
| --- | --- | --- | --- |
| **Underlying** | What the contract tracks | Nifty 50 index | S&P 500 index |
| **Lot size / multiplier** | Units per contract | **65** (from January 2026 contracts; was 75) | **$50 × index** |
| **Contract value** | Price × lot size | At 25,000: 25,000 × 65 = ₹16,25,000 | At 6,000: 6,000 × $50 = $300,000 |
| **Tick size** | Smallest price step | 0.10 index points (₹6.50 per lot) | 0.25 points = **$12.50** |
| **Expiry** | Last trading day | Monthly, last Tuesday of the month (since September 2025) | Quarterly (March, June, September, December), third Friday |
| **Settlement** | How it ends | Cash-settled | Cash-settled |

Stock futures on NSE are **physically settled**: if you hold one into expiry, you must take or give delivery of the shares. A smaller **Micro E-mini S&P 500** contract ($5 × index) exists for smaller US accounts.

In India, SEBI's October 2024 framework raised the minimum contract value of new index derivatives to ₹15 lakh, which is why lot sizes are set so that a lot is worth roughly ₹15 to 20 lakh and are revised as the index moves.

### Long and short

- **Long** a future: you agree to buy; you profit if the price rises.
- **Short** a future: you agree to sell; you profit if the price falls. Shorting a future is as easy as buying one.
- **Open interest** is the number of contracts currently open. Each contract has one long and one short, so futures are **zero-sum**: every rupee one side gains, the other loses (before costs).

### Margin: initial and maintenance

Margin in futures is a **performance bond** (good-faith deposit), not a down payment.

- **Initial margin**: the deposit needed to open a position.
- **Maintenance margin**: the minimum balance to keep it open (US convention). If your balance falls below it, you get a **margin call** and must deposit enough to bring it back to the **initial** level, or the broker closes your position.
- In **India**, the exchange's clearing corporation computes **SPAN margin** (a risk-based estimate of a one-day worst-case loss) plus **exposure margin**, and you must hold the full required margin at all times; shortfalls attract penalties and the broker may square off positions. Brokers cannot fund your futures margin.

**Leverage** = contract value / margin. With 12% margin, leverage is about 8x, so a 1% index move changes your margin by about 8%. See [[margin-and-leverage]].

### Daily mark-to-market (MTM)

At the end of each day the clearing corporation sets a **settlement price** and every open position is **marked to market**: the change since yesterday's settlement is paid in cash between losers and winners. This daily settling stops losses from piling up unpaid, and is why exchanges can guarantee trades.

```mermaid
stateDiagram-v2
  [*] --> Open: Post initial margin
  Open --> MTM: End of day settlement
  MTM --> Open: Balance above maintenance
  MTM --> MarginCall: Balance below maintenance
  MarginCall --> Open: Deposit funds
  MarginCall --> ForcedClose: No deposit
  Open --> Closed: Trader exits or rolls
  Open --> Expiry: Held to expiry
  Expiry --> [*]: Final cash or physical settlement
  Closed --> [*]
  ForcedClose --> [*]
```

### Fair value and cost of carry

Why does a future usually trade at a different price from the underlying (the **spot** price)? Because buying the future instead of the underlying saves you money today (you only post margin and can earn interest on the rest) but you miss any dividends. The theoretical **fair value** with simple interest:

**F = S × (1 + (r − d) × t / 365)**

where S is spot, r the annual interest rate, d the annual dividend yield, and t the days to expiry. The continuous-compounding version is F = S × e^((r − d) × T), with T in years. For commodities, storage costs add to the carry and a **convenience yield** (the benefit of physically holding the commodity) subtracts.

### Contango, backwardation and basis

- **Contango**: futures price above spot, and longer-dated futures higher than nearer ones. Normal for equity indices when interest rates exceed dividend yields.
- **Backwardation**: futures price below spot. Common when there is a shortage of the physical commodity, or when dividends are high relative to rates.
- **Basis** = spot − futures (the convention CME uses; some traders quote futures − spot, so check). Basis shrinks to zero at expiry: this is **convergence**, because on the last day the future and the underlying are the same thing.

| | Contango | Backwardation |
| --- | --- | --- |
| Futures vs spot | Futures > spot | Futures < spot |
| Basis (spot − futures) | Negative | Positive |
| Typical cause | Interest cost > income (equity indices), storage costs | Supply shortage, high dividends |
| Effect of rolling a long | Sell cheap near contract, buy dearer far one: costs a little | Roll gains a little |

### Rollover

Since contracts expire, a trader who wants to keep a position must **roll over**: close the expiring contract and open the next month's (or next quarter's). The difference between the two prices is the **calendar spread**, or roll cost. Volume shifts to the next contract in the days before expiry. Most speculators close or roll before expiry; Indian stock futures held to expiry become physical delivery obligations.

### Hedging vs speculation

| | Hedger | Speculator |
| --- | --- | --- |
| Goal | Reduce an existing risk | Profit from price moves |
| Example | Portfolio manager sells Nifty futures to protect a stock portfolio before an event | Trader buys Nifty futures expecting a rally |
| Outcome | Loss on futures offsets gain on the portfolio and vice versa | Full exposure to the move |
| Who else | Farmers, airlines (fuel), exporters (USD/INR) | Prop firms, individuals, funds |

A **hedge ratio** for a stock portfolio is often based on **beta** (how much the portfolio moves for a 1% index move): contracts to sell ≈ (portfolio value × beta) / contract value.

## Explained simply

Imagine a wheat farmer and a bread baker in January. The farmer worries prices will fall by harvest in June; the baker worries they will rise. They sign an agreement today: in June the farmer will sell 1,000 kg to the baker at ₹30 per kg. That is a **forward contract**. Both have removed their price risk (**hedging**).

A **futures contract** is the same idea, but standardised (always 1,000 kg, always the last Tuesday of June) and traded on an exchange, so anyone can buy or sell it at any time without finding a specific partner. The exchange stands in the middle and, to make sure nobody walks away, asks both sides for a deposit (**margin**) and settles up every evening: if the price rose today, the short pays the long today (**mark-to-market**).

A **speculator** is someone with no wheat and no bakery who buys the contract simply because they think wheat prices will rise. They take on the risk the farmer and baker wanted to get rid of.

## Example

### Worked example: a Nifty futures trade

Hypothetical Nifty futures price 25,000, lot size 65. Assume your broker requires about 12% margin (SPAN plus exposure margin vary daily).

- **Contract value** = 25,000 × 65 = **₹16,25,000**.
- **Margin** ≈ 0.12 × 16,25,000 = **₹1,95,000**. Leverage ≈ 16,25,000 / 1,95,000 = **8.3x**.
- **1% move** = 250 points × 65 = **₹16,250**, which is 16,250 / 1,95,000 = **8.3%** of your margin.
- Close the long at 25,210: P&L = 210 × 65 = **₹13,650** before costs.
- **STT on futures** is 0.05% of the sell-side value from 1 April 2026 (it was 0.02%): 0.0005 × 25,210 × 65 = **₹819.33** on the sale, plus brokerage, exchange charges, stamp duty and GST.

### Worked example: fair value and basis

Nifty spot 25,000, interest rate 6.5% a year, dividend yield 1.2%, 30 days to expiry (all hypothetical):

- F = 25,000 × (1 + (0.065 − 0.012) × 30 / 365)
- = 25,000 × (1 + 0.053 × 0.082192)
- = 25,000 × 1.0043562 = **25,108.90**
- Basis = spot − futures = 25,000 − 25,108.90 = **−108.90** (contango).

At expiry the basis converges to zero; if the future trades well above fair value, arbitrageurs buy the stocks and sell the future, pulling it back.

### Python: daily MTM and a margin call

```python
import pandas as pd

# --- 1. Daily mark-to-market on 1 lot of Nifty futures (hypothetical prices) ---
lot = 65                                   # Nifty lot size for contracts from Jan 2026
entry = 25_000.0
settle = pd.Series([25_120.0, 24_980.0, 24_700.0, 24_850.0, 25_210.0],
                   index=["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"])

prev = settle.shift(1).fillna(entry)       # yesterday's settlement (entry price on day 1)
mtm = (settle - prev) * lot                # cash credited (+) or debited (-) each day
nifty = pd.DataFrame({"settle": settle, "daily_mtm": mtm, "cumulative": mtm.cumsum()})
print(nifty)
print("Check:", (settle.iloc[-1] - entry) * lot)

# --- 2. Margin call on 1 E-mini S&P 500 future ($50 x index) ---
mult = 50
initial, maintenance = 22_000.0, 20_000.0   # hypothetical margins in USD
balance = initial
prices = [6_000.00, 5_980.00, 5_955.25, 5_990.50]   # entry, then three daily settlements
for prev_p, p in zip(prices, prices[1:]):
    balance += (p - prev_p) * mult
    call = initial - balance if balance < maintenance else 0.0   # top up to INITIAL
    print(f"settle {p:>8.2f}  balance {balance:>9,.2f}  margin call {call:>8,.2f}")
    balance += call                         # trader deposits the call
```

Expected output:

```text
        settle  daily_mtm  cumulative
Day 1  25120.0     7800.0      7800.0
Day 2  24980.0    -9100.0     -1300.0
Day 3  24700.0   -18200.0    -19500.0
Day 4  24850.0     9750.0     -9750.0
Day 5  25210.0    23400.0     13650.0
Check: 13650.0
settle  5980.00  balance 21,000.00  margin call     0.00
settle  5955.25  balance 19,762.50  margin call 2,237.50
settle  5990.50  balance 23,762.50  margin call     0.00
```

The Nifty trade ended +₹13,650, but on Day 3 it was down ₹19,500, about 10% of the margin, and you had to fund that loss in cash that evening. In the E-mini example, a fall of 44.75 points (−$2,237.50) pushed the balance below maintenance and triggered a call to restore the full **initial** margin, not just the maintenance level.

### Worked example: hedging a portfolio

You hold a ₹50 lakh portfolio of Indian large caps with beta 1.1 and fear a short-term fall. Nifty futures at 25,000, lot 65, contract value ₹16,25,000.

- Contracts to sell = (50,00,000 × 1.1) / 16,25,000 = 55,00,000 / 16,25,000 = **3.38**, so about **3 lots**.
- If the Nifty falls 4%, the portfolio falls about 4.4% (₹2,20,000), while the short futures gain about 3 × 0.04 × 16,25,000 = **₹1,95,000**, offsetting most of the loss. If the market rises instead, the futures lose and offset the portfolio's gain: a hedge removes upside as well as downside.

## Pitfalls

- **Forgetting the real exposure.** One Nifty lot is a ₹16 lakh position even though only about ₹2 lakh of margin is blocked. Size positions by contract value and stop distance, not by margin ([[position-sizing]]).
- **Not keeping spare cash for MTM.** Losses are debited daily; a trade that would have recovered can be squared off by the broker first. Keep a buffer well above required margin.
- **Holding stock futures into expiry by accident.** NSE stock futures are physically settled, so you may be obliged to buy or deliver the full quantity of shares.
- **Ignoring roll costs and expiry dynamics.** Rolling every month adds costs, and prices can be erratic near expiry.
- **Confusing basis conventions.** Some sources quote futures − spot; check before comparing numbers.
- **Treating futures as "safer than options".** Futures have no premium decay, but losses are unlimited in both directions and arrive daily.
- **Margin changes.** Exchanges raise margins in volatile markets, sometimes overnight, which can force you to cut positions at the worst moment.

> **Note:** SEBI's August 2026 study found about 88% of individual equity derivatives traders made net losses in FY26 (about 91% in FY25). Futures are a professional tool for hedging and leveraged speculation; learn them on paper first.

## Revision questions

<details>
<summary>What is the contract value of one Nifty futures lot at 25,000 with a lot size of 65, and what does a 1% move mean in rupees?</summary>

25,000 × 65 = ₹16,25,000. A 1% move is 250 points × 65 = ₹16,250 per lot.

</details>

<details>
<summary>What is daily mark-to-market and why do exchanges use it?</summary>

Each day open positions are revalued at the settlement price and the change is paid in cash from losers to winners. It prevents losses from accumulating unpaid, so the clearing corporation can guarantee every trade.

</details>

<details>
<summary>What is the difference between initial and maintenance margin, and how much must you deposit on a margin call?</summary>

Initial margin is needed to open a position; maintenance margin is the minimum balance to keep it open. When the balance falls below maintenance, the call (in the US convention) requires bringing the balance back up to the initial margin level.

</details>

<details>
<summary>Define contango, backwardation and basis.</summary>

Contango is when futures trade above spot (and longer expiries higher still); backwardation is when futures trade below spot. Basis is commonly defined as spot minus futures, so it is negative in contango and positive in backwardation, and converges to zero at expiry.

</details>

<details>
<summary>Calculate the fair value of a 30-day index future if spot is 25,000, interest is 6.5% and dividend yield is 1.2%.</summary>

F = 25,000 × (1 + (0.065 − 0.012) × 30/365) = 25,000 × 1.0043562 ≈ 25,108.90.

</details>

<details>
<summary>How does a hedger's use of futures differ from a speculator's?</summary>

A hedger already has an exposure (a portfolio, a harvest, export receivables) and takes the opposite futures position to offset price risk, giving up upside as well as downside. A speculator has no underlying exposure and uses futures to take on price risk in search of profit.

</details>

## Related

- [[margin-and-leverage]]
- [[options-and-derivatives]]
- [[position-sizing]]
- [[crypto-markets]]
- [[forex-basics]]
- [[taxes-and-regulation]]
