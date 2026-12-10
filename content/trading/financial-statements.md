---
title: "Financial statements"
summary: "How to read the income statement, balance sheet and cash flow statement, how the three connect, which line items matter most, and where to find them in Indian annual and quarterly reports and US 10-K and 10-Q filings."
parent: fundamental-analysis
order: 10
level: beginner
tags: [trading, fundamental-analysis, accounting]
updated: 2026-12-09
sources:
  - https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/how-do-i-look-companys-financial-statements
  - https://www.sec.gov/answers/form10k.htm
  - https://pages.stern.nyu.edu/adamodar/New%5FHome%5FPage/AccPrimer/accstate.htm
  - https://www.nseindia.com/static/companies-listing/compliance-information-compliance-calendar-main-board
---

## TL;DR

Companies report three core statements. The **income statement** (profit and loss, P&L) shows revenue, costs and profit over a period. The **balance sheet** shows what the company owns (**assets**), owes (**liabilities**) and what belongs to shareholders (**equity**) at one point in time. The **cash flow statement** shows the actual cash that came in and went out, split into operating, investing and financing. Profit is an opinion shaped by accounting rules; cash is a fact. Check that profits turn into cash, that debt is manageable, and read the notes.

## Explained simply

### The problem, before any jargon

If you buy a share, you own a small slice of a business. To judge that slice you need answers to plain questions: is the business making money, does it actually collect that money, what does it own, and how much does it owe? A company cannot answer these in one number. "We made ₹1 crore" can be true while the bank account is empty, because the customers have not paid yet or because the money went into a new factory.

So companies publish three separate reports, each answering a different question. Each one alone can mislead you. Read together, they check each other, and that cross-check is the whole point of this topic.

### The picture to keep in your head

Think of a family running a small shop.

- The **income statement** (also called the **P&L**, profit and loss) is the shop's diary for the year. It lists **revenue** (what customers were charged for goods sold), takes away **expenses** (cost of the goods, wages, rent, interest, tax), and ends with **net profit**: what the year earned for the owners. It covers a *period*, such as a year or a quarter.
- The **balance sheet** is a photo taken on one date, say 31 March. It lists **assets** (what the shop owns: cash, stock on the shelves, the fridge, money customers still owe), **liabilities** (what it owes: the bank loan, unpaid bills to suppliers) and **equity** (whatever is left over, which belongs to the family). The photo always balances: **assets = liabilities + equity**.
- The **cash flow statement** is the bank passbook: what physically came in and went out during the year. It is split into three drawers: **operations** (running the shop), **investing** (buying or selling long-lived things like the fridge) and **financing** (loans, owners putting money in, dividends taken out).

Two ideas explain why the diary and the passbook disagree.

- **Accrual accounting**: a sale is recorded in the diary when it is made, even if the customer pays next month. Money owed by customers is called **receivables**; money you owe suppliers is **payables**.
- **Depreciation**: a fridge that costs ₹2,50,000 and lasts five years is not charged to the diary all at once. Instead ₹50,000 a year is recorded as an expense. The cash left on the day of purchase; the expense is spread out.

### Step by step: one year of a tiny shop

The family starts the year with ₹1,00,000 of its own cash and borrows ₹2,00,000 from the bank at 10%. On day one it buys a ₹2,50,000 fridge.

**Diary (income statement)**

| Line | ₹ |
| --- | --- |
| Revenue | 10,00,000 |
| Cost of goods sold | −6,00,000 |
| Wages and rent | −2,00,000 |
| Depreciation on the fridge | −50,000 |
| Interest on the loan | −20,000 |
| Profit before tax | 1,30,000 |
| Tax at 25% | −32,500 |
| **Net profit** | **97,500** |

Now turn profit into cash, one adjustment at a time.

1. Start with net profit: ₹97,500.
2. Add back depreciation (₹50,000), because no cash left for it this year: ₹1,47,500.
3. Customers still owe ₹40,000 at year end. That was counted as revenue but not received, so subtract it: ₹1,07,500.
4. The shop bought ₹30,000 more stock than it sold. Cash left, but no expense was recorded, so subtract it: ₹77,500.
5. The shop owes suppliers ₹20,000 it has not paid yet. That was an expense without cash leaving, so add it back: ₹97,500. This is **cash from operations**.
6. Investing: the fridge, −₹2,50,000.
7. Financing: the bank loan, +₹2,00,000.
8. Change in cash: 97,500 − 2,50,000 + 2,00,000 = **+₹47,500**. Cash goes from ₹1,00,000 to ₹1,47,500.

**Photo on 31 March (balance sheet)**

| Assets | ₹ | Liabilities and equity | ₹ |
| --- | --- | --- | --- |
| Cash | 1,47,500 | Bank loan | 2,00,000 |
| Customers owe | 40,000 | Owed to suppliers | 20,000 |
| Stock | 30,000 | Family's money put in | 1,00,000 |
| Fridge (2,50,000 − 50,000) | 2,00,000 | Profit kept in the shop | 97,500 |
| **Total** | **4,17,500** | **Total** | **4,17,500** |

It balances. The profit kept in the business is called **retained earnings**; it is the link from the diary to the photo. The cash line is the link from the passbook to the photo.

### What the example teaches

The shop was profitable and its operating cash matched its profit, which is healthy. But after paying for the fridge it generated less cash than it spent. **Free cash flow** (cash from operations minus spending on long-lived assets, called **capex**) was 97,500 − 2,50,000 = −₹1,52,500, and the bank loan filled the gap. That is fine if the fridge earns money for years. It is a warning if it happens every year with no growth.

Now imagine the customers who owe ₹40,000 never pay. The diary still showed the profit, but the cash never arrives. This is why analysts compare cash from operations with net profit over several years.

### Where you will see the real thing

Listed companies publish these statements every quarter or half-year, with a full audited set each year: in India in results filed with NSE and BSE and in the annual report, and in the US in Form 10-Q and Form 10-K on the SEC's EDGAR site. Indian companies show **standalone** figures (the parent alone) and **consolidated** figures (parent plus subsidiaries); use consolidated for most analysis. The **notes** at the back explain the numbers and often hide the important details.

### How you will use this

- Check revenue growth against the same quarter last year, because many businesses are seasonal.
- Compare cash from operations with net profit over several years. Persistently lower cash with rising receivables is a red flag.
- Look at debt on the balance sheet and interest on the P&L together: can profits comfortably pay the interest?
- Strip out one-off gains (**exceptional items**) and **other income** to see the core business trend.
- Read the auditor's report and the notes before trusting any headline number.

## Core idea

### Where the statements live

| | India | US |
| --- | --- | --- |
| Accounting standards | **Ind AS** (converged with IFRS) for listed companies; format set by Schedule III of the Companies Act, 2013 | **US GAAP** |
| Quarterly | Results filed with NSE/BSE within 45 days of quarter end (SEBI LODR Reg. 33): P&L every quarter; balance sheet and cash flow every half-year | **Form 10-Q** (unaudited, reviewed), usually preceded by an earnings release on Form 8-K |
| Annual | Audited results within 60 days of year end; full **annual report** with directors' report, MD&A, financial statements and notes | **Form 10-K** (audited) with Business, Risk Factors, MD&A and financial statements |
| Where to find | Company's investor-relations page, NSE/BSE corporate filings | SEC **EDGAR**, company investor-relations page |

Indian companies report **standalone** (the parent company alone) and **consolidated** (parent plus subsidiaries) figures. Use consolidated for most analysis; standalone can hide losses or debt that sit in subsidiaries, and vice versa.

### 1. Income statement (P&L): performance over a period

| Line | Meaning |
| --- | --- |
| **Revenue (sales, revenue from operations)** | Money earned from selling goods or services |
| − **Cost of goods sold (COGS)** / cost of materials | Direct cost of what was sold |
| = **Gross profit** | Revenue − COGS |
| − **Operating expenses** | Employee costs, rent, marketing, other expenses |
| = **EBITDA** | Earnings before interest, tax, depreciation and amortisation: a rough measure of operating cash profit (not a statutory line in all reports) |
| − **Depreciation and amortisation (D&A)** | Spreading the cost of long-lived assets (machines, software) over their useful life; a non-cash expense |
| = **EBIT (operating profit)** | Profit from the business before financing and tax |
| − **Finance costs (interest)** | Cost of debt |
| + **Other income** | Interest on cash, one-off gains; check if it is recurring |
| = **PBT** | Profit before tax |
| − **Tax** | |
| = **Net profit (PAT, net income)** | Profit attributable to shareholders |
| ÷ shares outstanding = **EPS** | Earnings per share; **diluted EPS** includes options and convertibles |

**Exceptional items** (one-off gains or losses) are often shown separately; strip them out to see the underlying trend.

### 2. Balance sheet: a snapshot at one date

The fundamental identity: **Assets = Liabilities + Equity**.

| Assets (what it owns) | Liabilities and equity (how it is funded) |
| --- | --- |
| **Non-current assets**: property, plant and equipment (PP&E), intangibles, goodwill, long-term investments | **Equity**: share capital + **reserves and surplus** (mostly **retained earnings**, accumulated profits not paid out) |
| **Current assets** (turn into cash within a year): **inventory**, **trade receivables** (customers owe you), cash and equivalents | **Non-current liabilities**: long-term borrowings, lease liabilities |
| | **Current liabilities** (due within a year): **trade payables** (you owe suppliers), short-term borrowings, current portion of long-term debt |

- **Working capital** = current assets − current liabilities. Rising receivables and inventory tie up cash.
- **Net debt** = total borrowings − cash and equivalents.
- **Book value (net worth)** = total equity.

### 3. Cash flow statement: where the cash actually went

| Section | Includes | Healthy sign |
| --- | --- | --- |
| **Cash from operations (CFO)** | Net profit + non-cash expenses (D&A) ± changes in working capital | Positive, and roughly tracking net profit over several years |
| **Cash from investing (CFI)** | **Capex** (capital expenditure on PP&E), acquisitions, buying/selling investments | Usually negative for a growing company |
| **Cash from financing (CFF)** | Borrowing and repaying debt, issuing shares, dividends, buybacks | Depends; persistent borrowing to fund losses is a warning |

**Free cash flow (FCF)** = CFO − capex: the cash left for shareholders and lenders after maintaining and growing the asset base. It is not a statutory line; you compute it.

### How the three connect

```mermaid
flowchart LR
  IS["Income statement: net profit"] -->|"adds to"| RE["Balance sheet: retained earnings"]
  IS -->|"starting point"| CFO["Cash flow: operations"]
  DA["D and A (non-cash)"] -->|"added back"| CFO
  WC["Change in receivables, inventory, payables"] --> CFO
  CFO --> CASH["Balance sheet: cash"]
  CFI["Investing: capex"] --> CASH
  CFI -->|"increases"| PPE["Balance sheet: PP and E"]
  CFF["Financing: debt, dividends"] --> CASH
  CFF -->|"changes"| DEBT["Balance sheet: borrowings"]
```

- Net profit minus dividends flows into retained earnings.
- The cash flow statement explains the change in the balance sheet's cash between two dates.
- Capex shows up as cash out today and as depreciation in the P&L over future years.

### Accrual accounting: why profit is not cash

Under **accrual accounting**, revenue is recorded when it is earned, not when cash arrives, and expenses when they are incurred. A company can book a big sale on credit (profit up, receivables up, cash unchanged). If customers never pay, the profit was never real. This is why analysts compare **CFO with net profit** over several years.

## Example

### 1. Worked numbers: a hypothetical company

"Acme Pumps Ltd" (hypothetical), figures in ₹ crore for one year:

| Income statement | ₹ cr | Calculation |
| --- | --- | --- |
| Revenue | 1,000 | |
| COGS | (600) | |
| Operating expenses | (200) | |
| **EBITDA** | **200** | 1,000 − 600 − 200; margin 20% |
| Depreciation | (50) | |
| **EBIT** | **150** | 200 − 50; margin 15% |
| Interest | (20) | |
| **PBT** | **130** | 150 − 20 |
| Tax at 25% | (32.5) | 0.25 × 130 |
| **Net profit** | **97.5** | 130 − 32.5; margin 9.75% |

During the year receivables rose by 40, inventory by 30, and payables by 20. Capex was 120.

- CFO = 97.5 + 50 (add back depreciation) − 40 − 30 + 20 = **97.5**
- FCF = 97.5 − 120 = **−22.5**

So Acme is profitable, and its operating cash matches profit, but it spent more on new plant than it generated: negative free cash flow, funded by cash on hand or borrowing. That is fine if the new capacity earns good returns ([[valuation-ratios]] covers ROCE), and worrying if it continues for years with no growth.

If retained earnings were 400 at the start of the year and Acme paid 30 in dividends, closing retained earnings = 400 + 97.5 − 30 = **467.5**.

### 2. The same in Python

```python
import pandas as pd

# Hypothetical company "Acme Pumps Ltd", figures in Rs crore
income = pd.Series({
    "Revenue": 1000, "COGS": -600, "Operating expenses": -200,
    "Depreciation": -50, "Interest": -20, "Tax": -32.5,
})
ebitda = income["Revenue"] + income["COGS"] + income["Operating expenses"]
ebit = ebitda + income["Depreciation"]
pbt = ebit + income["Interest"]
net_income = pbt + income["Tax"]

# Working-capital changes over the year (increase in an asset uses cash)
d_receivables, d_inventory, d_payables = 40, 30, 20
cfo = net_income - income["Depreciation"] - d_receivables - d_inventory + d_payables
capex = 120
fcf = cfo - capex

print(f"EBITDA       {ebitda:7.1f}  margin {ebitda/income['Revenue']:.1%}")
print(f"EBIT         {ebit:7.1f}  margin {ebit/income['Revenue']:.1%}")
print(f"PBT          {pbt:7.1f}")
print(f"Net income   {net_income:7.1f}  margin {net_income/income['Revenue']:.1%}")
print(f"CFO          {cfo:7.1f}  (CFO / net income = {cfo/net_income:.2f})")
print(f"FCF          {fcf:7.1f}")

retained_open, dividends = 400, 30
print(f"Retained earnings: {retained_open} + {net_income} - {dividends} = {retained_open + net_income - dividends}")
```

Expected output:

```text
EBITDA         200.0  margin 20.0%
EBIT           150.0  margin 15.0%
PBT            130.0
Net income      97.5  margin 9.8%
CFO             97.5  (CFO / net income = 1.00)
FCF            -22.5
Retained earnings: 400 + 97.5 - 30 = 467.5
```

`income["Depreciation"]` is stored as −50, so subtracting it adds 50 back, which is exactly what the cash flow statement does.

### 3. A 15-minute reading routine for a quarterly result

1. Revenue growth versus the same quarter last year (**YoY**), not just versus last quarter, because many businesses are seasonal.
2. EBITDA and net margins: expanding or shrinking?
3. Exceptional items and other income: is profit growth from the core business?
4. Every half-year: receivables and inventory growing faster than sales? Debt rising?
5. CFO versus net profit over the last few years.
6. Management commentary and guidance ([[fundamental-analysis]]).
7. Auditor's report: any **qualified opinion** or emphasis of matter?

## Pitfalls

- **Looking only at net profit.** One-off gains, lower tax or other income can flatter it. Look at revenue, operating profit and cash flow.
- **Profit without cash.** CFO persistently far below net profit, with rising receivables, can signal aggressive revenue recognition.
- **Ignoring the notes.** Contingent liabilities, related-party transactions, pledged promoter shares (India), off-balance-sheet commitments and accounting policy changes live in the notes.
- **Standalone versus consolidated confusion.** Comparing one company's standalone with another's consolidated figures gives misleading ratios.
- **Comparing across seasons.** Retail, autos and agriculture are seasonal; compare a quarter with the same quarter last year.
- **Treating EBITDA as cash.** It ignores capex, working capital, interest and tax. Capital-heavy businesses can have big EBITDA and no free cash flow.
- **Ignoring auditor changes and qualifications.** A sudden auditor resignation is a serious red flag.

> **Note:** You do not need to be an accountant to trade, but you should be able to answer three questions about any company you hold through a results date: is it growing, is it turning profit into cash, and can it pay its debts?

## Revision questions

<details>
<summary>What does each of the three financial statements show?</summary>

The income statement shows revenue, expenses and profit over a period. The balance sheet shows assets, liabilities and equity at a single point in time. The cash flow statement shows actual cash inflows and outflows over a period, split into operating, investing and financing activities.

</details>

<details>
<summary>Why can a profitable company run out of cash?</summary>

Accrual accounting records sales when earned, not when paid. If receivables and inventory grow fast, or capex is heavy, cash can be consumed even while the P&L shows profit. Debt repayments also use cash without affecting profit.

</details>

<details>
<summary>How is free cash flow calculated, and why do analysts care about it?</summary>

FCF = cash from operations − capital expenditure. It is the cash available to pay dividends, buy back shares, repay debt or make acquisitions, so it is harder to manipulate than accounting profit and directly supports valuation.

</details>

<details>
<summary>Net profit is ₹80 crore, depreciation ₹30 crore, receivables rose ₹25 crore, inventory fell ₹5 crore and payables rose ₹10 crore. What is CFO (simplified)?</summary>

CFO = 80 + 30 − 25 + 5 + 10 = ₹100 crore. A fall in inventory releases cash, and a rise in payables means you have not yet paid suppliers, so both add to cash.

</details>

<details>
<summary>How does net profit connect to the balance sheet?</summary>

Net profit minus dividends is added to retained earnings (reserves and surplus) in shareholders' equity. Net profit is also the starting point of the operating section of the cash flow statement, which explains the change in the balance sheet's cash.

</details>

<details>
<summary>Should you analyse standalone or consolidated figures of an Indian company, and why?</summary>

Usually consolidated, because it includes subsidiaries, giving the full picture of the group's revenue, profit and debt. Standalone figures can hide losses or borrowings that sit in subsidiaries.

</details>

## Related

- [[fundamental-analysis]]
- [[valuation-ratios]]
- [[macro-and-news-events]]
- [[stocks-and-equities]]
- [[data-science/pandas-dataframes]]
