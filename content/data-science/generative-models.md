---
title: "Generative models: autoencoders, GANs and diffusion"
summary: "Models that create new data instead of just labelling it: discriminative versus generative, autoencoders and VAEs, GANs, diffusion models, how to evaluate them with FID, and the real-world uses and risks."
parent: deep-learning
order: 60
level: advanced
tags: [data-science, deep-learning, generative-ai, pytorch]
updated: 2026-12-09
sources:
  - https://arxiv.org/abs/1312.6114
  - https://arxiv.org/abs/1406.2661
  - https://arxiv.org/abs/2006.11239
  - https://arxiv.org/abs/1706.08500
  - https://huggingface.co/learn/diffusion-course/unit1/1
  - https://docs.pytorch.org/tutorials/beginner/dcgan_faces_tutorial.html
---

## TL;DR

A **generative model** learns the distribution of the training data well enough to **sample new, realistic examples** from it: images, text, audio, molecules. The main families are **autoencoders and VAEs** (compress to a latent code and decode), **GANs** (a generator and a discriminator compete) and **diffusion models** (learn to remove noise step by step). Judging quality is hard; the standard image metric is **FID**, and it should be paired with human review. The same power creates real risks: deepfakes, copyright disputes, bias and misuse.

## Explained simply

### The problem, before any jargon

Most machine learning you meet first is about **judging**: is this email spam, is this photo a cat, what will this house sell for? A model like that learns where the line between "cat" and "dog" lies, and nothing more. It could not draw a cat if you asked it to. That kind of model is called **discriminative**.

Some jobs need the opposite: **making** new things that look like the real ones. A new face that belongs to nobody, extra training images when real ones are scarce or private, a picture from a text prompt, a sharper version of a blurry photo. To do that, a model must learn what the data as a whole looks like: which combinations of pixels are typical and which never happen. A model that learns this, so that it can produce fresh examples on demand (called **sampling**), is a **generative model**. Large language models are generative too, for text. This topic covers the three families that dominate images, audio and video: **autoencoders (and VAEs)**, **GANs** and **diffusion models**.

### The picture to keep in your head

Imagine an art workshop learning to produce convincing new paintings. Each family is a different training method.

**The describe-and-repaint student (autoencoder).** A student looks at a painting, writes a very short description of it, then repaints it from the description alone. The part that writes the description is the **encoder**; the short description is the **latent code** (a small list of numbers), and the space of all possible descriptions is the **latent space**; the part that repaints is the **decoder**. Training scores how far the repainting is from the original (the **reconstruction error**). Because the description is short (the **bottleneck**), the student must learn what really matters. The weakness: give the student a random made-up description and the result is nonsense, because they only ever practised with their own.

**The student with a house style (VAE).** A **variational autoencoder** adds a rule: every description must use one shared, simple vocabulary centred on "average", so all descriptions crowd into one smooth region. Technically, the encoder outputs a small range (a mean and a spread) instead of one exact code, and an extra loss term, the **KL divergence** (a measure of how different two distributions are), pulls every range toward a standard bell curve. Now any random description in that style decodes into something sensible. The cost: results tend to be slightly **blurry**.

**The forger and the detective (GAN).** In a **generative adversarial network**, a forger (the **generator**) turns random noise into a painting, and a detective (the **discriminator**) is shown real and forged paintings and guesses which is which. Each one trains against the other. When the forger is excellent, the detective is reduced to a coin flip, 50/50. GANs paint sharp pictures in one quick pass, but training is touchy: if one side gets too strong, the other stops learning, and the forger may find a few paintings that always pass and produce nothing else (**mode collapse**).

**The restorer (diffusion).** A restorer studies paintings that are slowly buried under static, step by step, until nothing is left but random noise (the **forward process**). At each step they learn to guess exactly what noise was just added. To create something new, you hand them pure static and let them remove a little noise at a time (the **reverse process**) until a painting appears. Training is a calm, simple exercise (guess the noise, measure the error), so it is far more stable than the forger game. The cost is speed: making one image takes many cleaning steps.

### Step by step: burying one pixel in noise

Follow a single pixel with brightness 0.8 through the forward process used by the classic DDPM diffusion model: 1,000 steps, with a fixed recipe (the **noise schedule**) for how much noise each step adds. There is a shortcut formula to jump straight to any step t:

new value = (signal weight × original) + (noise weight × random noise)

For illustration, use the same random noise draw, -0.5, at every step.

| Step t | Signal weight | Noise weight | Pixel value |
| --- | --- | --- | --- |
| 1 | 1.000 | 0.010 | 0.795 |
| 100 | 0.947 | 0.321 | 0.597 |
| 500 | 0.280 | 0.960 | -0.256 |
| 1000 | 0.006 | 1.000 | -0.495 |

1. At step 1 the pixel is barely touched (0.8 becomes 0.795).
2. By step 100 noise is visible, but most of the original survives.
3. By step 500 noise dominates: only 28% of the signal weight is left.
4. At step 1,000 just 0.6% of the original remains. The value is essentially the noise itself (-0.495 versus -0.5).

That last row is why generation can start from pure random static: the end of the forward process is indistinguishable from it. Training shows the network a noisy pixel (say -0.256 at step 500) plus the step number and asks it to predict the noise (-0.5). Generation runs the other way: start from noise, subtract predicted noise a bit at a time. The original method needed about 1,000 network calls per image; faster samplers bring that to roughly 20 to 50.

### What makes modern image generators work

Systems such as Stable Diffusion add three ideas to the restorer:

- **Latent diffusion**: instead of cleaning full-size images, clean the compact latent codes of a pretrained VAE, then decode once at the end. Much cheaper.
- **Text conditioning**: the prompt is turned into numbers, and the denoising network consults them at every step, so the picture matches the description.
- **Guidance**: a **guidance scale** setting pushes the output harder toward the prompt. Higher values follow the prompt more closely but give less variety.

### How do you know if it is any good?

There is no single right answer to compare against, so accuracy does not apply. The standard image score is **FID** (Fréchet Inception Distance). It feeds real and generated images through a pretrained image network, summarises each set's features by their average and spread, and measures how far apart the two summaries are. **Lower is better**, and 0 means statistically identical. It punishes both poor quality and lack of variety, so mode collapse shows up. It needs many samples (tens of thousands is standard) and only compares fairly when computed with the same tool and reference set. Human review is still the most reliable check.

### When you will meet this

- Text-to-image, video and voice tools: almost all are diffusion-based today, often with a transformer as the denoiser.
- **Synthetic data**: generating extra or privacy-safe training examples. Feed generated data back into training repeatedly and quality degrades (**model collapse**).
- **Anomaly detection** with autoencoders: unusual inputs reconstruct badly.
- Denoising, super-resolution and filling in missing parts of images (**inpainting**).
- Risk discussions: deepfakes, copyright and consent for training data, models memorising training examples, and amplified bias. Watermarking and content credentials (C2PA) help but do not solve these.

## Core idea

### Discriminative versus generative

A **discriminative model** learns a decision rule: given an input `x`, predict a label `y`. Mathematically it estimates `p(y | x)`. Logistic regression, random forests and a CNN classifier (see [[supervised-learning]], [[cnn]]) are discriminative. It answers "is this a cat or a dog?" and has no idea how to draw one.

A **generative model** learns how the data itself is distributed, `p(x)` (or `p(x | y)` for class-conditional generation). Once you have it you can:

- **Sample** new `x` that looks like the training data.
- Score how likely an input is (useful for anomaly detection).
- Generate from a text prompt (`p(x | text)`).

| | Discriminative | Generative |
| --- | --- | --- |
| Learns | Boundary between classes, `p(y given x)` | The data distribution, `p(x)` |
| Output | A label or number | A new sample |
| Typical use | Classify, rank, predict | Create, simulate, compress, augment |
| Examples | Logistic regression, ResNet | VAE, GAN, diffusion, language models |

Large language models are also generative: they model the distribution of the next token (see [[nlp-and-transformers]]). This page focuses on the three families that dominate image, audio and video generation.

```mermaid
flowchart LR
  D["Training data"] --> M["Generative model"]
  M --> S["Sample new data"]
  Z["Random noise or prompt"] --> S
```

### Autoencoders

An **autoencoder** is a network trained to copy its input to its output through a narrow middle:

- The **encoder** compresses the input `x` into a small vector `z`, the **latent code** (the **latent space** is the set of all such codes).
- The **decoder** reconstructs `x` from `z`.
- The loss is the **reconstruction error**, for example mean squared error between input and output.

The **bottleneck** forces the network to keep only the most important information, so it learns compact features. Uses: dimensionality reduction (see [[dimensionality-reduction]]), denoising (a **denoising autoencoder** maps noisy input to clean output) and anomaly detection (unusual data reconstructs badly).

A plain autoencoder is a poor generator: its latent space has holes, so a random `z` decodes to garbage.

### Variational autoencoders (VAEs)

A **variational autoencoder (VAE)** (Kingma and Welling, 2013) fixes the holes by making the latent space well behaved.

1. The encoder outputs not one point but a **distribution**: a mean `mu` and a variance (usually `log variance`) for each latent dimension.
2. A code is **sampled** from that distribution: `z = mu + sigma * epsilon`, where `epsilon` is random noise from a standard normal. This is the **reparameterisation trick**; it moves the randomness into `epsilon` so gradients can flow through `mu` and `sigma`.
3. The loss has two parts: reconstruction error plus a **KL divergence** term that pushes every encoded distribution toward a standard normal `N(0, 1)`. KL divergence measures how different two distributions are.

```
loss = reconstruction_error + KL( q(z | x) || N(0, 1) )
```

The KL term packs all codes into one smooth region around the origin. To **generate**, throw away the encoder, sample `z` from `N(0, 1)` and run the decoder. Nearby codes decode to similar outputs, so you can also **interpolate** smoothly between two items. The trade-off: VAE samples tend to look **blurry**, because the loss averages over possible outputs.

```mermaid
flowchart LR
  X["Input x"] --> E["Encoder"]
  E --> MU["mu"]
  E --> LV["log variance"]
  MU --> Z["Sample z"]
  LV --> Z
  Z --> DEC["Decoder"]
  DEC --> R["Reconstruction"]
  N["N(0,1) at generation time"] -.-> DEC
```

### Generative adversarial networks (GANs)

A **generative adversarial network (GAN)** (Goodfellow et al., 2014) trains two networks in a game:

- The **generator** `G` takes random noise `z` and produces a fake sample.
- The **discriminator** `D` is a classifier that sees real and fake samples and outputs the probability that its input is real.

`D` is trained to tell them apart; `G` is trained to fool `D`. Like a forger and a detective, each improves because the other does. In the ideal end state `G` produces samples so good that `D` outputs 0.5 everywhere, which is a coin flip.

GANs (for example StyleGAN, 2018 onward) produce sharp images in a single fast forward pass, which was state of the art for faces for years. Their weaknesses:

- **Unstable training**: the two networks must stay in balance. If `D` wins too easily, `G` gets no useful gradient; if the losses oscillate, quality swings.
- **Mode collapse**: `G` finds a few outputs that fool `D` and produces only those, losing diversity.
- No direct likelihood and hard to evaluate (see below).

Common remedies: Wasserstein loss with gradient penalty (WGAN-GP), spectral normalisation, and Adam with `beta1 = 0.5`.

### Diffusion models

**Diffusion models** now dominate image, video and audio generation (the idea: Sohl-Dickstein et al., 2015; made practical by Ho et al., 2020, DDPM). The intuition has two halves.

**Forward process (adding noise).** Take a real image and add a little Gaussian noise. Repeat for `T` steps (commonly 1,000). At the end it is pure random static. A **noise schedule** controls how much noise is added at each step. This process needs no learning; there is a closed form to jump to any step `t` directly:

```
x_t = sqrt(alpha_bar_t) * x_0 + sqrt(1 - alpha_bar_t) * noise
```

**Reverse process (removing noise).** Train a neural network, typically a **U-Net** or a **diffusion transformer (DiT)**, to look at a noisy image `x_t` and the step number `t`, and **predict the noise** that was added. Training is a plain regression: pick a random image, a random `t`, add noise, and minimise the squared error between true and predicted noise. This is much more stable than a GAN.

**Sampling.** Start from pure noise and repeatedly subtract the predicted noise, a little at a time, until an image emerges. Original DDPM sampling took around 1,000 network calls. Faster samplers (DDIM, DPM-Solver) need roughly 20 to 50, and distillation methods can bring it to a handful.

```mermaid
flowchart LR
  A["Clean image x0"] -->|add noise| B["x1"]
  B -->|add noise| C["x500"]
  C -->|add noise| D["Pure noise xT"]
  D -.->|denoise| C
  C -.->|denoise| B
  B -.->|denoise| A
```

Solid arrows are the fixed forward process, dashed arrows are what the trained network does during generation.

Ingredients behind modern systems such as Stable Diffusion and similar text-to-image models:

- **Latent diffusion**: instead of denoising full-size pixels, run diffusion in the compact latent space of a pretrained VAE (an autoencoder, as above). That is far cheaper.
- **Text conditioning**: a text encoder turns the prompt into vectors, and the denoiser attends to them (**cross-attention**), so the picture matches the prompt.
- **Classifier-free guidance**: at sampling time, push the result away from the unconditional prediction and toward the prompt-conditioned one. A higher **guidance scale** follows the prompt more strongly but reduces diversity.
- **Newer formulations**: recent models (Stable Diffusion 3, FLUX) use transformer denoisers trained with **flow matching**, which learns a straighter path from noise to data.

### Comparing the families

| | VAE | GAN | Diffusion |
| --- | --- | --- | --- |
| Sample quality | Often blurry | Sharp | Very high |
| Training | Stable | Unstable | Stable |
| Sampling speed | One pass | One pass | 20 to 1,000 steps |

### Evaluating generative models

There is no single accuracy number, because there is no single right answer. Common tools:

- **Fréchet Inception Distance (FID)** (Heusel et al., 2017): run real and generated images through a pretrained Inception-v3 network, take its 2,048-dimensional features, fit a Gaussian (mean `mu`, covariance `Sigma`) to each set, and compute the **Fréchet distance** between the two:

```
FID = ||mu_r - mu_g||^2 + Tr( Sigma_r + Sigma_g - 2 * (Sigma_r * Sigma_g)^(1/2) )
```

**Lower is better**; 0 means identical statistics. FID penalises both poor quality and lack of diversity. It needs many samples (tens of thousands is standard) and is sensitive to implementation details such as image resizing, so only compare FID values computed with the same tool and reference set. Libraries: `torchmetrics` (`FrechetInceptionDistance`) and `pytorch-fid`.

Other tools: **precision and recall for generators** (fidelity versus coverage), **CLIP score** (does the image match the prompt), reconstruction error for autoencoders, and **human evaluation**, which is still the most reliable. FID uses ImageNet features, so it can mislead on specialised images such as medical scans.

### Uses and risks

**Uses**: image, video and audio creation; **synthetic data** and augmentation when real data is scarce or private; super-resolution and inpainting; drug and materials discovery; denoising; anomaly detection.

**Risks and responsibilities**:

- **Deepfakes and misinformation**: realistic fake faces, voices and events used for fraud, harassment and disinformation.
- **Copyright and consent**: models trained on scraped work raise open legal and ethical questions, and models can **memorise** and reproduce training examples.
- **Bias**: outputs reflect and can amplify stereotypes in the training data.
- **Misleading synthetic data**: a generator trained on biased data creates more biased data, and training on generated output repeatedly can degrade quality (**model collapse**).

Mitigations include dataset curation, consent and opt-out mechanisms, content filters, human review, and provenance tools such as watermarking and **C2PA** content credentials. They reduce harm but do not eliminate it.

## Example

Install the libraries: `pip install torch numpy scipy`. Outputs are from a CPU run with the seeds shown; exact digits can differ slightly across versions and hardware, but the trends hold.

### 1. A tiny VAE on 2D data

Data: points around two blobs at (-2, -2) and (2, 2). A VAE with a single latent number should learn to generate points near both blobs.

```python
import torch
from torch import nn

torch.manual_seed(0)

def data(n):                                    # two blobs of 2D points
    c = torch.randint(0, 2, (n, 1)).float() * 4 - 2     # centre: -2 or +2
    return torch.randn(n, 2) * 0.3 + c

class VAE(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc = nn.Sequential(nn.Linear(2, 32), nn.ReLU())
        self.mu, self.logvar = nn.Linear(32, 1), nn.Linear(32, 1)   # 1-D latent space
        self.dec = nn.Sequential(nn.Linear(1, 32), nn.ReLU(), nn.Linear(32, 2))

    def forward(self, x):
        h = self.enc(x)
        mu, logvar = self.mu(h), self.logvar(h)
        z = mu + torch.randn_like(mu) * torch.exp(0.5 * logvar)     # reparameterisation trick
        return self.dec(z), mu, logvar

model = VAE()
opt = torch.optim.Adam(model.parameters(), lr=1e-3)
for step in range(1, 3001):
    x = data(256)
    recon, mu, logvar = model(x)
    rec_loss = ((recon - x) ** 2).sum(1).mean()                        # reconstruction error
    kl = (-0.5 * (1 + logvar - mu ** 2 - logvar.exp())).sum(1).mean()  # KL to N(0,1), closed form
    loss = rec_loss + kl
    opt.zero_grad(); loss.backward(); opt.step()
    if step % 1000 == 0:
        print(f"step {step}: reconstruction {rec_loss.item():.2f}, KL {kl.item():.2f}")

with torch.no_grad():                           # generate: sample z from the prior and decode
    new = model.dec(torch.randn(5000, 1))
left, right = new[new[:, 0] < 0], new[new[:, 0] >= 0]
print("share in right blob:", round(len(right) / 5000, 2))
print("left centre :", [round(v, 1) for v in left.mean(0).tolist()])
print("right centre:", [round(v, 1) for v in right.mean(0).tolist()])
```

```text
step 1000: reconstruction 0.49, KL 1.07
step 2000: reconstruction 0.33, KL 1.08
step 3000: reconstruction 0.28, KL 1.03
share in right blob: 0.49
left centre : [-1.8, -1.8]
right centre: [1.7, 1.7]
```

Decoding random draws from `N(0, 1)` gives points split almost evenly between the two blobs, with centres slightly pulled toward zero (-1.8 and 1.7 instead of -2 and 2): the KL term shrinks the spread of the latent codes, a small taste of the "blurriness" of VAEs.

### 2. A minimal GAN on 1D data

The real data is a normal distribution with mean 4 and standard deviation 1.25. The generator never sees it directly; it only learns from the discriminator's verdicts.

```python
import torch
from torch import nn

torch.manual_seed(0)
real = lambda n: torch.randn(n, 1) * 1.25 + 4.0              # the "dataset": N(4, 1.25)

G = nn.Sequential(nn.Linear(8, 32), nn.ReLU(), nn.Linear(32, 1))   # noise (8 values) -> sample
D = nn.Sequential(nn.Linear(1, 32), nn.ReLU(), nn.Linear(32, 1))   # sample -> logit "is real"
gopt = torch.optim.Adam(G.parameters(), lr=1e-3, betas=(0.5, 0.999))
dopt = torch.optim.Adam(D.parameters(), lr=1e-3, betas=(0.5, 0.999))
bce = nn.BCEWithLogitsLoss()                                 # sigmoid + binary cross-entropy in one
n = 128

for step in range(1, 4001):
    fake = G(torch.randn(n, 8))
    # 1) Train D: real samples should score 1, fakes 0 (detach so G is not updated here)
    d_loss = bce(D(real(n)), torch.ones(n, 1)) + bce(D(fake.detach()), torch.zeros(n, 1))
    dopt.zero_grad(); d_loss.backward(); dopt.step()
    # 2) Train G: it wants D to call its fakes real (label 1)
    g_loss = bce(D(fake), torch.ones(n, 1))
    gopt.zero_grad(); g_loss.backward(); gopt.step()
    if step % 1000 == 0:
        with torch.no_grad():
            s = G(torch.randn(5000, 8))
        print(f"step {step}: mean {s.mean():.2f} std {s.std():.2f}  D loss {d_loss.item():.2f}")
```

```text
step 1000: mean 4.04 std 1.05  D loss 1.39
step 2000: mean 4.06 std 1.89  D loss 1.39
step 3000: mean 4.07 std 1.58  D loss 1.39
step 4000: mean 4.15 std 1.22  D loss 1.38
```

The generator finds the right mean (about 4) quickly. A `D loss` near 1.39 is `2 * ln 2`, what a 50/50 guessing discriminator scores. But the generated standard deviation wanders between 1.05 and 1.89 instead of settling at 1.25: even this tiny GAN shows the training instability that makes GANs fiddly.

### 3. Diffusion noise schedule and FID on toy features

This example shows (a) how fast the forward process destroys the signal and (b) how the Fréchet distance behind FID behaves. Real FID uses 2,048-dimensional Inception features; here we use 8-dimensional random features to see the maths.

```python
import numpy as np
from scipy import linalg

rng = np.random.default_rng(0)

# (a) Forward diffusion: x_t = sqrt(alpha_bar) * x0 + sqrt(1 - alpha_bar) * noise
T = 1000
betas = np.linspace(1e-4, 0.02, T)            # linear noise schedule used by DDPM
alpha_bar = np.cumprod(1 - betas)             # fraction of the original signal left at step t
for t in (1, 100, 500, 1000):
    s, n = np.sqrt(alpha_bar[t - 1]), np.sqrt(1 - alpha_bar[t - 1])
    print(f"t={t:4d} signal weight {s:.3f} noise weight {n:.3f}")

# (b) Fréchet distance between two sets of feature vectors (the formula inside FID)
def frechet(a, b):
    mu1, mu2 = a.mean(0), b.mean(0)
    s1, s2 = np.cov(a, rowvar=False), np.cov(b, rowvar=False)
    covmean = linalg.sqrtm(s1 @ s2).real      # matrix square root; drop tiny imaginary parts
    return float(((mu1 - mu2) ** 2).sum() + np.trace(s1 + s2 - 2 * covmean))

real      = rng.normal(0.0, 1.0, (5000, 8))   # stand-in for features of real images
good      = rng.normal(0.0, 1.0, (5000, 8))   # generator that matches the data
shifted   = rng.normal(0.5, 1.0, (5000, 8))   # right variety, wrong "style" (mean off)
collapsed = rng.normal(0.0, 0.2, (5000, 8))   # mode collapse: samples too similar
for name, feats in [("good", good), ("shifted", shifted), ("collapsed", collapsed)]:
    print(name, round(frechet(real, feats), 2))
```

```text
t=   1 signal weight 1.000 noise weight 0.010
t= 100 signal weight 0.947 noise weight 0.321
t= 500 signal weight 0.280 noise weight 0.960
t=1000 signal weight 0.006 noise weight 1.000
good 0.01
shifted 1.97
collapsed 5.14
```

By step 1,000 only 0.6% of the original signal remains, so the endpoint is effectively pure noise and sampling can safely start from random static. The distance is near 0 for the matching generator, about 2 for a shifted one (8 dimensions times 0.5 squared), and highest for the collapsed generator, which shows why FID catches lost diversity and not only blur.

## Pitfalls

- **Trusting a single metric.** FID can hide problems (and punishes things humans do not care about). Always look at many samples yourself, report sample counts, and combine FID with precision/recall or human review.
- **Posterior collapse in VAEs.** If the KL term wins, the decoder ignores `z` and outputs the average. Avoid it by weighting the KL term with a small factor that you increase gradually (**KL annealing**), or a beta-VAE.
- **GAN mode collapse and imbalance.** Watch sample diversity, not just losses, which are weak indicators of quality. Use WGAN-GP or spectral normalisation, and keep `D` and `G` roughly matched in strength.
- **Training on generated data without care.** Feeding model output back into training repeatedly degrades the model (model collapse). Keep real data in the mix and track provenance.
- **Shipping without safeguards.** Check licences, add content filters, consider watermarking or provenance metadata, and keep a human in the loop for sensitive uses.

> **Note:** The reparameterisation trick is the key to VAEs. Sampling `z` directly from `N(mu, sigma)` is a random operation you cannot backpropagate through. Writing `z = mu + sigma * epsilon` with external noise `epsilon` keeps `mu` and `sigma` in the computation graph, so gradients reach the encoder.

## Revision questions

<details>
<summary>What is the difference between a discriminative and a generative model?</summary>

A discriminative model learns `p(y | x)`, a rule to predict a label from the input. A generative model learns the data distribution `p(x)` (or `p(x | y)`), so it can sample new, realistic data in addition to scoring inputs.

</details>

<details>
<summary>Why can a plain autoencoder not be used to generate new data well, and how does a VAE fix that?</summary>

A plain autoencoder's latent space has gaps, so a random code decodes to nonsense. A VAE encodes each input as a distribution and adds a KL penalty pulling those distributions toward `N(0, 1)`. The latent space becomes smooth and filled, so sampling from `N(0, 1)` and decoding gives plausible outputs.

</details>

<details>
<summary>Explain how a GAN is trained, and name two common failure modes.</summary>

A generator maps noise to fake samples and a discriminator classifies real versus fake. The discriminator is trained to separate them and the generator is trained to make the discriminator say "real", alternating updates. Failure modes include mode collapse (low diversity) and unstable or imbalanced training where one network overpowers the other.

</details>

<details>
<summary>Describe the forward and reverse process of a diffusion model.</summary>

The forward process gradually adds Gaussian noise to a real sample over many steps until it is pure noise and requires no learning. The reverse process uses a trained network, which predicts the added noise from a noisy input and the step number, to remove noise step by step starting from random noise, which produces a new sample.

</details>

<details>
<summary>What does FID measure, and what does a lower value mean?</summary>

FID compares the distribution of Inception-network features of generated images with those of real images by computing the Fréchet distance between two fitted Gaussians. A lower value means the generated distribution is closer to the real one in both quality and diversity. It needs many samples and a consistent setup to be comparable.

</details>

<details>
<summary>Name two benefits and two risks of generative models.</summary>

Benefits include synthetic data for augmentation or privacy and creative or design assistance (also simulation, inpainting, and drug discovery). Risks include deepfakes and misinformation, copyright and consent problems, memorisation of training data, and amplified bias.

</details>

## Related

- [[neural-network-basics]] for layers, losses and backpropagation
- [[cnn]] for the convolutional blocks used in image generators
- [[nlp-and-transformers]] for transformers and language-model generation
- [[unsupervised-learning]] for learning structure without labels
- [[dimensionality-reduction]] for the compression idea behind autoencoders
- [[transfer-learning]] for adapting large pretrained generators to your data
- [[pytorch]] for the training loops used in the examples
