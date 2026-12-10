---
title: "Designing data structures"
summary: "Interview 'design a data structure' problems: LRU and LFU cache, min stack, insert-delete-getRandom O(1), time-based key-value store and more, built by combining hash maps, linked lists, arrays, heaps and binary search."
parent: null
order: 190
level: advanced
tags: [dsa, design, lru-cache, hash-map, interviews]
updated: 2026-12-09
sources:
  - https://leetcode.com/problems/lru-cache/
  - https://leetcode.com/problems/lfu-cache/
  - https://leetcode.com/problems/insert-delete-getrandom-o1/
  - https://leetcode.com/problems/time-based-key-value-store/
  - https://docs.python.org/3/library/collections.html#collections.OrderedDict
  - https://en.wikipedia.org/wiki/Cache_replacement_policies
---

## TL;DR

"Design a data structure" questions give you a set of operations with required time bounds (usually O(1) or O(log n)) and ask you to combine basic structures so every operation meets its bound. The recurring recipe: a **hash map** for fast lookup by key, plus an **ordered structure** (doubly linked list, array, heap, sorted list) that tracks order, recency, frequency or time, with the two kept in sync.

## Explained simply

### The problem, before any jargon

Some interview questions do not ask you to solve a puzzle once. They ask you to build a small machine that answers several kinds of request over and over, each within a speed limit. For example: "build a cache of fixed size where looking up an item and adding an item both take constant time, and when it is full, throw out the item used longest ago."

The catch is that no single basic structure can do everything. A dictionary (hash map) finds any key instantly but has no idea which key is oldest. A list keeps order but finding a key in it means scanning. The whole skill in these questions is pairing two simple structures so that each one covers the other's blind spot, and keeping them in agreement after every operation.

Two terms first. **O(1)** means "takes the same small amount of time no matter how many items there are". **O(log n)** means "grows very slowly", like binary search: a million items take about 20 steps.

### The picture to keep in your head

Think of a small desk that holds only a few books, plus an index card.

- The books sit in a pile. Every time you read one, you move it to the top. So the book at the bottom is always the one you have not touched for longest. That pile is a **doubly linked list**: each book knows the book above and the book below it, so you can pull one out and put it on top in a single move without disturbing the rest.
- The index card says exactly where each book is in the pile, so you never search through it. That card is a **hash map** from key to the book's place (a reference to its list node).
- When the desk is full and you need a new book, you return the one at the bottom. That rule is **LRU** (least recently used) eviction, and the whole thing is an **LRU cache**.
- Two permanent placeholder books sit at the very top and bottom of the pile and are never returned. They are **sentinel** (dummy) nodes; they mean "the first book" and "the last book" never need special handling.
- Each book has its title written on its spine as well as on the index card. When you return the bottom book, you read its title and cross it off the card. That is why each list node stores its **key**, not only its value.

The general lesson behind the picture: one structure answers "where is it?", the other answers "what order are things in?", and every operation updates both. The statement of what must always be true ("the card lists exactly the books on the desk, and the pile is ordered most recent first") is called the **invariant**.

### Step by step: an LRU cache with room for 2

Here is the topic's test sequence. The list is written most recent first.

| Call | What happens | Pile after | Returns |
| --- | --- | --- | --- |
| `put(1, 1)` | New key, room available, add on top | 1 | |
| `put(2, 2)` | New key, room available, add on top | 2, 1 | |
| `get(1)` | Card finds 1; move it on top | 1, 2 | 1 |
| `put(3, 3)` | Full. Bottom is 2: remove it from pile and card. Add 3 on top | 3, 1 | |
| `get(2)` | Card has no 2 | 3, 1 | -1 |
| `put(4, 4)` | Full. Bottom is 1: evict it. Add 4 on top | 4, 3 | |
| `get(1)` | Not on card | 4, 3 | -1 |
| `get(3)` | Move 3 on top | 3, 4 | 3 |
| `get(4)` | Move 4 on top | 4, 3 | 4 |

Every step is a card lookup plus at most two pointer moves, so each `get` and `put` is O(1). The list must be *doubly* linked because unlinking a book means telling the book above and the book below about each other; with links in only one direction you would have to walk the pile to find the book above.

### Step by step: deleting from an array without shifting

A second classic asks for `insert`, `remove` and "give me a random element" all in O(1). An array (Python list) gives random picks instantly, but removing from the middle normally shifts everything after it. The trick: fill the hole with the last element, then shrink by one. A map `pos` remembers each value's index so you can find it.

Start with 10, 20, 30, 40 inserted, so `a = [10, 20, 30, 40]` and `pos = {10: 0, 20: 1, 30: 2, 40: 3}`. Now `remove(20)`:

1. Look up `pos[20]`: index 1. The last element is 40.
2. Copy 40 into slot 1: `a = [10, 40, 30, 40]`.
3. Update the moved value's index: `pos[40] = 1`.
4. Drop the last slot: `a = [10, 40, 30]`.
5. Delete 20 from the map: `pos = {10: 0, 40: 1, 30: 2}`.

Order changed, but nobody promised order. `get_random` just picks a uniform index from 0 to 2. Steps 3 and 5 must happen in that order: if the value being removed is itself the last element, deleting first and updating second would put it back in the map.

### The same recipe, other machines

Once you see the pairing idea, the other designs in this topic follow it:

- **LFU cache** (least *frequently* used): a map from key to value, a map from key to use count, and for each count an ordered group of keys, oldest first. Keep a `min_freq` number. Evict the oldest key in the lowest-count group, so ties go to the least recently used.
- **Min stack**: store, next to each pushed value, the smallest value in the stack at that moment. The current minimum is always on top. Push -2, 0, -3: the stored minimums are -2, -2, -3.
- **Time-based key-value store**: for each key keep a list of (timestamp, value) pairs. New timestamps only increase, so the list stays sorted and a lookup "value at time t" is a binary search, O(log n).

### How to spot it

- The question lists operations with required speeds, such as "get and put in O(1)": you are designing a combination, not running one algorithm.
- "Evict the oldest / least recently used": hash map plus doubly linked list.
- "Remove any element and pick a random one": array plus value-to-index map, swap with last.
- "Value as of time t": sorted list per key plus binary search.
- "Minimum (or maximum) at any moment while pushing and popping": store the running minimum alongside each element.
- Before coding, say the invariant out loud and check that every operation restores it, including the edge cases: empty structure, capacity 0 or 1, updating a key that already exists.

## Core idea

### The method

1. **List the operations and their required complexities.** "get and put in O(1)" rules out sorting on every call.
2. **Find which operation each basic structure is bad at.** A hash map cannot find the oldest item; an array cannot delete from the middle in O(1); a linked list cannot be indexed.
3. **Pair structures so each covers the other's weakness**, and store cross-references (map key to list node, map value to array index).
4. **Define invariants** (for example "the list order is most-recent first; the map has exactly the same keys as the list") and make every operation restore them.
5. **Handle edge cases explicitly**: empty structure, capacity 0 or 1, duplicate keys, updating an existing key, removing the last element.

| Need | Structure that gives it | Cost |
| --- | --- | --- |
| Lookup by key | Hash map | O(1) average |
| Insert/delete anywhere given a node | Doubly linked list | O(1) |
| Random index | Array / dynamic array | O(1) |
| Delete in the middle of an array in O(1) | Swap with the last element, then pop | O(1), loses order |
| Smallest/largest element | Heap | O(1) peek, O(log n) pop |
| Order by time, find last value at or before t | Sorted list plus binary search | O(log n) |
| Track min while pushing and popping | Companion stack of minimums | O(1) |
| Ordered iteration with deletes | Balanced tree, `OrderedDict`, `LinkedHashMap` | O(log n) or O(1) |

### Building blocks

```mermaid
flowchart LR
  K["key"] --> M["Hash map"]
  M -- "node reference" --> L["Doubly linked list<br/>(order)"]
  M -- "array index" --> A["Array<br/>(random access)"]
  M -- "bucket by freq" --> B["Frequency buckets"]
  L --> E1["Evict / reorder O(1)"]
  A --> E2["getRandom O(1)"]
  B --> E3["Evict least frequent O(1)"]
```

### LRU cache (LeetCode 146)

A **cache** stores a limited number of items; an **LRU (least recently used)** cache evicts the item whose last use is oldest when it is full. Required: `get(key)` and `put(key, value)` in O(1).

- Hash map `key -> node` gives O(1) access.
- A **doubly linked list** keeps nodes ordered by recency: most recent next to the head, least recent next to the tail. With a node reference you can unlink it in O(1) (this is why it must be doubly linked: you need `prev` to patch the neighbour).
- **Sentinel (dummy) nodes** for head and tail remove the "is this the first/last node" special cases.
- `get`: if present, move the node to the front and return the value. `put`: if present, update and move to front; otherwise, if full, remove the tail's previous node (and its map entry), then insert the new node at the front.
- Each node stores its **key** as well as the value, so that when evicting a node you can delete its map entry.

Language shortcuts: Python `collections.OrderedDict` (`move_to_end`, `popitem(last=False)`), Java `LinkedHashMap` with `accessOrder=true` and `removeEldestEntry`, JavaScript `Map` (iteration order is insertion order, so delete and re-set to refresh). In an interview, build the list by hand unless the interviewer allows the shortcut; say you know it.

### LFU cache (LeetCode 460)

**LFU (least frequently used)** evicts the key with the lowest access count; ties broken by least recently used. O(1) design:

- `key -> value` and `key -> frequency` maps.
- `frequency -> ordered set of keys` (an `OrderedDict`, or a doubly linked list per frequency) holding keys with that frequency in recency order.
- A variable `min_freq`. On access, move the key from bucket f to bucket f+1; if bucket f was `min_freq` and is now empty, `min_freq += 1`. On inserting a new key, `min_freq = 1`. On eviction, pop the oldest key from bucket `min_freq`.

### Cache replacement policies compared

Other policies come up in follow-ups (see also [[backend/caching]] for production caching):

| Policy | Evicts | Structure | Strength | Weakness |
| --- | --- | --- | --- | --- |
| FIFO | Oldest inserted | Queue | Trivial | Ignores usage |
| LRU | Least recently used | Hash map + doubly linked list | Good for recency-biased workloads | A one-time scan flushes the cache |
| MRU | Most recently used | Same as LRU, evict from the other end | Cyclic scans larger than cache | Poor for typical workloads |
| LFU | Lowest count (tie: LRU) | Map + frequency buckets | Keeps long-term popular items | Old popular items stay forever without aging; extra memory |
| Random | Random item | Array + map | No bookkeeping | Unpredictable |
| 2Q / ARC / TinyLFU | Combine recency and frequency | More complex | Scan resistant, adaptive | Complex to implement |
| TTL (time to live) | Expired entries | Map + min-heap on expiry or lazy check | Bounded staleness | Needs a clock and cleanup |

### Min stack (LeetCode 155) and variants

Operations: `push`, `pop`, `top`, `getMin` all O(1). Store with each element the minimum of the stack at that moment (a pair), or keep a second stack of minimums that is pushed when a new minimum (or equal) arrives. The same idea gives **max stack** (with `popMax`, which needs a heap with lazy deletion or a linked list plus tree map) and **stack with increment**.

Related "implement X using Y" designs:

- **Queue using two stacks** (232): an input stack and an output stack; move all from input to output only when output is empty. **Amortised** O(1): each element moves at most once.
- **Stack using queues** (225): after each push, rotate the queue so the new element is at the front.
- **Min/max queue**: a queue plus a monotonic deque (see [[monotonic-stack-queue]]).
- **Circular queue / deque** (622, 641): fixed array with head index and size; modulo arithmetic.

### Insert, delete, getRandom in O(1) (LeetCode 380, 381)

Need: `insert(val)`, `remove(val)`, `getRandom()` (uniform) all O(1) average.

- Array `a` holds the values; map `pos` stores each value's index in `a`.
- `insert`: append to `a`, record the index.
- `remove`: look up index i of the value; copy the **last** element into slot i, update its entry in `pos`, pop the last slot, delete the removed value from `pos`. Order is not preserved, but order was never promised.
- `getRandom`: pick a uniform index in `a`.
- With **duplicates** (380 vs 381): map each value to a set of indices; on removal swap with last, then fix both index sets carefully (edge case: the removed index and the last index are the same).

### Time-based key-value store (LeetCode 981)

`set(key, value, timestamp)` and `get(key, timestamp)` returning the value with the largest timestamp not exceeding the given one. Timestamps for `set` increase over time, so each key's list of `(timestamp, value)` is already sorted; `get` is a **binary search** for the rightmost entry with `timestamp <= t` (`bisect_right` minus one). O(1) set, O(log n) get. If timestamps could arrive out of order, use a sorted list or a tree map. See [[binary-search]].

### More design questions and their recipes

| Problem | Operations | Combination |
| --- | --- | --- |
| Design HashMap (706) | put/get/remove | Array of buckets (chaining) with resize; see [[hashing]] |
| Design Twitter (355) | post, follow, news feed | Map user to tweets and followees, k-way merge with a heap; see [[heaps-priority-queues]] |
| Median from data stream (295) | add, median | Two heaps (max-heap for low half, min-heap for high half) |
| Hit counter (362) | hits in last 300 s | Queue or circular array of 300 buckets keyed by `timestamp % 300` |
| Rate limiter (sliding window) | allow(t) | Deque of timestamps or counters; see [[backend/rate-limiting]] |
| Implement Trie (208) | insert, search, startsWith | Node with children map; see [[tries]] |
| Snapshot array (1146) | set, snap, get(index, snap_id) | Per index list of (snap_id, value) plus binary search |
| Iterator designs (173, 284, 341) | next, hasNext | Stack of pending nodes, or a peeked buffer; see [[trees-and-traversals]] |
| Randomized weighted pick (528) | pickIndex | Prefix sums plus binary search; see [[prefix-sums]] |
| Disjoint sets (union-find) | union, find | Parent array with path compression; see [[union-find]] |
| All O(1) data structure (432) | inc, dec, getMax, getMin | Doubly linked list of count buckets plus a map |
| Skiplist (1206) | add, search, erase | Layered linked lists with random levels |
| Range sum with updates (307) | update, sumRange | Fenwick or segment tree; see [[segment-fenwick-trees]] |

### Thread safety and scaling follow-ups

Interviewers often ask "what if multiple threads call this?" Mention that the LRU `get` mutates the list, so a plain read lock is not enough: use one mutex for the whole structure for simplicity, or lock striping/sharding by key hash for throughput (then each shard has its own list and capacity), or approximate LRU such as the clock algorithm. For "what if it does not fit on one machine", move to consistent hashing and a distributed cache (see [[system-design/consistent-hashing]]).

## Example

### 1. LRU cache with a hand-built doubly linked list

```python
class Node:
    __slots__ = ("key", "val", "prev", "next")
    def __init__(self, key=0, val=0):
        self.key, self.val = key, val
        self.prev = self.next = None

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.map: dict[int, Node] = {}
        self.head, self.tail = Node(), Node()         # sentinels
        self.head.next, self.tail.prev = self.tail, self.head

    def _remove(self, n: Node) -> None:               # unlink in O(1)
        n.prev.next, n.next.prev = n.next, n.prev

    def _add_front(self, n: Node) -> None:            # insert right after head
        n.next, n.prev = self.head.next, self.head
        self.head.next.prev = n
        self.head.next = n

    def get(self, key: int) -> int:
        n = self.map.get(key)
        if n is None:
            return -1
        self._remove(n)
        self._add_front(n)                            # mark as most recent
        return n.val

    def put(self, key: int, value: int) -> None:
        n = self.map.get(key)
        if n:                                         # update existing
            n.val = value
            self._remove(n)
            self._add_front(n)
            return
        if len(self.map) == self.cap:                 # full: evict least recent
            lru = self.tail.prev
            self._remove(lru)
            del self.map[lru.key]                     # needs key stored in node
        n = Node(key, value)
        self.map[key] = n
        self._add_front(n)

c = LRUCache(2)
c.put(1, 1); c.put(2, 2)
print(c.get(1))      # 1
c.put(3, 3)          # evicts key 2
print(c.get(2))      # -1
c.put(4, 4)          # evicts key 1
print(c.get(1), c.get(3), c.get(4))   # -1 3 4
```

```ts
class ListNode {
  prev: ListNode | null = null;
  next: ListNode | null = null;
  constructor(public key = 0, public val = 0) {}
}

class LRUCache {
  private map = new Map<number, ListNode>();
  private head = new ListNode();
  private tail = new ListNode();
  constructor(private cap: number) {
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
  private remove(n: ListNode): void {
    n.prev!.next = n.next;
    n.next!.prev = n.prev;
  }
  private addFront(n: ListNode): void {
    n.next = this.head.next;
    n.prev = this.head;
    this.head.next!.prev = n;
    this.head.next = n;
  }
  get(key: number): number {
    const n = this.map.get(key);
    if (!n) return -1;
    this.remove(n);
    this.addFront(n);
    return n.val;
  }
  put(key: number, value: number): void {
    const existing = this.map.get(key);
    if (existing) {
      existing.val = value;
      this.remove(existing);
      this.addFront(existing);
      return;
    }
    if (this.map.size === this.cap) {
      const lru = this.tail.prev!;
      this.remove(lru);
      this.map.delete(lru.key);
    }
    const n = new ListNode(key, value);
    this.map.set(key, n);
    this.addFront(n);
  }
}
```

Complexity: `get` and `put` O(1) time, O(capacity) space. The idiomatic JavaScript shortcut: on `get`, `map.delete(key); map.set(key, v)` refreshes order, and the oldest key is `map.keys().next().value`.

### 2. LFU cache (frequency buckets) and min stack

```python
from collections import defaultdict, OrderedDict

class LFUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.kv, self.freq = {}, {}                      # key -> value, key -> count
        self.buckets = defaultdict(OrderedDict)          # count -> keys in recency order
        self.min_freq = 0

    def _touch(self, key):
        f = self.freq[key]
        del self.buckets[f][key]
        if not self.buckets[f]:
            del self.buckets[f]
            if self.min_freq == f:                       # that bucket was the minimum
                self.min_freq += 1
        self.freq[key] = f + 1
        self.buckets[f + 1][key] = None

    def get(self, key):
        if key not in self.kv:
            return -1
        self._touch(key)
        return self.kv[key]

    def put(self, key, value):
        if self.cap == 0:
            return
        if key in self.kv:
            self.kv[key] = value
            self._touch(key)
            return
        if len(self.kv) == self.cap:                     # evict LFU, oldest among ties
            old, _ = self.buckets[self.min_freq].popitem(last=False)
            if not self.buckets[self.min_freq]:
                del self.buckets[self.min_freq]
            del self.kv[old], self.freq[old]
        self.kv[key], self.freq[key] = value, 1
        self.buckets[1][key] = None
        self.min_freq = 1                                # a new key always has count 1

c = LFUCache(2)
c.put(1, 1); c.put(2, 2)
print(c.get(1))            # 1
c.put(3, 3)                # evicts key 2 (lowest count, 1)
print(c.get(2), c.get(3))  # -1 3
c.put(4, 4)                # keys 1 and 3 have counts 2 each; 1 is older, evicted
print(c.get(1), c.get(3), c.get(4))   # -1 3 4

class MinStack:
    def __init__(self):
        self.s = []                                      # (value, min so far)
    def push(self, x):
        self.s.append((x, x if not self.s else min(x, self.s[-1][1])))
    def pop(self):
        self.s.pop()
    def top(self):
        return self.s[-1][0]
    def get_min(self):
        return self.s[-1][1]

m = MinStack()
m.push(-2); m.push(0); m.push(-3)
print(m.get_min())          # -3
m.pop()
print(m.top(), m.get_min()) # 0 -2
```

Complexity: LFU `get`/`put` O(1) average; MinStack all operations O(1), O(n) space (one extra number per element).

### 3. RandomizedSet and TimeMap

```python
import random, bisect
from collections import defaultdict

class RandomizedSet:
    def __init__(self):
        self.a, self.pos = [], {}                  # values, value -> index
    def insert(self, v) -> bool:
        if v in self.pos:
            return False
        self.pos[v] = len(self.a)
        self.a.append(v)
        return True
    def remove(self, v) -> bool:
        if v not in self.pos:
            return False
        i, last = self.pos[v], self.a[-1]
        self.a[i] = last                           # overwrite with the last element
        self.pos[last] = i
        self.a.pop()
        del self.pos[v]                            # delete after fixing last (v may be last)
        return True
    def get_random(self):
        return random.choice(self.a)

class TimeMap:
    def __init__(self):
        self.d = defaultdict(list)                 # key -> [(timestamp, value)], increasing
    def set(self, key, value, timestamp):
        self.d[key].append((timestamp, value))
    def get(self, key, timestamp):
        arr = self.d.get(key)
        if not arr:
            return ""
        i = bisect.bisect_right(arr, (timestamp, chr(0x10FFFF)))  # first entry > timestamp
        return arr[i - 1][1] if i else ""

tm = TimeMap()
tm.set("foo", "bar", 1)
print(tm.get("foo", 1), tm.get("foo", 3))            # bar bar
tm.set("foo", "bar2", 4)
print(tm.get("foo", 4), tm.get("foo", 5), repr(tm.get("foo", 0)))  # bar2 bar2 ''
```

```ts
class RandomizedSet {
  private a: number[] = [];
  private pos = new Map<number, number>();
  insert(v: number): boolean {
    if (this.pos.has(v)) return false;
    this.pos.set(v, this.a.length);
    this.a.push(v);
    return true;
  }
  remove(v: number): boolean {
    const i = this.pos.get(v);
    if (i === undefined) return false;
    const last = this.a[this.a.length - 1];
    this.a[i] = last;
    this.pos.set(last, i);
    this.a.pop();
    this.pos.delete(v);
    return true;
  }
  getRandom(): number {
    return this.a[Math.floor(Math.random() * this.a.length)];
  }
}

class TimeMap {
  private d = new Map<string, [number, string][]>();
  set(key: string, value: string, ts: number): void {
    if (!this.d.has(key)) this.d.set(key, []);
    this.d.get(key)!.push([ts, value]);
  }
  get(key: string, ts: number): string {
    const arr = this.d.get(key);
    if (!arr) return "";
    let lo = 0, hi = arr.length;            // find first index with timestamp > ts
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid][0] <= ts) lo = mid + 1; else hi = mid;
    }
    return lo === 0 ? "" : arr[lo - 1][1];
  }
}
```

Complexity: RandomizedSet O(1) average per operation; TimeMap `set` O(1), `get` O(log n), O(total entries) space.

## Pitfalls

- **Forgetting the key in the list node**, so eviction cannot delete the map entry.
- **Not using sentinel nodes**, which leads to null-pointer bugs when the list has 0 or 1 nodes. Add dummy head and tail.
- **Updating an existing key as if it were new** in `put` (double counting the size, or forgetting to refresh recency/frequency).
- **RandomizedSet removal order**: update the moved element's index before deleting the removed value; otherwise removing the last element breaks the map.
- **Ties in LFU**: lowest frequency is not enough, you must evict the least recently used among them, and `min_freq` must reset to 1 on a new insert.
- **Capacity 0 or 1** edge cases and `get` on a missing key must not change state.
- **Claiming O(1) with hidden costs.** Python `list.pop(0)` and `list.insert(0, x)` are O(n); use `collections.deque`. `OrderedDict.popitem(last=False)` is O(1).
- **Ignoring concurrency and memory** when the interviewer asks: a "thread-safe LRU" needs a lock around the compound read-then-reorder operation.

> **Note:** State the invariant out loud ("map keys equal list nodes; list is ordered most recent to least recent"). Interviewers are checking that every operation preserves it, and it makes your code easy to verify.

## Revision questions

<details>
<summary>Design an LRU cache with O(1) get and put. Why a doubly linked list and not a singly linked one?</summary>

Use a hash map from key to list node plus a doubly linked list ordered by recency. To move or evict a node in O(1) you must unlink it, which needs access to its predecessor; a singly linked list would require an O(n) scan to find `prev`. Store the key inside nodes so evicting the tail can delete its map entry, and use sentinel head and tail nodes.

</details>

<details>
<summary>How does an O(1) LFU cache work, and how are ties handled?</summary>

Keep `key -> value`, `key -> count`, and `count -> ordered set of keys` plus a `min_freq` variable. An access moves the key to the next count bucket and bumps `min_freq` if the old bucket was the minimum and became empty. Eviction removes the oldest key (front of the ordered bucket) in the `min_freq` bucket, so ties are broken by LRU order. A new key resets `min_freq` to 1.

</details>

<details>
<summary>How do you get O(1) insert, delete and uniformly random element from a set?</summary>

Store elements in a dynamic array and keep a hash map from value to index. Insert appends. Delete moves the last element into the deleted slot, updates that element's index in the map, pops the array and removes the deleted value from the map. Random picks a uniform index. With duplicates, store a set of indices per value.

</details>

<details>
<summary>Implement a min stack. Can you do it with O(1) extra space?</summary>

The simple version stores `(value, current_min)` per element or uses a second stack of minimums: O(n) extra. An O(1) extra-space trick stores `2*x - min` (an encoded difference) for values that become a new minimum and decodes on pop, but it is fragile with overflow and rarely worth it; mention it and prefer the clear version.

</details>

<details>
<summary>Why is a queue built from two stacks amortised O(1), and what is the worst case of a single operation?</summary>

Each element is pushed onto the input stack once, moved to the output stack at most once and popped once, so n operations cost O(n) total, O(1) amortised. A single `pop` or `peek` that triggers the transfer costs O(n) in the worst case.

</details>

<details>
<summary>How would you make the LRU cache thread-safe and scalable?</summary>

A single lock around `get` and `put` is correct because `get` also mutates the list. For more throughput, shard keys by hash into independent LRU segments, each with its own lock and capacity, or use an approximate policy such as clock or sampled LRU that avoids per-hit list updates. Beyond one machine, partition keys with consistent hashing.

</details>

## Related

- [[hashing]] for hash map internals, collisions and designing your own HashMap
- [[linked-lists]] for the doubly linked list operations used throughout
- [[stacks-and-queues]] for the two-stack queue and min stack ideas
- [[heaps-priority-queues]] for median finder, Twitter feed and top-k designs
- [[monotonic-stack-queue]] for min/max queues
- [[binary-search]] for the time-based key-value store lookup
- [[backend/caching]] for how LRU, LFU, TTL and eviction look in real systems
- [[dsa-interview-patterns]] for the full pattern map
