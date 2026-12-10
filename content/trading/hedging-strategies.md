---
title: "Hedging strategies"
summary: "Reducing a risk you already hold instead of betting on a new one: beta hedging with index futures, protective puts, collars, pairs hedges and currency hedges, with worked INR and USD numbers, the cost of hedging, and why every real hedge is imperfect (basis risk)."
parent: risk-management
order: 80
level: advanced
tags: [trading, risk-management, hedging, futures, options, currency]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/introduction-to-equity-index-products/hedging-and-risk-management-for-equity-index-futures.html
  - https://www.cmegroup.com/education/whitepapers/hedging-with-e-mini-sp-500-future.html
  - https://www.theocc.com/Company-Information/Documents-and-Archives/Options-Disclosure-Document
  - https://www.nseindia.com/products-services/currency-derivatives-contract-specification-inr
  - https://www.icicidirect.com/ilearn/futures-and-options/articles/stt-changes-in-budget-2026-what-f-o-traders-should-know
---

## TL;DR

A **hedge** is a position you take to *reduce* a risk you already have, not to make a new bet. The main tools: shorting **index futures** in proportion to your portfolio's beta (cheap, but removes upside too), buying **protective puts** (keeps upside, costs a premium), **collars** (put paid for by selling a call, caps upside), **pairs hedges** (long one stock, short a related one) and **currency hedges** for foreign holdings. Every hedge has a cost (premium, carry, lost upside, fees, taxes) and every real hedge is imperfect because the hedge instrument never moves exactly like what you own (**basis risk**). Hedge a specific, named risk for a specific period; a permanently hedged book earns roughly cash returns minus costs.

## Explained simply

### The problem, before any jargon

You own ₹30 lakh of Indian shares. You like these companies and plan to hold them for years. But the next two weeks look dangerous: company results are due, and the whole market could drop. You do not want to sell, because selling costs fees and tax, and you might miss the rebound. You also do not want to watch ₹3 lakh vanish if the market falls 10%.

A **hedge** solves this. It is a second position chosen so that when your main holding loses, the hedge gains, and the two roughly cancel. The key word is *reduce*: a hedge shrinks a risk you **already have**. It is not a new bet. The same trade can be either: selling index futures is a hedge if you own a stock portfolio, and a pure bet on a fall if you own nothing. The test is simple: take away your original holding, and is the "hedge" now a naked bet?

Hedging is never free. You pay in cash, in lost upside, or both, and the protection is never perfect.

### The picture to keep in your head

A hedge is insurance, and each hedging tool is a different kind of policy.

- A **protective put** is **fire insurance on your house**. A **put option** gives you the right to sell at a fixed price (the **strike**) before a date. You pay a fee up front (the **premium**). If prices crash, the put pays out below the strike. If nothing happens, the premium is gone, just like a year of insurance with no fire. You keep all the gains if prices rise.
- A **beta hedge with futures** is **agreeing today to sell your house at a fixed price in three months**. A **futures contract** locks in a price for a later date. If you **short** (sell) index futures, you gain when the index falls. But if prices boom, you still sell at the fixed price: the upside is gone for the hedged part. There is no premium; you post a deposit (**margin**).
- A **collar** is a **cheaper policy where the insurer pays your premium in exchange for any profit above a certain price**. You buy a put and also sell a **call** (someone else's right to buy from you at a higher strike). The money from the call pays for the put, but your gains stop at the call strike.
- **Basis risk** is **insuring your house with a policy priced on the average house in your city**. If only your street floods, the city average barely moves and the policy pays little. In markets, it means the hedge instrument never moves exactly like what you own.

One more term: **beta** (β) measures how strongly your portfolio moves with the index. A beta of 1.2 means "when the index moves 1%, my portfolio tends to move 1.2%". That tells you how big the hedge must be.

### Step by step: hedging ₹30 lakh with Nifty futures

All numbers are hypothetical. Your portfolio is worth ₹30,00,000 with estimated beta 1.2. Nifty futures trade at 25,000, and one contract (a **lot**) covers 65 units of the index.

1. **Size of one contract.** 25,000 × 65 = **₹16,25,000** of index exposure per lot.
2. **Your real market exposure.** Because of beta, ₹30 lakh behaves like 30,00,000 × 1.2 = **₹36,00,000** of index.
3. **Lots needed.** 36,00,000 ÷ 16,25,000 = **2.22**. You can only trade whole lots, so you sell **2**. That covers about 90% of the exposure. This rounding is your first taste of imperfection.
4. **The market falls 8%.** If beta holds, your shares fall 1.2 × 8% = 9.6%: −0.096 × 30,00,000 = **−₹2,88,000**. The 2 short lots gain 2 × 16,25,000 × 8% = **+₹2,60,000**. Net: **−₹28,000** instead of −₹2,88,000.
5. **Or the market rises 5%.** Shares gain **+₹1,80,000**, futures lose **−₹1,62,500**. Net: **+₹17,500**. You gave away most of the rally. That is the price of this kind of hedge.

| Nifty move | Stocks | Short futures (2 lots) | Net |
| --- | --- | --- | --- |
| −8% | −₹2,88,000 | +₹2,60,000 | −₹28,000 |
| −3% | −₹1,08,000 | +₹97,500 | −₹10,500 |
| 0% | 0 | 0 | 0 |
| +5% | +₹1,80,000 | −₹1,62,500 | +₹17,500 |

**The put alternative.** Instead, buy 2 lots of a Nifty 24,000 put at a premium of ₹250. Cost: 250 × 65 × 2 = **₹32,500**, about 1.1% of the portfolio, for one expiry. If the index falls well below 24,000, the puts gain about ₹130 per index point and offset most further losses. If the market rises, you keep the gain minus ₹32,500. Repeat this every month and the premiums add up to a large yearly drag.

### Why every real hedge leaks

- **Beta is an estimate.** Your "1.2" might behave like 0.9 or 1.5 this month, so the hedge over- or under-protects.
- **Stock-specific news is not covered.** If one of your companies drops 20% on bad results while the index is flat, an index hedge pays nothing.
- **Lot sizes force rounding**, as in step 3.
- **Futures settle daily.** Gains and losses on futures are paid in cash every day (**mark to market**). In a rally you pay cash daily while your share gains stay on paper. Keep spare cash.
- **Options lose value as time passes** if the fall does not come, and they are most expensive right after a crash, when everyone wants insurance.

### Other hedges in one sentence each

- **Pairs hedge**: buy the stock you like and short a related one or its sector, so you only carry the risk of it doing better or worse than its peers.
- **Cross hedge**: hedge with something related but different, like a mid-cap portfolio hedged with Nifty 50 futures; cheaper to arrange, more basis risk.
- **Currency hedge**: an India-based investor holding US shares loses when the rupee strengthens, and can sell USD/INR futures to offset it (subject to RBI rules).
- **Just sell some**: often the simplest and cleanest hedge of all.

### How you will use this

- Before any hedge, name the exact risk (market fall, one stock, currency) and the time window (results season, an election, a lock-in period).
- Size index hedges with portfolio value × beta ÷ (futures price × lot size), and recompute when the portfolio changes.
- Pick the tool by what you will give up: futures give up upside, puts cost premium, collars cap gains.
- Check costs, including in India STT on futures and sold options (raised on 1 April 2026), brokerage and rollover.
- If you are hedging permanently, ask whether you should simply hold less.

## Core idea

### Hedging vs speculation

The same instrument can be a hedge or a speculation. Selling Nifty futures is a **hedge** if you own ₹30 lakh of Indian stocks and want to reduce market exposure for two weeks; it is a **speculation** if you own nothing and simply expect the index to fall. The test: *does this position reduce the total risk of what I hold?* If you remove the original holding, is the "hedge" now a naked bet?

[[futures-basics]] introduced the beta hedge and [[options-strategies]] the protective put and collar payoffs. This topic is about choosing between hedges, sizing them and understanding what they cost and where they fail.

### Key terms

| Term | Meaning |
| --- | --- |
| **Hedge ratio** | Size of the hedge relative to the exposure. 1.0 = full hedge, 0.5 = half |
| **Beta hedge** | Using index futures sized by beta to remove market exposure: contracts = (portfolio value × β) ÷ (futures price × multiplier) |
| **Protective put** | Owning the asset and buying a put. Losses below the strike are offset; you pay the premium |
| **Collar** | Protective put plus a sold (short) call above the price. The call premium pays for some or all of the put; upside is capped at the call strike |
| **Pairs hedge** | Long one asset, short a closely related one (a peer or the sector index) to isolate the relative performance |
| **Cross hedge** | Hedging with a related but different instrument (e.g. a mid-cap portfolio with Nifty 50 futures) |
| **Basis** | Futures price − spot price. **Basis risk** more broadly: the hedge and the exposure do not move one-for-one |
| **Tracking error** | How much the hedged position's result differs from the ideal "zero market exposure" result |
| **Cost of carry** | The interest and dividend difference built into a futures price (see [[futures-basics]]) |

### The main hedges compared

| Hedge | Protects against | Upfront cost | Keeps upside? | Main risks |
| --- | --- | --- | --- | --- |
| Short index futures (beta hedge) | Market-wide fall | Margin only; carry built into price | No (for the hedged part) | Beta error, stock-specific moves, MTM cash needs, rollover |
| Protective put (index or stock) | Fall below strike | Premium (can be 1–5%+ for a few months) | Yes, minus premium | Premium decay if nothing happens; IV high after a fall |
| Collar | Fall below put strike | Low or zero (call pays for put) | Only up to call strike | Gives away big rallies; early assignment on US stock calls |
| Pairs hedge | Sector or market move | Margin and borrow/short costs | Relative only | The pair diverges; short squeezes |
| Currency forward/futures | FX move on foreign assets | Interest-rate differential | No FX upside | Hedge size drifts as the asset value changes |
| Reduce position size | Everything | Fees and maybe tax | Smaller upside | Re-entry timing |

> **Note:** The simplest hedge is often selling some of the position. Use derivatives hedges when you must keep the holding (tax, long-term conviction, a lock-in) or want protection for a short, defined window.

### Choosing a hedge

```mermaid
flowchart TD
  A["What risk do I want to cut?"] --> B{"Market-wide or stock-specific?"}
  B -->|"Market-wide"| C{"Willing to give up upside?"}
  B -->|"Stock-specific"| D["Reduce size, stock put, or pairs hedge"]
  C -->|"Yes"| E["Short index futures sized by beta"]
  C -->|"No, will pay premium"| F["Buy index puts"]
  C -->|"Partly"| G["Collar: buy put, sell call"]
  A --> H{"Foreign currency exposure?"}
  H -->|"Yes"| I["Currency futures or forwards"]
```

### Why hedges are imperfect

- **Beta is an estimate.** A portfolio with estimated β 1.2 may move like 0.9 or 1.5 in a given month.
- **Stock-specific risk is not hedged.** An index hedge does nothing if one of your stocks falls 20% on bad results while the index is flat.
- **Lot sizes force rounding.** With Nifty lots of 65 (contracts from January 2026) at 25,000, one lot is ₹16.25 lakh of exposure; you cannot hedge exactly ₹36 lakh.
- **Basis changes.** The futures premium over spot shrinks to zero by expiry and can move around before that.
- **Options decay.** A put bought for three months loses time value every day (theta) if the fall doesn't come. Puts are usually expensive *after* a fall, when implied volatility is high.
- **Cash flows don't match.** Short futures are marked to market daily; in a rally you pay cash every day, while the gain on your stocks is unrealised.

### The cost of hedging

There is no free hedge. Costs come in four forms:

1. **Explicit costs**: option premium, brokerage, exchange fees, and in India STT (from 1 April 2026: 0.05% on the sell side of futures, and 0.15% of premium when options are sold), plus GST and stamp duty.
2. **Carry**: a fully beta-hedged equity portfolio earns roughly the risk-free rate plus (or minus) your stock-picking skill, minus costs. You give up the equity risk premium for the hedged period.
3. **Lost upside**: futures and collars give away gains.
4. **Basis and tracking error**: the hedge may under- or over-perform the risk it covers.

## Example

> **Note:** All prices, premiums and betas are hypothetical. Real premiums depend on implied volatility, time to expiry and rates.

### 1. Beta hedge of an Indian portfolio with Nifty futures

You hold ₹30,00,000 of Indian large caps with estimated β 1.2 and want to reduce market risk over results season. Nifty futures trade at 25,000; lot size 65.

- Contract value = 25,000 × 65 = **₹16,25,000**
- Beta-adjusted exposure = 30,00,000 × 1.2 = **₹36,00,000**
- Lots to sell = 36,00,000 ÷ 16,25,000 = **2.22**, so 2 lots (about a 90% hedge)

If the Nifty falls 8%, and the portfolio really moves 1.2 × 8% = 9.6%:

- Portfolio: −0.096 × 30,00,000 = **−₹2,88,000**
- Short futures: 2 × 16,25,000 × 0.08 = **+₹2,60,000**
- Net: **−₹28,000** (instead of −₹2,88,000)

If the Nifty rises 5%, you give up most of the gain: stocks +₹1,80,000, futures −₹1,62,500, net +₹17,500.

### 2. Index puts instead (India)

Buying 2 lots of a Nifty 24,000 put (about 4% below the index) at a premium of ₹250:

- Cost = 250 × 65 × 2 = **₹32,500**, about **1.1%** of the portfolio, for one expiry.
- Below 24,000 the puts gain ₹130 (2 × 65) per index point, roughly offsetting the portfolio's beta-adjusted loss beyond that level.
- If the market rises, you keep the upside minus ₹32,500. Do this every month and the premium adds up to a large annual drag, which is why permanent put hedging is rarely worth it for traders.

### 3. Protective put and collar on 100 US shares

You own 100 shares bought at $200. Put: strike $190, cost $4.00/share. Call: strike $220, premium $3.50/share.

- **Protective put** max loss = (200 − 190) + 4 = **$14/share = $1,400**. Breakeven = 200 + 4 = **$204**.
- **Collar** net cost = 4.00 − 3.50 = **$0.50/share**. Max loss = 10 + 0.50 = **$10.50/share = $1,050**. Max gain = (220 − 200) − 0.50 = **$19.50/share = $1,950**.

### 4. Pairs hedge (US)

You like one semiconductor stock relative to its peers but not the sector's direction. Long $50,000 of the stock (β to the sector ETF ≈ 1.1); short 1.1 × 50,000 = **$55,000** of a semiconductor sector ETF. If the whole sector drops 10% and your stock drops 9%, the position makes −4,500 + 5,500 = **+$1,000**. If your stock lags (falls 15%), you lose −7,500 + 5,500 = **−$2,000**. You now carry relative risk only, plus short-sale borrow costs.

### 5. Currency hedge (INR investor with US stocks)

You are India-based and hold $50,000 of US stocks bought at ₹85/$. If the rupee strengthens to ₹82/$ while the stocks are flat, the rupee value falls from ₹42.5 lakh to ₹41 lakh: **−₹1,50,000**.

NSE USD/INR futures have a contract size of $1,000 (check the current specification). Selling 50 lots at 85.30:

- If USD/INR settles at 82.00: futures gain (85.30 − 82.00) × 1,000 × 50 = **+₹1,65,000**, roughly offsetting the FX loss.
- The futures price is above spot because Indian interest rates are higher than US rates; that premium is the carry you lock in.
- RBI rules on exchange-traded currency derivatives require an underlying exposure for participants beyond small limits; check the current RBI directions and your broker's requirements.

### 6. Python: hedge P&L table

```python
# --- 1. Beta hedge with Nifty futures (hypothetical numbers) ---
portfolio = 30_00_000        # Rs 30 lakh of Indian stocks
beta = 1.2
nifty_fut = 25_000
lot = 65                      # Nifty lot size for contracts from Jan 2026
contract_value = nifty_fut * lot
exact = portfolio * beta / contract_value
print(f"Contract value: Rs {contract_value:,}  exact lots: {exact:.2f}  -> use {round(exact)}")

lots = round(exact)
for move in (-0.08, -0.03, 0.0, 0.05):
    stock_pnl = portfolio * beta * move          # assumes the beta holds exactly
    fut_pnl = -lots * contract_value * move + 0.0  # short futures gain when index falls
    print(f"Nifty {move:+.0%}: stocks {stock_pnl:>+10,.0f}  futures {fut_pnl:>+10,.0f}  net {stock_pnl + fut_pnl:>+9,.0f}")

# --- 2. Protective put and collar on 100 US shares (per-share numbers) ---
S0, put_k, put_cost, call_k, call_credit = 200.0, 190.0, 4.0, 220.0, 3.5
print("\nPrice  Unhedged  Put-hedged  Collar")
for ST in (150, 180, 200, 230, 260):
    unhedged = ST - S0
    put = unhedged + max(put_k - ST, 0) - put_cost
    collar = put - max(ST - call_k, 0) + call_credit
    print(f"{ST:>5}  {unhedged*100:>+8,.0f}  {put*100:>+10,.0f}  {collar*100:>+6,.0f}")
```

Expected output (Python prints Western digit grouping: 1,625,000 = ₹16.25 lakh):

```text
Contract value: Rs 1,625,000  exact lots: 2.22  -> use 2
Nifty -8%: stocks   -288,000  futures   +260,000  net   -28,000
Nifty -3%: stocks   -108,000  futures    +97,500  net   -10,500
Nifty +0%: stocks         +0  futures         +0  net        +0
Nifty +5%: stocks   +180,000  futures   -162,500  net   +17,500

Price  Unhedged  Put-hedged  Collar
  150    -5,000      -1,400  -1,050
  180    -2,000      -1,400  -1,050
  200        +0        -400     -50
  230    +3,000      +2,600  +1,950
  260    +6,000      +5,600  +1,950
```

The table shows the trade-off in one glance: the put costs $400 when nothing happens but keeps the rally; the collar is almost free but stops at +$1,950.

## Pitfalls

- **Hedging after the fall.** Puts are cheapest when markets are calm and most expensive after a crash, when implied volatility spikes. A hedge bought in panic often protects against a fall that already happened.
- **Over-hedging into a new bet.** Selling more futures than your beta-adjusted exposure turns you net short. Recompute the ratio when the portfolio value or composition changes.
- **Forgetting MTM cash.** Short futures in a rally require daily margin top-ups. Keep spare cash; a hedge that gets liquidated at the worst time is worse than none.
- **Ignoring basis risk in cross hedges.** A small-cap portfolio hedged with Nifty 50 futures can lose on both legs if small caps fall while large caps rise.
- **Rolling costs.** Each rollover of futures or options adds spread, fees and taxes. Monthly put buying can cost more than a typical year's drawdown.
- **Selling the call in a collar on a stock you'd hate to lose.** In the US, short American-style calls can be assigned early, especially before ex-dividend dates; you may be forced to sell the shares.
- **Tax and accounting surprises.** Hedge gains and losses may be taxed differently from the hedged holding (F&O as business income in India; straddle and wash-sale rules in the US). See [[taxes-and-regulation]] and check with a professional.

## Revision questions

<details>
<summary>What is the difference between a hedge and a speculation if both use the same short futures trade?</summary>

A hedge offsets a risk you already hold, so total risk falls; a speculation creates a new exposure. Short Nifty futures against a long stock portfolio reduce market exposure; the same short with no portfolio is a bet that the index falls.

</details>

<details>
<summary>How many Nifty futures lots hedge a ₹30 lakh portfolio with beta 1.2 at an index of 25,000 and lot size 65?</summary>

Lots = (portfolio × β) ÷ (futures price × lot size) = (30,00,000 × 1.2) ÷ (25,000 × 65) = 36,00,000 ÷ 16,25,000 ≈ 2.22, so about 2 lots. Rounding leaves part of the exposure unhedged.

</details>

<details>
<summary>Compare a protective put and a collar in terms of cost and upside.</summary>

A protective put costs a premium but keeps all upside above the breakeven (purchase price + premium). A collar sells a call to fund the put, so it costs little or nothing upfront, but gains are capped at the call strike. Both limit losses below the put strike.

</details>

<details>
<summary>What is basis risk, and give two examples of it in equity hedging.</summary>

The risk that the hedge instrument and the exposure do not move one-for-one. Examples: a mid-cap portfolio hedged with Nifty 50 futures (the two indices diverge), or a portfolio whose true beta turns out to be 0.9 instead of the estimated 1.2, so the hedge over- or under-compensates.

</details>

<details>
<summary>Why does a fully beta-hedged equity portfolio not make money from a rising market, and what does it earn instead?</summary>

The short futures offset the market's gains as well as its losses. What remains is roughly the risk-free return (via the futures carry) plus the portfolio's stock-specific out- or under-performance relative to its beta, minus costs.

</details>

<details>
<summary>An India-based investor holds US stocks. Which currency move hurts them and how could they hedge it?</summary>

A stronger rupee (USD/INR falling) reduces the rupee value of US holdings. They could sell USD/INR futures sized to the dollar exposure, subject to RBI rules on underlying exposure. The hedge needs resizing as the portfolio value changes.

</details>

## Related

- [[futures-basics]]
- [[options-strategies]]
- [[correlation-and-portfolio-risk]]
- [[options-greeks]]
- [[forex-basics]]
- [[risk-management]]
