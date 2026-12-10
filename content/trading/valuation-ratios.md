---
title: "Valuation ratios"
summary: "The ratios used to judge whether a stock is cheap or expensive and whether the business is good: P/E, PEG, P/B, EV/EBITDA, ROE, ROCE, debt/equity, margins and FCF yield, with formulas, a worked two-company comparison and Python."
parent: fundamental-analysis
order: 20
level: intermediate
tags: [trading, fundamental-analysis, valuation, ratios]
updated: 2026-12-09
sources:
  - https://www.investopedia.com/terms/p/price-earningsratio.asp
  - https://www.investopedia.com/terms/p/pegratio.asp
  - https://www.investopedia.com/terms/e/ev-ebitda.asp
  - https://www.investopedia.com/terms/r/roce.asp
  - https://cfainstitute.org/insights/professional-learning/refresher-readings/2026/market-based-valuation-price-enterprise-value-multiples
---

## TL;DR

**Valuation ratios** compare a company's price with what you get for it (earnings, book value, cash flow). **Quality ratios** show how well the business uses its capital and how risky its finances are. **P/E**, **PEG**, **P/B**, **EV/EBITDA** and **FCF yield** answer "how expensive is it?"; **ROE**, **ROCE**, **margins** and **debt/equity** answer "how good and how safe is it?". No single ratio means anything alone: compare with the company's own history and with close peers, and remember a low ratio can be cheap for a good reason.

## Explained simply

### The problem, before any jargon

A share price on its own tells you almost nothing. A stock at ₹390 is not "more expensive" than one at ₹120: the first company might earn far more per share, own more, or owe less. To decide whether a price is high or low, you have to compare it with what you get for it. And even a cheap price is a bad deal if the business is weak or drowning in debt.

**Valuation ratios** turn the price into "how many years of profit (or how much of the company's net worth, or how much cash) am I paying for?". **Quality and safety ratios** ask how well the business turns money into profit and how much it has borrowed. Each ratio is one simple division. The skill is knowing which question each one answers and what can make it misleading.

### The picture to keep in your head

Imagine buying a flat to rent out.

- The flat costs ₹50 lakh (1 lakh is 100,000) and, after all running costs, brings in ₹2.5 lakh of rent a year. Price divided by yearly profit is 50 ÷ 2.5 = 20: twenty years of rent to earn back the price. For a company that is the **P/E ratio** (price-to-earnings): share price divided by **EPS** (earnings per share, the year's net profit divided by the number of shares).
- Twenty years sounds long if rents in the area are flat, and reasonable if they grow 15% a year. Dividing P/E by the expected yearly growth in earnings (as a percentage) gives the **PEG ratio**. Around 1 is often called "fair", though the growth figure is only a forecast.
- The builder's paperwork values the flat at ₹40 lakh. Price compared with that accounting value is **P/B** (price-to-book). For a company, **book value** is its **shareholders' equity**: assets minus liabilities in the accounts.
- The flat comes with a ₹10 lakh loan you must take over, and ₹1 lakh sitting in its maintenance account. The true cost of the whole thing is 50 + 10 − 1 = ₹59 lakh. For a company that is **enterprise value (EV)**: the value of all its shares (**market capitalisation**, price × shares) plus its debt minus its cash. EV is usually compared with **EBITDA** (earnings before interest, tax, depreciation and amortisation: operating profit before the costs of debt and the wear of assets), giving **EV/EBITDA**.
- How much profit the flat produces for the money tied up in it is a return ratio. **ROE** (return on equity) is net profit ÷ shareholders' equity. **ROCE** (return on capital employed) is operating profit before interest and tax (**EBIT**) ÷ (equity + long-term debt), so borrowing cannot flatter it.
- How much of the flat the bank paid for is **debt/equity (D/E)**: borrowings ÷ shareholders' equity.
- How much cash actually lands in your account after repairs and upgrades, as a share of the price, is the **FCF yield**. **Free cash flow (FCF)** is cash from operations (**CFO**) minus spending on new equipment and buildings (**capex**).

The analogy breaks in one way: a flat's rent is fairly steady, while a company's profit can swing a lot from year to year, which is why one year's ratio can mislead.

### Step by step: one company by hand

Acme Pumps is a hypothetical Indian company. Figures are in ₹ crore (1 crore is 10 million) except per-share numbers: share price ₹390, 5 crore shares, net profit 97.5, shareholders' equity 650, debt 200, cash 50, EBITDA 200, EBIT 150, cash from operations 97.5, capex 120, expected EPS growth 15% a year.

1. **Market cap** = 390 × 5 = ₹1,950 crore. That is what the market says all the shares are worth.
2. **EPS** = 97.5 ÷ 5 = ₹19.50 per share.
3. **P/E** = 390 ÷ 19.50 = **20**. You pay 20 rupees for each rupee of yearly profit.
4. **PEG** = 20 ÷ 15 = **1.33**. A bit above the "around 1" rule of thumb.
5. **P/B** = 1,950 ÷ 650 = **3.0**. The market values the company at three times its accounting net worth.
6. **EV** = 1,950 + 200 − 50 = ₹2,100 crore. **EV/EBITDA** = 2,100 ÷ 200 = **10.5**.
7. **ROE** = 97.5 ÷ 650 = **15%**. **ROCE** = 150 ÷ (650 + 200) = **17.6%**.
8. **D/E** = 200 ÷ 650 = **0.31**. Modest borrowing.
9. **FCF** = 97.5 − 120 = −22.5, so **FCF yield** = −22.5 ÷ 1,950 = **−1.2%**. Acme spent more on new capacity than its operations brought in this year.

| Question | Ratio | Acme |
| --- | --- | --- |
| How expensive? | P/E, PEG, P/B, EV/EBITDA | 20, 1.33, 3.0, 10.5 |
| How good? | ROE, ROCE | 15%, 17.6% |
| How safe? | D/E | 0.31 |
| How much cash now? | FCF yield | −1.2% |

Reading it together: a good, lightly indebted business, priced at a moderate premium, investing heavily right now. Whether that is attractive depends on whether the new investment earns returns like the current 17.6% ROCE.

### Why one ratio is never enough

- **Price ratios need a comparison.** A P/E of 20 means nothing alone. Compare it with the company's own range over 5 to 10 years and with close competitors in the same industry and country.
- **Debt changes the picture.** Two companies with the same P/E can have very different EVs if one has borrowed heavily. That is why EV-based ratios exist, and why EV goes with pre-interest profit (EBITDA, EBIT) while market cap goes with after-interest profit (net profit).
- **Low can be low for a reason.** A cyclical company (metals, autos) often shows its lowest P/E at the peak of the cycle, just before profits fall. A shrinking business deserves a low multiple.
- **Some sectors use different yardsticks.** Banks are judged on P/B with ROE and loan quality, not EV/EBITDA, because borrowed money is their raw material.

### How you will use this

- Screening: filter a list of stocks by P/E, ROE and D/E to find candidates worth reading about.
- Comparing two companies in the same industry: line up the same ratios side by side, as above, and ask what explains each difference.
- Reading results: a change in expected EPS moves the price even if the P/E stays the same (at a P/E of 20, a ₹1 cut in EPS is ₹20 off the price).
- Spotting risk: high ROE with high D/E suggests the returns come from borrowing rather than a better business.

## Core idea

### Two families of ratios

```mermaid
flowchart TD
  Q["What do you want to know?"] --> A["Is the price high or low?"]
  Q --> B["Is the business good?"]
  Q --> C["Is it financially safe?"]
  A --> A1["P/E, PEG, P/B"]
  A --> A2["EV/EBITDA, FCF yield"]
  B --> B1["ROE, ROCE"]
  B --> B2["Gross, EBITDA, net margins"]
  C --> C1["Debt/equity, net debt/EBITDA"]
  C --> C2["Interest coverage"]
```

All inputs come from the [[financial-statements]] plus the share price.

### Price (equity) multiples

| Ratio | Formula | What it tells you | Watch out |
| --- | --- | --- | --- |
| **P/E** (price-to-earnings) | Share price ÷ EPS, or market cap ÷ net profit | How many rupees/dollars you pay for one unit of annual profit | Meaningless when earnings are negative or depressed; distorted by one-offs |
| **Earnings yield** | EPS ÷ price (= 1 ÷ P/E) | Profit per unit of price, comparable to bond yields | Same as above |
| **PEG** | P/E ÷ expected annual EPS growth (in %) | P/E adjusted for growth; around 1 is often cited as "fair" | Growth is a forecast, often wrong; the rule of thumb is crude |
| **P/B** (price-to-book) | Price ÷ book value per share (equity ÷ shares) | Price versus accounting net worth | Useful for banks and asset-heavy firms; weak for asset-light businesses whose value is brands and people |

- **Trailing P/E** uses the last 12 months' (**TTM**) actual EPS; **forward P/E** uses analysts' estimates for the next 12 months or next year.
- **Market capitalisation (market cap)** = share price × shares outstanding.

### Enterprise value multiples

**Enterprise value (EV)** = market cap + total debt − cash and equivalents (plus, more precisely, minority interest and preference capital). It is the price of the whole business, as if you bought all the shares and took on its net debt.

| Ratio | Formula | Why use it |
| --- | --- | --- |
| **EV/EBITDA** | EV ÷ EBITDA | Compares companies with different debt levels and depreciation policies |
| **EV/Sales** | EV ÷ revenue | For companies with little or no profit yet |

Match numerator and denominator: EV (owned by debt and equity holders) goes with pre-interest measures (EBITDA, EBIT, sales); market cap (equity holders only) goes with after-interest measures (net profit, book equity).

### Quality and safety ratios

| Ratio | Formula | Rough meaning |
| --- | --- | --- |
| **ROE** (return on equity) | Net profit ÷ shareholders' equity (ideally average of opening and closing) | Profit generated on shareholders' money |
| **ROCE** (return on capital employed) | EBIT ÷ capital employed, where capital employed = total assets − current liabilities (≈ equity + long-term debt) | Profit generated on all long-term capital, before interest and tax; harder to inflate with debt than ROE |
| **Gross / EBITDA / net margin** | Gross profit, EBITDA or net profit ÷ revenue | Pricing power and cost control |
| **Debt/equity (D/E)** | Total borrowings ÷ shareholders' equity | Financial leverage |
| **Net debt/EBITDA** | (Debt − cash) ÷ EBITDA | Years of operating profit needed to repay net debt |
| **Interest coverage** | EBIT ÷ interest expense | How comfortably profits cover interest |
| **FCF yield** | Free cash flow ÷ market cap (or FCF per share ÷ price) | Cash return on the price you pay; FCF = CFO − capex |

**DuPont decomposition** shows where ROE comes from: ROE = net margin × asset turnover (revenue ÷ assets) × equity multiplier (assets ÷ equity). A high ROE driven by the equity multiplier means debt, not business quality.

### Context rules

- **Compare like with like**: same industry, similar growth, same accounting basis (consolidated vs consolidated, TTM vs TTM).
- **Compare with history**: a company's P/E versus its own 5 to 10-year range.
- **Sector conventions**: banks and NBFCs are valued on P/B with ROE, asset quality (gross and net **NPA**, non-performing assets) and net interest margin, not EV/EBITDA, because debt is their raw material. Cyclicals (metals, autos) often look cheapest on P/E at the peak of the cycle, when earnings are highest.
- **Market level**: P/E ranges differ by country and era; Indian large caps have often traded at higher P/Es than many other emerging markets. Do not import thresholds from one market to another.

## Example

### 1. Worked numbers for one company

Acme Pumps (hypothetical, from [[financial-statements]]), ₹ crore except per-share figures:

- Price ₹390, shares 5 crore, net profit 97.5, book equity 650, debt 200, cash 50, revenue 1,000, EBITDA 200, EBIT 150, CFO 97.5, capex 120, expected EPS growth 15%.

| Ratio | Calculation | Result |
| --- | --- | --- |
| Market cap | 390 × 5 | ₹1,950 cr |
| EPS | 97.5 ÷ 5 | ₹19.50 |
| P/E | 390 ÷ 19.50 | **20.0** |
| PEG | 20 ÷ 15 | **1.33** |
| P/B | 1,950 ÷ 650 | **3.0** |
| EV | 1,950 + 200 − 50 | ₹2,100 cr |
| EV/EBITDA | 2,100 ÷ 200 | **10.5** |
| ROE | 97.5 ÷ 650 | **15.0%** |
| ROCE (simplified) | 150 ÷ (650 + 200) | **17.6%** |
| D/E | 200 ÷ 650 | **0.31** |
| FCF yield | (97.5 − 120) ÷ 1,950 | **−1.2%** |

### 2. Comparing two companies in Python

```python
import pandas as pd

# Two hypothetical companies, Rs crore except per-share values
d = pd.DataFrame({
    "price":        [390,  120],     # Rs per share
    "shares_cr":    [5,    20],      # crore shares
    "net_income":   [97.5, 160],
    "eps_growth":   [0.15, 0.08],    # expected annual EPS growth (an estimate!)
    "book_equity":  [650,  1600],
    "debt":         [200,  1400],
    "cash":         [50,   100],
    "revenue":      [1000, 2400],
    "ebitda":       [200,  520],
    "ebit":         [150,  400],
    "cfo":          [97.5, 380],
    "capex":        [120,  150],
}, index=["Acme", "Beta"])

r = pd.DataFrame(index=d.index)
mcap = d.price * d.shares_cr
ev = mcap + d.debt - d.cash
eps = d.net_income / d.shares_cr
r["mcap"] = mcap
r["EV"] = ev
r["EPS"] = eps
r["P/E"] = d.price / eps
r["PEG"] = r["P/E"] / (d.eps_growth * 100)
r["P/B"] = mcap / d.book_equity
r["EV/EBITDA"] = ev / d.ebitda
r["ROE %"] = 100 * d.net_income / d.book_equity
r["ROCE %"] = 100 * d.ebit / (d.book_equity + d.debt)
r["D/E"] = d.debt / d.book_equity
r["EBITDA m %"] = 100 * d.ebitda / d.revenue
r["Net m %"] = 100 * d.net_income / d.revenue
r["FCF yield %"] = 100 * (d.cfo - d.capex) / mcap
print(r.round(2).T.to_string())
```

Expected output:

```text
                Acme     Beta
mcap         1950.00  2400.00
EV           2100.00  3700.00
EPS            19.50     8.00
P/E            20.00    15.00
PEG             1.33     1.88
P/B             3.00     1.50
EV/EBITDA      10.50     7.12
ROE %          15.00    10.00
ROCE %         17.65    13.33
D/E             0.31     0.88
EBITDA m %     20.00    21.67
Net m %         9.75     6.67
FCF yield %    -1.15     9.58
```

How to read it:

- **On price alone, Beta looks cheaper**: lower P/E (15 vs 20), P/B (1.5 vs 3.0) and EV/EBITDA (7.1 vs 10.5), and a strong 9.6% FCF yield.
- **On growth-adjusted price, Acme looks cheaper**: PEG 1.33 vs 1.88, because Acme is expected to grow EPS at 15% versus 8%.
- **On quality, Acme is better**: higher ROE and ROCE with much less debt (D/E 0.31 vs 0.88).
- **On cash, Beta is better today**: Acme is investing heavily (negative FCF), which only pays off if the new capacity earns its 17.6% ROCE or more.
- Note how Beta's debt makes its EV (3,700) much larger than its market cap (2,400). On P/E it looks 25% cheaper than Acme; on EV/EBITDA, about 32% cheaper. The gap between those two views comes from capital structure.

Neither is "the buy". The ratios frame the questions: will Acme's growth materialise? Is Beta's debt a risk if rates rise ([[macro-and-news-events]])?

### 3. A US-style quick check

A hypothetical US company trades at $150 with TTM EPS of $6.00 and consensus next-year EPS of $7.50.

- Trailing P/E = 150 ÷ 6.00 = **25.0**
- Forward P/E = 150 ÷ 7.50 = **20.0**
- Implied EPS growth = 7.50 ÷ 6.00 − 1 = **25%**, so PEG on trailing P/E = 25 ÷ 25 = **1.0**
- Earnings yield (trailing) = 6 ÷ 150 = **4.0%**

If the next quarter's results lead analysts to cut next-year EPS to $6.60, then at an unchanged forward P/E of 20 the price would be 20 × 6.60 = **$132**, a 12% fall. This is how estimate revisions move prices in earnings season ([[fundamental-analysis]]).

## Pitfalls

- **The value trap.** A low P/E can mean the market expects earnings to fall (cyclical peak, disruption, governance concerns). Ask why it is cheap.
- **Mixing trailing and forward numbers**, or standalone and consolidated, across companies.
- **Mismatched numerator and denominator.** Market cap with EBITDA, or EV with net profit, gives nonsense.
- **Applying EV/EBITDA to banks.** Use P/B, ROE and asset-quality metrics for lenders.
- **ROE inflated by debt or buybacks.** Check D/E and ROCE alongside ROE; a tiny or negative equity base makes ROE meaningless.
- **One-offs in earnings.** Exceptional gains shrink P/E artificially; use adjusted or normalised EPS.
- **Precision illusion.** Ratios depend on accounting choices and forecasts. A P/E of 18.7 versus 19.3 is noise.
- **Using ratios for timing.** Expensive stocks can get more expensive for years and cheap ones cheaper. Traders still need price action and risk rules ([[risk-management]]).

> **Note:** Ratios are a screening and comparison tool, not a verdict. The useful output is a short list of questions to investigate, not a "cheap" or "expensive" label.

## Revision questions

<details>
<summary>What is enterprise value and why is EV/EBITDA used alongside P/E?</summary>

EV = market cap + debt − cash: the value of the whole business to both shareholders and lenders. EV/EBITDA compares companies regardless of how much debt they carry or how they depreciate assets, whereas P/E only reflects equity and is affected by interest and tax.

</details>

<details>
<summary>A stock trades at ₹600 with EPS of ₹30 and expected EPS growth of 12%. What are its P/E and PEG?</summary>

P/E = 600 ÷ 30 = 20. PEG = 20 ÷ 12 ≈ 1.67.

</details>

<details>
<summary>Why might ROCE be a better quality measure than ROE?</summary>

ROE can be boosted by adding debt, because debt shrinks equity relative to profit. ROCE uses EBIT over all long-term capital (equity plus debt), so it measures the business's operating returns regardless of how it is financed.

</details>

<details>
<summary>Why are banks usually valued on P/B rather than EV/EBITDA?</summary>

For banks, debt (deposits and borrowings) is raw material rather than financing, so EV and EBITDA are not meaningful. Their assets are mostly loans marked near book value, so P/B combined with ROE and asset quality (NPAs) is more informative.

</details>

<details>
<summary>What is a value trap?</summary>

A stock that looks cheap on ratios like P/E or P/B but stays cheap or falls further, because its earnings or assets are about to deteriorate (cyclical peak, structural decline, governance problems). The low ratio reflected real risk, not mispricing.

</details>

<details>
<summary>A company has FCF of ₹120 crore and a market cap of ₹2,000 crore. What is its FCF yield, and what does it mean?</summary>

120 ÷ 2,000 = 6%. For every ₹100 of market value, the business generated ₹6 of free cash in the year that could fund dividends, buybacks, debt repayment or growth.

</details>

## Related

- [[financial-statements]]
- [[fundamental-analysis]]
- [[macro-and-news-events]]
- [[position-trading]]
- [[stocks-and-equities]]
