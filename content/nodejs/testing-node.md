---
title: "Testing Node apps"
summary: "Writing automated tests for Node code: the built-in node:test runner and assert, Vitest and Jest, test doubles (mocks, stubs, fake timers), API tests with supertest, and coverage."
parent: null
order: 80
level: intermediate
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/test.html
  - https://nodejs.org/api/assert.html
  - https://vitest.dev/guide/
  - https://vitest.dev/guide/mocking.html
  - https://jestjs.io/docs/getting-started
  - https://github.com/ladjs/supertest
  - https://martinfowler.com/articles/practical-test-pyramid.html
---

## TL;DR

A **test** is code that runs your code with known inputs and checks the outputs, so you find bugs before users do and can change code without fear. Node ships its own test runner, **`node:test`**, plus the **`node:assert`** module, which is enough for many projects with zero dependencies. **Vitest** and **Jest** are popular third-party runners with richer mocking, watch mode and TypeScript support. To test an HTTP API without starting a real server on a port, use **supertest** (or Fastify's `inject`). Write many fast unit tests, fewer integration tests, and a handful of end-to-end tests, and replace slow or unpredictable dependencies (network, clock) with **test doubles**.

## Explained simply

### The problem, before any jargon

You change one line in a price calculator to fix a rounding bug. Did you just break discounts, tax, or the empty cart? Without tests, the only way to know is to click through the app by hand, every time, for every feature. Nobody does that reliably, so bugs reach users, and people become afraid to touch old code.

A **test** is a small piece of code that runs your code with inputs you chose and checks that the output is what you expected. Once written, it runs in milliseconds, as often as you like. A folder of tests turns "I hope nothing broke" into a list of green ticks (or a red cross pointing at exactly what broke).

### The picture to keep in your head

Think of a car factory with an inspection department.

- An inspector follows a checklist item such as "the bolt must have a 10 mm thread". Each checklist item is one **test case**: one `test()` or `it()` block that checks one behaviour.
- Checklist items for the same part are grouped on one sheet. That sheet is a **test suite**, usually created with `describe()`.
- The actual measuring step ("is it 10 mm? if not, stop and report") is an **assertion**: a line such as `assert.equal(actual, expected)` that throws an error when the two do not match. A thrown error is how a test fails.
- The inspection manager who collects all the sheets, runs every check, and prints the report is the **test runner**. Node has one built in, `node --test`, together with the `node:assert` module. **Vitest** and **Jest** are popular runners you install from npm; they do the same job with extra conveniences.
- Before each check, the inspector lays out the same sample parts on a clean bench. That known starting data is a **fixture**, and the code that prepares or cleans the bench (`beforeEach`, `afterEach`) is a **hook**.

The factory also checks at three scales. A **unit test** checks one part on a bench (one function). An **integration test** bolts a few parts together (your routes plus validation plus a data layer). An **end-to-end test** drives the finished car on a track (a real browser against the deployed system). Bench checks are fast and cheap, track runs are slow and expensive, so you do many of the first and few of the last. That shape is called the **test pyramid**.

Finally, some parts depend on things outside the factory. When testing the radio, you do not want a real radio station that might be off air. You plug in a box that always plays the same song. Any such stand-in is a **test double** (often loosely called a **mock**). If you need to know what happens after an hour of driving, you do not wait an hour: you wind a fake clock forward. That is **fake timers**.

### Step by step: one test file, by hand

Take this function and one test from it:

```js
export function totalPrice(items, { taxRate = 0 } = {}) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return Math.round(subtotal * (1 + taxRate) * 100) / 100;
}

test('applies tax and rounds to cents', () => {
  assert.equal(totalPrice([{ price: 9.99, qty: 1 }], { taxRate: 0.2 }), 11.99);
});
```

Here is what happens when you type `node --test`:

1. The runner searches the project for files with test-like names such as `price.test.js` and loads each one.
2. It finds the `test(...)` call and runs the function inside it. This follows the pattern **Arrange, Act, Assert**: the arguments are the arranged inputs, calling `totalPrice` is the act, `assert.equal` is the check.
3. Inside `totalPrice`, the values move like this:

| Step | Value |
| --- | --- |
| subtotal = 9.99 x 1 | 9.99 |
| x (1 + 0.2) | 11.988 |
| x 100 | 1198.8 |
| Math.round | 1199 |
| / 100 | 11.99 |

4. `assert.equal(11.99, 11.99)` finds the values identical and does nothing. No error was thrown, so the runner records a pass and prints a tick.
5. Now imagine someone deletes the rounding. The function returns 11.988, `assert.equal` throws, and the runner prints a cross with "expected 11.99, actual 11.988". You learn about the bug in under a second, without opening a browser.

### Why test doubles and injection matter

Real dependencies cause two problems: they are slow (a network call), and they are unpredictable (the API is down, the clock moved). A test that sometimes passes and sometimes fails for no code reason is called **flaky**, and flaky tests teach people to ignore red crosses.

The kinds of double, in one sentence each:

- A **stub** returns a canned answer, like a fake `fetch` that always says `{ tempC: 21 }`.
- A **spy** records how it was called, so you can check "was this called exactly once, with `city=Pune`?".
- A **mock**, strictly, is a stub plus expectations about calls; in practice every library uses the word for all of these.
- A **fake** is a small working version, such as an in-memory list of users instead of a real database.

To swap a real dependency for a double, the code must let you. The simplest way is **dependency injection**: pass dependencies in as parameters, with the real thing as the default. A weather client written as `createWeatherClient({ fetchImpl = fetch, now = Date.now })` can be handed a stub fetch and a clock that you move by hand, so "60 seconds later" takes zero real time.

### Testing an HTTP API without a port

For a web API you want to send real HTTP requests to your routes. Starting a server on port 3000 in every test file causes clashes when files run in parallel. **supertest** solves this: you give it your Express app object, it opens a temporary port by itself, sends the request, and hands you the response to check (status code, JSON body). Fastify has the same idea built in as `app.inject()`. For this to work, build the app in one file and call `listen()` in another, so tests can import the app without starting a server.

### How you will use this

- Run `node --test` for small libraries or services where you want zero dependencies.
- Pick Vitest for most new apps, especially TypeScript ones; keep Jest where a codebase already uses it.
- When a test needs the network, a payment provider or the time, inject a double instead of calling the real thing.
- When a test passes but you are unsure it checks anything, break the code on purpose and confirm the test turns red.
- Always `await` async checks and supertest requests, or the test can finish before the check runs and pass falsely.
- Read coverage reports as "what code ran", not "what code is correct".

## Core idea

### Vocabulary

| Term | Meaning |
| --- | --- |
| **Test runner** | A program that finds test files, runs them, and reports pass or fail (`node --test`, `vitest`, `jest`). |
| **Assertion** | A check that throws if something is not as expected, e.g. `assert.equal(actual, expected)`. |
| **Test suite** | A group of related tests, usually created with `describe`. |
| **Test case** | One `test()` or `it()` block checking one behaviour. |
| **Fixture** | Known data or state a test starts from (a sample user, a seeded database). |
| **Hook** | Setup or teardown code: `before`, `beforeEach`, `afterEach`, `after`. |
| **Test double** | Any stand-in for a real dependency during a test. |
| **Coverage** | The percentage of lines or branches your tests executed. |

A good test follows **Arrange, Act, Assert**: set up inputs, call the code, check the result. Each test should be independent: it must not rely on another test having run first.

### Kinds of tests and the test pyramid

| Kind | Tests | Speed | Example |
| --- | --- | --- | --- |
| **Unit** | One function or class in isolation | Milliseconds | `totalPrice()` returns the right number |
| **Integration** | Several parts together, often with a real database or HTTP layer | Tens to hundreds of ms | `POST /users` stores a row and returns 201 |
| **End-to-end (E2E)** | The whole deployed system as a user sees it | Seconds | Sign up in a browser and receive an email |

The **test pyramid** is the guideline to have many unit tests at the bottom, fewer integration tests in the middle, and very few E2E tests at the top, because tests higher up are slower and more fragile but closer to reality.

```mermaid
flowchart TB
  E["E2E: few, slow, realistic"] --> I["Integration: some, medium speed"]
  I --> U["Unit: many, fast, isolated"]
```

### The runners compared

| | `node:test` | Vitest | Jest |
| --- | --- | --- | --- |
| Install | Built in (stable since Node 20) | `npm i -D vitest` | `npm i -D jest` |
| Run | `node --test` | `npx vitest` | `npx jest` |
| ESM support | Native | Native | Still needs config or flags for native ESM |
| TypeScript | Works with Node's type stripping (see [[typescript-node]]) | Built in (via Vite/esbuild) | Needs ts-jest or Babel/SWC |
| API | `test`, `describe`/`it`, `node:assert`, `mock` | Jest-compatible `expect`, `vi` | `expect`, `jest` |
| Watch mode | `node --test --watch` | Default in a terminal | `--watch` |
| Coverage | `--experimental-test-coverage` | `--coverage` (V8 or Istanbul) | `--coverage` |
| Module mocking | `mock.module()` (still experimental) | `vi.mock()` | `jest.mock()` |

Rough guidance: `node:test` for libraries and small services where you want no dependencies; Vitest for most new apps, especially TypeScript or anything already using Vite; Jest when an existing codebase or framework (for example the default [[nestjs]] template) already uses it. Vitest 4 and Jest 30 are the current majors at the time of writing.

### Test doubles

Real dependencies such as a payment API, the system clock or a database make tests slow and **flaky** (passing or failing randomly). A **test double** replaces them:

| Double | What it does | Example |
| --- | --- | --- |
| **Stub** | Returns canned answers | A fake `fetch` that always returns `{ tempC: 21 }` |
| **Spy** | Records how it was called, may call through to the real thing | Count how many times `sendEmail` ran |
| **Mock** | A stub plus expectations about calls | "`charge` must be called once with 499" |
| **Fake** | A working lightweight implementation | An in-memory repository instead of Postgres |
| **Fake timers** | Replace `setTimeout`/`Date` with a controllable clock | Jump 60 seconds forward instantly |

In practice most libraries call all of these "mocks". `mock.fn()` in `node:test`, `vi.fn()` in Vitest and `jest.fn()` in Jest all create a function that records its calls and can return whatever you tell it.

The easiest way to make code testable is **dependency injection**: pass dependencies in as parameters (with real defaults) instead of importing them deep inside the function. Then a test can hand in a double without any module-mocking magic. Examples 2 and 3 use this.

### How an API test with supertest works

**supertest** takes your Express (or any `http` request handler) app object, starts it on a temporary port internally, sends a real HTTP request, and gives you the response to assert on. No manual `listen()`, no port clashes. This makes it an integration test of routing, middleware, validation and serialisation together. Fastify has the same idea built in as `app.inject()`.

```mermaid
sequenceDiagram
  participant T as Test
  participant S as supertest
  participant A as Express app
  participant R as Fake repository
  T->>S: request(app).post("/users")
  S->>A: real HTTP on ephemeral port
  A->>R: save(user)
  R-->>A: saved user
  A-->>S: 201 JSON
  S-->>T: response object
  T->>T: assert status and body
```

## Example

The examples use Node 22+ and ES modules (`"type": "module"` in `package.json`).

### 1. Simple: unit tests with `node:test` and `node:assert`

```js
// price.js
export function totalPrice(items, { taxRate = 0 } = {}) {
  if (!Array.isArray(items)) throw new TypeError('items must be an array');
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return Math.round(subtotal * (1 + taxRate) * 100) / 100; // round to cents
}
```

```js
// price.test.js  (node --test finds files named *.test.js, *-test.js, test-*.js and more)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict'; // strict mode: equal means ===
import { totalPrice } from './price.js';

describe('totalPrice', () => {
  test('sums price times quantity', () => {
    assert.equal(totalPrice([{ price: 2.5, qty: 2 }, { price: 1, qty: 3 }]), 8);
  });

  test('applies tax and rounds to cents', () => {
    assert.equal(totalPrice([{ price: 9.99, qty: 1 }], { taxRate: 0.2 }), 11.99); // 11.988 -> 11.99
  });

  test('empty cart costs nothing', () => {
    assert.equal(totalPrice([]), 0);
  });

  test('rejects non-arrays', () => {
    // check both the error type and part of its message
    assert.throws(() => totalPrice('nope'), { name: 'TypeError', message: /must be an array/ });
  });
});
```

```bash
node --test --test-reporter=spec
```

Expected output (timings vary):

```text
▶ totalPrice
  ✔ sums price times quantity (0.41ms)
  ✔ applies tax and rounds to cents (0.09ms)
  ✔ empty cart costs nothing (0.09ms)
  ✔ rejects non-arrays (1.51ms)
✔ totalPrice (2.96ms)
ℹ tests 4
ℹ suites 1
ℹ pass 4
ℹ fail 0
```

In an interactive terminal `spec` is already the default reporter; in CI the default is TAP, so set the reporter explicitly if you want readable logs.

### 2. Typical: test doubles for the network and the clock

The client below fetches a temperature and caches it for 60 seconds. Because `fetchImpl` and `now` are injected, the test can control both.

```js
// weather.js
export function createWeatherClient({ fetchImpl = fetch, now = Date.now } = {}) {
  let cache = null;
  return {
    async temperature(city) {
      if (cache && cache.city === city && now() - cache.at < 60_000) return cache.value;
      const res = await fetchImpl(`https://api.example.com/weather?city=${encodeURIComponent(city)}`);
      if (!res.ok) throw new Error(`weather API returned ${res.status}`);
      const { tempC } = await res.json();
      cache = { city, value: tempC, at: now() };
      return tempC;
    },
  };
}
```

```js
// weather.test.js
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createWeatherClient } from './weather.js';

// A stub that looks enough like a fetch Response for our code
function fakeResponse(body, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

test('calls the API once and then uses the cache', async () => {
  const fetchImpl = mock.fn(async () => fakeResponse({ tempC: 21 })); // spy + stub
  let clock = 1_000;
  const client = createWeatherClient({ fetchImpl, now: () => clock }); // fake clock

  assert.equal(await client.temperature('Pune'), 21);
  clock += 30_000; // 30 s later: still cached
  assert.equal(await client.temperature('Pune'), 21);

  assert.equal(fetchImpl.mock.callCount(), 1);
  assert.match(fetchImpl.mock.calls[0].arguments[0], /city=Pune/); // inspect the recorded call
});

test('refetches after 60 seconds', async () => {
  const fetchImpl = mock.fn(async () => fakeResponse({ tempC: 25 }));
  let clock = 0;
  const client = createWeatherClient({ fetchImpl, now: () => clock });
  await client.temperature('Pune');
  clock += 61_000; // cache expired
  await client.temperature('Pune');
  assert.equal(fetchImpl.mock.callCount(), 2);
});

test('throws a helpful error when the API fails', async (t) => {
  // t.mock is scoped to this test and reset automatically afterwards
  const fetchImpl = t.mock.fn(async () => fakeResponse({}, 503));
  const client = createWeatherClient({ fetchImpl });
  await assert.rejects(client.temperature('Pune'), /returned 503/); // await the rejection check
});
```

```bash
node --test --test-reporter=spec weather.test.js
```

Expected output:

```text
✔ calls the API once and then uses the cache (1.22ms)
✔ refetches after 60 seconds (0.32ms)
✔ throws a helpful error when the API fails (0.53ms)
ℹ tests 3
ℹ pass 3
ℹ fail 0
```

The same test in Vitest would use `vi.fn()` and `expect(fetchImpl).toHaveBeenCalledTimes(1)`; the structure is identical. For code that uses `setTimeout` directly, `node:test` offers `mock.timers.enable({ apis: ['setTimeout'] })` and `mock.timers.tick(ms)`, and Vitest offers `vi.useFakeTimers()` and `vi.advanceTimersByTime(ms)`.

### 3. Real-world: API tests for an Express app with supertest and Vitest

Separate creating the app from starting it, so tests can import the app without opening a port.

```bash
npm install express
npm install -D vitest supertest
```

```js
// app.js - builds the app; the repository is injected
import express from 'express';

export function createApp({ users }) {
  const app = express();
  app.use(express.json());

  app.post('/users', async (req, res) => {
    const { name, email } = req.body ?? {};
    if (!name || !email?.includes('@')) return res.status(400).json({ error: 'name and valid email required' });
    const user = await users.save({ name, email });
    res.status(201).json(user);
  });

  app.get('/users/:id', async (req, res) => {
    const user = await users.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'not found' });
    res.json(user);
  });

  return app;
}
```

```js
// server.js - the only file that listens on a real port
import { createApp } from './app.js';
import { PostgresUsers } from './db.js'; // real implementation, not used in tests
createApp({ users: new PostgresUsers() }).listen(3000);
```

```js
// app.test.js
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

// A fake: a real, in-memory implementation of the repository interface
function inMemoryUsers() {
  const rows = new Map();
  return {
    async save(u) { const user = { id: String(rows.size + 1), ...u }; rows.set(user.id, user); return user; },
    async findById(id) { return rows.get(id) ?? null; },
  };
}

describe('users API', () => {
  let app;
  beforeEach(() => { app = createApp({ users: inMemoryUsers() }); }); // fresh state per test

  it('creates a user', async () => {
    const res = await request(app)
      .post('/users')
      .send({ name: 'Ana', email: 'ana@example.com' }) // sent as JSON
      .expect('content-type', /json/)
      .expect(201);
    expect(res.body).toEqual({ id: '1', name: 'Ana', email: 'ana@example.com' });
  });

  it('rejects an invalid email', async () => {
    const res = await request(app).post('/users').send({ name: 'Ana', email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/valid email/);
  });

  it('returns 404 for an unknown user', async () => {
    await request(app).get('/users/42').expect(404);
  });

  it('reads back a created user', async () => {
    await request(app).post('/users').send({ name: 'Bo', email: 'bo@example.com' });
    const res = await request(app).get('/users/1').expect(200);
    expect(res.body.name).toBe('Bo');
  });
});
```

```bash
npx vitest run --coverage   # first run asks to install @vitest/coverage-v8
```

Expected output (abridged):

```text
 ✓ app.test.js (4 tests) 38ms
   ✓ users API > creates a user
   ✓ users API > rejects an invalid email
   ✓ users API > returns 404 for an unknown user
   ✓ users API > reads back a created user

 Test Files  1 passed (1)
      Tests  4 passed (4)

 % Coverage report from v8
 File    | % Stmts | % Branch | % Funcs | % Lines
 app.js  |     100 |      100 |     100 |     100
```

For a full integration test you would swap `inMemoryUsers()` for the real Postgres repository pointed at a throwaway test database (for example one started by Testcontainers or Docker Compose in CI).

## Pitfalls

- **Forgetting to `await` async assertions.** `assert.rejects(...)` and supertest requests return promises. Without `await`, the test finishes before the check runs and passes even when the code is broken. Always `await` them, and make test functions `async`.
- **Tests that depend on each other.** If test B only passes because test A created a user, running B alone or in a different order fails. Create fresh state in `beforeEach`, as Example 3 does.
- **Calling `listen()` in the module you test.** Importing a file that starts a server on port 3000 makes parallel test files clash with `EADDRINUSE`. Export the app from one file and listen in another.
- **Over-mocking.** If every collaborator is mocked, tests only prove that your code calls mocks in a certain order, and they break on every refactor. Mock at boundaries you do not control (network, clock, payment provider) and use fakes or real implementations elsewhere.
- **Real time and randomness.** Tests that use `Date.now()`, `setTimeout` with real delays, or random data become slow and flaky. Inject a clock or use fake timers, and seed or fix random values.
- **Chasing 100% coverage.** Coverage shows what ran, not whether you checked the right thing. A test without meaningful assertions still adds coverage. Aim for good coverage of important logic and edge cases, not a number.
- **Mixing runners' APIs.** `jest.fn()` does not exist in Vitest (`vi.fn()`), and `expect` is not in `node:test` (use `node:assert`). Copying snippets between them causes confusing "is not defined" errors.

> **Note:** The single biggest step towards easy testing is design, not tools: pass dependencies in (database, HTTP client, clock) instead of creating them inside your functions, and separate building the app from starting the server.

## Revision questions

<details>
<summary>What is the difference between a stub, a spy and a fake?</summary>

A stub returns canned responses. A spy records how it was called (arguments, count) and may also call through to the real implementation. A fake is a simplified working implementation, such as an in-memory repository, that behaves like the real thing without its cost.

</details>

<details>
<summary>Why does the test pyramid recommend many unit tests and few end-to-end tests?</summary>

Unit tests are fast, precise about what broke, and stable, so you can afford thousands. End-to-end tests are slow, expensive to maintain and can fail for unrelated reasons such as network hiccups, so you keep only a few for the most critical user journeys.

</details>

<details>
<summary>What would happen if you wrote `assert.rejects(promise, /oops/)` without `await` and the promise resolved instead?</summary>

The test function would return before the assertion settled, so the test would be reported as passing, and the failure would surface later as an unhandled rejection or not at all. Always `await` async assertions.

</details>

<details>
<summary>What does supertest do that saves you from managing ports?</summary>

It accepts an app or request handler, binds it to an ephemeral port internally for the request, sends a real HTTP request, and closes it afterwards. Tests never call `listen()` themselves, so parallel test files do not fight over a fixed port.

</details>

<details>
<summary>When would you choose `node:test` over Vitest?</summary>

When you want zero dependencies, such as for a small library or service, or when you want to stay close to the platform. Choose Vitest when you want mature module mocking, a Jest-style `expect` API, snapshot testing, or tight TypeScript and Vite integration.

</details>

<details>
<summary>Practical: write a `node:test` test proving `debounce(fn, 100)` calls `fn` only once when called 3 times within 50 ms, without really waiting.</summary>

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debounce } from './debounce.js';

test('debounce collapses rapid calls', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // fake clock for this test
  const fn = t.mock.fn();
  const d = debounce(fn, 100);
  d(); t.mock.timers.tick(20); d(); t.mock.timers.tick(20); d();
  t.mock.timers.tick(100); // jump past the delay
  assert.equal(fn.mock.callCount(), 1);
});
```

</details>

## Related

- [[express-fastify]]
- [[nestjs]]
- [[typescript-node]]
- [[async-patterns]]
- [[backend/testing-backend]]
- [[devops/ci-cd-pipelines]]
