---
title: "Polling and long polling"
summary: "The simplest ways to get fresh data over plain HTTP: repeated requests (short polling) and held-open requests (long polling). Mechanics, timeouts, cost, jitter and backoff, and when they are still the right choice."
parent: realtime-overview
order: 10
level: beginner
tags: [realtime, http, polling, networking]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc6202
  - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
  - https://developer.mozilla.org/en-US/docs/Web/API/AbortController
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/304
  - https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
---

## TL;DR

**Short polling** means the client asks the server for updates on a timer. **Long polling** means the server holds the request open until something happens (or a timeout fires), then the client immediately asks again. Both work over ordinary HTTP with no special infrastructure. Short polling wastes requests; long polling reduces waste but holds server resources. For slow-changing data or small user counts, polling is often the right answer.

## Explained simply

### The problem, before any jargon

On the web, the browser asks and the server answers. The server has no way to tap the browser on the shoulder and say "something new happened". That is how HTTP works (it is **request/response**).

Yet many pages need fresh data: has my export finished, did my payment go through, is there a new comment? Before WebSockets and server-sent events were widely reliable, the only trick was to fake a push using ordinary requests. Two versions of that trick are still in use everywhere, because they work with any browser, any proxy and any hosting, including serverless.

### The picture to keep in your head

You are waiting for a parcel.

- **Short polling** is walking to your mailbox every ten minutes. Most trips find it empty. You need nobody's help, but you make a lot of trips.
- **Long polling** is asking the post-office clerk, "tell me when my parcel arrives", and standing at the counter. The clerk calls you the moment it comes in. If nothing arrives in half an hour, the clerk says "nothing yet, come back", and you step away and immediately return to the counter.

The clerk's counter is the cost of long polling: each person waiting takes up a place, and only so many people fit. In server terms, each waiting person is an open connection, and the server must hold many of them cheaply.

### Step by step: waiting for events with a cursor

A **cursor** is a bookmark: "I have seen everything up to event number N". Long polling needs one, because there is always a short gap between one reply and the next request, and an event can arrive in that gap.

The server keeps an event log. The client starts with `after = 10`.

1. The client sends `GET /events?after=10`. The log has no event above 10, so the server **parks** the request (keeps it open without answering).
2. After 8 seconds, event 11 is published. The server wakes the parked request and replies with event 11.
3. The client shows it, sets `after = 11`, and immediately sends `GET /events?after=11`.
4. Nothing happens for 25 seconds. The server's timeout fires and it replies `204` (no content, nothing new).
5. The client reconnects with `after = 11` again.
6. Meanwhile events 12 and 13 arrive between replies. When the client reconnects, the log already has events above 11, so the server answers straight away with both.

Without the cursor in step 6, events 12 and 13 would have been lost. That is the most important design rule of long polling.

Short polling is simpler: the client sends `GET /status` every 5 seconds. Latency is up to 5 seconds (2.5 on average), and the server holds no state between requests.

### Making each style cheaper

Short polling can be made much cheaper:

- **Conditional requests**: the client sends the last `ETag` (a version label) in `If-None-Match`. If nothing changed, the server replies `304 Not Modified` with no body.
- **Cursors**: ask `GET /events?after=1042` so you only receive what is new.
- **Pause when hidden**: stop polling when the tab is not visible.

Long polling needs careful timeouts. Proxies and load balancers close idle connections (60 seconds is a common default), so the server should reply first, for example after 25 seconds. The client should wait a little longer than that (say 35 seconds), and use an `AbortController` so a dead connection cannot hang forever.

### Cost, with numbers

Let C be the number of clients and N the poll interval in seconds.

| | Short polling | Long polling |
| --- | --- | --- |
| Requests per second | C / N | about C times the event rate, plus C / timeout for empty replies |
| Open connections | almost none | about C |
| Wasted replies | most, when data is rare | few |

With 50,000 clients polling every 5 seconds, that is 50,000 / 5 = 10,000 requests per second, nearly all answering "nothing". With long polling and one event per client per minute, it is about 50,000 / 60 = 833 requests per second, but 50,000 connections held open. Whether that is cheaper depends on your server: event-driven servers (Node.js, Go, Nginx) hold idle connections cheaply, thread-per-request servers do not, and serverless platforms bill you while you wait.

### The retry storm and how to avoid it

If the server restarts, every client retries at the same instant. This is the **thundering herd**. Defences:

- **Jitter**: add random variation to each wait, for example 80 to 120 percent of the interval.
- **Exponential backoff** after errors: wait 1 s, 2 s, 4 s and so on, up to a cap (such as 30 s), with jitter. Without this, a broken server turns long polling into a tight loop of failing requests.
- **Server hints**: reply with `Retry-After` so the server can slow clients down centrally.

### How to spot it

- Choose polling when data changes slowly (build status, "is my report ready") or when users are few and you need to ship quickly.
- It is a good fit on serverless hosts, behind strict proxies, or when the clients are scripts and cron jobs.
- It is a common fallback: Socket.IO tries HTTP long polling first and upgrades to WebSocket when it can.
- Move to [[server-sent-events]] or [[websockets-protocol]] when you need sub-second updates for many clients, or frequent messages in both directions.

## Core idea

### Why polling exists

HTTP is **request/response**: the server can only speak when spoken to. Before WebSockets (2011, RFC 6455) and SSE were reliable, the only way to get "pushed" data was to fake it with requests. RFC 6202 ("Known Issues and Best Practices for the Use of Long Polling and Streaming in Bidirectional HTTP") documents these patterns. They still work everywhere: old browsers, restrictive proxies, serverless platforms, and anything that can make an HTTP call.

### Short polling

The client sends a request every N seconds regardless of whether anything changed.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  loop every 5 seconds
    C->>S: GET /status
    S-->>C: 200 no change
  end
  C->>S: GET /status
  S-->>C: 200 new data
```

Properties:

- **Latency** is up to N seconds (average N/2) plus network time.
- **Cost** is requests per second = clients / N, independent of how often data really changes.
- **Server state**: none. Each request is independent, so load balancing and scaling are trivial (see [[system-design/load-balancing]]).

Make polling cheaper with HTTP caching features:

- **Conditional requests**: send `If-None-Match: "<etag>"` (or `If-Modified-Since`); the server replies `304 Not Modified` with no body when nothing changed.
- **Cursors**: ask `GET /events?after=1042` so the response contains only new items, never the full list.
- **Cheap endpoint**: serve "latest version number" from a cache (see [[backend/caching]]), then fetch details only if it changed.

### Long polling

The client sends a request; the server **parks** it (keeps the connection open without replying) until an event arrives or a timeout elapses. The client then immediately sends a new request.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: GET /events?after=10
  Note over S: holds request open
  S-->>C: 200 event 11 arrived
  C->>S: GET /events?after=11
  Note over S: no event for 30 s
  S-->>C: 204 timeout, nothing new
  C->>S: GET /events?after=11
```

Key design points:

1. **Server-side timeout**: reply before any intermediary kills the connection. Many load balancers and proxies have idle timeouts (AWS ALB defaults to 60 s; nginx `proxy_read_timeout` defaults to 60 s). A typical choice is 20 to 30 seconds, then return an empty response so the client reconnects.
2. **Client-side timeout**: slightly longer than the server's (for example server 25 s, client 35 s), using `AbortController` so a dead connection does not hang forever.
3. **Cursor or ID**: because there is a gap between one response and the next request, events can arrive in that gap. The client must send "give me everything after ID X" so nothing is lost. Without a cursor, long polling silently drops events.
4. **Immediate re-request**: but with backoff on errors, or a broken server turns into a tight loop of failed requests.
5. **Batching**: if several events occur while the client is reconnecting, return all of them in one response.

### Cost model

Let C = number of clients, N = poll interval, T = long-poll timeout, E = events per client per second.

| | Short polling | Long polling |
| --- | --- | --- |
| Requests/s | C / N | about C x E (plus C / T for timeouts) |
| Open connections | Near zero (brief) | About C (held) |
| Wasted responses | Most, when data is rare | Few |
| Server state | None | Parked requests, waiter registry |
| Worst-case latency | N | About one network trip |
| Fits serverless? | Yes | Awkward (billed for waiting; function time limits) |

Illustrative numbers: 50,000 clients polling every 5 s is 10,000 requests per second, nearly all returning "nothing". With long polling and one event per client per minute it is roughly 833 requests/s plus 50,000 held connections. Whether that is cheaper depends on whether your server handles many idle connections cheaply. Event-driven servers (Node.js, Go, Nginx, async Python) do; thread-per-request servers do not (see [[nodejs/event-loop]]).

### Jitter and backoff

If a server restarts, every client retries at the same instant (a **thundering herd**). Defend with:

- **Jitter**: add random delay, for example `interval * (0.8 + Math.random() * 0.4)`.
- **Exponential backoff** on errors: 1 s, 2 s, 4 s ... capped at, say, 30 s, with jitter (see the AWS Builders' Library article on timeouts, retries and backoff with jitter).
- **Adaptive interval**: poll fast while the user is active or data is changing, slow down otherwise, and pause entirely when the tab is hidden (`document.visibilityState`).
- **Server hints**: return `Retry-After` or a `nextPollMs` field so the server can shed load centrally.

### When polling is still the right tool

- Data changes rarely or a few seconds of delay is fine (build status, report generation, "is my export ready").
- You need to ship fast and traffic is small.
- You run on serverless or behind infrastructure that does not allow long-lived connections.
- Clients are other servers or cron jobs, not browsers.
- You need a fallback when WebSockets or SSE are blocked. Socket.IO, for example, started with HTTP long polling and upgraded to WebSocket when possible; in Socket.IO 4.x the default transports list tries polling first and then upgrades.

Prefer [[server-sent-events]] or [[websockets-protocol]] when you need sub-second updates for many clients, frequent bidirectional messages, or lower overhead per message.

## Example

### Short polling with ETag (TypeScript, browser)

```ts
let etag: string | null = null;

async function poll() {
  const res = await fetch("/api/status", {
    headers: etag ? { "If-None-Match": etag } : {},
  });
  if (res.status === 304) return;             // nothing changed, tiny response
  etag = res.headers.get("ETag");
  render(await res.json());
}

// Jittered interval, pauses when the tab is hidden
function schedule() {
  const delay = 5000 * (0.8 + Math.random() * 0.4);
  setTimeout(async () => {
    if (document.visibilityState === "visible") {
      try { await poll(); } catch { /* ignore, next tick retries */ }
    }
    schedule();
  }, delay);
}
schedule();
```

### Long polling server and client (Node.js 20+, Express)

```ts
import express from "express";
const app = express();

const events: { id: number; data: string }[] = []; // in-memory log
let waiters: Array<(e: typeof events) => void> = []; // parked requests

app.post("/publish", express.text(), (req, res) => {
  const ev = { id: events.length + 1, data: req.body };
  events.push(ev);
  // wake everyone waiting
  const w = waiters; waiters = [];
  w.forEach((fn) => fn([ev]));
  res.sendStatus(202);
});

app.get("/events", (req, res) => {
  const after = Number(req.query.after ?? 0);
  const ready = events.filter((e) => e.id > after);
  if (ready.length) return res.json(ready); // data already waiting

  const timer = setTimeout(() => {          // server timeout
    waiters = waiters.filter((w) => w !== wake);
    res.sendStatus(204);
  }, 25_000);
  const wake = (batch: typeof events) => { clearTimeout(timer); res.json(batch); };
  waiters.push(wake);
  req.on("close", () => {                   // client gave up
    clearTimeout(timer);
    waiters = waiters.filter((w) => w !== wake);
  });
});

app.listen(3000);
```

```ts
// Client loop with cursor, client timeout and backoff
let after = 0;
let failures = 0;
while (true) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 35_000);
  try {
    const res = await fetch(`/events?after=${after}`, { signal: ctl.signal });
    clearTimeout(t);
    failures = 0;
    if (res.status === 200) {
      const batch = await res.json();
      batch.forEach(handle);
      after = batch[batch.length - 1].id;   // advance the cursor
    } // 204: just loop again
  } catch {
    clearTimeout(t);
    failures++;
    await sleep(Math.min(30_000, 1000 * 2 ** failures) * Math.random()); // backoff + jitter
  }
}
```

Try it:

```bash
$ curl -s "localhost:3000/events?after=0" &    # blocks
$ curl -s -X POST localhost:3000/publish -d "hello"
# the first curl now prints: [{"id":1,"data":"hello"}]
```

This in-memory version works on one server only. With several servers, use a shared log or pub/sub ([[redis/redis-pubsub]]) so a publish on server A wakes a waiter on server B.

## Pitfalls

- **No cursor in long polling.** Events arriving between responses are lost. Always send the last seen ID and have the server answer from a log.
- **Timeouts longer than the proxy's idle timeout.** The proxy kills the connection and the client sees a spurious error. Keep the server timeout below the lowest idle timeout on the path.
- **Leaking parked requests.** If you do not remove waiters when the client disconnects (`close` event), memory and handlers grow without bound.
- **Hot loops on failure.** A client that retries instantly on errors can amplify an outage. Use exponential backoff with jitter.
- **Browser connection limits.** HTTP/1.1 browsers allow about six connections per host; several tabs each holding a long poll can starve normal requests. HTTP/2 multiplexes streams over one connection and relaxes this (see [[networking/http2]]).
- **Polling hidden tabs.** Wastes battery and server capacity; pause on `visibilitychange`.
- **Using it on thread-per-request servers.** Each parked request pins a thread, so a few thousand clients exhaust the pool.

> **Note:** Polling does not require "real-time" infrastructure, which is exactly its strength. Measure first: if a 5-second poll meets the latency budget, the operational simplicity usually wins over a push channel.

## Revision questions

<details>
<summary>How does long polling work, and what must the client send to avoid losing events?</summary>

The client sends a request and the server holds it until an event or a timeout. When it responds, the client immediately sends another. Between response and next request there is a gap, so the client must send a cursor (last event ID or timestamp) and the server must answer from a durable log of events after that cursor.

</details>

<details>
<summary>Why should the server's long-poll timeout be shorter than the client's, and both shorter than proxy idle timeouts?</summary>

If the server responds first with an empty "nothing new" reply, the client reconnects cleanly. If a proxy times out first, the client sees an error and may drop or duplicate state. The ordering is server timeout < client timeout, with the server timeout below the shortest idle timeout on the network path (for example 25 s versus a 60 s proxy).

</details>

<details>
<summary>How can you reduce the cost of short polling without changing the technique?</summary>

Use conditional requests (ETag with `If-None-Match` returns 304), cursors so responses contain only new data, a cached lightweight "version" endpoint, jitter, adaptive intervals, and pausing when the tab is hidden.

</details>

<details>
<summary>What is a thundering herd in a polling system and how do you prevent it?</summary>

After an outage or deploy, all clients retry at the same moment and overload the recovering server. Prevent it with randomized jitter, exponential backoff capped at a maximum, and server-supplied `Retry-After` hints.

</details>

<details>
<summary>When would you still choose polling over SSE or WebSockets in a new system?</summary>

When latency of a few seconds is acceptable, update frequency is low, you are on serverless or infrastructure that restricts long-lived connections, clients are non-browser jobs, or you need a simple fallback. It carries no connection state and scales like any stateless HTTP service.

</details>

## Related

- [[realtime-overview]] for choosing between all techniques
- [[server-sent-events]] for the natural upgrade when polling is too slow
- [[websockets-protocol]] for two-way low-latency messaging
- [[backend/http-fundamentals]] for request/response, caching headers and status codes
- [[backend/caching]] for making polled endpoints cheap
- [[networking/http2]] for connection multiplexing
- [[backend/resilience-patterns]] for retry, backoff and jitter in depth
