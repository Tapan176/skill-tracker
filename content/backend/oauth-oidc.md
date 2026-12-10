---
title: "OAuth 2.0 and OpenID Connect in depth"
summary: "How apps get delegated access without sharing passwords: OAuth 2.0 roles, authorization code with PKCE, client credentials, device flow, OpenID Connect ID tokens, scopes, refresh tokens, SAML and the OAuth 2.1 status."
parent: auth
order: 10
level: intermediate
tags: [backend, security, oauth, oidc]
updated: 2026-12-09
sources:
  - https://datatracker.ietf.org/doc/html/rfc6749
  - https://datatracker.ietf.org/doc/html/rfc7636
  - https://datatracker.ietf.org/doc/html/rfc8628
  - https://datatracker.ietf.org/doc/html/rfc9700
  - https://openid.net/specs/openid-connect-core-1_0.html
  - https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/
---

## TL;DR

**OAuth 2.0** lets an application act on a user's behalf at another service using a short-lived **access token**, without ever seeing the user's password. **OpenID Connect (OIDC)** is a thin layer on top that adds an **ID token** so the app also learns *who* signed in. For browser and mobile apps use the **authorization code flow with PKCE**; for server-to-server use **client credentials**; for TVs and CLIs use the **device flow**.

## Explained simply

### The problem, before any jargon

A photo-printing website wants to read your pictures from your cloud storage account. The naive way is to type your storage password into the printing site. That is a bad deal for you:

1. The printing site now holds your full password and can do anything you can do, including deleting everything.
2. You cannot limit it to "read photos only".
3. The only way to cut it off is to change your password, which also breaks every other app you use.

What you actually want is to tell the storage service, in person, "let this one site read my photos for a while", and have the site receive a limited pass that you can cancel on its own. That idea is called **delegated authorization**, and **OAuth 2.0** is the standard way to do it. OAuth does not answer "who just signed in?"; **OpenID Connect (OIDC)**, a thin layer on top, does.

### The picture to keep in your head

Think of a hotel.

- You are the guest who owns the room. In OAuth you are the **resource owner**: the user who owns the data.
- The front desk checks your passport and decides what to hand out. That is the **authorization server (AS)**: it logs you in, asks for your consent and issues passes.
- A cleaning company wants to enter your room. That is the **client**: the app that wants access (the printing site).
- The room's door lock only checks cards; it never sees passports. That is the **resource server (RS)**: the API that holds the data and accepts passes.
- The key card is the **access token**: a short-lived credential, usually lasting minutes, that the client shows to the API in an `Authorization: Bearer <token>` header.
- The card only opens your room and the gym, not the safe. Those limits are **scopes**, a list of permissions such as `photos:read` that you agree to.
- A separate voucher lets the cleaning company get a fresh card from the desk tomorrow without waking you. That is the **refresh token**: longer lived, shown only to the AS, never to the API.

OIDC adds one more item: a name badge, the **ID token**, addressed to the cleaning company, saying "this guest is Ada, checked in at 9:00". It is proof of who signed in, meant for the client only. Where the analogy breaks: access tokens deliberately expire within minutes, so a stolen one is soon useless.

Clients come in two kinds. A **confidential client** runs on a server and can keep a secret password of its own. A **public client** (a single-page web app or a mobile app) ships its code to the user's device, so any "secret" inside it is readable by anyone. That difference decides which flow you use.

### Step by step: signing in with authorization code and PKCE

The standard flow for any app with a user is the **authorization code flow with PKCE** (Proof Key for Code Exchange, pronounced "pixy"). The trick: the browser only ever carries a one-time **authorization code**, not tokens, and PKCE makes that code useless to anyone who steals it.

1. **The client invents a secret.** It generates a random **code verifier** of 43 to 128 characters, for example the published test value `dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`.
2. **It hashes the secret.** SHA-256 of that string, in URL-safe base64, is the **code challenge**: `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`. A hash cannot be reversed.
3. **It also invents a `state` value**, a random string such as `af0ifjsldkj`, and remembers it.
4. **It sends the browser to the AS** with `client_id=my-spa`, `scope=openid profile photos:read`, the `redirect_uri` (where to come back to, registered in advance), the `state` and the code challenge.
5. **You log in at the AS and approve** "my-spa wants to read your photos and know your name".
6. **The AS redirects back** to `https://app.example.com/cb?code=XYZ&state=af0ifjsldkj`. The client checks that `state` matches what it stored. If it does not, someone forged the callback (a **CSRF** attack), so it stops.
7. **The client exchanges the code** with a direct HTTPS call to the AS's **token endpoint**, sending `code=XYZ` and the original verifier.
8. **The AS checks the proof.** It hashes the verifier, gets `E9Melhoa...-cM`, sees it matches the challenge from step 4, and returns an access token (for example `expires_in: 300`, five minutes), a refresh token and, because `openid` was in the scope, an ID token.
9. **The client calls the API** with `Authorization: Bearer <access token>` and gets the photos.

| Step | Travels through the browser? | What an attacker could grab |
| --- | --- | --- |
| 4 | Yes | Only the challenge (a hash) |
| 6 | Yes | The code, but not the verifier |
| 7 to 8 | No, direct server call | Nothing visible |

That table is the whole point: the browser address bar (the **front channel**) never carries anything that is useful on its own, and tokens move only over the direct **back channel**.

### The other flows, one sentence each

- **Client credentials**: no user at all; a backend service proves its own identity to the AS and gets a token for itself. Use it for cron jobs and service-to-service calls.
- **Device flow**: a smart TV or CLI shows "go to example.com/device and enter WDJB-MJHT", you approve on your phone, and the device keeps asking the AS until tokens arrive.
- **Implicit flow and password flow**: old flows that put tokens in the URL or hand your password to the app. Do not use them; the draft OAuth 2.1 removes both, and as of December 2026 OAuth 2.1 is still a draft, so the published RFC 9700 security guidance is what you follow.

### Why the ID token is separate from the access token

They answer different questions for different readers. The access token says "the holder may read photos" and is checked by the API. The ID token says "this is user `248289761001`, Ada" and is checked once by the client. Before trusting it, the client verifies its signature using the AS's published public keys, and checks the issuer (`iss`), that it was made for this client (`aud`), that it has not expired (`exp`), and that its `nonce` matches a random value the client sent at login (which stops an old token being replayed). Sending an ID token to an API, or treating "I have an access token" as proof of login, are the two classic mistakes.

### How tokens stay fresh

When the access token expires, the client posts the refresh token to the token endpoint and gets a new pair. With **refresh token rotation**, each refresh token works once; if an old one is ever presented again, the AS concludes it was copied and cancels the whole chain.

### When you will meet this

- A "Sign in with Google" button: authorization code with PKCE plus OIDC.
- A `401 Unauthorized` from an API: missing or invalid token. A `403 Forbidden`: valid token, wrong scope.
- An enterprise customer asking for SSO: OIDC, or the older XML-based **SAML** standard.
- A CLI that prints a short code and a URL: the device flow.

## Core idea

### The problem

Imagine a photo-printing website that wants to read your photos from a cloud storage service. The old way: you type your storage password into the printing site. That is terrible: the site now holds your full credentials, can do anything, and you can only revoke access by changing your password.

OAuth solves this with **delegated authorization**: you log in at the storage service itself, approve a limited request, and the printing site receives a token that only allows what you approved and can be revoked alone.

> **Note:** OAuth 2.0 is about **authorization** (what an app may do), not **authentication** (who the user is). Using a bare access token as proof of login is a classic mistake. OIDC exists to fix that.

### The four roles

| Role | Meaning | Example |
| --- | --- | --- |
| **Resource owner** | The user who owns the data | You |
| **Client** | The app that wants access | The photo-printing site |
| **Authorization server (AS)** | Authenticates the user, asks for consent, issues tokens | Google, Okta, Keycloak, Auth0 |
| **Resource server (RS)** | The API holding the data; accepts access tokens | The storage API |

Clients come in two kinds. A **confidential client** can keep a secret (a server-side app). A **public client** cannot (a single-page app or mobile app, whose code is visible to the user). Public clients must not rely on a client secret.

### Tokens and scopes

- **Access token**: a credential the client presents to the RS, usually in `Authorization: Bearer <token>`. Short-lived (minutes). It may be an opaque random string or a **JWT** (see [[auth]]).
- **Refresh token**: a longer-lived credential used only at the AS to get new access tokens without bothering the user again.
- **Scope**: a space-separated list of permissions the client asks for, like `photos:read`. The user consents to scopes, and the token is limited to them. Scopes are coarse "what kind of access"; the RS still decides per object whether the user may touch it.
- **Redirect URI**: the URL on the client where the AS sends the user back. It must be registered in advance and matched exactly, otherwise attackers could steal codes.

### Endpoints

The AS exposes an **authorization endpoint** (browser-facing: login and consent) and a **token endpoint** (back-channel: the client exchanges codes for tokens). Keeping tokens off the browser URL (the "front channel") and only on the direct HTTPS "back channel" is a central design idea.

### Authorization code flow with PKCE

This is the standard flow for almost every user-facing app. **PKCE** (Proof Key for Code Exchange, "pixy", RFC 7636) protects the **authorization code** from being stolen and replayed.

How PKCE works: before redirecting, the client invents a random **code verifier**, hashes it (SHA-256) into a **code challenge**, and sends only the challenge. When it later exchanges the code, it sends the original verifier. The AS hashes the verifier and compares. An attacker who intercepts the code does not have the verifier, so the code is useless.

```mermaid
sequenceDiagram
  participant U as User browser
  participant C as Client app
  participant A as Authorization server
  participant R as Resource server
  C->>U: Redirect with client_id, scope, state, code_challenge
  U->>A: GET /authorize
  A->>U: Login and consent screen
  U->>A: User approves
  A->>U: Redirect to redirect_uri with code and state
  U->>C: Deliver code
  C->>A: POST /token with code and code_verifier
  A->>C: access_token, refresh_token, id_token
  C->>R: GET /photos with Bearer access_token
  R->>C: 200 data
```

The **state** parameter is a random value the client sends and checks on return; it prevents **CSRF** against the callback (see [[web-security-cors-csp]]).

### Client credentials flow

No user is involved. A backend service authenticates to the AS with its own `client_id` and secret (or a signed JWT, or mutual TLS) and receives an access token for itself. Use it for service-to-service calls, cron jobs and machine APIs.

### Device authorization flow

For devices that have no browser or awkward input (smart TV, CLI tools, IoT; RFC 8628). The device asks the AS for a **device code** and a short **user code**, shows "go to example.com/device and enter WDJB-MJHT", and polls the token endpoint. The user completes login on their phone or laptop. Once approved, the next poll returns tokens.

### Flows you should not use

- **Implicit flow**: returned tokens in the URL fragment. Removed from OAuth 2.1 and discouraged by the Security BCP (RFC 9700, January 2025) because tokens leak through history, referrers and scripts.
- **Resource owner password credentials (ROPC)**: the client collects the username and password itself. Defeats the purpose of OAuth; removed in OAuth 2.1.

### OAuth 2.1 status

**OAuth 2.1** is an effort to merge OAuth 2.0 plus its security best practices into one document: PKCE required for the code flow, exact redirect URI matching, no implicit or password flows, no tokens in query strings, refresh tokens for public clients must be sender-constrained or rotated. As of December 2026 it is still an **Internet-Draft** (draft-ietf-oauth-v2-1, revision 17 on 31 October 2026), not an RFC. In practice you follow it by following RFC 9700, which is a published Best Current Practice.

### OpenID Connect

OIDC adds authentication. Its key additions:

- The **openid scope**: include it and the AS also returns an **ID token**.
- The **ID token**: a JWT *for the client* that says who logged in and how. Important claims: `iss` (issuer), `sub` (stable user id), `aud` (the client_id it was made for), `exp`, `iat`, `nonce` (ties it to the login request), and optionally `email`, `name`.
- The **UserInfo endpoint**: an API returning profile claims when called with the access token.
- **Discovery**: the AS publishes metadata at `/.well-known/openid-configuration` (endpoints, supported scopes, and the **JWKS** URI with public signing keys).
- Standard scopes: `openid`, `profile`, `email`, `address`, `phone`, `offline_access` (asks for a refresh token).

The client must **validate** the ID token: verify the signature against the JWKS, check `iss`, check `aud` equals your client_id, check `exp`, and check `nonce`. Never send the ID token to an API as an access token; ID tokens are for the client, access tokens are for the RS.

| | Access token | ID token |
| --- | --- | --- |
| Audience | Resource server | The client app |
| Purpose | Call APIs | Prove who logged in |
| Format | Opaque or JWT | Always JWT |
| Used by | RS validates it | Client validates it once |

### Refresh tokens

Because access tokens are short, the client keeps a refresh token and posts it to the token endpoint (`grant_type=refresh_token`) to get a new access token. Best practices: store refresh tokens securely (server side or OS keychain), use **refresh token rotation** (each use returns a new refresh token and invalidates the old one; reuse of an old one signals theft and revokes the whole chain), and let the user revoke them.

```mermaid
flowchart TD
  S["Need to call an API"] --> Q{"Access token valid?"}
  Q -->|yes| CALL["Call API"]
  Q -->|no| RF{"Refresh token?"}
  RF -->|yes| TOK["POST /token grant refresh_token"]
  TOK --> CALL
  RF -->|no| LOGIN["Redirect to authorize"]
  LOGIN --> CALL
```

### Validating tokens at the resource server

Two approaches: for JWT access tokens, verify the signature locally using the AS's JWKS and check `iss`, `aud`, `exp` and scopes; for opaque tokens, call the AS **introspection endpoint** (RFC 7662). Local validation is fast but cannot see revocation until expiry, which is another reason to keep lifetimes short.

### SAML, briefly

**SAML 2.0** (Security Assertion Markup Language) is an older XML-based standard for single sign-on, still common in enterprises. The user is redirected to an **identity provider (IdP)**, which returns a signed XML **assertion** to the **service provider (SP)**. It does the same job as OIDC for login, but it is heavier, built for browsers only, and not suited to mobile apps or APIs. New projects choose OIDC; you meet SAML when a corporate customer says "we need SSO with our IdP".

## Example

### Example 1: Authorization code with PKCE by hand

Generate the verifier and challenge, then build the authorize URL. This works against any compliant AS (replace the host and client).

```bash
# 1. Random code_verifier (43-128 chars, URL-safe)
VERIFIER=$(openssl rand -base64 48 | tr -d '=+/' | cut -c1-64)

# 2. code_challenge = BASE64URL(SHA256(verifier)), no padding
CHALLENGE=$(printf '%s' "$VERIFIER" | openssl dgst -sha256 -binary \
  | openssl base64 | tr '+/' '-_' | tr -d '=')

STATE=$(openssl rand -hex 16)   # CSRF protection for the callback

echo "verifier:  $VERIFIER"
echo "challenge: $CHALLENGE"

# 3. Open this URL in a browser
echo "https://auth.example.com/authorize?response_type=code&client_id=my-spa\
&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcb&scope=openid%20profile%20photos%3Aread\
&state=$STATE&code_challenge=$CHALLENGE&code_challenge_method=S256"

# 4. After approval you land on /cb?code=XYZ&state=... (check state!). Exchange:
curl -s https://auth.example.com/token \
  -d grant_type=authorization_code \
  -d code=XYZ \
  -d client_id=my-spa \
  -d redirect_uri=https://app.example.com/cb \
  -d code_verifier="$VERIFIER"
```

Expected output (values vary):

```text
verifier:  q7Gv0n...Zk2   (64 random characters)
challenge: E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM   (43 characters)
{"access_token":"eyJhbGciOi...","token_type":"Bearer","expires_in":300,
 "refresh_token":"8xLOxBtZp8","id_token":"eyJhbGciOi...","scope":"openid profile photos:read"}
```

### Example 2: Client credentials, then call an API

```bash
# Service authenticates with its own credentials (HTTP Basic client auth)
TOKEN=$(curl -s -u "$CLIENT_ID:$CLIENT_SECRET" https://auth.example.com/token \
  -d grant_type=client_credentials \
  -d scope=invoices:write | jq -r .access_token)

# Present it as a Bearer token to the resource server
curl -s -H "Authorization: Bearer $TOKEN" https://api.example.com/invoices
```

Expected output:

```text
[{"id":1,"total":4200},{"id":2,"total":980}]
```

Without a valid token the API should answer `401 Unauthorized` with `WWW-Authenticate: Bearer error="invalid_token"`. With a valid token missing the scope it should answer `403 Forbidden`.

### Example 3: Validate an ID token in Python

Uses PyJWT with the `cryptography` extra (`pip install "pyjwt[crypto]"`, PyJWT 2.x). It fetches the AS public keys and checks signature, issuer, audience, expiry and nonce.

```python
import jwt                      # PyJWT
from jwt import PyJWKClient

ISSUER = "https://auth.example.com"
CLIENT_ID = "my-spa"

def validate_id_token(id_token: str, expected_nonce: str) -> dict:
    # JWKS URI comes from /.well-known/openid-configuration
    jwks = PyJWKClient(f"{ISSUER}/.well-known/jwks.json")
    key = jwks.get_signing_key_from_jwt(id_token).key   # picks key by 'kid' header
    claims = jwt.decode(
        id_token,
        key,
        algorithms=["RS256"],     # pin the algorithm; never trust the token header
        audience=CLIENT_ID,       # checks 'aud'
        issuer=ISSUER,            # checks 'iss'
        options={"require": ["exp", "iat", "sub"]},
    )
    if claims.get("nonce") != expected_nonce:
        raise ValueError("nonce mismatch: possible replay")
    return claims

# claims = validate_id_token(token, nonce_from_session)
# print(claims["sub"], claims.get("email"))
```

Expected output for a valid token:

```text
248289761001 ada@example.com
```

An expired or wrong-audience token raises `jwt.ExpiredSignatureError` or `jwt.InvalidAudienceError`.

## Pitfalls

- **Treating OAuth as login.** An access token does not say who the user is. Use OIDC and validate the ID token.
- **Loose redirect URI matching** (wildcards, prefixes) lets attackers steal codes. Register exact URIs and require exact matching.
- **Skipping `state` and `nonce`.** Without `state` the callback is open to CSRF; without `nonce` ID tokens can be replayed. Generate random values per request and verify them.
- **Using the implicit or password flow.** Use code with PKCE even for single-page apps, and client credentials for machines.
- **Storing tokens in `localStorage`.** Any XSS can read them. Prefer a backend-for-frontend that keeps tokens server side and gives the browser an HttpOnly cookie.
- **Long-lived access tokens and no rotation.** Keep access tokens to minutes and rotate refresh tokens so theft is detectable.
- **Not checking audience and scope at the API.** A token meant for another API must be rejected; check `aud`, `iss` and scopes on every request.

> **Note:** A client secret in a mobile app or JavaScript bundle is not a secret. Public clients rely on PKCE and exact redirect URIs instead.

## Revision questions

<details>
<summary>What is the difference between OAuth 2.0 and OpenID Connect?</summary>

OAuth 2.0 is an authorization framework: it issues access tokens that let a client call an API on a user's behalf. OIDC builds on it and adds authentication: the `openid` scope, a signed ID token with claims like `sub`, a UserInfo endpoint and discovery metadata.

</details>

<details>
<summary>Why is PKCE needed, and how does it work?</summary>

Public clients cannot keep a secret, so an intercepted authorization code could be redeemed by an attacker. With PKCE the client sends a hash (code challenge) of a random secret (code verifier) at the start and reveals the verifier only when exchanging the code. The AS verifies the hash, so a stolen code alone is worthless.

</details>

<details>
<summary>Which OAuth flow would you choose for a cron job calling an internal API, and for a smart TV app?</summary>

The cron job has no user, so use client credentials. The smart TV has poor input and no easy browser, so use the device authorization flow (RFC 8628), where the user approves on another device.

</details>

<details>
<summary>What is the difference between an access token and an ID token?</summary>

The access token is meant for the resource server and authorizes API calls. The ID token is a JWT meant for the client to learn who authenticated. Do not send an ID token to an API or use an access token as proof of identity.

</details>

<details>
<summary>What is refresh token rotation and why use it?</summary>

Each refresh request returns a new refresh token and invalidates the previous one. If an old token is presented again, the AS knows it was copied and revokes the whole token family, limiting the damage of theft.

</details>

<details>
<summary>What is the status of OAuth 2.1?</summary>

It is still an IETF Internet-Draft as of December 2026, not an RFC. It consolidates OAuth 2.0 with security best practices: mandatory PKCE, exact redirect matching, no implicit or password grants. RFC 9700 (the Security BCP) is the published guidance to follow today.

</details>

## Related

- [[auth]] for sessions, JWTs, passwords and MFA
- [[web-security-cors-csp]] for CSRF, cookies and XSS around OAuth callbacks
- [[api-security]] for protecting the resource server
- [[rate-limiting]] for protecting token endpoints from brute force
- [[http-fundamentals]] for headers such as `Authorization` and `WWW-Authenticate`
