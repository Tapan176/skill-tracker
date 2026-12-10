---
title: "Hash maps and hash sets"
summary: "How hash tables give average O(1) lookup: hash functions, collision handling by chaining and open addressing, load factor and resizing, plus the interview staples of frequency counting, two-sum and grouping anagrams."
parent: null
order: 40
level: beginner
tags: [dsa, hashing, hash-map, hash-set]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/stdtypes.html#mapping-types-dict
  - https://wiki.python.org/moin/TimeComplexity
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html
  - https://en.wikipedia.org/wiki/Hash_table
---

## TL;DR

A **hash table** stores key-value pairs in an array and uses a **hash function** to turn each key into an array index, so insert, lookup and delete take O(1) on average. A **hash map** (dictionary) maps keys to values; a **hash set** stores keys only. When two keys land on the same slot (a **collision**) the table resolves it by chaining or open addressing, and it resizes when the **load factor** gets too high. In interviews hash maps are the default tool for turning an O(n^2) search into O(n): counting, "have I seen this before", complement lookup and grouping.

## Explained simply

### The problem, before any jargon

Suppose you keep a list of 1,000,000 usernames and someone asks "is `maya_92` taken?". With a plain list you have to compare against names one by one, and in the worst case you check all million. Do that for every sign-up and the program crawls. Sorting the list helps (you can halve the search each time), but every new name then has to be squeezed into the right place.

What you really want is a way to go *straight* to the spot where `maya_92` would be, without looking at anything else. A **hash table** does exactly that. It turns the key itself into a position, so finding, adding or removing an item takes roughly the same tiny amount of work whether you store ten items or ten million. In Big-O terms that is **O(1) on average**.

### The picture to keep in your head

Think of a coat check with a row of numbered hooks.

- The row of hooks is an ordinary **array**. Each hook is a **bucket** (also called a slot). The number of hooks is the table's **capacity**.
- When you hand in your coat, the attendant does not pick a hook at random. They apply a fixed rule to your name that produces a number. That rule is the **hash function**, and the number it produces is the **hash**.
- The hash may be huge, so the attendant takes the remainder after dividing by the number of hooks: `hook = hash mod capacity`. That remainder is your **index**.
- To get your coat back, the attendant applies the same rule to your name and walks to the same hook. No searching.

The coat is the **value** and your name is the **key**. A coat check that stores coats under names is a **hash map** (Python calls it a `dict`, Java a `HashMap`, JavaScript a `Map`). A coat check that only remembers which names have visited, with no coats, is a **hash set**.

Two things can go wrong. Two different names can produce the same hook number: that is a **collision**. And as more coats arrive, the hooks fill up. How full the room is gets measured by the **load factor**: items stored divided by number of hooks.

### Step by step: storing four numbers in eight buckets

To keep the arithmetic easy, use whole numbers as keys and the simplest hash function: the number itself. Capacity is 8, so the index is `key mod 8`. Collisions are handled by **chaining**: each bucket holds a small list, and a collision just adds to that list.

| Step | Insert key | Index (key mod 8) | Bucket contents after | Load factor |
| --- | --- | --- | --- | --- |
| 1 | 10 | 2 | bucket 2: [10] | 1/8 = 0.125 |
| 2 | 3 | 3 | bucket 3: [3] | 2/8 = 0.25 |
| 3 | 18 | 2 | bucket 2: [10, 18] (collision) | 3/8 = 0.375 |
| 4 | 27 | 3 | bucket 3: [3, 27] (collision) | 4/8 = 0.5 |

Now look up 18:

1. Compute 18 mod 8 = 2. Go to bucket 2.
2. Bucket 2 holds [10, 18]. Compare with 10: no. Compare with 18: yes. Found after 2 comparisons.

Look up 5:

1. Compute 5 mod 8 = 5. Go to bucket 5.
2. Bucket 5 is empty. Answer: not present, after 0 comparisons.

Notice that we never touched buckets 0, 1, 4, 6 or 7. That is the whole trick. The work depends on how long one bucket's list is, not on how many items exist in total. As long as items spread out evenly, each list stays short.

### Collisions: two ways to share a hook

Collisions are unavoidable, because there are far more possible keys than buckets. There are two standard fixes:

- **Separate chaining**: each bucket keeps a list, as in the walkthrough. Simple, and the room can even hold more items than hooks. Java's `HashMap` works this way, and turns a very long chain into a small tree so a bad bucket stays manageable.
- **Open addressing**: every bucket holds at most one item. If your hook is taken, you **probe**, meaning you try another hook by a fixed rule, such as the next one along (`i+1, i+2, ...`). Python's `dict` and `set` work this way. Deleting is trickier here: you leave a "deleted" marker called a **tombstone**, so later searches know to keep probing past that spot.

### Why the table grows

With a load factor near 0, most buckets are empty and lookups are instant. As it climbs, chains get longer (or probes run further), and lookups slow down. So when the load factor passes a threshold (Java's default is 0.75), the table **resizes**: it allocates a bigger array, usually twice as big, and **rehashes** every item, because `key mod 16` gives different indices than `key mod 8`. For example, 18 mod 16 = 2 but 10 mod 16 = 10, so the crowded bucket 2 splits up.

Rehashing a million items is slow once, but doubling means it happens rarely, so averaged over all inserts each insert still costs O(1). That averaging is called **amortised** cost.

### What makes a key usable

The rule has to give the same answer every time for the same key. If a key could change after being stored, its hook would change and the coat would be lost. That is why only **hashable** keys are allowed: values that cannot change, like numbers, strings and tuples. A Python `list` as a key raises `TypeError`. In JavaScript, a `Map` compares arrays and objects by identity, so two separate `[1, 2]` arrays are different keys; join them into a string like `"1,2"` instead.

Also note what a hash table cannot do: it keeps no sorted order. "Smallest key" or "all keys between 10 and 20" need a sorted structure instead.

### How you will use this

- **"Have I seen this before?"** Put items in a set as you go; checking membership is O(1). Spotting duplicates becomes one pass instead of comparing every pair.
- **Counting.** Map each item to how many times it appeared (Python's `Counter`).
- **Finding a partner.** In two-sum, for each number `x` ask "have I already seen `target - x`?". That turns an O(n^2) pair search into O(n).
- **Grouping.** Compute a shared label for things that belong together (for anagrams, the sorted letters or the letter counts) and use that label as the key.
- **Red flags in an interview:** a nested loop that searches for a matching element, or a question containing "duplicate", "count", "frequency" or "pair that sums to". Reach for a hash map first.

## Core idea

### The structure

A hash table has an array of **buckets** (slots). To store key `k`:

1. Compute `h = hash(k)`, an integer.
2. Compute the slot `i = h mod capacity`.
3. Put the entry in slot `i`.

To look it up, repeat steps 1 and 2 and check slot `i`. The cost does not depend on how many items are stored, which is why the average cost is O(1).

```mermaid
flowchart LR
  K["key: 'apple'"] --> H["hash function"]
  H --> I["index = h mod 8 = 3"]
  I --> B["bucket 3"]
```

### Hash functions

A good **hash function** is:

- **Deterministic:** the same key always gives the same hash within a run.
- **Uniform:** spreads keys evenly across buckets, so few collide.
- **Fast:** computing it should be cheap (hashing a string of length `L` costs O(L)).

Only **hashable** keys work, which means immutable ones whose hash does not change while stored: ints, strings, tuples of hashables. In Python a `list` is unhashable (`TypeError`), so use a tuple as a key. In JavaScript, `Map` keys compare by identity for objects and arrays (`[1,2]` as a key will not match another `[1,2]`), so serialise composite keys, for example `` `${a},${b}` ``. Python randomises string hashing per process (`PYTHONHASHSEED`) to resist collision attacks, so never depend on iteration order derived from hash values for strings in sets. Since Python 3.7, `dict` preserves insertion order; `set` does not guarantee order.

### Collisions

Because there are many more possible keys than buckets, two keys sometimes map to the same slot (the pigeonhole principle). Two main strategies:

**Separate chaining.** Each bucket holds a small list (or tree) of entries. A collision just appends to that list. Lookup scans the chain. Java's `HashMap` uses chaining and converts a long chain (8 or more) into a balanced tree once the table is large enough, bounding the worst case at O(log n).

**Open addressing.** Every entry lives directly in the array. On a collision you **probe** for another free slot:
- **Linear probing:** try `i+1, i+2, ...`. Cache friendly but forms clusters.
- **Quadratic probing:** try `i+1, i+4, i+9, ...`.
- **Double hashing:** step size comes from a second hash.

Deleting from an open-addressed table needs **tombstones** (markers for "deleted") so later probes do not stop early. CPython's `dict` and `set` use open addressing with a perturbation-based probe sequence; Go's built-in `map` uses buckets of eight entries and, since Go 1.24, a Swiss-table-style design; the exact design is an implementation detail, not interview material.

| Aspect | Chaining | Open addressing |
| --- | --- | --- |
| Storage | pointers to chains | entries in the array |
| Load factor can exceed 1 | yes | no (must stay below 1) |
| Cache behaviour | worse (pointer chasing) | better |
| Delete | simple | needs tombstones |
| Degradation | long chains | clustering |

### Load factor and resizing

**Load factor** = number of entries / number of buckets. As it rises, collisions rise. When it passes a threshold (Java `HashMap` default 0.75; open-addressing tables often resize around 0.5 to 0.7 or 2/3 as in CPython), the table allocates a larger array (typically double) and **rehashes** every entry into it. A single insert may cost O(n), but resizing is amortised so inserts stay O(1) amortised (see [[big-o-complexity]]).

### Complexity

| Operation | Average | Worst case |
| --- | --- | --- |
| Insert, lookup, delete | O(1) | O(n) (everything in one bucket; O(log n) with tree buckets) |
| Iterate all | O(n + capacity) | same |
| Space | O(n) | O(n) |

Hash tables do not keep keys sorted, so "smallest key", "keys in a range" or "next larger key" need a different structure (a balanced BST or a sorted array with [[binary-search]]).

### Core patterns

1. **Frequency counting.** Map each item to a count: `Counter(nums)`.
2. **Membership / de-duplication.** A set answers "seen before?" in O(1).
3. **Complement lookup.** For each `x`, check if `target - x` was seen (two-sum).
4. **Grouping by canonical key.** Map a signature (sorted letters, tuple of counts) to a list of items.
5. **Index lookup.** Map value to index for O(1) position retrieval.
6. **Prefix-state map.** Map a running state (prefix sum, balance) to its first or latest index; this powers [[prefix-sums]] subarray problems.

### Hash function families and table variants

Hash functions by purpose:

| Family | How it works | Example | Use when |
| --- | --- | --- | --- |
| Division | `h(k) = k mod m` (prime `m` spreads best) | `k % 97` | simple integer keys |
| Multiplication | take the fractional part of `k * A`, scale by `m` | Knuth, `A` near 0.618 | any `m`, power of 2 is fine |
| Polynomial rolling | `h = s[0]*p^(L-1) + ... + s[L-1] mod M` | Rabin-Karp substring search | strings, sliding hashes |
| Universal / randomised | pick `h(k) = ((a*k + b) mod p) mod m` at random per table | `a, b` random | defends against adversarial keys |
| Non-cryptographic fast | mix bits quickly, not collision-proof against attackers | SipHash (Python), MurmurHash, xxHash | hash tables, sharding |
| Cryptographic | collision and preimage resistant, slower | SHA-256 | integrity, signatures, never plain table lookups |
| Locality-sensitive / perceptual | similar inputs give similar hashes | SimHash, MinHash | near-duplicate detection |

Hash table designs beyond plain chaining and probing:

- **Robin Hood hashing**: open addressing where a probing entry that is farther from its home slot steals the slot from a closer one, keeping probe lengths even.
- **Cuckoo hashing**: two (or more) hash functions, each key lives in one of two slots; an insert may kick the occupant to its alternative slot. Worst-case O(1) lookups (at most 2 probes).
- **Perfect hashing**: for a fixed key set, build a collision-free table (two-level scheme); O(1) worst-case lookup, used for keyword lists and compilers.
- **Consistent hashing**: maps keys onto a ring so adding or removing a node moves only about `1/n` of the keys (distributed caches, see [[backend/caching]]).
- **Extendible and linear hashing**: grow a disk-based table incrementally without rehashing everything.

Related containers built on the same idea:

| Container | Stores | Order | Example |
| --- | --- | --- | --- |
| Hash set | keys only | none | Python `set`, Java `HashSet` |
| Hash map | key to value | none (insertion order in Python 3.7+) | `dict`, `HashMap` |
| Linked / ordered hash map | key to value plus a linked list | insertion or access order (LRU) | `LinkedHashMap`, JS `Map` |
| Multiset / counter | key to count | none | `collections.Counter` |
| Tree map | key to value in a balanced BST | sorted by key | `TreeMap`, `std::map` (see [[binary-search-trees]]) |
| Bloom filter | bit array and k hashes; "maybe present" or "definitely absent" | none | cache pre-checks, databases |

Pick a plain hash map for speed, a tree map when you need sorted or range queries, and a Bloom filter when memory matters more than exactness (false positives, no false negatives).

## Example

### Example 1: Two Sum with a hash map

Given `nums` and `target`, return indices of two numbers that sum to `target`. Brute force checks all pairs in O(n^2). Instead, remember each number's index and, for each `x`, look for `target - x`.

```python
def two_sum(nums: list[int], target: int) -> list[int]:
    seen = {}                       # value -> index
    for i, x in enumerate(nums):
        need = target - x
        if need in seen:            # O(1) average lookup
            return [seen[need], i]
        seen[x] = i                 # store after checking: avoids using x twice
    return []

print(two_sum([2, 7, 11, 15], 9))   # [0, 1]
print(two_sum([3, 3], 6))           # [0, 1] (duplicates handled)
```

```ts
function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();            // value -> index
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return [];
}
```

Time O(n) average, space O(n).

### Example 2: group anagrams

Two words are **anagrams** if they contain the same letters with the same counts. Use a canonical key that is identical for all anagrams. Sorting the letters gives O(k log k) per word of length `k`; counting letters gives O(k).

```python
from collections import defaultdict

def group_anagrams(words: list[str]) -> list[list[str]]:
    groups = defaultdict(list)
    for w in words:
        counts = [0] * 26
        for ch in w:
            counts[ord(ch) - ord("a")] += 1
        groups[tuple(counts)].append(w)       # tuple is hashable, list is not
    return list(groups.values())

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
# [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]
```

```ts
function groupAnagrams(words: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const w of words) {
    const counts = new Array(26).fill(0);
    for (const ch of w) counts[ch.charCodeAt(0) - 97]++;
    const key = counts.join(",");                      // string key for composite state
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(w);
  }
  return [...groups.values()];
}
```

Time O(N * K) for `N` words of max length `K`, space O(N * K).

### Example 3: frequency counting and majority

```python
from collections import Counter

nums = [3, 2, 3, 3, 1, 3]
counts = Counter(nums)                      # Counter({3: 4, 2: 1, 1: 1})
print(counts.most_common(1))                # [(3, 4)]

# Longest consecutive run with a set: O(n)
def longest_consecutive(nums):
    s = set(nums)
    best = 0
    for x in s:
        if x - 1 not in s:                  # x starts a run
            y = x
            while y + 1 in s:
                y += 1
            best = max(best, y - x + 1)
    return best

print(longest_consecutive([100, 4, 200, 1, 3, 2]))   # 4 (1,2,3,4)
```

The `x - 1 not in s` guard ensures each run is walked only once, so total work is O(n) even though there is a nested loop.

### Example 4: a tiny hash map with chaining

```python
class MyHashMap:
    def __init__(self, cap=8):
        self.buckets = [[] for _ in range(cap)]
        self.size = 0

    def _idx(self, key): return hash(key) % len(self.buckets)

    def put(self, key, val):
        b = self.buckets[self._idx(key)]
        for pair in b:
            if pair[0] == key:
                pair[1] = val; return
        b.append([key, val]); self.size += 1
        if self.size / len(self.buckets) > 0.75:      # load factor check
            self._resize()

    def get(self, key, default=None):
        for k, v in self.buckets[self._idx(key)]:
            if k == key: return v
        return default

    def _resize(self):
        old = [p for b in self.buckets for p in b]
        self.buckets = [[] for _ in range(len(self.buckets) * 2)]
        self.size = 0
        for k, v in old: self.put(k, v)               # rehash with the new capacity
```

## Pitfalls

- **Assuming O(1) always.** Worst case is O(n) with many collisions or a bad hash function (or hash-flooding attacks on untrusted input). Say "O(1) average".
- **Mutable or unhashable keys.** Lists and dicts cannot be Python keys; mutating an object after using it as a key breaks lookup. Use tuples or strings.
- **JavaScript object keys vs Map.** Plain objects coerce keys to strings (`obj[1]` and `obj["1"]` collide) and inherit prototype keys like `constructor`; prefer `Map` and `Set` for algorithmic code.
- **Modifying a dict while iterating.** Python raises `RuntimeError: dictionary changed size during iteration`. Iterate over `list(d)` or collect changes first.
- **Using sort-based keys when counts are faster.** Sorting each word costs O(k log k); a 26-slot count is O(k).
- **Relying on iteration order.** Python sets and JS `Set`/`Map` orders differ (JS `Map` and `Set` keep insertion order; Python `set` does not). Do not return set iteration order as an answer unless order is irrelevant.
- **Floating-point keys.** `0.1 + 0.2` is not `0.3`; hashing floats leads to surprising misses. Scale to integers or avoid.
- **Forgetting memory.** A hash map of `n` entries uses several times the memory of an array of `n` values. For small, dense integer keys, a plain array indexed by key is faster and smaller.

> **Note:** Check the order of "look up" versus "insert" in complement problems. Inserting `x` before checking for `target - x` makes two-sum pair an element with itself when `target = 2x`. Check first, then store.

## Revision questions

<details>
<summary>How does a hash table achieve O(1) average lookup and when does it degrade?</summary>

A hash function maps the key to a bucket index, so the lookup jumps directly to one slot instead of scanning. With a good, uniform hash and a bounded load factor, each bucket holds O(1) entries on average. It degrades toward O(n) when many keys collide, due to a poor hash function, a high load factor or adversarial input; tree buckets (Java 8+) limit that to O(log n).

</details>

<details>
<summary>Compare separate chaining and open addressing.</summary>

Chaining stores colliding entries in a per-bucket list, allows load factors above 1 and makes deletion simple, but pointer chasing hurts cache locality. Open addressing stores entries in the array itself and probes for the next free slot; it is more cache friendly and compact, but needs load factor below 1, suffers from clustering, and needs tombstones for deletion.

</details>

<details>
<summary>What is the load factor and what happens when it gets too high?</summary>

It is entries divided by buckets. As it grows, collisions become more likely and operations slow down. The table resizes (commonly doubling the capacity) and rehashes all entries, an O(n) step that is amortised O(1) per insert because it happens geometrically rarely. Java's HashMap default threshold is 0.75.

</details>

<details>
<summary>Solve Two Sum in O(n) and explain why you insert after checking.</summary>

Iterate through the array, and for each x check whether target minus x is already in a value-to-index map; if so, return both indices, otherwise store x with its index. Checking before inserting prevents pairing an element with itself, which would be wrong when target equals 2x and x appears once. Time O(n) average, space O(n).

</details>

<details>
<summary>How do you group anagrams efficiently and what is the key?</summary>

Compute a canonical key shared by all anagrams, either the sorted string (O(k log k) per word) or a tuple of 26 letter counts (O(k) per word), and use it as a dict key mapping to a list of words. Total time is O(N * K) with counts. The key must be hashable, so use a tuple in Python or a joined string in JavaScript.

</details>

<details>
<summary>When would you choose a sorted structure or array instead of a hash map?</summary>

When you need ordered operations such as min, max, predecessor and successor, range queries, or sorted iteration, which a hash table cannot do efficiently. Also for small dense integer keys where an array indexed by the key is simpler and faster, and when you need worst-case rather than average-case guarantees.

</details>

## Related

- [[big-o-complexity]] for average versus worst case and amortised resizing
- [[prefix-sums]] for hash-map-powered subarray sum problems
- [[sliding-window]] for window frequency maps
- [[two-pointers]] for the sorted-array alternative to hashing in pair problems
- [[arrays-and-strings]] for the underlying array storage
- [[design-data-structures]] for hash maps combined with linked lists in LRU caches
- [[python/data-structures]] for dict, set and Counter details
- [[backend/caching]] for hash maps as the core of in-memory caches
