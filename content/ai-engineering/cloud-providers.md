---
title: "Claude on Bedrock and Vertex AI"
summary: "Calling Claude through Amazon Bedrock, Google Cloud Vertex AI and the other cloud routes: who operates each one, how authentication, model IDs and SDK clients differ, and which API features you lose or keep."
parent: claude-api
order: 30
level: intermediate
tags: [api, aws]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/claude-with-amazon-bedrock
  - https://academy.claude.com/courses/claude-with-google-cloud-s-vertex-ai
  - https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
  - https://platform.claude.com/docs/en/build-with-claude/claude-on-amazon-bedrock-legacy
  - https://platform.claude.com/docs/en/build-with-claude/claude-on-vertex-ai
  - https://platform.claude.com/docs/en/build-with-claude/claude-platform-on-aws
  - https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed
  - https://platform.claude.com/docs/en/build-with-claude/claude-in-microsoft-foundry
  - https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
  - https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/use-claude
---

## TL;DR

You can reach the same Claude models through your company's cloud account instead of directly through Anthropic. **Amazon Bedrock** and **Google Cloud Vertex AI** are run by AWS and Google: you authenticate with cloud credentials (IAM), pay on your cloud bill, and get the core Messages API, but some newer Anthropic features arrive later or not at all. **Claude Platform on AWS** and **Claude Models on Google Cloud (Anthropic managed)** are run by Anthropic and keep full API parity while billing through the cloud marketplace. In code, you swap the client class and the model ID format; the `messages.create(...)` call stays the same.

## Explained simply

### The problem, before any jargon

You build a small app that calls Claude. On your laptop it works: you signed up with Anthropic, got an API key, and the Python SDK sends your question to Anthropic's servers. Then you try to ship it at work, and the security team says no. The company already runs everything on AWS (or Google Cloud). They do not want a new vendor contract, a new bill, or a secret API key sitting in an environment file. They want every service to log in with the company's existing cloud accounts and to be paid from the existing cloud budget.

The good news: the same Claude models are sold through the big cloud providers too. Your code can stay almost the same. What changes is how you prove who you are, which name you use for the model, and which extra features are available. This page is about those differences.

### The picture to keep in your head

Think of Claude as a famous restaurant's recipes, and your company as an office building.

- The **Claude API** (api.anthropic.com) is eating at the **original restaurant**. Every new dish appears here first. You pay the restaurant directly and show a membership card: your **API key**.
- **Amazon Bedrock** and **Google Cloud Vertex AI** are the same recipes served in your **office cafeteria**, run by the cafeteria company (AWS or Google). You pay with your staff card (your cloud bill). Security already knows you, because you use the building's badge system, called **IAM** (identity and access management): rules saying which person or program may do what. The menu is a bit shorter, and new dishes can arrive later. These are **partner-operated** routes.
- **Claude Platform on AWS** and **Claude Models on Google Cloud (Anthropic managed)** are the **restaurant's own staff running a counter inside your building**. You still use your badge and staff card, but you get the full menu. These are **Anthropic-operated** routes.
- The **recipe** itself is the **Messages API**: the shape of the request (`model`, `max_tokens`, `messages`, and so on) and the shape of the answer. It is the same everywhere.

Three things differ per route:

- The **door** you walk through: each route has its own SDK **client class**, such as `Anthropic()`, `AnthropicBedrockMantle()` or `AnthropicVertex()`.
- How you **show ID**: on AWS the SDK signs each request with your AWS credentials (a scheme called **SigV4**); on Google Cloud the SDK finds your credentials automatically through **ADC** (Application Default Credentials). No Anthropic key is involved.
- The **name on the menu**: the **model ID** format. Bedrock adds a prefix (`anthropic.claude-opus-5-5`); Vertex AI and the Anthropic-operated routes use the bare name (`claude-opus-5-5`).

### Step by step: moving one call from your laptop to Bedrock

Start with the laptop version:

```python
from anthropic import Anthropic

client = Anthropic()  # reads $ANTHROPIC_API_KEY
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "Summarise this ticket in one line."}],
)
```

Now move it to Amazon Bedrock:

1. **Enable the model.** In the AWS console, open Bedrock's model catalog and enable Claude for your account. Without this, the very first call fails with an access error, even if your code is perfect.
2. **Install the extra.** `pip install "anthropic[bedrock]"` adds the AWS signing support.
3. **Get credentials the AWS way.** On a laptop, `aws configure` or AWS SSO; in production, an **IAM role** attached to the server. The role must be allowed to invoke the model. Delete the Anthropic key from the environment: it is not used here.
4. **Swap the client.** Replace `Anthropic()` with `AnthropicBedrockMantle(aws_region="us-east-1")`. A **region** is required because AWS runs Bedrock separately in each region, and not every model is in every region.
5. **Change the model ID.** `claude-opus-5-5` becomes `anthropic.claude-opus-5-5`. If you forget, you get a 400 or not-found error.
6. **Leave the rest alone.** `messages.create(...)` with the same `max_tokens` and `messages` works unchanged, and so do streaming, tool use, prompt caching and structured outputs.

| Item | Laptop (Claude API) | Bedrock |
| --- | --- | --- |
| Client | `Anthropic()` | `AnthropicBedrockMantle(aws_region=...)` |
| Credentials | `$ANTHROPIC_API_KEY` | AWS IAM role or profile |
| Model ID | `claude-opus-5-5` | `anthropic.claude-opus-5-5` |
| Bill | Anthropic | AWS |
| Request body | Messages API | same |

For Vertex AI the steps are the same shape: enable Claude in Model Garden, run `gcloud auth application-default login`, use `AnthropicVertex(project_id=..., region="global")`, and keep the bare model ID.

A good habit is to put these three differences (client, credentials, model ID) in one small factory function, so the rest of the app never knows which route it is on.

### What you lose on the partner routes

The core Messages API works everywhere, but some newer Anthropic features are only on the Anthropic-operated routes. As of December 2026, Bedrock and Vertex AI do not offer the Message Batches API, the Files API, or the web fetch and code execution server tools; Vertex offers only a basic web search. Rate limits are the cloud provider's **quotas**, raised through that provider, and prices are set by the provider. This list changes often, so check the platform's documentation before you design around a feature.

### Why Bedrock has two doors

Bedrock has an older endpoint (`bedrock-runtime`, with AWS's own request shapes) and a newer one called **Mantle** that speaks the Messages API directly. The `AnthropicBedrockMantle` client uses Mantle, and you should prefer it. A few models are only reachable through the older endpoint, with longer IDs.

### How to choose

- Need the newest features and no cloud billing requirement: the Claude API.
- Need the newest features but must bill through AWS or Google Cloud: the Anthropic-operated route on that cloud.
- Core features are enough and the company lives in one cloud: Bedrock (AWS), Vertex AI (Google Cloud) or Microsoft Foundry (Azure).

### How to spot which route you are on

- The import: `AnthropicBedrockMantle`, `AnthropicVertex`, `AnthropicAWS` or plain `Anthropic`.
- The model ID: an `anthropic.` prefix means Bedrock.
- No Anthropic API key anywhere, but AWS or Google credentials instead: a cloud route.
- An "access denied" error on the first call in a new cloud project: the model has not been enabled yet.
- A feature from Anthropic's docs that returns "not supported": check the platform's feature list.

## Core idea

### Why go through a cloud provider at all?

The first-party **Claude API** (api.anthropic.com, managed in the Claude Console) is the reference surface: every feature lands there first. Companies still often prefer their cloud provider because of:

- **Identity and access**: use existing **IAM** (identity and access management) roles and policies instead of separate API keys.
- **Billing and procurement**: spend counts against existing cloud commitments; no new vendor contract.
- **Data governance**: traffic stays inside the cloud's network controls, regions and compliance programmes the security team already approved.
- **Ecosystem**: logging, monitoring, private networking and other services in the same console.

### The routes compared

| Route | Operated by | Auth | Model ID style | Feature parity with Claude API |
| --- | --- | --- | --- | --- |
| Claude API | Anthropic | Console login or API key | `claude-opus-5-5` | Reference |
| Claude Platform on AWS | Anthropic, via AWS | AWS SigV4 / IAM | `claude-opus-5-5` | Same-day parity (a few documented exceptions) |
| Amazon Bedrock | AWS | AWS SigV4 / IAM | `anthropic.claude-opus-5-5` | Core API; subset of extras |
| Claude Models on Google Cloud (Anthropic managed) | Anthropic, via Google Cloud | Google credentials / IAM | `claude-opus-5-5` | Close to full |
| Vertex AI (Google managed) | Google | Google ADC / IAM | `claude-opus-5-5` | Core API; subset of extras |
| Microsoft Foundry | Microsoft, with Anthropic | Azure key or Entra ID | deployment name | Core API; some extras depend on deployment type |

Two terms to pin down:

- **SigV4** is AWS's request-signing scheme; the SDK signs each request with your AWS credentials, so there is no Anthropic key.
- **ADC (Application Default Credentials)** is Google Cloud's standard way for code to find credentials (from `gcloud auth application-default login` locally, or a service account in production).

### What stays the same

The request body is the Messages API you already know: `model`, `max_tokens`, `messages`, `system`, `tools`, streaming, prompt caching, thinking and effort, images and PDFs, structured outputs and token counting all work on Bedrock and Vertex AI. Anthropic's SDKs ship a dedicated client class per platform that exposes the same `messages.create` and `messages.stream` methods, so most of your code does not change.

```mermaid
flowchart TD
  Code["Your code: client.messages.create(...)"] --> C1["Anthropic()"]
  Code --> C2["AnthropicBedrockMantle()"]
  Code --> C3["AnthropicVertex()"]
  Code --> C4["AnthropicAWS()"]
  C1 --> P1["Claude API"]
  C2 --> P2["Amazon Bedrock"]
  C3 --> P3["Google Vertex AI"]
  C4 --> P4["Claude Platform on AWS"]
  P1 --> M["Same Claude models"]
  P2 --> M
  P3 --> M
  P4 --> M
```

### What differs

**1. Model IDs.** On Bedrock's Messages-API endpoint (called Mantle), IDs carry an `anthropic.` prefix: `anthropic.claude-opus-5-5`, `anthropic.claude-sonnet-5-5`. On Vertex AI, Claude 4.6 and later use the bare ID (`claude-opus-5-5`); older models used an `@date` suffix such as `claude-opus-4-5@20251101`. Anthropic-operated routes use bare IDs. Sending the wrong style is a 400 or a not-found error.

**2. Endpoints on Bedrock.** Bedrock has two ways in. The newer **Mantle** endpoint speaks the Messages API directly and is what the `AnthropicBedrockMantle` client uses. The older **bedrock-runtime** endpoint (`InvokeModel`, and AWS's own `Converse` API) uses AWS-specific request shapes; some models, such as Claude Fable 5.2, are reachable only there, using IDs like `global.anthropic.claude-fable-5-2`. Prefer Mantle when your model is on it.

**3. Region.** Bedrock needs an AWS region. Vertex AI needs a GCP project ID and a region; `"global"` is recommended, multi-regions `"us"` and `"eu"` exist, and specific single regions are only for older models. Region affects availability, quotas and where data is processed.

**4. Feature availability.** Partner-operated platforms do not get every Anthropic feature. As of late 2026:

| Feature | Claude API | Bedrock | Vertex AI |
| --- | --- | --- | --- |
| Messages, streaming, tool use, caching, thinking | yes | yes | yes |
| Structured outputs, PDFs, citations, token counting | yes | yes | yes |
| Web search server tool | yes | no | basic version only |
| Web fetch, code execution server tools | yes | no | no |
| Message Batches API | yes | no (use the cloud's own batch features) | no (use the cloud's own batch features) |
| Files API, Models API | yes | no | no |
| MCP connector, Managed Agents | beta | no | no |

This table changes often. Check the platform's docs page before designing around a feature.

**5. Access and quotas.** You must enable or subscribe to Claude models in the cloud console (Bedrock's model catalog, Vertex AI's Model Garden) before the first call, and rate limits are the cloud provider's quotas, raised through that provider.

**6. Pricing and release timing.** Partners publish their own prices and may offer regional or provisioned-throughput options. New models usually arrive on major clouds at or near launch, but beta features may lag.

### Choosing a route

```mermaid
flowchart TD
  Q1{"Need the newest Anthropic features?"} -->|yes| Q2{"Must bill through a cloud?"}
  Q1 -->|"no, core API is enough"| Q3{"Which cloud do you live in?"}
  Q2 -->|no| A1["Claude API"]
  Q2 -->|AWS| A2["Claude Platform on AWS"]
  Q2 -->|"Google Cloud"| A3["Claude on Google Cloud, Anthropic managed"]
  Q3 -->|AWS| B1["Amazon Bedrock"]
  Q3 -->|"Google Cloud"| B2["Vertex AI"]
  Q3 -->|Azure| B3["Microsoft Foundry"]
```

## Example

All three examples send the same question; only the client and model ID change.

### 1. Amazon Bedrock (Mantle endpoint)

```bash
pip install "anthropic[bedrock]"
aws configure            # or use an IAM role / AWS SSO; the SDK uses the standard AWS credential chain
```

```python
from anthropic import AnthropicBedrockMantle

client = AnthropicBedrockMantle(aws_region="us-east-1")  # region is required

response = client.messages.create(
    model="anthropic.claude-opus-5-5",   # note the anthropic. prefix on Bedrock
    max_tokens=1000,
    messages=[{"role": "user", "content": "Name one benefit of IAM roles over static keys."}],
)
print("".join(b.text for b in response.content if b.type == "text"))
```

Example output:

```text
IAM roles issue short-lived, automatically rotated credentials, so there is no long-lived secret to leak.
```

If you get an access error, check that the model is enabled for your account in the Bedrock console and that your IAM principal is allowed to invoke it.

### 2. Google Cloud Vertex AI

```bash
pip install "anthropic[vertex]"
gcloud auth application-default login     # sets up ADC on your machine
```

```python
from anthropic import AnthropicVertex

client = AnthropicVertex(project_id="my-gcp-project", region="global")

response = client.messages.create(
    model="claude-opus-5-5",              # bare ID on Vertex for Claude 4.6 and later
    max_tokens=1000,
    messages=[{"role": "user", "content": "Name one benefit of IAM roles over static keys."}],
)
print("".join(b.text for b in response.content if b.type == "text"))
```

Example output: a one-sentence answer similar to the Bedrock one.

### 3. One code path, three platforms

Real apps often run on the first-party API in development and on a cloud in production. Isolate the differences in one factory function.

```python
import os
from anthropic import Anthropic, AnthropicBedrockMantle, AnthropicVertex

def make_client():
    """Return (client, model_id) for the platform chosen by CLAUDE_PLATFORM."""
    platform = os.environ.get("CLAUDE_PLATFORM", "anthropic")
    if platform == "bedrock":
        return AnthropicBedrockMantle(aws_region=os.environ["AWS_REGION"]), "anthropic.claude-opus-5-5"
    if platform == "vertex":
        return AnthropicVertex(project_id=os.environ["GCP_PROJECT"], region="global"), "claude-opus-5-5"
    return Anthropic(), "claude-opus-5-5"

client, model = make_client()

# Everything below is platform-independent
with client.messages.stream(
    model=model,
    max_tokens=4000,
    system="You are a release-notes writer.",
    messages=[{"role": "user", "content": "Write two bullet points announcing dark mode."}],
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)
print()
```

Example output (run with `CLAUDE_PLATFORM=vertex GCP_PROJECT=my-gcp-project python app.py`):

```text
- Dark mode is here: switch themes from Settings > Appearance.
- Easier on the eyes at night, and it follows your system preference automatically.
```

### Bonus: Claude Platform on AWS

```python
from anthropic import AnthropicAWS   # pip install -U "anthropic[aws]"

# Needs AWS_REGION and ANTHROPIC_AWS_WORKSPACE_ID in the environment
client = AnthropicAWS()
client.messages.create(model="claude-opus-5-5", max_tokens=500,
                       messages=[{"role": "user", "content": "Hello"}])
```

Bare model IDs, AWS credentials, Anthropic's full feature set.

## Pitfalls

- **Using first-party model IDs on Bedrock.** `claude-opus-5-5` fails on the Mantle endpoint; use `anthropic.claude-opus-5-5`. Keep the ID next to the client in one factory, as in example 3.
- **Pointing `Anthropic(base_url=...)` at a cloud endpoint.** Authentication and paths differ. Use the platform's dedicated client class.
- **Designing around a feature the platform lacks.** Batches, the Files API, web fetch and code execution are not on Bedrock or Vertex AI. Check the availability table before you commit to an architecture.
- **Forgetting to enable model access.** A brand-new cloud project usually needs Claude enabled (and sometimes a marketplace subscription) before any call works.
- **Wrong region.** Not every model is in every region; quota is per region. Use Vertex's `global` region where supported, and on Bedrock pick a region that lists your model.
- **Hard-coding cloud credentials.** Use IAM roles, workload identity and ADC instead of access keys in code or environment files.
- **Old SDK on older Bedrock models.** New SDK majors send API version `2026-10-21`, which Bedrock accepts only for Claude 4.7 and later. If you must stay on an older model there, pin the SDK release.

> **Note:** Same Messages API everywhere; three things change per platform: the client class, the credentials, and the model ID format. Check the feature table before you design.

## Revision questions

<details>
<summary>What is the practical difference between Amazon Bedrock and Claude Platform on AWS?</summary>

Bedrock is operated by AWS, uses `anthropic.`-prefixed IDs and supports a subset of Anthropic features. Claude Platform on AWS is operated by Anthropic with same-day API parity and bare IDs, while still using AWS IAM and billing.

</details>

<details>
<summary>Why might a company choose Vertex AI even though it lacks some features?</summary>

To use existing Google Cloud IAM, billing commitments, regions and compliance controls, and to avoid managing a separate vendor and API keys.

</details>

<details>
<summary>What would happen if you call Bedrock with `model="claude-opus-5-5"`?</summary>

The request fails, because Bedrock's Mantle endpoint expects the `anthropic.claude-opus-5-5` form.

</details>

<details>
<summary>How do you authenticate to Vertex AI from a laptop, and in production?</summary>

Locally with `gcloud auth application-default login` (Application Default Credentials). In production with a service account attached to the workload; the SDK picks it up automatically. No Anthropic API key is used.

</details>

<details>
<summary>Your design relies on the Message Batches API for nightly jobs. Which routes support it?</summary>

The Claude API and Claude Platform on AWS. Bedrock and Vertex AI do not offer Anthropic's Batches endpoint; you would use the cloud's own batch inference features instead or choose a different route.

</details>

<details>
<summary>Practical: extend example 3 with a `platform_name` in the log line for each request.</summary>

Have `make_client()` return a third value (the platform string) and print it with `response.usage` after each call, so production logs show which route served the request.

</details>

## Related

- [[claude-api]]
- [[messages-api-basics]]
- [[streaming-and-caching]]
- [[devops/aws-core]]
- [[agents]]
