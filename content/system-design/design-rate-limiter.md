---
title: "Design a distributed rate limiter"
summary: "Designing a rate limiter for a fleet of servers: all five algorithms (token bucket, leaky bucket, fixed window, sliding log, sliding counter), Redis Lua atomics, placement, rules, multi-region trade-offs and failure modes."
parent: case-studies
order: 20
level: intermediate
tags: [system-design, case-study, rate-limiting, redis]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/interact/programmability/eval-intro/
  - https://datatracker.ietf.org/doc/html/rfc6585#section-4
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
  - https://stripe.com/blog/rate-limiters
  - https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
---

## TL;DR

A **rate limiter** caps how many requests a client may make in a time window, protecting services from abuse, bugs and overload. Pick an algorithm (token bucket is the usual default), keep counters in a shared fast store like Redis, make each check-and-update **atomic** with a Lua script, and run it at the API gateway or a sidecar. At multi-region scale you trade accuracy for latency by allowing small overshoot or splitting quotas per region. This page designs the whole system; for the single-service basics see [[backend/rate-limiting]].

## Explained simply

### The problem, before any jargon

An API is shared by many clients. Most behave, but some do not: a script with a bug that retries in a tight loop, a scraper downloading everything, an attacker guessing passwords on the login page. Any of them can send thousands of requests per second and slow the service down for everyone else, or run up a large bill. A **rate limiter** is the gatekeeper that says "this client may make at most N requests per time window" and turns away the excess with an HTTP **429 Too Many Requests** response.

On a single server this is easy: keep a counter in memory. The hard part, and the reason this is a system design question, is that real APIs run on dozens of servers behind a **load balancer** (a component that spreads requests across servers). If each server counts on its own, a client whose requests land on 10 servers gets 10 times the limit. So the counters must live in one shared, very fast store, usually **Redis** (an in-memory key-value database), and every server must check and update them without stepping on each other.

### The picture to keep in your head

Picture a nightclub with several doors and one shared clipboard.

- Each guest is a request, and the guest's identity (user ID, API key or IP address) decides whose quota they count against. That identity is the **key**.
- The bouncers at the doors are your app servers or **API gateway** (the front door service that all traffic passes through).
- The clipboard is the shared counter store, Redis.
- The house rule ("this guest may bring at most 10 people in, then 5 per second") is the **rule**, stored as configuration so it can change without redeploying code.
- The way the bouncer decides is the **algorithm**. The most common one is the **token bucket**: each guest has a bowl that holds at most **capacity** wristbands, and a staff member drops in new wristbands at a fixed **refill rate**. Every entry costs one wristband; an empty bowl means "wait". A full bowl lets a group burst in at once, after which entries slow to the refill pace.

The danger with several bouncers: two of them read "1 wristband left" at the same moment, both let someone in, and both write "0". Two people entered on one wristband. This is a **race condition**. The fix is to let only one bouncer hold the clipboard while reading, deciding and writing. In Redis that is done with a **Lua script**: a small program Redis runs as one **atomic** step, meaning no other command can run in the middle of it.

### Step by step: a token bucket with capacity 3, refill 1 per second

The bucket stores two numbers: `tokens` and `ts` (the time of the last update). On each request: add `(now - ts) * rate` tokens, cap at capacity, then spend one if at least one is available.

| Time (s) | Tokens before | Refill added | Tokens after refill | Decision | Tokens left |
| --- | --- | --- | --- | --- | --- |
| 0.0 | 3 (new bucket) | 0 | 3 | allow | 2 |
| 0.0 | 2 | 0 | 2 | allow | 1 |
| 0.0 | 1 | 0 | 1 | allow | 0 |
| 0.0 | 0 | 0 | 0 | reject (429) | 0 |
| 1.5 | 0 | 1.5 | 1.5 | allow | 0.5 |
| 2.0 | 0.5 | 0.5 | 1.0 | allow | 0.0 |
| 2.2 | 0.0 | 0.2 | 0.2 | reject (429) | 0.2 |

The first three requests burst through, the fourth is refused, and from then on the client gets roughly one request per second. Notice that nothing runs in the background to add tokens: the refill is calculated lazily from elapsed time whenever a request arrives, which is why only two numbers per key are needed. The topic's Lua script does exactly these steps, using Redis's own clock (`TIME`) so servers with slightly different clocks agree.

### The other algorithms in one sentence each

- **Leaky bucket**: requests join a queue that drains at a fixed rate, so output is perfectly smooth but bursts wait in line (or are dropped when the queue is full).
- **Fixed window**: count requests per calendar minute and reset at the boundary. Cheap, but 100 requests at 12:00:59 plus 100 at 12:01:00 means 200 in two seconds under a "100 per minute" rule.
- **Sliding window log**: store a timestamp for every request and count those in the last 60 seconds. Exact but memory grows with the limit.
- **Sliding window counter**: estimate the last 60 seconds from two fixed-window counts. With 84 requests last minute, 36 so far this minute, and 25% of the way into this minute: 36 + 84 x 0.75 = 99, so one more request fits under a limit of 100.

### Where the limiter sits and what happens when it breaks

Limits are usually layered: rough per-IP limits at the CDN edge, per-user or per-API-key limits at the gateway (so rejected requests never reach your services), and limits on expensive operations inside the service. When Redis is unreachable you must choose: **fail open** (let traffic through, so the limiter cannot cause an outage) for normal endpoints, or **fail closed** (block) for sensitive ones like login, where letting attackers through is worse. Every counter key gets an expiry time so idle users do not fill memory.

Across several geographic **regions**, one global Redis is too slow (a round trip across an ocean adds tens of milliseconds to every request). Systems instead give each region its own share of the quota or sync counts every few seconds, and accept that a client can slightly overshoot the global limit.

### How you will use this

- In an interview: state requirements, pick token bucket as the default and say why, then cover shared state in Redis, atomic Lua, placement, fail-open versus fail-closed, and multi-region trade-offs.
- When you build an API: return 429 with a `Retry-After` header so clients know how long to wait.
- When you call an API and get 429: back off exponentially with random jitter instead of retrying immediately.
- When reviewing limiter code: look for a separate `GET` then `SET`, which is the classic race; it should be one atomic operation.

## Core idea

### Requirements

**Functional**
- Limit requests per **identity** (user ID, API key, IP, tenant) and per **resource** (endpoint, such as `POST /login` stricter than `GET /feed`).
- Rules configurable without redeploys (for example "free tier: 100 req/min, pro: 1,000 req/min").
- Return `429 Too Many Requests` with `Retry-After` and informative headers.

**Non-functional**
- Adds under 1 to 2 ms to a request; handles the entire traffic of the platform.
- **Highly available**: if the limiter fails, the default should usually be **fail open** (allow traffic) so it does not become an outage, except for security-critical limits (login, OTP).
- Accurate enough: small overshoot is acceptable, systematic undercounting is not.
- Works across many servers and regions.

### Estimates (illustrative)

100 million daily users, peak 1 million requests/s across the API fleet. Each check is one Redis round trip (about 0.3 to 1 ms in-region). One Redis primary handles roughly 100,000 simple ops/s; Lua scripts cost somewhat more, so plan 20 to 50 shards of Redis for 1M checks/s (a Redis Cluster, see [[redis/redis-cluster]]). Memory per counter key is around 100 bytes; 100 million active keys is about 10 GB, before replication.

### Where to place it

| Placement | How | Pros | Cons |
| --- | --- | --- | --- |
| **Client-side** | Client throttles itself | Cheap | Cannot be trusted; only a courtesy |
| **In-process (per server)** | Each app instance counts locally | No network hop | Limits are per instance, so effective limit is N x limit and uneven with load balancing |
| **API gateway / edge** | Gateway (Envoy, Kong, NGINX, cloud API gateway) calls limiter | One place, protects everything, rejects early | Gateway becomes critical; coarse knowledge of business context |
| **Sidecar / middleware service** | Separate rate-limit service (Envoy global rate limit service) | Language agnostic, central rules | Extra hop |
| **Inside the service** | Library calling Redis | Business-aware limits (per tenant plan) | Duplicated per service |

A common layout: coarse IP-based limiting at the CDN/WAF edge (see [[cdn-and-edge]]), per-identity limits at the gateway ([[api-gateway-service-discovery]]), and expensive-operation limits (exports, AI calls) inside the service.

```mermaid
flowchart LR
  C["Client"] --> E["CDN / WAF: IP limits"]
  E --> G["API gateway"]
  G --> L["Limiter library or service"]
  L --> R[("Redis cluster: counters")]
  L --> CFG[("Rules store")]
  G -->|"allowed"| S["Backend services"]
  G -->|"denied"| X["429 + Retry-After"]
```

### The five algorithms

Every interviewer expects you to compare these.

#### 1. Token bucket
A bucket holds up to **capacity** tokens and is refilled at **rate** tokens per second. Each request removes one token; with an empty bucket the request is rejected. It allows **bursts** up to capacity, then sustains the refill rate. Needs two values per key: `tokens` and `last_refill_ts`. Used by Stripe and AWS API Gateway. Best default.

#### 2. Leaky bucket
Requests enter a FIFO queue (the bucket) and are processed at a fixed outflow rate; if the queue is full, new requests are dropped. It **smooths** traffic into a constant rate (good for protecting a fragile downstream) but adds queueing delay and does not allow bursts through. Often used for traffic shaping in networking (NGINX `limit_req` is leaky-bucket-like).

#### 3. Fixed window counter
Count requests in fixed calendar windows (for example each minute); reject when the count exceeds the limit; reset at the boundary. One `INCR` plus `EXPIRE`. Simple and cheap, but has the **boundary burst** problem: 100 requests at 12:00:59 and 100 more at 12:01:00 are both allowed, so 200 requests land in 2 seconds under a "100 per minute" rule.

#### 4. Sliding window log
Store a timestamp per request in a sorted set; on each request remove entries older than the window, count the rest. Exactly accurate, but memory is O(requests in window) per key, which is costly for high limits.

#### 5. Sliding window counter
Approximate the sliding window using two fixed-window counters: `count = current_window_count + previous_window_count * (fraction of previous window still overlapping)`. For example at 25% into the current minute with previous=84 and current=36: 36 + 84 x 0.75 = 99. Memory is O(1), accuracy is good (Cloudflare reported about 0.003% of requests wrongly allowed or limited in their analysis), assuming traffic is roughly uniform within the previous window.

| Algorithm | Memory per key | Bursts | Accuracy | Smoothing | Best for |
| --- | --- | --- | --- | --- | --- |
| Token bucket | O(1), 2 numbers | Yes, up to capacity | Exact for its definition | No | General API limits |
| Leaky bucket | O(queue size) | No (queued) | Exact | Yes, constant output | Protecting a downstream with fixed capacity |
| Fixed window | O(1), 1 counter | Up to 2x at boundary | Poor at boundaries | No | Quotas (per day or month), cheap protection |
| Sliding log | O(limit) | Prevented | Exact | No | Low limits needing precision (login attempts) |
| Sliding counter | O(1), 2 counters | Small | Approximate, good | Partial | High-volume per-user limits |

Related and adjacent: **concurrency limiting** (cap in-flight requests, not rate) and **adaptive/load shedding** (reject based on server load, see [[backend/resilience-patterns]]). They solve different problems from rate limiting.

### Atomicity: why Lua

Naive code does `GET` then `SET`: two concurrent requests both read "99 used", both allow, and the limit is exceeded. A distributed **race condition**. Options: Redis `INCR` (atomic for a counter), `MULTI/EXEC` (but you cannot branch on values inside), or a **Lua script** executed atomically by Redis (scripts run single-threaded, no other command interleaves). A Lua script lets you read state, compute refill, decide and write in one atomic step. In Redis 7 you can also register scripts as **functions** (`FUNCTION LOAD`). Use `EVALSHA` to avoid resending the script. With Redis Cluster, all keys touched by one script must hash to the same slot, so use a key like `rl:{user42}:tb`.

### Rules and configuration

Rules are data, not code:

```yaml
- domain: api
  descriptors:
    - key: plan
      value: free
      rate_limit: { unit: minute, requests_per_unit: 100 }
    - key: route
      value: "POST /login"
      rate_limit: { unit: minute, requests_per_unit: 5 }
```

Store them in a config service, load into limiter memory, and push updates via watch or periodic poll (Envoy's global rate limit service uses a similar descriptor model). Hierarchical rules: apply the strictest matching rule, or all matching rules (user and IP and endpoint).

### Responses and client behaviour

Return **HTTP 429 Too Many Requests** (RFC 6585) with `Retry-After: <seconds>`. An IETF draft defines standard `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` headers (still a draft as of late 2026; many APIs use `X-RateLimit-*` variants). Clients should use **exponential backoff with jitter**. Log rejected requests for abuse analysis.

### Multi-region and consistency

A single global Redis is too slow across oceans. Options:

| Approach | How | Trade-off |
| --- | --- | --- |
| **Regional limits** | Each region enforces its own quota (global limit divided by region share) | Fast and simple; users spreading across regions can exceed the global total |
| **Async replication of counters** | Regions share counts periodically (every 1 to 5 s), local decisions use the last known global sum | Bounded overshoot, low latency |
| **Central quota with local token leases** | A global service hands each region a batch of tokens ("lease 1,000 tokens"); regions spend locally and refill | Accurate and efficient; needs lease recovery logic |
| **Sticky routing by key** | Route each user's traffic to a home region for limiting | Exact but adds latency for roaming users |

Most products choose regional limits plus loose global reconciliation. State the acceptable error (for example "up to 10% overshoot") explicitly.

### Failure modes

- **Redis down:** fail open for general limits (log it, alert), fail closed for login/OTP. Keep a small in-process fallback limiter so a Redis outage does not allow unlimited traffic.
- **Hot keys:** one abusive IP or one huge tenant concentrates load on one shard. Apply cheap local limits first (a per-server pre-check) and shed before hitting Redis.
- **Clock skew:** use Redis `TIME` inside the script, not client clocks.
- **Memory growth:** every key needs a TTL (for example 2x the window) so idle users are evicted.

## Example

### Token bucket as an atomic Redis Lua script

```lua
-- KEYS[1] = bucket key, e.g. rl:{user42}:tb
-- ARGV[1] = capacity, ARGV[2] = refill rate (tokens/sec), ARGV[3] = tokens requested
local t = redis.call('TIME')
local now = tonumber(t[1]) + tonumber(t[2]) / 1000000

local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local requested = tonumber(ARGV[3])

local state = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(state[1])
local ts = tonumber(state[2])
if tokens == nil then tokens = capacity; ts = now end

-- refill based on elapsed time, never above capacity
tokens = math.min(capacity, tokens + (now - ts) * rate)

local allowed = 0
if tokens >= requested then
  tokens = tokens - requested
  allowed = 1
end

redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
-- expire when the bucket would be full again, so idle keys disappear
redis.call('EXPIRE', KEYS[1], math.ceil(capacity / rate) * 2)
return { allowed, math.floor(tokens) }
```

```python
import os, redis
r = redis.Redis.from_url(os.environ["REDIS_URL"])
script = r.register_script(open("token_bucket.lua").read())

def allow(user_id: str, capacity=10, rate=5):
    allowed, remaining = script(keys=[f"rl:{{{user_id}}}:tb"], args=[capacity, rate, 1])
    return bool(allowed), remaining

for i in range(12):
    print(i, allow("user42"))
# First 10 calls: (True, 9) ... (True, 0); calls 11 and 12 return (False, 0)
# until tokens refill at 5 per second.
```

### Sliding window counter, worked numbers

Limit: 100 requests per minute. Previous minute count = 84. Current minute count so far = 36. We are 15 seconds (25%) into the current minute.

```
weighted = current + previous * (1 - 0.25) = 36 + 84 * 0.75 = 99
99 < 100  -> the next request is allowed (then weighted becomes 100)
```

### Sliding window log with a sorted set

```bash
# limit 5 per 60 s for user42; now_ms and cutoff computed by the caller
redis-cli ZREMRANGEBYSCORE rl:user42 0 $CUTOFF_MS   # drop old entries
redis-cli ZCARD rl:user42                           # (integer) 4  -> allowed, so:
redis-cli ZADD rl:user42 $NOW_MS $REQUEST_ID
redis-cli EXPIRE rl:user42 60
```

Wrap these in a Lua script for atomicity in production.

## Pitfalls

- **Non-atomic read-modify-write** across servers. Use Lua, `INCR`, or a function; never `GET` then `SET`.
- **Fixed windows for strict limits.** The boundary burst can double the intended rate; use sliding window or token bucket.
- **Limiting by IP only.** Corporate NAT puts thousands of users behind one IP, while botnets use many. Combine IP, user, API key and device signals.
- **Trusting `X-Forwarded-For` blindly.** Clients can forge it; take the address from the last trusted proxy.
- **Failing closed everywhere.** A Redis blip then takes down the whole API. Decide fail-open vs fail-closed per rule.
- **No TTL on keys**, leading to unbounded memory.
- **Silent rejection.** Without `Retry-After` and documented limits, clients retry immediately and amplify load; document limits and require backoff with jitter.
- **Counting rejected requests against the budget** (or not): choose deliberately. For abuse protection count them, for fairness do not.

> **Note:** A rate limiter protects against too many requests per client; it does not protect against one slow expensive request. Pair it with timeouts, concurrency limits and load shedding.

## Revision questions

<details>
<summary>Compare token bucket and leaky bucket. Which would you pick for a public API?</summary>

Token bucket lets clients burst up to the bucket capacity and then sustains the refill rate; leaky bucket enforces a constant outflow rate by queueing, which smooths traffic but adds delay. For a public API, token bucket is the usual choice because short bursts are normal and tolerated; leaky bucket suits protecting a downstream with a hard fixed throughput.

</details>

<details>
<summary>What is wrong with fixed window counters and how does a sliding window counter fix it?</summary>

A fixed window allows up to double the limit around a window boundary (the end of one window plus the start of the next). A sliding window counter weights the previous window's count by how much of it still overlaps the sliding window, giving an approximation with only two counters per key.

</details>

<details>
<summary>How do you make the check-and-decrement atomic across many app servers?</summary>

Keep state in Redis and run the logic in a Lua script (or a Redis function), which executes atomically on the single-threaded server, or use atomic commands like INCR. In a cluster, make sure all keys for one script share a hash slot with hash tags.

</details>

<details>
<summary>Where would you place the rate limiter and why?</summary>

Layered: coarse IP limits at the CDN or WAF edge, per-identity limits at the API gateway so rejected requests never reach services, and business-specific limits (per tenant plan, expensive operations) in the service. Rejecting early saves the most capacity.

</details>

<details>
<summary>Redis goes down. What should happen?</summary>

Usually fail open for general traffic so the limiter is not a single point of failure, falling back to a coarse in-process limiter and alerting; fail closed for security-sensitive endpoints like login and OTP. Deploy Redis with replicas and automatic failover to make this rare.

</details>

<details>
<summary>How do you rate limit across multiple regions?</summary>

Avoid a single global counter on the request path. Use regional quotas, asynchronous sharing of counts, or token leases from a central allocator, and accept a bounded overshoot. Sticky routing by key gives exactness at the cost of latency.

</details>

## Related

- [[backend/rate-limiting]] for the introductory overview and single-node examples
- [[redis/redis-transactions-lua]] for the scripting model used here
- [[api-gateway-service-discovery]] for where the limiter is deployed
- [[backend/resilience-patterns]] for load shedding and circuit breakers
- [[idempotency-exactly-once]] for safe client retries after 429
- [[consistency-models]] for the multi-region accuracy trade-off
- [[case-studies]] for the framework used on this page
