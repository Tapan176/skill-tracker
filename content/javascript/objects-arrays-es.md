---
title: "Modern objects and arrays"
summary: "Everyday modern JavaScript for data: destructuring, spread and rest, array methods like map/filter/reduce, immutable updates, structuredClone, Map, Set, WeakMap, WeakSet, optional chaining and nullish coalescing."
parent: null
order: 50
level: beginner
tags: [javascript, arrays, objects, es6]
updated: 2026-12-08
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining
  - https://tc39.es/ecma262/
---

## TL;DR

Modern JavaScript gives you compact tools to read, transform and copy data: **destructuring** to unpack, **spread/rest** to copy and gather, array methods (`map`, `filter`, `reduce`, `find`, `flatMap`, `toSorted`) to transform without loops, `structuredClone` for deep copies, `Map`/`Set` for real dictionaries and unique collections, and `?.` / `??` for safe access. Most React and Redux code relies on writing updates **immutably** (new object instead of mutating the old one).

## Core idea

### Destructuring

**Destructuring** pulls values out of arrays and objects into variables in one statement.

```js
const [first, , third = 0, ...others] = [10, 20, undefined, 40, 50];
// first = 10, third = 0 (default used because the value was undefined), others = [40, 50]

const { id, name: userName, address: { city } = {}, ...rest } = user;
// renames name to userName, reads nested city with a default object, collects remaining keys in rest
```

Rules worth memorising:

- Defaults apply only for `undefined`, not `null`, `0` or `""`.
- Object patterns match by key name; array patterns match by position (and work with any iterable: strings, Maps, Sets, generators).
- Computed keys are allowed: `const { [key]: value } = obj`.
- Function parameters can destructure: `function f({ a, b = 2 } = {})`. The `= {}` prevents a `TypeError` when called with no argument.
- Swap without a temp: `[a, b] = [b, a]`.
- An object pattern at statement start needs parentheses: `({ a } = obj);`.

### Spread and rest

The same `...` token does two opposite jobs depending on position:

- **Spread** (in an expression) expands an iterable or object: `[...a, ...b]`, `{ ...defaults, ...overrides }`, `Math.max(...nums)`.
- **Rest** (in a pattern or parameter list) gathers the remainder: `function f(a, ...args)`, `const [h, ...t] = list`.

Spread makes a **shallow copy**: nested objects are still shared. Later keys win in object spread (`{ ...a, ...b }` lets `b` override `a`). Object spread copies own enumerable properties only, skips the prototype, and `undefined`/`null` operands are ignored.

### Array methods

Know these by category. Most **non-mutating** methods return a new array; a few **mutating** ones change the original.

| Category | Methods | Returns | Mutates? |
| --- | --- | --- | --- |
| Transform | `map`, `flatMap`, `flat` | New array | No |
| Filter / search | `filter`, `find`, `findLast`, `findIndex`, `findLastIndex`, `indexOf`, `includes`, `some`, `every`, `at` | New array / element / index / boolean | No |
| Aggregate | `reduce`, `reduceRight` | Any single value | No |
| Slice and combine | `slice`, `concat`, `join`, `with` (ES2023) | New array / string | No |
| Sort and reverse (copy) | `toSorted`, `toReversed`, `toSpliced` (ES2023) | New array | No |
| Sort and reverse (in place) | `sort`, `reverse`, `splice`, `fill`, `copyWithin` | Same array | Yes |
| Stack / queue | `push`, `pop`, `shift`, `unshift` | Length / element | Yes |
| Create | `Array.from`, `Array.of`, `Array.fromAsync` (recent engines; check support) | New array | No |
| Group | `Object.groupBy`, `Map.groupBy` (ES2024) | Object / Map of arrays | No |

#### map, filter, reduce

- `map(fn)` returns an array of the same length with each element transformed.
- `filter(fn)` keeps elements for which `fn` returns a truthy value.
- `reduce(fn, initial)` folds the array into one value. Always pass an initial value: without it, an empty array throws `TypeError`, and the first element is used as the accumulator, which silently changes types.
- `flatMap` is `map` followed by a one-level `flat`, useful for "zero or many outputs per input".

`sort()` pitfalls: with no comparator it sorts as **strings** (`[10, 9, 1].sort()` gives `[1, 10, 9]`). Use `(a, b) => a - b` for numbers. Sorting is stable since ES2019.

#### Iteration styles

| Style | Good for | Notes |
| --- | --- | --- |
| `for` loop | Performance-critical, early `break` | Index management by hand |
| `for...of` | Any iterable, `break`/`continue`, `await` inside | Values, not indexes (`arr.entries()` for both) |
| `forEach` | Side effects | Cannot `break`; ignores `await` (does not wait) |
| `for...in` | Enumerating object keys | Includes inherited keys; do not use on arrays |
| `map`/`filter`/`reduce` | Pure data pipelines | Allocate new arrays |

### Immutability

An **immutable update** creates a new value instead of changing the old one. Benefits: predictable code, cheap change detection (compare references with `===`, as React and Redux do), easy undo, no accidental shared-state bugs.

```js
const state = { user: { name: "Asha", tags: ["a"] }, count: 1 };

const next = {
  ...state,                                  // copy top level
  count: state.count + 1,                    // change one field
  user: { ...state.user, tags: [...state.user.tags, "b"] },  // copy each level on the path
};
```

Only the path you change is copied; untouched branches are shared (**structural sharing**). Tools: `Object.freeze` (shallow, runtime), TypeScript `readonly`/`as const` (compile time), libraries such as Immer (write "mutating" code on a draft, get a new immutable result).

### Copying: shallow versus deep

| Technique | Depth | Handles | Fails / loses |
| --- | --- | --- | --- |
| `{ ...o }`, `[...a]`, `Object.assign({}, o)`, `a.slice()` | Shallow | Own enumerable props | Nested objects shared |
| `JSON.parse(JSON.stringify(x))` | Deep | Plain data | Drops `undefined`, functions, symbols; `Date` becomes string; `Map`/`Set` become `{}`; throws on cycles and `BigInt` |
| `structuredClone(x)` (Node 17+, all modern browsers) | Deep | `Date`, `Map`, `Set`, `RegExp`, typed arrays, `Error`, cycles | Throws `DataCloneError` on functions and DOM nodes; drops prototypes and class identity; ignores getters (reads values) |
| Library clone (`lodash.cloneDeep`) | Deep | Many types | Dependency; semantics differ |

### Map, Set, WeakMap, WeakSet

Plain objects work as dictionaries but have traps: keys are strings or symbols only, inherited keys like `constructor`, and no cheap size. The collection types fix this.

| Type | What it stores | Key facts | Use when |
| --- | --- | --- | --- |
| `Map` | Key-value pairs, any key type | Insertion-ordered, `size`, `get/set/has/delete`, iterable, keys compared with SameValueZero (`NaN` equals `NaN`) | Dictionaries with non-string keys, frequent add/remove, counting, caches |
| `Set` | Unique values | Insertion-ordered, `add/has/delete`, `size`; set operations `union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf` shipped in current engines (ES2025) | Deduplication, membership tests |
| `WeakMap` | Object keys to values | Keys held **weakly**: if nothing else references the key, it can be garbage collected; not iterable, no `size` | Private data per object, metadata caches without leaks |
| `WeakSet` | Objects | Weakly held, not iterable | Tagging "already seen" objects |
| `WeakRef` / `FinalizationRegistry` | Weak pointer / cleanup callback | Non-deterministic; avoid unless necessary | Rare cache scenarios |
| Plain object | String/symbol keys | JSON-friendly, literal syntax | Fixed-shape records |

`Map` iteration order is insertion order; plain object order puts integer-like keys first in ascending order, then strings in insertion order.

### Optional chaining and nullish coalescing

- `a?.b`, `a?.[k]`, `a?.()` short-circuit to `undefined` if `a` is `null` or `undefined` (not for `0` or `""`), skipping the rest of the chain.
- `a ?? b` returns `b` only when `a` is `null` or `undefined`. Unlike `a || b`, it keeps `0`, `""` and `false`.
- Logical assignment (ES2021): `a ??= 5` assigns only if `a` is nullish; `a ||= 5` if falsy; `a &&= 5` if truthy.
- Mixing `??` with `||` or `&&` without parentheses is a syntax error.

```mermaid
flowchart TD
  A["value"] --> B{"null or undefined?"}
  B -- yes --> C["use fallback with ??"]
  B -- no --> D["keep value even if 0 or empty string"]
```

### Other handy modern features

- `Object.entries`/`fromEntries`, `Object.assign`, `Object.freeze`, `Object.groupBy`.
- `Array.prototype.at(-1)` for the last element.
- Shorthand properties and methods, computed keys: `{ [key]: value, method() {} }`.
- Template literals, tagged templates, numeric separators (`1_000_000`), `BigInt`.
- Iterator helpers (ES2025: `iterator.map().filter().take().toArray()`) shipped in recent engines; check browser support before relying on them in front-end code.

## Explained simply

Imagine a box of labelled items (an object) and a numbered shelf (an array). Destructuring is unpacking: "give me the item labelled `city` and the first two things on the shelf". Spread is photocopying the contents of one box into another; rest is sweeping up whatever is left over. A shallow copy photocopies the top-level list, but nested boxes are still the original boxes, so editing them changes both. A deep copy rebuilds every nested box too.

`Map` is a proper phone book that accepts anything as a "name", while an object is a phone book that only accepts text and comes with a few pre-printed pages (inherited keys). `WeakMap` is a sticky-note board where the note disappears automatically when its subject is thrown away.

## Example

### 1. A data pipeline

```js
const orders = [
  { id: 1, user: "asha", total: 40, status: "paid" },
  { id: 2, user: "ravi", total: 15, status: "refunded" },
  { id: 3, user: "asha", total: 25, status: "paid" },
];

const revenueByUser = orders
  .filter(({ status }) => status === "paid")
  .reduce((acc, { user, total }) => {
    acc[user] = (acc[user] ?? 0) + total;     // ?? starts the total at 0
    return acc;
  }, {});

console.log(revenueByUser);                  // { asha: 65 }

const grouped = Object.groupBy(orders, (o) => o.status);
console.log(Object.keys(grouped));           // [ 'paid', 'refunded' ]
console.log(orders.toSorted((a, b) => b.total - a.total).map((o) => o.id)); // [ 1, 3, 2 ] ; orders unchanged
```

### 2. Copy depth and structuredClone

```js
const original = { when: new Date(0), tags: new Set(["a"]), nested: { n: 1 } };

const shallow = { ...original };
shallow.nested.n = 99;
console.log(original.nested.n);              // 99 (shared)

const deep = structuredClone({ when: new Date(0), tags: new Set(["a"]), nested: { n: 1 } });
console.log(deep.when instanceof Date, deep.tags.has("a")); // true true

console.log(JSON.parse(JSON.stringify({ when: new Date(0), n: undefined })));
// { when: '1970-01-01T00:00:00.000Z' } : Date became a string, undefined key dropped

try { structuredClone({ fn() {} }); } catch (e) { console.log(e.name); } // DataCloneError
```

### 3. Map for counting and WeakMap for private metadata

```ts
const text = "to be or not to be";
const counts = new Map<string, number>();
for (const word of text.split(" ")) counts.set(word, (counts.get(word) ?? 0) + 1);
console.log([...counts]);   // [["to",2],["be",2],["or",1],["not",1]]

const meta = new WeakMap<WeakKey, { clicks: number }>();
function track(el: WeakKey) {
  const m = meta.get(el) ?? { clicks: 0 };
  m.clicks++;
  meta.set(el, m);
  return m.clicks;
}
// When `el` is no longer referenced anywhere, its entry can be garbage collected automatically.
```

### 4. Safe access

```js
const config = { retries: 0, name: "" };
console.log(config.retries || 3);   // 3  (bug: 0 is falsy)
console.log(config.retries ?? 3);   // 0  (correct)
console.log(config.server?.port ?? 8080);  // 8080 (server is undefined, no TypeError)
```

## Pitfalls

- `sort()` without a comparator sorts lexicographically; `sort` and `reverse` mutate. In React state, copy first or use `toSorted`/`toReversed`.
- Spread, `Object.assign`, `slice` and `Array.from` are shallow; a "copy" of nested state still shares inner objects. Use `structuredClone` or copy each level on the update path.
- `reduce` without an initial value on an empty array throws. Also avoid `reduce` that mutates and spreads the accumulator on every iteration (`{ ...acc, [k]: v }` is O(n^2)).
- `forEach` with `async` callbacks does not await; use `for...of` with `await` or `Promise.all(arr.map(...))`.
- `arr.map(parseInt)` returns `[1, NaN, NaN]` because `map` passes `(value, index)` and `parseInt` reads the second argument as radix.
- `||` treats `0`, `""` and `false` as missing; use `??` when those are valid values. Defaults in destructuring ignore `null`.
- `delete arr[i]` leaves a hole; use `splice`. `arr.length = 0` clears an array in place.
- Object keys in a plain object are coerced to strings: `obj[1]` and `obj["1"]` are the same; `Map` distinguishes them. `NaN` and `-0` quirks: `Map`/`Set` treat `+0` and `-0` as the same key.
- `typeof null === "object"` and `Array.isArray` is the correct array check; `instanceof Array` fails across iframes/realms.

> **Note:** Features marked ES2023-ES2025 (`toSorted`, `Object.groupBy`, Set methods, iterator helpers) are in current evergreen browsers and recent Node.js releases, but check your supported-browser list and the TypeScript `lib` target before using them in shipped front-end code. Polyfills (core-js) are available.

## Revision questions

<details>
<summary>What is the difference between shallow copy and deep copy, and how would you deep-copy an object with a Date and a Map?</summary>

A shallow copy duplicates only the top-level properties; nested objects are shared by reference. A deep copy duplicates the whole graph. `structuredClone(obj)` preserves `Date`, `Map`, `Set`, cycles and typed arrays, whereas `JSON.parse(JSON.stringify(obj))` turns dates into strings, drops `undefined` and functions, turns `Map`/`Set` into `{}`, and throws on cycles. `structuredClone` throws for functions and loses class prototypes.

</details>

<details>
<summary>Explain the difference between `||` and `??`, and between `?.` and a normal property access.</summary>

`a || b` returns `b` when `a` is falsy (`0`, `""`, `false`, `null`, `undefined`, `NaN`), while `a ?? b` returns `b` only when `a` is `null` or `undefined`. `a?.b` returns `undefined` instead of throwing when `a` is nullish and stops evaluating the rest of the chain; a normal `a.b` throws `TypeError` on nullish `a`.

</details>

<details>
<summary>When would you use a Map instead of a plain object, and a WeakMap instead of a Map?</summary>

Use `Map` when keys are not strings, when you add/remove keys often, when insertion order and `size` matter, or when keys come from user input (avoids inherited keys like `__proto__`). Use `WeakMap` to attach data to objects without preventing their garbage collection (keys must be objects, and it is not iterable), for example per-DOM-node metadata or private state.

</details>

<details>
<summary>What does `reduce` do, and implement `groupBy` with it.</summary>

`reduce(fn, init)` folds the array into one accumulator by calling `fn(acc, item, index, array)` and passing each returned value to the next call. Grouping: `arr.reduce((acc, x) => { (acc[key(x)] ??= []).push(x); return acc; }, {})`. In modern engines `Object.groupBy(arr, key)` does the same.

</details>

<details>
<summary>Why is immutability important in React/Redux, and how do you update a nested array element immutably?</summary>

Change detection compares references; if you mutate an object in place the reference is unchanged and the UI may not update, and it also breaks time-travel and memoisation. For a nested update, copy each level on the path: `{ ...state, items: state.items.map((it) => it.id === id ? { ...it, done: true } : it) }`. Immer lets you write the mutating style and produces the immutable result.

</details>

<details>
<summary>What is the output of `[1, 2, 3].map(parseInt)` and why?</summary>

`[1, NaN, NaN]`. `map` calls `parseInt(value, index, array)`, and the index is interpreted as the radix: `parseInt(1, 0)` is 1 (radix 0 means default), `parseInt(2, 1)` is `NaN` (radix 1 invalid), `parseInt(3, 2)` is `NaN` (3 is not a binary digit). Fix with `map((s) => parseInt(s, 10))` or `map(Number)`.

</details>

## Related

- [[js-basics]] for primitives, truthiness and equality rules behind `||`, `??` and `Map` key comparison
- [[prototypes-classes]] for what spread and `structuredClone` do not copy (prototypes)
- [[async-js]] for `forEach` with `async`, `Promise.all` and `Array.fromAsync`
- [[this-and-functions]] for arrow callbacks used in array pipelines
- [[react/react-state]] for immutable state updates in React
- [[typescript-basics]] for `readonly`, `as const` and typing destructured values
- [[js-interview-questions]] for coercion and array-method puzzles
