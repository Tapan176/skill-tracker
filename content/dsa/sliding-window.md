---
title: "Sliding window"
summary: "Maintaining a moving range over an array or string to answer subarray and substring questions in O(n): fixed windows, variable windows that expand and shrink, longest substring without repeats and minimum window substring."
parent: arrays-and-strings
order: 20
level: intermediate
tags: [dsa, sliding-window, arrays, strings]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/longest-substring-without-repeating-characters/
  - https://leetcode.com/problems/minimum-window-substring/
  - https://leetcode.com/problems/maximum-average-subarray-i/
  - https://www.techinterviewhandbook.org/algorithms/string/
---

## TL;DR

A **sliding window** is a contiguous range `[left, right]` over an array or string that you grow on the right and shrink on the left, updating a running summary (sum, counts) instead of recomputing it. It turns many O(n^2) "best contiguous subarray or substring" problems into O(n), because each index enters and leaves the window at most once. There are two kinds: **fixed-size** windows (size `k`) and **variable-size** windows (expand until a condition breaks or holds, then shrink).

## Explained simply

### The problem, before any jargon

Many interview questions ask about a **contiguous** piece of a list or a string: "the biggest sum of 3 neighbouring numbers", "the longest stretch of letters with no repeats", "the shortest piece of text that contains certain letters". The obvious solution is to try every possible start and end, and for each pair recompute the answer from scratch. For a list of n items that is about n times n pairs, and each pair may cost another n to check. Slow.

The waste is easy to see: two neighbouring pieces overlap almost completely. If you already know the sum of items 0 to 2, the sum of items 1 to 3 is that sum, minus item 0, plus item 3. You do not need to add everything up again. The **sliding window** idea is to keep one piece in hand and update it a little at a time as you move along.

### The picture to keep in your head

Picture a long strip of paper with letters or numbers on it, and a **picture frame** you can place over part of it. Only what is inside the frame counts.

- The frame has a **left edge** and a **right edge** (the two pointers, usually called `left` and `right`). Everything between them, inclusive, is the **window**.
- Moving the right edge forward lets one new item in. Moving the left edge forward pushes one item out.
- Next to the frame is a small **notepad** (the **window state**): a running sum, or a tally of how many times each letter is inside. When an item enters or leaves, you update the notepad by one small step instead of re-reading the whole frame.
- Some questions use a frame of **fixed size** (always exactly `k` items wide). Others use a frame of **variable size** that stretches and shrinks to stay valid.

The key rule: the edges only ever move forward, never back. So the frame crosses the strip once, which is why the total work is proportional to n, written O(n).

Where the analogy breaks: a real frame can be slid anywhere, but here the trick only works when moving an edge has a predictable effect (letting an item in pushes you toward "invalid" or "valid", never the other way). With negative numbers and a sum goal that predictability disappears.

### Step by step: a fixed window of size 3

Question: in `[2, 1, 5, 1, 3, 2]`, what is the largest sum of 3 neighbouring numbers?

1. Fill the frame with the first 3 items: 2 + 1 + 5 = 8. Best so far: 8.
2. Slide by one: the new item is 1, the item leaving is 2. Sum = 8 + 1 - 2 = 7.
3. Slide again: add 3, drop 1. Sum = 7 + 3 - 1 = 9. Best is now 9 (the items 5, 1, 3).
4. Slide again: add 2, drop 5. Sum = 9 + 2 - 5 = 6.
5. The frame touches the end of the list. The answer is 9.

Each slide cost two small arithmetic steps, no matter how big `k` is.

### Step by step: a stretchy window for "longest run with no repeated letter"

Question: in `"abcabcbb"`, how long is the longest piece with no letter twice? The notepad here is a map from each letter to the position where it was last seen. The rule: when the new letter at `right` was already seen at a position still inside the frame, drag `left` to just past that earlier position.

| right | letter | last seen (inside frame?) | left after | frame | length |
| --- | --- | --- | --- | --- | --- |
| 0 | a | no | 0 | a | 1 |
| 1 | b | no | 0 | ab | 2 |
| 2 | c | no | 0 | abc | 3 |
| 3 | a | yes, at 0 | 1 | bca | 3 |
| 4 | b | yes, at 1 | 2 | cab | 3 |
| 5 | c | yes, at 2 | 3 | abc | 3 |
| 6 | b | yes, at 4 | 5 | cb | 2 |
| 7 | b | yes, at 6 | 7 | b | 1 |

The best length seen is 3. Notice that `left` never moved backward. That is why the code checks that the old position is at least `left`: a letter seen long ago, outside the frame, must not drag the left edge back.

### Why a loop inside a loop is still fast

Variable-window code looks like a `for` loop with a `while` loop inside it, which usually means quadratic time. Here it does not. `right` moves forward at most n times, and `left` also moves forward at most n times in total, across the whole run. So the number of steps is at most about 2n. The inner loop is sometimes long, but only because earlier steps did little, and the total is bounded. This only holds if each add or remove on the notepad is O(1).

### Fixed or stretchy, grow or shrink

- **Longest valid piece:** grow `right` every step. If the frame becomes invalid, shrink from the left until it is valid again, then record the length.
- **Shortest valid piece:** grow `right` until the frame becomes valid, then shrink from the left while it stays valid, recording the length at each shrink.
- **Exactly k of something:** count "at most k" minus "at most k-1".

### How to spot it

- The question says subarray or substring (neighbouring items), not "any subset" or "subsequence".
- Words like longest, shortest, maximum sum of size `k`, "at most k distinct", "contains all of".
- You find yourself writing two nested loops where the inner loop recomputes something over a range that barely changed.
- The values are non-negative, or the condition gets worse in one direction as the frame grows. If negatives break that, look at [[prefix-sums]] instead.
- Related pointer patterns live in [[two-pointers]], and a frame that must report its maximum needs a [[monotonic-stack-queue]].

## Core idea

### When to use it

Signals:

- The answer is a **contiguous** subarray or substring (not a subsequence).
- Words such as longest, shortest, maximum sum of size `k`, "at most k distinct", "contains all characters of".
- The condition is **monotonic**: adding an element moves the window toward "invalid" (or valid), and removing one moves it back. Without monotonicity (for example arrays with negative numbers and a sum condition) the window cannot decide how to move, and [[prefix-sums]] with a hash map is the usual fix.

### Fixed-size window

Compute the first window of size `k`, then slide: add the new element on the right, remove the one that leaves on the left. Each step is O(1), so total O(n).

```mermaid
flowchart LR
  A["window [i, i+k-1]"] --> B["add a[i+k]"]
  B --> C["remove a[i]"]
  C --> D["window [i+1, i+k]"]
```

Examples: maximum sum of a subarray of size `k`, average of every window, number of vowels in every substring of length `k`, find all anagrams of a pattern (compare count maps of size 26).

### Variable-size window

Maintain `left` and `right`. The generic template:

```text
left = 0
for right in range(n):
    add s[right] to the window state
    while the window is invalid:        # (for "longest valid" problems)
        remove s[left] from the state
        left += 1
    update the answer using right - left + 1
```

For "shortest window that is valid", flip the logic: expand until valid, then in a `while valid` loop update the answer and shrink.

| Problem type | Outer move | Inner `while` | Answer updated |
| --- | --- | --- | --- |
| Longest valid | expand right | shrink while invalid | after the loop, every step |
| Shortest valid | expand right | shrink while valid | inside the loop |
| Count subarrays with at most k | expand right | shrink while more than k | add `right - left + 1` each step |

**Exactly k** problems use the identity `exactly(k) = atMost(k) - atMost(k - 1)`.

### Why it is O(n)

Both `left` and `right` only move forward, and each moves at most `n` times, even though there is a `while` inside a `for`. Total pointer movement is at most `2n` (see amortised analysis in [[big-o-complexity]]). The state update (add/remove an element) must itself be O(1), typically a running sum or a hash map of counts (see [[hashing]]) plus a counter for how many conditions are satisfied.

### Window state patterns

- **Sum:** a single integer.
- **Distinct count:** map char to count; when a count goes 0 to 1, distinct += 1; when 1 to 0, distinct -= 1.
- **Need/have:** for covering a target multiset, keep `need[ch]` counts and a `formed` counter of satisfied characters.
- **Last-seen index:** map char to latest index so `left` can jump forward directly.
- **Monotonic deque** for window maximum or minimum, see [[monotonic-stack-queue]].

## Example

### Example 1: maximum sum of a subarray of size k (fixed)

```python
def max_sum_k(a: list[int], k: int) -> int:
    window = sum(a[:k])               # first window
    best = window
    for i in range(k, len(a)):
        window += a[i] - a[i - k]     # add right, drop left
        best = max(best, window)
    return best

print(max_sum_k([2, 1, 5, 1, 3, 2], 3))   # 9 (5 + 1 + 3)
```

```ts
function maxSumK(a: number[], k: number): number {
  let window = 0;
  for (let i = 0; i < k; i++) window += a[i];
  let best = window;
  for (let i = k; i < a.length; i++) {
    window += a[i] - a[i - k];
    best = Math.max(best, window);
  }
  return best;
}
```

Time O(n), space O(1). Assumes `1 <= k <= n`.

### Example 2: longest substring without repeating characters (variable)

Keep a map of the last index at which each character was seen. When a character repeats inside the window, move `left` just past its previous occurrence.

```python
def length_of_longest_substring(s: str) -> int:
    last = {}                          # char -> most recent index
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:
            left = last[ch] + 1        # jump past the earlier duplicate
        last[ch] = right
        best = max(best, right - left + 1)
    return best

print(length_of_longest_substring("abcabcbb"))   # 3 ("abc")
print(length_of_longest_substring("bbbbb"))      # 1
print(length_of_longest_substring("pwwkew"))     # 3 ("wke")
```

```ts
function lengthOfLongestSubstring(s: string): number {
  const last = new Map<string, number>();
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    const prev = last.get(ch);
    if (prev !== undefined && prev >= left) left = prev + 1;
    last.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

Time O(n), space O(min(n, alphabet size)). The `last[ch] >= left` check is essential: an old occurrence outside the window must not move `left` backward.

### Example 3: minimum window substring (variable, shortest valid)

Given `s` and `t`, find the shortest substring of `s` containing every character of `t` with multiplicity.

```python
from collections import Counter

def min_window(s: str, t: str) -> str:
    need = Counter(t)
    missing = len(t)                   # characters still required (with multiplicity)
    left = 0
    best = (float("inf"), 0, 0)        # length, start, end
    for right, ch in enumerate(s):
        if need[ch] > 0:
            missing -= 1
        need[ch] -= 1                  # may go negative for surplus characters
        while missing == 0:            # window is valid: try to shrink
            if right - left + 1 < best[0]:
                best = (right - left + 1, left, right + 1)
            need[s[left]] += 1
            if need[s[left]] > 0:      # we removed a needed character
                missing += 1
            left += 1
    return "" if best[0] == float("inf") else s[best[1]:best[2]]

print(min_window("ADOBECODEBANC", "ABC"))   # "BANC"
```

```ts
function minWindow(s: string, t: string): string {
  const need = new Map<string, number>();
  for (const c of t) need.set(c, (need.get(c) ?? 0) + 1);
  let missing = t.length, left = 0;
  let bestLen = Infinity, bestStart = 0;
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if ((need.get(c) ?? 0) > 0) missing--;
    need.set(c, (need.get(c) ?? 0) - 1);
    while (missing === 0) {
      if (right - left + 1 < bestLen) { bestLen = right - left + 1; bestStart = left; }
      const l = s[left];
      need.set(l, need.get(l)! + 1);
      if (need.get(l)! > 0) missing++;
      left++;
    }
  }
  return bestLen === Infinity ? "" : s.slice(bestStart, bestStart + bestLen);
}
```

Time O(|s| + |t|), space O(alphabet). Trace for `ADOBECODEBANC`: first valid window is `ADOBEC` (length 6); shrinking and expanding eventually reaches `BANC` (length 4).

### Example 4: at most k distinct characters

```python
from collections import defaultdict

def longest_k_distinct(s: str, k: int) -> int:
    counts = defaultdict(int)
    left = best = 0
    for right, ch in enumerate(s):
        counts[ch] += 1
        while len(counts) > k:              # invalid: too many distinct
            counts[s[left]] -= 1
            if counts[s[left]] == 0:
                del counts[s[left]]         # keep len(counts) = distinct count
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_k_distinct("eceba", 2))   # 3 ("ece")
```

## Pitfalls

- **Using it with negative numbers and a sum condition.** If values can be negative, adding an element does not always increase the sum, so the monotonic shrink logic breaks. Use [[prefix-sums]] plus a hash map instead.
- **Forgetting to delete zero-count keys.** With `len(counts)` as the distinct count, zeros left in the map give wrong answers. Delete at zero, or track a separate counter.
- **Updating the answer at the wrong time.** For "longest valid" update after restoring validity; for "shortest valid" update inside the shrink loop while the window is still valid.
- **Moving `left` backward** when using last-seen indices. Always compare against the current `left`.
- **Off-by-one in window length.** The size of `[left, right]` is `right - left + 1`; for a half-open `[left, right)` it is `right - left`.
- **Assuming the inner `while` makes it quadratic.** It is amortised O(n) because `left` never moves backward.
- **Confusing subsequence with substring.** Sliding window needs contiguity; subsequences usually need DP.
- **Counting with multiplicity wrongly.** In minimum window substring, track missing characters with duplicates (`t = "AAB"` needs two `A`s).

> **Note:** For "count subarrays with exactly k distinct" or "exactly k odd numbers", a direct window is awkward. Compute `atMost(k) - atMost(k - 1)`, where each `atMost` is a standard variable window that adds `right - left + 1` per step.

## Revision questions

<details>
<summary>When does a sliding window apply, and when does it fail?</summary>

It applies to contiguous subarray or substring problems where adding an element monotonically pushes the window toward invalid (or valid), so you can decide deterministically whether to shrink. It fails when the condition is not monotonic, for example sums over arrays with negative numbers, or for subsequence problems. Prefix sums with a hash map or dynamic programming are the alternatives.

</details>

<details>
<summary>Why is a variable sliding window O(n) even though it has a loop inside a loop?</summary>

Both pointers only move forward and each is incremented at most n times, so the total work across all iterations of the inner while loop is at most n. The cost is amortised: the inner loop is long only if earlier iterations did little shrinking. This requires O(1) updates to the window state.

</details>

<details>
<summary>Solve longest substring without repeating characters in O(n).</summary>

Scan with a right pointer, store each character's last index in a map, and when the current character was last seen at an index at or after left, set left to that index plus one. Update the best length as right minus left plus one. Time is O(n); space is bounded by the alphabet size.

</details>

<details>
<summary>How does minimum window substring track whether the window covers t?</summary>

Keep a need count per character from t (with multiplicity) and a counter of how many required characters are still missing. Adding a character with positive need decreases missing; extra characters drive the count negative. When missing hits zero, the window is valid, so record it and shrink from the left, restoring the missing counter when a needed character leaves. Total O(|s| + |t|).

</details>

<details>
<summary>How would you count subarrays with exactly k distinct integers?</summary>

Use the identity exactly(k) = atMost(k) minus atMost(k-1). Each atMost(k) is a variable window that, for every right index, shrinks until at most k distinct values remain and then adds right minus left plus one, the number of valid subarrays ending at right. Both passes are O(n).

</details>

<details>
<summary>How would you adapt a window to find the maximum in every window of size k?</summary>

A running sum is not enough because the maximum cannot be updated in O(1) when the maximum leaves. Use a monotonic deque of indices whose values are decreasing; pop from the back while the new element is larger, pop from the front when its index leaves the window, and read the front as the max. Total O(n).

</details>

## Related

- [[arrays-and-strings]] for the structures the window slides over
- [[two-pointers]] for the opposite-end and read/write variants
- [[prefix-sums]] for subarray sums when negatives break the window
- [[hashing]] for the frequency maps used as window state
- [[monotonic-stack-queue]] for sliding window maximum
- [[dsa-interview-patterns]] for recognising when to reach for a window
- [[big-o-complexity]] for the amortised argument
