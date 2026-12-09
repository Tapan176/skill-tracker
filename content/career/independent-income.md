---
title: "Freelancing, consulting and building products"
summary: "The independent routes for engineers: freelancing, consulting, contracting, SaaS and indie products, content and teaching. How to find clients, price work, use AI to ship solo, and manage the risks."
parent: null
order: 90
level: intermediate
tags: [career, freelancing, indie]
updated: 2026-12-08
sources:
  - https://www.upwork.com/research/research-future-workforce-index-2026
  - https://www.upwork.com/press/releases/upwork-study-finds-1-in-4-u-s-skilled-knowledge-workers-now-work-independently-generating-1-5-trillion-in-earnings
  - https://www.irs.gov/businesses/small-businesses-self-employed/independent-contractor-defined
  - https://www.kalzumeus.com/2014/04/28/software-businesses-in-the-gutter-a-guide-to-pricing/
  - https://www.ycombinator.com/library
---

## TL;DR

Besides a full-time job, engineers can earn through five independent routes: **freelancing** (selling your time on defined tasks), **consulting** (selling expertise and advice), **contracting** (fixed-term embedded work), **products** (software that earns while you sleep) and **content or teaching**. They differ in income stability, ceiling and risk. AI lets one person ship far more than before, but it also lowers the barrier for everyone, so differentiation comes from niche knowledge, trust and distribution, not from code alone. A sensible path is to build independent income as a side channel before relying on it.

## Core idea

### Why independence is attractive and what the data says

A job gives a salary, benefits and structure. Independence trades those for control, a higher ceiling and diversified income, which can be a hedge if a single employer cuts roles. Upwork's research (the Future Workforce Index and its study of US skilled knowledge workers, 2025 to 2026) reports that a large and growing share of skilled professionals work independently, and that many freelancers use AI tools in their work; read the linked reports for current figures, since survey numbers change each year and come from a marketplace with an interest in the topic.

The trade-offs in plain terms:

| Dimension | Employee | Independent |
| --- | --- | --- |
| Income | Stable, capped by band | Variable, uncapped |
| Benefits | Employer pays health, leave, retirement | You pay and manage |
| Clients | One | Many (or one dominant, which is risky) |
| Work | Assigned | You must find and sell it |
| Tax and legal | Employer handles | You handle (or an accountant) |
| Learning | Through team | Through variety, but alone |

### Types of independent work

#### Freelancing

**Freelancing** means being hired by clients for individual projects or tasks, often through marketplaces (Upwork, Fiverr, Toptal and similar) or your network. You are your own business, paid per project or per hour.

- Works for: well-defined deliverables (a website, a data pipeline, an integration, a bug-fix sprint).
- Pricing: hourly (simple but caps income at hours worked), fixed price (rewards efficiency, risks scope creep) or per milestone.
- Strengths: fast to start, low capital. Weaknesses: constant sales, marketplace fees, commodity competition (and AI-assisted competition) on generic work.
- Use when: you want to test the market, fill gaps between jobs, or build a portfolio.

#### Consulting

**Consulting** sells expert advice and decisions rather than hours of coding: architecture reviews, security assessments, cloud cost audits, AI strategy and adoption, engineering team coaching.

- Pricing: day rates, retainers (monthly fee for availability and a set amount of work) or **value-based pricing** (fee tied to the value delivered).
- Strengths: higher rates, relationship-driven repeat work. Weaknesses: needs credibility and a niche, and time spent selling.
- Use when: you have deep expertise (see [[domain-expertise]]) and a reputation (see [[personal-brand-open-source]]).

#### Contracting

**Contracting** is a fixed-term engagement, often 3 to 12 months, embedded in a client's team, billed by day or hour, either directly or through an agency or umbrella company.

- Strengths: steady income for the duration, usually higher pay than the equivalent salary. Weaknesses: no benefits, gaps between contracts, and classification risk. Authorities such as the IRS in the US and similar bodies elsewhere test whether you are genuinely independent (control over how and when you work, own tools, multiple clients) or in practice an employee.
- Use when: you want higher pay and variety and can manage gaps.

#### SaaS and indie products

**SaaS** (software as a service) sells a subscription to software you built and operate. An **indie hacker** or **solo founder** builds a product alone or with a small team, often starting as a side project.

- Product types: SaaS apps, mobile apps, browser extensions, plugins and templates, APIs, developer tools, digital goods (templates, boilerplates), niche marketplaces.
- Strengths: scalable income and equity value. Weaknesses: slow start, many fail, you must market as much as you build.
- Use when: you have a specific audience problem, can reach those people cheaply and can tolerate a long runway.

#### Content and teaching

Newsletters, blogs, YouTube, courses, workshops, books, paid communities, cohort-based teaching, technical writing for companies, developer relations contracts.

- Strengths: builds trust and an audience that feeds all other routes. Weaknesses: slow, income uneven until an audience exists.
- Use when: you enjoy explaining and can commit for 12 months or more.

```mermaid
flowchart LR
  A["Skills and niche"] --> B["Freelancing: sell tasks"]
  A --> C["Consulting: sell expertise"]
  A --> D["Contracting: sell team capacity"]
  A --> E["Products: sell software"]
  A --> F["Content: sell attention and trust"]
  F --> B
  F --> C
  F --> E
  B --> G["Savings, reputation, case studies"]
  C --> G
  G --> E
```

Content feeds everything else; services fund products; products create leverage.

### Finding clients

1. **Warm network first.** Former colleagues, managers and classmates are the most likely first clients. Tell 20 people exactly what you offer, in one sentence.
2. **Pick a niche.** "I help B2B SaaS companies cut AWS bills" is easier to buy than "I do software".
3. **Show proof.** Case studies with measurable results, a small portfolio, open-source work, testimonials.
4. **Referrals and partnerships.** Agencies, recruiters and other freelancers subcontract overflow.
5. **Marketplaces.** Good for first projects and reviews; expect price competition.
6. **Outbound.** A short, specific email to people who plausibly have the problem.
7. **Inbound.** Blog posts, talks and tools that show up when someone searches for the problem.

### Pricing

- **Know your floor.** Employee salary divided by roughly 1,000 billable hours a year, then adjusted for benefits and taxes, is a rough minimum hourly rate, because not all time is billable.
- **Price on value where you can.** If a project saves a client 100,000 a year, charging 10,000 is cheap for them.
- **Fixed scope, written contract.** Define deliverables, acceptance criteria, change requests, payment schedule (deposit up front), IP ownership, liability limits and termination.
- **Raise rates** whenever you are fully booked or win every proposal.
- **Productise**: package a repeatable service with a fixed price ("two-week performance audit").

### Using AI to ship solo

AI changes the economics of one-person businesses:

- Faster prototypes, boilerplate, tests, docs, landing pages and support responses; see [[ai-productivity/agentic-coding-workflow]].
- One person can plausibly cover design, frontend, backend, ops and marketing drafts, though quality still needs your review.
- Clients increasingly expect speed. Charging for outcomes, not hours, protects you when a task that took 10 hours now takes 2.
- Differentiators that AI does not erase: understanding the client's real problem, trust, accountability, security and compliance judgement, integration into messy systems, and distribution.
- **Be transparent** about AI use where contracts or confidentiality require it, and never paste client secrets or sensitive data into tools not approved for it. See [[ai-productivity/ai-safety-privacy-users]].
- The same ease means lots of competing "AI-built" products. A product needs a customer pain, a channel and reliability, not just features.

### Validating a product idea cheaply

```mermaid
flowchart TD
  A["Problem idea"] --> B["Talk to 10 target users"]
  B --> C{"Painful and paid for today?"}
  C -- no --> A
  C -- yes --> D["Landing page + waitlist or pre-sale"]
  D --> E{"Signal: signups or deposits?"}
  E -- no --> A
  E -- yes --> F["Build smallest version in weeks"]
  F --> G["Charge from day one"]
  G --> H["Iterate on retention"]
```

### Risks and how to manage them

| Risk | Mitigation |
| --- | --- |
| Irregular income | 6 to 12 months of runway; retainers; diversify clients |
| One client = most revenue | Cap any client at about 40% of income |
| Late payment | Deposits, milestones, invoice promptly, late fees |
| Scope creep | Written scope, change requests priced separately |
| Legal exposure | Contracts, liability caps, professional insurance where appropriate |
| Taxes and compliance | Set aside a share of every payment; get a local accountant |
| Burnout and isolation | Boundaries, community, saying no |
| Misclassification as employee | Multiple clients, own tools, control over methods |
| Platform dependence | Own your audience (email list) and domain |
| Health and retirement | Self-fund coverage and savings |

## Explained simply

Think of a restaurant career. A full-time job is being a salaried chef in someone else's kitchen. Freelancing is catering one-off events. Consulting is advising restaurants how to fix their kitchens. Contracting is covering a chef's maternity leave for six months. A product is selling packaged sauce in shops. Content is running a cooking show that makes people trust your name. A new AI-powered oven lets one person cook for many more people, but everybody now has the oven, so the reason someone chooses you is your taste, your reliability and the fact that they know you.

## Example

### Example 1: a minimum hourly rate

```python
# What hourly rate replaces a 120,000 salary? (illustrative, US-style assumptions)
salary = 120_000
benefits_value = 0.25 * salary          # health, retirement, paid leave, employer taxes
overhead = 6_000                        # tools, insurance, accounting
target = salary + benefits_value + overhead
billable_hours = 1_000                  # about 50% of working hours bill

print(round(target / billable_hours), "per hour minimum")
```

Expected output:

```text
156 per hour minimum
```

This is why employees are shocked that "a 120k job" needs an ~150 hourly rate. Utilisation (billable share) is the swing factor.

### Example 2: a productised consulting offer

```markdown
# Two-week AWS cost audit (fixed price 6,000)

Deliverables
- Cost breakdown by service and team
- Top 10 savings with estimated yearly impact
- Implementation plan and runbook for the top 3

Not included: implementing changes (quoted separately)

Process: kickoff call (day 1), read-only access, findings workshop (day 10),
written report (day 14). 50% deposit, 50% on delivery.
Guarantee: if identified savings are under 3x the fee, I refund half.
```

### Example 3: a one-page lean validation plan for an indie product

```text
Idea: invoice-reminder tool for small design studios
Target: studios of 2 to 10 people, using spreadsheets today
Week 1: interview 10 studio owners. Question: "How did you chase your last late invoice?"
Week 2: landing page with price (15 per month) + "reserve" button (card deposit or waitlist)
Success criterion: 5 of 10 interviewees ask for access; 30 waitlist signups from 200 visits
Week 3-4: build the single feature that sends scheduled reminders (with AI-assisted coding)
Week 5: onboard 5 users by hand; measure whether they pay in month 2
Kill criteria: fewer than 2 paying users after 8 weeks
```

## Pitfalls

- **Quitting before validation.** Start independent work alongside a job when your contract allows it (check IP and moonlighting clauses).
- **Building before selling.** Months of coding without a single paying user is the most common failure.
- **Underpricing** to win work; it attracts the clients who negotiate hardest and leaves no slack for sales and admin time.
- **Hourly billing trap.** AI makes you faster, which cuts your income unless you price on outcomes.
- **Single-client dependence** and no contract: you are an employee without protections.
- **Ignoring taxes and legal basics**, especially across borders and VAT or GST rules.
- **Pasting client data into AI tools** in breach of confidentiality terms.
- **Treating success stories as typical.** Survivorship bias is strong in indie communities; most products earn little. Plan for the median, not the viral example.

> **Note:** This is general information, not legal, tax or financial advice. Contractor classification, IP assignment and tax rules differ by country; confirm them with a local professional and read any current employer contract for moonlighting and IP clauses before starting side work.

## Revision questions

<details>
<summary>What is the difference between freelancing, consulting and contracting?</summary>

Freelancing sells defined tasks or projects, usually priced per project or hour. Consulting sells expertise and advice, priced by day, retainer or value. Contracting is a fixed-term embedded role in a client's team, billed by time, with no employee benefits and a classification risk if it looks like disguised employment.

</details>

<details>
<summary>How would you price a freelance project?</summary>

Estimate effort and add buffer for scope and revisions, compare to a floor rate that covers benefits, taxes and non-billable time, then consider the value to the client. Prefer fixed price per milestone with a deposit, written scope and priced change requests, and raise rates as demand exceeds capacity.

</details>

<details>
<summary>How does AI change the economics of solo product building?</summary>

It lowers build time and cost, so one person can ship more, but it also lowers barriers for competitors. Scarce factors become problem selection, distribution, trust, reliability and maintenance. Hourly billing becomes disadvantageous because the same work takes less time, so outcome-based pricing is safer.

</details>

<details>
<summary>How can you validate a product idea before building it?</summary>

Interview target users about how they solve the problem today and what they pay for it, put up a landing page with a price and a deposit or waitlist, set success and kill criteria in advance, build the smallest version only if there is a signal and charge from the start to test willingness to pay.

</details>

<details>
<summary>Name three risks of independent work and mitigations.</summary>

Irregular income (runway and retainers), client concentration (cap any one client near 40% of revenue and diversify), late payment (deposits, milestones, contracts with payment terms). Also legal and tax exposure, handled with contracts and an accountant.

</details>

## Related

- [[personal-brand-open-source]] for building the reputation that brings inbound clients
- [[business-literacy]] for unit economics, pricing and reading your own numbers
- [[career-strategy-negotiation]] for rates, contracts and remote or global roles
- [[domain-expertise]] for choosing a niche that supports consulting rates
- [[ai-resilient-roles]] for employment alternatives that hold up
- [[ai-productivity/agentic-coding-workflow]] for shipping faster with agents
- [[ai-productivity/ai-safety-privacy-users]] for protecting client data when using AI tools
