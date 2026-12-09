---
title: "Big-O, time and space complexity"
summary: "How to describe how an algorithm's cost grows with input size: O, Omega and Theta, common complexity classes, analysing loops and recursion, the master theorem, amortised analysis and space including the call stack."
parent: null
order: 20
level: beginner
tags: [dsa, complexity, big-o, analysis]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://www.bigocheatsheet.com/
  - https://docs.python.org/3/library/stdtypes.html#common-sequence-operations
  - https://wiki.python.org/moin/TimeComplexity
  - https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/
---

## TL;DR

**Big-O** describes how an algorithm's running time or memory use grows as the input size `n` grows, ignoring constants and small terms. You count basic operations as a function of `n`, keep the dominant term, and compare classes: O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n) < O(n!). Recursion is analysed with recurrences (and the master theorem), and some operations are cheap only on average over many calls, which is **amortised** analysis.

## Explained simply

### The problem, before any jargon

Suppose two programmers write a function that checks whether a list contains a duplicate. Both versions give the right answer on your small test of 10 items. Which one will still be usable with a million items?

You cannot decide by timing them on your laptop. The time depends on the machine, the language and the particular input. What you can do is ask a machine-independent question: **as the input gets bigger, how fast does the amount of work grow?** The answer to that question is what **Big-O** notation expresses. It tells you which program survives growth and which one collapses.

### The picture to keep in your head

Think of looking up a word in a paper dictionary.

- **Page by page from the front.** Twice as many pages takes twice as long. The work grows in a straight line with the size `n` of the dictionary. This is **linear**, written **O(n)**.
- **Open the middle, pick a half, repeat.** Doubling the dictionary adds just one extra step. This is **logarithmic**, written **O(log n)**. (A logarithm here means "how many times can you halve `n` before reaching 1".)
- **Compare every word with every other word** to find rhymes. Doubling the words quadruples the work. This is **quadratic**, written **O(n^2)**.
- **Look at the cover only.** The work does not depend on size at all. This is **constant**, written **O(1)**.

Big-O keeps the shape of the growth and ignores the details. Reading two pages at a time makes you twice as fast, but it is still a straight line, so we still call it O(n). Formally, O gives an **upper bound**: the cost grows no faster than the stated shape, for large enough inputs. **Omega** is the matching lower bound, and **Theta** is both together (a tight bound).

Where the picture breaks: Big-O ignores constants, so an O(n) algorithm with a huge constant can be slower than an O(n^2) one on small inputs. It is a tool for predicting growth, not a stopwatch.

### Step by step: counting a nested loop

Count how many times the inner line runs for `n = 4`:

```python
count = 0
for i in range(n):          # i = 0, 1, 2, 3
    for j in range(i):      # j runs i times
        count += 1
```

1. When `i = 0`, the inner loop runs 0 times.
2. When `i = 1`, it runs 1 time.
3. When `i = 2`, it runs 2 times.
4. When `i = 3`, it runs 3 times.
5. Total: 0 + 1 + 2 + 3 = 6.
6. In general the total is 0 + 1 + ... + (n-1) = n(n-1)/2, which expands to n^2/2 - n/2.
7. Apply the two simplification rules. **Drop constants:** the 1/2 in front goes away. **Drop lower-order terms:** the n part is small next to n^2 when n is large. What is left is **O(n^2)**.

Quick check on how bad this gets, using operation counts rather than seconds:

| n | O(log n) | O(n) | O(n log n) | O(n^2) |
| --- | --- | --- | --- | --- |
| 10 | about 4 | 10 | about 40 | 100 |
| 1,000 | about 10 | 1,000 | about 10,000 | 1,000,000 |
| 1,000,000 | about 20 | 1,000,000 | about 20,000,000 | 1,000,000,000,000 |

At a million items, a quadratic algorithm needs a trillion steps. That is the reason Big-O matters.

### The four rules you use every day

1. **Drop constants:** 3n and 100n are both O(n).
2. **Drop lower-order terms:** n^2 + 5n + 7 is O(n^2).
3. **Sequential steps add, keep the larger:** an O(n) loop followed by an O(n^2) loop is O(n^2).
4. **Nested steps multiply:** a loop of n iterations whose body costs O(m) is O(n * m). If you have two separate inputs of sizes a and b, say O(a + b), not O(n).

Also remember the cases. The **worst case** is the most work over all inputs of that size, and is what Big-O usually reports. Linear search is O(1) in the best case (first item matches) and O(n) in the worst.

### Recursion and the amortised idea

A recursive function's cost is described by a **recurrence**, an equation that gives the cost for size n using the cost for smaller sizes. For example, binary search does O(1) work and then solves a problem half the size: T(n) = T(n/2) + O(1), which is O(log n). Merge sort splits in two halves and does O(n) work to merge: T(n) = 2T(n/2) + O(n). Drawing the recursion as a tree helps: there are about log n levels, each level does about n work in total, so the result is O(n log n).

**Amortised** cost is the average cost per operation over a worst-case sequence, with no randomness. A dynamic array (a Python list) is the classic case. Most appends are cheap, but when the buffer is full it allocates a bigger one and copies everything. With doubling, the copying over n appends totals 1 + 2 + 4 + ... + n, which is less than 2n. So n appends cost O(n) in total, which is **O(1) amortised per append**, even though one single append can cost O(n).

### Space counts too

**Space complexity** is the extra memory used as the input grows. A recursion of depth d uses O(d) memory on the **call stack** (each active call keeps a frame), even if it allocates nothing else. Slicing `arr[1:]` in Python copies the data, so a recursion that slices on every call quietly turns into O(n^2) time and space.

### How to spot it

- A single loop over the input: usually O(n).
- A loop inside a loop over the same input: usually O(n^2).
- The problem size is halved each step (binary search, balanced tree lookup): O(log n).
- Sorting the data first: O(n log n), which often dominates.
- Trying every subset: O(2^n). Every ordering: O(n!). Both are unusable beyond small n.
- A hash table lookup: O(1) on average.
- When asked for complexity in an interview, state time and space, and say whether you count the input.

## Core idea

### What we are measuring

We cannot compare algorithms by stopwatch because results depend on the machine, language and input. Instead we count **elementary operations** (a comparison, an addition, an array access) as a function of the input size `n`. What matters is the **growth rate**: what happens to the cost when `n` doubles or grows tenfold.

### The notations

- **O(f(n))** ("big-O"): an **upper bound**. The cost grows no faster than `f(n)` (up to a constant factor, for large `n`).
- **Omega(f(n))**: a **lower bound**. The cost grows at least as fast as `f(n)`.
- **Theta(f(n))**: a **tight bound**. Both upper and lower; the cost grows exactly like `f(n)`.

In interviews, people say "O(n)" and usually mean the tight bound for the case under discussion. Strictly, saying "binary search is O(n)" is true but useless, because O is only an upper bound. A good habit: give the tightest bound you can.

Formally, `f(n) = O(g(n))` if there are constants `c > 0` and `n0` such that `f(n) <= c * g(n)` for all `n >= n0`.

### Simplification rules

1. **Drop constants:** `3n` and `100n` are both O(n).
2. **Drop lower-order terms:** `n^2 + 5n + 7` is O(n^2).
3. **Add** costs of sequential steps and keep the larger: a loop of O(n) followed by a loop of O(n^2) is O(n^2).
4. **Multiply** costs of nested steps: a loop of `n` iterations containing an O(m) body is O(n * m).
5. Different inputs get different variables. Two separate arrays of sizes `a` and `b` give O(a + b), not O(n).

### Best, average and worst case

The **worst case** is the maximum cost over all inputs of size `n`; it is what Big-O usually reports. The **best case** is the minimum, rarely useful. The **average case** needs an assumption about the input distribution. Example: quicksort is O(n log n) on average with a random pivot and O(n^2) in the worst case; linear search is O(1) best, O(n) worst and average.

### Common classes

| Class | Name | Example | n = 1,000 (approx. operations) |
| --- | --- | --- | --- |
| O(1) | constant | array index, hash lookup (average) | 1 |
| O(log n) | logarithmic | binary search, balanced BST lookup | 10 |
| O(n) | linear | scan an array, one pass | 1,000 |
| O(n log n) | linearithmic | merge sort, heap sort, sorting in general | 10,000 |
| O(n^2) | quadratic | nested loops over pairs, bubble sort | 1,000,000 |
| O(n^3) | cubic | naive matrix multiply, Floyd-Warshall | 10^9 |
| O(2^n) | exponential | all subsets, naive recursive Fibonacci | astronomically large |
| O(n!) | factorial | all permutations | astronomically large |

The numbers are illustrative operation counts, not timings.

### Analysing loops

```python
for i in range(n):          # n iterations
    do_something()          # O(1)  -> O(n)

for i in range(n):
    for j in range(n):      # n * n
        do_something()      # -> O(n^2)

for i in range(n):
    for j in range(i):      # 0 + 1 + ... + (n-1) = n(n-1)/2
        do_something()      # still O(n^2)

i = 1
while i < n:                # i doubles each time: log2(n) iterations
    i *= 2                  # -> O(log n)
```

Watch for loops whose bound shrinks geometrically: `n + n/2 + n/4 + ... = 2n`, which is O(n), not O(n log n).

### Analysing recursion

A recursive function's cost satisfies a **recurrence relation**: `T(n)` expressed using `T` of smaller inputs.

- Factorial-style linear recursion: `T(n) = T(n-1) + O(1)` gives O(n).
- Binary search: `T(n) = T(n/2) + O(1)` gives O(log n).
- Merge sort: `T(n) = 2T(n/2) + O(n)` gives O(n log n).
- Naive Fibonacci: `T(n) = T(n-1) + T(n-2) + O(1)` gives about O(1.618^n), usually quoted as exponential.

Draw the **recursion tree**: count nodes per level and the work per node. Merge sort has `log n` levels and each level does O(n) total work.

```mermaid
flowchart TD
  A["n: work n"] --> B["n/2: work n/2"]
  A --> C["n/2: work n/2"]
  B --> D["n/4"]
  B --> E["n/4"]
  C --> F["n/4"]
  C --> G["n/4"]
```

Every level sums to n work, and there are about log n levels, so the total is O(n log n).

### Master theorem (introduction)

For recurrences of the form `T(n) = a * T(n/b) + O(n^d)` with `a >= 1`, `b > 1`, `d >= 0` (this is the common "simple" form used in interviews):

| Condition | Result | Intuition |
| --- | --- | --- |
| `d > log_b(a)` | `O(n^d)` | the top-level work dominates |
| `d = log_b(a)` | `O(n^d * log n)` | every level costs about the same |
| `d < log_b(a)` | `O(n^(log_b a))` | the leaves dominate |

Examples: merge sort `a=2, b=2, d=1`, so `log_2 2 = 1 = d`, giving O(n log n). Binary search `a=1, b=2, d=0`, `log_2 1 = 0 = d`, giving O(log n). Karatsuba-style `a=3, b=2, d=1`: `log_2 3 ~ 1.58 > 1`, giving O(n^1.58). The theorem does not cover every recurrence (for example uneven splits such as `T(n) = T(n-1) + T(n-2)`), where you use a recursion tree instead.

### Amortised analysis

Some operations are usually cheap but occasionally expensive. **Amortised** cost is the average cost per operation over a worst-case sequence of operations, with no randomness involved. This differs from average-case analysis.

The classic example is a **dynamic array** (Python `list`, Java `ArrayList`, C++ `vector`, JS arrays in practice). It holds a fixed-size buffer. When the buffer is full, it allocates a bigger one (often doubling in some implementations; CPython uses a growth factor of about 1.125 plus a constant, other runtimes use 1.5 or 2) and copies everything. A single append can cost O(n), but over `n` appends, with doubling, the copies total `1 + 2 + 4 + ... + n < 2n`. So `n` appends cost O(n) total, which is **O(1) amortised per append**.

```mermaid
flowchart LR
  A["cap 1: append"] --> B["cap 2: copy 1"]
  B --> C["cap 4: copy 2"]
  C --> D["cap 8: copy 4"]
  D --> E["cap 16: copy 8"]
```

Two ways to prove such bounds: the **aggregate method** (total cost of `n` operations divided by `n`, as above) and the **potential or accounting method** (each cheap append "pays" a few extra coins stored for the later copy). Other amortised examples: hash table resize, union-find with path compression, the sliding-window pointers that each only move forward.

### Space complexity

**Space complexity** counts the extra memory an algorithm uses as a function of `n`. Conventions:

- **Auxiliary space** is the extra memory beyond the input. Interviewers usually mean this when they ask "what is the space complexity?" Say clearly whether you count the input and output.
- **Recursion uses the call stack.** Each active call holds a **stack frame**. A recursion of depth `d` uses O(d) stack space even if it allocates nothing else. Recursive DFS on a path-like tree is O(n) stack; on a balanced tree it is O(log n). Merge sort is O(n) auxiliary for the temporary arrays plus O(log n) stack.
- Creating a new array or string of size `n` costs O(n). Slicing `arr[1:]` in Python copies, so a recursion that slices at every call is O(n^2) time and space in total.
- In-place algorithms use O(1) extra space (two pointers, reversing an array by swapping).

## Example

### Example 1: spot the complexity

```python
def has_duplicate_slow(nums):          # O(n^2) time, O(1) space
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                return True
    return False

def has_duplicate_fast(nums):          # O(n) average time, O(n) space
    seen = set()
    for x in nums:
        if x in seen:                  # O(1) average hash lookup
            return True
        seen.add(x)
    return False

def has_duplicate_sort(nums):          # O(n log n) time, O(1) or O(n) space
    nums = sorted(nums)                # sorted() makes a copy: O(n) space
    return any(a == b for a, b in zip(nums, nums[1:]))
```

This is the classic time-space trade-off: the hash set buys speed with memory; sorting sits in the middle.

### Example 2: a recurrence in code

```ts
// T(n) = 2T(n/2) + O(n): merge sort -> O(n log n) time, O(n) auxiliary space
function mergeSort(a: number[]): number[] {
  if (a.length <= 1) return a;                       // base case, O(1)
  const mid = a.length >> 1;
  const left = mergeSort(a.slice(0, mid));           // T(n/2)
  const right = mergeSort(a.slice(mid));             // T(n/2)
  const out: number[] = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length)        // merge: O(n)
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  return out.concat(left.slice(i), right.slice(j));
}
```

### Example 3: amortised append

Appending 8 items to a doubling array starting at capacity 1 triggers copies of 1, 2 and 4 elements (at sizes 1, 2 and 4 being full), total copies 7, plus 8 writes, so 15 steps for 8 appends, under 2 steps per append. For n appends the total stays below 3n, hence O(1) amortised.

### Example 4: hidden cost

```python
s = ""
for ch in chars:        # n iterations
    s += ch             # strings are immutable: each += may copy -> O(n) each
# worst case O(n^2) total in general; CPython sometimes optimises it, but do not rely on it.
# Prefer "".join(chars): O(n).
```

## Pitfalls

- **Confusing worst and average case.** Hash map lookups are O(1) on average but O(n) in the worst case with adversarial collisions; quicksort is O(n^2) in the worst case. State which one you mean.
- **Forgetting that library calls have a cost.** `x in list` is O(n), `list.insert(0, x)` is O(n), `sorted()` is O(n log n), string concatenation in a loop can be O(n^2), and slices copy. Know the cost of what you call.
- **Treating different inputs as one variable.** Matching a string of length `m` against a text of length `n` is O(m * n) or O(n + m), not "O(n^2)". Use separate letters, and for grids use rows and columns (`R * C`).
- **Ignoring recursion stack space.** "O(1) space" is wrong if your DFS recurses `n` deep.
- **Mixing up amortised and average.** Amortised is a guaranteed bound over a sequence of operations; average depends on a probability model.
- **Dropping things that are not constants.** `O(n * k)` with `k` up to `n` is not O(n). Only drop true constants.
- **Treating the integer size as constant when it is not.** Operations on huge numbers (big integers, long strings used as keys) cost more than O(1); hashing a string key of length `L` costs O(L).

> **Note:** Big-O hides constants and ignores cache behaviour, so it predicts scaling, not speed at a given `n`. An O(n log n) sort with good memory locality often beats an O(n) algorithm that chases pointers. Use Big-O to choose a design, then measure if performance really matters. See [[python/performance]] for profiling.

## Revision questions

<details>
<summary>What is the difference between O, Omega and Theta?</summary>

O is an upper bound on growth, Omega is a lower bound and Theta is both (a tight bound). Binary search is O(log n) and also Theta(log n) in the worst case. Saying it is O(n^2) is technically true but not useful, so give the tightest bound you can.

</details>

<details>
<summary>Why is appending to a dynamic array O(1) amortised even though resizing costs O(n)?</summary>

Resizing happens rarely and its cost is spread across the many cheap appends before it. With geometric growth (for example doubling), the copy costs sum to 1 + 2 + 4 + ... + n, less than 2n, so n appends cost O(n) in total and O(1) per append amortised. This is a worst-case guarantee over a sequence, not a probabilistic average.

</details>

<details>
<summary>Solve T(n) = 2T(n/2) + O(n), and explain why binary search differs.</summary>

By the master theorem, a = 2, b = 2, d = 1 and log_2(2) = 1 = d, so every level does about n work across log n levels, giving O(n log n). Binary search has T(n) = T(n/2) + O(1): a = 1, d = 0, log_2(1) = 0 = d, giving O(log n) because only one half is explored and each level does constant work.

</details>

<details>
<summary>What is the space complexity of recursive DFS on a binary tree with n nodes?</summary>

It is O(h), where h is the tree height, because the call stack holds one frame per level of the current path. That is O(log n) for a balanced tree and O(n) for a skewed one. This is auxiliary space and ignores the tree itself.

</details>

<details>
<summary>Is a hash map lookup really O(1)? When is it not?</summary>

It is O(1) on average, assuming a good hash function and a bounded load factor, with resizes amortised. In the worst case, many keys collide into the same bucket and the lookup degrades to O(n) (or O(log n) if buckets are tree-ified, as in Java 8+ HashMap). Hashing a key also costs time proportional to the key's size, for example string length.

</details>

<details>
<summary>An algorithm loops i from 1 to n, and for each i loops j from i to n in steps of i. What is its complexity?</summary>

The inner loop runs about n/i times, so the total is n * (1 + 1/2 + 1/3 + ... + 1/n), the harmonic series, which is about n ln n. The complexity is O(n log n). This pattern appears in sieve algorithms.

</details>

## Related

- [[problem-solving-approach]] for turning constraints into a target complexity
- [[arrays-and-strings]] for dynamic arrays and string immutability costs
- [[hashing]] for why lookups are O(1) on average
- [[sorting-algorithms]] for O(n log n) algorithms and the comparison lower bound
- [[recursion-and-backtracking]] for recursion cost and stack depth
- [[dynamic-programming]] for turning exponential recursion into polynomial time
- [[python/performance]] for measuring real running time
