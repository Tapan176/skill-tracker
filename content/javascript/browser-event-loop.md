---
title: "The browser event loop"
summary: "How a single-threaded browser runs your code: call stack, task and microtask queues, rendering steps, requestAnimationFrame, idle callbacks, workers, and how to predict output-order puzzles."
parent: async-js
order: 10
level: advanced
tags: [javascript, event-loop, browser, concurrency]
updated: 2026-12-09
sources:
  - https://html.spec.whatwg.org/multipage/webappapis.html#event-loops
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/queueMicrotask
  - https://web.dev/articles/optimize-long-tasks
---

## TL;DR

A page's JavaScript runs on one **main thread** that also handles layout and painting. The **event loop** repeatedly picks one **task** (timer, click, message), runs it to completion on the **call stack**, then drains **all microtasks** (promise callbacks, `queueMicrotask`), and only then may the browser **render**. Long tasks freeze the UI; microtasks can starve rendering; `requestAnimationFrame` runs right before paint.

## Explained simply

### The problem, before any jargon

A web page has exactly one thread that runs your JavaScript, and that same thread also has to react to clicks, run timers and redraw the screen. It cannot do two things at once. So the browser needs a rule for *what runs next* whenever the current piece of code finishes. That rule is the **event loop**. Once you know it, three everyday mysteries disappear: why a heavy loop freezes the page, why `setTimeout(fn, 0)` does not run "immediately", and why a `.then()` callback runs before a timer that was scheduled earlier.

### The picture to keep in your head

Picture a single chef (the **main thread**) in a small restaurant.

- **Orders** arrive on a rail: a timer going off, a customer's click, a network response. Each order is a **task**. The chef takes the oldest order, and finishes it completely before looking at the rail again. Nothing can interrupt a task halfway (this is called **run-to-completion**).
- Next to the stove is a small tray of **"do this right after"** notes. Promise callbacks (`.then`, code after `await`) and `queueMicrotask` put notes on this tray. These are **microtasks**. After every order, the chef clears the *entire* tray, including any new notes added while clearing it, before touching the rail again.
- Every so often (about 60 times a second on a normal screen) the dining room needs a refresh: the chef runs any `requestAnimationFrame` callbacks, then recalculates the layout and **paints** the screen. This only happens *between* orders, never in the middle of one.

What the chef is *not* doing is waiting. Timers, network requests and so on are handled by the browser in the background (the **Web APIs**). When one finishes, the browser simply drops a new order on the rail.

### Step by step: predicting output order

```js
console.log("1 start");
setTimeout(() => console.log("5 timeout"), 0);
Promise.resolve().then(() => console.log("3 promise"));
queueMicrotask(() => console.log("4 microtask"));
console.log("2 end");
```

Walk through it like the chef:

1. The whole script is the current task. `console.log("1 start")` prints immediately.
2. `setTimeout(..., 0)` asks the browser to put an order on the **rail** after at least 0 ms. It does not run now.
3. `Promise.resolve().then(...)` puts a note on the **microtask tray**.
4. `queueMicrotask(...)` puts a second note on the tray, behind the first.
5. `console.log("2 end")` prints. The script (the current task) is now finished.
6. Before taking the next order, the chef clears the tray in order: `3 promise`, then `4 microtask`.
7. The screen may be repainted here.
8. The chef takes the next order from the rail: the timer callback prints `5 timeout`.

Output: `1 start`, `2 end`, `3 promise`, `4 microtask`, `5 timeout`. The general rule: **synchronous code first, then all microtasks, then the next task**.

### Why `await` behaves the way it does

`await` is microtask scheduling in disguise. When a function reaches `await somePromise`, it pauses and returns control to whoever called it. When the promise settles, "the rest of the function" is put on the microtask tray. That is why code after `await` never runs synchronously, even if the promise was already resolved, and why it runs before any pending timer.

### Two ways to freeze a page

- **A long task.** A loop that takes 500 ms is one order the chef cannot put down. Clicks wait on the rail, timers wait, and no repaint can happen, so the page looks frozen. The fix is to cut the work into chunks and give the chef a chance to return to the rail between chunks (`await scheduler.yield()` where supported, or `setTimeout`), or move the work to a **Web Worker**, which is a second chef in a separate kitchen with its own loop but no access to the dining room (the DOM).
- **An endless microtask chain.** If every microtask schedules another microtask, the tray never empties, so the chef never returns to the rail and never repaints. A recursive `.then()` or `queueMicrotask` loop hangs the tab just as badly as a `while (true)`.

### Picking the right scheduling tool

- Need to update something visual every frame (animation, scroll effects)? `requestAnimationFrame`, which runs just before paint.
- Need to run something "after the current code but before anything else"? A promise or `queueMicrotask`.
- Need to let the browser breathe (handle input, repaint) before continuing? Yield with `setTimeout` or `scheduler.yield()`.
- Low-priority work like analytics? `requestIdleCallback` (with a fallback where it is not supported).
- Heavy number crunching? A Web Worker.

## Core idea

### The pieces

- **Call stack**: a stack of function calls currently executing. JavaScript runs one stack at a time; a function runs to completion before anything else (**run-to-completion**).
- **Web APIs / host**: timers, network, DOM events, and so on are handled by the browser outside your JavaScript. When they finish, they enqueue work.
- **Task queue** (macrotask queue): callbacks for `setTimeout`, `setInterval`, DOM events (click, input), `postMessage`, `MessageChannel`, network events, `setImmediate` (non-standard). The spec actually has several **task sources** with separate queues; the browser may prioritise them (for example, user input over timers), but tasks within one source run in order.
- **Microtask queue**: callbacks for promise reactions (`then`/`catch`/`finally`, continuations after `await`), `queueMicrotask`, and `MutationObserver`. It is drained completely after each task and after each callback when the stack empties.
- **Rendering opportunity**: the point at which the browser may run style, layout and paint (roughly every 16.7 ms on a 60 Hz display, tied to the display refresh rate). It is not guaranteed after every task.

### One turn of the loop

```mermaid
flowchart TD
  A["Pick oldest task from a task queue"] --> B["Run it to completion on the call stack"]
  B --> C["Run ALL microtasks until the queue is empty"]
  C --> D{"Rendering opportunity?"}
  D -- yes --> E["Run requestAnimationFrame callbacks"]
  E --> F["Style, layout, paint"]
  F --> G["Idle period: requestIdleCallback"]
  D -- no --> G
  G --> A
```

Key consequences:

1. **A task is never interrupted.** A 300 ms loop blocks clicks, scrolling (partially), animations and timers for 300 ms.
2. **Microtasks run before the next task and before rendering.** A microtask that enqueues another microtask forever starves everything, including paint (an infinite microtask loop hangs the tab).
3. **`setTimeout(fn, 0)` does not mean "now".** It schedules a task after a minimum delay (browsers clamp nested timers to at least 4 ms after five levels of nesting; background tabs are throttled, often to 1 s or more).
4. **Timer delays are minimums**, not guarantees: the callback waits for the stack to empty.

### Rendering steps in more detail

When the browser decides to render a frame (an "update the rendering" step in the spec), it conceptually does:

1. Run resize/scroll/media-query-change handling.
2. Run `requestAnimationFrame` callbacks.
3. Recalculate styles, run **layout** (geometry), and **paint** and **composite** (see [[browser-rendering]]).
4. Run `ResizeObserver` and `IntersectionObserver` notifications (ordering details are in the spec).
5. Possibly run `requestIdleCallback` if the frame has spare time.

Reading layout properties (`offsetHeight`, `getBoundingClientRect`) after writing styles forces **synchronous layout** ("layout thrashing" if done in a loop). Batch reads, then writes.

### Scheduling APIs, all kinds

| API | Queue / timing | Runs | Use when | Notes |
| --- | --- | --- | --- | --- |
| Synchronous code | Call stack | Now | Normal logic | Blocks until done |
| `Promise.then`, `await` continuation | Microtask | After current task/callback, before render | Chain work that must happen before the next task | Can starve rendering if endless |
| `queueMicrotask(fn)` | Microtask | Same | Defer a little without a promise | Errors report as uncaught exceptions |
| `MutationObserver` | Microtask | After DOM mutation | Observe DOM changes in batches | |
| `setTimeout(fn, ms)` | Task (timer) | After at least `ms` | Delay; yield to the browser | Clamped; throttled in background tabs |
| `setInterval` | Task (timer) | Repeatedly | Polling | Can drift and overlap; prefer recursive `setTimeout` |
| `MessageChannel` / `postMessage` | Task | Next task, no 4 ms clamp | Cheap macrotask yield (used by React's scheduler) | |
| `requestAnimationFrame(fn)` | Before next paint | Once per frame | Visual updates and animation | Paused in hidden tabs |
| `requestIdleCallback(fn)` | Idle period | When the main thread is idle | Low-priority work (analytics) | Not in Safari at the time of writing; use a fallback |
| `scheduler.postTask` / `scheduler.yield()` | Prioritised tasks | Priority-based | Break up long tasks, keep input responsive | Chromium-based browsers; feature-detect |
| Web Worker `postMessage` | Separate thread, separate event loop | In parallel | CPU-heavy work | No DOM access; data copied (structured clone) or transferred |
| `Atomics` / `SharedArrayBuffer` | Shared memory | Parallel | Fine-grained thread coordination | Needs cross-origin isolation |

Other loops: **workers** each have their own event loop; **worklets** and **service workers** similar. Node.js has a different, phase-based loop; see [[nodejs/event-loop]].

### Long tasks and responsiveness

A **long task** is any task over 50 ms (what the Long Tasks API reports). Input should be handled within about 200 ms (Interaction to Next Paint, INP, with "good" being 200 ms or less). Fixes: break work into chunks and yield (`await scheduler.yield()` where supported, or `setTimeout`/`MessageChannel`), move computation to a **Web Worker**, virtualise long lists, and defer non-critical work with `requestIdleCallback`.

### await and microtask details

`await v` schedules the rest of the function as a microtask once `v` resolves. Since the 2019 spec change (V8 7.2), `await` of a native promise costs one microtask tick rather than three. A `then` callback on an already-resolved promise still runs as a microtask, never synchronously.

## Example

### 1. The classic order puzzle

```js
console.log("1 script start");

setTimeout(() => console.log("2 timeout"), 0);

Promise.resolve()
  .then(() => console.log("3 promise 1"))
  .then(() => console.log("4 promise 2"));

queueMicrotask(() => console.log("5 microtask"));

(async () => {
  console.log("6 async start");
  await null;
  console.log("7 after await");
})();

console.log("8 script end");
```

Output:

```text
1 script start
6 async start
8 script end
3 promise 1
5 microtask
7 after await
4 promise 2
2 timeout
```

Reasoning: synchronous lines run first (1, 6, 8). The microtask queue then holds, in registration order: `promise 1`, `queueMicrotask`, `await` continuation. Running `promise 1` queues `promise 2` at the end, so it prints after the first three. The `setTimeout` task waits for the next loop turn.

### 2. await with an async helper

```js
async function a() { console.log("a1"); await b(); console.log("a2"); }
async function b() { console.log("b"); }

console.log("s");
a();
Promise.resolve().then(() => console.log("p"));
console.log("e");
// s, a1, b, e, a2, p
```

`b()` returns an already-resolved native promise, so `a`'s continuation is queued first; `p` is queued after it.

### 3. Task versus microtask versus rAF

```js
button.addEventListener("click", () => {
  setTimeout(() => console.log("timeout"), 0);
  requestAnimationFrame(() => console.log("raf"));
  Promise.resolve().then(() => console.log("micro"));
});
// After a click: micro, then usually raf (next frame, before paint), and timeout either before or after raf.
// Only micro-before-timeout and micro-before-raf are guaranteed. Timeout vs raf order is not.
```

### 4. Breaking up a long task

```ts
async function processAll<T>(items: T[], work: (x: T) => void, budgetMs = 8) {
  let start = performance.now();
  for (const item of items) {
    work(item);
    if (performance.now() - start > budgetMs) {
      // yield so input and rendering can run, then continue
      await new Promise<void>((r) => setTimeout(r, 0));
      start = performance.now();
    }
  }
}
```

In browsers that support it, `await scheduler.yield()` is the better yield because the continuation keeps priority.

## Pitfalls

- Assuming `setTimeout(fn, 0)` runs immediately or before promises. Promise callbacks always run first.
- Assuming order between a timer and `requestAnimationFrame`: it is not specified; only microtasks-before-both is guaranteed.
- Infinite or very long microtask chains (recursive `Promise.resolve().then(loop)`) block rendering and input, unlike a recursive `setTimeout`.
- Using `setInterval` for animation; it does not align with frames and drifts. Use `requestAnimationFrame` and compute with timestamps rather than counting calls.
- Doing heavy work inside event handlers (scroll, input) or promise callbacks: it is still on the main thread. Move it to a Worker or chunk it.
- Layout thrashing: interleaving DOM reads (`offsetWidth`) and writes (`style.width`) forces repeated synchronous layout.
- Relying on exact timer precision; background tabs throttle timers, and timers are minimum delays.
- Treating Node's event loop as identical: `process.nextTick`, `setImmediate` and phases do not exist in browsers.

> **Note:** "Does the browser re-render between two tasks?" Not necessarily. Rendering happens at frame boundaries, so two `setTimeout(0)` tasks can run back to back and the user sees only the final state, while a microtask can never be interleaved with paint.

## Revision questions

<details>
<summary>Explain the JavaScript event loop. What happens in one turn?</summary>

The loop takes the oldest runnable task from a task queue and runs it to completion on the call stack. Then it runs all pending microtasks until the microtask queue is empty (including any newly queued ones). If a rendering opportunity exists, it runs `requestAnimationFrame` callbacks, then style, layout and paint. Then it moves on to the next task. Host APIs (timers, network, events) enqueue tasks when they finish.

</details>

<details>
<summary>What is the difference between a macrotask (task) and a microtask? Give examples of each.</summary>

Tasks include timers, DOM events, `postMessage`, and network callbacks; the loop runs one per turn. Microtasks include promise reactions, `await` continuations, `queueMicrotask` and `MutationObserver` callbacks; they run to exhaustion after the current task and before rendering or the next task. Therefore microtasks can delay rendering while tasks cannot interrupt each other.

</details>

<details>
<summary>What is the output of `setTimeout(() => log(1)); Promise.resolve().then(() => log(2)); log(3);`?</summary>

`3, 2, 1`. The synchronous call logs 3, then the microtask logs 2, then the timer task logs 1.

</details>

<details>
<summary>When does `requestAnimationFrame` run relative to timers and microtasks, and when would you use it instead of `setTimeout`?</summary>

It runs once per frame, just before style/layout/paint, after microtasks of the current task. Use it for visual updates and animation, since it is aligned with the display refresh and paused in hidden tabs. Timer-versus-rAF ordering is not guaranteed.

</details>

<details>
<summary>A button click handler runs a 2-second loop. What happens to the UI and what are your options?</summary>

The main thread is blocked, so rendering, other handlers and timers wait, and the page appears frozen. Options: move the computation to a Web Worker; split the work into small chunks and yield between them (`scheduler.yield`, `setTimeout`, `MessageChannel`); reduce the work (memoisation, virtualised lists); or use `requestIdleCallback` for non-urgent parts.

</details>

<details>
<summary>How does the browser event loop differ from Node.js's?</summary>

Both are single-threaded for JS and have task and microtask queues, but Node's loop (libuv) has explicit phases (timers, pending callbacks, poll, check, close), `process.nextTick` that runs before promise microtasks, and `setImmediate`. Browsers have rendering steps, `requestAnimationFrame` and per-source task queues instead. Since Node 11 microtasks are drained between each callback, matching the browser behaviour more closely.

</details>

## Related

- [[async-js]] for promises and async/await that sit on the microtask queue
- [[nodejs/event-loop]] for the Node.js phase-based loop
- [[browser-rendering]] for the style, layout, paint and composite pipeline
- [[dom-and-events]] for event propagation and handlers that run as tasks
- [[react/react-concurrent]] for how React schedules and yields work on the main thread
- [[react/react-performance]] for avoiding long tasks and layout thrash in React apps
- [[js-interview-questions]] for more output-order puzzles
