---
title: "TypeScript basics"
summary: "Why TypeScript exists, how its structural type system works, every primitive and compound type, interfaces vs type aliases, unions and literals, any vs unknown, and the tsconfig strict options that matter."
parent: null
order: 100
level: beginner
tags: [typescript, types, javascript]
updated: 2026-12-09
sources:
  - https://www.typescriptlang.org/docs/handbook/2/everyday-types.html
  - https://www.typescriptlang.org/docs/handbook/2/objects.html
  - https://www.typescriptlang.org/tsconfig/
  - https://www.typescriptlang.org/docs/handbook/type-compatibility.html
  - https://github.com/microsoft/TypeScript/wiki/Roadmap
---

## TL;DR

**TypeScript** (TS) is JavaScript plus a static type system. You annotate (or let the compiler infer) the shape of your data; the compiler checks your code before it runs and then erases the types, leaving plain JavaScript. It catches typos, wrong arguments and missing `null` checks at build time, powers editor autocomplete, and is the default for serious JavaScript projects. Turn on `"strict": true`.

## Explained simply

### The problem, before any jargon

JavaScript lets you pass anything to anything. If you write `user.nmae` instead of `user.name`, nothing complains: you just get `undefined`, and the bug shows up later, maybe in production, as a strange blank on a page or a crash several functions away. Calling `add("5", 2)` gives `"52"` instead of an error. In a big codebase, the only way to find these mistakes is to run every path and hope.

**TypeScript** (TS) is JavaScript plus a checker that reads your code *before* it runs. You describe the shape of your data (a user has a number `id` and a string `name`), and the checker tells you at once when code does not fit. When the check passes, TypeScript deletes all the type notes and leaves plain JavaScript. So the types cost nothing at run time, and also protect nothing at run time (more on that below).

### The picture to keep in your head

Imagine a mailroom.

- JavaScript hands you a stack of **unlabeled envelopes** and trusts you to open each one correctly.
- TypeScript adds a **clerk** who checks every envelope against a **form** with labelled boxes ("Name: text", "Age: number") before anything leaves the building. If something does not match, the clerk stops you and says exactly which envelope and which box.
- After inspection, the clerk's notes are removed, and the mail that goes out is the same plain JavaScript as before. The clerk is a build-time step, not part of the delivery.

Terms that fit the picture:

- A **type** is a rule for what values are allowed ("a string", "a number", "an object with `id` and `name`").
- **Inference** is the clerk working out the label from the content: `let name = "Ada"` is automatically a string, so you do not have to write it.
- **Structural typing** is how fit is judged: like a power plug, it does not matter what the plug is called, only that its pins fit the socket. Two differently named types with the same fields are interchangeable.
- A **union** (`string | number`) means "either of these". A **literal type** (`"GET"`) is one exact allowed value, so `"GET" | "POST"` is a small fixed menu.

Where the analogy breaks: the clerk only checks what you declared. If data arrives from a network and you *claim* it is a `User`, the clerk believes you. Nothing re-checks it when the program runs.

### Step by step: the checker catching a bug

```ts
interface User {
  readonly id: number;
  name: string;
  email?: string;            // optional
}
type Role = "admin" | "editor" | "viewer";

function describe(user: User, role: Role): string {
  const contact = user.email ?? "no email";
  return `${user.name} (${role}): ${contact}`;
}
```

1. `interface User` names a shape: an `id` that cannot be reassigned (`readonly`), a `name`, and an `email` that may be missing (`?`).
2. `type Role` is a union of three literal strings, a small menu.
3. Calling `describe({ id: 1, name: "Ada" }, "admin")`: the clerk checks the first argument. It has `id` (number) and `name` (string); `email` is optional so it may be missing. Fits. The second is `"admin"`, which is on the menu. Fits. Result: `"Ada (admin): no email"`.
4. Calling `describe({ id: 2, name: "Bob" }, "owner")`: `"owner"` is not on the menu, so the checker reports an error, and your editor underlines it before you run anything.
5. Inside the function, `user.email` has type `string | undefined`. The clerk will not let you call `user.email.toUpperCase()` directly, because it might be missing. The `??` operator supplies a fallback, which resolves the problem.

### any, unknown and never

These three confuse beginners, so here is one sentence each.

- **`any`**: a box you promised never to check. The clerk gives up on anything it touches, and the lack of checking spreads. Avoid it.
- **`unknown`**: a sealed box. Anything can be put in, but you must open and inspect it (narrow it, using `typeof` or similar) before using the contents. Use it for parsed JSON and `catch` variables.
- **`never`**: a type with no possible values. It appears as the return type of a function that always throws, and in checks that prove you handled every case.

### Settings that matter: strict mode

A file named `tsconfig.json` configures the checker. The most important line is `"strict": true`. It switches on a family of checks. The biggest is `strictNullChecks`: with it, `null` and `undefined` are not allowed where a string or number is expected, which stops the most common JavaScript bug ("cannot read properties of undefined"). Also turn on `noUncheckedIndexedAccess` (not part of `strict`), which makes `array[i]` possibly `undefined`. With a bundler such as Vite, set `noEmit: true`, since the bundler produces the JavaScript and `tsc` only checks.

### Two things types cannot do

- **Check data at run time.** Types are erased, so `const user = (await res.json()) as User` verifies nothing. Validate external data with a schema library (Zod, Valibot) and derive the type from it.
- **Replace JavaScript knowledge.** TypeScript only checks; it does not change how JavaScript behaves ([[js-basics]]).

### How you will use this

- Annotate function parameters and exported return types. Let the compiler infer local variables.
- Use `interface` for object shapes you may extend, and `type` for unions and everything else. Consistency matters more than the choice.
- Prefer a union of string literals to an `enum` for small fixed sets.
- If you reach for `any` or `as` to silence an error, stop and ask whether `unknown` plus narrowing is a better fix ([[typescript-narrowing]]).
- Next steps: reusable typed functions in [[typescript-generics]], and type-level tools in [[typescript-advanced-types]].

## Core idea

### What TypeScript is (and is not)

- TS is a **superset** of JavaScript: every valid JS program is valid TS. It adds **type annotations**, **interfaces**, **generics**, **enums** and so on.
- Types exist **only at compile time**. The compiler (`tsc`) type-checks and **erases** them, emitting JavaScript. There is no runtime type information, so you cannot do `if (x instanceof SomeInterface)`. For runtime validation of external data (API responses, user input) use a schema library such as Zod, Valibot or ArkType.
- The type system is **structural** (also called "duck typing"): two types are compatible if their shapes match, regardless of their names. Java and C# are **nominal**: names matter.
- TS is **unsound by design** in a few places (array covariance, bivariant method parameters, type assertions) to stay practical. It aims to catch most mistakes, not prove correctness.
- Version note: this page targets TypeScript 5.x. TypeScript is being ported to a native (Go-based) compiler for much faster builds, with the release line bridging 6.x to 7.x; the language you write is the same. Check the TypeScript roadmap for current status (as of December 2026).

### Why use it

1. **Early errors**: `user.nmae` is a compile error instead of `undefined` in production.
2. **Tooling**: autocomplete, safe rename, jump to definition, inline docs.
3. **Documentation that cannot go stale**: function signatures describe the contract.
4. **Refactoring at scale**: change a type and the compiler lists every place that breaks.
5. Costs: a build step, learning curve, and time spent on complex types. For tiny scripts it may not be worth it.

### Type annotations and inference

```ts
let age: number = 30;           // explicit annotation
let name = "Ada";               // inferred as string; no annotation needed
const city = "Paris";           // inferred as the literal type "Paris" (const cannot change)

function add(a: number, b: number): number {   // parameters need annotations; return type is inferred but annotating it is good for public APIs
  return a + b;
}
```

Rule of thumb: annotate function parameters and exported return types; let the compiler infer local variables.

### The primitive and built-in types

| Type | Meaning | Notes |
| --- | --- | --- |
| `string`, `number`, `boolean` | Primitives | `number` covers integers and floats |
| `bigint` | Arbitrary-size integers | `123n` |
| `symbol` | Unique keys | Rare |
| `null`, `undefined` | Absent values | Separate types under `strictNullChecks` |
| `void` | Function returns nothing useful | Callback return types are lenient |
| `never` | A value that can never exist | Function that always throws; empty union; exhaustiveness checks |
| `unknown` | Safe "anything": must narrow before use | Prefer over `any` |
| `any` | Opt out of type checking | Infects everything it touches |
| `object` | Any non-primitive | Rarely useful |
| `Function` | Any function | Avoid; write a real signature |

Do not use the capital wrappers `String`, `Number`, `Boolean` as types.

### Compound types

- **Arrays**: `number[]` or `Array<number>`; `readonly number[]` forbids mutation.
- **Tuples**: fixed length and positions: `[string, number]`; labeled `[name: string, age: number]`; optional `[string, number?]`; rest `[string, ...number[]]`.
- **Object types**: `{ id: number; name: string; email?: string }`. `?` means optional (the property may be missing, type `string | undefined`). `readonly id: number` prevents reassignment.
- **Function types**: `(a: number, b: number) => number`. Optional parameter `b?: number`, default `b = 1`, rest `...nums: number[]`. Overloads declare several call signatures for one implementation.
- **Enums**: `enum Color { Red, Green }` produce runtime objects. Many teams prefer a union of string literals or `as const` objects because they erase to nothing and avoid enum quirks. `const enum` and `isolatedModules` have restrictions; be careful.
- **Classes**: fields, access modifiers (`public`, `private`, `protected`, `readonly`), parameter properties (`constructor(private id: number)`), `abstract`, and `implements`. `#field` (JS private) is truly private at runtime; `private` is compile-time only. See [[prototypes-classes]].

### Interfaces vs type aliases

Both describe object shapes. A **type alias** (`type`) can name any type: primitives, unions, tuples, function types. An **interface** describes object shapes (and callables) and can be extended and merged.

| Feature | `interface` | `type` |
| --- | --- | --- |
| Object shape | Yes | Yes |
| Union, tuple, primitive alias, conditional/mapped | No | Yes |
| Extend | `interface B extends A {}` | Intersection `type B = A & {...}` |
| Declaration merging (same name declared twice combines) | Yes | No (error) |
| `implements` in classes | Yes | Yes (if object shape) |
| Error messages and performance | Slightly better caching for extends chains | Fine |
| Recursion | Yes | Yes |

Practical rule: use `interface` for public object contracts that others may extend (and library authors benefit from merging), and `type` for unions, intersections, utility compositions and everything else. Consistency in a codebase matters more than the choice. The TS team's advice: use `interface` until you need features of `type`.

```ts
interface User { id: number; name: string }
interface Admin extends User { permissions: string[] }
type Id = string | number;                       // only a type alias can name a union
type Point = { x: number; y: number };
```

### Unions, intersections and literal types

A **union** `A | B` means "either". A **literal type** is a single exact value: `"GET"`, `42`, `true`. Combined, they model finite sets:

```ts
type Method = "GET" | "POST" | "PUT" | "DELETE";
type Status = 200 | 404 | 500;
```

An **intersection** `A & B` means "both": the value has all members of A and B.

```ts
type Timestamped = { createdAt: Date };
type Post = { title: string } & Timestamped;
```

`as const` freezes a value into its narrowest literal type: `const dirs = ["N", "S"] as const;` is `readonly ["N", "S"]`, and `typeof dirs[number]` is `"N" | "S"`.

A union can only expose members common to all constituents until you **narrow** it. See [[typescript-narrowing]].

### Type assertions and non-null assertions

`value as string` tells the compiler "trust me"; it does not convert or check at runtime. `x!` asserts non-null. Both are escape hatches that can lie. The `satisfies` operator (TS 4.9+) checks a value against a type without widening it (see [[typescript-advanced-types]]).

### any vs unknown vs never

```ts
let a: any = JSON.parse(text);
a.foo.bar();                // compiles, may crash at runtime

let u: unknown = JSON.parse(text);
u.foo;                      // error: 'u' is of type 'unknown'
if (typeof u === "string") u.toUpperCase();  // ok after narrowing
```

- `any`: disables checking and spreads (`any` assigned anywhere erases safety). Use only as a last resort, and prefer a targeted `// @ts-expect-error` comment over `any`.
- `unknown`: the type-safe top type. Every value is assignable to it, but you must narrow before use. Use for `catch` variables (`useUnknownInCatchVariables`), parsed JSON and generic inputs.
- `never`: the bottom type, assignable to everything and nothing is assignable to it. Used for impossible cases (exhaustive checks).

### tsconfig.json and strictness

`tsconfig.json` configures the compiler. Important options:

| Option | Effect |
| --- | --- |
| `"strict": true` | Enables the family below. Always on for new projects |
| `strictNullChecks` | `null`/`undefined` are not assignable to other types: the biggest win |
| `noImplicitAny` | Error when a type would silently be `any` |
| `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `useUnknownInCatchVariables`, `alwaysStrict` | Other strict flags |
| `noUncheckedIndexedAccess` | `arr[i]` and `record[key]` are `T | undefined`; not in `strict`, recommended |
| `exactOptionalPropertyTypes` | `{a?: string}` forbids explicit `undefined`; not in `strict`; optional |
| `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals` | Extra hygiene |
| `target` | JS version to emit (for example `ES2022`) |
| `module`, `moduleResolution` | How imports are emitted and resolved (`NodeNext`, `Bundler`, `ESNext`) |
| `lib` | Which built-in type definitions to include (`DOM`, `ES2023`) |
| `jsx` | `react-jsx` for React 17+ |
| `skipLibCheck` | Skip type-checking `.d.ts` files: faster, common |
| `isolatedModules`, `verbatimModuleSyntax` | Required by many bundlers/transpilers that process files one by one; use `import type` |
| `paths`, `baseUrl` | Import aliases (the bundler must also be configured) |
| `noEmit` | Type-check only (when a bundler such as Vite, esbuild or SWC emits JS) |

Typical setups: with a bundler or Next.js, the bundler emits JS and `tsc --noEmit` runs only for type-checking. For Node ESM projects, see [[nodejs/typescript-node]] (and note newer Node versions can run `.ts` files with type stripping, no types checked). For React, see [[react/react-typescript]].

### Declaration files and the ecosystem

`.d.ts` files declare types for JavaScript code. Many packages ship their own types; older ones use `@types/<name>` from DefinitelyTyped (`npm i -D @types/node`). Type-only imports: `import type { User } from "./user"`.

## Example

### 1. Annotations, optional fields, unions and a type guard

```ts
interface User {
  readonly id: number;
  name: string;
  email?: string;            // optional
}

type Role = "admin" | "editor" | "viewer";

function describe(user: User, role: Role): string {
  // user.email is string | undefined here; must handle undefined
  const contact = user.email ?? "no email";
  return `${user.name} (${role}): ${contact}`;
}

describe({ id: 1, name: "Ada" }, "admin");   // "Ada (admin): no email"
describe({ id: 2, name: "Bob" }, "owner");   // error: '"owner"' is not assignable to type 'Role'
```

### 2. Structural typing and excess property checks

```ts
interface Point { x: number; y: number }
const p3 = { x: 1, y: 2, z: 3 };
const a: Point = p3;                     // OK: extra properties are fine for a variable
const b: Point = { x: 1, y: 2, z: 3 };   // error: object literal may only specify known properties
function len(p: Point) { return Math.hypot(p.x, p.y); }
len(p3);                                 // OK: shape matches
```

### 3. Safe handling of external data

```ts
function parseAge(input: unknown): number {
  if (typeof input === "number" && Number.isFinite(input)) return input;
  if (typeof input === "string" && input.trim() !== "" && !Number.isNaN(Number(input))) {
    return Number(input);
  }
  throw new TypeError("age must be a number");
}

try {
  parseAge(JSON.parse('"41"'));          // 41
} catch (err: unknown) {                  // catch variables are unknown under strict
  if (err instanceof Error) console.error(err.message);
}
```

Minimal `tsconfig.json` for a modern bundled app:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "skipLibCheck": true,
    "noEmit": true,
    "jsx": "react-jsx"
  },
  "include": ["src"]
}
```

## Pitfalls

- Treating types as runtime guarantees. `const user = (await res.json()) as User` checks nothing; validate with a schema library at boundaries.
- Sprinkling `any` and `as` to silence errors; each one reintroduces the bug class TS is meant to remove. Prefer `unknown` plus narrowing.
- Leaving `strict` off, especially `strictNullChecks`: the compiler then ignores the most common JavaScript bug.
- Confusing optional (`a?: string`) with nullable (`a: string | null`); they behave differently.
- Using `Object`, `{}` or `Function` as types. `{}` means "any non-nullish value", not "empty object"; use `Record<string, unknown>` or a real shape.
- Over-engineering types: a 40-line conditional type nobody can read costs more than the bug it prevents.
- Relying on `enum` quirks (numeric enums accept any number; `const enum` problems with `isolatedModules`). Prefer string-literal unions.
- Forgetting that `Object.keys(obj)` returns `string[]`, not `(keyof T)[]`, because objects can have extra keys at runtime.

> **Note:** TypeScript only checks types; it does not change JavaScript semantics. `"5" * 2` is still weird at runtime, and JavaScript fundamentals ([[js-basics]]) still matter.

## Revision questions

<details>
<summary>What is structural typing, and how does it differ from nominal typing?</summary>

Compatibility is decided by the shape of a type (its members), not its declared name. Two unrelated interfaces with the same fields are interchangeable. In nominal systems (Java, C#) a type must be explicitly declared as a subtype. Structural typing makes TS flexible with JavaScript patterns but means you cannot rely on a name to distinguish two same-shaped types (use branded types if you need that).

</details>

<details>
<summary>`interface` vs `type`: how do you choose?</summary>

Both describe object shapes. Only `type` can alias unions, tuples, primitives and mapped/conditional types; only `interface` supports declaration merging and has `extends` chains that are cached efficiently. Use `interface` for extensible object contracts and `type` for everything else; follow the team convention.

</details>

<details>
<summary>What is the difference between `any`, `unknown` and `never`?</summary>

`any` turns off checking and is assignable both ways. `unknown` is the safe top type: any value can be assigned to it, but you must narrow before using it. `never` is the bottom type with no values: used for functions that never return, impossible branches and exhaustiveness checks.

</details>

<details>
<summary>What does `strict: true` enable and which important flags does it not include?</summary>

It enables `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, `strictBindCallApply`, `strictPropertyInitialization`, `noImplicitThis`, `alwaysStrict`, `useUnknownInCatchVariables` (and `strictBuiltinIteratorReturn` in newer versions). It does not include `noUncheckedIndexedAccess` or `exactOptionalPropertyTypes`, which are worth enabling separately.

</details>

<details>
<summary>Types are erased at runtime. How do you validate data from an API safely?</summary>

Parse it with a runtime schema (Zod, Valibot, ArkType, io-ts), then infer the TS type from the schema (`z.infer<typeof Schema>`) so the static and runtime definitions never drift. Do not cast with `as`.

</details>

<details>
<summary>What is a literal type and why is `as const` useful?</summary>

A literal type is a single value as a type (`"GET"`, `42`). `as const` makes an object or array deeply readonly with its narrowest literal types, so you can derive a union from a value (`typeof arr[number]`) and have one source of truth.

</details>

## Related

- [[typescript-narrowing]] for turning unions and `unknown` into usable types
- [[typescript-generics]] for reusable typed functions and containers
- [[typescript-advanced-types]] for utility, mapped and conditional types
- [[js-basics]] for the JavaScript underneath
- [[prototypes-classes]] for classes in JS and TS
- [[react/react-typescript]] for typing components, props and hooks
- [[nodejs/typescript-node]] for TypeScript on the server
- [[js-modules-tooling]] for bundlers and module settings that `tsconfig` must match
