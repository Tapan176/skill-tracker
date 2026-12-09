---
title: "Narrowing and discriminated unions"
summary: "How TypeScript refines a union to a specific type inside a branch: typeof, instanceof, in, equality, truthiness, user-defined type guards, assertion functions, discriminated unions and exhaustive checks with never."
parent: typescript-basics
order: 10
level: intermediate
tags: [typescript, narrowing, unions]
updated: 2026-12-09
sources:
  - https://www.typescriptlang.org/docs/handbook/2/narrowing.html
  - https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#union-types
  - https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-5.html
  - https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html
---

## TL;DR

A value of union type (`string | number`, `Circle | Square`) only allows what all members share. **Narrowing** is the compiler following your runtime checks (`typeof`, `instanceof`, `in`, `===`, custom guards) and refining the type inside each branch. **Discriminated unions** (objects with a shared literal tag such as `kind`) plus an **exhaustive `switch` ending in `never`** give safe, refactor-friendly state modeling.

## Explained simply

### The problem, before any jargon

Some values can be one of several types. A function might receive `string | string[]` (a string or a list of strings), or a `Circle | Square`. TypeScript is cautious about such a **union**: until it knows which one you have, it only lets you do what is safe for *all* the possibilities. So `x.length` works (both strings and arrays have one), but `x.toUpperCase()` is an error, because arrays have no such method.

To use the value properly you have to find out which kind it is. In JavaScript you already do that with an `if` ("is this a string?"). **Narrowing** is TypeScript noticing those checks and *remembering the answer*: inside the branch where you proved it is a string, the type is just `string`.

### The picture to keep in your head

You have a box labelled "fruit or vegetable". You cannot say "peel it" until you look inside.

- Every `if` that looks inside the box and says "it is an apple" lets the compiler relabel the box as "apple" for the code in that branch. That relabelling is **narrowing**.
- The checks the compiler understands are ones that really run: `typeof x === "string"`, `x instanceof Date`, `"swim" in animal`, `x === null`, `Array.isArray(x)`. Types are erased when the program runs, so a check has to exist at run time.
- A **tag on the lid** makes the look-inside instant. A **discriminated union** is a union of object types that each carry a tag property with a different exact value, such as `kind: "circle"` or `kind: "square"`. The tag is the **discriminant**. Checking `shape.kind` narrows the whole object to exactly one member.
- A **final inspector** (the `never` trick) stands at the end of the line. If you have handled every kind of fruit, nothing is left, and the inspector's type is `never` ("no value can be here"). If someone later adds a new kind and forgets to handle it, the inspector finds something left over and the build fails.

Where the analogy breaks: the compiler trusts your checks completely. If your check is wrong (or you cast with `as`), it relabels the box wrongly, and the label is a lie.

### Step by step: following the compiler's reasoning

```ts
function pad(value: string | number | null, width: number): string {
  if (value === null) return " ".repeat(width);
  if (typeof value === "number") value = String(value);
  return value.padStart(width);
}
```

| After this line | Type of `value` | Why |
| --- | --- | --- |
| function start | `string \| number \| null` | the declared type |
| `if (value === null) return ...` | `string \| number` | the `null` case left the function, so it cannot reach later lines |
| inside `typeof value === "number"` | `number` | the check proved it |
| after `value = String(value)` | `string` | assignment narrows to what was assigned |
| after the `if` (both paths join) | `string` | one path was already a string, the other was converted |

So `value.padStart(width)` is allowed. The compiler follows every `if`, `return`, `throw` and assignment like this. This is called **control flow analysis**.

### Step by step: a discriminated union

```ts
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; size: number };

function area(s: Shape): number {
  switch (s.kind) {
    case "circle": return Math.PI * s.radius ** 2;
    case "square": return s.size ** 2;
    default: { const _check: never = s; return _check; }
  }
}
```

1. At the top, `s` is a `Shape`. You can read `s.kind` because both members have it, but not `s.radius`.
2. In `case "circle"`, the compiler knows `kind` is `"circle"`, so `s` is the circle member and `s.radius` is allowed.
3. In `case "square"`, `s` is the square member and `s.size` is allowed.
4. In `default`, every member has been handled, so `s` has type `never`. Assigning it to a `never` variable is fine.
5. Now add `| { kind: "rect"; width: number; height: number }` to `Shape`. In `default`, `s` is now the rect member, which is not assignable to `never`, so the compiler reports an error at that line, telling you exactly where to add the missing case.

This is the standard way to model state. Instead of `{ loading: boolean; data?: User; error?: Error }` (which allows nonsense such as loading with an error), write `{ status: "idle" } | { status: "loading" } | { status: "success"; data: User } | { status: "error"; error: Error }`. Each state carries only what makes sense for it.

### Writing your own check

When built-in checks are not enough, write a **type guard**: a function whose return type says what a `true` result proves.

```ts
function isItem(v: unknown): v is Item {
  return typeof v === "object" && v !== null
    && typeof (v as Record<string, unknown>).id === "number";
}
```

The return type `v is Item` is called a **type predicate**. When the function returns `true`, the argument is `Item` in that branch. The compiler does not verify that the body really tests for an `Item`, so you carry the responsibility. A related form is an **assertion function** (`asserts v is string`), which throws on failure and narrows everything after the call.

### Where narrowing stops working

- **Inside callbacks.** A `let` variable narrowed outside may be changed before a callback runs, so the compiler forgets the narrowing. Copy the value to a `const` first.
- **Truthiness checks.** `if (count)` also rejects a valid `0`. Compare explicitly: `count !== undefined`.
- **`typeof null`** is `"object"`, so check for `null` before treating something as an object.
- **Data from outside** (`JSON.parse`, network responses) has no trustworthy type. Take it as `unknown` and narrow it with guards or a schema library ([[typescript-basics]]).

### How you will use this

- Reading an `unknown` or union value safely: use `typeof`, `in`, `instanceof` or `Array.isArray`, then use the value inside the branch.
- Modelling any thing with several states (request status, form step, actions in a reducer): use a discriminated union with a `kind`, `type` or `status` tag, and end the `switch` with a `never` check.
- Filtering out `undefined`: `arr.filter((x) => x !== undefined)` produces a clean `T[]` in TypeScript 5.5 and later. Before that, write `(x): x is T => x !== undefined`.
- If you reach for `as` to quiet an error, try narrowing first. See also [[typescript-generics]] and [[typescript-advanced-types]].

## Core idea

### Why narrowing exists

```ts
function len(x: string | string[]) {
  return x.length;          // OK: both have length
}
function up(x: string | string[]) {
  return x.toUpperCase();   // error: toUpperCase does not exist on string[]
}
```

TypeScript uses **control flow analysis**: it tracks the type of each variable through `if`, `switch`, `return`, `throw`, loops and assignments, and at each point knows the narrowest possible type. Types are erased at runtime, so narrowing works only with checks that actually exist at runtime.

```mermaid
flowchart TD
  A["x: string | number | null"] --> B{"x === null"}
  B -- yes --> C["x: null"]
  B -- no --> D{"typeof x === 'string'"}
  D -- yes --> E["x: string"]
  D -- no --> F["x: number"]
```

### Every narrowing technique

| Technique | Syntax | Narrows | Notes |
| --- | --- | --- | --- |
| `typeof` guard | `typeof x === "string"` | primitives: `string`, `number`, `bigint`, `boolean`, `symbol`, `undefined`, `function`, `object` | `typeof null` is `"object"`; check `null` first |
| Truthiness | `if (x)` / `x && x.y` | removes `null`, `undefined`, `0`, `""`, `false`, `NaN` | Careful: also removes valid `0` and `""` |
| Equality | `x === y`, `x !== null`, `x == null` | to literal or to common type | `x == null` covers both `null` and `undefined` |
| `instanceof` | `x instanceof Date` | class instances via the prototype chain | Not for interfaces (erased) or cross-realm objects |
| `in` operator | `"swim" in animal` | object types that have or lack the property | Narrows to members that could have the key |
| `Array.isArray` | `Array.isArray(x)` | arrays | Works with `unknown`; result is `any[]` for unknown |
| Discriminant check | `shape.kind === "circle"` | discriminated union member | Most robust for your own types |
| User-defined type guard | `x is Fish` | whatever you declare | You are responsible for correctness |
| Assertion function | `asserts x is string` | rest of the scope after the call | Throws on failure |
| Optional chaining/nullish | `x?.y ?? d` | removes `undefined`/`null` | Expression-level, not a guard |
| Assignment narrowing | `let x: string | number = 1` | declared type narrows after assignment | |
| Control flow exits | `if (!x) return;` | rest of function | Early returns keep code flat |

### typeof, truthiness and equality

```ts
function pad(value: string | number | null, width: number): string {
  if (value === null) return " ".repeat(width);          // value: string | number
  if (typeof value === "number") value = String(value);  // value: string after assignment
  return value.padStart(width);                          // value: string
}
```

Truthiness narrowing is convenient but loses information: `if (count)` treats `0` as missing. For numbers and strings, compare explicitly (`count !== undefined`).

### instanceof and in

```ts
function format(d: Date | string) {
  return d instanceof Date ? d.toISOString() : d;   // Date vs string
}

type Fish = { swim(): void };
type Bird = { fly(): void };
function move(a: Fish | Bird) {
  if ("swim" in a) a.swim();     // a: Fish
  else a.fly();                  // a: Bird
}
```

`instanceof` narrows class instances (it checks the prototype chain at runtime). `in` narrows by property existence; remember that optional properties can make both branches possible.

### User-defined type guards

When built-in checks are not enough, write a function whose return type is a **type predicate** `param is Type`:

```ts
interface Cat { meow(): void }
interface Dog { bark(): void }

function isCat(pet: Cat | Dog): pet is Cat {
  return (pet as Cat).meow !== undefined;
}
```

If it returns `true`, the argument is narrowed to `Cat` in the true branch and to `Dog` in the false branch. The compiler does not verify that your function body really tests for a `Cat`, so a wrong guard is a lie the compiler believes. TypeScript 5.5 can **infer type predicates** from simple functions such as `(x) => x !== undefined`, which makes `arr.filter(x => x !== undefined)` produce `T[]` instead of `(T | undefined)[]`. Before 5.5 you wrote `.filter((x): x is T => x !== undefined)`.

Also useful: `this is Type` predicates on class methods, and guards for `unknown`:

```ts
function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((i) => typeof i === "string");
}
```

### Assertion functions

An **assertion function** throws if a condition fails; afterwards the compiler narrows the rest of the scope.

```ts
function assertIsString(v: unknown): asserts v is string {
  if (typeof v !== "string") throw new TypeError("expected string");
}
function assert(cond: unknown, msg?: string): asserts cond {
  if (!cond) throw new Error(msg ?? "Assertion failed");
}

let input: unknown = "hello";
assertIsString(input);
input.toUpperCase();  // input: string from here on
```

Assertion functions must be declared with an explicit type annotation (a `function` declaration or a const with annotated type) to be recognized. Node's `assert` and many validation libraries use this signature.

### Discriminated unions

A **discriminated union** (tagged union) is a union of object types that share a property with **literal types** that differ per member (the **discriminant**, commonly `kind`, `type`, or `status`).

```ts
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; size: number }
  | { kind: "rect"; width: number; height: number };

function area(s: Shape): number {
  switch (s.kind) {
    case "circle": return Math.PI * s.radius ** 2;   // s: circle
    case "square": return s.size ** 2;               // s: square
    case "rect":   return s.width * s.height;        // s: rect
  }
}
```

Checking `s.kind` narrows `s` to exactly one member, so you can access that member's own fields. This is TypeScript's equivalent of sum types (Rust `enum`, Haskell ADTs). Use them to model state so illegal states are unrepresentable:

```ts
// Bad: allows { loading: true, data: x, error: e } and other nonsense
type BadState = { loading: boolean; data?: User; error?: Error };

// Good: each state carries only what makes sense
type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: User }
  | { status: "error"; error: Error };
```

This is the standard shape for async UI state, Redux actions and reducers (see [[react/react-context-reducer]]), API results (`{ ok: true, value } | { ok: false, error }`), and parsed messages.

### Exhaustiveness checking with never

If every member is handled, the value remaining in the `default` branch has type `never`. Assigning it to a `never` variable makes the compiler error when a new member is added without handling it.

```ts
function assertNever(x: never): never {
  throw new Error("Unexpected: " + JSON.stringify(x));
}

function describe(s: Shape): string {
  switch (s.kind) {
    case "circle": return "round";
    case "square": return "four equal sides";
    case "rect":   return "rectangle";
    default:       return assertNever(s);   // error if a new kind is added
  }
}
```

Alternatives: `const _exhaustive: never = s;`, the `satisfies never` operator, or the `noImplicitReturns` + return type annotation trick (if a path returns `undefined` the compiler complains). Lint rules such as `@typescript-eslint/switch-exhaustiveness-check` enforce it.

### Narrowing limits and gotchas

- **Callbacks and closures**: narrowing of `let` variables and mutable properties is reset inside callbacks, because the compiler cannot know when they run. Copy to a `const` first. TypeScript 5.4 preserves narrowing in closures after the last assignment.
- **Aliased conditions**: TS 4.4 supports `const isString = typeof x === "string"; if (isString) ...` for `const` or readonly cases.
- **Property access paths**: `if (user.address) user.address.city` works for simple paths but can be invalidated by function calls that might mutate.
- **Index access**: `arr[i]` and `obj[key]` do not narrow across statements unless the key is a literal or a `const` (use a local variable).
- **Destructuring**: since TS 4.6, destructured discriminated unions narrow together (`const { kind, ...rest } = s` only when from a parameter/const).
- **`switch (true)`** narrows from case expressions since TS 5.3.

## Example

### 1. A parser returning a tagged result

```ts
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function parsePort(s: string): Result<number> {
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= 65535
    ? { ok: true, value: n }
    : { ok: false, error: `invalid port: ${s}` };
}

const r = parsePort("8080");
if (r.ok) console.log(r.value + 1);   // r: { ok: true; value: number }  -> 8081
else console.error(r.error);          // r: { ok: false; error: string }
```

### 2. Handling `unknown` from JSON with guards

```ts
interface Item { id: number; title: string }

function isItem(v: unknown): v is Item {
  return typeof v === "object" && v !== null
    && typeof (v as Record<string, unknown>).id === "number"
    && typeof (v as Record<string, unknown>).title === "string";
}

const data: unknown = JSON.parse('[{"id":1,"title":"a"},{"id":"x"}]');
const items = Array.isArray(data) ? data.filter(isItem) : [];   // items: Item[]
console.log(items.length);   // 1
```

For anything larger than a toy, use a schema library which gives you the guard for free.

### 3. A reducer with exhaustive actions

```ts
type Action =
  | { type: "add"; text: string }
  | { type: "toggle"; id: number }
  | { type: "clear" };

interface Todo { id: number; text: string; done: boolean }

function reducer(state: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case "add":
      return [...state, { id: state.length + 1, text: action.text, done: false }];
    case "toggle":
      return state.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t));
    case "clear":
      return [];
    default: {
      const _never: never = action;          // add a new action type and this line errors
      return state;
    }
  }
}
```

## Pitfalls

- Truthiness checks on values where `0`, `""` or `false` are valid, which narrow them away silently.
- Writing a type guard that does not match its predicate (for example returning `true` when `id` is missing); the compiler trusts you completely.
- Using `instanceof` against an interface or type alias: types are erased, so it does not compile.
- Discriminants that are not literal types (a plain `string`), or optional discriminants, which break narrowing.
- Using `as` instead of narrowing, which silences the compiler and hides bugs when a variant is added.
- Forgetting `typeof null === "object"`: `if (typeof x === "object") x.foo` can still crash on `null`.
- Using boolean flags plus optional fields instead of a discriminated union, allowing impossible states.
- Expecting narrowing to survive across `await`, callbacks and mutable properties; copy to a `const` local first.

> **Note:** Narrowing is a compile-time feature built on runtime checks you write. If the runtime check is wrong or missing (for example data from `JSON.parse`), the types are wrong too.

## Revision questions

<details>
<summary>What is a discriminated union and why is it better than optional fields?</summary>

A union of object types that share a literal-typed tag property (`kind`, `status`). Checking the tag narrows to one member and exposes only its fields, so impossible combinations cannot be constructed and adding a variant forces handling it everywhere (with an exhaustiveness check). Optional fields allow invalid combinations and require non-null assertions.

</details>

<details>
<summary>How does the `never` exhaustiveness check work?</summary>

After handling all union members in a `switch`, the remaining type in `default` is `never`. Assigning it to a `never`-typed parameter or variable compiles only when it is truly `never`; if someone adds a new member, it becomes assignable to `never` no longer and compilation fails at that line.

</details>

<details>
<summary>What is a type predicate and how is it different from an assertion function?</summary>

A type predicate (`x is T`) is a boolean-returning function that narrows in `if` branches. An assertion function (`asserts x is T`) returns void and throws on failure; code after the call is narrowed. Both rely on your implementation being correct.

</details>

<details>
<summary>Why does `typeof x === "object"` not fully narrow, and what are the alternatives?</summary>

`typeof null` is `"object"`, and arrays and class instances are also objects. Check `x !== null` too, use `Array.isArray`, `instanceof`, the `in` operator, or a discriminant. For `unknown` inputs, write a guard or use a schema validator.

</details>

<details>
<summary>Why did my narrowing disappear inside a callback?</summary>

For `let` variables and mutable properties, the compiler cannot assume they are unchanged when the callback eventually runs, so it widens to the declared type. Assign the narrowed value to a `const` before the callback. TypeScript 5.4 preserves narrowing in closures created after the last assignment.

</details>

<details>
<summary>What did TypeScript 5.5 change for `filter`?</summary>

It infers type predicates from simple function bodies, so `[1, undefined].filter(x => x !== undefined)` is typed `number[]`. Previously you needed an explicit `(x): x is number` annotation. It only infers when the check is a clear true-iff relationship.

</details>

## Related

- [[typescript-basics]] for unions, literals and `unknown`
- [[typescript-generics]] for generic `Result<T>` and reusable guards
- [[typescript-advanced-types]] for conditional types and `satisfies`
- [[react/react-context-reducer]] for typed reducers with discriminated actions
- [[react/react-typescript]] for typing component props that vary by variant
- [[backend/rest-api-design]] for designing error/result shapes your client narrows
- [[js-basics]] for the runtime `typeof` and equality semantics narrowing depends on
