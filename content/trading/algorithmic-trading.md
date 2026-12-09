---
title: "Algorithmic trading"
summary: "Trading with rules a computer executes: the main types (trend, mean reversion, statistical arbitrage, market making, execution algos), the pipeline from data to monitoring, what is realistic for retail, and the rules in India (SEBI 2025 framework) and the US."
parent: trading-strategies
order: 60
level: intermediate
tags: [trading, algorithmic-trading, systematic, python, regulation]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

Most people who trade by hand know roughly what they *should* do: cut a loss at a certain point, only buy when a certain pattern appears, never risk more than a fixed amount. Then the moment arrives, the price is moving, and they hesitate, hope, or break their own rules. They also cannot honestly say whether their rules ever worked, because they never tested them on past data. **Algorithmic trading** ("algo trading") is the answer to both problems: write the rules down so precisely that a computer program can follow them, test them on history, and let the program place the orders. The catch is that a program follows *bad* rules just as faithfully, and much faster than any human can notice.

### The picture to keep in your head

Think of a railway network.

- A **discretionary** trader is a train driver who looks out of the window and decides when to speed up or brake.
- A **systematic** trader writes the timetable and signalling rules in advance. Algorithmic trading is that timetable run automatically by code.
- Before the trains run, you replay the timetable against records of past journeys. That replay is a **backtest**: running the rules over historical prices to see what would have happened. A timetable tuned so carefully to past journeys that it only works on them is **overfitted**.
- The safety systems that override the timetable are the **risk checks**: a speed limit (**maximum position size**), automatic brakes when something looks wrong (a **price sanity check** that rejects an order far from the last price, or a **maximum daily loss**), and an emergency stop for the whole network (the **kill switch**, which closes every position and stops trading).
- The signal box that actually throws the points is the **broker API**: the programming interface your code uses to send orders to your broker.

Where the analogy breaks: trains on a timetable get where they are going. A trading algorithm only makes money if its rules have a real **edge** (a repeatable reason to profit after costs). Automation adds discipline and speed, not edge.

### Step by step: a toy bot on thirteen prices

Here is a toy bot (the same one built in code further down this page). It starts with $100,000 in cash, pays $0.01 per share in costs on every trade, buys at most 100 shares, and has a $300 maximum daily loss. Its rule: buy when the price is above the highest of the previous two prices, sell when it is below the lowest of the previous two. The hypothetical prices arrive one at a time: 100, 101, 102, 103, 102.5, 101, 102, 104, 103, 101, 100.5, 99, 98.

1. **Prices 100 and 101.** The bot needs at least three prices to compare, so it waits.
2. **Price 102.** The previous two were 100 and 101, highest 101. 102 is higher, so it buys 100 shares. Cash = 100,000 − 10,200 − 1 (costs) = **$89,799**.
3. **Prices 103, 102.5.** It holds. 102.5 is not below the lowest of the previous two (102, 103).
4. **Price 101.** The previous two were 103 and 102.5, lowest 102.5. 101 is lower, so it sells 100. Cash = 89,799 + 10,100 − 1 = **$99,898**, a $102 loss including costs.
5. **Price 102.** Previous two 102.5 and 101, highest 102.5, so no buy.
6. **Price 104.** Previous two 101 and 102, highest 102. Buy 100. Cash = 99,898 − 10,400 − 1 = **$89,497**.
7. **Price 103.** Holds.
8. **Price 101.** Before looking at the signal, the bot checks risk. Equity (cash plus shares at the current price) = 89,497 + 100 × 101 = **$99,597**, which is $403 below the start, past the $300 limit. The kill switch sells everything: cash = 89,497 + 10,100 − 1 = **$99,596**. The bot then ignores every later price.
9. **Prices 100.5, 99, 98.** Ignored. Without the kill switch the bot would still have held 100 shares at 98.

| Price | Action | Cash after | Shares |
| --- | --- | --- | --- |
| 102 | buy 100 | 89,799 | 100 |
| 101 | sell 100 | 99,898 | 0 |
| 104 | buy 100 | 89,497 | 100 |
| 101 | kill switch, sell 100 | 99,596 | 0 |

Two lessons from this tiny trace. The rule itself lost money (a breakout rule chosen for teaching, not because it works). And the risk check ran *before* the strategy on every bar, which is what stopped a bad day from becoming a worse one.

### The pipeline every bot shares

From a hobby script to a hedge fund, the same stages appear: **data** (fetch, clean and store prices with correct timestamps), **research** (backtest with realistic costs, then test on data the rules never saw), **signal** (code that turns current data into a desired position), **risk** (limits that can override the signal), **execution** (orders through the broker API, handling rejections and partial fills) and **monitoring** (logs, alerts, and comparing live results with the backtest). The strategy is a small part of the work; most of the effort goes into data, error handling and monitoring.

### The main kinds of algorithms

- **Trend following** buys strength and sells weakness, holding days to months.
- **Mean reversion** bets that a stretched move snaps back toward an average.
- **Statistical arbitrage** trades related instruments (such as a **pair** of similar stocks) when their usual price relationship breaks.
- **Market making** continuously offers to buy and sell, earning the gap between the two prices; it needs exchange-level speed.
- **High-frequency trading** exploits tiny, very short-lived price differences with servers placed next to the exchange.
- **Execution algorithms** such as **TWAP** (spread an order evenly over time) and **VWAP** (spread it in line with typical trading volume) answer "how do I buy this large amount?", not "what should I buy?".

For an individual, the first two (and sometimes event-driven rules) are realistic. The speed-based ones are not.

### Rules you must follow

Automation does not exempt you from market rules. In India, SEBI's February 2025 framework for retail algo trading applies fully from 1 April 2026: every algo order carries an exchange-issued ID, API access needs a static IP, and self-built algos above 10 orders per second must be registered through your broker. In the US there is no special licence to trade your own account through an API, but manipulative patterns such as **spoofing** (placing orders you intend to cancel to mislead others) are illegal whether a human or a bot does them.

### How you will use this

- Before automating anything, write the rule so precisely that two people would place the same trades.
- Build the kill switch and loss limit before the strategy, and test that they fire.
- Run on paper or at tiny size first, and compare each live fill with what the backtest assumed.
- Treat any algo sold with a spectacular backtest and hidden logic as a warning sign.
- Check your broker's current API rules (static IP, registration, order-rate limits) before writing code.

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
