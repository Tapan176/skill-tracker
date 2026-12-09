---
title: "Backtesting pitfalls"
summary: "The biases that make backtests lie: overfitting, look-ahead bias, survivorship bias, ignored costs and slippage, data snooping and regime change, with Python demonstrations on random data and how to guard against each."
parent: backtesting
order: 10
level: intermediate
tags: [trading, backtesting, statistics, python]
updated: 2026-12-09
sources:
  - https://www.investopedia.com/terms/l/lookaheadbias.asp
  - https://www.investopedia.com/terms/s/survivorshipbias.asp
  - https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253
  - https://papers.ssrn.com/abstract=2460551
  - https://scholarworks.wmich.edu/math_pubs/40/
---

## TL;DR

Most impressive backtests are wrong, not because the code crashes but because of quiet biases. **Look-ahead bias** uses information you would not yet have had. **Survivorship bias** tests only the companies that still exist. **Overfitting** and **data snooping** tune rules to past noise by trying many variants. Ignoring **costs and slippage** turns losing strategies into winners, and **regime change** means the past market may not resemble the future. Each has a concrete defence: lag your signals, use point-in-time data, count every variant you tried, charge realistic costs, and test out-of-sample across many periods.

## Explained simply

### The problem, before any jargon

A **backtest** is a simulation: you write down a trading rule ("buy when X happens, sell when Y happens"), run it over old price data, and see how much money it would have made. It is the cheapest way to test an idea, because you can try it on ten years of history in a few seconds without risking a rupee.

The catch is that a backtest is very easy to fool, and it fools you silently. The code runs, the chart goes up and to the right, and nothing warns you that the result is impossible. Most "amazing" backtests are not discoveries. They are small mistakes in how the simulation was built: the rule peeked at tomorrow, the data quietly left out the losers, the costs were forgotten, or you tried so many versions that one looked good by luck. This page is a list of those mistakes and how to catch each one.

### The picture to keep in your head

Imagine a coaching institute that advertises "90% of our students cleared the exam!". Every way that claim can mislead you maps onto a backtest trap.

- They wrote their practice test after seeing the real exam paper. In a backtest that is **look-ahead bias**: the rule uses information that did not exist yet at the moment the decision was made.
- They only counted students who stayed until the end; the dropouts vanished from the numbers. That is **survivorship bias**: testing only on companies that still exist today, so the ones that went bankrupt or were delisted never appear.
- They ran 50 batches and advertised only the best one. That is **data snooping** (also called **multiple testing**): trying many rules on the same data and reporting the winner, which is often just the luckiest.
- Their method was tuned so exactly to last year's paper that it fails when the pattern changes. That is **overfitting**: a rule with many knobs bent to fit the noise of the past.
- The syllabus changed this year. That is **regime change**: the market itself starts behaving differently (calm becomes volatile, trending becomes choppy, the rules of the exchange change).
- The advert did not mention the fees. That is ignoring **transaction costs** (brokerage, taxes, the gap between buying and selling prices) and **slippage** (getting a worse price than you expected).

Each claim is "true" about the past, yet tells you almost nothing about what will happen to you.

### Step by step: one missing line of code

The most common bug is look-ahead, and you can see it on five days of made-up returns. The rule is: "be invested on up days". The trouble is that you only know a day was an up day at the close, when the day's return has already happened.

| Day | Return | Signal (1 if the day was up) | Cheating P&L (signal today × return today) | Honest P&L (signal yesterday × return today) |
| --- | --- | --- | --- | --- |
| 1 | +1% | 1 | +1% | 0 (no signal yet) |
| 2 | −2% | 0 | 0 | 1 × −2% = −2% |
| 3 | +3% | 1 | +3% | 0 |
| 4 | −1% | 0 | 0 | 1 × −1% = −1% |
| 5 | +2% | 1 | +2% | 0 |
| **Sum** | +3% | | **+6%** | **−3%** |

1. Work out the signal for each day from that day's return: up, down, up, down, up gives 1, 0, 1, 0, 1.
2. The cheating version multiplies each day's signal by the same day's return. It is invested on exactly the up days and out on exactly the down days, so it captures every gain and dodges every loss: +6%, double what the market did.
3. The honest version can only act on yesterday's signal. You find out day 1 was up at the close, so you are invested on day 2, which falls 2%. Day 3's signal puts you in on day 4, which falls 1%. Result: −3%.
4. The only difference between the two columns is one line of code that moves the signal forward by one row. In pandas that is `.shift(1)`.

The same trick on 1,000 days of pure random numbers, as the example later on this page shows, produces a return of thousands of percent. Rule of thumb: if a result looks too smooth to be true, look for a missing shift first.

### Why trying many ideas is itself a trap

Give 1,000 people a coin and ask each to flip it ten times. A few will get eight or nine heads. They are not skilled flippers; with 1,000 tries, someone was always going to be lucky. Backtesting works the same way. If you test 1,000 random rules and keep the best one, its past results will look excellent even though none of the rules has any real edge. The test that matters is how it does on data it never saw: the **out-of-sample** period. Lucky winners usually fall apart there.

Two traps hide inside this one:

- **Every peek counts.** If you look at the out-of-sample result, tweak the rule, and look again, that period has become part of your training data. Keep a log of every variant you tried, including the ones you threw away.
- **A lone spike is suspicious.** If a 37-day average works but 35 and 40 days both fail, you have found noise. A real effect usually gives decent results across a broad range of settings (a **plateau**).

### Why costs decide most strategies

Each trade has costs that a naive backtest leaves out. Take a hypothetical Indian intraday trade: buy and sell Rs 2,00,000 of a stock the same day. Brokerage of Rs 20 per order is Rs 40. Securities Transaction Tax (STT) of 0.025% on the sell side is Rs 50. Exchange fees, stamp duty and GST add roughly Rs 20. Slippage of 0.03% each way on Rs 4,00,000 of buying plus selling is Rs 120. Total: about Rs 230, or 0.115% of the position. (These are illustrative rates; check your broker's current charge sheet.)

So a strategy that earns 0.10% per trade before costs loses money after them. Costs scale with how often you trade (**turnover**), so a slow strategy barely notices them while a strategy that trades several times a day can be wiped out.

### How the defences fit together

Each trap has a matching habit:

1. Lag every signal by one bar and ask at each step "could I have known this, at this time, with this value?" (**point-in-time** thinking).
2. Use data that includes delisted companies and past index membership.
3. Charge realistic costs from the very first version of the backtest.
4. Count the variants you tried and be more sceptical the more there were.
5. Test on data you held back, and across different market periods, before trusting anything.

### How to spot it

- A Sharpe ratio (return per unit of risk) above about 3 on daily data, or an equity curve with almost no losing stretches: check for look-ahead.
- A stock-picking rule that looks great on today's list of companies: check for survivorship.
- Great results in the period you tuned on and poor results afterwards: overfitting or snooping.
- A high-frequency strategy that is profitable only before costs: cost blindness.
- A rule that worked for years and then stopped: possible regime change; compare live results against the range the backtest predicted.

## Core idea

A backtest is an experiment with one subject (history) that you can re-run endlessly. That makes it easy to fool yourself. The table lists the main traps; each is explained below.

| Pitfall | What goes wrong | Typical symptom | Defence |
| --- | --- | --- | --- |
| **Look-ahead bias** | Rule uses data from the future | Smooth, near-perfect equity curve | Shift signals by one bar; use point-in-time data |
| **Survivorship bias** | Universe excludes delisted or failed stocks | Stock-picking strategies look too good | Survivorship-free data with delisted symbols |
| **Overfitting** | Too many parameters fitted to noise | Great in-sample, poor out-of-sample | Few parameters, out-of-sample and walk-forward tests |
| **Data snooping** | Many ideas tried, best one reported | Result looks significant but is luck | Count trials; deflate the Sharpe ratio; fresh data |
| **Costs and slippage** | Fees, taxes, spread, impact ignored | High-turnover strategy looks profitable | Model every cost per trade, conservatively |
| **Regime change** | Market behaviour shifts | Works for years, then stops | Test across regimes; monitor live vs expected |

### Look-ahead bias

**Look-ahead bias** means the backtest uses information that was not available at the moment the decision would have been made. Common forms:

- Computing a signal from today's close and also earning today's return (missing the one-bar **shift**).
- Using the day's high or low to decide an entry earlier in that same day.
- Using **restated** fundamentals (company accounts revised later) or earnings figures dated to the quarter end rather than the date they were published.
- Normalising data with statistics (mean, max) computed over the whole dataset, including the future.
- Using today's index constituents to choose stocks for 2015.

The defence is **point-in-time** thinking: at each bar, ask "could I have known this, at this time, with this value?"

### Survivorship bias

**Survivorship bias** occurs when the test universe contains only securities that survived to today. If you backtest "buy cheap small caps" on today's list of listed companies, every company that went bankrupt or was delisted after a collapse is missing, so the losers are silently removed. Free data sources usually suffer from this. Proper datasets include **delisted** securities and historical index membership.

### Overfitting

**Overfitting** is fitting a model to noise rather than signal. A strategy with many parameters (two moving averages, an RSI threshold, a volatility filter, a day-of-week filter, a stop percentage) can be bent to fit almost any history. Signs of overfitting:

- Performance collapses if you change a parameter slightly (a lone "spike" of good results in a parameter grid instead of a broad plateau).
- Rules have oddly specific values (a 37-day average with an RSI of 61).
- Out-of-sample performance is much worse than in-sample.

### Data snooping (multiple testing)

**Data snooping**, or **multiple testing**, is subtler: even if each strategy is simple, trying hundreds of them on the same data and keeping the best guarantees that something looks good by chance. This includes ideas you tried and discarded, ideas other people published (selection by the whole industry), and every tweak you made after looking at the results. Bailey and López de Prado's **Deflated Sharpe Ratio** (2014) adjusts a Sharpe ratio for the number of trials and for non-normal returns, and their **Probability of Backtest Overfitting** framework estimates how likely the selected strategy is to underperform out-of-sample. The practical lesson: keep a log of everything you tried, and be more sceptical the more you tried.

### Costs and slippage

**Transaction costs** include brokerage, exchange and regulatory fees, taxes such as India's **STT** (Securities Transaction Tax) and stamp duty, and the **bid-ask spread**. **Slippage** is the difference between the price you expected and the price you got, caused by the spread, fast markets and your own order moving the price (**market impact**). Costs scale with **turnover** (how often you trade), so they matter most for intraday and high-frequency strategies.

### Regime change

A **regime** is a period with a particular character: trending or range-bound, calm or volatile, rising or falling interest rates. A trend-following rule tuned on 2020-2021 may fail in a choppy market. Market structure also changes: tick sizes, lot sizes, trading hours, settlement cycles and rules (for example SEBI's 2024-2025 changes to index derivative contracts) can break strategies that depended on the old structure. Defence: test across different regimes, prefer ideas with an economic reason to work, and monitor live results against the backtest's expected range.

```mermaid
flowchart TD
  A["Backtest looks great"] --> B{"Signals lagged one bar?"}
  B -->|"no"| L["Look-ahead bias"]
  B -->|"yes"| C{"Universe includes delisted stocks?"}
  C -->|"no"| S["Survivorship bias"]
  C -->|"yes"| D{"Realistic costs and slippage?"}
  D -->|"no"| K["Cost blindness"]
  D -->|"yes"| E{"How many variants were tried?"}
  E -->|"many"| O["Snooping or overfitting risk"]
  E -->|"few"| F{"Holds out-of-sample and across regimes?"}
  F -->|"no"| R["Fragile or regime-dependent"]
  F -->|"yes"| P["Candidate for paper trading"]
```

## Example

All three demonstrations use **random returns** (pure noise, no edge exists), so any profit you see is an artefact. Needs numpy and pandas; no internet.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
dates = pd.bdate_range("2020-01-01", periods=1000)
ret = pd.Series(rng.normal(0.0, 0.01, len(dates)), index=dates)   # pure noise: no edge exists

def sharpe(r):
    return r.mean() / r.std() * np.sqrt(252)          # annualised, risk-free rate taken as 0

# --- 1. Look-ahead bias: deciding today's position using today's return ---
signal = (ret > 0).astype(int)                        # "was today an up day?" known only at the close
cheat = signal * ret                                  # BUG: trades today on today's information
honest = signal.shift(1).fillna(0) * ret              # correct: act on the next bar
print(f"Look-ahead  Sharpe: {sharpe(cheat):6.2f}   total: {(1+cheat).prod()-1:+.0%}")
print(f"Shifted     Sharpe: {sharpe(honest):6.2f}   total: {(1+honest).prod()-1:+.0%}")

# --- 2. Data snooping: try 1,000 random strategies, keep the best in-sample ---
is_ret, oos_ret = ret.iloc[:500], ret.iloc[500:]
best_is, best_oos = -np.inf, None
for _ in range(1000):
    pos = pd.Series(rng.integers(0, 2, len(ret)), index=ret.index)  # random long/flat rule
    s_is = sharpe(pos.iloc[:500] * is_ret)
    if s_is > best_is:
        best_is, best_oos = s_is, sharpe(pos.iloc[500:] * oos_ret)
print(f"Best of 1,000 random rules: in-sample Sharpe {best_is:.2f}, out-of-sample {best_oos:.2f}")

# --- 3. Costs: same gross edge, different turnover ---
gross_daily = 0.0004                                  # hypothetical 4 bps/day gross edge
for trades_per_day, cost_bps in [(0.05, 10), (1, 10), (4, 10)]:
    net = gross_daily - trades_per_day * cost_bps / 10_000
    print(f"{trades_per_day:>4} trades/day x {cost_bps} bps -> net {net*1e4:+.1f} bps/day "
          f"= {net*252:+.1%}/yr")
```

Expected output:

```text
Look-ahead  Sharpe:  10.46   total: +3649%
Shifted     Sharpe:  -0.51   total: -21%
Best of 1,000 random rules: in-sample Sharpe 1.59, out-of-sample -0.97
0.05 trades/day x 10 bps -> net +3.5 bps/day = +8.8%/yr
   1 trades/day x 10 bps -> net -6.0 bps/day = -15.1%/yr
   4 trades/day x 10 bps -> net -36.0 bps/day = -90.7%/yr
```

Reading the results:

1. **Look-ahead**: one missing `.shift(1)` turned noise into a Sharpe ratio above 10 and a 3,649% return. Any Sharpe above about 3 on daily data should make you check for look-ahead first.
2. **Snooping**: the best of 1,000 coin-flip rules showed an in-sample Sharpe of 1.59, which many people would call excellent. Out-of-sample it was −0.97. Nothing was learned; the "winner" was the luckiest coin.
3. **Costs**: the per-year figures are simple (non-compounded) sums of the daily net edge. A 4 bps daily gross edge survives a slow strategy, but trading once a day at 10 bps (0.10%) per trade wipes it out. Annualised: 252 × (4 − 10) bps = −1,512 bps ≈ −15.1%.

### A cost calculation by hand (India, intraday)

Suppose a hypothetical intraday equity trade: buy and sell Rs 2,00,000 worth of a stock the same day. Illustrative cost components (check your broker's current charge sheet; rates change):

| Item | Assumption | Cost |
| --- | --- | --- |
| Brokerage | Rs 20 per executed order × 2 | Rs 40 |
| STT (intraday) | 0.025% on the sell side | 0.00025 × 2,00,000 = Rs 50 |
| Exchange, SEBI fees, stamp duty, GST | Roughly | ~Rs 20 |
| Slippage | 0.03% each way | 0.0003 × 4,00,000 = Rs 120 |
| **Total** | | **~Rs 230 (0.115% of position)** |

If the strategy's average gross profit per trade is 0.10%, it loses money after costs. A backtest that ignored these lines would show a winner.

## Pitfalls

This page is itself a list of pitfalls, so here are the mistakes people make while trying to *avoid* them:

- **"I used an out-of-sample period, so I'm safe."** Not if you looked at it, tweaked, and looked again. Each peek converts it into in-sample data.
- **Only checking for look-ahead in the signal.** It also hides in stop logic (using the day's low to fill a stop, then the high for the target), in data cleaning (filling gaps with future values via backfill) and in feature scaling.
- **Assuming free data is clean.** Free sources such as Yahoo Finance can have missing days, unadjusted splits and survivorship gaps. Inspect the data before trusting results.
- **Modelling costs as an afterthought.** Put costs in the first version of the backtest; many ideas die immediately and that saves time.
- **Over-trusting a single great parameter set.** Look at the whole grid. A broad plateau of decent results is more believable than one sharp peak.
- **Forgetting capacity.** A strategy that trades thinly traded small caps may work for Rs 50,000 and fail at Rs 50 lakh because your own orders move the price.
- **Treating a regime break as bad luck.** If live results fall outside the range the backtest predicted for long enough, stop and re-examine rather than doubling down.

> **Note:** Suspiciously good results are usually bugs, not discoveries. Real, durable edges for retail traders tend to be small, and costs and biases are often larger than the edge.

## Revision questions

<details>
<summary>What is look-ahead bias and how do you prevent it in a pandas backtest?</summary>

Look-ahead bias is using information that was not available when the trade decision would have been made, such as trading on a signal computed from the same bar's close. Prevent it by shifting positions one bar (`position = signal.shift(1)`), using point-in-time data, and avoiding statistics computed over the whole dataset.

</details>

<details>
<summary>Why does survivorship bias make stock-selection strategies look better than they are?</summary>

If the dataset only contains companies listed today, the companies that collapsed, went bankrupt or were delisted are missing. Their losses never enter the backtest, so the average outcome of the strategy's picks is overstated. Use datasets that include delisted securities and historical index membership.

</details>

<details>
<summary>How is data snooping different from overfitting a single strategy?</summary>

Overfitting is one model with too many tuned parameters fitting noise. Data snooping is testing many separate ideas or variants on the same data and keeping the best, so that its result is inflated by selection even if each idea is simple. Both lead to good in-sample and poor out-of-sample performance.

</details>

<details>
<summary>A strategy earns 0.08% gross per trade and trades 3 times a day. Total costs are 0.06% per round trip. What is the approximate net daily return?</summary>

Net per trade is 0.08% − 0.06% = 0.02%, so about 3 × 0.02% = 0.06% per day before compounding. Costs consumed three quarters of the gross edge; a small increase in slippage would make it unprofitable.

</details>

<details>
<summary>What signs in a parameter sweep suggest overfitting?</summary>

Good results only at a single, oddly specific parameter combination with poor results in its neighbours (a spike rather than a plateau), a large gap between in-sample and out-of-sample performance, and best parameters that change a lot between walk-forward windows.

</details>

<details>
<summary>What is regime change and how do you guard against it?</summary>

A shift in market behaviour or structure (trend to range, low to high volatility, new rules or contract specifications) that makes past patterns stop working. Guard against it by testing across several regimes, preferring strategies with an economic rationale, and monitoring live results against the backtest's expected range with a pre-agreed point at which you stop trading.

</details>

## Related

- [[backtesting]]
- [[performance-metrics]]
- [[backtester-in-python]]
- [[risk-reward-and-expectancy]]
- [[trend-following-and-mean-reversion]]
- [[data-science/model-evaluation]]
