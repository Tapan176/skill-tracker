---
title: "Modules: ESM and CommonJS"
summary: "Node's two module systems: CommonJS (require, module.exports) and ES modules (import, export). How Node decides which one a file uses, the package.json type and exports fields, how resolution works, and how the two interoperate, including require(esm)."
parent: node-basics
order: 20
level: beginner
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/modules.html
  - https://nodejs.org/api/esm.html
  - https://nodejs.org/api/packages.html
  - https://nodejs.org/api/module.html
  - https://nodejs.org/en/learn/modules/publishing-a-package
---

## TL;DR

A **module** is a file whose variables are private unless it explicitly exports them. Node has two module systems: the older **CommonJS** (`require()` and `module.exports`) and the standard **ES modules** or **ESM** (`import` and `export`), which is also what browsers use. Node picks the system per file: `.mjs` is always ESM, `.cjs` is always CommonJS, and `.js` follows the nearest `package.json` `"type"` field (`"module"` or `"commonjs"`). New projects should use ESM; since Node 22.12 (and 20.19) CommonJS code can even `require()` most ES modules, which removed the biggest interop pain.

## Explained simply

### The problem, before any jargon

A real Node.js program is spread over many files: one for database code, one for routes, one for helpers, plus hundreds of files from packages you installed. If every file shared one big pool of variables, two files that both define `config` would silently overwrite each other, and you could never tell which file depends on which.

A **module** fixes this. Each file gets its own private space for variables, and it chooses what to share. Sharing something is called **exporting** it; using something another file shared is called **importing** it. The confusing part in Node is that there are two different module systems with different syntax and rules, and Node decides per file which one applies. Most "cannot use import statement outside a module" or "require is not defined" errors come from that choice.

### The picture to keep in your head

Think of every file as a shop in a shopping centre.

- Everything inside the shop is private. Only what is placed in the shop window (the **exports**) can be taken by other shops.
- The older system, **CommonJS** (CJS), works like phoning a supplier and waiting on the line until your order is packed. You call `require('./other')` and everything stops until that file has been loaded and run; then you get whatever it put in `module.exports`. You can phone at any moment, even inside an `if`. That is **synchronous** loading.
- The newer system, **ES modules** (ESM), is part of the JavaScript language and also used by browsers. It works like a supermarket that publishes its whole shopping list before opening: every `import` line sits at the top of the file with a fixed string, so Node can read all the lists, fetch every file, and only then start running code. Because the list is known in advance, bundlers can drop unused items (**tree shaking**), and loading can wait on asynchronous work, which is why ESM allows `await` at the top level of a file.
- A sign on the shopping centre's door says which system the ordinary `.js` shops inside use: the `"type"` field in the nearest `package.json` file (`"module"` for ESM, `"commonjs"` or missing for CJS). "Nearest" means Node checks the file's folder, then its parent, and so on.
- A shop can override the door sign with its own: a `.mjs` file is always ESM, a `.cjs` file is always CommonJS.
- Shops run once. The first import or require runs the file; every later one gets the same, already built window from the **module cache**.

The text inside `import '...'` or `require('...')` is the **specifier**, and turning it into a real file is **resolution**: `node:fs` is a built-in, `./utils.js` is relative to the importing file, and a bare name like `express` is looked up in `node_modules` folders, starting next to the file and moving up.

### Step by step: what Node does with a small ESM project

Folder contents:

```text
app/
  package.json      { "type": "module" }
  index.js          import { add } from './math.js'; console.log(add(2, 3));
  math.js           console.log('math loaded'); export function add(a, b) { return a + b; }
```

You run `node index.js`.

1. **Pick the system for `index.js`.** Its extension is `.js`, so Node finds the nearest `package.json`, which says `"type": "module"`. It is ESM.
2. **Parse before running.** Node reads `index.js` and finds one static import with the specifier `'./math.js'`. No code has run yet.
3. **Resolve.** `./math.js` is relative, so it means `app/math.js`. ESM does no guessing: if you had written `'./math'` without `.js`, Node would stop here with `ERR_MODULE_NOT_FOUND`.
4. **Pick the system for `math.js`.** Same folder, same `package.json`: ESM. It has no imports of its own.
5. **Link.** Node connects `index.js`'s `add` to `math.js`'s exported `add`.
6. **Run, dependencies first.** `math.js` runs and prints `math loaded`. Then `index.js` runs and prints `5`.

Now the CommonJS version: rename to `math.cjs` with `module.exports = { add }` and `index.cjs` with `const { add } = require('./math.cjs')`, and run `node index.cjs`.

1. The `.cjs` extension decides: CommonJS. No `package.json` check needed.
2. Node starts running `index.cjs` from its first line immediately.
3. It reaches `require('./math.cjs')`, pauses `index.cjs`, loads and runs `math.cjs` (printing `math loaded`), and hands back its `module.exports` object.
4. `index.cjs` continues and prints `5`. If it called `require('./math.cjs')` again, Node would return the cached object and `math loaded` would not print a second time.

| | ESM run | CommonJS run |
| --- | --- | --- |
| Decided by | `"type": "module"` | `.cjs` extension |
| When imports are found | before any code runs | when the `require` line executes |
| Extension in `./math` | required | optional (Node tries `.js`, `.json`, `index.js`) |
| Output | `math loaded`, `5` | `math loaded`, `5` |

### Mixing the two

- ESM can import a CommonJS file: you get its `module.exports` as the default import, and named imports work when Node can spot them by scanning the source.
- CommonJS can always load ESM with `await import('./x.js')`, which returns a promise.
- Since Node 22.12 (and 20.19), CommonJS can also `require()` most ES modules directly. This fails with `ERR_REQUIRE_ASYNC_MODULE` if that module uses top-level `await`, because `require` cannot wait.
- Inside ESM, the CommonJS helpers `require`, `module`, `__filename` and `__dirname` do not exist. Use `import`, `export`, `import.meta.filename` and `import.meta.dirname` instead (or `createRequire` from `node:module` when you truly need `require`).

### What a package's `exports` field does

A published package's `package.json` can list an `"exports"` map. It decides which paths outsiders may import (anything not listed fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`) and can point `import` users and `require` users at different files.

### How you will use this

- New projects: put `"type": "module"` in `package.json`, write full relative paths with `.js`, and use the `node:` prefix for built-ins (`node:fs`).
- "Cannot use import statement outside a module": the file is being treated as CommonJS; set `"type"` or rename it to `.mjs`.
- "require is not defined in ES module scope": the file is ESM; switch to `import` or rename it to `.cjs`.
- Old config files breaking after switching to ESM: rename them to `.cjs`.
- Publishing a library: define `"exports"`, and keep top-level `await` out of the entry point so CommonJS users can still `require()` it.

## Core idea

### Why modules exist

Without modules, every script shares one global scope, so two files that both define `config` overwrite each other. A module gives each file its own scope and an explicit public interface: it **exports** the things other files may use, and other files **import** them. Modules are also cached: the first import runs the file, and every later import gets the same exported object.

### CommonJS in one paragraph

**CommonJS** (CJS) was Node's original system, designed in 2009 before JavaScript had modules. Node wraps every CJS file in a function that supplies five local variables: `exports`, `require`, `module`, `__filename` and `__dirname`. You export by assigning to `module.exports` (or adding properties to `exports`), and you import with `require('./other')`, which **synchronously** loads, runs and returns the other file's `module.exports`. Because `require` is an ordinary function, you can call it anywhere, even inside an `if`.

### ES modules in one paragraph

**ES modules** (ESM) are part of the JavaScript language itself (ES2015). You write `export function add() {}` or `export default class Foo {}` and import with `import { add } from './math.js'`. Imports are **static**: they must be at the top level with string literals, so tools can analyse the dependency graph before any code runs (this enables **tree shaking**, removing unused exports from bundles). ESM loads asynchronously, which allows **top-level `await`**. For conditional or computed imports, there is the **dynamic** `import()` expression, which returns a promise.

### Side by side

| Feature | CommonJS | ES modules |
| --- | --- | --- |
| Import | `const fs = require('node:fs')` | `import fs from 'node:fs'` |
| Export | `module.exports = { add }` | `export { add }` / `export default` |
| Loading | Synchronous, at runtime | Asynchronous, parsed before running |
| File extension in relative imports | Optional (`./math` works) | Required (`./math.js`) |
| Top-level `await` | No | Yes |
| Current file path | `__filename`, `__dirname` | `import.meta.filename`, `import.meta.dirname` (Node 20.11+), `import.meta.url` |
| Strict mode | Opt-in (`'use strict'`) | Always on |
| `this` at top level | `module.exports` | `undefined` |
| Exports are | A copy of the value at the time you read it | **Live bindings**: if the exporter changes the variable, importers see the new value |
| Used by | Older npm packages, older Node code | The language standard, browsers, Deno, Bun, modern packages |

### How Node decides which system a file uses

```mermaid
flowchart TB
  F["File to load"] --> E{"Extension?"}
  E -->|".mjs"| ESM["ES module"]
  E -->|".cjs"| CJS["CommonJS"]
  E -->|".js"| P{"Nearest package.json type"}
  P -->|"module"| ESM
  P -->|"commonjs"| CJS
  P -->|"missing"| D{"Uses import or export syntax?"}
  D -->|yes| ESM
  D -->|no| CJS
```

The **nearest `package.json`** means: Node looks in the file's folder, then its parent, and so on, and uses the first `package.json` it finds. The last branch is **syntax detection**, enabled by default since Node 22.7 (and 20.19): if a `.js` file has no `"type"` to guide it but contains `import`/`export`, Node runs it as ESM. It is a convenience fallback, not something to rely on; always set `"type"` explicitly in your own projects.

### How module resolution works

**Resolution** is the process of turning the string inside `import '...'` or `require('...')` (the **specifier**) into an actual file.

| Specifier kind | Example | How Node resolves it |
| --- | --- | --- |
| Built-in | `node:fs`, `fs` | Node's own module. The `node:` prefix makes it explicit and can never be shadowed by an npm package |
| Relative | `./utils.js`, `../lib/db.js` | Relative to the importing file (not the current working directory) |
| Absolute or URL | `/opt/app/x.js`, `file:///...` | Exactly that file |
| Bare | `express`, `lodash/merge` | Look in `node_modules/express` in the current folder, then each parent folder up to the root; then use that package's `package.json` `"exports"` (or `"main"`) |

In CommonJS, `require('./utils')` also tries `./utils.js`, `./utils.json`, `./utils.node` and `./utils/index.js`. ESM does **none** of this guessing: you must write the full file name, including the extension, exactly like a browser URL.

### The package.json fields that matter

- **`"type"`**: `"module"` or `"commonjs"` (default). Controls how `.js` files in this package are interpreted.
- **`"main"`**: the old way to name a package's entry point, for example `"main": "./index.js"`.
- **`"exports"`**: the modern entry-point map. It overrides `main` and does two jobs:
  - **Encapsulation**: only listed paths can be imported. `import 'pkg/internal/secret.js'` fails with `ERR_PACKAGE_PATH_NOT_EXPORTED` unless the path is exported.
  - **Conditional exports**: different files for different situations, using **conditions** such as `"import"` (loaded via `import`), `"require"` (loaded via `require`), `"node"`, `"types"` (for TypeScript) and `"default"` (fallback, always last).
- **`"imports"`**: private aliases inside your own package that start with `#`, for example `"#db": "./src/db/index.js"` lets you write `import db from '#db'` from any file in the package.

### Interop between the two systems

| From | Importing | Works? | Notes |
| --- | --- | --- | --- |
| ESM | CommonJS | Yes | `import pkg from './x.cjs'` gives `module.exports` as the default export; named imports work when Node can statically detect them |
| ESM | JSON | Yes | `import data from './data.json' with { type: 'json' }` (import attributes, Node 22+) |
| CommonJS | ESM via `import()` | Yes, always | Returns a promise, so you need `await` or `.then` |
| CommonJS | ESM via `require()` | Yes since Node 22.12 and 20.19 | Called **require(esm)**. Fails with `ERR_REQUIRE_ASYNC_MODULE` if the ES module (or anything it imports) uses top-level `await`. Returns the **module namespace object** (all exports, plus `default`) |
| ESM | `require` | Not as a global | Create one with `createRequire(import.meta.url)` from `node:module` |

```mermaid
flowchart LR
  ESM["ES module file"] -->|"import, default = module.exports"| CJS["CommonJS file"]
  CJS -->|"await import()"| ESM
  CJS -->|"require(), Node 22.12+, no top-level await"| ESM
  ESM -->|"createRequire()"| CJS
```

Before require(esm), package authors shipped **dual packages**: an ESM build and a CJS build, selected with conditional exports. That is still common and still works, but it risks the **dual package hazard**: if an app loads both copies, it gets two separate instances of the library (two caches, two singletons, `instanceof` checks failing). With require(esm) available on all supported Node lines, many libraries now ship ESM only.

## Example

### 1. The same tiny library in both systems

```js
// math.cjs  (CommonJS)
function add(a, b) { return a + b; }
const PI = 3.14159;
module.exports = { add, PI };        // the object other files receive
console.log('math.cjs loaded');      // runs only once, thanks to the module cache
```

```js
// app.cjs
const { add, PI } = require('./math.cjs');
const again = require('./math.cjs');                  // second require: served from cache
console.log(add(2, 3), PI);
console.log('same object?', again === require('./math.cjs'));
console.log(__filename.endsWith('app.cjs'), typeof module, typeof require);
```

```bash
node app.cjs
```

Expected output:

```text
math.cjs loaded
5 3.14159
same object? true
true object function
```

"math.cjs loaded" appears once even though the file is required three times: modules run once and are cached.

### 2. ESM importing ESM, CommonJS and JSON

```js
// strings.mjs
export function shout(s) { return s.toUpperCase() + '!'; }      // named export
export default function whisper(s) { return s.toLowerCase() + '...'; } // default export
```

```json
{ "name": "demo" }
```

Save that JSON as `config.json`, then:

```js
// main.mjs
import whisper, { shout } from './strings.mjs';                 // default + named
import { add } from './math.cjs';                               // named import from CJS (detected statically)
import math from './math.cjs';                                  // default = module.exports
import config from './config.json' with { type: 'json' };       // import attributes, Node 22+
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);                 // a require() for this ESM file

console.log(shout('hi'), whisper('HELLO'));
console.log(add(1, 2), math.PI);
console.log(config.name, require('./config.json').name);
console.log(import.meta.filename.endsWith('main.mjs'), typeof require, typeof module);
```

```bash
node main.mjs
```

Expected output:

```text
math.cjs loaded
HI! hello...
3 3.14159
demo demo
true function undefined
```

`module` is `undefined` in ESM: the CommonJS wrapper variables do not exist there. `import.meta` replaces them.

### 3. A package with `exports`, plus require(esm)

This simulates a published package `tiny-greet` installed in `node_modules`:

```text
pkg/
  package.json                         { "name": "demo-app", "type": "module" }
  index.js
  node_modules/tiny-greet/
    package.json
    dist/index.js                      ESM build
    dist/index.cjs                     CommonJS build
    internal/secret.js                 not exported
```

```json
{
  "name": "tiny-greet",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  }
}
```

```js
// node_modules/tiny-greet/dist/index.js
export const greet = (n) => `Hello ${n} from ESM`;
```

```js
// node_modules/tiny-greet/dist/index.cjs
exports.greet = (n) => `Hello ${n} from CJS`;
```

```js
// index.js  (ESM because the app's package.json says "type": "module")
import { greet } from 'tiny-greet';                   // "import" condition picks dist/index.js
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

console.log(greet('Ada'));
console.log(require('tiny-greet').greet('Ada'));       // "require" condition picks dist/index.cjs

try {
  await import('tiny-greet/internal/secret.js');      // not listed in "exports"
} catch (err) {
  console.log(err.code);
}
```

Expected output:

```text
Hello Ada from ESM
Hello Ada from CJS
ERR_PACKAGE_PATH_NOT_EXPORTED
```

Finally, require(esm). From a CommonJS file, require the ES module from example 2:

```js
// use-esm.cjs
const strings = require('./strings.mjs');   // works on Node 22.12+ / 20.19+
console.log(Object.keys(strings), strings.shout('ok'), strings.default('LOUD'));
```

Expected output:

```text
[ '__esModule', 'default', 'shout' ] OK! loud...
```

You receive the namespace object; the default export is under `.default`. Check support with `node -p "process.features.require_module"` (prints `true`).

## Pitfalls

- **Leaving out the extension in ESM.** `import x from './math'` throws `ERR_MODULE_NOT_FOUND` ("Did you mean to import ./math.js?"). Always write the full file name. In TypeScript projects using `"module": "nodenext"`, you also write `.js` in imports even though the source file is `.ts`.
- **Using `require`, `__dirname` or `module.exports` in an ESM file.** You get `ReferenceError: require is not defined in ES module scope`. Use `import`, `import.meta.dirname` and `export` instead, or `createRequire` for the rare case you need `require`.
- **Mixing `exports = {...}` with `module.exports`.** Reassigning `exports` only changes a local variable; the module still exports the original empty object. Either add properties (`exports.add = add`) or assign `module.exports = {...}`.
- **Forgetting that `"type": "module"` affects every `.js` file in the package**, including config files like `.eslintrc.js` or old scripts. Rename those to `.cjs`, or convert them.
- **Expecting named imports from every CommonJS package.** Node detects named exports by statically scanning the CJS source; packages that build `module.exports` dynamically only offer a default import. Use `import pkg from 'pkg'; const { thing } = pkg;`.
- **Deep-importing package internals.** `import 'lib/dist/utils.js'` breaks as soon as the package adds an `"exports"` map. Import only documented entry points.
- **Top-level `await` in a library that CommonJS users `require()`.** It makes require(esm) fail with `ERR_REQUIRE_ASYNC_MODULE`. Keep library entry points free of top-level await.
- **Relying on syntax detection.** A `.js` file with no `"type"` works by guessing, costs extra parsing, and may behave differently in other tools. Set `"type"` explicitly.

> **Note:** For new code, use ES modules everywhere: put `"type": "module"` in `package.json`, write full relative paths with extensions, use the `node:` prefix for built-ins, and use `import.meta.dirname` instead of `__dirname`.

## Revision questions

<details>
<summary>How does Node decide whether `app.js` is an ES module or CommonJS?</summary>

It looks at the nearest `package.json` up the folder tree: `"type": "module"` means ESM, `"type": "commonjs"` or no `type` means CommonJS. If there is no `type` at all, Node 22.7+ falls back to syntax detection and treats the file as ESM if it contains `import`/`export`. `.mjs` and `.cjs` extensions always override this.

</details>

<details>
<summary>Why does ESM require file extensions in relative imports while CommonJS does not?</summary>

ESM resolution is designed to match how browsers load URLs: the specifier must point to an exact file, with no guessing. CommonJS's resolver tries several extensions and `index.js` files, which is convenient but slower and ambiguous.

</details>

<details>
<summary>What two jobs does the `exports` field in package.json do?</summary>

It limits which paths of the package can be imported (encapsulation, so internals stay private), and it maps each entry point to different files depending on conditions such as `import`, `require`, `types` or `default`.

</details>

<details>
<summary>What would happen if a CommonJS file calls `require()` on an ES module that uses top-level await?</summary>

On Node 22.12+ / 20.19+ the require fails with `ERR_REQUIRE_ASYNC_MODULE`, because `require` is synchronous and cannot wait for the await. The CommonJS file must use `await import()` instead.

</details>

<details>
<summary>What is the dual package hazard?</summary>

When a package ships both ESM and CommonJS builds, an app might load both (one via `import`, one via `require`). It then has two independent copies of the library, with separate state and classes, so singletons duplicate and `instanceof` checks fail across them.

</details>

<details>
<summary>Practical task: convert this CommonJS file to ESM: `const path = require('path'); module.exports = () => path.join(__dirname, 'data');`</summary>

```js
import path from 'node:path';
export default () => path.join(import.meta.dirname, 'data');
```

Also set `"type": "module"` in `package.json` or rename the file to `.mjs`.

</details>

## Related

- [[node-basics]]
- [[npm-packages]]
- [[typescript-node]]
- [[fs-and-path]]
- [[python/modules-packages]]
