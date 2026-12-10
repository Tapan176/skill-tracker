---
title: "EventEmitter"
summary: "Node's publish/subscribe building block: on, once, emit and off, the special 'error' event, listener order, the max-listeners leak warning, the events.once and events.on async helpers, AbortSignal, and building your own emitter-based class."
parent: async-patterns
order: 10
level: intermediate
tags: [nodejs, events, async]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/events.html
  - https://nodejs.org/api/events.html#eventsonceemitter-name-options
  - https://nodejs.org/api/events.html#eventsonemitter-eventname-options
  - https://nodejs.org/en/learn/asynchronous-work/the-nodejs-event-emitter
  - https://nodejs.org/api/errors.html#error-propagation-and-interception
---

## TL;DR

An **EventEmitter** is an object that lets other code subscribe to named **events** and lets the object announce them. You subscribe with `on(name, listener)` or `once(name, listener)`, announce with `emit(name, ...args)`, and unsubscribe with `off(name, listener)`. Almost everything in Node (streams, HTTP servers, sockets, child processes) is an emitter underneath. Three rules prevent most bugs: always handle the special `'error'` event, always remove listeners you no longer need, and remember that `emit` runs listeners **synchronously**, in the order they were added.

## Explained simply

### The problem, before any jargon

Some things happen many times, at moments your code cannot predict: a browser connects to your server, a chunk of a file arrives, a user types a line, a download moves from 40% to 41%. A callback is built for "one result later". A promise is built for "exactly one result later". Neither fits "zero, one or many notifications, whenever they happen".

You also want the code that produces those notifications to stay simple. A download object should not need to know that one part of your program draws a progress bar, another writes a log and a third updates a database. It should just announce "progress: 41" and let whoever cares react.

That arrangement is called **publish/subscribe** (or the **observer** pattern), and in Node it is the **`EventEmitter`** class from `node:events`. Streams, HTTP servers, sockets and child processes are all built on it, so understanding it explains a lot of Node.

### The picture to keep in your head

Picture a **radio station** with several named channels.

- The station is the **emitter**: the object that announces things.
- Each channel name, such as `'traffic'` or `'progress'`, is an **event** name (usually a string).
- A radio tuned to a channel is a **listener** (or **handler**): a function you register for that event name. Tuning in is `on(name, fn)`. Tuning in for just the next announcement and then switching off is `once(name, fn)`. Switching a radio off is `off(name, fn)`.
- Reading out an announcement is **emitting**: `emit(name, ...args)`. The extra arguments, such as the number 41, are the **payload**.

Three facts about this station explain most of the behaviour you will meet:

1. **It reads the announcement live, right now.** `emit` calls each listener immediately, one after another, and only returns when the last one has finished. It is **synchronous**: nothing is scheduled for later.
2. **Radios play in the order they were switched on.** Listeners run in registration order. `prependListener` lets one jump to the front of the line.
3. **There are no recordings.** A radio switched on after the announcement never hears it.

Where the analogy breaks: on a real radio a slow listener does not delay the broadcast. Here it does. If one listener takes two seconds, the code that called `emit` waits two seconds, and if a listener throws an error, that error flies back out of `emit` and the remaining listeners are skipped.

### Step by step: tracing a few lines

```js
import { EventEmitter } from 'node:events';
const bus = new EventEmitter();

bus.on('order', (item) => console.log('A got', item));
console.log('before');
bus.emit('order', 'tea');
console.log('after');
bus.on('order', (item) => console.log('B got', item));
bus.emit('order', 'cake');
```

Walk through it line by line:

1. `bus.on('order', ...)` registers listener A. Nothing prints yet; registering only stores the function.
2. `console.log('before')` prints `before`.
3. `bus.emit('order', 'tea')` looks up the `'order'` list, finds only A, and calls it right away: `A got tea` prints *before* `emit` returns.
4. `console.log('after')` prints `after`. If `emit` were asynchronous, `after` would have printed before `A got tea`. It did not.
5. Listener B is registered. B never hears about the tea order: there is no replay.
6. `bus.emit('order', 'cake')` calls A then B, in the order they were added.

Output:

```text
before
A got tea
after
A got cake
B got cake
```

`emit` also returns `true` if at least one listener ran and `false` if none did.

### The emergency channel: `'error'`

One event name has a special rule. If an emitter emits `'error'` and **no** listener is registered for it, Node does not stay quiet: it **throws** the error, and if nothing catches it the whole process crashes. Think of it as an emergency siren: if it sounds and nobody is tuned in, the building is evacuated.

That is harsh on purpose, because a failure nobody handles is a bug you should hear about. The practical rule: **any emitter that can fail (a socket, a file stream, a child process) needs `on('error', ...)`**.

### Leaks: radios left on in a drawer

Each listener you register stays in memory until it is removed. If code calls `on` inside something that runs repeatedly, such as every incoming request or every retry, and never calls `off`, the list grows forever. This is a **listener leak**. As an early warning, Node prints `MaxListenersExceededWarning` ("Possible EventEmitter memory leak detected") when more than **10** listeners pile up on one event name of one emitter.

Ten is not a hard limit, just a smell detector. The fix is usually to use `once`, to call `off` when you are done, or to pass an abort signal so the listener is removed automatically. Raise the limit with `setMaxListeners(n)` only after you have confirmed the listeners are legitimate.

One more trap: `off` must receive the *same* function object you passed to `on`. Writing a fresh arrow function in the `off` call removes nothing, because it is a different function. Keep the listener in a variable.

### Waiting for events with `await`

Two helpers in `node:events` connect emitters to promises:

- `await once(emitter, 'done')` waits for the next `'done'` and gives you its arguments as an array. If `'error'` comes first, it rejects instead.
- `for await (const [n] of on(emitter, 'tick'))` turns every `'tick'` into one loop iteration.

Both accept `{ signal }`, an **AbortSignal**, which is how you add a timeout or cancel the wait; aborting rejects with an `AbortError` and cleans up the listeners.

### Making your own emitter

To build a class that announces things, write `class Download extends EventEmitter`, call `super()` in the constructor, and call `this.emit('progress', 42)` when something happens. Two habits matter. Treat event names and payloads as a public API and document them. And never emit from inside the constructor: the caller has not attached any listeners yet, so those events are lost. Start the work in a separate `start()` method, or delay the first emit with `queueMicrotask`.

### How to spot it

- An object you call `.on(...)` on (streams, `http` servers, sockets, `child_process`) is an emitter.
- A crash with an "Unhandled 'error' event" message: some emitter had no `'error'` listener.
- `MaxListenersExceededWarning` in your logs: listeners are being added repeatedly and never removed.
- Events that "never arrive": the listener was attached after the emit, or the emit happened in a constructor.
- A slow `emit` call: one of its listeners is doing heavy work synchronously.
- An `async` listener whose errors vanish or show up as unhandled rejections: `emit` does not wait for or catch them, so handle errors inside the listener.

## Core idea

### The problem it solves

Some things happen more than once, at times your code cannot predict: a TCP connection opens, a chunk of a file arrives, a user types a line. A callback fits "one result later". A promise fits "exactly one result later". Neither fits "zero, one, or many notifications over time". The **publish/subscribe** pattern (also called the **observer** pattern) fits: the object that produces notifications (the **emitter**) does not know who is listening, and each listener does not know about the others.

In Node this pattern is implemented by the `EventEmitter` class from the `node:events` module (see [[async-patterns]] for how it relates to callbacks and promises).

```js
import { EventEmitter } from 'node:events';
const bus = new EventEmitter();
```

### The vocabulary

- An **event** is a name, usually a string (a `Symbol` also works), such as `'data'` or `'connection'`.
- A **listener** (or **handler**) is a function registered for an event name.
- To **emit** an event means to call every listener registered for that name, passing along any extra arguments.
- A **payload** is the list of arguments passed to `emit` after the event name.

### The core API

| Method | What it does |
| --- | --- |
| `on(name, fn)` / `addListener` | Run `fn` every time `name` is emitted |
| `once(name, fn)` | Run `fn` at most once, then remove it automatically |
| `off(name, fn)` / `removeListener` | Remove one specific listener (same function reference) |
| `removeAllListeners([name])` | Remove all listeners for a name, or for everything |
| `emit(name, ...args)` | Call all listeners synchronously; returns `true` if there was at least one |
| `prependListener(name, fn)` | Like `on`, but the listener goes to the front of the line |
| `listenerCount(name)` | How many listeners are registered for `name` |
| `eventNames()` | All names that currently have listeners |

`on`, `once`, `off`, and `prependListener` return the emitter itself, so calls can be chained.

### Emit is synchronous

This surprises many beginners. `emit` does not schedule anything on the **event loop** (see [[event-loop]]). It simply loops over the registered listeners and calls each one, right there, before `emit` returns. If a listener is slow, the code that called `emit` waits. If a listener throws, the exception travels up through `emit` into the caller (the remaining listeners are skipped).

Listeners run in **registration order**: first added, first called. `prependListener` puts one at the front, and `once` listeners keep their place in the same list. Because of the synchronous nature, a listener attached **after** an event was emitted never hears about it. There is no replay.

```mermaid
sequenceDiagram
  participant Code as Caller
  participant E as Emitter
  participant L1 as Listener 1
  participant L2 as Listener 2
  Code->>E: emit order with payload
  E->>L1: call with payload
  L1-->>E: returns
  E->>L2: call with payload
  L2-->>E: returns
  E-->>Code: returns true
```

### The special 'error' event

The name `'error'` has a special rule: if you emit `'error'` and **nobody** has a listener for it, Node does not silently ignore it. It **throws** the error argument (if it is an `Error`) and, if nothing catches it, the process crashes. If the argument is not an `Error`, Node wraps it in an error with code `ERR_UNHANDLED_ERROR`.

This is deliberate: an error with no handler is a bug you should hear about. The consequence is a rule of thumb: **any emitter that can fail needs an `'error'` listener**, such as a network socket, a read stream, or a child process. There is also a `events.errorMonitor` symbol that lets you observe `'error'` events (for logging) without counting as "handling" them.

### The memory-leak warning

By default an emitter warns you when more than **10 listeners** are added for a single event name. The warning, `MaxListenersExceededWarning`, says "Possible EventEmitter memory leak detected". The number 10 is not a hard limit, it is a smell detector: adding listeners inside a loop or inside a request handler without ever removing them is the classic **listener leak**, where memory grows with every request.

If you truly need more, raise the limit deliberately with `emitter.setMaxListeners(n)` (or `0` for unlimited, which switches the warning off). Do that only after you have confirmed the listeners are legitimate, not a leak.

### Promise helpers: events.once and events.on

Callbacks are awkward with `async/await`, so `node:events` has two helpers:

- `events.once(emitter, name)` returns a promise that resolves with the **array of arguments** from the next emit of `name`. If the emitter emits `'error'` first, the promise **rejects** with that error. It automatically removes its listeners afterwards.
- `events.on(emitter, name)` returns an **async iterator**, so you can write `for await (const [value] of on(emitter, name))` and process each emit as a loop iteration. The loop ends if you pass an abort signal, call `break`, or an `'error'` is emitted (which makes the iterator throw).

Both accept `{ signal }` in their options, which connects them to an **AbortSignal** (see [[async-patterns]]). When the signal aborts, the promise rejects (or the iterator throws) with an `AbortError`, and listeners are cleaned up. This is how you add timeouts and cancellation to "wait for an event".

### Building your own emitter-based class

The standard way to make a class that announces things is to extend `EventEmitter`:

```js
class Download extends EventEmitter {
  start() { /* ... this.emit('progress', 42) ... */ }
}
```

Callers then do `download.on('progress', ...)`. Remember to call `super()` in a constructor. Design guidelines:

- Document your event names and payloads like a public API: they are one.
- Emit `'error'` (with an `Error` object) for failures, and let callers decide.
- Do the work asynchronously. If you emit an event from a constructor, no one has attached listeners yet. Use `process.nextTick` or `queueMicrotask` to delay the emit, or start work in a separate `start()` method.
- Prefer composition for large systems: expose a small emitter as a property instead of making a huge class inherit everything.

### Listener `this` and arrow functions

When `emit` calls a regular function listener, `this` is set to the emitter. With an arrow function `this` is the surrounding scope instead, so do not rely on `this` inside arrow listeners.

### Other built-in events

Two meta-events exist: `'newListener'` is emitted **before** a listener is added, and `'removeListener'` **after** one is removed. They are handy for lazy setup (start a data source only when the first listener appears) but rarely needed day to day.

### Async listeners and captureRejections

A listener may be an `async` function. `emit` does not wait for it, and if the returned promise rejects, nobody is listening to that rejection, so it surfaces as an `unhandledRejection` (see [[error-handling-node]]). The option `new EventEmitter({ captureRejections: true })` makes Node catch such rejections and route them to the `'error'` event instead. Without it, wrap async listener bodies in `try/catch` yourself.

## Example

### Example 1: on, once, emit, off, and ordering

```js
// basics.mjs
import { EventEmitter } from 'node:events';

const shop = new EventEmitter();

function logger(item, qty) {                     // named function so we can remove it later
  console.log(`logger saw ${qty} x ${item}`);
}

shop.on('order', logger);                        // runs on every order
shop.once('order', (item) => console.log('first-order bonus for', item));
shop.prependListener('order', () => console.log('audit runs first'));

console.log('emit #1 returned', shop.emit('order', 'tea', 2));
console.log('emit #2 returned', shop.emit('order', 'cake', 1));

shop.off('order', logger);                       // remove by the same function reference
console.log('listeners left:', shop.listenerCount('order'));
console.log('emit #3 returned', shop.emit('order', 'jam', 5));
console.log('nobody listens to refund:', shop.emit('refund'));
```

Run it with `node basics.mjs`. Expected output:

```text
audit runs first
logger saw 2 x tea
first-order bonus for tea
emit #1 returned true
audit runs first
logger saw 1 x cake
emit #2 returned true
listeners left: 1
audit runs first
emit #3 returned true
nobody listens to refund: false
```

The prepended audit listener ran first every time. The `once` listener ran only for the first emit. After `off`, only the audit listener remains, and `emit` returns `false` when no listener exists.

### Example 2: the error event and awaiting events with a timeout

```js
// helpers.mjs
import { EventEmitter, once, on } from 'node:events';

class Ticker extends EventEmitter {
  constructor(count) {
    super();                                       // always call super() first
    this.count = count;
  }
  start() {
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      this.emit('tick', n);                        // payload: the tick number
      if (n === this.count) {
        clearInterval(timer);
        this.emit('done');
      }
    }, 20);
  }
}

// 1) unhandled 'error' throws
const broken = new EventEmitter();
try {
  broken.emit('error', new Error('disk full'));    // no listener: thrown right here
} catch (err) {
  console.log('caught:', err.message);
}

// 2) events.once resolves with an array of arguments
const t1 = new Ticker(3);
t1.start();
const [first] = await once(t1, 'tick');
console.log('first tick:', first);
await once(t1, 'done');
console.log('t1 finished');

// 3) events.on is an async iterator; the AbortSignal ends the wait
const t2 = new Ticker(5);
t2.start();
const ac = new AbortController();
setTimeout(() => ac.abort(), 70);                  // give up after about 70 ms
try {
  for await (const [n] of on(t2, 'tick', { signal: ac.signal })) {
    console.log('tick', n);
  }
} catch (err) {
  console.log('stopped:', err.name);               // AbortError
}
```

Expected output (the number of ticks before the abort can vary by one with timer jitter):

```text
caught: disk full
first tick: 1
t1 finished
tick 1
tick 2
tick 3
stopped: AbortError
```

The first block shows that an unhandled `'error'` becomes a normal exception. `once` gave us the argument array (`[1]`), and `on` turned repeated events into a loop that the abort signal terminated cleanly.

### Example 3: a reusable class that emits progress, and a leak you can see

```js
// job.mjs
import { EventEmitter } from 'node:events';

class Job extends EventEmitter {
  #steps;
  constructor(steps) { super(); this.#steps = steps; }

  run() {
    // Delay so callers can attach listeners after calling run()
    queueMicrotask(() => {
      for (let i = 1; i <= this.#steps; i++) {
        if (i === 4 && this.#steps > 4) {
          this.emit('error', new Error('step 4 failed'));
          return;                                  // stop after reporting the failure
        }
        this.emit('progress', Math.round((i / this.#steps) * 100));
      }
      this.emit('done');
    });
    return this;                                   // allow chaining: new Job(3).run().on(...)
  }
}

const ok = new Job(3).run();
ok.on('progress', (pct) => console.log(`ok: ${pct}%`));
ok.once('done', () => console.log('ok: finished'));

const bad = new Job(6).run();
bad.on('progress', (pct) => console.log(`bad: ${pct}%`));
bad.on('error', (err) => console.log('bad failed ->', err.message));

// A deliberate leak: 11 listeners for one event on one emitter
const leaky = new EventEmitter();
for (let i = 0; i < 11; i++) leaky.on('tick', () => {});
console.log('listeners on leaky:', leaky.listenerCount('tick'));
```

Expected output (the warning is printed to stderr and may appear in a different place relative to the other lines):

```text
listeners on leaky: 11
(node:12345) MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 tick listeners added to [EventEmitter]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit
ok: 33%
ok: 67%
ok: 100%
ok: finished
bad: 17%
bad: 33%
bad: 50%
bad failed -> step 4 failed
```

The `queueMicrotask` delay is what lets the listeners (attached on the lines after `run()`) exist by the time the events fire. Without it the first `progress` emits would be lost.

## Pitfalls

- **Forgetting the `'error'` listener.** An unhandled `'error'` event throws and usually crashes the process. Attach `emitter.on('error', handler)` on every emitter that does I/O, or use `pipeline` (see [[streams]]) which wires errors for you.
- **Listener leaks.** Calling `on` inside a function that runs repeatedly (per request, per retry) piles up listeners and triggers `MaxListenersExceededWarning`. Prefer `once`, or call `off` in a `finally` block, or use the `{ signal }` option so aborting removes the listener.
- **Removing a listener with a different function.** `off('x', () => ...)` with a fresh arrow function removes nothing, because it is a different object. Keep the function in a variable (or a class field) and pass the same reference.
- **Emitting before anyone listens.** Events are not stored. Emitting from a constructor, or before `await`ing setup, loses events. Delay with `process.nextTick`, `queueMicrotask`, or a separate `start()` method.
- **Assuming `emit` is asynchronous.** A slow or throwing listener blocks and can break the caller of `emit`. Keep listeners fast, move heavy work elsewhere, and wrap risky logic in `try/catch`.
- **Async listeners swallowing errors.** `async` listeners that throw produce an unhandled promise rejection that `emit` never sees. Catch inside the listener, or create the emitter with `captureRejections: true`.
- **Silencing the warning instead of fixing the cause.** `setMaxListeners(0)` removes the safety net. Count with `listenerCount` first; only raise the limit for known, bounded numbers.

> **Note:** `EventTarget` (the browser-style API with `addEventListener`) also exists in Node and is what `AbortSignal` is built on. It differs from `EventEmitter`: no special `'error'` rule, no `once`/`off` helpers (it uses `{ once: true }` and `removeEventListener`), and no `emit` (it uses `dispatchEvent`). Learn `EventEmitter` first, because that is what Node's own modules use.

## Revision questions

<details>
<summary>Is EventEmitter's emit synchronous or asynchronous, and what does that imply?</summary>

It is synchronous. `emit` calls each listener in registration order and returns only after all of them have finished. So slow listeners block the caller, a thrown exception propagates out of `emit`, and a listener added after an emit never receives that event.

</details>

<details>
<summary>What happens when you emit 'error' and no listener is registered for it?</summary>

Node throws the error (wrapping non-Error values in an `ERR_UNHANDLED_ERROR` error). If nothing catches it, the process crashes with an uncaught exception. This is intentional so that unhandled failures are noticed. Registering any `'error'` listener prevents the throw.

</details>

<details>
<summary>What does the "MaxListenersExceededWarning" mean, and how should you respond?</summary>

More than 10 listeners were added for one event on one emitter, which usually means a leak: listeners are added repeatedly and never removed. Find the code that adds listeners in a loop or per request and use `once`, `off`, or an abort signal. Only call `setMaxListeners` if you have verified the high count is legitimate.

</details>

<details>
<summary>How do events.once and events.on differ, and how do you add a timeout to them?</summary>

`events.once(emitter, name)` returns a promise for the next single emit (an array of the arguments), and rejects if `'error'` is emitted first. `events.on(emitter, name)` returns an async iterator that yields every emit, for use with `for await`. Both accept `{ signal }`; aborting the signal (for example with `AbortSignal.timeout(ms)`) rejects with an `AbortError` and removes the internal listeners.

</details>

<details>
<summary>Why might events emitted from a class constructor never be received?</summary>

Because the constructor finishes before the caller has a reference to the object, so no listeners are attached yet, and emitted events are not buffered. Delay the emit with `process.nextTick` or `queueMicrotask`, or provide an explicit `start()` method that callers invoke after attaching listeners.

</details>

<details>
<summary>Why does off('x', () => {}) not remove an existing listener?</summary>

Listener removal compares function references. A newly written arrow function is a different object from the one registered earlier, so nothing matches. Store the listener in a variable or method and pass the same reference to both `on` and `off`.

</details>

## Related

- [[async-patterns]] for callbacks, promises, and AbortSignal
- [[streams]] for the most important family of emitters in Node
- [[error-handling-node]] for what happens when errors and rejections go unhandled
- [[event-loop]] for when listeners run relative to timers and I/O
- [[child-processes]] for emitters that wrap other programs
- [[http-module]] for servers and requests built on events
