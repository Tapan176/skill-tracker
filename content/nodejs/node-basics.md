---
title: "Node.js basics"
summary: "What Node.js is (V8 plus libuv), why it is single-threaded yet fast at I/O, how to install it, run scripts, use the REPL, read arguments and environment variables, and the globals every script can use."
parent: null
order: 10
level: beginner
tags: [nodejs]
updated: 2026-12-06
sources:
  - https://nodejs.org/en/learn/getting-started/introduction-to-nodejs
  - https://nodejs.org/en/about/previous-releases
  - https://nodejs.org/api/cli.html
  - https://nodejs.org/api/repl.html
  - https://nodejs.org/api/process.html
  - https://nodejs.org/api/globals.html
  - https://nodejs.org/en/learn/typescript/run-natively
---

## TL;DR

Node.js is a program that runs JavaScript outside the browser. It glues Google's **V8** JavaScript engine to **libuv**, a C library that talks to the operating system for files, network and timers. Your JavaScript runs on one main thread, but slow work like disk and network I/O happens in the background, so one Node process can serve thousands of connections at once. You run a file with `node app.js`, explore interactively in the **REPL** with plain `node`, and talk to the outside world through `process.argv`, `process.env` and the built-in modules (`node:fs`, `node:http`, `node:path` and friends).

## Core idea

### What problem Node solves

Before 2009, JavaScript lived only inside web browsers. Ryan Dahl created Node.js to let the same language run on servers, with one specific design goal: handle many slow, waiting tasks (network requests, database queries, file reads) without needing one operating-system thread per task.

A **runtime** is the program that actually executes your code and supplies the functions it can call. In a browser, the runtime gives you `document`, `window` and `fetch`. In Node, the runtime gives you `process`, `fs` (file system), `http`, `Buffer` and more, but no `document`, because there is no web page.

### The two engines inside: V8 and libuv

| Part | What it is | What it does for you |
| --- | --- | --- |
| **V8** | Google's JavaScript engine (also in Chrome), written in C++ | Parses your JS, compiles it to machine code with a **JIT** (just-in-time) compiler, manages memory with a garbage collector |
| **libuv** | A C library for asynchronous I/O | Runs the **event loop**, talks to the OS for sockets, files, timers, child processes; keeps a small **thread pool** (4 threads by default) for work the OS cannot do asynchronously, such as many file operations and `crypto` hashing |
| **Node bindings and core modules** | C++ glue plus JavaScript modules like `node:fs`, `node:http` | Expose libuv and V8 features as friendly JavaScript APIs |
| **npm** | The package manager shipped with Node | Installs third-party libraries from the npm registry |

```mermaid
flowchart TB
  A["Your code: app.js"] --> B["Core modules: fs, http, path"]
  B --> C["Node C++ bindings"]
  A --> V["V8: runs JavaScript"]
  C --> U["libuv: event loop"]
  U --> OS["Operating system: sockets, timers"]
  U --> TP["Thread pool: files, crypto, dns.lookup"]
  TP --> OS
```

### Single-threaded, but non-blocking

Your JavaScript runs on **one main thread**: only one line of your code executes at any moment. That sounds slow, but most server work is waiting, not computing. When you ask Node to read a file or call a database, it hands the job to libuv and immediately continues with the next line. When the result is ready, libuv puts a **callback** (a function you supplied to run later) into a queue, and the **event loop** (the loop that keeps picking ready callbacks and running them) calls it.

- **Blocking** code makes the thread wait (for example `fs.readFileSync` or a huge `for` loop). Nothing else can run during that time.
- **Non-blocking** (asynchronous) code starts the work and returns at once, delivering the result later through a callback, a **promise** (an object representing a future value) or an event.

This is why Node is excellent for I/O-heavy services (APIs, proxies, real-time chat) and weaker for CPU-heavy work (video encoding, big number crunching) unless you move that work to **worker threads**. The details live in [[event-loop]].

### Versions and LTS

A new **major** version (the first number, as in v26.14.0) can contain breaking changes. Each major spends about six months as **Current** (for library authors to test against) and then, if it is an LTS line, becomes **LTS** (Long-Term Support): about 30 months of bug and security fixes in total, first as **Active LTS**, later as **Maintenance LTS** (critical fixes only). Up to Node 26, only even-numbered majors became LTS and odd ones died after six months. Starting with Node 27, Node moves to **one major release per year**, every major becomes LTS, and each starts with a public **Alpha** phase.

| Line (as of December 2026) | Status | Use it for |
| --- | --- | --- |
| Node 26 "Lithium" | LTS (newest) | New production projects |
| Node 24 "Krypton" | LTS | Existing apps; fine to stay on for now |
| Node 22 "Jod" | LTS, nearing end of life | Plan an upgrade |
| Node 27 | Alpha | Experimenting only |
| Node 20 and older, all odd versions | End of life | Never in production |

Check the official release table before choosing, because dates move. Install Node with a **version manager** such as `nvm`, `fnm` or `volta` so you can switch versions per project instead of installing system-wide. A `.nvmrc` or `.node-version` file in the project records the version the team uses.

### Ways to run code

| Command | What it does |
| --- | --- |
| `node` | Opens the **REPL** (Read-Eval-Print Loop): type an expression, see its value |
| `node app.js` | Runs a file |
| `node -e "console.log(1+1)"` | Evaluates a one-liner |
| `node -p "process.version"` | Evaluates and prints the result |
| `node --watch app.js` | Restarts automatically when files change (stable since Node 22) |
| `node --env-file=.env app.js` | Loads environment variables from a file (Node 20.6+) |
| `node --run test` | Runs a `package.json` script without npm's overhead (Node 22+) |
| `node --inspect app.js` | Opens a debugger port for Chrome DevTools or VS Code |
| `node app.ts` | Runs TypeScript by stripping type annotations (enabled by default from Node 22.18 and 23.6; only "erasable" syntax such as type annotations, not `enum`) |

### Talking to the outside world: process, argv, env, exit codes

The global **`process`** object describes the running program:

- **`process.argv`**: an array of command-line arguments. Index 0 is the path to `node`, index 1 is the script path, your arguments start at index 2.
- **`process.env`**: environment variables, always strings (or `undefined`). Used for configuration like `PORT` or `DATABASE_URL`.
- **`process.exitCode`**: set this to a number to choose the exit status when the program finishes. `0` means success; anything else means failure, which shells and CI systems check.
- **`process.cwd()`**: the **current working directory**, the folder you ran the command from (not necessarily the folder of the script).
- **`process.stdout` / `process.stderr` / `process.stdin`**: the standard output, error and input streams.

### Globals you get for free

These exist in every Node file without importing anything: `console`, `process`, `Buffer`, `setTimeout`/`setInterval`/`setImmediate`, `queueMicrotask`, `structuredClone`, `URL`, `URLSearchParams`, `fetch`, `AbortController`, `TextEncoder`/`TextDecoder`, and `globalThis` (the global object itself). Things like `fs` and `path` must be imported, ideally with the **`node:` prefix** (`import fs from 'node:fs'`), which makes it unmistakable that you mean the built-in module and not an npm package with the same name.

### Node compared with the browser

| | Browser | Node.js |
| --- | --- | --- |
| Global object | `window` (and `globalThis`) | `globalThis` |
| DOM (`document`) | Yes | No |
| File system access | No (sandboxed) | Yes, full access as your user |
| Module system | ES modules | ES modules and CommonJS (see [[modules-esm-commonjs]]) |
| Who controls the version | Each visitor's browser | You do |
| `fetch`, `URL`, `AbortController` | Yes | Yes (`fetch` stable since Node 21) |

## Explained simply

Imagine a restaurant with **one waiter** (the main thread) and a **kitchen with several cooks** (libuv and the operating system).

A slow restaurant would have the waiter take an order, walk to the kitchen, and stand there until the dish is ready before serving the next table. That is **blocking**.

Node's waiter takes an order, pins the ticket in the kitchen, and immediately goes to the next table. When a dish is ready, the kitchen rings a bell and puts the plate on a counter (the **queue**). Whenever the waiter has a free moment, they pick up the next plate and deliver it (the **event loop** running a **callback**). One waiter can serve a whole room this way.

The weakness: if a customer asks the waiter to personally hand-carve a giant ice sculpture (a CPU-heavy computation), the waiter is stuck and every other table waits. The fix is to hire a separate helper for that job (a **worker thread**) or give it to another service.

The REPL is like chatting with the waiter directly: you say `2 + 2`, they answer `4` immediately, which is perfect for quick experiments.

## Example

### 1. First script, and the REPL

Create `hello.js`:

```js
// hello.js
const name = process.argv[2] ?? 'world';   // first user argument, or a default
console.log(`Hello, ${name}!`);
console.log('Node version:', process.version);
console.log('Platform:', process.platform);
```

```bash
node hello.js
node hello.js Tapan
```

Expected output (version and platform will match your machine):

```text
Hello, world!
Node version: v26.14.0
Platform: linux
Hello, Tapan!
Node version: v26.14.0
Platform: linux
```

Now try the REPL. Type `node` and press Enter:

```text
> 0.1 + 0.2
0.30000000000000004
> [1, 2, 3].map(n => n * 2)
[ 2, 4, 6 ]
> _.length
3
> .help
```

The special variable `_` holds the last result. Commands starting with a dot (`.help`, `.exit`, `.load file.js`, `.editor` for multi-line input) control the REPL itself. Press Ctrl+D or type `.exit` to leave.

### 2. A small CLI with arguments, env vars and exit codes

`util.parseArgs` (built in since Node 18.3) parses flags without any npm package.

```js
// greet.mjs
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  options: {
    shout: { type: 'boolean', short: 's' },     // --shout or -s
    times: { type: 'string', default: '1' },    // values arrive as strings
  },
  allowPositionals: true,                        // allow bare words like "Ada"
});

const name = positionals[0];
if (!name) {
  console.error('Usage: node greet.mjs <name> [--shout] [--times N]');
  process.exitCode = 1;                          // signal failure without killing pending work
} else {
  const greeting = process.env.GREETING ?? 'Hello'; // env vars are strings or undefined
  let line = `${greeting}, ${name}!`;
  if (values.shout) line = line.toUpperCase();
  for (let i = 0; i < Number(values.times); i++) console.log(line);
}
```

```bash
node greet.mjs Ada --times 2
GREETING=Hi node greet.mjs Ada -s
node greet.mjs; echo "exit code: $?"
```

Expected output:

```text
Hello, Ada!
Hello, Ada!
HI, ADA!
Usage: node greet.mjs <name> [--shout] [--times N]
exit code: 1
```

Setting `process.exitCode` instead of calling `process.exit(1)` lets Node finish writing output and closing files before it exits.

### 3. Seeing non-blocking I/O for real

This script starts a file read, keeps working, and only later receives the result. It also loads configuration from a `.env` file using a built-in flag.

```bash
# .env  (a plain text file next to the script)
APP_NAME=learnbook-demo
```

```js
// nonblocking.mjs
import { readFile } from 'node:fs/promises';

console.log('1. app:', process.env.APP_NAME);      // loaded by --env-file

const started = performance.now();                  // high-resolution timer, global
const pending = readFile(new URL(import.meta.url)); // read this very file, returns a promise

console.log('2. read started, main thread is free');
setTimeout(() => console.log('4. a timer fired'), 0);

const data = await pending;                         // top-level await works in .mjs files
console.log(`3. got ${data.length} bytes after ${(performance.now() - started).toFixed(1)} ms`);
```

```bash
node --env-file=.env nonblocking.mjs
```

Expected output (byte count and time will differ):

```text
1. app: learnbook-demo
2. read started, main thread is free
4. a timer fired
3. got 410 bytes after 0.9 ms
```

Line 2 prints before the file arrives, proving the read did not block. Lines 3 and 4 can swap between runs: whether the timer or the file read finishes first depends on how quickly the disk answers, which is a first taste of why ordering in async code needs care; [[event-loop]] explains the rules.

## Pitfalls

- **Expecting browser globals.** `window`, `document` and `localStorage` do not exist in Node. Use `globalThis` for the global object and keep DOM code out of server files.
- **Blocking the main thread.** `fs.readFileSync`, `crypto.pbkdf2Sync` or a long loop inside a request handler freezes every other request. Use the async versions on servers; sync versions are fine in one-off CLI scripts and startup code.
- **Confusing `process.cwd()` with the script's folder.** Running `node scripts/build.js` from the repo root makes `cwd()` the root. To find files next to the script, use `import.meta.dirname` (ESM, Node 20.11+) or `__dirname` (CommonJS). See [[fs-and-path]].
- **Treating env vars as typed values.** `process.env.DEBUG = false` stores the string `"false"`, which is truthy. Always parse: `process.env.DEBUG === 'true'`, `Number(process.env.PORT ?? 3000)`.
- **Calling `process.exit()` too eagerly.** It ends the process immediately, possibly before buffered output to a pipe or file is written. Prefer `process.exitCode = 1` and let the program end naturally.
- **Installing Node system-wide with sudo.** It leads to permission errors with global packages and makes switching versions hard. Use a version manager and pin the version per project.
- **Running a non-LTS or end-of-life version in production.** Current and Alpha releases change quickly, and EOL versions (Node 20 and older) get no security fixes. Pick an LTS line.

> **Note:** Node runs your JavaScript on one thread. Every millisecond your code spends computing is a millisecond in which no other request, timer or I/O callback can run. Keep work on the main thread short and let I/O be asynchronous.

## Revision questions

<details>
<summary>What are V8 and libuv, and what does each contribute to Node?</summary>

V8 is the JavaScript engine: it parses, compiles and runs your JS and handles garbage collection. libuv is a C library that provides the event loop, asynchronous access to the OS (sockets, timers, files) and a small thread pool for operations the OS cannot do asynchronously.

</details>

<details>
<summary>Node runs JavaScript on a single thread. Why can it still handle thousands of concurrent connections?</summary>

Because most server work is waiting on I/O. Node hands I/O to the OS or libuv's thread pool and keeps running other callbacks; when results arrive, the event loop runs their callbacks. The single thread is only busy while your JS is actually computing.

</details>

<details>
<summary>What would happen if a request handler ran a loop that takes 2 seconds of CPU time?</summary>

The event loop is blocked for 2 seconds: no other requests are answered, timers fire late and health checks may fail. Move heavy computation to a worker thread, a separate process or a queue-based service.

</details>

<details>
<summary>Why prefer `process.exitCode = 1` over `process.exit(1)`?</summary>

`process.exit()` stops the process immediately, which can cut off pending writes to stdout, files or sockets. Setting `exitCode` lets Node finish outstanding work and exit naturally with that status.

</details>

<details>
<summary>Which Node version line should a new production project use, and why?</summary>

The newest LTS line (Node 26 in late 2026), because LTS releases receive bug and security fixes for about 30 months in total. Current, Alpha and end-of-life versions are not for production. From Node 27 onward every annual major becomes LTS after its Current phase.

</details>

<details>
<summary>Practical task: write a one-liner that prints how many CPU cores the machine has.</summary>

```bash
node -p "require('node:os').availableParallelism()"
```

`os.availableParallelism()` (Node 18.14+) returns a number like `8`. `-p` evaluates the expression and prints it.

</details>

## Related

- [[event-loop]]
- [[modules-esm-commonjs]]
- [[npm-packages]]
- [[async-patterns]]
- [[fs-and-path]]
- [[python/python-basics]]
