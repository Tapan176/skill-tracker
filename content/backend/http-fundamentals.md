---
title: "HTTP fundamentals"
summary: "The language of the web: request and response structure, methods and their safety and idempotency, status codes, headers, caching with Cache-Control and ETags, cookies, CORS basics, and what HTTP/2 and HTTP/3 change."
parent: how-the-web-works
order: 10
level: beginner
tags: [backend]
updated: 2026-12-06
sources:
  - https://www.rfc-editor.org/rfc/rfc9110
  - https://www.rfc-editor.org/rfc/rfc9111
  - https://www.rfc-editor.org/rfc/rfc9113
  - https://www.rfc-editor.org/rfc/rfc9114
  - https://www.rfc-editor.org/rfc/rfc6265
  - https://developer.mozilla.org/en-US/docs/Web/HTTP
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
---

## TL;DR

**HTTP** is a request-response protocol: the client sends a **method** (`GET`, `POST`...), a **target** path and **headers**; the server returns a **status code**, headers and an optional **body**. Methods have promises attached (**safe**, **idempotent**) that clients, proxies and retries rely on. Headers control content type, authentication, caching (`Cache-Control`, `ETag`) and state (`Set-Cookie`). The meaning of HTTP has stayed the same since HTTP/1.1; HTTP/2 and HTTP/3 only change how the bytes travel, making many requests over one connection much faster.

## Core idea

### Messages: request and response

**HTTP** (HyperText Transfer Protocol) defines two kinds of **messages**. Since 2022 the semantics (what methods, status codes and headers mean) live in RFC 9110, separately from the wire formats of each version.

A **request** in HTTP/1.1 text form:

```http
POST /orders HTTP/1.1
Host: shop.example.com
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...
Content-Length: 34

{"productId": 7, "quantity": 2}
```

- **Request line**: method, **request target** (path plus optional query string) and version.
- **Headers**: one `Name: value` per line. Names are case-insensitive.
- **Empty line**, then the optional **body** (the **payload**).

A **response**:

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /orders/981
Content-Length: 27

{"id": 981, "status": "new"}
```

- **Status line**: version, **status code**, and a human-readable **reason phrase** (HTTP/2 and HTTP/3 drop the reason phrase).

HTTP is **stateless**: the server does not need to remember anything between requests. Every request must carry what is needed (for example an auth token). State that must persist is kept in cookies, tokens or a database.

### Methods and their guarantees

Two properties matter for every method:

- **Safe**: the client does not ask for any change on the server. Safe requests can be prefetched, cached and crawled freely.
- **Idempotent**: sending the same request once or ten times leaves the server in the same state. Idempotent requests can be **retried** automatically after a network error without fear of duplicates.

| Method | Purpose | Safe | Idempotent | Has request body |
| --- | --- | --- | --- | --- |
| `GET` | Read a resource | Yes | Yes | No (not meaningful) |
| `HEAD` | Like GET but headers only | Yes | Yes | No |
| `OPTIONS` | Ask what is allowed (used by CORS preflight) | Yes | Yes | Rarely |
| `POST` | Create something or run an action | No | No | Yes |
| `PUT` | Replace the resource at this URL entirely | No | Yes | Yes |
| `PATCH` | Partially update a resource (RFC 5789) | No | Not guaranteed | Yes |
| `DELETE` | Remove the resource | No | Yes | Rarely |

Idempotent describes the **server state**, not the response: a second `DELETE /orders/9` may return `404` instead of `204`, but the order is still deleted either way.

### Status codes

The first digit gives the class:

| Class | Meaning | Common codes |
| --- | --- | --- |
| 1xx | Informational | `101 Switching Protocols` (WebSocket upgrade), `103 Early Hints` |
| 2xx | Success | `200 OK`, `201 Created`, `202 Accepted`, `204 No Content` |
| 3xx | Redirection | `301 Moved Permanently`, `302 Found`, `304 Not Modified`, `307`/`308` (redirect keeping the method) |
| 4xx | Client error: fix the request | `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `405 Method Not Allowed`, `409 Conflict`, `422 Unprocessable Content`, `429 Too Many Requests` |
| 5xx | Server error: not the client's fault | `500 Internal Server Error`, `502 Bad Gateway`, `503 Service Unavailable`, `504 Gateway Timeout` |

Two pairs confuse everyone:

- `401` means "I do not know who you are" (missing or invalid credentials). `403` means "I know who you are, and you are not allowed".
- `502` means a proxy got a bad answer from the app behind it; `504` means the proxy gave up waiting for it.

### Headers you will meet every day

A **header** is metadata about the message. Some groups:

| Purpose | Request headers | Response headers |
| --- | --- | --- |
| Content | `Content-Type`, `Content-Length`, `Accept`, `Accept-Encoding` | `Content-Type`, `Content-Length`, `Content-Encoding` |
| Identity and auth | `Authorization`, `Cookie`, `User-Agent` | `WWW-Authenticate`, `Set-Cookie` |
| Caching | `If-None-Match`, `If-Modified-Since` | `Cache-Control`, `ETag`, `Last-Modified`, `Vary`, `Age` |
| Routing | `Host`, `Forwarded`, `X-Forwarded-For` | `Location` |
| Security | `Origin` | `Strict-Transport-Security`, `Content-Security-Policy`, `Access-Control-Allow-Origin` |

**Content negotiation** is the client stating preferences (`Accept: application/json`, `Accept-Encoding: gzip, br`) and the server choosing a representation and announcing it (`Content-Type`, `Content-Encoding`).

### Caching: Cache-Control, ETag and 304

A **cache** stores responses to reuse them. **Private caches** live in one browser; **shared caches** (CDNs, proxies) serve many users. The rules are in RFC 9111.

- `Cache-Control: max-age=3600` says the response is **fresh** for 3,600 seconds. While fresh, the cache serves it without contacting the server at all.
- `Cache-Control: no-cache` means "you may store it, but **revalidate** with the server before each use". `no-store` means "never store it" (use for sensitive data). `private` forbids shared caches; `public` allows them.
- An **ETag** (entity tag) is a version identifier for a representation, often a hash. When a cached response goes **stale**, the client sends `If-None-Match: "<etag>"`. If nothing changed, the server answers `304 Not Modified` with no body, saving bandwidth.
- `Vary: Accept-Encoding` tells caches that the response differs depending on that request header, so they store separate copies.

```mermaid
flowchart TD
    A[Browser needs /app.js] --> B{"In cache?"}
    B -- no --> F["GET from server, store with ETag"]
    B -- yes --> C{"Still fresh?"}
    C -- yes --> D[Use cached copy, no request]
    C -- no --> E["GET with If-None-Match"]
    E --> G{"Changed on server?"}
    G -- no --> H["304 Not Modified, reuse body"]
    G -- yes --> I["200 OK with new body and ETag"]
```

A common pattern for static files: put a content hash in the file name (`app.3f9a1c.js`) and serve it with `Cache-Control: public, max-age=31536000, immutable`. When the file changes, its name changes, so caches never serve stale code.

### Cookies

A **cookie** is a small piece of data the server asks the browser to store and send back. The server sets it:

```http
Set-Cookie: session=abc123; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400
```

and the browser includes it in later requests to that site: `Cookie: session=abc123`.

| Attribute | Effect |
| --- | --- |
| `HttpOnly` | JavaScript cannot read it, reducing damage from XSS attacks |
| `Secure` | Only sent over HTTPS |
| `SameSite=Lax` / `Strict` / `None` | Controls sending on cross-site requests, a defence against CSRF. `None` requires `Secure` |
| `Max-Age` / `Expires` | Lifetime; without them it is a **session cookie** deleted when the browser closes |
| `Domain` / `Path` | Which hosts and paths receive it |

Modern browsers treat cookies without a `SameSite` attribute as `Lax` (Chrome does; behaviour differs slightly across browsers, so always set it explicitly).

### CORS in one paragraph

Browsers enforce the **same-origin policy**: a page from `https://app.example` cannot read responses from `https://api.other` unless that server allows it. An **origin** is the triple scheme + host + port. **CORS** (Cross-Origin Resource Sharing) is how the server grants permission with headers such as `Access-Control-Allow-Origin: https://app.example`. For requests that are not "simple" (for example JSON `POST` or custom headers) the browser first sends a **preflight** `OPTIONS` request asking which methods and headers are allowed. CORS is enforced by browsers only; `curl` and servers ignore it.

### HTTP/1.1, HTTP/2 and HTTP/3

The versions change transport, not meaning. A `GET` with `Cache-Control` means the same in all three.

| | HTTP/1.1 | HTTP/2 (RFC 9113) | HTTP/3 (RFC 9114) |
| --- | --- | --- | --- |
| Format | Plain text | Binary **frames** | Binary frames |
| Transport | TCP | TCP (TLS in practice) | **QUIC** over UDP, TLS 1.3 built in |
| Requests per connection at once | One at a time (browsers open about 6 connections per host) | Many **streams** multiplexed | Many streams multiplexed |
| Header compression | None | HPACK | QPACK |
| Head-of-line blocking | Per connection | At TCP level: one lost packet stalls all streams | Only the affected stream waits |
| Connection setup | TCP + TLS | TCP + TLS | One combined handshake; supports connection migration (for example Wi-Fi to mobile) |

**Head-of-line blocking** means a slow or lost item at the front of a queue delays everything behind it. HTTP/2 fixed it at the HTTP layer but not at TCP; HTTP/3 fixes it by giving each stream independent delivery in QUIC. Servers advertise HTTP/3 support with the `Alt-Svc` response header or a DNS `HTTPS` record.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    Note over C,S: HTTP/1.1 on one connection
    C->>S: GET /a.css
    S-->>C: 200 a.css
    C->>S: GET /b.js
    S-->>C: 200 b.js
    Note over C,S: HTTP/2 or HTTP/3, one connection
    C->>S: stream 1 GET /a.css
    C->>S: stream 3 GET /b.js
    S-->>C: stream 3 data
    S-->>C: stream 1 data
```

## Explained simply

Think of HTTP as ordering at a restaurant counter with a strict form.

- The **method** is the box you tick: "show me the menu" (`GET`), "place a new order" (`POST`), "replace my order with this one" (`PUT`), "cancel my order" (`DELETE`).
- **Headers** are the notes on the form: "I'd like it in English" (`Accept-Language`), "here's my loyalty card" (`Cookie`), "this is in JSON" (`Content-Type`).
- The **status code** is the waiter's first word: "Here you go" (200), "Order placed, ticket 981" (201 with `Location`), "We don't have that" (404), "You're not a member" (401), "Kitchen's on fire" (500).
- **Idempotent** means "saying it twice is harmless". "Cancel order 981" twice still leaves it cancelled. "Place a new order" twice gets you two meals, which is why `POST` is not retried automatically.
- **Caching** is keeping the menu at your table. `max-age` says how long the menu is valid; after that you ask "has the menu changed since version 7?" (`If-None-Match`) and the waiter says "No, keep yours" (`304`).
- **HTTP/1.1** is a single waiter taking one order at a time. **HTTP/2** is one waiter carrying many orders on one tray. **HTTP/3** gives every dish its own runner, so one dropped plate does not delay the rest.

## Example

### 1. Inspect real requests with curl

```bash
# -i prints response headers with the body; -s hides the progress bar
curl -si https://httpbin.org/get?lang=en | head -n 12
```

Expected output (values vary):

```text
HTTP/2 200
date: Sun, 06 Dec 2026 10:00:00 GMT
content-type: application/json
content-length: 290
server: gunicorn/19.9.0
access-control-allow-origin: *

{
  "args": {
    "lang": "en"
  },
  "headers": {
```

Now send a JSON `POST` and observe how the server echoes method, headers and body:

```bash
curl -s -X POST https://httpbin.org/post \
  -H 'Content-Type: application/json' \
  -d '{"productId": 7, "quantity": 2}' | grep -A3 '"json"'
```

Expected output:

```text
  "json": {
    "productId": 7,
    "quantity": 2
  },
```

### 2. A tiny server with status codes, ETag and 304

This uses only the Python 3 standard library. It serves a product with an `ETag` and returns `304` when the client already has the current version.

```python
# server.py  -  run with: python3 server.py
import hashlib
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

PRODUCTS = {"7": {"id": 7, "name": "Mug", "price": 12.5}}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parts = self.path.strip("/").split("/")          # "/products/7" -> ["products", "7"]
        if len(parts) != 2 or parts[0] != "products":
            return self.send_error(404, "Not Found")
        product = PRODUCTS.get(parts[1])
        if product is None:
            return self.send_error(404, "No such product")

        body = json.dumps(product).encode()
        etag = '"' + hashlib.sha256(body).hexdigest()[:16] + '"'   # ETags are quoted strings

        # Conditional request: client already has this version
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)                      # no body allowed with 304
            self.send_header("ETag", etag)
            self.end_headers()
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "no-cache")    # store, but revalidate each time
        self.end_headers()
        self.wfile.write(body)

HTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```

In another terminal:

```bash
curl -si http://127.0.0.1:8000/products/7
# copy the ETag value from the output, then:
curl -si http://127.0.0.1:8000/products/7 -H 'If-None-Match: "<paste-etag-here>"'
curl -si http://127.0.0.1:8000/products/99 | head -n 1
```

Expected output (the hash will differ):

```text
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.13.1
Date: Sun, 06 Dec 2026 10:00:00 GMT
Content-Type: application/json
Content-Length: 39
ETag: "a1b2c3d4e5f60718"
Cache-Control: no-cache

{"id": 7, "name": "Mug", "price": 12.5}

HTTP/1.0 304 Not Modified
Server: BaseHTTP/0.6 Python/3.13.1
Date: Sun, 06 Dec 2026 10:00:05 GMT
ETag: "a1b2c3d4e5f60718"

HTTP/1.0 404 No such product
```

(Python's simple server replies with `HTTP/1.0` by default; the semantics are identical.) A browser does this revalidation automatically: open the URL twice in DevTools and the second request shows `304`.

### 3. A real-world session: login cookie and cache policy

Here a server sets a secure session cookie on login, and a later request sends it back. We use httpbin's cookie endpoint to simulate it and curl's cookie jar to play the browser.

```bash
# 1. "Log in": server responds with Set-Cookie. -c saves cookies to a file.
curl -s -c jar.txt -o /dev/null -D - "https://httpbin.org/cookies/set?session=abc123" | grep -i set-cookie

# 2. Next request: -b sends the saved cookies, like a browser would.
curl -s -b jar.txt https://httpbin.org/cookies

# 3. Check which HTTP version and cache policy a big site uses.
curl -sI --http2 https://www.cloudflare.com/ | grep -iE '^(HTTP|cache-control|alt-svc)'
```

Expected output (header values vary by site and date):

```text
set-cookie: session=abc123; Path=/
{
  "cookies": {
    "session": "abc123"
  }
}
HTTP/2 200
cache-control: public, max-age=0, must-revalidate
alt-svc: h3=":443"; ma=86400
```

The `alt-svc: h3=":443"` line tells clients "I also speak HTTP/3 on UDP port 443"; browsers will try QUIC on the next visit. Note that httpbin's cookie lacks `HttpOnly`, `Secure` and `SameSite`; in your own app always set them.

## Pitfalls

- **Using GET for actions that change data.** Crawlers, link previews and prefetchers follow `GET` links freely. A `GET /delete?id=9` will eventually delete something. Use `POST`, `PUT`, `PATCH` or `DELETE` for changes.
- **Returning 200 with an error inside the body.** `{"error": "not found"}` with status `200` breaks caches, monitoring and client error handling. Use the right 4xx or 5xx code and put details in the body.
- **Mixing up 401 and 403.** Send `401` (with `WWW-Authenticate`) when credentials are missing or invalid, and `403` when the user is known but not allowed.
- **Caching private data in shared caches.** A response with `Cache-Control: public, max-age=600` on `/me` can be served by a CDN to other users. Use `private` or `no-store` for anything user-specific.
- **Believing `no-cache` means "do not cache".** It means "revalidate before use". Use `no-store` when the response must never be stored.
- **Setting session cookies without `HttpOnly`, `Secure` and `SameSite`.** That makes session theft via XSS or CSRF much easier. Set all three explicitly.
- **Retrying non-idempotent requests blindly.** Automatic retries of `POST` can create duplicate orders. Retry only idempotent methods, or make `POST` safe to retry with an idempotency key (see [[rest-api-design]]).
- **Treating CORS as server security.** CORS only stops browsers from reading responses; any script or `curl` can still call your API. Protect endpoints with authentication and authorisation.

> **Note:** Pick methods and status codes by their contracts. Safe and idempotent are promises that browsers, proxies, CDNs and retry libraries rely on; breaking them causes bugs you did not write code for.

## Revision questions

<details>
<summary>What is the difference between a safe method and an idempotent method? Give one example of a method that is idempotent but not safe.</summary>

A safe method does not request any change on the server (`GET`, `HEAD`, `OPTIONS`). An idempotent method may change state, but repeating it has the same effect as doing it once. `PUT` and `DELETE` are idempotent but not safe.

</details>

<details>
<summary>Why is a 304 Not Modified response faster than a 200, even though both require a request?</summary>

A `304` has no body: the server only confirms that the client's cached copy (identified by its `ETag` or `Last-Modified` date) is still current. The client reuses the body it already has, saving bandwidth and often server work.

</details>

<details>
<summary>What would happen if your API served GET /me with Cache-Control: public, max-age=300 behind a CDN?</summary>

The CDN could store the first user's profile and serve it to every other user calling `/me` for five minutes, leaking personal data. User-specific responses need `private` or `no-store`.

</details>

<details>
<summary>Explain head-of-line blocking and how HTTP/2 and HTTP/3 deal with it.</summary>

Head-of-line blocking is when a delayed item at the front blocks everything behind it. HTTP/1.1 handles one response at a time per connection. HTTP/2 multiplexes streams on one TCP connection, but a lost TCP packet still stalls all streams. HTTP/3 runs streams over QUIC, where loss only stalls the stream it belongs to.

</details>

<details>
<summary>Which cookie attributes would you set on a session cookie, and why each?</summary>

`HttpOnly` so JavaScript (and therefore XSS) cannot read it, `Secure` so it never travels over plain HTTP, `SameSite=Lax` (or `Strict`) to limit cross-site sending and reduce CSRF, plus a sensible `Max-Age` and `Path=/`.

</details>

<details>
<summary>Practical: with curl, find out whether a site supports HTTP/2 and what Cache-Control its home page uses.</summary>

Run `curl -sI --http2 https://site.example/` and read the status line (`HTTP/2 200` means it negotiated HTTP/2) and the `cache-control` header. Look for `alt-svc: h3=...` to see if HTTP/3 is also offered.

</details>

## Related

- [[how-the-web-works]]
- [[rest-api-design]]
- [[caching]]
- [[auth]]
- [[api-security]]
- [[nodejs/http-module]]
