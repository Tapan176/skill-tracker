---
title: "Heaps and priority queues"
summary: "Binary heap array layout, sift up and sift down, O(n) heapify, and the interview patterns: top-k, k-way merge and running median with two heaps, in Python (heapq) and TypeScript."
parent: null
order: 110
level: intermediate
tags: [dsa, heap, priority-queue, top-k]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/heapq.html
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://en.cppreference.com/w/cpp/container/priority_queue
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html
  - https://leetcode.com/problems/find-median-from-data-stream/
---

## TL;DR

A **priority queue** is an abstract data type that always lets you remove the item with the highest (or lowest) priority first. A **binary heap** implements it with a complete binary tree stored in an array: push and pop cost O(log n), peeking at the top is O(1), and building a heap from n items is O(n). Heaps power top-k selection, merging k sorted lists, scheduling, Dijkstra's algorithm and the two-heap running-median trick.

## Explained simply

### The problem, before any jargon

Many programs keep asking the same question: "of everything waiting, which one is most important right now?" A hospital picks the most urgent patient, an operating system picks the highest-priority job, a route planner picks the closest unvisited city. New items keep arriving while old ones leave.

The obvious tools are slow at this. A plain list makes you scan every item to find the best one (O(n) each time, meaning work grows in step with the number of items). A fully sorted list gives the best item instantly but makes every insertion shuffle many items to keep the order. What you want is something in between: just enough order to always know the best item, and cheap updates. That is a **priority queue**, and the usual way to build one is a **binary heap**.

### The picture to keep in your head

Picture a hospital emergency room with a strict seating chart shaped like a family tree.

- The chair at the very top is the **root**. The most urgent patient always sits there. In a **min-heap** "most urgent" means "smallest number"; in a **max-heap** it means "largest".
- Every chair has at most two chairs directly below it, its **children**, and one chair above it, its **parent**. The only rule, the **heap property**, is: each patient is at least as urgent as the two patients below them. Patients side by side are in no particular order. That loose rule is the whole trick: it is cheap to maintain, yet it guarantees the root is the best.
- Chairs fill row by row, left to right, with no gaps. A tree filled like that is a **complete binary tree**, and it means you can number the chairs 0, 1, 2, ... and store the whole chart in an ordinary array. For chair `i`, the parent is chair `(i - 1) // 2`, and the children are `2i + 1` and `2i + 2`. No pointers needed.
- A new patient takes the next empty chair at the bottom, then swaps upward with their parent while they are more urgent. This is **sift up**.
- When the top patient is called in, the patient in the last chair moves to the top seat, then swaps downward with their more urgent child until both children are less urgent. This is **sift down**.

Each swap moves one row. A tree of n chairs has only about log2(n) rows (20 rows hold a million chairs), so adding or removing a patient costs O(log n), and looking at the top costs O(1).

### Step by step: push 5, 3, 8, 1, then pop twice

Use a min-heap stored as an array. Indices start at 0.

1. **Push 5.** Array `[5]`. It is alone, so it is the root.
2. **Push 3.** Append: `[5, 3]`. Index 1's parent is index 0 (value 5). 3 is smaller, so swap: `[3, 5]`.
3. **Push 8.** Append: `[3, 5, 8]`. Parent of index 2 is index 0 (value 3). 8 is not smaller, so stop.
4. **Push 1.** Append: `[3, 5, 8, 1]`. Parent of index 3 is index 1 (value 5): swap, giving `[3, 1, 8, 5]`. Now at index 1, parent is index 0 (value 3): swap, giving `[1, 3, 8, 5]`. Index 0 is the root, so stop.
5. **Pop.** Save the root, 1. Move the last value (5) to the root: `[5, 3, 8]`. Children of index 0 are 3 and 8; the smaller is 3, and 5 is larger than it, so swap: `[3, 5, 8]`. Index 1 has no children, so stop. Return 1.
6. **Pop.** Save 3. Move 8 to the root: `[8, 5]`. Its only child is 5, which is smaller, so swap: `[5, 8]`. Return 3.

| After | Array | Root |
| --- | --- | --- |
| push 5, 3, 8 | `[3, 5, 8]` | 3 |
| push 1 | `[1, 3, 8, 5]` | 1 |
| pop (returns 1) | `[3, 5, 8]` | 3 |
| pop (returns 3) | `[5, 8]` | 5 |

Notice that `[1, 3, 8, 5]` is not sorted (8 comes before 5). Only the root is guaranteed to be the minimum. Popping everything one by one does give sorted order: 1, 3, 5, 8. That is heapsort.

### Building a heap from a full list

If you already have n items, you could push them one at a time (O(n log n)). There is a faster way called **heapify**: start at the last chair that has children and sift each one down, moving backwards to the root. Half the chairs are in the bottom row and need no work, a quarter can drop at most one row, an eighth at most two, and so on. The total adds up to O(n). Python's `heapq.heapify` does exactly this.

### Three patterns that use a heap

- **Top k.** To keep the 3 largest scores from a long stream, keep a min-heap holding at most 3 items. Push each score; if the heap grows to 4, pop the smallest. The root is always the weakest of your current top 3, ready to be kicked out. Cost O(n log k) instead of sorting everything. The flip is the part people forget: largest k uses a **min**-heap.
- **Merging k sorted lists.** Put the first item of each list in a min-heap. Pop the smallest, output it, and push the next item from the same list. The heap never holds more than k items, so N items in total cost O(N log k).
- **Running median.** Split the numbers seen so far into a "small half" kept in a max-heap and a "big half" kept in a min-heap, with equal sizes (or the small half one bigger). The largest of the small half and the smallest of the big half sit right at the middle, so the median is read off the two roots without sorting anything.

### What a heap cannot do well

Because only parent and child are ordered, a heap cannot quickly find an arbitrary item ("where is patient 42?") or list items in order. Finding is O(n). When you need to change a priority, the common trick is **lazy deletion**: push a new entry with the new priority and simply skip the outdated entry when it eventually reaches the top.

### How to spot it

- The problem says "k largest", "k smallest", "k most frequent" or "k closest".
- You must repeatedly take the minimum or maximum while new items keep arriving.
- You are merging several already sorted lists, files or streams.
- You need a median or percentile of a stream.
- An algorithm always expands "the cheapest option so far", as in Dijkstra's shortest paths or scheduling by earliest end time.
- In Python, reach for `heapq` (min-heap only; negate values for a max-heap). In JavaScript there is no built-in heap, so you write a small class.

## Core idea

### Priority queue vs heap

A **priority queue (PQ)** supports: `push(item, priority)`, `pop()` (remove the best), and `peek()`. A **heap** is the usual data structure behind it. They are not the same thing: PQ is the interface, heap is one implementation (others: sorted array, balanced BST, pairing heap, Fibonacci heap).

| Implementation | push | pop-min | peek |
| --- | --- | --- | --- |
| Unsorted array | O(1) | O(n) | O(n) |
| Sorted array | O(n) | O(1) | O(1) |
| Balanced BST | O(log n) | O(log n) | O(log n) |
| Binary heap | O(log n) | O(log n) | O(1) |

A **min-heap** keeps the smallest element at the root; a **max-heap** the largest. The **heap property** (min-heap version): every node's key is less than or equal to its children's keys. Note that this is weaker than the BST property: siblings are unordered, and a heap cannot do efficient search or sorted iteration. See [[binary-search-trees]] for contrast.

### Array layout

A binary heap is a **complete binary tree**: all levels full except possibly the last, which fills left to right. That shape means it needs no pointers; store it in a 0-indexed array:

- parent of `i`: `(i - 1) // 2`
- left child: `2i + 1`
- right child: `2i + 2`

```mermaid
flowchart TD
  A["1"] --> B["3"]
  A --> C["2"]
  B --> D["7"]
  B --> E["4"]
  C --> F["5"]
```

This min-heap is the array `[1, 3, 2, 7, 4, 5]`. Index 1 (value 3) has children at indices 3 and 4 (7 and 4) and parent at index 0. Height is floor(log2 n), so any root-to-leaf walk costs O(log n). (A 1-indexed layout, with children at `2i` and `2i + 1`, is also common in textbooks.)

### Sift up and sift down

Two primitives maintain the heap property; both swap along a single path, so each is O(log n).

- **Push (sift up / bubble up)**: append at the end (keeps completeness), then while the new item is smaller than its parent, swap with the parent.
- **Pop (sift down / heapify down)**: save the root; move the last element to the root; then while it is larger than its smaller child, swap with that child. Return the saved root.

```mermaid
flowchart LR
  P["push x"] --> A1["append at end"] --> U["sift up while smaller than parent"]
  O["pop"] --> R["take root"] --> M["move last to root"] --> S["sift down with smaller child"]
```

### Heapify in O(n)

To build a heap from an unsorted array, do not push n times (O(n log n)). Instead run sift down on every non-leaf node from the last parent (`n // 2 - 1`) back to index 0. This is **Floyd's heapify**: O(n). Why? Half the nodes are leaves and need no work; a quarter sit one level above leaves and sift at most 1; an eighth at most 2; and so on. The sum `n/4 * 1 + n/8 * 2 + n/16 * 3 + ...` converges to O(n). Python's `heapq.heapify` does exactly this. Heapsort ([[sorting-algorithms]]) is heapify followed by n pops.

### Library support

| Language | Structure | Notes |
| --- | --- | --- |
| Python | `heapq` module on a list | min-heap only; for a max-heap negate the keys; `heappush`, `heappop`, `heapify`, `heappushpop`, `heapreplace`, `nlargest`, `nsmallest`, `merge` |
| Java | `PriorityQueue` | min-heap by default; pass a comparator for max-heap |
| C++ | `std::priority_queue` | max-heap by default; use `greater<>` for min |
| JavaScript | none built in | implement a small class; some runtimes and libraries add one |
| Go | `container/heap` | you implement the interface |

Python tuples compare element by element, so `(priority, counter, item)` avoids comparing items that are not comparable when priorities tie.

Operations the plain heap cannot do cheaply: arbitrary **remove** or **decrease-key** (finding the item is O(n)). Common workaround: **lazy deletion**: push a new entry and discard outdated entries when popped (used in Dijkstra, see [[shortest-paths]]). An **indexed heap** keeps a position map for O(log n) updates.

### Pattern 1: top-k elements

To find the k largest of n items, keep a **min-heap of size k**: for each item, push it; if size exceeds k, pop the smallest. At the end the heap holds the k largest. Time O(n log k), space O(k). It works on streams too and is better than sorting when k is much smaller than n. Alternative: quickselect, expected O(n), but needs all data in memory. The same pattern gives "k most frequent words" (count with a hash map, then heap of size k) and "k closest points" (max-heap of size k on distance).

Mnemonic: to keep the **largest** k use a **min**-heap, so the weakest of the current top-k is at the root, ready to be evicted.

### Pattern 2: k-way merge

Merge k sorted lists (or files, or streams) by keeping a min-heap with the current head of each list. Pop the smallest, output it, push the next element from the same list. Each of the N total elements costs one push and one pop of a heap of size k, so time is O(N log k), space O(k). This is the merge step of external sorting and of LSM-tree compaction in databases.

### Pattern 3: running median with two heaps

Keep a **max-heap** `lo` for the smaller half and a **min-heap** `hi` for the larger half, with sizes balanced (`len(lo)` equals `len(hi)` or exceeds it by one). The median is `lo`'s top (odd count) or the average of both tops (even). To insert `x`: push to `lo`, move `lo`'s top to `hi`, and if `hi` is larger than `lo` move `hi`'s top back. Insert O(log n), median O(1).

```mermaid
flowchart LR
  L["max-heap lo: smaller half"] --- M["median at the tops"] --- H["min-heap hi: larger half"]
```

### Other heap problems

- **Task scheduler / meeting rooms II**: min-heap of end times, or max-heap of remaining task counts.
- **Merge intervals** variants and **Dijkstra**: min-heap keyed by distance.
- **Huffman coding**: repeatedly merge the two lowest-frequency nodes.
- **Kth largest in a stream**: size-k min-heap.
- **Reorganize string / rearrange**: max-heap of character counts.
- **Sliding window median**: two heaps with lazy deletion, or a sorted structure.

### Kinds of heaps

The array-based **binary heap** is the interview default, but other heaps trade simplicity for better bounds on specific operations.

| Heap | Idea | insert | pop-min | merge | decrease-key | Use when |
| --- | --- | --- | --- | --- | --- | --- |
| Binary heap | complete binary tree in an array | O(log n) | O(log n) | O(n) | O(log n) with index map | default, library `heapq` |
| d-ary heap | each node has d children (shallower tree) | O(log_d n) | O(d log_d n) | O(n) | O(log_d n) | many decrease-keys, cache-friendly (d = 4) |
| Binomial heap | forest of binomial trees, like binary addition | O(1) amortised | O(log n) | O(log n) | O(log n) | frequent merges |
| Fibonacci heap | lazy forest of trees, consolidates on pop | O(1) | O(log n) amortised | O(1) | O(1) amortised | dense-graph Dijkstra and Prim in theory |
| Pairing heap | simple tree, merge by linking roots | O(1) | O(log n) amortised | O(1) | about O(log n) | fast in practice, simple |
| Leftist / skew heap | tree biased to be right-light, merge is the core op | O(log n) | O(log n) | O(log n) | O(log n) | mergeable priority queue, simple code |
| Min-max heap | levels alternate min and max, both ends accessible | O(log n) | O(log n) | O(n) | O(log n) | double-ended priority queue |
| Treap / balanced BST | BST that also supports ordered queries | O(log n) | O(log n) | O(n) | O(log n) | need delete, rank or range too |

Also distinguish by order: **min-heap** and **max-heap** (flip the comparison or negate keys), and by element semantics: plain heap, **indexed heap** (supports update by id), and **lazy-deletion heap** (stale entries skipped on pop).

Example: a min-max heap holding `[1, 9, 8, 2]` lets you read both `min = 1` and `max = 9` in O(1), useful for a bounded cache that evicts either extreme. In practice use a binary heap; reach for a d-ary heap when decrease-key dominates and for Fibonacci or pairing heaps mostly for theory or very large graph workloads.

## Example

### Min-heap from scratch

```python
class MinHeap:
    def __init__(self):
        self.a: list[int] = []

    def push(self, x: int) -> None:
        a = self.a
        a.append(x)
        i = len(a) - 1
        while i > 0 and a[(i - 1) // 2] > a[i]:          # sift up
            p = (i - 1) // 2
            a[p], a[i] = a[i], a[p]
            i = p

    def pop(self) -> int:
        a = self.a
        top, last = a[0], a.pop()
        if a:
            a[0] = last                                   # move last to root
            i, n = 0, len(a)
            while True:                                   # sift down
                l, r, m = 2 * i + 1, 2 * i + 2, i
                if l < n and a[l] < a[m]: m = l
                if r < n and a[r] < a[m]: m = r
                if m == i: break
                a[i], a[m] = a[m], a[i]
                i = m
        return top

h = MinHeap()
for x in [5, 3, 8, 1]:
    h.push(x)
print([h.pop() for _ in range(4)])     # [1, 3, 5, 8]
```

```ts
class MinHeap {
  private a: number[] = [];
  push(x: number): void {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): number | undefined {
    const a = this.a;
    if (a.length === 0) return undefined;
    const top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l] < a[m]) m = l;
        if (r < a.length && a[r] < a[m]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
  get size(): number { return this.a.length; }
  peek(): number | undefined { return this.a[0]; }
}
```

Complexity: push and pop O(log n), peek O(1), space O(n).

### Top-k and k-way merge with heapq

```python
import heapq

def k_largest(nums: list[int], k: int) -> list[int]:
    h: list[int] = []
    for x in nums:
        heapq.heappush(h, x)
        if len(h) > k:
            heapq.heappop(h)            # evict the smallest, keep k largest
    return sorted(h, reverse=True)

print(k_largest([3, 2, 1, 5, 6, 4], 2))   # [6, 5]

def merge_k_sorted(lists: list[list[int]]) -> list[int]:
    h = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(h)                    # O(k)
    out = []
    while h:
        val, i, j = heapq.heappop(h)    # smallest current head
        out.append(val)
        if j + 1 < len(lists[i]):
            heapq.heappush(h, (lists[i][j + 1], i, j + 1))
    return out

print(merge_k_sorted([[1, 4, 7], [2, 5], [3, 6, 9]]))  # [1, 2, 3, 4, 5, 6, 7, 9]
# stdlib shortcut: heapq.merge(*lists) and heapq.nlargest(k, nums)
```

```ts
function kLargest(nums: number[], k: number): number[] {
  const h = new MinHeap();               // class from the previous example
  for (const x of nums) {
    h.push(x);
    if (h.size > k) h.pop();
  }
  const out: number[] = [];
  while (h.size) out.push(h.pop()!);
  return out.reverse();
}
```

Complexity: `k_largest` O(n log k) time, O(k) space. `merge_k_sorted` O(N log k) for N total elements, O(k) extra space besides output.

### Median of a data stream

```python
import heapq

class MedianFinder:
    def __init__(self):
        self.lo: list[int] = []          # max-heap via negation: smaller half
        self.hi: list[int] = []          # min-heap: larger half

    def add_num(self, x: int) -> None:
        heapq.heappush(self.lo, -x)
        heapq.heappush(self.hi, -heapq.heappop(self.lo))   # route through lo to keep order
        if len(self.hi) > len(self.lo):                     # rebalance: lo may exceed hi by 1
            heapq.heappush(self.lo, -heapq.heappop(self.hi))

    def find_median(self) -> float:
        if len(self.lo) > len(self.hi):
            return float(-self.lo[0])
        return (-self.lo[0] + self.hi[0]) / 2

m = MedianFinder()
for x in [5, 2, 8, 1]:
    m.add_num(x)
print(m.find_median())                   # 3.5  (sorted: 1 2 5 8)
```

Complexity: `add_num` O(log n), `find_median` O(1), space O(n). In TypeScript reuse `MinHeap` for `hi` and a second `MinHeap` storing negated values for `lo`, with the same logic.

## Pitfalls

- **Expecting a heap to be sorted.** Only the root is guaranteed; iterating the array does not give sorted order. To get sorted output, pop repeatedly (O(n log n)).
- **Python has only a min-heap.** For max-heap negate numbers, or for objects negate the key in a tuple. Remember to negate again on the way out.
- **Comparing uncomparable payloads** in tuples when priorities tie (`TypeError`). Add a unique tie-breaker counter or index.
- **Building by n pushes** and claiming O(n); it is O(n log n). Use `heapify` for O(n).
- **Wrong heap type for top-k.** Largest k needs a min-heap of size k. A max-heap of everything is O(n log n) and O(n) space.
- **Searching or deleting arbitrary elements** is O(n). Use lazy deletion or an indexed heap, or rethink with a balanced tree.
- **Off-by-one in index arithmetic.** 0-indexed children are `2i + 1` and `2i + 2`; mixing with 1-indexed formulas corrupts the heap.
- **Mutating an item's priority in place** after pushing it breaks the heap property; remove and reinsert instead.
- JavaScript: there is no built-in; do not use `Array.sort` after each insert (O(n log n) per push).

> **Note:** `heapq.nlargest(k, data)` is O(n log k); for k close to n, `sorted(data)[-k:]` is faster and simpler, and for k = 1 `max` is optimal. Know which tool fits the size of k.

## Revision questions

<details>
<summary>Why is building a heap with heapify O(n) and not O(n log n)?</summary>

Sift down only from non-leaf nodes, bottom to top. Most nodes are near the bottom and sift only a few levels: about n/4 nodes move at most 1, n/8 at most 2, and so on, giving a sum proportional to n. Pushing n elements one at a time costs O(log n) each, so O(n log n).

</details>

<details>
<summary>How do you find the k-th largest element in a stream or array, and what are the complexities?</summary>

Maintain a min-heap of size k. For each element push it and, if the size exceeds k, pop the smallest. The root is the k-th largest. O(n log k) time, O(k) space. Quickselect gives expected O(n) for a static array.

</details>

<details>
<summary>Merge k sorted lists efficiently.</summary>

Put the first element of each list into a min-heap along with list and index. Repeatedly pop the minimum, append it, and push the next element from the same list. Time O(N log k) for N total elements, space O(k).

</details>

<details>
<summary>Design a data structure that returns the median of a stream in O(log n) insert and O(1) query.</summary>

Two heaps: a max-heap for the lower half and a min-heap for the upper half, kept balanced so sizes differ by at most one. The median is the top of the larger heap or the average of both tops.

</details>

<details>
<summary>What is the difference between a heap and a binary search tree? When do you use each?</summary>

A heap only orders parent versus child, so it gives O(1) access to the min or max and O(log n) insert/extract, in a compact array. A BST orders the whole tree (left < node < right), so it supports search, sorted traversal and range queries in O(log n) when balanced. Use a heap for repeated "give me the best" operations; use a BST when you need ordered queries.

</details>

<details>
<summary>How do you implement decrease-key or deletion of an arbitrary element, and why is it hard?</summary>

A heap does not know where an element is, so locating it is O(n). Either keep a map from item to array index and update it during swaps (an indexed heap, O(log n)), or use lazy deletion: insert the updated entry and skip stale entries when they surface at pop time, as in Dijkstra.

</details>

## Related

- [[sorting-algorithms]] for heapsort and top-k alternatives such as quickselect
- [[trees-and-traversals]] for complete binary trees and their array layout
- [[binary-search-trees]] for ordered trees as an alternative priority queue
- [[shortest-paths]] where Dijkstra uses a min-heap
- [[greedy-algorithms]] for Huffman coding and scheduling with heaps
- [[intervals]] for meeting rooms and merging with heaps
- [[monotonic-stack-queue]] for an O(n) alternative to heap-based sliding window maximum
- [[python/collections-heapq-bisect]] for more on `heapq`
