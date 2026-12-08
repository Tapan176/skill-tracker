---
title: "The process object and configuration"
summary: "The global process object (argv, env, exit codes, cwd, signals, stdin and stdout) and how to configure an app through environment variables: --env-file, process.loadEnvFile, dotenv, and validating config at startup."
parent: node-basics
order: 40
level: beginner
tags: [nodejs, process, config]
updated: 2026-12-08
sources:
  - https://nodejs.org/api/process.html
  - https://nodejs.org/api/cli.html#--env-fileconfig
  - https://nodejs.org/api/process.html#processloadenvfilepath
  - https://nodejs.org/api/util.html#utilparseenvcontent
  - https://12factor.net/config
---

## TL;DR

`process` is a global object that represents the running Node program: its command-line arguments (`process.argv`), environment variables (`process.env`), working directory (`process.cwd()`), exit status (`process.exitCode`), signals such as `SIGINT` and `SIGTERM`, and the standard streams (`process.stdin`, `process.stdout`, `process.stderr`). Store settings that change between machines (ports, URLs, secrets) in **environment variables**, load them from a file with `node --env-file=.env` (Node 20.6+), and **validate** them once at startup so a bad config fails fast with a clear message.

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

## Explained simply

Think of your program as a **food truck** that drives to different towns. The menu and recipes are the same everywhere (the code), but the **settings card** stuck to the window differs: which town's permit number to show, which supplier's phone number to call, what price to charge. That card is the environment. You do not repaint the truck in each town; you swap the card. Environment variables are that card, and a `.env` file is a stack of cards ready to be loaded.

The **command-line arguments** are what the customer says when they walk up: "one coffee, large". They change per order, while the card changes per town.

The **exit code** is the receipt stamp: a green tick (`0`) says it went well, anything else says something went wrong, and the person who started the truck (a script, CI, Docker) reads that stamp.

**Signals** are the shop owner knocking on the window: "Please finish the current orders and close up" (SIGTERM). A graceful truck finishes serving the people in line, switches off the stove, and then leaves. A truck that ignores the knock may be towed away (SIGKILL) with half-cooked meals.

And **startup validation** is checking the settings card before driving: if the permit number is missing, you want to find out in the garage, not halfway through a busy lunch.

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
