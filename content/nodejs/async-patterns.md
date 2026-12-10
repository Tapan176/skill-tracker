---
title: "Async patterns"
summary: "The three generations of asynchronous Node code (callbacks, promises, async/await), how errors flow through each, running work in sequence or in parallel with Promise.all/allSettled/race/any, cancellation with AbortSignal, retries and concurrency limits."
parent: null
order: 20
level: intermediate
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks
  - https://nodejs.org/en/learn/asynchronous-work/discover-promises-in-nodejs
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
  - https://nodejs.org/api/util.html#utilpromisifyoriginal
  - https://nodejs.org/api/timers.html#timers-promises-api
  - https://nodejs.org/api/globals.html#class-abortsignal
  - https://nodejs.org/api/process.html#event-unhandledrejection
  - https://nodejs.org/api/events.html#eventsonceemitter-name-options
---

## TL;DR

Asynchronous code starts an operation now and handles the result later. Node evolved three styles: **error-first callbacks** (`fs.readFile(path, (err, data) => ...)`), **promises** (objects that settle later, chained with `.then`), and **async/await** (promises written to look like normal sequential code). Use `async/await` with `try/catch` by default, `Promise.all` to run independent work in parallel, `Promise.allSettled` when you need every result even if some fail, **AbortSignal** to cancel or time out, and a **concurrency limit** so "parallel" never means "10,000 requests at once".

## Explained simply

### The problem, before any jargon

Node runs your JavaScript on a single thread: one worker doing one thing at a time. Reading a file, querying a database or calling an API can take milliseconds to seconds. If that single worker stood and waited for each one, a server would freeze for every user while one request waited on the disk. So Node's I/O functions return immediately and deliver the result *later*. Code written this way is **asynchronous**.

That raises three practical questions: how does your code receive the result later, how do errors reach you, and how do you run several slow things at once without losing control? Node answered the first question three different ways over the years, and you will meet all three in real code.

### The picture to keep in your head

Picture ordering food at a busy food court.

- **Callbacks** are leaving your phone number: "call me when it's ready". You pass a function, and Node calls it when the work finishes. Node's convention is the **error-first callback**: the first argument is an error (or `null` if all went well), the rest are the results, as in `fs.readFile(path, (err, data) => ...)`. When one order depends on another, you leave instructions inside instructions inside instructions. That deep nesting is called **callback hell**, and every level must remember to check `err` by hand.
- A **promise** is the **buzzer** the counter hands you. It is a real object you can hold, pass around or combine with other buzzers. It starts **pending**, then lights up green (**fulfilled**, with a value) or red (**rejected**, with an error). Once it has lit up (**settled**), it never changes. You react with `.then(...)` for green and `.catch(...)` for red.
- **`async`/`await`** is sitting at a table reading until your buzzer goes off. An **`async` function** always returns a promise. Inside it, **`await somePromise`** pauses *that function* until the buzzer lights up, then hands you the value, or throws the error so an ordinary `try/catch` can handle it. The food court (Node's **event loop**) keeps serving everyone else while you wait.

Where the analogy breaks: at a food court, ordering from three counters at once is obvious. In code, writing `await` inside a loop quietly orders from one counter, waits for the food, and only then goes to the next.

### Step by step: one after another versus all at once

Take a fake API call that always takes 100 ms:

```js
import { setTimeout as sleep } from 'node:timers/promises';

async function fetchUser(id) {
  await sleep(100);
  if (id === 3) throw new Error(`user ${id} not found`);
  return { id, name: `user-${id}` };
}
```

**Version A, sequential:** `for (const id of [1, 2]) await fetchUser(id);`

| Time (ms) | What is happening |
| --- | --- |
| 0 | Start user 1, `await` pauses the loop |
| 100 | User 1 arrives; start user 2, pause again |
| 200 | User 2 arrives; loop ends |

Total about **200 ms**.

**Version B, parallel:** `await Promise.all([1, 2].map(fetchUser));`

| Time (ms) | What is happening |
| --- | --- |
| 0 | `map` starts user 1 and user 2 immediately; two buzzers exist |
| 0 | `Promise.all` waits for both buzzers |
| 100 | Both arrive; result is `[user-1, user-2]`, in input order |

Total about **100 ms**. The rule: if steps do not depend on each other, start them all first, then wait for them together.

**Version C, one failure:** `await Promise.all([1, 2, 3].map(fetchUser));`

1. All three calls start at 0 ms.
2. At about 100 ms user 3 rejects with `user 3 not found`.
3. `Promise.all` rejects with that error, so the `await` throws and your `catch` block runs.
4. The successful results for users 1 and 2 are thrown away.

If you want every result even when some fail, use `Promise.allSettled` instead. It never rejects; it gives one report per item:

```text
fulfilled user-1
fulfilled user-2
rejected user 3 not found
```

### The four ways to wait on many buzzers

- **`Promise.all`**: wait for all; fail fast on the first error. For steps that must all succeed.
- **`Promise.allSettled`**: wait for all; report each success or failure. For batch jobs where partial success is fine.
- **`Promise.race`**: take whichever settles first, success or error. For simple timeouts or "whichever answers first".
- **`Promise.any`**: take the first *success*; fail only if every one fails. For fallbacks, such as a backup data source.

One important catch: none of these stop the losers. When `Promise.all` rejects early or `race` picks a winner, the other operations keep running; their results are simply ignored.

### Cancelling, limiting and retrying

**Cancelling.** An **`AbortController`** gives you an **`AbortSignal`**, a "cancel my order" button you pass to operations as `{ signal }`. Calling `controller.abort()` makes them stop and reject with an `AbortError`. `AbortSignal.timeout(2000)` is a ready-made button that presses itself after 2 seconds. `fetch`, `fs` reads and `timers/promises` all accept a signal.

**Limiting.** "Parallel" can go too far. `Promise.all(tenThousandIds.map(fetch))` opens ten thousand connections at once and can run out of sockets, file handles or the remote API's patience. A **concurrency limit** (a **pool**) keeps at most N operations in flight and starts the next one each time one finishes. The food court says "two orders per customer at a time". Libraries such as `p-limit` do this.

**Retrying.** Some failures are temporary: a timeout, a `503 Service Unavailable`, a dropped connection. Retry those with **exponential backoff**, waiting longer each time (for example 50 ms, then 100 ms, then 200 ms), up to a maximum number of attempts. Only retry operations that are safe to repeat (**idempotent**): retrying a payment request might charge the customer twice.

### When nobody handles the red light

A promise that rejects with no `.catch` and no surrounding `try/catch` is an **unhandled rejection**. Since Node 15, the default is to print the error and **exit the process**. That is deliberate: it is better to crash loudly than to lose an error silently. The fix is to add the missing handler, not to silence the crash.

### How to spot it

- `(err, data) => { if (err) ... }` passed as the last argument: old-style callback API. Wrap it with `util.promisify`, or use the promise version (`node:fs/promises`).
- `await` inside a `for` loop over independent items: probably accidentally sequential. Consider `Promise.all`, with a limit if the list is long.
- `items.forEach(async (x) => await save(x))`: nothing waits for the saves, because `forEach` ignores returned promises. Use `for...of` or `Promise.all(items.map(save))`.
- A variable that logs as `Promise { <pending> }`: a missing `await`.
- An empty `catch {}`: an error is being swallowed.
- `EMFILE: too many open files` or rate-limit errors from an API: unbounded parallelism; add a concurrency limit.
- A process that exits with an "unhandled rejection" message: some promise has no error handler.

## Core idea

### Why async at all

Node runs your JavaScript on one thread (see [[event-loop]]). If reading a file or calling an API made that thread wait, the whole server would freeze. So I/O functions return immediately and deliver their result later. The question is only how your code receives that later result, and the answer changed over the years.

### Generation 1: error-first callbacks

A **callback** is a function you pass in, to be called when the work finishes. Node's convention is the **error-first callback**: the first argument is an error (or `null` on success), the rest are results.

```js
fs.readFile('notes.txt', 'utf8', (err, text) => {
  if (err) return console.error(err);  // always check err first, and return
  console.log(text);
});
```

Problems appear as soon as steps depend on each other: each step nests inside the previous one (**callback hell** or the "pyramid of doom"), every level must check `err` manually, and a thrown exception inside a callback cannot be caught by a `try/catch` around the original call because that call has already returned.

### Generation 2: promises

A **promise** is an object standing for a value that will exist later. It is in one of three states:

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Fulfilled: resolve(value)
  Pending --> Rejected: reject(error) or throw
  Fulfilled --> [*]
  Rejected --> [*]
```

Once **settled** (fulfilled or rejected) it never changes again. You attach reactions with `.then(onFulfilled)`, `.catch(onRejected)` and `.finally(cleanup)`. Each `.then` returns a **new** promise, so steps form a flat **chain** instead of a pyramid, and one `.catch` at the end handles an error from any step.

Most Node APIs now have promise versions: `node:fs/promises`, `node:timers/promises`, `node:stream/promises`, `node:dns/promises`, and `fetch`. For an old callback API, `util.promisify(fn)` converts an error-first function into one that returns a promise.

### Generation 3: async/await

`async/await` is syntax on top of promises:

- An **`async` function** always returns a promise. `return x` fulfils it with `x`; `throw err` rejects it.
- **`await promise`** pauses the async function (not the thread) until the promise settles, then gives you its value or throws its error. Meanwhile the event loop keeps running other work.
- **Top-level await** works in ES modules, outside any function.

Errors are handled with ordinary `try/catch/finally`, which is the biggest readability win.

| | Callbacks | Promises | async/await |
| --- | --- | --- | --- |
| Result delivered via | Function argument | `.then` | Return value of `await` |
| Error handling | `if (err)` in every callback | `.catch` | `try/catch` |
| Composing many operations | Manual counters | `Promise.all` and friends | Same combinators, plus loops |
| Readability for sequences | Nested pyramid | Flat chain | Reads like sync code |
| Still used for | Old APIs, event-style hooks | Library internals, combinators | Almost all new application code |

### Sequential versus parallel

`await` inside a loop runs operations **one after another**. That is correct when each step needs the previous result, but wasteful when they are independent. To run independent operations **concurrently**, start them all first and then await them together.

```mermaid
sequenceDiagram
  participant App
  participant API
  Note over App,API: Sequential: await in a loop, about 200 ms
  App->>API: user 1
  API-->>App: done
  App->>API: user 2
  API-->>App: done
  Note over App,API: Parallel: Promise.all, about 100 ms
  App->>API: user 1
  App->>API: user 2
  API-->>App: done
  API-->>App: done
```

### The four promise combinators

| Combinator | Settles when | Result | Use it for |
| --- | --- | --- | --- |
| `Promise.all(ps)` | All fulfil, or the **first** rejects | Array of values in input order | Independent steps that must all succeed |
| `Promise.allSettled(ps)` | All settle, success or not | Array of `{status, value}` or `{status, reason}` | Batch jobs where partial success is fine |
| `Promise.race(ps)` | The first settles (either way) | That value or error | Simple timeouts, "whichever answers first" |
| `Promise.any(ps)` | The first **fulfils**; rejects only if all reject (`AggregateError`) | First successful value | Redundant sources, fallbacks |

Important: `Promise.all` rejecting early does **not** stop the other operations. They keep running; their results are just ignored. Stopping them requires cancellation.

### Cancellation and timeouts with AbortController

An **`AbortController`** creates an **`AbortSignal`** you pass to operations; calling `controller.abort()` tells all of them to stop, and they reject with an `AbortError`. Shortcuts:

- `AbortSignal.timeout(ms)`: a signal that aborts itself after `ms` milliseconds (with a `TimeoutError`).
- `AbortSignal.any([a, b])` (Node 20.3+): aborts when any of the given signals aborts, for example "user cancelled OR 5 s passed".

`fetch`, `fs.readFile`, `timers/promises`, `events.once`, `stream.pipeline` and `child_process` all accept `{ signal }`.

### Concurrency limits and retries

**Concurrency** is how many operations are in flight at once. `Promise.all(10_000 ids.map(fetch))` starts all ten thousand immediately, which can exhaust sockets, file descriptors, memory or the remote API's rate limit. A **concurrency limit** (also called a **pool**) keeps at most N running, starting a new one each time one finishes. You can write a small one yourself (example 3) or use a library like `p-limit`.

A **retry** re-runs a failed operation, usually with **exponential backoff** (waiting 100 ms, 200 ms, 400 ms...) and some random **jitter** so many clients do not retry in lockstep. Retry only **transient** failures (timeouts, 503, connection resets), and only operations that are safe to repeat (**idempotent**).

### Other async shapes you will meet

- **Events**: an `EventEmitter` calls listeners many times (`server.on('request', ...)`). `await events.once(emitter, 'ready')` turns one event into a promise; `for await (const [msg] of events.on(emitter, 'message'))` turns a stream of events into an **async iterator**.
- **Async iteration**: `for await (const chunk of stream)` processes values that arrive over time, such as stream chunks or paginated API results produced by an **async generator** (`async function*`). See [[streams]].
- **`Promise.withResolvers()`** (Node 22+): returns `{ promise, resolve, reject }` so you can resolve a promise from outside its constructor.

### Unhandled rejections

A promise that rejects with no `.catch` and no surrounding `try/catch` is an **unhandled rejection**. Since Node 15 the default is to treat it like an uncaught exception: print the error and **exit the process** with a non-zero code. That is a good default; fix the missing handler rather than silencing it.

## Example

### 1. One operation, three styles

All four approaches read a file that does not exist, so you see how errors arrive in each style.

```js
// styles.mjs
import fs from 'node:fs';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';

// Style 1: error-first callback
function viaCallback(done) {
  fs.readFile('missing.txt', 'utf8', (err, text) => {
    if (err) return done(`callback error: ${err.code}`);  // check err first, then return
    done(text);
  });
}

// Style 2a: wrapping a callback API in a promise by hand
function readFileManual(path) {
  return new Promise((resolve, reject) => {
    fs.readFile(path, 'utf8', (err, text) => (err ? reject(err) : resolve(text)));
  });
}

viaCallback((msg) => console.log(msg));
await new Promise((r) => setTimeout(r, 50));  // crude wait so the outputs do not interleave

await readFileManual('missing.txt').catch((err) => console.log('manual promise error:', err.code));

// Style 2b: util.promisify does the same wrapping for any error-first function
await promisify(fs.readFile)('missing.txt', 'utf8')
  .catch((err) => console.log('promisify error:', err.code));

// Style 3: promise-based API + async/await + try/catch
try {
  await readFile('missing.txt', 'utf8');
} catch (err) {
  console.log('fs/promises + await error:', err.code);
}
```

```bash
node styles.mjs
```

Expected output:

```text
callback error: ENOENT
manual promise error: ENOENT
promisify error: ENOENT
fs/promises + await error: ENOENT
```

`ENOENT` ("error, no entry") is the system error code for "file not found". In new code, use the `node:fs/promises` version directly.

### 2. Sequential, parallel and the combinators

```js
// combinators.mjs
import { setTimeout as sleep } from 'node:timers/promises'; // promise-returning setTimeout

async function fetchUser(id) {             // fake API call that takes 100 ms
  await sleep(100);
  if (id === 3) throw new Error(`user ${id} not found`);
  return { id, name: `user-${id}` };
}

let t = performance.now();
for (const id of [1, 2]) await fetchUser(id);           // one after another
console.log(`sequential: ${Math.round(performance.now() - t)} ms`);

t = performance.now();
const users = await Promise.all([1, 2].map(fetchUser)); // both started before awaiting
console.log(`parallel:   ${Math.round(performance.now() - t)} ms`, users.map((u) => u.name));

try {
  await Promise.all([1, 2, 3].map(fetchUser));          // one failure rejects the whole thing
} catch (err) {
  console.log('Promise.all rejected:', err.message);
}

const results = await Promise.allSettled([1, 2, 3].map(fetchUser)); // never rejects
for (const r of results) {
  console.log(r.status, r.status === 'fulfilled' ? r.value.name : r.reason.message);
}

const fastest = await Promise.race([sleep(50, 'cache'), sleep(80, 'database')]);
console.log('race winner:', fastest);

const firstOk = await Promise.any([fetchUser(3), sleep(150, 'fallback')]); // skips the failure
console.log('any winner:', firstOk);
```

Expected output (timings approximate):

```text
sequential: 201 ms
parallel:   101 ms [ 'user-1', 'user-2' ]
Promise.all rejected: user 3 not found
fulfilled user-1
fulfilled user-2
rejected user 3 not found
race winner: cache
any winner: fallback
```

### 3. Real-world: concurrency limit, per-item timeout and retry

This processes six items with at most two in flight, retries a transient failure with exponential backoff, and gives up on an item that takes too long.

```js
// pool.mjs
import { setTimeout as sleep } from 'node:timers/promises';

// Run worker over items with at most `limit` running at once; keep results in input order.
async function mapWithLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;                              // shared index; safe because JS runs one callback at a time
  async function lane() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

// Retry transient errors with exponential backoff; never retry a timeout or cancellation.
async function withRetry(fn, { retries = 2, baseDelayMs = 50 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries || err.name === 'AbortError' || err.name === 'TimeoutError') throw err;
      const delay = baseDelayMs * 2 ** attempt; // 50, 100, 200...
      console.log(`  retry #${attempt + 1} in ${delay} ms (${err.message})`);
      await sleep(delay);
    }
  }
}

// Fake API: item 3 fails once with a 503, item 5 is very slow.
let active = 0, peak = 0;
const flaky = new Map([[3, 1]]);
async function fakeFetch(id, { signal }) {
  active++; peak = Math.max(peak, active);
  try {
    await sleep(id === 5 ? 1000 : 100, undefined, { signal }); // honours the abort signal
    if (flaky.get(id) > 0) {
      flaky.set(id, flaky.get(id) - 1);
      throw new Error(`503 for item ${id}`);
    }
    return `item-${id}`;
  } finally {
    active--;
  }
}

const ids = [1, 2, 3, 4, 5, 6];
const t0 = performance.now();
const results = await mapWithLimit(ids, 2, async (id) => {
  try {
    // A fresh 300 ms timeout signal per attempt
    const value = await withRetry(() => fakeFetch(id, { signal: AbortSignal.timeout(300) }));
    return { id, ok: true, value };
  } catch (err) {
    return { id, ok: false, error: err.name };  // record the failure instead of crashing the batch
  }
});
console.log(results);
console.log(`peak concurrency ${peak}, total ${Math.round((performance.now() - t0) / 100) * 100} ms`);
```

Expected output:

```text
  retry #1 in 50 ms (503 for item 3)
[
  { id: 1, ok: true, value: 'item-1' },
  { id: 2, ok: true, value: 'item-2' },
  { id: 3, ok: true, value: 'item-3' },
  { id: 4, ok: true, value: 'item-4' },
  { id: 5, ok: false, error: 'AbortError' },
  { id: 6, ok: true, value: 'item-6' }
]
peak concurrency 2, total 500 ms
```

Item 5 was cancelled after 300 ms instead of blocking a lane for a full second (`timers/promises` reports the timeout as an `AbortError` whose `cause` is the `TimeoutError`). The batch never had more than two requests in flight, and one flaky failure was absorbed by the retry.

## Pitfalls

- **Forgetting `await`.** `const user = getUser(id)` gives you a pending promise, not a user, and any rejection becomes unhandled. Linters (`@typescript-eslint/no-floating-promises`, `require-await`) catch this.
- **Accidental sequential code.** `for (const id of ids) await fetch(id)` is slow when calls are independent. Start them together with `Promise.all` (with a limit if there are many).
- **Unbounded parallelism.** `Promise.all(hugeArray.map(fn))` can open thousands of sockets or files at once (`EMFILE: too many open files`). Use a concurrency limit.
- **`async` callbacks in `forEach`.** `array.forEach(async (x) => await save(x))` does not wait for anything; `forEach` ignores returned promises. Use `for...of` with `await`, or `Promise.all(array.map(...))`.
- **Swallowing errors.** An empty `catch {}` or a `.catch(() => {})` hides real failures. Handle the error, log it with context, or rethrow it.
- **Mixing callbacks and promises in one function.** Calling a callback and also returning a promise leads to double handling and lost errors. Pick one style per API; wrap old callback APIs with `promisify`.
- **Assuming `Promise.race` or `Promise.all` cancels the losers.** They keep running. Pass an `AbortSignal` so the losing work actually stops.
- **Retrying everything.** Retrying a non-idempotent `POST /payments` can charge twice, and retrying a 400 error just repeats the failure. Retry only transient errors on idempotent operations, with backoff and a maximum.

> **Note:** `await` pauses only the current async function, never the whole Node process. Use that: keep independent work concurrent, but always bound how much runs at once and always handle every rejection.

## Revision questions

<details>
<summary>What is an error-first callback, and why was it replaced?</summary>

A callback whose first parameter is an error (or `null`) and whose later parameters are results. Nesting dependent steps creates deep pyramids, each level must check `err` by hand, and `try/catch` cannot catch errors thrown in a later callback. Promises and async/await fix all three.

</details>

<details>
<summary>What is the difference between `Promise.all` and `Promise.allSettled`?</summary>

`Promise.all` rejects as soon as any input rejects and otherwise gives an array of values. `Promise.allSettled` always waits for every input and gives an array of `{status, value}` or `{status, reason}` objects, so you can handle partial success.

</details>

<details>
<summary>Why does `items.forEach(async (item) => await save(item))` not wait for the saves?</summary>

`forEach` calls the callback and throws away its return value, which here is a promise. Nothing awaits those promises, so the code after `forEach` runs immediately and any rejection is unhandled. Use `for...of` with `await` or `await Promise.all(items.map(save))`.

</details>

<details>
<summary>What would happen in Node 22 if a promise rejects and nothing handles it?</summary>

Node emits `unhandledRejection`, prints the error and exits the process with a non-zero code (the default since Node 15). Add a `.catch` or `try/catch` where the promise is awaited.

</details>

<details>
<summary>How do you put a 2-second timeout on a `fetch` call?</summary>

Pass a timeout signal: `await fetch(url, { signal: AbortSignal.timeout(2000) })`. If the request takes longer, it is aborted and the promise rejects with a `TimeoutError`. Combine with a user cancel signal using `AbortSignal.any([userSignal, AbortSignal.timeout(2000)])`.

</details>

<details>
<summary>Practical task: write `sleep(ms)` that returns a promise, without using `timers/promises`.</summary>

```js
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await sleep(500); // pauses this async function for about 500 ms
```

</details>

## Related

- [[event-loop]]
- [[streams]]
- [[fs-and-path]]
- [[http-module]]
- [[worker-threads-cluster]]
- [[python/asyncio]]
