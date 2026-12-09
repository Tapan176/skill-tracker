---
title: "Zero-downtime schema migrations and backups"
summary: "Changing a live database safely: expand/contract, lock-aware DDL in PostgreSQL and MySQL, online schema change tools, batched backfills, plus backup types, PITR and restore drills."
parent: null
order: 150
level: advanced
tags: [migrations, backups, postgresql, operations]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/sql-altertable.html
  - https://www.postgresql.org/docs/current/sql-createindex.html
  - https://www.postgresql.org/docs/current/continuous-archiving.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-online-ddl-operations.html
  - https://github.com/github/gh-ost
  - https://pgbackrest.org/user-guide.html
---

## TL;DR

A migration is zero-downtime when the old and new application versions both work against every intermediate schema state, and no DDL statement holds a heavy lock for long. The recipe is **expand, migrate, contract**: add the new structure, move data in small batches, switch the code, then remove the old structure later. Backups are the other half of safety: take base backups plus continuous WAL for **point-in-time recovery (PITR)**, and prove they work with regular restore drills.

## Explained simply

### The problem, before any jargon

Sooner or later every application needs to change the shape of its database: add a column, rename one, add an index, make a field required. On a laptop this takes a second. On a live system with millions of rows and thousands of requests a second, the same command can freeze the site for minutes, or crash half the servers, for two reasons.

First, while a change runs, the database may stop everyone else from reading or writing that table. Second, during a deploy the old version and the new version of your app run side by side for a while, both talking to the same database. If the database changes in a way the old version does not understand (say a column it uses disappears), the old servers start throwing errors before they are replaced.

A change is **zero-downtime** when neither problem happens: no long freeze, and every intermediate state of the database works with both the old and the new code. The second half of this topic is the safety net when something goes wrong anyway: **backups** you can actually restore.

### The picture to keep in your head

Think of replacing a bridge while traffic keeps crossing.

- You never close the road. You first build a new lane beside the old one. That is the **expand** step: add the new column or table, empty and optional, so nothing breaks.
- You move cars across a few at a time. That is the **backfill**: copying existing rows into the new structure in small batches.
- You repaint the signs so new cars use the new lane. That is **switching** the code to read the new column.
- Only when nobody uses the old lane do you demolish it. That is the **contract** step: drop the old column, in a later release.
- To work on a lane, the crew sometimes needs a barrier across the whole bridge. In PostgreSQL the strongest barrier is the **ACCESS EXCLUSIVE lock**: while it is held, no other query can touch the table. Good schema changes hold it only for an instant.

The nasty surprise is the **lock queue**. Imagine the crew is waiting at the barrier for one slow truck (a query that has been running for five minutes) to finish. While they wait, every new car lines up behind the crew, not behind the truck. The bridge looks closed even though no work has started. The defence is a setting called **`lock_timeout`**: if the crew cannot get the barrier within, say, 3 seconds, they give up, traffic flows again, and you retry later.

### Step by step: renaming `fullname` to `display_name`

The one-line way, `ALTER TABLE users RENAME COLUMN fullname TO display_name`, is instant, yet it breaks every old server still reading `fullname`. Here is the safe sequence from the topic, with what each running version of the app sees.

| Step | Database has | Old code (uses `fullname`) | New code |
| --- | --- | --- | --- |
| 1. Expand | both columns, `display_name` empty | works | not deployed yet |
| 2. Dual write | both | works | writes both columns |
| 3. Backfill | both, old rows copied in batches | works | writes both |
| 4. Switch reads | both | still running somewhere? still works | reads `display_name`, writes both |
| 5. Stop writing old | both | gone | uses only `display_name` |
| 6. Contract | only `display_name` | gone | works |

At every row of the table, whatever code is running finds the columns it needs. And until step 6 you can roll back to the previous release without losing anything. Step 6 is the only one you cannot undo, so it waits until you are confident, often a full release cycle later.

### Why a backfill must be done in small bites

Step 3 looks like one `UPDATE` statement. On a big table, a single update touching every row holds locks for its whole run, writes a huge amount to the database's change log, slows down the copies of the database (**replicas**) that read from that log, and leaves behind old row versions that need cleaning. It can run for hours.

So the backfill is a separate background job that works in batches: take the next 1,000 rows by id where the new column is still empty, update them, commit, sleep briefly, remember the last id, repeat. Because each batch commits on its own, locks are short. Because it only picks rows that are still empty, you can stop and restart it safely.

Similar tricks exist for other changes. Indexes are built with `CREATE INDEX CONCURRENTLY` so writes continue. Constraints are added as `NOT VALID` first (instant, applies only to new rows) and checked against old rows later with a lighter lock. MySQL has online schema change tools such as **gh-ost**, which copy the table in the background and swap it in at the end.

### Backups: the photo album and the diary

A **backup** is a copy you can rebuild the database from. A replica is not one: if someone runs a bad `DELETE`, the replica deletes the same rows a moment later.

- A **base backup** is a full photo of the database files, taken, say, every night.
- PostgreSQL also writes every change to a log before applying it, the **WAL** (write-ahead log). MySQL's equivalent is the **binlog**. Saving every piece of that log as it is produced is **continuous archiving**: a diary of every change since the last photo.
- **Point-in-time recovery (PITR)**: open last night's photo, then replay the diary up to any moment you choose.

Walk through it. Someone deletes the orders table's rows at 12:03 on 8 December. You restore the nightly base backup to a new server, replay archived WAL up to 12:02:30, pause, check that the rows are there, and then copy them back or switch over. Two numbers describe how good this is. **RPO** (recovery point objective) is how much data you can lose: daily dumps alone mean up to 24 hours; with WAL archiving it is seconds to minutes. **RTO** (recovery time objective) is how long recovery takes, which you only know by timing a real restore.

That is why teams run **restore drills**: on a schedule, restore the latest backup into an isolated environment, run sanity checks, and record how long it took. An untested backup is a hope.

### How you will use this

- Every migration session starts with a short `lock_timeout` (the topic uses 3 seconds) and a plan to retry.
- Any rename, type change or drop is split across releases: expand, dual write, backfill, switch, contract.
- Backfills run as resumable background jobs in batches, never inside the deploy.
- Indexes and constraints use the online forms (`CONCURRENTLY`, `NOT VALID` then `VALIDATE`).
- Migrations are tried on a production-sized copy, because 1 ms on a dev database can be minutes on a 500 GB table.
- Backups combine base backups with archived WAL, live in a separate account or region, and are proven by timed restore drills.

## Core idea

For the ORM side (migration files, tools, ordering) see [[backend/orm-migrations]]. This topic is about what happens inside the database while a live system keeps serving traffic.

### Why migrations cause outages

During a deploy, two things are true at once: old application instances (still running) and new ones (just started) share one database. And many DDL statements need an **ACCESS EXCLUSIVE** lock in PostgreSQL (or a **metadata lock** in MySQL) that blocks every other query on the table.

The sharpest trap is the **lock queue**: a DDL statement waits for a long-running query to finish; while it waits, every new query queues behind the DDL; the table appears frozen even though the DDL has not started. The defence is `lock_timeout`: fail fast and retry rather than block the world.

```mermaid
sequenceDiagram
  participant L as Long query
  participant D as ALTER TABLE
  participant N as New queries
  L->>L: running for 5 minutes
  D->>L: waits for ACCESS EXCLUSIVE
  N->>D: queue behind the waiting DDL
  Note over N: whole table blocked
  D-->>D: lock_timeout fires, DDL aborts
  N->>N: queries resume
```

### The expand, migrate, contract pattern

Also called **parallel change**. Every breaking change is split into releases that are each backwards compatible.

```mermaid
stateDiagram-v2
  [*] --> Expand
  Expand: Expand - add new column or table, nullable
  Migrate: Migrate - dual write and backfill
  Switch: Switch reads to new structure
  Contract: Contract - drop old structure
  Expand --> Migrate
  Migrate --> Switch
  Switch --> Contract
  Contract --> [*]
```

Renaming column `fullname` to `display_name`:

1. **Expand**: add `display_name` (nullable). Deploy nothing that depends on it yet.
2. **Dual write**: release code that writes both columns (or use a trigger).
3. **Backfill**: copy old rows in batches.
4. **Switch reads**: release code that reads `display_name`, still writing both.
5. **Stop writing old**: release code that only uses `display_name`.
6. **Contract**: drop `fullname` in a later release, after rollback is no longer needed.

Never do a rename in one step: `ALTER TABLE ... RENAME COLUMN` is instant, but the running old code breaks immediately.

### Safe versus dangerous DDL in PostgreSQL

| Operation | Risk | Safe approach |
| --- | --- | --- |
| `ADD COLUMN` nullable, no default | instant | fine |
| `ADD COLUMN ... DEFAULT <constant>` | instant since PG 11 (no rewrite) | fine on 11+; volatile defaults like `random()` still rewrite |
| `ADD COLUMN ... NOT NULL` without default | fails on non-empty tables | add nullable, backfill, then enforce |
| `SET NOT NULL` | full table scan under ACCESS EXCLUSIVE | add `CHECK (col IS NOT NULL) NOT VALID`, `VALIDATE CONSTRAINT`, then `SET NOT NULL` (PG 12+ skips the scan), then drop the check |
| `ALTER COLUMN TYPE` | usually a full table rewrite | new column + backfill + swap; some changes (widening `varchar`, `varchar` to `text`) are rewrite-free |
| `CREATE INDEX` | blocks writes | `CREATE INDEX CONCURRENTLY` |
| `DROP INDEX` | brief exclusive lock | `DROP INDEX CONCURRENTLY` |
| `ADD FOREIGN KEY` | scans and locks both tables | `ADD CONSTRAINT ... NOT VALID`, then `VALIDATE CONSTRAINT` (lighter lock) |
| `ADD UNIQUE` | builds index under lock | `CREATE UNIQUE INDEX CONCURRENTLY`, then `ADD CONSTRAINT ... USING INDEX` |
| `DROP COLUMN` | instant, but breaks old code | stop using it in code first, drop in a later release |
| `RENAME` table or column | instant, breaks old code | expand/contract with a view or dual columns |
| Partitioning an existing table | big rewrite | create the partitioned table, copy in batches, attach, swap |

Always set, in the migration session:

```sql
SET lock_timeout = '3s';          -- give up quickly instead of queueing
SET statement_timeout = '15min';  -- for long-running safe statements like index builds, raise deliberately
```

and retry the migration on lock timeout, ideally at low-traffic times.

### Safe versus dangerous DDL in MySQL (InnoDB)

MySQL 8 has algorithms: `INSTANT` (metadata only; add column since 8.0.12, more in 8.0.29 and later; drop or rename columns, 8.4), `INPLACE` (rebuild without blocking DML for most operations), and `COPY` (full copy, blocks writes). Specify them explicitly so the statement fails instead of silently picking a worse one:

```sql
ALTER TABLE orders ADD COLUMN note VARCHAR(200), ALGORITHM=INSTANT;
```

For operations that need a copy, use an **online schema change tool**:

| Tool | How it works | Notes |
| --- | --- | --- |
| **gh-ost** (GitHub) | creates a ghost table, copies rows, tails the **binary log** to apply changes, then atomically swaps | no triggers; pausable, throttles on replica lag |
| **pt-online-schema-change** (Percona) | ghost table kept in sync with **triggers** | mature, but triggers add load and have restrictions |
| **Spirit / native tools**, Vitess online DDL | Vitess schedules gh-ost or vreplication-based migrations | for sharded MySQL |
| **Postgres: pg_repack, pgroll, Reshape** | pg_repack rebuilds tables online; pgroll and Reshape automate expand/contract with versioned views | Postgres typically needs fewer such tools because most changes can be made safe by hand |

### Backfills: moving data without hurting production

A **backfill** populates new columns or tables for existing rows. One giant `UPDATE` is a classic outage: it holds locks, produces enormous WAL and **dead tuples**, lags replicas and may run for hours (see [[postgres-internals]] for why updates bloat tables).

Rules:

- **Batch** by primary key range (`WHERE id > $last ORDER BY id LIMIT 1000`), commit each batch separately.
- **Throttle**: sleep between batches, and pause when replica lag or load is high.
- **Idempotent and resumable**: store the last processed id; condition on `new_col IS NULL` so reruns are safe.
- **Run outside the deploy** as a background job, not in the migration transaction.
- **Verify** with counts or checksums before the switch, and keep dual writes on so new rows are never missed.
- Vacuum and monitor bloat afterwards.

### Rollout, rollback and feature flags

Separate **deploy** (code on servers) from **release** (behaviour change) using feature flags, and keep each step reversible: expand steps are always reversible, contract steps are not, so delay them until you are confident (often a full release cycle later). Test migrations on a production-sized copy: a statement that takes 1 ms on a dev database can lock a 500 GB table for minutes. Linting tools such as `squawk` (Postgres) and `strong_migrations` (Rails) flag unsafe statements in CI.

### Backups

A **backup** is a copy from which you can rebuild the database. Replication is not a backup: a bad `DELETE` replicates instantly.

| Type | What it is | Pros | Cons |
| --- | --- | --- | --- |
| **Logical** (`pg_dump`, `mysqldump`, `mongodump`) | SQL or data export | portable across versions, selective restore | slow on big data, restore rebuilds indexes, point-in-time of start only |
| **Physical base backup** (`pg_basebackup`, Percona XtraBackup, file copy) | copy of data files | fast restore, basis for PITR | same major version and architecture |
| **Snapshot** (EBS, LVM, ZFS, cloud snapshots) | storage-level, near instant | cheap, fast | need crash consistency or a coordinated backup start; vendor specific |
| **Incremental / differential** (pgBackRest, WAL-G, XtraBackup) | only changed blocks since last backup | less storage and time | restore needs a chain |
| **Continuous archiving (WAL / binlog)** | stream every change log segment to storage | enables PITR, RPO of seconds | must be monitored for gaps |

**PITR (point-in-time recovery)** works by restoring a base backup, then replaying archived **WAL** (PostgreSQL write-ahead log) or **binlog** (MySQL) up to a chosen timestamp or **LSN**, such as one minute before the accidental `DROP TABLE`.

```mermaid
flowchart LR
  B["Base backup<br/>nightly"] --> R["Restore to new server"]
  W["Archived WAL<br/>continuous"] --> R
  R --> T["Replay to target time<br/>12:03:00"]
  T --> V["Verify then promote<br/>or copy data back"]
```

Key terms: **RPO** (recovery point objective, how much data you can lose) and **RTO** (recovery time objective, how long recovery may take). Daily dumps give an RPO of up to 24 hours; WAL archiving gives seconds to minutes. RTO depends on data size and restore speed, so measure it.

Good practice, the **3-2-1 rule**: three copies, two media types, one off-site or in another account or region, with at least one **immutable** copy (object lock) so ransomware or a compromised credential cannot delete backups. Encrypt backups and keep keys separately.

Tools: PostgreSQL: `pg_basebackup`, **pgBackRest**, **WAL-G**, Barman. MySQL: XtraBackup, MySQL Enterprise Backup, binlog archiving. MongoDB: Atlas continuous backup, `mongodump`, Percona Backup for MongoDB. Managed services (RDS, Aurora, Cloud SQL, Atlas, Neon) provide automated backups and PITR within a retention window (RDS retention is configurable up to 35 days); you still own testing restores and cross-region copies.

### Restore drills

An untested backup is a hope. A **restore drill** restores the latest backup (and PITR to a recent timestamp) into an isolated environment on a schedule, runs sanity queries and row counts, records the time taken (your real RTO), and alerts on failure. Automate it, and include a game day where someone restores to a time chosen at random. Also monitor backup freshness and WAL archive lag as alerts in their own right.

## Example

### 1. Adding a NOT NULL column with a default, safely (PostgreSQL)

```sql
-- migration 1 (expand): fast, metadata only on PG 11+
SET lock_timeout = '3s';
ALTER TABLE users ADD COLUMN plan text;                  -- nullable, no default

-- release code that writes plan on every insert and update (dual write)

-- backfill job (run repeatedly until 0 rows are updated)
UPDATE users
SET plan = 'free'
WHERE id IN (
  SELECT id FROM users WHERE plan IS NULL ORDER BY id LIMIT 1000
);

-- migration 2 (enforce), after the backfill is complete
SET lock_timeout = '3s';
ALTER TABLE users ADD CONSTRAINT users_plan_nn CHECK (plan IS NOT NULL) NOT VALID;
ALTER TABLE users VALIDATE CONSTRAINT users_plan_nn;     -- scans, but only a light lock
ALTER TABLE users ALTER COLUMN plan SET NOT NULL;        -- PG 12+: uses the valid check, no scan
ALTER TABLE users DROP CONSTRAINT users_plan_nn;
```

### 2. Index and foreign key without blocking writes

```sql
-- cannot run inside a transaction block, so disable the migration tool's wrapping transaction
CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders (user_id);

-- check for a failed build: an INVALID index must be dropped and recreated
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;

ALTER TABLE orders
  ADD CONSTRAINT orders_user_fk FOREIGN KEY (user_id) REFERENCES users (id) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT orders_user_fk;
```

### 3. Batched, resumable backfill in Python

```python
import os, time
import psycopg  # pip install "psycopg[binary]"

BATCH = 1000
with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
    last_id = 0
    while True:
        rows = conn.execute(
            """
            WITH batch AS (
              SELECT id FROM users WHERE id > %s AND plan IS NULL ORDER BY id LIMIT %s
            )
            UPDATE users u SET plan = 'free'
            FROM batch WHERE u.id = batch.id
            RETURNING u.id
            """,
            (last_id, BATCH),
        ).fetchall()
        if not rows:
            break
        last_id = max(r[0] for r in rows)    # resume point
        time.sleep(0.05)                     # throttle; also check replica lag here
        print(f"backfilled up to id {last_id}")
```

Each batch commits on its own (autocommit), so locks are short and the job can be restarted. Complexity is O(N) rows in total with N / 1000 round trips.

### 4. PostgreSQL PITR outline with pgBackRest

```bash
# take a full backup (stanza = named cluster config)
pgbackrest --stanza=main --type=full backup

# restore to a moment just before the bad DELETE, into a new data directory
pgbackrest --stanza=main --type=time "--target=2026-12-08 12:02:30+00" \
  --target-action=pause restore

# start Postgres; it replays WAL to the target and pauses so you can inspect
pg_ctl -D /var/lib/postgresql/data start
psql -c "SELECT count(*) FROM orders;"   # verify, then pg_wal_replay_resume() or copy rows back
```

WAL archiving must already be on (`archive_mode = on`, `archive_command` set to `pgbackrest ... archive-push %p`).

## Pitfalls

- Running DDL with no `lock_timeout`: one long transaction in front of your `ALTER TABLE` freezes the table for everyone behind it.
- Putting a data backfill inside the schema migration transaction: it holds locks and bloats WAL for the whole duration. Run backfills as separate jobs.
- Renaming or dropping a column in the same release that stops using it: old instances still running during the rolling deploy will error. Always contract in a later release.
- `CREATE INDEX CONCURRENTLY` leaving an `INVALID` index after a failure or cancel; it still costs write overhead. Find and drop it.
- Trusting replicas as backups: a destructive statement replicates within milliseconds. Use a **delayed replica** or PITR as protection against human error.
- Never testing restores, or only testing that the backup file exists. Time a full restore, including WAL replay and application smoke tests.
- Keeping backups in the same account, region or credential domain as production, so a single compromise or deletion destroys both.
- Forgetting that a `pg_dump` is consistent only at its start snapshot and that a long dump holds back vacuum cleanup; and that logical dumps do not capture cluster-wide objects such as roles unless `pg_dumpall --globals-only` is also taken.

> **Note:** Version behaviour matters. Fast `ADD COLUMN` with constant default needs PostgreSQL 11+, rewrite-free `SET NOT NULL` via a validated check needs 12+, and MySQL `INSTANT` operations differ across 8.0.x and 8.4 LTS. Check the release notes for your exact version before relying on "this is instant".

## Revision questions

<details>
<summary>What is the expand/contract pattern and why does it enable zero-downtime deploys?</summary>

You split a breaking schema change into backwards-compatible steps: expand (add new structure), migrate (dual-write and backfill), switch reads, then contract (remove old structure in a later release). Because every intermediate state works with both old and new application versions, rolling deploys and rollbacks never hit a schema the running code cannot handle.

</details>

<details>
<summary>Why can a quick ALTER TABLE take down a busy PostgreSQL table, and how do you prevent it?</summary>

It needs an ACCESS EXCLUSIVE lock; if a long query holds a conflicting lock, the ALTER waits, and all later queries queue behind it, so the table appears frozen. Set a short `lock_timeout` so it fails fast, retry at low traffic, avoid long transactions, and use online variants (`CONCURRENTLY`, `NOT VALID` plus `VALIDATE`).

</details>

<details>
<summary>How do you add a NOT NULL constraint to a large existing table without a long lock?</summary>

Add a nullable column, dual-write and backfill in batches, then add `CHECK (col IS NOT NULL) NOT VALID`, run `VALIDATE CONSTRAINT` (light lock), and then `SET NOT NULL`, which on PostgreSQL 12+ uses the validated check instead of rescanning. Finally drop the redundant check.

</details>

<details>
<summary>Compare gh-ost and pt-online-schema-change.</summary>

Both build a shadow copy of the table, copy rows in chunks and swap names. pt-osc keeps the copy in sync with triggers on the original table, which add write overhead and have limitations. gh-ost has no triggers: it reads the binary log, so it is pausable, can throttle by replica lag, and is safer to abort, though it needs binlog access in ROW format.

</details>

<details>
<summary>Explain PITR. What do you need in place, and what are RPO and RTO?</summary>

PITR restores a base backup and replays archived WAL (or binlog) up to a chosen timestamp or LSN. You need periodic base backups plus continuous log archiving with no gaps. RPO is the maximum acceptable data loss (with WAL archiving, seconds to minutes); RTO is the maximum acceptable time to recover, which depends on backup size and restore throughput and must be measured by drills.

</details>

<details>
<summary>Why is replication not a backup, and what is your backup strategy for a critical Postgres database?</summary>

Replicas copy mistakes (DROP, bad UPDATE) and corruption immediately. A solid strategy is nightly or weekly physical base backups with incremental backups, continuous WAL archiving to object storage in a separate account and region with immutability, encryption, retention policy, monitoring of archive lag, and scheduled automated restore drills that record RTO.

</details>

## Related

- [[backend/orm-migrations]] for migration tooling and workflows at the application level
- [[postgres-internals]] for MVCC, dead tuples and WAL, which explain backfill and PITR behaviour
- [[postgres-scaling]] for replication, delayed replicas and failover
- [[mysql]] for InnoDB online DDL and binlog internals
- [[backend/transactions-isolation]] for locking and lock waits
- [[devops/deployment-strategies]] for rolling, blue-green and canary releases that expand/contract supports
- [[connection-pooling]] for how poolers interact with long DDL and failovers
