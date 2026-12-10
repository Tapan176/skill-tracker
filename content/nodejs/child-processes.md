---
title: "Child processes"
summary: "Running other programs from Node with the child_process module: spawn, exec, execFile and fork with IPC, working with stdio streams, avoiding shell injection, and choosing between child processes and worker threads."
parent: worker-threads-cluster
order: 10
level: intermediate
tags: [nodejs, child-process, processes]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/child_process.html
  - https://nodejs.org/en/blog/vulnerability/april-2024-security-releases-2
  - https://nodejs.org/api/worker_threads.html
  - https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html
---

## TL;DR

The `node:child_process` module lets a Node program start **other programs** (`git`, `ffmpeg`, `python`, or another Node script) as separate operating-system processes. Use `spawn` for long-running or large-output commands (it streams), `execFile` for simple commands with small output (promise-friendly, no shell), `exec` only when you truly need shell features, and `fork` to run another Node script with a built-in message channel. Never build a command string out of user input: pass arguments as an **array** so no shell is involved.

## Explained simply

### The problem, before any jargon

Your Node program can do a lot in JavaScript, but some jobs are better done by programs that already exist: `git` to read a repository, `ffmpeg` to convert a video, a Python script someone else wrote. Other jobs are risky (code that might crash) or heavy (number crunching that would freeze your server, because Node runs your JavaScript on a single thread). In all these cases you want to say: "start that other program, give it some input, and tell me what it produced and whether it worked", without your own program stopping or crashing along with it. The `node:child_process` module does exactly that. The catch is security: done carelessly, a user can sneak their own commands into what you run.

### The picture to keep in your head

Picture your Node program as a restaurant with one chef, and a bakery next door.

- **The bakery is a child process.** A **process** is a running program with its own memory. A **child process** is one your program (the **parent**) starts. It gets its own ID number (**PID**). If the bakery burns down (the child crashes), your restaurant is fine.
- **Three windows between the buildings are the standard streams.** You pass ingredients in through **stdin** (standard input). Finished goods come back through **stdout** (standard output). Complaints come through **stderr** (standard error). These are the only ways they share anything, unless you set up a walkie-talkie (below).
- **The note on the box is the exit code.** When the child finishes, it reports an **exit code**: `0` means success, anything else means some kind of failure. If it was stopped from outside instead (for example on a timeout), you get a **signal** name such as `SIGTERM` instead of a code.
- **How you collect the order is the function you choose.** `spawn` is "stand at the window and take each slice as it is made" (output **streams** in chunks). `execFile` is "come back when the whole cake is boxed" (output is **buffered** and given to you at the end). `exec` is "write a note in plain English and give it to a clerk", and that clerk is the **shell**, the command interpreter (`/bin/sh`) that understands pipes, wildcards and `;`. `fork` is "hire a second chef from your own cooking school": another Node script, plus a walkie-talkie.
- **The walkie-talkie is IPC.** **IPC** (inter-process communication) is a channel `fork` opens so parent and child can send each other messages. Messages are copied, never shared.

Where the analogy breaks: starting a process is cheap compared with hiring a bakery, but not free (tens of milliseconds for a new Node).

### Step by step: three children, three outcomes

A small helper starts a program with `spawn`, collects its stdout and listens for two events: `'close'` (the child ended and its streams are flushed) and `'error'` (the child could not be started at all).

```js
console.log(await run('node', ['-p', '"hello from child".toUpperCase()']));
console.log(await run('node', ['-e', 'process.exit(3)']));
console.log(await run('no-such-program-xyz', []));
```

1. **First call.** `spawn('node', [...])` returns immediately with a child object. The child prints `HELLO FROM CHILD`, which arrives on stdout as one or more chunks. It exits normally, so `'close'` fires with code `0` and signal `null`.
2. **Second call.** This child runs fine but chooses to exit with code 3. That is still a normal `'close'`, with code `3`. A non-zero exit is **not** an `'error'` event; your code must check the code.
3. **Third call.** The program does not exist, so the operating system cannot start it. No `'close'`; instead `'error'` fires with `code: 'ENOENT'` (no such file).

Output:

```text
{ started: true, code: 0, signal: null, out: 'HELLO FROM CHILD\n' }
{ started: true, code: 3, signal: null, out: '' }
{ started: false, code: 'ENOENT' }
```

| Call | Started? | Event | Result |
| --- | --- | --- | --- |
| uppercase | yes | `'close'` | code 0, output captured |
| exit 3 | yes | `'close'` | code 3, failure you must notice |
| missing program | no | `'error'` | `ENOENT` |

If you forget to listen for `'error'`, that third case crashes your whole program.

### Why the shell is the dangerous part

Suppose a user uploads a file and you build a command string:

```js
exec(`convert ${userFile} out.png`);   // DANGEROUS
```

If the "file name" is `photo.jpg; rm -rf ~`, the shell sees `;` as "and then run another command", and runs both. This is **shell injection** (or command injection). The topic's own test shows it plainly: passing `a.txt; echo INJECTED` through `exec` prints `a.txt` and then `INJECTED`, a second command that really ran.

The fix is not clever escaping; it is to leave the shell out:

```js
execFile('convert', [userFile, 'out.png']);
```

With an **argument array**, each string goes straight to the program as data. `;` and `$(...)` are just characters. The same hostile string passed to `execFile` is printed back unchanged. Setting `shell: true` puts the clerk back, and the risk with it.

### Picking the right function

- **`spawn`**: long-running jobs or big output, because data streams as it arrives. You can pipe one child into another, like `cmd1 | cmd2`.
- **`execFile`**: short commands with small output, such as `node --version`. Simple, and works nicely with promises. Output over about 1 MB (`maxBuffer`) kills the child.
- **`exec`**: only for fixed shell one-liners written by you, never with outside text.
- **`fork`**: another Node script you want to talk to. The parent calls `child.send(msg)`; the child answers with `process.send(msg)`. An open channel keeps both alive, so disconnect when done.
- **A worker thread** (a different tool) is a second chef in the same kitchen: cheaper to start and able to share memory, but only runs JavaScript, and a serious crash can take down the whole process. Use it for CPU-heavy JavaScript; use a child process for other programs or stronger isolation.

### How you will use this

- Calling `git`, `ffmpeg` or a Python script from Node: `execFile` or `spawn` with an argument array.
- Showing a build tool's output live in the terminal: `spawn` with `stdio: 'inherit'`.
- Seeing `ENOENT` from a child: the program was not found, often because `env` replaced `PATH` instead of extending `process.env`.
- Reviewing code with `exec` and a template string containing user data: flag it as an injection hole.
- Output cut off or "maxBuffer exceeded": switch from `exec`/`execFile` to `spawn`.
- A server that freezes while running a command: look for `execSync` or another `*Sync` call blocking the event loop.

## Core idea

### Why child processes exist

A Node process runs your JavaScript on one thread (see [[event-loop]]). Sometimes you need something else:

- **Run an existing program**: convert a video with `ffmpeg`, call `git`, run a Python script, zip files.
- **Isolate risky or crashy work**: if a child crashes, the parent survives.
- **Use more CPU cores** for CPU-heavy JavaScript by running several Node processes.

A **child process** is a separate process started by your program (the **parent**). It has its own memory, its own **process ID** (PID), and its own three **standard streams**: `stdin` (input), `stdout` (output), and `stderr` (errors). Parent and child share nothing automatically; they communicate through those streams or an **IPC** channel (see below). For the process model in general, see [[process-env-config]].

### The four main functions

| Function | Starts | Output handling | Uses a shell? | Best for |
| --- | --- | --- | --- | --- |
| `spawn(cmd, args)` | Any program | **Streams** (`child.stdout`) | No (default) | Long-running jobs, big output, piping |
| `execFile(file, args)` | Any program | Buffered, delivered at the end | No | Short commands with small output |
| `exec(commandString)` | A command line | Buffered, delivered at the end | **Yes** | Quick shell one-liners with trusted text |
| `fork(modulePath, args)` | A Node script | Streams plus IPC messages | No | Running another Node file, parent-child messaging |

All four have synchronous variants (`spawnSync`, `execFileSync`, `execSync`) that block the event loop until the child ends. They are fine in build scripts and CLIs, but not inside a server.

### spawn: the foundation

`spawn(command, argsArray, options)` starts the program and returns a **ChildProcess** object immediately, without waiting. Data arrives through events and streams:

- `child.stdout` and `child.stderr`: readable streams (see [[streams]]).
- `child.stdin`: a writable stream to send input.
- `'close'` event: emitted when the process has ended **and** its stdio streams are closed. It gives `(code, signal)`.
- `'exit'` event: the process ended, but stdio may still hold unread data. Prefer `'close'` when you collect output.
- `'error'` event: the process **could not be started** (for example the program does not exist, error code `ENOENT`), or could not be killed. A non-zero exit code is **not** an `'error'`.

`ChildProcess` is an `EventEmitter` ([[event-emitter]]), so an unhandled `'error'` event will crash your program. Always attach an error listener.

Exit status: `code` is the exit code (`0` means success) or `null` if the child was ended by a **signal**, in which case `signal` is a name such as `'SIGTERM'`.

### exec and execFile: buffered results

`exec` and `execFile` run the command and hand you the **complete** output in one callback (or one promise, using `util.promisify` or `node:util`). Both default to a `maxBuffer` of about 1 MB; if the output grows beyond it, the child is killed and you get an error. For big output use `spawn` instead.

The crucial difference: `exec` passes one string to a **shell** (`/bin/sh` on Unix, `cmd.exe` on Windows), so shell features like pipes (`|`), redirects (`>`), wildcards (`*`), and `&&` work. `execFile` runs the program directly with an array of arguments, no shell.

### fork and IPC

`fork(scriptPath)` is `spawn` specialised for Node scripts. It starts a new Node process running that file and opens an **IPC channel** (**inter-process communication**) between parent and child:

- Parent: `child.send(message)` and `child.on('message', handler)`.
- Child: `process.send(message)` and `process.on('message', handler)`.

Messages are copied, not shared. By default they are serialised with JSON (so functions, `undefined`, and class instances are lost). Passing `serialization: 'advanced'` uses the structured-clone style serialisation, which supports more types such as `Map`, `Set`, `BigInt`, and `Date`. Children can see whether they were forked with `process.send` being defined, and `process.disconnect()` closes the channel. Note that an open IPC channel keeps the child (and parent) alive, so disconnect or kill when done.

### stdio options

The `stdio` option decides how each of the child's three streams connects to the parent:

- `'pipe'` (default): create a stream you can read and write from the parent.
- `'inherit'`: the child uses the parent's own terminal. Output appears live, and the parent gets no copy. Ideal for build tools where you just want the user to see everything.
- `'ignore'`: discard it (connect to `/dev/null`).

You can set one value for all, or an array `[stdin, stdout, stderr]`, for example `['ignore', 'pipe', 'inherit']`.

Because the streams are real Node streams you can pipe: `child1.stdout.pipe(child2.stdin)` is the equivalent of `cmd1 | cmd2` in a shell, with proper backpressure.

### Useful options

- `cwd`: the working directory of the child.
- `env`: environment variables for the child. By default it inherits `process.env`. Pass `{ ...process.env, EXTRA: '1' }` to add values; passing only `{ EXTRA: '1' }` removes everything else, including `PATH`.
- `timeout`: kill the child after N milliseconds (supported by `exec`, `execFile`, `spawn` in current versions).
- `signal`: an `AbortSignal` ([[async-patterns]]) to cancel the child.
- `killSignal`: the signal sent on timeout or abort (default `SIGTERM`).
- `detached`: let the child outlive the parent (combine with `unref()`).
- `shell`: `true` to run through a shell. Avoid it with untrusted data.

### Shell injection

**Shell injection** (also called **command injection**) happens when untrusted text becomes part of a command line that a shell interprets. Suppose a user supplies a file name:

```js
exec(`convert ${userFile} out.png`);   // DANGEROUS
```

If `userFile` is `photo.jpg; rm -rf ~`, the shell sees two commands and runs both. Escaping by hand is error-prone. The fix is structural: do not involve a shell.

```js
execFile('convert', [userFile, 'out.png']);   // arguments are passed as data, never parsed
```

With an argument array, the operating system passes each string directly to the program, so `;` or `$(...)` inside it are just characters. Two further cautions: an argument starting with `-` may be read as an option by the program (use `--` to end options where supported, or validate input), and `shell: true` with an array of arguments reintroduces the risk because Node joins them into one string. See [[security-node]] for the wider picture.

Also note: since the April 2024 security releases (CVE-2024-27980, for example Node 20.12.2), spawning `.bat` or `.cmd` files on Windows without `shell: true` throws `EINVAL`. If you must run such a file, enable the shell **and** be strict about validating arguments.

```mermaid
flowchart TD
  A["User input"] --> B{"Built into one string?"}
  B -->|"yes"| C["Shell parses it"]
  C --> D["Injected command runs"]
  B -->|"no, args array"| E["OS passes args as data"]
  E --> F["Program runs safely"]
```

### Child processes versus worker threads

Node also offers **worker threads** (see [[worker-threads-cluster]]): extra JavaScript threads **inside the same process**. Choosing between them:

| | Child process | Worker thread |
| --- | --- | --- |
| Isolation | Separate memory and PID; a crash does not affect the parent | Same process; a hard crash (out-of-memory) can take everything down |
| Startup cost | Higher (new process, new V8; tens of milliseconds) | Lower (new isolate in the same process) |
| Sharing data | Copy via IPC or pipes | Copy via messages, or share memory with `SharedArrayBuffer` |
| Can run non-Node programs | **Yes** | No, JavaScript only |
| Best for | Running external tools, sandboxing, separate services | CPU-heavy JavaScript (hashing, parsing, image maths) |

Rule of thumb: need a **different program** or **strong isolation**, choose a child process. Need to run **your own CPU-heavy JavaScript** in parallel with minimal overhead, choose a worker thread. For scaling an HTTP server across cores, the `cluster` module (which uses `fork` underneath) or a container-per-core model are common choices.

```mermaid
flowchart LR
  P["Parent Node process"] -->|"spawn"| C1["git (any program)"]
  P -->|"fork + IPC"| C2["worker.js (Node)"]
  C2 -->|"process.send"| P
  P -->|"Worker"| T["Thread in same process"]
```

## Example

### Example 1: spawn with streams, exit codes, and a missing program

```js
// spawn-demo.mjs
import { spawn } from 'node:child_process';

function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args);               // no shell: args are passed as an array
    let out = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { out += chunk; });   // data arrives in chunks
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));

    child.on('error', (err) => resolve({ started: false, code: err.code }));  // e.g. ENOENT
    child.on('close', (code, signal) => resolve({ started: true, code, signal, out }));
  });
}

console.log(await run('node', ['-p', '"hello from child".toUpperCase()']));
console.log(await run('node', ['-e', 'process.exit(3)']));       // non-zero exit is not 'error'
console.log(await run('no-such-program-xyz', []));               // cannot start: 'error'
```

Run with `node spawn-demo.mjs`. Expected output:

```text
{ started: true, code: 0, signal: null, out: 'HELLO FROM CHILD\n' }
{ started: true, code: 3, signal: null, out: '' }
{ started: false, code: 'ENOENT' }
```

`node -p` prints the value of an expression. The second child ran fine but chose exit code 3, which arrives in `'close'`. The third could not even start, so the `'error'` event fired instead.

### Example 2: execFile with promises, timeouts, and safe versus unsafe input

```js
// exec-demo.mjs
import { execFile, exec } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);            // returns { stdout, stderr }
const execP = promisify(exec);

// 1) Simple command, small output, parsed result
const { stdout } = await execFileP('node', ['--version']);
console.log('node version:', stdout.trim());

// 2) Hostile "file name" passed as data: harmless
const evil = 'a.txt; echo INJECTED';
const safe = await execFileP('node', ['-p', 'process.argv[1]', evil]);
console.log('execFile  ->', JSON.stringify(safe.stdout.trim()));

// 3) The same text through a shell: the second command really runs
const unsafe = await execP(`echo ${evil}`);        // do NOT do this with user input
console.log('exec      ->', JSON.stringify(unsafe.stdout.trim()));

// 4) Timeout: a long child is killed, the promise rejects
try {
  await execFileP('node', ['-e', 'setTimeout(()=>{}, 10000)'], { timeout: 300 });
} catch (err) {
  console.log('timed out:', err.killed, err.signal);
}
```

Expected output (the version differs on your machine):

```text
node version: v24.11.1
execFile  -> "a.txt; echo INJECTED"
exec      -> "a.txt\nINJECTED"
timed out: true SIGTERM
```

With `execFile`, the whole hostile string stayed one harmless argument and was printed verbatim. With `exec`, the shell split it at `;` and executed `echo INJECTED` as a separate command. (On Windows `cmd.exe` uses `&` rather than `;`, but the principle is identical.)

### Example 3: fork with IPC messages

```js
// worker.mjs  (the child)
process.on('message', (msg) => {
  if (msg.type === 'sum') {
    let total = 0;
    for (let i = 1; i <= msg.n; i++) total += i;     // CPU work happens in the child
    process.send({ type: 'result', n: msg.n, total, pid: process.pid });
  }
  if (msg.type === 'bye') process.disconnect();      // close channel so the child can exit
});
process.send({ type: 'ready' });
```

```js
// parent.mjs
import { fork } from 'node:child_process';
import { once } from 'node:events';

const child = fork(new URL('./worker.mjs', import.meta.url));   // opens an IPC channel
child.on('error', (err) => console.error('child error', err));

const [hello] = await once(child, 'message');
console.log('child says:', hello.type);

child.send({ type: 'sum', n: 1_000_000 });             // message is copied to the child
const [reply] = await once(child, 'message');
console.log(`sum(1..${reply.n}) = ${reply.total}`);
console.log('different process:', reply.pid !== process.pid);

child.send({ type: 'bye' });
const [code] = await once(child, 'close');             // wait until fully finished
console.log('child exit code:', code);
```

Run with `node parent.mjs`. Expected output:

```text
child says: ready
sum(1..1000000) = 500000500000
different process: true
child exit code: 0
```

If the parent forgot to send `'bye'`, the open IPC channel would keep both processes alive indefinitely. Because `events.once` rejects on `'error'`, a failing child shows up as a rejected promise here (see [[event-emitter]]).

## Pitfalls

- **Building commands with template strings and `exec`.** This is the classic injection hole. Use `execFile` or `spawn` with an arguments array and validate or allow-list user-controlled values.
- **Using `exec` for large output.** Output beyond `maxBuffer` (about 1 MB by default) kills the child with an error. Use `spawn` and stream, or raise `maxBuffer` only for known sizes.
- **Not handling the `'error'` event.** A missing executable (`ENOENT`) emits `'error'` on the ChildProcess, which crashes the parent if nobody listens. Always attach `child.on('error', ...)`.
- **Confusing `'exit'` and `'close'`.** `'exit'` can fire before the last stdout chunk is read. When collecting output, wait for `'close'`.
- **Zombie and orphan children.** If the parent dies, children may keep running (and the parent should kill its children on shutdown). Forward SIGINT/SIGTERM to children, use the `signal` or `timeout` options, and call `child.kill()` in your shutdown handler (see [[process-env-config]]).
- **Replacing `env` instead of extending it.** `env: { MY_VAR: '1' }` drops `PATH` and everything else, so even `node` may not be found. Spread `process.env` first.
- **Using `*Sync` variants in servers.** `execSync` blocks the event loop for the whole duration, freezing every request. Use the async forms in anything long-lived.

> **Note:** On Windows, `spawn('npm', ['install'])` fails because `npm` is actually `npm.cmd`, and since the 2024 security fix running `.cmd` or `.bat` files requires `shell: true`. A safer cross-platform pattern is to call Node directly, for example `spawn(process.execPath, [scriptPath, ...args])`, which also guarantees the child uses the same Node version as the parent.

## Revision questions

<details>
<summary>What is the difference between spawn, exec, and execFile?</summary>

`spawn` starts a program and exposes its output as streams, so it suits long-running jobs and large output; it does not use a shell by default. `execFile` runs a program with an argument array and delivers buffered output at the end, without a shell. `exec` runs a command **string** through a shell and buffers the output, which allows pipes and wildcards but is vulnerable to injection if the string contains untrusted input.

</details>

<details>
<summary>How does shell injection happen with child_process, and how do you prevent it?</summary>

It happens when untrusted text is concatenated into a command string passed to `exec` (or to any call with `shell: true`), so the shell interprets characters such as `;`, `&&`, `|`, or `$(...)` as extra commands. Prevent it by using `execFile` or `spawn` with an arguments array and no shell, validating or allow-listing input values, and ending option parsing with `--` where the program supports it.

</details>

<details>
<summary>What is the difference between the 'exit' and 'close' events of a ChildProcess?</summary>

`'exit'` fires when the process has ended, but its stdout and stderr streams may still contain unread data. `'close'` fires after the process has ended **and** all its stdio streams have closed, so all output has been delivered. Use `'close'` when you need the complete output.

</details>

<details>
<summary>How do the parent and a forked child communicate, and what are the limits?</summary>

Through an IPC channel created by `fork`: the parent calls `child.send(msg)` and listens for `'message'`, and the child uses `process.send(msg)` and `process.on('message')`. Messages are copied and serialised, as JSON by default or via `serialization: 'advanced'` for richer types, so functions and live object references cannot be shared. The channel keeps the processes alive until it is disconnected.

</details>

<details>
<summary>When would you choose a child process over a worker thread?</summary>

Choose a child process when you must run a non-Node program, want strong isolation (a crash or memory blow-up must not affect the parent), or want a separate security boundary. Choose a worker thread for CPU-heavy JavaScript where lower startup cost and optional shared memory matter. Worker threads share the process, so they cannot run other executables.

</details>

<details>
<summary>Why does a non-zero exit code not trigger the 'error' event?</summary>

The `'error'` event is for failures to start, kill, or message the process (for example `ENOENT`). A program that starts successfully and then reports failure by exiting non-zero has still run normally from Node's point of view. You detect that through the `code` argument of `'exit'` or `'close'` (or the rejected promise from `execFile`, which includes the code).

</details>

## Related

- [[worker-threads-cluster]] for threads and the cluster module, the alternatives to child processes
- [[event-emitter]] for the events every ChildProcess emits
- [[streams]] for piping child stdout and stdin
- [[process-env-config]] for env, exit codes, and signals
- [[security-node]] for injection and other server-side risks
- [[error-handling-node]] for handling failures from external programs
- [[cli-apps-node]] for command-line tools that orchestrate other programs
