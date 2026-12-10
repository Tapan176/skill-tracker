---
title: "How to solve coding interview problems"
summary: "A repeatable loop for any coding problem: clarify, work examples, brute force, optimise, code, test. Plus how input size constraints point to the target complexity and the likely pattern."
parent: null
order: 10
level: beginner
tags: [dsa, interviews, problem-solving, complexity]
updated: 2026-12-09
sources:
  - https://www.techinterviewhandbook.org/coding-interview/
  - https://leetcode.com/explore/interview/card/leetcodes-interview-crash-course-data-structures-and-algorithms/
  - https://www.crackingthecodinginterview.com/
  - https://www.interviewcake.com/coding-interview-tips
---

## TL;DR

Interviewers grade your **process** as much as your final code. Use the same loop every time: clarify the problem, work through examples, state a brute force, find the bottleneck, optimise using a known pattern, code it cleanly, then test by hand. The input size in the constraints tells you which time complexity is acceptable, and that narrows the candidate patterns quickly.

## Explained simply

### The problem, before any jargon

In a coding interview you get a problem you have probably never seen, a blank editor and about 45 minutes, while someone watches. The most common way to fail is not a lack of knowledge. It is starting to type too early, getting stuck halfway, and going silent. The interviewer then has nothing to grade: no reasoning, no working code, no sign of how you would behave on a real team.

The fix is to follow the same routine for every problem, so you always know what to do next, even when you do not yet know the answer. Interviewers grade that **process** (how you clarify, reason, recover and test) almost as much as the final code.

### The picture to keep in your head

Think of a coding problem as a locked door.

- **Clarify**: read the sign on the door before touching it. In code terms you pin down the **contract**: the exact inputs, outputs and rules. Can the array be empty? Return an index or a value? What if there is no answer?
- **Examples**: try keys you already own on doors like this one. You write small inputs and their correct outputs, including an **edge case**: an unusual input such as an empty list, one element, or all values equal. Solving one example by hand often shows you the algorithm.
- **Brute force**: try every key on the ring. It is slow, but it proves the door can be opened and gives you a fallback. A **brute force** solution is the simplest correct approach, however slow.
- **Optimise**: ask "why did that take so long?" The step that wastes the most time is the **bottleneck**. Here you realise you could sort the keys by shape first. In code you remove the bottleneck with a known **pattern**, a standard technique such as a hash map, two pointers or a sliding window.
- **Code**: turn the agreed plan into clean code, explaining as you go.
- **Test**: try the handle before walking away. You **dry run** your code: follow it line by line on a small input, tracking every variable.

Running time is described with **Big-O notation**, which says how the work grows with the input size `n`. O(n) means work grows in step with `n`; O(n^2) means doubling the input roughly quadruples the work.

### Step by step: a pair that sums to a target

Problem: given an array of integers and a target, return the indices of two numbers that add up to the target. Use `nums = [3, 8, 4, 6]`, `target = 10`.

1. **Clarify.** Is there always exactly one answer? (Say yes.) Can I use the same element twice? (No.) Return indices, not values.
2. **Examples.** `[3, 8, 4, 6]`, 10 gives `[2, 3]` (4 + 6). Tiny: `[5, 5]`, 10 gives `[0, 1]`. Edge: negatives, `[-1, 11]`, 10 gives `[0, 1]`.
3. **Brute force.** Check every pair:

| Pair checked | Sum | Match? |
| --- | --- | --- |
| 3 + 8 | 11 | no |
| 3 + 4 | 7 | no |
| 3 + 6 | 9 | no |
| 8 + 4 | 12 | no |
| 8 + 6 | 14 | no |
| 4 + 6 | 10 | yes, return `[2, 3]` |

   With `n` numbers there are about n^2 / 2 pairs, so this is O(n^2). Say that out loud.
4. **Find the bottleneck.** "For each number, I search the rest of the array for its partner." The partner is always `target - number`, so the real question is "have I already seen this value?"
5. **Optimise.** Keep a hash map from value to index. For each number, check whether its partner is already in the map; if not, store the number.

| i | nums[i] | Partner needed | Map before | Found? |
| --- | --- | --- | --- | --- |
| 0 | 3 | 7 | {} | no, store 3:0 |
| 1 | 8 | 2 | {3:0} | no, store 8:1 |
| 2 | 4 | 6 | {3:0, 8:1} | no, store 4:2 |
| 3 | 6 | 4 | {3:0, 8:1, 4:2} | yes, return `[2, 3]` |

   One pass, each lookup O(1) on average, so O(n) time and O(n) extra space. You traded memory for speed.
6. **Code** it only after the interviewer agrees with this plan and its complexity.
7. **Test** by dry running the table above on your code, then the `[5, 5]` case: at i = 1 the partner 5 is already stored at index 0, so it returns `[0, 1]` and does not reuse the same element.

### Let the input size tell you the target speed

Problems state limits on `n`, and those limits hint at how fast the solution must be. A common rule of thumb is about 10^8 simple operations per second in a compiled language (fewer in Python). So:

- n up to about 20: exponential ideas such as trying all subsets (O(2^n)) can work.
- n up to about 5,000: O(n^2), such as a double loop, is fine.
- n up to 10^5 or 10^6: you need O(n log n) (sorting, heaps, binary search) or O(n). An O(n^2) solution would be about 10^10 steps, far too slow.
- n up to 10^9 or more: only O(log n) or O(1) work, such as binary search or a formula.

If a problem says "up to 100,000 numbers", you already know the double loop is out, before you have thought about anything else.

### Clues in the wording

The problem text often names the tool. "Sorted array, find a pair" suggests two pointers or binary search. "Longest contiguous subarray" suggests a sliding window. "Count occurrences" or "seen before" suggests a hash map. "Top k" suggests a heap. "All combinations" suggests backtracking. "Prerequisites" suggests topological sort. Treat these as hints to test, not rules.

### When you get stuck

Say so, and narrate the checklist: "My brute force is O(n^2) because I rescan the rest for each element. Am I recomputing something I could cache? Is there structure I have not used, like sorted input? Could I remember what I have already seen?" This turns silence into visible reasoning, and interviewers often give a nudge when they can see where you are.

### How you will use this

- Every practice problem: run all six steps, even on easy ones, until the routine is automatic.
- Before coding: always state the brute force and its Big-O, then the bottleneck.
- Reading constraints: map `n` to a target complexity first, then pick patterns that fit it.
- Before saying "done": dry run on your smallest example and one edge case, watching for off-by-one errors in loop bounds and for empty input.
- In mock interviews: practise talking continuously; silence is the most common way to lose points.

## Core idea

### Why a loop matters

Most people fail coding interviews not because they lack knowledge but because they start typing too early, get stuck, and then go silent. A fixed routine gives you something to do when you are stuck. A common version is called **UMPIRE** (Understand, Match, Plan, Implement, Review, Evaluate). This note uses six plain steps that map onto it.

```mermaid
flowchart LR
  A["1 Clarify"] --> B["2 Examples"]
  B --> C["3 Brute force"]
  C --> D["4 Optimise"]
  D --> E["5 Code"]
  E --> F["6 Test"]
  F -->|"bug found"| E
  D -->|"stuck"| C
```

### Step 1: Clarify (Understand)

Restate the problem in your own words, then ask questions until the **contract** is exact. The contract is the precise definition of inputs, outputs and rules. Typical questions:

- Input type and size: array of ints? Can it be empty? Can it contain negatives, duplicates, zeros?
- Output: return the value, the index, or all solutions? What if there is no answer (return -1, empty list, raise)?
- Is the input sorted? Is it mutable, or must I leave it untouched?
- Is extra memory allowed? Are there time limits that hint at the target?
- For strings: ASCII or Unicode? Case sensitive?

Asking is not a weakness. It shows you would ask a product manager the same thing before building.

### Step 2: Examples

Write at least three examples: a normal case, a tiny case, and an **edge case** (empty input, single element, all equal, maximum values, duplicates). Work one example by hand and notice what **you** do. The manual procedure you follow is often the algorithm.

### Step 3: Brute force

State the simplest correct solution, even if it is slow, and give its complexity. This does three things: it proves you understand the problem, it gives you a fallback if you run out of time, and it exposes the **bottleneck**, the part that repeats work or scans too much. Example: for "find two numbers summing to a target", brute force checks every pair in O(n^2); the bottleneck is "for each number, I search the rest of the array for its partner".

### Step 4: Optimise

Ask what the bottleneck is and which tool removes it. Useful questions:

- Am I **re-computing** something? Cache it (hash map, memoisation, prefix sums).
- Am I **searching** something repeatedly? Sort it, or use a hash set or binary search.
- Is there **structure** I have not used (sorted, bounded values, small alphabet, tree property)?
- Can I **trade space for time** or the reverse?
- Can I do one pass instead of two?
- Can I reduce to a known problem (shortest path, topological order, interval merging)?

### Step 5: Code

Pick a language you are fluent in. Write small, named helper functions rather than one giant block. Use meaningful variable names. Narrate as you write. Do not write code until the interviewer agrees with the approach and you have stated its complexity.

### Step 6: Test

Do not say "I think it works." Dry run your code on your smallest example, then on one edge case, tracking variable values line by line. Look for **off-by-one** errors (loop bounds, `<` vs `<=`), empty inputs, and integer overflow in languages with fixed-width ints. Fix bugs calmly; finding your own bug is a positive signal.

### Reading constraints: size to target complexity

Typical coding platforms and interviews assume roughly 10^8 simple operations per second in compiled languages (fewer in Python, often about 10^7 to 10^8 depending on the operation). This is a rule of thumb, not a guarantee. If the input has `n` elements, use this table to guess the intended complexity.

| Max n | Target complexity | Typical algorithms |
| --- | --- | --- |
| up to ~10 | O(n!) | permutations, brute-force backtracking |
| up to ~20 to 25 | O(2^n) | subsets, bitmask DP, backtracking |
| up to ~500 | O(n^3) | Floyd-Warshall, triple loop DP |
| up to ~5,000 | O(n^2) | pair loops, 2D DP (edit distance) |
| up to ~10^5 to 10^6 | O(n log n) | sorting, heap, binary search, segment tree |
| up to ~10^6 to 10^7 | O(n) | one pass, hash map, two pointers, sliding window |
| up to 10^9 or more | O(log n) or O(1) | binary search, math formula, fast power |

### Signals to patterns

The wording of a problem often names the tool. Treat these as hints, not rules; the complete map lives in [[dsa-interview-patterns]].

| Signal in the problem | Candidate pattern |
| --- | --- |
| Sorted array, find pair or triple | [[two-pointers]], [[binary-search]] |
| Longest or shortest contiguous subarray or substring | [[sliding-window]], [[prefix-sums]] |
| "Count occurrences", "duplicates", "lookup" | [[hashing]] |
| Next greater or smaller element | [[monotonic-stack-queue]] |
| Top k, k-th largest, running median | [[heaps-priority-queues]] |
| All combinations, permutations, subsets | [[recursion-and-backtracking]] |
| Min or max over choices with overlapping subproblems | [[dynamic-programming]] |
| Shortest path in grid or graph | [[graphs-basics]] BFS, [[shortest-paths]] |
| Dependencies, ordering, prerequisites | [[topological-sort]] |
| Connected groups, merging sets | [[union-find]] |
| Intervals, schedules | [[intervals]] |
| Minimise or maximise answer, monotonic yes/no check | [[binary-search]] on answer |

## Example

### Worked loop: first non-repeating character

Problem: given a string `s`, return the index of the first character that appears exactly once, or -1.

1. **Clarify:** lowercase English letters only? Yes. Empty string returns -1.
2. **Examples:** `"leetcode"` returns 0 (`l`). `"loveleetcode"` returns 2 (`v`). `"aabb"` returns -1. `""` returns -1.
3. **Brute force:** for each index, scan the whole string for another copy. O(n^2) time, O(1) space.
4. **Optimise:** the bottleneck is re-scanning to count. Count every character once with a hash map or a 26-slot array (O(n)), then scan again for the first with count 1 (O(n)). Total O(n) time, O(1) space because the alphabet is fixed at 26.

```python
from collections import Counter

def first_uniq_char(s: str) -> int:
    counts = Counter(s)            # pass 1: frequency of each character
    for i, ch in enumerate(s):     # pass 2: first index whose count is 1
        if counts[ch] == 1:
            return i
    return -1

assert first_uniq_char("leetcode") == 0
assert first_uniq_char("loveleetcode") == 2
assert first_uniq_char("aabb") == -1
assert first_uniq_char("") == -1
```

```ts
function firstUniqChar(s: string): number {
  const counts = new Map<string, number>();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1); // pass 1
  for (let i = 0; i < s.length; i++) {                           // pass 2
    if (counts.get(s[i]) === 1) return i;
  }
  return -1;
}
```

Complexity: time O(n), space O(k) where k is the alphabet size (26 here, so O(1)). Note that for arbitrary Unicode the space would be bounded by the number of distinct characters, up to O(n).

### Using the constraint table

Problem: "Given an array of up to 100,000 integers and a target, count subarrays whose sum equals the target."

- n = 10^5 rules out O(n^2) for typical limits (10^10 operations) and points at O(n) or O(n log n).
- "Subarray sum" plus "count" suggests [[prefix-sums]] with a hash map: store how many times each prefix sum has occurred; for each new prefix `p`, add the count of `p - target`. That is O(n) time and O(n) space.

### Talking through a stuck moment

When you are stuck, say it and use the checklist: "My brute force is O(n^2) because for each element I rescan the rest. Can I remember what I have already seen? A hash set could answer 'have I seen the complement' in O(1)." Narrating this converts silence into evidence of reasoning, and often the interviewer nudges you.

## Pitfalls

- **Coding before agreeing on an approach.** A wrong approach discovered after 20 minutes of code is the most expensive mistake. Get a nod on the idea and complexity first.
- **Skipping edge cases.** Empty input, single element, duplicates, negative numbers, and the maximum size break many otherwise-correct solutions. Name them in step 2, not after a failing test.
- **Jumping straight to the optimal solution you half remember.** If you cannot explain why it works, you cannot debug it. Starting from brute force is always acceptable.
- **Silence.** Interviewers cannot grade thoughts they cannot hear. Narrate trade-offs, even tentative ones.
- **Ignoring space complexity and recursion depth.** Say both time and space; a recursive solution on a skewed tree of 10^5 nodes can overflow the call stack in Python (default recursion limit is 1000).
- **Not testing.** Declaring done without a dry run hides off-by-one errors that you could have caught in a minute.
- **Memorising solutions instead of patterns.** Interviewers change constraints ("now the array is streaming", "now it is sorted"). Understand the pattern so you can adapt.

> **Note:** The 10^8 operations per second figure is a planning heuristic. Python is typically 10 to 100 times slower per basic operation than C++ or Java, so n around 10^5 with O(n log n) is comfortable, while a nested O(n^2) loop at n = 10^4 already risks timeouts. Always state the assumption rather than treating it as a law.

## Revision questions

<details>
<summary>What steps would you follow when you first see an unfamiliar coding problem in an interview?</summary>

Clarify the contract (inputs, outputs, edge cases, constraints), work concrete examples including an edge case, state a brute-force solution with its complexity, identify the bottleneck and optimise with a suitable pattern, agree on the approach with the interviewer, code it in small readable pieces, then dry-run it on examples and edge cases while analysing time and space.

</details>

<details>
<summary>The constraint says n can be up to 10^5. What does that tell you about the intended solution?</summary>

An O(n^2) approach would need about 10^10 operations, which is too slow. The intended solution is likely O(n) or O(n log n): sorting, a hash map, two pointers, a sliding window, a heap, or binary search. It rules out exhaustive approaches such as O(2^n) or O(n^3).

</details>

<details>
<summary>Why present a brute-force solution even when you already know a better one?</summary>

It proves you understand the problem, gives a correct baseline to compare against and test with, makes the bottleneck explicit so the optimisation is justified, and guarantees you have something working if time runs out. You can mention it in one sentence and move on quickly.

</details>

<details>
<summary>You are stuck on an optimisation. What do you do?</summary>

Say so, restate the bottleneck, and walk a checklist: am I recomputing something (cache or prefix sums)? searching repeatedly (sort, hash, binary search)? ignoring structure (sorted, small alphabet, bounded values)? Try a smaller example by hand, look for a known pattern from the problem's signals, and ask the interviewer for a hint if a minute of structured thinking does not help.

</details>

<details>
<summary>What is the difference between time complexity and the real running time you measure?</summary>

Complexity describes how the number of operations grows with input size, ignoring constants and lower-order terms. Real running time also depends on constants, language, memory locality and hardware. An O(n log n) algorithm with a large constant can lose to an O(n^2) one for small n, which is why complexity is used to choose between algorithms at scale and profiling is used to tune.

</details>

## Related

- [[big-o-complexity]] for the notation used throughout this note
- [[dsa-interview-patterns]] for the full signal-to-pattern cheat sheet and practice plan
- [[hashing]] for the most common brute-force-to-linear optimisation
- [[two-pointers]] and [[sliding-window]] for the main array patterns
- [[dynamic-programming]] for problems with overlapping subproblems
- [[python/performance]] for why Python needs smaller operation budgets
