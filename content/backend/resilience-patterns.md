---
title: "Resilience patterns"
summary: "Keeping a service healthy when its dependencies are not: timeouts, retries with exponential backoff and jitter, circuit breakers, bulkheads, backpressure, graceful degradation and idempotency keys."
parent: system-design
order: 10
level: advanced
tags: [architecture, resilience, reliability, distributed-systems]
updated: 2026-12-08
sources:
  - https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
  - https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
  - https://martinfowler.com/bliki/CircuitBreaker.html
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead
  - https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
  - https://docs.stripe.com/api/idempotent_requests
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
---

## TL;DR

Anything your service calls over a network will eventually be slow or broken. **Resilience patterns** stop one failing dependency from taking everything down: **timeouts** bound waiting, **retries with exponential backoff and jitter** fix transient errors without causing stampedes, **circuit breakers** stop hammering a dead service, **bulkheads** isolate resources, **backpressure** slows producers, **graceful degradation** serves something useful, and **idempotency keys** make retries safe.

## Core idea

### Failure is normal

In a distributed system (many services talking over a network, see [[distributed-systems-cap]]) a call can fail by returning an error, or worse, by being **slow**. Slowness is more dangerous than errors: waiting threads, connections and memory pile up until the *caller* collapses. This is a **cascading failure**: service C slows down, B waits on C and runs out of threads, A waits on B and dies too.

The patterns below are layers of defense, usually combined.

```mermaid
flowchart LR
  A["Caller"] --> T["Timeout"]
  T --> R["Retry with backoff"]
  R --> CB["Circuit breaker"]
  CB --> BH["Bulkhead"]
  BH --> D["Dependency"]
  CB -.->|open| F["Fallback"]
```

### Timeouts

A **timeout** is the maximum time you will wait. Without one, a call can hang forever (many HTTP clients and database drivers default to no timeout or minutes). Rules of thumb:

- Set a timeout on **every** network call: connect timeout (short, around 1 to 3 seconds) and read/total timeout (based on the dependency's measured latency, for example a bit above its p99, the 99th percentile).
- Use a **deadline** for the whole request: if the user's request has 2 seconds in total, pass the remaining budget down to each downstream call instead of giving each its own fresh timeout. gRPC does this natively; with HTTP you can propagate a header.
- Timeouts should shrink as you go deeper in the call chain, so inner calls give up before outer ones, avoiding wasted work.

### Retries

A **retry** repeats a failed call, which fixes **transient** faults (a brief network blip, a restarted pod). But retries multiply load: if a struggling service gets 3 attempts from every caller, it receives 3x traffic exactly when it is weakest (a **retry storm**).

Safe retry rules:

1. Retry only errors that may succeed later: connection errors, timeouts, `502`, `503`, `504`, `429` (honoring `Retry-After`). Never retry `400`, `401`, `403`, `404` or `422`.
2. Retry only **idempotent** operations (see below) or ones protected by an idempotency key.
3. Use a small maximum (2 or 3 attempts) and a total deadline.
4. Use **exponential backoff**: wait longer each time (for example 100 ms, 200 ms, 400 ms, 800 ms), capped at a maximum.
5. Add **jitter**: randomness in the wait. Without jitter, thousands of clients that failed together retry together, in synchronized waves (the **thundering herd**). "Full jitter" picks a random delay between 0 and the exponential value: `sleep = random(0, min(cap, base * 2^attempt))`. AWS's analysis shows full jitter produces the least total work and contention.
6. Retry at **one layer** only. If the browser, gateway, service and client library each retry 3 times, one failure becomes 81 requests. Some systems add a **retry budget** (retries limited to about 10 percent of traffic).

### Circuit breakers

A **circuit breaker** (named after the electrical device) watches calls to a dependency and, when failures pass a threshold, **opens** and fails calls instantly without trying. This gives the dependency time to recover and spares your threads.

States:

- **Closed**: normal; calls pass and failures are counted.
- **Open**: calls fail immediately (or use a fallback) for a cool-down period.
- **Half-open**: after the cool-down, a few trial calls are let through. Success closes the circuit; failure reopens it.

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: "failures exceed threshold"
  Open --> HalfOpen: "cool-down elapsed"
  HalfOpen --> Closed: "trial calls succeed"
  HalfOpen --> Open: "trial call fails"
```

Typical settings: open when the failure rate passes 50 percent over the last 20 or more calls (or slow-call rate passes a limit), stay open for 10 to 30 seconds, allow 3 to 5 trial calls. Libraries: Resilience4j (Java), Polly (.NET), `pybreaker` or `circuitbreaker` (Python), `gobreaker` (Go), `opossum` (Node.js). Service meshes like Envoy/Istio offer it as outlier detection and connection limits.

### Bulkheads

A ship has watertight compartments, **bulkheads**, so a hull breach floods one compartment, not the entire ship. In software, a bulkhead **isolates resources** per dependency or per client class so one cannot exhaust them all:

- Separate thread pools, connection pools or semaphores per downstream service (so the slow "recommendations" call cannot use all threads needed for "checkout").
- Separate queues or worker pools for critical vs batch work.
- Per-tenant concurrency limits, deployment isolation (cells, separate clusters).

A simple form is a **concurrency limit**: allow at most N in-flight calls to dependency X; call N+1 fails fast.

### Backpressure and load shedding

**Backpressure** is a signal from an overloaded consumer to its producers: "slow down". Without it, queues grow without bound, latency explodes and memory runs out. Techniques:

- **Bounded queues**: when full, block the producer or reject new work, rather than growing forever.
- **Rejecting early**: respond `429` or `503` with `Retry-After` (see [[rate-limiting]]).
- **Pull-based consumption**: consumers fetch what they can handle (message brokers with prefetch limits, see [[message-queues]]).
- **Load shedding**: when saturated, deliberately drop low-priority or excess requests to protect the rest (rejecting 10 percent quickly beats failing 100 percent slowly).
- Reactive streams and TCP itself have built-in backpressure (window sizes).

### Graceful degradation

**Graceful degradation** means offering reduced functionality when something fails, instead of an error page. Examples: show cached or generic recommendations if the personalization service is down; display stale prices with a notice; disable "similar items" but keep checkout working; queue the email rather than failing the order. Plan this with a **fallback** for each non-critical dependency and classify dependencies as critical or optional. Combine with **feature flags** to switch features off during incidents.

### Idempotency and idempotency keys

An operation is **idempotent** if doing it many times has the same effect as once. `GET`, `PUT` and `DELETE` are idempotent by HTTP definition; `POST /payments` is not, since a retry could charge twice. The classic danger: you send a charge, the network drops the response, you retry; was the first charge made?

An **idempotency key** solves this: the client generates a unique id (a UUID) per logical operation and sends it in a header (`Idempotency-Key`, used by Stripe and others, and described in an IETF HTTP API draft). The server stores the key with the result; on a repeated key it returns the stored response instead of repeating the work. Implementation details: store key, a hash of the request, status and response with a unique constraint; keep for 24 hours or so; return an error if the same key arrives with a different body; handle two concurrent requests with the same key (one proceeds, the other waits or gets `409`). This builds on [[transactions-isolation]] since "record key and do work" must be atomic.

## Explained simply

You phone a pizza shop. **Timeout**: you do not hold the line for an hour; after 30 seconds of ringing you hang up. **Retry with backoff and jitter**: you call again, wait a bit longer next time, and each customer waits a different random time, so the shop is not flooded at exactly 6:01. **Circuit breaker**: after five failed calls you stop trying for ten minutes and cook pasta instead (fallback). Every ten minutes you try once to see whether they are back.

**Bulkhead**: a restaurant with a separate door and kitchen counter for delivery, so a rush of delivery orders does not block dine-in guests. **Backpressure**: the shop says "we are full, call back in 20 minutes" rather than taking orders it cannot cook. **Graceful degradation**: the shop is out of cheese, so the menu shows fewer pizzas but still sells. **Idempotency key**: your order number "A-1234"; if you call twice by mistake, they say "that order is already in" instead of making two pizzas.

## Example

### Example 1: Timeout, retry with exponential backoff and full jitter

```python
import random, time
import httpx                      # pip install httpx

RETRY_STATUS = {429, 502, 503, 504}

def get_with_retry(url, attempts=4, base=0.2, cap=5.0):
    # explicit timeouts: never use the "wait forever" default
    timeout = httpx.Timeout(connect=1.0, read=2.0, write=2.0, pool=1.0)
    for attempt in range(attempts):
        try:
            r = httpx.get(url, timeout=timeout)
            if r.status_code not in RETRY_STATUS:
                return r                                   # success or non-retryable error
        except (httpx.TimeoutException, httpx.TransportError) as e:
            print(f"attempt {attempt+1} failed: {type(e).__name__}")
        if attempt == attempts - 1:
            break
        delay = random.uniform(0, min(cap, base * 2 ** attempt))   # full jitter
        print(f"sleeping {delay:.2f}s")
        time.sleep(delay)
    raise RuntimeError("giving up after retries")

# get_with_retry("http://localhost:9999/flaky")   # pointing at a closed port
```

Expected output when the port is closed (delays are random):

```text
attempt 1 failed: ConnectError
sleeping 0.13s
attempt 2 failed: ConnectError
sleeping 0.27s
attempt 3 failed: ConnectError
sleeping 0.61s
attempt 4 failed: ConnectError
RuntimeError: giving up after retries
```

### Example 2: A minimal circuit breaker

```python
import time

class CircuitOpen(Exception): pass

class Breaker:
    def __init__(self, max_failures=3, reset_after=5.0):
        self.max_failures, self.reset_after = max_failures, reset_after
        self.failures, self.opened_at = 0, None

    def call(self, fn, *args):
        if self.opened_at is not None:
            if time.monotonic() - self.opened_at < self.reset_after:
                raise CircuitOpen("failing fast")        # OPEN: do not even try
            # cool-down elapsed: HALF-OPEN, allow one trial call below
        try:
            result = fn(*args)
        except Exception:
            self.failures += 1
            if self.failures >= self.max_failures or self.opened_at is not None:
                self.opened_at = time.monotonic()        # (re)open the circuit
            raise
        self.failures, self.opened_at = 0, None          # success: CLOSED again
        return result

def broken(): raise ConnectionError("db down")

b = Breaker()
for i in range(5):
    try: b.call(broken)
    except Exception as e: print(i, type(e).__name__, e)
time.sleep(5.1)
print("after cool-down:", end=" ")
try: b.call(broken)
except Exception as e: print(type(e).__name__)             # one trial call, then open again
```

Expected output:

```text
0 ConnectionError db down
1 ConnectionError db down
2 ConnectionError db down
3 CircuitOpen failing fast
4 CircuitOpen failing fast
after cool-down: ConnectionError
```

### Example 3: Idempotency key with FastAPI and SQLite

`pip install "fastapi[standard]"`, run `fastapi dev app.py`.

```python
# app.py
import sqlite3, json
from fastapi import FastAPI, Header, HTTPException

db = sqlite3.connect("idem.db", check_same_thread=False, isolation_level=None)
db.execute("CREATE TABLE IF NOT EXISTS idem (key TEXT PRIMARY KEY, response TEXT)")
app = FastAPI()
charges = []                                    # stands in for the real side effect

@app.post("/charges")
def create_charge(amount: int, idempotency_key: str = Header(...)):
    try:
        db.execute("INSERT INTO idem VALUES (?, NULL)", (idempotency_key,))  # claim the key atomically
    except sqlite3.IntegrityError:               # key seen before
        row = db.execute("SELECT response FROM idem WHERE key=?", (idempotency_key,)).fetchone()
        if row[0] is None:
            raise HTTPException(409, "request with this key is still in progress")
        return json.loads(row[0])                # replay stored result, no second charge
    charges.append(amount)                       # the real work happens once
    resp = {"id": len(charges), "amount": amount}
    db.execute("UPDATE idem SET response=? WHERE key=?", (json.dumps(resp), idempotency_key))
    return resp
```

```bash
for i in 1 2; do
  curl -s -X POST "localhost:8000/charges?amount=500" -H "Idempotency-Key: order-77"; echo
done
curl -s -X POST "localhost:8000/charges?amount=500" -H "Idempotency-Key: order-78"; echo
```

Expected output:

```text
{"id":1,"amount":500}
{"id":1,"amount":500}
{"id":2,"amount":500}
```

The second call replays the first result; only two charges exist.

## Pitfalls

- **No timeouts, or the library default.** Set connect and read timeouts explicitly on every client, database and queue call.
- **Retrying everything.** Retrying non-idempotent writes or 4xx errors creates duplicates or pointless load. Retry only transient errors, and use idempotency keys for writes.
- **Backoff without jitter.** Synchronized retries recreate the spike. Always add randomness.
- **Retries at every layer.** Multiplication turns 3 attempts into 27 or 81. Retry in one place, and make deeper layers fail fast.
- **Circuit breaker with no fallback or wrong scope.** A single breaker shared by all endpoints can open for healthy ones. Scope per dependency (or per endpoint) and define what callers do while open.
- **Unbounded queues and thread pools.** They hide overload until memory dies. Bound them and shed load.
- **Untested degradation paths.** Fallbacks rot. Test them with chaos experiments or fault injection (toxiproxy, game days).

> **Note:** Resilience is not free: each retry, breaker and fallback adds code paths and configuration. Measure with metrics and traces ([[observability]]) and tune from real latency data, not guesses.

## Revision questions

<details>
<summary>Why are slow dependencies often more dangerous than failing ones?</summary>

A fast failure releases resources immediately. A slow call holds threads, connections and memory while waiting, so the caller exhausts its capacity and fails too, and the failure cascades up the chain. Timeouts and circuit breakers convert slowness into quick errors.

</details>

<details>
<summary>What is jitter and why add it to exponential backoff?</summary>

Jitter randomizes retry delays. Without it, all clients that failed together retry on the same schedule and hit the recovering service in synchronized waves. With full jitter the delay is random between 0 and the exponential cap, spreading load.

</details>

<details>
<summary>Describe the three states of a circuit breaker.</summary>

Closed: calls pass and failures are counted. Open: after the failure threshold is exceeded, calls fail immediately for a cool-down. Half-open: a few trial calls test recovery; success closes the circuit, failure reopens it.

</details>

<details>
<summary>What does a bulkhead protect against, and how can you implement one?</summary>

It stops one slow or failing dependency or noisy tenant from consuming all shared resources. Implement it with separate thread or connection pools, semaphores or concurrency limits per dependency, and separate queues or deployments for critical and non-critical work.

</details>

<details>
<summary>How do idempotency keys make retrying a payment safe?</summary>

The client sends a unique key per logical operation. The server atomically records the key with the result; a repeated request with the same key returns the stored response instead of charging again. The key should be bound to the request contents and kept for a limited time.

</details>

<details>
<summary>What is the difference between backpressure and load shedding?</summary>

Backpressure signals producers to slow down (bounded queues, blocking, 429 with Retry-After, pull-based consumers). Load shedding is the server deliberately dropping excess or low-priority work when saturated so the rest of the traffic still succeeds.

</details>

## Related

- [[distributed-systems-cap]] for why partial failure is unavoidable
- [[rate-limiting]] for limits, 429 and Retry-After
- [[message-queues]] for buffering, dead letters and consumer backpressure
- [[observability]] for the metrics that drive timeouts and breaker thresholds
- [[transactions-isolation]] for making the idempotency record atomic
- [[ddd-cqrs-event-sourcing]] for the outbox pattern, another retry-safe design
- [[system-design]] for the wider scaling picture
