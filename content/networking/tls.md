---
title: "TLS 1.3 handshake"
summary: "How TLS 1.3 secures a connection: goals, the 1-RTT handshake step by step, ECDHE key exchange and forward secrecy, cipher suites, resumption and 0-RTT risks, SNI, ECH, ALPN, mutual TLS and post-quantum hybrids."
parent: null
order: 90
level: intermediate
tags: [networking, tls, security, cryptography]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc8446
  - https://www.rfc-editor.org/rfc/rfc7301
  - https://www.rfc-editor.org/rfc/rfc6066
  - https://datatracker.ietf.org/doc/draft-ietf-tls-esni/
  - https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/
  - https://wiki.mozilla.org/Security/Server_Side_TLS
  - https://www.openssl.org/docs/manmaster/man1/openssl-s_client.html
---

## TL;DR

**TLS** (Transport Layer Security) gives a TCP connection (or QUIC) three guarantees: **confidentiality** (nobody can read it), **integrity** (nobody can alter it undetected) and **authentication** (you are talking to the real server, proven by a certificate). TLS 1.3 (RFC 8446, 2018) completes its handshake in **one round trip**, always uses ephemeral Diffie-Hellman key exchange so past traffic stays secret even if the server key leaks later (**forward secrecy**), and removed all the weak legacy options of earlier versions.

## Explained simply

### The problem, before any jargon

When your laptop talks to your bank, the bytes pass through your Wi-Fi router, your internet provider and other networks you do not control. Plain TCP, which carries those bytes, offers no protection: anyone along the path can read the traffic, change it, or pretend to be the bank.

**TLS (Transport Layer Security)** is the layer that fixes this. It sits between your application protocol (such as HTTP) and TCP, and it promises three things:

- **Confidentiality**: nobody in the middle can read the data.
- **Integrity**: nobody can change the data without being detected.
- **Authentication**: you are really talking to the bank, not an impostor.

The tricky part is that the two sides have never met. They must agree on a secret key over a network where everyone can listen, and check identity, before any real data flows. That opening negotiation is the **handshake**. TLS 1.3, the current version (2018), does it in one round trip.

### The picture to keep in your head

Two strangers in a crowded room want to talk privately, and one of them must prove they are who they claim.

- **Mixing paint** stands for **Diffie-Hellman** key exchange. Both start with a common public colour. Each secretly picks a private colour, mixes it into the public one, and shouts the mixture across the room. Each then adds their own private colour to what they heard. Both end up with the same final colour, but listeners heard only the mixtures and cannot un-mix them. The shouted mixture is the **key share**; the final colour is the **shared secret**.
- In TLS 1.3, both sides pick fresh private colours for every conversation and throw them away afterwards. Fresh, throwaway keys are called **ephemeral**, and the elliptic-curve version used in practice is **ECDHE** (common curves: X25519 and P-256).
- An **ID card** issued by an authority both trust is the **certificate**, signed by a **certificate authority (CA)**. Showing a card is not enough (cards can be copied), so the server also **signs** a note describing the whole conversation so far with the card's private key. Only the real owner can produce that signature.
- Once they share the final colour, they use it to lock every message with fast **symmetric encryption** (the same key locks and unlocks), such as AES-GCM. This kind of encryption, called **AEAD**, hides the data and detects tampering in one step.

Because each conversation used throwaway colours, a thief who steals the server's ID-card key next year still cannot unlock recordings of today's conversation. That property is **forward secrecy**.

### Step by step: mixing numbers instead of paint

The real maths uses huge numbers on elliptic curves, but the idea works with tiny ones. Public values everyone sees: a prime `p = 23` and a base `g = 5`.

| step | client | server | what an eavesdropper sees |
| --- | --- | --- | --- |
| 1. pick a private number | a = 6 | b = 15 | nothing |
| 2. compute and send key share | A = 5^6 mod 23 = 8 | B = 5^15 mod 23 = 19 | 8 and 19 |
| 3. combine with the other's share | 19^6 mod 23 = 2 | 8^15 mod 23 = 2 | |

Both sides land on 2 without ever sending it. The eavesdropper knows 23, 5, 8 and 19, but recovering 6 or 15 from them is the hard problem (trivial here, practically impossible with real key sizes). Real TLS then feeds the shared secret through a key-derivation function (**HKDF**) to produce the actual encryption keys.

### Step by step: the TLS 1.3 handshake

You type `https://example.com`. After TCP connects:

1. **ClientHello (client to server).** The client lists the TLS versions and **cipher suites** (encryption-plus-hash combinations) it supports, and, already, its key share for a guessed curve, usually X25519. It also names the site it wants (**SNI**, Server Name Indication, so one IP can host many sites) and the application protocols it speaks (**ALPN**, for example `h2` for HTTP/2).
2. **ServerHello (server to client).** The server picks a version and cipher suite and sends its own key share. Both sides now compute the shared secret and derive handshake keys. **Everything after this point is encrypted.**
3. **Server proves its identity**, in the same flight: its certificate chain, a **CertificateVerify** (the signature over everything said so far), and a **Finished** message (a checksum of the whole handshake, so any tampering shows up).
4. **Client checks** that the certificate chains to a trusted CA, is in date, and names `example.com`; then checks the signature and the Finished checksum. It sends its own Finished.
5. **Both derive application keys**, and the client sends its HTTP request straight away.

The server could answer in step 2 only because the client guessed the curve and sent its key share up front. That is why TLS 1.3 needs **one round trip (1-RTT)** after TCP, where TLS 1.2 needed two. If the guess is wrong, the server asks again (a HelloRetryRequest) and it costs two.

### Coming back faster, and the catch

After a handshake the server can hand the client a **session ticket**. Next time, the client presents it and skips the certificate work (**resumption**). It may even send its request inside the very first message, called **0-RTT early data**. The catch: an attacker can record that first message and **replay** it, so the server might process it twice. Servers should only accept early data for requests that are safe to repeat, such as a plain page load, never a payment.

### What TLS 1.3 removed, and what it does not hide

TLS 1.3 dropped every option that had caused trouble: encrypting the session key directly with the server's long-term RSA key (no forward secrecy), old cipher modes, RC4, SHA-1 and MD5. Only five cipher suites remain. Versions SSL 3.0, TLS 1.0 and 1.1 are deprecated; TLS 1.2 is still acceptable as a fallback when configured well.

TLS does not hide everything. The SNI site name travels in the clear unless **ECH** (Encrypted Client Hello) is used, and IP addresses, packet sizes and timing remain visible. It also does nothing about a malicious server or data stored on disk.

### Variations you will hear about

- **Mutual TLS (mTLS)**: the server also asks the client for a certificate. Common between internal services and for devices.
- **Hybrid post-quantum key exchange**: X25519 combined with ML-KEM-768, widely enabled in major browsers and CDNs since 2024-2025, so recordings made today stay safe from future quantum computers. As of December 2026 certificates and signatures are still classical.

### How to spot it

- A padlock or `https://` in the browser; `curl -v` lines such as `TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519`.
- `openssl s_client` output showing the protocol, cipher and "Verification: OK".
- Errors like "certificate has expired", "hostname mismatch" or "unable to get local issuer certificate": the authentication step failed.
- Code that sets `verify=False` or uses `curl -k`: authentication is switched off, which is a red flag in anything shipped.
- Config lines such as `ssl_protocols`, `ssl_early_data` or `ssl_verify_client` in a web server.

## Core idea

### What TLS must achieve

Plain TCP carries bytes in the clear and trusts whoever answers the IP address. TLS adds, between the application protocol (HTTP, SMTP, MQTT) and TCP:

1. **Authentication**: the server proves its identity with an X.509 **certificate** signed by a trusted **certificate authority** (CA); see [[certificates-pki]]. Optionally the client proves its identity too (mTLS).
2. **Key agreement**: client and server derive shared secret keys without ever sending them, using **Diffie-Hellman**.
3. **Record protection**: application data is split into **records** and encrypted with **AEAD** (authenticated encryption with associated data), which provides confidentiality and integrity in one operation.

TLS replaced SSL. SSL 2.0/3.0 and TLS 1.0/1.1 are deprecated and insecure (RFC 8996 formally deprecated 1.0 and 1.1 in 2021). Today use TLS 1.3, with TLS 1.2 as a fallback for old clients. TLS 1.2 is still widely deployed.

### Keys and primitives, simply

- **Symmetric encryption** (AES-GCM, ChaCha20-Poly1305): fast, one shared key encrypts bulk data.
- **Asymmetric / public-key** cryptography: slow, used only for the handshake: key exchange (ECDHE) and signatures (ECDSA, RSA-PSS, Ed25519).
- **Hash / HKDF**: derive many keys from one shared secret, and bind the transcript of the handshake so tampering is detected.
- **Diffie-Hellman (DH)**: each side picks a private number, sends a public value, and both compute the same secret from (own private, other's public). An eavesdropper sees only public values. **ECDHE** is DH over elliptic curves with **ephemeral** (fresh per connection) keys: curves **X25519** and **secp256r1 (P-256)** are the usual choices.

### Forward secrecy

If the session key were encrypted with the server's long-term RSA key (old TLS 1.2 RSA key exchange), an attacker who records traffic today and steals the key in five years can decrypt everything. With ephemeral ECDHE the per-connection private values are thrown away after the handshake, and the long-term key is used only to **sign**, never to protect secrets. This property is **forward secrecy** (PFS). TLS 1.3 makes it mandatory for full handshakes.

### The TLS 1.3 handshake step by step

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: ClientHello (versions, ciphers, key_share, SNI, ALPN)
  S-->>C: ServerHello (chosen cipher, key_share)
  Note over C,S: Both derive handshake keys. Everything below is encrypted.
  S-->>C: EncryptedExtensions (ALPN result)
  S-->>C: Certificate (chain)
  S-->>C: CertificateVerify (signature over transcript)
  S-->>C: Finished (MAC)
  C->>S: Finished (MAC)
  Note over C,S: Application keys derived
  C->>S: Application data (HTTP request)
  S-->>C: Application data (HTTP response)
```

1. **ClientHello**: the client lists supported TLS versions (`supported_versions` extension; the legacy version field says 1.2 for compatibility), cipher suites, signature algorithms, supported groups and, crucially, already sends its **key share**: its ephemeral public value for one or two guessed groups (typically X25519). Also includes **SNI** (server name) and **ALPN** (application protocols such as `h2`, `http/1.1`).
2. **ServerHello**: the server picks the version, cipher suite and group, and returns its key share. Now both sides compute the shared secret and, with **HKDF**, derive **handshake traffic keys**. From here on, everything is encrypted.
3. **EncryptedExtensions, Certificate, CertificateVerify, Finished** (server): the certificate chain (now hidden from passive observers), a **signature** over the handshake transcript with the certificate's private key proving possession, and a `Finished` MAC over the whole transcript.
4. **Client verifies** the chain (trusted CA, validity dates, hostname match, key usage, revocation/CT policy), the signature and `Finished`, then sends its own `Finished`. Both derive **application traffic keys**.

The client can send its HTTP request immediately after its `Finished`, so the handshake costs **1 RTT** on top of the TCP handshake (TLS 1.2 needed 2 RTT). If the client's guessed key share group is unsupported, the server sends a **HelloRetryRequest** and the cost rises to 2 RTT.

Cipher suites shrank to five (RFC 8446): `TLS_AES_128_GCM_SHA256`, `TLS_AES_256_GCM_SHA384`, `TLS_CHACHA20_POLY1305_SHA256` (and two CCM variants). A TLS 1.3 suite names only the AEAD and the hash; key exchange and signature are negotiated separately. Removed from 1.3: RSA key transport, static DH, CBC mode, RC4, SHA-1, MD5, compression, renegotiation.

### Key exchange variants

| Variant | How | Forward secrecy? | In TLS 1.3? |
| --- | --- | --- | --- |
| **RSA key transport** | Client encrypts the premaster secret with the server's RSA public key | No | Removed |
| **Static DH / ECDH** | Server's certificate holds a long-term DH key | No | Removed |
| **DHE** (finite field) | Ephemeral classic DH (`ffdhe2048` etc.) | Yes | Allowed, rarely used |
| **ECDHE** | Ephemeral elliptic-curve DH: X25519, P-256, P-384 | Yes | Standard |
| **PSK / PSK-DHE** | A pre-shared key from an earlier session (resumption), optionally combined with fresh ECDHE | Yes with DHE mode | Yes, basis of resumption |
| **Hybrid post-quantum** | X25519 combined with ML-KEM-768 (`X25519MLKEM768`) so a future quantum computer cannot break recorded traffic | Yes | Added via extension; widely enabled in major browsers and CDNs since 2024-2025 |

Hybrid key exchange addresses **harvest now, decrypt later**: an adversary stores today's traffic hoping to break ECDH with a quantum computer. Signatures and certificates are still classical (ECDSA/RSA) as of December 2026, with post-quantum signatures under standardisation work.

### Authentication choices

- **Server-only** (normal web): only the server presents a certificate; the client authenticates later with passwords, tokens, cookies.
- **Mutual TLS (mTLS)**: the server sends a `CertificateRequest`, and the client replies with its own certificate and `CertificateVerify`. Used for service-to-service zero-trust ([[devops/service-mesh]]-style identities), device fleets, B2B APIs and some banks. It authenticates machines without shared secrets but needs certificate issuance, rotation and revocation infrastructure.
- **PSK-only**: for constrained devices (IoT) with pre-provisioned keys.
- **Raw public keys** (RFC 7250): skip X.509 where both sides know each other's key.

### Resumption and 0-RTT

After a handshake the server can send a **NewSessionTicket**: an encrypted blob (containing a PSK) the client stores. On reconnect the client sends it in the ClientHello `pre_shared_key` extension and the handshake skips certificate verification (faster, less CPU).

**0-RTT early data**: the client may also send HTTP data in its first flight encrypted under a key derived from the PSK, saving a full RTT. Risks:

- **Replay**: an attacker can capture the first flight and resend it; the server may process it twice. Servers must treat early data as replayable and accept only idempotent requests, or use anti-replay (single-use tickets, time windows), and respond `425 Too Early` when unsure.
- **Weaker forward secrecy** for the early data (derived from the PSK only).

Ticket keys (STEKs) on servers must be rotated frequently and shared safely across a fleet, otherwise tickets weaken forward secrecy.

### SNI, ECH and ALPN

- **SNI** (Server Name Indication, RFC 6066): a ClientHello extension naming the host (`www.example.com`) so one IP can serve many certificates. It is sent **in the clear** in TLS 1.2 and 1.3, so observers and censors can see which site you visit even though the content is encrypted.
- **ECH** (Encrypted Client Hello): encrypts the inner ClientHello (including real SNI) using a public key published in a DNS **HTTPS** record ([[dns-deep-dive]]). Deployed in Firefox, Chrome and Cloudflare; it needs DNS privacy (DoH/DoT) to be meaningful. The older ESNI draft was replaced by ECH.
- **ALPN** (RFC 7301): the client lists application protocols (`h2`, `http/1.1`, `h3`, `acme-tls/1`, `dot`) and the server picks one inside the handshake, avoiding an extra round trip. This is how HTTP/2 is selected ([[http2]]); QUIC uses the same TLS 1.3 machinery ([[http3-quic]]).

### Comparison of TLS versions

| Version | Year | Status | Key points |
| --- | --- | --- | --- |
| SSL 3.0 | 1996 | Broken (POODLE) | Do not use |
| TLS 1.0 / 1.1 | 1999 / 2006 | Deprecated (RFC 8996) | CBC issues (BEAST), SHA-1 |
| TLS 1.2 | 2008 | Still common | 2-RTT handshake, many cipher choices (some weak), forward secrecy optional, secure when configured well |
| TLS 1.3 | 2018 | Current | 1-RTT, 0-RTT optional, mandatory AEAD and forward secrecy, encrypted certificate, smaller attack surface |

### Where TLS ends

TLS is often **terminated** at a load balancer or reverse proxy ([[proxies-load-balancers]]), which decrypts and forwards plain or re-encrypted HTTP. **TLS passthrough** forwards the encrypted stream by SNI without decrypting. **End-to-end** TLS between the client and the application keeps the proxy blind.

## Example

### Inspect a handshake with openssl

```bash
$ openssl s_client -connect example.com:443 -servername example.com -tls1_3 </dev/null 2>/dev/null | \
    grep -E "Protocol|Cipher|Server Temp Key|Verification|subject=|issuer="
New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384
Server Temp Key: X25519, 253 bits
Verification: OK
subject=CN = example.com
issuer=C = US, O = ..., CN = ...

# Try an old version: should fail on a well-configured server
$ openssl s_client -connect example.com:443 -tls1_1 </dev/null 2>&1 | grep -iE "alert|error"

# Show ALPN negotiation and session ticket
$ openssl s_client -connect example.com:443 -alpn h2 </dev/null 2>/dev/null | grep -E "ALPN|ticket"
ALPN protocol: h2
```

```bash
# curl verbose shows the same stages
$ curl -sv https://example.com -o /dev/null 2>&1 | grep -E "TLS|ALPN|subject|expire|SSL certificate"
* TLSv1.3 (OUT), TLS handshake, Client hello (1):
* TLSv1.3 (IN), TLS handshake, Server hello (2):
* TLSv1.3 (IN), TLS handshake, Certificate (11):
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519
```

### Python client with strict verification and a minimum version

```python
import socket, ssl

ctx = ssl.create_default_context()                    # loads system CAs, verifies hostname
ctx.minimum_version = ssl.TLSVersion.TLSv1_3          # refuse 1.2 and below
ctx.set_alpn_protocols(["h2", "http/1.1"])

with socket.create_connection(("example.com", 443)) as raw:
    with ctx.wrap_socket(raw, server_hostname="example.com") as tls:   # sets SNI and checks name
        print(tls.version(), tls.cipher(), tls.selected_alpn_protocol())
        # TLSv1.3 ('TLS_AES_256_GCM_SHA384', 'TLSv1.3', 256) h2
```

### Mutual TLS with openssl and curl

```bash
# Create a private CA and a client cert (lab use only)
$ openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
    -keyout ca.key -out ca.crt -subj "/CN=Lab CA" -days 30
$ openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
    -keyout client.key -out client.csr -subj "/CN=service-a"
$ openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out client.crt -days 7

# nginx server: require client certs signed by our CA
#   ssl_client_certificate /etc/ssl/ca.crt;  ssl_verify_client on;

# Client call presents its certificate
$ curl --cert client.crt --key client.key --cacert ca.crt https://api.internal.example/health
{"status":"ok"}
# Without --cert the server aborts the handshake: "alert certificate required"
```

### Nginx server configuration (Mozilla "modern" style)

```nginx
ssl_protocols TLSv1.3;                       # use "TLSv1.2 TLSv1.3" if old clients matter
ssl_prefer_server_ciphers off;               # let clients choose among good ciphers
ssl_session_tickets off;                     # or rotate ticket keys regularly
ssl_early_data off;                          # enable 0-RTT only after reviewing replay risk
add_header Strict-Transport-Security "max-age=63072000" always;   # HSTS
```

## Pitfalls

- **Disabling certificate verification** (`curl -k`, `verify=False`, `rejectUnauthorized: false`) in code that ships. It removes authentication, so a man-in-the-middle is trivial. Fix the trust store instead.
- **Forgetting hostname verification.** A valid chain for the wrong name is not authentication. Use libraries' defaults and pass `server_hostname`.
- **Enabling 0-RTT without replay protection**, letting POSTs or state-changing GETs repeat.
- **Never rotating session ticket keys**, which lets a stolen ticket key decrypt many past resumed sessions.
- **Assuming SNI is private.** Without ECH, the hostname leaks to any observer, as does the server IP.
- **Missing intermediate certificates** in the served chain: browsers sometimes repair it, but curl, Java and mobile clients fail. Serve the full chain.
- **Expired certificates** are a leading cause of outages; automate with ACME ([[certificates-pki]]) and monitor expiry.
- **Mixing up TLS termination and security boundaries.** Plain HTTP between proxy and backend inside a shared network exposes data; use re-encryption or mTLS where trust requires it.

> **Note:** TLS protects data in transit between two endpoints only. It does not stop a malicious or compromised server, protect data at rest, or hide traffic metadata such as IPs, packet sizes and timing.

## Revision questions

<details>
<summary>Walk through a TLS 1.3 handshake. Why does it take only one round trip?</summary>

The client's ClientHello already includes its ECDHE key share, so the server can reply with its ServerHello and key share, derive keys immediately, and send its encrypted certificate, signature and Finished in the same flight. The client verifies, sends Finished and can start sending application data right away. TLS 1.2 needed an extra round trip before keys existed.

</details>

<details>
<summary>What is forward secrecy and how does TLS 1.3 guarantee it?</summary>

Forward secrecy means that compromising a long-term key later cannot decrypt recorded past sessions. TLS 1.3 only supports ephemeral (EC)DHE for full handshakes, discards the per-session private values, and uses the long-term certificate key only for signatures, so session keys cannot be recomputed from it.

</details>

<details>
<summary>What are the risks of TLS 1.3 0-RTT early data and how do you mitigate them?</summary>

Early data is replayable because it is encrypted under a key derived from a previous session, and the server cannot cryptographically tell a replay from the original. Mitigate by allowing it only for idempotent requests, anti-replay storage or short ticket lifetimes, passing the `Early-Data` header to the app, and returning `425 Too Early` for unsafe requests.

</details>

<details>
<summary>What are SNI and ALPN, and what does ECH change?</summary>

SNI names the requested host in the ClientHello so a server with one IP can pick the right certificate; ALPN lists application protocols (h2, http/1.1) so they are negotiated within the handshake. SNI is visible in plaintext, so ECH encrypts the inner ClientHello with a key published via DNS to hide the hostname from observers.

</details>

<details>
<summary>What is mutual TLS and when would you use it?</summary>

In mTLS the server requests a client certificate and the client proves possession of its private key, so both parties are authenticated at the transport layer. It suits service-to-service traffic in zero-trust networks, device authentication and partner APIs, at the cost of issuing, rotating and revoking client certificates.

</details>

<details>
<summary>Why was RSA key exchange removed in TLS 1.3, and what replaced it?</summary>

With RSA key transport the session secret was encrypted to the server's long-term key, so a future key compromise decrypts all recorded traffic. TLS 1.3 uses only ephemeral Diffie-Hellman (ECDHE, optionally with a post-quantum hybrid) for key agreement, with certificates used only to sign.

</details>

## Related

- [[certificates-pki]] for chains, CAs, ACME and revocation
- [[tcp]] for the handshake that precedes TLS
- [[http2]] and [[http3-quic]] for protocols that rely on TLS 1.3 and ALPN
- [[http-evolution]] for how TLS costs shaped HTTP versions
- [[dns-deep-dive]] for HTTPS records and ECH key distribution
- [[proxies-load-balancers]] for TLS termination and passthrough
- [[network-security-attacks]] for MITM and downgrade attacks
- [[backend/web-security-cors-csp]] for HSTS and browser-side security
