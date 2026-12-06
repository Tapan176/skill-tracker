---
title: "PyTorch essentials"
summary: "The PyTorch building blocks you use every day: tensors, devices, autograd, nn.Module, loss functions, optimisers, Dataset and DataLoader, and a complete train/validate loop with saving and loading."
parent: deep-learning
order: 20
level: advanced
tags: [deep-learning, pytorch]
updated: 2026-12-06
sources:
  - https://docs.pytorch.org/tutorials/beginner/basics/intro.html
  - https://docs.pytorch.org/docs/stable/tensors.html
  - https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html
  - https://docs.pytorch.org/docs/stable/data.html
  - https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html
  - https://docs.pytorch.org/docs/stable/generated/torch.compile.html
---

## TL;DR

**PyTorch** is a Python library for building and training neural networks. You store data in **tensors** (NumPy-like arrays that can live on a GPU), describe the model as an **`nn.Module`**, and let **autograd** compute gradients when you call `loss.backward()`. A **`DataLoader`** feeds batches, an **optimiser** updates weights, and you write the training loop yourself, which makes PyTorch explicit and easy to debug.

## Core idea

### Where PyTorch fits

PyTorch (created at Meta, now governed by the PyTorch Foundation under the Linux Foundation) is the most widely used deep-learning framework in research and very common in industry. The 2.x series (2.0 shipped in 2023) kept the same eager, Pythonic API and added `torch.compile` for speed. Everything on this page works on any recent 2.x release.

The five pieces you always combine:

| Piece | Module | Job |
| --- | --- | --- |
| Tensor | `torch` | Holds numbers; does maths on CPU or GPU |
| Autograd | `torch.autograd` | Records operations and computes gradients |
| Model | `torch.nn` | Layers with learnable parameters (`nn.Linear`, `nn.Conv2d`, ...) |
| Optimiser | `torch.optim` | Updates parameters from gradients (`SGD`, `AdamW`, ...) |
| Data | `torch.utils.data` | `Dataset` (one sample) and `DataLoader` (batches) |

```mermaid
classDiagram
  class Dataset {
    +__len__()
    +__getitem__(i)
  }
  class DataLoader {
    +batch_size
    +shuffle
    +__iter__()
  }
  class Module {
    +parameters()
    +forward(x)
    +train()
    +eval()
  }
  class Optimizer {
    +zero_grad()
    +step()
  }
  class LossFn {
    +__call__(pred, target)
  }
  DataLoader --> Dataset : reads
  Optimizer --> Module : updates parameters
  LossFn ..> Module : compares output
```

### Tensors

A **tensor** is an n-dimensional array, like a NumPy `ndarray`. Its **shape** lists the size of each dimension, its **dtype** is the number type (`torch.float32` is the default for floats), and its **device** says where it lives (`cpu`, `cuda` for NVIDIA GPUs, `mps` for Apple silicon).

- Create: `torch.tensor([1, 2])`, `torch.zeros(3, 4)`, `torch.randn(2, 3)`, `torch.from_numpy(arr)`.
- Maths: `a + b`, `a * b` (element-wise), `a @ b` (matrix multiply), `x.sum(dim=0)`, `x.mean()`.
- Reshape: `x.view(4, -1)` or `x.reshape(...)`; `-1` means "work it out".
- Move: `x.to("cuda")`. Every tensor in one operation must be on the same device.
- **Broadcasting** works as in NumPy: a `(3, 4)` tensor plus a `(4,)` tensor adds the vector to every row.

By convention, the first dimension is the **batch dimension**: a batch of 32 images of 3 colour channels and 28 x 28 pixels has shape `(32, 3, 28, 28)`.

### Autograd: automatic differentiation

If you create a tensor with `requires_grad=True`, PyTorch records every operation applied to it in a **computational graph**. Calling `.backward()` on a scalar result walks that graph backwards (backpropagation, see [[neural-network-basics]]) and stores the gradient in each leaf tensor's `.grad` attribute.

Three rules to remember:

1. **Gradients accumulate.** Each `.backward()` adds to `.grad`. You must zero them before each step (`optimizer.zero_grad()`).
2. **The graph is freed** after `.backward()` by default, and it is rebuilt on every forward pass. This **define-by-run** (dynamic graph) style is why ordinary Python `if` and `for` work inside models.
3. **Turn tracking off** when you do not need gradients (evaluation, inference) with `torch.no_grad()` or the faster `torch.inference_mode()`. This saves memory and time.

### nn.Module: defining a model

A model is a class that subclasses `nn.Module`. You create layers in `__init__` and describe how data flows through them in `forward`. Any `nn.Module` or `nn.Parameter` assigned as an attribute is registered automatically, so `model.parameters()` finds all weights.

- `nn.Linear(in, out)`: dense layer.
- `nn.ReLU()`, `nn.GELU()`: activations.
- `nn.Dropout(p)`, `nn.BatchNorm1d(n)`: behave differently in training and evaluation.
- `nn.Sequential(...)`: chain layers without writing `forward`.

**`model.train()`** and **`model.eval()`** switch modes. They do not train or evaluate anything; they only tell layers like dropout and batch norm which behaviour to use.

You call the model like a function, `model(x)`, never `model.forward(x)` directly, because `__call__` also runs hooks.

### Losses and optimisers

Loss functions live in `torch.nn`: `nn.MSELoss` for regression, `nn.BCEWithLogitsLoss` for binary or multi-label classification, `nn.CrossEntropyLoss` for multi-class. The last two expect **logits** (raw scores before sigmoid or softmax) because they apply the activation internally in a numerically stable way. `CrossEntropyLoss` expects targets as class indices of dtype `long`.

Optimisers take the parameters to update: `torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=0.01)`. A **learning-rate scheduler** (`torch.optim.lr_scheduler`) changes the learning rate over time, for example cosine decay or one-cycle.

### Dataset and DataLoader

A **`Dataset`** knows how many samples exist (`__len__`) and how to fetch sample `i` (`__getitem__`). A **`DataLoader`** wraps it and yields **mini-batches**, optionally shuffling each epoch and loading in parallel with `num_workers` background processes. `TensorDataset` is a ready-made Dataset for tensors already in memory.

### The training loop

PyTorch deliberately does not hide the loop. Each step is:

```mermaid
sequenceDiagram
  participant DL as DataLoader
  participant M as Model
  participant L as Loss
  participant O as Optimizer
  DL->>M: batch x
  M->>L: logits
  L->>L: loss vs targets y
  O->>O: zero_grad()
  L->>M: loss.backward() fills .grad
  O->>M: step() updates weights
```

After each epoch you run a **validation loop**: `model.eval()`, `torch.no_grad()`, compute metrics, then `model.train()` again.

### Saving, loading and speeding up

- Save the **`state_dict`** (a dictionary of parameter tensors), not the whole model object: `torch.save(model.state_dict(), "model.pt")`. Load with `model.load_state_dict(torch.load("model.pt"))`. Since PyTorch 2.6, `torch.load` defaults to `weights_only=True`, which refuses to unpickle arbitrary Python objects; that is safer and fine for state dicts.
- **`torch.compile(model)`** (2.0+) traces the model and generates optimised kernels. It often speeds up training on GPUs; the first call is slow because it compiles.
- **Mixed precision** with `torch.autocast(device_type="cuda", dtype=torch.bfloat16)` runs most maths in 16-bit for speed and memory savings on modern GPUs.

| Concept | NumPy / scikit-learn | PyTorch |
| --- | --- | --- |
| Array | `np.ndarray` | `torch.Tensor` (plus device and autograd) |
| Fit a model | `model.fit(X, y)` | You write the loop |
| Gradients | Not exposed | `loss.backward()`, `param.grad` |
| GPU | No | `.to("cuda")` |

## Explained simply

Think of PyTorch as a kitchen where every ingredient (tensor) has a label saying which counter it sits on (CPU or GPU). The recipe (model) is a list of steps. Autograd is an assistant with a notebook who writes down every step you perform while cooking. When you taste the dish and score it (loss), you shout "backward!", and the assistant reads the notebook in reverse and tells you exactly how much each spice amount contributed to the bad score. The optimiser is your hand adjusting the spice jars a little. Then you tear out the notebook page (the graph is freed) and cook the next batch.

The DataLoader is the delivery service that brings ingredients in boxes of 32, in a random order each day, so the cook does not just memorise the order of deliveries.

## Example

All three examples run on CPU with `pip install torch` (any 2.x). Numbers you see will differ slightly by version and hardware; the shapes and trends will match.

### 1. Tensors and autograd

```python
import torch

x = torch.tensor([[1.0, 2.0], [3.0, 4.0]])
print(x.shape, x.dtype, x.device)

w = torch.tensor([0.5, -1.0], requires_grad=True)   # track gradients for w
y = (x @ w).sum()          # x @ w = [1*0.5 + 2*-1, 3*0.5 + 4*-1] = [-1.5, -2.5]
y.backward()               # dy/dw = column sums of x = [1+3, 2+4]
print(y.item(), w.grad)

device = "cuda" if torch.cuda.is_available() else "cpu"
print("using", device)
```

```text
torch.Size([2, 2]) torch.float32 cpu
-4.0 tensor([4., 6.])
using cpu
```

`y.item()` converts a one-element tensor into a Python number. The gradient `[4, 6]` is exactly what calculus gives for `y = sum(x @ w)`.

### 2. Linear regression with nn.Module and an optimiser

Learn `y = 3x + 2` from noisy data. This is the full loop in miniature.

```python
import torch
from torch import nn

torch.manual_seed(0)
X = torch.rand(100, 1) * 10                 # 100 samples, 1 feature
y = 3 * X + 2 + torch.randn(100, 1) * 0.5   # true slope 3, intercept 2, plus noise

model = nn.Linear(1, 1)                     # one weight + one bias
loss_fn = nn.MSELoss()
opt = torch.optim.SGD(model.parameters(), lr=0.01)

for epoch in range(1000):
    pred = model(X)                         # forward
    loss = loss_fn(pred, y)
    opt.zero_grad()                         # clear old gradients
    loss.backward()                         # compute new ones
    opt.step()                              # w -= lr * grad
    if epoch % 250 == 0:
        print(f"epoch {epoch:4d} loss {loss.item():.3f}")

print("weight", round(model.weight.item(), 2), "bias", round(model.bias.item(), 2))
```

```text
epoch    0 loss 300-700 (depends on the random initial weights)
epoch  250 loss about 0.3
epoch  500 loss about 0.24
epoch  750 loss about 0.24
weight 3.0 bias 1.98
```

The loss plateaus around 0.24, which is the noise floor: the noise has standard deviation 0.5, so even the perfect line has MSE near 0.25. The learned weight lands at about 3 and the bias at about 2. The bias converges more slowly than the weight because the inputs are not centred; standardising `X` would speed this up.

### 3. A real training pipeline: Dataset, DataLoader, MLP, validation, checkpoint

A classifier on synthetic tabular data with three classes. This is the shape of almost every PyTorch project.

```python
import torch
from torch import nn
from torch.utils.data import TensorDataset, DataLoader, random_split

torch.manual_seed(0)
device = "cuda" if torch.cuda.is_available() else "cpu"

# ---- data: 3 Gaussian blobs in 4-D ----
n = 1500
centers = torch.tensor([[0., 0, 0, 0], [3, 3, 0, 0], [0, 3, 3, 3]])
labels = torch.randint(0, 3, (n,))               # class index per sample
features = centers[labels] + torch.randn(n, 4)   # add noise around each centre
ds = TensorDataset(features, labels)
train_ds, val_ds = random_split(ds, [1200, 300])
train_dl = DataLoader(train_ds, batch_size=64, shuffle=True)   # shuffle only training
val_dl = DataLoader(val_ds, batch_size=256)

# ---- model ----
class MLP(nn.Module):
    def __init__(self, d_in, d_hidden, n_classes):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(d_in, d_hidden), nn.ReLU(), nn.Dropout(0.1),
            nn.Linear(d_hidden, n_classes),      # raw logits: no softmax here
        )
    def forward(self, x):
        return self.net(x)

model = MLP(4, 32, 3).to(device)
loss_fn = nn.CrossEntropyLoss()                  # applies log-softmax internally
opt = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-2)

def evaluate():
    model.eval()                                 # dropout off
    correct = total = 0
    with torch.inference_mode():                 # no graph, less memory
        for xb, yb in val_dl:
            xb, yb = xb.to(device), yb.to(device)
            correct += (model(xb).argmax(dim=1) == yb).sum().item()
            total += len(yb)
    model.train()                                # back to training mode
    return correct / total

best = 0.0
for epoch in range(10):
    for xb, yb in train_dl:
        xb, yb = xb.to(device), yb.to(device)
        loss = loss_fn(model(xb), yb)
        opt.zero_grad()
        loss.backward()
        opt.step()
    acc = evaluate()
    if acc > best:                               # keep the best checkpoint
        best = acc
        torch.save(model.state_dict(), "best_mlp.pt")
    print(f"epoch {epoch} last-batch loss {loss.item():.3f} val acc {acc:.3f}")

# ---- reload for inference ----
fresh = MLP(4, 32, 3)
fresh.load_state_dict(torch.load("best_mlp.pt", map_location="cpu"))
fresh.eval()
with torch.inference_mode():
    probs = fresh(torch.tensor([[3., 3, 0, 0]])).softmax(dim=1)
print("class probabilities:", probs.round(decimals=3))
```

```text
epoch 0 last-batch loss 0.8xx val acc 0.8xx
epoch 1 last-batch loss 0.4xx val acc 0.9xx
...
epoch 9 last-batch loss 0.0xx val acc 0.97x
class probabilities: tensor([[0.0xx, 0.9xx, 0.0xx]])
```

Validation accuracy climbs into the high 0.9s within a few epochs (the blobs overlap a little, so 100% is not expected). The point `[3, 3, 0, 0]` is the centre of class 1, so class 1 gets most of the probability. Note `softmax` is applied only at inference time, for humans; training used raw logits.

## Pitfalls

- **Forgetting `optimizer.zero_grad()`.** Gradients accumulate across steps, so updates grow and training goes haywire. Call it once per step, before `backward()`.
- **Forgetting `model.eval()` at evaluation time.** Dropout keeps dropping and batch norm keeps updating statistics, so validation scores are noisy and wrong. Pair `model.eval()` with `torch.no_grad()` or `torch.inference_mode()`, and switch back with `model.train()`.
- **Applying softmax before `CrossEntropyLoss`.** The loss already applies log-softmax; doing it twice flattens gradients and slows learning. Feed raw logits.
- **Device mismatch errors** ("Expected all tensors to be on the same device"). Move both the model and every batch to the same `device`.
- **Wrong target dtype or shape.** `CrossEntropyLoss` wants targets of shape `(batch,)` and dtype `torch.long`, not one-hot floats (unless you deliberately pass class probabilities). `MSELoss` wants predictions and targets of the same shape: `(N, 1)` versus `(N,)` silently broadcasts into an `(N, N)` loss.
- **Calling `.item()` or `print` inside a hot loop on GPU.** Each one forces the CPU to wait for the GPU. Log every N steps instead.
- **Pickling the whole model with `torch.save(model)`.** It ties the file to your exact class and module path. Save `state_dict()` instead, and rebuild the class before loading.

> **Note:** The five lines that matter in every PyTorch training step are: `pred = model(x)`, `loss = loss_fn(pred, y)`, `opt.zero_grad()`, `loss.backward()`, `opt.step()`. If training misbehaves, check those five first.

## Revision questions

<details>
<summary>What three attributes describe any tensor, and why does device matter?</summary>

Shape, dtype and device. All tensors in one operation must be on the same device (CPU, CUDA GPU or MPS), otherwise PyTorch raises an error; moving data and model to a GPU is how you get speed.

</details>

<details>
<summary>Why must you call `optimizer.zero_grad()` every step?</summary>

Because `.backward()` adds new gradients to whatever is already in `.grad`. Without zeroing, each step uses the sum of all previous gradients, which gives wrong and growing updates.

</details>

<details>
<summary>What do `model.train()` and `model.eval()` actually change?</summary>

Only the behaviour of mode-dependent layers, mainly dropout (on in train, off in eval) and batch normalisation (batch statistics in train, running statistics in eval). They do not run training or disable gradients; use `torch.no_grad()` or `inference_mode()` for that.

</details>

<details>
<summary>What would happen if you shuffled the validation DataLoader or forgot to shuffle the training one?</summary>

Shuffling validation is harmless but pointless, since metrics do not depend on order. Not shuffling training data means every epoch sees batches in the same order, and if the data is sorted (say by class) batches become single-class, which badly hurts learning.

</details>

<details>
<summary>Why save `state_dict()` rather than the whole model?</summary>

A state dict is just named tensors, so it is portable, small, and loads safely with `weights_only=True`. Saving the whole object pickles your class by reference, so it breaks if you rename or move the code and requires unsafe unpickling.

</details>

<details>
<summary>What is the difference between `torch.no_grad()` and `torch.inference_mode()`?</summary>

Both stop autograd from recording operations. `inference_mode()` goes further by marking tensors so they can never be used in autograd later, which removes some bookkeeping and is slightly faster; use it for pure inference.

</details>

<details>
<summary>Practical task: change Example 3 to use a learning-rate scheduler that halves the learning rate every 3 epochs.</summary>

Create `sched = torch.optim.lr_scheduler.StepLR(opt, step_size=3, gamma=0.5)` after the optimiser, and call `sched.step()` once at the end of each epoch (after the inner batch loop). Check it with `sched.get_last_lr()`.

</details>

## Related

- [[neural-network-basics]]
- [[deep-learning]]
- [[cnn]]
- [[nlp-and-transformers]]
- [[numpy-arrays]]
- [[model-serving]]
