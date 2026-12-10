---
title: "Market data with Python"
summary: "Getting OHLCV price data into pandas with yfinance, cleaning it, resampling daily bars to weekly, computing simple and log returns, and building SMA, EMA, RSI and ATR from scratch so you know exactly what each indicator does."
parent: algo-trading-python
order: 10
level: intermediate
tags: [trading, python, pandas, data, indicators]
updated: 2026-12-09
sources:
  - https://github.com/ranaroussi/yfinance
  - https://ranaroussi.github.io/yfinance/
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.resample.html
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.ewm.html
  - https://www.investopedia.com/terms/r/rsi.asp
  - https://www.investopedia.com/terms/a/atr.asp
---

## TL;DR

Price data usually arrives as **OHLCV** bars: open, high, low, close and volume per time period. In Python you load it into a pandas `DataFrame` indexed by timestamp (for learning, `yfinance` is the quickest source), then **clean** it (sort, de-duplicate, drop bad rows, check adjustments), **resample** it to the timeframe you need, compute **returns**, and add **indicators**. SMA, EMA, RSI and ATR are each only a few lines of pandas; writing them yourself once removes the mystery and lets you check library output.

## Explained simply

### The problem, before any jargon

Every trading idea you want to test starts with a table of past prices. That sounds simple, but the table you download is rarely ready to use. Rows can come in the wrong order or twice, a price can be missing, a stock split can make the price look like it crashed by half overnight, and you often need weekly numbers when you only have daily ones. Then, to test any idea, you need to turn raw prices into things like "how much did it move today" (returns) and "what is the recent trend" (indicators).

If you skip these steps or use a library you do not understand, a backtest can look brilliant for reasons that have nothing to do with your idea. This topic is the plumbing: get the prices into pandas, clean them, reshape them, and compute returns and four common indicators yourself so you know exactly what each number means.

### The picture to keep in your head

Think of a shop's sales ledger, one page per day.

- Each page records five things: the price of the first sale (**Open**), the highest and lowest sale prices (**High** and **Low**), the price of the last sale (**Close**), and how many items were sold (**Volume**). One such page is a **bar** (or **candle**), and the five fields together are called **OHLCV**.
- In Python the whole ledger becomes a pandas **DataFrame**: one row per day, the date as the row label (a **DatetimeIndex**), and one column per field.
- **Cleaning** is tidying the ledger: put pages in date order, throw out photocopied duplicates, cross out pages where something impossible is written (a High lower than the Close).
- **Resampling** is writing a weekly summary page from the daily pages. You cannot just average everything: the week's open is Monday's open, the week's high is the highest of the daily highs, and so on.
- A **return** is the percentage change from one page to the next.
- An **indicator** is a recipe applied to the ledger, such as "the average of the last 20 closes".

For learning, the quickest way to fill the ledger is **yfinance**, a free open-source library that downloads data from Yahoo Finance. It is fine for research, but it is unofficial, its data quality varies, and it is not a production feed. In the current version (yfinance 1.x as of late 2026), prices are **adjusted** for splits and dividends by default (`auto_adjust=True`), which means past prices are rescaled so a 2-for-1 split does not show up as a fake 50% crash.

### Step by step: one week of made-up bars

Take five days of an imaginary stock:

| Day | Open | High | Low | Close | Volume |
| --- | --- | --- | --- | --- | --- |
| Mon | 99 | 101 | 98 | 100 | 1,000 |
| Tue | 100 | 103 | 99.5 | 102 | 1,200 |
| Wed | 102 | 102.5 | 100 | 101 | 900 |
| Thu | 101.5 | 105 | 101 | 104 | 1,500 |
| Fri | 104 | 104.5 | 102 | 103 | 1,100 |

1. **Resample to one weekly bar.** Open = first open (99). High = highest high (105). Low = lowest low (98). Close = last close (103). Volume = sum (5,700). In pandas: `df.resample("W-FRI").agg({"Open": "first", "High": "max", "Low": "min", "Close": "last", "Volume": "sum"})`, where `"W-FRI"` means "weeks ending on Friday".

2. **Simple returns.** Today's close divided by yesterday's, minus 1. Tue: 102 / 100 − 1 = +2.00%. Wed: 101 / 102 − 1 = −0.98%. Thu: 104 / 101 − 1 = +2.97%. Fri: 103 / 104 − 1 = −0.96%. In pandas: `close.pct_change()`.

3. **Log returns.** The natural log of the same ratio: +1.98%, −0.99%, +2.93%, −0.97%. Add them up: about 2.956%. Now the week's simple return is 103 / 100 − 1 = 3%, and ln(1.03) is also 2.956%. That is the useful property: **log returns add up over time**, while simple returns have to be multiplied (compounded). For small moves the two are almost the same; for big ones they differ a lot (−50% simple is −69.3% in log terms).

4. **A 3-day simple moving average (SMA).** The average of the last three closes. Wed: (100 + 102 + 101) / 3 = 101.00. Thu: (102 + 101 + 104) / 3 = 102.33. Fri: (101 + 104 + 103) / 3 = 102.67. Mon and Tue have no value yet because there are not three closes; pandas shows NaN there. This start-up gap is called the **warm-up** period.

5. **A rough RSI.** Over Tue to Fri the price rose by 2 and 3 and fell by 1 and 1. Average gain over the four days = 5 / 4 = 1.25; average loss = 2 / 4 = 0.5. Their ratio RS = 2.5, and RSI = 100 − 100 / (1 + 2.5) = 71.4. A reading above 50 means recent gains were bigger than recent losses. (The real RSI uses 14 days and a special smoothing, explained below, but the arithmetic is the same.)

6. **True range** on Thursday: the biggest of High − Low (105 − 101 = 4), High minus the previous close (105 − 101 = 4) and Low minus the previous close (101 − 101 = 0), so 4. The extra two comparisons matter when a stock gaps: if yesterday closed at 100 and today trades only between 106 and 108, High − Low is 2, but the real move you lived through is 108 − 100 = 8.

### The four indicators in one sentence each

- **SMA(n)**: the plain average of the last n closes, `close.rolling(n).mean()`.
- **EMA(n)**: an average that weights recent closes more, with weight 2 / (n + 1) on the newest one, `close.ewm(span=n, adjust=False).mean()`. It reacts faster than the SMA.
- **RSI(n)**: compares the size of recent up-moves with recent down-moves on a 0 to 100 scale; around 30 or below suggests heavy recent selling, around 70 or above heavy buying.
- **ATR(n)**: the average true range, roughly "how far does this price typically move in a day, gaps included". It is often used to set stop distances.

RSI and ATR use **Wilder smoothing**, an exponential average with weight 1 / n (not 2 / (n + 1)), which is why the code uses `ewm(alpha=1/n)` rather than `span=n`. Use the wrong one and your numbers will not match charting platforms.

### Cleaning traps that quietly ruin results

- Filling a missing price with a *later* price (`bfill`) lets the future leak into the past, so a backtest "knows" things it could not have known.
- Forward-filling (`ffill`) is safer but invents zero-return days. Dropping the bad row is often cleaner.
- Mixing adjusted and unadjusted prices breaks everything around split and dividend dates. Know which one your `Close` column is.

### How you will use this

- Every backtest you write starts with a load, clean, resample pipeline like this one, and you should save the cleaned data (for example to Parquet) so results are reproducible.
- When your RSI or ATR differs from a broker chart, you can check the definition and smoothing instead of guessing.
- Returns are the input for risk numbers (volatility, drawdown) and for position sizing.
- A quick plot of the cleaned close catches split errors and bad ticks before they reach your strategy.

## Core idea

### The OHLCV bar

A **bar** (or **candle**, see [[candlestick-charts]]) summarises trading over one interval:

| Field | Meaning |
| --- | --- |
| **Open** | First traded price in the interval |
| **High** / **Low** | Highest and lowest traded prices |
| **Close** | Last traded price (for daily NSE bars, the official closing price is a weighted average of the last 30 minutes) |
| **Volume** | Number of shares or contracts traded |

In pandas the natural shape is one row per bar, a `DatetimeIndex`, and columns `Open, High, Low, Close, Volume`.

### Getting data with yfinance

**yfinance** is an open-source library that downloads data from Yahoo Finance's public endpoints. It is not affiliated with Yahoo, data quality varies, and Yahoo's terms limit use to personal purposes, so treat it as a learning and research tool, not a production feed. Key facts for yfinance 1.x (the current major version in late 2026):

- `yf.download(tickers, start, end, interval="1d")` returns a DataFrame.
- `auto_adjust=True` is the **default**: Open/High/Low/Close are adjusted for splits and dividends, and there is no separate `Adj Close` column. Pass `auto_adjust=False` to get raw prices plus `Adj Close`.
- Columns are a two-level **MultiIndex** (field, ticker) even for one ticker unless you pass `multi_level_index=False`.
- Ticker formats: US stocks and ETFs by plain symbol, indices with a caret (`^GSPC` for the S&P 500, `^NSEI` for Nifty 50), NSE stocks with a `.NS` suffix and BSE with `.BO`.
- Intraday intervals are limited in history (for example 1-minute bars only for recent days).

```python
import yfinance as yf

# Requires internet. Output varies with the date you run it, so none is shown here.
nifty = yf.download("^NSEI", start="2024-01-01", end="2025-01-01",
                    interval="1d", auto_adjust=True, multi_level_index=False, progress=False)
print(nifty.tail())          # flat columns: Open, High, Low, Close, Volume (order may vary)
nifty.to_parquet("nifty_2024.parquet")   # keep your own copy (needs pyarrow); re-downloads can differ
```

For live trading, use your broker's data (e.g. Kite Connect's historical API in India or Alpaca/IBKR in the US; see [[broker-apis-and-live-trading]]).

### Cleaning

Raw data commonly has: rows out of order, **duplicate** timestamps, missing values, bars where High is below Close (bad ticks), unadjusted **splits** (a sudden 50% "crash" on a 2-for-1 split day), and holidays or half-days. A cleaning function should sort, de-duplicate, drop or repair impossible bars, and then you should *plot* the data and eyeball it.

Do not fill gaps with future values (`bfill`), since that leaks the future into the past ([[backtesting-pitfalls]]). Forward-filling a missing close (`ffill`) is sometimes acceptable for valuation but creates fake zero-return days; dropping the row is often cleaner.

### Resampling

**Resampling** converts bars from one timeframe to another. Going from daily to weekly needs a different aggregation per column: first Open, max High, min Low, last Close, sum Volume. In pandas: `df.resample("W-FRI").agg({...})`. Common rule strings (pandas 2.2+): `"W-FRI"` weekly ending Friday, `"ME"` month-end (older pandas used `"M"`), `"15min"`, `"h"`.

### Returns

- **Simple return**: r_t = P_t / P_(t−1) − 1, in pandas `close.pct_change()`. Returns of a **portfolio** are the weighted sum of simple returns of its holdings.
- **Log return**: l_t = ln(P_t / P_(t−1)), in pandas `np.log(close).diff()`. Log returns **add up over time**: the total log return is the sum of daily log returns. Useful for statistics and for compounding maths.

They are close for small moves (a +1% simple return is +0.995% log) but differ for big ones (−50% simple is −69.3% log).

### Indicators from scratch

| Indicator | Definition | pandas |
| --- | --- | --- |
| **SMA(n)** simple moving average | Mean of last n closes | `close.rolling(n).mean()` |
| **EMA(n)** exponential moving average | Weighted average with weight α = 2/(n+1) on the newest close | `close.ewm(span=n, adjust=False).mean()` |
| **RSI(n)** relative strength index | 100 − 100 / (1 + avg gain / avg loss), using Wilder smoothing (α = 1/n) | `ewm(alpha=1/n, adjust=False)` on gains and losses |
| **ATR(n)** average true range | Wilder average of the true range: max(H − L, abs(H − prev C), abs(L − prev C)) | same Wilder `ewm` on the true range |

**Wilder smoothing** is an exponential average with α = 1/n, which J. Welles Wilder introduced with RSI and ATR in 1978. That is why RSI uses `alpha=1/n` and not `span=n`. More on interpretation in [[moving-averages]], [[momentum-indicators]] and [[volatility-indicators]].

```mermaid
flowchart LR
  A["Source: yfinance or broker API"] --> B["Raw OHLCV DataFrame"]
  B --> C["Clean: sort, dedupe, drop bad bars"]
  C --> D["Store: Parquet or CSV"]
  C --> E["Resample: daily to weekly"]
  C --> F["Returns: simple and log"]
  C --> G["Indicators: SMA, EMA, RSI, ATR"]
  F --> H["Backtest or signal"]
  G --> H
```

## Example

This runs **offline** on synthetic Nifty-like data with deliberately injected problems, then cleans it, resamples it and computes returns and indicators. Needs numpy and pandas 2.2 or later (tested with pandas 3.x).

```python
import numpy as np
import pandas as pd

# ---- 1. Make hypothetical daily OHLCV data (stand-in for yf.download output) ----
rng = np.random.default_rng(7)
dates = pd.bdate_range("2025-01-01", periods=260)             # ~1 year of weekdays
close = 22000 * np.exp(np.cumsum(rng.normal(0.0004, 0.01, len(dates))))  # Nifty-like level
open_ = close * (1 + rng.normal(0, 0.003, len(dates)))
high = np.maximum(open_, close) * (1 + rng.uniform(0, 0.006, len(dates)))
low = np.minimum(open_, close) * (1 - rng.uniform(0, 0.006, len(dates)))
vol = rng.integers(200_000, 400_000, len(dates))
df = pd.DataFrame({"Open": open_, "High": high, "Low": low, "Close": close, "Volume": vol}, index=dates)
df.index.name = "Date"

# Inject typical data problems
df = pd.concat([df, df.iloc[[10]]])        # a duplicated row
df.iloc[50, df.columns.get_loc("Close")] = np.nan   # a missing close
df = df.sample(frac=1, random_state=1)     # rows out of order

# ---- 2. Clean ----
def clean_ohlcv(raw: pd.DataFrame) -> pd.DataFrame:
    out = raw.sort_index()                                   # chronological order
    out = out[~out.index.duplicated(keep="last")]            # drop duplicate timestamps
    out = out.dropna(subset=["Close"])                       # drop rows with no close
    bad = (out["High"] < out[["Open", "Close"]].max(axis=1)) | (out["Low"] > out[["Open", "Close"]].min(axis=1))
    return out[~bad]                                         # drop impossible bars

print("raw rows:", len(df))
df = clean_ohlcv(df)
print("clean rows:", len(df), "| first:", df.index[0].date(), "| last:", df.index[-1].date())

# ---- 3. Resample daily -> weekly ----
weekly = df.resample("W-FRI").agg({"Open": "first", "High": "max", "Low": "min",
                                   "Close": "last", "Volume": "sum"}).dropna()
print("weekly bars:", len(weekly))
print(weekly.head(2).round(1))

# ---- 4. Returns ----
df["ret"] = df["Close"].pct_change()                    # simple return
df["logret"] = np.log(df["Close"]).diff()               # log return
total_simple = (1 + df["ret"]).prod() - 1               # compound the simple returns
total_log = np.exp(df["logret"].sum()) - 1              # or just add the log returns
print(f"total return via simple: {total_simple:.4%}  via log: {total_log:.4%}")

# ---- 5. Indicators from scratch ----
def sma(s, n): return s.rolling(n).mean()
def ema(s, n): return s.ewm(span=n, adjust=False).mean()
def rsi(close, n=14):
    delta = close.diff()
    gain = delta.clip(lower=0)                           # up moves, 0 otherwise
    loss = -delta.clip(upper=0)                          # down moves as positive numbers
    avg_gain = gain.ewm(alpha=1/n, adjust=False, min_periods=n).mean()   # Wilder smoothing
    avg_loss = loss.ewm(alpha=1/n, adjust=False, min_periods=n).mean()
    rs = avg_gain / avg_loss
    return 100 - 100 / (1 + rs)
def atr(df, n=14):
    prev_close = df["Close"].shift(1)
    tr = pd.concat([df["High"] - df["Low"],
                    (df["High"] - prev_close).abs(),     # gap up captured here
                    (df["Low"] - prev_close).abs()], axis=1).max(axis=1)   # gap down here
    return tr.ewm(alpha=1/n, adjust=False, min_periods=n).mean()

df["sma20"] = sma(df["Close"], 20)
df["ema20"] = ema(df["Close"], 20)
df["rsi14"] = rsi(df["Close"])
df["atr14"] = atr(df)
print(df[["Close", "sma20", "ema20", "rsi14", "atr14"]].tail(3).round(2))
```

Expected output:

```text
raw rows: 261
clean rows: 259 | first: 2025-01-01 | last: 2025-12-30
weekly bars: 53
               Open     High      Low    Close   Volume
Date                                                   
2025-01-03  22011.6  22193.3  21951.3  22032.1   759071
2025-01-10  21859.6  22043.3  21453.5  21870.4  1628160
total return via simple: -27.5889%  via log: -27.5889%
               Close     sma20     ema20  rsi14   atr14
Date                                                   
2025-12-26  15925.13  16523.17  16395.27  33.32  227.11
2025-12-29  15939.15  16460.54  16351.83  33.80  219.60
2025-12-30  15937.00  16409.84  16312.32  33.76  211.48
```

What to notice:

- 261 raw rows → 259 clean: one duplicate and one missing close were removed.
- The first weekly bar covers only 1 to 3 January 2025 (Wednesday to Friday), so its volume is about three days' worth. Partial first and last periods are normal after resampling.
- Compounding simple returns and summing log returns give the same total, as they must. (This synthetic series happened to fall about 28% over the year; it is random data.)
- Price is below both moving averages and RSI is about 34, consistent with a downtrend. The ATR of about 211 points means a typical daily range of roughly 211 / 15,937 ≈ 1.3% of price, which is what you would use to size a stop (see [[position-sizing]]).

### Checking one RSI value by hand

RSI with smoothed average gain 30 points and average loss 60 points: RS = 30 / 60 = 0.5, RSI = 100 − 100 / (1 + 0.5) = 100 − 66.7 = 33.3. A reading near 33 therefore means recent losses were about twice the size of recent gains.

### Same thing for US data

Nothing changes except the ticker and currency: `yf.download("^GSPC", ...)` for the S&P 500 index (or an S&P 500 ETF symbol), and indicator values are in index points or dollars.

## Pitfalls

- **Assuming `Close` is unadjusted (or adjusted).** In yfinance 1.x `auto_adjust=True` is the default, so `Close` is adjusted. Older tutorials use `Adj Close`, which only appears with `auto_adjust=False`. Know which you have; mixing them breaks backtests around splits and dividends.
- **MultiIndex surprise.** `df["Close"]` returns a DataFrame, not a Series, when columns are (field, ticker). Use `multi_level_index=False` for a single ticker, or select `df["Close"]["^NSEI"]`.
- **Time zones.** Intraday data has timezone-aware timestamps. Convert explicitly (`df.tz_convert("Asia/Kolkata")`) before comparing with market hours.
- **Using `bfill` or whole-sample statistics.** Both leak future information.
- **Indicator warm-up.** The first n − 1 SMA values are NaN, and EMA-based indicators take several times n bars to stabilise. Drop the warm-up period before trading signals or comparing with a charting platform.
- **Different RSI/ATR definitions.** Some libraries use an SMA instead of Wilder smoothing. Small differences from TradingView or your broker's chart are normal; big ones mean a bug.
- **Re-downloading instead of storing.** Free sources revise and occasionally lose history. Save a copy with the download date so backtests are reproducible.
- **Rate limits.** Hammering yfinance in a loop gets you blocked. Download in batches (`yf.download(["^NSEI", "^GSPC"])`) and cache.

> **Note:** Garbage in, garbage out. A one-minute look at a price chart of your cleaned data catches split errors and bad ticks that would otherwise quietly ruin a backtest.

## Revision questions

<details>
<summary>How do you resample daily OHLCV bars to weekly bars in pandas?</summary>

`df.resample("W-FRI").agg({"Open": "first", "High": "max", "Low": "min", "Close": "last", "Volume": "sum"})`. Each column needs its own aggregation: averaging prices would produce bars that never traded.

</details>

<details>
<summary>What is the difference between simple and log returns, and when is each convenient?</summary>

Simple return is P_t / P_(t−1) − 1; log return is ln(P_t / P_(t−1)). Simple returns aggregate across assets (a portfolio's return is the weighted sum), while log returns aggregate across time (the multi-period log return is the sum of single-period ones).

</details>

<details>
<summary>Why does the RSI code use `ewm(alpha=1/n)` rather than `ewm(span=n)`?</summary>

Wilder defined RSI with his own smoothing, which is an exponential average with α = 1/n. `span=n` gives α = 2/(n+1), a faster average, so the RSI would not match the standard definition or charting platforms.

</details>

<details>
<summary>What is the true range, and why is it better than High minus Low?</summary>

True range is the largest of High − Low, abs(High − previous Close) and abs(Low − previous Close). It includes overnight gaps, which High − Low ignores, so ATR reflects the full movement a position actually experienced.

</details>

<details>
<summary>What does `auto_adjust=True` do in `yf.download`, and why does it matter for backtests?</summary>

It adjusts Open, High, Low and Close for splits and dividends (and it is the default in current yfinance). Without adjustment, a 2-for-1 split looks like a 50% one-day crash and dividends create artificial drops, producing false signals and wrong returns.

</details>

## Related

- [[algo-trading-python]]
- [[backtester-in-python]]
- [[candlestick-charts]]
- [[momentum-indicators]]
- [[volatility-indicators]]
- [[data-science/pandas-dataframes]]
