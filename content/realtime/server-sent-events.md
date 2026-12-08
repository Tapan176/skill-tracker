---
title: "Server-Sent Events (SSE)"
summary: "One-way server-to-browser streaming over a long-lived HTTP response: the EventSource API, the text/event-stream format, automatic reconnection with Last-Event-ID, HTTP/2, proxy buffering, auth, and LLM token streaming."
parent: realtime-overview
order: 20
level: intermediate
tags: [realtime, sse, http, streaming]
updated: 2026-12-08
sources:
  - https://html.spec.whatwg.org/multipage/server-sent-events.html
  - https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
  - https://developer.mozilla.org/en-US/docs/Web/API/EventSource
  - https://nginx.org/en/docs/http/ngx_http_proxy_module.html
  - https://docs.anthropic.com/en/api/messages-streaming
---

## TL;DR

**Server-Sent Events (SSE)** let a server push a stream of text events to a browser over one long-lived HTTP response with `Content-Type: text/event-stream`. The browser's `EventSource` API parses the stream, reconnects automatically, and resumes from the last event ID. It is one-way, simple, works with normal HTTP infrastructure, and is the standard way LLM APIs stream tokens. Watch out for proxy buffering, connection limits on HTTP/1.1, and `EventSource` not supporting custom headers.

## Core idea

### What SSE is

SSE is defined in the HTML Living Standard. The flow:

1. The client makes a normal `GET` request, with `Accept: text/event-stream`.
2. The server answers `200` with `Content-Type: text/event-stream` and does **not** finish the response. It keeps writing events to the body.
3. The browser reads the body incrementally and dispatches a DOM event for each complete event.
4. If the connection drops, the browser waits and reconnects, sending `Last-Event-ID` so the server can resume.

```mermaid
sequenceDiagram
  participant B as Browser EventSource
  participant S as Server
  B->>S: GET /stream
  S-->>B: 200 text/event-stream
  S-->>B: id 1, data hello
  S-->>B: id 2, data world
  Note over B,S: connection drops
  B->>S: GET /stream with Last-Event-ID 2
  S-->>B: id 3, data resumed
```

### The event stream format

The body is UTF-8 text. An **event** is a block of lines ended by a blank line. Each line is `field: value`.

| Field | Meaning |
| --- | --- |
| `data:` | Payload. Multiple `data:` lines in one event are joined with `\n`. |
| `event:` | Event name. Default is `message`, which triggers `onmessage`. Custom names need `addEventListener(name, ...)`. |
| `id:` | Sets the event ID. The browser remembers it and sends it back as `Last-Event-ID` on reconnect. |
| `retry:` | Reconnection delay in milliseconds the server suggests. |
| `:` (line starting with a colon) | Comment, ignored by the client. Used as a **heartbeat** to keep the connection alive. |

Raw stream example:

```text
: heartbeat

id: 41
event: price
data: {"symbol":"ACME","px":101.2}

id: 42
data: line one
data: line two

retry: 5000

```

The second event arrives as `"line one\nline two"`.

### The EventSource API

```ts
const es = new EventSource("/stream", { withCredentials: true }); // send cookies cross-origin
es.onopen = () => console.log("connected");
es.onmessage = (e) => console.log(e.data, e.lastEventId);        // default events
es.addEventListener("price", (e) => update(JSON.parse(e.data))); // named events
es.onerror = () => { /* readyState tells you if it is reconnecting */ };
es.close(); // stop for good; otherwise it reconnects forever
```

`readyState` is `CONNECTING` (0), `OPEN` (1) or `CLOSED` (2). On a network error the state goes back to `CONNECTING` and the browser retries. On an HTTP error status (for example 204, 404, 500) or a wrong content type the spec says the browser fails the connection and does not retry (`CLOSED`); only `200` with the right content type is a valid stream. Note that responding **204 No Content** is the standard way for a server to tell the client to stop reconnecting.

### Reconnection and resume

Reconnection is the main value over hand-rolled streaming:

- Default delay is browser-dependent, commonly about 3 seconds; override with `retry:`.
- On reconnect the browser sends the header `Last-Event-ID: <last id>`.
- The server must be able to replay events after that ID, which means keeping a bounded **replay buffer** or reading from a log (Redis Streams, Kafka, a database table). If the ID is too old, send a special "resync" event and let the client refetch full state.

```mermaid
flowchart LR
  P["Producer"] --> L["Event log with IDs"]
  L --> G["SSE gateway"]
  G -->|"stream"| C["Client"]
  C -->|"reconnect with Last-Event-ID"| G
  G -->|"replay from log"| C
```

### Limits and gotchas of EventSource

- **GET only, no custom headers.** You cannot set `Authorization`. Options: cookies (same site or `withCredentials`), a short-lived token in the query string (which can leak into logs, so make it single-use and short-lived), or use `fetch` with a streaming reader (or a library such as `@microsoft/fetch-event-source`) to POST and send headers.
- **Text only.** Binary must be base64 encoded or you use WebSockets.
- **One-way.** The client sends data with normal `fetch` calls on other requests.
- **Connection limit on HTTP/1.1.** Browsers allow about 6 connections per origin, shared across tabs, so six open SSE tabs can block all other requests. **HTTP/2 multiplexing** removes this: many streams share one TCP connection, and the browser default limit (negotiated through `SETTINGS_MAX_CONCURRENT_STREAMS`, commonly 100) is far higher. Serve SSE over HTTP/2 or HTTP/3 in production (see [[networking/http2]]).

### Proxies, buffering and timeouts

The most common production bug: events do not arrive until a buffer fills, because something between the app and browser buffers the response.

- **nginx**: `proxy_buffering off;` (or send the response header `X-Accel-Buffering: no`), plus `proxy_read_timeout` large enough, `proxy_http_version 1.1;` and `Connection ""` for upstream keepalive. Disable gzip for the stream or flush properly.
- **Compression**: gzip/brotli middleware may hold data until a block fills. Exclude `text/event-stream` or flush after each event.
- **CDNs and load balancers**: check idle timeouts (AWS ALB idle timeout defaults to 60 s). Send a comment heartbeat every 15 to 30 s.
- **Cache headers**: `Cache-Control: no-cache` (and `no-transform` to stop intermediaries re-encoding).
- **App frameworks**: call `flushHeaders()` or the framework's streaming response so headers go out immediately.

### SSE for LLM token streaming

Chat APIs commonly stream with SSE-style framing, since the response is a series of small text events, server-to-client only. For example the Anthropic Messages API with `stream: true` sends events such as `message_start`, `content_block_delta` (carrying text deltas) and `message_stop`, each as `event:` plus `data:` lines; the OpenAI API streams `data: {...}` chunks ending with `data: [DONE]`. Because these are `POST` requests with an `Authorization` header, browsers cannot use `EventSource`; clients use `fetch` and parse the stream, usually via the vendor SDK. In your own app, the typical pattern is: browser calls your backend, your backend calls the model API with streaming and forwards deltas as SSE to the browser. Never expose the model API key to the browser.

### SSE vs WebSockets

| | SSE | WebSockets |
| --- | --- | --- |
| Direction | Server to client | Both |
| Transport | Plain HTTP response | Upgraded TCP connection |
| Reconnect and resume | Built in | You build it |
| Data | UTF-8 text | Text and binary |
| Auth headers | Not with `EventSource` | Not from browser `WebSocket` either (cookies or token in URL or first message) |
| HTTP/2 multiplexing | Yes | Separate connection (RFC 8441 exists but support varies) |
| Proxy friendliness | High, unless buffered | Mostly good with `Upgrade` support |

See [[websockets-protocol]] for the alternative and [[realtime-overview]] for choosing.

## Explained simply

SSE is a radio broadcast. You tune in once (the HTTP request) and the station keeps talking (events). If your signal drops, your radio automatically retunes and tells the station "the last thing I heard was number 42, please continue from there" (`Last-Event-ID`). You cannot talk back over the radio; to ask a question you phone the station on a separate line (a normal `fetch`). Station staff also hum quietly now and then (heartbeat comments) so the line is never considered dead.

## Example

### Server with replay (Node.js 20+, Express 5)

```ts
import express from "express";
const app = express();

type Ev = { id: number; type: string; data: unknown };
const log: Ev[] = [];        // bounded replay buffer
const clients = new Set<express.Response>();
const MAX = 1000;

function publish(type: string, data: unknown) {
  const ev = { id: (log.at(-1)?.id ?? 0) + 1, type, data };
  log.push(ev);
  if (log.length > MAX) log.shift();
  for (const res of clients) send(res, ev);
}
function send(res: express.Response, ev: Ev) {
  res.write(`id: ${ev.id}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev.data)}\n\n`);
}

app.get("/stream", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no", // tell nginx not to buffer
  });
  res.flushHeaders();
  res.write("retry: 3000\n\n");

  const last = Number(req.get("Last-Event-ID") ?? 0);
  log.filter((e) => e.id > last).forEach((e) => send(res, e)); // replay

  clients.add(res);
  const hb = setInterval(() => res.write(": ping\n\n"), 20_000); // heartbeat
  req.on("close", () => { clearInterval(hb); clients.delete(res); });
});

setInterval(() => publish("tick", { t: Date.now() }), 1000);
app.listen(3000);
```

Test it:

```bash
$ curl -N http://localhost:3000/stream
retry: 3000

id: 1
event: tick
data: {"t":1765200000000}
...
$ curl -N -H "Last-Event-ID: 5" http://localhost:3000/stream   # replays 6 onward
```

(`-N` disables curl's own buffering. Timestamps shown are illustrative.)

### Streaming an LLM answer through your backend

```ts
// Express route: browser -> this server -> model API; key stays on the server
app.post("/chat", express.json(), async (req, res) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  res.flushHeaders();
  const ac = new AbortController();
  req.on("close", () => ac.abort()); // user left: stop paying for tokens
  const upstream = await fetch("https://api.example-llm.com/v1/stream", {
    method: "POST",
    signal: ac.signal,
    headers: { Authorization: `Bearer ${process.env.LLM_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: req.body.prompt, stream: true }),
  });
  for await (const chunk of upstream.body as any) res.write(chunk); // pass through
  res.end();
});
```

```ts
// Browser: POST needs fetch, not EventSource
const res = await fetch("/chat", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ prompt }) });
const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  appendToUi(value); // parse "data:" lines here in a real app
}
```

The placeholder host `api.example-llm.com` stands in for your provider; use the provider's SDK in practice. A real parser must handle events split across chunks by buffering until a blank line.

## Pitfalls

- **Proxy or compression buffering.** Symptoms: nothing arrives, then a burst. Fix with `X-Accel-Buffering: no`, `proxy_buffering off`, disabling gzip for the stream, and testing through the real stack.
- **No heartbeat.** Idle connections get closed by load balancers (often 60 s). Send a `: ping` comment every 15 to 30 s.
- **No replay on reconnect.** Without a log keyed by `id`, clients silently miss events during drops. Decide on a buffer size and a "full resync" fallback.
- **Forgetting `close` handling.** If you do not remove the response from your client set when the socket closes, you leak memory and write to dead sockets.
- **Auth in the query string.** Tokens in URLs end up in logs and referrers. Use cookies, or short-lived single-use tickets, or a fetch-based client with headers.
- **HTTP/1.1 six-connection limit.** Many tabs can block other requests. Use HTTP/2, or share one stream per browser via `BroadcastChannel` or a `SharedWorker`.
- **Retry storm after a deploy.** Every client reconnects at once. Randomize the `retry:` value per client and drain gracefully (see [[scaling-websockets]], the same ideas apply).
- **Sending JSON with raw newlines.** A newline inside `data:` ends the line; serialize with `JSON.stringify` (which escapes newlines) or split across `data:` lines.

> **Note:** When the server returns a non-200 status or the wrong content type, `EventSource` does not retry and fires `error` with `readyState` `CLOSED`. Distinguish "network drop, will retry" from "server said stop" by checking `readyState` in `onerror`.

## Revision questions

<details>
<summary>How does an EventSource client resume after a disconnect without missing events?</summary>

The server tags events with `id:`. The browser stores the last ID and, on reconnect, sends `Last-Event-ID`. The server must replay events after that ID from a buffer or durable log; if the ID is too old, it should send a resync signal so the client refetches full state.

</details>

<details>
<summary>Why might SSE events arrive in bursts behind nginx, and how do you fix it?</summary>

nginx buffers upstream responses by default (`proxy_buffering on`), and gzip may also hold data. Disable buffering for the route (`proxy_buffering off` or `X-Accel-Buffering: no` from the app), disable compression for `text/event-stream`, raise `proxy_read_timeout`, and send heartbeats.

</details>

<details>
<summary>Why can't EventSource send an Authorization header, and what are the alternatives?</summary>

The API only supports GET with cookies (optionally `withCredentials`) and no custom headers. Use cookie sessions, a short-lived single-use token in the URL, or implement SSE parsing on top of `fetch` (which allows headers and POST), for example with `fetch-event-source` or a vendor SDK.

</details>

<details>
<summary>Why is SSE a good fit for LLM token streaming?</summary>

Output flows only server to client as many small text chunks, over ordinary HTTP with built-in framing, and proxies and CDNs understand it. The client sends the prompt with a normal request. Because those requests are usually POST with auth headers, clients read the stream with `fetch` rather than `EventSource`.

</details>

<details>
<summary>What is the HTTP/1.1 limitation of SSE and how does HTTP/2 solve it?</summary>

HTTP/1.1 browsers cap parallel connections per origin (about six), and each SSE stream permanently occupies one, so several tabs can starve other requests. HTTP/2 multiplexes many streams over a single connection with a much higher concurrent-stream limit.

</details>

## Related

- [[realtime-overview]] for the whole decision space
- [[polling-long-polling]] for the simpler fallback
- [[websockets-protocol]] for bidirectional messaging
- [[scaling-websockets]] for fan-out, draining and backplanes (also applies to SSE gateways)
- [[networking/http2]] for multiplexing
- [[backend/web-servers-reverse-proxies]] for proxy buffering and timeouts
- [[redis/redis-streams]] for a replayable event log
