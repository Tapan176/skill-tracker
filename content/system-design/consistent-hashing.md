---
title: "Consistent hashing"
summary: "Distributing keys across changing sets of nodes while moving only a fraction of them: the hash ring, virtual nodes, rebalancing math, rendezvous hashing, jump hash, and use in Dynamo, Cassandra and cache fleets."
parent: null
order: 40
level: intermediate
tags: [system-design, hashing, distributed-systems, partitioning]
updated: 2026-12-09
sources:
  - https://www.cs.princeton.edu/courses/archive/fall09/cos518/papers/chash.pdf
  - https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - https://arxiv.org/abs/1406.2294
  - https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
---

## TL;DR

With simple `hash(key) mod N` placement, changing the number of nodes N remaps almost every key, which empties caches and triggers massive data movement. **Consistent hashing** places both nodes and keys on a circular hash space and assigns each key to the next node clockwise, so adding or removing a node moves only about **K/N** keys (K keys, N nodes). **Virtual nodes** smooth out imbalance. **Rendezvous hashing** and **jump consistent hash** reach the same goal differently. Dynamo-style stores, Cassandra and many cache clients rely on these ideas.

## Explained simply

### The problem, before any jargon

Suppose you run 4 cache servers and millions of keys such as `user:42`. Every client needs to agree, without asking anyone, which server holds which key. The obvious rule is: turn the key into a number with a **hash function** (a function that turns any text into a fixed-size, random-looking number, always the same number for the same text), then take the remainder when dividing by the number of servers. That is `hash(key) mod N`. With N = 4, a key whose hash is 7 goes to server 7 mod 4 = 3.

This works until N changes. Add a fifth server and the rule becomes `hash mod 5`, and almost every key now gives a different answer. Key 7 moves from server 3 to server 2. Over a large set of keys, only about 1 in N+1 keys keep their server, so going from 4 to 5 servers moves about 80% of keys. For a cache, every moved key is a miss, so all that traffic falls through to the database at once. For a sharded database, it means copying almost all your data.

What you actually want: when a server joins or leaves, only the keys that have to move do move (about 1/N of them), and the load stays roughly even. **Consistent hashing** is the family of tricks that gives you that.

### The picture to keep in your head

Picture a **round table** with seat numbers running around the edge from 0 to 99, where seat 99 is next to seat 0 again. That circle is the **hash ring**: the range of the hash function bent into a loop.

- **Waiters** stand at certain seats. Each waiter is a **node** (a server). Its seat comes from hashing its name, for example `hash("cache-A")`.
- **Dishes** land at seats too. Each dish is a **key**, placed at `hash(key)`.
- The rule: a dish is served by the **first waiter you meet walking clockwise** from the dish. That waiter is the key's **successor**, and the stretch of table a waiter covers (from the previous waiter up to itself) is its **arc** or range.
- When a new waiter steps in, they only take the dishes between themselves and the waiter just before them (their **predecessor**). Nobody else's dishes change hands. When a waiter leaves, only their dishes pass to the next waiter clockwise.

Where the analogy is thin: a real ring is huge (often 0 to 2^32 - 1 or larger), and nobody "walks"; the program binary-searches a sorted list of node positions.

### Step by step: a ring with three servers

Use a tiny ring of positions 0 to 99.

1. Hash the nodes: A lands at 10, B at 40, C at 70.
2. Hash three keys: k1 lands at 25, k2 at 55, k3 at 90.
3. Assign each key to the first node clockwise:

| Key | Position | First node clockwise | Owner |
| --- | --- | --- | --- |
| k1 | 25 | B at 40 | B |
| k2 | 55 | C at 70 | C |
| k3 | 90 | (nothing above 90, wrap to 0) A at 10 | A |

4. Now add node D, which hashes to 60. D sits between B (40) and C (70), so it takes over only the positions 41 to 60.
5. Recheck every key: k1 at 25 still goes to B. k2 at 55 now meets D at 60 before C, so it moves from C to D. k3 at 90 still wraps to A.
6. Result: one key out of three moved, and it moved to the new node, which is exactly the share the new node should take.

Compare with modulo on the same idea: with keys 0 to 7 and the key used as its own hash, going from `mod 4` to `mod 5` keeps keys 0 to 3 in place but moves keys 4, 5, 6 and 7. Half of the keys move even in this tiny case, and the share grows towards "almost all" as N grows.

To find an owner in code, keep node positions sorted, for example `[10, 40, 60, 70]`. For a key at 55, binary search for the first position greater than or equal to 55, which is 60 (node D). If the search runs off the end, as it does for 90, wrap to the first entry, 10. That lookup costs O(log N), meaning it grows very slowly as you add nodes.

### Why one seat per server is not enough

With only a few waiters placed at random seats, the gaps between them are uneven. One waiter might cover 50 seats and another 5, so one server gets ten times the keys. Worse, when a server dies, its whole arc falls onto its single successor, which may then overload and fail too.

The fix is **virtual nodes** (**vnodes**): each physical server stands at many seats, by hashing `"A#0"`, `"A#1"`, `"A#2"` and so on, often 100 to 256 times. Now each server owns many small arcs scattered around the ring. The small arcs average out, so each server ends up close to its fair share. When a server dies, its many small arcs fall to many different neighbours instead of one. A bigger machine can simply be given more vnodes. The price is more entries to store and more ranges to manage during repair, which is why some systems (Cassandra, for example) lowered their default number of tokens per node.

### Copies, and other ways to get the same result

Many databases keep each key on several servers. On a ring this is natural: keep walking clockwise and take the next R **distinct physical** servers, skipping vnodes of a server you already picked. That ordered list is called the **preference list**, an idea from Amazon's Dynamo paper.

There are also ring-free schemes with the same "move only about 1/(N+1) of keys" property: **rendezvous hashing** (score every server with `hash(server, key)` and pick the highest), **jump consistent hash** (a tiny function with no memory that only lets you add or remove the last bucket), and **fixed slots** (Redis Cluster splits keys into 16,384 slots and keeps a table of which server owns each slot).

### What it does not fix

Consistent hashing evens out how many keys each server holds, not how much traffic each key gets. One very popular key (a **hot key**) still lands on one server. That needs separate measures such as replicating the key or splitting it.

### When you will meet this

- A cache client library offers "ketama" or "consistent" distribution instead of "modula": pick consistent if you ever add or remove cache servers.
- Cassandra settings such as `num_tokens`, or the word **token** for a ring position, are vnodes.
- A design interview asks how to scale a cache or key-value store without a cold-start storm when a node is added.
- A load balancer option for "hash by URL" or "sticky by user" usually uses one of these schemes to keep the same request going to the same backend.
- A bug where two services disagree on which node holds a key often comes from using different hash functions (for example Python's built-in `hash()`, which changes per process).

## Core idea

### The problem with modulo hashing

The naive way to pick one of N servers for a key is `server = hash(key) mod N`. It is uniform and trivially simple, but it breaks when N changes:

- With N = 4 and keys 0 to 7 (using the key itself as the hash): server = key mod 4.
- Change to N = 5: keys 0 to 3 stay put, but key 4 moves (server 0 to 4), key 5 moves (1 to 0), key 6 moves (2 to 1) and key 7 moves (3 to 2). Over a large key space, a key stays only if `hash mod N` equals `hash mod (N+1)`, which happens for about 1/(N+1) of keys, so about **N/(N+1)** of keys move (80% for 4 to 5 servers, approaching 100% as N grows).

For a cache fleet that means a deploy or a failure causes a cache cold start and hammers the database. For a sharded database it means moving almost all data. We want: **when a node joins or leaves, only the keys that must move do move** (about 1/N of them), and load stays balanced.

### The hash ring

Take a hash function (for example MurmurHash3 or xxHash for speed, MD5 or SHA-1 for older systems) with output range 0 to 2^32 - 1 (or 2^64, or 2^128 in Dynamo-style systems). Imagine these values bent into a **ring** where the largest value wraps to 0.

1. Hash each **node** identifier (name or address) to a position on the ring.
2. Hash each **key** to a position on the ring.
3. A key is stored on the **first node found moving clockwise** from the key's position (its **successor**).

```mermaid
flowchart LR
  subgraph ring["Hash ring, clockwise"]
    direction LR
    A["Node A at 10"] --> K1["key k1 at 25"]
    K1 --> B["Node B at 40"]
    B --> K2["key k2 at 55"]
    K2 --> C["Node C at 70"]
    C --> K3["key k3 at 90"]
    K3 --> A
  end
```

In this picture k1 goes to B (next node clockwise from 25), k2 goes to C, and k3 wraps around the end of the ring to A.

**Adding a node**: a new node D at position 60 takes over only the keys between its **predecessor** node on the ring (here B at 40) and itself (60). Those keys (k2 at 55) previously belonged to C and now belong to D. All other keys stay. **Removing a node**: its keys fall to its successor. Only that node's keys move.

On average, with N nodes and K keys, each node owns K/N keys, and adding a node moves about K/(N+1) keys: exactly the share the new node should hold, which is the minimum possible.

### Lookup

Keep node positions in a sorted array (or balanced tree). To find a key's node, hash it and binary search for the first node position greater than or equal to the hash, wrapping to index 0 if none. Cost is O(log N) per lookup, with O(N) memory. Clients with a cached ring look up locally, no coordinator required.

### Imbalance and virtual nodes

With few nodes, random positions give uneven arcs. The standard deviation of arc size is high: with N nodes, some node typically owns about log N times the average share in the worst case. Also, when a node dies, **all** of its load falls onto its single successor, which may then overload and fail too (a cascade).

**Virtual nodes** (**vnodes**) fix both. Each physical node is hashed to many positions (for example 100 to 256 tokens), as `hash("nodeA#0")`, `hash("nodeA#1")`, and so on. The ring now has N x V points.

```mermaid
flowchart LR
  P1["Physical node A"] --> V1["vnodes A#0, A#1, A#2 ..."]
  P2["Physical node B"] --> V2["vnodes B#0, B#1, B#2 ..."]
  V1 --> R["Ring with N x V points"]
  V2 --> R
```

Benefits:

- **Smoother balance**: load per node concentrates around the mean; standard deviation of share falls roughly like 1/sqrt(V). With V around 100 to 200, balance is typically within 5 to 10% of average.
- **Spread of failure load**: when a node leaves, its vnodes' ranges fall to many different successors, so the extra load spreads across the cluster instead of hitting one neighbour.
- **Heterogeneous hardware**: give bigger machines more vnodes (proportional weights).
- **Faster rebalancing**: a new node streams small ranges from many peers in parallel.

Costs: more metadata (N x V ring entries), more complex replication placement (replicas must be on distinct physical nodes), and higher overhead for operations like repair, since a node touches many ranges. Cassandra moved the default `num_tokens` from 256 down to 16 in version 4.0 (with a smarter token allocation algorithm), trading some balance for cheaper repair and streaming; this is a good example of the tension.

### Replication on the ring

Dynamo-style systems replicate a key to the **next R distinct physical nodes** clockwise (the **preference list**), skipping vnodes that belong to a node already chosen. Failures of the coordinator are handled by the successors, and replica placement can be made rack- or zone-aware. Quorum reads and writes then operate over these R replicas; see [[replication]].

### Rebalancing math

Let K keys, N nodes, perfect uniform hashing.

| Scheme | Fraction of keys moved when N becomes N+1 |
| --- | --- |
| hash mod N | N/(N+1), almost all |
| Consistent hashing (ideal) | 1/(N+1) |
| Rendezvous hashing | 1/(N+1) |
| Jump consistent hash | 1/(N+1) |

Example: 10 cache nodes holding 100 million keys. Adding an 11th: mod-N moves about 91 million keys (91%); consistent hashing moves about 9.1 million (9%). If each miss costs a database query, that difference is the gap between a smooth scale-out and an outage.

### Other consistent-placement algorithms

#### Rendezvous (highest random weight) hashing

For each key, compute a score for every node, `score(node, key) = hash(node, key)`, and pick the node with the highest score. Remove a node and only keys whose top score was that node move, to their second-highest. Add a node and only keys for which it now scores highest move to it. Properties:

- No ring, no vnodes, no state beyond the node list. Weighted variants are easy (scale the score).
- Naturally yields an ordered list of nodes per key (top R scores) for replication.
- Lookup is O(N) per key, fine for tens or hundreds of nodes, costly for thousands unless hierarchical (skeleton) variants are used.

Used in some CDN and cache routing systems and by GitHub's load balancer research, and in various storage systems.

#### Jump consistent hash (Google, 2014)

A small function (about five lines) that maps a 64-bit key to a bucket number in 0 to N-1 in O(log N) time and zero memory, with perfect balance and minimal movement when growing N. Restriction: buckets must be numbered 0 to N-1 and you can only add or remove the **last** bucket, so it fits sharded stores where shards are numbered and replicated individually, not arbitrary node failures.

#### Maglev hashing

Google's software load balancer builds a fixed-size lookup table (a prime size such as 65,537) filled by each backend's permutation preferences. Lookup is O(1) via table index, with good balance and bounded disruption when backends change, which is what an L4 load balancer on the packet path needs (see [[load-balancing]]).

#### Bounded-load consistent hashing

Plain consistent hashing balances keys, not load: a **hot key** still overloads its node. Google's "consistent hashing with bounded loads" caps each node at (1 + epsilon) times the average load; keys that would exceed the cap go to the next node on the ring. Used in load balancers (HAProxy has a `hash-balance-factor` option) and video distribution.

### Where it appears

| System | Use |
| --- | --- |
| **Amazon Dynamo** (paper, 2007) | Ring with vnodes, preference lists, quorum replication; ancestor of Cassandra, Riak, Voldemort |
| **Apache Cassandra** | Murmur3 partitioner hashes the partition key onto a token ring with vnodes ([[databases/cassandra]]) |
| **DynamoDB** | Partitions keys by hash internally; the details are managed, but the model is hash partitioning ([[databases/dynamodb]]) |
| **Memcached clients** (ketama) | Client-side ring across cache servers |
| **Redis Cluster** | Not a ring: 16,384 fixed **hash slots**, `CRC16(key) mod 16384`; slots are assigned to nodes and moved individually ([[redis/redis-cluster]]) |
| **CDNs and L7 balancers** | Route a URL or session to a stable backend for cache locality |
| **Kafka** | Partition chosen by key hash modulo partition count; adding partitions reshuffles key placement, so it is not consistent hashing ([[messaging/kafka]]) |

Redis Cluster's fixed hash slots are a pragmatic cousin: a **fixed number of virtual partitions** (slots), a table mapping slots to nodes, and rebalancing by moving whole slots. Many systems (Elasticsearch shards, MongoDB chunks, Couchbase vBuckets) use this "many fixed partitions, assign partitions to nodes" approach because it is easy to reason about; see [[sharding-partitioning]].

### Hot keys and limits

Consistent hashing evens out **key counts**, not **traffic**. A celebrity key still hits one node. Mitigations: replicate hot keys and read from any replica, add a random suffix to split a hot key across several (and merge on read), put a small near-cache in front, or use bounded-load hashing.

Also, hash functions must be uniform and stable across processes and languages. Do not use a language's built-in `hash()` (Python randomises string hashes per process; Java `hashCode` is weak). Use a specified function such as MurmurHash3, xxHash or CRC32 and test it.

## Example

### 1. Hash ring with virtual nodes (Python)

```python
import bisect
import hashlib

def h(s: str) -> int:
    # stable, uniform; md5 is fine here (not for security)
    return int.from_bytes(hashlib.md5(s.encode()).digest()[:8], "big")

class Ring:
    def __init__(self, vnodes: int = 128):
        self.vnodes = vnodes
        self._points: list[int] = []          # sorted hash positions
        self._owner: dict[int, str] = {}

    def add(self, node: str):
        for i in range(self.vnodes):
            p = h(f"{node}#{i}")
            self._owner[p] = node
            bisect.insort(self._points, p)

    def remove(self, node: str):
        for i in range(self.vnodes):
            p = h(f"{node}#{i}")
            del self._owner[p]
            self._points.remove(p)

    def get(self, key: str) -> str:
        i = bisect.bisect_left(self._points, h(key))
        if i == len(self._points):             # wrap around the ring
            i = 0
        return self._owner[self._points[i]]

keys = [f"user:{i}" for i in range(100_000)]
ring = Ring()
for n in ["n1", "n2", "n3", "n4"]:
    ring.add(n)
before = {k: ring.get(k) for k in keys}
ring.add("n5")
moved = sum(before[k] != ring.get(k) for k in keys)
print(f"moved with consistent hashing: {moved/len(keys):.1%}")      # about 20%, ideal 1/5

mod_before = {k: h(k) % 4 for k in keys}
mod_moved = sum(mod_before[k] != h(k) % 5 for k in keys)
print(f"moved with hash mod N        : {mod_moved/len(keys):.1%}")   # about 80%
```

Expected output (exact values vary slightly): about 20% moved with the ring (ideal 1/5 = 20%) versus about 80% with mod N.

### 2. Rendezvous hashing in TypeScript

```typescript
import { createHash } from "node:crypto";

function score(node: string, key: string): bigint {
  const d = createHash("sha1").update(`${node}|${key}`).digest();
  return d.readBigUInt64BE(0);                 // first 8 bytes as the score
}

// highest score wins; top R scores give replicas
function pick(nodes: string[], key: string, replicas = 1): string[] {
  return nodes
    .map((n) => ({ n, s: score(n, key) }))
    .sort((a, b) => (a.s < b.s ? 1 : a.s > b.s ? -1 : 0))
    .slice(0, replicas)
    .map((x) => x.n);
}

console.log(pick(["a", "b", "c"], "user:42", 2));   // e.g. [ 'c', 'a' ]
// removing "c" changes only the keys whose winner was "c"
```

### 3. Jump consistent hash (Python port of the published algorithm)

```python
def jump_hash(key: int, num_buckets: int) -> int:
    b, j = -1, 0
    while j < num_buckets:
        b = j
        key = (key * 2862933555777941757 + 1) & 0xFFFFFFFFFFFFFFFF
        j = int((b + 1) * (float(1 << 31) / float((key >> 33) + 1)))
    return b

print([jump_hash(k, 10) for k in range(5)])
# growing from 10 to 11 buckets moves ~1/11 of keys, all of them into bucket 10
```

### Worked rebalancing scenario

Cache fleet: 8 nodes, each 64 GB, 200 million keys, hit ratio 95%, database sustaining 20,000 reads/s. Add a ninth node.

```text
mod N      : ~89% of keys remap -> hit ratio collapses from 95% to about 11% initially
             DB read load rises about 18x -> ~356,000/s, far beyond 20,000/s -> outage
consistent : ~11% remap -> hit ratio dips from 95% to ~84%
             DB load rises about 3x -> ~60,000/s peak, temporary, mitigated by
             request coalescing and gradually warming the new node
```

(Illustrative arithmetic: load multiplier = (1 - new hit ratio) / (1 - old hit ratio); assumes the miss rate drives the DB read load.)

## Pitfalls

- **Too few virtual nodes.** With 1 to 10 points per node, imbalance of 2x or more is common. Use at least about 100 for balance unless you also use bounded-load or a smarter token allocator.
- **Unstable hash functions.** Python's built-in `hash()` for strings changes per process unless `PYTHONHASHSEED` is fixed; clients with different hash functions disagree on placement. Use a defined algorithm everywhere.
- **Assuming hot keys are solved.** Consistent hashing balances key counts, not request rates. Plan for hot keys explicitly.
- **Replicas on the same physical node.** When walking the ring for replicas, skip vnodes of already-chosen nodes (and ideally same rack or zone).
- **Divergent ring views.** If clients hold stale membership, two clients send the same key to different nodes. Use a membership protocol (gossip, coordination service) and tolerate temporary disagreement with replication.
- **Ignoring the data movement itself.** Remapping keys is only the decision; actually streaming data to the new owner takes time, and reads during transfer must still find data (read from the old owner or use hinted handoff).
- **Using consistent hashing where it is not needed.** If key-to-node mapping is stored in a directory service or fixed slot table, a ring adds complexity. Fixed partitions with a lookup table are often simpler.
- **Kafka-style hash mod partitions confusion.** Changing partition counts breaks key ordering guarantees; that is plain modulo, not a ring.

> **Note:** Naming differs by system. Cassandra calls ring positions **tokens**, Redis Cluster calls partitions **hash slots**, Couchbase calls them **vBuckets**, Elasticsearch calls them **shards**. The recurring idea is a level of indirection between keys and nodes so that moving data is controlled and incremental.

## Revision questions

<details>
<summary>Why does hash(key) mod N cause problems when scaling, and how does consistent hashing fix it?</summary>

Changing N changes the result for most keys (roughly N/(N+1) move when growing from N to N+1), causing cache misses or heavy data migration. Consistent hashing maps keys and nodes onto a ring and assigns each key to its clockwise successor, so adding or removing a node only affects the adjacent range, about 1/N of keys.

</details>

<details>
<summary>What are virtual nodes and why are they used?</summary>

Each physical node owns many pseudo-random ring positions. This evens out load (variance falls with more vnodes), spreads a failed node's load over many survivors instead of one successor, allows weighting by node capacity, and lets rebalancing stream from many peers in parallel. The trade-offs are more metadata and more complex replication and repair.

</details>

<details>
<summary>How does a Dynamo-style system choose replicas for a key on the ring?</summary>

It hashes the key, finds the first vnode clockwise (the coordinator position) and continues clockwise collecting the next R distinct physical nodes (the preference list), skipping vnodes of nodes already chosen and optionally enforcing rack or zone diversity. Reads and writes use quorums over those replicas.

</details>

<details>
<summary>Compare rendezvous hashing with the ring approach.</summary>

Rendezvous hashing scores every node per key and picks the highest, so there is no ring or vnode state, weights are easy and replica lists fall out of the top-R scores. Lookup costs O(N) versus O(log N) for the ring, so it suits tens to hundreds of nodes. Both move about 1/(N+1) of keys on membership change.

</details>

<details>
<summary>Does consistent hashing solve hot keys? What would you do about one?</summary>

No. It balances the number of keys, not traffic. For a hot key you can replicate it and read from any replica, split it into several sub-keys with a random suffix and aggregate on read, add a local near-cache, or use bounded-load consistent hashing to spill overflow to neighbours.

</details>

<details>
<summary>How does Redis Cluster place keys, and how does it differ from a hash ring?</summary>

It computes CRC16(key) mod 16384 to get a hash slot, and each node owns a set of slots recorded in a table. Resharding moves whole slots between nodes. It is a fixed-partition design with explicit mapping rather than positions on a ring, which makes rebalancing and ownership explicit.

</details>

## Related

- [[sharding-partitioning]] for choosing partition schemes and handling resharding
- [[replication]] for replicas and quorums on top of placement
- [[load-balancing]] for hash-based balancing and Maglev
- [[backend/caching]] for cache fleets that depend on stable key placement
- [[redis/redis-cluster]] for hash slots in practice
- [[databases/cassandra]] for token rings and vnodes in a real database
- [[design-key-value-store]] for a full Dynamo-style design
