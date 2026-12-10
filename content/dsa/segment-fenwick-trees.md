---
title: "Segment trees and Fenwick trees"
summary: "Data structures for range queries with updates in O(log n): segment tree (sum, min, max, gcd, lazy propagation) and Fenwick tree (BIT), plus sparse tables, sqrt decomposition and when interviews actually ask for them."
parent: null
order: 180
level: advanced
tags: [dsa, segment-tree, fenwick-tree, range-query]
updated: 2026-12-09
sources:
  - https://cp-algorithms.com/data_structures/segment_tree.html
  - https://cp-algorithms.com/data_structures/fenwick.html
  - https://cp-algorithms.com/data_structures/sparse-table.html
  - https://leetcode.com/problems/range-sum-query-mutable/
  - https://leetcode.com/problems/count-of-smaller-numbers-after-self/
  - https://en.wikipedia.org/wiki/Fenwick_tree
---

## TL;DR

A **segment tree** stores a summary (sum, min, max, gcd...) of every dyadic block of an array, so a **range query** and a **point update** each take O(log n). A **Fenwick tree** (**binary indexed tree**, BIT) does prefix sums with updates in O(log n) using about ten lines of code. Reach for them when an array changes between queries; if it never changes, [[prefix-sums]] or a sparse table is simpler and faster.

## Explained simply

### The problem, before any jargon

You have a list of numbers, say daily sales for every store in a chain, and two kinds of requests keep arriving:

- **Range query**: "what is the total (or the smallest, or the largest) from position 120 to position 740?"
- **Update**: "position 300 just changed to a new value."

The simple ways each fail one of the two. Adding up the range every time is fast to update but slow to ask: 621 additions for that one question. Keeping a running total for every position (a **prefix sum**: total of everything up to here) makes questions instant, one subtraction, but a single change forces you to fix every running total after it. With a million positions and a million requests, both are far too slow.

Segment trees and Fenwick trees make **both** operations take about log2(n) steps: around 20 steps for a million items.

### The picture to keep in your head

Think of a school that keeps book-borrowing counts.

- Each **student** has a count. Students are the original array.
- Students are grouped into **classes**, classes into **grades**, grades into the **whole school**, and every group has its total written on a board. That is a **segment tree**: a tree where each **node** stores a summary of one contiguous stretch (a **segment**) of the array. The top node, the **root**, covers everything. Each node splits its stretch into two halves for its two children. The bottom nodes, the **leaves**, are single students.
- To answer "students 120 to 740", you do not add 621 numbers. You pick the few biggest groups that fit entirely inside the range, plus a few small pieces at the edges, and add their board totals.
- When one student's count changes, you fix that student and then only the boards above them: their class, their grade, the school. That is one board per level.
- The summary does not have to be a sum. It can be a minimum, a maximum or a greatest common divisor, anything you can compute by combining two halves in any grouping (an **associative** operation).

A **Fenwick tree** (also called a **binary indexed tree** or **BIT**) is a compact version of the same idea for prefix totals. Instead of a full tree, it uses one array where each cell holds the total of a block whose length is decided by the binary digits of its position. A small bit trick tells you which cells to hop between.

### Step by step: a segment tree on six numbers

Array (positions 0 to 5): `[1, 3, 5, 7, 9, 11]`. The tree stores these totals:

| Node covers | Total |
| --- | --- |
| 0..5 (root) | 36 |
| 0..2 | 9 |
| 3..5 | 27 |
| 0..1 | 4 |
| 3..4 | 16 |
| single positions | 1, 3, 5, 7, 9, 11 |

**Query: sum of positions 1 to 3.**

1. Start at the root, 0..5. It sticks out past the range on both sides, so look at its children.
2. Node 0..2 partly overlaps (position 0 is outside). Look at its children.
3. Node 0..1 partly overlaps. Its child "position 0" is outside, skip. Its child "position 1" is inside: take **3**.
4. Node "position 2" is fully inside: take **5**.
5. Back at the root's right child, 3..5: partly overlaps. Its child 3..4 partly overlaps. Its child "position 3" is inside: take **7**. Position 4 and node 5 are outside, skip.
6. Answer: 3 + 5 + 7 = **15**.

**Update: set position 2 to 10.**

1. Change the leaf for position 2 from 5 to 10.
2. Recompute its parent 0..2: 4 + 10 = **14**.
3. Recompute the root: 14 + 27 = **41**.
4. Ask the same query again: 3 + 10 + 7 = **20**.

Only three boxes changed. With n items the tree is about log2(n) levels deep, so an update touches about that many boxes, and any range can be covered by at most about 2 × log2(n) boxes.

### Step by step: a Fenwick tree on the same numbers

A Fenwick tree counts positions from 1, so the array is a[1..6] = `1, 3, 5, 7, 9, 11`. The **lowest set bit** of a number (written `i & -i` in code) decides how long a block each cell covers: cell 4 (binary 100) covers 4 items, cell 6 (110) covers 2, cell 5 (101) covers 1.

| Cell | Binary | Covers | Stored total |
| --- | --- | --- | --- |
| 1 | 001 | a[1] | 1 |
| 2 | 010 | a[1..2] | 4 |
| 3 | 011 | a[3] | 5 |
| 4 | 100 | a[1..4] | 16 |
| 5 | 101 | a[5] | 9 |
| 6 | 110 | a[5..6] | 20 |

**Prefix total of the first 6:** take cell 6 (20), then strip the lowest bit: 6 becomes 4. Take cell 4 (16), strip: 4 becomes 0, stop. Total **36**.

**Prefix total of the first 5:** cell 5 (9), then 5 becomes 4: cell 4 (16). Total **25**, which is 1 + 3 + 5 + 7 + 9.

A range total like positions 2 to 5 is prefix(5) minus prefix(1): 25 − 1 = 24. An update goes the other way, adding the lowest bit to climb: changing a[3] touches cells 3, 4, 8 and so on until past the end.

### Which one to use

- **Fenwick tree**: tiny code, very fast, but it only works when you can "subtract" one prefix from another. Sums, counts and xor work. Minimum and maximum do not, because you cannot un-take a minimum.
- **Segment tree**: more code, but works for any associative summary, including min and max. With an extra trick called **lazy propagation**, it can also add a value to a whole range at once: a node fully covered by the update records "my children still owe +v" and stops, and passes that note down only when someone later needs to look inside.
- **Neither**: if the array never changes, plain prefix sums (or a **sparse table** for min and max) are simpler and faster.

### When you will meet this

- "Array with updates and many range queries" (Range Sum Query - Mutable).
- "For each element, count smaller elements to its right" and counting inversions: a Fenwick tree over values replaced by their rank (**coordinate compression**).
- "Maximum in a range with updates": a segment tree.
- Calendar booking and skyline problems: segment trees over coordinates.
- Interviews at mid level rarely require them; if they come up, first say whether the array changes, then pick the simplest tool that fits.

## Core idea

### The problem they solve

Given an array `a` of n numbers, answer many questions "what is the sum (or min, or max) of `a[l..r]`?" while some operations change the array. Compare the options:

| Approach | Build | Range query | Point update | Range update | Notes |
| --- | --- | --- | --- | --- | --- |
| Brute force loop | 0 | O(n) | O(1) | O(n) | Fine for tiny inputs |
| Prefix sums | O(n) | O(1) | O(n) | O(n) | Best for static arrays; see [[prefix-sums]] |
| Sparse table | O(n log n) | O(1) for min/max/gcd | not supported | not supported | Static idempotent queries only |
| Sqrt decomposition | O(n) | O(sqrt n) | O(1) or O(sqrt n) | O(sqrt n) | Simple, slower |
| Fenwick tree (BIT) | O(n) | O(log n) prefix | O(log n) | O(log n) with tricks | Sums and invertible operations |
| Segment tree | O(n) | O(log n) | O(log n) | O(log n) with lazy propagation | Any associative operation |

The right tool depends on two questions: does the array change, and is the operation **invertible** (can you "subtract" a prefix, as with sum or xor, but not with min or max)?

### Segment tree: the idea

A **segment tree** is a binary tree where each node represents a contiguous **segment** of the array and stores a summary of it. The root covers `[0, n-1]`; each node splits its segment in two halves; leaves are single elements. For sum, a node's value is `left.value + right.value`.

```mermaid
flowchart TD
  R["0..5 : sum 36"] --> A["0..2 : sum 9"]
  R --> B["3..5 : sum 27"]
  A --> A1["0..1 : sum 4"]
  A --> A2["2 : 5"]
  A1 --> L0["0 : 1"]
  A1 --> L1["1 : 3"]
  B --> B1["3..4 : sum 16"]
  B --> B2["5 : 11"]
  B1 --> L3["3 : 7"]
  B1 --> L4["4 : 9"]
```

The array is `[1, 3, 5, 7, 9, 11]`. The tree has depth about log2(n), so:

- **Point update** `a[i] = v`: change leaf i and recompute its ancestors on the path to the root, O(log n).
- **Range query** `[l, r]`: any range decomposes into at most about 2 log n nodes whose segments exactly tile it; combine their stored summaries. Nodes fully inside the range are used as-is; nodes fully outside are skipped; partially overlapping nodes recurse.
- **Memory**: a recursive layout needs up to 4n slots; the iterative "bottom-up" layout needs only 2n.

The operation just needs to be **associative** (`(a op b) op c = a op (b op c)`) with an **identity** value (0 for sum, +infinity for min, -infinity for max, 0 for gcd, 1 for product). It does not need to be invertible, which is why a segment tree handles min/max where a Fenwick tree cannot.

### Segment tree variants

Each "type" below is the same tree with a different stored value or merge rule.

| Variant | Node stores | Merge | Typical problem |
| --- | --- | --- | --- |
| Sum tree | sum | `l + r` | Range Sum Query - Mutable |
| Min / max tree | min or max | `min(l, r)` | Range minimum with updates; "next greater" search |
| GCD tree | gcd | `gcd(l, r)` | Range gcd queries |
| Count tree (over values) | how many values fall in a segment of the value domain | `l + r` | Count of smaller numbers, inversions (index = value rank) |
| Tuple tree | several fields, such as (best prefix, best suffix, best sum, total) | custom | Maximum subarray sum in a range with updates |
| Lazy propagation tree | value plus pending update tag | see below | Range add or range assign with range query |
| Dynamic (sparse) tree | nodes created on demand | same | Huge coordinate range (1e9) with few points; My Calendar III |
| Persistent tree | new path copied per update | same | Query old versions; k-th smallest in a range |
| Merge sort tree | sorted list at each node | binary search per node | "Count values less than x in a[l..r]" in O(log^2 n) |
| 2D segment tree | segment tree of segment trees | same | Rectangle queries (rare) |

**Descent queries**: because the tree is a binary search structure, you can ask "find the first index where the prefix sum exceeds k" or "first element >= x in a range" by walking down in O(log n). This is how many "skyline" and "falling squares" solutions work.

### Lazy propagation

Suppose you must **add v to every element in `[l, r]`** and still answer range sums fast. Updating every leaf is O(n). **Lazy propagation** postpones the work: a node that is completely covered by the update stores its new summary (`sum += v * length`) and a **lazy tag** (`lazy += v`) meaning "my children still owe this update". Whenever a later operation must go below that node, it first **pushes down**: applies the tag to both children and clears it.

Rules that make it correct:

1. A fully covered node is updated in O(1) and tagged; recursion stops there.
2. Before recursing into children (for update or query), push the node's tag down.
3. After recursing, recompute the node from its children (pull up).
4. The tags must **compose**: two pending "add" tags simply add; an "assign" followed by an "add" needs a defined order. For mixed assign/add keep (assign flag, value, add) and define composition carefully.

Complexities stay O(log n) per operation. Interviews rarely require lazy trees, but you should be able to describe push-down and why it is needed.

### Fenwick tree (binary indexed tree)

A **Fenwick tree** answers **prefix queries** `sum(a[1..i])` and supports point updates in O(log n) with a single array of n + 1 numbers. Indices are **1-based**.

The trick is the **lowbit** `i & -i`, the value of the lowest set bit of i. Cell `t[i]` stores the sum of the `lowbit(i)` elements ending at i:

| i (binary) | lowbit | `t[i]` covers |
| --- | --- | --- |
| 1 (0001) | 1 | a[1] |
| 2 (0010) | 2 | a[1..2] |
| 3 (0011) | 1 | a[3] |
| 4 (0100) | 4 | a[1..4] |
| 6 (0110) | 2 | a[5..6] |
| 8 (1000) | 8 | a[1..8] |

- **Prefix query** `prefix(i)`: start at i, add `t[i]`, then `i -= lowbit(i)` (strip the lowest set bit) until 0. At most log2(n) steps, since each step removes one set bit.
- **Point add** `add(i, d)`: add d to `t[i]`, then `i += lowbit(i)` until past n. These are exactly the cells whose range contains i.
- **Range sum** `[l, r]` is `prefix(r) - prefix(l - 1)`. This needs subtraction, so a Fenwick tree works for sum, xor, counts and modular sums, but not directly for min or max.
- **Build in O(n)**: copy the array into `t`, then for each i push `t[i]` into `t[i + lowbit(i)]`.

Fenwick variants:

| Variant | Operations | How |
| --- | --- | --- |
| Point update, prefix/range query | `add(i, d)`, `sum(l, r)` | Standard |
| Range update, point query | add d to `[l, r]`, read `a[i]` | Store the **difference array**: `add(l, d)`, `add(r+1, -d)`; `a[i] = prefix(i)` |
| Range update, range query | add to `[l, r]`, sum `[l, r]` | Two BITs `B1`, `B2`; `prefix(i) = B1.prefix(i) * i - B2.prefix(i)` |
| 2D BIT | point update, rectangle sum | Nested loops, O(log^2 n) |
| Counting BIT over ranks | order statistics, inversions | Index = value rank after **coordinate compression** |
| Min/max BIT (prefix only) | prefix min with only decreasing updates | Special case; otherwise use a segment tree |

### Segment tree versus Fenwick tree

| | Fenwick tree | Segment tree |
| --- | --- | --- |
| Code size | tiny | larger |
| Memory | n + 1 | 2n (iterative) or 4n (recursive) |
| Speed | very fast constant | slower constant |
| Operations | invertible (sum, xor, count) | any associative (min, max, gcd, custom) |
| Range updates | awkward (two BITs) | natural with lazy propagation |
| Descent / binary search on tree | yes, with a bit trick | yes, easy |
| Interview default | counting and prefix sums with updates | anything the BIT cannot do |

### Other range-query tools worth naming

- **Sparse table**: precompute `st[k][i] = min(a[i .. i + 2^k - 1])`. For a query, take two overlapping blocks of size `2^k` that cover `[l, r]`; O(1) per query because min is **idempotent** (overlap does not matter). Build O(n log n). No updates. Not valid for sum.
- **Sqrt decomposition**: split into blocks of size about sqrt(n), store each block's summary. Query = partial blocks at the ends + whole blocks in the middle. O(sqrt n). Easier to code for odd operations (for example "count elements equal to x in a block").
- **Mo's algorithm**: offline, reorder queries to sweep two pointers in O((n + q) sqrt n). Competitive programming, almost never interviews.
- **Binary search over a sorted structure** or an ordered map when the question is "k-th smallest" with insertions; see [[binary-search]].

### When do interviews use them?

Honestly, rarely at mid level, more often in senior or competitive-style rounds. Signals:

- "Array **with updates** and many **range** queries" (LeetCode 307 Range Sum Query - Mutable, 308 2D version).
- "For each element, count how many **smaller** elements are to its right / to its left" (315, 493 Reverse Pairs, 327 Count of Range Sum, 1649 Create Sorted Array through Instructions). Use a BIT over compressed ranks, or merge sort.
- "Intervals added with overlap counts" (699 Falling Squares, 732 My Calendar III, 218 The Skyline Problem): dynamic segment tree or a sweep with a heap.
- "Maximum in range with updates" or "first position where value >= x".
- Count inversions: BIT or merge sort, both O(n log n).

If no updates exist, prefer [[prefix-sums]], a sparse table, or a [[monotonic-stack-queue]] / [[sliding-window]] solution first. Always state this when you propose a tree.

## Example

### 1. Segment tree for sum (iterative, bottom-up), half-open ranges

```python
class SegTree:
    def __init__(self, nums):
        self.n = len(nums)
        self.t = [0] * (2 * self.n)          # leaves live in t[n : 2n]
        self.t[self.n:] = nums
        for i in range(self.n - 1, 0, -1):   # build parents from children
            self.t[i] = self.t[2 * i] + self.t[2 * i + 1]

    def update(self, i, val):                # point assign
        i += self.n
        self.t[i] = val
        while i > 1:
            i //= 2
            self.t[i] = self.t[2 * i] + self.t[2 * i + 1]

    def query(self, l, r):                   # sum of a[l:r], half-open
        res = 0
        l += self.n
        r += self.n
        while l < r:
            if l & 1:                        # l is a right child: take it, move right
                res += self.t[l]
                l += 1
            if r & 1:                        # r is exclusive: step left, then take it
                r -= 1
                res += self.t[r]
            l //= 2
            r //= 2
        return res

st = SegTree([1, 3, 5, 7, 9, 11])
print(st.query(1, 4))   # 15  (3 + 5 + 7)
st.update(2, 10)
print(st.query(1, 4))   # 20  (3 + 10 + 7)
print(st.query(0, 6))   # 41
```

```ts
class SegTree {
  private n: number;
  private t: number[];
  constructor(nums: number[]) {
    this.n = nums.length;
    this.t = new Array(2 * this.n).fill(0);
    for (let i = 0; i < this.n; i++) this.t[this.n + i] = nums[i];
    for (let i = this.n - 1; i > 0; i--) this.t[i] = this.t[2 * i] + this.t[2 * i + 1];
  }
  update(i: number, val: number): void {
    i += this.n;
    this.t[i] = val;
    for (i >>= 1; i >= 1; i >>= 1) this.t[i] = this.t[2 * i] + this.t[2 * i + 1];
  }
  query(l: number, r: number): number { // sum of a[l, r), half-open
    let res = 0;
    for (l += this.n, r += this.n; l < r; l >>= 1, r >>= 1) {
      if (l & 1) res += this.t[l++];
      if (r & 1) res += this.t[--r];
    }
    return res;
  }
}
```

Complexity: build O(n), update O(log n), query O(log n), space O(n). To get min instead of sum, replace `+` by `min` and use `Infinity` as the identity. The bottom-up layout works for any associative operation if the operation is also commutative; for non-commutative merges keep separate left and right accumulators.

### 2. Fenwick tree, and counting smaller elements to the right

```python
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.t = [0] * (n + 1)               # 1-indexed

    def add(self, i, delta):
        while i <= self.n:
            self.t[i] += delta
            i += i & -i                       # climb to the next covering cell

    def prefix(self, i):                      # sum of a[1..i]
        s = 0
        while i > 0:
            s += self.t[i]
            i -= i & -i                       # strip the lowest set bit
        return s

def count_smaller(nums):                      # LeetCode 315
    ranks = {v: i + 1 for i, v in enumerate(sorted(set(nums)))}  # compress values to 1..m
    bit = Fenwick(len(ranks))
    out = []
    for x in reversed(nums):                  # process right to left
        out.append(bit.prefix(ranks[x] - 1))  # how many strictly smaller values seen
        bit.add(ranks[x], 1)
    return out[::-1]

print(count_smaller([5, 2, 6, 1]))   # [2, 1, 1, 0]
```

```ts
class Fenwick {
  private t: number[];
  constructor(private n: number) { this.t = new Array(n + 1).fill(0); }
  add(i: number, delta: number): void {
    for (; i <= this.n; i += i & -i) this.t[i] += delta;
  }
  prefix(i: number): number {
    let s = 0;
    for (; i > 0; i -= i & -i) s += this.t[i];
    return s;
  }
}

function countSmaller(nums: number[]): number[] {
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  const rank = new Map<number, number>(sorted.map((v, i) => [v, i + 1]));
  const bit = new Fenwick(sorted.length);
  const out: number[] = [];
  for (let k = nums.length - 1; k >= 0; k--) {
    const r = rank.get(nums[k])!;
    out.push(bit.prefix(r - 1));
    bit.add(r, 1);
  }
  return out.reverse();
}
```

Complexity: O(n log n) time (sorting plus n BIT operations), O(n) space.

### 3. Lazy propagation: range add, range sum

```python
class LazySeg:
    def __init__(self, a):
        self.n = len(a)
        self.s = [0] * (4 * self.n)           # sums
        self.lz = [0] * (4 * self.n)          # pending add per node
        self._build(1, 0, self.n - 1, a)

    def _build(self, node, l, r, a):
        if l == r:
            self.s[node] = a[l]
            return
        m = (l + r) // 2
        self._build(2 * node, l, m, a)
        self._build(2 * node + 1, m + 1, r, a)
        self.s[node] = self.s[2 * node] + self.s[2 * node + 1]

    def _push(self, node, l, r):              # hand the tag to both children
        if self.lz[node]:
            m = (l + r) // 2
            for c, cl, cr in ((2 * node, l, m), (2 * node + 1, m + 1, r)):
                self.s[c] += self.lz[node] * (cr - cl + 1)
                self.lz[c] += self.lz[node]
            self.lz[node] = 0

    def add(self, node, l, r, ql, qr, v):     # inclusive [ql, qr]
        if qr < l or r < ql:
            return
        if ql <= l and r <= qr:               # fully covered: tag and stop
            self.s[node] += v * (r - l + 1)
            self.lz[node] += v
            return
        self._push(node, l, r)
        m = (l + r) // 2
        self.add(2 * node, l, m, ql, qr, v)
        self.add(2 * node + 1, m + 1, r, ql, qr, v)
        self.s[node] = self.s[2 * node] + self.s[2 * node + 1]

    def query(self, node, l, r, ql, qr):
        if qr < l or r < ql:
            return 0
        if ql <= l and r <= qr:
            return self.s[node]
        self._push(node, l, r)
        m = (l + r) // 2
        return (self.query(2 * node, l, m, ql, qr) +
                self.query(2 * node + 1, m + 1, r, ql, qr))

t = LazySeg([1, 3, 5, 7, 9, 11])
t.add(1, 0, 5, 1, 3, 2)                       # add 2 to indices 1..3
print(t.query(1, 0, 5, 0, 2))   # 13  (1 + 5 + 7)
print(t.query(1, 0, 5, 0, 5))   # 42
```

Complexity: O(log n) per operation, O(n) space. The TypeScript version is a direct translation (same recursion, arrays of numbers).

## Pitfalls

- **Off-by-one on indexing.** Fenwick trees are 1-based (index 0 loops forever since `0 & -0 = 0`). Decide early whether segment tree ranges are inclusive or half-open and stick to it.
- **Forgetting that BIT cannot do min/max directly.** It needs an invertible operation; otherwise use a segment tree.
- **Wrong identity element.** Using 0 as the identity for min or +infinity for sum silently gives wrong answers on empty parts.
- **Lazy tags not pushed before recursing**, or not applied to the node's own summary when tagged. Always push down before descending and recompute after.
- **Array size.** A recursive segment tree needs 4n slots; 2n is not enough for non-power-of-two n.
- **Forgetting coordinate compression** when values are large or negative. Map values to ranks 1..m first; do not allocate a BIT of size 10^9.
- **Overkill.** If the array is static, prefix sums or a sparse table are shorter and faster; if offline, sorting plus a BIT may beat a tree.
- **Overflow of sums.** Range sums over 10^5 values up to 10^9 need 64-bit integers (Python and BigInt are fine; Java `long`).

> **Note:** When you are asked to "count smaller elements after self" or "count inversions", the expected answers are merge sort and a Fenwick tree over compressed ranks; both are O(n log n). Naming both and picking one shows range.

## Revision questions

<details>
<summary>Compare prefix sums, a Fenwick tree and a segment tree for range sum queries. When do you choose each?</summary>

Prefix sums: O(n) build, O(1) query, but O(n) per update, so use them for static arrays. Fenwick tree: O(log n) query and update, tiny code, works for invertible operations such as sum, xor, count. Segment tree: O(log n) for any associative operation (min, max, gcd, custom tuples) and supports lazy range updates; more code and memory.

</details>

<details>
<summary>How does a Fenwick tree work? Explain `i & -i` and the loops for update and prefix query.</summary>

`i & -i` isolates the lowest set bit. Cell `t[i]` stores the sum of the `lowbit(i)` elements ending at i. A prefix query repeatedly adds `t[i]` and removes the lowest set bit (`i -= i & -i`), visiting at most log n cells. An update adds the delta to `t[i]` and then moves to `i += i & -i`, visiting all cells whose range includes position i.

</details>

<details>
<summary>What is lazy propagation and why is it needed? Walk through a range-add update.</summary>

Without it a range update touches every leaf, O(n). With it, a node fully inside the update range gets its summary adjusted (`sum += v * length`) and stores a tag meaning "children owe +v", then recursion stops. Before any later operation descends into a tagged node, it pushes the tag to the children and clears it. After recursing it recomputes the parent from the children. This keeps updates and queries at O(log n).

</details>

<details>
<summary>Why can a sparse table answer range minimum in O(1) but not range sum?</summary>

The two blocks of size 2^k used for a query overlap, which is harmless for min because it is idempotent (`min(x, x) = x`), but it double counts for sum. A sparse table also cannot handle updates cheaply (rebuilding is O(n log n)), so for sums with updates use a Fenwick or segment tree.

</details>

<details>
<summary>How would you count, for each element, the number of smaller elements to its right in O(n log n)?</summary>

Coordinate-compress the values to ranks 1..m. Scan right to left; for each element query `prefix(rank - 1)` on a Fenwick tree of counts, then add 1 at its rank. Alternatives: merge sort counting during the merge, or a balanced BST / order-statistic tree.

</details>

<details>
<summary>How do you support "add d to every element in [l, r]" and "read a single element" with a Fenwick tree?</summary>

Store the difference array in the BIT: do `add(l, d)` and `add(r + 1, -d)`. The value of `a[i]` is then `prefix(i)`. For range-add with range-sum you need two BITs and the formula `prefix_sum(i) = B1.prefix(i) * i - B2.prefix(i)`.

</details>

## Related

- [[prefix-sums]] for the static case, which should always be your first thought
- [[binary-search]] for descending a tree to find a first/k-th position and for coordinate compression lookups
- [[sorting-algorithms]] for merge sort inversion counting as the alternative to a BIT
- [[bit-manipulation]] for the lowbit trick `i & -i`
- [[trees-and-traversals]] for tree recursion that the segment tree reuses
- [[heaps-priority-queues]] for the skyline sweep alternative
- [[intervals]] for the overlap and calendar problems that use dynamic segment trees
- [[dsa-interview-patterns]] for how range-query problems fit into the full pattern map
