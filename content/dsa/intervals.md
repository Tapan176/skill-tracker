---
title: "Interval problems"
summary: "Working with ranges [start, end]: sort by start or end, merge, insert, intersect, meeting rooms with a heap, sweep line and difference arrays, non-overlapping intervals, employee free time, in Python and TypeScript."
parent: greedy-algorithms
order: 10
level: intermediate
tags: [dsa, intervals, sorting, sweep-line]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/merge-intervals/
  - https://leetcode.com/problems/insert-interval/
  - https://leetcode.com/problems/meeting-rooms-ii/
  - https://leetcode.com/problems/non-overlapping-intervals/
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
---

## TL;DR

An **interval** is a range `[start, end]`. Almost every interval problem becomes easy after you **sort**: by start to merge or scan left to right, by end for greedy selection. Learn the overlap test (`a.start <= b.end and b.start <= a.end`), then pick one of four tools: sort and sweep (merge, insert), greedy by end (remove the fewest), a min-heap (meeting rooms), or a sweep line over start and end events (maximum overlap).

## Explained simply

### The problem, before any jargon

Many real questions are about stretches of time or space rather than single numbers. "Which meetings clash?" "How many meeting rooms do we need?" "When is everyone on the team free?" "Did the delivery van ever carry more than its capacity?" "Which booked hotel nights overlap?" Each item has a start and an end, and the questions are about how those stretches touch, overlap or leave gaps.

The naive way is to compare every item with every other item. With 10,000 meetings that is about 50 million pairs, and it is easy to miss cases such as one meeting sitting entirely inside another. The good news: almost every one of these problems becomes a single, simple left-to-right pass once the items are **sorted** the right way. Learning which way to sort, and one overlap test, covers most of the topic.

### The picture to keep in your head

Picture a day planner with each meeting drawn as a coloured bar on a timeline.

- Each bar is an **interval**, written `[start, end]`.
- Some problems count the end moment as part of the interval (a **closed** interval: both ends included). Others treat the end as the moment it becomes free (a **half-open** interval `[start, end)`). This decides whether a meeting ending at 10 and one starting at 10 clash. Always check which one the problem means.
- Two bars **overlap** when each starts no later than the other ends: `a.start <= b.end and b.start <= a.end` for closed intervals (use `<` for half-open ones).
- **Merging** two overlapping bars gives one bar from the earlier start to the later end. The **intersection** is the shared part, from the later start to the earlier end.
- Sorting the bars by start puts them in the order your eye reads the planner, left to right.
- Running a pen along the timeline, noting each moment a bar starts or ends, is a **sweep line**. The starts and ends are **events**.
- A pile of "when does each busy room free up?" notes, where you always look at the earliest one first, is a **min-heap** of end times (a structure that always hands you its smallest item quickly).

### Step by step: merging overlapping meetings

Input: `[1,3], [2,6], [8,10], [15,18], [17,20]`. Already sorted by start (otherwise sort first). Rule: if the next interval starts at or before the end of the last merged block, stretch that block's end to the **larger** of the two ends; otherwise start a new block.

| Next interval | Last block | Overlaps? | Output after |
| --- | --- | --- | --- |
| [1,3] | none | no | [1,3] |
| [2,6] | [1,3] | 2 <= 3, yes | [1,6] |
| [8,10] | [1,6] | 8 <= 6, no | [1,6], [8,10] |
| [15,18] | [8,10] | 15 <= 10, no | [1,6], [8,10], [15,18] |
| [17,20] | [15,18] | 17 <= 18, yes | [1,6], [8,10], [15,20] |

Result: `[1,6], [8,10], [15,20]`. Why "the larger end" matters: if the input had `[1,10]` followed by `[2,3]`, simply copying the new end would shrink the block to `[1,3]`. Taking `max(10, 3)` keeps it at `[1,10]`.

Cost: sorting takes O(n log n) time (grows slightly faster than the number of intervals), and the pass itself is O(n), one look per interval.

### Step by step: how many rooms?

Meetings `[0,30], [5,10], [15,20]`, half-open. Sort by start, keep a min-heap of end times of rooms in use.

1. `[0,30]`: no rooms yet. Open one. Heap: {30}.
2. `[5,10]`: earliest free time is 30, later than 5. Open another. Heap: {10, 30}.
3. `[15,20]`: earliest free time is 10, which is at or before 15, so that room is free. Reuse it: replace 10 with 20. Heap: {20, 30}.
4. Heap size is 2, so 2 rooms.

The sweep-line version gives the same answer: turn each meeting into `+1` at its start and `-1` at its end, sort the events by time, and keep a running total. Events: 0 (+1, total 1), 5 (+1, total 2), 10 (−1, total 1), 15 (+1, total 2), 20 (−1, total 1), 30 (−1, total 0). The largest total, 2, is the answer. When an end and a start share a time, process the `-1` first so touching meetings do not count as overlapping.

### The four sorting choices

- **Sort by start, then scan**: merging, inserting into a list, checking for any clash, finding gaps (everyone's free time is the gaps between the merged busy blocks).
- **Sort by end, then be greedy**: keep the most non-clashing intervals, or remove the fewest. Always keep the interval that ends soonest, because it frees the timeline earliest; drop anything that clashes with it. The number removed is the total minus the number kept.
- **Heap of end times or sweep of events**: "how many at the same time?" questions, such as rooms, maximum overlap or capacity.
- **Difference array**: when positions are small whole numbers (say 0 to 1,000), add the amount at the start position and subtract it just after the end, then take running totals. Every position's load appears in one pass, without sorting.

### How to spot it

- The input is a list of pairs called start/end, from/to, or open/close.
- The question asks about clashes, merging, gaps, free time, coverage or "at the same time".
- "Fewest to remove" or "most you can keep": sort by end, greedy.
- "Minimum rooms, servers, platforms or cars": heap or sweep line.
- Passengers, bookings or loads added over ranges of small positions: difference array.
- Before coding, write one example where an end equals a start and decide whether it is a clash. That single decision fixes most off-by-one bugs.

## Core idea

### Vocabulary and the overlap test

- An interval `[s, e]` covers positions from `s` to `e`. Some problems use **closed** intervals (both ends included), others **half-open** `[s, e)` where the end is excluded. Read the statement: whether `[1,2]` and `[2,3]` overlap depends on it.
- Two intervals **overlap** when each starts no later than the other ends: `a.s <= b.e and b.s <= a.e` (closed). For half-open intervals use strict `<`.
- **Merge** of overlapping intervals: `[min(a.s, b.s), max(a.e, b.e)]`.
- **Intersection**: `[max(a.s, b.s), min(a.e, b.e)]`, valid only if that start is at most that end.
- **Containment**: `a` contains `b` if `a.s <= b.s and b.e <= a.e`.

Possible relationships between two intervals A and B (A starts first): A ends before B starts (disjoint), A touches B at one point, A partly overlaps B, A contains B.

```mermaid
flowchart TD
  S["Interval problem"] --> Q1{"Need merged output or gaps?"}
  Q1 -->|yes| M["Sort by start, scan, extend last"]
  Q1 -->|no| Q2{"Keep or remove fewest intervals?"}
  Q2 -->|yes| G["Sort by end, greedy"]
  Q2 -->|no| Q3{"Count overlap, rooms, capacity?"}
  Q3 -->|yes| H["Min-heap of ends, or sweep line"]
  Q3 -->|no| Q4{"Two sorted lists?"}
  Q4 -->|yes| T["Two pointers"]
  Q4 -->|no| X["Point queries: sort plus binary search"]
```

### Pattern 1: sort by start, then scan (merge)

Sort by start. Keep an output list; for each interval, if it overlaps the last output interval (`cur.s <= last.e`) extend `last.e = max(last.e, cur.e)`, otherwise append it. Do not forget the `max`: a later interval may be fully inside the last one. Time O(n log n) for the sort, O(n) scan.

Variants of the same scan:

- **Merge Intervals**: output the merged list.
- **Can Attend Meetings**: after sorting, any `cur.s < prev.e` means a conflict.
- **Summary Ranges / Missing Ranges**: scan sorted numbers and emit gaps.
- **Employee Free Time**: flatten all employees' intervals, merge, and report the gaps between merged blocks.
- **Interval List Intersections** (two sorted lists): two pointers; intersect, then advance the pointer whose interval ends first.

### Pattern 2: insert into a sorted, disjoint list

Given sorted non-overlapping intervals and a new one, do three phases in a single pass: copy everything that ends before the new interval starts; merge everything overlapping it by widening the new interval; copy everything that starts after it ends. O(n) with no sort. For many inserts, use a balanced tree or a sorted structure (**Range Module**, **My Calendar I**: binary search on a sorted list or a tree map).

### Pattern 3: sort by end, greedy (selection and removal)

To keep the **maximum number** of non-overlapping intervals, sort by end and take an interval whenever its start is at least the last taken end. The number to **remove** is `n - kept` (Non-overlapping Intervals). The same shape solves **Minimum Number of Arrows to Burst Balloons** (sort by end, shoot at the end of the first balloon, skip all balloons that start at or before it) and **Maximum Length of Pair Chain**. Why by end: finishing earliest leaves the most room (see [[greedy-algorithms]]).

### Pattern 4: how many at once? (rooms, capacity, maximum overlap)

Three equivalent ways:

| Method | How | Time | Space | Notes |
| --- | --- | --- | --- | --- |
| Min-heap of end times | Sort by start; pop the heap root if it ends at or before this start (room reused); push this end; heap size is the number of rooms | O(n log n) | O(n) | Also tells you which room |
| Two sorted arrays | Sort starts and ends separately; walk with two pointers; a start before the next end opens a room | O(n log n) | O(n) | Shortest code, no heap |
| Sweep line / events | Turn each interval into `+1` at start and `-1` at end; sort events; running sum; the maximum is the answer | O(n log n) | O(n) | Easily extends to weights and queries |

**Tie-break at equal times.** If an interval ending at 10 and one starting at 10 are not considered overlapping (half-open), process `-1` before `+1`. Sorting event tuples `(time, delta)` does this automatically because `-1 < +1`.

### Sweep line and difference arrays

A **sweep line** moves left to right over **events**, keeping state that changes only at event points. It solves: maximum overlap (Meeting Rooms II), **My Calendar III** (maximum k-booking), **Car Pooling** (capacity), **The Skyline Problem** (heap of active heights), **Employee Free Time**, and "points covered by the most intervals".

When coordinates are small and bounded (for example, 0..10^5), use a **difference array**: `diff[s] += v; diff[e + 1] -= v;` then a prefix sum gives the value at every position in O(n + range) ([[prefix-sums]]). **Range Addition**, **Corporate Flight Bookings** and **Car Pooling** use this. For huge coordinates, **coordinate compression** (sort distinct endpoints and map them to indices) or an event map works instead.

### Point and stabbing queries

- **Is point `p` covered?** Merge intervals, then binary search the merged list ([[binary-search]]).
- **Minimum number of points to hit all intervals**: same as the arrows problem (greedy by end).
- **Find Right Interval**: sort start values with their original indices; binary search for the first start at least `end_i`.
- **Interval tree / segment tree**: when intervals are inserted and queried dynamically ([[segment-fenwick-trees]]).

### Variations worth recognising

| Problem family | Key idea | Complexity |
| --- | --- | --- |
| Merge Intervals | Sort by start, extend last with `max` | O(n log n) |
| Insert Interval | Three phases on a sorted list | O(n) |
| Interval List Intersections | Two pointers, advance the earlier end | O(m + n) |
| Non-overlapping Intervals / Balloons | Sort by end, greedy | O(n log n) |
| Meeting Rooms I | Sort, check adjacent | O(n log n) |
| Meeting Rooms II | Heap of ends or two arrays | O(n log n) |
| Car Pooling / Flight Bookings | Difference array or events | O(n + range) |
| My Calendar I | Sorted list plus binary search, or tree map | O(log n) per book |
| Employee Free Time | Merge all, take gaps | O(N log N) |
| Skyline | Events plus max-heap of heights with lazy deletion | O(n log n) |
| Remove Covered Intervals | Sort by start asc, end desc; track max end | O(n log n) |
| Minimum Interval to Include Each Query | Sort both; heap of (length, end) | O((n + q) log n) |
| Data Stream as Disjoint Intervals | Sorted map of merged intervals | O(log n) per add |

## Example

### Merge Intervals and Insert Interval

```python
def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    out = []
    for s, e in intervals:
        if out and s <= out[-1][1]:          # overlaps (closed intervals)
            out[-1][1] = max(out[-1][1], e)  # extend; max handles contained intervals
        else:
            out.append([s, e])
    return out

def insert(intervals, new):
    out, i, n = [], 0, len(intervals)
    while i < n and intervals[i][1] < new[0]:    # entirely before new
        out.append(intervals[i]); i += 1
    while i < n and intervals[i][0] <= new[1]:   # overlaps new: widen it
        new = [min(new[0], intervals[i][0]), max(new[1], intervals[i][1])]
        i += 1
    out.append(new)
    out.extend(intervals[i:])                    # entirely after new
    return out

print(merge([[1,3],[2,6],[8,10],[15,18],[17,20]]))   # [[1, 6], [8, 10], [15, 20]]
print(insert([[1,3],[6,9]], [2,5]))                  # [[1, 5], [6, 9]]
```

```ts
function merge(intervals: number[][]): number[][] {
  intervals.sort((a, b) => a[0] - b[0]);
  const out: number[][] = [];
  for (const [s, e] of intervals) {
    if (out.length && s <= out[out.length - 1][1]) {
      out[out.length - 1][1] = Math.max(out[out.length - 1][1], e);
    } else out.push([s, e]);
  }
  return out;
}

function insert(intervals: number[][], newInterval: number[]): number[][] {
  const out: number[][] = [];
  let i = 0;
  const n = intervals.length;
  let [ns, ne] = newInterval;
  while (i < n && intervals[i][1] < ns) out.push(intervals[i++]);
  while (i < n && intervals[i][0] <= ne) {
    ns = Math.min(ns, intervals[i][0]);
    ne = Math.max(ne, intervals[i][1]);
    i++;
  }
  out.push([ns, ne]);
  while (i < n) out.push(intervals[i++]);
  return out;
}
```

Complexity: `merge` O(n log n) time, O(n) space for the output; `insert` O(n) time, O(n) space.

### Meeting Rooms II (heap) and non-overlapping intervals (greedy)

```python
import heapq

def min_meeting_rooms(intervals):
    intervals.sort(key=lambda x: x[0])
    ends = []                                   # min-heap of end times of rooms in use
    for s, e in intervals:
        if ends and ends[0] <= s:               # earliest-ending room is free: reuse it
            heapq.heapreplace(ends, e)
        else:
            heapq.heappush(ends, e)             # need a new room
    return len(ends)

def erase_overlap_intervals(intervals):
    intervals.sort(key=lambda x: x[1])          # earliest end first
    kept, last_end = 0, float("-inf")
    for s, e in intervals:
        if s >= last_end:                       # half-open: touching is allowed
            kept += 1
            last_end = e
    return len(intervals) - kept

print(min_meeting_rooms([[0,30],[5,10],[15,20]]))        # 2
print(erase_overlap_intervals([[1,2],[2,3],[3,4],[1,3]]))  # 1
```

```ts
// Two-sorted-arrays version avoids needing a heap in TypeScript.
function minMeetingRooms(intervals: number[][]): number {
  const starts = intervals.map((x) => x[0]).sort((a, b) => a - b);
  const ends = intervals.map((x) => x[1]).sort((a, b) => a - b);
  let rooms = 0, e = 0;
  for (let s = 0; s < starts.length; s++) {
    if (starts[s] < ends[e]) rooms++;   // still occupied: need another room
    else e++;                           // a meeting ended: reuse its room
  }
  return rooms;
}

function eraseOverlapIntervals(intervals: number[][]): number {
  intervals.sort((a, b) => a[1] - b[1]);
  let kept = 0, lastEnd = -Infinity;
  for (const [s, e] of intervals) {
    if (s >= lastEnd) { kept++; lastEnd = e; }
  }
  return intervals.length - kept;
}
```

Complexity: rooms O(n log n) time, O(n) space; erase O(n log n) time, O(1) extra space beyond sorting. The sorted-arrays trick works because rooms are interchangeable; you only need counts.

### Sweep line: maximum overlap and Car Pooling with a difference array

```python
def max_overlap(intervals):
    events = []
    for s, e in intervals:
        events.append((s, 1))                   # a start adds one active interval
        events.append((e, -1))                  # an end removes one (half-open: -1 sorts before +1)
    events.sort()
    cur = best = 0
    for _, delta in events:
        cur += delta
        best = max(best, cur)
    return best

def car_pooling(trips, capacity):               # trips: [passengers, from, to], to is exclusive
    diff = [0] * 1002                           # constraint: positions 0..1000
    for p, a, b in trips:
        diff[a] += p
        diff[b] -= p
    load = 0
    for d in diff:
        load += d
        if load > capacity:
            return False
    return True

print(max_overlap([[1,4],[2,5],[4,6]]))         # 2  ([1,4) and [4,6) touch but do not overlap)
print(car_pooling([[2,1,5],[3,3,7]], 4))        # False
```

```ts
function maxOverlap(intervals: number[][]): number {
  const events: [number, number][] = [];
  for (const [s, e] of intervals) { events.push([s, 1]); events.push([e, -1]); }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // -1 before +1 at the same time
  let cur = 0, best = 0;
  for (const [, d] of events) { cur += d; best = Math.max(best, cur); }
  return best;
}

function carPooling(trips: number[][], capacity: number): boolean {
  const diff = Array(1002).fill(0);
  for (const [p, a, b] of trips) { diff[a] += p; diff[b] -= p; }
  let load = 0;
  for (const d of diff) { load += d; if (load > capacity) return false; }
  return true;
}
```

Complexity: sweep O(n log n) time, O(n) space; difference array O(n + R) time, O(R) space where R is the coordinate range.

## Pitfalls

- **Closed versus half-open.** Decide whether touching intervals `[1,2]` and `[2,3]` overlap before coding; it flips `<=` and `<` and the event tie-break.
- **Merging without `max` on the end.** `[1,10]` followed by `[2,3]` must keep end 10. Assigning `last.e = cur.e` shrinks the interval.
- **Sorting by the wrong key.** Merge needs start; maximum-keep greedy needs end. Mixed up, you get plausible wrong answers.
- **Mutating the input.** Sorting in place or editing `out[-1]` where `out` holds references to input lists changes the caller's data; copy if the problem forbids mutation.
- **Heap comparing the wrong thing.** For rooms, the heap holds end times, not intervals.
- **Large coordinates in a difference array.** If values reach 10^9, use events or coordinate compression instead of allocating a giant array.
- **Forgetting empty input** and single-interval input.
- **Inserting into a sorted list with `list.insert` repeatedly.** It is O(n) per insert; for a dynamic calendar use a tree structure or `bisect` with awareness of that cost.

> **Note:** Tie-breaking on equal timestamps is the most common source of off-by-one failures in sweep-line questions. Write down one example with an end equal to a start and decide the answer before choosing how to sort events.

## Revision questions

<details>
<summary>How do you merge overlapping intervals, and what is the complexity?</summary>

Sort by start. Keep an output list; if the current start is at most the last output end, set that end to the maximum of the two ends, otherwise append the current interval. O(n log n) time for the sort, O(n) scan, O(n) output.

</details>

<details>
<summary>Find the minimum number of meeting rooms. Give two approaches.</summary>

(1) Sort by start and keep a min-heap of end times; if the earliest end is at or before the new start, reuse that room, else add one. The heap size is the answer. (2) Sort starts and ends separately and sweep with two pointers, counting rooms in use; the maximum is the answer. Both O(n log n).

</details>

<details>
<summary>Why does sorting by end time give the maximum number of non-overlapping intervals?</summary>

Taking the interval that ends first leaves the largest remaining time for the others. Exchange argument: any optimal solution's first interval can be replaced by the earliest-ending one without creating a conflict, so greedy is optimal. Removals needed equal total minus kept.

</details>

<details>
<summary>How would you handle intervals with coordinates up to 10^9 for a "how many overlap at point x" question?</summary>

Use a sweep line over sorted events (start +1, end -1), or coordinate compression, rather than a difference array of size 10^9. For online queries, keep sorted starts and ends and binary search: count of starts at most x minus count of ends before x.

</details>

<details>
<summary>How do you intersect two sorted lists of disjoint intervals?</summary>

Two pointers. For intervals `a` and `b`, the intersection is `[max(a.s, b.s), min(a.e, b.e)]` if start is at most end. Then advance the pointer whose interval ends first, because it cannot intersect anything further in the other list. O(m + n).

</details>

<details>
<summary>How does the sweep line solve the Skyline Problem?</summary>

Create events for each building: (left, height, start) and (right, height, end). Sweep left to right, adding heights to a max-heap on starts and lazily removing on ends. After each x coordinate, if the max height changed, emit a key point. O(n log n).

</details>

## Related

- [[greedy-algorithms]] for the exchange argument behind sort-by-end
- [[sorting-algorithms]] for sorting with custom keys and stability
- [[heaps-priority-queues]] for the heap in Meeting Rooms II
- [[prefix-sums]] for difference arrays
- [[binary-search]] for point and stabbing queries
- [[two-pointers]] for interval list intersections
- [[segment-fenwick-trees]] for dynamic range updates and queries
- [[dsa-interview-patterns]] for choosing between these approaches in an interview
