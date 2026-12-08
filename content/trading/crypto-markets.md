---
title: "Crypto markets"
summary: "How crypto trading differs from stocks: spot vs perpetual futures, funding rates, centralised exchanges vs DEXs, custody and private keys, 24/7 volatility, stablecoins, liquidation, counterparty risk and India's 30% VDA tax with 1% TDS."
parent: trading-basics
order: 40
level: beginner
tags: [trading, crypto, perpetual-futures, stablecoins]
updated: 2026-12-08
sources:
  - https://www.binance.com/en/support/faq/360033525031
  - https://incometaxindia.gov.in/w/taxation-of-virtual-digital-asset-vda-
  - https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/crypto-asset-securities
  - https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/ETPBulletinSeptember2024
  - https://www.fca.org.uk/publication/policy/ps20-10.pdf
---

## TL;DR

Crypto assets such as Bitcoin and Ether trade **24/7** on many competing venues, with far higher **volatility** than stocks and much weaker investor protection. You can buy the coin itself (**spot**) or trade **perpetual futures** ("perps"), leveraged contracts with no expiry that are kept near the spot price by periodic **funding payments** between longs and shorts. Leverage plus volatility means **liquidation** (your margin is taken when price moves against you) can happen within minutes. Your biggest risks are often not price but **counterparty** and **custody** risk: exchanges have collapsed (FTX, 2022) and lost keys cannot be recovered. In India, gains are taxed at a flat **30%** with **1% TDS** on transfers and no loss set-off.

## Core idea

### What you are trading

- **Cryptocurrency / crypto asset**: a digital token recorded on a **blockchain**, a shared ledger maintained by a network of computers. Bitcoin (BTC) and Ether (ETH) are the largest.
- **Altcoins**: all other coins; many are small, illiquid and highly speculative.
- **Stablecoin**: a token designed to hold a fixed value, usually $1, such as USDT (Tether) or USDC. Most crypto trading pairs are quoted against stablecoins (for example BTC/USDT).
- India calls these **virtual digital assets (VDAs)** for tax purposes.

### Spot vs perpetual futures

| | Spot | Perpetual futures (perps) |
| --- | --- | --- |
| What you own | The coin itself | A contract tracking the coin's price |
| Expiry | None | None (unlike normal futures; see [[futures-basics]]) |
| Leverage | None (unless using margin) | Commonly 2x to 100x+ on offshore venues |
| Short selling | Hard | Easy: just sell the contract |
| Ongoing cost | None (except custody) | **Funding** payments every few hours |
| Worst case | Coin goes to zero | Margin liquidated quickly |

### Funding rates

A perp never expires, so something must pull its price back towards the spot **index price** (an average of spot prices across exchanges). That mechanism is **funding**: a payment between longs and shorts, usually every 8 hours (Binance, for example, settles at 00:00, 08:00 and 16:00 UTC by default, and may switch to shorter intervals in extreme volatility).

- **Positive funding**: perp trades above spot (too many longs). **Longs pay shorts.**
- **Negative funding**: perp trades below spot. **Shorts pay longs.**
- **Funding payment** = position notional × funding rate. The exchange does not keep it; it passes between traders.
- On Binance USDⓈ-M perps the rate combines a **premium index** (how far the perp is from spot) and a default interest component of 0.01% per 8 hours (0.03% a day).

```mermaid
flowchart LR
  P["Perp price above spot"] --> F["Funding rate positive"]
  F --> L["Longs pay shorts every interval"]
  L --> X["Holding longs gets costlier"]
  X --> C["Longs close, shorts open"]
  C --> S["Perp price moves back toward spot"]
```

Funding of 0.01% per 8 hours sounds tiny, but it is about 11% a year on the full notional, and in euphoric markets rates can be many times higher.

### Margin, leverage and liquidation

Perps are traded with **initial margin** (the deposit to open) and **maintenance margin** (the minimum equity to keep it open). If your equity falls to the maintenance level, the exchange's **liquidation engine** closes your position, often at a poor price and with a fee. With 10x leverage, roughly a 9 to 10% adverse move is enough; with 50x, about 2%.

- **Isolated margin**: only the margin assigned to that position can be lost.
- **Cross margin**: your whole account balance backs all positions; one bad trade can drain everything.
- **Mark price**: a fair price (based on the index) used for liquidations, so a brief spike on one exchange does not liquidate everyone.
- **Auto-deleveraging (ADL)**: in extreme moves, if the exchange's insurance fund cannot cover losses, profitable traders on the other side may have positions cut.

### Centralised exchanges vs DEXs

| | Centralised exchange (CEX) | Decentralised exchange (DEX) |
| --- | --- | --- |
| Examples | Large global and Indian exchanges | Uniswap-style **AMMs** and on-chain order books |
| Who holds your funds | The exchange (**custodial**) | You, in your own wallet (**non-custodial**) |
| How trades happen | Order book and matching engine | **Smart contracts** (code on the blockchain); AMMs price from a liquidity pool formula |
| Identity checks | **KYC** required by regulated venues | Often none |
| Main risks | Exchange failure, frozen withdrawals, hacks, misuse of customer funds | Smart contract bugs, scam tokens, **front-running (MEV)**, user error |
| Costs | Trading fees, spread, withdrawal fees | Network **gas fees**, pool fees, price impact |

### Custody and keys

A **wallet** holds the **private key** that proves ownership of coins on the blockchain. A **seed phrase** (12 or 24 words) can regenerate those keys.

- "**Not your keys, not your coins**": coins on an exchange are an IOU from that exchange.
- **Hot wallet**: connected to the internet, convenient, more exposed to hacks.
- **Cold wallet** (hardware wallet or offline storage): safer for long-term holdings.
- Lose the seed phrase and the coins are gone; share it and they will be stolen. No customer service can reverse a blockchain transaction.

### 24/7 trading and volatility

Crypto never closes. There is no opening auction and no market-wide circuit breaker, and weekend liquidity can be thin, so large moves often happen while you sleep. Daily moves of 5 to 10% in Bitcoin and far larger in altcoins are common, and drawdowns of 70 to 80% from peak have happened several times. Price can also differ between exchanges, and thin altcoin markets are vulnerable to manipulation such as **pump-and-dump** schemes and **wash trading** (fake volume).

### Stablecoins

Stablecoins are the "cash" of crypto trading. Types:

- **Fiat-backed** (USDT, USDC): claimed to be backed by cash and short-term government bonds. Risk depends on the issuer's reserves, audits and banking partners. In the US, the **GENIUS Act** (signed July 2025) created a federal framework for payment stablecoins.
- **Crypto-collateralised** (for example DAI): backed by other crypto, over-collateralised.
- **Algorithmic**: held at $1 by code and incentives. TerraUSD (UST) collapsed in May 2022, wiping out tens of billions of dollars.

A stablecoin can **de-peg** (trade below $1) during stress, as USDC briefly did in March 2023 when a reserve bank failed.

### Counterparty risk: lessons from failures

- **Mt. Gox** (2014): hack and insolvency of the then-largest Bitcoin exchange.
- **FTX** (November 2022): customer funds were misused; withdrawals stopped and the exchange went bankrupt.
- **Celsius and others** (2022): crypto "interest" platforms froze withdrawals.

Exchanges are not banks or regulated brokers in most countries, and there is usually no deposit insurance or investor compensation fund.

### Regulation snapshot (as of December 2026)

- **India**: crypto is not regulated by SEBI as a security, but service providers must register with the **Financial Intelligence Unit (FIU-IND)** under anti-money-laundering rules. Tax: **30%** flat on gains from transfer of VDAs (plus surcharge and cess), no deduction except cost of acquisition, losses cannot be set off against any other income (including gains on other VDAs) or carried forward, and **1% TDS** on transfers above thresholds. Budget 2026 kept these rates. See [[taxes-and-regulation]].
- **US**: spot Bitcoin ETPs were approved in January 2024 and spot Ether ETPs later in 2024, giving regulated, exchange-traded exposure. The SEC and CFTC split oversight depending on the asset.
- **UK**: the FCA has banned the sale of crypto derivatives (including CFDs) to retail consumers since January 2021.

## Explained simply

Imagine a night market that never closes, with hundreds of stalls trading the same tokens at slightly different prices.

- **Spot** is buying a token and taking it home in your pocket.
- A **perp** is a bet with the stall about the token's price, with no end date. To stop the bet price drifting away from the real price, every eight hours the crowd betting "up" pays the crowd betting "down" (or the other way round), depending on which side is too crowded. That payment is **funding**.
- **Leverage** is the stall letting you bet ten tokens' worth while only leaving one token's worth as a deposit. If the price falls about 10%, the stall keeps your deposit and closes the bet: **liquidation**.
- Leaving your tokens with the stall overnight is **custodial risk**: if the stall owner runs away (FTX), you may never get them back. Keeping them in your own locked box with a key only you know is **self-custody**, but if you lose the key, nobody can open the box.

## Example

### Worked example: a 10x perpetual long vs spot

Hypothetical BTC price $60,000. You go long **0.1 BTC** on a USDT-margined perp at **10x**, isolated margin, maintenance margin rate 0.5%.

- **Notional** = 60,000 × 0.1 = $6,000.
- **Initial margin** = 6,000 / 10 = $600.
- **Liquidation price** (equity equals maintenance margin): 600 − 0.1 × (60,000 − P) = 0.005 × 0.1 × P. Solving, 0.0995 P = 5,400, so P = **$54,271.36**, a fall of only **9.55%**.
- **Funding** at +0.01% per 8 hours for 30 days with price flat: 6,000 × 0.0001 × 3 × 30 = **$54**, which is **9%** of your margin, paid just to hold the position.
- A 10% drop costs a **spot** holder of 0.1 BTC $600, or 10% of their $6,000. The 10x perp trader with $600 margin is **liquidated**: −100%.

```python
entry = 60_000.0      # hypothetical BTC price, USDT
qty = 0.1             # BTC
leverage = 10
mmr = 0.005           # maintenance margin rate 0.5% (varies by exchange and size)

notional = entry * qty
initial_margin = notional / leverage
# Isolated long is liquidated when equity = maintenance margin:
#   IM - qty*(entry - P) = mmr*qty*P   ->   P = (qty*entry - IM) / (qty*(1 - mmr))
liq_price = (qty * entry - initial_margin) / (qty * (1 - mmr))
print(f"Notional       : {notional:,.2f} USDT")
print(f"Initial margin : {initial_margin:,.2f} USDT")
print(f"Liquidation at : {liq_price:,.2f} USDT ({liq_price / entry - 1:.2%} from entry)")

# Funding: +0.01% every 8 hours, held 30 days, price assumed flat
funding_rate = 0.0001
payments = 3 * 30
funding_paid = notional * funding_rate * payments
print(f"Funding paid over 30 days: {funding_paid:,.2f} USDT "
      f"= {funding_paid / initial_margin:.1%} of margin")

# Same 10% drop: spot holder vs 10x perp
drop = -0.10
print(f"Spot 0.1 BTC P&L on -10%: {notional * drop:,.2f} USDT "
      f"({drop:.0%} of capital)")
print(f"10x perp on -10%: liquidated, margin lost = {initial_margin:,.2f} USDT (-100%)")
```

Expected output:

```text
Notional       : 6,000.00 USDT
Initial margin : 600.00 USDT
Liquidation at : 54,271.36 USDT (-9.55% from entry)
Funding paid over 30 days: 54.00 USDT = 9.0% of margin
Spot 0.1 BTC P&L on -10%: -600.00 USDT (-10% of capital)
10x perp on -10%: liquidated, margin lost = 600.00 USDT (-100%)
```

Real exchanges use tiered maintenance margins and fees, so actual liquidation prices differ slightly; the exchange shows yours before you open the trade.

### Worked example: India tax on a crypto trade

A resident buys a token for ₹1,00,000 and later sells it for ₹1,40,000 on an Indian exchange.

- **TDS** at 1% on the sale consideration: 0.01 × 1,40,000 = **₹1,400**, deducted at sale and claimable against the final tax.
- **Taxable gain** = 1,40,000 − 1,00,000 = ₹40,000 (no deduction for trading fees or other expenses).
- **Tax** at 30% = **₹12,000**, plus surcharge (if applicable) and 4% health and education cess = 12,000 × 1.04 = **₹12,480**.
- If the same person lost ₹30,000 on another token in the same year, that loss **cannot** reduce the ₹40,000 gain.

## Pitfalls

- **High leverage on perps.** At 20x to 100x, normal intraday noise liquidates you. Most beginners should not use leverage at all.
- **Ignoring funding.** A position that goes nowhere can still bleed money every 8 hours. Check the current and recent funding rates before holding a perp for days.
- **Leaving large balances on an exchange.** Withdraw what you do not actively trade to a wallet you control, and store the seed phrase offline.
- **Assuming a stablecoin is cash.** It is a claim on an issuer or a mechanism, and it can de-peg.
- **Trading illiquid altcoins.** Wide spreads, manipulation and rug pulls (developers abandoning a project after taking the money) are common.
- **Using unregistered offshore platforms from India.** You lose legal recourse, may still owe the 30% tax, and may run into FEMA and TDS compliance problems.
- **Phishing and fake apps.** Never share a seed phrase; no legitimate support agent will ask for it.

> **Note:** Crypto's constant trading and huge swings make it feel like a place where skill pays quickly. In practice the same edge problems as in stocks apply, with higher costs from funding and liquidation, and with weaker protection when a venue fails.

## Revision questions

<details>
<summary>What is a perpetual future and how does it differ from a normal futures contract?</summary>

It is a leveraged derivative that tracks a crypto asset's price but never expires. Instead of converging to spot at expiry like a normal future, it is kept near the spot index by periodic funding payments between longs and shorts.

</details>

<details>
<summary>If the funding rate is positive, who pays whom, and what does it say about the market?</summary>

Longs pay shorts. It means the perp is trading above the spot index, usually because there is more demand to be long, so holding longs becomes more expensive.

</details>

<details>
<summary>Why can a 10x leveraged long be liquidated after only about a 9 to 10% fall?</summary>

At 10x, initial margin is 10% of the position. A fall of roughly 10%, minus the maintenance margin buffer, wipes out that equity, so the exchange closes the position.

</details>

<details>
<summary>What is the difference between custodial and non-custodial holding of crypto?</summary>

Custodial means an exchange holds the private keys and you hold an IOU, exposing you to its failure or freezing of withdrawals. Non-custodial means you hold the keys in your own wallet, removing that risk but making you fully responsible for security and backups.

</details>

<details>
<summary>How are crypto (VDA) gains taxed in India?</summary>

At a flat 30% (plus surcharge and cess) on the gain, with no deductions except cost of acquisition, no set-off of VDA losses against any other income or other VDA gains, and 1% TDS on transfers above the thresholds. Budget 2026 kept these rules.

</details>

## Related

- [[trading-basics]]
- [[futures-basics]]
- [[margin-and-leverage]]
- [[risk-management]]
- [[how-markets-work]]
- [[taxes-and-regulation]]
