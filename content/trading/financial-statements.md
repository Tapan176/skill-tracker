---
title: "Financial statements"
summary: "How to read the income statement, balance sheet and cash flow statement, how the three connect, which line items matter most, and where to find them in Indian annual and quarterly reports and US 10-K and 10-Q filings."
parent: fundamental-analysis
order: 10
level: beginner
tags: [trading, fundamental-analysis, accounting]
updated: 2026-12-08
sources:
  - https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements
  - https://www.investor.gov/introduction-investing/investing-basics/glossary/how-do-i-look-companys-financial-statements
  - https://www.sec.gov/answers/form10k.htm
  - https://pages.stern.nyu.edu/adamodar/New%5FHome%5FPage/AccPrimer/accstate.htm
  - https://www.nseindia.com/static/companies-listing/compliance-information-compliance-calendar-main-board
---

## TL;DR

Companies report three core statements. The **income statement** (profit and loss, P&L) shows revenue, costs and profit over a period. The **balance sheet** shows what the company owns (**assets**), owes (**liabilities**) and what belongs to shareholders (**equity**) at one point in time. The **cash flow statement** shows the actual cash that came in and went out, split into operating, investing and financing. Profit is an opinion shaped by accounting rules; cash is a fact. Check that profits turn into cash, that debt is manageable, and read the notes.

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

## Explained simply

Think of a family running a small shop.

- The **income statement** is the shop's diary for the year: "We sold ₹10 lakh of goods, paid ₹6 lakh for stock, ₹2 lakh in wages and rent, ₹50,000 wear-and-tear on the fridge, and ₹20,000 interest on the loan; that left about ₹1 lakh profit after tax."
- The **balance sheet** is a photo on 31 March: "We own the shop fittings, ₹30,000 of stock on shelves, ₹40,000 that customers still owe us, and ₹20,000 cash. We owe the bank ₹2 lakh and suppliers ₹25,000. Whatever is left belongs to the family."
- The **cash flow statement** is the bank passbook: what physically came in and went out. You can have a profitable year on paper and still run out of cash if customers pay late and you bought a new fridge.

**Depreciation** is like saying "the ₹2.5 lakh fridge will last five years, so count ₹50,000 of its cost each year" rather than all at once.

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
