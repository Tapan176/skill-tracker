---
title: "Backtesting pitfalls"
summary: "The biases that make backtests lie: overfitting, look-ahead bias, survivorship bias, ignored costs and slippage, data snooping and regime change, with Python demonstrations on random data and how to guard against each."
parent: backtesting
order: 10
level: intermediate
tags: [trading, backtesting, statistics, python]
updated: 2026-12-08
sources:
  - https://www.investopedia.com/terms/l/lookaheadbias.asp
  - https://www.investopedia.com/terms/s/survivorshipbias.asp
  - https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253
  - https://papers.ssrn.com/abstract=2460551
  - https://scholarworks.wmich.edu/math_pubs/40/
---

## TL;DR

Most impressive backtests are wrong, not because the code crashes but because of quiet biases. **Look-ahead bias** uses information you would not yet have had. **Survivorship bias** tests only the companies that still exist. **Overfitting** and **data snooping** tune rules to past noise by trying many variants. Ignoring **costs and slippage** turns losing strategies into winners, and **regime change** means the past market may not resemble the future. Each has a concrete defence: lag your signals, use point-in-time data, count every variant you tried, charge realistic costs, and test out-of-sample across many periods.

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

## Explained simply

Imagine a coaching institute advertising "90% of our students cleared the exam!".

- They only counted students who stayed until the end; the ones who dropped out are gone. That is **survivorship bias**.
- They wrote the practice test after seeing the actual exam paper. That is **look-ahead bias**.
- They ran 50 different batches and advertised only the best one. That is **data snooping**.
- Their method was tuned so precisely to last year's paper that it fails when the pattern changes. That is **overfitting** and **regime change**.
- They did not mention the fees and the cost of the extra year. That is ignoring **costs**.

Each claim is technically "true" about the past, yet tells you almost nothing about what will happen to you.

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
