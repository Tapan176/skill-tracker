---
title: "RNNs, LSTMs and GRUs"
summary: "How neural networks read sequences one step at a time: recurrent networks, backpropagation through time, why gradients vanish, how LSTM and GRU gates fix it, sequence-to-sequence models, and why transformers took over."
parent: deep-learning
order: 35
level: advanced
tags: [data-science, deep-learning, sequences, pytorch]
updated: 2026-12-09
sources:
  - https://docs.pytorch.org/docs/stable/generated/torch.nn.LSTM.html
  - https://docs.pytorch.org/docs/stable/generated/torch.nn.GRU.html
  - https://colah.github.io/posts/2015-08-Understanding-LSTMs/
  - https://www.bioinf.jku.at/publications/older/2604.pdf
  - https://arxiv.org/abs/1406.1078
  - https://arxiv.org/abs/1706.03762
---

## TL;DR

A **recurrent neural network (RNN)** reads a sequence one item at a time and carries a **hidden state** (a vector acting as memory) from step to step, reusing the same weights at every step. Plain RNNs struggle to remember things from far back because gradients shrink (or explode) as they flow backwards through many steps. **LSTM** and **GRU** cells add learned **gates** that decide what to keep, write and forget, which makes long-range memory trainable. Transformers (see [[nlp-and-transformers]]) have replaced them for most large language tasks, but RNN-family models are still useful for small, streaming and low-latency problems.

## Explained simply

### The problem, before any jargon

Lots of data comes as a **sequence**, where order carries meaning: words in a sentence, daily sales, sensor readings, audio. Sequences have different lengths, and the meaning of one item depends on what came before it ("not good" versus "good"). An ordinary neural network takes a fixed number of inputs and treats each input slot separately, so it cannot handle "a review of any length" and cannot reuse what it learned about the word "not" at position 3 when "not" appears at position 30.

A **recurrent neural network (RNN)** solves this by reading the sequence one item at a time and carrying a running memory forward. The catch, and the reason LSTMs and GRUs exist, is that a plain RNN's memory fades fast, and during training the learning signal from late steps barely reaches early ones. So it struggles to connect something at step 5 with an outcome at step 100.

### The picture to keep in your head

Imagine reading a novel with a small notepad.

- Each sentence you read is the input at that **time step**, written `x_t`.
- The notepad is the **hidden state** `h_t`: a short list of numbers (a vector) that summarises everything read so far.
- After each sentence, you rewrite the notepad from two things: the old notes and the new sentence. The rule you use is the same for every sentence. In RNN terms, the same **weights** (`W_x`, `W_h`, `b`) are reused at every step: `h_t = tanh(W_x · x_t + W_h · h_{t-1} + b)`. The **tanh** function squashes values into the range −1 to 1 so the notes stay bounded.
- A plain RNN rewrites the whole notepad every time, so an early fact gets blurred a little more with each rewrite.
- An **LSTM** (long short-term memory) adds a separate notebook, the **cell state** `c_t`, and three **gates**. A gate is a set of numbers between 0 and 1 (produced by a **sigmoid** function) that are multiplied with something: 0 blocks it, 1 lets it through. The **forget gate** asks "what should I cross out?", the **input gate** asks "is this sentence worth writing down?", and the **output gate** asks "what from the notebook should I say right now?". If a fact matters, the LSTM can leave that line untouched for hundreds of steps.
- A **GRU** (gated recurrent unit) is a slimmer version with no separate notebook and two gates: **update** (keep old notes versus replace them) and **reset** (how much of the old notes to use when drafting new ones).

### Step by step: watching a plain RNN forget

Use a tiny RNN with a single number as its hidden state, `W_x = 1`, `W_h = 0.5`, `b = 0`, starting from `h_0 = 0`. Feed it the sequence `1, 0, 0, 0, 0`: one important signal, then silence.

| Step t | input x_t | W_x·x_t + W_h·h_{t-1} | h_t = tanh(...) |
| --- | --- | --- | --- |
| 1 | 1 | 1 + 0.5 × 0 = 1.000 | 0.7616 |
| 2 | 0 | 0 + 0.5 × 0.7616 = 0.3808 | 0.3634 |
| 3 | 0 | 0 + 0.5 × 0.3634 = 0.1817 | 0.1797 |
| 4 | 0 | 0 + 0.5 × 0.1797 = 0.0899 | 0.0896 |
| 5 | 0 | 0 + 0.5 × 0.0896 = 0.0448 | 0.0448 |

The memory of the signal roughly halves at every step. After 20 steps it would be about one millionth of its starting size: the network has effectively forgotten it.

Training has the same problem in reverse. Learning works by **backpropagation**: measure the error at the end, then send a correction signal (the **gradient**) backwards to every step. For an RNN this is called **backpropagation through time (BPTT)**, and the gradient is multiplied by roughly `W_h` (times the tanh slope, which is at most 1) once per step it travels back. With a factor of 0.5, after 10 steps the signal is 0.5^10 ≈ 0.001, and after 50 steps it is about 9e-16. That is the **vanishing gradient** problem: step 1 receives almost no instruction about how to help the outcome at step 50. If the factor is above 1 instead, the gradient grows exponentially (**exploding gradients**) and training blows up; capping the gradient's size (**gradient clipping**) fixes that, but nothing simple fixes vanishing.

Now the LSTM fix. The notebook update is `c_t = f_t × c_{t-1} + i_t × g_t`, where `g_t` is the new candidate content. Suppose at step 1 the input gate is 1 and the candidate is 0.76, so `c_1 = 0.76`. For the next 50 steps the forget gate stays near 1 and the input gate near 0. Then each step computes `c_t = 1 × c_{t-1} + 0 × g_t = c_{t-1}`: the value 0.76 rides along unchanged, and the gradient travels back along this path by the same plain addition, without being shrunk at every step. In the topic's experiment, where the label is the first of 20 random tokens, this is the difference between a plain RNN at 0.42 accuracy after 2,000 training steps (chance is 0.20) and an LSTM at 1.00.

### Encoder, decoder and attention

To turn one sequence into another of different length (translation, for instance), a **sequence-to-sequence** model uses two RNNs. The **encoder** reads the input and ends with a final hidden state, the **context vector**. The **decoder** starts from that vector and produces output tokens one at a time, feeding each back in as its next input. Squeezing a whole sentence into one fixed-size vector loses detail on long inputs, so **attention** was added: at every output step the decoder looks back at all encoder states and weights them by relevance.

### Why transformers took over, and where RNNs still fit

A **transformer** drops the step-by-step loop and uses attention alone, so every position can look directly at every other. That means training runs on all positions in parallel (an RNN must wait for step `t-1` before computing step `t`), and long-range links do not fade with distance. Transformers scale far better, which is why modern language models use them. RNNs still make sense for small datasets, simple forecasting, and **streaming** on tiny devices, because their memory is one fixed-size vector no matter how long the sequence runs.

### How you will use this

- Reading code: PyTorch's `nn.RNN`, `nn.LSTM` and `nn.GRU` default to input shape `(time, batch, features)`; pass `batch_first=True` if your data is `(batch, time, features)`.
- Training any recurrent model: clip gradients (`clip_grad_norm_`) to stop sudden `NaN` losses.
- Choosing a model: LSTM or GRU for small sequence tasks or on-device streaming; a pretrained transformer for most text work.
- Spotting vanishing gradients: the model trains without errors but never learns anything that depends on events far back in the sequence.

## Core idea

### Sequence data

Some data has an order that carries meaning: words in a sentence, daily sales, sensor readings, audio samples, DNA bases, clicks in a session. The number of items varies from example to example, and what a value means depends on what came before it ("not" changes the meaning of "good").

A plain feed-forward network (see [[neural-network-basics]]) has a fixed input size and treats each input slot independently, so it is a poor fit. A sequence model needs three abilities:

- Accept inputs of **variable length**.
- **Share weights** across positions, so a pattern learned at step 3 is recognised at step 30.
- Keep a **memory** of the past.

Common task shapes: many to one (classify a review), one to many (caption an image), many to many aligned (tag each word) and many to many unaligned (translate).

### The vanilla RNN

At each time step `t` the RNN takes the current input `x_t` and the previous hidden state `h_{t-1}` and produces a new hidden state:

```
h_t = tanh(W_x · x_t + W_h · h_{t-1} + b)
```

`W_x`, `W_h` and `b` are the same at every step. That reuse is what lets one small set of weights handle sequences of any length. The hidden state `h_t` is a compact summary of everything seen so far. An output (a class score, a next-word distribution) is usually computed from `h_t` with a linear layer.

**Unrolling** the loop makes the structure clear: the network is one cell copied once per time step, with the hidden state passed along as a chain.

```mermaid
flowchart LR
  h0["h0"] --> C1["Cell"]
  x1["x1"] --> C1
  C1 -->|h1| C2["Cell"]
  x2["x2"] --> C2
  C2 -->|h2| C3["Cell"]
  x3["x3"] --> C3
  C3 --> h3["h3"]
  h3 --> Y["Linear layer"]
  Y --> out["Prediction"]
```

All three "Cell" boxes share the same weights. The **tanh** activation squashes values into the range -1 to 1, which keeps the hidden state bounded.

### Backpropagation through time

Training an RNN uses the same recipe as any network: compute a loss, compute gradients, update weights. **Backpropagation through time (BPTT)** is simply ordinary backpropagation applied to the unrolled network. The gradient of the loss with respect to a shared weight is the *sum* of its gradients from every time step.

Because step `t` depends on step `t-1`, which depends on `t-2`, the chain rule multiplies one Jacobian (matrix of derivatives) per step as the gradient travels backwards:

```
dh_T / dh_k  =  product over t = k+1..T of  ( diag(1 - h_t^2) · W_h )
```

For very long sequences, **truncated BPTT** cuts the sequence into chunks, carries the hidden state forward but only backpropagates within each chunk.

### Vanishing and exploding gradients

That long product of matrices is the root of the main weakness of RNNs. If the typical factor has size below 1, the product shrinks exponentially with distance (**vanishing gradients**); above 1 it grows exponentially (**exploding gradients**). The tanh derivative is at most 1 and usually smaller, which pushes toward vanishing.

- **Vanishing**: the loss at step 100 sends almost no learning signal to step 5, so the network cannot learn dependencies that span many steps. Training does not crash, it just quietly fails to learn long-range structure.
- **Exploding**: gradients become huge or `NaN` and training diverges. The standard fix is **gradient clipping**: if the gradient norm exceeds a threshold, rescale it (`torch.nn.utils.clip_grad_norm_`).

Clipping fixes explosion but not vanishing. Vanishing needs an architectural fix.

### LSTM: a protected memory lane

The **Long Short-Term Memory (LSTM)** cell (Hochreiter and Schmidhuber, 1997) adds a second state vector, the **cell state** `c_t`, which runs through time with only small, controlled modifications. Think of it as a conveyor belt: information can ride along unchanged, and gradients can flow back along it without being multiplied by a squashing function at every step.

Three **gates** control the belt. A gate is a layer with a **sigmoid** output between 0 and 1 that is multiplied element-wise with another vector: 0 blocks, 1 lets everything through. Each gate looks at `x_t` and `h_{t-1}`:

| Gate | Question it answers | Effect |
| --- | --- | --- |
| **Forget gate** `f_t` | How much of the old memory should I keep? | Scales `c_{t-1}` |
| **Input gate** `i_t` | How much of the new candidate should I write? | Scales the candidate `g_t` |
| **Output gate** `o_t` | How much of the memory should I expose now? | Scales `tanh(c_t)` to give `h_t` |

```
f_t = sigmoid(W_f [h_{t-1}, x_t] + b_f)
i_t = sigmoid(W_i [h_{t-1}, x_t] + b_i)
g_t = tanh   (W_g [h_{t-1}, x_t] + b_g)     # candidate new content
o_t = sigmoid(W_o [h_{t-1}, x_t] + b_o)

c_t = f_t * c_{t-1} + i_t * g_t             # update the memory
h_t = o_t * tanh(c_t)                       # what the next layer sees
```

The key line is `c_t = f_t * c_{t-1} + i_t * g_t`. It is an *addition*, not a repeated matrix multiplication. When the forget gate is near 1 and the input gate near 0, the cell copies its memory unchanged, and the gradient flows back along that path almost untouched. That is why LSTMs can bridge hundreds of steps.

```mermaid
flowchart LR
  subgraph In["Inputs"]
    X["x_t"]
    H["h_t-1"]
  end
  X --> F["Forget gate"]
  H --> F
  X --> I["Input gate"]
  H --> I
  X --> O["Output gate"]
  H --> O
  F --> M["c_t = f*c_prev + i*g"]
  I --> M
  M --> HT["h_t = o*tanh of c_t"]
  O --> HT
```

### GRU: a lighter alternative

The **Gated Recurrent Unit (GRU)** (Cho et al., 2014) simplifies the LSTM. It has no separate cell state; the hidden state is the memory. It has two gates: an **update gate** `z_t` (how much of the old state to keep versus replace) and a **reset gate** `r_t` (how much of the old state to use when computing the new candidate). Fewer gates means about 25% fewer parameters than an LSTM of the same size, and it often performs about as well. There is no consistent winner, so try both when it matters.

### Going deeper and wider

- **Stacked RNNs** feed one layer's hidden sequence into the next (two to four layers is typical).
- **Bidirectional RNNs** add a second RNN running backwards and concatenate the results, so each position sees left and right context. They need the whole sequence up front, so they suit tagging but not live generation.

### Sequence-to-sequence

A **sequence-to-sequence (seq2seq)** model maps one sequence to another of a different length, for example translating English to French. Sutskever et al. (2014) used two RNNs:

- An **encoder** reads the input and compresses it into a final hidden state, the **context vector**.
- A **decoder** starts from that context and generates the output one token at a time, feeding each generated token back in as the next input.

```mermaid
flowchart LR
  A["I"] --> E1["Encoder"]
  B["like"] --> E2["Encoder"]
  C["cats"] --> E3["Encoder"]
  E1 --> E2
  E2 --> E3
  E3 -->|context| D1["Decoder"]
  D1 --> J["J'aime"]
  D1 --> D2["Decoder"]
  D2 --> K["les"]
  D2 --> D3["Decoder"]
  D3 --> L["chats"]
```

Squeezing a whole sentence into one fixed-size vector is a bottleneck: long inputs lose detail. **Attention** (Bahdanau et al., 2014) fixed this by letting the decoder look back at *all* encoder states and weight them at each output step. Attention turned out to be so useful that it became the whole architecture.

During training, decoders usually use **teacher forcing**: they are fed the *true* previous token instead of their own prediction, which speeds up learning.

### Why transformers replaced them

The **transformer** (Vaswani et al., 2017, "Attention Is All You Need") drops recurrence and uses self-attention, where every position looks directly at every other position. Compared with RNNs:

| Issue | RNN / LSTM | Transformer |
| --- | --- | --- |
| Parallelism in training | Sequential: step `t` waits for `t-1` | All positions processed at once, great on GPUs |
| Long-range links | Path length grows with distance | Any two tokens connected directly |
| Memory per token at inference | Constant: a fixed-size state | Grows with context length (KV cache) |
| Scaling with data and compute | Hits limits | Scales very well, enabling modern LLMs |

Where RNNs still make sense: small datasets and models, **streaming** inference on devices with tiny memory (the state is a fixed-size vector), simple time-series forecasting, and as inspiration for newer **state-space and linear-recurrent models** (such as Mamba) that revisit recurrence with better parallel training. For most text, speech and large-scale language work today, start with a pretrained transformer.

## Example

These examples use `numpy` and `torch` (tested with PyTorch 2.x). Install with `pip install numpy torch`.

### 1. Watching gradients vanish and explode (NumPy)

The backward pass multiplies by the recurrent weight matrix once per step. We use matrices that scale every direction by the same factor, so the effect is easy to see.

```python
import numpy as np

rng = np.random.default_rng(0)
H = 4

for scale in (0.5, 1.0, 1.5):
    # QR of a random matrix gives an orthogonal matrix Q (it preserves length);
    # multiplying by `scale` makes every direction shrink or grow by exactly `scale`
    W = np.linalg.qr(rng.normal(size=(H, H)))[0] * scale
    g = np.ones(H)                      # gradient arriving at the last time step
    norms = {}
    for t in range(1, 51):
        g = W.T @ g                     # one step of backprop through time
        if t in (1, 10, 20, 50):
            norms[t] = f"{np.linalg.norm(g):.2e}"
    print(scale, norms)
```

```text
0.5 {1: '1.00e+00', 10: '1.95e-03', 20: '1.91e-06', 50: '1.78e-15'}
1.0 {1: '2.00e+00', 10: '2.00e+00', 20: '2.00e+00', 50: '2.00e+00'}
1.5 {1: '3.00e+00', 10: '1.15e+02', 20: '6.65e+03', 50: '1.28e+09'}
```

With scale 0.5, the signal reaching a step 50 positions back is about 1e-15, so effectively zero: nothing can be learned about long-range cause and effect. With 1.5 it is 1e9 and training would blow up. Only the knife-edge value 1.0 is stable. Real RNNs also multiply by the tanh derivative (at most 1), so vanishing is the more common failure.

### 2. Shapes and parameter counts of PyTorch recurrent layers

Knowing the tensor shapes saves hours of debugging.

```python
import torch
from torch import nn

torch.manual_seed(0)
x = torch.randn(4, 12, 8)              # (batch=4, time=12, features=8) because batch_first=True

lstm = nn.LSTM(input_size=8, hidden_size=16, batch_first=True)
out, (h_n, c_n) = lstm(x)              # LSTM returns outputs plus a (hidden, cell) tuple
print(out.shape, h_n.shape, c_n.shape)
print("last output equals h_n:", torch.equal(out[:, -1], h_n[0]))

count = lambda m: sum(p.numel() for p in m.parameters())
print("RNN :", count(nn.RNN(8, 16)))   # 1 weight block per cell:   16*(8+16) + 2*16
print("GRU :", count(nn.GRU(8, 16)))   # 3 blocks (reset, update, new)
print("LSTM:", count(nn.LSTM(8, 16)))  # 4 blocks (input, forget, cell, output)
```

```text
torch.Size([4, 12, 16]) torch.Size([1, 4, 16]) torch.Size([1, 4, 16])
last output equals h_n: True
RNN : 416
GRU : 1248
LSTM: 1664
```

`out` holds the hidden state at every time step, while `h_n` holds only the final one for each layer.  An LSTM has four times the parameters of a plain RNN (one weight block per gate and candidate), a GRU three times. Note `batch_first=True`: PyTorch's default is `(time, batch, features)`, a frequent source of silent bugs.

### 3. Can it remember the first token? RNN versus LSTM

The task: a sequence of 20 random tokens (vocabulary of 5); the label is simply the **first** token. To solve it the model must carry one fact across 19 steps, which is exactly the long-range memory problem.

```python
import torch
from torch import nn

T, V = 20, 5                                   # sequence length, vocabulary size

def batch(n):
    x = torch.randint(0, V, (n, T))
    return x, x[:, 0]                          # label = first token

class Model(nn.Module):
    def __init__(self, kind):
        super().__init__()
        self.emb = nn.Embedding(V, 16)         # token id -> vector
        self.rnn = {"rnn": nn.RNN, "lstm": nn.LSTM}[kind](16, 32, batch_first=True)
        self.fc = nn.Linear(32, V)
        if kind == "lstm":
            with torch.no_grad():              # PyTorch gate order in bias_ih: input, forget, cell, output
                self.rnn.bias_ih_l0[32:64].fill_(1.0)   # start with forget gate open: remember by default

    def forward(self, x):
        out, _ = self.rnn(self.emb(x))
        return self.fc(out[:, -1])             # classify from the last time step

for kind in ("rnn", "lstm"):
    torch.manual_seed(0)
    model = Model(kind)
    opt = torch.optim.Adam(model.parameters(), lr=3e-3)
    for step in range(1, 2001):
        x, y = batch(64)
        loss = nn.functional.cross_entropy(model(x), y)
        opt.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(model.parameters(), 1.0)   # guard against exploding gradients
        opt.step()
        if step % 1000 == 0:
            with torch.no_grad():
                xt, yt = batch(1000)
                acc = (model(xt).argmax(1) == yt).float().mean().item()
            print(f"{kind:4s} step {step} test acc {acc:.2f}")
```

```text
rnn  step 1000 test acc 0.19
rnn  step 2000 test acc 0.42
lstm step 1000 test acc 1.00
lstm step 2000 test acc 1.00
```

Chance is 0.20 (five classes). The plain RNN barely moves off chance for 1,000 steps and is still weak at 2,000, while the LSTM solves it perfectly. Exact numbers vary by PyTorch version and hardware, but the gap is robust. At `T = 30` both stall within this budget, so the LSTM raises the reachable distance but does not remove the limit.

## Pitfalls

- **Wrong tensor layout.** PyTorch RNN layers default to `(time, batch, features)`. If your data is `(batch, time, features)`, pass `batch_first=True`; otherwise the model silently treats batch as time. Print shapes first.
- **Forgetting to clip gradients.** Exploding gradients show up as a sudden `NaN` loss. Use `clip_grad_norm_(params, 1.0)` after `backward()` and before `step()`.
- **Padding contaminating the result.** Batches of different lengths are padded, and the RNN will happily process the padding. Use `pack_padded_sequence` / `pad_packed_sequence` (or mask the loss and take the output at the true last index), and never read `out[:, -1]` blindly for padded batches.
- **Carrying hidden state across batches by accident.** If you keep `h` between iterations for stateful training, call `.detach()` on it, or the graph grows forever and memory explodes. For independent sequences, let PyTorch start from zeros.
- **Reaching for an RNN first on text.** Fine-tuning a pretrained transformer (see [[transfer-learning]]) usually beats an LSTM trained from scratch.

> **Note:** (Bidirectional layers double the output features and cannot be used when predicting the next token.) On NVIDIA GPUs, `nn.LSTM` and `nn.GRU` use fused cuDNN kernels that are much faster than a hand-written Python loop over `LSTMCell`. Write the loop only when you need custom behaviour, such as feeding the decoder its own output step by step.

## Revision questions

<details>
<summary>What does an RNN's hidden state represent, and why are the weights shared across time steps?</summary>

The hidden state is a fixed-size vector summarising everything the network has read so far. Weights are shared so one set of parameters handles any sequence length and a pattern learned at one position applies at every other position.

</details>

<details>
<summary>Explain the vanishing gradient problem in an RNN. Why does it stop learning long-range dependencies?</summary>

Backpropagation through time multiplies one Jacobian per step. If those factors are mostly smaller than 1 (tanh derivatives are at most 1), the gradient shrinks exponentially with distance, so early steps receive almost no learning signal and the model cannot connect distant cause and effect. Exploding gradients are the opposite case and are fixed with gradient clipping.

</details>

<details>
<summary>How do the gates of an LSTM help, and what does each gate do?</summary>

The forget gate scales the old cell state, the input gate scales new candidate content, and the output gate controls how much of the cell is exposed as the hidden state. Because the cell update is `c_t = f_t * c_{t-1} + i_t * g_t`, an addition, memory can pass through many steps unchanged and gradients flow back along it without repeated squashing.

</details>

<details>
<summary>How does a GRU differ from an LSTM?</summary>

A GRU merges memory and hidden state into one vector and uses two gates (update and reset) instead of three. It has about 25% fewer parameters than an LSTM of the same size, trains a bit faster, and often performs similarly.

</details>

<details>
<summary>What is the bottleneck in a basic encoder-decoder (seq2seq) model, and how did attention address it?</summary>

The encoder compresses the whole input into one fixed-size context vector, so long or detailed inputs lose information. Attention lets the decoder look at all encoder states at every output step and weight them by relevance, removing the single-vector bottleneck.

</details>

<details>
<summary>Why did transformers largely replace RNNs, and when might you still use an RNN?</summary>

Transformers process all positions in parallel during training, connect any two tokens directly, and scale better with data and compute. RNNs are sequential and slow to train at scale. You might still choose an RNN or GRU for small datasets, tiny streaming or on-device models with constant memory, and simple time-series tasks.

</details>

## Related

- [[neural-network-basics]] for layers, activations and backpropagation
- [[pytorch]] for tensors, `nn.Module` and training loops
- [[nlp-and-transformers]] for attention and the architecture that replaced RNNs
- [[time-series]] for forecasting with and without neural networks
- [[transfer-learning]] for reusing pretrained models instead of training from scratch
