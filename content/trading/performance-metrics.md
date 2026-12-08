---
title: "Performance metrics"
summary: "How to judge a backtest or live track record: CAGR, win rate, profit factor, expectancy, maximum drawdown, Sharpe, Sortino and Calmar ratios, with formulas, hand-worked numbers and a Python function that computes them all."
parent: backtesting
order: 20
level: intermediate
tags: [trading, backtesting, statistics, python, risk]
updated: 2026-12-08
sources:
  - https://www.investopedia.com/terms/s/sharperatio.asp
  - https://www.investopedia.com/terms/s/sortinoratio.asp
  - https://www.investopedia.com/terms/c/calmarratio.asp
  - https://www.investopedia.com/terms/m/maximum-drawdown-mdd.asp
  - https://papers.ssrn.com/abstract=2460551
---

## TL;DR

No single number tells you whether a strategy is good. Look at **return** (CAGR), **risk** (volatility, maximum drawdown), **risk-adjusted return** (Sharpe, Sortino, Calmar) and **trade quality** (win rate, average win and loss, profit factor, expectancy) together, and always compare against a buy-and-hold benchmark. A high win rate can still lose money; a high return can come with a drawdown you could never sit through; and any metric from a short or heavily tuned backtest is mostly noise.

## Core idea

Metrics come in two families: those computed from the **list of closed trades**, and those computed from the **equity curve** (account value sampled every day, week or month).

### Trade-based metrics

| Metric | Formula | What it tells you |
| --- | --- | --- |
| **Win rate** | winning trades / total trades | How often you are right. Meaningless on its own |
| **Average win / average loss** | mean P&L of winners; mean absolute P&L of losers | Size of typical outcomes |
| **Payoff ratio** | average win / average loss | Similar to the reward-to-risk ratio actually achieved |
| **Profit factor** | gross profit / gross loss (absolute) | Above 1 = profitable before anything else; 1.5+ is decent if the sample is large |
| **Expectancy** | (win rate × avg win) − (loss rate × avg loss) = total P&L / number of trades | Average amount made per trade; must be positive after costs |
| **Expectancy in R** | expectancy / average risk per trade | Edge per unit of risk; see [[risk-reward-and-expectancy]] |

A strategy with a 35% win rate can be excellent if winners are three times the size of losers; a 90% win rate can be terrible if the rare loss wipes out ten wins (typical of option-selling blow-ups).

### Equity-curve metrics

Let `V0` be starting equity, `VT` ending equity, and `r_t` the periodic (say daily) returns.

- **CAGR** (Compound Annual Growth Rate): the constant yearly rate that turns `V0` into `VT`: `CAGR = (VT / V0) ^ (1 / years) − 1`.
- **Annualised volatility**: standard deviation of periodic returns × √(periods per year). Use 252 trading days a year as the usual convention (NSE and NYSE each have roughly 245 to 252 trading days a year).
- **Drawdown**: how far equity is below its previous peak at each moment: `DD_t = V_t / max(V_0 … V_t) − 1`. **Maximum drawdown** (MDD) is the worst value. **Drawdown duration** is how long it took to recover to a new high.
- **Sharpe ratio**: average excess return per unit of total volatility: `Sharpe = mean(r_t − r_f) / std(r_t − r_f) × √252`, where `r_f` is the per-period **risk-free rate** (for example a Treasury bill yield, or Indian T-bill yield).
- **Sortino ratio**: like Sharpe but only penalises downside volatility: `Sortino = annualised mean excess return / annualised downside deviation`, where the **downside deviation** is `√(mean(min(r_t − target, 0)²))`.
- **Calmar ratio**: `CAGR / |max drawdown|`, traditionally measured over the last 36 months. It answers "how much annual return do I get per unit of worst pain?".
- **Exposure**: share of time the strategy holds a position. A strategy with 30% exposure and the same return as buy-and-hold carries less market risk.

| Ratio | Rough interpretation (daily data, long backtest) |
| --- | --- |
| Sharpe < 0.5 | Weak; a broad equity index has historically often been around 0.3 to 0.6 |
| Sharpe 0.5 to 1 | Reasonable |
| Sharpe 1 to 2 | Very good, and rare after costs |
| Sharpe > 3 | Usually a bug (look-ahead) or a very short sample |

These ranges are rules of thumb, not standards. Bailey and López de Prado's **Deflated Sharpe Ratio** (2014) adjusts the Sharpe ratio for how many strategies were tried and for non-normal returns, which is why a high Sharpe from a heavily optimised backtest deserves suspicion.

### Drawdown arithmetic

Losses and gains are not symmetric. After a drawdown of D, you need a gain of D / (1 − D) to get back:

| Drawdown | Gain needed to recover |
| --- | --- |
| −10% | +11.1% |
| −25% | +33.3% |
| −50% | +100% |
| −75% | +300% |

```mermaid
flowchart LR
  T["Trade list"] --> W["Win rate, avg win and loss"]
  T --> PF["Profit factor"]
  T --> EX["Expectancy"]
  E["Equity curve"] --> C["CAGR"]
  E --> V["Volatility"]
  E --> DD["Max drawdown"]
  C --> CAL["Calmar = CAGR / MaxDD"]
  DD --> CAL
  V --> SH["Sharpe"]
  E --> SO["Sortino via downside deviation"]
```

## Explained simply

Think of judging a cricket batter.

- **Win rate** is how often they score at least 30. A batter who scores 31 every innings and one who scores 0, 0, 0, then 200 have very different win rates but similar totals.
- **Expectancy** is their batting average: runs per innings. That is what actually wins matches.
- **Profit factor** is runs scored divided by runs "given away" through dismissals and dot balls.
- **Maximum drawdown** is their worst slump. Would the selectors (or you) keep faith during it?
- **Sharpe** is consistency: steady 40s score higher than wild swings between 0 and 100 with the same average.
- **Sortino** forgives a batter for being "inconsistent" upward (big centuries) and only counts the bad innings.
- **Calmar** compares the average season's runs with the worst slump.

You would never pick a batter on one stat, and the same holds for strategies.

## Example

### By hand: ten trades in INR

Hypothetical closed trades (Rs): +4,000, −2,000, −2,000, +6,000, −2,000, +3,000, −2,000, −2,000, +8,000, −2,000.

- Winners: 4 trades, gross profit = 4,000 + 6,000 + 3,000 + 8,000 = Rs 21,000. Average win = 21,000 / 4 = Rs 5,250.
- Losers: 6 trades, gross loss = 6 × 2,000 = Rs 12,000. Average loss = Rs 2,000.
- Win rate = 4 / 10 = 40%.
- Profit factor = 21,000 / 12,000 = 1.75.
- Expectancy = 0.40 × 5,250 − 0.60 × 2,000 = 2,100 − 1,200 = Rs 900 per trade (= net 9,000 / 10 trades).
- If each trade risked Rs 2,000 (1R), expectancy = 900 / 2,000 = +0.45R per trade.

A 40% win rate, yet clearly profitable, because the payoff ratio is 5,250 / 2,000 = 2.6. With only ten trades, though, this proves very little; two fewer winners would flip it to a loss.

### By hand: equity-curve metrics (USD)

A hypothetical S&P 500 strategy grows $10,000 to $13,310 in exactly 3 years, with a peak of $14,000 along the way and a later trough of $11,200.

- CAGR = (13,310 / 10,000)^(1/3) − 1 = 1.331^(0.3333) − 1 = 1.10 − 1 = 10.0%.
- Max drawdown = 11,200 / 14,000 − 1 = −20.0%.
- Calmar = 10.0% / 20.0% = 0.50.
- If annualised volatility was 14% and the risk-free rate 4%, Sharpe ≈ (10% − 4%) / 14% ≈ 0.43. (Using CAGR here is a shortcut; the proper Sharpe uses the mean of periodic excess returns.)

### In Python

This computes every metric from a trade list and from a **synthetic** daily equity curve (3 years, Rs 10 lakh start). Needs numpy and pandas; no internet.

```python
import numpy as np
import pandas as pd

# ---- Part A: trade-level metrics from a list of closed trades (INR P&L) ----
pnl = pd.Series([4000, -2000, -2000, 6000, -2000, 3000, -2000, -2000, 8000, -2000])

wins, losses = pnl[pnl > 0], pnl[pnl < 0]
win_rate = len(wins) / len(pnl)
profit_factor = wins.sum() / -losses.sum()
expectancy = pnl.mean()                                  # average P&L per trade
avg_win, avg_loss = wins.mean(), -losses.mean()
print(f"trades={len(pnl)} win rate={win_rate:.0%} profit factor={profit_factor:.2f} "
      f"expectancy=Rs {expectancy:,.0f}/trade avg win={avg_win:,.0f} avg loss={avg_loss:,.0f}")

# ---- Part B: return-based metrics from a daily equity curve ----
def performance(equity: pd.Series, rf_annual: float = 0.0, periods: int = 252) -> pd.Series:
    rets = equity.pct_change().dropna()
    years = len(rets) / periods
    cagr = (equity.iloc[-1] / equity.iloc[0]) ** (1 / years) - 1
    vol = rets.std() * np.sqrt(periods)
    excess = rets - rf_annual / periods                      # daily excess return
    sharpe = excess.mean() / excess.std() * np.sqrt(periods)
    downside = np.sqrt((np.minimum(excess, 0) ** 2).mean()) * np.sqrt(periods)  # target = rf
    sortino = excess.mean() * periods / downside
    drawdown = equity / equity.cummax() - 1                  # 0 at new highs, negative below
    max_dd = drawdown.min()
    calmar = cagr / abs(max_dd)
    return pd.Series({"CAGR": cagr, "Volatility": vol, "Sharpe": sharpe, "Sortino": sortino,
                      "Max drawdown": max_dd, "Calmar": calmar})

rng = np.random.default_rng(4)
dates = pd.bdate_range("2022-01-03", periods=756)             # ~3 years of trading days
daily = rng.normal(0.0005, 0.01, len(dates))                  # hypothetical daily returns
equity = pd.Series(1_000_000 * np.cumprod(1 + daily), index=dates)   # start with Rs 10 lakh
# prepend the starting value so the first day's return is counted
equity = pd.concat([pd.Series([1_000_000.0], index=[dates[0] - pd.offsets.BDay()]), equity])

m = performance(equity, rf_annual=0.065)                     # 6.5% hypothetical risk-free rate
print(f"final equity: Rs {equity.iloc[-1]:,.0f}")
print(m.round(3).to_string())
```

Expected output:

```text
trades=10 win rate=40% profit factor=1.75 expectancy=Rs 900/trade avg win=5,250 avg loss=2,000
final equity: Rs 1,418,620
CAGR            0.124
Volatility      0.161
Sharpe          0.401
Sortino         0.572
Max drawdown   -0.272
Calmar          0.454
```

Checking the numbers:

- CAGR: (14,18,620 / 10,00,000)^(1/3) − 1 = 1.4186^(0.333) − 1 ≈ 12.4%.
- Max drawdown: in this run equity peaked at about Rs 16.31 lakh (May 2023) and fell to about Rs 11.87 lakh (October 2023): 11.87 / 16.31 − 1 ≈ −27.2%. A 12% a year strategy still had a 27% fall; could you have held through it?
- Sharpe: the annualised mean daily return here was about 12.95%, minus the 6.5% risk-free rate, divided by 16.1% volatility: (12.95 − 6.5) / 16.1 ≈ 0.40. With a risk-free rate of 0 it would look much better, so always state the rate you used.
- Calmar: 0.124 / 0.272 ≈ 0.45.

A sobering experiment: keep the exact same return process (mean 0.05% and standard deviation 1% per day) and change only the random seed from 1 to 8. When this page was written, the 3-year CAGR ranged from −13.1% (seed 7) to +27.5% (seed 3). The "strategy" was identical; only luck differed. Three years of data cannot reliably separate skill from luck at these levels of volatility.

For a backtest, the libraries do this for you: backtesting.py's `Backtest.run()` returns CAGR, Sharpe, Sortino, Calmar, max drawdown, win rate, profit factor and expectancy (see [[backtester-in-python]]). Know the formulas anyway, because libraries differ in details such as the risk-free rate, annualisation and whether they use arithmetic or geometric means.

## Pitfalls

- **Judging by win rate.** High win-rate strategies often hide rare, huge losses. Always pair win rate with payoff ratio or expectancy.
- **Ignoring the risk-free rate.** In India, a risk-free rate around 6 to 7% (illustrative) means a strategy returning 8% with high volatility is barely compensated. State the rate you used.
- **Annualising carelessly.** Daily returns use √252, weekly √52, monthly √12. Mixing them produces nonsense. Annualising a three-week track record is meaningless.
- **Trusting a Sharpe from a short or optimised sample.** Sharpe estimates are noisy; a few months of data or a heavily tuned backtest can show a high Sharpe by chance.
- **Sharpe treats upside and downside the same.** Use Sortino and max drawdown too. Conversely, Sharpe can look fine for strategies that sell options and occasionally lose massively, because the tail loss has not happened yet in the sample.
- **Forgetting drawdown duration.** A 20% drawdown that lasts three years is psychologically and financially harder than one that recovers in two months.
- **No benchmark.** Compare to buying and holding Nifty 50 or the S&P 500 over the same period, with similar costs.
- **Comparing gross and net numbers.** Make sure every metric is after costs and, ideally, after tax.

> **Note:** Before trading a strategy, write down the worst drawdown and the losing streak you expect, based on the backtest. Live results outside that range are your signal to stop and re-examine, not to increase size.

## Revision questions

<details>
<summary>Why can a strategy with a 40% win rate be profitable while one with 80% loses money?</summary>

Profitability depends on expectancy, not win rate: expectancy = win rate × average win − loss rate × average loss. A 40% strategy whose winners are 2.6 times its losers has positive expectancy, while an 80% strategy whose occasional loss is ten times its typical win has negative expectancy.

</details>

<details>
<summary>Define maximum drawdown and compute it for a peak of Rs 5,00,000 followed by a trough of Rs 3,50,000.</summary>

Maximum drawdown is the largest peak-to-trough fall in equity, as a fraction of the peak. Here it is 3,50,000 / 5,00,000 − 1 = −30%. Recovering requires a 0.30 / 0.70 ≈ 42.9% gain.

</details>

<details>
<summary>What is the difference between the Sharpe and Sortino ratios?</summary>

Both divide average excess return by a measure of risk. Sharpe uses the standard deviation of all returns, so it penalises large gains as much as large losses. Sortino uses downside deviation (only returns below the target), so it penalises only harmful volatility.

</details>

<details>
<summary>A strategy grew $20,000 to $29,282 in 4 years with a maximum drawdown of 25%. What are its CAGR and Calmar ratio?</summary>

CAGR = (29,282 / 20,000)^(1/4) − 1 = 1.4641^(0.25) − 1 = 1.10 − 1 = 10%. Calmar = 10% / 25% = 0.4.

</details>

<details>
<summary>Give the formula for profit factor and say what a value of 0.9 means.</summary>

Profit factor = gross profit / gross loss (both as positive numbers). A value of 0.9 means the strategy lost Rs 1 for every Rs 0.90 it made, so it is unprofitable overall.

</details>

<details>
<summary>Why should you be suspicious of a daily-data backtest with a Sharpe ratio of 4?</summary>

Sustained Sharpe ratios that high are extremely rare for strategies a retail trader can run after costs. It more often signals look-ahead bias, unrealistic fills or costs, a very short sample, or heavy optimisation (many trials), which the Deflated Sharpe Ratio is designed to correct for.

</details>

## Related

- [[backtesting]]
- [[backtesting-pitfalls]]
- [[risk-reward-and-expectancy]]
- [[trading-journal]]
- [[risk-management]]
- [[data-science/descriptive-statistics]]
