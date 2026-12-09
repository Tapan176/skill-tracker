---
title: "Leadership and influence without authority"
summary: "How engineers lead without managing: mentoring, stakeholder management, driving cross-team projects, the staff-plus path and its archetypes, and giving and receiving feedback, with templates you can reuse."
parent: null
order: 60
level: intermediate
tags: [career, leadership, communication]
updated: 2026-12-08
sources:
  - https://lethain.com/staff-engineer-archetypes/
  - https://staffeng.com/guides/staff-archetypes/
  - https://handbook.gitlab.com/handbook/engineering/careers/ic-leadership/
  - https://www.radicalcandor.com/our-approach/
  - https://www.bls.gov/ooh/management/computer-and-information-systems-managers.htm
---

## TL;DR

**Leadership** in engineering means getting good outcomes through other people, with or without a manager title. Most senior work is done through **influence without authority**: earning trust, writing things down, aligning stakeholders and making the right thing the easy thing for others. As code generation gets cheaper, the scarce skill is coordinating humans and agents around the right problem, so this is one of the most durable skills you can build.

## Core idea

### Authority, influence and trust

**Authority** is the formal right to make people do things (a manager can assign work). **Influence** is changing what others decide or do without that right. At the senior levels you rarely have authority over the people whose cooperation you need: another team owns the service you depend on, a product manager owns the roadmap, a security team owns the review.

Influence is built from four ingredients:

| Ingredient | What it means | How you build it |
| --- | --- | --- |
| **Credibility** | People believe your technical judgement | Ship reliably, admit mistakes, be right more than wrong, write clear postmortems |
| **Relationships** | People know you and assume good intent | Regular 1:1s with peers, help before you need help |
| **Clarity** | Your ask is easy to understand and act on | One-pagers, explicit decisions and deadlines, see [[communication-for-engineers]] |
| **Alignment of incentives** | The other party gains something | Learn what their team is measured on, frame your ask in their terms |

### The ladder: scope grows, not just skill

Most companies split the career into an **IC** (individual contributor) track and a **management** track. The IC track usually runs roughly: junior, mid, senior, then **staff-plus** (staff, senior staff, principal, sometimes distinguished). Names and level numbers vary by company, but the pattern is stable: each step increases **scope** (the size and ambiguity of problems you own) and the number of people whose work you multiply.

```mermaid
flowchart LR
  J["Junior: tasks"] --> M["Mid: features"]
  M --> S["Senior: projects, mentoring"]
  S --> ST["Staff: cross-team problems"]
  S --> EM["Engineering manager: people and delivery"]
  ST --> P["Principal: org or company scope"]
  EM --> D["Director: several teams"]
  ST -. "can switch" .- EM
```

The senior to staff gap is where many engineers stall, because the job stops being "do the assigned work very well" and becomes "find and frame the work that matters, and get several teams to do it".

### Mentoring and sponsoring

- **Mentoring**: sharing knowledge and advice so someone else grows. Good mentoring is mostly asking questions, not giving answers.
- **Coaching**: helping someone reach their own solution on a concrete skill.
- **Sponsoring**: using your standing to create opportunities for someone (recommending them for a project, naming them in a meeting). Sponsorship often moves careers more than advice does.

A practical mentoring loop for a junior engineer:

1. Agree on one goal for the next quarter (for example "lead a small feature end to end").
2. Review their design before they code, not after, and ask "what would you do if X failed?".
3. Let them present their own work; do not take over in the meeting.
4. Give specific feedback within a day while the memory is fresh.
5. Share your own mistakes; it lowers the cost of asking for help.

With AI tools in the loop, mentoring also covers **how** to use them: asking juniors to explain generated code line by line, reviewing prompts and verification steps, and making sure they still build debugging skill. See [[ai-leverage-skill]] and [[ai-productivity/reviewing-ai-code|reviewing AI code]].

### Stakeholder management

A **stakeholder** is anyone affected by or able to affect your work: product managers, designers, other engineering teams, security, support, finance, customers. Stakeholder management is making sure none of them is surprised.

A simple mapping method is the **power and interest grid**:

```mermaid
flowchart TB
  subgraph HighPower["High power"]
    A["Keep satisfied: consult early, brief often"]
    B["Manage closely: co-design, weekly updates"]
  end
  subgraph LowPower["Low power"]
    C["Monitor: occasional update"]
    D["Keep informed: changelog, demo"]
  end
```

Habits that work:

- **Surface bad news early.** A delay reported at 20% of the timeline is a re-plan; at 95% it is a crisis.
- **No surprises rule**: before any decision reaches a wider audience, the people it affects have already heard it privately.
- **Translate**: say "this cuts checkout failures from 3% to 1%, about X orders a week" instead of "we migrated the retry queue". See [[business-literacy]].
- **Write down decisions** with owner, date and rationale so disagreements are about content, not memory.

### Driving a cross-team project

The skeleton of leading something that no manager has assigned to you:

```mermaid
flowchart LR
  P["Problem and evidence"] --> O["One-pager and options"]
  O --> R["Review with owners"]
  R --> D["Decision recorded"]
  D --> X["Milestones and DRIs"]
  X --> U["Regular updates"]
  U --> C["Close: measure, retro"]
```

- **DRI** (directly responsible individual) is the one named person accountable for each piece. "The team" is not a DRI.
- Use an **RFC** or **design doc** to collect objections cheaply, in writing, before code exists. See [[systems-thinking-judgement]] for ADRs.
- Define a **smallest useful first slice** that proves value in weeks, so sceptics have evidence.
- Run the project's **risk register**: top three things that could kill it, owner for each.
- Credit others publicly. People help again when credited.

### Staff-plus archetypes

Will Larson's research on staff engineers (documented at staffeng.com) describes four common shapes of staff-plus work. Treat them as descriptions, not job titles; people move between them as the organisation's needs change.

| Archetype | What they do | Typical signal | Risk |
| --- | --- | --- | --- |
| **Tech lead** | Guides the approach of one team or area, pairs with a manager | Team ships well, consistent designs | Becoming a bottleneck for decisions |
| **Architect** | Owns direction and quality of a critical domain across teams | Standards, reference designs, hard trade-offs resolved | Detached from code reality, "ivory tower" |
| **Solver** | Parachutes into the hardest problems and fixes them, then leaves | Rescues, migrations, performance crises | Not building others' capability |
| **Right hand** | Extends a senior executive's attention, runs initiatives for them | Org-level projects, organisational fluency | Dependent on one sponsor |

Staff-plus work is also commonly described as three activities: set direction, make others better (**force multiplication**), and keep technical quality high. It rarely includes more raw code output than a good senior writes; AI has made that even less of a differentiator.

### Manager or IC?

Management is a different job, not a promotion: you trade hands-on output for hiring, performance conversations, planning and unblocking. US Bureau of Labor Statistics occupational outlook pages list computer and information systems managers as a separate occupation from developers; check the current page for latest pay and growth figures rather than relying on a quoted number. Many engineers try management for one to two years and return to IC; good companies support that swing. Decide by which daily work gives you energy, not by title.

### Feedback

**Feedback** is information about the effect of someone's behaviour. The popular **Radical Candor** model puts feedback on two axes: care personally and challenge directly. Caring without challenging is ruinous empathy; challenging without caring is obnoxious aggression.

A usable structure is **SBI**:

- **Situation**: when and where.
- **Behaviour**: what you observed, factually.
- **Impact**: the effect on you, the team or the goal.

Receiving feedback well is a skill too: listen, ask for a concrete example, thank the person, take time before replying, then decide what to change. Seek it actively: "What is one thing I could do differently in design reviews?" gets better answers than "any feedback?".

## Explained simply

Imagine a neighbourhood where nobody is your boss but you want a new crossing built on the main road. You cannot order the council. Instead you collect accident data, ask neighbours to sign, talk to the councillor privately before the public meeting, offer a cheap trial version and thank everyone in the newspaper afterwards. That is influence without authority: evidence, relationships, an easy yes, and credit.

Mentoring is similar to teaching someone to cycle: you run alongside holding the seat at first, then let go before they feel ready, and you do not grab the handlebars the moment they wobble.

## Example

### Example 1: a one-pager to start a cross-team project

```markdown
# Proposal: Single retry policy for all internal HTTP clients

Author: <you>   DRI: <you>   Status: Draft   Decision date: <2 weeks out>

## Problem (with evidence)
- 4 of the last 6 incidents involved retry storms (links to postmortems).
- Each of 9 services implements retries differently.

## Goal and non-goals
Goal: halve retry-related incidents in 2 quarters.
Non-goal: replacing the service mesh.

## Options
A. Shared library   B. Mesh policy   C. Do nothing
(each: cost, risk, who is affected)

## Recommendation
A, rolled out to 2 pilot services first.

## Who needs to agree
Platform team (owner of library), Payments (largest caller), SRE.

## Risks
1. Teams do not adopt: mitigate with codemod and migration help.
2. Hidden behaviour changes: canary and metrics.

## Ask
Approve a 3-week pilot. Reply by <date> with objections.
```

### Example 2: feedback using SBI

Weak: "Your PRs are too big."

Strong: "On Tuesday's checkout PR (situation) there were 1,800 changed lines in one commit (behaviour). Two reviewers approved without comments and a bug shipped in the discount path (impact). Could we split changes into reviewable pieces next time? Happy to pair on how to slice it."

### Example 3: a status update that avoids surprises

```text
Project X weekly update (status: AMBER)
Done: pilot on service A, error rate down 40% (illustrative number)
Next: onboard service B by Friday
Risk: service C team lacks capacity until the 20th.
  Mitigation: I will open the migration PR for them; need your OK by Thursday.
Decision needed from you: approve pilot extension, one week.
```

Note the structure: status colour, result, next step, the one risk, and an explicit ask with a date.

## Pitfalls

- **Waiting for permission.** Staff-plus work rarely arrives as a ticket. Write the proposal and invite correction instead.
- **Being right but ignored.** A correct design pushed in a hostile review loses to a worse design with allies. Pre-wire decisions in 1:1s.
- **Hero mode.** Solving everything yourself feels productive but caps your impact; aim to leave behind people, docs and tools.
- **Vague asks.** "Can someone look at this?" gets no response. Name a person, a deliverable and a date.
- **Feedback delayed for months.** Saving it for the annual review makes it unfair and useless.
- **Confusing title with scope.** Titles lag behaviour; get the scope first, ask the manager to write the expectations down.
- **Letting AI output replace coaching.** Juniors who only paste generated code stop learning; ask for explanations and tests.

> **Note:** Influence is built before you need it. The engineer who has helped five teams over a year gets a yes on a hard request in one message; a stranger gets a meeting invite ignored.

## Revision questions

<details>
<summary>How do you get another team to prioritise your request when you have no authority over them?</summary>

Understand their goals and constraints first, show evidence of the problem in their terms, offer the smallest possible ask (or do the work yourself via a PR), pre-align privately before any group meeting, agree who is the DRI and by when, and escalate through managers only after trying direct collaboration, with the facts and options written down.

</details>

<details>
<summary>What does the jump from senior to staff engineer actually change?</summary>

Scope and ambiguity. A senior executes well-defined projects; a staff-plus engineer identifies which problems matter, frames them, aligns several teams and multiplies others' output. Evidence of impact beyond your own team (direction set, standards adopted, other engineers grown) matters more than personal code volume.

</details>

<details>
<summary>Name the four staff archetypes and one risk of each.</summary>

Tech lead (becomes a decision bottleneck), architect (loses touch with code reality), solver (does not build others' capability), right hand (depends on a single executive sponsor). They are modes of work, not titles, and people shift between them.

</details>

<details>
<summary>Give an example of effective feedback and the structure behind it.</summary>

SBI: Situation, Behaviour, Impact. "In yesterday's incident review (S) you interrupted two teammates (B), so we missed the on-call's key detail (I)." It is specific, observable and tied to impact, then followed by a question or a suggestion, not a judgement of character.

</details>

<details>
<summary>What is the difference between mentoring and sponsoring?</summary>

Mentoring is advice and guidance to help someone grow. Sponsoring is spending your reputation to open doors: recommending them for high-visibility work or promotion. Sponsorship usually has a larger effect on advancement, especially for people with less access to senior networks.

</details>

<details>
<summary>When should an engineer choose management, and what is the cost?</summary>

When they find energy in hiring, coaching, planning and unblocking more than in building directly. The cost is less hands-on time and a skill set (people, budgeting, performance management) that must be learned from scratch. Moving back to IC later is normal at many companies.

</details>

## Related

- [[communication-for-engineers]] for writing and speaking skills that influence depends on
- [[career-strategy-negotiation]] for how scope, levels and promotions map to pay
- [[ai-resilient-roles]] for staff, manager and other roles that stay in demand
- [[durable-skills-map]] for where leadership fits among all durable skills
- [[systems-thinking-judgement]] for ADRs and trade-off analysis used in design reviews
- [[software-engineering/code-review-collaboration]] for day-to-day collaboration practices
- [[software-engineering/behavioral-interviews]] for turning leadership stories into interview answers
