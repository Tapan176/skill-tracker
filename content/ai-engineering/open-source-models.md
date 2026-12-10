---
title: "Open-weight models and running them yourself"
summary: "What open-weight models are (Llama, Mistral, Qwen, Gemma, DeepSeek), how to find them on Hugging Face, run them locally with Ollama or llama.cpp, shrink them with quantisation, serve them with vLLM, and read their licences."
parent: null
order: 110
level: intermediate
tags: [ai-engineering, open-source-models, local-llm, inference]
updated: 2026-12-09
sources:
  - https://huggingface.co/docs/transformers/index
  - https://huggingface.co/docs/hub/index
  - https://docs.ollama.com/
  - https://github.com/ggml-org/llama.cpp
  - https://docs.vllm.ai/
---

## TL;DR

An **open-weight model** is a language model whose trained numbers (the **weights**) you can download and run on your own hardware, instead of calling someone else's API. You find them on the Hugging Face Hub, run them on a laptop with Ollama or llama.cpp, shrink them with **quantisation** so they fit in memory, and serve them to many users with vLLM behind an OpenAI-compatible API. The trade is control, privacy and cost predictability against hardware effort and usually lower peak quality than the best hosted models. Always read the licence: "open weights" is not the same as "open source".

## Explained simply

### The problem, before any jargon

When you use a chatbot or an AI API, the model runs on someone else's computers. You send your text over the internet, pay per request, and accept their rules. That is often fine. It stops being fine when the data must not leave your building, when you send millions of requests and the bill explodes, when you need it to work offline, or when you want to change the model itself.

The alternative is to download a model and run it on your own hardware. A trained language model is mostly one very large file of numbers, the **weights**, produced by training. Some companies publish those numbers. Such a model is an **open-weight model**: Llama (Meta), Mistral, Qwen (Alibaba), Gemma (Google) and DeepSeek are the big families. Running one yourself raises three practical questions: will it fit in my computer's memory, which program runs it, and am I legally allowed to use it this way?

### The picture to keep in your head

A hosted model is a restaurant. An open-weight model is a recipe kit with the ingredients delivered to your door.

- At the restaurant (a **hosted model** behind an API, such as Claude), you order, someone else cooks, and you pay per dish. You never see the kitchen, and the top chefs usually cook the best dishes in town.
- With the kit, you cook at home. You need a kitchen big enough (enough **memory**, on the graphics card or in RAM). You can change the recipe, cook in private and make as many portions as you like, but you pay for the stove and your own time.
- The size of the kit is measured in **parameters**: each parameter is one learned number, and "8B" means about eight billion of them. More parameters usually means better answers and more memory.
- **Quantisation** is vacuum-packing the ingredients. Each number is normally stored in 16 bits (2 bytes). Storing it in 4 bits makes the package four times smaller and the dish tastes almost the same, until you pack it too tightly.
- **Ollama** and **llama.cpp** are home kitchens: easy tools that run a model on a laptop for one person. **vLLM** is a catering kitchen: a server program that cooks for hundreds of guests at once on a GPU.
- The **Hugging Face Hub** is the supermarket: the website where almost every open model is published, each with a **model card** (its label: what it is for, how it was tested, its licence).
- The **licence** is the fine print on the box. Some say "cook whatever you like", some say "not for restaurants". "Open weights" is not the same as **open source**: a fully open-source model also publishes its training code and data under an open licence, and most popular models do not.

### Step by step: will it fit on a 16 GB laptop?

You have a laptop with 16 GB of memory and want a local assistant. The rule of thumb for the weights alone is:

```text
bytes ≈ parameters × bits per weight ÷ 8
```

1. **An 8B model at full 16-bit precision:** 8 billion × 16 ÷ 8 = 16 GB. That uses all your memory before the operating system, browser or anything else. It will not run well.
2. **The same 8B model at 4-bit:** 8 billion × 4 ÷ 8 = 4 GB, plus a little overhead for the file format. That fits comfortably.
3. **A 70B model at 4-bit:** 70 billion × 4 ÷ 8 = 35 GB. Does not fit, however you pack it.
4. **Remember the extra memory.** While the model works, it stores a running summary of every token in the conversation, the **KV cache**. It grows with the length of the conversation and with the number of people using the model at once. For long documents it can approach the size of the weights. So leave headroom.
5. **Choose and run.** You pick an 8B **instruct** model (one trained to follow instructions and chat, unlike a **base** model, which only continues text) in a 4-bit file. With Ollama this is two commands: one downloads the model, the other sends it a prompt.
6. **Connect your code.** Ollama starts a small local server. Because it copies the request format of OpenAI's API, any standard client library can talk to it by changing only the server address to `http://localhost:11434/v1`.

| Model | 16-bit weights | 4-bit weights | Fits in 16 GB? |
| --- | --- | --- | --- |
| 8B | 16 GB | 4 GB | Only at 4-bit |
| 70B | 140 GB | 35 GB | No |

A useful rule from practice: for the same memory, a bigger model at 4-bit usually beats a smaller model at 16-bit. Below about 4 bits, quality drops noticeably, especially for code and maths.

### Reading the labels

- **File formats.** On the Hub, weights usually come as **safetensors** files, a safe format used by Python tools and vLLM. Laptop tools use **GGUF**, a single file holding the weights, the tokenizer (the piece that splits text into tokens) and settings, usually already quantised. Avoid old pickle-based `.bin` files from unknown publishers: loading them can run hidden code.
- **Quantisation names.** A GGUF name like `Q4_K_M` reads as "about 4 bits per weight, K-quant method, medium variant". `Q4_K_M` and `Q5_K_M` are the usual sweet spot; `Q8_0` is near-lossless at half the 16-bit size.
- **Mixture of experts (MoE).** Some models contain many "expert" sub-networks and use only a few for each token. They run about as fast as a much smaller model, but you still need memory for all the parameters.
- **Gated models.** Some repos make you accept the licence on the website and log in before downloading.

### Why a server like vLLM exists

A laptop tool answers one request at a time. A production service gets many at once. vLLM keeps the GPU busy with **continuous batching** (new requests join the batch already being processed instead of waiting their turn) and stores the KV cache in small blocks so little memory is wasted (**PagedAttention**). It also speaks the OpenAI-style API, so the same client code works against a laptop, a vLLM server or a hosted API.

### When you will meet this

- A team says customer data cannot be sent to an outside API: a self-hosted open-weight model is the usual answer.
- A high-volume, narrow task (classifying tickets, extracting fields) costs too much on a large hosted model: a small open model, maybe fine-tuned, can be cheaper.
- You read a model card: check its size, whether it is instruct or base, the file format and the licence (commercial use, user-count limits, and the fact that fine-tuned copies inherit it).
- Someone claims "it is free": count hardware, idle GPU time and engineering effort. Test quality on your own examples, because the best hosted models are usually still ahead on hard reasoning.

## Core idea

### Open weights versus open source versus hosted

A language model is two things: a small amount of code that describes the architecture, and a very large file of numbers (the weights) produced by training. Who can see and use those numbers decides the category.

| Kind | What you get | Example |
| --- | --- | --- |
| **Hosted (closed) model** | Only an API. Weights stay private. | Claude, GPT, Gemini |
| **Open-weight model** | Downloadable weights, usually with a licence that limits some uses. Training data and code are often not released. | Llama, Mistral, Qwen, Gemma, DeepSeek |
| **Fully open-source model** | Weights, training code and data, all under a permissive licence. | OLMo and similar research releases |

Most models people call "open source" are really open-weight. That distinction matters mostly for the **licence** (see below).

### The main model families

Family names persist across versions, but version numbers change every few months, so treat any specific number you read in a blog post as out of date and check the Hub.

| Family | Maker | Typical strengths |
| --- | --- | --- |
| **Llama** | Meta | Broad ecosystem, many fine-tunes, sizes from small to very large. Custom community licence. |
| **Mistral** (and Mixtral, Ministral) | Mistral AI | Efficient mid-size models, good multilingual and coding variants. Some releases are Apache 2.0, others use a more restrictive licence. |
| **Qwen** | Alibaba | Strong multilingual, coding and reasoning models in many sizes, many under Apache 2.0. |
| **Gemma** | Google DeepMind | Small, efficient models that run on consumer hardware, with a custom Gemma licence. |
| **DeepSeek** | DeepSeek | Large reasoning and coding models, often released under a permissive licence such as MIT. |

Two design ideas show up in these model cards:

- **Dense versus mixture-of-experts (MoE).** A dense model uses all its parameters for every token. An **MoE** model has many "expert" sub-networks and activates only a few per token, so a 200B-parameter MoE may run at the speed of a much smaller dense model but still needs memory for all 200B.
- **Base versus instruct.** A **base** model only continues text. An **instruct** (or "chat") model was further trained to follow instructions and uses a **chat template**, a fixed text format for system, user and assistant turns. Use the instruct variant unless you plan to fine-tune yourself (see [[fine-tuning]]).

A **parameter** is one learned number; "8B" means about eight billion of them. More parameters usually means better quality and more memory.

### Why run a model yourself?

Good reasons: data must not leave your machine or network, you need predictable cost at high volume, you want to fine-tune and own the result, you need offline use, or you want to inspect and control the model. Weak reasons: "it's free" (hardware and engineering time are not free) or "it's as good as the best hosted model" (the largest hosted models are usually ahead on hard reasoning and long agentic tasks; compare on your own task with an eval, see [[evals]]).

### The Hugging Face Hub and transformers

The **Hugging Face Hub** is the main place to find models, datasets and demos. Each model has a **repo** with weight files, a **model card** (description, intended use, licence, benchmarks) and a version history. A repo ID looks like `organisation/model-name`.

The **transformers** library is the standard Python library for loading these models. A **tokenizer** converts text to token IDs and back; a **model** class turns token IDs into next-token probabilities; `generate()` repeats that to produce text. Some models are **gated**: you must accept their licence on the model page and log in with an access token before downloading.

Weights come in different **file formats**:

| Format | Used by | Notes |
| --- | --- | --- |
| **safetensors** | transformers, vLLM | Safe, fast-loading tensor format. Prefer it over pickle-based `.bin` files, which can run arbitrary code when loaded. |
| **GGUF** | llama.cpp, Ollama, LM Studio | A single file that holds weights, tokenizer and metadata, designed for CPU and consumer-GPU inference, often quantised. |
| **AWQ / GPTQ / FP8 checkpoints** | vLLM, transformers | Pre-quantised weights for GPU serving. |

### Quantisation: fitting big models in small memory

Weights are normally stored as 16-bit numbers (**FP16** or **BF16**), two bytes each. **Quantisation** stores them with fewer bits (8, 5, 4 or even 2), trading a little accuracy for large memory and speed savings.

A rough rule for memory needed just for the weights:

```text
bytes ≈ parameters × bits per weight ÷ 8
8B model at 16-bit  ≈ 8e9 × 2   = 16 GB
8B model at 4-bit   ≈ 8e9 × 0.5 =  4 GB (plus a bit extra for format overhead)
70B model at 4-bit  ≈ 70e9 × 0.5 = 35 GB
```

On top of that you need memory for the **KV cache**, the stored attention state for each token in the context. It grows with context length and number of simultaneous users, and for long contexts it can rival the weights themselves.

The common GGUF quantisation names look like `Q4_K_M` or `Q5_K_M`. Read them as "about 4 (or 5) bits per weight, K-quant method, medium variant". Practical guidance:

- **Q8_0**: near-lossless, about half the size of FP16.
- **Q5_K_M and Q4_K_M**: the usual sweet spot for local use; small quality loss.
- **Q3 and below**: noticeable degradation, use only when memory forces it.
- Bigger model at 4-bit usually beats smaller model at 16-bit for the same memory.

On GPUs, 4-bit methods such as **AWQ** and **GPTQ**, and FP8 on recent hardware, play the same role. In training, **bitsandbytes** provides 4-bit loading that QLoRA relies on.

### Running locally: Ollama and llama.cpp

**llama.cpp** is a C/C++ inference engine that runs GGUF models efficiently on CPUs, Apple Silicon and GPUs. It ships `llama-cli` (terminal chat) and `llama-server` (an HTTP server with an OpenAI-compatible API).

**Ollama** wraps llama.cpp-style inference in a friendly tool: it downloads models by name, manages a local server on port 11434, and exposes both its own API and an OpenAI-compatible endpoint at `/v1`. A **Modelfile** lets you bake in a system prompt and parameters under a custom name.

### Serving at scale: vLLM

A laptop tool handles one or two users. A production server must handle many requests at once. **vLLM** is a high-throughput inference server for GPUs. Its key ideas:

- **Continuous batching**: new requests join the running batch at every step instead of waiting for it to finish.
- **PagedAttention**: the KV cache is stored in small blocks, like virtual memory pages, wasting little GPU memory.
- **Tensor parallelism**: one model is split across several GPUs.

`vllm serve <model>` starts an OpenAI-compatible server. Alternatives with similar goals include SGLang and Hugging Face's Text Generation Inference.

### OpenAI-compatible APIs

Almost every local server copies the shape of the OpenAI Chat Completions API: `POST /v1/chat/completions` with `model` and `messages`. That means you can point a standard client at `http://localhost:11434/v1` (Ollama) or `http://localhost:8000/v1` (vLLM) by changing only the `base_url`. This makes it easy to swap between hosted and local models behind one interface, but compatibility is partial: advanced features like tool calling, structured output and vision depend on the model and the server, so test them. Claude's own API uses the Messages format (see [[messages-api-basics]]); gateways and some SDK wrappers translate between formats.

### Licences

Always check the licence on the model card before shipping. Common patterns:

| Licence type | What it usually means |
| --- | --- |
| **Apache 2.0 / MIT** | Permissive: commercial use, modification and redistribution allowed with attribution. |
| **Custom community licence** (Llama, Gemma) | Commercial use allowed with conditions: an acceptable-use policy, attribution or naming rules, sometimes a user-count threshold above which you need a separate agreement. |
| **Non-commercial or research-only** | Cannot be used in a paid product. |

Also remember that fine-tunes inherit the base model's licence, and that the licence of the **weights** is separate from the licence of the **training data** and of the **code** in the repo.

### Choosing hosted versus self-hosted

```mermaid
flowchart TD
  S["New LLM feature"] --> Q1["Data must stay on your own infrastructure?"]
  Q1 -->|"yes"| L["Open-weight model, self-hosted"]
  Q1 -->|"no"| Q2["Need top quality on hard tasks?"]
  Q2 -->|"yes"| H["Hosted frontier model via API"]
  Q2 -->|"no"| Q3["Very high volume, narrow task?"]
  Q3 -->|"yes"| L2["Small open model, maybe fine-tuned"]
  Q3 -->|"no"| H2["Hosted API: simplest"]
```

Many teams use both: a hosted model for hard reasoning and agents, a small local model for high-volume classification, embeddings or private data.

## Example

These examples use small models so they run on a laptop. Model names are examples; browse the Ollama library and the Hub for current versions.

### 1. Run a model with Ollama and call it from Python

Install Ollama from ollama.com, then pull and chat:

```bash
# Download a small instruct model (a few GB, 4-bit quantised GGUF by default)
ollama pull qwen3:4b

# One-shot prompt from the terminal
ollama run qwen3:4b "In one sentence, what is quantisation?"

# See what is installed and how big it is
ollama list
```

Expected output (wording will vary):

```text
Quantisation stores a model's numbers with fewer bits to make it smaller and faster at a small cost in accuracy.

NAME          ID            SIZE     MODIFIED
qwen3:4b      a1b2c3d4e5f6  2.5 GB   10 seconds ago
```

Now call the same model through its OpenAI-compatible endpoint with the standard `openai` package (`pip install openai`):

```python
from openai import OpenAI

# Ollama ignores the API key but the client requires a non-empty one
client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")

resp = client.chat.completions.create(
    model="qwen3:4b",                      # must match a name from `ollama list`
    messages=[
        {"role": "system", "content": "Answer in one short sentence."},
        {"role": "user", "content": "Why run an LLM locally?"},
    ],
    temperature=0.2,
)
print(resp.choices[0].message.content)
```

Expected output:

```text
Running locally keeps your data on your machine and works offline with no per-token fees.
```

To bake in a persona, create a `Modelfile` and build it:

```bash
cat > Modelfile <<'EOF'
FROM qwen3:4b
SYSTEM You are a terse code reviewer. Reply with at most three bullet points.
PARAMETER temperature 0.1
EOF

ollama create reviewer -f Modelfile     # builds a new local model named "reviewer"
ollama run reviewer "Review: for i in range(len(xs)): print(xs[i])"
```

### 2. Load a model from the Hub with transformers

```bash
pip install transformers accelerate torch
# For gated models (such as Llama or Gemma) accept the licence on the model page, then:
# huggingface-cli login
```

```python
from transformers import pipeline

# A "pipeline" bundles tokenizer + model + generation settings
pipe = pipeline(
    "text-generation",
    model="Qwen/Qwen3-0.6B",   # small enough for CPU; any instruct repo ID works
    device_map="auto",          # uses a GPU if present, otherwise CPU
    torch_dtype="auto",         # loads in the dtype stored in the repo (usually BF16)
)

# Passing a list of messages applies the model's own chat template automatically
messages = [{"role": "user", "content": "Give me three names for a coffee shop."}]
out = pipe(messages, max_new_tokens=60, do_sample=False)

# generated_text holds the whole conversation; the last item is the new reply
print(out[0]["generated_text"][-1]["content"])
```

Expected output (first run downloads the weights into `~/.cache/huggingface`):

```text
1. Bean There
2. The Daily Grind
3. Morning Brew House
```

If you want 4-bit loading on a GPU, add `bitsandbytes` and pass a quantisation config. This is how you fit a 7B to 8B model into about 6 GB of VRAM:

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

bnb = BitsAndBytesConfig(
    load_in_4bit=True,                       # store weights in 4 bits
    bnb_4bit_quant_type="nf4",               # NormalFloat4, designed for LLM weights
    bnb_4bit_compute_dtype=torch.bfloat16,   # do the maths in 16-bit for accuracy
)
tok = AutoTokenizer.from_pretrained("Qwen/Qwen3-8B")
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-8B", quantization_config=bnb, device_map="auto")
print(f"{model.get_memory_footprint() / 1e9:.1f} GB")   # roughly 5-6 GB instead of ~16 GB
```

### 3. Serve with vLLM and call it like any OpenAI endpoint

This needs a Linux machine with an NVIDIA GPU (vLLM also has other backends, see its docs).

```bash
pip install vllm

# Starts an OpenAI-compatible server on port 8000
# --max-model-len caps context to limit KV-cache memory
# --gpu-memory-utilization is the fraction of GPU memory vLLM may use
vllm serve Qwen/Qwen3-8B --max-model-len 8192 --gpu-memory-utilization 0.90
```

Expected log tail:

```text
INFO: Started server process
INFO: Uvicorn running on http://0.0.0.0:8000
```

Call it with curl, or with the same Python client as before by changing only `base_url`:

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Qwen/Qwen3-8B",
    "messages": [{"role": "user", "content": "Say hello in French."}],
    "max_tokens": 30
  }'
```

Expected output (trimmed):

```json
{"choices":[{"message":{"role":"assistant","content":"Bonjour !"},"finish_reason":"stop"}],
 "usage":{"prompt_tokens":14,"completion_tokens":4,"total_tokens":18}}
```

To compare local and hosted quality on your own task, write one function that takes a client and a model name, run the same test prompts through both, and score them with the approach in [[evals]].

## Pitfalls

- **Assuming "open" means "free to use however you like".** Licences differ a lot. Read the model card, check commercial-use and user-count clauses, and remember fine-tunes inherit them.
- **Underestimating memory.** Weights are only part of it; the KV cache grows with context length and concurrent users. Cap `--max-model-len`, leave headroom, and test with realistic prompts.
- **Over-quantising.** Going to 2 or 3 bits to squeeze a model in can wreck quality, especially for code and maths. Prefer a smaller model at Q4 to Q8 over a bigger one at Q2, and measure on your own task.
- **Using a base model as a chat model.** It will ramble or continue your text. Pick the instruct variant and let the tokenizer's chat template format the messages.
- **Wrong chat template.** Hand-formatting prompts with the wrong special tokens silently lowers quality. Use `apply_chat_template` or the server's `/chat/completions` endpoint.
- **Trusting benchmark scores.** Leaderboards are gamed and rarely match your task. Build a small eval set and compare candidates directly.
- **Loading untrusted weights.** Pickle-based `.bin` or `.pt` files can execute code on load. Prefer safetensors and well-known publishers, and avoid `trust_remote_code=True` unless you have read the code.
- **Assuming full API compatibility.** Tool calling, JSON mode and vision vary by model and server. Test every feature you depend on.

> **Note:** Open-weight does not mean cheaper by default. Count GPU hours, idle capacity, engineering time and on-call burden. Self-hosting usually wins on privacy and very high steady volume, and hosted APIs usually win on quality per effort at low or spiky volume.

## Revision questions

<details>
<summary>What is the difference between an open-weight model and an open-source model?</summary>

An open-weight model lets you download the trained weights, usually under a licence with conditions, but training data and code may not be released. A fully open-source model also releases code and data under an open licence. Llama, Gemma, Qwen and DeepSeek are open-weight.

</details>

<details>
<summary>Roughly how much memory do the weights of an 8B-parameter model need at 16-bit and at 4-bit?</summary>

At 16-bit each weight takes 2 bytes, so about 16 GB. At 4-bit each takes about half a byte, so about 4 GB plus some overhead. You also need memory for the KV cache, which grows with context length and concurrent requests.

</details>

<details>
<summary>What does a GGUF file contain and which tools use it?</summary>

GGUF is a single-file format holding the (often quantised) weights, tokenizer and metadata. llama.cpp, Ollama and LM Studio use it for CPU and consumer-GPU inference. GPU servers like vLLM usually load safetensors or AWQ/GPTQ/FP8 checkpoints instead.

</details>

<details>
<summary>Why is vLLM better than a simple script for serving many users?</summary>

It uses continuous batching to merge new requests into running batches, and PagedAttention to store the KV cache in small blocks with little waste. Together these give much higher throughput per GPU than handling requests one at a time.

</details>

<details>
<summary>What does "OpenAI-compatible API" let you do, and what is the catch?</summary>

You can use a standard OpenAI client against a local or self-hosted server by changing only `base_url` and the model name, so swapping models is easy. The catch is that compatibility is partial: tool calling, structured output and vision depend on the model and server, so you must test them.

</details>

<details>
<summary>Name three things to check before putting an open-weight model in a commercial product.</summary>

The licence terms (commercial use, acceptable-use policy, user-count thresholds), whether your fine-tune or derivative inherits restrictions, and whether quality on your own eval set is good enough. Also check hosting cost and support for the features you need.

</details>

## Related

- [[fine-tuning]] for adapting an open-weight model to your task
- [[claude-api]] for the hosted alternative
- [[cloud-providers]] for managed hosting of models
- [[evals]] for comparing models fairly
- [[rag]] for adding your data without training
- [[messages-api-basics]] for the Claude Messages format
