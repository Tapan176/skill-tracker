---
title: "LSM trees and SSTables"
summary: "The write-optimised alternative to B+ trees: memtable, write-ahead log, SSTables, compaction strategies (leveled, size-tiered, FIFO, universal), bloom filters, and read, write and space amplification trade-offs."
parent: indexing-structures
order: 10
level: advanced
tags: [dbms, lsm-tree, storage-engine, compaction]
updated: 2026-12-09
sources:
  - https://research.google.com/archive/bigtable-osdi06.pdf
  - https://github.com/facebook/rocksdb/wiki/Leveled-Compaction
  - https://github.com/facebook/rocksdb/wiki/Universal-Compaction
  - https://cassandra.apache.org/doc/latest/cassandra/operating/compaction/index.html
  - https://github.com/google/leveldb/blob/main/doc/impl.md
  - https://www.cs.umb.edu/~poneil/lsmtree.pdf
---

## TL;DR

A **log-structured merge tree (LSM tree)** turns random writes into sequential ones: writes go to a write-ahead log and an in-memory sorted **memtable**, which is flushed as immutable sorted files (**SSTables**) and merged in the background by **compaction**. Writes are very fast and disk-friendly; reads must check several files, which is mitigated with bloom filters and indexes. You pay for it in background I/O (write amplification) and some extra space. LSM engines power RocksDB, LevelDB, Cassandra, HBase, ScyllaDB, and many others.

## Explained simply

### The problem, before any jargon

A database must keep its data on disk, sorted by key, so that it can find things quickly. The classic way to do that, the **B+ tree** used by PostgreSQL and MySQL's InnoDB, keeps every key in its exact sorted place and edits that place when a value changes. Each write means finding the right spot on disk and rewriting the page that holds it. That is a **random write**: the disk head (or the SSD controller) jumps around, and every small change rewrites a whole page.

Some workloads write far more than they read: sensor readings, logs, metrics, chat messages, event streams. For them, constantly rewriting pages in place becomes the bottleneck. The **log-structured merge tree (LSM tree)** takes the opposite approach: never edit a file on disk. Collect writes in memory, write them out in big sorted batches as new files, and merge those files later in the background. Writes become fast **sequential** appends. The price is that reads may need to check several files, and the background merging costs extra disk work. RocksDB, LevelDB, Cassandra, HBase and ScyllaDB all work this way.

### The picture to keep in your head

Picture someone keeping records with a whiteboard and a stack of notebooks.

- New entries go on a small **whiteboard** on the desk, kept in sorted order. That is the **memtable**: a sorted structure in memory (often a **skip list**, a sorted linked list with shortcuts).
- At the same moment, each entry is scribbled at the end of a running notepad, in case the lights go out and the whiteboard is wiped. That is the **write-ahead log (WAL)**: an append-only file used to rebuild the memtable after a crash.
- When the whiteboard is full, its contents are copied neatly into a new sorted **notebook**, which is never written in again. That is a **flush**, and the notebook is an **SSTable** (sorted string table): an immutable file of key-value pairs sorted by key. Then the whiteboard is wiped and the old notepad can be thrown away.
- Nobody crosses anything out in an old notebook. To change a value you write the new value later; the newest entry wins. To delete, you write a "deleted" marker, called a **tombstone**.
- On each notebook's cover is a cheat sheet that can say "definitely not in here" (but sometimes wrongly says "maybe"). That is a **bloom filter**: a small bit array that answers "might this key be in this file?" with no false "no" answers. At about 10 bits per key, it wrongly says "maybe" for roughly 1 percent of absent keys.
- A helper regularly merges several notebooks into one bigger sorted notebook, keeping only the newest value per key and dropping deleted entries. That is **compaction**.
- To look something up, you check the whiteboard first, then notebooks from newest to oldest, and stop at the first hit.

### Step by step: eight writes, two flushes, one compaction

The memtable holds 4 entries before it flushes.

1. Write `a=1, b=2, c=3, d=4`. Each goes to the WAL and the memtable. The memtable is now full.
2. **Flush**: write SSTable 1 = `[a=1, b=2, c=3, d=4]`, sorted. Empty the memtable and the WAL.
3. Write `a=10` (an update), delete `b` (a tombstone), `e=5`, `c=30`. Memtable full again.
4. **Flush**: SSTable 2 = `[a=10, b=deleted, c=30, e=5]`.
5. **Read `a`**: the memtable is empty. Check SSTable 2 (newest) first: `a=10`. Done, SSTable 1's old `a=1` is never looked at.
6. **Read `b`**: SSTable 2 has a tombstone, so the answer is "not found", even though SSTable 1 still holds `b=2`.
7. **Read `d`**: SSTable 2's bloom filter says "definitely not here", so that file is skipped without touching disk. SSTable 1 has `d=4`.
8. **Compaction**: merge the two files, newest wins: `a=10, c=30, d=4, e=5`. `b` is dropped completely because its tombstone now covers every older copy.

| Moment | Files on disk | Entries stored | Live keys |
| --- | --- | --- | --- |
| after step 2 | SST1 | 4 | 4 |
| after step 4 | SST1, SST2 | 8 | 4 (a, c, d, e) |
| after step 8 | merged SST | 4 | 4 |

Before compaction, the disk held 8 entries for 4 live keys, and reads could touch two files. After it, one file and no waste. Compaction is what keeps an LSM tree from slowly drowning in old versions.

### The three costs you trade

- **Write amplification**: bytes actually written to disk divided by bytes the application wrote. Every flush and every compaction rewrites data, so one write may be physically written many times. In step 8, entries `a`, `c`, `d` and `e` were written a second time.
- **Read amplification**: how many files or disk reads a single lookup needs. Step 7 would have needed two file checks without the bloom filter.
- **Space amplification**: bytes on disk divided by live data. After step 4 it was 8 entries for 4 live keys, so 2x.

Improving any two of these tends to worsen the third, and the **compaction strategy** picks the balance.

### The main compaction strategies in one sentence each

- **Size-tiered**: wait until several files of similar size exist (say 4), then merge them into one bigger file. Cheap on writes, but reads may check many overlapping files and disk usage can temporarily double. Cassandra's default.
- **Leveled**: arrange files in levels, each about 10 times larger than the one above, with no overlapping key ranges inside a level, so a read checks at most one file per level. Reads and space are efficient, but data is rewritten at every level, so write amplification of 10 to 30 is common. LevelDB's and RocksDB's default.
- **Time-window** and **FIFO**: for time-series data with an expiry, group files by time and simply delete whole old files when they expire.

### When you will meet this

- A database that ingests huge write volumes (Cassandra, ScyllaDB, HBase) or an embedded key-value store (RocksDB inside TiDB, CockroachDB's Pebble).
- Read latency spikes or "write stalls" under heavy load: compaction has fallen behind and files are piling up.
- Deleted data that seems to linger, or slow scans over many deletions: tombstones not yet compacted away.
- SSD wear or disk I/O far higher than your write rate: write amplification from leveled compaction.
- Choosing a storage engine: B+ tree for predictable reads and mature transactions, LSM for write-heavy workloads.

## Core idea

B+ trees update pages **in place**, which means random disk writes and read-modify-write cycles (see [[indexing-structures]]). LSM trees never modify files in place. They **append** and later **merge**. This is the second great family of storage engines, and the contrast between them is a standard senior-level interview question.

### The write path

```mermaid
flowchart LR
  W["Write request"] --> WAL["WAL append<br/>(sequential disk)"]
  W --> MT["Memtable<br/>(sorted, in RAM)"]
  MT -->|full| IMM["Immutable memtable"]
  IMM -->|flush| L0["Level 0 SSTables"]
  L0 -->|compaction| L1["Level 1 SSTables"]
  L1 -->|compaction| L2["Level 2 SSTables"]
```

1. **Write-ahead log (WAL)**: the write is appended to a sequential log file so it survives a crash (see [[recovery-and-wal]]). Cheap because it is append-only; durability depends on the fsync policy (per write, batched group commit, or periodic).
2. **Memtable**: the write is inserted into an in-memory sorted structure, typically a **skip list** (LevelDB, RocksDB default) or a balanced tree. Updates and deletes are just new entries; nothing is overwritten.
3. **Flush**: when the memtable reaches a size limit (tens of MB), it becomes **immutable**, a fresh memtable and WAL take over, and the old memtable is written out as a sorted file, an **SSTable** (sorted string table). The old WAL can then be discarded.
4. **Compaction**: background threads merge SSTables, dropping overwritten values and deleted data.

### What is an SSTable?

An **SSTable** is an immutable file of key-value pairs sorted by key. Typical layout (LevelDB/RocksDB block-based format):

- **Data blocks**: sorted entries, usually 4 to 32 KB per block, optionally compressed (LZ4, Snappy, Zstd).
- **Index block**: for each data block, its last key and file offset: binary-searched to find the one block that may contain a key.
- **Filter block**: a **bloom filter** per file or per block.
- **Footer**: pointers to the index and filter blocks, plus magic number.
- Metadata: min and max key, sequence numbers, entry counts.

Because the file is sorted and immutable, it can be written with one sequential pass, read with at most one block I/O for a point lookup, and merged with other SSTables using a cheap **merge sort**.

### Updates, deletes and tombstones

Nothing changes in place, so:

- An **update** is a newer entry for the same key. The newest version (highest **sequence number** or timestamp) wins on read; older versions are garbage.
- A **delete** writes a **tombstone** marker. The tombstone must live until it has been compacted over all older versions of that key in deeper levels. In Cassandra, tombstones are kept for `gc_grace_seconds` (default 10 days) so that replicas that missed the delete can still learn about it before the marker is purged; an unrepaired node can otherwise resurrect deleted data (**zombie data**).

### The read path

A point read for key K checks, in order of newest to oldest:

1. The active memtable, then immutable memtables.
2. Level 0 SSTables (their key ranges may overlap, so possibly all of them).
3. One SSTable per deeper level in leveled layouts (non-overlapping ranges), found by binary search over file boundaries.

It stops at the first hit. For each SSTable considered, the **bloom filter** is consulted first.

#### Bloom filters

A **bloom filter** is a bit array plus k hash functions that answers "is key possibly in this set?" It can return **false positives** but never **false negatives**. At about 10 bits per key and a good k, the false-positive rate is about 1%, so ~99% of SSTables that do not contain the key are skipped with no disk I/O. Bloom filters help point reads for absent or old keys; they do not help range scans. Prefix bloom filters help prefix scans. See [[system-design/probabilistic-data-structures]] for the maths.

#### Range scans

A range scan must open iterators on the memtable and every overlapping SSTable and **merge** them (a k-way heap merge), skipping shadowed versions and tombstones. More overlapping files means slower scans.

### Compaction strategies

Compaction is the heart of LSM design. It reclaims space, bounds the number of files a read must examine, and purges tombstones. Strategies differ in how they trade write cost against read cost and space.

#### Size-tiered compaction (STCS)

Group SSTables of similar size; when N (for example 4) of a tier exist, merge them into one larger SSTable that joins the next tier. Used by default in Cassandra (`SizeTieredCompactionStrategy`) and HBase-style stores.

- **Write amplification**: low (each byte is rewritten about once per tier, so O(log N) times overall but with a small constant).
- **Read amplification**: higher, since SSTables across tiers can have overlapping key ranges, so a key may be in many files.
- **Space amplification**: high, up to about 2x (or worse), because merging N files temporarily needs space for both inputs and outputs, and obsolete versions linger.
- **Best for**: write-heavy, time-insensitive reads, insert-mostly workloads.

#### Leveled compaction (LCS)

Organise files in levels L0, L1, L2 ... each level about 10x larger than the previous (the **size multiplier**), and within a level (L1 and deeper) files have **non-overlapping key ranges**. When level L exceeds its size target, pick a file and merge it with the overlapping files in level L+1. LevelDB, and RocksDB's default (`kCompactionStyleLevel`), and Cassandra's `LeveledCompactionStrategy`.

- **Read amplification**: low. At most one file per level (plus all of L0) can contain a key.
- **Space amplification**: low (about 1.1x), since 90% of data is in the last level and almost no duplicates.
- **Write amplification**: high. Each byte may be rewritten about once per level, and merging into the next level rewrites about 10 overlapping neighbours, so write amplification of 10 to 30 is common.
- **Best for**: read-heavy or mixed workloads and when disk space is tight.

#### Universal (tiered) compaction in RocksDB

Treats sorted runs ordered by age and merges adjacent runs when size-ratio or space-amplification triggers fire. Similar family to size-tiered, with tunable bounds on space amplification. It suits write-heavy loads on fast SSDs where write amplification of leveled compaction would wear the device or exceed throughput.

#### FIFO compaction

No real merge: when total size exceeds a limit, the oldest SSTable is deleted. Used for cache-like or time-series data with retention windows (RocksDB `kCompactionStyleFIFO`).

#### Time-window compaction (TWCS)

Cassandra's `TimeWindowCompactionStrategy` groups SSTables by write-time window (for example 1 day) and size-tiers inside each window, never mixing windows. When a window expires with TTL data, the whole SSTable files are dropped at once, which is ideal for time series.

#### Hybrids and newer ideas

Lazy leveling (Dostoevsky paper) uses tiering on upper levels and leveling on the last. RocksDB supports `level_compaction_dynamic_level_bytes` so level sizes are computed from the last level, reducing space amplification. **Partitioned or sub-compaction** parallelises one big compaction across threads. Systems like **WiscKey / BlobDB** separate large values from keys (keys in the LSM, values in an append-only value log) to cut write amplification on big values.

### Read, write and space amplification

The key tuning triangle, sometimes called the **RUM conjecture** (Read, Update, Memory overhead: optimising two worsens the third):

- **Write amplification (WA)**: bytes physically written to storage divided by bytes the application wrote. Counts WAL, flushes and every compaction rewrite.
- **Read amplification (RA)**: number of I/Os or files touched per logical read.
- **Space amplification (SA)**: bytes on disk divided by logical live data size.

| Engine | Write amp | Read amp (point) | Space amp | Notes |
| --- | --- | --- | --- | --- |
| B+ tree (in place) | moderate: 1 page write plus WAL per update, often 2 to 10x with page size mismatch | low: tree height | 1.3 to 2x from half-full pages and bloat | Predictable reads; random writes |
| LSM leveled | high: about 10 to 30x | low (bloom filter plus 1 file per level) | about 1.1x | Reads steady, SSD wear |
| LSM size-tiered | low: about 2 to 8x | higher | up to about 2x or more | Great ingest throughput |
| LSM FIFO | about 1x | n/a | bounded by retention | For TTL-only data |

Numbers are order-of-magnitude rules of thumb that vary with workload and settings, not benchmarks.

### LSM vs B+ tree: choosing

| Dimension | B+ tree (InnoDB, PostgreSQL, SQL Server) | LSM tree (RocksDB, Cassandra, HBase) |
| --- | --- | --- |
| Write pattern | Random in-place page writes | Sequential appends plus background merges |
| Write throughput | Good, limited by random I/O and index maintenance | Excellent, especially for bursts |
| Point read | One tree descent, predictable | May check several files, relies on bloom filters and caches |
| Range scan | Excellent (linked leaves) | Good but merges multiple runs |
| Latency predictability | Stable | Spikes during compaction stalls and write stalls |
| Space usage | Fragmentation and bloat | Temporary duplication during compaction |
| Secondary indexes | Cheap to maintain in place | Each is another LSM; read-before-write needed for uniqueness |
| Transactions | Mature (MVCC, locks) | Built on top (RocksDB transactions, Percolator-style) |
| SSD wear | Moderate | Leveled WA can be heavy |
| Typical uses | OLTP relational stores | Write-heavy NoSQL, logs, metrics, embedded state, message stores |

LSM engines are also embedded inside relational systems: MyRocks (MySQL with RocksDB), TiDB (TiKV uses RocksDB), CockroachDB (Pebble, a Go port inspired by RocksDB), and YugabyteDB (DocDB on RocksDB). See [[distributed-databases]] and [[databases/cassandra]].

### Operational concerns

- **Write stalls**: if flushes or compactions fall behind, L0 piles up. RocksDB slows and eventually stops writes (`level0_slowdown_writes_trigger`, `level0_stop_writes_trigger`) to protect read latency. Provision compaction I/O and threads.
- **Compaction debt and cold start**: after bulk loads, a backlog of compactions competes with foreground traffic. Throttle with rate limiters.
- **Block cache and OS page cache**: hot blocks are cached; filter and index blocks should be pinned in memory for latency.
- **Snapshots and iterators** pin SSTables and prevent deletion, so long-lived iterators can inflate space.
- **Crash recovery**: replay the WAL to rebuild the memtable. A **MANIFEST** file records the set of live SSTables per level and is itself a log of version edits.

## Example

### 1. Tiny LSM in Python (memtable, SSTable flush, merge read)

```python
import bisect, json, os

class TinyLSM:
    TOMBSTONE = "__deleted__"

    def __init__(self, dirpath, memtable_limit=4):
        self.dir, self.limit = dirpath, memtable_limit
        os.makedirs(dirpath, exist_ok=True)
        self.mem = {}                       # stand-in for a skip list
        self.sstables = []                  # newest last; each is a sorted list of (k, v)
        self.wal = open(os.path.join(dirpath, "wal.log"), "a")

    def put(self, k, v):
        self.wal.write(json.dumps([k, v]) + "\n"); self.wal.flush()   # durability first
        self.mem[k] = v
        if len(self.mem) >= self.limit:
            self._flush()

    def delete(self, k):
        self.put(k, self.TOMBSTONE)

    def _flush(self):
        run = sorted(self.mem.items())      # sorted run == SSTable
        self.sstables.append(run)
        self.mem = {}
        self.wal.truncate(0)                # safe: data now in an SSTable

    def get(self, k):
        if k in self.mem:
            v = self.mem[k]
        else:
            v = None
            for run in reversed(self.sstables):          # newest first
                i = bisect.bisect_left(run, (k,))        # binary search inside run
                if i < len(run) and run[i][0] == k:
                    v = run[i][1]; break
        return None if v == self.TOMBSTONE else v

    def compact(self):
        if self.mem:
            self._flush()                   # include the memtable, or its updates and deletes would be missed
        merged = {}
        for run in self.sstables:           # oldest to newest so newest wins
            merged.update(run)
        live = sorted((k, v) for k, v in merged.items() if v != self.TOMBSTONE)
        self.sstables = [live]              # tombstones purged (single level, so safe)

db = TinyLSM("/tmp/tinylsm")
for k, v in [("a", 1), ("b", 2), ("c", 3), ("d", 4), ("a", 10)]:
    db.put(k, v)
db.delete("b")
print(db.get("a"), db.get("b"), db.get("c"))   # 10 None 3
db.compact()
print(db.sstables)                              # one sorted run, no tombstones
```

Complexity: `put` is O(log M) in the memtable plus amortised flush cost; `get` is O(R log S) for R runs of size S; compaction is O(total size) using a k-way merge in real systems.

### 2. Choosing compaction in Cassandra (CQL)

```sql
-- Write-heavy time series with TTL: time-window compaction
CREATE TABLE sensor.readings (
  sensor_id uuid, ts timestamp, value double,
  PRIMARY KEY (sensor_id, ts)
) WITH default_time_to_live = 604800
  AND compaction = {
    'class': 'TimeWindowCompactionStrategy',
    'compaction_window_unit': 'DAYS',
    'compaction_window_size': 1
  };

-- Read-heavy lookup table: leveled compaction
ALTER TABLE shop.users WITH compaction = {
  'class': 'LeveledCompactionStrategy',
  'sstable_size_in_mb': 160
};
```

### 3. Worked write-amplification estimate

Leveled compaction with a size multiplier of 10 and 4 levels below L0 (L1 to L4). A byte is flushed once, then each time it moves down a level it is merged with roughly 10 bytes of the next level, so rewriting costs about 10 per level. Rough WA is `1 (WAL) + 1 (flush) + 4 levels x ~10 = ~42` in the pessimistic case; practical systems report about 10 to 30 because not every level is full and merges are not always worst-case. For size-tiered with 4 tiers and a fan-in of 4, each byte is rewritten about once per tier: roughly `1 + 1 + 4 = 6`. These figures are illustrative, not measurements.

## Pitfalls

- **Assuming reads are always cheap**: a miss on many SSTables without bloom filters costs one I/O each. Size bloom filters (about 10 bits/key) and cache index and filter blocks.
- **Ignoring tombstone buildup**: heavy deletes or TTL-expiry plus reads scan over tombstones. In Cassandra, queries exceeding `tombstone_failure_threshold` (default 100000) fail. Use TWCS for TTL data and avoid queue-like delete patterns.
- **Wrong compaction for the workload**: leveled on write-heavy ingest causes stalls; size-tiered on a nearly-full disk can run out of space during a big merge (it can need up to 2x free space).
- **Underestimating write amplification on SSDs**: leveled WA multiplies drive wear. Measure `bytes written / bytes ingested`.
- **Unbounded L0 files**: slow reads and eventual write stalls. Watch pending compaction bytes.
- **Treating WAL fsync lightly**: with periodic sync you can lose the last second of acknowledged writes. Match fsync policy to durability needs (Cassandra `commitlog_sync`, RocksDB `WriteOptions::sync`).
- **Large values in the tree**: rewriting big values on every compaction multiplies WA; use key-value separation (BlobDB, WiscKey style) for values over about a few KB.
- **Forgetting repair with tombstones**: skipping Cassandra repair within `gc_grace_seconds` can resurrect deleted data.

> **Note:** Neither design wins universally. B+ trees give predictable reads and mature transactional behaviour; LSM trees give high write throughput and compression-friendly immutable files at the cost of background work. Many systems expose both (MySQL has InnoDB and MyRocks).

## Revision questions

<details>
<summary>Walk me through what happens when you write a key to an LSM tree and then read it back.</summary>

The write is appended to the WAL for durability and inserted into the in-memory memtable (a skip list). When the memtable fills it is frozen, flushed to an immutable sorted SSTable in L0, and the WAL segment is dropped. A read checks the memtable, immutable memtables, then SSTables from newest to oldest, using bloom filters to skip files that cannot contain the key, and returns the first (newest) version found, or nothing if it is a tombstone.

</details>

<details>
<summary>Why is a delete in an LSM tree not an in-place removal, and what problems do tombstones cause?</summary>

SSTables are immutable, so a delete adds a tombstone entry that shadows older versions. The tombstone must survive until compaction has merged it with all older versions beneath it, otherwise deleted data reappears. Tombstones cost space and slow reads and scans, and in distributed stores like Cassandra they must outlive the repair window (`gc_grace_seconds`) to avoid zombie data.

</details>

<details>
<summary>Compare leveled and size-tiered compaction in terms of read, write and space amplification.</summary>

Leveled keeps non-overlapping files per level: low read amplification and low space amplification (about 1.1x) but high write amplification (roughly 10 to 30x). Size-tiered merges similar-sized files: low write amplification and great ingest speed, but higher read amplification because ranges overlap and higher space amplification (up to about 2x) with large temporary space needs during merges. Choose leveled for read-heavy or space-constrained loads, tiered for write-heavy ones.

</details>

<details>
<summary>How do bloom filters help in an LSM tree, and what are their limits?</summary>

For each SSTable a bloom filter answers "definitely not here" or "maybe here", with no false negatives. With around 10 bits per key the false-positive rate is about 1%, so point lookups for absent or old keys skip nearly all irrelevant files. They do not help range scans, and they cost memory proportional to key count.

</details>

<details>
<summary>When would you pick an LSM-based store over a B+ tree-based database, and what operational risks come with it?</summary>

Pick LSM for sustained high write throughput, ingest bursts, time series or event data, and data that compresses well in large sorted files. Risks are compaction-induced latency spikes and write stalls, SSD wear from write amplification, temporary space blow-up, tombstone accumulation and weaker read predictability. B+ trees are better when reads dominate, latency must be steady, or you need rich secondary indexes with in-place updates.

</details>

<details>
<summary>What is the RUM conjecture?</summary>

It says an access method cannot simultaneously minimise Read overhead, Update overhead and Memory (space) overhead; improving two worsens the third. LSM compaction settings (leveled versus tiered) and B+ tree versus LSM choices are points on this trade-off surface.

</details>

## Related

- [[indexing-structures]] for the B+ tree this topic is contrasted with
- [[storage-and-pages]] for pages, buffer pools and file organisation
- [[recovery-and-wal]] for write-ahead logging and crash recovery
- [[distributed-databases]] for systems that embed LSM engines such as TiKV and CockroachDB
- [[databases/cassandra]] for LSM compaction in a production wide-column store
- [[databases/time-series-databases]] for time-window and retention-based layouts
- [[system-design/probabilistic-data-structures]] for bloom filter mathematics
