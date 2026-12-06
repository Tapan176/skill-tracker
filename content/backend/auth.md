---
title: "Authentication and authorization"
summary: "Proving who a user is and deciding what they may do: password hashing with Argon2id, sessions vs JWTs, OAuth 2.0 and OpenID Connect, MFA and passkeys, and role-based access control."
parent: null
order: 50
level: intermediate
tags: [security]
updated: 2026-12-06
sources:
  - https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
  - https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
  - https://datatracker.ietf.org/doc/html/rfc6749
  - https://datatracker.ietf.org/doc/html/rfc7519
  - https://datatracker.ietf.org/doc/html/rfc7636
  - https://datatracker.ietf.org/doc/html/rfc9700
  - https://openid.net/specs/openid-connect-core-1_0.html
  - https://pages.nist.gov/800-63-4/
---

## TL;DR

**Authentication** (authn) answers "who are you?"; **authorization** (authz) answers "what are you allowed to do?". Store passwords only as slow, salted hashes (Argon2id or bcrypt). After login, the server remembers the user either with a **session** (random id in a cookie, state on the server) or a **token** such as a JWT (signed, self-contained). For "Log in with Google" and for letting apps call APIs on a user's behalf, use **OAuth 2.0** with **OpenID Connect**, the authorization code flow and PKCE. Then check permissions on every request, typically with roles (RBAC).

## Core idea

### Authentication vs authorization

| | Authentication | Authorization |
| --- | --- | --- |
| Question | Who are you? | What may you do? |
| Happens | At login, then on each request via a session or token | On every request, for every resource |
| Failure HTTP status | `401 Unauthorized` (really means "unauthenticated") | `403 Forbidden` |
| Examples | Password, passkey, one-time code | "Admins can delete users", "users can edit only their own posts" |

A **credential** is something used to prove identity. Credentials are grouped into **factors**: something you know (password), something you have (phone, security key) and something you are (fingerprint). **Multi-factor authentication (MFA)** combines two or more factors.

### Storing passwords

Never store passwords in plain text or with reversible encryption. Store a **hash**: the output of a one-way function. But fast hashes like SHA-256 are wrong for passwords, because attackers with a GPU can try billions of guesses per second against a leaked database. Use a **password hashing function** that is deliberately slow and memory-hungry:

- **Argon2id**: first choice per OWASP. Their minimum recommended configuration is 19 MiB of memory, 2 iterations, 1 degree of parallelism.
- **scrypt**: acceptable alternative.
- **bcrypt**: fine for legacy systems; note it ignores input beyond 72 bytes.
- **PBKDF2**: when FIPS compliance requires it, with a high iteration count.

Each hash includes a random **salt** (unique per password) so that identical passwords produce different hashes and precomputed "rainbow tables" are useless. Modern libraries generate the salt and embed it, plus the parameters, in the output string, for example `$argon2id$v=19$m=19456,t=2,p=1$...`.

Current NIST guidance (SP 800-63B, revision 4) favours length over complexity rules: allow long passphrases, check new passwords against lists of breached passwords, and do not force periodic changes unless there is evidence of compromise.

### Sessions vs tokens

After a successful login the server must remember the user across requests, because HTTP is **stateless** (each request stands alone).

```mermaid
flowchart TB
  subgraph S["Stateful session"]
    S1["Login OK"] --> S2["Store session in Redis or DB"]
    S2 --> S3["Set-Cookie: sid=random"]
    S3 --> S4["Each request: look up sid"]
  end
  subgraph T["Stateless token (JWT)"]
    T1["Login OK"] --> T2["Sign JWT with user id and expiry"]
    T2 --> T3["Client sends Authorization: Bearer"]
    T3 --> T4["Each request: verify signature"]
  end
```

A **session** is server-side state keyed by a long random **session id**, sent to the browser in a cookie. A **JSON Web Token (JWT)** is a string of three Base64URL parts, `header.payload.signature`. The payload holds **claims** (statements) such as `sub` (subject, the user id), `exp` (expiry time) and `iat` (issued at). The signature lets anyone with the key verify the token was not changed. The payload is only encoded, **not encrypted**: anyone can read it.

| | Server sessions | JWT access tokens |
| --- | --- | --- |
| Where state lives | Server (Redis, DB) | Inside the token |
| Revoke immediately | Easy: delete the session | Hard: valid until `exp` unless you keep a denylist |
| Scaling across servers | Needs a shared store | Any server with the key can verify |
| Size | Small cookie | Larger, sent on every request |
| Best for | Classic web apps with one backend | APIs, microservices, third-party clients |

A common hybrid: short-lived JWT **access tokens** (5 to 15 minutes) plus a long-lived, revocable **refresh token** stored server-side and rotated on each use.

For browsers, keep session ids and tokens in cookies with these attributes: `HttpOnly` (JavaScript cannot read it, limiting theft through XSS), `Secure` (HTTPS only), `SameSite=Lax` or `Strict` (limits cross-site sending, helping against CSRF) and a sensible `Max-Age`. Avoid putting tokens in `localStorage`, where any injected script can read them.

### OAuth 2.0 and OpenID Connect

**OAuth 2.0** (RFC 6749) is a framework for **delegated authorization**: a user lets an application access their data on another service without giving it their password. Roles:

- **Resource owner**: the user.
- **Client**: the app that wants access.
- **Authorization server**: issues tokens (Google, Auth0, Keycloak, Okta, Microsoft Entra ID).
- **Resource server**: the API that accepts the tokens.

**Scopes** describe what the client may do (`calendar.read`). OAuth by itself does not tell the client who the user is. **OpenID Connect (OIDC)** is a layer on top that adds authentication: it returns an **ID token** (a JWT about the user) alongside the access token and defines a standard `userinfo` endpoint. "Sign in with Google" is OIDC.

The recommended flow for nearly every client (web apps, single-page apps, mobile) is the **authorization code flow with PKCE** (Proof Key for Code Exchange, RFC 7636). The OAuth 2.0 Security Best Current Practice (RFC 9700, January 2025) says the old **implicit flow** and the **resource owner password** flow should not be used. OAuth 2.1, still an IETF draft in 2026, consolidates these rules.

```mermaid
sequenceDiagram
  participant U as User browser
  participant C as Client app
  participant AS as Auth server
  participant API as Resource server
  C->>C: make code_verifier and code_challenge
  C->>U: redirect to AS with code_challenge
  U->>AS: log in and consent
  AS->>U: redirect back with code
  U->>C: code
  C->>AS: exchange code and code_verifier
  AS-->>C: access token, ID token, refresh token
  C->>API: "Authorization: Bearer token"
  API-->>C: data
```

PKCE works like this: the client invents a random secret (`code_verifier`), sends only its SHA-256 hash (`code_challenge`) at the start, then proves it knows the original when exchanging the code. An attacker who steals the code cannot use it without the verifier. The `state` parameter (a random value checked on return) protects the redirect against CSRF.

### MFA and passkeys

**TOTP** (time-based one-time passwords, the six-digit codes in authenticator apps) is a common second factor. SMS codes are weaker because of SIM-swap attacks. **Passkeys**, built on the **WebAuthn** standard, replace passwords with a key pair: the private key never leaves the user's device, and the browser binds each credential to the site's domain, which makes passkeys resistant to phishing.

### Authorization models

- **RBAC (role-based access control)**: users get roles (`admin`, `editor`, `viewer`); roles have permissions (`post:delete`). Simple and the most common.
- **ABAC (attribute-based)**: rules over attributes of user, resource and context ("managers may approve expenses under 5,000 in their own department").
- **ReBAC (relationship-based)**: permissions follow relationships in a graph ("can view if member of a team that owns the folder"), as in Google's Zanzibar paper and tools like OpenFGA and SpiceDB.

Whatever the model, enforce it on the server for every request, including checks that the specific object belongs to the user. Skipping that ownership check is the most common API vulnerability (see [[api-security]]).

## Explained simply

Think of a hotel. At check-in, the receptionist checks your passport: that is **authentication**. You get a key card: that is your **session** or **token**. The key card opens your room and the gym but not other guests' rooms or the staff office: that is **authorization**.

A session is like a key card whose number the front desk looks up in its system every time; they can cancel it instantly. A JWT is like a wristband with your room number printed on it and a tamper-proof seal: any door can check the seal without calling the front desk, but if you check out early, the wristband still works until its printed expiry time.

OAuth is like giving a valet a special valet key: it can start the car and drive a short distance but cannot open the trunk. You never handed over your full key (your password), and you can take the valet key back.

## Example

Python 3.12+. Install with `pip install argon2-cffi "pyjwt>=2.8"`.

### 1. Hashing and verifying passwords with Argon2id

```python
# passwords.py
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

ph = PasswordHasher(memory_cost=19456, time_cost=2, parallelism=1)  # OWASP minimum (19 MiB)

stored = ph.hash("correct horse battery staple")  # salt is random and embedded in the string
print(stored[:30] + "...")

def login(password: str) -> bool:
    try:
        ph.verify(stored, password)        # recomputes the hash with the embedded salt and params
        return True
    except VerifyMismatchError:
        return False

print(login("correct horse battery staple"))
print(login("Tr0ub4dor&3"))
print("same input, different hash:", ph.hash("x") != ph.hash("x"))
print("rehash needed:", ph.check_needs_rehash(stored))  # True after you raise the parameters
```

```text
$argon2id$v=19$m=19456,t=2,p=1...
True
False
same input, different hash: True
rehash needed: False
```

`check_needs_rehash` lets you upgrade parameters later: after a successful login, if it returns `True`, hash the password again and save the new string.

### 2. Issuing and verifying a JWT access token

```python
# tokens.py
import datetime as dt
import jwt  # PyJWT

SECRET = "change-me-use-32+-random-bytes-from-a-secret-store"
ALGO = "HS256"   # HMAC with SHA-256: one shared secret signs and verifies

def issue(user_id: int, role: str, minutes: int = 15) -> str:
    now = dt.datetime.now(dt.timezone.utc)
    claims = {"sub": str(user_id), "role": role, "iat": now, "exp": now + dt.timedelta(minutes=minutes)}
    return jwt.encode(claims, SECRET, algorithm=ALGO)

def verify(token: str) -> dict:
    # algorithms= is required: never let the token header choose the algorithm
    return jwt.decode(token, SECRET, algorithms=[ALGO])

token = issue(7, "editor")
print(token.count("."), "dots ->", "header.payload.signature")
print(verify(token)["sub"], verify(token)["role"])

tampered = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")
try:
    verify(tampered)
except jwt.InvalidSignatureError:
    print("tampered token rejected")

expired = issue(7, "editor", minutes=-1)
try:
    verify(expired)
except jwt.ExpiredSignatureError:
    print("expired token rejected")
```

```text
2 dots -> header.payload.signature
7 editor
tampered token rejected
expired token rejected
```

With several services, prefer an asymmetric algorithm such as `RS256` or `EdDSA`: the auth service signs with a private key and other services verify with the public key, usually fetched from the issuer's JWKS (JSON Web Key Set) URL.

### 3. RBAC plus an ownership check in a request handler

```python
# rbac.py
from tokens import issue, verify

ROLE_PERMISSIONS = {
    "viewer": {"post:read"},
    "editor": {"post:read", "post:update"},
    "admin":  {"post:read", "post:update", "post:delete"},
}
POSTS = {1: {"id": 1, "author_id": 7, "title": "Hello"}, 2: {"id": 2, "author_id": 9, "title": "Other"}}

class HTTPError(Exception):
    def __init__(self, status, msg): super().__init__(f"{status} {msg}")

def authorize(auth_header: str | None, permission: str) -> dict:
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPError(401, "missing token")              # authentication failed
    claims = verify(auth_header.removeprefix("Bearer "))
    if permission not in ROLE_PERMISSIONS.get(claims["role"], set()):
        raise HTTPError(403, "forbidden")                  # authenticated but not allowed
    return claims

def update_post(auth_header, post_id: int, title: str):
    claims = authorize(auth_header, "post:update")
    post = POSTS[post_id]
    # Role check alone is not enough: an editor may edit only their OWN posts
    if claims["role"] != "admin" and post["author_id"] != int(claims["sub"]):
        raise HTTPError(403, "not your post")
    post["title"] = title
    return post

editor7 = "Bearer " + issue(7, "editor")
viewer7 = "Bearer " + issue(7, "viewer")
for header, pid in [(editor7, 1), (editor7, 2), (viewer7, 1), (None, 1)]:
    try:
        print("OK ", update_post(header, pid, "New title"))
    except Exception as e:
        print("ERR", e)
```

```text
OK  {'id': 1, 'author_id': 7, 'title': 'New title'}
ERR 403 not your post
ERR 403 forbidden
ERR 401 missing token
```

In a real framework, `authorize` becomes middleware or a dependency (FastAPI `Depends`, Express middleware, Go handler wrapper), and the ownership check usually lives in the query itself: `WHERE id = $1 AND author_id = $2`.

## Pitfalls

- **Using a fast hash (MD5, SHA-1, SHA-256) for passwords.** Leaked hashes get cracked quickly. Use Argon2id, scrypt or bcrypt through a maintained library.
- **Thinking JWT payloads are secret.** They are only Base64URL-encoded. Never put passwords, personal data or secrets in claims.
- **Not pinning the JWT algorithm.** Historic attacks used `alg: none` or tricked servers into verifying an RS256 token as HS256 with the public key as secret. Always pass an explicit `algorithms=[...]` list and validate `exp`, `iss` (issuer) and `aud` (audience).
- **Long-lived, unrevocable access tokens.** A stolen 30-day JWT is a 30-day breach. Keep access tokens short, use rotating refresh tokens, and keep a way to revoke sessions.
- **Storing tokens in `localStorage`.** Any XSS bug can read them. Prefer `HttpOnly`, `Secure`, `SameSite` cookies for browser apps.
- **Checking roles but not ownership.** "Is an editor" does not mean "may edit post 2". Check that the object belongs to the caller on every request.
- **Leaking which accounts exist.** "No such user" vs "wrong password" helps attackers enumerate accounts. Return the same generic message and rate-limit login attempts.
- **Rolling your own OAuth or crypto.** Use a certified OIDC library or identity provider; implement the authorization code flow with PKCE, validate `state`, and register exact redirect URIs.

> **Note:** Authentication happens once per login, but authorization must happen on every request, for every object. Most real breaches come from a missing authorization check, not a broken login.

## Revision questions

<details>
<summary>What is the difference between a 401 and a 403 response?</summary>

`401 Unauthorized` means the request is not authenticated: no credentials or invalid ones, so log in and retry. `403 Forbidden` means the server knows who you are but you are not allowed to do this; logging in again will not help.

</details>

<details>
<summary>Why use Argon2id or bcrypt instead of SHA-256 for passwords, and what does the salt do?</summary>

SHA-256 is designed to be fast, so attackers can test billions of guesses per second. Argon2id and bcrypt are deliberately slow (and Argon2id memory-hard), making each guess expensive. The per-password random salt ensures identical passwords hash differently and defeats precomputed tables.

</details>

<details>
<summary>Compare server sessions and JWTs on revocation and scaling.</summary>

Sessions are easy to revoke (delete the record) but every server needs access to a shared session store. JWTs can be verified by any server holding the key without a lookup, which scales well, but cannot be revoked before `exp` without extra state such as a denylist, so they should be short-lived.

</details>

<details>
<summary>What is the difference between OAuth 2.0 and OpenID Connect?</summary>

OAuth 2.0 is for delegated authorization: it gives a client an access token to call an API on the user's behalf. OpenID Connect builds on it to provide authentication, adding an ID token that tells the client who the user is, plus standard claims and a userinfo endpoint.

</details>

<details>
<summary>What would happen if an attacker intercepted the authorization code in a flow without PKCE, and how does PKCE stop it?</summary>

Without PKCE, an attacker (for example a malicious app registered for the same redirect scheme on mobile) could exchange the stolen code for tokens. With PKCE, the token exchange requires the original `code_verifier`, which only the legitimate client knows; the authorization server compares its hash with the `code_challenge` sent at the start.

</details>

<details>
<summary>Practical task: list the cookie attributes you would set on a session cookie and why.</summary>

`HttpOnly` so JavaScript cannot read it; `Secure` so it only travels over HTTPS; `SameSite=Lax` (or `Strict`) so browsers do not send it on most cross-site requests, reducing CSRF; `Path=/` and a sensible `Max-Age` so it expires. Example: `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`.

</details>

## Related

- [[api-security]]
- [[http-fundamentals]]
- [[rest-api-design]]
- [[caching]]
- [[nodejs/security-node]]
- [[devops/security-devsecops]]
