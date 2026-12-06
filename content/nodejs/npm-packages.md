---
title: "npm and package management"
summary: "How Node projects declare and install dependencies: package.json, semantic versioning and ranges, lockfiles and npm ci, scripts, dependency types, workspaces for monorepos, pnpm as an alternative, and supply-chain safety."
parent: node-basics
order: 30
level: beginner
tags: [nodejs]
updated: 2026-12-06
sources:
  - https://docs.npmjs.com/cli/v11/configuring-npm/package-json
  - https://docs.npmjs.com/about-semantic-versioning
  - https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json
  - https://docs.npmjs.com/cli/v11/commands/npm-ci
  - https://docs.npmjs.com/cli/v11/using-npm/workspaces
  - https://docs.npmjs.com/cli/v11/using-npm/scripts
  - https://semver.org/
  - https://pnpm.io/motivation
  - https://nodejs.org/api/cli.html#--run
---

## TL;DR

**npm** is the package manager bundled with Node: it downloads libraries (**packages**) from the public **npm registry** into a `node_modules` folder. Your project's `package.json` lists what you depend on, using **semver ranges** like `^4.21.0` that allow safe updates. The **lockfile** (`package-lock.json`) records the exact versions actually installed, so `npm ci` reproduces the same tree on every machine. `package.json` also holds **scripts** (`npm run test`), and **workspaces** let one repo hold several packages. **pnpm** is a popular, faster and stricter alternative with the same basic ideas.

## Core idea

### Key terms

- **Package**: a folder with a `package.json`, usually published to a registry so others can install it.
- **Registry**: the server packages are downloaded from; by default `https://registry.npmjs.org`.
- **Dependency**: a package your code needs. **Transitive dependencies** are the dependencies of your dependencies; a typical app has ten to a hundred times more transitive dependencies than direct ones.
- **`node_modules`**: the folder where installed packages live. It is generated, never edited by hand and never committed to git.
- **Version manager vs package manager**: `nvm`/`fnm` install Node itself; `npm`/`pnpm`/`yarn` install libraries for a project.

npm ships with Node: Node 24 and 26 bundle npm 11 (npm 12 is the newest major and can be installed separately with `npm install -g npm@latest`).

### The anatomy of package.json

```json
{
  "name": "@tapan/notes-api",
  "version": "1.4.2",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "dev": "node --watch --env-file=.env src/server.js",
    "start": "node src/server.js",
    "test": "node --test",
    "lint": "eslint ."
  },
  "dependencies": { "fastify": "^5.12.0" },
  "devDependencies": { "eslint": "^10.16.0" }
}
```

| Field | Meaning |
| --- | --- |
| `name` | Package name; `@tapan/` is a **scope**, a namespace owned by a user or organisation |
| `version` | This package's own semver version |
| `private` | `true` prevents accidental `npm publish`; set it on apps |
| `type` | `module` makes `.js` files ES modules (see [[modules-esm-commonjs]]) |
| `engines` | Which Node versions are supported; npm warns on mismatch |
| `scripts` | Named shell commands run with `npm run <name>` |
| `dependencies` | Needed at runtime in production |
| `devDependencies` | Needed only to develop, build or test (linters, test runners, TypeScript) |
| `peerDependencies` | "I plug into this package, but the app must install it", for example a React component library peer-depends on `react` |
| `optionalDependencies` | Install if possible, ignore failures (often platform-specific binaries) |
| `exports` / `main` | Entry points other code imports (for published libraries) |

### Semantic versioning and ranges

**Semantic versioning** (**semver**) writes versions as `MAJOR.MINOR.PATCH`:

- **PATCH** (1.4.**2**): bug fixes only.
- **MINOR** (1.**4**.0): new features, backwards compatible.
- **MAJOR** (**2**.0.0): breaking changes.

Versions below `1.0.0` mean "unstable": any change may break things. Pre-releases look like `2.0.0-beta.3`.

A **range** in `package.json` says which versions you accept:

| Range | Means | Accepts | Rejects |
| --- | --- | --- | --- |
| `1.2.3` | Exactly that version | 1.2.3 | 1.2.4 |
| `^1.2.3` (**caret**, npm's default) | Same major, at least 1.2.3 | 1.2.9, 1.3.0, 1.9.0 | 2.0.0 |
| `~1.2.3` (**tilde**) | Same major and minor | 1.2.9 | 1.3.0 |
| `^0.2.3` | For 0.x, caret locks the minor | 0.2.5 | 0.3.0 |
| `1.x` or `1` | Any 1.y.z | 1.0.0, 1.9.0 | 2.0.0 |
| `>=1.2.0 <1.4.0` | Explicit bounds | 1.3.0 | 1.4.0 |
| `*` or `latest` | Anything | All | Nothing, which is dangerous |

Semver is a promise made by humans, not enforced by tools, so a "minor" update can still break you. That is why lockfiles exist.

### Lockfiles: ranges in package.json, exact versions in the lock

```mermaid
flowchart LR
  PJ["package.json: ^5.6.0"] --> I["npm install"]
  R[("npm registry")] --> I
  I --> L["package-lock.json: 5.6.2 + hash"]
  I --> NM["node_modules"]
  L --> CI["npm ci on CI or server"]
  CI --> NM2["identical node_modules"]
```

`package-lock.json` records, for every package in the tree, the exact version, where it was downloaded from and an **integrity hash** (a checksum that proves the downloaded file was not altered). Always commit it.

| Command | Reads | Writes lockfile? | Use it when |
| --- | --- | --- | --- |
| `npm install` | `package.json` + lockfile | Yes, if something changed | Developing; adding packages |
| `npm install pkg@^2` | Same | Yes | Adding or upgrading one dependency |
| `npm ci` | Lockfile only (fails if out of sync with `package.json`) | Never; deletes `node_modules` first | CI pipelines, Docker builds, deploys |
| `npm update` | Ranges | Yes | Moving to the newest versions your ranges allow |
| `npm outdated` | Registry | No | Seeing what newer versions exist |

### Dependency resolution and hoisting

npm installs a **flattened** tree: it **hoists** packages to the top of `node_modules` when versions do not conflict, and nests a different version inside the package that needs it when they do. A side effect is **phantom dependencies**: your code can `import` a package you never listed, just because something else pulled it to the top level. It works until that other package drops it.

When a transitive dependency has a bug or vulnerability, you can force a version with **`overrides`** in `package.json` (npm 8.3+), for example `"overrides": { "semver": "^7.6.3" }`. `npm explain <pkg>` (alias `npm why`) shows why a package is installed.

### Scripts

`npm run <name>` runs the matching shell command with `node_modules/.bin` added to the `PATH`, so locally installed tools like `eslint` or `vitest` work without global installs. A few names are special: `npm start`, `npm test`, `npm stop` and `npm restart` work without `run`, and `pre<name>`/`post<name>` scripts run automatically before and after `<name>`.

**Lifecycle scripts** such as `preinstall`, `install` and `postinstall` run automatically during installation, including those of your dependencies. They are needed by packages that compile native code, but they are also the main way malicious packages execute code on your machine.

`node --run <name>` (Node 22+) runs a script directly, faster than `npm run`, but it does not run `pre`/`post` scripts.

`npx <tool>` (or `npm exec`) runs a package's binary, downloading it temporarily if it is not installed, for example `npx create-vite@latest`.

### Workspaces: several packages in one repo

A **monorepo** keeps several related packages in one repository. **Workspaces** (npm 7+) let the root `package.json` list them, for example `"workspaces": ["packages/*"]`. One `npm install` at the root installs everything, creates a single lockfile, and **symlinks** each local package into `node_modules`, so `packages/app` can import `@demo/utils` as if it came from the registry. Run a command in one workspace with `-w <name>` or in all with `--workspaces`.

### npm, pnpm, Yarn and Bun

| | npm | pnpm | Yarn (Berry) | Bun |
| --- | --- | --- | --- | --- |
| Ships with Node | Yes | No | No | No (separate runtime) |
| Storage | Copies into each project | One global **content-addressable store**, hard-linked into projects | Plug'n'Play or `node_modules` | Global cache |
| Disk use and speed | Baseline | Much less disk, fast | Fast | Very fast |
| Phantom dependencies | Possible | Prevented (strict, non-flat `node_modules`) | Prevented with PnP | Possible |
| Lockfile | `package-lock.json` | `pnpm-lock.yaml` | `yarn.lock` | `bun.lock` |
| Dependency install scripts | Run by default | Blocked by default since pnpm 10, allow-listed per package | Run by default | Blocked by default except a trusted list |

Pick one per repo and record it in the `"packageManager"` field (for example `"packageManager": "pnpm@10.34.9"`). Note that **Corepack**, the tool that used to read that field and fetch the right manager automatically, is no longer bundled with Node starting with Node 25; install it separately (`npm install -g corepack`) if you want that behaviour.

### Supply-chain safety

Installing a package means running other people's code with your permissions. Real-world attacks include **typosquatting** (a malicious `expresss`), hijacked maintainer accounts publishing poisoned versions, and self-spreading worms that used `postinstall` scripts to steal tokens, as happened repeatedly in 2025. Basic hygiene:

- Commit the lockfile and use `npm ci` in CI and production.
- Review new dependencies: download counts, maintenance, number of transitive dependencies.
- Run `npm audit` for known vulnerabilities and `npm audit signatures` to verify registry signatures and **provenance** attestations.
- Consider `npm ci --ignore-scripts` (or pnpm's default blocking) and allow scripts only for packages that truly need them.
- Do not upgrade to a version published minutes ago in automated pipelines; many teams wait a few days before adopting new releases.

## Explained simply

Think of `package.json` as a **shopping list** that says "milk, any brand, at least 1 litre" (ranges). The **lockfile** is the **receipt** from the last trip: "Brand X milk, 1 litre, batch 4471". If you send someone to the shop with only the list, they may come back with slightly different items. If you give them the receipt (`npm ci`), they buy exactly the same things.

`node_modules` is the **pantry** where the groceries are stored. You never write in the pantry by hand; you throw it away and restock it from the receipt whenever you like.

Semver is the labelling system on the products: the PATCH number changes when the recipe is fixed without changing the taste, MINOR when a new flavour is added, and MAJOR when the product is reformulated and might not fit your recipes anymore.

Workspaces are like a family that shares one pantry: each person has their own shelf, but everyone shops together with one receipt.

## Example

### 1. Start a project and add scripts

```bash
mkdir notes-cli && cd notes-cli
npm init -y                                   # creates package.json with defaults
npm pkg set type=module                       # edit package.json from the command line
npm pkg set scripts.start="node src/index.js" scripts.dev="node --watch src/index.js"
mkdir src
echo 'console.log("hi from", process.env.npm_package_name ?? "node --run")' > src/index.js
npm pkg get scripts type
npm start
node --run start
```

Expected output (the `test` script line comes from `npm init` defaults):

```text
{
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1",
    "start": "node src/index.js",
    "dev": "node --watch src/index.js"
  },
  "type": "module"
}

> notes-cli@1.0.0 start
> node src/index.js

hi from notes-cli
hi from node --run
```

`npm run` sets environment variables such as `npm_package_name` for the script; `node --run` is leaner and does not, which is why the second line differs.

### 2. Install a dependency and see semver ranges in action

The `semver` package is the same library npm uses internally to evaluate ranges.

```bash
npm install semver@7          # adds "semver": "^7.x.y" to dependencies and updates the lockfile
```

```js
// src/ranges.js
import semver from 'semver';

const versions = ['1.2.3', '1.2.9', '1.3.0', '1.9.0', '2.0.0', '0.2.5', '0.3.0'];
const ranges = ['^1.2.3', '~1.2.3', '^0.2.3', '1.x', '>=1.2.0 <1.4.0'];

for (const range of ranges) {
  const ok = versions.filter((v) => semver.satisfies(v, range)); // which versions the range accepts
  console.log(range.padEnd(15), ok.join(', '));
}
```

```bash
node src/ranges.js
```

Expected output:

```text
^1.2.3          1.2.3, 1.2.9, 1.3.0, 1.9.0
~1.2.3          1.2.3, 1.2.9
^0.2.3          0.2.5
1.x             1.2.3, 1.2.9, 1.3.0, 1.9.0
>=1.2.0 <1.4.0  1.2.3, 1.2.9, 1.3.0
```

Now look at what got recorded:

```bash
npm pkg get dependencies                           # the range you asked for
grep -A3 '"node_modules/semver"' package-lock.json # the exact version, source URL and integrity hash
```

### 3. A small monorepo with workspaces

```text
mono/
  package.json
  packages/
    utils/  package.json, index.js
    app/    package.json, index.js
```

```json
{
  "name": "mono",
  "private": true,
  "type": "module",
  "workspaces": ["packages/*"],
  "scripts": { "start": "npm run start -w @demo/app" }
}
```

```json
{
  "name": "@demo/utils",
  "version": "1.0.0",
  "type": "module",
  "exports": "./index.js"
}
```

```js
// packages/utils/index.js
export const slugify = (s) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
```

```json
{
  "name": "@demo/app",
  "version": "1.0.0",
  "type": "module",
  "dependencies": { "@demo/utils": "^1.0.0" },
  "scripts": { "start": "node index.js" }
}
```

```js
// packages/app/index.js
import { slugify } from '@demo/utils';   // resolved through the workspace symlink
console.log(slugify('  Hello Node Workspaces! '));
```

```bash
npm install            # from the repo root: links both packages, writes one lockfile
ls -l node_modules/@demo
npm start
npm ls --all
```

Expected output (trimmed):

```text
app -> ../../packages/app
utils -> ../../packages/utils

> @demo/app@1.0.0 start
> node index.js

hello-node-workspaces
mono@ /home/you/mono
├── @demo/app@1.0.0 -> ./packages/app
│ └── @demo/utils@1.0.0 deduped -> ./packages/utils
└── @demo/utils@1.0.0 -> ./packages/utils
```

npm found `@demo/utils` locally, so nothing was downloaded. Editing `packages/utils/index.js` takes effect immediately in the app, because it is a symlink, not a copy. The pnpm equivalent uses a `pnpm-workspace.yaml` file and `"@demo/utils": "workspace:*"` to say "always use the local copy".

## Pitfalls

- **Not committing the lockfile, or committing `node_modules`.** Commit `package-lock.json`; put `node_modules/` in `.gitignore`. Without the lockfile, two machines can install different versions.
- **Using `npm install` in CI.** It may silently update the lockfile. `npm ci` installs exactly what is locked and fails loudly if `package.json` and the lockfile disagree.
- **Putting build tools in `dependencies`.** Production installs (`npm ci --omit=dev`) then ship linters and test frameworks, making images bigger and widening the attack surface. Tools go in `devDependencies`.
- **Relying on phantom dependencies.** If you `import` it, list it. pnpm's strict layout catches this; with npm, review your imports.
- **Assuming `^` protects you from breakage.** Minor releases can still break, and for `0.x` packages the caret behaves like a tilde. Read changelogs and let tests run before merging updates; tools such as Dependabot or Renovate automate this.
- **Global installs for project tools.** `npm install -g eslint` gives every project the same version. Install tools as devDependencies and run them through scripts or `npx`.
- **Blindly running `npm audit fix --force`.** It may jump major versions and break your app. Read the report and upgrade deliberately; use `overrides` for transitive fixes.
- **Mixing package managers in one repo.** Two lockfiles (`package-lock.json` and `pnpm-lock.yaml`) drift apart. Pick one and declare it in `"packageManager"`.

> **Note:** `package.json` says what you are willing to accept; the lockfile says what you actually got. Commit the lockfile and use `npm ci` anywhere reproducibility matters.

## Revision questions

<details>
<summary>What is the difference between `^1.4.0` and `~1.4.0`?</summary>

`^1.4.0` accepts any 1.x.y version at least 1.4.0 (up to, not including, 2.0.0). `~1.4.0` accepts only 1.4.x patch versions. For 0.x versions the caret is stricter: `^0.4.0` means `>=0.4.0 <0.5.0`.

</details>

<details>
<summary>Why use `npm ci` instead of `npm install` in a CI pipeline?</summary>

`npm ci` installs exactly the versions in the lockfile, never modifies it, starts from a clean `node_modules` and fails if the lockfile and `package.json` disagree. That makes builds reproducible and usually faster.

</details>

<details>
<summary>When should a package go in `devDependencies` versus `dependencies`?</summary>

`dependencies` are imported by code that runs in production. `devDependencies` are only used to develop, build or test (TypeScript compiler, linters, test runners, bundlers). If your production code imports it at runtime, it must be in `dependencies`.

</details>

<details>
<summary>What would happen if a dependency's new patch release contained a malicious `postinstall` script and your CI ran `npm install` without a lockfile?</summary>

CI would resolve the range to the new version and run its `postinstall` script with CI's permissions, possibly stealing tokens or secrets. A committed lockfile with `npm ci`, plus `--ignore-scripts` or pnpm's script allow-list, would have prevented it.

</details>

<details>
<summary>How does pnpm save disk space and avoid phantom dependencies?</summary>

It stores every package version once in a global content-addressable store and hard-links files into each project. Its `node_modules` only exposes your direct dependencies at the top level, so importing an unlisted transitive package fails.

</details>

<details>
<summary>Practical task: add a `check` script that runs lint and then tests, and run it.</summary>

```bash
npm pkg set scripts.check="npm run lint && npm test"
npm run check
```

`&&` stops at the first failure, so tests only run if linting passes.

</details>

## Related

- [[node-basics]]
- [[modules-esm-commonjs]]
- [[security-node]]
- [[testing-node]]
- [[typescript-node]]
- [[python/modules-packages]]
