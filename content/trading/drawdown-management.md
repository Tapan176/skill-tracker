---
title: "Drawdown management"
summary: "Measuring and controlling peak-to-trough losses: depth, duration and recovery time, how long losing streaks really get, what drawdown to expect from your risk level, circuit breakers (daily and weekly limits, size cuts after a set drawdown), equity curve trading, and a Python drawdown calculator."
parent: risk-management
order: 50
level: intermediate
tags: [trading, risk-management, drawdown, python]
updated: 2026-12-09
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/maximum-drawdown
  - https://en.wikipedia.org/wiki/Drawdown_(economics)
  - https://www.cmegroup.com/education/courses/trade-and-risk-management/the-2-percent-rule
  - https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1787233601328.pdf
---

## TL;DR

A **drawdown** is how far your account is below its previous peak. Every strategy has them; the questions are how deep, how long, and what you do while in one. Plan for drawdowns *before* they happen: know the losing streaks and depths your risk level implies (they are bigger than most people guess), set **circuit breakers** such as a daily loss limit and a rule that cuts your size after a set drawdown, and decide in advance at what depth you stop and review. Cutting size protects capital but slows recovery, so the rules must be written down, not improvised mid-slump.

## Explained simply

### The problem, before any jargon

Every trading strategy, even a profitable one, goes through stretches where the account shrinks for weeks or months. That is not a sign something is broken; it is how a game of probabilities feels from the inside. The danger is what people do during those stretches. They double their size to "win it back", abandon a sound method right before it recovers, or keep trading a method that really has stopped working because they cannot tell the difference.

Drawdown management is deciding, while you are calm, three things: how bad a normal bad patch can get, what you will do at each level of pain, and at what point you stop and ask whether the strategy is broken. Then you follow those written rules instead of deciding in the moment.

### The picture to keep in your head

Think of a mountain hike measured by an altimeter.

- The highest altitude you have reached so far is your **high-water mark** (or **peak**). In trading it is the highest your account balance (**equity**) has ever been.
- Any time you are below that highest point, you are in a **drawdown**: how far below the peak you are, as a percentage. It is zero when you stand on a new high and negative below it. Formula: equity divided by peak, minus 1.
- The lowest point of one descent is its **depth** (for example −15%). The time from leaving the peak until you finally climb above it again is the **duration**, also called time **underwater**.
- A run of consecutive losing trades is a **losing streak**. It is related but not the same thing: a few small wins in between can break a streak while the drawdown keeps getting deeper.
- Experienced mountaineers set **turnaround rules** at base camp: "if we are not at the ridge by 1 p.m., we go down, no matter how close the summit looks". Traders do the same with **circuit breakers**: pre-set rules that shrink or stop trading when losses reach a set level. A **daily loss limit** ("stop for the day after −2%") is the shortest of these.

The analogy breaks in one useful way: on a mountain, going down 50% of your height means climbing back 50%. In money, a 50% loss needs a 100% gain to get back, because you are growing a smaller base. That asymmetry is why depth matters so much.

### Step by step: nine trades on a ₹10,00,000 account

The trader risks 1% of current equity per trade. A loss costs that 1%; a win earns 1.5 times the risk (a **1.5R** win, where R means "the amount risked").

| Trade | Result | Risk (₹) | Equity after (₹) | Peak (₹) | Drawdown |
| --- | --- | --- | --- | --- | --- |
| 1 | Win | 10,000 | 10,15,000 | 10,15,000 | 0.0% |
| 2 | Loss | 10,150 | 10,04,850 | 10,15,000 | −1.0% |
| 3 | Loss | 10,048 | 9,94,802 | 10,15,000 | −2.0% |
| 4 | Loss | 9,948 | 9,84,853 | 10,15,000 | −3.0% |
| 5 | Loss | 9,849 | 9,75,005 | 10,15,000 | −3.9% |
| 6 | Loss | 9,750 | 9,65,255 | 10,15,000 | −4.9% |
| 7 | Loss | 9,653 | 9,55,602 | 10,15,000 | −5.9% |
| 8 | Win | 9,556 | 9,69,936 | 10,15,000 | −4.4% |
| 9 | Win | 9,699 | 9,84,485 | 10,15,000 | −3.0% |

To reproduce a row: risk = 1% of the previous equity; subtract it for a loss or add 1.5 times it for a win; the peak only changes when equity makes a new high; drawdown = equity ÷ peak − 1.

What to notice:

1. After trade 1, the peak moves up to ₹10,15,000. Every later drawdown is measured from there, not from the starting ₹10,00,000.
2. Six losses in a row cost about 5.9%. Each loss is slightly smaller than the last because 1% of a shrinking account is a smaller amount. That built-in shrinking is called **fixed fractional** sizing.
3. Two wins later the account is still 3% underwater. Drawdowns end slowly.

### Bad patches are bigger than you expect

People badly underestimate how long losing streaks get. For a strategy that loses 55% of its trades, the chance of seeing at least 8 losses in a row somewhere in 200 trades is about 53%, a coin flip. At 1% risk, 8 straight losses cost about 7.7%. Simulations of a modest winning strategy (45% win rate, 1.5R winners) over a year of 250 trades show a typical worst drawdown of about 12.7% at 1% risk, with a 1-in-10 chance of about 20%. Double the risk and the drawdowns roughly double too.

So a backtest's single worst drawdown is just one roll of the dice. Plan for worse when trading live.

### Why cutting size is a trade-off

A **drawdown ladder** says: at −10% from the peak, halve your risk; at −15%, halve it again; at −20%, stop live trading and review. Smaller bets mean each further loss hurts less, which buys time to work out what is going on. The cost is that recovery also slows down: with smaller bets, wins add less. For the example strategy, climbing out of a 10% hole at 1% risk takes about 90 trades on average, and nearly twice as long at 0.5% risk.

Two details make a ladder work. Return to full size at a *better* level than the one that triggered the cut (cut at −10%, restore at −5%), so you do not flip back and forth around one line. And decide the levels before you need them.

### Is it bad luck, or is the edge gone?

Ask these in order:

- Is the current depth within the range your simulations or record say is normal (say, the 90th to 95th percentile)?
- Are you actually following your rules? Losses from rule-breaking are a discipline problem, not a strategy problem.
- Has the market itself changed (volatility, regulations, contract sizes)?

If the depth passes the level you wrote down as "this should almost never happen", treat the edge as possibly gone and stop.

### How you will use this

- Compute your high-water mark and current drawdown after every trading day or week.
- Write a daily loss limit, a weekly limit and a drawdown ladder into your trading plan, with exact numbers.
- Before going live, simulate your win rate and payoff to see what a bad year looks like, and ask honestly whether you could sit through it.
- When a slump hits, reach for the written plan, not your feelings about the last three trades.

## Core idea

[[risk-reward-and-expectancy]] showed that a loss needs a bigger gain to recover (−50% needs +100%), and [[performance-metrics]] showed how to compute **maximum drawdown**. This topic is about *managing* drawdowns: expecting them, limiting them and behaving well inside them.

### Vocabulary

| Term | Meaning |
| --- | --- |
| **High-water mark (peak)** | The highest equity reached so far |
| **Drawdown (DD)** | Equity ÷ high-water mark − 1. Zero at a new high, negative below it |
| **Depth** | The lowest drawdown value in one spell, e.g. −15% |
| **Duration** | Time from the peak until equity makes a new high again (also called time underwater) |
| **Recovery time** | Time from the trough back to the old peak |
| **Underwater curve** | A chart of the drawdown series: shows how often and how long you were below a peak |
| **Losing streak** | Consecutive losing trades. Not the same as a drawdown: small wins between losses can deepen a drawdown without breaking the "streak" count |

```chart
type: line
title: Equity curve and its drawdowns
caption: Top - account equity. Bottom - the "underwater" curve, how far equity sits below its previous peak. The deepest point is the maximum drawdown; the flat-to-new-high stretch is the recovery time.
height: 170
series:
  - name: Equity
    path: [[0,100],[20,118],[35,104],[55,126],[72,109],[99,142]]
    bars: 100
    noise: 0.04
    seed: 5
```

```chart
type: line
height: 130
series:
  - name: Drawdown %
    path: [[0,100],[20,118],[35,104],[55,126],[72,109],[99,142]]
    bars: 100
    noise: 0.04
    seed: 5
    drawdown: true
    fill: true
    kind: bear
```


### How long do losing streaks get?

Losing streaks are much longer than intuition suggests. For a strategy that loses 55% of trades, the probability of at least one streak of k or more losses within 200 trades is:

| Streak length k | P(at least one streak ≥ k in 200 trades) |
| --- | --- |
| 5 | 99.4% |
| 8 | 53.0% |
| 10 | 19.9% |
| 12 | 6.4% |

A handy rule of thumb: the longest losing streak in n trades is roughly log(n × W) ÷ log(1 ÷ L), where W is the win rate and L the loss rate. For n = 200, W = 0.45, L = 0.55: ln(90) ÷ ln(1.818) ≈ 4.50 ÷ 0.598 ≈ **7.5** losses in a row. If you would panic after six straight losses, your plan is not ready for this strategy.

At 1% risk, 8 losses in a row cost 1 − 0.99⁸ ≈ 7.7%; 12 cost about 11.4%. At 2% risk, 12 losses cost about 21.5%.

### How deep will drawdowns get?

Simulating a strategy with a 45% win rate and 1.5R winners (expectancy +0.125R) over 250 trades (roughly a year for an active swing trader), the distribution of the *maximum* drawdown is:

| Risk per trade | Median max DD | 90th percentile | 99th percentile |
| --- | --- | --- | --- |
| 1% | 12.7% | 19.7% | 28.1% |
| 2% | 24.2% | 36.3% | 49.2% |

Lessons:

- Even a profitable system at 1% risk has a 1-in-10 chance of a ~20% drawdown in a year.
- Doubling risk roughly doubles drawdown depth.
- Your backtest's maximum drawdown is **one sample** from this distribution, usually from the lucky side because backtests are tuned. A common rule of thumb is to plan for a live worst case of 1.5 to 2 times the backtest's.

### Recovery takes time, not just percentage

Recovery is measured in trades, and it depends on growth per trade. For the system above, expected log growth per trade is about 0.0012 at 1% risk. Recovering from a 10% drawdown needs ln(1 ÷ 0.9) ÷ 0.0012 ≈ **90 trades** on average; from 20%, about **190 trades**. At 0.5% risk the same 10% hole takes about 174 trades. That is the trade-off behind every size-reduction rule.

### Circuit breakers

A **circuit breaker** is a pre-set rule that stops or shrinks trading when losses reach a level. Like exchange circuit breakers, it is there to break a feedback loop: losses lead to stress, stress leads to bad decisions, bad decisions lead to more losses (see [[trading-psychology]]).

| Breaker | Typical setting (examples, not advice) | Purpose |
| --- | --- | --- |
| **Daily loss limit** | Stop after −2% to −3% of equity, or 3 losing trades | Prevents tilt and revenge trading |
| **Weekly loss limit** | Stop after −5% to −6% for the week | Contains a bad regime or a bad mood |
| **Size cut on drawdown** | At −10% from peak, halve risk per trade | Slows the bleeding while you find out if the edge has gone |
| **Hard stop on drawdown** | At −20% from peak, stop live trading; review; paper trade | Keeps a broken strategy from becoming ruin |
| **Max open risk (heat)** | Total risk of open positions ≤ 5–6% | Stops correlated positions from creating a sudden large drawdown |

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal: Normal risk 1%
    Reduced: Reduced risk 0.5%
    Minimal: Minimal risk 0.25%
    Review: Stop live trading and review
    Normal --> Reduced: DD reaches 10%
    Reduced --> Minimal: DD reaches 15%
    Minimal --> Review: DD reaches 20%
    Reduced --> Normal: DD back under 5%
    Minimal --> Reduced: DD back under 10%
    Review --> Normal: Review passed and paper results OK
```

Two design choices matter:

- **Hysteresis**: return to normal size at a *better* level than the one that triggered the cut (e.g. cut at −10%, restore at −5%), otherwise you flip back and forth around the threshold.
- **Fixed fractional already cuts size automatically**: risking 1% of *current* equity means a 10% drawdown already shrinks your rupee risk by 10%. A drawdown ladder adds a second, stronger brake on top.

### Equity curve trading

**Equity curve trading** applies a trend filter to your own results: for example, trade live only when your equity curve is above its 20-trade moving average, and paper trade when it is below.

- **When it can help**: if results come in streaks for a reason (the strategy works in some market regimes and not others), a filter may skip some of the bad regime.
- **When it cannot help**: if trades are independent, past results tell you nothing about the next trade, so skipping trades just removes good and bad ones alike, lowers total profit, and delays the recovery.
- **What to do**: test it like any other rule in a backtest ([[backtesting]]). Many traders find it mainly reduces exposure; its real value is as a forced pause during deep drawdowns.

### Is the edge gone, or is this normal?

The hardest question in a drawdown. Compare live results to what the backtest or past record predicts:

- Is the current depth within, say, the 90th–95th percentile of simulated drawdowns?
- Is the losing streak within the expected range?
- Are you following the rules? A drawdown caused by rule-breaking is a discipline problem, not a strategy problem ([[trade-review]]).
- Has the market changed (volatility regime, rule changes such as SEBI's 2024 index derivative changes, lot size revisions)?

If depth goes beyond your pre-set "this should almost never happen" level, assume the edge may be gone and stop.

## Example

### Worked numbers: a drawdown ladder in rupees

Account peak: ₹10,00,000. Rules: risk 1% normally; at −10% from peak, risk 0.5%; at −15%, risk 0.25%; at −20%, stop.

1. A bad run takes equity to ₹9,00,000 (−10%). Risk per trade drops from 1% of ₹9,00,000 = ₹9,000 to 0.5% = **₹4,500**.
2. It keeps falling to ₹8,50,000 (−15%). Risk is now 0.25% of ₹8,50,000 = **₹2,125**. Each loss now costs a fraction of what it did at the peak (₹10,000).
3. To fall from −15% to −20% (₹8,00,000) at 0.25% risk needs about ln(0.80 ÷ 0.85) ÷ ln(0.9975) ≈ **24** net losses. Without the ladder, at 1% risk, it would take about 6.
4. Recovery: the system's edge comes back and equity climbs to ₹9,50,000 (−5%). Risk is restored to 1% = ₹9,500.

The same ladder in dollars for a $50,000 account: normal risk $500; at $45,000, $225; at $42,500, about $106.

### Python: drawdown table and losing-streak probabilities

```python
import numpy as np
import pandas as pd

# 1) Drawdown table from an equity series (hypothetical month-end equity, Rs lakh)
equity = pd.Series([10.0, 10.6, 11.2, 10.4, 9.5, 9.9, 10.8, 11.5, 11.0, 12.1],
                   index=pd.period_range("2026-01", periods=10, freq="M"))
peak = equity.cummax()                       # running high-water mark
dd = equity / peak - 1                       # 0 at a new high, negative below it
underwater = dd < 0
# label each underwater spell, then measure its depth and length
spell = (underwater != underwater.shift()).cumsum()[underwater]
spells = dd[underwater].groupby(spell).agg(["min", "size"])
print(pd.DataFrame({"equity": equity, "peak": peak, "dd_%": (dd * 100).round(1)}))
print("max drawdown: %.1f%%" % (dd.min() * 100))
print("drawdown spells (depth, months underwater):")
print(spells.rename(columns={"min": "depth", "size": "months"}).round(3))

# 2) Probability of at least one losing streak of length >= k in n trades
def p_streak(n, k, loss_rate):
    """Exact P(at least one run of >= k consecutive losses in n independent trades)."""
    state = np.zeros(k); state[0] = 1.0       # state[j] = P(current run of j losses, no k-run yet)
    hit = 0.0
    for _ in range(n):
        new = np.zeros(k)
        new[0] = state.sum() * (1 - loss_rate) # a win resets the run
        new[1:] = state[:-1] * loss_rate       # a loss extends the run
        hit += state[-1] * loss_rate           # run reaches k
        state = new
    return hit

for k in [5, 8, 10, 12]:
    print(f"P(streak >= {k:>2} losses in 200 trades, 55% loss rate) = {p_streak(200, k, 0.55):.1%}")
```

Expected output (pandas 2.x/3.x, NumPy 2.x):

```text
         equity  peak  dd_%
2026-01    10.0  10.0   0.0
2026-02    10.6  10.6   0.0
2026-03    11.2  11.2   0.0
2026-04    10.4  11.2  -7.1
2026-05     9.5  11.2 -15.2
2026-06     9.9  11.2 -11.6
2026-07    10.8  11.2  -3.6
2026-08    11.5  11.5   0.0
2026-09    11.0  11.5  -4.3
2026-10    12.1  12.1   0.0
max drawdown: -15.2%
drawdown spells (depth, months underwater):
   depth  months
2 -0.152       4
4 -0.043       1
```

followed by:

```text
P(streak >=  5 losses in 200 trades, 55% loss rate) = 99.4%
P(streak >=  8 losses in 200 trades, 55% loss rate) = 53.0%
P(streak >= 10 losses in 200 trades, 55% loss rate) = 19.9%
P(streak >= 12 losses in 200 trades, 55% loss rate) = 6.4%
```

Reading it: the worst spell was −15.2% (₹11.2 lakh to ₹9.5 lakh), and the account spent four months underwater before a new high in August. The spell labels (2, 4) are just group numbers.

### Python: what drawdown should I expect?

```python
import numpy as np

rng = np.random.default_rng(11)
p, R, n = 0.45, 1.5, 250                       # win rate, payoff, about one year of trades
wins = rng.random((20_000, n)) < p             # 20,000 simulated years
for risk in [0.01, 0.02]:
    eq = np.cumprod(np.where(wins, 1 + risk * R, 1 - risk), axis=1)
    mdd = (1 - eq / np.maximum.accumulate(eq, axis=1)).max(axis=1)   # worst DD per year
    p50, p90, p99 = np.percentile(mdd, [50, 90, 99])
    print(f"risk {risk:.0%}: max DD median {p50:.1%} | 90th pct {p90:.1%} | 99th pct {p99:.1%}")
```

Expected output:

```text
risk 1%: max DD median 12.7% | 90th pct 19.7% | 99th pct 28.1%
risk 2%: max DD median 24.2% | 90th pct 36.3% | 99th pct 49.2%
```

Put your own win rate and payoff in, and write the 90th-percentile figure in your [[trading-plan]] as "expected bad year". The 99th percentile is a sensible hard-stop level: beyond it, normal bad luck is an unlikely explanation.

## Pitfalls

- **Setting limits after the drawdown starts.** Rules made mid-slump are driven by fear or hope. Write them in the plan when you are calm, and if possible enforce them with tools (some brokers and platforms offer a kill switch or loss limits; otherwise automate the check yourself).
- **Doubling up to "make it back".** Increasing size in a drawdown (martingale thinking) is the fastest path to [[risk-of-ruin]]. The ladder only ever cuts size while you are below the peak.
- **Measuring drawdown from the starting balance only.** A trader who went from ₹10 lakh to ₹15 lakh and back to ₹11 lakh is in a 27% drawdown, even though they are "up 10%". Measure from the high-water mark.
- **Ignoring open positions.** Mark open trades to market. A drawdown hidden in unrealised losses is still a drawdown, and it can turn into a gap loss overnight.
- **Expecting a smooth equity curve.** With a 45% win rate, five losses in a row in 200 trades is almost certain. Judge the system on its expected distribution, not on the last few weeks.
- **Over-tight breakers.** A −3% hard stop on a strategy whose normal drawdown is 12% means you never let the edge play out. Calibrate breakers to simulated or historical drawdowns.
- **Forgetting the base rate.** SEBI's August 2026 study found about 88% of individual F&O traders in India made net losses in FY26 (about 91% in FY25). For most beginners the drawdown is not bad luck; it is the absence of an edge. A hard stop that sends you back to paper trading is protection, not failure.

> **Note:** The deepest drawdown in your record is not your worst case; it is just the worst one *so far*. Plan for something deeper.

## Revision questions

<details>
<summary>Define drawdown, depth and duration. How is drawdown calculated from an equity series?</summary>

Drawdown is how far equity is below its running peak: DD = equity ÷ running maximum − 1. Depth is the lowest value reached in one drawdown spell; duration is how long equity stays below the old peak before making a new high.

</details>

<details>
<summary>A strategy loses 55% of its trades. Roughly how long a losing streak should you expect over 200 trades?</summary>

About ln(200 × 0.45) ÷ ln(1 ÷ 0.55) ≈ 7.5 in a row as the longest streak. A streak of 8 or more has about a 53% chance, and 10 or more about 20%.

</details>

<details>
<summary>Why should a drawdown ladder restore normal size at a better level than the one that triggered the cut?</summary>

To add hysteresis. If you cut at −10% and restore at −10%, small fluctuations around that level would switch your size back and forth, and you would add risk just as the strategy is barely recovering. Restoring at, say, −5% requires evidence of recovery first.

</details>

<details>
<summary>What is the trade-off of cutting position size during a drawdown?</summary>

Smaller size protects capital if the edge has disappeared and reduces the chance of ruin, but it also slows recovery if the edge is intact, because gains are smaller. For example, a 10% drawdown that takes about 90 trades to recover at 1% risk takes about 174 trades at 0.5% risk for the same system.

</details>

<details>
<summary>When can equity curve trading (trading only when equity is above its moving average) help, and when can it not?</summary>

It can help if results cluster because the strategy works in some regimes and fails in others. If trades are independent, past results carry no information about the next trade, so the filter skips good and bad trades equally, reducing profit and slowing recovery. Test it in a backtest before relying on it.

</details>

<details>
<summary>An account went from ₹10 lakh to ₹15 lakh and then to ₹11 lakh. What is its current drawdown?</summary>

11 ÷ 15 − 1 = −26.7%. Drawdown is measured from the high-water mark (₹15 lakh), not from the starting balance, even though the account is still up 10% overall.

</details>

## Related

- [[risk-of-ruin]]
- [[risk-reward-and-expectancy]]
- [[performance-metrics]]
- [[trading-psychology]]
- [[kelly-criterion]]
- [[trade-review]]
