---
title: "Backtesting"
summary: "Testing a trading rule on historical data before risking money: what data you need, how to split it into in-sample and out-of-sample, walk-forward testing, and paper trading as the final forward test."
parent: null
order: 100
level: intermediate
tags: [trading, backtesting, python, quant]
updated: 2026-12-09
sources:
  - https://www.investopedia.com/terms/b/backtesting.asp
  - https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253
  - https://scholarworks.wmich.edu/math_pubs/40/
  - https://kernc.github.io/backtesting.py/
  - https://docs.alpaca.markets/docs/paper-trading
---

## TL;DR

A **backtest** runs a fully specified trading rule over historical prices to estimate how it *would have* performed. It is a filter, not a forecast: a bad backtest kills an idea cheaply, but a good backtest only means the idea survived one replay of the past. Do it honestly: reserve data the strategy has never seen (**out-of-sample**), test in rolling **walk-forward** windows, include costs, then **paper trade** live before using real money. Expect real results to be worse than the backtest.

## Explained simply

### The problem, before any jargon

You have a trading idea: "buy when the price climbs above its recent average". It sounds sensible, but most sensible-sounding ideas lose money once you pay brokerage and taxes. Finding that out with real money is slow and expensive. The cheaper route is to ask: "if I had followed this rule over the past few years, what would have happened?" Replaying a rule over old prices is called a **backtest**.

The catch is that the past is easy to fool yourself with. If you keep adjusting the rule until it looks good on the same history, you end up with a rule that fits that history perfectly and predicts nothing. So backtesting is really two skills: running the replay correctly, and keeping yourself honest about what the result means. A backtest is a filter, not a forecast: a bad result kills an idea cheaply, and a good result only means the idea survived one replay.

### The picture to keep in your head

Imagine you invent a cricket betting rule: "bet on the team batting second whenever the pitch is green". You have the scorecards of the last 200 matches.

- Writing the rule down so precisely that anyone could follow it without judgment gives you a **trading strategy**: what to trade, when to enter, when to exit, how much, and what each trade costs.
- Going through the scorecards one match at a time, applying the rule without peeking at the result first, is the **backtest**. The running total of your winnings is the **equity curve**.
- If you invented and tuned the rule by studying all 200 matches, it will of course look good on them. That is **overfitting**: fitting noise. The defence is to hide the last 50 scorecards in a drawer. You design and tune on the first 150 (**in-sample** data), then open the drawer and test **once** (**out-of-sample** data). If you go back and tweak after opening the drawer, those 50 become in-sample too.
- Doing the drawer trick repeatedly through the seasons, tune on two seasons, test on the next, move forward one season, is **walk-forward testing**. Stitching all the test seasons together gives a more honest estimate than any single tuned result.
- Finally you "bet" on live matches with play money, writing down the odds you would really have got. That dress rehearsal is **paper trading**, also called a **forward test**. It catches problems the scorecards cannot show, like late data or orders that do not go through.
- The comparison you must always make: would simply backing the stronger team every time (buying and holding the index) have done better? That plain alternative is the **benchmark**.

### Step by step: a five-day backtest by hand

Rule (hypothetical): "If a Nifty-tracking ETF closes above its average close of the last 3 days, hold it during the next day; otherwise stay in cash." You decide at the close and the position applies to the **following** day, because you only know the close once the day is over.

1. **Day 1 and 2.** Closes are Rs 250.0 and Rs 252.0. You need 3 closes for the average, so there is no signal yet. You hold nothing.
2. **Day 3.** Close Rs 254.0. Average = (250 + 252 + 254) / 3 = 252.0. Since 254 > 252, the signal is "hold tomorrow". During day 3 itself you still hold nothing.
3. **Day 4.** You hold the ETF all day because of yesterday's signal. It closes at Rs 251.0, a move of (251 − 254) / 254 = −1.18%. The new average is (252 + 254 + 251) / 3 = 252.33, and 251 < 252.33, so the signal is "cash tomorrow".
4. **Day 5.** You hold nothing. The ETF rises 1.00% to Rs 253.5, but you miss it. The average is 252.83, so the signal turns back to "hold".
5. **Add costs.** You bought once and sold once. At 0.05% each way, the strategy ends about −1.28%.
6. **Compare with the benchmark.** Holding the ETF the whole time made (253.5 − 250) / 250 = +1.4%.

| Day | Close (Rs) | 3-day avg | Signal at close | Held this day? | Strategy return |
| --- | --- | --- | --- | --- | --- |
| 1 | 250.0 | - | - | no | 0 |
| 2 | 252.0 | - | - | no | 0 |
| 3 | 254.0 | 252.0 | hold | no | 0 |
| 4 | 251.0 | 252.33 | cash | yes | −1.18% |
| 5 | 253.5 | 252.83 | hold | no | 0 |

The one-day shift between "signal" and "held" is the heart of an honest backtest. If you wrongly let day 3's signal earn day 3's own +0.79% move, you are using a price you could not have known when deciding. That mistake is **look-ahead bias**, and it is the most common backtesting bug. In pandas code, the fix is the `.shift(1)` on the position.

### What data you need, in plain words

- **Price bars**: for each period, the open, high, low, close and volume (OHLCV). The bar size must suit the rule; daily bars cannot tell you whether an intraday stop or target was hit first.
- **Adjusted prices**, so share splits and dividends do not appear as fake crashes.
- **Delisted companies**. If your list contains only today's survivors, you never test the losers. That is **survivorship bias**.
- **Costs**: brokerage, taxes such as STT in India, exchange fees, the **spread** (gap between buying and selling price) and **slippage** (getting a worse fill than expected).

### Why the out-of-sample number is usually worse

When you try many settings and keep the best, part of what you picked is luck. On new data the luck does not repeat. In this topic's walk-forward example on random prices with no real edge, the best of 12 settings looked positive in-sample in three of four windows and lost money out-of-sample in three of four. Real data shows a smaller gap, but almost always some gap. The more combinations you try, the more likely the winner is overfit.

### How you will use this

- Write the rule down completely before testing, including costs and position size.
- Hold back a later period, and look at it only once the rules are frozen.
- Prefer a walk-forward result over a single optimised backtest, and be suspicious if the "best" settings jump around between windows.
- Distrust any result with few trades (15 good trades can be luck); aim for dozens to hundreds across bull, bear and sideways markets.
- Always compare with buy and hold after costs.
- Paper trade for a while before real money, and compare each paper trade with what the backtest says should have happened. Expect live results to be worse than the backtest.

## Core idea

### What a backtest is

A **trading strategy** is a set of rules precise enough for a computer to follow: what to trade, when to enter, when to exit, how much to buy, and what it costs (see [[trading-strategies]]). A **backtest** feeds historical data through those rules one bar at a time and records every hypothetical trade. The output is an **equity curve** (account value over time) and a list of trades, from which you compute [[performance-metrics]] such as CAGR, maximum drawdown and Sharpe ratio.

Backtesting answers one narrow question: *"If I had followed exactly these rules over exactly this history, with these cost assumptions, what would have happened?"* It does not tell you what will happen next. Markets change, and many patterns that look strong in the past are noise.

### What data you need

| Data | Why it matters | Common source |
| --- | --- | --- |
| **OHLCV bars** (open, high, low, close, volume) | The prices your rules act on | Broker APIs, exchanges, `yfinance` for learning |
| **Adjusted prices** | Splits and dividends create fake jumps in raw prices | Most data vendors provide adjusted series |
| **Delisted symbols** | Without them you only test companies that survived (**survivorship bias**) | Paid datasets (e.g. CRSP for US, vendor data for NSE) |
| **Costs** | Brokerage, taxes and levies (e.g. STT in India), exchange fees, **spread** and **slippage** | Your broker's charge sheet, plus a conservative slippage estimate |
| **Contract details** | For futures and options: lot sizes, expiries, margin | Exchange websites (NSE, CME) |
| **Corporate actions and calendars** | Holidays, half-days, symbol changes | Exchange calendars |

The **bar size** (1 minute, 1 hour, 1 day) must match your strategy. A daily-bar backtest cannot tell you whether an intraday stop was hit before the target, because it only knows the day's high and low, not their order.

### Two styles of backtester

- **Vectorised**: compute signals and returns for the whole history at once with pandas/numpy array operations. Very fast, great for research and parameter sweeps, but easy to introduce **look-ahead bias** (using information you would not have had yet) and awkward for complex order logic. See [[backtester-in-python]].
- **Event-driven**: loop through bars (or ticks) one at a time, as a live bot would, sending orders to a simulated broker. Slower, but closer to reality and the same code can later run live. Libraries such as backtesting.py and backtrader work this way.

### In-sample, out-of-sample, walk-forward

Every time you look at results and tweak a rule, you leak information from the data into the strategy. The defence is to keep some data untouched.

- **In-sample (IS)** data: the period you use to design the rules and choose **parameters** (e.g. the moving-average lengths).
- **Out-of-sample (OOS)** data: a later period you test on **once**, after the rules are frozen. If you go back and adjust after seeing OOS results, that period becomes in-sample too.
- **Walk-forward testing**: repeat the process in rolling windows. Optimise on, say, 2 years, trade the next 1 year with those parameters, slide forward 1 year, repeat. Stitch the OOS pieces together; that stitched curve is a more honest estimate than any single optimised backtest.
- **Paper trading** (a **forward test**): run the frozen strategy in real time with simulated money through a broker's paper account. It tests things a backtest cannot: live data quirks, order handling, latency, and your own discipline.

```mermaid
flowchart LR
  A["Idea + written rules"] --> B["In-sample design and tuning"]
  B --> C{"Out-of-sample test once"}
  C -->|"fails"| X["Discard or rethink"]
  C -->|"passes"| D["Walk-forward across many windows"]
  D --> E["Paper trade 1-3 months"]
  E --> F{"Live results match?"}
  F -->|"no"| X
  F -->|"yes"| G["Small real size, scale slowly"]
```

### How walk-forward windows roll

| Window | Train (optimise) | Test (trade frozen params) |
| --- | --- | --- |
| 1 | 2019-2020 | 2021 |
| 2 | 2020-2021 | 2022 |
| 3 | 2021-2022 | 2023 |
| 4 | 2022-2023 | 2024 |

This is the **rolling** (fixed-length) version. An **anchored** version keeps the start date fixed and lets the training window grow.

### What a backtest must model

- **Signal timing**: a signal computed from today's close can only be traded at the next open or close, never at today's close "for free".
- **Fills**: market orders pay the spread; limit orders may not fill at all.
- **Costs**: every entry and exit. Active strategies are often killed by costs alone (see [[backtesting-pitfalls]]).
- **Position sizing** and available cash or margin (see [[position-sizing]]).
- **Benchmark**: compare against simply buying and holding the index (Nifty 50 or S&P 500). If the strategy cannot beat that after costs and with similar risk, it adds nothing.

## Example

### A five-day backtest by hand

Rule (hypothetical): "If a Nifty-tracking ETF closes above its 3-day average, hold it the next day; otherwise stay in cash." Hypothetical closes in INR, with the decision made at the close and the position held over the **following** day:

| Day | Close (Rs) | 3-day avg | Signal at close | Position held during this day | Day return | Strategy return |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 250.0 | - | - | 0 | - | 0 |
| 2 | 252.0 | - | - | 0 | +0.80% | 0 |
| 3 | 254.0 | 252.0 | 1 (254 > 252) | 0 | +0.79% | 0 |
| 4 | 251.0 | 252.3 | 0 (251 < 252.3) | 1 | -1.18% | -1.18% |
| 5 | 253.5 | 252.8 | 1 | 0 | +1.00% | 0 |

Arithmetic: day 3's average is (250 + 252 + 254) / 3 = 252.0; day 4's is (252 + 254 + 251) / 3 = 252.33. The signal from day 3's close puts us long for day 4, which falls (251 − 254) / 254 = −1.18%. With a 0.05% cost to enter and 0.05% to exit, the result is about −1.28%. Buy and hold over the same days made (253.5 − 250) / 250 = +1.4%. Note the shift: the position on day *t* comes from the signal at day *t − 1*. Getting this one-bar lag wrong is the most common backtesting bug.

### Walk-forward in Python

This uses **synthetic** prices (a random walk with slight upward drift, so there is no real edge to find) to show how an optimised in-sample result compares with the out-of-sample reality. Needs Python 3.10+, pandas 2.x or 3.x and numpy; no internet.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
dates = pd.bdate_range("2019-01-01", periods=1500)          # ~6 years of weekdays
close = pd.Series(100 * np.exp(np.cumsum(rng.normal(0.0004, 0.015, len(dates)))), index=dates)

def strat_returns(px, fast, slow, cost_bps=10):
    # long when fast SMA > slow SMA; shift(1) = act on the NEXT bar (no look-ahead)
    pos = (px.rolling(fast).mean() > px.rolling(slow).mean()).astype(int).shift(1).fillna(0)
    ret = px.pct_change().fillna(0)
    return pos * ret - pos.diff().abs().fillna(0) * cost_bps / 10_000   # pay cost on each change

def total_return(r):
    return (1 + r).prod() - 1

grid = [(f, s) for f in (5, 10, 20, 30) for s in (50, 100, 150)]   # 12 parameter pairs

train, test = 500, 250          # optimise on 500 bars, then trade the next 250, roll by 250
rows, oos_all = [], []
for start in range(0, len(close) - train - test + 1, test):
    is_px = close.iloc[start : start + train]
    best = max(grid, key=lambda p: total_return(strat_returns(is_px, *p)))   # pick best in-sample
    is_ret = total_return(strat_returns(is_px, *best))
    warm = close.iloc[start + train - 150 : start + train + test]          # 150 bars of warm-up
    oos = strat_returns(warm, *best).iloc[150:]                            # score test bars only
    oos_all.append(oos)
    rows.append({"test_start": oos.index[0].date(), "best (fast, slow)": best,
                 "in-sample": f"{is_ret:+.1%}", "out-of-sample": f"{total_return(oos):+.1%}"})

print(pd.DataFrame(rows).to_string(index=False))
stitched = pd.concat(oos_all)
print(f"Stitched out-of-sample: {total_return(stitched):+.1%} over {len(stitched)} days")
```

Expected output:

```text
test_start best (fast, slow) in-sample out-of-sample
2020-12-01          (30, 50)     +8.2%        -10.7%
2021-11-16          (30, 50)     +9.2%        -12.1%
2022-11-01          (5, 100)     -4.0%         +2.6%
2023-10-17         (20, 150)     +3.3%         -5.2%
Stitched out-of-sample: -23.6% over 1000 days
```

What this shows:

- The "best" parameters changed from window to window. That instability is itself a warning sign.
- The best in-sample result was positive in three of four windows, but the following out-of-sample year was negative in three of four. Picking the best of 12 combinations on noise produced a flattering in-sample number and nothing real.
- If you had only run one optimisation over the full history and reported that number, you would have fooled yourself. The stitched OOS figure (−23.6%) is the honest one.

On real data the gap between in-sample and out-of-sample is usually smaller than on pure noise, but it is almost always there. Bailey, Borwein, López de Prado and Zhu ("Pseudo-Mathematics and Financial Charlatanism", 2014, and "The Probability of Backtest Overfitting") show mathematically that the more configurations you try, the more likely the best one is overfit.

### From backtest to paper trading

Once the walk-forward result is acceptable, run the same code against a paper account (for example Alpaca's paper environment, which as of 2026 starts with a simulated $100,000 by default) or your Indian broker's API with tiny quantities. Alpaca's own documentation notes that paper fills do not model market impact, queue position or latency, so paper trading is still optimistic. Compare each paper trade with what the backtest says should have happened on those same days. If they differ, find out why before going further. See [[broker-apis-and-live-trading]].

## Pitfalls

- **Treating the backtest as a forecast.** It is a test the idea could have failed. Passing it is necessary, not sufficient.
- **Looking at the out-of-sample data more than once.** Each peek turns it into in-sample data. Decide your rules, then test once.
- **No costs or unrealistic fills.** Assume you pay the spread, brokerage and taxes on every trade, and some slippage on top.
- **Too few trades.** 15 trades can look brilliant by luck. Aim for at least dozens, preferably hundreds, across different market conditions (bull, bear, sideways, high and low volatility).
- **Testing only one period.** A strategy tested only on 2020-2021 has seen one unusual market. Cover several regimes.
- **Ignoring the benchmark.** A strategy that made 9% a year while the index made 12% with lower drawdowns is not an achievement.
- **Skipping paper trading.** Code bugs, data delays and order rejections only show up live.

All the classic biases (look-ahead, survivorship, data snooping) get their own page: [[backtesting-pitfalls]].

> **Note:** A good rule of thumb is to expect live performance to be noticeably worse than the backtest, often by a large margin. If the strategy only works with the backtest's exact numbers, it probably does not work.

## Revision questions

<details>
<summary>What is the difference between in-sample and out-of-sample data, and why does it matter?</summary>

In-sample data is used to design and tune the strategy; out-of-sample data is held back and used once, after the rules are frozen. Because tuning fits the strategy to the quirks of the in-sample period, only the out-of-sample result gives an unbiased estimate of how the rules handle unseen data.

</details>

<details>
<summary>Describe walk-forward testing in your own words.</summary>

Split history into consecutive train and test windows. Optimise parameters on the train window, trade the following test window with those frozen parameters, then roll both windows forward and repeat. The stitched-together test-window results form an out-of-sample equity curve that reflects how the strategy would have been re-tuned and traded over time.

</details>

<details>
<summary>Why must a signal computed from today's close usually be applied to tomorrow's return?</summary>

You only know today's close after the bar ends, so the earliest you can act on it is the next bar. Applying the signal to the same bar's return uses information you did not have at decision time (look-ahead bias) and inflates results. In pandas this is the `signal.shift(1)` step.

</details>

<details>
<summary>What can paper trading reveal that a backtest cannot?</summary>

Live data issues (delays, missing bars), order handling (rejections, partial fills, rate limits), real spreads at your trading times, bugs in the live code path, and whether you can follow the system without interfering. It is still optimistic because simulated fills ignore market impact and queue position.

</details>

<details>
<summary>A backtest shows 40% a year over 18 trades. What questions should you ask before believing it?</summary>

Were costs and slippage included? Is 18 trades enough to rule out luck (no)? Was it tuned on the same data it is reported on? Does it include delisted symbols, and were signals lagged correctly? How did it do out-of-sample and in different market regimes, and how does it compare with buy and hold?

</details>

## Related

- [[backtesting-pitfalls]]
- [[performance-metrics]]
- [[backtester-in-python]]
- [[trading-strategies]]
- [[trading-journal]]
- [[data-science/time-series]]
