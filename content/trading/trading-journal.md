---
title: "Trading journal"
summary: "How to keep a trading journal that improves results: what to record for each trade, a sample CSV schema, tagging setups and mistakes, a weekly review routine, the key metrics a journal gives you, and a short pandas analysis of a journal file."
parent: null
order: 110
level: beginner
tags: [trading, journal, review, python, pandas]
updated: 2026-12-08
sources:
  - https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html
  - https://pandas.pydata.org/docs/user_guide/groupby.html
  - https://docs.python.org/3/library/csv.html
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
  - https://faculty.haas.berkeley.edu/odean/papers/returns/returns.html
---

## TL;DR

A **trading journal** is a structured record of every trade: what you planned, what you did, what happened and how you felt. Without one you only remember the vivid trades and you cannot tell whether a strategy works or whether *you* are the problem. Record the plan (setup, entry, stop, target, size) before entry, the result in **R-multiples** after exit, and tags for setup, mistakes and emotions. Review weekly: compute win rate, expectancy, profit factor and drawdown per setup, and check how often you followed your rules. A CSV file and a few lines of pandas are enough.

## Core idea

### Why journal at all?

Memory is a terrible database. You remember the big win and the painful loss, not the 30 ordinary trades in between, and you remember your reasons more flatteringly than they were. A journal fixes three problems:

1. **Measuring edge**: is the strategy's **expectancy** positive on real trades, after costs? (See [[risk-reward-and-expectancy]].)
2. **Measuring execution**: are losses caused by the strategy, or by you breaking it (late entries, moved stops, oversizing)?
3. **Learning faster**: tags let you find patterns ("my breakout trades lose; my pullback trades win", "I lose on Mondays after a losing Friday").

It is also a forward test: a strategy that worked in a [[backtesting]] run should produce similar statistics in your journal. If it doesn't, find out why before increasing size.

### What to record

Split fields into three moments:

| When | Field | Why it matters |
| --- | --- | --- |
| Before entry (plan) | Date, time, symbol, market, direction (long/short) | Basic identity of the trade |
| | **Setup tag** (e.g. pullback, breakout, range-fade) | Lets you measure each setup separately |
| | Planned entry, stop, target, quantity | Defines **1R** and the planned reward-to-risk |
| | Reason / thesis (one or two lines), timeframe | Exposes vague or impulsive trades |
| | Chart screenshot at entry | Shows what you actually saw |
| | Pre-trade emotion (calm, rushed, FOMO, revenge) | Links state of mind to results |
| After exit (result) | Actual entry and exit prices, exit time | Measures slippage and holding time |
| | Fees, taxes (brokerage, STT, exchange fees, commissions) | Net, not gross, results |
| | P&L in currency and in **R** | R makes trades comparable |
| | Exit reason (stop, target, trailing stop, time stop, discretionary) | Shows if exits follow the plan |
| | **MAE / MFE** (optional) | **Maximum adverse excursion** (worst point against you) and **maximum favourable excursion** (best point in your favour) during the trade; helps tune stops and targets |
| Review | Followed plan? (yes/no) | Rule-compliance rate |
| | **Mistake tag** (late entry, moved stop, oversized, no setup, early exit) | Counts the cost of each bad habit |
| | Lesson (one line) and a quality grade (A/B/C) for execution | Separates good process from lucky outcome |

Keep it short enough that you actually fill it in. Ten to fifteen fields is plenty to start.

### Sample journal schema (CSV)

```text
trade_id,date,symbol,market,direction,setup,entry,stop,exit,qty,fees,followed_plan,emotion,mistake
```

Store one row per trade. Use consistent spellings for tags (a fixed list, not free text) so that grouping works. Keep currency per row implicit via the market column, and analyse mainly in R so that INR and USD trades can be combined.

A spreadsheet (Excel, Google Sheets) is fine; dedicated journal apps exist too. A CSV has the advantage that you own it, it works with Python, and broker trade-book exports can be merged into it.

### Outcome vs decision quality

A good trade is one that followed a positive-expectancy plan, not one that made money. Four combinations are possible:

| | Good outcome | Bad outcome |
| --- | --- | --- |
| **Followed the plan** | Deserved win | Normal loss: the cost of doing business |
| **Broke the plan** | Lucky win: dangerous, it rewards bad habits | Deserved loss |

The journal's "followed plan" and "mistake" fields let you separate these. The most dangerous row is the lucky win, because it teaches the wrong lesson.

### The review loop

```mermaid
flowchart LR
  A["Plan trade and log setup, stop, size"] --> B["Execute"]
  B --> C["Log exit, fees, R, emotion, mistakes"]
  C --> D["Weekly review: metrics by setup and by mistake"]
  D --> E["One change to the plan (or none)"]
  E --> A
  D --> F["Monthly: compare with backtest and decide size"]
  F --> A
```

A simple **weekly review** routine (30–45 minutes):

1. Make sure every trade of the week is logged, with screenshots.
2. Compute: number of trades, win rate, average win and loss in R, expectancy, total R, largest loss in R, plan-compliance rate.
3. Group by setup, by mistake tag, by emotion, by day of week or time of day.
4. Look at the three worst and three best trades. Were they good decisions?
5. Write **one** thing to keep doing and **one** thing to change next week. Change one variable at a time, or you won't know what helped.

Monthly or quarterly, look at larger samples: rolling expectancy, max drawdown, and whether results match your backtest (see [[performance-metrics]]).

### Metrics a journal gives you

| Metric | Formula | Tells you |
| --- | --- | --- |
| Win rate | winning trades ÷ all trades | How often you're right; meaningless alone |
| Average win / average loss (R) | mean R of winners / losers | The payoff ratio |
| **Expectancy** | mean R of all trades | Average edge per trade |
| **Profit factor** | sum of winning R ÷ \|sum of losing R\| | Above 1 = net profitable; below 1 = losing |
| **Max drawdown** (in R or %) | largest fall of cumulative results from a peak | Pain you must be able to tolerate |
| Plan-compliance rate | trades with followed_plan = yes ÷ all trades | Discipline, measurable |
| Cost of mistakes | total R of trades with a given mistake tag | Which habit costs most |
| Average slippage | actual entry/exit vs planned | Execution quality |

## Explained simply

A trading journal is like a cricket coach's video and scorebook. A batter who only remembers "I got out cheaply a few times" learns nothing. A coach who notes every dismissal ("caught behind, driving at a wide ball outside off stump, 6 of the last 10 innings") can see the pattern and fix it in the nets.

Your trades are the innings. The setup tag is the shot you played, the R-multiple is the score, the mistake tag is how you got out, and the weekly review is the session with the coach. Over a season, the numbers tell you which shots to keep and which to drop, and whether you're losing because the shot is bad or because you keep playing it at the wrong ball.

## Example

### A week of trades as CSV, analysed with pandas

Eight hypothetical trades on NSE and Nasdaq stocks (prices are made up). Each row stores planned entry, stop, actual exit, quantity and fees; the script derives 1R, P&L and the R-multiple.

```python
import io
import pandas as pd

csv = """trade_id,date,symbol,market,direction,setup,entry,stop,exit,qty,fees,followed_plan,emotion,mistake
1,2026-11-02,RELIANCE,NSE,long,pullback,1500,1460,1580,250,120,yes,calm,
2,2026-11-03,AAPL,NASDAQ,long,breakout,200,194,194,41,2,yes,calm,
3,2026-11-04,HDFCBANK,NSE,long,breakout,1700,1670,1665,330,130,no,fomo,late entry
4,2026-11-05,MSFT,NASDAQ,short,pullback,420,428,404,31,2,yes,calm,
5,2026-11-06,INFY,NSE,long,breakout,1600,1570,1570,330,120,yes,anxious,
6,2026-11-09,TCS,NSE,long,pullback,3500,3420,3660,125,150,yes,calm,
7,2026-11-10,NVDA,NASDAQ,long,breakout,150,145,142,50,2,no,revenge,moved stop
8,2026-11-11,ITC,NSE,long,pullback,420,410,435,1000,110,yes,calm,
"""
# in real use: df = pd.read_csv("journal.csv", parse_dates=["date"])
df = pd.read_csv(io.StringIO(csv), parse_dates=["date"])

sign = df["direction"].map({"long": 1, "short": -1})            # +1 long, -1 short
df["risk"] = (df["entry"] - df["stop"]).abs() * df["qty"]       # planned 1R in money
df["pnl"] = (df["exit"] - df["entry"]) * df["qty"] * sign - df["fees"]
df["r"] = (df["pnl"] / df["risk"]).round(2)                     # result in R (after fees)

print(df[["trade_id", "symbol", "setup", "pnl", "r"]].to_string(index=False))

def summary(g):
    return pd.Series({
        "trades": len(g),
        "win_rate": round((g["r"] > 0).mean(), 2),
        "avg_r": round(g["r"].mean(), 2),       # average R = expectancy per trade
        "total_r": round(g["r"].sum(), 2),
    })

print("\nBy setup:")
print(df.groupby("setup")[["r"]].apply(summary).astype({"trades": int}))
print("\nFollowed plan?")
print(df.groupby("followed_plan")[["r"]].apply(summary).astype({"trades": int}))

# Overall metrics
gross_win = df.loc[df["r"] > 0, "r"].sum()
gross_loss = -df.loc[df["r"] < 0, "r"].sum()
equity_r = df["r"].cumsum()                                     # equity curve in R
max_dd_r = (equity_r.cummax() - equity_r).max()                 # worst drop from a peak, in R
print(f"\nexpectancy {df['r'].mean():.2f}R | profit factor {gross_win/gross_loss:.2f} "
      f"| max drawdown {max_dd_r:.2f}R | plan followed {(df['followed_plan']=='yes').mean():.0%}")
```

Expected output (pandas 2.x/3.x; P&L is in each trade's own currency, R is currency-free):

```text
 trade_id   symbol    setup    pnl     r
        1 RELIANCE pullback  19880  1.99
        2     AAPL breakout   -248 -1.01
        3 HDFCBANK breakout -11680 -1.18
        4     MSFT pullback    494  1.99
        5     INFY breakout -10020 -1.01
        6      TCS pullback  19850  1.98
        7     NVDA breakout   -402 -1.61
        8      ITC pullback  14890  1.49

By setup:
          trades  win_rate  avg_r  total_r
setup                                     
breakout       4       0.0  -1.20    -4.81
pullback       4       1.0   1.86     7.45

Followed plan?
               trades  win_rate  avg_r  total_r
followed_plan                                  
no                  2      0.00   -1.4    -2.79
yes                 6      0.67    0.9     5.43

expectancy 0.33R | profit factor 1.55 | max drawdown 2.19R | plan followed 75%
```

### Reading the results

Check one row by hand. Trade 1: 1R = (1,500 − 1,460) × 250 = ₹10,000. P&L = (1,580 − 1,500) × 250 − 120 = ₹19,880. R = 19,880 ÷ 10,000 = 1.99R.

Trade 7: 1R = (150 − 145) × 50 = $250. The trader moved the stop and exited at $142: P&L = (142 − 150) × 50 − 2 = −$402, which is −1.61R. The R column instantly flags that this loss was bigger than planned.

What the review would conclude (bearing in mind 8 trades is far too few to be sure of anything):

- **Pullbacks** are carrying the account (+7.45R); **breakouts** lost every time (−4.81R). Hypothesis to test: stop trading breakouts, or study why they fail (entry timing, market regime).
- The two plan-breaking trades (FOMO late entry, revenge trade with a moved stop) cost −2.79R, more than the entire week's net profit of +2.64R. Fixing discipline is worth more than any new indicator.
- Next week's single change: "No trade without a completed checklist; no moving stops." See [[trading-psychology]].

### Extending it

- Add `entry_time` and group by hour to find your best and worst trading windows.
- Add `mae` and `mfe` columns; if most winners went −0.8R against you first, your stops might be right at the edge of the noise ([[stop-loss-placement]]).
- Plot `equity_r` with matplotlib for a visual equity curve.
- Import your broker's trade book (Zerodha, IBKR and others offer CSV exports) and merge on date and symbol to avoid typing fills by hand.
- Keep the journal file under version control or backed up. In India and the US, trade records also help with tax filing (see [[taxes-and-regulation]]), but the broker's official contract notes and statements remain the authoritative records.

## Pitfalls

- **Logging only P&L.** Profit alone can't tell you *why*. Without setup, plan and mistake fields you can't improve anything.
- **Filling it in later from memory.** Hindsight rewrites reasons. Log the plan before entry and the exit the same day.
- **Free-text tags.** "Breakout", "break out" and "BO" become three groups. Use a fixed list of tags.
- **Judging trades by outcome.** A rule-following loss is a good trade; a rule-breaking win is a bad one. Grade the decision, not the result.
- **Changing many things at once.** After each review, change one thing so that next week's data can tell you whether it worked.
- **Drawing conclusions from tiny samples.** 8 trades, or even 30, can easily mislead. Treat patterns as hypotheses and keep collecting.
- **Leaving out costs.** Gross P&L flatters short-term trading. Include brokerage, taxes and fees in every row.
- **Stopping the journal during a losing streak.** That's exactly when it's most useful. Make journaling part of the routine, not a reward for good days.

> **Note:** The journal is the bridge between theory and your real results. If your journal shows negative expectancy after a meaningful sample, the honest conclusion may be to stop trading that strategy, not to try harder.

## Revision questions

<details>
<summary>What are the three groups of information a trade journal should capture?</summary>

The plan before entry (setup, entry, stop, target, size, thesis, emotion), the result after exit (actual prices, fees, P&L in money and R, exit reason) and the review (followed plan or not, mistake tag, lesson, execution grade).

</details>

<details>
<summary>Why record results in R-multiples rather than only in rupees or dollars?</summary>

R divides each result by the amount risked, so trades of different sizes, instruments and currencies become comparable, expectancy is just the average R, and losses worse than −1R immediately expose rule-breaking or gaps.

</details>

<details>
<summary>How is profit factor calculated, and what does a value of 0.8 mean?</summary>

Profit factor = total winning R (or money) ÷ absolute total losing R. A value of 0.8 means losers outweigh winners: for every 1 unit lost, only 0.8 was won, so the strategy is losing money overall.

</details>

<details>
<summary>Why is a "lucky win" (broke the plan but made money) the most dangerous journal entry?</summary>

It rewards a bad habit, so you're more likely to repeat it. Over many trades the habit will cost money, but the occasional win makes it feel justified. Tagging it as a mistake despite the profit is what breaks the cycle.

</details>

<details>
<summary>Describe a simple weekly review routine.</summary>

Complete all entries; compute trades, win rate, average win/loss, expectancy, total R, worst loss and plan-compliance; group by setup, mistake and emotion; inspect the best and worst trades for decision quality; write one thing to keep and one thing to change next week.

</details>

## Related

- [[risk-reward-and-expectancy]]
- [[trading-psychology]]
- [[performance-metrics]]
- [[risk-management]]
- [[backtesting]]
- [[data-science/pandas-dataframes]]
