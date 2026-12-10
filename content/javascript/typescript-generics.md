---
title: "Generics"
summary: "Writing reusable, type-safe code with type parameters: generic functions, interfaces, classes and aliases, constraints with extends and keyof, defaults, inference, variance basics and a preview of generic React components."
parent: typescript-basics
order: 20
level: intermediate
tags: [typescript, generics]
updated: 2026-12-09
sources:
  - https://www.typescriptlang.org/docs/handbook/2/generics.html
  - https://www.typescriptlang.org/docs/handbook/2/keyof-types.html
  - https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html
  - https://react.dev/learn/typescript
---

## TL;DR

**Generics** let you write a function, type or class once and keep the relationship between its input and output types: `identity<T>(x: T): T` returns the same type it receives, instead of `any`. Add **constraints** (`T extends { id: number }`) to require capabilities, **defaults** (`T = string`) for convenience, and let inference fill in the type arguments at call sites.

## Explained simply

### The problem, before any jargon

Imagine a function that returns the first item of a list. In plain JavaScript it works for any list. In TypeScript you have to say what type it takes and returns. If you write `first(arr: any[]): any`, the function works, but the answer comes back as `any`: the checker has forgotten that the list held numbers, so `first([1, 2, 3]).toUpperCase()` compiles and crashes at run time. The other option is to write `firstNumber`, `firstString`, `firstUser` and so on, one function per type, which is a lot of copy and paste.

What you want is: "this function works for any type of list, and whatever type the list holds, that is the type you get back". **Generics** are the feature that lets you say exactly that.

### The picture to keep in your head

A generic is a **mold with a blank**: "a box that holds a ___".

- The blank is a **type parameter**, usually named `T`. You write it in angle brackets: `function first<T>(arr: T[]): T | undefined`.
- You do not build a new mold for every item. When you *use* the mold, the blank gets filled in: "a box of apples". From then on the compiler knows only apples go in and apples come out.
- Filling in the blank is called supplying a **type argument**. Usually you do not write it: the compiler works it out from what you pass. That is **inference**.
- A **constraint** is a sign on the mold: "the blank must be something that has a length". You write it with `extends`: `T extends { length: number }`.
- `keyof T` is a menu of the valid property names of a particular type. `T[K]` means "whatever property K holds in T".

Think of `<T>` as a function parameter for types. Values flow into a function at run time, and types flow into a generic at compile time. Like all types, generics are erased when the code is compiled, so you cannot use `T` at run time (no `new T()`).

### Step by step: inference at a call site

```ts
function first<T>(arr: T[]): T | undefined { return arr[0]; }
const n = first([1, 2, 3]);
const s = first(["a", "b"]);
```

1. The compiler sees the call `first([1, 2, 3])`. The parameter is `T[]` and the argument is `number[]`.
2. It matches the pattern `T[]` against `number[]` and concludes `T = number`.
3. It replaces `T` everywhere in the signature: the function is now `(arr: number[]) => number | undefined`.
4. So `n` has type `number | undefined`. Calling `n.toFixed(2)` without handling `undefined` is an error, which is good: an empty list really would give `undefined`.
5. For `first(["a", "b"])` the same steps give `T = string`.

### Step by step: a constraint and keyof

```ts
function pluck<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
const user = { id: 1, name: "Ada" };
const nm = pluck(user, "name");
pluck(user, "age");
```

1. From the first argument, `T = { id: number; name: string }`.
2. `keyof T` is the menu `"id" | "name"`. The constraint `K extends keyof T` says the second argument must be on that menu.
3. For `"name"`: it is on the menu, so `K = "name"`, and the return type `T[K]` becomes `T["name"]`, which is `string`. So `nm` is a `string`.
4. For `"age"`: not on the menu, so the compiler reports an error at the call. A typo in a property name is caught before running.

### Where you meet generics

- **Built-in types**: `Array<number>` (same as `number[]`), `Promise<User>`, `Map<string, number>`, `Record<string, boolean>`. The angle brackets are always a type argument.
- **Your own containers**: `class Stack<T>`, `interface Box<T>`, `type Maybe<T> = T | null`.
- **Defaults**: `interface ApiResponse<TData = unknown>` lets callers omit the argument. A parameter with a default must come after required ones.
- **Wrappers that keep a signature**: `function logCalls<A extends unknown[], R>(fn: (...args: A) => R)` captures the whole argument list `A` and return type `R`, so the wrapped function keeps its exact types.
- **React**: `useState<User | null>(null)`, and generic components such as `List<T>` whose `items` and `renderItem` agree on the item type.

### Two warnings

- **A type parameter that appears only once adds nothing.** `function f<T>(x: T): void` is no safer than `x: unknown`. A generic is useful when `T` ties two places together (input and output, key and value).
- **A type argument is not a run-time check.** `api<User>("/api/me")` that simply casts `res.json()` only *claims* the result is a `User`. If the server sends something else, nothing complains. Pass a parser or use a schema library to check at run time.

### How to spot it

- You find yourself writing `any` in a helper's signature: ask whether a type parameter would carry the type through.
- Two functions that differ only by type: merge them into one generic.
- A function takes a key name and an object: use `K extends keyof T` and return `T[K]`.
- You write `<T>(x) => ...` in a `.tsx` file and the file breaks: write `<T,>` so it is not read as a JSX tag.
- More type-level tools are in [[typescript-advanced-types]], and the base ideas in [[typescript-basics]].

## Core idea

### The problem generics solve

```ts
function first(arr: any[]): any { return arr[0]; }
const n = first([1, 2, 3]);   // any: we lost the information that it is a number
```

Using `any` throws away safety. Writing one function per type duplicates code. A **type parameter** (conventionally `T`) is a placeholder for a type to be decided by the caller:

```ts
function first<T>(arr: T[]): T | undefined { return arr[0]; }
const n = first([1, 2, 3]);        // T inferred as number, result number | undefined
const s = first(["a", "b"]);       // T inferred as string
const e = first<boolean>([]);      // explicit type argument
```

Think of `<T>` as a function parameter for types: values flow into functions at runtime, types flow into generics at compile time. Generics are erased after compilation, like all types.

### Where generics appear

| Form | Example |
| --- | --- |
| Generic function | `function wrap<T>(value: T): { value: T }` |
| Arrow function | `const wrap = <T,>(value: T) => ({ value })` (in `.tsx` files write `<T,>` or `<T extends unknown>` to avoid being parsed as JSX) |
| Generic interface | `interface Box<T> { value: T }` |
| Generic type alias | `type Maybe<T> = T | null | undefined` |
| Generic class | `class Stack<T> { private items: T[] = []; push(x: T) {...} }` |
| Generic method on a class | `map<U>(fn: (x: T) => U): Stack<U>` |
| Generic function type | `type Mapper = <T, U>(x: T, f: (t: T) => U) => U` |
| Built-ins | `Array<T>`, `Promise<T>`, `Map<K, V>`, `Set<T>`, `Record<K, V>`, `ReadonlyArray<T>` |

### Constraints with extends

A bare `T` could be anything, so you can only do what works on every type. A **constraint** narrows what callers may pass and unlocks properties:

```ts
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
longest("alice", "bob");      // string
longest([1, 2], [3]);         // number[]
longest(10, 20);              // error: number has no length
```

Constraint patterns:

- **Shape constraint**: `T extends { id: number }` for entities.
- **`keyof` constraint**: `K extends keyof T` ties a key to an object so it must exist:

```ts
function pluck<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];                    // T[K] is an indexed access type: the exact property type
}
const user = { id: 1, name: "Ada" };
const nm = pluck(user, "name");       // string
pluck(user, "age");                   // error: "age" is not assignable to "id" | "name"
```

- **Constructor constraint**: `T extends new (...args: any[]) => object` for factories.
- **Multiple constraints** via intersection: `T extends A & B`.
- **Const type parameters** (TS 5.0): `function f<const T>(x: T)` infers literal types as if you wrote `as const`: `f(["a", "b"])` gives `readonly ["a", "b"]` instead of `string[]`.

### Defaults and multiple parameters

```ts
interface ApiResponse<TData = unknown, TError = Error> {
  data?: TData;
  error?: TError;
}
type A = ApiResponse;                 // data: unknown
type B = ApiResponse<User[]>;         // data: User[]
```

A type parameter with a default must come after required ones. Conventional names: `T`, `U` (generic types), `K`, `V` (key, value), `E` (element or error), `R` (return); use descriptive names like `TItem` when there are many.

### Inference

The compiler infers type arguments from the values you pass, in this order of preference: from arguments, then the contextual type (for example the return type expected), then defaults, and finally falls back to the constraint (or `unknown`).

```ts
function map<T, U>(arr: T[], fn: (x: T) => U): U[] { return arr.map(fn); }
const lens = map(["a", "bbb"], (s) => s.length);   // T = string, U = number, result number[]
```

Tips:

- Put the type parameter in as few places as possible: `function f<T>(x: T): void` where `T` appears once is usually pointless; just use the concrete type or `unknown`.
- Use `NoInfer<T>` (TS 5.4) to stop an argument from influencing inference: `createStreetLight<C extends string>(colors: C[], defaultColor?: NoInfer<C>)`.
- Do not explicitly pass only some type arguments (all or none, since there is no partial inference); either supply defaults or curry.

### Generic classes and interfaces

```ts
class TypedEmitter<Events extends Record<string, unknown>> {
  private handlers: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};
  on<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void) {
    (this.handlers[event] ??= []).push(fn);
  }
  emit<K extends keyof Events>(event: K, payload: Events[K]) {
    this.handlers[event]?.forEach((fn) => fn(payload));
  }
}
```

Static members of a generic class cannot use the class's type parameter, because static members belong to the constructor, not instances.

### Variance in a nutshell

A generic type is **covariant** in `T` if `Box<Cat>` is assignable to `Box<Animal>` (when `Cat` extends `Animal`): true for readonly producers (`ReadonlyArray<T>`, `Promise<T>`). It is **contravariant** if the direction reverses: function parameters (`(x: Animal) => void` is assignable to `(x: Cat) => void`) under `strictFunctionTypes`. It is **invariant** if neither works (mutable containers theoretically; TypeScript is lenient and treats `Array<T>` as covariant, which is a known unsoundness). TS 4.7 added optional annotations `in` and `out` on type parameters (`interface Getter<out T>`) to state and check variance explicitly.

### Generic patterns you will see constantly

| Pattern | Example | Use |
| --- | --- | --- |
| Identity/wrapper | `Promise<T>`, `Maybe<T>` | Container types |
| Repository | `interface Repo<T extends { id: string }> { get(id: string): Promise<T>; save(x: T): Promise<void> }` | Data access |
| Result | `type Result<T, E = Error> = { ok: true; value: T } \| { ok: false; error: E }` | Error handling |
| Key-driven API | `get<K extends keyof T>(k: K): T[K]` | Typed registries, event maps, config |
| Factory/builder | `create<T>(ctor: new () => T): T` | DI, tests |
| Higher-order function | `function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number): (...a: A) => void` | Preserve parameter types of wrapped functions |
| Fetch wrapper | `async function api<T>(url: string): Promise<T>` | Careful: see pitfalls |

`A extends unknown[]` with rest parameters captures a function's whole parameter list as a **tuple type** (variadic tuple types, TS 4.0). The built-in `Parameters<F>` and `ReturnType<F>` use this (see [[typescript-advanced-types]]).

### Preview: generic React components

Generics make components reusable while keeping props type-safe:

```tsx
interface ListProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
}

function List<T>({ items, getKey, renderItem }: ListProps<T>) {
  return <ul>{items.map((it) => <li key={getKey(it)}>{renderItem(it)}</li>)}</ul>;
}

<List items={[{ id: 1, name: "Ada" }]} getKey={(u) => u.id} renderItem={(u) => u.name} />;
// T is inferred as { id: number; name: string }, so u is fully typed
```

Hooks are generic too: `useState<User | null>(null)`, `useRef<HTMLInputElement>(null)`, `useReducer`, `createContext<Theme | null>(null)`. Details in [[react/react-typescript]]. Note that `React.forwardRef` and `memo` erase generics; with React 19, `ref` is a normal prop, which makes generic components with refs simpler.

## Example

### 1. A typed API helper (and its honest limit)

```ts
async function getJson<T>(url: string, parse: (raw: unknown) => T): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parse(await res.json());           // parse validates; T is not just asserted
}

interface User { id: number; name: string }
const parseUser = (raw: unknown): User => {
  const o = raw as Record<string, unknown>;
  if (typeof o?.id !== "number" || typeof o?.name !== "string") throw new TypeError("bad user");
  return { id: o.id, name: o.name };
};

const user = await getJson("/api/me", parseUser);   // User
```

The tempting `api<User>("/api/me")` that returns `res.json() as T` only pretends; the type argument has no runtime effect.

### 2. A generic stack with a constraint-based helper

```ts
class Stack<T> {
  private items: T[] = [];
  push(item: T): this { this.items.push(item); return this; }
  pop(): T | undefined { return this.items.pop(); }
  get size() { return this.items.length; }
}

const s = new Stack<number>().push(1).push(2);
s.push("3");          // error: string not assignable to number
console.log(s.pop()); // 2

function groupBy<T, K extends PropertyKey>(arr: readonly T[], key: (x: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const x of arr) (out[key(x)] ??= []).push(x);
  return out;
}
groupBy([{ n: "a", t: "x" }, { n: "b", t: "y" }, { n: "c", t: "x" }], (o) => o.t);
// { x: [{n:"a",t:"x"},{n:"c",t:"x"}], y: [{n:"b",t:"y"}] }   typed as Record<string, ...>
```

### 3. Preserving a function's signature in a wrapper

```ts
function logCalls<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  return (...args) => {
    console.log("calling with", args);
    return fn(...args);
  };
}
const add = (a: number, b: number) => a + b;
const loggedAdd = logCalls(add);   // (a: number, b: number) => number
loggedAdd(1, 2);                   // logs: calling with [1, 2]; returns 3
loggedAdd("1", 2);                 // error
```

## Pitfalls

- Using a type parameter only once. If `T` appears only in one position, it adds no safety; use `unknown` or a concrete type.
- `fetch(...).then(r => r.json() as Promise<T>)` and calling it a "typed API". The compiler has no idea what the server sends; validate at runtime.
- Forgetting a constraint, then using `as` or `any` inside the function to compensate.
- Overly clever generics that are impossible to read. If a signature needs several nested conditional types, consider overloads or a simpler API.
- `<T>` arrow functions in `.tsx` being parsed as JSX; write `<T,>(...)`.
- Assuming `Array<T>` is invariant; TypeScript lets you assign `Cat[]` to `Animal[]` and then push a `Dog`. Prefer `readonly T[]` for parameters you do not mutate.
- Trying to use `T` at runtime (`new T()`, `typeof T`). Types are erased; pass a constructor or a value.
- Defaulting everything to `any` (`<T = any>`) which silently disables checking for people who forget the argument. Prefer `unknown`.

> **Note:** TypeScript infers type arguments but never partially: if you supply some explicitly, the rest fall back to defaults or constraints rather than being inferred. Use defaults, currying, or a helper function to work around it.

## Revision questions

<details>
<summary>What problem do generics solve compared to `any` or overloads?</summary>

They preserve the relationship between input and output types in reusable code. `any` loses type information; overloads require one signature per type. A generic `identity<T>(x: T): T` is checked per call and returns precisely what was passed in.

</details>

<details>
<summary>Explain `K extends keyof T` and `T[K]`.</summary>

`keyof T` is the union of the property names of `T`. Constraining `K` to it ensures the key exists on the object, and `T[K]` (an indexed access type) is the exact type of that property. Together they type functions like `pluck`, `get`, and event emitters safely.

</details>

<details>
<summary>How does TypeScript infer type arguments, and when do you need to specify them?</summary>

From the types of arguments (and sometimes the contextual return type), falling back to the constraint or `unknown`. Specify explicitly when there is nothing to infer from (`useState<User | null>(null)`, `new Map<string, number>()`), or when inference produces a too-wide type. Type arguments cannot be partially inferred.

</details>

<details>
<summary>Is `Array<Cat>` assignable to `Array<Animal>`? What is variance?</summary>

TypeScript allows it (arrays are treated as covariant), which is technically unsound because you could push a `Dog` through the `Animal[]` alias. Variance describes how subtyping of `T` carries over to `Box<T>`: covariant (same direction, readonly producers), contravariant (opposite, function parameters), invariant (neither). `in`/`out` annotations make it explicit.

</details>

<details>
<summary>How would you type a `debounce` wrapper so that parameters are preserved?</summary>

`function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void`. The rest-parameter tuple `A` captures the parameter list, so the returned function has the identical signature.

</details>

<details>
<summary>What does `<const T>` do (TypeScript 5.0)?</summary>

It makes inference treat the argument like an `as const` expression, preserving literals and readonly tuples: `f(["a", "b"])` infers `readonly ["a", "b"]` rather than `string[]`. Useful for configuration and routing helpers.

</details>

## Related

- [[typescript-basics]] for the types generics build on
- [[typescript-narrowing]] for generic `Result<T>` and type guards
- [[typescript-advanced-types]] for mapped, conditional and utility types built from generics
- [[react/react-typescript]] for generic components and hooks in full
- [[async-js]] for `Promise<T>` and async return types
- [[prototypes-classes]] for the class syntax behind generic classes
- [[nodejs/typescript-node]] for generic typed services on the server
