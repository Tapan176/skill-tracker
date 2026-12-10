---
title: "Monotonic stack and monotonic queue"
summary: "Stacks and deques that keep their contents sorted by discarding useless elements. Solves next-greater-element, daily temperatures, largest rectangle in a histogram and sliding window maximum in O(n)."
parent: stacks-and-queues
order: 10
level: intermediate
tags: [dsa, stack, deque, monotonic]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/collections.html#collections.deque
  - https://leetcode.com/problems/next-greater-element-i/
  - https://leetcode.com/problems/largest-rectangle-in-histogram/
  - https://leetcode.com/problems/sliding-window-maximum/
  - https://cp-algorithms.com/data_structures/stack_queue_modification.html
---

## TL;DR

A **monotonic stack** is a stack whose elements are always kept in increasing (or decreasing) order: before pushing a new value you pop everything that would break the order. Each popped element has just found its answer (usually its "next greater" or "next smaller" neighbour). A **monotonic queue** does the same with a deque to track the maximum or minimum of a sliding window. Because each element is pushed and popped at most once, these algorithms are O(n) instead of O(n^2).

## Explained simply

### The problem, before any jargon

A whole family of questions has the same shape: "for each item in a list, find the nearest item after it that is bigger" (or smaller, or before it). For example, given a week of daily temperatures, how many days do you wait for a warmer day? Or, given a row of bars, how far can each bar stretch sideways before it hits a shorter one?

The obvious way is, for every item, walk forward until you find the answer. With n items that can take about n × n steps, which is far too slow for a list of a million numbers. The trick in this topic gets it down to about n steps by noticing that many items can be thrown away for good the moment something better arrives.

### The picture to keep in your head

Picture people walking one by one onto a stage from the left and lining up. You only care about this question for each person: "who is the first person to arrive after me who is taller than me?"

- The people still waiting for their answer stand in a line. That line is a **stack**: a list where you only add to or remove from one end, the top (here, the right end of the line).
- When a new person arrives, look at the end of the line. If the person standing there is shorter than the newcomer, the newcomer is exactly the answer they were waiting for. They get their answer and leave the line (**pop**). Check the new end of the line and repeat.
- Once nobody at the end is shorter, the newcomer joins the end of the line (**push**).
- Because shorter people always leave before a taller person joins behind them, the waiting line is always sorted from tallest (at the start) to shortest (at the end). A stack that stays sorted like this is a **monotonic stack** ("monotonic" means always going in one direction, here always decreasing).
- Someone who leaves was **dominated**: a newer, taller person made them irrelevant. That is the whole idea. You never need to look at a dominated item again.

Where the picture extends: for the **sliding window** questions ("the maximum of every group of k neighbouring numbers"), you also need to drop people from the front when they get too old. A list you can remove from at both ends is a **deque** (double-ended queue), and a sorted one is a **monotonic queue**.

### Step by step: daily temperatures

Temperatures: `[73, 74, 75, 71, 69, 72, 76, 73]`, days numbered 0 to 7. The answer for each day is "days until a warmer day", or 0 if there is none. The stack holds day numbers (we store positions, not temperatures, so we can compute distances); I show the temperature in brackets.

| Day | Temp | Popped (day: wait) | Stack after (bottom to top) |
| --- | --- | --- | --- |
| 0 | 73 | | 0(73) |
| 1 | 74 | day 0: 1 | 1(74) |
| 2 | 75 | day 1: 1 | 2(75) |
| 3 | 71 | | 2(75), 3(71) |
| 4 | 69 | | 2(75), 3(71), 4(69) |
| 5 | 72 | day 4: 1, day 3: 2 | 2(75), 5(72) |
| 6 | 76 | day 5: 1, day 2: 4 | 6(76) |
| 7 | 73 | | 6(76), 7(73) |

1. Day 0 (73): the stack is empty, so push day 0.
2. Day 1 (74): the top is day 0 at 73, which is cooler. Day 0's answer is 1 − 0 = 1. Pop it, then push day 1.
3. Day 2 (75): same thing, day 1's answer is 1.
4. Days 3 (71) and 4 (69) are cooler than the top, so nothing is answered. They are pushed. Notice the stack reads 75, 71, 69: decreasing.
5. Day 5 (72): the top is day 4 (69), cooler, so its answer is 5 − 4 = 1. Pop. The new top is day 3 (71), also cooler: answer 5 − 3 = 2. Pop. The new top is day 2 (75), warmer, so stop and push day 5.
6. Day 6 (76): pops day 5 (answer 1) and day 2 (answer 6 − 2 = 4).
7. Day 7 (73): cooler than 76, so pushed.
8. Days 6 and 7 are left on the stack at the end: no warmer day ever came, so their answers stay 0.

Final answer: `[1, 1, 4, 2, 1, 1, 0, 0]`.

### Why it is fast even with a loop inside a loop

The code has a `while` loop (popping) inside a `for` loop (each new day), which looks like n × n work. But count differently: each day is pushed exactly once and popped at most once. Over the whole run there are at most n pushes and n pops, so the total work is about 2n steps, written **O(n)**. Counting total work across the whole run instead of multiplying loop sizes is called **amortized analysis**.

### Choosing the direction

Two choices decide the variant:

- **Greater or smaller?** For "next greater" the stack is kept decreasing and you pop smaller items. For "next smaller", keep it increasing and pop larger items.
- **Strict or not?** Decide whether an equal value counts as "greater". Use `<` or `<=` on purpose and test with repeats like `[2, 2, 2]`.

A bonus: right after the pops, whatever is left on top is the **previous** greater item for the newcomer. One pass gives you both neighbours, which is how the "largest rectangle in a histogram" problem is solved: each bar stretches left to its previous shorter bar and right to its next shorter bar, and its rectangle is height × width.

### The sliding window version

For the maximum of every window of k numbers, keep a deque of positions whose values decrease from front to back. For each new number: pop from the back anything smaller or equal (it can never be a maximum again, since the newcomer is at least as big and stays in the window longer), push the newcomer at the back, and pop the front if it has slid out of the window. The front is always the current window's maximum. For `[1, 3, -1, -3, 5, 3, 6, 7]` with k = 3 this gives `[3, 3, 5, 5, 6, 7]`.

### How to spot it

- The question says "next greater", "next smaller", "previous", "how many days until", or "how far can it extend".
- You catch yourself writing "for each i, scan right until...".
- You need the max or min of every window of size k.
- A newer, better element makes older ones useless: that is the domination test, and if you cannot argue it, the pattern does not apply.
- Store positions (indices), not values, whenever the answer involves distances, widths or window edges.

## Core idea

### The problem family

Many interview questions ask, for each element, about the nearest element to the left or right that is bigger or smaller:

- Next greater element: for each `a[i]`, find the first `a[j] > a[i]` with `j > i`.
- Daily temperatures: how many days until a warmer day.
- Largest rectangle in a histogram: for each bar, how far can it extend left and right before meeting a shorter bar.
- Stock span, trapping rain water, sum of subarray minimums, and more.

The brute force is a nested loop, O(n^2). The observation behind the monotonic stack: when scanning, an element that is **dominated** can never be the answer for anything later, so you can discard it permanently.

### Monotonic stack, step by step

Take "next greater element to the right". Scan left to right and keep a stack of **indices whose answer is still unknown**. Keep the stack **decreasing in value** from bottom to top. For each new `a[i]`:

1. While the stack is non-empty and `a[top] < a[i]`: `a[i]` is the next greater element for `top`. Record the answer and pop.
2. Push `i`.

Why does this work? Anything remaining on the stack is waiting for a value larger than itself. If the new value is bigger than the top, it answers the top; the one beneath the top is larger than the top, so it may still wait. The stack therefore stays decreasing, and the loop pops exactly the elements this value resolves.

```mermaid
flowchart TD
  A["read a[i]"] --> B{"stack non-empty and a[top] < a[i]?"}
  B -- yes --> C["answer[top] = a[i]; pop"]
  C --> B
  B -- no --> D["push i"]
  D --> E["next i"]
```

Complexity: each index is pushed once and popped at most once, so the **total** work is O(n) even though there is a `while` loop inside a `for` loop. This is **amortized analysis**: do not multiply the loop bounds, count total pushes and pops.

### Which direction and which comparison?

| Question | Stack order (bottom to top) | Pop condition | Scan direction |
| --- | --- | --- | --- |
| Next greater to the right | decreasing | `a[top] < a[i]` | left to right |
| Next smaller to the right | increasing | `a[top] > a[i]` | left to right |
| Previous greater to the left | decreasing | pop while `a[top] <= a[i]`, then top is the answer | left to right |
| Previous smaller to the left | increasing | pop while `a[top] >= a[i]`, then top is the answer | left to right |

You can get "to the left" answers in the same pass: after popping, whatever remains on top is the previous greater (or smaller) element; if the stack is empty there is none. A single pass can therefore compute both the left and right neighbours for each element, which is how the histogram solution works.

**Ties:** decide whether equal elements count as "greater". Use `<` versus `<=` consistently. For problems that sum over subarrays (sum of subarray minimums) you must treat ties asymmetrically on the left and right, for example strict on one side and non-strict on the other, so each subarray is counted exactly once.

### Largest rectangle in a histogram

Given bar heights, find the largest rectangle that fits inside the histogram. For each bar `h[i]`, the best rectangle that uses `h[i]` as its limiting height extends left until a shorter bar and right until a shorter bar. That is "previous smaller" and "next smaller" for each bar.

Keep a stack of indices with **increasing** heights. When you meet a bar `h[i]` shorter than the top, the top bar can no longer extend right: its right boundary is `i`, its left boundary is the new top after popping (or the start). Width is `i - left - 1`. A sentinel bar of height 0 at the end flushes the stack.

```mermaid
flowchart LR
  S["scan bars left to right"] --> P["pop taller bars when a shorter bar arrives"]
  P --> R["popped bar: right edge = i, left edge = new top"]
  R --> A["area = height * width"]
```

### Monotonic queue: sliding window maximum

A **sliding window** of size k moves across an array. You want the maximum in every window. Using a heap costs O(n log k). A monotonic deque gives O(n).

Keep a deque of **indices**, with values **decreasing** from front to back. For each new index `i`:

1. Pop from the back while `a[back] <= a[i]` (those elements can never be a window maximum again: `a[i]` is newer and at least as large, so it outlives them).
2. Push `i` on the back.
3. If the front index is `<= i - k`, it has left the window: pop it from the front.
4. Once `i >= k - 1`, the front is the maximum of the current window.

Both ends of the deque are used: the back to maintain order, the front to expire old elements. That is why a deque, not a plain stack, is required. The same idea with the opposite comparison gives the sliding window minimum.

```mermaid
flowchart LR
  N["new element a[i]"] --> B["pop back while smaller or equal"]
  B --> PU["push i at back"]
  PU --> F["pop front if index out of window"]
  F --> M["front = window max"]
```

### How to recognise the pattern

- The question asks about the **nearest** bigger/smaller element, or how far something extends before being blocked.
- You are tempted to loop "from i to the right until..." for every i.
- A window or range is involved and you need its max/min in O(1) amortized.
- Elements get "dominated": a newer, better element makes an older one useless.

## Example

### Next greater element and daily temperatures

```python
def daily_temperatures(temps: list[int]) -> list[int]:
    n = len(temps)
    ans = [0] * n
    stack = []                         # indices, temps decreasing bottom to top
    for i, t in enumerate(temps):
        while stack and temps[stack[-1]] < t:
            j = stack.pop()
            ans[j] = i - j             # days waited for a warmer day
        stack.append(i)
    return ans                         # leftovers keep 0: no warmer day

print(daily_temperatures([73, 74, 75, 71, 69, 72, 76, 73]))
# [1, 1, 4, 2, 1, 1, 0, 0]
```

```ts
function dailyTemperatures(temps: number[]): number[] {
  const ans = new Array<number>(temps.length).fill(0);
  const stack: number[] = [];
  for (let i = 0; i < temps.length; i++) {
    while (stack.length && temps[stack[stack.length - 1]] < temps[i]) {
      const j = stack.pop()!;
      ans[j] = i - j;
    }
    stack.push(i);
  }
  return ans;
}
```

Complexity: O(n) time, O(n) space.

### Largest rectangle in histogram

```python
def largest_rectangle(heights: list[int]) -> int:
    stack = []                              # indices, heights increasing
    best = 0
    for i, h in enumerate(heights + [0]):   # sentinel 0 flushes the stack
        while stack and heights[stack[-1]] > h:
            height = heights[stack.pop()]
            left = stack[-1] if stack else -1
            width = i - left - 1            # between previous smaller and i
            best = max(best, height * width)
        stack.append(i)
    return best

print(largest_rectangle([2, 1, 5, 6, 2, 3]))   # 10 (bars 5 and 6, width 2)
```

```ts
function largestRectangle(heights: number[]): number {
  const h = [...heights, 0];                 // sentinel
  const stack: number[] = [];
  let best = 0;
  for (let i = 0; i < h.length; i++) {
    while (stack.length && h[stack[stack.length - 1]] > h[i]) {
      const height = h[stack.pop()!];
      const left = stack.length ? stack[stack.length - 1] : -1;
      best = Math.max(best, height * (i - left - 1));
    }
    stack.push(i);
  }
  return best;
}
```

Complexity: O(n) time, O(n) space. Equal heights: popping on `>` (strict) keeps equal bars on the stack; the last one computes the full width, so the result is still correct.

### Sliding window maximum

```python
from collections import deque

def max_sliding_window(nums: list[int], k: int) -> list[int]:
    dq = deque()                       # indices, values decreasing front to back
    out = []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()                   # dominated by the newer, larger x
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()               # front fell out of the window
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out

print(max_sliding_window([1, 3, -1, -3, 5, 3, 6, 7], 3))
# [3, 3, 5, 5, 6, 7]
```

```ts
function maxSlidingWindow(nums: number[], k: number): number[] {
  const dq: number[] = [];   // indices; use a head pointer to avoid shift()
  let head = 0;
  const out: number[] = [];
  for (let i = 0; i < nums.length; i++) {
    while (dq.length > head && nums[dq[dq.length - 1]] <= nums[i]) dq.pop();
    dq.push(i);
    if (dq[head] <= i - k) head++;
    if (i >= k - 1) out.push(nums[dq[head]]);
  }
  return out;
}
```

Complexity: O(n) time (each index enters and leaves once), O(k) space for the deque. Compare with a heap approach at O(n log k), see [[heaps-priority-queues]].

## Pitfalls

- **Storing values instead of indices.** Most variants need positions to compute distances, widths or window membership. Store indices and look values up.
- **Wrong strictness (`<` versus `<=`).** It changes how ties are handled. Test with duplicate values such as `[2, 2, 2]`.
- **Forgetting leftovers.** Elements still on the stack at the end have no next greater element. Initialise answers to 0 or -1 and decide what that means, or add a sentinel.
- **Computing histogram width incorrectly.** After popping, the left boundary is the new stack top (exclusive), or -1 if the stack is empty; width is `i - left - 1`, not `i - popped_index`.
- **Mixing up which end is which in the sliding window.** Back: maintain monotonic order. Front: expire old indices. Expire by index, not by value.
- **Using `shift()` on a JavaScript array** as `popleft`: O(n). Use a head pointer as above.
- **Treating the nested loops as O(n^2).** The work is amortized O(n); say so when explaining.
- Circular arrays ("next greater element II"): iterate `2n` indices with `i % n`, pushing only on the first pass.

> **Note:** A monotonic stack does not sort anything. It keeps a candidate set that is sorted as a side effect of throwing away dominated candidates. If you cannot argue why a discarded element is never needed again, the pattern does not apply.

## Revision questions

<details>
<summary>Explain why the monotonic stack solution to "next greater element" is O(n) even though it has a while loop inside a for loop.</summary>

Each index is pushed exactly once and popped at most once. The total number of pops across the whole run is at most n, so the inner loop's total work is bounded by n, giving O(n) overall (amortized analysis).

</details>

<details>
<summary>How do you find the largest rectangle in a histogram in O(n)?</summary>

Keep a stack of indices with increasing heights. When a bar shorter than the top arrives at index i, pop the top: its height is the limiting height, its right boundary is i and its left boundary is the new top (or -1). Area is `height * (i - left - 1)`. Append a zero-height sentinel to flush the stack. Equivalent to computing previous-smaller and next-smaller for each bar.

</details>

<details>
<summary>Compute the maximum of every sliding window of size k in O(n). Why a deque?</summary>

Maintain a deque of indices with decreasing values. Before pushing index i, pop from the back all smaller or equal elements (they can never be maximum again). Pop the front if its index is at most i - k. The front is the window maximum. You need both ends: the back to maintain order and the front to expire elements.

</details>

<details>
<summary>How would you modify next greater element to work on a circular array?</summary>

Loop over indices 0 to 2n - 1 using `i % n`. Only push indices during the first n iterations, but keep resolving pops during the second pass so that elements can find a greater value that wraps around. Remaining elements have no greater element.

</details>

<details>
<summary>How do you compute the sum of minimums over all subarrays?</summary>

For each element find the previous smaller (strict) and next smaller-or-equal (or the reverse) using monotonic stacks. The element is the minimum of `(i - left) * (right - i)` subarrays, so add `a[i]` times that count. The asymmetric tie handling ensures each subarray is attributed to exactly one minimum.

</details>

## Related

- [[stacks-and-queues]] for the underlying stack, queue and deque basics
- [[sliding-window]] for the general window technique; monotonic deques give window max/min
- [[heaps-priority-queues]] for the O(n log k) alternative to window maximum
- [[arrays-and-strings]] for array scanning patterns
- [[two-pointers]] for another way to remove an O(n^2) scan
- [[dsa-interview-patterns]] for when to reach for a monotonic structure
- [[python/collections-heapq-bisect]] for `deque` details
