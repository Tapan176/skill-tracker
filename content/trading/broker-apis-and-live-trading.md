---
title: "Broker APIs and live trading"
summary: "Connecting a Python strategy to a broker: Alpaca paper trading, Zerodha Kite Connect and Interactive Brokers, authentication, placing and cancelling orders, moving from paper to live, pre-trade risk checks, a kill switch, logging, scheduling, and SEBI's 2025-26 retail algo rules."
parent: algo-trading-python
order: 30
level: advanced
tags: [trading, python, algo-trading, api, risk, regulation]
updated: 2026-12-09
sources:
  - https://docs.alpaca.markets/docs/paper-trading
  - https://kite.trade/docs/connect/v3/user/
  - https://support.zerodha.com/category/trading-and-markets/kite-api/articles/what-are-the-charges-for-kite-apis
  - https://github.com/ib-api-reloaded/ib_async
  - https://www.sebi.gov.in/legal/circulars/feb-2025/safer-participation-of-retail-investors-in-algorithmic-trading_91614.html
  - https://www.sec.gov/files/rules/final/2010/34-63241-secg.htm
---

## TL;DR

A **broker API** lets your program read account data and place orders. Common choices: **Alpaca** (US stocks, free paper-trading environment), **Zerodha Kite Connect** (India, no paper environment, daily login), and **Interactive Brokers** (global, via the TWS or IB Gateway application). Start on paper, then go live with tiny size. Wrap every order in **pre-trade risk checks** and a **kill switch**, log everything, reconcile with the broker, and schedule the bot around exchange hours. In India, retail API trading now falls under SEBI's framework from its 4 February 2025 circular (fully applicable from 1 April 2026): whitelisted static IP, exchange-tagged orders, and registration for strategies above the order-rate threshold.

## Explained simply

### The problem, before any jargon

Suppose you have written a trading strategy in Python and tested it on past prices. So far it only prints "buy 50 shares now". To trade for real, a program has to talk to your broker directly: check your cash, send the order, learn whether it filled, and cancel it if needed. Doing that by hand every time the strategy fires is slow and error-prone.

The danger runs the other way too. A program that can place orders can also place a thousand wrong ones in a minute. A typo that adds a zero, a loop that never stops, a restart that forgets an order is already open: a person would notice, a script will not. Most of this topic is about connecting safely, not just connecting.

### The picture to keep in your head

Think of your bot as a junior employee who places orders at a bank counter on your behalf.

- The counter is the **broker API**: a published set of web addresses your program calls to read account data and send orders. Calls that ask once and get one reply (place an order, list positions) are **REST** calls. A connection that stays open so the broker can push live prices and order updates to you is a **WebSocket**.
- The employee's staff ID card is the **API key** (plus a secret). For Zerodha's Kite Connect there is also a day pass, the **access token**, which a person gets by logging in through a browser and which expires at 6 AM the next day.
- New staff practise at a training counter with monopoly money. That is **paper trading**: the broker simulates fills with fake cash. Alpaca offers it with $100,000 of simulated money by default; Interactive Brokers has a paper account; Kite Connect has no practice environment, so you test with a quantity of 1.
- A supervisor reads every slip before it reaches the counter: "5,000 shares, not 500? Rejected." Those are **pre-trade risk checks**, and they live in your own code.
- The supervisor can also shout "stop, cancel everything, go home". That is the **kill switch**: one tested action that cancels open orders, optionally closes positions, and blocks new ones.
- Carbon copies of every slip go in a binder. That is **logging**. Each morning someone checks the binder against the bank's own statement. That is **reconciliation**.

Where the analogy breaks: a human junior hesitates when something looks odd. Code does not, which is why the supervisor must be written down as rules.

### Step by step: one trading day through the risk guard

The topic's example guard has these limits: maximum order value ₹2,00,000, maximum daily loss ₹10,000, at most 20 orders a day, and only symbols ABC and DEF allowed.

| Step | What the bot tries | Check that decides | Result |
| --- | --- | --- | --- |
| 1 | Buy 50 ABC at about ₹1,500 | 50 × 1,500 = ₹75,000, under ₹2,00,000 | Sent |
| 2 | Buy 500 ABC at about ₹1,500 (an extra zero) | 500 × 1,500 = ₹7,50,000, over the cap | Rejected |
| 3 | Buy 10 XYZ at ₹100 | XYZ is not on the allow-list | Rejected |
| 4 | A trade closes at −₹6,000 | Running loss −6,000, limit is −10,000 | Keep trading |
| 5 | Another closes at −₹4,500 | Running loss −10,500, past the limit | Kill switch fires |
| 6 | Sell 10 DEF at ₹3,500 | Kill switch active | Rejected |

Walk through it once on paper and the purpose is clear. Step 2 is the "fat finger" that would have spent seven and a half lakh. Step 5 is where a bad day stops being a disaster. In a live bot, firing the kill switch also calls the broker's cancel-all and close-positions functions, and sends you an alert.

### The road from paper to real money

The usual path is: backtest, then paper trading for a few weeks, then live with the smallest sensible size, then scale up only if fills and profit match what you expected. Paper results flatter you. Alpaca's documentation says its paper fills ignore market impact (your own order moving the price), queue position, latency and some fees. So paper proves the plumbing works; it does not prove the profits.

Before going live, three habits matter:

- **Idempotency**: give each order your own ID (Alpaca calls it `client_order_id`, Kite calls it `tag`). If a request times out, look the order up by that ID instead of resending, so a network hiccup cannot double your position.
- **Act on fills, not on "sent"**: an order can be rejected, partly filled or left open. Your bot's idea of its position must come from broker updates.
- **Reconcile on every start**: a restarted bot has forgotten everything; the broker has not. Fetch positions and open orders and compare before trading.

### The rules around it

As of December 2026, retail API trading in India falls under SEBI's framework from its 4 February 2025 circular, fully applicable from 1 April 2026. In plain terms: you must call the API from a **static IP** address registered with your broker, every algo order carries an exchange tag for the audit trail, and if your strategy sends more than 10 orders per second on NSE it must be registered and gets an **algo ID**. A personal algo below that rate does not need registration. In the US there is no special registration for automating your own account, but brokers must run their own pre-trade controls under SEC Rule 15c3-5. The cautionary tale everyone cites is Knight Capital in 2012, which lost more than $460 million in about 45 minutes from faulty deployed code.

Timing matters too. NSE equities trade 9:15 to 15:30 IST; US regular hours are 9:30 to 16:00 New York time (late evening to early morning in India). A scheduler such as cron starts the bot at fixed times, and the bot itself checks the holiday calendar.

### How you will use this

- Start every new bot on paper (or quantity 1 on Kite) and compare trade by trade with your backtest.
- Put a risk guard between strategy and broker: allow-list, order value cap, order count cap, daily loss limit, price sanity.
- Trigger the kill switch deliberately on paper so you know it works.
- Tag every order with your own ID and never blindly retry.
- Keep keys in environment variables such as `$KITE_API_KEY`, never in code.
- Log decisions, orders, responses and fills, and reconcile on start-up.
- In India, register your static IP and stay under the order-rate threshold unless you register the strategy.

## Core idea

### What a broker API provides

| Capability | Typical endpoints |
| --- | --- |
| **Authentication** | API key and secret, OAuth-style login, session or access tokens |
| **Account** | Cash, buying power, margin, positions, holdings |
| **Orders** | Place, modify, cancel; order status; trade (fill) history |
| **Market data** | Quotes, historical candles, streaming ticks over **WebSocket** |
| **Events** | Order updates pushed to you (WebSocket or postback URL) |

**REST** endpoints are request-response calls (place an order, get positions). **Streaming** (WebSocket) pushes prices and order updates in real time.

### Three brokers compared (late 2026)

| | Alpaca | Zerodha Kite Connect | Interactive Brokers |
| --- | --- | --- | --- |
| Markets | US stocks, ETFs, options, crypto | Indian equities, F&O, commodities, currency | Global stocks, futures, options, FX |
| Python library | `alpaca-py` | `kiteconnect` | `ib_async` (community successor to `ib_insync`), or IB's official `ibapi` |
| Paper trading | Yes, separate endpoint; $100,000 simulated by default | No sandbox; test with tiny real quantities | Yes, paper account |
| Auth | API key + secret | Browser login → `request_token` → `access_token`, which expires at 6 AM the next day | Local TWS or IB Gateway app must be running and logged in |
| Cost of API | Free | "Personal" plan free for orders (no data); "Connect" ₹500 per app per month adds live and historical data | Free with account; market data subscriptions extra |

Check each broker's current documentation and terms before building; plans and limits change.

### Paper to live

**Paper trading** simulates fills with fake money. Alpaca's documentation says its paper fills ignore market impact, queue position, latency slippage and some fees, so paper results are optimistic. The usual progression:

```mermaid
stateDiagram-v2
  [*] --> Backtest
  Backtest --> Paper: rules frozen, OOS ok
  Paper --> LiveSmall: 4-8 weeks, matches backtest
  LiveSmall --> LiveScaled: fills and P and L as expected
  Paper --> Backtest: mismatch found
  LiveSmall --> Halted: limit breached
  LiveScaled --> Halted: kill switch
  Halted --> Paper: bug fixed and reviewed
```

### Risk checks and the kill switch

Every order should pass a **pre-trade risk check** in your own code before it reaches the broker:

- Symbol is on an **allow-list**; quantity is positive and a valid multiple of the lot size.
- **Maximum order value** and **maximum position** (stops "fat-finger" errors such as an extra zero).
- **Maximum orders per minute/day** (stops runaway loops; also keeps you under broker and exchange rate limits).
- **Maximum daily loss**: once hit, stop trading for the day.
- Price sanity: limit price within a few percent of the last traded price.
- Trading hours and an "already have a pending order for this symbol" check.

A **kill switch** is a single action that cancels all open orders, flattens positions (if that is the policy) and stops the bot from sending new ones. Brokers have their own (US brokers must run pre-trade controls under SEC Rule 15c3-5, the Market Access Rule), but yours is the first line of defence. The classic warning is Knight Capital in August 2012: faulty deployed code sent millions of unintended orders and the firm lost more than $460 million in about 45 minutes, according to the SEC's order.

### Logging, reconciliation, scheduling

- **Logging**: log each decision (inputs and signal), each order sent, each broker response, each fill and each error, with timestamps, to a file and ideally a database.
- **Reconciliation**: at start-up and periodically, fetch positions and open orders from the broker and compare with what the bot thinks. Investigate any difference before trading.
- **Idempotency**: use a client order ID (Alpaca `client_order_id`, Kite `tag`) so a retried request does not create a duplicate order.
- **Scheduling**: run jobs at fixed times (cron, systemd timers, APScheduler). NSE equities trade 9:15 to 15:30 IST; NYSE and Nasdaq regular hours are 9:30 to 16:00 New York time (which is 20:00 to 02:30 IST in US winter and 19:00 to 01:30 IST in US summer). Use exchange calendars for holidays.
- **Secrets**: API keys in environment variables or a secrets manager, never in code or Git.

### Regulatory notes

**India (SEBI)**. SEBI's circular "Safer participation of retail investors in algorithmic trading" (4 February 2025) set out a framework that SEBI later extended and phased in (circular of 30 September 2025), with full applicability from **1 April 2026**. Key points as implemented by NSE and brokers:

- The broker is the **principal**; third-party **algo providers** must be empanelled with exchanges through the broker.
- Retail API access must come from a **static IP** whitelisted with the broker; open APIs (unauthenticated access) are not allowed; sessions are logged out daily.
- Every algo order is tagged with an exchange-provided identifier for the audit trail.
- If you exceed the exchange's **orders-per-second threshold** (NSE: 10 orders per second per exchange), your strategy must be registered with the exchange and gets an **algo ID**. Below that, a self-built personal algo does not need registration but still must use the static IP and broker controls.
- **White box** algos (logic disclosed and replicable) vs **black box** algos (logic hidden): black-box providers must be registered as SEBI **Research Analysts** and maintain reports.
- You may share a personal algo with immediate family only; offering it to others requires the provider route.

**US**. There is no special registration for automating your own account, but brokers impose API terms and pre-trade checks. FINRA's pattern day trader rule ($25,000 minimum equity for frequent day trading in margin accounts) was replaced by new intraday margin standards effective 4 June 2026, with firms allowed to phase in until 20 October 2027 (FINRA Regulatory Notice 26-10), so your broker may still enforce the old limits during the transition. See [[taxes-and-regulation]].

> **Note:** Rules here are summarised as of December 2026 and change often. Read your broker's current API terms and the latest SEBI/NSE circulars before trading live.

## Example

### 1. Runnable: risk guard and kill switch

This part runs offline with only the standard library. Symbols are placeholders.

```python
import logging
from dataclasses import dataclass

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("bot")

@dataclass
class Order:
    symbol: str
    side: str        # "BUY" or "SELL"
    qty: int
    price: float     # expected price, used for notional checks

class RiskGuard:
    """Pre-trade checks plus a kill switch. Every order must pass check() before it is sent."""
    def __init__(self, max_order_value, max_daily_loss, max_orders_per_day, allowed_symbols):
        self.max_order_value = max_order_value
        self.max_daily_loss = max_daily_loss
        self.max_orders_per_day = max_orders_per_day
        self.allowed = set(allowed_symbols)
        self.orders_today = 0
        self.realised_pnl = 0.0
        self.killed = False

    def kill(self, reason):
        self.killed = True
        log.error("KILL SWITCH: %s -> cancel open orders, flatten, stop trading", reason)

    def record_pnl(self, pnl):
        self.realised_pnl += pnl
        if self.realised_pnl <= -self.max_daily_loss and not self.killed:
            self.kill(f"daily loss {self.realised_pnl:,.0f} hit limit {-self.max_daily_loss:,.0f}")

    def check(self, o: Order) -> bool:
        problems = []
        if self.killed:
            problems.append("kill switch active")
        if o.symbol not in self.allowed:
            problems.append(f"{o.symbol} not on allow-list")
        if o.qty <= 0:
            problems.append("non-positive quantity")
        if o.qty * o.price > self.max_order_value:
            problems.append(f"order value {o.qty * o.price:,.0f} > {self.max_order_value:,.0f}")
        if self.orders_today >= self.max_orders_per_day:
            problems.append("daily order count reached")
        if problems:
            log.warning("REJECT %s %d %s: %s", o.side, o.qty, o.symbol, "; ".join(problems))
            return False
        self.orders_today += 1
        log.info("OK     %s %d %s @ ~%.2f", o.side, o.qty, o.symbol, o.price)
        return True

guard = RiskGuard(max_order_value=200_000, max_daily_loss=10_000,
                  max_orders_per_day=20, allowed_symbols={"ABC", "DEF"})
guard.check(Order("ABC", "BUY", 50, 1500.0))        # Rs 75,000: fine
guard.check(Order("ABC", "BUY", 500, 1500.0))       # Rs 7.5 lakh: fat-finger, rejected
guard.check(Order("XYZ", "BUY", 10, 100.0))         # not on allow-list
guard.record_pnl(-6_000)
guard.record_pnl(-4_500)                            # cumulative -10,500 trips the kill switch
guard.check(Order("DEF", "SELL", 10, 3500.0))       # blocked: kill switch
```

Expected output (logging writes to stderr):

```text
INFO OK     BUY 50 ABC @ ~1500.00
WARNING REJECT BUY 500 ABC: order value 750,000 > 200,000
WARNING REJECT BUY 10 XYZ: XYZ not on allow-list
ERROR KILL SWITCH: daily loss -10,500 hit limit -10,000 -> cancel open orders, flatten, stop trading
WARNING REJECT SELL 10 DEF: kill switch active
```

Arithmetic: 500 × Rs 1,500 = Rs 7,50,000, above the Rs 2,00,000 cap. Losses of Rs 6,000 + Rs 4,500 = Rs 10,500 exceed the Rs 10,000 daily limit. In a real bot, `kill()` would also call the broker's cancel-all and close-position endpoints shown below.

### 2. Alpaca paper trading (US)

Requires `pip install alpaca-py` (tested against 0.45), a free Alpaca account, and paper API keys in environment variables. Not run here, because it needs credentials and live market state. The symbol and price are placeholders.

```python
import os
from alpaca.trading.client import TradingClient
from alpaca.trading.requests import LimitOrderRequest
from alpaca.trading.enums import OrderSide, TimeInForce

client = TradingClient(os.environ["APCA_API_KEY_ID"], os.environ["APCA_API_SECRET_KEY"],
                       paper=True)                       # paper=True -> paper-api endpoint

acct = client.get_account()
print(acct.status, acct.cash, acct.buying_power)         # e.g. ACTIVE 100000 ...
if client.get_clock().is_open:
    order = client.submit_order(LimitOrderRequest(
        symbol="SPY", qty=1, side=OrderSide.BUY,          # placeholder symbol
        time_in_force=TimeInForce.DAY, limit_price=500.00,
        client_order_id="smabot-20261208-001"))           # idempotency key
    print(order.id, order.status)

# kill switch for Alpaca:
# client.cancel_orders()
# client.close_all_positions(cancel_orders=True)
```

### 3. Zerodha Kite Connect (India)

Requires `pip install kiteconnect` (tested against 5.2), a Kite Connect app, and, from April 2026, your static IP registered with Zerodha. There is no sandbox, so test with a quantity of 1. The trading symbol and price are placeholders.

```python
import os
from kiteconnect import KiteConnect

kite = KiteConnect(api_key=os.environ["KITE_API_KEY"])
print(kite.login_url())             # open in a browser, log in; you are redirected with ?request_token=...

request_token = input("request_token: ")
session = kite.generate_session(request_token, api_secret=os.environ["KITE_API_SECRET"])
kite.set_access_token(session["access_token"])   # valid until 6 AM next day

order_id = kite.place_order(
    variety=kite.VARIETY_REGULAR,
    exchange=kite.EXCHANGE_NSE,
    tradingsymbol="SYMBOL",          # placeholder NSE symbol
    transaction_type=kite.TRANSACTION_TYPE_BUY,
    quantity=1,
    product=kite.PRODUCT_CNC,        # delivery; MIS = intraday
    order_type=kite.ORDER_TYPE_LIMIT,
    price=100.00,                    # must respect the tick size
    validity=kite.VALIDITY_DAY,
    tag="smabot1",                   # up to 20 alphanumeric chars
)
print(order_id, kite.orders()[-1]["status"])
# kite.cancel_order(variety=kite.VARIETY_REGULAR, order_id=order_id)
```

The login step needs a human (with two-factor authentication) once a day; plan your schedule around it. Prefer limit orders: Kite's docs say market orders placed via the API use **market protection** (a limit derived from the current price), and orders outside exchange price bands are rejected.

### 4. Interactive Brokers with ib_async

Requires TWS or IB Gateway running and logged into a **paper** account with API access enabled. Default ports: TWS paper 7497 (live 7496), IB Gateway paper 4002 (live 4001).

```python
from ib_async import IB, Stock, LimitOrder

ib = IB()
ib.connect("127.0.0.1", 7497, clientId=1)       # TWS paper port
contract = Stock("SPY", "SMART", "USD")          # placeholder symbol
ib.qualifyContracts(contract)                    # fills in contract ID etc.
trade = ib.placeOrder(contract, LimitOrder("BUY", 1, 500.00))
ib.sleep(2)                                      # let status updates arrive
print(trade.orderStatus.status)                  # e.g. Submitted / PreSubmitted
# kill switch: ib.reqGlobalCancel()
ib.disconnect()
```

### 5. Scheduling (Linux cron, server clock set to IST)

```bash
# m  h  dom mon dow  command
10   9  *   *   1-5  /opt/bot/venv/bin/python /opt/bot/run.py --mode open  >> /opt/bot/logs/cron.log 2>&1
20  15  *   *   1-5  /opt/bot/venv/bin/python /opt/bot/run.py --mode close >> /opt/bot/logs/cron.log 2>&1
```

The script itself should check the exchange holiday calendar and exit quietly on holidays.

### Pre-live checklist

| Check | Done when |
| --- | --- |
| Same signal and risk code as the backtest | Shared module, unit-tested |
| Paper results match backtest on the same days | Differences explained |
| Risk limits and kill switch tested | Deliberately triggered on paper |
| Restart safety | Bot reconciles positions and open orders on start-up |
| Alerts | You get a message on errors, rejections and kill-switch events |
| Regulatory | Static IP registered (India); within broker API terms |
| Size | Live starts at the smallest sensible quantity |

## Pitfalls

- **Going live straight from a backtest.** Paper trade first and compare trade by trade.
- **Market orders in thin instruments.** Use limit orders; set price sanity checks.
- **Retry loops that duplicate orders.** A timeout does not mean the order failed. Query by client order ID or tag before resending.
- **Assuming the order filled.** Orders can be rejected, partially filled or left open. Act on fills and order updates, not on "order sent".
- **No reconciliation after restarts.** The bot's memory is lost; the broker's positions are not.
- **Ignoring rate limits.** Brokers throttle API calls, and in India exceeding the order-rate threshold triggers registration requirements. Batch requests and back off on errors.
- **Leaked keys.** Keys in a public repository can be abused within minutes. Use environment variables, restrict IPs where possible, and rotate keys.
- **Unattended bots.** Something will break: data feed, network, token expiry, a corporate action. Monitor while it trades, especially early on.
- **Kill switch that has never been tested.** Trigger it deliberately on paper.

> **Note:** Automation executes mistakes at machine speed. The risk layer, not the strategy, is what keeps a bug from becoming an account-ending loss.

## Revision questions

<details>
<summary>What is the purpose of a kill switch, and what should it do?</summary>

It is a single, tested action that stops all trading immediately when something goes wrong (loss limit, runaway orders, bad data). It should cancel all open orders, optionally flatten positions according to a pre-set policy, block new orders, and alert you.

</details>

<details>
<summary>Name four pre-trade risk checks a retail bot should run.</summary>

Symbol allow-list, maximum order value or quantity (fat-finger check), maximum position size, maximum orders per period, maximum daily loss, price-band sanity check against the last price, and trading-hours check. Any four of these.

</details>

<details>
<summary>How does Kite Connect authentication work, and what operational constraint does it create?</summary>

You redirect the user to Kite's login page; after login Kite returns a short-lived `request_token`, which you exchange (with your API secret) for an `access_token`. The access token expires at 6 AM the next day, so a person must log in each trading day before the bot runs.

</details>

<details>
<summary>Under SEBI's retail algo framework, when must a personal strategy be registered with the exchange?</summary>

When its order rate exceeds the exchange's orders-per-second threshold (10 orders per second on NSE). Below that, a self-built algo for your own account need not be registered, but must still run through the broker's API from a whitelisted static IP, with orders tagged for the audit trail.

</details>

<details>
<summary>Why use a client order ID or tag on every order?</summary>

It makes orders idempotent and traceable. If a request times out, you can query by that ID to see whether the order exists instead of sending a duplicate, and you can link each fill back to the strategy and decision that produced it in your logs.

</details>

<details>
<summary>Why is paper trading still optimistic compared with live trading?</summary>

Simulated fills typically ignore market impact, queue position, latency slippage and some fees, and you face no emotional pressure. It tests the code path and order handling, but live results with real money usually come out somewhat worse.

</details>

## Related

- [[algo-trading-python]]
- [[backtester-in-python]]
- [[brokers-and-platforms]]
- [[risk-management]]
- [[taxes-and-regulation]]
- [[python/errors-exceptions]]
