---
title: "Databases in Node"
summary: "Talking to databases from Node: drivers (pg, mysql2, mongodb), connection pools, parameterised queries, transactions, ORMs and query builders compared (Prisma, Drizzle, Knex, Mongoose), migrations, and the built-in node:sqlite module."
parent: http-module
order: 30
level: intermediate
tags: [nodejs, databases, sql]
updated: 2026-12-08
sources:
  - https://node-postgres.com/features/pooling
  - https://sidorares.github.io/node-mysql2/docs
  - https://www.mongodb.com/docs/drivers/node/current/
  - https://nodejs.org/api/sqlite.html
  - https://www.prisma.io/docs
  - https://orm.drizzle.team/docs/overview
  - https://knexjs.org/guide/
  - https://mongoosejs.com/docs/
---

## TL;DR

A Node app talks to a database through a **driver**, a library that speaks the database's network protocol (`pg` for PostgreSQL, `mysql2` for MySQL, `mongodb` for MongoDB). Never open a connection per request: create one **connection pool** at startup and share it. Always pass user data as **parameters** (`$1`, `?`), never by gluing strings together. Add an ORM or query builder (Prisma, Drizzle, Knex, Mongoose) when raw SQL becomes repetitive, and manage schema changes with **migrations** kept in git.

## Core idea

### The layers

Your code never talks to a database directly. There is a stack, and you choose how many layers to use:

| Layer | Examples | What it gives you |
| --- | --- | --- |
| **Driver** | `pg`, `mysql2`, `mongodb`, `node:sqlite` | Sends queries over the network, returns rows. You write the SQL. |
| **Query builder** | Knex, Kysely, Drizzle (SQL-like mode) | Builds SQL with JavaScript method calls. You still think in tables and joins. |
| **ORM** (object-relational mapper) | Prisma, Drizzle (relational mode), Sequelize, TypeORM, Mongoose | Maps tables or collections to objects and types, handles relations and often migrations. |

Each layer sits on the one below. An ORM like Prisma or Drizzle still uses a driver underneath.

```mermaid
flowchart TD
  A["Route handler"] --> B["ORM or query builder"]
  A --> C["Raw driver call"]
  B --> C
  C --> D["Connection pool"]
  D --> E["Connection 1"]
  D --> F["Connection 2"]
  D --> G["Connection N"]
  E --> H[("Database server")]
  F --> H
  G --> H
```

### Connection pools

Opening a database **connection** is expensive: a TCP handshake, usually TLS, authentication, and server-side setup. It can take tens of milliseconds, far longer than a simple query. A **connection pool** keeps a set of already-open connections. When your code needs one, it borrows an idle connection, runs the query, and returns it. If all are busy, the request waits in a queue.

Key settings and defaults worth knowing:

- **`pg`**: `new Pool({ max })`. The default `max` is 10. Idle clients are closed after `idleTimeoutMillis` (default 10 seconds).
- **`mysql2`**: `createPool({ connectionLimit })`, default 10.
- **`mongodb`**: the `MongoClient` *is* the pool. `maxPoolSize` defaults to 100.

The database server has a hard limit on connections (PostgreSQL defaults to `max_connections = 100`). If you run 10 app instances with a pool of 10, that is 100 connections, the entire budget. Size pools with the total in mind. Serverless platforms, where many short-lived instances each open a pool, usually need an external pooler such as PgBouncer or a provider's proxy (see [[deploying-node]]).

Two rules follow from this:

1. Create the pool **once** at startup (a module-level singleton), never inside a request handler.
2. Close it on shutdown (`await pool.end()`) so the process can exit cleanly.

### Parameterised queries

A **parameterised query** (also called a prepared statement or bind variables) sends the SQL text and the values separately. The database parses the SQL first with placeholders, then plugs the values in as pure data, so a value can never change the structure of the query.

```text
Unsafe:  SELECT * FROM users WHERE email = 'x' OR '1'='1'      <- input became SQL
Safe:    SELECT * FROM users WHERE email = $1   with  $1 = "x' OR '1'='1"   <- input stays data
```

This is the defence against **SQL injection**, covered in [[security-node]]. Placeholder syntax differs by driver: `$1, $2` in `pg`, `?` in `mysql2` and `node:sqlite`. Placeholders work only for **values**, not for table or column names. If you must pick a column dynamically, check it against a hard-coded allow list.

### Transactions

A **transaction** groups several statements so they all succeed or all fail together (the "all or nothing" guarantee; see [[backend/transactions-isolation]]). With a pool there is one crucial detail: all statements in a transaction must run on the **same connection**. Calling `pool.query('BEGIN')` and then `pool.query('UPDATE ...')` may use two different connections, so the transaction is silently split. Instead, check out one client with `pool.connect()`, run `BEGIN`, your statements, then `COMMIT` or `ROLLBACK`, and always `release()` the client in a `finally` block.

### ORMs and query builders compared

| Tool | Style | Types | Migrations | Good for | Watch out for |
| --- | --- | --- | --- | --- | --- |
| **Prisma** | Schema file (`schema.prisma`), generated client | Excellent, generated from schema | Built in (`prisma migrate`) | Teams wanting great DX and type safety | Generated client step; complex SQL needs `$queryRaw`. Prisma 7 (late 2025) moved to a driver-adapter model and a TypeScript config file, so follow the docs for your version. |
| **Drizzle** | Schema in TypeScript, SQL-like query API | Excellent, inferred from schema | `drizzle-kit generate` and `migrate` | SQL-minded developers, small runtime, serverless | Younger ecosystem; you must understand SQL concepts |
| **Knex** | Query builder, no models | Basic (you add types) | Built in (`knex migrate`) | Flexible SQL building, JavaScript projects | No object mapping or relations; typing is manual |
| **Mongoose** | Schemas and models for MongoDB | Good (inferred from schema in TypeScript) | None (MongoDB is schemaless; you handle data migrations yourself) | MongoDB apps wanting validation and middleware | Adds overhead; easy to confuse documents with plain objects |
| **Sequelize / TypeORM** | Classic ORMs with models and decorators | Mixed | Built in | Existing codebases | Type safety and query clarity are weaker than newer tools |

There is no universal winner. Start with the plain driver for small services, move to Drizzle or Prisma when you have many tables and want types, and use Mongoose for MongoDB.

An ORM does not remove the need to understand SQL. The common failure is the **N+1 query problem**: you load 100 posts, then loop and run one query per post to load its author, producing 101 queries instead of one join. Learn how your tool does **eager loading** (`include` in Prisma, `with` in Drizzle, `populate` in Mongoose) and see [[backend/sql-indexes-queries]].

### Migrations

A **migration** is a versioned script that changes the database schema (create a table, add a column). The database's structure is code: migrations live in git, run in order, and each runs once. The tool records which have been applied in a bookkeeping table (or, for SQLite, a version number). This gives every environment, from your laptop to production, the same schema. See [[backend/orm-migrations]] for the general theory.

```mermaid
flowchart LR
  A["Edit schema or write SQL"] --> B["Generate migration file"]
  B --> C["Commit to git"]
  C --> D["CI runs migrations on test DB"]
  D --> E["Deploy step runs migrate on prod"]
  E --> F["New app version starts"]
```

Safe practice: make changes **backward compatible** (add a nullable column first, deploy code that uses it, and drop old columns in a later release) so old and new app versions can run together during a rolling deploy.

### node:sqlite, briefly

Since Node 22.5 there is a built-in SQLite driver, `node:sqlite`, with `DatabaseSync`, `prepare()`, `run()`, `get()` and `all()`. It needs no install and no native compile step, which makes it good for scripts, tests, prototypes and small local-first tools. It is **synchronous** (calls block the event loop while they run), and in current releases it still prints an `ExperimentalWarning` and is marked as in development in the Node docs, so check the API stability notes for your version before relying on it in production. For heavier SQLite use, `better-sqlite3` is the mature alternative.

## Explained simply

Think of the database as a busy kitchen, and your Node server as a restaurant with many waiters (requests).

- A **driver** is the order window: a defined way to pass notes into the kitchen.
- A **pool** is a fixed number of window slots. Each waiter takes a free slot, hands over the order, gets the food, and frees the slot. Without a pool, every waiter would have to build their own window first.
- A **parameterised query** is an order form with blanks: "Burger, no ___". Whatever the customer writes in the blank is just a word, never a new instruction to the chef. String concatenation is letting customers write directly on the chef's instructions.
- An **ORM** is a menu with pictures: easy to order from, but you still pay for what the kitchen actually cooks, so you should know what each button does.
- **Migrations** are the renovation plans for the kitchen. They are numbered, kept in a binder, and applied in order so every branch of the restaurant ends up with the same layout.

## Example

### Example 1: node:sqlite and parameters (no installs needed)

Requires Node 22.13+ (or 24). `node:sqlite` needs no flag in those versions.

```js
// db1.mjs
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:'); // in-memory database, vanishes on exit
db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL);`);

const insert = db.prepare('INSERT INTO users (email, name) VALUES (?, ?)'); // ? = placeholder
const r = insert.run('ada@example.com', 'Ada');
console.log('inserted id', r.lastInsertRowid, 'changes', r.changes);
insert.run('bob@example.com', 'Bob');

const evil = "x' OR '1'='1"; // classic injection attempt

// UNSAFE: the input becomes part of the SQL text and matches every row
const bad = db.prepare(`SELECT name FROM users WHERE email = '${evil}'`).all();
console.log('string concat returns:', bad.map((u) => u.name));

// SAFE: the input is bound as a plain value and matches nothing
const good = db.prepare('SELECT name FROM users WHERE email = ?').all(evil);
console.log('parameterised returns:', good.length, 'rows');

// Named parameters work too; get() returns one row or undefined
console.log(db.prepare('SELECT id, email, name FROM users WHERE email = :email').get({ email: 'ada@example.com' }));
```

```bash
node db1.mjs
```

Expected output (the experimental warning goes to stderr, and the last object may print across several lines):

```text
inserted id 1 changes 1
string concat returns: [ 'Ada', 'Bob' ]
parameterised returns: 0 rows
[Object: null prototype] { id: 1, email: 'ada@example.com', name: 'Ada' }
```

### Example 2: PostgreSQL with a pool and a transaction

Start a local PostgreSQL, install `pg`, and move money between two accounts atomically.

```bash
docker run --rm -d --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 postgres:17
npm init -y && npm i pg
```

```js
// bank.mjs
import pg from 'pg';

// One pool for the whole process. Reads PG* env vars or this URL.
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL, // e.g. postgres://user:pass@localhost:5432/postgres
  max: 10,                    // upper bound on open connections (the default)
  idleTimeoutMillis: 10_000,  // close connections idle this long
});

await pool.query(`CREATE TABLE IF NOT EXISTS accounts (id int PRIMARY KEY, balance int NOT NULL CHECK (balance >= 0))`);
await pool.query(`INSERT INTO accounts VALUES (1, 100), (2, 0) ON CONFLICT (id) DO UPDATE SET balance = EXCLUDED.balance`);

async function transfer(from, to, amount) {
  const client = await pool.connect(); // ONE connection for the whole transaction
  try {
    await client.query('BEGIN');
    await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, from]);
    await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, to]);
    await client.query('COMMIT');
    return 'ok';
  } catch (err) {
    await client.query('ROLLBACK'); // undo both updates on any error
    return `failed: ${err.message}`;
  } finally {
    client.release(); // always give the connection back, or the pool runs dry
  }
}

console.log(await transfer(1, 2, 60));   // succeeds
console.log(await transfer(1, 2, 60));   // would make balance negative: CHECK fails
const { rows } = await pool.query('SELECT id, balance FROM accounts ORDER BY id');
console.log(rows);
await pool.end(); // close all connections so the process exits
```

```bash
node bank.mjs
```

Expected output:

```text
ok
failed: new row for relation "accounts" violates check constraint "accounts_balance_check"
[ { id: 1, balance: 40 }, { id: 2, balance: 60 } ]
```

The second transfer rolled back completely, so account 2 did not gain money that account 1 never lost.

### Example 3: a tiny migration runner (and what real tools do for you)

This runs versioned migrations once each, in order, inside transactions, using SQLite's built-in `user_version` number as the bookkeeping.

```js
// migrate.mjs
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('app.db'); // a real file this time
const migrations = [
  { version: 1, sql: 'CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT NOT NULL)' },
  { version: 2, sql: 'ALTER TABLE posts ADD COLUMN published INTEGER NOT NULL DEFAULT 0' },
  { version: 3, sql: 'CREATE INDEX posts_published_idx ON posts (published)' },
];

const current = db.prepare('PRAGMA user_version').get().user_version;
console.log('current schema version:', current);

for (const m of migrations.filter((m) => m.version > current)) {
  db.exec('BEGIN');
  try {
    db.exec(m.sql);
    db.exec(`PRAGMA user_version = ${m.version}`); // record progress in the same transaction
    db.exec('COMMIT');
    console.log('applied migration', m.version);
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('migration', m.version, 'failed:', err.message);
    process.exit(1); // never start the app on a half-migrated database
  }
}
console.log('schema version now:', db.prepare('PRAGMA user_version').get().user_version);
```

```bash
node migrate.mjs   # first run
node migrate.mjs   # second run does nothing
```

Expected output:

```text
current schema version: 0
applied migration 1
applied migration 2
applied migration 3
schema version now: 3
current schema version: 3
schema version now: 3
```

Real tools do the same thing with more safety (checksums, rollbacks, generated SQL). The commands you will meet:

```bash
npx knex migrate:make add_posts && npx knex migrate:latest   # Knex: write then apply
npx drizzle-kit generate && npx drizzle-kit migrate          # Drizzle: diff schema, then apply
npx prisma migrate dev --name add_posts                      # Prisma in development
npx prisma migrate deploy                                    # Prisma in CI/production (applies only)
```

## Pitfalls

- **Creating a connection or pool per request.** It is slow and exhausts the server's connection limit. Create one pool at startup and import it everywhere.
- **Building SQL with template strings or `+`.** This is SQL injection. Always use placeholders (`$1`, `?`) and pass values as an array or object. For dynamic column or table names, check against an allow list.
- **Running a transaction through `pool.query`.** Each call may use a different connection, so `BEGIN` and `COMMIT` land on different sessions. Use `pool.connect()` and run everything on that one client.
- **Forgetting `client.release()`.** Leaked clients drain the pool until every request hangs waiting. Always release in `finally`.
- **Pool size times instance count exceeding the server limit.** Ten instances with `max: 20` need 200 connections. Compute the total, lower `max`, or add PgBouncer.
- **Unhandled pool `error` events.** An idle client can error (the database restarts) and `pg` emits `error` on the pool. With no listener, the process crashes. Add `pool.on('error', ...)` to log it.
- **N+1 queries behind an ORM.** Looping and querying inside the loop is easy to write and invisible in code review. Use eager loading or joins, and log queries in development to see the real count.
- **Editing an applied migration.** Other environments already ran the old version. Write a new migration instead.

> **Note:** Migrations that lock big tables (adding an index without `CONCURRENTLY` in PostgreSQL, changing a column type) can block your whole app. Test them against production-sized data and prefer the expand-and-contract pattern: add new, migrate data, switch code, then remove old.

## Revision questions

<details>
<summary>Why should a Node server use a connection pool instead of opening a connection for each request?</summary>

Opening a connection costs a network handshake, TLS and authentication, which is slower than most queries, and the database allows only a limited number of connections. A pool reuses a fixed set of open connections, queueing requests when all are busy, which lowers latency and protects the database from being overwhelmed.

</details>

<details>
<summary>What is a parameterised query and what attack does it prevent?</summary>

The SQL text with placeholders (`$1`, `?`) is sent separately from the values, so the database treats values purely as data and never as SQL. This prevents SQL injection, where attacker-controlled input like `' OR '1'='1` would otherwise change the meaning of the query.

</details>

<details>
<summary>With the `pg` library, why does `pool.query('BEGIN')` followed by `pool.query('UPDATE ...')` not give you a transaction?</summary>

Each `pool.query` call may borrow a different connection from the pool, and a transaction belongs to a single connection. To get one, call `pool.connect()`, run `BEGIN`, the statements and `COMMIT` or `ROLLBACK` on that one client, and `release()` it in a `finally` block.

</details>

<details>
<summary>Compare Prisma, Drizzle and Knex in one sentence each.</summary>

Prisma uses a schema file and generated client for strong types and built-in migrations. Drizzle defines schema in TypeScript with a SQL-like API and a small runtime. Knex is a plain query builder with migrations, no models, and manual typing.

</details>

<details>
<summary>What is the N+1 query problem and how do you fix it?</summary>

Loading a list (1 query) and then running one extra query per item to fetch related data (N queries). Fix it with eager loading or a join so related rows come back in one or two queries: `include` in Prisma, `with` in Drizzle, `populate` in Mongoose, or an explicit SQL JOIN.

</details>

<details>
<summary>What does a migration tool track, and why shouldn't you edit a migration that has already been applied?</summary>

It records which versioned schema scripts have run in each database so each runs exactly once, in order. Editing an applied migration means environments that already ran it diverge from those that run the new version, so you add a new migration instead.

</details>

## Related

- [[http-module]] for the server these queries run behind
- [[express-fastify]] for where to create the shared pool in a framework app
- [[security-node]] for SQL injection and other input attacks
- [[auth-node]] for storing users and sessions safely
- [[deploying-node]] for connection limits and migrations in production
- [[backend/databases-relational]] for relational concepts
- [[backend/sql-indexes-queries]] for making queries fast
- [[backend/nosql]] for when MongoDB is the right fit
- [[backend/orm-migrations]] for migration theory
