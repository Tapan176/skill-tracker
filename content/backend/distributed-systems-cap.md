---
title: "Distributed systems: CAP, consistency, consensus and time"
summary: "The theory behind multi-machine systems: CAP and PACELC, consistency models, Raft consensus and leader election, why clocks and ordering are hard, and why exactly-once delivery is mostly a myth."
parent: system-design
order: 20
level: advanced
tags: [architecture, distributed-systems, consistency, consensus]
updated: 2026-12-08
sources:
  - https://raft.github.io/raft.pdf
  - https://raft.github.io/
  - https://jepsen.io/consistency
  - https://www.allthingsdistributed.com/2008/12/eventually_consistent.html
  - https://research.google/pubs/spanner-truetime-and-the-cap-theorem/
  - https://lamport.azurewebsites.net/pubs/time-clocks.pdf
---

## TL;DR

A **distributed system** is several computers cooperating over an unreliable network. The network can partition, so the **CAP theorem** says that during a partition you must choose between consistency and availability; **PACELC** adds that even without a partition you trade latency for consistency. Systems pick a **consistency model** (strong, eventual, read-your-writes...), use **consensus** (Raft, Paxos) to agree on a leader and a log, and cannot rely on synchronized clocks. True **exactly-once delivery** is impossible in general; build **at-least-once plus idempotence** instead.

## Core idea

### Why distribution is hard

On one machine, a function call either returns or crashes. Across a network, a request can be lost, delayed, duplicated or answered after you gave up, and you cannot tell "the server is dead" from "the server is slow" from "the reply was lost". Machines fail independently (**partial failure**), and there is no shared clock or shared memory. The Fallacies of Distributed Computing sum it up: the network is not reliable, latency is not zero, bandwidth is not infinite, topology changes, there are many administrators.

We distribute data for **availability** (survive machine loss), **scale** (more than one machine can hold or serve) and **latency** (data near users). The price is the topics of this note. See [[system-design]] for replication and sharding basics.

### CAP theorem

Stated by Eric Brewer and proved by Gilbert and Lynch. Three properties:

- **Consistency (C)**: here meaning **linearizability**: every read sees the latest completed write, as if there were one copy of the data.
- **Availability (A)**: every request to a non-failing node receives a (non-error) response.
- **Partition tolerance (P)**: the system keeps working despite messages between nodes being dropped or delayed.

Networks do partition, so P is not optional. The real statement: **when a partition happens, you choose between C and A**.

- **CP** system: during a partition, refuse requests on the minority side (return errors or block) to keep data consistent. Examples: etcd, ZooKeeper, Consul, HBase, Spanner (in practice), and a PostgreSQL primary with synchronous replication.
- **AP** system: keep answering on both sides, accept that replicas may diverge, then reconcile later. Examples: Cassandra and DynamoDB (default settings), Riak, DNS.

```mermaid
flowchart TD
  P{"Network partition?"} -->|no| N["Normal operation: trade latency vs consistency, PACELC"]
  P -->|yes| Q{"Choose"}
  Q -->|"Consistency"| CP["CP: minority side rejects requests"]
  Q -->|"Availability"| AP["AP: both sides answer, may diverge"]
```

Caveats: CAP is often misread. It says nothing about normal operation, it uses a very strict definition of C and A, and "pick two of three" is misleading since you cannot "pick" no partitions. Many systems are tunable per request (Cassandra's consistency levels).

### PACELC

Daniel Abadi's refinement: if there is a **P**artition, choose **A** or **C**; **E**lse (normal operation), choose **L**atency or **C**onsistency. Even without failures, making a write visible to all replicas takes network round trips, so stronger consistency costs latency.

| System | During partition | Else |
| --- | --- | --- |
| Cassandra, DynamoDB (default) | PA | EL |
| MongoDB (default settings) | PA | EC |
| Spanner, CockroachDB | PC | EC |
| PNUTS (Yahoo) | PC | EL |

(Classifications depend on configuration; treat them as tendencies.)

### Consistency models

A **consistency model** is a contract about what reads can return when data is replicated. From strongest to weakest:

- **Linearizability** (strong consistency): operations appear to occur instantly at some point between request and response, in a single real-time order. Easy to reason about, costs latency and availability. Needed for locks, leader election, unique usernames, balances.
- **Sequential consistency**: all processes see operations in the same order, but that order need not match real time.
- **Causal consistency**: operations that are causally related (a reply to a post) are seen in order by everyone; unrelated ones may differ. Available even under partitions, so it is the strongest model an AP system can offer.
- **Session guarantees** (client-centric, useful in practice):
  - **Read-your-writes**: after you write, your own later reads see it. (You update your profile and refresh, you must see the change.)
  - **Monotonic reads**: you never see data go backward in time (a newer value, then an older one).
  - **Monotonic writes / writes-follow-reads**: your writes apply in order.
- **Eventual consistency**: if writes stop, all replicas eventually converge to the same value. No promise about *when*, or what a read returns meanwhile. Fast and highly available.

A typical trap: a primary-replica database with asynchronous replication. A user writes to the primary, and the next read goes to a lagging replica, so they do not see their own change. Fixes: route a user's reads to the primary for a short time after writing, use a session token with a log position (LSN), or read from replicas only where staleness is harmless.

**Quorums**: with N replicas, write to W and read from R. If **R + W > N** the read set overlaps the latest write set, so reads see the latest write (assuming no concurrent writes or failures). With N = 3, W = 2, R = 2 is the common choice; W = 1, R = 1 is fast but eventually consistent. Quorums alone do not give linearizability in all cases.

**Conflict resolution** for AP systems: last-write-wins (simple, loses data, depends on clocks), version vectors to detect concurrent writes, application-level merging, or **CRDTs** (conflict-free replicated data types such as counters and sets that merge deterministically).

### Consensus and Raft

**Consensus** is getting multiple nodes to agree on a value (or an ordered log of values) even when some nodes crash. It underlies leader election, distributed locks, configuration stores and replicated state machines. The famous FLP result shows that in a purely asynchronous network consensus cannot be guaranteed to terminate if even one node may crash; real algorithms use timeouts to make progress in practice.

**Raft** (2014) is the consensus algorithm designed to be understandable; it is used by etcd, Consul, CockroachDB, TiKV, RabbitMQ quorum queues and many more. **Paxos** is the older equivalent. Raft's intuition:

1. A cluster has an odd number of nodes (3 or 5). Each node is a **follower**, **candidate** or **leader**. Time is divided into numbered **terms**.
2. Followers expect periodic **heartbeats** from the leader. If a follower hears nothing for a randomized **election timeout** (for example 150 to 300 ms), it becomes a candidate, increments the term and asks others for votes.
3. A node votes once per term, and a candidate that gets votes from a **majority** (quorum) becomes leader. Randomized timeouts make split votes rare.
4. All writes go through the leader, which appends them to its **log** and replicates to followers. An entry is **committed** once stored on a majority; then it is applied to the state machine and acknowledged.
5. If the leader dies, a new election happens. A candidate with an out-of-date log cannot win, so committed entries are never lost.

A cluster of 2f+1 nodes tolerates f failures: 3 nodes tolerate 1, 5 tolerate 2. A majority must be reachable; a minority partition cannot elect a leader or commit, which is exactly the CP choice.

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: "election timeout"
  Candidate --> Leader: "majority of votes"
  Candidate --> Follower: "sees higher term or leader"
  Candidate --> Candidate: "split vote, new term"
  Leader --> Follower: "sees higher term"
```

### Leader election in practice

Many systems need exactly one active instance (a scheduler, a primary database, a Kafka partition leader). Use a consensus-backed store rather than inventing it: acquire a **lease** (a lock with an expiry) in etcd, ZooKeeper or Consul, renewed by heartbeats. Danger: a paused process (a long GC pause) may still believe it is leader after its lease expired. Use **fencing tokens**: a number that increases with each new leadership; the storage layer rejects writes bearing an older token.

### Clocks and ordering

Computers have no perfect shared clock. **Clock skew** (two machines disagree) and **drift** (clocks run at slightly different speeds) exist even with NTP, which keeps machines within milliseconds to tens of milliseconds at best; clocks can also jump backwards. Therefore:

- Do not use timestamps from different machines to decide "which write happened last" unless you accept errors. This is why last-write-wins can silently lose updates.
- Use **monotonic clocks** (`time.monotonic()`) for measuring durations on a single machine, and wall clocks only for human display.
- **Logical clocks** capture order without time. A **Lamport clock** is a counter: increment on each event, attach it to messages, and on receipt set your counter to max(own, received) + 1. If A happened-before B then L(A) < L(B) (but not the reverse). **Vector clocks** (one counter per node) additionally detect when two events are **concurrent** (neither caused the other).
- **Hybrid logical clocks** (HLC, used by CockroachDB) combine wall time with a logical counter.
- Google **Spanner** uses **TrueTime**, GPS and atomic clocks that expose an uncertainty interval, and waits out the uncertainty ("commit wait") to get external consistency globally.

### Exactly-once myths

Delivering a message over an unreliable network, you can have:

- **At-most-once**: send and do not retry. Messages may be lost.
- **At-least-once**: retry until acknowledged. Messages may be duplicated.
- **Exactly-once**: each message processed once. Impossible to guarantee at the network level (the Two Generals problem): if the acknowledgement is lost, the sender cannot know whether the receiver processed it.

What systems really offer is **effectively-once** processing: at-least-once delivery plus **idempotent** consumers (dedupe by message id or use idempotency keys, see [[resilience-patterns]]) or transactions that commit the output and the consumer offset atomically (Kafka's "exactly-once semantics" works within Kafka by using idempotent producers and transactions; it does not make an email send or an external HTTP call happen once). Design every consumer to tolerate duplicates ([[message-queues]]).

## Explained simply

Two bank branches share a customer's balance, and the phone line between them goes dead. A customer walks into branch A and asks to withdraw everything. Branch A can either say "sorry, I cannot confirm your balance, come back later" (consistent but unavailable, CP) or pay out, hoping branch B does not also pay (available but risky, AP). That is CAP. PACELC adds that even with the phone working, calling B before each payout makes things slower, so you choose between fast and certain.

Raft is like a class electing a monitor: if the monitor stops speaking for a while, someone raises a hand and asks for votes; whoever gets more than half becomes monitor, and nothing counts as official until more than half of the class wrote it in their notebooks.

Clocks are like watches in different rooms that nobody can set exactly: you cannot say whose "3:00:01" came first, but you can number the letters you pass around so a reply always has a higher number than the letter it answers.

## Example

### Example 1: Quorum arithmetic and a stale read

```python
import random

N, W, R = 3, 2, 2
replicas = [{"v": 0, "ver": 0} for _ in range(N)]     # value and version per replica

def write(value, ver):
    for i in random.sample(range(N), W):              # only W replicas get the write
        replicas[i] = {"v": value, "ver": ver}

def read():
    picked = random.sample(range(N), R)               # ask R replicas
    return max((replicas[i] for i in picked), key=lambda r: r["ver"])["v"]  # newest version wins

write("hello", 1)
print("R + W > N:", R + W > N)
print({read() for _ in range(1000)})                  # every read overlaps the write set

# now weaken: R = 1, W = 1
N, W, R = 3, 1, 1
replicas = [{"v": 0, "ver": 0} for _ in range(N)]
write("hello", 1)
print("R + W > N:", R + W > N)
print({read() for _ in range(1000)})                  # some reads hit a replica that missed the write
```

Expected output:

```text
R + W > N: True
{'hello'}
R + W > N: False
{0, 'hello'}
```

### Example 2: Lamport logical clocks

```python
class Node:
    def __init__(self, name):
        self.name, self.clock = name, 0

    def local_event(self, what):
        self.clock += 1                               # rule 1: tick on every event
        print(f"{self.name} t={self.clock}: {what}")

    def send(self, what):
        self.clock += 1
        print(f"{self.name} t={self.clock}: send {what}")
        return (what, self.clock)                     # attach timestamp to the message

    def receive(self, msg):
        what, ts = msg
        self.clock = max(self.clock, ts) + 1          # rule 2: jump past the sender's clock
        print(f"{self.name} t={self.clock}: receive {what}")

a, b = Node("A"), Node("B")
a.local_event("start")
m = a.send("ping")
b.local_event("unrelated work")                       # concurrent with A's events
b.local_event("more work")
b.receive(m)                                          # B's clock jumps forward
b.send("pong")
```

Expected output:

```text
A t=1: start
A t=2: send ping
B t=1: unrelated work
B t=2: more work
B t=3: receive ping
B t=4: send pong
```

Receive (t=3) is ordered after send (t=2), preserving causality, even though the two machines never shared a clock.

### Example 3: A three-node Raft cluster with etcd

Requires Docker. This starts three etcd members (etcd uses Raft), writes a key, stops the leader and shows a new leader elected.

```bash
# Start 3-member cluster using the official quay.io image (version 3.5 or 3.6 both work)
cat > docker-compose.yml <<'EOF'
services:
  etcd1: &etcd
    image: quay.io/coreos/etcd:v3.5.17
    command: >
      etcd --name etcd1 --listen-client-urls http://0.0.0.0:2379 --advertise-client-urls http://etcd1:2379
      --listen-peer-urls http://0.0.0.0:2380 --initial-advertise-peer-urls http://etcd1:2380
      --initial-cluster etcd1=http://etcd1:2380,etcd2=http://etcd2:2380,etcd3=http://etcd3:2380
  etcd2:
    <<: *etcd
    command: >
      etcd --name etcd2 --listen-client-urls http://0.0.0.0:2379 --advertise-client-urls http://etcd2:2379
      --listen-peer-urls http://0.0.0.0:2380 --initial-advertise-peer-urls http://etcd2:2380
      --initial-cluster etcd1=http://etcd1:2380,etcd2=http://etcd2:2380,etcd3=http://etcd3:2380
  etcd3:
    <<: *etcd
    command: >
      etcd --name etcd3 --listen-client-urls http://0.0.0.0:2379 --advertise-client-urls http://etcd3:2379
      --listen-peer-urls http://0.0.0.0:2380 --initial-advertise-peer-urls http://etcd3:2380
      --initial-cluster etcd1=http://etcd1:2380,etcd2=http://etcd2:2380,etcd3=http://etcd3:2380
EOF
docker compose up -d
EP=http://etcd1:2379,http://etcd2:2379,http://etcd3:2379
docker compose exec etcd1 etcdctl --endpoints=$EP put greeting hello        # write goes through the leader
docker compose exec etcd1 etcdctl --endpoints=$EP endpoint status -w table  # IS LEADER column shows who leads
```

Expected output (ids and ports vary):

```text
OK
+------------------+------------------+---------+---------+-----------+------------+
|     ENDPOINT     |        ID        | VERSION | DB SIZE | IS LEADER | RAFT TERM  |
+------------------+------------------+---------+---------+-----------+------------+
| http://etcd1:2379| 8211f1d0f64f3269 |  3.5.17 |   20 kB |     false |          2 |
| http://etcd2:2379| 91bc3c398fb3c146 |  3.5.17 |   20 kB |      true |          2 |
| http://etcd3:2379| fd422379fda50e48 |  3.5.17 |   20 kB |     false |          2 |
+------------------+------------------+---------+---------+-----------+------------+
```

Now stop the leader (`docker compose stop etcd2`) and rerun the status command with the remaining two endpoints: a different node reports `IS LEADER true` and the RAFT TERM has increased. Writes still work because 2 of 3 is a majority. Stop a second member and writes fail with a timeout: no majority, so consistency wins over availability. Clean up with `docker compose down`.

## Pitfalls

- **Reading CAP as "pick any two".** Partitions are not optional. The choice is between C and A when one occurs, and latency vs consistency otherwise (PACELC).
- **Assuming replicas are instantly in sync.** Async replicas serve stale reads; add read-your-writes handling or read from the primary where it matters.
- **Last-write-wins on wall clock timestamps.** Skew silently drops legitimate writes. Use versions, vector clocks or CRDTs, or a single writer.
- **Even-sized clusters and tiny clusters.** Four nodes tolerate no more failures than three. Use 3 or 5, spread across failure domains (zones).
- **Leader without fencing.** A paused old leader can corrupt data after a new one is elected. Use leases with fencing tokens.
- **Believing in exactly-once delivery.** Vendors' "exactly-once" is scoped to their system. Make consumers idempotent and store dedupe keys transactionally.
- **Building your own consensus.** It is notoriously hard to get right. Use etcd, ZooKeeper, Consul or your database's built-in replication, and test with failure injection (Jepsen-style).

> **Note:** "Eventual consistency" is not "inconsistent forever". For many features (likes, view counts, feeds) it is the right trade; for money and uniqueness constraints, use strong consistency within a single partition or a database that offers transactions ([[transactions-isolation]]).

## Revision questions

<details>
<summary>State the CAP theorem correctly and say why "pick two" is misleading.</summary>

In the presence of a network partition, a system must choose between consistency (linearizable reads) and availability (every live node answers). Since partitions cannot be ruled out, you do not choose "CA"; you choose behavior when a partition happens. When there is no partition you can have both.

</details>

<details>
<summary>What does PACELC add to CAP?</summary>

Even when there is no partition (Else), a replicated system trades Latency against Consistency, because waiting for replicas to confirm a write takes time. So systems are described like PA/EL (Cassandra defaults) or PC/EC (Spanner).

</details>

<details>
<summary>Explain read-your-writes and one way to implement it with read replicas.</summary>

After a user writes, their later reads must reflect that write. Implement by routing that user's reads to the primary for a short window after a write, or by passing a log position or version token with the session and only reading from replicas that have caught up to it.

</details>

<details>
<summary>How does Raft elect a leader and why does it need a majority?</summary>

A follower that misses heartbeats for a randomized timeout becomes a candidate, increments the term and requests votes; each node votes once per term. A candidate with a majority wins. Requiring a majority means two leaders cannot exist in one term, and any majority overlaps any earlier majority, so committed log entries survive leader changes.

</details>

<details>
<summary>Why shouldn't you order events across machines by wall-clock timestamps?</summary>

Clocks skew and drift, and can jump backwards, even with NTP. Two events milliseconds apart may get timestamps in the wrong order. Use logical clocks (Lamport, vector), hybrid logical clocks, a single sequencer, or hardware-assisted time with uncertainty bounds like TrueTime.

</details>

<details>
<summary>Is exactly-once delivery possible? What do you do instead?</summary>

Not in general over an unreliable network, because a lost acknowledgement makes it impossible to know whether the receiver acted (Two Generals problem). Use at-least-once delivery with idempotent processing or deduplication, or atomic transactions covering both the output and the consumer's progress, to get effectively-once results.

</details>

## Related

- [[system-design]] for replication, sharding and estimation
- [[resilience-patterns]] for retries, idempotency keys and circuit breakers
- [[message-queues]] for delivery guarantees in brokers
- [[transactions-isolation]] for single-database consistency
- [[databases-relational]] and [[nosql]] for how real databases choose their trade-offs
- [[ddd-cqrs-event-sourcing]] for eventual consistency between read and write models
- [[caching]] for staleness and invalidation
