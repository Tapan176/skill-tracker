---
title: "Greedy algorithms"
summary: "Making the locally best choice at each step: greedy-choice property, exchange argument, interval scheduling, jump game, gas station, task scheduling, Huffman, fractional knapsack, and how to tell when greedy fails and dynamic programming is needed."
parent: null
order: 140
level: intermediate
tags: [dsa, greedy, exchange-argument]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://www.cs.princeton.edu/~wayne/kleinberg-tardos/
  - https://leetcode.com/problems/jump-game/
  - https://leetcode.com/problems/gas-station/
  - https://leetcode.com/problems/task-scheduler/
---

## TL;DR

A **greedy algorithm** builds a solution step by step, always taking the choice that looks best right now, and never revisits it. It is fast (usually O(n log n) from a sort, or O(n)) and simple, but only correct when the problem has the **greedy-choice property** and **optimal substructure**. You justify it with an **exchange argument**. When you cannot, or when a small counterexample exists, use [[dynamic-programming]] or search instead.

## Explained simply

### The problem, before any jargon

Many problems ask for the best answer among a huge number of possibilities: the most meetings that fit in one room, the fewest coins that make a sum, the fewest jumps to reach the end of an array. Trying every combination is correct but far too slow: with 30 meetings there are over a billion subsets.

Often there is a shortcut. You look at the options, take the one that looks best right now by some simple rule, and never reconsider it. That is a **greedy algorithm**. It usually costs one sort plus one pass, so O(n log n) or O(n). The catch is that the "obvious" rule is sometimes wrong, and a wrong greedy algorithm still returns a reasonable-looking answer. So the real skill is knowing when the shortcut is safe.

### The picture to keep in your head

Picture a cashier giving change who is not allowed to take a coin back once it is on the counter.

- The cashier's rule, "always hand over the largest coin that still fits", is the **greedy choice**: a fixed rule applied at each step.
- Putting the coin down for good is **committing**: no backtracking, no trying alternatives later.
- After handing over one coin, what is left is the same kind of problem, just smaller (give change for a smaller amount). When the best answer for the whole is "my choice plus the best answer for what is left", the problem has **optimal substructure**.
- The rule is only safe if some best possible answer starts with the cashier's choice. That is the **greedy-choice property**. With coins {1, 5, 10, 25}, it holds. With coins {1, 3, 4} and a target of 6, it does not: the cashier hands over 4, then 1, then 1 (3 coins), but 3 + 3 uses only 2. One small example where the rule loses is a **counterexample**, and it is enough to prove the rule wrong.
- To argue the rule is right, you use an **exchange argument**: take any best answer; if it does not start with the greedy choice, swap the greedy choice in and show nothing gets worse. Repeat until the best answer is the greedy one.

Where the analogy breaks: in most greedy problems the hard part is not following the rule but finding it. The rule often comes from sorting the input by the right key (earliest end, best ratio), and picking the wrong key gives a wrong algorithm.

### Step by step: fitting the most meetings into one room

Eight meeting requests, each as (start, end). A meeting can start exactly when the previous one ends.

A (1, 4), B (3, 5), C (0, 6), D (5, 7), E (3, 9), F (5, 9), G (6, 10), H (8, 11)

The rule: sort by **earliest end time**, then take each meeting that starts at or after the end of the last one taken.

| Order | Meeting | Starts at or after last end? | Action | Last end |
| --- | --- | --- | --- | --- |
| 1 | A (1, 4) | nothing taken yet | take | 4 |
| 2 | B (3, 5) | 3 < 4 | skip | 4 |
| 3 | C (0, 6) | 0 < 4 | skip | 4 |
| 4 | D (5, 7) | 5 >= 4 | take | 7 |
| 5 | E (3, 9) | 3 < 7 | skip | 7 |
| 6 | F (5, 9) | 5 < 7 | skip | 7 |
| 7 | G (6, 10) | 6 < 7 | skip | 7 |
| 8 | H (8, 11) | 8 >= 7 | take | 11 |

Answer: A, D, H, three meetings. Why this rule is safe: ending earliest leaves the most room for everything after. If some best schedule started with a different meeting, that meeting ends no earlier than A, so swapping A in cannot clash with anything later. That one sentence is the exchange argument.

Two tempting rules that fail, with tiny counterexamples:

- **Shortest meeting first.** Meetings (0, 5), (4, 6), (5, 10). The shortest is (4, 6), which overlaps both others, so you get 1 meeting. Earliest end takes (0, 5) then (5, 10): 2 meetings.
- **Earliest start first.** Meetings (0, 10), (1, 2), (3, 4). Earliest start takes (0, 10) and blocks the rest: 1 meeting. The right answer is 2.

### Step by step: fewest jumps (Jump Game II)

Array `[2, 3, 1, 1, 4]`: from index i you may jump up to `nums[i]` steps forward. Greedy keeps two numbers: `cur_end` (the farthest index reachable with the jumps made so far) and `farthest` (the farthest index reachable with one more jump). When the scan reaches `cur_end`, you must jump, and the new window ends at `farthest`.

| i | nums[i] | farthest = max(farthest, i + nums[i]) | i == cur_end? | jumps | cur_end |
| --- | --- | --- | --- | --- | --- |
| start | | 0 | | 0 | 0 |
| 0 | 2 | 2 | yes | 1 | 2 |
| 1 | 3 | 4 | no | 1 | 2 |
| 2 | 1 | 4 | yes | 2 | 4 |
| 3 | 1 | 4 | no | 2 | 4 |

The loop stops before the last index. Answer: 2 jumps (index 0 to 1, then 1 to 4). It is a level-by-level search compressed into two variables.

### How to decide: greedy or something else

- Try to break your rule with a tiny example for two minutes before coding. If you find one, switch approaches.
- If items can be split (take half a bag of rice), the best-ratio-first rule works (**fractional knapsack**). If each item is all or nothing (**0/1 knapsack**), greedy fails and you need **dynamic programming**, which solves every smaller subproblem and combines them.
- If the question asks for the **number of ways** or every solution, greedy cannot help; that is dynamic programming or backtracking.

### When you will meet this

- Interval problems: maximum non-overlapping meetings, minimum meeting rooms, merging ranges.
- Reachability scans: Jump Game, Gas Station (restart the start point whenever the running fuel goes negative).
- Scheduling: Task Scheduler (most frequent task first), deadlines.
- Classic algorithms that are greedy at heart: Huffman coding (merge the two rarest symbols), Dijkstra's shortest paths (only with non-negative edges), Kruskal and Prim for minimum spanning trees.
- Interviews: state the rule, give a one-line exchange argument, and mention a counterexample to the obvious wrong rule.

## Core idea

### What greedy means

At each step you pick one option by a fixed rule (the smallest, the earliest finishing, the largest ratio) and commit. There is no backtracking and no table of subproblems. Two properties make this valid:

- **Greedy-choice property**: some globally optimal solution starts with your locally best choice.
- **Optimal substructure**: after making that choice, the remaining problem is a smaller instance of the same problem, and its optimal solution combines with your choice to be optimal overall.

If either fails, greedy can give a wrong answer while still looking reasonable. The classic failure is coin change with coins {1, 3, 4} and target 6: greedy takes 4 + 1 + 1 (3 coins) but the optimum is 3 + 3 (2 coins). With US-style denominations {1, 5, 10, 25} greedy happens to work.

### Proving greedy: the exchange argument

The standard proof technique:

1. Take any optimal solution O.
2. Show that if O differs from the greedy solution G at the first choice, you can **swap** O's choice for G's without making O worse.
3. Repeat; O is transformed into G with no loss, so G is optimal.

A second technique is **greedy stays ahead**: show that after each step the greedy partial solution is at least as good as any other algorithm's partial solution by some measure (for example, "greedy's k-th interval finishes no later than the optimal's k-th"). In an interview, a two-sentence exchange argument is usually enough.

### A recognition checklist

Greedy is likely when:

- The problem asks for a max or min of a count, cost or length, and a **sort** makes the structure obvious.
- A choice does not "close doors" in a way that depends on future choices.
- Small examples suggest one natural order (earliest deadline, smallest first, best ratio).

Be suspicious (try DP) when:

- Choices interact in complex ways (0/1 knapsack, longest path in general graphs).
- You need the **number of ways** or all solutions.
- You can build a tiny counterexample in two minutes. Always try one before coding.

### The classic greedy families

**1. Interval scheduling (activity selection).** Pick the maximum number of non-overlapping intervals. Sort by **earliest end time**, take an interval if it starts at or after the last chosen end. Sorting by start time or by shortest length is wrong (counterexamples exist). The exchange argument: replacing the optimal solution's first interval with the one that ends earliest never causes a new conflict. See [[intervals]] for the whole family (merge, insert, meeting rooms, sweep line).

**2. Interval partitioning (minimum rooms).** Sort by start time and use a min-heap of end times (or a sweep line); the answer equals the maximum overlap at any point.

**3. Jump Game I and II.** Track the farthest reachable index while scanning. Jump Game I: if the scan index exceeds the farthest reach, return false. Jump Game II: a **BFS by levels** in disguise; when you reach the end of the current window, you must jump, and the new window ends at the farthest reach seen.

**4. Gas Station.** If total gas is at least total cost, a solution exists. The start is the index right after the point where the running tank last went negative (reset the start whenever the tank goes below zero). Proof: if you fail between start `s` and `i`, no station between them can be a valid start either, since each would have had a tank at least as small.

**5. Task scheduling with cooldown, and Reorganize String.** Count frequencies; always schedule the most frequent remaining task (a max-heap), or use the formula `(maxFreq - 1) * (n + 1) + countOfMax`, taking the larger of that and the total number of tasks.

**6. Huffman coding.** Repeatedly merge the two least frequent symbols (min-heap) into a new node whose frequency is their sum. Produces an optimal prefix-free code. O(n log n).

**7. Fractional knapsack.** Sort items by value per weight and take as much as fits, splitting the last item. Greedy is optimal here, but **0/1 knapsack** (no splitting) is not; it needs DP.

**8. Minimum spanning tree and shortest paths.** Kruskal, Prim and Dijkstra are greedy algorithms ([[minimum-spanning-tree]], [[shortest-paths]]); Dijkstra's greedy choice only holds with non-negative edge weights.

**9. Sort plus pair up.** Assign Cookies, Boats to Save People, Two City Scheduling (sort by `costA - costB`), Minimum Platforms (sort arrival and departure separately), Partition Labels (last occurrence of each letter), Candy (two passes left and right), Queue Reconstruction by Height (sort tall first, insert by count).

**10. Stack-based greedy.** Remove K Digits and Monotone Increasing Digits remove a larger digit when a smaller follows, using a monotonic stack ([[monotonic-stack-queue]]); Create Maximum Number and Remove Duplicate Letters are the same idea with extra constraints.

**11. Bit and number greedy.** Maximum XOR using a trie ([[tries]]), largest number formed by concatenation (sort with a custom comparator `a + b > b + a`), making change with canonical coin systems.

### Table of well-known greedy problems

| Problem | Greedy rule | Time | Why it works / when it fails |
| --- | --- | --- | --- |
| Activity selection | Earliest finish first | O(n log n) | Exchange argument; fails if sorted by start or length |
| Minimum rooms | Sort by start, heap of ends | O(n log n) | Answer is max overlap |
| Jump Game | Maintain farthest reach | O(n) | Reach set is always a prefix |
| Jump Game II | Level windows of farthest reach | O(n) | BFS by levels with O(1) state |
| Gas Station | Reset start when tank < 0 | O(n) | Failure interval proves no start inside it works |
| Task Scheduler | Most frequent first | O(n) with formula | Idle slots forced by the most frequent task |
| Huffman | Merge two rarest | O(n log n) | Rare symbols belong deepest in the tree |
| Fractional knapsack | Best value/weight ratio | O(n log n) | Fails for 0/1 knapsack |
| Coin change (canonical coins) | Largest coin first | O(k) | Fails for arbitrary coin sets |
| Minimum spanning tree | Lightest safe edge | O(E log E) | Cut property |
| Dijkstra | Closest unfinalised node | O((V+E) log V) | Fails with negative edges |
| Partition Labels | Extend to last occurrence | O(n) | Segment end is forced |

### Greedy vs DP vs backtracking

| Aspect | Greedy | Dynamic programming | Backtracking |
| --- | --- | --- | --- |
| Decision | One irrevocable choice per step | Considers all choices via subproblems | Tries all choices, undoes |
| Needs proof | Yes (exchange argument) | Recurrence correctness | Pruning correctness |
| Typical time | O(n) to O(n log n) | Polynomial in state count | Exponential |
| Counts solutions | No | Yes | Yes |
| Failure mode | Wrong answer from a counterexample | Too many states | Too slow |

```mermaid
flowchart TD
  A["Optimisation problem"] --> B{"Local best choice safe?"}
  B -->|"yes, exchange argument works"| C["Greedy"]
  B -->|"no or unsure"| D{"Overlapping subproblems?"}
  D -->|yes| E["Dynamic programming"]
  D -->|no| F["Backtracking or search"]
```

## Example

### Jump Game I and II

```python
def can_jump(nums):
    farthest = 0
    for i, step in enumerate(nums):
        if i > farthest:
            return False                 # index i is unreachable
        farthest = max(farthest, i + step)
    return True

def jump(nums):
    jumps = 0
    cur_end = 0                          # end of the window reachable with `jumps` jumps
    farthest = 0
    for i in range(len(nums) - 1):
        farthest = max(farthest, i + nums[i])
        if i == cur_end:                 # must jump to progress
            jumps += 1
            cur_end = farthest
    return jumps

print(can_jump([2,3,1,1,4]), can_jump([3,2,1,0,4]))  # True False
print(jump([2,3,1,1,4]))                              # 2
```

```ts
function canJump(nums: number[]): boolean {
  let farthest = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i > farthest) return false;
    farthest = Math.max(farthest, i + nums[i]);
  }
  return true;
}

function jump(nums: number[]): number {
  let jumps = 0, curEnd = 0, farthest = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    farthest = Math.max(farthest, i + nums[i]);
    if (i === curEnd) { jumps++; curEnd = farthest; }
  }
  return jumps;
}
```

Complexity: O(n) time, O(1) space for both. Jump Game II assumes the end is reachable (as the problem guarantees).

### Gas Station and Task Scheduler

```python
from collections import Counter

def can_complete_circuit(gas, cost):
    if sum(gas) < sum(cost):
        return -1                        # not enough fuel overall
    start, tank = 0, 0
    for i in range(len(gas)):
        tank += gas[i] - cost[i]
        if tank < 0:                     # cannot get past i from `start`
            start = i + 1                # so none of start..i can be the answer
            tank = 0
    return start

def least_interval(tasks, n):
    counts = Counter(tasks).values()
    max_freq = max(counts)
    num_max = sum(1 for c in counts if c == max_freq)
    # frames of size n+1 for the max_freq-1 gaps, plus the final row of max tasks
    return max(len(tasks), (max_freq - 1) * (n + 1) + num_max)

print(can_complete_circuit([1,2,3,4,5], [3,4,5,1,2]))   # 3
print(least_interval(list("AAABBB"), 2))                # 8
```

```ts
function canCompleteCircuit(gas: number[], cost: number[]): number {
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  if (sum(gas) < sum(cost)) return -1;
  let start = 0, tank = 0;
  for (let i = 0; i < gas.length; i++) {
    tank += gas[i] - cost[i];
    if (tank < 0) { start = i + 1; tank = 0; }
  }
  return start;
}

function leastInterval(tasks: string[], n: number): number {
  const freq = new Map<string, number>();
  for (const t of tasks) freq.set(t, (freq.get(t) ?? 0) + 1);
  const counts = [...freq.values()];
  const maxFreq = Math.max(...counts);
  const numMax = counts.filter((c) => c === maxFreq).length;
  return Math.max(tasks.length, (maxFreq - 1) * (n + 1) + numMax);
}
```

Complexity: Gas Station O(n) time, O(1) space; Task Scheduler O(n) time, O(1) space (at most 26 distinct tasks). The formula comes from placing the most frequent task in frames of length n + 1.

### Greedy failing: coin change, with the DP fix

```python
def coin_greedy(coins, target):
    count = 0
    for c in sorted(coins, reverse=True):
        count += target // c
        target %= c
    return count if target == 0 else -1

def coin_dp(coins, target):
    INF = float("inf")
    dp = [0] + [INF] * target            # dp[x] = fewest coins to make x
    for x in range(1, target + 1):
        for c in coins:
            if c <= x and dp[x - c] + 1 < dp[x]:
                dp[x] = dp[x - c] + 1
    return dp[target] if dp[target] != INF else -1

print(coin_greedy([1,3,4], 6))  # 3  (4 + 1 + 1) wrong
print(coin_dp([1,3,4], 6))      # 2  (3 + 3) correct
```

```ts
function coinDp(coins: number[], target: number): number {
  const dp = Array(target + 1).fill(Infinity);
  dp[0] = 0;
  for (let x = 1; x <= target; x++)
    for (const c of coins) if (c <= x) dp[x] = Math.min(dp[x], dp[x - c] + 1);
  return dp[target] === Infinity ? -1 : dp[target];
}
```

Complexity: greedy O(k log k); DP O(target * k) time and O(target) space. The point: a two-minute counterexample search would have exposed the greedy mistake.

## Pitfalls

- **Coding before testing for a counterexample.** Try 3 to 4 tiny inputs by hand, especially with ties and extremes. If greedy fails on any, switch to DP.
- **Sorting by the wrong key.** Interval scheduling needs earliest finish, not earliest start or shortest duration. Task problems need deadline versus profit clarity.
- **Ties.** Equal keys may need a secondary sort (for example, Queue Reconstruction sorts by height descending then count ascending).
- **Assuming "canonical" coins.** Greedy for change works only for special coin systems; for arbitrary denominations use DP.
- **Dijkstra with negative weights.** It is a greedy algorithm and its proof breaks; see [[shortest-paths]].
- **Confusing 0/1 and fractional knapsack.** Fractional is greedy; 0/1 is DP.
- **Not proving it.** Interviewers often ask "why is this correct?". Have a one-line exchange or stays-ahead argument ready.
- **Off-by-one in scans.** Jump Game II loops to `n - 2`; looping to `n - 1` can count an extra jump.

> **Note:** Greedy answers are usually short, which makes them tempting and risky. A good habit is to say aloud: "I will sort by X and take Y; here is why swapping can't hurt; here is the input that would break it, and why it doesn't."

## Revision questions

<details>
<summary>What two properties must a problem have for greedy to be correct?</summary>

The greedy-choice property (some optimal solution contains the locally best first choice) and optimal substructure (after committing, the rest is the same kind of problem whose optimal solution extends the choice). Prove the first with an exchange argument or greedy-stays-ahead.

</details>

<details>
<summary>Walk through the exchange argument for activity selection.</summary>

Let G be the interval ending earliest. Take any optimal schedule O and replace its first interval with G. Since G ends no later than O's first interval, it cannot overlap O's second interval, so the new schedule is still valid and the same size. Repeat on the remaining compatible intervals; greedy is therefore optimal.

</details>

<details>
<summary>Why does the Gas Station reset trick work?</summary>

If starting at `s` the tank first goes negative at `i`, then starting at any station between `s` and `i` would arrive at `i` with no more fuel than the run from `s` had (those prefixes were non-negative, so removing them only reduces the tank). So none of those can work either and the next candidate is `i + 1`. If total gas is at least total cost, the final candidate is guaranteed to complete the circuit.

</details>

<details>
<summary>Give a case where greedy fails, and what you do instead.</summary>

Coin change with coins {1, 3, 4} and amount 6: greedy gives 4 + 1 + 1 (three coins) but 3 + 3 uses two. Also 0/1 knapsack. Use dynamic programming because the best choice depends on what remains, and subproblems overlap.

</details>

<details>
<summary>Minimum number of jumps to reach the end of an array: how is greedy O(n)?</summary>

Maintain the end of the current jump's reach and the farthest index reachable from anything seen so far. Whenever the scan hits the current end, you must jump again, so increment the count and extend the end to the farthest. It is BFS over levels but needs only two integers.

</details>

<details>
<summary>How do you find the minimum number of meeting rooms, and which paradigm is it?</summary>

Sort starts and ends separately (or sort by start and keep a min-heap of end times). Each start that comes before the earliest end needs a new room; otherwise reuse. The answer is the maximum number of simultaneous meetings. It is greedy on events, O(n log n).

</details>

## Related

- [[intervals]] for merge, insert, meeting rooms and sweep line
- [[dynamic-programming]] for when greedy fails
- [[heaps-priority-queues]] for the heap in scheduling and Huffman problems
- [[sorting-algorithms]] for the sort at the heart of most greedy solutions
- [[minimum-spanning-tree]] for Kruskal and Prim as greedy algorithms
- [[shortest-paths]] for Dijkstra as a greedy algorithm
- [[monotonic-stack-queue]] for stack-based greedy such as Remove K Digits
- [[problem-solving-approach]] for testing a hypothesis with counterexamples
