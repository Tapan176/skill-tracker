---
title: "Trading plan"
summary: "How to write a trading plan you can actually follow: goals, markets and timeframes, setups with exact rules, risk rules, a daily routine with if/then scenarios, a pre-trade checklist, when not to trade, a review cadence, and a fill-in template plus a Python rule gate."
parent: null
order: 75
level: beginner
tags: [trading, trading-plan, discipline, risk-management, routine]
updated: 2026-12-09
sources:
  - https://www.cmegroup.com/education/courses/trade-and-risk-management.html
  - https://www.sebi.gov.in/sebi_data/attachdocs/jul-2025/1751900271726.pdf
  - https://www.businesstoday.in/markets/story/rs91685-cr-lost-88-of-individual-traders-lost-money-in-fy26-options-drove-92-of-losses-550474-2026-08-21
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/day-trading-your-dollars-at-risk
  - https://www.finra.org/rules-guidance/notices/26-10
---

## TL;DR

A **trading plan** is a short written document that decides, in advance and while calm, everything you would otherwise decide in the heat of the moment: what you trade, when, which setups qualify, exactly how you enter, exit and size, how much you may lose per trade, day and month, and when you stop and review. It turns trading from a series of impulses into a repeatable process you can measure and improve. It does not create an edge; it lets you find out whether you have one, and limits the damage while you find out.

## Explained simply

### The problem, before any jargon

Most bad trades are not caused by a lack of information. They are caused by decisions made at the worst possible moment: while a position is open, the price is moving and fear or greed is loud. In that state people buy things they never meant to buy, put far too much money on one idea, refuse to sell a loser, and keep trading after a bad morning to "win it back". Studies by SEBI, India's market regulator, found that about 91% of individual traders in equity futures and options lost money in FY25 and about 88% in FY26.

A **trading plan** fixes the timing problem. It is a short written document where you make every important decision in advance, while calm: what you trade, which patterns you are allowed to act on, how you enter and exit, how big each trade is, how much you may lose before you stop, and when you review. During the session you no longer decide; you only check whether the conditions you wrote down are met.

A plan does not make you profitable by itself. What it does is make your trading **testable**: if every trade follows the same rules, your results measure those rules instead of your mood that day.

### The picture to keep in your head

Think of an airline pilot.

- Before take-off the pilot files a **flight plan**: route, fuel, alternate airports. That is your written **trading plan**.
- The pre-flight briefing includes "if the weather at the destination is bad, divert to the alternate". In trading these are **if/then scenarios**: conditional plans written before the market opens, such as "if this stock holds above ₹1,520 for 15 minutes, my breakout setup is live; if it opens below ₹1,480, no trade today".
- Before take-off the pilot runs a **checklist**, item by item. Your **pre-trade checklist** is the same: every item must be ticked or the trade is skipped.
- A plane must land when fuel reaches the minimum reserve, however the pilot feels. Your **loss limits** (a maximum loss per day, week and month) are that fuel reserve: when you hit one, you stop.
- After each flight there is a logbook. Your **trading journal** records every trade and whether you followed the plan.

A few more terms you will see:

- A **setup** is one specific, repeatable trade pattern with exact rules (for example "pullback to a rising 20-day average in an uptrend").
- The **stop** (stop-loss) is the price at which the trade idea is proven wrong and you exit.
- **Risk per trade** is how much money you lose if the stop is hit, usually written as a percentage of your capital. **1R** means "one unit of that risk", so a 2R target is a profit twice the size of the planned loss.
- **Process goals** are goals you control ("follow the rules on 95% of trades"), as opposed to money goals that depend on the market.

Where the analogy breaks: a flight plan gets you safely to a destination that is known to exist. A trading plan cannot promise the destination. It keeps you alive and measuring while you find out whether your setups actually make money.

### Step by step: one morning under a plan

Your plan says: capital ₹5,00,000, risk 0.5% per trade, at most 3 trades a day, stop for the day at a 1.5% loss, sizing formula qty = floor(capital × 0.5% ÷ (entry − stop)).

1. **Pre-market check of limits.** Yesterday was flat and the month is fine, so trading is allowed today.
2. **News and calendar.** No RBI decision or results for your stocks before your planned exit. Nothing on the "do not trade" list applies.
3. **Write the if/then scenario.** Stock X: "If it opens above ₹1,520 and holds for 15 minutes, buy with a stop at ₹1,495. If it opens below ₹1,480, no trade."
4. **Work out the size before the open.** Risk per trade = 0.5% of ₹5,00,000 = ₹2,500. Distance from entry to stop = 1,520 − 1,495 = ₹25. Quantity = 2,500 ÷ 25 = **100 shares**, a position of ₹1,52,000. A 2R target is 1,520 + 2 × 25 = **₹1,570**.
5. **The trigger hits at 10:05.** You run the checklist: setup is in the plan, daily loss limit not reached, under 3 trades today, reward to risk of 2 meets the minimum, not inside the no-trade window after the open. All ticked, so you place the order with the stop already attached.
6. **Manage only by the written rules.** If price reaches +1R (₹1,545), the plan says move the stop to breakeven. You do not move it anywhere else because of a feeling.
7. **Suppose it is a bad day.** This trade and two later ones all hit their stops:

| Trade | Result | Running day P&L | Rule check |
| --- | --- | --- | --- |
| 1 | −₹2,500 | −₹2,500 (−0.5%) | Continue |
| 2 | −₹2,500 | −₹5,000 (−1.0%) | Continue |
| 3 | −₹2,500 | −₹7,500 (−1.5%) | Daily limit and trade count hit: stop |

8. **Post-session.** Journal all three trades with screenshots and mark "followed plan: yes". A day of three full losses was planned for, so nothing needs changing today.

Notice what the numbers show: three full losers equal exactly the 1.5% daily limit. The plan is consistent with itself.

### Checking that the plan does not contradict itself

Before using a plan, multiply. Risk per trade × maximum trades per day should fit inside the daily limit. Here 3 × 0.5% = 1.5%, a perfect fit. The monthly limit of 6% (₹30,000) divided by the worst day (₹7,500) gives **4 days**: four terrible days in one month trigger a full stop and review. That is a sensible tripwire.

Now a broken plan: 2% per trade and 5 trades a day. The worst day is a 10% loss, so any daily limit below that is a rule you will either break or enforce at random.

### Why setups need exact rules

"Buy strong stocks on dips" cannot be followed or tested, because two people would take different trades from it. A usable setup answers five questions: when is it allowed at all (a **context filter**), what exact event triggers it, what order you place, where the stop goes, and how you exit (target, trailing stop or time limit). If any answer needs "feel", the rule is not finished.

### How you will use this

- Pre-market: read your limits, check the calendar, write if/then scenarios and compute sizes before the open.
- During the session: act only when a written trigger fires and every checklist item is ticked.
- When a loss limit is hit: stop, even if the next setup looks perfect.
- After the session: journal every trade, including "followed plan: yes/no". Compliance is the first number to check in every review.
- Monthly: decide, from a reviewed sample of at least 20 to 30 trades, whether one rule needs to change. Change it outside market hours, one rule at a time, with a dated log entry.

## Core idea

### Why write it down

[[trading-psychology]] explains why decisions made during a trade are biased by fear, greed and loss aversion. A plan moves the decisions to a time when you are not in a position. It also makes your trading **testable**: if every trade follows the same written rules, your [[trading-journal]] measures the rules, not your mood that day. Without a plan, a month of results tells you nothing, because each trade was a different strategy.

The stakes are real. SEBI's studies of Indian equity F&O found that about 91% of individual traders lost money in FY25 and about 88% in FY26. Most of those traders did not lack information; they lacked a process that stopped them from over-sizing, over-trading and trading without a tested setup.

### The parts of a plan

| Section | What it answers | Example entry |
| --- | --- | --- |
| **Purpose and goals** | Why you trade; **process goals** (controllable) rather than money goals | "Follow every rule on 95% of trades this quarter; journal 100% of trades" |
| **Capital and constraints** | Trading capital (money you can afford to lose), time available, account type | "₹5 lakh trading capital, separate from savings. 1 hour pre-market, trade 10:00–14:30" |
| **Markets and instruments** | What you trade and what you never touch | "Nifty 50 stocks in cash segment only. No options buying, no small caps, no tips" |
| **Timeframes** | Style and holding period; which charts for context and entry | "Swing trades, 3–15 days. Weekly chart for trend, daily for setup" |
| **Setups** | Each setup with exact entry, stop, target and filters (see [[trading-strategies]]) | "Pullback to rising 20 EMA in an uptrend; enter above the prior day's high; stop below swing low" |
| **Risk rules** | Risk per trade, daily/weekly/monthly loss limits, max positions, max heat | "0.5% per trade, stop for the day at −1.5%, stop for the month at −6%" |
| **Position sizing** | The formula and rounding rules (see [[position-sizing]]) | "qty = floor(equity × 0.5% ÷ (entry − stop))" |
| **Trade management** | Moving stops, partial exits, time stops | "Move stop to breakeven at +1R; exit at 2R or close below 20 EMA" |
| **Routine** | Pre-market, in-session, post-session steps | See the diagram below |
| **When not to trade** | Events, states and conditions that mean "no trades" | "RBI policy day until 30 minutes after the announcement; when ill or upset" |
| **Review cadence** | Daily, weekly, monthly reviews and what triggers a rule change | "Weekly review Saturday; change at most one rule per month, based on 20+ trades" |

### Setups need exact rules

A setup written as "buy strong stocks on dips" cannot be followed or tested. A usable setup answers five questions with no room for interpretation:

1. **Context filter**: when is the setup even allowed? (e.g. index above its 50-day moving average)
2. **Trigger**: the precise event that creates the entry (e.g. daily close above the prior day's high after touching the 20 EMA)
3. **Entry order**: order type and price (e.g. buy stop 0.1% above the trigger high, valid for one day; see [[order-types]])
4. **Stop**: where the idea is proven wrong (e.g. below the pullback low; see [[stop-loss-placement]])
5. **Exit**: target, trailing rule or time stop (e.g. 2R target, or exit after 10 days)

If two people reading your rule would take different trades, the rule is not finished.

### The daily routine

```mermaid
flowchart TD
  A["Pre-market: check loss limits and open positions"] --> B["News and economic calendar"]
  B --> C["Mark key levels on index and watchlist"]
  C --> D["Write if/then scenarios for each candidate"]
  D --> E{"Trigger hit during session?"}
  E -->|"yes"| F["Run pre-trade checklist"]
  F -->|"all ticked"| G["Place entry with stop and size from formula"]
  F -->|"any unticked"| H["Skip, log as passed"]
  E -->|"no"| H
  G --> I["Manage per rules only"]
  I --> J["Post-session: journal every trade and screenshot"]
  H --> J
  J --> K["Weekly and monthly review"]
```

**If/then scenarios** are the core of pre-market prep. Instead of predicting, you write conditional plans: "If stock X opens above ₹1,520 and holds above it for 15 minutes, then my breakout setup is live with a stop at ₹1,495. If it opens below ₹1,480, then no trade today." This removes the need to think creatively during the session, which is when thinking is worst. [[chart-reading-workflow]] covers how to build these scenarios from a chart.

### When not to trade

A good plan says "no" more often than "yes":

- A daily, weekly or monthly loss limit has been hit (see [[drawdown-management]]).
- A major scheduled event before your exit: RBI or Fed decisions, CPI, company results for a stock you hold (see [[macro-and-news-events]]).
- The setup is not in your plan, even if it looks great.
- You are tired, ill, angry, or trading to "make back" a loss (tilt).
- Liquidity is thin: the first minutes after the open, holiday sessions, illiquid stocks with wide spreads.
- Your broker, internet or platform is behaving oddly.

### Rules for changing the plan

Plans should evolve, but slowly and from evidence:

- Never change a rule during a trade or a session.
- Change one rule at a time, and only after enough trades with that rule (20–30 at least, more for low-win-rate setups) to judge it. See [[trade-review]].
- Record every change with a date and reason, so you can compare results before and after.
- If results are much worse than your backtest or paper results, cut size first, then investigate.

## Example

> **Note:** The plan below is a teaching template with hypothetical numbers, not a recommended strategy. Fill it with your own tested rules.

### 1. A one-page plan template

```text
TRADING PLAN  v1.0   (date: ________)   review on: ________

1. PURPOSE & GOALS
   Why I trade: ______________________________________
   Process goals this quarter: follow rules on >= 95% of trades; journal 100%.

2. CAPITAL & TIME
   Trading capital: Rs ________ (money I can lose without changing my life)
   Time available: pre-market __ min; session __:__ to __:__

3. MARKETS
   Trade: ________________________   Never trade: ______________________

4. STYLE & TIMEFRAMES
   Style: day / swing / position.  Context TF: ____  Setup TF: ____  Entry TF: ____

5. SETUPS (one block per setup)
   Name: ______________
   Context filter: ____________________________________
   Trigger: ___________________________________________
   Entry order (type, price, validity): _______________
   Stop (invalidation): _______________________________
   Exit (target / trail / time stop): _________________

6. RISK RULES
   Risk per trade: ___ % of equity    Max open positions: ___   Max heat: ___ %
   Max daily loss: ___ %   Max weekly: ___ %   Max monthly: ___ %
   After ___ losses in a row: stop for the day.
   After a ___ % drawdown from peak: halve size until a new high.

7. SIZING FORMULA
   qty = floor(equity x risk% / (entry - stop)); futures: round DOWN to whole lots.

8. ROUTINE
   Pre-market: limits -> news/calendar -> levels -> watchlist (max __) -> if/then
   In session: only checklist-approved trades; no chart-hopping.
   Post-session: journal, screenshots, one-line lesson.

9. DO NOT TRADE WHEN
   ____________________________________________________

10. REVIEW
   Weekly: ________   Monthly: ________   Rule change log: (date, change, reason)
```

### 2. Worked numbers: does the plan survive its own limits?

Suppose capital is ₹5,00,000, risk per trade 0.5% (₹2,500), max daily loss 1.5% (₹7,500), max monthly loss 6% (₹30,000), at most 3 trades a day.

- Worst day = 3 full losers × ₹2,500 = ₹7,500 = exactly the daily limit. Consistent.
- Days to hit the monthly limit with worst days: 30,000 ÷ 7,500 = **4 days**. So four bad days in a month triggers a full stop and review. That is a sensible tripwire.
- Compare a plan with 2% per trade and 5 trades a day: the worst day is 10% of capital, and two such days take 19% (1 − 0.9 × 0.9). The limits don't match the risk per trade, so the plan contradicts itself.

A US example: a $30,000 account, 0.5% risk ($150), stop distance $3 → 50 shares. A $250 stock means a $12,500 position, which uses margin in a margin account. Note that the old US pattern day trader rule (minimum $25,000 equity for frequent day traders) was replaced from 4 June 2026 under FINRA Regulatory Notice 26-10; check your broker's current intraday margin rules and write them into the "constraints" section.

### 3. A rule gate in Python

Encode the hard rules as data and check every trade against them before placing it. This is the same idea as the pre-trade checklist in [[trading-psychology]], made mechanical.

```python
# A trading plan's hard rules as data, plus a pre-trade gate that enforces them.
PLAN = {
    "risk_per_trade_pct": 0.5,     # % of equity at risk per trade
    "max_daily_loss_pct": 1.5,     # stop trading for the day at -1.5%
    "max_trades_per_day": 3,
    "max_open_heat_pct": 2.0,      # total open risk across positions
    "allowed_setups": {"pullback-to-20ema", "orb-15min"},
    "no_trade_windows": ["09:15-09:30"],   # first 15 minutes after the open
    "min_reward_risk": 2.0,
}

def gate(trade, day):
    """Return a list of broken rules; an empty list means the trade is allowed."""
    broken = []
    if trade["setup"] not in PLAN["allowed_setups"]:
        broken.append(f"setup '{trade['setup']}' is not in the plan")
    if day["pnl_pct"] <= -PLAN["max_daily_loss_pct"]:
        broken.append("daily loss limit reached")
    if day["trades"] >= PLAN["max_trades_per_day"]:
        broken.append("max trades for today reached")
    if day["open_heat_pct"] + PLAN["risk_per_trade_pct"] > PLAN["max_open_heat_pct"]:
        broken.append("would exceed max open heat")
    if trade["reward_risk"] < PLAN["min_reward_risk"]:
        broken.append(f"reward:risk {trade['reward_risk']} below {PLAN['min_reward_risk']}")
    for w in PLAN["no_trade_windows"]:
        start, end = w.split("-")
        if start <= trade["time"] < end:       # "HH:MM" strings compare correctly
            broken.append(f"inside no-trade window {w}")
    return broken

day = {"pnl_pct": -0.6, "trades": 2, "open_heat_pct": 1.0}
print(gate({"setup": "pullback-to-20ema", "reward_risk": 2.4, "time": "10:05"}, day))
print(gate({"setup": "hot-tip", "reward_risk": 1.2, "time": "09:20"}, day))
day = {"pnl_pct": -1.6, "trades": 3, "open_heat_pct": 1.8}
print(gate({"setup": "orb-15min", "reward_risk": 3.0, "time": "11:00"}, day))
```

Expected output:

```text
[]
["setup 'hot-tip' is not in the plan", 'reward:risk 1.2 below 2.0', 'inside no-trade window 09:15-09:30']
['daily loss limit reached', 'max trades for today reached', 'would exceed max open heat']
```

The first trade passes; the second breaks three rules at once (a typical impulse trade); the third is a perfectly good setup on a day when the plan says you are done.

## Pitfalls

- **Writing goals instead of rules.** "Make ₹50,000 a month" is a wish, and it pushes you to force trades. Write process goals and precise rules.
- **Vague setups.** If the entry needs "feel", you cannot test or review it. Rewrite until two people would take the same trade.
- **A plan that contradicts itself.** Check that risk per trade × max trades per day fits inside the daily limit, and that the monthly limit allows a few bad days before forcing a review.
- **Changing rules after every loss.** A few losses are normal variance. Change rules only from a reviewed sample, one at a time, with a dated log.
- **Planning trades but not exits.** Most damage comes from unplanned exits: moving stops, cutting winners early, holding losers into events. Write the management rules as precisely as the entry rules.
- **Too long to use.** A 30-page plan is never read at 9 am. Keep a one-page summary and a checklist on your desk; the detail can live in an appendix.
- **No plan for the plan failing.** Decide in advance what happens after a monthly loss limit or a big drawdown: smaller size, paper trading, or a full stop.

> **Note:** The plan is only as good as your compliance with it. Track "followed plan: yes/no" on every trade; compliance is the first number to look at in every review.

## Revision questions

<details>
<summary>What is the difference between a process goal and an outcome goal, and why does a trading plan prefer process goals?</summary>

A process goal is something you control (follow rules on every trade, journal everything); an outcome goal depends on the market (make ₹50,000 this month). Outcome goals push traders to force trades or take extra risk when behind; process goals reward the behaviour that produces good long-run results.

</details>

<details>
<summary>What five things must every setup in a plan specify?</summary>

A context filter (when it's allowed), a precise trigger, the entry order (type, price, validity), the stop at the point of invalidation, and the exit rule (target, trailing stop or time stop). If any is vague, the setup can't be followed consistently or tested.

</details>

<details>
<summary>What is an if/then scenario, and why write them before the session?</summary>

A conditional plan such as "If X holds above ₹1,520 for 15 minutes, then my breakout setup is live with stop ₹1,495; if it opens below ₹1,480, no trade." Writing them pre-market moves decisions to a calm moment, so during the session you only check whether a condition is met.

</details>

<details>
<summary>Your plan allows 2% risk per trade, 5 trades a day, and a 3% daily loss limit. What is wrong?</summary>

The worst day (5 losses × 2% = 10%) is far beyond the 3% daily limit, so the limits are inconsistent: either the limit will be broken or trades will be skipped arbitrarily. Reduce risk per trade or the number of trades so that the worst plausible day fits inside the daily limit.

</details>

<details>
<summary>Give four situations in which a plan should say "do not trade".</summary>

Any four of: a loss limit has been hit; a major scheduled event (RBI/Fed decision, CPI, results) falls before your planned exit; the setup is not in the plan; you are tired, ill, upset or trying to win back a loss; liquidity is thin (open, holidays, illiquid instruments); technical problems with broker or internet.

</details>

<details>
<summary>How should a trading plan be changed?</summary>

Outside market hours, one rule at a time, based on a reviewed sample of enough trades (at least 20–30), with each change dated and explained in a change log so results before and after can be compared.

</details>

## Related

- [[trading-psychology]]
- [[trading-strategies]]
- [[risk-management]]
- [[chart-reading-workflow]]
- [[trading-journal]]
- [[trade-review]]
