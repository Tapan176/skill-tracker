---
title: "Amazon SQS"
summary: "AWS's fully managed queue: standard vs FIFO queues, visibility timeout, long polling, dead-letter queues and redrive, message groups and deduplication IDs, batching, Lambda triggers and the limits that matter."
parent: null
order: 30
level: intermediate
tags: [messaging, aws, sqs, queues]
updated: 2026-12-08
sources:
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
  - https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
  - https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html
---

## TL;DR

**Amazon SQS (Simple Queue Service)** is a serverless, pull-based message queue: you create a queue, producers call `SendMessage`, consumers call `ReceiveMessage` and then `DeleteMessage`. **Standard queues** give nearly unlimited throughput with at-least-once delivery and best-effort ordering; **FIFO queues** give ordering per message group and 5-minute deduplication at lower throughput. A message that is received but not deleted before its **visibility timeout** ends reappears, which is how retries work.

## Core idea

### What SQS is (and is not)

SQS is a managed, regional, highly available queue with no servers, brokers or capacity to run. It speaks HTTPS APIs (no persistent connections, no AMQP). It is a **queue**, not a pub/sub bus or a log: each message goes to one consumer, and a deleted message is gone. For fan-out put **SNS** in front ([[sns-eventbridge]]); for replay and streaming use [[kafka]] or Kinesis. Compared with running [[rabbitmq]], you give up routing flexibility and protocol features and gain zero operations. Message size limit: up to 1 MiB (raised from 256 KiB in 2025; check the current quota page). Messages are retained 4 days by default, configurable from 60 seconds to 14 days.

### The message life cycle

```mermaid
stateDiagram-v2
  [*] --> Available: SendMessage
  Available --> InFlight: ReceiveMessage
  InFlight --> Deleted: DeleteMessage
  InFlight --> Available: visibility timeout expires or timeout set to 0
  Available --> Expired: retention period passes
  InFlight --> DeadLetter: receive count exceeds maxReceiveCount
  DeadLetter --> [*]
  Deleted --> [*]
```

1. **SendMessage** puts a message in the queue (optionally with a delay).
2. **ReceiveMessage** returns up to 10 messages and makes them **invisible** to other consumers for the **visibility timeout**. They are "in flight".
3. If the consumer finishes, it calls **DeleteMessage** with the **receipt handle** from that specific receive.
4. If the consumer crashes or is slow, the timeout expires and the message becomes visible again for another consumer. Each receive increments the **receive count**.

There is no explicit nack. To retry sooner, call `ChangeMessageVisibility` with 0 (or a short backoff value).

### Standard vs FIFO

| | Standard | FIFO |
| --- | --- | --- |
| Throughput | Nearly unlimited | Default quotas per API action (hundreds of transactions per second; thousands with batching; **high throughput mode** raises this much further, region dependent) |
| Delivery | At least once; occasional duplicates | Exactly-once processing within the 5-minute dedup window |
| Ordering | Best effort | Strict per **message group** |
| Queue name | Any | Must end in `.fifo` |
| Dedup | None | `MessageDeduplicationId` or content-based |
| Features | Per-message delay supported | Per-queue delay only; no per-message timer |
| Use for | High volume, idempotent work | Ordered per entity, deduplicated commands |

### FIFO details

- **MessageGroupId** (required): messages with the same group id are delivered in order, and only one consumer at a time holds in-flight messages of a group, so a group is processed serially. Different groups are processed in parallel. Choose a fine-grained key (customer id, order id) so you get parallelism; a single group id means a single sequential consumer.
- **MessageDeduplicationId**: if two messages with the same dedup id are sent within **5 minutes**, the second is accepted but not delivered. Enable **content-based deduplication** to use a SHA-256 hash of the body when you do not supply an id.
- A failed message blocks later messages in its group until it succeeds, expires or is dead-lettered; keep handlers fast and use a DLQ.
- **Deduplication scope** and **throughput limit** can be set per queue or per message group (high-throughput FIFO).

### Visibility timeout

Default **30 seconds**, range 0 seconds to **12 hours**. Set it above the time a worker needs (a common rule is at least 6 times the function timeout when using Lambda). A worker that needs longer can extend its lease with `ChangeMessageVisibility`. A timeout that is too short produces duplicate processing; too long delays retry after a crash. Visibility timeout is set per queue and can be overridden per receive call.

### Long polling vs short polling

**Short polling** (the default if `WaitTimeSeconds` is 0) queries a subset of servers and may return empty responses even when messages exist; it costs a request per poll. **Long polling** (`WaitTimeSeconds` up to **20 seconds**) waits until a message arrives or the wait ends, queries all servers, reduces empty responses and cost, and lowers latency. Use long polling nearly always: set `ReceiveMessageWaitTimeSeconds=20` on the queue.

### Batching

`SendMessageBatch`, `DeleteMessageBatch` and `ChangeMessageVisibilityBatch` take up to **10 messages** per call (the total payload limit also applies). `ReceiveMessage` returns up to 10. Batching cuts API requests (and cost) roughly tenfold, and each entry succeeds or fails independently: always check the per-entry `Failed` list.

### Delay queues and message timers

`DelaySeconds` hides a new message for 0 to **15 minutes**, set on the queue or per message on standard queues. For longer schedules use EventBridge Scheduler or Step Functions.

### Dead-letter queues and redrive

A **redrive policy** on the source queue names a DLQ and `maxReceiveCount`. When a message has been received that many times without deletion, SQS moves it to the DLQ. Rules and tips:

- The DLQ must be the same type as the source (standard with standard, FIFO with FIFO) and in the same account and region.
- Message retention for a DLQ is measured from the **original enqueue time**, so give the DLQ a longer retention than the source (for example 14 days).
- **DLQ redrive** (console, or `StartMessageMoveTask` API) moves messages back to the source queue or another destination once you have fixed the bug.
- Set `maxReceiveCount` to 3 to 5 for typical work; alarm on the `ApproximateNumberOfMessagesVisible` metric of the DLQ.

### Security and other features

- **Encryption** at rest: SSE-SQS (default, SQS-owned keys) or SSE-KMS (your KMS key); encryption in transit via HTTPS.
- **Access**: IAM policies and queue resource policies (needed to let SNS or EventBridge send to a queue, or to allow cross-account access).
- **VPC endpoints** keep traffic off the public internet.
- **Message attributes**: up to 10 typed key-value pairs per message, separate from the body.
- Counts such as `ApproximateNumberOfMessages` are approximate. Stable limits: 120,000 in-flight messages for standard queues, 20,000 for FIFO (check the quota page).

### Lambda as a consumer

An **event source mapping** polls the queue for you and invokes your function with a batch.

- **Batch size**: up to 10 for FIFO; up to 10,000 for standard queues when you also set a **batching window** (up to 300 seconds).
- **Partial batch failures**: return `batchItemFailures` listing the failed message ids (enable `ReportBatchItemFailures`); otherwise one failure causes the whole batch to be retried, including the ones that already succeeded.
- **Scaling**: Lambda scales pollers with queue depth; use **maximum concurrency** on the mapping to protect downstream systems. For FIFO, concurrency is bounded by the number of active message groups.
- **Visibility timeout** on the queue must be at least the function timeout (AWS recommends about 6 times, plus the batching window).
- Failed messages return to the queue (after the timeout) and go to the DLQ per the redrive policy. Configure the DLQ on the **queue**, not on the Lambda function.

```mermaid
flowchart LR
  P["Producer"] --> Q["SQS queue"]
  Q -->|"batch up to 10 or window"| L["Lambda"]
  L -->|"success: auto delete"| Q
  Q -->|"after maxReceiveCount"| D["Dead-letter queue"]
  D -->|"redrive"| Q
```

### Cost model

You pay per request (each 64 KiB chunk of payload counts as one request), plus data transfer. Long polling, batching and avoiding empty receives are the main levers. First million requests per month are free. Check the pricing page for current rates rather than relying on remembered figures.

## Explained simply

SQS is a lost-property office with a "borrow" rule. When a worker takes an item to deal with, a sign goes up saying "being handled for 30 seconds". If the worker returns and says "done", the item is removed (delete). If the worker vanishes, the sign expires and the item goes back on the shelf for someone else. If one item has been borrowed five times and never finished, it gets moved to the "problem items" room (DLQ). FIFO adds numbered lanes: items in the same lane are handled strictly in order and one at a time, but different lanes run in parallel.

## Example

### Create queues and send/receive (AWS CLI)

```bash
# Standard queue with long polling and a DLQ
$ aws sqs create-queue --queue-name orders-dlq \
    --attributes MessageRetentionPeriod=1209600
$ DLQ_ARN=$(aws sqs get-queue-attributes \
    --queue-url "$DLQ_URL" --attribute-names QueueArn \
    --query 'Attributes.QueueArn' --output text)

$ aws sqs create-queue --queue-name orders --attributes "{
    \"VisibilityTimeout\":\"60\",
    \"ReceiveMessageWaitTimeSeconds\":\"20\",
    \"RedrivePolicy\":\"{\\\"deadLetterTargetArn\\\":\\\"$DLQ_ARN\\\",\\\"maxReceiveCount\\\":\\\"5\\\"}\"
  }"
{ "QueueUrl": "https://sqs.<region>.amazonaws.com/<account-id>/orders" }

$ aws sqs send-message --queue-url "$QUEUE_URL" --message-body '{"orderId":"o-1"}'
$ aws sqs receive-message --queue-url "$QUEUE_URL" --max-number-of-messages 10 --wait-time-seconds 20
```

### Worker loop (Python, boto3)

```python
import os, boto3, json

sqs = boto3.client("sqs")
QUEUE_URL = os.environ["QUEUE_URL"]

def run():
    while True:
        resp = sqs.receive_message(
            QueueUrl=QUEUE_URL,
            MaxNumberOfMessages=10,
            WaitTimeSeconds=20,            # long polling
            VisibilityTimeout=60,
        )
        for m in resp.get("Messages", []):
            try:
                handle(json.loads(m["Body"]))   # must be idempotent
                sqs.delete_message(QueueUrl=QUEUE_URL, ReceiptHandle=m["ReceiptHandle"])
            except Exception:
                pass    # leave it: it reappears after the timeout and eventually hits the DLQ
```

Complexity: each loop processes up to 10 messages per API call; scale out by running more workers. Because standard queues can duplicate messages, `handle` must tolerate repeats ([[delivery-guarantees]]).

### Sending to a FIFO queue (TypeScript, AWS SDK v3)

```ts
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
const sqs = new SQSClient({});

await sqs.send(new SendMessageCommand({
  QueueUrl: process.env.FIFO_QUEUE_URL,        // ends with .fifo
  MessageBody: JSON.stringify({ orderId: "o-1", step: "paid" }),
  MessageGroupId: "customer-42",               // ordering and parallelism unit
  MessageDeduplicationId: "o-1:paid",          // retry-safe for 5 minutes
}));
```

### Lambda partial batch response (Python)

```python
def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            process(record["body"])
        except Exception:
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}   # only these are retried
```

## Pitfalls

- **Visibility timeout shorter than processing time.** Causes duplicates and a growing receive count that sends healthy messages to the DLQ. Extend it dynamically or raise it.
- **Assuming standard queues are ordered or exactly-once.** They are neither. Make consumers idempotent.
- **One MessageGroupId for everything on FIFO.** Serialises the whole queue to one consumer at a time. Use a per-entity key.
- **Dedup window misunderstanding.** FIFO dedup lasts 5 minutes only; a producer retry after that creates a duplicate.
- **Short polling in a loop.** Burns requests and money and returns empty. Use long polling.
- **Deleting with the wrong receipt handle.** A handle is only valid for that receive; if the message was received again, deleting with an old handle may fail or not delete.
- **Lambda batch with no partial failure reporting.** One poison record reprocesses the whole batch; enable `ReportBatchItemFailures`.
- **Long delays and big backlogs.** Delay is capped at 15 minutes and retention at 14 days; DLQ retention counts from original enqueue, so old messages can expire the moment they land in the DLQ.

> **Note:** SQS limits and quotas change over time (message size and FIFO throughput both increased recently). Treat figures here as of late 2026 and confirm on the AWS quota page before designing around an exact number.

## Revision questions

<details>
<summary>Explain the visibility timeout and what happens when a consumer crashes mid-processing.</summary>

On receive, a message is hidden from other consumers for the visibility timeout. If the consumer deletes it in time, it is gone. If the consumer crashes, no delete arrives, the timeout expires, and the message becomes visible and is delivered again with an incremented receive count. After `maxReceiveCount` receives it moves to the DLQ.

</details>

<details>
<summary>How do standard and FIFO queues differ, and when do you choose FIFO?</summary>

Standard: nearly unlimited throughput, at-least-once, best-effort order. FIFO: strict ordering per message group, five-minute deduplication, lower throughput (raised by high-throughput mode). Choose FIFO when order per entity or deduplication matters (state transitions of an order, financial commands) and use many message groups to keep parallelism.

</details>

<details>
<summary>What are message group ID and deduplication ID?</summary>

The message group id defines the ordering and concurrency unit: messages in a group are delivered in order and one in-flight at a time per group, while groups run in parallel. The deduplication id (or content hash) makes a resend within five minutes a no-op so producer retries do not create duplicates.

</details>

<details>
<summary>Why use long polling?</summary>

Long polling (WaitTimeSeconds up to 20) holds the request open until a message arrives, queries all SQS servers, and avoids empty responses. It reduces cost, cuts latency and avoids false empties of short polling.

</details>

<details>
<summary>How do you wire SQS to Lambda safely?</summary>

Use an event source mapping with a suitable batch size and window, return partial batch failures, set the queue visibility timeout to several times the function timeout, configure the DLQ on the queue with a sensible maxReceiveCount, use maximum concurrency to protect downstream systems, and keep handlers idempotent.

</details>

<details>
<summary>How do you fan a message out to several consumers with SQS?</summary>

An SQS message goes to one consumer, so publish to an SNS topic (or an EventBridge bus) and subscribe one SQS queue per consumer. Each queue buffers and retries independently.

</details>

## Related

- [[sns-eventbridge]] for fan-out and event routing in front of SQS
- [[delivery-guarantees]] for at-least-once, idempotency and DLQ design
- [[messaging-fundamentals]] for queue vs pub/sub vs log
- [[amazon-mq]] for when protocol compatibility pushes you to a managed broker instead
- [[choosing-a-broker]] for SQS vs RabbitMQ vs Kafka
- [[devops/serverless-lambda]] for Lambda triggers and scaling
- [[backend/message-queues]] for the application-level overview
- [[devops/aws-core]] for IAM and regional basics
