---
title: "Binary search"
summary: "Halving a search space each step: classic search, lower and upper bound, rotated arrays, and binary search on the answer (Koko bananas, ship capacity), with invariants that kill off-by-one errors."
parent: null
order: 70
level: intermediate
tags: [dsa, binary-search, searching]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/bisect.html
  - https://en.cppreference.com/w/cpp/algorithm/lower_bound
  - https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/
  - https://leetcode.com/problems/koko-eating-bananas/
  - https://leetcode.com/problems/search-in-rotated-sorted-array/
---

## TL;DR

**Binary search** finds a target in a **sorted** collection, or the boundary where a yes/no condition flips, by repeatedly discarding half of the remaining candidates. It runs in O(log n). The hard part is not the idea but the details: use a clear **invariant**, one consistent template (`lo`, `hi` with a defined meaning), and prefer the "first index where a predicate is true" formulation, which also solves lower/upper bound and "search on the answer space" problems.

## Explained simply

### The problem, before any jargon

You have a sorted list of a million numbers and want to know where 734,019 is, or whether it is there at all. Checking from the start, one by one, can take a million comparisons. That is called **linear search** and it ignores the most useful fact you have: the list is sorted.

Sorted order means that a single look in the middle tells you which half to throw away. Keep doing that and a million items need about 20 looks; a billion need about 30. That is **binary search**, and it costs **O(log n)**: the work grows with the number of times you can halve n, not with n itself.

The idea is simple. What trips people up are the details: whether to stop at `lo < hi` or `lo <= hi`, whether to move to `mid` or `mid + 1`. Those small choices cause most off-by-one bugs and infinite loops. The fix is to understand what the two boundary variables *mean* and keep that meaning true at every step.

### The picture to keep in your head

Think of looking up a word in a thick paper dictionary.

- The dictionary is sorted, so you open it near the middle. That page is **`mid`**.
- If the word you want comes later in the alphabet, every page before `mid`, and `mid` itself, can be ignored. If it comes earlier, ignore everything after. One look discards half the book.
- Your left thumb marks the first page still in play (**`lo`**) and your right thumb marks the end of the pages still in play (**`hi`**). The pages between your thumbs are the remaining **candidates**.
- What you keep true at every step is the **invariant**. Here: "if the word is in the book, it is between my thumbs".

Now a more useful way to see the same thing. Ask of every page: "is this page at or after my word?". The answers along the book look like `no no no no yes yes yes`. All the "no" answers come first, then all the "yes" answers. A yes/no question with that shape is a **monotonic predicate**, and binary search really finds the **first "yes"**: the exact boundary where the answer flips. Finding a value is just one case. "What is the smallest speed that is fast enough?" has the same shape (too slow, too slow, fast enough, fast enough) and is solved the same way.

### Step by step: first position of 2

List: `a = [1, 2, 2, 2, 5, 8]` (indices 0 to 5). Question: what is the first index where `a[i] >= 2`? This is called the **lower bound**. The template uses the **half-open** range `[lo, hi)`: `lo` is included, `hi` is not, and `hi = 6` (the length) means "no yes found".

Rules: compute `mid = lo + (hi - lo) // 2`. If the predicate is true at `mid`, `mid` might be the answer, so keep it: `hi = mid`. If false, `mid` and everything left of it are out: `lo = mid + 1`. Stop when `lo == hi`.

| Step | lo | hi | mid | a[mid] | a[mid] >= 2? | Action |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 6 | 3 | 2 | yes | hi = 3 |
| 2 | 0 | 3 | 1 | 2 | yes | hi = 1 |
| 3 | 0 | 1 | 0 | 1 | no | lo = 1 |
| end | 1 | 1 | | | | return 1 |

The answer is index 1. Running the same search with the predicate `a[i] > 2` returns 4 (the **upper bound**), so the number of 2s is 4 − 1 = 3. Searching for 3 with `>= 3` returns 4, which is where 3 would be inserted to keep the list sorted.

Why it never loops forever: `mid` is always strictly less than `hi`, so `hi = mid` shrinks the range, and `lo = mid + 1` shrinks it too. Why it is correct: everything left of `lo` is known "no", everything from `hi` onward is known "yes", and when the thumbs meet, that meeting point is the boundary.

### Searching for an answer instead of an item

Often there is no list to search at all. Example from the topic: Koko has banana piles `[3, 6, 7, 11]` and 8 hours. Each hour she eats up to `k` bananas from one pile. What is the slowest speed `k` that finishes in time?

A pile of `p` takes `ceil(p / k)` hours. Speeds from 1 to 11 (the biggest pile) are possible, and faster is never worse, so "can she finish at speed k?" goes `no ... no yes ... yes`. Write a small checking function, often called **`can(k)`** (a **feasibility check**), and look for the first yes:

1. `lo = 1`, `hi = 11`. `mid = 6`: hours = 1 + 1 + 2 + 2 = 6, which is at most 8, so yes. `hi = 6`.
2. `mid = 3`: hours = 1 + 2 + 3 + 4 = 10, too many. `lo = 4`.
3. `mid = 5`: hours = 1 + 2 + 2 + 3 = 8, yes. `hi = 5`.
4. `mid = 4`: hours = 1 + 2 + 2 + 3 = 8, yes. `hi = 4`.
5. `lo == hi == 4`. Answer: 4 bananas per hour.

This pattern is called **search on the answer space**. The cost is one check per step, about log2 of the range of answers.

### The small details that matter

- Compute `mid` as `lo + (hi - lo) // 2`. In languages with fixed-size integers, `(lo + hi)` can overflow for huge arrays.
- Pick one template and keep it. The "first true" form above (`while lo < hi`, `hi = mid`, `lo = mid + 1`) handles exact search, lower and upper bounds, and answer-space problems. Mixing it with the classic `while lo <= hi` form is where bugs come from.
- If you ever write `lo = mid`, round `mid` up instead, or the range can stop shrinking.
- The predicate must really be monotonic. If the yes/no answers can go back and forth, binary search gives a wrong answer silently.

### How to spot it

- The input is sorted, or nearly sorted (sorted and then rotated around a point).
- The question asks for "first", "last", "minimum that works" or "maximum that works".
- The answer is a number in a known range, and checking a guess is easy while computing the answer directly is hard.
- The required time is O(log n), or O(n log n) with n up to about 100,000.
- Outside interviews: Python's `bisect`, database index lookups, and `git bisect` (finding which commit broke something by halving the history).

## Core idea

### Why it works

A sorted array has structure: if `a[mid] < target`, then everything at or left of `mid` is also `< target`, so the target (if present) is strictly to the right. One comparison eliminates half the candidates. After k steps at most `n / 2^k` candidates remain, so you need about `log2(n)` steps: 20 steps for a million items, 30 for a billion.

Binary search needs a **monotonic predicate**: a yes/no question `P(i)` over indices (or numbers) where all the "no" answers come first and all the "yes" answers come after (`F F F F T T T T`). Searching for a value in a sorted array is the special case `P(i) = a[i] >= target`. Recognising that your problem has such a predicate is the whole skill.

### The classic template

Search for `target` in sorted `a`; return its index or -1. Use a closed interval `[lo, hi]`.

```
lo = 0, hi = n - 1
while lo <= hi:
    mid = lo + (hi - lo) // 2
    if a[mid] == target: return mid
    if a[mid] < target: lo = mid + 1
    else: hi = mid - 1
return -1
```

**Invariant:** if the target exists, it lies within `[lo, hi]`. Each iteration either returns or shrinks the interval strictly (we move past `mid`), so the loop terminates. When `lo > hi` the interval is empty, so the target is absent.

Compute `mid = lo + (hi - lo) // 2`, not `(lo + hi) // 2`. In languages with fixed-width integers the sum can overflow; this was a famous bug in the JDK's `Arrays.binarySearch` for years. In Python and JavaScript numbers it does not overflow at normal sizes, but the habit is free.

### Lower bound and upper bound (first true)

Duplicates and "insertion point" questions need boundaries rather than equality:

- **Lower bound**: first index `i` with `a[i] >= x` (equals `bisect_left` in Python, `std::lower_bound` in C++). If all elements are smaller, the result is `n`.
- **Upper bound**: first index `i` with `a[i] > x` (`bisect_right`, `std::upper_bound`).
- Count of `x` = `upper_bound - lower_bound`. First and last occurrence follow: first = lower_bound (check equality), last = upper_bound - 1.

The robust template is the **half-open "first true"** search: the answer lies in `[lo, hi)` where `hi = n` means "none".

```
lo = 0, hi = n          # answer in [lo, hi]; hi = n means "no true found"
while lo < hi:
    mid = lo + (hi - lo) // 2
    if P(mid): hi = mid      # mid could be the answer, keep it
    else:      lo = mid + 1  # mid is false, discard it
return lo                    # first index where P is true (n if none)
```

**Invariant:** every index `< lo` has `P` false; every index `>= hi` has `P` true (with `n` treated as an imaginary true). The loop ends when `lo == hi`, which is exactly the boundary. There is no `mid + 1` / `mid - 1` guessing: you only ever do `hi = mid` or `lo = mid + 1`, and `mid < hi` always holds so the interval shrinks.

Use this one template for almost everything. Different templates (`while lo <= hi` versus `while lo < hi`, `hi = mid` versus `hi = mid - 1`) are not interchangeable; mixing them is the source of most off-by-one bugs and infinite loops. If you ever write `lo = mid` you must round `mid` up, or the loop can stall.

### Search on the answer space

Often the array you are searching does not exist. Instead you binary search over the **range of possible answers** and test each candidate with a **feasibility function** `can(x)`. If feasibility is monotonic (a larger capacity or speed never makes things harder), you can find the minimum feasible x with the "first true" template.

Recipe:

1. Define the answer variable (speed, capacity, distance, time).
2. Pick `lo` = smallest conceivable answer, `hi` = largest conceivable answer (a value that is certainly feasible).
3. Write `can(x)` as a simple greedy O(n) check.
4. Find the first x where `can(x)` is true.

Total cost: O(n log(range)).

```mermaid
flowchart TD
  A["Optimise a value x"] --> B{"Is feasibility monotonic in x?"}
  B -- yes --> C["Binary search x with can(x)"]
  B -- no --> D["Try DP, greedy or another approach"]
  C --> E["Greedy O(n) check per candidate"]
```

**Koko eating bananas.** Piles of bananas, `h` hours; Koko eats at `k` bananas/hour from one pile per hour. Find the minimum integer `k` finishing in `h` hours. `can(k)` = sum of `ceil(pile / k)` over piles `<= h`. Feasible for larger k, so monotonic. Range `[1, max(pile)]`.

**Capacity to ship packages within D days.** Packages in order; each day load until capacity is hit. `can(cap)` = greedily pack and count days `<= D`. Range `[max(weight), sum(weight)]`.

The same shape solves "split array largest sum", "minimum days to make bouquets", "aggressive cows" (maximise the minimum distance: use "last true" or flip the predicate) and square roots (`x*x <= n`).

### Rotated sorted arrays

A sorted array rotated at an unknown pivot, e.g. `[4,5,6,7,0,1,2]`. At least one half of any `[lo, hi]` window is sorted. At each step, decide which half is sorted by comparing `a[lo]` with `a[mid]`, then check whether the target lies in that sorted half.

```mermaid
flowchart TD
  M["compute mid"] --> E{"a[mid] == target?"}
  E -- yes --> R["return mid"]
  E -- no --> S{"a[lo] <= a[mid]?"}
  S -- "yes: left half sorted" --> L{"a[lo] <= target < a[mid]?"}
  S -- "no: right half sorted" --> RR{"a[mid] < target <= a[hi]?"}
  L -- yes --> GL["hi = mid - 1"]
  L -- no --> GR["lo = mid + 1"]
  RR -- yes --> GR
  RR -- no --> GL
```

To find the **minimum** of a rotated array (no duplicates), use the first-true template with predicate `a[i] <= a[n-1]`; the first index satisfying it is the pivot. With **duplicates** (`[2,2,2,0,2]`) the comparison `a[lo] == a[mid]` is ambiguous; the fix is to shrink `lo += 1` (or `hi -= 1`) in that case, which degrades the worst case to O(n).

### Other places binary search hides

- **Peak element** in a mountain array: predicate `a[i] > a[i+1]`.
- **Search in a 2D sorted matrix** (rows sorted, first of row > last of previous): treat as a flat array of `m*n` with `row = idx // n`, `col = idx % n`.
- **Median of two sorted arrays** in O(log(min(m, n))): binary search on the partition point.
- **Git bisect** and debugging "which commit broke it": binary search on history.
- **Floating-point answers**: loop a fixed number of iterations (for example 100) or until `hi - lo < eps` rather than comparing for equality.
- **Binary lifting / bit tricks**: a close cousin that builds an answer bit by bit.

### Complexity summary

| Variant | Time | Space |
| --- | --- | --- |
| Classic / bounds | O(log n) | O(1) |
| Search on answer | O(n log R) with R the answer range | O(1) |
| Rotated, no duplicates | O(log n) | O(1) |
| Rotated, with duplicates | O(n) worst case | O(1) |

## Example

### Lower bound and the first/last occurrence

```python
def lower_bound(a: list[int], x: int) -> int:
    lo, hi = 0, len(a)               # answer in [0, n]
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if a[mid] >= x:              # predicate: a[i] >= x
            hi = mid
        else:
            lo = mid + 1
    return lo

def upper_bound(a: list[int], x: int) -> int:
    lo, hi = 0, len(a)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if a[mid] > x:
            hi = mid
        else:
            lo = mid + 1
    return lo

a = [1, 2, 2, 2, 5, 8]
print(lower_bound(a, 2), upper_bound(a, 2))   # 1 4  -> three 2s
print(lower_bound(a, 3))                       # 4    -> insertion point
# Standard library equivalents: bisect.bisect_left / bisect.bisect_right
```

```ts
function lowerBound(a: number[], x: number): number {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (a[mid] >= x) hi = mid; else lo = mid + 1;
  }
  return lo;
}
const upperBound = (a: number[], x: number): number => lowerBound(a, x + 1); // integers only
```

Complexity: O(log n) time, O(1) space. The `upperBound` shortcut works only for integers; for general comparables write the `>` predicate version.

### Koko eating bananas (search on the answer)

```python
import math

def min_eating_speed(piles: list[int], h: int) -> int:
    def can(k: int) -> bool:
        return sum(math.ceil(p / k) for p in piles) <= h   # hours needed

    lo, hi = 1, max(piles)           # hi is always feasible (one pile per hour)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if can(mid):
            hi = mid                 # mid works; maybe something smaller does too
        else:
            lo = mid + 1             # too slow
    return lo

print(min_eating_speed([3, 6, 7, 11], 8))   # 4
```

```ts
function minEatingSpeed(piles: number[], h: number): number {
  const can = (k: number) =>
    piles.reduce((hours, p) => hours + Math.ceil(p / k), 0) <= h;
  let lo = 1, hi = Math.max(...piles);
  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (can(mid)) hi = mid; else lo = mid + 1;
  }
  return lo;
}
```

Complexity: O(n log M) time where M = max pile, O(1) extra space. For very large integers prefer integer ceiling `(p + k - 1) // k` over float division to avoid precision issues.

### Capacity to ship packages within D days

```python
def ship_within_days(weights: list[int], days: int) -> int:
    def can(cap: int) -> bool:
        used, load = 1, 0
        for w in weights:
            if load + w > cap:       # start a new day
                used += 1
                load = 0
            load += w
        return used <= days

    lo, hi = max(weights), sum(weights)    # cap must fit the heaviest package
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if can(mid): hi = mid
        else: lo = mid + 1
    return lo

print(ship_within_days([1,2,3,4,5,6,7,8,9,10], 5))   # 15
```

```ts
function shipWithinDays(weights: number[], days: number): number {
  const can = (cap: number): boolean => {
    let used = 1, load = 0;
    for (const w of weights) {
      if (load + w > cap) { used++; load = 0; }
      load += w;
    }
    return used <= days;
  };
  let lo = Math.max(...weights), hi = weights.reduce((a, b) => a + b, 0);
  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (can(mid)) hi = mid; else lo = mid + 1;
  }
  return lo;
}
```

Complexity: O(n log(sum)) time, O(1) space.

### Search in rotated sorted array (no duplicates)

```python
def search_rotated(a: list[int], target: int) -> int:
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if a[mid] == target:
            return mid
        if a[lo] <= a[mid]:                      # left half sorted
            if a[lo] <= target < a[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:                                    # right half sorted
            if a[mid] < target <= a[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1

print(search_rotated([4, 5, 6, 7, 0, 1, 2], 0))  # 4
```

```ts
function searchRotated(a: number[], target: number): number {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (a[mid] === target) return mid;
    if (a[lo] <= a[mid]) {
      if (a[lo] <= target && target < a[mid]) hi = mid - 1; else lo = mid + 1;
    } else {
      if (a[mid] < target && target <= a[hi]) lo = mid + 1; else hi = mid - 1;
    }
  }
  return -1;
}
```

Complexity: O(log n) time, O(1) space. This one deliberately uses the closed-interval template because it returns on equality.

## Pitfalls

- **Mixing templates.** `while lo <= hi` pairs with `hi = mid - 1`; `while lo < hi` pairs with `hi = mid`. Pick one and keep it. State the invariant in a comment.
- **Infinite loop with `lo = mid`.** With floor division `mid` can equal `lo`, so the interval never shrinks. Either use `lo = mid + 1` or round up (`mid = lo + (hi - lo + 1) // 2`) when using `lo = mid`.
- **Integer overflow** in `(lo + hi) / 2` in Java, C++, Go and similar. Use `lo + (hi - lo) / 2`. Also beware `-1 / 2` rounding differences (toward zero in many languages) when bounds can be negative.
- **Non-monotonic predicate.** Binary search on the answer silently returns garbage if feasibility is not monotonic. Prove it: "if x works, does x + 1 work?"
- **Wrong search range.** `hi` must be feasible and `lo` must not exclude the true answer (for ship capacity, `lo` is the heaviest package, not 1).
- **Equality checks in the wrong place.** For lower/upper bound do not return on `a[mid] == x`; that skips earlier duplicates.
- **Forgetting the array must be sorted** (and by the same ordering as your comparison). Searching a string array sorted case-insensitively with a case-sensitive compare fails.
- **Floating point:** equality loops never terminate; bound the iteration count or tolerance.

> **Note:** Interviewers often accept "binary search on the answer" only if you state why the predicate is monotonic. Say it explicitly: "if capacity c is enough, any capacity above c is also enough".

## Revision questions

<details>
<summary>What preconditions does binary search need, and what is its complexity?</summary>

The search space must be ordered so that a predicate flips from false to true exactly once (for example a sorted array and `a[i] >= x`). Each step halves the space, so it takes O(log n) time and O(1) space for the iterative version.

</details>

<details>
<summary>How do you find the first and last position of a value in a sorted array with duplicates?</summary>

First = lower_bound(x) (first index with `a[i] >= x`), checking `a[i] == x`. Last = upper_bound(x) - 1. Both are O(log n). In Python these are `bisect_left` and `bisect_right`.

</details>

<details>
<summary>Why compute `mid = lo + (hi - lo) / 2` rather than `(lo + hi) / 2`?</summary>

`lo + hi` can overflow a fixed-width integer when both are large, producing a negative mid and crashing or looping. The subtraction form cannot overflow. This bug existed in the JDK's binary search and mergesort for years.

</details>

<details>
<summary>Explain binary search on the answer using Koko eating bananas. Why does it work?</summary>

The unknown is the eating speed k. `can(k)` checks in O(n) whether sum of `ceil(pile / k)` fits in h hours. Feasibility is monotonic (faster is never worse), so find the smallest k in `[1, max(pile)]` with a first-true binary search. Total O(n log max(pile)).

</details>

<details>
<summary>How do you search a rotated sorted array in O(log n), and what breaks with duplicates?</summary>

At each step one half of `[lo, hi]` is sorted; identify it by comparing `a[lo]` and `a[mid]`, then check if the target is within that half. With duplicates, `a[lo] == a[mid]` does not tell which half is sorted, so you must shrink one bound by one, giving O(n) worst case.

</details>

<details>
<summary>How would you find the square root of an integer, rounded down, without `sqrt`?</summary>

Binary search for the largest `m` with `m * m <= n` over `[0, n]` (or `[0, min(n, 46341)]` for 32-bit ints). Use the first-true template on the predicate `(m + 1)^2 > n`. O(log n).

</details>

## Related

- [[sorting-algorithms]] since binary search requires sorted data
- [[arrays-and-strings]] for the sorted-array basics
- [[two-pointers]] for sorted-array problems solved without binary search
- [[heaps-priority-queues]] for another logarithmic structure
- [[greedy-algorithms]] since the feasibility check in search-on-answer is usually greedy
- [[binary-search-trees]] for binary search as a data structure
- [[python/collections-heapq-bisect]] for the `bisect` module
- [[dsa-interview-patterns]] for spotting binary search from problem wording
