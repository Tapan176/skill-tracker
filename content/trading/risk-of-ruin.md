---
title: "Risk of ruin"
summary: "The probability that a run of losses drives your account to a level where you must stop. How win rate, payoff and risk per trade drive it, the classic gambler's-ruin formula, a fixed-fractional version, a ruin table for 1%, 2%, 5% and 10% risk, and a Monte Carlo check in Python."
parent: risk-management
order: 40
level: intermediate
tags: [trading, risk-management, risk-of-ruin, monte-carlo, python]
updated: 2026-12-08
sources:
  - https://en.wikipedia.org/wiki/Risk_of_ruin
  - https://en.wikipedia.org/wiki/Gambler%27s_ruin
  - https://www.cmegroup.com/education/courses/trade-and-risk-management/the-2-percent-rule
  - https://www.sebi.gov.in/reports-and-statistics/research/jul-2025/study-analysing-profit-and-loss-of-individual-traders-dealing-in-equity-fando-segment_95328.html
  - https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1787233601328.pdf
---

## TL;DR

**Risk of ruin (RoR)** is the probability that losses push your account down to a level where you can no longer trade the plan, which in practice is usually a set drawdown (say −50%) rather than literally zero. It is driven by three numbers: **win rate**, **payoff ratio** and **risk per trade**, plus how you define "ruin". With a genuine edge, RoR is close to zero at 1% risk, noticeable at 2–5%, and coin-flip territory around 10%. Without an edge, ruin is only a matter of time at *any* size. And because real edges are uncertain and markets gap, the true number is always worse than the formula.

## Core idea

[[risk-management]] introduced risk of ruin and showed a quick simulation of drawdowns. This topic goes deeper: exact formulas, what makes ruin certain, and how sensitive the answer is to each input.

### Defining ruin

| Definition | Example | When to use |
| --- | --- | --- |
| **Literal ruin** | Account reaches ₹0 or $0 | Fixed-size bets, leveraged accounts that can be wiped out by margin calls |
| **Practical ruin** | Equity falls a set fraction below the starting value, e.g. −50% | Most traders: below this, you will quit, or the account is too small to trade the plan |
| **Operational ruin** | Equity drops below the margin needed for one futures lot, or a prop-firm limit (e.g. −10%) | Futures, options writers, funded-trader programmes |

If you risk a fixed *percentage* of current equity, your bets shrink as you lose and you never literally reach zero. That does not make you safe: an account that falls from ₹10 lakh to ₹50,000 is ruined for every practical purpose. So for **fixed fractional** sizing (see [[position-sizing]]) we always define ruin as hitting a floor.

### The three drivers

```mermaid
flowchart LR
    W["Win rate"] --> E["Edge per trade"]
    P["Payoff ratio (avg win / avg loss)"] --> E
    E --> G["Log growth per trade"]
    F["Risk per trade (%)"] --> G
    F --> N["Losses needed to hit the floor"]
    D["Ruin level (e.g. -50%)"] --> N
    G --> R["Risk of ruin"]
    N --> R
```

- **Win rate (W)** and **payoff ratio (R)** together set the **edge**, or **expectancy** in R-multiples: E = W × R − (1 − W). See [[risk-reward-and-expectancy]].
- **Risk per trade (f)** sets how many net losses it takes to reach the floor. At 1% risk, a 50% drawdown needs about 69 net losses; at 5% risk, about 13.5; at 10%, about 6.6.
- **Ruin level (D)**: a tighter floor (say −20%) is reached far more often than a −50% floor.

### The classic formula: gambler's ruin

The oldest result comes from gambling maths. You bet a fixed amount each time, win or lose the same amount (payoff 1:1) with win probability p > 0.5, and you have N betting units. The probability of *ever* losing all N units, if you keep playing forever, is:

```text
RoR = (q / p) ^ N        where q = 1 − p
```

With p = 0.55 and N = 20 units: (0.45 / 0.55)^20 = 0.818^20 ≈ **1.8%**. With only 10 units: 0.818^10 ≈ **13.4%**. Halving the number of units (doubling bet size) multiplied the risk of ruin by about 7. If p ≤ 0.5, RoR = 100%: no edge means eventual ruin is certain.

### Unequal payoffs and fixed-fractional risk

Traders rarely have 1:1 payoffs, and they usually risk a percentage of current equity. A useful generalisation works on the **logarithm of equity**, where percentage moves become fixed steps:

- A loss moves log-equity down by s = −ln(1 − f).
- A win moves it up by ln(1 + f × R), which is worth **a** = ln(1 + fR) ÷ s losses.
- The floor is n = −ln(1 − D) ÷ s losses below the start.

The probability of ever reaching the floor is then approximately **z^n**, where z is the smallest positive solution of:

```text
z = W × z^(a + 1) + (1 − W)
```

For a 1:1 payoff with fixed bets this reduces to the (q/p)^N formula. You do not need to solve it by hand; the Python below does it in a few lines, and a Monte Carlo simulation confirms it.

### Arithmetic edge is not enough

Ruin is certain, at any size, when the **expected log growth per trade** is zero or negative:

```text
g = W × ln(1 + f × R) + (1 − W) × ln(1 − f)
```

This can happen even with a positive expectancy. Take W = 0.35, R = 2 (expectancy +0.05R per trade, a thin edge):

| Risk per trade f | g per trade | Meaning |
| --- | --- | --- |
| 2% | +0.00060 | Grows slowly; ruin possible but not certain |
| 5% | +0.000018 | Essentially zero growth; ruin almost certain |
| 10% | −0.00467 | Shrinks on average; ruin certain eventually |

Betting too big turns a winning system into a losing one. This is the same mathematics behind the [[kelly-criterion]].

## Explained simply

Picture someone walking along a path with a cliff edge on the left. Each step is random: slightly more often to the right (your edge), sometimes to the left (losses). **Risk per trade** is the length of each step. **Starting capital** is how far from the edge you begin.

If your steps are tiny, you need a long, improbable run of left steps to reach the edge, and your slight rightward drift usually carries you to safety first. If your steps are huge, three or four unlucky steps and you are over. If the path has no rightward drift at all (no edge), you will eventually wander over the edge however small your steps; small steps only buy time.

And in real markets the path also has hidden potholes: overnight **gaps** that make one step much longer than you planned.

## Example

### Worked numbers: a ₹5 lakh account

**Case 1: fixed bets, 1:1 payoff.** You trade a system that wins 55% of the time and wins as much as it loses. Account ₹5,00,000, fixed risk ₹25,000 per trade (5% of the *starting* balance). You decide you will stop if you lose half, i.e. ₹2,50,000 = 10 units.

RoR = (0.45 / 0.55)^10 = 0.8182^10 ≈ **13.4%**. Roughly 1 trader in 7 with this genuinely profitable system hits the floor.

Cut the risk to ₹12,500 (20 units to the floor): RoR = 0.8182^20 ≈ **1.8%**.

**Case 2: Nifty futures lots.** Account ₹3,00,000; Nifty futures lot size 65 (from January 2026); typical stop 100 index points. Risk per lot = 100 × 65 = ₹6,500 = 2.2% of equity. Three lots = ₹19,500 = **6.5%** risk per trade. With a 55% win rate and 1:1 payoff, the formula below gives a RoR (to −50%) of about 24% at 6.5% risk, against about 0.4% at 2.2%. Lot sizes force big jumps in risk; small accounts often cannot trade even one lot of index futures safely.

**Case 3: a thin US edge.** A $25,000 account trading a strategy that wins 42% with 1.5R winners (expectancy +0.05R). At 2% risk the RoR to −50% is about **20%**; at 5% it is about **79%**. Thin edges need small risk.

### Python: ruin table and Monte Carlo check

```python
import numpy as np

def ror_formula(win_rate, payoff_r, risk, ruin_dd=0.5):
    """Probability that equity EVER falls ruin_dd below its starting value,
    risking a fixed fraction of current equity per trade (no time limit)."""
    p, q = win_rate, 1 - win_rate
    loss_step = -np.log(1 - risk)             # log-equity lost on a losing trade
    win_step = np.log1p(risk * payoff_r)      # log-equity gained on a winning trade
    a = win_step / loss_step                  # one win is worth `a` losses
    n = -np.log(1 - ruin_dd) / loss_step      # net losses needed to hit the floor
    if p * a <= q:                            # log-growth <= 0: ruin is certain eventually
        return 1.0
    z = 0.0
    for _ in range(5_000):                    # smallest root of z = p*z**(a+1) + q
        z = p * z ** (a + 1) + q
    return z ** n

def ror_monte_carlo(win_rate, payoff_r, risk, ruin_dd=0.5, n_trades=1_000, n_paths=20_000, seed=7):
    rng = np.random.default_rng(seed)
    wins = rng.random((n_paths, n_trades)) < win_rate
    log_ret = np.where(wins, np.log1p(risk * payoff_r), np.log1p(-risk))
    low = np.cumsum(log_ret, axis=1).min(axis=1)   # lowest log(equity / start) on each path
    return (low <= np.log(1 - ruin_dd)).mean()

profiles = [(0.55, 1.0), (0.45, 1.5), (0.40, 2.0), (0.35, 2.0)]
print("win  payoff  edge(R) |   1%     2%     5%    10%   <- risk per trade")
for p, R in profiles:
    row = [ror_formula(p, R, f) for f in (0.01, 0.02, 0.05, 0.10)]
    print(f"{p:.2f}  {R:>4.1f}   {p*R-(1-p):+.3f}  | " + " ".join(f"{x:6.1%}" for x in row))

print("\nCheck one cell by simulation (1,000 trades, 20,000 paths):")
print(f"0.45 / 1.5 at 5%: formula {ror_formula(0.45, 1.5, 0.05):.1%}, "
      f"Monte Carlo {ror_monte_carlo(0.45, 1.5, 0.05):.1%}")
```

Expected output (NumPy 2.x):

```text
win  payoff  edge(R) |   1%     2%     5%    10%   <- risk per trade
0.55   1.0   +0.100  |   0.0%   0.2%  12.4%  50.0%
0.45   1.5   +0.125  |   0.0%   0.6%  20.0%  62.9%
0.40   2.0   +0.200  |   0.0%   0.2%  12.9%  50.0%
0.35   2.0   +0.050  |   6.4%  35.4%  99.4% 100.0%

Check one cell by simulation (1,000 trades, 20,000 paths):
0.45 / 1.5 at 5%: formula 20.0%, Monte Carlo 19.1%
```

How to read the table (ruin = a 50% fall from the starting balance, unlimited time):

- "0.0%" means below 0.05%, not impossible.
- For the three healthy systems, 1–2% risk keeps RoR well under 1%; 5% risk gives roughly a 1-in-8 to 1-in-5 chance; 10% risk is close to a coin flip.
- The two 50.0% cells are not a coincidence: for those systems, 10% is exactly the full **Kelly** fraction, and a classic result says full Kelly has about a 50% chance of halving your money at some point. See [[kelly-criterion]].
- The thin-edge system (+0.05R) is fragile at every size above 1%.
- The Monte Carlo figure is slightly lower because it stops after 1,000 trades; the formula assumes you trade forever.

### Sensitivity: the inputs you don't know

Suppose your backtest says W = 0.45 and R = 1.5, but the true win rate could easily be a few points lower (with 100 trades, the standard error of a 45% win rate is about √(0.45 × 0.55 / 100) ≈ 5 points):

| True win rate | Edge (R) | RoR at 1% | RoR at 2% | RoR at 5% |
| --- | --- | --- | --- | --- |
| 45% | +0.125 | ~0% | 0.6% | 20% |
| 42% | +0.05 | 2.0% | 20% | 79% |
| 40% | 0 | 100% | 100% | 100% |

A 5-point error in win rate moves you from "safe" to "certain ruin". The defence is small risk per trade and continuous monitoring of live results against the backtest.

### Sensitivity: your definition of ruin

Same system (W = 0.45, R = 1.5), different floors:

| Ruin level | RoR at 1% risk | RoR at 2% risk |
| --- | --- | --- |
| −20% | 3.1% | 19.7% |
| −30% | 0.4% | 7.5% |
| −50% | ~0% | 0.6% |

If a −20% drawdown would make you abandon the system (or breach a prop-firm limit), then *that* is your ruin level, and 2% risk gives a 1-in-5 chance of hitting it.

## Pitfalls

- **Assuming independent trades.** The formulas treat each trade as a separate coin toss. Real trades are correlated (several positions in the same sector, or the same market regime for months), which makes losing streaks longer and RoR higher. See [[correlation-and-portfolio-risk]].
- **Assuming a loss is exactly 1R.** Gaps, slippage and limit-down days make some losses 2R, 3R or worse. One overnight gap through a stop on a leveraged position can do what the formula says takes ten losses. See [[stop-loss-placement]].
- **Plugging in backtest numbers as if they were true.** Overfitted backtests overstate W and R. RoR computed from an optimistic edge is optimistic.
- **Ignoring costs.** Brokerage, taxes (STT in India) and slippage reduce R and can turn a small positive edge into zero, which makes ruin certain.
- **Confusing finite and infinite horizons.** A simulation over 200 trades will show a lower RoR than a formula over unlimited trades. Use the horizon you actually plan to trade.
- **Thinking fixed fractional makes you ruin-proof.** You never hit zero, but you can hit −70%, which is ruin in all but name.
- **Forgetting the base rate.** SEBI's studies found that about 91% of individual F&O traders in India lost money in FY25, and about 88% in FY26. For most people the realistic starting assumption is "no proven edge", in which case the right risk is small and the right goal is learning cheaply.

> **Note:** Use RoR as a comparison tool ("2% risk is about ten times as dangerous as 1% for my system"), not as a precise probability. The inputs are too uncertain for the exact figure to mean much.

## Revision questions

<details>
<summary>Define risk of ruin, and explain why traders using fixed fractional sizing define ruin as a drawdown level rather than zero.</summary>

Risk of ruin is the probability that losses push the account to a level where you cannot continue the plan. With fixed fractional sizing each bet is a percentage of current equity, so the account never literally reaches zero, but it can fall so far (say −50% or −70%) that trading on is impossible or pointless. So ruin is defined as hitting that floor.

</details>

<details>
<summary>Using the gambler's-ruin formula, what is the risk of ruin for p = 0.55, 1:1 payoff, and 10 betting units? What happens if you double the bet size?</summary>

RoR = (0.45/0.55)^10 ≈ 0.818^10 ≈ 13.4%. Doubling the bet halves the number of units to 5, giving 0.818^5 ≈ 36.7%. Bet size has a dramatic, non-linear effect.

</details>

<details>
<summary>How can a strategy with positive expectancy still face certain ruin?</summary>

If the risk per trade is so large that the expected log growth, W × ln(1 + fR) + (1 − W) × ln(1 − f), is zero or negative, the account shrinks on a compounded basis even though the average trade makes money. For example, W = 0.35 and R = 2 has expectancy +0.05R but negative log growth at 10% risk.

</details>

<details>
<summary>Name three real-world factors that make actual risk of ruin higher than the formula suggests.</summary>

Correlated trades and regime changes (longer losing streaks than independent coin tosses), losses larger than 1R from gaps and slippage, and over-estimated edge from backtests or small samples. Trading costs that shrink the payoff also raise it.

</details>

<details>
<summary>Your system wins 45% with 1.5R winners. Roughly what is the risk of a 50% drawdown at 1%, 2%, 5% and 10% risk per trade?</summary>

From the fixed-fractional formula: about 0% at 1%, about 0.6% at 2%, about 20% at 5% and about 63% at 10%. Those figures assume the edge is known exactly and trades are independent, so reality is worse.

</details>

## Related

- [[risk-management]]
- [[position-sizing]]
- [[kelly-criterion]]
- [[drawdown-management]]
- [[risk-reward-and-expectancy]]
- [[data-science/numpy-arrays]]
