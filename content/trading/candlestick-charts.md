---
title: "Candlestick charts"
summary: "How a candlestick encodes open, high, low and close for one period: the body, the wicks, colours, what long and short candles say about buyers and sellers, gaps, and how the same move looks on different timeframes."
parent: technical-analysis
order: 10
level: beginner
tags: [trading, technical-analysis, candlesticks, charts]
updated: 2026-12-08
sources:
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/candlestick-charts/introduction-to-candlesticks
  - https://chartschool.stockcharts.com/table-of-contents/chart-analysis/chart-types/candlestick-charts
  - https://in.tradingview.com/support/solutions/43000745269
  - https://www.aaii.com/journal/article/introduction-to-candlestick-charting
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.resample.html
  - https://support.zerodha.com/category/trading-and-markets/trading-faqs/general/articles/closing-auction-session
---

## TL;DR

A **candlestick** is a picture of four prices for one period of time: the **open**, **high**, **low** and **close** (**OHLC**). The thick part, the **body**, spans open to close; the thin lines, the **wicks** (or shadows), reach the high and the low. A candle is usually green (or hollow) when the close is above the open and red (or filled) when it is below. Reading candles is about asking who controlled the period (buyers or sellers), how strongly, and where price was rejected. A candle's meaning depends heavily on its **timeframe** and on where it appears, so never read one in isolation.

## Core idea

### Where candlesticks come from

Candlestick charts were developed by Japanese rice traders, most famously associated with Munehisa Homma in 18th-century Japan, and were popularised in the West by Steve Nison's 1991 book *Japanese Candlestick Charting Techniques*. Today they are the default chart type on almost every platform (TradingView, broker terminals such as Zerodha Kite, Upstox, Interactive Brokers).

### The four prices (OHLC)

For any period (1 minute, 1 day, 1 week):

| Term | Meaning |
| --- | --- |
| **Open** | First traded price of the period |
| **High** | Highest traded price of the period |
| **Low** | Lowest traded price of the period |
| **Close** | Last traded price of the period. For daily NSE equities the official close is not simply the last trade (see the note under Pitfalls); most charts show that official value |
| **Volume** | Number of shares or contracts traded in the period (shown as bars under the chart) |

### Anatomy of a candle

```mermaid
flowchart TB
  subgraph Bullish["Bullish candle (close above open)"]
    BH["High = top of upper wick"] --> BC["Close = top of body"]
    BC --> BO["Open = bottom of body"]
    BO --> BL["Low = bottom of lower wick"]
  end
  subgraph Bearish["Bearish candle (close below open)"]
    RH["High = top of upper wick"] --> RO["Open = top of body"]
    RO --> RC["Close = bottom of body"]
    RC --> RL["Low = bottom of lower wick"]
  end
```

- **Real body**: the rectangle between open and close. Its size is |close − open|.
- **Upper wick (upper shadow)**: from the top of the body to the high = high − max(open, close).
- **Lower wick (lower shadow)**: from the bottom of the body to the low = min(open, close) − low.
- **Range**: high − low, the full height of the candle.
- **Colour**: **bullish** candle when close > open (green or white/hollow); **bearish** when close < open (red or black/filled). Colours are a platform setting, so check yours.

> **Note:** Colour compares the close with *this candle's own open*, not with yesterday's close. A stock can close up 2% on the day and still print a red candle if it opened even higher (a **gap up** that faded). Some platforms (for example TradingView's "Hollow candles" type) colour by change from the previous close instead.

```chart
title: Anatomy of a candle
caption: Green (bullish) closes above its open, so the open is the bottom of the body. Red (bearish) closes below its open, so the open is the top.
columns: 2
panels:
  - title: Bullish candle
    height: 230
    candles: [[100,112,95,108]]
    marks:
      - { at: 0, price: 112, text: High }
      - { at: 0, price: 110, text: Upper wick }
      - { at: 0, price: 108, text: Close }
      - { at: 0, price: 104, text: Body }
      - { at: 0, price: 100, text: Open }
      - { at: 0, price: 97.5, text: Lower wick }
      - { at: 0, price: 95, text: Low }
  - title: Bearish candle
    height: 230
    candles: [[108,112,95,100]]
    marks:
      - { at: 0, price: 112, text: High }
      - { at: 0, price: 110, text: Upper wick }
      - { at: 0, price: 108, text: Open }
      - { at: 0, price: 104, text: Body }
      - { at: 0, price: 100, text: Close }
      - { at: 0, price: 97.5, text: Lower wick }
      - { at: 0, price: 95, text: Low }
```


### Reading what a candle says

| Candle shape | What happened | Typical reading |
| --- | --- | --- |
| Long green body, small wicks | Buyers pushed price up from open to near the high and held it | Strong buying pressure |
| Long red body, small wicks | Sellers pushed price down and kept it near the low | Strong selling pressure |
| **Marubozu** (body with almost no wicks) | Open and close are at the extremes | One side in full control |
| Small body, long wicks both sides (**spinning top**) | Big moves both ways, ended near where it started | Indecision |
| Long lower wick, small body near the top | Sellers drove price down, buyers pushed it back up | Buyers rejected lower prices |
| Long upper wick, small body near the bottom | Buyers drove price up, sellers pushed it back down | Sellers rejected higher prices |
| **Doji** (open ≈ close) | Neither side won by the close | Indecision; matters most after a strong move |

A useful single number is **where the close sits within the range**: (close − low) / (high − low). A value near 1 means the close was near the high (buyers won the period); near 0 means sellers won.

### Gaps

A **gap** is a price area where no trading happened between one candle and the next, for example when the open is above the previous candle's high. Gaps are common on daily charts of stocks (overnight news, results) and rare on 24-hour markets like major forex pairs or crypto. Indian and US stocks also have pre-open sessions that set the opening price, so the first candle of a day can open well away from the previous close.

### Timeframes change the picture

A candle is just an aggregation. Six 5-minute candles make two 15-minute candles, which are part of one hourly candle, and so on. The rules for building a higher-timeframe candle are always:

- open = open of the **first** smaller candle
- high = **maximum** of the highs
- low = **minimum** of the lows
- close = close of the **last** smaller candle
- volume = **sum** of the volumes

So a bullish daily candle can contain a sharp intraday sell-off that you would only see on the 5-minute chart. Pick the timeframe that matches your holding period (see [[multi-timeframe-analysis]]).

### Bars versus candles

An **OHLC bar** shows exactly the same four prices: a vertical line from low to high, a small tick to the left for the open and one to the right for the close. Candles and bars contain identical information; candles are simply easier to read at a glance because the body is filled and coloured.

## Explained simply

Think of a day at a stall selling mangoes.

- In the morning the first mango sells for ₹100 (**open**).
- By noon a rush of buyers pushes the price up to ₹120 (**high**).
- In the afternoon a truck of fresh mangoes arrives and the price drops to ₹95 (**low**).
- By evening the last mango sells for ₹115 (**close**).

The candle for the day has a green body from ₹100 to ₹115 (buyers won overall), an upper wick to ₹120 (buyers couldn't hold the very top) and a lower wick to ₹95 (sellers briefly took control but were overwhelmed). In one glance you know the day's story: volatile, but the buyers finished ahead.

The wicks are the most interesting part. A long wick means "price went there, but the market rejected it". The body says "this is where the fight actually ended".

## Example

### Worked numbers: one daily candle, two markets

**Indian stock (hypothetical, INR):** open ₹1,500, high ₹1,540, low ₹1,490, close ₹1,532.

- Body = 1,532 − 1,500 = **₹32** (bullish, since close > open)
- Upper wick = 1,540 − max(1,500, 1,532) = 1,540 − 1,532 = **₹8**
- Lower wick = min(1,500, 1,532) − 1,490 = 1,500 − 1,490 = **₹10**
- Range = 1,540 − 1,490 = **₹50**
- Close location = (1,532 − 1,490) / 50 = 42 / 50 = **0.84**, so the close was in the top fifth of the range: buyers in control.

**US stock (hypothetical, USD):** open $210.00, high $211.50, low $203.00, close $204.00.

- Body = |204.00 − 210.00| = **$6.00** (bearish)
- Upper wick = 211.50 − 210.00 = **$1.50**
- Lower wick = 204.00 − 203.00 = **$1.00**
- Range = **$8.50**; close location = (204.00 − 203.00) / 8.50 ≈ **0.12**: sellers in control most of the day.

### Python: measuring candles and building a higher timeframe

```python
import pandas as pd
pd.set_option("display.width", 120); pd.set_option("display.max_columns", 20)

# Six hypothetical 5-minute candles for a stock on NSE (prices in INR)
idx = pd.date_range("2026-12-01 09:15", periods=6, freq="5min")
m5 = pd.DataFrame({
    "open":   [1500.0, 1504.0, 1509.5, 1507.0, 1502.0, 1505.5],
    "high":   [1506.0, 1511.0, 1512.0, 1508.0, 1507.0, 1514.0],
    "low":    [1498.0, 1503.0, 1505.0, 1499.0, 1500.5, 1504.0],
    "close":  [1504.0, 1509.5, 1507.0, 1502.0, 1505.5, 1513.0],
    "volume": [42000, 31000, 27000, 35000, 22000, 39000],
}, index=idx)

# Anatomy of each candle
m5["body"] = (m5["close"] - m5["open"]).abs()
m5["upper_wick"] = m5["high"] - m5[["open", "close"]].max(axis=1)
m5["lower_wick"] = m5[["open", "close"]].min(axis=1) - m5["low"]
m5["range"] = m5["high"] - m5["low"]
m5["colour"] = (m5["close"] >= m5["open"]).map({True: "bull", False: "bear"})
print(m5[["body", "upper_wick", "lower_wick", "range", "colour"]])

# Build 15-minute candles from the 5-minute ones (a higher timeframe)
m15 = m5.resample("15min").agg({
    "open": "first",   # first trade of the window
    "high": "max",     # highest high
    "low": "min",      # lowest low
    "close": "last",   # last trade of the window
    "volume": "sum",   # total traded
})
print(m15)
```

Expected output (pandas 3.0):

```text
                     body  upper_wick  lower_wick  range colour
2026-12-01 09:15:00   4.0         2.0         2.0    8.0   bull
2026-12-01 09:20:00   5.5         1.5         1.0    8.0   bull
2026-12-01 09:25:00   2.5         2.5         2.0    7.0   bear
2026-12-01 09:30:00   5.0         1.0         3.0    9.0   bear
2026-12-01 09:35:00   3.5         1.5         1.5    6.5   bull
2026-12-01 09:40:00   7.5         1.0         1.5   10.0   bull
                       open    high     low   close  volume
2026-12-01 09:15:00  1500.0  1512.0  1498.0  1507.0  100000
2026-12-01 09:30:00  1507.0  1514.0  1499.0  1513.0   96000
```

What to notice:

- The second 15-minute candle (09:30) is a strong bullish candle: open ₹1,507, close ₹1,513, close location (1,513 − 1,499) / 15 ≈ 0.93. But inside it, the first 5-minute candle (09:30) was bearish and dipped to ₹1,499. The higher timeframe hides that dip.
- Volumes add up: 42,000 + 31,000 + 27,000 = 100,000.
- `resample("15min")` labels each bar by its start time by default. Platforms differ (some label by close time), which matters when you line up data from different sources.

## Pitfalls

- **Reading colour as "up day" or "down day".** Colour compares close with the candle's own open. Check the change from the previous close separately.
- **Over-interpreting one candle.** A single candle is one period's tug of war. Its meaning depends on trend, location (near [[support-and-resistance]] or not) and volume.
- **Forming candles are not final.** The current candle changes until its period ends. A "hammer" at 2 p.m. can become an ordinary red candle by 3:30 p.m. Wait for the close if your rule is based on closed candles.
- **Different data, different candles.** Broker feeds, time zones, session times and whether pre-market or after-hours trading is included all change OHLC values, especially for US stocks with extended hours. Make sure your backtest data matches the chart you trade from.
- **Thin markets produce ugly candles.** Illiquid stocks have random-looking long wicks caused by a few small orders. Candle reading works best in liquid instruments (see [[how-markets-work]]).
- **Confusing timeframes.** "A big red candle" on a 1-minute chart and on a weekly chart are completely different events. Always say which timeframe you mean.

> **Note:** Daily candles for NSE stocks use the exchange's official closing price, which can differ from the last trade you saw. As of December 2026, non-F&O stocks close at the volume-weighted average price of 3:00 to 3:30 p.m., while F&O stocks get their close from a **closing auction session** (introduced in August 2026, with revised timings from 7 December 2026). These rules change, so check NSE's current circulars.

## Revision questions

<details>
<summary>Given open 200, high 212, low 196, close 198, describe the candle's body, wicks and colour.</summary>

Body = |198 − 200| = 2, bearish (red) because close < open. Upper wick = 212 − 200 = 12. Lower wick = 198 − 196 = 2. Range = 16. A small body with a long upper wick: buyers pushed up to 212 but sellers rejected that price.

</details>

<details>
<summary>Can a stock that rose on the day print a red candle? Explain.</summary>

Yes. Candle colour compares close with that candle's open. If yesterday's close was ₹100, today it gaps up to open at ₹106 and closes at ₹103, it is up 3% on the day but the candle is red because it closed below its open.

</details>

<details>
<summary>How do you build one 1-hour candle from four 15-minute candles?</summary>

Open = open of the first 15-minute candle; high = highest of the four highs; low = lowest of the four lows; close = close of the last candle; volume = sum of the four volumes.

</details>

<details>
<summary>What does a long lower wick tell you?</summary>

Price traded much lower during the period but was pushed back up before the close, so lower prices were rejected and buyers absorbed the selling. It is more meaningful near support or after a decline.

</details>

<details>
<summary>What is the "close location" of a candle and how is it useful?</summary>

(close − low) / (high − low), a number from 0 to 1. Near 1 means the close was near the high (buyers in control); near 0 means sellers were in control. It turns a visual impression into a number you can test.

</details>

## Related

- [[technical-analysis]]
- [[candlestick-patterns]]
- [[support-and-resistance]]
- [[volume-analysis]]
- [[multi-timeframe-analysis]]
- [[market-data-with-python]]
