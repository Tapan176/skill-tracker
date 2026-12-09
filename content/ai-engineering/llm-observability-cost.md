---
title: "LLM observability, latency and cost"
summary: "How to see what your LLM app is doing in production: tracing calls, logging prompts, latency metrics like TTFT, cost tracking, tools (Langfuse, LangSmith, OpenTelemetry GenAI conventions) and ways to cut cost and latency."
parent: evals
order: 10
level: intermediate
tags: [ai-engineering, observability, cost, latency, tracing]
updated: 2026-12-09
sources:
  - https://opentelemetry.io/docs/specs/semconv/gen-ai/
  - https://github.com/open-telemetry/semantic-conventions-genai
  - https://langfuse.com/integrations/model-providers/anthropic
  - https://docs.smith.langchain.com/
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://platform.claude.com/docs/en/build-with-claude/batch-processing
---

## TL;DR

**Observability** means being able to answer "what happened in that request, how long did it take and what did it cost?" without guessing. For LLM apps you record a **trace** per request: every model call, retrieval and tool call as a timed **span**, with model, token counts, latency, cost and (carefully) the prompts and responses. Tools such as **Langfuse**, **LangSmith** and **OpenTelemetry** with the GenAI conventions collect this. Then you cut cost and latency with **prompt caching**, smaller models, **batching**, shorter prompts and streaming.

## Explained simply

### The problem, before any jargon

You ship a chatbot. A week later three things happen. A user complains an answer took 20 seconds. Another says the bot gave a wrong refund policy. Finance asks why the model bill doubled. Your normal server dashboards show every request returned "200 OK" with low CPU, so they cannot help. The slow answer, the wrong answer and the expensive answer all looked like successes.

LLM apps fail in ways ordinary monitoring does not see: a request can succeed technically and still be wrong, you pay for every piece of text in and out, and one user question often turns into several model calls, a search and a few tool calls behind the scenes. **Observability** means recording enough about each request that you can answer "what happened, how long did each part take, and what did it cost?" by looking, not guessing.

### The picture to keep in your head

Think of a parcel delivery company.

- Every parcel gets a **tracking number**. In an LLM app, the record of one user request from start to finish is a **trace**.
- At each depot the parcel is scanned with a timestamp. Each timed piece of work inside a request (rewrite the question, search documents, call the model) is a **span**. Spans nest like depots on a route, so a trace is a tree of spans. A span that is a model call is often called a **generation**.
- Each parcel has a **weight**, and postage depends on it. Models charge by **tokens**: small chunks of text, roughly three quarters of a word each in English. You pay a rate per million **input tokens** (what you send) and a higher rate per million **output tokens** (what the model writes). Weight times rate is the **cost**.
- The time until the parcel first moves is **TTFT** (**time to first token**): how long until the first word of the answer arrives. The time until it reaches the door is **end-to-end latency**: until the last word.
- The label on the box says what is inside. Logging the actual **prompt and response text** is the most useful debugging data and the most sensitive, because it holds people's words and documents. You keep it under lock.

Where the analogy breaks: a parcel's weight is known before it ships, but you only learn how many output tokens a model wrote after it finishes. That is why cost is recorded per call, from the token counts the provider returns.

### Step by step: reading one trace

A user asks a support bot a question. The trace looks like this:

| Span | Time | What it did |
| --- | --- | --- |
| rewrite_query | 0.6 s | small model turns the chat into a clean search query |
| retrieve | 0.3 s | searches the help articles |
| rerank | 0.4 s | picks the best five passages |
| chat (main model) | 2.9 s | writes the answer |
| **Whole trace** | **4.2 s** | |

1. **Find the slow part.** 2.9 of the 4.2 seconds is the main model writing. Retrieval is not the problem.
2. **Split the model time.** The span records TTFT = 0.8 s. So the user waited 0.8 s for the first word and watched the rest stream in. If the answer is shown as it is generated (**streaming**), the wait the user *feels* is about 0.8 s, not 2.9 s.
3. **Compute the cost.** The main call used 2,000 input tokens and 300 output tokens. With placeholder prices of $3 per million input and $15 per million output:
   - input: 2,000 x 3 / 1,000,000 = $0.0060
   - output: 300 x 15 / 1,000,000 = $0.0045
   - total: **$0.0105**, about one cent.
4. **Scale it.** At 10,000 questions a day that is **$105 a day** for this step alone.
5. **Spot a saving.** 1,500 of the 2,000 input tokens are the same instructions on every call. **Prompt caching** lets the provider reuse an identical start of the prompt at a reduced price. Suppose cached tokens cost one tenth of the normal input price. Input becomes 500 x 3 + 1,500 x 0.3 = 1,950 per million, or $0.00195, and the call costs $0.00645 in total. That is **39% cheaper**, or $64.50 a day, and the first token usually arrives sooner too.
6. **Check quality.** Before keeping any change, re-run your fixed test set (your **evals**) to confirm answers did not get worse.

Real prices differ by model and change often; always read the provider's current pricing page.

### What to record on every model call

At minimum: the model name, input, output, cached and reasoning token counts, latency and TTFT, the **stop reason** (did it finish, hit the length limit, ask for a tool, or refuse?), the prompt version, a pseudonymous user or session ID, errors and retries, and the cost. Add the prompt and response text only with care (see below).

Track **percentiles** rather than averages. The **p95** latency is the time 95% of requests beat; the slow 5% is what users complain about, and an average hides it.

### Tools and the shared vocabulary

You can start with one JSON log line per model call. Dedicated tools give you trace trees and cost dashboards: **Langfuse** (open source, self-host or cloud), **LangSmith** (from the LangChain team), and others. **OpenTelemetry** is a vendor-neutral standard for traces, and its **GenAI semantic conventions** define standard attribute names such as `gen_ai.request.model` and `gen_ai.usage.input_tokens`, so you can switch dashboards without rewriting your code. As of December 2026 those conventions are still marked as in development, so pin the version you use.

### Logging text safely

Prompts and responses contain personal data, retrieved documents and sometimes secrets. Redact personal data and keys before storing, restrict who can open traces, set a retention period, and store full text only for a sample (errors, thumbs-down answers, a small slice of normal traffic). In the OpenTelemetry conventions, capturing message content is opt-in for this reason.

### How you will use this

- Find why a request was slow: open its trace and look for the longest span, then compare TTFT with total time.
- Explain a bill jump: group cost by feature, customer, model and prompt version; look for a long new prompt or an agent stuck calling tools in a loop.
- Cut cost in order of effort: shorter prompts and outputs, prompt caching, a smaller model for easy steps, the provider's batch mode (about half price on Anthropic for work that can wait up to 24 hours), and limits on agent loops.
- Cut felt latency: stream the answer, run independent calls in parallel.
- Feed failing real traces into your eval set so the next change is tested against them.

## Core idea

### Why LLM apps need their own observability

Normal monitoring (HTTP status, CPU, error rate) misses what matters in LLM apps:

- A request can succeed with HTTP 200 and still give a wrong or unsafe answer.
- Cost is **per token**, so one long prompt or a looping agent can burn real money silently.
- Latency is dominated by generation, and varies from 1 to 60+ seconds.
- Behaviour changes when you edit a prompt, swap a model or change retrieval, with no code error.
- One user request fans out into many calls (retrieval, rerank, several model calls, tool calls), so you need the whole tree to debug it.

Observability complements [[evals]]: evals test changes **before** release on a fixed dataset; observability watches **real traffic** after release, and surfaces failing real examples to add to your eval set.

### Traces, spans and generations

A **trace** is the record of one end-to-end request. It is a tree of **spans**: timed units of work with a start, an end, attributes and a parent. A model call is usually called a **generation** span (Langfuse's term) or an **inference** span (OpenTelemetry's).

```mermaid
flowchart TD
  R["Trace: answer_question, 4.2 s, 0.011 USD"] --> A["Span: rewrite_query, 0.6 s"]
  R --> B["Span: retrieve, 0.3 s"]
  R --> C["Span: rerank, 0.4 s"]
  R --> D["Generation: chat claude-opus-5-5, 2.9 s"]
  A --> A1["Generation: chat claude-haiku-5-5"]
```

For each model call, record at least:

| Field | Why |
| --- | --- |
| Model name and version | Compare quality and cost across models. |
| Input, output, cached and reasoning token counts | The basis of cost; spot prompt bloat. |
| Latency and **TTFT** | User experience. |
| Finish or stop reason (`end_turn`, `max_tokens`, `tool_use`, `refusal`) | Find truncated and refused answers. |
| Parameters (max tokens, effort or temperature where supported) | Reproduce behaviour. |
| Prompt version or template ID | Link a regression to a prompt change. |
| User, session and tenant IDs (pseudonymised) | Group conversations, attribute cost. |
| Errors, retries and rate-limit status | Reliability. |
| Prompt and response text | Debugging and building eval sets (see privacy below). |
| User feedback (thumbs, edits) and eval scores | Quality signal. |

### Latency metrics

Total latency hides the parts users feel. The standard LLM latency metrics:

- **TTFT (time to first token)**: time from sending the request until the first output token arrives. It is what makes a streamed UI feel responsive. It grows with input length, queueing and, for reasoning models, thinking time before output.
- **Inter-token latency** or **time per output token (TPOT)**: the gap between tokens after the first, which sets reading-speed smoothness.
- **End-to-end latency**: request to last token. Roughly TTFT plus (output tokens x time per output token).
- **Tokens per second**: output speed.
- Also track percentiles (**p50, p95, p99**), not averages, since tail latency is what users complain about; and track error and retry rates.

Streaming ([[streaming-and-caching]]) does not make the model faster, but it lets you show tokens as they arrive, so perceived latency becomes TTFT instead of end-to-end time.

### Cost tracking

Cost per call = tokens by type multiplied by the per-token rate for that type (see [[tokens-context-windows]]). Providers return token counts in each response (`usage`), so compute cost in your code or let your observability tool do it from a model-price table. Record cost on every span, then aggregate by feature, customer, prompt version and model. Useful alerts: cost per request above a threshold, daily spend above budget, a single user using an unusual share, and agent runs above N tool calls (a loop). Always read current rates from the provider pricing page; they change with each release.

### Tools

| Tool | What it is | Notes |
| --- | --- | --- |
| **Langfuse** | Open-source LLM engineering platform (self-host or cloud): traces, prompt management, datasets, evals, cost dashboards | Python and JS SDKs built on OpenTelemetry (v3+), `@observe` decorator, integrations for Anthropic, OpenAI, LangChain |
| **LangSmith** | LangChain's hosted platform: tracing, datasets, evals, monitoring, prompt hub | Works with or without LangChain via `@traceable` |
| **OpenTelemetry (OTel)** | Vendor-neutral standard for traces, metrics and logs | GenAI semantic conventions define standard attribute names; export to any backend |
| Others | Arize Phoenix, Helicone (proxy), Braintrust, W&B Weave, Datadog LLM Observability, provider consoles | Pick by hosting, pricing and ecosystem |

**OpenTelemetry GenAI semantic conventions** (maintained in the `open-telemetry/semantic-conventions-genai` repo) standardise how a model call appears as a span. As of December 2026 they are still marked **Development** (not stable), so names can change; pin your instrumentation version. Key points:

- Span name: `{gen_ai.operation.name} {gen_ai.request.model}`, for example `chat claude-opus-5-5`; span kind `CLIENT`.
- Required attributes: `gen_ai.operation.name` (`chat`, `embeddings`, `execute_tool`, ...) and `gen_ai.provider.name` (`anthropic`, `openai`, ...). The provider attribute replaced the older `gen_ai.system`.
- Recommended: `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.response.finish_reasons`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, cache and reasoning token breakdowns, request parameters, and `gen_ai.response.time_to_first_chunk` for streaming.
- **Opt-in** (they contain user content): `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`. Off by default because of privacy.

Following the conventions means you can switch backends (Langfuse, Grafana, Datadog, Jaeger) without rewriting instrumentation, and auto-instrumentation libraries (for example OpenLLMetry's `opentelemetry-instrumentation-anthropic`) produce the spans for you.

### Logging prompts and responses safely

Full prompts and responses are the most valuable debugging data and the riskiest. They contain user text, retrieved documents, secrets and PII.

- Redact PII before logging (see [[llm-security]]); mask API keys.
- Apply the same access control to logs as to the source data; restrict who can view traces.
- Set retention limits and support deletion requests.
- Sample: store full text for errors, low-feedback requests and a small percentage of normal traffic; store only metadata for the rest.
- Version your prompts so a trace says which template produced it.

### Reducing cost and latency

Most savings come from a handful of techniques; apply them in order of effort.

| Technique | Cuts | How |
| --- | --- | --- |
| **Shorter prompts and outputs** | Cost, latency | Trim boilerplate and unused tool definitions; retrieve fewer, better chunks ([[advanced-rag]]); ask for concise output and set a sensible `max_tokens`. |
| **Prompt caching** | Input cost and TTFT | Mark the stable prefix (system prompt, tools, big documents) with `cache_control`; later calls read it from cache at a fraction of the input price. Cache hits need an identical prefix and expire after a short time-to-live. |
| **Smaller models** | Cost, latency | Route simple tasks (classification, extraction, screening) to a small model such as Claude Haiku 5.5, keep the largest model for hard steps. Verify with evals. |
| **Model routing and cascades** | Cost | A cheap model answers first; escalate to a stronger one only when confidence is low or validation fails. |
| **Batch API** | Cost (about 50 percent on Anthropic) | For non-urgent work (nightly summarisation, evals, backfills), submit up to 100,000 requests per batch; most finish within an hour, all within 24. |
| **Streaming** | Perceived latency | Show tokens as they arrive; time to first token is what users feel. |
| **Parallelism** | End-to-end latency | Run independent calls (retrieval, multiple sub-questions) concurrently. |
| **Response and semantic caching** | Cost, latency | Return stored answers for repeated or near-identical questions; invalidate on source changes. |
| **Lower effort or reasoning budget** | Cost, latency | On models with adjustable thinking effort, use low effort for easy tasks; thinking tokens bill as output. |
| **Limit agent loops** | Cost | Cap turns, tool calls and total tokens per run. |

Measure before and after: a change that saves 30 percent but drops accuracy 5 points is not a win unless your evals say it is acceptable.

## Example

### Example 1: A minimal tracer with TTFT and cost

Pure Python, no API key: wraps an LLM-style streaming call, measures TTFT and latency, computes cost and prints one JSON line per request.

```python
# tracer.py - run with: python3 tracer.py
import json, time, uuid
from contextlib import contextmanager

PRICE_IN, PRICE_OUT = 3.0, 15.0     # dollars per million tokens: PLACEHOLDERS, read your provider's pricing page

@contextmanager
def trace(name, **attrs):
    span = {"trace_id": uuid.uuid4().hex[:8], "name": name, **attrs}
    start = time.perf_counter()
    try:
        yield span
        span["status"] = "ok"
    except Exception as e:
        span["status"] = f"error:{type(e).__name__}"      # record failures too
        raise
    finally:
        span["latency_s"] = round(time.perf_counter() - start, 1)
        print(json.dumps(span))                            # in production: ship to your log pipeline

def fake_stream(prompt):
    """Stands in for a streaming LLM call: slow first token, then quick tokens."""
    time.sleep(0.5)                                        # time spent before the first token
    for word in ["Paris", "is", "the", "capital", "of", "France."]:
        yield word
        time.sleep(0.05)

with trace("llm.chat", model="demo-model", prompt_version="v3") as span:
    t0 = time.perf_counter()
    out, first = [], None
    for tok in fake_stream("Capital of France?"):
        if first is None:
            first = time.perf_counter() - t0               # time to first token (TTFT)
        out.append(tok)
    in_tok, out_tok = 12, len(out)
    span.update(
        ttft_s=round(first, 1), input_tokens=in_tok, output_tokens=out_tok,
        cost_usd=round((in_tok * PRICE_IN + out_tok * PRICE_OUT) / 1_000_000, 6),
    )

try:
    with trace("llm.chat", model="demo-model") as span:
        raise TimeoutError("upstream timed out")           # failures are traced too
except TimeoutError:
    pass
```

Expected output (trace IDs and timings vary slightly):

```text
{"trace_id": "79ad771f", "name": "llm.chat", "model": "demo-model", "prompt_version": "v3", "ttft_s": 0.5, "input_tokens": 12, "output_tokens": 6, "cost_usd": 0.000126, "status": "ok", "latency_s": 0.8}
{"trace_id": "3df62b50", "name": "llm.chat", "model": "demo-model", "status": "error:TimeoutError", "latency_s": 0.0}
```

With the real SDK, replace `fake_stream` with `client.messages.stream(...)` and iterate `stream.text_stream`, then read token counts from `stream.get_final_message().usage`. Note TTFT (0.5 s) versus total latency (0.8 s): streaming makes the answer feel fast.

### Example 2: OpenTelemetry spans with GenAI attributes

```bash
pip install opentelemetry-sdk
```

```python
# otel_genai.py - run with: python3 otel_genai.py
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

exporter = InMemorySpanExporter()          # swap for an OTLP exporter to send to Langfuse, Grafana, etc.
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(exporter))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("my-app.llm")

def chat(model, prompt):
    # span name follows the GenAI convention: "{operation} {model}"
    with tracer.start_as_current_span(f"chat {model}", kind=trace.SpanKind.CLIENT) as span:
        span.set_attribute("gen_ai.operation.name", "chat")          # required
        span.set_attribute("gen_ai.provider.name", "anthropic")      # required
        span.set_attribute("gen_ai.request.model", model)
        span.set_attribute("gen_ai.request.max_tokens", 200)
        reply, usage = "Paris.", {"input": 14, "output": 3}          # stub for a real API response
        span.set_attribute("gen_ai.response.model", model)
        span.set_attribute("gen_ai.response.finish_reasons", ["end_turn"])
        span.set_attribute("gen_ai.usage.input_tokens", usage["input"])
        span.set_attribute("gen_ai.usage.output_tokens", usage["output"])
        # NOT set on purpose: gen_ai.input.messages / output.messages are opt-in because they hold user content
        return reply

with tracer.start_as_current_span("handle_request"):                 # parent span for the whole request
    chat("claude-opus-5-5", "Capital of France?")

for s in exporter.get_finished_spans():       # children finish (and export) before their parent
    print(f"{s.name} | has_parent={s.parent is not None}")
    for k, v in (s.attributes or {}).items():
        print(f"    {k} = {v}")
```

Expected output:

```text
chat claude-opus-5-5 | has_parent=True
    gen_ai.operation.name = chat
    gen_ai.provider.name = anthropic
    gen_ai.request.model = claude-opus-5-5
    gen_ai.request.max_tokens = 200
    gen_ai.response.model = claude-opus-5-5
    gen_ai.response.finish_reasons = ('end_turn',)
    gen_ai.usage.input_tokens = 14
    gen_ai.usage.output_tokens = 3
handle_request | has_parent=False
```

The model call is a child of the request span, so any OTel-compatible backend can render the tree and compute cost from the standard attributes. Because these conventions are still in development, check the repo for renames before upgrading.

### Example 3: Langfuse tracing, prompt caching and a batch

```bash
pip install anthropic langfuse opentelemetry-instrumentation-anthropic
export LANGFUSE_PUBLIC_KEY=pk-lf-...  LANGFUSE_SECRET_KEY=sk-lf-...
export LANGFUSE_BASE_URL=https://cloud.langfuse.com    # or your self-hosted URL
export ANTHROPIC_API_KEY=sk-ant-...
```

```python
# traced_app.py
import anthropic
from langfuse import observe, get_client
from opentelemetry.instrumentation.anthropic import AnthropicInstrumentor

AnthropicInstrumentor().instrument()     # auto-creates a generation span for every Anthropic call
client = anthropic.Anthropic()
HANDBOOK = open("handbook.txt").read()   # a large, stable document (must exceed the model's minimum cacheable size)

@observe()                               # one trace per call of this function
def answer(question: str) -> str:
    r = client.messages.create(
        model="claude-haiku-5-5",        # small model for a simple lookup
        max_tokens=300,
        system=[{
            "type": "text",
            "text": HANDBOOK,
            "cache_control": {"type": "ephemeral"},   # cache the stable prefix
        }],
        messages=[{"role": "user", "content": question}],
    )
    u = r.usage
    print(f"in={u.input_tokens} cache_write={u.cache_creation_input_tokens} "
          f"cache_read={u.cache_read_input_tokens} out={u.output_tokens}")
    return r.content[0].text

answer("What is the vacation policy?")    # first call writes the cache
answer("How do I expense a laptop?")      # second call reads it

get_client().flush()                      # send buffered traces before the script exits

# Non-urgent bulk work: the Batch API trades latency for a discount
batch = client.messages.batches.create(requests=[
    {"custom_id": f"q{i}", "params": {"model": "claude-haiku-5-5", "max_tokens": 200,
     "messages": [{"role": "user", "content": q}]}}
    for i, q in enumerate(["Summarise policy A", "Summarise policy B"])
])
print("batch:", batch.id, batch.processing_status)
```

Expected output (token counts depend on the handbook; the pattern is what matters):

```text
in=18 cache_write=5230 cache_read=0 out=96
in=17 cache_write=0 cache_read=5230 out=84
batch: msgbatch_01AbC... in_progress
```

The second call pays the discounted cache-read rate for 5,230 tokens instead of the full input price, and its TTFT drops too. In the Langfuse UI you will see two traces, each with a generation showing model, token usage, cost and latency, and cache tokens reported separately. The batch result arrives later via `client.messages.batches.results(batch.id)`.

## Pitfalls

- **Logging raw prompts with PII.** Traces become a data leak. Redact first, restrict access, set retention, and keep content capture opt-in.
- **Watching averages only.** Mean latency hides the slow tail. Track p50, p95 and p99 for total latency and TTFT.
- **No prompt versioning.** Without a version on each trace you cannot tell whether a quality drop came from a prompt edit. Tag traces with prompt and model versions.
- **Ignoring cached and reasoning tokens.** Cost differs by token type. Record cache reads and writes and thinking tokens separately, or your cost dashboard will be wrong.
- **Cutting cost without evals.** A smaller model or shorter prompt may quietly degrade quality. Run your [[evals]] before and after each optimisation.
- **Caching that never hits.** Any change in the prefix (a timestamp in the system prompt, reordered tools) breaks the cache. Keep stable content first and variable content last, and watch `cache_read_input_tokens`.
- **Relying on unstable conventions blindly.** OTel GenAI attributes are still in development. Pin versions and read release notes before upgrading.

> **Note:** Instrument from day one, even crudely. A JSON log line per model call with model, tokens, latency, cost, prompt version and trace ID is enough to start; you can adopt Langfuse or an OTel backend later without losing the habit.

## Revision questions

<details>
<summary>What is TTFT, and why is it more important than total latency for chat apps?</summary>

Time to first token is the delay between sending the request and receiving the first output token. With streaming, users start reading at TTFT, so perceived responsiveness depends on it rather than on the full generation time.

</details>

<details>
<summary>What should you record for every LLM call?</summary>

Model and version, input, output, cached and reasoning token counts, latency and TTFT, stop reason, parameters, prompt version, user or session ID, errors and retries, cost, and (with redaction and access control) the prompt and response text.

</details>

<details>
<summary>What do the OpenTelemetry GenAI semantic conventions give you?</summary>

A vendor-neutral set of span names and attributes (`gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, and so on) so any backend can display and cost LLM calls without custom code. They are still in Development status, so versions should be pinned.

</details>

<details>
<summary>List four ways to reduce LLM cost and say which also reduce latency.</summary>

Prompt caching (cuts input cost and TTFT), smaller models for simple steps (cuts both), shorter prompts and outputs (cuts both), and the Batch API (cuts cost by about half but adds delay). Response caching and parallel calls also help.

</details>

<details>
<summary>Why is logging full prompts and responses a risk, and how do you manage it?</summary>

They can contain PII, secrets and confidential documents. Redact before storing, restrict access, set retention and deletion rules, sample instead of storing everything, and make content capture opt-in.

</details>

<details>
<summary>How do observability and evals complement each other?</summary>

Evals test changes on a fixed dataset before release; observability monitors real production traffic for cost, latency and quality issues. Failing production traces are fed back into the eval dataset so the next change is tested against them.

</details>

## Related

- [[evals]] for pre-release testing that production traces feed into
- [[streaming-and-caching]] for streaming responses and prompt caching details
- [[tokens-context-windows]] for how tokens drive cost and latency
- [[claude-api]] for `usage` fields and the Batch API
- [[llm-security]] for PII handling and log hygiene
- [[agents]] for tracing multi-step agent runs and capping loops
