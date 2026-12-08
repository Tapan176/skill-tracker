---
title: "SNS fan-out and EventBridge"
summary: "AWS pub/sub and event routing: SNS topics, the SNS plus SQS fan-out pattern, subscription filter policies, EventBridge buses, rules, targets, schemas, Pipes and Scheduler, and when to choose which."
parent: amazon-sqs
order: 10
level: intermediate
tags: [messaging, aws, sns, eventbridge]
updated: 2026-12-08
sources:
  - https://docs.aws.amazon.com/sns/latest/dg/welcome.html
  - https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html
  - https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html
  - https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html
  - https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html
  - https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-pipes.html
---

## TL;DR

**Amazon SNS (Simple Notification Service)** is a pub/sub service: you publish once to a **topic** and SNS pushes a copy to every **subscription** (SQS queues, Lambda functions, HTTP endpoints, email, SMS, Firehose). Pairing SNS with one SQS queue per consumer is the standard **fan-out** pattern. **Amazon EventBridge** is a serverless **event bus** with content-based **rules** that route events (from your apps, AWS services and SaaS partners) to many targets, with schema discovery, archive/replay and scheduling. SNS is for high-throughput fan-out; EventBridge is for rich routing and integration.

## Core idea

### Why SQS alone is not enough

SQS delivers each message to one consumer ([[amazon-sqs]]). When three services need the same event, you do not want the producer sending three messages (it must know all consumers and cope with partial failure). Instead the producer publishes once and the platform fans out, with each consumer behind its own durable queue so it can lag, retry and dead-letter independently.

### SNS basics

- **Topic**: a named communication channel. **Publisher** calls `Publish`. **Subscription**: connects a topic to an **endpoint** using a **protocol**.
- Protocols: SQS, Lambda, HTTP/HTTPS, email, SMS, mobile push, and Amazon Data Firehose (to S3 and others).
- Delivery is **push**: SNS retries failed deliveries (with a backoff policy for HTTP endpoints; Lambda and SQS targets are retried by the service for a long period) and can send undeliverable messages to a **subscription dead-letter queue** (an SQS queue configured on the subscription).
- **Standard topics**: very high throughput, at-least-once, best-effort ordering.
- **FIFO topics**: ordering per message group and deduplication, delivering to **FIFO SQS queues** (and standard queues in newer releases); lower throughput. Use with FIFO queues when ordered fan-out is needed.
- Limits: message size 256 KiB historically (AWS has been raising payload limits; check the current quota page); message attributes carry metadata used for filtering. For big payloads use the **SNS extended client library** or the claim check pattern ([[messaging-patterns]]).
- Security: topic access policies (needed to allow cross-account publish or subscription), SSE with KMS, VPC endpoints. A queue subscribed to a topic needs a **queue policy** allowing `sns.amazonaws.com` to `SendMessage` from that topic ARN.

### SNS + SQS fan-out

```mermaid
flowchart LR
  P["Order service"] -->|"Publish"| T["SNS topic: order-events"]
  T --> Q1["SQS: billing"]
  T --> Q2["SQS: email"]
  T --> Q3["SQS: analytics"]
  Q1 --> W1["Billing workers"]
  Q2 --> W2["Email workers"]
  Q3 --> W3["Analytics Lambda"]
  Q1 -.-> D1["DLQ"]
```

Benefits: producers are decoupled from consumers; each queue buffers bursts and gives its own retries, visibility timeout and DLQ; new consumers subscribe without touching the producer. By default SNS wraps your payload in a JSON envelope (`Message`, `MessageId`, `Timestamp`, `MessageAttributes`...). Enable **raw message delivery** on the SQS subscription to receive the original body and attributes without the envelope.

### Subscription filter policies

A **filter policy** is a JSON document on a subscription that decides which messages that subscriber receives, so each queue only sees what it needs and you pay for fewer deliveries.

- **Attribute scope** (default): matches message attributes.
- **Payload scope** (`FilterPolicyScope: MessageBody`): matches fields inside the JSON body.
- Operators include exact match, `anything-but`, `prefix`, `suffix`, numeric ranges, `exists`, and `OR` within a field; multiple fields combine with AND.

```json
{
  "eventType": ["order.placed", "order.cancelled"],
  "region": [{ "anything-but": ["test"] }],
  "total": [{ "numeric": [">=", 100] }]
}
```

This delivers only high-value orders of two event types and excludes the `test` region.

### EventBridge basics

**EventBridge** (the successor of CloudWatch Events) routes **events**: small JSON documents describing something that happened.

- **Event bus**: the router. Each account has a **default bus** that receives AWS service events (for example "EC2 instance state change", "S3 object created" when enabled). You create **custom buses** for your app events, and **partner buses** for SaaS sources (Zendesk, Shopify, and so on).
- **Rule**: attached to a bus, with an **event pattern** (matching on fields: `source`, `detail-type`, and anything in `detail`) or a schedule. A matching event is sent to up to **5 targets** per rule.
- **Targets**: Lambda, SQS, SNS, Step Functions, Kinesis, API destinations (call any HTTPS API with managed auth), another bus (cross-account or cross-region), and many AWS services.
- **Input transformation**: reshape the event before delivering to a target.
- **Delivery semantics**: at-least-once. Failed target invocations are retried with backoff for up to 24 hours by default; configure a **dead-letter queue** (SQS) per target to capture exhausted events.
- **Archive and replay**: store events and re-send them to a bus later (for rebuilding state or testing fixes).
- **Schema registry**: discovers event shapes and generates code bindings.
- **EventBridge Scheduler**: a separate scheduling feature for one-time and recurring invocations at scale, with time zones and retries; use it instead of SQS delay for hours or days.
- **EventBridge Pipes**: point-to-point integration of a **source** (SQS, Kinesis, DynamoDB Streams, Kafka) to a **target**, with optional filtering, enrichment (Lambda, API) and transformation, with no glue code.
- Event size limit is 256 KB; quotas on put rate are soft and region dependent.

```json
{
  "source": ["com.example.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": { "total": [{ "numeric": [">", 100] }], "country": ["DE", "FR"] }
}
```

```mermaid
flowchart LR
  A["Orders app: PutEvents"] --> B["Custom event bus"]
  S["AWS service events"] --> DB["Default bus"]
  B -->|"rule: OrderPlaced over 100"| T1["Lambda: fraud check"]
  B -->|"rule: all OrderPlaced"| T2["SQS: fulfilment"]
  B -->|"rule: all"| T3["Archive"]
  DB -->|"rule: EC2 state change"| T4["SNS: ops alerts"]
```

### SNS vs EventBridge vs SQS

| | SQS | SNS | EventBridge |
| --- | --- | --- | --- |
| Model | Queue (pull) | Topic pub/sub (push) | Event bus with rules (push) |
| Fan-out | No | Yes, to many subscriptions | Yes, up to 5 targets per rule, many rules |
| Routing | None | Attribute or payload filter per subscription | Rich pattern matching on any field |
| Buffering/retry for consumers | Yes (it is the buffer) | Limited; pair with SQS | Retries up to 24 h; DLQ per target |
| Throughput | Very high | Very high | Lower; quotas per account and region |
| Latency | Low (long poll) | Tens of milliseconds | Typically well under a second |
| Ordering | FIFO option | FIFO topic option | Not guaranteed |
| Extras | DLQ, delay | Mobile push, SMS, email | SaaS and AWS events, schema registry, archive and replay, Scheduler, Pipes |
| Typical use | Work queue | High-volume fan-out | Integration and event-driven routing across services and accounts |

Rule of thumb:

- **One consumer, buffering and retries**: SQS.
- **Many internal consumers, very high volume, simple routing**: SNS then SQS.
- **Routing on content, AWS service events, SaaS events, cross-account buses, scheduling, replay**: EventBridge.
- **Both**: EventBridge to SQS targets is common; use SNS FIFO plus SQS FIFO when you need ordered fan-out.

Other clouds: Google Pub/Sub plays the SNS plus SQS role in one service; Azure has Service Bus topics and Event Grid. See [[choosing-a-broker]].

## Explained simply

SNS is a **loudspeaker** that calls out an announcement to everyone signed up; each listener gets a copy on their own voicemail (SQS queue) so a listener who is busy hears it later. A filter policy is a listener saying "only call me about high-value orders". EventBridge is a **smart mailroom with a rulebook**: mail arrives from many places (your apps, AWS, partner companies), the rules look inside each envelope and send it to the right departments, keep a copy in the archive, and can replay old mail later.

## Example

### Fan-out with filter policies (AWS CLI)

```bash
# Topic and two queues
$ TOPIC_ARN=$(aws sns create-topic --name order-events --query TopicArn --output text)
$ aws sqs create-queue --queue-name billing
$ aws sqs create-queue --queue-name emea-fulfilment

# Subscribe (queue policy allowing sns.amazonaws.com to send is also required)
$ aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol sqs \
    --notification-endpoint "$BILLING_QUEUE_ARN" \
    --attributes '{"RawMessageDelivery":"true"}'

$ aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol sqs \
    --notification-endpoint "$EMEA_QUEUE_ARN" \
    --attributes '{"RawMessageDelivery":"true","FilterPolicy":"{\"region\":[\"EU\",\"UK\"]}"}'

# Publish with an attribute used by the filter
$ aws sns publish --topic-arn "$TOPIC_ARN" \
    --message '{"orderId":"o-9"}' \
    --message-attributes '{"region":{"DataType":"String","StringValue":"EU"}}'
{ "MessageId": "<uuid>" }
```

The billing queue (no filter) and the EMEA queue (region EU or UK) both receive this message; an order with `region=US` goes only to billing.

### Publish an event to EventBridge (TypeScript)

```ts
import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
const eb = new EventBridgeClient({});

const res = await eb.send(new PutEventsCommand({
  Entries: [{
    EventBusName: "orders-bus",
    Source: "com.example.orders",
    DetailType: "OrderPlaced",
    Detail: JSON.stringify({ orderId: "o-9", total: 250, country: "DE" }),
  }],
}));
// Check per-entry failures: PutEvents can partially fail
if (res.FailedEntryCount) console.error(res.Entries);
```

### Rule with a DLQ on the target (Terraform sketch)

```hcl
resource "aws_cloudwatch_event_rule" "big_orders" {
  name           = "big-orders"
  event_bus_name = aws_cloudwatch_event_bus.orders.name
  event_pattern  = jsonencode({
    source        = ["com.example.orders"]
    "detail-type" = ["OrderPlaced"]
    detail        = { total = [{ numeric = [">", 100] }] }
  })
}

resource "aws_cloudwatch_event_target" "to_queue" {
  rule           = aws_cloudwatch_event_rule.big_orders.name
  event_bus_name = aws_cloudwatch_event_bus.orders.name
  arn            = aws_sqs_queue.fulfilment.arn
  dead_letter_config { arn = aws_sqs_queue.eb_dlq.arn }
  retry_policy {
    maximum_retry_attempts       = 10
    maximum_event_age_in_seconds = 3600
  }
}
```

## Pitfalls

- **Subscribing a queue without a queue policy.** The subscription is created but nothing is delivered; allow `sns.amazonaws.com` with a `SourceArn` condition.
- **Forgetting raw message delivery.** Consumers receive an SNS envelope and must unwrap it; decide deliberately.
- **No DLQ on subscriptions or targets.** Undeliverable events are dropped after retries.
- **Filtering nothing out.** Without filter policies every subscriber pays for and processes every message.
- **Using SNS or EventBridge directly into slow workers.** Put SQS between them so bursts and retries are buffered.
- **Assuming ordering.** Standard SNS and EventBridge do not guarantee order; use FIFO topics with message groups when you need it.
- **Duplicates.** Both are at-least-once; consumers must be idempotent ([[delivery-guarantees]]).
- **Hitting EventBridge quotas.** PutEvents rates and rule counts are limited and soft; for very high volume use SNS, Kinesis or Kafka.

> **Note:** EventBridge `PutEvents` returns success per entry; a 200 response can still contain failed entries. Always inspect `FailedEntryCount`.

## Revision questions

<details>
<summary>What is the SNS plus SQS fan-out pattern and why use it?</summary>

Publish once to an SNS topic and subscribe one SQS queue per consumer. Each consumer gets its own durable buffer, retry behaviour and DLQ, producers stay decoupled, and new consumers can subscribe without producer changes. SQS absorbs bursts and slow consumers that SNS push delivery alone would not.

</details>

<details>
<summary>How do SNS filter policies work and why are they useful?</summary>

A JSON policy on a subscription matches message attributes (or payload fields with the MessageBody scope) using exact, prefix, numeric and anything-but operators. SNS delivers only matching messages to that subscriber, reducing cost and consumer code that discards irrelevant events.

</details>

<details>
<summary>When would you choose EventBridge over SNS?</summary>

When you need content-based routing across many rules, events from AWS services or SaaS partners, cross-account or cross-region buses, input transformation, schema discovery, archive and replay, or scheduling. Choose SNS for very high throughput, simple fan-out and mobile, SMS or email delivery.

</details>

<details>
<summary>What delivery guarantees do SNS and EventBridge give, and what does that imply for consumers?</summary>

Both are at-least-once with retries, so duplicates can occur and ordering is not guaranteed (except SNS FIFO per group). Consumers need idempotent handlers, and you should configure DLQs for undeliverable messages.

</details>

<details>
<summary>What do EventBridge Pipes add?</summary>

A managed point-to-point integration from a source such as SQS, Kinesis, DynamoDB Streams or Kafka to a target, with optional filtering, enrichment and transformation steps, replacing custom glue code.

</details>

## Related

- [[amazon-sqs]] for the queue side of SNS fan-out
- [[messaging-patterns]] for fan-out, claim check and outbox patterns
- [[delivery-guarantees]] for idempotency and DLQs
- [[amazon-mq]] for managed brokers when you need protocol compatibility
- [[event-driven-architecture]] for event design and choreography
- [[choosing-a-broker]] for comparing AWS options with Kafka and RabbitMQ
- [[devops/serverless-lambda]] for Lambda targets and triggers
- [[realtime/push-notifications-webhooks]] for mobile push and webhook delivery
