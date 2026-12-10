---
title: "Options and derivatives"
summary: "What a derivative is, and how calls and puts work: strike, premium, expiry, moneyness, intrinsic and time value, payoff at expiry, why buyers and sellers carry very different risks, American vs European style, and index options on Nifty and SPX."
parent: null
order: 90
level: intermediate
tags: [trading, options, derivatives, nifty, spx]
updated: 2026-12-09
sources:
  - https://www.theocc.com/Company-Information/Documents-and-Archives/Options-Disclosure-Document
  - https://www.cboe.com/tradable_products/sp_500/spx_options/specifications
  - https://www.sebi.gov.in/legal/circulars/oct-2024/measures-to-strengthen-equity-index-derivatives-framework-for-increased-investor-protection-and-market-stability_87208.html
  - https://www.schwab.com/learn/story/get-to-know-option-greeks
  - https://www.businesstoday.in/markets/story/rs91685-cr-lost-88-of-individual-traders-lost-money-in-fy26-options-drove-92-of-losses-550474-2026-08-21
---

## TL;DR

A **derivative** is a contract whose value comes from something else, such as a stock or an index. An **option** gives its buyer the *right*, but not the obligation, to buy (a **call**) or sell (a **put**) the underlying at a fixed price (the **strike**) until or on a fixed date (the **expiry**). The buyer pays a **premium** up front and can lose at most that premium; the seller collects the premium and takes on the obligation, which can mean large or (for a naked short call) unlimited losses. Before trading them, know that in India SEBI's studies found roughly 9 in 10 individual F&O traders lost money every year from FY22 to FY26, and options drove most of those losses.

## Explained simply

### The problem, before any jargon

Suppose you think the Nifty 50 index will rise this week. You could buy the whole index, but one standard contract controls about ₹15 lakh of it. Or suppose you already own shares and are worried about a crash before budget day, but do not want to sell them. In both cases you want a way to bet on, or protect against, a price move without buying or selling the thing itself, and with a known maximum cost.

A **derivative** is a contract whose value comes from something else, called the **underlying** (a stock, an index, a commodity). An **option** is the most flexible kind: it lets you pay a small, fixed amount now for the *right* to trade later at a price agreed today. That right is valuable when the price moves your way and simply expires when it does not.

### The picture to keep in your head

Think of booking a flat. The flat costs ₹1 crore. You pay the owner ₹1 lakh for the right to buy it at ₹1 crore any time in the next three months.

- The ₹1 lakh is the **premium**: the price of the option, paid up front and never refunded.
- ₹1 crore is the **strike price** (K): the fixed price written in the contract.
- "Three months" is the **expiry**: the last day the right exists.
- You are the **buyer** (also called the **holder**, or **long**). The owner is the **seller** (the **writer**, or **short**).
- A right to *buy* is a **call**. If a metro line is announced and similar flats jump to ₹1.3 crore, you use the right (**exercise**), buy at ₹1 crore, and are ₹30 lakh better off minus the ₹1 lakh you paid. If nothing happens, you walk away and lose only ₹1 lakh.
- A right to *sell* at a fixed price is a **put**. It works like insurance: you own a car worth ₹10 lakh and pay a yearly premium for a policy that pays if it is written off. The put seller is the insurer: many small premiums, the occasional large claim.

The key asymmetry: the buyer's loss is capped at the premium. The seller keeps the premium but carries the obligation, and in a big move that obligation can cost far more than the premium received. For a seller of a call with no protection (a **naked short call**), the loss has no upper limit.

Where the picture breaks: index options such as Nifty and SPX deliver no flat or shares. They are **cash-settled**: at expiry the difference is simply paid in money.

### Step by step: one Nifty call, by hand

Hypothetical numbers, using the lot size in this topic (65, from the January 2026 contracts; NSE revises lot sizes, so check the current specification). Nifty is at 23,950. You buy one lot of the 24,000 call expiring in a week at a premium of ₹150.

1. **Cost.** Premium per unit times the **lot size** (units per contract): 150 × 65 = ₹9,750. This is the most you can lose.
2. **Moneyness.** Compare the current price (the **spot**, S) with the strike. For a call, S above K is **in the money (ITM)**, S below K is **out of the money (OTM)**, S about equal to K is **at the money (ATM)**. Here 23,950 < 24,000, so the call is OTM.
3. **Split the premium.** **Intrinsic value** is what the option would be worth if used right now: for a call, `max(S − K, 0)` = max(−50, 0) = 0. The rest is **time value**: 150 − 0 = 150. Time value is the price of "something might still happen before expiry", and it shrinks to zero by expiry.
4. **Breakeven.** At expiry the call is worth only its intrinsic value, so you need K + premium = 24,000 + 150 = 24,150 just to get your money back.
5. **Try several expiry levels.**

| Nifty at expiry | Call worth | Buyer P&L (× 65) | Seller P&L |
| --- | --- | --- | --- |
| 23,900 | 0 | −₹9,750 | +₹9,750 |
| 24,100 | 100 | −₹3,250 | +₹3,250 |
| 24,150 | 150 | 0 | 0 |
| 24,300 | 300 | +₹9,750 | −₹9,750 |
| 24,600 | 600 | +₹29,250 | −₹29,250 |

6. **Read the table.** At 24,100 the market went up and the buyer still lost, because it did not go up enough. Every rupee the buyer makes, the seller loses (a **zero-sum** game before costs; after brokerage, taxes and spreads both sides together lose). The buyer's loss stops at ₹9,750; the seller's keeps growing as Nifty rises.

### A put as insurance

Hypothetical: SPX (the S&P 500 index) is at 6,000. You buy one 5,800 put for $50. SPX contracts use a $100 multiplier, so it costs $5,000. A put's intrinsic value is `max(K − S, 0)`, and its breakeven is 5,800 − 50 = 5,750. If SPX expires at 5,500, the put is worth 300 points, $30,000, for a profit of $25,000. A $600,000 portfolio tracking the index would have lost about $50,000 (8.3%), so the put offset half of it. If SPX ends at 6,100, the put expires worthless and the $5,000 was the cost of insurance.

### Why buyers and sellers live different lives

- **Buyers** pay the premium and nothing more. They need the move to be big enough, soon enough. Most short-dated OTM options expire worthless.
- **Sellers** collect the premium and win often, in small amounts. Because a single sharp move can cost them a lot, brokers make them post **margin**, a deposit that in India often runs to lakhs of rupees per index lot.
- **Exercise style**: an **American** option can be exercised any day up to expiry (US single-stock options); a **European** one only at expiry (Nifty, SPX). Either kind can be sold in the market at any time before expiry.

### Why so many traders lose

SEBI's studies found that roughly 9 in 10 individual F&O traders in India lost money in each year from FY22 to FY26 (87.7% in FY26), and options drove most of those losses. Cheap OTM options feel low-risk but usually go to zero, and naked selling feels like steady income until one gap day erases months of it.

### How to spot the key numbers

- Before any trade: cost (premium × lot size), maximum loss, breakeven.
- Intrinsic versus time value: how much of the price disappears by expiry if nothing happens.
- Moneyness: ITM, ATM or OTM, and how far the price must move.
- Seller side: the **notional** value (index level × lot size, for example 24,000 × 65 = ₹15.6 lakh), because losses are measured against it, not against the premium.
- Settlement: cash (index options) or delivery of shares (Indian and US single-stock options that expire ITM).

## Core idea

### Derivatives in one table

A **derivative** derives its price from an **underlying** asset. The main families:

| Derivative | What you agree to | Up-front cost | Where it trades |
| --- | --- | --- | --- |
| **Forward** | Buy/sell at a set price on a future date, private contract | Usually none | OTC (bank to client) |
| **Future** | Same as a forward but standardised and exchange-traded, with daily margin | Margin deposit | Exchanges (NSE, CME) — see [[futures-basics]] |
| **Option** | A *right* (buyer) or *obligation* (seller) to trade at the strike | Premium (buyer) or margin (seller) | Exchanges (NSE, BSE, Cboe) and OTC |
| **Swap** | Exchange two streams of cash flows (e.g. fixed vs floating rate) | Usually none | OTC, mostly institutions |

Derivatives exist for **hedging** (reducing a risk you already have, e.g. a portfolio manager buying puts as insurance) and **speculation** (taking a leveraged view). Exchange-traded options are guaranteed by a **clearing house** (NSE Clearing in India, the **OCC**, Options Clearing Corporation, in the US), which removes the risk that the other side defaults.

### The vocabulary of an option

- **Call option**: the right to *buy* the underlying at the strike. You profit if the price rises well above the strike.
- **Put option**: the right to *sell* the underlying at the strike. You profit if the price falls well below the strike.
- **Strike price (K)**: the fixed price in the contract.
- **Premium**: the price of the option, paid by the buyer (the **holder**, who is **long**) to the seller (the **writer**, who is **short**).
- **Expiry**: the last day the option exists. Nifty has weekly options (expiring on Tuesdays since September 2025) and monthly ones; SPX has expiries every weekday.
- **Lot size / multiplier**: how many units one contract covers. One US equity option covers 100 shares and SPX uses a $100 multiplier. The Nifty lot size was revised to 65 from the January 2026 contracts; NSE revises lot sizes periodically, so check the current contract specification.
- **Exercise**: using the right. **Assignment**: the seller being told to fulfil the obligation.
- **Settlement**: **cash-settled** contracts pay the difference in cash (Nifty and SPX index options); **physically settled** ones deliver the shares (US single-stock options and, since 2019, Indian single-stock F&O).

### Moneyness

**Moneyness** compares the strike to the current underlying price (**spot**, S).

| | Call | Put |
| --- | --- | --- |
| **In the money (ITM)** | S > K | S < K |
| **At the money (ATM)** | S ≈ K | S ≈ K |
| **Out of the money (OTM)** | S < K | S > K |

### Intrinsic value and time value

The premium has two parts:

- **Intrinsic value**: what the option would be worth if exercised right now. Call: `max(S − K, 0)`. Put: `max(K − S, 0)`. OTM options have zero intrinsic value.
- **Time value** (or **extrinsic value**): everything else, `premium − intrinsic`. It reflects the chance the option becomes (more) valuable before expiry. It depends on time left, **volatility** (how much the underlying is expected to move), and interest rates. Time value shrinks to zero at expiry; this decay is called **theta** and is covered in [[options-greeks]].

### Payoff at expiry

At expiry an option is worth exactly its intrinsic value, so the profit and loss (**P&L**) per unit is:

| Position | P&L at expiry per unit | Max profit | Max loss | Breakeven |
| --- | --- | --- | --- | --- |
| Long call | `max(S−K,0) − premium` | Unlimited | Premium | K + premium |
| Short call | `premium − max(S−K,0)` | Premium | Unlimited | K + premium |
| Long put | `max(K−S,0) − premium` | K − premium (if S → 0) | Premium | K − premium |
| Short put | `premium − max(K−S,0)` | Premium | K − premium | K − premium |

Options are a **zero-sum** game before costs: every rupee the buyer makes, the seller loses, and vice versa. After brokerage, taxes like STT, and the bid-ask spread, it is negative-sum for the two traders combined.

```mermaid
flowchart TD
  A["Option at expiry"] --> B{"Call or put?"}
  B -->|Call| C{"Spot above strike?"}
  B -->|Put| D{"Spot below strike?"}
  C -->|Yes| E["ITM: worth S minus K"]
  C -->|No| F["OTM: expires worthless"]
  D -->|Yes| G["ITM: worth K minus S"]
  D -->|No| F
  E --> H["Buyer profits only if value exceeds premium paid"]
  G --> H
  F --> I["Buyer loses whole premium, seller keeps it"]
```

```chart
title: The four basic option positions at expiry
caption: "Strike (K) 100, premium 5. Green area is profit, red is loss, BE is the break-even price. Buyers risk only the premium; sellers keep the premium but take the open-ended side."
columns: 2
panels:
  - title: Long call
    type: payoff
    legs: [{ type: call, side: long, strike: 100, premium: 5 }]
    range: [80, 125]
  - title: Long put
    type: payoff
    legs: [{ type: put, side: long, strike: 100, premium: 5 }]
    range: [75, 120]
  - title: Short call
    type: payoff
    legs: [{ type: call, side: short, strike: 100, premium: 5 }]
    range: [80, 125]
  - title: Short put
    type: payoff
    legs: [{ type: put, side: short, strike: 100, premium: 5 }]
    range: [75, 120]
```


### Buyer vs seller risk

- **Buyers** have limited loss (the premium) and potentially large gains, but they lose if the move is too small, too late, or volatility falls. Most short-dated OTM options expire worthless.
- **Sellers** win small amounts often (they keep the premium if the option expires OTM) but can suffer large losses in a sharp move. Because of that risk, brokers require **margin** from sellers (in India, SPAN plus exposure margin, often lakhs of rupees per lot for index options), while buyers only pay the premium.

### American vs European style

| | **American** | **European** |
| --- | --- | --- |
| Exercise | Any time up to expiry | Only at expiry |
| Examples | US single-stock and ETF options (e.g. options on SPY) | SPX index options, Nifty and Bank Nifty options; Indian stock options are also European |
| Early-assignment risk for sellers | Yes (often around dividends) | No |

You can still *sell* a European option before expiry at any time in the market; the style only limits *exercise*.

### Index options: Nifty and SPX

| | **Nifty 50 options (NSE)** | **SPX options (Cboe)** |
| --- | --- | --- |
| Underlying | Nifty 50 index | S&P 500 index |
| Style / settlement | European, cash-settled | European, cash-settled |
| Contract size | Index × lot size (65 from Jan 2026 contracts) | Index × $100 |
| Expiries | Weekly (Tuesday) and monthly | Daily (0DTE), weekly, monthly, quarterly |
| Notional at index 24,000 / 6,000 | 24,000 × 65 = ₹15.6 lakh | 6,000 × 100 = $600,000 |

SEBI's October 2024 framework, phased in from November 2024, raised the minimum index derivative contract value to ₹15 lakh, required upfront collection of option premium from buyers, limited weekly expiries to one benchmark index per exchange, and added an extra margin for short options on expiry day. SPX is huge, so many retail traders use **XSP** (Mini-SPX, one tenth the size) or options on the SPY ETF instead.

## Example

### 1. A Nifty call, by hand

Hypothetical numbers: Nifty is at 23,950. You buy one lot of the 24,000 call (CE) expiring in a week at a premium of ₹150. Lot size 65.

- Cost: 150 × 65 = **₹9,750**. That is also your maximum loss.
- Moneyness: S (23,950) < K (24,000), so the call is OTM. Intrinsic value = max(23,950 − 24,000, 0) = 0, so the whole ₹150 is time value.
- Breakeven at expiry: 24,000 + 150 = **24,150**.
- If Nifty expires at 24,300: value = 24,300 − 24,000 = 300; P&L = (300 − 150) × 65 = **+₹9,750**.
- If Nifty expires at 24,100: value = 100; P&L = (100 − 150) × 65 = **−₹3,250**. The market went up and you still lost, because it did not go up enough.

The seller of that call collected ₹9,750 and posted margin. Their P&L is the mirror image.

### 2. A protective SPX put, by hand

Hypothetical: SPX is at 6,000. You buy one 5,800 put for $50. Multiplier $100, so cost = 50 × 100 = **$5,000**. Breakeven = 5,800 − 50 = 5,750.

- SPX expires at 5,500: put worth 5,800 − 5,500 = 300 → value $30,000; P&L = (300 − 50) × 100 = **+$25,000**. If you held a $600,000 S&P 500 portfolio, it fell by about 8.3% ($50,000), so the put offset half the loss.
- SPX expires at 6,100: put worth 0; P&L = −$5,000, the cost of the insurance.

### 3. Payoff table in Python

```python
import numpy as np
import pandas as pd

lot = 65                 # Nifty lot size used for illustration (check current NSE spec)
K, premium = 24_000, 150 # hypothetical 24000 CE bought at Rs 150

expiry_levels = np.array([23_500, 23_900, 24_000, 24_150, 24_300, 24_600])
intrinsic = np.maximum(expiry_levels - K, 0)          # call value at expiry
pnl_per_unit = intrinsic - premium                    # buyer's P&L per unit
df = pd.DataFrame({
    "nifty_at_expiry": expiry_levels,
    "intrinsic": intrinsic,
    "buyer_pnl_inr": pnl_per_unit * lot,
    "seller_pnl_inr": -pnl_per_unit * lot,            # zero-sum before costs
})
print(df.to_string(index=False))
print("breakeven:", K + premium)
```

Expected output:

```text
 nifty_at_expiry  intrinsic  buyer_pnl_inr  seller_pnl_inr
           23500          0          -9750            9750
           23900          0          -9750            9750
           24000          0          -9750            9750
           24150        150              0               0
           24300        300           9750           -9750
           24600        600          29250          -29250
breakeven: 24150
```

Notice the asymmetry: the buyer's loss is capped at ₹9,750, while the seller's loss keeps growing as Nifty rises. Swap `np.maximum(expiry_levels - K, 0)` for `np.maximum(K - expiry_levels, 0)` to get a put.

### 4. Splitting a premium into intrinsic and time value

Hypothetical: a stock trades at $105. The 100-strike call costs $7.20 and the 110-strike call costs $2.10.

| Option | Intrinsic | Time value |
| --- | --- | --- |
| 100 call (ITM) | max(105 − 100, 0) = 5.00 | 7.20 − 5.00 = 2.20 |
| 110 call (OTM) | max(105 − 110, 0) = 0 | 2.10 − 0 = 2.10 |

At expiry both time values will be zero. The 110 call needs the stock above $112.10 just to break even.

## Pitfalls

- **Thinking "cheap" OTM options are low-risk.** A ₹5 option can and usually does go to zero. Low price means low probability, not low risk of losing the premium.
- **Being right on direction and still losing.** Buyers need the move to be big enough and fast enough to beat the premium and time decay. Always compute the breakeven before entering.
- **Selling naked options for "income".** Short calls have unlimited loss; short puts can lose almost the whole strike value. A single gap (budget day, election result, a crash) can wipe out months of premium. Define risk with spreads ([[options-strategies]]).
- **Ignoring liquidity.** Far OTM or far-dated strikes can have wide bid-ask spreads. Use limit orders ([[order-types]]) and stick to liquid strikes.
- **Forgetting physical settlement.** Indian stock options and US equity options that expire ITM can turn into share delivery, requiring the full cash or shares. Close or roll before expiry unless you intend to take delivery.
- **Early assignment on American options.** A short US call may be assigned the day before an ex-dividend date. European index options (SPX, Nifty) avoid this.
- **Confusing notional with cost.** One Nifty lot controls about ₹15 lakh of index. A seller's loss is measured against that notional, not against the premium received. See [[margin-and-leverage]].

> **Note:** SEBI's FY26 study found 87.7% of individual equity-derivative traders made net losses (₹91,685 crore in aggregate), with options accounting for 92% of individual losses. Earlier studies found 93% losing over FY22–FY24 and about 91% in FY25. Treat options as a specialist tool and paper-trade first.

## Revision questions

<details>
<summary>What is the difference between buying a call and selling a put, if both profit when the price rises?</summary>

Buying a call costs a premium, has losses capped at that premium, and has unlimited upside. Selling a put collects a premium, has profit capped at that premium, and can lose up to the strike minus premium if the price collapses. The call buyer has a right; the put seller has an obligation and must post margin.

</details>

<details>
<summary>A Nifty 24,000 put trades at ₹180 with Nifty at 23,900. What are its intrinsic value, time value and breakeven at expiry?</summary>

Intrinsic = max(24,000 − 23,900, 0) = 100. Time value = 180 − 100 = 80. Breakeven for the buyer = 24,000 − 180 = 23,820; Nifty must close below that at expiry for a profit.

</details>

<details>
<summary>Why can a European option still be closed before expiry?</summary>

"European" only restricts exercise to the expiry date. The option itself trades on the exchange every day, so you can sell a long position (or buy back a short one) at the market price whenever there is liquidity.

</details>

<details>
<summary>Why do option sellers need margin but buyers do not?</summary>

The buyer's maximum loss is the premium already paid. The seller's loss is open-ended or very large, so the clearing house requires a deposit (in India, SPAN plus exposure margin) to ensure they can meet their obligation if the market moves against them.

</details>

<details>
<summary>Compare Nifty options and SPX options on style, settlement and contract size.</summary>

Both are European and cash-settled. A Nifty contract covers the index times the lot size (65 from the January 2026 contracts, so about ₹15.6 lakh notional at 24,000). An SPX contract covers the index times $100 (about $600,000 at 6,000). SPX has daily expiries; Nifty has weekly (Tuesday) and monthly expiries.

</details>

## Related

- [[futures-basics]]
- [[options-greeks]]
- [[options-strategies]]
- [[margin-and-leverage]]
- [[risk-management]]
- [[taxes-and-regulation]]
