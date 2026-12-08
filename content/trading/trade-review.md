---
title: "Trade review"
summary: "Turning journal data into better rules: grading decisions separately from outcomes (good loss vs bad win), a mistake taxonomy, daily/weekly/monthly review routines, metrics by setup, MAE/MFE analysis of stops and targets, and a disciplined process for changing rules, with Python."
parent: trading-journal
order: 10
level: intermediate
tags: [trading, review, journal, mae-mfe, python, pandas]
updated: 2026-12-08
sources:
  - https://help.tradervue.com/article/3440-mfe-and-mae-calculations
  - https://www.tradesviz.com/glossary/maximum-adverse-excursion/
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
  - https://faculty.haas.berkeley.edu/odean/papers/returns/returns.html
  - https://pandas.pydata.org/docs/user_guide/groupby.html
---

## TL;DR

A journal records trades; a **trade review** turns those records into decisions. Grade each trade on **process** (did you follow the plan and execute well?) separately from **outcome** (did it make money?), because a good loss is fine and a bad win is dangerous. Tag every error with a consistent **mistake taxonomy** and measure what each type costs in R. Review daily (quick), weekly (metrics by setup and mistake) and monthly (bigger sample, rule decisions). Use **MAE** and **MFE**, how far each trade went against and for you, to test whether stops are too tight and targets too greedy. Change at most one rule at a time, only from an adequate sample, and log the change.

## Core idea

[[trading-journal]] covers what to record, the outcome-vs-decision 2×2 grid and a basic weekly routine. This topic goes deeper into *how* to review.

### Grade the decision, not the result

In any game with luck, good decisions sometimes lose and bad ones sometimes win. Poker players call judging a decision by its result **resulting**. Over a handful of trades the outcome is mostly noise; only the process is under your control. So give each trade two separate scores:

| Score | Question | Scale example |
| --- | --- | --- |
| **Process grade** | Was the setup in the plan, sized correctly, entered and exited per the rules? | A = all rules followed; B = minor slip (e.g. entry a bit late); C = one rule broken; F = impulse trade, not in plan |
| **Execution grade** | How much did slippage, late entries and early exits cost versus the ideal plan? | Difference between actual R and "plan R" (the R you'd have got following the rules exactly) |
| **Outcome** | R multiple achieved | +2.0R, −1.0R, … |

Then sort trades into four groups: **A-grade winners** (the system working), **A-grade losers** ("good losses": the cost of doing business, nothing to fix), **low-grade winners** ("bad wins": the most dangerous, because they reward rule-breaking) and **low-grade losers** (fix these first).

### A mistake taxonomy

Free-text notes like "felt off" cannot be counted. Use a fixed list of tags so you can group and sum them. One workable taxonomy:

| Category | Example tags | Typical fix |
| --- | --- | --- |
| **Selection** (analysis) | `not-in-plan`, `against-htf-trend`, `ignored-event` | Tighter checklist, pre-market if/then scenarios |
| **Entry execution** | `chased-entry`, `early-entry`, `market-in-thin-book` | Limit orders, wait for trigger (see [[execution-and-slippage]]) |
| **Risk** | `oversized`, `no-stop`, `widened-stop`, `added-to-loser` | Sizing formula, hard stops, broker-side limits |
| **Exit / management** | `cut-winner-early`, `held-past-target`, `moved-stop-to-BE-too-soon`, `ignored-time-stop` | Written management rules, bracket orders |
| **Discipline / state** | `revenge`, `fomo`, `boredom`, `tired`, `broke-daily-limit` | Loss limits, breaks, no-trade conditions (see [[trading-psychology]]) |
| **Operational** | `wrong-qty`, `wrong-symbol`, `platform-issue` | Order confirmation, checklists, smaller default size |

Each trade can have zero, one or several tags. The key number is the **cost of each mistake type**: the sum of R lost on trades with that tag, compared with what the plan would have produced. A tag that appears often and costs a lot is your next fix.

### Review cadence

```mermaid
flowchart LR
  A["Each trade: log, screenshot, process grade"] --> B["Daily, 10 min: grades, tags, one lesson"]
  B --> C["Weekly, 45 min: metrics by setup and tag, best and worst 3"]
  C --> D["Monthly: MAE/MFE, compare with backtest, rule proposals"]
  D --> E["Quarterly: keep, change or drop setups; adjust size"]
  E --> A
```

| Cadence | Sample | Focus | Output |
| --- | --- | --- | --- |
| Daily | Today's trades | Was the plan followed? Grades and tags while memory is fresh | One-line lesson; nothing changes |
| Weekly | 5–30 trades | Compliance rate, cost of mistakes, best and worst trades | One behaviour to focus on next week |
| Monthly | 20–100 trades | Expectancy and win rate by setup, MAE/MFE, live vs backtest | Rule-change *proposals* |
| Quarterly | 60+ trades | Which setups deserve capital | Keep, change or retire setups; position size up or down |

### Metrics by setup

Aggregate numbers hide the truth. A +0.1R overall expectancy could be one setup earning +0.5R and another losing −0.3R. Group every metric from [[performance-metrics]] by setup, and also by market, time of day, day of week and process grade. Typical findings: one setup carries all the profit; trades taken in the first 15 minutes lose; B- and C-grade trades have negative expectancy while A-grade trades are positive (that alone justifies discipline).

Beware small samples. With 20 trades and a 40% win rate, the true win rate could plausibly be anywhere from about 20% to 60%. Treat any by-setup result with fewer than 20–30 trades as a hint, not a conclusion.

### MAE and MFE

For each closed trade, look at the price path while it was open:

- **MAE (maximum adverse excursion)**: the furthest the trade went against you, measured from entry. For a long: (lowest low − entry). Express it in R by dividing by the initial risk (entry − stop).
- **MFE (maximum favourable excursion)**: the furthest it went in your favour. For a long: (highest high − entry), in R.

What they reveal:

| Pattern | Likely meaning | Possible rule change to test |
| --- | --- | --- |
| Winners rarely have MAE worse than −0.5R | Stop at −1R is wider than needed for winners | Test a tighter stop, with smaller-than-normal size first |
| Many losers reached MFE ≥ 1R before stopping out | Giving back open profit | Test a partial exit or moving the stop at +1R |
| Winners' MFE often far above exit R | Exiting too early | Test a trailing stop instead of a fixed target |
| Winners' MAE often close to −1R | Stop is about right or slightly tight | Leave it |

The **capture ratio** (exit R ÷ MFE for winners) shows how much of the best available move you kept. MAE/MFE need intraday or bar-level data for the holding period; many journal tools calculate them from broker fills plus price history.

### From review to rule change

Every rule change should go through the same pipeline, or you will just chase noise:

```mermaid
stateDiagram-v2
  [*] --> Observation
  Observation --> Hypothesis: pattern seen in 20 or more trades
  Hypothesis --> Test: backtest, paper or small size
  Test --> Adopt: better expectancy on enough trades
  Test --> Reject: no improvement
  Adopt --> Logged: date, rule and reason in plan
  Reject --> Logged
  Logged --> [*]
```

1. **Observation**: "Losers on breakout trades often reached +1R before stopping out."
2. **Hypothesis**: "Moving the stop to breakeven at +1.2R would cut losers without hurting winners much."
3. **Test**: replay past trades with the new rule (using MFE data), backtest it, or run it on small size.
4. **Decide** using enough trades; if adopted, update the [[trading-plan]] with a dated entry.

Change one thing at a time. If you change the stop, the entry and the market in the same month, you will not know what worked.

## Explained simply

A football coach reviews match video on Monday. They don't just look at the score. A goal conceded after a perfectly executed defensive play against a world-class striker is a "good loss": the plan was right, the opponent was better that time. A goal scored after the goalkeeper ran 40 metres out of position and got lucky is a "bad win": if it becomes a habit, it will cost the team many matches later.

The coach also counts types of mistakes ("we lost the ball in midfield 12 times") because counted problems can be trained away. MAE and MFE are like heat maps of how close each attack came to scoring or conceding: they show whether the defence line (your stop) is set too high or too deep, and whether the strikers shoot too early (your exits). And the coach changes one tactic at a time, then watches several matches before judging it.

## Example

> **Note:** The trades below are hypothetical and chosen to illustrate the calculations; six trades are far too few for real conclusions.

### 1. Process vs outcome in numbers (India)

Ten trades in a month, risk ₹2,000 (1R) each:

| Group | Trades | Total R |
| --- | --- | --- |
| A-grade winners | 3 | +6.0R |
| A-grade losers | 3 | −3.0R |
| Low-grade winners | 1 | +1.5R |
| Low-grade losers | 3 | −4.5R (one `widened-stop` at −2.5R) |

- Total = 6.0 − 3.0 + 1.5 − 4.5 = **0.0R**: a flat month.
- A-grade trades alone = 6.0 − 3.0 = **+3.0R** over 6 trades (+0.5R per trade, ₹6,000 total).
- Low-grade trades = 1.5 − 4.5 = **−3.0R** over 4 trades. The `widened-stop` alone cost an extra 1.5R beyond the planned −1R.

The review conclusion is not "the strategy doesn't work"; it is "the rules made +3R and breaking them lost −3R". The fix is behavioural (hard stops placed at entry), not a new strategy.

### 2. MAE and MFE by hand (US)

A long trade: entry $100, stop $96 (1R = $4), exit $108. While open, the low was $98.50 and the high $109.

- R = (108 − 100) ÷ 4 = **+2.0R**
- MAE = (98.50 − 100) ÷ 4 = **−0.375R**
- MFE = (109 − 100) ÷ 4 = **+2.25R**
- Capture = 2.0 ÷ 2.25 = **89%** of the best available move

### 3. MAE/MFE analysis in Python

```python
import pandas as pd

# Six hypothetical long trades. For each: entry, stop, exit, and the lowest low /
# highest high reached while the trade was open (from the intraday bars).
trades = pd.DataFrame({
    "id":    [1, 2, 3, 4, 5, 6],
    "setup": ["pullback", "breakout", "pullback", "breakout", "pullback", "breakout"],
    "entry": [100.0, 250.0, 102.0, 260.0, 98.0, 255.0],
    "stop":  [ 96.0, 240.0,  98.0, 250.0, 94.0, 245.0],
    "exit":  [108.0, 240.0, 101.0, 262.0, 106.0, 250.0],
    "low":   [ 98.5, 240.0,  98.5, 251.0, 97.0, 246.0],   # worst price while open
    "high":  [109.0, 262.0, 107.0, 281.0, 107.0, 266.0],  # best price while open
})
risk = trades.entry - trades.stop                         # 1R in price terms
trades["R"]   = ((trades.exit - trades.entry) / risk).round(2)
trades["MAE"] = ((trades.low  - trades.entry) / risk).round(2)   # how far against (in R)
trades["MFE"] = ((trades.high - trades.entry) / risk).round(2)   # how far in favour (in R)
trades["captured"] = (trades.R / trades.MFE).where(trades.R > 0).round(2)  # winners: share of best move kept
print(trades[["id", "setup", "R", "MAE", "MFE", "captured"]].to_string(index=False))

winners = trades[trades.R > 0]
print(f"\nWorst MAE among winners: {winners.MAE.min():.2f}R")
print(f"Losers that were up at least 1R first: {((trades.R < 0) & (trades.MFE >= 1)).sum()}")
print(trades.groupby("setup")[["R", "MFE"]].mean().round(2))
```

Expected output:

```text
 id    setup     R   MAE  MFE  captured
  1 pullback  2.00 -0.38 2.25      0.89
  2 breakout -1.00 -1.00 1.20       NaN
  3 pullback -0.25 -0.88 1.25       NaN
  4 breakout  0.20 -0.90 2.10      0.10
  5 pullback  2.00 -0.25 2.25      0.89
  6 breakout -0.50 -0.90 1.10       NaN

Worst MAE among winners: -0.90R
Losers that were up at least 1R first: 3
             R   MFE
setup               
breakout -0.43  1.47
pullback  1.25  1.92
```

How a review would read this (as hypotheses to test on a much bigger sample):

- **Every loser was up at least 1.1R first.** The trades worked initially, then gave it all back. Hypothesis: a partial exit or stop-to-breakeven rule around +1R. Test it before adopting.
- **Breakout trades captured very little.** Trade 4 reached +2.1R but exited at +0.2R (capture 10%). The exit rule for breakouts may be too slow, or the trader exited by hand.
- **Winners' MAE went as deep as −0.9R**, so tightening the stop to −0.5R would have stopped out trade 4. MAE data protects you from "obvious" changes that would have cut winners.
- In practice, merge this with your journal's tags so you can also see whether, say, `cut-winner-early` explains the low capture.

## Pitfalls

- **Resulting.** Judging trades by profit trains you to repeat lucky rule-breaking. Always grade process first.
- **Reviewing only losers.** Bad wins hide the habits that will cost you later, and good winners show what to do more of.
- **Free-text mistakes.** If tags aren't from a fixed list, you can't group or sum them. Keep the taxonomy short (10–20 tags) and stable.
- **Tiny samples.** Changing a rule after five trades is reacting to noise. Wait for 20–30 trades per setup at least, and more for low-win-rate systems.
- **Changing several things at once.** You lose the ability to tell what helped. One change per review cycle, logged with a date.
- **Hindsight-optimising with MAE/MFE.** The "perfect" stop and target for past trades always look obvious. Test proposed changes on new data or on a held-out set of old trades, like any backtest (see [[backtesting-pitfalls]]).
- **Skipping the review when things go well.** Winning streaks are when position sizes creep up and rules loosen. Review on schedule regardless of results.

> **Note:** The most valuable number in most reviews is the gap between A-grade and low-grade trades. If A-grade trades are profitable and the rest are not, your edge already exists; discipline is the bottleneck.

## Revision questions

<details>
<summary>What is the difference between a "good loss" and a "bad win", and which is more dangerous?</summary>

A good loss follows the plan exactly and loses through normal variance; nothing needs fixing. A bad win breaks the rules but happens to make money. The bad win is more dangerous because it rewards and reinforces the rule-breaking behaviour that loses money over many trades.

</details>

<details>
<summary>Why use a fixed mistake taxonomy instead of free-text notes?</summary>

Fixed tags can be counted, grouped and summed, so you can compute the frequency and total R cost of each mistake type and pick the most expensive one to fix. Free text can't be aggregated reliably.

</details>

<details>
<summary>Define MAE and MFE for a long trade and express them in R.</summary>

MAE = (lowest price while open − entry) ÷ (entry − stop): how far it went against you, in R. MFE = (highest price while open − entry) ÷ (entry − stop): how far it went in your favour. They show whether stops and exits fit how trades actually behave.

</details>

<details>
<summary>Many of your losing trades had an MFE above +1R. What does that suggest and what would you do?</summary>

Trades often worked initially and then reversed, so open profit is being given back. Hypothesise a management rule (partial exit or moving the stop at around +1R), test it on past trades and new data, and adopt it only if it improves expectancy over an adequate sample without cutting too many winners.

</details>

<details>
<summary>What steps should a proposed rule change go through before it enters your trading plan?</summary>

Observation of a pattern over an adequate sample, a specific hypothesis, a test (replay with MAE/MFE data, backtest, or small-size live trading), a decision based on enough trades, and a dated entry in the plan's change log. Change one rule at a time.

</details>

## Related

- [[trading-journal]]
- [[performance-metrics]]
- [[trading-plan]]
- [[stop-loss-placement]]
- [[trading-psychology]]
- [[data-science/pandas-dataframes]]
