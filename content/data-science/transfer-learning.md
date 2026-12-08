---
title: "Transfer learning and fine-tuning"
summary: "Reuse a pretrained model instead of training from scratch: feature extraction versus fine-tuning, freezing layers, learning rates for fine-tuning, torchvision and Hugging Face recipes, and how to cope with domain shift."
parent: deep-learning
order: 45
level: intermediate
tags: [data-science, deep-learning, transfer-learning, pytorch, huggingface]
updated: 2026-12-08
sources:
  - https://docs.pytorch.org/tutorials/beginner/transfer_learning_tutorial.html
  - https://docs.pytorch.org/vision/stable/models.html
  - https://huggingface.co/docs/transformers/training
  - https://huggingface.co/learn/llm-course/chapter3/1
  - https://huggingface.co/docs/peft/index
  - https://arxiv.org/abs/1411.1792
---

## TL;DR

**Transfer learning** means starting from a model already trained on a large dataset and adapting it to your smaller task. You either keep the pretrained layers frozen and train only a new output layer (**feature extraction**), or you continue training some or all of the layers at a small learning rate (**fine-tuning**). It usually gives better accuracy with far less data, time and compute than training from scratch. The main risks are a mismatch between the pretraining data and yours (**domain shift**) and destroying useful knowledge with too aggressive training.

## Core idea

### Why reuse a model?

Training a good image or language model from scratch needs millions of examples and days of GPU time. But much of what such a model learns is general. An image network trained on **ImageNet** (about 1.28 million training images in 1,000 classes) learns edges, textures and shapes in its early layers; a language model learns grammar and word meaning. These **representations** (the internal vectors a layer produces) help on almost any related task. Transfer learning cashes in that investment.

Key terms:

- **Pretrained model**: a model whose weights were learned on a large source task, usually published by someone else.
- **Backbone** (or **body**): the pretrained layers that turn raw input into useful features.
- **Head**: the final layers that map features to your outputs (for example, 5 flower classes). The pretrained head is usually discarded and replaced by a fresh, randomly initialised one.
- **Freezing** a layer: setting its parameters to not receive gradient updates (`requires_grad = False` in PyTorch).
- **Fine-tuning**: continuing to train pretrained weights on the new task.
- **Catastrophic forgetting**: losing the pretrained knowledge because training moved the weights too far.

### Feature extraction versus fine-tuning

| Approach | What is trained | Cost | Best when |
| --- | --- | --- | --- |
| **Feature extraction** | Only the new head; backbone frozen | Low (can even cache features) | Very little data, task similar to pretraining |
| **Partial fine-tuning** | Head plus the last few blocks | Medium | Moderate data, some difference from pretraining |
| **Full fine-tuning** | Everything, at a low learning rate | High | Plenty of data, or a different domain |
| **Parameter-efficient fine-tuning (PEFT)** | Small added modules such as LoRA adapters | Low memory | Large models, limited GPU |
| From scratch | Everything, random start | Highest | Huge data or unusual input type |

Layers are not equally transferable. Early layers hold generic features (edges, character patterns) that transfer almost anywhere; late layers are specific to the original task (the "tabby cat" detector). Yosinski et al. (2014) measured this: transferability falls as layers get more specialised and as the tasks get further apart. That is why you freeze the early layers first and unfreeze from the top down.

### Choosing a strategy

The classic rule of thumb is a two-by-two grid of **how much data you have** and **how similar your data is to the pretraining data**.

```mermaid
flowchart TD
  A["Start: pretrained model available"] --> B{"Much labeled data?"}
  B -->|No| C{"Similar to pretraining?"}
  B -->|Yes| D{"Similar to pretraining?"}
  C -->|Yes| E["Feature extraction"]
  C -->|No| F["Freeze early layers, tune later ones"]
  D -->|Yes| G["Fine-tune all, small LR"]
  D -->|No| H["Fine-tune all, maybe longer"]
```

Whatever you choose, start with the cheapest option (feature extraction), record its score, and only unfreeze more if validation results justify it.

### Freezing and training mode

Two separate switches matter in PyTorch:

1. `param.requires_grad = False` stops weight updates for that parameter.
2. `model.eval()` versus `model.train()` changes the behaviour of layers such as **batch normalisation** (BatchNorm) and **dropout**. In train mode BatchNorm updates its running mean and variance from your batches, which changes a "frozen" layer even though its weights do not move.

For a truly frozen backbone, set `requires_grad = False` *and* keep it in `eval()` mode. With small batches, BatchNorm statistics are noisy, so many practitioners keep BatchNorm layers in eval mode even when fine-tuning.

### Learning rates for fine-tuning

The learning rate matters more here than in normal training. The pretrained weights are already good, so big steps wreck them.

- **Head**: randomly initialised, so a normal rate is fine (for example `1e-3` with Adam-style optimisers).
- **Pretrained layers**: 10 to 100 times smaller. Typical values are `1e-4` to `1e-5` for CNN backbones and `1e-5` to `5e-5` for transformer fine-tuning with AdamW.
- **Discriminative learning rates**: use a different rate per layer group, with the smallest for the earliest layers. In PyTorch this is a list of **parameter groups** passed to the optimiser. A related trick is **layer-wise learning rate decay**.
- **Warmup and decay**: start near zero, ramp up over the first few percent of steps, then decay (linear or cosine). Transformer recipes almost always do this.
- **Two-phase training**: first train only the head for a few epochs (so random head gradients do not damage the backbone), then unfreeze and train everything at a low rate.
- Always monitor **validation** loss, and stop early when it rises. Fine-tuning overfits quickly on small datasets, typically within 2 to 5 epochs for language models.

```mermaid
flowchart LR
  P["Pretrained backbone"] --> F["Freeze backbone"]
  F --> H["Train new head<br/>few epochs"]
  H --> U["Unfreeze top blocks"]
  U --> T["Train with small LR<br/>param groups"]
  T --> V{"Val metric still improving?"}
  V -->|Yes| T
  V -->|No| S["Stop and keep best checkpoint"]
```

### Where to get pretrained models

- **torchvision** (`torchvision.models`) ships image classifiers (ResNet, EfficientNet, ConvNeXt, ViT and more) with weights enums such as `ResNet18_Weights.DEFAULT`. Each weights object carries its own preprocessing via `weights.transforms()`.
- **Hugging Face Hub** hosts hundreds of thousands of models for text, vision, audio and multimodal tasks. The `transformers` library loads them with `AutoModel...from_pretrained("name")`, and `AutoTokenizer` loads the matching tokeniser. The `peft` library adds LoRA and other parameter-efficient methods.
- **timm** is a large collection of PyTorch image models.

Always check the model's **licence** and its **model card** (training data, intended use, known biases) before building on it.

### Domain shift

Transfer learning assumes the source and target are related. **Domain shift** (or **distribution shift**) means they differ in a way that hurts performance. Common kinds:

| Kind | What changes | Example |
| --- | --- | --- |
| **Covariate shift** | Inputs look different, the label rule is the same | ImageNet photos versus grayscale X-rays |
| **Label (prior) shift** | Class proportions differ | Rare disease is 50% of your training set but 1% in real life |
| **Concept shift** | The same input should get a different label | A word whose sentiment differs by industry |

Practical responses:

- Fine-tune more layers (not just the head) when inputs look different from the pretraining data.
- Use **data augmentation** that mimics the target conditions (blur, lighting, noise, sensor differences).
- Use a **validation set drawn from the real target distribution**, never only from the source. Otherwise you will not notice the gap.
- Use **continued pretraining** (also called domain-adaptive pretraining): keep training a language model on unlabeled domain text (legal, medical, code) before supervised fine-tuning.
- Look into **domain adaptation** methods when you have lots of unlabeled target data but few labels.
- Monitor in production; shift often arrives later (new camera, new customers). See [[mlops]].

## Explained simply

Hiring a new employee is a good picture. A person who has spent ten years in general software engineering already knows version control, debugging and how to read documentation. You do not teach them to type. You teach them your company's codebase.

Feature extraction is giving the experienced hire a short briefing and having them only fill in a form specific to your company, while everything else they know stays untouched. Fine-tuning is letting them also adjust their habits to your codebase, gently. If you push too hard and rewrite all their instincts in the first week (a high learning rate), they forget useful habits (catastrophic forgetting). If the new job is a completely different field (domain shift), such as a software engineer asked to read medical scans, their old habits help less and they need more retraining, starting with the later, more specialised skills.

## Example

Install the libraries first: `pip install torch torchvision transformers`. Example 1 and 2 download weights from the PyTorch servers on first run, and example 3 downloads from the Hugging Face Hub. Tested with PyTorch 2.x and Transformers 5.x.

### 1. Feature extraction with torchvision

Freeze a pretrained ResNet-18 and replace its 1,000-class head with a 5-class head.

```python
import torch
from torch import nn
from torchvision.models import resnet18, ResNet18_Weights

weights = ResNet18_Weights.DEFAULT          # the best available ImageNet weights
preprocess = weights.transforms()           # the exact resize, crop and normalisation it was trained with
model = resnet18(weights=weights)

def count(m):
    trainable = sum(p.numel() for p in m.parameters() if p.requires_grad)
    return trainable, sum(p.numel() for p in m.parameters())

print("before:", count(model))

for p in model.parameters():                # freeze every pretrained weight
    p.requires_grad = False

model.fc = nn.Linear(model.fc.in_features, 5)   # new head; new layers are trainable by default
print("after: ", count(model))

model.eval()                                # keeps BatchNorm statistics fixed in the frozen body

# Only the head needs to go to the optimiser
optimizer = torch.optim.AdamW(model.fc.parameters(), lr=1e-3)

x = torch.randn(8, 3, 224, 224)             # stand-in for a batch of preprocessed images
y = torch.randint(0, 5, (8,))
loss = nn.functional.cross_entropy(model(x), y)
loss.backward()
optimizer.step()
print("logits shape:", model(x).shape)
```

```text
before: (11689512, 11689512)
after:  (2565, 11179077)
logits shape: torch.Size([8, 5])
```

Of 11.2 million parameters, only 2,565 (`512 * 5 + 5`) are trained. With real data you would feed images through `preprocess` (for example inside a `torchvision.datasets.ImageFolder(root, transform=preprocess)`) and loop over epochs. Because the body is frozen, training is fast and works with a few hundred images.

### 2. Fine-tuning with discriminative learning rates

After the head has trained for a few epochs, unfreeze the last residual stage (`layer4`) and give it a smaller learning rate than the head.

```python
import torch
from torch import nn
from torchvision.models import resnet18, ResNet18_Weights

model = resnet18(weights=ResNet18_Weights.DEFAULT)
for p in model.parameters():
    p.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, 5)

# Unfreeze the last stage so it can specialise to the new images
for p in model.layer4.parameters():
    p.requires_grad = True

# One parameter group per learning rate: gentle for pretrained layers, larger for the new head
optimizer = torch.optim.AdamW(
    [
        {"params": model.layer4.parameters(), "lr": 1e-4},
        {"params": model.fc.parameters(),     "lr": 1e-3},
    ],
    weight_decay=1e-2,
)
# Cosine decay over 10 epochs; each group's rate follows the same curve
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=10)

model.train()                               # layer4 BatchNorm now adapts to the new data
for name, m in model.named_modules():
    if isinstance(m, nn.BatchNorm2d) and not name.startswith("layer4"):
        m.eval()                            # keep BatchNorm in the still-frozen layers fixed

trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
print("trainable parameters:", trainable)
print("learning rates:", [g["lr"] for g in optimizer.param_groups])
```

```text
trainable parameters: 8396293
learning rates: [0.0001, 0.001]
```

Unfreezing `layer4` raises the trainable count from 2,565 to about 8.4 million, but the earlier layers (generic edges and textures) stay fixed. Call `scheduler.step()` once per epoch after training. If validation accuracy stops improving or training gets unstable, drop the `layer4` rate to `1e-5`, or unfreeze fewer layers.

### 3. Hugging Face: train a text classifier head

Load DistilBERT (a small, fast distilled version of BERT) with a new 2-class head, and freeze the body.

```python
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

name = "distilbert/distilbert-base-uncased"
tokenizer = AutoTokenizer.from_pretrained(name)          # must match the model
model = AutoModelForSequenceClassification.from_pretrained(name, num_labels=2)
# A warning says the classifier weights are newly initialised: that is the fresh head, as expected

print("total:", sum(p.numel() for p in model.parameters()))

for p in model.distilbert.parameters():                  # freeze the pretrained body
    p.requires_grad = False
trainable = [n for n, p in model.named_parameters() if p.requires_grad]
print("trainable:", sum(p.numel() for p in model.parameters() if p.requires_grad))
print(trainable)

batch = tokenizer(["great film", "dull and far too long"], padding=True, return_tensors="pt")
labels = torch.tensor([1, 0])
out = model(**batch, labels=labels)                      # passing labels makes the model return a loss
print("loss:", out.loss.item() > 0, "| logits:", tuple(out.logits.shape))
```

```text
total: 66955010
trainable: 592130
['pre_classifier.weight', 'pre_classifier.bias', 'classifier.weight', 'classifier.bias']
loss: True | logits: (2, 2)
```

Only 592,130 of about 67 million parameters train, the two small layers of the classification head. For real training, wrap a tokenised dataset and this model in the `Trainer` class, or write your own loop. For full fine-tuning remove the freezing loop and use a learning rate near `2e-5`, a few epochs, warmup, and weight decay `0.01`; for much larger models, use the `peft` library to train LoRA adapters instead of all weights.

## Pitfalls

- **Wrong preprocessing.** A pretrained model expects the same resize and normalisation as in training. Use `weights.transforms()` for torchvision, and `AutoTokenizer` with the exact same checkpoint name for text.
- **Learning rate too high.** A rate like `1e-2` on pretrained layers can erase their knowledge in a few steps (catastrophic forgetting). Use 10 to 100 times lower rates for the backbone, and watch whether early validation accuracy collapses.
- **Forgetting `eval()` on frozen BatchNorm layers.** Frozen weights are not enough, because running statistics keep updating in train mode. Put frozen parts in eval mode, and re-apply it after every `model.train()` call.
- **Unfreezing after building the optimiser.** If you change `requires_grad` on parameters the optimiser never received, they will not train. Build (or rebuild) the optimiser after deciding what is frozen, and pass it only the trainable parameters.
- **Evaluating only on source-like data.** If your test set comes from the same pretraining-like distribution but production is different, scores will mislead you. Build validation data from the real target conditions.
- **Data leakage through the pretraining set.** Some benchmark images or texts may have been in the pretraining data. Check the model card, and prefer private holdout data for important decisions.
- **Ignoring licences and biases.** Pretrained models inherit the biases of their training data, and licences can restrict commercial use. Read the model card.

> **Note:** Fine-tuning a very large model on tiny data can overfit in a single epoch. Prefer feature extraction, strong regularisation (weight decay, dropout, augmentation), early stopping, or LoRA before reaching for full fine-tuning.

## Revision questions

<details>
<summary>What is the difference between feature extraction and fine-tuning?</summary>

In feature extraction the pretrained backbone is frozen and only a new head is trained on top of its features. In fine-tuning some or all pretrained layers are also updated, at a small learning rate, so the features adapt to the new task. Feature extraction is cheaper and safer with little data, fine-tuning usually reaches higher accuracy with more data or a different domain.

</details>

<details>
<summary>Why do we replace the final layer of a pretrained network, and why is it initialised randomly?</summary>

The original head predicts the original classes (for example 1,000 ImageNet labels), which do not match your task. The new head has the right number of outputs and has nothing to inherit, so it starts randomly and is trained from your data, either alone first or together with the unfrozen layers.

</details>

<details>
<summary>Which layers do you freeze first, and why?</summary>

You freeze the early layers, because they learn general features (edges, textures, basic word patterns) that transfer to almost any task. Later layers are more task-specific, so they are the first to be unfrozen and fine-tuned.

</details>

<details>
<summary>Why use a smaller learning rate for pretrained layers than for the new head?</summary>

The pretrained weights are already useful, so large updates can destroy them (catastrophic forgetting). The new head is random and needs larger steps to learn. Parameter groups with discriminative learning rates (for example `1e-5` for the body and `1e-3` for the head) handle both.

</details>

<details>
<summary>A frozen ResNet is still changing between epochs. What did you probably forget?</summary>

You probably left the frozen BatchNorm layers in train mode, so their running mean and variance keep updating from your batches even though the weights do not receive gradients. Call `model.eval()` on the frozen parts (and again after each `model.train()`).

</details>

<details>
<summary>What is domain shift and how can you reduce its impact?</summary>

Domain shift is a difference between the data a model was pretrained or trained on and the data it faces later, such as natural photos versus X-rays. You can reduce its impact by fine-tuning more layers, augmenting data to mimic the target, continuing pretraining on unlabeled target-domain data, using a validation set from the target distribution, and monitoring for drift in production.

</details>

## Related

- [[cnn]] for the convolutional networks most often reused for images
- [[pytorch]] for `nn.Module`, optimisers and training loops
- [[nlp-and-transformers]] for the transformer models you fine-tune with Hugging Face
- [[rnn-lstm]] for the older recurrent approach to sequences
- [[generative-models]] for large pretrained generators
- [[mlops]] for monitoring distribution shift after deployment
