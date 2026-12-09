---
title: "Stacks, queues and deques"
summary: "LIFO stacks, FIFO queues and double-ended deques: how they behave, how to implement them, and the classic problems they solve (valid parentheses, queue via two stacks, BFS, min stack)."
parent: null
order: 60
level: beginner
tags: [dsa, stack, queue, deque]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/collections.html#collections.deque
  - https://docs.python.org/3/tutorial/datastructures.html
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array
  - https://en.cppreference.com/w/cpp/container/deque
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayDeque.html
---

## TL;DR

A **stack** gives you the most recently added item first (LIFO: last in, first out). A **queue** gives you the oldest item first (FIFO: first in, first out). A **deque** (double-ended queue) lets you add and remove at both ends. All three support their core operations in O(1), and they show up constantly: matching brackets, undo history, the function call stack, breadth-first search, and task scheduling.

## Core idea

### The three abstract data types

An **abstract data type (ADT)** is a set of operations with defined behaviour, independent of how it is stored. Stacks, queues and deques are ADTs; arrays and linked lists are possible **backing stores** (the concrete structure that holds the data).

| ADT | Add | Remove | Peek | Order | Real-world picture |
| --- | --- | --- | --- | --- | --- |
| Stack | `push` (top) | `pop` (top) | `top` / `peek` | LIFO | Stack of plates |
| Queue | `enqueue` / `offer` (back) | `dequeue` / `poll` (front) | `front` | FIFO | Line at a ticket counter |
| Deque | push/pop at front and back | push/pop at front and back | both ends | either | Browser tab strip you can edit at either end |

All operations are O(1) when implemented correctly. "Correctly" matters: it is the most common trap, covered below.

```mermaid
flowchart LR
  subgraph Stack
    direction TB
    S3["top: 30"] --> S2["20"] --> S1["bottom: 10"]
  end
  subgraph Queue
    direction LR
    Q1["front: 10"] --> Q2["20"] --> Q3["back: 30"]
  end
```

### Stack

A stack has a single open end, the **top**. `push(x)` places `x` on top; `pop()` removes and returns the top; `peek()` reads it without removing. Popping from an empty stack is an error (underflow), so check `isEmpty` first.

Where stacks appear:

- **Call stack.** Every function call pushes a **stack frame** (arguments, local variables, return address); returning pops it. This is why deep recursion overflows: the stack has a fixed size. Any recursion can be converted to a loop with an explicit stack, which is the standard way to avoid stack overflow (see [[recursion-and-backtracking]] and [[trees-and-traversals]]).
- **Undo/redo**, browser back button, expression evaluation, and parsing (compilers use stacks to match nested structure).
- **Depth-first search** on graphs ([[graphs-basics]]).
- **Monotonic stacks** for "next greater element" problems ([[monotonic-stack-queue]]).

In Python a `list` is a perfectly good stack: `append` and `pop` at the end are amortized O(1). In JavaScript/TypeScript use an array with `push` and `pop`.

### Queue

A queue has a **front** (where items leave) and a **back** (where they enter). The ordering is fairness: first come, first served.

Where queues appear: **breadth-first search** (BFS), task and job scheduling (see [[operating-systems/cpu-scheduling]] for round-robin), buffering between a fast producer and a slow consumer, and message brokers ([[backend/message-queues]]).

The naive implementation traps beginners. If you use an array and remove from the front (`list.pop(0)` in Python, `array.shift()` in JavaScript), every remaining element shifts left, so each dequeue is **O(n)**. Fixes:

- **Python:** use `collections.deque`, a doubly linked list of blocks with O(1) operations at both ends.
- **Circular buffer (ring buffer):** a fixed-size array with `head` and `tail` indices that wrap around using modulo. O(1) and cache friendly. Used in the Java `ArrayDeque` and many OS kernels.
- **Two-index array:** keep a `head` index and just advance it on dequeue (the memory is not reclaimed until you compact).
- **Linked list:** keep head and tail pointers; enqueue at tail, dequeue at head.

In JavaScript, `shift()` is often optimized by engines for small arrays, but you should not rely on it in interview code; use a head index or a deque class.

### Deque

A **deque** (pronounced "deck") supports O(1) insertion and removal at both ends. It subsumes both stack and queue: use only one end for a stack, use opposite ends for a queue. Deques power the **sliding window maximum** algorithm ([[monotonic-stack-queue]]) and the **0-1 BFS** trick (push weight-0 edges to the front, weight-1 edges to the back) used in [[shortest-paths]].

| Language | Stack | Queue / Deque |
| --- | --- | --- |
| Python | `list` (`append`, `pop`) | `collections.deque` (`append`, `popleft`, `appendleft`, `pop`) |
| TypeScript/JS | `Array` (`push`, `pop`) | No built-in deque; array + head index, or a small linked list/ring buffer class |
| Java | `ArrayDeque` (prefer over legacy `Stack`) | `ArrayDeque`, `LinkedList` |
| C++ | `std::stack` | `std::queue`, `std::deque` |

Java's old `Stack` class extends `Vector` and is synchronized (slow); the Javadoc recommends `ArrayDeque` instead.

### Classic problem 1: valid parentheses

Given a string of `()[]{}`, decide whether brackets are balanced and correctly nested. Scan left to right; push every opening bracket; on a closing bracket, the top of the stack must be its matching opener. At the end the stack must be empty.

Why a stack: the **most recent unmatched** opener must close first. That is exactly LIFO.

### Classic problem 2: queue using two stacks

Implement a FIFO queue with only stack operations. Use an **in** stack and an **out** stack. Enqueue pushes onto `in`. Dequeue pops from `out`; if `out` is empty, first pop everything from `in` and push it onto `out` (which reverses the order, so the oldest item is now on top). Each element moves at most twice, so the cost is **amortized O(1)** per operation, though a single dequeue can be O(n).

```mermaid
flowchart LR
  E["enqueue(x)"] --> IN["in-stack"]
  IN -- "when out is empty: move all" --> OUT["out-stack"]
  OUT --> D["dequeue()"]
```

### Classic problem 3: min stack

Design a stack that also returns the minimum in O(1). Store, with each element, the minimum of the stack up to and including that element (a second stack, or tuples). Pop removes both.

### Classic problem 4: BFS with a queue

BFS explores a graph level by level: the queue holds the **frontier**. Start with the source; repeatedly dequeue a node, enqueue its unvisited neighbours. Because FIFO order processes all distance-d nodes before distance-(d+1) nodes, BFS finds shortest paths in **unweighted** graphs. Mark nodes visited when you enqueue (not when you dequeue) to avoid duplicate entries. Full treatment in [[graphs-basics]].

### Kinds of stacks and queues

Besides the plain LIFO and FIFO shapes, several variants show up in practice.

| Variant | Rule | Backing structure | Example | Use when |
| --- | --- | --- | --- | --- |
| Array stack | LIFO, grows at the end | dynamic array | Python `list` | default stack |
| Linked stack | LIFO, push and pop at head | singly linked list | functional languages | no resizing spikes |
| Simple (linear) queue | FIFO | linked list or two-index array | BFS frontier | general FIFO |
| Circular queue | FIFO in a fixed array, indices wrap with modulo | ring buffer | keyboard buffer, `ArrayDeque` | bounded memory, no shifting |
| Deque | push and pop at both ends | block list or ring buffer | sliding window maximum | both stack and queue behaviour |
| Input-restricted deque | insert at one end only, remove at both | deque | scheduling variants | rare, exam favourite |
| Output-restricted deque | insert at both ends, remove at one | deque | rare, exam favourite | rare |
| Priority queue | removes the highest priority first, not oldest | heap (see [[heaps-priority-queues]]) | Dijkstra, task schedulers | order by importance |
| Monotonic stack / deque | keeps elements sorted by popping violators | stack or deque | next greater element ([[monotonic-stack-queue]]) | nearest bigger or smaller |
| Blocking queue | producers wait when full, consumers when empty | bounded buffer plus locks | Java `BlockingQueue`, Go channels | thread hand-off |
| Concurrent / lock-free queue | many threads add and remove safely | CAS-based linked list | `ConcurrentLinkedQueue` | high-throughput servers |
| Message queue | durable, distributed FIFO with acknowledgements | broker | see [[backend/message-queues]] | decoupling services |

Circular queue example with capacity 4: after `enqueue(1), enqueue(2), enqueue(3), dequeue()` then `enqueue(4), enqueue(5)`, the tail wraps to index 0 using `tail = (tail + 1) % 4`; keep a `size` counter (or leave one slot empty) to tell full from empty.

## Explained simply

A **stack** is a pile of plates in a cafeteria. You add to the top, and the plate you take is the top one. If you want the bottom plate, you must lift off everything above it. That is why "the most recently opened bracket must close first" is a stack problem: the innermost thing is always on top.

A **queue** is a line at a coffee shop. People join at the back and are served from the front. Nobody cuts in. A BFS is a rumour spreading: first the friends of the source hear it, then friends of friends, in order of distance, because the line serves people in the order they joined.

A **deque** is a line where the manager can also let VIPs join at the front, or let people at the back leave. It is a queue with extra doors.

Queue from two stacks, as a story: you have two piles of plates. You always add new plates to pile A. When someone asks for the oldest plate and pile B is empty, you flip pile A plate-by-plate onto pile B. The oldest plate, which was at the bottom of A, is now on top of B. You serve from B until it is empty, then flip again.

## Example

### Valid parentheses (stack)

```python
def is_valid(s: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs:                       # closing bracket
            if not stack or stack.pop() != pairs[ch]:
                return False                  # nothing to match, or wrong type
        else:                                 # opening bracket
            stack.append(ch)
    return not stack                          # leftover openers mean unbalanced

assert is_valid("([]{})") is True
assert is_valid("(]") is False
assert is_valid("((") is False
```

```ts
function isValid(s: string): boolean {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  for (const ch of s) {
    if (ch in pairs) {
      if (stack.length === 0 || stack.pop() !== pairs[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
}
```

Complexity: time O(n) (each character pushed and popped at most once), space O(n) worst case (all openers).

### Queue from two stacks (amortized O(1))

```python
class MyQueue:
    def __init__(self):
        self.inp, self.out = [], []

    def push(self, x: int) -> None:
        self.inp.append(x)

    def _shift(self) -> None:
        if not self.out:                      # only refill when out is empty
            while self.inp:
                self.out.append(self.inp.pop())

    def pop(self) -> int:
        self._shift()
        return self.out.pop()

    def peek(self) -> int:
        self._shift()
        return self.out[-1]

    def empty(self) -> bool:
        return not self.inp and not self.out
```

```ts
class MyQueue {
  private inp: number[] = [];
  private out: number[] = [];

  push(x: number): void { this.inp.push(x); }

  private shift(): void {
    if (this.out.length === 0) {
      while (this.inp.length) this.out.push(this.inp.pop()!);
    }
  }
  pop(): number { this.shift(); return this.out.pop()!; }
  peek(): number { this.shift(); return this.out[this.out.length - 1]; }
  empty(): boolean { return this.inp.length === 0 && this.out.length === 0; }
}
```

Complexity: `push` O(1); `pop`/`peek` amortized O(1) (each element is moved at most once from `inp` to `out`); space O(n). The key rule: never refill `out` while it is non-empty, or you break the order.

### BFS level order with deque

```python
from collections import deque

def bfs_levels(graph: dict[int, list[int]], start: int) -> list[list[int]]:
    seen = {start}
    q = deque([start])
    levels = []
    while q:
        level = []
        for _ in range(len(q)):               # freeze this level's size
            node = q.popleft()                # O(1) at the left end
            level.append(node)
            for nxt in graph.get(node, []):
                if nxt not in seen:
                    seen.add(nxt)             # mark when enqueued
                    q.append(nxt)
        levels.append(level)
    return levels

g = {1: [2, 3], 2: [4], 3: [4], 4: []}
print(bfs_levels(g, 1))   # [[1], [2, 3], [4]]
```

```ts
function bfsLevels(graph: Map<number, number[]>, start: number): number[][] {
  const seen = new Set<number>([start]);
  let frontier: number[] = [start];
  const levels: number[][] = [];
  while (frontier.length) {
    levels.push(frontier);
    const next: number[] = [];
    for (const node of frontier) {
      for (const nb of graph.get(node) ?? []) {
        if (!seen.has(nb)) { seen.add(nb); next.push(nb); }
      }
    }
    frontier = next;      // swapping arrays per level avoids shift()
  }
  return levels;
}
```

Complexity: O(V + E) time, O(V) space. The TypeScript version sidesteps the missing deque by processing one level per array.

### Min stack

```python
class MinStack:
    def __init__(self):
        self.s = []                           # stores (value, min_so_far)

    def push(self, x):
        m = x if not self.s else min(x, self.s[-1][1])
        self.s.append((x, m))

    def pop(self):
        return self.s.pop()[0]

    def top(self):
        return self.s[-1][0]

    def get_min(self):
        return self.s[-1][1]                  # O(1)
```

Complexity: every operation O(1), space O(n).

## Pitfalls

- **Using `list.pop(0)` or `array.shift()` as dequeue.** It is O(n) per call and turns BFS into O(n^2) in the worst case. Use `deque`, a head index, or level-by-level arrays.
- **Popping or peeking an empty stack/queue.** Python raises `IndexError`; in JavaScript `pop()` returns `undefined` silently, which can cause hard-to-find bugs. Guard with an emptiness check.
- **Marking BFS nodes visited on dequeue.** The same node can be enqueued many times before it is processed. Mark on enqueue.
- **Refilling the output stack while it still has items** in the two-stack queue. This corrupts FIFO order.
- **Forgetting the final emptiness check** in bracket matching: `"(("` never triggers a mismatch, only leftover openers.
- **Reaching for recursion with unbounded depth.** Python's default recursion limit is about 1000 frames and JavaScript engines overflow at roughly 10,000 or so frames depending on frame size; convert to an explicit stack for inputs of 10^5 and above.
- **Mutating a collection while iterating** over it (for example popping from a stack in a `for` loop over the same list).
- Java: using the legacy `Stack` or `Vector`; prefer `ArrayDeque`.

> **Note:** "Amortized O(1)" means the average cost over any sequence of operations is O(1), even though an individual operation (like the big transfer in the two-stack queue) can cost O(n). Interviewers often ask you to justify it: each element is moved between stacks at most once, so total work for n operations is O(n).

## Revision questions

<details>
<summary>How would you check whether a string of brackets is balanced, and why does a stack fit?</summary>

Push each opener; on a closer, pop and compare with the matching opener; at the end the stack must be empty. A stack fits because the innermost (most recently opened) bracket must be closed first, which is LIFO. Time O(n), space O(n).

</details>

<details>
<summary>Implement a queue using two stacks. What is the time complexity of each operation?</summary>

Push to an `in` stack. For pop/peek, if `out` is empty move all of `in` into `out` (reversing order), then pop from `out`. Push is O(1); pop/peek is O(n) worst case but amortized O(1) because each element is moved at most once.

</details>

<details>
<summary>Why is `list.pop(0)` a poor queue in Python, and what do you use instead?</summary>

It removes the first element and shifts all others, so it costs O(n). Use `collections.deque` and `popleft()`, which is O(1).

</details>

<details>
<summary>Design a stack that supports push, pop, top and get-min all in O(1).</summary>

Store with each element the minimum so far (a parallel min stack or pairs). On pop remove both. get-min reads the top's recorded minimum. Space is O(n).

</details>

<details>
<summary>Why does BFS use a queue and DFS a stack? What changes if you swap them?</summary>

BFS must process nodes in order of discovery (FIFO) so that all nodes at distance d are handled before distance d+1, which yields shortest paths in unweighted graphs. DFS goes as deep as possible, which is LIFO (or recursion). Swapping the container swaps the traversal order.

</details>

<details>
<summary>How do you implement a fixed-capacity queue with O(1) operations on an array?</summary>

Use a circular buffer: keep `head` and a `size` (or `tail`); enqueue writes at `(head + size) % capacity`, dequeue reads at `head` and advances it modulo capacity. Distinguish full from empty with the `size` counter.

</details>

## Related

- [[monotonic-stack-queue]] for stacks and deques that keep sorted order, solving next-greater and sliding-window problems
- [[linked-lists]] for the pointer-based backing store of queues and stacks
- [[graphs-basics]] for BFS and DFS in depth
- [[recursion-and-backtracking]] for how recursion uses the call stack
- [[trees-and-traversals]] for iterative traversals with an explicit stack and level-order with a queue
- [[heaps-priority-queues]] for queues ordered by priority instead of arrival
- [[python/collections-heapq-bisect]] for `deque` and other Python containers
- [[backend/message-queues]] for queues between services
