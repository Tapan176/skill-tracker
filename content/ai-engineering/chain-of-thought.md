---
title: "Reasoning: chain of thought and extended thinking"
summary: "Letting the model reason before it answers: classic chain-of-thought prompting, Claude's built-in thinking (adaptive thinking and the effort setting), what thinking costs, and when reasoning helps or just wastes tokens."
parent: prompt-engineering
order: 30
level: intermediate
tags: [prompting]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/thinking
  - https://platform.claude.com/docs/en/build-with-claude/effort
  - https://platform.claude.com/docs/en/build-with-claude/extended-thinking
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
---

## TL;DR

A model that must answer immediately gets one shot at being right. **Chain of thought (CoT)** gives it room to work through a problem step by step first, which improves accuracy on multi-step tasks like maths, logic, analysis and planning. You can ask for reasoning in the prompt ("think it through in `<thinking>` tags, then answer"), or use the model's built-in **thinking**, which on current Claude models is **adaptive** (the model decides how much to think) and tuned with an **effort** setting. Reasoning costs tokens and time, so use more of it only where it measurably helps.

## Explained simply

### The problem, before any jargon

A large language model (LLM) writes its reply one small piece at a time. Each piece is a **token** (roughly a word or part of a word), and each new token is chosen by looking at everything written so far. Nothing is planned in a hidden draft first: the text on the page *is* the model's working memory.

That has a direct consequence. Ask "Will I make my 12:45 meeting?" and demand a one-line answer, and the very first token must already be "Yes" or "No". The model has to do all the arithmetic in the single step of choosing that token. For a lookup ("What is the capital of France?") that is fine. For a problem with several dependent steps, it often goes wrong, just as a person asked to multiply two-digit numbers instantly in their head often does.

**Chain of thought (CoT)** fixes this by letting the model write out intermediate steps before the answer, so each later step can build on earlier ones written on the page.

### The picture to keep in your head

Think of a maths exam where the answer sheet has a rough-work column.

- A student who must write only the final answer in the box has one shot. A student who can use the rough-work column writes partial results, checks them, then fills the box. The rough-work column is the model's **reasoning**.
- **Prompted chain of thought** is the teacher printing on the paper: "Show your working in the margin, then put the final answer in the box." In a prompt, that means asking for reasoning inside `<thinking>` tags, then the result inside `<answer>` tags. You can read the working, and your code can pull out just the answer. Any model can do this.
- **Built-in thinking** is a separate scrap sheet that some models (including current Claude models) use on their own before replying. The API returns it as `thinking` blocks before the normal `text` block. You do not get the raw scrap sheet: you get either a readable summary or nothing, but the work is done (and paid for) either way.
- On current Claude models this thinking is **adaptive**: the model itself decides how much rough work a question deserves. You steer it with an **effort** setting (`low`, `medium`, `high`, `xhigh`, `max`, depending on the model), which is like telling the student "quick answer is fine" or "take your time, this one matters".

One rule follows from how the model writes: the working must come **before** the answer. If you ask for the answer first and the explanation after, the explanation can only justify an answer already chosen. It did not produce it.

### Step by step: the train problem

The prompt: a train leaves at 09:40, the journey takes 2 h 35 min, there is a 25-minute delay, the meeting is a 10-minute walk from the station and starts at 12:45. Will I be on time?

**Without reasoning.** The model must start with "On time" or "Late". It has a plausible-looking guess available ("leaves before 10, journey under 3 hours, meeting at quarter to one... on time") and may well take it.

**With structured prompted CoT.** The prompt lists the steps and asks for `<thinking>` then `<answer>`. The model writes:

1. 09:40 + 2 h 35 min = 12:15.
2. 12:15 + 25 min delay = 12:40.
3. 12:40 + 10 min walk = 12:50.
4. 12:50 is 5 minutes after 12:45.

Then: `<answer>Late by 5 minutes</answer>`. Each line used the line above it as an input that was already on the page. Your code extracts the text between the `<answer>` tags and shows only that to the user.

**With built-in thinking.** You send the plain question with an effort level. The model does similar working in a thinking block (which you might see as a short summary) and replies "Late by 5 minutes". You did not have to design the steps, but you paid for the thinking tokens.

### What it costs

Reasoning is not free. Thinking tokens are billed as **output tokens**, the more expensive kind, and they count toward `max_tokens`, the cap on how long the reply may be. Set that cap too low and the reply can stop before the answer appears (the response reports `stop_reason: "max_tokens"`). More reasoning also means waiting longer.

So the right amount of reasoning is the smallest amount that gets your task right. The topic's measured example shows four easy questions answered correctly at both low and high effort, but high effort used about six times the output tokens (1,840 against 310) and took nearly three times as long. The only way to know for your task is to run your own test cases at two levels and compare.

### When reasoning helps and when it does not

It helps when a task has several dependent steps (arithmetic, schedules, multi-hop questions), when options must be weighed (diagnosing a bug, reviewing code), or when checking the work matters (constraint puzzles, proofs).

It adds cost without benefit for simple lookups, short rewrites, extracting one field, or straightforward classification.

How to steer it well:

- Give high-level guidance ("check edge cases such as empty input before deciding") rather than a rigid ten-step script; the model's own approach is often better.
- Ask it to verify: "Before you finish, check your answer against each constraint."
- If it overthinks easy requests, lower the effort first.

One caution: the reasoning text is useful for spotting where a prompt was misunderstood, but it is not a perfect record of how the answer was produced. Judge the final answer on its own, with tests where you can.

### How you will use this

- Multi-step questions answered wrongly with confidence: add structured CoT, or raise effort.
- Simple tasks that are slow or expensive: lower effort and drop "think step by step".
- You need to show users only the result: use `<thinking>` and `<answer>` tags and parse the answer.
- Responses cut off mid-way: raise `max_tokens` so there is room for both the thinking and the answer.
- Copying old code that sets a fixed thinking budget (`budget_tokens`): that style is outdated on recent Claude models; use adaptive thinking with an effort level instead.

## Core idea

### Why reasoning helps

Remember that an LLM generates one token at a time and each token is conditioned on what came before (see [[ai-fundamentals]]). If the first token of the answer must already be the final answer, the model has to do all the work "in one step". If it first writes out intermediate steps, each later step can build on the earlier ones. Writing the reasoning down is like giving the model scratch paper.

Reasoning helps most when a task:

- has several dependent steps (calculations, multi-hop questions, planning);
- requires weighing evidence or options (analysis, diagnosis, code review);
- benefits from checking work (proofs, tricky bugs, constraint puzzles).

It helps little, and just adds cost and latency, for simple lookups, short rewrites, straightforward classification or formatting.

### Two ways to get reasoning

| Approach | How | Visible to you? | Works on |
| --- | --- | --- | --- |
| **Prompted chain of thought** | Ask the model to reason in the response, e.g. in `<thinking>` tags, before an `<answer>` | Yes, it is part of the response text | Any model |
| **Built-in thinking** | The API produces separate `thinking` content blocks before the answer | A summary, if you request it | Models that support thinking |

**Prompted CoT** is the classic technique. Variants, from weakest to strongest:

1. **Basic**: "Think step by step." Easy, but gives no guidance on *how* to think.
2. **Guided**: list the steps to go through ("first identify the constraints, then check each option against them, then pick").
3. **Structured**: guided steps plus tags, so reasoning and answer are separable: reasoning in `<thinking>`, final answer in `<answer>`. Your code shows or parses only the answer.

The golden rule: the reasoning must come *before* the answer. If you ask for the answer first and the explanation after, the explanation is a justification of an answer already chosen, not reasoning that produced it.

### Built-in thinking on Claude

Claude models with **thinking** reason in dedicated `thinking` content blocks that arrive before the normal `text` block. Key terms (behaviour as of late 2026; details vary by model, so check the Thinking docs for yours):

- **Adaptive thinking** (`thinking: {"type": "adaptive"}`): the model decides whether and how much to think based on how hard the request is. This is the mode on Claude 4.6 and later models. On some current models (for example Claude Opus 5.5) thinking is always on and adaptive is the only mode.
- **Effort** (`output_config: {"effort": ...}`): a dial with levels `low`, `medium`, `high`, `xhigh` and `max` (supported levels vary by model). Higher effort means more thorough thinking and more tokens. Defaults differ by model; Claude Opus 5.5 defaults to `medium`, many others to `high`, so set it explicitly when it matters.
- **Display**: you never receive the raw chain of thought. With `display: "summarized"` the thinking blocks contain a readable summary; with `"omitted"` (the default on recent models) the text is empty. Thinking happens and is billed either way.
- **Cost**: thinking tokens are billed as **output tokens** and count towards `max_tokens`, so leave room for both thinking and the answer. If a response stops with `stop_reason: "max_tokens"`, raise `max_tokens` or lower effort.
- **Interleaved thinking**: in tool-using agents, the model can think again between tool calls, reflecting on each result before deciding the next action.

Older models used **extended thinking** with a fixed `budget_tokens` number. That style is deprecated on Claude 4.6 models and rejected (HTTP 400) on Claude 4.7 and later, so do not copy old snippets that set `budget_tokens` for new models.

```mermaid
sequenceDiagram
  participant App
  participant API as Claude API
  App->>API: messages + effort level
  API->>API: decide how much to think
  API-->>App: thinking block (summary or empty)
  API-->>App: text block with the answer
  Note over App,API: thinking tokens billed as output
```

### Choosing how much reasoning

| Task | Suggested approach |
| --- | --- |
| Classify a ticket, reformat text, extract a field | Low effort; no prompted CoT |
| Answer from a provided document | Low or medium; ask for quotes first instead of long reasoning |
| Multi-step maths, scheduling, logic puzzles | Medium or high; or structured CoT on models without thinking |
| Complex code changes, debugging, long agent tasks | High or above |
| Correctness matters far more than cost | Highest level your evals justify |

Measure rather than guess: run the same test set at two effort levels and compare accuracy, output tokens and latency. Often a lower level is just as good for routine tasks.

```mermaid
flowchart TD
  T["New task"] --> S{"Several dependent steps?"}
  S -->|no| L["Low effort, direct answer"]
  S -->|yes| U{"Model has built-in thinking?"}
  U -->|yes| E["Adaptive thinking, tune effort on evals"]
  U -->|no| P["Structured CoT: thinking tags then answer tags"]
```

### Steering the thinking

Thinking is promptable. Useful patterns:

- Give **high-level guidance** rather than scripting every step: "Consider edge cases such as empty input before deciding" usually beats a rigid 10-step template; the model's own approach is often better than yours.
- Ask it to **verify**: "Before you finish, check your answer against each constraint."
- If it **overthinks** simple requests, lower effort first; you can also say "Respond directly unless the problem needs multi-step reasoning."
- After tool calls, ask it to "reflect on the quality of the results before deciding the next step."

### A caution about reading reasoning

Reasoning text is useful for debugging prompts: you can see where the model misunderstood. But it is not a perfect window into how the answer was produced, and built-in thinking is returned only as a summary. Judge the final answer on its own merits, with tests where possible.

## Example

The examples use the Anthropic Python SDK 1.x (`pip install anthropic`, Python 3.10+), credentials via `ant auth login` or `ANTHROPIC_API_KEY`, and `claude-opus-5-5` (current as of late 2026). On this model thinking is always on; the examples show how to see it, tune it and add prompted reasoning on top.

### 1. Structured chain of thought in the prompt

This pattern works on any model, and the tags make the answer easy to extract.

```python
import re
import anthropic

client = anthropic.Anthropic()

problem = """A train leaves at 09:40 and the journey takes 2 h 35 min.
There is a 25-minute delay on the way. The meeting is a 10-minute walk from the
arrival station and starts at 12:45. Will I be on time, and by how many minutes?"""

prompt = f"""<problem>
{problem}
</problem>

Work through the problem step by step inside <thinking> tags:
1. Compute the arrival time including the delay.
2. Add the walk.
3. Compare with the meeting start.
Then give only the final result inside <answer> tags, in the form
"On time by N minutes" or "Late by N minutes"."""

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=3000,
    messages=[{"role": "user", "content": prompt}],
)
text = "".join(b.text for b in response.content if b.type == "text")

print(text)  # full response, including the visible reasoning
answer = re.search(r"<answer>(.*?)</answer>", text, re.DOTALL).group(1).strip()
print("\nParsed answer:", answer)
```

Expected output (reasoning wording will vary; the answer should not):

```text
<thinking>
1. 09:40 + 2 h 35 min = 12:15. Plus 25 min delay = 12:40.
2. 12:40 + 10 min walk = 12:50.
3. The meeting starts at 12:45, so I arrive 5 minutes after the start.
</thinking>
<answer>Late by 5 minutes</answer>

Parsed answer: Late by 5 minutes
```

### 2. Seeing a summary of the built-in thinking

Ask the API for summarized thinking and inspect both kinds of block plus the token usage.

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=16000,  # leave room for thinking AND the answer
    thinking={"type": "adaptive", "display": "summarized"},  # return a readable summary
    output_config={"effort": "high"},
    messages=[{
        "role": "user",
        "content": "Three friends split a 96 EUR bill. Ana pays twice what Ben pays, "
                   "and Cleo pays 12 EUR more than Ben. How much does each pay?",
    }],
)

for block in response.content:
    if block.type == "thinking":
        print("THINKING SUMMARY:\n", block.thinking[:300], "...\n")
    elif block.type == "text":
        print("ANSWER:\n", block.text)

# Thinking tokens are included in output_tokens and billed as output
print("\nstop_reason:", response.stop_reason)
print("output tokens:", response.usage.output_tokens)
```

Expected output (summary wording and token count will vary):

```text
THINKING SUMMARY:
 Let Ben pay b. Ana pays 2b, Cleo pays b + 12. Total 4b + 12 = 96, so b = 21. Ana 42, Cleo 33. Check: 21 + 42 + 33 = 96. ...

ANSWER:
 Ben pays 21 EUR, Ana pays 42 EUR and Cleo pays 33 EUR (21 + 42 + 33 = 96).

stop_reason: end_turn
output tokens: 412
```

If you leave out `display`, the thinking blocks on this model come back with empty text, but you still pay for the thinking.

### 3. Measuring whether more effort is worth it

A real-world habit: compare effort levels on a small labelled set before choosing a default.

```python
import time
import anthropic

client = anthropic.Anthropic()

# (question, expected answer) pairs; keep answers short so checking is easy
cases = [
    ("What is 15% of 240? Answer with the number only.", "36"),
    ("If today is Wednesday, what day is it 100 days from now? Answer with the day only.", "Friday"),
    ("A shirt costs 40 after a 20% discount. What was the original price? Number only.", "50"),
    ("How many times does the letter r appear in 'strawberry'? Number only.", "3"),
]

def run(effort: str):
    correct, tokens, start = 0, 0, time.time()
    for question, expected in cases:
        response = client.messages.create(
            model="claude-opus-5-5",
            max_tokens=8000,
            output_config={"effort": effort},
            messages=[{"role": "user", "content": question}],
        )
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        correct += expected.lower() in text.lower()
        tokens += response.usage.output_tokens  # includes thinking tokens
    return correct, tokens, time.time() - start

for effort in ["low", "high"]:
    correct, tokens, seconds = run(effort)
    print(f"effort={effort:5} correct={correct}/{len(cases)} "
          f"output_tokens={tokens:5} time={seconds:.1f}s")
```

Expected output (numbers are illustrative and will vary):

```text
effort=low   correct=4/4 output_tokens=  310 time=5.2s
effort=high  correct=4/4 output_tokens= 1840 time=14.9s
```

For easy questions like these, low effort was just as accurate at a fraction of the tokens and time. Repeat the comparison on harder, realistic cases from your own app before choosing; the right setting is the lowest one that meets your quality bar.

## Pitfalls

- **Answer before reasoning.** "Give the answer, then explain" produces a justification, not reasoning. Put the reasoning first, or rely on built-in thinking.
- **Reasoning everywhere.** Turning effort to maximum for every request burns tokens and slows responses with no benefit on simple tasks. Match effort to task difficulty and measure.
- **`max_tokens` too low.** Thinking counts towards `max_tokens`. A low limit can cut off the response before the answer appears (`stop_reason: "max_tokens"`). Leave generous headroom.
- **Copying old `budget_tokens` code.** Fixed thinking budgets are deprecated or rejected on current Claude models. Use adaptive thinking and `effort` instead.
- **Showing raw prompted reasoning to end users.** Visible CoT can be long, messy or confusing. Put it in tags and show only the `<answer>` part, or use built-in thinking.
- **Expecting to see the full thinking.** The API returns at most a summary of built-in thinking, and nothing by default on recent models. Request `display: "summarized"` if you need it for debugging or UX.
- **Over-scripting the steps.** Very rigid step lists can make a capable model worse. Prefer short, high-level guidance and let it plan, then tighten only where evals show mistakes.
- **Treating the reasoning as proof.** A convincing chain of reasoning can still end in a wrong answer. Verify answers with tests or independent checks.

> **Note:** Reasoning must come before the answer, and it costs output tokens. Use the least reasoning that passes your evaluations.

## Revision questions

<details>
<summary>Why does letting a model reason before answering improve accuracy on multi-step problems?</summary>

The model generates one token at a time, each conditioned on what came before. Writing out intermediate steps lets later tokens build on earlier results instead of producing the final answer in a single step, much like using scratch paper.

</details>

<details>
<summary>What is the difference between prompted chain of thought and built-in thinking?</summary>

Prompted CoT asks the model to write its reasoning in the response text (often in `<thinking>` tags) and works on any model. Built-in thinking produces separate `thinking` blocks before the answer, controlled by API parameters such as adaptive thinking and effort, and returns only a summary (or nothing) of the reasoning.

</details>

<details>
<summary>What does the effort setting control, and why set it explicitly?</summary>

It controls how thoroughly the model thinks and therefore how many tokens it spends. Defaults differ between models (for example Claude Opus 5.5 defaults to medium while many others default to high), so set it explicitly and choose it from measurements.

</details>

<details>
<summary>What would happen if you set max_tokens to 300 on a hard maths question with high effort?</summary>

Thinking tokens count towards `max_tokens`, so the response could stop before or during the answer with `stop_reason: "max_tokens"`. Raise `max_tokens` or lower effort.

</details>

<details>
<summary>When is extra reasoning a waste?</summary>

For simple tasks such as classification, short rewrites, formatting or direct lookups from provided text. It adds cost and latency without improving accuracy. Use low effort and no prompted CoT there.

</details>

<details>
<summary>Practical task: write a prompt that makes a model check whether a proposed meeting time fits three people's calendars, with a parseable answer.</summary>

Put each calendar in its own tag, ask the model to list each person's conflicts step by step inside `<thinking>` tags, then to verify the chosen time against every calendar, and finally to output `<answer>fits</answer>` or `<answer>conflict: NAME</answer>`. Parse the `<answer>` tag in code.

</details>

## Related

- [[prompt-engineering]]
- [[prompt-structure]]
- [[structured-output]]
- [[prompt-chaining]]
- [[ai-fundamentals]]
- [[evals]]
