---
title: "Push notifications and webhooks"
summary: "Server-to-device and server-to-server event delivery: APNs, FCM and Web Push flows, tokens and payloads, webhook design, HMAC signatures, replay protection, retries with backoff, idempotency and dead-letter handling."
parent: null
order: 80
level: intermediate
tags: [realtime, push, webhooks, hmac, idempotency]
updated: 2026-12-09
sources:
  - https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns
  - https://firebase.google.com/docs/cloud-messaging/concept-options
  - https://datatracker.ietf.org/doc/html/rfc8030
  - https://datatracker.ietf.org/doc/html/rfc8292
  - https://www.standardwebhooks.com/
  - https://docs.stripe.com/webhooks
---

## TL;DR

A **push notification** is a message that reaches a user's device even when your app is closed, delivered through the platform vendor's service: APNs (Apple), FCM (Google), or a browser's Web Push service. A **webhook** is the server-to-server equivalent: your system sends an HTTP POST to a URL the receiver registered when something happens. Both are "do not make me poll" tools, both are at-least-once and unordered in practice, so you need signatures, retries with backoff and idempotent handlers.

## Explained simply

### The problem, before any jargon

Sometimes something happens on your server and someone else needs to know, but the other side is not listening on an open connection. Two common cases:

- A human: your app is closed on their phone, and a message just arrived for them. You want their phone to buzz.
- A program: a customer's system must learn that a payment succeeded, without asking your API every few seconds.

Asking again and again (polling) wastes effort. The better pattern is: **tell them when it happens**. For humans that is a **push notification**. For programs it is a **webhook**: your server sends an HTTP `POST` to a URL the customer registered earlier.

Neither is a guaranteed live stream. Both only say "something happened". The real data stays in your database, and the receiver can fetch the latest state when it needs it.

### The picture to keep in your head

**Push** is a hotel front desk with a phone line to every room. You never knock on the guest's door yourself. You give the desk (Apple's APNs, Google's FCM, or a browser's push service) a room number and a note. The desk delivers it when the guest is in. The room number is a **device token**: a string that identifies one app installed on one device. Your server stores it next to the user.

**A webhook** is you posting a letter to another company's mailbox each time something happens. The receiving company:

- checks the **signature** on the envelope to be sure it truly came from you (**HMAC**, explained below),
- ignores any letter it has already read (**idempotency**),
- sends back a "received" slip quickly (a `200` response).

If you get no slip, you post the letter again later (**retry**). That means the same letter can arrive twice. The analogy bends here: a real letter is not reposted unless lost, but a webhook sender cannot tell whether the letter or the slip was lost, so duplicates are normal.

### Step by step: one push, from token to buzz

1. The user installs your app and accepts the notification permission prompt.
2. The phone's OS registers with the vendor (APNs for iPhone, FCM for Android) and gives your app a token.
3. Your app uploads the token to your server: "token T belongs to user 42".
4. Later, user 42 gets a message. Your server sends a request to the vendor, naming token T and a small payload (about 4 KB maximum), such as a title and body.
5. The vendor holds the phone's single power-efficient connection and delivers the notification, even if your app is closed.
6. If the vendor answers "this token is no longer valid" (APNs: `410 Unregistered`; FCM: `UNREGISTERED`), you delete the token. Tokens change after reinstalls and restores.

A successful response from the vendor means "accepted", not "shown" or "read". Track opens inside your app.

### Step by step: one webhook, with a duplicate

A payment provider sends your shop the event `evt_901`, "payment succeeded".

1. The provider builds the body (JSON text) and a timestamp.
2. It computes a signature: `HMAC_SHA256(secret, timestamp + "." + body)`. An **HMAC** is a short code that only someone knowing the shared secret could produce, and any change to the body changes the code. It sends the signature in a header.
3. Your server receives the request and reads the **raw bytes** of the body. (Parsing the JSON and re-writing it changes bytes and breaks the check.)
4. It recomputes the HMAC with its own copy of the secret and compares in constant time (so response timing leaks nothing). A mismatch gets a `401` and nothing else happens.
5. It checks the timestamp is recent (for example within 5 minutes). That blocks **replay**: an attacker re-sending an old, genuine request.
6. It tries to insert `evt_901` into a table with a unique constraint, in the same database transaction as the order update. This is the idempotency step.
7. It enqueues the work and replies `200` within a few seconds.

Now suppose your reply is lost on the way back. The provider sees a timeout and retries later with the exact same `evt_901`. At step 6 the insert fails because the ID already exists, so your handler skips the work and still answers `200`. The order is not processed twice.

### How senders retry

A sender uses **at-least-once delivery**: no `2xx` in time means try again. Typical spacing grows with **exponential backoff**, for example 1 minute, 5 minutes, 30 minutes, 2 hours, 6 hours (an illustrative schedule; Stripe retries for up to 3 days in live mode), plus random jitter so retries do not all land together. Retry on `5xx`, timeouts and `429`. Most other `4xx` codes are not retried, and `410 Gone` means "stop, disable this endpoint". Events that never succeed go to a dead-letter queue, so the customer can press "resend".

Order is not guaranteed. Include an event time and a resource version so a receiver can ignore a stale event that arrives late.

Because customers supply the URL, a sender must also defend itself against **SSRF**: someone registering a URL that points to your internal network or cloud metadata address. Block private and loopback ranges.

### Web push in one paragraph

Browsers use the same idea. The page asks permission, the browser's own push service returns a **subscription** (an endpoint URL plus encryption keys), and your server posts an encrypted message to that endpoint, signed with your **VAPID** key. The browser then wakes your service worker, which shows the notification.

### How you will use this

- Store tokens as `(user, device, token, last seen)` and delete invalid ones as soon as the vendor says so.
- Use a collapse key for "latest wins" messages (unread count, score) so a phone coming back online does not receive 50 stale alerts.
- Ask for notification permission after the user has seen the value of it. A denial is hard to undo.
- As a webhook receiver: verify the signature on the raw body, check the timestamp, dedupe on the event ID, answer fast, work later.
- As a webhook sender: sign every request, retry with backoff, log each attempt, and offer a replay option. See [[server-sent-events]] and [[websockets-protocol]] if the user is already inside your app and a live stream is better.

## Core idea

### Two delivery problems

| | Push notification | Webhook |
| --- | --- | --- |
| Target | A device or browser (a human) | A server endpoint (a program) |
| Transport | Vendor-controlled persistent connection | Your HTTP client to their HTTPS URL |
| Who holds the connection | The OS keeps one connection to APNs/FCM for all apps | None; one request per event |
| Addressing | Device **token** / registration id / push subscription | URL registered by the customer |
| Failure signal | Token invalid, device offline | HTTP status, timeout |
| Security | Provider credentials, encrypted payload (Web Push) | HMAC signature, TLS, replay window |

Neither is a real-time stream with guarantees. Both are best-effort notifications that something happened; the source of truth stays in your database (and the client should re-fetch state when it opens).

### Mobile push: the three-party flow

Your server never talks to the phone directly. The phone holds one battery-efficient connection to the vendor's push service. Your app asks the OS for a **device token** (APNs) or **registration token** (FCM), you store it against the user, and later your server sends a message to the vendor, which routes it.

```mermaid
sequenceDiagram
  participant App as Mobile app
  participant OS as OS push client
  participant V as APNs or FCM
  participant S as Your server
  App->>OS: request notification permission and token
  OS->>V: register device
  V-->>OS: device token
  OS-->>App: token
  App->>S: upload token for user 42
  S->>V: send message to token with payload
  V-->>OS: deliver when device is reachable
  OS-->>App: show notification or wake app
```

#### APNs (Apple Push Notification service)

- Sent over **HTTP/2** to `api.push.apple.com` (production) or `api.sandbox.push.apple.com` (development). The path contains the device token.
- Authentication: **token-based** (a JWT signed with an ES256 `.p8` key from your Apple developer account, valid up to an hour, reuse it) or certificate-based (older, per-app).
- Key headers: `apns-topic` (the app bundle id), `apns-push-type` (`alert`, `background`, `voip`, `liveactivity`, and others), `apns-priority` (`10` immediate, `5` power-conserving, `1` low), `apns-expiration` (a UNIX time after which APNs drops it; `0` means attempt once and discard) and `apns-collapse-id` (a later message with the same id replaces the earlier one).
- Payload limit: 4 KB (5 KB for VoIP). The JSON has an `aps` dictionary: `alert`, `badge`, `sound`, `content-available: 1` for silent background fetch, `mutable-content: 1` so a notification service extension can modify it.
- APNs keeps only the **latest** notification per app per device while the device is offline.
- If a token is no longer valid, APNs replies `410 Unregistered`; delete it.

#### FCM (Firebase Cloud Messaging)

- Use the **HTTP v1 API** (`https://fcm.googleapis.com/v1/projects/<id>/messages:send`) with OAuth2 access tokens from a service account. The older legacy HTTP and XMPP APIs were shut down in 2024.
- Message kinds: a **notification message** (display fields; the SDK shows it automatically when the app is in the background), a **data message** (custom key/value pairs your code handles) or both.
- Targets: a single registration token, a **topic** (publish/subscribe fan-out to many devices), or a **condition** combining topics. Tokens can also be grouped into device groups.
- Options: `priority` (`high` or `normal`), `ttl` (how long to keep for offline devices, up to 4 weeks), `collapse_key`, and per-platform overrides (`android`, `apns`, `webpush`). Payload limit about 4 KB for most messages.
- FCM can deliver to Android, iOS (it hands off to APNs), and web.
- Stale tokens return `UNREGISTERED`/`404`; remove them. Refresh tokens periodically, because unused ones expire (Google documents about a month of inactivity for Android).

#### Web Push

Browsers implement the W3C **Push API** plus **Service Workers** and the **Notifications API**. The flow is standardised:

1. Your page asks permission and calls `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`.
2. The browser contacts its own push service (Chrome uses FCM infrastructure, Firefox uses Mozilla's, Safari uses Apple's) and returns a **PushSubscription**: an `endpoint` URL plus `p256dh` and `auth` keys.
3. Your server POSTs to that endpoint (RFC 8030). The body is encrypted with the subscription keys (**RFC 8291**, aes128gcm) so the push service cannot read it. The request carries a **VAPID** JWT (**RFC 8292**) identifying your server, signed with your own ECDSA key pair, plus a `TTL` header and an optional `Urgency`.
4. The browser wakes the service worker, which fires a `push` event and calls `showNotification`.

Support: Chrome, Edge and Firefox support it broadly; Safari supports Web Push on macOS and on iOS/iPadOS 16.4 and later only for web apps that the user added to the Home Screen. Chrome requires `userVisibleOnly: true`, meaning every push must show a notification.

### Common push concerns

- **Token lifecycle**: tokens change (app reinstall, restore, OS update). Re-send the token to your server on every app start; store `(user, device, token, updatedAt)`; delete on `Unregistered` responses.
- **Permissions**: iOS and Android 13+ and browsers require an opt-in prompt. Ask in context after the user sees value, because a denial is hard to reverse.
- **Priority and battery**: high-priority messages wake the device; abusing them gets throttled. Use silent or data messages sparingly (iOS throttles silent pushes heavily).
- **Collapsing**: for "latest state wins" messages (unread count, live score) use a collapse key so the device does not receive 50 stale ones after being offline.
- **Fan-out at scale**: send in batches with a worker pool; each vendor has rate limits and HTTP/2 stream limits. See [[system-design/design-notification-system]] for the pipeline (queue, preferences, templates, retries).
- **Delivery is not read**: a successful vendor response means "accepted", not "shown". Track opens through the app.

### Alternatives to platform push for non-mobile

If the user is inside your app, a WebSocket or SSE stream is better (see [[websockets-protocol]] and [[server-sent-events]]). For email and SMS fall back to their own providers. Many products use a **channel ladder**: in-app realtime, then push, then email if still unread.

### Webhooks

A **webhook** (also "HTTP callback" or "reverse API") is an HTTP request your system sends to a customer-provided URL when an event occurs, such as Stripe's `payment_intent.succeeded` or GitHub's `push`. The receiver replies with `2xx` quickly to acknowledge.

#### Types of webhook delivery designs

| Design | What the body contains | Pros | Cons |
| --- | --- | --- | --- |
| **Fat payload** | The full resource | One call, receiver does not need an API token | Large, may leak data, can be stale by the time it is processed |
| **Thin payload** (notification only) | Event type plus resource id | Small, always fetch fresh data, easy to secure | Extra API call per event |
| **Snapshot vs delta** | Whole object or only changed fields | Delta is small | Receivers must apply in order |
| **Batched** | Many events per request | Fewer requests at high volume | Latency, partial failure handling |
| **Pull/poll fallback** | Events API (`GET /events?after=cursor`) | Lets receivers reconcile missed events | Needs a stable event log |

#### Receiving a webhook safely

```mermaid
flowchart TD
  A["POST from sender"] --> B["Read raw body"]
  B --> C{"Signature valid?"}
  C -- no --> X["401 reject"]
  C -- yes --> D{"Timestamp within 5 min?"}
  D -- no --> X
  D -- yes --> E{"Event id already seen?"}
  E -- yes --> F["200 OK, skip"]
  E -- no --> G["Store event and enqueue job"]
  G --> H["200 OK fast"]
```

1. **Verify the signature** over the **raw bytes** of the body. Parsing JSON and re-serialising changes bytes and breaks verification.
2. **Check a timestamp** to limit **replay attacks**.
3. **Deduplicate** by event id (see idempotency below).
4. **Acknowledge fast** (under a few seconds), then process asynchronously from a queue. Senders time out and retry, creating duplicates.

#### HMAC signatures

An **HMAC** (hash-based message authentication code) proves a message came from someone holding a shared secret and was not modified. The sender computes `HMAC_SHA256(secret, timestamp + "." + body)` and sends it in a header; the receiver recomputes and compares in **constant time** (to avoid timing attacks).

| Provider | Header | What is signed |
| --- | --- | --- |
| Stripe | `Stripe-Signature: t=...,v1=...` | `t + "." + raw body`, HMAC-SHA256 |
| GitHub | `X-Hub-Signature-256: sha256=...` | Raw body, HMAC-SHA256 |
| Standard Webhooks spec | `webhook-id`, `webhook-timestamp`, `webhook-signature` | `id.timestamp.body` |

Asymmetric signatures (Ed25519 public key published by the sender) let receivers verify without holding a secret that could also sign; some providers (for example Slack's newer flows, SendGrid) use them. Support **secret rotation** by accepting multiple active signatures for a window.

#### Sending webhooks reliably

- **At-least-once delivery**: if you do not get a `2xx` in time, you retry. So receivers will see duplicates.
- **Retry policy**: exponential backoff with jitter, for example 1 min, 5 min, 30 min, 2 h, 6 h, up to roughly 3 days (Stripe retries for up to 3 days in live mode; GitHub does not auto-retry failed deliveries and offers redelivery). Add a per-request timeout (5 to 30 seconds).
- **Which codes to retry**: `5xx`, timeouts and `429` (honour `Retry-After`) yes; most `4xx` no; `410 Gone` means disable the endpoint.
- **Endpoint health**: auto-disable an endpoint after many consecutive failures and email its owner.
- **Dead-letter queue and replay**: keep failed events and offer a "resend" button or API.
- **Ordering**: not guaranteed. Include an event `created` timestamp and a resource version so receivers can ignore stale events.
- **SSRF protection**: customers supply the URL, so block requests to private ranges, loopback and cloud metadata addresses (`169.254.169.254`), disable redirects or re-validate them, and resolve DNS once.
- **Observability**: log every attempt with status and latency; expose a delivery log to customers.

#### Idempotency in handlers

An operation is **idempotent** if running it twice has the same effect as once. Give each event a unique id (`evt_...`). The receiver inserts the id into a table with a unique constraint **in the same transaction** as the side effect; a duplicate insert fails, so the handler skips. See [[system-design/idempotency-exactly-once]].

## Example

### 1. Verify an HMAC webhook (Node.js / TypeScript)

```ts
import crypto from "node:crypto";
import express from "express";

const app = express();
// Keep the raw body: signature is computed over exact bytes
app.post("/webhooks", express.raw({ type: "application/json" }), async (req, res) => {
  const ts = req.header("webhook-timestamp") ?? "";
  const sig = req.header("webhook-signature") ?? "";
  const id = req.header("webhook-id") ?? "";
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return res.sendStatus(400); // replay window

  const expected = crypto
    .createHmac("sha256", process.env.WEBHOOK_SECRET!) // from env, never hard-coded
    .update(`${id}.${ts}.`)
    .update(req.body)
    .digest("hex");

  const ok =
    sig.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return res.sendStatus(401);

  // Idempotency: unique constraint on event id (pseudo-code)
  const inserted = await db.insertIfAbsent("processed_events", { id });
  if (inserted) await queue.enqueue("handle-event", req.body);
  res.sendStatus(200); // fast ack either way
});
```

### 2. Send an FCM message with the HTTP v1 API

```bash
# $FCM_ACCESS_TOKEN is a short-lived OAuth2 token from a service account
curl -s -X POST "https://fcm.googleapis.com/v1/projects/$PROJECT_ID/messages:send" \
  -H "Authorization: Bearer $FCM_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "token": "'"$DEVICE_TOKEN"'",
      "notification": { "title": "Order shipped", "body": "Arrives Friday" },
      "data": { "orderId": "1001" },
      "android": { "ttl": "3600s", "priority": "HIGH", "collapse_key": "order-1001" }
    }
  }'
# Expected: {"name": "projects/<id>/messages/<message-id>"}
# An expired token returns HTTP 404 with errorCode UNREGISTERED: delete it.
```

### 3. Retry schedule (illustrative numbers)

Attempt 1 fails at 12:00. Backoff with jitter: retry at about 12:01, 12:06, 12:36, 14:36, 20:36. If the endpoint returned `5xx` six times in a row, mark it failing, notify the owner and stop after 3 days, keeping the events for manual replay.

## Pitfalls

- **Parsing the body before verifying.** JSON middleware can alter bytes; verify against the raw body.
- **Plain string comparison of signatures.** Use constant-time comparison.
- **Doing slow work inside the webhook request.** Timeouts trigger retries and duplicates. Enqueue and return `200`.
- **Assuming exactly-once or ordered delivery.** Dedupe by event id and tolerate out-of-order events with versions or by re-fetching the resource.
- **Never removing dead push tokens.** You waste quota and can be throttled; act on `Unregistered` responses.
- **Putting secrets or private data in push payloads.** Payloads pass through vendor servers and show on lock screens; send an id and fetch details after the app opens.
- **Webhook senders without SSRF controls.** A customer URL pointing at an internal service is an attack path.
- **No replay protection.** A captured valid request can be re-sent; include and check a timestamp.
- **Treating `2xx` from APNs/FCM as delivered.** It only means accepted.

> **Note:** APNs, FCM and browser push services change limits and headers over time; confirm payload sizes, token behaviour and rate limits in the current vendor documentation before relying on exact figures.

## Revision questions

<details>
<summary>Walk through how a push notification gets from your server to a phone.</summary>

The app asks the OS for permission and a device token; the OS registers with APNs or FCM and returns the token; the app uploads it to your server. To notify, your server sends an authenticated HTTP request with the token and payload to APNs (HTTP/2, JWT or certificate) or FCM (HTTP v1, OAuth2). The vendor holds it while the device is offline (subject to TTL and collapse) and delivers over its persistent connection.

</details>

<details>
<summary>How does Web Push differ from mobile push?</summary>

The browser creates a subscription (endpoint plus keys) via the Push API and a service worker. The server posts an encrypted body (RFC 8291) to the endpoint, authenticated with VAPID (RFC 8292). Payload encryption means the browser vendor's push service cannot read it, and a service worker receives the push event and shows the notification.

</details>

<details>
<summary>How do you secure a webhook endpoint?</summary>

HTTPS, verify an HMAC (or asymmetric) signature over the raw body with constant-time comparison, check a timestamp for replay, rotate secrets, deduplicate by event id, and optionally allow-list sender IPs. Return 200 quickly and process asynchronously.

</details>

<details>
<summary>Webhooks are retried. How do you stop a payment being processed twice?</summary>

Make the handler idempotent: store the event id under a unique constraint in the same database transaction as the side effect, and skip if the insert conflicts. Also guard business operations with idempotency keys where you call downstream APIs.

</details>

<details>
<summary>What retry strategy would you use for sending webhooks, and which responses should not be retried?</summary>

Exponential backoff with jitter over hours to days, with timeouts and a cap; retry 5xx, timeouts and 429 (respect Retry-After). Do not retry most 4xx; treat 410 as a signal to disable the endpoint. Keep a dead-letter store and manual replay, and auto-disable chronically failing endpoints.

</details>

<details>
<summary>Thin versus fat webhook payloads: what are the trade-offs?</summary>

Fat payloads save a round trip but are bigger, can be stale and expose data to anyone who can see the request. Thin payloads carry only ids and event type; the receiver fetches current state through an authenticated API, which is more secure and always fresh but costs a call and needs API access.

</details>

## Related

- [[websockets-protocol]] for in-app real-time instead of push
- [[server-sent-events]] for one-way streams to browsers
- [[realtime-overview]] for choosing between polling, streaming and push
- [[realtime-managed-services]] for hosted push and pub/sub providers
- [[system-design/design-notification-system]] for the full notification pipeline
- [[system-design/idempotency-exactly-once]] for dedupe and delivery semantics
- [[backend/message-queues]] for the queue behind webhook and push sending
- [[backend/rate-limiting]] for respecting provider and customer limits
