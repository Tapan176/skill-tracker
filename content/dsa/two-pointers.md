---
title: "Two pointers"
summary: "Using two indices that move through an array or string to replace nested loops: opposite-ends scans on sorted data, fast and slow pointers, merging, 3Sum, container with most water and in-place deduplication."
parent: arrays-and-strings
order: 10
level: beginner
tags: [dsa, two-pointers, arrays, patterns]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/
  - https://leetcode.com/problems/3sum/
  - https://leetcode.com/problems/container-with-most-water/
  - https://leetcode.com/problems/remove-duplicates-from-sorted-array/
  - https://www.techinterviewhandbook.org/algorithms/array/
---

## TL;DR

The **two pointers** technique keeps two indices into a sequence and moves them according to a rule, so each element is visited a bounded number of times and an O(n^2) pair search becomes O(n). The three main shapes are: **opposite ends** moving inward (sorted pairs, palindromes, container with most water), **same direction** reader and writer (in-place removal, merging) and **fast and slow** (cycle and middle detection). The key is knowing why moving a pointer can never skip the answer.

## Explained simply

### The problem, before any jargon

Many array questions ask about pairs: "find two numbers that add up to 10", "find the two walls that hold the most water". The obvious approach checks every pair: the first element with every other, then the second with every other, and so on. For n elements that is about n times n / 2 checks. With 100,000 elements that is roughly 5 billion checks, far too slow.

The **two pointers** technique gets the same answer in a single pass: keep two positions in the array and move them by a rule, so each element is visited only a few times. What makes it safe is a proof that every element you walk past could never have been part of the answer.

### The picture to keep in your head

Picture a **hallway of doors** with numbers on them, sorted from smallest at one end to largest at the other. Two people stand in the hallway, one at each end. Each person is a **pointer**: an index into the array, usually named `l` (left) and `r` (right).

They want two doors whose numbers add to a target. They read their two numbers and add them:

- **Too small?** The person at the small end steps forward. Their door is so small that even paired with the biggest door still available (the one the right person is holding), it falls short. Pairing it with anything smaller would fall even shorter. So that door can be crossed off for good.
- **Too big?** By the same logic, the person at the big end steps back and crosses off their door.
- **Equal?** Found it.

Each step crosses off one door and nobody walks backwards, so the search ends within n - 1 steps. The reasoning "this element can never be in any answer, so it is safe to skip" is called a **pruning argument**. Every two-pointer solution needs one. The argument only works because the hallway is sorted: moving a pointer changes the sum in a direction you can predict. That predictability is called **monotonicity**.

There are three shapes of the technique:

1. **Opposite ends**: start at both ends and move inward (pair sums on sorted data, palindromes, container with most water).
2. **Same direction, reader and writer**: both start at the left. The **reader** looks at every element; the **writer** marks where the next element worth keeping goes. Everything before the writer is finished. Used for removing items from an array **in place** (without making a copy).
3. **Fast and slow**: one pointer moves one step at a time, the other two steps. Used on linked lists to find the middle or detect a loop.

### Step by step: two sum on a sorted array

Array `[1, 3, 4, 6, 8, 11]`, target 10. Indices 0 to 5.

| step | l | r | a[l] + a[r] | compare | move |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 5 | 1 + 11 = 12 | too big | r to 4 (11 crossed off) |
| 2 | 0 | 4 | 1 + 8 = 9 | too small | l to 1 (1 crossed off) |
| 3 | 1 | 4 | 3 + 8 = 11 | too big | r to 3 (8 crossed off) |
| 4 | 1 | 3 | 3 + 6 = 9 | too small | l to 2 (3 crossed off) |
| 5 | 2 | 3 | 4 + 6 = 10 | equal | answer: indices 2 and 3 |

Five steps instead of the 15 pairs a brute-force search would check. The loop runs `while l < r`, because a pair needs two different elements.

### Step by step: container with most water

Heights `[1, 8, 6, 2, 5, 4, 8, 3, 7]`. Two walls at positions l and r hold water up to the shorter wall, so the area is `min(h[l], h[r]) * (r - l)`.

Start with the widest container (l = 0, r = 8): heights 1 and 7, area 1 x 8 = 8. Moving the taller wall inward shrinks the width while the water level stays capped by the short wall, so every container that keeps the short wall is no better. Cross off the short wall: move l.

| l | r | heights | area | best | move |
| --- | --- | --- | --- | --- | --- |
| 0 | 8 | 1, 7 | 8 | 8 | l (1 is shorter) |
| 1 | 8 | 8, 7 | 7 x 7 = 49 | 49 | r (7 is shorter) |
| 1 | 7 | 8, 3 | 3 x 6 = 18 | 49 | r |
| 1 | 6 | 8, 8 | 8 x 5 = 40 | 49 | r (tie, either is fine) |
| 1 | 5 | 8, 4 | 16 | 49 | r |
| 1 | 4 | 8, 5 | 15 | 49 | r |
| 1 | 3 | 8, 2 | 4 | 49 | r |
| 1 | 2 | 8, 6 | 6 | 49 | stop next |

The answer is 49, found in 8 steps.

### Step by step: move zeroes with reader and writer

Array `[0, 1, 0, 3, 12]`. Goal: push zeros to the end, keep the other numbers in order, no copy. Writer `w` starts at 0. The reader goes through every index; whenever it finds a non-zero, it swaps it into position `w` and moves `w` forward.

- r = 0, value 0: skip. Array unchanged, w = 0.
- r = 1, value 1: swap positions 0 and 1, giving `[1, 0, 0, 3, 12]`, w = 1.
- r = 2, value 0: skip.
- r = 3, value 3: swap positions 1 and 3, giving `[1, 3, 0, 0, 12]`, w = 2.
- r = 4, value 12: swap positions 2 and 4, giving `[1, 3, 12, 0, 0]`, w = 3.

The writer is never ahead of the reader, so nothing unread is overwritten.

### Extending to three numbers

For "find all triples that sum to 0" (3Sum), sort once, then fix the first number and run the opposite-ends search on everything to its right. That is n searches of n steps each, O(n^2), instead of the O(n^3) of checking every triple. To avoid listing the same triple twice, skip over repeated values.

### Pointers or hashing

Sorting loses original positions. If the question wants original indices on unsorted data, use a hash map instead.

### How to spot it

- The array is sorted, or sorting it would not lose anything you need.
- You need a pair, triple or split point that satisfies a sum or comparison.
- You must change an array in place with no extra memory.
- You compare items from both ends (palindromes, reversing).
- You merge two sorted lists.
- You can say, for each move, which way the sum, area or distance changes. If you cannot, look at a sliding window or a hash map instead.

## Core idea

### When it applies

Look for these signals:

- The input is **sorted** (or you can sort it) and you need a pair, triple or partition.
- You must modify an array **in place** with O(1) extra space.
- You compare elements from both ends (palindromes, reversing).
- You need to merge or intersect two sorted sequences.
- A linked list needs the middle or a cycle check (see [[linked-lists]]).

### Shape 1: opposite ends

Start `left = 0`, `right = n - 1`, and move them toward each other. The correctness argument is a **pruning argument**: when you move a pointer you must be able to prove that no valid answer involves the element you discard.

Sorted two-sum: if `a[l] + a[r] < target`, then `a[l]` paired with any element at or left of `r` is even smaller (the array is sorted), so `a[l]` cannot be part of any answer with the remaining candidates; advance `l`. If the sum is larger, symmetrically discard `a[r]`. Each step discards one element, so the loop runs at most `n - 1` times.

```mermaid
flowchart LR
  S["l=0, r=n-1"] --> C{"a[l] + a[r] vs target"}
  C -->|"equal"| F["found"]
  C -->|"too small"| L["l += 1"]
  C -->|"too big"| R["r -= 1"]
  L --> C
  R --> C
```

### Shape 2: same direction (reader and writer)

Both pointers start at the left. The **fast** or **read** pointer scans every element; the **slow** or **write** pointer marks the next position for a kept element. Use it for "remove duplicates", "move zeroes", "remove element" and partitioning (Dutch national flag uses three pointers). Invariant: everything before `write` is final.

Merging two sorted arrays also uses same-direction pointers, one per array, advancing the smaller. When merging into an array that has spare space at its end, start from the back so you never overwrite unread values.

### Shape 3: fast and slow

In linked lists or sequences following "next" links, one pointer moves one step and the other two steps. When fast reaches the end, slow is at the middle; if there is a cycle, fast eventually laps slow (**Floyd's cycle detection**). The same idea applies to arrays used as implicit linked lists (find the duplicate number). Covered in depth in [[linked-lists]].

### Choosing between hashing, sorting plus pointers, and brute force

| Approach | Time | Space | When |
| --- | --- | --- | --- |
| Brute force pairs | O(n^2) | O(1) | tiny n |
| Hash set / map | O(n) | O(n) | unsorted data, need indices of original positions |
| Sort + two pointers | O(n log n) | O(1) to O(n) | memory limits, or when ordering helps, or triples |

Sorting destroys original indices. If the problem asks for original indices (two-sum) a hash map is simpler; if it asks for values or counts (3Sum values, pair counts), sorting and two pointers works.

### Reducing k-sum

For 3Sum, sort once, fix the first element `i`, and run opposite-end two pointers on the suffix for target `-nums[i]`. That is O(n^2), improving on O(n^3). For 4Sum, add another outer loop (O(n^3)). To skip duplicate triples, skip equal values for `i`, and after finding a triple, skip equal values for `l` and `r`.

### Container with most water

Given heights `h`, the area of a container between indices `l` and `r` is `min(h[l], h[r]) * (r - l)`. Start with the widest container. Moving the taller wall inward can only shrink the width and cannot increase the min (the shorter wall still limits it), so the only move that might help is moving the **shorter** wall. That is the pruning argument: discard the shorter wall, because every container using it with a narrower width is no better.

## Example

### Example 1: two sum on a sorted array

```python
def two_sum_sorted(a: list[int], target: int) -> list[int]:
    l, r = 0, len(a) - 1
    while l < r:
        s = a[l] + a[r]
        if s == target:
            return [l, r]
        if s < target:
            l += 1            # need a bigger sum
        else:
            r -= 1            # need a smaller sum
    return []

print(two_sum_sorted([1, 3, 4, 6, 8, 11], 10))   # [2, 3] (4 + 6)
```

```ts
function twoSumSorted(a: number[], target: number): number[] {
  let l = 0, r = a.length - 1;
  while (l < r) {
    const s = a[l] + a[r];
    if (s === target) return [l, r];
    if (s < target) l++; else r--;
  }
  return [];
}
```

Time O(n), space O(1).

### Example 2: 3Sum without duplicate triples

```python
def three_sum(nums: list[int]) -> list[list[int]]:
    nums.sort()
    out = []
    for i in range(len(nums) - 2):
        if nums[i] > 0:
            break                              # sorted: no way to reach 0
        if i > 0 and nums[i] == nums[i - 1]:
            continue                           # skip duplicate first elements
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s < 0:
                l += 1
            elif s > 0:
                r -= 1
            else:
                out.append([nums[i], nums[l], nums[r]])
                l += 1; r -= 1
                while l < r and nums[l] == nums[l - 1]:
                    l += 1                     # skip duplicate second elements
    return out

print(three_sum([-1, 0, 1, 2, -1, -4]))   # [[-1, -1, 2], [-1, 0, 1]]
```

```ts
function threeSum(nums: number[]): number[][] {
  nums.sort((a, b) => a - b);               // numeric sort, not the default string sort
  const out: number[][] = [];
  for (let i = 0; i < nums.length - 2; i++) {
    if (nums[i] > 0) break;
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let l = i + 1, r = nums.length - 1;
    while (l < r) {
      const s = nums[i] + nums[l] + nums[r];
      if (s < 0) l++;
      else if (s > 0) r--;
      else {
        out.push([nums[i], nums[l], nums[r]]);
        l++; r--;
        while (l < r && nums[l] === nums[l - 1]) l++;
      }
    }
  }
  return out;
}
```

Time O(n^2) (sort is O(n log n), dominated), space O(1) extra beyond output and sort.

### Example 3: container with most water

```python
def max_area(h: list[int]) -> int:
    l, r, best = 0, len(h) - 1, 0
    while l < r:
        best = max(best, min(h[l], h[r]) * (r - l))
        if h[l] < h[r]:
            l += 1            # shorter wall limits area; move it
        else:
            r -= 1
    return best

print(max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]))   # 49
```

Time O(n), space O(1).

### Example 4: move zeroes (reader and writer) and merge sorted arrays

```python
def move_zeroes(a: list[int]) -> None:
    w = 0
    for r in range(len(a)):
        if a[r] != 0:
            a[w], a[r] = a[r], a[w]   # swap keeps relative order of non-zeros
            w += 1

def merge(a: list[int], m: int, b: list[int], n: int) -> None:
    # a has length m + n; first m entries valid. Fill from the back.
    i, j, k = m - 1, n - 1, m + n - 1
    while j >= 0:
        if i >= 0 and a[i] > b[j]:
            a[k] = a[i]; i -= 1
        else:
            a[k] = b[j]; j -= 1
        k -= 1

x = [0, 1, 0, 3, 12]
move_zeroes(x); print(x)               # [1, 3, 12, 0, 0]
a = [1, 2, 3, 0, 0, 0]
merge(a, 3, [2, 5, 6], 3); print(a)    # [1, 2, 2, 3, 5, 6]
```

Both are O(n) time, O(1) space.

## Pitfalls

- **Using it on unsorted data without justification.** The pruning argument for pair sums relies on sorted order. On unsorted input, sort first or use [[hashing]].
- **Wrong loop condition.** `while l < r` versus `l <= r` matters: a pair needs two distinct elements, while palindrome checks and binary search style loops differ. Reason about the single-element case.
- **Duplicate handling in 3Sum.** Skipping duplicates only for `i` still yields repeated triples; also skip after finding a match. Avoid `set` of tuples as a lazy workaround in an interview because it hides this skill.
- **Sorting destroys indices.** If you need original indices, store `(value, index)` pairs before sorting or use a hash map.
- **JavaScript default sort is lexicographic.** `[10, 9, 1].sort()` gives `[1, 10, 9]`; always pass `(a, b) => a - b`.
- **Overwriting unread data.** In merge-in-place, start from the end; in removal, the write index must never pass the read index.
- **Moving the wrong pointer.** For container with most water, moving the taller wall is wrong; derive which pointer to move from the argument, not from habit.
- **Integer overflow** when summing large values in fixed-width languages; use wider types.

> **Note:** Two pointers on a **sorted** array relies on monotonicity: moving a pointer changes the quantity in a known direction. If you cannot state which way the sum, area or distance changes when a pointer moves, the technique probably does not apply, and [[sliding-window]] or [[hashing]] may fit better.

## Revision questions

<details>
<summary>Why does the opposite-ends two-pointer solution to sorted two-sum never miss an answer?</summary>

When the sum a[l] + a[r] is less than the target, a[l] paired with any element at index r or lower gives a sum no larger than the current one, so a[l] cannot be in any solution among the remaining elements and can be discarded by advancing l. The symmetric argument discards a[r] when the sum is too large. Each step discards one candidate, so the search is O(n) and exhaustive.

</details>

<details>
<summary>Solve 3Sum in better than O(n^3). How do you avoid duplicate triples?</summary>

Sort the array, fix each first element nums[i], and use opposite-end pointers on the rest to find pairs summing to the negation, for O(n^2) total. Skip i when it equals the previous value, and after recording a triple, advance l and r past equal values. Optionally break when nums[i] is positive since remaining values cannot sum to zero.

</details>

<details>
<summary>In container with most water, why do you move the shorter wall?</summary>

The area is min of the two heights times the width. With the current pair, any container that keeps the shorter wall and shrinks the width has height at most that shorter wall and smaller width, so it is no better. Therefore the shorter wall can be discarded safely, while moving the taller wall can never improve the limiting height.

</details>

<details>
<summary>How do you remove duplicates from a sorted array in place in O(1) space?</summary>

Use a read pointer scanning every element and a write pointer for the next slot to fill. Copy a[read] to a[write] only when it differs from the last kept element a[write - 1], then increment write. The result is the first write elements, in O(n) time. The invariant is that everything before write has no duplicates.

</details>

<details>
<summary>When would you choose a hash map over sort plus two pointers for a pair-sum problem?</summary>

Use a hash map when the data is unsorted and you must return original indices or cannot afford the O(n log n) sort, accepting O(n) extra space. Use sort plus two pointers when memory is tight, when you only need values or counts, or when extending to k-sum, where the sorted structure makes duplicate skipping and pruning easy.

</details>

<details>
<summary>How do fast and slow pointers find the middle of a list or detect a cycle?</summary>

Move slow by one node and fast by two. When fast reaches the end, slow is at the middle (second middle for even length). If there is a cycle, fast catches slow inside it because their gap changes by one each step, so they must meet; resetting one pointer to the head and moving both at speed one finds the cycle entry.

</details>

## Related

- [[arrays-and-strings]] for in-place operations and indexing
- [[sliding-window]] for the contiguous-range cousin of two pointers
- [[hashing]] for the unsorted pair-sum alternative
- [[linked-lists]] for fast and slow pointers on nodes
- [[sorting-algorithms]] for the preprocessing step and stability
- [[binary-search]] for another way to exploit sorted order
- [[greedy-algorithms]] for the pruning arguments behind many pointer moves
- [[dsa-interview-patterns]] for where this fits among all patterns
