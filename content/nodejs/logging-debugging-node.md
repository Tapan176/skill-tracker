---
title: "Logging and debugging Node apps"
summary: "How to see what your Node app is doing: structured JSON logging with pino (and winston), log levels, request IDs carried by AsyncLocalStorage, step debugging with --inspect in Chrome DevTools and VS Code, node --watch, and diagnostic reports."
parent: null
order: 85
level: intermediate
tags: [nodejs, logging, debugging, observability]
updated: 2026-12-09
sources:
  - https://getpino.io/#/docs/api
  - https://github.com/winstonjs/winston
  - https://nodejs.org/api/async_context.html
  - https://nodejs.org/en/learn/getting-started/debugging
  - https://nodejs.org/api/inspector.html
  - https://nodejs.org/api/cli.html#--watch
  - https://nodejs.org/api/report.html
  - https://code.visualstudio.com/docs/nodejs/nodejs-debugging
---

## TL;DR

In production, write **structured logs**: one JSON object per line, with a level, a timestamp and fields you can search. Use `pino`, the fast default for Node, and tag every line from one request with the same **request ID**, carried automatically by `AsyncLocalStorage`. While developing, stop sprinkling `console.log` and attach a real debugger with `node --inspect`, use `node --watch` to restart on save, and enable **diagnostic reports** so a crash leaves behind evidence.

## Explained simply

### The problem, before any jargon

At your desk, `console.log("user " + id + " logged in")` feels like enough. You run the app, read the line, and move on. In production it falls apart. The server handles 50 requests at once, so lines from different users interleave into a jumble. The text is a sentence, so no tool can answer "show me every error for user 42". There is no way to turn the chatter down on a quiet day or up when something breaks. And when a customer says "my payment failed at 14:03", you cannot tell which of the thousand lines from that minute belong to them.

Debugging has the same issue. Adding `console.log` lines, restarting, reading, and adding more is slow. Node already ships tools that let you freeze a running program and look inside it.

This topic covers both halves: **logging** (a permanent record of what the program did, written for later) and **debugging** (looking inside the program while it runs, right now).

### The picture to keep in your head

Picture a busy restaurant kitchen during the dinner rush.

- `console.log` is a cook shouting "Done!" across the room. Fine with two cooks, useless with twenty.
- A **structured log** is an order ticket with labelled boxes: table, dish, time. In code it is one JSON object per line, such as `{"userId":42,"msg":"user logged in"}`. Because the data sits in named **fields**, a search tool can filter on them later.
- A **log level** is the colour of the ticket: red for a fire, yellow for a delay, white for routine. The levels, from worst to most detailed, are `fatal`, `error`, `warn`, `info`, `debug` and `trace`. The app sets a minimum level and drops anything below it. Production usually runs at `info`; your laptop at `debug`.
- A **request ID** is the table number written on every ticket, so the grill, the salad station and the bar can all find what belongs to table 7. **`AsyncLocalStorage`** is a clipboard that travels with the order: any cook who touches it can read the table number without being told.
- A **debugger** is a pause button for the whole kitchen. You freeze everything, walk around, lift every lid, then press play or move forward one step. A **breakpoint** is a line where you ask it to pause.
- A **diagnostic report** is the investigator's snapshot after an incident: where everyone stood and what was on every burner.

The library most Node services use for structured logs is **pino**. It writes JSON lines to standard output (**stdout**) very quickly and pushes slow work, such as pretty printing or shipping logs elsewhere, into separate threads or processes. **winston** is an older, more flexible alternative.

### Step by step: following one request through the logs

Two requests arrive at almost the same moment. One carries the header `x-request-id: req-A`, the other `req-B`. Each handler logs "request start", calls `loadUser()` (which waits 10 ms and logs "loaded user"), then logs "request done".

1. The server reads the header (or makes a random ID if none was sent) and calls `als.run({ reqId }, handler)`. From now on, anything started inside that handler can ask `als.getStore()` and get back `{ reqId: "req-A" }` (or `req-B`).
2. The logger is created with a **mixin**, a small function pino runs on every log call. The mixin reads the store and adds `reqId` to the line.
3. Both handlers start. `loadUser()` never receives an ID argument, yet its log line still gets the right one.

The output (time, pid and hostname removed) looks like this:

| Line | reqId | msg |
| --- | --- | --- |
| 1 | req-A | request start |
| 2 | req-B | request start |
| 3 | req-A | loaded user |
| 4 | req-A | request done |
| 5 | req-B | loaded user |
| 6 | req-B | request done |

The lines from the two requests interleave, exactly the jumble you feared. But now `grep req-A` pulls out lines 1, 3 and 4: one request's whole story, in order. Return the same ID in the response header and the customer's support ticket can quote it.

### Step by step: catching a bug with the debugger

A function adds up `price * qty` for a cart. Called with `[{ price: 5, qty: 2 }, { price: 3 }]`, it prints `NaN` instead of a number.

1. Put the statement `debugger;` inside the loop. It does nothing in a normal run.
2. Start with `node --inspect-brk buggy.mjs`. Node opens a debug port on `127.0.0.1:9229` and pauses before the first line.
3. Open `chrome://inspect` in Chrome and click your process. DevTools appears.
4. Press F8 (resume). Execution stops at `debugger;` with `item` = `{price: 5, qty: 2}` and `sum` = 0. Resume again: `sum` is now 10.
5. On the second stop, hover over `item`: `qty` is `undefined`. `3 * undefined` is `NaN`, and `10 + NaN` is `NaN`. Bug found, with no extra print statements.

`--inspect` does the same without the initial pause. In VS Code, running your usual command in a **JavaScript Debug Terminal** attaches automatically.

### Why logs go to stdout

The common advice is to log to stdout, one event per line, and let the platform (Docker, systemd, Kubernetes) collect, rotate and ship them. Your app should not manage log files. This keeps the app simple and means logs survive even when a container is replaced.

### The small tools around the edges

- `node --watch app.js` restarts the process every time you save an imported file, with no extra package needed.
- `NODE_DEBUG=http` prints Node's own internal logs; the `debug` package does the same for libraries (`DEBUG=express:*`).
- `--report-uncaught-exception` writes a **diagnostic report** (a JSON snapshot of stacks, memory, open sockets and timers) when the process crashes; `--report-on-signal` writes one on demand from a hung process.
- pino's `redact` option replaces sensitive fields such as `password` with `[Redacted]`.

### How you will use this

- Write `logger.info({ orderId }, "order placed")`: variable parts in fields, a fixed message so identical events group together.
- Log errors as `logger.error({ err }, "payment failed")` so the stack trace becomes a field, never `"failed: " + err`.
- Set the level from an environment variable such as `LOG_LEVEL`, so you can turn on `debug` without redeploying.
- Add a request ID in the first middleware and return it in a response header.
- Reach for `--inspect` instead of a fifth `console.log`, and never expose port 9229 to the network (anyone who reaches it can run code in your process).

## Core idea

### Why not just console.log?

`console.log("user " + id + " logged in")` is fine at your desk. In production it fails: the output is free text that machines cannot filter, there are no levels to turn noise down, nothing links the lines of one request together, and when 50 requests run at once the lines interleave into soup. A **log** is the permanent record of what a running program did. A good log line is:

- **Structured**: data in fields (`{"userId":42,"msg":"user logged in"}`), not buried in a sentence. Log tools can then answer "show all errors for user 42 in the last hour".
- **Levelled**: marked with severity so you can keep volume low normally and raise detail when investigating.
- **Correlated**: carries an ID so you can follow one request through many functions and services.
- **Safe**: never contains passwords, tokens or full card numbers.

### Log levels

A **log level** is a severity label. The app sets a minimum level; anything below it is dropped (and, in pino, costs almost nothing).

| Level (pino number) | Meaning | Example |
| --- | --- | --- |
| `fatal` (60) | The process cannot continue | Database unreachable at startup |
| `error` (50) | An operation failed | Payment request threw |
| `warn` (40) | Unexpected but handled | Retry number 3 of 5 |
| `info` (30) | Normal milestones (pino's default) | Server listening, request completed |
| `debug` (20) | Detail for developers | Cache miss for key X |
| `trace` (10) | Very verbose | Every function call |

Typical practice: `info` in production, `debug` locally, and a way to switch the level without redeploying (an environment variable such as `LOG_LEVEL`).

### pino and winston

- **pino** logs JSON lines to stdout as fast as possible and does expensive work (pretty printing, shipping to services) in **separate processes or worker threads** called transports, so your event loop is not slowed. It is the default in Fastify and a common choice elsewhere.
- **winston** is older and very flexible: multiple destinations (**transports**), custom formats, familiar API. It is slower and does more work in-process. Reasonable for existing apps and complex routing; for new services pino is the usual pick.

Whichever you choose, the modern advice from the 12-factor app is to **log to stdout**, one event per line, and let the platform (Docker, systemd, Kubernetes) collect and ship it. Do not manage log files and rotation inside your app. See [[devops/logging-stack]] and [[backend/observability]] for what happens after logs leave your process.

Key pino features:

- **Child loggers**: `logger.child({ module: 'billing' })` adds fixed fields to every line.
- **`redact`**: list paths like `req.headers.authorization` to replace with `[Redacted]`.
- **Error serialisation**: pass errors as `{ err }` so message and stack become fields.
- **`pino-pretty`**: a development tool that turns JSON into coloured readable lines (`node app.js | npx pino-pretty`). Do not use it in production.
- **`pino-http`**: middleware that logs each HTTP request and response with timing and attaches `req.log`.

### Request IDs with AsyncLocalStorage

Imagine 20 requests at once. Each calls `loadUser()`, then `chargeCard()`. Without help, you must pass a `requestId` argument through every function just to log it. **`AsyncLocalStorage`** (from `node:async_hooks`, stable in Node 16+) solves this: it stores data that follows an asynchronous call chain, like a thread-local variable for the event loop. You call `als.run({ reqId }, callback)`, and any code started inside the callback, however many `await`s deep, can call `als.getStore()` and get that request's data. This builds on the event loop ideas in [[event-loop]] and [[async-patterns]].

With pino's **`mixin`** option, which adds fields to every line, the request ID appears automatically on every log, even from library code that never heard of your request.

```mermaid
flowchart LR
  A["Request arrives"] --> B["Read or create request ID"]
  B --> C["als.run with reqId"]
  C --> D["Handler"]
  D --> E["Service call"]
  E --> F["Database call"]
  D -.->|"logger.info"| L["Log line with reqId"]
  E -.->|"logger.info"| L
  F -.->|"logger.info"| L
```

Also honour an incoming `x-request-id` header (set by your load balancer or an upstream service) and return it in the response, so one ID follows a request across services. This is the basis of **distributed tracing**; the OpenTelemetry standard extends the same idea.

### Debugging with --inspect

A **debugger** lets you pause a running program, look at variables and step line by line. Node includes the **V8 Inspector**: start with `--inspect` and Node listens on `127.0.0.1:9229` for a debugger to attach, using the same protocol as Chrome.

| Flag | Meaning |
| --- | --- |
| `--inspect` | Open the debug port and run immediately |
| `--inspect-brk` | Open the port and **pause on the first line** (for debugging startup code) |
| `--inspect=0.0.0.0:9229` | Listen on all interfaces. **Dangerous**: anyone who can reach the port can run code in your process. Use an SSH tunnel instead |
| `node inspect app.js` | Built-in command-line debugger (no GUI) |

**Chrome DevTools**: run `node --inspect app.js`, open `chrome://inspect` in Chrome and click your process under "Remote Target", or click the green Node icon in any DevTools window. You get the Sources panel (breakpoints, call stack, watch expressions), the console and the Profiler and Memory tabs used in [[performance-node]].

**VS Code** is easier: open the **JavaScript Debug Terminal** and run your normal command there, or press F5 with a `.vscode/launch.json`. Click in the gutter to set a **breakpoint** (a line where execution pauses), and use **conditional breakpoints** (pause only when `user.id === 42`) and **logpoints** (print a message without editing code). Add `debugger;` in source to pause there when a debugger is attached; it does nothing otherwise.

For TypeScript, use source maps so breakpoints land in your `.ts` files (see [[typescript-node]]).

### node --watch and friends

`node --watch app.js` restarts the process whenever an imported file changes. It is stable (since Node 20.13 and 22), needs no `nodemon`, and `--watch-path=./src` limits what is watched. Combine with `--env-file=.env` to load configuration and with `--inspect` to debug. `--watch-preserve-output` keeps previous output on screen.

Other useful diagnostics:

- **`NODE_DEBUG=http,net`** prints internal Node module logs. The popular `debug` package does the same for libraries (`DEBUG=express:*`).
- **`--trace-warnings`** shows where a warning (such as a deprecation) came from; **`--trace-uncaught`** prints the stack for thrown values; **`--stack-trace-limit=50`** gives longer stacks.
- **`--cpu-prof` and `--heap-prof`** write profiles for later analysis ([[performance-node]]).

### Diagnostic reports

A **diagnostic report** is a JSON snapshot of the process: JavaScript and native stack traces, heap statistics, open libuv handles (sockets, timers), resource usage, loaded libraries, environment and Node version. It is like the black box in an aeroplane. Enable it with flags:

- `--report-uncaught-exception` writes one when an exception crashes the process.
- `--report-on-fatalerror` covers fatal errors such as out-of-memory.
- `--report-on-signal` writes one on `SIGUSR2` (`kill -USR2 <pid>`), good for a hung or slow process in production.
- `process.report.writeReport()` creates one on demand from code.

Reports can include environment variables and paths, so treat them as sensitive and keep them out of public bug trackers.

## Example

Install once: `npm i pino pino-pretty`. Node 22 or newer, ES modules.

### Example 1: structured logging with pino

```js
// log.mjs
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',                  // change without redeploying
  redact: ['req.headers.authorization', 'password'],       // these fields are masked
});

logger.info('server starting');
logger.debug('hidden at info level');                      // dropped: below minimum level
logger.info({ userId: 42, plan: 'pro' }, 'user logged in'); // fields first, message second
logger.warn({ password: 'hunter2', attempt: 3 }, 'suspicious login');
const child = logger.child({ module: 'billing' });         // module appears on every line
child.error({ err: new Error('card declined') }, 'payment failed');
```

```bash
node log.mjs                      # raw JSON lines (what production emits)
node log.mjs | npx pino-pretty    # human-friendly view for development
LOG_LEVEL=debug node log.mjs      # now the debug line appears too
```

Expected output of the first command (time, pid and hostname vary; the last line also contains a long `stack` string, shortened here):

```text
{"level":30,"time":1796720792058,"pid":7083,"hostname":"vm","msg":"server starting"}
{"level":30,"time":1796720792063,"pid":7083,"hostname":"vm","userId":42,"plan":"pro","msg":"user logged in"}
{"level":40,"time":1796720792063,"pid":7083,"hostname":"vm","password":"[Redacted]","attempt":3,"msg":"suspicious login"}
{"level":50,"time":1796720792064,"pid":7083,"hostname":"vm","module":"billing","err":{"type":"Error","message":"card declined","stack":"Error: card declined\n    at ..."},"msg":"payment failed"}
```

Note the password was redacted and the error became structured data.

### Example 2: request IDs with AsyncLocalStorage

```js
// reqid.mjs
import { createServer } from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import pino from 'pino';

const als = new AsyncLocalStorage();
const logger = pino({
  mixin() {                                  // runs on every log call
    const store = als.getStore();            // data of the current request, if any
    return store ? { reqId: store.reqId } : {};
  },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadUser() {                  // deep code: no reqId argument needed
  await sleep(10);
  logger.info('loaded user');
}

const server = createServer((req, res) => {
  const reqId = req.headers['x-request-id'] ?? randomUUID(); // reuse upstream ID if present
  res.setHeader('x-request-id', reqId);
  als.run({ reqId }, async () => {           // everything started in here sees this store
    logger.info({ url: req.url }, 'request start');
    await loadUser();
    logger.info('request done');
    res.end('ok\n');
  });
});

server.listen(3004, async () => {
  // Two overlapping requests to show the lines stay separable
  await Promise.all([
    fetch('http://localhost:3004/a', { headers: { 'x-request-id': 'req-A' } }),
    fetch('http://localhost:3004/b', { headers: { 'x-request-id': 'req-B' } }),
  ]);
  server.close();
});
```

```bash
node reqid.mjs
```

Expected output (time, pid and hostname fields omitted here; the exact interleaving may vary, but every line carries the right `reqId`):

```text
{"level":30,"reqId":"req-A","url":"/a","msg":"request start"}
{"level":30,"reqId":"req-B","url":"/b","msg":"request start"}
{"level":30,"reqId":"req-A","msg":"loaded user"}
{"level":30,"reqId":"req-A","msg":"request done"}
{"level":30,"reqId":"req-B","msg":"loaded user"}
{"level":30,"reqId":"req-B","msg":"request done"}
```

You can now run `node reqid.mjs | grep req-A` to see one request's whole story. In Express or Fastify, call `als.run` in the first middleware (or use `pino-http` and Fastify's built-in `request.id`); see [[express-fastify]].

### Example 3: debugger, watch mode and a diagnostic report

Debug a script with breakpoints:

```js
// buggy.mjs
function total(items) {
  let sum = 0;
  for (const item of items) {
    debugger;                    // pauses here when a debugger is attached; no effect otherwise
    sum += item.price * item.qty;
  }
  return sum;
}
console.log(total([{ price: 5, qty: 2 }, { price: 3 }])); // second item has no qty
```

```bash
node buggy.mjs                   # prints NaN: the bug
node --inspect-brk buggy.mjs     # then open chrome://inspect and click "inspect"
```

Expected output of the first run:

```text
NaN
```

In DevTools press F8 to resume to the `debugger` statement, hover over `item` on the second pass and you will see `qty` is `undefined`. In VS Code, run the same command inside a **JavaScript Debug Terminal** and the editor attaches automatically. A minimal `.vscode/launch.json` for pressing F5:

```json
{
  "version": "0.2.0",
  "configurations": [
    { "type": "node", "request": "launch", "name": "Run app", "program": "${workspaceFolder}/src/server.mjs", "envFile": "${workspaceFolder}/.env" }
  ]
}
```

Auto-restart while editing, and write a report from code:

```bash
node --watch --env-file=.env src/server.mjs   # restarts on every saved change to imported files
```

```js
// report.mjs
import process from 'node:process';
import { readFileSync } from 'node:fs';

const file = process.report.writeReport('demo-report.json'); // snapshot of the live process
console.log('report written:', file);
const r = JSON.parse(readFileSync(file, 'utf8'));
console.log(Object.keys(r).slice(0, 8));                     // the main sections
console.log('trigger:', r.header.trigger);
```

```bash
node report.mjs
# For crashes, let Node write one automatically:
node --report-uncaught-exception --report-directory=./reports app.js
# For a hung process in production, ask it for a report without stopping it:
node --report-on-signal app.js &  kill -USR2 $!
```

Expected output of `node report.mjs` (the "Writing Node.js report" lines go to stderr):

```text
report written: demo-report.json
[
  'header',
  'javascriptStack',
  'javascriptHeap',
  'nativeStack',
  'resourceUsage',
  'uvthreadResourceUsage',
  'libuv',
  'workers'
]
trigger: API
```

Open the JSON and look at `javascriptStack` for where the code was, `libuv` for open sockets and timers, and `javascriptHeap` for memory.

## Pitfalls

- **Logging secrets and personal data.** Request bodies and headers contain passwords, tokens and emails. Use `redact` paths, log IDs not whole objects, and review logs as part of [[security-node]] work.
- **Logging too much at `info`.** Per-item loops and big payloads fill disks and cost money. Keep `info` for milestones, use `debug` for detail, and log sizes instead of whole bodies.
- **Passing an error as a string.** `logger.error('failed: ' + err)` loses the stack and fields. Use `logger.error({ err }, 'failed')`.
- **String concatenation instead of fields.** `"user 42 failed"` cannot be queried. Prefer `{ userId: 42 }` plus a constant message so identical events group together.
- **Using `pino-pretty` or synchronous file logging in production.** Pretty printing is slow and breaks JSON tooling. Emit JSON to stdout and let the platform collect it.
- **Losing async context.** `AsyncLocalStorage` follows promises and async functions, but can be lost through some callback-based libraries and custom thread pools or queues. Test that the ID appears after the first `await` in your own code, and pass the ID explicitly when handing work to a queue or worker thread ([[worker-threads-cluster]]).
- **Leaving `--inspect` open to the network.** The debug port gives full code execution. Bind to localhost, tunnel over SSH if you must debug remotely, and never expose 9229 on a public host.
- **Forgetting that `--watch` restarts the whole process.** In-memory state and open connections reset on every save; keep state in a database or cache while developing.

> **Note:** A log line is only useful if someone can find it. Make the message a stable sentence (`"payment failed"`), put the variable parts in fields, and always include an ID (request, user or job). Six months later you will search for those, not for a prose description.

## Revision questions

<details>
<summary>What does "structured logging" mean and why is it preferred in production?</summary>

Each log entry is a machine-readable record (usually one JSON object per line) with fields such as level, time, message and context like `userId` or `reqId`. Tools can then filter, count and alert on fields instead of parsing free text, and entries from many servers can be searched together.

</details>

<details>
<summary>Why is pino considered fast, and what should you avoid doing in-process?</summary>

pino keeps the hot path minimal: it serialises a JSON line and writes it to stdout, and does heavy work such as pretty printing or shipping logs in separate transports (worker threads or other processes). Avoid `pino-pretty`, synchronous file writes and heavy formatting inside the app process in production.

</details>

<details>
<summary>How does AsyncLocalStorage let every log line include the request ID without passing it around?</summary>

`als.run({ reqId }, fn)` stores the data for the whole asynchronous call chain started inside `fn`, across `await`s and callbacks. Any code in that chain can call `als.getStore()`. A pino `mixin` reads the store on each log call and adds `reqId` automatically.

</details>

<details>
<summary>What is the difference between `--inspect` and `--inspect-brk`, and how do you attach Chrome DevTools?</summary>

`--inspect` opens the debug port (9229) and runs the program normally; `--inspect-brk` also pauses on the first line, which is needed to debug code that runs at startup. Open `chrome://inspect` in Chrome, find the Node target under Remote Target and click inspect to get breakpoints, call stacks and profilers.

</details>

<details>
<summary>What is a Node diagnostic report and how do you trigger one?</summary>

A JSON snapshot of the process state: JavaScript and native stacks, heap stats, libuv handles, resource usage and environment details. Trigger it with `--report-uncaught-exception`, `--report-on-fatalerror`, `--report-on-signal` (then `kill -USR2 <pid>`), or `process.report.writeReport()`. It is especially useful to diagnose crashes and hung processes in production.

</details>

<details>
<summary>Why should logs go to stdout instead of files managed by your Node app?</summary>

The platform running the app (Docker, systemd, Kubernetes, a PaaS) already captures stdout and handles rotation, retention and shipping to a central system. Writing and rotating files yourself adds complexity and I/O, and logs are lost with ephemeral containers.

</details>

## Related

- [[performance-node]] for profiling, flame graphs and heap snapshots in the same DevTools
- [[deploying-node]] for collecting stdout logs under Docker and systemd
- [[security-node]] for what must never appear in logs
- [[express-fastify]] for logging middleware and Fastify's built-in pino
- [[event-loop]] for why synchronous logging can stall a server
- [[testing-node]] for catching bugs before a debugger is needed
- [[backend/observability]] for logs, metrics and traces together
- [[devops/logging-stack]] for shipping and searching logs at scale
