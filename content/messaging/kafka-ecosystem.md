---
title: "Kafka Connect, Streams and Schema Registry"
summary: "The tools around the Kafka broker: Connect and Debezium for moving data in and out, Kafka Streams and ksqlDB for processing, Schema Registry with Avro, Protobuf and JSON Schema compatibility modes, plus managed Kafka and Redpanda."
parent: kafka
order: 30
level: advanced
tags: [kafka, kafka-connect, kafka-streams, schema-registry]
updated: 2026-12-08
sources:
  - https://kafka.apache.org/documentation/#connect
  - https://kafka.apache.org/documentation/streams/
  - https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
  - https://debezium.io/documentation/reference/stable/
  - https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html
  - https://docs.redpanda.com/
---

## TL;DR

The Kafka broker only stores and serves bytes. Around it sits an ecosystem: **Kafka Connect** moves data between Kafka and other systems with configuration instead of code (including **Debezium** for change data capture from databases), **Kafka Streams** and **ksqlDB** process streams, and a **Schema Registry** stores versioned schemas (Avro, Protobuf, JSON Schema) and enforces compatibility so producers and consumers can evolve independently. You can run all of it yourself or buy it managed (Confluent Cloud, Amazon MSK, Aiven and others), and Redpanda offers a Kafka-API-compatible alternative broker.

## Core idea

### The map

```mermaid
flowchart LR
  DB1[("Source DB")] -->|"Debezium source connector"| K["Kafka cluster"]
  APP["Producer apps"] --> K
  K -->|"Streams app or ksqlDB"| K
  K -->|"Sink connector"| DW[("Warehouse or search")]
  K --> CON["Consumer apps"]
  SR["Schema Registry"] -.-> APP
  SR -.-> CON
  SR -.-> K
```

### Kafka Connect

**Kafka Connect** is a framework, shipped with Apache Kafka, for running reusable **connectors** that stream data into Kafka (**source connectors**) or out of Kafka (**sink connectors**). You do not write a consumer loop; you POST a JSON config to a REST API.

Vocabulary:

- **Worker**: a JVM process that runs connectors. Workers form a cluster in **distributed mode** (the production mode: config, offsets and status stored in Kafka topics, tasks rebalanced when workers join or leave) or run alone in **standalone mode** (single process, offsets in a local file, for development).
- **Connector**: the logical job ("copy table orders to topic db.orders"). It decides how to split work into tasks.
- **Task**: the unit of parallelism that actually moves data. `tasks.max` caps how many tasks a connector gets.
- **Converter**: serialises record keys and values between Connect's internal data model and bytes on the topic (`JsonConverter`, `AvroConverter`, `ProtobufConverter`, `StringConverter`).
- **Single Message Transform (SMT)**: a small stateless per-record modification in the pipeline (rename a field, route to a topic by field, mask a column, unwrap an envelope). Not for joins or aggregation; use Streams for that.
- **Dead letter queue (DLQ)**: for sink connectors, `errors.tolerance=all` with `errors.deadletterqueue.topic.name` sends records that fail conversion or transform to a side topic instead of killing the task.

Delivery semantics: sink connectors are at-least-once by default (offset committed after writing), so sinks should be idempotent (upserts). Exactly-once for source connectors has been supported since Kafka 3.3 (KIP-618) when the connector implements it, and some sinks achieve it by committing offsets atomically with data in the target.

Types of connector worth knowing:

| Kind | Examples | What it does |
| --- | --- | --- |
| Database CDC source | Debezium (PostgreSQL, MySQL, SQL Server, Oracle, MongoDB) | Reads the database transaction log and emits row-level change events |
| Database polling source | JDBC source | Queries tables by timestamp or incrementing column; simple but misses deletes and adds load |
| Object store sink | S3, GCS, Azure Blob sinks | Writes time-partitioned Parquet, Avro or JSON files |
| Warehouse and analytics sink | Snowflake, BigQuery, ClickHouse | Loads topics as tables |
| Search sink | Elasticsearch or OpenSearch sink | Indexes documents, usually upserting by key |
| Database sink | JDBC sink | Inserts or upserts records into relational tables |
| File and misc source | Spooldir, MQTT, RabbitMQ, SQS | Bridges other systems, including [[rabbitmq]] and [[amazon-sqs]] |
| Mirror | MirrorMaker 2 (built on Connect) | Replicates topics and consumer offsets across clusters |

A connector config is just JSON:

```bash
curl -s -X POST http://connect:8083/connectors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "orders-sink",
    "config": {
      "connector.class": "io.confluent.connect.s3.S3SinkConnector",
      "topics": "orders",
      "tasks.max": "2",
      "s3.bucket.name": "my-orders-archive",
      "format.class": "io.confluent.connect.s3.format.parquet.ParquetFormat",
      "flush.size": "1000",
      "key.converter": "org.apache.kafka.connect.storage.StringConverter",
      "value.converter": "io.confluent.connect.avro.AvroConverter",
      "value.converter.schema.registry.url": "http://schema-registry:8081"
    }
  }'
```

### Change data capture and Debezium

**Change data capture (CDC)** means turning database changes into a stream of events. **Debezium** is the standard open-source CDC platform; its connectors run on Kafka Connect and read the database's own log: the PostgreSQL **write-ahead log** via logical decoding (a **replication slot** with the `pgoutput` plugin), the MySQL **binlog**, the SQL Server CDC tables, the Oracle redo log (LogMiner or XStream), and the MongoDB oplog or change streams.

Each change becomes an event with an envelope like:

```json
{
  "before": { "id": 42, "status": "NEW" },
  "after":  { "id": 42, "status": "PAID" },
  "source": { "db": "shop", "table": "orders", "lsn": 23456789, "ts_ms": 1765200000000 },
  "op": "u",
  "ts_ms": 1765200000123
}
```

`op` is `c` (create), `u` (update), `d` (delete), `r` (snapshot read). On first start Debezium takes a consistent **snapshot** of existing rows, then switches to streaming the log.

Why CDC matters:

- It is the cleanest implementation of the **transactional outbox** from [[messaging-patterns]]: write to an `outbox` table in the same transaction as business data, and let Debezium (with its Outbox Event Router SMT) publish rows to Kafka. This avoids the dual-write problem without polling.
- It feeds search indexes, caches and warehouses without touching application code.
- Ordering is per primary key (the table's key is the Kafka record key), matching Kafka's per-partition order.

Operational hazards: an inactive PostgreSQL replication slot retains WAL and can fill the primary's disk; schema changes in the source must flow to consumers (see Schema Registry); initial snapshots of huge tables are slow; deletes produce a tombstone (null-value record) after the delete event for compacted topics.

### Kafka Streams

**Kafka Streams** is a Java/Scala **library** (not a cluster): your application embeds it, reads topics, processes, writes topics. Scaling means running more copies of the same app with the same `application.id`; they form a consumer group and split partitions. It needs no separate processing cluster.

Core abstractions:

- **KStream**: an unbounded sequence of independent events (each record is an insert).
- **KTable**: a changelog view where the latest value per key wins (an update stream seen as a table). Backed by a compacted topic.
- **GlobalKTable**: a table fully replicated to every instance, good for small lookup data and joins without co-partitioning.
- **State store**: local embedded key-value store (RocksDB by default, or in-memory) for aggregations and joins, with changes replicated to a **changelog topic** so state can be rebuilt after failure. **Standby replicas** keep warm copies for fast failover.
- **Windows**: group by time. **Tumbling** (fixed, non-overlapping), **hopping** (fixed, overlapping), **sliding** (event-time distance based), **session** (activity bursts separated by an inactivity gap).
- **Joins**: stream-stream (windowed), stream-table, table-table, plus foreign-key table joins.
- **Processor API**: low-level custom nodes and punctuators when the DSL is too limited.

Exactly-once processing inside Streams is one config line (`processing.guarantee=exactly_once_v2`), covered in [[kafka-exactly-once]].

Streams versus the alternatives:

| Engine | Deployment | Strengths | Trade-offs |
| --- | --- | --- | --- |
| Kafka Streams | Library in your app (JVM) | No extra cluster, Kafka-native EOS, simple ops | Kafka-to-Kafka only, JVM only |
| ksqlDB | Server cluster, SQL | Fast to prototype, push and pull queries | Another service to run; Confluent-licensed (Confluent Community License) |
| Apache Flink | Separate cluster, Java/Python/SQL | Rich event-time and batch+stream, many sources and sinks, large state | More operational weight |
| Spark Structured Streaming | Spark cluster | Unified with batch analytics | Micro-batch latency model |
| Plain consumer app | Your code | Total control | You build state, windows and recovery yourself |

**ksqlDB** is a streaming database layer with SQL syntax over Kafka topics:

```sql
CREATE STREAM orders (id VARCHAR KEY, user_id VARCHAR, amount DOUBLE)
  WITH (kafka_topic='orders', value_format='AVRO');

CREATE TABLE spend_per_user_hour AS
  SELECT user_id, SUM(amount) AS total
  FROM orders WINDOW TUMBLING (SIZE 1 HOUR)
  GROUP BY user_id EMIT CHANGES;
```

Check the current status and licence of ksqlDB before betting a product on it; much recent Confluent investment has gone into Flink.

### Schema Registry

Topics hold bytes, so producers and consumers need a shared agreement on structure. A **schema** describes fields and types. A **Schema Registry** is a service (Confluent Schema Registry is the reference, with API-compatible alternatives such as Apicurio and Redpanda's built-in registry) that stores schemas under a **subject** (by default `<topic>-value` and `<topic>-key`) with a numbered **version** and a global **schema ID**.

Wire format when using the Confluent serialisers: one **magic byte** (0), a 4-byte schema ID, then the payload. The consumer reads the ID, fetches and caches the schema, and decodes. Messages stay small because only the ID, not the schema, travels with each record.

Serialisation formats compared:

| Format | Encoding | Schema evolution | Size and speed | Notes |
| --- | --- | --- | --- | --- |
| **Avro** | Compact binary, no field tags; needs the writer schema to decode | Strong: reader and writer schemas are resolved by field name, defaults fill gaps | Small, fast | Long-standing Kafka default, schema in JSON, good with Connect |
| **Protobuf** | Binary with numbered field tags | Strong: add fields with new numbers, never reuse numbers | Small, fast | Good fit if services already use gRPC (see [[networking/grpc-protobuf]]) |
| **JSON Schema** | Text JSON validated against a schema | Weaker, optional fields behave loosely | Large, slower | Human-readable, easy debugging |
| Plain JSON (no schema) | Text | None enforced | Large | Fast to start, drifts silently |
| MessagePack, CBOR | Binary schemaless | None enforced | Small | No registry integration by default |

### Compatibility modes

The registry rejects a new schema version that violates the subject's **compatibility** setting. The modes:

| Mode | Rule | Allowed changes (Avro style) | Upgrade order |
| --- | --- | --- | --- |
| `BACKWARD` (default) | New schema can read data written with the previous version | Delete fields, add fields with defaults | Upgrade consumers first |
| `BACKWARD_TRANSITIVE` | New schema can read data of all earlier versions | Same, checked against all versions | Consumers first |
| `FORWARD` | Previous schema can read data written with the new version | Add fields, delete fields that had defaults | Upgrade producers first |
| `FORWARD_TRANSITIVE` | All earlier schemas can read new data | Same across all versions | Producers first |
| `FULL` | Both backward and forward with the previous version | Add or delete only fields that have defaults | Any order |
| `FULL_TRANSITIVE` | Both directions against all versions | Same across history | Any order |
| `NONE` | No checks | Anything | Coordinate manually |

Rules of thumb:

- Always give new fields a default so old data and old readers keep working.
- Never change a field's type incompatibly or reuse a Protobuf field number.
- Renaming is a delete plus an add; use Avro `aliases` or add the new field and dual-write.
- For topics replayed from the beginning (event sourcing, see [[event-driven-architecture]]), prefer transitive modes, because a consumer must read every historical version.

### Managed Kafka and alternatives

| Option | What you get | Notes (as of December 2026, check current docs) |
| --- | --- | --- |
| Self-managed Apache Kafka | Full control; KRaft mode only in 4.x, no ZooKeeper | You run upgrades, rebalancing, monitoring, security |
| **Confluent Cloud** | Fully managed Kafka plus Connect, Schema Registry, Flink, governance | Usage-based billing; cluster types of different capacity |
| **Confluent Platform** | Self-managed enterprise distribution | Licensed features such as tiered storage and RBAC |
| **Amazon MSK** | Managed brokers on AWS, in provisioned (Standard, Express brokers) and serverless flavours, plus MSK Connect | You still design partitions and clients; pairs with IAM auth; see also [[choosing-a-broker]] |
| Aiven, Redpanda Cloud, Azure Event Hubs (Kafka endpoint), Google Managed Service for Apache Kafka | Other managed offerings | Event Hubs speaks the Kafka protocol but is not Kafka and lacks some features |
| **Redpanda** | A C++ broker implementing the Kafka API, single binary, built-in schema registry and HTTP proxy, Raft replication | Drop-in for many clients; check feature parity for transactions, Connect and tooling; licensed under BSL for core |
| **Apache Pulsar** | Different protocol, separates compute (brokers) from storage (BookKeeper) | Not Kafka compatible by default; see [[choosing-a-broker]] |

## Explained simply

Think of Kafka as a postal sorting hall that accepts sealed boxes and keeps copies in numbered shelves. Kafka Connect is the set of delivery trucks with standard routes: a truck picks up boxes from a factory (source) or drops them at a warehouse (sink), and you only fill out a route form. Debezium is a truck that does not wait for the factory to send boxes: it watches the factory's own diary of changes and mails a note for every line written. Kafka Streams is a sorting clerk inside your own business who reads boxes, stamps or totals them, and puts the result on another shelf. The Schema Registry is the catalogue that says, "box type 7 has fields a, b, c", with a rule that a new catalogue edition may not break people holding the old edition.

## Example

### 1. Debezium PostgreSQL outbox connector

```bash
# Prerequisite on PostgreSQL: wal_level=logical, a user with REPLICATION
curl -s -X POST http://connect:8083/connectors -H "Content-Type: application/json" -d '{
  "name": "shop-outbox",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "pg",
    "database.port": "5432",
    "database.user": "'"$DB_USER"'",
    "database.password": "'"$DB_PASSWORD"'",
    "database.dbname": "shop",
    "topic.prefix": "shop",
    "plugin.name": "pgoutput",
    "table.include.list": "public.outbox",
    "transforms": "outbox",
    "transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter"
  }
}'
# Expected: HTTP 201 and a JSON body echoing the connector; GET /connectors/shop-outbox/status
# then shows "state":"RUNNING" for the connector and each task.
```

### 2. Kafka Streams word-style aggregation (Java)

```java
Properties props = new Properties();
props.put(StreamsConfig.APPLICATION_ID_CONFIG, "spend-per-user");
props.put(StreamsConfig.BOOTSTRAP_SERVERS_CONFIG, System.getenv("KAFKA_BOOTSTRAP"));
props.put(StreamsConfig.PROCESSING_GUARANTEE_CONFIG, StreamsConfig.EXACTLY_ONCE_V2);

StreamsBuilder b = new StreamsBuilder();
b.stream("orders", Consumed.with(Serdes.String(), Serdes.Double()))   // key=user, value=amount
 .groupByKey()
 .windowedBy(TimeWindows.ofSizeWithNoGrace(Duration.ofHours(1)))       // tumbling 1h
 .reduce(Double::sum)                                                  // state in RocksDB + changelog
 .toStream((windowedKey, v) -> windowedKey.key() + "@" + windowedKey.window().start())
 .to("spend-per-user-hour", Produced.with(Serdes.String(), Serdes.Double()));

new KafkaStreams(b.build(), props).start();
// Run 3 copies: each takes a share of the input partitions and its own slice of the state.
```

### 3. Avro compatibility check against the registry

```bash
# Current subject setting
curl -s http://schema-registry:8081/config/orders-value
# {"compatibilityLevel":"BACKWARD"}

# Propose v2 that adds a field WITH a default: compatible
curl -s -X POST http://schema-registry:8081/compatibility/subjects/orders-value/versions/latest \
  -H "Content-Type: application/vnd.schemaregistry.v1+json" \
  -d '{"schema":"{\"type\":\"record\",\"name\":\"Order\",\"fields\":[{\"name\":\"id\",\"type\":\"string\"},{\"name\":\"coupon\",\"type\":[\"null\",\"string\"],\"default\":null}]}"}'
# {"is_compatible":true}
# Dropping the default (or changing id to int) would return {"is_compatible":false}
```

## Pitfalls

- **Treating Connect as a transformation engine.** SMTs are per-record and stateless. Joins, aggregates and enrichment belong in Streams, Flink or the consumer.
- **Unconsumed Debezium slot.** A paused or deleted connector leaves a PostgreSQL replication slot retaining WAL until the disk fills. Monitor slot lag and drop slots for retired connectors.
- **Putting secrets in connector configs.** REST APIs return configs. Use config providers (file, Vault, cloud secret managers) with `${file:...}` indirection instead of literal passwords.
- **Schemas with no defaults.** A new required field breaks backward compatibility and takes consumers down. Default everything new; use unions with `null` in Avro.
- **Changing Streams topology carelessly.** Adding or reordering operators changes internal topic names and state; a deploy can orphan state or fail to restore. Name operators explicitly and plan resets with the application reset tool.
- **Unbounded state.** Aggregations without windows or TTL grow RocksDB forever. Bound the key space or window, and monitor disk.
- **Assuming a "Kafka-compatible" service is Kafka.** Event Hubs, Redpanda and others differ in transactions, compaction, quotas and admin APIs. Test your exact client features.
- **Wrong subject naming strategy.** The default topic-name strategy allows one schema family per topic. Multi-event topics need `RecordNameStrategy` or `TopicRecordNameStrategy`.

> **Note:** Framework and licence details change quickly (ksqlDB, Confluent connector licences, MSK instance families, Redpanda licensing). Treat the table entries as a December 2026 snapshot and re-check vendor pages before committing.

## Revision questions

<details>
<summary>What are the building blocks of Kafka Connect, and how does it scale?</summary>

A cluster of workers runs connectors; each connector splits its job into tasks (bounded by `tasks.max`) that move data in parallel. Converters handle serialisation and SMTs do light per-record changes. In distributed mode, config, offsets and status live in Kafka topics, and tasks are rebalanced across workers when one joins or fails.

</details>

<details>
<summary>How does Debezium capture changes without querying the tables, and why is that better than a JDBC poll?</summary>

It reads the database's transaction log (PostgreSQL WAL through a logical replication slot, MySQL binlog and so on) and emits an event per row change with before and after images. This captures deletes and every intermediate update, has low overhead, preserves commit order per key and needs no timestamp column. Polling misses deletes, can miss rapid updates between polls and loads the database with queries.

</details>

<details>
<summary>Explain KStream versus KTable and when Kafka Streams needs a changelog topic.</summary>

A KStream treats each record as an independent event; a KTable treats records as updates to a key, keeping the latest value. Any stateful operation (aggregation, join, KTable) uses a local state store, and each store is backed by a changelog topic so a new instance can rebuild the state after a failure or move. Standby replicas shorten that recovery.

</details>

<details>
<summary>What do BACKWARD and FORWARD compatibility mean, and who must upgrade first?</summary>

BACKWARD: the new schema can read data written with the old one, so upgrade consumers first and then producers. FORWARD: old schemas can read data written with the new one, so upgrade producers first. FULL is both, allowing any order but restricting changes to adding or removing fields that have defaults. Transitive variants check against all previous versions, which matters when consumers replay history.

</details>

<details>
<summary>Why use Avro or Protobuf with a registry instead of plain JSON?</summary>

They are smaller and faster, and the registry enforces compatibility at publish time so a bad schema change is rejected before it reaches consumers. Messages carry only a 5-byte header (magic byte plus schema ID). Plain JSON has no enforced contract, so field renames and type changes silently break downstream consumers.

</details>

<details>
<summary>When would you pick Kafka Streams over Flink or a plain consumer?</summary>

Pick Kafka Streams for Kafka-to-Kafka, JVM-based stateful processing when you want to avoid running a separate cluster and want built-in exactly-once and state recovery. Pick Flink for complex event-time logic, multiple sources and sinks, very large state or non-JVM languages. A plain consumer is fine for stateless per-record work where you do not want a framework.

</details>

## Related

- [[kafka]] for the broker architecture underneath all of this
- [[kafka-producers-consumers]] for the clients that serialisers and Connect build upon
- [[kafka-exactly-once]] for EOS in Streams and Connect source connectors
- [[messaging-patterns]] for the outbox and claim check patterns that Debezium and Connect implement
- [[choosing-a-broker]] for Kafka versus Pulsar, NATS and managed queues
- [[event-driven-architecture]] for event schema versioning in a wider design
- [[networking/grpc-protobuf]] for Protobuf as an interface definition language
