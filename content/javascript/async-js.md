---
title: "Promises and async/await"
summary: "Asynchronous JavaScript from callbacks to promises to async/await: chaining, error handling, Promise.all/allSettled/race/any, sequential vs parallel work, timeouts and cancellation with AbortController."
parent: null
order: 60
level: intermediate
tags: [javascript, async, promises]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
  - https://developer.mozilla.org/en-US/docs/Web/API/AbortController
  - https://tc39.es/ecma262/#sec-promise-objects
---

## TL;DR

JavaScript runs your code on one thread, so slow work (network, timers, disk) is started and finished later through callbacks. A **Promise** is an object representing a future result (pending, then fulfilled or rejected). `async/await` is syntax that lets you write promise code in a straight-line style. Master the combinators (`all`, `allSettled`, `race`, `any`), know how errors propagate, and cancel work with `AbortController`.

## Explained simply

### The problem, before any jargon

JavaScript runs your code on a single thread: it does one thing at a time. Yet a web page constantly has to wait for slow things: a network request takes 300 ms, a timer fires in 2 seconds, a file read in Node takes a while. If the code simply stopped and waited, the whole page would freeze, with no clicks and no scrolling, until the answer arrived.

So JavaScript never waits on the spot. It starts the slow job, hands the actual waiting to the browser or Node in the background, and carries on running other code. When the job finishes, a piece of your code is scheduled to run with the result. This is **asynchronous** code. The hard part is writing it so that you can still read it top to bottom, handle errors in one place, and say "do these three things, then that". Over the years the language gained three styles for this: **callbacks**, **promises**, and **async/await**.

### The picture to keep in your head

Think of a busy restaurant with a pager system.

- You order at the counter. That is **starting an async operation**, such as `fetch(url)`.
- Instead of food, you get a **pager**. That is a **Promise**: an object that stands for a result that does not exist yet.
- While the kitchen cooks, the pager is **pending**. You go and sit down; the restaurant keeps serving other customers. The thread is free.
- The pager buzzes once, with one of two messages: "your food is ready" (**fulfilled**, with a **value**) or "sorry, we ran out" (**rejected**, with a **reason**, usually an `Error`). After it buzzes it never changes its mind. Fulfilled or rejected is called **settled**.
- Telling a waiter "when my pager buzzes, bring the food to table 4 and then order dessert" is `.then(...)`. Saying "if it says they ran out, order something else instead" is `.catch(...)`. "Whatever happens, return the pager" is `.finally(...)`.
- **`await`** is writing your plan as if you just stood and waited ("get food, then eat it"), while the restaurant still serves everyone else. Only your **`async` function** pauses; the thread does not.
- Before pagers, you left your phone number and the kitchen called you back. That is a **callback**: a function you pass in to be called later. It works, but each step nested inside the previous one, and every call had to check for errors separately.

Where the picture breaks: a real pager can be returned to cancel your order. A promise cannot be cancelled by itself. For that JavaScript has a separate tool, **AbortController**, covered below.

### Step by step: sequential versus parallel

Here `wait(ms, v)` is a helper that returns a promise fulfilled with `v` after `ms` milliseconds.

```js
const wait = (ms, v) => new Promise((resolve) => setTimeout(() => resolve(v), ms));

async function main() {
  console.log("start");
  const a = await wait(300, "A");
  const b = await wait(200, "B");
  console.log(a, b);
  const [c, d] = await Promise.all([wait(300, "C"), wait(200, "D")]);
  console.log(c, d);
}

main();
console.log("main returned");
```

Trace it with a clock:

| Time | What happens | Printed |
| --- | --- | --- |
| 0 ms | `main` starts, prints | `start` |
| 0 ms | `wait(300)` starts; `await` pauses `main`, which hands back a pending promise | |
| 0 ms | the line after `main()` runs, because the thread is free | `main returned` |
| 300 ms | first pager buzzes, `a = "A"`; `wait(200)` starts, `main` pauses again | |
| 500 ms | second buzzes, `b = "B"` | `A B` |
| 500 ms | `wait(300)` and `wait(200)` **both start now**; `Promise.all` waits for both | |
| 700 ms | D is ready, but `all` keeps waiting for C | |
| 800 ms | C is ready, `all` fulfils with `["C", "D"]` in input order | `C D` |

Two lessons. First, `main returned` prints before `A B`: an `async` function returns at its first `await`, and the caller keeps going. Second, two `await`s in a row cost 300 + 200 = 500 ms, while starting both and awaiting `Promise.all` costs only the slowest, 300 ms. When jobs do not depend on each other, start them all first, then wait.

### How errors travel

A chain of `.then` calls is like an assembly line with a detour lane. If any step throws, or a promise rejects, every following `.then` is skipped until the first `.catch`. Whatever `.catch` returns becomes a normal value again, so the line continues from there. With `async/await` the same thing is written as an ordinary `try { ... } catch (err) { ... }` around the `await`s.

Two traps catch almost everyone:

- `fetch` only rejects when the network itself fails. A 404 or 500 reply is still a fulfilled promise, so you must check `res.ok` and throw yourself.
- A rejected promise that nobody `await`s or `.catch`es becomes an **unhandled rejection**. Browsers report it in the console; Node 15 and later crash the process by default.

### The four ways to wait for a group

All four take a list of promises.

- **`Promise.all`**: wait for every one to fulfil and get all the values. Rejects as soon as **one** rejects (the others keep running, their results are ignored).
- **`Promise.allSettled`**: wait for every one to finish, then get a report of each: `{ status: "fulfilled", value }` or `{ status: "rejected", reason }`. Never rejects.
- **`Promise.race`**: take whichever finishes first, success or failure. Classic use: race the real work against a timer.
- **`Promise.any`**: take the first one that **succeeds**. Only rejects (with an `AggregateError`) if all of them fail. Useful for several mirrors of the same data.

### Stopping work you no longer need

Because promises cannot be cancelled, you create an **AbortController** and pass its `signal` to the operation, for example `fetch(url, { signal })`. Calling `controller.abort()` makes the fetch stop and its promise reject with an `AbortError`. `AbortSignal.timeout(5000)` gives you a signal that aborts itself after 5 seconds, which is the cleanest way to add a timeout.

### How to spot it

- A list of items loads in a time equal to the sum of each request: an `await` inside a `for` loop where `Promise.all` would do.
- A JSON parse error or an error page rendered as data after a 404: a missing `res.ok` check.
- "Uncaught (in promise)" in the console: a promise with no `.catch` and no `await` inside `try`.
- A function that returns `Promise { <pending> }` when you expected data: you forgot `await`.
- Stale results appearing after the user moved on: start a new request, abort the old one with `AbortController`.
- Hundreds of requests fired at once and the API answering 429 (too many requests): add a concurrency limit instead of mapping everything into `Promise.all`.

## Core idea

### Why asynchronous code exists

A JavaScript engine executes one piece of code at a time. If `fetch` blocked until the response arrived, the page would freeze. Instead the runtime (browser or Node) does the waiting off-thread and queues a **callback** when it is done. Details of the queues are in [[browser-event-loop]].

### Style 1: callbacks

A **callback** is a function passed to another function to be called later.

```js
readFile("a.txt", (err, data) => {
  if (err) return handle(err);
  readFile("b.txt", (err2, data2) => { /* ... deeper ... */ });
});
```

Problems: **callback hell** (nesting), scattered error handling (every callback must check `err`), **inversion of control** (you trust the library to call you once, on time, with the right arguments) and no easy way to wait for several things. Node's convention is the **error-first callback** `(err, result)`; `util.promisify` converts such functions to promises.

### Style 2: promises

A **Promise** has one of three states: **pending**, **fulfilled** (with a value) or **rejected** (with a reason). Once settled it never changes (it is **immutable** and can be consumed many times).

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> fulfilled: resolve(value)
  pending --> rejected: reject(reason) or throw
  fulfilled --> [*]
  rejected --> [*]
```

Creating and consuming:

```js
const p = new Promise((resolve, reject) => {   // the executor runs synchronously
  setTimeout(() => resolve(42), 100);
});
p.then((v) => v + 1)                 // returns a NEW promise
 .then((v) => { throw new Error("boom"); })
 .catch((e) => "recovered")          // handles a rejection, returns a fulfilled promise
 .finally(() => console.log("done")); // cleanup, passes the result through
```

Chaining rules:

- `.then(onFulfilled, onRejected)` always returns a new promise.
- Whatever the handler returns becomes the next promise's value; if it returns a promise (or thenable), the chain **waits for it** (flattening).
- If the handler throws, the next promise is rejected.
- `.catch(fn)` is `.then(undefined, fn)`; a rejection skips ahead to the nearest rejection handler.
- Handlers always run **asynchronously** as **microtasks**, even if the promise is already settled.
- Helpers: `Promise.resolve(x)`, `Promise.reject(e)`, `Promise.withResolvers()` (ES2024: returns `{ promise, resolve, reject }`) and `Promise.try(fn)` (recent engines; wraps sync-or-async code so sync throws become rejections).

### Style 3: async/await

An `async` function always returns a promise. `await expr` pauses that function until the promise settles, then resumes with the value or throws the rejection reason, while the thread stays free for other work.

```js
async function loadUser(id) {
  try {
    const res = await fetch(`/api/users/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does NOT reject on 404/500
    return await res.json();
  } catch (err) {
    console.error(err);
    throw err;                                             // rethrow if the caller should know
  } finally {
    hideSpinner();
  }
}
```

Facts:

- `await` can be used at the top level of ES modules (top-level await).
- `return await p` inside `try/catch` is needed to catch `p`'s rejection locally; `return p` skips the catch.
- `await` on a non-promise wraps it in a resolved promise (still yields to the microtask queue).
- An unhandled rejection fires `unhandledrejection` in browsers; in Node 15+ it terminates the process by default.

### Promise combinators (all the types)

| Combinator | Resolves when | Rejects when | Result | Use when |
| --- | --- | --- | --- | --- |
| `Promise.all(iterable)` | All fulfil | **First** rejection (others keep running) | Array of values, in input order | Independent tasks that must all succeed |
| `Promise.allSettled(iterable)` | All settle | Never | Array of `{ status, value / reason }` | Want every outcome, partial success is fine |
| `Promise.race(iterable)` | First to **settle** | First settles as rejection | That value or reason | Timeouts, first response wins (including errors) |
| `Promise.any(iterable)` | First to **fulfil** | All reject (`AggregateError`) | First value | Redundant mirrors, fastest successful source |
| `Promise.withResolvers()` | When you call `resolve` | When you call `reject` | `{ promise, resolve, reject }` | Bridging event-based code without nesting the executor |
| `Promise.try(fn)` | `fn` returns / resolves | `fn` throws / rejects | Promise | Uniform handling of sync-or-async functions |

An empty array: `all` and `allSettled` fulfil with `[]`; `race` never settles; `any` rejects.

### Sequential versus parallel

Each `await` in a loop waits for the previous one. Start tasks first, wait later:

```js
// Sequential: total time = sum of times
for (const id of ids) results.push(await getUser(id));

// Parallel: total time = slowest
const results = await Promise.all(ids.map(getUser));
```

Unbounded parallelism can overwhelm a server or API rate limit; use a **concurrency limit** (a small pool, `p-limit`, or batching) when `ids` is large.

### Other common patterns

- **Retry with backoff**: loop, `await sleep(2 ** attempt * 100 + jitter)`, give up after N tries; retry only idempotent operations.
- **Timeout**: `Promise.race([work, timeout])`, or better, an abort signal (below).
- **Promisify** a callback API: wrap in `new Promise`.
- **Async iteration**: `for await (const chunk of stream)` consumes async iterables (streams, paginated APIs, async generators).
- **Memoise the promise** (not the value) so concurrent callers share a single in-flight request.

### Cancellation with AbortController

Promises themselves cannot be cancelled. The standard approach is an **AbortController**: it produces a `signal` you pass to cancellable APIs; calling `abort()` makes them reject with an `AbortError` (a `DOMException`).

```js
const controller = new AbortController();
const p = fetch(url, { signal: controller.signal });
controller.abort();                       // p rejects with DOMException name "AbortError"
```

Helpers: `AbortSignal.timeout(ms)` (aborts with `TimeoutError`) and `AbortSignal.any([sigA, sigB])` (abort when any aborts). `fetch`, `addEventListener` (`{ signal }`), Node's `fs/promises`, `timers/promises`, `http` and streams accept signals. Your own functions should accept a `signal`, check `signal.aborted` or `signal.throwIfAborted()` between steps, and listen for the `abort` event to stop work and release resources. In React, create a controller per effect run and abort in the cleanup function to prevent stale responses.

### Error handling checklist

1. Always `await` or `.catch` promises; a missing handler means an unhandled rejection.
2. Throw `Error` objects (they carry stacks), use `new Error(msg, { cause })` to chain causes.
3. Check `res.ok` for `fetch`.
4. Distinguish expected failures (return a result type or specific error classes) from bugs.
5. Use `allSettled` when one failure should not hide other results.

## Example

### 1. Chaining and error flow

```js
Promise.resolve(1)
  .then((x) => { console.log("a", x); return x + 1; })       // a 1
  .then((x) => { console.log("b", x); throw new Error("fail"); })  // b 2
  .then(() => console.log("skipped"))                         // never runs
  .catch((e) => { console.log("caught", e.message); return 10; }) // caught fail
  .then((x) => console.log("after", x))                       // after 10
  .finally(() => console.log("finally"));                     // finally
```

### 2. Fetch with timeout, cancel and parallel fan-out

```ts
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(5000);                  // abort after 5 s
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const res = await fetch(url, { signal: combined });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

const urls = ["/api/a", "/api/b", "/api/c"];
const outcomes = await Promise.allSettled(urls.map((u) => getJson<unknown>(u)));
for (const o of outcomes) {
  if (o.status === "fulfilled") console.log("ok", o.value);
  else console.warn("failed", o.reason);                      // one failure does not hide the others
}
```

### 3. Retry with exponential backoff and cancellation

```ts
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });

async function retry<T>(fn: () => Promise<T>, tries = 4, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); }
    catch (e) {
      if (attempt >= tries - 1) throw e;
      const delay = 2 ** attempt * 200 + Math.random() * 100;  // backoff plus jitter
      await sleep(delay, signal);
    }
  }
}
```

### 4. Concurrency limit (simple worker pool)

```js
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;                       // safe: single-threaded between awaits
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
```

## Pitfalls

- Forgetting `await`: you get a pending promise instead of the value, and a rejection becomes unhandled.
- `await` inside `for`/`forEach`/`map` serialises work unintentionally, and `forEach(async ...)` does not wait at all. Use `Promise.all(arr.map(...))` for parallelism or `for...of` for deliberate sequence.
- `Promise.all` rejects fast but does not cancel the other tasks; they keep running. Pass a shared `AbortSignal` if you need to stop them.
- `fetch` only rejects on network failure, not on HTTP 4xx/5xx; check `res.ok`.
- Throwing inside a `setTimeout` or event callback is not caught by a surrounding `try/catch` or promise chain; wrap in a promise or handle inside the callback.
- The `new Promise` executor anti-pattern (wrapping a function that already returns a promise) and the "explicit construction" of nested `.then` pyramids; flatten by returning promises.
- `catch` that swallows errors silently (`catch (e) {}`) hides bugs. Log or rethrow.
- Creating promises eagerly: `const jobs = ids.map(getUser)` starts all requests immediately; that is the point of `all`, but it also defeats a concurrency limit.
- Race conditions in UIs: a slow older response arriving after a newer one. Abort the old request or compare a request id.

> **Note:** A promise starts running when it is created, not when you `await` it. A function that returns a promise is a "hot" start; if you need laziness, pass a function (a thunk) and call it later.

## Revision questions

<details>
<summary>What are the three states of a promise, and what does it mean that a promise is "settled"?</summary>

Pending, fulfilled and rejected. Settled means it is no longer pending (fulfilled or rejected). A settled promise never changes state or value again; `then` handlers registered later still run, asynchronously.

</details>

<details>
<summary>Compare Promise.all, allSettled, race and any. When would you choose each?</summary>

`all` returns all values or rejects on the first failure (all tasks required). `allSettled` never rejects and reports each outcome (partial results acceptable). `race` settles with the first settled promise, success or failure (timeouts). `any` fulfils with the first success and rejects with `AggregateError` only if all fail (fastest of several redundant sources).

</details>

<details>
<summary>What does `async/await` compile to or build on? Is `await` blocking?</summary>

An `async` function returns a promise, and each `await` suspends the function (like a generator yield) and schedules its continuation as a microtask when the awaited promise settles. It does not block the thread; other tasks and event handlers run in the meantime.

</details>

<details>
<summary>How do you cancel an in-flight fetch, and can you cancel a promise?</summary>

You cannot cancel a promise itself. You pass an `AbortSignal` from an `AbortController` to the operation (`fetch(url, { signal })`) and call `controller.abort()`; the fetch promise rejects with an `AbortError`. Your own async functions should accept a signal and check it. `AbortSignal.timeout(ms)` creates a signal that aborts automatically.

</details>

<details>
<summary>Why is `for (const id of ids) await getUser(id)` slow, and how would you fix it safely?</summary>

Each request waits for the previous one, so total time is the sum. Start them together with `await Promise.all(ids.map(getUser))`. If the list is large or the server is rate limited, use a concurrency limit (a worker pool or `p-limit`) so only N requests run at once.

</details>

<details>
<summary>What is the difference between `return p` and `return await p` inside a try/catch?</summary>

With `return p` the function returns the promise without waiting, so a rejection happens after the `try` block exits and the local `catch` does not run. `return await p` waits inside the `try`, so a rejection is caught locally (and also keeps a clearer stack trace).

</details>

## Related

- [[browser-event-loop]] for how microtasks and tasks are scheduled
- [[nodejs/event-loop]] for the Node.js phases, `process.nextTick` and `setImmediate`
- [[nodejs/async-patterns]] for Node-specific async patterns and streams
- [[scope-closures-hoisting]] for the closures that every callback depends on
- [[objects-arrays-es]] for array methods used with `Promise.all`
- [[react/react-effects]] for cancelling requests in effect cleanup
- [[react/data-fetching-tanstack-query]] for libraries that handle retries, caching and cancellation for you
- [[backend/resilience-patterns]] for retries, timeouts and circuit breakers at system level
