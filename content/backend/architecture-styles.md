---
title: "Monoliths, microservices and serverless"
summary: "The main ways to structure a backend: monoliths, modular monoliths, microservices and serverless functions. What each costs, how to draw service boundaries, and how to migrate gradually with the strangler fig pattern."
parent: null
order: 80
level: advanced
tags: [architecture]
updated: 2026-12-09
sources:
  - https://martinfowler.com/articles/microservices.html
  - https://martinfowler.com/bliki/MonolithFirst.html
  - https://martinfowler.com/bliki/StranglerFigApplication.html
  - https://microservices.io/patterns/microservices.html
  - https://docs.aws.amazon.com/lambda/latest/dg/welcome.html
  - https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html
  - https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/
---

## TL;DR

A **monolith** is one deployable application; **microservices** split the system into small services that are deployed and owned independently and talk over the network; **serverless** functions run your code on demand with no servers to manage. None is "best": microservices buy team independence and independent scaling at the price of distributed-systems complexity, and serverless buys zero ops and scale-to-zero at the price of cold starts, limits and vendor coupling. Most teams should start with a well-structured **modular monolith** and split out services only when a clear pressure (team size, scaling, fault isolation) justifies it.

## Explained simply

### The problem, before any jargon

A small shop app starts as one program: users, catalog, orders and payments all in one codebase, built and released together. That is easy at first. Then the company grows to eight teams. Every release needs everyone to be ready at once. One memory leak in the recommendations code takes down checkout. Black Friday traffic hits search, but you can only scale the whole app.

So people split the app into pieces. But splitting has its own price: pieces that used to call each other instantly now talk over a network that is slow and sometimes fails, and an order that touches three pieces can no longer be saved in one database transaction.

An **architecture style** is the choice of how to cut a system into **deployable units** (things you build and release as one), how they talk, and who owns which data. No style is best; each one trades one set of problems for another.

### The picture to keep in your head

Think of food businesses.

- A **monolith** is one restaurant with one kitchen. Everyone shares the room, coordination is shouting across the counter (a function call), and one menu change is one afternoon's work. But if the kitchen floods, nothing gets cooked, and with 200 cooks the room is crowded.
- A **modular monolith** is the same single restaurant, but with separate stations and strict rules: the pastry station has its own shelves, and others ask the pastry chef rather than taking from those shelves. In code, each **module** exposes a small public interface and hides its internals and tables.
- **Microservices** are a food court: separate stalls (**services**), each with its own staff, fridge (**database per service**) and opening hours. Each stall can change its menu without asking the others (**independently deployable**). But a combo meal needs three stalls to coordinate, someone runs the shared entrance (the **API gateway**, a single entry point that routes requests), and when an order goes wrong you must ask around to find which stall failed.
- **Serverless** is on-demand catering. You pay only when you order, and the caterer handles kitchens and staff for 5 or 5,000 guests. But the first order of the day waits while they set up (a **cold start**), you must follow their rules (for example, an AWS Lambda function can run at most 15 minutes per call), and switching caterers is work (**lock-in**).

Two words judge any split. **Coupling** is how much one part must change when another changes (you want low). **Cohesion** is how closely the things inside one part belong together (you want high). A **bounded context** is an area where a word like "customer" has one clear meaning; good stalls follow those areas.

### Step by step: placing one order in each style

Customer `c42` buys something for 2,599 cents. The order needs a payment charge and a saved order.

**In a modular monolith:**

1. `orders.place_order("c42", 2599)` is called.
2. It calls `billing.charge("c42", 2599)`, the billing module's only public function. This is an ordinary in-process call: nanoseconds, and it cannot get lost on a network.
3. Billing returns a charge id, `ch_c42_2599`.
4. Orders saves the order. If the save fails, one database transaction can roll everything back.
5. Result: `{'customer': 'c42', 'cents': 2599, 'charge': 'ch_c42_2599'}`.

**After Billing becomes a separate service:**

1. Orders sends an HTTP request to the billing service. It now needs a **timeout**, because the service might never answer.
2. Attempt 1 times out. Orders **retries** with a short wait. Attempt 2 succeeds.
3. On a bad day, three attempts in a row fail. A **circuit breaker** (a counter that stops calls to a failing service for a while) trips.
4. The next order fails immediately with "circuit open" instead of waiting on a service that is clearly down. That protects the caller from piling up stuck requests.
5. If payment succeeds but saving the order then fails, there is no shared transaction to roll back. You need a **saga**: a sequence of local steps where each failure triggers a **compensating action**, here a refund.

**As a serverless function:**

1. An HTTP request triggers a function. If no warm instance exists, the platform first creates one and runs your setup code (the cold start, usually between about a hundred milliseconds and a few seconds).
2. The function parses the body, writes the order to a managed database and returns status 201.
3. With no traffic, nothing runs and (nearly) nothing is billed. Under a burst, the platform starts many instances in parallel.

Same feature, three very different sets of worries.

### What microservices really buy and cost

The main reason companies adopt microservices is **team autonomy**: small teams own a service end to end and release on their own schedule. This follows **Conway's law**: systems end up mirroring how the organization communicates. The other gains are scaling one busy service on its own and isolating faults.

The costs are the network (timeouts, retries, circuit breakers), no cross-service transactions (sagas, data that is only **eventually consistent**), tracing one request across many services, and a lot more deployment machinery. The worst outcome is a **distributed monolith**: services that share a database or must be released together. You pay every cost and get none of the benefits.

### Drawing boundaries and moving gradually

Cut along business capabilities ("orders", "invoicing"), not technical layers ("database service"). Things that change together belong together, and a service should mostly work with its own data. Start coarse; merging two services later is harder than splitting one.

To migrate an old monolith, avoid a big rewrite. The **strangler fig pattern** puts a proxy in front of it, builds one new service (say search), routes `/search` to it, and repeats until the monolith can be retired. Each step can be reversed.

### How you will use this

- Starting a new product with one or a few teams: build a modular monolith with enforced module boundaries.
- Several teams blocking each other's releases, or one part needing very different scaling: extract that part as a service.
- Spiky, event-driven or low-traffic work (file uploads, scheduled jobs, webhooks): serverless functions fit well.
- Services that must always be deployed together, or share tables: you have a distributed monolith, so redraw the boundaries.
- Every remote call in your code should have a timeout, and retries only where the operation is safe to repeat.

## Core idea

### What "architecture style" means

An **architecture style** is the overall shape of a system: how code is grouped into **deployable units** (things you build and release as one), how those units communicate, and how data is owned. It largely decides how fast teams can ship, how the system fails and how much it costs to run.

Three terms recur throughout:

- **Coupling**: how much one part must change when another changes. Low coupling is good.
- **Cohesion**: how closely the things inside one part belong together. High cohesion is good.
- **Bounded context**: a term from **Domain-Driven Design (DDD)**. It is a boundary inside which a word has one clear meaning and one model. "Customer" in Billing (payment methods, invoices) and in Support (tickets, satisfaction) are different models; each context owns its own.

### The monolith

A **monolith** packages all features (users, catalog, orders, payments) into one codebase, one build and usually one database. Calls between features are ordinary function calls.

Strengths: simple to develop, test, debug and deploy; transactions across features are just database transactions; no network failures between modules; one thing to monitor. Many very large products run on monoliths (Shopify's core, for example, is a famously large Ruby on Rails modular monolith).

Weaknesses appear with growth: a "**big ball of mud**" where everything depends on everything, slow builds, every team waiting for the same release train, one memory leak taking down every feature, and the whole app scaling as one unit.

### The modular monolith

A **modular monolith** is one deployable unit with strict internal boundaries: each module (Orders, Billing, Catalog) exposes a small public interface, hides its internals, and ideally owns its own tables or schema. Other modules call that interface, never its tables directly. Boundaries can be enforced with language visibility rules, package structure, or tools that fail the build on forbidden imports.

This gives most of the organizational benefit of microservices (clear ownership, low coupling) without the network. It is also the best preparation for splitting later: a clean module is easy to extract into a service.

### Microservices

**Microservices** split the system into small services, each:

- built around a business capability (a bounded context),
- **independently deployable** (you can release Orders without releasing Billing),
- owning its own data (**database per service**: no other service reads its tables),
- talking to others over the network via APIs (REST, gRPC) or asynchronous events (see [[message-queues]]).

```mermaid
flowchart TB
  C[Clients] --> GW[API gateway]
  GW --> U[Users service]
  GW --> O[Orders service]
  GW --> P[Payments service]
  O -->|"gRPC: reserve stock"| I[Inventory service]
  O -->|"event: OrderPlaced"| B[(Message broker)]
  B --> N[Notifications service]
  B --> P
  U --> UD[(Users DB)]
  O --> OD[(Orders DB)]
  P --> PD[(Payments DB)]
  I --> ID[(Inventory DB)]
```

An **API gateway** is a single entry point that routes requests to services and handles cross-cutting concerns like authentication and rate limiting.

What you gain:

- **Team autonomy**: small teams own services end to end and release on their own schedule. This is the main reason companies adopt microservices; it is as much an organizational choice as a technical one (**Conway's law**: systems tend to mirror the communication structure of the organizations that build them).
- **Independent scaling**: scale the busy search service to 50 instances and leave the admin service at 2.
- **Fault isolation**: if recommendations crash, checkout can keep working, provided you designed for it.
- **Technology freedom** per service (use carefully; ten languages means ten toolchains).

What you pay (the "**microservice premium**"):

- **Network calls fail and are slow.** Every call needs timeouts, retries, and **circuit breakers** (stop calling a failing service for a while so it can recover).
- **No cross-service transactions.** Placing an order that touches Orders, Payments and Inventory requires a **saga**: a sequence of local transactions with **compensating actions** (refund, release stock) if a later step fails. Data across services is **eventually consistent**.
- **Distributed debugging.** One user request crosses many services, so you need correlation ids and distributed tracing (see [[observability]]).
- **Operational load**: CI/CD per service, containers, orchestration (Kubernetes), service discovery, versioned APIs, contract tests (see [[testing-backend]]).
- **The distributed monolith trap**: services that share a database, or must be deployed together because they call each other synchronously in long chains. You get all the costs and none of the benefits.

### Serverless

**Serverless** means the cloud provider runs and scales the servers; you are billed for actual usage. It covers two things:

- **Functions as a Service (FaaS)**: you upload a function; the platform runs it in response to events (HTTP request, queue message, file upload, schedule). Examples: AWS Lambda, Google Cloud Run functions, Azure Functions, Cloudflare Workers.
- **Serverless backends**: managed databases, queues and storage you never patch or size (DynamoDB, SQS, S3, Firestore).

Key behaviours, using AWS Lambda as the reference:

- **Scale to zero**: no traffic, (nearly) no compute bill. Bursts scale out automatically by running many instances in parallel.
- **Cold start**: the first request to a new instance waits while the platform creates the execution environment and runs your initialization code. It is usually in the range of a hundred milliseconds to a few seconds depending on runtime, package size and settings. Warm instances are reused for later requests. Features such as Lambda SnapStart and provisioned concurrency reduce cold starts.
- **Limits**: Lambda functions can run for at most 15 minutes per invocation, and memory, payload size and concurrency are capped. Long-running or stateful work fits poorly.
- **Statelessness**: do not rely on local memory or disk between invocations; store state in a database or cache.
- **Pricing**: per request and per unit of compute time (GB-seconds). Cheap for spiky or low traffic; at high, steady load, containers or VMs are often cheaper.

Container platforms like Google Cloud Run, AWS Fargate and Azure Container Apps sit in between: you ship a container, the platform scales it, sometimes to zero.

### Comparison

| | Monolith (modular) | Microservices | Serverless functions |
| --- | --- | --- | --- |
| Deployable units | 1 | Many (one per service) | Many (one per function or group) |
| Team fit | 1 to a few teams | Many teams, each owning services | Small teams, event-driven workloads |
| Data consistency | Easy: local transactions | Hard: sagas, eventual consistency | Hard for multi-step flows |
| Latency between parts | Function call (nanoseconds) | Network (milliseconds) | Network plus possible cold start |
| Scaling | Whole app together | Per service | Automatic per function, to zero |
| Ops effort | Low | High | Low infra, high config sprawl |
| Debugging | Single stack trace | Distributed tracing needed | Tracing plus platform logs |
| Main risk | Big ball of mud | Distributed monolith | Vendor lock-in, limits, runaway cost |

### Drawing boundaries

Good boundaries follow **business capabilities**, not technical layers. "Orders service" is good; "database service" or "validation service" usually is not, because every feature change would touch it. Heuristics:

- Things that change together belong together.
- A service should be able to do most of its work with its own data; if it needs to call five services synchronously for every request, the boundary is wrong.
- Start coarse. Splitting a service later is easier than merging two that share data.

### Migrating: the strangler fig

Rewriting a monolith from scratch is risky. The **strangler fig pattern** (named after a vine that slowly grows around a tree) migrates gradually: put a routing layer (proxy or gateway) in front of the monolith, build one new service for one capability, route that capability's traffic to it, and repeat. The monolith shrinks until it can be retired, and every step is reversible.

```mermaid
flowchart LR
  U[Users] --> R["Proxy / gateway"]
  R -->|"/search (new)"| S[Search service]
  R -->|"/invoices (new)"| I[Invoicing service]
  R -->|"everything else"| M[Legacy monolith]
```

## Example

### 1. A modular monolith with enforced boundaries (Python)

```text
shop/
  orders/
    __init__.py      # public API: only place_order is exported
    _repository.py   # private: leading underscore = internal
  billing/
    __init__.py      # public API: charge
    _gateway.py
  app.py
```

```python
# shop/billing/__init__.py
from ._gateway import _charge_card

__all__ = ["charge"]

def charge(customer_id: str, cents: int) -> str:
    """The only function other modules may call."""
    return _charge_card(customer_id, cents)
```

```python
# shop/billing/_gateway.py
def _charge_card(customer_id: str, cents: int) -> str:
    return f"ch_{customer_id}_{cents}"   # pretend payment provider call
```

```python
# shop/orders/_repository.py
_ORDERS: list[dict] = []                 # stands in for tables owned by the orders module

def _save(order: dict) -> None:
    _ORDERS.append(order)
```

```python
# shop/orders/__init__.py
from shop import billing                 # depend on billing's public API only
from ._repository import _save

__all__ = ["place_order"]

def place_order(customer_id: str, cents: int) -> dict:
    charge_id = billing.charge(customer_id, cents)   # in-process call: fast, no network failure
    order = {"customer": customer_id, "cents": cents, "charge": charge_id}
    _save(order)
    return order
```

```python
# shop/app.py
from shop import orders
print(orders.place_order("c42", 2599))
```

```bash
python -m shop.app
```

```text
{'customer': 'c42', 'cents': 2599, 'charge': 'ch_c42_2599'}
```

Python only marks `_` names as private by convention. In a real project you enforce the rule in CI, for example with `import-linter` contracts ("`shop.orders` may not import `shop.billing._gateway`"); in Java or C# use package or assembly visibility; in Go use `internal/` directories.

### 2. The same call across a network: timeouts, retries and a circuit breaker

When Billing becomes its own service, `billing.charge` becomes an HTTP call that can be slow or fail. This self-contained script simulates a flaky remote service.

```python
# remote_call.py
import random, time

random.seed(1)

def remote_charge(customer_id: str, cents: int) -> str:
    """Simulated HTTP call to the billing service."""
    if random.random() < 0.5:
        raise TimeoutError("billing timed out after 2s")
    return f"ch_{customer_id}_{cents}"

class CircuitBreaker:
    def __init__(self, max_failures=3, reset_after=5.0):
        self.max_failures, self.reset_after = max_failures, reset_after
        self.failures, self.opened_at = 0, None

    def call(self, fn, *args):
        if self.opened_at and time.monotonic() - self.opened_at < self.reset_after:
            raise RuntimeError("circuit open: failing fast")      # do not even try
        try:
            result = fn(*args)
        except Exception:
            self.failures += 1
            if self.failures >= self.max_failures:
                self.opened_at = time.monotonic()                 # trip the breaker
            raise
        self.failures, self.opened_at = 0, None                   # success closes it
        return result

def with_retries(fn, *args, attempts=3):
    for i in range(attempts):
        try:
            return fn(*args)
        except TimeoutError as e:
            print(f"  attempt {i + 1} failed: {e}")
            time.sleep(0.01 * 2 ** i)                              # backoff (short for the demo)
    raise TimeoutError("gave up")

breaker = CircuitBreaker()
for n in range(4):
    try:
        print("order", n, "->", with_retries(breaker.call, remote_charge, "c42", 100))
    except Exception as e:
        print("order", n, "-> failed:", e)
```

```text
  attempt 1 failed: billing timed out after 2s
order 0 -> ch_c42_100
order 1 -> ch_c42_100
  attempt 1 failed: billing timed out after 2s
  attempt 2 failed: billing timed out after 2s
  attempt 3 failed: billing timed out after 2s
order 2 -> failed: gave up
order 3 -> failed: circuit open: failing fast
```

Order 2 hit three timeouts in a row, which tripped the breaker, so order 3 fails immediately instead of waiting on a service that is clearly down. That fast failure protects both the caller (no piled-up threads) and the struggling billing service (no extra load). The point: a one-line function call became retry, backoff and breaker logic. Libraries (resilience4j, Polly, `tenacity`, service meshes like Istio or Linkerd) provide these, but you still have to configure and test them, and retries require the remote operation to be idempotent.

### 3. The same capability as a serverless function (AWS Lambda, Python 3.13)

```python
# handler.py
import json, os, time

START = time.time()                 # runs once per execution environment (cold start)
TABLE = os.environ.get("TABLE_NAME", "orders")   # configuration comes from env vars

def handler(event, context):
    """Invoked per request, e.g. by an API Gateway or Lambda function URL HTTP event."""
    body = json.loads(event.get("body") or "{}")
    order = {"customer": body.get("customer"), "cents": body.get("cents")}
    # A real function would write to DynamoDB here using boto3, created at module level for reuse.
    return {
        "statusCode": 201,
        "headers": {"content-type": "application/json"},
        "body": json.dumps({"order": order, "table": TABLE,
                            "env_age_s": round(time.time() - START, 1)}),
    }

if __name__ == "__main__":          # local test without AWS
    print(handler({"body": json.dumps({"customer": "c42", "cents": 2599})}, None))
```

```bash
python handler.py
```

```text
{'statusCode': 201, 'headers': {'content-type': 'application/json'}, 'body': '{"order": {"customer": "c42", "cents": 2599}, "table": "orders", "env_age_s": 0.0}'}
```

Deployed, `env_age_s` reveals container reuse: it is near 0 on a cold start and grows on warm invocations of the same environment. Anything created at module level (database clients, loaded config) is reused across warm invocations, which is why you initialize there rather than inside `handler`.

## Pitfalls

- **Starting with microservices for a new product.** Boundaries are unclear early and the operational cost is high. Start with a modular monolith; extract services when a module has a clear reason (separate team, very different scaling, isolation).
- **Sharing a database between services.** It couples them through table schemas, so one team's migration breaks another's service. Each service owns its data; others go through its API or events.
- **Long chains of synchronous calls.** If A calls B calls C calls D, availability multiplies down (four services at 99.9% each give roughly 99.6%) and latency adds up. Prefer asynchronous events or bring the data closer.
- **Splitting by technical layer.** A "data access service" or "validation service" is touched by every change. Split by business capability.
- **Ignoring the cost of distributed transactions.** You cannot `BEGIN ... COMMIT` across services. Design sagas with compensations and accept eventual consistency where the business allows.
- **No observability before splitting.** Without correlation ids, centralized logs and tracing, debugging microservices is guesswork. Build that foundation first.
- **Treating serverless as free.** At steady high load, per-invocation pricing can exceed the cost of containers; recursive triggers (a function writing to the bucket that triggers it) can run up huge bills. Set budgets, alarms and concurrency limits.
- **Ignoring cold starts and limits.** Heavy runtimes and big packages make cold starts slow; jobs longer than the platform limit (15 minutes on Lambda) fail. Keep packages small, initialize outside the handler, and move long jobs to containers or workflows.

> **Note:** Choose the architecture for your team structure and real constraints, not for fashion. A well-modularized monolith is a perfectly good destination, not just a starting point.

## Revision questions

<details>
<summary>What is a modular monolith, and why is it often recommended as the starting point?</summary>

A single deployable application split into modules with strict boundaries: each module exposes a small public interface and owns its data. It keeps the simplicity of one deployment and local transactions while giving clear ownership and low coupling, and clean modules can later be extracted into services if needed.

</details>

<details>
<summary>Name three costs of microservices that a monolith does not have.</summary>

Network calls that can fail and add latency (needing timeouts, retries, circuit breakers); no cross-service transactions, so sagas and eventual consistency; and operational overhead such as per-service pipelines, orchestration, service discovery, API versioning and distributed tracing.

</details>

<details>
<summary>What is a "distributed monolith" and how do you recognize one?</summary>

A system split into services that are still tightly coupled: they share a database, must be deployed together, or call each other synchronously in long chains. Signs: you cannot release one service without coordinating with others, and one service's outage takes down many. It has the costs of microservices without the benefits.

</details>

<details>
<summary>What is a cold start in serverless, and what reduces it?</summary>

The extra latency when the platform must create a new execution environment, load your code and run initialization before handling a request. It is reduced by smaller packages, lighter runtimes, doing less work at startup, and platform features such as provisioned concurrency or snapshot-based startup (for example Lambda SnapStart).

</details>

<details>
<summary>What would happen if you migrated a large monolith with a big-bang rewrite instead of the strangler fig pattern?</summary>

You would run two systems for a long time without delivering value, chase a moving target as the old system keeps changing, and face a risky single cut-over where missed behaviour shows up in production all at once. The strangler fig moves one capability at a time behind a routing layer, so each step is small, testable and reversible.

</details>

<details>
<summary>Practical task: an e-commerce team of 6 engineers has a monolith whose image-resizing feature spikes CPU during sales and slows checkout. Propose a change.</summary>

Keep the monolith, but move image resizing out of the request path: publish a "resize image" message to a queue and process it in a separate worker or serverless function that scales independently. This isolates the CPU spikes from checkout without adopting full microservices, which a 6-person team rarely needs.

</details>

## Related

- [[system-design]]
- [[message-queues]]
- [[observability]]
- [[graphql-grpc]]
- [[devops/kubernetes-basics]]
- [[devops/deployment-strategies]]
