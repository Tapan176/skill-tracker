---
title: "Linked lists"
summary: "Singly and doubly linked lists, the dummy-head trick, in-place reversal, Floyd cycle detection, merging sorted lists, and how a hash map plus doubly linked list gives an O(1) LRU cache."
parent: null
order: 50
level: beginner
tags: [dsa, linked-list, pointers, lru]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/reverse-linked-list/
  - https://leetcode.com/problems/linked-list-cycle-ii/
  - https://leetcode.com/problems/merge-two-sorted-lists/
  - https://leetcode.com/problems/lru-cache/
  - https://en.wikipedia.org/wiki/Cycle_detection
  - https://en.wikipedia.org/wiki/Linked_list
---

## TL;DR

A **linked list** is a chain of **nodes**, each holding a value and a pointer to the next node (and, in a **doubly** linked list, the previous one). It gives O(1) insertion and deletion once you hold a pointer to the spot, but O(n) access by index and poor cache locality. Interview problems are really about **pointer manipulation**: use a **dummy head** to avoid edge cases, reverse by rewiring `next`, find the middle or a cycle with **fast and slow** pointers, and merge sorted lists node by node. An LRU cache combines a hash map with a doubly linked list.

## Explained simply

### The problem, before any jargon

An **array** (a Python `list`, a JavaScript array) stores its items side by side in one block of memory. That makes "give me item number 50" instant: the computer computes where it is. But inserting at the front means shifting every other item one place to the right, and with a million items that is a million moves.

A **linked list** makes the opposite trade. Items can live anywhere in memory, and each one simply records where the next one is. Inserting or removing in the middle becomes a matter of changing a couple of "where next" notes, with nothing shifted. The price: to reach item 50 you must walk through items 1 to 49.

In practice arrays win most everyday jobs, because memory laid out side by side is fast to read. Linked lists matter inside other structures (LRU caches, queues, hash table buckets) and, above all, in interviews, where they test whether you can rewire pointers without losing anything.

### The picture to keep in your head

Think of a treasure hunt.

- Each clue card holds a prize and directions to the next clue. A card is a **node**: it holds a value (`val`) and a **pointer** (`next`), which is a reference to another node.
- You only need to know where the first clue is. That starting reference is the **head**. The last card says "the end": its `next` is `None` (null).
- To add a new clue after card 2, you write card 2's old directions on the new card, then change card 2 to point at the new card. Nothing else moves.
- You cannot jump to clue 50; you follow cards one by one. That is why access by position costs O(n): time grows in step with the number of nodes.
- If each card also says where the *previous* clue was, you have a **doubly linked list** (`prev` and `next`). It costs an extra pointer per node, but lets you remove a card when you only hold that card.
- If some card sends you back to an earlier card, the hunt loops forever. That is a **cycle**.

Where the analogy breaks: a real person would notice they have seen a card before. Code does not, unless you add a trick for it (below).

### Step by step: reversing 1 → 2 → 3

Reversing means making every arrow point the other way, so the list reads 3 → 2 → 1. The danger: the moment you change a node's `next`, you lose the only route to the rest of the list. So you keep three names:

- `prev`: the part already reversed (starts as `None`).
- `cur`: the node you are working on (starts at the head).
- `nxt`: a saved reference to the rest, taken *before* you change anything.

Each round does four things: save `nxt = cur.next`, flip `cur.next = prev`, then move `prev = cur` and `cur = nxt`.

| Round | `cur` before | `nxt` saved | Flip | `prev` after | Reversed so far |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 1 → None | 1 | 1 |
| 2 | 2 | 3 | 2 → 1 | 2 | 2 → 1 |
| 3 | 3 | None | 3 → 2 | 3 | 3 → 2 → 1 |

After round 3, `cur` is `None`, the loop stops, and `prev` (node 3) is the new head. Each node is touched once, so it takes O(n) time, and only three extra names, so O(1) extra space. If you swap the first two moves (flip before saving), node 2 and everything after it are lost.

### Step by step: catching a cycle with two runners

Picture two runners on a track. One moves one step at a time (`slow`), the other two steps (`fast`). On a straight track the fast one just reaches the end. On a loop, the fast one gains one step per round and must catch the slow one. This is **Floyd's cycle detection** (also called tortoise and hare).

Take the topic's list 1 → 2 → 3 → 4 → back to 2.

| Round | `slow` | `fast` |
| --- | --- | --- |
| start | 1 | 1 |
| 1 | 2 | 3 |
| 2 | 3 | 2 (3 → 4 → 2) |
| 3 | 4 | 4 (2 → 3 → 4) |

They meet at node 4, so there is a cycle. To find where it starts, put `slow` back on the head and move both one step at a time: `slow` goes 1 → 2, `fast` goes 4 → 2. They meet at node 2, the cycle's entrance. The topic's proof explains why this always works. Note that the check compares *nodes* (`slow is fast`), not values, because two different nodes can hold the same number.

### The dummy head and other tools

Many linked list bugs come from the first node being special: deleting it, inserting before it, or merging when one list is empty. A **dummy head** (or **sentinel**) is a throwaway node placed in front of the real head. Now every real node has a node before it, so one code path handles all cases, and at the end you return `dummy.next`.

Other moves follow the same spirit:

- **Merging two sorted lists**: keep a `tail` starting at a dummy, repeatedly attach whichever list's current head is smaller, and attach the leftover at the end. `[1, 2, 4]` and `[1, 3, 4]` become `[1, 1, 2, 3, 4, 4]`.
- **Middle of the list**: run the two runners; when `fast` hits the end, `slow` is in the middle.
- **Nth from the end**: give `fast` a head start of n nodes, then move both until `fast` ends; `slow` is just before the target.
- **LRU cache** (evict the least recently used item): a hash map finds a key's node instantly, and a doubly linked list keeps nodes in order of use, so moving a node to the front or dropping the last one are both O(1).

### How to spot it

- The input is literally a `ListNode` with `val` and `next`.
- You need to insert or remove in the middle often, while already holding a reference to the spot.
- The question says "in place" or "O(1) extra space" on a list: think pointer rewiring and two runners.
- "Does it loop?", "find the middle", "kth from the end": fast and slow pointers.
- Edge cases around the first node keep breaking your code: add a dummy head.
- "Recently used" ordering with constant-time updates: hash map plus doubly linked list.

## Core idea

### Structure

```mermaid
flowchart LR
  H["head"] --> A["1"] --> B["2"] --> C["3"] --> N["null"]
```

A **singly linked list** node has `val` and `next`. The list is identified by its `head`; the last node's `next` is null (None). A **doubly linked list** node also has `prev`, allowing backward traversal and O(1) removal of a known node. A **circular** list's tail points back to the head (or to some earlier node, which is a cycle).

| Operation | Array | Singly linked list | Doubly linked list |
| --- | --- | --- | --- |
| Access by index | O(1) | O(n) | O(n) |
| Insert/delete at head | O(n) | O(1) | O(1) |
| Insert/delete at tail | O(1) amortised | O(n), or O(1) with a tail pointer for insert | O(1) with tail pointer |
| Insert/delete after a known node | O(n) | O(1) | O(1) |
| Delete a known node (given only that node) | O(n) | O(n) (needs predecessor) | O(1) |
| Memory per element | value only | value + 1 pointer | value + 2 pointers |
| Cache locality | excellent | poor | poor |

In practice arrays beat linked lists for most workloads because contiguous memory is fast and pointers cost memory. Linked lists matter when you need stable node identity, O(1) splicing, or when building structures like LRU caches, queues and hash-table chains.

### The dummy head trick

Many bugs come from special-casing the head: deleting the first node, inserting before the first node, merging when one list is empty. A **dummy** (sentinel) node placed before the real head removes the special case. Create `dummy = Node(0, head)`, operate using `prev` pointers that start at `dummy`, and return `dummy.next`.

### Reversal

To reverse in place, walk the list and flip each `next` pointer, remembering the next node before you overwrite it. Three variables: `prev` (starts null), `cur` (starts head) and `nxt` (saved next). Each step: `nxt = cur.next; cur.next = prev; prev = cur; cur = nxt`. Result: `prev` is the new head. O(n) time, O(1) space. The recursive version uses O(n) stack. Reversal is a building block for "palindrome list", "reverse k-group", "reverse between positions" and "reorder list".

### Fast and slow pointers

Run `slow` one step at a time and `fast` two steps. They are the standard tool for:

- **Middle:** when `fast` reaches the end, `slow` is at the middle.
- **Cycle detection (Floyd's tortoise and hare):** if a cycle exists, `fast` enters the cycle and gains one node per iteration on `slow`, so they must meet. If `fast` reaches null, there is no cycle. O(n) time, O(1) space (a hash set of visited nodes works but costs O(n) space).
- **Cycle start:** after the meeting point, reset one pointer to `head` and move both one step at a time; they meet at the cycle entrance. Proof sketch: let the distance from head to the cycle start be `a`, from cycle start to the meeting point be `b`, and the cycle length be `c`. At meeting, slow travelled `a + b`, fast travelled `2(a + b)`, and fast travelled `a + b + k*c`, so `a + b = k*c`, hence `a = k*c - b`: walking `a` steps from the meeting point lands on the cycle start.
- **Kth node from the end:** advance `fast` by `k` first, then move both until `fast` ends.

### Merging

To merge two sorted lists, keep a `tail` pointer starting at a dummy, and repeatedly attach the smaller head, advancing that list. After the loop attach whatever remains. O(m + n) time, O(1) extra space since you relink existing nodes. Merging `k` lists uses a heap (see [[heaps-priority-queues]]) for O(N log k), or divide and conquer. The merge step is also the heart of merge sort on lists, which sorts in O(n log n) with O(log n) stack and no random access needed (see [[sorting-algorithms]]).

### LRU cache preview

A **least recently used (LRU)** cache evicts the entry that was used longest ago. Needed operations `get` and `put` in O(1). A hash map gives O(1) key to node lookup; a doubly linked list keeps nodes ordered by recency, with O(1) move-to-front and O(1) removal of the tail. The full design is in [[design-data-structures]]; the idea mirrors what real caches do (see [[backend/caching]]).

### Kinds of linked lists

| Kind | Structure | Strength | Cost | Where it appears |
| --- | --- | --- | --- | --- |
| Singly linked | `val`, `next` | smallest, simple reversal and merge | no backward walk; delete needs predecessor | stacks, hash chains |
| Doubly linked | `val`, `prev`, `next` | O(1) delete of a known node, walk both ways | extra pointer, more updates | LRU cache, browser history, `LinkedList` in Java |
| Circular singly | tail's `next` is the head | loop forever from any node, O(1) append with tail pointer | careful termination checks | round-robin scheduling |
| Circular doubly | circular with `prev` too | fast ops at both ends | most pointer upkeep | Linux kernel lists, playlists |
| Sentinel (dummy) list | permanent head (and tail) node | removes null special cases | one extra node | library implementations |
| Skip list | layers of sorted linked lists with random express lanes | O(log n) expected search, simple concurrency | extra memory | Redis sorted sets, LevelDB memtable |
| Unrolled list | each node holds a small array of items | fewer pointers, better cache use | more complex splits | text buffers |
| XOR linked list | one field stores `prev XOR next` | doubly-linked behaviour with one pointer | unsafe in managed languages, hard to debug | memory-tight C code |
| Self-organising list | accessed nodes move toward the head | speeds up skewed access | O(n) worst search | small caches |

Example: a skip list with express lanes `1 -> 9 -> 20` above the base list `1 -> 3 -> 9 -> 12 -> 20` finds 12 by jumping 1 to 9 then stepping down, skipping 3. Use a singly linked list by default in interviews, a doubly linked list when you must remove arbitrary nodes in O(1), a circular list for cyclic scheduling, and a skip list when you want a sorted structure without tree rotations.

## Example

### Setup: node class

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def build(vals):                       # helper for examples
    dummy = tail = ListNode()
    for v in vals:
        tail.next = ListNode(v)
        tail = tail.next
    return dummy.next

def to_list(head):
    out = []
    while head:
        out.append(head.val)
        head = head.next
    return out
```

```ts
class ListNode {
  constructor(public val: number = 0, public next: ListNode | null = null) {}
}
```

### Example 1: reverse a linked list (iterative)

```python
def reverse_list(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next      # save the rest
        cur.next = prev     # flip the pointer
        prev, cur = cur, nxt
    return prev             # new head

print(to_list(reverse_list(build([1, 2, 3, 4]))))   # [4, 3, 2, 1]
```

```ts
function reverseList(head: ListNode | null): ListNode | null {
  let prev: ListNode | null = null, cur = head;
  while (cur) {
    const nxt = cur.next;
    cur.next = prev;
    prev = cur;
    cur = nxt;
  }
  return prev;
}
```

Time O(n), space O(1).

### Example 2: merge two sorted lists with a dummy head

```python
def merge_two(a, b):
    dummy = tail = ListNode()
    while a and b:
        if a.val <= b.val:          # <= keeps the merge stable
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b              # attach the leftover
    return dummy.next

print(to_list(merge_two(build([1, 2, 4]), build([1, 3, 4]))))  # [1, 1, 2, 3, 4, 4]
```

```ts
function mergeTwo(a: ListNode | null, b: ListNode | null): ListNode | null {
  const dummy = new ListNode();
  let tail = dummy;
  while (a && b) {
    if (a.val <= b.val) { tail.next = a; a = a.next; }
    else { tail.next = b; b = b.next; }
    tail = tail.next!;
  }
  tail.next = a ?? b;
  return dummy.next;
}
```

Time O(m + n), space O(1).

### Example 3: detect a cycle and find where it starts

```python
def detect_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:                # met inside the cycle
            slow = head                 # restart one pointer at head
            while slow is not fast:
                slow = slow.next
                fast = fast.next
            return slow                 # cycle entrance
    return None                         # fast reached the end: no cycle

# build 1 -> 2 -> 3 -> 4 -> back to 2
n = build([1, 2, 3, 4])
n.next.next.next.next = n.next
print(detect_cycle(n).val)              # 2
```

Time O(n), space O(1). Compare with identity (`is`, `===`), not by value.

### Example 4: remove the nth node from the end with a dummy head

```python
def remove_nth_from_end(head, n):
    dummy = ListNode(0, head)
    fast = slow = dummy
    for _ in range(n):                  # gap of n nodes between the pointers
        fast = fast.next
    while fast.next:
        fast, slow = fast.next, slow.next
    slow.next = slow.next.next          # unlink the target
    return dummy.next

print(to_list(remove_nth_from_end(build([1, 2, 3, 4, 5]), 2)))  # [1, 2, 3, 5]
```

The dummy handles removing the head (`n` equals the length) without a special case. One pass, O(n) time, O(1) space.

## Pitfalls

- **Losing the rest of the list.** Overwriting `cur.next` before saving it orphans the remaining nodes. Always save `nxt` first.
- **Not handling empty or single-node lists.** Check `head is None` and `head.next is None`, or let a dummy node absorb the cases.
- **Null pointer dereference.** `fast.next.next` fails if `fast.next` is null; the loop condition must be `fast and fast.next`.
- **Comparing values instead of nodes** for cycle checks. Duplicate values do not imply the same node.
- **Forgetting to terminate the list** after relinking. When splitting or reordering, set the new tail's `next` to null, otherwise you can create an accidental cycle.
- **Returning the old head** after reversal or after deleting the first node. Return `prev` or `dummy.next`.
- **Recursion depth.** Recursive reversal on 10^5 nodes can overflow Python's default recursion limit (about 1000); prefer iteration.
- **Doubly linked list pointer updates.** Update all four pointers on insert or delete (`prev.next`, `next.prev`, and the node's own two) in a safe order.

> **Note:** In languages with garbage collection you simply drop references; in C and C++ you must free nodes explicitly. Linked lists are rare in production Python or JavaScript code, since built-in arrays are faster; Go's `container/list` is a doubly linked list, and Python's `collections.deque` is a block-linked list optimised for both ends.

## Revision questions

<details>
<summary>Why is accessing the k-th element O(n) in a linked list but O(1) in an array?</summary>

Array elements are contiguous, so the address is computed from the index. Linked list nodes can be anywhere in memory and are only reachable through next pointers, so reaching index k means following k links from the head.

</details>

<details>
<summary>Reverse a singly linked list in place. What is the complexity?</summary>

Keep prev (initially null) and cur (head). For each node save cur.next, set cur.next to prev, then advance prev to cur and cur to the saved next. Return prev when cur is null. It takes O(n) time and O(1) space; the recursive version costs O(n) stack.

</details>

<details>
<summary>How does Floyd's algorithm detect a cycle, and how do you find its start?</summary>

Move slow one step and fast two steps. In a cycle, fast closes the gap by one node per step, so they must meet; if fast hits null there is no cycle. To find the start, reset one pointer to the head and advance both one step at a time; they meet at the entrance because the head-to-entrance distance equals the meeting-point-to-entrance distance modulo the cycle length. O(n) time, O(1) space.

</details>

<details>
<summary>What is a dummy head node and why use one?</summary>

It is a sentinel node placed before the real head so that every real node, including the first, has a predecessor. Insertions, deletions and merges then follow one uniform code path without special cases for the head or an empty list. You return dummy.next at the end.

</details>

<details>
<summary>How would you design an LRU cache with O(1) get and put?</summary>

Use a hash map from key to a node in a doubly linked list ordered by recency. get looks up the node in O(1), moves it to the front and returns the value. put updates or inserts at the front and, if capacity is exceeded, removes the tail node and its map entry. Doubly linked nodes allow O(1) unlinking without searching for the predecessor.

</details>

<details>
<summary>When would you actually pick a linked list over a dynamic array?</summary>

When you need frequent O(1) insertion or removal at known positions (already holding node references), splicing lists together, stable pointers to elements that must not move on growth, or as the building block of LRU caches, queues and hash-table chains. For most other workloads arrays win thanks to cache locality and lower memory overhead.

</details>

## Related

- [[arrays-and-strings]] for the contiguous alternative
- [[two-pointers]] for fast and slow pointers on arrays
- [[stacks-and-queues]] for list-based stack and queue implementations
- [[design-data-structures]] for the full LRU and LFU cache designs
- [[hashing]] for hash tables that chain with linked lists
- [[sorting-algorithms]] for merge sort on linked lists
- [[heaps-priority-queues]] for merging k sorted lists
- [[backend/caching]] for how LRU eviction is used in real systems
