---
title: "this, call/apply/bind and arrow functions"
summary: "How JavaScript decides what this is: the four binding rules and their precedence, arrow functions with lexical this, call/apply/bind and method borrowing, every function form, and the bugs that lose this."
parent: null
order: 30
level: intermediate
tags: [javascript, this, functions, arrow-functions]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind
  - https://tc39.es/ecma262/#sec-function-calls
  - https://github.com/getify/You-Dont-Know-JS
---

## TL;DR

In a regular function, **`this`** is not decided by where the function is written but by **how it is called**: as a method (`obj.fn()`), plain (`fn()`), with `new`, or explicitly with `call`/`apply`/`bind`. **Arrow functions** have no `this` of their own; they use the `this` of the enclosing scope. Most `this` bugs come from detaching a method from its object (passing `obj.method` as a callback), and are fixed with an arrow function or `bind`.

## Explained simply

### The problem, before any jargon

You write a method on an object, call it, and it works. Then you pass that same method to `setTimeout` or to a click handler, and suddenly it crashes with "Cannot read properties of undefined", or prints `Hi undefined`. Nothing about the function changed. What changed is the way it was called.

That is the whole secret of `this` in JavaScript. In most languages, a method always knows which object it belongs to. In JavaScript, a regular function does not belong to any object. The value of **`this`** inside it is handed over fresh on every call, and it depends only on **how** the call is written, not on where the function was defined. Once you learn to read the call, `this` stops being mysterious.

### The picture to keep in your head

Think of `this` as a **name tag** that the caller hands to a function at the moment of calling: "for this call, you are working for Ada".

- The place where a function is invoked, and the exact form of that invocation, is the **call-site**. That is where the tag is handed over.
- `user.greet()`: the object to the left of the dot hands over its own tag. This is **implicit binding**, and `this` is `user`.
- `greet()` with nothing before it: nobody hands over a tag. This is **default binding**. In **strict mode** (which modules and classes always use) `this` is `undefined`; in old non-strict "sloppy" scripts it falls back to the global object.
- `greet.call(ada)`: you hand over a tag explicitly. `call` and `apply` both run the function now with the tag you give; `call` takes extra arguments one by one, `apply` takes them as one array. `bind` does not run anything: it returns a new function with the tag permanently stapled on. This is **explicit binding**.
- `new Greeter()`: JavaScript creates a brand-new empty object and hands that over as the tag. This is **`new` binding**.
- An **arrow function** (`() => ...`) never accepts a tag. It uses whatever tag was in effect where it was written, like someone who always uses the name tag of the room they were created in. This is called **lexical `this`**.

When several rules could apply, the order of priority is: `new`, then explicit (`call`/`apply`/`bind`), then implicit (`obj.`), then default. Arrows sit outside the list entirely.

### Step by step: losing and fixing `this`

```js
"use strict";
const user = {
  name: "Ada",
  greet() { return `Hi ${this.name}`; },
};

console.log(user.greet());          // line A
const g = user.greet;
try { g(); } catch (e) { console.log(e.constructor.name); } // line B
const bound = user.greet.bind(user);
console.log(bound());               // line C
console.log(user.greet.call({ name: "Lin" })); // line D
const later = () => user.greet();
console.log(later());               // line E
```

Walk through each call-site:

| Line | Call-site | Rule | `this` | Output |
| --- | --- | --- | --- | --- |
| A | `user.greet()` | Implicit | `user` | `Hi Ada` |
| B | `g()` | Default, strict | `undefined` | `TypeError` (reading `name` of `undefined`) |
| C | `bound()` | Explicit via `bind` | `user` | `Hi Ada` |
| D | `user.greet.call({...})` | Explicit via `call` | `{ name: "Lin" }` | `Hi Lin` |
| E | `later()` runs `user.greet()` | Implicit inside the arrow | `user` | `Hi Ada` |

Key observations:

1. Line B is the classic bug. `const g = user.greet` copies the function only. The object is not part of the copy, so the call-site `g()` has nothing before the dot.
2. `setTimeout(user.greet, 0)` and `[1].forEach(user.greet)` are the same bug in disguise: the timer or array method later calls the function plainly.
3. Line D shows that `call` overrides the object in front of the dot for that call only.
4. Line E is the most common fix in modern code: wrap the call in an arrow so the dot is still there when it finally runs.

### Why arrow functions behave differently

An arrow function has no `this` of its own, so inside a method it sees the method's `this`. That makes arrows ideal for callbacks:

```js
class Timer {
  seconds = 0;
  start() { setInterval(() => { this.seconds++; }, 1000); }
}
```

The arrow was written inside `start`, where `this` is the timer, so it keeps using the timer. A regular `function` in the same place would get default binding and fail.

The flip side: never use an arrow as an object method that needs the object. In `const o = { n: 1, f: () => this.n }`, the arrow was written at the top of the module, where `this` is `undefined`, so `o.f()` does not see `o`. Arrows also cannot be used with `new`, have no `arguments` object (use rest parameters such as `...args`), and ignore attempts to change `this` with `call`, `apply` or `bind`.

### The details of bind worth knowing

- Binding is permanent. `fn.bind(a).bind(b)` still uses `a`.
- `bind` can also pre-fill leading arguments (**partial application**): `intro.bind(p, "Hi")` gives a function where the first argument is always `"Hi"`.
- Each `bind` call returns a new function. So `removeEventListener("click", obj.m.bind(obj))` removes nothing, because it is a different function from the one you added. Keep the bound reference in a variable.
- **Method borrowing** uses explicit binding on purpose: `Array.prototype.map.call(arrayLike, fn)` runs an array method on something that only looks like an array.

### How to spot it

- An error like "Cannot read properties of undefined" inside a method that worked when called directly: the method was detached and called plainly.
- A method passed as `setTimeout(obj.m)`, `arr.map(obj.m)`, `addEventListener("click", this.handle)` or a React `onClick={this.handle}` without `bind` or an arrow.
- An arrow function used as an object method or prototype method that reads `this`.
- Old code with `var self = this;` before a nested function: the pre-arrow workaround.
- In interviews, answer any `this` puzzle with the same routine: is it an arrow? Use the enclosing `this`. Otherwise read the call-site: `new`, then `call`/`apply`/`bind`, then the object before the dot, then default.

## Core idea

### What `this` is

**`this`** is a keyword that evaluates to an object (or any value) supplied to the function when it is called. Unlike variables, it is not looked up lexically in normal functions; each call gets its own `this`. The question to ask is always: **what is the call-site?** (the place and form in which the function is invoked).

### The four binding rules

Applied in this priority order (highest first):

| # | Rule | Call form | `this` is |
| --- | --- | --- | --- |
| 1 | **`new` binding** | `new Fn()` | The newly created object |
| 2 | **Explicit binding** | `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)()` | `obj` |
| 3 | **Implicit binding** | `obj.fn()` | `obj` (the object left of the dot at call time) |
| 4 | **Default binding** | `fn()` | `undefined` in strict mode/modules/classes; `globalThis` in sloppy mode |

```mermaid
flowchart TD
  A["How is the function called?"] --> B{"Arrow function?"}
  B -->|Yes| L["this = enclosing scope's this"]
  B -->|No| C{"Called with new?"}
  C -->|Yes| N["this = new object"]
  C -->|No| D{"call, apply or bind?"}
  D -->|Yes| E["this = given object"]
  D -->|No| F{"Called as obj.method()?"}
  F -->|Yes| G["this = obj"]
  F -->|No| H["this = undefined strict, globalThis sloppy"]
```

```js
"use strict";
function who() { return this; }

const obj = { name: "A", who };
console.log(obj.who() === obj);     // true  (implicit)
console.log(who() === undefined);   // true  (default, strict mode)
console.log(who.call(5));           // 5     (explicit; strict mode keeps primitives as-is)
console.log(new who() instanceof who); // true (new)
```

### Implicit binding and the lost-`this` problem

The binding is decided at call time by the expression form. Extracting a method into a variable removes the object from the call-site:

```js
const user = {
  name: "Ada",
  greet() { return `Hi ${this.name}`; },
};

user.greet();               // "Hi Ada"
const g = user.greet;
g();                        // TypeError in strict mode (this undefined); "Hi undefined" in sloppy browser scripts
setTimeout(user.greet, 0);  // same problem: the timer calls it plain
[1].forEach(user.greet);    // same
(0, user.greet)();          // plain call again: comma expression returns the function only
```

Other call forms keep the dot: `user.greet()`, `user["greet"]()`, `(user.greet)()` (parentheses are fine). Assignments or comma expressions strip it.

### Fixing lost `this`

1. **`bind` once**: `const g = user.greet.bind(user);`
2. **Arrow wrapper**: `setTimeout(() => user.greet(), 0);`
3. **Arrow class field** (see [[prototypes-classes]]): `handle = () => { ... }` creates a per-instance bound function.
4. **Pass the object explicitly** and avoid `this` entirely (function style).

### `call`, `apply`, `bind`

All three are methods on `Function.prototype`.

| Method | Invokes now? | Arguments | Returns |
| --- | --- | --- | --- |
| `fn.call(thisArg, a, b)` | Yes | Listed individually | Result of `fn` |
| `fn.apply(thisArg, [a, b])` | Yes | One array (or array-like) | Result of `fn` |
| `fn.bind(thisArg, a)` | No | Optionally pre-filled (**partial application**) | A new **bound function** |

Mnemonic: **a**pply takes an **a**rray; **c**all takes a **c**omma list; **b**ind **b**inds for **b**ater.

```js
function intro(greeting, punctuation) {
  return `${greeting}, I am ${this.name}${punctuation}`;
}
const p = { name: "Lin" };

intro.call(p, "Hello", "!");      // "Hello, I am Lin!"
intro.apply(p, ["Hello", "!"]);   // same
const hi = intro.bind(p, "Hi");   // partially applied: greeting fixed
hi("?");                          // "Hi, I am Lin?"
```

Properties of a **bound function**: its `this` cannot be changed by later `call`/`apply`/`bind` (binding is permanent), but `new` on a bound function ignores the bound `this` and uses the new object. Its `name` is `"bound intro"`.

### Method borrowing

Because `this` is just a parameter-like value, you can **borrow** methods from one object (or built-in) and run them on another that has the needed shape (array-likes, similar objects):

```js
function sum() {
  // `arguments` is array-like: has indices and length but no array methods
  return Array.prototype.reduce.call(arguments, (a, b) => a + b, 0);
}
sum(1, 2, 3); // 6   (modern code: use rest args instead: (...nums) => nums.reduce(...))

const max = Math.max.apply(null, [3, 9, 2]); // 9 (old way); today: Math.max(...[3, 9, 2])
const arrayLike = { 0: "a", 1: "b", length: 2 };
Array.prototype.map.call(arrayLike, (s) => s.toUpperCase()); // ["A", "B"]
```

### Arrow functions

An **arrow function** `(a, b) => a + b` is a shorter syntax with different semantics:

- **No own `this`**: it captures `this` lexically from the surrounding function or module at creation time. `call`, `apply`, `bind` cannot change it (they can still pass arguments).
- **No own `arguments`** object (use rest parameters), no `super`, no `new.target`.
- **Cannot be used as a constructor** (`new` throws `TypeError`) and has no `prototype`.
- Cannot be a generator.
- Implicit return with a concise body: `x => x * 2`; wrap object literals in parentheses: `() => ({ a: 1 })`.

```js
class Timer {
  seconds = 0;
  start() {
    // arrow keeps `this` pointing at the Timer instance
    setInterval(() => { this.seconds++; }, 1000);
  }
}

const obj = {
  name: "obj",
  regular() { return [1].map(function () { return this; }); },   // `this` lost inside the callback
  arrow()   { return [1].map(() => this); },                     // `this` is obj
};
console.log(obj.arrow()[0] === obj); // true
```

When **not** to use arrows: object methods that need their own `this` (`const o = { n: 1, f: () => this.n }` gives `this` of the outer scope, not `o`), prototype methods, constructors, handlers that use `this` as the event target (`el.addEventListener("click", function () { this === el })`), and dynamic-`this` APIs (jQuery, Mocha).

### The kinds of functions

Enumerating every function form, since each behaves slightly differently:

| Form | Example | Hoisted | `this` | `new`-able | Notes |
| --- | --- | --- | --- | --- | --- |
| **Function declaration** | `function f() {}` | Fully | Dynamic | Yes | Named; hoisted with body |
| **Function expression** | `const f = function () {}` | Variable only | Dynamic | Yes | Can be named for stack traces/recursion |
| **Arrow function** | `const f = () => {}` | Variable only | Lexical | No | No `arguments`, no `prototype` |
| **Method shorthand** | `{ f() {} }` | n/a | Dynamic (object) | No | Has `super` access |
| **Getter / setter** | `{ get x() {} }` | n/a | Dynamic | No | Property access triggers call |
| **Class constructor** | `class A { constructor(){} }` | TDZ | New object | Yes (only) | Cannot be called without `new` |
| **Generator** | `function* g() { yield 1 }` | Like function | Dynamic | No | Returns an iterator |
| **Async function** | `async function f() {}` | Like function | Dynamic | No | Always returns a Promise |
| **Async arrow** | `async () => {}` | Variable only | Lexical | No | Common in callbacks |
| **Async generator** | `async function* g() {}` | Like function | Dynamic | No | `for await ... of` |
| **IIFE** | `(() => { })()` | n/a | Depends | n/a | Runs immediately; see [[scope-closures-hoisting]] |
| **Constructor function (legacy)** | `function Person() { this.n = 1 }` | Fully | New object | Yes | Pre-`class` style, see [[prototypes-classes]] |

Parameters: **default values** (`(a, b = 2) =>`), **rest parameters** (`(...args) =>`), and **destructured parameters** (`({ id, name }) =>`). Functions are **first-class**: you can store them in variables, pass them as arguments (callbacks, **higher-order functions**) and return them (closures).

### `this` in special contexts

| Context | `this` |
| --- | --- |
| Top level of a script (browser) | `window` / `globalThis` |
| Top level of an ES module | `undefined` |
| Top level of a CommonJS file (Node) | `module.exports` |
| Inside a class method | The instance (if called as a method), `undefined` if detached (class bodies are strict) |
| DOM event handler (regular function) | The element the listener is on (`event.currentTarget`) |
| Inside a callback passed to `forEach` etc. | `undefined`/global unless you pass the optional `thisArg` |
| `setTimeout(fn)` regular function | `window` in browsers (sloppy), a `Timeout` object in Node |

## Example

### 1. Fixing a broken callback three ways

```js
class Counter {
  count = 0;
  constructor(button) {
    // Broken: this.onClick is passed detached, so `this` is the button (regular fn) or undefined
    // button.addEventListener("click", this.onClick);

    button.addEventListener("click", this.onClick.bind(this));   // fix 1: bind
    button.addEventListener("click", () => this.onClick());      // fix 2: arrow wrapper
  }
  onClick() { this.count++; console.log(this.count); }
  onClickArrow = () => { this.count++; };                         // fix 3: arrow class field
}
```

### 2. Implement `bind` (a classic interview task)

```js
Function.prototype.myBind = function (thisArg, ...preset) {
  const fn = this;
  return function bound(...later) {
    // if used with `new`, ignore thisArg and use the new object
    const ctx = new.target ? this : thisArg;
    return fn.apply(ctx, [...preset, ...later]);
  };
};

function add(a, b) { return this.base + a + b; }
const add10 = add.myBind({ base: 10 }, 1);
console.log(add10(2)); // 13
```

### 3. Output-order puzzle

```js
const o = {
  v: 1,
  a: function () { return this.v; },
  b: () => this?.v,                 // `this` is the module/global `this`, not o
  c() { return (() => this.v)(); }, // arrow inherits c's this
  d() { return function () { return this?.v; }(); }, // plain call: undefined this
};
console.log(o.a(), o.b(), o.c(), o.d()); // 1 undefined 1 undefined
```

Reason per line: `a` and `c` are called as `o.x()`, so `this` is `o` (and the arrow in `c` inherits it); `b` is an arrow in module scope where `this` is `undefined`; `d`'s inner function is called plainly.

## Pitfalls

- **Passing methods as callbacks** (`setTimeout(obj.m)`, `arr.map(obj.m)`, `onClick={this.handle}`): the object is lost. Bind or wrap in an arrow.
- **Arrow functions as object methods or prototype methods.** `this` is the outer scope, not the object. Use method shorthand.
- **Arrow functions as constructors or when you need `arguments`.** Both fail; use `function`/`class` or rest parameters.
- **Expecting `bind` to be re-bindable.** `fn.bind(a).bind(b)` still uses `a`. Also `bind` returns a new function each time, so `removeEventListener(type, obj.m.bind(obj))` never removes anything; keep the reference.
- **Arrow class fields vs prototype methods.** Arrow fields create one function per instance (memory cost, cannot be overridden by `super.method()` calls, harder to spy on) but are convenient for handlers. Prototype methods are shared.
- **Nested regular functions inside methods** (old `var self = this` hack). Prefer arrows.
- **`this` in strict vs sloppy mode.** Default binding gives `globalThis` in sloppy mode, which silently creates globals (`this.x = 1`). Modules and classes are always strict.
- **`apply` with huge arrays.** `Math.max.apply(null, bigArray)` or spread can exceed the argument limit (engine-specific, tens of thousands to hundreds of thousands); use `reduce`.

> **Note:** The interview algorithm: (1) is it an arrow? take the enclosing `this`. (2) Otherwise inspect the call-site: `new`, then `call/apply/bind`, then `obj.`, then default. Say it out loud and you will rarely get a `this` question wrong.

## Revision questions

<details>
<summary>How is `this` determined in JavaScript? List the binding rules and their precedence.</summary>

By the call-site, not the definition site (except arrows). Precedence: `new` binding, explicit binding (`call`/`apply`/`bind`), implicit binding (`obj.method()`), then default binding (`undefined` in strict mode, `globalThis` in sloppy mode). Arrow functions skip all four and use the enclosing scope's `this`.

</details>

<details>
<summary>What is the difference between `call`, `apply` and `bind`?</summary>

`call` and `apply` invoke the function immediately with a given `this`; `call` takes arguments one by one, `apply` takes an array. `bind` does not invoke; it returns a new function with `this` (and optionally leading arguments) permanently fixed.

</details>

<details>
<summary>Why does `const f = obj.method; f()` lose `this`, and what are the fixes?</summary>

The call-site is now a plain call with no object before the dot, so default binding applies. Fix with `obj.method.bind(obj)`, wrap in an arrow `() => obj.method()`, define the method as an arrow class field, or call it as `obj.method()`.

</details>

<details>
<summary>How do arrow functions differ from regular functions?</summary>

Arrows have lexical `this` (and `arguments`, `super`, `new.target`), cannot be used with `new`, have no `prototype`, cannot be generators, and ignore `call`/`apply`/`bind` for `this`. They are best for callbacks and short functions; avoid them for object methods and constructors.

</details>

<details>
<summary>What is method borrowing? Give an example.</summary>

Using a method from one object on another by setting `this` with `call`/`apply`, for example `Array.prototype.slice.call(arguments)` to convert an array-like into an array, or `Array.prototype.map.call("abc", fn)`. Modern code often prefers `Array.from` or spread.

</details>

<details>
<summary>What does `new` do step by step?</summary>

It creates an empty object whose prototype is `Fn.prototype`, calls `Fn` with `this` set to that object, and returns the object unless the function returns another object explicitly. A `new` call on a bound function ignores the bound `this`.

</details>

## Related

- [[scope-closures-hoisting]] for lexical scope, which arrow `this` mirrors
- [[prototypes-classes]] for constructors, `new`, `super` and class fields
- [[js-basics]] for primitives and strict-mode basics
- [[async-js]] for async functions and callbacks
- [[objects-arrays-es]] for destructured parameters and higher-order array methods
- [[react/react-fundamentals]] for event handlers and `this` in class components
- [[js-interview-questions]] for more `this` puzzles
