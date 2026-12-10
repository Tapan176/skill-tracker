---
title: "Prefix sums and difference arrays"
summary: "Precompute cumulative sums to answer range-sum queries in O(1), count subarrays with a target sum using a hash map, extend to 2D grids, and use difference arrays to apply many range updates in O(1) each."
parent: arrays-and-strings
order: 30
level: intermediate
tags: [dsa, prefix-sum, difference-array, arrays]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/subarray-sum-equals-k/
  - https://leetcode.com/problems/range-sum-query-immutable/
  - https://leetcode.com/problems/range-sum-query-2d-immutable/
  - https://leetcode.com/problems/corporate-flight-bookings/
  - https://cp-algorithms.com/data_structures/sparse-table.html
---

## TL;DR

A **prefix sum** array stores running totals so that the sum of any range `[l, r]` is `prefix[r+1] - prefix[l]` in O(1) after O(n) preprocessing. Combined with a hash map of earlier prefix values it counts or finds subarrays with a target sum in O(n), even with negative numbers. A **difference array** is the inverse: it lets you add a value to a whole range in O(1) and rebuild the final array with one prefix-sum pass. The 2D version uses inclusion-exclusion.

## Explained simply

### The problem, before any jargon

You have a list of numbers, say daily sales `[3, 1, 4, 1, 5]`, and people keep asking questions like "what were total sales from day 1 to day 3?". The obvious answer is to add those days up each time. That is fine once, but if the list has a million entries and you get a hundred thousand questions, you are adding up the same numbers again and again.

The opposite problem also happens. Someone says "add 10 to every day from 1 to 3", then "add 5 to every day from 2 to 4", and so on, thousands of times. Editing every element in every range is slow.

**Prefix sums** solve the first problem: do one pass of work up front so every range question becomes a single subtraction. **Difference arrays** solve the second: record each range change with two small notes and apply them all at the end in one pass.

### The picture to keep in your head

Think of a car's **odometer**, the counter that shows total distance driven since the car was new.

- The **prefix sum** at position i is the odometer reading after the first i numbers. It is a running total. For `[3, 1, 4, 1, 5]` the readings are `0, 3, 4, 8, 9, 14`. The extra `0` at the start is the reading before you drove anywhere; it removes special cases.
- To know how far you drove between two points, you do not retrace the trip. You subtract the earlier reading from the later one. That is a **range sum query**: the sum of elements from index l to index r (both included) is `prefix[r + 1] - prefix[l]`.
- This only works because adding can be undone by subtracting. Operations with that property are called **invertible**. XOR works too. Minimum and maximum do not: knowing the smallest value so far and the smallest value up to an earlier point tells you nothing about the smallest value in between.

Now flip the picture for difference arrays. Imagine a bus with stops numbered 0 to 4. Instead of writing how many people are on board at every stop, the driver writes **change notes**: "+10 board at stop 1", "-10 get off at stop 4". That list of changes is a **difference array**. To learn how many people are on board at each stop, you replay the notes from the start and keep a running total, which is exactly a prefix sum. Prefix sums and difference arrays undo each other.

### Step by step: range sums on `[3, 1, 4, 1, 5]`

1. Start with `prefix = [0]`.
2. Walk the list, each time appending "last reading + this number":

| i | a[i] | new prefix entry |
| --- | --- | --- |
| 0 | 3 | 0 + 3 = 3 |
| 1 | 1 | 3 + 1 = 4 |
| 2 | 4 | 4 + 4 = 8 |
| 3 | 1 | 8 + 1 = 9 |
| 4 | 5 | 9 + 5 = 14 |

   So `prefix = [0, 3, 4, 8, 9, 14]`. This took one pass, O(n).
3. Query "sum of indices 1 to 3": `prefix[4] - prefix[1] = 9 - 3 = 6`. Check by hand: 1 + 4 + 1 = 6.
4. Query "sum of indices 0 to 4": `prefix[5] - prefix[0] = 14 - 0 = 14`. The leading zero is why a range starting at 0 needs no special case.

Every query is now one subtraction, O(1), no matter how long the range.

### Step by step: counting subarrays that sum to k

A harder question: "how many contiguous runs (subarrays) in `[2, 1, -1, 3, 1]` add up to exactly 3?". Because there are negative numbers, the usual "grow and shrink a window" trick fails (adding a number can make the sum smaller).

Use the odometer idea in reverse. A run from just after point i to point j sums to 3 exactly when `reading_j - reading_i = 3`, that is, when some earlier reading equals `current reading - 3`. So keep a tally of every reading seen so far, and at each step ask "how many earlier readings equal current - 3?". Start the tally with reading 0 seen once (the "before anything" reading).

| step | number | running total p | look for p - 3 | times seen before | answer so far |
| --- | --- | --- | --- | --- | --- |
| start | | 0 | | | 0 |
| 0 | 2 | 2 | -1 | 0 | 0 |
| 1 | 1 | 3 | 0 | 1 | 1 |
| 2 | -1 | 2 | -1 | 0 | 1 |
| 3 | 3 | 5 | 2 | 2 | 3 |
| 4 | 1 | 6 | 3 | 1 | 4 |

After each row, add the new running total to the tally. The answer is 4: `[2, 1]`, `[1, -1, 3]`, `[-1, 3, 1]` and `[3]`. One pass, O(n) time, with a **hash map** (a dictionary) holding the tally. Note the order: look up first, then record the current total. Recording first would count an empty run when k is 0.

### Step by step: many range additions

Array of five zeros. Apply "add 10 to indices 1 to 3" and "add 5 to indices 2 to 4".

1. Make `d` of length 6 (one extra slot for the "stop" note): all zeros.
2. First update: `d[1] += 10`, `d[4] -= 10`.
3. Second update: `d[2] += 5`, `d[5] -= 5`. Now `d = [0, 10, 5, 0, -10, -5]`.
4. Replay with a running total over the first five slots: 0, 10, 15, 15, 5.

Each update cost two edits instead of touching every element in its range.

### Going to two dimensions

For a grid, store at each cell the total of the rectangle from the top-left corner to that cell. To get any rectangle's sum you take the big rectangle, subtract the strip above and the strip to the left, then add back the top-left corner, which you subtracted twice. Adding back what was removed twice is called **inclusion-exclusion**.

### How to spot it

- Many "sum from l to r" questions on a list that does not change: prefix sums.
- "Count or find subarrays with sum k" and the list has negatives: prefix sums plus a hash map.
- "Divisible by k" or "equal number of 0s and 1s": same trick, storing remainders or treating 0 as -1.
- Many "add v to a range" operations and you only need the final result: difference array.
- Counting how many intervals overlap each point (bookings, car pooling): +1 at start, -1 after the end, then a running total.
- The list changes between queries: neither tool fits on its own; use a Fenwick or segment tree.

## Core idea

### 1D prefix sums

For an array `a` of length `n`, define `prefix` of length `n + 1`:

```text
prefix[0] = 0
prefix[i] = a[0] + a[1] + ... + a[i-1]
```

Then `sum(a[l..r])` (inclusive) is `prefix[r + 1] - prefix[l]`. The leading zero removes special cases for ranges starting at index 0. Build time O(n), space O(n), each query O(1). Use it when the array is **static** (no updates) and queries are many. If updates are interleaved, use a [[segment-fenwick-trees]] Fenwick tree instead.

```mermaid
flowchart LR
  A["a: 3 1 4 1 5"] --> P["prefix: 0 3 4 8 9 14"]
  P --> Q["sum a[1..3] = prefix[4] - prefix[1] = 9 - 3 = 6"]
```

The same idea works for other **invertible** operations: XOR (prefix XOR, since `x ^ x = 0`), counts of a character, products with care (zeros break division). It does not work for min/max, which are not invertible; use a sparse table or segment tree.

### Subarray sum equals k

Problem: count subarrays whose sum is exactly `k`; the array may contain negatives, so [[sliding-window]] fails.

A subarray `a[i..j]` has sum `prefix[j+1] - prefix[i]`. It equals `k` exactly when `prefix[i] = prefix[j+1] - k`. So while scanning, keep a hash map `count` of how many times each prefix value has occurred, and for the current prefix `p` add `count[p - k]` to the answer. Initialise `count[0] = 1` so subarrays starting at index 0 are counted. This is O(n) time and O(n) space. The same state-in-a-map idea solves "longest subarray with sum k" (store the **first** index of each prefix), "subarray sums divisible by k" (store prefix modulo `k`), and "contiguous array with equal 0s and 1s" (treat 0 as -1 and look for sum 0).

### 2D prefix sums

For a matrix `m` with `R` rows and `C` columns, define `P[i][j]` as the sum of the rectangle from `(0,0)` to `(i-1, j-1)`, with a padding row and column of zeros:

```text
P[i][j] = m[i-1][j-1] + P[i-1][j] + P[i][j-1] - P[i-1][j-1]
```

The subtraction is **inclusion-exclusion**: the overlap region was counted twice. A query for the rectangle with corners `(r1,c1)` to `(r2,c2)` inclusive is:

```text
sum = P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1]
```

Build O(R * C), query O(1).

### Difference arrays

A **difference array** `d` stores the change between neighbours: `d[i] = a[i] - a[i-1]`. Adding `v` to every element in `[l, r]` only changes two entries: `d[l] += v` and `d[r + 1] -= v` (the prefix sum of `d` then gives `a`). So `q` range updates cost O(q) instead of O(q * n), and one final prefix-sum pass reconstructs the array in O(n).

It is the mirror image of prefix sums: taking prefix sums of `d` gives `a`; taking differences of `a` gives `d`. Typical uses: flight bookings, car pooling (check capacity at each stop), range add queries offline, painting intervals, and the **sweep line** for [[intervals]] (add `+1` at start and `-1` at end, then take running sums to count overlaps).

| Need | Tool | Update cost | Query cost |
| --- | --- | --- | --- |
| Many range sums, no updates | prefix sums | none | O(1) |
| Many range adds, read at the end | difference array | O(1) | O(n) once to rebuild |
| Interleaved point updates and range sums | Fenwick tree | O(log n) | O(log n) |
| Interleaved range updates and range queries | segment tree with lazy propagation | O(log n) | O(log n) |

## Example

### Example 1: range sum queries

```python
class RangeSum:
    def __init__(self, a: list[int]):
        self.prefix = [0]
        for x in a:
            self.prefix.append(self.prefix[-1] + x)   # running total

    def query(self, l: int, r: int) -> int:           # inclusive
        return self.prefix[r + 1] - self.prefix[l]

rs = RangeSum([3, 1, 4, 1, 5])
print(rs.query(1, 3))   # 6  (1 + 4 + 1)
print(rs.query(0, 4))   # 14
```

```ts
class RangeSum {
  private prefix: number[] = [0];
  constructor(a: number[]) {
    for (const x of a) this.prefix.push(this.prefix[this.prefix.length - 1] + x);
  }
  query(l: number, r: number): number {
    return this.prefix[r + 1] - this.prefix[l];
  }
}
```

Build O(n), query O(1), space O(n).

### Example 2: subarray sum equals k

```python
from collections import defaultdict

def subarray_sum(nums: list[int], k: int) -> int:
    count = defaultdict(int)
    count[0] = 1                  # empty prefix: subarrays starting at index 0
    prefix = ans = 0
    for x in nums:
        prefix += x
        ans += count[prefix - k]  # earlier prefixes that make a subarray sum of k
        count[prefix] += 1        # record after querying
    return ans

print(subarray_sum([1, 1, 1], 2))        # 2
print(subarray_sum([1, -1, 0], 0))       # 3 ([1,-1], [0], [1,-1,0])
```

```ts
function subarraySum(nums: number[], k: number): number {
  const count = new Map<number, number>([[0, 1]]);
  let prefix = 0, ans = 0;
  for (const x of nums) {
    prefix += x;
    ans += count.get(prefix - k) ?? 0;
    count.set(prefix, (count.get(prefix) ?? 0) + 1);
  }
  return ans;
}
```

Time O(n), space O(n). Querying before recording the current prefix avoids counting an empty subarray when `k = 0`.

### Example 3: 2D range sum

```python
class NumMatrix:
    def __init__(self, m: list[list[int]]):
        R, C = len(m), len(m[0])
        self.P = [[0] * (C + 1) for _ in range(R + 1)]   # padded with zeros
        for i in range(R):
            for j in range(C):
                self.P[i + 1][j + 1] = (m[i][j] + self.P[i][j + 1]
                                        + self.P[i + 1][j] - self.P[i][j])

    def region(self, r1, c1, r2, c2) -> int:
        P = self.P
        return P[r2 + 1][c2 + 1] - P[r1][c2 + 1] - P[r2 + 1][c1] + P[r1][c1]

nm = NumMatrix([[3, 0, 1], [5, 6, 3], [1, 2, 0]])
print(nm.region(1, 1, 2, 2))   # 11  (6 + 3 + 2 + 0)
```

### Example 4: difference array for range additions

Start with a length-5 array of zeros. Apply `add 10 to [1,3]` and `add 5 to [2,4]`.

```python
def apply_updates(n: int, updates: list[tuple[int, int, int]]) -> list[int]:
    d = [0] * (n + 1)                 # one extra slot for r + 1
    for l, r, v in updates:
        d[l] += v
        d[r + 1] -= v
    out, run = [], 0
    for i in range(n):
        run += d[i]                   # prefix sum rebuilds the array
        out.append(run)
    return out

print(apply_updates(5, [(1, 3, 10), (2, 4, 5)]))   # [0, 10, 15, 15, 5]
```

Time O(n + q), space O(n). Done naively it would be O(n * q).

## Pitfalls

- **Off-by-one in the prefix index.** Pick one convention (length `n + 1` with `prefix[0] = 0`) and keep it; mixing 0-based and 1-based indices is the top bug source.
- **Forgetting `count[0] = 1`.** Without the empty-prefix entry, subarrays beginning at index 0 are missed.
- **Updating the map before querying.** For target `k = 0` this counts an empty subarray. Query first, then record.
- **Integer overflow.** Prefix sums can exceed 32-bit range in Java, C++ and Go; use 64-bit. Python and JavaScript's safe-integer limit (2^53 - 1) also matters for large values in JS.
- **Using prefix sums with updates.** If the array changes, you must rebuild (O(n)) or switch to a Fenwick or segment tree.
- **Applying it to min or max.** Those operations have no inverse, so subtracting prefixes does not work.
- **Forgetting `r + 1` slot** in a difference array; allocate `n + 1`.
- **Negative remainders.** For "sum divisible by k" with prefix modulo, normalise: in Python `%` is already non-negative, in JS/Java/C++ use `((x % k) + k) % k`.

> **Note:** Prefix sums are a **preprocessing** idea: spend O(n) once to make many queries O(1). If there is only a single query, a plain loop is simpler and just as fast. In interviews, say that the extra O(n) space buys query speed, and mention that you can drop the prefix array and keep a single running total when only the hash map is needed.

## Revision questions

<details>
<summary>How do you answer many range-sum queries on a static array efficiently?</summary>

Precompute prefix where prefix[0] = 0 and prefix[i] is the sum of the first i elements. The sum of a[l..r] inclusive is prefix[r+1] minus prefix[l], O(1) per query after O(n) preprocessing and O(n) space. If the array is updated between queries, use a Fenwick tree or segment tree instead.

</details>

<details>
<summary>Count subarrays with sum equal to k when the array has negative numbers. Why not a sliding window?</summary>

With negatives, extending a window can decrease the sum, so you cannot decide monotonically whether to shrink. Use prefix sums with a hash map of how many times each prefix value has occurred: for each running prefix p, add count[p - k], then increment count[p], starting with count[0] = 1. This is O(n) time and space.

</details>

<details>
<summary>How do you adapt the technique to find the longest subarray with sum k?</summary>

Store the first index at which each prefix sum occurred. At each position with prefix p, if p - k was seen at index j, the subarray (j, i] has sum k and length i - j; keep the maximum. Do not overwrite the stored index on later occurrences, since the earliest gives the longest length. Initialise with prefix 0 at index -1.

</details>

<details>
<summary>What is a difference array and when does it beat updating the elements directly?</summary>

It stores differences between adjacent elements, so adding v to a[l..r] becomes d[l] += v and d[r+1] -= v, both O(1). After all q updates, a single prefix-sum pass over d reconstructs the final array in O(n). Total O(n + q) versus O(n * q) for direct updates, as long as you only need the result after all updates.

</details>

<details>
<summary>Derive the 2D prefix sum formula and a rectangle query.</summary>

P[i][j] = m[i-1][j-1] + P[i-1][j] + P[i][j-1] - P[i-1][j-1], subtracting the overlapping top-left rectangle that was counted twice. A rectangle from (r1,c1) to (r2,c2) is P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1], adding back the corner subtracted twice. Build O(R*C), query O(1).

</details>

<details>
<summary>Number of subarrays whose sum is divisible by k: what do you store in the map?</summary>

Two prefixes with the same remainder modulo k differ by a multiple of k, so the subarray between them is divisible by k. Store counts of prefix sum mod k (normalised to be non-negative), seed remainder 0 with count 1, and for each new prefix remainder add the current count of that remainder to the answer before incrementing it.

</details>

## Related

- [[arrays-and-strings]] for the underlying array operations
- [[hashing]] for the hash map used with prefix states
- [[sliding-window]] for the non-negative variant of subarray sum problems
- [[intervals]] for the sweep line, a difference array in disguise
- [[segment-fenwick-trees]] for range queries with updates
- [[big-o-complexity]] for the time-space trade-off
- [[dsa-interview-patterns]] for where prefix sums sit in the pattern map
