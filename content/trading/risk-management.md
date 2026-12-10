---
title: "Risk management"
summary: "Why controlling losses is the core trading skill: risk per trade (the 1–2% rule), risk of ruin, correlation between positions, daily and weekly loss limits, and why preserving capital comes before making profits."
parent: null
order: 60
level: beginner
tags: [trading, risk-management, money-management]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/trade-and-risk-management/the-2-percent-rule
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
  - https://en.wikipedia.org/wiki/Risk_of_ruin
  - https://www.sebi.gov.in/media-and-notifications/press-releases/sep-2024/updated-sebi-study-reveals-93-of-individual-traders-incurred-losses-in-equity-fando-between-fy22-and-fy24-aggregate-losses-exceed-1-8-lakh-crores-over-three-years_86906.html
  - https://www.sebi.gov.in/reports-and-statistics/research/jul-2024/study-analysis-of-intraday-trading-by-individuals-in-equity-cash-segment_84946.html
---

## TL;DR

You cannot control whether the next trade wins, but you can control how much it costs you if it loses. **Risk management** is the set of rules that caps that cost: risk a small, fixed fraction of your account on each trade (commonly 0.5–2%), limit how much you can lose in a day or week, avoid stacking several bets on the same idea, and never let a single mistake knock you out of the game. A mediocre strategy with tight risk control survives long enough to learn; a good strategy with loose risk control usually blows up.

## Explained simply

### The problem, before any jargon

Nobody can know whether the next trade will win. Even a strategy that makes money over hundreds of trades will have runs of five, eight or ten losers in a row. That is not bad luck you can avoid; it is how chance works.

So the real danger is not one losing trade. It is losing so much during an unlucky stretch that you cannot continue, either because the money is gone or because you panic and abandon the plan. Losses also hurt more than they look: if your account falls by half, you need to *double* what is left just to get back to where you started.

**Risk management** is the set of rules that decides, before any trade, how much you are allowed to lose: on one trade, in one day, on one idea, and in total. You cannot control wins. You can control the size of the damage.

### The picture to keep in your head

Think of your account as a **fuel tank on a long desert drive** with no petrol pumps. Each trade is a stretch of road where you might find fuel (a profit) or burn some (a loss).

- **Capital** (or **equity**) is the fuel in the tank right now.
- **Risk per trade** is the most fuel one stretch may burn. You fix it in advance with a **stop-loss**: a price at which you get out of a losing trade, no arguing. The amount at stake if the stop is hit is called **1R** ("one unit of risk"). A trade that hits its stop is a **-1R** loss; one that makes twice the risk is **+2R**.
- The **1-2% rule** says one stretch may burn at most 1-2% of the fuel *currently* in the tank. Because it is a percentage of what is left, your bets shrink automatically after losses and grow after wins.
- **Drawdown** is how far the tank has dropped from its fullest point. A 50% drawdown means ₹10 lakh became ₹5 lakh.
- A **max daily loss** is the rule "if I've burned 3% today, I park and sleep". Tired, frustrated drivers make worse turns.
- **Correlation** is how much two positions move together. Five cars in a convoy on the same road all run dry together if that road is bad. Five trades in five similar bank stocks are really one big bet.
- **Portfolio heat** is the total risk of all open trades added up.
- **Risk of ruin** is the chance of being stranded: the account falling so far (often defined as a 50% drawdown) that you cannot carry on.

### Step by step: a bad day at 1% versus 10%

You have **₹5,00,000** and a strategy that wins 45% of the time, with winners averaging 1.5 times the size of losers. Your rules: risk 1% of current equity per trade, and stop for the day after three losses in a row or a 3% loss.

**First, turning 1% into a trade.** 1% of ₹5,00,000 is ₹5,000. You want to buy a stock at ₹1,000 with a stop at ₹980, so each share risks ₹20. Quantity = 5,000 / 20 = **250 shares**. The position is worth ₹2,50,000, half the account, yet the risk is still 1%, because the stop limits the loss. Risk is not the same thing as position size.

**Now the day goes badly.**

| Trade | Equity before | 1% risk (1R) | Result | Equity after |
| --- | --- | --- | --- | --- |
| 1 | ₹5,00,000 | ₹5,000 | loss, -1R | ₹4,95,000 |
| 2 | ₹4,95,000 | ₹4,950 | loss, -1R | ₹4,90,050 |
| 3 | ₹4,90,050 | ₹4,900.50 | loss, -1R | ₹4,85,149.50 |

1. Each loss is slightly smaller than the last, because 1% of a smaller tank is less fuel.
2. After three losers you are down 2.97%. That hits both the three-in-a-row rule and, almost, the 3% daily limit. You stop for the day.
3. Next day, a winner at +1.5R: 1% of ₹4,85,149.50 is ₹4,851.49, times 1.5 is ₹7,277.24. Equity rises to ₹4,92,426.74. Most of the bad day is already repaired.

**The same three losses at 10% risk:** ₹5,00,000 becomes ₹4,50,000, then ₹4,05,000, then ₹3,64,500. The same +1.5R winner (+15%) only brings you back to ₹4,19,175. You are still 16% down, and a few more normal bad days would leave you needing a huge gain to recover.

Over a longer streak the gap widens: ten losses in a row cost about 9.6% at 1% risk, but about 65% at 10% risk. A streak of ten is quite likely somewhere in a few hundred trades at a 45% win rate.

### Why big bets ruin even a good strategy

The strategy above has a small positive edge: on average each trade earns 0.45 × 1.5 - 0.55 × 1 = **+0.125R**. You might think a bigger bet simply earns more. A simulation of 10,000 possible 200-trade sequences in this topic shows otherwise: at 1% risk the typical worst drawdown is about 12%; at 10% it is about 78%; at 20% risk the same profitable strategy *loses money* in the typical case. Betting too big turns a winning edge into a losing account, and in real life you do not even know for sure that you have an edge.

### One idea, many tickets

Five trades risking 1% each look like 5% total. But if all five are Indian private banks, one piece of bad banking news can hit every stop on the same day, so it is really one bet of nearly 5%. Correlations also rise in crashes, when many unrelated-looking assets fall together. That is why traders cap **heat** (for example 5-6% open risk in total) and risk per theme (for example 2% on banks combined).

### What a stop cannot protect you from

A stop-loss assumes you can get out near your price. Sometimes you cannot: prices can **gap** past your stop overnight or on results day, **leverage** (borrowed money, as in futures and options) makes small moves cause large losses, a thin market may have nobody to sell to, and platforms or brokers can fail. Your real loss can be larger than 1R, which is another reason to keep 1R small.

### How you will use this

- Decide your risk per trade (0.5-2% of current equity) before you ever look at a setup.
- Size every position from the stop: quantity = rupees at risk / (entry - stop).
- Set a daily, weekly and consecutive-loss limit, and actually stop when one is hit.
- Add up open risk before a new trade; treat similar stocks as one bet.
- Expect losing streaks and judge the plan over many trades, not one.
- Remember the evidence: SEBI found 93% of individual futures and options traders lost money between FY22 and FY24. Risk rules will not make a losing approach profitable, but they keep the learning phase from becoming a disaster.

## Core idea

### Why risk is the core skill

Every strategy has losing streaks. The question is not "will I lose?" but "how badly can I lose before the edge (if there is one) shows up?". Two numbers explain why beginners get wiped out:

- **Drawdown** is the fall from an account's peak value to a later low, usually in percent. A 50% drawdown means ₹10 lakh became ₹5 lakh.
- **Recovery is asymmetric.** After losing a fraction L, you need a gain of L / (1 − L) to get back to where you started. Losing 50% needs +100%. See [[risk-reward-and-expectancy]] for the full table.

So big losses are not just bigger; they are disproportionately harder to repair. That is why professionals obsess over the downside first.

The evidence on retail traders is sobering. A **SEBI** study (September 2024) found that 93% of more than 1 crore individual traders in Indian equity futures and options lost money between FY22 and FY24, with aggregate losses above ₹1.8 lakh crore; an earlier SEBI study (July 2024) found about 7 in 10 individual intraday traders in the equity cash segment lost money in FY23. Good risk management does not turn a losing approach into a winning one, but it does stop a learning phase from becoming a financial disaster.

### Key terms

| Term | Meaning |
| --- | --- |
| **Capital (equity)** | The money in your trading account right now, including open profits and losses |
| **Risk per trade** | The amount you lose if the trade hits its stop: (entry − stop) × quantity, plus costs |
| **Stop-loss** | A pre-decided exit price that limits a losing trade. See [[stop-loss-placement]] |
| **1R** | Shorthand for "the amount risked on one trade". A trade that loses its full risk is −1R |
| **Fixed fractional risk** | Risking the same *percentage* of current equity on each trade (e.g. 1%) |
| **Max daily loss** | A hard limit (e.g. 3% of equity) after which you stop trading for the day |
| **Risk of ruin** | The probability that losses shrink your account to a level where you cannot continue (often defined as a 50% drawdown or a set floor, not literally zero) |
| **Correlation** | How closely two positions move together. +1 means in lockstep, 0 means unrelated, −1 means opposite |
| **Portfolio heat** | The total risk of all open positions added up (e.g. 4 trades × 1% = 4% heat) |

### The 1–2% rule

The **1–2% rule** (CME Group's education site calls it "the 2% rule") says: never risk more than 1–2% of current account equity on any single trade. It is a rule of thumb, not a law of nature, but it has a clear logic:

- Ten losses in a row at 1% risk leave you about 9.6% down. At 10% risk the same streak leaves you about 65% down.
- Because you risk a percentage of *current* equity, your bet shrinks automatically as you lose and grows as you win. This is called **anti-martingale** behaviour and it is what keeps risk of ruin low.

| Risk per trade | After 5 losses in a row | After 10 in a row | After 20 in a row |
| --- | --- | --- | --- |
| 1% | −4.9% | −9.6% | −18.2% |
| 2% | −9.6% | −18.3% | −33.2% |
| 5% | −22.6% | −40.1% | −64.2% |
| 10% | −41.0% | −65.1% | −87.8% |

(Each row is 1 − (1 − r)ⁿ. With a 45% win rate, a streak of 10 losses somewhere in a few hundred trades is quite likely.)

Note the rule is about **risk**, not **position size**. Risking 1% does not mean buying only 1% worth of stock; it means sizing the position so that hitting the stop costs 1%. How to convert risk into a quantity is the topic of [[position-sizing]].

### Risk of ruin

**Risk of ruin** depends on three things: your **win rate**, your **payoff** (average win compared with average loss), and the **fraction risked per trade**. Even a genuinely profitable system has a meaningful chance of a ruinous drawdown if each bet is large. The classic formulas (from gambling maths) assume fixed bets and known probabilities; real markets have neither, so traders estimate risk of ruin with **Monte Carlo simulation**: shuffle or randomly generate many possible sequences of trades and count how often the account falls below a floor. The Example section does exactly this.

### Correlation: one idea, many tickets

Five open trades at 1% each look like 5% total risk. But if they are five Indian private banks, or five US mega-cap tech stocks, they will tend to fall together on the same bad news. Effectively you have one big bet of nearly 5%. Rules of thumb:

- Cap **portfolio heat** (total open risk), e.g. at 5–6% of equity.
- Cap risk per **theme** or sector, e.g. no more than 2% on banks combined.
- Remember that correlations rise in crashes: assets that looked unrelated often fall together when everyone sells at once.

### Loss limits: circuit breakers for yourself

Exchanges have circuit breakers; you should too.

- **Max daily loss**: e.g. stop for the day at −3% of equity.
- **Max weekly or monthly loss**: e.g. at −6% for the week or −10% for the month, stop and review (or drop to paper trading).
- **Max consecutive losses**: e.g. three in a row, take a break. This guards against tilt, see [[trading-psychology]].

These limits exist because decision quality drops after losses, and because a bad day caused by a broken platform or a news shock should not become a bad month.

### The layers of risk control

```mermaid
flowchart TD
  A["Account capital"] --> B["Max drawdown rule (e.g. stop at -20%)"]
  B --> C["Weekly and daily loss limits"]
  C --> D["Portfolio heat and correlation caps"]
  D --> E["Risk per trade (0.5% to 2%)"]
  E --> F["Stop-loss and position size"]
  F --> G["Single trade"]
```

Each layer protects the one above it. A single trade can only lose its 1R; a bad day can only lose its daily limit; a bad month triggers a full review before the account is in real danger.

### Other risks that are not on the chart

- **Gap risk**: prices can open far beyond your stop (overnight news, earnings, weekend). Your real loss can exceed 1R.
- **Leverage risk**: futures, options, forex and crypto derivatives let small price moves cause large losses. See [[margin-and-leverage]].
- **Liquidity risk**: in thin markets you may not get out near your price.
- **Operational risk**: wrong quantity typed, internet outage, broker downtime, an algo bug.
- **Counterparty risk**: the broker or exchange itself fails (more relevant in crypto).

## Example

### Worked numbers: same strategy, different risk

Suppose you have ₹5,00,000 and a strategy that wins 45% of the time, with winners averaging 1.5 times the size of losers. Its **expectancy** is 0.45 × 1.5 − 0.55 × 1 = +0.125R per trade, which is a small positive edge (see [[risk-reward-and-expectancy]]).

- At 1% risk, 1R = ₹5,000. A run of 8 losers costs about 1 − 0.99⁸ ≈ 7.7%, so about ₹38,600. Annoying, survivable.
- At 10% risk, 1R = ₹50,000. The same 8 losers cost about 1 − 0.90⁸ ≈ 57%, so about ₹2,85,000. You now need about +132% just to get back to ₹5 lakh.

Same edge, same trades, completely different outcome.

### Monte Carlo: risk per trade vs drawdown

This simulates 10,000 possible sequences of 200 trades for the strategy above and compares risk levels.

```python
import numpy as np

def simulate(risk_pct, win_rate=0.45, reward_r=1.5, n_trades=200, n_paths=10_000, seed=42):
    rng = np.random.default_rng(seed)
    wins = rng.random((n_paths, n_trades)) < win_rate          # True = winning trade
    # each trade multiplies equity by (1 + risk*R) on a win or (1 - risk) on a loss
    factors = np.where(wins, 1 + risk_pct * reward_r, 1 - risk_pct)
    equity = np.cumprod(factors, axis=1)                       # equity curve, starting at 1.0
    peak = np.maximum.accumulate(equity, axis=1)
    max_dd = (1 - equity / peak).max(axis=1)                   # worst peak-to-trough drop per path
    return np.median(equity[:, -1]), (max_dd >= 0.5).mean(), np.median(max_dd)

for r in [0.01, 0.02, 0.05, 0.10, 0.20]:
    med_final, p_dd50, med_dd = simulate(r)
    print(f"risk {r:>4.0%}: median final x{med_final:5.2f} | median max DD {med_dd:5.1%} | P(DD >= 50%) {p_dd50:6.1%}")
```

Expected output (NumPy 2.x, seed 42):

```text
risk   1%: median final x 1.26 | median max DD 11.6% | P(DD >= 50%)   0.0%
risk   2%: median final x 1.55 | median max DD 22.4% | P(DD >= 50%)   0.4%
risk   5%: median final x 2.38 | median max DD 49.1% | P(DD >= 50%)  47.8%
risk  10%: median final x 2.69 | median max DD 78.2% | P(DD >= 50%)  98.9%
risk  20%: median final x 0.39 | median max DD 98.3% | P(DD >= 50%) 100.0%
```

How to read it:

- From 1% to 10%, the *median* ending balance rises, but the typical worst drawdown goes from about 12% to about 78%. Almost nobody sticks with a strategy through a 78% drawdown, and many brokers would margin-call a leveraged account long before.
- At 20% risk the same *profitable* strategy loses money in the median case. Betting too big destroys a real edge (this is the **Kelly** idea, covered in [[position-sizing]]).
- And this is the friendly case: the simulation *knows* the edge is +0.125R. In real life your edge is uncertain and may be zero, so the safe end of the table is where beginners belong.

### Correlation check in a portfolio

You hold three long trades, each risking 1% of a $50,000 account ($500 each): two US semiconductor stocks and one S&P 500 index ETF. Their daily returns have been highly correlated (say around 0.8). On paper total heat is $1,500 (3%). In a sharp tech sell-off all three can hit their stops on the same day, so treat this as close to a single 3% bet on "US tech goes up". If your rule is "max 2% per theme", you would size each of them down, for example to about 0.67% risk ($333) each.

## Pitfalls

- **Confusing position size with risk.** "I only put 10% of my account in this stock" says nothing about risk. A 10% position with a 5% stop risks 0.5% of the account; a 10% position with no stop can lose all 10%. Always compute (entry − stop) × quantity.
- **Moving the stop further away to "give it room".** This silently increases risk beyond what you planned. If the trade needs a wider stop, cut the quantity so the money at risk stays the same.
- **Ignoring gaps and leverage.** A stop is not a guarantee. Overnight gaps and fast markets can fill you far beyond it, and leveraged products can lose more than the margin you posted. Size with some slack, and avoid holding big leveraged positions through known events like earnings or policy announcements.
- **Raising risk after losses to "win it back".** This is the martingale instinct and it is how accounts die. Risk should shrink in drawdowns, not grow.
- **Counting five correlated trades as five independent bets.** Group positions by theme and cap the total.
- **No daily stop.** Without a pre-set limit, one emotional afternoon can undo months. Decide limits before the session, write them in your plan, and if possible enforce them with broker tools.

> **Note:** Risk rules only work if you follow them on the day you least want to. Write them down in a trading plan and track compliance in your [[trading-journal]].

## Revision questions

<details>
<summary>What does the "1–2% rule" actually limit, and why is it about risk rather than position size?</summary>

It limits the amount you lose if the trade hits its stop to 1–2% of current equity. Position size is then chosen to fit that risk: quantity = (equity × risk %) ÷ (entry − stop). A large position with a tight stop and a small position with a wide stop can carry the same risk.

</details>

<details>
<summary>Why does a 50% loss require a 100% gain to recover?</summary>

After a 50% loss, ₹10 lakh becomes ₹5 lakh. Getting back to ₹10 lakh means gaining ₹5 lakh on ₹5 lakh, which is +100%. In general, a loss of L needs a gain of L ÷ (1 − L), which grows very fast as L gets large.

</details>

<details>
<summary>What is risk of ruin and what three inputs drive it?</summary>

It is the probability that a run of losses shrinks the account below a level where you can no longer trade (or a set drawdown floor). It depends on win rate, payoff ratio (average win vs average loss) and the fraction of capital risked per trade. Traders usually estimate it with Monte Carlo simulation.

</details>

<details>
<summary>You have four open trades risking 1% each, all in Indian PSU bank stocks. What is your real risk?</summary>

Close to a single 4% bet, because the positions are highly correlated and likely to hit their stops together on sector news. Cap risk per theme (e.g. 2% total) and size each position down accordingly.

</details>

<details>
<summary>Why have a maximum daily loss, if each trade already has a stop?</summary>

Several stopped-out trades can add up, and decision quality falls after losses (tilt, revenge trading). A daily limit stops a bad day becoming a disaster and forces a cool-down. It also caps damage from operational problems like platform outages.

</details>

## Related

- [[position-sizing]]
- [[stop-loss-placement]]
- [[risk-reward-and-expectancy]]
- [[margin-and-leverage]]
- [[trading-psychology]]
- [[trading-journal]]
