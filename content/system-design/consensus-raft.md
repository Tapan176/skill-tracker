---
title: "Consensus with Raft and leader election"
summary: "How a cluster of unreliable machines agrees on one value or log: Raft leader election, log replication and safety, Paxos and ZAB in brief, etcd and ZooKeeper in practice, split brain and fencing tokens."
parent: replication
order: 20
level: advanced
tags: [distributed-systems, consensus, raft, leader-election]
updated: 2026-12-09
sources:
  - https://raft.github.io/raft.pdf
  - https://raft.github.io/
  - https://etcd.io/docs/latest/learning/design-learner/
  - https://zookeeper.apache.org/doc/current/zookeeperInternals.html
  - https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
  - https://lamport.azurewebsites.net/pubs/paxos-simple.pdf
---

## TL;DR

**Consensus** is the problem of getting several nodes to agree on a value (or an ordered log of values) even when nodes crash and messages are delayed. **Raft** solves it with one elected **leader** per **term**: the leader appends entries to its log, replicates them to followers, and commits an entry once a **majority** has it. It underlies etcd, Consul and many databases, and is how clusters get safe leader election, locks and linearizable metadata.

## Explained simply

### The problem, before any jargon

Keeping important data on one server is risky: when it dies, everything stops. So you run several copies, usually three or five servers. Now a new problem appears. Exactly one of them should accept writes and decide their order, otherwise two clients can write conflicting values to two different servers. But when the server in charge goes silent, the others cannot tell whether it crashed or the network is just slow. If two servers each decide "I am in charge now", both accept writes and the data splits into two versions that cannot be merged. This is called **split brain**.

**Consensus** is the problem of getting a group of servers to agree on one value, or on one ordered list of changes, even while some of them crash and messages arrive late or not at all. **Raft** is the most widely used way to solve it. Kubernetes stores its whole cluster state in etcd, which runs Raft, and so do Consul, CockroachDB and Kafka's KRaft controllers.

### The picture to keep in your head

Imagine five friends planning by text message, where anyone can lose signal at any moment.

- One friend is the **leader**: the only person allowed to propose plans. The others are **followers**. A friend who is trying to become leader is a **candidate**.
- The group writes decisions in a numbered notebook, one line per decision. That notebook is the **log**; each line is an **entry** at an **index** (1, 2, 3...).
- A decision becomes final once more than half of the group has written it down: 3 of 5, or 2 of 3. "More than half" is a **majority**, or **quorum**. Any two majorities always share at least one person, so no two conflicting decisions can both become final. A final entry is **committed**.
- The leader regularly texts "still here" to everyone. That is a **heartbeat**.
- Each friend has a personal kitchen timer set to a slightly random length. If it rings with no heartbeat, that friend assumes the leader is gone and calls a new vote. That timer is the **election timeout**.
- Every vote round gets a new number, the **term**. Term 4 comes after term 3, and each term has at most one leader. Anyone who sees a message with an older term ignores it; anyone who sees a newer term immediately steps back to follower.
- People only vote for a candidate whose notebook is at least as up to date as their own. This **election restriction** is what stops a forgetful candidate from winning and erasing a final decision.

### Step by step: a leader dies and the cluster recovers

Three servers A, B and C. Majority is 2.

1. **Term 3, leader A.** A client sends `SET x=5`. A writes it at index 7 (term 3), sends it to B and C. B confirms. A plus B is 2 of 3, so index 7 is committed. A replies "success" to the client.
2. Another client sends `SET x=9`. A writes it at index 8 (term 3) and then crashes before sending it to anyone. The client never gets a success reply.
3. **Timers.** B's random timeout is 180 ms, C's is 260 ms. No heartbeat arrives, so B's timer rings first.
4. **Election.** B moves to term 4, votes for itself, and asks C for a vote. C checks: C has not voted in term 4, and B's notebook ends at index 7, term 3, same as C's. Vote granted. B has 2 of 3 votes and becomes leader of term 4. It immediately sends heartbeats, which resets C's timer so C does not start a competing election.
5. **New write.** A client sends `SET x=7`. B writes it at index 8 (term 4), C stores it, and with 2 of 3 it is committed.
6. **A comes back** still thinking it leads term 3. Its first message carries term 3, B and C reject it as old, and A sees term 4 and steps down to follower.
7. **Repairing A's log.** B sends A the new entry along with "the entry before this is index 7, term 3". A's index 7 matches, but A's index 8 is from term 3 while B's is from term 4. A deletes its own index 8 (`x=9`) and copies B's.

| Index | A (before repair) | B (leader, term 4) | C | Committed? |
| --- | --- | --- | --- | --- |
| 7 | x=5 (term 3) | x=5 (term 3) | x=5 (term 3) | Yes |
| 8 | x=9 (term 3) | x=7 (term 4) | x=7 (term 4) | Yes, x=7 |

Nothing promised was lost: `x=5` was committed and survived. `x=9` was thrown away, but it was never committed and its client was never told "success". That distinction is the whole safety guarantee.

### Why the numbers work out

- A cluster of 2f+1 servers survives f failures: 3 servers survive 1, 5 survive 2, 7 survive 3.
- Even sizes do not help. 4 servers still survive only 1 failure, and a network split of 2 against 2 leaves neither side with a majority, so nothing can be written.
- Each server must save an entry to disk before confirming it. So every write costs at least one network round trip to a majority plus one disk flush. Spreading one Raft group across continents makes every write slow.
- A minority cut off by the network cannot commit anything. Raft prefers refusing writes over accepting conflicting ones (in CAP terms, consistency over availability).

### Using it safely from your application

You almost never implement Raft yourself; you use etcd, ZooKeeper or Consul to elect a leader or hold a lock. One trap remains. A process holding a lock can freeze, for example during a long garbage collection pause. Its lock expires, another process takes it, and the frozen one wakes up still believing it holds the lock. The defence is a **fencing token**: a number that grows with every lock grant (say 33, then 34). The storage remembers the highest token it has seen and rejects writes with a smaller one, so the late writer with 33 is turned away.

### How you will use this

- Choosing a cluster size for etcd, Consul, ZooKeeper or a Raft-based database: 3 or 5, never an even number.
- Seeing "leader changed" or slow writes in etcd logs: check disk flush latency and network delay; timeouts may be too tight.
- Implementing leader election or locks: use a coordination service plus fencing tokens on every write.
- Interviews: explain terms, the majority rule, the election restriction and why a committed entry survives any leader change.
- Comparing systems: Paxos and ZooKeeper's ZAB solve the same problem; Raft is the one designed to be easy to understand.

## Core idea

### Why consensus is needed

Single-leader replication (see [[system-design/replication]]) works until the leader dies. Who becomes the new leader? If two nodes both believe they are leader (**split brain**), they accept conflicting writes and data is corrupted. Consensus gives a safe answer: at most one leader per term, and committed data is never lost or reordered.

Consensus underlies:

- **Leader election** and failover for databases and services.
- **Replicated state machines**: every node applies the same commands in the same order and so reaches the same state (a key-value store, a lock service, a metadata store).
- **Atomic broadcast** and distributed configuration (Kubernetes keeps all cluster state in etcd).
- **Distributed locks and leases** (with caveats below).

Vocabulary:

- **Quorum / majority**: more than half of the nodes (3 of 5). Any two majorities overlap in at least one node, which is the trick that makes everything safe.
- **Crash-recovery fault model**: nodes may crash and restart with their disk intact; messages may be lost, delayed or reordered. Raft does not handle **Byzantine** (malicious or arbitrarily wrong) nodes; protocols like PBFT do.
- **FLP impossibility**: in a fully asynchronous network, no deterministic algorithm can guarantee consensus terminates if even one node may crash. Real protocols stay safe always and make progress only when the network is reasonably timely (use timeouts).
- **Fault tolerance**: a cluster of 2f+1 nodes tolerates f failures. 3 nodes tolerate 1, 5 tolerate 2, 7 tolerate 3. Even sizes add cost without adding tolerance (4 nodes still tolerate 1).

### Raft in three parts

Raft (Ongaro and Ousterhout, 2014) was designed to be understandable. It splits the problem into leader election, log replication and safety.

#### Node roles and terms

Every node is in one of three states:

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: election timeout, no heartbeat
  Candidate --> Leader: wins majority of votes
  Candidate --> Candidate: split vote, timeout, new term
  Candidate --> Follower: sees higher term or a leader
  Leader --> Follower: sees higher term
```

- **Follower**: passive; answers requests from leaders and candidates.
- **Candidate**: a follower trying to become leader.
- **Leader**: handles all client writes and sends **heartbeats** (empty AppendEntries).
- **Term**: a logical clock, a monotonically increasing integer. Each term has at most one leader. Every message carries the sender's term; a node that sees a higher term immediately updates and steps down to follower; messages with a lower term are rejected.

#### Leader election

1. Each follower has a randomized **election timeout** (for example 150 to 300 ms). If it hears no heartbeat before it fires, it assumes the leader is gone.
2. It increments its term, becomes a candidate, votes for itself and sends **RequestVote** to all others.
3. A node grants its vote if it has not already voted in that term **and** the candidate's log is at least as up to date as its own (compare last log term, then last log index). This **election restriction** guarantees that a leader always holds every committed entry.
4. A candidate that gets a majority becomes leader and sends heartbeats immediately to suppress new elections. If votes split (nobody gets a majority), the timeouts expire again; the randomization makes repeated splits unlikely.

```mermaid
sequenceDiagram
  participant A as Node A (leader, term 3)
  participant B as Node B
  participant C as Node C
  A-xB: heartbeat lost (A crashes)
  Note over B: timeout fires first
  B->>C: RequestVote term 4
  C-->>B: vote granted
  Note over B: majority 2 of 3, becomes leader
  B->>C: AppendEntries heartbeat term 4
```

#### Log replication

The log is an ordered list of entries, each holding a command and the term in which it was created, at an index.

1. A client sends a command to the leader.
2. The leader appends it to its own log and sends **AppendEntries** to followers, including the index and term of the entry just before the new ones (**prevLogIndex / prevLogTerm**).
3. A follower accepts only if its log matches at that previous position (the **log matching property**); otherwise it rejects and the leader backs up and retries until the logs agree, overwriting any conflicting follower entries.
4. When a majority has stored the entry, the leader marks it **committed**, applies it to its state machine and replies to the client. The commit index is passed to followers in later AppendEntries, and they apply committed entries.

```mermaid
sequenceDiagram
  participant Cl as Client
  participant L as Leader
  participant F1 as Follower 1
  participant F2 as Follower 2
  Cl->>L: SET x=5
  L->>L: append to log (index 7, term 4)
  L->>F1: AppendEntries(index 7)
  L->>F2: AppendEntries(index 7)
  F1-->>L: ok
  Note over L: majority (L + F1) so commit
  L-->>Cl: success
  F2-->>L: ok (later)
```

Durability detail: a node must write the entry (and its current term and vote) to disk with fsync **before** acknowledging, otherwise a crash can break the majority guarantee. That fsync is why consensus write latency is bounded by disk and network round trip.

#### Safety

Key properties Raft guarantees:

- **Election safety**: at most one leader per term.
- **Leader append-only**: a leader never overwrites its log.
- **Log matching**: if two logs have an entry with the same index and term, they are identical up to that index.
- **Leader completeness**: a committed entry appears in the log of every future leader. This is enforced by the election restriction plus the rule that a leader only commits entries from its **own term** by counting replicas (earlier-term entries become committed indirectly), which closes a subtle bug from the paper's Figure 8.
- **State machine safety**: no two nodes apply different commands at the same index.

#### Membership changes, snapshots and reads

- **Membership change**: adding or removing nodes must not create two disjoint majorities. Raft uses **joint consensus** or, in the simpler variant used by etcd, changes one node at a time. etcd also has non-voting **learner** nodes that catch up before they get a vote.
- **Log compaction (snapshots)**: the log cannot grow forever, so nodes periodically snapshot the state machine and discard the log prefix; slow followers receive the snapshot (InstallSnapshot).
- **Linearizable reads**: a leader that answers reads from local state might be a deposed leader. Options: send reads through the log (slow), use **ReadIndex** (confirm leadership with a heartbeat round, then read), or use **leader leases** (assume leadership for a clock-bounded time; relies on bounded clock drift). etcd defaults to linearizable reads via ReadIndex and offers serializable (possibly stale, local) reads as an option.

### Paxos, Multi-Paxos, ZAB and others

| Protocol | Idea | Where used | Notes |
| --- | --- | --- | --- |
| **Paxos** (Lamport) | Proposers, acceptors, learners agree on a single value via prepare/accept phases with numbered proposals | Google Chubby, Spanner (Multi-Paxos), Cassandra lightweight transactions | Correct but notoriously hard to implement fully |
| **Multi-Paxos** | Elect a stable leader and skip the prepare phase to agree on a sequence of values | Spanner, many internal systems | Equivalent in spirit to Raft; the log details are left to implementers |
| **Raft** | Strong leader, explicit log and terms | etcd, Consul, CockroachDB, TiKV, Kafka KRaft, RabbitMQ quorum queues | Designed for teachability |
| **ZAB** | ZooKeeper Atomic Broadcast: leader orders updates, epochs, primary-backup | ZooKeeper | Same family; sequentially consistent reads by default |
| **Viewstamped Replication** | Views with a primary, predates Raft | Research, some systems | Raft is very close to it |
| **PBFT / Tendermint** | Tolerate Byzantine faults, need 3f+1 nodes | Blockchains, high-assurance systems | Costlier; not needed inside one trusted datacenter |

Note that Kafka 4.x uses KRaft (a Raft variant) for its controller metadata, replacing ZooKeeper entirely.

### Coordination services in practice

- **etcd** (Raft): the key-value store behind Kubernetes. Offers watches, leases (TTL keys) and transactions. Cluster size typically 3 or 5; the data set is meant to be small (a few GB), not a general database.
- **ZooKeeper** (ZAB): znodes (a tree of small data nodes), ephemeral nodes that vanish when a session dies (used for leader election and group membership), and watches.
- **Consul** (Raft plus gossip): service discovery, health checks, KV store with sessions and locks (see [[system-design/api-gateway-service-discovery]]).

Typical recipes: leader election by creating an ephemeral sequential znode or an etcd key with a lease (lowest sequence wins); distributed lock by the same mechanism; configuration store with watches. You almost never write your own consensus: you use one of these or a database built on it.

### Split brain and fencing tokens

Even with a correct consensus service, an application that uses a lock can misbehave. Scenario: client 1 acquires a lock with a lease, then pauses (a long GC pause or network stall). The lease expires; client 2 gets the lock and writes. Client 1 wakes up, still believes it holds the lock, and writes stale data. This is **split brain** at the application level.

The fix is a **fencing token**: a monotonically increasing number issued with each lock grant (etcd's revision, ZooKeeper's zxid or the sequential node number). The resource (database, storage) remembers the highest token seen and rejects any write with a lower token.

```mermaid
sequenceDiagram
  participant C1 as Client 1
  participant C2 as Client 2
  participant Lock as Lock service
  participant S as Storage
  C1->>Lock: acquire
  Lock-->>C1: granted, token 33
  Note over C1: long GC pause, lease expires
  C2->>Lock: acquire
  Lock-->>C2: granted, token 34
  C2->>S: write with token 34
  S-->>C2: ok (max seen = 34)
  C1->>S: write with token 33
  S-->>C1: rejected (33 < 34)
```

Other split-brain defences: **STONITH** ("shoot the other node in the head", force power off or isolate the old primary), quorum-based decisions so a minority partition stops, and **epoch / term numbers** on every write.

## Example

### 1. Working with etcd (3-node cluster)

```bash
# Write and read; reads are linearizable by default
etcdctl --endpoints=$ETCD_ENDPOINTS put /config/feature-x on
# OK
etcdctl --endpoints=$ETCD_ENDPOINTS get /config/feature-x
# /config/feature-x
# on

# Cluster health and who is leader
etcdctl --endpoints=$ETCD_ENDPOINTS endpoint status -w table
# ENDPOINT | ID | VERSION | DB SIZE | IS LEADER | RAFT TERM | RAFT INDEX ...
# node1    | .. | 3.6.x   | 20 kB   | true      | 4         | 1203
```

Kill the leader process and rerun `endpoint status`: another node becomes leader and the term increases, usually in well under a second.

### 2. Leader election with a lease (Python-style pseudocode)

```python
lease = etcd.lease(ttl=10)                 # key disappears if we stop renewing
ok = etcd.transaction(
    compare=[etcd.key("/leader").version == 0],   # only if nobody holds it
    success=[etcd.put("/leader", MY_ID, lease=lease)],
)
if ok:
    token = etcd.get("/leader").mod_revision      # monotonic: use as fencing token
    while True:
        lease.refresh()                           # heartbeat
        do_leader_work(token)                     # every write to storage includes token
else:
    etcd.watch("/leader")                         # wait for it to vanish, then retry
```

### 3. Cluster sizing worked example

```text
Nodes  Majority  Failures tolerated
  3       2            1
  5       3            2
  7       4            3
  4       3            1     (no better than 3 nodes, more cost)
Write latency ~ 1 network RTT to the nearest majority + 1 fsync.
Illustrative: 3 nodes in one region ~ a few ms; spread over 3 regions ~ tens to 100+ ms.
```

## Pitfalls

- **Running an even number of nodes.** 4 nodes tolerate one failure, same as 3, and a 2-2 partition leaves no majority. Use 3 or 5.
- **Spreading a Raft group across far-apart regions.** Every write waits for a majority round trip; cross-continent clusters get slow writes and frequent elections. Use region-local groups and replicate asynchronously between them.
- **Ignoring clocks and pauses with leases.** A lease-holder cannot trust "I still hold the lock" after a GC pause or VM freeze; fence on the resource side.
- **Election timeouts too tight.** Slow disks or noisy networks trigger spurious elections and write stalls; tune election timeout to several times the heartbeat and measure fsync latency.
- **Using etcd or ZooKeeper as a general database.** They are small, strongly consistent coordination stores; large values or high write rates degrade the whole cluster.
- **Slow disk on one node.** Because every commit requires fsync on a majority, a slow disk on the leader or on enough followers hurts latency for all.
- **Believing consensus gives exactly-once or global transactions.** It orders commands within one group; cross-group atomicity still needs [[system-design/distributed-transactions]].
- **Rolling your own.** Subtle bugs (Figure 8, membership changes, snapshot handling) are common; use a proven library or service.

> **Note:** Majority quorum means a partitioned minority cannot make progress. That is exactly the "C over A" choice in CAP: Raft-based systems are CP.

## Revision questions

<details>
<summary>Why does Raft require a majority, and how many failures does a 5-node cluster tolerate?</summary>

Any two majorities share at least one node, so a new leader's majority always includes a node that saw every committed entry, and two leaders cannot both commit in the same term. A 5-node cluster needs 3 for a majority, so it tolerates 2 failures; with 3 or more nodes down it stops accepting writes (safe, but unavailable).

</details>

<details>
<summary>Walk through what happens when a Raft leader crashes.</summary>

Followers stop receiving heartbeats; the first whose randomized election timeout fires increments its term, becomes a candidate and sends RequestVote. Voters grant one vote per term and only to candidates whose log is at least as up to date. The candidate that gets a majority becomes leader and sends heartbeats. Randomized timeouts make split votes rare, and committed entries survive because the winner must hold them.

</details>

<details>
<summary>What is the election restriction and why does it matter?</summary>

A node refuses to vote for a candidate whose log is less up to date (lower last term, or same term with a shorter log). Since a committed entry exists on a majority and the winner needs a majority of votes, at least one voter has the entry, so the winner must have it too. This is what guarantees leader completeness.

</details>

<details>
<summary>A distributed lock with a TTL lease is held by a process that pauses for 30 seconds. What can go wrong and how do you prevent it?</summary>

The lease expires, another client acquires the lock, and the paused client resumes and writes while believing it still holds the lock, so both write. Prevent it with fencing tokens: the lock service issues an increasing token per grant and the storage layer rejects writes with a token lower than the highest seen. Leases alone cannot be made safe against arbitrary pauses.

</details>

<details>
<summary>How do Raft and Paxos differ, and which would you use?</summary>

Both give crash-fault-tolerant consensus on a majority. Paxos agrees on a single value and Multi-Paxos extends it to a log with leader optimization, but leaves many details unspecified. Raft specifies leader election, log replication, membership change and snapshots in one design that is easier to implement correctly. In practice you use an existing system (etcd, Consul, ZooKeeper, a database with built-in Raft) rather than either from scratch.

</details>

<details>
<summary>How can a Raft leader serve linearizable reads without writing to the log?</summary>

Use ReadIndex: the leader records its commit index, confirms it is still leader by getting heartbeat acknowledgements from a majority, waits until its state machine has applied up to that index, then answers locally. Alternatively use leader leases, which avoid the round trip but depend on bounded clock drift.

</details>

## Related

- [[system-design/replication]] for leader-follower replication that consensus makes safe
- [[system-design/consistency-models]] for what linearizability promises and costs
- [[system-design/distributed-transactions]] for atomic commit across several consensus groups or services
- [[backend/distributed-systems-cap]] for the CAP framing of CP systems
- [[system-design/unique-id-generation]] for why clocks and leases are tricky
- [[redis/distributed-locks]] for lock patterns and their caveats in Redis
- [[messaging/kafka]] for KRaft in Kafka 4.x
