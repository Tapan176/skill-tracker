---
title: "Sorting algorithms"
summary: "Simple O(n^2) sorts, merge sort, quicksort, heapsort, counting and radix sort; stability, in-place versus extra memory, the n log n comparison lower bound and what Timsort does in Python and JavaScript."
parent: null
order: 80
level: beginner
tags: [dsa, sorting, divide-and-conquer]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/howto/sorting.html
  - https://github.com/python/cpython/blob/main/Objects/listsort.txt
  - https://tc39.es/ecma262/#sec-array.prototype.sort
  - https://v8.dev/blog/array-sort
  - https://en.cppreference.com/w/cpp/algorithm/sort
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
---

## TL;DR

**Sorting** arranges items in order so later steps (binary search, merging, grouping, de-duplication) become cheap. Learn three families: simple quadratic sorts (bubble, selection, insertion; O(n^2), insertion is great on small or nearly sorted data), divide-and-conquer sorts running in O(n log n) (merge sort, quicksort, heapsort), and non-comparison sorts (counting, radix) that beat n log n when keys are small integers. In practice you call the built-in sort (Timsort in Python and in V8's `Array.prototype.sort`) and the interview is about understanding trade-offs: stability, space, worst case.

## Explained simply

### The problem, before any jargon

Imagine a list of 1,000,000 customer orders in the order they arrived, and you need the 50 most expensive, or all orders from the same customer next to each other, or a quick way to check whether order number 734,201 exists. On an unordered list each of those means scanning everything, every time. Once the list is **sorted** (put in order by some value, called the **key**), they become cheap: the biggest are at the end, equal keys sit together, and you can find any value by repeatedly halving the search range.

Sorting itself costs work, though, and the obvious methods get slow fast. A method that compares every item with every other item does about n × n steps: for 1,000 items that is 1,000,000 steps, for 1,000,000 items it is 1,000,000,000,000. The better methods need about n × log2(n) steps: roughly 10,000 for 1,000 items and 20,000,000 for a million. That gap is why there are several sorting algorithms and why the choice matters.

### The picture to keep in your head

Think of sorting a hand of playing cards. Each classic algorithm is a different way people actually do it.

- **Insertion sort**: pick up the cards one at a time and slide each new card into the right place among the cards already in your hand. If the cards arrive nearly in order, each one barely moves, so it is fast.
- **Selection sort**: look through the whole pile for the lowest card, put it first, then look for the next lowest, and so on.
- **Merge sort**: split the deck into two halves, sort each half (by splitting again, down to single cards, which are already sorted), then **merge** two sorted piles by repeatedly taking the lower of the two top cards.
- **Quicksort**: pick one card as the **pivot**, say a 7. Put every lower card to its left and every higher card to its right. The 7 is now in its final place. Repeat on each side. If you keep choosing the lowest card as the pivot, each round only places one card, which is the slow worst case.
- **Counting sort**: if cards only have ranks 1 to 13, set out 13 labelled boxes, drop each card in its box, and read the boxes in order. No card is ever compared with another.

Three words describe how an algorithm behaves:

- **Stable**: cards with equal rank stay in the order they started in. This matters when you sort records by one field after another.
- **In-place**: the sort rearranges the hand itself and needs almost no extra table space.
- **Comparison sort**: it only learns about the order by asking "is a smaller than b?". Insertion, selection, merge and quicksort are comparison sorts; counting sort is not.

### Step by step: insertion sort on five numbers

Sort `[5, 2, 4, 1, 3]`. The left part of the list is the "sorted hand"; each step takes the next number and shifts bigger numbers right until there is a gap for it.

| Step | Take | Numbers shifted right | List afterwards |
| --- | --- | --- | --- |
| 1 | 2 | 5 | `[2, 5, 4, 1, 3]` |
| 2 | 4 | 5 | `[2, 4, 5, 1, 3]` |
| 3 | 1 | 5, 4, 2 | `[1, 2, 4, 5, 3]` |
| 4 | 3 | 5, 4 | `[1, 2, 3, 4, 5]` |

1. Start with `5` alone: a hand of one card is sorted.
2. Take `2`. It is smaller than `5`, so `5` moves right and `2` goes in front.
3. Take `4`. Only `5` is bigger, so one shift.
4. Take `1`. It is smaller than everything, so three shifts.
5. Take `3`. `5` and `4` move right, and `3` lands after `2`.

Total shifts: 1 + 1 + 3 + 2 = 7. That number is exactly the count of **inversions** in the original list: pairs that are in the wrong order, like (5, 2) or (4, 1). That is why insertion sort is quick on nearly sorted data (few inversions) and slow on reversed data, which has the maximum: n(n-1)/2, so 10 for five items.

Now the same list with merge sort, shown on the first four numbers `[5, 2, 4, 1]`: split into `[5, 2]` and `[4, 1]`, split again into single numbers, merge `5` and `2` into `[2, 5]`, merge `4` and `1` into `[1, 4]`. The final merge compares top cards: 2 vs 1, take 1; 2 vs 4, take 2; 5 vs 4, take 4; then 5. Result `[1, 2, 4, 5]`. Each level of splitting touches every item once, and there are about log2(n) levels, which is where n log n comes from.

### Why n log n is the speed limit (for comparisons)

With n items there are n! possible orders (for 5 items, 120). Each comparison is a yes-or-no question, so at best it cuts the remaining possibilities in half. To narrow 120 possibilities down to one you need at least 7 questions in the worst case, because 2 to the power 7 is 128. In general you need about log2(n!) questions, which grows like n log n. So no comparison sort can beat n log n in the worst case. Counting sort escapes this limit only because it uses the key values directly, which works when keys are small whole numbers.

### The trade-offs in one sentence each

- **Insertion sort**: simple, stable, in-place, great for small or nearly sorted lists, slow (n squared) on big random ones.
- **Merge sort**: always n log n and stable, but needs an extra list as big as the input for merging.
- **Quicksort**: usually the fastest on arrays and in-place, but not stable, and n squared if the pivot is chosen badly (choose it at random to avoid that).
- **Heapsort**: always n log n and in-place, but not stable and slower in practice.
- **Counting sort**: n plus k steps, where k is the range of key values; excellent for small ranges, wasteful for huge ones.

### How you will use this

- Almost always you call the built-in sort. Python's `sorted()` and JavaScript's `Array.prototype.sort` use **Timsort**, a stable mix of merge sort and insertion sort that runs in about n steps on data that is already sorted.
- In JavaScript, `[10, 9, 1].sort()` gives `[1, 10, 9]` because the default compares values as text. Pass `(a, b) => a - b` for numbers.
- To sort by two fields with a stable sort, sort by the secondary field first, then by the primary one.
- When you only need the top few items, a heap or quickselect is cheaper than a full sort.
- In interviews, state the time, extra space and stability of whatever you choose, and why it suits the data.

## Core idea

### Vocabulary

- **Comparison sort**: decides order only by comparing two elements (`a < b`). Merge, quick, heap and insertion sort are comparison sorts.
- **In-place**: uses O(1) (or O(log n)) extra memory beyond the input.
- **Stable**: elements with equal keys keep their original relative order. Matters when sorting records by multiple criteria in passes (sort by name, then stably by age).
- **Adaptive**: runs faster when input is already close to sorted.
- **Inversion**: a pair `(i, j)` with `i < j` but `a[i] > a[j]`. A sorted array has 0; a reversed array has `n(n-1)/2`.

### The simple O(n^2) sorts

| Sort | Idea | Best | Average / Worst | Stable | In-place |
| --- | --- | --- | --- | --- | --- |
| Bubble | Repeatedly swap adjacent out-of-order pairs; largest "bubbles" to the end | O(n) with early-exit flag | O(n^2) | Yes | Yes |
| Selection | Find the minimum of the unsorted part, swap it to the front | O(n^2) | O(n^2) | No (swap long distance) | Yes |
| Insertion | Grow a sorted prefix; insert each new element into place by shifting | O(n) | O(n^2) | Yes | Yes |

**Insertion sort** deserves respect: its cost is `n + inversions`, so nearly sorted data is nearly linear, and its constant factor is small. Real libraries use it for tiny ranges (typically below 16 to 64 elements) inside faster algorithms. Selection sort does the minimum number of swaps (n - 1), useful only when writes are expensive. Bubble sort is mainly educational.

### Merge sort

**Divide and conquer**: split the array in halves, sort each recursively, **merge** the two sorted halves into one by repeatedly taking the smaller front element.

Recurrence: `T(n) = 2T(n/2) + O(n)` which solves to **O(n log n)** in every case (best, average, worst). Space: O(n) for the merge buffer. **Stable** if on ties you take from the left half first.

Merge sort is the algorithm of choice for **linked lists** (merging needs no random access and no extra buffer) and for **external sorting**, when data does not fit in memory: sort chunks, write them out, k-way merge them (see [[heaps-priority-queues]]). It is also the basis for counting inversions in O(n log n).

```mermaid
flowchart TD
  A["[5, 2, 4, 1]"] --> B["[5, 2]"]
  A --> C["[4, 1]"]
  B --> D["[5]"]
  B --> E["[2]"]
  C --> F["[4]"]
  C --> G["[1]"]
  D --> H["merge: [2, 5]"]
  E --> H
  F --> I["merge: [1, 4]"]
  G --> I
  H --> J["merge: [1, 2, 4, 5]"]
  I --> J
```

### Quicksort

Pick a **pivot**, **partition** the array so smaller elements go left and larger go right (the pivot is now in its final position), then recurse on both sides. There are two classic partition schemes: **Lomuto** (simple, one pointer scanning) and **Hoare** (two pointers moving inward, fewer swaps).

- Average: O(n log n). The partition step costs O(n) and splits roughly evenly on average.
- Worst: **O(n^2)** when each pivot is the minimum or maximum (for example first-element pivot on an already sorted array). Defences: **random pivot**, **median-of-three**, or **introsort**, which switches to heapsort when recursion depth exceeds about `2 log n` (C++ `std::sort` is an introsort in major implementations).
- Space: O(log n) stack if you always recurse into the smaller side first; O(n) worst otherwise.
- **Not stable** in its usual in-place form.
- Many equal keys can hurt a naive two-way partition (all equal gives O(n^2)); use **three-way partitioning** (Dutch national flag: `< pivot`, `== pivot`, `> pivot`).

Quicksort is usually fastest in practice for arrays because it is cache friendly and in-place, which is why it underlies many standard library sorts for primitive types.

**Quickselect** uses the same partition to find the k-th smallest element in expected O(n), recursing into only one side.

### Heapsort

Build a max **heap** (a binary tree stored in an array where parent >= children) in O(n), then repeatedly swap the max to the end and sift down. Time O(n log n) in all cases, space O(1), not stable, and poor cache behaviour, which is why it is slower than quicksort in practice. It is valuable as the worst-case guarantee inside introsort. See [[heaps-priority-queues]].

### Counting sort and radix sort

These do not compare elements, so they escape the n log n bound, but they need structure in the keys.

- **Counting sort**: for integer keys in a range `[0, k)`, count occurrences, take prefix sums to get positions, then place elements. Time O(n + k), space O(n + k). Stable when you place elements by iterating the input backwards.
- **Radix sort (LSD)**: sort by the least significant digit first using a stable sort (counting sort) for each digit. Time O(d * (n + b)) for d digits in base b. Good for fixed-width integers and strings of equal length.
- **Bucket sort**: distribute into buckets by value range, sort each bucket. O(n) expected for uniformly distributed data.

Use them when k (range) or d (digits) is small compared to `n log n`; they are bad when the key range is huge.

### The n log n lower bound

Any comparison sort can be modelled as a binary decision tree in which each leaf is one of the `n!` possible orderings. A binary tree with `n!` leaves has height at least `log2(n!)`, and by Stirling's approximation `log2(n!)` is Theta(n log n). So **no comparison sort can beat O(n log n) in the worst case**. Merge sort and heapsort are therefore asymptotically optimal. Counting and radix sort avoid the bound by not using only comparisons.

### Comparison table

| Algorithm | Best | Average | Worst | Extra space | Stable | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Insertion | n | n^2 | n^2 | 1 | Yes | Fast for small or nearly sorted |
| Selection | n^2 | n^2 | n^2 | 1 | No | Few swaps |
| Bubble | n | n^2 | n^2 | 1 | Yes | Educational |
| Merge | n log n | n log n | n log n | n | Yes | Linked lists, external sort |
| Quick | n log n | n log n | n^2 | log n | No | Fastest typical for arrays |
| Heap | n log n | n log n | n log n | 1 | No | Guaranteed bound, in-place |
| Counting | n + k | n + k | n + k | n + k | Yes | Integer keys in small range |
| Radix | d(n + b) | d(n + b) | d(n + b) | n + b | Yes | Fixed-width keys |

### What the built-ins use

- **Python** `list.sort()` and `sorted()`: **Timsort**, a stable hybrid of merge sort and insertion sort. It finds existing sorted **runs**, extends short runs with insertion sort to a minimum run length, and merges runs with rules that keep the merge tree balanced. Best case O(n) on already sorted (or reverse sorted) data; worst case O(n log n); O(n) extra space. Python 3.11 switched the run-merging policy to a powersort-style rule, but the behaviour described here is unchanged.
- **JavaScript** `Array.prototype.sort`: stable since ES2019 (required by the spec). V8 has used Timsort since version 7.0 (Chrome 70). **Default comparison is by string value**, so `[10, 9, 1].sort()` gives `[1, 10, 9]`; pass `(a, b) => a - b` for numbers.
- **Java**: `Arrays.sort` for primitives uses a dual-pivot quicksort (not stable, which does not matter for primitives); for objects, `Arrays.sort` and `Collections.sort` use Timsort (stable).
- **C++**: `std::sort` is an unstable introsort in common implementations (the standard only requires O(n log n) worst case since C++11); `std::stable_sort` is stable.
- **Go**: `sort.Slice` is not stable; `sort.SliceStable` is. `slices.Sort` uses pattern-defeating quicksort.

Rule of thumb: use the built-in unless the problem is *about* sorting. In interviews, state its complexity (O(n log n)) and whether its stability matters.

### More sorts and how to classify them

Sorts can be grouped along several axes, which is useful when an interviewer asks "which sort would you use here?".

- **Comparison vs non-comparison**: comparison sorts (merge, quick, heap, insertion, shell) are bounded by O(n log n); counting, radix and bucket exploit key structure.
- **Internal vs external**: internal sorts fit in memory; **external** sorts (external merge sort) sort chunks, spill them to disk, and k-way merge.
- **Stable vs unstable**, **in-place vs not**, **adaptive vs not** (see vocabulary above).
- **Online vs offline**: insertion sort is online (it can sort a stream as items arrive); most others need all the data first.

Extra algorithms worth knowing:

| Sort | Idea | Time | Stable | When |
| --- | --- | --- | --- | --- |
| Shell sort | insertion sort over shrinking gaps (n/2, n/4, ... 1) | about O(n^1.3) to O(n^2) by gap sequence | No | medium arrays, embedded code, no recursion |
| Cocktail (bidirectional bubble) | bubble pass forward then backward | O(n^2) | Yes | teaching |
| Gnome / comb sort | swap-based; comb uses a shrinking gap ratio of about 1.3 | O(n^2), comb about O(n log n) average | Gnome yes, comb no | simplicity |
| Tree sort | insert into a BST, read inorder | O(n log n) average, O(n^2) worst | Yes (with care) | streaming with ordered output |
| Bucket sort | spread values into ranges, sort each bucket | O(n) expected, uniform data | Yes | floats in [0, 1) |
| MSD radix sort | sort by the most significant digit first, recurse into groups | O(d * n) | Yes | variable-length strings |
| LSD radix sort | least significant digit first, stable passes | O(d * (n + b)) | Yes | fixed-width integers |
| Timsort | find runs, merge with insertion sort for short runs | O(n) best, O(n log n) worst | Yes | real-world, partly sorted data |
| Introsort | quicksort that falls back to heapsort | O(n log n) worst | No | C++ `std::sort` |
| Bogo sort | shuffle until sorted | O(n * n!) expected | No | a joke; never use |

Example: shell sort on `[9, 8, 3, 7, 5, 6, 4, 1]` with gap 4 first compares 9 with 5 and 8 with 6, moving small values far in one swap, so the final gap-1 insertion pass has little left to do. Choose by data: nearly sorted gives insertion or Timsort, small integer range gives counting, uniform floats gives bucket, huge data on disk gives external merge sort, and anything else the built-in.

## Example

### Merge sort (stable, O(n log n))

```python
def merge_sort(a: list[int]) -> list[int]:
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:          # <= keeps equal items in original order (stable)
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    out.extend(left[i:]); out.extend(right[j:])
    return out

print(merge_sort([5, 2, 4, 1, 3]))      # [1, 2, 3, 4, 5]
```

```ts
function mergeSort(a: number[]): number[] {
  if (a.length <= 1) return a;
  const mid = a.length >> 1;
  const left = mergeSort(a.slice(0, mid)), right = mergeSort(a.slice(mid));
  const out: number[] = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}
```

Complexity: time O(n log n) always, space O(n) (plus O(log n) recursion).

### Quicksort with random pivot and Lomuto partition

```python
import random

def quicksort(a: list[int], lo: int = 0, hi: int | None = None) -> None:
    if hi is None:
        hi = len(a) - 1
    while lo < hi:
        p = random.randint(lo, hi)           # random pivot defeats sorted-input worst case
        a[p], a[hi] = a[hi], a[p]
        pivot, i = a[hi], lo
        for j in range(lo, hi):              # Lomuto partition
            if a[j] < pivot:
                a[i], a[j] = a[j], a[i]
                i += 1
        a[i], a[hi] = a[hi], a[i]            # pivot to its final slot i
        # recurse into the smaller side, loop on the larger: stack depth O(log n)
        if i - lo < hi - i:
            quicksort(a, lo, i - 1); lo = i + 1
        else:
            quicksort(a, i + 1, hi); hi = i - 1

arr = [9, 4, 7, 3, 3, 8, 1]
quicksort(arr)
print(arr)                                    # [1, 3, 3, 4, 7, 8, 9]
```

```ts
function quicksort(a: number[], lo = 0, hi = a.length - 1): void {
  while (lo < hi) {
    const p = lo + Math.floor(Math.random() * (hi - lo + 1));
    [a[p], a[hi]] = [a[hi], a[p]];
    const pivot = a[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      if (a[j] < pivot) { [a[i], a[j]] = [a[j], a[i]]; i++; }
    }
    [a[i], a[hi]] = [a[hi], a[i]];
    if (i - lo < hi - i) { quicksort(a, lo, i - 1); lo = i + 1; }
    else { quicksort(a, i + 1, hi); hi = i - 1; }
  }
}
```

Complexity: expected O(n log n), worst O(n^2) (vanishingly unlikely with a random pivot), space O(log n). With many duplicates Lomuto degrades; use three-way partitioning.

### Counting sort and stability in practice

```python
def counting_sort(a: list[int], k: int) -> list[int]:
    """Sort integers in range [0, k)."""
    count = [0] * k
    for x in a:
        count[x] += 1
    for v in range(1, k):                    # prefix sums: count[v] = number of items <= v
        count[v] += count[v - 1]
    out = [0] * len(a)
    for x in reversed(a):                    # iterate backwards to stay stable
        count[x] -= 1
        out[count[x]] = x
    return out

print(counting_sort([4, 2, 2, 8, 3, 3, 1], 9))   # [1, 2, 2, 3, 3, 4, 8]

# Stable multi-key sort with the built-in: sort by age, then by name for ties
people = [("bo", 30), ("al", 25), ("cy", 30), ("di", 25)]
people.sort(key=lambda p: p[0])              # secondary key first
people.sort(key=lambda p: p[1])              # primary key; stability preserves name order
print(people)   # [('al', 25), ('di', 25), ('bo', 30), ('cy', 30)]
```

```ts
const people: [string, number][] = [["bo", 30], ["al", 25], ["cy", 30], ["di", 25]];
// Array.prototype.sort is stable since ES2019 (Node 11+, all modern browsers)
people.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
console.log([10, 9, 1].sort());              // [ 1, 10, 9 ] default is string order
console.log([10, 9, 1].sort((a, b) => a - b)); // [ 1, 9, 10 ]
```

Complexity of counting sort: O(n + k) time and space.

## Pitfalls

- **Default JavaScript sort is lexicographic.** `[10, 2, 1].sort()` returns `[1, 10, 2]`. Always pass a numeric comparator. Also `a - b` can overflow or misbehave with `NaN`, `Infinity - Infinity`; compare explicitly when values may be extreme.
- **Using a comparator that is inconsistent** (not a strict weak ordering, for example returns a boolean `a > b` in JavaScript): behaviour is implementation defined.
- **Assuming quicksort is O(n log n) always.** Sorted input with first/last pivot is O(n^2) and can overflow the stack. Randomise or use introsort.
- **Ignoring stability** when sorting records in several passes; unstable sorts scramble earlier passes.
- **Off-by-one in merge and partition** boundaries (`mid`, `hi` inclusive versus exclusive). Fix a convention and keep it.
- **Hidden O(n) copies:** slicing in recursive merge sort allocates; in an interview note it, or pass index ranges and use one auxiliary buffer.
- **Counting sort with a huge key range** wastes memory; negative values need an offset.
- **Sorting when you only need part:** top-k is O(n log k) with a heap or O(n) expected with quickselect, not a full O(n log n) sort.

> **Note:** "Stable" and "in-place" are independent. Merge sort is stable but not in-place; heapsort is in-place but not stable; insertion sort is both; quicksort is neither (in its standard form).

## Revision questions

<details>
<summary>Compare merge sort and quicksort. When would you choose each?</summary>

Merge sort is O(n log n) in all cases, stable, and needs O(n) extra space; it suits linked lists, stability needs and external sorting. Quicksort is O(n log n) on average and O(n^2) worst case, in-place and not stable, but is cache friendly and typically faster on arrays. Choose quicksort (with random or median pivot) for in-memory arrays of primitives, merge sort when stability or guaranteed bounds matter.

</details>

<details>
<summary>Why can't a comparison sort beat O(n log n)?</summary>

The algorithm must distinguish among n! orderings; each comparison gives at most a binary answer, so the decision tree needs at least n! leaves and height at least `log2(n!)`, which is Theta(n log n).

</details>

<details>
<summary>What is a stable sort and why does it matter?</summary>

A stable sort keeps equal keys in their original relative order. It lets you sort by multiple keys with successive passes (secondary key first, primary last) and keeps UI lists from shuffling equal items. Radix sort also depends on a stable inner sort.

</details>

<details>
<summary>How do you sort a million integers between 0 and 1000 faster than n log n?</summary>

Counting sort: count occurrences in an array of size 1001, prefix sum, and place; O(n + k) = about a million operations.

</details>

<details>
<summary>What does Python's built-in sort use, and what is its best and worst case?</summary>

Timsort, a stable hybrid of merge sort and insertion sort that exploits existing runs. Best case O(n) on already sorted data, worst case O(n log n), O(n) extra space.

</details>

<details>
<summary>Find the k-th largest element in an unsorted array. What are your options?</summary>

Sort and index: O(n log n). Min-heap of size k: O(n log k) time, O(k) space. Quickselect: expected O(n), worst O(n^2), modifies the array. For streaming data use the heap.

</details>

## Related

- [[big-o-complexity]] for the notation and recurrences used here
- [[heaps-priority-queues]] for heapsort, top-k and k-way merge
- [[binary-search]] which requires sorted input
- [[recursion-and-backtracking]] for the recursion used in divide and conquer
- [[linked-lists]] where merge sort is the preferred sort
- [[intervals]] for sort-then-sweep problems
- [[greedy-algorithms]] where sorting by a key is the first step
- [[python/collections-heapq-bisect]] for `heapq` and `bisect`
