---
title: "Testing strategy and TDD"
summary: "How to decide what to test and at which level: the test pyramid and trophy, unit, integration and end-to-end tests, the TDD loop, test doubles (mocks, stubs, fakes, spies), contract testing and why coverage numbers mislead."
parent: null
order: 70
level: intermediate
tags: [testing, tdd, quality]
updated: 2026-12-09
sources:
  - https://martinfowler.com/articles/practical-test-pyramid.html
  - https://martinfowler.com/articles/mocksArentStubs.html
  - https://martinfowler.com/bliki/TestDouble.html
  - https://docs.pact.io/
  - https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications
  - https://testing.googleblog.com/2010/12/test-sizes.html
---

## TL;DR

A **test strategy** decides which behaviour is verified at which level, so you get fast feedback and real confidence for the least maintenance cost. Many fast, focused **unit tests**, a healthy layer of **integration tests**, and a few **end-to-end** tests is the usual shape (pyramid or trophy). **TDD** (red, green, refactor) drives design with tests written first. Use **test doubles** carefully, prefer fakes to deep mocks, use **contract tests** between services, and treat code coverage as a smoke alarm, not a goal.

## Explained simply

### The problem, before any jargon

You change one line of code and wonder: did I just break something? Without tests you either click through the app by hand every time (slow, and you will skip steps) or you hope for the best. With tests, a program checks for you in seconds.

But "write tests" is not a strategy. You can write the wrong kind: thousands of slow tests that fail randomly and break whenever you tidy the code, or tests that pass while the real app is broken. A **test strategy** answers two questions: what behaviour should be checked, and at which level (one function, several parts together, or the whole app). The aim is fast feedback and real confidence for the least cost to write, run and maintain.

### The picture to keep in your head

Think of building a car.

- On the bench you check each bolt and gear alone. This is a **unit test**: one small piece of code, with its helpers faked, running in milliseconds. You can do thousands.
- Then you fit the engine to the gearbox and see that they mesh. This is an **integration test**: several real parts (your code plus a real database, for instance) working together. Slower, fewer.
- Finally you drive the finished car around the track. This is an **end-to-end (E2E) test**: the whole system through the real UI or public API. It proves the user journey works, but it is slow and fragile, so you only do a few laps.

Stacked up, that is the **test pyramid**: many unit tests at the base, fewer integration tests in the middle, very few E2E tests at the top. A rough guide from Google is about 70 percent small, 20 percent medium, 10 percent large. A popular frontend variant, the **testing trophy**, argues for a thicker middle of integration tests, because heavily faked unit tests can pass while the real parts do not fit. The shared rule: push each check down to the cheapest level that can still catch the bug. The shape to avoid is the **ice-cream cone**: mostly manual and E2E tests, few unit tests, slow and brittle.

Where the analogy breaks: when the track test fails, you do not know which part is bad. That is the real reason to have the cheap tests below it, so a failure points to a small area.

### Step by step: TDD with a shopping cart

**TDD** (test-driven development) is a loop of three moves: **Red** (write a small test that fails), **Green** (write the simplest code that passes), **Refactor** (clean up while the tests stay green). Seeing a test fail first proves it can fail. Walk it by hand for a `Cart`, with prices in cents so there is no rounding drift.

1. **Red.** Write `test_empty_cart_total_is_zero`: `Cart().total()` must equal 0. `Cart` does not exist yet, so the test fails.
2. **Green.** Create `Cart` with a `total()` that returns 0. Test passes.
3. **Red.** Add a test: add a book at 1000 cents times 2, and a pen at 250 times 1. Expected total: 1000 * 2 + 250 * 1 = 2250. It fails, because `total()` returns 0.
4. **Green.** Store lines as (name, price, qty) and make `total()` return the sum of price times qty. Both tests pass.
5. **Red.** Add a coupon test: one book at 1000, `apply_coupon(percent=10)`, expect 900. It fails.
6. **Green.** Keep a percent field, and compute `gross * (100 - percent) // 100`. Check: 1000 * 90 // 100 = 900. Passes.
7. **Red then Green.** Add a test that `apply_coupon(percent=101)` raises `ValueError`, then add the range check.
8. **Refactor.** Rename things, remove duplication. Run all four tests again: still green, so behaviour is intact.

You ended with working code and a safety net, and the tests nudged the design toward small, easy-to-test pieces.

### Test doubles: what to put in place of a real helper

A **test double** is a stand-in for a real collaborator, so a unit test does not need a database or a mail server. The five kinds differ in how much they do:

- **Dummy**: filler for a parameter that is never used (`null`).
- **Stub**: returns canned answers (a clock that always says noon).
- **Spy**: a stub that also records how it was called.
- **Mock**: pre-programmed with expectations and fails if they are not met ("`send` must be called once with this address").
- **Fake**: a real, simplified implementation, such as an in-memory repository instead of Postgres.

Use mocks carefully. A test that checks exactly which methods were called is tied to the current implementation, so a harmless refactor breaks it. Prefer fakes and checking results (state), and reserve mocks for real side effects like "an email was sent".

### Why numbers like "90% coverage" mislead

**Code coverage** reports which lines ran during tests. It tells you what is definitely not tested, not what is well tested. A test with no assertions can give 100 percent coverage. Better signals are **mutation testing** (a tool changes your code and checks that your tests fail), how often bugs escape to production, and whether you dare to refactor.

### Other kinds of test, one sentence each

- **Contract tests**: each consumer records what it needs from a service, and the provider checks it still delivers, so you avoid slow cross-service E2E tests.
- **Property-based tests**: generate many random inputs and check a rule that must always hold.
- **Snapshot tests**: compare output to a stored copy (easy to overuse).
- **Smoke tests**: a few quick checks that a fresh deploy is alive.
- **Regression tests**: any test that locks in a fixed bug.

### How to spot it

- Tests that fail randomly (**flaky**): look for shared state, real clocks, random data or async races. Inject clocks, isolate data, wait on conditions instead of sleeping.
- A refactor that keeps behaviour but breaks many tests: too many mocks tied to implementation.
- A suite that takes 40 minutes: too many tests at the top of the pyramid.
- Green tests but a broken app: not enough integration coverage.
- Every bug fix should start with a test that fails because of the bug.

## Core idea

### Why test at all

Tests give you three things: a safety net for change ([[clean-code-refactoring]]), executable documentation of intended behaviour, and fast feedback that narrows where a bug lives. Each test also has a cost: time to write, time to run, and maintenance when behaviour or structure changes. A strategy is about spending that budget well.

### Kinds of tests by scope

| Type | Scope | Speed | Confidence | Typical tools |
| --- | --- | --- | --- | --- |
| **Unit** | One function or class, collaborators faked | Milliseconds | Logic is correct in isolation | Jest, Vitest, pytest, JUnit, Go testing |
| **Integration** | Several real components (code plus DB, queue, HTTP) | 100 ms to seconds | Components work together | Testcontainers, supertest, pytest with a DB |
| **Component / service** | One whole service with external dependencies stubbed | Seconds | Service behaviour via its API | WireMock, MSW, in-memory fakes |
| **Contract** | The shape of requests and responses between two services | Fast | Consumer and provider agree | Pact, Spring Cloud Contract, OpenAPI diff |
| **End-to-end (E2E)** | The whole system through the UI or public API | Seconds to minutes | User journeys work | Playwright, Cypress, Selenium |
| **Smoke** | A handful of critical checks on a fresh deploy | Seconds | The deploy is alive | curl scripts, synthetic monitors |
| **Regression** | Any test that locks in a fixed bug | Varies | The bug stays fixed | Any of the above |

Other categories answer different questions rather than different scopes:

- **Property-based tests** generate many random inputs and check invariants (Hypothesis in Python, fast-check in TypeScript). Excellent for parsers, serialisers, sorting, money maths.
- **Snapshot tests** compare output to a stored copy. Cheap to write, easy to over-use; review diffs carefully.
- **Mutation testing** (Stryker, PIT, mutmut) changes your code and checks that tests fail, measuring test quality instead of line coverage.
- **Performance and load tests** (k6, Locust, JMeter) check latency and throughput.
- **Security tests** (SAST, DAST, dependency scans), see [[owasp-top-10]].
- **Acceptance tests / BDD** express behaviour in business language (Gherkin, Cucumber).
- **Fuzzing** feeds malformed input to find crashes.
- **Chaos and resilience tests** inject failures (see [[backend/resilience-patterns]]).
- **Visual regression**, **accessibility** and **exploratory (manual)** testing complement the above.

### The test pyramid and the trophy

Mike Cohn's **test pyramid** says: many unit tests at the base, fewer integration tests in the middle, very few UI/E2E tests at the top, because tests higher up are slower, flakier and more costly to debug. Google's rough guide is about 70% small, 20% medium, 10% large tests.

Kent C. Dodds' **testing trophy** (popular in frontend) argues for a thick middle: static analysis (types, linters) at the base, few unit tests, mostly integration tests that exercise components the way users do, and a few E2E tests. The reasoning is that over-mocked unit tests prove little about real wiring.

Both are heuristics. The principle is the same: push each check to the cheapest level that can still catch the bug. A third shape to avoid is the **ice-cream cone**: mostly manual and E2E tests, few unit tests, slow and fragile.

```mermaid
flowchart TB
  E["E2E: few, slow, high realism"]
  I["Integration and contract: some, medium"]
  U["Unit: many, fast, precise"]
  E --> I --> U
```

### Test doubles: dummy, stub, spy, mock, fake

A **test double** replaces a real collaborator in a test (Gerard Meszaros' terms, popularised by Fowler).

| Double | What it does | Example |
| --- | --- | --- |
| **Dummy** | Passed to fill a parameter, never used | `null` or an empty object |
| **Stub** | Returns canned answers | `clock.now()` always returns noon |
| **Spy** | A stub that also records how it was called | Records emails "sent" |
| **Mock** | Pre-programmed with expectations, fails if unmet | "`charge` must be called once with 500" |
| **Fake** | A working but simplified implementation | In-memory repository, SQLite instead of Postgres |

**State verification** asserts the resulting state or return value (classicist or Detroit style, prefers real objects and fakes). **Behaviour verification** asserts calls on collaborators (mockist or London style). Over-using mocks couples tests to implementation: a refactor that preserves behaviour breaks tests. Rules of thumb: mock only boundaries you own and that are slow or nondeterministic (network, clock, randomness, payment providers), prefer fakes for repositories, and never mock the thing under test or value objects.

### Test-driven development (TDD)

**TDD** is a design workflow built on a short loop:

1. **Red**: write a small failing test describing the next bit of behaviour. Watching it fail proves the test can fail.
2. **Green**: write the simplest code that passes (even a hard-coded value).
3. **Refactor**: clean up code and tests while everything stays green.

```mermaid
stateDiagram-v2
  [*] --> Red
  Red --> Green: write minimal code
  Green --> Refactor: tests pass
  Refactor --> Red: next behaviour
  Refactor --> [*]: feature done
```

Two schools: **Chicago/classicist** (inside-out, real objects, state assertions) and **London/mockist** (outside-in, mocks to discover collaborators). **BDD** frames tests as behaviour specs ("given, when, then"). **ATDD** starts from an acceptance test. TDD's benefits are design pressure toward small, decoupled units and a regression suite as a by-product; its costs are discipline and a learning curve. It suits well-understood logic; for exploratory spikes, write code first and add tests after.

### Contract testing

In a microservice system, E2E tests across services are slow and flaky. **Consumer-driven contract testing** (Pact) lets each consumer record the requests it makes and the responses it needs; the provider replays these against its real code in its own pipeline. A **pact broker** stores contracts and tells you whether it is safe to deploy (`can-i-deploy`). OpenAPI-based schema checks (see [[backend/api-documentation-openapi]]) are a lighter, provider-driven variant. Contracts catch breaking changes (a renamed field) without standing up every service together.

### Coverage myths

**Code coverage** reports which lines or branches ran during tests. It tells you what is definitely *not* tested, not what is well tested. A test with no assertions gives 100% coverage. Chasing a percentage encourages trivial tests. Better signals: mutation score, escaped-defect rate, whether you can refactor with confidence, and risk-based coverage of critical paths (payments, auth). A pragmatic floor (for example, do not let coverage fall on changed lines) is reasonable; a mandated 100% is not.

### Flaky tests and test hygiene

A **flaky test** passes and fails without code changes: causes are shared state, real time, random data, ordering, network, async races (see [[concurrency-concepts]]). Fixes: inject clocks and seeds, isolate data per test, wait on conditions not sleeps, quarantine and fix quickly. Follow **FIRST**: Fast, Isolated, Repeatable, Self-validating, Timely. Structure tests as **Arrange, Act, Assert** (or given-when-then), one behaviour per test, with names that state the behaviour: `rejects_expired_coupon`.

## Example

### Example 1: TDD in Python (pytest)

Requirement: a `Cart` that totals items and applies a coupon.

```python
# test_cart.py  -- step 1 (red): written before Cart exists
import pytest
from cart import Cart

def test_empty_cart_total_is_zero():
    assert Cart().total() == 0

def test_total_sums_price_times_quantity():
    cart = Cart()
    cart.add("book", price=1000, qty=2)   # prices in cents
    cart.add("pen", price=250, qty=1)
    assert cart.total() == 2250

def test_percent_coupon_reduces_total():
    cart = Cart()
    cart.add("book", price=1000, qty=1)
    cart.apply_coupon(percent=10)
    assert cart.total() == 900

def test_coupon_over_100_percent_rejected():
    with pytest.raises(ValueError):
        Cart().apply_coupon(percent=101)
```

```python
# cart.py -- step 2 (green) then refactored
class Cart:
    def __init__(self):
        self._lines = []
        self._percent = 0

    def add(self, name, price, qty):
        self._lines.append((name, price, qty))

    def apply_coupon(self, percent):
        if not 0 <= percent <= 100:
            raise ValueError("percent must be 0-100")
        self._percent = percent

    def total(self):
        gross = sum(p * q for _, p, q in self._lines)
        return gross * (100 - self._percent) // 100
```

```bash
$ pytest -q
....                                                                [100%]
4 passed in 0.02s
```

Integers in cents avoid floating-point drift (see [[computer-architecture-basics]]).

### Example 2: stub vs fake vs mock in TypeScript (Vitest)

```ts
import { describe, it, expect, vi } from "vitest";

interface UserRepo { find(id: string): Promise<{ id: string; email: string } | null>; }
interface Mailer { send(to: string, body: string): Promise<void>; }

export async function sendReceipt(repo: UserRepo, mailer: Mailer, id: string) {
  const user = await repo.find(id);
  if (!user) throw new Error("unknown user");
  await mailer.send(user.email, "Thanks for your order");
}

// Fake: a working in-memory implementation, reusable across tests
class FakeRepo implements UserRepo {
  private rows = new Map([["u1", { id: "u1", email: "a@example.com" }]]);
  async find(id: string) { return this.rows.get(id) ?? null; }
}

describe("sendReceipt", () => {
  it("emails the user (mock verifies the interaction)", async () => {
    const mailer = { send: vi.fn().mockResolvedValue(undefined) };
    await sendReceipt(new FakeRepo(), mailer, "u1");
    expect(mailer.send).toHaveBeenCalledWith("a@example.com", "Thanks for your order");
  });

  it("fails for an unknown user and sends nothing", async () => {
    const mailer = { send: vi.fn() };
    await expect(sendReceipt(new FakeRepo(), mailer, "nope")).rejects.toThrow("unknown user");
    expect(mailer.send).not.toHaveBeenCalled();
  });
});
```

The repository is a fake (state), the mailer is a mock because sending an email is the observable outcome and it crosses a boundary.

### Example 3: choosing a level (worked scenario)

Feature: "orders over 100 dollars get free shipping".

- Rule logic (`>= 10000` cents, boundary at exactly 100): unit tests, including 9999, 10000, 10001.
- Repository query that loads the order and persists shipping: integration test against a real Postgres in a container (Testcontainers).
- HTTP route returns the right JSON and status codes: component test with the DB faked or real.
- Checkout page shows "Free shipping" after login and payment: one E2E test in Playwright for the happy path only.
- Mobile app and backend agree on the response schema: a contract test.

## Pitfalls

- **Testing implementation, not behaviour.** Asserting private calls or call order breaks on harmless refactors. Assert outputs and observable effects.
- **Mock everything.** The test passes while production fails because the real wiring was never exercised. Mix in integration tests.
- **Slow, flaky E2E suites.** Keep them to critical journeys, run in parallel, avoid fixed sleeps, and treat a flake as a bug.
- **Coverage as a target.** Developers write assertion-free tests to hit the number. Review changed-line coverage and use mutation testing on critical modules.
- **Shared mutable test data.** Tests that depend on order or on leftover rows fail randomly. Create and clean data per test.
- **Testing the framework.** Do not assert that a getter returns what a setter set, or that your ORM can save a row.
- **Snapshot overuse.** Large snapshots get approved blindly. Keep them small and meaningful.
- **Skipping the failing step in TDD.** If you never saw red, you do not know the test can fail.

> **Note:** A bug found in production should become a test first. Write the failing regression test at the lowest level that reproduces it, then fix the code.

## Revision questions

<details>
<summary>Explain the test pyramid and why you should not invert it.</summary>

Many fast unit tests at the bottom, fewer integration tests, very few E2E tests at the top. Higher-level tests are slower, flakier, and harder to diagnose, so an inverted pyramid (ice-cream cone) gives slow feedback and costly maintenance. Push each check down to the cheapest level that can catch the bug. The testing trophy is a variant that emphasises integration tests.

</details>

<details>
<summary>What is the difference between a mock, a stub and a fake?</summary>

A stub returns canned data. A mock has expectations about how it is called and fails if they are not met (behaviour verification). A fake is a lightweight working implementation such as an in-memory repository. A spy records calls for later assertions. Prefer fakes and state assertions to reduce coupling to implementation.

</details>

<details>
<summary>Walk me through the TDD loop and its benefits and drawbacks.</summary>

Red: write a failing test. Green: write minimal code to pass. Refactor: clean up with tests green. Benefits: small steps, decoupled design, regression suite, tests proven able to fail. Drawbacks: upfront discipline, poor fit for exploratory spikes or UI layout, and tests written against a bad design must be rewritten.

</details>

<details>
<summary>Why is 100% code coverage not a guarantee of quality?</summary>

Coverage only shows code executed, not code verified. Tests with no assertions, or that miss edge cases and wrong branches, still hit 100%. It also ignores missing code (a missing validation has no lines to cover). Use mutation testing, review of assertions, and risk-based coverage instead.

</details>

<details>
<summary>How would you test the interaction between two microservices without running both in CI?</summary>

Consumer-driven contract testing with Pact: the consumer's tests generate a contract of expected requests and responses; the provider verifies it against its real implementation in its own pipeline; a broker tracks verification and `can-i-deploy` gates releases. This catches breaking API changes without a shared environment.

</details>

<details>
<summary>A test fails once in 20 runs. What do you do?</summary>

Treat it as a real defect. Reproduce by looping it, check for shared state, time, randomness, ordering, and async races; inject clocks and seeds, isolate data, wait on conditions rather than sleeping. Quarantine only briefly with a ticket, because flaky tests train the team to ignore failures.

</details>

## Related

- [[clean-code-refactoring]] for the refactoring step that TDD relies on
- [[concurrency-concepts]] for the races behind many flaky tests
- [[software-architecture]] for hexagonal designs that make code easy to test
- [[owasp-top-10]] for security testing targets
- [[backend/testing-backend]] for backend-specific test setups
- [[javascript/typescript-basics]] and [[react/react-testing]] for JS-side testing
- [[code-review-collaboration]] for reviewing tests
