---
title: "Recommender systems"
summary: "How products like Netflix and Spotify pick what to show you: content-based and collaborative filtering, matrix factorisation, implicit feedback, the cold-start problem, embeddings and two-tower models, and ranking metrics such as precision@k and NDCG."
parent: null
order: 95
level: intermediate
tags: [data-science, ml, recommender-systems]
updated: 2026-12-09
sources:
  - https://developers.google.com/machine-learning/recommendation
  - https://surprise.readthedocs.io/en/stable/
  - https://implicit.readthedocs.io/en/latest/
  - https://www.tensorflow.org/recommenders
  - https://ieeexplore.ieee.org/document/5197422
---

## TL;DR

A **recommender system** predicts which items (films, songs, products) a user will like and shows the best ones first. **Content-based** methods match item attributes to a user's taste; **collaborative filtering** uses the behaviour of similar users and items; **matrix factorisation** and **two-tower models** learn embeddings for users and items so that a dot product predicts affinity. The hard parts are sparse data, cold start, and judging a *ranked list* rather than single predictions.

## Explained simply

### The problem, before any jargon

A streaming service has tens of thousands of films and you will look at maybe ten titles on the home screen before you get bored. A shop has millions of products and the first page of results shows twenty. Whoever picks those ten or twenty items decides most of what you watch or buy. Showing everyone the same bestsellers wastes the space: a horror fan and a parent of toddlers want very different screens.

A **recommender system** is a program that predicts, for one person, which items they are most likely to want, and puts those first. It has to do this from very thin evidence. A typical user has interacted with a tiny fraction of the catalogue, so for almost every item the system has no direct information about how that user feels. The whole field is about guessing well from those gaps.

### The picture to keep in your head

Picture a record shop with an assistant who has worked there for years, and the shop's sales ledger.

- The ledger is a giant grid: one row per customer, one column per record, and a mark where a customer bought or rated a record. That grid is the **user-item matrix**. Almost every cell is blank, because nobody has bought most records. Being mostly blank is called **sparsity**, and real grids are often over 99% blank.
- Some marks are explicit ratings ("I give this 4 stars"); that is **explicit feedback**. Most marks are just behaviour (bought, played, skipped); that is **implicit feedback**. A blank cell usually means "never saw it", not "disliked it".
- One way the assistant can help: "you liked this piano jazz album, here is another piano jazz album". That uses the records' own descriptions and is called **content-based filtering**.
- Another way: "I know nothing about the music, but customers who bought your last three records also bought this one". That uses only the ledger and is called **collaborative filtering**.
- An experienced assistant also scores every customer and every record on a few invisible dials, such as calm versus energetic or old versus new, and recommends a record when its dial settings match yours. Nobody named the dials; they emerged from years of sales. In the real system those dial settings are **embeddings** (also called **latent factors**): short lists of numbers per user and per item, learned from data, where a high **dot product** (multiply matching dials and add up) means a good match. Learning them is **matrix factorisation**.
- A new customer who has bought nothing is the **cold-start problem**: the assistant has to ask "what are you into?" or show the bestsellers.

### Step by step: predicting one rating by hand

Three users have rated four films from 1 to 5. Ana has not seen film C. Should we recommend it?

| | Film A | Film B | Film C | Film D |
| --- | --- | --- | --- | --- |
| Ana | 5 | 4 | ? | 1 |
| Ben | 5 | 5 | 4 | 1 |
| Cal | 1 | 2 | 5 | 5 |

This is **user-based collaborative filtering**: find users like Ana, then borrow their opinions.

1. **Pick the films everyone has rated.** A, B and D. Write each person's ratings on those films as a list: Ana (5, 4, 1), Ben (5, 5, 1), Cal (1, 2, 5).
2. **Measure similarity.** Use **cosine similarity**: multiply matching numbers and add them, then divide by the "length" of each list (the square root of the sum of its squares). It ranges up to 1 for identical taste.
   - Ana and Ben: 5×5 + 4×5 + 1×1 = 46. Lengths: √42 ≈ 6.48 and √51 ≈ 7.14. Similarity = 46 / (6.48 × 7.14) ≈ **0.99**.
   - Ana and Cal: 5×1 + 4×2 + 1×5 = 18. Lengths: 6.48 and √30 ≈ 5.48. Similarity = 18 / (6.48 × 5.48) ≈ **0.51**.
3. **Borrow their ratings of film C, weighted by similarity.** Ben gave C a 4, Cal gave it a 5. Prediction = (0.99 × 4 + 0.51 × 5) / (0.99 + 0.51) ≈ **4.34**.
4. **Decide.** 4.34 out of 5 is high, so C goes near the top of Ana's list.

Look closely at step 2: Cal's taste is the opposite of Ana's on every shared film, yet cosine still gives 0.51, because all ratings are positive numbers. That is why practitioners often subtract each user's average rating first (which turns cosine into **Pearson correlation**). Done that way, Cal would count against film C rather than for it. Small details like this change real recommendations.

### Why the "invisible dials" approach took over

Comparing every user with every other user is slow when there are millions of users, and noisy when two people share only a handful of ratings. Matrix factorisation avoids that. It gives each user and each item, say, 32 dial values, and adjusts them during training so that the dot product of a user's dials and an item's dials comes close to the ratings that exist. Once trained, any blank cell can be filled in with one dot product. A popular refinement adds **biases**: a global average, a "this user rates everything high" term and a "this film is rated high by everyone" term.

Large modern systems use **two-tower models**: one neural network turns user features (history, country, device) into an embedding, another turns item features (category, text, images) into an embedding of the same size, and the score is again their dot product. Item embeddings are computed ahead of time and stored in a **vector index** that can find the nearest items to a user's embedding among millions in milliseconds. Because the towers read features, not just IDs, they cope better with new items.

### How the pieces fit in a real product

```mermaid
flowchart LR
  A["Millions of items"] --> R["Retrieval: fast, picks hundreds"]
  R --> K["Ranking: slower model scores them"]
  K --> X["Re-ranking: diversity, freshness, rules"]
  X --> S["Top items on screen"]
```

### How you judge a recommender

You care about the short list a person sees, not about predicting every star rating exactly. So you hide some real interactions (ideally the most recent ones), generate a top-k list, and check it:

- **Precision@k**: how many of the top k were things the user really engaged with. If 2 of the top 5 were hits, precision@5 = 0.4.
- **Recall@k**: what share of everything the user engaged with made it into the top k.
- **NDCG@k**: like precision, but a hit at position 1 is worth more than a hit at position 5, so order matters.

Offline scores are only a rehearsal. The final judge is an **A/B test** that shows the new system to some users and compares clicks, watch time or purchases.

### When you will meet this

- "Because you watched..." rows and "customers also bought" panels: item-based collaborative filtering or embeddings.
- A new app asking you to pick three favourite genres at sign-up: a cold-start fix.
- Feeds that keep showing more of the same: the **filter bubble** of pure content-based or over-tuned systems, fought with diversity rules in re-ranking.
- Any job building search, ads, feeds or e-commerce: the retrieval, ranking and re-ranking split above.

## Core idea

### The data: a sparse matrix

Everything starts from **interactions** between users and items: ratings, clicks, purchases, plays. Arrange them as a **user-item matrix** with one row per user and one column per item. Most cells are empty, because nobody has seen most of the catalogue. A typical matrix is over 99% empty, which is called **sparsity**. A recommender's job is to fill in the blanks, or at least to rank the empty cells for each user.

Two kinds of feedback exist:

- **Explicit feedback**: the user says how much they like something (a 1 to 5 star rating, a thumbs up). It is clean but scarce, since few people rate.
- **Implicit feedback**: you infer interest from behaviour (a click, a purchase, watch time, a skip). It is abundant but noisy, and a missing value does not mean dislike; it usually means "never saw it".

### Content-based filtering

**Content-based filtering** recommends items similar to the ones a user already liked, judged by the items' own features. Describe each item as a vector (genres, director, text description turned into TF-IDF or an embedding, price, category). Build a **user profile** by averaging the vectors of items the user liked. Then rank unseen items by **cosine similarity** to the profile (see [[linear-algebra]]).

- Pros: works for a brand-new item as soon as it has features; explainable ("because you liked sci-fi"); needs no other users' data.
- Cons: stays in a **filter bubble** (only more of the same); needs good features; cannot discover cross-genre taste.

### Collaborative filtering

**Collaborative filtering (CF)** ignores item attributes entirely. Its idea: people who agreed in the past will agree in the future. It needs only the interaction matrix.

**User-based CF**: find users similar to you (the **neighbours**), then predict your rating for an item as the similarity-weighted average of the neighbours' ratings. **Item-based CF**: find items similar to the one you liked, where two items are similar if the same users rated them alike. Item-based CF was popularised by Amazon because item similarities change slowly, so they can be precomputed, and there are usually fewer items than users.

Similarity measures: **cosine similarity**, or **Pearson correlation** (cosine after subtracting each user's mean, which corrects for people who rate everything high). The weakness is scale and sparsity: with millions of users and few shared ratings, neighbour computations get slow and noisy.

```mermaid
flowchart LR
  A["Target user"] --> B["Find similar users"]
  B --> C["Collect items<br/>they liked"]
  C --> D["Remove items<br/>already seen"]
  D --> E["Rank by weighted score"]
  E --> F["Top-N list"]
```

### Matrix factorisation

**Matrix factorisation (MF)** approximates the huge, sparse rating matrix `R` as the product of two thin matrices: `R ≈ P × Qᵀ`. Row `u` of `P` is a **latent factor** vector (an **embedding**) for user `u`; row `i` of `Q` is one for item `i`. The predicted rating is the dot product `p_u · q_i`. The factors are not hand-designed; they emerge in training, and often resemble tastes ("likes slow arthouse films", "likes action").

The model is trained by minimising squared error on the *observed* ratings only, with **L2 regularisation** to avoid overfitting. Two common optimisers:

- **SGD** (stochastic gradient descent): loop over known ratings and nudge the factors.
- **ALS** (alternating least squares): fix `Q` and solve for `P` exactly, then swap; easy to parallelise and good for implicit data.

A popular variant, the one that won much attention in the Netflix Prize, adds **biases**: `r̂ = μ + b_u + b_i + p_u · q_i`, where `μ` is the global mean, `b_u` captures that some users rate high, and `b_i` that some items are rated high. This alone beats many fancy models.

Related methods: truncated **SVD** on a filled matrix (see [[dimensionality-reduction]]), and **non-negative matrix factorisation**.

### Implicit feedback

With implicit data you only observe positives. Two standard approaches:

- **Weighted MF for implicit feedback** (Hu, Koren and Volinsky, 2008): treat every cell as a binary preference (1 if interacted, else 0) with a **confidence** weight that grows with the interaction count. Unobserved cells are weak negatives. The `implicit` library implements this with ALS.
- **BPR** (Bayesian Personalised Ranking): instead of predicting values, learn that for each user an interacted item should be scored above a randomly sampled non-interacted item. It optimises *ranking* directly.

When you sample negatives yourself, remember that a negative is only "probably not interesting", never a certain dislike.

### Cold start

The **cold-start problem** is making recommendations when there is little data:

| Case | Problem | Common fix |
| --- | --- | --- |
| New user | No history | Ask for a few preferences at sign-up; show popular items; use context (country, device, time) |
| New item | No interactions | Content-based features; boost exploration so it gets exposure |
| New system | No data at all | Editorial picks, popularity, or import data |

Hybrid systems combine content and collaborative signals so that either can cover for the other.

### Embeddings and two-tower models

Modern large-scale systems use **two-tower models** (also called dual encoders). One neural network, the **user tower**, maps user features (id, history, country, device) to an embedding vector. A second **item tower** maps item features (id, category, text, image embedding) to a vector of the same size. The score is the dot product of the two vectors, trained so that interacted pairs score higher than random pairs.

```mermaid
flowchart LR
  U["User features"] --> UT["User tower"] --> UE["User embedding"]
  I["Item features"] --> IT["Item tower"] --> IE["Item embedding"]
  UE --> D["Dot product"]
  IE --> D
  D --> S["Score"]
```

The key advantage is speed. Item embeddings are computed offline and stored in a **vector index** using approximate nearest-neighbour search (libraries such as FAISS or ScaNN, or a vector database). At request time you compute only the user embedding and retrieve the nearest items in milliseconds, out of millions. It also handles cold start better than pure ID-based MF, since features feed the towers. The embedding idea is the same as in [[nlp-and-transformers]].

Real systems are **multi-stage**: a fast **retrieval** stage (two-tower or several candidate generators) picks hundreds of candidates, a heavier **ranking** model scores those with rich features, and a **re-ranking** stage enforces business rules, diversity and freshness.

### Evaluation

Offline, hold out some interactions (ideally by *time*: train on the past, test on the future) and compare the model's top-`k` list with what the user really interacted with.

- **Rating error** (RMSE, MAE) measures prediction of explicit ratings, but a good RMSE does not guarantee a good top-10 list. Ranking metrics are more relevant.
- **Precision@k**: the fraction of the top `k` recommendations that are relevant. `precision@5 = 0.4` means 2 of 5 were hits.
- **Recall@k**: the fraction of all the user's relevant items found in the top `k`.
- **Hit rate@k**: whether at least one relevant item appears in the top `k` (the popular choice in leave-one-out tests with one held-out item).
- **MAP** (mean average precision): averages precision at each hit position.
- **NDCG@k** (normalised discounted cumulative gain): rewards putting relevant items *higher* in the list. Gain at position `i` (1-indexed) is discounted by `1 / log2(i + 1)`, summed, and divided by the best possible ordering, so the value lies between 0 and 1.
- **Beyond accuracy**: **coverage** (share of the catalogue ever recommended), **diversity**, **novelty**, and **serendipity**.

Offline metrics only approximate reality. The real test is an **A/B test** on business metrics such as click-through or watch time (see [[inferential-statistics]]).

## Example

Install with `pip install numpy`. All three examples are plain NumPy, so they run anywhere (tested with NumPy 2.5).

### Example 1: user-based collaborative filtering by hand

```python
import numpy as np

users = ["Ana", "Ben", "Cleo", "Dev", "Eli"]
items = ["Alien", "Blade Runner", "Casablanca", "Dune", "Emma"]
R = np.array([            # ratings 1-5, 0 means "not rated yet"
    [5, 4, 0, 5, 0],      # Ana
    [4, 5, 0, 4, 1],      # Ben
    [0, 1, 5, 0, 4],      # Cleo
    [5, 0, 1, 4, 0],      # Dev (the user we recommend for)
    [1, 0, 5, 0, 5]], dtype=float)  # Eli

norm = np.linalg.norm(R, axis=1)
S = (R @ R.T) / np.outer(norm, norm)   # pairwise cosine similarity between users
np.fill_diagonal(S, 0)                 # a user is not their own neighbour

dev = 3
print("similarity to Dev:", {u: round(float(s), 2) for u, s in zip(users, S[dev])})

for j in np.where(R[dev] == 0)[0]:                # items Dev has not rated
    raters = np.where(R[:, j] > 0)[0]             # users who did rate item j
    w = S[dev, raters]                            # their similarity to Dev
    pred = (w * R[raters, j]).sum() / w.sum()     # similarity-weighted average rating
    print(f"predict Dev -> {items[j]}: {pred:.2f}")
```

```text
similarity to Dev: {'Ana': 0.85, 'Ben': 0.73, 'Cleo': 0.12, 'Dev': 0.0, 'Eli': 0.22}
predict Dev -> Blade Runner: 4.22
predict Dev -> Emma: 2.15
```

Dev loves sci-fi like Ana and Ben, who rate *Blade Runner* high, so it is predicted at 4.22. *Emma* is only liked by dissimilar users (Cleo, Eli), so it is predicted low. Note the simplification: treating 0 as a number in the cosine is a shortcut; production code masks missing cells or mean-centres ratings.

### Example 2: matrix factorisation with SGD and biases

```python
import numpy as np

rng = np.random.default_rng(0)
n_u, n_i, k = 100, 40, 3
# Synthetic ground truth: ratings come from 2 hidden taste factors plus noise
full = np.clip(3 + rng.normal(size=(n_u, 2)) @ rng.normal(size=(n_i, 2)).T
               + rng.normal(0, 0.3, (n_u, n_i)), 1, 5)
obs = rng.random(full.shape) < 0.3                       # we only "observe" 30% of cells
test = ~obs & (rng.random(full.shape) < 0.3)             # held-out cells for honest testing

P = rng.normal(0, 0.1, (n_u, k)); Q = rng.normal(0, 0.1, (n_i, k))  # user / item embeddings
bu, bi = np.zeros(n_u), np.zeros(n_i)                    # user and item biases
mu = full[obs].mean()                                    # global mean rating
lr, reg = 0.01, 0.05                                     # learning rate, L2 strength
uu, ii = np.where(obs)                                   # coordinates of observed ratings

def rmse(mask):
    pred = np.clip(mu + bu[:, None] + bi[None, :] + P @ Q.T, 1, 5)
    return np.sqrt(((pred - full)[mask] ** 2).mean())

print("global-mean baseline, test RMSE:", round(float(np.sqrt(((mu - full)[test] ** 2).mean())), 3))
for epoch in range(1, 101):
    for idx in rng.permutation(len(uu)):                 # one SGD pass over observed ratings
        u, i = uu[idx], ii[idx]
        e = full[u, i] - (mu + bu[u] + bi[i] + P[u] @ Q[i])   # prediction error
        bu[u] += lr * (e - reg * bu[u]); bi[i] += lr * (e - reg * bi[i])
        pu = P[u].copy()                                 # keep old P[u] for Q's update
        P[u] += lr * (e * Q[i] - reg * P[u])
        Q[i] += lr * (e * pu - reg * Q[i])
    if epoch in (1, 10, 50, 100):
        print(f"epoch {epoch:3d}  train RMSE {rmse(obs):.3f}  test RMSE {rmse(test):.3f}")
```

```text
global-mean baseline, test RMSE: 1.221
epoch   1  train RMSE 1.161  test RMSE 1.220
epoch  10  train RMSE 1.112  test RMSE 1.244
epoch  50  train RMSE 0.319  test RMSE 0.496
epoch 100  train RMSE 0.278  test RMSE 0.428
```

The model drops from 1.22 (predicting the mean for everyone) to 0.43 on ratings it never saw, after learning only from 30% of the cells. The first epochs barely move, because the tiny random start (0.1) needs time to grow; that is normal. If train RMSE kept falling while test RMSE rose, you would be overfitting: increase `reg` or lower `k`.

### Example 3: implicit feedback and ranking metrics (precision, hit rate, NDCG)

```python
import numpy as np

rng = np.random.default_rng(3)
n_u, n_i = 300, 60
grp_u = rng.integers(0, 3, n_u)                    # each user belongs to 1 of 3 taste groups
grp_i = np.repeat([0, 1, 2], 20)                   # items 0-19 group 0, 20-39 group 1, 40-59 group 2
p = np.where(grp_u[:, None] == grp_i[None, :], 0.35, 0.03)   # chance of interaction
p = p + 0.15 * (np.arange(n_i) < 5)                # 5 blockbusters everyone clicks more
X = (rng.random((n_u, n_i)) < p).astype(float)     # implicit data: 1 = clicked, 0 = unknown

held = np.full(n_u, -1)                            # leave one interaction out per user
Xtr = X.copy()
for u in range(n_u):
    liked = np.where(X[u] > 0)[0]
    if len(liked) >= 3:
        held[u] = rng.choice(liked); Xtr[u, held[u]] = 0
users = np.where(held >= 0)[0]

def evaluate(scores, k=5):
    scores = np.where(Xtr > 0, -np.inf, scores)    # never recommend what the user already has
    hits = ndcg = 0.0
    for u in users:
        top = list(np.argsort(-scores[u])[:k])     # top-k item ids by score
        if held[u] in top:
            hits += 1
            ndcg += 1 / np.log2(top.index(held[u]) + 2)   # position 0 -> 1/log2(2) = 1
    return hits / len(users), ndcg / len(users)   # with 1 relevant item, NDCG ideal = 1

pop = np.tile(Xtr.sum(0), (n_u, 1))                # popularity baseline: same list for all
U, s, Vt = np.linalg.svd(Xtr, full_matrices=False)  # low-rank factorisation of the click matrix
lowrank = (U[:, :3] * s[:3]) @ Vt[:3]              # keep 3 latent factors, reconstruct scores

for name, sc in [("popularity", pop), ("SVD, 3 factors", lowrank)]:
    h, n = evaluate(sc)
    print(f"{name:15s} hit@5 = {h:.3f}   NDCG@5 = {n:.3f}")
```

```text
popularity      hit@5 = 0.193   NDCG@5 = 0.127
SVD, 3 factors  hit@5 = 0.330   NDCG@5 = 0.211
```

With exactly one held-out item per user, precision@5 equals hit@5 divided by 5 (0.039 versus 0.066), and recall@5 equals hit@5. The low-rank model discovers the three taste groups and beats popularity by about 70% on both metrics. Always compare against a popularity baseline: it is surprisingly hard to beat, and any recommender that does not beat it is not worth its complexity.

## Pitfalls

- **Evaluating with a random split.** Randomly hiding interactions leaks the future into training. Split by time, or by leave-last-out per user, so the test mirrors production.
- **Optimising RMSE instead of ranking.** Users see a top-N list, not predicted numbers. Track precision@k, recall@k and NDCG@k, and confirm with an online A/B test.
- **Treating missing as negative.** In implicit data, a zero usually means "not seen". Use confidence weighting or negative sampling (BPR), and never train a plain classifier that treats all zeros as dislikes.
- **Popularity bias and feedback loops.** Models recommend what is already popular, which makes it more popular. Add exploration, diversity or novelty terms, and measure coverage.
- **Ignoring cold start.** A system that only uses IDs can recommend nothing for new users and items. Plan fallbacks: content features, popularity, onboarding questions.
- **Recommending what the user already has.** Filter out seen or purchased items (unless repeat consumption is natural, such as groceries or music).
- **Data leakage through features.** Using future interactions or the held-out item to build features inflates offline scores. Build features only from data before the prediction time.

> **Note:** Prediction quality is not the same as business value. A recommender can raise clicks while lowering long-term satisfaction. Pair offline ranking metrics with online experiments and guardrail metrics such as diversity, returns, or churn.

## Revision questions

<details>
<summary>What is the difference between content-based and collaborative filtering?</summary>

Content-based filtering recommends items whose attributes resemble the ones the user liked, so it needs item features but not other users. Collaborative filtering uses only the interaction matrix, recommending what similar users liked, so it needs no features but needs enough interaction data. Hybrids combine both.

</details>

<details>
<summary>How does matrix factorisation predict a rating?</summary>

It learns a latent vector for every user and every item, trained on observed ratings, and predicts by their dot product, usually plus a global mean and user and item biases. Regularisation prevents overfitting. The latent dimensions are not hand-defined; they capture taste patterns found in the data.

</details>

<details>
<summary>Why is implicit feedback harder than explicit ratings?</summary>

You only see positives (clicks, plays), the signal is noisy, and absence does not mean dislike. Methods such as confidence-weighted ALS or BPR treat unobserved cells as weak negatives or as items ranked below the positives, instead of as true negatives.

</details>

<details>
<summary>What is cold start and how do you reduce its impact?</summary>

Cold start is the lack of data for new users, new items, or a new system. Mitigate with content features and two-tower models that use side information, popularity and context-based defaults, onboarding preference questions, and exploration so new items get some exposure.

</details>

<details>
<summary>Why do two-tower models suit large-scale retrieval?</summary>

User and item are encoded independently into the same vector space, so all item embeddings can be precomputed and stored in an approximate nearest-neighbour index. At request time only the user embedding is computed, and the nearest items are fetched in milliseconds from millions. A heavier ranker then re-scores the few hundred candidates.

</details>

<details>
<summary>Explain NDCG@k and why it can be preferable to precision@k.</summary>

Precision@k counts how many of the top k items are relevant but ignores their order. NDCG@k adds up each relevant item's gain discounted by `1/log2(position+1)` and divides by the ideal ordering's total, so relevant items near the top count more and the score is between 0 and 1. It matches user behaviour, where top slots get most attention.

</details>

## Related

- [[unsupervised-learning]] for latent factors and the ideas behind embeddings
- [[dimensionality-reduction]] for SVD and PCA, the relatives of matrix factorisation
- [[model-evaluation]] for train-test splits and avoiding leakage
- [[inferential-statistics]] for analysing online A/B tests of recommenders
- [[nlp-and-transformers]] for text embeddings used as item features
- [[ai-engineering/rag]] for vector search, the same retrieval idea used with embeddings
- [[model-serving]] for serving a recommender behind an API
