---
title: "Error handling in Node.js"
summary: "Error types and system error codes, sync versus async failures, promise rejections, unhandledRejection and uncaughtException, operational versus programmer errors, error.cause, and centralised error handling in Express."
parent: null
order: 25
level: intermediate
tags: [nodejs, errors, express]
updated: 2026-12-08
sources:
  - https://nodejs.org/api/errors.html
  - https://nodejs.org/api/process.html#event-uncaughtexception
  - https://nodejs.org/api/process.html#event-unhandledrejection
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause
  - https://expressjs.com/en/guide/error-handling.html
---

## TL;DR

Errors in Node come in two kinds: **operational errors** (the world misbehaved: file missing, network down, bad user input), which you handle and recover from, and **programmer errors** (bugs: calling a function with the wrong type, reading a property of `undefined`), which you fix and, at runtime, should crash on. Use `try/catch` with `await`, always return or await your promises so rejections are not lost, wrap low-level errors with `new Error(msg, { cause })`, and in Express send every failure to one central error middleware. Treat `uncaughtException` as "log and exit", never "carry on".

## Core idea

### What an error is

An **error** in JavaScript is an object, normally an instance of `Error` or a subclass. It has a `message`, a `name`, and a `stack` (a text trace of the function calls that led to the creation of the error). You **throw** an error to abort the current operation, and you **catch** it somewhere up the call stack.

The built-in subclasses you will meet:

| Class | Typical cause |
| --- | --- |
| `Error` | Generic base class |
| `TypeError` | A value is not the expected type (`undefined.foo`, calling a non-function) |
| `RangeError` | A value is outside the allowed range (`new Array(-1)`) |
| `SyntaxError` | Invalid code or invalid `JSON.parse` input |
| `ReferenceError` | Using a variable that does not exist |
| `AggregateError` | Several errors bundled together (for example `Promise.any` when all fail) |

Technically you can `throw "text"` or `throw 42`, but never do: such values have no stack trace and break code that expects `err.message`. Always throw an `Error`.

### System errors and error codes

When the operating system refuses something, Node creates an `Error` with extra properties. These are **system errors**:

- `code`: a short string such as `'ENOENT'` (no such file), `'EACCES'` (permission denied), `'EEXIST'`, `'ECONNREFUSED'`, `'ECONNRESET'`, `'ETIMEDOUT'`, `'EADDRINUSE'`.
- `errno`, `syscall`, and `path` (or `address`/`port` for network errors) describe the failed system call.

Node's own API errors (not OS ones) also carry a `code`, like `'ERR_INVALID_ARG_TYPE'` or `'ERR_MODULE_NOT_FOUND'`. **Check `err.code`, never the message text**, because messages can change between versions while codes are stable.

### Creating your own error classes

Subclass `Error` to give failures a name and extra data, so callers can tell them apart with `instanceof` or a property:

```js
class NotFoundError extends Error {
  constructor(what, options) {
    super(`${what} not found`, options);   // options may carry { cause }
    this.name = 'NotFoundError';
    this.status = 404;                     // useful later in Express
  }
}
```

### error.cause: keep the original failure

When you catch a low-level error and want to throw a higher-level one, do not discard the original. Pass it as the **cause** (supported in Node since 16.9):

```js
try {
  await fs.readFile(path);
} catch (err) {
  throw new Error(`Cannot load config ${path}`, { cause: err });
}
```

The new error says what your program was trying to do; `error.cause` keeps the underlying `ENOENT` with its own stack. Node's `console.log` and uncaught-error output print the whole **cause chain**, which makes debugging far easier.

### Synchronous versus asynchronous errors

How an error reaches you depends on the style of the API (see [[async-patterns]]):

| Style | How failure is reported | How you handle it |
| --- | --- | --- |
| Synchronous function | Throws | `try/catch` |
| Callback API | First argument `err` | `if (err) ...` |
| Promise / `async` function | Returned promise **rejects** | `.catch()` or `try/catch` around `await` |
| EventEmitter / stream | Emits `'error'` event | `emitter.on('error', ...)` |

The key trap: a `try/catch` only catches errors thrown **while its block is running on the current call stack**. A throw inside a callback or timer runs later, on a different stack, and the `try/catch` is gone.

```js
try {
  setTimeout(() => { throw new Error('late'); }, 0);  // NOT caught by this try
} catch (e) { /* never runs */ }
```

With `await`, the rejection is turned back into a throw at the `await` line, so `try/catch` works again:

```js
try {
  await somePromise();        // a rejection throws here
} catch (e) { /* runs */ }
```

For `EventEmitter` errors see [[event-emitter]]; for stream errors see [[streams]].

### Promise rejections that nobody handles

A promise that **rejects** with no handler attached is an **unhandled rejection**. Typical causes: forgetting `await`, calling an `async` function without `.catch()`, or an `async` function used as a callback that does not expect promises (such as an event listener).

Node emits `process.on('unhandledRejection', (reason, promise) => ...)`. Since **Node 15** the default behaviour (`--unhandled-rejections=throw`) is: first try that event; if no handler exists, raise the rejection as an uncaught exception, which crashes the process with exit code 1. Do not fight this default: it turns silent data loss into a loud failure.

### uncaughtException

If a throw is never caught anywhere, Node emits `process.on('uncaughtException', (err, origin) => ...)`. Without a handler the process prints the stack and exits with code 1. The Node docs are explicit that this event is a **last-resort** hook and that resuming normal operation afterwards is unsafe: the program may be in an inconsistent state (half-updated data, leaked resources). The correct use is:

1. Log the error synchronously (or flush logs).
2. Release what you can (for example stop accepting connections).
3. Exit with a non-zero code and let a supervisor (systemd, Docker, Kubernetes, PM2) restart the process.

### Operational versus programmer errors

This distinction, popularised by the Node.js community's error-handling guidance, tells you what to do with an error.

| | Operational error | Programmer error |
| --- | --- | --- |
| Meaning | A correct program hit a runtime problem | The code is wrong |
| Examples | `ECONNREFUSED`, file not found, invalid user input, request timeout | `TypeError` from `undefined`, wrong argument type, forgetting `await` |
| Response | Handle: retry, fall back, return 4xx/5xx, log | Fix the code; at runtime crash and restart |
| Expected? | Yes, will happen in production | No |

You cannot always classify automatically, but a common approach is a marker property (for example `err.isOperational = true`, or checking your own `AppError` class) on errors you create deliberately. Anything else is treated as a bug.

```mermaid
flowchart TD
  A["Error occurs"] --> B{"Operational?"}
  B -->|"yes"| C["Handle and respond"]
  B -->|"no, a bug"| D["Log with stack"]
  D --> E["Close server, exit 1"]
  E --> F["Supervisor restarts"]
  C --> G["Optionally retry or fall back"]
```

### Centralised error handling in Express

Handling errors in every route leads to repeated code and inconsistent responses. **Centralised error handling** means routes simply pass errors along, and **one error-handling middleware** decides the response. In Express an error-handling middleware is recognised by having exactly **four parameters**: `(err, req, res, next)`. It must be registered **after** all routes.

Important version detail: **Express 5** (stable since late 2024) forwards a rejected promise or thrown error from an `async` route handler to `next(err)` automatically. In **Express 4** you must call `next(err)` yourself in `catch`, or use a small wrapper, otherwise the request hangs and the rejection goes unhandled. See [[express-fastify]] for routing basics.

If headers were already sent (a response is partially streamed), you must not send a new response; call `next(err)` so Express closes the connection.

## Explained simply

Picture a restaurant kitchen. Things go wrong in two different ways.

Sometimes the **world** misbehaves: the supplier did not deliver tomatoes, a customer changes their order, the power flickers. A good kitchen has a plan for each (substitute an ingredient, re-cook, wait). These are operational errors. You do not fire the chef; you follow the plan.

Other times the **recipe itself is wrong**: it says "add 2 kg of salt". Following a broken recipe more carefully does not help. You stop, throw out the dish, and fix the recipe. These are programmer errors. Continuing to cook as if nothing happened (swallowing the exception) just produces more bad dishes.

`uncaughtException` is the fire alarm. It means something nobody planned for happened. The right response is not to keep cooking, it is to write down what happened, shut the kitchen safely, and let the manager (the process supervisor) reopen it. The **cause chain** is the incident report: "the dish failed because the sauce failed because the supplier did not deliver". Each layer adds context without erasing the earlier layer.

And **central error handling** is a single head waiter at the pass: every station that has a problem calls the same person, who decides how to tell the customer. Customers always get a consistent, polite message, and the kitchen's internal details stay inside.

```mermaid
flowchart LR
  R1["Route A"] -->|"next err"| M["Error middleware"]
  R2["Route B"] -->|"throw"| M
  R3["Route C async"] -->|"reject"| M
  M --> L["Log error"]
  M --> S["Send JSON response"]
```

## Example

### Example 1: system errors, custom classes, and error.cause

```js
// config.mjs
import { readFile } from 'node:fs/promises';

class ConfigError extends Error {
  constructor(message, options) {
    super(message, options);                  // passes { cause } to the base class
    this.name = 'ConfigError';
  }
}

async function loadConfig(path) {
  try {
    const text = await readFile(path, 'utf8');
    return JSON.parse(text);                  // may throw SyntaxError
  } catch (err) {
    if (err.code === 'ENOENT') {              // system error: check code, not message
      throw new ConfigError(`Config file missing: ${path}`, { cause: err });
    }
    throw new ConfigError(`Config file invalid: ${path}`, { cause: err });
  }
}

try {
  await loadConfig('./does-not-exist.json');
} catch (err) {
  console.log(err.name, '->', err.message);
  console.log('cause code:', err.cause.code);
  console.log('cause syscall:', err.cause.syscall);
  console.log('is operational ConfigError:', err instanceof ConfigError);
}
```

Run with `node config.mjs`. Expected output:

```text
ConfigError -> Config file missing: ./does-not-exist.json
cause code: ENOENT
cause syscall: open
is operational ConfigError: true
```

The caller sees a meaningful high-level error, while the original `ENOENT` details remain available on `err.cause`.

### Example 2: lost errors, unhandled rejections, and a safe shutdown

```js
// crash.mjs
import { setTimeout as sleep } from 'node:timers/promises';

// Last-resort hooks: log, then exit. Never keep running after these.
process.on('unhandledRejection', (reason) => {
  console.error('unhandledRejection:', reason.message);
  process.exitCode = 1;                       // record failure, let cleanup finish
  setTimeout(() => process.exit(1), 100).unref();
});
process.on('uncaughtException', (err, origin) => {
  console.error(`uncaughtException (${origin}):`, err.message);
  process.exit(1);                            // exit immediately, supervisor restarts us
});

async function mayFail() {
  await sleep(10);
  throw new Error('db connection lost');
}

// 1) handled properly
try {
  await mayFail();
} catch (err) {
  console.log('handled:', err.message);
}

// 2) BUG: no await, no catch -> unhandled rejection
mayFail();

await sleep(500);
console.log('this line is never reached');
```

Expected output:

```text
handled: db connection lost
unhandledRejection: db connection lost
```

The first call is awaited inside `try/catch`, so the error is handled. The second call creates a rejected promise that nothing observes. Node reports it through the `unhandledRejection` handler, and the process exits with code 1 (check with `echo $?`). Removing the handlers would give the same exit code with Node's default stack trace output.

### Example 3: central error middleware in Express

Install with `npm install express` (Express 5 or newer for automatic async handling).

```js
// server.mjs
import express from 'express';

class AppError extends Error {
  constructor(status, code, message, options) {
    super(message, options);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.isOperational = true;                // marks errors we created on purpose
  }
}

const users = new Map([[1, { id: 1, name: 'Ada' }]]);
const app = express();

app.get('/users/:id', async (req, res) => {
  const user = users.get(Number(req.params.id));
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User does not exist');
  res.json(user);
});

app.get('/bug', async () => {
  const nothing = undefined;
  return nothing.name;                        // programmer error: TypeError
});

// 404 for unknown routes goes through the same pipeline
app.use((req, res, next) => next(new AppError(404, 'NOT_FOUND', 'No such route')));

// Error middleware: four parameters, registered LAST
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);      // too late to send JSON; let Express close it
  if (err.isOperational) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  console.error('BUG:', err);                 // full stack for programmer errors
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
});

app.listen(3000, () => console.log('listening on 3000'));
```

Test it from another terminal:

```bash
curl -s localhost:3000/users/1      # success
curl -s localhost:3000/users/99     # operational error
curl -s localhost:3000/bug          # programmer error, details hidden from client
curl -s localhost:3000/nope         # unknown route
```

Expected output:

```text
{"id":1,"name":"Ada"}
{"error":{"code":"USER_NOT_FOUND","message":"User does not exist"}}
{"error":{"code":"INTERNAL","message":"Something went wrong"}}
{"error":{"code":"NOT_FOUND","message":"No such route"}}
```

The server log also shows `BUG: TypeError: Cannot read properties of undefined (reading 'name')` for the third request. The client never sees the internal message, which avoids leaking implementation details (see [[security-node]]).

## Pitfalls

- **Swallowing errors with an empty `catch`.** `catch (e) {}` hides bugs and makes failures impossible to debug. Handle, rethrow, or at least log; if you really expect and ignore a specific error (such as `EEXIST`), check `err.code` and rethrow everything else.
- **Throwing strings or plain objects.** They have no stack and break `instanceof` checks. Always `throw new Error(...)` or a subclass.
- **Forgetting `await` or `.catch()`.** An un-awaited promise's rejection escapes your `try/catch`. Turn on the ESLint rules `no-floating-promises` (typescript-eslint) or `require-await`/`no-misused-promises`, and treat every promise as owned by someone.
- **Using `uncaughtException` to keep the server running.** The docs warn that state may be corrupt. Log, close, `process.exit(1)`, and let a supervisor restart. Make sure restarts are automatic, or a crash means downtime.
- **Matching on error messages.** `err.message.includes('no such file')` breaks across versions and locales. Use `err.code`, `err.name`, or `instanceof`.
- **Leaking internals in HTTP responses.** Sending `err.stack` or raw database messages to clients helps attackers. Return a stable code and a safe message; log the detail server-side.
- **Wrapping errors without `cause`.** `throw new Error('failed: ' + err.message)` loses the stack and the `code`. Use `{ cause: err }`.
- **Async handlers in Express 4.** An `async` route that throws leaves the request hanging. Upgrade to Express 5, or wrap with a helper like `const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next)`.

> **Note:** `process.exit()` stops the program immediately, without waiting for pending writes to pipes or sockets to finish in every case. Prefer setting `process.exitCode = 1` and letting the event loop drain when you can, and use `process.exit()` in the fatal-error hooks after you have logged. See [[process-env-config]] for exit codes and signals.

## Revision questions

<details>
<summary>What is the difference between an operational error and a programmer error, and how should each be handled?</summary>

An operational error is a runtime problem in a correct program (missing file, refused connection, invalid input, timeout). You handle it: retry, fall back, or return a clear response. A programmer error is a bug (wrong type, undefined access, missing `await`). You fix the code, and at runtime you log it and let the process crash and restart rather than continue in an unknown state.

</details>

<details>
<summary>Why does a try/catch around setTimeout or a callback not catch an error thrown inside it?</summary>

The callback runs later, on a fresh call stack, after the `try` block has already finished. Only errors thrown while the block is on the stack are caught. Use promises with `await` (so rejections become throws at the `await`), or handle errors inside the callback itself.

</details>

<details>
<summary>What is the default behaviour for an unhandled promise rejection in modern Node, and what should an unhandledRejection handler do?</summary>

Since Node 15 the default mode is `throw`: if there is no `unhandledRejection` handler, the rejection is raised as an uncaught exception and the process exits with code 1. A handler you add should log the reason and shut down gracefully; it is not a place to keep the application running as if nothing happened.

</details>

<details>
<summary>What does error.cause do and how do you set it?</summary>

It stores the original error that triggered a higher-level one, preserving its message, stack, and `code`. Set it with `new Error('what we were doing', { cause: originalError })`, or via `super(message, { cause })` in a subclass. Node prints the full cause chain in uncaught-error output.

</details>

<details>
<summary>How do you implement centralised error handling in Express, and what changed in Express 5?</summary>

Register one error-handling middleware with four parameters `(err, req, res, next)` after all routes; routes and other middleware pass errors to it with `next(err)` or by throwing. In Express 5, throws and rejections inside `async` handlers reach this middleware automatically, while Express 4 needs an explicit `next(err)` or a wrapper. Check `res.headersSent` first and delegate with `next(err)` if true.

</details>

<details>
<summary>Why should you check err.code instead of err.message for system errors?</summary>

Codes like `ENOENT` or `ECONNREFUSED` are stable identifiers, while message text can change between Node versions, operating systems, and languages. Checking `code` makes the handling reliable and portable.

</details>

## Related

- [[async-patterns]] for how promises, callbacks, and await report failure
- [[event-emitter]] for the special 'error' event
- [[streams]] for error propagation with pipeline
- [[express-fastify]] for routing and middleware in Express and Fastify
- [[process-env-config]] for exit codes and signals during shutdown
- [[security-node]] for not leaking internals in error responses
- [[testing-node]] for asserting that code throws the right errors
