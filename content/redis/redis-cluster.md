---
title: "Redis Cluster"
summary: "Horizontal scaling and built-in failover for Redis: 16384 hash slots, hash tags, MOVED and ASK redirections, resharding, multi-key limits, cluster-aware clients, and how it compares with other scaling approaches."
parent: null
order: 70
level: advanced
tags: [redis, cluster, sharding, scaling, high-availability]
updated: 2026-12-08
sources:
  - https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
  - https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/
  - https://redis.io/docs/latest/commands/cluster-shards/
  - https://valkey.io/topics/cluster-tutorial/
  - https://valkey.io/topics/cluster-spec/
---

## TL;DR

**Redis Cluster** splits the keyspace into **16384 hash slots** and spreads them across several primary nodes, each with optional replicas that take over on failure. A key's slot is `CRC16(key) mod 16384`; clients learn the slot map and talk directly to the right node, following `MOVED` and `ASK` redirections when the map changes. You gain capacity beyond one machine and automatic failover, but multi-key operations only work when all keys share a slot (use **hash tags** `{...}`), and there is no strong consistency: writes can be lost during failover (Redis 7.x / Valkey 8 behaviour).

## Core idea

### The problem it solves

A single Redis instance is limited by one machine's RAM and, for command execution, mostly by one core (see [[redis-basics]]). Replication ([[redis-replication-sentinel]]) copies the *same* data to more nodes: it scales reads and gives failover, but not memory or write throughput. To store more data than one machine holds, or to exceed one core's write rate, you must **shard** (partition) the data: each node owns a subset. See [[system-design/sharding-partitioning]] for the general theory.

You have three broad options for sharding Redis:

| Approach | Who decides which node holds a key | Failover | Typical use |
| --- | --- | --- | --- |
| **Client-side sharding** (e.g. consistent hashing in the app) | The client library | None built in (add Sentinel per shard) | Simple setups, legacy |
| **Proxy-based** (Twemproxy, Envoy Redis proxy, Redis Enterprise proxy) | A proxy in front | Depends on the product | Hides topology from clients |
| **Redis Cluster** (built in) | The cluster itself, via hash slots; clients are cluster-aware | Built in | The standard open-source answer |

### Hash slots

Instead of hashing a key straight to a node (which forces mass data movement when nodes change, the weakness of naive `hash(key) mod N`), Redis Cluster hashes a key to one of **16384 slots**, and assigns *slots* to nodes.

```text
slot = CRC16(key) mod 16384
```

`CRC16` is the XMODEM variant of the cyclic redundancy check. Adding a node means moving a few slots (and the keys in them) rather than rehashing everything. This is related to, but simpler than, consistent hashing ([[system-design/consistent-hashing]]): there is a fixed-size indirection layer (slots) between keys and nodes.

Why 16384 and not 65536? The cluster bus gossips each node's slot ownership as a bitmap in every heartbeat packet: 16384 bits is 2 KB, 65536 bits would be 8 KB. The designers also considered that clusters with more than about 1000 primaries are not recommended, so 16384 slots is plenty.

```mermaid
flowchart LR
  K["key: user:42"] --> H["CRC16 mod 16384 = slot 5474"]
  H --> A["Node A<br/>slots 0-5460"]
  H --> B["Node B<br/>slots 5461-10922"]
  H --> C["Node C<br/>slots 10923-16383"]
  B --> BR["Replica of B"]
```

In the diagram `slot 5474` falls in Node B's range, so any client asking about `user:42` must end up at Node B (or its replica for reads).

### Node roles and the cluster bus

- Each **primary** owns a set of slots; each can have zero or more **replicas**.
- Every node opens a second TCP port, the **cluster bus**, at the client port plus 10000 (client port 6379 means bus port 16379). Nodes use it for a **gossip protocol** (exchanging who is up, who owns what), failure detection and failover coordination. Firewalls must allow this port between nodes.
- **Failure detection**: a node flags another as `PFAIL` (possibly failed) when it does not answer within `cluster-node-timeout`. When a majority of primaries agree, it becomes `FAIL`, and a replica of the failed primary is elected (by majority vote of primaries) and promoted.
- Cluster Redis needs at least **3 primaries** to form a majority; the common minimum production layout is 3 primaries plus 3 replicas (6 nodes).
- Cluster mode supports only database 0 in Redis (the `SELECT` command is not usable). Newer Valkey releases (9.x) added support for multiple databases in cluster mode; check your version.

### Multi-key operations and hash tags

Commands touching several keys (`MGET`, `SUNION`, `RENAME`, `MULTI/EXEC` across keys, Lua scripts) only work if **all keys hash to the same slot**; otherwise you get `CROSSSLOT Keys in request don't hash to the same slot`.

A **hash tag** lets you force co-location: if a key contains `{...}` with at least one character inside, only the substring between the first `{` and the first following `}` is hashed.

```text
{user:42}:profile   -> hashes "user:42"
{user:42}:cart      -> hashes "user:42"   (same slot as above)
user:{42}:orders    -> hashes "42"
foo{}{bar}          -> hashes whole key (empty tag is ignored)
```

Trade-off: tags give you multi-key atomicity but concentrate those keys on one node, which can create a **hot slot** or oversized slot if you tag too coarsely (for example `{tenant1}` for a giant tenant). Pick the narrowest tag that satisfies the operations you need.

Other consequences of slot-based sharding:

- Lua scripts and `MULTI/EXEC` must only touch keys in one slot, and all keys must be declared up front in `KEYS`.
- `KEYS`, `SCAN`, `FLUSHALL`, and `DBSIZE` operate on a single node; you must run them on every primary (clients usually offer a helper).
- Pub/Sub classic messages are broadcast to every node over the bus (expensive); **sharded Pub/Sub** (`SSUBSCRIBE`/`SPUBLISH`, Redis 7.0+) confines a channel to its slot's shard. See [[redis-pubsub]].
- Transactions are not distributed. There is no cross-slot atomicity.

### Redirections: MOVED and ASK

Clients can connect to any node. If that node does not own the slot, it replies with a redirection instead of proxying.

**MOVED** means "this slot permanently lives elsewhere": `-MOVED 5474 10.0.0.2:6379`. A smart client updates its slot-to-node map and retries. **ASK** means "this one key is in the middle of migration; try the target for this single request only": `-ASK 5474 10.0.0.4:6379`. The client does *not* update its map; it sends `ASKING` followed by the command to the target node, once.

```mermaid
sequenceDiagram
  participant C as Client
  participant A as Node A (old owner)
  participant B as Node B (new owner)
  C->>A: GET user:42
  A-->>C: ASK 5474 B
  C->>B: ASKING
  C->>B: GET user:42
  B-->>C: value
  Note over C,A: Later, once migration ends
  C->>A: GET user:7
  A-->>C: MOVED 5474 B
  C->>C: update slot map
```

### Resharding (moving slots)

Adding or removing nodes means migrating slots. For one slot from node S (source) to T (target):

1. T: `CLUSTER SETSLOT <slot> IMPORTING <S-id>`
2. S: `CLUSTER SETSLOT <slot> MIGRATING <T-id>`
3. Repeatedly `CLUSTER GETKEYSINSLOT <slot> <count>` on S and `MIGRATE host port "" 0 timeout KEYS k1 k2...` to move keys.
4. `CLUSTER SETSLOT <slot> NODE <T-id>` on both (and others) to finalise.

During migration: for a key still on S, S answers normally; for a key already moved, S replies `ASK`. Tools automate this: `redis-cli --cluster reshard`, `--cluster rebalance`, `--cluster add-node`, `--cluster del-node`. Recent Redis (8.x) and Valkey (9.x) introduced **atomic slot migration** that moves a slot as a unit with less client-visible disruption; as of December 2026 check your version's documentation, since the classic key-by-key `MIGRATE` flow is what older servers use.

Resharding happens online, but it takes bandwidth and CPU, and big keys (see [[redis-memory-eviction]]) block the source node while `MIGRATE` serialises them.

### Availability and consistency

- **Asynchronous replication**: a primary acknowledges a write before its replicas have it. If it dies right then and a replica is promoted, the write is lost. `WAIT numreplicas timeout` reduces but cannot eliminate this window.
- **Partitions**: a primary cut off from the majority stops accepting writes after `cluster-node-timeout` (it knows it will be replaced), but until then it may accept writes that are lost when the partition heals. This is the cluster's inherent trade-off: it favours availability for the majority side and is not CP in the CAP sense (see [[backend/distributed-systems-cap]]).
- **Coverage**: by default `cluster-require-full-coverage yes` means the whole cluster stops serving if *any* slot has no reachable owner. Set it to `no` to keep serving the other slots. `cluster-allow-reads-when-down` permits reads on a degraded cluster.
- **Replica migration**: orphaned primaries can be adopted by spare replicas from well-covered primaries, improving resilience.
- **Reading from replicas**: replicas redirect reads by default; send `READONLY` on the connection to allow reads (possibly stale) from replicas. `READWRITE` reverts.

### Client behaviour

A **cluster-aware client** (redis-py `RedisCluster`, ioredis `Cluster`, Lettuce, Jedis `JedisCluster`, go-redis `ClusterClient`):

1. Connects to seed nodes and fetches the slot map (`CLUSTER SLOTS` or the newer `CLUSTER SHARDS`).
2. Computes `CRC16(key) mod 16384` locally and sends to the owning node.
3. Handles `MOVED` (refresh the map) and `ASK` (one-off redirect), with a bounded retry count.
4. Splits pipelines and multi-key commands per node, or rejects cross-slot ones.
5. Optionally routes reads to replicas.

Non-cluster-aware clients will see raw `MOVED` errors. `redis-cli -c` enables follow-redirect mode for manual use.

## Explained simply

Imagine a library with 16384 numbered shelves. A librarian (the CRC16 formula) turns any book title into a shelf number. Rooms (nodes) each hold a block of shelves, and a map on the wall says which room has which shelves. If you walk into the wrong room, the librarian points you to the right room (`MOVED`) and you update your personal copy of the map. If the library is moving shelf 5474 to another room right now, the librarian says "that specific book may already be in the next room, ask there this once" (`ASK`) without telling you to redraw your map. Each room also has an understudy (replica) who takes over if the librarian disappears. A tag like `{user:42}` is writing the same label on several books so they always land on the same shelf: handy for checking them out together, bad if too many books share one label.

## Example

### 1. Create and inspect a 6-node cluster (local test)

```bash
# Start six instances on ports 7000-7005 with cluster-enabled yes (config omitted).
# Then create the cluster: 3 primaries, 1 replica each.
redis-cli --cluster create \
  127.0.0.1:7000 127.0.0.1:7001 127.0.0.1:7002 \
  127.0.0.1:7003 127.0.0.1:7004 127.0.0.1:7005 \
  --cluster-replicas 1
# >>> Performing hash slots allocation on 6 nodes...
# Master[0] -> Slots 0 - 5460
# Master[1] -> Slots 5461 - 10922
# Master[2] -> Slots 10923 - 16383
# [OK] All 16384 slots covered.

redis-cli -c -p 7000 CLUSTER KEYSLOT user:42
# (integer) 5474            <- slot for this key (illustrative; run it yourself)
redis-cli -c -p 7000 SET user:42 alice
# -> Redirected to slot [5474] located at 127.0.0.1:7001
# OK
redis-cli -p 7000 CLUSTER INFO | head -3
# cluster_state:ok
# cluster_slots_assigned:16384
# cluster_slots_ok:16384
```

### 2. Hash tags make multi-key operations legal

```python
from redis.cluster import RedisCluster, ClusterNode

rc = RedisCluster(startup_nodes=[ClusterNode("127.0.0.1", 7000)])

# Different slots -> CROSSSLOT error
try:
    rc.mget("order:1", "order:2")   # may raise or be split by redis-py (it splits MGET)
except Exception as e:
    print("error:", e)

# Same hash tag -> same slot -> atomic multi-key work is possible
rc.mset({"{order:1}:header": "h", "{order:1}:items": "i"})
pipe = rc.pipeline()                          # cluster pipelines are grouped per node
pipe.hset("{order:1}:header", "state", "paid")
pipe.rpush("{order:1}:items", "sku-9")
pipe.execute()
```

### 3. Scaling out: add a node and rebalance

```bash
redis-cli --cluster add-node 127.0.0.1:7006 127.0.0.1:7000      # joins as empty primary (0 slots)
redis-cli --cluster rebalance 127.0.0.1:7000 --cluster-use-empty-masters
# Moving 1365 slots from ... to the new node. Clients see ASK/MOVED during this.
redis-cli --cluster check 127.0.0.1:7000                          # verifies all slots are covered and consistent
```

## Pitfalls

- **CROSSSLOT errors in production.** Code tested on a single node breaks on cluster when it uses multi-key commands, Lua, or transactions across keys. Design keys with hash tags up front, and run integration tests against a real cluster.
- **Over-broad hash tags** such as `{app}` pile all data onto one node, destroying the scaling benefit and creating a hot shard. Tag per entity (`{user:42}`), not per application.
- **Forgetting the cluster bus port.** Nodes need port+10000 open between each other; a blocked bus produces nodes stuck in `handshake` or constant `PFAIL`.
- **Setting `cluster-node-timeout` too low** (a few hundred ms) causes spurious failovers during GC pauses, fork latency (see [[redis-persistence]]) or network blips; the default is 15000 ms.
- **Assuming no data loss.** Asynchronous replication means acknowledged writes can vanish on failover. Do not use the cluster as a system of record without accepting that, or without `WAIT` and idempotent re-writes.
- **Running `KEYS *` or `FLUSHALL` expecting cluster-wide behaviour.** They are per-node; use a client helper or iterate over primaries with `SCAN`.
- **Big keys and hot keys.** Slot-based sharding balances *slot count*, not memory or load. One giant sorted set or one celebrity key still lands on one node. See [[redis-memory-eviction]].
- **Client libraries without cluster support** or with stale slot maps after resharding produce redirect storms; make sure the client refreshes its map on `MOVED`.

> **Note:** Cluster mode is not required for high availability alone. If your data fits one machine, Sentinel ([[redis-replication-sentinel]]) or a managed primary/replica service is simpler and keeps full multi-key and Lua freedom. Shard only when you must.

## Revision questions

<details>
<summary>How does Redis Cluster decide which node stores a key, and why use 16384 slots instead of hashing straight to nodes?</summary>

The slot is `CRC16(key) mod 16384`; nodes own sets of slots. The indirection means adding or removing a node moves only some slots rather than rehashing every key. 16384 was chosen so the slot bitmap in each gossip heartbeat is only 2 KB, and clusters are not recommended beyond about 1000 primaries anyway.

</details>

<details>
<summary>What is the difference between MOVED and ASK?</summary>

`MOVED` means the slot has permanently moved; the client should update its slot map and retry at the new node. `ASK` means the slot is mid-migration and this key may already be on the target; the client sends `ASKING` then the command to the target for that one request only, without updating its map.

</details>

<details>
<summary>Your service does MGET across keys like order:1 and order:2 and works locally but fails on cluster. Why and how do you fix it?</summary>

The keys hash to different slots, so the cluster returns `CROSSSLOT`. Fix by co-locating keys with a hash tag such as `{order:1}:header`, or by changing the code to issue per-key (or per-node pipelined) commands. Keep tags as narrow as possible to avoid hot shards.

</details>

<details>
<summary>Can Redis Cluster lose acknowledged writes? Describe a scenario.</summary>

Yes. Replication is asynchronous: a primary replies OK to a client, then crashes before streaming the write to its replica. The replica is promoted and the write is gone. A partition can do the same: an isolated primary accepts writes for up to `cluster-node-timeout`, which are discarded when it rejoins as a replica. `WAIT` narrows the window but does not make Redis Cluster strongly consistent.

</details>

<details>
<summary>Walk through what happens during a live slot migration from node S to node T.</summary>

T is set `IMPORTING` and S `MIGRATING` for the slot. Keys are moved in batches with `CLUSTER GETKEYSINSLOT` and `MIGRATE`. While migrating, S serves keys it still has and answers `ASK` for keys already moved; clients send `ASKING` plus the command to T. At the end `CLUSTER SETSLOT <slot> NODE <T>` finalises ownership and clients start receiving `MOVED`. Newer versions offer atomic slot migration that streamlines this.

</details>

<details>
<summary>When would you choose Sentinel over Cluster?</summary>

When the dataset fits in one node's memory and you need only failover and read scaling. Sentinel keeps unrestricted multi-key commands, Lua, transactions and multiple databases, and has fewer moving parts. Choose Cluster when you need more memory or write throughput than one primary offers.

</details>

## Related

- [[redis-replication-sentinel]] for the single-shard HA model that cluster builds on
- [[redis-memory-eviction]] for big keys and hot keys that cluster does not balance away
- [[redis-pubsub]] for sharded Pub/Sub in cluster mode
- [[redis-transactions-lua]] for why scripts and transactions are slot-bound
- [[system-design/sharding-partitioning]] for general partitioning strategies
- [[system-design/consistent-hashing]] for the alternative to fixed slots
- [[backend/database-scaling]] for where Redis fits in the wider scaling picture
- [[redis-in-production]] for managed cluster offerings and operations
