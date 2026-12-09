---
title: "Evaluating LLM apps (evals)"
summary: "How to know whether a prompt, model or agent change actually helped: success criteria, test sets, code-graded and model-graded checks, rubrics, repeated trials, and an iterate-measure loop that replaces vibes with data."
parent: null
order: 60
level: intermediate
tags: [evals]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/introduction-to-evals
  - https://platform.claude.com/docs/en/test-and-evaluate/define-success
  - https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://platform.claude.com/docs/en/build-with-claude/batch-processing
---

## TL;DR

An **eval** is an automated test for an LLM feature: a set of realistic inputs, a way to grade each output, and a score you can compare across versions. Because LLM outputs vary and "looks good to me" on three examples is not evidence, you write success criteria first, build a test set (including edge cases), grade with code where possible and with a rubric-driven model grader where not, run several trials, and only ship a prompt or model change when the score goes up without regressions. Evals turn prompt engineering from guesswork into engineering.

## Explained simply

### The problem, before any jargon

You build a feature on top of a language model: say, sorting support tickets into categories. You try three messages, the answers look right, and you ship. A week later someone reports a wrong category, so you add a sentence to the prompt. That fixes their ticket. What you cannot see is that the same sentence broke two other kinds of ticket that used to work.

Ordinary software tests do not catch this well, for three reasons. The same input can produce different outputs on different runs. Many answers have no single correct text (there are many good summaries of one document). And a tiny prompt change can help one case while hurting others. So teams end up judging changes by gut feeling ("this feels better"), which is how features slowly get worse.

An **eval** replaces the gut feeling with a number: run the feature on many realistic inputs, check each output automatically, and compare the score before and after every change.

### The picture to keep in your head

Think of a cooking school deciding whether a new recipe goes on the cafeteria menu.

- First, it writes down what "good" means in checkable terms: "served hot, no nuts, ready in 15 minutes", not "tastes nice". These are **success criteria**.
- It picks the dishes and diners to try it on, including awkward ones (the diner with allergies, the order at closing time). That list is the **test set**. Each entry, one input plus what you need to judge it, is a **test case**.
- Some checks use instruments: a thermometer, a timer. In an eval these are **code graders**: plain code that checks an output, such as "is the label exactly `billing`?" or "is this valid JSON?".
- Some checks need a taster with a score sheet. That is a **model grader** (also called **LLM-as-judge**): a second model call that scores the output against a written **rubric**, a list of criteria and what passes each one.
- The head chef tastes a sample now and then to make sure the taster is not drifting. That is **human grading**, used to check that the model grader agrees with people.
- Each recipe change is cooked several times, because one batch might be lucky. Each run is a **trial**.
- The new recipe goes on the menu only if the score improves and no dish that used to pass now fails. A dish that used to pass and now fails is a **regression**.

### Step by step: improving a ticket classifier

This walks through the example on this page: a model sorts support messages into `billing`, `bug`, `feature_request` or `account`.

1. **Write the success criterion.** "Picks the correct one of 4 labels for at least 95% of messages." Measurable, unlike "classifies well".
2. **Build a test set.** Five messages with the correct label each (a real set would have 50 or more, mostly taken from real logs). One is deliberately tricky: "Refund my last invoice, the app froze during payment", labelled `billing`, though it also mentions a bug.
3. **Choose a grader.** The answer is a single label, so a code grader works: compare the output with the expected label, exactly.
4. **Run the baseline.** The first prompt gets 4 of 5 right: **80%**. The failure report says the tricky message came back as `bug`.
5. **Read the failure, not just the score.** The prompt never said what to do when a message fits two categories. That is the real problem.
6. **Make one change.** Add a rule: "If a message involves money (charges, refunds, invoices), choose billing even if a bug is mentioned."
7. **Rerun with several trials.** Three trials each. Old prompt: 80%, 80%, 80%. New prompt: 100%, 100%, 100%.
8. **Check for regressions.** No case that passed before now fails. Ship it, and add every future production mistake as a new test case.

Notice the scale of the evidence. With 5 cases, one case is 20 points. With 50 cases, one case is 2 points, so a move from 82% to 84% on 50 cases is a single test case and may just be noise. Before trusting a small gain, run more trials or more cases.

### Grading things that have no single right answer

For free text, such as a meeting summary, a code grader is too strict. The page's second example uses a model grader with three separate pass/fail criteria: does the summary mention every action item, is it under 60 words, and does it avoid facts not in the transcript. The judge is given the transcript and the expected action items, asked to explain its reasoning first, then return a fixed-format verdict. Splitting the rubric this way tells you *what* is wrong ("invented the word catering") instead of a vague "6 out of 10". Before relying on a judge, have people grade 30 to 50 outputs and check that the judge mostly agrees with them.

### Measuring luck: trials and pass@k

Because outputs vary, report more than one run. Two common summaries over k trials:

- **pass@k**: the case passed in *at least one* of k trials. Answers "can it ever do this?".
- **pass^k**: the case passed in *all* k trials. Answers "can I rely on it every time?".

A case that passes 2 of 3 trials counts for pass@3 but fails pass^3. For a feature real users depend on, pass^k is usually the one that matters.

### How you will use this

- Before changing a prompt or switching models, run the eval to get a baseline score.
- After the change, compare scores and list the cases that went from pass to fail.
- Use code graders for labels, extracted fields, JSON and generated code (run its tests); use a rubric-based model grader only for qualities like tone or faithfulness.
- Keep a **held-out** part of the test set that you never look at while tuning, so you do not tune the prompt to the test itself.
- Track cost and latency next to quality: 2% better at triple the price may be a worse product.
- For agents, grade the final outcome first (did the task really get done?), run each trial in a sandbox that resets, and then look at the steps taken.

## Core idea

### Why normal tests are not enough

Ordinary unit tests check that `add(2, 2) == 4`. LLM features are different:

- **Non-deterministic**: the same input can give different outputs.
- **Open-ended**: there are many correct summaries of a document, not one.
- **Sensitive**: changing one sentence of a prompt can fix one case and break three others.
- **Moving parts**: you will swap models, add tools, change retrieval; each change needs re-checking.

Without evals, teams tweak prompts based on the last bug report and slowly break things they can't see. With evals, every change gets a number.

### Vocabulary

| Term | Meaning |
| --- | --- |
| **Test case** | One input plus whatever you need to grade it (an expected answer, reference facts, or a rubric). |
| **Test set / eval set** | A collection of test cases, ideally 50 to a few hundred, reflecting real traffic. Sometimes called a **golden dataset**. |
| **Grader** | The function that scores an output: code, a model, or a human. |
| **Metric** | What you report: accuracy, pass rate, average rubric score, cost, latency. |
| **Regression** | A case that used to pass and now fails. |
| **Trial** | One run of a case. Running several trials measures variance. |

### Step 1: Define success before writing tests

Vague goals ("good answers") cannot be measured. Make criteria **specific and measurable**: "classifies support tickets into the correct one of 6 categories at least 95% of the time", "summary mentions every action item and is under 120 words", "never reveals another customer's data", "answers within 3 seconds p95, under a set cost per request". Most features need several criteria: quality, safety, format, latency and cost.

### Step 2: Build the test set

Good sources, in order of value:

1. **Real inputs** from logs or user research (anonymised).
2. **Hand-written edge cases**: empty input, very long input, ambiguous requests, other languages, adversarial or out-of-scope questions.
3. **Synthetic cases** generated by a model from your description, then reviewed by a human.

Cover the distribution you expect in production, and over-sample the cases that hurt most when wrong. Keep a **held-out** split you don't look at while tuning, so you don't overfit the prompt to the test set.

### Step 3: Choose graders

| Grader | How | Best for | Watch out for |
| --- | --- | --- | --- |
| **Code-graded** | Exact match, regex, JSON schema validation, numeric tolerance, running unit tests on generated code. | Classification, extraction, formats, code. | Too strict for free text. |
| **Model-graded** (LLM-as-judge) | A model scores the output against a **rubric** and returns a structured verdict. | Tone, completeness, faithfulness, helpfulness. | Judge bias; validate it against human labels. |
| **Human-graded** | People rate outputs, ideally blind and with a rubric. | Ground truth, calibrating model graders. | Slow and expensive; use for samples. |

Prefer code grading whenever the task allows: it is fast, cheap and perfectly consistent. For model grading:

- Write a **rubric**: explicit criteria and what each score means ("1 = misses any action item; 3 = all items present but one is vague; 5 = all items present and specific").
- Ask for **reasoning, then a verdict**, and return the verdict in a fixed format (structured outputs make this reliable).
- Grade **one criterion at a time** if possible; pass/fail per criterion is more reliable than a single 1-to-10 overall score.
- Give the judge the **reference material** (source document, expected facts) rather than asking it to know the answer.
- **Calibrate**: have humans grade 30 to 50 outputs and check the judge agrees with them most of the time before trusting it.

### Step 4: Run, compare, iterate

```mermaid
flowchart LR
  C["Success criteria"] --> T["Test set"]
  T --> R["Run app on every case"]
  R --> G["Grade outputs"]
  G --> S["Scores + failures"]
  S --> I["Read failures, change prompt, model or code"]
  I --> R
  S -->|"better, no regressions"| Ship["Ship"]
```

The loop is: run the current version to get a **baseline**, read the failing cases (not just the score), make one change, rerun, compare. Ship when the score improves and no important cases regress. Then add every new production bug as a test case so it never comes back.

### Variance and trials

Because outputs vary, one run is a noisy measurement. Run each case several times (3 to 5 trials is common) and report the mean pass rate, or **pass^k** (passes in all k trials, for reliability) or **pass@k** (passes in at least one of k, for "can it ever do this"). Small score differences on small test sets are often noise; a change from 82% to 84% on 50 cases is one case.

### Evaluating agents

Agents (see [[agents]]) take many steps, so you can grade:

- **Outcome**: did the final state meet the goal? (Tests pass, ticket resolved, correct row in the database.) This is the most important.
- **Trajectory**: did it use sensible tools, avoid forbidden actions, stay within a step or cost budget?
- **Transcript quality**: did it communicate clearly and ask when it should have?

Run agent evals in a sandbox that resets between trials, so one trial's side effects don't leak into the next.

### Offline and online

**Offline evals** run before release on your test set. **Online evaluation** watches production: user feedback (thumbs up/down), sampled model grading of live traffic, A/B tests, and dashboards for cost and latency. You need both; offline evals stop regressions, online signals find the cases your test set lacks.

## Example

Setup: `pip install anthropic pydantic`, then `ant auth login` (or set `ANTHROPIC_API_KEY`).

### 1. Code-graded classification eval

```python
import anthropic

client = anthropic.Anthropic()

LABELS = ["billing", "bug", "feature_request", "account"]
TEST_SET = [  # (input, expected) pairs; real sets have 50+ cases
    ("I was charged twice this month", "billing"),
    ("The export button crashes the app", "bug"),
    ("Please add dark mode", "feature_request"),
    ("How do I change my email address?", "account"),
    ("Refund my last invoice, the app froze during payment", "billing"),  # tricky: bug + billing
]

SYSTEM = f"Classify the support message into exactly one of: {', '.join(LABELS)}. Reply with the label only."

def classify(text: str, system: str = SYSTEM) -> str:
    r = client.messages.create(
        model="claude-haiku-5-5",                      # cheap, fast model for classification
        max_tokens=1000,
        output_config={"effort": "low"},
        system=system,
        messages=[{"role": "user", "content": text}],
    )
    return "".join(b.text for b in r.content if b.type == "text").strip().lower()

def grade(output: str, expected: str) -> bool:      # code grader: exact match
    return output == expected

passed = 0
for text, expected in TEST_SET:
    out = classify(text)
    ok = grade(out, expected)
    passed += ok
    if not ok:
        print(f"FAIL: {text!r} -> {out!r} (expected {expected!r})")
print(f"accuracy: {passed}/{len(TEST_SET)} = {passed / len(TEST_SET):.0%}")
```

Example output:

```text
FAIL: 'Refund my last invoice, the app froze during payment' -> 'bug' (expected 'billing')
accuracy: 4/5 = 80%
```

The failure shows the prompt needs a rule for overlapping categories, which is exactly the insight evals are for.

### 2. Model-graded eval with a rubric and structured verdicts

```python
from pydantic import BaseModel
import anthropic

client = anthropic.Anthropic()

class Verdict(BaseModel):
    reasoning: str           # judge explains first...
    mentions_all_actions: bool
    under_60_words: bool
    no_invented_facts: bool  # ...then gives one pass/fail per criterion

RUBRIC = """You grade meeting summaries. Criteria:
- mentions_all_actions: every action item in the REFERENCE appears in the SUMMARY.
- under_60_words: the SUMMARY has fewer than 60 words.
- no_invented_facts: the SUMMARY contains nothing that is absent from the TRANSCRIPT.
Reason step by step, then fill in each criterion."""

def judge(transcript: str, reference_actions: list[str], summary: str) -> Verdict:
    r = client.messages.parse(
        model="claude-opus-5-5",                      # strong model as judge
        max_tokens=4000,
        system=RUBRIC,
        messages=[{"role": "user", "content":
            f"<transcript>{transcript}</transcript>\n"
            f"<reference>{reference_actions}</reference>\n"
            f"<summary>{summary}</summary>"}],
        output_format=Verdict,                        # validated against the schema
    )
    return r.parsed_output

v = judge(
    transcript="Ana: I'll send the budget by Friday. Ben: I will book the venue. Ana: Great.",
    reference_actions=["Ana sends budget by Friday", "Ben books venue"],
    summary="Ana will send the budget by Friday and Ben will book the venue and catering.",
)
print(v.mentions_all_actions, v.under_60_words, v.no_invented_facts)
print(v.reasoning[:120], "...")
```

Example output:

```text
True True False
Both action items are present and the summary is 16 words. However, 'catering' is not mentioned in the transcript ...
```

Splitting the rubric into pass/fail criteria tells you *what* is wrong, not just a vague score.

### 3. Comparing two prompts with repeated trials

```python
import statistics
# Reuses classify(), TEST_SET, LABELS and SYSTEM from example 1

SYSTEM_V2 = SYSTEM + (
    " If a message involves money (charges, refunds, invoices), choose billing even if a bug is mentioned."
)

def run_eval(system: str, trials: int = 3) -> float:
    rates = []
    for _ in range(trials):                           # repeat to measure variance
        hits = sum(classify(t, system) == exp for t, exp in TEST_SET)
        rates.append(hits / len(TEST_SET))
    print(f"  per-trial: {[f'{r:.0%}' for r in rates]}")
    return statistics.mean(rates)

print("v1"); base = run_eval(SYSTEM)
print("v2"); new = run_eval(SYSTEM_V2)
print(f"baseline {base:.0%} -> candidate {new:.0%}",
      "SHIP" if new > base else "KEEP BASELINE")
```

Example output:

```text
v1
  per-trial: ['80%', '80%', '80%']
v2
  per-trial: ['100%', '100%', '100%']
baseline 80% -> candidate 100% SHIP
```

On a real set you would also print which cases changed from pass to fail (regressions), and run large sets through the Message Batches API to halve the cost.

## Pitfalls

- **Testing on three hand-picked examples.** That is a demo, not an eval. Start with 20 to 50 real cases and grow from production failures.
- **Only looking at the aggregate score.** Read the failing outputs; they tell you what to change.
- **Overfitting the prompt to the test set.** Keep a held-out split and check it before shipping.
- **Trusting an uncalibrated LLM judge.** Compare it with human grades on a sample; fix the rubric where they disagree.
- **One giant "rate 1 to 10" judge prompt.** Use explicit per-criterion pass/fail checks with reference material.
- **Ignoring variance.** A single run can mislead. Use several trials and don't celebrate one-case differences.
- **Forgetting cost and latency.** A prompt that scores 2% higher but costs triple or doubles latency may be a worse product. Track them as metrics.
- **Letting the judge see the answer key when grading faithfulness to the source, or not giving it the source at all.** Give the judge exactly the material it needs for each criterion.

> **Note:** No eval, no change. Write measurable success criteria, keep a real test set, prefer code graders, calibrate model graders against humans, and turn every production bug into a new test case.

## Revision questions

<details>
<summary>What three things make up an eval?</summary>

A test set of realistic inputs (with expected answers or rubrics), a grader that scores each output, and a metric you compare across versions.

</details>

<details>
<summary>When should you use a code grader instead of a model grader?</summary>

Whenever correctness can be checked mechanically: exact labels, extracted fields, valid JSON, numeric answers, or generated code with unit tests. Code graders are fast, cheap and perfectly consistent.

</details>

<details>
<summary>Why ask the judge for reasoning before the verdict, and why split criteria?</summary>

Reasoning first tends to produce more careful, explainable verdicts. Separate pass/fail criteria are more reliable than one vague overall score and show exactly which aspect failed.

</details>

<details>
<summary>What would happen if you keep tuning your prompt until the test set scores 100%, without a held-out set?</summary>

You risk overfitting: the prompt becomes specialised to those exact cases and may perform worse on real traffic. A held-out split reveals this.

</details>

<details>
<summary>Your new prompt scores 86% versus 84% on 50 cases with one trial each. Ship it?</summary>

Not on that evidence: two percentage points is one case and could be noise. Run more trials or more cases, and check for regressions before deciding.

</details>

<details>
<summary>How do you evaluate an agent differently from a single prompt?</summary>

Grade the final outcome first (did the task actually get done), plus the trajectory (tools used, forbidden actions, steps and cost), across several trials in a sandbox that resets between runs.

</details>

<details>
<summary>Practical: extend example 1 to report a per-label accuracy table.</summary>

Keep a dictionary of `{label: [passes, total]}` keyed by the expected label, update it in the loop, and print each label's pass rate. It shows whether one category drags the average down.

</details>

## Related

- [[prompt-engineering]]
- [[rag]]
- [[agents]]
- [[structured-output]]
- [[streaming-and-caching]]
- [[python/testing-pytest]]
