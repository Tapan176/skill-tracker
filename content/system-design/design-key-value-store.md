---
title: "Design a distributed key-value store"
summary: "Case study: a Dynamo-style highly available key-value store. Partitioning with virtual nodes, replication, tunable quorums, vector clocks, hinted handoff, Merkle-tree anti-entropy, gossip membership, and the storage engine underneath."
parent: case-studies
order: 80
level: advanced
tags: [system-design, key-value, dynamo, case-study]
updated: 2026-12-09
sources:
  - https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.html
  - https://en.wikipedia.org/wiki/Vector_clock
  - https://en.wikipedia.org/wiki/Merkle_tree
---

## TL;DR

A distributed key-value store spreads `put(key, value)` and `get(key)` over many machines. The Dynamo design chooses **availability over strong consistency**: keys are placed on a consistent-hashing ring, each key is copied to N replicas, reads and writes need only R and W replicas (tunable quorum), conflicts are detected with vector clocks, failures are masked with hinted handoff, and replicas are repaired in the background with Merkle trees and gossip.

## Explained simply

### The problem, before any jargon

A **key-value store** is the simplest database there is: you `put(key, value)` and later `get(key)`. Think of a dictionary in Python, where the key might be `"cart-7"` and the value the contents of that shopping cart. On one machine this is easy. The trouble starts when the data is too big for one machine, or when the business cannot accept the store being down for even a minute (Amazon's shopping cart was the original case).

Spreading data over many machines raises a chain of questions. Which machine holds which key? What happens when a machine dies: is that data gone? If you keep copies, how many must confirm a write before you tell the user "saved"? If two copies disagree, which is right? How do machines even learn that another one has died, with no boss machine in charge?

The **Dynamo** design (from a 2007 Amazon paper, followed closely by Cassandra and Riak) answers each question, and it makes one big choice up front: **stay available**. It would rather accept a write during a failure and sort out disagreements later than refuse the write. Systems that make this choice are called **AP** systems, and the data is **eventually consistent**: copies may briefly differ but converge.

### The picture to keep in your head

Picture a city library spread over many branches, with no head office.

- Each book's title is run through a fixed formula (a **hash function**) that turns it into a number. Branches are placed at numbers around a circle, and a book belongs to the first branch clockwise from its number. This is **consistent hashing** on a **ring**. When a branch opens or closes, only the books next to it on the circle move, not the whole collection.
- To spread the load evenly, each real branch takes many spots on the circle, say 128. Those spots are **virtual nodes**.
- Every book is kept at **N** branches, usually 3: its home branch and the next two distinct branches clockwise. That list is the book's **preference list**, and each copy is a **replica**.
- The branch that receives your request and runs it is the **coordinator**.
- When you drop off a new edition, you only wait until **W** branches confirm. When you ask for a book, you only wait for **R** branches to answer. If **R + W > N**, the branches you read from always include at least one that took the latest write. This is a **quorum**, and you can tune R and W per request.
- If a branch on the list is closed, a neighbouring branch keeps the copy with a sticky note: "belongs to branch Z, hand over when it reopens". That is **hinted handoff**, and accepting writes at stand-in branches is a **sloppy quorum**.
- Each copy carries a little table of edit counters, one per branch that edited it. That is a **vector clock**. Comparing two tables tells you whether one edition is simply newer, or whether two people edited at the same time without seeing each other (a **conflict**).
- Branches compare compact fingerprints of whole shelves to find differences cheaply (**Merkle trees**, used for **anti-entropy** repair), and they chat with random other branches every second about who is open (**gossip**).

Where the picture breaks: real branches have clocks you could trust; servers do not, which is why Dynamo counts edits instead of comparing timestamps.

### Step by step: a write during a failure

Setup: N = 3, W = 2, R = 2, so R + W = 4 > 3. Key `cart-7` has preference list X, Y, Z. The next healthy node clockwise after Z is Q.

| Step | Event | X | Y | Z | Q | Client told |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `put(cart-7, [book])`, all up | v1 | v1 | v1 | | success after 2 acks |
| 2 | Z crashes | v1 | v1 | down | | |
| 3 | `put(cart-7, [book, pen])`; coordinator sends to X, Y and, in Z's place, Q | v2 | v2 | down | v2 + hint "for Z" | success (X, Y acked) |
| 4 | `get(cart-7)` asks 2 live replicas, X and Y | v2 | v2 | down | v2 + hint | `[book, pen]` |
| 5 | Z restarts; gossip spreads the news; Q sends its hinted copy and deletes the hint | v2 | v2 | v2 | | |

The store never refused a request, even with a replica down. Now a harder case: a network split puts the client's two browser tabs on different sides.

1. Both sides start from version `{X:2}` (X has coordinated two edits).
2. Tab 1 adds a mug via X: the new version is `{X:3}`.
3. Tab 2 adds a hat via Y: the new version is `{X:2, Y:1}`.
4. When the split heals, compare: X's counter is higher in the first, Y's counter is higher in the second. Neither is greater-or-equal everywhere, so they are **concurrent**. Both are kept as **siblings**.
5. The next read returns both. For a cart the application merges them by union, `[book, pen, mug, hat]`, and writes the result back, producing a version that descends from both.

A simpler store would use **last-write-wins**: keep the version with the latest timestamp. That avoids siblings but silently drops one tab's change, and clock drift between servers can even pick the older one.

### Finding differences without comparing everything

Hints only cover short outages. Over weeks, replicas drift (lost hints, failed disks). Comparing billions of keys one by one between two machines would be far too slow. Instead each machine builds a **Merkle tree** per range of keys: each leaf is a hash (fingerprint) of one key's data, and each parent is a hash of its children. Two replicas compare their top hashes. If equal, the whole range matches, settled in one comparison. If not, they descend only into the branches that differ and copy just the few keys that are out of date. Reads also fix things on the side: if a read sees a stale replica, the coordinator writes the newer value back (**read repair**).

### Underneath each node

Each machine stores its share in a write-friendly local engine, usually an **LSM tree**: writes are appended to a log and an in-memory table, which is flushed to sorted files and merged in the background. That gives very fast writes, which suits a store promising "always writable".

### When you will meet this

- System design interviews: "design a key-value store" expects exactly this chain of ring, replicas, quorums, conflicts, hints, repair, gossip.
- Configuring Cassandra: consistency levels `ONE`, `QUORUM`, `ALL` are R and W by another name; `nodetool repair` is Merkle-tree anti-entropy.
- Choosing R and W: `QUORUM` on both (2 of 3) tolerates one node down while keeping read and write sets overlapping.
- Debugging "I wrote it and then read the old value": a read at `ONE` after a write at `ONE` (1 + 1 is not greater than 3).
- Remembering that AWS DynamoDB, the product, is built differently from the 2007 Dynamo paper.

## Core idea

### Step 1: Requirements

**Functional**: `put(key, value)`, `get(key)`, optionally `delete(key)`. Values are small blobs (up to about 1 MB; typically under 10 KB).

**Non-functional** (the Dynamo profile):

- Always writable: accept writes even during node failures and network partitions.
- Horizontally scalable: add nodes with minimal data movement.
- Low latency: single-digit milliseconds at p50, under about 100 ms at p99.
- Tunable consistency per request.
- Decentralized: no single master, no single point of failure.

In CAP terms (see [[backend/distributed-systems-cap]]) this is an **AP** system with eventual consistency. A CP key-value store (etcd, ZooKeeper, Spanner) makes the opposite trade: see [[consensus-raft]].

### Step 2: Estimates (illustrative)

Target 10 TB of data, average value 5 KB, so about 2 billion keys. With replication N=3 you store 30 TB raw. If each node holds 2 TB usable, you need about 15 nodes minimum; plan 20 to leave headroom (about 70% disk usage). At 200,000 requests per second with 10 KB per request, that is 2 GB/s across the cluster, or about 100 MB/s per node over 20 nodes, comfortably within a modern NIC and SSD. Check these numbers with [[back-of-envelope-estimation]].

### Step 3: Partitioning with consistent hashing

Hash the key (for example MD5 or Murmur3) onto a ring of 2^128 positions. Each node owns the arc before its position. A key is stored on the first node clockwise from its hash. Adding or removing a node moves only about 1/N of the keys (see [[consistent-hashing]]).

Plain consistent hashing gives uneven load, so each physical node takes many positions called **virtual nodes** (vnodes), often 128 to 256 (Cassandra historically defaulted to 256, now 16 in recent versions with a better allocation algorithm). Benefits: load spreads evenly, a failed node's load is shared by many peers rather than one neighbor, and heterogeneous machines get more vnodes if they are bigger.

An alternative is **fixed partitions** (Riak, Couchbase, DynamoDB): hash into a fixed number of partitions (say 1024) and assign partitions to nodes. Rebalancing moves whole partitions, which is simpler to reason about. See [[sharding-partitioning]].

### Step 4: Replication

Each key is replicated on N nodes: the **coordinator** (first node on the ring for the key) plus the next N-1 distinct physical nodes clockwise. This list is the key's **preference list**. Skip vnodes that belong to a physical node already in the list, and spread replicas across racks and availability zones (rack-aware placement).

```mermaid
flowchart LR
  C["Client"] --> Co["Coordinator node"]
  Co --> R1["Replica 1"]
  Co --> R2["Replica 2"]
  Co --> R3["Replica 3"]
  R1 -->|"ack"| Co
  R2 -->|"ack"| Co
  Co -->|"W=2 acks: success"| C
```

Any node can be the coordinator: either the client library is partition-aware and sends directly to a replica, or it contacts any node which forwards the request.

### Step 5: Quorums (tunable consistency)

With N replicas, a write succeeds after **W** acknowledgements and a read waits for **R** responses. If **R + W > N**, any read set overlaps any write set, so a read sees at least one replica that has the latest acknowledged write (assuming no sloppy quorum and no concurrent writes).

| Config (N=3) | R | W | Behavior |
| --- | --- | --- | --- |
| Strong-ish | 2 | 2 | Overlap guaranteed, tolerates 1 node down |
| Read-optimized | 1 | 3 | Fast reads, writes fail if any replica is down |
| Write-optimized | 3 | 1 | Fast writes, slow reads |
| Fast and loose | 1 | 1 | Lowest latency, may read stale data |
| Cassandra ALL / ONE / QUORUM / LOCAL_QUORUM | | | Named presets for the same idea |

Note that R + W > N is necessary but **not sufficient** for linearizability: concurrent writes, sloppy quorums, clock-based conflict resolution and partial write failures can all still produce stale or lost reads. See [[consistency-models]].

### Step 6: Conflict detection with vector clocks

Without a leader, two clients can write the same key to different replicas during a partition. The store must detect that these writes are concurrent rather than silently overwrite one.

A **vector clock** is a list of `(node, counter)` pairs attached to each version. When node A coordinates a write, it increments its own counter.

- Version X **descends from** Y if every counter in X is greater than or equal to the matching counter in Y. Then Y is obsolete and can be discarded.
- Otherwise the versions are **concurrent** (a conflict) and both are kept as **siblings**.

```mermaid
sequenceDiagram
  participant C1 as Client 1
  participant A as Node A
  participant B as Node B
  C1->>A: put cart=[book]
  Note over A: version A:1
  C1->>A: put cart=[book, pen]
  Note over A: version A:2
  Note over A,B: network partition, B has A:2
  C1->>A: put cart=[book, pen, mug]
  Note over A: version A:3
  C1->>B: put cart=[book, pen, hat]
  Note over B: version A:2 and B:1
  Note over A,B: partition heals, A:3 vs A:2 B:1 are concurrent
```

On read, the coordinator returns all siblings plus the vector clock **context**; the application (or the store) **reconciles** them (for the shopping cart, a union) and writes back with the context, which creates a version that descends from both.

Alternatives to full vector clocks:

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| Last-write-wins (LWW) | Pick highest timestamp | Simple, no siblings (Cassandra, DynamoDB default) | Clock skew, silently loses concurrent writes |
| Vector clocks | Per-node counters | Detects true concurrency | Metadata growth, client reconciliation |
| Dotted version vectors | Refined vector clocks (Riak) | Avoids sibling explosion | More complex |
| CRDTs | Merge function built into the data type (counters, sets, maps) | Automatic, convergent merge | Limited data types, metadata |

The Dynamo paper bounds vector clock growth by truncating the oldest entries once there are more than a threshold (about 10) pairs, accepting a small risk of lost causality.

### Step 7: Handling temporary failures: sloppy quorum and hinted handoff

If a replica in the preference list is down, a strict quorum would reject the write. Dynamo uses a **sloppy quorum**: the write goes to the first N *healthy* nodes on the ring walk. A node that stands in for an unreachable replica stores the data in a separate "hints" table tagged with the intended owner. When the owner recovers (detected through gossip), the stand-in delivers the data and deletes the hint. This is **hinted handoff**.

Effect: the store stays writable during failures. Cost: a sloppy quorum weakens the R+W>N overlap guarantee, because the W acks may come from nodes outside the real preference list that readers do not consult. Hints are also typically limited in time (Cassandra defaults to 3 hours), after which repair must fix the divergence.

### Step 8: Permanent failures: anti-entropy with Merkle trees

Hints cover short outages. Replicas can still diverge through lost hints, disk corruption or long failures. **Anti-entropy** periodically compares replicas and copies missing data. Comparing all keys is too expensive, so each node builds a **Merkle tree** (hash tree) per key range: leaves are hashes of individual keys' data, each parent is a hash of its children.

```mermaid
flowchart TD
  Root["Root hash"] --> L["Hash of left half"]
  Root --> Rr["Hash of right half"]
  L --> L1["Hash of keys 1 to 2"]
  L --> L2["Hash of keys 3 to 4"]
  Rr --> R1["Hash of keys 5 to 6"]
  Rr --> R2["Hash of keys 7 to 8"]
```

Two replicas exchange root hashes. If equal, the whole range is identical (one comparison). If different, recurse into children only where hashes differ, reaching the few differing keys in O(log n) comparisons and transferring just those. Cassandra's `nodetool repair` does this. Another repair path is **read repair**: when a read finds some replicas stale, the coordinator writes the latest version back to them.

### Step 9: Failure detection and membership: gossip

No central registry exists. Each node every second picks a few random peers and exchanges its view of the cluster: node list, heartbeat counters, state (up, down, joining, leaving), tokens. Information spreads exponentially, reaching all N nodes in about O(log N) rounds. Failure detection uses a **phi accrual failure detector** (Cassandra, Akka): instead of a binary alive/dead timeout, it computes a suspicion level from the history of heartbeat inter-arrival times, which adapts to network jitter. **Seed nodes** give new nodes a place to start gossiping.

### Step 10: Storage engine on each node

Each node stores its partitions locally. The classic Dynamo-family choice is an **LSM tree** (see [[databases/cassandra]] and [[dbms/lsm-trees]]):

1. Write goes to a **commit log** (sequential append, for durability) and an in-memory **memtable**.
2. When the memtable fills, it is flushed to an immutable sorted file (**SSTable**).
3. Reads check the memtable, then SSTables newest first, using **Bloom filters** (see [[probabilistic-data-structures]]) to skip files that definitely lack the key.
4. Background **compaction** merges SSTables, drops overwritten values and expired **tombstones** (delete markers).

LSM gives very high write throughput. The alternative is a B-tree engine (BerkeleyDB, InnoDB, used by original Dynamo's pluggable engines), better for read-heavy loads.

### Step 11: Write and read path summary

Write: client to coordinator, coordinator hashes key, finds the preference list, sends to N replicas in parallel, waits for W acks, returns. Failed replicas get hints. Read: coordinator asks R replicas (often one full read plus digest reads), compares versions via vector clocks, returns the newest or all siblings, and triggers read repair on stale replicas.

### Step 12: Trade-offs and variants

| Design | Examples | Consistency | Leader? | Conflict handling |
| --- | --- | --- | --- | --- |
| Dynamo-style leaderless | Cassandra, Riak, Voldemort, DynamoDB internals (the product itself differs) | Tunable, eventual | No | LWW or vector clocks |
| Leader-based replicated | etcd, Redis with replicas, HBase region | Strong (Raft) or async-stale | Yes per partition | None needed |
| Multi-leader | Cross-region active-active setups | Eventual | Several | Needed |
| Single-node in-memory | Memcached | n/a | n/a | n/a |

Be careful: **DynamoDB** (the AWS service) is not the same as the 2007 Dynamo paper; the managed service uses a different architecture with leader-based replicas per partition (Paxos) and offers strongly consistent reads as an option. Cassandra and Riak follow the paper more directly.

## Example

### Example 1: Consistent hash ring with virtual nodes (Python)

```python
import bisect, hashlib

def h(s: str) -> int:
    return int(hashlib.md5(s.encode()).hexdigest(), 16)   # 128-bit ring position

class Ring:
    def __init__(self, nodes, vnodes=128):
        self.ring = sorted((h(f"{n}#{i}"), n) for n in nodes for i in range(vnodes))
        self.points = [p for p, _ in self.ring]

    def preference_list(self, key, n=3):
        i = bisect.bisect(self.points, h(key)) % len(self.ring)  # first vnode clockwise
        out = []
        while len(out) < n:
            node = self.ring[i][1]
            if node not in out:              # distinct physical nodes only
                out.append(node)
            i = (i + 1) % len(self.ring)
        return out

ring = Ring(["A", "B", "C", "D", "E"])
print(ring.preference_list("user:42"))   # for example ['C', 'E', 'A']
```

Lookup is O(log V) by binary search over V total vnodes; building is O(V log V).

### Example 2: Vector clock comparison (TypeScript)

```ts
type VC = Record<string, number>;

function compare(a: VC, b: VC): "before" | "after" | "equal" | "concurrent" {
  let aLess = false, bLess = false;
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[n] ?? 0, y = b[n] ?? 0;
    if (x < y) aLess = true;
    if (x > y) bLess = true;
  }
  if (aLess && bLess) return "concurrent";   // keep both as siblings
  if (aLess) return "before";                // a is obsolete
  if (bLess) return "after";
  return "equal";
}

console.log(compare({ A: 3 }, { A: 2, B: 1 })); // "concurrent"
console.log(compare({ A: 2 }, { A: 3 }));       // "before"
```

### Example 3: Quorum worked scenario

N=3, W=2, R=2. Replicas X, Y, Z. Write v2 reaches X and Y (Z is slow). Read asks Y and Z: Y returns v2, Z returns v1 with an older clock. The coordinator returns v2 and read-repairs Z. Now Y goes down and X is partitioned; only Z answers: with R=2 the read fails (unavailable), which is the price of the consistency setting. With R=1 it would return stale v1.

## Pitfalls

- Believing R + W > N means linearizable. Sloppy quorums, concurrent writes and LWW clock skew still produce anomalies.
- Using last-write-wins with unsynchronized clocks: a node with a fast clock silently wins and discards newer data. Prefer logical clocks or CRDTs for data you cannot lose.
- Too few vnodes, giving uneven load and a single neighbor absorbing a failed node's data.
- Putting all N replicas in one rack or availability zone; one failure then loses availability or data.
- Never running repair: deleted data can reappear (zombie data) if a tombstone expires before all replicas saw it. Run repair within the tombstone grace period (Cassandra `gc_grace_seconds`, default 10 days).
- Unbounded sibling growth when clients never reconcile or write without the context.
- Hot keys: hashing spreads keys, not requests. A celebrity key still hits N nodes; mitigate with caching or key splitting.
- Treating hinted handoff as durable: hints expire and live on one node.

> **Note:** Confusing the Dynamo paper, Amazon DynamoDB the service, and Cassandra is common. State which one you mean; they differ in leadership, consistency options and conflict handling.

## Revision questions

<details>
<summary>How does a Dynamo-style store decide which nodes store a key?</summary>

It hashes the key onto a consistent-hash ring and takes the first N distinct physical nodes clockwise (the preference list), skipping extra vnodes of the same machine and preferring different racks or zones. Adding or removing a node only moves about 1/N of the keys.

</details>

<details>
<summary>Explain R, W, N. What does R + W > N guarantee, and what does it not?</summary>

N is the replica count, W is the number of acks needed for a write, R the number of replies needed for a read. If R + W > N, read and write sets overlap so a read touches at least one replica with the latest acknowledged write. It does not guarantee linearizability: sloppy quorums, concurrent writes and clock-based resolution can still produce stale reads or lost updates.

</details>

<details>
<summary>How do vector clocks detect conflicts, and what are the alternatives?</summary>

Each version carries per-node counters. If one clock dominates another, the older version is discarded; if neither dominates, the writes were concurrent and both are kept as siblings for reconciliation. Alternatives are last-write-wins (simple but lossy), dotted version vectors, and CRDTs that merge automatically.

</details>

<details>
<summary>What is hinted handoff and what are its limits?</summary>

When a replica is down, another node accepts the write along with a hint naming the intended owner and replays it when the owner returns. It keeps writes available but hints are stored on one node, expire after a window, and a sloppy quorum weakens the overlap guarantee, so Merkle-tree repair is still needed.

</details>

<details>
<summary>Why use Merkle trees for anti-entropy?</summary>

They let two replicas find differing keys by comparing root hashes and descending only into subtrees whose hashes differ, which is O(log n) comparisons and minimal data transfer, instead of exchanging every key.

</details>

<details>
<summary>How do nodes learn about membership and failures without a coordinator?</summary>

Through gossip: each node periodically exchanges state with random peers so information spreads in O(log N) rounds. A phi accrual failure detector turns heartbeat history into a suspicion level that adapts to network conditions.

</details>

## Related

- [[consistent-hashing]] for ring placement and vnodes
- [[replication]] for leader, multi-leader and leaderless models
- [[consistency-models]] for linearizability vs eventual consistency
- [[consensus-raft]] for the CP alternative
- [[databases/cassandra]] and [[databases/dynamodb]] for real implementations
- [[dbms/lsm-trees]] for the storage engine
- [[probabilistic-data-structures]] for Bloom filters
- [[backend/distributed-systems-cap]] for the CAP trade-off
