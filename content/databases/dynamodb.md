---
title: "Amazon DynamoDB"
summary: "Managed key-value and document database with single-digit-millisecond latency at any scale: partition and sort keys, GSI and LSI, single-table design, capacity modes, hot partitions, streams, transactions and conditional writes."
parent: null
order: 70
level: advanced
tags: [dynamodb, aws, nosql, key-value]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html
  - https://www.usenix.org/conference/atc22/presentation/elhemali
---

## TL;DR

**Amazon DynamoDB** is a fully managed AWS database where every item is found by its **primary key** (partition key, optionally plus sort key). It scales horizontally with predictable single-digit-millisecond latency, but it only answers questions you designed keys and indexes for. You plan access patterns up front, choose provisioned or on-demand capacity, and avoid **hot partitions**.

## Explained simply

### The problem, before any jargon

A shopping site with millions of customers needs to fetch "customer 42's profile" or "customer 42's December orders" in a few milliseconds, whether it has a thousand customers or a hundred million, and whether traffic is quiet or it is Black Friday. A traditional SQL database can answer almost any question you think of later, but as it grows you must manage bigger servers, read replicas and eventually splitting data across machines by hand.

**Amazon DynamoDB** is AWS's answer for the case where you know your questions in advance. It is a fully managed database: there are no servers for you to run. It spreads data across many machines automatically and keeps latency in the single-digit milliseconds at any size. The catch is strict: it only answers questions that you built keys and indexes for. You design from the list of **access patterns** (the exact reads and writes your app performs), not from the entities.

### The picture to keep in your head

Think of a huge wall of lockers.

- The whole wall is a **table**. Each thing stored in it is an **item** (a record), made of **attributes** (name and value pairs). An item can be at most **400 KB**.
- The **partition key** is the locker number. DynamoDB hashes it to choose which physical storage unit, called a **partition**, holds the item, so it can open the right locker instantly.
- Inside a locker you keep folders sorted by a second label, the **sort key**. Partition key plus sort key together form the **primary key**. All items sharing a partition key are an **item collection**, and because they are sorted you can grab a range quickly ("all folders starting with ORDER#2026-12").
- You cannot ask the wall "which lockers contain a red item?". For a different question you build a second wall organised by colour that is kept in sync a moment later. That is a **global secondary index (GSI)**: a copy of chosen attributes under a different key. A **local secondary index (LSI)** keeps the same locker number but sorts folders differently, and must be created with the table.
- If everybody queues at one locker, it gets crowded no matter how many lockers exist. That is a **hot partition**.
- You pay either for the number of locker visits you reserve each second (**provisioned capacity**) or per visit (**on-demand**).

Where the analogy breaks: a single physical partition holds many locker numbers, and DynamoDB splits busy partitions automatically. What it cannot split is one single locker number that is too busy.

### Step by step: a customer and their orders in one query

Using one table with generic key names `PK` and `SK`, and prefixes that say what each item is:

| PK | SK | Attributes |
| --- | --- | --- |
| `CUSTOMER#42` | `PROFILE` | name, email |
| `CUSTOMER#42` | `ORDER#2026-12-01#9001` | total, status |
| `CUSTOMER#42` | `ORDER#2026-12-03#9002` | total, status |

1. **Access pattern:** "show customer 42's December 2026 orders".
2. **Request:** a `Query` with `PK = "CUSTOMER#42" AND begins_with(SK, "ORDER#2026-12")`.
3. **Locate:** DynamoDB hashes `CUSTOMER#42`, goes straight to its partition, and jumps to the sorted range starting with `ORDER#2026-12`.
4. **Result:** the two orders, in sort-key order (9001 then 9002). The `PROFILE` item is skipped because its sort key does not match.
5. **Variation:** `begins_with(SK, "ORDER#")` returns all orders; querying `PK = "CUSTOMER#42"` with no condition returns the profile and all orders in one round trip.

Storing several entity types in one table so that related items share a partition is called **single-table design**. It replaces the join a SQL database would do. It is a technique, not a rule; simple apps often use several tables.

A `Scan`, by contrast, reads the whole table and you pay for everything read, even if a filter then discards most of it. In a request path, a scan is a design smell.

### Step by step: what reads and writes cost

Capacity is measured in units:

- One **read capacity unit (RCU)** = one strongly consistent read per second of an item up to **4 KB**. An eventually consistent read (the default, which may be a moment out of date) costs half. A transactional read costs double.
- One **write capacity unit (WCU)** = one write per second of an item up to **1 KB**. Transactional writes cost double.

Round the item size up to the next whole unit:

| Operation | Item size | Units per operation |
| --- | --- | --- |
| Strong read | 9 KB | ceil(9 ÷ 4) = 3 RCU |
| Eventually consistent read | 9 KB | 1.5 RCU |
| Eventually consistent read | 6 KB | ceil(6 ÷ 4) = 2, halved = 1 RCU |
| Write | 1.5 KB | ceil(1.5 ÷ 1) = 2 WCU |
| Write | 2.5 KB | 3 WCU |

So 500 eventually consistent reads per second of 6 KB items need 500 RCU, and 100 writes per second of 1.5 KB items need 200 WCU.

One more limit decides real-world performance: a single partition sustains roughly **3,000 RCU and 1,000 WCU** per second. If one key receives 2,000 writes per second, it throttles even if the table has spare capacity. The fixes are a partition key with many distinct values (user id, not status or date), splitting a hot key into shards with a suffix (`SCORE#1` to `SCORE#7`), caching reads, or buffering writes through a queue.

### Safe updates: conditional writes and transactions

Two clients reading the same balance and both writing back can lose an update. DynamoDB prevents this with a **condition expression**: "subtract 50 only if `version = 3` and `balance >= 50`". The first writer succeeds and bumps the version to 4; the second fails with `ConditionalCheckFailedException`, re-reads and retries. This is **optimistic locking**. The same trick with `attribute_not_exists(PK)` enforces uniqueness. When several items must change together ("create order and decrement stock"), `TransactWriteItems` makes up to 100 changes all-or-nothing, at double the capacity cost.

### The extras in one line each

- **TTL**: mark an expiry time and DynamoDB deletes the item in the background (not instantly, so filter expired items if it matters).
- **Streams**: a 24-hour change log of every insert, update and delete, usually processed by AWS Lambda.
- **Global tables**: copies in several AWS Regions, each accepting writes.

### How to spot it

- A design that starts with a list of access patterns and then derives `PK`, `SK` and GSIs.
- Keys with type prefixes such as `CUSTOMER#42` and `ORDER#2026-12-01#9001`.
- Errors named `ProvisionedThroughputExceededException` (throttling) or `ConditionalCheckFailedException` (a lost optimistic-locking race).
- Code that uses `Query` with `begins_with` or `BETWEEN` on the sort key.
- Warning signs: `Scan` in an API handler, a partition key like `status` or a date, or items close to 400 KB (store large blobs in S3 and keep a pointer).
- Limits and prices change; confirm current quotas in AWS documentation before designing around them.

## Core idea

### Data model

- **Table**: a collection of items. No fixed schema except the key attributes.
- **Item**: one record, a set of **attributes** (name and value). Maximum item size is **400 KB**, including attribute names.
- **Primary key**: either a **simple key** (partition key only) or a **composite key** (partition key plus **sort key**).
- **Partition key** (also called hash key): hashed to pick the physical **partition** (storage and throughput unit) holding the item.
- **Sort key** (range key): orders items that share a partition key, enabling range queries such as `begins_with` or `BETWEEN`. All items with one partition key are an **item collection**.
- Types: string, number, binary, boolean, null, list, map, and sets of string, number or binary.

DynamoDB's design descends from the Dynamo paper (2007) but the service today is a different system (USENIX ATC 2022 paper), using Multi-Paxos for leader-based replication across three Availability Zones per partition. Reads are **eventually consistent** by default; you can ask for a **strongly consistent** read of the leader at double the cost (not available on global secondary indexes).

### Reading: Query, Scan, GetItem

| Operation | What it does | Cost |
| --- | --- | --- |
| `GetItem` | Fetch one item by full primary key | Cheapest, exact |
| `BatchGetItem` | Up to 100 items across keys | Several GetItems in one call |
| `Query` | All items with a partition key, optionally filtered by sort key condition; returns up to 1 MB per page | Reads only the matching range |
| `Scan` | Reads the whole table (or index), up to 1 MB per page | Reads everything; filters apply after reading and you still pay for what was read |

`Query` is the workhorse. A `FilterExpression` on a Query removes items after they are read, so it saves bandwidth, not capacity. Use `Limit` and the returned `LastEvaluatedKey` to paginate.

### Writing

`PutItem` (replace), `UpdateItem` (change attributes with an **update expression**, creates the item if missing), `DeleteItem`, and `BatchWriteItem` (up to 25 puts or deletes, not atomic, and some items may come back unprocessed that you must retry). **Conditional writes** add a `ConditionExpression`; the write fails with `ConditionalCheckFailedException` unless the condition holds. This is compare-and-set, the basis of optimistic locking:

```text
UpdateItem  Key={pk:"ACC#7"}  
  UpdateExpression: SET balance = balance - :amt, version = version + :one
  ConditionExpression: version = :expected AND balance >= :amt
```

**Atomic counters** use `SET n = n + :one` (not idempotent on retry; use conditions or a transaction when exact counts matter).

### Capacity: provisioned vs on-demand

DynamoDB measures throughput in units:

- **Read capacity unit (RCU)**: one strongly consistent read per second of an item up to **4 KB**; an eventually consistent read costs half; a transactional read costs double.
- **Write capacity unit (WCU)**: one write per second of an item up to **1 KB**; a transactional write costs double.

Worked example: reading a 9 KB item strongly consistent costs ceil(9/4) = 3 RCU. Writing a 2.5 KB item costs 3 WCU.

| Mode | How you pay | Best for | Watch out for |
| --- | --- | --- | --- |
| **Provisioned** | Set RCU and WCU (optionally with auto scaling); billed per hour whether used or not | Steady, predictable traffic; cheapest per request at high utilisation | Throttling (`ProvisionedThroughputExceededException`) if you under-provision |
| **On-demand** | Pay per request, no capacity planning | New, spiky or unknown traffic | Higher unit price; new tables can instantly serve a high baseline but sudden extreme spikes can still throttle; max throughput per table is a configurable quota |

You can switch modes with limits on frequency (check current docs). The table classes **Standard** and **Standard-IA** (infrequent access) trade storage price and request price.

### Partitions, adaptive capacity and hot keys

Behind the scenes a table is split into partitions by key hash. A single partition can sustain roughly **3,000 RCU and 1,000 WCU** per second (a partition-level limit), and it also holds about 10 GB before splitting. Table throughput only scales if traffic spreads over many partition key values. **Adaptive capacity** and **split for heat** rebalance and split hot partitions automatically, which hides much of the old problem, but a single key that exceeds the per-partition limit still throttles: DynamoDB cannot split one key.

Fixes for **hot partitions** (hot keys):

- Choose a high-cardinality partition key (user id, device id), not status or date.
- **Write sharding**: append a random or calculated suffix (`SCORE#7`, `SCORE#3`) and read all shards in parallel.
- Cache reads with **DAX** (DynamoDB Accelerator, an in-memory cache API-compatible with DynamoDB) or ElastiCache (see [[backend/caching]]).
- Buffer writes through a queue (see [[backend/message-queues]]) and aggregate.

### Secondary indexes

| | **GSI** (global secondary index) | **LSI** (local secondary index) |
| --- | --- | --- |
| Key | Any partition key and optional sort key | Same partition key as the table, different sort key |
| Created | Any time | Only at table creation |
| Consistency | Eventually consistent only | Strong or eventual |
| Capacity | Own provisioned throughput (provisioned mode) | Shares the table's |
| Limit | Default quota 20 per table | 5 per table; item collection capped at 10 GB |
| Storage | Separate partitions; writes propagate asynchronously | Co-located with table partition |

An index has a **projection**: `KEYS_ONLY`, `INCLUDE` (chosen attributes) or `ALL`. Project only what the query needs, since every projected attribute costs storage and write capacity. A **sparse index** (items that lack the index key attribute are not indexed) is a clever way to index a small subset, for example only open orders. If a GSI is throttled for writes, writes to the base table can also be throttled.

### Single-table design

Relational thinking puts each entity in its own table. In DynamoDB there are no joins, so related entities that are read together are stored in **one table** and one partition, with generic key names (`PK`, `SK`) and prefixes that encode the entity type. This is **single-table design**: one `Query` on the partition key returns a customer and all their orders in a single round trip.

```mermaid
flowchart LR
  T["Table: shop"] --> P1["Partition PK = CUSTOMER 42"]
  P1 --> I1["SK = PROFILE: name, email"]
  P1 --> I2["SK = ORDER 9001: total, status"]
  P1 --> I3["SK = ORDER 9002: total, status"]
  T --> G["GSI1: PK = ORDER id, SK = CUSTOMER id"]
```

| PK | SK | Attributes |
| --- | --- | --- |
| `CUSTOMER#42` | `PROFILE` | name, email |
| `CUSTOMER#42` | `ORDER#2026-12-01#9001` | total, status |
| `CUSTOMER#42` | `ORDER#2026-12-03#9002` | total, status |
| `ORDER#9001` (via GSI1) | `ITEM#1` | sku, qty |

Pros: fewer round trips, one table to operate, transactions across entities. Cons: hard to understand and change, awkward analytics, poor tool support. Many teams use multiple tables when access patterns are simple, and AWS guidance says single-table is a technique, not a rule. The method is: list access patterns, then derive keys and GSIs; never the other way round.

### Transactions

`TransactWriteItems` and `TransactGetItems` give **ACID transactions** across items and tables in one Region, up to **100 items** and 4 MB per request. They are all-or-nothing, can include condition checks, and consume 2x capacity. Idempotency is supported with a client request token. Use them for things like "create order and decrement stock", not as a default for every write. Conflicting concurrent transactions on the same item fail with `TransactionCanceledException`.

### TTL, streams and global tables

- **TTL**: designate an attribute with an epoch-seconds expiry; DynamoDB deletes expired items in the background at no write cost (typically within days of expiry, so filter expired items in reads if exactness matters).
- **DynamoDB Streams**: an ordered, per-item change log (insert, modify, remove) kept for 24 hours, with a choice of stream view (keys only, new image, old image, both). Typically consumed by AWS Lambda (see [[devops/serverless-lambda]]) for materialised views, search indexing or event publishing. **Kinesis Data Streams for DynamoDB** is an alternative with longer retention and more consumers.
- **Global tables**: multi-Region, multi-active replication; each Region accepts writes and conflicts resolve by last-writer-wins on timestamp. AWS has also introduced a multi-Region strong consistency mode; check the current docs for availability.
- **Backups**: on-demand backups and **point-in-time recovery** (restore to any second in the last 35 days, if enabled). **PartiQL** offers SQL-like syntax over the same operations; it does not add joins.

### Choosing a pattern

```mermaid
flowchart TD
  A["Know all access patterns?"] -->|"no"| B["Consider a relational DB"]
  A -->|"yes"| C["Key lookups and ranges by one dimension?"]
  C -->|"yes"| D["Table with PK and SK"]
  C -->|"also other dimensions"| E["Add GSIs per extra pattern"]
  E --> F["Need atomic multi-item change?"]
  F -->|"yes"| G["TransactWriteItems"]
  F -->|"no"| H["Conditional writes"]
```

## Example

### 1. Create a table and query by range (AWS CLI)

```bash
aws dynamodb create-table \
  --table-name AppData \
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

aws dynamodb query --table-name AppData \
  --key-condition-expression "PK = :pk AND begins_with(SK, :p)" \
  --expression-attribute-values '{":pk":{"S":"CUSTOMER#42"},":p":{"S":"ORDER#2026-12"}}'
# Expected: all December 2026 orders for customer 42, sorted by SK ascending.
```

### 2. Optimistic locking with boto3

```python
import boto3
from botocore.exceptions import ClientError

table = boto3.resource("dynamodb").Table("AppData")

def withdraw(acc_id: str, amount: int, expected_version: int) -> bool:
    try:
        table.update_item(
            Key={"PK": f"ACC#{acc_id}", "SK": "BALANCE"},
            UpdateExpression="SET balance = balance - :a, version = version + :one",
            ConditionExpression="version = :v AND balance >= :a",
            ExpressionAttributeValues={":a": amount, ":one": 1, ":v": expected_version},
        )
        return True
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False  # someone else changed it, or insufficient funds: re-read and retry
        raise
```

### 3. Capacity calculation (illustrative numbers)

```text
Workload: 500 reads/s of 6 KB items (eventually consistent), 100 writes/s of 1.5 KB items.
Reads : ceil(6/4)=2 RCU per strong read -> 1 RCU eventually consistent -> 500 x 1 = 500 RCU
Writes: ceil(1.5/1)=2 WCU per write    -> 100 x 2 = 200 WCU
If one partition key takes 2,000 of the writes/s it would exceed ~1,000 WCU per partition: shard that key.
```

### 4. Transaction: create order and decrement stock

```python
client = boto3.client("dynamodb")
client.transact_write_items(TransactItems=[
  {"Put": {"TableName": "AppData",
           "Item": {"PK": {"S": "CUSTOMER#42"}, "SK": {"S": "ORDER#9003"}},
           "ConditionExpression": "attribute_not_exists(PK)"}},
  {"Update": {"TableName": "AppData",
              "Key": {"PK": {"S": "SKU#A1"}, "SK": {"S": "STOCK"}},
              "UpdateExpression": "SET qty = qty - :one",
              "ConditionExpression": "qty >= :one",
              "ExpressionAttributeValues": {":one": {"N": "1"}}}},
])  # both succeed or both fail
```

## Pitfalls

- **Designing the schema before the access patterns.** Unlike SQL you cannot add arbitrary queries later without a new index or table.
- **Low-cardinality partition keys** (status, country, date) create hot partitions and throttling.
- **Using Scan in the request path.** It reads and bills the whole table; use a GSI or redesign keys.
- **Assuming FilterExpression saves cost.** Filters apply after reads; you still pay for scanned data and the 1 MB page limit applies before filtering.
- **Ignoring GSI consistency and throttling.** GSIs are eventually consistent, and an under-provisioned GSI can throttle base table writes.
- **Large items and hot attributes.** Items near 400 KB are expensive; store big blobs in S3 and keep a pointer.
- **Unbounded item collections with LSIs.** The 10 GB limit per partition key value blocks writes when exceeded.
- **Non-idempotent retries.** Increments and transaction retries can double-apply; use condition expressions or client request tokens.
- **Forgetting TTL delay and Streams retention.** Expired items may still be returned for a while, and stream records vanish after 24 hours.

> **Note:** Quotas and prices change. Always confirm limits (item size 400 KB, transaction size 100 items, GSIs per table) in the current Service Quotas page before designing around them.

## Revision questions

<details>
<summary>What makes a good DynamoDB partition key and what happens with a bad one?</summary>

A good key has high cardinality and evenly distributed access (user id, device id), so load spreads over many partitions. A bad one (status, a single date, a celebrity user) concentrates traffic on one partition, hitting the per-partition limit of about 1,000 WCU or 3,000 RCU and causing throttling despite spare table capacity.

</details>

<details>
<summary>Explain GSI versus LSI.</summary>

A GSI has its own partition and sort key, can be added any time, is eventually consistent and has separate throughput. An LSI shares the table's partition key with an alternative sort key, must be defined at creation, supports strongly consistent reads, shares table capacity and limits an item collection to 10 GB.

</details>

<details>
<summary>How do you calculate the RCU for reading a 9 KB item with strong consistency, and what changes for eventual consistency?</summary>

One RCU covers 4 KB, so ceil(9/4) = 3 RCU for a strongly consistent read. An eventually consistent read costs half, 1.5 RCU; a transactional read costs double, 6 RCU.

</details>

<details>
<summary>When would you choose on-demand over provisioned capacity?</summary>

On-demand suits unknown, spiky or new workloads where you want no capacity planning and accept a higher per-request price. Provisioned (with auto scaling or reserved capacity) is cheaper for steady, predictable traffic with high utilisation.

</details>

<details>
<summary>What is single-table design and what are its drawbacks?</summary>

Storing several entity types in one table with generic PK and SK values so related items share a partition and can be fetched with one Query. Drawbacks: harder to read and evolve, hard ad-hoc analytics and migrations, and the design is tightly bound to known access patterns.

</details>

<details>
<summary>How do you implement optimistic concurrency or a unique constraint in DynamoDB?</summary>

Use a conditional write: a version attribute in a ConditionExpression for optimistic locking, or attribute_not_exists(PK) on PutItem for uniqueness. On ConditionalCheckFailedException, re-read and retry or report the conflict. For multi-item invariants use TransactWriteItems.

</details>

## Related

- [[databases/choosing-a-database]] for where DynamoDB fits against other engines
- [[databases/cassandra]] for the Dynamo-inspired open-source relative
- [[backend/nosql]] for the NoSQL families overview
- [[devops/serverless-lambda]] for Streams plus Lambda patterns
- [[system-design/sharding-partitioning]] for partition key selection theory
- [[system-design/consistency-models]] for eventual and strong consistency
- [[backend/caching]] for DAX style read caching
