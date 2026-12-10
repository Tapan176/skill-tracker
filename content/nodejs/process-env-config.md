---
title: "The process object and configuration"
summary: "The global process object (argv, env, exit codes, cwd, signals, stdin and stdout) and how to configure an app through environment variables: --env-file, process.loadEnvFile, dotenv, and validating config at startup."
parent: node-basics
order: 40
level: beginner
tags: [nodejs, process, config]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/process.html
  - https://nodejs.org/api/cli.html#--env-fileconfig
  - https://nodejs.org/api/process.html#processloadenvfilepath
  - https://nodejs.org/api/util.html#utilparseenvcontent
  - https://12factor.net/config
---

## TL;DR

`process` is a global object that represents the running Node program: its command-line arguments (`process.argv`), environment variables (`process.env`), working directory (`process.cwd()`), exit status (`process.exitCode`), signals such as `SIGINT` and `SIGTERM`, and the standard streams (`process.stdin`, `process.stdout`, `process.stderr`). Store settings that change between machines (ports, URLs, secrets) in **environment variables**, load them from a file with `node --env-file=.env` (Node 20.6+), and **validate** them once at startup so a bad config fails fast with a clear message.

## Explained simply

### The problem, before any jargon

The same server code has to run in several places: on your laptop, on a colleague's machine, in a test pipeline and in production. In each place some settings differ: the port to listen on, the address of the database, whether to print debug logs, the secret keys. If those values are written into the code, you have to edit and redeploy the code for each place, and secrets end up in your Git history. The program also needs to talk to whoever started it: read what they typed, say "it worked" or "it failed" when it ends, and react when someone asks it to stop.

Node gives your code one object for all of this conversation with the outside world: the global **`process`** object. The standard way to pass settings in is through **environment variables**.

### The picture to keep in your head

Think of your program as a food truck that drives to different towns.

- The menu and recipes are the same everywhere: that is your **code**.
- The **settings card** in the window changes per town: permit number, supplier's phone, prices. That card is the set of **environment variables**, named text values the operating system hands to every program it starts. In Node you read them from **`process.env`**, for example `process.env.PORT`. A **`.env` file** is a stack of cards ready to load, with lines such as `PORT=3000`.
- What a customer says at the window ("one coffee, large") changes per order: those are the **command-line arguments**, the words typed after the script name, found in **`process.argv`**.
- The receipt stamp at the end is the **exit code**: a number the program hands back when it ends. `0` means success; anything else means failure. Scripts, CI systems and Docker read it.
- The owner knocking on the window is a **signal**: a short message from the operating system. **`SIGINT`** is what Ctrl+C sends; **`SIGTERM`** is the polite "please stop" from Docker, Kubernetes or `kill`. A well-run truck finishes the orders in line and switches off the stove before leaving: a **graceful shutdown**. Ignore the knock long enough and the truck is towed (**`SIGKILL`**, which cannot be caught).
- Checking the card before driving off is **startup validation**: if the permit number is missing, find out in the garage, not in the middle of the lunch rush.

### Step by step: starting a small server

Your project has a `.env` file:

```text
PORT=3000
DATABASE_URL=postgres://localhost:5432/shop
DEBUG=false
```

and you start the server like this in a Unix shell:

```bash
PORT=4000 node --env-file=.env server.mjs --verbose
```

1. **The shell sets one variable for this command only.** `PORT=4000` in front of the command puts `PORT` into the new process's environment.
2. **Node reads the flags meant for itself.** `--env-file=.env` comes *before* the script name, so it is a Node option (built in since Node 20.6). It is stored in `process.execArgv`, not in your arguments.
3. **Node loads the file, without overwriting.** `DATABASE_URL` and `DEBUG` come from the file. `PORT` already exists in the real environment, and real variables win by default, so it stays `'4000'`.
4. **Your code sees the arguments.** `process.argv` is `['/usr/bin/node', '/app/server.mjs', '--verbose']`: the Node path, the script path, then what you typed. `process.argv.slice(2)` gives `['--verbose']`.
5. **The config module converts and checks.** Every environment value is a **string**, so the code must convert:

   | Variable | Raw value in `process.env` | After conversion | Check |
   | --- | --- | --- | --- |
   | `PORT` | `'4000'` | `4000` | whole number from 1 to 65535: ok |
   | `DATABASE_URL` | `'postgres://localhost:5432/shop'` | parsed with `new URL(...)` | valid URL: ok |
   | `DEBUG` | `'false'` | `false` (compared with `'true'`) | ok |

   Note the trap in the last row: the string `'false'` is not empty, so `if (process.env.DEBUG)` would be *true*. Compare with the string `'true'` instead.
6. **Everything passes,** so the module freezes the config object (no code can change it later) and the server prints `up on 4000`.
7. **What if `DATABASE_URL` were missing?** The module collects the error, prints `Invalid configuration: - DATABASE_URL is required` to the error stream and exits with code `1` before opening any connection. You find the mistake in one second, not at the first database query.
8. **You press Ctrl+C.** The terminal sends `SIGINT`. If the code registered a handler with `process.on('SIGINT', ...)`, Node no longer exits on its own; the handler stops accepting requests, closes the server and database connections, then exits. A process killed by a signal without such cleanup reports `128 + the signal number`, so 130 for SIGINT and 143 for SIGTERM.

### The three output channels

Every process starts with three **standard streams**. **`process.stdin`** is input (the keyboard or a pipe). **`process.stdout`** is normal output, where `console.log` writes. **`process.stderr`** is for errors and diagnostics, where `console.error` writes. Keeping them separate lets users redirect them independently, for example sending results to one file and errors to another. `process.stdout.isTTY` tells you whether a human is watching a terminal or the output is going to a file or pipe.

### Two things that surprise beginners

- **The working directory is not the script's folder.** `process.cwd()` is the folder the program was *started from*. A relative path like `'./data.json'` resolves against it, so the same script can find its file when started from one folder and fail from another. For files next to the script, use `import.meta.dirname`.
- **`process.exit()` is abrupt.** It stops immediately and can cut off output still being written to a pipe. Setting `process.exitCode = 1` and letting the program finish is safer; keep `process.exit()` for fatal paths after logging.

### How you will use this

- Read every setting from `process.env` in one `config` module, convert types there, validate at startup, and import that module everywhere else.
- Keep secrets in `.env`, add `.env` to `.gitignore`, and commit a `.env.example` with fake values.
- Use `node --env-file=.env` (or `process.loadEnvFile()`) on modern Node; the `dotenv` package does the same on older versions.
- Return a non-zero exit code on failure so CI pipelines and shell `&&` chains stop.
- Handle `SIGTERM` in servers that run in containers: Docker waits 10 seconds by default before forcing the stop.

## Core idea

### What the process object is

When you run `node app.js`, the operating system starts one **process**: a running program with its own memory, its own environment, and a numeric **process ID** (`process.pid`). Node exposes this process to your code through the global `process` object. You do not need to import it (though `import process from 'node:process'` is allowed and makes the dependency explicit).

Useful read-only facts: `process.pid`, `process.platform` (`'linux'`, `'darwin'`, `'win32'`), `process.version` (for example `'v24.x.y'`), `process.versions`, `process.uptime()`, and `process.memoryUsage()`.

### Command-line arguments: process.argv

`process.argv` is an array of strings:

- `argv[0]` is the path of the Node executable,
- `argv[1]` is the path of the script being run,
- everything after that is what the user typed.

So `node greet.js Ada --loud` gives `['/usr/bin/node', '/app/greet.js', 'Ada', '--loud']`. Use `process.argv.slice(2)` to get only the user arguments. For anything beyond one or two simple values, use a parser (see [[cli-apps-node]]).

Flags meant for Node itself (like `--watch` or `--env-file`) come **before** the script name and are stored in `process.execArgv`, not in `argv`.

### Environment variables: process.env

An **environment variable** is a named string value that the operating system hands to every process. They are the standard way to configure software without changing code: the same build runs on your laptop and in production, with different values.

`process.env` is an object mapping names to values. Three rules to remember:

1. **Every value is a string** (or `undefined` if missing). `process.env.PORT` is `'3000'`, not `3000`. `process.env.DEBUG = false` stores the string `'false'`, which is truthy.
2. Names are case-sensitive on Linux and macOS, case-insensitive on Windows.
3. Setting `process.env.X = undefined` stores the string `'undefined'`. Use `delete process.env.X`.

Set a variable for a single command in a Unix shell: `PORT=4000 node server.js`. In PowerShell: `$env:PORT = 4000; node server.js`.

### Loading a .env file

Typing many variables on the command line is tedious, so tools read them from a text file, conventionally named **`.env`**, with lines like `PORT=3000` and `DATABASE_URL=postgres://...`. Options:

- **`node --env-file=.env app.js`**: built into Node since **20.6**. You can pass the flag several times; later files override earlier values. Existing real environment variables win over the file by default. Since **Node 22.9** there is `--env-file-if-exists` which does not error if the file is absent.
- **`process.loadEnvFile(path)`**: loads a file from inside your code (added in Node 21.7 and backported to 20.12). With no argument it reads `./.env`.
- **`util.parseEnv(text)`**: parses `.env` text into an object without touching `process.env` (same versions).
- **`dotenv`** package: the older, popular library (`import 'dotenv/config'`). It works on every Node version and has extra features such as variable expansion via add-ons. On modern Node you often no longer need it.

Never commit a real `.env` file (add it to `.gitignore`); commit a `.env.example` with fake values instead. See [[security-node]] for secret handling.

### Exit codes

When a process ends it returns an **exit code**, a small integer that tells the caller whether it succeeded. By convention:

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | General failure (also what Node uses for an uncaught exception) |
| `2` | Misuse of the command (invalid usage), common in CLI tools |
| `128 + n` | Killed by signal `n` (130 = SIGINT, 143 = SIGTERM) |

You can set the code in two ways. **`process.exitCode = 1`** records the code and lets the program finish naturally, which lets pending output flush. **`process.exit(1)`** terminates immediately, which can cut off pending writes to pipes. Prefer `exitCode`, and keep `process.exit()` for fatal paths after logging.

Shells expose the last exit code as `$?` (Unix) or `$LASTEXITCODE` (PowerShell), and `&&`/`||` chains depend on it. CI systems treat any non-zero code as failure.

### Working directory

`process.cwd()` returns the **current working directory**: the folder the process was started from, not the folder of the script. Relative paths like `'./data.json'` resolve against `cwd`, which is a classic source of "works on my machine" bugs. To refer to a file next to your script use `import.meta.dirname` (Node 20.11+ and 21.2+) or `new URL('./data.json', import.meta.url)`. See [[fs-and-path]]. `process.chdir(dir)` changes it, but avoid it in libraries.

### Signals and graceful shutdown

A **signal** is a message the operating system (or you, with the `kill` command) sends to a process. Two matter most:

- **`SIGINT`**: sent when you press Ctrl+C in a terminal.
- **`SIGTERM`**: the polite "please stop" sent by `kill <pid>`, Docker (`docker stop`), Kubernetes, and process managers.

`SIGKILL` (`kill -9`) cannot be caught: the OS ends the process instantly. If you do nothing, Node's default is to exit on SIGINT and SIGTERM. If you register a handler with `process.on('SIGTERM', ...)`, Node no longer exits by itself, so your handler **must** finish and exit.

A **graceful shutdown** means: stop accepting new work, let in-flight work finish, close connections (server, database), then exit. Docker waits 10 seconds by default after SIGTERM before sending SIGKILL, so shutdown should be quick. On Windows, signal support is limited (SIGINT works in a console, SIGTERM is not delivered by the OS).

```mermaid
sequenceDiagram
  participant Ops as Orchestrator
  participant App as Node process
  participant DB as Database
  Ops->>App: SIGTERM
  App->>App: stop accepting requests
  App->>App: wait for in-flight work
  App->>DB: close connection
  App-->>Ops: exit code 0
```

Two more lifecycle events exist: `'beforeExit'` (the event loop is empty, you may schedule more work) and `'exit'` (the process is about to end; only **synchronous** code can run in it).

### Standard streams

Every process starts with three **standard streams**, which are the same idea as `stdin`, `stdout`, and `stderr` in any language:

- **`process.stdin`**: input (the keyboard or a pipe). A readable stream.
- **`process.stdout`**: normal output, which `console.log` writes to. A writable stream.
- **`process.stderr`**: error output, which `console.error` writes to.

Keeping output and errors separate matters because users can redirect them independently: `node app.js > out.txt 2> err.txt`, or pipe the output into another program: `node list.js | grep admin`. Print data to stdout and diagnostics to stderr.

`process.stdout.isTTY` is `true` when the output is an interactive terminal and `undefined` when it is redirected to a file or pipe. Use it to decide whether to print colours or progress bars. Streams are covered in [[streams]].

### Configuration design

A well-behaved app follows the "config in the environment" idea from the Twelve-Factor methodology:

1. **Defaults** in code for non-sensitive values (`PORT` falls back to `3000`).
2. **Environment** (or `.env` for development) overrides them.
3. **Validation at startup**: check that required variables exist and have the right type and range, and exit with a clear message if not. Do this in one `config.js` module that the rest of the app imports, so `process.env` is read in exactly one place.

Libraries such as `zod`, `envalid`, or `joi` make validation concise, but plain JavaScript works too, as Example 3 shows.

```mermaid
flowchart LR
  A[".env file"] --> D["Loader"]
  B["Shell variables"] --> D
  C["Code defaults"] --> D
  D --> E["Validate and convert"]
  E -->|"ok"| F["Frozen config object"]
  E -->|"bad"| G["Print errors, exit 1"]
```

## Example

### Example 1: arguments, environment, exit codes, and streams

```js
// info.mjs
import process from 'node:process';

const args = process.argv.slice(2);              // drop the node path and the script path
const name = args[0] ?? 'stranger';
const loud = args.includes('--loud');

const port = Number(process.env.PORT ?? 3000);   // env values are strings: convert explicitly
const mode = process.env.NODE_ENV ?? 'development';

const text = `Hello, ${name}! (port ${port}, mode ${mode})`;
process.stdout.write((loud ? text.toUpperCase() : text) + '\n');   // data goes to stdout

if (Number.isNaN(port)) {
  process.stderr.write('PORT must be a number\n'); // diagnostics go to stderr
  process.exitCode = 2;                            // usage error; program ends normally
}
console.log('cwd:', process.cwd() === process.env.PWD ? 'same as shell' : 'different');
console.log('stdout is a terminal:', Boolean(process.stdout.isTTY));
```

Run these commands (Unix shell):

```bash
node info.mjs Ada --loud
PORT=8080 NODE_ENV=production node info.mjs Grace
PORT=abc node info.mjs; echo "exit code: $?"
node info.mjs Ada | cat                # stdout is piped, not a terminal
```

Expected output:

```text
HELLO, ADA! (PORT 3000, MODE DEVELOPMENT)
cwd: same as shell
stdout is a terminal: true
Hello, Grace! (port 8080, mode production)
cwd: same as shell
stdout is a terminal: true
Hello, stranger! (port NaN, mode development)
PORT must be a number
cwd: same as shell
stdout is a terminal: true
exit code: 2
Hello, Ada! (port 3000, mode development)
cwd: same as shell
stdout is a terminal: false
```

Note that `--loud` is uppercased inside the whole line, including the word `port`. The last run shows `isTTY` flipping to `false` when output is piped.

### Example 2: loading .env files with --env-file and process.loadEnvFile

Create two files:

```bash
# .env  (never commit real secrets)
PORT=4000
API_URL=https://api.example.com
GREETING="hello from .env"
# comments are allowed

# .env.local  (overrides, loaded second)
PORT=5000
```

Then the script:

```js
// show-env.mjs
console.log('PORT      =', process.env.PORT);
console.log('API_URL   =', process.env.API_URL);
console.log('GREETING  =', process.env.GREETING);

// Programmatic loading (Node 20.12+ / 21.7+): does not override existing variables
import { parseEnv } from 'node:util';
const parsed = parseEnv('A=1\nB="two words"');   // pure parsing, no side effects
console.log(parsed);
```

```bash
node --env-file=.env show-env.mjs
node --env-file=.env --env-file=.env.local show-env.mjs   # later file wins
PORT=9999 node --env-file=.env show-env.mjs               # real env var wins over the file
```

Expected output of the three runs (the `parseEnv` line is the same each time):

```text
PORT      = 4000
API_URL   = https://api.example.com
GREETING  = hello from .env
{ A: '1', B: 'two words' }
PORT      = 5000
API_URL   = https://api.example.com
GREETING  = hello from .env
{ A: '1', B: 'two words' }
PORT      = 9999
API_URL   = https://api.example.com
GREETING  = hello from .env
{ A: '1', B: 'two words' }
```

If the file is missing, `--env-file` makes Node exit with an error; use `--env-file-if-exists` (Node 22.9+) for optional files. To use this in `package.json` scripts: `"start": "node --env-file=.env src/server.js"`.

### Example 3: a validated config module with graceful shutdown

```js
// config.mjs
function required(name) {
  const value = process.env[name];
  if (value === undefined || value === '') throw new Error(`${name} is required`);
  return value;
}

function loadConfig() {
  const errors = [];
  const collect = (fn) => { try { return fn(); } catch (e) { errors.push(e.message); } };

  const config = {
    port: collect(() => {
      const n = Number(process.env.PORT ?? 3000);
      if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error('PORT must be 1-65535');
      return n;
    }),
    databaseUrl: collect(() => new URL(required('DATABASE_URL')).href),  // must be a valid URL
    debug: process.env.DEBUG === 'true',            // booleans: compare to the string
  };

  if (errors.length) {
    console.error('Invalid configuration:\n - ' + errors.join('\n - '));
    process.exit(1);                                // fail fast, before opening any resources
  }
  return Object.freeze(config);                     // nobody can change it later
}

export const config = loadConfig();
```

```js
// server.mjs
import http from 'node:http';
import { config } from './config.mjs';

const server = http.createServer((req, res) => res.end('ok\n'));
server.listen(config.port, () => console.log(`up on ${config.port}, pid ${process.pid}`));

function shutdown(signal) {
  console.log(`${signal} received, closing`);
  server.close(() => {                              // waits for open connections to end
    console.log('closed cleanly');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();  // safety net if connections hang
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
```

```bash
node server.mjs                                   # DATABASE_URL missing
echo "exit: $?"
DATABASE_URL=postgres://localhost/app PORT=8080 node server.mjs &
sleep 1; kill -TERM $!                            # simulate docker stop
wait $!; echo "exit: $?"
```

Expected output:

```text
Invalid configuration:
 - DATABASE_URL is required
exit: 1
up on 8080, pid 4242
SIGTERM received, closing
closed cleanly
exit: 0
```

The first run fails in milliseconds with a precise message. The second shows a clean shutdown: the handler stops the server, then exits with code 0, so the orchestrator sees success. The pid differs on your machine.

## Pitfalls

- **Treating env values as numbers or booleans.** `process.env.DEBUG = 'false'` is truthy, and `PORT` is a string. Convert and validate explicitly (`Number(...)`, `value === 'true'`).
- **Committing `.env`.** Secrets in git history are hard to remove. Add `.env*` to `.gitignore`, commit `.env.example` only, and rotate any secret that was committed.
- **Reading `process.env` all over the codebase.** It becomes impossible to know what the app needs. Read it in one config module, validate there, and import the frozen object elsewhere.
- **Using `process.exit()` mid-write.** It can truncate output to pipes and skip cleanup. Set `process.exitCode` and let the program end, or close resources first, then exit.
- **Registering a SIGTERM handler that never exits.** Once you handle the signal, Node will not terminate for you, so the container hangs until it is killed. Always finish with `process.exit()` (or close everything so the loop empties), plus a timeout safety net.
- **Assuming `cwd` is the script folder.** Relative paths break when launched from another directory (cron, systemd, an IDE). Build paths from `import.meta.dirname` or `import.meta.url`.
- **Printing logs to stdout from a tool whose output is piped.** Mixed output corrupts data for the next program. Data to stdout, messages to stderr.

> **Note:** `--env-file` loads the file into `process.env` of that one process and its children. It does **not** expand `$OTHER_VAR` references like some shells do, and the exact parsing rules for quotes and multi-line values follow Node's own parser, which differs in small details from `dotenv`. If you switch tools, re-test unusual values. Secrets in environment variables are also visible to anything that can inspect the process, so use a secrets manager for highly sensitive data.

## Revision questions

<details>
<summary>What does process.argv contain, and how do you get only the user's arguments?</summary>

An array of strings: the Node executable path, the script path, then the user's arguments. Use `process.argv.slice(2)`. Node's own flags (before the script name) are in `process.execArgv`, not `argv`.

</details>

<details>
<summary>Why is process.env.PORT = 3000 followed by a strict comparison a bug waiting to happen?</summary>

Environment variable values are always strings, and assigning a non-string converts it to one. `process.env.PORT` becomes `'3000'`, so `=== 3000` is false. Convert explicitly with `Number()` and validate the result.

</details>

<details>
<summary>How do you load a .env file without installing dotenv, and which versions support it?</summary>

Run `node --env-file=.env app.js` (Node 20.6 and later). Inside code, `process.loadEnvFile()` (Node 20.12 and 21.7+) loads a file, and `util.parseEnv()` parses text without modifying `process.env`. `--env-file-if-exists` (Node 22.9+) ignores a missing file. Real environment variables take precedence over file values.

</details>

<details>
<summary>What is the difference between process.exitCode = 1 and process.exit(1)?</summary>

Setting `exitCode` records the failure but lets the program finish its remaining work and exit naturally, so output flushes and cleanup runs. `process.exit(1)` ends the process immediately, which can drop pending asynchronous writes. Prefer `exitCode`, and use `exit` after logging in fatal situations.

</details>

<details>
<summary>What should a Node server do when it receives SIGTERM?</summary>

Perform a graceful shutdown: stop accepting new connections (`server.close`), let in-flight requests finish, close databases and other resources, then exit with code 0. Include a timeout so a stuck connection cannot block forever, because orchestrators like Docker send SIGKILL after a grace period (10 seconds by default).

</details>

<details>
<summary>Why validate configuration at startup instead of when a value is first used?</summary>

A missing or malformed value then fails immediately with a clear message, before the app serves traffic, rather than minutes or hours later in the middle of a request. It also centralises all assumptions about the environment in one place.

</details>

## Related

- [[node-basics]] for the runtime fundamentals this builds on
- [[cli-apps-node]] for parsing arguments and building command-line tools
- [[error-handling-node]] for uncaughtException and exit behaviour
- [[child-processes]] for starting other programs and passing them environment variables
- [[streams]] for working with stdin and stdout as streams
- [[security-node]] for handling secrets safely
- [[fs-and-path]] for building paths that do not depend on cwd
