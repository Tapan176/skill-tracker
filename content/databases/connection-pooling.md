---
title: "Connection pooling and database proxies"
summary: "Why database connections are expensive, how application pools and external poolers (PgBouncer, RDS Proxy, ProxySQL, Supavisor) work, how to size pools, pooling modes and their traps, and serverless pitfalls."
parent: null
order: 140
level: intermediate
tags: [connections, pgbouncer, performance, postgresql]
updated: 2026-12-09
sources:
  - https://www.pgbouncer.org/config.html
  - https://www.pgbouncer.org/features.html
  - https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html
  - https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing
  - https://www.postgresql.org/docs/current/runtime-config-connection.html
  - https://proxysql.com/documentation/
---

## TL;DR

Opening a database connection is slow (TCP, TLS, authentication, a server process or thread) and every open connection costs server memory, so databases only handle hundreds of them well. A **connection pool** keeps a small set of connections open and lends them out to requests. An in-app pool is the default; an external pooler or proxy (PgBouncer, RDS Proxy, ProxySQL) is needed when many app instances or serverless functions would otherwise exhaust the database. Small pools are usually faster than big ones.

## Explained simply

### The problem, before any jargon

Before your code can send a single query to a database, it has to open a **connection**: a long-lived network link between your program and the database server. Opening one is slow. The two machines shake hands over the network, usually set up encryption, check your password, and (in PostgreSQL) the server starts a whole new process just for you. That commonly costs several milliseconds to tens of milliseconds, which is often longer than the query itself.

Keeping connections open is not free either. Each one uses server memory and takes one of a limited number of slots (PostgreSQL allows 100 by default, set by `max_connections`). So a naive app that opens a fresh connection for every web request is slow, and an app that keeps thousands of connections open can knock the database over. Connection pooling exists to get the speed of reusing connections without the cost of having too many.

### The picture to keep in your head

Picture a busy restaurant with a small kitchen.

- The **cooks** are the real database connections. Only a handful fit in the kitchen before they start bumping into each other. This matches a real database: it can only run about as many queries in parallel as it has CPU cores and disk bandwidth.
- The **customers** are your web requests. There can be hundreds.
- The **host at the door** is the **connection pool**: a component that keeps a fixed set of open connections and lends one out when a request needs it. When the request is done, the connection goes back to the pool, ready for the next request. Nobody pays the cost of hiring a new cook.
- If every cook is busy, the next customer waits in a short **queue** at the door instead of crowding into the kitchen.

There are two places to put the host. An **application-side pool** is a library inside your program (for example `pg.Pool` in Node or HikariCP in Java). An **external pooler** or **proxy** (PgBouncer, RDS Proxy, ProxySQL) is a separate small server that sits between many app instances and the database: thousands of cheap client connections come in the front, a few real server connections go out the back. Sharing a few real connections among many clients is called **multiplexing**.

### Step by step: 140 clients, 20 real connections

Take a PgBouncer setup with `default_pool_size = 20` and `max_client_conn = 2000`, sitting in front of a PostgreSQL server.

1. Your app pods open 140 connections to PgBouncer. These are cheap: PgBouncer is not starting a database process for each one.
2. A request runs `BEGIN`. PgBouncer picks a free real connection from its 20 and attaches it to that client.
3. The request runs its two `UPDATE` statements and `COMMIT`. The transaction ends.
4. PgBouncer immediately takes the real connection back and gives it to the next client that starts a transaction. This is **transaction mode**: a client holds a real connection only for the length of one transaction.
5. Most of the time a client is idle between transactions (waiting on the user, rendering HTML), so it is not holding anything.

The admin view `SHOW POOLS` for this moment might show:

| What | Value | Meaning |
| --- | --- | --- |
| `cl_active` | 140 | clients connected to PgBouncer |
| `cl_waiting` | 0 | clients queued for a real connection |
| `sv_active` | 12 | real connections running a transaction right now |
| `sv_idle` | 8 | real connections free in the pool |

140 clients are served by 12 busy connections. If `cl_waiting` stays above 0 for long, clients are queueing: shorten transactions first, then raise the pool a little.

### The three pooling modes in one sentence each

The **mode** decides when the real connection returns to the pool:

- **Session mode**: the client keeps the connection until it disconnects. Safe, but little sharing.
- **Transaction mode**: the client keeps it for one transaction. High sharing; the usual choice for web apps and serverless.
- **Statement mode**: the client keeps it for one statement. Multi-statement transactions are not allowed, so it is rarely used.

The catch with transaction mode: anything that "sticks" to a connection between transactions is now unreliable, because your next transaction may land on a different connection. A `SET search_path`, a temporary table, a session-level lock or `LISTEN` may end up affecting some other client. Protocol-level prepared statements had the same problem until PgBouncer 1.21 added `max_prepared_statements`.

### How big should the pool be?

Bigger is not better. Once active queries exceed what the CPU and disks can run at once, extra connections just compete for the same resources and everything gets slower. Two rules of thumb:

- **A starting size**: about `(cores x 2) + disks`. For a 4-core database on SSD that is around 9 to 10.
- **Little's law**: connections needed = requests per second x time each request holds a connection. At 500 transactions per second holding a connection for 10 ms each, you need 500 x 0.010 = 5 connections on average. If code holds the connection while calling a slow 200 ms external API, the same traffic needs 100 connections. Holding time matters more than pool size.

Also do the multiplication across your fleet. With an application-side pool, total connections = instances x pool size. 12 pods with a pool of 20 each is 240, which already exceeds a database limit of 200.

### Why serverless makes this worse

Serverless functions (AWS Lambda, Vercel functions, Cloud Run) scale by starting many short-lived copies. Each copy opens its own connection, so 500 concurrent copies means 500 connections, and frozen copies can leave connections open that the database still counts. The usual fixes: send them through an external pooler in transaction mode, keep each function's own pool at 1 or 2 connections created outside the request handler, and cap how many copies can run at once.

### How to spot it

- Errors like "too many connections" or "remaining connection slots are reserved" after a deploy or autoscale event.
- Requests timing out while waiting for a connection, even though database CPU is low (often a leaked connection that was never released, or a transaction left open while calling something slow).
- Database CPU high with hundreds of active backends and throughput going down as you add more.
- A connection string pointing at port 6432 or a "pooled" endpoint: that is a pooler, so session tricks like plain `SET` will misbehave.
- Any serverless app talking to PostgreSQL or MySQL: check what sits between them.

## Core idea

### Why connections are expensive

Creating a connection to PostgreSQL involves a TCP handshake, usually a TLS handshake, authentication (SCRAM), and the server **forking a backend process** for it (see [[postgresql]]). That is commonly several milliseconds to tens of milliseconds, more across regions. MySQL uses a thread per connection, which is lighter but still not free.

Keeping connections open costs:

- **Memory**: each Postgres backend uses a few MB baseline, plus `work_mem` per sort or hash node while running queries. Idle connections still hold memory and a slot in `max_connections` (default 100).
- **CPU and contention**: the more backends are active, the more context switching and lock contention. Throughput peaks at a modest number of concurrent active queries (roughly a small multiple of CPU cores) and then falls.
- **Snapshot cost**: Postgres historically scanned all backends to build snapshots, so many connections slow every transaction (improved in recent versions but still a factor).

So the goal is the opposite of "one connection per request": **multiplex** many requests onto few connections.

```mermaid
flowchart LR
  subgraph apps["Application layer"]
    A1["App instance 1<br/>pool of 10"]
    A2["App instance 2<br/>pool of 10"]
    A3["Lambda x 200<br/>1 conn each"]
  end
  P["PgBouncer / RDS Proxy<br/>multiplexes"]
  DB[("PostgreSQL<br/>20 server connections")]
  A1 --> P
  A2 --> P
  A3 --> P
  P --> DB
```

### Types of pooling

#### 1. Application-side (client) pool

A library inside your process: **HikariCP** (Java), **pgx pool** and `database/sql` (Go), `pg.Pool` (Node), SQLAlchemy `QueuePool` (Python), **psycopg_pool**, Prisma's built-in pool. Pros: no extra hop, simple. Cons: the pool is per process, so total connections = instances x pool size, which explodes when you autoscale.

Key settings: `maximumPoolSize`, `minimumIdle`, `connectionTimeout` (how long a caller waits for a free connection), `idleTimeout`, `maxLifetime` (recycle connections before the database or a load balancer kills them), `validation` or keepalive.

#### 2. External pooler (proxy) as a separate service

A small process between app and DB. Many clients connect to it cheaply; it holds few real server connections. Examples:

| Tool | For | Notes |
| --- | --- | --- |
| **PgBouncer** | PostgreSQL | Lightweight, single-threaded (scale with `so_reuseport` and several processes); the de facto standard |
| **PgCat** | PostgreSQL | Rust, multi-threaded, adds sharding and load balancing across replicas |
| **Odyssey** | PostgreSQL | Multi-threaded pooler from Yandex |
| **Supavisor** | PostgreSQL | Elixir, multi-tenant, used by Supabase |
| **pgpool-II** | PostgreSQL | Pooling plus load balancing, query routing, failover (heavier, more features) |
| **RDS Proxy** | RDS/Aurora MySQL and PostgreSQL | Managed by AWS, IAM auth, faster failover |
| **ProxySQL** | MySQL/MariaDB | Pooling, query routing and rules, read/write split, caching |
| **Cloudflare Hyperdrive** | Postgres/MySQL from Workers | Edge-side pooling and query caching |
| **Neon / managed poolers** | Postgres | Many managed providers ship PgBouncer built in |

#### 3. Server-side limits

Databases with built-in pooling or thread pools: MySQL Enterprise thread pool, Percona thread pool, Oracle shared server. PostgreSQL has none built in (as of PostgreSQL 18), which is why PgBouncer is so common.

### PgBouncer pooling modes

The mode controls when a server connection returns to the pool. It is the most important setting and the source of most surprises.

| Mode | A server connection is held for | Multiplexing | Breaks |
| --- | --- | --- | --- |
| **Session** | the whole client session | none beyond connection reuse | almost nothing; limited benefit when clients are long-lived |
| **Transaction** | one transaction | high | session state: `SET` (without `LOCAL`), session-level advisory locks, `LISTEN/NOTIFY`, `WITH HOLD` cursors, temp tables, session-level prepared statements (see below) |
| **Statement** | one statement | highest | multi-statement transactions are not allowed; rarely used |

**Transaction mode** is what you want for web apps and serverless: 1,000 client connections can share 20 server connections because most of the time clients are idle between transactions.

**Prepared statements**: protocol-level prepared statements are per server connection, so in transaction mode a client may land on a connection that has never seen its statement. PgBouncer 1.21 (2023) added tracking via `max_prepared_statements` (set it greater than 0, for example 100) so protocol-level prepared statements work in transaction mode. Older versions required disabling prepared statements in the driver (for example `prepareThreshold=0` in the JDBC driver, `prepare: false` in postgres.js, `pgbouncer=true` in Prisma URLs). SQL-level `PREPARE` and `DEALLOCATE` statements are not tracked.

Other PgBouncer settings to know: `default_pool_size` (server connections per user/database pair), `max_client_conn` (client connections accepted), `reserve_pool_size`, `server_idle_timeout`, `query_wait_timeout`, `pool_mode`, `auth_type` and `auth_query`.

### Sizing pools

**More connections do not mean more throughput.** The database can only run about as many queries in parallel as it has CPU cores and disk parallelism. Beyond that, extra requests just wait inside the database competing for resources.

A widely cited starting formula (from the PostgreSQL wiki and HikariCP):

```text
connections ~= (core_count * 2) + effective_spindle_count
```

For a 4-core database on SSD that is around 9 to 10. Treat it as a starting point and load test.

**Little's law** gives the required concurrency: `connections needed = throughput x average time a connection is held`. If the app does 500 transactions per second and each holds a connection for 10 ms, it needs 500 x 0.010 = 5 connections on average, plus headroom for bursts. Slow queries or holding a connection while calling an external API multiplies the need: at 200 ms hold time the same 500 tps needs 100 connections.

Total budget: `max_connections` on the database must cover all app pools plus pooler pools plus admin, replication and monitoring slots. Reserve a few with `superuser_reserved_connections`.

```mermaid
flowchart TD
  S["Need more throughput?"] --> Q{"Are DB CPU and IO saturated?"}
  Q -- Yes --> F["Fix queries and indexes,<br/>scale up, add replicas"]
  Q -- No --> W{"Are requests waiting for a connection?"}
  W -- Yes --> H["Shorten transaction time first,<br/>then raise pool size slightly"]
  W -- No --> O["Bottleneck is elsewhere"]
```

### Serverless and autoscaling pitfalls

Functions such as AWS Lambda, Vercel functions and Cloud Run scale by running many short-lived instances, each opening its own connection. 500 concurrent instances means 500 connections, and frozen or recycled instances can leak connections that the database still counts until timeouts fire.

Mitigations:

- Put an **external pooler or proxy** in front (RDS Proxy, PgBouncer, Supavisor, Hyperdrive, provider poolers), using the pooled endpoint in transaction mode.
- Keep the **client pool tiny** inside each function (`max: 1` to 2) and create it **outside the handler** so warm invocations reuse it.
- Use **HTTP or WebSocket based drivers** where offered (for example Neon's serverless driver, PlanetScale's driver, Supabase's REST layer) that need no persistent TCP connection.
- Cap function concurrency so it cannot exceed the database budget.
- Beware **RDS Proxy pinning**: statements that change session state (SET, temp tables, some prepared statements, advisory locks) pin the client to one server connection for the session, defeating multiplexing. Monitor `DatabaseConnectionsCurrentlySessionPinned`.

### Other proxy features

Proxies do more than pool: **failover handling** (clients keep connecting to one endpoint while the primary changes; RDS Proxy cuts failover time notably), **read/write splitting** across replicas (ProxySQL, PgCat, pgpool-II), **query routing and rules** (ProxySQL), **IAM or secrets-based auth** (RDS Proxy), **TLS termination**, **query caching** (Hyperdrive, ProxySQL) and **connection limits per tenant or role**.

## Example

### 1. Application pool in Node.js (node-postgres)

```ts
import { Pool } from "pg";

// Create ONCE per process, outside request handlers
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // points to the pooler in production
  max: 10,                       // upper bound per instance
  idleTimeoutMillis: 30_000,     // close idle connections after 30 s
  connectionTimeoutMillis: 2_000 // fail fast if the pool is exhausted
});

export async function getUser(id: number) {
  // pool.query checks out a connection, runs, and returns it automatically
  const { rows } = await pool.query("SELECT id, email FROM users WHERE id = $1", [id]);
  return rows[0];
}

export async function transfer(from: number, to: number, amount: number) {
  const client = await pool.connect();  // explicit checkout for a transaction
  try {
    await client.query("BEGIN");
    await client.query("UPDATE accounts SET balance = balance - $1 WHERE id = $2", [amount, from]);
    await client.query("UPDATE accounts SET balance = balance + $1 WHERE id = $2", [amount, to]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();               // forgetting this leaks the connection
  }
}
```

### 2. PgBouncer in transaction mode

`pgbouncer.ini` (credentials come from `userlist.txt` or `auth_query`, not shown):

```ini
[databases]
appdb = host=10.0.0.5 port=5432 dbname=appdb

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20          ; server connections per user+database
max_client_conn = 2000          ; clients that may connect to PgBouncer
max_prepared_statements = 100   ; PgBouncer 1.21+: lets prepared statements work
server_idle_timeout = 300
query_wait_timeout = 30         ; error out clients stuck waiting for a server connection
```

Inspect it through the admin console:

```bash
psql "host=127.0.0.1 port=6432 dbname=pgbouncer user=$PGBOUNCER_ADMIN" -c "SHOW POOLS;"
```

```text
 database | user | cl_active | cl_waiting | sv_active | sv_idle | pool_mode
----------+------+-----------+------------+-----------+---------+-------------
 appdb    | app  |       140 |          0 |        12 |       8 | transaction
```

`cl_waiting` above 0 for long periods means clients queue for a server connection: shorten transactions or raise the pool a little. 140 clients are being served by 12 active server connections.

### 3. Worked sizing scenario (illustrative)

A service runs 12 pods, each with a pool of 20 = 240 potential connections. The Postgres primary has 8 cores and `max_connections = 200`: the deploy would fail under load. Put PgBouncer in front with `default_pool_size = 24` (roughly 8 x 3 for this mixed workload; confirm by load test). Pods connect to PgBouncer (`max_client_conn = 2000`), the database sees at most 24 plus admin slots, and during a traffic spike clients queue briefly instead of the database collapsing.

## Pitfalls

- Using session state in transaction pooling: `SET search_path`, temp tables, advisory locks and `LISTEN` silently apply to a different client next time. Use `SET LOCAL` inside a transaction, or give those clients a session-mode pool.
- Forgetting to release connections on error paths: the pool exhausts and every request times out. Use `finally` or the language's context manager.
- Pool size equals "as many as possible": oversized pools make the database slower and hide slow queries. Size from cores and Little's law, then measure.
- Holding a connection (or transaction) across slow work such as HTTP calls or user think time. Fetch data, release, call the API, then reconnect for the write.
- Multiplying pools: instances x pool size x number of services can exceed `max_connections` after an autoscale event. Do the arithmetic for peak instance counts.
- Not setting `maxLifetime` or keepalives: load balancers, NAT gateways and failovers drop idle connections, and the pool hands out dead ones.
- Pooling in front of a database during failover without retry logic: in-flight transactions still fail; clients need retries with backoff and idempotent writes.
- LISTEN/NOTIFY and logical-replication clients must connect directly or via a session-mode pool.

> **Note:** A pooler is a shock absorber, not extra database capacity. If the database is CPU- or IO-bound, a pooler only makes queueing visible. Always fix slow queries and missing indexes first (see [[backend/sql-indexes-queries]]).

## Revision questions

<details>
<summary>Why are database connections expensive, and why does PostgreSQL in particular need external pooling?</summary>

Each connection requires TCP and TLS handshakes, authentication and, in PostgreSQL, a dedicated backend process with its own memory. Too many active backends cause context switching and contention, so throughput drops. PostgreSQL has no built-in connection pooler (as of version 18), so tools like PgBouncer sit in front and multiplex many client connections over a few server connections.

</details>

<details>
<summary>Explain PgBouncer session, transaction and statement pooling modes. Which would you use for a web app, and what breaks?</summary>

Session mode holds a server connection for the entire client session; transaction mode only during a transaction; statement mode only for a single statement. Web apps and serverless use transaction mode for maximum multiplexing. It breaks session-scoped features: plain `SET`, temp tables, advisory locks at session level, `LISTEN/NOTIFY`, and prepared statements unless PgBouncer 1.21+ with `max_prepared_statements` is configured.

</details>

<details>
<summary>How would you choose a pool size? Why can a bigger pool be slower?</summary>

Start from about (cores x 2) + disk parallelism for the database, and use Little's law (throughput times hold time) for the required concurrency, then validate with a load test. Beyond the database's real parallelism, extra connections only add context switching, memory use and lock contention, so latency rises while throughput stays flat or falls.

</details>

<details>
<summary>Lambda functions are exhausting your Postgres connections. What do you do?</summary>

Route through RDS Proxy or PgBouncer/Supavisor in transaction mode, create a tiny client pool (1 or 2) outside the handler so warm invocations reuse it, cap function concurrency to the database budget, or use an HTTP-based driver. Avoid session-state statements that pin connections in RDS Proxy.

</details>

<details>
<summary>What is connection pinning in RDS Proxy?</summary>

When a client does something that changes session state (SET statements, temp tables, certain prepared statements, advisory locks), the proxy cannot safely hand the underlying server connection to another client, so it pins that client to one connection for the session. Heavy pinning cancels the multiplexing benefit and shows up as high `DatabaseConnectionsCurrentlySessionPinned`.

</details>

<details>
<summary>Your pool is exhausted but database CPU is at 10 percent. What do you check?</summary>

Look for leaked connections (missing release), transactions held open while calling external services or waiting on locks (`pg_stat_activity` showing `idle in transaction`), and a pool max that is lower than the concurrency required by throughput x hold time. Fix the hold time and leaks before raising the pool size.

</details>

## Related

- [[postgresql]] for the process-per-connection architecture behind these limits
- [[mysql]] for thread-per-connection and ProxySQL context
- [[postgres-scaling]] for replicas and read routing that poolers often front
- [[backend/database-scaling]] for the wider scaling picture
- [[backend/transactions-isolation]] for why short transactions matter
- [[backend/resilience-patterns]] for timeouts, retries and backoff when the pool is saturated
- [[devops/serverless-lambda]] for the serverless runtime that causes connection storms
