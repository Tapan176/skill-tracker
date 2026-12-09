---
title: "AI-resilient and growing roles"
summary: "A tour of engineering-adjacent roles that stay in demand as AI writes more code: AI engineer, platform, SRE, security, data, forward-deployed, staff, manager, DevRel, technical PM, with what each needs and how to move toward them."
parent: null
order: 30
level: intermediate
tags: [career, roles, ai]
updated: 2026-12-09
sources:
  - https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm
  - https://newsletter.pragmaticengineer.com/p/state-of-the-job-market-2026
  - https://techcrunch.com/2026/07/30/forward-deployed-engineers-are-the-ai-industrys-latest-talent-obsession/
  - https://hiringlab.org/2026/01/22/january-labor-market-update-jobs-mentioning-ai-are-growing-amid-broader-hiring-weakness
  - https://sre.google/sre-book/introduction/
---

## TL;DR

AI tools are absorbing the cheapest part of software work: turning a clear spec into code. Roles that are **resilient** sit where the work is ambiguous, risky, or human: deciding what to build, running systems in production, securing them, connecting them to messy customers, and leading people. This topic compares ten roles, what each needs, and how to move toward them without abandoning your current job. Evidence is mixed rather than apocalyptic: as of 2026 official projections still show software employment growing, while entry-level hiring and some task types are under pressure.

## Explained simply

### The problem, before any jargon

AI tools are getting good at one specific part of software work: turning a clear description into code. If that is the main thing your job consists of, it is natural to worry. But software work has other parts: deciding what to build, running systems when they break, keeping them secure, connecting products to messy customers, and leading people. This topic asks a practical question: which roles put most of their value in those other parts, and how do you move toward them?

A role is called **AI-resilient** here if the value it creates is hard to replace with a model. That does not mean AI never touches it. Every role in this topic now uses AI tools heavily. The real question is whether AI makes you a multiplier or makes you redundant.

The evidence is mixed, not apocalyptic. As of December 2026, the US Bureau of Labor Statistics projects software developer employment to grow 10% from 2025 to 2035, and postings that mention AI have been growing. At the same time, entry-level hiring is weaker, and one Stanford working paper (2025) found relative employment declines for early-career workers in highly AI-exposed jobs. Forecasts are not guarantees, so use these as a reason to plan, not to panic.

### The picture to keep in your head

Think of a restaurant that buys a machine making perfect dough.

- **Typing code from a spec** is the dough. The machine now does it cheaply.
- **Deciding the menu** is choosing what to build (product work, staff-level direction).
- **Running the kitchen when the oven fails** is keeping production working (SRE, platform).
- **Checking suppliers and locks** is security.
- **Dealing with the angry customer** is working with real customers (forward-deployed and solutions engineers).
- **Training new cooks** is leading people (managers, staff engineers, developer relations).

The dough machine does not remove the need for these jobs. It makes the people who do them more valuable if they use the machine well. The analogy breaks in one way: restaurants rarely cut cooks because of a dough machine, while software companies do adjust headcount. That is why the advice is to move your share of time, not to hope.

### Step by step: three filters applied to one week of work

Three questions help you judge any task or role:

1. **Verification cost.** Is checking the output about as hard as producing it? If yes, a human stays in the loop.
2. **Accountability.** Must a named person be on call, sign off, or answer to a regulator or customer? Models cannot be fired or sued, so organisations keep humans accountable.
3. **Context and relationships.** Does the work depend on knowledge that is not written anywhere, such as why billing is odd or which executive will block a launch?

Now apply them to three tasks in one engineer's week.

| Task | Verification cost | Accountability | Context | Verdict |
| --- | --- | --- | --- | --- |
| Write a CRUD endpoint from a clear spec | Low (tests tell you) | Low | Low | Highly automatable |
| Decide whether to split the payments service | High (no test answers it) | High (you own the outcome) | High (team, history) | Resilient |
| Lead the 3am response to a database outage | High | High (you are on call) | High | Resilient |

The first task is real work, but it is the part getting cheaper. The other two are where a person with judgement is hard to replace. You do not have to quit the first task; you have to make sure it is not the only thing you do.

### The roles, in one plain sentence each

- **AI/ML engineer:** builds products on top of models (retrieval, agents, evaluation, cost control). Demand is high, but many people are entering, so your edge is evals, reliability and domain knowledge, not clever prompts.
- **Platform/infrastructure engineer:** builds the internal "paved road" (deployment pipelines, cloud, developer environments) that other engineers use. More AI-written code means more load on that road.
- **Site reliability engineer (SRE):** applies software engineering to operations: service targets, incident response, removing repetitive toil. Production failures are where accountability concentrates.
- **Security engineer:** finds and prevents vulnerabilities. AI widens the attack surface (generated code, agents with permissions) and also speeds attackers.
- **Data engineer:** builds the pipelines that feed analytics and models. Model quality is capped by data quality.
- **Forward-deployed or solutions engineer:** works with customers to integrate and customise products. Titles are inconsistent, so ask how much of the job is coding.
- **Staff-plus engineer:** a senior individual contributor who sets technical direction across teams. See [[leadership-influence]].
- **Engineering manager:** responsible for a team's output and growth. Flatter organisations mean fewer seats, so do not treat it as a safe harbour.
- **Developer relations:** helps outside developers succeed with a product (docs, talks, community). Generic content is now cheap, so only distinctive, experienced voices stand out.
- **Technical product manager:** decides what to build for technical products. See [[problem-framing-product-thinking]]. These roles are scarce and often ask for a track record.

### Step by step: a 12-month move without quitting

Scenario: a backend engineer with 3 years of experience wants to move toward SRE or platform work and stay at the same company.

1. **Months 1 to 3:** join the on-call rotation and write three blameless postmortems (written reviews of incidents that focus on systems, not blame). This builds the habit of production thinking. See [[production-ownership]].
2. **Months 4 to 6:** define service level objectives (SLOs, measurable reliability targets) for one service, and add alerts that fire when the target is at risk.
3. **Months 7 to 9:** take ownership of the build pipeline and cut the median build time, recording before and after numbers.
4. **Months 10 to 12:** present a cost or reliability win to leadership and ask for a transfer to the platform team.

Each stage leaves an artefact (postmortems, an SLO document, build-time numbers). Those are also your interview evidence. A pivot needs evidence, not just a certificate.

### How to spot a good move

- Score each target role from 1 to 5 on: do I enjoy the daily work (read five real job descriptions and talk to two people in the role), do I already have two adjacent skills, can I build one portfolio artefact in six weeks, how many postings exist in my region this week, and is the pay acceptable. Pick the highest total, not the most hyped title.
- Read job descriptions for real content. Green flags: owns production integrations, named stack, an engineering manager who comes from engineering. Red flags: "client-facing" with no mention of code ownership, no named product. A good question: "What did the last person in this role ship in their first 90 days?"
- Treat reported growth multiples (for example forward-deployed engineer demand) as estimates from small bases and vendor studies, not forecasts. Recheck BLS, Indeed Hiring Lab and local postings before a big decision.

## Core idea

### What "AI-resilient" means (and does not)

A role is **AI-resilient** if the value it creates is hard to substitute with a model, either because it requires accountability, trust, physical or organisational context, or judgement under uncertainty. It does not mean "AI will never touch it". Every role below now uses AI tools heavily. The question is whether the AI makes you a multiplier or makes you redundant.

Three useful filters for any role:

1. **Verification cost.** If checking the output is as hard as producing it (security review, incident response, architecture), the human stays in the loop.
2. **Accountability.** Someone must be on call, sign off, or answer to a regulator or customer. Models cannot be fired or sued, so organisations keep humans accountable.
3. **Context and relationships.** Knowing why the billing system is weird, or which VP will block the launch, is not in any training set.

### What the data says, carefully

- The US Bureau of Labor Statistics projects employment of software developers, QA analysts and testers to grow **10% from 2025 to 2035**, much faster than average, with a 2025 median pay of about $134,000 (BLS Occupational Outlook Handbook, accessed December 2026). Projections are forecasts, not guarantees, and they predate any given hiring slump.
- Hiring in 2026 is uneven. The Pragmatic Engineer's May 2026 market report found top tech companies hiring roughly 20% more than a year earlier (TrueUp data), US and UK software postings up year over year, Germany and France down, and AI engineering listings 50-100% higher at many large companies. Postings were still below the 2021 peak.
- Indeed Hiring Lab's January 2026 update described postings that mention AI growing even amid weak overall hiring.
- Forward-deployed engineer (FDE) demand is reported to be rising sharply. A July 2026 TechCrunch report on a Christian & Timbers study cites very large projected growth; treat the specific multipliers as vendor-study estimates from a small base, not forecasts to bank on.
- Entry-level is the weak spot. A Stanford Digital Economy Lab working paper (August 2025, "Canaries in the Coal Mine") reported relative employment declines for early-career workers in the most AI-exposed occupations such as software development. This is one study with contested interpretation, but it is a reason to plan, not panic.

> **Note:** Numbers in labour-market articles date quickly. Re-check the primary sources (BLS, Indeed Hiring Lab, LinkedIn Economic Graph) before you make a big decision.

### The roles

```mermaid
flowchart TD
  A["Your current role: software engineer"] --> B["Build AI products: AI engineer"]
  A --> C["Run and protect systems"]
  A --> D["Work with customers and business"]
  A --> E["Lead technically or people"]
  C --> C1["Platform / infra"]
  C --> C2["SRE"]
  C --> C3["Security"]
  C --> C4["Data engineer"]
  D --> D1["Forward-deployed / solutions"]
  D --> D2["Developer relations"]
  D --> D3["Technical PM"]
  E --> E1["Staff+ engineer"]
  E --> E2["Engineering manager"]
```

#### AI / ML engineer

**What it is.** Builds products on top of models: retrieval-augmented generation (RAG), agents, evaluation harnesses, fine-tuning, serving and cost control. "ML engineer" leans toward training and pipelines; "AI engineer" leans toward applying existing models via APIs.
**Needs.** Strong backend skills, evals and testing of non-deterministic systems, vector search, latency and cost tuning, basic statistics. Deep maths is needed for research roles, not for most applied roles.
**Why resilient.** Demand is currently high, but the role itself is changing fast and attracts many entrants, so competitive moat is *evals, reliability and domain knowledge*, not prompt tricks.
**Entry path.** Ship a small RAG or agent project with a real evaluation set; see [[ai-leverage-skill]] and the ai-engineering roadmap.

#### Platform / infrastructure engineer

**What it is.** Builds the internal paved road: CI/CD, Kubernetes, developer environments, cloud cost, observability. Its customers are other engineers.
**Needs.** Linux, networking, containers, IaC (Terraform), cloud provider depth, product sense for internal tools.
**Why resilient.** AI increases the volume of code shipped, which increases load on pipelines, review, and runtime. Someone must keep the road safe.
**Entry path.** Own your team's deploy pipeline; see [[production-ownership]].

#### Site reliability engineer (SRE)

**What it is.** Applies software engineering to operations: SLOs, error budgets, incident response, capacity planning, automation of toil (as defined in Google's SRE book).
**Needs.** Debugging distributed systems, observability, on-call discipline, postmortem writing.
**Why resilient.** Production failures are where accountability and context concentrate. AI helps triage but humans make risky calls at 3am.
**Entry path.** Volunteer for on-call and write blameless postmortems.

#### Security engineer

**What it is.** Application security, cloud security, detection and response, or security architecture.
**Needs.** Threat modelling, OWASP-class vulnerabilities (see [[software-engineering/owasp-top-10]]), identity and access, cryptography basics, secure code review.
**Why resilient.** AI both widens the attack surface (generated code, prompt injection, agent permissions) and speeds attackers. Adversarial settings need judgement.
**Entry path.** Threat-model your own service; get comfortable reviewing AI-generated diffs for security flaws.

#### Data engineer

**What it is.** Builds reliable pipelines, warehouses and lakehouses that feed analytics and models.
**Needs.** SQL at depth, orchestration (Airflow-style), streaming, data modelling, data quality and governance.
**Why resilient.** Model quality is bounded by data quality. Most enterprise AI projects stall on messy data, not on model choice.
**Entry path.** Own a pipeline end to end with tests and freshness alerts.

#### Forward-deployed / solutions engineer

**What it is.** Embeds with customers to integrate and customise products, often AI products. Forward-deployed engineers (FDEs) write production code at the customer; solutions engineers (SEs) lean pre-sales with demos and proofs of concept. Palantir popularised the FDE model.
**Needs.** Full-stack ability, fast learning of a customer's domain, communication, comfort with ambiguity and travel.
**Why resilient.** The bottleneck of AI adoption is integration into messy real organisations.
**Caution.** Titles are inconsistent; some "FDE" roles are consulting with a new name. Ask what percent is coding versus meetings.

#### Staff+ engineer

**What it is.** Senior individual contributor (IC) path: staff, principal, distinguished. Sets technical direction across teams. See [[leadership-influence]].
**Needs.** Architecture judgement, writing, influence without authority, sponsorship of projects.
**Why resilient.** The scarce skill is deciding what is worth building and aligning many people. Code volume is not the lever.

#### Engineering manager

**What it is.** Responsible for a team's output, hiring, growth and performance.
**Needs.** Feedback, hiring, prioritisation, conflict handling, budgeting.
**Why resilient and why not.** People work is human, but flatter org structures mean fewer manager seats. It is a competitive path; do not treat it as a safe harbour.

#### Developer relations (DevRel)

**What it is.** Helps external developers succeed with a product: docs, samples, talks, community, feedback to product.
**Needs.** Credible engineering, teaching, writing, public presence. See [[personal-brand-open-source]].
**Why resilient and why not.** Trust and community are human; but marketing budgets are cyclical and AI makes generic content cheap, so only distinctive, experienced voices stand out.

#### Technical product manager (TPM / technical PM)

**What it is.** Defines what to build for technical products (APIs, platforms). A **technical program manager** is a related but different role that coordinates delivery across teams.
**Needs.** Problem framing, user research, metrics, trade-off communication. See [[problem-framing-product-thinking]].
**Why resilient.** Deciding the problem is the part AI cannot own. Barrier: PM roles are scarce and often require product track record.

### Comparison

| Role | Core value | Typical background | Coding share | AI exposure of daily tasks | Entry difficulty |
| --- | --- | --- | --- | --- | --- |
| AI/ML engineer | Reliable AI features | Backend + ML basics | High | High, but you build the tools | Medium-high, crowded |
| Platform/infra | Productivity of other engineers | DevOps, backend | Medium-high | Medium | Medium |
| SRE | Reliability under load | Backend, ops | Medium | Medium (triage assist) | Medium |
| Security | Risk reduction | Backend, netsec | Medium | Medium | Medium-high |
| Data engineer | Trustworthy data | SQL, backend | High | Medium-high | Medium |
| Forward-deployed/SE | Customer outcomes | Full-stack | Medium-high (FDE), low (SE) | Medium | Medium |
| Staff+ IC | Direction and leverage | Senior engineer | Medium | Medium | High, needs track record |
| Eng manager | Team output and growth | Senior engineer | Low | Low-medium | High, few seats |
| DevRel | Developer trust | Engineer + writer | Low-medium | High (content) | High, subjective |
| Technical PM | What to build | Engineer or PM | Low | Medium | High |

## Example

### Example 1: a 12-month role-move plan

Scenario: a backend engineer with 3 years of experience wants to move toward SRE/platform without leaving the company.

```text
Months 1-3   Join on-call rotation. Write 3 blameless postmortems.
Months 4-6   Define SLOs for one service. Add dashboards and alerts that page on SLO burn.
Months 7-9   Own the CI pipeline. Cut median build time with measurable before/after numbers.
Months 10-12 Present a cost or reliability win to leadership. Ask for a platform-team transfer.
```

The artefact at each stage (postmortems, SLO doc, build-time numbers) is also interview evidence.

### Example 2: role fit checklist

```text
For each target role, score 1-5:
[ ] I enjoy the daily work (read 5 real job descriptions + talk to 2 people in the role)
[ ] I have 2+ adjacent skills already
[ ] I can build 1 portfolio artefact in 6 weeks
[ ] Hiring demand in my region: count postings on 3 sites this week
[ ] Compensation floor acceptable (check levels.fyi-style data and local sources)
Pick the role with the highest total, not the most hyped title.
```

### Example 3: reading a job description for real content

```text
Posting: "Forward Deployed AI Engineer"
Red flags: "client-facing" with no mention of code ownership; 80% travel; no named product.
Green flags: owns integrations in production; named stack; engineering manager from engineering.
Question to ask: "What was shipped by the last person in this role in their first 90 days?"
```

## Pitfalls

- Chasing a title because it is trending. Hype cycles reverse; pick roles whose daily work you can tolerate for years.
- Assuming management is a safe fallback. Seats are limited and the path needs real people skills, not just tenure.
- Treating "AI engineer" as only prompt writing. Hiring bars emphasise evals, reliability, latency, cost and data handling.
- Quoting reported growth multiples (such as FDE demand percentages) without noting they come from small bases and vendor studies.
- Ignoring geography. The market in the US, India, Europe and remote roles differs a lot; check local postings.
- Switching roles with no evidence. A pivot needs an artefact or internal track record, not a certificate alone.
- Neglecting fundamentals. Every role above still assumes you can read code, debug and reason about systems.

> **Note:** Resilience is a property of what you do inside a role, not of the job title. An SRE who only copy-pastes runbooks is as exposed as a developer who only copy-pastes tickets.

## Revision questions

<details>
<summary>Which characteristics make a software-adjacent role harder for AI to replace?</summary>

High verification cost of outputs, human accountability (on-call, sign-off, regulation), dependence on organisational context and relationships, and work in adversarial or ambiguous settings. Roles scoring high on several of these (SRE, security, forward-deployed, staff+) are more resilient than roles that are mostly spec-to-code translation.

</details>

<details>
<summary>What does the BLS project for software developer employment, and how should you treat that number?</summary>

About 10% growth from 2025 to 2035, much faster than average, per the BLS Occupational Outlook Handbook. It is a long-range forecast of national employment, not a hiring guarantee. It does not describe junior hiring conditions in a given year or in your region, so combine it with current postings data.

</details>

<details>
<summary>How do an AI engineer and an ML engineer differ?</summary>

ML engineers typically focus on training, feature pipelines and model serving. AI engineers typically build applications on top of existing foundation models: retrieval, agents, evals, guardrails, cost and latency. Titles overlap across companies, so read the posting.

</details>

<details>
<summary>What is a forward-deployed engineer and what should you check before taking such a role?</summary>

An engineer embedded with customers to integrate and customise a product, popularised by Palantir and now common at AI labs and consultancies. Check the coding share, who owns the code after delivery, travel expectations, and whether the role is an engineering role or consulting under a new name.

</details>

<details>
<summary>You are a backend engineer worried about AI. How would you decide which role to move toward?</summary>

List adjacent skills, sample real job descriptions, talk to people in the role, check demand locally, and pick one where you can create a visible artefact within about six weeks (a postmortem series, an eval harness, a threat model). Then move your time share toward it inside your current job before switching employers.

</details>

## Related

- [[ai-and-the-job-market]] for the broader labour-market picture
- [[durable-skills-map]] for the skills that transfer between all of these roles
- [[ai-leverage-skill]] for using AI as a multiplier in any role
- [[production-ownership]] for the SRE and platform mindset
- [[leadership-influence]] for the staff+ and management paths
- [[career-strategy-negotiation]] for levelling and moving between roles
- [[software-engineering/owasp-top-10]] for the security baseline
