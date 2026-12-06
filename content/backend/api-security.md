---
title: "API security"
summary: "Protecting HTTP APIs in practice: the OWASP API Security Top 10, object-level authorization, input validation and injection, CORS vs CSRF, rate limiting, SSRF, security headers and secrets management."
parent: null
order: 60
level: intermediate
tags: [security]
updated: 2026-12-06
sources:
  - https://owasp.org/API-Security/editions/2023/en/0x11-t10/
  - https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
  - https://fastapi.tiangolo.com/tutorial/body/
---

## TL;DR

An API is a front door that attackers can call directly with any input they like, skipping your UI. Secure it in layers: enforce authorization on every object, validate every input against a strict schema, use parameterized queries, return only the fields the client needs, limit request rates and sizes, configure CORS and cookies correctly, block requests to internal addresses, and keep secrets out of code. The **OWASP API Security Top 10 (2023)** is the standard checklist of what goes wrong most often.

## Core idea

### The mindset: never trust the client

Your mobile app or web page may only send "nice" requests, but nothing stops anyone from calling your API with `curl`, changing ids, adding fields or sending a million requests. The **client** (anything outside your server) is untrusted. Every rule must be enforced on the **server**. This is the foundation of everything else here.

Two related principles:

- **Defense in depth**: several independent layers, so one failure is not a breach (gateway rate limits + app validation + database permissions).
- **Least privilege**: every user, service and database account gets only the access it needs.

### The OWASP API Security Top 10 (2023)

**OWASP** (Open Worldwide Application Security Project) is a non-profit that publishes free security guidance. Its API Top 10 lists the most common and damaging API risks. The 2023 edition is the current one as of late 2026.

| ID | Risk | In plain words | Main defense |
| --- | --- | --- | --- |
| API1 | Broken Object Level Authorization (**BOLA**) | Change `/orders/101` to `/orders/102` and see someone else's order | Check ownership of every object on every request |
| API2 | Broken Authentication | Weak login, token handling or password reset | Standard auth libraries, MFA, rate-limited login ([[auth]]) |
| API3 | Broken Object Property Level Authorization | Reading or writing fields you should not (`isAdmin`, `passwordHash`) | Explicit input and output schemas (no mass assignment, no over-exposure) |
| API4 | Unrestricted Resource Consumption | No limits on rate, size, page size or cost | Rate limits, timeouts, max body and page sizes |
| API5 | Broken Function Level Authorization | A normal user calling `DELETE /admin/users/5` | Deny-by-default role checks on every endpoint |
| API6 | Unrestricted Access to Sensitive Business Flows | Bots buying all tickets or abusing sign-up bonuses | Business-level limits, bot detection, captchas |
| API7 | Server Side Request Forgery (**SSRF**) | API fetches a URL the attacker supplies, reaching internal systems | Allow-list destinations, block private IP ranges |
| API8 | Security Misconfiguration | Verbose errors, missing headers, open CORS, default settings | Hardened config, automated checks |
| API9 | Improper Inventory Management | Forgotten old versions or debug endpoints still live | Keep an inventory (OpenAPI), retire old versions |
| API10 | Unsafe Consumption of APIs | Blindly trusting data from third-party APIs | Validate and time-limit responses from others too |

Notice that three of the ten (API1, API3, API5) are about **authorization**. Authentication tells you *who* is calling; the API must still ask "may this caller do this, to this object, with these fields?".

### Input validation and injection

**Input validation** means checking that data has the expected type, format, length and range *before* using it. Prefer an **allow-list** (define what is valid) over a **deny-list** (try to list everything bad). Schema libraries do this declaratively: Pydantic (Python), Zod (TypeScript), JSON Schema / OpenAPI validators, Go's `validator` package.

**Injection** happens when untrusted input is mixed into a command or query as code. **SQL injection** is the classic: building `"... WHERE name = '" + name + "'"` lets an attacker send `' OR '1'='1`. The fix is **parameterized queries** (placeholders such as `$1` or `?`), where the database receives the query and the values separately, so values can never become SQL. ORMs do this for you unless you concatenate raw strings. The same idea applies to shell commands (pass argument lists, not strings), NoSQL queries (reject objects where you expect strings) and HTML output (escape it).

**Mass assignment** is when a framework copies every field from the request body into a database model. A user sends `{"name": "Ada", "role": "admin"}` and becomes an admin. Defend with separate input schemas that only include fields the client may set.

**Excessive data exposure** is the reverse: returning the whole database row (including `password_hash` or internal flags) and trusting the frontend to hide fields. Use explicit response schemas.

### CORS and CSRF (often confused)

**Same-origin policy**: browsers stop JavaScript on `https://evil.example` from *reading* responses from `https://api.yours.com`. An **origin** is scheme + host + port.

**CORS (Cross-Origin Resource Sharing)** is how your server *relaxes* that rule for specific origins, via response headers such as `Access-Control-Allow-Origin`. For non-simple requests (custom headers, JSON bodies, `PUT`/`DELETE`) the browser first sends a **preflight** `OPTIONS` request to ask permission.

| | CORS | CSRF |
| --- | --- | --- |
| What it is | A browser mechanism (a feature you configure) | An attack |
| Protects against | Other sites *reading* your API responses with the user's credentials | Other sites *sending* state-changing requests that carry the user's cookies |
| Affects non-browser clients? | No, `curl` ignores CORS | No, only browsers auto-attach cookies |
| Key defense | Allow only known origins; never reflect any origin together with credentials | `SameSite` cookies, CSRF tokens, checking `Origin`, not using cookies for auth |

**CSRF (Cross-Site Request Forgery)**: a malicious page makes the victim's browser submit a request to your site (for example a hidden form posting to `/transfer`), and the browser attaches your session cookie automatically. CORS does **not** stop this, because the request is still sent; CORS only hides the response. Defenses: `SameSite=Lax` or `Strict` cookies, an anti-CSRF token in a header or form field, and verifying the `Origin` header. APIs that authenticate with an `Authorization: Bearer` header (not cookies) are not exposed to classic CSRF, because browsers never add that header automatically.

### Rate limiting and resource limits

**Rate limiting** caps how many requests a client can make per time window, protecting against brute force, scraping and accidental overload. Common algorithms:

- **Fixed window**: count per minute; simple but allows bursts at window edges.
- **Sliding window**: smoother counting over the last N seconds.
- **Token bucket**: a bucket refills at a steady rate; each request takes a token; allows short bursts up to the bucket size.

Return `429 Too Many Requests` with a `Retry-After` header. Limit by API key or user id, not only by IP (many users can share one IP, and attackers rotate IPs). Also cap request body size, page size (`?limit=` max 100), query complexity (GraphQL depth), upload size and execution time.

### SSRF

**Server-Side Request Forgery** happens when your server fetches a URL the user provides (webhooks, "import from URL", image previews). An attacker passes `http://169.254.169.254/latest/meta-data/` (the cloud metadata service, which can hand out credentials) or `http://localhost:6379`. Defenses: allow-list hostnames when possible, resolve the hostname and reject private, loopback and link-local IP ranges, disable redirects or re-check after each redirect, and on AWS require IMDSv2 for instance metadata.

### Transport, headers and errors

- **HTTPS everywhere** (TLS 1.2+, preferably 1.3), with `Strict-Transport-Security` so browsers refuse plain HTTP.
- Security headers for anything a browser renders: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
- **Error messages**: return a generic message and an error id to the client; log the stack trace server-side only.

### Secrets management

A **secret** is any credential: database passwords, API keys, signing keys. Rules:

- Never commit secrets to git (scanners like gitleaks or GitHub secret scanning catch many leaks, but history is forever).
- Inject them at runtime from a **secret manager** (AWS Secrets Manager, Google Secret Manager, HashiCorp Vault, Kubernetes Secrets with encryption at rest) or environment variables populated by your platform.
- Rotate regularly, and immediately after any exposure. Prefer short-lived, automatically issued credentials (cloud IAM roles, workload identity) over long-lived keys.

```mermaid
flowchart LR
  C[Client] --> G["Gateway: TLS, rate limit, size limit"]
  G --> A["Authenticate token"]
  A --> V["Validate input schema"]
  V --> Z["Authorize: role and ownership"]
  Z --> H["Handler: parameterized queries"]
  H --> O["Output schema: only allowed fields"]
  O --> C
```

## Explained simply

Picture a bank branch. The front door has a guard who checks ID (authentication) and limits how many people come in at once (rate limiting). The teller checks that the withdrawal form is filled in properly: a number in the amount field, not a paragraph of text (input validation). Before handing over money, the teller checks that the account actually belongs to you, not just that you are a customer of the bank (object-level authorization, the BOLA defense). The teller only shows your balance, not the internal fraud notes on your file (response filtering). The vault combination is not written on a sticky note at the counter (secrets management). And if someone hands the teller a note saying "please go fetch the contents of the manager's office", the teller refuses (SSRF).

## Example

These use Python 3.12+, FastAPI and Pydantic v2: `pip install "fastapi[standard]"`. Run each file with `fastapi dev file.py` and call it with `curl` from another terminal.

### 1. Validation, no mass assignment, no over-exposure

```python
# app1.py
from fastapi import FastAPI
from pydantic import BaseModel, EmailStr, Field

app = FastAPI()

class UserIn(BaseModel):                         # what clients may SEND
    model_config = {"extra": "forbid"}           # unknown fields (like "role") are an error
    email: EmailStr
    name: str = Field(min_length=1, max_length=80)
    age: int = Field(ge=13, le=130)

class UserOut(BaseModel):                        # what clients may SEE
    id: int
    email: EmailStr
    name: str

DB: dict[int, dict] = {}

@app.post("/users", response_model=UserOut, status_code=201)
def create_user(body: UserIn):
    row = {"id": len(DB) + 1, **body.model_dump(), "role": "user", "password_hash": "..."}
    DB[row["id"]] = row
    return row                                   # response_model drops role and password_hash
```

```bash
curl -s -X POST localhost:8000/users -H 'content-type: application/json' \
  -d '{"email":"ada@example.com","name":"Ada","age":36}'
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:8000/users -H 'content-type: application/json' \
  -d '{"email":"eve@example.com","name":"Eve","age":30,"role":"admin"}'
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:8000/users -H 'content-type: application/json' \
  -d '{"email":"not-an-email","name":"","age":5}'
```

```text
{"id":1,"email":"ada@example.com","name":"Ada"}
422
422
```

The attempt to set `role` and the invalid input are both rejected with `422 Unprocessable Content` before your code runs, and the response never contains `role` or `password_hash`.

### 2. Fixing BOLA and SQL injection together

```python
# app2.py
import sqlite3
from fastapi import FastAPI, Header, HTTPException

app = FastAPI()
db = sqlite3.connect(":memory:", check_same_thread=False)
db.executescript("""
CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER, item TEXT);
INSERT INTO orders VALUES (101, 1, 'Keyboard'), (102, 2, 'Monitor');
""")

def current_user_id(x_user_id: str | None) -> int:
    # Stand-in for real token verification (see the auth topic)
    if x_user_id is None:
        raise HTTPException(401, "not authenticated")
    return int(x_user_id)

@app.get("/orders/{order_id}")
def get_order(order_id: int, x_user_id: str | None = Header(default=None)):
    uid = current_user_id(x_user_id)
    row = db.execute(
        "SELECT id, item FROM orders WHERE id = ? AND user_id = ?",  # ? placeholders: values never become SQL
        (order_id, uid),                                             # ownership is part of the query
    ).fetchone()
    if row is None:
        raise HTTPException(404, "order not found")  # 404, not 403: do not confirm the id exists
    return {"id": row[0], "item": row[1]}
```

```bash
curl -s localhost:8000/orders/101 -H 'x-user-id: 1'
curl -s localhost:8000/orders/102 -H 'x-user-id: 1'
curl -s "localhost:8000/orders/101%20OR%201=1" -H 'x-user-id: 1' | head -c 58; echo
```

```text
{"id":101,"item":"Keyboard"}
{"detail":"order not found"}
{"detail":[{"type":"int_parsing","loc":["path","order_id"]
```

User 1 cannot read order 102, and the injection attempt fails twice over: the path parameter must be an integer, and even a string would be passed as a value, not SQL.

### 3. Rate limiting, CORS and secrets from the environment

```python
# app3.py
import os, time
from collections import defaultdict
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

API_KEY = os.environ["API_KEY"]                  # injected at runtime, never hard-coded; fails fast if missing

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],   # explicit list, never "*" together with credentials
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

RATE, BURST = 1.0, 3                             # token bucket: 1 token/second, up to 3 saved
buckets: dict[str, tuple[float, float]] = defaultdict(lambda: (BURST, time.monotonic()))

@app.middleware("http")
async def rate_limit(request: Request, call_next):
    key = request.headers.get("x-api-key", request.client.host)  # limit per key, fall back to IP
    tokens, last = buckets[key]
    now = time.monotonic()
    tokens = min(BURST, tokens + (now - last) * RATE)            # refill since last request
    if tokens < 1:
        buckets[key] = (tokens, now)
        return JSONResponse({"detail": "rate limit"}, status_code=429, headers={"Retry-After": "1"})
    buckets[key] = (tokens - 1, now)
    return await call_next(request)

@app.get("/ping")
def ping():
    return {"ok": True}
```

```bash
API_KEY=dev-only-key fastapi dev app3.py &
sleep 3
for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{http_code} ' localhost:8000/ping; done; echo
sleep 3                                          # let the bucket refill before the next check
curl -s -i -X OPTIONS localhost:8000/ping -H 'Origin: https://evil.example' \
  -H 'Access-Control-Request-Method: GET' | head -1
```

```text
200 200 200 429 429
HTTP/1.1 400 Bad Request
```

The first three requests use the burst; the rest get `429`. The preflight from an unknown origin is refused, so a browser on `evil.example` cannot read responses. In production, keep rate-limit counters in Redis (or at your API gateway) so all instances share them; this in-memory version is per process.

## Pitfalls

- **Checking authentication but not object ownership (BOLA).** Every query that loads a resource by id should also filter by the caller's user or tenant id, or an explicit policy check must run.
- **Binding request bodies straight to models.** This enables mass assignment. Use dedicated input schemas with `extra="forbid"` and dedicated output schemas.
- **Building SQL with string formatting.** Use placeholders always, including in "internal" scripts and admin tools. For identifiers you cannot parameterize (sort column), map user input to an allow-list.
- **`Access-Control-Allow-Origin: *` with credentials, or reflecting any `Origin`.** Browsers block the wildcard with credentials, so people "fix" it by echoing the request origin, which allows every site. Keep an explicit origin list.
- **Believing CORS prevents CSRF.** CORS controls who can read responses; cookie-authenticated, state-changing endpoints still need `SameSite` cookies and CSRF tokens or origin checks.
- **Rate limiting only by IP or only at login.** Limit per user and API key too, and cover expensive endpoints (search, export, password reset, SMS sending).
- **Secrets in code, logs or error messages.** Load them from a secret manager, mask them in logs, and rotate any that leak. Removing a secret from the latest commit does not remove it from git history.
- **Fetching user-supplied URLs without restrictions.** Validate destinations and block internal IP ranges to prevent SSRF.

> **Note:** The most common real-world API breach is not clever cryptography; it is an endpoint that returns object 102 to a user who owns only object 101. Put the ownership check in every data access path.

## Revision questions

<details>
<summary>What is BOLA, and why is it the number one API risk?</summary>

Broken Object Level Authorization: the API accepts an object id from the client and returns or modifies that object without checking the caller is allowed to access it. It is common because ids are visible in URLs and easy to change, and because each endpoint must remember to check, so one omission is enough.

</details>

<details>
<summary>Why do parameterized queries prevent SQL injection while escaping by hand is fragile?</summary>

With placeholders the query text and the values travel separately, so the database parses the SQL before any value is plugged in; a value can never change the query's structure. Manual escaping depends on getting every quoting rule right for every database and encoding, and one mistake reopens the hole.

</details>

<details>
<summary>Explain the difference between CORS and CSRF.</summary>

CORS is a browser mechanism your server configures to allow specific other origins to read its responses. CSRF is an attack where another site makes the user's browser send a state-changing request with the user's cookies attached. CORS does not stop the request from being sent, so CSRF needs its own defenses: `SameSite` cookies, CSRF tokens or origin checks.

</details>

<details>
<summary>What would happen if your "import image from URL" feature fetched any URL a user provided, on a cloud VM?</summary>

An attacker could point it at internal addresses such as the cloud metadata endpoint `169.254.169.254` and possibly obtain temporary credentials, or scan and call internal services like databases and admin panels. This is SSRF. Allow-list hosts, block private and link-local ranges after DNS resolution, and handle redirects carefully.

</details>

<details>
<summary>How does a token bucket rate limiter work, and what status code should you return when it triggers?</summary>

Each client has a bucket holding up to N tokens that refills at a steady rate. Each request removes one token; if the bucket is empty the request is rejected. It allows short bursts up to N while enforcing an average rate. Return `429 Too Many Requests`, ideally with `Retry-After`.

</details>

<details>
<summary>Practical task: write a Pydantic v2 input model for creating a product where clients may set only `name` (1 to 100 chars) and `price_cents` (positive integer), and any other field is rejected.</summary>

```python
from pydantic import BaseModel, Field

class ProductIn(BaseModel):
    model_config = {"extra": "forbid"}
    name: str = Field(min_length=1, max_length=100)
    price_cents: int = Field(gt=0)
```

</details>

## Related

- [[auth]]
- [[rest-api-design]]
- [[http-fundamentals]]
- [[graphql-grpc]]
- [[nodejs/security-node]]
- [[devops/security-devsecops]]
