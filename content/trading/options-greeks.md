---
title: "Options Greeks and implied volatility"
summary: "How an option's price reacts to the underlying, time, volatility and rates: delta, gamma, theta, vega and rho, implied volatility, the intuition behind Black-Scholes with a from-scratch Python pricer, and why IV crush hurts option buyers after events."
parent: options-and-derivatives
order: 10
level: advanced
tags: [trading, options, greeks, volatility, black-scholes, python]
updated: 2026-12-08
sources:
  - https://www.jstor.org/stable/1831029
  - https://www.schwab.com/learn/story/get-to-know-option-greeks
  - https://www.optiver.com/insights/explainers/option-greeks/
  - https://www.theocc.com/Company-Information/Documents-and-Archives/Options-Disclosure-Document
  - https://www.cboe.com/tradable_products/sp_500/spx_options/specifications
---

## TL;DR

An option's price depends on five inputs: the underlying price, the strike, time to expiry, volatility and interest rates. The **Greeks** measure how much the price changes when one input moves: **delta** (underlying price), **gamma** (how fast delta changes), **theta** (one day passing), **vega** (one point of volatility) and **rho** (interest rates). **Implied volatility (IV)** is the volatility the market is pricing in, backed out from the option's price. Buyers are long gamma and vega but pay theta; sellers are the opposite. After a scheduled event, IV usually collapses (**IV crush**), which can make an option lose value even when the underlying moves your way.

## Core idea

### What drives an option's price

```mermaid
flowchart LR
  S["Underlying price"] -->|"delta, gamma"| P["Option price"]
  T["Time to expiry"] -->|"theta"| P
  V["Implied volatility"] -->|"vega"| P
  R["Interest rate"] -->|"rho"| P
  K["Strike, fixed"] --> P
  P --> G["Greeks = sensitivities used to manage risk"]
```

A model (most commonly **Black-Scholes**) turns these inputs into a theoretical price. Only one input, volatility, is not directly observable, which is why traders talk about options in terms of volatility.

### Black-Scholes in one page

Fischer Black and Myron Scholes (1973), with Robert Merton, priced a **European** option on a non-dividend-paying asset by assuming the price follows a random walk with constant volatility (lognormal returns), no transaction costs and continuous hedging. The result:

```text
d1 = [ ln(S/K) + (r + σ²/2)·T ] / (σ·√T)
d2 = d1 − σ·√T

Call = S·N(d1) − K·e^(−rT)·N(d2)
Put  = K·e^(−rT)·N(−d2) − S·N(−d1)
```

- `S` spot, `K` strike, `T` time to expiry in years, `r` risk-free rate (continuously compounded), `σ` (sigma) annualised volatility, `N()` the standard normal cumulative distribution function.
- **Intuition**: the call is "receive the stock, weighted by roughly how likely you are to exercise" minus "pay the discounted strike, weighted by the risk-neutral probability of exercise", where `N(d2)` is that probability.
- **Put-call parity** links the two for European options: `Call − Put = S − K·e^(−rT)`. If it is violated, arbitrageurs step in.

The assumptions are wrong in practice (volatility changes, prices jump, returns have fat tails), so traders use the model as a translation layer between price and implied volatility rather than as truth. For dividend-paying stocks or American options, extensions (Black-Scholes-Merton with a dividend yield, binomial trees) are used.

### The five Greeks

| Greek | Measures change in option price per... | Long call | Long put | Notes |
| --- | --- | --- | --- | --- |
| **Delta (Δ)** | +1 move in the underlying | 0 to +1 | −1 to 0 | ATM ≈ ±0.5; deep ITM → ±1; also a rough probability of finishing ITM |
| **Gamma (Γ)** | +1 move in the underlying, change in *delta* | + | + | Highest for ATM options near expiry |
| **Theta (Θ)** | one day passing | − (usually) | − (usually) | Time decay accelerates as expiry nears |
| **Vega (ν)** | +1 percentage point of IV | + | + | Highest for ATM, longer-dated options |
| **Rho (ρ)** | +1 percentage point in rates | + | − | Small for short-dated options |

Formulas (Black-Scholes, no dividends; `n()` is the standard normal density):

```text
Delta  call = N(d1)                put = N(d1) − 1
Gamma  = n(d1) / (S·σ·√T)          same for call and put
Vega   = S·n(d1)·√T                per 1.00 of σ; divide by 100 for per vol point
Theta  call = −S·n(d1)·σ/(2√T) − r·K·e^(−rT)·N(d2)     per year; divide by 365 for per day
       put  = −S·n(d1)·σ/(2√T) + r·K·e^(−rT)·N(−d2)
Rho    call = K·T·e^(−rT)·N(d2)    put = −K·T·e^(−rT)·N(−d2)   divide by 100 for per 1%
```

Short positions flip every sign: a short call has negative delta, negative gamma, positive theta, negative vega.

### Position Greeks

Greeks add up across a portfolio. Multiply each option's Greek by the quantity (lots × lot size, or contracts × 100) and sum. A **delta-neutral** position has total delta near zero, so small moves in the underlying barely change its value; its P&L then comes mainly from gamma, theta and vega. Market makers hedge their delta continuously and earn the bid-ask spread plus (they hope) the difference between implied and realised volatility.

The core trade-off: **gamma and theta are two sides of one coin.** Long options gain from big moves (gamma) and pay rent every day (theta). Short options collect that rent and get hurt by big moves.

### Volatility: historical vs implied

- **Historical (realised) volatility**: the annualised standard deviation of past returns (see [[volatility-indicators]]).
- **Implied volatility (IV)**: the σ that, plugged into the model, reproduces the option's market price. It is the market's forecast of future volatility plus a risk premium. IV of 20% means the market prices roughly a ±20% one-standard-deviation move over a year, or about ±20%/√252 ≈ ±1.26% per trading day.
- **Volatility smile/skew**: IV differs by strike. Index options usually show higher IV for OTM puts (crash insurance is in demand).
- **Volatility indices**: **India VIX** (from Nifty options) and the Cboe **VIX** (from SPX options) summarise 30-day implied volatility.
- **IV crush**: before a known event (earnings, RBI or Fed decision, budget, election result) IV rises because a big move is possible. Once the news is out, uncertainty disappears and IV drops sharply, deflating option prices even if the underlying moved.

Research consistently finds implied volatility tends to exceed subsequently realised volatility on average (the **variance risk premium**), which is why option selling earns small gains most of the time, and also why it suffers large losses in crashes.

## Explained simply

Picture the option price as a car's position on a road.

- **Delta** is the car's speed: if the stock moves ₹1, how many rupees does the option move?
- **Gamma** is the accelerator: how quickly speed changes. Near expiry, an ATM option has a hair-trigger accelerator; a small move flips it from nearly worthless to valuable.
- **Theta** is a slow leak in the fuel tank. Every day some time value drains away, and the leak gets faster in the final days.
- **Vega** is the weather forecast. If a storm (big move) is forecast, people pay more for umbrellas (options). Once the storm passes, umbrella prices collapse: that is IV crush.
- **Rho** is the road's gradient from interest rates; usually barely noticeable for short trips.

The option buyer is paying for the chance of a storm. The option seller is selling umbrellas and hopes for sunshine.

## Example

### 1. Delta and gamma, by hand

Hypothetical US stock at $100. A 30-day, 100-strike call costs $2.49 with delta 0.54 and gamma 0.069 (we compute these below).

- Stock rises $1 to $101: the call gains about delta + ½·gamma = 0.54 + 0.5 × 0.069 ≈ **$0.575**, to roughly $3.07. One contract (100 shares) gains about $57.50.
- After that move, the new delta ≈ 0.54 + 0.069 = **0.609**. The option now behaves more like stock.
- One day passes with no move: theta is −0.045, so the call loses about **$4.50 per contract**.

### 2. Black-Scholes and the Greeks in Python

This uses only the standard library (`math.erf` gives the normal CDF), so there is nothing to install.

```python
from math import log, sqrt, exp, erf, pi

def N(x):                      # standard normal CDF
    return 0.5 * (1 + erf(x / sqrt(2)))

def n(x):                      # standard normal PDF
    return exp(-x * x / 2) / sqrt(2 * pi)

def bs(S, K, T, r, sigma, kind="call"):
    """Black-Scholes price and Greeks for a European option (no dividends)."""
    d1 = (log(S / K) + (r + sigma**2 / 2) * T) / (sigma * sqrt(T))
    d2 = d1 - sigma * sqrt(T)
    if kind == "call":
        price = S * N(d1) - K * exp(-r * T) * N(d2)
        delta = N(d1)
        theta = -S * n(d1) * sigma / (2 * sqrt(T)) - r * K * exp(-r * T) * N(d2)
        rho = K * T * exp(-r * T) * N(d2)
    else:
        price = K * exp(-r * T) * N(-d2) - S * N(-d1)
        delta = N(d1) - 1
        theta = -S * n(d1) * sigma / (2 * sqrt(T)) + r * K * exp(-r * T) * N(-d2)
        rho = -K * T * exp(-r * T) * N(-d2)
    gamma = n(d1) / (S * sigma * sqrt(T))
    vega = S * n(d1) * sqrt(T)
    return {"price": price, "delta": delta, "gamma": gamma,
            "theta_per_day": theta / 365,      # per calendar day
            "vega_per_1pct": vega / 100,       # per 1 vol point
            "rho_per_1pct": rho / 100}         # per 1% rate move

def implied_vol(target, S, K, T, r, kind="call", lo=0.001, hi=3.0):
    """Find sigma so that the BS price matches the market price (bisection)."""
    for _ in range(100):
        mid = (lo + hi) / 2
        if bs(S, K, T, r, mid, kind)["price"] > target:
            hi = mid          # model too expensive -> lower vol
        else:
            lo = mid
    return mid

# 1) US stock: S=100, K=100, 30 days, r=5%, IV=20%
for kind in ("call", "put"):
    g = bs(100, 100, 30 / 365, 0.05, 0.20, kind)
    print(kind, {k: round(v, 4) for k, v in g.items()})

# 2) Back out IV from a market price of 2.80
print("IV for call priced 2.80:", round(implied_vol(2.80, 100, 100, 30 / 365, 0.05), 4))

# 3) IV crush: Nifty 24000 straddle, 2 days to expiry before an event (IV 22%),
#    next day Nifty is up 100 points but IV has fallen to 12%
S, K, r = 24_000, 24_000, 0.065
before = bs(S, K, 2 / 365, r, 0.22)["price"] + bs(S, K, 2 / 365, r, 0.22, "put")["price"]
after = bs(S + 100, K, 1 / 365, r, 0.12)["price"] + bs(S + 100, K, 1 / 365, r, 0.12, "put")["price"]
print("straddle before:", round(before, 1), "after:", round(after, 1))
```

Expected output:

```text
call {'price': 2.4934, 'delta': 0.54, 'gamma': 0.0692, 'theta_per_day': -0.045, 'vega_per_1pct': 0.1138, 'rho_per_1pct': 0.0423}
put {'price': 2.0833, 'delta': -0.46, 'gamma': 0.0692, 'theta_per_day': -0.0313, 'vega_per_1pct': 0.1138, 'rho_per_1pct': -0.0395}
IV for call priced 2.80: 0.2269
straddle before: 311.9 after: 148.1
```

How to read it:

- **Put-call parity check**: call − put = 2.4934 − 2.0833 = 0.4101. And S − K·e^(−rT) = 100 − 100 × e^(−0.05 × 30/365) = 100 − 99.5899 = 0.4101. It matches.
- **Delta**: call 0.54 and put −0.46 differ by exactly 1, as the formulas imply. Gamma and vega are identical for the call and put.
- **Vega**: if IV rises from 20% to 21%, the call gains about $0.11 (≈ $11 per contract).
- **Implied vol**: a market price of $2.80 instead of $2.49 implies IV ≈ 22.7%. Traders say "the option is trading at 22.7 vol".
- **IV crush**: the straddle (long call + long put, see [[options-strategies]]) cost ₹311.9 per unit. Nifty moved 100 points, but with IV down from 22% to 12% and a day gone, the straddle is worth ₹148.1. Per lot of 65: (148.1 − 311.9) × 65 ≈ **−₹10,647**. The buyer was "right that something would happen" and still lost over half the premium, because the move was smaller than what the price implied.

### 3. The expected move from IV

The ATM straddle price is a quick estimate of the move the market expects by expiry. Here 311.9 / 24,000 ≈ 1.3%. A rough cross-check from IV: 24,000 × 0.22 × √(2/365) × 0.8 ≈ 24,000 × 0.22 × 0.074 × 0.8 ≈ 312 (the 0.8 ≈ √(2/π) converts a standard deviation into an average absolute move). If you do not expect a move bigger than this, buying the straddle is a bet against the odds the market is quoting.

## Pitfalls

- **Treating delta as a fixed number.** Delta changes with price (gamma), time and IV. A position that is delta-neutral at 10:00 may not be at 11:00, especially near expiry.
- **Underestimating gamma risk near expiry.** Short ATM options on expiry day (0DTE SPX, Tuesday Nifty weeklies) can swing from small profit to large loss within minutes. This is why SEBI added an extra 2% margin on short options on expiry day from November 2024.
- **Buying options before events without pricing IV.** Earnings, budgets and policy meetings come with inflated IV. Compare the implied move to what you expect; otherwise IV crush does the damage.
- **Units.** Theta can be quoted per calendar day or per trading day; vega per 1.00 of sigma or per vol point; rates as decimals. Check before comparing your numbers with a broker's option chain.
- **Using Black-Scholes as truth.** It ignores jumps, fat tails and the volatility skew, and it prices European options without dividends. Use it for intuition and IV conversion, not as a source of "mispriced" options.
- **Selling vol because it "usually wins".** The variance risk premium is real on average, but losses cluster in crashes (2008, March 2020). Size small and define the maximum loss.

> **Note:** A broker's option chain already shows IV and Greeks. Writing the pricer yourself is for understanding them; trust exchange or broker data for live decisions, and remember their model inputs (rate, dividend, day count) may differ from yours.

## Revision questions

<details>
<summary>An ATM call has delta 0.5 and gamma 0.05. The stock rises by 2. Roughly how much does the option gain, and what is its new delta?</summary>

Change ≈ delta·ΔS + ½·gamma·ΔS² = 0.5 × 2 + 0.5 × 0.05 × 4 = 1.0 + 0.1 = 1.1. New delta ≈ 0.5 + 0.05 × 2 = 0.6.

</details>

<details>
<summary>What is implied volatility and how is it obtained?</summary>

It is the volatility input that makes a pricing model (e.g. Black-Scholes) reproduce the option's observed market price. There is no closed form, so it is found numerically, for example by bisection or Newton's method on vega. It reflects the market's expected future volatility plus a risk premium.

</details>

<details>
<summary>Why is an option buyer said to be "long gamma, short theta"?</summary>

Long options benefit from large moves because delta moves in their favour as the price moves (positive gamma), but they lose time value every day (negative theta). The seller has the opposite profile: earns theta, suffers in big moves.

</details>

<details>
<summary>What is IV crush, and who benefits from it?</summary>

After a scheduled event the uncertainty is resolved, so implied volatility falls sharply and option prices drop even if the underlying moved. Option buyers (long vega) lose; option sellers (short vega) gain, provided the actual move was smaller than the move priced in.

</details>

<details>
<summary>State put-call parity for European options and verify it for S=100, K=100, r=5%, T=30/365, call 2.4934, put 2.0833.</summary>

Call − Put = S − K·e^(−rT). Left side: 2.4934 − 2.0833 = 0.4101. Right side: 100 − 100 × e^(−0.004110) = 100 − 99.5899 = 0.4101. They match.

</details>

<details>
<summary>Which options have the highest vega and which have the highest gamma?</summary>

Vega is highest for at-the-money options with a long time to expiry (more time for volatility to matter). Gamma is highest for at-the-money options very close to expiry, where delta can swing from near 0 to near 1 on a small move.

</details>

## Related

- [[options-and-derivatives]]
- [[options-strategies]]
- [[volatility-indicators]]
- [[macro-and-news-events]]
- [[risk-management]]
- [[market-data-with-python]]
