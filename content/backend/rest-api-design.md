---
title: "REST API design"
summary: "Designing HTTP APIs that are predictable: resources and URLs, methods, status codes, request and response shapes, filtering and pagination, versioning, consistent errors with Problem Details, and idempotency keys for safe retries."
parent: null
order: 20
level: intermediate
tags: [api]
updated: 2026-12-09
sources:
  - https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm
  - https://www.rfc-editor.org/rfc/rfc9110
  - https://www.rfc-editor.org/rfc/rfc9457
  - https://www.rfc-editor.org/rfc/rfc5789
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
  - https://spec.openapis.org/oas/latest.html
  - https://fastapi.tiangolo.com/
---

## TL;DR

A **REST API** exposes your data as **resources** with stable URLs (`/orders/981`) and lets clients act on them with standard HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). Good design means plural nouns in URLs, correct status codes, one consistent JSON shape for data and errors, cursor-based pagination for big lists, an explicit versioning strategy, and idempotency keys so clients can safely retry `POST`. Describe the API in an **OpenAPI** document so humans and tools agree on the contract.

## Explained simply

### The problem, before any jargon

A mobile app, a website and a partner's server all need to read and change the same data on your backend: orders, customers, payments. They talk to it over HTTP, the same protocol a browser uses. If every team invents its own style (`/getOrders` here, `/order_list?id=` there, errors as plain text in one place and JSON in another), every client has to learn every endpoint as a special case, and every change risks breaking someone.

**REST API design** is a set of conventions that makes an HTTP API predictable. Once a developer has learned how one part of your API works, they can guess how the rest works: where things live, how to create them, what a failure looks like, how to get the next page, and how to retry safely.

### The picture to keep in your head

Think of a large library.

- Every book has a fixed shelf address. In an API that thing is a **resource** (any named thing you expose: an order, a customer) and its address is a **URL** such as `/orders/981`. The drawer that lists all books is a **collection**: `/orders`. URLs are **nouns**, plural for collections.
- At the desk you can do only a few things, and they are the same for every book. These are the **HTTP methods**: `GET` (look at it), `POST` (hand in something new, sent to the collection), `PUT` (replace the whole thing), `PATCH` (change a few details), `DELETE` (remove it). Because the method is the verb, URLs never need verbs like `/createOrder`.
- The librarian always answers with a numbered slip, the **status code**: `200 OK`, `201 Created`, `404 Not Found`, `422` for "your form is filled in wrong", `500` for "our fault".
- What you receive is not the book itself but a description of it, usually JSON. That is the **representation**.
- Ask for "all crime novels" and you get 20 at a time plus a bookmark saying where to continue. That bookmark is a **cursor**, and handing out lists in pieces is **pagination**.
- Something wrong? You always get the same kind of complaint slip: category, short title, what exactly went wrong. That standard slip is **Problem Details** (RFC 9457).
- When the library reorganises, it keeps the old catalogue working for a while and posts notices. That is **versioning** and **deprecation**.

One more rule from the original REST style: the library keeps no memory of you between visits. Each request carries everything needed to handle it. This is called being **stateless**.

### Step by step: creating, reading and listing orders

Here is a realistic sequence a client goes through with a small shop API under the `/v1` version prefix.

1. **Create.** The client sends `POST /v1/orders` with body `{"product_id": 7, "quantity": 2}`. The server stores it and answers `201 Created`, a header `Location: /v1/orders/1` saying where the new order lives, and the order itself: `{"product_id":7,"quantity":2,"id":1,"status":"new"}`.
2. **Read.** `GET /v1/orders/1` returns `200 OK` and the same JSON.
3. **Ask for something missing.** `GET /v1/orders/99` returns `404`, with a Problem Details body:
   `{"type":".../problems/404","title":"Request failed","status":404,"detail":"Order not found","instance":"/v1/orders/99"}`.
4. **Send bad data.** A quantity of 0 breaks the rule "1 to 100", so the server replies `422` and lists which field failed. Nothing was created.
5. **List.** After four orders exist, `GET /v1/orders?limit=2` returns orders 1 and 2 plus `"next_cursor": "eyJpZCI6IDJ9"`. That string is just base64 for `{"id": 2}`, the last item seen, but the client treats it as an opaque token.
6. **Next page.** The client sends the cursor back: `GET /v1/orders?limit=2&cursor=eyJpZCI6IDJ9`. The server reads "after id 2" and returns orders 3 and 4 with `"next_cursor": null`, meaning there is nothing more.
7. **Delete.** `DELETE /v1/orders/1` returns `204 No Content`. Deleting it again changes nothing, which is fine.

| Step | Request | Status |
| --- | --- | --- |
| 1 | `POST /v1/orders` | 201 + Location |
| 2 | `GET /v1/orders/1` | 200 |
| 3 | `GET /v1/orders/99` | 404 |
| 4 | `POST` with quantity 0 | 422 |
| 5, 6 | `GET /v1/orders?limit=2` then with cursor | 200, 200 |
| 7 | `DELETE /v1/orders/1` | 204 |

### Why cursors beat page numbers on big lists

The simple alternative is **offset pagination**: `?limit=20&offset=40` means "skip 40, give me 20". The database still has to walk past all the skipped rows, so page 5,000 is slow. Worse, if someone inserts a row while you page, everything shifts by one and you see an item twice or miss one. A cursor says "give me items after id 961", which the database answers directly from its index, so it stays fast and stable. Offsets are fine for small admin tables where jumping to page 7 matters.

### Retrying safely: idempotency keys

An operation is **idempotent** if doing it twice has the same effect as doing it once. `GET`, `PUT` and `DELETE` are; `POST` is not. That matters because networks drop responses. Suppose a phone sends `POST /payments`, the server charges the card, and the reply is lost. The phone cannot tell whether it worked. Retrying might charge twice.

The fix: the client makes up a unique value (a UUID) for this one payment and sends it in an `Idempotency-Key` header. The server stores the key together with the result. When the retry arrives with the same key, the server returns the stored result instead of charging again. Both attempts show the same payment ID.

### Versioning and the written contract

Once apps depend on your API, removing or renaming a field, changing its type, or making an optional parameter required will break them. These are **breaking changes**, and they go into a new version such as `/v2`. Adding an optional field or a new endpoint is normally safe. Teams describe every endpoint, field and error in an **OpenAPI** document (a YAML or JSON file) that generates docs and client code, and they review changes to it like code.

### How you will use this

- Naming endpoints: plural nouns, one ID level of nesting (`/customers/42/orders`), no verbs.
- Picking a status: `201` plus `Location` on create, `204` on delete, `404` for missing, `422` or `400` for invalid input, `429` when rate limited.
- Returning any list: always cap `limit` on the server and prefer cursors.
- Writing error handling: one Problem Details shape everywhere, never stack traces.
- Any endpoint that moves money or creates something a client may retry: accept `Idempotency-Key`.
- Changing a response: ask "would an old app break?" before shipping.

## Core idea

### What REST actually is

**REST** (Representational State Transfer) is an architectural style described by Roy Fielding in his 2000 dissertation. Its key **constraints** are:

- **Client-server**: the UI and the data storage evolve separately.
- **Stateless**: each request carries everything needed to process it; the server keeps no per-client session between requests.
- **Cacheable**: responses say whether they can be cached.
- **Uniform interface**: resources are identified by URLs, manipulated through **representations** (for example a JSON document describing an order), and messages are self-describing (method, status, `Content-Type`).
- **Layered system**: clients cannot tell whether they talk to the server directly or through proxies and CDNs.

In everyday use, "REST API" means "a JSON over HTTP API organised around resources". Fielding's strictest requirement, **HATEOAS** (clients discover actions through links in responses), is rarely implemented fully. That is fine, but use the term with this in mind.

A **resource** is any named thing your API exposes: a user, an order, a list of orders. A **representation** is the format you send it in. An **endpoint** is a method plus URL, such as `GET /orders`.

### Resources and URLs

Design URLs around **nouns**, and let the method be the verb.

| Do | Avoid | Why |
| --- | --- | --- |
| `GET /orders` | `GET /getAllOrders` | The method already says "get" |
| `GET /orders/981` | `GET /order?id=981` | One stable URL per resource |
| `POST /orders` | `POST /createOrder` | Creating is POST to the collection |
| `GET /customers/42/orders` | `GET /orders/byCustomer/42` | Nesting shows ownership |
| `/order-items` | `/orderItems`, `/Order_Items` | Lowercase kebab-case is conventional and case-safe |

Conventions:

- **Collections** are plural (`/orders`); an **item** is the collection plus an ID (`/orders/981`).
- Nest only one level for clear ownership (`/customers/42/orders`). Deeper nesting (`/a/1/b/2/c/3`) becomes brittle; give children their own top-level URL once they have their own ID.
- Some operations are not CRUD (Create, Read, Update, Delete). Model them as a sub-resource, often with `POST`: `POST /orders/981/cancellation` or `POST /orders/981:cancel` (the colon style is used by Google's API guidelines). Pick one style and use it everywhere.
- Use **opaque IDs** that do not leak counts or allow guessing, such as UUIDs or prefixed IDs (`ord_8fK2...`), for public APIs.

### Methods mapped to operations

| Operation | Endpoint | Success status | Response body |
| --- | --- | --- | --- |
| List | `GET /orders` | `200 OK` | Page of orders |
| Read one | `GET /orders/981` | `200 OK` | The order |
| Create | `POST /orders` | `201 Created` + `Location: /orders/981` | The new order |
| Replace | `PUT /orders/981` | `200 OK` (or `204`) | The updated order |
| Partial update | `PATCH /orders/981` | `200 OK` | The updated order |
| Delete | `DELETE /orders/981` | `204 No Content` | None |
| Start long job | `POST /reports` | `202 Accepted` + `Location: /reports/jobs/77` | Job status |

`PUT` replaces the whole resource: fields you omit are reset. `PATCH` changes only what you send. A common `PATCH` format is **JSON Merge Patch** (RFC 7396, content type `application/merge-patch+json`), where you send just the changed fields and `null` deletes a field.

### Status codes for errors

| Situation | Code |
| --- | --- |
| Malformed JSON, wrong types | `400 Bad Request` |
| Well-formed but fails validation (quantity is -3) | `422 Unprocessable Content` (many APIs use `400`; be consistent) |
| Not logged in or bad token | `401 Unauthorized` |
| Logged in but not allowed | `403 Forbidden` (or `404` to hide that the resource exists) |
| Resource does not exist | `404 Not Found` |
| Method not supported on this URL | `405 Method Not Allowed` |
| Conflict with current state (duplicate email, editing an old version) | `409 Conflict` or `412 Precondition Failed` |
| Rate limited | `429 Too Many Requests` + `Retry-After` |
| Bug or unexpected failure | `500 Internal Server Error` |
| Temporarily down or overloaded | `503 Service Unavailable` + `Retry-After` |

### One error format: Problem Details

Clients need errors in a predictable shape. **Problem Details for HTTP APIs** (RFC 9457, which replaced RFC 7807 in 2023) defines one, with content type `application/problem+json`:

```json
{
  "type": "https://api.example.com/problems/validation-error",
  "title": "Your request is not valid",
  "status": 422,
  "detail": "2 fields failed validation",
  "instance": "/orders",
  "errors": [
    {"pointer": "#/quantity", "detail": "must be at least 1"},
    {"pointer": "#/productId", "detail": "is required"}
  ]
}
```

- `type`: a URI identifying the kind of problem (a documentation page is ideal).
- `title`: short human summary of that type. `detail`: explanation of this occurrence.
- `status`: the HTTP status, repeated for convenience.
- Extra **extension members** such as `errors` are allowed.

Never leak stack traces or SQL in error bodies; log them server-side with a request ID and return that ID instead.

### Filtering, sorting and pagination

Lists must be bounded. Returning 2 million rows in one response will eventually take down your server and your client.

- **Filtering**: query parameters, for example `GET /orders?status=paid&created_after=2026-11-01`.
- **Sorting**: `?sort=-created_at` (a leading `-` for descending) or `?sort=created_at&order=desc`.
- **Sparse fields**: `?fields=id,total` to shrink responses.

Two pagination styles:

| | Offset pagination | Cursor (keyset) pagination |
| --- | --- | --- |
| Request | `?limit=20&offset=40` | `?limit=20&cursor=eyJpZCI6OTYxfQ` |
| How it queries | `OFFSET 40 LIMIT 20` | `WHERE id < 961 ORDER BY id DESC LIMIT 20` |
| Jump to page N | Easy | Not possible directly |
| Speed on deep pages | Slows down: the database still walks past skipped rows | Constant, uses the index |
| Rows inserted while paging | Items get skipped or duplicated | Stable |
| Good for | Small admin tables | Feeds, APIs, large data |

A **cursor** is an opaque token (often base64-encoded JSON of the last seen sort key) the client sends back to get the next page. Return it in the body (`"next_cursor": "..."`) or a `Link` header.

### Versioning

Once clients depend on your API, **breaking changes** (removing a field, renaming, changing a type, making an optional parameter required) will break them. Adding optional fields and new endpoints is normally **non-breaking**, provided clients ignore unknown fields.

| Strategy | Example | Pros | Cons |
| --- | --- | --- | --- |
| URL path | `/v1/orders` | Obvious, easy to route and cache | Version is part of every URL |
| Header | `Accept: application/vnd.example.v2+json` or `Api-Version: 2026-12-01` | Clean URLs, fine-grained | Harder to test in a browser, easy to forget |
| Date-based versions | `Stripe-Version: 2024-06-20` style | Clients pin a date, server migrates internally | More server machinery |

Most public APIs use the URL path for major versions. Whatever you choose, announce deprecations early (the `Deprecation` and `Sunset` response headers exist for this) and keep old versions running for a published period.

### Idempotency keys: making POST safe to retry

Networks fail. If a client sends `POST /payments` and the connection drops before the response arrives, it does not know whether the payment happened. Retrying might charge twice.

The fix is an **idempotency key**: the client generates a unique value (a UUID) per logical operation and sends it in an `Idempotency-Key` header. The server stores the key with the result of the first request. If the same key arrives again, it returns the stored result instead of repeating the action. The header is being standardised by the IETF (draft `draft-ietf-httpapi-idempotency-key-header`) and is already used by Stripe and others.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant D as Database
    C->>A: POST /payments, Idempotency-Key k1
    A->>D: key k1 seen? no
    A->>D: create payment, store k1 with result
    A--xC: response lost on network
    C->>A: retry POST /payments, Idempotency-Key k1
    A->>D: key k1 seen? yes
    A-->>C: 201 Created, same payment
```

### The contract: OpenAPI

The **OpenAPI Specification** (current major version 3.1, with 3.2 published in 2025) is a YAML or JSON description of every endpoint, parameter, request body, response and error. From it you can generate documentation, client SDKs, mock servers and request validation. Many frameworks (FastAPI, NestJS, Spring) generate it from code. Treat the OpenAPI file as the agreement between backend and clients, and review changes to it like code.

```mermaid
flowchart LR
    A[Client] -->|"GET /v1/orders?limit=2"| B[API gateway]
    B --> C[Orders service]
    C --> D[(Database)]
    C -->|"200, data plus next_cursor"| A
    E[openapi.yaml] -.->|"docs, SDKs, validation"| A
    E -.-> C
```

## Example

All three examples use one small FastAPI service. Install with Python 3.12 or newer:

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install "fastapi[standard]"      # installs FastAPI, Pydantic v2, Uvicorn and the fastapi CLI
```

### 1. Resources, methods and status codes

```python
# app.py  -  run with: fastapi dev app.py   (serves on http://127.0.0.1:8000)
from fastapi import FastAPI, HTTPException, Response, status
from pydantic import BaseModel, Field

app = FastAPI(title="Shop API", version="1.0.0")

class OrderIn(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=100)      # validation: 1..100

class Order(OrderIn):
    id: int
    status: str = "new"

ORDERS: dict[int, Order] = {}
next_id = 1

@app.post("/v1/orders", status_code=status.HTTP_201_CREATED)
def create_order(body: OrderIn, response: Response) -> Order:
    global next_id
    order = Order(id=next_id, **body.model_dump())
    ORDERS[order.id] = order
    next_id += 1
    response.headers["Location"] = f"/v1/orders/{order.id}"   # where the new resource lives
    return order

@app.get("/v1/orders/{order_id}")
def get_order(order_id: int) -> Order:
    if order_id not in ORDERS:
        raise HTTPException(status_code=404, detail="Order not found")
    return ORDERS[order_id]

@app.delete("/v1/orders/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(order_id: int) -> None:
    ORDERS.pop(order_id, None)               # idempotent: deleting twice is fine
```

```bash
curl -si -X POST localhost:8000/v1/orders -H 'Content-Type: application/json' \
     -d '{"product_id": 7, "quantity": 2}' | grep -iE '^(HTTP|location)|^\{'
curl -s localhost:8000/v1/orders/1
curl -s -o /dev/null -w '%{http_code}\n' localhost:8000/v1/orders/99
curl -s -X POST localhost:8000/v1/orders -H 'Content-Type: application/json' \
     -d '{"product_id": 7, "quantity": 0}' -o /dev/null -w '%{http_code}\n'
```

Expected output:

```text
HTTP/1.1 201 Created
location: /v1/orders/1
{"product_id":7,"quantity":2,"id":1,"status":"new"}
{"product_id":7,"quantity":2,"id":1,"status":"new"}
404
422
```

FastAPI returns `422` for validation errors out of the box and builds an OpenAPI document at `http://127.0.0.1:8000/openapi.json`, with interactive docs at `/docs`.

### 2. Cursor pagination and Problem Details errors

Add this to `app.py`. It replaces FastAPI's default error bodies with RFC 9457 Problem Details and adds a paginated list.

```python
import base64
import json
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

def problem(status_code: int, title: str, detail: str, instance: str, **extra) -> JSONResponse:
    body = {"type": f"https://api.example.com/problems/{status_code}",
            "title": title, "status": status_code, "detail": detail,
            "instance": instance, **extra}
    return JSONResponse(body, status_code=status_code,
                        media_type="application/problem+json")

@app.exception_handler(HTTPException)
async def http_problem(request: Request, exc: HTTPException):
    return problem(exc.status_code, "Request failed", str(exc.detail), request.url.path)

@app.exception_handler(RequestValidationError)
async def validation_problem(request: Request, exc: RequestValidationError):
    errors = [{"pointer": "#/" + "/".join(str(p) for p in e["loc"][1:]), "detail": e["msg"]}
              for e in exc.errors()]                         # loc[0] is "body" or "query"
    return problem(422, "Validation failed", f"{len(errors)} field(s) invalid",
                   request.url.path, errors=errors)

def encode_cursor(last_id: int) -> str:
    return base64.urlsafe_b64encode(json.dumps({"id": last_id}).encode()).decode()

def decode_cursor(cursor: str) -> int:
    return json.loads(base64.urlsafe_b64decode(cursor))["id"]

@app.get("/v1/orders")
def list_orders(limit: int = 2, cursor: str | None = None) -> dict:
    limit = max(1, min(limit, 100))                          # never trust the client's limit
    after = decode_cursor(cursor) if cursor else 0
    ids = sorted(i for i in ORDERS if i > after)             # like WHERE id > after ORDER BY id
    page = [ORDERS[i] for i in ids[:limit]]
    has_more = len(ids) > limit
    return {"data": page,
            "next_cursor": encode_cursor(page[-1].id) if has_more and page else None}
```

```bash
# create four orders, then page through them two at a time
for q in 1 2 3 4; do curl -s -X POST localhost:8000/v1/orders \
  -H 'Content-Type: application/json' -d "{\"product_id\": 7, \"quantity\": $q}" >/dev/null; done
curl -s 'localhost:8000/v1/orders?limit=2'
curl -s 'localhost:8000/v1/orders?limit=2&cursor=eyJpZCI6IDJ9'
curl -s localhost:8000/v1/orders/99
```

Expected output (after restarting the server so IDs start at 1):

```text
{"data":[{"product_id":7,"quantity":1,"id":1,"status":"new"},{"product_id":7,"quantity":2,"id":2,"status":"new"}],"next_cursor":"eyJpZCI6IDJ9"}
{"data":[{"product_id":7,"quantity":3,"id":3,"status":"new"},{"product_id":7,"quantity":4,"id":4,"status":"new"}],"next_cursor":null}
{"type":"https://api.example.com/problems/404","title":"Request failed","status":404,"detail":"Order not found","instance":"/v1/orders/99"}
```

`eyJpZCI6IDJ9` is just base64 for `{"id": 2}`. Clients must treat it as opaque, so you can change its contents later without breaking anyone.

### 3. Idempotency keys for safe retries

A real payment or order API must survive retries. Add an `Idempotency-Key` header to the create endpoint. In production the key store is a database table with a unique constraint (or Redis with a TTL of about 24 hours), not a dictionary.

```python
from fastapi import Header

IDEMPOTENCY: dict[str, tuple[str, Order]] = {}   # key -> (request fingerprint, result)

@app.post("/v1/payments", status_code=201)
def create_payment(body: OrderIn, response: Response,
                   idempotency_key: str = Header(..., alias="Idempotency-Key")) -> Order:
    fingerprint = body.model_dump_json()                 # detect key reuse with a different body
    if idempotency_key in IDEMPOTENCY:
        seen_fp, result = IDEMPOTENCY[idempotency_key]
        if seen_fp != fingerprint:
            raise HTTPException(422, "Idempotency-Key reused with a different request body")
        response.headers["Idempotent-Replayed"] = "true"  # helpful signal for debugging
        return result                                     # same answer, no second charge
    global next_id
    order = Order(id=next_id, **body.model_dump())
    next_id += 1
    IDEMPOTENCY[idempotency_key] = (fingerprint, order)
    return order
```

```bash
KEY=$(python3 -c 'import uuid; print(uuid.uuid4())')
for attempt in 1 2; do
  curl -si -X POST localhost:8000/v1/payments -H "Idempotency-Key: $KEY" \
       -H 'Content-Type: application/json' -d '{"product_id": 7, "quantity": 1}' \
       | grep -iE '^(HTTP|idempotent)|^\{'
done
```

Expected output (the ID depends on earlier requests):

```text
HTTP/1.1 201 Created
{"product_id":7,"quantity":1,"id":5,"status":"new"}
HTTP/1.1 201 Created
idempotent-replayed: true
{"product_id":7,"quantity":1,"id":5,"status":"new"}
```

Both attempts return the same payment ID: the retry did not create a second one. A complete implementation also handles two identical requests arriving at the same moment (lock the key, or return `409 Conflict` while the first is still in progress).

## Pitfalls

- **Verbs in URLs.** `/getOrders`, `/updateOrder` duplicate what the method already says and lead to inconsistent APIs. Use nouns and let `GET`/`POST`/`PATCH`/`DELETE` carry the action.
- **Returning unbounded lists.** A list endpoint without a maximum `limit` works in development and falls over in production. Always paginate, cap `limit` server-side, and prefer cursors for large or changing data.
- **Inconsistent error shapes.** If one endpoint returns `{"error": "..."}` and another `{"message": "..."}`, every client needs special cases. Use Problem Details everywhere, including for framework and validation errors.
- **Breaking clients silently.** Renaming a field or changing `price` from a number to a string breaks mobile apps that cannot update instantly. Only add optional fields within a version; use a new version for breaking changes, and announce deprecations with dates.
- **Exposing database structure.** Mirroring tables one-to-one (`/order_line_items_v2`) and auto-increment IDs leaks internals and makes refactoring impossible. Design resources for the client's use cases and use opaque IDs.
- **Leaking internals in errors.** Stack traces and SQL in a `500` body help attackers. Return a generic message plus a request ID; log the details.
- **No retry safety on POST.** Without idempotency keys, timeouts lead to duplicate orders and double charges. Accept `Idempotency-Key` on any endpoint with side effects that clients may retry.
- **Overusing nesting.** `/customers/42/orders/981/items/3` forces clients to know the whole chain. Nest one level; give items with their own IDs their own URLs.

> **Note:** Consistency beats cleverness. Choose conventions (naming, pagination, errors, versioning, IDs) once, write them down, and apply them to every endpoint. A boring, predictable API is a good API.

## Revision questions

<details>
<summary>What are the main REST constraints, and which one is most often skipped in practice?</summary>

Client-server, stateless, cacheable, uniform interface (resources identified by URLs and manipulated through representations, self-descriptive messages, hypermedia) and layered system. HATEOAS, the hypermedia part of the uniform interface, is the one most "REST" APIs skip.

</details>

<details>
<summary>What status code and headers should a successful POST /orders return, and why?</summary>

`201 Created` with a `Location: /orders/<id>` header pointing to the new resource, and usually the created representation in the body. The code tells clients something new exists; `Location` tells them where.

</details>

<details>
<summary>Why does offset pagination get slower and less correct on large, changing tables?</summary>

The database must read and throw away all the skipped rows (`OFFSET 100000`), so cost grows with page depth. If rows are inserted or deleted while a client pages, offsets shift and items are skipped or duplicated. Cursor pagination uses `WHERE key > last_key` on an index, so it stays fast and stable.

</details>

<details>
<summary>What would happen if a mobile app retried POST /payments after a timeout and the API had no idempotency support?</summary>

If the first request actually succeeded and only the response was lost, the retry would create a second payment, charging the customer twice. An idempotency key lets the server recognise the retry and return the original result.

</details>

<details>
<summary>Which of these changes are breaking: adding an optional response field, renaming a field, making a query parameter required, adding a new endpoint?</summary>

Renaming a field and making a parameter required are breaking. Adding an optional response field and adding an endpoint are non-breaking, as long as clients ignore unknown fields.

</details>

<details>
<summary>Practical: design the endpoints for a blog with posts and comments, including cancelling (unpublishing) a post.</summary>

`GET /v1/posts`, `POST /v1/posts`, `GET/PATCH/DELETE /v1/posts/{id}`, `GET /v1/posts/{id}/comments`, `POST /v1/posts/{id}/comments`, `DELETE /v1/comments/{id}`, and `POST /v1/posts/{id}/unpublish` (or `PATCH /v1/posts/{id}` with `{"status": "draft"}`). Lists take `limit` and `cursor`; errors use Problem Details.

</details>

## Related

- [[http-fundamentals]]
- [[graphql-grpc]]
- [[websockets-realtime]]
- [[api-security]]
- [[auth]]
- [[python/web-frameworks]]
