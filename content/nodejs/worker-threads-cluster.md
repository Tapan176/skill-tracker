---
title: "Worker threads and clustering"
summary: "How to use more than one CPU core in Node: worker_threads for CPU-heavy work, cluster for running several copies of a server, and child_process for running other programs, plus when to use each."
parent: null
order: 70
level: advanced
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/worker_threads.html
  - https://nodejs.org/api/cluster.html
  - https://nodejs.org/api/child_process.html
  - https://nodejs.org/api/os.html#osavailableparallelism
  - https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop
  - https://github.com/piscinajs/piscina
---

## TL;DR

Your JavaScript in Node runs on a single main thread, so one long calculation freezes every other request. Node gives you three escape hatches. **`worker_threads`** runs JavaScript on extra threads inside the same process, ideal for CPU-heavy tasks like image resizing or hashing. **`cluster`** starts several copies of your whole server process that share one port, so a web server can use all CPU cores. **`child_process`** runs any other program (a shell command, Python script, ffmpeg) and talks to it through pipes. Use a worker pool for CPU work, cluster (or a process manager or containers) for scaling a stateless server, and child processes for external tools.

## Explained simply

### The problem, before any jargon

Node runs your JavaScript on one thread, the **main thread**. That is fine while your server is mostly *waiting*: for the database, the network, the disk. Node hands those waits to the operating system and keeps serving other requests. Work like this is called **I/O-bound**.

Now a request asks the server to resize a large image, hash a password synchronously, or parse a 50 MB JSON file. That is **CPU-bound** work: the code is busy calculating, not waiting. While it runs, the main thread cannot do anything else, so every other user's request is stuck. This is **blocking the event loop**.

Meanwhile your machine has several **CPU cores**, each able to run one thread at a time, and a plain Node process uses only one of them for JavaScript. Node gives you three ways out: extra threads, extra copies of your server, and other programs.

### The picture to keep in your head

Picture a café with one barista. Taking orders and handing out drinks is quick, and while the coffee machine runs (I/O) she serves other customers. Then someone orders a hand-carved ice sculpture. If she carves it herself, nobody else is served for an hour.

- **Worker threads** (`worker_threads`): she hires assistants who work in the back room of the *same* café. Each assistant is a **thread**, a separate path of execution inside the same running program (**process**). Each has their own workbench: their own copy of the JavaScript engine (an **isolate**) and their own memory, so they cannot see her variables. They communicate by passing notes: `postMessage` sends a copy of the data, and the reply comes back as a `message` event.
- **Cluster** (`cluster`): the owner opens several identical cafés side by side, with a doorman at a shared entrance sending each new customer to the next café in turn. The doorman is the **primary** process; each café is a **worker process**, a full copy of your server. They all appear to listen on the same port. If one café burns down, the doorman opens a new one. But a loyalty card stamped at café 1 means nothing at café 3, because processes share no memory.
- **Child process** (`child_process`): the barista phones an outside bakery, a completely different program such as `git`, `ffmpeg` or a Python script, and waits for the delivery through pipes (its standard output).

Where the café picture misleads: hiring an assistant is not free. Each worker thread takes tens of milliseconds and a few megabytes to start, so you hire a fixed team once and give them a queue of jobs, a **worker pool**, instead of hiring a new assistant for every order.

### Step by step: eight slow jobs, four assistants

Take a deliberately slow function, `fib(36)`, which takes roughly 124 ms of pure calculation on a sample 4-core machine. You need it computed 8 times.

**On the main thread**, the jobs run one after another: 8 × about 124 ms ≈ 994 ms, and the server answers nobody during that time.

**With a pool of 4 workers:**

1. At startup the pool creates 4 workers once and puts them in an "idle" list. They stay alive.
2. You call `pool.run(36)` eight times. Each call adds a job to a queue and returns a promise.
3. The pool hands jobs 1 to 4 to the four idle workers with `postMessage(36)`. The queue now holds jobs 5 to 8; the idle list is empty.
4. Each worker calculates on its own core. The main thread is free the whole time, so it can keep answering other requests.
5. When a worker finishes, it posts back `14930352`. The pool resolves that job's promise, marks the worker idle, and immediately hands it the next queued job.
6. After two rounds, all 8 promises are resolved.

| Time (approx.) | Workers busy | Jobs waiting | Jobs done |
| --- | --- | --- | --- |
| 0 ms | 4 | 4 | 0 |
| ~125 ms | 4 | 0 | 4 |
| ~250 ms | 0 | 0 | 8 |

The measured total was about 351 ms: roughly 3 times faster, not 4. Starting workers, copying messages and sharing cores with other programs all cost something. The speed-up gets closer to the number of cores only when each job is large compared with that overhead.

### Messages, copies and shared memory

When you `postMessage` an object, Node copies it with the **structured clone algorithm**. That handles plain objects, arrays, Maps, Dates and typed arrays, but not functions. Copying a huge object is slow, so for big binary data you can **transfer** an `ArrayBuffer` instead: it moves to the worker and the sender can no longer use it. A `SharedArrayBuffer` is memory both sides see at once, coordinated with `Atomics`; it is powerful but easy to get wrong, so use plain messages unless you have measured a need.

### Cluster in practice

With `cluster`, the primary calls `cluster.fork()` once per core, and each fork reruns your script as a worker that calls `server.listen(3000)`. On Linux and macOS the primary accepts connections and hands them out round-robin, so four requests in a row are answered by four different process IDs. When a worker crashes, the primary receives an `exit` event and forks a replacement.

The catch is memory. A session stored in a `Map` lives in one process only, so a user who logged in on worker 1 looks logged out on worker 2. Shared state goes in Redis or a database. Today many teams skip `cluster` and run one Node process per container, letting Kubernetes run several replicas instead.

### Running other programs safely

`execFile(cmd, args)` and `spawn(cmd, args)` run a program with its arguments as an array, with no shell in between, so a filename like `x; rm -rf ~` is treated as text. `exec(string)` passes the whole string to a shell, which makes it dangerous with user input. `spawn` streams output as it arrives; `execFile` collects it all and gives it to you at the end.

### How to choose

- A CPU-heavy function (image processing, hashing, big parsing) slows every request: a worker pool (the Piscina library in real projects).
- A stateless HTTP server on one machine should use all cores: `cluster` or a process manager such as PM2.
- Already on Kubernetes or another orchestrator: one process per container, more replicas.
- You need git, ffmpeg or a Python script: `execFile` or `spawn`.
- Database calls and `fetch` feel slow: none of the above. That work is I/O, already non-blocking, and threads will not make it faster.

## Core idea

### Why Node needs help with CPU work

Recall from [[event-loop]] that Node runs your JavaScript on one thread, the **main thread**, and uses an **event loop** to juggle many waiting operations. Waiting on the network or disk is cheap: Node hands the waiting to the operating system or to libuv's internal thread pool and moves on. That is called **I/O-bound** work.

**CPU-bound** work is different: the code is busy calculating, not waiting. Parsing a 50 MB JSON file, computing a password hash synchronously, resizing an image in pure JavaScript, or running a big loop all occupy the main thread. While that happens the event loop cannot run any callbacks, so every other user's request is stuck. This is called **blocking the event loop**.

A computer has several **CPU cores**, each able to run one thread at a time. To use more than one, you need more than one thread or process. `os.availableParallelism()` (Node 18.14+) tells you how many your program can usefully use.

| Term | Meaning |
| --- | --- |
| **Process** | A running program with its own memory. Processes cannot see each other's variables. |
| **Thread** | A path of execution inside a process. Threads in one process can share memory. |
| **Isolate** | A separate instance of the V8 JavaScript engine with its own heap. Each worker thread gets one. |
| **IPC** | Inter-process communication: messages passed between processes through a channel. |

### The three tools compared

| | `worker_threads` | `cluster` | `child_process` |
| --- | --- | --- | --- |
| Runs | JavaScript in a new thread | A copy of your Node app in a new process | Any executable in a new process |
| Memory | Separate JS heap, can share `SharedArrayBuffer` | Fully separate | Fully separate |
| Startup cost | Tens of milliseconds and a few MB | A full Node process (more MB, slower) | Depends on the program |
| Communication | `postMessage`, transferable objects, shared memory | IPC messages | stdin/stdout/stderr pipes, IPC with `fork()` |
| Typical use | CPU-heavy functions | Scale an HTTP server across cores | Run git, ffmpeg, Python, shell scripts |
| Crash isolation | A crash in a worker emits `error`; main survives | Primary can restart a dead worker | Parent sees exit code |

```mermaid
flowchart TB
  subgraph P1["One process: worker_threads"]
    M["Main thread + event loop"] -->|postMessage| W1["Worker thread 1"]
    M -->|postMessage| W2["Worker thread 2"]
  end
  subgraph P2["Many processes: cluster"]
    PR["Primary process"] -->|fork| C1["Worker process 1"]
    PR -->|fork| C2["Worker process 2"]
    PR -.->|"shares port 3000"| C1
    PR -.->|"shares port 3000"| C2
  end
  subgraph P3["child_process"]
    N["Node app"] -->|"spawn / execFile"| X["ffmpeg, git, python"]
  end
```

### worker_threads in detail

You create a worker with `new Worker(file, { workerData })`. The file runs in a new thread with its own event loop and its own V8 isolate, so it does not see the main thread's variables. Communication happens by messages:

- `worker.postMessage(value)` from the main thread and `parentPort.postMessage(value)` from the worker. Values are copied with the **structured clone algorithm**, which handles objects, arrays, Maps, Dates and typed arrays, but not functions or class instances' methods.
- **Transferable objects** such as `ArrayBuffer` can be moved instead of copied by listing them in a transfer list. After transfer, the sender can no longer use them. This avoids copying large binary data.
- A **`SharedArrayBuffer`** is memory that several threads see at the same time. To coordinate safely you use **`Atomics`** operations. This is powerful but easy to get wrong; prefer messages unless you measured a need.

Creating a worker costs time and memory, so for a server you do not create one per request. You use a **worker pool**: a fixed set of long-lived workers and a queue of tasks. The popular library **Piscina** implements this well; Example 2 builds a tiny one so you can see how it works.

Note that worker threads do not speed up I/O. Database calls and HTTP requests are already non-blocking on the main thread.

### cluster in detail

The `cluster` module lets one **primary** process `fork()` several **worker processes** that all run the same script. Each worker calls `server.listen(3000)`, but the port is actually shared: by default on Linux and macOS the primary accepts connections and hands them to workers round-robin. If a worker crashes, the primary gets an `exit` event and can start a replacement.

Because the processes do not share memory, any in-memory state (sessions in a `Map`, caches, rate-limit counters) differs between workers. Store shared state in Redis or a database.

In 2026 many deployments skip `cluster` entirely: they run one Node process per container and let Kubernetes or another orchestrator run several replicas behind a load balancer (see [[devops/kubernetes-basics]]). Process managers such as PM2 also wrap `cluster` for you. `cluster` is still useful on a single VM.

### child_process in detail

| Function | What it does | Output |
| --- | --- | --- |
| `spawn(cmd, args)` | Starts a program, streams its output | Streams (`child.stdout`) |
| `execFile(cmd, args)` | Runs a program, buffers output | Callback or promise with full `stdout` |
| `exec(commandString)` | Runs a string through a shell | Buffered; shell features like pipes work |
| `fork(modulePath)` | Starts a new Node process with an IPC channel | `child.send()` / `process.on('message')` |

`exec` passes a whole string to the shell, so it is dangerous with user input (see [[security-node]]). Prefer `execFile` or `spawn` with an argument array.

## Example

All examples are ES modules (`.mjs`) and run on Node 22 or newer with no packages installed. Timings are from a 4-core machine; yours will differ.

### 1. Simple: move a CPU-heavy function off the main thread

The ticker shows the event loop staying responsive while the worker computes.

```js
// blocking.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); } // deliberately slow

if (isMainThread) {
  const ticker = setInterval(() => console.log('tick'), 200); // proves the main thread is free
  const start = Date.now();
  // Start this same file again, but as a worker thread
  const worker = new Worker(new URL(import.meta.url), { workerData: 40 });
  worker.on('message', (result) => {
    console.log(`fib(40) = ${result} in ${Date.now() - start}ms`);
    clearInterval(ticker);
  });
  worker.on('error', (err) => console.error('worker failed', err));
} else {
  // Inside the worker: compute and send the answer back
  parentPort.postMessage(fib(workerData));
}
```

```bash
node blocking.mjs
```

Expected output:

```text
tick
tick
tick
tick
fib(40) = 102334155 in 939ms
```

If you instead call `fib(40)` directly on the main thread, no `tick` lines appear until it finishes.

### 2. Typical: a small worker pool that uses all cores

```js
// pool.mjs - a minimal fixed-size worker pool
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

export class WorkerPool {
  #idle = [];
  #queue = [];
  #workers = [];

  constructor(file, size = availableParallelism()) {
    for (let i = 0; i < size; i++) {
      const w = new Worker(file); // long-lived: created once, reused for many tasks
      this.#workers.push(w);
      this.#idle.push(w);
    }
  }

  run(data) {
    return new Promise((resolve, reject) => {
      this.#queue.push({ data, resolve, reject });
      this.#next();
    });
  }

  #next() {
    if (this.#idle.length === 0 || this.#queue.length === 0) return; // nothing to do
    const worker = this.#idle.pop();
    const { data, resolve, reject } = this.#queue.shift();
    const onMessage = (result) => { cleanup(); resolve(result); };
    const onError = (err) => { cleanup(); reject(err); };
    const cleanup = () => {
      worker.off('message', onMessage);
      worker.off('error', onError);
      this.#idle.push(worker); // worker is free again
      this.#next();            // pick up the next queued task
    };
    worker.once('message', onMessage);
    worker.once('error', onError);
    worker.postMessage(data);
  }

  close() {
    return Promise.all(this.#workers.map((w) => w.terminate()));
  }
}
```

```js
// fib-worker.mjs - runs inside each worker, handles many messages
import { parentPort } from 'node:worker_threads';
function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
parentPort.on('message', (n) => parentPort.postMessage(fib(n)));
```

```js
// main.mjs
import { WorkerPool } from './pool.mjs';

const jobs = [36, 36, 36, 36, 36, 36, 36, 36];
function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }

let t = performance.now();
jobs.map(fib); // all on the main thread, one after another
console.log(`main thread, sequential: ${Math.round(performance.now() - t)}ms`);

const pool = new WorkerPool(new URL('./fib-worker.mjs', import.meta.url), 4);
t = performance.now();
const results = await Promise.all(jobs.map((n) => pool.run(n))); // 4 at a time
console.log(`pool of 4 workers:      ${Math.round(performance.now() - t)}ms`);
console.log(`results all equal: ${results.every((r) => r === 14930352)}`);
await pool.close(); // otherwise the idle workers keep the process alive
```

```bash
node main.mjs
```

Expected output:

```text
main thread, sequential: 994ms
pool of 4 workers:      351ms
results all equal: true
```

About 3x faster with 4 cores, not 4x, because of worker startup and message overhead. In a real project use Piscina, which adds task cancellation, timeouts, queue limits and resource limits.

### 3. Real-world: cluster an HTTP server and call an external program

```js
// cluster.mjs
import cluster from 'node:cluster';
import http from 'node:http';
import { availableParallelism } from 'node:os';

const WORKERS = Math.min(availableParallelism(), 4);

if (cluster.isPrimary) {
  console.log(`primary ${process.pid} starting ${WORKERS} workers`);
  for (let i = 0; i < WORKERS; i++) cluster.fork(); // each fork re-runs this file as a worker

  cluster.on('exit', (worker, code, signal) => {
    console.log(`worker ${worker.process.pid} died (${signal ?? code}), starting a new one`);
    cluster.fork(); // self-healing: keep the worker count constant
  });
} else {
  http.createServer((req, res) => {
    if (req.url === '/crash') process.exit(1); // simulate a fatal bug
    res.end(`handled by ${process.pid}\n`);
  }).listen(3000); // all workers "listen" on 3000; the primary distributes connections
  console.log(`worker ${process.pid} listening`);
}
```

```bash
node cluster.mjs &
for i in 1 2 3 4; do curl -s localhost:3000/; done
curl -s localhost:3000/crash
```

Expected output (PIDs will differ):

```text
primary 6746 starting 4 workers
worker 6754 listening
worker 6753 listening
worker 6755 listening
worker 6761 listening
handled by 6753
handled by 6754
handled by 6755
handled by 6761
worker 6753 died (1), starting a new one
worker 6813 listening
```

Different PIDs answer each request (round-robin), and the crash is healed automatically.

Now running other programs safely with `child_process`:

```js
// child.mjs
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);

// execFile: no shell, arguments passed as an array (safe with user input), output buffered
const { stdout } = await execFileAsync('node', ['--version']);
console.log(`node version via execFile: ${stdout.trim()}`);

// spawn: output streamed; readline splits the stream into lines
// (raw 'data' chunks do not line up with lines)
const child = spawn('node', ['-e', 'for (let i = 1; i <= 3; i++) console.log("line " + i)']);
createInterface({ input: child.stdout }).on('line', (line) => console.log(`[child] ${line}`));
child.on('close', (code) => console.log(`child exited with code ${code}`));
```

```bash
node child.mjs
```

Expected output:

```text
node version via execFile: v24.x.x   (your installed version)
[child] line 1
[child] line 2
[child] line 3
child exited with code 0
```

## Pitfalls

- **Using workers for I/O.** Wrapping database queries or `fetch` calls in worker threads adds overhead and gains nothing; that work is already non-blocking. Use workers only for measured CPU-bound work.
- **Creating a worker per request.** Each worker starts a new V8 isolate. Under load you will spend more time starting workers than working, and memory spikes. Use a fixed pool sized near `availableParallelism()`.
- **Sending huge objects back and forth.** Structured cloning copies data. Passing a 100 MB object costs real time on both sides. Transfer `ArrayBuffer`s, send only IDs or file paths, or let the worker read the data itself.
- **Keeping state in memory with cluster.** Sessions or rate-limit counters stored in a variable exist only in one worker, so users see random logouts and limits do not work. Store shared state in Redis or a database.
- **Forgetting to handle worker errors and exits.** An unhandled exception inside a worker emits `error` on the `Worker` object; if you do not listen, your promise never settles. Always handle `error` and `exit`.
- **Using `exec` with user input.** `` exec(`convert ${filename} out.png`) `` lets a filename like `x; rm -rf ~` run arbitrary commands. Use `execFile`/`spawn` with an argument array.
- **Running cluster inside containers that are already replicated.** Kubernetes running 4 pods each with 8 cluster workers on a 2-CPU limit just causes contention. Match workers to the CPU actually allocated, or run one process per container.

> **Note:** Threads and processes are for CPU-bound work and for using more cores. They never make I/O faster, and they always cost memory and startup time, so measure first (see [[performance-node]]).

## Revision questions

<details>
<summary>What is the difference between I/O-bound and CPU-bound work, and which one needs worker threads?</summary>

I/O-bound work spends its time waiting for disk or network, which Node already handles without blocking the main thread. CPU-bound work keeps the processor busy calculating, which blocks the event loop. Only CPU-bound work benefits from worker threads.

</details>

<details>
<summary>How do worker threads and cluster workers differ in what they share?</summary>

Worker threads live in one process: separate JS heaps, but they can share memory through `SharedArrayBuffer` and transfer `ArrayBuffer`s. Cluster workers are separate processes with no shared memory at all; they communicate only by IPC messages, though they share a listening port.

</details>

<details>
<summary>What would happen if you store logged-in sessions in a `Map` in a clustered server with 4 workers?</summary>

Each worker has its own `Map`. A user who logs in on worker 1 will appear logged out when the next request lands on worker 2, so sessions randomly break. Shared state must live in an external store like Redis.

</details>

<details>
<summary>Why prefer `execFile` or `spawn` over `exec`?</summary>

`exec` runs the whole string through a shell, so special characters in user input (`;`, `&&`, backticks) can execute extra commands. `execFile` and `spawn` take arguments as an array and do not use a shell by default, so arguments are passed literally. `spawn` also streams output instead of buffering it, which suits large output.

</details>

<details>
<summary>Why is a 4-worker pool usually less than 4 times faster than sequential code?</summary>

Starting workers, cloning messages, and scheduling all cost time, other processes compete for the cores, and some work may not divide evenly. The speedup approaches the core count only when each task is large compared with the overhead.

</details>

<details>
<summary>Practical: change Example 1 so the worker reports progress every 5 numbers while computing `fib(1)` to `fib(35)`.</summary>

```js
// in the worker branch
for (let n = 1; n <= 35; n++) {
  const value = fib(n);
  if (n % 5 === 0) parentPort.postMessage({ type: 'progress', n, value });
}
parentPort.postMessage({ type: 'done' });
// in the main thread: worker.on('message', (m) => m.type === 'done' ? clearInterval(ticker) : console.log(m));
```

</details>

## Related

- [[event-loop]]
- [[async-patterns]]
- [[performance-node]]
- [[security-node]]
- [[streams]]
- [[devops/kubernetes-basics]]
