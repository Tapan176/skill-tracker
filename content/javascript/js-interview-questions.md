---
title: "JavaScript interview questions"
summary: "The classic JavaScript coding-round implementations with tested code and the follow-ups interviewers ask: debounce, throttle, deep clone, Promise combinators, curry, memoize, event emitter, polyfills (bind, map, reduce) and more."
parent: null
order: 90
level: intermediate
tags: [javascript, interview, polyfills]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind
  - https://tc39.es/ecma262/
  - https://lodash.com/docs/
---

## TL;DR

Most JavaScript machine-coding rounds draw from a small set: **debounce/throttle**, **deep clone**, **Promise combinators** (`all`, `allSettled`, `race`, `any`), **curry/compose**, **memoize**, an **event emitter**, and **polyfills** for built-ins (`bind`, `call`, `map`, `reduce`, `flat`). Each tests a core language concept (closures, `this`, prototypes, promises). Know the basic version, then the edge cases and follow-ups.

## Explained simply

### The problem, before any jargon

A JavaScript interview coding round rarely asks you to build an app. It asks you to write a small helper that the language does not give you, such as "write `debounce`", "write `Promise.all` yourself" or "copy this object completely". The same dozen or so questions come up again and again. They are popular because each one is a small test of a core idea: **closures** (a function remembering variables from where it was created), `this`, prototypes and promises.

So the goal is not to memorise code. It is to know, for each helper, what problem it solves in everyday work, what its core trick is, and which edge cases a careful programmer would mention.

### The picture to keep in your head

Think of each helper as a small everyday machine.

- **Debounce** is an elevator door that stays open while people keep arriving and closes only after a quiet moment. Its trick: a stored **timer** that is cancelled and restarted on every call.
- **Throttle** is a turnstile that lets one person through per second, however big the crowd. Its trick: remember when the last call happened.
- **Deep clone** is photocopying a whole folder with every sub-folder. A **shallow copy** photocopies only the cover page and shares the sub-folders with the original.
- **Promise.all** is a group trip: leave when all friends are ready, cancel if one drops out.
- An **event emitter** is a mailing list: people subscribe to a topic, and when something is published everyone on the list gets it.
- **Memoize** is a notebook beside a calculator: before computing, check if you already wrote down the answer for these inputs.

In all of them, the machine's memory (the timer, the notebook, the subscriber list) lives in variables captured by a closure, which is why closures are the thread running through the whole topic.

### Step by step: debounce, by hand

`debounce(fn, 100)` returns a new function. Inside it keeps one variable, `timer`. Each call does: cancel the old timer, start a fresh 100 ms timer that will call `fn`. Now the user types, and the debounced function is called at 0 ms, 40 ms and 80 ms with arguments 1, 2 and 3.

| Time | Event | Timer state |
| --- | --- | --- |
| 0 ms | call with 1 | no timer, so start one due at 100 ms |
| 40 ms | call with 2 | cancel the timer due at 100, start one due at 140 |
| 80 ms | call with 3 | cancel the timer due at 140, start one due at 180 |
| 180 ms | timer fires | `fn(3)` runs once, with the last arguments |

Only the last call survives, and `fn` runs 100 ms after the user went quiet. Two details worth saying in an interview: the wrapper must be a regular function using `fn.apply(this, args)` so that `this` is passed on, and in React the debounced function must be created once (`useRef` or `useMemo`), otherwise every render makes a new timer and nothing is debounced.

### Step by step: Promise.all, by hand

```js
const wait = (ms, v) => new Promise((res) => setTimeout(() => res(v), ms));
promiseAll([wait(30, "a"), 2, wait(10, "c")]);
```

1. Make an empty `results` array of length 3, and set `remaining = 3`. If the input were empty, resolve immediately with `[]`.
2. For each item, wrap it with `Promise.resolve(item)` so plain values like `2` are treated as already-finished promises.
3. Each item stores its answer at **its own index**, not in the order it finishes. That is what keeps the output in input order.
4. The plain value `2` settles first (almost instantly): `results[1] = 2`, `remaining = 2`.
5. At 10 ms: `results[2] = "c"`, `remaining = 1`.
6. At 30 ms: `results[0] = "a"`, `remaining = 0`, so the outer promise resolves with `["a", 2, "c"]`.
7. If any item had rejected, the outer promise would reject right away with that error, and later results would be ignored.

The four combinators differ only in when they resolve and reject: `all` waits for everyone or fails fast, `allSettled` waits for everyone and never rejects, `race` takes the first outcome whatever it is, `any` takes the first success and fails only if all fail.

### Deep clone: what the real choices are

- `structuredClone(value)` is the modern default (built into browsers and Node). It handles cycles, `Date`, `Map`, `Set` and typed arrays, but throws on functions and drops prototypes.
- `JSON.parse(JSON.stringify(x))` is the old trick. It loses `undefined`, functions and symbols, turns dates into strings, and crashes on circular references.
- A hand-written recursive clone needs a `WeakMap` that remembers "this original object was already copied to that copy". Without it, an object that points to itself loops forever.

### The same idea in disguise

Many of the small questions are variations on a few moves:

- **Remember something between calls**: `once`, `memoize`, debounce, throttle, LRU cache. Use a closure variable or a `Map`.
- **Do not lose `this`**: `bind`, `call`, `apply` polyfills. Use a normal function, not an arrow, for the wrapper.
- **Walk and rebuild**: deep clone, flatten, deep equal. Use recursion and think about cycles.
- **Coordinate promises**: combinators, `mapLimit`, retry, timeout. Use counters and `Promise.resolve`.

### How you will use this

- Start every answer by restating the spec and asking about edge cases (arguments, `this`, errors, empty input).
- Write the simple version first, then add the follow-up (leading edge for debounce, `cancel`, cycles for clone).
- Say complexity and name the concept being tested ("this is a closure holding the timer").
- Test with two or three inputs out loud, like the tables above.
- Related fundamentals: [[scope-closures-hoisting]], [[this-and-functions]], [[prototypes-classes]], [[async-js]] and [[browser-event-loop]] for output-order puzzles.

## Core idea

### How to approach these questions

1. Restate the spec and ask about edge cases (arguments, `this`, errors, return values).
2. Write the simple version first, then add features (leading edge, cancel, cycles).
3. State complexity and name the concept being tested.
4. Test with two or three inputs out loud.

Each answer below is deliberately short enough to write on a whiteboard in 5 to 10 minutes. Related fundamentals: closures in [[scope-closures-hoisting]], `this` in [[this-and-functions]], prototypes in [[prototypes-classes]], promises in [[async-js]].

### 1. Debounce and throttle

**Debounce** delays a call until the caller has been quiet for `wait` ms (search box). **Throttle** allows at most one call per `wait` ms (scroll handler).

```js
function debounce(fn, wait, { leading = false } = {}) {
  let timer = null;
  function debounced(...args) {
    const callNow = leading && timer === null;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (!leading) fn.apply(this, args);   // trailing edge
    }, wait);
    if (callNow) fn.apply(this, args);       // leading edge
  }
  debounced.cancel = () => { clearTimeout(timer); timer = null; };
  return debounced;
}

function throttle(fn, wait) {
  let last = 0, timer = null, lastArgs, lastThis;
  return function throttled(...args) {
    const now = Date.now();
    const remaining = wait - (now - last);
    lastArgs = args; lastThis = this;
    if (remaining <= 0) {                    // enough time passed: call now
      clearTimeout(timer); timer = null;
      last = now;
      fn.apply(lastThis, lastArgs);
    } else if (!timer) {                     // schedule a trailing call
      timer = setTimeout(() => {
        last = Date.now(); timer = null;
        fn.apply(lastThis, lastArgs);
      }, remaining);
    }
  };
}
```

Concepts: closure holding `timer`, `this` preservation with `apply`. Follow-ups: `flush`, `maxWait`, `requestAnimationFrame` as a throttle for visual work, why React needs `useMemo`/`useRef` to keep the debounced function stable across renders.

### 2. Deep clone

Shallow copy (`{...obj}`, `Object.assign`, `arr.slice()`) copies only the top level. In 2026 the first answer is `structuredClone(value)` (built into browsers and Node 17+): it handles cycles, `Date`, `Map`, `Set`, `RegExp`, typed arrays, `Blob`, but throws on functions and drops prototypes and getters. `JSON.parse(JSON.stringify(x))` loses `undefined`, functions, `Symbol`s, turns `Date` into strings, converts `NaN`/`Infinity` to `null`, and fails on cycles and `BigInt`.

```js
function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== "object") return value; // primitives, functions by reference
  if (seen.has(value)) return seen.get(value);                    // cycle: reuse the copy
  if (value instanceof Date) return new Date(value);
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  if (value instanceof Map) {
    const m = new Map(); seen.set(value, m);
    value.forEach((v, k) => m.set(deepClone(k, seen), deepClone(v, seen)));
    return m;
  }
  if (value instanceof Set) {
    const s = new Set(); seen.set(value, s);
    value.forEach((v) => s.add(deepClone(v, seen)));
    return s;
  }
  const copy = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, copy);
  for (const key of Reflect.ownKeys(value)) {                    // includes symbol keys
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}
```

Time and space O(n) in the number of nodes. Follow-ups: why `WeakMap` (no leak, keys are objects), copy-on-write alternatives (Immer), structural sharing.

### 3. Promise combinators (implement from scratch)

Know the semantics of all four:

| Combinator | Resolves when | Rejects when | Result |
| --- | --- | --- | --- |
| `Promise.all` | all fulfil | first rejection | array of values in input order |
| `Promise.allSettled` | all settle | never | array of `{status, value|reason}` |
| `Promise.race` | first settles (fulfil) | first settles (reject) | that one outcome |
| `Promise.any` | first fulfils | all reject | `AggregateError` with `errors` |

```js
function promiseAll(iterable) {
  return new Promise((resolve, reject) => {
    const items = Array.from(iterable);
    const results = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) return resolve(results);       // empty input resolves immediately
    items.forEach((item, i) => {
      Promise.resolve(item).then((v) => {               // wrap non-promises
        results[i] = v;                                 // keep input order
        if (--remaining === 0) resolve(results);
      }, reject);                                       // first rejection wins
    });
  });
}

function promiseAllSettled(iterable) {
  return promiseAll(Array.from(iterable, (p) =>
    Promise.resolve(p).then(
      (value) => ({ status: "fulfilled", value }),
      (reason) => ({ status: "rejected", reason }),
    ),
  ));
}

function promiseRace(iterable) {
  return new Promise((resolve, reject) => {
    for (const p of iterable) Promise.resolve(p).then(resolve, reject);
  });
}

function promiseAny(iterable) {
  return new Promise((resolve, reject) => {
    const items = Array.from(iterable);
    const errors = new Array(items.length);
    let rejected = 0;
    if (items.length === 0) return reject(new AggregateError([], "All promises were rejected"));
    items.forEach((p, i) => Promise.resolve(p).then(resolve, (e) => {
      errors[i] = e;
      if (++rejected === items.length) reject(new AggregateError(errors, "All promises were rejected"));
    }));
  });
}
```

Follow-ups: limit concurrency (a pool of N workers), retry with backoff, timeout via `Promise.race`, `Promise.withResolvers()` (ES2024), and why you cannot "cancel" a promise (use `AbortController`).

```js
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;                                  // safe: JS is single-threaded between awaits
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
```

### 4. Currying, partial application, compose and pipe

**Currying** transforms `f(a, b, c)` into `f(a)(b)(c)`. **Partial application** fixes some arguments up front. Both use `fn.length` (declared parameter count).

```js
function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}
const add3 = curry((a, b, c) => a + b + c);
add3(1)(2)(3);  // 6
add3(1, 2)(3);  // 6

const compose = (...fns) => (x) => fns.reduceRight((acc, f) => f(acc), x);
const pipe = (...fns) => (x) => fns.reduce((acc, f) => f(acc), x);
pipe((x) => x + 1, (x) => x * 2)(3); // 8
```

Limitations: `fn.length` ignores rest and default parameters. The infinite variant `sum(1)(2)(3)()` returns when called with no arguments.

### 5. Memoize

Cache results by arguments. The key choice is the question: `JSON.stringify(args)` handles primitives and plain objects but is slow and order-sensitive; a `Map` keyed on the first argument is fast for single-argument functions.

```js
function memoize(fn, keyFn = (...args) => JSON.stringify(args)) {
  const cache = new Map();
  return function (...args) {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key);   // use has(): the result may be falsy
    const value = fn.apply(this, args);
    cache.set(key, value);
    return value;
  };
}
```

Follow-ups: unbounded growth (add an LRU or `WeakMap` for object keys), caching rejected promises, only memoize pure functions. See [[backend/caching]] for the same idea at system scale.

### 6. Event emitter

```js
class EventEmitter {
  #events = new Map();                           // event name to array of listeners
  on(name, fn) {
    if (!this.#events.has(name)) this.#events.set(name, []);
    this.#events.get(name).push(fn);
    return () => this.off(name, fn);             // unsubscribe handle
  }
  once(name, fn) {
    const wrapper = (...args) => { this.off(name, wrapper); fn(...args); };
    wrapper.original = fn;                       // so off(name, fn) still works
    return this.on(name, wrapper);
  }
  off(name, fn) {
    const list = this.#events.get(name);
    if (!list) return;
    this.#events.set(name, list.filter((l) => l !== fn && l.original !== fn));
  }
  emit(name, ...args) {
    for (const fn of [...(this.#events.get(name) ?? [])]) fn(...args); // copy: listeners may unsubscribe while emitting
    return this.#events.has(name);
  }
}
```

Follow-ups: ordering, error in one listener, wildcard events, memory leaks from forgotten listeners (Node warns above 10 listeners per event). Node's own is in [[nodejs/event-emitter]].

### 7. Polyfills for built-ins

```js
// call / apply / bind
Function.prototype.myCall = function (ctx, ...args) {
  ctx = ctx == null ? globalThis : Object(ctx);
  const key = Symbol("fn");                       // avoid clobbering a real property
  ctx[key] = this;
  const result = ctx[key](...args);
  delete ctx[key];
  return result;
};

Function.prototype.myBind = function (ctx, ...preset) {
  const target = this;
  function bound(...args) {
    // when used with `new`, `this` is the new object and ctx is ignored
    return target.apply(this instanceof bound ? this : ctx, [...preset, ...args]);
  }
  bound.prototype = Object.create(target.prototype);
  return bound;
};

// Array methods: respect `this` argument and skip holes
Array.prototype.myMap = function (cb, thisArg) {
  const out = new Array(this.length);
  for (let i = 0; i < this.length; i++) if (i in this) out[i] = cb.call(thisArg, this[i], i, this);
  return out;
};

Array.prototype.myReduce = function (cb, ...init) {
  let i = 0, acc;
  if (init.length) acc = init[0];
  else {
    while (i < this.length && !(i in this)) i++;
    if (i >= this.length) throw new TypeError("Reduce of empty array with no initial value");
    acc = this[i++];
  }
  for (; i < this.length; i++) if (i in this) acc = cb(acc, this[i], i, this);
  return acc;
};

const flatten = (arr, depth = 1) =>
  depth > 0 ? arr.reduce((a, x) => a.concat(Array.isArray(x) ? flatten(x, depth - 1) : x), []) : arr.slice();
```

Also be ready for: `new` operator (create object from `Fn.prototype`, call with `this`, return the object unless the constructor returned an object), `instanceof` (walk the prototype chain comparing to `Ctor.prototype`), `Object.create`, `Array.isArray`, `Function.prototype.toString` caveats. See [[prototypes-classes]].

### 8. Other frequent small questions

- **once(fn)**: call at most once, return the first result.
- **sleep(ms)**: `new Promise((r) => setTimeout(r, ms))`.
- **retry(fn, n, delay)**: loop with `await`, exponential backoff and jitter.
- **promisify** a callback API: wrap in a promise, callback `(err, data)`.
- **LRU cache**: `Map` keeps insertion order; on `get`, delete and re-set; on `set` when full, delete `map.keys().next().value`. O(1).
- **Flatten / group by / unique / chunk / zip**, **sum(1)(2)(3)**, **deep equal**, **get/set by path** (`"a.b[0].c"`), **sortBy**, **object diff**.
- Output-prediction puzzles: event loop order (`setTimeout` vs `Promise.then` vs `queueMicrotask`; microtasks first), `var` in loops with closures, `this` in arrow vs function, hoisting and temporal dead zone, `==` coercion, `typeof null`, `[] + {}`. See [[browser-event-loop]] and [[js-basics]].

### Comparison: choosing the right tool

| Need | Tool | Note |
| --- | --- | --- |
| Run after the user stops typing | debounce (trailing) | Search, autosave |
| Run at a steady max rate | throttle | Scroll, resize, mousemove |
| Run at most once per frame | `requestAnimationFrame` | Visual updates |
| Copy plain data deeply | `structuredClone` | Not for functions or class instances' prototypes |
| Copy with functions, custom classes | custom clone or library | |
| Wait for everything or fail fast | `Promise.all` | |
| Wait for everything regardless | `Promise.allSettled` | |
| First success wins | `Promise.any` | |
| Timeout | `Promise.race` with timer, or `AbortSignal.timeout` | |

## Example

### 1. Testing debounce and throttle

```js
const log = [];
const d = debounce((x) => log.push("d" + x), 100);
d(1); d(2); d(3);                 // only the last call survives
setTimeout(() => console.log(log), 150); // ["d3"]

const t = throttle((x) => log.push("t" + x), 100);
t(1); t(2); t(3);                 // t1 runs now, t3 runs at ~100 ms (trailing)
```

### 2. Using the Promise combinators

```js
const wait = (ms, v, fail) => new Promise((res, rej) => setTimeout(() => (fail ? rej(v) : res(v)), ms));

await promiseAll([wait(30, "a"), 2, wait(10, "c")]);        // ["a", 2, "c"]  (order of input)
await promiseAll([wait(30, "a"), wait(10, "boom", true)]).catch((e) => e); // "boom"
await promiseAllSettled([wait(10, 1), wait(5, "x", true)]);
// [{status:"fulfilled",value:1},{status:"rejected",reason:"x"}]
await promiseAny([wait(20, "slow"), wait(5, "fast")]);       // "fast"
```

### 3. Event emitter, curry and memoize together

```js
const bus = new EventEmitter();
const off = bus.on("price", (p) => console.log("price", p));
bus.once("price", (p) => console.log("first only", p));
bus.emit("price", 10);  // price 10 / first only 10
bus.emit("price", 11);  // price 11
off();

let calls = 0;
const slowSquare = (n) => { calls++; return n * n; };
const fast = memoize(slowSquare);
fast(9); fast(9);
console.log(calls); // 1
```

## Pitfalls

- Debounce or throttle created inside a component render: a new timer per render means no debouncing. Create once (`useRef`/`useMemo`) or outside.
- Losing `this`: arrow functions as the returned wrapper break methods; use a regular function and `fn.apply(this, args)`.
- `JSON.parse(JSON.stringify(x))` as "deep clone" in an interview without naming its losses.
- Cloning without cycle handling (stack overflow on circular structures) or recursing into `Date`/`Map` as plain objects.
- `Promise.all` implementations that return results in completion order, not input order, or that do not wrap non-promise values with `Promise.resolve`.
- Memoizing impure functions, using truthiness (`if (cache[key])`) instead of `has`, and unbounded caches.
- Mutating the listener array while emitting in an event emitter.
- Polyfills overwriting native implementations: always feature-detect (`if (!Array.prototype.flat)`).

> **Note:** Interviewers care about the follow-up reasoning more than the first draft: say what edge cases you are skipping and why (for example "ignoring holes in sparse arrays") rather than silently leaving them out.

## Revision questions

<details>
<summary>What is the difference between debounce and throttle, and when would you use each?</summary>

Debounce waits until calls stop for `wait` ms, then runs once (search-as-you-type, autosave, window resize end). Throttle runs at most once per interval while events continue (scroll, mousemove, rate-limited button). Debounce can starve under constant input; throttle guarantees periodic execution.

</details>

<details>
<summary>How would you deep clone an object in modern JavaScript, and what are the limits of each approach?</summary>

`structuredClone` is the default: handles cycles, Dates, Maps, Sets, typed arrays; throws on functions and loses prototypes and class identity. `JSON` round-trip drops `undefined`, functions, symbols, converts Dates to strings, and fails on cycles and BigInt. A hand-written recursive clone with a `WeakMap` for cycles gives full control. Libraries (lodash `cloneDeep`) cover more types.

</details>

<details>
<summary>Implement `Promise.all`. What happens with an empty array, non-promise values, and ordering?</summary>

Return a new promise; for each item wrap with `Promise.resolve`, store its value at its own index, count down remaining, resolve with the array at zero, and reject on the first rejection. An empty array resolves immediately with `[]`; non-promise values are treated as already fulfilled; results are in input order regardless of completion order.

</details>

<details>
<summary>What does `bind` do and how does a polyfill handle `new`?</summary>

`bind` returns a new function with a fixed `this` and preset leading arguments. If the bound function is invoked with `new`, the bound `this` is ignored and a new object is created from the target's prototype. A polyfill checks `this instanceof bound` and links `bound.prototype` to `target.prototype`.

</details>

<details>
<summary>How does memoization work and what are the risks?</summary>

Store results in a cache keyed by arguments and return the cached value on repeat calls. Risks: only valid for pure functions; key serialization cost and collisions; unbounded memory (use LRU, TTL, or `WeakMap` for object keys); caching rejected promises or stale data; and `this`-dependent functions.

</details>

<details>
<summary>What does this print and why: `setTimeout(() => console.log(1)); Promise.resolve().then(() => console.log(2)); console.log(3);`?</summary>

`3`, `2`, `1`. Synchronous code runs first (3), then the microtask queue drains (the promise callback, 2), then the next macrotask (the timer, 1). See [[browser-event-loop]].

</details>

## Related

- [[scope-closures-hoisting]] for the closure mechanics behind debounce and memoize
- [[this-and-functions]] for `call`, `apply`, `bind` and arrow functions
- [[prototypes-classes]] for `new`, `instanceof` and prototype chains in polyfills
- [[async-js]] for promises, async/await and combinators
- [[browser-event-loop]] for ordering questions
- [[dom-and-events]] for where debounce, throttle and emitters are used in the browser
- [[nodejs/event-emitter]] for Node's built-in emitter
- [[dsa/arrays-and-strings]] for algorithmic interview prep alongside these
