---
title: "Dynamic programming fundamentals"
summary: "How to recognise overlapping subproblems and optimal substructure, and turn a brute-force recursion into memoisation or tabulation: state design, transitions, base cases and space optimisation, with fibonacci, climbing stairs and house robber."
parent: null
order: 150
level: intermediate
tags: [dsa, dynamic-programming, recursion, interviews]
updated: 2026-12-08
sources:
  - https://en.wikipedia.org/wiki/Dynamic_programming
  - https://docs.python.org/3/library/functools.html#functools.cache
  - https://web.stanford.edu/class/archive/cs/cs161/cs161.1138/lectures/13/Small13.pdf
  - https://leetcode.com/explore/learn/card/dynamic-programming/
---

## TL;DR

**Dynamic programming (DP)** is recursion plus remembering. If a problem breaks into smaller subproblems, the same subproblems appear again and again, and the best answer to the whole is built from best answers to the parts, you solve each subproblem once, store the result, and reuse it. This turns exponential brute force into polynomial time. The hard part is not the code; it is choosing the **state** (what defines a subproblem) and the **transition** (how states combine).

## Core idea

### When DP applies

Two properties must both hold:

- **Overlapping subproblems**: the recursion solves the same input many times. Naive `fib(n) = fib(n-1) + fib(n-2)` recomputes `fib(2)` an exponential number of times. If subproblems never repeat (merge sort), you have plain divide and conquer, and caching does nothing.
- **Optimal substructure**: an optimal answer to the whole problem contains optimal answers to subproblems. The shortest path from A to C through B uses the shortest A to B. Counterexample: the longest simple path in a graph does not have this property, because the best sub-path may reuse nodes the rest needs.

Typical signals in a problem statement: "count the number of ways", "minimum / maximum cost", "is it possible to reach / partition", "longest / shortest subsequence", and small-ish constraints (n up to a few thousand) where brute force is exponential.

### The five-step recipe

1. **Define the state**: the minimum information that identifies a subproblem. Write it as a sentence: "`dp[i]` is the maximum money robbing houses `0..i`".
2. **Write the transition (recurrence)**: how `dp[state]` comes from smaller states.
3. **Set base cases**: the smallest states answerable directly.
4. **Choose an evaluation order**: top-down (memoisation) or bottom-up (tabulation).
5. **Optimise**: drop dimensions you no longer need (space optimisation), or change the state to shrink it.

### Top-down memoisation

**Memoisation** keeps the recursive code and adds a cache keyed by the state. You write the brute force first, which is the easiest way to get the recurrence right, then add `@cache`.

- Pros: natural to write; computes only the states actually reachable; easy to add pruning.
- Cons: recursion depth can hit limits (Python's default recursion limit is 1000; Node.js stacks overflow around 10,000 frames, depending on frame size); function-call overhead; harder to optimise space.

### Bottom-up tabulation

**Tabulation** fills a table from the base cases upward in an order where every dependency is already computed. It uses loops, so there is no recursion depth issue, and you can usually see which earlier rows you still need.

- Pros: no stack overflow; lower constant factor; easy space optimisation (keep only the last row or two).
- Cons: you must get the iteration order right; you compute states you may not need.

| Aspect | Memoisation (top-down) | Tabulation (bottom-up) |
| --- | --- | --- |
| Style | Recursion + cache | Loops + table |
| States computed | Only reachable ones | All in the table |
| Stack depth | O(depth), risk of overflow | None |
| Space optimisation | Hard | Easy (rolling array) |
| Best for | Sparse or irregular states, first draft | Dense states, final version |

### Complexity rule of thumb

Time = (number of states) x (work per transition). Space = number of states stored (before optimisation). For `dp[i][j]` with n and m ranges and O(1) transitions, that is O(n m).

### How the call tree collapses

```mermaid
flowchart TD
  F5["fib(5)"] --> F4["fib(4)"]
  F5 --> F3a["fib(3)"]
  F4 --> F3b["fib(3)"]
  F4 --> F2a["fib(2)"]
  F3a --> F2b["fib(2)"]
  F3a --> F1a["fib(1)"]
  F3b --> F2c["fib(2)"]
  F3b --> F1b["fib(1)"]
```

`fib(3)` and `fib(2)` appear repeatedly. With memoisation each distinct `fib(k)` is computed once, so the tree becomes a chain of n nodes: O(2^n) becomes O(n).

### Designing the state: a mini checklist

- Ask "what do I need to know to finish the job from here, regardless of how I got here?" Everything else is noise. That set of facts is the state.
- Prefix style: `dp[i]` = answer for the first i elements. Suffix style: `dp[i]` = answer for elements i..end. Both are valid; pick the one that makes the transition simplest.
- Add dimensions only when needed: a remaining budget, the last choice made, a flag such as "currently holding stock".
- Make sure the state is **complete** (enough to determine the future) and **minimal** (no redundant variables, which multiply the state count).

## Explained simply

Imagine climbing a staircase and being asked "how many ways to reach step 10?" You could list every path, which gets huge. But you reach step 10 only from step 9 or step 8. So ways(10) = ways(9) + ways(8). Those two numbers are themselves sums of earlier ones. If you write each answer on a sticky note the first time you work it out, you never recompute: when you need ways(7) again, you read the note. That is memoisation. If instead you start from the bottom and write notes for step 1, then 2, then 3, in order, that is tabulation. Space optimisation notices you only ever look at the last two sticky notes and throws the rest away.

## Example

### Fibonacci: all four versions

```python
from functools import cache

# 1. Brute force: O(2^n) time, O(n) stack
def fib_slow(n: int) -> int:
    return n if n < 2 else fib_slow(n - 1) + fib_slow(n - 2)

# 2. Memoisation: O(n) time, O(n) space
@cache                      # functools.cache, Python 3.9+
def fib_memo(n: int) -> int:
    return n if n < 2 else fib_memo(n - 1) + fib_memo(n - 2)

# 3. Tabulation: O(n) time, O(n) space
def fib_tab(n: int) -> int:
    if n < 2:
        return n
    dp = [0] * (n + 1)
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]

# 4. Space optimised: O(n) time, O(1) space
def fib_opt(n: int) -> int:
    a, b = 0, 1             # fib(0), fib(1)
    for _ in range(n):
        a, b = b, a + b
    return a

print(fib_opt(10))          # 55
```

```ts
// Memoisation in TypeScript with a Map
function fibMemo(n: number, memo = new Map<number, number>()): number {
  if (n < 2) return n;
  const hit = memo.get(n);
  if (hit !== undefined) return hit;
  const val = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
  memo.set(n, val);
  return val;
}

// Space optimised
function fibOpt(n: number): number {
  let a = 0, b = 1;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}
console.log(fibOpt(10)); // 55
```

Complexity: brute force O(2^n); memo and table O(n) time; optimised O(1) space. Note that JavaScript numbers lose integer precision above 2^53 (fib(79) onward); use `BigInt` for large n.

### Climbing stairs (count ways)

State: `dp[i]` = number of distinct ways to reach step i using moves of 1 or 2. Transition: `dp[i] = dp[i-1] + dp[i-2]`. Base: `dp[0] = 1`, `dp[1] = 1`. This is fibonacci in disguise. If moves were any of a set S, the transition becomes `dp[i] = sum(dp[i - s] for s in S if i - s >= 0)`.

```python
def climb_stairs(n: int) -> int:
    prev, cur = 1, 1                    # dp[0], dp[1]
    for _ in range(2, n + 1):
        prev, cur = cur, prev + cur
    return cur                          # O(n) time, O(1) space

print(climb_stairs(5))                  # 8
```

```ts
function climbStairs(n: number): number {
  let prev = 1, cur = 1;
  for (let i = 2; i <= n; i++) [prev, cur] = [cur, prev + cur];
  return cur; // O(n) time, O(1) space
}
```

### House robber (maximise, with a constraint)

You cannot rob two adjacent houses. State: `dp[i]` = best total using houses `0..i`. At house i you choose: skip it (`dp[i-1]`) or rob it (`dp[i-2] + nums[i]`). Transition: `dp[i] = max(dp[i-1], dp[i-2] + nums[i])`.

```python
def rob(nums: list[int]) -> int:
    skip, take = 0, 0                    # best up to i-2, best up to i-1
    for x in nums:
        skip, take = take, max(take, skip + x)
    return take                          # O(n) time, O(1) space

print(rob([2, 7, 9, 3, 1]))              # 12  (2 + 9 + 1)
```

```ts
function rob(nums: number[]): number {
  let skip = 0, take = 0;
  for (const x of nums) [skip, take] = [take, Math.max(take, skip + x)];
  return take; // O(n) time, O(1) space
}
```

Variant: houses in a circle. Run the line version twice (without the first house, then without the last) and take the max. Variant: tree of houses becomes a DP on a tree returning a pair (rob root, skip root).

### A reusable decision flow

```mermaid
flowchart TD
  A["Brute force recursion exists?"] -->|no| B["Think greedy or other pattern"]
  A -->|yes| C["Same arguments repeat?"]
  C -->|no| D["Plain divide and conquer"]
  C -->|yes| E["Write state and transition"]
  E --> F["Add memo cache"]
  F --> G["Convert to loops if depth is large"]
  G --> H["Roll the table to save space"]
```

### Reconstructing the answer, not just the value

DP usually returns a number. To recover the actual choices (which houses were robbed), store a parent pointer or re-walk the table backwards: at each state, check which transition produced the stored value. Interviewers like asking this as a follow-up.

## Pitfalls

- **Forgetting that the state must be complete.** If the answer depends on something not in your state (e.g. whether the previous house was robbed), the DP is silently wrong. Add the missing variable.
- **Mutable arguments in a cached function.** `@cache` needs hashable arguments; pass tuples or indices, not lists. Never cache on a huge mutable structure.
- **Off-by-one in base cases and table size.** Decide whether `dp[i]` means "first i items" (size n+1, `dp[0]` is empty) or "item i" (size n). Mixing them is the top bug.
- **Wrong iteration order in tabulation.** Every dependency must be computed before use. For `dp[i][j]` depending on `dp[i-1][j-1]`, iterate i ascending. Space-optimised 1D knapsack must iterate the capacity in the correct direction.
- **Recursion depth.** Python's default limit is 1000 frames; a top-down DP over n = 10^5 will crash. Switch to bottom-up, or raise the limit and accept the risk.
- **Using DP when greedy works (or vice versa).** If a locally best choice is provably safe, greedy is simpler and faster. If you cannot prove it, test with a counterexample (coin change with coins 1, 3, 4 and target 6 breaks greedy).
- **Counting vs optimising.** "Number of ways" uses `+`, "minimum/maximum" uses `min`/`max`. Mixing them up, or counting permutations when the problem asks for combinations, gives wrong totals.

> **Note:** Interviewers care more about your path than the final code: say the state in one sentence, write the recurrence, give base cases, state complexity (states x transition cost), then optimise space. A correct memoised solution that you explain well beats a half-finished table.

## Revision questions

<details>
<summary>What two properties must a problem have for dynamic programming to apply, and what happens if one is missing?</summary>

It needs overlapping subproblems and optimal substructure. Without overlap, caching gives no speedup and you have ordinary divide and conquer (merge sort). Without optimal substructure, the best whole answer is not built from best partial answers, so the recurrence is invalid (longest simple path).

</details>

<details>
<summary>Compare memoisation and tabulation. When would you choose each?</summary>

Memoisation is recursion with a cache: quick to write from a brute force, computes only reachable states, but pays call overhead and can overflow the stack. Tabulation is iterative: no depth issue, faster constants, easy rolling-array space optimisation, but you must order the loops correctly and fill unneeded states. Start top-down to get the recurrence, convert to bottom-up if depth or space matters.

</details>

<details>
<summary>How do you compute the time complexity of a DP solution?</summary>

Multiply the number of distinct states by the cost of one transition. For house robber that is n states times O(1). For longest common subsequence it is n x m states times O(1). Space is the number of stored states, reducible if only the previous row or few values are needed.

</details>

<details>
<summary>Solve house robber and explain the recurrence.</summary>

`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`: either skip house i and keep the best through i-1, or rob it and add the best through i-2. Only the last two values are needed, so keep two variables for O(n) time and O(1) space.

</details>

<details>
<summary>How would you reduce the space of a DP table, and when is that not possible?</summary>

If `dp[i]` depends only on a constant number of previous rows or cells, keep just those (rolling array). It fails when you need to reconstruct the solution path from the full table, or when transitions reach far back (for example arbitrary earlier indices), although you can still trade time for space with divide and conquer techniques such as Hirschberg's algorithm for LCS.

</details>

<details>
<summary>Why does greedy fail on coin change with coins {1, 3, 4} and target 6, and what fixes it?</summary>

Greedy picks 4 then 1 then 1 (three coins), but the optimum is 3 + 3 (two coins). The locally best choice is not safe. DP defines `dp[x]` as the fewest coins for amount x and takes the minimum over all coins, which explores every option.

</details>

## Related

- [[dp-patterns]] for knapsack, LIS, LCS, grids, intervals and bitmask DP
- [[recursion-and-backtracking]] for the brute force that DP optimises
- [[big-o-complexity]] for analysing states times transitions
- [[greedy-algorithms]] for when a local choice is enough
- [[problem-solving-approach]] for how to move from brute force to optimal
- [[dsa-interview-patterns]] for spotting DP among other patterns
