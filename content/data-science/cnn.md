---
title: "Convolutional neural networks"
summary: "How CNNs see images: convolution filters, feature maps, padding, stride and pooling, how classic architectures from LeNet to ResNet stack them, and how to reuse a pretrained network with transfer learning in PyTorch."
parent: deep-learning
order: 30
level: advanced
tags: [deep-learning, vision]
updated: 2026-12-09
sources:
  - https://cs231n.github.io/convolutional-networks/
  - https://docs.pytorch.org/docs/stable/generated/torch.nn.Conv2d.html
  - https://docs.pytorch.org/vision/stable/models.html
  - https://docs.pytorch.org/tutorials/beginner/transfer_learning_tutorial.html
  - https://arxiv.org/abs/1512.03385
  - https://www.deeplearningbook.org/contents/convnets.html
---

## TL;DR

A **convolutional neural network (CNN)** processes images by sliding small learnable filters across them. Each filter detects one local pattern (an edge, a texture, later an eye or a wheel) wherever it appears, and stacking layers builds simple patterns into complex ones. **Pooling** shrinks the image as you go deeper, and a small classifier at the end makes the prediction. In practice you rarely train from scratch: you take a network pretrained on millions of images and fine-tune it, which is called **transfer learning**.

## Explained simply

### The problem, before any jargon

To a computer, a photo is just a grid of numbers: one brightness value per pixel, or three (red, green, blue) for colour. A 224 x 224 colour photo is 224 × 224 × 3 = 150,528 numbers. Suppose you feed all of them into an ordinary neural network layer, where every input connects to every neuron. With 1,000 neurons, that single layer needs about 150 million weights. That is slow to train and needs enormous amounts of data.

There is a second, deeper problem. An ordinary layer treats each pixel position as a completely separate input. A cat in the top-left corner and the same cat in the bottom-right light up entirely different inputs, so the network has to learn "cat" separately for every position. But we know something about images that the network does not: what matters is *local patterns* (edges, corners, textures), and a pattern means the same thing wherever it appears.

A **convolutional neural network (CNN)** is built around exactly that knowledge.

### The picture to keep in your head

Imagine searching a "Where's Waldo" page with a small cardboard window.

- You slide the window across the page, and at each spot you ask one question: "Do I see red and white stripes here?" The window is a **filter** (also called a **kernel**): a small grid of weights, typically 3 x 3. Sliding it and scoring every spot is **convolution**.
- Writing your score at each spot gives you a map of where the stripes are. That map is a **feature map**. It is bright wherever the pattern was found.
- You use the *same* window everywhere. That is **weight sharing**: one small filter (9 weights for a 3 x 3 grey image) works anywhere in the picture, so a stripe detector learned in one corner works in every corner.
- Now you have a team. One person looks for stripes, another for round glasses, another for a bobble hat. Each makes their own map. One **convolutional layer** is a team of filters, and each filter produces one output **channel**.
- A second team looks at the *maps* from the first team, not the original page, and asks "are stripes, glasses and a hat close together?" Stacking layers builds simple patterns into complex ones: edges, then parts like eyes or wheels, then whole objects.
- Between rounds, you photocopy each map at half size. You lose exact positions, but "there were stripes around here" survives. That shrinking step is **pooling**. **Max pooling** keeps the largest value in each small window.

The part the network actually learns is the numbers inside each filter. Nobody writes "stripe detector" by hand; training adjusts the weights until the filters find whatever patterns help the final prediction.

### Step by step: one filter on a tiny image

Here is a 5 x 6 grayscale image with a dark left half (0) and a bright right half (9), and a 3 x 3 filter that responds to "dark on the left, bright on the right" (a vertical edge):

```text
image                 filter
0 0 0 9 9 9           -1 0 1
0 0 0 9 9 9           -1 0 1
0 0 0 9 9 9           -1 0 1
0 0 0 9 9 9
0 0 0 9 9 9
```

At each position, lay the filter over a 3 x 3 patch, multiply matching numbers, and add them all up. Every row of this image is identical, so look at one row of the patch and multiply by 3.

1. **Columns 1 to 3** (values 0, 0, 0): (−1×0) + (0×0) + (1×0) = 0 per row, so 0 in total.
2. **Columns 2 to 4** (values 0, 0, 9): 0 + 0 + 9 = 9 per row, so **27**.
3. **Columns 3 to 5** (values 0, 9, 9): 0 + 0 + 9 = 9 per row, so **27**.
4. **Columns 4 to 6** (values 9, 9, 9): −9 + 0 + 9 = 0 per row, so 0.
5. The filter fits in 3 vertical positions (rows 1 to 3, 2 to 4, 3 to 5), all giving the same answers, so the feature map is 3 rows by 4 columns:

```text
0 27 27 0
0 27 27 0
0 27 27 0
```

6. Apply **ReLU** (replace negatives with 0; nothing changes here), then 2 x 2 max pooling. The first window covers the top-left 2 x 2 block (0, 27, 0, 27): max 27. The next covers (27, 0, 27, 0): max 27. The odd last row does not fill a window and is dropped. Result: `[27, 27]`.

The map is zero over flat regions and large exactly where the edge is. That is all one filter does.

### Size and padding: why the image shrank

The 5 x 6 input became 3 x 4, because a 3-wide window fits in only (6 − 3) + 1 = 4 positions across. Two settings control this:

- **Padding** adds a border of zeros around the input so the filter can be centred on edge pixels. With a 3 x 3 filter, a padding of 1 keeps the output the same size as the input.
- **Stride** is how far the window jumps each step. A stride of 2 halves the output.

The general rule for one dimension is: output = floor((input + 2 × padding − kernel) ÷ stride) + 1. For example, a 28-pixel side with a 3-wide kernel, padding 1 and stride 2 gives floor(27 ÷ 2) + 1 = 14.

### Why CNNs need so few weights

A colour filter spans all three input channels, so a 3 x 3 filter on an RGB image has 3 × 3 × 3 = 27 weights plus one **bias** (a single added number). A layer of 16 such filters has 16 × 27 + 16 = 448 weights, and that number does not depend on the image size at all. Compare that with the 150 million of a single ordinary layer. Each output still only "sees" a small patch, but stacking layers and pooling widens the patch of the original image that can affect it (its **receptive field**), so deep layers see large regions.

### Reusing a trained network

Training a big CNN from scratch needs a huge labelled dataset such as **ImageNet** (about 1.28 million images in 1,000 classes). But the early filters it learns, edges and textures, are useful for almost any image task. **Transfer learning** takes such a pretrained network, replaces only the final classifier (the **head**) with one for your classes, and trains that. If you have more data or unusual images (X-rays, satellite photos), you then **fine-tune**: unfreeze some deeper layers and train them gently with a small learning rate.

### When you will meet this

- Any image task: classification, defect detection, medical scans, document photos.
- Small labelled datasets (hundreds of images): start from a pretrained model rather than training from scratch.
- Code like `nn.Conv2d(3, 16, kernel_size=3, padding=1)`: read it as "16 filters of size 3 x 3 over 3 input channels, output the same height and width".
- Shape errors before a final `nn.Linear` layer: work out the sizes with the output formula, or print the shape after each layer.
- Comparisons with vision transformers, which use attention instead of filters; CNNs remain fast, data-efficient and common on small devices.

## Core idea

### Why not a plain dense network?

A 224 x 224 colour image has `224 * 224 * 3 = 150,528` numbers. A dense layer with 1,000 neurons on top would need about 150 million weights, for one layer. Worse, a dense layer treats pixel (10, 10) and pixel (10, 11) as unrelated inputs, so a cat in the top-left corner and a cat in the bottom-right look completely different to it.

CNNs fix both problems with two ideas:

- **Local connectivity**: each output looks only at a small neighbourhood (for example 3 x 3 pixels), because nearby pixels are what form edges and shapes.
- **Weight sharing**: the same small filter is reused at every position. A filter that detects a vertical edge works anywhere in the image. This property is called **translation equivariance**: shift the input and the feature map shifts the same way.

### The convolution operation

A **filter** (or **kernel**) is a small grid of weights, such as 3 x 3. **Convolution** slides it over the input; at each position it multiplies the overlapping values element by element and sums them into one output number. The grid of outputs is a **feature map** (or **activation map**): it is bright wherever the pattern was found.

For colour input, a filter spans all input **channels**: a 3 x 3 filter on an RGB image is really 3 x 3 x 3 = 27 weights plus one bias. A **convolutional layer** has many filters, and each produces its own output channel. So `nn.Conv2d(in_channels=3, out_channels=16, kernel_size=3)` learns 16 filters and outputs 16 feature maps.

(Strictly, what deep-learning libraries compute is **cross-correlation**, since they do not flip the kernel. Because the weights are learned, the difference does not matter.)

### Padding, stride and output size

- **Padding** adds a border (usually zeros) around the input so the filter can be centred on edge pixels and the output keeps the same size. With a 3 x 3 kernel, `padding=1` keeps height and width unchanged.
- **Stride** is how many pixels the filter moves each step. Stride 2 halves the output size.

The output size for one dimension is:

```
out = floor((in + 2 * padding - kernel) / stride) + 1
```

| Input | Kernel | Padding | Stride | Output |
| --- | --- | --- | --- | --- |
| 28 | 3 | 0 | 1 | 26 |
| 28 | 3 | 1 | 1 | 28 ("same") |
| 28 | 3 | 1 | 2 | 14 |
| 224 | 7 | 3 | 2 | 112 (ResNet's first layer) |

The number of parameters in a conv layer is `out_channels * (in_channels * k * k) + out_channels`, which does not depend on the image size at all. That is why CNNs are so parameter-efficient.

### Pooling

**Pooling** downsamples a feature map by summarising small windows:

- **Max pooling** keeps the largest value in each window (commonly 2 x 2 with stride 2, halving width and height). It keeps "was the feature present here?" and discards the exact position, adding a little tolerance to small shifts.
- **Average pooling** keeps the mean.
- **Global average pooling** averages each entire feature map down to one number, turning a `(channels, H, W)` tensor into a vector of length `channels`. Modern networks use it right before the classifier instead of a big dense layer.

Pooling has no learnable weights. Many modern designs replace it with stride-2 convolutions.

### Receptive field and the feature hierarchy

The **receptive field** of a neuron is the patch of the original image that can influence it. A 3 x 3 conv sees 3 x 3 pixels; two stacked 3 x 3 convs see 5 x 5; add pooling and it grows fast. So deeper layers see larger regions and learn more abstract features:

- Early layers: edges, colour blobs, simple textures.
- Middle layers: corners, repeated patterns, parts like eyes or wheels.
- Late layers: whole objects or object parts specific to the training classes.

### Anatomy of a typical CNN

```mermaid
flowchart LR
  A["Image 3x224x224"] --> B["Conv + BN + ReLU"]
  B --> C["Pool: halve H and W"]
  C --> D["Conv blocks, more channels"]
  D --> E["Global average pool"]
  E --> F["Linear classifier"]
  F --> G["Class logits"]
```

The usual pattern is: as spatial size shrinks, the number of channels grows (for example 64, 128, 256, 512), so the network trades "where" information for "what" information.

### Classic architectures

| Architecture | Year | Key idea |
| --- | --- | --- |
| **LeNet-5** | 1998 | Conv, pool, conv, pool, dense; read handwritten digits |
| **AlexNet** | 2012 | Deeper, ReLU, dropout, trained on GPUs; won ImageNet and started the deep-learning boom |
| **VGG** | 2014 | Only stacked 3 x 3 convs; simple but heavy (about 138M parameters for VGG-16) |
| **GoogLeNet / Inception** | 2014 | Parallel branches with different kernel sizes in each block |
| **ResNet** | 2015 | **Residual (skip) connections** let networks reach 50 to 150+ layers |
| **EfficientNet** | 2019 | Scale depth, width and resolution together |
| **ConvNeXt** | 2022 | Modernised ResNet design that competes with vision transformers |

A **residual connection** adds a block's input to its output: `out = F(x) + x`. The block only has to learn the *difference* from the identity, and gradients can flow straight through the addition, which solved the problem of very deep networks training worse than shallow ones.

```mermaid
flowchart LR
  X[x] --> C1["Conv-BN-ReLU"]
  C1 --> C2["Conv-BN"]
  C2 --> ADD(("+"))
  X -->|skip| ADD
  ADD --> R[ReLU]
  R --> OUT["F(x) + x"]
```

**Vision transformers (ViT)** split an image into patches and use attention instead of convolution (see [[nlp-and-transformers]]). They match or beat CNNs on large datasets, but CNNs remain fast, data-efficient and very common, especially on edge devices.

### Transfer learning

Training a large CNN from scratch needs a huge labelled dataset like **ImageNet** (about 1.28 million training images in 1,000 classes). **Transfer learning** reuses a network already trained there. Its early and middle layers have learned general visual features that help on almost any image task.

| Strategy | What you train | When |
| --- | --- | --- |
| **Feature extraction** | Freeze the backbone; train only a new final layer (the **head**) | Small dataset (hundreds of images), similar to ImageNet |
| **Fine-tuning** | Start with a new head, then unfreeze some or all layers at a low learning rate | More data, or images that look different (X-rays, satellite) |
| From scratch | Everything | Very large dataset or very unusual input |

You must preprocess images the same way the pretrained model saw them (same resize, crop and per-channel normalisation); torchvision's `weights.transforms()` gives you exactly that.

**Data augmentation** (random crops, flips, colour jitter) creates varied copies of training images on the fly and is one of the most effective ways to fight overfitting in vision.

## Example

### 1. Convolution and pooling by hand (NumPy)

A tiny image with a dark left half and a bright right half, and a vertical-edge filter.

```python
import numpy as np

img = np.array([                 # 5x6 grayscale image: dark left, bright right
    [0, 0, 0, 9, 9, 9],
    [0, 0, 0, 9, 9, 9],
    [0, 0, 0, 9, 9, 9],
    [0, 0, 0, 9, 9, 9],
    [0, 0, 0, 9, 9, 9],
], dtype=float)

kernel = np.array([[-1, 0, 1],   # responds to dark-to-bright change left to right
                   [-1, 0, 1],
                   [-1, 0, 1]], dtype=float)

def conv2d(x, k, stride=1):
    kh, kw = k.shape
    oh = (x.shape[0] - kh) // stride + 1        # output size formula, no padding
    ow = (x.shape[1] - kw) // stride + 1
    out = np.zeros((oh, ow))
    for i in range(oh):
        for j in range(ow):
            patch = x[i*stride:i*stride+kh, j*stride:j*stride+kw]
            out[i, j] = (patch * k).sum()        # multiply element-wise, then sum
    return out

def maxpool(x, size=2):
    h, w = x.shape[0] // size, x.shape[1] // size
    return x[:h*size, :w*size].reshape(h, size, w, size).max(axis=(1, 3))

fm = conv2d(img, kernel)
print("feature map:\n", fm)
print("pooled:\n", maxpool(np.maximum(fm, 0)))   # ReLU then 2x2 max pool
```

```text
feature map:
 [[ 0. 27. 27.  0.]
 [ 0. 27. 27.  0.]
 [ 0. 27. 27.  0.]]
pooled:
 [[27. 27.]]
```

The 5 x 6 input became a 3 x 4 feature map (`(5-3)+1` by `(6-3)+1`). It is zero over flat regions and 27 exactly where the edge is. Pooling dropped the odd last row and kept "edge present" in a smaller map. A CNN learns kernels like this one instead of you writing them.

### 2. A small CNN for Fashion-MNIST in PyTorch

**Fashion-MNIST** has 70,000 grayscale 28 x 28 images of clothing in 10 classes. Install `torch` and `torchvision` first.

```python
import torch
from torch import nn
from torchvision import datasets, transforms
from torch.utils.data import DataLoader

tfm = transforms.ToTensor()                       # PIL image -> float tensor in [0, 1], shape (1, 28, 28)
train = datasets.FashionMNIST("data", train=True, download=True, transform=tfm)
test = datasets.FashionMNIST("data", train=False, download=True, transform=tfm)
train_dl = DataLoader(train, batch_size=128, shuffle=True)
test_dl = DataLoader(test, batch_size=512)

model = nn.Sequential(
    nn.Conv2d(1, 16, kernel_size=3, padding=1), nn.ReLU(),   # (N,16,28,28)
    nn.MaxPool2d(2),                                         # (N,16,14,14)
    nn.Conv2d(16, 32, kernel_size=3, padding=1), nn.ReLU(),  # (N,32,14,14)
    nn.MaxPool2d(2),                                         # (N,32,7,7)
    nn.Flatten(),                                            # (N,1568)
    nn.Linear(32 * 7 * 7, 10),                               # (N,10) logits
)
print("parameters:", sum(p.numel() for p in model.parameters()))

# Sanity-check shapes before training: push one fake batch through
x = torch.zeros(4, 1, 28, 28)
for layer in model:
    x = layer(x)
    print(f"{layer.__class__.__name__:10s} {tuple(x.shape)}")

opt = torch.optim.Adam(model.parameters(), lr=1e-3)
loss_fn = nn.CrossEntropyLoss()
for epoch in range(3):
    model.train()
    for xb, yb in train_dl:
        loss = loss_fn(model(xb), yb)
        opt.zero_grad(); loss.backward(); opt.step()
    model.eval()
    with torch.inference_mode():
        correct = sum((model(xb).argmax(1) == yb).sum().item() for xb, yb in test_dl)
    print(f"epoch {epoch}: test accuracy {correct / len(test):.3f}")
```

```text
parameters: 20490
Conv2d     (4, 16, 28, 28)
ReLU       (4, 16, 28, 28)
MaxPool2d  (4, 16, 14, 14)
Conv2d     (4, 32, 14, 14)
ReLU       (4, 32, 14, 14)
MaxPool2d  (4, 32, 7, 7)
Flatten    (4, 1568)
Linear     (4, 10)
epoch 0: test accuracy about 0.86
epoch 1: test accuracy about 0.88
epoch 2: test accuracy about 0.89
```

The parameter count is exact: 160 (first conv) + 4,640 (second conv) + 15,690 (linear). Accuracy figures are typical for CPU runs and vary by a percent or so. Printing shapes layer by layer is the fastest way to get `nn.Linear`'s input size right.

### 3. Transfer learning with a pretrained ResNet-18

A real-world setup: classify your own photos (say, `defect` vs `ok` parts from a production line) with only a few hundred images per class. Put them in folders like `data/train/defect/*.jpg`, `data/train/ok/*.jpg`, and the same under `data/val/`.

```python
import torch
from torch import nn
from torchvision import datasets, transforms
from torchvision.models import resnet18, ResNet18_Weights
from torch.utils.data import DataLoader

device = "cuda" if torch.cuda.is_available() else "cpu"
weights = ResNet18_Weights.DEFAULT               # best available ImageNet weights
preprocess = weights.transforms()                # the exact resize/crop/normalise used in pretraining

train_tfm = transforms.Compose([                 # augmentation for training only
    transforms.RandomResizedCrop(224),
    transforms.RandomHorizontalFlip(),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])
train_ds = datasets.ImageFolder("data/train", transform=train_tfm)   # labels from folder names
val_ds = datasets.ImageFolder("data/val", transform=preprocess)
train_dl = DataLoader(train_ds, batch_size=32, shuffle=True, num_workers=2)
val_dl = DataLoader(val_ds, batch_size=64, num_workers=2)
print("classes:", train_ds.classes)

model = resnet18(weights=weights)
for p in model.parameters():                     # freeze the pretrained backbone
    p.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, len(train_ds.classes))  # new head (512 -> 2), trainable
model = model.to(device)

opt = torch.optim.AdamW(model.fc.parameters(), lr=1e-3)   # optimise only the head
loss_fn = nn.CrossEntropyLoss()

for epoch in range(5):
    model.train()
    for xb, yb in train_dl:
        xb, yb = xb.to(device), yb.to(device)
        loss = loss_fn(model(xb), yb)
        opt.zero_grad(); loss.backward(); opt.step()
    model.eval()
    correct = 0
    with torch.inference_mode():
        for xb, yb in val_dl:
            correct += (model(xb.to(device)).argmax(1).cpu() == yb).sum().item()
    print(f"epoch {epoch}: val acc {correct / len(val_ds):.3f}")

# Optional phase 2: unfreeze the last stage and fine-tune gently
for p in model.layer4.parameters():
    p.requires_grad = True
opt = torch.optim.AdamW([
    {"params": model.layer4.parameters(), "lr": 1e-4},   # small LR for pretrained layers
    {"params": model.fc.parameters(), "lr": 1e-3},
])
```

```text
classes: ['defect', 'ok']
epoch 0: val acc 0.8xx
...
epoch 4: val acc 0.9xx
```

Exact numbers depend entirely on your images. With a frozen backbone, each epoch is fast because gradients are only computed for the 1,026 parameters of the new head. The two-phase recipe (train the head, then unfreeze top layers with a smaller learning rate) is the standard, robust way to fine-tune.

## Pitfalls

- **Getting the flatten size wrong.** The classic error is `mat1 and mat2 shapes cannot be multiplied`. Push a dummy batch through and print shapes, or use `nn.LazyLinear`, or end with global average pooling (`nn.AdaptiveAvgPool2d(1)`) so the size no longer depends on the input resolution.
- **Wrong tensor layout.** PyTorch expects `(batch, channels, height, width)`. Images loaded with PIL or OpenCV are `(H, W, C)`; `transforms.ToTensor()` converts them. OpenCV also loads BGR, not RGB.
- **Mismatched preprocessing for pretrained models.** Skipping ImageNet normalisation or using a different input size quietly ruins accuracy. Use `weights.transforms()` for evaluation.
- **Augmenting the validation set.** Random crops and flips belong only in training; validation should be deterministic, otherwise your metric is noisy.
- **Fine-tuning everything with a high learning rate.** Large updates destroy the pretrained features ("catastrophic forgetting"). Freeze first, then unfreeze with a learning rate around 10x smaller.
- **Leaking near-duplicate images across splits.** Frames from the same video or photos of the same object in both train and validation inflate scores. Split by source (video, patient, product), not by image.
- **Expecting CNNs to be rotation invariant.** Convolution handles shifts, not rotations or big scale changes. Add rotation or scale augmentation if your data needs it.

> **Note:** For a new image problem, start with transfer learning from a pretrained model, not a CNN from scratch. It nearly always reaches a better result with less data and less compute.

## Revision questions

<details>
<summary>What two properties make convolution layers far more efficient than dense layers for images?</summary>

Local connectivity (each output depends only on a small neighbourhood) and weight sharing (the same filter is reused at every position). Together they cut parameters massively and let a learned pattern be detected anywhere in the image.

</details>

<details>
<summary>A 32 x 32 input goes through a 5 x 5 conv with padding 2 and stride 1, then 2 x 2 max pooling. What is the spatial size?</summary>

Conv: `(32 + 4 - 5) / 1 + 1 = 32`, so 32 x 32. Pooling halves it to 16 x 16.

</details>

<details>
<summary>How many parameters does `nn.Conv2d(64, 128, kernel_size=3)` have, and why does image size not matter?</summary>

`128 * (64 * 3 * 3) + 128 = 73,856`. The same filters are applied at every position, so the count depends only on channels and kernel size, not on height or width.

</details>

<details>
<summary>Why did residual connections allow much deeper networks?</summary>

Each block learns a correction `F(x)` added to its input, so learning the identity is easy (just make `F` near zero), and gradients flow directly through the skip path. Without them, very deep plain networks trained worse than shallower ones.

</details>

<details>
<summary>What would happen if you fine-tuned all layers of a pretrained ResNet with learning rate 0.1 on 200 images?</summary>

The large updates would overwrite the useful pretrained features and the model would overfit the tiny dataset, typically ending worse than simply training a new head. Use a frozen backbone or a small learning rate (around 1e-4) for pretrained layers.

</details>

<details>
<summary>When would you choose feature extraction over full fine-tuning?</summary>

When you have little data and your images resemble the pretraining data. Fine-tuning more layers pays off when you have more data or a domain that looks different, such as medical scans.

</details>

<details>
<summary>Practical task: replace the Flatten and Linear in Example 2 so the model accepts any input size.</summary>

Use `nn.AdaptiveAvgPool2d(1)`, then `nn.Flatten()`, then `nn.Linear(32, 10)`. Global average pooling reduces each of the 32 channels to one number whatever the height and width.

</details>

## Related

- [[neural-network-basics]]
- [[pytorch]]
- [[deep-learning]]
- [[nlp-and-transformers]]
- [[model-evaluation]]
- [[model-serving]]
