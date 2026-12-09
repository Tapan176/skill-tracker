---
title: "Leadership and influence without authority"
summary: "How engineers lead without managing: mentoring, stakeholder management, driving cross-team projects, the staff-plus path and its archetypes, and giving and receiving feedback, with templates you can reuse."
parent: null
order: 60
level: intermediate
tags: [career, leadership, communication]
updated: 2026-12-09
sources:
  - https://lethain.com/staff-engineer-archetypes/
  - https://staffeng.com/guides/staff-archetypes/
  - https://handbook.gitlab.com/handbook/engineering/careers/ic-leadership/
  - https://www.radicalcandor.com/our-approach/
  - https://www.bls.gov/ooh/management/computer-and-information-systems-managers.htm
---

## TL;DR

**Leadership** in engineering means getting good outcomes through other people, with or without a manager title. Most senior work is done through **influence without authority**: earning trust, writing things down, aligning stakeholders and making the right thing the easy thing for others. As code generation gets cheaper, the scarce skill is coordinating humans and agents around the right problem, so this is one of the most durable skills you can build.

## Explained simply

### The problem, before any jargon

Early in a career, work looks simple: someone gives you a task, you do it well, you are rewarded. As you grow senior, the important problems stop fitting inside your own team. The service you depend on belongs to another team. The roadmap belongs to a product manager. The security review belongs to a security team. You cannot order any of them to do anything.

Yet the senior job is exactly to get these people to move. **Leadership** in engineering means getting good outcomes through other people, with or without a manager title. The main tool is **influence**: changing what others decide or do without having formal power over them. (**Authority** is the formal right to assign work, like a manager has.) As AI makes writing code cheaper, the scarce skill becomes coordinating humans, and now agents, around the right problem.

### The picture to keep in your head

Imagine a neighbourhood where nobody is your boss, but you want a pedestrian crossing built on the main road. You cannot order the council. So you:

- collect accident data (**credibility**: evidence people can check),
- ask neighbours to sign a petition (**relationships** and support),
- talk to the councillor privately before the public meeting (**no surprises**),
- offer a cheap trial version with painted lines first (**an easy yes**, a small first slice),
- and thank everyone in the local paper afterwards (**credit**, so people help next time).

Every part maps to something you do at work: data, allies, private pre-conversations, a small first step and public credit. Where the analogy breaks: a neighbourhood vote ends once. At work you meet the same people again for years, so how you treated them last time is part of your evidence.

Mentoring is a second small picture. It is like teaching someone to ride a bike: you run alongside holding the seat, then let go before they feel ready, and you do not grab the handlebars the moment they wobble.

### The four ingredients of influence

- **Credibility:** people believe your technical judgement because you ship reliably, admit mistakes and write clear postmortems.
- **Relationships:** people know you and assume good intent, which comes from regular conversations and helping before you need help.
- **Clarity:** your request is easy to understand and act on (a one-page proposal, explicit decisions and deadlines). See [[communication-for-engineers]].
- **Aligned incentives:** the other side gains something. Learn what their team is measured on and frame your ask in their terms.

### Step by step: leading a cross-team change nobody assigned you

Scenario: three teams each have their own, slightly different retry code for payments. In this made-up scenario, checkout failures are 3% of attempts, and you suspect a shared approach could cut them to 1%. No manager has asked you to fix this.

1. **Problem and evidence.** You pull the data: 3% of checkout attempts fail, and most of those trace back to retry bugs. Numbers beat opinions.
2. **One-pager with options.** You write one page: the problem, who is affected, three options (do nothing, a shared library, a shared service), the trade-offs and your recommendation. A **design doc** or **RFC** (request for comments) lets people object cheaply in writing, before code exists.
3. **Talk privately first.** Before sharing widely, you meet each of the three team leads one-to-one. You ask what their team is measured on. The payments lead cares about incident counts, so you frame the change as fewer incidents. This is the "no surprises" rule: nobody should first hear about a decision that affects them in a group meeting.
4. **Review, then record the decision.** You run a review with the owners and write down the decision, owner and date, so later arguments are about content, not memory.
5. **Name a DRI for each piece.** A **DRI** (directly responsible individual) is the one named person accountable for a piece of work. "The team" is not a DRI.
6. **Define a smallest useful first slice.** One team adopts the shared library on one flow in a few weeks. Sceptics now have evidence instead of promises.
7. **Report bad news early.** If the first slice slips, you say so at 20% of the timeline, when it is a re-plan, not at 95%, when it is a crisis.
8. **Close the loop with credit.** You measure the result (say failures fall from 3% to 1%), share it, and name the people who did the work.

At no point did you have authority. You had evidence, relationships, clarity and an easy first step.

### Mentoring, sponsoring and feedback

- **Mentoring** shares knowledge so someone else grows. Good mentoring is mostly asking questions. A useful loop: agree one goal for the quarter, review their design before they code ("what would you do if X failed?"), let them present their own work, give specific feedback within a day, and share your own mistakes.
- **Sponsoring** means using your standing to create opportunities for someone, such as recommending them for a project. It often moves careers more than advice does.
- With AI tools, mentoring also covers how to use them: ask juniors to explain generated code line by line and keep building their own debugging skill. See [[ai-leverage-skill]].
- **Feedback** is information about the effect of someone's behaviour. A simple structure is **SBI**: the *Situation* (when and where), the *Behaviour* (what you observed, factually) and the *Impact* (the effect on the team or goal). Receive feedback by listening, asking for an example, thanking the person and taking time before replying.

### The career ladder in one paragraph

Most companies have an individual contributor (IC) track and a management track. The IC track runs roughly junior, mid, senior, then staff-plus (staff, principal). Each step grows **scope**: the size and ambiguity of the problems you own. The senior-to-staff gap is where many stall, because the job changes from "do assigned work very well" to "find and frame the work that matters and get several teams to do it". Management is a different job, not a promotion: you trade hands-on output for hiring, planning and unblocking. Many people try it for a year or two and return to IC. Choose by which daily work gives you energy, not by title. See [[career-strategy-negotiation]].

### How you will use this

- Before asking another team for something, learn what they are measured on and frame the ask that way.
- Write a one-pager before a meeting, and record the decision after it.
- Talk to affected people privately before a group decision.
- Name a DRI for every piece of a project, and credit others publicly.
- Report bad news early, with a proposed re-plan.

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
