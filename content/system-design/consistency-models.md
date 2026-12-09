---
title: "Consistency models and PACELC"
summary: "What a replicated system promises about reads and writes: linearizable, sequential, causal, session guarantees and eventual consistency, plus PACELC, which extends CAP to the everyday latency trade-off."
parent: replication
order: 10
level: advanced
tags: [distributed-systems, consistency, replication, databases]
updated: 2026-12-09
sources:
  - https://jepsen.io/consistency
  - https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf
  - https://cs.brown.edu/~mph/HerlihyW90/p463-herlihy.pdf
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
  - https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
---

## TL;DR

A **consistency model** is a contract that says which values a read is allowed to return when data is copied across machines. Strong models (linearizability) make the system behave like one machine but cost latency and availability; weak models (eventual consistency) are fast and available but let clients see stale or reordered data. **PACELC** says: during a Partition choose Availability or Consistency, **E**lse (normally) choose Latency or Consistency.

## Explained simply

### The problem, before any jargon

One database server is simple: a write happens, and every read after it sees the new value. But one server is also a single point of failure and sits far from users on other continents. So real systems keep several copies of the data, called **replicas**, on different machines. Now a write reaches the copies at different moments. For a short window, one replica says your name is "Ana Brown" and another still says "Ana Smith".

The obvious question is: when you read, which value may you get? There is no single right answer, because every promise has a price. Promising "always the newest value" means waiting for copies to agree, which is slow and stops working when machines cannot talk. Promising very little is fast and always available, but users see confusing things. A **consistency model** is the written contract that says exactly which answers a read is allowed to return.

### The picture to keep in your head

A family shopping list, with a paper copy on the fridge in each of several houses.

- **Linearizable** (the strongest, often loosely called "strong consistency"): there is one master list, and every time anyone reads or writes, they phone the keeper of that list. Once your call to add "milk" ends, everyone who looks afterwards sees "milk". Always correct, but every action costs a phone call, and if the line is down you cannot use the list at all.
- **Eventual**: you write on your own fridge's copy and a courier carries changes to the other houses over the next hours. Fast and always usable, but your sister may buy the milk you already bought. The only promise: if people stop writing, all copies end up the same (**converge**).
- **Causal**: the courier may be slow, but it never delivers a note before the note it refers to. "Cross out milk" never arrives before "milk".
- **Session guarantees** such as **read-your-writes**: you always look at your own fridge, so you at least see what you wrote yourself, even if other houses do not yet.

Between linearizable and causal sits **sequential consistency**: everyone sees changes in the same order, but possibly late.

Two words you need for the step-by-step:

- A **stale read** returns an older value even though a newer write has already finished.
- A **quorum** is "enough replicas to guarantee overlap", usually a majority.

### Step by step: a profile rename with a lagging replica

One primary (leader) and one replica. The replica copies the primary's changes about 2.4 seconds late (its **replication lag**).

| Time | Event | Primary | Replica |
| --- | --- | --- | --- |
| 0.0 s | Ana saves the name "Ana Brown" on the primary; the write completes | Ana Brown | Ana Smith |
| 0.5 s | Ana refreshes; the load balancer sends her read to the replica | Ana Brown | Ana Smith |
| 1.0 s | Ana refreshes again and this time hits the primary | Ana Brown | Ana Smith |
| 2.4 s | The replica catches up | Ana Brown | Ana Brown |

What each model says about those reads:

1. **Linearizable**: the read at 0.5 s started after the write finished, so it must return "Ana Brown". This system breaks the rule.
2. **Read-your-writes**: Ana wrote the value herself, so her own reads must show it. Also broken: she saved her profile and it seems not to have changed.
3. **Monotonic reads** (once you have seen a value, you never see an older one): if Ana's read at 1.0 s returned "Ana Brown" and her next read went back to the replica before 2.4 s, the old name would reappear. Broken if that happens.
4. **Eventual**: every read is allowed. By 2.4 s all copies agree, which is all eventual consistency promises.

The fixes are cheap for the session guarantees: send a user's reads to the primary for a few seconds after they write, pin each user to one replica, or have the client carry a **session token** (the log position it has seen) so a replica only answers once it has caught up that far. Making the whole system linearizable is much more expensive.

### Step by step: quorums that overlap

Leaderless stores such as Cassandra keep **N** copies. A write waits for **W** replicas to acknowledge, and a read asks **R** replicas and takes the newest answer. Take N = 3 replicas, A, B and C.

1. With W = 2, a write of version 2 reaches A and B, then returns. C still has version 1.
2. With R = 2, a read asks any two replicas. The possible pairs are A+B, A+C and B+C. Every pair contains A or B, so every read sees version 2.
3. The rule: if **R + W > N** (here 2 + 2 = 4 > 3), the read set and the write set must share at least one replica.
4. With W = 1 and R = 1 (1 + 1 = 2, not more than 3), the write might hit only A and the read only C, returning version 1. Faster, but stale reads are allowed.

Overlap alone still does not make a system fully linearizable: concurrent writes and clock-based conflict resolution can still produce surprises.

### CAP and PACELC in plain words

A **partition** is when the network splits and some replicas cannot reach others. The **CAP theorem** says that during a partition you must choose: refuse some requests to stay correct (**C**onsistency, here meaning linearizable), or keep answering and risk stale data (**A**vailability).

Partitions are rare. **PACELC** adds the everyday trade-off: **P**artition, then **A** or **C**; **E**lse (normal operation), **L**atency or **C**onsistency. Even on a healthy network, waiting for replicas to agree costs time. Cassandra by default is PA/EL (fast and available, eventually consistent). Spanner and etcd are PC/EC (correct, but every write waits for a majority, including across regions).

### How you will use this

- Name a model per kind of data, not one for the whole system: balances, locks and unique usernames need linearizable; a user's own profile needs read-your-writes; like counts and feeds can be eventual.
- "I saved it but it did not change" usually means reads go to a lagging replica.
- Data that appears and then vanishes on refresh means a load balancer is spreading reads over replicas with different lag.
- In Cassandra or DynamoDB, consistency is chosen per request (`QUORUM`, `ConsistentRead=true`), so check what each query uses.
- Do not confuse this with ACID's "C" (data rules hold) or with serializability (transactions do not interfere); linearizability is about how recent a single value is.

## Core idea

### Why models exist

Once data lives on more than one node (see [[system-design/replication]]), a write reaches replicas at different times. A client reading from replica B right after writing to replica A may or may not see its own write. The consistency model is the written promise about what is allowed. Picking a model is a product decision as much as a technical one: a bank balance and a "like" counter need different promises.

Vocabulary:

- **Operation**: a read or write with a start time (invoked) and an end time (returned). Operations from different clients can **overlap** (be concurrent).
- **History**: the recorded sequence of operations a system produced. A model is a rule that says which histories are legal.
- **Replica**: one copy of the data. **Stale read**: a read that returns an older value than a write that already completed.
- **Real-time order**: if operation A finished before B started on the wall clock, A is "before" B in real time.
- **Strong consistency** is an informal word, usually meaning linearizability. **Weak consistency** is everything looser.

### The spectrum

From strongest (most like a single machine) to weakest:

```mermaid
flowchart TB
  L["Strict serializable / linearizable"] --> S["Sequential consistency"]
  S --> C["Causal consistency"]
  C --> SG["Session guarantees: read-your-writes,<br/>monotonic reads, monotonic writes,<br/>writes-follow-reads"]
  SG --> E["Eventual consistency"]
```

Each step down allows more histories, which lets the system be faster and survive more failures, but pushes more work onto application developers.

### Linearizability

**Linearizability** (Herlihy and Wing, 1990) says every operation appears to take effect atomically at a single instant between its start and end, and all clients agree on the order of those instants, which respects real time. Informally: the system behaves like one copy of the data, and once a write returns, every later read (anywhere) sees it or something newer.

Rules of thumb:

- If write W finished before read R started, R must return W's value or a later one.
- If two reads are ordered in real time, the second cannot return an older value than the first (no "going back in time").
- Concurrent operations may be ordered either way, but everyone must agree on one order.

Cost: to guarantee this, a write usually must reach a **quorum** (majority) or go through a single **leader** before it is acknowledged, and reads must also check the leader or a quorum. That adds round trips (latency) and means a minority partition cannot serve requests. Systems offering it: etcd, ZooKeeper (for writes; reads are sequential unless you `sync`), Google Spanner (external consistency, using TrueTime clocks), CockroachDB (serializable, with linearizable single-key operations), and single-leader databases when you read from the leader. See [[system-design/consensus-raft]] for how a log is agreed upon.

Linearizability is about **single objects** (one key, one register). It is not the same as **serializability**, which is about multi-object **transactions** and says nothing about real time. A system with both is **strict serializable** (Spanner calls this external consistency). Do not mix them up in an interview: linearizability is a recency guarantee, serializability is an isolation guarantee (see [[backend/transactions-isolation]]).

### Sequential consistency

**Sequential consistency** (Lamport, 1979) says all clients see operations in the same single order, and each client's own operations appear in the order it issued them, but that order need not match real time. A write that finished a minute ago may still be "ordered after" a read that started later. Cheaper than linearizability because replicas can lag, but every replica applies writes in one agreed order. ZooKeeper reads are sequentially consistent: a client may read stale data but never sees writes out of order.

### Causal consistency

**Causal consistency** only orders operations that are **causally related**: if B could have been influenced by A (same client did A then B, or B read the result of A), everyone must see A before B. Operations with no causal link (**concurrent** operations) may be seen in different orders by different clients.

Example: Alice posts "Anyone want pizza?", Bob replies "Yes!". A reader must never see Bob's reply without Alice's question. But two unrelated posts by different users may show in any order.

How it is built: each write carries **dependency metadata**, usually a **vector clock** (one counter per node) or a **version vector**, so a replica delays applying a write until its dependencies arrived. MongoDB offers causally consistent sessions; research systems (COPS, Eiger) and some CRDT-based stores provide it. Causal consistency is the strongest model that stays available during a partition (it is "always available" in the CAP sense), which makes it a popular middle ground.

### Session guarantees

Defined in the Bayou paper (Terry et al., 1994) and often used in practice, these are per-client promises that fix the most confusing anomalies of eventual consistency:

| Guarantee | Promise | Violation looks like |
| --- | --- | --- |
| **Read-your-writes** | After I write X, my reads show X or newer | I save my profile, refresh, and see the old name |
| **Monotonic reads** | If I read X once, later reads never return older than X | A comment appears, then vanishes on refresh (hit a lagging replica) |
| **Monotonic writes** | My writes are applied in the order I issued them | Update 2 applied before update 1, overwriting it |
| **Writes-follow-reads** | A write is ordered after the data I read before writing | My reply appears before the post it replies to |

Typical implementations: sticky sessions to one replica, the client carrying a **session token** (last-seen log position or timestamp) and the replica waiting until it caught up, or reading from the leader for a short window after a write.

### Eventual consistency

**Eventual consistency** promises only that if writes stop, all replicas will **converge** to the same value. Nothing is promised about how long, or about what reads return meanwhile. Amazon's Dynamo paper popularized it; Cassandra, DynamoDB (default reads), Riak, S3 (before December 2020) and DNS use it. Conflicts from concurrent writes are resolved by **last-write-wins** (LWW, by timestamp, which can silently lose data), by **vector clocks** that expose siblings for the application to merge, or by **CRDTs** (conflict-free replicated data types, such as counters and sets, that merge deterministically).

**Strong eventual consistency** adds: replicas that received the same set of updates are in the same state, regardless of order. CRDTs give this.

### Tunable consistency with quorums

Leaderless stores (Cassandra, Dynamo-style) let you choose per request. With **N** replicas, a write waits for **W** acks and a read asks **R** replicas. If **R + W > N**, read and write sets overlap, so a read sees the latest acknowledged write (in the absence of failures and sloppy quorums). Example: N=3, W=2, R=2 gives overlap. Cassandra names these levels `ONE`, `QUORUM`, `LOCAL_QUORUM`, `ALL`. Be careful: quorum overlap alone does not give linearizability (concurrent writes, clock skew with LWW, and read repair timing can still produce anomalies). Cassandra adds lightweight transactions (Paxos) when you need compare-and-set.

### CAP and its limits

The **CAP theorem** (see [[backend/distributed-systems-cap]]) says that when a network **partition** (nodes cannot talk) happens, a system must choose between **Consistency** (here meaning linearizability) and **Availability** (every non-failing node answers). Two common misreadings: it is not "pick any two of three" (partitions are not optional in a real network), and it only describes behaviour **during** a partition, which is rare.

### PACELC

Daniel Abadi (2010) pointed out that most of the time there is no partition, yet you still pay a trade-off: replicating synchronously for consistency costs latency. **PACELC** reads:

> If there is a **P**artition, choose **A**vailability or **C**onsistency; **E**lse, choose **L**atency or **C**onsistency.

| System | Partition (PA/PC) | Else (EL/EC) | Classification | Notes |
| --- | --- | --- | --- | --- |
| Dynamo, Cassandra, Riak (default) | PA | EL | PA/EL | Fast, available, eventually consistent |
| DynamoDB (default eventually consistent reads) | PA | EL | PA/EL | Strongly consistent reads available per request at higher cost and latency |
| MongoDB (default settings, primary reads) | PC | EC | PC/EC | Reads from primary; secondary reads are stale |
| Spanner, CockroachDB, etcd | PC | EC | PC/EC | Consensus on writes; pay cross-region latency |
| PNUTS (Yahoo) | PC | EL | PC/EL | Timeline consistency, async cross-region replication |
| Cassandra with QUORUM | PC-ish | EC | tunable | Positions move with per-query settings |

Classifications are simplifications: many systems are configurable, so treat the table as typical default behaviour, not a fixed label.

### Choosing a level

```mermaid
flowchart TD
  A["What breaks if a read is stale?"] -->|"Money moves or uniqueness"| B["Linearizable or strict serializable"]
  A -->|"User confusion only"| C["Read-your-writes + monotonic reads"]
  A -->|"Nothing important"| D["Eventual"]
  B --> E["Pay latency; keep a single leader or consensus group"]
  C --> F["Sticky replica or session token"]
  D --> G["Cache or async replicas freely"]
```

## Example

### 1. Spotting a stale read with replication lag

```bash
# Postgres streaming replica: how far behind is it?
psql -h replica -c "SELECT now() - pg_last_xact_replay_timestamp() AS lag;"
#       lag
# -----------------
#  00:00:02.413    <- a read here can miss writes from the last ~2.4 s
```

A user writes on the primary and the next page load reads from this replica: that is a read-your-writes violation.

### 2. Read-your-writes with a session token (pseudo-implementation)

```python
# After a write, remember the log position (LSN) the primary reached.
def update_profile(user_id, data, session):
    lsn = primary.execute("UPDATE users SET ... RETURNING pg_current_wal_lsn()", data)
    session["min_lsn"] = lsn           # client remembers "I have seen up to here"

def read_profile(user_id, session):
    replica = pick_replica()
    # Replica only answers if it has replayed at least our LSN
    if replica.replayed_lsn() >= session.get("min_lsn", 0):
        return replica.query("SELECT * FROM users WHERE id = %s", user_id)
    return primary.query("SELECT * FROM users WHERE id = %s", user_id)  # fallback
```

Trade-off: a fallback to the primary keeps correctness but loads it when replicas lag.

### 3. Quorum arithmetic and per-request choice

```text
N = 3 replicas
W = 2, R = 2  -> R + W = 4 > 3   reads overlap latest write (needs live quorum)
W = 1, R = 1  -> R + W = 2 <= 3  fast, may read stale
W = 3, R = 1  -> R + W = 4 > 3   reads cheap, writes fail if any replica is down
```

```sql
-- Cassandra (cqlsh): choose consistency per session
CONSISTENCY QUORUM;
SELECT * FROM accounts WHERE id = 42;
-- DynamoDB equivalent: GetItem with ConsistentRead=true (strongly consistent, 2x read cost
-- of an eventually consistent read, and not available on global secondary indexes)
```

### Comparison of the models

| Model | Order guarantee | Real-time recency | Available under partition? | Typical systems | Use when |
| --- | --- | --- | --- | --- | --- |
| Linearizable | One global order, matches real time | Yes | No (minority side stops) | etcd, Spanner, ZooKeeper writes | Locks, leader election, unique constraints, balances |
| Sequential | One global order, per-client order kept | No | No (needs one order) | ZooKeeper reads | Coordination reads that tolerate lag |
| Causal | Cause before effect only | No | Yes | MongoDB causal sessions, COPS | Social threads, collaborative apps |
| Read-your-writes / monotonic (session) | Per client | Per client | Yes with sticky routing | Many apps over async replicas | User-facing web apps |
| Eventual | Converges eventually | No | Yes | Dynamo, Cassandra, DNS | Counters, feeds, caches, analytics |

## Pitfalls

- **Equating "strong consistency" with ACID "C".** ACID consistency means invariants hold (a data-integrity idea); distributed consistency means replicas agree and reads are recent. Say which one you mean.
- **Assuming R + W > N is linearizable.** Sloppy quorums, hinted handoff, LWW with skewed clocks and concurrent writes can still yield stale or lost data.
- **Last-write-wins hiding data loss.** Two concurrent updates, one silently dropped; it also depends on clock sync (see [[system-design/unique-id-generation]] for clock issues).
- **Reading your own write from a replica.** The classic bug behind "I saved but it did not change". Fix with session tokens, leader reads after writes, or sticky routing.
- **Monotonic-read violations through load balancers.** Round-robin across replicas with different lag makes data appear and disappear; pin a user to a replica.
- **Treating cache as consistent.** A cache in front of a linearizable store is at best as stale as its TTL (see [[backend/caching]]).
- **Cross-region linearizability surprises.** Spanner-like writes cost at least one cross-region round trip (tens to hundreds of ms); designing a chatty API around them is slow.
- **Over-buying consistency.** Making everything linearizable is costly; most data (profiles, feeds, view counts) tolerates weaker models.

> **Note:** Interviewers expect you to name the model per data type ("balances: linearizable via the leader; feed: causal or eventual; session: read-your-writes") rather than declare the whole system "strongly consistent" or "eventually consistent".

## Revision questions

<details>
<summary>What is the difference between linearizability and serializability?</summary>

Linearizability is a recency guarantee on single objects: every operation appears atomic at one instant between its start and end, respecting real time. Serializability is an isolation guarantee for multi-object transactions: the outcome equals some serial order, with no real-time requirement. A database can have either, both (strict serializable, as in Spanner), or neither.

</details>

<details>
<summary>Explain PACELC and give two examples of systems and where they fall.</summary>

If there is a Partition, trade Availability against Consistency; Else, trade Latency against Consistency. Cassandra and DynamoDB (default reads) are PA/EL: available and fast, eventually consistent. Spanner and etcd are PC/EC: they stay consistent in both modes and pay latency for consensus. It improves on CAP because the latency trade-off applies all the time, not just during rare partitions.

</details>

<details>
<summary>A user updates their profile and the next page shows the old data. Why, and how do you fix it?</summary>

The write went to the primary but the read hit a lagging async replica: a read-your-writes violation. Fixes: read from the primary for a short window after a write; track the user's last write position (LSN or timestamp) and only read from replicas that reached it; or use sticky routing. Synchronous replication also fixes it but costs write latency.

</details>

<details>
<summary>With N=5 replicas, what do W=3, R=3 give you and what can still go wrong?</summary>

R + W = 6 > 5, so every read quorum overlaps every write quorum and a read sees the latest acknowledged write when the quorums are live. It tolerates two failed nodes. It still is not guaranteed linearizable with sloppy quorums, concurrent writes resolved by LWW, or clock skew, and a read racing an in-flight write can return either value.

</details>

<details>
<summary>What is causal consistency and why is it considered a sweet spot?</summary>

It guarantees that if operation B depends on A, every client sees A before B, while unrelated operations may appear in any order. It prevents the confusing anomalies (a reply before its question) yet needs no global ordering, so it can stay available during partitions, unlike linearizability. It is implemented with vector clocks or dependency tracking.

</details>

<details>
<summary>Is S3 eventually consistent?</summary>

Not any more. Since December 2020, S3 provides strong read-after-write consistency for PUTs, DELETEs and LIST on all buckets in all regions. Before that, overwrites and deletes were eventually consistent. Cross-region replication remains asynchronous, so a replicated bucket in another region can lag.

</details>

## Related

- [[system-design/replication]] for how data gets copied and where lag comes from
- [[system-design/consensus-raft]] for the protocol that makes linearizable writes possible
- [[backend/distributed-systems-cap]] for the CAP theorem overview
- [[backend/transactions-isolation]] for serializability and isolation levels
- [[system-design/sharding-partitioning]] for splitting data across nodes
- [[system-design/distributed-transactions]] for consistency across multiple services
- [[databases/dynamodb]] and [[databases/cassandra]] for tunable consistency in practice
