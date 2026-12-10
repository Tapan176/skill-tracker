---
title: "Scope, hoisting and closures"
summary: "How JavaScript resolves variable names: lexical scope types, hoisting and the temporal dead zone, closures and what they capture, practical uses (privacy, memoization, currying), the classic loop bug, and the module pattern."
parent: null
order: 20
level: intermediate
tags: [javascript, scope, closures, hoisting]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures
  - https://developer.mozilla.org/en-US/docs/Glossary/Hoisting
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let
  - https://tc39.es/ecma262/#sec-executable-code-and-execution-contexts
  - https://github.com/getify/You-Dont-Know-JS
---

## TL;DR

**Scope** decides which variables a piece of code can see; JavaScript uses **lexical scope**, meaning visibility is fixed by where code is written, not where it is called. **Hoisting** means declarations are registered before code runs: `var` starts as `undefined`, `let`/`const` exist but are unusable until declared (the **temporal dead zone**), and function declarations are fully available. A **closure** is a function that keeps access to the variables of the scope where it was created, even after that scope has finished.

## Explained simply

### The problem, before any jargon

Every time your code mentions a name like `count` or `user`, JavaScript has to answer one question: which `count`? A program can have dozens of variables with the same name in different functions. The rules that decide which one a line of code means are what this topic is about.

Three everyday puzzles come from these rules:

- A function keeps "remembering" a variable from a function that already finished running. How?
- You can call a function on line 1 that is defined on line 50, but reading a `let` variable one line too early crashes. Why the difference?
- A loop that schedules three timers prints `3 3 3` instead of `0 1 2`.

Once you have the right mental picture, all three stop being surprising.

### The picture to keep in your head

Imagine a building where each function is a room, and each room has a **notice board** listing the variables declared inside it.

- **Scope** is the set of names a piece of code can see. When code reads a name, it checks its own room's board first. If the name is not there, it steps out into the room that surrounds it and checks that board, and so on, out to the building's lobby (the **global scope**). This ordered walk outward is the **scope chain**.
- Which room surrounds which is fixed by the building plan: where the code is **written**, not who calls it. That is **lexical scope** ("lexical" just means "based on the source text").
- Curly braces `{ }` in an `if` or `for` make a small cubicle inside a room: a **block scope**. `let` and `const` names are pinned to the cubicle's board. Older `var` names ignore cubicles and go on the whole room's board (**function scope**).
- If an inner board uses a name that an outer board also uses, the inner one hides the outer one inside that room. That is **shadowing**.
- Before the room opens for business, a manager walks in and writes every declared name on the board. That pre-registration is **hoisting**. Nothing in your code physically moves. For `var` names, the board says "empty" (`undefined`). For function declarations, the whole function is pinned up already, so it can be called early. For `let` and `const`, the space is reserved but sealed until execution reaches the line that declares them. The sealed period is the **temporal dead zone** (TDZ); reading the name then throws a `ReferenceError`.
- Now suppose a room hands you a key card (it returns an inner function) and then the room is closed (the outer function returns). The key card still opens that room's notice board. The function plus the board it can still reach is a **closure**. Build a second room from the same blueprint (call the outer function again) and you get a separate board with separate values.

### Step by step: tracing a closure

```js
let greeting = "hi";
function makeGreeter(name) {
  let count = 0;
  return function () {
    count++;
    return greeting + " " + name + " #" + count;
  };
}
const greetAna = makeGreeter("Ana");
const greetBo = makeGreeter("Bo");
console.log(greetAna());
console.log(greetAna());
console.log(greetBo());
greeting = "hello";
console.log(greetAna());
```

1. `makeGreeter("Ana")` runs. It creates a board with `name = "Ana"` and `count = 0`, returns the inner function, and finishes. The inner function keeps a link to that board. Call this board A.
2. `makeGreeter("Bo")` runs again and creates a **new** board B with `name = "Bo"`, `count = 0`.
3. Now trace the calls:

| Call | Board used | `count` after | `greeting` (from lobby) | Prints |
| --- | --- | --- | --- | --- |
| `greetAna()` | A | 1 | `"hi"` | `hi Ana #1` |
| `greetAna()` | A | 2 | `"hi"` | `hi Ana #2` |
| `greetBo()` | B | 1 | `"hi"` | `hi Bo #1` |
| (set `greeting = "hello"`) | | | `"hello"` | |
| `greetAna()` | A | 3 | `"hello"` | `hello Ana #3` |

4. Notice two things. Ana's and Bo's counts are independent, because each call to `makeGreeter` built its own board. And the last line shows `hello`, not `hi`: the inner function does not store a copy of `greeting`, it looks up the live variable each time.

That second point is the one sentence to remember: **closures capture variables, not values.**

### The loop that prints 3 3 3

```js
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
```

`setTimeout` runs its function later, after the loop has completely finished. With `var`, there is only one `i` on the whole function's board. All three timer functions close over that same `i`, and by the time they run it has reached 3. Output: `3 3 3`.

Change `var` to `let` and the output becomes `0 1 2`. A `let` in a `for` loop's header gets a fresh cubicle (a new binding) for every pass, so each timer function closes over its own `i`.

### Hoisting in one small example

```js
console.log(a);      // undefined: a is registered but not yet assigned
var a = 5;

console.log(f());    // "ok": function declarations are hoisted with their body
function f() { return "ok"; }

console.log(b);      // ReferenceError: b is in the temporal dead zone
let b = 1;
```

The TDZ exists on purpose. With `var`, a typo or ordering mistake silently gave you `undefined` and a confusing bug much later. With `let` and `const`, you get an immediate, clear error at the line that is wrong.

### What closures are used for

Because a closure keeps a private board alive, it is a natural way to give a function its own memory:

- **Private state**: a counter or bank balance that only the returned functions can change.
- **Factories**: `multiplyBy(2)` returns a function that remembers `2`.
- **Caches** (memoization): keep a `Map` of earlier results between calls.
- **Once, debounce and throttle** helpers: keep a flag or a timer id between calls.
- **Event handlers** that remember which item they belong to.

One cost: whatever a long-lived closure can reach stays in memory. An event listener that is never removed keeps its board, and anything large on it, alive.

### How to spot it

- A function defined inside another function and returned, stored, or passed as a callback: that is a closure, and it will see later changes to the outer variables.
- Output like `3 3 3` from a loop with callbacks: look for `var` in the loop header.
- `ReferenceError: Cannot access 'x' before initialization`: you read a `let`, `const` or `class` inside its temporal dead zone.
- A value that is `undefined` even though it is assigned further down: a `var` was hoisted without its value.
- In React, a callback showing an old state value: a "stale closure" holding variables from an earlier render.

## Core idea

### Scope types

**Scope** is the region of code where a name is visible. JavaScript has these kinds:

| Scope | Created by | Holds |
| --- | --- | --- |
| **Global** | The top level of a classic script (also `globalThis`) | `var` and function declarations become properties of `window`/`globalThis` in scripts, but not in modules |
| **Module** | A file loaded as an ES module | Top-level names are private to the file |
| **Function** | Every function call | Parameters, `var`, inner functions, `let`/`const` in the body |
| **Block** | `{ }` in `if`, `for`, `while`, bare blocks, `switch`, `try/catch` | `let`, `const`, `class`, and function declarations (in strict mode) |
| **Catch** | `catch (e)` | The error binding |
| **Eval / `with`** | Legacy, avoid | |

`var` ignores block boundaries and is scoped to the nearest function; `let` and `const` respect blocks.

```js
function demo() {
  if (true) {
    var a = 1;   // function-scoped: leaks out of the block
    let b = 2;   // block-scoped
    const c = 3; // block-scoped
  }
  console.log(a);          // 1
  console.log(typeof b);   // "undefined" (b is not visible here)
}
```

### The scope chain (lexical scoping)

When code references a name, the engine looks in the current scope; if absent, in the enclosing scope, and so on up to global. This ordered list is the **scope chain**. Because scopes nest according to the source text, this is called **lexical** (or static) scoping. A function remembers its birthplace via an internal reference (the `[[Environment]]` slot), not its caller.

```mermaid
flowchart TB
  G["Global scope: x = 'global'"]
  F["outer() scope: y = 'outer'"]
  I["inner() scope: z = 'inner'"]
  I -->|"not found, look up"| F
  F -->|"not found, look up"| G
```

```js
const x = "global";
function outer() {
  const y = "outer";
  function inner() {
    const z = "inner";
    console.log(x, y, z); // all three resolve through the chain
  }
  inner();
}
outer(); // global outer inner
```

**Shadowing** happens when an inner scope declares a name that already exists outside: the inner one hides the outer within its region. `let` cannot be redeclared in the same scope, but it can shadow an outer one. Illegal shadowing: `let x; { var x; }` is a syntax error because `var` would hoist into the same scope as `let`.

### Execution contexts, briefly

When a function runs, the engine creates an **execution context** holding an **environment record** (the variables), a reference to the outer environment (the chain), and the value of `this` (see [[this-and-functions]]). Contexts stack up on the **call stack**. Code runs in two phases per context: a **creation phase** (declarations are registered; this is what we call hoisting) and an **execution phase** (statements run line by line).

### Hoisting

**Hoisting** is the observable effect of the creation phase: declarations are processed before any statement runs. Nothing is physically moved; the engine just already knows the names.

| Declaration | Hoisted? | Value before its line |
| --- | --- | --- |
| `var x` | Yes (to top of function) | `undefined` (assignment is not hoisted) |
| `let x` / `const x` | Yes (to top of block) | Unusable: **TDZ** `ReferenceError` |
| `function f(){}` declaration | Yes, with its body | Callable anywhere in its scope |
| `var f = function(){}` / arrow | The `var` is hoisted, not the function | `undefined`, so calling gives `TypeError: f is not a function` |
| `class C {}` | Yes, but in TDZ | `ReferenceError` |
| `import` | Hoisted to top of module | Available before the line (bindings are live) |

```js
console.log(a); // undefined  (var hoisted, not assigned)
var a = 5;

console.log(typeof f);  // "function"
function f() {}

console.log(typeof g);  // "undefined"
var g = () => {};
// g();  // would be TypeError if called above the assignment

// console.log(b);       // ReferenceError: Cannot access 'b' before initialization
let b = 1;
```

### The temporal dead zone (TDZ)

The **temporal dead zone** is the time between entering a scope and reaching the `let`/`const`/`class` declaration, during which the binding exists but cannot be accessed. "Temporal" because it depends on time (execution order), not position in text:

```js
function show() {
  console.log(value); // fine at call time if value is initialised by then
}
let value = 10;
show(); // 10

{
  // value2 is in TDZ here
  // typeof value2 -> ReferenceError (typeof is not safe in the TDZ)
  let value2 = 1;
}
```

The TDZ exists to catch use-before-define bugs that `var` silently turned into `undefined`. Note that `let x = x;` throws because the inner `x` is in the TDZ on the right-hand side.

### Closures

A **closure** is the combination of a function and the lexical environment it was created in. Every function in JavaScript is a closure; the term matters when a function **outlives** the scope it was defined in and still reads or writes that scope's variables.

```js
function makeCounter() {
  let count = 0;            // lives on after makeCounter returns
  return () => ++count;     // the arrow keeps a reference to count
}
const a = makeCounter();
const b = makeCounter();
console.log(a(), a(), b()); // 1 2 1  (each call to makeCounter has its own count)
```

Two key facts: closures capture **variables**, not values (the function sees later changes), and each invocation of the outer function creates a **fresh** environment.

```mermaid
flowchart LR
  A["a: arrow fn"] --> E1["Env 1: count = 2"]
  B["b: arrow fn"] --> E2["Env 2: count = 1"]
  E1 --> G["Global scope"]
  E2 --> G
```

Memory: a captured environment stays alive as long as any closure references it. Engines optimise by keeping only variables actually used by inner functions, but a closure holding a large object (a DOM node, a big array) can leak memory until the closure is released (for example an event listener never removed).

### Practical uses

1. **Data privacy / encapsulation.** Variables only the closure can touch:

```js
function createAccount(initial) {
  let balance = initial;        // not reachable from outside
  return {
    deposit(n) { balance += n; return balance; },
    get balance() { return balance; },
  };
}
```

(Modern code often uses `#private` class fields; see [[prototypes-classes]].)

2. **Function factories / partial application / currying.**

```js
const multiplyBy = (k) => (n) => n * k;
const double = multiplyBy(2);
double(21); // 42
```

3. **Memoization**: cache results in a closed-over `Map`.

```js
function memoize(fn) {
  const cache = new Map();
  return (arg) => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
}
```

4. **Callbacks and event handlers** that remember context (`button.onclick = () => log(id)`).
5. **Once / debounce / throttle** wrappers that keep a timer id or a flag between calls.
6. **React hooks** rely on closures; stale-closure bugs are a classic issue (see [[react/react-effects]]).

### The classic loop pitfall

```js
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
// 3 3 3
```

`var i` is a single function-scoped variable. All three callbacks close over the **same** `i`, which is `3` when the timers finally fire. Fixes:

```js
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i), 0); // 0 1 2
// `let` in a for-head creates a new binding per iteration (the spec copies it each loop).

for (var j = 0; j < 3; j++) {
  ((j) => setTimeout(() => console.log(j), 0))(j); // IIFE gives each iteration its own j
}
```

### IIFE and the module pattern

An **IIFE** (immediately invoked function expression) creates a scope and runs at once. Before ES modules, it was the way to avoid polluting the global scope and to build **modules** with private state:

```js
const Counter = (function () {
  let count = 0;                 // private
  function changeBy(n) { count += n; }
  return {                       // public API ("revealing module")
    increment() { changeBy(1); },
    value() { return count; },
  };
})();

Counter.increment();
Counter.value(); // 1
```

Today ES modules give file-level privacy for free (see [[js-modules-tooling]]); IIFEs still show up in bundler output and in tricks like `(async () => { ... })()` for top-level await in old scripts.

### Closure-related patterns compared

| Pattern | What it does | Closure holds |
| --- | --- | --- |
| Counter / generator | Stateful function | A mutable variable |
| Factory | Pre-configure behaviour | The config argument |
| Memoize | Cache results | A `Map` |
| Once | Run only first time | A boolean flag and the result |
| Debounce | Delay until quiet | A timer id |
| Module (IIFE) | Namespace plus private state | Private variables and helpers |
| Event handler | Remember context | Loop variable, props, state |

## Example

### 1. Output-order puzzle

```js
var x = 1;
function outer() {
  console.log(x); // ?
  var x = 2;
  console.log(x); // ?
}
outer();
// undefined
// 2
```

Inside `outer`, `var x` is hoisted to the top of the function, shadowing the global `x`; at the first log it exists but is `undefined`.

### 2. Once and debounce built from closures

```js
function once(fn) {
  let called = false, result;
  return function (...args) {
    if (!called) { called = true; result = fn.apply(this, args); }
    return result;
  };
}

function debounce(fn, ms) {
  let timer;                         // shared across calls
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

const init = once(() => { console.log("init"); return 42; });
init(); init();           // logs "init" only once; both return 42
const onType = debounce((q) => console.log("search", q), 300);
onType("a"); onType("ab"); onType("abc"); // after 300 ms: "search abc" once
```

### 3. Stale closure

```js
function createLogger() {
  let level = "info";
  const log = () => console.log(level);   // reads the variable at call time
  const setLevel = (l) => { level = l; };
  return { log, setLevel };
}
const l = createLogger();
l.setLevel("debug");
l.log(); // "debug"  (closure sees the updated variable)

function snapshot(level) {
  return () => console.log(level);        // `level` is a parameter: a copy of the value
}
let current = "info";
const s = snapshot(current);
current = "debug";
s(); // "info"  (the parameter was a copy; the outer variable is unrelated)
```

## Pitfalls

- **`var` in loops with async callbacks.** All callbacks share one binding; use `let`, or `forEach`/`map` (each call gets its own parameter).
- **Assuming `let`/`const` are not hoisted.** They are hoisted but in the TDZ; this is why shadowing an outer variable with a later `let` makes an earlier reference throw rather than read the outer value.
- **Function declarations in blocks.** In sloppy mode their hoisting is inconsistent across engines (Annex B semantics); in strict mode and modules they are block-scoped. Use `const f = () => {}` inside blocks.
- **Accidental globals.** Assigning to an undeclared name in sloppy mode creates a global (`total = 5`). Strict mode (`"use strict"`, automatic in modules and classes) throws `ReferenceError`.
- **Memory leaks via closures.** A long-lived callback (event listener, interval, cache) that captures a big object keeps it alive. Remove listeners, clear intervals, and avoid capturing more than needed.
- **Stale closures in React.** A callback created in an earlier render closes over that render's state. Use functional updates, refs or correct dependency arrays (see [[react/react-effects]]).
- **Confusing scope with `this`.** Scope is lexical and decided by source position; `this` is decided by how a function is called (except in arrow functions). See [[this-and-functions]].
- **Using `typeof` as a TDZ guard.** `typeof x` is only safe for undeclared variables, not for variables in the TDZ.

> **Note:** "Closures capture variables, not values" is the one sentence that explains the loop bug, stale-state bugs and counters. When asked to explain a closure, give the definition, a counter example, and name the loop pitfall.

## Revision questions

<details>
<summary>What is a closure, and how would you explain it with an example?</summary>

A closure is a function bundled with references to the variables of the lexical scope where it was created, so it can use them after that scope has returned. Example: `makeCounter` returns a function that increments a private `count`; each call to `makeCounter` creates a new `count` captured by its own returned function.

</details>

<details>
<summary>What does hoisting do for `var`, `let`, `const`, function declarations and function expressions?</summary>

All declarations are registered at scope creation. `var` is initialised to `undefined`; `let`/`const`/`class` are in the temporal dead zone and throw `ReferenceError` if read early; function declarations are initialised with their body; for function expressions or arrows assigned to `var`, only the variable is hoisted (as `undefined`), so calling early is a `TypeError`.

</details>

<details>
<summary>Why does `for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))` print 3 3 3, and how do you fix it?</summary>

There is one function-scoped `i`, and the callbacks run after the loop ends when `i` is 3. Declare it with `let` (a fresh binding per iteration), or wrap the body in an IIFE, or pass the value as an argument (for example `setTimeout(console.log, 0, i)`).

</details>

<details>
<summary>What is the temporal dead zone and why does it exist?</summary>

It is the period from entering a scope until a `let`, `const` or `class` binding is initialised; accessing the name there throws a `ReferenceError`. It exists to catch use-before-declaration bugs that `var` hid as `undefined`, and to make `const` semantics consistent.

</details>

<details>
<summary>What is the difference between lexical scope and dynamic scope? Which does JavaScript use?</summary>

Lexical scope resolves names by where functions are written in the source; dynamic scope would resolve them by the call stack at runtime. JavaScript variables use lexical scope. `this` is the dynamic-looking exception, determined by call-site (except in arrow functions, which use lexical `this`).

</details>

<details>
<summary>How can closures cause memory leaks, and how do you avoid them?</summary>

A closure keeps its captured environment reachable as long as the closure itself is reachable, for example via a registered event listener, interval or cache. If it captures a large object or DOM node you no longer need, that memory is retained. Remove listeners, clear timers, null out references, or restructure so the closure captures only what it needs.

</details>

## Related

- [[js-basics]] for `var`/`let`/`const` basics and types
- [[this-and-functions]] for `this`, arrow functions and call/apply/bind
- [[prototypes-classes]] for private fields as an alternative to closure privacy
- [[js-modules-tooling]] for ES modules replacing the module pattern
- [[browser-event-loop]] for why timer callbacks run after the loop
- [[react/react-effects]] for stale closures in hooks
- [[js-interview-questions]] for more scope and closure puzzles
