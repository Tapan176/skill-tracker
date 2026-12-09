---
title: "Choosing a message broker"
summary: "A practical comparison of RabbitMQ, SQS and SNS, Amazon MQ, Kafka, NATS JetStream, Redis Streams and Pulsar, plus Kinesis, Pub/Sub and Service Bus, with the questions and decision flow that pick the right one."
parent: null
order: 70
level: intermediate
tags: [messaging, comparison, architecture, kafka]
updated: 2026-12-09
sources:
  - https://www.rabbitmq.com/docs
  - https://kafka.apache.org/documentation/
  - https://docs.nats.io/nats-concepts/jetstream
  - https://redis.io/docs/latest/develop/data-types/streams/
  - https://pulsar.apache.org/docs/
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
---

## TL;DR

There is no best broker, only the best fit for your workload. Ask four questions: do you need a **queue** (work is consumed once and removed) or a **log** (events are kept and replayed)? How much throughput and how many independent consumers? What routing and ordering do you need? Who will run it? Roughly: SQS/SNS when you are on AWS and want zero operations; RabbitMQ for flexible routing and task queues; Kafka for high-throughput event streams and replay; NATS JetStream for lightweight low-latency messaging; Redis Streams when you already run Redis and the load is modest; Pulsar for multi-tenant geo-replicated streaming.

## Explained simply

### The problem, before any jargon

When one part of a system needs to tell another part something ("a photo was uploaded, please resize it", "order 7 was paid"), the simplest approach is a direct call. That breaks down quickly: if the receiver is slow or down, the sender waits or fails, and if five services care about the same news, the sender has to call all five. A **message broker** is a piece of software that sits in the middle. Senders (**producers**) hand messages to it, and receivers (**consumers**) collect them when they are ready. Nobody waits on anybody, and new receivers can be added without touching the sender.

The hard part is that there are a dozen popular brokers (RabbitMQ, Amazon SQS, Kafka, NATS, Redis Streams, Pulsar and more), each designed for a different job. Picking by popularity is how teams end up hand-building features one broker would have given them for free, or running a cluster they cannot operate. This page gives you the questions that pick the right one.

### The picture to keep in your head

Almost every broker is built on one of two ideas: a to-do tray or a diary.

- A **queue** is a to-do tray. Someone drops in a task, the next free worker takes it, and once the worker says "done" (an **acknowledgement**, or ack) the task is thrown away. Several workers share one tray and each task goes to only one of them (**competing consumers**). The broker does the bookkeeping, which is why this is called "smart broker, dumb consumer".
- A **log** is a diary. Every event is written on the next line, in order, and stays there for a set time (the **retention** period) whether or not anyone has read it. Each reader keeps its own bookmark (an **offset**), so many readers can read the same diary independently, and a new reader can start from page one. Going back to reread old pages is called **replay**. The reader does the bookkeeping: "dumb broker, smart consumer".

Now the brokers, in the same picture:

- **Amazon SQS** is a tray that someone else maintains for you: no servers, pay per request. **SNS** is a photocopier that drops copies into several trays.
- **RabbitMQ** is a tray with a clever sorting desk in front (**exchanges**) that routes each task to the right tray by rules, and supports priorities and delays.
- **Kafka** is a huge, fast diary split into parallel volumes (**partitions**) with many readers.
- **NATS** is a shouting hall: very fast messages to whoever is listening right now. **JetStream** adds an optional notebook so messages are kept.
- **Redis Streams** is a notebook on the desk you already own, if you already run Redis.
- **Pulsar** is a diary system where the front desk (brokers) and the archive (storage) are separate departments that can grow independently.

The analogy breaks at the edges: several brokers now do both. RabbitMQ has a log type called streams, and Pulsar and JetStream can behave like queues.

### Step by step: choosing for a real shop

A shop publishes order events. Here is what it needs and how each requirement narrows the field.

1. **"Four services (billing, shipping, analytics, search) must each see every order."** Four independent readers of the same events: that is a diary, not a tray. With a queue, the first worker to take a message removes it for everyone else.
2. **"A new service added next month must read the last 7 days."** That is replay. SQS is out: once a message is consumed it is gone. SNS fanning out to four SQS queues would give each service a copy, but still no history for a newcomer. Shortlist: Kafka, Kinesis (Amazon's managed log), JetStream, Pulsar.
3. **"Peak 5,000 events per second."** Modest. Every log on the shortlist handles it, so throughput does not decide anything here.
4. **"Events for the same order must arrive in order."** Logs keep order within a partition. If each event is sent with the order ID as its **key**, all events for order 7 go to the same partition and stay in sequence. Kafka partitions, Kinesis shards and JetStream streams all support this.
5. **"No dedicated platform engineer, and we run on AWS."** Running your own Kafka cluster means upgrades, capacity planning and being on call. So pick a managed option: Amazon MSK (managed Kafka) or Kinesis. Kinesis fits a team built around Lambda; MSK fits a team that wants Kafka tooling.
6. **Decision:** MSK, 6 partitions per topic keyed by `order_id`, retention 7 days.

Notice that the decision came from how the data is read and who runs it, not from benchmark numbers.

### The questions in plain words

- **Replay or not?** If processed work can be forgotten (send this email, resize this image), a queue is simpler. If you need history, a log.
- **How much traffic?** Hundreds of messages a second: almost anything works. Hundreds of thousands to millions a second, durably: Kafka-class systems. Responses in well under a millisecond: NATS.
- **How clever must routing be?** Wildcard topics, priorities, per-message expiry, delayed delivery: RabbitMQ is strongest. Plain "send to everyone subscribed to this topic": SNS, Kafka, NATS.
- **What must stay in order?** Ordering across everything is rare and expensive. Ordering per key (per customer, per order) is what most systems actually need.
- **Who runs it?** A managed service costs more per message but needs no people. Self-run Kafka or Pulsar needs a team.
- **What already exists?** Old code that speaks JMS or AMQP (standard messaging protocols) can move to Amazon MQ without a rewrite. If Redis is already deployed and the load is small, Redis Streams costs nothing extra to adopt.

### Why many systems end up with two

A log and a queue solve different problems, so mature systems often run both: a log as the backbone that records business events, and a queue for background jobs. Keep your message formats independent of the broker, and keep broker code behind a thin layer, so a later switch changes one component rather than the whole application.

### How you will use this

- Background jobs with retries and delays: a queue (SQS on AWS, otherwise RabbitMQ).
- Events many teams consume, or data you may need to reprocess after a bug: a log (Kafka or a managed equivalent).
- Fast request-reply between microservices: NATS.
- Devices sending telemetry: an MQTT broker at the edge, bridged into a log.
- Before you commit: benchmark with your own message size and durability settings, because vendor throughput numbers use favourable settings.

## Core idea

### The two models underneath

Almost every broker is either a **queue** or a **log**, and many now support both (see [[messaging-fundamentals]]).

- **Queue (smart broker, dumb consumer)**: the broker tracks each message and deletes it once acknowledged. Consumers compete for messages. Strong at task distribution, routing and per-message retry. Examples: RabbitMQ classic and quorum queues, SQS, ActiveMQ.
- **Log (dumb broker, smart consumer)**: the broker appends events to a durable ordered log and keeps them for a retention period. Each consumer keeps its own position and can rewind. Strong at throughput, fan-out to many readers and replay. Examples: Kafka, Redpanda, Kinesis, Pulsar (also queue-like), JetStream streams, Redis Streams.

### The questions to ask

1. **Do I need replay?** Rebuilding a read model, reprocessing after a bug, onboarding a new consumer that must see history, event sourcing: need a log. Pure task execution, where a processed job is gone: a queue is simpler.
2. **Scale and latency.** Hundreds of messages per second needs almost anything. Hundreds of thousands to millions per second sustained with durability points to Kafka-class systems. Sub-millisecond request-reply points to NATS.
3. **Routing complexity.** Topic wildcards, header matching, priority, per-message TTL, delayed delivery: RabbitMQ is strongest. Simple topic fan-out: SNS, Kafka, NATS.
4. **Ordering.** Global order is rare and expensive. Per-key order exists in Kafka (partition), SQS FIFO (message group), RabbitMQ (single queue with single consumer), Pulsar (key_shared or partition), NATS (stream order).
5. **Delivery guarantees.** At-least-once is the practical default everywhere; see [[delivery-guarantees]]. Kafka offers transactional exactly-once inside Kafka ([[kafka-exactly-once]]); others rely on idempotent consumers or dedupe windows.
6. **Operations.** Do you have people to run a cluster, or do you want a managed service? Cost model: per request (SQS), per broker hour (MSK, Amazon MQ), per throughput unit (Kinesis, Event Hubs)?
7. **Ecosystem and protocol.** Existing code speaking AMQP, JMS, MQTT or STOMP, or needing connectors to databases and warehouses ([[kafka-ecosystem]])?
8. **Message size and shape.** Kafka and SQS suit messages up to about a megabyte or less (SQS standard limit 256 KiB, extendable with the claim check pattern in [[messaging-patterns]]); big payloads belong in object storage.

### The contenders

#### RabbitMQ
A smart queue broker using AMQP 0-9-1 (plus AMQP 1.0, MQTT, STOMP plugins). **Exchanges** (direct, topic, fanout, headers) route to queues by bindings. Features: per-message acks, prefetch, dead-letter exchanges, TTL, priority, delayed via plugin, quorum queues (Raft) for replicated durability, and **streams** (an append-only log type with replay) since 3.9. Throughput is tens of thousands of messages per second per node for typical small messages, with latency in the low milliseconds. See [[rabbitmq]] and [[rabbitmq-reliability]].

#### Amazon SQS and SNS
**SQS** is a fully managed queue (standard: at-least-once, best-effort ordering, nearly unlimited throughput; FIFO: ordered per message group, deduplication, lower throughput limits that depend on mode and region). **SNS** is managed pub/sub that fans out to SQS, Lambda, HTTP, email and more; **EventBridge** adds content-based routing and SaaS integration. No servers, pay per request, deep Lambda integration, but no replay of consumed messages, no rich routing inside a queue, and 14 days maximum retention. See [[amazon-sqs]] and [[sns-eventbridge]].

#### Amazon MQ
Managed ActiveMQ (classic and Artemis flavours) or managed RabbitMQ. Choose it to **lift and shift** applications that use JMS, AMQP, MQTT, OpenWire or STOMP without rewriting code. You still size brokers and manage connections, unlike SQS. See [[amazon-mq]].

#### Apache Kafka
A distributed, replicated, partitioned commit log. Consumer groups read in parallel up to the partition count; messages are retained by time, size or compaction and can be replayed. Throughput of hundreds of thousands to millions of records per second per cluster is achievable with batching; latency is typically single-digit to tens of milliseconds end to end. Strong ecosystem (Connect, Streams, Schema Registry). Weaker at per-message routing, priority, delays and individual message retry; ordering is only per partition; parallelism is bounded by partitions. Kafka 4.x runs on KRaft without ZooKeeper. See [[kafka]], [[kafka-producers-consumers]].

#### NATS and JetStream
A small, fast server with subject-based routing. Core NATS is at-most-once, ideal for request-reply and ephemeral signals; JetStream adds streams with limits, interest or work queue retention, pull and push consumers, KV and object stores, and Raft replication. Light operations (one binary), edge and leaf-node topologies. A smaller ecosystem of connectors than Kafka. See [[nats-jetstream]].

#### Redis Streams
An append-only log data type inside Redis with **consumer groups**, pending entry lists and acknowledgements (`XADD`, `XREADGROUP`, `XACK`, `XAUTOCLAIM`). Very low latency and trivial to adopt if Redis is already deployed. Limits: everything lives in memory (bounded by `MAXLEN` trimming), persistence and replication are weaker than purpose-built brokers (asynchronous replication can lose acknowledged writes on failover; `WAIT` reduces but does not eliminate this), and consumer-group features are simpler. Good for job queues and event buses of modest size; not for a durable system of record. See [[redis/redis-streams]] and [[redis/redis-pubsub]] (Redis Pub/Sub itself is fire-and-forget).

#### Apache Pulsar
A log and queue hybrid with a **separated architecture**: stateless brokers serve clients and **Apache BookKeeper** bookies store data in segments, so storage and compute scale independently and topics rebalance quickly. Native multi-tenancy (tenants, namespaces), geo-replication, tiered storage to object storage, and four **subscription types**: Exclusive, Failover, Shared (round-robin queue semantics) and Key_Shared (per-key order with parallel consumers). Pulsar Functions provide lightweight processing. The trade-off is operating three systems (brokers, bookies, a metadata store such as ZooKeeper or etcd), and a smaller community than Kafka.

#### Other managed and neighbouring options

| Service | Model | Notes |
| --- | --- | --- |
| Amazon Kinesis Data Streams | Log, shards | Managed log on AWS; per-shard limits; 24 hours to 365 days retention; on-demand and provisioned capacity modes |
| Google Cloud Pub/Sub | Topic and subscription, managed | At-least-once, optional ordering keys, optional exactly-once for pull subscriptions in a region, replay via seek |
| Azure Service Bus | Managed queues and topics | Sessions for ordering, transactions, dead-letter, scheduled messages; enterprise messaging in Azure |
| Azure Event Hubs | Managed log with a Kafka-compatible endpoint | Partitioned, retention days, Capture to storage |
| Redpanda | Kafka API compatible log | C++ single binary, no JVM or ZooKeeper; see [[kafka-ecosystem]] |
| MQTT brokers (Mosquitto, EMQX, HiveMQ) | Topic pub/sub for devices | Tiny clients, QoS 0, 1, 2, retained messages; see [[realtime/mqtt-iot]] |
| ZeroMQ, nanomsg | Library, no broker | Sockets patterns inside your app; no persistence |
| Database as a queue | `SELECT ... FOR UPDATE SKIP LOCKED` | Simple, transactional with your data; fine at small scale (see [[backend/message-queues]]) |

### Big comparison

| | RabbitMQ | SQS (+SNS) | Amazon MQ | Kafka | NATS JetStream | Redis Streams | Pulsar |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Core model | Queue (plus streams) | Queue | Queue (JMS, AMQP) | Log | Log and queue | Log | Log and queue |
| Replay | Streams only | No | No | Yes | Yes | Yes (within trim) | Yes |
| Per-message ack | Yes | Yes (delete) | Yes | No, offset commit | Yes | Yes (XACK) | Yes (shared) |
| Routing | Rich (exchanges) | Via SNS filters | Rich (broker dependent) | Topic and key | Subject wildcards | Stream key only | Topic, namespace |
| Ordering | Per queue | FIFO groups | Per queue | Per partition | Per stream | Per stream | Per partition or key |
| Typical scale | 10k to 100k msg/s per node (illustrative) | Effectively unlimited standard | Broker size bound | Millions msg/s per cluster (illustrative) | Hundreds of thousands msg/s per server (illustrative) | Limited by one node memory | Millions msg/s per cluster (illustrative) |
| Delay and priority | Yes (plugin, priority queues) | Delay up to 15 min (per queue or message) | Yes (scheduled in ActiveMQ) | No (build it) | Limited | No | Delayed delivery yes |
| Retry and DLQ | DLX | Redrive to DLQ | Yes | Build it (retry topics) | max_deliver plus advisory | Pending list, build DLQ | Built-in DLQ and retry letter |
| Ops burden | Medium | None | Low (managed) | High (low if managed) | Low | Low if Redis exists | High |
| Best for | Routing, task queues | AWS serverless jobs | Legacy JMS migration | Event streaming, CDC | Microservice RPC, edge | Light jobs and events | Multi-tenant platforms |

Throughput figures are order-of-magnitude illustrations that depend on message size, durability, hardware and replication; always benchmark your own workload.

### Decision flow

```mermaid
flowchart TD
  S["Start"] --> Q1{"Need replay or many<br/>independent consumers?"}
  Q1 -->|"Yes"| Q2{"Very high throughput<br/>or connectors needed?"}
  Q1 -->|"No, tasks consumed once"| Q3{"On AWS and want<br/>no servers?"}
  Q2 -->|"Yes"| K["Kafka or managed Kafka"]
  Q2 -->|"No, light ops wanted"| Q4{"Already run Redis<br/>and small scale?"}
  Q4 -->|"Yes"| RS["Redis Streams"]
  Q4 -->|"No"| N["NATS JetStream or Pulsar"]
  Q3 -->|"Yes"| SQ["SQS and SNS"]
  Q3 -->|"No"| Q5{"Need rich routing,<br/>priority, AMQP or JMS?"}
  Q5 -->|"Yes"| R["RabbitMQ or Amazon MQ"]
  Q5 -->|"No, low latency RPC"| N2["NATS"]
```

### Common scenarios

- **Background jobs (emails, image resize)**: SQS if on AWS, otherwise RabbitMQ; Redis-based job libraries (BullMQ, Sidekiq) if Redis is already there.
- **Order events consumed by billing, shipping, analytics and search**: Kafka (or Pulsar, Kinesis, JetStream) because several consumers read independently and new ones need history.
- **Database change propagation**: Kafka with Debezium; see [[kafka-ecosystem]].
- **Microservice request-reply and service discovery signals**: NATS, or gRPC directly.
- **IoT telemetry**: MQTT broker at the edge, bridged into Kafka or a managed log.
- **Migrating an enterprise JMS application to AWS**: Amazon MQ.
- **Cross-service workflow with compensation**: any broker plus orchestration; see [[event-driven-architecture]].

### Cost of switching and hybrid setups

Most mature systems use more than one broker: a log for the event backbone and a queue for task work, or SNS to SQS fan-out for AWS-native consumers and Kafka for analytics. Hide the broker behind a thin interface and keep message contracts (schemas, event names) independent of the transport, so moving later is a consumer change, not a rewrite.

## Example

### 1. Scoring a choice

A shop wants: order events consumed by four services, new services must read the last 7 days, peak 5,000 events/s, ordering per order ID, the team has no dedicated platform engineer, deployment is on AWS.

- Replay and four independent consumers: log. SQS is out (no replay); SNS to SQS fan-out would work but not replay.
- 5,000 events/s is modest, so any log fits. Ordering per key: Kafka partitions keyed by order ID, Kinesis shards keyed by partition key, or JetStream.
- No platform engineer plus AWS: **Amazon MSK Serverless/Standard** or **Kinesis**; Kinesis if the team is Lambda-centric, MSK if they want Kafka tooling or Debezium.
- Decision: MSK, 6 partitions per topic keyed by `order_id`, retention 7 days, producers idempotent with `acks=all`.

### 2. Same task, three brokers (Python publish)

```python
# RabbitMQ (pika): a task to one worker through a durable queue
import os, pika, json
ch = pika.BlockingConnection(pika.URLParameters(os.environ["AMQP_URL"])).channel()
ch.queue_declare("resize", durable=True)
ch.confirm_delivery()
ch.basic_publish("", "resize", json.dumps({"img": 7}),
                 pika.BasicProperties(delivery_mode=2))   # persistent

# SQS (boto3): same task in a managed queue
import boto3
boto3.client("sqs").send_message(QueueUrl=os.environ["QUEUE_URL"], MessageBody=json.dumps({"img": 7}))

# Kafka (confluent-kafka): the same fact as an event on a log, key = entity
from confluent_kafka import Producer
p = Producer({"bootstrap.servers": os.environ["KAFKA_BOOTSTRAP"], "enable.idempotence": True})
p.produce("images.uploaded", key="7", value=json.dumps({"img": 7}))
p.flush()
```

Note the semantic difference: the first two are commands to do work; the Kafka record is a fact other services may react to later.

### 3. Back-of-envelope capacity (illustrative)

Peak 20,000 msg/s, average 1 KB, retention 7 days, replication factor 3:

- Ingest: 20,000 × 1 KB = 20 MB/s. Per day at peak rate: 20 MB/s × 86,400 s ≈ 1.7 TB; with 7 days and 3 replicas around 36 TB if sustained all day (real traffic has a lower average, so size from average rate).
- If one consumer group reads it all, egress is another 20 MB/s; five groups mean 100 MB/s. Check this against broker NIC and disk bandwidth.
- Kafka partitions: if one consumer handles 2,000 msg/s, you need at least 10 partitions to parallelise, plus headroom.

## Pitfalls

- **Choosing Kafka for a simple job queue.** Per-message retry, delays, priority and DLQ must be built by hand with retry topics; a queue broker gives them natively.
- **Choosing SQS or RabbitMQ queues for event sourcing or analytics fan-out.** Consumed messages are gone and there is no replay.
- **Assuming "exactly-once" in a product name.** Check the exact scope: inside the broker, per publish window, or end to end. See [[delivery-guarantees]].
- **Benchmarks as selection criteria.** Vendor throughput numbers use batching and relaxed durability. Test with your message size, replication and consumer logic.
- **Underestimating operations.** Self-run Kafka, Pulsar and clustered RabbitMQ need upgrades, capacity planning, monitoring and on-call. Weigh managed services against the premium.
- **Using Redis Pub/Sub or core NATS for guaranteed delivery.** Both drop messages for absent subscribers; use Streams or JetStream.
- **Vendor lock-in through behaviour, not API.** Visibility timeouts, ordering semantics and retention differ; moving brokers changes application logic, not just endpoints.
- **One broker for everything.** Mixing slow task queues and high-volume event streams in one cluster couples their failure modes.

> **Note:** Capabilities and limits of managed services (SQS FIFO throughput, MSK node types, Pub/Sub exactly-once, Kinesis retention) change often. Verify against current provider documentation before finalising a design.

## Revision questions

<details>
<summary>When would you choose RabbitMQ over Kafka?</summary>

When the workload is task distribution with rich routing, priorities, per-message TTL and delays, individual retries and dead-lettering, at moderate throughput, and messages need not be replayed after consumption. Kafka is better when you need a durable replayable log, very high throughput and many independent consumers.

</details>

<details>
<summary>What does SQS lack compared to Kafka, and what does it do better?</summary>

SQS has no replay of consumed messages, limited retention (up to 14 days), no consumer-group offsets, and basic ordering (FIFO queues per message group). It does better on zero operations, effectively unlimited scaling for standard queues, per-message visibility timeouts, native DLQ redrive and Lambda integration, with pay-per-request pricing.

</details>

<details>
<summary>How do Pulsar's subscription types map to queue and log semantics?</summary>

Exclusive (one consumer) and Failover (one active, standby takes over) behave like a log reader with ordering. Shared distributes messages round-robin to many consumers like a work queue with individual acks and no order guarantee. Key_Shared distributes by key, giving per-key order with parallel consumers.

</details>

<details>
<summary>Why might Redis Streams be adequate for one system and risky for another?</summary>

It gives consumer groups, acks and pending entry reclaim with very low latency, and costs nothing extra if Redis exists, so it suits modest job queues and event buses. The risks are memory-bound storage, trimming that discards data, and asynchronous replication that can lose acknowledged entries on failover, so it is risky as a durable system of record or at large volume.

</details>

<details>
<summary>Walk through how you would select a broker for a new system.</summary>

Clarify queue versus log (replay, number of consumers), throughput and latency targets, ordering scope, routing needs, delivery guarantee, message size, protocol constraints, and who operates it. Eliminate options that violate hard requirements (for example no replay), then prefer managed offerings when the team is small, and validate the shortlist with a load test using realistic messages and failure injection.

</details>

## Related

- [[messaging-fundamentals]] for queue, pub/sub and log models in detail
- [[delivery-guarantees]] for what each broker can and cannot guarantee
- [[rabbitmq]] and [[amazon-sqs]] for the queue-style choices
- [[kafka]] and [[nats-jetstream]] for the log-style choices
- [[amazon-mq]] for managed JMS and AMQP brokers
- [[redis/redis-streams]] for Redis as a lightweight log
- [[event-driven-architecture]] for the architecture these brokers serve
- [[backend/message-queues]] for the introductory overview
