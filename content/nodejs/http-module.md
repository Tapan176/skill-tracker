---
title: "HTTP from scratch"
summary: "Building web servers with only node:http: how requests and responses are streams, status codes and headers, parsing URLs and JSON bodies safely, routing, streaming files, timeouts, graceful shutdown, making requests with fetch, and what frameworks like Express and Fastify add."
parent: null
order: 50
level: intermediate
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/http.html
  - https://nodejs.org/en/learn/modules/anatomy-of-an-http-transaction
  - https://nodejs.org/api/globals.html#fetch
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
  - https://nodejs.org/api/url.html#the-whatwg-url-api
---

## TL;DR

`http.createServer((req, res) => {...})` gives you a web server with no dependencies. Node calls your function once per request with two objects: **`req`** (an `IncomingMessage`, a Readable stream carrying the method, URL, headers and body) and **`res`** (a `ServerResponse`, a Writable stream where you set the status code and headers and write the body). Everything else, such as routing, reading JSON bodies, size limits, error handling, static files and timeouts, is your job, which is exactly what frameworks like Express and Fastify package up. Building it once by hand makes those frameworks easy to understand. For making outgoing requests, use the global `fetch`.

## Explained simply

### The problem, before any jargon

A web server is just a program that waits for other programs to send it text, and sends text back. A browser, `curl` or another server (the **client**) opens a connection and sends a **request** such as "give me the list of notes". The server sends back a **response** such as "here it is" or "that does not exist". The rules for what that text looks like are **HTTP** (HyperText Transfer Protocol).

Node ships a built-in module, `node:http`, that handles the low-level part: accepting connections and splitting the incoming text into pieces. It deliberately does very little else. It does not decide which code handles `/notes`, it does not read the request body for you, it does not turn JSON into objects, and it does not catch your errors. Frameworks like Express and Fastify do those jobs. Building one small server by hand shows you exactly what those frameworks are doing for you, and why requests sometimes hang or crash when one of those jobs is skipped.

### The picture to keep in your head

Picture a post office counter, with your code as the clerk.

- The post office building is the **server**, created with `http.createServer(handler)`. Calling `server.listen(3000)` opens the doors on port 3000.
- Each customer at the counter is one **request**. For every customer, Node calls your **handler** function once and gives it two objects.
- The first object, **`req`**, is the customer's envelope. Written on the outside: the **method** (what they want: `GET` to read, `POST` to create, `PUT`/`PATCH` to update, `DELETE` to remove), the **URL** (which address: `/notes?q=loop`) and some **headers**, labelled stickers such as `content-type: application/json`. Inside the envelope is the **body**, the actual letter.
- The letter does not arrive all at once. It is fed through a slot in pieces (**chunks**). That is what it means that `req` is a **readable stream**: you must actively read it, piece by piece, and you should stop if it gets suspiciously long.
- The second object, **`res`**, is the reply envelope. You must first stamp it with a **status code** (a three-digit result: 200 "OK", 201 "created", 404 "not found", 500 "we broke something") and headers, then put the reply letter inside, then seal it with `res.end()`. `res` is a **writable stream**: you push data into it.
- Order matters. Once you start writing the letter, the stamps are locked. Setting a header after that throws `ERR_HTTP_HEADERS_SENT`. And if you never seal the envelope, the customer stands at the counter until a timeout.

Where the analogy breaks: one connection is more like a regular customer who stays at the counter and hands over several envelopes in a row. HTTP/1.1 reuses the connection (**keep-alive**), and Node closes it after 5 seconds of silence by default.

### Step by step: one POST request, by hand

Someone runs this command against a small notes API:

```bash
curl -X POST localhost:3000/notes -H 'content-type: application/json' -d '{"title":"Learn streams"}'
```

1. **The raw text arrives.** `curl` sends roughly this over the connection:

   ```text
   POST /notes HTTP/1.1
   Host: localhost:3000
   content-type: application/json
   Content-Length: 25

   {"title":"Learn streams"}
   ```

   The body is 25 bytes, so `Content-Length` says 25.
2. **Node parses the outside of the envelope** and calls your handler. Now `req.method` is `"POST"`, `req.url` is `"/notes"` (only path and query, never the full address) and `req.headers['content-type']` is `"application/json"`. Header names are always lowercase in `req.headers`.
3. **You parse the URL.** `new URL(req.url, 'http://localhost')` gives `pathname` `/notes` and an empty `searchParams`. If the request had been `/notes?q=loop`, then `url.searchParams.get('q')` would be `"loop"`.
4. **You pick the code to run (routing).** You build the key `"POST /notes"` and look it up in a table of handlers. No match means 404 "not found"; a known path with the wrong method means 405 "method not allowed".
5. **You read the body.** `for await (const chunk of req)` gives you `Buffer` chunks. You add up their sizes (here 25 bytes, well under a 1 MB limit) and keep them.
6. **You decode it.** Join the chunks, turn them into a string, `JSON.parse` it: `{ title: "Learn streams" }`. Bad JSON means you reply 400 "bad request"; a missing title means 422.
7. **You write the reply.** You create `{"id":"0302d57b","title":"Learn streams"}`, call `res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': 41 })`, then `res.end(payload)`.
8. **Node sends it.** The client sees `HTTP/1.1 201 Created`, the headers (Node adds `Date`, `Connection` and `Keep-Alive` itself) and the body.

| Step | What you used | Result |
| --- | --- | --- |
| 2 | `req.method`, `req.url` | `POST`, `/notes` |
| 3 | `new URL(...)` | `pathname = /notes` |
| 5 | `for await` over `req` | 25 bytes |
| 6 | `JSON.parse` | `{ title: "Learn streams" }` |
| 7 | `writeHead`, `end` | 201 with 41-byte body |

Every line of that table is code you write yourself with plain `node:http`.

### Why the small details matter

- **Body limits.** Since the body is a stream, a client could send gigabytes. Counting bytes while reading and replying 413 above a limit protects memory.
- **Bytes, not characters.** `Content-Length` counts bytes. `"café"` is 4 characters but 5 bytes in UTF-8, so use `Buffer.byteLength(text)`, not `text.length`.
- **Errors in async handlers.** Node does not catch a rejected promise from your handler. Without your own `try/catch`, the process can crash. A central `try/catch` that always sends some response (500 if nothing better) keeps the server alive.
- **Timeouts.** Node protects itself from clients that send headers very slowly (`headersTimeout`, 60 s by default) or never finish the body (`requestTimeout`, 300 s by default).

### Shutting down and calling other servers

When a deployment stops your app, it usually sends a **SIGTERM** signal. A polite server calls `server.close()`, which stops accepting new customers but lets the ones at the counter finish, and sets a hard deadline in case one never leaves.

For the other direction (your Node code calling someone else's server), use the global `fetch`. It returns a promise and has helpers like `await res.json()`. One surprise: `fetch` does not throw on 404 or 500, only on network failure, so check `res.ok`.

### How you will use this

- Reading Express or Fastify code: `app.get('/notes/:id')` is the routing table, `express.json()` is steps 5 and 6, error middleware is the central `try/catch`.
- A request that "hangs forever": look for a code path that never calls `res.end()`.
- `ERR_HTTP_HEADERS_SENT` in logs: something set a header or status after the body had started.
- Serving files: stream them into `res` instead of loading them into memory, and check the path stays inside your public folder (see [[fs-and-path]]).
- Behind a load balancer: keep `keepAliveTimeout` a little longer than the balancer's idle timeout to avoid sporadic 502 errors.

## Core idea

### HTTP in 60 seconds

**HTTP** (HyperText Transfer Protocol) is a text-based request/response protocol. A **client** (browser, `curl`, another server) opens a TCP connection and sends a **request**; the **server** sends back a **response**.

A request has a **method** (what to do: `GET` read, `POST` create, `PUT`/`PATCH` update, `DELETE` remove), a **path** with an optional **query string** (`/notes?q=loop`), **headers** (key-value metadata such as `Content-Type: application/json`) and an optional **body**. A response has a **status code**, headers and a body.

| Status range | Meaning | Common codes |
| --- | --- | --- |
| 2xx | Success | 200 OK, 201 Created, 204 No Content |
| 3xx | Redirect | 301 Moved Permanently, 304 Not Modified |
| 4xx | Client made a mistake | 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 405 Method Not Allowed, 413 Content Too Large, 415 Unsupported Media Type, 422 Unprocessable Content |
| 5xx | Server failed | 500 Internal Server Error, 503 Service Unavailable |

See [[backend/http-fundamentals]] for the protocol in depth.

### How Node's http module is built

```mermaid
sequenceDiagram
  participant C as Client
  participant S as http.Server
  participant H as Your handler
  C->>S: TCP connect, "GET /notes" + headers
  S->>H: emit request with req and res
  H->>H: read req.method, req.url, req.headers
  H->>H: for await body chunks from req
  H->>S: res.writeHead(200, headers)
  H->>S: res.end(body)
  S->>C: status line, headers, body
  Note over C,S: connection kept alive for the next request
```

| Object | Class | Is a | Key members |
| --- | --- | --- | --- |
| `server` | `http.Server` | `net.Server` + EventEmitter | `listen(port)`, `close()`, `'request'` event, timeout settings |
| `req` | `http.IncomingMessage` | **Readable** stream | `method`, `url` (path + query only), `headers` (lowercase keys), body via `for await` |
| `res` | `http.ServerResponse` | **Writable** stream | `statusCode`, `setHeader()`, `writeHead()`, `write()`, `end()`, `headersSent` |

Important details:

- `req.url` is only the path and query (`/notes?q=loop`), not a full URL. Parse it with the standard **WHATWG `URL` class**: `new URL(req.url, 'http://localhost')`, then use `url.pathname` and `url.searchParams`.
- Header names in `req.headers` are always **lowercase** (`req.headers['content-type']`).
- The body is **not** read for you. Because `req` is a stream, you must consume it, ideally with a size limit.
- Headers must be sent before the body. Once you call `write()` or `end()`, headers are locked (`res.headersSent` becomes `true`) and setting a header throws `ERR_HTTP_HEADERS_SENT`.
- Every request must end with exactly one `res.end()`. Forget it and the client hangs until a timeout.

### Connections, keep-alive and timeouts

By default HTTP/1.1 reuses a TCP connection for several requests (**keep-alive**), which avoids reconnect costs. Node's server has protective timeouts:

| Setting | Default (Node 18+) | Protects against |
| --- | --- | --- |
| `server.headersTimeout` | 60 s (or `requestTimeout` if smaller) | Clients that send headers extremely slowly (the **Slowloris** attack) |
| `server.requestTimeout` | 300 s | Requests whose body never finishes |
| `server.keepAliveTimeout` | 5 s | Idle kept-alive sockets piling up |
| `maxHeaderSize` (server option) | 16 KiB | Huge header attacks |

Behind a load balancer, make `keepAliveTimeout` slightly longer than the balancer's idle timeout, otherwise the balancer may reuse a connection Node just closed and users see sporadic 502 errors.

### Graceful shutdown

When a deployment stops your process it usually sends the **SIGTERM** signal. A graceful shutdown means: stop accepting new connections, let in-flight requests finish, then exit. `server.close(callback)` stops listening and (since Node 19) closes idle keep-alive connections; the callback runs when the last active connection ends. `server.closeAllConnections()` forcibly closes everything as a last resort after a deadline.

### Making requests: fetch versus http.request

| | `fetch(url, options)` | `http.request(options, cb)` |
| --- | --- | --- |
| Availability | Global since Node 18, stable since Node 21 | Always |
| Style | Promises, Web-standard `Request`/`Response` | Callbacks and streams |
| Implementation | Built on **undici**, Node's modern HTTP client | Classic core module |
| Body helpers | `await res.json()`, `.text()`, `.arrayBuffer()` | Read the stream yourself |
| Rejects on 404/500? | **No**: check `res.ok` or `res.status` | No |
| Timeouts | `signal: AbortSignal.timeout(ms)` | `timeout` option plus manual abort |

Use `fetch` for almost everything. Reach for `http.request`, or `undici` directly, only for low-level control.

### HTTPS and HTTP/2

`node:https` has the same API as `node:http` plus TLS options (`key`, `cert`). `node:http2` supports HTTP/2. In production, TLS is often terminated by a reverse proxy or load balancer (nginx, a cloud load balancer, Caddy) in front of a plain HTTP Node server.

### What frameworks add

Everything below is something you write by hand in example 2. Frameworks do it for you, tested and optimised.

| Concern | Plain `node:http` | Express 5 / Fastify 5 |
| --- | --- | --- |
| Routing | `if`s or a lookup table | `app.get('/notes/:id', ...)` with path parameters |
| JSON body | Read stream, size limit, `JSON.parse`, error codes | `express.json()` or built in (Fastify) |
| Validation | Manual checks | Schemas (Fastify uses JSON Schema; often Zod with Express) |
| Async errors | Your own `try/catch` | Caught and turned into 500s (Express 5 handles rejected promises) |
| Middleware | Manual function composition | `app.use(...)`, hooks, plugins |
| Static files, CORS, cookies, compression | Write them | Small official packages |

See [[express-fastify]] for the framework versions.

## Example

### 1. The smallest server

```js
// hello.mjs
import http from 'node:http';

const server = http.createServer((req, res) => {   // called once per request
  console.log(`${req.method} ${req.url}`);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end('Hello from plain Node!\n');             // sends the body and finishes the response
});

server.listen(3000, () => console.log('listening on http://localhost:3000'));
```

```bash
node hello.mjs
# in a second terminal; -i shows response headers
curl -i "http://localhost:3000/hi?x=1"
```

Expected output in the curl terminal (date will differ):

```text
HTTP/1.1 200 OK
Content-Type: text/plain; charset=utf-8
Date: Sun, 06 Dec 2026 16:39:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Content-Length: 23

Hello from plain Node!
```

The server terminal prints `GET /hi?x=1`. Node added `Date`, `Connection`, `Keep-Alive` and `Content-Length` automatically. Stop the server with Ctrl+C.

### 2. A small JSON API with routing, body limits and errors

```js
// api.mjs
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const notes = new Map();            // in-memory "database"
const MAX_BODY = 1_000_000;         // 1 MB body limit

class HttpError extends Error {     // carries a status code with the message
  constructor(status, message) { super(message); this.status = status; }
}

async function readJson(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new HttpError(415, 'expected application/json');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {  // req is a Readable stream of Buffers
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'body too large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid JSON');
  }
}

function send(res, status, body) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload), // bytes, not characters
  });
  res.end(payload);
}

// Route table: "METHOD /path" -> handler
const routes = {
  'GET /notes': async (req, res, { url }) => {
    const q = url.searchParams.get('q')?.toLowerCase();
    const list = [...notes.values()].filter((n) => !q || n.title.toLowerCase().includes(q));
    send(res, 200, list);
  },
  'POST /notes': async (req, res) => {
    const { title } = await readJson(req);
    if (typeof title !== 'string' || !title.trim()) throw new HttpError(422, 'title is required');
    const note = { id: randomUUID().slice(0, 8), title: title.trim() };
    notes.set(note.id, note);
    res.setHeader('Location', `/notes/${note.id}`);
    send(res, 201, note);
  },
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`); // parse path + query
  const handler = routes[`${req.method} ${url.pathname}`];
  try {
    if (!handler) {
      const known = Object.keys(routes).some((k) => k.endsWith(` ${url.pathname}`));
      throw new HttpError(known ? 405 : 404, known ? 'method not allowed' : 'not found');
    }
    await handler(req, res, { url });
  } catch (err) {
    const status = err.status ?? 500;
    if (status === 500) console.error(err);          // log unexpected errors, hide details from clients
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'internal error' : err.message });
    else res.destroy(err);                            // too late for a clean error response
  }
});

server.listen(3000, () => console.log('API on http://localhost:3000'));
```

```bash
node api.mjs
# second terminal
curl -s -X POST localhost:3000/notes -H 'content-type: application/json' -d '{"title":"Learn streams"}'
curl -s -X POST localhost:3000/notes -H 'content-type: application/json' -d '{"title":"Learn the event loop"}'
curl -s 'localhost:3000/notes?q=loop'
curl -s -i -X POST localhost:3000/notes -H 'content-type: application/json' -d '{bad' | head -1
curl -s -X DELETE localhost:3000/notes
curl -s localhost:3000/nope
curl -s -X POST localhost:3000/notes -H 'content-type: application/json' -d '{}'
```

Expected output (ids are random):

```text
{"id":"0302d57b","title":"Learn streams"}
{"id":"5de73302","title":"Learn the event loop"}
[{"id":"5de73302","title":"Learn the event loop"}]
HTTP/1.1 400 Bad Request
{"error":"method not allowed"}
{"error":"not found"}
{"error":"title is required"}
```

Count what this needed: a router, a body reader with a size limit, content-type checks, JSON parsing errors, status codes, a central error handler. That list is precisely the feature list of a web framework.

### 3. Streaming static files, timeouts and graceful shutdown

This serves files from `public/` without loading them into memory, blocks path traversal, sets protective timeouts, and shuts down cleanly on SIGTERM.

```js
// static.mjs
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };

function resolveInRoot(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);          // "%2e%2e%2f" becomes "../"
  } catch {
    return null;                                    // malformed escape sequence
  }
  const full = path.resolve(ROOT, '.' + decoded);
  const rel = path.relative(ROOT, full);
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return null; // escaped ROOT
  return full;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = resolveInRoot(pathname.endsWith('/') ? pathname + 'index.html' : pathname);
  try {
    if (!file) throw Object.assign(new Error('forbidden'), { code: 'EFORBIDDEN' });
    const info = await stat(file);
    if (!info.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' });
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'public, max-age=60',
    });
    if (req.method === 'HEAD') return res.end();      // headers only
    await pipeline(createReadStream(file), res);      // stream with backpressure; closes on error
  } catch (err) {
    if (res.headersSent) return;                      // pipeline already destroyed the response
    const status = err.code === 'ENOENT' ? 404 : err.code === 'EFORBIDDEN' ? 403 : 500;
    res.writeHead(status, { 'Content-Type': 'text/plain' }).end(`${status}\n`);
  }
});

server.headersTimeout = 10_000;    // tighter than the 60 s default
server.requestTimeout = 30_000;
server.keepAliveTimeout = 5_000;

server.listen(3000, () => console.log('static server on http://localhost:3000'));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    console.log(`${signal} received, closing`);
    server.close(() => console.log('all connections closed, bye')); // finish in-flight requests
    setTimeout(() => server.closeAllConnections(), 5_000).unref();  // hard deadline
  });
}
```

```bash
mkdir -p public
echo '<h1>Notes</h1>' > public/index.html
echo 'body{font-family:sans-serif}' > public/style.css
node static.mjs &
curl -s -i localhost:3000/ | sed -n '1,3p;$p'
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' localhost:3000/style.css
curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/%2e%2e%2fstatic.mjs
curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/missing.png
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:3000/
kill -TERM %1
```

Expected output:

```text
static server on http://localhost:3000
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Length: 15
<h1>Notes</h1>
200 text/css
403
404
405
SIGTERM received, closing
all connections closed, bye
```

The encoded `../` was caught and refused with 403. A plain `/../static.mjs` never even reaches the check, because `curl` and the `URL` parser both normalise `..` segments away, which is why the decoded form is the one to test. To call this server from Node instead of curl: `const res = await fetch('http://localhost:3000/style.css'); console.log(res.status, await res.text());`.

## Pitfalls

- **Forgetting `res.end()` on some code path.** The client hangs until it times out. Make every branch end the response, and use a central `try/catch` that always sends something.
- **Setting headers after writing the body.** This throws `ERR_HTTP_HEADERS_SENT`. Decide status and headers first; check `res.headersSent` in error handlers.
- **Reading request bodies without a limit.** A client can send gigabytes and exhaust memory. Count bytes while reading and reply 413 above a limit.
- **Using `String.length` for `Content-Length`.** Multi-byte characters make the byte count larger, so the client truncates the body. Use `Buffer.byteLength(payload)`, or omit the header and let Node use chunked encoding.
- **Unhandled rejections in async handlers.** `http.createServer(async (req, res) => ...)` does not catch errors for you; an unhandled rejection crashes the process (Node 15+). Wrap handlers in `try/catch`.
- **Assuming `fetch` throws on HTTP errors.** It only rejects on network failure; a 404 or 500 resolves normally. Check `res.ok` before using the body, and always pass a timeout signal.
- **Joining URL paths onto the file system unchecked.** Decode, resolve, then verify the result is inside your public folder (see [[fs-and-path]]).
- **Killing the process on deploy without shutdown handling.** In-flight requests get cut off. Handle SIGTERM with `server.close()` and a deadline.

> **Note:** `req` and `res` are streams. Read the request body deliberately and with a limit, send headers before the body, and end every response exactly once. Frameworks automate these rules but never remove them.

## Revision questions

<details>
<summary>What are `req` and `res` in a Node HTTP handler, in stream terms?</summary>

`req` is an `http.IncomingMessage`, a Readable stream carrying the request body, plus `method`, `url` and lowercase `headers`. `res` is an `http.ServerResponse`, a Writable stream where you set the status and headers and then write and end the body.

</details>

<details>
<summary>Why does `req.url` need `new URL(req.url, base)` before you can read query parameters?</summary>

`req.url` is only the raw path and query string (for example `/notes?q=loop`), not a full URL. The WHATWG `URL` constructor needs an absolute URL, so you pass a base; then `url.pathname` and `url.searchParams.get('q')` give properly parsed and decoded parts.

</details>

<details>
<summary>What would happen if a client sent a 2 GB JSON body to a handler that collected all chunks without a limit?</summary>

The server would try to buffer 2 GB in memory, likely running out of memory or stalling garbage collection, affecting every other user. Counting bytes and rejecting with 413 above a limit prevents this.

</details>

<details>
<summary>Does `fetch` reject when the server responds with 500? How should you handle it?</summary>

No. `fetch` only rejects for network-level failures (DNS, refused connection, abort). For HTTP errors it resolves with `res.ok === false`, so check `res.ok` or `res.status` and throw or handle accordingly.

</details>

<details>
<summary>How do you shut down a Node HTTP server gracefully?</summary>

On SIGTERM, call `server.close(callback)` to stop accepting connections and let active requests finish (idle keep-alive connections are closed automatically since Node 19). Set a deadline after which you call `server.closeAllConnections()` and exit.

</details>

<details>
<summary>Practical task: add a `GET /health` route to the API in example 2 that returns `{"status":"ok"}`.</summary>

```js
routes['GET /health'] = async (req, res) => send(res, 200, { status: 'ok' });
```

`curl -s localhost:3000/health` then prints `{"status":"ok"}`.

</details>

## Related

- [[express-fastify]]
- [[streams]]
- [[fs-and-path]]
- [[async-patterns]]
- [[backend/http-fundamentals]]
- [[backend/rest-api-design]]
