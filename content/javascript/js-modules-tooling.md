---
title: "Modules and build tooling"
summary: "How JavaScript code is split and shipped: ES modules vs CommonJS, bundlers (Vite, esbuild, webpack, Rollup, Rolldown), tree shaking, code splitting, transpiling, and the package.json fields that matter."
parent: null
order: 70
level: intermediate
tags: [javascript, modules, bundlers, tooling]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
  - https://nodejs.org/api/esm.html
  - https://nodejs.org/api/packages.html
  - https://vite.dev/guide/
  - https://esbuild.github.io/
  - https://webpack.js.org/concepts/
  - https://rollupjs.org/introduction/
---

## TL;DR

A **module** is a file with its own scope that exports some names and imports others. Today the standard is **ES modules (ESM)** (`import`/`export`), with the older **CommonJS (CJS)** (`require`/`module.exports`) still common in Node. **Bundlers** (Vite, esbuild, webpack, Rollup) combine, optimise and transform many modules into files browsers can load quickly, using **tree shaking** to drop unused code and **code splitting** to load code on demand. `package.json` tells tools how to resolve and run your package.

## Explained simply

### The problem, before any jargon

In the early days of the web, a page loaded several scripts one after another, and they all shared one global space. If two scripts both defined a variable called `user`, one silently overwrote the other. If script B needed a function from script A, A had to be listed first, and nothing warned you if you got the order wrong. As apps grew to thousands of files, this became unmanageable.

A **module** fixes this. It is a file with its own private scope that says explicitly what it offers to others (**exports**) and what it needs from others (**imports**). With modules, the dependencies are written down, so tools can read them. That second part is what makes build tools possible: once a tool can see who needs what, it can combine files, drop unused code and load pieces on demand.

### The picture to keep in your head

Picture a big cookbook written by many authors.

- Each **recipe** is a module. It lists the ingredients it borrows from other recipes (imports) and the dishes it offers to others (exports).
- A **bundler** (Vite, esbuild, webpack, Rollup) is the print shop. It starts from the recipe you actually cook (the **entry point**), follows every reference to build a map of who depends on whom (the **module graph**), and prints a compact book.
- **Tree shaking** is the print shop leaving out recipes nobody references, like shaking a tree so dead leaves fall off.
- **Code splitting** is printing the book in volumes, so a reader fetches the dessert volume only when they open the dessert page.
- **Transpiling** translates new dialects (TypeScript, JSX, brand-new syntax) into text the reader's browser understands. **Minifying** shortens names and removes spaces to save paper.
- `package.json` is the cover page: title, edition number, which reference books are needed, and which chapter is the main entrance.

Where the analogy breaks: real cookbook readers do not run the recipes. A bundler must be careful not to remove a recipe that does something just by being loaded (a **side effect**, such as registering a global handler), even if nothing references it by name.

### Step by step: from three files to one small bundle

Suppose you have three files:

```js
// math.js
export function add(a, b) { return a + b; }
export function mul(a, b) { return a * b; }

// format.js
export function money(n) { return "$" + n.toFixed(2); }

// main.js (the entry point)
import { add } from "./math.js";
import { money } from "./format.js";
console.log(money(add(1, 2)));
```

1. The bundler opens `main.js`, the entry point, and reads its two `import` lines. Because `import` is **static** (the paths are fixed text, decided before the code runs), it can do this without running anything.
2. It follows those imports to `math.js` and `format.js`, reading their imports in turn. The graph is: main needs math and format.
3. It records which names are actually used. `add` and `money` are used. `mul` is exported but nobody imports it.
4. **Tree shaking:** `mul` is removed from the output, since it has no side effects and nobody uses it.
5. It joins the remaining code into one file, **minifies** it (short names, no whitespace) and writes it with a hashed filename such as `app.3f9a1c.js`. The hash changes only when the content changes, so browsers can cache the file for a long time.
6. If `main.js` used `const page = await import("./settings.js")`, the bundler would put `settings.js` in a separate **chunk** that is downloaded only when that line runs. That is code splitting.

### ES modules versus CommonJS, in plain words

Two module systems exist and you will meet both.

- **ES modules (ESM)**: `import x from "x"` and `export const a`. This is the language standard. Imports are fixed at parse time (static), which is what enables tree shaking. Importers see **live** values: if the exporting file later changes an exported variable, importers see the new value. Loading is asynchronous, and top-level `await` is allowed.
- **CommonJS (CJS)**: `const x = require("x")` and `module.exports = ...`. This is Node's older system. `require` runs at runtime and can use computed paths, so tools cannot always tell what will be loaded. You get a **copy** of the exports at the moment of the call.

In Node, a `.js` file is CommonJS by default. It becomes ESM if the nearest `package.json` has `"type": "module"`, or if the file ends in `.mjs`. Mixing them is the usual source of errors such as "require is not defined" or "cannot use import statement outside a module". See [[nodejs/modules-esm-commonjs]].

### What package.json tells tools

- `type`: whether `.js` files are ESM or CommonJS.
- `exports`: which files other code gets when it imports your package (with separate entries for `import` and `require`). This takes precedence over the older `main`.
- `scripts`: named commands such as `dev`, `build`, `test`, run with `npm run <name>`.
- `dependencies` versus `devDependencies`: needed at run time versus only for building and testing.
- `sideEffects: false`: a promise to bundlers that unused files can be safely dropped.
- Version ranges: `^1.2.3` allows minor and patch updates, `~1.2.3` patches only. The **lockfile** records exact versions, so commit it and use `npm ci` in CI for reproducible installs.

### How you will use this

- Starting a new React, Vue or Svelte app: use Vite. It serves files through native ESM in development (fast start) and bundles for production.
- A bundle is too big: add a bundle analyser, check you import from ESM builds (`lodash-es`, not `lodash`), and load rarely used screens with `import()`.
- Publishing a library: ship ESM, add an `exports` map, and mark `sideEffects` accurately.
- Seeing "require is not defined in ES module scope" or "Cannot use import statement outside a module": you have a CommonJS/ESM mismatch. Check `"type"` and the file extension first.
- Remember that transpiling rewrites syntax (optional chaining, JSX, TypeScript types), while polyfilling adds missing runtime features (`Array.prototype.at`). Syntax cannot be polyfilled and APIs cannot be transpiled.

## Core idea

### Why modules

Before modules, scripts shared one global scope, so load order mattered and names collided. Modules give each file its own scope, explicit dependencies, and the ability to load only what you need. Module systems you will meet:

| System | Syntax | Loading | Where | Notes |
| --- | --- | --- | --- | --- |
| Global scripts / IIFE | script tags with a src attribute, `(function(){})()` | Synchronous, ordered | Legacy browsers | Manual namespace; no dependency graph |
| CommonJS (CJS) | `const x = require("x")`, `module.exports = ...` | Synchronous, at runtime | Node.js (default for `.js` historically) | Dynamic; values are copied at require time |
| AMD (RequireJS) | `define(["dep"], fn)` | Async | Old browser apps | Largely obsolete |
| UMD | Wrapper detecting AMD/CJS/global | Mixed | Libraries targeting everything | Legacy distribution format |
| ES modules (ESM) | `import x from "x"`, `export const a` | Static analysis, async loading | Browsers (script tags with type "module"), Node, Deno, Bun, bundlers | The language standard (ES2015) |
| Import maps / URL imports | an import map script tag (type "importmap") | Native in browsers | Buildless setups | Map bare names to URLs |

### ESM versus CJS

```mermaid
flowchart LR
  A["Source files<br/>ESM + CJS + TS"] --> B["Resolve imports"]
  B --> C["Transform<br/>TS, JSX, Babel"]
  C --> D["Bundle graph"]
  D --> E["Tree shake + minify"]
  E --> F["Split chunks<br/>hashed filenames"]
```

| Aspect | ESM | CJS |
| --- | --- | --- |
| Syntax | `import` / `export` | `require` / `module.exports` |
| Analysis | **Static**: imports are fixed at parse time, so tools can tree shake | Dynamic: `require` can be called anywhere with computed paths |
| Bindings | **Live read-only bindings**: importers see later updates to the exported variable | **Copies** (of the object or primitives at require time) |
| Loading | Asynchronous, in phases (parse, instantiate, evaluate) | Synchronous |
| Top-level `await` | Allowed | Not allowed |
| `this` at top level | `undefined` | `module.exports` |
| `__dirname`, `__filename` | Not available; use `import.meta.dirname` / `import.meta.filename` (Node 20.11+) or `import.meta.url` | Available |
| Strict mode | Always | Opt-in |
| Cycles | Work through live bindings (watch for TDZ errors) | Partially built exports object seen by the cycle |
| File extension in Node | `.mjs`, or `.js` with `"type": "module"` | `.cjs`, or `.js` by default |
| Interop | `import cjs from "./x.cjs"` works; named imports from CJS only if detectable | `require(esm)` is supported in recent Node (stable from 22.12/20.19, only for modules without top-level await); otherwise use dynamic `import()` |

### ESM syntax tour

```js
// math.js
export const PI = 3.14159;                 // named export
export function area(r) { return PI * r * r; }
export default class Circle {}             // one default export per module
export { area as circleArea };             // rename on export
export * from "./other.js";                // re-export everything (barrel files)

// main.js
import Circle, { PI, area as a } from "./math.js";   // default + named, rename
import * as math from "./math.js";                    // namespace object
import "./side-effects.js";                           // run for side effects only
const mod = await import("./heavy.js");               // dynamic import returns a promise
import data from "./data.json" with { type: "json" }; // import attributes (current engines)
```

Notes: imports are hoisted and evaluated before the module body; browsers require full paths with extensions (or an import map); `import.meta.url` gives the module's URL; modules are **singletons** (evaluated once, cached) and deferred by default in browsers.

### What a bundler does

A **bundler** starts at **entry points**, follows imports to build a **module graph**, transforms files (TypeScript, JSX, CSS, assets), and emits optimised **bundles/chunks**. Why bundle at all? Fewer requests (less relevant with HTTP/2 and HTTP/3), npm packages resolved from `node_modules`, non-JS assets, minification, tree shaking, cache-friendly hashed filenames.

Key features:

- **Tree shaking**: dead-code elimination that removes exports nobody imports. It relies on static ESM and on knowing which code has no **side effects**.
- **Code splitting**: separate chunks loaded on demand with dynamic `import()` (per route, per heavy component); shared dependencies are extracted into common chunks.
- **Minification**: shorten names, remove whitespace (terser, esbuild, SWC, Oxc).
- **Source maps**: map built code back to source for debugging.
- **Hot module replacement (HMR)**: swap changed modules in the running page without a full reload.
- **Asset handling**: images, fonts, CSS modules, PostCSS/Tailwind, environment variables (`import.meta.env.VITE_*`, never put secrets in them: they are inlined into client code).
- **Polyfilling and targets**: output syntax for chosen browsers (`browserslist` or `build.target`).

### Bundlers and build tools (every kind)

| Tool | Language / core | Strengths | Trade-offs | Use when |
| --- | --- | --- | --- | --- |
| **Vite** | Dev server using native ESM and esbuild pre-bundling; production builds with Rollup (Rolldown, a Rust Rollup-compatible bundler, is being adopted in newer releases; check the current docs) | Instant start, fast HMR, simple config, framework plugins | Dev and prod pipelines differ slightly | Default for new SPA/library projects (React, Vue, Svelte) |
| **esbuild** | Go | Extremely fast bundling, transpiling and minifying; used inside many tools | Fewer plugin hooks, limited code-splitting and CSS features, no type checking | Libraries, tooling, quick bundles |
| **webpack** | JavaScript | Most mature, huge plugin/loader ecosystem, Module Federation (micro-frontends) | Slower, complex config | Large legacy apps, custom loaders |
| **Rollup** | JavaScript | Clean ESM output, best for libraries, excellent tree shaking | Needs plugins for CJS and assets | Publishing libraries |
| **Rolldown / Oxc** | Rust | Rollup-compatible API at native speed | Newer; still maturing | Vite's future bundler, fast builds |
| **Parcel** | Rust core (SWC, lightningcss) | Zero config | Less control | Prototypes, small apps |
| **SWC / Babel** | Rust / JavaScript | Transpilers, not bundlers: convert modern syntax, JSX, TypeScript | Babel is slower but has the largest plugin set | Next.js uses SWC; Babel for custom syntax plugins |
| **tsc** | TypeScript | Type-checks and emits JS | Slow as a bundler; does not bundle | Type checking (`--noEmit`) plus emit for libraries |
| **Turbopack** | Rust | Incremental bundler built for Next.js | Tied to Next.js, evolving | Next.js dev and builds (default in recent Next.js versions) |
| **Bun / Deno bundlers** | Zig / Rust runtimes | Built into the runtime | Less ecosystem | Runtime-native workflows |
| **Turborepo / Nx** | Task runners | Cache and orchestrate builds across a monorepo | Another layer | Monorepos |

### Transpiling versus polyfilling

- **Transpiling** rewrites new syntax into older syntax (optional chaining, classes, JSX, TypeScript types). Tools: Babel, SWC, esbuild, tsc.
- **Polyfilling** adds missing runtime APIs (`Promise.allSettled`, `Array.prototype.at`) using libraries like core-js. Syntax cannot be polyfilled; APIs cannot be transpiled.
- Choose targets from your actual users (`browserslist`); over-transpiling bloats bundles.
- TypeScript is erased by transpilers; type checking is a separate step (`tsc --noEmit` in CI). Node 22.18+ and newer can run `.ts` files by stripping types for erasable syntax; check your Node version before depending on it.

### Tree shaking in practice

Tree shaking works when:

1. You use ESM (`import { debounce } from "lodash-es"`, not `require("lodash")`).
2. Code is side-effect free: modules that run code at import time cannot be removed safely. Libraries declare `"sideEffects": false` (or a list of files with side effects) in `package.json`.
3. You avoid patterns that defeat static analysis (barrel files re-exporting everything in some setups, `export default { ... }` of large objects, classes with static initialisers).
4. The minifier can prove purity (`/*#__PURE__*/` annotations mark calls as removable).

Check results with bundle analysers (`rollup-plugin-visualizer`, `vite-bundle-visualizer`, webpack-bundle-analyzer, `source-map-explorer`).

### package.json essentials

| Field | Purpose |
| --- | --- |
| `name`, `version` | Identity; version follows **semver** (`MAJOR.MINOR.PATCH`) |
| `type` | `"module"` makes `.js` files ESM; default is `"commonjs"` |
| `main` | Legacy entry (CJS) |
| `module` | Non-standard ESM entry hint used by bundlers |
| `exports` | Modern entry map with conditions (`import`, `require`, `types`, `default`) and subpath encapsulation; takes precedence over `main` |
| `types` / `typings` | TypeScript declaration entry |
| `files` | Whitelist of files published to npm |
| `bin` | CLI executables |
| `scripts` | Task runner: `dev`, `build`, `test`, `lint`; `pre`/`post` hooks; `npm run name` |
| `dependencies` | Needed at runtime |
| `devDependencies` | Build/test tools only |
| `peerDependencies` | Host-provided packages (e.g. React for a UI library) |
| `optionalDependencies` | Install failures tolerated |
| `engines` | Supported Node versions (advisory unless `engine-strict`) |
| `sideEffects` | Tree-shaking hint |
| `workspaces` | Monorepo packages |
| `overrides` / `resolutions` | Force transitive dependency versions |
| `private` | Prevents accidental publishing |

Version ranges: `^1.2.3` allows minor and patch updates (`<2.0.0`), `~1.2.3` allows patches only, exact `1.2.3` pins. The **lockfile** (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`) records exact resolved versions and integrity hashes; commit it and install with `npm ci` in CI for reproducible builds. Package managers: npm, pnpm (content-addressable store, strict `node_modules`), Yarn, Bun.

A dual-package `exports` example:

```json
{
  "name": "my-lib",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "sideEffects": false
}
```

## Example

### 1. Live bindings versus copies

```js
// counter.mjs (ESM)
export let count = 0;
export function inc() { count++; }

// main.mjs
import { count, inc } from "./counter.mjs";
console.log(count); // 0
inc();
console.log(count); // 1  (live binding; importers cannot assign: count = 5 throws TypeError)
```

```js
// counter.cjs (CommonJS)
let count = 0;
module.exports = { count, inc() { count++; } };

// main.cjs
const c = require("./counter.cjs");
c.inc();
console.log(c.count); // 0  (the number was copied into the exports object)
```

### 2. Code splitting with dynamic import (Vite or any bundler)

```ts
// Loaded only when the user opens the chart page
button.addEventListener("click", async () => {
  const { renderChart } = await import("./chart.ts");  // becomes a separate chunk
  renderChart(document.querySelector("#chart")!);
});
```

```bash
$ npm run build
dist/assets/index-3f9a1c.js    42.1 kB   # illustrative sizes
dist/assets/chart-a81b22.js   128.4 kB   # fetched only on click
```

### 3. Minimal Vite project

```bash
npm create vite@latest my-app -- --template react-ts
cd my-app && npm install
npm run dev        # dev server with HMR
npm run build      # production build into dist/
npm run preview    # serve the built output locally
```

```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { target: "es2022", sourcemap: true },
  resolve: { alias: { "@": "/src" } },
});
```

### 4. esbuild from the CLI

```bash
npx esbuild src/index.ts --bundle --minify --sourcemap --target=es2022 --format=esm --outfile=dist/app.js
```

### 5. Making tree shaking work

```js
// good: named import from an ESM build; unused functions are dropped
import { debounce } from "lodash-es";

// bad: pulls the whole CommonJS library into the bundle
const _ = require("lodash");
```

## Pitfalls

- Mixing ESM and CJS without understanding the rules: `require()` of an ESM package fails on older Node (`ERR_REQUIRE_ESM`), and `__dirname` is undefined in ESM. Use `import()` or upgrade Node.
- Importing a barrel file (`index.ts` re-exporting hundreds of modules) can pull in far more code than expected if tree shaking cannot prove purity; import from the specific path or set `sideEffects` correctly.
- Putting secrets in client-side environment variables (`VITE_*`, `NEXT_PUBLIC_*`): they are inlined into the bundle and visible to everyone.
- Forgetting file extensions in Node ESM and browsers (`./util` instead of `./util.js`), or mismatched `exports` conditions that make TypeScript or bundlers resolve the wrong build.
- Shipping untranspiled modern syntax to old browsers, or the opposite: transpiling everything to ES5 and growing bundles. Pick targets deliberately.
- Circular imports between modules: with ESM you may hit a TDZ `ReferenceError` or get `undefined` values depending on evaluation order; restructure shared code into a third module.
- Not committing the lockfile or using `npm install` in CI, which leads to "works on my machine" builds and supply-chain surprises. Prefer `npm ci`, review dependency updates, and consider `npm audit`.
- Dependencies versus devDependencies mistakes: a runtime package in `devDependencies` breaks production installs that omit dev dependencies.
- Duplicate package versions (two copies of React) caused by wrong `peerDependencies` or overrides produce hook errors; inspect with `npm ls react`.

> **Note:** Tooling names and defaults change quickly (Vite's bundler, Node's TypeScript support, `require(esm)`). Treat the versions in this page as of December 2026 and confirm in the official docs before configuring a new project.

## Revision questions

<details>
<summary>What are the main differences between ES modules and CommonJS?</summary>

ESM uses static `import`/`export`, is analysed at parse time (enabling tree shaking), loads asynchronously, has live read-only bindings, supports top-level `await`, and is always strict. CJS uses `require`/`module.exports`, executes synchronously at runtime, exports are plain values copied at require time, and `__dirname`/`__filename` are available. In Node the format is chosen by file extension or `"type"` in `package.json`.

</details>

<details>
<summary>What is tree shaking and what must be true for it to work?</summary>

It is dead-code elimination of unused exports at bundle time. It requires static ESM imports/exports (not `require`), code the bundler can prove has no side effects (`"sideEffects": false`, pure annotations), and modern builds of dependencies (for example `lodash-es`). Verify with a bundle analyser.

</details>

<details>
<summary>Why did Vite feel so much faster than webpack in development?</summary>

Vite serves source files as native ES modules to the browser on demand and pre-bundles dependencies once with esbuild, so it does not need to bundle the whole app before starting, and HMR only invalidates the changed module chain. Webpack bundled the full graph (though modern webpack and Rspack/Turbopack have narrowed the gap). Production builds still bundle (Rollup, moving to Rolldown).

</details>

<details>
<summary>What is the difference between transpiling and polyfilling, and between a transpiler and a bundler?</summary>

Transpiling rewrites syntax (JSX, TypeScript, optional chaining) into code the target understands; polyfilling provides missing runtime APIs (`Array.prototype.at`). A transpiler (Babel, SWC, tsc) converts individual files, whereas a bundler (Rollup, webpack, esbuild, Vite build) resolves the import graph and combines, splits and minifies files.

</details>

<details>
<summary>What does `^1.4.2` mean in package.json, and why do we have a lockfile and `npm ci`?</summary>

It allows any version `>=1.4.2 <2.0.0` (minor and patch updates under semver). The lockfile pins the exact resolved versions and integrity hashes of the whole tree, and `npm ci` installs exactly that, failing if it disagrees with `package.json`, giving reproducible and faster CI builds.

</details>

<details>
<summary>What is the `exports` field in package.json for?</summary>

It defines a package's public entry points with conditions (`import`, `require`, `types`, `default`) and blocks deep imports of unlisted files (encapsulation). It takes precedence over `main`, and lets a package ship both ESM and CJS builds (dual package) with matching types.

</details>

## Related

- [[nodejs/modules-esm-commonjs]] for Node's module resolution and interop details
- [[nodejs/npm-packages]] for publishing, semver and lockfiles in practice
- [[typescript-basics]] for how TypeScript compiles and type-checks separately from bundling
- [[react/react-fundamentals]] for JSX compilation and the React toolchain
- [[react/nextjs-production]] for how a framework wraps bundling, splitting and deployment
- [[browser-rendering]] for why bundle size and chunking affect load performance
- [[backend/web-security-cors-csp]] for supply-chain and CSP considerations around loaded scripts
