---
title: "Rate limiting"
summary: "Why and how to cap request rates: fixed window, sliding window, token bucket and leaky bucket algorithms, distributed limiting with Redis and Lua, 429 and Retry-After headers, and throttling versus quotas."
parent: api-security
order: 20
level: intermediate
tags: [backend, security, rate-limiting, redis]
updated: 2026-12-08
sources:
  - https://datatracker.ietf.org/doc/html/rfc6585#section-4
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After
  - https://redis.io/docs/latest/commands/eval/
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
  - https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/
---

## TL;DR

A **rate limiter** caps how many requests a client may make in a period, protecting your service from abuse, bugs and overload, and keeping costs fair. The main algorithms are **fixed window**, **sliding window**, **token bucket** and **leaky bucket**. In a multi-server setup the counters must live in a shared store such as **Redis**, updated atomically. When a client is over the limit, answer `429 Too Many Requests` with a `Retry-After` header.

## Core idea

### Why rate limit

- **Security**: slow down password guessing, credential stuffing, scraping and enumeration of ids.
- **Stability**: one noisy client or a retry storm must not starve everyone else (the "noisy neighbor" problem).
- **Cost control**: calls to paid downstream services (LLMs, SMS) cost money.
- **Fairness and business rules**: free plan gets 60 requests a minute, paid plan gets 600.

OWASP lists missing limits as API4:2023 *Unrestricted Resource Consumption* (see [[api-security]]).

### What to limit by

The **key** identifies who is being limited: API key, user id, IP address, or a combination (for example per user per endpoint). IP alone is weak: many users share one IP behind a company NAT, and attackers rotate IPs. Use IP for unauthenticated routes (login, sign-up) and user or API key for authenticated ones. Also vary the limit by cost: `POST /login` deserves a much tighter limit than `GET /health`.

### The algorithms

#### Fixed window counter

Divide time into windows (for example each minute). Keep a counter per key per window; reject when it exceeds the limit; the counter resets at the next window.

Simple and cheap (one integer). Weakness: **boundary bursts**. With a limit of 100 per minute, a client can send 100 at 12:00:59 and 100 more at 12:01:00: 200 requests in two seconds.

#### Sliding window log

Store a timestamp for every request in the last N seconds; count them. Exact, but memory grows with the limit (one entry per request).

#### Sliding window counter

An approximation: keep the current and previous window counts and weight the previous one by how much of it still overlaps the sliding window:

```text
estimate = current_count + previous_count * (1 - elapsed_fraction_of_current_window)
```

Two integers per key, close to exact, and no boundary burst. Widely used.

#### Token bucket

A bucket holds up to `capacity` **tokens** and refills at `rate` tokens per second. Each request removes one token (or more for expensive calls). If the bucket is empty the request is rejected. This allows **bursts** up to the capacity while enforcing the long-run average rate. It is the most popular choice (used by many API gateways and cloud providers) because it matches how clients behave: quiet, then a short burst.

#### Leaky bucket

Requests enter a queue (the bucket) that drains at a constant rate; if the queue is full, new requests are dropped. The output is perfectly **smooth**, which suits protecting a downstream that cannot take bursts, but bursts add latency (queueing) rather than passing through. A "leaky bucket as a meter" variant behaves like the token bucket.

| Algorithm | Memory per key | Allows bursts? | Accuracy | Typical use |
| --- | --- | --- | --- | --- |
| Fixed window | 1 counter | At edges (2x) | Low | Simple quotas, login attempts |
| Sliding window log | N timestamps | No | Exact | Small limits needing precision |
| Sliding window counter | 2 counters | Slightly | High | General API limits |
| Token bucket | 2 values (tokens, time) | Yes, up to capacity | High | Public APIs |
| Leaky bucket | Queue or 2 values | No, smoothed | High | Protecting a fragile downstream |

```mermaid
flowchart TD
  R["Request arrives"] --> REFILL["Refill tokens: elapsed x rate, cap at capacity"]
  REFILL --> CHK{"tokens >= cost?"}
  CHK -->|yes| TAKE["tokens -= cost"]
  TAKE --> OK["Allow request"]
  CHK -->|no| DENY["Reject with 429 and Retry-After"]
```

### Distributed rate limiting with Redis

With one server, a dictionary in memory works. With ten servers behind a load balancer, each would count only its own share, and the real limit becomes ten times larger. The fix is a **shared counter store**. **Redis** is the common choice: in-memory, fast (sub-millisecond), with key expiry.

The trap is **race conditions**. Reading a counter, deciding, then writing it back is three steps, and two servers can interleave. Solutions:

- **Atomic commands**: `INCR key` is atomic; set `EXPIRE` on first increment. Good for fixed windows.
- **Lua scripts** (`EVAL`): Redis runs a script atomically, with no other command interleaved, so a whole token-bucket update (read, refill, decrement, write) is safe. Redis also supports Functions (since 7.0) as a managed alternative.
- **Sorted sets** for sliding window logs: `ZADD` timestamp, `ZREMRANGEBYSCORE` to drop old entries, `ZCARD` to count (wrap in a transaction or script).

Operational choices: decide **fail open** (if Redis is down, allow traffic, keeping availability) or **fail closed** (block, keeping protection). Most public APIs fail open with an alert; login endpoints might fail closed. Use short Redis timeouts so the limiter never becomes your bottleneck. Another option is a **local plus global** hybrid: each server keeps a small local allowance and syncs with Redis periodically, trading accuracy for fewer round trips. Where possible rate limit at the edge (CDN, API gateway, NGINX `limit_req`) so bad traffic never reaches your application.

### Responding: 429 and Retry-After

When a request is limited, respond with **HTTP 429 Too Many Requests** (RFC 6585). Include **`Retry-After`**, either seconds (`Retry-After: 30`) or an HTTP date. Well-behaved clients wait that long. Many APIs also add informational headers showing the budget. An IETF draft (`draft-ietf-httpapi-ratelimit-headers`) standardizes `RateLimit` and `RateLimit-Policy`, but it is still a draft, and older `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` variants remain very common, so document whichever you use.

```text
HTTP/1.1 429 Too Many Requests
Retry-After: 12
Content-Type: application/problem+json

{"type":"about:blank","title":"Too Many Requests","status":429,"detail":"Limit of 100 requests per minute exceeded"}
```

Use `503 Service Unavailable` (also with `Retry-After`) when the whole service is overloaded, not one client. See [[rest-api-design]] for error formats.

### Throttling versus quotas

These are often confused:

- **Rate limiting / throttling** controls the **speed**: requests per second or minute, to protect the system right now. Excess requests are rejected or slowed (throttled).
- **Quota** controls the **total volume** over a long period: 10,000 calls per month or 1 GB per day, tied to billing and plans. When the quota is spent the client is blocked until the period resets or they upgrade.

A mature API has both: a short-term rate limit (smooth traffic) and a long-term quota (business limit). Some systems also use **concurrency limits** (at most 5 simultaneous requests), which protect against slow, expensive calls better than a pure rate.

## Explained simply

Picture a nightclub with a doorman. **Fixed window**: "only 100 people may enter each hour", and the count resets on the hour; so 100 people queue up at 8:59 and another 100 at 9:00. **Sliding window**: the doorman counts entrants in the last 60 minutes at any moment, which closes that loophole.

**Token bucket**: the doorman hands out wristbands at a steady pace into a basket that holds 20. Guests take one to enter. After a quiet hour the basket is full, so a group of 20 can enter at once; after that they get in at the refill pace. **Leaky bucket**: guests wait in a line that moves through the door at a fixed speed, and if the line is around the block, the doorman turns the rest away.

With several doors (servers) the doormen must share one clipboard (Redis); otherwise each lets in 100 per hour and the club gets overcrowded.

## Example

### Example 1: A token bucket in plain Python

```python
import time

class TokenBucket:
    def __init__(self, capacity: float, refill_per_sec: float):
        self.capacity = capacity
        self.rate = refill_per_sec
        self.tokens = capacity              # start full to allow an initial burst
        self.last = time.monotonic()        # monotonic: immune to wall clock changes

    def allow(self, cost: float = 1.0) -> bool:
        now = time.monotonic()
        # refill proportionally to elapsed time, never above capacity
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False

bucket = TokenBucket(capacity=5, refill_per_sec=1)   # burst of 5, then 1 per second
print([bucket.allow() for _ in range(7)])            # 7 instant requests
time.sleep(2)                                        # wait: about 2 tokens refill
print([bucket.allow() for _ in range(3)])
```

Expected output:

```text
[True, True, True, True, True, False, False]
[True, True, False]
```

### Example 2: Distributed token bucket in Redis with Lua, called from Python

Needs Redis 6+ running locally (`docker run -p 6379:6379 redis:7`) and `pip install redis`.

```python
import time, redis

r = redis.Redis(decode_responses=True)

# The script runs atomically inside Redis, so concurrent servers cannot interleave
LUA = """
local key, cap, rate, now, cost = KEYS[1], tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local d = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(d[1]) or cap
local ts = tonumber(d[2]) or now
tokens = math.min(cap, tokens + (now - ts) * rate)       -- refill
local allowed = 0
if tokens >= cost then tokens = tokens - cost; allowed = 1 end
redis.call('HSET', key, 'tokens', tokens, 'ts', now)
redis.call('EXPIRE', key, math.ceil(cap / rate) * 2)     -- idle keys clean themselves up
return {allowed, tostring(tokens)}
"""
check = r.register_script(LUA)

def allow(user: str, cap=5, rate=1.0, cost=1) -> bool:
    ok, left = check(keys=[f"rl:{user}"], args=[cap, rate, time.time(), cost])
    return bool(ok)

print([allow("ada") for _ in range(7)])   # shared state: any server gets the same answer
```

Expected output:

```text
[True, True, True, True, True, False, False]
```

### Example 3: FastAPI middleware returning 429 with Retry-After

Uses a fixed window counter in Redis (`INCR` plus `EXPIRE`). `pip install "fastapi[standard]" redis`, run `fastapi dev app.py`.

```python
# app.py
import time, redis
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

r = redis.Redis(decode_responses=True)
app = FastAPI()
LIMIT, WINDOW = 3, 60          # 3 requests per 60 seconds per client

@app.middleware("http")
async def rate_limit(request: Request, call_next):
    key = f"rl:{request.client.host}:{int(time.time() // WINDOW)}"
    count = r.incr(key)                     # atomic increment
    if count == 1:
        r.expire(key, WINDOW)               # first hit in the window sets the TTL
    if count > LIMIT:
        retry = max(1, r.ttl(key))          # seconds until the window resets
        return JSONResponse({"detail": "Too Many Requests"}, status_code=429,
                            headers={"Retry-After": str(retry)})
    resp = await call_next(request)
    resp.headers["X-RateLimit-Remaining"] = str(LIMIT - count)
    return resp

@app.get("/ping")
def ping():
    return {"pong": True}
```

```bash
for i in 1 2 3 4; do curl -s -o /dev/null -w "%{http_code} " localhost:8000/ping; done; echo
curl -si localhost:8000/ping | grep -i -E "^HTTP|retry-after"
```

Expected output:

```text
200 200 200 429
HTTP/1.1 429 Too Many Requests
retry-after: 41
```

## Pitfalls

- **Read-then-write counters without atomicity.** Concurrent requests slip through. Use `INCR`, Lua scripts or transactions.
- **Limiting only by IP.** Shared NATs punish innocent users and botnets evade it. Combine IP, user and API key, and tighter limits on anonymous routes.
- **Trusting `X-Forwarded-For` blindly.** Clients can forge it; only trust the header from your own proxy, otherwise attackers pick their own "IP".
- **Fixed-window boundary bursts.** Up to double the limit passes at the edge. Use sliding window counter or token bucket when that matters.
- **Counting with the wall clock across servers.** Clock skew breaks windows. Use Redis `TIME` (or a script) as the single clock.
- **No guidance for clients.** Without `Retry-After`, clients retry immediately and worsen the storm. Always send it, and teach clients exponential backoff (see [[resilience-patterns]]).
- **Letting the limiter become a single point of failure.** Set short timeouts, and decide deliberately between fail open and fail closed.

> **Note:** Rate limiting is not a substitute for authentication or for capping request size, page size and query cost. It is one layer in [[api-security]].

## Revision questions

<details>
<summary>Compare fixed window and token bucket rate limiting.</summary>

Fixed window counts requests per calendar window and resets at its end; it is cheap but allows up to twice the limit around a boundary. Token bucket refills tokens at a steady rate up to a capacity and spends one per request, enforcing the average rate while allowing controlled bursts, without boundary spikes.

</details>

<details>
<summary>Why does a per-server in-memory limiter fail in a horizontally scaled service?</summary>

Each instance only sees its share of traffic, so the effective limit becomes the limit times the number of instances, and a client can be balanced across all of them. A shared store like Redis gives one global count.

</details>

<details>
<summary>Why use a Lua script in Redis for a token bucket?</summary>

The bucket update needs read, compute and write. Redis executes a script atomically, so no other client's command can interleave, avoiding race conditions without locks.

</details>

<details>
<summary>What should a server return when a client exceeds the limit?</summary>

HTTP 429 Too Many Requests with a Retry-After header (seconds or date) and a clear error body. Optionally include RateLimit or X-RateLimit headers showing limit, remaining and reset.

</details>

<details>
<summary>What is the difference between throttling and a quota?</summary>

Throttling limits speed over a short period (requests per second) to protect the system. A quota limits total consumption over a long period (per month) and is tied to plans and billing. Many APIs apply both.

</details>

<details>
<summary>Your Redis rate limiter goes down. Fail open or fail closed?</summary>

It depends on the endpoint. For general APIs, fail open and alert so an outage in the limiter does not cause an outage in the product. For abuse-sensitive routes such as login or SMS sending, failing closed (or falling back to a strict local limit) may be safer.

</details>

## Related

- [[api-security]] for the wider list of API protections
- [[web-security-cors-csp]] for browser-side defenses
- [[resilience-patterns]] for client-side backoff, retries and backpressure
- [[caching]] for Redis basics
- [[rest-api-design]] for error responses and status codes
- [[http-fundamentals]] for headers such as `Retry-After`
