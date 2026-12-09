---
title: "Building a backtester in Python"
summary: "A vectorised SMA-crossover backtest in pandas with transaction costs and the one-bar shift that prevents look-ahead bias, then the same strategy in backtesting.py, and how to read and sanity-check the results."
parent: algo-trading-python
order: 20
level: intermediate
tags: [trading, python, backtesting, pandas]
updated: 2026-12-09
sources:
  - https://kernc.github.io/backtesting.py/
  - https://kernc.github.io/backtesting.py/doc/backtesting/backtesting.html
  - https://pandas.pydata.org/docs/reference/api/pandas.Series.shift.html
  - https://www.investopedia.com/terms/b/backtesting.asp
---

## TL;DR

A **vectorised backtest** computes a position for every bar, multiplies it by the next bar's return, subtracts costs whenever the position changes, and compounds the result into an equity curve: about ten lines of pandas. The single most important line is `signal.shift(1)`, which makes you trade *after* the signal is known. Then rebuild the same strategy in an **event-driven** library such as **backtesting.py** to get realistic order handling and a full statistics report, and check that both versions roughly agree. On the synthetic data used here, the classic 20/50 moving-average crossover loses to buy-and-hold, which is a useful lesson in itself.

## Explained simply

### The problem, before any jargon

You have a trading idea, for example "own the stock when its short-term average price is above its long-term average, otherwise hold cash". Before risking money, you want to know how that rule would have done in the past. Doing it by hand on a spreadsheet for six years of daily prices is slow and error-prone. A **backtester** is a program that replays history, applies your rule day by day, and reports what your money would have become.

The hard part is not the arithmetic. It is making sure the program only uses information you would really have had at each moment. A backtester can very easily "trade" on today's closing price using a signal that was only known *after* that close. The result looks great and is completely fake. That mistake is called **look-ahead bias**, and most of this topic is about avoiding it and about counting trading costs honestly.

### The picture to keep in your head

Picture a **flipbook** with one page per trading day, each page showing that day's price.

- A **vectorised backtest** lays **every page out on the table at once** and, with one sweep of a ruler, marks "in" or "out" on each page according to your rule. In code, that means working on whole columns of a pandas table at once (no loop over days). It is fast, but because every page is visible, it is easy to use tomorrow's page while marking today's.
- The fix is a discipline: **slide your mark one page to the right**. If the rule says "in" at Monday's close, you can first earn Tuesday's price move. In pandas that is one line, `signal.shift(1)`.
- An **event-driven backtest** flips the book **one page at a time with the future pages covered**. It is slower, but you physically cannot peek. The library used in this topic, **backtesting.py**, works this way: your code's `next()` method is called once per day and only sees data up to that day.

Terms you will need:

- A **bar** is one row of price data for a period (here one day), usually with Open, High, Low, Close and Volume.
- A **simple moving average**, **SMA(n)**, is the average of the last n closing prices.
- The **signal** is what your rule says at each close (1 = want to own, 0 = want cash). The **position** is what you actually hold during the next bar.
- **Costs** (commission plus **slippage**, the gap between the price you expected and the price you got) are charged whenever the position changes. They are often written in **basis points** (bps): 10 bps = 0.10%.
- The **equity curve** is the value of your account over time, starting at 1.0 (meaning "100% of starting money").

### Step by step: a seven-day backtest by hand

Use closing prices 100, 99, 98, 103, 104, 102, 100. The rule: want to own when SMA(2) > SMA(3). Each change of position costs 0.1% (10 bps). The daily **return** is today's close divided by yesterday's, minus 1.

| Day | Close | SMA(2) | SMA(3) | Signal | Position (signal shifted) | Return | Cost | Net | Equity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 100 | | | 0 | 0 | 0 | 0 | 0 | 1.0000 |
| 1 | 99 | 99.5 | | 0 | 0 | -1.00% | 0 | 0 | 1.0000 |
| 2 | 98 | 98.5 | 99.00 | 0 | 0 | -1.01% | 0 | 0 | 1.0000 |
| 3 | 103 | 100.5 | 100.00 | 1 | 0 | +5.10% | 0 | 0 | 1.0000 |
| 4 | 104 | 103.5 | 101.67 | 1 | 1 | +0.97% | 0.10% | +0.87% | 1.0087 |
| 5 | 102 | 103.0 | 103.00 | 0 | 1 | -1.92% | 0 | -1.92% | 0.9893 |
| 6 | 100 | 101.0 | 102.00 | 0 | 0 | -1.96% | 0.10% | -0.10% | 0.9883 |

Walk through it:

1. **Days 0 to 2:** not enough history for both averages, or the short one is below, so the signal is 0.
2. **Day 3:** the price jumps from 98 to 103, which *causes* SMA(2) to rise above SMA(3). The signal turns 1, but only at the close, after that 5.10% move already happened. The position for day 3 is still yesterday's signal, 0.
3. **Day 4:** now you own it. You earn +0.97% and pay 0.10% to enter: net +0.87%.
4. **Day 5:** the averages are equal (103.0 = 103.0), "greater than" is false, so the signal goes to 0. You still hold during day 5 and lose 1.92%.
5. **Day 6:** you are out, but you pay 0.10% to exit. Final equity: 0.9883, a 1.2% loss.

Now remove the shift, so the position equals the signal on the same day. Day 3's +5.10% is suddenly "earned", and the final equity becomes about 1.0592, a 5.9% gain. The rule did not change; only the timing cheat did. That is look-ahead bias in seven rows.

### What the costs line is doing

`position.diff().abs()` is 1 on every day the position changes (an entry or an exit) and 0 otherwise. Multiplying by the cost rate charges you exactly once per change. In the topic's six-year example the rule changes position 42 times (21 entries, 21 exits); at 0.10% each that is roughly 4.2% of capital lost to costs, which is enough to turn a small edge into a loss.

### Why build it twice

The vectorised version assumes you trade at the close, always get filled, and can buy fractions of a share. backtesting.py fills orders at the **next bar's open** by default, buys whole shares only, and handles stop-losses and position sizes. So two honest implementations of the same rule give somewhat different numbers (in this topic, about -29% versus -22.5%). If they tell a *wildly* different story, one of them has a bug. Agreement between the two is a cheap sanity check.

### Reading the results without fooling yourself

- Always print **buy-and-hold** (just owning the stock the whole time) next to the strategy. In this topic's synthetic data the crossover loses to it.
- **Maximum drawdown** is the worst fall from a previous peak; it tells you how painful the strategy was to live with.
- A **parameter sweep** (trying many average lengths and keeping the best) always finds something that looks good on the data it searched. Treat that as a hypothesis and test it on later data.

### How you will use this

- Prototype any rule-based idea in ten lines of pandas before investing more time.
- Suspicious result? Remove the `shift(1)` on purpose: if results improve further, you know where a leak would come from.
- Include costs from the very first run, starting around 10 bps per side for liquid large-cap stocks.
- Port promising ideas to an event-driven library for realistic fills, stops and a full statistics report.
- Keep the benchmark, the cost assumption and the date range next to every number you quote.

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
