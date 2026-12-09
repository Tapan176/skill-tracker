---
title: "Resume, portfolio and job search"
summary: "Write an impact-focused engineering resume, choose portfolio projects and GitHub signals, understand ATS, referrals and application channels, run a tracked job search, and handle offers and negotiation basics."
parent: swe-interview-prep
order: 20
level: beginner
tags: [resume, job-search, portfolio, negotiation]
updated: 2026-12-09
sources:
  - https://www.techinterviewhandbook.org/resume/
  - https://www.techinterviewhandbook.org/negotiation/
  - https://www.levels.fyi/
  - https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
  - https://www.linkedin.com/help/linkedin/answer/a507663
---

## TL;DR

A good engineering resume is one page of **impact bullets** ("did X, measured by Y, by doing Z"), real projects with working demos, and a clean GitHub. Most hires come through **referrals** and direct outreach more than cold applications, so build relationships while applying widely, track everything in a spreadsheet, and when an offer arrives, negotiate politely using data and competing offers.

## Explained simply

### The problem, before any jargon

Imagine you are a decent engineer, and you send 100 applications. Nobody replies. Is your skill the problem? Usually not. The problem is that a company gets hundreds of applications for one job, and the first look at yours lasts maybe 6 to 30 seconds. Nobody has time to dig for your best work. If it is not visible at a glance, it does not exist.

So a resume is not a life story or a list of duties. It has exactly one job: **win a conversation**, the first call with a recruiter. Everything else on this page (projects, GitHub, referrals, tracking) exists to support that one job, and then to help you handle the offer that follows.

### The picture to keep in your head

Think of the whole process as running a small shop that sells one product: you.

- The **resume** is the shop window. Passers-by decide in seconds whether to walk in. A window with a clear sign and your best goods works. A window crammed with everything you own does not.
- A **bullet** is one price tag: "I did this, it made things this much better, here is how." A tag that says only "stuff" tells nobody anything.
- **Projects** and **GitHub** are the sample table inside the door. Visitors can touch and taste the goods and see they are real.
- A **referral** is a friend of the shop owner walking a customer in. Same shop, same goods, but the customer is treated as a guest, not a stranger.
- The **tracking spreadsheet** is your sales ledger. It tells you where customers drop off, so you fix the right thing.

Two more terms. An **ATS** (applicant tracking system, such as Greenhouse, Lever or Workday) is software that stores every application and lets recruiters search it by keyword. So your resume has two readers: a parser that wants plain structure and the right words, and a tired human who wants the impact visible fast. Where the analogy breaks: a shop can invent its own prices, but your numbers must be true, because an interviewer will ask how you measured them.

### Step by step: turning a weak bullet into a strong one

Meet Dana, a backend developer with two years of experience. Her resume says: "Worked on the backend of the payments app." Here is how she fixes it using the **XYZ formula**: "Accomplished [X], as measured by [Y], by doing [Z]."

1. **Find the outcome (X).** What got better because of her work? She remembers the payment API used to be slow. X = "made the payment API faster."
2. **Find the measure (Y).** How slow, and how fast after? She checks her monitoring: the 95th percentile response time (p95, meaning 95 percent of requests were faster than this) went from 900 ms to 180 ms. That is a number.
3. **Find the method (Z).** What did she actually do? She added Redis caching and fixed repeated database queries (called N+1 queries, where the code runs one query per item instead of one query for all).
4. **Add scale.** The API served about 2 million requests a day. Scale tells the reader how big the job was.
5. **Start with a strong verb and join it up.** "Cut payment API p95 latency from 900 ms to 180 ms by adding Redis caching and fixing N+1 queries, serving about 2M requests/day."

The same trick works without work experience. If you have no real metrics, use honest proxies: users, requests, team size, hours saved. Never invent a number you cannot defend. Check the arithmetic too: 900 ms to 180 ms is an 80 percent cut, so say "80%" if you use a percentage.

### What goes on the page, and what stays off

Keep it to one page unless you have many years of experience. Use one column, standard headings (Experience, Projects, Skills, Education), a standard font and a PDF file. Leave out photos, tables, text boxes and skill-rating bars, because parsers read them badly. The usual order is: header with contact links, experience (or projects first if you are a student), two or three projects, a skills list, then education.

List only skills you can discuss. Anything on your resume is fair game for a question. Tailor it per job: copy the important words from the job description into your bullets where they are honestly true, and put the most relevant bullets first. Keep a long master resume and cut a one-page version from it each time.

### Projects and GitHub: proof, not claims

A project convinces when a stranger can verify it in two minutes: a live demo link, a README that states the problem, the design and the trade-offs, some tests, and honest limitations. Two or three deeper projects beat ten tutorial copies. On GitHub, pin four to six repositories, write clear READMEs, and never commit secrets (use environment variables and a `.gitignore`). If a key ever leaked, rotate it.

### Where jobs actually come from

Cold applications on job boards are the highest volume and the lowest response. **Referrals** (an employee submits you through an internal system) convert far better. To ask for one, message someone you have genuinely spoken to, include the role link, your resume, and two lines on why you fit, and make it easy to say no. Direct outreach to a recruiter or engineer with a link and a clear ask also works. Communities, meetups and open source are slow but compound.

### Running the search like a funnel

Keep a spreadsheet: company, role, link, date applied, channel, contact, status, next action date, notes. Follow up after 5 to 7 days. Then measure your own funnel: applications, then recruiter screens, then interviews, then offers. The weakest step tells you what to fix. No screens means the resume or targeting is the problem. Screens but no offers means practise interviews. Apply to practice-tier companies first so your dream-company interviews come after you are warmed up.

### When an offer arrives

An offer has parts: **base salary**, **bonus**, **equity** (shares or options that **vest**, meaning you earn them gradually, sometimes after a **cliff** before any vest), a **sign-on bonus** and benefits. Compare total compensation per year, not base alone. Be warm, say thanks, then ask politely whether there is flexibility. Avoid giving the first number early if you can. Competing offers are your strongest leverage, and you should get everything in writing before you resign.

### How you will use this

- Before applying: rewrite each bullet until it has a verb, a number and a method.
- Before sending: mirror two or three keywords from the posting, export to PDF, proofread dates.
- Weekly: update the tracker, send follow-ups, ask one person for a warm introduction.
- When stuck: look at your funnel numbers and fix the weakest step, not the one you like fixing.

## Core idea

### What a resume is for

A resume has one job: win a conversation (the recruiter screen). A recruiter spends roughly 6-30 seconds on the first pass, and many companies first run it through an **ATS** (applicant tracking system, such as Greenhouse, Lever, Workday), which stores your application and lets recruiters search by keywords. Write for two readers: a parser (plain structure, standard headings, keywords from the job description) and a busy human (impact visible at a glance).

### Resume format types

| Format | What it is | Use when |
| --- | --- | --- |
| Reverse-chronological | Experience listed newest first | Default for almost everyone with work history |
| Functional | Grouped by skills, little dates | Rarely recommended; recruiters distrust it and ATS may mis-parse |
| Hybrid (combination) | Skills summary plus chronological experience | Career changers, switching stacks |
| Student / new-grad | Education and projects first, then internships | No or little work experience |
| Academic CV | Publications, research, long | Research and PhD roles only |
| One-page vs two-page | One page up to about 5-8 years of experience; two pages only if every line earns its place | Keep it short |

Layout rules: single column, standard fonts, no photos, tables, text boxes or skill-rating bars (parsers handle them poorly), consistent date format, PDF unless the application says otherwise, filename like `FirstName-LastName-Resume.pdf`. In many countries (the US, Canada, the UK) omit photo, age, marital status and date of birth; in some others these are customary, so check local norms.

### Structure, in order

1. **Header**: name, email, phone, city, LinkedIn, GitHub, portfolio link.
2. **Summary** (optional, 2 lines, mainly for experienced candidates).
3. **Experience** (or **Projects** first for students): company, title, dates, 3-5 bullets each.
4. **Projects**: 2-3 strongest.
5. **Skills**: grouped (Languages, Frameworks, Data, Cloud/Tools); only what you can discuss.
6. **Education**: degree, school, year; GPA only if strong and early career.
7. **Extras**: open source, awards, publications, certifications relevant to the role.

### Writing impact bullets

Use the **XYZ formula** popularised by Google recruiters: "Accomplished [X] as measured by [Y], by doing [Z]." Start with a strong verb, include a number, show scope and technology.

| Weak | Strong |
| --- | --- |
| Worked on the backend of the payments app | Cut payment API p95 latency from 900 ms to 180 ms by adding Redis caching and fixing N+1 queries, serving about 2M requests/day |
| Responsible for testing | Raised unit-test coverage from 35% to 80% and reduced production defects by about a third by introducing CI quality gates |
| Built a chat app | Built a real-time chat app (React, Node, WebSockets, Postgres) supporting 500 concurrent users in load tests; deployed on AWS with GitHub Actions CI/CD |
| Helped the team with deployment | Automated deployments with Terraform and GitHub Actions, shrinking release time from 2 hours to 12 minutes |

No numbers? Estimate honestly, use ranges, or use scale proxies (users, requests, team size, lines migrated, hours saved). Never invent metrics you cannot defend in an interview.

Tailor: for each application, mirror the important keywords from the job description in your bullets and skills, reorder bullets so the most relevant are first. Keep a master resume with everything, and cut to a tailored one-page version.

### Projects and portfolio

Good projects prove you can build and ship. Prefer fewer, deeper projects over many tutorials.

| Project type | Shows | Example |
| --- | --- | --- |
| Full-stack app with real users | End-to-end ability, product sense | Habit tracker with auth, DB, deployment |
| Backend / API service | Design, databases, testing | URL shortener with rate limiting, metrics |
| Systems or infrastructure | Depth | Key-value store, load balancer, mini Redis |
| Open source contribution | Collaboration, reading real code | Merged PRs to a known library |
| Data / ML project | Data pipelines, evaluation | Recommender with offline evaluation |
| AI-powered application | Modern stack: LLM APIs, RAG, evals, agents | Support bot with retrieval and an eval suite (see [[ai-engineering/rag]]) |
| Tools and automation | Pragmatism | CLI that saves you hours weekly |
| Competitive programming / hackathons | Speed, teamwork | Ranking, hackathon win |

What makes a project convincing: a live demo link, a README with problem, architecture diagram, tech choices and trade-offs, tests, CI, and honest limitations. Interviewers will ask "why this design?", so know every part. Avoid tutorial clones with no changes (todo apps, weather apps) unless you add something original.

### GitHub and online presence

- Pin 4-6 repositories with clear READMEs, descriptions and topics.
- Commit regularly with meaningful messages; green squares are not the goal, quality is.
- Keep secrets out of repos (use environment variables, `.gitignore`, and rotate anything leaked).
- Profile README with a short bio and links.
- LinkedIn: headline with role and stack, About section, same facts as the resume, recommendations, an open-to-work setting if appropriate.
- Optional: a blog or notes site; writing about what you build is a strong signal. See [[career/personal-brand-open-source]].

### Where jobs come from

| Channel | Notes |
| --- | --- |
| Referrals | Highest conversion; employees submit you through an internal system; ask people you have actually talked to |
| Direct outreach to recruiters or engineers | Short, specific message with a link and a clear ask |
| Company career pages | Apply directly; often better than aggregators |
| Job boards (LinkedIn, Indeed, Wellfound for startups, Naukri in India, Otta-style curated boards) | High volume, low response; apply fast to fresh postings |
| Campus placement and hackathons | Large pipelines for students |
| Recruiting agencies / staffing | Useful for contract roles; never pay candidate fees |
| Communities, meetups, open source | Slow but compounding |
| Hiring posts (for example monthly "Who is hiring" threads) | Small companies, direct to founders |
| Freelance and contract platforms | Bridge income, build portfolio |

How to ask for a referral: message someone you have some connection with, say what role (link) you are applying for, attach your resume, give two lines on why you fit, and make it easy to say no. Thank them regardless of outcome.

### A tracked search process

```mermaid
flowchart LR
  A["Target list: 30 to 50 companies"] --> B["Tailor resume and message"]
  B --> C["Apply plus referral or outreach"]
  C --> D["Track in spreadsheet"]
  D --> E["Follow up after 5 to 7 days"]
  E --> F["Interview and debrief notes"]
  F --> G["Offer: compare and negotiate"]
```

Keep a sheet with: company, role, link, date applied, channel, contact, status, next action date, notes. Tier your list: tier 1 dream companies, tier 2 good fits, tier 3 practice. Apply to tier 3 first for interview practice. A common pattern is 10-20 targeted applications per week early on; conversion rates vary hugely, so measure your own funnel (applications to screens to onsites to offers) and fix the weakest step: resume if no screens, interview practice if no offers.

### Offers and negotiation basics

Compensation has parts: **base salary**, **bonus**, **equity** (RSUs or options with a **vesting** schedule and sometimes a **cliff**), **sign-on bonus**, benefits, and in some countries retirement contributions. Compare **total compensation** per year, not just base, and consider cost of living, growth, team and stability.

Principles:

- **Do not give the first number** if you can avoid it. When asked early, say you are flexible and want to learn about the role; if pressed, give a researched range from sources such as Levels.fyi, Glassdoor and peers. Some regions legally restrict asking about salary history.
- **Always negotiate** politely; a reasonable counter rarely loses an offer. Be warm, thank them, express enthusiasm, then ask: "Based on my research and the scope, I was hoping for X. Is there flexibility?"
- **Leverage** comes from competing offers and demonstrated demand; time your processes so offers land together, and ask for extra time politely.
- **Negotiate multiple levers**: base, sign-on, equity, level (title), start date, remote or hybrid, learning budget, relocation.
- **Get everything in writing** before resigning; check notice period, non-compete and IP clauses.
- **Be honest**: do not invent offers.

See [[career/career-strategy-negotiation]] for deeper strategy.

## Example

### Before and after a resume section

```
BEFORE
Backend Developer, Acme (2023-2025)
- Worked on APIs
- Fixed bugs
- Participated in code reviews

AFTER
Backend Developer, Acme (2023-2025)
- Designed 12 REST endpoints (Python, FastAPI, PostgreSQL) for an order service handling ~50k orders/day
- Cut checkout p95 latency 1.2s -> 300ms by adding an index and Redis cache-aside layer
- Led migration of 3 services to Docker and GitHub Actions, reducing deploy time from 40 to 8 minutes
- Mentored 2 new hires; reviewed ~120 pull requests, lowering post-release bugs by about 25%
```

### A referral request message

```
Hi Priya, we met at the Python meetup last month. I'm applying for the Backend Engineer role
at Orbit (link). I've spent two years building FastAPI services and recently cut checkout
latency by 75%. Would you be open to referring me? Resume attached; no worries at all
if it's not a fit. Happy to share a short summary you can forward.
```

### A job search tracker (CSV)

```csv
company,role,link,applied,channel,contact,status,next_action,notes
Orbit,Backend Eng,https://example.com/jobs/1,2026-12-08,referral,Priya,Screen booked,2026-12-12,Prep distributed systems Qs
Nimbus,SWE II,https://example.com/jobs/2,2026-12-08,careers page,,Applied,2026-12-15,Follow up if no reply
```

### Negotiation counter, script

```
"Thank you, I'm really excited about the role and the team. Based on my research for this level
and city, and my experience with X and Y, I was hoping for a base of 130k and a sign-on of 10k.
Is there flexibility there?"
```
(Numbers illustrative. Replace with your own researched figures and local currency.)

## Pitfalls

- **Duties instead of impact**. "Responsible for X" tells nothing; show result and scale.
- **Skill lists full of tools you cannot discuss**. Anything on the resume is fair game; remove or rate honestly.
- **Long, dense, multi-column or graphic resumes** that parsers misread.
- **Tutorial-clone projects** with no live demo, tests or README.
- **Spray-and-pray applications** with no tailoring or follow-up. Quality and referrals beat volume past a point.
- **Committing secrets** (API keys, `.env` files) to public GitHub repositories. Use environment variables and scan history; rotate anything that leaked.
- **Typos and inconsistent dates**. Proofread and ask a friend; use PDF export.
- **Accepting the first number** without any negotiation, or negotiating before you have an offer in writing.
- **Burning bridges** when leaving a job, or badmouthing employers in interviews.
- **Falling for scams**: real companies never charge candidates, ask for bank details before an offer, or interview only via chat apps for a "remote data entry" job.

> **Note:** Impact numbers must be true and defensible. If a bullet says "reduced latency 75%", expect to be asked how you measured it and what the baseline was.

## Revision questions

<details>
<summary>What makes a strong resume bullet for a software engineer?</summary>

It follows an impact structure such as XYZ: Accomplished X, measured by Y, by doing Z. It starts with a strong verb, includes technology and scale, and quantifies the outcome (latency, cost, users, time saved). It is specific and defensible in interview follow-ups.

</details>

<details>
<summary>What is an ATS and how does it change how you write a resume?</summary>

An applicant tracking system stores and searches applications. Use a single-column layout, standard headings, plain text-friendly formatting (no tables, text boxes or images), and keywords from the job description that honestly match your skills. Still write for the human who reads it afterwards.

</details>

<details>
<summary>How would you approach a job search if you have little experience?</summary>

Build two or three real projects with demos and READMEs, contribute to open source, polish the resume and GitHub, use internships and campus channels, ask for referrals through meetups and online communities, apply with tailored resumes, track a funnel in a spreadsheet and practise interviews in parallel, applying to practice-tier companies first.

</details>

<details>
<summary>An interviewer asks, "What are your salary expectations?" Early in the process. What do you say?</summary>

Defer if possible: say you want to understand the scope and level first and are confident of reaching a fair number. If pressed, give a researched range based on market data, anchored toward the upper-middle. After an offer, negotiate total compensation (base, equity, sign-on, level) and use competing offers as leverage.

</details>

<details>
<summary>How do referrals work and how do you ask for one?</summary>

An employee submits your application through an internal system, which typically moves it above the cold-application pile and sometimes gives the employee a bonus. Ask someone you have a genuine connection with; give the role link, your resume and two lines on fit, make declining easy and thank them either way.

</details>

## Related

- [[swe-interview-prep]] for the overall process and 12-week plan
- [[behavioral-interviews]] for converting your experience into interview stories
- [[git-advanced]] for a clean commit history and professional GitHub workflow
- [[career/personal-brand-open-source]] for building visibility and open source credibility
- [[career/career-strategy-negotiation]] for negotiation and long-term career strategy
- [[ai-productivity/ai-interview-prep]] for AI-assisted preparation
- [[career/ai-and-the-job-market]] for how AI changes the skills employers look for
