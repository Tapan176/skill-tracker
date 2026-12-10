---
title: "SSH and TLS"
summary: "Secure remote access and secure transport: SSH keys, config files, agent forwarding, tunnels and hardening, then the TLS handshake, certificates and CAs, Let's Encrypt with certbot, and everyday openssl commands."
parent: networking-basics
order: 10
level: intermediate
tags: [devops, networking, ssh, tls, security, certificates]
updated: 2026-12-09
sources:
  - https://www.openssh.com/manual.html
  - https://man.openbsd.org/ssh_config
  - https://man.openbsd.org/sshd_config
  - https://datatracker.ietf.org/doc/html/rfc8446
  - https://letsencrypt.org/docs/
  - https://eff-certbot.readthedocs.io/en/stable/
  - https://docs.openssl.org/master/man1/openssl/
---

## TL;DR

**SSH** gives you an encrypted shell and file transfer on remote machines, logging in with a **key pair** instead of a password. **TLS** is the encryption layer behind HTTPS: the server proves its identity with a **certificate** signed by a trusted **certificate authority**, then both sides agree on keys. Learn the same ideas once (public/private keys, trust, fingerprints) and you understand both. In practice: use Ed25519 keys, a `~/.ssh/config`, jump hosts and tunnels, disable password login, and automate certificates with Let's Encrypt and certbot.

## Explained simply

### The problem, before any jargon

Every message you send to a server crosses networks you do not control: café Wi-Fi, your provider, routers in other countries. Anyone along that path could read it, change it, or pretend to be the server. Two questions follow. How do you keep the conversation secret? And how do you know you are really talking to your server, not an impostor in the middle (a **man-in-the-middle**, or MITM, attack)?

Passwords make this worse: they can be guessed, phished or sniffed. **SSH** (for logging into remote machines) and **TLS** (the "S" in HTTPS) both answer these questions with the same toolkit. Learn the toolkit once and both make sense.

### The picture to keep in your head

Think of a padlock and its key, with a twist.

- **A key pair.** You own a **private key** that never leaves your hands, and a matching **public key** you can hand out to anyone. They are created together by **asymmetric cryptography**: what one does, only the other can check.
- **Proving who you are: signing.** Someone sends you a random puzzle. You solve it with your private key (you **sign** it). Anyone holding your public key can confirm the answer came from you, yet nobody learns your private key. This is how SSH logs you in without a password.
- **Agreeing on a secret: key exchange.** Two parties can each mix a private ingredient with a public one and arrive at the same shared secret, even if an eavesdropper sees every public ingredient. That shared secret becomes a fast **symmetric key** (one key both sides use) that encrypts the actual traffic.
- **Checking the other side: fingerprints and certificates.** A **fingerprint** is a short hash of a public key, easy to compare by eye. SSH asks you to trust the server's fingerprint once. TLS instead uses a **certificate**: a document saying "this public key belongs to example.com", signed by a **certificate authority** (a **CA**), an organisation your browser already trusts. It is like a passport, trusted because a government signed it.

Where the analogy breaks: real keys are just numbers in files, so "never leaves your hands" means file permissions, passphrases and backups, not a pocket.

### Step by step: your first key-based SSH login

1. **Make a key pair.** `ssh-keygen -t ed25519 -C "dec2026-laptop"`. You get `~/.ssh/id_ed25519` (private, permissions `600`) and `~/.ssh/id_ed25519.pub` (public). **Ed25519** is the recommended key type: short, fast and strong. A **passphrase** encrypts the private key on disk.
2. **Give the server your public key.** `ssh-copy-id deploy@203.0.113.10` uses your password one last time to append the public key to the server's `~/.ssh/authorized_keys`.
3. **Connect.** `ssh deploy@203.0.113.10`. SSH runs on TCP port 22. The server proves its identity first, by showing its **host key** fingerprint.
4. **Trust it once.** On the first visit you are asked whether the fingerprint is right. Yes stores it in `~/.ssh/known_hosts`. On every later visit, a different key triggers "REMOTE HOST IDENTIFICATION HAS CHANGED": either the server was rebuilt or someone is impersonating it.
5. **The client proves its identity.** The server sends a challenge; your client signs it with the private key; the server checks the signature with the public key in `authorized_keys`. You are in, and no password crossed the network.
6. **Stop typing the passphrase.** An **ssh-agent** keeps the unlocked key in memory: `ssh-add ~/.ssh/id_ed25519`.
7. **Turn off passwords on the server.** In `sshd_config` set `PasswordAuthentication no` and `PermitRootLogin no`, check with `sudo sshd -t`, reload, and test a new login in a second terminal before closing the first.

| Step | Who proves what | Stored where |
| --- | --- | --- |
| 3 to 4 | Server proves it holds its host key | `known_hosts` on your laptop |
| 5 | You prove you hold your private key | `authorized_keys` on the server |

### Reaching machines you cannot see directly

Private servers usually accept SSH only from one hardened machine facing the internet, the **bastion** (or jump host). `ssh -J bastion.example.com app1` connects to the bastion and runs a second encrypted session through it, so your private key stays on your laptop.

SSH can also carry other traffic inside its encrypted pipe, called **port forwarding** or a **tunnel**. `ssh -L 5433:db.internal:5432 bastion` opens port 5433 on your laptop; anything you send there comes out at the private database on port 5432. A `~/.ssh/config` file saves all of this under short names, so `ssh web1` replaces a long command line.

### How a TLS connection starts

When your browser opens `https://example.com`, it runs a **handshake** (TLS 1.3 needs one round trip):

1. The browser says which encryption methods it supports, sends its half of the key exchange, and names the site it wants (**SNI**, so one IP address can host many sites).
2. The server sends its half of the key exchange, its certificate, and a signature proving it holds the matching private key.
3. The browser checks three things: the name in the certificate (its **Subject Alternative Name** field) matches `example.com`, today is between the "not before" and "not after" dates, and the signature traces back through **intermediate CAs** to a **root CA** in its built-in **trust store**.
4. Both sides now hold the same fresh session keys, and the HTTP traffic flows encrypted. Because the keys are new for each connection, a later leak of the server's private key cannot decrypt old recordings (**forward secrecy**).

The server must send its own certificate plus the intermediates (the **chain**, usually `fullchain.pem`). Missing intermediates is a classic cause of "works in my browser, fails in curl".

### Why certificates are renewed automatically

Certificates expire on purpose. **Let's Encrypt** is a free CA that issues 90-day certificates using the **ACME** protocol: your server proves it controls the domain, either by serving a token over HTTP (**HTTP-01**) or by publishing a DNS record (**DNS-01**, needed for wildcards like `*.example.com`). **certbot** is the usual tool: it obtains the certificate and renews it when 30 days are left, so in practice about every 60 days. As of December 2026, the industry is moving to much shorter lifetimes (a maximum of 47 days by 2029 for public certificates), so manual renewal is not an option.

### How you will use this

- Setting up a new server: create an Ed25519 key, copy it over, disable password login.
- "REMOTE HOST IDENTIFICATION HAS CHANGED": find out why before deleting the old line from `known_hosts`.
- Reaching a private database from your laptop: an SSH local tunnel through the bastion.
- Putting a site on HTTPS: certbot with Let's Encrypt, and check the renewal timer exists.
- A browser or `curl` rejects a certificate: inspect it with `openssl s_client -connect host:443 -servername host` and look at names, dates and the chain.
- Monitoring: `openssl x509 -checkend 2592000 -noout -in cert.pem` fails if the certificate expires within 30 days.

## Core idea

### Public-key cryptography in one page

Both protocols rest on **asymmetric cryptography**: a **key pair** consists of a **private key** you never share and a **public key** you hand out freely. Two uses matter:

- **Signing and authentication**: you sign data with the private key; anyone with the public key can verify the signature, proving you hold the private key without revealing it.
- **Key exchange**: two parties derive a shared secret over an untrusted network (modern protocols use **Diffie-Hellman** style exchanges, usually on elliptic curves). That shared secret becomes a fast **symmetric key** that encrypts the actual traffic.

A **fingerprint** is a short hash of a public key, convenient to compare by eye. A **man-in-the-middle** (MITM) attack is someone intercepting traffic while pretending to be the other side; both SSH (known hosts) and TLS (certificates) exist mainly to defeat it.

### SSH basics

**SSH** (Secure Shell) is a protocol on **TCP port 22**. The server runs `sshd`; the client is `ssh`. A session has two authentication directions:

1. **Server authentication.** On first connect, the client shows the server's **host key** fingerprint and asks you to trust it. If you accept, it is stored in `~/.ssh/known_hosts`. On later connections, a changed key triggers the loud "REMOTE HOST IDENTIFICATION HAS CHANGED" warning, which may mean a rebuilt server or a MITM attack.
2. **Client authentication.** Usually by **public key**: you place your public key in the server's `~/.ssh/authorized_keys`. The server sends a challenge, and your client signs it with the private key. Password authentication also exists but is weaker and brute-forceable.

Create a key with `ssh-keygen -t ed25519 -C "you@laptop"`. **Ed25519** is the recommended default: short keys, fast, strong. RSA (`-t rsa -b 4096`) remains for legacy compatibility. Protect the private key with a **passphrase**. This produces `~/.ssh/id_ed25519` (private, permissions must be `600`) and `~/.ssh/id_ed25519.pub` (public). Copy the public key with `ssh-copy-id user@host`, which appends it to `authorized_keys`. The `~/.ssh` directory must be `700`, otherwise `sshd` silently ignores the keys (`StrictModes`).

An **ssh-agent** is a background process that holds decrypted private keys in memory, so you type the passphrase once: `eval "$(ssh-agent -s)"; ssh-add ~/.ssh/id_ed25519`. Desktop environments and macOS usually start one for you. `ssh-add -l` lists loaded keys.

Hardware-backed keys (FIDO2 security keys) use `ssh-keygen -t ed25519-sk`, so the private key never leaves the device. OpenSSH also supports **SSH certificates**, where a CA signs user and host keys, removing the need to distribute `authorized_keys` and `known_hosts` entries on large fleets.

### The client config file

`~/.ssh/config` stores per-host settings, so `ssh web1` replaces a long command line.

```text
Host web1
    HostName 203.0.113.10
    User deploy
    Port 2222
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
```

Useful directives: `ProxyJump` (go through a bastion), `ServerAliveInterval 30` (keepalives so idle connections survive NAT), `ControlMaster auto` with `ControlPath` and `ControlPersist 10m` (reuse one TCP connection for many sessions, making repeated `ssh` and `scp` instant), `AddKeysToAgent yes`, and wildcards (`Host *.prod.example.com`). Settings are applied first-match-wins, so put specific hosts above `Host *`.

### Jump hosts and agent forwarding

A **bastion host** (jump host) is the one hardened machine exposed to the internet; private servers accept SSH only from it. `ssh -J bastion.example.com app1` (or `ProxyJump bastion` in config) opens a connection to the bastion and tunnels a second SSH session through it. The key stays on your laptop, and the bastion never sees your private key or decrypted traffic.

**Agent forwarding** (`ssh -A` or `ForwardAgent yes`) makes your local agent available on the remote host, so you can `git pull` from there or hop onward without copying keys. The risk: anyone with root on that remote machine can use your forwarded agent socket while you are connected. Prefer `ProxyJump` for hops, and enable forwarding only to hosts you fully trust.

### Tunnels and port forwarding

SSH can carry other TCP traffic inside its encrypted channel:

| Type | Flag | Meaning | Example use |
| --- | --- | --- | --- |
| **Local** | `-L [bind:]lport:rhost:rport` | Listen on your machine, forward to `rhost:rport` as seen from the server | Reach a private database from your laptop |
| **Remote** | `-R rport:lhost:lport` | Listen on the server, forward back to your side | Expose a local dev web app temporarily |
| **Dynamic** | `-D lport` | Local SOCKS5 proxy, destination chosen per connection | Browse as if from the remote network |

Add `-N` (no remote command) and `-f` (background) for tunnel-only sessions. By default forwards bind to `localhost` only, which is the safe choice; binding to `0.0.0.0` exposes the tunnel to your whole network. The server must allow it (`AllowTcpForwarding`, `GatewayPorts` for remote binds).

```mermaid
flowchart LR
    L["Laptop<br/>localhost:5433"] -->|"encrypted SSH"| B["Bastion<br/>bastion.example.com"]
    B -->|"plain TCP, private net"| D["Postgres<br/>db.internal:5432"]
```

### Hardening sshd

Edit `/etc/ssh/sshd_config` (or a drop-in file in `/etc/ssh/sshd_config.d/`, which OpenSSH reads first-match-wins, so name it like `00-hardening.conf` to override distro defaults):

```text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers deploy alice
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
```

Validate with `sudo sshd -t`, keep your current session open, apply with `sudo systemctl reload ssh` (the unit is `ssh` on Debian/Ubuntu and `sshd` on RHEL-family), then test a new login in a second terminal before closing the first. Additional layers: a firewall limiting port 22 to known sources, **fail2ban** or similar to ban repeated failures, keeping OpenSSH updated (OpenSSH 10.0 from April 2025 made a hybrid post-quantum key exchange the default, and legacy DSA keys are disabled), and rotating or revoking keys of departed staff. Moving the port reduces log noise but is not a security control.

### TLS: what it provides

**TLS** (Transport Layer Security) wraps TCP so that the connection is **confidential** (encrypted), has **integrity** (tampering is detected), and **authenticates** the server (and optionally the client). **HTTPS** is HTTP over TLS, on port 443. The current version is **TLS 1.3** (RFC 8446, 2018); TLS 1.2 is still widely used; TLS 1.0 and 1.1 are deprecated and SSL 2/3 are broken. People still say "SSL certificate", but the protocol is TLS.

### The TLS 1.3 handshake

The **handshake** is the negotiation at the start of a connection. In TLS 1.3 it takes one round trip:

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: ClientHello, supported ciphers, key share, SNI
    S->>C: ServerHello, key share
    S->>C: Certificate and signature, Finished
    Note over C: Verify chain, hostname and validity
    C->>S: Finished
    C->>S: Encrypted HTTP request
    S->>C: Encrypted HTTP response
```

Steps in words: the client announces the versions and **cipher suites** it supports, a **key share** for the key exchange, and the **SNI** (Server Name Indication, the hostname it wants, so one IP can host many sites). The server picks parameters, replies with its own key share, and from that point everything is encrypted. It then sends its **certificate** and a signature proving it holds the private key. The client verifies the certificate, and both sides derive the same session keys. Each connection uses fresh ephemeral keys, which gives **forward secrecy**: a future leak of the server's private key does not decrypt recorded old traffic. **mTLS** (mutual TLS) adds a client certificate for service-to-service authentication.

### Certificates and CAs

A **certificate** (X.509) binds a **public key** to an identity: names in the **Subject Alternative Name** (SAN) field such as `example.com` and `*.example.com`, a validity period (**not before** and **not after** dates), the issuer, and the issuer's signature. The browser matches the SAN against the hostname you typed; the legacy Common Name is ignored.

A **certificate authority** (CA) is an organisation trusted to sign certificates after verifying that the requester controls the name. Operating systems and browsers ship a **trust store** of **root CAs**. Roots rarely sign servers directly; they sign **intermediate CAs**, which sign **leaf** (server) certificates. The server must send the leaf plus the intermediates (the **chain**, often a `fullchain.pem`), and the client builds a path to a root it trusts. A **self-signed** certificate is its own issuer, so nobody trusts it unless you add it to a trust store, which is fine for local development and internal PKI.

Certificates can be revoked through CRLs and OCSP, but revocation is unreliable in practice (Let's Encrypt ended OCSP support in 2025), so the industry trend is toward short lifetimes. The CA/Browser Forum has approved a schedule that reduces maximum public certificate validity in steps, down to 47 days by 2029. Automation is therefore not optional.

### Let's Encrypt, ACME and certbot

**Let's Encrypt** is a free, automated, nonprofit public CA. It uses the **ACME** protocol (RFC 8555): a client proves control of a domain by completing a **challenge**, then the CA issues a certificate.

- **HTTP-01**: the client serves a token at `http://<domain>/.well-known/acme-challenge/<token>` on port 80. Simple, but does not support wildcards and needs the server reachable from the internet.
- **DNS-01**: the client publishes a `_acme-challenge.<domain>` TXT record. Required for **wildcard** certificates (`*.example.com`) and works for servers that are not public, but needs DNS API access.
- **TLS-ALPN-01**: proves control on port 443 only; rarely used by hand.

**certbot** is the standard ACME client from the EFF. Common commands: `certbot --nginx -d example.com -d www.example.com` (obtain and edit the nginx config), `certbot certonly --webroot -w /var/www/html -d example.com` (obtain only), `certbot certonly --standalone` (certbot runs a temporary web server on port 80), `certbot renew` (renew any certificate close to expiry, run by a systemd timer or cron installed by the package), `certbot certificates` (list), and `--dry-run` (test renewal against the staging CA). Files land in `/etc/letsencrypt/live/<name>/`: `fullchain.pem` (leaf plus intermediates) and `privkey.pem`. Those are symlinks into `archive/`, so always point services at the `live/` paths. Lifetimes are 90 days by default; Let's Encrypt has announced a move to shorter lifetimes and opt-in 6-day certificates, so renew automatically, and renew early (certbot renews at 30 days left).

Alternatives to certbot include `acme.sh`, `lego`, Caddy (automatic HTTPS built in), Traefik, and cert-manager in Kubernetes.

### openssl: the Swiss army knife

`openssl` creates keys and certificates and inspects what servers present:

- `openssl genpkey -algorithm ED25519 -out key.pem` or `openssl genrsa -out key.pem 4096` creates a private key.
- `openssl req -new -key key.pem -out req.csr -subj "/CN=example.com"` creates a **CSR** (certificate signing request) to send to a CA.
- `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"` creates a self-signed certificate in one step.
- `openssl x509 -in cert.pem -noout -text` shows everything; `-subject -issuer -dates -fingerprint -ext subjectAltName` show selected fields.
- `openssl s_client -connect example.com:443 -servername example.com` opens a TLS connection and prints the chain; `-showcerts` dumps every certificate.
- `openssl x509 -checkend 2592000 -noout -in cert.pem` exits non-zero if the certificate expires within 30 days (a monitoring one-liner).
- `openssl verify -CAfile ca.pem cert.pem` validates a chain.

## Example

### Example 1: SSH key, config, and a jump host

```bash
# 1) create a key with a passphrase prompt; -C is just a label
ssh-keygen -t ed25519 -C "dec2026-laptop" -f ~/.ssh/id_ed25519

# 2) install the public key on the server (uses password auth one last time)
ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@203.0.113.10

# 3) write a config with a bastion and a private app server
cat >> ~/.ssh/config <<'EOF'
Host bastion
    HostName 203.0.113.10
    User deploy
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ServerAliveInterval 30

Host app1
    HostName 10.0.1.25            # private IP, reachable only from the bastion
    User deploy
    ProxyJump bastion             # ssh to bastion first, then onward
    ControlMaster auto
    ControlPath ~/.ssh/cm-%r@%h:%p
    ControlPersist 10m            # keep the connection warm for 10 minutes
EOF
chmod 600 ~/.ssh/config

# 4) connect in one command and prove which machine you are on
ssh app1 'hostname; whoami'
ssh -G app1 | grep -E '^(hostname|user|proxyjump) '   # show the effective config
```

Expected output:

```text
Your identification has been saved in /home/you/.ssh/id_ed25519
Number of key(s) added: 1
app1-prod
deploy
hostname 10.0.1.25
user deploy
proxyjump bastion
```

### Example 2: tunnels to a private database and a SOCKS proxy

```bash
# Local forward: your port 5433 -> bastion -> db.internal:5432.
# -N no remote command, -f go to background, -L the forward spec.
ssh -N -f -L 5433:db.internal:5432 bastion

# The database now looks local; psql connects to the tunnel's entrance
psql -h 127.0.0.1 -p 5433 -U appuser -d appdb -c 'select version();'

# Which process owns the tunnel? Kill it when done.
ss -ltnp | grep 5433
pkill -f 'ssh -N -f -L 5433'

# Dynamic forward: a SOCKS5 proxy on localhost:1080
ssh -N -f -D 1080 bastion
curl --proxy socks5h://127.0.0.1:1080 https://ifconfig.me   # prints the bastion's public IP, not yours
```

Expected output (abridged):

```text
                         version
----------------------------------------------------------
 PostgreSQL 17.2 on x86_64-pc-linux-gnu, compiled by gcc ...
LISTEN 0 128 127.0.0.1:5433 0.0.0.0:* users:(("ssh",pid=2311,fd=5))
203.0.113.10
```

`socks5h` (with the `h`) makes the proxy resolve DNS names, which is what you want when the names exist only on the remote network.

### Example 3: inspect a certificate, make a self-signed one, and issue a real one

```bash
# 1) what does a live server present? Pull the leaf cert and print key fields
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName

# 2) days until expiry: exit code 0 if still valid 30 days from now
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -checkend 2592000 && echo "OK for 30+ days"

# 3) self-signed cert for local development (valid 1 year)
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout dev.key -out dev.crt \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
openssl x509 -in dev.crt -noout -subject -issuer   # subject equals issuer: self-signed

# 4) a real, trusted cert with certbot (needs a public DNS name pointing here and port 80 open)
sudo certbot certonly --standalone -d app.example.com --dry-run   # test against staging first
sudo certbot certonly --standalone -d app.example.com             # the real thing
sudo certbot certificates                                         # expiry and paths
sudo certbot renew --dry-run                                      # prove auto-renewal works
```

Expected output (abridged, dates vary):

```text
subject=CN = example.com
issuer=C = US, O = Let's Encrypt, CN = E7
notBefore=Nov 20 02:11:09 2026 GMT
notAfter=Feb 18 02:11:08 2027 GMT
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:www.example.com
Certificate will not expire
OK for 30+ days
subject=CN = localhost
issuer=CN = localhost
Found the following certs:
  Certificate Name: app.example.com
    Domains: app.example.com
    Expiry Date: 2027-03-08 09:12:44+00:00 (VALID: 89 days)
    Certificate Path: /etc/letsencrypt/live/app.example.com/fullchain.pem
    Private Key Path: /etc/letsencrypt/live/app.example.com/privkey.pem
Congratulations, all simulated renewals succeeded
```

Point your web server (see [[nginx-load-balancing]]) at `fullchain.pem` and `privkey.pem`, and add a deploy hook such as `--deploy-hook "systemctl reload nginx"` so renewed certificates are picked up.

## Pitfalls

- **Wrong file permissions on `~/.ssh`.** `sshd` and `ssh` refuse keys when the directory, `authorized_keys` or the private key are group- or world-writable or readable. Use `chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys ~/.ssh/id_*`, and check `/var/log/auth.log` or `journalctl -u ssh` for the exact reason.
- **Locking yourself out while hardening.** Disabling passwords before your key works, or a typo in `sshd_config`, strands you. Run `sshd -t`, keep the existing session open, and test a second login before disconnecting.
- **Agent forwarding to untrusted hosts.** Root on the remote can hijack your forwarded agent. Use `ProxyJump` for hops, and limit `ForwardAgent yes` to specific `Host` blocks.
- **Blindly accepting changed host keys.** Deleting a known_hosts line to "make the error go away" removes the MITM protection. Verify the new fingerprint through another channel (cloud console output, your provisioning tool) first.
- **Serving only the leaf certificate.** Some clients (Android, `curl`, Java) fail with "unable to get local issuer certificate" when the intermediates are missing. Configure `fullchain.pem`, not `cert.pem`, and test with `openssl s_client -connect host:443 -servername host`.
- **Letting certificates expire.** Renewal that never runs is the classic outage. Verify `systemctl list-timers | grep certbot`, run `certbot renew --dry-run`, and alert on `openssl x509 -checkend` or a monitoring probe at 21 days left. Remember renewed files only take effect after the server reloads.
- **Hitting Let's Encrypt rate limits.** Repeated failed attempts or re-issuing for the same names quickly can block you for a week. Test with `--dry-run` or `--staging`, which use a separate CA with generous limits.
- **Committing private keys.** A key in Git is compromised even after deletion from history. Keep `.pem` and `id_*` out of repos, and see [[secrets-management]].

> **Note:** A private key and its certificate are a matched pair. If you suspect a private key leaked, getting a new certificate for the same key does nothing. Generate a fresh key, issue a new certificate, deploy it, and revoke the old one.

## Revision questions

<details>
<summary>How does SSH public-key authentication prove who you are without sending your private key?</summary>

The server looks up your public key in `authorized_keys`, sends a challenge, and your client signs it with the private key. The server verifies the signature with the public key, which proves possession of the private key. The private key never leaves your machine.

</details>

<details>
<summary>What is the difference between `ssh -L`, `-R` and `-D`?</summary>

`-L` is a local forward: a port on your machine leads to a host and port reachable from the server. `-R` is a remote forward: a port on the server leads back to a host and port reachable from your machine. `-D` creates a local SOCKS proxy that forwards each connection to any destination through the server.

</details>

<details>
<summary>Why is `ProxyJump` generally safer than agent forwarding for reaching a private host through a bastion?</summary>

With `ProxyJump` your client makes the second SSH connection end to end through the bastion, so the bastion only relays encrypted bytes and never gets access to your agent. With agent forwarding, anyone with root on the bastion can use your agent socket to authenticate as you while you are connected.

</details>

<details>
<summary>Describe what happens in a TLS 1.3 handshake and what the certificate is used for.</summary>

The client sends supported ciphers, a key share and the SNI hostname. The server replies with its key share, so both derive shared keys, then sends its certificate and a signature made with its private key. The client validates the chain to a trusted root, the hostname against the SAN, and the validity dates; the certificate binds the public key to the domain so the client knows it is talking to the real server. Traffic after that is encrypted with ephemeral keys, giving forward secrecy.

</details>

<details>
<summary>Why does a server need to send intermediate certificates, and how do you check it did?</summary>

Clients trust root CAs in their trust store, but leaf certificates are signed by intermediates. The server must send the leaf plus intermediates (`fullchain.pem`) so the client can build a path to a root. Check with `openssl s_client -connect host:443 -servername host -showcerts` and look for a chain verification result or missing issuer errors.

</details>

<details>
<summary>When must you use the DNS-01 challenge rather than HTTP-01 with Let's Encrypt?</summary>

For wildcard certificates such as `*.example.com`, and for servers that cannot be reached from the public internet on port 80. DNS-01 proves control by creating a TXT record at `_acme-challenge.<domain>`, so it needs DNS provider API credentials to automate.

</details>

## Related

- [[networking-basics]] for the TCP, DNS and HTTP concepts under SSH and TLS
- [[nginx-load-balancing]] for terminating TLS and serving traffic with the certificates you obtain
- [[secrets-management]] for where private keys and tokens should live
- [[linux-processes-systemd]] for running sshd, certbot timers and tunnels as managed services
- [[security-devsecops]] for the wider security practice SSH hardening belongs to
