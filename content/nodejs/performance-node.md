---
title: "Performance and profiling"
summary: "How to find out why a Node app is slow or using too much memory: measuring first, event loop lag, CPU profiles and flame graphs with --inspect and --cpu-prof, heap snapshots for memory leaks, load testing, and the fixes that usually matter."
parent: null
order: 100
level: advanced
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/en/learn/getting-started/profiling
  - https://nodejs.org/en/learn/diagnostics/memory
  - https://nodejs.org/en/learn/diagnostics/flame-graphs
  - https://nodejs.org/en/docs/guides/debugging-getting-started
  - https://nodejs.org/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions
  - https://nodejs.org/api/cli.html#--cpu-prof
  - https://nodejs.org/api/v8.html#v8writeheapsnapshotfilenameoptions
  - https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots
  - https://github.com/mcollina/autocannon
---

## TL;DR

Do not guess why Node is slow: **measure**. First reproduce the problem under realistic load (for example with `autocannon`). Then check **event loop lag**: if it is high, something synchronous is hogging the main thread, and a **CPU profile** (`node --cpu-prof` or Chrome DevTools via `node --inspect`) shown as a **flame graph** will point at the exact function. If memory keeps climbing, take two or three **heap snapshots** some time apart and compare them to see which objects are piling up and who is holding on to them. Most real fixes are boring: a better algorithm, fewer database round trips, caching with a size limit, streaming instead of buffering, and moving CPU-heavy work off the main thread.

## Explained simply

### The problem, before any jargon

Users say the app "feels slow sometimes", or the server's memory climbs all day until it crashes at night. The natural reaction is to guess: "it must be the database", "JSON is slow", "let's add a cache". Guessing usually means rewriting code that was not the problem while the real cause stays put. Performance work is detective work: first prove where the time or memory goes, then fix that one thing, then check that it helped.

Node adds a twist. All your JavaScript runs on **one main thread**, the same thread that accepts new requests. If one piece of code keeps that thread busy for 300 milliseconds, every other request that arrives during those 300 ms simply waits. One slow function can make the whole server look slow.

### The picture to keep in your head

Picture a restaurant with one waiter (the main thread) and a fast kitchen (the database, the network, the disk).

- The waiter takes an order, passes it to the kitchen, and serves other tables while the food cooks. That is how Node handles I/O: it does not wait, it moves on. As long as the waiter is free, the restaurant feels quick.
- Sometimes the waiter disappears for minutes to fold napkins one by one. While he is gone, nobody is served, however fast the kitchen is. How late the waiter is in getting back to his routine is the **event loop lag** (or delay): the gap between when a timer should have fired and when it actually did. High lag means JavaScript was hogging the thread.
- To find out what he does all day, you install a camera that photographs him many times per second. That camera is a **sampling profiler**, and the result is a **CPU profile**. Counting photos tells you that, say, 60% show napkin folding. The activity that dominates the photos is the **hot spot**.
- A **flame graph** arranges those photos as stacked bars: each bar is a function, and its width is the share of photos in which it was running. The widest bars are where the time goes.
- The coat room is the **heap**, the memory where JavaScript objects live. An attendant, the **garbage collector**, removes coats nobody holds a ticket for any more. A **memory leak** is coats whose tickets are still held by someone who will never come back: a cache that only grows, or a listener never removed. The room fills until the process runs out of memory. A **heap snapshot** is a photo of the coat room; comparing two photos taken an hour apart shows which kind of coat keeps piling up, and the **retainers** view shows who is still holding the tickets.

### First, measure the right number

Suppose ten requests take these times in milliseconds: 20, 22, 21, 19, 23, 25, 20, 24, 21 and 800. The **average** is 99.5 ms, which describes no real request. The **median** (p50, the middle value) is 21.5 ms, which is what most users get. The slowest one, 800 ms, is what the unlucky user felt. That is why performance is reported as **percentiles**: **p95** and **p99** are the times that 95% and 99% of requests finish within. Next to **latency** (how long one request takes) you track **throughput** (requests per second).

### Step by step: chasing a slow endpoint

A report endpoint computes how much each of 500 customers spent, from 200,000 orders.

1. **Reproduce.** You hit the endpoint repeatedly with a load generator such as `autocannon`, and p99 latency is far too high. Every endpoint gets slower while the report runs, not just the report itself.
2. **Check the event loop.** You record lag with `monitorEventLoopDelay()` from `node:perf_hooks`. The median stays around 10 ms, but p99 jumps to around 300 ms. Something synchronous is blocking the waiter, so this is a CPU problem, not a slow database.
3. **Profile.** You run the code with `node --cpu-prof`, which writes a `.cpuprofile` file when the process exits, and open it in Chrome DevTools or VS Code.
4. **Read the flame graph.** About 61% of samples are in one callback and about 33% in another, both inside the report function. The code loops over the 500 customers and, for each one, filters the full list of 200,000 orders. That is 500 × 200,000 = 100,000,000 checks.
5. **Fix the hot spot.** You replace the nested scan with one pass that adds each order's total into a `Map` keyed by customer: 200,000 steps instead of 100,000,000.
6. **Re-measure.** The same work drops from about 823 ms to about 27 ms, roughly 30 times faster. The event loop lag returns to normal, so other endpoints recover too.

| Step | What you learned |
| --- | --- |
| load test | the problem is real and reproducible |
| event loop lag high | JavaScript is blocking the thread |
| CPU profile | over 90% of time in one nested loop |
| fix and re-measure | 823 ms to 27 ms |

Notice what did not happen: no guessing, and no micro-tweaks. The profile pointed at the algorithm.

### The three kinds of slow

- **CPU-bound**: high CPU and high event loop lag, all requests slow together. Use a CPU profile.
- **Waiting on I/O**: low CPU and low lag, but responses are still slow. The time is spent waiting for the database or another service (for example a query run once per row, or too few database connections). Look at query logs and tracing, not JavaScript.
- **Memory growth**: memory rises steadily even after garbage collection, and the process eventually crashes with "heap out of memory" or is killed by its container. Take two or three heap snapshots some time apart and compare them. Raising the heap limit with `--max-old-space-size` only delays the crash.

### How you will use this

- Export event loop p99 delay and `process.memoryUsage().heapUsed` to your monitoring, so you see trouble before users do.
- Before optimising anything, collect a profile and change only what it points at; then re-measure under the same load.
- Warm the app up before measuring, because V8 optimises code only after it has run many times.
- Put a size limit (and an expiry time) on every in-memory cache, and remove event listeners and timers when the thing they belong to closes.
- Keep `node --inspect` bound to localhost: anyone who can reach that port can run code in your process.
- Move genuinely heavy computation to a worker thread, and process big files or responses as streams instead of loading them whole.

## Core idea

### The workflow: measure, find, fix, verify

Performance work goes wrong when people optimise code that is not actually the bottleneck. The **bottleneck** is the single slowest part that limits the whole system. A disciplined loop avoids wasted effort:

```mermaid
flowchart LR
  A["Reproduce under load"] --> B["Measure: latency, throughput, ELU, memory"]
  B --> C{"What is high?"}
  C -->|"event loop lag / CPU"| D["CPU profile and flame graph"]
  C -->|"memory grows"| E["Heap snapshots compared"]
  C -->|"CPU low, latency high"| F["Waiting on I/O: DB, network, pool sizes"]
  D --> G["Fix the hot path"]
  E --> G
  F --> G
  G --> H["Re-measure and compare"]
  H --> B
```

Key terms:

| Term | Meaning |
| --- | --- |
| **Latency** | How long one request takes. Report **percentiles**: p50 (median), p95, p99 (the slowest 1%). Averages hide bad outliers. |
| **Throughput** | How many requests per second the app handles. |
| **Event loop lag** (event loop delay) | How late timers fire compared with when they were scheduled. High lag means the main thread was busy running JavaScript and could not respond. |
| **Event loop utilisation (ELU)** | The fraction of time the event loop is busy rather than idle waiting for I/O. Near 100% means CPU-bound. |
| **Profiler** | A tool that samples what code is running many times per second to show where time goes. |
| **Heap** | The memory area where V8 stores JavaScript objects. |
| **Garbage collector (GC)** | The part of V8 that frees objects nothing refers to anymore. |
| **Memory leak** | Objects that are still referenced (so GC cannot free them) but are no longer needed, so memory grows without limit. |

### Three kinds of slow

Diagnosis starts by deciding which of these you have:

| Symptom | Likely cause | Tool |
| --- | --- | --- |
| High CPU, high event loop lag, all requests slow together | Synchronous JavaScript hogging the thread: heavy loops, big `JSON.parse`/`stringify`, sync crypto, bad regex | CPU profile, flame graph |
| Low CPU, low lag, but slow responses | Waiting on I/O: slow queries, N+1 queries, small connection pool, slow upstream APIs | Tracing, query logs, timing around awaits (see [[backend/observability]]) |
| Memory grows steadily, eventually crashes with "heap out of memory" or the container is OOM-killed | Memory leak: unbounded cache, listeners never removed, closures holding big objects | Heap snapshots, `process.memoryUsage()` |

Because of the single-threaded design described in [[event-loop]], the first category hurts Node more than other runtimes: one 200 ms synchronous function adds 200 ms to every request that arrives during it.

### Measuring event loop health

`node:perf_hooks` gives you two cheap production metrics:

- `monitorEventLoopDelay()` returns a histogram of event loop delays, with `percentile(99)`, `max` and `mean` (values in nanoseconds).
- `performance.eventLoopUtilization()` returns ELU between two points in time.

Export these to your monitoring system. A p99 lag of a few milliseconds is healthy; hundreds of milliseconds means users feel it.

### CPU profiling and flame graphs

A **sampling profiler** interrupts the program thousands of times a second and records the current **call stack** (which function is running and which functions called it). Functions that appear in many samples are where time is spent.

Ways to collect a CPU profile:

| Method | How | When |
| --- | --- | --- |
| `--cpu-prof` | `node --cpu-prof app.js`; writes a `.cpuprofile` file when the process exits | Scripts, benchmarks, reproducible runs |
| `--inspect` + Chrome DevTools | `node --inspect app.js`, open `chrome://inspect`, Performance or Profiler tab, record | Interactive investigation of a running server |
| `--prof` | V8's tick log, processed with `node --prof-process` | Low-level, text output |
| Linux `perf` + flame graph tools | Sample the whole process including native code | Native addons, deep investigations |

A **flame graph** draws those samples: each box is a function, its width is the share of time it (and the functions it called) was on the stack, and boxes are stacked so callers are below callees. You look for **wide boxes**, especially wide boxes at the top that have nothing above them: that is **self time**, time spent in the function itself. Chrome DevTools shows this as a "flame chart" over time, and `.cpuprofile` files open in DevTools, VS Code or speedscope.

`--inspect` opens a debugging port (9229 by default) on localhost. Never expose it publicly: anyone connected can run arbitrary code in your process.

### Memory: how leaks happen in JavaScript

V8 frees an object when nothing reachable from the **GC roots** (global variables, the current stack, active handles) refers to it. So in JavaScript a leak is always "something still points at this". Common culprits:

| Leak source | Example | Fix |
| --- | --- | --- |
| Unbounded cache | `const cache = {}` that only grows | Limit size (LRU), add TTL, or use a real cache like Redis |
| Event listeners not removed | `emitter.on('data', handler)` per request on a long-lived emitter | `off()`/`once()`, `AbortSignal`, or remove on close |
| Timers never cleared | `setInterval` per connection never cleared | `clearInterval` on cleanup |
| Closures capturing large objects | A callback stored for later references a 50 MB buffer | Copy only what is needed |
| Global arrays of "history" | Pushing every request to an array for debugging | Remove or cap |

Tools:

- `process.memoryUsage()` reports `rss` (total process memory), `heapUsed`, `heapTotal`, and `external`/`arrayBuffers` (memory for Buffers, which lives outside the JS heap).
- A **heap snapshot** is a full dump of every object on the heap and who references it. Take one with `v8.writeHeapSnapshot()`, `node --heapsnapshot-signal=SIGUSR2`, or DevTools' Memory tab. Open it in Chrome DevTools, and use the **Comparison** view between two snapshots to see which object types grew. The **retainers** panel shows the chain of references keeping an object alive.
- `--max-old-space-size=MB` sets the heap limit. Raising it buys time but never fixes a leak.

### Load testing

To reproduce problems, generate load with a tool like **autocannon** (written in Node) or k6, wrk, or Grafana's tools. Run it from a separate machine or at least a separate process, warm up the app first (V8's JIT compiler optimises hot code after it has run a while), and compare p99 latency and throughput before and after each change.

## Example

All examples use only Node built-ins (Node 22+). Timings are from a 4-core laptop; yours will differ, but the ratios should be similar.

### 1. Simple: see event loop lag caused by synchronous code

```js
// lag.mjs
import { monitorEventLoopDelay } from 'node:perf_hooks';

const h = monitorEventLoopDelay({ resolution: 10 }); // sample every 10 ms
h.enable();

function blockFor(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {} // busy loop: nothing else can run
}

let ticks = 0;
const timer = setInterval(() => {
  ticks++;
  if (ticks === 5) blockFor(300); // simulate one heavy synchronous request
  if (ticks === 10) {
    clearInterval(timer);
    h.disable();
    const ms = (ns) => (ns / 1e6).toFixed(1); // histogram values are nanoseconds
    console.log(`p50 delay: ${ms(h.percentile(50))} ms`);
    console.log(`p99 delay: ${ms(h.percentile(99))} ms`);
    console.log(`max delay: ${ms(h.max)} ms`);
  }
}, 50);
```

```bash
node lag.mjs
```

Expected output:

```text
p50 delay: 10.1 ms
p99 delay: 304.6 ms
max delay: 304.6 ms
```

The median sits around the 10 ms sampling resolution (that is the healthy baseline here), but one 300 ms block shows up clearly in p99 and max. In a server, every request that arrived during those 300 ms waited for it.

### 2. Typical: find a hot function with a CPU profile

```js
// slow.mjs - total spend per customer, done two ways
function makeOrders(n) {
  return Array.from({ length: n }, (_, i) => ({ id: i, customer: `c${i % 500}`, total: (i * 37) % 1000 }));
}

// O(customers x orders): scans the whole array once per customer
function totalsByCustomerSlow(orders) {
  const customers = [...new Set(orders.map((o) => o.customer))];
  return customers.map((c) => ({
    customer: c,
    total: orders.filter((o) => o.customer === c).reduce((s, o) => s + o.total, 0),
  }));
}

// O(orders): one pass with a Map
function totalsByCustomerFast(orders) {
  const sums = new Map();
  for (const o of orders) sums.set(o.customer, (sums.get(o.customer) ?? 0) + o.total);
  return [...sums].map(([customer, total]) => ({ customer, total }));
}

const orders = makeOrders(200_000);
const fn = process.argv[2] === 'fast' ? totalsByCustomerFast : totalsByCustomerSlow;
const t = performance.now();
const result = fn(orders);
console.log(`${fn.name}: ${result.length} customers in ${Math.round(performance.now() - t)} ms`);
```

Record a profile:

```bash
node --cpu-prof --cpu-prof-dir=profiles slow.mjs
ls profiles
```

Expected output:

```text
totalsByCustomerSlow: 500 customers in 823 ms
CPU.20261206.163725.11390.0.001.cpuprofile
```

Open the `.cpuprofile` in Chrome DevTools (Performance tab, "Load profile") or VS Code to see the flame graph. To read it from the command line, this small script sums **self time** per function from the samples:

```js
// top.mjs - usage: node top.mjs profiles
import { readFileSync, readdirSync } from 'node:fs';
const dir = process.argv[2];
const file = readdirSync(dir).find((f) => f.endsWith('.cpuprofile'));
const { nodes, samples } = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8'));
const byId = new Map(nodes.map((n) => [n.id, n]));    // each node = one function in one call stack
const selfCount = new Map();
for (const id of samples) {                            // each sample = id of the node on top of the stack
  const { functionName, url, lineNumber } = byId.get(id).callFrame;
  const key = `${functionName || '(anonymous)'} ${url.split('/').pop()}:${lineNumber + 1}`; // lineNumber is 0-based
  selfCount.set(key, (selfCount.get(key) ?? 0) + 1);
}
const total = samples.length;
[...selfCount].sort((a, b) => b[1] - a[1]).slice(0, 5)
  .forEach(([k, n]) => console.log(`${((100 * n) / total).toFixed(1).padStart(5)}%  ${k}`));
```

```bash
node top.mjs profiles
node slow.mjs fast
```

Expected output:

```text
 60.7%  (anonymous) slow.mjs:9
 32.8%  (anonymous) slow.mjs:11
  3.4%  (garbage collector) :0
  0.8%  totalsByCustomerSlow slow.mjs:7
  0.6%  makeOrders slow.mjs:2
totalsByCustomerFast: 500 customers in 27 ms
```

Over 90% of samples are in the `customers.map` callback on line 9 (V8 inlined the `filter` loop into it) and the filter predicate on line 11. The profile points straight at the nested scan; replacing it with a single pass is about 30 times faster. No micro-optimisation would have achieved that.

### 3. Real-world: catch a memory leak in a server

The server caches rendered reports, but the cache key includes a timestamp, so entries are never reused and the map grows forever. `MAX_ENTRIES` lets us compare with a bounded version.

```js
// leak.mjs
import http from 'node:http';
import { writeHeapSnapshot } from 'node:v8';

const cache = new Map();
const MAX_ENTRIES = Number(process.env.MAX_ENTRIES ?? Infinity);

function renderReport(userId) {
  const key = `${userId}:${Date.now()}`; // BUG: unique key every millisecond, so no hits, only growth
  if (!cache.has(key)) {
    cache.set(key, { userId, rows: new Array(2_500).fill(userId.length) }); // ~20 KB
    // A Map remembers insertion order, so the first key is the oldest: evict it
    if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  }
  return cache.get(key).rows.length;
}

const server = http.createServer((req, res) => {
  if (req.url === '/snapshot') {
    const file = writeHeapSnapshot(); // blocks while writing; can take seconds on big heaps
    return res.end(`wrote ${file}\n`);
  }
  res.end(String(renderReport(req.url)));
});

server.listen(3000, async () => {
  // Built-in load generator for the demo; in real life use autocannon from another terminal
  const mb = () => (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(0);
  for (let round = 1; round <= 4; round++) {
    await Promise.all(Array.from({ length: 2000 }, (_, i) => fetch(`http://localhost:3000/user${i}`).then((r) => r.text())));
    globalThis.gc?.(); // force GC so we measure what is truly retained (needs --expose-gc)
    console.log(`after ${round * 2000} requests: heapUsed ${mb()} MB, cache entries ${cache.size}`);
  }
  server.close();
});
```

```bash
node --expose-gc leak.mjs
MAX_ENTRIES=1000 node --expose-gc leak.mjs
```

Expected output:

```text
after 2000 requests: heapUsed 64 MB, cache entries 2000
after 4000 requests: heapUsed 103 MB, cache entries 4000
after 6000 requests: heapUsed 143 MB, cache entries 6000
after 8000 requests: heapUsed 197 MB, cache entries 8000
after 2000 requests: heapUsed 45 MB, cache entries 1000
after 4000 requests: heapUsed 46 MB, cache entries 1000
after 6000 requests: heapUsed 47 MB, cache entries 1000
after 8000 requests: heapUsed 63 MB, cache entries 1000
```

Even after forced garbage collection, the unbounded version grows by about 40 MB per 2,000 requests: retained memory, not garbage, which is the signature of a leak. The bounded version stays roughly flat (small bumps are normal GC and allocation noise).

In a real investigation you would not know the cause yet. You would run the server, apply load, and take snapshots at intervals:

```bash
node leak.mjs &                       # (comment out the self-test block first)
npx autocannon -c 50 -d 20 http://localhost:3000/user1
curl localhost:3000/snapshot          # snapshot 1
npx autocannon -c 50 -d 20 http://localhost:3000/user1
curl localhost:3000/snapshot          # snapshot 2
```

Expected output of each snapshot call:

```text
wrote Heap.20261206.163810.12518.0.001.heapsnapshot
```

Load both files into Chrome DevTools (Memory tab, Load), select the second, and switch to **Comparison** against the first. Sorting by "Size Delta" shows `Array` and `Object` counts growing by thousands; clicking one and opening **Retainers** shows a chain of references from the array up through a `Map` held by the `cache` variable, which leads you straight to the unbounded cache. The proper fix is a correct cache key (no timestamp) plus a bounded LRU cache with a TTL (for example the `lru-cache` package).

## Pitfalls

- **Optimising without measuring.** Rewriting code "for speed" based on intuition usually targets the wrong place. Profile first, change one thing, re-measure.
- **Measuring cold code.** V8 compiles hot functions with its optimising compiler after they run many times. Benchmarks that run once, or load tests without warm-up, mostly measure startup. Warm up, then measure over enough iterations or seconds.
- **Looking at averages.** An average of 50 ms can hide a p99 of 2 seconds. Always report p95/p99 latency alongside throughput.
- **Profiling in production with `--inspect` exposed.** The inspector port allows remote code execution. Bind it to localhost (the default) and use SSH tunnelling, or prefer `--cpu-prof` and heap snapshot signals.
- **Taking heap snapshots casually on a large production process.** Writing a snapshot pauses the process and needs roughly as much memory again as the heap. Take them on one instance taken out of the load balancer, or reproduce the leak in staging.
- **Raising `--max-old-space-size` to "fix" a leak.** It only delays the crash. Also, in containers, set it below the container memory limit, or the kernel kills the process before V8 even tries to collect garbage.
- **Blaming Node for slow I/O.** If CPU and event loop lag are low but latency is high, the time is spent waiting on databases or other services. Look at query plans, N+1 queries, missing indexes and pool sizes (see [[backend/sql-indexes-queries]]), not at JavaScript.
- **Buffering whole payloads.** Reading a 1 GB file or response into memory with `readFile` or `await res.text()` spikes memory. Use [[streams]] to process data in chunks with backpressure.

> **Note:** The order is always: reproduce, measure, profile, fix one thing, re-measure. The profiler, not your intuition, decides what to optimise.

## Revision questions

<details>
<summary>What does high event loop lag tell you, and what does it not tell you?</summary>

It tells you the main thread was busy running JavaScript (or synchronous native work) and could not process callbacks on time, so the app is CPU-bound in some code path. It does not tell you which function; for that you need a CPU profile. It also does not reveal slow databases, since waiting for I/O does not cause lag.

</details>

<details>
<summary>In a flame graph, what does the width of a box mean, and where do you look first?</summary>

Width is the share of sampled time that function was on the call stack, including time in functions it called. Look for wide boxes, especially wide ones near the top of a stack, because that is self time spent in that function's own code.

</details>

<details>
<summary>How can memory leak in a garbage-collected language like JavaScript?</summary>

The garbage collector only frees objects that are unreachable. If something long-lived still references objects you no longer need, such as a global cache, an event listener on a long-lived emitter, or a timer closure, they stay reachable forever and memory grows.

</details>

<details>
<summary>What would happen if you set `--max-old-space-size=4096` in a container limited to 2 GB of memory?</summary>

V8 would believe it may grow the heap to 4 GB and would not collect aggressively near 2 GB. The container runtime would kill the process with an out-of-memory error (OOM kill) before V8 reports "heap out of memory", often without a useful stack trace. Set the heap limit below the container limit.

</details>

<details>
<summary>Why compare two heap snapshots instead of looking at one?</summary>

A single snapshot shows everything alive, most of it legitimate. Comparing snapshots taken before and after a period of load shows only what grew, which is where a leak hides, and the retainers view then explains what keeps those objects alive.

</details>

<details>
<summary>Practical: add a `/metrics` endpoint to a server that reports event loop p99 delay and heap used.</summary>

```js
import http from 'node:http';
import { monitorEventLoopDelay } from 'node:perf_hooks';

const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();

http.createServer((req, res) => {
  if (req.url === '/metrics') {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({
      eventLoopP99Ms: h.percentile(99) / 1e6,
      heapUsedMb: process.memoryUsage().heapUsed / 1024 / 1024,
    }));
    h.reset(); // start a fresh window for the next scrape
    return;
  }
  res.end('ok');
}).listen(3000);
```

</details>

## Related

- [[event-loop]]
- [[worker-threads-cluster]]
- [[streams]]
- [[async-patterns]]
- [[backend/caching]]
- [[backend/observability]]
