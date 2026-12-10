---
title: "Building CLI tools with Node.js"
summary: "How to build command-line tools in Node: the bin field and shebang, parsing arguments with util.parseArgs and commander, interactive prompts with readline and @inquirer/prompts, terminal colours, exit codes, and publishing so users can run npx your-tool."
parent: fs-and-path
order: 10
level: intermediate
tags: [nodejs, cli, npm]
updated: 2026-12-09
sources:
  - https://nodejs.org/api/util.html#utilparseargsconfig
  - https://nodejs.org/api/util.html#utilstyletextformat-text-options
  - https://nodejs.org/api/readline.html
  - https://docs.npmjs.com/cli/configuring-npm/package-json#bin
  - https://github.com/tj/commander.js
  - https://github.com/SBoudrias/Inquirer.js
---

## TL;DR

A **CLI** (command-line interface) tool is a Node script that users run by typing a command. To make one: write a script whose first line is the **shebang** `#!/usr/bin/env node`, register it in `package.json` under `"bin"`, parse arguments with `util.parseArgs` (built in) or `commander` (richer), ask questions with `node:readline/promises` or `@inquirer/prompts`, print data to stdout and errors to stderr, return a meaningful exit code, and publish to npm so anyone can run it with `npx your-tool`.

## Explained simply

### The problem, before any jargon

You wrote a useful Node script, say one that greets people or tidies a folder. Right now you run it with `node scripts/greet.js Ada` from inside the project folder. You would rather type `greet Ada` from anywhere, like `git` or `ls`, accept options such as `--loud`, show help when someone types `--help`, and let a colleague try it with one command without cloning your repository. That is what turning a script into a **CLI** (command-line interface) tool means. The work is less about clever code and more about following a handful of conventions that the operating system, npm and users all expect.

### The picture to keep in your head

Think of your tool as a vending machine in a hallway.

- **It must stand where people walk.** When you type a command, the shell searches a list of folders called the **PATH** for a file with that name. npm puts your tool there using the **`bin` field** in `package.json`, which maps a command name (`greet`) to a file (`./bin/greet.js`). On install, npm creates a link to that file in a folder on the PATH.
- **It must say what powers it.** The first line of the file, the **shebang** `#!/usr/bin/env node`, tells Unix-like systems "find `node` and run me with it". It must be the very first line.
- **It needs a front panel.** **Positional arguments** are the coin slot: values whose meaning comes from their position, like `Ada`. **Options** (or flags) are buttons: `--loud`, its short form `-l`, or `--times 3`, which carries a value. An **argument parser** wires the panel: it turns the raw list of words into a tidy object your code can read. Node has one built in, `util.parseArgs`; the popular library **commander** adds automatic help and sub-commands (like `git commit`).
- **It may ask questions.** An **interactive prompt** is the machine asking "Sugar? (y/n)" on its little screen. Humans can answer; an automated job cannot, so every question should also be answerable with a button (a flag).
- **It reports back in three ways.** The snack drops into the tray: results go to **stdout** (standard output). Warnings appear on the display: messages and errors go to **stderr** (standard error). A green or red light tells the technician whether it worked: the **exit code**, where `0` means success and anything else means failure.

### Step by step: what happens when you type `greet Ada -l --times 2`

Assume the package's `bin` field is `{ "greet": "./bin/greet.js" }` and you have run `npm link` in the project, which creates a global link so the command works anywhere while you develop.

1. **The shell looks up `greet`.** It walks the PATH folders and finds a link that points at `bin/greet.js`.
2. **The OS reads the first line.** It sees `#!/usr/bin/env node`, so it starts Node and hands it the file. Node ignores the shebang line itself.
3. **Node collects the words.** `process.argv` holds the path to `node`, the path to the script, then your words. `process.argv.slice(2)` drops the first two:

   ```text
   [ 'Ada', '-l', '--times', '2' ]
   ```

4. **The parser sorts them.** The script describes its options to `parseArgs`: `loud` is a boolean with short form `l`, `times` is a string with short form `t` and default `'1'`, and positionals are allowed. The result:

   | Word | Interpreted as |
   | --- | --- |
   | `Ada` | positional, `positionals[0]` |
   | `-l` | `values.loud = true` |
   | `--times 2` | `values.times = '2'` (a string) |

5. **The script checks and converts.** `parseArgs` never makes numbers, so the code runs `Number('2')` and confirms it is a whole number of at least 1.
6. **It does the work.** The loop runs twice and, because `loud` is true, prints `HELLO, ADA!` to stdout each time.
7. **It exits.** Nothing went wrong, so the exit code is `0`.

Now type `greet --bogus`. In its default **strict** mode, `parseArgs` throws an error for the unknown option. The script catches it, prints the message and a usage summary to stderr, and exits with code `2`, the usual code for "you used me wrong". Running `echo $?` right afterwards in a Unix shell shows `2`.

### Why prompts need a fallback

Prompts read from the keyboard, which only exists when a person is at a **TTY** (a real terminal). In a CI pipeline, or when input is piped from another program, `process.stdin.isTTY` is falsy and a prompt would wait forever. So good tools accept every answer as a flag (`--yes`, `--name Ada`) and only prompt for what is still missing when a terminal is attached. For one simple question, the built-in `node:readline/promises` is enough. For menus, checkboxes and hidden password input, `@inquirer/prompts` provides ready-made functions; if the user presses Ctrl+C, it rejects with an `ExitPromptError` that you catch to exit quietly.

### Output habits that make a tool pleasant

- Keep results on stdout and everything else on stderr, so `greet Ada | grep HELLO` sees only results.
- Colours help people scan output. `util.styleText('green', text)` is built into Node (from 20.12 and 21.7). Skip colour when output is piped or when the `NO_COLOR` environment variable is set.
- Prefer setting `process.exitCode = 1` over calling `process.exit()` in the middle of work, so pending output is flushed before Node stops.
- Keep the `bin` file tiny: parse input, then call a function from another module, so the logic can be tested without starting a process.

### Sharing it with npx

To let others use it, you **publish** the package to the npm registry with `npm publish`, after setting `name`, `version` and `bin`, and checking the contents with `npm pack --dry-run`. Each release needs a new version number because a version can never be reused. A user can then run `npx greet-cli Ada`: **npx** downloads the package into a cache, runs its matching `bin` command and reuses the cache next time, with no permanent install.

### How to spot problems

- "command not found": the `bin` entry is missing, or the package was never installed or linked.
- "permission denied" or the file opens as text: missing shebang, or the shebang is not on line 1 (Windows line endings can also break it).
- The tool hangs in CI: it is waiting at a prompt with no terminal.
- `--times 3` behaves like the text `"3"`: the string was never converted to a number.
- A script that pipes your output gets error text mixed in: messages are going to stdout instead of stderr.
- A failing run reports success to CI: the exit code was left at `0`.

## Core idea

### What makes a script a command

When you type `git status`, the shell finds a file named `git` on your **PATH** (a list of folders searched for programs) and runs it. A Node CLI needs the same two things: an executable file on the PATH, and a way for the operating system to know it should be run with Node. Both are solved by two small pieces.

**The shebang.** On Unix-like systems, if a file begins with `#!` followed by a program path, the OS runs that program and feeds it the file. `#!/usr/bin/env node` means "find `node` on the PATH and run me with it". The line must be the very first line, and the file must use Unix line endings (LF). Node ignores the line itself.

**The `bin` field.** In `package.json`:

```json
{
  "name": "greet-cli",
  "version": "1.0.0",
  "type": "module",
  "bin": { "greet": "./bin/greet.js" }
}
```

When someone installs your package, npm links each `bin` entry into a folder that is on the PATH: a **symlink** on macOS and Linux (npm also sets the executable bit), and a small `.cmd` wrapper on Windows. For a global install (`npm install -g`) that folder is global; for a local install it is `node_modules/.bin`, which `npm run` scripts and `npx` use automatically. If `bin` is a plain string, the command name is the package name.

During development, run `npm link` inside the project: it creates a global link so you can type `greet` anywhere and see your edits immediately. `npm unlink -g greet-cli` removes it.

### Reading arguments

`process.argv.slice(2)` gives the raw strings (see [[process-env-config]]), but real tools need flags, values, defaults, and help text. Conventions users expect:

- **Positional arguments**: `greet Ada` (order matters).
- **Options** (flags): long form `--loud`, short form `-l`; some take a value `--times 3` or `--times=3`.
- `--help` / `-h` and `--version` / `-v` always work.
- `--` ends option parsing, so everything after is positional.

#### util.parseArgs (built in)

`parseArgs` is in `node:util` and has been stable since **Node 20.0** (added in 18.3). You describe your options and it returns `{ values, positionals }`:

- `options`: an object where each key defines `type` (`'boolean'` or `'string'`), optional `short` (a single letter), `multiple` (collect repeats into an array), and `default`.
- `allowPositionals: true` to accept non-option arguments.
- `strict` (default `true`): unknown options and wrong types throw an error with a `code` such as `ERR_PARSE_ARGS_UNKNOWN_OPTION`, which you catch and print as a friendly usage message.

It has no automatic help text and no sub-commands, and it does not convert strings to numbers, so you do that yourself. For small tools, that is a feature: zero dependencies and instant start-up.

#### commander (the popular library)

**commander** is the most widely used argument library. It adds automatic `--help` and `--version`, **sub-commands** (like `git commit`), argument validation, and type conversion. The core vocabulary:

- `program.name(...).description(...).version(...)` for metadata.
- `.option('-l, --loud', 'shout the greeting')` for flags, and `.option('-n, --times <count>', 'repeat', parseInt, 1)` for options with values (`<x>` means required value, `[x]` optional).
- `.argument('<name>', 'who to greet')` for positional arguments.
- `.command('add <item>')` with `.action(handler)` for sub-commands.
- `program.parse()` at the end reads `process.argv`. Use `await program.parseAsync()` if your actions are async.

### Interactive prompts

Sometimes a tool should ask: "Project name?", "Overwrite file? (y/n)". Two levels:

**`node:readline/promises`** is built in. `rl.question('Name? ')` returns a promise for one line of text. It is enough for a simple yes/no or free-text question, and `for await (const line of rl)` reads piped input line by line (see [[streams]]).

**`@inquirer/prompts`** is the modern, modular version of the Inquirer library. You import individual prompt functions, each of which returns a promise: `input` (text), `confirm` (yes/no), `select` (pick one from a list with arrow keys), `checkbox` (pick many), `password` (hidden input). If the user presses Ctrl+C the promise rejects with an `ExitPromptError`, which you should catch to exit quietly.

Interactive prompts need a human at a **TTY** (terminal). When your tool is run in CI or with piped input, `process.stdin.isTTY` is falsy, and a prompt would hang forever. Provide a flag for every answer (for example `--yes` or `--name Ada`) and only prompt for what is missing when a TTY is available.

### Output, colours, and exit codes

- **stdout is for results, stderr is for messages.** This lets users pipe your output (`mytool list | grep x`) without error text mixed in.
- **Colours** make output scannable. Node 20.12/21.7 added `util.styleText('red', 'text')` in `node:util`, which works without dependencies. In newer releases it also skips colour when the stream is not a terminal; on older ones, check `process.stdout.isTTY` yourself. Popular libraries are `picocolors` (tiny) and `chalk`. Respect the community conventions: do not colour when the **`NO_COLOR`** environment variable is set, or when output is piped.
- **Exit codes** tell scripts what happened: `0` success, `1` general failure, `2` bad usage are common. Set `process.exitCode = 1` rather than calling `process.exit()` abruptly, so pending output flushes (see [[error-handling-node]]).

### Structure of a well-built CLI

Keep the file named in `bin` tiny: parse input and call a function in a separate module, so the logic can be tested without spawning a process (see [[testing-node]]).

```mermaid
flowchart LR
  U["User types: greet Ada"] --> S["Shell finds greet on PATH"]
  S --> L["Symlink to bin/greet.js"]
  L --> N["Shebang runs node"]
  N --> P["Parse arguments"]
  P --> R["Run logic"]
  R --> O["Print result, set exit code"]
```

### Publishing and npx

To share the tool:

1. In `package.json` set `name`, `version`, `description`, `license`, `bin`, and optionally `"files": ["bin", "src"]` to publish only those folders. Add `"engines": { "node": ">=20" }` to state the minimum Node version.
2. Check what will be published with `npm pack --dry-run`.
3. Log in with `npm login` and run `npm publish` (for a scoped name like `@you/greet` add `--access public`). Bump `version` for every release (`npm version patch`), because a version can never be reused.
4. Users run it without installing using **`npx greet-cli Ada`**. `npx` downloads the package to a cache, runs the matching `bin` command, and reuses the cache next time. If the package has several bins, npx runs the one whose name matches the package name (or use `npx -p pkg cmd`).

```mermaid
sequenceDiagram
  participant Dev as You
  participant Reg as npm registry
  participant User as User machine
  Dev->>Reg: npm publish
  User->>Reg: npx greet-cli Ada
  Reg-->>User: download package to cache
  User->>User: run bin script with node
```

## Example

### Example 1: a zero-dependency CLI with util.parseArgs

```js
#!/usr/bin/env node
// bin/greet.js  (shebang must be line 1)
import { parseArgs } from 'node:util';
import { styleText } from 'node:util';

const usage = `Usage: greet <name> [options]

Options:
  -l, --loud         shout the greeting
  -t, --times <n>    repeat n times (default 1)
  -h, --help         show this help`;

let parsed;
try {
  parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,                    // we accept <name>
    options: {
      loud:  { type: 'boolean', short: 'l' },
      times: { type: 'string',  short: 't', default: '1' },  // parseArgs never makes numbers
      help:  { type: 'boolean', short: 'h' },
    },
  });
} catch (err) {                                // unknown option or missing value
  console.error(`${err.message}\n\n${usage}`);
  process.exit(2);                             // 2 = usage error
}

const { values, positionals } = parsed;
if (values.help) { console.log(usage); process.exit(0); }

const [name] = positionals;
const times = Number(values.times);
if (!name || !Number.isInteger(times) || times < 1) {
  console.error(`Error: need a <name> and a positive integer --times\n\n${usage}`);
  process.exit(2);
}

for (let i = 0; i < times; i++) {
  const text = `Hello, ${name}!`;
  console.log(styleText('green', values.loud ? text.toUpperCase() : text));
}
```

Try it (make it executable first with `chmod +x bin/greet.js`, or run with `node bin/greet.js`):

```bash
./bin/greet.js Ada
./bin/greet.js Ada -l --times 2
./bin/greet.js --bogus; echo "exit: $?"
```

Expected output (colour codes are not shown here; they appear only in a terminal in newer Node versions):

```text
Hello, Ada!
HELLO, ADA!
HELLO, ADA!
Unknown option '--bogus'. To specify a positional argument starting with a '-', place it at the end of the command after '--', as in '-- "--bogus"

Usage: greet <name> [options]

Options:
  -l, --loud         shout the greeting
  -t, --times <n>    repeat n times (default 1)
  -h, --help         show this help
exit: 2
```

The exact wording of the error message comes from Node and may differ slightly between versions. The key point is that `strict` mode rejected the unknown flag, and our code turned it into a usage message with exit code 2.

### Example 2: a multi-command tool with commander

```bash
mkdir todo-cli && cd todo-cli
npm init -y
npm pkg set type=module
npm install commander
```

```js
#!/usr/bin/env node
// todo.js
import { Command } from 'commander';
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('./todos.json', import.meta.url);   // data file next to the script

async function load() {
  try { return JSON.parse(await readFile(FILE, 'utf8')); }
  catch (err) { if (err.code === 'ENOENT') return []; throw err; }  // first run: no file yet
}
const save = (items) => writeFile(FILE, JSON.stringify(items, null, 2));

const program = new Command();
program.name('todo').description('A tiny todo list').version('1.0.0');

program
  .command('add <text>')                          // required positional argument
  .description('add a todo')
  .option('-p, --priority <level>', 'low, normal or high', 'normal')
  .action(async (text, opts) => {                 // arguments first, then options
    const items = await load();
    items.push({ text, priority: opts.priority, done: false });
    await save(items);
    console.log(`Added #${items.length}: ${text} [${opts.priority}]`);
  });

program
  .command('list')
  .description('list todos')
  .option('--json', 'machine-readable output')
  .action(async (opts) => {
    const items = await load();
    if (opts.json) return console.log(JSON.stringify(items));   // for piping into other tools
    items.forEach((t, i) => console.log(`${i + 1}. [${t.done ? 'x' : ' '}] ${t.text} (${t.priority})`));
  });

program
  .command('done <number>')
  .description('mark a todo as done')
  .action(async (number) => {
    const items = await load();
    const item = items[Number(number) - 1];
    if (!item) { console.error(`No todo #${number}`); process.exitCode = 1; return; }
    item.done = true;
    await save(items);
    console.log(`Completed: ${item.text}`);
  });

await program.parseAsync();                      // parseAsync because actions are async
```

```bash
node todo.js add "Write docs" -p high
node todo.js add "Buy milk"
node todo.js done 1
node todo.js list
node todo.js done 9; echo "exit: $?"
node todo.js --help
```

Expected output:

```text
Added #1: Write docs [high]
Added #2: Buy milk [normal]
Completed: Write docs
1. [x] Write docs (high)
2. [ ] Buy milk (normal)
No todo #9
exit: 1
Usage: todo [options] [command]

A tiny todo list

Options:
  -V, --version       output the version number
  -h, --help          display help for command

Commands:
  add [options] <text>  add a todo
  list [options]        list todos
  done <number>         mark a todo as done
  help [command]        display help for command
```

Commander generated the help screen, the version flag, and the error message for a missing `<text>` argument for free. (Column spacing in the help output may differ slightly.)

### Example 3: prompts, a bin entry, npm link, and npx

```bash
mkdir init-cli && cd init-cli
npm init -y
npm pkg set type=module
npm pkg set bin.make-note=./bin/make-note.js
npm install @inquirer/prompts
mkdir bin
```

```js
#!/usr/bin/env node
// bin/make-note.js
import { input, select, confirm } from '@inquirer/prompts';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { title: { type: 'string' }, yes: { type: 'boolean', short: 'y' } },
});

try {
  // Ask only for what was not passed as a flag, and never prompt without a TTY
  const interactive = Boolean(process.stdin.isTTY);
  const title = values.title ?? (interactive ? await input({ message: 'Note title?' }) : '');
  if (!title) { console.error('A title is required (use --title in non-interactive mode)'); process.exit(2); }

  const kind = interactive
    ? await select({ message: 'Type?', choices: [{ value: 'idea' }, { value: 'todo' }, { value: 'journal' }] })
    : 'idea';

  const ok = values.yes || !interactive || await confirm({ message: `Create ${kind}-note.md?` });
  if (!ok) { console.log('Cancelled.'); process.exit(0); }

  await writeFile(`${kind}-note.md`, `# ${title}\n`);
  console.log(`Created ${kind}-note.md`);
} catch (err) {
  if (err.name === 'ExitPromptError') process.exit(130);   // user pressed Ctrl+C
  throw err;
}
```

```bash
chmod +x bin/make-note.js
npm link                                  # puts "make-note" on your PATH
make-note                                 # interactive session
make-note --title "Ship it" -y            # fully scripted, no questions
echo | make-note                          # piped, no TTY: refuses to prompt
```

Expected output (the first command shows an interactive transcript):

```text
? Note title? Plan the launch
? Type? todo
? Create todo-note.md? Yes
Created todo-note.md
Created idea-note.md
A title is required (use --title in non-interactive mode)
```

To publish, run `npm pack --dry-run` to check the file list, then `npm publish` (use `--access public` for a scoped name). Anyone can then run `npx init-cli`. If the package has exactly one bin whose name differs from the package name, use `npx -p init-cli make-note`. Before publishing, change the package name to something unique, since npm names are global.

## Pitfalls

- **Missing or wrong shebang.** Without `#!/usr/bin/env node` on line 1, the shell tries to interpret your JavaScript as a shell script. Also avoid Windows (CRLF) line endings in that file: `/usr/bin/env: 'node\r'` is the telltale error. Set `* text eol=lf` for bin files in `.gitattributes`.
- **Forgetting the `bin` target in `files`.** If you restrict `files` and forget the `bin` folder, the published package installs a link to a file that is not there. Always check with `npm pack --dry-run`.
- **Prompting in non-interactive environments.** A prompt in CI hangs forever. Check `process.stdin.isTTY`, offer flags for every answer, and fail with a clear message instead of waiting.
- **Writing results and errors to the same stream.** Data meant for pipes must be on stdout and messages on stderr. Otherwise `mytool --json | jq` breaks the first time you print a warning.
- **Always exiting with code 0.** Scripts and CI depend on exit codes. Return non-zero on failures and usage errors, and set `process.exitCode` instead of calling `process.exit()` in the middle of pending writes.
- **Assuming numbers arrive as numbers.** `parseArgs` and `process.argv` give strings. Convert and validate (`Number.isInteger`) before use, and fail with a usage message.

> **Note:** `npx` runs code from the internet with your permissions, so users should be able to trust your package. Pin dependency versions sensibly, enable npm two-factor authentication on your account, never publish `.env` files or tokens (check `npm pack --dry-run`), and keep a `files` allow-list. For `util.parseArgs` and `util.styleText`, confirm the behaviour in the docs for your minimum supported Node version, because both gained options in later releases.

## Revision questions

<details>
<summary>What do the shebang line and the bin field each do?</summary>

The shebang (`#!/usr/bin/env node`) on the first line tells a Unix-like operating system to run the file with Node. The `bin` field in `package.json` tells npm which files to expose as commands: on install it links them (symlinks on Unix, `.cmd` shims on Windows) into a folder on the PATH, so users can type the command name directly.

</details>

<details>
<summary>When would you use util.parseArgs instead of commander, and what does parseArgs not do?</summary>

Use `util.parseArgs` for small tools where zero dependencies and fast start-up matter. It parses boolean and string options, short aliases, defaults, repeated values, and positionals, and throws on unknown options in strict mode. It does not generate help text, support sub-commands, or convert values to numbers. Commander provides those, at the cost of a dependency.

</details>

<details>
<summary>How should a CLI behave when it is run without a terminal (for example in CI)?</summary>

It should not wait for interactive input. Check `process.stdin.isTTY`; if there is no TTY, require values through flags or defaults and exit with a clear error and non-zero code when something mandatory is missing. Also disable colours and spinners for non-TTY output.

</details>

<details>
<summary>Why should a CLI write data to stdout and diagnostics to stderr?</summary>

Users redirect and pipe the two streams independently. If results go to stdout and messages to stderr, `mytool list | jq` still receives clean data, and errors still show on the terminal or in a separate log. Mixing them corrupts pipelines.

</details>

<details>
<summary>What steps take a local CLI project to something users can run with npx?</summary>

Add `bin` (and a shebang) in the entry file, set `name`, `version`, and a `files` allow-list, test locally with `npm link`, check the contents with `npm pack --dry-run`, then `npm login` and `npm publish` (with `--access public` if scoped). Users can then run `npx your-package-name`, which downloads it to a cache and executes the bin command.

</details>

<details>
<summary>Which exit codes are conventional for a CLI?</summary>

`0` means success, `1` a general failure, and `2` incorrect usage such as an unknown flag or missing argument. `130` is the shell convention for being interrupted by Ctrl+C (128 + SIGINT). Set them with `process.exitCode`, so output can flush before the process ends.

</details>

## Related

- [[fs-and-path]] for reading and writing the files your tool works with
- [[process-env-config]] for argv, environment variables, exit codes, and signals
- [[child-processes]] for tools that run other programs
- [[streams]] for reading piped stdin and writing large output
- [[npm-packages]] for package.json, versions, and publishing basics
- [[error-handling-node]] for reporting failures with the right exit code
- [[testing-node]] for testing the logic behind a CLI
- [[modules-esm-commonjs]] for the `type: module` setting used in these examples
