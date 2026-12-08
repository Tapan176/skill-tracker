---
title: "Options strategies"
summary: "The core multi-leg options strategies (covered call, protective put, vertical spreads, straddle, strangle and iron condor) with a payoff, max profit, max loss and breakeven table, worked Nifty and US stock examples, and a Python payoff calculator and plot."
parent: options-and-derivatives
order: 20
level: advanced
tags: [trading, options, strategies, spreads, python]
updated: 2026-12-08
sources:
  - https://www.theocc.com/Company-Information/Documents-and-Archives/Options-Disclosure-Document
  - https://www.schwab.com/learn/story/iron-condors-what-they-are-and-how-to-use-them
  - https://www.cboe.com/tradable_products/sp_500/spx_options/specifications
  - https://www.sebi.gov.in/legal/circulars/oct-2024/measures-to-strengthen-equity-index-derivatives-framework-for-increased-investor-protection-and-market-stability_87208.html
  - https://www.businesstoday.in/markets/story/rs91685-cr-lost-88-of-individual-traders-lost-money-in-fy26-options-drove-92-of-losses-550474-2026-08-21
---

## TL;DR

Combining options (and sometimes stock) lets you shape a payoff to a specific view: direction (up/down), volatility (big move/no move), and how much you are willing to lose. **Covered calls** and **protective puts** modify a stock position; **vertical spreads** make a cheaper, capped directional bet; **straddles** and **strangles** bet on a big move (or, when sold, on no move); an **iron condor** sells a range with defined risk. For every strategy you should know, before entering, the **max profit, max loss and breakeven(s)**. No strategy creates an edge by itself; it only reshapes risk, and every extra leg adds costs.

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

## Explained simply

Imagine betting on the price of tomatoes in a month.

- **Bull call spread**: "I think tomatoes go from ₹40 to around ₹50, but not to ₹80." You buy the right to buy at ₹40 and sell someone else the right to buy from you at ₹50. Your ticket is cheaper because you gave away anything above ₹50.
- **Straddle**: "A monsoon report is coming; prices will either crash or spike, I just don't know which." You buy both a right to buy and a right to sell at ₹40. If prices stay near ₹40, both rights are nearly worthless.
- **Iron condor**: you are the insurer saying "prices will stay between ₹35 and ₹45". You collect premiums from people betting on big moves, but you also buy your own reinsurance at ₹30 and ₹50 so a disaster cannot ruin you.
- **Covered call**: you own a tomato farm and sell someone the right to buy your crop at ₹50. You pocket the fee, but if prices hit ₹80 you still sell at ₹50.
- **Protective put**: you own the farm and buy insurance that guarantees you can sell at ₹35, whatever happens.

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
