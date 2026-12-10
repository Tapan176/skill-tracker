---
title: "MongoDB and document modelling"
summary: "How MongoDB stores JSON-like BSON documents, how to choose between embedding and referencing, the main schema design patterns, CRUD operators, index types and multi-document transactions."
parent: null
order: 50
level: intermediate
tags: [mongodb, nosql, document-database, modelling]
updated: 2026-12-09
sources:
  - https://www.mongodb.com/docs/manual/core/data-modeling-introduction/
  - https://www.mongodb.com/docs/manual/crud/
  - https://www.mongodb.com/docs/manual/indexes/
  - https://www.mongodb.com/docs/manual/core/transactions/
  - https://www.mongodb.com/blog/post/building-with-patterns-a-summary
  - https://bsonspec.org/spec.html
---

## TL;DR

**MongoDB** is a **document database**: it stores self-describing, JSON-like records (**BSON** documents) grouped into **collections**, instead of rows in fixed-column tables. The central design skill is deciding what to **embed** inside one document and what to **reference** from another, so that the queries your application runs most often read one document. It has secondary indexes, multi-document ACID transactions (since 4.0 on replica sets, 4.2 on sharded clusters), and an aggregation framework for analytics.

## Explained simply

### The problem, before any jargon

In a classic relational (SQL) database, data is split into many flat tables so that each fact is stored once: customers in one table, orders in another, order lines in a third. To show one order on screen, the database glues those tables back together at read time (a **join**). That is excellent for consistency and ad hoc questions, but it means a single screen can need several tables, every new field means changing a fixed table layout, and spreading those joins across many machines is hard.

**MongoDB** takes the opposite starting point: store each "thing your app shows" as one self-contained record, nested however it naturally looks, so that one read returns everything the screen needs. The skill you need is no longer "what are my entities?" but "what does each screen or API call read, and which single record can answer it?"

### The picture to keep in your head

Think of a filing cabinet of paper sheets.

- Each sheet is a **document**: a set of field names and values, where a value can be a number, a piece of text, a list (an **array**), or another nested set of fields. It looks like JSON. On disk and over the network MongoDB uses **BSON** (binary JSON), which adds types JSON lacks, such as dates, exact decimals and `ObjectId`.
- A drawer of sheets is a **collection** (roughly a table, but sheets in one drawer do not have to share the same fields). The cabinet is the **database**.
- Every sheet has a unique label in its corner, the `_id` field. If you do not give one, the driver creates an **ObjectId**: 12 bytes that start with a timestamp, so they roughly sort by creation time.
- A sheet can hold at most **16 MiB**. Usually that is huge; hitting it means the design is wrong.
- **Embedding** means writing the related data directly on the same sheet (the order lines written on the order). **Referencing** means writing only the label of another sheet ("see customer sheet 42") and fetching it separately, either with a second query or with `$lookup`, MongoDB's join-like step.
- An **index** is the alphabetical tab system on the drawer: without one, finding sheets means flicking through every sheet (a **collection scan**).

The trade-off in one sentence: embedding makes reads one grab and makes updates to that sheet all-or-nothing (a single-document write is always **atomic**), but copies of data must be kept in sync and sheets must not grow forever.

### Step by step: modelling a blog post page

The page shows a post, its author's name, its tags, the latest 3 comments and a comment count. Old comments load on a separate "show all" page.

Decide piece by piece, using four questions: is it read with the post, is it small and bounded, does it change on its own, can it grow without limit?

| Piece | Read with post? | Bounded? | Decision |
| --- | --- | --- | --- |
| Tags | Yes | Yes, a handful | Embed as an array |
| Author name | Yes | One value | Copy just the name and `_id` (an **extended reference**) |
| Full comment history | No, separate page | No, grows forever | Separate `comments` collection, each with `postId` |
| Latest 3 comments | Yes | Yes, exactly 3 | Embed a small copy (the **subset pattern**) |
| Comment count | Yes | One number | Store it and update on write (the **computed pattern**) |

Now trace adding a comment. The post starts with `commentCount: 1` and `recentComments: [bob]`. Each new comment runs one update that increments the count and pushes the comment, sorted newest first, keeping only 3 (`$inc`, then `$push` with `$sort` and `$slice: 3`):

1. eve comments: count becomes 2, array is `[eve, bob]`.
2. sam comments: count becomes 3, array is `[sam, eve, bob]`.
3. kim comments: count becomes 4, array would be `[kim, sam, eve, bob]`, and `$slice: 3` trims it to `[kim, sam, eve]`.

Each update changes one document, so the count and the array can never disagree, with no transaction needed. Each comment is also inserted into the `comments` collection, which has an index on `{ postId: 1, at: -1 }` so the "show all" page reads them newest first without scanning.

The price: if the author changes their name, the copy on old posts stays stale until you update it. Sometimes that is correct (an invoice should keep the name it was issued to); sometimes you run a background update.

### Why unbounded arrays are the classic mistake

If you embedded every comment in the post, a popular post would grow toward the 16 MiB limit, every update would rewrite a large document, and any index on that array would bloat. The rule: embed things that are one-to-one or one-to-few and bounded; reference things that grow without limit or are shared between many parents.

### Indexes and the order of fields

When a query filters and sorts on several fields, a **compound index** covers them in one structure, but field order matters. Follow the **ESR rule**: fields compared with **E**quality first, then the field you **S**ort by, then fields with a **R**ange condition. For "active orders of customer 42, total above 100, newest first", the index is `{ customerId: 1, status: 1, createdAt: -1, total: 1 }`. Check any slow query with `explain("executionStats")`: you want an index scan (`IXSCAN`) and roughly as many documents examined as returned.

### Flexible is not the same as schema-free

MongoDB does not force every document in a collection to share fields, which helps when the shape evolves. But without guard rails you end up with `email`, `Email` and `e_mail` in the same drawer. In production you add **JSON Schema validation** on the collection and a `schemaVersion` field so code can handle old and new shapes.

When a change truly must touch several documents at once (move money from account A to account B), MongoDB has multi-document **transactions** (on replica sets since 4.0, sharded clusters since 4.2). They are slower and limited to 60 seconds by default, so good modelling tries to make most changes single-document.

### How to spot it

- Data looks like nested JSON with arrays inside records, and code calls `insertOne`, `find`, `updateOne` with operators like `$set`, `$inc`, `$push`.
- A design discussion asks "embed or reference?" rather than "which tables?".
- Documents carry copied fields (an author name inside a post) and pre-computed counters.
- A collection has a `schemaVersion` field or a JSON Schema validator.
- Warning signs: arrays that grow forever, many `$lookup` stages in one query (the model is fighting the engine), or `skip` used for deep pagination.

## Core idea

### Documents, collections and BSON

A **document** is an ordered set of key-value pairs, where values can be scalars, arrays or nested documents. A **collection** is a group of documents (roughly a table, but with no enforced shared schema by default). A **database** holds collections.

MongoDB stores documents on disk and sends them over the wire as **BSON** (Binary JSON). BSON adds types JSON lacks: `ObjectId`, `Date`, `Decimal128`, `Int32`/`Int64`, `BinData`, and `Timestamp`. A document may be at most **16 MiB**; larger payloads go in **GridFS**, which chunks files across documents.

Every document has a unique `_id` field (the **primary key**), automatically indexed. If you do not supply one, the driver generates an `ObjectId`: 12 bytes made of a 4-byte timestamp, a 5-byte random value per process, and a 3-byte counter. Because it begins with a timestamp it roughly sorts by creation time.

```json
{
  "_id": { "$oid": "6750a1f2c3d4e5f607182930" },
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "addresses": [
    { "type": "home", "city": "London" },
    { "type": "work", "city": "Cambridge" }
  ],
  "joined": { "$date": "2026-01-15T09:00:00Z" }
}
```

The storage engine is **WiredTiger** (the default since 3.2): document-level concurrency control, B-tree based storage, compression with snappy by default (zstd and zlib available), and a write-ahead **journal** for crash recovery.

### Embed or reference: the central decision

In a relational database you normalise: one fact in one place, joined at query time. In MongoDB you model for the **access pattern**: data that is read together is stored together.

- **Embedding** (denormalising): nest the related data inside the parent document. One read returns everything; updates to the parent and children are atomic (single-document writes are always atomic).
- **Referencing** (normalising): store the child in its own collection with the parent's `_id` (or vice versa). Reads need a second query or a `$lookup` (the aggregation equivalent of a left outer join).

| Factor | Favours embedding | Favours referencing |
| --- | --- | --- |
| Relationship | 1:1, 1:few, "contains" | 1:many large, many:many |
| Read pattern | Always read together | Child read on its own often |
| Growth | Bounded (a few dozen items) | Unbounded (comments, events) |
| Update pattern | Children change with parent | Children change independently |
| Duplication | Acceptable (rarely changes) | Unacceptable (must stay consistent) |
| Atomicity | Need single-document atomic updates | Cross-document is fine |

The classic rule: embed for 1:1 and 1:few; for 1:many use a reference from the "many" side; for many:many use arrays of references on one or both sides. The big anti-pattern is the **unbounded array** (a document that grows without limit toward 16 MiB, hurting every update and every index on that array).

```mermaid
flowchart TD
  A["Do you read the child with the parent?"] -->|No| R["Reference"]
  A -->|Yes| B["Is the child set bounded and small?"]
  B -->|No| R
  B -->|Yes| C["Does the child change independently and often?"]
  C -->|Yes| R
  C -->|No| E["Embed"]
```

### Schema design patterns

MongoDB's "Building with Patterns" series names recurring solutions. The important ones:

| Pattern | Problem | Idea | Example |
| --- | --- | --- | --- |
| **Subset** | Large arrays bloat the working set | Embed only the most useful N items (latest 10 reviews); keep the rest in another collection | Product page with last 10 reviews |
| **Extended reference** | Joins for a few fields | Copy a handful of fields from the referenced doc | Order stores customer name and city, plus `customerId` |
| **Computed** | Repeated expensive calculations | Store the result, update on write or on a schedule | Pre-computed `totalReviews`, `avgRating` |
| **Bucket** | Many tiny documents (time series, IoT) | Group a time window into one document with an array | One doc per sensor per hour |
| **Outlier** | A few documents break the model | Flag them and overflow into extra docs | Celebrity with millions of followers |
| **Attribute** | Many similar sparse fields | Turn them into an array of key-value pairs and index once | Product with varying specs |
| **Polymorphic** | Different shapes in one collection | A `type` field and shared fields | Vehicles: car, truck, bike |
| **Schema versioning** | Evolving schema, no downtime | `schemaVersion` field; code handles old and new | Migrate lazily on read |
| **Approximation** | Exact counts too costly | Update the counter every N events | Page view counters |
| **Tree** (parent, child, ancestors, materialised path) | Hierarchies | Store `parent`, array of `ancestors`, or a path string | Category trees |
| **Document versioning** | Need history | Store revisions in a side collection | Contract revisions |

Mongo is **schema-flexible, not schema-free**. You can enforce structure with **JSON Schema validation** on a collection (`validationLevel`, `validationAction`), which is strongly recommended in production.

### CRUD

CRUD operations are methods on a collection (shown in `mongosh`, the shell).

- **Create**: `insertOne`, `insertMany`.
- **Read**: `find(filter, projection)`, `findOne`, with `sort`, `limit`, `skip`.
- **Update**: `updateOne`, `updateMany`, `replaceOne`, `findOneAndUpdate` (atomic read-modify-write). Updates use **operators**: `$set`, `$unset`, `$inc`, `$push`, `$pull`, `$addToSet`, `$min`, `$max`, `$currentDate`. With `upsert: true` the document is inserted if nothing matches.
- **Delete**: `deleteOne`, `deleteMany`.

Query operators: comparison (`$eq`, `$gt`, `$in`, `$nin`), logical (`$and`, `$or`, `$not`, `$nor`), element (`$exists`, `$type`), array (`$all`, `$elemMatch`, `$size`), evaluation (`$regex`, `$expr`, `$text`), geospatial (`$near`, `$geoWithin`).

A subtle point: on an array of subdocuments, `{ "items.qty": { $gt: 5 }, "items.sku": "A" }` can match different array elements for each condition. Use `$elemMatch` to require both conditions on the same element.

### Indexes

Without an index, MongoDB does a **collection scan** (`COLLSCAN`). Indexes are B-trees, with `_id` always indexed. For the general theory see [[dbms/indexing-structures]]; here are the MongoDB types:

| Index type | What it does | Example |
| --- | --- | --- |
| **Single field** | Ordered on one field | `{ email: 1 }` |
| **Compound** | Ordered on several fields; follows the **ESR rule** (Equality, Sort, Range) | `{ status: 1, createdAt: -1, total: 1 }` |
| **Multikey** | Auto-created when the field is an array; one entry per element | `{ tags: 1 }` |
| **Text** | Tokenised full-text search, stemming, stop words | `{ body: "text" }` |
| **Geospatial** | `2dsphere` (GeoJSON on a sphere), `2d` (flat plane) | `{ location: "2dsphere" }` |
| **Hashed** | Hash of a field; equality only; used for hashed shard keys | `{ userId: "hashed" }` |
| **Wildcard** | Indexes unknown or dynamic field names | `{ "attrs.$**": 1 }` |
| **Partial** | Only documents matching a filter | `{ email: 1 }` where `status: "active"` |
| **Sparse** | Only documents that have the field | Optional field |
| **TTL** | Deletes documents after a time | `expireAfterSeconds: 3600` on a date field |
| **Unique** | Rejects duplicates | `{ email: 1 }, { unique: true }` |
| **Atlas Search / Vector Search** | Lucene-based search and ANN vectors (Atlas, and recent self-managed offerings) | Managed via Atlas |

Use `explain("executionStats")` to check the plan: you want `IXSCAN` and a ratio of `totalDocsExamined` to `nReturned` near 1. A **covered query** is answered entirely from the index (no `FETCH`).

### Transactions and write concern basics

A single-document write is atomic, including nested documents and arrays, which is why good modelling reduces the need for transactions. For multi-document ACID there are **transactions** via sessions: supported on replica sets since 4.0 and on sharded clusters since 4.2. They use snapshot isolation, have a default lifetime limit of 60 seconds (`transactionLifetimeLimitSeconds`), and cost performance, so keep them short.

Durability is controlled by **write concern** and visibility by **read concern**; these are covered in [[mongodb-aggregation-scaling]]. Since MongoDB 5.0 the default write concern is `majority` in most deployments.

## Example

### 1. Modelling a blog post (embed bounded data, reference unbounded)

```javascript
// mongosh
db.posts.insertOne({
  title: "Intro to indexes",
  author: { _id: ObjectId("6750a1f2c3d4e5f607182930"), name: "Ada" }, // extended reference
  tags: ["mongodb", "indexes"],                                       // embedded array, bounded
  recentComments: [                                                   // subset pattern: latest 3
    { user: "bob", text: "Nice", at: new Date() }
  ],
  commentCount: 1,                                                    // computed pattern
  schemaVersion: 2
});

// Full comment history lives in its own collection (unbounded growth)
db.comments.insertOne({ postId: ObjectId("..."), user: "bob", text: "Nice", at: new Date() });
db.comments.createIndex({ postId: 1, at: -1 });

// Add a comment: update the counter and keep only the last 3 embedded, atomically in one document
db.posts.updateOne(
  { title: "Intro to indexes" },
  {
    $inc: { commentCount: 1 },
    $push: { recentComments: { $each: [{ user: "eve", text: "Thanks", at: new Date() }],
                               $sort: { at: -1 }, $slice: 3 } }
  }
);
```

### 2. Compound index and the ESR rule

```javascript
// Query: active orders of one customer, newest first, total above 100
db.orders.find({ customerId: 42, status: "active", total: { $gt: 100 } }).sort({ createdAt: -1 });

// ESR: Equality fields, then Sort field, then Range field
db.orders.createIndex({ customerId: 1, status: 1, createdAt: -1, total: 1 });

db.orders.find({ customerId: 42, status: "active", total: { $gt: 100 } })
  .sort({ createdAt: -1 })
  .explain("executionStats").executionStats;
// Expected: stage IXSCAN, no SORT stage, totalDocsExamined close to nReturned
```

### 3. A multi-document transaction (Node.js driver)

```typescript
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI!); // placeholder, never hard-code credentials
const session = client.startSession();

try {
  await session.withTransaction(async () => {
    const accounts = client.db("bank").collection("accounts");
    // Both updates commit together or not at all; withTransaction retries transient errors
    await accounts.updateOne({ _id: "A", balance: { $gte: 50 } }, { $inc: { balance: -50 } }, { session });
    await accounts.updateOne({ _id: "B" }, { $inc: { balance: 50 } }, { session });
  }, { writeConcern: { w: "majority" } });
} finally {
  await session.endSession();
}
```

### Comparison with a relational design

| Concern | Relational | MongoDB document |
| --- | --- | --- |
| Schema | Fixed, enforced | Flexible, optional validation |
| Joins | First-class | `$lookup`, used sparingly |
| Atomicity | Any rows in a transaction | One document always; multi-doc by transaction |
| Scaling writes | Vertical or manual sharding | Native sharding ([[mongodb-aggregation-scaling]]) |
| Best fit | Many relationships, ad hoc queries | Hierarchical, evolving, read-heavy aggregates |

## Pitfalls

- **Unbounded arrays.** Appending forever (comments, log entries) makes documents huge and rewrites slow. Reference or bucket instead.
- **Using MongoDB as a relational store.** Dozens of `$lookup` stages signal that the model fights the engine; consider [[databases/postgresql]].
- **Skipping validation.** "Schema-free" becomes inconsistent field names and types. Add JSON Schema validation and a `schemaVersion`.
- **Wrong compound index order.** Index `{a:1, b:1}` serves queries on `a` or `a,b`, not on `b` alone. Apply the ESR rule.
- **Unindexed queries and unanchored regex.** Both cause collection scans; a regex that starts with `^prefix` can use an index, a leading wildcard cannot.
- **Using `skip` for deep pagination.** The server still walks the skipped documents. Use range queries on an indexed field (`_id > lastSeen`).
- **Long transactions.** They hold snapshots, raise cache pressure and can abort. Design so one document change is enough where possible.
- **Treating the `_id` ObjectId as secret or strictly ordered.** It is guessable and only roughly time-ordered across machines.

> **Note:** If you hit the 16 MiB document limit, the model is usually wrong, not the limit. Also note that MongoDB's server-side licence is the SSPL (not OSI open source); managed alternatives and compatible APIs exist, but check feature coverage before assuming a drop-in swap.

## Revision questions

<details>
<summary>When would you embed a sub-document instead of referencing it in MongoDB?</summary>

Embed when the data is read together with the parent, the relationship is 1:1 or 1:few, the set is bounded, and it does not change independently. You gain one-read access and single-document atomic updates. Reference when the set is unbounded, shared between parents, updated independently, or queried on its own.

</details>

<details>
<summary>What is the ESR rule for compound indexes?</summary>

Order index keys as Equality fields first, then the Sort field, then Range fields. Equality narrows to a contiguous index range, the sort can then be served in index order without an in-memory sort, and range predicates last avoid breaking sort order.

</details>

<details>
<summary>Is MongoDB ACID? What are the limits of its transactions?</summary>

Single-document operations are always atomic. Multi-document ACID transactions exist (replica sets since 4.0, sharded clusters since 4.2) with snapshot isolation, but they default to a 60 second lifetime, are slower, and cross-shard transactions cost more coordination. Good modelling should keep most operations single-document.

</details>

<details>
<summary>What is the bucket pattern and why use it?</summary>

It groups many small related records, such as sensor readings in an hour, into one document with an array and summary fields. This cuts document count, index size and per-document overhead, and makes range reads cheaper. Keep buckets bounded (fixed time window or max count). For true time-series workloads MongoDB also offers native time series collections.

</details>

<details>
<summary>How do you find out why a MongoDB query is slow?</summary>

Run `explain("executionStats")` and inspect the winning plan. `COLLSCAN`, or `totalDocsExamined` far above `nReturned`, or an in-memory `SORT` stage, indicates a missing or badly ordered index. Also check the profiler (`db.setProfilingLevel`) and Atlas Performance Advisor for slow query logs.

</details>

<details>
<summary>What is a multikey index and what is its limitation?</summary>

It is an index on an array field that creates one entry per array element, so queries on elements can use it. Limitation: in a compound index at most one indexed field per document may be an array, and big arrays make the index large.

</details>

## Related

- [[mongodb-aggregation-scaling]] for pipelines, replica sets, concerns and sharding
- [[backend/nosql]] for the overview of all NoSQL families
- [[databases/choosing-a-database]] for deciding whether a document store fits
- [[dbms/indexing-structures]] for B-tree internals behind these indexes
- [[backend/transactions-isolation]] for isolation levels and snapshot isolation
- [[databases/dynamodb]] for another document-style store with a very different model
- [[databases/postgres-indexes-and-json]] for the JSONB alternative inside Postgres
