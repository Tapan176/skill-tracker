---
title: "Position sizing"
summary: "How many shares, lots or contracts to trade: the fixed fractional formula (risk amount divided by stop distance), ATR-based volatility sizing, lot-size rounding for futures, and the Kelly criterion and why traders use only a fraction of it."
parent: risk-management
order: 10
level: beginner
tags: [trading, risk-management, position-sizing, kelly]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/trade-and-risk-management/the-2-percent-rule
  - https://zerodha.com/marketintel/bulletin/429705/revision-in-lot-size-of-index-derivative-contracts-from-december-30-2025
  - https://homepage.sns.it/marmi/esameIUE/kelly.pdf
  - https://sites.oxy.edu/lengyel/M330/thorp/paper.htm
  - https://en.wikipedia.org/wiki/Kelly_criterion
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-true-range-atr
---

## TL;DR

**Position sizing** answers "how much?" once you know where you will get out if you are wrong. The core formula is: **quantity = (account equity × risk %) ÷ (risk per unit)**, where risk per unit is the distance from entry to stop (times the lot size or multiplier for derivatives). Always round down. Volatility (ATR) sizing is the same formula with the stop set as a multiple of ATR. The **Kelly criterion** gives the mathematically growth-maximising bet, but it assumes you know your edge exactly, so practitioners use a small fraction of it, if at all.

## Explained simply

### The problem, before any jargon

Every trade forces two decisions: *where* you will admit you are wrong, and *how much* you buy. Most beginners make the second decision by feel. "100 shares feels right." "I will put ₹1 lakh in." Neither answer tells you how much money you lose if the trade fails. One trade quietly risks ₹2,000, the next risks ₹40,000, and a single bad week can undo months of careful work.

**Position sizing** fixes the order of decisions. First you choose the exit price that proves you wrong. Then you choose how much of your account you are willing to lose on this one idea. Only then do you work out the quantity, and the quantity falls out of simple division.

### The picture to keep in your head

Think of each trade as filling a bucket with water from a jug, where water is money you might lose.

- The **bucket** is your loss budget for this trade, called the **risk amount** (traders also call it **1R**). It equals your **equity** (what the account is worth *today*) times your **risk %** (the slice you accept losing, often 1%). With ₹10,00,000 and 1%, the bucket holds ₹10,000.
- Each **unit** you buy (one share, or one futures contract) is a cup of water. The size of the cup is the **stop distance**: the gap between your entry price and your **stop-loss**, the price where you exit if wrong. Buy at ₹1,500 with a stop at ₹1,460 and each share is a ₹40 cup.
- **Quantity** is simply how many full cups fit in the bucket. You never pour a cup that would overflow, so you always **round down**.

Some instruments only come in fixed packs. A futures contract on the Nifty 50 index is one **lot** of 65 units (for contracts expiring from January 2026), so each one-point move is worth ₹65 per lot. In the US, the **point value** of one E-mini S&P 500 contract is $50 per index point (the Micro E-mini is $5). If one pack is already bigger than your bucket, the answer is zero: you cannot buy part of a pack.

Where the analogy breaks: the cup size assumes you actually get out at your stop. Prices can **gap** past a stop overnight, and costs (brokerage, taxes, slippage) add a little extra water. Sizing controls the *planned* loss, not the worst possible one.

### Step by step: sizing one trade on paper

You have ₹10,00,000 in the account and use 1% risk. You want to buy a stock at ₹1,500, and the chart says the idea is wrong below ₹1,460.

| Step | What you compute | Value |
| --- | --- | --- |
| 1 | Risk amount = 10,00,000 × 1% | ₹10,000 |
| 2 | Risk per share = 1,500 − 1,460 | ₹40 |
| 3 | Shares = 10,000 ÷ 40 | 250 |
| 4 | Position value = 250 × 1,500 | ₹3,75,000 |
| 5 | Loss if the stop is hit = 250 × 40 | ₹10,000 |

Now the sanity check. ₹3,75,000 is 37.5% of the account in one stock. If your rule caps any single position at 25% of equity (₹2,50,000), you buy ₹2,50,000 ÷ 1,500 = 166.7, rounded down to 166 shares, and your real risk becomes 166 × 40 = ₹6,640. The cap won; that is fine. Sizing gives the *maximum* quantity, and other limits can only shrink it.

Try the same with fractions. A US account of $25,000 at 1% risk has a $250 bucket. Buy at $200, stop at $194: each cup is $6, and 250 ÷ 6 = 41.67. Round down to 41 shares, so the real risk is $246. Rounding up to 42 would risk $252, over budget.

### Futures: when one lot is too big

Same ₹10,00,000 account, same ₹10,000 bucket, buying Nifty futures at 24,000.

1. Stop at 23,880: 120 points × 65 = ₹7,800 per lot. 10,000 ÷ 7,800 = 1.28, so **1 lot**.
2. Stop at 23,800: 200 points × 65 = ₹13,000 per lot. 10,000 ÷ 13,000 = 0.77, so **0 lots**.

Zero means "this trade does not fit your account at this stop". The honest response is to skip it, or use a smaller contract. Do not raise your risk % to squeeze it in. Notice also the **notional value** of one lot: 24,000 × 65 = ₹15,60,000, more than the whole account. Notional is the full exposure; risk is what you lose at the stop. They are different numbers, and both matter.

### Letting volatility set the cup size

Instead of reading the stop from a chart, you can base it on how much the stock normally moves. **ATR** (Average True Range) measures a typical bar's range. Set the stop at, say, 2 × ATR. If ATR is ₹30, the stop is ₹60 away and you buy 10,000 ÷ 60 = 166 shares. A calm stock has small cups, so you buy more; a jumpy stock has big cups, so you buy fewer. Every position then carries about the same money at risk.

### Kelly, the formula that bets too much

The **Kelly criterion** is a 1956 formula for the fraction of capital that makes money grow fastest over many repeated bets, if you know the odds exactly. With **W** as your win rate and **b** as your average win divided by your average loss, it is W − (1 − W) ÷ b. For W = 0.45 and b = 2 that gives 0.175, meaning risk 17.5% per trade. Real traders do not, because W and b are only estimates, overestimating them pushes you past Kelly where growth collapses, and full Kelly brings drawdowns of 50% or more. Half or quarter Kelly is used as a ceiling, and most traders still settle on 0.5 to 2%.

### How you will use this

- Before every order, write down entry, stop, risk amount and quantity. If you cannot name a stop, you cannot size the trade.
- Recompute from current equity, not starting capital. After a 20% drawdown, 1% of the original balance is 1.25% of what you have.
- For futures and options, multiply by the lot size or point value every time. Forgetting it makes a position 50 or 65 times bigger than intended.
- Treat "0 lots" as a correct answer, and pick smaller contracts (such as Micro E-minis) when your account is small.
- If a Kelly number comes out far above 2%, read it as "do not exceed this", never as a target.

## Core idea

### The problem it solves

Beginners often decide size by feel ("100 shares feels right") or by how much money they have ("put ₹1 lakh in"). Neither tells you how much you lose if the trade fails. Position sizing reverses the order:

1. Decide where the trade is wrong: the **stop-loss** price (see [[stop-loss-placement]]).
2. Decide how much of the account you will lose if that happens: the **risk per trade**, e.g. 1% (see [[risk-management]]).
3. Calculate the quantity that makes those two numbers match.

### Key terms

| Term | Meaning |
| --- | --- |
| **Equity** | Current account value (use current, not starting, value) |
| **Risk %** | Fraction of equity you accept losing on this trade, e.g. 1% |
| **Risk amount (1R)** | Equity × risk %, e.g. ₹10,00,000 × 1% = ₹10,000 |
| **Stop distance** | \|entry − stop\| per share or per index point |
| **Lot size** | The fixed number of units in one derivative contract (e.g. NSE Nifty 50 futures: 65 for contracts expiring from January 2026) |
| **Multiplier / point value** | Money per one-point move of one contract (e.g. CME E-mini S&P 500: $50 per index point; Micro E-mini: $5) |
| **Notional value** | Price × units, the full exposure of the position. Not the same as risk |
| **ATR** | Average True Range, a measure of how much an instrument typically moves per bar. See [[volatility-indicators]] |

### Method 1: fixed fractional sizing

For shares:

```text
risk amount     = equity × risk %
risk per share  = |entry − stop|
shares          = floor(risk amount ÷ risk per share)
```

For futures and other lot-based contracts:

```text
risk per lot    = |entry − stop| × lot size (or × point value)
lots            = floor(risk amount ÷ risk per lot)
```

If the answer is 0, the trade is too big for your account at that stop. The correct response is to skip it (or use a smaller contract), not to widen your risk %.

Two sanity checks after computing size:

- **Notional and margin**: can you afford it? A tight stop can produce a huge position. Cap position value at, say, 20–25% of equity for cash stocks, and check margin for leveraged products ([[margin-and-leverage]]).
- **Costs**: brokerage, taxes (e.g. STT in India), fees and slippage add to the real loss. Include a buffer, or include costs in the risk per share.

### Method 2: volatility (ATR) sizing

Instead of choosing a stop from a chart level, set the stop distance to a multiple of **ATR**, e.g. 2 × ATR. Then:

```text
shares = floor(equity × risk % ÷ (k × ATR))
```

The effect: in a calm stock (small ATR) you buy more shares; in a wild stock (large ATR) you buy fewer. Every position carries roughly the same rupee risk *and* the same "volatility budget". This is the idea behind the turtle traders' "N"-based sizing and most trend-following systems.

### Method 3: Kelly criterion

The **Kelly criterion** (John L. Kelly Jr., Bell Labs, 1956) gives the fraction of capital to bet that maximises long-run compound growth, for a repeated bet with known odds. For a trade that either wins **b** times the amount risked or loses the amount risked:

```text
f* = W − (1 − W) ÷ b
```

where **W** is the win probability and **b** is the average win divided by the average loss (the payoff ratio). If f* ≤ 0, there is no edge and Kelly says bet nothing.

Example: W = 0.45, b = 2 gives f* = 0.45 − 0.55 ÷ 2 = 0.175, i.e. risk 17.5% per trade. That sounds absurd, and in practice it is:

- You never know W and b exactly; estimates from 50 trades are very noisy. Over-estimating your edge makes you bet beyond Kelly, and betting about twice Kelly or more drives long-run growth to zero or below.
- Full Kelly has brutal drawdowns, often 50% or more, which few humans tolerate.
- Trades are not independent coin flips: correlations, gaps and changing market regimes break the assumptions.

So traders use **fractional Kelly** (half or quarter Kelly) as an *upper bound*, and usually settle on fixed 0.5–2% anyway. Kelly is most useful as a sanity check: "my sizing is well below the growth-maximising level, so I am not over-betting".

### Choosing a method

| Method | Input you need | Strength | Weakness |
| --- | --- | --- | --- |
| Fixed quantity ("always 100 shares") | Nothing | Simple | Risk varies wildly between trades; ignores stops |
| Fixed fractional | Equity, risk %, stop | Every trade risks the same %; shrinks in drawdowns | Needs a real stop |
| ATR / volatility | Equity, risk %, ATR | Adapts to volatility, consistent across instruments | Stop may not match chart structure |
| Kelly (fractional) | Win rate, payoff ratio | Theoretical optimum for growth | Highly sensitive to estimation error; big drawdowns |

### The sizing flow

```mermaid
flowchart TD
  A["Trade idea"] --> B["Choose stop price"]
  B --> C["Risk per unit = entry minus stop, times lot size"]
  D["Equity x risk %"] --> E["Quantity = risk amount / risk per unit"]
  C --> E
  E --> F["Round DOWN to whole shares or lots"]
  F --> G{"Quantity at least 1?"}
  G -- "No" --> H["Skip trade or use a smaller contract"]
  G -- "Yes" --> I{"Notional and margin OK?"}
  I -- "No" --> J["Cap size by exposure limit"]
  I -- "Yes" --> K["Place order with stop"]
  J --> K
```

## Example

All prices are hypothetical.

### 1. Indian cash equity

Account ₹10,00,000, risk 1%, buy at ₹1,500, stop at ₹1,460.

- Risk amount = 10,00,000 × 0.01 = ₹10,000
- Risk per share = 1,500 − 1,460 = ₹40
- Shares = 10,000 ÷ 40 = **250**
- Position value = 250 × 1,500 = ₹3,75,000 (37.5% of the account). If your exposure cap is 25%, you would cap at ₹2,50,000 ÷ 1,500 = 166 shares, risking 166 × 40 = ₹6,640.

### 2. US equity

Account $25,000, risk 1%, buy at $200.00, stop at $194.00.

- Risk amount = $250; risk per share = $6.00
- Shares = 250 ÷ 6 = 41.67, rounded down to **41**
- Actual risk = 41 × 6 = $246; position value = 41 × 200 = $8,200

### 3. Nifty 50 futures (lot size 65)

NSE revised the Nifty 50 lot size from 75 to 65 for contracts expiring from January 2026 (Bank Nifty from 35 to 30). Lot sizes are reviewed periodically, so check the current contract specification before trading.

Account ₹10,00,000, risk 1% (₹10,000), long at 24,000.

- Stop 23,880: risk per lot = 120 × 65 = ₹7,800, so lots = floor(10,000 ÷ 7,800) = **1**
- Stop 23,800: risk per lot = 200 × 65 = ₹13,000, so lots = floor(10,000 ÷ 13,000) = **0**: the trade does not fit your rules.

Notice the notional value of one lot: 24,000 × 65 = ₹15,60,000, more than the whole account. Only margin is posted, which is leverage; see [[margin-and-leverage]] and [[futures-basics]].

### 4. S&P 500 futures: why contract size matters

Account $25,000, risk 1% ($250), stop 20 index points away.

- E-mini S&P 500 ($50 per point): 20 × 50 = $1,000 per contract, so 0 contracts.
- Micro E-mini S&P 500 ($5 per point): 20 × 5 = $100 per contract, so floor(250 ÷ 100) = **2** contracts.

Smaller contracts exist precisely so that smaller accounts can size correctly.

### 5. ATR sizing

Account ₹10,00,000, risk 1%, ATR(14) = ₹30, stop = 2 × ATR = ₹60. Shares = 10,000 ÷ 60 = 166.67, rounded down to **166**.

### 6. Kelly

W = 0.45, b = 2: f* = 0.45 − 0.55 ÷ 2 = **0.175**. Half Kelly = 0.0875, quarter Kelly ≈ 0.044. Even quarter Kelly (4.4% risk per trade) is far above the 1–2% most traders use, which shows how aggressive Kelly is when taken at face value.

### The same calculations in Python

```python
import math

def shares_to_buy(equity, risk_pct, entry, stop):
    """Fixed fractional sizing: how many shares so that hitting the stop loses risk_pct of equity."""
    risk_amount = equity * risk_pct                 # money you are willing to lose
    risk_per_share = abs(entry - stop)              # loss per share if the stop is hit
    return math.floor(risk_amount / risk_per_share) # always round DOWN

def lots_to_trade(equity, risk_pct, entry, stop, lot_size):
    """Same idea for futures: risk per lot = points to stop x lot size."""
    risk_per_lot = abs(entry - stop) * lot_size
    return math.floor(equity * risk_pct / risk_per_lot), risk_per_lot

def atr_shares(equity, risk_pct, atr, atr_mult):
    """Volatility sizing: stop distance = atr_mult x ATR."""
    return math.floor(equity * risk_pct / (atr_mult * atr))

def kelly(win_rate, payoff_r):
    """Kelly fraction for a bet that wins payoff_r x stake or loses the stake."""
    return win_rate - (1 - win_rate) / payoff_r

# India cash equity: Rs 10,00,000 account, 1% risk, buy at 1,500, stop 1,460
q = shares_to_buy(1_000_000, 0.01, 1500, 1460)
print("INR shares:", q, "| position value Rs", q * 1500, "| risk Rs", q * 40)

# US equity: $25,000 account, 1% risk, buy at $200.00, stop $194.00
q = shares_to_buy(25_000, 0.01, 200.00, 194.00)
print("USD shares:", q, "| position value $", q * 200, "| risk $", q * 6)

# Nifty futures (lot size 65 for contracts expiring from Jan 2026)
for stop in (23_880, 23_800):
    lots, rpl = lots_to_trade(1_000_000, 0.01, 24_000, stop, 65)
    print(f"Nifty stop {stop}: risk per lot Rs {rpl:,} -> lots {lots}")

# ATR sizing: ATR = Rs 30, stop = 2 x ATR
print("ATR shares:", atr_shares(1_000_000, 0.01, 30, 2))

f = kelly(0.45, 2.0)
print(f"Kelly {f:.3f} | half {f/2:.4f} | quarter {f/4:.4f}")
```

Expected output:

```text
INR shares: 250 | position value Rs 375000 | risk Rs 10000
USD shares: 41 | position value $ 8200 | risk $ 246
Nifty stop 23880: risk per lot Rs 7,800 -> lots 1
Nifty stop 23800: risk per lot Rs 13,000 -> lots 0
ATR shares: 166
Kelly 0.175 | half 0.0875 | quarter 0.0437
```

## Pitfalls

- **Rounding up.** 41.67 shares must become 41, not 42. Rounding up quietly risks more than planned; with lots, rounding 0.77 up to 1 can mean 30% more risk.
- **Using starting capital instead of current equity.** After a 20% drawdown, 1% of the *original* balance is 1.25% of what you actually have. Recalculate from current equity (many traders update daily or weekly).
- **Forgetting the multiplier.** One Nifty point is ₹65 per lot, one E-mini point is $50. Forgetting this is the classic way to take a position 50 or 65 times bigger than intended.
- **Confusing notional with risk.** A ₹15 lakh futures position is not "₹15 lakh at risk" if the stop is tight, but it *can* lose far more than 1R on a gap. Respect both numbers.
- **Ignoring costs and slippage.** For short-term trades with tight stops, costs can be a big share of 1R. Add them to the risk per unit.
- **Trusting a Kelly number from a small sample.** Twenty trades cannot tell you your win rate to within ±10 percentage points. Over-estimated edge plus Kelly is a fast route to ruin.
- **Sizing up after a winning streak** because you "feel hot". Size should follow the formula, not your mood (see [[trading-psychology]]).

> **Note:** If the correct size is zero lots, the system is telling you that this trade does not fit your account. Skipping it is a correct outcome, not a missed opportunity.

## Revision questions

<details>
<summary>Write the fixed fractional position-sizing formula for shares and for futures.</summary>

Shares = floor(equity × risk % ÷ |entry − stop|). Lots = floor(equity × risk % ÷ (|entry − stop| × lot size or point value)). Always round down so the actual risk does not exceed the limit.

</details>

<details>
<summary>With a ₹8,00,000 account and 1% risk, how many shares can you buy at ₹640 with a stop at ₹616?</summary>

Risk amount = ₹8,000; risk per share = ₹24; 8,000 ÷ 24 = 333.3, so 333 shares (position value ₹2,13,120, actual risk ₹7,992).

</details>

<details>
<summary>How does ATR-based sizing change your position when a stock becomes more volatile?</summary>

The stop distance (k × ATR) gets wider, so the quantity (risk amount ÷ stop distance) gets smaller. The money at risk stays the same, but you hold fewer shares of a jumpier stock.

</details>

<details>
<summary>State the Kelly formula for a trade with win rate W and payoff ratio b, and give two reasons traders use only a fraction of it.</summary>

f* = W − (1 − W) ÷ b. Traders use half or quarter Kelly (or less) because W and b are estimated with large error and over-betting past Kelly destroys growth, and because full Kelly produces very deep drawdowns that are hard to bear and amplify the damage from correlated trades and gaps.

</details>

<details>
<summary>Your sizing formula says 0 Nifty lots. What should you do?</summary>

Skip the trade, or use a smaller instrument if one exists and fits your plan. Do not widen your risk % or tighten the stop to an arbitrary level just to make the trade fit; that breaks the logic that keeps risk under control.

</details>

## Related

- [[risk-management]]
- [[stop-loss-placement]]
- [[risk-reward-and-expectancy]]
- [[margin-and-leverage]]
- [[volatility-indicators]]
- [[futures-basics]]
