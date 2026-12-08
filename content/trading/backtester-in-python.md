---
title: "Building a backtester in Python"
summary: "A vectorised SMA-crossover backtest in pandas with transaction costs and the one-bar shift that prevents look-ahead bias, then the same strategy in backtesting.py, and how to read and sanity-check the results."
parent: algo-trading-python
order: 20
level: intermediate
tags: [trading, python, backtesting, pandas]
updated: 2026-12-08
sources:
  - https://kernc.github.io/backtesting.py/
  - https://kernc.github.io/backtesting.py/doc/backtesting/backtesting.html
  - https://pandas.pydata.org/docs/reference/api/pandas.Series.shift.html
  - https://www.investopedia.com/terms/b/backtesting.asp
---

## TL;DR

A **vectorised backtest** computes a position for every bar, multiplies it by the next bar's return, subtracts costs whenever the position changes, and compounds the result into an equity curve: about ten lines of pandas. The single most important line is `signal.shift(1)`, which makes you trade *after* the signal is known. Then rebuild the same strategy in an **event-driven** library such as **backtesting.py** to get realistic order handling and a full statistics report, and check that both versions roughly agree. On the synthetic data used here, the classic 20/50 moving-average crossover loses to buy-and-hold, which is a useful lesson in itself.

## Core idea

### The vectorised recipe

Given daily closes P_t:

1. **Signal**: a rule evaluated at each close, e.g. `1` if SMA(20) > SMA(50), else `0` (long or flat).
2. **Position**: the signal **shifted by one bar**. A signal computed at Monday's close can first earn Tuesday's return.
3. **Market return**: r_t = P_t / P_(t−1) − 1.
4. **Gross strategy return**: position_t × r_t.
5. **Costs**: every change in position (0→1 entry, 1→0 exit) costs a fraction c of the traded value: cost_t = |position_t − position_(t−1)| × c.
6. **Net return** = gross − costs; **equity** = cumulative product of (1 + net).

That is the whole engine. It is fast (one pass with array operations), easy to sweep over parameters, and perfect for a first look at an idea.

### Its limits

Vectorised backtests assume you trade at the close (or another single price), always get filled, and can buy fractional amounts. They struggle with stops and targets inside a bar, limit orders, position sizing that depends on equity, and multiple simultaneous trades. That is what **event-driven** engines handle.

### backtesting.py in one paragraph

**backtesting.py** (version 0.6.x as of late 2026) is a small, popular open-source library. You subclass `Strategy`, declare indicators in `init()` with `self.I(...)`, and write trading logic in `next()`, which is called once per bar with data only up to that bar. `Backtest(data, Strategy, cash=..., commission=...)` runs it; `.run()` returns a pandas Series of statistics (return, CAGR, Sharpe, Sortino, Calmar, max drawdown, win rate, profit factor, expectancy, SQN and more) plus the trade list in `stats["_trades"]`; `.plot()` opens an interactive Bokeh chart; `.optimize()` does parameter sweeps. By default, orders placed in `next()` fill at the **next bar's open**, which is realistic for signals computed on the close.

| | Vectorised pandas | backtesting.py |
| --- | --- | --- |
| Speed | Very fast | Slower (Python loop per bar) |
| Look-ahead protection | Manual (`shift(1)`) | Built in (`next()` only sees past data) |
| Fill price | Whatever you choose (here: close to close) | Next bar's open by default (`trade_on_close=False`) |
| Stops, limits, sizing | Hard | Easy (`self.buy(sl=..., tp=..., size=...)`) |
| Share quantities | Fractional | Whole units when `size` is omitted |
| Output | Whatever you compute | Full stats Series, trade list, interactive plot |

```mermaid
flowchart TD
  A["OHLCV DataFrame"] --> B["Indicators: SMA fast and slow"]
  B --> C["Signal at close t"]
  C --> D["shift 1: position for bar t+1"]
  D --> E["position x next return"]
  D --> F["abs change in position x cost"]
  E --> G["net return = gross - cost"]
  F --> G
  G --> H["equity = cumprod of 1 + net"]
  H --> I["Metrics vs buy and hold"]
```

## Explained simply

Picture a flipbook of daily price charts. The vectorised method lays every page out on a table at once and, with one sweep of a ruler, marks "in" or "out" on each page according to the rule. It is fast, but because every page is visible, it is easy to accidentally use tomorrow's page when marking today's; the `shift(1)` is the discipline of always sliding your mark one page to the right.

The event-driven method flips the book one page at a time with the future pages covered. Slower, but you physically cannot peek. A good habit is to do both and check that they tell roughly the same story.

## Example

Both parts use the same **synthetic** data (a random walk with a slight upward drift for a made-up US stock starting at $100), so they run offline and reproducibly. Requirements: Python 3.10+, numpy, pandas, and for part 2 `pip install backtesting` (tested with backtesting 0.6.6, pandas 3.x).

### Part 1: vectorised SMA crossover in pandas

```python
import numpy as np
import pandas as pd

# ---- Hypothetical data: ~6 years of daily bars for a made-up US stock ----
rng = np.random.default_rng(42)
dates = pd.bdate_range("2019-01-01", periods=1500)
close = 100 * np.exp(np.cumsum(rng.normal(0.0004, 0.015, len(dates))))
open_ = np.r_[close[0], close[:-1]] * (1 + rng.normal(0, 0.002, len(dates)))  # open near prior close
high = np.maximum(open_, close) * 1.004
low = np.minimum(open_, close) * 0.996
data = pd.DataFrame({"Open": open_, "High": high, "Low": low, "Close": close,
                     "Volume": 1_000_000}, index=dates)

def sma_backtest(df, fast=20, slow=50, cost_bps=10, lookahead=False):
    """Long-only SMA crossover. cost_bps = one-way cost (commission+slippage) in basis points."""
    px = df["Close"]
    signal = (px.rolling(fast).mean() > px.rolling(slow).mean()).astype(int)  # 1 = want to be long
    position = signal if lookahead else signal.shift(1).fillna(0)   # trade the bar AFTER the signal
    ret = px.pct_change().fillna(0)
    trades = position.diff().abs().fillna(0)                         # 1 on each entry or exit
    strat = position * ret - trades * cost_bps / 10_000
    equity = (1 + strat).cumprod()
    return equity, trades

def summary(equity, trades, label):
    years = (equity.index[-1] - equity.index[0]).days / 365.25
    cagr = equity.iloc[-1] ** (1 / years) - 1
    daily = equity.pct_change().dropna()
    sharpe = daily.mean() / daily.std() * np.sqrt(252)
    mdd = (equity / equity.cummax() - 1).min()
    print(f"{label:<22} final x{equity.iloc[-1]:.2f}  CAGR {cagr:6.2%}  Sharpe {sharpe:5.2f}  "
          f"MaxDD {mdd:7.2%}  trades {int(trades.sum())}")

bh = data["Close"] / data["Close"].iloc[0]                # buy-and-hold benchmark
summary(bh, pd.Series([1.0]), "Buy and hold")
for label, kw in [("SMA 20/50, no costs", dict(cost_bps=0)),
                  ("SMA 20/50, 10 bps", dict(cost_bps=10)),
                  ("SMA 20/50, LOOKAHEAD", dict(cost_bps=10, lookahead=True))]:
    eq, tr = sma_backtest(data, **kw)
    summary(eq, tr, label)
```

Expected output:

```text
Buy and hold           final x1.14  CAGR  2.33%  Sharpe  0.21  MaxDD -36.60%  trades 1
SMA 20/50, no costs    final x0.74  CAGR -5.10%  Sharpe -0.22  MaxDD -41.69%  trades 42
SMA 20/50, 10 bps      final x0.71  CAGR -5.80%  Sharpe -0.26  MaxDD -42.62%  trades 42
SMA 20/50, LOOKAHEAD   final x0.76  CAGR -4.68%  Sharpe -0.20  MaxDD -40.51%  trades 42
```

Reading it:

- **Trades 42** counts position changes: 21 entries and 21 exits. At 10 bps (0.10%) each, costs are roughly 42 × 0.10% ≈ 4.2% of capital over the period, which matches the drop from ×0.74 to ×0.71 (0.74 × (1 − 0.042) ≈ 0.71).
- **Look-ahead** (forgetting the shift) improved the result from ×0.71 to ×0.76. For slow signals like moving-average crossovers the inflation is modest; for fast signals it can be enormous (see the Sharpe-of-10 example in [[backtesting-pitfalls]]). Either way, it is fake.
- The strategy lost money and had a deeper drawdown than buy-and-hold. On a random walk there is no trend to follow, so the crossover just buys late and sells late (**whipsaws**). On real indices, results depend heavily on the period; do not assume this rule works or fails until you test it properly.

### Part 2: the same strategy in backtesting.py

Append this to the script above (it reuses `data`):

```python
from backtesting import Backtest, Strategy
from backtesting.lib import crossover

def SMA(values, n):
    return pd.Series(values).rolling(n).mean()      # same SMA as before, as a plain function

class SmaCross(Strategy):
    fast = 20                                       # class attributes = tunable parameters
    slow = 50
    def init(self):
        self.sma_fast = self.I(SMA, self.data.Close, self.fast)   # registered indicator
        self.sma_slow = self.I(SMA, self.data.Close, self.slow)
    def next(self):                                 # called once per bar, sees only the past
        if crossover(self.sma_fast, self.sma_slow):
            self.buy()                              # enter long with all available cash
        elif crossover(self.sma_slow, self.sma_fast):
            self.position.close()                   # exit to cash

bt = Backtest(data, SmaCross, cash=10_000, commission=0.001, finalize_trades=True)
stats = bt.run()
print(stats[["Start", "End", "Return [%]", "Buy & Hold Return [%]", "CAGR [%]",
             "Sharpe Ratio", "Max. Drawdown [%]", "# Trades", "Win Rate [%]",
             "Profit Factor", "Exposure Time [%]"]].to_string())
print(stats["_trades"][["EntryTime", "ExitTime", "EntryPrice", "ExitPrice", "PnL"]]
      .head(3).round({"EntryPrice": 2, "ExitPrice": 2, "PnL": 2}).to_string())
# bt.plot()   # opens an interactive chart in the browser
```

Expected output:

```text
Start                    2019-01-01 00:00:00
End                      2024-09-30 00:00:00
Return [%]                        -22.511042
Buy & Hold Return [%]               5.000589
CAGR [%]                           -4.340862
Sharpe Ratio                       -0.267103
Max. Drawdown [%]                 -41.776792
# Trades                                  20
Win Rate [%]                            35.0
Profit Factor                       0.683781
Exposure Time [%]                  47.733333
   EntryTime   ExitTime  EntryPrice  ExitPrice     PnL
0 2019-08-08 2019-08-13       92.57      92.47  -30.04
1 2019-09-23 2019-11-11       95.19      95.72   35.57
2 2019-11-27 2019-11-29       98.11      94.95 -338.78
```

Notes on the parameters and output:

- `commission=0.001` is 0.1% of traded value on each fill (entry and exit), the same 10 bps as part 1.
- `finalize_trades=True` closes any trade still open at the end so it counts in the statistics (newer versions warn if you leave it out).
- **Why the numbers differ from part 1** (−22.5% vs −29%): fills at the next bar's **open** instead of close-to-close, whole shares only, and the strategy enters only on a fresh crossover (it does not start long if the fast average is already above the slow one when data begins). Differences of this size between two honest implementations are normal and are a reminder that backtest numbers are approximate.
- **Buy & Hold Return** here (5.0%) is measured from the first bar the strategy could trade, so it differs slightly from part 1's 14%.
- **Win rate 35%, profit factor 0.68**: the winners did not make up for the losers (see [[performance-metrics]]).
- First trade, checked by hand: about 107 shares bought at $92.57 (≈ $9,905) and sold at $92.47: price loss 107 × (92.47 − 92.57) ≈ −$10.7, plus commissions 0.1% × (9,905 + 9,894) ≈ $19.8, total ≈ −$30.

### Optional: a parameter sweep (and its danger)

```python
stats_best, heatmap = bt.optimize(fast=range(5, 40, 5), slow=range(50, 160, 25),
                                  constraint=lambda p: p.fast < p.slow,
                                  maximize="Sharpe Ratio", return_heatmap=True)
print(stats_best._strategy)          # on this synthetic data: SmaCross(fast=30,slow=125)
```

This will always find a combination that looks better than 20/50, because it searched for one. Treat that as an in-sample result and validate it on later data or with walk-forward testing ([[backtesting]]).

## Pitfalls

- **Forgetting `shift(1)`.** The most common bug. If results look too good, comment out the shift and see whether they get even better; if so, you have found where the leak would be.
- **No costs.** Always include them from the first run; 10 bps per side is a reasonable starting assumption for liquid large caps, more for small caps, intraday or options.
- **Comparing with nothing.** Print buy-and-hold next to every result.
- **Indicator warm-up treated as a signal.** `rolling(50).mean()` is NaN for the first 49 bars; comparisons with NaN are False, which here means "flat". Make sure that is what you intend.
- **Using `.optimize()` and reporting the best result.** That is in-sample. The more combinations you test, the more inflated the best one is ([[backtesting-pitfalls]]).
- **Daily bars with intraday stops.** If you add `sl=` and `tp=` with daily data, the engine has to guess which was hit first when both are inside one bar. Use intraday data for strategies that depend on intrabar order.
- **Trusting one implementation.** Rebuilding the strategy in a second way (vectorised vs event-driven) catches many bugs.
- **Library differences.** backtesting.py's Sharpe uses its own annualisation and a zero risk-free rate by default; check the docs before comparing with other tools.

> **Note:** Backtesting.py and similar libraries are licensed open-source tools for research. Verify their licence (backtesting.py is AGPL-3.0) before building a commercial product on them.

## Revision questions

<details>
<summary>Write the core of a vectorised long/flat backtest in pandas, including costs.</summary>

```python
pos = signal.shift(1).fillna(0)
ret = close.pct_change().fillna(0)
net = pos * ret - pos.diff().abs().fillna(0) * cost
equity = (1 + net).cumprod()
```

</details>

<details>
<summary>Why does backtesting.py fill orders at the next bar's open by default?</summary>

`next()` runs after a bar has closed, so any order it places can realistically only execute at the next available price, the next bar's open. This prevents trading at a price that was already in the past when the decision was made. `trade_on_close=True` changes this to the current close, which is only realistic if you can act right at the close.

</details>

<details>
<summary>A strategy changes position 60 times over a backtest with a one-way cost of 0.15%. Roughly how much do costs drag on returns?</summary>

About 60 × 0.15% = 9% of capital in total (somewhat less in compounding terms when equity is below its start, more when above). That can easily turn a small gross edge into a net loss.

</details>

<details>
<summary>Two correct implementations of the same strategy give −22% and −29%. Is one of them wrong?</summary>

Not necessarily. Differences in fill price (open vs close), share rounding, whether the strategy starts already in a position, and how costs are applied all change the result. Investigate the gap, but expect approximate rather than exact agreement.

</details>

<details>
<summary>What does `self.I()` do in a backtesting.py strategy?</summary>

It registers an indicator: it computes the function over the full data once, then exposes only the values up to the current bar inside `next()` and plots the indicator on the chart. This keeps indicator calculation fast while preventing look-ahead in the trading logic.

</details>

## Related

- [[backtesting]]
- [[backtesting-pitfalls]]
- [[performance-metrics]]
- [[market-data-with-python]]
- [[moving-averages]]
- [[broker-apis-and-live-trading]]
