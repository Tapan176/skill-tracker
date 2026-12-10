---
title: "Testing backend services"
summary: "A practical testing strategy for services: the test pyramid, unit tests with test doubles, integration tests against real databases (Testcontainers), API and contract tests between services, end-to-end tests, and load testing with k6."
parent: null
order: 110
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://docs.pytest.org/en/stable/how-to/fixtures.html
  - https://fastapi.tiangolo.com/tutorial/testing/
  - https://testcontainers.com/guides/getting-started-with-testcontainers-for-python/
  - https://docs.pact.io/
  - https://grafana.com/docs/k6/latest/using-k6/thresholds/
  - https://grafana.com/docs/k6/latest/testing-guides/test-types/
  - https://martinfowler.com/articles/practical-test-pyramid.html
---

## TL;DR

Automated tests let you change a service without fear. Write many fast **unit tests** for business logic, a solid layer of **integration tests** that hit a real database and real HTTP routes, **contract tests** so services that call each other agree on the API, a few **end-to-end tests** for the critical user journeys, and **load tests** before big launches. Keep tests deterministic and independent, test behaviour rather than implementation details, and run them all in CI on every change.

## Explained simply

### The problem, before any jargon

You change one line in a backend service: a discount now rounds differently. You click around, it looks fine, you deploy. Two days later the finance team reports that refunds are off by a cent, and a partner team says their app crashed because a field in your response changed name. Nobody touched those parts on purpose. They broke because everything in a service is connected.

Checking all of that by hand after every change is impossible. **Automated tests** are small programs that run your code with known inputs and check the results, hundreds of times a day, in seconds. They let you change code without fear, catch **regressions** (things that used to work and broke), and describe the rules of the system in a form that cannot go stale: a test called `test_refund_rejected_after_30_days` is documentation that fails loudly if it stops being true.

The hard part is not writing a test. It is deciding **what kind** of test to write for each risk, because each kind trades speed against realism.

### The picture to keep in your head

Think of building a car.

- **Unit tests** check each part on its own bench: does this brake pad stop a spinning disc? In code, a **unit** is one function or class, tested in milliseconds with its dependencies replaced.
- The bench uses stand-ins for the rest of the car. In code these are **test doubles**: a **stub** returns fixed answers ("the exchange rate is always 0.5"), a **fake** is a simple working version (an in-memory list instead of a database), a **mock** checks it was called in an expected way ("charge the card exactly once"). You use them for things that are slow, random, costly or not yours, like a payment provider or the clock.
- **Integration tests** bolt the brakes onto a real wheel and axle: does your code work with a **real database**, real SQL, real HTTP routing? Tools like **Testcontainers** start a throwaway copy of the real database in Docker for each test run.
- **Contract tests** are the written spec between the brake supplier and the car maker: "the mounting holes are 12 mm apart". Each side checks against the spec separately, so they never need to meet in a garage to discover the parts do not fit. In code, the service that calls (the **consumer**) records what it expects, and the service that answers (the **provider**) proves it still delivers that. **Pact** is the best-known tool.
- **End-to-end (E2E) tests** are a test driver taking the finished car around the track: the deployed system, used from the outside like a real user would.
- **Load tests** drive the car fully loaded up a mountain for hours to see what overheats: does the service stay fast at expected and peak traffic?

You do thousands of bench checks because they are quick and cheap, and only a few test drives because they are slow and expensive. That ratio is the **test pyramid**: many unit tests at the bottom, fewer integration tests, very few E2E tests at the top.

### Step by step: one feature, four kinds of test

You add a `TENOFF` coupon (10% off) to a shop's pricing service, which converts US cents to other currencies through an exchange-rate client.

1. **Unit test the rule.** Inject a stub rate provider that says USD = 1.0 and EUR = 0.5. Check four cases, each following **Arrange-Act-Assert** (set up, run, check):

   | Input cents | Currency | Coupon | Expected |
   | --- | --- | --- | --- |
   | 1000 | USD | none | 1000 |
   | 1000 | EUR | none | 500 |
   | 1000 | EUR | TENOFF | 450 (1000 × 0.9 × 0.5) |
   | 0 | USD | TENOFF | 0 |

   Plus one more test: a price of −1 must raise an error. Five tests, about 0.02 seconds, same result every run, no internet needed. If someone later breaks the rounding, one of these goes red immediately.
2. **Integration test the endpoint.** Start the web app against a fresh, empty test database, send a real HTTP `POST` that creates an order with the coupon, then `GET` it back and compare. This catches the bugs the unit test cannot see: a typo in the SQL, a missing database column, a field that serialises with the wrong name, input validation returning 422 for a missing field. Each test gets its own fresh database, so no test depends on leftovers from another.
3. **Contract test the partner.** The mobile team's app reads `price` and `currency` from your response. Their tests publish a contract saying so. Your CI replays their requests against your real service. If you rename `price` to `amount`, your build fails before you deploy, not after their app crashes.
4. **Load test before the sale.** Run a k6 script that ramps up to 20 virtual users for a minute and has **thresholds**: fewer than 1% errors and 95% of requests under 300 ms. If either fails, the run exits with an error and blocks the release.

Each layer caught a different kind of bug, at the cheapest level that could catch it.

### What makes a test good

- **Fast**, so people run it constantly.
- **Deterministic**: the same result every run. No real clock, unseeded randomness or live network calls. A test that fails at random is **flaky**, and flaky tests teach people to ignore red builds.
- **Isolated**: it creates its own data and does not depend on test order.
- **About behaviour**: it checks what the code does (responses, stored data), not how it does it internally, so it survives refactoring.

### Why backend teams lean on integration tests

Much backend code is glue between an API and a database, and most bugs live at those boundaries: wrong SQL, a missing migration, a mismatched field name. Heavily mocked unit tests can all pass while the real system is broken. That is why many backend teams use a shape with a fatter middle (sometimes called a **testing trophy**), and why testing against the same database engine as production (not SQLite standing in for PostgreSQL) matters. The guiding rule: push each test down to the lowest level that can catch the bug, but always have some tests that use the real database and the real HTTP stack.

### How you will use this

- New business rule: write unit tests with doubles for anything external.
- New endpoint or query: add an integration test that hits real routing and a real database.
- Another team calls your API: set up a contract or a shared schema check.
- A few critical journeys (sign up, checkout): a small E2E suite, plus a smoke test after every deploy.
- Before a launch or a sale: a load test with thresholds tied to your latency and error targets.
- In CI: run all of it on every pull request, and treat coverage as a hint for gaps, not a score.

## Core idea

### Why test, and what "good" looks like

A **test** is code that runs your code with known inputs and checks the outputs or effects. Good tests:

- **Catch regressions**: a **regression** is something that used to work and broke.
- **Enable refactoring**: you can restructure code and know behaviour is unchanged.
- **Document behaviour**: a test named `test_refund_rejected_after_30_days` explains a business rule.

Good tests are **fast**, **deterministic** (same result every run, no dependence on time, randomness or order), **isolated** (one test cannot break another) and **focused on behaviour** (what the code does, not how it does it internally). A test that fails randomly is called **flaky**, and flaky tests are worse than useless because people learn to ignore failures.

Every test follows the same shape, often called **Arrange-Act-Assert** (or Given-When-Then): set up the inputs, run the code, check the result.

### The test pyramid (and its variations)

```mermaid
flowchart TB
  E2E["End-to-end: few, slow, realistic"] --> I["Integration and API: some"]
  I --> C["Contract: between services"]
  C --> U["Unit: many, fast, focused"]
```

| Level | What it tests | Speed | Realism | Typical count |
| --- | --- | --- | --- | --- |
| **Unit** | One function or class, dependencies replaced | Milliseconds | Low | Hundreds to thousands |
| **Integration** | Your code with real infrastructure (DB, cache, queue) | Seconds | Medium to high | Dozens to hundreds |
| **API / component** | The whole service through HTTP, external services faked | Seconds | High for one service | Dozens |
| **Contract** | That a consumer's expectations match a provider's API | Fast | Targeted | One per interaction |
| **End-to-end (E2E)** | The deployed system from the outside, like a user | Minutes | Highest | A handful of critical journeys |
| **Load / performance** | Behaviour under expected and peak traffic | Minutes to hours | High | Before launches, regularly |

The classic **test pyramid** says: many unit tests, fewer integration tests, very few E2E tests, because higher levels are slower, flakier and harder to debug. For backend services that are mostly "glue" between an API and a database, many teams lean toward a **testing trophy** or **honeycomb** shape with *more* integration tests, since that is where most bugs live (wrong SQL, missing migration, serialization mismatches). The principle behind both: push each test down to the lowest level that can catch the bug.

### Test doubles

A **test double** stands in for a real dependency during a test. The names matter less than the idea, but they are common in interviews:

| Double | What it does | Example |
| --- | --- | --- |
| **Dummy** | Passed in but never used | A logger argument nobody calls |
| **Stub** | Returns canned answers | Exchange-rate client always returns 1.1 |
| **Fake** | A working lightweight implementation | In-memory repository instead of Postgres |
| **Spy** | Records how it was called | Email sender that stores sent messages |
| **Mock** | Pre-programmed with expectations it verifies | "Expect `charge(42, 999)` exactly once" |

Use doubles for things that are slow, non-deterministic, costly or outside your control (payment providers, email, the clock). Avoid mocking what you own and can run cheaply, like your own database in an integration test; heavily mocked tests pass while the real system is broken. A good design helps: **dependency injection** (passing dependencies in rather than creating them inside) makes swapping in a double trivial.

### Integration tests with real infrastructure

**Integration tests** check that your code works with the real things it talks to. The modern approach is **Testcontainers**: a library (Java, Go, Python, Node.js, .NET and more) that starts throwaway Docker containers (PostgreSQL, Redis, Kafka) from your test code and removes them afterwards. You test against the same database engine and version as production, instead of SQLite or an in-memory imitation that behaves differently.

Isolation strategies for database tests:

- Wrap each test in a transaction and roll it back at the end (fast, but cannot test code that commits itself).
- Truncate tables between tests.
- Create a fresh database or schema per test module from your migrations (also tests the migrations).

### Contract testing

In a microservice system, the **consumer** (the service making a call) and the **provider** (the service answering) are deployed separately. E2E tests across all services are slow and brittle. **Consumer-driven contract testing** (the best-known tool is **Pact**) solves this:

1. The consumer's tests record the requests it makes and the minimum response it relies on, producing a **contract** (a pact file).
2. The contract is shared, usually through a **Pact Broker** (or PactFlow).
3. The provider's CI replays those requests against the real provider and verifies the responses satisfy the contract.
4. Before deploying, `can-i-deploy` checks that the versions about to meet in an environment are compatible.

```mermaid
sequenceDiagram
  participant CT as Consumer tests
  participant B as Pact Broker
  participant PV as Provider verification
  CT->>CT: run against Pact mock provider
  CT->>B: publish contract v1
  PV->>B: fetch contracts
  PV->>PV: replay requests against real provider
  PV->>B: publish verification result
  B-->>CT: "can-i-deploy: yes or no"
```

An alternative is **schema-based** testing: both sides validate against a shared OpenAPI, Protobuf or GraphQL schema, with tools that detect breaking changes (for Protobuf, `buf breaking`).

### End-to-end tests

**E2E tests** exercise the deployed system the way a user or client does: real services, real database, real network. They catch configuration and wiring problems nothing else catches, but they are slow and flaky, so keep them to a few critical journeys (sign up, log in, checkout) and run **smoke tests** (a tiny E2E subset) right after every deploy.

### Load and performance testing

Functional tests ask "is it correct?"; **performance tests** ask "is it fast and stable enough under traffic?". Common types:

| Type | Question | Shape |
| --- | --- | --- |
| **Smoke** | Does the script work at all? | Very low load, short |
| **Load (average)** | Do we meet SLOs at normal traffic? | Ramp to expected load, hold |
| **Stress** | What happens above normal? | Ramp beyond expected load |
| **Spike** | Can we survive a sudden burst? | Jump to very high load |
| **Soak (endurance)** | Do we degrade over hours (memory leaks, connection exhaustion)? | Normal load, long duration |
| **Breakpoint** | Where does it break? | Keep ramping until failure |

Tools include **k6** (Grafana k6, scripted in JavaScript; version 1.0 shipped in 2025), Locust (Python), Gatling and JMeter. Define pass or fail with **thresholds** tied to your SLOs (for example "p95 latency under 300 ms and error rate under 1%"), test in a production-like environment, and watch your metrics and traces (see [[observability]]) during the run, because the load tool only sees the outside.

### Tests in CI

Run unit and integration tests on every pull request, contract verification on provider changes, and smoke tests after each deploy. Measure **code coverage** (the share of lines or branches executed by tests) as a hint for untested areas, not as a target: 100% coverage with weak assertions proves little.

## Example

Python 3.12+ with pytest 8 or later: `pip install pytest "fastapi[standard]"`. Example 3 needs k6 installed (see the k6 docs for your OS) or Docker.

### 1. Unit tests with a fake and a stub

```python
# pricing.py
from dataclasses import dataclass
from typing import Protocol

class RateProvider(Protocol):                      # the dependency, as an interface
    def usd_to(self, currency: str) -> float: ...

@dataclass
class PriceService:
    rates: RateProvider                            # injected, so tests can pass a double

    def price_in(self, usd_cents: int, currency: str, coupon: str | None = None) -> int:
        if usd_cents < 0:
            raise ValueError("price must be non-negative")
        if coupon == "TENOFF":
            usd_cents = round(usd_cents * 0.9)
        return round(usd_cents * self.rates.usd_to(currency))
```

```python
# test_pricing.py
import pytest
from pricing import PriceService

class StubRates:                                   # stub: fixed, deterministic answers
    def usd_to(self, currency: str) -> float:
        return {"USD": 1.0, "EUR": 0.5}[currency]

@pytest.fixture
def service():
    return PriceService(rates=StubRates())         # arrange, shared by tests

@pytest.mark.parametrize("cents, currency, coupon, expected", [
    (1000, "USD", None, 1000),
    (1000, "EUR", None, 500),
    (1000, "EUR", "TENOFF", 450),
    (0, "USD", "TENOFF", 0),                        # edge case: free item
])
def test_price_in(service, cents, currency, coupon, expected):
    assert service.price_in(cents, currency, coupon) == expected   # act + assert

def test_negative_price_rejected(service):
    with pytest.raises(ValueError, match="non-negative"):
        service.price_in(-1, "USD")
```

```bash
pytest -q test_pricing.py
```

```text
.....                                                                    [100%]
5 passed in 0.02s
```

No network call to a real exchange-rate API: the tests are instant and give the same result every time. `parametrize` turns one test function into four cases.

### 2. API-level integration tests with a real database per test

```python
# app.py
import sqlite3
from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI()
DB_PATH = "app.db"

def get_db():                                      # dependency: tests override it
    conn = sqlite3.connect(DB_PATH)
    try:
        yield conn
    finally:
        conn.close()

class TodoIn(BaseModel):
    title: str

@app.post("/todos", status_code=201)
def create(todo: TodoIn, db=Depends(get_db)):
    cur = db.execute("INSERT INTO todos (title, done) VALUES (?, 0)", (todo.title,))
    db.commit()
    return {"id": cur.lastrowid, "title": todo.title, "done": False}

@app.get("/todos/{todo_id}")
def read(todo_id: int, db=Depends(get_db)):
    row = db.execute("SELECT id, title, done FROM todos WHERE id = ?", (todo_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "not found")
    return {"id": row[0], "title": row[1], "done": bool(row[2])}
```

```python
# test_app.py
import sqlite3
import pytest
from fastapi.testclient import TestClient
from app import app, get_db

SCHEMA = "CREATE TABLE todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL)"

@pytest.fixture
def client(tmp_path):                              # tmp_path: a fresh temp dir per test
    db_file = tmp_path / "test.db"
    with sqlite3.connect(db_file) as conn:
        conn.execute(SCHEMA)                       # in a real project: run your migrations here

    def override_db():
        conn = sqlite3.connect(db_file)
        try:
            yield conn
        finally:
            conn.close()

    app.dependency_overrides[get_db] = override_db # swap the dependency, not the code under test
    yield TestClient(app)
    app.dependency_overrides.clear()               # do not leak into other tests

def test_create_then_read(client):
    created = client.post("/todos", json={"title": "write tests"})
    assert created.status_code == 201
    todo_id = created.json()["id"]

    fetched = client.get(f"/todos/{todo_id}")
    assert fetched.status_code == 200
    assert fetched.json() == {"id": todo_id, "title": "write tests", "done": False}

def test_missing_todo_is_404(client):
    assert client.get("/todos/999").status_code == 404

def test_validation_error(client):
    assert client.post("/todos", json={}).status_code == 422   # title is required

def test_each_test_starts_empty(client):
    assert client.get("/todos/1").status_code == 404           # nothing left over from other tests
```

```bash
pytest -q test_app.py
```

```text
....                                                                     [100%]
4 passed in 0.31s
```

These tests go through routing, validation, serialization and real SQL. To test against the same engine as production, replace the SQLite file with a Testcontainers PostgreSQL container:

```python
# conftest.py (sketch; needs Docker and: pip install "testcontainers[postgres]" psycopg)
import pytest
from testcontainers.postgres import PostgresContainer

@pytest.fixture(scope="session")                   # one container for the whole test run
def pg_url():
    with PostgresContainer("postgres:17") as pg:   # pin the same major version as production
        yield pg.get_connection_url()              # run migrations against this URL, then hand it to tests
```

### 3. A load test with thresholds (k6)

```javascript
// load.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 },   // ramp up to 20 virtual users
    { duration: '1m', target: 20 },    // hold
    { duration: '10s', target: 0 },    // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],              // fewer than 1% errors
    http_req_duration: ['p(95)<300'],            // 95% of requests under 300 ms (our SLO)
  },
};

export default function () {
  // quickpizza.grafana.com is a public demo app Grafana provides for k6 examples
  const res = http.get('https://quickpizza.grafana.com/');
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);                                       // think time between a user's requests
}
```

```bash
k6 run load.js
# or without installing:  docker run --rm -i grafana/k6 run - < load.js
```

```text
  █ THRESHOLDS

    http_req_duration
    ✓ 'p(95)<300' p(95)=142.6ms

    http_req_failed
    ✓ 'rate<0.01' rate=0.00%

  █ TOTAL RESULTS

    checks_succeeded...: 100.00% 1712 out of 1712
    http_reqs..........: 1712   17.1/s
```

This is a trimmed summary; your numbers depend on network and the target. If a threshold fails, k6 marks it with a cross and exits with a non-zero code, so the same script can gate a CI pipeline. Point it at a staging copy of *your* service, never at a production system you do not own.

## Pitfalls

- **Mocking everything.** Tests that mock the database, the ORM and the HTTP layer prove only that the mocks were called. Use real infrastructure (Testcontainers) for integration tests and mock only external, slow or non-deterministic dependencies.
- **Shared state between tests.** A test that depends on rows created by a previous test fails when run alone or in a different order. Give each test fresh data (fixtures, transactions rolled back, truncation) and run tests in random order occasionally to find leaks.
- **Non-deterministic tests.** Real clocks, random values, network calls and `sleep`-based waits cause flaky failures. Inject a clock, seed randomness, fake external calls and wait for conditions instead of fixed sleeps.
- **Testing implementation details.** Asserting that a private method was called, or the exact SQL text, breaks on every refactor. Assert on observable behaviour: responses, database state, emitted events.
- **Using SQLite in tests while production runs PostgreSQL.** Types, constraints, locking and SQL dialects differ, so bugs slip through. Test against the production engine and version for anything involving SQL.
- **Too many E2E tests.** A suite of 400 browser-to-database tests is slow and flaky, so it gets skipped. Keep E2E to critical journeys and push other checks down to API or unit level.
- **Load testing the wrong environment or without thresholds.** A laptop test against a tiny staging database proves nothing, and a run without pass/fail criteria gets ignored. Use production-like infrastructure and SLO-based thresholds, and watch server-side metrics during the run.
- **Chasing a coverage number.** High coverage with weak assertions hides gaps. Use coverage to find untested code, and review whether tests actually assert meaningful outcomes.

> **Note:** Push each test down to the lowest level that can catch the bug, but always have at least one test that uses the real database and the real HTTP stack. Most backend bugs live at the boundaries.

## Revision questions

<details>
<summary>What is the test pyramid, and why do some backend teams prefer more integration tests than it suggests?</summary>

The pyramid recommends many fast unit tests, fewer integration tests and very few end-to-end tests, because higher levels are slower and more brittle. Backend services are often thin layers over a database and other services, so most bugs are at those boundaries; integration tests against real infrastructure catch them, which is why the "trophy" or "honeycomb" shapes give integration tests more weight.

</details>

<details>
<summary>What is the difference between a stub, a fake and a mock?</summary>

A stub returns canned answers to calls. A fake is a working simplified implementation, such as an in-memory repository. A mock is set up with expectations about how it will be called and fails the test if they are not met. All three are test doubles.

</details>

<details>
<summary>What problem does consumer-driven contract testing solve, and how does it work?</summary>

It checks that independently deployed services agree on their API without slow, flaky end-to-end tests. The consumer's tests generate a contract describing the requests it makes and the responses it needs; the provider's CI replays those requests against the real provider and verifies the responses, and tools like `can-i-deploy` block incompatible releases.

</details>

<details>
<summary>What would happen if your integration tests shared one database and did not clean up between tests?</summary>

Tests would depend on each other's leftovers: a test might pass only because an earlier test inserted data, or fail because of unexpected rows. Results would change with test order and parallelism, creating flaky failures that are hard to reproduce. Give each test fresh, isolated data.

</details>

<details>
<summary>What is the difference between a load test, a stress test and a soak test?</summary>

A load test checks behaviour at expected traffic against SLOs. A stress test pushes beyond expected traffic to see how and where the system degrades. A soak test runs normal load for a long time to reveal slow problems such as memory leaks or connection pool exhaustion.

</details>

<details>
<summary>Practical task: write a pytest test, using the `client` fixture from Example 2, that checks creating two todos returns different ids.</summary>

```python
def test_ids_are_unique(client):
    a = client.post("/todos", json={"title": "a"}).json()["id"]
    b = client.post("/todos", json={"title": "b"}).json()["id"]
    assert a != b
```

</details>

## Related

- [[observability]]
- [[orm-migrations]]
- [[rest-api-design]]
- [[architecture-styles]]
- [[python/testing-pytest]]
- [[devops/ci-cd-pipelines]]
