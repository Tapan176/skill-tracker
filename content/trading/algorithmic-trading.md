---
title: "Algorithmic trading"
summary: "Trading with rules a computer executes: the main types (trend, mean reversion, statistical arbitrage, market making, execution algos), the pipeline from data to monitoring, what is realistic for retail, and the rules in India (SEBI 2025 framework) and the US."
parent: trading-strategies
order: 60
level: intermediate
tags: [trading, algorithmic-trading, systematic, python, regulation]
updated: 2026-12-08
sources:
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/algorithmic-trading
  - https://www.sec.gov/files/algo_trading_report_2020.pdf
  - https://www.sebi.gov.in/legal/circulars/feb-2025/safer-participation-of-retail-investors-in-algorithmic-trading_91614.html
  - https://www.sebi.gov.in/legal/circulars/sep-2025/extension-of-timeline-for-implementation-of-sebi-circular-dated-february-04-2025-on-safer-participation-of-retail-investors-in-algorithmic-trading-_96979.html
  - https://www.kotakneo.com/investing-guide/articles/retail-algo-trading-rules-nse-circular/
  - https://www.sec.gov/news/press-release/2013-222
---

## TL;DR

**Algorithmic trading** ("algo trading") means a computer program decides and/or places orders according to precise, pre-defined rules. It is not a strategy in itself: any rule-based idea (trend following, mean reversion, arbitrage, market making, or simply executing a big order efficiently) can be automated. Algos remove hesitation and emotion and let you test ideas on historical data, but they also execute mistakes at machine speed. In India, retail API-based algos fall under SEBI's February 2025 framework (fully applicable from 1 April 2026): orders must carry exchange-issued algo IDs, APIs need static IPs, and algos above 10 orders per second must be registered.

## Core idea

### Systematic vs discretionary

A **discretionary** trader looks at charts and news and decides. A **systematic** trader writes rules first and follows them exactly. Algorithmic trading is the systematic approach carried out by code. Benefits and costs:

| Benefit | Matching risk |
| --- | --- |
| Rules can be **backtested** on years of history | **Overfitting**: rules that fit the past by chance (see [[backtesting-pitfalls]]) |
| No fear, greed or hesitation at the moment of the trade | Bugs and bad data are executed without hesitation either |
| Can watch hundreds of instruments at once | Monitoring and infrastructure become your job |
| Fast, consistent execution | Speed is relative: professionals are far faster |

### Types of algorithmic strategies

| Type | What it does | Typical holding | Realistic for retail? |
| --- | --- | --- | --- |
| **Trend following / momentum** | Buys breakouts or strength, sells weakness (see [[trend-following-and-mean-reversion]]) | Days to months | Yes |
| **Mean reversion** | Fades stretched moves back toward an average | Minutes to days | Yes, with care over costs |
| **Statistical arbitrage** | Trades many related instruments (e.g. **pairs**) when their price relationship diverges | Minutes to weeks | Limited: needs good data, short selling and low costs |
| **Market making** | Posts bids and offers continuously, earns the spread, manages inventory | Seconds | Not realistically; needs exchange-level speed and rebates |
| **High-frequency trading (HFT)** | Exploits tiny, very short-lived inefficiencies with co-located servers | Microseconds to seconds | No |
| **Execution algos** | Split a large order to reduce market impact: **TWAP** (evenly over time), **VWAP** (in line with typical volume), **POV** (a fixed percentage of volume), **implementation shortfall** | Minutes to days | Used by brokers and institutions; retail sees them as order types |
| **Event-driven** | Reacts to scheduled events (earnings, index changes) or parsed news | Minutes to weeks | Sometimes |

Execution algorithms answer "how do I buy?", not "what should I buy?". A large share of algorithmic volume in US equities is execution and market making rather than directional prediction; the SEC's 2020 staff report on algorithmic trading describes this landscape.

### The pipeline

Every trading bot, from a hobby script to a hedge fund system, has the same stages:

```mermaid
flowchart LR
  D["Market data: OHLCV, ticks"] --> C["Clean and store"]
  C --> S["Signal: strategy rules"]
  S --> R["Risk checks: size, limits, kill switch"]
  R --> E["Execution: broker API orders"]
  E --> M["Monitoring: fills, P&L, logs, alerts"]
  M -->|"feedback"| S
  C --> B["Research: backtest, walk-forward"]
  B -->|"approved rules"| S
```

1. **Data**: historical and live prices; corporate-action adjusted for stocks; correct timestamps and time zones.
2. **Research**: backtest the rules with realistic costs and slippage, then **walk-forward** or out-of-sample test (see [[backtesting]]).
3. **Signal**: the code that turns current data into a desired position.
4. **Risk**: pre-trade checks that override the signal, such as maximum position size, maximum order value, maximum daily loss, a price sanity check (reject an order far from the last price) and a **kill switch** that flattens everything and stops trading.
5. **Execution**: sends orders through a broker API, handles partial fills, rejections and reconnects.
6. **Monitoring**: logs every decision, compares live results with the backtest, alerts you when something is off.

### Retail realities

- **Most of the work is not the strategy.** Data cleaning, error handling, broker API quirks, restarts and logging take most of the effort.
- **A backtest is a hypothesis.** Live results are usually worse because of costs, slippage, data differences and regime change.
- **Latency does not matter for slower strategies.** A daily-bar trend system works fine on a laptop or a small cloud server; trying to compete on speed does not.
- **Bought or "black box" algos** sold with spectacular backtests are a common trap. If the seller had a reliable edge, selling it would usually be the worse business.
- **Failures are fast.** Knight Capital, a large US market maker, lost more than $460 million in the first 45 minutes of trading on 1 August 2012 after a faulty software deployment sent millions of unintended orders (SEC, 2013). The 6 May 2010 **Flash Crash** showed how automated selling can cascade across markets in minutes.

### Regulation

**India (SEBI).** The circular "Safer participation of retail investors in Algorithmic trading" (4 February 2025) set the framework for retail API trading:

- The **broker is the principal**; algo providers act as the broker's agents and must be **empanelled** with exchanges.
- Every algo order carries an **exchange-provided unique identifier** for audit trails.
- No **open APIs**: access needs a unique API key plus a **whitelisted static IP**, with OAuth-based two-factor authentication.
- Self-built algos by tech-savvy retail investors must be **registered** with the exchange through the broker if they exceed an **orders-per-second threshold**, set by NSE's implementation standards at **10 orders per second** per exchange.
- **White box** algos (logic disclosed and replicable) and **black box** algos (logic hidden) are distinguished; black-box providers must register as **Research Analysts**.
- Exchanges keep a **kill switch** to halt a specific algo ID.

The original start date of 1 August 2025 was extended; SEBI's September 2025 circular phased it in from 1 October 2025, with the framework applying fully to all brokers from **1 April 2026**. Check your broker's current API rules before building anything.

**United States.** There is no special licence for an individual trading their own account through a broker API, but the surrounding rules matter: brokers must run pre-trade risk controls under the SEC's **Market Access Rule** (Rule 15c3-5), FINRA requires people who primarily design or significantly modify algorithmic strategies at member firms to register, and margin rules apply to automated trading exactly as to manual trading (including the intraday margin standard replacing the pattern day trader rule from 4 June 2026; see [[day-trading]]). **Spoofing** (placing orders you intend to cancel to mislead others) and other manipulative patterns are illegal whether a human or a bot does them.

## Explained simply

Think of a train network.

- A **discretionary trader** is a driver who looks out of the window and decides when to speed up or brake.
- An **algorithmic trader** writes the timetable and the signalling rules in advance, and the train runs automatically. The rules were tested on simulations of past journeys (the backtest).

The automation is great: the train never panics, never gets tired, and can run hundreds of routes at once. But if there is a mistake in the timetable, every train follows it perfectly, all at once. That is why the network needs safety systems that override the timetable: speed limits (position limits), automatic brakes when something looks wrong (price sanity checks), and an emergency stop for the whole network (the kill switch). Building and maintaining those safety systems is most of the real work.

## Example

### A minimal bot with risk checks and a kill switch

This is a teaching skeleton, not a trading system. A `PaperBroker` stands in for a real broker API (in practice you would call Alpaca's paper API, Zerodha Kite Connect or Interactive Brokers; see [[broker-apis-and-live-trading]]). The bot follows the pipeline: receive a bar, check the kill switch, compute a toy signal, apply risk limits, execute. Prices are hypothetical USD.

```python
from dataclasses import dataclass, field

@dataclass
class PaperBroker:                     # stands in for a real broker API
    cash: float = 100_000.0
    qty: int = 0
    fills: list = field(default_factory=list)

    def market_order(self, side, qty, price, cost_per_share=0.01):
        sign = 1 if side == "BUY" else -1
        self.qty += sign * qty
        self.cash -= sign * qty * price + qty * cost_per_share   # pay costs both ways
        self.fills.append((side, qty, price))

class Bot:
    def __init__(self, broker, max_qty=100, max_daily_loss=300.0):
        self.broker, self.max_qty, self.max_daily_loss = broker, max_qty, max_daily_loss
        self.start_equity = broker.cash
        self.prices, self.killed = [], False

    def equity(self, price):
        return self.broker.cash + self.broker.qty * price

    def on_bar(self, price):
        self.prices.append(price)
        # 1) Monitoring / kill switch: stop everything if the daily loss limit is hit
        if self.equity(price) - self.start_equity <= -self.max_daily_loss and not self.killed:
            if self.broker.qty:
                self.broker.market_order("SELL", self.broker.qty, price)   # flatten
            self.killed = True
            print(f"KILL SWITCH at {price}: equity {self.equity(price):,.2f}")
        if self.killed or len(self.prices) < 3:
            return
        # 2) Signal: 3-bar breakout (toy rule, not an edge)
        want_long = price > max(self.prices[-3:-1])
        want_flat = price < min(self.prices[-3:-1])
        # 3) Risk check, then 4) execution
        if want_long and self.broker.qty == 0:
            qty = min(self.max_qty, int(self.broker.cash * 0.5 // price))   # cap size
            self.broker.market_order("BUY", qty, price)
            print(f"BUY  {qty} @ {price}")
        elif want_flat and self.broker.qty > 0:
            print(f"SELL {self.broker.qty} @ {price}")
            self.broker.market_order("SELL", self.broker.qty, price)

prices = [100, 101, 102, 103, 102.5, 101, 102, 104, 103, 101, 100.5, 99, 98]   # hypothetical USD
bot = Bot(PaperBroker())
for p in prices:
    bot.on_bar(p)
print(f"final equity: {bot.equity(prices[-1]):,.2f}  fills: {len(bot.broker.fills)}")
```

Expected output:

```text
BUY  100 @ 102
SELL 100 @ 101
BUY  100 @ 104
KILL SWITCH at 101: equity 99,596.00
final equity: 99,596.00  fills: 4
```

Trace the arithmetic:

1. Buy 100 at $102: cash = 100,000 − 10,200 − 1 (costs) = $89,799.
2. Sell 100 at $101: cash = 89,799 + 10,100 − 1 = $99,898 (a $102 loss including costs).
3. Buy 100 at $104: cash = 99,898 − 10,400 − 1 = $89,497.
4. At $101, equity = 89,497 + 100 × 101 = $99,597, which is $403 below the starting $100,000, beyond the $300 limit. The kill switch sells 100 at $101: cash = 89,497 + 10,100 − 1 = **$99,596**, and the bot ignores all later bars, so the drops to $99 and $98 cost nothing.

Notice what this toy lacks and a real bot needs: handling of order rejections and partial fills, reconnection after network drops, persistent state (so a restart knows its positions), logging to a file, alerts to your phone, a check that data is not stale, and reconciliation of the bot's position with the broker's. The [[algo-trading-python]] section builds these up step by step.

## Pitfalls

- **Going live straight from a backtest.** Run on paper (or tiny size) first and compare live fills with backtest assumptions for weeks.
- **No kill switch or loss limit.** A loop bug can send hundreds of orders in seconds. Build limits in code and set them at the broker where possible.
- **Look-ahead bias in the signal.** Using today's close to trade at today's close is impossible in reality. Shift signals by one bar (see [[backtester-in-python]]).
- **Ignoring the broker's and exchange's rules.** Under SEBI's framework, unregistered high-frequency order bursts, open API access or using someone else's credentials can get your access blocked.
- **Buying black-box strategies on the strength of a backtest.** You cannot verify them, and SEBI now requires black-box providers to be registered research analysts.
- **Confusing automation with edge.** Automating a strategy with no edge loses money faster and more consistently.

> **Note:** Treat your first live algo as a test of your infrastructure, not of your strategy. Trade the minimum size, log everything, and check every fill by hand for the first few weeks.

## Revision questions

<details>
<summary>What is algorithmic trading, and is it a strategy?</summary>

It is trading where a computer program decides and/or places orders according to pre-defined rules. It is not a strategy itself but a way of executing any rule-based strategy, such as trend following, mean reversion, arbitrage, market making or order execution.

</details>

<details>
<summary>Name the stages of an algorithmic trading pipeline.</summary>

Data (fetch, clean, store), research (backtest and out-of-sample tests), signal generation, risk checks (limits, sanity checks, kill switch), execution through a broker API, and monitoring (logs, P&L, alerts, comparing live with backtest).

</details>

<details>
<summary>What is the difference between an execution algorithm such as VWAP or TWAP and a trading strategy?</summary>

An execution algorithm decides how to buy or sell a given quantity (spreading it over time or volume to reduce market impact). A trading strategy decides what and when to buy or sell. Execution algos have no view on direction.

</details>

<details>
<summary>What are the key features of SEBI's February 2025 retail algo framework?</summary>

Brokers are principals and algo providers their empanelled agents; all algo orders carry an exchange-issued ID; no open APIs (unique API keys, whitelisted static IP, OAuth with 2FA); self-built algos above the orders-per-second threshold (10 per second per exchange under NSE's standards) must be registered; black-box providers must register as research analysts; exchanges can kill a specific algo ID. It applies fully from 1 April 2026.

</details>

<details>
<summary>Why is a kill switch essential, and what should it do?</summary>

Because automated systems can repeat a mistake many times very quickly (as Knight Capital's 2012 loss of more than $460 million in 45 minutes showed). A kill switch should stop new orders, cancel open orders and flatten positions when a predefined condition is met, such as a maximum daily loss, abnormal order counts or stale data.

</details>

## Related

- [[algo-trading-python]]
- [[backtesting]]
- [[backtester-in-python]]
- [[broker-apis-and-live-trading]]
- [[trend-following-and-mean-reversion]]
- [[taxes-and-regulation]]
