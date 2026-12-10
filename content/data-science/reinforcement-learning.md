---
title: "Reinforcement learning"
summary: "Learning by trial and error: agents, environments, states, actions and rewards, Markov decision processes, Q-learning, exploration versus exploitation, policy gradients, a Gymnasium example, and how RLHF uses RL to tune language models."
parent: null
order: 115
level: advanced
tags: [data-science, ml, reinforcement-learning]
updated: 2026-12-09
sources:
  - https://gymnasium.farama.org/
  - http://incompleteideas.net/book/the-book-2nd.html
  - https://spinningup.openai.com/en/latest/
  - https://arxiv.org/abs/2203.02155
---

## TL;DR

**Reinforcement learning (RL)** trains an **agent** to choose **actions** in an **environment** so as to maximise cumulative **reward**, with no labelled examples, only feedback after the fact. The agent must balance **exploring** new actions and **exploiting** what already works. Classic methods learn a value for each state-action pair (**Q-learning**); modern ones learn the policy directly (**policy gradients**). RLHF applies the same machinery to align language models with human preferences.

## Explained simply

### The problem, before any jargon

Most machine learning learns from examples with the right answer attached: here is a photo, it is a cat. Many real problems have no such answer sheet. Nobody can label "the correct move" for every chess position, the correct motor command for every moment of a robot's walk, or the single best reply a chatbot could give. What you *can* do is let the system try things and tell it afterwards how well things went: you won the game, the robot fell over, a person preferred this reply.

**Reinforcement learning (RL)** is learning from that kind of after-the-fact feedback. It brings three difficulties that ordinary learning does not have. Feedback often arrives late (a chess move pays off 40 moves later), so the learner must work out which earlier choices deserve the credit. The learner's own choices decide what it gets to see, so it has to try unfamiliar things on purpose. And as its behaviour improves, the situations it meets change too.

### The picture to keep in your head

Picture teaching a puppy to sit, using only treats.

- The puppy is the **agent**: the learner that makes decisions.
- The living room, the owner and everything else the puppy deals with is the **environment**.
- The situation the puppy is in ("owner standing, holding a treat") is the **state**.
- What the puppy does (sit, bark, roll over) is an **action**.
- The treat is the **reward**: a number given after an action. You, the designer, decide when it is given, and the agent will chase exactly that number.
- The puppy's habits, "in this situation, do this", are its **policy**.
- One training session, from start to finish, is an **episode**.
- The puppy cares more about a treat now than one promised for later. The **discount factor** γ (gamma, between 0 and 1, often 0.9 or 0.99) captures this: a reward one step away counts fully, one two steps away counts γ times as much, three steps away γ × γ, and so on. The total of these weighted rewards is the **return**.
- Every day the puppy faces a choice: repeat the trick that already earns treats (**exploitation**) or try something new that might earn more (**exploration**). A common rule, **ε-greedy** (epsilon-greedy), says: with a small probability ε act randomly, otherwise do what currently looks best.

Where the analogy breaks: a puppy also understands your tone of voice and body language. An RL agent gets nothing but the number.

### Step by step: Q-learning in a three-square corridor

**Q-learning** is the classic method. The agent keeps a scoreboard, the **Q-table**, with one number per (state, action) pair: "how much total future reward do I expect if I take this action here?". That number is the **Q-value**.

The world: three squares in a row, 0, 1 and 2. The agent starts at 0. Square 2 is the goal: reaching it gives reward 1 and ends the episode. Every other move gives 0. We track only the action "move right"; all Q-values start at 0. Settings: learning rate α = 0.5 (how far to move each estimate), γ = 0.9.

The update rule after every step:

new Q = old Q + α × (reward + γ × best Q-value in the next square − old Q)

The bracket is the **temporal-difference (TD) error**: the gap between what just happened (plus the best guess about the future) and the old estimate. At the goal there is no future, so that part is 0.

**Episode 1:**

1. At square 0, move right to square 1, reward 0. Best Q in square 1 is still 0. Q(0, right) = 0 + 0.5 × (0 + 0.9 × 0 − 0) = **0**.
2. At square 1, move right to the goal, reward 1. Q(1, right) = 0 + 0.5 × (1 − 0) = **0.5**.

**Episode 2:**

1. Square 0, right: Q(0, right) = 0 + 0.5 × (0 + 0.9 × 0.5 − 0) = **0.225**. The good news from the goal has started flowing backwards.
2. Square 1, right: Q(1, right) = 0.5 + 0.5 × (1 − 0.5) = **0.75**.

**Episode 3:**

1. Q(0, right) = 0.225 + 0.5 × (0.9 × 0.75 − 0.225) = **0.45**.
2. Q(1, right) = 0.75 + 0.5 × (1 − 0.75) = **0.875**.

| After episode | Q(0, right) | Q(1, right) |
| --- | --- | --- |
| 1 | 0 | 0.5 |
| 2 | 0.225 | 0.75 |
| 3 | 0.45 | 0.875 |
| many | → 0.9 | → 1 |

The values settle where they should: from square 1 the goal is one step away (worth 1), from square 0 it is two steps away (worth 0.9 × 1 = 0.9). This backward flow of value is how RL solves the late-credit problem: the square that *leads to* the reward gradually learns it is valuable too.

### Why exploration matters

If "move left" had happened to look slightly better at the start, a purely greedy agent might never try "right" and never find the goal. The topic's bandit experiment (three slot machines paying 20%, 50% and 70% of the time) shows this: a fully greedy agent locked onto the first machine and earned 0.20 per pull, 10% random exploration earned 0.67, and 50% exploration wasted pulls and earned 0.57.

### Learning the habit directly: policy gradients

A Q-table works for a handful of states. A robot or a video game has far too many, so a neural network stands in for the table (**deep Q-networks**, DQN). Another family skips values entirely: **policy gradient** methods let a network output the probability of each action, then nudge those probabilities so that actions followed by a high return become more likely and actions followed by a low return less likely. **REINFORCE** is the simplest version; **PPO** (proximal policy optimisation) limits how far each update can move the policy and is a common default because it trains stably.

### The link to chatbots

**RLHF** (reinforcement learning from human feedback) uses the same machinery to tune language models. People rank several answers to the same prompt; a separate **reward model** learns to predict those rankings as a score. The language model is then the agent, the prompt is the state, the generated text is the action, and the reward model gives the treat. A penalty keeps the model close to its starting point so it cannot fool the reward model with nonsense.

### When you will meet this

- Games, robotics and control, where you can simulate many tries but cannot label the right action.
- Tuning chat and reasoning models with RLHF or with automatically checkable rewards such as passing unit tests.
- Gymnasium code: `env.reset()` starts an episode, `env.step(action)` returns the next observation, the reward and whether the episode ended.
- **Reward hacking**: an agent that maximises the reward you wrote rather than the one you meant is a sign the reward needs fixing.
- If you already have labelled examples of good decisions, plain supervised learning ([[supervised-learning]]) is simpler and usually better.

## Core idea

### How RL differs from supervised learning

In supervised learning (see [[supervised-learning]]) each input comes with the right answer. In RL nobody tells the agent the right action. It acts, the world responds, and a number (the reward) says how good things turned out, often much later. This brings three difficulties: **delayed reward** (a chess move pays off 40 moves later, the **credit assignment** problem), **exploration** (the agent's own actions determine what data it sees), and **non-stationary data** (as the policy changes, so does the data distribution).

### The vocabulary

- **Agent**: the learner and decision maker.
- **Environment**: everything outside the agent that it interacts with.
- **State** `s`: a description of the situation (the board position, the robot's joint angles). An **observation** is what the agent actually sees, which may be only part of the state.
- **Action** `a`: what the agent can do, **discrete** (left, right) or **continuous** (a torque value).
- **Reward** `r`: a scalar signal after each step. The designer defines it, and the agent maximises it.
- **Policy** `π`: the agent's behaviour, a mapping from states to actions (or to probabilities of actions).
- **Episode**: one run from a start state to a terminal state (a game, a robot falling over). Some tasks are **continuing** and never end.
- **Return** `G`: the total reward from a time step onward, usually **discounted**: `G = r₁ + γr₂ + γ²r₃ + ...`. The **discount factor** `γ` (0 to 1, often 0.99) makes near rewards worth more than far ones and keeps infinite sums finite.

```mermaid
sequenceDiagram
  participant A as Agent
  participant E as Environment
  E->>A: state s_t and reward r_t
  A->>E: action a_t
  E->>A: new state s_t+1 and reward r_t+1
  Note over A,E: repeat until the episode ends
```

### Markov decision processes

The formal model is a **Markov decision process (MDP)**: a set of states, a set of actions, a **transition function** `P(s' | s, a)` giving the probability of the next state, a reward function, and `γ`. The **Markov property** says the future depends only on the current state, not on how you got there. If the state omits something important, such as velocity from a single video frame, the property fails; that is why Atari agents stack several frames.

### Value functions

Two functions let the agent estimate how good things are under policy `π`:

- **State value** `V(s)`: the expected return starting in `s` and following `π`.
- **Action value** `Q(s, a)`: the expected return after taking action `a` in `s`, then following `π`.

The **Bellman equation** expresses value recursively: the value of a state is the immediate reward plus the discounted value of what follows. For the optimal action values `Q*`:

`Q*(s, a) = r + γ · max over a' of Q*(s', a')`

Everything in value-based RL is a way of making the estimate satisfy this equation.

### Q-learning

**Q-learning** keeps a table `Q[s][a]` (for small problems) and updates it after every step:

`Q[s][a] ← Q[s][a] + α · (r + γ · max_a' Q[s'][a'] − Q[s][a])`

The term in parentheses is the **temporal-difference (TD) error**: the gap between the new estimate (`r` plus the discounted best future value) and the old one. `α` is the **learning rate**. Q-learning is **off-policy**: it learns the value of the greedy policy while behaving differently (exploring). Its cousin **SARSA** is **on-policy**: it uses the action actually taken next rather than the max.

For huge or continuous state spaces, a table is impossible, so a neural network approximates `Q`. **Deep Q-networks (DQN)** (DeepMind, 2013 to 2015) made this work for Atari using an **experience replay** buffer (train on random past transitions to break correlation) and a **target network** (a slowly updated copy, for stable targets).

### Exploration versus exploitation

If the agent always picks the action that currently looks best (**exploitation**), it may never discover a better one. If it picks randomly (**exploration**), it wastes time. Common strategies:

- **ε-greedy**: with probability `ε` act randomly, else act greedily. Usually `ε` decays over time.
- **Softmax (Boltzmann)**: choose actions with probability increasing in their estimated value.
- **UCB (upper confidence bound)**: prefer actions that are either good or rarely tried.
- **Entropy bonuses**: in policy gradient methods, reward the policy for staying random enough.

The simplest setting for this trade-off is the **multi-armed bandit**: one state, several actions with unknown payout rates.

### Policy gradients

Instead of learning values and deriving a policy, **policy gradient** methods parameterise the policy directly, `π_θ(a | s)`, typically a neural network ending in a softmax (for discrete actions) or a Gaussian (for continuous ones). They adjust `θ` to increase the expected return:

`∇J(θ) = E[ ∇ log π_θ(a | s) · G ]`

In words: make actions that were followed by high return more likely, and those followed by low return less likely. **REINFORCE** is the simplest version. Its gradient estimates are noisy, so practical versions subtract a **baseline** (such as the average return) to reduce variance. **Actor-critic** methods train two networks: the **actor** (policy) and the **critic** (a value function that provides the baseline). Popular algorithms:

| Family | Examples | Notes |
| --- | --- | --- |
| Value-based | Q-learning, DQN | Discrete actions; off-policy and sample efficient |
| Policy gradient | REINFORCE, PPO | Handles continuous actions; stable and widely used |
| Actor-critic | A2C, SAC, TD3 | Combines both; SAC and TD3 are strong for continuous control |
| Model-based | Dyna, MuZero | Learns a model of the environment to plan |

**PPO (proximal policy optimization)** limits how far each update can move the policy, which makes training far more stable. It is the default workhorse in many projects.

```mermaid
flowchart TD
  A["RL algorithms"] --> B["Model-free"]
  A --> C["Model-based"]
  B --> D["Value-based<br/>Q-learning, DQN"]
  B --> E["Policy-based<br/>REINFORCE, PPO"]
  D --> F["Actor-critic<br/>A2C, SAC"]
  E --> F
```

### Gymnasium

**Gymnasium** (the maintained fork of OpenAI Gym, by the Farama Foundation) is the standard Python API for environments. The loop is always the same: `env.reset()` returns `(observation, info)`; `env.step(action)` returns `(observation, reward, terminated, truncated, info)`. **terminated** means the task reached a natural end (goal reached or failure); **truncated** means a time limit cut it off. Libraries such as **Stable-Baselines3** and CleanRL provide ready-made PPO, DQN and SAC implementations that work with Gymnasium environments.

### The RLHF connection

**Reinforcement learning from human feedback (RLHF)** is how chat models such as ChatGPT-style assistants were aligned (the InstructGPT paper, 2022). The steps:

1. **Supervised fine-tuning**: train the pre-trained language model on example good responses.
2. **Reward model**: humans rank several model responses to the same prompt; a model is trained to predict those preferences as a scalar score.
3. **RL step**: treat the language model as the policy, a prompt as the state, the generated text as the action sequence, and the reward-model score as the reward. Optimise with PPO, plus a **KL penalty** that keeps the model close to the original so it does not exploit the reward model and produce gibberish.

```mermaid
flowchart LR
  A["Pretrained LLM"] --> B["Supervised fine-tuning"]
  B --> C["Sample responses"]
  C --> D["Humans rank them"]
  D --> E["Reward model"]
  E --> F["PPO updates the LLM"]
  F --> C
```

Variants skip the explicit RL loop: **DPO** (direct preference optimisation) optimises the preference objective directly, and **RLVR** (RL with verifiable rewards) uses automatically checkable rewards, such as passing unit tests or a correct math answer, to train reasoning models. See [[llms-for-data-science]] and [[ai-engineering/ai-fundamentals]] for context on language models.

## Example

Needs `pip install numpy gymnasium` (tested with Gymnasium 1.4 and NumPy 2.5). The seeds make the outputs reproducible on those versions; slightly different versions may give slightly different numbers.

### Example 1: exploration versus exploitation on a three-armed bandit

```python
import numpy as np

rng = np.random.default_rng(0)
true_p = np.array([0.2, 0.5, 0.7])          # hidden win rate of each slot machine

def run(eps, steps=2000):
    Q = np.zeros(3)                          # estimated value of each arm
    N = np.zeros(3)                          # how often each arm was pulled
    total = 0.0
    for _ in range(steps):
        # epsilon-greedy: explore with probability eps, otherwise pick the best estimate
        a = rng.integers(3) if rng.random() < eps else int(np.argmax(Q))
        r = float(rng.random() < true_p[a])  # reward 1 with probability true_p[a]
        N[a] += 1
        Q[a] += (r - Q[a]) / N[a]            # incremental average of observed rewards
        total += r
    return total / steps, Q.round(2), N.astype(int)

for eps in [0.0, 0.1, 0.5]:
    avg, Q, N = run(eps)
    print(f"eps={eps}: avg reward {avg:.3f}  Q={Q}  pulls={N}")
```

```text
eps=0.0: avg reward 0.202  Q=[0.2 0.  0. ]  pulls=[2000    0    0]
eps=0.1: avg reward 0.671  Q=[0.21 0.58 0.7 ]  pulls=[  96   73 1831]
eps=0.5: avg reward 0.572  Q=[0.19 0.52 0.68] pulls=[ 331  343 1326]
```

Pure greed (`eps=0`) locks onto the first arm forever and earns 0.20; it never learns that arm 2 pays 0.7. A little exploration (0.1) finds the best arm and earns 0.67, near the 0.7 maximum. Too much exploration (0.5) keeps wasting pulls. (Per-arm Q estimates are noisy for rarely pulled arms.)

### Example 2: tabular Q-learning on Gymnasium's FrozenLake

```python
import numpy as np
import gymnasium as gym

# 4x4 frozen lake: start top-left, goal bottom-right, holes end the episode.
# is_slippery=False makes moves deterministic so a small table learns quickly.
env = gym.make("FrozenLake-v1", is_slippery=False)
nS, nA = env.observation_space.n, env.action_space.n   # 16 states, 4 actions
Q = np.zeros((nS, nA))                                 # the Q-table
alpha, gamma = 0.8, 0.95
rng = np.random.default_rng(0)
wins = 0

for ep in range(1, 2001):
    eps = max(0.05, 1.0 - ep / 1000)                   # decay exploration from 1.0 to 0.05
    s, _ = env.reset(seed=ep)
    done = False
    while not done:
        a = int(rng.integers(nA)) if rng.random() < eps else int(np.argmax(Q[s]))
        s2, r, terminated, truncated, _ = env.step(a)
        # TD update; no future value after a terminal state
        Q[s, a] += alpha * (r + gamma * np.max(Q[s2]) * (not terminated) - Q[s, a])
        s, done = s2, terminated or truncated
    wins += int(r == 1)                                # r is 1 only when the goal was reached
    if ep % 500 == 0:
        print(f"episode {ep}: cumulative wins {wins}")

# Follow the learned greedy policy
s, _ = env.reset(seed=0)
path, done = [s], False
while not done:
    s, r, terminated, truncated, _ = env.step(int(np.argmax(Q[s])))
    path.append(s)
    done = terminated or truncated
print("greedy path:", path, "reward:", r)
```

```text
episode 500: cumulative wins 51
episode 1000: cumulative wins 397
episode 1500: cumulative wins 867
episode 2000: cumulative wins 1348
greedy path: [0, 4, 8, 9, 13, 14, 15] reward: 1.0
```

Wins are rare early on (random exploration seldom reaches the goal) and then accelerate as `ε` falls and the table fills in. The final greedy path steps down, down, right, down, right, right and reaches state 15 (the goal), avoiding the holes. States never visited keep all-zero Q values, so their greedy action is arbitrary; that is fine because the agent never gets there.

### Example 3: REINFORCE policy gradient on CartPole

```python
import numpy as np
import gymnasium as gym

env = gym.make("CartPole-v1")             # keep a pole balanced; reward +1 per step survived
rng = np.random.default_rng(0)
W = np.zeros((4, 2))                      # linear policy: 4 observations -> 2 action logits

def policy(obs):                          # softmax over the two actions (push left / right)
    z = obs @ W
    p = np.exp(z - z.max())
    return p / p.sum()

def episode(seed=None):
    obs, _ = env.reset(seed=seed)
    traj, done = [], False
    while not done:
        p = policy(obs)
        a = rng.choice(2, p=p)            # sample an action from the policy (exploration)
        nobs, r, terminated, truncated, _ = env.step(a)
        traj.append((obs, a, r, p))
        obs, done = nobs, terminated or truncated
    return traj

gamma, lr = 0.99, 0.01
for it in range(1, 301):
    traj = episode(seed=1 if it == 1 else None)   # seed once; later resets continue the stream
    G, returns = 0.0, []
    for _, _, r, _ in reversed(traj):             # discounted return from each step onward
        G = r + gamma * G
        returns.append(G)
    returns = np.array(returns[::-1])
    returns = (returns - returns.mean()) / (returns.std() + 1e-8)   # baseline + scaling
    grad = np.zeros_like(W)
    for (obs, a, _, p), g in zip(traj, returns):
        dlog = -p.copy(); dlog[a] += 1            # gradient of log-softmax w.r.t. logits
        grad += np.outer(obs, dlog) * g           # push up actions with above-average return
    W += lr * grad                                # gradient ASCENT on expected return
    if it in (1, 50, 100, 200, 300):
        print(f"iteration {it:3d}  episode length {len(traj)}")

lengths = [len(episode()) for _ in range(20)]
print("mean length over 20 evaluation episodes:", np.mean(lengths))
```

```text
iteration   1  episode length 16
iteration  50  episode length 17
iteration 100  episode length 44
iteration 200  episode length 40
iteration 300  episode length 154
mean length over 20 evaluation episodes: 265.8
```

The pole falls after about 16 steps at first, and after 300 small updates the policy keeps it up for hundreds of steps (the cap in `CartPole-v1` is 500). Individual episode lengths bounce around, which is the high variance of REINFORCE showing. For real projects use Stable-Baselines3's PPO, which is a few lines: `PPO("MlpPolicy", env).learn(50_000)`.

## Pitfalls

- **Reward hacking.** Agents maximise the reward you wrote, not the one you meant: a boat-racing agent circled to collect bonuses instead of finishing. Test the reward on edge cases, add constraints, and inspect behaviour videos.
- **Sparse rewards.** If reward appears only at the very end, random exploration may never find it. Use **reward shaping** carefully, curriculum learning, or intrinsic-curiosity bonuses.
- **Instability and seed sensitivity.** The same code with different seeds can succeed or fail. Run several seeds, report averages with spread, and use proven algorithms such as PPO or SAC with default hyperparameters first.
- **Sample inefficiency.** RL often needs millions of steps. Develop in a fast simulator, and consider imitation learning, offline RL or model-based methods when real interaction is costly.
- **Confusing terminated and truncated.** Bootstrapping from the next state after a time-limit truncation is correct, but after true termination it is not. Pass the right flag (the `not terminated` factor above).
- **Training and evaluating the same way.** Evaluate with the policy's exploitation behaviour (greedy or deterministic) on fresh episodes, not with exploration noise on.
- **Using RL when you do not need it.** If you have labelled examples of good decisions, supervised learning is simpler and more reliable.

> **Note:** RLHF and RL for reasoning models use the same ideas as the examples above, only at huge scale with neural-network policies, so understanding policy gradients, baselines and the exploration trade-off carries over directly. The extra ingredient is a KL penalty that stops the policy from drifting too far from the starting model.

## Revision questions

<details>
<summary>What are the agent, environment, state, action and reward, and how do they interact?</summary>

At each step the agent observes a state, chooses an action by following its policy, and the environment returns a new state and a scalar reward. The agent's goal is to maximise the cumulative (usually discounted) reward over the episode, not just the next reward.

</details>

<details>
<summary>What is the Markov property and why does it matter for an MDP?</summary>

The Markov property says the next state and reward depend only on the current state and action, not on earlier history. It lets the agent make decisions from the current state alone and makes value functions and the Bellman equation well defined. If the observation hides relevant information (such as velocity), you can add history, for example by stacking frames.

</details>

<details>
<summary>Write the Q-learning update and explain each term.</summary>

`Q[s][a] += α · (r + γ · max Q[s'] − Q[s][a])`. `r` is the immediate reward, `γ` discounts future value, `max Q[s']` is the best estimated value at the next state, and the bracket is the TD error between the new target and the old estimate. `α` scales how much the table moves toward the target. It is off-policy because the max assumes greedy behaviour regardless of how the agent actually explored.

</details>

<details>
<summary>Why do we need exploration, and how does epsilon-greedy provide it?</summary>

Without exploration the agent can lock onto an early, mediocre action and never discover better ones. Epsilon-greedy picks a random action with probability ε and the best-known action otherwise, with ε typically decayed so the agent explores early and exploits later.

</details>

<details>
<summary>How do policy gradient methods differ from value-based methods, and what does a baseline do?</summary>

Policy gradient methods represent the policy directly and adjust its parameters to make high-return actions more likely, which suits continuous actions and stochastic policies. Value-based methods learn Q-values and act greedily on them. A baseline (such as the average return or a learned value function) is subtracted from the return to reduce the variance of the gradient estimate without changing its expectation.

</details>

<details>
<summary>How does RLHF use reinforcement learning to train a language model?</summary>

Humans rank model outputs, and a reward model is trained to predict those rankings. The language model is then the policy: it generates responses, the reward model scores them, and an algorithm such as PPO updates the model to raise the score, with a KL penalty keeping it near the supervised starting point to avoid reward exploitation.

</details>

## Related

- [[supervised-learning]] for the labelled-data setting RL is contrasted with
- [[neural-network-basics]] for the networks used as policies and Q-functions
- [[pytorch]] for implementing deep RL
- [[probability]] for expectations and sampling used in the policy gradient
- [[llms-for-data-science]] for language models that RLHF aligns
- [[ai-engineering/ai-fundamentals]] for how modern assistants are trained
- [[recommender-systems]] for bandit-style exploration in recommendations
