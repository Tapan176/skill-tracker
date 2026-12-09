---
title: "The coding interview pattern map"
summary: "A cheat sheet mapping problem signals to algorithm patterns, with constraint-to-complexity rules, a decision flowchart, a staged practice plan (Blind 75 / NeetCode 150 style), spaced revision and mock-interview habits."
parent: null
order: 200
level: intermediate
tags: [dsa, interviews, patterns, practice]
updated: 2026-12-08
sources:
  - https://neetcode.io/practice
  - https://www.techinterviewhandbook.org/grind75/
  - https://leetcode.com/problemset/
  - https://en.wikipedia.org/wiki/Spaced_repetition
  - https://www.crackingthecodinginterview.com/
---

## TL;DR

Almost every coding-interview problem is a known **pattern** wearing a disguise. Learn about 20 patterns, learn the **signals** that reveal each one (sorted input, "k-th", "all combinations", "shortest path", overlapping subproblems), and use the input size to rule out slow approaches. Then practise deliberately: a pattern at a time, about 150 well-chosen problems, spaced revision and out-loud mock interviews matter more than raw problem count.

## Core idea

### Why patterns work

An interviewer has 45 minutes and wants to see how you decompose a new problem. Problem banks are large, but the underlying ideas are few. **Pattern recognition** means mapping a problem statement to a small set of candidate techniques, picking the one whose complexity fits the constraints, and then writing it cleanly. The process, from [[problem-solving-approach]]:

1. Restate the problem and ask clarifying questions (input range, duplicates, empty input, sorted or not, memory limits).
2. Work a small example by hand.
3. State the brute force and its complexity.
4. Find the signal, name the pattern, and improve the complexity.
5. Code, then test with the example and with edge cases.
6. State time and space complexity.

### Constraints tell you the target complexity

A rough guide, assuming about 10^8 simple operations per second in a compiled language (less in Python or JavaScript; treat these as rules of thumb, not guarantees):

| Input size n | Acceptable complexity | Typical techniques |
| --- | --- | --- |
| n <= 10 | O(n!) or O(2^n * n) | Brute-force permutations, backtracking |
| n <= 20 | O(2^n) | Subsets, bitmask DP, backtracking |
| n <= 100 | O(n^3) | Floyd-Warshall, 3-nested DP |
| n <= 1,000 to 5,000 | O(n^2) | 2D DP, pairs, expand around centre |
| n <= 10^5 | O(n log n) | Sorting, heap, binary search, segment tree |
| n <= 10^6 | O(n) or O(n log n) | Hash map, two pointers, sliding window, prefix sums |
| n <= 10^9 or larger | O(log n) or O(1) | Binary search on the answer, math, fast power |

Also read the **output**: "return the count" often hides a DP or combinatorics formula; "return all" means exponential output and backtracking is expected.

### The pattern map: signals to technique

| Signal in the problem | Pattern | Typical examples | Topic |
| --- | --- | --- | --- |
| Pairs or triples with a target; sorted array; palindrome check; in-place partition | Two pointers | Two Sum II, 3Sum, Container With Most Water, Remove Duplicates | [[two-pointers]] |
| Longest/shortest contiguous subarray or substring with a constraint | Sliding window (fixed or variable) | Longest Substring Without Repeating, Minimum Window Substring | [[sliding-window]] |
| "Have I seen this?", counting, grouping, complements | Hash map / hash set | Two Sum, Group Anagrams, Subarray Sum Equals K | [[hashing]] |
| Many range sums on a static array; subarray sum equals k | Prefix sums | Range Sum Query, Product of Array Except Self | [[prefix-sums]] |
| Sorted or monotonic predicate; "minimum X such that"; rotated array | Binary search (also on the answer) | Search Rotated Array, Koko Eating Bananas | [[binary-search]] |
| Cycle detection, middle of list, reverse, merge | Linked list pointers (fast/slow) | Linked List Cycle, Reverse List, Merge Two Lists | [[linked-lists]] |
| Matching brackets, undo, nested structure, expression evaluation | Stack | Valid Parentheses, Decode String | [[stacks-and-queues]] |
| Next greater/smaller element, histogram areas, sliding window max | Monotonic stack / deque | Daily Temperatures, Largest Rectangle | [[monotonic-stack-queue]] |
| Top k, k-th largest, merge k sorted, running median, scheduling by priority | Heap (priority queue) | Top K Frequent, Merge k Lists, Find Median | [[heaps-priority-queues]] |
| Overlapping ranges, meeting rooms, merging, inserting | Intervals (sort by start) | Merge Intervals, Meeting Rooms II | [[intervals]] |
| Tree problems: depth, path sums, ancestors, serialisation | DFS recursion / BFS levels | Max Depth, LCA, Level Order | [[trees-and-traversals]] |
| Ordered data, validate or search a BST, k-th smallest | BST properties / inorder | Validate BST, Kth Smallest | [[binary-search-trees]] |
| Prefix matching, autocomplete, word search in a grid | Trie | Implement Trie, Word Search II | [[tries]] |
| Grid or graph connectivity, islands, shortest path in unweighted graph | BFS / DFS | Number of Islands, Rotting Oranges, Word Ladder | [[graphs-basics]] |
| Shortest path with weights | Dijkstra; Bellman-Ford if negative edges | Network Delay Time, Cheapest Flights | [[shortest-paths]] |
| Dependencies, ordering, "can finish all courses" | Topological sort | Course Schedule I and II | [[topological-sort]] |
| Dynamic connectivity, grouping, "redundant connection" | Union-Find (DSU) | Number of Provinces, Accounts Merge | [[union-find]] |
| Connect all nodes at minimum cost | Minimum spanning tree (Kruskal / Prim) | Min Cost to Connect Points | [[minimum-spanning-tree]] |
| "All subsets / permutations / combinations / placements" | Backtracking | Subsets, Permutations, N-Queens, Combination Sum | [[recursion-and-backtracking]] |
| Local choice provably optimal; scheduling; jump games | Greedy | Jump Game, Gas Station, Task Scheduler | [[greedy-algorithms]] |
| Count ways, min/max cost, optimal substructure with overlapping subproblems | Dynamic programming | Climbing Stairs, Coin Change, LIS, Edit Distance | [[dynamic-programming]] and [[dp-patterns]] |
| Single/duplicate/missing number, subsets as masks, parity | Bit manipulation | Single Number, Counting Bits | [[bit-manipulation]] |
| gcd, primes, modular answers, random picks | Math | Count Primes, Pow(x, n), Reservoir sampling | [[math-for-interviews]] |
| Range query with updates | Segment tree / Fenwick | Range Sum Query Mutable, Count Smaller | [[segment-fenwick-trees]] |
| Substring search, palindromes, repeated patterns | String algorithms | Longest Palindromic Substring, strStr | [[string-algorithms]] |
| "Design X with O(1) operations" | Combined data structures | LRU Cache, RandomizedSet | [[design-data-structures]] |
| Sorting needed first, custom comparator, counting/bucket sort | Sorting variants | Merge Intervals, Sort Colors, Largest Number | [[sorting-algorithms]] |

### A decision flowchart

```mermaid
flowchart TD
  S["Read problem + constraints"] --> A{"Input is a graph, grid or tree ?"}
  A -- yes --> A1{"Need shortest path or order ?"}
  A1 -- "unweighted" --> BFS["BFS"]
  A1 -- "weighted" --> DJ["Dijkstra"]
  A1 -- "dependencies" --> TS["Topological sort"]
  A1 -- "structure or paths" --> DFS["DFS / recursion"]
  A -- no --> B{"Sequence or array or string ?"}
  B -- yes --> B1{"Contiguous subarray with a constraint ?"}
  B1 -- yes --> SW["Sliding window or prefix sums"]
  B1 -- no --> B2{"Sorted, or can sort ?"}
  B2 -- yes --> TP["Two pointers or binary search"]
  B2 -- no --> HM["Hash map or monotonic stack"]
  B -- no --> C{"Count ways or optimise with choices ?"}
  C -- yes --> DP["Dynamic programming or greedy"]
  C -- no --> D{"Generate all possibilities ?"}
  D -- yes --> BT["Backtracking"]
  D -- no --> HP["Heap, math or design structure"]
```

This is a starting point: many problems mix two patterns (for example binary search plus greedy feasibility check, or BFS plus bitmask state).

### Pattern families in more detail

The brief list above hides how many variants each family has. Know them by name:

**Two pointers**: opposite ends (sorted pair sum), same direction fast/slow (remove duplicates, cycle detection), partition (Dutch national flag), merge of two sorted sequences.

**Sliding window**: fixed size (max sum of size k), variable size "longest" (expand right, shrink while invalid), variable size "shortest" (shrink while still valid), "at most k distinct" and the "exactly k = at most k minus at most k-1" trick, and window with a monotonic deque (max in window).

**Binary search**: on a sorted array (exact, lower bound, upper bound), on a rotated array, on the answer (feasibility is monotonic: capacity, speed, days), on a 2D matrix, on a function (square root), and the "peak element" variant.

**Tree traversal**: preorder, inorder, postorder (recursive and iterative), level order, Morris traversal for O(1) space, and serialisation. Problem styles: top-down (pass state down), bottom-up (return info up), path problems with global answer.

**Graph**: BFS (shortest unweighted path, multi-source), DFS (components, cycle detection, paths), topological sort (Kahn BFS or DFS), union-find, Dijkstra, Bellman-Ford, Floyd-Warshall, Kruskal/Prim, bipartite check, and grid variants with four or eight directions.

**Backtracking**: subsets, permutations (with/without duplicates), combinations, partitioning (palindrome partition), grid search (word search), constraint satisfaction (N-Queens, Sudoku), always with pruning.

**Dynamic programming**: 1D (climbing stairs, house robber), 2D grid paths, knapsack family (0/1, unbounded, subset sum, coin change), subsequences (LIS, LCS, edit distance), interval DP (burst balloons), bitmask DP, DP on trees, digit DP, state machine DP (stock problems). Details in [[dp-patterns]].

**Greedy**: interval scheduling, sorting by a key, exchange arguments, two-heap greedy, "jump" reachability.

**Heap**: top-k (size-k heap), k-way merge, two heaps for median, scheduling with a time-ordered heap, lazy deletion.

**Bit tricks**: xor to cancel pairs, `n & (n-1)` to clear the lowest bit, masks for subsets, bit counting.

### A staged practice plan

Curated lists are good because they cover each pattern with few problems. **Blind 75** (75 problems) is the classic minimum; **NeetCode 150** expands it by pattern with 150 problems; **Grind 75** is a time-boxed variant of Blind 75 ordered by difficulty progression. (Counts as of December 2026; lists get small updates, check each site.) Treat the lists as scaffolding, not as an end in themselves.

| Phase | Weeks (about 10 hours/week) | Goal | What to do |
| --- | --- | --- | --- |
| 0. Foundations | 1 | Fluent in your language and Big-O | Review [[big-o-complexity]], arrays, strings, hash maps; solve 10 easy problems |
| 1. Core patterns | 2 to 4 | Two pointers, sliding window, prefix sums, hashing, stack, binary search, linked lists | 5 to 8 problems per pattern: 2 easy, 3 medium, then 1 to 2 hard-ish; always write the pattern name next to the solution |
| 2. Trees and graphs | 5 to 7 | Recursion, BFS/DFS, heap, trie, union-find, topological sort | Draw the recursion tree; solve each traversal both ways |
| 3. Hard patterns | 8 to 11 | Backtracking, DP (all families), greedy, intervals, bit tricks | For DP: write the state, transition and base case in words first |
| 4. Integration | 12 to 14 | Mixed random problems under time | 2 problems in 45 minutes; mixed difficulty; no hints |
| 5. Interview mode | ongoing | Communication and speed | Weekly mock interviews, review, company-tagged problems |

Rules that make practice efficient:

- **Timebox thinking**: 20 to 25 minutes on a new problem; if stuck, read the hint or solution, then close it and re-implement from scratch the next day. Struggling for hours teaches little.
- **Solve by pattern first, random later.** Random practice before patterns are solid makes recognition harder.
- **Write the "why"**: a one-line note per problem with the signal, pattern, complexity and the bug you hit. This notebook is what you revise.
- **Count quality, not quantity.** 150 problems understood and revised beat 500 skimmed. Most candidates who do well report somewhere between 100 and 300 problems; there is no magic number.
- **Mix languages of thought**: always state complexity and edge cases aloud.

### Spaced revision

Memory fades on a curve, and reviewing just before you forget flattens it. **Spaced repetition** schedules reviews at growing intervals. A simple scheme for solved problems:

| Review | When | How |
| --- | --- | --- |
| First | The next day | Re-solve from a blank editor, no notes |
| Second | 3 days later | Same, or explain the approach aloud |
| Third | 1 week later | Re-solve a variant |
| Fourth | 3 to 4 weeks later | Re-solve under a timer |
| Maintenance | Monthly | Skim your notebook; redo the problems you failed last time |

Mark each problem with a result (clean, needed a hint, failed). Failed problems return sooner; clean ones drift to longer gaps. Spreadsheets, a plain markdown tracker, or flashcard tools (Anki) all work. Flashcards suit patterns and templates ("when do I use a monotonic stack?"), not whole solutions.

### Mock interviews and communication

Solving silently and performing in an interview are different skills.

- **Mock with a person** (friend, peer platforms, or paid mock services) at least once a week for the last 4 to 6 weeks. Real feedback on communication is hard to get alone.
- **Think aloud**: restate, ask clarifying questions, propose brute force with complexity, then improve; say what you are trying before typing.
- **Structure**: examples first, then approach, then code, then test with your own examples, then complexity. Interviewers often grade on communication and testing as much as on the final answer.
- **Practise in the real environment**: plain editor or shared document with no autocomplete, since that is how many interviews run; also practise a whiteboard or simple text editor.
- **Recover from being stuck**: simplify the problem, solve a smaller input, ask for a hint early rather than late; interviewers rate how you use hints.
- **Review each mock**: note where you lost time (understanding, coding, debugging) and train that part.
- **AI tools**: ask an AI assistant to act as an interviewer or to review your solution and explain gaps, but solve first on your own. Check each company's current rules about AI use in interviews; policies vary and are changing (as of December 2026). See [[ai-productivity/ai-interview-prep]] for ways to use AI to practise without short-circuiting your learning.
- **Behavioural and design rounds** also count; see [[software-engineering/swe-interview-prep]] and [[software-engineering/behavioral-interviews]].

### Interview-day checklist

1. Clarify: input size, types, duplicates, negative numbers, empty input, sorted or not, return format.
2. Examples: one normal, one edge case (empty, single element, all equal, maximum size).
3. Brute force and its complexity, then the bottleneck.
4. Pattern and complexity target; confirm the approach with the interviewer before coding.
5. Code with meaningful names; avoid premature optimisation of syntax.
6. Dry-run your code on an example, then on an edge case, line by line.
7. Say time and space complexity, and one possible improvement or trade-off.

## Explained simply

Think of a mechanic's toolbox. A beginner sees every broken car as a new mystery. An experienced mechanic hears a noise, thinks "that is the belt", and reaches for the right wrench. Interview problems are cars; patterns are wrenches; **signals** (the noise) tell you which wrench. Practising by pattern is learning which noise goes with which wrench, and spaced revision is keeping the wrenches in your hands rather than on a shelf. A mock interview is a test drive with someone watching.

## Example

### 1. Same problem, three patterns: "Do any two numbers sum to a target?"

The signal decides the pattern.

```python
# Unsorted array, need indices        -> hash map, O(n) time, O(n) space
def two_sum(nums, target):
    seen = {}                                  # value -> index
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i

# Sorted array, O(1) extra space      -> two pointers, O(n) time
def two_sum_sorted(nums, target):
    l, r = 0, len(nums) - 1
    while l < r:
        s = nums[l] + nums[r]
        if s == target:
            return [l, r]
        l, r = (l + 1, r) if s < target else (l, r - 1)

# Many queries on a fixed list        -> sort once then two pointers, or a set for membership
print(two_sum([2, 7, 11, 15], 9))          # [0, 1]
print(two_sum_sorted([1, 3, 4, 8], 11))    # [1, 3]
```

```ts
function twoSum(nums: number[], target: number): number[] | undefined {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const j = seen.get(target - nums[i]);
    if (j !== undefined) return [j, i];
    seen.set(nums[i], i);
  }
}
```

Complexity: hash map O(n) time and space; two pointers O(n) time and O(1) space (needs sorted input; sorting first costs O(n log n)).

### 2. Using constraints: choosing the approach for "longest substring with at most k distinct characters"

Constraints: string length up to 10^5, so O(n^2) (about 10^10 operations) is too slow. "Longest contiguous substring with a constraint" is the sliding window signal.

```python
def longest_k_distinct(s: str, k: int) -> int:
    count, left, best = {}, 0, 0
    for right, ch in enumerate(s):
        count[ch] = count.get(ch, 0) + 1        # expand the window
        while len(count) > k:                   # shrink while invalid
            count[s[left]] -= 1
            if count[s[left]] == 0:
                del count[s[left]]
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_k_distinct("eceba", 2))   # 3  ("ece")
```

```ts
function longestKDistinct(s: string, k: number): number {
  const count = new Map<string, number>();
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    count.set(s[right], (count.get(s[right]) ?? 0) + 1);
    while (count.size > k) {
      const c = count.get(s[left])! - 1;
      if (c === 0) count.delete(s[left]); else count.set(s[left], c);
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

Complexity: O(n) time (each index enters and leaves the window once), O(k) space.

### 3. A worked 12-week plan with spaced revision (illustrative)

A calendar fragment, not a rule:

```text
Week 2  Mon  Solve: Two Sum II, 3Sum, Container With Most Water   (two pointers, new)
        Tue  Re-solve Monday's three from scratch                  (review 1 of Monday)
        Wed  Solve: Valid Palindrome II, Trapping Rain Water       (two pointers, harder)
        Thu  Re-solve Wednesday's two                              (review 1)
        Sat  Mock: 2 mixed problems in 45 minutes, think aloud
Week 3  Mon  Re-solve last week's failed problems                  (review 2)
```

Track results in a table: problem, pattern, date, result (clean, hint, failed), next review date. The tracker is the deliverable; the problems are just the content.

## Pitfalls

- **Memorising solutions instead of signals.** If you cannot say why a hash map or window fits, a small twist in the problem will break you.
- **Jumping to code.** Skipping clarifying questions and the brute force costs more time than it saves and loses communication points.
- **Grinding hard problems too early.** Easy and medium problems in each pattern first; hard problems are mostly compositions of those patterns.
- **Never re-solving.** Reading a solution is not learning it; the next-day re-solve from a blank editor is the actual practice.
- **Ignoring constraints.** An O(n^2) answer for n = 10^5 fails even if correct.
- **Neglecting testing.** Always run your code by hand on a small example and an edge case before saying "done".
- **Practising only alone and silently.** Mocks and thinking aloud are separate skills.
- **Relying on AI hints during practice sessions** until you have tried properly; use it to review afterwards.

> **Note:** The best signal that you are ready is not a problem count. It is that for a new medium problem you can name the pattern within a few minutes, state complexity, code it with few bugs, and explain it aloud.

## Revision questions

<details>
<summary>You see "longest subarray with sum at most k" on an array with non-negative numbers, n = 10^5. How do you approach it?</summary>

Contiguous subarray with a constraint suggests a sliding window. With non-negative numbers the window sum is monotonic as it grows or shrinks, so expand the right end and shrink the left while the sum exceeds k, tracking the best length: O(n). With negative numbers monotonicity breaks and you would use prefix sums with a hash map (for "equals k") or a more complex structure.

</details>

<details>
<summary>How do you use input constraints to choose an algorithm?</summary>

Map n to a time budget of roughly 10^8 simple operations: n <= 20 allows 2^n, n up to a few thousand allows n^2, n up to 10^5 needs n log n, n up to 10^6 needs linear or n log n with small constants, and n up to 10^9 demands logarithmic or constant-time math. If the brute force exceeds the budget, look for the pattern that removes a factor (sort, hash map, window, binary search).

</details>

<details>
<summary>What signals tell you a problem is dynamic programming rather than greedy?</summary>

DP signals: counting ways, or optimising with several choices at each step, and overlapping subproblems with optimal substructure (a recursive brute force recomputes the same states). Greedy applies only when a local choice can be proven safe, typically via an exchange argument (interval scheduling by earliest end). When a greedy attempt fails on a small counterexample (coin change with coins {1, 3, 4} for 6), use DP.

</details>

<details>
<summary>How would you structure your preparation over 12 weeks and make sure you retain it?</summary>

Foundations first, then pattern by pattern (windows, hashing, binary search, linked lists), then trees and graphs, then backtracking and DP, then mixed timed sets and mocks. Keep a notebook with signal, pattern, complexity and bugs per problem. Re-solve from scratch the next day, then after 3 days, 1 week and 3 to 4 weeks. Fewer problems with spaced re-solves beat many problems solved once.

</details>

<details>
<summary>You are stuck 15 minutes into an interview problem. What do you do?</summary>

Say what you have tried, restate the problem with a tiny example and trace brute force by hand to see which work repeats. Ask what a sorted or hashed version would let you skip, and whether any constraint is unused. If still stuck, ask for a hint, because interviewers score how you incorporate guidance; an honest brute force with correct complexity analysis is better than silence.

</details>

<details>
<summary>Same problem, different patterns: when would you pick a hash map over two pointers for Two Sum?</summary>

If the input is unsorted and you must return original indices, the hash map gives O(n) time and O(n) space without losing indices. If the input is already sorted, or O(1) extra space is required, two pointers give O(n) time and O(1) space. Sorting an unsorted input first costs O(n log n) and loses original indices unless you pair them up.

</details>

## Related

- [[problem-solving-approach]] for the step-by-step interview routine this map plugs into
- [[big-o-complexity]] for the complexity budget and analysis vocabulary
- [[arrays-and-strings]] and [[two-pointers]] as the first patterns to master
- [[dynamic-programming]] and [[dp-patterns]] for the largest pattern family
- [[design-data-structures]] for design-style questions
- [[software-engineering/swe-interview-prep]] for the full interview loop beyond coding
- [[ai-productivity/ai-interview-prep]] for using AI to practise and review
- [[career/ai-resilient-roles]] for why strong fundamentals stay valuable as tools change
