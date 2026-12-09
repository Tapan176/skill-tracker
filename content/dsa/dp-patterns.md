---
title: "Dynamic programming patterns"
summary: "The recurring DP families: 0/1, unbounded and bounded knapsack, coin change, LIS in n log n, LCS and edit distance, grid paths, interval DP, state-machine DP, tree DP and bitmask DP, each with state, transition and code."
parent: dynamic-programming
order: 10
level: advanced
tags: [dsa, dynamic-programming, interviews, patterns]
updated: 2026-12-09
sources:
  - https://en.wikipedia.org/wiki/Knapsack_problem
  - https://en.wikipedia.org/wiki/Longest_increasing_subsequence
  - https://en.wikipedia.org/wiki/Levenshtein_distance
  - https://en.wikipedia.org/wiki/Held%E2%80%93Karp_algorithm
  - https://cp-algorithms.com/dynamic_programming/intro-to-dp.html
---

## TL;DR

Most interview DP problems are one of about ten shapes. Learn each shape's **state**, **transition** and **loop order** and a new problem becomes "which family is this?". The families: knapsack (0/1, unbounded, bounded), coin change, subsequence on one sequence (LIS), on two (LCS, edit distance), grid paths, interval DP, state-machine DP, tree DP and bitmask DP.

## Explained simply

### The problem, before any jargon

Many interview questions sound different on the surface: pack a bag, count ways to make change, compare two words, find a path in a grid, decide when to buy a stock. Solved by brute force, they all try every combination of choices, and the number of combinations explodes (for 30 items, over a billion subsets). **Dynamic programming** (DP) fixes this by noticing that the same smaller question gets asked again and again, answering each one once, and storing the answer in a table.

The hard part is deciding *what* each table cell means. Most DP problems belong to about a dozen families, each with a standard answer. Recognise the family and most of the work is done.

### The picture to keep in your head

Think of each family as a board game with fixed rules. To play any of them you need four things:

- The **state**: what a square on the board records. For example "the best value I can carry with capacity c". It is a small set of numbers that fully describes a subproblem.
- The **transition** (or **recurrence**): the rule for filling a square from squares already filled. For example "either skip this item or take it".
- The **base case**: squares you know without thinking, like "capacity 0 holds value 0".
- The **loop order**: which squares to fill first, so everything a square needs is ready when you reach it.

The families in one line each:

- **Knapsack**: a packing game. For each object decide in or out, under a weight budget.
- **Coin change**: the same game, but every coin can be used as many times as you like.
- **LCS and edit distance**: alignment games on two strings. Walk two fingers along them and at each step match, skip one, or skip the other.
- **LIS** (longest increasing subsequence): a stacking game on one sequence.
- **Grid paths**: each cell is reached from above or from the left.
- **Interval DP**: "split this range somewhere and combine the halves".
- **State machine**: "what mode am I in today" (holding a stock, just sold, resting).
- **Bitmask DP**: "which of my few items have I used", stored as a row of on/off switches in one integer.

### Step by step: 0/1 knapsack by hand

Four items, each usable at most once. Capacity W = 7.

| Item | Weight | Value |
| --- | --- | --- |
| A | 1 | 1 |
| B | 3 | 4 |
| C | 4 | 5 |
| D | 5 | 7 |

State: `dp[c]` = best value achievable with capacity c using the items processed so far. Start with all zeros. For each item, for each capacity c from 7 **down** to the item's weight: `dp[c] = max(dp[c], dp[c - weight] + value)` (skip it, or take it on top of the best for the leftover capacity).

| After item | c=0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| start | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| A (1, 1) | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| B (3, 4) | 0 | 1 | 1 | 4 | 5 | 5 | 5 | 5 |
| C (4, 5) | 0 | 1 | 1 | 4 | 5 | 6 | 6 | 9 |
| D (5, 7) | 0 | 1 | 1 | 4 | 5 | 7 | 8 | 9 |

Read one cell to check: after item C, `dp[7] = max(5, dp[3] + 5) = max(5, 4 + 5) = 9`, which is B plus C (weights 3 + 4 = 7, values 4 + 5 = 9). The answer is `dp[7] = 9`. With 100 items, this table is still small while the number of subsets is astronomical.

**Why downwards?** When updating `dp[c]` you read `dp[c - weight]`. Going down, that smaller cell still holds the value from *before* this item, so the item is counted at most once. If you loop **up** instead, the smaller cell may already include this item, so it gets used again. Try it with item A alone: going up, `dp[1] = 1`, then `dp[2] = dp[1] + 1 = 2`, meaning A was packed twice. That upward loop is exactly the **unbounded knapsack**, where reuse is allowed. One loop direction is the whole difference between two families.

### Step by step: counting coin combinations

Coins 1, 2 and 5; how many ways to make 5, ignoring order? State `dp[x]` = number of ways to make amount x. Base: `dp[0] = 1` (one way to make nothing: use no coins). For each coin, for x from the coin's value **up** to 5: `dp[x] += dp[x - coin]`.

| After coin | x=0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| start | 1 | 0 | 0 | 0 | 0 | 0 |
| 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| 2 | 1 | 1 | 2 | 2 | 3 | 3 |
| 5 | 1 | 1 | 2 | 2 | 3 | 4 |

Answer 4: {5}, {2,2,1}, {2,1,1,1}, {1,1,1,1,1}. Because coins are in the outer loop, each combination is built in one fixed coin order and counted once. Swap the loops (amounts outside, coins inside) and you count ordered sequences instead: 1+2+2 and 2+1+2 become different, and the answer for 5 becomes 9. Interviewers love this question.

### How to find the state when you are stuck

Write the brute-force recursive function first. Look at its parameters: those that change between calls are your state, and those that never change are not. For knapsack that is (which item, remaining capacity). For two strings it is (position in the first, position in the second). For a range problem it is (left end, right end), and you fill short ranges before long ones because a long range is built from shorter pieces.

### Cost in one sentence

The running time is roughly "number of states times work per state". Knapsack is items times capacity, two-string problems are length times length, interval DP is usually n^3, and bitmask DP is about 2^n times n^2, so it only works for roughly 20 items or fewer.

### How to spot the family

- "Choose items under a budget, each at most once": 0/1 knapsack, loop capacity downwards.
- "Unlimited copies" or "make change": unbounded knapsack or coin change, loop upwards.
- "Two strings, compare or transform": LCS or edit distance, a 2D table of prefixes.
- "Longest increasing" or "chain of pairs": LIS, which also has a faster binary-search version.
- "Merge, burst or cut a range": interval DP, loop by range length.
- "Buy and sell with cooldown or fee": a state machine with one variable per mode.
- "n is at most about 20 and order of visiting matters": bitmask DP.

## Core idea

Read [[dynamic-programming]] first for the recipe (state, transition, base case, order, optimise). This topic is the catalogue. For every pattern ask: what is the state, what is the choice at each state, in what order must I loop, and can I roll the table?

```mermaid
flowchart TD
  P["New DP problem"] --> A{"Pick items under a budget?"}
  A -->|yes| K["Knapsack family"]
  A -->|no| B{"One or two sequences?"}
  B -->|two| S2["LCS or edit distance"]
  B -->|one| S1{"Order matters between elements?"}
  S1 -->|"increasing chain"| L["LIS"]
  S1 -->|"split ranges"| I["Interval DP"]
  B -->|"grid or tree or small set"| G["Grid, tree or bitmask DP"]
```

### 1. 0/1 knapsack

**Problem**: n items with weight `w[i]` and value `v[i]`; capacity W; each item used at most once; maximise value.

- State: `dp[i][c]` = best value using the first i items with capacity c.
- Transition: `dp[i][c] = max(dp[i-1][c], dp[i-1][c - w[i]] + v[i])` (skip or take).
- 1D rolling: `dp[c]`, and iterate **c downwards** from W to `w[i]`, so each item is used once.
- Time O(nW), space O(W). This is **pseudo-polynomial**: W is a number's value, not its input length.

Same family (**subset-sum** style): can a subset sum to target T? (`dp[c]` boolean), partition equal subset sum (T = total / 2), target sum with signs, last stone weight II, count subsets with a sum (`dp[c] += dp[c - x]`).

### 2. Unbounded knapsack

Each item can be used any number of times. Same recurrence but the 1D loop iterates **c upwards**, so an item may be reused within the same pass: `dp[c] = max(dp[c], dp[c - w] + v)`. Used for rod cutting, integer break, perfect squares.

### 3. Bounded knapsack

Item i has count `k[i]`. Simplest: expand into k copies and run 0/1 (O(W sum k)). Faster: **binary splitting**, turning count k into items of multiples 1, 2, 4, ..., remainder, so only O(log k) items per type.

### 4. Coin change (two flavours)

- **Minimum coins** (optimisation, unbounded): `dp[x] = min(dp[x - c] + 1)` over coins c; `dp[0] = 0`, others infinity.
- **Number of ways** (counting): to count **combinations** (order ignored) loop coins in the outer loop and amounts inner: `dp[x] += dp[x - c]`. To count **permutations** (order matters, as in climbing stairs with steps) swap the loops: amounts outer, coins inner. This loop-order difference is a favourite interview probe.

### 5. Longest increasing subsequence (LIS)

A **subsequence** keeps order but may skip elements (unlike a **substring**, which is contiguous).

- O(n^2): `dp[i]` = length of the LIS ending at i; `dp[i] = 1 + max(dp[j])` for `j < i` with `a[j] < a[i]`.
- O(n log n): keep an array `tails` where `tails[k]` is the smallest possible tail of an increasing subsequence of length k+1. For each x, binary search the first tail >= x (for strictly increasing) and replace it, or append if none. The array is sorted, so binary search works. `len(tails)` is the answer, but `tails` itself is not necessarily a valid subsequence.
- Variants: non-decreasing (use `bisect_right`), longest chain of pairs/envelopes (sort by first key, LIS on the second, with ties sorted descending), number of LIS (track counts), longest bitonic subsequence (LIS from left plus LIS from right).

### 6. Longest common subsequence (LCS)

- State: `dp[i][j]` = LCS length of `a[:i]` and `b[:j]`.
- Transition: if `a[i-1] == b[j-1]` then `dp[i-1][j-1] + 1`, else `max(dp[i-1][j], dp[i][j-1])`.
- O(nm) time, O(min(n,m)) space with two rows. Related: longest common substring (reset to 0 on mismatch, track the max), shortest common supersequence (n + m - LCS), longest palindromic subsequence (LCS of a string and its reverse), minimum deletions to make strings equal.

### 7. Edit distance (Levenshtein)

Minimum number of insert, delete or replace operations to turn string a into b.

- State: `dp[i][j]` = distance between `a[:i]` and `b[:j]`. Base: `dp[i][0] = i`, `dp[0][j] = j`.
- Transition: if characters equal, `dp[i-1][j-1]`; else `1 + min(dp[i-1][j] (delete), dp[i][j-1] (insert), dp[i-1][j-1] (replace))`.
- Variants: Damerau-Levenshtein adds adjacent transposition; weighted costs; "one edit distance" can be solved in O(n) without DP.

### 8. Grid paths

State `dp[r][c]` over a grid, transitions from up and left.

- Unique paths: `dp[r][c] = dp[r-1][c] + dp[r][c-1]`.
- With obstacles: set obstacle cells to 0.
- Minimum path sum: `grid[r][c] + min(up, left)`.
- Maximal square: `dp[r][c] = 1 + min(up, left, diag)` where cell is 1.
- Dungeon game: fill from the **bottom-right** backwards, because the requirement (minimum health) depends on the future.
- Cherry pickup: two walkers moving simultaneously, state `(step, r1, r2)`.

### 9. Interval DP

State is a range `dp[l][r]`; the transition splits the range at k: `dp[l][r] = best over k of dp[l][k] + dp[k+1][r] + cost(l, k, r)`. Loop by increasing **length** so the smaller ranges exist. O(n^3) typically.

Examples: matrix chain multiplication, burst balloons (choose the **last** balloon to burst in the range, not the first, so subproblems are independent), palindrome partitioning, minimum cost to merge stones, strange printer, longest palindromic substring (expand or `dp[l][r] = a[l]==a[r] and dp[l+1][r-1]`).

### 10. State-machine DP (stock problems)

Model the process as states with transitions per day. "Best time to buy and sell stock with cooldown": states `hold`, `sold`, `rest`:

- `hold = max(hold, rest - price)`
- `sold = hold + price`
- `rest = max(rest, sold)` (using the previous day's values)

The same idea handles at most k transactions (`dp[k][hold/free]`), transaction fee, and any "mode" flag. It is the general fix when the state needs "what mode am I in".

### 11. Tree DP

Compute per node from its children, usually via DFS returning a tuple. House Robber III returns `(rob, skip)` for each subtree. Binary tree maximum path sum, diameter, and tree rerooting problems also fit.

### 12. Bitmask DP (intro)

When n is small (about 20 or less) and you must track **which subset of items has been used**, encode the subset as an integer **bitmask** where bit i means "item i used". State: `dp[mask][last]`. Transition: add an unused item. Complexity O(2^n n) states times n transitions = O(2^n n^2).

The classic is the **travelling salesman problem (Held-Karp)**: `dp[mask][i]` = shortest path visiting exactly the cities in `mask` and ending at i. Other uses: assign tasks to workers, partition into k equal-sum subsets, smallest sufficient team. See [[bit-manipulation]] for mask operations.

### Pattern summary

| Pattern | State | Transition | Loop direction | Time |
| --- | --- | --- | --- | --- |
| 0/1 knapsack | item, capacity | skip or take | capacity down (1D) | O(nW) |
| Unbounded knapsack | capacity | take any item | capacity up | O(nW) |
| Coin change min | amount | min over coins | amount up | O(nA) |
| Coin ways | amount | add over coins | coins outer = combos | O(nA) |
| LIS | end index or tail length | extend or binary search | left to right | O(n log n) |
| LCS | (i, j) prefixes | match or max of two | i, j ascending | O(nm) |
| Edit distance | (i, j) prefixes | min of 3 ops | i, j ascending | O(nm) |
| Grid | (r, c) | from up and left | row-major | O(RC) |
| Interval | (l, r) | split at k | length ascending | O(n^3) |
| State machine | day, mode | per-mode update | day ascending | O(n k) |
| Tree | node | combine children | post-order | O(n) |
| Bitmask | (mask, last) | add unused item | mask ascending | O(2^n n^2) |

## Example

### 0/1 knapsack and coin change (ways)

```python
def knapsack_01(weights, values, W):
    dp = [0] * (W + 1)
    for w, v in zip(weights, values):
        for c in range(W, w - 1, -1):          # downwards: each item once
            dp[c] = max(dp[c], dp[c - w] + v)
    return dp[W]                               # O(nW) time, O(W) space

def coin_ways(coins, amount):                  # combinations
    dp = [1] + [0] * amount
    for c in coins:                            # coins outer = order ignored
        for x in range(c, amount + 1):         # upwards: unlimited use
            dp[x] += dp[x - c]
    return dp[amount]                          # O(n * amount)

print(knapsack_01([1, 3, 4, 5], [1, 4, 5, 7], 7))  # 9 (items 3 and 4)
print(coin_ways([1, 2, 5], 5))                      # 4
```

```ts
function knapsack01(weights: number[], values: number[], W: number): number {
  const dp = new Array<number>(W + 1).fill(0);
  for (let i = 0; i < weights.length; i++) {
    for (let c = W; c >= weights[i]; c--) {
      dp[c] = Math.max(dp[c], dp[c - weights[i]] + values[i]);
    }
  }
  return dp[W]; // O(nW) time, O(W) space
}

function coinWays(coins: number[], amount: number): number {
  const dp = new Array<number>(amount + 1).fill(0);
  dp[0] = 1;
  for (const c of coins)
    for (let x = c; x <= amount; x++) dp[x] += dp[x - c];
  return dp[amount];
}
```

### LIS in O(n log n)

```python
from bisect import bisect_left

def lis(nums):
    tails = []                                  # tails[k]: smallest tail of length k+1
    for x in nums:
        i = bisect_left(tails, x)               # first tail >= x (strict increase)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)                           # O(n log n) time, O(n) space

print(lis([10, 9, 2, 5, 3, 7, 101, 18]))        # 4
```

```ts
function lis(nums: number[]): number {
  const tails: number[] = [];
  for (const x of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {                           // lower bound
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1; else hi = mid;
    }
    tails[lo] = x;                              // append when lo == length
  }
  return tails.length;
}
```

### Edit distance and LCS (two-row version)

```python
def edit_distance(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))              # dp[0][j] = j
    for i in range(1, len(a) + 1):
        cur = [i] + [0] * len(b)                # dp[i][0] = i
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                cur[j] = prev[j - 1]
            else:
                cur[j] = 1 + min(prev[j], cur[j - 1], prev[j - 1])
        prev = cur
    return prev[-1]                             # O(nm) time, O(m) space

def lcs(a: str, b: str) -> int:
    prev = [0] * (len(b) + 1)
    for ca in a:
        cur = [0]
        for j, cb in enumerate(b, 1):
            cur.append(prev[j - 1] + 1 if ca == cb else max(prev[j], cur[j - 1]))
        prev = cur
    return prev[-1]

print(edit_distance("horse", "ros"))            # 3
print(lcs("abcde", "ace"))                      # 3
```

```ts
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1]
        ? prev[j - 1]
        : 1 + Math.min(prev[j], cur[j - 1], prev[j - 1]);
    }
    prev = cur;
  }
  return prev[b.length]; // O(nm) time, O(m) space
}
```

### Bitmask DP: Held-Karp travelling salesman

```python
def tsp(dist):                                  # dist[i][j], start and end at city 0
    n = len(dist)
    INF = float("inf")
    dp = [[INF] * n for _ in range(1 << n)]
    dp[1][0] = 0                                # only city 0 visited, standing at 0
    for mask in range(1 << n):
        for last in range(n):
            if dp[mask][last] == INF:
                continue
            for nxt in range(n):
                if mask & (1 << nxt):           # already visited
                    continue
                nm = mask | (1 << nxt)
                dp[nm][nxt] = min(dp[nm][nxt], dp[mask][last] + dist[last][nxt])
    full = (1 << n) - 1
    return min(dp[full][i] + dist[i][0] for i in range(n))   # O(2^n n^2)
```

Complexity O(2^n n^2) time and O(2^n n) space, fine up to n of about 20. Brute force would be O(n!).

## Pitfalls

- **Wrong 1D loop direction.** 0/1 knapsack must go downwards, unbounded must go upwards. Reversing silently turns one into the other.
- **Combinations versus permutations in coin change.** Coins outer counts combinations; amount outer counts ordered sequences. State which one the problem wants.
- **Treating the LIS `tails` array as the subsequence.** It has the right length but not necessarily real elements in order. Store parent indices if you must print the sequence.
- **Strict versus non-strict LIS.** `bisect_left` gives strictly increasing, `bisect_right` gives non-decreasing. Duplicates are the classic bug.
- **Interval DP on the wrong split.** Burst balloons works by choosing the last element in the range; choosing the first makes subproblems depend on each other.
- **Pseudo-polynomial blindness.** O(nW) is exponential in the number of bits of W. For W near 10^9 the table is impossible; look for meet-in-the-middle or another approach.
- **32-bit masks in JavaScript.** Bitwise operators in TypeScript work on 32-bit signed integers, so masks beyond bit 30 break. Keep n at most 30 or use `BigInt`. Always parenthesise `(mask & (1 << i))` for readability.
- **Stack depth on memoised grids.** A 1000 x 1000 grid memo recursion can overflow; go bottom-up.

> **Note:** If you cannot decide the state, write the brute-force recursion and look at its parameters. The parameters that change between calls are your state; any that never change are not. Then ask which parameters can be dropped because they are derivable from the others.

## Revision questions

<details>
<summary>Why does 0/1 knapsack iterate capacity downwards in the 1D version but unbounded knapsack iterates upwards?</summary>

Going downwards means `dp[c - w]` still holds the value from the previous item (before this item was considered), so each item is counted at most once. Going upwards means `dp[c - w]` may already include the current item, which allows reuse, which is exactly unbounded knapsack.

</details>

<details>
<summary>Explain the O(n log n) longest increasing subsequence algorithm. Why does it work?</summary>

Maintain `tails[k]`, the smallest tail value of any increasing subsequence of length k+1. This array is always sorted, so for each new number you binary search the first tail that is not smaller than it and overwrite it (or append if the number exceeds all). A smaller tail is strictly better for future extension, so the greedy replacement is safe. The array length is the LIS length, though the array contents are not necessarily a real subsequence.

</details>

<details>
<summary>How do you count coin change combinations versus permutations?</summary>

For combinations, loop over coins in the outer loop and amounts in the inner loop, adding `dp[x - c]`; each coin type is processed once so order cannot vary. For permutations, loop amounts outermost and coins inside, so every ordering of coins that reaches the amount is counted.

</details>

<details>
<summary>Define the edit distance recurrence and say how you would reconstruct the operations.</summary>

`dp[i][j]` is the distance between the first i characters of a and the first j of b. If the last characters match it equals `dp[i-1][j-1]`; otherwise 1 plus the minimum of delete (`dp[i-1][j]`), insert (`dp[i][j-1]`) and replace (`dp[i-1][j-1]`). To reconstruct, keep the full table and walk back from `dp[n][m]`, at each cell checking which neighbour produced the value. Two-row space optimisation prevents this unless you use Hirschberg.

</details>

<details>
<summary>When is bitmask DP appropriate and what is its complexity?</summary>

When the item count is small (about 20 or fewer) and the future depends on which subset has been used, such as TSP, task assignment, or partitioning into equal-sum groups. The state is (mask, extra info), giving O(2^n) states times n transitions, for example O(2^n n^2) for Held-Karp. It beats O(n!) brute force but is still exponential.

</details>

<details>
<summary>Why does burst balloons use the last balloon to burst rather than the first in an interval?</summary>

If you pick the first balloon, its neighbours change and the left and right sub-ranges are no longer independent. If you pick the last balloon k in range (l, r), its neighbours at that time are the fixed boundaries l and r, and the two sub-ranges are independent subproblems, so `dp[l][r] = max(dp[l][k] + dp[k][r] + a[l]*a[k]*a[r])`.

</details>

## Related

- [[dynamic-programming]] for the core recipe and memoisation versus tabulation
- [[recursion-and-backtracking]] for the brute forces behind these recurrences
- [[bit-manipulation]] for the mask operations used in bitmask DP
- [[greedy-algorithms]] for problems that look like DP but have a safe greedy choice
- [[string-algorithms]] for matching problems beyond LCS and edit distance
- [[binary-search]] for the binary search inside LIS
- [[dsa-interview-patterns]] for where DP sits on the pattern map
