---
title: "Certificates and PKI"
summary: "How X.509 certificates bind names to public keys: chains of trust, root and intermediate CAs, validation types, ACME and Let's Encrypt, revocation (CRL, OCSP, stapling), Certificate Transparency and the openssl commands to inspect it all."
parent: tls
order: 10
level: intermediate
tags: [networking, tls, pki, security]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc5280
  - https://www.rfc-editor.org/rfc/rfc8555
  - https://www.rfc-editor.org/rfc/rfc6960
  - https://www.rfc-editor.org/rfc/rfc9162
  - https://letsencrypt.org/docs/
  - https://www.openssl.org/docs/manmaster/man1/openssl-x509.html
---

## TL;DR

A **certificate** is a signed document that says "this public key belongs to this name". A **certificate authority (CA)** signs it, and your browser or OS trusts a built-in list of root CAs, so a server proves its identity by presenting a **chain** of certificates that leads back to one of those roots. **ACME** (used by Let's Encrypt) automates issuing and renewing them, **revocation** (CRL, OCSP) tries to cancel bad ones, and **Certificate Transparency** logs make mis-issuance publicly detectable.

## Explained simply

### The problem, before any jargon

When your browser connects to `https://example.com`, encryption keeps eavesdroppers out. But encryption alone does not tell you *who* is on the other end. An attacker sitting between you and the real site could set up an encrypted connection with you, pretend to be the bank, and read everything you type. You need a way for a stranger's server to prove "I really am example.com", even though you have never met it before.

The internet's answer is a system of signed documents and trusted signers. The signed document is a **certificate**. The whole arrangement of signers, documents, trust lists and cancellation rules is called **PKI (public key infrastructure)**.

### Two keys, in one paragraph

Certificates rely on a **key pair**. The **private key** is a secret the server keeps. The **public key** can be handed to anyone. Something signed with the private key can be checked by anyone holding the public key, but only the private key holder can produce that signature. This is a **digital signature**, and changing a single bit of the signed data makes the check fail.

### The picture to keep in your head

Think of a passport at a border.

- The passport is the **certificate**. It links a face to a name. Here the "face" is the server's **public key** and the "name" is the domain. The names it covers are listed in a field called the **SAN (Subject Alternative Name)**, for example `example.com` and `www.example.com`.
- The government that issued it is the **certificate authority (CA)**, an organisation whose job is to check who you are and then sign your certificate.
- The border guard is your browser. The guard has never seen you, but carries a list of governments whose stamps it accepts. That list is the **trust store**, shipped inside your operating system or browser. The governments on it are **root CAs**.
- Big governments do not stamp every passport personally. A regional office does the daily work, carrying a letter signed by the national government that says "this office may issue passports". The regional office is an **intermediate CA**. Your passport, the one for your site, is the **leaf certificate**. Leaf, intermediate, root together form the **chain of trust**.
- A list of stolen passports that the guard can consult is **revocation**.
- A public newspaper in which every issued passport must be announced is **Certificate Transparency (CT)**: a CA cannot secretly issue a passport in your name without it showing up.

Where the analogy breaks: a real passport photo can be glanced at, but a certificate is only proven by a live test. During the connection the server must sign something fresh with its private key. Someone who copied your certificate but not the key cannot pass.

### Step by step: your browser checks example.com

1. You type `https://example.com`. The server sends its leaf certificate *and* the intermediate certificate. It does not send the root, because your browser already has it.
2. The browser reads the leaf: SAN `example.com, www.example.com`, issuer "Example Intermediate", valid from 1 Nov 2026 to 30 Jan 2027 (the dates used in this topic's example output).
3. **Signature check, link 1.** It uses the intermediate's public key to verify the signature on the leaf. Valid.
4. **Signature check, link 2.** It uses the root's public key (from the trust store) to verify the signature on the intermediate. Valid. The root itself is **self-signed**: it vouches for itself and is trusted only because it is on the list.
5. **Dates.** Today is inside every certificate's window. If your laptop's clock were wrong, this step could fail on a perfectly good certificate.
6. **Roles.** The intermediate is marked as allowed to act as a CA; the leaf is marked for server use.
7. **Name.** The hostname you typed, `example.com`, appears in the leaf's SAN. `api.example.com` would not.
8. **Revocation and CT.** The browser checks its revocation data and that the certificate carries proofs of having been logged publicly.
9. **Proof of the key.** The server signs part of the handshake with its private key, and the browser checks it with the public key from the leaf. Only now does the padlock appear.

If the server forgot to send the intermediate in step 1, Chrome may quietly fetch it, but `curl`, Python and Java usually fail with "unable to get local issuer certificate". That one mistake causes a lot of real outages.

### How a site gets its certificate

The site generates its key pair and writes a **CSR (certificate signing request)**: "here is my public key and the names I want". The private key never leaves the server. The CA then needs proof that the requester controls the domain. Today this is usually automated with **ACME**, the protocol Let's Encrypt uses. The CA hands out a random token, and the site proves control by serving it at a special web address (**HTTP-01**) or publishing it as a DNS record (**DNS-01**, required for **wildcard** certificates like `*.example.com`). Tools such as certbot, Caddy and cert-manager do this and renew automatically.

Renewal must be automatic because lifetimes are short and getting shorter. Let's Encrypt certificates have lasted 90 days, and as of December 2026 the industry schedule lowers the maximum for public certificates to 200 days (from March 2026), then 100 days (March 2027) and 47 days (March 2029).

### Cancelling and catching bad certificates

If a private key leaks, the certificate should be cancelled before it expires. CAs publish **CRLs** (lists of cancelled serial numbers) or answer **OCSP** queries ("is this one still good?"). Both are unreliable in practice: if the check cannot be completed, browsers usually let the connection through. That is why the industry prefers short lifetimes: a stolen certificate soon dies on its own. Certificate Transparency covers a different risk, a CA issuing a certificate it should not have. Because every certificate is logged, domain owners can watch the logs (for example on crt.sh) and spot one they did not request.

### When you will meet this

- A site works in the browser but `curl` or a script says "unable to get local issuer certificate": the server is missing its intermediate. Serve `fullchain.pem`, not `cert.pem`.
- An outage at 00:00 on a certain date: an expired certificate whose renewal was not automated, or the web server was not reloaded after renewal.
- "Certificate name mismatch": the hostname is not in the SAN.
- Someone suggests `curl -k` or `verify=False` to "fix" an error: that turns off the identity check entirely.
- A padlock on a phishing domain: a certificate proves the name, not that the owner is honest.

## Core idea

The [[tls]] handshake gives you encryption, but encryption with an unknown party is pointless: you might be talking encrypted to an attacker. Certificates solve the **authentication** half. **PKI (public key infrastructure)** is the whole system of CAs, certificates, trust stores, revocation and policies that makes the claim "this key belongs to example.com" verifiable by strangers.

### What is inside an X.509 certificate

**X.509** is the certificate format (defined in RFC 5280). A certificate is a data structure containing:

| Field | Meaning |
| --- | --- |
| **Subject** | Who the certificate is for. For web servers the old way was the Common Name (CN); modern clients ignore CN and require the SAN. |
| **Subject Alternative Name (SAN)** | The list of DNS names (or IPs) the certificate is valid for, e.g. `example.com`, `*.example.com`. |
| **Issuer** | The CA that signed it. |
| **Public key** | The subject's public key (RSA 2048+, or ECDSA P-256/P-384, or Ed25519 in some PKIs). |
| **Validity** | `notBefore` and `notAfter` timestamps. |
| **Serial number** | Unique per issuer; used to revoke. |
| **Extensions** | `basicConstraints` (is this a CA?), `keyUsage`, `extendedKeyUsage` (serverAuth, clientAuth), `authorityInfoAccess` (OCSP and issuer URLs), CRL distribution points, embedded SCTs (Certificate Transparency proofs). |
| **Signature** | The issuer's digital signature over everything above. |

A **digital signature** is made with the issuer's **private key** and checked with the issuer's **public key**. Changing even one bit of the certificate invalidates it. The private key matching the certificate's public key never appears in the certificate; whoever holds it is the only one who can complete the TLS handshake (it signs the handshake transcript, see [[tls]]).

### Chain of trust

Nobody asks root CAs to sign every website directly. Instead there is a hierarchy:

```mermaid
flowchart TD
  R["Root CA<br/>self-signed, in trust store, kept offline"]
  I["Intermediate CA<br/>signed by root, issues leaf certs"]
  L["Leaf certificate<br/>example.com, signed by intermediate"]
  R --> I
  I --> L
```

- A **root CA** certificate is **self-signed** (its issuer equals its subject). It is trusted because it is shipped in a **trust store** (also called root store): Mozilla's, Apple's, Microsoft's and Google's Chrome root programs, plus the OS or language runtime. The root key is normally kept offline in a hardware security module (HSM).
- An **intermediate CA** is signed by the root and does the daily issuing. If an intermediate is compromised, only it is revoked and the root survives.
- The **leaf** (or end-entity) certificate is the one for your site.

The server must send the leaf **and the intermediates** during the handshake. The root is not sent because the client already has it. A very common production bug is forgetting the intermediate: desktop browsers sometimes repair this by fetching the missing intermediate through the AIA extension, but `curl`, Java, Python and mobile clients fail with "unable to get local issuer certificate".

**Path validation** (RFC 5280) is what the client does: for each certificate in the chain, check the signature using the next certificate's key, check it is within its validity window, check `basicConstraints` says the issuers are CAs, check names and key usage, check revocation status, and finally check that the top of the chain is a trusted root. Then it separately checks that the leaf's SAN matches the hostname it wanted to reach.

**Cross-signing** is when a new root (not yet in old devices' trust stores) is signed by an older trusted root so that old clients can still build a path. Let's Encrypt famously used this for ISRG Root X1, and its expiry of the old cross-sign in September 2021 broke old Android and OpenSSL 1.0.x clients.

### Types of certificates

Certificates differ by what the CA verified and what names they cover.

| Type | What the CA verifies | Typical use | Notes |
| --- | --- | --- | --- |
| **DV (domain validated)** | You control the domain (DNS record, HTTP file) | Almost all sites; automatable | Let's Encrypt only issues DV |
| **OV (organization validated)** | Domain plus the organization's legal existence | Corporate sites | Organization name in the cert but browsers no longer show it prominently |
| **EV (extended validation)** | Strict legal vetting | Banks historically | Browsers dropped the green bar around 2019; little practical value now |
| **Wildcard** | Domain control; covers `*.example.com` one label deep | Many subdomains | Needs DNS-01 validation; one key compromise exposes all subdomains; does not cover `a.b.example.com` |
| **Multi-domain (SAN)** | Domain control for each name | Several hostnames, one cert | Up to 100 names on Let's Encrypt |
| **IP address certificates** | Control of an IP | Rare; internal tools | Public CAs issue them only in limited cases |
| **Client certificate** | Identity of a user or device | **mTLS**, VPN, zero-trust | `extendedKeyUsage: clientAuth` |
| **Code-signing / S/MIME** | Identity of a publisher or email address | Signed binaries, signed email | Separate trust programs |
| **Private / internal CA** | Whatever your policy says | Internal services, service mesh | You distribute the root to your own devices (see [[devops/service-mesh]]) |

### Getting a certificate: CSR and ACME

The classic flow: you generate a key pair, create a **CSR (certificate signing request)** containing your public key and desired names, signed with your private key. You send the CSR to the CA, prove domain control, and get back the certificate. The private key never leaves your server.

**ACME (Automatic Certificate Management Environment, RFC 8555)** automates all of it. The ACME client (certbot, acme.sh, Caddy's built-in client, cert-manager in Kubernetes, Traefik, lego) talks to the CA's API:

```mermaid
sequenceDiagram
  participant C as ACME client
  participant CA as CA (Let's Encrypt)
  participant S as Your server or DNS
  C->>CA: new account and new order for example.com
  CA-->>C: challenge with a token
  C->>S: publish proof (file or TXT record)
  C->>CA: ready, please validate
  CA->>S: fetch proof from several network vantage points
  CA-->>C: order valid
  C->>CA: finalize with CSR
  CA-->>C: signed certificate chain
```

The **challenge types** prove control in different ways:

| Challenge | How | Good for | Limits |
| --- | --- | --- | --- |
| **HTTP-01** | Serve a token at `http://example.com/.well-known/acme-challenge/<token>` on port 80 | Simple public web servers | No wildcards; port 80 must be reachable |
| **DNS-01** | Create a TXT record `_acme-challenge.example.com` | Wildcards, servers behind firewalls | Needs DNS API credentials; keep them scoped |
| **TLS-ALPN-01** | Present a special certificate on port 443 using ALPN `acme-tls/1` | When port 80 is blocked | Fewer clients support it |

**Let's Encrypt** is a free, non-profit CA run by ISRG. Its certificates have been valid for 90 days, and it has announced a phased move to shorter lifetimes (45 days, plus optional short-lived profiles) in line with the CA/Browser Forum ballot that lowers the maximum public TLS certificate lifetime to 200 days (March 2026), 100 days (March 2027) and 47 days (March 2029). Treat exact dates as a moving schedule and check the Let's Encrypt announcements page. The practical lesson is the same: automate renewal, never rely on a calendar reminder.

### Revocation

Sometimes a certificate must be cancelled before it expires, for example if the private key leaked. There are three mechanisms, all imperfect:

- **CRL (certificate revocation list)**: the CA publishes a signed list of revoked serial numbers. Lists can be large and clients rarely download them reliably. Chrome uses its own compressed set (CRLSet), Firefox uses CRLite filters.
- **OCSP (Online Certificate Status Protocol, RFC 6960)**: the client asks the CA's responder "is serial N still good?". Problems: extra latency, a privacy leak (the CA sees which sites you visit), and **soft-fail** behaviour (if the responder is down, browsers usually proceed anyway, so attackers can simply block it). Let's Encrypt turned off OCSP in 2025 in favour of CRLs.
- **OCSP stapling**: the server fetches a signed, time-limited OCSP response itself and attaches it to the handshake, so the client does not call the CA. **OCSP Must-Staple** is a certificate flag that makes clients require the staple.

Because revocation is unreliable, the industry trend is **short-lived certificates**: if a cert is valid for days, revocation matters less.

### Certificate Transparency

A CA that is tricked or compromised can issue a valid certificate for a domain it should not. **Certificate Transparency (CT, RFC 9162)** makes this detectable: CAs must submit every certificate to public, append-only **CT logs** (Merkle trees). The log returns a **SCT (signed certificate timestamp)** that is embedded in the certificate. Chrome and Safari refuse certificates without SCTs from enough independent logs. Domain owners can monitor logs (crt.sh, Cert Spotter) to see every certificate issued for their names; this is also how attackers and researchers discover subdomains you thought were secret.

### Pinning and other trust refinements

- **HPKP** (HTTP Public Key Pinning) was removed from browsers because a mistake bricked sites.
- **CAA records** (DNS) list which CAs are allowed to issue for your domain, e.g. `example.com. CAA 0 issue "letsencrypt.org"`. CAs must check them.
- **App pinning** in mobile apps pins a public key or CA; it helps against rogue CAs but makes rotation risky.
- **DANE** (DNSSEC-based TLSA records) is used mainly for SMTP, rarely for web.

## Example

### Inspect a live site's chain

```bash
# Show every certificate the server sends, with SNI set
openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
# subject=CN = example.com   (illustrative output)
# issuer=C = US, O = Example CA, CN = Example Intermediate
# notBefore=Nov  1 00:00:00 2026 GMT
# notAfter=Jan 30 23:59:59 2027 GMT
# X509v3 Subject Alternative Name:
#     DNS:example.com, DNS:www.example.com
```

Check the verification result and the chain depth:

```bash
openssl s_client -connect example.com:443 -servername example.com </dev/null 2>&1 | grep -E "Verify return code|depth"
# Verify return code: 0 (ok)
```

Check when a certificate expires (handy in monitoring scripts):

```bash
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -enddate
# notAfter=Jan 30 23:59:59 2027 GMT
```

### Create a key, a CSR and a self-signed cert for local dev

```bash
# 1. ECDSA P-256 private key (keep it secret, never commit it)
openssl ecparam -genkey -name prime256v1 -noout -out dev.key

# 2. Self-signed certificate valid 30 days with a SAN (needed by modern clients)
openssl req -x509 -new -key dev.key -sha256 -days 30 \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  -out dev.crt

# 3. Read it back
openssl x509 -in dev.crt -noout -text | grep -A1 "Subject Alternative Name"
#   X509v3 Subject Alternative Name:
#       DNS:localhost, IP Address:127.0.0.1

# 4. Or create a CSR to send to a CA instead
openssl req -new -key dev.key -subj "/CN=example.com" \
  -addext "subjectAltName=DNS:example.com,DNS:www.example.com" -out example.csr
```

For nicer local development, `mkcert` creates a local CA and installs it in your trust store so browsers accept the certificates without warnings.

### Issue a real certificate with ACME

```bash
# certbot with the webroot method (HTTP-01)
sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com

# Wildcard needs DNS-01, usually through a DNS plugin and an API token in an env var
export CLOUDFLARE_API_TOKEN="$CLOUDFLARE_API_TOKEN"   # placeholder, set in your secret store
sudo certbot certonly --dns-cloudflare -d "*.example.com" -d example.com

# Renewal is a cron or systemd timer; test it:
sudo certbot renew --dry-run
```

Caddy does all of this automatically: a site block named `example.com` gets and renews a certificate with no extra configuration.

### Verify a chain offline

```bash
# Does leaf.pem chain to the system roots through intermediate.pem?
openssl verify -CAfile /etc/ssl/certs/ca-certificates.crt -untrusted intermediate.pem leaf.pem
# leaf.pem: OK
```

## Pitfalls

- **Missing intermediate** on the server: works in some browsers, fails in `curl`, Java and API clients. Serve the full chain file (`fullchain.pem`), not just the leaf (`cert.pem`).
- **Expired certificates** are the most common outage cause. Automate renewal, alert on days-to-expiry (monitor from outside), and make sure the web server reloads after renewal.
- **Hostname mismatch**: the SAN must contain the exact name. `example.com` does not cover `www.example.com`, and `*.example.com` does not cover `example.com` or `a.b.example.com`.
- **Disabling verification** (`curl -k`, `verify=False`, `NODE_TLS_REJECT_UNAUTHORIZED=0`) to "make it work" removes all authentication. Fix the trust chain instead, or add your private CA to the trust store.
- **Leaking private keys**: committing `.key` files, baking them into container images or sharing wildcard keys widely. Use a secrets manager (see [[devops/secrets-management]]) and file permissions `0600`.
- **Relying on revocation**: soft-fail OCSP means a revoked cert may still be accepted. Prefer short lifetimes and rotate keys on compromise.
- **Clock skew**: a device with the wrong date sees valid certificates as expired or not yet valid.
- **Wildcard overuse**: one wildcard key on many servers enlarges the blast radius; prefer per-service certificates where automation is cheap.

> **Note:** Certificates authenticate a **name**, not trustworthiness. A phishing site on `paypa1-login.com` can have a perfectly valid DV certificate. The padlock means "encrypted to the owner of this domain", nothing more.

## Revision questions

<details>
<summary>Walk me through how a browser validates the certificate of https://example.com.</summary>

It builds a chain from the server's leaf certificate through the sent intermediates to a root in its trust store. For each link it verifies the signature, validity dates, `basicConstraints`/`keyUsage`, and checks revocation (via CRLSet/CRLite, OCSP staple or similar). It also checks that the hostname appears in the leaf's SAN and that SCTs satisfy the Certificate Transparency policy. Finally the handshake proves the server owns the private key by signing the transcript.

</details>

<details>
<summary>Why do we have intermediate CAs instead of roots signing leaf certificates directly?</summary>

Root keys are extremely valuable and hard to replace (they live in many trust stores), so they are kept offline in HSMs and used rarely, only to sign intermediates. Intermediates do the day-to-day issuing and can be revoked or rotated if compromised, limiting the damage. They also let a CA partition issuance by product or policy.

</details>

<details>
<summary>Compare CRL, OCSP and OCSP stapling. Why is revocation considered weak?</summary>

CRLs are signed lists of revoked serials (big, infrequently fetched). OCSP queries a responder per certificate (latency, privacy leak to the CA). Stapling has the server attach a fresh signed OCSP response to the handshake, avoiding the extra call and the leak. Revocation is weak because clients typically soft-fail when status is unavailable, so an attacker who can block the responder can keep using a stolen key; hence the move to short-lived certificates and browser-pushed revocation lists.

</details>

<details>
<summary>How does ACME prove domain control, and when would you choose DNS-01 over HTTP-01?</summary>

The CA gives the client a token and the client publishes proof: a file at `/.well-known/acme-challenge/` (HTTP-01), a TXT record at `_acme-challenge.<domain>` (DNS-01) or a special cert via ALPN (TLS-ALPN-01). DNS-01 is required for wildcard certificates and is useful when the server is not reachable from the internet on port 80, at the cost of needing DNS API credentials.

</details>

<details>
<summary>What is Certificate Transparency and what attack does it help detect?</summary>

CT is a set of public, append-only Merkle-tree logs where CAs must record every issued certificate; browsers require embedded SCTs as proof. It does not prevent mis-issuance but makes it visible, so domain owners monitoring logs can detect a rogue or mistaken certificate for their domain quickly and the CA can be held accountable.

</details>

<details>
<summary>A Python script gets "unable to get local issuer certificate" but Chrome loads the site fine. What is likely wrong?</summary>

The server is almost certainly not sending the intermediate certificate (or the client lacks the private root in its trust store). Chrome may fetch the intermediate through AIA or cache it, hiding the problem. Fix by serving the full chain (`fullchain.pem`) and verify with `openssl s_client -showcerts`.

</details>

## Related

- [[tls]] for the handshake that uses these certificates, including mTLS and ALPN
- [[network-debugging]] for `openssl s_client`, `curl -v` and other diagnostic tools
- [[proxies-load-balancers]] for where TLS termination and certificate deployment happen
- [[dns-deep-dive]] for CAA records and the DNS-01 challenge
- [[backend/web-security-cors-csp]] for HSTS and related browser security headers
- [[devops/ssh-and-tls]] for the hands-on operations view
- [[backend/oauth-oidc]] for JWT signing keys, another place where public key trust matters
