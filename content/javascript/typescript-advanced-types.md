---
title: "Advanced types: utility, mapped and conditional"
summary: "The type-level toolbox: every built-in utility type, keyof/typeof/indexed access, mapped types with modifiers and key remapping, conditional types with infer, template literal types, and the satisfies operator."
parent: typescript-basics
order: 30
level: advanced
tags: [typescript, types, utility-types]
updated: 2026-12-09
sources:
  - https://www.typescriptlang.org/docs/handbook/utility-types.html
  - https://www.typescriptlang.org/docs/handbook/2/mapped-types.html
  - https://www.typescriptlang.org/docs/handbook/2/conditional-types.html
  - https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html
  - https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html
---

## TL;DR

TypeScript has a small programming language at the type level. **Utility types** (`Partial`, `Pick`, `Omit`, `Record`, `ReturnType`...) are ready-made transformations; **`keyof`/`typeof`/indexed access** read types from values and objects; **mapped types** loop over keys; **conditional types** (`T extends U ? X : Y`) branch and, with **`infer`**, extract parts of a type; **template literal types** build string types; **`satisfies`** validates a value without widening it.

## Explained simply

### The problem, before any jargon

Suppose your app has a `User` type with `id`, `name`, `email` and `password`. You also need a type for "the user as sent to the browser" (no password), "the data to create a user" (no id), and "the data to update a user" (everything optional). Writing four separate types by hand means that when you add a field to `User`, you must remember to update all four. Forget one and the compiler cannot help, because each type is its own island.

**Advanced types** solve this by letting you *derive* new types from existing ones with rules, so there is one source of truth. TypeScript's type system is a small programming language of its own: it has functions (generic types), loops (mapped types) and if statements (conditional types). You write programs that run at compile time and produce types.

### The picture to keep in your head

Normal types are **blueprints** for data. Advanced types are **tools that rewrite blueprints**.

- A **utility type** is a ready-made tool from the toolbox. `Partial<User>` means "copy this blueprint but make every room optional". `Omit<User, "password">` means "copy it but remove the password room".
- A **mapped type** is a photocopier that goes through every line of a blueprint and changes each line by a rule. The syntax `{ [K in keyof T]: ... }` reads "for each key K in T".
- A **conditional type** is an `if` statement for types: `T extends string ? "yes" : "no"`. It picks one type or another depending on whether T fits.
- **`infer`** is a highlighter inside a conditional type. It lets you grab a piece of whatever matched: "if this is a Promise of something, give me the something".
- **`satisfies`** is a proofreader. It checks your value against a rulebook but leaves your original handwriting (the precise type) alone.

Where the analogy breaks: all of this happens at compile time only. None of it exists when the program runs, so a type tool cannot protect you from bad data arriving from a server unless you also validate at run time.

### Step by step: how a mapped type works

Take this type and one rule:

```ts
type User = { id: number; name: string };
type Optional<T> = { [K in keyof T]?: T[K] };
type Result = Optional<User>;
```

1. `keyof User` produces the union of keys: `"id" | "name"`.
2. The mapped type loops over each key. `K` is first `"id"`, then `"name"`.
3. For `K = "id"`: the new property is `id?` and its type is `T["id"]`, which is `number`.
4. For `K = "name"`: the new property is `name?` with type `string`.
5. The result is `{ id?: number; name?: string }`. This is exactly what the built-in `Partial<User>` does.

Two small edits give you other tools. Writing `-?` removes optionality (`Required`), and `-readonly` removes readonly. An `as` clause renames keys:

```ts
type Getters<T> = { [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K] };
// Getters<{ name: string; age: number }> is
// { getName: () => string; getAge: () => number }
```

Here the loop turns `"name"` into `"getName"` using a **template literal type** (a string type built like a JavaScript template string, with `Capitalize` turning the first letter uppercase).

### Step by step: how a conditional type with infer works

```ts
type ElementOf<T> = T extends (infer E)[] ? E : never;
type X = ElementOf<string[]>;
```

1. TypeScript substitutes `T = string[]`.
2. It asks: does `string[]` fit the pattern `(something)[]`? Yes.
3. The `infer E` highlighter captures the "something" part: `E = string`.
4. The condition is true, so the result is `E`, which is `string`.
5. For `ElementOf<number>` the pattern does not fit (a number is not an array), so the result is the `never` branch.

Built-in `ReturnType<F>` is the same idea: `F extends (...args: any[]) => infer R ? R : never` captures whatever sits in the return position.

One behaviour surprises people. If T is a union such as `string | number`, a conditional type is applied to **each member separately** and the results are joined (this is called **distribution**). `Exclude<"a" | "b", "a">` works because of it. To switch it off, wrap both sides in brackets: `[T] extends [U] ? X : Y`.

### satisfies, in one comparison

```ts
const palette = { red: [255, 0, 0], green: "#00ff00" } satisfies Record<string, string | number[]>;
palette.green.toUpperCase();   // fine: green is still known to be a string
```

With an annotation (`const palette: Record<...> = ...`) every property would be widened to `string | number[]` and you could not call `toUpperCase` without checking. With `as` the compiler stops checking at all. `satisfies` gives validation (typos and wrong shapes are errors) and keeps the precise types.

### How you will use this

- Deriving request and response types from one model: `Omit`, `Pick`, `Partial`, `Record`. Changing the model updates everything.
- Not duplicating a list: `const ROLES = ["admin", "user"] as const;` then `type Role = (typeof ROLES)[number]` gives `"admin" | "user"` from the same array the runtime uses.
- Reading a function's types: `ReturnType<typeof fn>`, `Parameters<typeof fn>`, `Awaited<...>` for async results.
- Typing event names, route params or getter names: mapped types with `as` and template literal types.
- Config objects and lookup tables: `satisfies`.
- Warning signs: error messages such as "Type instantiation is excessively deep", or a slow editor. These usually mean a type is too clever. Prefer a simple union or interface when it will do ([[typescript-basics]], [[typescript-generics]], [[typescript-narrowing]]).

## Core idea

### Reading types from values: keyof, typeof, indexed access

```ts
const config = { host: "localhost", port: 5432, ssl: false };

type Config = typeof config;               // { host: string; port: number; ssl: boolean }
type ConfigKey = keyof Config;             // "host" | "port" | "ssl"
type PortType = Config["port"];            // number (indexed access type)
type Values = Config[keyof Config];        // string | number | boolean

const roles = ["admin", "user"] as const;
type Role = (typeof roles)[number];        // "admin" | "user" (single source of truth)
```

`typeof` in a type position takes the type of a value (not the runtime `typeof` operator). `keyof` gives the union of keys. `T[K]` looks up a property type; `T[number]` gives the element type of an array or tuple. Use `ReturnType<typeof fn>` to avoid duplicating a function's return type.

### Every built-in utility type

| Utility | Result | Example |
| --- | --- | --- |
| `Partial<T>` | all properties optional | `Partial<User>` for patch updates |
| `Required<T>` | all properties required | |
| `Readonly<T>` | all properties readonly (shallow) | |
| `Pick<T, K>` | only keys `K` | `Pick<User, "id" \| "name">` |
| `Omit<T, K>` | everything except `K` | `Omit<User, "password">` |
| `Record<K, V>` | object with keys `K`, values `V` | `Record<Role, boolean>` |
| `Exclude<U, E>` | remove from union members assignable to `E` | `Exclude<"a" \| "b", "a">` is `"b"` |
| `Extract<U, E>` | keep union members assignable to `E` | |
| `NonNullable<T>` | remove `null` and `undefined` | |
| `ReturnType<F>` | return type of function type | |
| `Parameters<F>` | parameter tuple | `Parameters<typeof fetch>` |
| `ConstructorParameters<C>` / `InstanceType<C>` | for class constructors | |
| `ThisParameterType<F>` / `OmitThisParameter<F>` | the explicit `this` parameter | rare |
| `Awaited<T>` | unwrap Promise (recursively) | `Awaited<Promise<Promise<number>>>` is `number` |
| `NoInfer<T>` | block inference at a position (TS 5.4) | |
| `Uppercase`, `Lowercase`, `Capitalize`, `Uncapitalize` | string type transformers | `Capitalize<"id">` is `"Id"` |
| `ThisType<T>` | marker for `this` in object literals | for DSL-style APIs |

Important details: `Omit` does not distribute over unions and does not check that `K` is a real key (`Omit<User, "typo">` compiles); use `Pick<T, Exclude<keyof T, K>>` or a distributive custom `OmitStrict` when needed. `Readonly` and `Partial` are **shallow**; for nested data write a recursive `DeepPartial<T>`.

### Mapped types

A **mapped type** builds a new object type by iterating over keys: `{ [K in Keys]: Something<K> }`.

```ts
type Optional<T> = { [K in keyof T]?: T[K] };                    // reimplements Partial
type Mutable<T> = { -readonly [K in keyof T]: T[K] };            // - removes readonly
type Concrete<T> = { [K in keyof T]-?: T[K] };                   // -? removes optionality
type Flags<T> = { [K in keyof T]: boolean };
```

Modifiers: `readonly` and `?` can be added (`+`, default) or removed (`-`). Because `[K in keyof T]` over a type parameter is **homomorphic**, it preserves the modifiers and works element-wise on arrays and tuples.

**Key remapping** with `as` (TS 4.1) renames or filters keys:

```ts
type Getters<T> = {
  [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K];
};
type G = Getters<{ name: string; age: number }>;
// { getName: () => string; getAge: () => number }

type OnlyStrings<T> = { [K in keyof T as T[K] extends string ? K : never]: T[K] };
// mapping a key to never drops it
```

### Conditional types and infer

A **conditional type** `T extends U ? X : Y` picks a type depending on assignability.

```ts
type IsString<T> = T extends string ? true : false;
type A = IsString<"x">;     // true
type B = IsString<42>;      // false
```

**Distribution**: when the checked type is a naked type parameter and you pass a union, the condition is applied to each member and the results are unioned. `Exclude<T, U>` is exactly `T extends U ? never : T`. Wrap in a tuple to prevent distribution: `[T] extends [U] ? X : Y`.

**`infer`** declares a type variable captured from the matched position:

```ts
type ElementOf<T> = T extends (infer E)[] ? E : never;
type X = ElementOf<string[]>;                     // string

type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never;
type UnwrapPromise<T> = T extends Promise<infer U> ? UnwrapPromise<U> : T;   // recursive

type FirstArg<F> = F extends (first: infer A, ...rest: any[]) => any ? A : never;
```

`infer X extends string` (TS 4.7) adds a constraint to the inferred type. Conditional types can be recursive (tail-recursive ones are optimized, TS 4.5), which is how deep utilities such as `DeepReadonly` are written:

```ts
type DeepReadonly<T> = T extends (...a: any[]) => any ? T
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;
```

### Template literal types

Types for string patterns, built like JavaScript template strings:

```ts
type Method = "GET" | "POST";
type Path = "/users" | "/orders";
type Endpoint = `${Method} ${Path}`;     // 4 combinations: "GET /users" | "GET /orders" | ...

type EventName<T extends string> = `on${Capitalize<T>}`;
type Handlers = EventName<"click" | "focus">;   // "onClick" | "onFocus"

type Id = `user_${number}`;                       // pattern: "user_42" ok, "user_x" error
```

Combined with `infer` they parse strings at the type level:

```ts
type PathParams<S extends string> =
  S extends `${string}:${infer P}/${infer Rest}` ? P | PathParams<`/${Rest}`>
  : S extends `${string}:${infer P}` ? P
  : never;
type P = PathParams<"/users/:userId/posts/:postId">;   // "userId" | "postId"
```

Libraries such as typed routers, tRPC and Prisma lean on these features. Unions in templates multiply (cartesian product); very large unions slow the compiler.

### The satisfies operator

`satisfies` (TS 4.9) checks that an expression conforms to a type **without changing** the inferred type of the expression.

```ts
type Colors = Record<string, string | [number, number, number]>;

const palette = {
  red: [255, 0, 0],
  green: "#00ff00",
} satisfies Colors;

palette.red.map((c) => c / 255);        // red is still a tuple, not string | tuple
palette.green.toUpperCase();            // green is still string
palette.blue;                           // error: unknown key is caught by satisfies
```

Compare: `const palette: Colors = ...` would widen every property to `string | [number, number, number]` and forget which is which; `as Colors` would silence errors. Use `satisfies` for config objects, route tables and lookup maps where you want both validation and precise types; combine with `as const satisfies T` for deep literals.

### Other advanced tools worth knowing

| Feature | What it does |
| --- | --- |
| Intersection `&` | Merge shapes; conflicting property types become `never` |
| Branded (opaque) types | `type UserId = string & { readonly __brand: "UserId" }` to stop mixing ids |
| `unique symbol` | Nominal-like marker |
| Function overloads | Several signatures for one implementation |
| `declare module` / module augmentation | Extend third-party types (for example Express `Request`) |
| Variadic tuples `[...A, ...B]` | Typed argument list manipulation |
| `asserts`/`is` predicates | See [[typescript-narrowing]] |
| `enum` alternatives (`as const` objects) | Value plus derived union type |
| `const` assertions | `as const` literal narrowing |
| Recursive types | JSON type: `type Json = string \| number \| boolean \| null \| Json[] \| { [k: string]: Json }` |
| Decorators | TS 5.0 supports the standard (stage 3) decorators; `experimentalDecorators` is the older NestJS/Angular style |

```mermaid
flowchart LR
  V["Value: const x = ..."] -->|typeof| T["Type T"]
  T -->|keyof| K["Union of keys"]
  T -->|"T[K]"| P["Property type"]
  T -->|"mapped: [K in keyof T]"| N["New object type"]
  T -->|"conditional + infer"| X["Extracted or chosen type"]
  K -->|"template literal"| S["String types"]
```

## Example

### 1. Deriving API types from one source of truth

```ts
interface User { id: number; name: string; email: string; password: string; createdAt: Date }

type PublicUser = Omit<User, "password">;
type CreateUserInput = Omit<User, "id" | "createdAt">;
type UpdateUserInput = Partial<CreateUserInput>;
type UserSummary = Pick<User, "id" | "name">;
type UsersById = Record<User["id"], PublicUser>;

async function updateUser(id: number, patch: UpdateUserInput): Promise<PublicUser> {
  // ... call API; return shape excludes password
  return { id, name: patch.name ?? "", email: patch.email ?? "", createdAt: new Date() };
}
type Result = Awaited<ReturnType<typeof updateUser>>;   // PublicUser
```

### 2. A typed event map using mapped and template literal types

```ts
type Events = { click: { x: number; y: number }; submit: { values: Record<string, string> } };

type Listeners<E> = { [K in keyof E & string as `on${Capitalize<K>}`]?: (payload: E[K]) => void };

const listeners: Listeners<Events> = {
  onClick: ({ x, y }) => console.log(x + y),
  onSubmit: ({ values }) => console.log(Object.keys(values)),
  // onHover: ...   error: not in Events
};
```

### 3. A conditional type that unwraps API shapes

```ts
type ApiResult<T> = T extends { data: infer D } ? D : T;

type R1 = ApiResult<{ data: { id: number }; meta: string }>;   // { id: number }
type R2 = ApiResult<string>;                                    // string

// Distribution over a union
type ToArray<T> = T extends unknown ? T[] : never;
type U = ToArray<string | number>;                              // string[] | number[]
type V = [string | number] extends [unknown] ? "no distribution" : never;
```

## Pitfalls

- Reaching for type gymnastics before simpler options (overloads, a union, a plain interface). Optimize for the person reading it next year.
- Expecting `Omit` to error on a misspelled key or to preserve union members. Write a strict version if it matters.
- Forgetting `Partial`, `Readonly` and friends are shallow; nested objects stay as they were.
- Accidental distribution in conditional types (`T extends X ? A : B` with a union `T`), or the opposite when you wanted it; use `[T] extends [X]` to control.
- Deep recursive or huge template-literal unions causing "Type instantiation is excessively deep" errors and slow editors. Keep them small and tail-recursive.
- Using `as` to force types into place instead of `satisfies` or a correct signature.
- Mapped types over `string` keys losing exactness; `Record<string, T>` allows any key (use `noUncheckedIndexedAccess` to make lookups `T | undefined`).
- Relying on branded types as security. They are compile-time only and can be forged with a cast.

> **Note:** Compiler behaviour for these features evolves between 5.x releases (for example `NoInfer` in 5.4, inferred predicates in 5.5). When a recipe from a blog post fails, check your TypeScript version first.

## Revision questions

<details>
<summary>Explain `Partial`, `Pick`, `Omit` and `Record` and write one of them yourself.</summary>

`Partial<T>` makes all properties optional, `Pick<T,K>` selects keys, `Omit<T,K>` removes keys, `Record<K,V>` maps keys to a value type. `type Partial<T> = { [P in keyof T]?: T[P] }` and `type Pick<T, K extends keyof T> = { [P in K]: T[P] }`.

</details>

<details>
<summary>What is a conditional type, what is distribution, and what does `infer` do?</summary>

`T extends U ? X : Y` selects a type by assignability. When `T` is a naked type parameter instantiated with a union, the conditional distributes over each member and unions the results (`Exclude` relies on this). `infer R` introduces a type variable captured from the matched position, for example the return type of a function type.

</details>

<details>
<summary>How would you implement `ReturnType` and `Awaited`?</summary>

`type ReturnType<F> = F extends (...a: any[]) => infer R ? R : never`. `Awaited` recursively unwraps thenables: `T extends PromiseLike<infer U> ? Awaited<U> : T` (the real one also handles non-promise objects and `null`).

</details>

<details>
<summary>`satisfies` vs a type annotation vs `as`: what is the difference?</summary>

An annotation sets the variable's type to the declared (often wider) type. `as` overrides the checker and can hide errors. `satisfies` validates the expression against a type but keeps the more specific inferred type, so you get both validation (typos, missing keys) and precise property types.

</details>

<details>
<summary>What are mapped type modifiers and key remapping?</summary>

`+/-readonly` and `+/-?` add or remove readonly and optionality while iterating (`-?` produces `Required`). `as` clauses rewrite keys (`as \`get${Capitalize<K>}\``) or filter them by mapping to `never`. Homomorphic mapped types over `keyof T` preserve the original modifiers.

</details>

<details>
<summary>How do you derive a union type from a runtime array or object so you do not duplicate values?</summary>

Declare it `as const` and use `typeof`: `const ROLES = ["admin", "user"] as const; type Role = (typeof ROLES)[number];`. For objects, `keyof typeof obj` gives keys and `(typeof obj)[keyof typeof obj]` gives values. This keeps one source of truth for runtime checks and types.

</details>

## Related

- [[typescript-basics]] for the base type system and tsconfig
- [[typescript-narrowing]] for type guards used with mapped and conditional results
- [[typescript-generics]] for the type parameters these tools build on
- [[react/react-typescript]] for `ComponentProps`, `PropsWithChildren` and polymorphic props
- [[backend/rest-api-design]] for deriving request/response types from one API definition
- [[backend/api-documentation-openapi]] for generating types from OpenAPI schemas
- [[js-modules-tooling]] for how type declarations and bundlers fit together
