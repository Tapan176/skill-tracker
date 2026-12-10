---
title: "Business literacy for engineers"
summary: "How companies make money: revenue models, unit economics (CAC, LTV, margins), what engineering costs, prioritising by impact (RICE, ICE, cost of delay) and reading a basic P&L, with worked numbers."
parent: null
order: 80
level: intermediate
tags: [career, business, product]
updated: 2026-12-09
sources:
  - https://www.investopedia.com/terms/i/income-statement.asp
  - https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/
  - https://a16z.com/16-startup-metrics/
  - https://www.sec.gov/files/reada10k.pdf
  - https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm
---

## TL;DR

A company stays alive by earning more money than it spends. Engineers who can say how their work changes **revenue**, **cost** or **risk** get funded, promoted and trusted with scope, and are harder to replace with automation, because deciding what is worth building is a business judgement, not a coding task. Learn the revenue models, a handful of unit-economics ratios, the true cost of an engineer, one prioritisation method and how to read a simple profit and loss statement.

## Explained simply

### The problem, before any jargon

Every company has the same basic survival rule: more money has to come in than goes out, at least eventually. Engineers sit right in the middle of that, because almost everything they build either brings money in, saves money, or reduces the chance of an expensive disaster. Yet many engineers describe their work only in technical terms: "I refactored the payment service", "I cut p99 latency by 200 ms". The people who decide budgets, headcount and promotions hear that and cannot tell whether it mattered.

The result is predictable. Good projects lose to louder ones, engineers are surprised when "their" feature is cancelled, and the team ends up working on whatever the last meeting decided. **Business literacy** is simply the ability to ask and answer: who pays us, for what, how much does it cost us to deliver, and how does this piece of work change any of that?

### The picture to keep in your head

Think of a **lemonade stand**, and keep the same stand through every term.

- **Revenue**: cups sold times the price. This is the "top line".
- **COGS** (cost of goods sold, also called cost of revenue): the lemons, sugar and cups that go into each sale. For software: cloud hosting, payment fees, support, and, for AI products, the model tokens used on each request.
- **Gross profit** is revenue minus COGS, and **gross margin** is that as a share of revenue. If a cup sells for 1.00 and its ingredients cost 0.25, gross margin is 75%.
- **Operating expenses** (**opex**): costs that do not scale with each cup, such as rent for the stand and your helper's wages. In a software company, engineering salaries live here (usually under **R&D**).
- **Net income**: what is left after everything, including taxes.
- **CAC** (customer acquisition cost): what you spend on flyers and signs, divided by the new customers they bring.
- **Churn**: the share of regular customers who stop coming each month.
- **LTV** (lifetime value): the gross profit one customer brings over all the time they keep buying.

If a 2-dollar flyer brings a customer who buys 3 cups over their life at 1 dollar profit each, you made a good deal. If each customer buys once and never returns, every new customer loses money, however good the lemonade is. Engineers decide how fast the stand serves, how rarely it runs out of cups, and whether to buy a bigger machine: all of these move the numbers above.

### Step by step: should the team fix onboarding or build a new feature?

You work on a subscription (SaaS) product. A product manager asks whether the team's next quarter should go to a new reporting feature or to fixing a confusing onboarding flow that makes new customers give up. You pull these figures from the finance dashboard:

- **ARPU** (average revenue per user): 50 per month
- Gross margin: 80%
- Monthly churn: 3%
- CAC: 600

1. **How long does an average customer stay?** If 3% leave each month, the average lifetime is 1 / 0.03, about 33.3 months.
2. **What is a customer worth?** LTV = 50 x 0.80 x 33.3, about 1,333.
3. **Is that healthy?** LTV / CAC = 1,333 / 600, about 2.2. A common rule of thumb is about 3 or more, so the business is spending a lot to win customers who do not stay long enough.
4. **How long to earn back the acquisition cost?** CAC / (ARPU x margin) = 600 / 40 = 15 months. A common rule of thumb is under 12 to 18 months, so this is borderline.
5. **What if onboarding fixes cut churn to 2%?** Lifetime becomes 50 months, LTV becomes 50 x 0.80 x 50 = 2,000, and LTV / CAC becomes 3.3. Every future customer is now worth 667 more.
6. **What does the work cost?** Use the **fully loaded cost** of engineers, not just salary: salary plus bonus, equity, benefits, payroll taxes, equipment and overhead, commonly about 1.3 to 1.5 times salary. At an illustrative 15,000 per engineer-month, 3 engineers for 3 months cost 135,000.
7. **Make the case in business words:** "Onboarding fixes cost about 135,000 of engineering time. If churn drops from 3% to 2%, each new customer's lifetime value rises from about 1,333 to 2,000 and we cross the 3x LTV:CAC line. The reporting feature has no evidence yet that it changes churn or price."

The product manager may still choose the feature, for reasons you did not know (a big customer asked for it). That is fine. You have turned an opinion contest into a discussion about numbers, and you will now hear those reasons.

### Ranking several ideas at once

When there are ten candidate projects, teams use simple scoring formulas. The most common is **RICE**: Reach (how many users it touches) times Impact times Confidence, divided by Effort. With the topic's numbers, "Faster checkout" (reach 8,000, impact 2, confidence 0.8, effort 3) scores about 4,267, while "SSO for teams" (reach 300, impact 3, confidence 0.7, effort 4) scores about 158. But if five enterprise deals are blocked waiting for SSO, the score misses the real value. Treat scores as a conversation starter, not a verdict. Security, reliability and debt rarely score well, so many teams reserve a fixed share of capacity (for example 20%) for them.

### The money statement you will see most

A **P&L** (profit and loss statement, or income statement) lists revenue and costs over a period, top to bottom: revenue, minus COGS, gives gross profit; minus R&D, sales and marketing, and general and administrative costs, gives operating income; minus interest and taxes, gives net income. As an engineer, watch two lines: gross margin (are delivery costs such as cloud or AI tokens growing faster than revenue?) and R&D (your team's salaries show up here). Remember that profit is not cash: a profitable company can still run short of cash if customers pay late.

### How you will use this

- Ask, early in any project: who pays, for what, how often, and how much?
- Translate wins into levers: faster pages into conversion, fewer incidents into churn and support cost, cloud savings into gross margin, security work into deals unblocked.
- Price your own proposals with fully loaded cost and ongoing run and maintenance costs, not just the build.
- In build-versus-buy debates, compare total cost over several years, not the first invoice.
- Quote a baseline with every improvement: "20% of what, measured how, over which period".
- Read the "Management's Discussion" section of a public company's annual report (10-K) to learn how a business describes its own model.

## Core idea

### How companies make money

A **business model** is how a company creates, delivers and captures value. Common models in software:

| Model | How money comes in | Example shape | Engineering implication |
| --- | --- | --- | --- |
| **Subscription (SaaS)** | Recurring fee per seat or plan | Monthly per-user plan | Retention, uptime and onboarding drive revenue |
| **Usage-based** | Pay per API call, GB or token | Cloud, API platforms | Metering accuracy and cost control are core |
| **Marketplace** | Commission on transactions between buyers and sellers | Ride, food, freelance platforms | Liquidity, trust, fraud systems |
| **Advertising** | Advertisers pay for audience attention | Social and search | Scale, ranking, data pipelines |
| **Transaction / payments** | Fee per payment or a spread | Payment processors, banks | Correctness, compliance, reliability |
| **E-commerce / retail** | Margin on goods sold | Online stores | Inventory, logistics, conversion |
| **Licensing / enterprise sales** | Large contracts, often annual | Enterprise software | Security, integrations, custom work |
| **Freemium** | Free tier converts a fraction to paid | Developer tools | Self-serve funnel and cost of free users |
| **Open core / services** | Free core, paid support or hosted version | Many infra tools | Community plus an operational moat |

Most real companies mix several. Ask on day one: **who pays, for what, how often, and how much?**

### Revenue and the vocabulary

- **Revenue** (top line): money earned from customers.
- **COGS** (cost of goods sold) or **cost of revenue**: costs to deliver the product (cloud hosting, payment fees, support).
- **Gross profit** = revenue minus COGS; **gross margin** = gross profit divided by revenue. Software often targets high gross margins, but AI products can have much lower margins because inference costs scale with usage.
- **Operating expenses (opex)**: salaries (engineering, sales, marketing), rent, tools.
- **Net income** (profit): what remains after all costs and taxes.
- **ARR / MRR**: annual or monthly recurring revenue, the key figure for subscription businesses.
- **Burn rate**: how much cash a company spends per month beyond its income; **runway** = cash divided by net burn.

### Unit economics

**Unit economics** asks whether you make money on one customer (or one order).

- **CAC** (customer acquisition cost) = sales and marketing spend divided by new customers.
- **ARPU** (average revenue per user) per month or year.
- **Churn**: share of customers (or revenue) lost per period.
- **LTV** (lifetime value) of a customer is approximately ARPU x gross margin divided by churn rate.
- Healthy rule of thumb: **LTV : CAC** of about 3 or more, and **CAC payback** under roughly 12 to 18 months. These are rules of thumb, not laws, and differ by market.
- **Contribution margin**: revenue per unit minus the variable costs per unit.
- **Net revenue retention (NRR)**: revenue today from last year's customers divided by their revenue last year; above 100% means existing customers grow even without new ones.

```mermaid
flowchart LR
  A["Marketing and sales spend"] --> B["New customers (CAC)"]
  B --> C["Revenue per customer"]
  C --> D["Gross margin"]
  D --> E["Lifetime value (LTV)"]
  C --> F["Churn: customers leave"]
  F --> E
  E --> G{"LTV greater than 3 x CAC?"}
```

### What engineering costs

An engineer is not "salary only". The **fully loaded cost** includes salary, bonus, equity, benefits, payroll taxes, equipment, software licences, office or remote costs, recruiting and management overhead. A common planning multiplier is about 1.3 to 1.5 times salary, and for large companies with equity it can be higher. A team of 6 on a 6-month project is therefore a visible number, often hundreds of thousands of dollars.

Other engineering costs that stay after launch:

- **Run costs**: cloud, third-party APIs, LLM tokens, observability.
- **Maintenance**: a common rule of thumb is that a large part of the lifetime cost of software is after launch. Treat each new service as a permanent commitment.
- **Opportunity cost**: the next-best thing the team could have built.
- **Cost of delay**: the revenue or risk reduction lost for each week a feature is late.

So "should we build or buy?" is a business question: compare the build cost plus maintenance with licence fees, risk and time to market. AI coding tools reduce some build cost but not the cost of operating, securing and changing the result; see [[ai-leverage-skill]].

### Prioritisation by impact

Engineers are constantly asked to choose between ten good ideas. Common frameworks:

| Framework | Formula | Best for | Weakness |
| --- | --- | --- | --- |
| **RICE** | (Reach x Impact x Confidence) / Effort | Product backlogs with data | Scores look more precise than the guesses behind them |
| **ICE** | (Impact x Confidence x Ease) | Fast growth experiments | Subjective |
| **MoSCoW** | Must / Should / Could / Won't | Fixed-scope releases | Ignores effort ratios |
| **Value vs effort grid** | 2x2 plot | Quick workshops | Coarse |
| **Cost of delay / WSJF** | Cost of delay divided by job size | Competing time-sensitive items | Needs estimates of delay cost |
| **Kano model** | Basic, performance, delight needs | Understanding customer expectations | Needs research |

```mermaid
quadrantChart
  title Value vs effort
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  quadrant-1 Plan carefully
  quadrant-2 Do first
  quadrant-3 Skip
  quadrant-4 Reconsider
  Feature A: [0.2, 0.8]
  Feature B: [0.8, 0.8]
  Feature C: [0.2, 0.2]
  Feature D: [0.8, 0.2]
```

Add **risk** to every list: security, compliance, reliability and technical debt rarely score well in RICE, so name them explicitly and allocate a share of capacity (for example 20%) to them.

### Reading a basic P&L

A **profit and loss statement** (P&L, or income statement) shows revenue and costs over a period.

```text
Revenue                         10,000,000
- Cost of revenue (COGS)         2,500,000
= Gross profit                   7,500,000   (gross margin 75%)
- R&D (engineering, product)     3,000,000
- Sales and marketing            3,000,000
- General and administrative       800,000
= Operating income                 700,000   (operating margin 7%)
- Interest and taxes               200,000
= Net income                       500,000
```

(Illustrative numbers.) What to look for:

- **Gross margin** trend: falling margin means costs of delivery are growing faster than revenue (important for AI-heavy products).
- **R&D as a share of revenue**: engineering is usually one of the biggest lines; every salary shows up here.
- **Growth vs profitability**: early companies accept losses to grow; mature ones are judged on margin.
- Public US companies publish quarterly (10-Q) and annual (10-K) reports on SEC EDGAR; reading the "Management's Discussion" section is a free education in how a business describes itself.

Two other statements matter: the **balance sheet** (assets, liabilities, equity at a point in time) and the **cash flow statement** (actual cash in and out; profit and cash differ because of timing, such as annual contracts paid upfront).

### Connecting your work to the numbers

A useful translation table:

| Engineering work | Business lever | Metric to quote |
| --- | --- | --- |
| Faster page load | Conversion | Conversion rate, revenue per visit |
| Reducing incidents | Retention, support cost | Churn, tickets per week |
| Cloud cost optimisation | COGS and margin | Cost per request or per customer |
| Security hardening | Risk and deal closing | Audit pass, deals unblocked |
| Developer tooling | Capacity | Lead time, engineer-hours saved |
| Platform consolidation | Opex | Services retired, on-call hours |

## Example

### Example 1: LTV and CAC

```python
# Illustrative SaaS numbers
arpu_month = 50.0          # revenue per customer per month
gross_margin = 0.80
monthly_churn = 0.03       # 3% of customers leave each month
cac = 600.0

lifetime_months = 1 / monthly_churn          # about 33.3 months
ltv = arpu_month * gross_margin * lifetime_months
payback_months = cac / (arpu_month * gross_margin)

print(f"LTV = {ltv:.0f}")
print(f"LTV/CAC = {ltv / cac:.1f}")
print(f"Payback = {payback_months:.1f} months")
```

Expected output:

```text
LTV = 1333
LTV/CAC = 2.2
Payback = 15.0 months
```

Interpretation: 2.2 is below the 3x rule of thumb. Reducing churn from 3% to 2% raises LTV to 2000 and the ratio to 3.3, so a reliability or onboarding project may beat a new feature.

### Example 2: RICE scoring

```python
items = {
    "Faster checkout":  dict(reach=8000, impact=2, confidence=0.8, effort=3),
    "Dark mode":        dict(reach=5000, impact=0.5, confidence=0.9, effort=2),
    "SSO for teams":    dict(reach=300,  impact=3, confidence=0.7, effort=4),
}
for name, v in items.items():
    score = v["reach"] * v["impact"] * v["confidence"] / v["effort"]
    print(f"{name}: {score:.0f}")
```

Expected output:

```text
Faster checkout: 4267
Dark mode: 1125
SSO for teams: 158
```

SSO scores low on reach, but if five enterprise deals are blocked on it, the real value is the deal revenue; use the score as a conversation starter, then override with evidence.

### Example 3: build vs buy

```text
Option build: 3 engineers x 3 months, fully loaded 15,000 per engineer-month
  = 135,000 + ~20% of 1 engineer yearly maintenance (36,000/yr)
Option buy: 40,000 per year licence + 1 week integration (~4,000)
Over 3 years: build = 135,000 + 108,000 = 243,000   buy = 124,000
Unless build gives a strategic edge or buy lacks a needed feature, buy.
```

(Illustrative.) Mention risks of buy too: vendor lock-in, price rises, data privacy.

## Pitfalls

- **Treating salary as the full cost** of a person or a project.
- **Optimising a vanity metric** (page views, story points) instead of revenue, cost or retention.
- **Ignoring run costs**, especially LLM tokens and cloud egress, which scale with usage and can erase gross margin.
- **Trusting RICE scores blindly**; they multiply guesses. Check confidence and sensitivity.
- **Confusing profit with cash.** A profitable company can run out of cash; a startup can burn cash for years by design.
- **Building everything in-house** from pride; buy or use open source for non-differentiating parts.
- **Not asking who pays.** Users and customers can be different people (for example, advertisers vs readers).
- **Quoting numbers without a baseline.** "We saved 20%" needs "of what, measured how, over which period".

> **Note:** Business literacy is not about becoming a finance expert. It is about asking one more question than the next engineer: "what does this change for the company, and how would we know?"

## Revision questions

<details>
<summary>What is gross margin and why does it matter more for AI products?</summary>

Gross margin is (revenue minus cost of revenue) divided by revenue. Traditional software has low cost per extra user, so high margins. AI products pay for inference on every request, so cost scales with usage and margins can be much lower unless pricing, caching, smaller models or batching control the cost.

</details>

<details>
<summary>Explain LTV, CAC and why LTV:CAC of 3 is a common target.</summary>

LTV is the gross profit a customer generates over their lifetime (about ARPU x margin / churn); CAC is the cost to acquire them. A ratio of about 3 leaves room to pay for the rest of the business (R&D, G&A) and still profit, while a ratio under 1 means each customer loses money. It is a heuristic and depends on payback period and growth stage.

</details>

<details>
<summary>How would you prioritise between a new feature, reducing tech debt and a security fix?</summary>

Quantify each in a common unit (revenue gained, cost avoided, risk reduced) with confidence levels, consider cost of delay and dependencies, and reserve fixed capacity for risk and maintenance rather than letting them lose every ranking. Make the trade-off visible to stakeholders and revisit it regularly.

</details>

<details>
<summary>What is the fully loaded cost of an engineer and why use it?</summary>

Salary plus bonus, equity, benefits, taxes, equipment, tooling and overhead; often roughly 1.3 to 1.5 times salary. It gives a realistic cost of a project, which makes build-vs-buy and "is this worth doing?" discussions honest.

</details>

<details>
<summary>What can a P&L tell you that a balance sheet cannot?</summary>

Performance over a period: revenue, margins and profit. The balance sheet is a snapshot of assets, liabilities and equity, and the cash flow statement shows real cash movement. Together they show whether the company is profitable, solvent and generating cash.

</details>

## Related

- [[problem-framing-product-thinking]] for turning business goals into problems worth solving
- [[career-strategy-negotiation]] for how impact translates into compensation
- [[independent-income]] for applying unit economics to your own product or practice
- [[leadership-influence]] for communicating trade-offs to stakeholders
- [[domain-expertise]] for learning the economics of a particular industry
- [[ai-leverage-skill]] for measuring productivity gains from AI honestly
- [[ai-engineering/llm-observability-cost]] for tracking token cost per feature
