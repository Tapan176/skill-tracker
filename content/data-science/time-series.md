---
title: "Time series analysis"
summary: "Data indexed by time: trend, seasonality, autocorrelation and stationarity; classical models (ARIMA, SARIMA, exponential smoothing); forecasting with ML via lag features; and honest evaluation with time-ordered backtesting against naive baselines."
parent: null
order: 100
level: advanced
tags: [time-series]
updated: 2026-12-06
sources:
  - https://otexts.com/fpp3/
  - https://www.statsmodels.org/stable/tsa.html
  - https://pandas.pydata.org/docs/user_guide/timeseries.html
  - https://scikit-learn.org/stable/modules/cross_validation.html#time-series-split
  - https://nixtlaverse.nixtla.io/statsforecast/
---

## TL;DR

A **time series** is a sequence of measurements in time order, and that order is the whole point: today depends on yesterday. Analysis means separating **trend**, **seasonality** and noise, checking **stationarity** and **autocorrelation**, and then forecasting with either classical statistical models (**ARIMA**, **exponential smoothing**) or machine-learning models fed with **lag features**. Always evaluate by **backtesting**: train on the past, test on the future, repeatedly, and compare against a **naive baseline** like "same as last week".

## Core idea

### What makes time series special

Most ML assumes rows are **independent**: shuffling them changes nothing. In a time series, the order carries information and neighbouring values are related. Consequences:

- You must never let the model see the future during training (no random train/test splits).
- Past values of the target are often the best predictors.
- Patterns repeat on calendars (days, weeks, years) and change over time.

Vocabulary:

- **Frequency**: spacing between observations (hourly, daily, monthly). Regular spacing makes life much easier.
- **Horizon**: how far ahead you forecast (next hour, next 28 days).
- **Univariate** series: one variable. **Multivariate**: several related series, or a target plus **exogenous** variables (external drivers like price or weather).

### Components: trend, seasonality, cycles, noise

| Component | Meaning | Example |
| --- | --- | --- |
| **Trend** | Long-run increase or decrease | Users growing year over year |
| **Seasonality** | Repeating pattern with a fixed period | Weekend peaks, December spikes |
| **Cycle** | Rises and falls without a fixed period | Business cycles over several years |
| **Residual** (noise) | What is left after removing the above | Random day-to-day variation |

**Decomposition** splits a series into these parts. In an **additive** model, `y = trend + seasonal + residual` (seasonal swings have constant size). In a **multiplicative** model, `y = trend * seasonal * residual` (swings grow with the level); taking logs turns multiplicative into additive. `statsmodels.tsa.seasonal.STL` is a robust decomposition method.

### Autocorrelation

**Autocorrelation** is the correlation of a series with a lagged copy of itself. The **lag** is the shift: lag 1 compares each day to the previous day, lag 7 to the same weekday last week.

- The **ACF** (autocorrelation function) plots autocorrelation for many lags. Spikes at 7, 14, 21 reveal weekly seasonality.
- The **PACF** (partial autocorrelation) shows the correlation at lag k after removing the effect of shorter lags. ACF and PACF patterns guide the choice of ARIMA orders.

### Stationarity

A series is **stationary** when its statistical properties (mean, variance, autocorrelation) do not change over time. Many classical models assume it, because a model learned on one period is only useful on another if the "rules" stay the same. Trends and seasonality make a series **non-stationary**.

How to check:

- Plot it, and plot rolling mean and rolling standard deviation.
- **ADF test** (augmented Dickey-Fuller): null hypothesis is "non-stationary" (has a unit root). A small p-value (below 0.05) suggests stationarity.
- **KPSS test**: the opposite null ("stationary"). Using both avoids being fooled by one.

How to fix:

- **Differencing**: use `y[t] - y[t-1]` (removes trend) or `y[t] - y[t-7]` (seasonal differencing, removes weekly pattern).
- **Log or Box-Cox transform** to stabilise growing variance.
- **Detrending**: subtract a fitted trend.

### Classical models

| Model | Idea | When |
| --- | --- | --- |
| **Naive** | Forecast = last value | Baseline for random-walk-like data (stock prices) |
| **Seasonal naive** | Forecast = value one season ago | Baseline for seasonal data; surprisingly hard to beat |
| **Exponential smoothing** (ETS, Holt-Winters) | Weighted average with weights decaying into the past; separate level, trend and seasonal parts | Smooth series with stable seasonality |
| **AR(p)** | Regress on the last p values | Stationary data with short memory |
| **MA(q)** | Regress on the last q forecast errors | Short-lived shocks |
| **ARIMA(p, d, q)** | AR + differencing d times + MA | Non-seasonal series after differencing |
| **SARIMA(p,d,q)(P,D,Q,s)** | ARIMA plus seasonal terms with period s | Seasonal series, e.g. s=7 daily-weekly, s=12 monthly-yearly |
| **SARIMAX** | SARIMA plus exogenous regressors | When external drivers (promotions, holidays) matter |

**ARIMA** stands for AutoRegressive Integrated Moving Average. "Integrated" refers to differencing. Orders can be picked from ACF/PACF plots, by information criteria (AIC: lower is better), or automatically (`AutoARIMA` in statsforecast or pmdarima). Classical models give **prediction intervals** (ranges with stated probability) naturally, which matters for planning.

### Forecasting with machine learning

Any regression model (linear, gradient boosting) can forecast if you turn the series into a table:

- **Lag features**: the target at t-1, t-7, t-14...
- **Rolling features**: mean or std over the last 7 or 28 values, computed only from the past (shift before rolling).
- **Calendar features**: day of week, month, holiday flags, time index for trend.
- **Exogenous features**: price, weather, marketing spend, as long as they are known at prediction time.

For a horizon longer than one step, either predict **recursively** (feed each prediction back in as a lag; errors compound), train **one model per horizon** (direct strategy), or only use lags at least as long as the horizon.

ML shines with many related series (thousands of products in a shop, trained as one **global model**) and rich exogenous features. Gradient boosting (LightGBM) is the workhorse in forecasting competitions. Libraries like `sktime`, `darts`, Nixtla's `statsforecast`/`mlforecast`, and pretrained **foundation models** for time series exist too; treat the latter as candidates to backtest, not as guaranteed winners.

```mermaid
flowchart LR
  R["Raw timestamps"] --> C["Clean: regular frequency, fill gaps"]
  C --> E["Explore: plot, decompose, ACF"]
  E --> B["Baselines: naive, seasonal naive"]
  E --> S["Statistical: ETS, SARIMA"]
  E --> F["Features: lags, rolling, calendar"]
  F --> M["ML model: linear, LightGBM"]
  B --> T["Backtest on rolling origins"]
  S --> T
  M --> T
  T --> P["Pick model, refit on all data, forecast"]
```

### Evaluation: backtesting

**Backtesting** (time series cross-validation, rolling-origin evaluation) simulates how the model would have performed in the past:

```mermaid
sequenceDiagram
  participant D as Data timeline
  participant M as Model
  D->>M: Fold 1 train on Jan to Jun
  M-->>D: forecast Jul, score it
  D->>M: Fold 2 train on Jan to Jul
  M-->>D: forecast Aug, score it
  D->>M: Fold 3 train on Jan to Aug
  M-->>D: forecast Sep, score it
  Note over D,M: average the fold scores
```

- Training always ends before the test window starts. scikit-learn's `TimeSeriesSplit` does this (with `test_size` and an optional `gap` between train and test).
- Use metrics that suit the business: **MAE** (average absolute error, robust and in original units), **RMSE** (punishes large misses), **MAPE** (percentage; breaks down near zero), **MASE** (error relative to a naive forecast; below 1 means you beat naive).
- Always include the naive or seasonal naive baseline in the comparison.

## Explained simply

Think of predicting how many coffees a café will sell tomorrow.

- The café has been growing slowly over two years: that is the **trend**.
- Saturdays are always busy and Mondays quiet: that is **weekly seasonality**. Summer is quieter than winter: **yearly seasonality**.
- Some days are random: a bus broke down nearby. That is **noise**.

A very simple forecast is "same as last Saturday" (seasonal naive). It already captures the weekly pattern. A smarter forecast also nudges for the growth trend and the time of year. ARIMA does this by looking at how today relates to recent days and to recent surprises. An ML model does it by learning from a table where each row says "yesterday sold X, last week same day sold Y, it's a Saturday in December" and the answer is today's sales.

To check whether your method works, you pretend to be back in September, forecast October using only data up to September, and see how wrong you were. Then you pretend it's October and forecast November, and so on. You never peek at the future: that is backtesting.

## Example

Uses pandas 2.2+ (tested with pandas 3.0), NumPy, scikit-learn 1.8+ and statsmodels 0.14+. Install with `pip install pandas scikit-learn statsmodels`. Examples 2 and 3 reuse the `sales` series from example 1.

### 1. Simple: build, resample and smooth a daily series

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
idx = pd.date_range("2024-01-01", periods=730, freq="D")       # two years, daily; 2024-01-01 is a Monday
t = np.arange(len(idx))
weekday_effect = np.array([-8, -5, -3, 0, 6, 15, -5])[idx.dayofweek]   # Mon..Sun
yearly = 10 * np.sin(2 * np.pi * t / 365.25)                    # slow yearly wave
sales = pd.Series(100 + 0.05 * t + weekday_effect + yearly + rng.normal(0, 4, len(t)),
                  index=idx, name="sales").round(1)

print(sales.head(7))
print(sales.resample("W").sum().head(3))        # weekly totals, weeks end on Sunday
print(sales.resample("ME").mean().round(1).head(3))   # "ME" = month end (pandas 2.2+ alias)
print(sales.rolling(7).mean().round(1).iloc[5:9])     # 7-day moving average smooths the weekly pattern
by_day = sales.groupby(sales.index.day_name()).mean().round(1).sort_values()
print(by_day.to_dict())
```

Expected output:

```
2024-01-01     92.5
2024-01-02     94.7
2024-01-03    100.0
2024-01-04    101.1
2024-01-05    104.7
2024-01-06    117.6
2024-01-07    101.5
Freq: D, Name: sales, dtype: float64
2024-01-07    712.1
2024-01-14    698.8
2024-01-21    720.1
Freq: W-SUN, Name: sales, dtype: float64
2024-01-31    102.2
2024-02-29    110.4
2024-03-31    114.4
Freq: ME, Name: sales, dtype: float64
2024-01-06      NaN
2024-01-07    101.7
2024-01-08    102.4
2024-01-09    102.3
Freq: D, Name: sales, dtype: float64
{'Monday': 109.7, 'Tuesday': 113.1, 'Sunday': 113.4, 'Wednesday': 115.2, 'Thursday': 118.2, 'Friday': 124.6, 'Saturday': 133.0}
```

The first rolling value is `NaN` until 7 days are available. The weekday averages recover the built-in pattern (Saturday highest, Monday lowest), shifted up by the overall level. A `DatetimeIndex` is what makes `resample`, `rolling` and date-based slicing like `sales["2025-03"]` work.

### 2. Typical: stationarity, differencing and a SARIMA forecast

```python
from statsmodels.tsa.stattools import adfuller
from statsmodels.tsa.statespace.sarimax import SARIMAX

print("autocorr lag 1:", round(sales.autocorr(1), 2), " lag 7:", round(sales.autocorr(7), 2))
print("mean year 1 vs year 2:", round(sales.iloc[:365].mean(), 1), round(sales.iloc[365:].mean(), 1))

for name, s in [("raw", sales), ("seasonal diff (7)", sales.diff(7).dropna())]:
    p = adfuller(s)[1]                         # [1] is the p-value; H0 = non-stationary
    print(f"ADF p-value {name}: {p:.3f}")

train, test = sales.iloc[:-28], sales.iloc[-28:]        # last 4 weeks held out
model = SARIMAX(train, order=(1, 1, 1), seasonal_order=(1, 0, 1, 7))   # weekly season s=7
res = model.fit(disp=False)
fc = res.get_forecast(steps=28)
pred, ci = fc.predicted_mean, fc.conf_int(alpha=0.05)   # point forecast + 95% interval

naive = sales.shift(7).iloc[-28:]                  # seasonal naive: same weekday last week
mae = lambda a, b: (a - b).abs().mean()
print(f"SARIMA MAE: {mae(pred, test):.2f}   seasonal naive MAE: {mae(naive, test):.2f}")
width = ci.iloc[:, 1] - ci.iloc[:, 0]
print(f"95% interval width: day 1 = {width.iloc[0]:.1f}, day 28 = {width.iloc[-1]:.1f}")
```

Expected output (first two lines exact; the rest approximate, and the raw ADF p-value varies with the noise):

```
autocorr lag 1: 0.69  lag 7: 0.91
mean year 1 vs year 2: 109.0 127.3
ADF p-value raw: 0.8      (well above 0.05)
ADF p-value seasonal diff (7): 0.000
SARIMA MAE: 4.0   seasonal naive MAE: 4.5
95% interval width: day 1 = 16.5, day 28 = 25.0   (day 28 clearly wider)
```

The strong lag-7 autocorrelation and the shift in mean between years show weekly seasonality and trend, so the raw series is non-stationary. Seasonal differencing removes both, and the ADF test agrees. SARIMA with weekly seasonal terms modestly beats the seasonal naive baseline on this hold-out. The interval widens with the horizon because uncertainty accumulates; one 28-day hold-out is a single data point, which is why example 3 backtests over several windows.

### 3. Real-world: ML forecasting with lag features and backtesting

One-day-ahead forecasts, evaluated over four consecutive 4-week windows.

```python
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error

df = pd.DataFrame({"y": sales})
for lag in [1, 7, 14]:
    df[f"lag_{lag}"] = df["y"].shift(lag)               # past values only
df["roll_mean_7"] = df["y"].shift(1).rolling(7).mean()  # shift FIRST so today's value isn't included
df["dow"] = df.index.dayofweek
df["t"] = np.arange(len(df))                            # time index captures the trend
df = pd.get_dummies(df, columns=["dow"], drop_first=True, dtype=float)
df = df.dropna()                                        # first 14 rows lack lags
X, y = df.drop(columns="y"), df["y"]
print("feature table:", X.shape)

tscv = TimeSeriesSplit(n_splits=4, test_size=28)        # each test window = 28 days, always after train
model_maes, naive_maes = [], []
for fold, (tr, te) in enumerate(tscv.split(X), start=1):
    model = LinearRegression().fit(X.iloc[tr], y.iloc[tr])
    m = mean_absolute_error(y.iloc[te], model.predict(X.iloc[te]))
    b = mean_absolute_error(y.iloc[te], X["lag_7"].iloc[te])     # seasonal naive baseline
    model_maes.append(m); naive_maes.append(b)
    print(f"fold {fold}: train up to {X.index[tr[-1]].date()}  model MAE={m:.2f}  seasonal-naive MAE={b:.2f}")
print(f"mean: model {np.mean(model_maes):.2f}  seasonal naive {np.mean(naive_maes):.2f}")
```

Expected output:

```
feature table: (716, 11)
fold 1: train up to 2025-09-09  model MAE=4.07  seasonal-naive MAE=6.06
fold 2: train up to 2025-10-07  model MAE=3.48  seasonal-naive MAE=4.32
fold 3: train up to 2025-11-04  model MAE=3.49  seasonal-naive MAE=3.46
fold 4: train up to 2025-12-02  model MAE=3.65  seasonal-naive MAE=4.52
mean: model 3.67  seasonal naive 4.59
```

The linear model with lags, calendar dummies and a time index beats the seasonal naive baseline by about 20% on average, but not in every fold (fold 3 is a tie). That fold-to-fold variation is exactly what a single train/test split would hide. The noise in this data has a standard deviation of 4, which means an MAE of about 3.2 is the best any model could achieve, so there is little room left. Swapping in `HistGradientBoostingRegressor` or LightGBM is a one-line change; on real data with many series and promotions it often wins, but remember that trees cannot extrapolate a trend unless you detrend or difference first.

## Pitfalls

- **Random train/test splits.** Shuffling lets the model train on the future and test on the past, giving wildly optimistic scores. Split by time, use `TimeSeriesSplit` or rolling-origin backtests.
- **Leaky features.** A rolling mean that includes the current day, a "monthly total" computed over the whole month, or an exogenous variable only known afterwards (actual weather instead of the forecast) leaks the answer. Shift before rolling and ask "would I know this at forecast time?"
- **Ignoring the forecast horizon.** A model using `lag_1` can only forecast one step ahead. If the business needs 28 days ahead, use lags of at least 28, a direct multi-horizon setup, or recursive forecasting, and backtest that exact setup.
- **Skipping the naive baseline.** Many sophisticated models fail to beat "same as last week". Always report it, ideally as MASE.
- **Using MAPE on data near zero.** Percentage errors explode when actual values are tiny (sales of slow-moving products). Use MAE, RMSE, or a scaled metric.
- **Expecting tree models to follow a trend.** Gradient boosting predicts within the range it has seen, so a growing series gets flat forecasts. Model the trend separately or predict differences.
- **Irregular or missing timestamps.** Gaps silently break lags (`shift(7)` is "7 rows ago", not "7 days ago"). Reindex to a regular frequency with `asfreq` and handle missing values explicitly.
- **Over-differencing.** Differencing a series that is already stationary adds noise and can hurt ARIMA. Test before and after.

> **Note:** The golden rule of time series is that the model may only use information available at the moment the forecast would have been made. Every split, feature and metric must respect the arrow of time.

## Revision questions

<details>
<summary>What is stationarity and why do ARIMA-type models care about it?</summary>

A stationary series has constant mean, variance and autocorrelation over time. ARIMA models learn fixed relationships between past and present values, which only remain valid if those statistical properties do not change; differencing is used to make a series stationary first.

</details>

<details>
<summary>What does a large spike in the ACF at lag 12 for monthly data tell you?</summary>

Values are strongly correlated with the same month a year earlier: yearly seasonality. A seasonal model with period 12 (or seasonal differencing at lag 12, or month features) is needed.

</details>

<details>
<summary>Why can't you use ordinary k-fold cross-validation for forecasting?</summary>

k-fold shuffles or interleaves time, so the model trains on observations that come after the test observations. That leaks future information and overestimates accuracy. Time-ordered backtesting trains only on the past.

</details>

<details>
<summary>What would happen if you computed roll_mean_7 without the shift(1) in example 3?</summary>

The rolling mean would include the current day's target, so the feature leaks the answer. Backtest MAE would drop suspiciously, but the model could not be used in reality because today's value is unknown when forecasting today.

</details>

<details>
<summary>Explain the three numbers in ARIMA(2, 1, 1).</summary>

p=2: the model uses the last two values (autoregressive terms). d=1: the series is differenced once before modelling. q=1: the model uses the last forecast error (moving-average term).

</details>

<details>
<summary>Your gradient-boosting forecast for a steadily growing product is flat at the level of last year's maximum. Why, and how do you fix it?</summary>

Tree models predict averages of training targets in leaves, so they cannot go beyond the range seen in training. Fix it by modelling differences or growth rates instead of levels, detrending first, or combining a linear trend model with the trees.

</details>

<details>
<summary>Practical task: modify example 3 to forecast 7 days ahead honestly. What must change?</summary>

Remove features that would not be known 7 days in advance: drop `lag_1` and compute the rolling mean from `shift(7)` instead of `shift(1)`, keeping `lag_7`, `lag_14`, calendar dummies and `t`. Then re-run the backtest. Expect a higher MAE than the one-day-ahead model, closer to the seasonal naive baseline.

</details>

## Related

- [[pandas-dataframes]]
- [[linear-regression]]
- [[decision-trees-ensembles]]
- [[model-evaluation]]
- [[feature-engineering]]
- [[inferential-statistics]]
