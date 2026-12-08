---
title: "Fine-tuning language models"
summary: "When to fine-tune instead of prompting or using RAG, how supervised fine-tuning, LoRA and QLoRA work, how to prepare and evaluate a dataset, an overview of preference tuning (DPO, RLHF), and the tools: Hugging Face TRL and Unsloth."
parent: open-source-models
order: 10
level: advanced
tags: [ai-engineering, fine-tuning, lora, training]
updated: 2026-12-08
sources:
  - https://huggingface.co/docs/trl/index
  - https://huggingface.co/docs/peft/index
  - https://docs.unsloth.ai/
  - https://arxiv.org/abs/2106.09685
  - https://arxiv.org/abs/2305.14314
  - https://arxiv.org/abs/2305.18290
---

## TL;DR

**Fine-tuning** continues training a pre-trained model on your own examples so it changes how it behaves: its style, format, domain vocabulary or task skill. It is the last tool to reach for: try better prompts first, then retrieval ([[rag]]) for knowledge, and fine-tune only when you need consistent behaviour that prompting cannot give, or a small cheap model that matches a big one on a narrow task. In practice you use **LoRA** or **QLoRA**, which train a tiny add-on instead of the whole model, with libraries such as Hugging Face TRL or Unsloth, and you judge success with a held-out eval set.

## Core idea

### Prompt, RAG or fine-tune?

A fine-tune bakes behaviour into the weights. That is powerful but slow to iterate on and awkward to update. Use this order:

| Problem | First try | Why |
| --- | --- | --- |
| Model ignores format or tone | Better prompt, few-shot examples ([[few-shot-examples]]), structured output ([[structured-output]]) | Minutes to test, free to change. |
| Model lacks facts about your data | Retrieval ([[rag]]) | Facts change; weights are a poor database. Retrieval can cite sources and update instantly. |
| Model must follow a house style or schema on every call, and prompts are long | **Fine-tune** | Behaviour moves into weights, prompts shrink, latency and cost fall. |
| Big model works but is too slow or costly for high volume | **Fine-tune a small model** on the big model's outputs (**distillation**) | A tuned 3B to 8B model can match a large one on one narrow task. |
| Model must learn a new skill or language it barely knows | Fine-tune (maybe after **continued pre-training** on raw text) | Prompts cannot add skills the model lacks. |

Fine-tuning is **not** a good way to teach facts. It tends to teach style and format, may memorise some facts unreliably, and can cause hallucinated "confident" answers about material it half-learned.

```mermaid
flowchart TD
  A["Task underperforms"] --> B["Improve prompt and examples"]
  B -->|"good enough"| Z["Ship it"]
  B -->|"still failing"| C["Is it a knowledge gap?"]
  C -->|"yes"| D["Add retrieval: RAG"]
  C -->|"no: behaviour or cost"| E["Have 500+ quality examples and an eval set?"]
  D -->|"good enough"| Z
  D -->|"still failing"| E
  E -->|"yes"| F["Fine-tune: SFT with LoRA"]
  E -->|"no"| G["Collect data and build evals first"]
  F --> H["Evaluate on held-out set"]
  H -->|"better"| Z
  H -->|"worse"| G
```

Note that Claude itself can be a teacher or judge in such a pipeline: a strong hosted model generates or grades training examples, and a small open model learns from them (check the provider's terms of use for training on model outputs). Fine-tuning options for hosted models differ by provider and change over time, so check current documentation rather than assuming a given Claude model can be fine-tuned.

### Full fine-tuning versus parameter-efficient fine-tuning

A model has billions of **parameters** (weights). **Full fine-tuning** updates all of them. Training needs memory not only for weights but also for **gradients** (the direction to nudge each weight) and **optimizer states** (extra running statistics, two per weight for Adam). That is roughly 12 to 16 bytes per parameter, so an 8B model needs well over 100 GB. Few people have that.

**Parameter-efficient fine-tuning (PEFT)** freezes the original weights and trains a small number of new ones. The dominant method is **LoRA** (Low-Rank Adaptation).

### How LoRA works

For a big weight matrix `W` (say 4096 by 4096, about 16.8 million numbers), LoRA does not change `W`. It learns two thin matrices `A` (4096 by r) and `B` (r by 4096), where **rank** `r` is small, such as 8 or 16. The effective weight becomes `W + (alpha / r) × B·A`. With `r = 16`, the add-on has about 131 thousand numbers instead of 16.8 million, under 1 percent.

Key LoRA settings:

- **rank (`r`)**: capacity of the adapter. 8 to 64 covers most uses. Higher is not always better.
- **alpha**: a scaling factor. A common rule is `alpha = r` or `alpha = 2r`.
- **target modules**: which layers get adapters. Applying them to all linear layers (`q_proj`, `k_proj`, `v_proj`, `o_proj` and the MLP projections) usually works better than attention only.
- **dropout**: a little (0 to 0.1) regularises small datasets.

The result is a small **adapter** file (tens to hundreds of MB) that you load on top of the unchanged base model, or **merge** into the base weights to get a normal standalone model. Because adapters are small, one base model in memory can serve many adapters (one per customer or task); vLLM supports this ("multi-LoRA serving", see [[open-source-models]]).

**QLoRA** adds one more trick: load the frozen base model in 4-bit (NF4 quantisation) and train LoRA adapters in 16-bit on top. This brings 7B to 8B fine-tuning within reach of a single 16 to 24 GB GPU, with quality close to 16-bit LoRA in the original paper.

### Supervised fine-tuning (SFT)

**Supervised fine-tuning** is the standard first step. You show the model examples of the input and the ideal output and train it to reproduce them. The training loss is **cross-entropy** on the next token, usually computed only on the assistant's reply (so the model learns to answer, not to imitate the user).

A training example for a chat model is a list of messages in the **conversational format**:

```json
{"messages": [
  {"role": "system", "content": "You classify support tickets."},
  {"role": "user", "content": "I was charged twice this month."},
  {"role": "assistant", "content": "{\"category\": \"billing\", \"urgency\": \"high\"}"}
]}
```

Stored one per line in a **JSONL** file. The trainer applies the model's chat template to turn this into the exact token sequence the model expects.

### Dataset preparation: where most of the quality comes from

Data quality beats data quantity. A few hundred to a few thousand clean, diverse examples often beat tens of thousands of noisy ones for style and format tasks.

1. **Define the task and the output format first.** Write down what a perfect answer looks like.
2. **Collect real inputs.** Use real user requests, logs and tickets (with privacy removed), not only invented ones.
3. **Get gold outputs.** From human experts, from existing high-quality records, or from a stronger model followed by human review.
4. **Clean.** Remove duplicates, near-duplicates, wrong answers, personal data and secrets, and inconsistent formats.
5. **Cover the edge cases.** Include refusals, empty inputs, multilingual inputs and typical failure cases in proportion to how often they occur.
6. **Split before you look.** Keep a **train** set, a **validation** set (to watch for overfitting during training) and a **test** set that you never train on and use only to compare final models. Make sure splits do not leak the same conversation or document into more than one.

### Training hyperparameters in plain words

- **Learning rate**: step size. LoRA commonly uses around `1e-4` to `2e-4`; full fine-tuning uses far smaller values (around `1e-5`). Too high destroys the model, too low learns nothing.
- **Epochs**: passes over the data. 1 to 3 is typical. More risks **overfitting**, where the model memorises training examples and gets worse on new ones.
- **Batch size**: examples per update. When memory is tight, use a small per-device batch and **gradient accumulation** to simulate a bigger one.
- **Max sequence length**: longest example in tokens. Longer means more memory.
- **Packing**: concatenating short examples into one sequence to avoid wasted padding.

Watch the **training loss** (should fall) and the **validation loss** (should fall, then flatten). If validation loss rises while training loss keeps falling, you are overfitting: stop earlier or add data.

### Evaluating a fine-tune

Loss alone does not tell you the model is better at your job. Evaluate like any other model change (see [[evals]]):

- A fixed **test set** of inputs with expected outputs, scored automatically where possible (exact match, valid JSON, classification accuracy) and with a rubric-based LLM judge or human review where not.
- **Compare against baselines**: the base model with your best prompt, and with few-shot examples. If a well-prompted base model matches your fine-tune, you did not need to fine-tune.
- **Regression checks**: make sure general abilities and safety behaviour did not collapse (this is **catastrophic forgetting**, more likely with high learning rates and narrow data).
- **Check real traffic** with shadow testing before switching.

### Preference tuning: DPO and RLHF overview

SFT teaches "this is a good answer". **Preference tuning** teaches "this answer is better than that one", which suits qualities that are easier to compare than to write: helpfulness, tone, safety, conciseness.

- **RLHF** (reinforcement learning from human feedback): humans rank pairs of answers; a **reward model** learns to predict those rankings; then a reinforcement-learning algorithm (typically PPO or a variant such as GRPO) updates the language model to earn higher reward, with a penalty for drifting too far from the starting model. It is powerful but complex and unstable.
- **DPO** (Direct Preference Optimization): skips the separate reward model and the RL loop. You give it triples of **prompt, chosen answer, rejected answer**, and it directly raises the likelihood of chosen over rejected relative to a frozen **reference model**. It is far simpler and is the usual starting point for open models.
- **RLAIF and constitutional approaches**: an AI model, guided by written principles, produces the preference labels instead of humans.
- **Reinforcement learning with verifiable rewards**: for tasks with checkable answers (maths, code that passes tests), the reward is computed automatically. This is how many recent reasoning models are trained.

Typical pipeline: SFT first, then DPO on preference pairs.

```mermaid
flowchart LR
  P["Pre-trained base model"] --> S["SFT: instruction examples"]
  S --> D["Preference tuning: DPO or RLHF"]
  D --> E["Evaluate on test set"]
  E --> M["Merge adapter and export"]
  M --> V["Serve: vLLM or GGUF for Ollama"]
```

### The tools

- **Hugging Face TRL** (Transformer Reinforcement Learning): the main open library for post-training. It provides `SFTTrainer`, `DPOTrainer`, `GRPOTrainer` and reward-model training, built on `transformers`.
- **PEFT**: Hugging Face's library that implements LoRA and other adapter methods; TRL uses it through a `peft_config`.
- **Unsloth**: a library with hand-optimised kernels that makes LoRA and QLoRA training faster and lighter on memory on a single GPU, with notebooks for many model families and export to GGUF.
- **Others**: Axolotl and LLaMA-Factory (config-file driven), `torchtune` (PyTorch-native), and managed fine-tuning services from cloud providers.

## Explained simply

Imagine a talented new hire who has read half the internet. They can write on anything, but they do not know your company's house style.

- **Prompting** is handing them a style sheet each morning. Cheap, immediate, but you must repeat it every day and it takes up their desk space (context).
- **RAG** is giving them access to the company library. They look things up when needed, so facts stay current.
- **Fine-tuning** is sending them on a short training course with 1,000 worked examples. Afterwards they write in your style without being reminded. But the course takes time and money, and what they learned is hard to edit later.
- **LoRA** is not retraining the whole person; it is giving them a thin handbook of adjustments that sits on top of everything they already know. You can swap handbooks per client.
- **QLoRA** is the same handbook trick, but the person's original knowledge is stored in a compressed form so the course fits in a small classroom (a small GPU).
- **DPO** is showing them two drafts of a reply and saying "this one is better than that one", over and over, until their taste improves.

If they fail the course exam (your held-out test set), you do not ship them to customers.

## Example

These examples assume a Linux machine with a CUDA GPU (a 16 GB card is enough for the small model used here). Library APIs evolve, so if an argument name has changed, check the TRL and PEFT docs for your installed version.

### 1. Prepare a dataset and run SFT with LoRA using TRL

```bash
pip install -U trl peft transformers datasets accelerate bitsandbytes
```

First create `train.jsonl` (use at least a few hundred real lines in practice; three are shown):

```json
{"messages":[{"role":"user","content":"Ticket: I was charged twice."},{"role":"assistant","content":"billing"}]}
{"messages":[{"role":"user","content":"Ticket: App crashes when I open settings."},{"role":"assistant","content":"bug"}]}
{"messages":[{"role":"user","content":"Ticket: How do I export my data?"},{"role":"assistant","content":"how-to"}]}
```

Then the training script `sft.py`:

```python
from datasets import load_dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

# Load the JSONL file and carve out 10% as a validation set
ds = load_dataset("json", data_files="train.jsonl")["train"].train_test_split(test_size=0.1, seed=42)

peft_config = LoraConfig(
    r=16, lora_alpha=32, lora_dropout=0.05,   # rank 16, alpha 2x rank
    target_modules="all-linear",              # adapters on every linear layer
    task_type="CAUSAL_LM",
)

args = SFTConfig(
    output_dir="ticket-lora",
    num_train_epochs=2,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,            # effective batch size 16
    learning_rate=2e-4,                       # typical for LoRA
    eval_strategy="steps", eval_steps=20,     # compute validation loss regularly
    logging_steps=10,
    bf16=True,
)

trainer = SFTTrainer(
    model="Qwen/Qwen3-0.6B",                  # TRL loads the model and tokenizer from this ID
    args=args,
    train_dataset=ds["train"],
    eval_dataset=ds["test"],
    peft_config=peft_config,
)
trainer.train()
trainer.save_model("ticket-lora")              # saves only the small adapter
```

Run with `python sft.py`. Expected log excerpt:

```text
{'loss': 2.31, 'epoch': 0.2}
{'eval_loss': 1.12, 'epoch': 0.8}
{'loss': 0.54, 'epoch': 1.6}
{'eval_loss': 0.61, 'epoch': 2.0}
```

Training loss falls and validation loss falls too, then flattens. The adapter directory `ticket-lora/` holds a few MB of files.

### 2. QLoRA on a bigger model, then evaluate against a baseline

For an 8B model on a 16 to 24 GB GPU, load the base in 4-bit and pass it to the same trainer:

```python
import torch
from transformers import AutoModelForCausalLM, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer
from peft import LoraConfig

bnb = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                         bnb_4bit_compute_dtype=torch.bfloat16)
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-8B", quantization_config=bnb, device_map="auto")

trainer = SFTTrainer(
    model=model,
    args=SFTConfig(output_dir="ticket-qlora", num_train_epochs=2, learning_rate=2e-4,
                   per_device_train_batch_size=2, gradient_accumulation_steps=8, bf16=True,
                   gradient_checkpointing=True),   # trades compute for memory
    train_dataset=ds["train"], eval_dataset=ds["test"],
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear", task_type="CAUSAL_LM"),
)
trainer.train()
trainer.save_model("ticket-qlora")
```

Now compare with the untuned model on a held-out test file `test.jsonl` (same format, never used in training):

```python
import json, torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

tok = AutoTokenizer.from_pretrained("Qwen/Qwen3-8B")
base = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-8B", torch_dtype=torch.bfloat16, device_map="auto")
tuned = PeftModel.from_pretrained(base, "ticket-qlora")   # base + adapter

def predict(model, prompt):
    ids = tok.apply_chat_template([{"role": "user", "content": prompt}], add_generation_prompt=True,
                                  return_tensors="pt").to(model.device)
    out = model.generate(ids, max_new_tokens=8, do_sample=False)
    return tok.decode(out[0][ids.shape[1]:], skip_special_tokens=True).strip()

rows = [json.loads(l) for l in open("test.jsonl")]
hits = sum(predict(tuned, r["messages"][0]["content"]) == r["messages"][1]["content"] for r in rows)
print(f"fine-tuned exact-match accuracy: {hits}/{len(rows)}")
# Run the same loop on the base model with `with tuned.disable_adapter():` for the baseline
```

Expected output:

```text
fine-tuned exact-match accuracy: 47/50
```

Always also score a prompted baseline. If the base model with a good prompt gets 46 out of 50, the fine-tune barely helped.

### 3. DPO and export with Unsloth

Create preference data, one JSON object per line, with `prompt`, `chosen` and `rejected`:

```json
{"prompt":"Explain DNS in one sentence.","chosen":"DNS translates names like example.com into IP addresses.","rejected":"DNS is a very complex system with many parts, including resolvers, root servers and many other things."}
```

Run DPO with TRL (in a real pipeline, start from your merged SFT model instead of the base ID):

```python
from datasets import load_dataset
from trl import DPOConfig, DPOTrainer
from peft import LoraConfig

prefs = load_dataset("json", data_files="prefs.jsonl")["train"]

trainer = DPOTrainer(
    model="Qwen/Qwen3-0.6B",
    args=DPOConfig(output_dir="dpo-out", beta=0.1,        # beta: how strongly to stay near the reference
                   learning_rate=5e-6, per_device_train_batch_size=2, num_train_epochs=1),
    train_dataset=prefs,
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear", task_type="CAUSAL_LM"),
)
trainer.train()
```

With a LoRA config, TRL uses the model with adapters disabled as the reference, so no second copy is needed. With Unsloth you load and patch the model for faster training, then export for Ollama:

```python
from unsloth import FastLanguageModel

model, tok = FastLanguageModel.from_pretrained("unsloth/Qwen3-4B", max_seq_length=2048, load_in_4bit=True)
model = FastLanguageModel.get_peft_model(model, r=16, lora_alpha=16,
                                         target_modules=["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"])
# ... train with TRL's SFTTrainer exactly as in example 1 ...
model.save_pretrained_gguf("ticket-gguf", tok, quantization_method="q4_k_m")   # merges adapter and writes a GGUF
```

Then run it locally:

```bash
echo 'FROM ./ticket-gguf/unsloth.Q4_K_M.gguf' > Modelfile   # file name may differ; check the output folder
ollama create ticket-bot -f Modelfile
ollama run ticket-bot "Ticket: I forgot my password."
```

Expected output:

```text
how-to
```

## Pitfalls

- **Fine-tuning to add facts.** The model will blur or invent details. Use retrieval for knowledge and fine-tune for behaviour.
- **Skipping the baseline.** Without a prompted-base-model comparison you cannot tell if tuning helped. Build the eval set first and score every candidate.
- **Tiny, messy, or synthetic-only data.** Errors in the data become errors in the model. Clean, deduplicate, review samples by hand, and mix in real examples.
- **Test-set leakage.** Near-duplicate tickets across train and test inflate scores. Split by conversation, customer or document, not by row.
- **Overfitting and forgetting.** Many epochs, high learning rates and narrow data make the model memorise and lose general skills. Use a validation set, 1 to 3 epochs and a regression suite.
- **Wrong chat template or missing end token.** The model then never stops or answers oddly. Train and serve with the same chat template, and let the trainer apply it.
- **Training on the prompt too.** Computing loss on user text teaches imitation of users. Use assistant-only loss where the trainer supports it.
- **Ignoring licences and data rights.** The tuned model inherits the base licence, and your training data (and any outputs of other providers' models) may carry terms. Check both.

> **Note:** Treat the adapter plus the dataset, config and eval results as a versioned artifact. A fine-tune that you cannot reproduce or compare to the previous version becomes a liability the first time the base model is upgraded, because you must retrain on the new base.

## Revision questions

<details>
<summary>When should you choose fine-tuning over prompting or RAG?</summary>

Fine-tune when you need consistent behaviour (format, tone, a narrow skill) that prompts cannot reliably deliver, or when you want a small cheap model to match a large one on a narrow, high-volume task. Use RAG for knowledge that changes or needs citations, and prompting for everything you can solve cheaply first.

</details>

<details>
<summary>How does LoRA reduce training cost?</summary>

It freezes the original weights and trains two small low-rank matrices per target layer whose product is added to the frozen weight. That is often under 1 percent of the parameters, so gradients and optimizer states take little memory, and the output is a small adapter file.

</details>

<details>
<summary>What is QLoRA and what does it add to LoRA?</summary>

QLoRA loads the frozen base model in 4-bit (NF4) while training 16-bit LoRA adapters on top. This lets a 7B to 8B model be fine-tuned on a single 16 to 24 GB GPU with quality close to ordinary LoRA.

</details>

<details>
<summary>Why do you need train, validation and test sets?</summary>

Training data fits the model. The validation set shows during training whether it is overfitting and when to stop. The test set is never used for decisions during training, so it gives an honest final comparison between candidates. Splits must not share near-duplicate content.

</details>

<details>
<summary>Compare RLHF and DPO.</summary>

Both learn from preference data. RLHF trains a separate reward model and then runs a reinforcement-learning loop (PPO or similar), which is powerful but complex. DPO uses prompt, chosen and rejected triples to optimise the model directly against a frozen reference model, with no reward model or RL loop, so it is simpler and more stable.

</details>

<details>
<summary>Your fine-tuned model scores 91 percent but the base model with a good few-shot prompt scores 90 percent. What do you conclude?</summary>

Fine-tuning gave little benefit for accuracy, so you probably should not fine-tune unless you need its other gains such as lower cost, shorter prompts or lower latency. Also check the confidence in a difference of one point on a small test set before deciding either way.

</details>

## Related

- [[open-source-models]] for the models, formats and serving you fine-tune
- [[rag]] for adding knowledge without training
- [[evals]] for building the test set and judging results
- [[few-shot-examples]] for the prompt-side alternative
- [[structured-output]] for enforcing formats without training
- [[prompt-engineering]] for the first thing to try
