---
title: "Design a notification system"
summary: "A multi-channel notification platform: push (APNs/FCM/web), SMS, email, in-app and webhooks; queues per channel, templates, user preferences, retries, deduplication, rate limits, provider failover and delivery tracking."
parent: case-studies
order: 50
level: intermediate
tags: [system-design, case-study, queues, notifications]
updated: 2026-12-09
sources:
  - https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
  - https://firebase.google.com/docs/cloud-messaging/concept-options
  - https://www.rfc-editor.org/rfc/rfc8030
  - https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
  - https://docs.aws.amazon.com/sns/latest/dg/welcome.html
---

## TL;DR

A **notification system** takes events ("order shipped", "someone liked your post") and delivers the right message to the right user over the right **channel** (mobile push, web push, SMS, email, in-app, webhook) at the right time. The architecture is a pipeline: **intake API, validation and preferences check, template rendering, per-channel priority queues, channel workers calling providers (APNs, FCM, Twilio, SES), retries with backoff, and delivery tracking**. The hard parts are reliability without duplicates, respecting user preferences and rate limits, and surviving provider failures.

## Explained simply

### The problem, before any jargon

Almost every app has to tell users things: "your code is 482913", "your order shipped", "Sam replied to your comment", "20% off this weekend". The naive version is one line of code inside each feature: when the order ships, call the email service. That breaks quickly.

- Users get the same message twice because a request was retried.
- A user who turned off marketing emails still receives them, or gets woken at 3 a.m.
- A big promotional send of millions of messages clogs everything, so a login code arrives ten minutes late and is useless.
- The SMS provider has an outage and messages silently vanish.
- Each feature team writes its own message wording, in one language, with no record of what was sent.

A **notification system** is one shared service that every other part of the app hands messages to. Its job is to deliver the right message, to the right person, over the right **channel** (mobile push, SMS, email, in-app inbox), at the right time, exactly once as far as the user can tell.

### The picture to keep in your head

Think of the mailroom of a large company.

- Departments drop requests at the front desk: "tell customer 42 their order shipped". The front desk is the **intake API**. Each request carries a reference number, the **idempotency key**, so if the same request is dropped off twice the desk recognises it and does not process it again (**deduplication**).
- Before writing anything, a clerk checks the customer's card on file: which channels they accept, which kinds of message they opted out of, their language, and their **quiet hours** (times not to disturb). That card file is the **preference service**.
- Another clerk fills in a pre-written form letter with the customer's name and order number, in their language. That is a **template**, and filling it in is **rendering**.
- Finished messages go into separate trays: one for phone calls, one for text messages, one for letters. Each tray is a **queue**, and urgent trays are kept apart from bulk trays so a pile of flyers never buries an urgent letter. That separation is **priority isolation**.
- Each tray has its own couriers, the **workers**, who hand messages to outside carriers, the **providers**: Apple's push service (APNs), Google's (FCM), an SMS company, an email company.
- If a carrier is busy, the courier waits and tries again, waiting longer each time (**exponential backoff**). If an address is permanently bad, the courier crosses it off for good. Messages that fail too many times go into a "needs a human" box, the **dead-letter queue (DLQ)**.
- A logbook records every attempt and what happened: the **delivery log**.

### Step by step: one "order shipped" message at night

Priya has push and email enabled for order updates, quiet hours from 22:00 to 07:00, and language set to Hindi. At 23:30 the shipping service sends an event with key `order-123-shipped`.

1. **Intake.** The service tries to store `order-123-shipped` with a 72-hour expiry. The key is new, so processing continues. (If shipping retries a minute later, the store fails, and the duplicate is dropped.)
2. **Preferences.** Order updates are allowed on push and email. But it is 23:30, inside quiet hours, and this is not a security message. The system schedules it for 07:00 instead of sending now.
3. **07:00, rendering.** The Hindi push and email templates are filled in with Priya's name and the order number.
4. **Queueing.** One message goes onto the push queue with ID `order-123-shipped:push`, another onto the email queue with ID `order-123-shipped:email`.
5. **Push, attempt 1.** The push worker calls FCM, which answers "temporarily unavailable". This is a **transient** failure, so the worker puts the message back with a delay of a random time up to 2 seconds.
6. **Push, attempt 2.** FCM accepts it. The log records `sent`, and later FCM's callback updates it to `delivered`.
7. **Email.** The email provider accepts it on the first try. Later a tracking link records `opened`.

Meanwhile, at 07:00, a 20 million message promotion is also going out. It sits on separate bulk queues throttled to about 5,500 messages per second (20 million in one hour). When another user requests a login code at that moment, it goes to the critical SMS queue with its own workers and arrives in about 2 seconds.

```mermaid
flowchart LR
  E["Event"] --> D["Dedupe"] --> P["Preferences"] --> T["Template"]
  T --> Q1["Push queue"] --> W1["Push worker"]
  T --> Q2["Email queue"] --> W2["Email worker"]
```

### Two kinds of failure, two responses

The rule that keeps the system both reliable and polite: tell transient failures apart from permanent ones.

- **Transient** (timeouts, server errors, "slow down" responses from the provider): retry, with growing waits (for example 1 s, 4 s, 16 s) plus a bit of randomness (**jitter**) so thousands of workers do not all retry at the same instant.
- **Permanent** (the device was uninstalled, the phone number unsubscribed, the email bounced): never retry. Delete the dead device token or add the address to a **suppression list**.

Retries mean a provider might receive the same message twice (it accepted the first, but its reply got lost). Passing the notification ID as the provider's collapse key lets the phone show only one.

### Why each channel is different

Every channel has its own rules, which is why each gets its own queue and workers. Push needs a **device token** per app install, and tokens expire. SMS is costly, limited to 160 plain characters per segment, and regulated per country. Email needs sender authentication (SPF, DKIM, DMARC) to avoid the spam folder, and marketing email must carry an unsubscribe link. The in-app inbox is simply rows in your own database that the app reads.

### How big does it get?

With 10 million daily users each getting 5 notifications a day, that is 50 million a day, about 600 per second on average and perhaps 6,000 per second at peak. Each message is under 1 KB, so storage and bandwidth are easy. The real limits are how fast each provider will accept messages from you.

### When you will meet this

- A system design interview prompt: "design a notification service" or "how would you send OTPs and marketing at scale".
- Bugs where users get duplicates, get messages they opted out of, or get them at night.
- Login codes arriving late during a sale or campaign: a sign that urgent and bulk traffic share a queue.
- Messages that "disappear": usually no retry, no DLQ or no delivery log.

## Core idea

### Requirements

**Functional**
- Support channels: **push** (iOS via APNs, Android via FCM, browsers via Web Push), **SMS**, **email**, **in-app/inbox**, and optionally **webhook** and chat integrations (Slack).
- Triggers: event-driven (service emits an event), scheduled (reminders), and bulk campaigns (marketing blast).
- User **preferences**: per channel and per category opt in/out, quiet hours, language, frequency caps.
- Templates with localization and personalization.
- Delivery status and analytics (sent, delivered, opened, clicked, failed).

**Non-functional**
- Soft real-time for transactional messages (OTP in seconds), minutes acceptable for marketing.
- **At-least-once** delivery with deduplication so users do not get the same notification twice.
- Scalable to bursts (a flash sale sends 50 million messages), highly available, extensible (add a channel without rewriting).

### Notification types and priorities

| Type | Example | Latency need | Preference rules |
| --- | --- | --- | --- |
| **Transactional / critical** | OTP, password reset, payment receipt | Seconds, highest priority | Cannot be disabled (legal/security) |
| **Alerts / activity** | New message, someone followed you | Seconds to a minute | User controls per category |
| **Reminders / scheduled** | Appointment tomorrow | At a precise time | Per category |
| **Digests** | Weekly summary | Batch window | Aggregate many events into one |
| **Marketing / bulk** | Promo campaign | Minutes to hours | Explicit opt-in, unsubscribe required, throttled |

Separate queues and workers per priority so a marketing blast never delays an OTP.

### Estimates (illustrative)

10 million DAU, average 5 notifications per user per day: 50 million/day, about 600 per second average, 10x peak = 6,000/s. A campaign of 20 million messages over 1 hour is 5,500/s. Each message is small (under 1 KB payload) so queue storage is tiny; the limiting factors are **provider rate limits** and **per-channel concurrency**, not bandwidth. Provider throughput (email via SES per account quota, SMS carrier throughput per sender number) is typically the constraint you design around.

### High-level architecture

```mermaid
flowchart LR
  S["Services emit events"] --> API["Notification API / event consumer"]
  API --> V["Validate + dedupe + idempotency"]
  V --> PR["Preference + rules check"]
  PR --> T["Template + localization"]
  T --> Q1["Queue: push"]
  T --> Q2["Queue: SMS"]
  T --> Q3["Queue: email"]
  T --> Q4["Queue: in-app"]
  Q1 --> W1["Push workers"] --> APNS["APNs / FCM / Web Push"]
  Q2 --> W2["SMS workers"] --> SMS["SMS provider"]
  Q3 --> W3["Email workers"] --> EM["Email provider"]
  Q4 --> W4["Inbox writer"] --> DB[("Inbox store")]
  W1 --> L[("Delivery log")]
  W2 --> L
  W3 --> L
  APNS -.callbacks.-> WH["Provider webhooks"] --> L
  L --> AN["Analytics"]
```

### Component deep dives

#### 1. Intake and idempotency
Callers send `POST /v1/notifications` with `user_id`, `type`, `data`, and an **idempotency key** (for example `order-123-shipped`). The service stores the key with a TTL (24 to 72 hours) in Redis or a DB unique index; a repeat returns the original result. This prevents duplicates from retried upstream calls (see [[idempotency-exactly-once]]). Large systems prefer **event-driven intake**: services publish domain events to Kafka and a rules engine maps events to notifications, so product teams add notifications without calling an API.

#### 2. User preferences and rules
A **preference service** stores per user: channel settings, category subscriptions, quiet hours with time zone, language, device tokens. Rules applied before sending:
- Is the category enabled for this channel? (Critical types bypass.)
- **Quiet hours / Do Not Disturb**: delay until morning (schedule), except critical.
- **Frequency caps**: at most N marketing messages per day; collapse bursts ("5 people liked your post") into one.
- **Suppression lists**: hard bounces, spam complaints, unsubscribed numbers.
Cache preferences in Redis; invalidate on change.

#### 3. Templates
Store templates by `(template_id, channel, locale, version)` with variables (`Hi {{name}}, your order {{order_id}} shipped`). Render in the pipeline, not in callers, so wording and localization are centrally controlled. Sanitize variables to avoid HTML injection in email. Keep template versions for audit.

#### 4. Per-channel queues and workers
One queue (or topic) per channel and priority. Why separate: different providers, rate limits, retry policies and failure modes. Workers pull, call the provider with bounded concurrency, and record the outcome. Scale workers by queue depth. Kafka partitions by `user_id` keep per-user ordering when needed; SQS standard queues (at-least-once, unordered) suffice for most; see [[messaging/choosing-a-broker]] and [[messaging/delivery-guarantees]].

#### 5. Channel specifics

| Channel | Provider / protocol | Key facts | Gotchas |
| --- | --- | --- | --- |
| **iOS push** | **APNs** over HTTP/2 with token or certificate auth | Device token per app install; payload limit about 4 KB; priority 5 vs 10 | Tokens rotate; invalid tokens return errors (410 Unregistered) that you must act on |
| **Android push** | **FCM** HTTP v1 API | Message types: notification vs data; topics; collapse keys; TTL | Doze mode delays low-priority messages; token refresh |
| **Web push** | W3C Push API with VAPID, RFC 8030/8292 | Browser push services (per browser vendor) | Requires user permission and service worker; encrypted payloads |
| **SMS** | Aggregators (for example Twilio, Vonage, SNS) over carriers | 160 chars (GSM-7) or 70 (Unicode) per segment; sender ID registration; per-country regulations | Expensive, rate-limited per number, delivery receipts are carrier-dependent |
| **Email** | SMTP or API (SES, SendGrid, Postmark) | SPF, DKIM and DMARC authentication for deliverability; bounce and complaint feedback | IP/domain reputation; warm up new senders; unsubscribe link legally required for marketing |
| **In-app / inbox** | Your own store, delivered through WebSocket/polling | Unread counts, mark read | Fanout for broadcast to millions: store once, per-user read state |
| **Webhook** | HTTP POST to customer endpoint, signed (HMAC) | Retry with backoff, timeouts | Customer endpoint down; need dead-letter and replay |
| **Chat (Slack/Teams)** | Provider APIs | Rate limits per workspace | Token revocation |

#### 6. Retries, backoff and dead letters
Failures fall into classes:
- **Transient** (timeouts, 5xx, provider throttling 429): retry with **exponential backoff and jitter** (for example 1 s, 4 s, 16 s, up to a max), respecting `Retry-After`.
- **Permanent** (invalid token, unsubscribed number, malformed payload): do not retry; mark and remove the device token or suppress the address.
- After max attempts: send to a **dead-letter queue (DLQ)** for inspection and optional replay.
Because retries cause duplicates (provider accepted, ack lost), include a **notification ID** as the provider's idempotency/collapse key where supported (APNs `apns-collapse-id`, FCM `collapse_key`).

#### 7. Rate limiting and protection
- **Outbound** limits to each provider (token bucket per provider and per sender) to avoid being throttled or banned; see [[design-rate-limiter]].
- **Per-user** caps to avoid spamming.
- **Backpressure**: if a provider is slow, queues grow; do not drop critical traffic. Shed or delay marketing first.
- **Provider failover**: configure a secondary SMS/email provider; a **circuit breaker** (see [[backend/resilience-patterns]]) trips after consecutive failures and routes to the backup.

#### 8. Scheduling and bulk sends
Scheduled notifications live in a delay structure: a database table indexed by `send_at` polled by a scheduler, a Redis sorted set scored by time, or a managed scheduler (SQS delay up to 15 minutes; EventBridge Scheduler for long delays). Campaign blasts are broken into chunks (for example 10,000 recipients per job), expanded into per-user messages by workers, and throttled.

#### 9. Tracking and observability
Persist a **delivery log** per notification and attempt: `queued, sent, delivered, failed, opened, clicked`. "Delivered" comes from provider callbacks or delivery receipts, "opened" and "clicked" from tracking pixels and redirect links (be mindful of privacy rules and Apple Mail Privacy Protection inflating opens). Dashboards: success rate per provider, queue lag, latency from event to delivery, bounce and complaint rate (email reputation requires complaints below roughly 0.1%).

### Data model (simplified)

```mermaid
erDiagram
  USER ||--o{ DEVICE : "has"
  USER ||--|| PREFERENCES : "has"
  NOTIFICATION ||--o{ ATTEMPT : "tracked by"
  TEMPLATE ||--o{ NOTIFICATION : "renders"
  DEVICE {
    string device_id PK
    string user_id
    string platform
    string token
    datetime last_seen
  }
  NOTIFICATION {
    string id PK
    string user_id
    string category
    string channel
    string status
    datetime created_at
  }
  ATTEMPT {
    string notification_id
    int attempt_no
    string provider_response
    datetime ts
  }
```

## Example

### Event intake with idempotency, preferences and routing (Python)

```python
import json, os, redis, time

r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)

def handle_event(evt: dict):
    """evt = {id, user_id, category, data}; id doubles as the idempotency key."""
    if not r.set(f"idem:{evt['id']}", 1, nx=True, ex=72 * 3600):
        return "duplicate"                                    # already processed

    prefs = load_preferences(evt["user_id"])                  # cached in Redis
    channels = [c for c in prefs.channels_for(evt["category"])]   # e.g. ["push", "email"]
    if not channels:
        return "suppressed"

    if prefs.in_quiet_hours(now=time.time()) and evt["category"] != "security":
        schedule(evt, at=prefs.quiet_hours_end())             # delay, do not drop
        return "scheduled"

    for ch in channels:
        body = render(template_for(evt["category"], ch, prefs.locale), evt["data"])
        queue(ch, priority=priority_of(evt["category"])).send(
            json.dumps({"notification_id": f"{evt['id']}:{ch}", "user_id": evt["user_id"], "body": body})
        )
    return "queued"
```

### Retry worker with backoff and token cleanup (TypeScript)

```ts
async function deliverPush(job: { notificationId: string; token: string; body: string; attempt: number }) {
  const res = await fcm.send({ token: job.token, data: { body: job.body }, android: { collapseKey: job.notificationId } });
  if (res.ok) return log(job.notificationId, "sent");

  if (res.error === "UNREGISTERED") {            // permanent: token is dead
    await devices.remove(job.token);
    return log(job.notificationId, "failed_permanent");
  }
  if (job.attempt >= 5) return dlq.send(job);    // give up after 5 tries

  // transient (UNAVAILABLE, QUOTA_EXCEEDED): exponential backoff with full jitter
  const delayMs = Math.random() * Math.min(60_000, 1000 * 2 ** job.attempt);
  await pushQueue.sendDelayed({ ...job, attempt: job.attempt + 1 }, delayMs);
}
```

### Worked scenario: OTP during a marketing blast

A 20 million message campaign is queued on `email-bulk` and `push-bulk`. A user requests an OTP at the same time: it goes to `sms-critical`, which has its own workers and reserved provider throughput. The blast drains slowly at its throttled 5,500/s; the OTP is delivered in about 2 seconds. Without priority isolation the OTP would wait behind the backlog.

## Pitfalls

- **One shared queue for everything**: bulk traffic starves critical messages; isolate by priority and channel.
- **Retrying permanent failures**: hammering dead tokens damages sender reputation and wastes quota; classify errors.
- **No deduplication**: upstream retries and your own retries send the same message twice; use idempotency keys and provider collapse IDs.
- **Ignoring time zones and quiet hours**: 3 a.m. marketing pushes cause uninstalls and complaints.
- **No unsubscribe/compliance handling**: marketing email and SMS need consent and opt-out (CAN-SPAM in the US, GDPR/ePrivacy in the EU, and similar rules elsewhere); store consent records.
- **Treating "accepted by provider" as "delivered"**: use callbacks and receipts, and measure real delivery rate.
- **Sending raw user input into templates**: injection into email HTML or SMS spoofing; escape and validate.
- **No DLQ or replay**: failed messages vanish; keep them for inspection and re-drive.

> **Note:** Email deliverability is a system of its own: authenticate with SPF, DKIM and DMARC, separate transactional and marketing sending domains/IPs, honour bounces and complaints immediately. A bad blast can land your OTP emails in spam.

## Revision questions

<details>
<summary>How do you prevent duplicate notifications?</summary>

Require an idempotency key per logical notification and record it (Redis SET NX with TTL or a unique DB constraint) before processing; make workers idempotent using a notification ID, and pass collapse IDs to providers. Because retries are at-least-once, deduplication is the way to get effectively-once behaviour.

</details>

<details>
<summary>Why separate queues per channel and priority?</summary>

Channels have different providers, rate limits and failure modes, and priorities have different latency needs. Separate queues and worker pools stop a slow SMS provider or a marketing blast from delaying OTPs, and let you scale and throttle each independently.

</details>

<details>
<summary>How do you handle a provider outage?</summary>

Detect failures with a circuit breaker, retry transient errors with exponential backoff and jitter, fail over to a secondary provider for that channel, keep messages in the queue (durable) while it is down, and use a DLQ for those exceeding max attempts. Shed non-critical traffic first.

</details>

<details>
<summary>How do you implement user preferences and quiet hours?</summary>

A preference service stores per-user, per-category, per-channel settings and time zone; the pipeline checks it (cached) before enqueueing. Critical categories bypass opt-outs; others are delayed to the end of quiet hours using a scheduler; frequency caps and digest aggregation reduce volume.

</details>

<details>
<summary>How do you send a campaign to 50 million users without overwhelming anything?</summary>

Split the campaign into chunked jobs, expand to per-user messages in workers, enqueue to a bulk-priority queue, throttle workers to provider rate limits, and spread sends over a window. Monitor queue lag and bounce/complaint rates, and keep critical queues separate.

</details>

<details>
<summary>How do you know a notification was delivered?</summary>

Provider acceptance only means it was queued. Use APNs/FCM response codes, SMS delivery receipts, email provider events (delivered, bounced, complained), and open/click tracking via callbacks, recorded in a delivery log per attempt.

</details>

## Related

- [[messaging/messaging-patterns]] and [[messaging/choosing-a-broker]] for queue choices
- [[messaging/delivery-guarantees]] for at-least-once and dedupe
- [[idempotency-exactly-once]] for idempotency keys
- [[design-rate-limiter]] for provider and per-user throttling
- [[realtime/push-notifications-webhooks]] for push and webhook mechanics
- [[backend/resilience-patterns]] for retries, circuit breakers and fallbacks
- [[design-chat-system]] for the offline push path
- [[case-studies]] for the framework used on this page
