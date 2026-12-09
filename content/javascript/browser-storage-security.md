---
title: "Browser storage and front-end security"
summary: "Every place a browser can keep data (cookies, Web Storage, IndexedDB, Cache API, OPFS) with limits and trade-offs, plus XSS, CSRF, clickjacking and other front-end attacks and the defenses: CSP, SameSite, Trusted Types."
parent: dom-and-events
order: 20
level: intermediate
tags: [browser, security, storage, xss]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
  - https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies
  - https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
  - https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
---

## TL;DR

Browsers offer several storages with different lifetimes, sizes and security properties: cookies (sent with every request), `localStorage` and `sessionStorage` (small, synchronous, readable by any script on the origin), IndexedDB, Cache API and OPFS (large, asynchronous). The main front-end attacks are **XSS** (attacker script runs on your origin and can read everything JS can) and **CSRF** (attacker makes the victim's browser send authenticated requests). Defend with output encoding, `HttpOnly` + `SameSite` cookies, CSRF tokens and a strict **CSP**.

## Explained simply

### The problem, before any jargon

A web app needs to remember things on your computer: that you are logged in, that you chose dark mode, the draft you were typing, a copy of data so the app works offline. The browser offers several places to keep that data, and they differ in size, how long they last, and who can read them.

At the same time, every page you visit runs code written by strangers. If your banking site and a hostile site could read each other's data, the web would be unusable. So the browser enforces walls between sites, and attackers spend their time looking for ways around those walls. The two most common tricks are getting their own code to run inside your site (**XSS**) and getting your browser to send a request to your site on their behalf (**CSRF**). Where you store data decides how much damage each trick can do.

### The picture to keep in your head

Think of each website as an **apartment building**, and the browser as a strict city that keeps buildings apart.

- A building's address is its **origin**: the scheme, host and port together, such as `https://app.example.com:443`. The rule that a building's residents can only open their own lockers is the **same-origin policy**. A **site** is a looser idea: the whole block, such as everything under `example.com`. Cookies care about the block; most other rules care about the building.
- The residents are the **scripts** running on the page. Any script in the building, including one you loaded from someone else, has the same keys as every other script.
- A **cookie** is a ticket stub the server hands you. You automatically show it every time you walk through any door of that building (the browser attaches it to every matching request). Convenient, but anyone who can push you through a door gets to use your ticket.
- **localStorage** is a locker in the lobby. Any resident can open it, it holds a few megabytes of text, and it stays until someone empties it. **sessionStorage** is the same locker but emptied when you close the tab.
- **IndexedDB**, the **Cache API** and **OPFS** are the basement warehouse: large, structured, and accessed without blocking (asynchronous).

Now the attacks in the same picture:

- **XSS (cross-site scripting)** is a stranger sneaking in and living in the building as a resident. Their script has every key the real scripts have: it can read the lobby locker and act as you.
- **CSRF (cross-site request forgery)** is a stranger in another building tricking you into walking through your bank's door while holding your ticket. They never see the ticket; they just get you to use it.
- **CSP (Content Security Policy)** is the doorman's list: a header that tells the browser exactly which scripts are allowed in.

Where the picture breaks: a "stranger" is often not a person but a piece of text. If your page treats a user's comment as code instead of as text, that comment becomes a resident.

### Step by step: one comment, two attacks

You run a notes app. The session id lives in `localStorage`, and the "delete account" endpoint accepts a plain form POST.

1. **The attacker posts a comment** whose text is an image tag with a broken source and an `onerror` handler containing JavaScript. Your server saves it unchanged. This is **stored XSS**.
2. **Another user opens the page.** Your code inserts the comment with `innerHTML`, which tells the browser "parse this as HTML". The browser builds the image, it fails to load, and the handler runs. The attacker's script is now a resident of your origin.
3. **The script reads `localStorage`** and sends the session id to the attacker's server. The attacker can now log in as that user from anywhere, until the session expires.
4. **Fix 1: treat text as text.** Insert the comment with `textContent`, which never parses HTML. Now the comment shows up as harmless characters. Frameworks such as React do this for you unless you use escape hatches like `dangerouslySetInnerHTML`.
5. **Fix 2: move the session id into a cookie** set with `HttpOnly` (scripts cannot read it), `Secure` (HTTPS only) and `SameSite=Lax`. Even if some XSS slips through later, the script cannot steal the id. It can still send requests while the page is open, which is why fixing XSS comes first.
6. **The attacker switches to CSRF.** They put a hidden form on their own site that auto-submits a POST to your "delete account" endpoint. The victim visits it while logged in. Without protection, the browser attaches your cookie and the server obeys.
7. **Fix 3: SameSite plus a token.** With `SameSite=Lax`, the browser does not send the cookie on a cross-site POST, so the request arrives logged out. As a second layer, the server requires a random **CSRF token** that your own pages include in forms or a header. The attacker's site cannot read it, because of the same-origin policy.
8. **Fix 4: a strict CSP.** The server sends a header that allows only scripts carrying a random **nonce** generated for that response. Injected markup does not have the nonce, so even if an encoding mistake happens, the browser refuses to run it.

### Which storage for what

- Small, non-secret preferences (theme, language): `localStorage`.
- Per-tab temporary state (a multi-step form): `sessionStorage`.
- Large or structured data, offline copies, queued writes: IndexedDB, usually through a small wrapper library.
- Anything the server needs on every request, especially a session id: a cookie with `HttpOnly`, `Secure` and `SameSite`.
- Short-lived access tokens: a JavaScript variable in memory, refreshed through an HttpOnly cookie.
- Never: long-lived tokens or secrets in `localStorage`.

Sizes are approximate and vary by browser: cookies are about 4 KB each, Web Storage about 5 to 10 MB per origin, the asynchronous stores much more. Browsers may also delete stored data under disk pressure unless the site asks for persistent storage.

### Why XSS is the bigger problem

CSRF only lets an attacker fire blind requests. XSS lets them read and act inside your origin, so it also defeats CSRF tokens (a resident can read the token). That is why the order of defenses is: encode output correctly, sanitize any rich HTML you must render, add a strict CSP, and then make cookies `HttpOnly` and `SameSite` to limit what a mistake can cost.

### How to spot it

- Any place user text reaches `innerHTML`, `document.write`, `eval`, or an `href` built from user input: possible XSS.
- Tokens or session ids in `localStorage`, or in URLs: one XSS away from theft.
- A cookie set without `HttpOnly`, `Secure` or `SameSite`: ask why.
- An endpoint that changes data on a GET request, or accepts cross-site form posts with no token or `Origin` check: possible CSRF.
- A CSP containing `'unsafe-inline'` or whole CDN domains: weaker than it looks.
- Your site loading in someone else's invisible frame: clickjacking, blocked with `frame-ancestors`.

## Core idea

### The same-origin policy

An **origin** is scheme + host + port (`https://app.example.com:443`). The **same-origin policy** says a page can freely read data only from its own origin: scripts, storage, and responses to `fetch` are isolated per origin. Almost every browser security feature builds on that, and every attack below is a way to get around it. Note that a **site** (scheme + registrable domain, such as `example.com`) is a broader boundary used by cookies and `SameSite`.

### Every client-side storage option

| Storage | Size (typical) | Lifetime | API | Sent to server? | Readable by JS? |
| --- | --- | --- | --- | --- | --- |
| **Cookies** | about 4 KB each, about 50+ per domain (browser-dependent) | Session or until `Expires`/`Max-Age` | `document.cookie`, `Set-Cookie` header, Cookie Store API | Yes, automatically on matching requests | Unless `HttpOnly` |
| **localStorage** | about 5 to 10 MB per origin | Until cleared | Sync key-value strings | No | Yes |
| **sessionStorage** | about 5 to 10 MB per origin | One tab (and its reloads) | Same as localStorage | No | Yes |
| **IndexedDB** | Large (a fraction of disk, hundreds of MB to GB) | Until cleared or evicted | Async, transactional object store with indexes | No | Yes |
| **Cache API** (Service Worker) | Large | Until deleted/evicted | Async, stores `Request`/`Response` pairs | No | Yes |
| **OPFS** (Origin Private File System) | Large | Until cleared | Async (and fast sync in workers) file access | No | Yes |
| **In-memory JS variable** | RAM | Until page unload | Plain variables | No | Yes |
| **Web SQL / AppCache** | Removed/deprecated | | Do not use | | |

Each storage is partitioned **by origin** (and increasingly by top-level site, called **storage partitioning**, to limit third-party tracking). Browsers may evict **best-effort** storage under pressure; call `navigator.storage.persist()` to request persistent storage and `navigator.storage.estimate()` to read quota usage.

### Cookies in detail

A **cookie** is a small piece of data the server sets with the `Set-Cookie` response header; the browser then returns it in the `Cookie` request header. Attributes control security:

| Attribute | Effect |
| --- | --- |
| `HttpOnly` | JavaScript cannot read it (`document.cookie`), which protects session ids from XSS theft |
| `Secure` | Only sent over HTTPS |
| `SameSite=Strict` | Never sent on cross-site requests |
| `SameSite=Lax` | Sent on top-level GET navigations from other sites but not on cross-site POSTs, images, fetch. This is the default in modern browsers when unspecified |
| `SameSite=None; Secure` | Sent cross-site (needed for embedded/third-party use) |
| `Domain` / `Path` | Scope. Omitting `Domain` restricts to the exact host |
| `Max-Age` / `Expires` | Persistence |
| `Partitioned` (CHIPS) | Separate cookie jar per top-level site for third-party embeds |
| `__Host-` prefix | Forces `Secure`, `Path=/`, no `Domain`: strongest scoping |

Typical session cookie: `Set-Cookie: __Host-sid=$TOKEN; Path=/; Secure; HttpOnly; SameSite=Lax`. Third-party cookies are being restricted by browsers; do not build new cross-site designs on them.

### Web Storage (localStorage / sessionStorage)

```js
localStorage.setItem("theme", "dark");
localStorage.getItem("theme");     // "dark"; always a string
localStorage.removeItem("theme");
```

It is **synchronous** (blocks the main thread), stores only strings (use `JSON.stringify`), and has no expiry. Other tabs on the same origin can listen for the `storage` event to sync changes. It is not available in Web Workers or Service Workers. Because it is readable by any script on the page, never store secrets or long-lived auth tokens there.

### IndexedDB

**IndexedDB** is a transactional, asynchronous, NoSQL database in the browser. You open a database with a version, create **object stores** (like tables) and **indexes** in an `upgradeneeded` handler (that is how schema migrations work), then use transactions (`readonly` or `readwrite`) to put/get/delete objects with structured clone (it can store `Blob`, `Date`, `Map`, typed arrays; not functions). The raw API is verbose and event-based, so most people use a wrapper such as `idb` or Dexie. Use it for offline data, large caches, drafts and queued writes; pair it with a Service Worker for offline-first apps.

### Where should I store an auth token?

| Option | XSS can steal it? | CSRF risk | Verdict |
| --- | --- | --- | --- |
| `localStorage` | Yes, trivially | None (not auto-sent) | Avoid for long-lived tokens |
| In-memory (JS variable) + refresh via cookie | Only while page runs | Low | Good for short-lived access tokens |
| `HttpOnly; Secure; SameSite` cookie | No (cannot read it; but attacker script can still make requests as the user) | Yes, needs SameSite/CSRF token | Best default for session ids |

See [[backend/auth]] and [[backend/oauth-oidc]] for the server side of this decision.

### XSS: cross-site scripting

**XSS** happens when an attacker's text is interpreted as code in your page. Because the script runs in your origin, it can read the DOM, `localStorage`, non-HttpOnly cookies, and send requests as the user.

Types:

1. **Stored XSS**: payload is saved on the server (a comment, a profile name) and served to other users.
2. **Reflected XSS**: payload is in the request (a URL query) and echoed in the response.
3. **DOM-based XSS**: client-side JavaScript takes attacker-controlled data (`location.hash`, `postMessage`, `document.referrer`) from a **source** and writes it to a dangerous **sink** (`innerHTML`, `document.write`, `eval`, `setTimeout(string)`, `element.src = "javascript:..."`, `location = ...`).
4. **Mutation XSS (mXSS)**: sanitized HTML that the parser re-interprets differently when inserted, bypassing naive filters.

Defenses, in order of importance:

- **Contextual output encoding**: escape for the context (HTML text, attribute, URL, JS, CSS). Frameworks like React escape by default; the dangerous escape hatches are `dangerouslySetInnerHTML`, `href={userUrl}` with a `javascript:` URL, and server templates marked "raw".
- Use `textContent` instead of `innerHTML`. If you must render rich HTML, sanitize with a maintained library (DOMPurify) or the browser **Sanitizer API** where supported, and sanitize at the last step.
- Validate URLs: allow only `http:` and `https:` for user-supplied links.
- **CSP** as defense in depth (below) and **Trusted Types** to forbid string-to-sink assignments.
- `HttpOnly` cookies limit what a successful XSS can steal (it cannot read the session id but can still act as the user).

### CSRF: cross-site request forgery

**CSRF** tricks a logged-in user's browser into sending a state-changing request to your site. The browser attaches cookies automatically, so the server thinks it is the user. Example: a hostile page auto-submits a form `POST https://bank.example/transfer`.

Defenses:

- **`SameSite` cookies** (Lax by default in modern browsers, Strict for sensitive apps): the browser will not send the cookie on cross-site POST.
- **Anti-CSRF tokens** (synchronizer token pattern): a random per-session value embedded in forms or sent in a custom header and checked on the server. The **double-submit cookie** variant compares a cookie to a header/body value, ideally signed.
- Verify `Origin` / `Referer` headers on unsafe methods, and `Sec-Fetch-Site` where available.
- Require a custom header (for example `X-Requested-With`) or JSON `Content-Type` for APIs, which triggers a CORS preflight that cross-site pages cannot satisfy.
- Never change state on GET.
- APIs using bearer tokens in an `Authorization` header (not cookies) are not CSRF-prone, but then the token's storage matters for XSS.

XSS beats CSRF defenses: a script on your origin can read the CSRF token. Fix XSS first.

### Content Security Policy (CSP)

**CSP** is an HTTP response header that tells the browser which sources of scripts, styles, images and so on are allowed. A strict, modern policy uses nonces or hashes instead of allow-lists of domains:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-$RANDOM_PER_RESPONSE' 'strict-dynamic';
  object-src 'none';
  base-uri 'none';
  frame-ancestors 'none';
  require-trusted-types-for 'script'
```

- `nonce-...` allows only script elements carrying that `nonce` attribute the server generated for that response. A new random nonce per response is required.
- `'strict-dynamic'` lets nonced scripts load further scripts, simplifying bundler setups.
- `frame-ancestors` replaces `X-Frame-Options` (clickjacking defense).
- Use `Content-Security-Policy-Report-Only` first, with `report-to`, to find breakage.
- Inline event handlers and `eval` are blocked unless you allow `'unsafe-inline'` / `'unsafe-eval'`, which defeat much of the protection.

Details of the server side (headers, CORS) are in [[backend/web-security-cors-csp]].

### Other front-end threats and headers

| Threat / control | What it is | Defense |
| --- | --- | --- |
| **Clickjacking** | Your site loaded in a transparent iframe; user clicks hidden buttons | `frame-ancestors` CSP, `X-Frame-Options` |
| **Open redirect** | `?next=` redirects to attacker site | Allow-list redirect targets |
| **Tabnabbing** | Opened page uses `window.opener` to navigate yours | `rel="noopener"` (default for `target=_blank` in modern browsers), `Cross-Origin-Opener-Policy` |
| **Insecure `postMessage`** | Accepting messages from any origin | Check `event.origin`, specify exact `targetOrigin` |
| **Third-party scripts / supply chain** | A compromised npm package or CDN script runs with full privileges | Lockfiles, `npm audit`, Subresource Integrity (`integrity="sha384-..."`), minimal dependencies, CSP |
| **Prototype pollution** | Merging untrusted JSON into objects sets `__proto__` | Safe merge, `Object.create(null)`, schema validation |
| **Sensitive data in URLs** | Tokens in query strings leak via history and Referer | Use headers/bodies, `Referrer-Policy` |
| **MIME sniffing** | Browser executes a file as script | `X-Content-Type-Options: nosniff` |
| **HSTS** | Force HTTPS | `Strict-Transport-Security` |

## Example

### 1. A safe session cookie (Node/Express)

```js
res.cookie("__Host-sid", sessionId, {
  httpOnly: true,       // JS cannot read it, limiting XSS damage
  secure: true,         // HTTPS only
  sameSite: "lax",      // not sent on cross-site POST: CSRF defense
  path: "/",
  maxAge: 1000 * 60 * 60 * 8, // 8 hours
});
```

### 2. XSS: vulnerable and safe code

```js
const name = new URLSearchParams(location.search).get("name"); // attacker-controlled
// Vulnerable: ?name=<img src=x onerror=alert(1)> executes script
greeting.innerHTML = "Hello " + name;
// Safe: treated as text
greeting.textContent = "Hello " + name;

// If rich HTML is required, sanitize first (DOMPurify as an example)
// greeting.innerHTML = DOMPurify.sanitize(name);
```

### 3. A typed IndexedDB wrapper and a CSRF-protected fetch

```ts
import { openDB } from "idb"; // small promise wrapper over IndexedDB

const db = await openDB("notes-app", 1, {
  upgrade(db) {                                   // runs when version increases
    const store = db.createObjectStore("notes", { keyPath: "id" });
    store.createIndex("byUpdated", "updatedAt");
  },
});
await db.put("notes", { id: "n1", text: "hello", updatedAt: Date.now() });
console.log(await db.get("notes", "n1"));         // { id: "n1", text: "hello", updatedAt: ... }

// State-changing request with a CSRF token from a meta tag
const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')!.content;
await fetch("/api/notes", {
  method: "POST",
  credentials: "same-origin",                     // send the session cookie
  headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
  body: JSON.stringify({ text: "hello" }),
});
```

## Pitfalls

- Storing JWTs or session secrets in `localStorage`. One XSS bug exfiltrates them permanently.
- Believing `HttpOnly` stops XSS. It only stops cookie theft; the script can still call your API with the cookie attached.
- Relying on `SameSite=Lax` alone for CSRF where GET requests change state, or where subdomains are untrusted (same site, different origin).
- Using `innerHTML`, `dangerouslySetInnerHTML` or `href={userInput}` without sanitizing and URL checks.
- CSP with `'unsafe-inline'` and wide allow-lists (such as a whole CDN domain): trivially bypassed. Use nonces or hashes.
- Trusting client-side validation or hidden form fields. Always re-check on the server.
- Treating `localStorage` as a database: synchronous, 5 MB-ish, strings only, and wiped when the user clears site data.
- Forgetting that storage can be evicted or blocked (private mode, quota exceeded): wrap in try/catch.

> **Note:** Quotas and `SameSite` defaults differ between browsers and change over time; check MDN's storage quota page and test in the browsers you support before relying on a number.

## Revision questions

<details>
<summary>localStorage vs sessionStorage vs cookies vs IndexedDB: when would you pick each?</summary>

Cookies for small values the server needs on every request (session id, with `HttpOnly`/`Secure`/`SameSite`). `localStorage` for small non-sensitive persistent preferences. `sessionStorage` for per-tab temporary state. IndexedDB for large structured or offline data needing async access, indexes and transactions.

</details>

<details>
<summary>Explain the three types of XSS and the primary defense.</summary>

Stored (saved server-side and served to others), reflected (echoed from the request), DOM-based (client JS moves attacker data from a source such as `location.hash` to a sink such as `innerHTML`). The primary defense is contextual output encoding (use `textContent`, framework escaping), backed by sanitization for rich HTML, CSP and Trusted Types.

</details>

<details>
<summary>How does CSRF work and how do `SameSite` cookies and CSRF tokens mitigate it?</summary>

The browser automatically attaches cookies to requests to your site, even when triggered by another site, so a forged form can perform actions. `SameSite=Lax/Strict` stops the cookie being sent on cross-site POSTs. A CSRF token is an unguessable value the attacker's page cannot read (same-origin policy) that the server requires on unsafe requests. Also check `Origin` and never mutate on GET.

</details>

<details>
<summary>Where should a SPA store its access token?</summary>

Preferably not in `localStorage`. Use an `HttpOnly; Secure; SameSite` session cookie, or keep a short-lived access token in memory and renew it with a refresh token held in an HttpOnly cookie. This reduces the XSS theft window. You then must handle CSRF for cookie-based flows.

</details>

<details>
<summary>What does a strict CSP look like and why are nonces better than allow-lists?</summary>

It sets `script-src` to a per-response random nonce (and optionally `'strict-dynamic'`), `object-src 'none'`, `base-uri 'none'`. Allow-listing domains is bypassable because many allowed hosts (CDNs, JSONP endpoints) can serve attacker-controlled script, whereas a nonce authorizes only the exact tags your server rendered.

</details>

<details>
<summary>What is the difference between an origin and a site, and why does it matter?</summary>

Origin is scheme + host + port and is the boundary for the same-origin policy and CORS. Site is scheme + registrable domain (eTLD+1) and is the boundary for `SameSite` cookies. `a.example.com` and `b.example.com` are different origins but the same site, so `SameSite` does not protect one from the other.

</details>

## Related

- [[backend/web-security-cors-csp]] for server-side headers, CORS and CSP in depth
- [[backend/auth]] for sessions versus tokens
- [[backend/oauth-oidc]] for OAuth flows and token handling in SPAs
- [[backend/api-security]] for protecting the APIs your front end calls
- [[dom-and-events]] for DOM APIs, including the dangerous sinks
- [[browser-rendering]] for performance cost of storage and scripts
- [[react/react-fundamentals]] for how React escapes content by default
