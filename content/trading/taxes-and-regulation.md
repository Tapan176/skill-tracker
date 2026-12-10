---
title: "Taxes and regulation for traders"
summary: "Who regulates traders in India, the US and the UK, and how trading profits are taxed: India tax year 2026-27 (STCG 20%, LTCG 12.5%, F&O and intraday as business income, STT, audit, crypto 30% + 1% TDS) and US tax year 2026 (capital gains, wash sales, PDT changes, Section 1256)."
parent: null
order: 120
level: beginner
tags: [trading, tax, regulation, india, usa, sebi, sec]
updated: 2026-12-09
sources:
  - https://www.incometaxindia.gov.in/w/determination-of-tax-in-certain-special-cases
  - https://www.incometaxindia.gov.in/documents/20117/42998/Taxation-of-Virtual-Digital-Asset-VDA_2026-01-06_06-43-57_cfe04a_en.pdf/153706c8-7b5c-77d4-fc56-624c50ece1b0
  - https://www.incometaxindia.gov.in/documents/d/guest/english-salient-features-of-new-income-tax-act-pdf
  - https://www.finra.org/rules-guidance/notices/26-10
  - https://www.irs.gov/publications/p550
  - https://www.irs.gov/pub/irs-pdf/f6781.pdf
---

## TL;DR

Every market has a **regulator** that licenses brokers and exchanges and protects investors: **SEBI** in India, the **SEC**, **FINRA** and **CFTC** in the US, the **FCA** in the UK. How your profits are taxed depends on *what* you traded and *how long* you held it. In India (tax year 2026-27, 1 April 2026 to 31 March 2027): listed-share gains held up to 12 months are taxed at 20%, longer holdings at 12.5% above ₹1.25 lakh, intraday equity is speculative business income, F&O is non-speculative business income at slab rates, and crypto is taxed at a flat 30% with 1% TDS and no loss set-off. In the US (tax year 2026, the calendar year): short-term gains are taxed as ordinary income, long-term gains at 0/15/20%, the wash sale rule disallows some losses, and Section 1256 contracts get a 60/40 split. Rules change almost every budget, so verify and consult a professional.

> **Note:** This page summarises general rules as of December 2026 for resident individuals. It is not tax or legal advice. Surcharges, regime choices, residency, treaties and state taxes can change the answer. Check the current law and speak to a chartered accountant (India) or CPA / enrolled agent (US) before filing.

## Explained simply

### The problem, before any jargon

Three Indian traders each make ₹1,00,000 in a year. The one who held shares for over a year may owe nothing, the one who sold shares within months owes ₹20,800, and the one trading options in the 30% slab owes ₹31,200. A fourth person trading crypto can owe tax even after losing money overall. The difference is not luck: the tax law sorts trading profits into different categories depending on **what** you traded and **how long** you held it, and each category has its own rate and its own rules for losses.

Separately, someone has to make sure the broker holding your money is honest, that exchanges run fairly and that "advisers" are not con artists. That is a different job, done by a different body. Beginners often mix the two up, or ignore both until a tax notice arrives. This section untangles them. Everything here describes rules as of December 2026 for resident individuals, and it is general information, not tax advice.

### The picture to keep in your head

Think of a football match with a separate ticket office.

- The **regulator** is the **referee**. It sets the rules of play (margin rules, contract sizes, who may give advice), licenses the players (brokers, exchanges, advisers) and punishes cheating. It does not care whether you win or lose. In India this is **SEBI** (Securities and Exchange Board of India). In the US it is the **SEC** for stocks and options, **FINRA** for supervising brokers, and the **CFTC** for futures. In the UK it is the **FCA**.
- The **tax department** is the **ticket office**. It does not care how you played, only what you took home. In India that is the Income Tax Department; in the US, the **IRS**.

At the ticket office, your winnings are sorted into **buckets**, and each bucket has its own price:

- The **capital gains bucket** holds profits on shares you bought and held. A **short-term capital gain (STCG)** comes from shares held 12 months or less; a **long-term capital gain (LTCG)** from shares held longer. Long-term is cheaper. Losses in this bucket can only be poured into the same bucket.
- The **business bucket** holds trading that looks like running a shop: futures and options (**F&O**) and **intraday** trades (bought and sold the same day). It is taxed at your normal income-tax **slab rate**, the same rate as salary, but you may subtract real costs like brokerage and data fees. In return you must keep accounts, and if your **turnover** is large, an accountant must **audit** them.
- In India, the **crypto bucket** is sealed: winning trades are taxed at a flat 30%, and losing trades simply do not count.

On top of all buckets, India charges a 4% **cess** (an extra levy on the tax itself) and, for each trade, a small **STT** (Securities Transaction Tax) whether you made money or not.

### Step by step: one Indian trader's year

Priya is a resident of India. Over tax year 2026-27 (1 April 2026 to 31 March 2027) she does four things. Assume her slab rate is 30% and ignore surcharge.

1. **Sells shares held for 8 months at a ₹50,000 profit.** Held 12 months or less, so STCG at 20%. Tax: 50,000 × 20% = ₹10,000, plus 4% cess = **₹10,400**.
2. **Sells shares held for 2 years at a ₹2,00,000 profit.** LTCG at 12.5%, but the first ₹1,25,000 of LTCG each year is free. Taxable: 2,00,000 − 1,25,000 = 75,000. Tax: 75,000 × 12.5% = ₹9,375, plus cess = **₹9,750**.
3. **Makes a net ₹1,00,000 profit trading Nifty options.** F&O goes to the business bucket at her 30% slab. Tax: ₹30,000, plus cess = **₹31,200**. She must file the business return form (ITR-3) and could subtract genuine expenses first.
4. **Gains ₹40,000 on one coin and loses ₹25,000 on another.** Net, she made ₹15,000. But crypto losses are ignored, so tax is on the full ₹40,000: ₹12,000, plus cess = **₹12,480**. That is 83% of her real crypto profit.

| Activity | Bucket | Rate | Tax with cess |
| --- | --- | --- | --- |
| Shares, 8 months | STCG | 20% | ₹10,400 |
| Shares, 2 years | LTCG above ₹1.25 lakh | 12.5% | ₹9,750 |
| Options | Non-speculative business | 30% slab | ₹31,200 |
| Crypto | VDA | 30% flat, losses ignored | ₹12,480 |
| **Total** | | | **₹63,830** |

Had step 3 been a **loss**, filing ITR-3 on time would let her carry that loss forward for up to 8 years to offset future business profits. Skipping the return throws that benefit away.

### Why the buckets have different loss rules

Governments give long-term investing the lowest rate to encourage it. Business income gets slab rates but also business privileges (expense deductions, flexible loss set-off). Crypto gets the harshest treatment because India chose to discourage it. In India, intraday share trading sits in a separate **speculative** business bucket: its losses can only offset other speculative profits, for 4 years. F&O is **non-speculative**, so its losses are more flexible.

Note that **turnover** for F&O is not the value of the contracts. It is usually the sum of each trade's profit or loss ignoring the minus sign. Four trades of +20,000, −35,000, +8,000 and −12,000 give a net loss of ₹19,000 but a turnover of ₹75,000. The audit requirement is triggered by turnover, not profit.

### The US in brief

The US (tax year = calendar year 2026) uses the same short versus long idea with a one-year line. Short-term gains are taxed like salary; long-term gains at 0%, 15% or 20%. Net losses can reduce other income by up to $3,000 a year, with the rest carried forward. Two special rules matter for traders. The **wash sale rule**: sell at a loss and buy the same stock back within 30 days before or after, and the loss is postponed (added to the new shares' cost). **Section 1256 contracts** (regulated futures and broad index options like SPX) are taxed 60% long-term and 40% short-term no matter how briefly you held them. The old **pattern day trader** rule ($25,000 minimum for frequent day trading) is being replaced from 4 June 2026, but brokers may phase the change in until October 2027.

### How you will use this

- Before trading a new product, ask "which bucket does this go into?" It changes your after-tax return.
- Keep a record of buy date, sell date, cost and sale price for every trade. Holding period decides STCG versus LTCG.
- If you trade F&O in India, plan to file ITR-3 on time every year, profit or loss.
- Check that any broker or adviser is on the regulator's register (SEBI lists, FINRA BrokerCheck, FCA register) before you send money.
- When reading a tax article, check which year it describes: Indian rates changed in 2024 and the whole Act was renumbered on 1 April 2026.
- For your actual return, use a chartered accountant (India) or CPA (US).

## Core idea

### Who regulates what

| Country | Body | Role for a trader |
| --- | --- | --- |
| India | **SEBI** (Securities and Exchange Board of India) | Regulates exchanges, brokers, F&O rules, investment advisers and research analysts |
| India | **NSE, BSE, MCX** | Exchanges; set contract specs, lot sizes, risk management |
| India | **RBI** (Reserve Bank of India) | Currency and forex rules (e.g. which FX pairs residents may trade, under FEMA) |
| India | **Income Tax Department / CBDT** | Taxes; the Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026 |
| US | **SEC** (Securities and Exchange Commission) | Stocks, options, exchanges, broker-dealers |
| US | **FINRA** (Financial Industry Regulatory Authority) | Self-regulatory body supervising broker-dealers (margin rules, e.g. Rule 4210) |
| US | **CFTC** and **NFA** | Futures, options on futures, retail forex |
| US | **IRS** (Internal Revenue Service) | Federal taxes |
| UK | **FCA** (Financial Conduct Authority) | Brokers, CFDs and spread betting (retail leverage limits, negative balance protection) |

**Investor protection** basics:

- Only use **registered** brokers and advisers. SEBI publishes lists of registered intermediaries; FINRA has BrokerCheck; the FCA has its register.
- Complaints: India's **SCORES** portal and the **SMART ODR** online dispute resolution platform; the US SEC and FINRA complaint systems.
- Broker failure: India's exchange **Investor Protection Funds**; in the US, **SIPC** covers up to $500,000 per customer (including $250,000 cash) if a broker fails and client assets are missing. None of these cover trading losses.
- Beware unregistered "tip" sellers. Since 2024 SEBI has barred regulated entities from associating with unregistered financial influencers who give advice or claim returns.

### India: how trading income is classified (tax year 2026-27)

```mermaid
flowchart TD
  A["Trade in India"] --> B{"What did you trade?"}
  B -->|"Equity shares or equity MF, delivery"| C{"Held more than 12 months?"}
  C -->|"No"| D["STCG: 20%"]
  C -->|"Yes"| E["LTCG: 12.5% above Rs 1.25 lakh"]
  B -->|"Equity intraday, no delivery"| F["Speculative business income: slab rates"]
  B -->|"Futures and options on exchange"| G["Non-speculative business income: slab rates"]
  B -->|"Crypto or other VDA"| H["Flat 30%, no loss set-off, 1% TDS"]
```

The same activity can sometimes be treated as business rather than capital gains if you trade shares very frequently; a 2016 CBDT circular lets you treat listed shares held over 12 months as capital gains if you apply that choice consistently. Ask a CA if your delivery trading is high-volume.

| Income type | Tax rate (plus 4% cess and any surcharge) | Losses | Return form |
| --- | --- | --- | --- |
| **STCG** on listed shares/equity MFs (≤ 12 months, STT paid) | 20% (old section 111A, now section 196) | Short-term capital loss sets off against STCG and LTCG; carry forward 8 years | ITR-2 (ITR-3 if you also have business income) |
| **LTCG** on listed shares/equity MFs (> 12 months) | 12.5% on gains above ₹1.25 lakh per year (old 112A, now section 198) | Long-term loss sets off only against LTCG; carry forward 8 years | ITR-2/ITR-3 |
| **Intraday equity** | Slab rate as **speculative business income** | Only against speculative income; carry forward 4 years | ITR-3 |
| **F&O** (exchange-traded) | Slab rate as **non-speculative business income** | Against any income except salary in the same year; carry forward 8 years against business income (return must be filed on time) | ITR-3 |
| **Crypto / VDA** | Flat 30%; only cost of acquisition deductible | No set-off against anything, not even other crypto gains; no carry forward | ITR-2/ITR-3 (Schedule VDA) |

Business income lets you deduct genuine expenses (brokerage, data subscriptions, internet, a share of a computer), but it also means bookkeeping, advance tax, and possibly a tax audit.

### Key changes you will see referenced

| Date | Change |
| --- | --- |
| 23 July 2024 (Budget 2024) | STCG on listed equity 15% → **20%**; LTCG 10% → **12.5%**; LTCG exemption ₹1 lakh → **₹1.25 lakh** |
| 1 October 2024 | STT on F&O raised: options sold 0.0625% → **0.1%** of premium; futures 0.0125% → **0.02%** |
| From 20 November 2024 | SEBI F&O framework: minimum index contract ₹15 lakh, upfront option premium, one weekly expiry per exchange, extra expiry-day margin |
| 1 April 2026 (Budget 2026) | STT raised again: futures 0.02% → **0.05%**; options sold 0.1% → **0.15%** of premium; options exercised 0.125% → **0.15%** of intrinsic value |
| 1 April 2026 | **Income-tax Act, 2025** in force. "Previous year/assessment year" replaced by a single **tax year**; sections renumbered (e.g. 111A → 196, 112A → 198); rates above carried over |

**STT (Securities Transaction Tax)** is charged on each trade regardless of profit. Equity delivery is 0.1% on both buy and sell; equity intraday is 0.025% on the sell side (unchanged in 2026). STT is not deductible for capital gains, but for F&O and intraday (business income) it is generally allowed as a business expense.

### India: tax audit and turnover

Business income triggers a **tax audit** under the old section 44AB rules (carried into the 2025 Act) when **turnover** exceeds ₹1 crore, or ₹10 crore if cash receipts and payments are each no more than 5% of the total (normal for traders, since everything goes through banks). An audit can also be needed if you use presumptive taxation and declare lower profits than prescribed. F&O turnover is not the contract value: following the ICAI Guidance Note on Tax Audit, it is the **sum of absolute profits and losses** on each trade (older editions also added option-sale premium, so confirm the current method with your CA).

### India: crypto (VDA)

A **virtual digital asset (VDA)** includes crypto and NFTs. Gains are taxed at 30% (old section 115BBH) with no deduction except cost, and losses cannot be set off or carried forward. The buyer or exchange deducts **1% TDS** (old section 194S, section 393 under the 2025 Act) on the sale consideration above ₹10,000 per year (₹50,000 for specified individuals/HUFs). Budget 2026 kept these rates unchanged and added penalties for reporting entities that fail to report crypto transactions. Indian crypto exchanges must register with the Financial Intelligence Unit (FIU-IND); using offshore exchanges does not remove your tax liability.

### US: the basics (tax year 2026)

- **Short-term** gains (held one year or less) are taxed as ordinary income (10% to 37% federal).
- **Long-term** gains (held more than one year) are taxed at 0%, 15% or 20%. For 2026 the 0% band runs up to $49,450 of taxable income (single) or $98,900 (married filing jointly); 20% applies above $545,500 (single) or $613,700 (joint). The 3.8% Net Investment Income Tax can apply above $200,000 (single) / $250,000 (joint).
- **Net capital losses** offset up to **$3,000** a year of ordinary income ($1,500 if married filing separately); the rest carries forward indefinitely.
- **Wash sale rule** (IRC §1091): if you sell a stock or security at a loss and buy the same or a "substantially identical" one (including options on it) within **30 days before or after** the sale, the loss is disallowed for now. It is added to the cost basis of the replacement shares, and their holding period includes the old one. Buying the replacement in your IRA can make the loss permanently disallowed.
- **Pattern day trader (PDT) rule**: historically, four or more day trades within five business days in a margin account made you a "pattern day trader" needing **$25,000** minimum equity. FINRA Regulatory Notice 26-10 (SEC-approved, April 2026) replaces this with **intraday margin standards** from **4 June 2026**, removing the day-trade count and the $25,000 minimum. Firms may phase in until **20 October 2027**, so your broker may still apply the old rule; ask them.
- **Section 1256 contracts** (regulated futures, broad-based index options such as SPX, and some currency contracts) are **marked to market** at year end (open positions treated as sold at fair value on 31 December) and taxed **60% long-term / 40% short-term** regardless of holding period, reported on Form 6781. Options on ETFs such as SPY are equity options and generally do not qualify.
- **Crypto** is treated as property; each sale or swap is a taxable event. Brokers report on Form 1099-DA (gross proceeds for 2025 sales, cost basis for assets acquired from 2026).
- Full-time traders may qualify for **trader tax status** and a Section 475(f) mark-to-market election; the tests are strict.

## Example

All figures are hypothetical for a resident individual, ignoring surcharge and assuming the marginal slab rate is 30%.

### 1. India, tax year 2026-27, by hand

- STCG: ₹2,00,000 × 20% = ₹40,000; + 4% cess = **₹41,600**.
- LTCG: (₹3,00,000 − ₹1,25,000) × 12.5% = ₹1,75,000 × 0.125 = ₹21,875; + cess = **₹22,750**.
- F&O net profit ₹5,00,000 at 30% = ₹1,50,000; + cess = **₹1,56,000**.
- Crypto: +₹1,00,000 on one coin, −₹40,000 on another. The loss is ignored, so tax = ₹1,00,000 × 30% = ₹30,000; + cess = **₹31,200**. Effective tax on the ₹60,000 net crypto gain is 52%.
- STT on one sold Nifty option lot at ₹150 premium, lot 65: 150 × 65 × 0.15% = 9,750 × 0.0015 = **₹14.63**. STT on selling one Nifty futures lot at 24,000: 24,000 × 65 × 0.05% = 15,60,000 × 0.0005 = **₹780**.

### 2. The same in Python

```python
import pandas as pd

# Hypothetical figures for one resident individual, India tax year 2026-27
CESS = 0.04                     # health and education cess on tax
SLAB = 0.30                     # assume the 30% marginal slab applies to business income
LTCG_EXEMPT = 125_000           # annual exemption on listed-equity LTCG

items = [
    # (description, gain, rate, taxable amount)
    ("STCG listed shares (<=12 months)", 200_000, 0.20, 200_000),
    ("LTCG listed shares (>12 months)",  300_000, 0.125, max(300_000 - LTCG_EXEMPT, 0)),
    ("F&O net profit (non-speculative)", 500_000, SLAB, 500_000),
    # crypto: +100,000 on BTC, -40,000 on ETH; the loss cannot be set off
    ("VDA gains (losses ignored)",       100_000, 0.30, 100_000),
]
df = pd.DataFrame(items, columns=["item", "gain", "rate", "taxable"])
df["tax"] = df["taxable"] * df["rate"]
df["tax_with_cess"] = (df["tax"] * (1 + CESS)).round()
print(df.to_string(index=False))
print("total tax incl. cess:", int(df["tax_with_cess"].sum()))

# F&O turnover for tax-audit purposes: sum of absolute trade-wise P&L
trades = [20_000, -35_000, 8_000, -12_000]
print("net P&L:", sum(trades), " turnover:", sum(abs(t) for t in trades))
```

Expected output:

```text
                            item   gain  rate  taxable      tax  tax_with_cess
STCG listed shares (<=12 months) 200000 0.200   200000  40000.0        41600.0
 LTCG listed shares (>12 months) 300000 0.125   175000  21875.0        22750.0
F&O net profit (non-speculative) 500000 0.300   500000 150000.0       156000.0
      VDA gains (losses ignored) 100000 0.300   100000  30000.0        31200.0
total tax incl. cess: 251550
net P&L: -19000  turnover: 75000
```

The last line shows why F&O turnover surprises people: a net loss of ₹19,000 still has a turnover of ₹75,000, and active traders easily reach crores of turnover.

### 3. US wash sale, tax year 2026

1. 3 March: buy 100 shares at $50 (cost $5,000).
2. 10 March: sell at $40 → loss of $1,000.
3. 20 March (10 days later): buy 100 shares again at $42.

Because the repurchase is within 30 days, the $1,000 loss is disallowed now. New cost basis = $42 + $10 = **$52** per share ($5,200). If you later sell at $55, the taxable gain is (55 − 52) × 100 = **$300**, not $1,300. The loss was deferred, not lost.

### 4. US Section 1256 split

You make $10,000 on SPX options held for two weeks in 2026. Instead of all short-term, $6,000 (60%) is long-term and $4,000 (40%) is short-term. In the 24% ordinary bracket and 15% long-term bracket, tax ≈ 6,000 × 15% + 4,000 × 24% = 900 + 960 = **$1,860**, versus 10,000 × 24% = $2,400 on equivalent SPY options.

## Pitfalls

- **Using last year's rates.** Indian rates changed in July 2024, STT changed in October 2024 and again in April 2026, and the whole Act was renumbered in 2026. Check the tax year a source refers to (FY/AY under the old Act, "tax year" under the new one).
- **Not reporting F&O losses.** Filing ITR-3 on time is what lets you carry a non-speculative business loss forward for eight years. Skipping the return to "avoid hassle" throws that away.
- **Mixing up intraday and F&O.** Intraday equity losses are speculative and can only offset speculative gains; F&O losses are more flexible.
- **Assuming crypto losses help.** In India they do not offset anything, including other crypto gains. TDS deducted by the exchange is a credit you claim, not your final tax.
- **Triggering wash sales by accident (US).** Dividend reinvestment, a spouse's account or an IRA buying the same stock within the 61-day window can disallow a loss. Turn off automatic reinvestment around tax-loss sales.
- **Assuming the PDT rule is gone everywhere.** The FINRA change took effect on 4 June 2026, but brokers can phase it in until October 2027, and margin requirements still apply.
- **Ignoring residency.** An Indian resident trading US stocks is taxed in India on worldwide income (with foreign tax credit for US withholding on dividends) and must disclose foreign assets (Schedule FA). Remittances also fall under RBI's Liberalised Remittance Scheme limits.
- **Following unregistered advisers.** If someone sells "sure-shot" calls, check SEBI's registered investment adviser and research analyst lists first.

> **Note:** SEBI's studies are the clearest regulatory evidence about retail trading: 93% of individual F&O traders lost money over FY22–FY24, about 91% in FY25, and 87.7% in FY26 (₹91,685 crore of aggregate losses). Taxes and STT on top of losses make the hurdle even higher.

## Revision questions

<details>
<summary>How are listed-share gains taxed in India for tax year 2026-27, and when did the current rates start?</summary>

Gains on shares held up to 12 months (STCG) are taxed at 20%; those held longer (LTCG) at 12.5% on gains above ₹1.25 lakh per year, both plus cess and any surcharge, provided STT was paid. These rates took effect from 23 July 2024 (Budget 2024) and continue under the Income-tax Act, 2025 as sections 196 and 198.

</details>

<details>
<summary>What is the difference between speculative and non-speculative business income for an Indian trader?</summary>

Intraday equity trades (no delivery) are speculative business income; losses can only offset speculative income and carry forward 4 years. Exchange-traded F&O is non-speculative business income; losses can offset other income except salary in the same year and carry forward 8 years against business income. Both are taxed at slab rates.

</details>

<details>
<summary>What did Budget 2026 change for F&O traders, and from when?</summary>

From 1 April 2026, STT on futures rose from 0.02% to 0.05% of the sale value, STT on options sold rose from 0.1% to 0.15% of the premium, and STT on exercised options rose from 0.125% to 0.15% of intrinsic value. This came after the earlier increase on 1 October 2024.

</details>

<details>
<summary>How is crypto (VDA) taxed in India?</summary>

At a flat 30% plus cess on gains, with only the cost of acquisition deductible. Losses cannot be set off against any income, including other VDA gains, and cannot be carried forward. The buyer or exchange deducts 1% TDS on sale consideration above the threshold, which you claim as a credit.

</details>

<details>
<summary>Explain the US wash sale rule with an example.</summary>

If you sell a security at a loss and buy the same or a substantially identical security within 30 days before or after, the loss is disallowed and added to the new shares' cost basis. Example: buy at $50, sell at $40 (loss $10/share), rebuy within 30 days at $42 → the new basis is $52, deferring the loss until the new shares are sold.

</details>

<details>
<summary>What is a Section 1256 contract and why do traders like the treatment?</summary>

Regulated futures, broad-based index options like SPX and some currency contracts. They are marked to market at year end and taxed 60% long-term and 40% short-term regardless of holding period, which usually lowers the tax rate for short-term traders compared with ordinary-income treatment.

</details>

## Related

- [[options-and-derivatives]]
- [[futures-basics]]
- [[crypto-markets]]
- [[day-trading]]
- [[trading-journal]]
- [[broker-apis-and-live-trading]]
