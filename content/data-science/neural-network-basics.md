---
title: "Neural network basics"
summary: "How a neural network turns inputs into predictions: neurons, layers, activation functions, loss functions, backpropagation and gradient descent, built up from a single neuron with NumPy."
parent: deep-learning
order: 10
level: advanced
tags: [deep-learning]
updated: 2026-12-06
sources:
  - https://www.deeplearningbook.org/contents/mlp.html
  - https://cs231n.github.io/neural-networks-1/
  - https://cs231n.github.io/optimization-2/
  - https://docs.pytorch.org/docs/stable/nn.html#non-linear-activations-weighted-sum-nonlinearity
  - https://docs.pytorch.org/docs/stable/nn.html#loss-functions
---

## TL;DR

A neural network is a stack of simple functions. Each **neuron** multiplies its inputs by **weights**, adds a **bias**, and passes the result through a non-linear **activation function**. A **loss function** measures how wrong the output is, **backpropagation** computes how each weight affected that loss, and **gradient descent** nudges every weight a little in the direction that lowers the loss. Repeat thousands of times and the network learns.

## Core idea

### The single neuron

A **neuron** (also called a unit) takes a vector of numbers `x = [x1, x2, ..., xn]` and computes:

```
z = w1*x1 + w2*x2 + ... + wn*xn + b      # weighted sum, often written z = w · x + b
a = f(z)                                  # activation
```

- **Weights** (`w`) say how much each input matters. They are the numbers the network learns.
- The **bias** (`b`) shifts the result up or down, so the neuron can fire even when all inputs are zero.
- `z` is called the **pre-activation** or **logit** (when it is the final output before a probability function).
- `f` is the **activation function**, and `a` is the neuron's output, the **activation**.

With `f` being the identity, one neuron is exactly linear regression. With `f` being the sigmoid, it is exactly logistic regression. Neural networks are what you get when you stack many of these.

### Layers and the multi-layer perceptron

A **layer** is a group of neurons that all read the same inputs. If a layer has 4 inputs and 3 neurons, its weights form a 3 x 4 **matrix** `W` and its biases a vector `b` of length 3, so the whole layer is one matrix multiplication: `a = f(W x + b)`.

A **multi-layer perceptron (MLP)**, also called a **fully connected** or **dense** network, chains layers:

- **Input layer**: just the raw features; it does no computation.
- **Hidden layers**: the layers in the middle. Their outputs are not directly observed, hence "hidden".
- **Output layer**: produces the prediction (one number for regression, one score per class for classification).

The **depth** is the number of layers with weights; the **width** is the number of neurons in a layer. "Deep" learning simply means many layers.

```mermaid
flowchart LR
  subgraph Input
    x1((x1))
    x2((x2))
    x3((x3))
  end
  subgraph Hidden["Hidden layer (ReLU)"]
    h1((h1))
    h2((h2))
    h3((h3))
    h4((h4))
  end
  subgraph Output["Output (softmax)"]
    y1((y1))
    y2((y2))
  end
  x1 --> h1 & h2 & h3 & h4
  x2 --> h1 & h2 & h3 & h4
  x3 --> h1 & h2 & h3 & h4
  h1 --> y1 & y2
  h2 --> y1 & y2
  h3 --> y1 & y2
  h4 --> y1 & y2
```

The number of **parameters** (weights plus biases) in a dense layer is `inputs * outputs + outputs`. The network above has `3*4 + 4 = 16` plus `4*2 + 2 = 10`, so 26 parameters.

### Why activations must be non-linear

If every `f` were linear, stacking layers would collapse into one linear function: `W2(W1 x) = (W2 W1) x`. No matter how deep, the network could only draw straight lines (or flat planes). A non-linear activation between layers lets the network bend and combine those lines into curved decision boundaries. The **universal approximation theorem** says that one hidden layer with enough neurons and a non-linear activation can approximate any continuous function on a bounded region; in practice, depth makes this far more efficient.

| Activation | Formula | Output range | Typical use |
| --- | --- | --- | --- |
| **ReLU** | `max(0, z)` | 0 to infinity | Default for hidden layers; cheap and trains fast |
| **Leaky ReLU** / **GELU** | small slope for `z < 0` / smooth ReLU | roughly -0.2 to infinity | GELU is the default in transformers |
| **Sigmoid** | `1 / (1 + e^-z)` | 0 to 1 | Output for binary classification or multi-label |
| **Tanh** | `(e^z - e^-z) / (e^z + e^-z)` | -1 to 1 | Older RNNs; centred around zero |
| **Softmax** | `e^zi / sum(e^zj)` | 0 to 1, sums to 1 | Output for multi-class classification |

### Loss functions

The **loss function** (or cost function) turns "how wrong" into a single number the optimiser can minimise. You choose it by the task:

| Task | Output layer | Loss |
| --- | --- | --- |
| Regression | 1 linear neuron | **Mean squared error (MSE)**: average of `(y_pred - y)^2` |
| Binary classification | 1 neuron + sigmoid | **Binary cross-entropy**: `-[y log p + (1-y) log(1-p)]` |
| Multi-class (one label) | k neurons + softmax | **Categorical cross-entropy**: `-log p_correct_class` |

**Cross-entropy** heavily punishes a confident wrong answer: predicting 0.01 for the true class costs `-log(0.01) = 4.6`, while predicting 0.9 costs only 0.105.

### Forward pass, backpropagation and gradient descent

Training repeats one loop:

1. **Forward pass**: feed a batch of inputs through the layers to get predictions.
2. **Compute loss** against the true labels.
3. **Backward pass (backpropagation)**: compute the **gradient** of the loss with respect to every parameter. A gradient is the vector of partial derivatives; each entry says "if this weight grows a tiny bit, the loss changes by this much". Backpropagation is just the **chain rule** from calculus, applied layer by layer from the output back to the input, reusing intermediate results so it costs about as much as one forward pass.
4. **Update**: move each parameter a small step against its gradient: `w = w - learning_rate * dLoss/dw`. This is **gradient descent**.

```mermaid
flowchart LR
  A[Batch of inputs] --> B[Forward pass]
  B --> C[Predictions]
  C --> D["Loss(pred, label)"]
  D --> E["Backward pass: chain rule"]
  E --> F[Gradients]
  F --> G["Update: w -= lr * grad"]
  G -->|next batch| A
```

Key vocabulary:

- **Learning rate**: the step size. Too large and the loss jumps around or explodes; too small and training crawls.
- **Batch**: a subset of the training data processed together. **Stochastic gradient descent (SGD)** uses small random batches (mini-batches) instead of the whole dataset, which is faster and adds helpful noise.
- **Epoch**: one full pass over the training set.
- **Iteration** or **step**: one batch processed and one update made.

### Optimisers beyond plain SGD

An **optimiser** is the rule that turns gradients into updates.

| Optimiser | Idea | When to use |
| --- | --- | --- |
| SGD | `w -= lr * grad` | Simple baselines; with momentum, still strong for CNNs |
| SGD + **momentum** | Keep a running average of past gradients, so steps build speed in consistent directions | Image models, when tuned well |
| **Adam** | Momentum plus a per-parameter step size scaled by recent gradient magnitude | Default choice; works with little tuning |
| **AdamW** | Adam with weight decay applied correctly (decoupled) | Default for transformers and most modern training |

### Making training work: initialisation, overfitting, regularisation

- **Weight initialisation**: weights start small and random (never all zero, or every neuron in a layer would learn the same thing). Schemes like **He** (for ReLU) and **Xavier/Glorot** (for tanh) scale the random values by layer size so signals neither vanish nor explode.
- **Vanishing gradients**: with sigmoid or tanh, gradients get multiplied by numbers below 1 at each layer, so early layers barely learn. ReLU, good initialisation, normalisation layers and residual connections fix this.
- **Overfitting**: the network memorises training data and does badly on new data. You spot it when training loss keeps falling while **validation loss** rises.
- **Regularisation** techniques fight overfitting: **weight decay** (L2 penalty that keeps weights small), **dropout** (randomly zero some activations during training so neurons cannot rely on each other), **early stopping** (stop when validation loss stops improving), and **data augmentation**.
- **Batch normalisation** and **layer normalisation** rescale activations inside the network to have stable mean and variance, which allows higher learning rates and faster training.

## Explained simply

Imagine a factory line that grades apples as "good" or "bad". Each worker (neuron) looks at a few measurements from the previous workers, has personal opinions about how much each measurement matters (weights), a personal mood (bias), and a rule for when to shout (activation: "only shout if the total is positive" is ReLU).

At the end of the line, the manager compares the final grade with the truth and computes a penalty (loss). Then the manager walks backwards down the line asking each worker, "how much did your opinion contribute to this mistake?" (backpropagation). Each worker adjusts their opinions a little to reduce the penalty next time (gradient descent). The size of that adjustment is the learning rate: a nervous worker who overreacts to every mistake (high learning rate) never settles; a stubborn one (tiny learning rate) takes forever.

After seeing thousands of apples, the line as a whole has learned features nobody wrote by hand: early workers react to colour and size, later ones to combinations like "red and firm and no spots".

## Example

### 1. One neuron by hand

A single neuron with a sigmoid, so you can see the arithmetic.

```python
import numpy as np

x = np.array([2.0, -1.0, 0.5])   # three input features
w = np.array([0.4, 0.3, -0.8])   # weights (would normally be learned)
b = 0.1                          # bias

z = w @ x + b                    # weighted sum: 0.8 - 0.3 - 0.4 + 0.1
a = 1 / (1 + np.exp(-z))         # sigmoid squashes z into (0, 1)
print(f"z = {z:.2f}, a = {a:.3f}")
```

```text
z = 0.20, a = 0.550
```

The neuron says "55% likely to be class 1". Changing any weight changes `z` and therefore the probability.

### 2. Gradient descent on one neuron (logistic regression)

Now learn `w` and `b` from data. For sigmoid plus binary cross-entropy, the gradient of the loss with respect to `z` is simply `p - y`, which makes the maths short.

```python
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(200, 2))                    # 200 points, 2 features
y = (X[:, 0] + X[:, 1] > 0).astype(float)        # true rule: is x1 + x2 positive?

w = np.zeros(2); b = 0.0; lr = 0.5               # zero init is fine for ONE neuron

for epoch in range(100):
    z = X @ w + b
    p = 1 / (1 + np.exp(-z))                     # forward pass
    loss = -np.mean(y*np.log(p+1e-9) + (1-y)*np.log(1-p+1e-9))
    dz = (p - y) / len(y)                        # dLoss/dz, averaged over batch
    w -= lr * (X.T @ dz)                         # chain rule: dz/dw = x
    b -= lr * dz.sum()                           # dz/db = 1
    if epoch % 25 == 0 or epoch == 99:
        acc = ((p > 0.5) == y).mean()
        print(f"epoch {epoch:3d}  loss {loss:.3f}  acc {acc:.2f}")
```

```text
epoch   0  loss 0.693  acc 0.51
epoch  25  loss 0.257  acc 0.99
epoch  50  loss 0.201  acc 0.99
epoch  75  loss 0.174  acc 0.98
epoch  99  loss 0.159  acc 0.98
```

Output from NumPy 2.x. Loss starts at 0.693, which is `log 2`: with all-zero weights every prediction is exactly 0.5, a coin flip. At epoch 0 the accuracy is just the share of class-0 points (every prediction counts as "not above 0.5"). The loss then falls steadily as the neuron learns the line `x1 + x2 = 0`.

### 3. A two-layer network that solves XOR with backpropagation

**XOR** (output 1 when exactly one input is 1) cannot be separated by a straight line, so a single neuron fails. One hidden layer fixes it. This is backpropagation written out by hand.

```python
import numpy as np

rng = np.random.default_rng(42)
X = np.array([[0,0],[0,1],[1,0],[1,1]], dtype=float)
y = np.array([[0],[1],[1],[0]], dtype=float)

# He-style init for the ReLU layer, small random for the output
W1 = rng.normal(0, np.sqrt(2/2), size=(2, 8)); b1 = np.zeros(8)
W2 = rng.normal(0, 0.5, size=(8, 1));          b2 = np.zeros(1)
lr = 0.1

for step in range(2001):
    # ---- forward ----
    z1 = X @ W1 + b1          # (4, 8)
    h  = np.maximum(0, z1)    # ReLU
    z2 = h @ W2 + b2          # (4, 1)
    p  = 1 / (1 + np.exp(-z2))
    loss = -np.mean(y*np.log(p+1e-9) + (1-y)*np.log(1-p+1e-9))

    # ---- backward (chain rule, output to input) ----
    dz2 = (p - y) / len(X)            # sigmoid + BCE shortcut
    dW2 = h.T @ dz2; db2 = dz2.sum(0)
    dh  = dz2 @ W2.T                  # pass gradient back through W2
    dz1 = dh * (z1 > 0)               # ReLU derivative: 1 if z1 > 0 else 0
    dW1 = X.T @ dz1; db1 = dz1.sum(0)

    # ---- update ----
    W1 -= lr*dW1; b1 -= lr*db1; W2 -= lr*dW2; b2 -= lr*db2
    if step % 500 == 0:
        print(f"step {step:4d}  loss {loss:.4f}")

print("predictions:", p.round(2).ravel())
```

```text
step    0  loss 0.7851
step  500  loss 0.0817
step 1000  loss 0.0267
step 1500  loss 0.0150
step 2000  loss 0.0103
predictions: [0.03 1.   1.   0.  ]
```

Output from NumPy 2.x with seed 42; other seeds give different digits, but the loss falls towards zero and the predictions approach `[0, 1, 1, 0]`. Notice the pattern in the backward pass: every layer receives "gradient of loss with respect to my output", multiplies by its own local derivative, and passes the result to the layer before. That is all backpropagation is, and in [[pytorch]] `loss.backward()` does exactly this for you automatically.

## Pitfalls

- **Forgetting the non-linearity.** Stacking `Linear` layers with nothing in between gives you a linear model. Always put an activation (usually ReLU or GELU) between hidden layers.
- **Wrong output activation and loss pairing.** Softmax plus MSE for classification trains badly; sigmoid on a regression output caps predictions at 1. Use the pairings in the loss table. In PyTorch, `CrossEntropyLoss` already applies log-softmax, so feed it raw logits, not softmax outputs.
- **Initialising all weights to zero in hidden layers.** Every neuron gets the same gradient and stays identical forever (the symmetry problem). Use random initialisation; frameworks do this by default.
- **A learning rate picked by guess.** If loss becomes `nan` or jumps up, lower it by 10x. If loss barely moves, raise it. Try a few values on a log scale (1e-4, 3e-4, 1e-3, 3e-3).
- **Unscaled inputs.** Features measured in thousands next to features in fractions make gradients lopsided and training slow. Standardise inputs to mean 0 and standard deviation 1.
- **Judging the model on training loss.** Low training loss with high validation loss is overfitting. Always hold out a validation set and watch both curves.
- **Treating sigmoid outputs as calibrated truth.** A network can be confidently wrong. Probabilities from a network are scores until you check calibration on held-out data.

> **Note:** Training is always the same four-beat loop: forward, loss, backward, update. Every framework, architecture and trick you meet later (CNNs, transformers, Adam) is a variation on one of those four steps.

## Revision questions

<details>
<summary>What does a single neuron compute, and which parts are learned?</summary>

It computes `a = f(w · x + b)`: a weighted sum of inputs plus a bias, passed through an activation function. The weights `w` and bias `b` are learned; the activation `f` is chosen by you.

</details>

<details>
<summary>Why does a deep network need non-linear activation functions?</summary>

Without them, a stack of linear layers equals one linear layer (`W2 W1 x` is just another matrix times `x`), so depth adds nothing. Non-linearities let the network represent curved decision boundaries and complex functions.

</details>

<details>
<summary>What is backpropagation, in one sentence, and what does it produce?</summary>

It is the chain rule applied from the loss back through each layer to compute the gradient of the loss with respect to every parameter. It produces gradients; the optimiser then uses them to update the weights.

</details>

<details>
<summary>What would happen if you set the learning rate 100 times too high?</summary>

Updates overshoot the minimum, so the loss oscillates, grows, or becomes `nan` (numerical overflow). The fix is to lower the learning rate, or use a learning-rate schedule with warm-up.

</details>

<details>
<summary>Which output activation and loss would you use for: house price, spam or not, and digit 0 to 9?</summary>

House price: linear output with MSE. Spam: one sigmoid output with binary cross-entropy. Digit: ten outputs with softmax and categorical cross-entropy.

</details>

<details>
<summary>How do you recognise overfitting from training curves, and name three ways to reduce it?</summary>

Training loss keeps falling while validation loss flattens and then rises. Reduce it with more or augmented data, dropout, weight decay, early stopping, or a smaller model.

</details>

<details>
<summary>Practical task: how many parameters does a dense network with layers 784 -> 128 -> 10 have?</summary>

First layer: `784*128 + 128 = 100,480`. Second: `128*10 + 10 = 1,290`. Total: `101,770`.

</details>

## Related

- [[deep-learning]]
- [[pytorch]]
- [[calculus-for-ml]]
- [[linear-algebra]]
- [[ml-fundamentals]]
- [[model-evaluation]]
