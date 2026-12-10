---
title: "Security in Node"
summary: "The common ways Node apps get attacked and how to defend: validating input, injection (SQL, shell, path traversal, prototype pollution), password hashing, secrets handling, dependency audits, security headers, rate limiting and the Node permission model."
parent: null
order: 90
level: advanced
tags: [nodejs]
updated: 2026-12-09
sources:
  - https://nodejs.org/en/learn/getting-started/security-best-practices
  - https://nodejs.org/api/permissions.html
  - https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback
  - https://nodejs.org/api/cli.html#--env-fileconfig
  - https://docs.npmjs.com/cli/commands/npm-audit
  - https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
  - https://owasp.org/Top10/
  - https://helmetjs.github.io/
  - https://express-rate-limit.mintlify.app/overview
---

## TL;DR

Treat every piece of data from outside your program (request bodies, query strings, headers, file names, uploaded files, even data from third-party APIs) as **untrusted** until you have validated it. Most Node breaches come from a short list: **injection** (user text ends up inside an SQL query, a shell command or a file path), weak password storage, leaked **secrets**, vulnerable **dependencies**, and missing limits that let attackers flood or brute-force you. The defences are equally short: validate with a schema, use parameterised queries and argument arrays, hash passwords with a slow algorithm, keep secrets out of code, audit and lock dependencies, set security headers, rate-limit, and never block the event loop on attacker-controlled input.

## Explained simply

### The problem, before any jargon

A web server spends its whole life accepting text from strangers: form fields, URLs, headers, uploaded files, JSON bodies. Most of those strangers are honest. A few will type something carefully designed to make your server do what *they* want: read files it should not, run commands, log in as someone else, or simply stop responding. Most real Node breaches come from a short, well-known list of mistakes, and each one has a short, well-known fix. This topic is that list.

### The picture to keep in your head

Imagine your server is a bank teller. Customers hand over slips of paper (requests).

- Anything a customer hands over is **untrusted input**. The counter where it crosses from their side to yours is a **trust boundary**. The full set of counters, doors and mail slots through which things come in is your **attack surface**. In a server, boundaries include the HTTP request, but also uploaded files, environment settings, message queues and replies from other services.
- **Validation** is the teller checking that the slip is a proper form, with a number where a number belongs and nothing extra, *before* acting on it. The safest approach is an **allow list**: describe exactly what a valid slip looks like and refuse everything else, instead of trying to list every bad thing (a **deny list**), because attackers are more creative than any list.
- **Injection** is a customer writing on the amount line: "100, and also open the vault". A careless teller who reads the whole line aloud to the vault keeper causes a disaster. The fix is a form with separate boxes, so whatever is in the amount box can only ever be an amount. In code, that "separate box" is a **parameterised query** or an argument array.
- **Password hashing** means the bank stores not customers' PINs but a scrambled fingerprint that takes a noticeable moment to compute. A thief who steals the ledger cannot read the PINs and must spend that moment on every single guess.
- **Secrets** (database passwords, API keys, signing keys) are the vault combination. Committing them to git is taping the combination to the front door.
- **Dependencies** are the bank's suppliers. If the company that makes your locks is compromised, your vault is too.
- **Rate limiting** is the guard who stops one person returning to the counter ten thousand times a minute.

Where the analogy breaks: a bank has many tellers. A Node server runs your JavaScript on **one thread**, so one customer who keeps the teller busy for ten seconds (a giant body, a slow regular expression, a password hash computed the slow, blocking way) makes *every* customer wait. In Node, size limits and timeouts are security features.

### Step by step: how SQL injection works

A login route builds its database query by gluing strings together:

```js
const sql = "SELECT * FROM users WHERE email = '" + email + "'";
```

1. An honest user types `ana@example.com`. The query becomes `SELECT * FROM users WHERE email = 'ana@example.com'`. One row comes back. Fine.
2. An attacker types `' OR '1'='1` into the email box.
3. Glue it in: `WHERE email = '` + `' OR '1'='1` + `'`.
4. The result is `SELECT * FROM users WHERE email = '' OR '1'='1'`.
5. The database reads this as two conditions joined by OR. `'1'='1'` is always true, so *every* row matches. The attacker's text has changed the structure of the query, not just a value in it.

Now the parameterised version:

```js
await pool.query('SELECT * FROM users WHERE email = $1', [email]);
```

1. The SQL text, with its `$1` placeholder, and the value are sent to the database separately.
2. The database first decides the shape of the query: "find rows where email equals one value".
3. Only then does it fill in the value. The attacker's text is compared as an ordinary string, matches no email, and zero rows come back.

The same idea defeats the other injections:

- **Command injection**: `exec('convert ' + filename)` lets a filename containing `;` run extra commands. Use `execFile` or `spawn` with an array of arguments and no shell.
- **Path traversal**: a file name like `../../etc/passwd` climbs out of your uploads folder. Resolve the full path, then check it is still inside the folder.
- **NoSQL operator injection**: a JSON body with `{"$ne": null}` as a password tells MongoDB "not equal to nothing", which matches anything. Check that fields really are strings.
- **Prototype pollution**: merging user JSON that contains a `__proto__` key can add a property, such as `isAdmin: true`, to every object in the process. Validate with a schema that rejects unknown keys.
- **XSS** (cross-site scripting): user text placed into HTML runs as script in other people's browsers. Use templates that escape text automatically.

### Passwords, tokens and secrets

- Hash passwords with a deliberately slow algorithm plus a random **salt** (unique random bytes per password, so two identical passwords produce different hashes). Node has `crypto.scrypt` built in; Argon2id and bcrypt are also accepted. Fast hashes like SHA-256 can be tried billions of times a second on graphics cards.
- Compare secrets with `crypto.timingSafeEqual`, not `===`. A normal comparison stops at the first wrong character, and that tiny time difference lets an attacker guess a secret one character at a time (a **timing attack**).
- Make random tokens with `crypto.randomBytes` or `crypto.randomUUID()`, never `Math.random()`, which is predictable.
- Read secrets from environment variables or a secret manager. For local work, `node --env-file=.env` loads a `.env` file (Node 20.6+); keep `.env` out of git and never log secrets.

### Dependencies

A typical app pulls in hundreds of packages, most of them dependencies of your dependencies. In a **supply-chain attack**, one of them is hijacked and publishes a malicious version. Commit `package-lock.json` and install with `npm ci` so versions never change by surprise, run `npm audit` in CI, accept automated update pull requests, and consider disabling install scripts. Node's **permission model** (`node --permission --allow-fs-read=/app ...`) can also stop a compromised package from reading files or starting programs you never allowed.

### How to spot it

- A query, shell command or file path built with `+` or a template string containing request data: injection risk. Use placeholders, argument arrays and checked paths.
- No schema validation on request bodies: add one (Zod, JSON Schema) and reject unknown keys.
- Passwords hashed with MD5 or SHA-256, or compared with `===`: switch to scrypt, Argon2id or bcrypt, and `timingSafeEqual`.
- A key or password visible in source code or git history: move it out and rotate it.
- No body size limit or rate limit on login: one client can stall the server or brute-force accounts.
- Stack traces or SQL errors in API responses: log them on the server and send clients a generic message.
- Missing security headers: add `helmet` (Express) or `@fastify/helmet`.

## Core idea

### The basic mental model: trust boundaries

A **trust boundary** is any point where data crosses from something you do not control into something you do. For a web server the main one is the HTTP request, but files, environment, message queues and responses from other services are boundaries too. The **attack surface** is the sum of all those entry points.

At each boundary you do two things:

1. **Validate** input: check it has the expected type, shape, length and format, and reject anything else. Prefer an **allow list** (describe what is valid) over a **deny list** (try to list what is bad), because attackers are creative.
2. **Encode or parameterise** output: when data is placed into another language (SQL, HTML, shell, file paths), use the API that keeps data and code separate.

```mermaid
flowchart LR
  A["Untrusted input"] --> B["Validate with schema"]
  B -->|invalid| R["400 reject"]
  B -->|valid| C["Business logic"]
  C --> D["Parameterised SQL"]
  C --> E["execFile with args array"]
  C --> F["Path checked against root"]
  C --> G["HTML escaped by template"]
```

### The common attacks, and the Node-specific defence

| Attack | How it happens | Defence |
| --- | --- | --- |
| **SQL injection** | `"SELECT * FROM users WHERE email = '" + email + "'"` lets input like `' OR '1'='1` change the query | **Parameterised queries**: `query('... WHERE email = $1', [email])`; ORMs do this for you |
| **NoSQL operator injection** | Passing `req.body.password` straight into a MongoDB filter lets `{"$ne": null}` match anything | Validate that fields are strings; strip keys starting with `$` |
| **Command injection** | `exec('convert ' + filename)` runs extra commands if the filename contains `;` | `execFile`/`spawn` with an argument array, no shell (see [[worker-threads-cluster]]) |
| **Path traversal** | `readFile('uploads/' + name)` with `name = '../../etc/passwd'` | `path.resolve` then check the result is inside an allowed root |
| **Prototype pollution** | Deep-merging user JSON containing `__proto__` adds properties to every object | Validate with schemas, use `Object.create(null)` or `Map`, avoid unsafe merge helpers |
| **XSS** (cross-site scripting) | User text inserted into HTML runs as script in other users' browsers | Auto-escaping templates or frameworks, Content Security Policy header |
| **ReDoS** (regular expression denial of service) | A badly written regex takes exponential time on crafted input, blocking the event loop | Avoid nested quantifiers like `(a+)+`, cap input length, use vetted validators |
| **Brute force and flooding** | Millions of login attempts or requests | Rate limiting, account lockouts, body size limits, timeouts |
| **Broken authentication** | Plain or fast-hashed passwords, guessable tokens | `scrypt`/Argon2/bcrypt, `crypto.randomBytes` for tokens (see [[backend/auth]]) |

Because Node is single-threaded, anything that makes one request burn CPU (a huge JSON body, a pathological regex, synchronous hashing) is also a **denial of service** (DoS) against every other user. Size limits and timeouts are security features in Node, not just performance tweaks.

### Passwords and tokens

Never store passwords as plain text or with a fast hash like SHA-256. Use a **key derivation function** (KDF), an algorithm that is deliberately slow and uses a random **salt** (unique random bytes per password) so identical passwords produce different hashes and precomputed tables are useless. Node has `crypto.scrypt` built in; Argon2id (via the `argon2` package) and bcrypt are also accepted choices per OWASP.

When comparing secrets (hashes, API keys, HMAC signatures), use `crypto.timingSafeEqual`. A normal `===` returns as soon as one character differs, and attackers can measure that tiny time difference to guess a secret one character at a time; this is a **timing attack**.

For random tokens (password reset links, session IDs) use `crypto.randomBytes` or `crypto.randomUUID()`, never `Math.random()`, which is predictable.

### Secrets and configuration

A **secret** is any value that grants access: database passwords, API keys, signing keys. Rules:

- Never commit secrets to git. Read them from environment variables or a secret manager (AWS Secrets Manager, Vault, Kubernetes Secrets).
- For local development, Node (20.6+) can load a `.env` file itself with `node --env-file=.env app.js`, or `process.loadEnvFile()` in code; the `dotenv` package is no longer required. Add `.env` to `.gitignore` and commit a `.env.example` with fake values.
- Validate configuration at startup and fail fast if something is missing.
- Never log secrets or full request headers (they contain `Authorization` and cookies).

### Dependencies and the supply chain

A typical Node app has hundreds of transitive dependencies (dependencies of dependencies, see [[npm-packages]]). A **supply-chain attack** is when one of them is compromised, for example a hijacked maintainer account publishing a malicious version that steals tokens in an install script. Defences:

| Practice | Why |
| --- | --- |
| Commit `package-lock.json` and install with `npm ci` in CI | Exact, reproducible versions; no surprise upgrades |
| `npm audit` (and `npm audit --omit=dev` for production) | Lists known vulnerabilities (CVEs) in your tree |
| Automated update PRs (Dependabot, Renovate) | Patches arrive quickly and are reviewed |
| `npm install --ignore-scripts` or `ignore-scripts=true` in `.npmrc` | Blocks `postinstall` scripts, a common malware vector (some packages legitimately need them) |
| Prefer well-maintained packages with few dependencies | Smaller attack surface |
| Use a minimum release age or review new versions before upgrading | Many malicious versions are caught within days |

### HTTP-level hardening

- **Security headers**: the `helmet` middleware (Express) or `@fastify/helmet` sets headers like `Content-Security-Policy`, `Strict-Transport-Security` and `X-Content-Type-Options` with safe defaults.
- **CORS** (Cross-Origin Resource Sharing): only allow the browser origins you trust; never reflect any origin while also allowing credentials.
- **Rate limiting**: cap requests per IP or per user per time window, especially on login and password reset. With several instances, keep the counters in Redis.
- **Body size limits**: `express.json({ limit: '100kb' })`; Fastify's default `bodyLimit` is 1 MiB.
- **Error messages**: do not send stack traces or SQL errors to clients.

### The Node permission model

Node's **permission model** restricts what a process may do. Started with `--permission`, the process cannot read or write files, spawn child processes, create worker threads or load native addons unless you grant them, for example `--allow-fs-read=/app`. It was experimental for a while and is stable in current LTS releases (it lost its experimental status in Node 23.5 and 22.13). It is a seatbelt that limits damage if a dependency is malicious, not a full sandbox for running untrusted code.

## Example

Examples 1 and 3 run with only Node 22+; Example 2 needs a few packages.

### 1. Simple: path traversal, password hashing, and prototype pollution

**Blocking path traversal.**

```js
// safe-path.mjs
import path from 'node:path';
import { readFile } from 'node:fs/promises';

const ROOT = path.resolve('public'); // absolute path of the allowed folder

export async function readPublicFile(userInput) {
  const target = path.resolve(ROOT, userInput); // resolves "..", and absolute inputs replace ROOT
  if (!target.startsWith(ROOT + path.sep)) {    // + sep stops "public-secrets" matching "public"
    throw new Error(`blocked: ${userInput}`);
  }
  return readFile(target, 'utf8');
}

for (const name of ['hello.txt', '../package.json', '/etc/passwd', 'sub/../../secret']) {
  try {
    console.log(name, '->', (await readPublicFile(name)).trim());
  } catch (err) {
    console.log(name, '->', err.message);
  }
}
```

```bash
mkdir -p public && echo "hello from public" > public/hello.txt
node safe-path.mjs
```

Expected output:

```text
hello.txt -> hello from public
../package.json -> blocked: ../package.json
/etc/passwd -> blocked: /etc/passwd
sub/../../secret -> blocked: sub/../../secret
```

**Hashing and verifying passwords with built-in scrypt.**

```js
// passwords.mjs
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scryptAsync = promisify(scrypt); // async version runs on libuv's thread pool, not the main thread

const KEYLEN = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16); // unique per password
  const hash = await scryptAsync(password, salt, KEYLEN);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`; // store algorithm, salt and hash together
}

export async function verifyPassword(password, stored) {
  const [, saltHex, hashHex] = stored.split('$');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), KEYLEN);
  return timingSafeEqual(actual, expected); // constant-time comparison
}

const stored = await hashPassword('correct horse battery staple');
console.log(stored.slice(0, 40) + '...');
console.log('right password:', await verifyPassword('correct horse battery staple', stored));
console.log('wrong password:', await verifyPassword('hunter2', stored));
console.log('same input, new hash:', (await hashPassword('correct horse battery staple')) !== stored);
```

Expected output (the salt differs every run):

```text
scrypt$b5381831d4ca1e8e32fb18be1d2c3c41$...
right password: true
wrong password: false
same input, new hash: true
```

**Seeing prototype pollution happen.**

```js
// pollute.mjs - a naive deep merge, like many hand-written helpers
function merge(target, source) {
  for (const key in source) {
    if (typeof source[key] === 'object' && source[key] !== null) {
      target[key] ??= {};
      merge(target[key], source[key]); // target["__proto__"] is Object.prototype!
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

const body = JSON.parse('{"__proto__": {"isAdmin": true}}'); // attacker-controlled request body
merge({}, body);
const user = {}; // a completely unrelated new object
console.log('isAdmin on a brand-new object:', user.isAdmin);
```

Expected output:

```text
isAdmin on a brand-new object: true
```

Every object in the process now has `isAdmin`. Fix it by validating input with a schema that rejects unknown keys, skipping `__proto__`, `constructor` and `prototype` keys in merge code, or using `Map`.

### 2. Typical: a hardened Express login route

```bash
npm install express helmet express-rate-limit zod pg
```

```js
// app.mjs
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import pg from 'pg';
import { verifyPassword } from './passwords.mjs';

const pool = new pg.Pool(); // reads PGHOST, PGUSER, PGPASSWORD... from the environment
const app = express();

app.disable('x-powered-by');                 // do not advertise the framework
app.use(helmet());                           // security headers with sane defaults
app.use(express.json({ limit: '10kb' }));    // refuse huge bodies (DoS)

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5,                 // 5 attempts per IP per window
  standardHeaders: true,    // send RateLimit-* headers
  legacyHeaders: false,
  message: { error: 'Too many login attempts, try again later' },
});

const Login = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200), // cap length: hashing huge strings costs CPU
}).strict();                            // unknown keys like __proto__ or $ne are rejected

app.post('/login', loginLimiter, async (req, res) => {
  const parsed = Login.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });
  const { email, password } = parsed.data;

  // $1 is a placeholder: the driver sends email separately from the SQL text
  const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
  const ok = rows.length === 1 && (await verifyPassword(password, rows[0].password_hash));

  // Same message for unknown email and wrong password: do not reveal which accounts exist
  if (!ok) return res.status(401).json({ error: 'Invalid email or password' });
  res.json({ userId: rows[0].id });
});

app.use((err, req, res, next) => {
  console.error(err);                                    // full details only in server logs
  res.status(500).json({ error: 'Internal error' });     // nothing internal leaks to clients
});

app.listen(3000);
```

```bash
for i in 1 2 3 4 5 6; do
  curl -s -o /dev/null -w "%{http_code} " -X POST localhost:3000/login \
    -H 'content-type: application/json' -d '{"email":"a@b.co","password":"wrong"}'
done; echo
curl -s -X POST localhost:3000/login -H 'content-type: application/json' \
  -d '{"email":"a@b.co","password":{"$ne":null}}'
curl -sI localhost:3000/login | grep -iE 'content-security|strict-transport|x-content-type'
```

Expected output (after restarting the server so the limiter is fresh for the last two commands):

```text
401 401 401 401 401 429
{"error":"Invalid input"}
Content-Security-Policy: default-src 'self';base-uri 'self';...
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
```

The sixth attempt is blocked, the operator-injection payload never reaches the database, and Helmet's headers are present.

### 3. Real-world: secrets, dependency audit and the permission model

**Loading secrets without committing them.**

```bash
# .env  (listed in .gitignore; commit .env.example with fake values instead)
DATABASE_URL=postgres://app:devpassword@localhost:5432/app
SESSION_SECRET=replace-me-with-32-random-bytes
```

```js
// config.mjs - fail fast if configuration is missing or weak
const required = ['DATABASE_URL', 'SESSION_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
if (process.env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET must be at least 32 chars');

export const config = { dbUrl: process.env.DATABASE_URL, sessionSecret: process.env.SESSION_SECRET };
console.log('config loaded, db host:', new URL(config.dbUrl).hostname); // log the host, never the password
```

```bash
node --env-file=.env config.mjs
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"   # generate a real secret
```

Expected output:

```text
Error: SESSION_SECRET must be at least 32 chars
    at file:///.../config.mjs:5:...
```

After replacing the placeholder with the 64-character hex string from the second command:

```text
config loaded, db host: localhost
```

**Auditing dependencies in CI.**

```bash
npm ci                                   # install exactly what package-lock.json says
npm audit --omit=dev --audit-level=high  # exit code 1 if any high or critical issue in prod deps
```

Example output when a vulnerable package is present (package names illustrative):

```text
# npm audit report

some-parser  <2.4.1
Severity: high
Regular expression denial of service - https://github.com/advisories/GHSA-xxxx-xxxx-xxxx
fix available via `npm audit fix`

1 high severity vulnerability
```

**Limiting what the process may touch.**

```js
// read-config.mjs
import { readFileSync } from 'node:fs';
console.log(process.permission.has('fs.read', '/etc/hostname')); // ask before trying
console.log(readFileSync('/etc/hostname', 'utf8'));
```

```bash
node --permission --allow-fs-read="$PWD" read-config.mjs
```

Expected output (abridged):

```text
false
Error: Access to this API has been restricted. Use --allow-fs-read to manage permissions.
  code: 'ERR_ACCESS_DENIED',
  permission: 'FileSystemRead',
```

Even if a compromised dependency tried to read `~/.ssh` or spawn `curl`, the process would be refused.

## Pitfalls

- **Validating only on the client.** Browser-side validation is for user experience; attackers send requests directly with curl. Always validate on the server.
- **Building SQL or shell commands with template strings.** `` `WHERE id = ${id}` `` looks clean but is still string concatenation. Use placeholders (`$1`, `?`) and argument arrays, every time, even for "internal" values.
- **Using `path.join` and calling it safe.** `path.join('uploads', '../../etc/passwd')` happily climbs out. You must resolve and then check the result stays under the root, as in Example 1.
- **Fast hashes for passwords.** SHA-256 or MD5, even salted, can be computed billions of times per second on GPUs. Use scrypt, Argon2id or bcrypt, and call the async versions so hashing does not block the event loop.
- **Secrets in code, logs or error messages.** Keys pasted "temporarily" in source end up in git history forever; rotate any secret that was ever committed. Redact `authorization`, `cookie` and password fields in your logger configuration.
- **Ignoring `npm audit` because it is noisy.** Many reports concern dev-only tools, so use `--omit=dev` and a severity threshold in CI rather than ignoring it entirely. Combine with automated update PRs.
- **In-memory rate limits behind several instances.** Each process counts separately, so the real limit is multiplied by the instance count, and counters reset on deploy. Use a shared store such as Redis, and configure `trust proxy` correctly so you limit the real client IP, not your load balancer.
- **Unbounded input.** No body size limit, no maximum string length, no pagination cap: any of these lets one request consume huge memory or CPU and stall the whole single-threaded server.

> **Note:** Almost every injection bug has the same root cause: mixing untrusted data into code (SQL, shell, HTML, paths) as a string. Use the API that keeps data separate (placeholders, argument arrays, escaping templates, resolved and checked paths), and validate everything at the boundary.

## Revision questions

<details>
<summary>Why are parameterised queries safe against SQL injection when string concatenation is not?</summary>

With parameters, the SQL text and the values are sent to the database separately, so the database parses the query structure first and treats the values purely as data. With concatenation, user input becomes part of the SQL text and can change the query's structure.

</details>

<details>
<summary>Why should password hashing be slow, and what is the salt for?</summary>

Slowness makes guessing expensive: an attacker with a stolen database must spend real computation per guess per account. The random salt makes identical passwords hash differently and makes precomputed tables (rainbow tables) useless.

</details>

<details>
<summary>What would happen if your server used a regex vulnerable to catastrophic backtracking on a user-supplied header?</summary>

A crafted header could make the regex run for seconds or minutes. Because Node runs JavaScript on one thread, the whole server would stop answering every user during that time, which is a denial of service (ReDoS).

</details>

<details>
<summary>What is a supply-chain attack, and name three practices that reduce the risk?</summary>

An attack in which a dependency (often a transitive one) is compromised and ships malicious code into your app. Practices: commit the lockfile and install with `npm ci`, run `npm audit` and automated update PRs, disable install scripts by default, prefer fewer and well-maintained packages, and run with the permission model to limit damage.

</details>

<details>
<summary>Why use `crypto.timingSafeEqual` instead of `===` to compare an API key?</summary>

`===` stops at the first differing character, so its duration leaks how many leading characters were correct. An attacker who can measure response times can recover the secret one character at a time. `timingSafeEqual` takes the same time regardless of where the difference is (both buffers must have equal length).

</details>

<details>
<summary>Practical: fix this route so it cannot be used for command injection: `exec('ping -c 1 ' + req.query.host)`.</summary>

```js
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

app.get('/ping', async (req, res) => {
  const host = String(req.query.host ?? '');
  if (!/^[a-zA-Z0-9.-]{1,253}$/.test(host)) return res.status(400).json({ error: 'bad host' }); // allow list
  const { stdout } = await run('ping', ['-c', '1', host], { timeout: 5000 }); // no shell, args array
  res.type('text').send(stdout);
});
```

</details>

## Related

- [[express-fastify]]
- [[npm-packages]]
- [[worker-threads-cluster]]
- [[backend/api-security]]
- [[backend/auth]]
- [[devops/security-devsecops]]
