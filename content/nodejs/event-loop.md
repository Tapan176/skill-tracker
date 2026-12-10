---
title: "The event loop"
summary: "How Node decides what runs next: the call stack, the event loop phases (timers, poll, check, close), the microtask queues for process.nextTick and promises, and why blocking the main thread stalls everything."
parent: node-basics
order: 10
level: intermediate
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
  - https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop
  - https://nodejs.org/en/learn/asynchronous-work/understanding-processnexttick
  - https://nodejs.org/en/learn/asynchronous-work/understanding-setimmediate
  - https://docs.libuv.org/en/v1.x/design.html
  - https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions
---

## TL;DR

The **event loop** is the loop inside Node that repeatedly asks "what is ready to run now?" and runs those callbacks one at a time on the single JavaScript thread. Each turn of the loop walks through fixed **phases**: expired timers, I/O callbacks (the **poll** phase), `setImmediate` callbacks (the **check** phase) and close callbacks. Between every single callback, Node empties two high-priority **microtask** queues: first `process.nextTick`, then promise callbacks. If any callback runs for a long time, the loop cannot move, so every other request, timer and I/O result waits.

## Explained simply

### The problem, before any jargon

A Node server can handle thousands of connections at once, yet your JavaScript runs on exactly one thread. That thread can only do one thing at a time. So Node needs a rule for "what runs next?" every time a piece of your code finishes: a timer that just went off, a file that finished reading, a new HTTP request, a promise that resolved. That rule is the **event loop**.

Knowing it explains three things that otherwise look like magic or bugs: why `setTimeout(fn, 0)` does not run "now", why a promise callback can jump ahead of a timer scheduled earlier, and why one slow function makes every user of your server wait.

### The picture to keep in your head

Picture a single chef in a kitchen who works in laps.

- The chef is the one JavaScript thread. Whatever the chef is doing right now is on the **call stack** (the list of functions currently running). Nothing else can happen until that work is finished and the stack is empty.
- A **callback** is a job you hand over for later: "when the timer rings, do this", "when the file arrives, do that".
- On every lap the chef visits the same stations in the same order. These stations are the loop's **phases**:
  1. **timers**: the oven timers. Run callbacks from `setTimeout` and `setInterval` whose time is up.
  2. **poll**: the delivery door. Run callbacks for finished input and output (**I/O**): network data, completed file reads, new connections. If nothing else is waiting, the chef stands here and waits for a delivery, which costs no CPU.
  3. **check**: the "do right after" tray. Run `setImmediate` callbacks.
  4. **close**: the cleanup bin. Run `'close'` event callbacks.
  (There are two small internal stations as well, which you can ignore.)
- The chef also has sticky notes on the apron: the **microtask queues**. After finishing *any single* job, before moving on, the chef reads and does every sticky note, including notes added while doing them. Red notes come first: those are `process.nextTick` callbacks. Then the ordinary notes: promise callbacks (`.then`, the code after `await`) and `queueMicrotask`.

Behind the kitchen there is a small back room with 4 helpers, the **thread pool**. Jobs that the operating system cannot do asynchronously on its own (most file system calls, DNS lookups, heavy `crypto` and `zlib` work) are handed to these helpers. When a helper finishes, the result lands at the delivery door, and the chef still runs your callback. Network sockets do not need helpers at all.

When there is nothing left to wait for (no timers, no open servers, no pending I/O), the chef goes home: the process exits.

### Step by step: predicting output order

```js
console.log('A: script start');
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
Promise.resolve().then(() => console.log('C: promise.then'));
queueMicrotask(() => console.log('D: queueMicrotask'));
process.nextTick(() => console.log('B: nextTick'));
console.log('Z: script end');
```

Walk it like the chef (saved as a CommonJS `.cjs` file):

| Step | What happens | Printed |
| --- | --- | --- |
| 1 | Main script is the current job; first log runs | `A: script start` |
| 2 | `setTimeout` books an oven timer (at least 1 ms) | |
| 3 | `setImmediate` puts a job on the check tray | |
| 4 | `.then` adds an ordinary sticky note | |
| 5 | `queueMicrotask` adds a second ordinary note, behind the first | |
| 6 | `process.nextTick` adds a red note | |
| 7 | Last log runs; the script job is done | `Z: script end` |
| 8 | Red notes first | `B: nextTick` |
| 9 | Ordinary notes in order | `C: promise.then`, `D: queueMicrotask` |
| 10 | The loop starts its laps | `immediate` and `timeout` |

The general rule: **synchronous code, then nextTick notes, then promise notes, then the next phase callback**, with the notes drained again after every callback.

The last two lines have a catch. From the main script, whether `timeout` or `immediate` prints first depends on whether 1 ms has passed by the time the chef first checks the oven, so the order can change between runs. Inside an I/O callback it is fixed: the chef is at the delivery door (poll), and the next station is check, so `setImmediate` always runs before the timer.

One more catch: in an ES module (`.mjs`), the main script itself runs asynchronously, so promise notes print before nextTick notes. Never write code that depends on that fine ordering.

### Two ways to freeze the kitchen

**Blocking.** If one job takes a long time, the chef cannot visit any station. Suppose a request handler sums 200 million numbers in a plain loop and that takes 230 ms. For those 230 ms no other request is answered, no timer fires, no file result is handled. Common culprits are synchronous APIs like `fs.readFileSync` or `pbkdf2Sync` in request handlers, `JSON.parse` on huge payloads, badly written regular expressions, and big CPU loops.

The fix is to cut the work into chunks and do a lap between chunks (`await` a promise-based `setImmediate` after each chunk), or hand it to a second cook in a separate kitchen, a **worker thread**. Chunking the same 200 million additions into slices of 5 million keeps the longest freeze to a few milliseconds while the total time stays about the same.

**Starvation.** Because the chef clears *all* sticky notes before moving on, a job that keeps adding new notes (a function that calls `process.nextTick` on itself, or an endless promise chain) means the chef never reaches the stations. No single job is slow, yet timers never fire and I/O is never handled. `setImmediate` does not cause this, because immediates added during the check phase wait for the next lap.

### Which tool to pick

- "Right after this synchronous code, before anything else": a promise or `queueMicrotask`.
- "After pending I/O has had a turn": `setImmediate`. (The names are backwards: `setImmediate` is less immediate than `process.nextTick`.)
- "No sooner than N milliseconds": `setTimeout`.
- Heavy CPU work: a worker thread.
- Many parallel file or crypto calls feel slow: remember only 4 helpers exist by default (`UV_THREADPOOL_SIZE` changes that, set before startup).

### How to spot it

- Response times rise for *all* endpoints when one endpoint does heavy work: the loop is blocked.
- **Event loop lag** (how late a timer fires compared with when it should) stays above tens of milliseconds. `perf_hooks.monitorEventLoopDelay()` measures it.
- Timers never fire while CPU is busy: look for recursive `nextTick` or promise chains.
- A script will not exit: an open server or active `setInterval` is still pending (use `clearInterval` or `unref()`).

## Core idea

### The pieces: call stack, queues and the loop

- **Call stack**: the list of functions currently executing. When your script starts, its top-level code is on the stack. JavaScript can only do one thing at a time, so the stack must be empty before anything else runs.
- **Callback**: a function you hand to Node to be called later, for example the function passed to `setTimeout` or `fs.readFile`.
- **Task queue** (also called **macrotask** queue): a queue of callbacks waiting to run, such as timer callbacks or I/O completions. Node actually has several of these, one per phase.
- **Microtask queue**: a higher-priority queue for promise reactions (`.then`, `await` continuations) and `queueMicrotask`. Node adds its own even-higher-priority **nextTick queue** for `process.nextTick`.
- **Event loop**: the C code in **libuv** that, as long as there is pending work (open servers, timers, outstanding I/O), keeps cycling through the phases and running ready callbacks.

When nothing is pending anymore (no timers, no open sockets, no pending file operations), the loop ends and the process exits. That is why a script with only `console.log` exits immediately, while a script that calls `http.createServer().listen()` keeps running.

### The phases of one loop iteration

| Phase | What runs here | Typical source |
| --- | --- | --- |
| **timers** | Callbacks whose timer has expired | `setTimeout`, `setInterval` |
| **pending callbacks** | Some system-level I/O callbacks deferred from the previous turn | TCP errors such as `ECONNREFUSED` |
| **idle, prepare** | Internal housekeeping only | Node internals |
| **poll** | Retrieve new I/O events and run their callbacks; may wait here for I/O if nothing else is scheduled | Socket data, file reads finishing, incoming connections |
| **check** | `setImmediate` callbacks | `setImmediate` |
| **close callbacks** | `'close'` events | `socket.on('close')` |

```mermaid
flowchart TB
  S["Run main script"] --> T["timers: setTimeout, setInterval"]
  T --> P["pending callbacks"]
  P --> I["idle, prepare"]
  I --> PO["poll: I/O callbacks, maybe wait"]
  PO --> C["check: setImmediate"]
  C --> CL["close callbacks"]
  CL --> Q{"Anything still pending?"}
  Q -->|yes| T
  Q -->|no| X["process exits"]
```

The **poll** phase is where Node spends most of its idle time. If there are no immediates queued, it blocks there (inside the OS, using `epoll` on Linux, `kqueue` on macOS, IOCP on Windows) until either I/O arrives or the nearest timer is due. This waiting costs no CPU, which is why an idle Node server uses almost nothing.

A version note: Node 20 upgraded to libuv 1.45, which changed exactly when timers are checked relative to the poll phase. Code should never depend on that fine-grained timing anyway, but it is a reason old blog posts sometimes show different orderings.

### Microtasks: the queues that cut in line

Between every callback (not just between phases) Node drains:

1. The **nextTick queue**: every `process.nextTick(fn)` callback, including ones added while draining.
2. The **promise microtask queue**: every `.then`/`.catch`/`.finally` reaction, `await` continuation and `queueMicrotask(fn)`.

It repeats both until both are empty, and only then moves on to the next macrotask.

```mermaid
sequenceDiagram
  participant Stack as Call stack
  participant NT as nextTick queue
  participant MQ as Promise microtasks
  participant EL as Event loop phases
  Stack->>Stack: run main script to the end
  Stack->>NT: drain all nextTick callbacks
  NT->>MQ: then drain all promise callbacks
  MQ->>EL: next phase callback, e.g. a timer
  EL->>NT: after each callback, drain again
```

| API | Queue | Runs | Use it for |
| --- | --- | --- | --- |
| `process.nextTick(fn)` | nextTick queue | Right after the current operation, before promises | Node-internal style "emit after the caller has attached listeners" |
| `queueMicrotask(fn)`, `promise.then(fn)` | Microtask queue | After nextTick, before any timer or I/O | Normal async continuations; standard across browsers and Node |
| `setImmediate(fn)` | check phase | After the current poll phase | Yielding to I/O, breaking up long work |
| `setTimeout(fn, 0)` | timers phase | Next time the timers phase sees it expired (at least 1 ms) | Delaying something by a minimum time |

The names are confusing: `setImmediate` is less immediate than `process.nextTick`. The Node docs admit the names would be swapped if they could be renamed today.

### What actually runs in the thread pool

libuv uses OS-level asynchronous mechanisms for network sockets, so networking never needs extra threads. Some operations have no portable async OS API, so libuv runs them on its **thread pool** (default 4 threads, set by the `UV_THREADPOOL_SIZE` environment variable before startup):

- most `fs` operations (`readFile`, `stat`, `open`...)
- `dns.lookup` (used by `http.get('example.com')` to resolve names)
- CPU-heavy `crypto` (`pbkdf2`, `scrypt`, `randomBytes` with a callback) and `zlib` compression

So five simultaneous `crypto.pbkdf2` calls on a default pool means the fifth waits for a free thread. Your JavaScript callbacks still run on the main thread when the work completes.

### Blocking the event loop

**Blocking** means occupying the main thread long enough that the loop cannot run other callbacks. Common culprits:

| Culprit | Why it blocks | Fix |
| --- | --- | --- |
| `fs.readFileSync`, `execSync` inside request handlers | Waits for the OS on the main thread | Use the async version |
| `JSON.parse` / `JSON.stringify` on multi-megabyte payloads | Pure CPU on the main thread | Limit body size, stream-parse, or use a worker |
| Catastrophic regular expressions (**ReDoS**) | Backtracking can take exponential time | Avoid nested quantifiers, validate input length |
| Big loops, sorting huge arrays, image processing | Pure CPU | Chunk with `setImmediate`, or use `worker_threads` |
| Synchronous crypto (`pbkdf2Sync`, `scryptSync`) | CPU work on main thread | Use the callback or promise versions, which run on the thread pool |

A useful metric is **event loop lag** (or delay): how late a timer fires compared with when it should. `perf_hooks.monitorEventLoopDelay()` measures it, and many APM tools graph it. Sustained lag above tens of milliseconds on an API server is a red flag.

### Starvation by microtasks

Because microtask queues are drained completely before the loop continues, a callback that keeps scheduling more microtasks (for example a recursive `process.nextTick` or an endless chain of resolved promises) **starves** the loop: timers and I/O never get a turn, even though no single callback is slow. `setImmediate` does not have this problem because immediates added during the check phase wait until the next iteration.

## Example

### 1. Predict the order

Save as `order.cjs` (the `.cjs` extension matters; see the pitfalls) and run `node order.cjs`.

```js
// order.cjs
console.log('A: script start');

setTimeout(() => console.log('timeout'), 0);        // timers phase
setImmediate(() => console.log('immediate'));       // check phase

Promise.resolve().then(() => console.log('C: promise.then'));   // microtask
queueMicrotask(() => console.log('D: queueMicrotask'));         // microtask, after C
process.nextTick(() => console.log('B: nextTick'));             // nextTick queue: before promises

console.log('Z: script end');
```

Expected output:

```text
A: script start
Z: script end
B: nextTick
C: promise.then
D: queueMicrotask
immediate
timeout
```

All synchronous code runs first. Then the nextTick queue, then promise microtasks. The last two lines may appear in either order when scheduled from the main script: whether the 1 ms timer has expired by the first timers check depends on process timing, so Node documents this pair as non-deterministic. Treat their order as unknown.

### 2. Inside an I/O callback the order is guaranteed

```js
// io-order.cjs
const fs = require('node:fs');

fs.readFile(__filename, () => {          // this callback runs in the poll phase
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
  process.nextTick(() => console.log('nextTick'));
});
```

Expected output (every time):

```text
nextTick
immediate
timeout
```

After a poll-phase callback, the loop moves on to the check phase (immediates) before it wraps around to timers. That makes `setImmediate` the reliable choice for "run this after the current I/O, as soon as possible".

### 3. Measuring and fixing a blocked loop

This script runs the same CPU job two ways while a 10 ms **heartbeat** timer records the longest gap between ticks. The gap is how long the loop was unable to do anything else.

```js
// chunk.mjs
import { setImmediate as yieldToLoop } from 'node:timers/promises'; // promise-based setImmediate

function sumBlocking(n) {
  let s = 0;
  for (let i = 0; i < n; i++) s += i % 7;   // pure CPU, never lets the loop run
  return s;
}

async function sumChunked(n, chunkSize = 5_000_000) {
  let s = 0;
  for (let start = 0; start < n; start += chunkSize) {
    const stop = Math.min(start + chunkSize, n);
    for (let i = start; i < stop; i++) s += i % 7;
    await yieldToLoop();                     // let timers and I/O run between chunks
  }
  return s;
}

async function measure(label, fn) {
  let last = performance.now();
  let worstGap = 0;
  const heartbeat = setInterval(() => {      // should tick every ~10 ms
    const now = performance.now();
    worstGap = Math.max(worstGap, now - last);
    last = now;
  }, 10);
  const t0 = performance.now();
  const result = await fn();
  const took = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 20)); // give the heartbeat one more chance to tick
  clearInterval(heartbeat);
  console.log(`${label}: result=${result}, took ${took.toFixed(0)} ms, worst heartbeat gap ${worstGap.toFixed(0)} ms`);
}

const N = 200_000_000;
await measure('blocking', async () => sumBlocking(N));
await measure('chunked ', () => sumChunked(N));
```

Expected output (timings depend on your CPU):

```text
blocking: result=599999994, took 230 ms, worst heartbeat gap 230 ms
chunked : result=599999994, took 212 ms, worst heartbeat gap 14 ms
```

Both versions take about the same total time, but the blocking one froze the loop for the entire job, whereas the chunked one never stalled it for more than a few milliseconds. On a server, that difference is "every user waits 230 ms" versus "nobody notices". For really heavy work, prefer a worker thread so the main thread does no CPU work at all.

## Pitfalls

- **Thinking `setTimeout(fn, 0)` means "now".** It means "no sooner than about 1 ms, in a later timers phase". Use `queueMicrotask` for "right after this synchronous code", `setImmediate` for "after pending I/O".
- **Relying on `setTimeout` versus `setImmediate` order from the main module.** It is not deterministic. Only inside an I/O callback is `setImmediate` guaranteed first.
- **Assuming the same ordering in ES modules.** In an `.mjs` file the main module is itself evaluated asynchronously, so promise callbacks queued at top level run before `process.nextTick` ones. Example 1 renamed to `.mjs` prints `C`, `D` before `B`. Do not write logic that depends on nextTick-versus-promise ordering.
- **Recursive `process.nextTick` or endless promise chains.** They starve timers and I/O. Use `setImmediate` when a loop must yield.
- **Sync APIs in request paths.** `readFileSync`, `execSync`, `pbkdf2Sync` and big `JSON.parse` calls block every connection. Keep them to startup code and CLI scripts.
- **Forgetting the thread pool has only 4 threads.** Many parallel `fs` or `crypto` calls queue behind each other and look like slow disks. Measure, then raise `UV_THREADPOOL_SIZE` (set before the process starts) or reduce concurrency.
- **Believing async code runs in parallel.** Async I/O overlaps waiting, but your JavaScript callbacks still run one at a time. Two CPU-heavy async functions do not run simultaneously.
- **Timers keeping a process alive.** An active `setInterval` prevents exit. Call `clearInterval`, or `timer.unref()` if the timer should not keep the process running on its own.

> **Note:** The golden rule from the Node docs: do not block the event loop. Each callback should do a small amount of work and return quickly; anything big goes to a worker, the thread pool, or another service.

## Revision questions

<details>
<summary>Name the main event loop phases in order and what runs in each.</summary>

timers (`setTimeout`/`setInterval` callbacks), pending callbacks (deferred system I/O errors), idle/prepare (internal), poll (new I/O events and their callbacks; may wait here), check (`setImmediate`), close callbacks (`'close'` events).

</details>

<details>
<summary>What is the difference between `process.nextTick`, `queueMicrotask` and `setImmediate`?</summary>

`process.nextTick` runs right after the current operation, before promise microtasks. `queueMicrotask` (like `.then`) runs in the promise microtask queue, after nextTicks but before any timer or I/O. `setImmediate` is a macrotask that runs in the check phase of the loop, after the poll phase.

</details>

<details>
<summary>Why is the order of `setTimeout(fn, 0)` and `setImmediate(fn)` unpredictable in the main script but predictable inside an I/O callback?</summary>

From the main script, it depends on whether the 1 ms timer has already expired when the loop first checks timers, which depends on process performance. Inside an I/O callback you are in the poll phase, and the check phase always comes next, so `setImmediate` runs first.

</details>

<details>
<summary>What would happen if a function called `process.nextTick` on itself forever?</summary>

The nextTick queue would never empty, so the loop could never reach timers or the poll phase. Timers would never fire and I/O would never be processed, even though the CPU is busy. This is called starvation.

</details>

<details>
<summary>Which operations use libuv's thread pool, and why does its size matter?</summary>

Most file system calls, `dns.lookup`, and CPU-heavy `crypto` and `zlib` operations. The pool has 4 threads by default, so a burst of such calls queues up; network sockets do not use it.

</details>

<details>
<summary>Practical task: write a snippet that logs a warning whenever the event loop is delayed by more than 100 ms.</summary>

```js
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const lag = now - last - 50;              // expected interval is 50 ms
  if (lag > 100) console.warn(`event loop lag ${lag.toFixed(0)} ms`);
  last = now;
}, 50).unref();                              // unref: do not keep the process alive
```

For production, `perf_hooks.monitorEventLoopDelay()` gives a histogram with percentiles.

</details>

## Related

- [[node-basics]]
- [[async-patterns]]
- [[streams]]
- [[worker-threads-cluster]]
- [[performance-node]]
- [[python/asyncio]]
