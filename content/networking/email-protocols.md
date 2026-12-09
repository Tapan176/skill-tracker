---
title: "Email protocols: SMTP, IMAP, SPF, DKIM and DMARC"
summary: "How email travels: MUA, MSA, MTA, MDA, SMTP commands, MX records, IMAP vs POP3, STARTTLS and MTA-STS, and the deliverability stack of SPF, DKIM, DMARC, ARC and BIMI, with DNS record examples and debugging commands."
parent: null
order: 120
level: beginner
tags: [networking, email, smtp, dns, security]
updated: 2026-12-08
sources:
  - https://www.rfc-editor.org/rfc/rfc5321
  - https://www.rfc-editor.org/rfc/rfc9051
  - https://www.rfc-editor.org/rfc/rfc7208
  - https://www.rfc-editor.org/rfc/rfc6376
  - https://www.rfc-editor.org/rfc/rfc7489
  - https://support.google.com/a/answer/81126
---

## TL;DR

Email is a chain of servers that hand a message along using **SMTP**, find the destination through **MX records** in DNS, and store it until the recipient reads it with **IMAP** (or POP3). Because SMTP has no built-in sender authentication, receivers rely on three DNS-published policies: **SPF** (which servers may send for the domain), **DKIM** (a cryptographic signature on the message) and **DMARC** (what to do if both fail to align with the visible From domain).

## Core idea

### The cast of agents

| Abbreviation | Name | Job | Example |
| --- | --- | --- | --- |
| **MUA** | Mail User Agent | The client that composes and reads mail | Thunderbird, Gmail web, Apple Mail |
| **MSA** | Mail Submission Agent | Accepts mail from authenticated users (port 587 or 465) | Your provider's submission server |
| **MTA** | Mail Transfer Agent | Relays mail between servers (port 25) | Postfix, Exim, Exchange, Gmail's servers |
| **MDA** | Mail Delivery Agent | Writes the message into the mailbox | Dovecot LDA, procmail |
| **MRA / access server** | Retrieval | Lets the MUA read mail via IMAP/POP3 | Dovecot, Cyrus |

```mermaid
flowchart LR
  A["Alice's MUA"] -->|"SMTP submission 587"| MSA["Sender's MSA/MTA"]
  MSA -->|"DNS: MX lookup for bob's domain"| DNS[(DNS)]
  MSA -->|"SMTP relay 25"| MX["Recipient MX (MTA)"]
  MX --> MDA["MDA and mailbox"]
  MDA -->|"IMAP 993"| B["Bob's MUA"]
```

### SMTP: sending and relaying

**SMTP (Simple Mail Transfer Protocol, RFC 5321)** is a text protocol over TCP (see [[tcp]]). A session is a dialogue of commands and numeric replies:

- `EHLO client.example` greets and lists extensions (`STARTTLS`, `AUTH`, `SIZE`, `8BITMIME`, `SMTPUTF8`).
- `MAIL FROM:<sender>` sets the **envelope sender** (also called return-path or bounce address).
- `RCPT TO:<recipient>` adds an **envelope recipient** (repeat per recipient).
- `DATA` sends the message (headers, blank line, body) ending with a line containing only `.`.
- `QUIT` ends.

Replies: `2xx` success, `4xx` **temporary failure** (sender should retry later, used by greylisting and rate limiting), `5xx` **permanent failure** (bounce).

Envelope vs header is a key idea. The **envelope** (`MAIL FROM`, `RCPT TO`) is what servers use to route and bounce. The **message headers** (`From:`, `To:`, `Subject:`) are what the user sees. They can differ legitimately (mailing lists, Bcc) and maliciously (spoofing). SPF checks the envelope domain; DKIM signs headers; DMARC ties both to the visible `From:` domain.

Ports:

| Port | Name | Use | Security |
| --- | --- | --- | --- |
| 25 | SMTP | Server-to-server relay | Opportunistic **STARTTLS**; many ISPs block outbound 25 from residential and cloud IPs |
| 587 | Submission | Clients to their provider (RFC 6409) | STARTTLS required plus authentication |
| 465 | SMTPS (implicit TLS) | Submission over TLS from the first byte (re-standardised RFC 8314) | TLS from the start; preferred |
| 2525 | Alternative | Some providers' alternative submission | Varies |

**STARTTLS** upgrades a plaintext SMTP connection to [[tls]]. It is opportunistic between servers, so an on-path attacker can strip it (downgrade attack). **MTA-STS** (RFC 8461) and **DANE for SMTP** let a domain declare "always require valid TLS to my MX"; **TLS-RPT** reports failures.

### Finding the destination: MX records

To send to `bob@example.com` the sending MTA queries DNS for the **MX (mail exchanger)** records of `example.com`. Each has a **preference** number; lower is tried first. If there is no MX it falls back to the A/AAAA record. See [[dns-deep-dive]].

```text
example.com.  3600 IN MX 10 mx1.example.com.
example.com.  3600 IN MX 20 mx2.example.com.   ; backup
```

If the primary is down, mail is queued and retried (typically for 4 to 5 days) before it bounces. A **bounce** (DSN, delivery status notification) is sent to the envelope sender.

### Reading mail: IMAP, POP3 and others

| Protocol | Port | Model | Notes |
| --- | --- | --- | --- |
| **IMAP** (RFC 9051 for IMAP4rev2) | 143 (STARTTLS), 993 (TLS) | Mail stays on the server; clients sync folders, flags, search | Multi-device standard; IDLE command gives push-like notifications |
| **POP3** | 110, 995 (TLS) | Download (and usually delete) messages to one device | Simple, offline; poor for multiple devices |
| **JMAP** (RFC 8620/8621) | HTTPS | JSON over HTTP API for mail, with efficient sync and push | Modern IMAP replacement (Fastmail); good for mobile |
| **Proprietary** | HTTPS | Microsoft Graph, Exchange ActiveSync/EWS, Gmail API | Used by Outlook and Gmail clients |
| **Webmail** | HTTPS | Browser UI on the server | No protocol exposure to the user |

Authentication historically used passwords (`PLAIN`/`LOGIN` inside TLS). Large providers now require **OAuth 2.0** (XOAUTH2/OAUTHBEARER, see [[backend/oauth-oidc]]) or app-specific passwords for third-party clients.

### Message format

An email is headers plus body, defined in RFC 5322; **MIME** (RFC 2045 and others) adds attachments, HTML and non-ASCII text via `Content-Type`, `multipart/alternative` (text plus HTML) and encodings like Base64 and quoted-printable. Useful headers: `Received:` (one prepended per hop, read bottom to top to trace the path), `Message-ID`, `Reply-To`, `Authentication-Results` (the receiver's verdict on SPF/DKIM/DMARC), `List-Unsubscribe`.

### The authentication problem

SMTP lets anyone type any `MAIL FROM` and `From:`. Before authentication records existed, spoofing `ceo@yourbank.com` was trivial. Three DNS-based mechanisms evolved:

```mermaid
flowchart TD
  M["Incoming message"] --> S{"SPF: connecting IP allowed for envelope domain?"}
  M --> D{"DKIM: signature valid?"}
  S --> A{"DMARC: does an aligned check pass?"}
  D --> A
  A -->|"yes"| OK["Deliver"]
  A -->|"no"| P["Apply policy: none, quarantine, reject"]
```

### SPF (Sender Policy Framework, RFC 7208)

A TXT record listing which IPs or services may send mail using your domain in the envelope (`MAIL FROM`/`HELO`).

```text
example.com. IN TXT "v=spf1 ip4:203.0.113.0/24 include:_spf.google.com include:mailgun.org -all"
```

- **Mechanisms**: `ip4`, `ip6`, `a`, `mx`, `include:other.domain`, `exists`, `all`.
- **Qualifiers**: `+` pass (default), `-` hard fail, `~` soft fail, `?` neutral. End with `-all` (reject others) or `~all` (accept but mark).
- Limit: **at most 10 DNS lookups** (include, a, mx, exists, redirect) while evaluating, otherwise `permerror`. Flatten or use fewer vendors.
- Weakness: SPF breaks on **forwarding** (the forwarder's IP is not in your record) and only validates the envelope domain, not the visible From.

### DKIM (DomainKeys Identified Mail, RFC 6376)

The sending server signs selected headers and the body hash with a private key; the public key is published in DNS at `<selector>._domainkey.<domain>`. The signature is a `DKIM-Signature` header with fields `d=` (signing domain), `s=` (selector), `h=` (signed headers), `bh=` (body hash), `b=` (signature).

```text
selector1._domainkey.example.com. IN TXT "v=DKIM1; k=rsa; p=MIIBIjANBgkq...(public key)..."
```

Selectors let you **rotate keys** or use different keys per service. Use 2048-bit RSA (or Ed25519 where supported). DKIM survives forwarding but breaks if a mailing list modifies the subject or body. It proves a domain signed the message, but the signing domain (`d=`) need not match the visible From.

### DMARC (RFC 7489)

DMARC tells receivers what to do when the message fails **alignment**: SPF or DKIM must pass **and** the domain that passed must match (exactly in strict mode, same organizational domain in relaxed mode) the visible `From:` domain. This is what closes the spoofing gap.

```text
_dmarc.example.com. IN TXT "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@example.com; adkim=r; aspf=r"
```

| Tag | Meaning |
| --- | --- |
| `p` | Policy: `none` (monitor only), `quarantine` (spam folder), `reject` |
| `sp` | Policy for subdomains |
| `rua` | Address for daily aggregate (XML) reports |
| `ruf` | Forensic reports (rarely sent) |
| `adkim`, `aspf` | `r` relaxed or `s` strict alignment |
| `pct` | Percentage of failing mail the policy applies to (being phased out in DMARCbis drafts) |

A safe rollout: publish `p=none` with `rua`, read reports to find every legitimate sender (marketing platform, ticketing system, CRM), fix their SPF/DKIM, then move to `quarantine` and finally `reject`. Since February 2024, Google and Yahoo require bulk senders (over about 5,000 messages per day) to have SPF, DKIM and DMARC, a one-click unsubscribe and low spam rates; Microsoft Outlook consumer domains followed with similar rules in 2025.

### Related mechanisms

| Mechanism | What it does |
| --- | --- |
| **ARC** (Authenticated Received Chain, RFC 8617) | Lets forwarders and mailing lists preserve the original authentication results so DMARC can be trusted through forwarding |
| **BIMI** | Shows a brand logo next to authenticated mail; requires DMARC enforcement (and often a VMC/CMC certificate) |
| **MTA-STS and TLS-RPT** | Enforce and report TLS for inbound SMTP |
| **DANE (TLSA)** | DNSSEC-anchored TLS authentication for MX hosts |
| **rDNS / FCrDNS and HELO** | Sending IP should have a PTR record matching its hostname; many receivers reject mismatches |
| **IP and domain reputation, feedback loops** | Receivers score senders by complaints and spam traps; warm up new IPs gradually |
| **S/MIME and PGP** | End-to-end message encryption and signing (DKIM/TLS only protect transit and domain) |
| **Greylisting** | Temporary `4xx` for unknown senders; legitimate MTAs retry, many spambots do not |

## Explained simply

Email is like physical post with many sorting offices. You hand the letter to your local post office (submission). It looks up the destination's address book (MX record) to find the right sorting office and passes it along (SMTP relay). The destination office places it into the recipient's pigeonhole (mailbox), and the recipient comes to collect or check it from any device (IMAP). The problem: anyone can write any return address on the envelope. SPF is the list of vehicles your company has registered as official couriers. DKIM is a tamper-evident wax seal made with a stamp only your company owns. DMARC is a note to the sorting office saying "if neither the courier nor the seal checks out, throw the letter away and send me a report."

## Example

### A raw SMTP conversation

```bash
# Submission with implicit TLS; credentials come from env vars, never typed into history
openssl s_client -quiet -connect smtp.example.com:465
# 220 smtp.example.com ESMTP ready
EHLO client.example
# 250-smtp.example.com
# 250-AUTH PLAIN LOGIN
# 250 SIZE 35882577
AUTH PLAIN <base64 of \0$SMTP_USER\0$SMTP_PASSWORD>   # shown as a placeholder
# 235 2.7.0 Authentication successful
MAIL FROM:<alice@example.com>
# 250 2.1.0 Ok
RCPT TO:<bob@example.org>
# 250 2.1.5 Ok
DATA
# 354 End data with <CR><LF>.<CR><LF>
From: Alice <alice@example.com>
To: Bob <bob@example.org>
Subject: Hello
Date: Tue, 08 Dec 2026 10:00:00 +0000

Hi Bob.
.
# 250 2.0.0 Ok: queued as 4F3A21
QUIT
```

### Look up and verify the records

```bash
dig +short MX example.com
# 10 mx1.example.com.
# 20 mx2.example.com.

dig +short TXT example.com | grep spf1
# "v=spf1 include:_spf.google.com -all"

dig +short TXT selector1._domainkey.example.com
# "v=DKIM1; k=rsa; p=MIIBIjANBg..."

dig +short TXT _dmarc.example.com
# "v=DMARC1; p=reject; rua=mailto:dmarc@example.com"
```

Check what a receiver concluded by opening a delivered message's raw source and reading `Authentication-Results`:

```text
Authentication-Results: mx.google.com;
  spf=pass smtp.mailfrom=example.com;
  dkim=pass header.d=example.com header.s=selector1;
  dmarc=pass (p=REJECT) header.from=example.com
```

### Send mail from code (Python, using environment variables)

```python
import os, smtplib
from email.message import EmailMessage

msg = EmailMessage()
msg["From"] = "alerts@example.com"
msg["To"] = "bob@example.org"
msg["Subject"] = "Deploy finished"
msg.set_content("Build 42 succeeded.")

with smtplib.SMTP_SSL(os.environ["SMTP_HOST"], 465) as s:   # implicit TLS
    s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
    s.send_message(msg)   # the library issues MAIL FROM / RCPT TO / DATA
```

In production prefer a transactional provider's API or a dedicated sending domain so that marketing issues do not hurt transactional mail.

## Pitfalls

- **SPF with too many includes** exceeds 10 lookups and silently becomes `permerror`, so SPF fails for everyone. Audit with an SPF checker and flatten carefully.
- **Multiple SPF records** on one domain are invalid; merge them into a single TXT record.
- **Jumping straight to `p=reject`** blocks legitimate senders you forgot (invoicing tool, HR system). Start at `p=none` and read reports.
- **DKIM key left at 512/1024 bits or never rotated**; use 2048-bit and rotate selectors yearly.
- **Misalignment**: a third-party sends with its own `d=` and bounce domain, so DMARC fails even though SPF and DKIM "pass". Configure custom domains (CNAME-based DKIM and return-path) with each provider.
- **Using port 25 from a laptop or cloud VM** is blocked by many networks; use submission (587/465) with authentication.
- **Open relays** (accepting mail for anyone) get blacklisted within hours. Require authentication for relaying.
- **Mailing lists and forwarders** break SPF and sometimes DKIM; rely on ARC and DKIM, and test with real lists.

> **Note:** Passing SPF/DKIM/DMARC does not mean the message is trustworthy; scammers happily set up valid records for look-alike domains. These records prove the domain's owner authorized the mail, nothing more.

## Revision questions

<details>
<summary>Trace an email from alice@a.com to bob@b.com through the system.</summary>

Alice's MUA submits to her provider's MSA over SMTP (587/465) with authentication. The provider's MTA looks up the MX records of `b.com` in DNS, connects to the preferred MX on port 25, optionally upgrades with STARTTLS, and transfers the message using `MAIL FROM`/`RCPT TO`/`DATA`. The receiving MTA checks SPF, DKIM and DMARC, hands the message to the MDA which stores it in Bob's mailbox, and Bob's MUA reads it via IMAP, JMAP or webmail.

</details>

<details>
<summary>What is the difference between the envelope sender and the From header, and why does it matter for DMARC?</summary>

The envelope sender (`MAIL FROM`) is used for routing and bounces, and is what SPF checks; the `From:` header is what the user sees. They can differ. DMARC requires that the domain authenticated by SPF or DKIM aligns with the visible `From:` domain, so an attacker cannot pass SPF with their own domain while displaying yours.

</details>

<details>
<summary>How do SPF, DKIM and DMARC each work and what are their weaknesses?</summary>

SPF lists authorized sending IPs for the envelope domain in DNS but breaks on forwarding and has a 10-lookup limit. DKIM signs headers and body with a private key and publishes the public key at a selector in DNS; it survives forwarding but breaks if content is modified and does not itself tie to the From domain. DMARC requires an aligned SPF or DKIM pass and sets a policy (none/quarantine/reject) plus reporting, but it needs correct setup of all senders.

</details>

<details>
<summary>IMAP vs POP3: when would you use which?</summary>

IMAP keeps messages and state (read flags, folders) on the server and syncs multiple devices, so it is the default today. POP3 downloads messages to a single client, often deleting them from the server, which suits a single offline device but loses cross-device consistency. JMAP is a modern HTTP/JSON alternative.

</details>

<details>
<summary>What is STARTTLS and why is it considered weaker than implicit TLS?</summary>

STARTTLS begins in plaintext and upgrades the connection when both sides agree. An active attacker can strip the STARTTLS capability, forcing plaintext if the sender is opportunistic. Implicit TLS (port 465, 993) encrypts from the first byte, and MTA-STS or DANE let recipients require TLS between servers.

</details>

<details>
<summary>Your company's marketing emails land in spam after switching providers. What do you check?</summary>

Look at the `Authentication-Results` header for SPF/DKIM/DMARC results and alignment; make sure the new provider's SPF include and DKIM CNAMEs are published and the SPF limit is not exceeded; check DMARC reports; verify rDNS/PTR and IP or domain reputation (Google Postmaster Tools), list hygiene, unsubscribe headers, spam complaint rate, and warm up new sending IPs slowly.

</details>

## Related

- [[dns-deep-dive]] for MX, TXT and PTR records and how resolution works
- [[tls]] for what STARTTLS and implicit TLS negotiate
- [[certificates-pki]] for certificates on mail servers and MTA-STS
- [[network-debugging]] for `dig`, `openssl s_client` and `nc` to test mail servers
- [[sockets-and-ports]] for the standard mail ports and port blocking
- [[network-security-attacks]] for spoofing and downgrade attacks
- [[backend/oauth-oidc]] for OAuth-based mail client authentication
