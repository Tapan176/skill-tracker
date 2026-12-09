---
title: "Building domain expertise"
summary: "Why deep knowledge of a field (fintech, health, security, infra, trading, government) is hard to automate, how to pick a domain, and a practical plan to learn one while working as an engineer."
parent: durable-skills-map
order: 50
level: intermediate
tags: [career, domain, specialisation, strategy]
updated: 2026-12-09
sources:
  - https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm
  - https://www.nist.gov/cyberframework
  - https://www.hhs.gov/hipaa/index.html
  - https://www.pcisecuritystandards.org/
  - https://www.bis.org/bcbs/
---

## TL;DR

**Domain expertise** is deep knowledge of the field your software serves: its rules, vocabulary, data, failure modes and money flows. It is hard for AI to replace because much of it is tacit, regulated, context-specific and tied to accountability. Pairing solid engineering with one domain makes you the person who knows what to build and what can go wrong. Choose deliberately, learn by working on real problems, and keep it current.

## Explained simply

### The problem, before any jargon

Two engineers can write equally good code and still be worth very different amounts to a company. The difference is often what they know about the field the software serves. One engineer builds what the ticket says. The other knows what the ticket means, which cases the ticket forgot, and what happens (in money, safety or legal trouble) if the code is wrong.

That knowledge is called **domain expertise**: deep understanding of the area your software exists for, such as payments, healthcare records, security, logistics or trading. It includes the vocabulary (what a "settlement" or a "claim" is), the rules (laws, standards, contracts), the data (what is stored and how messy it is), the workflows and the people, and the failure modes (what a bug costs).

It matters more as AI writes more code. A model can write a function. It is much weaker on the undocumented, organisation-specific details that decide whether the function is right, and it is not the one held accountable when it is wrong.

### The picture to keep in your head

Anyone can learn to use a hammer. A carpenter also knows which wood warps in humid weather, which joint holds a heavy shelf, and which shortcut will fail in a year.

- The **hammer** is general engineering skill: languages, databases, frameworks. It transfers across jobs and fields.
- The **carpenter's trade knowledge** is the domain: why certain rules exist, what usually goes wrong, what the customer will complain about.
- **AI** is a very good hammer, getting better at being told which nail to hit. The carpenter's judgement, built from years of seeing failures in one trade, is harder to copy.

Where the analogy breaks: public domain knowledge (tax rules, common financial maths, open standards) is easy for a model to recite. The durable part is applying it to messy specifics, judging exceptions, and being accountable. Also, domains change. A shrinking industry shrinks your options, so check market evidence before choosing.

### Step by step: one payment, end to end

The best way to learn a domain is to trace one real thing through the system, including exceptions. Take a made-up small online shop on one day:

1. **Customers pay.** Three orders are charged to cards: 100.00, 50.00 and 25.00. Total charged: 175.00.
2. **The payment processor takes fees.** Suppose fees of 3.20, 1.75 and 1.05 (made-up numbers), total 6.00.
3. **Settlement.** A day or two later the processor pays the shop. Expected deposit: 175.00 - 6.00 = 169.00. The gap between "charged" and "paid out" is normal, because payments settle later than they are authorised.
4. **The bank statement shows 144.00.** Something is off by 25.00.
5. **An engineer without domain knowledge** sees "the sum is wrong" and starts debugging the addition. They find nothing, because the addition is right.
6. **An engineer with domain knowledge** asks domain questions. Was there a refund? A chargeback (a customer disputing the payment with their bank)? A timing difference between the order date and the settlement date? In this case, the 25.00 order was refunded after the report ran, and the refund was not yet in the shop's ledger.
7. **The fix is to the process,** not the arithmetic: load refunds and chargebacks into the same ledger, and run a daily **reconciliation** (matching your records to the bank's, line by line) that flags any difference.

A second domain habit comes from the same trace: **idempotency**. If a payment request times out and the client retries, the system must not charge the customer twice. You only think to ask that if you know how often networks fail around money.

### Why domain knowledge is hard to automate

Careful claims only, since nobody can say exactly what AI will do in five years. Several structural reasons make domain expertise durable compared with generic coding:

- **Tacit knowledge:** much of what experts know was never written down, such as why a rule exists or which edge case happened in 2019.
- **Regulation and accountability:** someone with a name must sign off that a payment system meets PCI DSS, or that a medical device follows its standard.
- **Private, messy data:** your organisation's data and its quirks are not public.
- **Cost of error:** in money, health and safety, the gap between a plausible answer and a correct one is large, so experts are the control.
- **Slow change:** procurement, compliance and trust build over years.

### How to pick and learn a domain

Score candidate domains from 1 to 5 on four filters: **demand** (current postings and pay in your region), **interest** (will you read about it for fun?), **access** (can you get a job, project or mentor in it within 6 to 12 months?) and **durability** (regulated, costly to get wrong, tied to physical or financial reality). Prefer a domain adjacent to your current work, since the move is cheaper. A backend engineer at an e-commerce company may find payments the nearest deep domain.

Then learn it in a loop: build a glossary of 50 to 100 terms with examples from your own system's data; read primary sources such as standards and regulator guidance; trace one transaction end to end as above; sit with the practitioners (support, analysts, clinicians, traders) and ask what hurts; take domain-heavy work such as reconciliation bugs, compliance features and incident reviews; and write up what you learned. Use AI as a tutor and quiz-maker, but verify regulatory details against the primary source, and never paste confidential or regulated data into tools that are not approved. See [[learning-how-to-learn]].

### How you will use this

- When a ticket arrives, ask what real-world outcome it serves, and what the exceptions are.
- Keep a glossary of the domain's terms and look up each unfamiliar one the first time it appears.
- Volunteer for audits, incident reviews and compliance work: these teach the rules fastest.
- Pair engineering depth with one domain. That combination leads to roles such as staff engineer, solutions engineer, security engineer or quant developer. See [[ai-resilient-roles]].

## Core idea

### What counts as a domain

A **domain** is the business or scientific area your system exists for: payments, healthcare records, logistics, aviation, energy, insurance, trading, ad tech, education, government services. **Domain knowledge** includes:

- **Vocabulary and concepts**: what a "settlement", "claim", "encounter" or "position" is.
- **Rules**: laws, standards and contracts that constrain software.
- **Data**: what is stored, how it is messy, which fields are reliable.
- **Workflows and people**: who does what, where the exceptions are.
- **Failure modes and costs**: what a bug costs in money, safety or legal exposure.

Compare with **technical depth** (a language, a database) which transfers across domains; domain knowledge transfers across languages and employers within the field.

### Why domain knowledge resists automation

Careful claims only: no one can say precisely what AI will or will not do in five years, but several structural reasons make domain expertise durable relative to generic coding:

1. **Tacit knowledge.** Much of what experts know was never written down: why a certain rule exists, which customer will complain, which edge case happened in 2019. Models learn from text, so undocumented knowledge is thin.
2. **Regulation and accountability.** Someone with a name must sign off that a payment system meets PCI DSS, that a medical device follows its standard, that a bank's model is validated. Regulators want accountable people, not only tools.
3. **Context-specific data.** Your organisation's data, schemas and quirks are private. Models can be given some context but still need someone who knows which parts are trustworthy.
4. **High cost of error.** In safety, money and health domains the asymmetry between a plausible answer and a correct answer is large; reviewers who know the domain are the control.
5. **Slow, relationship-based change.** Procurement, compliance and trust accumulate over years.

Counterpoint, to stay honest: domain knowledge written down publicly (tax rules, common financial maths, open standards) is easier for models to reproduce. The durable part is applying it to messy specifics, judging exceptions, and being accountable. Domains also change, and a shrinking industry shrinks your options, so choose with market evidence. For labour-market context see [[ai-and-the-job-market]].

### How domain and engineering combine

```mermaid
flowchart LR
  E["Strong engineering"] --> V["Rare combination"]
  D["Domain depth"] --> V
  V --> R["Roles: staff engineer, solutions, security, quant dev, architect"]
```

The "T-shaped" and "pi-shaped" ideas apply: broad engineering base, one or two deep spikes. See [[learning-how-to-learn]].

### Domain menu

Facts are summarised from standards and regulators; always verify for your jurisdiction.

| Domain | What you work on | Key knowledge | Regulation and standards (examples) | Why it resists generic automation |
| --- | --- | --- | --- | --- |
| **Fintech and payments** | Card processing, ledgers, lending, KYC (know your customer) | Double-entry accounting, idempotency, reconciliation, settlement, fraud | PCI DSS, PSD2 (EU), AML rules | Money correctness, audits, regulators |
| **Banking and capital markets** | Risk, trading platforms, clearing | Order lifecycle, market data, risk models | Basel framework, MiFID II (EU) | Latency, risk, model validation |
| **Trading and quant** | Execution, backtesting, market making | Microstructure, risk management, statistics | Exchange and broker rules | Edge decays; domain plus performance engineering; see [[trading/algorithmic-trading]] |
| **Health tech** | EHR (electronic health records), imaging, scheduling | HL7 FHIR, clinical workflows, privacy | HIPAA (US), GDPR (EU), medical device rules such as IEC 62304 | Patient safety, privacy, long certification cycles |
| **Security** | Appsec, cloud security, detection, identity | Threat modelling, cryptography use, incident response | NIST frameworks, SOC 2, ISO 27001 | Adversaries adapt; accountability; see [[ai-resilient-roles]] |
| **Infrastructure and cloud** | Platforms, networks, reliability | Distributed systems, capacity, cost | SLAs, regional regulations | Production accountability; see [[production-ownership]] |
| **Government and public sector** | Citizen services, identity, procurement | Policy, accessibility, procurement rules, legacy systems | Accessibility (WCAG), data-protection laws, security clearances | Slow change, clearances, accountability |
| **Embedded, automotive, aerospace** | Firmware, safety-critical control | Real-time systems, hardware constraints | ISO 26262, DO-178C | Safety certification; physical consequences |
| **Data and ML platforms** | Pipelines, feature stores, evaluation | Data quality, privacy, experimentation | GDPR, sector rules | Messy data, evaluation judgement |
| **E-commerce, logistics, ad tech** | Catalogue, fulfilment, bidding | Inventory, routing, auctions | Consumer and privacy law | High volume, thin margins reward domain optimisation |

### How to pick a domain

Use four filters and score each 1-5:

1. **Demand**: job postings, salary data, company growth in your region (check current postings; do not rely on a headline).
2. **Interest**: will you read about it voluntarily? Expertise needs years.
3. **Access**: can you get a job, project or mentor in it within 6-12 months?
4. **Durability**: regulated, high-cost-of-error, or tied to physical or financial reality, rather than a fad.

Also weigh **adjacency**: pick a domain close to your current work so the transition is cheap. A backend engineer at an e-commerce firm may find payments the nearest deep domain.

### How to learn a domain

```mermaid
flowchart TD
  A["Vocabulary and map"] --> B["Read primary sources"]
  B --> C["Shadow practitioners"]
  C --> D["Work real tickets and incidents"]
  D --> E["Build a domain project"]
  E --> F["Teach or write it up"]
  F --> D
```

1. **Build a glossary** of 50-100 terms, with examples from your own system's data.
2. **Read primary sources**: standards, regulator guidance, open specs (for example FHIR for health, the PCI DSS summary for payments, NIST publications for security), plus a classic textbook or two.
3. **Follow the money and the data**: trace one transaction, patient visit or order end to end, including exceptions and manual steps.
4. **Shadow practitioners**: sit with support, ops, analysts, clinicians or traders. Ask what hurts.
5. **Take on domain-heavy work**: reconciliation bugs, compliance features, incident reviews. Volunteer for audits and certifications.
6. **Get credentials where they signal**: for example security certifications, cloud professional certifications, or finance-related qualifications. Credentials help most where employers screen for them; they never substitute for shipped work.
7. **Write and teach**: explaining forces understanding and builds reputation; see [[personal-brand-open-source]].
8. **Keep current**: follow regulator updates, industry newsletters and conferences.

### Using AI to learn and apply a domain

Use AI as a tutor and checker: ask it to quiz you on vocabulary, explain a regulation in plain words, or generate test scenarios, then verify against the primary source because models can misstate regulatory details. Never upload confidential or regulated data to an unapproved tool. See [[ai-productivity/ai-for-learning]] and [[ai-productivity/ai-safety-privacy-users]].

## Example

### Example 1: a 90-day domain plan (payments)

```text
Weeks 1-2   Glossary: authorisation, capture, settlement, chargeback, interchange, PSP, ledger.
            Trace one real test payment through our logs from API call to bank file.
Weeks 3-4   Read: PCI DSS overview (scope reduction by tokenisation), our provider's docs.
Weeks 5-6   Shadow support for 2 days; list 10 recurring customer pains.
Weeks 7-8   Pick a reconciliation bug; fix it; write a short explainer for the team.
Weeks 9-12  Build a side project: double-entry ledger with idempotent transfers and tests.
            Present at team demo. Ask for feedback from finance.
Outcome     Can explain the money flow, review payment changes, and spot reconciliation gaps.
```

### Example 2: a double-entry ledger invariant (domain knowledge as code)

```python
# Every transaction must balance: total debits equal total credits.
from decimal import Decimal  # never use floats for money

def post(entries):
    # entries: list of (account, Decimal amount); positive=debit, negative=credit
    if sum(a for _, a in entries) != Decimal("0"):
        raise ValueError("unbalanced transaction")
    # persist atomically in one database transaction, with an idempotency key

post([("customer_funds", Decimal("-10.00")), ("merchant_payable", Decimal("9.70")),
      ("fees_revenue", Decimal("0.30"))])   # balances: sums to 0
```

An engineer who knows accounting writes this invariant first; an agent given only "build a payments table" often does not. This is an example of what domain knowledge adds to a prompt (see [[ai-leverage-skill]]).

### Example 3: scoring candidate domains

```text
Domain      Demand Interest Access Durability  Total
Payments      4       4       5        5         18
Healthcare    4       3       2        5         14
Security      5       4       3        5         17
Ad tech       3       2       4        2         11
Pick payments now; revisit security in 12 months as a second spike.
```

Scores are illustrative; use your own research and local job data.

## Pitfalls

- **Chasing a hot domain without interest.** Expertise takes years; boredom ends it early.
- **Learning from AI summaries alone.** Regulatory and domain details are easy to get subtly wrong; read the primary source.
- **Becoming domain-only.** Domain knowledge without engineering skill is a narrower pool of roles; keep fundamentals sharp.
- **Over-specialising in a shrinking niche.** Check demand and keep adjacent skills so you can pivot.
- **Ignoring regulation and ethics.** In health, finance and government, breaking rules has legal consequences.
- **Treating certificates as expertise.** They signal; shipped, accountable work proves.
- **Violating confidentiality while learning.** Use public datasets and sandbox data.
- **Not writing anything down.** Unrecorded learning fades and does not build reputation.

> **Note:** Domain expertise is not a guarantee of employment. It improves your odds in roles that value it and gives you more stable footing as tools change; pair it with the other skills in [[durable-skills-map]].

## Revision questions

<details>
<summary>Why might domain expertise be more durable than knowledge of a specific framework?</summary>

Frameworks change every few years and are well documented, so models handle them well. Domain expertise includes tacit knowledge, regulation, private data context and accountability, which are harder to automate and transfer across tools and employers.

</details>

<details>
<summary>How would you choose a domain to specialise in?</summary>

Score candidates on demand, genuine interest, access to real work in 6-12 months, and durability (regulation, cost of error). Prefer adjacency to current work, check current job data, and keep engineering fundamentals strong.

</details>

<details>
<summary>What is a ledger invariant and why do payments engineers care?</summary>

In double-entry bookkeeping every transaction must balance, so total debits equal total credits. Enforcing it in code and in the database prevents money from being created or lost, supports reconciliation, and makes audits tractable.

</details>

<details>
<summary>How can you learn a new domain quickly while employed?</summary>

Build a glossary, trace one real flow end to end, read the primary standards, shadow practitioners, take on domain-heavy tickets and incidents, build a small project, and write up what you learn. Ask for a mentor in the business team.

</details>

<details>
<summary>What risks come from relying on AI to explain regulations?</summary>

Models can state outdated or invented requirements confidently. Always check the official text or counsel, and never share regulated or confidential data with unapproved tools.

</details>

## Related

- [[durable-skills-map]] for how domain fits with other skills
- [[ai-resilient-roles]] for roles that reward domain depth
- [[problem-framing-product-thinking]] for using domain insight to frame problems
- [[learning-how-to-learn]] for learning methods
- [[trading/algorithmic-trading]] for one example domain
- [[career-strategy-negotiation]] for positioning domain expertise in your career
- [[ai-productivity/ai-for-learning]] for using AI as a tutor
