---
title: "Deep learning"
summary: "The big picture of deep learning: what makes a model deep, why it took off, the main architecture families (MLP, CNN, RNN, transformer), how training works end to end, when to use it instead of classic ML, and a reliable recipe for training and debugging networks in PyTorch."
parent: null
order: 110
level: advanced
tags: [deep-learning]
updated: 2026-12-06
sources:
  - https://www.deeplearningbook.org/
  - https://docs.pytorch.org/tutorials/beginner/basics/intro.html
  - https://karpathy.github.io/2019/04/25/recipe/
  - https://d2l.ai/
  - https://cs231n.github.io/neural-networks-3/
---

## TL;DR

**Deep learning** is machine learning with **neural networks** that have many layers. Instead of you designing features by hand, the network learns its own features from raw data (pixels, text, audio), layer by layer, by minimising a loss with gradient descent. It dominates on **unstructured data** such as images, language and speech, and powers modern AI like large language models. On ordinary tables of numbers, classic methods like gradient boosting often still win. This page is the map; the child pages cover the pieces.

## Core idea

### What "deep" means

A **neural network** is a function built from layers. Each layer applies a linear transformation (multiply by learned **weights**, add a **bias**) followed by a non-linear **activation function**. A network is **deep** when it stacks many such layers, from a handful to hundreds. The details of a single layer are in [[neural-network-basics]].

The key shift from classic machine learning is **representation learning**:

| | Classic ML | Deep learning |
| --- | --- | --- |
| Features | Designed by people (**feature engineering**) | Learned automatically from raw input |
| Best data type | **Tabular** (rows and columns) | **Unstructured**: images, text, audio, video |
| Data needed | Hundreds to thousands of rows can work | Usually lots, or a **pretrained** model |
| Compute | CPU, seconds to minutes | Often **GPU**, minutes to weeks |
| Interpretability | Often good (trees, linear models) | Harder; needs special tools |
| Typical tools | scikit-learn, XGBoost, LightGBM | PyTorch, JAX, TensorFlow/Keras |

In an image model, early layers learn edges, middle layers learn textures and parts, and late layers learn whole objects. Nobody programs those features; they emerge from training.

### Why deep learning took off around 2012

Neural networks date back to the 1950s (the **perceptron**), and backpropagation was popularised in 1986. They took off later because three things came together:

1. **Data**: the internet produced huge labelled datasets such as ImageNet (about 1.2 million training images, 1,000 classes).
2. **Compute**: **GPUs** (graphics processing units), built for video games, turned out to be ideal for the matrix multiplications at the heart of neural networks.
3. **Algorithms and tricks**: ReLU activations, better weight initialisation, dropout, batch normalisation, residual connections and the Adam optimiser made deep networks trainable.

AlexNet winning the 2012 ImageNet competition by a wide margin is the usual starting point of the modern era. The **transformer** (2017) then unified language, vision and more, and scaling transformers led to today's **large language models (LLMs)**.

### The main architecture families

Different data has different structure, and each **architecture** builds in assumptions (called **inductive biases**) that suit it.

```mermaid
flowchart TB
  DL[Deep learning] --> MLP["MLP: tabular, small inputs"]
  DL --> CNN["CNN: images, grids"]
  DL --> RNN["RNN / LSTM: sequences (older)"]
  DL --> TR["Transformer: text, now everything"]
  DL --> GEN["Generative: diffusion, GANs, VAEs"]
  TR --> LLM["LLMs, vision transformers"]
```

| Architecture | Built-in assumption | Typical use | Page |
| --- | --- | --- | --- |
| **MLP** (multi-layer perceptron) | None; every input connects to every neuron | Small tabular problems, final classifier layers | [[neural-network-basics]] |
| **CNN** (convolutional network) | Nearby pixels are related; patterns can appear anywhere | Image classification, detection, segmentation | [[cnn]] |
| **RNN / LSTM** (recurrent network) | Data arrives in order, one step at a time | Time series and older NLP; largely replaced by transformers | [[time-series]] |
| **Transformer** | Any element may relate to any other (attention) | Language, LLMs, vision, audio, proteins | [[nlp-and-transformers]] |
| **Diffusion models** | Learn to remove noise step by step | Image and audio generation | |

### How training works, end to end

Every deep-learning project runs the same pipeline. The loop in the middle repeats for many **epochs** (full passes over the training data).

```mermaid
flowchart LR
  A["Data: split train/val/test"] --> B["Model architecture"]
  B --> C["Forward pass"]
  C --> D["Loss"]
  D --> E["Backpropagation"]
  E --> F["Optimiser step"]
  F -->|"next batch"| C
  F --> G["Validate each epoch"]
  G --> H["Test once, then deploy"]
```

The vocabulary you will meet on every child page:

- **Loss function**: a number measuring how wrong predictions are (cross-entropy for classification, mean squared error for regression).
- **Backpropagation**: computing the gradient of the loss with respect to every weight using the chain rule.
- **Optimiser**: the update rule, usually **AdamW** or **SGD with momentum**.
- **Hyperparameters**: settings you choose rather than learn: learning rate, batch size, number of layers, dropout rate, number of epochs.
- **Overfitting**: memorising training data. Countered with more data, **data augmentation**, **dropout**, **weight decay** and **early stopping**.
- **Train / validation / test split**: train on one part, tune hyperparameters on the second, and report final performance on the third, which you touch once.

### Transfer learning and foundation models

Training a big network from scratch is expensive. **Transfer learning** reuses a model **pretrained** on a huge dataset and **fine-tunes** it on yours. A model pretrained on very broad data and adaptable to many tasks is called a **foundation model** (for example ResNet or ViT for images, BERT or an LLM for text). For most real projects in 2026, the first question is not "which architecture should I design?" but "which pretrained model should I start from?" Hubs such as Hugging Face and `torchvision.models` make this a few lines of code.

### Hardware and frameworks

- **GPUs** (NVIDIA CUDA is the standard; Apple silicon has **MPS**; Google has **TPUs**) run thousands of operations in parallel. Free GPU notebooks (Google Colab, Kaggle) are enough for learning.
- **Mixed precision** (16-bit floats like bfloat16) roughly halves memory use and speeds up training on modern GPUs.
- **Frameworks**: **PyTorch** is the most used in research and very common in industry; **JAX** is popular for large-scale research; **TensorFlow/Keras** remains in many production systems (Keras 3 can run on JAX, TensorFlow or PyTorch backends). This roadmap uses PyTorch; see [[pytorch]].

### When to use deep learning

Use it when the input is images, audio, video or free text; when a strong pretrained model exists for your domain; or when you have a lot of data and the pattern is complex. Prefer classic ML when you have a modest **tabular** dataset, need fast iteration on a CPU, or need easy explanations for regulators. A strong habit: always train a simple baseline first (logistic regression, gradient boosting, or a pretrained model with a linear head) so you know whether the deep model is actually earning its cost.

## Explained simply

Classic machine learning is like teaching someone to identify birds by first handing them a checklist you wrote: beak length, wing colour, size. The model only weighs your checklist items. If your checklist misses something important, the model never sees it.

Deep learning hands over thousands of raw bird photos and lets the learner invent their own checklist. The first layer of "inspectors" notices edges and colours, the next notices feathers and beaks, the next whole bird shapes. Each layer builds on the one before, which is what "deep" refers to.

The cost is that this learner needs far more examples, a lot of computing power (GPUs, the equivalent of hiring thousands of fast clerks working in parallel), and their checklist is hard to read. Transfer learning is hiring someone who has already looked at millions of photos of everything, and only teaching them the last step: your particular birds.

## Example

These three examples use PyTorch 2.x (`pip install torch`) and run on a CPU. They are not about a specific dataset but about habits that make every deep-learning project go smoothly.

### 1. Check your hardware and size up a model

Before training anything, know your device and how big your model is.

```python
import torch
from torch import nn

device = ("cuda" if torch.cuda.is_available()
          else "mps" if torch.backends.mps.is_available()   # Apple silicon GPU
          else "cpu")
print("device:", device)

model = nn.Sequential(                       # a small MLP for 784-pixel inputs (28x28 images)
    nn.Linear(784, 256), nn.ReLU(),
    nn.Linear(256, 128), nn.ReLU(),
    nn.Linear(128, 10),
)
n_params = sum(p.numel() for p in model.parameters())
print(f"parameters: {n_params:,}")
print(f"weights in float32: {n_params * 4 / 1e6:.2f} MB")   # 4 bytes per float32
```

```text
device: cpu
parameters: 235,146
weights in float32: 0.94 MB
```

`784*256+256 + 256*128+128 + 128*10+10 = 235,146`. The same arithmetic tells you why a 7-billion-parameter LLM needs about 14 GB just to hold its weights in 16-bit precision, before any activations.

### 2. Sanity check: overfit a single batch

A classic debugging step: a correct model and training loop must be able to drive the loss on one small batch to nearly zero. If it cannot, there is a bug (wrong labels, wrong loss, missing `zero_grad`, broken shapes) and training on the full dataset would waste hours.

```python
import torch
from torch import nn

torch.manual_seed(0)
X = torch.randn(16, 20)                      # one batch: 16 samples, 20 features
y = torch.randint(0, 3, (16,))               # random labels from 3 classes

model = nn.Sequential(nn.Linear(20, 64), nn.ReLU(), nn.Linear(64, 3))
opt = torch.optim.Adam(model.parameters(), lr=1e-2)
loss_fn = nn.CrossEntropyLoss()

for step in range(201):
    loss = loss_fn(model(X), y)
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 50 == 0:
        print(f"step {step:3d} loss {loss.item():.4f}")
```

```text
step   0 loss 1.1xxx
step  50 loss 0.0xxx
step 100 loss 0.00xx
step 150 loss 0.00xx
step 200 loss 0.00xx
```

The starting loss is close to `ln(3) = 1.0986`, which is what a model guessing uniformly among 3 classes should get; checking the initial loss against this value is itself a useful test. Because the labels are random, reaching near-zero proves only that the model can memorise, which is exactly what this check is for.

### 3. A reusable training recipe with validation and early stopping

The skeleton you will reuse for MLPs, CNNs and transformers. It trains, validates each epoch, keeps the best weights and stops when validation loss stops improving.

```python
import copy
import torch
from torch import nn
from torch.utils.data import TensorDataset, DataLoader, random_split

torch.manual_seed(0)
# Synthetic regression data: y depends non-linearly on x
X = torch.rand(2000, 3) * 4 - 2
y = (torch.sin(X[:, 0]) + X[:, 1] ** 2 - X[:, 2]).unsqueeze(1) + 0.1 * torch.randn(2000, 1)
train_ds, val_ds = random_split(TensorDataset(X, y), [1600, 400])
train_dl = DataLoader(train_ds, batch_size=64, shuffle=True)
val_dl = DataLoader(val_ds, batch_size=400)

model = nn.Sequential(nn.Linear(3, 64), nn.ReLU(), nn.Linear(64, 64), nn.ReLU(), nn.Linear(64, 1))
opt = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=1e-4)
loss_fn = nn.MSELoss()

best_loss, best_state, patience, bad_epochs = float("inf"), None, 5, 0
for epoch in range(200):
    model.train()
    for xb, yb in train_dl:
        loss = loss_fn(model(xb), yb)
        opt.zero_grad(); loss.backward(); opt.step()

    model.eval()
    with torch.no_grad():
        val_loss = sum(loss_fn(model(xb), yb).item() for xb, yb in val_dl)

    if val_loss < best_loss - 1e-4:              # meaningful improvement
        best_loss, bad_epochs = val_loss, 0
        best_state = copy.deepcopy(model.state_dict())   # snapshot the best weights
    else:
        bad_epochs += 1
        if bad_epochs >= patience:               # no improvement for 5 epochs: stop
            print(f"early stop at epoch {epoch}")
            break
    if epoch % 10 == 0:
        print(f"epoch {epoch:3d} val MSE {val_loss:.4f}")

model.load_state_dict(best_state)                # restore the best checkpoint
print(f"best val MSE {best_loss:.4f}")
```

```text
epoch   0 val MSE 0.6xxx
epoch  10 val MSE 0.0xxx
...
early stop at epoch NN   (the epoch varies from run to run)
best val MSE about 0.01
```

The exact epoch and values vary by PyTorch version, but validation MSE should fall from well above 0.5 towards about 0.01, the noise level (the added noise has variance 0.01). Early stopping saves time and acts as a regulariser.

## Pitfalls

- **Reaching for deep learning on small tabular data.** A 5,000-row spreadsheet is usually better served by gradient boosting. Start with a classic baseline and only switch if deep learning clearly beats it.
- **Training from scratch when a pretrained model exists.** It wastes compute and usually loses. Search model hubs first and fine-tune.
- **Skipping sanity checks.** Not checking the initial loss or overfitting a single batch means bugs surface only after hours of training. Do both in the first five minutes.
- **Tuning on the test set.** Choosing hyperparameters by test score leaks information and inflates results. Tune on validation; use test once.
- **Changing many things at once.** If you change the architecture, learning rate and augmentation together, you cannot tell what helped. Change one thing per experiment and log every run (see [[mlops]]).
- **Ignoring data quality.** Mislabelled examples, duplicates across splits and class imbalance hurt more than architecture choices. Look at your data and your model's worst errors.
- **Underestimating cost.** Big models need GPUs, memory and energy for training and for serving. Estimate parameter count, memory and inference latency before committing.

> **Note:** Most deep-learning success comes from good data, a pretrained starting point, a solid training loop and careful evaluation, not from inventing new architectures.

## Revision questions

<details>
<summary>What is representation learning, and how does it differ from classic feature engineering?</summary>

Representation learning means the model learns useful features from raw data itself, layer by layer. In classic ML, people design the features by hand and the model only learns how to weight them.

</details>

<details>
<summary>Name the three factors that made deep learning take off around 2012.</summary>

Large labelled datasets (such as ImageNet), cheap parallel compute from GPUs, and algorithmic improvements such as ReLU, better initialisation, dropout and later batch norm and residual connections.

</details>

<details>
<summary>Which architecture would you start with for: product photos, customer reviews, and a 10,000-row churn table?</summary>

Photos: a pretrained CNN or vision transformer. Reviews: a pretrained transformer (fine-tuned encoder, or embeddings plus a simple classifier). Churn table: gradient boosting first; deep learning only if it clearly beats it.

</details>

<details>
<summary>Why should the initial cross-entropy loss for a 10-class problem be about 2.3?</summary>

A freshly initialised model predicts roughly uniform probabilities, 0.1 per class, and cross-entropy is `-ln(0.1) = 2.303`. A much higher starting loss suggests a bug or badly scaled initialisation.

</details>

<details>
<summary>What would happen if you used the test set to decide when to stop training?</summary>

The test score would become optimistically biased, because you selected the model that happens to do best on that particular data. You would no longer have an honest estimate of performance on new data.

</details>

<details>
<summary>What is a foundation model, and why does it change how projects start?</summary>

A large model pretrained on very broad data that can be adapted to many tasks. Projects now usually begin by choosing and fine-tuning (or prompting) one, rather than designing and training a network from scratch.

</details>

<details>
<summary>Practical task: estimate the float32 memory for the weights of a network with layers 1000 -> 500 -> 10.</summary>

Parameters: `1000*500 + 500 + 500*10 + 10 = 505,510`. At 4 bytes each, that is about 2.02 MB.

</details>

## Related

- [[neural-network-basics]]
- [[pytorch]]
- [[cnn]]
- [[nlp-and-transformers]]
- [[llms-for-data-science]]
- [[ml-fundamentals]]
