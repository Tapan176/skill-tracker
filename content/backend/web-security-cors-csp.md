---
title: "Web security: HTTPS, CORS, CSP, cookies, CSRF and XSS"
summary: "The browser-side security model a backend developer must know: HTTPS and HSTS, same-origin policy, CORS preflight, Content-Security-Policy, cookie flags, CSRF, XSS and the OWASP Top 10 overview."
parent: api-security
order: 10
level: intermediate
tags: [backend, security, web, cors, csp]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies
  - https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
  - https://top10.owasp.org/2025/
---

## TL;DR

Browsers run code from many sites at once, so they enforce rules: the **same-origin policy** blocks one site from reading another's data, **CORS** is how a server opts in to sharing, **CSP** limits what scripts a page may run, and **cookie flags** limit where cookies travel. Your server must send these headers correctly, use HTTPS with HSTS, defend against **CSRF** (forged requests) and **XSS** (injected scripts), and know the **OWASP Top 10** categories.

## Explained simply

### The problem, before any jargon

Your browser is logged in to many sites at once: your email, your bank, your company dashboard. Each of those logins is usually a **cookie**, a small value the site stored in your browser that the browser sends back automatically with every request to that site. Now you open a random page in a new tab. That page runs its own JavaScript, in the same browser that holds all your cookies.

Without rules, that page could quietly fetch your inbox and read it, or submit a "transfer money" form to your bank with your cookie attached. Browsers therefore enforce a set of rules, and servers send instructions (in **response headers**, small labelled lines that come back with each page or API reply) that tighten or loosen those rules. This topic is about those rules and headers: what each one blocks, and what your backend must send to be safe.

### The picture to keep in your head

Think of the browser as the manager of an apartment building, and every website as a tenant in a locked flat.

- **A flat's address** is an **origin**: the combination of scheme, host and port. `https://app.example.com` and `https://api.example.com` are different flats, and so are `http://` versus `https://` versus a different port. A **site** is the wider building wing (the registered domain, `example.com`), which matters for cookies.
- **The basic house rule** is the **same-origin policy**: a tenant may send letters to any other flat (make requests), but may not open the replies from another flat (read the response). This alone stops a random page from reading your email.
- **A note on a reply saying "the tenant in flat A may read this"** is **CORS** (Cross-Origin Resource Sharing). The server opts in to sharing with specific origins by adding an `Access-Control-Allow-Origin` header. Before delivering certain bigger or unusual packages, the manager phones ahead to ask "will you accept this?". That phone call is the **preflight**, an automatic `OPTIONS` request.
- **A tenant's own house rules** posted on the door, "only run scripts brought in by my own staff", are **CSP** (Content Security Policy): a header telling the browser which script, style and image sources the page may use.
- **Keys** are cookies, and the flags on them are restrictions. `Secure`: only use the key inside an encrypted connection. `HttpOnly`: page scripts cannot read the key. `SameSite`: do not hand the key over when another building's tenant sent the request.
- **The encrypted tunnel** to the building is **HTTPS** (HTTP over TLS encryption). **HSTS** is a sign on the door saying "for the next year, only ever arrive through the tunnel".

Two classic attacks fit the same picture. **CSRF** (Cross-Site Request Forgery) is a stranger tricking you into signing a form at a counter where the clerk recognises your face (your cookie). **XSS** (Cross-Site Scripting) is a stranger who gets inside your flat and acts as you, because their script now runs on your own site.

Where the analogy breaks: the manager (browser) enforces CORS, not the server. A tool like `curl` ignores CORS completely, so CORS never protects your server from direct requests; it protects users' data in their browsers.

### Step by step: a cross-origin call that needs a preflight

Your frontend lives at `https://app.example.com`. It wants to update an order on `https://api.example.com` using `PUT` with an `Authorization` header.

1. **The browser notices the request is not "simple".** Simple requests are GET, HEAD, or form-style POST without custom headers. `PUT` and the `Authorization` header both disqualify this one, so a preflight is needed.
2. **Preflight.** The browser sends `OPTIONS /orders` with `Origin: https://app.example.com`, `Access-Control-Request-Method: PUT` and `Access-Control-Request-Headers: authorization`. It carries no login, so the server must answer it *before* any authentication check.
3. **The server answers** `204` with `Access-Control-Allow-Origin: https://app.example.com`, the allowed methods and headers, and `Access-Control-Max-Age: 600` (the browser may remember this answer for 10 minutes).
4. **The browser compares.** Origin matches, `PUT` is allowed, `Authorization` is allowed. It sends the real `PUT`.
5. **The real response** also carries `Access-Control-Allow-Origin: https://app.example.com`, so the frontend's JavaScript may read it.
6. **Now a page at `https://evil.example` tries the same.** The server's allow-list does not include that origin, so no CORS headers come back, and the browser refuses to send the `PUT` (and would hide any reply from the page's JavaScript).

If cookies should travel too, the server adds `Access-Control-Allow-Credentials: true`, and then the allowed origin must be named exactly, never `*`. Echoing back whatever `Origin` arrives, with credentials on, is the classic mistake: it lets every website read your logged-in users' data.

### Step by step: a forged transfer, then the fix

1. You log in to `bank.example`. It sets a session cookie.
2. Later you open `evil.example`, which contains a hidden form that POSTs to `bank.example/transfer`.
3. Without defences, the browser attaches your bank cookie, the bank sees a valid session, and money moves. CORS does nothing here: the request is sent; the attacker never needed to read the reply.
4. With `SameSite=Lax` on the session cookie, the browser does not attach it to a cross-site POST. The bank sees no session and refuses.
5. As a second layer, the bank requires a **CSRF token**: a random value the bank's own page includes with each state-changing request. `evil.example` cannot know it, so the request fails even if the cookie were sent. Modern browsers also send a `Sec-Fetch-Site: cross-site` header that the server can reject.

### Stopping injected scripts

XSS happens when untrusted text (a comment, a URL parameter) is put into a page as HTML, so the browser runs it as code. The main fix is **output encoding**: turn characters like `<` into `&lt;` so they display as text. Template engines do this by default; the danger is the escape hatches that switch it off. CSP is the second line: a strict policy using a per-response random **nonce** on trusted scripts means injected inline code is refused. `HttpOnly` cookies limit what a successful injection can steal.

### The OWASP Top 10, briefly

The **OWASP Top 10** is a ranked list of the most critical web application risks. In the 2025 edition, **Broken Access Control** (users acting outside their permissions) is first, followed by security misconfiguration, software supply chain failures, cryptographic failures and injection. It is the shared vocabulary of security reviews and audits.

### How to spot it

- A browser console error mentioning "blocked by CORS policy": check the API's allow-list and that `OPTIONS` is handled before authentication.
- `Set-Cookie` lines without `Secure`, `HttpOnly` or `SameSite`.
- No `Strict-Transport-Security` or `Content-Security-Policy` header in responses, or a CSP containing `'unsafe-inline'`.
- Code that builds HTML by string concatenation, or uses `innerHTML`, `|safe` or `dangerouslySetInnerHTML` with user data.
- State-changing actions (transfers, deletes) reachable by GET, or POST endpoints with no token or origin check.

## Core idea

### HTTPS and HSTS

**HTTPS** is HTTP over **TLS** (Transport Layer Security), which encrypts traffic, proves the server's identity with a certificate, and detects tampering. Without it, anyone on the Wi-Fi can read or modify requests, including session cookies. Use TLS 1.2 at minimum and prefer 1.3. Free certificates come from Let's Encrypt.

Redirecting `http://` to `https://` is not enough, because the very first request is still plain and can be hijacked. **HSTS** (HTTP Strict Transport Security) fixes this: the response header

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

tells the browser "for the next year, only ever use HTTPS for this site and its subdomains". The `preload` token lets you submit the domain to the browser **preload list** (hstspreload.org), which requires `max-age` of at least one year and `includeSubDomains`; browsers then use HTTPS even on the first visit. Preloading is hard to undo, so enable it only when every subdomain supports HTTPS.

### Origins and the same-origin policy

An **origin** is the triple scheme + host + port. `https://app.example.com` and `https://api.example.com` are different origins; so are `http://` vs `https://` and `:443` vs `:8443`. A **site** is looser: the registrable domain (`example.com`), ignoring subdomains. The distinction matters for cookies.

The **same-origin policy (SOP)** says JavaScript on one origin may *send* requests to other origins but may not *read* their responses (with a few exceptions like images and scripts that execute but are not readable). Without it, any page you open could silently read your webmail.

### CORS

**CORS** (Cross-Origin Resource Sharing) is the controlled loosening of SOP. If your frontend at `https://app.example.com` calls `https://api.example.com`, the browser asks the API for permission through response headers.

- **Simple requests** (GET, HEAD, or POST with form-like content types and no custom headers) are sent immediately; the browser then checks the response header `Access-Control-Allow-Origin` (ACAO) and either exposes the response to JavaScript or hides it.
- **Preflighted requests** (JSON bodies with `Content-Type: application/json`, custom headers like `Authorization`, or methods like PUT and DELETE) first trigger a **preflight**: an automatic `OPTIONS` request asking "may I send this?". The server answers with what it allows; only then does the browser send the real request.

```mermaid
sequenceDiagram
  participant B as Browser at app.example.com
  participant S as API at api.example.com
  B->>S: OPTIONS /orders with Origin and Access-Control-Request-Method PUT
  S->>B: 204 with Allow-Origin, Allow-Methods, Allow-Headers, Max-Age
  B->>S: PUT /orders with Origin and Authorization
  S->>B: 200 with Access-Control-Allow-Origin
  Note over B: JavaScript may now read the response
```

Key headers:

| Header | Meaning |
| --- | --- |
| `Access-Control-Allow-Origin` | The one origin allowed (or `*` for any) |
| `Access-Control-Allow-Methods` | Methods allowed on preflight |
| `Access-Control-Allow-Headers` | Request headers allowed on preflight |
| `Access-Control-Allow-Credentials: true` | Allow cookies and auth; then ACAO must be a specific origin, never `*` |
| `Access-Control-Max-Age` | Seconds the browser may cache the preflight result |
| `Access-Control-Expose-Headers` | Response headers JavaScript may read |
| `Vary: Origin` | Required when ACAO changes per request, so caches do not mix responses |

Crucial facts: CORS is enforced **by the browser only**, `curl` ignores it; it protects the *user's* browser data, not your server; and a blocked CORS request has often still reached your server. Never "fix" CORS by reflecting any `Origin` header with credentials enabled, since that lets every site read your users' data.

### Content Security Policy (CSP)

**CSP** is a response header that tells the browser which sources of scripts, styles, images and frames the page may use. It is a second line of defense against XSS: even if an attacker injects an inline script tag, the browser refuses to run it when the policy forbids it.

```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-r4nd0m'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
```

- `default-src 'self'`: fallback, only your own origin.
- `script-src`: allowed script sources. A **nonce** (a random value generated per response and placed as a `nonce` attribute on trusted script tags) allows only those tags. A **hash** allows a specific inline script.
- `object-src 'none'` and `base-uri 'none'` close old injection tricks.
- `frame-ancestors 'none'` stops other sites embedding yours (clickjacking); it replaces `X-Frame-Options`.
- Avoid `'unsafe-inline'` and `'unsafe-eval'` in `script-src`: they remove most of the protection.
- Roll out safely with `Content-Security-Policy-Report-Only` plus `report-to`/`report-uri`, which logs violations without blocking.

Other useful headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` to disable unused browser features.

### Cookies and their flags

A **cookie** is a small value the server sets with `Set-Cookie` and the browser sends back on later requests. Session ids usually live in cookies. The flags:

| Flag | Effect |
| --- | --- |
| `Secure` | Sent only over HTTPS |
| `HttpOnly` | Not readable from JavaScript (`document.cookie`), which limits what XSS can steal |
| `SameSite=Strict` | Never sent on cross-site requests |
| `SameSite=Lax` | Sent on cross-site top-level navigations using safe methods (clicking a link), not on cross-site POSTs, images or fetches |
| `SameSite=None; Secure` | Sent on all cross-site requests (needed for embedded third-party widgets) |
| `Domain` / `Path` | Scope. Omitting `Domain` keeps the cookie host-only, which is safer |
| `Max-Age` / `Expires` | Lifetime; without them it is a session cookie |

Modern browsers treat a cookie without `SameSite` as `Lax`, but set it explicitly. The `__Host-` name prefix (for example `__Host-sid`) forces `Secure`, `Path=/` and no `Domain`, preventing subdomains from overwriting it.

### CSRF

**Cross-Site Request Forgery**: you are logged in to `bank.example` (cookie stored). You visit `evil.example`, which contains a hidden form that POSTs to `bank.example/transfer`. The browser attaches your cookie, the bank thinks it is you, and money moves. CORS does not help; the request is sent anyway.

```mermaid
flowchart LR
  V["Victim logged in to bank"] --> E["Visits evil.example"]
  E --> F["Hidden form POST to bank"]
  F --> B["Browser adds bank cookie"]
  B --> S{"Defense present?"}
  S -->|"SameSite or token"| X["Request rejected"]
  S -->|none| T["Transfer executes"]
```

Defenses, layered:

1. `SameSite=Lax` (or `Strict`) session cookies.
2. **CSRF tokens**: a random per-session value the page includes in a header or hidden field; the server compares it with a copy it holds. A **double-submit cookie** is a stateless variant, best when signed.
3. Verify `Origin` (or `Referer`) on state-changing requests, and the `Sec-Fetch-Site` header which modern browsers send.
4. Never change state with GET.
5. APIs authenticating with a bearer token in an `Authorization` header are not vulnerable to classic CSRF, since the browser does not add it automatically.

### XSS

**Cross-Site Scripting** means an attacker's JavaScript runs in your page. Kinds: **stored** (saved in your database, such as a comment, and shown to others), **reflected** (echoed from the URL in the response) and **DOM-based** (client code writes untrusted data into the page, for example with `innerHTML`). Injected script can steal tokens, act as the user and rewrite the page.

Defenses:

- **Output encoding** by context: HTML-escape in HTML, attribute-escape in attributes, and so on. Template engines (Jinja2, React, Go `html/template`) escape by default; bypasses like `|safe`, `dangerouslySetInnerHTML` and `v-html` are the danger.
- Use `textContent`, not `innerHTML`, in client code.
- If you must allow rich HTML, sanitize with a maintained library (DOMPurify on the client, nh3 or bleach on Python servers).
- Add CSP and `HttpOnly` cookies as damage limiters.
- Validate input too, but encoding on output is the real fix.

### The OWASP Top 10 overview

The **OWASP Top 10** is a ranked awareness list of the most critical web application risks. The 2025 edition (published on top10.owasp.org/2025) lists:

| Rank | Category | Short meaning |
| --- | --- | --- |
| A01 | Broken Access Control | Users acting outside their permissions (IDOR, missing checks, SSRF is folded in here) |
| A02 | Security Misconfiguration | Default passwords, open buckets, verbose errors, missing headers |
| A03 | Software Supply Chain Failures | Compromised dependencies, build systems and updates |
| A04 | Cryptographic Failures | No TLS, weak hashing, leaked keys |
| A05 | Injection | SQL, NoSQL, OS command and XSS-class injection |
| A06 | Insecure Design | Missing threat modeling and abuse-case thinking |
| A07 | Authentication Failures | Weak login, session fixation, credential stuffing |
| A08 | Software or Data Integrity Failures | Unsigned updates, insecure deserialization |
| A09 | Security Logging and Alerting Failures | Attacks not logged or noticed |
| A10 | Mishandling of Exceptional Conditions | Errors that leak data or fail open |

The previous edition (2021) is still widely cited in audits; its main differences are that supply chain and exceptional conditions were new in 2025. For APIs, pair it with the API-specific list in [[api-security]].

## Example

### Example 1: Configure CORS and security headers in FastAPI

Python 3.12+, `pip install "fastapi[standard]"`, run with `fastapi dev app.py`.

```python
# app.py
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],   # explicit allow-list, never "*" with credentials
    allow_credentials=True,                      # lets cookies flow cross-origin
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,                                 # cache preflight for 10 minutes
)

@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"  # pure JSON API
    return resp

@app.get("/orders")
def orders():
    return [{"id": 1}]
```

Test the preflight and a disallowed origin:

```bash
curl -si -X OPTIONS localhost:8000/orders \
  -H "Origin: https://app.example.com" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: authorization" | grep -i access-control

curl -si localhost:8000/orders -H "Origin: https://evil.example" | grep -i access-control || echo "no CORS headers for evil origin"
```

Expected output:

```text
access-control-allow-origin: https://app.example.com
access-control-allow-credentials: true
access-control-allow-methods: GET, POST, PUT, DELETE
access-control-allow-headers: Authorization
access-control-max-age: 600
no CORS headers for evil origin
```

### Example 2: Secure session cookie and CSRF token check

Same app style; a login route sets a hardened cookie and unsafe methods require a matching token header.

```python
import secrets
from fastapi import FastAPI, Request, Response, HTTPException

app = FastAPI()

@app.post("/login")
def login(response: Response):
    sid = secrets.token_urlsafe(32)                # unguessable session id
    csrf = secrets.token_urlsafe(32)               # per-session CSRF token
    # NOTE: a real app stores sid -> csrf server side; here the csrf is returned to the page
    response.set_cookie("__Host-sid", sid, httponly=True, secure=True,
                        samesite="lax", path="/", max_age=3600)
    return {"csrf": csrf}                          # page sends it back in X-CSRF-Token

@app.post("/transfer")
def transfer(request: Request):
    if request.headers.get("sec-fetch-site") == "cross-site":    # modern browsers add this
        raise HTTPException(403, "cross-site request blocked")
    if not request.headers.get("x-csrf-token"):                  # a real check compares to stored value
        raise HTTPException(403, "missing CSRF token")
    return {"ok": True}
```

```bash
curl -si -X POST localhost:8000/login | grep -i -E "set-cookie|csrf"
curl -s -X POST localhost:8000/transfer -H "Sec-Fetch-Site: cross-site"
```

Expected output:

```text
set-cookie: __Host-sid=...; HttpOnly; Max-Age=3600; Path=/; SameSite=lax; Secure
{"csrf":"..."}
{"detail":"cross-site request blocked"}
```

### Example 3: Escape output to stop XSS

```python
# pip install jinja2
from jinja2 import Environment

env = Environment(autoescape=True)          # escape by default; this is the safe setting
tpl = env.from_string("<p>Hello {{ name }}</p>")

payload = '<img src=x onerror=alert(1)>'  # attacker-controlled input
print(tpl.render(name=payload))              # encoded, so the browser shows text, not code

unsafe = Environment(autoescape=False).from_string("<p>Hello {{ name }}</p>")
print(unsafe.render(name=payload))           # DANGEROUS: raw attacker HTML lands in the page
```

Expected output:

```text
<p>Hello &lt;img src=x onerror=alert(1)&gt;</p>
<p>Hello <img src=x onerror=alert(1)></p>
```

## Pitfalls

- **Reflecting any Origin with credentials.** It disables SOP for logged-in users. Keep an exact allow-list and add `Vary: Origin`.
- **Thinking CORS protects the server.** It only governs browsers. Always enforce authentication and authorization server side.
- **Forgetting the preflight route.** If a gateway or auth middleware rejects `OPTIONS` with 401 (preflights carry no credentials), the app seems "broken by CORS". Handle `OPTIONS` before authentication.
- **A CSP full of `'unsafe-inline'`.** It looks present but protects nothing. Use nonces or hashes, test in Report-Only first.
- **Relying on SameSite alone for CSRF.** Lax still allows top-level GET navigations, and same-site subdomain attacks bypass it. Add tokens or Fetch Metadata checks for sensitive actions.
- **Storing session tokens where scripts can read them.** Use `HttpOnly` cookies, not `localStorage`, unless you have a strong reason.
- **Enabling HSTS preload too early.** If a subdomain lacks HTTPS it becomes unreachable. Start with a short `max-age`, increase gradually.

> **Note:** Frameworks like Django, Rails, ASP.NET and Spring ship CSRF protection and escaping on by default. Most vulnerabilities appear when developers disable these or build raw HTML and SQL by hand.

## Revision questions

<details>
<summary>What is an origin, and what does the same-origin policy prevent?</summary>

An origin is scheme + host + port. The policy lets a page send requests to other origins but prevents its JavaScript from reading their responses, so a malicious site cannot read your data from another site you are logged in to.

</details>

<details>
<summary>Explain a CORS preflight. When does the browser send one?</summary>

For requests that are not "simple" (JSON content type, custom headers such as Authorization, or methods like PUT or DELETE), the browser first sends an automatic OPTIONS request with `Access-Control-Request-*` headers. The server replies with allowed origin, methods and headers, and only if they match does the browser send the real request. `Access-Control-Max-Age` caches the answer.

</details>

<details>
<summary>Why is `Access-Control-Allow-Origin: *` not allowed together with credentials?</summary>

Browsers reject the combination because it would let any website make authenticated requests and read the results. With credentials the server must name a specific origin, and should add `Vary: Origin`.

</details>

<details>
<summary>What do the Secure, HttpOnly and SameSite cookie flags each do?</summary>

`Secure` sends the cookie only over HTTPS. `HttpOnly` hides it from JavaScript so XSS cannot read it. `SameSite` restricts sending on cross-site requests: Strict never, Lax only on top-level safe navigations, None always (requires Secure).

</details>

<details>
<summary>How does CSRF differ from XSS, and does CORS stop CSRF?</summary>

CSRF makes the victim's browser send a forged request using their cookies, from another site. XSS runs attacker script inside your own site. CORS does not stop CSRF because the request is still sent; defend with SameSite cookies, CSRF tokens and Origin or Sec-Fetch-Site checks.

</details>

<details>
<summary>How does CSP reduce the damage of XSS?</summary>

It tells the browser which script sources are allowed. With a strict policy (nonces or hashes, no unsafe-inline), injected inline script is refused, so even a missed encoding bug usually cannot execute.

</details>

## Related

- [[api-security]] for the API-focused OWASP list, SSRF and secrets
- [[oauth-oidc]] for state, nonce and token handling in browser apps
- [[auth]] for sessions, JWTs and passwords
- [[rate-limiting]] for brute-force and abuse protection
- [[http-fundamentals]] for headers, methods and status codes
- [[how-the-web-works]] for how browsers, DNS and TLS fit together
