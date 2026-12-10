---
title: "Secure coding and the OWASP Top 10"
summary: "The OWASP Top 10 web risk categories (2021 list plus the 2025 revision) with a concrete vulnerable example and fix for each, plus secure-coding habits such as validation, least privilege and threat modelling."
parent: null
order: 100
level: intermediate
tags: [security, owasp, secure-coding]
updated: 2026-12-09
sources:
  - https://owasp.org/Top10/
  - https://owasp.org/Top10/2025/0x00_2025-Introduction/
  - https://cheatsheetseries.owasp.org/
  - https://owasp.org/www-project-application-security-verification-standard/
  - https://cwe.mitre.org/
---

## TL;DR

The **OWASP Top 10** is a consensus list of the most critical web application security risks, a good checklist for secure coding and a staple of interviews. The 2021 edition is: Broken Access Control, Cryptographic Failures, Injection, Insecure Design, Security Misconfiguration, Vulnerable and Outdated Components, Identification and Authentication Failures, Software and Data Integrity Failures, Logging and Monitoring Failures, SSRF. A 2025 revision reorders and renames several (notably supply-chain failures and mishandled exceptional conditions). The common fixes: validate input, enforce access on the server, use parameterised queries, keep secrets and dependencies in order, and log what matters.

## Explained simply

### The problem, before any jargon

Most successful attacks on web applications are not clever. They use the same few mistakes that developers have made for twenty years: trusting what a user typed, forgetting to check who is allowed to see something, leaving a default password in place, using a library with a known hole.

The **OWASP Top 10** is a list, published by the Open Worldwide Application Security Project, of the ten most critical categories of these mistakes. It is built from real vulnerability data and community surveys. Think of it as a checklist of what to look for when writing or reviewing code. It is a floor, not a complete standard: for a full list of requirements use the ASVS (Application Security Verification Standard) from the same group.

A few terms first, in plain words:

- A **vulnerability** is a weakness in the app.
- A **threat** is someone who might exploit it.
- A **risk** is how likely that is times how bad it would be.
- An **exploit** is the actual technique used.

### The picture to keep in your head

Think of your application as a **building** with a front desk.

- **Broken access control**: the guard checks badges at the front door but not at the server room door.
- **Injection**: a form asks for your name, and the clerk reads whatever you wrote aloud as if it were an order. If you wrote "also unlock the vault", the clerk does it.
- **Cryptographic failures**: sending a postcard instead of a sealed letter.
- **Security misconfiguration**: the default key is still under the doormat.
- **Outdated components**: a lock with a known flaw that you never replaced.
- **Logging failures**: the security cameras are switched off, so you learn about the burglary a month later.

Where the picture breaks: a building has one front door. A web app has hundreds of endpoints, and each one needs its own check.

### Step by step: how injection works, by hand

Take a login lookup written the unsafe way (Python):

```python
def find_user(conn, email):
    q = f"SELECT id, name FROM users WHERE email = '{email}'"
    return conn.execute(q).fetchall()
```

1. A normal user types `ada@example.com`. The string becomes `SELECT id, name FROM users WHERE email = 'ada@example.com'`. It returns one row. Fine.
2. An attacker types `x' OR '1'='1`. The string becomes `SELECT id, name FROM users WHERE email = 'x' OR '1'='1'`.
3. The database reads this as two conditions: the email equals `x`, **or** `1` equals `1`. The second is always true, so **every row is returned**.
4. The root problem: the attacker's *data* was mixed into the *command* and changed its meaning.

The fix is a **parameterised query** (also called a prepared statement):

```python
def find_user_safe(conn, email):
    return conn.execute(
        "SELECT id, name FROM users WHERE email = %s", (email,)
    ).fetchall()
```

Now the database receives the command and the value separately. The value is only ever treated as a value, even if it contains quote marks. The same idea, "keep untrusted data out of the command channel", prevents command injection (use argument arrays, not shell strings) and XSS (encode output for the page it is placed in).

### The 10 categories, one sentence each (2021 labels)

1. **Broken Access Control**: users can do things they should not. The classic case is **IDOR** (insecure direct object reference): changing `/orders/123` to `/orders/124` shows someone else's order. Fix: check ownership on the server for every request (`WHERE id = ? AND owner_id = ?`), deny by default.
2. **Cryptographic Failures**: data not protected in transit or at rest (HTTP, weak hashes, hard-coded keys). Fix: TLS everywhere, vetted libraries, and hash passwords with a slow algorithm (Argon2id, scrypt or bcrypt), never a fast one like MD5.
3. **Injection**: the example above, plus **XSS (cross-site scripting)**, where an attacker's script runs in other users' browsers. Fix: parameterised queries, output encoding, avoid `innerHTML` with untrusted text.
4. **Insecure Design**: the plan itself is flawed, for example no limit on password-reset attempts. Fix: threat modelling and abuse-case tests.
5. **Security Misconfiguration**: default accounts, debug mode on, open storage buckets, verbose error pages.
6. **Vulnerable and Outdated Components**: libraries with known **CVEs** (publicly numbered vulnerabilities). Fix: scan dependencies, lock versions, update.
7. **Identification and Authentication Failures**: weak passwords allowed, no brute-force protection, no MFA.
8. **Software and Data Integrity Failures**: trusting code or data without checking it, such as deserialising untrusted objects or loading scripts with no integrity hash.
9. **Security Logging and Monitoring Failures**: attacks go unnoticed because nothing is logged or watched.
10. **Server-Side Request Forgery (SSRF)**: you let users supply a URL, and the server fetches it, including internal addresses like the cloud metadata service at `169.254.169.254`. Fix: allow-list destinations and block private addresses.

As of December 2026 the current edition is the 2025 revision. It keeps Broken Access Control first (and folds SSRF into it), moves Security Misconfiguration up, widens outdated components into software supply chain failures, and adds a category for mishandled exceptional conditions (for example a check that fails open when an exception occurs). Many tools and interviews still use the 2021 labels, so know both, and confirm exact positions on owasp.org.

### Habits that cover most of the list

- **Never trust input.** Validate on the server, prefer allow-lists, encode output for where it will appear.
- **Least privilege.** Give each database account and cloud role only what it needs.
- **Defence in depth.** Several layers, so one mistake is not fatal.
- **Fail closed.** If a check errors, deny.
- **Do not invent your own crypto or login system.**
- **Client-side checks are not security.** Hidden buttons and JavaScript validation are just user experience.

### How you will use this

- Code review: look for untrusted data reaching a **sink** (a SQL string, a shell call, HTML, a URL fetch, a deserialiser) with no validation, and for any object fetched by id with no ownership check.
- Interviews: you will be shown a snippet and asked to name the bug and the fix. Practise pattern spotting, not just memorising names.
- Day to day: turn on dependency scanning and secret scanning in CI, keep secrets in a secrets manager and never in the repo, return generic error messages and log the details privately.
- Related reading: [[backend/api-security]], [[backend/auth]], [[devops/secrets-management]].

## Core idea

### What the list is

OWASP (Open Worldwide Application Security Project) publishes the Top 10 from vulnerability data and community surveys, grouped by **CWE** (Common Weakness Enumeration) categories. It is an **awareness** document, not a complete standard; for requirements use the **ASVS** (Application Security Verification Standard). Key terms: a **vulnerability** is a weakness, a **threat** is someone who may exploit it, a **risk** is likelihood times impact, an **exploit** is the technique. **Threat modelling** asks "what can go wrong?" early (STRIDE: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege).

As of December 2026, the current edition is **OWASP Top 10:2025**, which followed 2021. Check owasp.org/Top10 for the final wording, since I describe the 2025 changes at a high level. Both lists are covered here because interviews and tools still use the 2021 labels widely.

| 2021 | Category |
| --- | --- |
| A01 | Broken Access Control |
| A02 | Cryptographic Failures |
| A03 | Injection |
| A04 | Insecure Design |
| A05 | Security Misconfiguration |
| A06 | Vulnerable and Outdated Components |
| A07 | Identification and Authentication Failures |
| A08 | Software and Data Integrity Failures |
| A09 | Security Logging and Monitoring Failures |
| A10 | Server-Side Request Forgery (SSRF) |

**What changed in 2025 (summary):** Broken Access Control stays at A01 and absorbs SSRF; Security Misconfiguration rises to A02; "Vulnerable and Outdated Components" widens into **Software Supply Chain Failures** (A03); Cryptographic Failures moves to A04; Injection to A05; Insecure Design to A06; Authentication Failures to A07; Software or Data Integrity Failures stays A08; Logging category becomes "Security Logging and Alerting Failures" (A09); and a new **A10: Mishandled Exceptional Conditions** appears. Treat exact positions as to be verified on the official page.

### The big picture

```mermaid
flowchart LR
  U["Untrusted input"] --> V["Validate and encode"]
  V --> A["Authenticate"]
  A --> Z["Authorise on the server"]
  Z --> L["Business logic"]
  L --> D[("Data, parameterised queries")]
  L --> O["Log security events"]
```

### A01 Broken Access Control

**Access control** decides what an authenticated user may do. Failures: **IDOR** (insecure direct object reference: changing `/orders/123` to `/orders/124` shows someone else's order), missing function-level checks (a normal user calls `/admin/delete`), privilege escalation, CORS misconfiguration, forced browsing, tampering with a JWT or hidden field. In 2025 includes **SSRF**.

- Vulnerable: `SELECT * FROM orders WHERE id = ?` using only the id from the URL.
- Fix: deny by default, check ownership on every request server-side (`WHERE id = ? AND user_id = ?`), centralise authorisation (policy layer), use unguessable ids as defence in depth, log denials. See [[backend/auth]].

### A02 Cryptographic Failures (2021) / A04 in 2025

Failing to protect data in transit or at rest: HTTP instead of HTTPS, weak or home-made crypto, MD5 or SHA-1 for passwords, hard-coded keys, missing salts, predictable randomness.

- Fix: TLS everywhere (HSTS), classify data, encrypt sensitive fields with vetted libraries (AES-GCM, libsodium), hash passwords with **Argon2id**, scrypt or bcrypt (never fast hashes), use a CSPRNG for tokens, store keys in a KMS or secrets manager, not in code ([[devops/secrets-management]], [[devops/ssh-and-tls]]).

### A03 Injection (2021) / A05 in 2025

Untrusted data is sent to an interpreter as part of a command: **SQL injection**, NoSQL injection, OS command injection, LDAP, template injection, and **XSS (cross-site scripting)**, which injects script into a page viewed by others (stored, reflected, DOM-based).

- Fix: **parameterised queries** (prepared statements), ORMs used safely, allow-list validation, avoid shell calls (use argument arrays), context-aware **output encoding**, a Content Security Policy ([[backend/web-security-cors-csp]]), and least-privilege DB accounts.

### A04 Insecure Design (2021) / A06 in 2025

Flaws in the design, not the code: no rate limit on password reset, business logic abuse (negative quantity refunds), missing separation of duties, trust in client-side checks.

- Fix: threat modelling, secure design patterns, abuse-case tests, rate limits ([[backend/rate-limiting]]), limit resource use per user, use reference architectures.

### A05 Security Misconfiguration (2021) / A02 in 2025

Default accounts, verbose error pages, open cloud storage buckets, unnecessary services, missing security headers, permissive CORS, debug mode in production, XXE (XML external entities) from unsafe XML parsers.

- Fix: hardened repeatable builds ([[devops/infrastructure-as-code]]), minimal images, disable defaults, security headers, different credentials per environment, automated config scanning.

### A06 Vulnerable and Outdated Components (2021) / Software Supply Chain Failures (2025)

Using libraries, frameworks or base images with known **CVEs** (published vulnerabilities), or compromised packages (typosquatting, dependency confusion, malicious maintainers, tampered build pipelines).

- Fix: inventory dependencies (SBOM), scan continuously (Dependabot, Renovate, `npm audit`, `pip-audit`, Trivy), pin and lock versions, verify signatures and provenance (Sigstore, SLSA), restrict who can publish, review new dependencies, remove unused ones ([[devops/security-devsecops]]).

### A07 Identification and Authentication Failures (Authentication Failures in 2025)

Weak passwords allowed, no brute-force protection, credential stuffing, session ids in URLs, no session rotation after login, missing MFA, insecure password recovery.

- Fix: MFA or passkeys (WebAuthn), password policy per NIST 800-63B (length, breached-password checks, not forced rotation), rate limiting and lockouts, secure cookies (`HttpOnly`, `Secure`, `SameSite`), regenerate session id on login, invalidate on logout, use proven identity providers ([[backend/oauth-oidc]]).

### A08 Software and Data Integrity Failures

Trusting code or data without verifying integrity: insecure **deserialisation** (Java, PHP, Python pickle executing attacker objects), auto-updating from unsigned sources, CI/CD pipelines without protection, loading scripts from CDNs without **Subresource Integrity**.

- Fix: never deserialise untrusted data with native serialisers (use JSON with schema validation), sign and verify artefacts, SRI hashes, protect pipelines and branch rules ([[devops/ci-cd-pipelines]]).

### A09 Security Logging and Monitoring Failures (Logging and Alerting in 2025)

Breaches go undetected because logins, failures and access-control denials are not logged, logs are not monitored, or logs contain secrets and can be injected into.

- Fix: log authentication events, high-value transactions and denials with context (who, what, when, from where), never log passwords or tokens, send to central storage, alert on anomalies, test incident response ([[backend/observability]], [[devops/monitoring-alerting]]).

### A10 Server-Side Request Forgery (2021 only; merged into A01 in 2025)

The server fetches a URL supplied by the user, so attackers make it call internal services, such as cloud metadata at `169.254.169.254`.

- Fix: allow-list destinations, resolve and validate IPs after DNS (block private, loopback, link-local), disable redirects, use IMDSv2 on AWS, network segmentation, do not return raw responses.

### Mishandled Exceptional Conditions (new in 2025)

Poor error handling: fail-open logic (an exception in an auth check grants access), leaking stack traces, unchecked return values, resource exhaustion on errors, inconsistent state after partial failure.

- Fix: fail closed, central error handling, generic user messages with detailed server logs, validate error paths in tests, use transactions to avoid half-done changes ([[backend/resilience-patterns]]).

### Other widely tested vulnerabilities

- **CSRF** (cross-site request forgery): a malicious page makes the browser send an authenticated request. Fix: `SameSite` cookies, CSRF tokens.
- **Clickjacking**: framing your page; fix with `frame-ancestors` or `X-Frame-Options`.
- **Path traversal**: `../../etc/passwd`; canonicalise and confine paths.
- **Mass assignment**: binding request bodies directly to models lets users set `isAdmin`; use allow-listed DTOs.
- **Open redirect**, **race conditions** ([[concurrency-concepts]]), **ReDoS**, **unrestricted file upload**.
- For APIs see the separate OWASP API Security Top 10 and [[backend/api-security]]; for LLM apps, the OWASP Top 10 for LLM Applications and [[ai-engineering/llm-security]].

### Secure coding principles

- **Never trust input**: validate on the server, prefer allow-lists, encode output for its context.
- **Least privilege**: minimal DB, cloud and OS permissions.
- **Defence in depth**: layers, so one failure is not fatal.
- **Fail securely**, **secure by default**, **keep it simple**.
- **Do not roll your own crypto or auth.**
- **Shift left**: SAST, dependency scanning, secret scanning in CI; DAST and pen tests before release.

## Example

### Example 1: SQL injection and the fix (Python, psycopg)

```python
# VULNERABLE: user input is concatenated into SQL
def find_user(conn, email):
    q = f"SELECT id, name FROM users WHERE email = '{email}'"
    return conn.execute(q).fetchall()

# find_user(conn, "x' OR '1'='1")  -> returns every user

# FIXED: parameterised query, data can never become SQL
def find_user_safe(conn, email):
    return conn.execute(
        "SELECT id, name FROM users WHERE email = %s", (email,)
    ).fetchall()
```

### Example 2: IDOR and XSS fixes (TypeScript, Express)

```ts
// VULNERABLE: any logged-in user can read any invoice
app.get("/invoices/:id", async (req, res) => {
  res.json(await db.invoice.findUnique({ where: { id: req.params.id } }));
});

// FIXED: authorise ownership on the server
app.get("/invoices/:id", requireAuth, async (req, res) => {
  const inv = await db.invoice.findFirst({
    where: { id: req.params.id, ownerId: req.user.id },
  });
  if (!inv) return res.sendStatus(404); // same response for missing and forbidden
  res.json(inv);
});

// XSS: never insert untrusted HTML; use text APIs or a sanitiser
el.textContent = userComment;      // safe
// el.innerHTML = userComment;     // dangerous with untrusted input
```

### Example 3: SSRF guard and password hashing

```python
import ipaddress, socket
from urllib.parse import urlparse

def is_safe_url(url: str) -> bool:
    u = urlparse(url)
    if u.scheme not in ("http", "https"):
        return False
    for info in socket.getaddrinfo(u.hostname, None):
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return False                      # blocks 169.254.169.254, 10.x, 127.x
    return True
# still disable redirects and re-check after resolution to resist DNS rebinding

from argon2 import PasswordHasher             # pip install argon2-cffi
ph = PasswordHasher()
digest = ph.hash(password)                    # store this, includes salt and parameters
ph.verify(digest, password)                   # raises on mismatch
```

## Pitfalls

- **Client-side checks only.** Hidden buttons and JavaScript validation are UX, not security. Enforce on the server.
- **Blacklist filtering.** Stripping `<` or `DROP` fails; use parameterisation and allow-lists.
- **Using fast hashes for passwords.** SHA-256 and MD5 are quick to brute-force; use Argon2id, scrypt or bcrypt.
- **Verbose errors.** Stack traces and SQL errors help attackers; return generic messages and log details.
- **Secrets in code or repos.** Rotate any leaked key, use a manager and secret scanning.
- **Trusting the JWT payload without verifying signature and algorithm.** Pin algorithms, check `exp`, `aud`, `iss`.
- **Ignoring transitive dependencies.** Most supply-chain risk is in packages you never chose directly.
- **Treating the Top 10 as complete.** It is a floor, not a ceiling. Use ASVS and threat modelling.

> **Note:** Do not memorise only names. Interviewers ask you to spot the bug in code and name the fix, so practise recognising the pattern: untrusted data reaching a sink (SQL, shell, HTML, URL fetch, deserialiser) without validation, or a resource accessed without a server-side ownership check.

## Revision questions

<details>
<summary>What is SQL injection and how do you prevent it?</summary>

Attacker-controlled input is concatenated into a SQL statement and altered its structure (for example `' OR '1'='1`). Prevent with parameterised queries or prepared statements so data is never parsed as SQL, use ORMs correctly (no raw string building), validate with allow-lists, and run with a least-privilege DB account. Escaping alone is fragile.

</details>

<details>
<summary>What is IDOR and why is it the top category?</summary>

Insecure direct object reference: the app uses a user-supplied identifier to fetch an object without checking the caller may access it, so changing an id reveals others' data. Broken access control is top because it is common, hard to find by tools, and must be implemented per endpoint. Fix with server-side ownership checks, deny by default, centralised policies.

</details>

<details>
<summary>Explain stored, reflected and DOM-based XSS and the defences.</summary>

Stored: payload saved on the server and served to others. Reflected: payload in a request echoed straight back. DOM-based: client-side JavaScript writes untrusted data into the DOM. Defences: contextual output encoding, avoid `innerHTML`, sanitise HTML with a trusted library, Content Security Policy, `HttpOnly` cookies to limit theft.

</details>

<details>
<summary>How would you store passwords?</summary>

Never plaintext or fast hashes. Use a slow, salted, memory-hard algorithm (Argon2id preferred, or scrypt or bcrypt) with tuned cost, store the encoded hash including parameters, consider a server-side pepper in a KMS, enforce breached-password checks and MFA, and rehash on login when parameters are upgraded.

</details>

<details>
<summary>What is SSRF and how do you defend against it?</summary>

The server is tricked into making requests to attacker-chosen destinations, often internal services or cloud metadata endpoints. Defend with allow-listed hosts, resolving and rejecting private, loopback and link-local IPs, disabling redirects, network egress controls, IMDSv2 and not returning raw responses. In the 2025 list SSRF is folded into Broken Access Control.

</details>

<details>
<summary>What changed between the 2021 and 2025 OWASP Top 10 lists?</summary>

Broken Access Control stays first and absorbs SSRF; Security Misconfiguration moves up to second; vulnerable components broadens to Software Supply Chain Failures; Logging and Monitoring becomes Logging and Alerting; and a new Mishandled Exceptional Conditions category covers poor error handling and fail-open behaviour. Verify exact ranks on owasp.org before quoting.

</details>

## Related

- [[backend/api-security]] for API-specific controls
- [[backend/auth]] and [[backend/oauth-oidc]] for authentication and authorisation design
- [[backend/web-security-cors-csp]] for CORS, CSP and browser protections
- [[devops/security-devsecops]] for scanning and supply-chain controls
- [[devops/secrets-management]] for keeping secrets out of code
- [[networking/network-security-attacks]] for network-level attacks
- [[ai-engineering/llm-security]] for the equivalent risks in LLM apps
- [[testing-strategy]] for security tests in the pyramid
