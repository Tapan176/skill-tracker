---
title: "TypeScript with Node"
summary: "Running TypeScript in Node: built-in type stripping, tsconfig settings for Node (nodenext, strict, verbatimModuleSyntax), @types packages, type checking with tsc, and a build setup for production."
parent: null
order: 60
level: intermediate
tags: [typescript]
updated: 2026-12-06
sources:
  - https://nodejs.org/api/typescript.html
  - https://www.typescriptlang.org/docs/handbook/modules/reference.html
  - https://www.typescriptlang.org/tsconfig/
  - https://www.typescriptlang.org/docs/handbook/2/type-declarations.html
  - https://github.com/tsconfig/bases
  - https://tsx.is/
---

## TL;DR

**TypeScript** is JavaScript plus a type system that catches mistakes before your code runs. Node cannot execute types, so something must remove them first. Since Node 22.18 and 23.6, Node itself can run `.ts` files directly by **stripping** the type annotations, as long as you only use "erasable" TypeScript syntax. Stripping does not check types, so you still run the TypeScript compiler (`tsc --noEmit`) to find errors. For production you either keep running `.ts` with Node, or compile to `.js` with `tsc` into a `dist/` folder. The key `tsconfig.json` settings for Node are `"module": "nodenext"`, `"strict": true` and `"verbatimModuleSyntax": true`.

## Core idea

### Two separate jobs: checking and running

People often mix up two different things TypeScript tooling does:

| Job | What it means | Tools |
| --- | --- | --- |
| **Type checking** | Reading all files and reporting type errors. Produces no runnable code (with `--noEmit`). | `tsc` (the official compiler), your editor |
| **Transpiling** | Turning `.ts` into runnable `.js` by deleting or rewriting TypeScript-only syntax. Does not look for type errors. | Node's built-in stripping, `tsc`, `tsx`, esbuild, SWC |

Only `tsc` (and the editor, which uses the same engine) actually checks types. Every fast runner is fast precisely because it skips checking. So a healthy setup runs a fast runner during development and `tsc --noEmit` in your editor, a pre-commit hook and CI.

### Ways to run TypeScript in Node

| Approach | How | Checks types? | Notes |
| --- | --- | --- | --- |
| **Native type stripping** | `node app.ts` | No | Built in. Default since Node 22.18 / 23.6, so on in the current LTS lines (24 and 26). Erasable syntax only. Ignores `tsconfig.json`. |
| **tsx** | `npx tsx app.ts` | No | Uses esbuild. Supports all TS syntax and tsconfig `paths`. Popular for dev and scripts. |
| **Compile then run** | `tsc` then `node dist/app.js` | Yes (during build) | Classic production approach. Output is plain JS. |
| **Bundler** | esbuild, tsup, Rollup | No (run `tsc --noEmit` alongside) | One output file; useful for serverless or CLIs. |
| ts-node | `ts-node app.ts` | Optional | Older; largely replaced by the options above. |

### What "type stripping" can and cannot handle

**Type stripping** means Node replaces type annotations with whitespace and runs the rest unchanged. That only works for syntax that has no runtime meaning, called **erasable syntax**: type annotations, `interface`, `type` aliases, generics, `as` casts, `import type`.

Some TypeScript features generate real JavaScript, so they cannot simply be erased:

| Non-erasable feature | Why | Erasable alternative |
| --- | --- | --- |
| `enum Color { Red }` | Creates a runtime object | `const Color = { Red: 0 } as const` plus a union type |
| `namespace X { const a = 1 }` | Creates a runtime object | ES modules |
| Parameter properties `constructor(private x: number)` | Generates `this.x = x` | Declare the field and assign it |
| Legacy decorators with metadata | Generate runtime code | Use `tsc` or SWC (needed for [[nestjs]]) |

Node throws `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` if it meets these. The flag `--experimental-transform-types` handles enums and namespaces, but it is experimental. The cleaner approach is the tsconfig option `"erasableSyntaxOnly": true` (TypeScript 5.8+), which makes `tsc` report those features as errors so you never write them.

Two other rules when running `.ts` natively:

- Relative imports must include the real extension: `import { x } from './math.ts'`. Node does not guess extensions. To let `tsc` accept that and still emit `./math.js` when you build, enable `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` (TypeScript 5.7+).
- Node does not strip `.ts` files inside `node_modules`. Published packages must ship JavaScript.

### The tsconfig settings that matter for Node

`tsconfig.json` tells `tsc` how to check and compile your project. The important options for a Node app:

| Option | Recommended | Meaning |
| --- | --- | --- |
| `module` | `"nodenext"` | Follow Node's real module rules: `package.json` `"type"`, `.mts`/`.cts`, ESM vs CommonJS (see [[modules-esm-commonjs]]). Implies `moduleResolution: "nodenext"`. |
| `target` | `"es2023"` or newer | Which JS version to output. Modern Node supports recent syntax, so little needs downlevelling. |
| `strict` | `true` | Turns on the strict family, including `strictNullChecks` (no silent `undefined`) and `noImplicitAny`. |
| `verbatimModuleSyntax` | `true` | Imports are emitted exactly as written; type-only imports must say `import type`. Matches how strippers behave. |
| `erasableSyntaxOnly` | `true` if running with Node directly | Forbid enums, namespaces with values, parameter properties. |
| `rootDir` / `outDir` | `"src"` / `"dist"` | Where sources live and where compiled JS goes. |
| `types` | `["node"]` | Which global type packages to include. |
| `skipLibCheck` | `true` | Skip checking `.d.ts` files of dependencies; faster, rarely hides real bugs. |
| `noEmit` | `true` if Node runs `.ts` directly | Use `tsc` only as a checker. |

Rather than memorising, many teams extend a community base such as `@tsconfig/node24` from the tsconfig/bases repository and override a few options.

TypeScript itself is at major version 6 at the time of writing; version 6 changes several defaults in preparation for the Go-based TypeScript 7 compiler. Setting the options above explicitly keeps your config stable across versions.

### Types for libraries

A **declaration file** (`.d.ts`) contains only types describing a JavaScript module's API. Libraries get types in one of two ways:

- **Bundled types**: the package ships its own `.d.ts` (Fastify, Zod, Vitest). Nothing to install.
- **DefinitelyTyped**: a community repository published under the `@types/` scope. You install, for example, `@types/express` as a dev dependency.

Node's own APIs are typed by `@types/node`. Install the major version that matches your runtime (`@types/node@24` for Node 24) so the editor does not suggest APIs your Node lacks.

```mermaid
flowchart TD
  A["src/*.ts"] --> B{"How do you run it?"}
  B -->|development| C["node --watch src/index.ts"]
  B -->|production option 1| D["node src/index.ts"]
  B -->|production option 2| E["tsc build"]
  E --> F["dist/*.js"]
  F --> G["node dist/index.js"]
  A --> H["tsc --noEmit in editor and CI"]
  H --> I{"type errors?"}
  I -->|yes| J["fail the build"]
  I -->|no| K["ship"]
```

## Explained simply

Think of TypeScript types as sticky notes a careful editor puts on a recipe: "this must be grams, not cups", "this step needs an egg". The cook (Node) does not read sticky notes. Before cooking, someone has to peel them off.

- **Type stripping** is a kitchen assistant who peels off all the sticky notes very quickly without reading them. The recipe still works, but nobody checked whether the notes found a problem.
- **Type checking** (`tsc --noEmit`) is the editor reading every sticky note and shouting "page 3 uses cups but page 1 said grams!". It cooks nothing.
- A few TypeScript features are not sticky notes but extra pages glued into the recipe (enums, namespaces). The quick assistant cannot remove those without breaking the recipe, which is why native stripping refuses them.

So: let the assistant peel notes for speed every day, and have the editor read them before anything goes to customers.

## Example

The examples assume Node 24 LTS (Node 22.18+ also works) and TypeScript 6.

### 1. Simple: run a `.ts` file directly

```ts
// hello.ts
interface User {
  name: string;
  age: number;
}

const u: User = { name: 'Ana', age: 30 };
console.log(`${u.name} is ${u.age}`);
```

```bash
node hello.ts
```

Expected output:

```text
Ana is 30
```

Now try an enum, which is not erasable:

```ts
// color.ts
enum Color { Red, Green }
console.log(Color.Red);
```

```bash
node color.ts
```

Expected output (abridged):

```text
enum Color { Red, Green }
^^^^^^^^^^^^^^^^^^^^^^^^^
...
  code: 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX'
```

### 2. Typical: a project with tsconfig, type checking and a build

```bash
mkdir ts-app && cd ts-app
npm init -y
npm pkg set type=module          # treat .js/.ts as ES modules
npm install -D typescript @types/node@24
mkdir src
```

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "es2023",
    "module": "nodenext",
    "strict": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "rewriteRelativeImportExtensions": true,
    "rootDir": "src",
    "outDir": "dist",
    "types": ["node"],
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

```ts
// src/math.ts
export type Stats = { min: number; max: number; mean: number };

export function stats(xs: number[]): Stats {
  const sum = xs.reduce((a, b) => a + b, 0);
  return { min: Math.min(...xs), max: Math.max(...xs), mean: sum / xs.length };
}
```

```ts
// src/index.ts
import { stats, type Stats } from './math.ts'; // .ts extension is required by Node
const result: Stats = stats([4, 8, 15, 16, 23, 42]);
console.log(result);
```

```json
// package.json "scripts" section
{
  "dev": "node --watch src/index.ts",
  "typecheck": "tsc --noEmit",
  "build": "tsc",
  "start": "node dist/index.js"
}
```

```bash
npm run typecheck && node src/index.ts
npm run build && npm start
head -1 dist/index.js
```

Expected output:

```text
{ min: 4, max: 42, mean: 18 }
{ min: 4, max: 42, mean: 18 }
import { stats } from "./math.js";
```

The compiled file imports `./math.js`: `rewriteRelativeImportExtensions` rewrote the extension, and `import type`-style names like `Stats` were removed.

Now add a mistake and see that only the checker catches it:

```ts
// src/bad.ts
import { stats } from './math.ts';
stats(['1', 2]);                                 // wrong element type
class A { constructor(private x: number) {} }    // parameter property: not erasable
```

```bash
npx tsc --noEmit
```

Expected output:

```text
src/bad.ts(2,8): error TS2322: Type 'string' is not assignable to type 'number'.
src/bad.ts(3,23): error TS1294: This syntax is not allowed when 'erasableSyntaxOnly' is enabled.
```

### 3. Real-world: a typed HTTP server with validated config and library types

This server reads its port from an environment variable, validates it, and uses Node's typed `http` API. Types for `node:http` come from `@types/node`.

```ts
// src/config.ts
export type Config = { port: number; env: 'development' | 'production' };

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) throw new Error(`Invalid PORT: ${env.PORT}`);
  const mode = env.NODE_ENV === 'production' ? 'production' : 'development';
  return { port, env: mode }; // the literal union type stops typos like 'prod'
}
```

```ts
// src/server.ts
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);

type Route = (req: IncomingMessage, res: ServerResponse) => void;

const routes: Record<string, Route> = {
  '/health': (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, env: config.env }));
  },
};

createServer((req, res) => {
  const handler = routes[req.url ?? '']; // req.url is string | undefined: strict mode forces us to handle it
  if (!handler) {
    res.writeHead(404).end();
    return;
  }
  handler(req, res);
}).listen(config.port, () => console.log(`listening on ${config.port} (${config.env})`));
```

```bash
PORT=4000 node src/server.ts &
curl -s localhost:4000/health
PORT=abc node src/server.ts
```

Expected output:

```text
listening on 4000 (development)
{"ok":true,"env":"development"}
file:///.../src/config.ts:5
  if (!Number.isInteger(port) || port <= 0) throw new Error(`Invalid PORT: ${env.PORT}`);
                                                  ^
Error: Invalid PORT: abc
    at loadConfig (file:///.../src/config.ts:5:51)
```

Stack traces point at the right `.ts` lines because stripping replaces types with spaces instead of removing them, so line and column positions do not move.

## Pitfalls

- **Thinking `node app.ts` type-checks.** It does not. A program full of type errors runs happily. Always run `tsc --noEmit` in CI, and treat its failure as a failed build.
- **Leaving out file extensions.** `import './math'` fails under Node's ESM rules with `ERR_MODULE_NOT_FOUND`. Use `./math.ts` with native stripping, or `./math.js` if you compile with `tsc` without the rewrite option.
- **Using `moduleResolution: "node"` (or `node10`) in a modern project.** It models old CommonJS-only resolution and accepts imports that will crash at runtime. Use `"module": "nodenext"`, which sets the matching resolution.
- **Mismatched `@types/node`.** Installing the newest `@types/node` while running an older Node lets you call APIs that do not exist at runtime. Pin the major to your Node version.
- **Importing types as values.** With `verbatimModuleSyntax`, `import { Stats } from './math.ts'` where `Stats` is only a type is an error (it would be a runtime import of something that does not exist). Write `import { type Stats }` or `import type { Stats }`.
- **Expecting Node to read `tsconfig.json`.** Native stripping ignores it, including `paths` aliases. Use Node's own `imports` field in `package.json` (`"#lib/*"`) for aliases, or use tsx or a bundler.
- **Shipping `.ts` in an npm package.** Node refuses to strip files under `node_modules`. Libraries must publish compiled `.js` plus `.d.ts` (set `declaration: true`).

> **Note:** Running and checking are different jobs. Use a fast runner for running, and `tsc --noEmit` as the single source of truth for type errors.

## Revision questions

<details>
<summary>What is the difference between type stripping and type checking?</summary>

Type stripping removes type annotations so the code can run, without examining whether the types are correct. Type checking analyses the whole program and reports type errors but does not need to produce runnable code. Node and tools like tsx and esbuild only strip; `tsc` checks.

</details>

<details>
<summary>Why does `node app.ts` reject an `enum` but accept an `interface`?</summary>

An interface exists only at compile time and can be erased with no effect. An enum compiles into a real JavaScript object, so removing it would break code that uses it at runtime. Node's default mode only handles erasable syntax.

</details>

<details>
<summary>Which `module` setting should a Node app use, and why?</summary>

`"nodenext"`, because it makes TypeScript follow Node's actual rules for ESM and CommonJS (the `type` field, file extensions, `exports` maps), so code that type-checks also resolves correctly at runtime.

</details>

<details>
<summary>What would happen if you install `@types/node@26` but deploy on Node 22?</summary>

Type checking would allow APIs added after Node 22, and the code would compile but throw at runtime (for example "is not a function") when it calls one of them. Match the `@types/node` major to the runtime.

</details>

<details>
<summary>Why are stack traces from natively stripped `.ts` files still accurate?</summary>

Node replaces type syntax with whitespace instead of deleting it, so every remaining character keeps its original line and column. No source map is needed.

</details>

<details>
<summary>Practical: rewrite `enum Status { Active, Banned }` in erasable form, keeping a `Status` type.</summary>

```ts
export const Status = { Active: 'active', Banned: 'banned' } as const;
export type Status = (typeof Status)[keyof typeof Status]; // 'active' | 'banned'

function canLogin(s: Status) { return s === Status.Active; }
```

</details>

## Related

- [[modules-esm-commonjs]]
- [[npm-packages]]
- [[nestjs]]
- [[testing-node]]
- [[node-basics]]
