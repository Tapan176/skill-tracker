---
title: "Options strategies"
summary: "The core multi-leg options strategies (covered call, protective put, vertical spreads, straddle, strangle and iron condor) with a payoff, max profit, max loss and breakeven table, worked Nifty and US stock examples, and a Python payoff calculator and plot."
parent: options-and-derivatives
order: 20
level: advanced
tags: [trading, options, strategies, spreads, python]
updated: 2026-12-09
sources:
  - https://www.theocc.com/Company-Information/Documents-and-Archives/Options-Disclosure-Document
  - https://www.schwab.com/learn/story/iron-condors-what-they-are-and-how-to-use-them
  - https://www.cboe.com/tradable_products/sp_500/spx_options/specifications
  - https://www.sebi.gov.in/legal/circulars/oct-2024/measures-to-strengthen-equity-index-derivatives-framework-for-increased-investor-protection-and-market-stability_87208.html
  - https://www.businesstoday.in/markets/story/rs91685-cr-lost-88-of-individual-traders-lost-money-in-fy26-options-drove-92-of-losses-550474-2026-08-21
---

## TL;DR

Combining options (and sometimes stock) lets you shape a payoff to a specific view: direction (up/down), volatility (big move/no move), and how much you are willing to lose. **Covered calls** and **protective puts** modify a stock position; **vertical spreads** make a cheaper, capped directional bet; **straddles** and **strangles** bet on a big move (or, when sold, on no move); an **iron condor** sells a range with defined risk. For every strategy you should know, before entering, the **max profit, max loss and breakeven(s)**. No strategy creates an edge by itself; it only reshapes risk, and every extra leg adds costs.

## Explained simply

### The problem, before any jargon

Buying a single option is a blunt bet. You might be right that a stock will rise and still lose money, because the option was expensive or the move came too slowly. Or you might own shares and want to protect them, or earn a little extra from them. **Options strategies** are recipes that combine two or more positions so the result matches a more precise view: how far you think the price will move, in which direction, and how much you are willing to lose if you are wrong.

First, the four words you need:

- A **call** is the right (not the duty) to buy at a fixed price, the **strike**, until the **expiry** date.
- A **put** is the right to sell at the strike until expiry.
- The **premium** is the price of the option. The buyer pays it; the seller (also called the writer) receives it and takes on the duty.
- Contracts come in fixed sizes: 100 shares per US stock option, and a **lot** in India (65 units for Nifty from January 2026 contracts). All per-unit numbers below get multiplied by that.

### The picture to keep in your head

Think of options as **insurance policies**.

- **Buying** an option is buying a policy: you pay a small premium, and you get paid only if something big happens.
- **Selling** an option is being the insurance company: you collect the premium up front and pay out if the event happens.
- Each separate policy in a recipe is a **leg**.
- If you pay more premium than you receive overall, it is a **debit** strategy. If you receive more than you pay, it is a **credit** strategy.
- A position is **defined risk** if the worst case is fixed and known at the start, because every policy you sold is covered by one you bought (or by shares you own). Selling policies with no cover is **undefined risk**: one disaster can cost far more than all the premiums collected.

Here are the classic recipes in this language:

- **Covered call**: you own the shares and sell someone a call above today's price. You pocket the premium, but you have promised away any gain above the strike.
- **Protective put**: you own the shares and buy a put below today's price. It is home insurance: a known maximum loss, paid for by a premium that costs you if nothing goes wrong.
- **Vertical spread**: you buy one option and sell another of the same type and expiry at a different strike. Selling the second leg makes the trade cheaper but caps the profit. The gap between the two strikes is the **width**.
- **Straddle**: you buy a call and a put at the same strike. You are betting that a storm comes, in either direction. A **strangle** is the same idea with both strikes further away, cheaper but needing a bigger storm.
- **Iron condor**: you act as the insurer on both sides (sell a put below the price and a call above it) and buy cheaper policies even further out as your own cover. You profit if the price stays in the range between your sold strikes.

Where the analogy breaks: an option's price also changes before expiry with time and with how jumpy the market expects things to be. The walkthrough below only looks at the value on expiry day, which is the simplest way to understand a recipe.

### Step by step: a bull call spread on Nifty

Nifty is at 24,000 and you expect a moderate rise, not a huge one. The prices are hypothetical.

1. Buy the 24,000 call for ₹180.
2. Sell the 24,300 call for ₹70.
3. Net **debit** = 180 − 70 = 110 per unit. Per lot: 110 × 65 = **₹7,150**. That is the most you can lose.
4. At expiry a call is worth the amount the price is above its strike, or zero if below. Fill in the table for a few closing levels:

| Nifty at expiry | Your 24,000 call is worth | The 24,300 call you sold costs you | P&L per unit (minus 110) | P&L per lot (× 65) |
| --- | --- | --- | --- | --- |
| 23,900 | 0 | 0 | −110 | −₹7,150 |
| 24,110 | 110 | 0 | 0 | ₹0 |
| 24,200 | 200 | 0 | 90 | ₹5,850 |
| 24,300 | 300 | 0 | 190 | ₹12,350 |
| 24,500 | 500 | 200 | 190 | ₹12,350 |

5. Read the answers off the table. **Max loss** is the debit, ₹7,150. **Max profit** is the width minus the debit, (300 − 110) × 65 = **₹12,350**. **Breakeven** (where P&L is zero) is 24,000 + 110 = **24,110**.
6. Compare with buying the 24,000 call alone for ₹180: it costs ₹11,700 per lot and breaks even at 24,180, but its profit has no cap. The spread is cheaper and breaks even sooner, and you paid for that by giving up everything above 24,300.

Do this same exercise for any recipe before you enter it: max profit, max loss and breakeven(s).

### Two questions pick the recipe

1. **Direction.** Up: a call, a bull call spread, or a covered call if you already own the shares. Down: a put, a bear put spread, or a protective put to hedge shares you own.
2. **Size of move.** Option prices already contain the market's guess of how much the price will move, called **implied volatility**. If you expect a bigger move than that guess, buy a straddle or strangle. If you expect a smaller move, sell a range with an iron condor.

### Why "wins often" is not the same as "makes money"

Credit strategies such as the iron condor win most of the time and lose big occasionally. In the topic's Nifty example the condor collects 75 points (₹4,875 per lot) and can lose 125 points (₹8,125) if the price breaks out. To break even you must win 125 ÷ (75 + 125) = **62.5%** of the time, before costs. Costs are real: a four-leg trade means up to eight bid-ask spreads and brokerage fees, plus Indian STT on every option sold (0.15% of premium from 1 April 2026). No recipe creates an edge; it only reshapes the risk you already chose to take.

### How you will use this

- Before any trade, write down the view (direction and size of move), the recipe, and its max profit, max loss and breakevens.
- Prefer defined-risk recipes. Selling uncovered straddles or strangles around budget days, elections or shocks has caused catastrophic losses.
- Enter all legs together with a multi-leg order; adding the "hedge" later leaves you uncovered in between.
- Close spreads before expiry, especially if the price sits right at a sold strike, to avoid surprise assignment.
- Compute the breakeven win rate for any credit strategy, and size every trade with normal position-sizing rules.

## Core idea

### Two questions choose the strategy

1. **Direction**: do you expect up, down, or sideways?
2. **Volatility**: do you expect a move bigger or smaller than the one implied by option prices (see [[options-greeks]])?

```mermaid
flowchart TD
  A["What is your view?"] --> B{"Direction?"}
  B -->|"Up"| C["Long call or bull call spread; covered call if you own the stock"]
  B -->|"Down"| D["Long put or bear put spread; protective put to hedge stock"]
  B -->|"No view on direction"| E{"Move bigger or smaller than implied?"}
  E -->|"Bigger"| F["Long straddle or long strangle"]
  E -->|"Smaller"| G["Iron condor; short straddle or strangle only with defined risk"]
```

Key terms:

- **Leg**: one option (or stock) position within a strategy.
- **Debit strategy**: you pay net premium (e.g. a bull call spread). Max loss is usually the debit.
- **Credit strategy**: you receive net premium (e.g. an iron condor). Max profit is the credit.
- **Defined risk**: the worst case is known and capped. **Undefined risk**: a naked short option whose loss can be very large.
- **Width**: the distance between the strikes of a spread.

### The strategy table

Notation: S = underlying at expiry, K = strike, all figures per unit (multiply by lot size or 100). "Debit" and "credit" are net premiums.

| Strategy | Construction | View | Max profit | Max loss | Breakeven(s) |
| --- | --- | --- | --- | --- | --- |
| **Covered call** | Long stock + short OTM call (K) | Flat to mildly up | K − stock cost + call premium | Stock cost − premium (if stock → 0) | Stock cost − premium |
| **Protective put** | Long stock + long put (K) | Up, but insure the downside | Unlimited | Stock cost − K + put premium | Stock cost + put premium |
| **Bull call spread** | Long call K1 + short call K2 (K1 < K2) | Moderately up | (K2 − K1) − debit | Debit | K1 + debit |
| **Bear put spread** | Long put K2 + short put K1 (K1 < K2) | Moderately down | (K2 − K1) − debit | Debit | K2 − debit |
| **Bull put spread** (credit) | Short put K2 + long put K1 | Not down | Credit | (K2 − K1) − credit | K2 − credit |
| **Bear call spread** (credit) | Short call K1 + long call K2 | Not up | Credit | (K2 − K1) − credit | K1 + credit |
| **Long straddle** | Long call K + long put K | Big move either way | Unlimited up; K − debit down | Debit | K ± debit |
| **Long strangle** | Long OTM put Kp + long OTM call Kc | Very big move | Unlimited up; Kp − debit down | Debit | Kp − debit and Kc + debit |
| **Short straddle / strangle** | The reverse of the above | Little movement | Credit | Unlimited (undefined risk) | Same as the long version |
| **Iron condor** | Short put spread + short call spread (bull put + bear call) | Stays in a range | Credit | Wider spread width − credit | Short put K − credit and short call K + credit |

### Strategy by strategy

**Covered call.** You own the stock (or 100 shares per US contract, or a lot's worth in India) and sell a call above the price. You collect income, but you give up gains above the strike. The downside is almost the same as owning the stock outright; the premium only cushions it slightly. Note that a covered call has the same payoff shape as a short put (put-call parity).

**Protective put.** You own the stock and buy a put below the price. It works like insurance: a known maximum loss for a cost that drags on returns if nothing happens. A **collar** finances the put by also selling a call.

**Vertical spreads.** Buy one option and sell another of the same type and expiry at a different strike. Selling the second leg reduces cost and time decay but caps profit. Debit spreads (bull call, bear put) need movement; credit spreads (bull put, bear call) profit if the price simply does not cross the short strike.

**Straddle and strangle.** Buying both a call and a put profits only if the underlying moves more than the total premium. They are pure volatility bets and suffer badly from theta and IV crush. Selling them reverses this and exposes you to unlimited loss.

**Iron condor.** Sell an OTM put spread and an OTM call spread on the same expiry. You profit if the underlying stays between the short strikes. It is a defined-risk way to be short volatility; the typical profile is a high win rate with losses that are larger than the wins.

```chart
title: Payoff at expiry for common strategies
caption: Stock bought at 100. Premiums are illustrative. Flat lines are capped profit or loss; sloped lines keep going.
panels:
  - title: Covered call
    caption: Long stock + short 105 call (3).
    type: payoff
    legs: [{ type: stock, side: long, price: 100 }, { type: call, side: short, strike: 105, premium: 3 }]
    range: [80, 120]
  - title: Protective put
    caption: Long stock + long 95 put (2).
    type: payoff
    legs: [{ type: stock, side: long, price: 100 }, { type: put, side: long, strike: 95, premium: 2 }]
    range: [80, 120]
  - title: Bull call spread
    caption: Long 100 call (5), short 110 call (2).
    type: payoff
    legs: [{ type: call, side: long, strike: 100, premium: 5 }, { type: call, side: short, strike: 110, premium: 2 }]
    range: [88, 122]
  - title: Long straddle
    caption: Long 100 call (5) + long 100 put (5).
    type: payoff
    legs: [{ type: call, side: long, strike: 100, premium: 5 }, { type: put, side: long, strike: 100, premium: 5 }]
    range: [80, 120]
  - title: Iron condor
    caption: Short 95/105 strangle, long 90/110 wings.
    type: payoff
    legs:
      - { type: put, side: long, strike: 90, premium: 0.8 }
      - { type: put, side: short, strike: 95, premium: 2 }
      - { type: call, side: short, strike: 105, premium: 2 }
      - { type: call, side: long, strike: 110, premium: 0.8 }
    range: [84, 116]
  - title: Long butterfly
    caption: Long 95 call, short 2 x 100 calls, long 105 call.
    type: payoff
    legs:
      - { type: call, side: long, strike: 95, premium: 7 }
      - { type: call, side: short, strike: 100, premium: 4, qty: 2 }
      - { type: call, side: long, strike: 105, premium: 2 }
    range: [88, 112]
```


### Greeks profile at a glance

| Strategy | Delta | Gamma | Theta | Vega |
| --- | --- | --- | --- | --- |
| Covered call | + | − | + | − |
| Protective put | + | + | − | + |
| Bull call spread | + | small | small | small |
| Long straddle / strangle | ≈ 0 | + | − | + |
| Iron condor | ≈ 0 | − | + | − |

## Example

All prices below are hypothetical and ignore brokerage, STT and slippage, which matter a lot for multi-leg trades.

### 1. Covered call on a US stock

You own 100 shares bought at $50. You sell one 55-strike call for $1.50 → receive $150.

- Max profit (stock ≥ $55 at expiry): (55 − 50 + 1.50) × 100 = **$650**.
- Breakeven: 50 − 1.50 = **$48.50**.
- Stock falls to $40: stock loss (40 − 50) × 100 = −$1,000, plus $150 premium = **−$850**. The premium barely helps.
- Stock jumps to $70: you are capped at $650, missing $1,500 of extra gain.

### 2. Protective put on the same stock

You own 100 shares at $50 and buy a 45-strike put for $1.20 → pay $120.

- Max loss: (50 − 45 + 1.20) × 100 = **$620**, no matter how far the stock falls.
- Breakeven: 50 + 1.20 = **$51.20**.

### 3. Bull call spread on Nifty

Nifty is at 24,000. Buy the 24,000 CE at ₹180 and sell the 24,300 CE at ₹70. Lot size 65 (from January 2026 contracts; check the current one).

- Net debit = 180 − 70 = 110 → 110 × 65 = **₹7,150** max loss.
- Max profit = (24,300 − 24,000 − 110) × 65 = 190 × 65 = **₹12,350** (Nifty ≥ 24,300).
- Breakeven = 24,000 + 110 = **24,110**.
- Compare buying the 24,000 CE alone: costs ₹11,700 and breaks even at 24,180, but has unlimited upside.

### 4. Iron condor on Nifty

Sell 23,700 PE @ 60, buy 23,500 PE @ 25, sell 24,300 CE @ 70, buy 24,500 CE @ 30.

- Net credit = (60 − 25) + (70 − 30) = 35 + 40 = **75** → 75 × 65 = **₹4,875** max profit.
- Each spread is 200 points wide, so max loss = (200 − 75) × 65 = 125 × 65 = **₹8,125**.
- Breakevens: 23,700 − 75 = **23,625** and 24,300 + 75 = **24,375**.
- Reward-to-risk is 4,875 : 8,125 ≈ 0.6 : 1, so you need to win more than 8,125 / (4,875 + 8,125) = **62.5%** of the time just to break even before costs (see [[risk-reward-and-expectancy]]).

### 5. Python payoff calculator and plot

```python
import numpy as np
import pandas as pd

def call(S, K): return np.maximum(S - K, 0)   # call value at expiry
def put(S, K):  return np.maximum(K - S, 0)   # put value at expiry

S = np.arange(23_400, 24_701, 100)   # hypothetical Nifty levels at expiry
lot = 65

# Per-unit P&L at expiry = option values held - option values sold - net debit (+ net credit)
strategies = {
    # buy 24000 CE @ 180, sell 24300 CE @ 70  -> net debit 110
    "bull_call_spread": call(S, 24_000) - call(S, 24_300) - (180 - 70),
    # buy 24000 CE @ 180 and 24000 PE @ 170   -> debit 350
    "long_straddle": call(S, 24_000) + put(S, 24_000) - (180 + 170),
    # sell 23700 PE @ 60, buy 23500 PE @ 25, sell 24300 CE @ 70, buy 24500 CE @ 30 -> credit 75
    "iron_condor": (-put(S, 23_700) + put(S, 23_500)
                    - call(S, 24_300) + call(S, 24_500) + (60 - 25 + 70 - 30)),
}
df = pd.DataFrame({"nifty": S, **{k: v * lot for k, v in strategies.items()}})
print(df.to_string(index=False))
for k, v in strategies.items():
    print(f"{k:17s} max profit {v.max()*lot:>9,.0f}  max loss {v.min()*lot:>9,.0f}  (within this price grid)")

# Optional chart (needs: pip install matplotlib)
try:
    import matplotlib.pyplot as plt
    for k, v in strategies.items():
        plt.plot(S, v * lot, label=k)
    plt.axhline(0, color="grey", lw=0.8)
    plt.xlabel("Nifty at expiry"); plt.ylabel("P&L per lot (INR)"); plt.legend()
    plt.savefig("payoffs.png", dpi=120)
except ImportError:
    pass
```

Expected output:

```text
 nifty  bull_call_spread  long_straddle  iron_condor
 23400             -7150          16250        -8125
 23500             -7150           9750        -8125
 23600             -7150           3250        -1625
 23700             -7150          -3250         4875
 23800             -7150          -9750         4875
 23900             -7150         -16250         4875
 24000             -7150         -22750         4875
 24100              -650         -16250         4875
 24200              5850          -9750         4875
 24300             12350          -3250         4875
 24400             12350           3250        -1625
 24500             12350           9750        -8125
 24600             12350          16250        -8125
 24700             12350          22750        -8125
bull_call_spread  max profit    12,350  max loss    -7,150  (within this price grid)
long_straddle     max profit    22,750  max loss   -22,750  (within this price grid)
iron_condor       max profit     4,875  max loss    -8,125  (within this price grid)
```

The table confirms the hand calculations: the spread is capped at ₹12,350 / −₹7,150; the condor at ₹4,875 / −₹8,125; the straddle (debit 350, breakevens 23,650 and 24,350) loses most when Nifty pins the strike and keeps gaining beyond the grid edges. The plot `payoffs.png` shows the familiar "hockey stick", "V" and "table top" shapes.

## Pitfalls

- **Ignoring costs on multi-leg trades.** An iron condor is four legs in and possibly four out: eight bid-ask spreads, eight brokerage charges, and STT on every option sold (0.15% of premium in India from 1 April 2026). On small credits this can eat a large share of the expected profit.
- **High win rate ≠ positive expectancy.** Credit strategies win often and lose big. Always compute the breakeven win rate as in Example 4, and stress-test a gap through your strikes.
- **Legging in and out.** Entering one leg first and "adding the hedge later" leaves you naked in between. Use the broker's multi-leg/basket order or enter the protective leg first.
- **Early assignment and physical settlement.** On American-style US stock options, the short leg of a spread can be assigned early; on Indian stock options ITM legs at expiry go to physical delivery. Close spreads before expiry, or trade European cash-settled index options.
- **Pin risk at expiry.** If the underlying closes right at a short strike, you may not know whether you will be assigned. Close positions near the strike before the final minutes.
- **Short straddles/strangles without a hedge.** "Selling premium" on budget day, election results or a global shock has produced catastrophic losses. If you sell volatility, prefer defined-risk versions (iron condor, iron fly) and size per [[position-sizing]].
- **Adjusting endlessly.** Rolling a losing position out and out often turns a defined small loss into a large one. Decide your exit rules in advance and record them in your [[trading-journal]].

> **Note:** SEBI's FY26 study found options accounted for 92% of individual traders' F&O losses. Strategies change the shape of risk; they do not remove it. Paper-trade any structure through at least a few expiries, including event days, before risking money.

## Revision questions

<details>
<summary>Calculate max profit, max loss and breakeven for a bear put spread: buy the 24,000 PE at ₹160, sell the 23,700 PE at ₹65, lot 65.</summary>

Net debit = 160 − 65 = 95 → max loss 95 × 65 = ₹6,175. Width 300, so max profit = (300 − 95) × 65 = 205 × 65 = ₹13,325 (Nifty ≤ 23,700). Breakeven = 24,000 − 95 = 23,905.

</details>

<details>
<summary>When would you choose a long strangle over a long straddle?</summary>

When you expect a very large move and want a cheaper entry. OTM options cost less, so the debit (and max loss) is smaller, but the underlying must move further before you profit, because the breakevens are the put strike minus debit and the call strike plus debit.

</details>

<details>
<summary>Why does a covered call have a similar payoff to a short put?</summary>

By put-call parity, long stock + short call ≈ short put + cash (lending at the risk-free rate) for the same strike and expiry. Both earn a capped premium if the price stays above the strike and lose roughly the full decline below it.

</details>

<details>
<summary>An iron condor collects ₹75 on 200-point-wide wings. What win rate does it need to break even, ignoring costs?</summary>

Win = 75, loss = 200 − 75 = 125 (assuming outcomes are full win or full loss). Breakeven win rate = 125 / (75 + 125) = 62.5%. With costs and partial losses it must win more often still.

</details>

<details>
<summary>What does "defined risk" mean, and which strategies in this topic do not have it?</summary>

Defined risk means the maximum possible loss is fixed and known at entry, because every short option is covered by a long option or by stock. Naked short straddles and short strangles (and any naked short call) have undefined risk. A covered call's loss is not capped either, but it is the same as owning the stock, not worse.

</details>

## Related

- [[options-and-derivatives]]
- [[options-greeks]]
- [[risk-reward-and-expectancy]]
- [[position-sizing]]
- [[margin-and-leverage]]
- [[backtesting]]
