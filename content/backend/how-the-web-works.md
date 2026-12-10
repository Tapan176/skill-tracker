---
title: "How the web works"
summary: "What really happens when you type a URL: DNS resolution, IP routing, TCP and QUIC connections, the TLS handshake, the HTTP request and response, and how the browser turns bytes into a page."
parent: null
order: 10
level: beginner
tags: [backend]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview
  - https://www.cloudflare.com/learning/dns/what-is-dns/
  - https://www.rfc-editor.org/rfc/rfc9110
  - https://www.rfc-editor.org/rfc/rfc8446
  - https://www.rfc-editor.org/rfc/rfc9000
  - https://www.rfc-editor.org/rfc/rfc9293
---

## TL;DR

When you type `https://example.com/page` and press Enter, your computer first asks **DNS** for the server's IP address, then opens a **TCP** (or, for HTTP/3, **QUIC**) connection to it, sets up encryption with **TLS**, and finally sends an **HTTP request**. The server replies with an **HTTP response** (status code, headers, body), and the browser parses the HTML, fetches more resources, and paints the page. Every backend you will ever build sits at the far end of this chain, so knowing each hop tells you where latency and failures come from.

## Explained simply

### The problem, before any jargon

You type `https://example.com/page` and a page appears. It feels like one action, but it is a chain of separate conversations with machines you have never heard of. If you do not know the links in that chain, every problem looks the same: "the site is slow" or "the site is down". A backend developer needs to know which link is slow or broken, because each one has a different fix. This topic names the links, in the order they happen.

### The picture to keep in your head

Imagine you want a catalogue, by post, from a shop you only know by name.

- **The client and the server.** You are the **client**: the one asking. The shop is the **server**: a program that waits for requests and answers them. Your browser, `curl` and a mobile app are all clients. Your backend is a server.
- **The address book: DNS.** Post needs a street address, not a shop name. Computers likewise route by **IP address** (a number such as `93.184.215.14`), not by names like `example.com`. The **Domain Name System (DNS)** is the directory service that turns a name into an IP address. You keep the answer in your address book (a **cache**) for a while; how long you may keep it is the answer's **TTL** (time to live, in seconds).
- **The postal system: IP.** The **Internet Protocol (IP)** moves envelopes (called **packets**, small chunks of up to about 1,500 bytes) between sorting offices (**routers**). It does its best, but envelopes can be lost or arrive out of order.
- **The careful clerk: TCP.** **TCP** numbers every page, waits for receipts and resends anything missing, so the shop receives your letter complete and in order. Before writing, the clerk makes a quick check that the shop is open: the **three-way handshake** (`SYN`, `SYN-ACK`, `ACK`). The time for one message to go there and back is a **round trip**, or **RTT**.
- **The locked box: TLS.** **TLS** puts your letter in a box only you and the shop can open, and the shop shows a passport (a **certificate**) stamped by a trusted office (a **certificate authority**, or CA), so you know it really is Example Shop. **HTTPS** just means HTTP sent inside TLS.
- **The letter itself: HTTP.** **HTTP** is the actual message: a **request** ("GET me /page") and a **response** with a **status code** (`200 OK`, `404 Not Found`), some labels (**headers**) and the content (the **body**).
- **Reading the catalogue: the browser.** The browser reads the HTML, notices it mentions stylesheets, images and scripts, and sends more letters to fetch them. Then it lays everything out and paints pixels.

Where the analogy breaks: real "letters" take milliseconds, not days. But the order (look up, connect, secure, ask, read) is exactly right.

### Step by step: one request, timed

Run `curl https://example.com/` on a cold start (nothing cached, no open connection). The numbers come from `curl -w` timing output, measured from the start.

1. **Parse the URL.** `https` means "HTTP over TLS", and with no port written the default for `https` is 443. The host is `example.com`, the path is `/`.
2. **DNS.** Your computer checks its caches, finds nothing, and asks a **recursive resolver** (for example `1.1.1.1`). The resolver asks a root server, then the `.com` server, then `example.com`'s own server, and returns an address such as `23.192.228.80`. Elapsed: 0.012 s.
3. **TCP.** curl sends `SYN` to `23.192.228.80` port 443, gets `SYN-ACK`, sends `ACK`. That is one round trip. Elapsed: 0.031 s, so the handshake took about 19 ms.
4. **TLS.** curl says hello and offers keys; the server replies with its own keys and its certificate. curl checks that a trusted CA signed it, that it has not expired and that the name matches `example.com`. TLS 1.3 needs one round trip. Elapsed: 0.058 s, so about 27 ms.
5. **HTTP request and wait.** curl sends `GET / HTTP/2` with a `Host: example.com` header. The server runs its code and starts replying. Elapsed at the first byte of the answer: 0.081 s, so the server needed about 23 ms.
6. **Response.** `HTTP/2 200`, `content-type: text/html`, 1,256 bytes of body. Total: 0.082 s.

| Phase | Elapsed at end | Time for this phase |
| --- | --- | --- |
| DNS | 0.012 s | 12 ms |
| TCP handshake | 0.031 s | 19 ms |
| TLS handshake | 0.058 s | 27 ms |
| Server work (first byte) | 0.081 s | 23 ms |
| Download body | 0.082 s | 1 ms |

Reading the table is the practical skill. If "first byte" had been 2 seconds while the other phases stayed small, the problem would be in the backend code or database, not the network.

### Why there are so many layers

Each layer solves one problem and relies on the one below it. IP only knows how to reach a machine, not which program on it, and it may lose packets. TCP adds **ports** (which program: 443 for HTTPS, 80 for plain HTTP) and reliability. TLS adds privacy and proof of identity. HTTP adds meaning: which resource, which action, what happened. Each layer follows a published standard (a **protocol**), so programs written by strangers understand each other.

**UDP** is post without the careful clerk. **QUIC** builds its own clerk on top of UDP and merges the TCP and TLS handshakes; **HTTP/3** uses it to save a round trip.

### Why round trips are the real cost

Most waiting is messages crossing distance, not computing. If a server is 100 ms away, a cold request needs DNS, TCP, TLS and HTTP round trips, roughly 300 to 400 ms before your code even matters. That is why the common speed-ups all remove round trips:

- **Caching DNS** answers (until their TTL expires).
- **Reusing connections** (keep-alive, connection pools, HTTP/2 multiplexing) so you pay TCP and TLS once, not per request.
- **CDNs** (Content Delivery Networks): copies of your files on servers close to users, so each round trip is shorter.

### What stands in front of your code

In production the request rarely reaches your app directly. It often hits a CDN first, then a **load balancer** that spreads requests over several identical app servers, and often a **reverse proxy** (such as Nginx) that **terminates TLS**, meaning it opens the locked box and passes plain HTTP to your app on a private network. Your app may then call a database.

### How you will use this

- A user says "the site is slow": run `curl -w` and see which phase is large before touching any code.
- You move a site to a new server: lower the DNS TTL a day before, because old answers live in caches until their TTL runs out.
- A browser shows a certificate warning: that is the TLS step failing (expired, wrong name, or untrusted CA).
- Your app logs the load balancer's IP for every user: the real client IP is in a header such as `X-Forwarded-For`, set by your proxy.
- A URL contains `#section`: the part after `#` never reaches your server.

## Core idea

### The pieces: clients, servers and protocols

The **web** is a huge set of documents and applications that computers fetch from each other over the **internet** (the global network of networks). Two roles matter:

- A **client** is the program that asks for something. Usually a **browser**, but also `curl`, a mobile app, or another backend service.
- A **server** is a program (and by extension the machine running it) that listens for requests and answers them. Your backend is a server.

They talk using **protocols**: agreed rules for the format and order of messages. The web uses a stack of protocols, each solving one problem and relying on the one below it.

| Layer (simplified) | Protocol examples | Problem it solves |
| --- | --- | --- |
| Application | HTTP, DNS, WebSocket | What the message means ("give me /page") |
| Security | TLS 1.3 | Encryption and proving the server's identity |
| Transport | TCP, UDP, QUIC | Reliable, ordered delivery between two programs |
| Internet | IP (IPv4, IPv6) | Getting packets from one machine to another across networks |
| Link | Ethernet, Wi-Fi | Moving bits across one physical hop |

A **packet** is a small chunk of data (typically up to about 1,500 bytes on Ethernet) with addressing information attached. Big messages are split into many packets and reassembled at the other end.

### URLs: the address you type

A **URL** (Uniform Resource Locator) tells the client *how* and *where* to get a resource:

```text
https://api.example.com:443/users/42?expand=orders#profile
\___/   \_____________/ \_/ \_______/ \__________/ \_____/
scheme      host        port   path      query     fragment
```

- **Scheme**: which protocol to use (`https` means HTTP over TLS).
- **Host**: a **domain name**, a human-friendly name that must be turned into an IP address.
- **Port**: a number that identifies which program on the server to talk to. Defaults are 80 for `http` and 443 for `https`, so they are usually omitted.
- **Path** and **query**: what you want from that server. The server decides what they mean.
- **Fragment**: stays in the browser (used to scroll to a section). It is never sent to the server.

### Step 1: DNS turns names into IP addresses

Computers route by **IP address** (for example `93.184.215.14` in IPv4 or `2606:2800:21f:cb07:6820:80da:af6b:8b2c` in IPv6), not names. The **Domain Name System (DNS)** is a distributed, hierarchical phone book that maps names to addresses.

1. The browser checks its own **cache** (a stored copy of a previous answer), then the operating system's cache.
2. If there is no answer, the OS asks a **recursive resolver**, usually run by your ISP or a public service such as `1.1.1.1` or `8.8.8.8`.
3. The resolver, if it has no cached answer, walks the hierarchy: a **root server** says who handles `.com`, the **TLD server** for `.com` says who handles `example.com`, and the **authoritative name server** for `example.com` gives the final answer.
4. Each answer has a **TTL** (time to live) in seconds, saying how long it may be cached.

Common **record types**:

| Record | Meaning | Example value |
| --- | --- | --- |
| `A` | IPv4 address | `93.184.215.14` |
| `AAAA` | IPv6 address | `2606:2800:...` |
| `CNAME` | Alias to another name | `www.example.com -> example.com` |
| `MX` | Mail server for the domain | `10 mail.example.com` |
| `TXT` | Free text, used for verification | `v=spf1 ...` |
| `NS` | Which name servers are authoritative | `ns1.example.net` |

Because of caching, changing a DNS record does not take effect everywhere instantly: old answers live until their TTL expires.

### Step 2: IP routing gets packets across the internet

The **Internet Protocol (IP)** puts a source and destination address on every packet. **Routers** along the way read the destination and forward the packet one hop closer. IP is **best effort**: packets can be lost, duplicated or arrive out of order. It does not care which program the data is for. That is the transport layer's job.

### Step 3: TCP (or QUIC) opens a reliable connection

**TCP** (Transmission Control Protocol) gives two programs a reliable, ordered **byte stream** on top of unreliable IP. Before any data flows, it performs the **three-way handshake**: the client sends `SYN`, the server answers `SYN-ACK`, the client sends `ACK`. After that, TCP numbers every byte, resends anything that was lost, and slows down when the network is congested.

This handshake costs one **round trip** (the time for a message to go to the server and back, also called **RTT**). If the server is 80 ms away, that is 80 ms before you can even start.

**UDP** is the simpler alternative: no handshake, no ordering, no resending. **QUIC** (RFC 9000) is a newer transport built on UDP that adds reliability, multiplexed streams and built-in TLS 1.3. **HTTP/3** runs on QUIC, which lets it combine the transport and encryption handshakes into one round trip.

### Step 4: TLS adds encryption and identity

**TLS** (Transport Layer Security; the current version is TLS 1.3, RFC 8446) makes the connection private and proves you are talking to the real server. In the **TLS handshake**:

1. The client says which cipher suites it supports and sends a key share (`ClientHello`). It also sends **SNI** (Server Name Indication), the host name, so one IP can serve many sites.
2. The server answers with its own key share and its **certificate** (`ServerHello`, `Certificate`, `Finished`).
3. Both sides derive the same secret session keys from the key shares. An eavesdropper cannot compute them.
4. The client checks that the certificate is signed by a **certificate authority (CA)** it trusts, is not expired, and matches the host name.

TLS 1.3 needs one round trip for a new connection (TLS 1.2 needed two). **HTTPS** is simply HTTP sent inside a TLS connection.

### Step 5: HTTP request and response

Now the client sends an **HTTP request**: a **method** (what action, such as `GET` or `POST`), a **path**, **headers** (key-value metadata) and an optional **body**. The server replies with a **status code** (`200 OK`, `404 Not Found`...), headers and a body. HTTP is **stateless**: each request carries everything the server needs; the server does not remember previous ones unless you add something like a cookie. The details are in [[http-fundamentals]].

### Step 6: the browser builds the page

The browser reads the HTML and builds the **DOM** (Document Object Model, a tree of elements). Each stylesheet link, image and script tag it finds triggers more requests, often reusing the same connection. It then combines HTML and CSS into a **render tree**, computes layout, and **paints** pixels. A typical page makes dozens of requests, which is why connection reuse, caching and **CDNs** (Content Delivery Networks: servers spread around the world holding copies of your files close to users) matter so much.

### The whole journey in one picture

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as DNS resolver
    participant S as Web server
    B->>R: Where is example.com?
    R-->>B: A record 93.184.215.14
    B->>S: TCP SYN
    S-->>B: SYN-ACK
    B->>S: ACK
    B->>S: TLS ClientHello
    S-->>B: ServerHello and certificate
    B->>S: TLS Finished
    B->>S: GET /page HTTP/1.1
    S-->>B: 200 OK and HTML
    B->>S: GET /style.css and /app.js
    S-->>B: 200 OK
```

### What sits in front of your backend

In production a request rarely reaches your code directly:

```mermaid
flowchart LR
    U[Browser] --> C["CDN edge (cached files)"]
    C --> L[Load balancer]
    L --> A1[App server 1]
    L --> A2[App server 2]
    A1 --> D[(Database)]
    A2 --> D
```

- A **reverse proxy** (such as Nginx, Caddy or Envoy) receives requests on behalf of your app. It often **terminates TLS** (decrypts it) so your app speaks plain HTTP on a private network.
- A **load balancer** spreads requests across several identical app servers.
- The **app server** runs your code, which may call a **database**, a cache or other services.

## Example

### 1. Look up an address with DNS

```bash
# Ask for the IPv4 address (A record) of a domain. +short prints only the answer.
dig +short example.com A

# Ask for IPv6 and see the TTL; +noall +answer prints only the answer section.
dig +noall +answer example.com AAAA
```

Expected output (addresses and TTL will differ over time):

```text
23.192.228.80
23.215.0.136

example.com.		240	IN	AAAA	2600:1406:3a00:21::173e:2e65
```

The `240` is the TTL: the resolver may cache this answer for 240 more seconds. If `dig` is not installed, use `nslookup example.com`.

### 2. Watch DNS, TCP, TLS and HTTP happen with curl

`curl -v` prints every step of the conversation. Lines starting with `*` are curl's notes, `>` is what you sent, `<` is what the server sent.

```bash
curl -v https://example.com/ -o /dev/null
```

Expected output (trimmed; versions and addresses vary):

```text
* Host example.com:443 was resolved.            # DNS done
*   Trying 23.192.228.80:443...
* Connected to example.com (23.192.228.80) port 443   # TCP handshake done
* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384  # TLS handshake done
* Server certificate:
*  subject: CN=*.example.com
*  issuer: C=US; O=DigiCert Inc; CN=DigiCert Global G3 TLS ECC SHA384 2020 CA1
> GET / HTTP/2
> Host: example.com
> User-Agent: curl/8.x
> Accept: */*
< HTTP/2 200
< content-type: text/html
< content-length: 1256
```

To see how long each phase takes, use curl's timing variables:

```bash
curl -s -o /dev/null https://example.com/ -w '
dns:     %{time_namelookup}s
tcp:     %{time_connect}s
tls:     %{time_appconnect}s
first byte: %{time_starttransfer}s
total:   %{time_total}s
'
```

Expected output (your numbers will differ; each value is cumulative since the start):

```text
dns:     0.012s
tcp:     0.031s
tls:     0.058s
first byte: 0.081s
total:   0.082s
```

Here TCP took about 19 ms (one round trip), TLS about 27 ms, and the server took about 23 ms to produce the first byte. If "first byte" were huge but the others small, the slowness would be in the backend, not the network.

### 3. Speak HTTP by hand over a raw socket

This Python 3 script (standard library only) does what a browser does, minus the page rendering: resolve the name, open a TCP connection, wrap it in TLS, and send a plain-text HTTP/1.1 request.

```python
# raw_http.py  -  run with: python3 raw_http.py
import socket
import ssl

host = "example.com"

# Step 1: DNS. getaddrinfo asks the OS resolver, like the browser does.
ip = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)[0][4][0]
print("resolved", host, "->", ip)

# Step 2: TCP. create_connection performs the SYN / SYN-ACK / ACK handshake.
raw = socket.create_connection((ip, 443), timeout=5)

# Step 3: TLS. server_hostname sets SNI and is used to check the certificate.
ctx = ssl.create_default_context()
tls = ctx.wrap_socket(raw, server_hostname=host)
print("TLS version:", tls.version())

# Step 4: HTTP. Lines end with \r\n and a blank line ends the headers.
request = (
    f"GET / HTTP/1.1\r\n"
    f"Host: {host}\r\n"           # required in HTTP/1.1: one IP hosts many sites
    f"Connection: close\r\n"      # ask the server to close when done
    f"\r\n"
)
tls.sendall(request.encode())

# Step 5: read the response until the server closes the connection.
chunks = []
while data := tls.recv(4096):
    chunks.append(data)
response = b"".join(chunks).decode(errors="replace")

head, _, body = response.partition("\r\n\r\n")
print(head)                       # status line and headers
print("body length:", len(body))
```

Expected output (header values vary):

```text
resolved example.com -> 23.192.228.80
TLS version: TLSv1.3
HTTP/1.1 200 OK
Content-Type: text/html
Content-Length: 1256
Connection: close
...
body length: 1256
```

Once you have seen that HTTP is "just text over an encrypted TCP stream", frameworks stop feeling like magic: they parse that text into a request object and turn your return value back into this format.

## Pitfalls

- **Forgetting DNS caching when you change records.** You switch your domain to a new server and half your users still hit the old one. Lower the record's TTL (for example to 60 seconds) a day before a migration, then raise it again afterwards.
- **Blaming "the server" for every slow request.** Measure phases first (`curl -w`, browser DevTools "Timing" tab). Slow DNS, a distant server (high RTT) or a slow TLS handshake need different fixes than a slow database query.
- **Opening a new connection per request.** Each fresh connection costs a TCP and a TLS round trip. Reuse connections: HTTP keep-alive, connection pools in HTTP clients, and HTTP/2 or HTTP/3 multiplexing.
- **Thinking HTTPS hides everything.** TLS encrypts the path, headers and body, but the destination IP and usually the host name (via SNI) are still visible to the network, and DNS lookups may be visible unless DNS-over-HTTPS or DNS-over-TLS is used.
- **Ignoring certificate expiry.** An expired certificate takes your whole site down for browsers. Automate renewal (for example with Let's Encrypt and the ACME protocol, which most reverse proxies support) and monitor expiry dates.
- **Assuming the client IP is the request's source address.** Behind a load balancer or CDN, your app sees the proxy's IP. The original client IP arrives in a header such as `X-Forwarded-For` or `Forwarded`, and you must only trust it when it was set by your own proxy.
- **Confusing the fragment with data sent to the server.** Anything after `#` stays in the browser. Do not expect to read it in your backend.

> **Note:** Latency is mostly round trips. A request to a server 100 ms away needs at least DNS + TCP + TLS + HTTP, so roughly 300 to 400 ms on a cold connection before your code even matters. Reusing connections, caching DNS, using a CDN and HTTP/3 all work by removing round trips.

## Revision questions

<details>
<summary>List, in order, what happens between typing a URL and the browser receiving HTML.</summary>

Parse the URL, resolve the host name to an IP with DNS (checking caches first), open a TCP connection with the three-way handshake (or QUIC for HTTP/3), do the TLS handshake and verify the certificate, send the HTTP request, and receive the HTTP response with status, headers and body. The browser then parses the HTML and requests the extra resources it references.

</details>

<details>
<summary>Why does HTTP need TCP (or QUIC) instead of sending its text directly over IP?</summary>

IP is best effort: packets can be lost, duplicated or reordered, and IP has no idea which program on a machine should receive them. TCP adds ports, ordering, retransmission and congestion control, so HTTP can treat the connection as a reliable stream of bytes.

</details>

<details>
<summary>What does a DNS TTL control, and what would happen if you set it to one week?</summary>

The TTL says how many seconds resolvers and clients may cache the answer. With a one-week TTL, if you moved your site to a new IP, many users would keep connecting to the old address for up to a week.

</details>

<details>
<summary>What two things does TLS give you, and how does the client know it is talking to the real server?</summary>

Confidentiality and integrity (traffic is encrypted and cannot be modified unnoticed) and authentication of the server. The server presents a certificate for its host name, signed by a certificate authority the client already trusts; the client checks the signature, the expiry date and that the name matches.

</details>

<details>
<summary>Your API feels slow. curl -w shows time_connect 0.02s, time_appconnect 0.05s, time_starttransfer 2.1s. Where is the problem?</summary>

The network and TLS phases are fast (about 20 ms and 30 ms). Almost two seconds pass between the request being sent and the first byte of the response, so the time is spent inside the backend: application code, a slow database query or a slow downstream service.

</details>

<details>
<summary>Practical: find out which TLS version and certificate issuer a site of your choice uses, using only the command line.</summary>

Run `curl -v https://yoursite.example/ -o /dev/null` and read the lines `SSL connection using TLSv1.3 ...` and `issuer: ...`. Alternatively run `openssl s_client -connect yoursite.example:443 -servername yoursite.example </dev/null` and look at the `Protocol` and `issuer` lines.

</details>

## Related

- [[http-fundamentals]]
- [[rest-api-design]]
- [[caching]]
- [[websockets-realtime]]
- [[devops/networking-basics]]
- [[nodejs/http-module]]
