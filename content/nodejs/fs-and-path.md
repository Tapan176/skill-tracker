---
title: "File system and paths"
summary: "Working with files and folders in Node: the promise-based node:fs/promises API (read, write, append, stat, mkdir, readdir, rm, rename), the path module for building portable paths, finding a script's own folder, globbing, watching for changes and avoiding path traversal."
parent: null
order: 40
level: beginner
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/fs.html
  - https://nodejs.org/api/path.html
  - https://nodejs.org/api/esm.html#importmetadirname
  - https://nodejs.org/en/learn/manipulating-files/nodejs-file-paths
  - https://nodejs.org/en/learn/manipulating-files/working-with-folders-in-nodejs
  - https://owasp.org/www-community/attacks/Path_Traversal
---

## TL;DR

Use `node:fs/promises` for file work: `readFile`, `writeFile`, `appendFile`, `mkdir({ recursive: true })`, `readdir`, `stat`, `rename`, `rm({ recursive: true, force: true })`, plus `glob` and `watch`. Use `node:path` to build paths (`path.join`, `path.resolve`, `path.basename`, `path.extname`) instead of gluing strings with `/`, so code works on Windows too. Relative paths in `fs` calls are resolved against the **current working directory**, not the script's folder; use `import.meta.dirname` to find files next to your code. Never pass user input into a path without checking that it stays inside an allowed folder.

## Explained simply

### The problem, before any jargon

Almost every program touches files: it reads a config, saves a report, lists a folder of uploads, deletes old logs. Three things go wrong again and again when people start doing this in Node:

- The program works on your laptop and fails on a colleague's machine, because a path was glued together with `/` and they run Windows, or because they started the program from a different folder.
- A web server feels slow for everyone, because one request reads a file in a way that makes all the other requests wait.
- A user asks your app for a file called `../../etc/passwd` and your app happily hands over a file it was never meant to share.

Node gives you two built-in modules to handle all of this: **`fs`** (file system), which actually reads and writes files, and **`path`**, which only builds and takes apart path strings.

### The picture to keep in your head

Picture an office with a big filing cabinet and an assistant.

- The **filing cabinet** is the disk. Drawers are folders, sheets of paper are files.
- The **assistant** is the `fs` module. You ask for something ("read this file", "make this folder", "shred that one") and the assistant does it. With the **promise API** (`node:fs/promises`) you hand over the request and keep working; when the job is done you get the result (you write `await readFile(...)`). With the **sync API** (`readFileSync`) you stand at the cabinet until the assistant returns, and nobody else in the office is served meanwhile. In a server, "nobody else" means every other user.
- The **address rules** are the `path` module. They know how to write "drawer `notes`, folder `node`, sheet `streams.md`" correctly, with `/` on Linux and macOS or `\` on Windows. They never open a drawer: `path` only works on strings.
- The **room you are standing in** is the **current working directory**, `process.cwd()`: the folder the user was in when they typed `node app.mjs`. A **relative path** such as `data/x.json` means "from the room I am in". An **absolute path** such as `/home/tapan/app/data/x.json` starts from the root and means the same thing from any room.
- The **room where your code lives** is `import.meta.dirname` (in ES modules, Node 20.11+; `__dirname` in CommonJS). Anchoring a path to it means "next to this script", wherever the user happens to be standing.

Where the analogy breaks: a real assistant would notice a weird request. The `fs` module does not. If you give it a path that walks out of the public area, it fetches whatever is there, as long as the operating system allows it.

### Step by step: the same line, two different results

Suppose your script lives at `/home/tapan/app/report.mjs` and contains `await readFile('data/x.json', 'utf8')`. The file really exists at `/home/tapan/app/data/x.json`.

| Where the user runs it | `process.cwd()` | Path Node actually opens | Result |
| --- | --- | --- | --- |
| `cd /home/tapan/app && node report.mjs` | `/home/tapan/app` | `/home/tapan/app/data/x.json` | Works |
| `cd /home/tapan && node app/report.mjs` | `/home/tapan` | `/home/tapan/data/x.json` | Fails with `ENOENT` |

Now fix it with `path.join(import.meta.dirname, 'data/x.json')`:

1. `import.meta.dirname` is `/home/tapan/app`, the script's own folder, no matter where the user stands.
2. `path.join` glues the pieces with the right separator and tidies up: `/home/tapan/app/data/x.json`.
3. Both ways of running the script now open the same file.

`ENOENT` is the error **code** for "no such file or directory". Errors in `fs` carry a short `code` like this, and checking it is how you decide what to do: create the file, use a default, or return a 404.

### Step by step: catching a path traversal

**Path traversal** means using `..` (go up one folder) or an absolute path to escape the folder you meant to serve. Say your notes live in `ROOT = /home/tapan/app/notes` and a user asks for a file by name. The safe recipe:

1. Build the full path with `path.resolve(ROOT, userPath)`. `resolve` always returns an absolute path and processes `..` steps.
2. Ask `path.relative(ROOT, full)` how to get from `ROOT` to that place.
3. If the answer starts with `..`, or is itself absolute, the target is outside `ROOT`: refuse.

| User asks for | `path.resolve(ROOT, …)` | `path.relative(ROOT, …)` | Decision |
| --- | --- | --- | --- |
| `node/streams.md` | `/home/tapan/app/notes/node/streams.md` | `node/streams.md` | Allow |
| `../notes.mjs` | `/home/tapan/app/notes.mjs` | `../notes.mjs` | Block |
| `/etc/passwd` | `/etc/passwd` | `../../../../etc/passwd` | Block |

The third row shows why `join` and `resolve` differ: `path.join('uploads', '/etc/passwd')` gives `uploads/etc/passwd`, but `resolve` restarts at any absolute segment and gives `/etc/passwd`. Checking the final location is safer than trying to strip `../` out of the text, because encodings and Windows separators slip past such filters.

### The jobs you will ask for

Each of these is one `await` on `node:fs/promises`:

- **Read** a whole file: `readFile(p, 'utf8')`. Leave out `'utf8'` and you get raw bytes (a Buffer).
- **Write** or replace: `writeFile(p, data)`. Add `{ flag: 'wx' }` to refuse overwriting; you then get `EEXIST`.
- **Append** a line: `appendFile(p, data)`.
- **Make folders**: `mkdir(p, { recursive: true })` creates parents too and does not complain if the folder exists.
- **List** a folder: `readdir(p, { withFileTypes: true })`. Each entry can tell you whether it is a file or a folder.
- **Info** about a file: `stat(p)` gives size and last-modified time.
- **Move or rename**: `rename(from, to)`. On the same disk this happens in one indivisible step (it is **atomic**).
- **Delete**: `rm(p, { recursive: true, force: true })`.
- **Find by pattern**: `glob('**/*.md')` finds all Markdown files in all subfolders.
- **Watch** for changes: `watch(p)` tells you when files change. One save can fire several events, so wait a moment after the last one before reacting.

### Two habits that prevent most bugs

**Try, then handle the error; do not check first.** Code like "if the file exists, read it" has a gap between the check and the read, and the file can vanish in that gap. This is called a **TOCTOU** race (time of check to time of use). Just read it and treat `ENOENT` as "not there".

**Write important files safely.** If the program crashes halfway through `writeFile`, you are left with half a file. Write to a temporary file in the same folder first, then `rename` it over the original. Because rename is atomic, anyone reading sees either the old version or the new one, never a broken mix.

### How to spot it

- A script that "works only when run from its own folder": relative path resolved against `process.cwd()`. Anchor it to `import.meta.dirname`.
- `dir + '/' + file` in code: replace with `path.join(dir, file)`.
- `readFileSync` inside a request handler: switch to `fs/promises`.
- A file name or path coming from a URL, form or API body: resolve it, then check it with `path.relative` before touching the disk.
- `existsSync` right before a read or write: remove the check and handle the error code instead.
- `EMFILE` errors (too many open files): limit how many files you open in parallel, and close what you open.

## Core idea

### Three flavours of the same API

The `fs` module offers almost every operation in three forms:

| Style | Import | Example | When to use |
| --- | --- | --- | --- |
| **Promise** | `node:fs/promises` | `await readFile(p, 'utf8')` | Default for all new code |
| **Callback** | `node:fs` | `readFile(p, 'utf8', (err, data) => {})` | Older code |
| **Synchronous** | `node:fs` | `readFileSync(p, 'utf8')` | CLI scripts, startup config; never inside request handlers because it blocks the event loop |

Streams (`fs.createReadStream`, `fs.createWriteStream`) are a fourth option for large files; see [[streams]].

### The everyday operations

| Goal | Promise API | Notes |
| --- | --- | --- |
| Read a whole file | `readFile(p, 'utf8')` | Without an encoding you get a Buffer |
| Write (replace) a file | `writeFile(p, data)` | Creates it if missing; `{ flag: 'wx' }` fails if it exists |
| Append | `appendFile(p, data)` | Good for simple logs |
| Create folders | `mkdir(p, { recursive: true })` | Creates parents too; no error if it exists |
| List a folder | `readdir(p, { withFileTypes: true })` | Returns **Dirent** objects with `isFile()`, `isDirectory()`; add `recursive: true` (Node 20.1+) for subfolders |
| File info | `stat(p)` | Size, timestamps (`mtime`), `isFile()`, `isDirectory()` |
| Rename or move | `rename(from, to)` | Atomic on the same file system |
| Copy | `copyFile(a, b)` or `cp(src, dest, { recursive: true })` | `cp` copies whole folders (stable since Node 22.3) |
| Delete | `rm(p, { recursive: true, force: true })` | `force` ignores "not found" |
| Find files by pattern | `glob('**/*.md', { cwd })` | Async iterator; added in Node 22, stable since 22.17 and 24.0 |
| Watch for changes | `watch(p, { recursive: true, signal })` | Async iterator of change events |
| Fine-grained access | `open(p, 'r')` returns a **FileHandle** | For random-access reads, or many writes to one file; always `close()` it |

A **file descriptor** is the small number the operating system uses to identify an open file. Every open file uses one, and processes have a limit (often 1024 by default on Linux). `readFile`/`writeFile` open and close for you; `open()` makes you responsible for closing.

### Errors are information

File operations fail for normal reasons, and the error's **`code`** tells you which:

| Code | Meaning | Typical reaction |
| --- | --- | --- |
| `ENOENT` | No such file or directory | Create it, use a default, or return 404 |
| `EEXIST` | Already exists | Expected with `flag: 'wx'` or non-recursive `mkdir` |
| `EACCES` / `EPERM` | Permission denied | Fix permissions; do not run as root to "solve" it |
| `EISDIR` / `ENOTDIR` | Expected a file but got a folder, or the reverse | Check the path |
| `EMFILE` | Too many open files | Limit concurrency; close handles |
| `ENOSPC` | Disk full | Alert; clean up |

Prefer "try it and handle the error" over "check first, then act". Checking with `access()` or `existsSync()` before opening creates a **race condition** (called **TOCTOU**, time-of-check to time-of-use): the file can change between the check and the use.

### Paths: absolute, relative and the working directory

- An **absolute path** starts from the root: `/home/tapan/notes.md` on Linux and macOS, `C:\Users\tapan\notes.md` on Windows.
- A **relative path** such as `data/notes.md` or `./notes.md` is interpreted relative to something. For `fs` calls that something is **`process.cwd()`**, the folder the user launched Node from.
- For **imports**, relative paths are resolved against the importing file. That difference surprises everyone at least once.

```mermaid
flowchart LR
  U["fs.readFile with 'data/x.json'"] --> C{"Relative path?"}
  C -->|no| A["Use it as is"]
  C -->|yes| W["Join with process.cwd()"]
  W --> R["Depends on where the user ran node"]
  S["path.join(import.meta.dirname, 'data/x.json')"] --> F["Always next to the script"]
```

To find files that ship with your code, anchor them to the module's own folder:

| Module system | The script's folder | The script's file |
| --- | --- | --- |
| ES modules (Node 20.11+) | `import.meta.dirname` | `import.meta.filename` |
| ES modules (any version) | `path.dirname(fileURLToPath(import.meta.url))` | `fileURLToPath(import.meta.url)` |
| CommonJS | `__dirname` | `__filename` |

Most `fs` functions also accept a `URL` object, so `readFile(new URL('./data.json', import.meta.url))` works too.

### The path module

`node:path` manipulates path strings. It never touches the disk.

| Function | Input | Output (Linux/macOS) |
| --- | --- | --- |
| `path.join('a', 'b', '../c')` | Segments | `a/c` (joins and normalises) |
| `path.resolve('a', 'b')` | Segments | Absolute path: processes right to left until it builds an absolute path, using `cwd()` if needed |
| `path.basename('/x/y.md')` | Path | `y.md` (`path.basename(p, '.md')` gives `y`) |
| `path.extname('y.tar.gz')` | Path | `.gz` (only the last extension) |
| `path.dirname('/x/y.md')` | Path | `/x` |
| `path.parse(p)` / `path.format(obj)` | Path or object | `{ root, dir, base, name, ext }` and back |
| `path.relative(from, to)` | Two paths | How to get from one to the other, e.g. `../../images/cat.png` |
| `path.normalize('a//b/../c')` | Path | `a/c` |
| `path.isAbsolute(p)` | Path | `true` or `false` |
| `path.sep` | | `/` (or `\` on Windows) |

`path` uses the rules of the current operating system. `path.posix` and `path.win32` force one style, which is useful for URLs (always `/`) or for processing Windows paths on Linux.

The key difference between `join` and `resolve`: `path.join('uploads', '/etc/passwd')` gives `uploads/etc/passwd`, but `path.resolve('uploads', '/etc/passwd')` gives `/etc/passwd`, because an absolute segment restarts `resolve`. That matters for security.

### Path traversal

**Path traversal** is an attack where user input such as `../../etc/passwd` escapes the folder you meant to serve. The safe pattern: resolve the user's path against your root, then check with `path.relative` that the result is still inside the root. Normalising the string or removing `../` with a regex is not enough (encodings, absolute paths and Windows separators all get around it).

### Watching files

`fs.watch` (and the async-iterator version in `fs/promises`) uses the operating system's notification system (inotify on Linux, FSEvents on macOS, ReadDirectoryChangesW on Windows), so it is efficient. It is also low-level: one save in an editor can produce several events, renames show up as `rename` events, and the filename may be missing on some platforms. Recursive watching has long worked on macOS and Windows, and on Linux since Node 19.1. Debounce events, and for production-grade watching consider a library such as `chokidar`. For restarting your own app during development, `node --watch` already does this.

## Example

### 1. Exploring the path module

```js
// paths.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = '/home/tapan/notes/node/streams.md';
console.log(path.basename(file));
console.log(path.basename(file, '.md'));         // strip a known extension
console.log(path.extname(file));
console.log(path.dirname(file));
console.log(path.parse(file));
console.log(path.join('/data', 'users', '..', 'images', 'cat.png'));
console.log(path.resolve('/data', 'users', '../images', 'cat.png'));
console.log(path.relative('/data/users/ada', '/data/images/cat.png'));
console.log(path.normalize('a//b/../c/./d.txt'));
console.log(path.join('uploads', '/etc/passwd'), '|', path.resolve('uploads', '/etc/passwd'));
console.log(path.win32.join('C:\\Users', 'tapan', 'notes.md')); // Windows rules on any OS
console.log(import.meta.dirname === path.dirname(fileURLToPath(import.meta.url)));
```

Expected output on Linux or macOS:

```text
streams.md
streams
.md
/home/tapan/notes/node
{
  root: '/',
  dir: '/home/tapan/notes/node',
  base: 'streams.md',
  ext: '.md',
  name: 'streams'
}
/data/images/cat.png
/data/images/cat.png
../../images/cat.png
a/c/d.txt
uploads/etc/passwd | /etc/passwd
C:\Users\tapan\notes.md
true
```

### 2. A notes folder: create, write, list, read, delete

```js
// notes.mjs
import { mkdir, writeFile, appendFile, readFile, readdir, stat, rename, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(import.meta.dirname, 'notes');    // always next to this script

await mkdir(path.join(root, 'node'), { recursive: true }); // no error if it already exists
await mkdir(path.join(root, 'python'), { recursive: true });

await writeFile(path.join(root, 'node', 'streams.md'), '# Streams\n');
await writeFile(path.join(root, 'node', 'event-loop.md'), '# Event loop\n');
await writeFile(path.join(root, 'python', 'asyncio.md'), '# asyncio\n');
await appendFile(path.join(root, 'node', 'streams.md'), 'Backpressure matters.\n');

try {
  // 'wx' = write, but fail if the file exists (no accidental overwrite)
  await writeFile(path.join(root, 'node', 'streams.md'), 'oops', { flag: 'wx' });
} catch (err) {
  console.log('refused to overwrite:', err.code);
}

// Atomic write: readers see either the old file or the new one, never half a file.
async function writeJsonAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, file);                                 // rename is atomic on one file system
}
await writeJsonAtomic(path.join(root, 'index.json'), { updated: '2026-12-06', count: 3 });

// List everything recursively, with sizes
const entries = await readdir(root, { recursive: true, withFileTypes: true });
const rows = entries.map((e) => ({ e, rel: path.relative(root, path.join(e.parentPath, e.name)) }));
for (const { e, rel } of rows.sort((a, b) => a.rel.localeCompare(b.rel))) {
  if (e.isDirectory()) { console.log(`dir   ${rel}/`); continue; }
  const { size } = await stat(path.join(e.parentPath, e.name));
  console.log(`file  ${rel} (${size} B)`);
}

console.log(await readFile(path.join(root, 'node', 'streams.md'), 'utf8'));
console.log(JSON.parse(await readFile(path.join(root, 'index.json'), 'utf8')).count);

// "Does it exist?" done safely: try, and treat ENOENT as false
async function exists(p) {
  try { await stat(p); return true; }
  catch (err) { if (err.code === 'ENOENT') return false; throw err; }
}
console.log(await exists(path.join(root, 'python')), await exists(path.join(root, 'go')));
await rm(path.join(root, 'python'), { recursive: true, force: true });
console.log(await exists(path.join(root, 'python')));
```

Expected output:

```text
refused to overwrite: EEXIST
file  index.json (43 B)
dir   node/
file  node/event-loop.md (13 B)
file  node/streams.md (32 B)
dir   python/
file  python/asyncio.md (10 B)
# Streams
Backpressure matters.

3
true false
false
```

`Dirent.parentPath` (Node 20.12+ and 21.4+) gives the folder each entry was found in, which you need when listing recursively.

### 3. Safe user paths, globbing and watching

This is the core of a tiny "serve my notes" tool: it rejects paths that escape the notes folder, finds Markdown files with `glob`, and reacts to edits.

```js
// safe.mjs  (run after notes.mjs)
import { glob, writeFile, watch } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, 'notes');

// Resolve a user-supplied path and refuse anything outside ROOT.
function safeResolve(userPath) {
  const full = path.resolve(ROOT, userPath);
  const rel = path.relative(ROOT, full);
  const escapes = rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel);
  if (rel === '' || escapes) throw new Error(`blocked: ${userPath}`);
  return full;
}

for (const p of ['node/streams.md', '../notes.mjs', '/etc/passwd', 'node/../../secret.txt']) {
  try {
    console.log('ok     ', path.relative(ROOT, safeResolve(p)));
  } catch (err) {
    console.log(err.message);
  }
}

const files = [];
for await (const f of glob('**/*.md', { cwd: ROOT })) files.push(f); // async iterator of matches
console.log('markdown files:', files.sort());

// Watch for half a second, editing one file meanwhile.
const ac = new AbortController();
setTimeout(() => writeFile(safeResolve('node/event-loop.md'), '# Event loop (edited)\n'), 100);
setTimeout(() => ac.abort(), 500);                     // stop watching
try {
  for await (const event of watch(ROOT, { recursive: true, signal: ac.signal })) {
    console.log('changed:', event.eventType, event.filename);
  }
} catch (err) {
  if (err.name !== 'AbortError') throw err;            // aborting is how we exit the loop
}
console.log('watcher stopped');
```

Expected output on Linux (the number of `changed` lines varies by OS and editor):

```text
ok      node/streams.md
blocked: ../notes.mjs
blocked: /etc/passwd
blocked: node/../../secret.txt
markdown files: [ 'node/event-loop.md', 'node/streams.md' ]
changed: change node/event-loop.md
changed: change node/event-loop.md
watcher stopped
```

One write produced two `change` events (truncate, then write). Real watchers debounce, for example by waiting 50 ms after the last event before reacting.

## Pitfalls

- **Assuming relative paths are relative to the script.** `readFile('config.json')` reads from wherever the user ran `node`. Use `path.join(import.meta.dirname, 'config.json')` for files that ship with your code.
- **Building paths with string concatenation.** `dir + '/' + file` breaks on Windows and doubles slashes. Use `path.join`.
- **Using sync functions in a server.** `readFileSync` inside a request handler blocks every other request. Use `fs/promises` (and streams for big files).
- **Checking existence before acting.** `if (existsSync(p)) await readFile(p)` can still fail if the file disappears in between. Just try the operation and handle `ENOENT`.
- **Writing important files in place.** A crash halfway through `writeFile` leaves a corrupt file. Write to a temporary file in the same folder and `rename` it over the original.
- **Trusting user-supplied paths.** `path.join(root, req.query.file)` allows `../../` escapes. Resolve, then check with `path.relative` that the target is inside the root, as in example 3.
- **Forgetting to close FileHandles.** `const fh = await open(p)` without `await fh.close()` (in a `finally`) leaks file descriptors until you hit `EMFILE`.
- **Expecting `fs.watch` to report exactly one clean event per change.** It is platform-dependent and noisy. Debounce, and re-read the file rather than trusting event details.

> **Note:** In `fs` calls, relative paths start from `process.cwd()`, not from your source file. Anchor bundled files to `import.meta.dirname`, and treat any path that comes from a user as hostile until you have proved it stays inside an allowed folder.

## Revision questions

<details>
<summary>What is the difference between `path.join` and `path.resolve`?</summary>

`path.join` concatenates segments with the platform separator and normalises the result; it can return a relative path. `path.resolve` builds an absolute path, processing segments from right to left, restarting at any absolute segment and falling back to `process.cwd()`.

</details>

<details>
<summary>Why prefer `fs/promises` over `readFileSync` in a web server?</summary>

The sync version blocks the single JavaScript thread until the disk responds, so no other request can be served meanwhile. The promise version hands the work to libuv's thread pool and lets the event loop keep running.

</details>

<details>
<summary>How do you get the folder of the current file in an ES module?</summary>

`import.meta.dirname` (Node 20.11+). On older versions, `path.dirname(fileURLToPath(import.meta.url))`. In CommonJS it is `__dirname`.

</details>

<details>
<summary>What would happen if your app wrote `settings.json` with `writeFile` and the process crashed halfway through?</summary>

The file could be left truncated or partly written, so the next start fails to parse it. Writing to a temporary file and then renaming it over the original avoids this, because rename on one file system is atomic.

</details>

<details>
<summary>Why is `if (fs.existsSync(p)) { ... read p ... }` considered a bad pattern?</summary>

It is a time-of-check to time-of-use race: the file can be deleted or replaced between the check and the read. Attempting the operation directly and handling `ENOENT` is both simpler and correct.

</details>

<details>
<summary>Practical task: print the total size in bytes of all `.md` files under the current folder.</summary>

```js
import { glob, stat } from 'node:fs/promises';
let total = 0;
for await (const f of glob('**/*.md')) total += (await stat(f)).size;
console.log(total);
```

Save as `size.mjs` and run `node size.mjs`; it prints a single number such as `48213`.

</details>

## Related

- [[streams]]
- [[async-patterns]]
- [[modules-esm-commonjs]]
- [[security-node]]
- [[python/file-io]]
