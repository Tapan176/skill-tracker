---
title: "Algo trading with Python"
summary: "The Python toolkit for systematic trading (pandas, numpy, matplotlib, yfinance, indicator libraries, backtesting.py, vectorbt, backtrader, broker SDKs) and the architecture of a trading bot: data, signal, risk, execution and monitoring."
parent: null
order: 130
level: intermediate
tags: [trading, python, algo-trading, pandas, automation]
updated: 2026-12-09
sources:
  - https://pandas.pydata.org/docs/
  - https://github.com/ranaroussi/yfinance
  - https://kernc.github.io/backtesting.py/
  - https://alpaca.markets/sdks/python/trading.html
  - https://www.sebi.gov.in/legal/circulars/feb-2025/safer-participation-of-retail-investors-in-algorithmic-trading_91614.html
---

## TL;DR

Python is the most common language for retail and research-level **algorithmic trading** because pandas and numpy make price data easy to manipulate and there are mature libraries for backtesting and broker access. Every trading bot, however simple, has the same five parts: **data** in, a **signal** that decides what you want to hold, a **risk** layer that sizes and vetoes orders, **execution** that talks to the broker, and **monitoring** that logs everything and can stop the bot. This roadmap section walks through them in order: [[market-data-with-python]], [[backtester-in-python]], then [[broker-apis-and-live-trading]]. Writing the code is the easy part; finding an edge that survives costs is the hard part.

## Explained simply

### The problem, before any jargon

Trading by hand has two weaknesses. You cannot watch prices all day, and you do not follow your own rules consistently: you hesitate, skip a trade after a loss, or buy too much after a win. Writing the rules down as a program fixes both. The program checks prices on schedule, applies the same rule every time, and never gets nervous.

That is **algorithmic trading**: trading by explicit rules that a program executes. Python is the most common language for it at the retail and research level, because its data libraries make price history easy to handle and there are ready-made tools for testing ideas and for talking to brokers.

The catch is that a program also makes mistakes consistently, and fast. A bug that buys ten times too much will do it every time the rule fires. So the real skill is not "write code that places orders". It is structuring the program so every decision can be tested on past data, every order passes safety checks, and a human can stop it instantly.

### The picture to keep in your head

Picture a tiny trading desk staffed by five people, each with one job and no authority over the others' jobs.

- A **data clerk** collects prices and also asks the broker "what do we actually hold right now?". Prices usually arrive as **bars**: one row per time period with open, high, low and close prices and volume (**OHLCV**). In Python these rows live in a pandas **DataFrame**, a table indexed by time. Garbage in here means garbage everywhere, so the clerk checks for gaps and obvious errors.
- An **analyst** looks only at the data up to now and says what position the desk *should* hold: "long 1 unit" or "flat" (nothing). That decision rule is the **signal**, or **strategy**. The analyst never touches the phone to the broker. Keeping the signal a **pure function** (same data in, same answer out, no side effects) means the exact same code can be tested on history and run live.
- A **risk manager** turns "be long" into a specific number of shares, and can veto anything: an order that is too large, a symbol not on the approved list, trading after a daily loss limit is hit. How many shares to buy is **position sizing**.
- A **trader** sends the approved order to the broker through its **API** (the broker's programmatic interface), and reports back what really happened: filled, partly filled or rejected. This is **execution**.
- A **supervisor** writes everything in a log, compares results with expectations, sends alerts, and has a red button that cancels open orders, closes positions and stops the desk: the **kill switch**. This is **monitoring**.

Before the desk ever uses real money, it rehearses on old prices. Running the rules over historical data to see what would have happened is a **backtest**. Running them live but with pretend money at a broker is **paper trading**.

### Step by step: one decision, from signal to order

Take the toy bot from this topic: a made-up stock, Rs 5,00,000 of capital, a rule that says "long when the 10-day average close is above the 50-day average, flat otherwise". An average over the last N closes is a **simple moving average (SMA)**.

1. **Data.** At the close on 11 March, the clerk appends that day's bar. The bot has fewer than 50 days of history for the first 49 bars, so until then the signal just returns "flat".
2. **Signal.** On 11 March the 10-day SMA rises above the 50-day SMA. The analyst's answer changes from flat to long.
3. **Wait one bar.** The decision used 11 March's closing price, which you only know once the day is over. So the order is executed at the next bar, 12 March. Acting on a price you could not yet have known is **look-ahead bias**, the most common way backtests lie, and the one-bar delay prevents it.
4. **Risk: how many shares?** The rule is "risk 1% of capital per trade, assuming the stop-loss is 5% below the entry price".
   - Money at risk: 1% of 5,00,000 = Rs 5,000.
   - Price on 12 March: Rs 1,603.24. Risk per share at a 5% stop: 0.05 × 1,603.24 = Rs 80.16.
   - Shares: 5,000 / 80.16 = 62.4, rounded down to **62**.
   - Hard limit check: 62 × 1,603.24 is about Rs 99,401, under the Rs 2,00,000 cap per stock. Approved.
5. **Execution.** The (paper) broker buys 62 shares at 1,603.24 and charges 0.1% in costs, about Rs 99.
6. **Monitoring.** The log records `2025-03-12 BUY 62 @ 1,603.24`.

Over the full 120-day sample the bot makes 5 orders and finishes with about Rs 4,96,090: a small loss. That is a realistic result for a simple rule on noisy data, and the point of the exercise: the framework works, but it does not create an edge on its own.

### Why the backtest and the live bot must share code

The most painful surprise in algo trading is a strategy that looked great in testing and loses live. A common reason is that the backtest and the live bot were two different programs, with slightly different rules, sizing or timing. Design it so only two parts swap between them: the data source (a historical file versus a live feed) and execution (a simulated broker versus the real API). The signal and risk code stay identical. Also include realistic **costs** (brokerage, taxes, the gap between the price you see and the price you get) in every backtest, because many strategies that win before costs lose after them.

### The toolkit in one line each

- **pandas** and **numpy**: tables of prices and fast maths. Almost everything else builds on them.
- **matplotlib**: charts of prices and of your account value over time (the **equity curve**).
- **yfinance**: free historical prices for learning, unofficial and sometimes gappy.
- **backtesting.py**, **vectorbt**, **backtrader**: ready-made backtesting frameworks, from simplest to most flexible.
- Broker SDKs such as Kite Connect, Alpaca and Interactive Brokers: live data and order placement, with rules set by each broker and regulator.

### How you will use this

- Write the signal first, as a function of past data only, and test it on years of history before writing any broker code.
- Put hard limits (maximum order value, maximum position, maximum daily loss) in a separate risk function that can refuse any order.
- At startup and regularly while running, ask the broker for actual cash, positions and open orders rather than trusting the bot's memory.
- Log every decision and every order, and build the kill switch before the first live trade.
- Move from backtest to paper trading to small real money, comparing each stage's results with the last.

## Core idea

**Algorithmic trading** means trading by explicit rules executed by a program (the concepts and strategy types are covered in [[algorithmic-trading]]). This page is about the *engineering*: which Python tools to use and how to structure a bot so it is testable and safe.

### The Python stack

| Layer | Library | What it does | Notes (as of late 2026) |
| --- | --- | --- | --- |
| Data handling | **pandas** | Time-indexed tables (`DataFrame`), resampling, rolling windows | The core of everything; see [[data-science/pandas-dataframes]] |
| Numerics | **numpy** | Fast arrays, maths, random numbers for simulations | |
| Charts | **matplotlib**, plotly, mplfinance | Equity curves, candlestick charts | |
| Free data | **yfinance** | Downloads Yahoo Finance prices (`yf.download`) | Unofficial, for learning and research only; check Yahoo's terms; data can have gaps |
| Broker data | Broker SDKs (Kite Connect, Alpaca, IBKR) | Live quotes, historical candles, order placement | Usually needs an account; may cost extra for data |
| Indicators | pandas itself, **TA-Lib**, pandas-ta, ta | RSI, MACD, ATR and hundreds more | Writing a few yourself first teaches you what they compute |
| Backtesting | **backtesting.py** | Simple event-driven backtests with an interactive plot | Easy to learn; single instrument per test |
| Backtesting | **vectorbt** | Very fast vectorised backtests and parameter sweeps | Great for research; steeper learning curve |
| Backtesting/live | **backtrader** | Event-driven framework with broker integrations | Mature but development has largely stalled |
| Execution | **alpaca-py**, **kiteconnect**, **ib_async** | Broker APIs for US and Indian markets | See [[broker-apis-and-live-trading]] |
| Scheduling | cron, APScheduler, systemd timers | Run jobs at market open/close | |
| Storage | CSV, Parquet, SQLite, PostgreSQL | Keep your own copy of data and every order | |

You do not need all of these. A solid beginner kit is pandas + numpy + matplotlib + one data source + one backtester + your broker's SDK.

### Architecture of a trading bot

```mermaid
flowchart LR
  D["Data: prices, positions"] --> S["Signal: target position"]
  S --> R["Risk: size, limits, kill switch"]
  R -->|"approved order"| X["Execution: broker API"]
  X -->|"fills, errors"| M["Monitoring: logs, alerts, P and L"]
  M -->|"halt"| R
  X --> D
```

1. **Data**: fetch bars or quotes, clean them, store them. Also fetch your *current state* from the broker (cash, positions, open orders); never assume your bot's memory is correct.
2. **Signal** (the **strategy**): a pure function from data up to now → desired position, e.g. "long 1 unit" or "flat". Keeping it pure (no side effects, no API calls) means the same code runs in the backtest and live.
3. **Risk**: converts the desired position into an order quantity using [[position-sizing]] rules, then applies hard limits: maximum order value, maximum position, maximum daily loss, allowed symbols, trading hours. It can refuse any order.
4. **Execution**: sends orders, handles rejections, partial fills and retries, and reconciles what the broker says actually happened.
5. **Monitoring**: logs every decision and order, tracks P&L against the backtest's expectations, sends alerts (email, Telegram), and includes a **kill switch** that cancels orders, flattens positions and stops the bot.

### Backtest and live should share code

The biggest source of "it worked in the backtest" surprises is that the backtest and the live bot are different programs. Design so the **signal** and **risk** functions are identical in both; only the data source and the execution layer are swapped (historical file + simulated broker in the backtest, live feed + real broker API live).

### Roadmap of this section

| Step | Topic | You will build |
| --- | --- | --- |
| 1 | [[market-data-with-python]] | Fetch, clean and resample OHLCV; compute returns, SMA, RSI and ATR from scratch |
| 2 | [[backtester-in-python]] | A vectorised SMA-crossover backtest with costs, then the same in backtesting.py |
| 3 | [[performance-metrics]] | CAGR, Sharpe, drawdown and trade statistics |
| 4 | [[broker-apis-and-live-trading]] | Paper orders via a broker API, risk checks, kill switch, logging, scheduling |

### Regulation in one paragraph

Automating your own trades is legal in India and the US, but brokers and regulators set conditions. In India, SEBI's circular of 4 February 2025 ("Safer participation of retail investors in algorithmic trading") created a framework in which API orders are tagged for exchange audit trails, retail API users must use a whitelisted **static IP**, and strategies above an exchange-set order-rate threshold (NSE uses 10 orders per second) must be registered; SEBI extended the deadline and phased it in, with full applicability from 1 April 2026. In the US, brokers apply their own API terms and risk checks under SEC Rule 15c3-5. Details are on [[broker-apis-and-live-trading]] and [[taxes-and-regulation]].

## Example

A complete (toy) bot in one file, using **synthetic** prices for a made-up NSE stock, so it runs offline. It shows the five components and the one-bar delay between deciding and executing. Needs Python 3.10+, numpy and pandas.

```python
import numpy as np
import pandas as pd

# 1. DATA: hypothetical daily closes for a made-up NSE stock (in INR)
rng = np.random.default_rng(3)
dates = pd.bdate_range("2025-01-01", periods=120)
bars = pd.DataFrame({"close": 1500 * np.exp(np.cumsum(rng.normal(0.001, 0.015, 120)))}, index=dates)

# 2. SIGNAL: pure function of past data -> target position (1 = long, 0 = flat)
def signal(history: pd.DataFrame) -> int:
    if len(history) < 50:
        return 0
    c = history["close"]
    return int(c.rolling(10).mean().iloc[-1] > c.rolling(50).mean().iloc[-1])

# 3. RISK: turn a target into a share quantity, with hard limits
CAPITAL = 500_000            # Rs 5 lakh
RISK_PER_TRADE = 0.01        # risk 1% of capital per trade
STOP_PCT = 0.05              # assumed 5% stop distance
MAX_POSITION_VALUE = 200_000 # never hold more than Rs 2 lakh in one stock

def size(target: int, price: float) -> int:
    if target == 0:
        return 0
    qty = int(CAPITAL * RISK_PER_TRADE / (price * STOP_PCT))   # Rs 5,000 risk / stop distance
    return min(qty, int(MAX_POSITION_VALUE // price))

# 4. EXECUTION: a paper broker that fills at the next bar's close with 0.1% cost
class PaperBroker:
    def __init__(self, cash):
        self.cash, self.qty, self.log = cash, 0, []
    def rebalance(self, when, target_qty, price, cost=0.001):
        delta = target_qty - self.qty
        if delta == 0:
            return
        self.cash -= delta * price + abs(delta) * price * cost
        self.qty = target_qty
        self.log.append(f"{when.date()} {'BUY ' if delta > 0 else 'SELL'} {abs(delta):>3} @ {price:,.2f}")

# 5. MONITORING: the loop, with logging of every decision
broker = PaperBroker(CAPITAL)
pending = None                                           # decision waiting for the next bar
for i in range(len(bars)):
    now, price = bars.index[i], bars["close"].iloc[i]
    if pending is not None:                              # execute yesterday's decision today
        broker.rebalance(now, size(pending, price), price)
        pending = None
    target = signal(bars.iloc[: i + 1])                  # decide using data up to today only
    if target != int(broker.qty > 0):                    # act only when the view changes
        pending = target

equity = broker.cash + broker.qty * bars["close"].iloc[-1]
for line in broker.log:
    print(line)
print(f"orders: {len(broker.log)}  final equity: Rs {equity:,.0f}")
```

Expected output:

```text
2025-03-12 BUY   62 @ 1,603.24
2025-04-03 SELL  62 @ 1,491.94
2025-05-07 BUY   66 @ 1,504.69
2025-05-13 SELL  66 @ 1,493.36
2025-05-30 BUY   65 @ 1,530.58
orders: 5  final equity: Rs 496,090
```

Walking through the first order:

- Risk per trade = 1% × Rs 5,00,000 = Rs 5,000.
- At Rs 1,603.24 with a 5% stop, risk per share = 0.05 × 1,603.24 = Rs 80.16.
- Quantity = 5,000 / 80.16 = 62.4 → 62 shares (round down). Position value = 62 × 1,603.24 ≈ Rs 99,401, under the Rs 2 lakh cap.
- The signal flipped on 11 March's close, and the order executed on 12 March: the one-bar delay that prevents look-ahead.

The result (a small loss after two whipsaws) is typical of a moving-average rule on a short, noisy sample, and is a good reminder that the framework is not the edge. To turn this toy into something real you would: replace the synthetic data with a broker or yfinance feed ([[market-data-with-python]]), test the signal properly over years of data ([[backtester-in-python]]), and replace `PaperBroker` with a real paper-trading API plus logging and a kill switch ([[broker-apis-and-live-trading]]).

## Pitfalls

- **Starting with the broker API.** Placing orders is the last step. Without a tested edge, automation only loses money faster.
- **Backtest and live code diverge.** Keep signal and risk logic in shared functions; swap only data and execution.
- **Trusting local state.** After a crash or restart, your variables are gone but your positions are not. Always fetch positions and open orders from the broker at start-up and reconcile.
- **No logging.** If you cannot reconstruct why the bot placed an order, you cannot debug it. Log inputs, decisions, orders, broker responses and errors with timestamps.
- **Using `yfinance` for live trading.** It is an unofficial scraper of Yahoo data, can break or rate-limit without notice, and Yahoo's terms restrict commercial use. Use broker or licensed data for anything live.
- **Floating-point and rounding issues.** Prices must respect the exchange **tick size** (on NSE it depends on the price band, e.g. Rs 0.01 for stocks below Rs 250 since June 2024 and larger ticks for high-priced stocks since April 2025; $0.01 for most US stocks above $1), quantities must be whole shares or multiples of the lot size for F&O.
- **Ignoring time zones and holidays.** Store timestamps in UTC or with explicit time zones (Asia/Kolkata, America/New_York) and use an exchange calendar.
- **Secrets in code.** Never hard-code API keys; load them from environment variables or a secrets manager, and never commit them to Git.

> **Note:** SEBI's own studies found that most individual F&O traders lost money (about 9 in 10 in FY2022 to FY2024). Automation removes some emotional mistakes but adds technical ones; it does not create an edge by itself.

## Revision questions

<details>
<summary>Name the five components of a trading bot and what each is responsible for.</summary>

Data (fetching and cleaning prices and current account state), signal (deciding the desired position from past data), risk (sizing and vetoing orders against hard limits), execution (sending orders to the broker and handling fills and errors), and monitoring (logging, alerts, P&L tracking and the kill switch).

</details>

<details>
<summary>Why should the signal be a pure function?</summary>

A pure function depends only on its inputs and has no side effects, so the same code gives the same answer in the backtest and live, is easy to unit-test, and cannot accidentally place orders or read future data from a global variable.

</details>

<details>
<summary>When would you pick vectorbt over backtesting.py, and vice versa?</summary>

vectorbt suits fast research and large parameter sweeps because it vectorises everything with numpy. backtesting.py suits learning and single-instrument strategies with clear `init`/`next` logic and a built-in interactive plot. Either way, verify results with an independent simple calculation.

</details>

<details>
<summary>Why should a bot fetch positions from the broker at start-up instead of relying on its own records?</summary>

The bot may have crashed, been restarted, or had orders filled, rejected or partly filled while it was offline, and positions can also change through manual trades or corporate actions. The broker's records are the truth; reconciling avoids duplicated or orphaned positions.

</details>

<details>
<summary>What does the one-bar delay between `signal()` and `rebalance()` in the example protect against?</summary>

Look-ahead bias. The signal uses the day's closing price, which is only known after the close, so the order is executed on the next bar. Executing on the same bar would assume you traded at a price you could not have acted on.

</details>

## Related

- [[algorithmic-trading]]
- [[market-data-with-python]]
- [[backtester-in-python]]
- [[broker-apis-and-live-trading]]
- [[backtesting]]
- [[python/dataclasses-typing]]
