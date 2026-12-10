---
title: "Authentication in Node"
summary: "Logging users in safely from a Node app: password hashing with argon2 and bcrypt, cookie sessions, JWT access and refresh tokens, Passport.js and Auth.js, OAuth login with Google or GitHub, and the mistakes that cause real breaches."
parent: security-node
order: 10
level: intermediate
tags: [nodejs, auth, security]
updated: 2026-12-09
sources:
  - https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
  - https://www.passportjs.org/docs/
  - https://authjs.dev/getting-started
  - https://github.com/panva/jose
  - https://github.com/ranisalt/node-argon2
  - https://datatracker.ietf.org/doc/html/rfc9700
---

## TL;DR

**Authentication** answers "who are you?" (authorization answers "what may you do?"). Store passwords only as slow salted hashes (argon2id or bcrypt), then remember the logged-in user with either a **session**, a random ID in an `HttpOnly` cookie that points to data on the server, or a **JWT**, a signed token the client sends back. Sessions are simpler and easier to revoke, so they are the default choice for web apps. For "Log in with Google", use **OAuth 2.0 / OpenID Connect** through a library (Passport.js, Auth.js, or a small client such as `openid-client`) and never write the protocol yourself.

## Explained simply

### The problem, before any jargon

A website has to answer one question on every request: "who is this?". The first time, the user proves it by typing a password. But the web's protocol, HTTP, is **stateless**: each request arrives on its own with no memory of the previous one. Without extra machinery the user would have to type their password on every click. So a login system has three jobs: store passwords so that a stolen database does not reveal them, remember the user after a successful login, and optionally let people log in with an account they already have elsewhere (Google, GitHub).

Proving who someone is is **authentication**. Deciding what they may do once identified is **authorization**, a separate step. This topic is about the first.

### The picture to keep in your head

Picture a members-only club with a front desk.

- **Password hash.** The club never keeps your password. It keeps a scrambled fingerprint of it, produced by a one-way function: easy to compute from the password, practically impossible to reverse. At login it scrambles what you typed and compares fingerprints. Each fingerprint gets a private twist, a **salt** (random bytes unique to each user), so two people with the same password get different fingerprints. The scrambling is deliberately slow (**argon2id** or **bcrypt**), so a thief with the stolen notebook can test only a few guesses per second per processor instead of billions.
- **Session.** After you prove who you are, the desk gives you a coat-check ticket with a random number and keeps your details behind the desk (in a **session store**, such as Redis or a database). The ticket travels in a **cookie**, a small value the browser sends back automatically with every request. To throw you out, the desk tears up its copy and your ticket becomes useless paper. That ability is called **revocation**.
- **JWT** (JSON Web Token). Instead of a ticket, staff give you a stamped wristband saying "member 42, valid until 11 pm". Anyone can read it, but only the club can make the stamp (a cryptographic **signature**). Staff check the stamp without calling the desk. The catch: a lost wristband works for whoever wears it until it expires, so wristbands are short-lived (an **access token**, minutes), and you keep a membership card (a **refresh token**, days) to get a new band at the desk.
- **OAuth / OpenID Connect.** You arrive with a sealed letter from a trusted friend (Google) saying "I vouch for this person". The club checks the seal with the friend directly rather than trusting the letter you carry.

### Step by step: Ada logs in with a session

1. **Sign-up.** Ada chooses a password. The server runs it through argon2id, which produces one string like `$argon2id$v=19$m=65536,t=3,p=4$...`. That string records the algorithm, the cost settings (64 MiB of memory, 3 passes, 4 lanes) and the salt. Only this string is saved.
2. **Login.** Ada sends her email and password. The server loads her stored string and asks argon2 to verify. It re-scrambles the typed password with the same salt and settings and compares: `true`. A typo gives `false`. If the email is unknown, the server still does the same amount of work and answers with the same "invalid credentials" message, so an attacker cannot learn which emails have accounts.
3. **New ticket.** The server creates a fresh random **session ID**, stores `{ userId: 1 }` under it, and replies with `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax`. Creating a *fresh* ID at login matters: otherwise an attacker who planted a known ID in Ada's browser before login could share her session (**session fixation**).
4. **Next request.** Ada opens her profile. The browser attaches the `sid` cookie automatically. The server looks the ID up, finds userId 1, and returns her data.
5. **Logout.** The server deletes the session record and clears the cookie. If the old cookie is replayed, the lookup finds nothing and the answer is "not logged in".

| Request | Cookie sent? | Server finds | Response |
| --- | --- | --- | --- |
| Login | No | Valid hash match | `{"ok":true}` plus cookie |
| Profile, no cookie | No | Nothing | "not logged in" |
| Profile, with cookie | Yes | userId 1 | `{"userId":1}` |
| Profile after logout | Yes, old one | Nothing | "not logged in" |

### What the cookie flags do

- **`HttpOnly`**: page JavaScript cannot read the cookie, so a script injected into the page (an **XSS** bug) cannot steal it.
- **`Secure`**: the browser only sends it over HTTPS.
- **`SameSite=Lax`**: the browser withholds it on most requests started by other websites, which blocks most **CSRF** (another site tricking your browser into sending a logged-in request).

### Tokens and the refresh dance

With JWTs, a typical access token lives 15 minutes (900 seconds). The app sends it in an `Authorization: Bearer ...` header. When it expires, the app sends the refresh token to a refresh endpoint and gets a new pair. With **rotation**, each refresh token works only once: the server stores only a hash of it and deletes that record when it is used. If the old refresh token ever shows up again, someone copied it, so the server revokes all of that user's refresh tokens and forces a new login. When verifying a JWT, always fix the expected algorithm, issuer and audience, and never put secrets in the payload, since anyone can read it.

For a normal website with one backend, sessions are the simpler default: instant revocation and nothing sensitive in the browser. JWTs suit setups where several separate services must check identity without sharing a session store, or mobile and API clients.

### Logging in with Google

You do not handle the user's Google password. Your app redirects the user to Google with your **client ID**, the permissions you ask for (**scope**, such as `openid email profile`), a random **state** value and a **PKCE** challenge (proof that the same app finishes the flow it started). Google sends the browser back to your registered **redirect URI** with a one-time code. Your server checks the state, exchanges the code for tokens, reads who the user is, and then starts its own normal session. Libraries such as Passport.js, Auth.js or `openid-client` do this correctly; do not write the protocol yourself.

### How to spot problems

- Passwords hashed with MD5 or plain SHA-256, or stored reversibly: crackable after a leak.
- bcrypt with very long passwords: it only uses the first 72 bytes.
- Tokens kept in `localStorage`, or JWTs with no expiry or that accept any algorithm.
- Login endpoints with no rate limit: open to guessing, and slow hashing makes floods expensive for you.
- Different error messages for "no such user" and "wrong password".
- The default in-memory session store in production: sessions vanish on restart and are not shared between servers.
- "Logged in" treated as "allowed": every handler still needs an ownership or role check.

## Core idea

### Authentication versus authorization

- **Authentication** (authn): proving identity, usually with a password, a one-time code, a passkey or a login with another provider.
- **Authorization** (authz): deciding what an identified user can do (roles, permissions, ownership checks).
- A **credential** is the secret proof (password, token). An **identity provider** (IdP) such as Google or GitHub is a service that vouches for who a user is.

This note covers authentication. Many breaches come from skipping authorization ("any logged-in user can read any invoice"), so check ownership on every request. See [[backend/auth]].

### Password hashing

Never store a password. Store a **hash**: a one-way transformation. Fast hashes like SHA-256 are the wrong tool, because an attacker with a stolen database can try billions of guesses per second on a GPU. Use a **password hashing function**, deliberately slow and memory-hungry, with a random **salt** (unique random bytes per password, stored inside the hash string).

| Algorithm | Package | Notes |
| --- | --- | --- |
| **Argon2id** | `argon2` | OWASP's first choice. Memory-hard, so GPUs gain little. Output is a self-describing string like `$argon2id$v=19$m=65536,t=3,p=4$...` |
| **scrypt** | built in: `node:crypto` | No install. Memory-hard. Good if you cannot add dependencies |
| **bcrypt** | `bcrypt` or `bcryptjs` | Very widely deployed. Cost factor 10 or more (12 is common). **Truncates input at 72 bytes**, so very long passwords are cut |

Hashing is **CPU-heavy by design**. The `argon2` and `bcrypt` packages run it off the main thread (libuv thread pool), so the event loop stays free, but a flood of login attempts can still exhaust the pool; rate-limit login endpoints. Aim for roughly 100 to 500 ms per hash on your production hardware, and raise the cost over time. The hash string records its own parameters, so `argon2.needsRehash(hash)` lets you upgrade a user's hash at their next successful login.

### Sessions with cookies

After a successful login the server needs to recognise the same user on later requests, because HTTP is **stateless** (each request stands alone). A **session** solves this:

1. The server creates a random, unguessable **session ID** and stores data (`{ userId: 42 }`) in a **session store**.
2. It sends the ID in a **cookie**: `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax`.
3. The browser attaches the cookie to every request; the server looks the ID up.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Node server
  participant ST as Session store
  B->>S: POST /login with email and password
  S->>S: verify password hash
  S->>ST: save session with userId
  S-->>B: Set-Cookie sid, HttpOnly, Secure
  B->>S: GET /me with Cookie sid
  S->>ST: load session by sid
  ST-->>S: userId 42
  S-->>B: 200 user data
  B->>S: POST /logout
  S->>ST: delete session
```

Cookie flags that matter:

- **`HttpOnly`**: JavaScript cannot read the cookie, so an XSS bug cannot steal it.
- **`Secure`**: sent only over HTTPS.
- **`SameSite=Lax`** (or `Strict`): the browser withholds the cookie on most cross-site requests, which blocks most **CSRF** (cross-site request forgery: another site making your browser send an authenticated request). For state-changing requests from other origins, add a CSRF token too.
- **`maxAge`/`Expires`**: how long it lives.

The in-memory store that ships with `express-session` leaks memory and loses data on restart; it is for development only. Use a Redis, PostgreSQL or similar store in production so that sessions survive restarts and are shared by every instance. Sessions are easy to **revoke**: delete the record, and the user is logged out everywhere immediately. Always **regenerate** the session ID at login (prevents **session fixation**, where an attacker plants a known ID before the victim logs in).

### JWT access and refresh tokens

A **JWT** (JSON Web Token) is three Base64URL parts joined by dots: header, payload (**claims** such as `sub` for user ID and `exp` for expiry) and a **signature**. Anyone can *read* the payload; only the holder of the key can *create* a valid signature. The server verifies the signature and trusts the claims without a database lookup, which is **stateless**.

That statelessness is the trade-off: a valid JWT works until it expires, and you cannot easily revoke it. The standard pattern is therefore two tokens:

| Token | Lifetime | Format | Stored | Purpose |
| --- | --- | --- | --- | --- |
| **Access token** | Short, about 5 to 15 minutes | JWT | Client memory, sent as `Authorization: Bearer ...` | Authorises API calls |
| **Refresh token** | Long, days to weeks | Random opaque string | `HttpOnly` cookie; **hash stored in your database** | Gets a new access token |

With **refresh token rotation**, every refresh issues a new refresh token and invalidates the old one. If an old one is ever presented again, someone stole it, so you revoke the whole token family and force a login.

```mermaid
flowchart TD
  A["Login OK"] --> B["Issue access JWT 15 min"]
  A --> C["Issue refresh token 7 days"]
  B --> D["Call API with Bearer token"]
  D -->|401 expired| E["POST /refresh with cookie"]
  C --> E
  E --> F{"Refresh token valid and unused?"}
  F -->|yes| G["Rotate: new access plus new refresh"]
  F -->|no| H["Revoke family and require login"]
  G --> D
```

JWT rules: always pin the **algorithm** when verifying (never accept `none` or let the token choose), check `iss` (issuer), `aud` (audience) and `exp`, keep secrets at least 32 random bytes for HS256 or use asymmetric keys (RS256, ES256, EdDSA) when other services verify tokens, and never put sensitive data in the payload. Prefer the maintained `jose` library. In browsers, keeping tokens in `localStorage` exposes them to XSS; an `HttpOnly` cookie is safer.

**Sessions or JWTs?** For a typical website or app with one backend, use sessions: simpler, instantly revocable, nothing sensitive in the client. JWTs make sense when several independent services must verify identity without sharing a session store, or for mobile and API clients.

### Passport.js and Auth.js

- **Passport.js** is Express-style middleware built around **strategies**: small plug-ins for each login method (`passport-local` for username and password, `passport-google-oauth20`, `passport-github2`, `passport-jwt` and 500+ more). You supply a `verify` callback that finds or creates the user, and Passport handles `req.login()`, `req.user` and session serialisation. It is mature, flexible and works with Express and Fastify (via adapters), but you still wire up sessions, security headers and error handling yourself.
- **Auth.js** (the successor to NextAuth.js; packages `next-auth` v5 and `@auth/core`) is a higher-level toolkit with ready-made providers, database adapters and cookie-handling, designed for Next.js, SvelteKit and Express. It does more for you but is more opinionated. In 2025 the project moved under the Better Auth team, so check its docs for the current status, and consider **Better Auth** and hosted services (Auth0, Clerk, Supabase Auth, Keycloak) when you want users, MFA and password resets without writing them.

Unless authentication is your product, a well-maintained library or hosted service is usually safer than a custom build: password reset, email verification and MFA each carry their own risks.

### OAuth login ("Log in with Google")

**OAuth 2.0** is a protocol that lets a user grant your app limited access to their account at a provider without giving you their password. **OpenID Connect** (OIDC) adds a standard identity layer on top (an **ID token** saying who the user is). "Log in with X" uses both. The recommended flow for web apps is the **authorization code flow with PKCE**:

```mermaid
sequenceDiagram
  participant U as User browser
  participant A as Your Node app
  participant P as Provider such as Google
  U->>A: Click Log in with Google
  A-->>U: Redirect to provider with client_id, state, code_challenge
  U->>P: Sign in and consent
  P-->>U: Redirect back to your callback with code and state
  U->>A: GET /callback with code and state
  A->>A: check state matches
  A->>P: Exchange code plus code_verifier for tokens
  P-->>A: access token and ID token
  A->>A: find or create user, start session
  A-->>U: Set-Cookie and redirect home
```

Terms: **client ID/secret** identify your app to the provider; the **redirect URI** is the exact callback URL you registered (the provider refuses any other); **scope** lists what you ask for (`openid email profile`); **state** is a random value that stops CSRF on the callback; **PKCE** (Proof Key for Code Exchange) binds the code to the client that started the flow, so a stolen code is useless. Match users by the provider's stable `sub` ID, not by email alone, and only trust an email the provider marks as verified.

## Example

Install the packages once: `npm i argon2 express express-session jose`. All code uses ES modules (`.mjs`) on Node 22 or newer.

### Example 1: hashing and verifying passwords with argon2

```js
// hash.mjs
import argon2 from 'argon2';

const hash = await argon2.hash('correct horse battery staple'); // argon2id with a random salt by default
console.log(hash.slice(0, 30) + '...');                         // the string contains algorithm, cost and salt

console.log('right password:', await argon2.verify(hash, 'correct horse battery staple')); // constant-time compare
console.log('wrong password:', await argon2.verify(hash, 'hunter2'));
console.log('needs rehash:', argon2.needsRehash(hash)); // true later if you raise the cost settings
```

```bash
node hash.mjs
```

Expected output (the salt part of the hash differs on every run, so you will not see the same string twice):

```text
$argon2id$v=19$m=65536,t=3,p=4...
right password: true
wrong password: false
needs rehash: false
```

In a login route, run `argon2.verify` even when the email is unknown (against a dummy hash) and return the same "invalid credentials" message either way. bcrypt has the same shape: `await bcrypt.hash(pw, 12)` and `await bcrypt.compare(pw, hash)`.

### Example 2: cookie sessions with Express

```js
// session-app.mjs
import express from 'express';
import session from 'express-session';

const app = express();
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET ?? 'dev-only-secret', // signs the cookie; load from env in real life
  resave: false,             // do not re-save unchanged sessions
  saveUninitialized: false,  // no cookie for visitors who never log in
  name: 'sid',
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 60 * 60 * 1000 }, // secure: true behind HTTPS in production
  // store: new RedisStore(...)  // the default MemoryStore is for development only
}));

app.post('/login', (req, res, next) => {
  // Demo check only. Real code looks up the user and calls argon2.verify
  if (req.body.user !== 'ada' || req.body.password !== 'pw') {
    return res.status(401).json({ error: 'invalid credentials' });
  }
  req.session.regenerate((err) => {     // new session ID at login: prevents session fixation
    if (err) return next(err);
    req.session.userId = 1;
    req.session.save((err2) => (err2 ? next(err2) : res.json({ ok: true })));
  });
});

app.get('/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'not logged in' });
  res.json({ userId: req.session.userId });
});

app.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {        // removes the server-side record
    if (err) return next(err);
    res.clearCookie('sid');
    res.json({ ok: true });
  });
});

app.listen(3003, () => console.log('up'));
```

```bash
node session-app.mjs &
curl -s -c jar -H 'content-type: application/json' -d '{"user":"ada","password":"pw"}' localhost:3003/login ; echo
curl -s localhost:3003/me ; echo                 # no cookie
curl -s -b jar localhost:3003/me ; echo          # with the cookie jar
curl -s -b jar -X POST localhost:3003/logout ; echo
curl -s -b jar localhost:3003/me ; echo          # old cookie no longer works
```

Expected output:

```text
{"ok":true}
{"error":"not logged in"}
{"userId":1}
{"ok":true}
{"error":"not logged in"}
```

### Example 3: JWT access token plus rotating refresh token with jose

```js
// tokens.mjs
import { SignJWT, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'node:crypto';

const accessKey = new TextEncoder().encode(process.env.JWT_SECRET ?? 'x'.repeat(32)); // 32+ random bytes in real life
const refreshStore = new Map(); // stand-in for a database table: hash -> { userId, expires }

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

async function issueTokens(userId) {
  const access = await new SignJWT({ role: 'user' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuer('my-app')
    .setAudience('my-api')
    .setIssuedAt()
    .setExpirationTime('15m')              // short lifetime limits damage if stolen
    .sign(accessKey);
  const refresh = randomBytes(32).toString('base64url');            // opaque random string, not a JWT
  refreshStore.set(sha256(refresh), { userId, expires: Date.now() + 7 * 864e5 }); // store only its hash
  return { access, refresh };
}

async function verifyAccess(token) {
  const { payload } = await jwtVerify(token, accessKey, {
    algorithms: ['HS256'], issuer: 'my-app', audience: 'my-api',  // pin everything you expect
  });
  return payload;
}

function rotate(refresh) {
  const key = sha256(refresh);
  const rec = refreshStore.get(key);
  refreshStore.delete(key);                // single use: a replayed token will not be found
  if (!rec || rec.expires < Date.now()) throw new Error('invalid refresh token');
  return issueTokens(rec.userId);
}

const t1 = await issueTokens(42);
console.log('access parts:', t1.access.split('.').length);
const p = await verifyAccess(t1.access);
console.log('sub:', p.sub, 'role:', p.role, 'ttl(s):', p.exp - p.iat);
try { await verifyAccess(t1.access.slice(0, -2) + 'xx'); } catch (e) { console.log('tampered ->', e.code); }
const t2 = await rotate(t1.refresh);
console.log('rotated:', t2.refresh !== t1.refresh);
try { await rotate(t1.refresh); } catch (e) { console.log('reuse ->', e.message); }
```

```bash
node tokens.mjs
```

Expected output:

```text
access parts: 3
sub: 42 role: user ttl(s): 900
tampered -> ERR_JWS_SIGNATURE_VERIFICATION_FAILED
rotated: true
reuse -> invalid refresh token
```

In production, a reuse like the last line should also delete all of that user's refresh tokens.

## Pitfalls

- **Fast or unsalted hashes (MD5, SHA-256).** Stolen databases are cracked in hours. Use argon2id, scrypt or bcrypt, and rehash when parameters improve.
- **bcrypt's 72-byte limit.** Longer passwords are silently truncated. Cap length (for example 128 characters) to prevent huge-input DoS, and pre-hash or use argon2 if long passphrases matter.
- **JWT mistakes: `alg: none`, no expiry, huge lifetimes, secrets in git.** Pin `algorithms`, always set `exp`, keep access tokens to minutes, load keys from the environment, and verify `iss` and `aud`.
- **Tokens in `localStorage` or readable cookies.** One XSS bug leaks them. Put refresh tokens and session IDs in `HttpOnly; Secure; SameSite` cookies.
- **No rate limiting or lockout on login, reset and verify endpoints.** Add per-IP and per-account limits (for example `express-rate-limit`, backed by Redis when running several instances) and gradual delays.
- **Leaking whether an account exists.** "No such user" versus "wrong password", or different response times, enables **user enumeration**. Return the same message and do equivalent work either way.
- **Skipping the OAuth `state` and exact redirect URI.** Without `state` the callback is open to CSRF, and loose redirect URIs leak codes. Let a library handle both, and register full callback URLs.
- **Trusting the session or token for authorization.** Being logged in does not mean being allowed. Check ownership and roles in every handler.

> **Note:** If a database leaks, hashed passwords buy time but reused passwords are still at risk. Support **MFA** (TOTP apps or **passkeys**, the WebAuthn standard) for sensitive accounts, check new passwords against breached-password lists, and make logging out of all devices (revoking sessions and refresh tokens) a single action.

## Revision questions

<details>
<summary>Why shouldn't you store passwords with SHA-256, and what should you use instead?</summary>

SHA-256 is designed to be fast, so attackers can test billions of guesses per second against a stolen database. Use a deliberately slow, salted, memory-hard password hash: argon2id (preferred by OWASP), scrypt, or bcrypt with a cost factor of 10 or more.

</details>

<details>
<summary>How does a cookie-based session work, and which cookie flags matter?</summary>

On login the server creates a random session ID, saves user data in a session store keyed by it, and sends the ID in a cookie. The browser returns the cookie on each request and the server looks up the session. Set `HttpOnly` (hidden from JavaScript), `Secure` (HTTPS only) and `SameSite=Lax` or `Strict` (blocks most CSRF), plus an expiry.

</details>

<details>
<summary>What is the difference between an access token and a refresh token, and what is rotation?</summary>

The access token is a short-lived JWT sent with API requests; the refresh token is a long-lived opaque secret used only to obtain new access tokens, stored hashed on the server. With rotation each refresh returns a new refresh token and invalidates the old one, so reuse of an old token signals theft and the whole token family can be revoked.

</details>

<details>
<summary>When would you pick sessions over JWTs?</summary>

For a typical web app with a single backend: sessions are simpler, can be revoked instantly by deleting the server-side record, and keep no sensitive data on the client. JWTs fit when multiple services must verify identity independently or for mobile and third-party API clients, but you then need short expiry and a refresh and revocation strategy.

</details>

<details>
<summary>Walk through the OAuth authorization code flow with PKCE for "Log in with Google".</summary>

Your app redirects the user to Google with a client ID, scopes, a random `state` and a PKCE code challenge. The user signs in and consents, and Google redirects back to your registered callback with a code and the state. Your server checks the state, exchanges the code plus the PKCE verifier for tokens, reads the identity from the ID token, finds or creates the local user (by the provider's `sub`), and starts your own session.

</details>

<details>
<summary>What is session fixation and how do you prevent it?</summary>

An attacker plants a known session ID in the victim's browser before login; if the server keeps that ID after authentication, the attacker shares the logged-in session. Prevent it by generating a new session ID at login (`req.session.regenerate()`) and never accepting session IDs from URLs.

</details>

## Related

- [[security-node]] for the wider threat model: injection, secrets, headers and rate limiting
- [[databases-node]] for storing users, password hashes and sessions
- [[express-fastify]] for middleware order and cookie handling in frameworks
- [[websockets-node]] for authenticating long-lived connections
- [[http-module]] for headers and cookies at the protocol level
- [[backend/auth]] for the language-neutral concepts of authentication and authorization
- [[backend/api-security]] for protecting APIs beyond login
