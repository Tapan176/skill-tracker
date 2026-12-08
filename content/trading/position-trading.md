---
title: "Position trading"
summary: "Holding trades for weeks to months to ride major trends: weekly-chart trend following, combining it with fundamentals, wide trailing stops, pyramiding, and why long flat or losing stretches are part of the deal."
parent: trading-strategies
order: 40
level: intermediate
tags: [trading, position-trading, trend-following, weekly-charts, fundamentals]
updated: 2026-12-08
sources:
  - https://www.nasdaq.com/glossary/p/position-trader
  - https://corporatefinanceinstitute.com/resources/capital_markets/position-trader/
  - https://www.aqr.com/Insights/Research/Journal-Article/A-Century-of-Evidence-on-Trend-Following-Investing
  - https://papers.ssrn.com/abstract=2089463
  - https://www.cmegroup.com/education/articles-and-reports/trend-following-with-managed-futures-historical-perspectives.html
---

## TL;DR

**Position trading** means holding trades for weeks to months to capture a large part of a major trend. Position traders work mostly from **weekly charts**, use **trend-following** rules (such as staying long while price is above a rising 30 or 40-week moving average), often add a **fundamental** filter (earnings growth, sector strength, macro backdrop), and use wide **trailing stops**. They trade rarely, so costs barely matter, but they must sit through long drawdowns, give back part of their profits at the end of every trend, and avoid the urge to act on daily noise.

## Core idea

### Where position trading sits

A position trader is between a swing trader (days to weeks) and a long-term investor (years). The difference from investing is that a position trader has a defined exit rule based on price: they will sell when the trend ends, even if they still like the company. The difference from swing trading is the size of the move targeted: not one leg of a trend, but most of the trend.

| | Swing trading | Position trading | Buy-and-hold investing |
| --- | --- | --- | --- |
| Hold | Days to weeks | Weeks to months (sometimes a year+) | Years |
| Main chart | Daily | Weekly | Rarely charts; fundamentals |
| Exit trigger | Target, stop, time stop | Trend break, trailing stop | Thesis change, rebalancing |
| Trades per year | Tens | A handful to ~20 | Very few |
| Win rate (typical) | Moderate | Often low (30 to 45%) | N/A |
| Where returns come from | Many small-to-medium wins | A few very large wins | Long-run growth and dividends |

### Trend following on weekly charts

A **weekly chart** shows one bar per week (Monday open to Friday close), which filters out daily noise. Common rules:

- **Moving-average filter**: long while the weekly close is above the **30-week** (about 150-day) or **40-week** (about 200-day) SMA, and that average is rising. Exit on a weekly close below it.
- **Moving-average crossover**: long while the 10-week SMA is above the 40-week SMA (see [[moving-averages]]).
- **Breakout (Donchian channel)**: buy when price makes a new N-week high (e.g. 20 or 52 weeks), exit on a new M-week low. The famous **Turtle Traders** of the 1980s used daily breakout rules of this kind in futures.
- **Stage analysis** (popularised by Stan Weinstein): classify each chart as Stage 1 basing, Stage 2 advancing, Stage 3 topping, Stage 4 declining; only buy in early Stage 2.

The academic name for this effect is **time-series momentum**: an asset's own past 12-month return tends to predict its next month's return. Moskowitz, Ooi and Pedersen (2012) documented it across 58 futures and forward markets, and AQR's "A Century of Evidence on Trend-Following Investing" (Hurst, Ooi and Pedersen) simulated a diversified trend strategy back to 1880 and found it consistently profitable over the following 110 years. Note: these are diversified portfolios across many markets; a single stock with a moving-average rule is much noisier.

### Combining fundamentals

Many position traders use fundamentals as a filter, then price to time entry and exit:

- **Earnings and revenue growth**: rising earnings estimates and accelerating growth support long trends (see [[fundamental-analysis]] and [[financial-statements]]).
- **Relative strength**: the stock and its sector are outperforming the index (Nifty 50 or S&P 500).
- **Valuation sanity check**: avoid paying any price; see [[valuation-ratios]].
- **Macro backdrop**: rate cycles and inflation change which sectors trend (see [[macro-and-news-events]]).

Price stays in charge of the exit: a great company in a broken trend is still a losing trade for a position trader.

```mermaid
flowchart TD
  U["Universe: liquid stocks or ETFs"] --> F{"Fundamental filter: growth, sector strength"}
  F -->|"fails"| X["Ignore"]
  F -->|"passes"| W{"Weekly trend: close above rising 30-week SMA?"}
  W -->|"no"| L["Watchlist, check weekly"]
  W -->|"yes"| E["Enter, size from stop distance"]
  E --> T["Trail stop: weekly close below SMA or 3x ATR"]
  T --> P{"Trend still intact?"}
  P -->|"yes, new high"| A["Optionally add (pyramid)"]
  A --> T
  P -->|"no"| O["Exit whole position"]
```

### Stops, pyramiding and drawdowns

- **Wide stops**: a weekly trend needs room. Typical stops are 2 to 4 times the weekly **ATR** (average true range, a volatility measure; see [[volatility-indicators]]) or a weekly close below the key moving average. Wider stops mean smaller positions for the same risk.
- **Trailing stop**: a stop that only moves in the trade's favour, locking in profit as the trend extends (see [[stop-loss-placement]]).
- **Pyramiding**: adding to a winning position after it moves in your favour, with each addition sized so the total risk (from the raised stop) stays within limits. Never add to losers.
- **Giveback**: trend followers exit after the trend has turned, so they always give back part of the open profit. That is the price of catching the big middle of the move.
- **Whipsaws**: in sideways markets the price crosses the average back and forth, producing a string of small losses. These losing stretches can last months.

## Explained simply

Position trading is like sailing across a large lake using the wind. You don't paddle against it, and you don't react to every ripple (daily noise). You check the wind direction once a week (the weekly chart). If it is blowing steadily toward your destination (an uptrend), you raise the sail and stay on course for weeks. If it dies down or turns (the trend breaks), you lower the sail, even if you are not where you hoped to be.

Some weeks the wind swirls around and you raise and lower the sail several times for nothing (whipsaws). That is annoying but cheap. The trips that matter are the few long, steady crossings, and you only catch those if you are patient enough to stay on board.

## Example

### 1. A weekly trend filter in pandas

This creates two years of hypothetical daily prices for a US stock (a rally, then a decline), converts them to **weekly** closes with `resample`, and applies a simple rule: be long while the weekly close is above a rising 30-week SMA (rising = higher than four weeks ago).

```python
import numpy as np
import pandas as pd

# Hypothetical daily closes for a US stock over ~2 years: rally, then a decline
rng = np.random.default_rng(3)
days = pd.bdate_range("2024-01-01", "2025-12-31")
drift = np.where(np.arange(len(days)) < 330, 0.0020, -0.0020)   # up phase, then down phase
daily = pd.Series(100 * np.exp(np.cumsum(drift + rng.normal(0, 0.010, len(days)))), index=days)

weekly = daily.resample("W-FRI").last()          # one close per week (Friday)
sma30 = weekly.rolling(30).mean()                 # 30-week moving average
in_trend = (weekly > sma30) & (sma30 > sma30.shift(4))   # above a rising 30-week SMA

# Position changes: 1 = enter, -1 = exit (decided on Friday close, acted on next week)
changes = in_trend.astype(int).diff()
signals = changes[changes != 0].dropna()
for date, s in signals.items():
    print(date.date(), "ENTER" if s > 0 else "EXIT ", f"close={weekly[date]:.2f} sma30={sma30[date]:.2f}")
print("weeks in trade:", int(in_trend.sum()), "of", int(sma30.notna().sum()))
print(f"highest weekly close: {weekly.max():.2f} on {weekly.idxmax().date()}")
```

Expected output:

```text
2024-08-23 ENTER close=139.14 sma30=119.45
2025-05-30 EXIT  close=193.90 sma30=194.69
2025-08-22 ENTER close=206.30 sma30=203.20
2025-08-29 EXIT  close=199.55 sma30=202.99
weeks in trade: 41 of 76
highest weekly close: 213.55 on 2025-03-21
```

How to read it:

- The first entry is on the first week the 30-week SMA and its 4-week slope both exist (with real data you would have more history).
- The main trade runs from about 139 to about 194, roughly +39%, over 40 weeks. It exits more than two months after the peak (213.55), giving back about 20 points: the classic trend-following giveback.
- The August 2025 re-entry and exit a week later is a **whipsaw**: a small loss (206.30 to 199.55) when price briefly poked back above the average.

### 2. Sizing with a wide ATR stop

Hypothetical Indian stock on a weekly chart: price ₹2,400, weekly ATR(14) = ₹120. Account ₹10,00,000, risk 1% = ₹10,000.

- Initial stop = entry − 3 × ATR = 2,400 − 360 = **₹2,040**. Risk per share = ₹360
- Quantity = 10,000 / 360 = 27.7, round down to **27 shares**; position value = 27 × 2,400 = ₹64,800 (6.5% of the account)

Compare a swing trade on the same stock with a ₹60 stop: 166 shares. The position trader holds far fewer shares because the stop is six times wider. Same rupee risk, more room to breathe.

**Pyramiding:** price rises to ₹2,800 and the trailing stop is raised to ₹2,460 (2,800 − 3 × 120 using an unchanged ATR, for simplicity). The original 27 shares now have locked-in profit of 27 × (2,460 − 2,400) = ₹1,620, so their risk is gone. To add a second unit risking 1R, measure from the shared stop: 2,800 − 2,460 = ₹340 per share, so 10,000 / 340 = 29.4, round down to **29 more shares**. If the stop at ₹2,460 is hit, the new shares lose 29 × 340 = ₹9,860, offset by the ₹1,620 locked in on the first lot: a net loss of ₹8,240, still under 1R for the whole position.

### 3. Tax angle (India and US)

Holding period changes the tax treatment. In India (rules applying from 23 July 2024), listed equity held more than 12 months is a long-term capital gain taxed at 12.5% above an annual exemption of ₹1.25 lakh, versus 20% for short-term gains. In the US, assets held more than one year qualify for lower long-term capital gains rates. Position trades that cross these thresholds can keep noticeably more after tax; check current law in [[taxes-and-regulation]].

## Pitfalls

- **Checking daily and reacting to noise.** If your rules are weekly, act on weekly closes. Daily panic exits destroy the edge.
- **Expecting a high win rate.** Many trend-following systems win only 30 to 45% of trades. The profits come from a few large winners, so cutting those short ruins the maths.
- **Turning into an investor when it goes wrong.** "It's a great company, I'll hold" after the exit signal is how a position trade becomes a long-term loss.
- **Concentration.** With only a few positions, one bad stock dominates results. Diversify across sectors or use index ETFs and futures.
- **Ignoring corporate actions.** Splits and bonus issues distort price history; use adjusted data (see [[stocks-and-equities]]).
- **Leverage on long holds.** Margin interest and the risk of a margin call during a normal 20% drawdown make leveraged position trading dangerous (see [[margin-and-leverage]]).

> **Note:** Trend following has decades of evidence when applied to diversified portfolios of futures across asset classes. Applied to a handful of stocks, results are much more variable, and long losing or flat periods (sometimes a year or more) are normal, not a sign the rules are broken.

## Revision questions

<details>
<summary>How does position trading differ from swing trading and from buy-and-hold investing?</summary>

It targets most of a major trend over weeks to months, rather than one swing over days. Unlike buy-and-hold investing, it has a price-based exit rule: the position is sold when the trend breaks, whatever the trader thinks of the company.

</details>

<details>
<summary>Give two weekly-chart trend-following rules a position trader might use.</summary>

Stay long while the weekly close is above a rising 30 or 40-week SMA and exit on a weekly close below it; or stay long while the 10-week SMA is above the 40-week SMA. A breakout rule (buy a new 52-week high, exit on a new 20-week low) is another option.

</details>

<details>
<summary>What is time-series momentum, and what evidence supports it?</summary>

It is the tendency of an asset's own past return (for example over 12 months) to predict its near-future return. Moskowitz, Ooi and Pedersen (2012) found it across 58 futures and forward markets, and AQR's century-long study (Hurst, Ooi and Pedersen) found a diversified trend strategy consistently profitable in simulations going back to 1880.

</details>

<details>
<summary>Price ₹2,400, weekly ATR ₹120, stop at 3 × ATR, risk ₹10,000. How many shares?</summary>

Stop distance = 3 × 120 = ₹360. Quantity = 10,000 / 360 = 27.7, so 27 shares (₹64,800 position).

</details>

<details>
<summary>What is pyramiding, and what rule keeps it safe?</summary>

Pyramiding is adding to a winning position as the trend extends. It stays safe if you only add after the trailing stop has been raised so the earlier units carry little or no risk, and each addition is sized so total open risk stays within your per-trade limit. Never add to a losing position.

</details>

## Related

- [[trading-strategies]]
- [[trend-following-and-mean-reversion]]
- [[swing-trading]]
- [[moving-averages]]
- [[stop-loss-placement]]
- [[fundamental-analysis]]
