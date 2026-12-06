---
title: "Calculus for ML"
summary: "Derivatives, partial derivatives, the chain rule and gradients, explained for how machine learning uses them: gradient descent, learning rates, backpropagation and checking gradients numerically, with NumPy examples."
parent: math-for-data-science
order: 20
level: intermediate
tags: [math]
updated: 2026-12-06
sources:
  - https://mml-book.github.io/
  - https://www.deeplearningbook.org/contents/numerical.html
  - https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html
  - https://cs231n.github.io/optimization-1/
  - https://openstax.org/details/books/calculus-volume-1
---

## TL;DR

Training a model means finding weights that make a **loss** (error score) as small as possible. Calculus gives the tool for that: the **derivative** says how the loss changes when you nudge one number, the **gradient** collects those slopes for every weight, and **gradient descent** repeatedly steps the weights a little way downhill. The **chain rule** lets you compute gradients through many nested functions, which is exactly what **backpropagation** does in neural networks. Libraries such as PyTorch compute gradients automatically, but you need the ideas to choose learning rates and debug training.

## Core idea

### Functions and slopes

A **function** maps an input to an output, for example `f(x) = x² - 4x + 5`. In ML, the important function is the **loss function** `L(w)`: it takes the model's **weights** (parameters) `w` and returns how wrong the model is on the training data. Training is **optimisation**: searching for the `w` that minimises `L`.

The **derivative** `f'(x)` (also written `df/dx`) is the slope of the function at a point: how much the output changes per tiny change in the input.

- `f'(x) > 0`: the function is going up; decrease `x` to go down.
- `f'(x) < 0`: the function is going down; increase `x` to go down.
- `f'(x) = 0`: a flat point, a candidate **minimum**, maximum or **saddle point**.

Formally it is the limit `f'(x) = lim (f(x+h) - f(x)) / h` as `h` approaches 0. You can approximate it in code with a small `h`; this **numerical derivative** is how you check hand-written gradients.

### Rules you actually use

| Rule | Function | Derivative | Example |
| --- | --- | --- | --- |
| Constant | `c` | `0` | `d/dx 7 = 0` |
| Power | `xⁿ` | `n xⁿ⁻¹` | `d/dx x² = 2x` |
| Sum | `f + g` | `f' + g'` | `d/dx (x² + 3x) = 2x + 3` |
| Constant multiple | `c f` | `c f'` | `d/dx 5x² = 10x` |
| Exponential | `eˣ` | `eˣ` | Used in softmax |
| Logarithm | `ln x` | `1/x` | Used in log loss |
| Chain rule | `f(g(x))` | `f'(g(x)) g'(x)` | `d/dx (3x+1)² = 2(3x+1)·3` |
| Sigmoid | `σ(z) = 1/(1+e⁻ᶻ)` | `σ(z)(1 - σ(z))` | Logistic regression |

### Partial derivatives and the gradient

Real models have many weights. A **partial derivative** `∂L/∂wᵢ` is the slope of `L` when you change only `wᵢ` and hold every other weight fixed. The **gradient** `∇L` (read "grad L") is the vector of all partial derivatives:

`∇L(w) = [∂L/∂w₁, ∂L/∂w₂, ..., ∂L/∂wₙ]`

The gradient has two crucial properties:

1. It points in the direction of **steepest increase** of the loss.
2. Its length says how steep the slope is.

So the direction of steepest decrease is `-∇L`. A model with a million weights has a gradient with a million entries, one per weight, telling each weight which way to move.

### Gradient descent

**Gradient descent** turns the gradient into an algorithm:

`w_new = w_old - η ∇L(w_old)`

where `η` (eta) is the **learning rate**, the step size.

```mermaid
flowchart TD
  S[Start with random weights] --> F[Forward pass: predict and compute loss]
  F --> G[Compute gradient of loss]
  G --> U["Update: w = w - lr * gradient"]
  U --> C{Loss stopped improving?}
  C -->|no| F
  C -->|yes| D[Done: trained weights]
```

The learning rate is the most important setting:

| Learning rate | Behaviour |
| --- | --- |
| Too small | Very slow progress; may stop before reaching the minimum |
| About right | Loss falls steadily and levels off |
| Too large | Overshoots the minimum, bounces around, or **diverges** (loss grows to infinity or `nan`) |

Variants you will meet:

- **Batch gradient descent**: gradient over the whole dataset each step. Accurate but slow for big data.
- **Stochastic gradient descent (SGD)**: gradient from one example (or a small **mini-batch**) per step. Noisy but much faster per step; the standard for deep learning.
- **Momentum** and **Adam**: SGD variants that smooth the steps using past gradients and adapt the step size per weight. Adam is the common default in deep learning.

An **epoch** is one full pass over the training data.

For a **convex** loss (bowl-shaped, like linear regression's squared error), any minimum gradient descent finds is the global minimum. Neural network losses are **non-convex**: they have many valleys and saddle points, yet in practice SGD finds good-enough solutions.

### The chain rule and backpropagation

Models are functions inside functions. Logistic regression computes a score `z = w·x + b`, then a probability `p = σ(z)`, then a loss `L(p, y)`. The **chain rule** says the derivative of a composition is the product of the derivatives along the chain:

`∂L/∂w = ∂L/∂p · ∂p/∂z · ∂z/∂w`

```mermaid
flowchart LR
  W[w] --> Z["z = w*x + b"]
  Z --> P["p = sigmoid(z)"]
  P --> L["L = log loss"]
  L -.->|"dL/dp"| P
  P -.->|"dp/dz"| Z
  Z -.->|"dz/dw = x"| W
```

The solid arrows are the **forward pass** (computing the output); the dotted arrows are the **backward pass** (multiplying local derivatives from the loss back to each weight). For log loss with a sigmoid, the first two factors simplify beautifully to `p - y`, so `∂L/∂w = (p - y)·x`.

**Backpropagation** is just the chain rule applied systematically through a neural network with many layers, reusing intermediate results so the whole gradient costs about as much as one extra forward pass. **Automatic differentiation** (autograd) in PyTorch, JAX and TensorFlow records the forward operations and runs this backward pass for you.

### Second derivatives, briefly

The **second derivative** measures curvature: how quickly the slope itself changes. A positive second derivative means a valley (minimum). With many weights this becomes the **Hessian** matrix. You rarely compute it in data science, but curvature explains why one learning rate can be too large in one direction and too small in another, which is the problem that Adam-style optimisers address.

## Explained simply

Imagine you are standing on a foggy hillside and want to reach the lowest point of the valley. You cannot see more than a metre, but you can feel the ground under your feet.

- The **derivative** is feeling the slope under your feet in one direction: "the ground drops if I step forward".
- The **gradient** is feeling the slope in every direction at once and finding the steepest uphill direction. You walk the opposite way.
- The **learning rate** is your stride length. Tiny steps get you there safely but slowly. Giant leaps might jump right over the valley onto the opposite hillside, higher than where you started.
- **Gradient descent** is the routine: feel the slope, take a step downhill, repeat until the ground is flat.

The **chain rule** is like gears in a clock. If gear A turns gear B twice as fast, and gear B turns gear C three times as fast, then turning A turns C six times as fast. To know how much the final loss moves when you nudge an early weight, multiply the "gear ratios" of every step in between.

## Example

All examples use Python 3.11+ and NumPy 2.x (`pip install numpy`).

### 1. A derivative, exact and numerical

Compare the derivative from the power rule with a numerical estimate using a tiny step on each side (the **central difference**).

```python
def f(x):
    return x**2 - 4*x + 5          # a parabola with its minimum at x = 2

def f_prime(x):
    return 2*x - 4                 # derivative by the power and sum rules

def numeric_derivative(func, x, h=1e-5):
    return (func(x + h) - func(x - h)) / (2 * h)   # slope across a tiny interval around x

for x in [0.0, 2.0, 3.5]:
    print(f"x={x}: exact={f_prime(x):.4f}  numeric={numeric_derivative(f, x):.4f}")
```

```text
x=0.0: exact=-4.0000  numeric=-4.0000
x=2.0: exact=0.0000  numeric=0.0000
x=3.5: exact=3.0000  numeric=3.0000
```

At `x = 0` the slope is negative (go right to descend), at `x = 2` it is zero (the minimum), at `x = 3.5` it is positive (go left). Numerical checking like this is the standard way to test a gradient you derived by hand.

### 2. A gradient with two weights, then gradient descent

A bowl-shaped loss of two weights. We check the hand-derived gradient numerically, then walk downhill.

```python
import numpy as np

def loss(w):
    # Bowl-shaped loss of two weights, minimum at (3, -1)
    return (w[0] - 3)**2 + 2 * (w[1] + 1)**2

def grad(w):
    # Partial derivatives: dL/dw0 = 2(w0 - 3), dL/dw1 = 4(w1 + 1)
    return np.array([2 * (w[0] - 3), 4 * (w[1] + 1)])

def numeric_grad(f, w, h=1e-5):
    g = np.zeros_like(w)
    for i in range(len(w)):
        step = np.zeros_like(w); step[i] = h    # nudge only weight i, hold the rest fixed
        g[i] = (f(w + step) - f(w - step)) / (2 * h)
    return g

w = np.array([0.0, 0.0])
print("analytic:", grad(w), " numeric:", numeric_grad(loss, w).round(4))

lr = 0.1
for step in range(50):
    w = w - lr * grad(w)                        # the gradient descent update
print("after 50 steps:", w.round(4), "loss:", round(loss(w), 6))
```

```text
analytic: [-6.  4.]  numeric: [-6.  4.]
after 50 steps: [ 3. -1.] loss: 0.0
```

At `(0, 0)` the gradient says "increasing `w0` lowers the loss, increasing `w1` raises it", so the update moves `w0` up and `w1` down. After 50 steps it has reached the minimum `(3, -1)`. Try `lr = 0.6`: the `w1` direction (curvature 4) overshoots and diverges while `w0` still converges, which shows why one learning rate does not fit all directions.

### 3. The chain rule in action: training logistic regression

Predict whether a student passes an exam from hours studied. The gradient uses the chain rule result `dL/dz = p - y`.

```python
import numpy as np

# Hours studied -> passed exam (1) or not (0)
x = np.array([0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0])
y = np.array([0,   0,   0,   0,   1,   0,   1,   1,   1,   1  ], dtype=float)

def sigmoid(z):
    return 1 / (1 + np.exp(-z))   # squashes any number into (0, 1)

w, b, lr = 0.0, 0.0, 0.5
for epoch in range(2000):
    z = w * x + b                 # inner function: linear score
    p = sigmoid(z)                # outer function: probability of passing
    # Log loss L = -mean(y*log p + (1-y)*log(1-p)).
    # Chain rule: dL/dz = p - y, dz/dw = x, dz/db = 1
    dz = p - y
    grad_w = np.mean(dz * x)
    grad_b = np.mean(dz)
    w -= lr * grad_w
    b -= lr * grad_b
    if epoch in (0, 1999):
        loss = -np.mean(y*np.log(p) + (1-y)*np.log(1-p))   # loss before this update
        print(f"epoch {epoch:4d}  loss={loss:.3f}  w={w:.2f}  b={b:.2f}")

print("P(pass | 2 h) =", round(sigmoid(w*2 + b), 2))
print("P(pass | 4 h) =", round(sigmoid(w*4 + b), 2))
```

```text
epoch    0  loss=0.693  w=0.29  b=0.00
epoch 1999  loss=0.251  w=2.59  b=-7.11
P(pass | 2 h) = 0.13
P(pass | 4 h) = 0.96
```

The loss starts at `ln 2 ≈ 0.693` (a coin-flip guess) and drops to 0.251. This is exactly what `sklearn.linear_model.LogisticRegression` or a one-neuron PyTorch model does, minus regularisation and a smarter optimiser. In PyTorch you would write only the forward pass and call `loss.backward()` to get `grad_w` and `grad_b` automatically.

## Pitfalls

- **Learning rate too large.** The loss oscillates or becomes `nan`. If training blows up, lower the learning rate by a factor of 10 first; also check for unscaled features.
- **Unscaled features.** If one feature ranges over millions and another over 0 to 1, the loss surface is a long thin valley and gradient descent zig-zags. **Standardise** features (subtract mean, divide by standard deviation) before training.
- **Sign errors.** Writing `w += lr * grad` climbs uphill. The update always subtracts the gradient when minimising.
- **Trusting a hand-derived gradient without checking.** Compare it with a central-difference numerical gradient on a few random points; they should agree to about 5 or more significant digits.
- **Thinking zero gradient means the best model.** A zero gradient can also be a maximum, a saddle point or a flat plateau. In deep nets, tiny gradients in early layers (**vanishing gradients**) stall learning; ReLU activations, careful initialisation and normalisation layers help.
- **Numerical overflow in exp and log.** `np.exp(1000)` overflows and `np.log(0)` is `-inf`. Libraries use stable formulas (for example computing log loss directly from scores, as PyTorch's `BCEWithLogitsLoss` does) rather than taking the log of a sigmoid.
- **Forgetting to reset gradients in PyTorch.** Gradients accumulate across `backward()` calls by default, so call `optimizer.zero_grad()` each step.

> **Note:** The whole of training is one line: `w = w - learning_rate * gradient`. Everything else (backprop, autograd, Adam) is about computing that gradient efficiently or choosing the step size well.

## Revision questions

<details>
<summary>What does the gradient of a loss function tell you, and why do we step in the negative gradient direction?</summary>

The gradient is the vector of partial derivatives of the loss with respect to every weight. It points in the direction of steepest increase of the loss, and its size is how steep that is. To reduce the loss we move the opposite way, so the update is `w - lr * gradient`.

</details>

<details>
<summary>State the chain rule and explain how backpropagation uses it.</summary>

For a composition `f(g(x))`, the derivative is `f'(g(x)) · g'(x)`: multiply the local derivatives along the chain. Backpropagation starts at the loss and moves backwards through each layer, multiplying by each layer's local derivative and reusing the results, which yields the gradient for every weight in roughly the cost of one forward pass.

</details>

<details>
<summary>What would happen if you set the learning rate far too high?</summary>

Each step would overshoot the minimum. The loss would oscillate, and if the overshoot grows each time, the weights and loss would diverge to very large values or `nan`. The fix is a smaller learning rate, feature scaling, or an adaptive optimiser.

</details>

<details>
<summary>What is the difference between batch gradient descent and stochastic (mini-batch) gradient descent?</summary>

Batch gradient descent computes the exact gradient over the whole training set before each step: accurate but expensive. Mini-batch SGD estimates the gradient from a small random subset each step: noisier, but far more steps per second, and the noise can help escape poor regions. Deep learning uses mini-batches almost always.

</details>

<details>
<summary>Why does the log-loss gradient for logistic regression simplify to (p - y) times x?</summary>

By the chain rule, `dL/dw = dL/dp · dp/dz · dz/dw`. For log loss `dL/dp = (p - y) / (p(1 - p))`, the sigmoid derivative is `dp/dz = p(1 - p)`, so those two multiply to `p - y`, and `dz/dw = x`.

</details>

<details>
<summary>Practical: write the gradient of the mean squared error L = mean((w*x + b - y)²) with respect to w and b.</summary>

Let `e = w*x + b - y`. By the chain rule `dL/dw = mean(2 * e * x)` and `dL/db = mean(2 * e)`. In NumPy: `e = w*x + b - y; gw = np.mean(2*e*x); gb = np.mean(2*e)`.

</details>

## Related

- [[math-for-data-science]]
- [[linear-algebra]]
- [[linear-regression]]
- [[neural-network-basics]]
- [[pytorch]]
- [[ml-fundamentals]]
