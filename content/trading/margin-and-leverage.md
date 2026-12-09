---
title: "Margin and leverage"
summary: "What margin is, how leverage multiplies both gains and losses, how to calculate the price that triggers a margin call, and how US (Reg T, FINRA) and Indian (SEBI peak margin, F&O, MTF) margin rules work, with worked examples."
parent: brokers-and-platforms
order: 10
level: intermediate
tags: [trading, execution, margin, leverage, risk]
updated: 2026-12-09
sources:
  - https://www.investor.gov/additional-resources/news-alerts/alerts-bulletins/investor-bulletin-understanding-margin-accounts
  - https://www.finra.org/investors/insights/margin-calls
  - https://www.finra.org/rules-guidance/notices/26-10
  - https://zerodha.com/z-connect/?p=276012
  - https://www.sebi.gov.in/sebi_data/attachdocs/jul-2025/1751900271726.pdf
---

## TL;DR

**Margin** is money you put up so that you can control a position bigger than your cash; the rest is borrowed from the broker or is simply exposure you have not paid for (futures, options writing, CFDs). **Leverage** is position size divided by your own money. With 5x leverage a 5% price move becomes a 25% gain or loss on your capital, and a 20% adverse move wipes you out. When your equity falls below the **maintenance margin**, you get a **margin call**; if you do not add money, the broker **liquidates** your position, usually at a bad price. Leverage does not improve a strategy's edge; it only scales its outcomes, including ruin.

## Explained simply

### The problem, before any jargon

Suppose you have $5,000 and you are confident a stock will rise. With your own cash you can buy $5,000 of it, so a 10% rise earns $500. Brokers offer a way to buy more than your cash allows: they lend you the difference, or let you hold a contract worth far more than the deposit you put down. Now the same 10% rise might earn $1,000 or more.

The catch is symmetric. The borrowed money does not shrink when the price falls, so every loss also lands, multiplied, on *your* part of the money. And because the broker is now exposed to your losses, it watches your account constantly and will sell your position without asking if your cushion gets too thin. This topic explains how that works, how to calculate the price where the broker steps in, and why multiplying outcomes never improves a strategy.

### The picture to keep in your head

Think of buying a flat with a home loan: a ₹10 lakh flat, ₹2 lakh of your own money and an ₹8 lakh loan.

- Your own ₹2 lakh is the **margin**: the part of the position you fund yourself.
- What your stake is worth right now (the flat's value minus what you owe) is your **equity**.
- The size of the position compared with your own money is **leverage**: 10 ÷ 2 = **5x**. A 10% rise in the flat (to ₹11 lakh) lifts your stake from ₹2 lakh to ₹3 lakh, **+50%**. A 10% fall cuts it to ₹1 lakh, **−50%**. A 20% fall makes it zero, and the bank still wants its ₹8 lakh.

Now add the part that makes trading different. Imagine the bank revalued the flat every minute (**mark-to-market**). It requires that your equity never falls below a set share of the flat's value: the **maintenance margin**. If it does, it phones you demanding more money (a **margin call**). If you do not pay in time, it sells the flat on the spot to whoever is bidding (**liquidation**, called forced square-off in India). The share you needed to put in at the start is the **initial margin**.

Two flavours exist. In a **borrowing** margin account (a US margin account, India's MTF), the broker really lends you cash and you pay interest. In futures and option selling, nothing is borrowed: the margin is a **good-faith deposit** against possible losses, settled in cash every day.

### Step by step: one US margin trade

You buy 100 shares of a hypothetical stock at $100, so $10,000 of stock. US rules (Regulation T) let you borrow up to 50%, so you put in $5,000 and borrow $5,000. Leverage is 10,000 ÷ 5,000 = **2x**. The minimum maintenance margin is **25%** (FINRA's floor; brokers often demand more).

Equity is always "stock value minus loan", and the loan stays at $5,000 whatever the price:

| Price | Stock value | Equity | Equity ÷ value | Change in your $5,000 |
| --- | --- | --- | --- | --- |
| $100 | $10,000 | $5,000 | 50% | 0% |
| $110 | $11,000 | $6,000 | 54.5% | +20% |
| $90 | $9,000 | $4,000 | 44.4% | −20% |
| $80 | $8,000 | $3,000 | 37.5% | −40% |
| $66.67 | $6,667 | $1,667 | 25% (margin call) | −66.7% |
| $45 | $4,500 | −$500 | negative | −110% |

1. A 10% move in the stock moved your own money by 20%: that is the 2x.
2. At $66.67 your equity is exactly 25% of the value: the broker issues a margin call. You must add cash or sell.
3. Where does $66.67 come from? The loan is $50 per share. The call comes when that loan is 75% of the price (since equity is the other 25%): 50 ÷ 0.75 = **$66.67**. In general, **call price = entry × (1 − initial margin) ÷ (1 − maintenance margin)**. With a stricter 30% house rule: 50 ÷ 0.70 = **$71.43**.
4. If bad news hits overnight and the stock opens at $45, the broker cannot sell at $66.67: that price never traded. The position is sold around $45, the $4,500 does not repay the $5,000 loan, and you owe the broker $500 on top of losing your $5,000. This is **gap risk**.

### The one formula to remember

If the price moves by a fraction *r* and your leverage is *L*, your return on your own money is roughly **L × r**, and the move that wipes you out completely is **1 ÷ L**:

- 1x (no leverage): wiped out only by a 100% fall.
- 2x: a 50% fall.
- 5x: a 20% fall.
- 10x: a 10% fall.
- 100x (common in crypto): a 1% fall.

Interest on borrowed money and trading costs make every one of these slightly worse.

### Leverage hiding inside Indian futures

Futures do not look leveraged because you never "borrow", but they are. Using the page's figures: at a hypothetical Nifty level of 25,000 and a lot of 65 units, one contract controls 25,000 × 65 = ₹16,25,000. If the exchange margin is about 12%, you deposit about ₹1,95,000, which is roughly **8.3x** leverage. A 2% fall in the index (500 points × 65) is a ₹32,500 loss, about 16.7% of your deposit, debited the same day. In India, SEBI rules (as of December 2026) require margins to be collected upfront and cap intraday leverage on cash shares at about 5x (a minimum 20% margin).

### How you will use this

- Before any leveraged trade, compute the margin call price, and the 1 ÷ L wipeout move, and ask whether a normal bad week could reach them.
- Treat "5x buying power" as a ceiling, not a target. Size each trade from how much you lose if your stop is hit.
- Expect earnings, results and overnight news to jump past your call price; leveraged positions held through them can end below zero.
- Count interest: margin and MTF loans charge it daily, so a flat trade becomes a losing one.
- Remember the base rate: SEBI found about 91% of individual equity derivatives traders made net losses in FY2024-25. Leverage scales outcomes; it does not create an edge.

## Core idea

### Key terms

- **Equity (account value)**: what you would have if you closed everything: position value minus borrowed money (for a long on margin).
- **Initial margin**: the share of a position you must fund yourself to open it.
- **Maintenance margin**: the minimum equity, as a share of position value, you must keep while the position is open.
- **Margin call**: the broker's demand to add cash or securities, or reduce positions, when equity falls below maintenance.
- **Liquidation (forced square-off)**: the broker closing your positions without asking, to bring the account back within limits.
- **Leverage** = position value ÷ your equity. 50% initial margin is 2x leverage; 20% margin is 5x; 10% is 10x.
- **Mark-to-market (MTM)**: revaluing positions at current prices, in futures daily, with profits and losses settled in cash ([[futures-basics]]).

### Two kinds of margin

| Type | What happens | Examples |
| --- | --- | --- |
| **Borrowing margin** | The broker lends you the rest of the purchase price; you pay **interest** | US margin account buying stocks; India **MTF** (margin trading facility) |
| **Performance margin** (a good-faith deposit) | Nothing is borrowed; you post collateral against possible losses on a contract | Futures, short options, CFDs, crypto perpetuals |

### Leverage math

If the price changes by a fraction *r* and your leverage is *L*, then, ignoring interest and costs:

- Return on your equity ≈ **L × r**
- The adverse move that wipes out your equity = **1 ÷ L** (100% at 1x, 20% at 5x, 10% at 10x, 1% at 100x)

And because losses need bigger gains to recover (a 50% loss needs +100%), leverage makes deep drawdowns more likely and harder to escape ([[risk-reward-and-expectancy]]).

### Margin call price for a long position

Buy at price *P₀* with initial margin fraction *m_i*, so you borrow *P₀(1 − m_i)* per share. Equity per share at price *P* is *P − P₀(1 − m_i)*. The margin call comes when equity ÷ value equals the maintenance fraction *m_m*:

**P_call = P₀ × (1 − m_i) ÷ (1 − m_m)**

For a short sale the logic is mirrored: rising prices eat your equity, and losses are theoretically unlimited.

### US rules (2026)

- **Regulation T** (Federal Reserve): you can borrow up to 50% of the purchase price of marginable stocks, so **50% initial margin**.
- **FINRA Rule 4210**: at least $2,000 equity to trade on margin and a **25% minimum maintenance** margin on long stock; brokers commonly set stricter **house requirements** (30% to 40% or more on volatile stocks) and can raise them without notice.
- Your broker can sell your securities without contacting you and choose which ones to sell; you are not entitled to an extension.
- **Day trading**: FINRA's new **intraday margin** standards replace the old pattern day trader rule and its $25,000 minimum equity. They took effect on 4 June 2026, and firms may phase them in until 20 October 2027, so your broker may still be on either regime. Brokers now calculate intraday margin deficits rather than counting day trades.

### Indian rules (2026)

- **Peak margin / upfront margin** (SEBI, fully from September 2021): brokers must collect the required margin upfront, and clearing corporations check positions at random snapshots during the day. Intraday leverage is capped by the minimum margin.
- **Equity cash intraday**: the minimum margin is **VaR + ELM** (value-at-risk margin plus extreme loss margin) with a floor of **20%**, so at most **5x** leverage, less for riskier stocks.
- **F&O**: **SPAN margin + exposure margin**, collected upfront, plus daily MTM settlement. Option buyers pay the full premium; option sellers post margin. From November 2024 SEBI added extra measures for index derivatives, such as higher minimum contract values and an additional ELM on expiry-day short options.
- **Collateral and pledging**: shares can be pledged for F&O margin after a **haircut**, but a share of margin (generally 50%) must be in cash or cash equivalents.
- **MTF**: a regulated way for brokers to fund delivery purchases; the shares are pledged, interest accrues daily, and the broker can sell them if margin falls short.

SEBI's own studies show most individual F&O traders lose money: in FY2024-25, about 91% of individual equity derivatives traders made net losses. Leverage is a large part of why.

### The margin call lifecycle

```mermaid
stateDiagram-v2
  [*] --> Healthy: equity above maintenance
  Healthy --> Call: price moves against you
  Call --> Healthy: deposit cash or reduce position
  Call --> Liquidated: no action or fast move
  Healthy --> Liquidated: gap through levels
  Liquidated --> Debit: loss exceeds equity
  Liquidated --> [*]
  Debit --> [*]: you owe the broker
```

## Example

### 1. US margin call, step by step

You buy 100 shares of a hypothetical US stock at $100 = $10,000, using 50% Reg T margin.

- Your money: $5,000. Loan: $5,000. Leverage: 10,000 ÷ 5,000 = **2x**.
- Maintenance: 25%. Margin call price = 100 × (1 − 0.50) ÷ (1 − 0.25) = 50 ÷ 0.75 = **$66.67**.
- Check at $66.67: value = $6,667; equity = 6,667 − 5,000 = $1,667; 1,667 ÷ 6,667 = **25%**.
- A 33% fall triggers a call. With a stricter 30% house requirement: 50 ÷ 0.70 = **$71.43** (a 29% fall).
- If the stock gaps to $45 on bad news: value $4,500, loan $5,000, equity **−$500**. You lost your $5,000 and owe the broker $500 more, plus interest.

### 2. Nifty futures: the leverage hidden in a lot

Assume a hypothetical Nifty level of 25,000 and the lot size of **65** units (effective from 30 December 2025; NSE reviews lot sizes periodically).

- Contract value = 25,000 × 65 = **₹16,25,000**.
- Suppose total margin (SPAN + exposure) is about 12%: 0.12 × 16,25,000 = **₹1,95,000**. Leverage ≈ 16,25,000 ÷ 1,95,000 = **8.3x**.
- A 2% fall = 500 points × 65 = **₹32,500** loss, which is 32,500 ÷ 1,95,000 = **16.7%** of your margin in one move.
- A 12% fall (rare, but index crashes happen) would wipe out the entire margin; MTM losses are debited daily, so you must keep topping up long before that.

### 3. Leverage table in Python

```python
import pandas as pd

def margin_call_price(entry, initial_margin, maint):
    """Long position bought on margin. Price at which equity/value falls to `maint`."""
    loan_per_share = entry * (1 - initial_margin)
    return loan_per_share / (1 - maint)

print("US Reg T example: entry $100, 50% initial, 25% maintenance ->",
      round(margin_call_price(100, 0.50, 0.25), 2))
print("Same with 30% house maintenance ->",
      round(margin_call_price(100, 0.50, 0.30), 2))

# Return on your own capital for different leverage and price moves
moves = [-0.20, -0.10, -0.05, 0.05, 0.10]
rows = []
for lev in [1, 2, 5, 10]:
    rows.append({"leverage": f"{lev}x", **{f"{m:+.0%}": f"{lev*m:+.0%}" for m in moves},
                 "wipeout move": f"{-1/lev:.0%}"})
print(pd.DataFrame(rows).to_string(index=False))
```

Expected output:

```text
US Reg T example: entry $100, 50% initial, 25% maintenance -> 66.67
Same with 30% house maintenance -> 71.43
leverage  -20%  -10%  -5%  +5%  +10% wipeout move
      1x  -20%  -10%  -5%  +5%  +10%        -100%
      2x  -40%  -20% -10% +10%  +20%         -50%
      5x -100%  -50% -25% +25%  +50%         -20%
     10x -200% -100% -50% +50% +100%         -10%
```

The table ignores interest and costs, which make every row worse. A "−200%" means you lose your capital and owe as much again; in practice liquidation usually happens first, but gaps can push accounts negative.

### 4. Position size, not leverage, controls risk

Leverage is a property of the account; risk is set by how much you lose if your stop is hit. With ₹5,00,000 capital and a rule of risking 1% (₹5,000) per trade, a stock trade with a ₹10 stop distance allows 500 shares, whether you use margin or not ([[position-sizing]]). Margin only lets you take **more** of these positions at once, which raises the chance that several losing trades hit together.

## Pitfalls

- **Confusing buying power with a target.** "5x intraday leverage" is a maximum, not a recommendation. Size from risk per trade, not from available margin.
- **Ignoring gap risk.** Margin calls assume you can exit at the maintenance level. Overnight gaps, results and circuit limits can jump straight past it, leaving a debit balance ([[macro-and-news-events]]).
- **Forgetting interest.** Margin and MTF interest (often double-digit percentages per year in India) compounds daily and turns a flat trade into a losing one.
- **Short options with "small" margin.** Selling options collects a small premium against large tail losses. Margins can be raised by the exchange during volatility, causing forced exits at the worst time ([[options-and-derivatives]]).
- **Assuming the broker will wait for you.** Brokers can liquidate without notice and choose what to sell.
- **Crypto and offshore leverage.** 50x to 100x perpetual futures mean a 1% to 2% move liquidates you, often after liquidation fees ([[crypto-markets]]).
- **Averaging down on margin.** Adding to a losing leveraged position increases both exposure and the chance of a call.

> **Note:** Leverage cannot turn a losing strategy into a winning one. If a strategy has negative expectancy after costs, leverage only gets you to zero faster; if it has positive expectancy, too much leverage can still ruin you during a normal losing streak.

## Revision questions

<details>
<summary>What is the difference between initial margin and maintenance margin?</summary>

Initial margin is the share of a position's value you must fund yourself to open it. Maintenance margin is the minimum equity (as a share of position value) you must keep while it is open; falling below it triggers a margin call.

</details>

<details>
<summary>You buy a stock at $80 with 50% margin and the broker's maintenance requirement is 25%. At what price do you get a margin call?</summary>

P_call = 80 × (1 − 0.50) ÷ (1 − 0.25) = 40 ÷ 0.75 = $53.33. At that price, equity ($13.33 per share) is 25% of the value.

</details>

<details>
<summary>With 5x leverage, what price move wipes out your equity, and what is the return on equity from a 3% favourable move?</summary>

A 1 ÷ 5 = 20% adverse move wipes out equity. A 3% favourable move gives about 5 × 3% = 15% on equity before interest and costs.

</details>

<details>
<summary>How is margin in futures different from margin in a US margin account?</summary>

In a margin account you borrow money to buy securities and pay interest. In futures nothing is borrowed: margin is a performance deposit against possible losses, and gains and losses are settled daily through mark-to-market.

</details>

<details>
<summary>What is the maximum intraday leverage on Indian equity cash trades under SEBI's peak margin rules, and why?</summary>

About 5x at most, because the minimum margin is VaR + ELM with a floor of 20% of trade value, collected upfront since September 2021. Riskier stocks need higher margin, so lower leverage.

</details>

<details>
<summary>Why can a leveraged account end with a negative balance?</summary>

If price gaps past your liquidation level (overnight news, a circuit, a halt), the position is closed at a price worse than your equity can absorb. The shortfall is a debit you owe the broker.

</details>

## Related

- [[brokers-and-platforms]]
- [[futures-basics]]
- [[position-sizing]]
- [[risk-management]]
- [[risk-reward-and-expectancy]]
- [[taxes-and-regulation]]
