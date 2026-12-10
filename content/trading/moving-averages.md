---
title: "Moving averages"
summary: "Simple vs exponential moving averages, how to calculate them, crossovers like the golden cross, using an MA as dynamic support, why every MA lags, and how to choose periods, with worked numbers and pandas code."
parent: technical-analysis
order: 70
level: beginner
tags: [trading, technical-analysis, moving-averages, sma, ema]
updated: 2026-12-09
sources:
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/moving-averages-simple-and-exponential
  - https://www.cmegroup.com/education/courses/technical-analysis/understanding-moving-averages.hideSubnav.educationIframe.html
  - https://pandas.pydata.org/docs/reference/api/pandas.Series.ewm.html
  - https://ideas.repec.org/a/bla/jfinan/v47y1992i5p1731-64.html
  - https://bashtage.github.io/kevinsheppard.com/files/teaching/mfe/advanced-econometrics/Sullivan_Timmermann_White.pdf
---

## TL;DR

A **moving average (MA)** is the average closing price over the last N bars, recalculated every bar, drawn as a smooth line over the chart. It filters out noise so you can see the trend. The **SMA** weights every bar equally; the **EMA** weights recent bars more, so it turns sooner. Traders use MAs to define trend direction (price above a rising 200-day MA = uptrend), as **dynamic support/resistance**, and for **crossover** signals. Every MA **lags** price, which is the unavoidable price of smoothing: short MAs are quick but noisy, long MAs are smooth but late.

## Explained simply

### The problem, before any jargon

Daily prices jump around. A stock can rise 2%, fall 1.5%, rise 0.5%, fall 1%, and after two weeks you still cannot say whether it is going up, going down or going nowhere. Most of those small moves are noise: random orders, headlines, someone selling to pay a bill. What you actually want to know is the underlying direction, the **trend**.

A **moving average** smooths the noise away by replacing each day's price with the average of the last few days. The result is a calmer line you can read at a glance. The cost is that the calm line is always a little behind the real price.

### The picture to keep in your head

Think of the weather in spring.

- A single day's temperature jumps around: 14 °C, 9 °C, 16 °C. That is the daily **closing price**: noisy.
- The weather report says "the average over the last 5 days was 13 °C". That is a **simple moving average (SMA)**: add up the last N values and divide by N. Each day the newest day joins and the oldest drops out, so the window "moves". N is called the **period**.
- A forecaster who thinks "yesterday matters more than last week" gives the latest day a bigger weight. That is an **exponential moving average (EMA)**. It reacts to a warm spell sooner.
- When spring really arrives, the 5-day average only rises after several warm days have already happened. That delay is **lag**. Every average lags, because it is built from the past.
- A 5-day average swings with every cold snap. A 30-day average barely moves, but when it turns up, the season really has changed. That is the trade-off between a **short period** (fast but noisy) and a **long period** (smooth but late).
- When the 7-day average climbs above the 30-day average, people say "it is warming up". In trading, a fast average crossing above a slow one is a **crossover**. A 50-day average crossing above a 200-day one even has a name: the **golden cross**. Crossing below is a **death cross**.

Where the analogy breaks: the weather does not care what forecasters think, but prices do. Common periods like 50 and 200 days partly work because so many traders watch the same lines and act at them.

### Step by step: SMA, EMA and a crossover by hand

Take twelve hypothetical daily closes for a US stock (in $): 100, 102, 101, 103, 105, 104, 106, 108, 107, 104, 101, 99. Days are numbered from 0.

**5-day SMA.** You need five closes before the first value exists.

1. Day 4: (100 + 102 + 101 + 103 + 105) / 5 = 511 / 5 = **102.2**.
2. Day 5: drop 100, add 104: (102 + 101 + 103 + 105 + 104) / 5 = 515 / 5 = **103.0**.

**5-day EMA.** The weight for the newest close is **alpha** = 2 / (N + 1) = 2 / 6 = 1/3. Each day the EMA moves one third of the way from its old value to the new close. It needs a starting value (the **seed**); here we start at the first close, 100, as the pandas library does.

3. Day 1: 100 + (102 minus 100) / 3 = **100.67**.
4. Day 2: 100.67 + (101 minus 100.67) / 3 = **100.78**.
5. Day 3: 100.78 + (103 minus 100.78) / 3 = **101.52**.
6. Day 4: 101.52 + (105 minus 101.52) / 3 = **102.68**.

On day 4 the EMA (102.68) is above the SMA (102.2), because the newest and highest close, 105, gets more weight.

**Crossover of a 3-day SMA (fast) and the 5-day SMA (slow).**

| Day | Close | SMA 3 | SMA 5 | Fast above slow? |
| --- | --- | --- | --- | --- |
| 7 | 108 | 106.00 | 105.2 | yes |
| 8 | 107 | 107.00 | 106.0 | yes |
| 9 | 104 | 106.33 | 105.8 | yes |
| 10 | 101 | 104.00 | 105.2 | **no: bearish cross** |
| 11 | 99 | 101.33 | 103.8 | no |

7. The highest close was 108 on day 7.
8. The fast average only fell below the slow one on day 10, three days and $7 later. That is lag you can count.

### How long is the lag?

For an N-day SMA, the data inside it is on average (N minus 1) / 2 days old. A 20-day SMA is centred about 9.5 days in the past; a 200-day SMA about 100 days. An EMA with the same N has the same average age, but because the latest day carries the most weight, it turns sooner after a reversal. There is no free lunch: anything that cuts lag also lets more noise through.

### Three ways traders use the line

- **Trend filter.** Price above a rising 200-day average suggests a long-term uptrend; below a falling one, a downtrend. The slope matters as much as which side price is on.
- **Moving floor or ceiling.** In a steady uptrend, pullbacks often stall near the 20- or 50-day average and bounce. Because the line rises with the trend, this is called **dynamic support** (or **dynamic resistance** in a downtrend). Treat it as a zone, not an exact line.
- **Crossovers.** Price crossing the average, or a fast average crossing a slow one, as signals to enter or exit.

Crossovers catch big trends late and give some profit back at the end. In sideways markets the averages go flat, price keeps crossing them, and you get a string of small losing signals called **whipsaws**. That is normal behaviour, not a bug.

### What the evidence says, in one paragraph

A famous 1992 study found that simple moving-average rules on the Dow Jones index from 1897 to 1986 seemed to predict returns. A 1999 follow-up showed that once you correct for having tested many rules and kept the best (**data snooping**), the edge did not hold up in later years. Moving averages are great for describing a trend and making rules objective; a plain crossover is not a money machine, especially after trading costs.

### How you will use this

- Add a 50-day and a 200-day average to a daily chart to see the intermediate and long-term trend at a glance.
- Use a 9 to 21 period average for short-term swings, knowing it will give many false signals in a range.
- Check whether the slow average is sloping or flat before trusting any crossover.
- Load several hundred bars of history before comparing your EMA with your broker's; the seed affects early values.
- Use prices adjusted for splits and bonus issues, or a split will create a fake crash and a fake crossover.
- In a backtest, act on a signal at the next bar, not the bar that produced it.

## Core idea

### Simple moving average (SMA)

The **simple moving average** of period N is the plain mean of the last N closes:

```text
SMA_N(today) = (C_today + C_1 + ... + C_(N-1)) / N
```

Each new bar adds one close and drops the oldest. A 5-day SMA on closes 100, 102, 101, 103, 105 is 511 / 5 = 102.2. Tomorrow, if the close is 104, it becomes (102 + 101 + 103 + 105 + 104) / 5 = 103.0.

### Exponential moving average (EMA)

The **exponential moving average** gives the newest close a fixed weight **α (alpha)** and the previous EMA the rest:

```text
alpha = 2 / (N + 1)
EMA(today) = alpha x C_today + (1 - alpha) x EMA(yesterday)
          = EMA(yesterday) + alpha x (C_today - EMA(yesterday))
```

For N = 5, α = 2/6 = 0.333: each day the EMA moves one third of the way towards the new close. For N = 20, α = 2/21 ≈ 0.095. Older prices never fully drop out; their weight just shrinks geometrically. The EMA needs a starting value (a **seed**): many platforms seed with the first N-bar SMA, while pandas `ewm(adjust=False)` seeds with the first close. The values differ at first and converge after a few multiples of N bars.

### Other averages you will meet

| Type | Weights | Note |
| --- | --- | --- |
| **SMA** | Equal for N bars | Easiest; a big old bar dropping out can jolt it |
| **EMA** | Exponentially decaying | Turns faster; the default for MACD (see [[momentum-indicators]]) |
| **WMA** (weighted) | Linear: N, N−1, …, 1 | Between SMA and EMA in responsiveness |
| **Wilder's smoothing** (RMA/SMMA) | EMA with α = 1/N | Used in RSI and ATR; a 14-period Wilder average equals a 27-period EMA |
| **VWAP** | Weighted by volume | Usually intraday; see [[volume-analysis]] |

### Lag: the unavoidable trade-off

**Lag** is how far behind price the average is. For an N-bar SMA the average "age" of the data is (N − 1) / 2 bars: a 20-day SMA is centred about 9.5 days in the past, a 200-day SMA about 100 days. An EMA of the same N has the same average age, but because the latest bar carries the most weight it **turns sooner** after a reversal. There is no free lunch: anything that reduces lag also lets more noise through.

| Period (daily) | Typical use | Behaviour |
| --- | --- | --- |
| 9–21 | Short-term trend, swing pullbacks | Quick, many false signals in ranges |
| 50 | Intermediate trend | Widely watched by institutions |
| 100–200 | Long-term trend | Slow; the 200-day is the classic "bull/bear" line |

Popular periods partly work as **self-fulfilling reference points** because many people watch them, not because 50 or 200 has any special property.

```chart
title: SMA 20 vs EMA 20
caption: Both average the last 20 closes, but the EMA weights recent prices more, so it turns sooner after the top. Both lag price.
path: [[0,100],[30,120],[45,112],[79,92]]
bars: 80
noise: 0.05
indicators: [sma 20, ema 20]
```


### Three ways traders use MAs

1. **Trend filter**: only consider longs when price is above a rising 200-day MA; only shorts below a falling one. The slope matters as much as the side.
2. **Dynamic support/resistance**: in a steady uptrend, pullbacks often stall near a 20- or 50-period MA. Unlike a horizontal [[support-and-resistance]] level, the line moves with the trend.
3. **Crossovers**:
   - **Price crossover**: close crosses above or below the MA.
   - **Two-MA crossover**: a fast MA crosses a slow one. A 50-day crossing above the 200-day is called a **golden cross**; crossing below is a **death cross**.

```mermaid
stateDiagram-v2
  [*] --> Flat
  Flat --> Long: fast MA crosses above slow MA
  Long --> Flat: fast MA crosses below slow MA
  Long --> Long: pullback to MA, trend intact
```

Crossovers are trend-following signals: they catch big trends late and give back profits at the end, and in sideways markets they **whipsaw** (repeated small losing signals). That is normal behaviour, not a malfunction.

```chart
title: Moving-average crossover
caption: The fast average (SMA 20) crosses above the slow one (SMA 50) after the bottom. On daily charts the classic pair is 50 and 200 (the "golden cross").
path: [[0,112],[40,92],[70,100],[119,126]]
bars: 120
noise: 0.06
indicators: [sma 20, sma 50]
```


### What the evidence says

Brock, Lakonishok and LeBaron (1992, *Journal of Finance*) found that simple MA rules on the Dow Jones index from 1897 to 1986 had predictive power. Sullivan, Timmermann and White (1999) then showed that once you account for **data snooping** (testing many rules and keeping the best), the best rule did not keep its edge in the following decade. The honest summary: MAs are excellent for *describing* trend and building systematic rules, but a naive crossover is not a reliable money machine, especially after costs. Trend-following with MAs is discussed further in [[trend-following-and-mean-reversion]].

## Example

### 1. SMA and EMA by hand (USD)

Hypothetical closes for a US stock: 100, 102, 101, 103, 105, 104.

**5-day SMA**

- Day 5: (100 + 102 + 101 + 103 + 105) / 5 = 511 / 5 = **102.2**
- Day 6: (102 + 101 + 103 + 105 + 104) / 5 = 515 / 5 = **103.0**

**5-day EMA** with α = 2 / (5 + 1) = 1/3, seeded with the first close (100), as pandas does:

- Day 2: 100 + (102 − 100) / 3 = **100.67**
- Day 3: 100.67 + (101 − 100.67) / 3 = **100.78**
- Day 4: 100.78 + (103 − 100.78) / 3 = **101.52**
- Day 5: 101.52 + (105 − 101.52) / 3 = **102.68**

On day 5 the EMA (102.68) is above the SMA (102.2) because the latest, highest close (105) carries more weight.

### 2. Golden cross check (INR)

On a hypothetical Nifty 50 chart: yesterday the 50-day SMA was 24,480 and the 200-day SMA was 24,500 (fast below slow). Today the 50-day is 24,520 and the 200-day is 24,505 (fast above slow). The sign of (fast − slow) went from −20 to +15, so a **golden cross** occurred today. Note how late it is: a 50-day average only rises above a 200-day one after weeks of rising prices.

### 3. pandas: SMA, EMA and crossover signals

```python
import pandas as pd

# 12 hypothetical daily closes for an S&P 500 stock (USD)
close = pd.Series([100, 102, 101, 103, 105, 104, 106, 108, 107, 104, 101, 99], dtype=float)

df = pd.DataFrame({"close": close})
df["sma5"] = close.rolling(5).mean()                       # simple: equal weights
df["ema5"] = close.ewm(span=5, adjust=False).mean()        # exponential: alpha = 2/(5+1)
df["sma3"] = close.rolling(3).mean()

# Crossover signal: +1 when fast SMA3 crosses above SMA5, -1 when it crosses below
above = (df["sma3"] > df["sma5"]).astype(int)
df["cross"] = above.diff().where(df["sma5"].notna() & df["sma5"].shift(1).notna())
print(df.round(2))
```

Expected output:

```text
    close   sma5    ema5    sma3  cross
0   100.0    NaN  100.00     NaN    NaN
1   102.0    NaN  100.67     NaN    NaN
2   101.0    NaN  100.78  101.00    NaN
3   103.0    NaN  101.52  102.00    NaN
4   105.0  102.2  102.68  103.00    NaN
5   104.0  103.0  103.12  104.00    0.0
6   106.0  103.8  104.08  105.00    0.0
7   108.0  105.2  105.39  106.00    0.0
8   107.0  106.0  105.92  107.00    0.0
9   104.0  105.8  105.28  106.33    0.0
10  101.0  105.2  103.86  104.00   -1.0
11   99.0  103.8  102.24  101.33    0.0
```

Points to notice:

- The first N − 1 rows of an SMA are `NaN`: there is not enough data yet.
- `span=5` in pandas means α = 2/(5+1), the trading convention. `adjust=False` gives the recursive formula above.
- The bearish cross (`-1`) appears on row 10, *two bars after* the peak close of 108 on row 7. That delay is lag in action.
- In a backtest you would act on the signal at the **next** bar's open (shift by one) to avoid look-ahead bias; see [[backtester-in-python]].

## Pitfalls

- **Optimising the period.** Testing every pair from 5/10 to 100/300 and picking the best one on past data almost guarantees an overfitted rule. Pick a sensible, common period and test robustness across neighbours (if 50/200 works but 45/190 and 55/210 do not, it is noise). See [[backtesting-pitfalls]].
- **Using crossovers in a range.** In sideways markets MAs flatten and price crosses them constantly, producing whipsaws. Check the slope of the slow MA or the structure of highs and lows first ([[trends-and-trendlines]]).
- **Expecting an exact bounce.** An MA is a zone, not a laser line. Price often pierces a 50-day MA by a bit before turning. Do not place stops exactly on the line.
- **Forgetting the seed and data length.** Indicators computed on short histories (especially EMAs) differ from your broker's chart. Load several hundred bars of history before trusting values.
- **Mixing adjusted and unadjusted data.** Splits and bonus issues (common in Indian stocks) create fake price drops in unadjusted data and fake crossovers. Use adjusted prices.
- **Thinking golden cross = buy signal.** It is a description that a long-term uptrend has already been under way. Media coverage of golden and death crosses overstates their predictive power.

> **Note:** Moving averages describe what *has* happened. Use them to define context (trend or no trend) and to make rules objective, not to forecast.

## Revision questions

<details>
<summary>What is the difference between an SMA and an EMA?</summary>

An SMA averages the last N closes with equal weight. An EMA gives the newest close a weight α = 2/(N+1) and the previous EMA the rest, so recent prices count more and the line turns sooner after a change in direction.

</details>

<details>
<summary>Compute the next 10-period EMA if yesterday's EMA was ₹500 and today's close is ₹522.</summary>

α = 2 / (10 + 1) = 0.1818. EMA = 500 + 0.1818 × (522 − 500) = 500 + 4.00 = ₹504.00.

</details>

<details>
<summary>What are a golden cross and a death cross?</summary>

A golden cross is the 50-day MA crossing above the 200-day MA; a death cross is the 50-day crossing below the 200-day. Both are slow trend-following signals that confirm a move already well under way.

</details>

<details>
<summary>Why do all moving averages lag, and what is the trade-off in choosing a period?</summary>

They average past prices, so they can only react after price has moved; an N-bar SMA's data is on average (N−1)/2 bars old. Short periods react faster but produce more false signals; long periods are smoother and more reliable for trend but later.

</details>

<details>
<summary>Why do MA crossover systems lose money in sideways markets?</summary>

In a range the averages flatten and price oscillates around them, so the fast MA crosses the slow one back and forth. Each signal enters late and exits late, producing a string of small losses (whipsaws) plus trading costs.

</details>

## Related

- [[technical-analysis]]
- [[trends-and-trendlines]]
- [[momentum-indicators]]
- [[multi-timeframe-analysis]]
- [[trend-following-and-mean-reversion]]
- [[backtester-in-python]]
