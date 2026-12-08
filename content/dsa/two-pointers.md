---
title: "Two pointers"
summary: "Using two indices that move through an array or string to replace nested loops: opposite-ends scans on sorted data, fast and slow pointers, merging, 3Sum, container with most water and in-place deduplication."
parent: arrays-and-strings
order: 10
level: beginner
tags: [dsa, two-pointers, arrays, patterns]
updated: 2026-12-08
sources:
  - https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/
  - https://leetcode.com/problems/3sum/
  - https://leetcode.com/problems/container-with-most-water/
  - https://leetcode.com/problems/remove-duplicates-from-sorted-array/
  - https://www.techinterviewhandbook.org/algorithms/array/
---

## TL;DR

The **two pointers** technique keeps two indices into a sequence and moves them according to a rule, so each element is visited a bounded number of times and an O(n^2) pair search becomes O(n). The three main shapes are: **opposite ends** moving inward (sorted pairs, palindromes, container with most water), **same direction** reader and writer (in-place removal, merging) and **fast and slow** (cycle and middle detection). The key is knowing why moving a pointer can never skip the answer.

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

## Explained simply

Two people search a long hallway of numbered doors for two doors whose numbers add to 100. They start at opposite ends of a hallway ordered from small to large. If the two numbers they hold add to less than 100, the person at the small end must move forward (that door's number is too small to work with any remaining partner). If the sum is too large, the person at the large end steps back. They never retrace steps and meet in the middle after at most one pass.

For in-place cleanup, picture one person reading a list and another writing a clean copy on the same page, always behind or level with the reader so nothing unread is erased.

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
