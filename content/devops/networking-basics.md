---
title: "Networking for DevOps"
summary: "How traffic actually reaches your app: IP addresses and CIDR subnets, ports, TCP vs UDP, DNS, HTTP and TLS, NAT, load balancers, reverse proxies and firewalls, plus the commands to debug each layer."
parent: null
order: 20
level: beginner
tags: [devops]
updated: 2026-12-09
sources:
  - https://datatracker.ietf.org/doc/html/rfc1918
  - https://datatracker.ietf.org/doc/html/rfc4632
  - https://datatracker.ietf.org/doc/html/rfc9293
  - https://datatracker.ietf.org/doc/html/rfc9110
  - https://datatracker.ietf.org/doc/html/rfc8446
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
  - https://man7.org/linux/man-pages/man8/ip.8.html
  - https://man7.org/linux/man-pages/man8/ss.8.html
  - https://nginx.org/en/docs/http/ngx_http_upstream_module.html
---

## TL;DR

Every request to your service travels through a chain: a **DNS** lookup turns a name into an **IP address**, a **TCP** connection is opened to a **port** on that IP, **TLS** encrypts it, and **HTTP** carries the actual request. On the way it may pass a **firewall**, a **load balancer** and a **reverse proxy** before reaching your app. Most "the site is down" incidents are a break in exactly one link of that chain, so DevOps debugging means checking each link in order with tools like `dig`, `ss`, `curl` and `ip`.

## Explained simply

### The problem, before any jargon

"The site is down" is the most common alarm in operations, and it almost never means the whole thing is broken. A request from a browser to your app passes through a chain of separate pieces: a name lookup, a network route, a firewall, an encrypted connection, a load balancer, a proxy, and finally your program. Usually exactly one link in that chain has failed. If you know what the links are and in which order they happen, you can test them one by one and find the broken one in minutes instead of guessing for hours.

### The picture to keep in your head

Think of the internet as the postal system of a huge city of apartment buildings.

- Every building has a street address. That is an **IP address**, a number that identifies one network interface. The common kind, **IPv4**, looks like `10.0.1.23`: four numbers from 0 to 255 (32 bits in total). The newer **IPv6** (`2001:db8::1`) exists because IPv4 addresses ran out.
- A street is a block of neighbouring addresses, called a **subnet**. It is written in **CIDR notation**, `address/prefix`: the prefix says how many of the 32 bits are fixed for the street, and the rest number the buildings on it.
- Inside each building are apartments. The apartment number is the **port**, a number from 0 to 65535 that picks which program on the machine receives the data. Web servers live at 443 (HTTPS) or 80 (HTTP), SSH at 22, PostgreSQL at 5432. A program that waits for visitors is said to **listen** on a port.
- To find an address from a name, you use the phone book. That is **DNS** (Domain Name System): it turns `api.example.com` into an IP. Each entry carries a "valid until" stamp, the **TTL** (time to live, in seconds), so people reuse their copy for a while instead of asking again.
- **TCP** is registered mail: a connection is set up first, every piece is numbered, acknowledged, and resent if lost. **UDP** is postcards: no setup, no guarantee, but fast. DNS and video calls use UDP; web pages, SSH and databases usually use TCP.
- **TLS** is a sealed envelope plus an ID card signed by a trusted authority: the content cannot be read on the way, and the **certificate** proves the server really is `api.example.com`. HTTPS is HTTP inside TLS.
- **HTTP** is the letter itself: a method and a path (`GET /health`) going in, and a **status code** coming back (`200` OK, `404` not found, `5xx` server-side trouble).
- At the gate stands a security guard with a list of who may enter which door: the **firewall** (called a **security group** in clouds).
- A reception desk sends visitors to whichever clerk is free: the **load balancer**. A **reverse proxy** (nginx, HAProxy, Envoy) is the receptionist who accepts every letter on the clerks' behalf, can open the sealed envelope (**TLS termination**), and forwards it inside.
- A company mailroom sends all outgoing letters under one return address: **NAT** (Network Address Translation), which lets many private machines share one public IP.

### Step by step: one request, link by link

You run `curl https://api.example.com/health`. Here is what happens, with the tool that tests each link:

| Step | What happens | If it breaks, you see | Test it with |
| --- | --- | --- | --- |
| 1. DNS | Resolver returns `A 203.0.113.10` | "Could not resolve host" | `dig +short api.example.com` |
| 2. Route | Packets head for 203.0.113.10 via your default gateway | Timeout | `ip route`, `nc -vz` |
| 3. Firewall | Guard checks: is port 443 open to you? | Timeout | `nc -vz api.example.com 443` |
| 4. TCP | Three-way handshake: SYN, SYN-ACK, ACK | "Connection refused" (nothing listening) | `nc -vz`, `ss -tlnp` on the server |
| 5. TLS | Certificate checked for the right name and date | Certificate error | `openssl s_client` |
| 6. Load balancer | Decrypts, picks a healthy app server, forwards to port 8080 | `502` or `504` | load balancer health checks |
| 7. App | Your code answers `200 OK` | `500` and app errors | app logs |

Work from the top down and stop at the first link that fails. If `dig` fails, it is DNS. If `dig` works but `nc` times out, it is routing or a firewall. If `nc` connects but `curl` complains about the certificate, it is TLS. If TLS works but you get `502` (the proxy got a bad answer or a refusal from the app) or `504` (the app was too slow), look at the app, not the network.

### Step by step: how big is a subnet?

The number of addresses in a block is 2 to the power of (32 minus the prefix). Each extra prefix bit halves the block.

1. `10.0.0.0/16`: 2^16 = 65,536 addresses. Typical size for a whole cloud network.
2. `10.0.1.0/24`: 2^8 = 256 addresses, `10.0.1.0` to `10.0.1.255`. The first (the network address) and last (the broadcast address) are reserved, so 254 are usable for machines (clouds reserve a few more).
3. `10.0.1.0/28`: 2^4 = 16 addresses.
4. `10.0.1.5/32`: exactly one address, handy in firewall rules.
5. `0.0.0.0/0`: every IPv4 address, meaning "anywhere on the internet".

Three ranges are **private**, never routed on the public internet, and used inside homes, offices and clouds: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. `127.0.0.1` is **localhost**: the machine talking to itself.

### Two details that cause half the bugs

**Which address a program listens on.** A server bound to `127.0.0.1` only accepts visitors from inside the same machine. Bound to `0.0.0.0`, it listens on every interface. Inside a Docker container, `127.0.0.1` means the container itself, so an app bound there is unreachable even when you publish the port with `-p 8080:80` (which is itself a small NAT rule from your laptop's port 8080 to the container's port 80).

**Cached phone-book entries.** Change a DNS record that had a TTL of 86,400 seconds and some users keep the old address for up to a day. Lower the TTL well before a planned move.

You will also hear "L4" and "L7". They come from a layered model of networking: **L4** is the transport level (TCP, UDP, ports), **L7** is the application level (HTTP paths and headers). An L4 load balancer forwards connections; an L7 one reads the HTTP request and can route by path.

### How you will use this

- Debug in order: DNS, then can a TCP connection open, then TLS, then HTTP status, then app logs.
- `ss -tlnp` on a server shows what is listening, and on which address.
- Plan non-overlapping private ranges before connecting networks or VPNs.
- Never open database or SSH ports to `0.0.0.0/0`; allow specific source ranges.
- Behind a proxy, read the real client IP from the `X-Forwarded-For` header, and trust it only from your own proxy.
- Do not rely on `ping` alone: it uses a different protocol (ICMP) that is often blocked even when the real port works.

## Core idea

### Layers: a map of where things live

Networking is described in **layers**, where each layer uses the one below it. The simplified **TCP/IP model** is the practical one:

| Layer | What it does | Examples | Address it uses |
| --- | --- | --- | --- |
| Link | Moves frames on one local network | Ethernet, Wi-Fi | MAC address |
| Internet (network) | Routes packets between networks | IPv4, IPv6, ICMP | IP address |
| Transport | Delivers data to a specific program | TCP, UDP | Port number |
| Application | The actual conversation | HTTP, DNS, SSH, TLS | URLs, hostnames |

You will also hear "**L4**" and "**L7**" from the older 7-layer **OSI model**: L4 means transport (TCP/UDP, ports), L7 means application (HTTP paths, headers). A "layer 4 load balancer" forwards TCP connections; a "layer 7 load balancer" understands HTTP.

### IP addresses and subnets

An **IP address** identifies a network interface. **IPv4** addresses are 32 bits written as four numbers 0 to 255 (`192.168.1.20`). **IPv6** addresses are 128 bits written in hex (`2001:db8::1`) and exist because IPv4 ran out.

A **subnet** is a block of consecutive addresses. **CIDR notation** writes it as `address/prefix`, where the prefix says how many leading bits are fixed (the network part); the rest are free for hosts.

| CIDR | Addresses | Typical use |
| --- | --- | --- |
| `10.0.0.0/16` | 65,536 | A whole cloud VPC |
| `10.0.1.0/24` | 256 | One subnet in that VPC |
| `10.0.1.0/28` | 16 | A tiny subnet |
| `10.0.1.5/32` | 1 | Exactly one host (firewall rules) |
| `0.0.0.0/0` | All IPv4 | "Anywhere" (the internet) |

Each extra prefix bit halves the size: addresses = 2^(32 - prefix). In a normal subnet the first address is the **network address** and the last is the **broadcast address**, so a /24 has 254 usable hosts (clouds such as AWS reserve a few more).

**Private address ranges** (RFC 1918) are not routed on the public internet and are used inside homes, offices and cloud networks: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. `127.0.0.1` (and `::1`) is **localhost**, the machine talking to itself.

A **route** tells a machine where to send packets for a destination; the **default gateway** is the router used for anything not on the local subnet.

### NAT

**NAT** (Network Address Translation) rewrites addresses as packets cross a router. **Source NAT** lets many private machines share one public IP for outgoing traffic (your home router, a cloud NAT gateway). **Destination NAT** or **port forwarding** sends incoming traffic on a public IP/port to a private machine; `docker run -p 8080:80` is exactly this on your laptop.

### Ports, TCP and UDP

A **port** is a 16-bit number (0 to 65535) that identifies which program on a host should receive data. A server **listens** on a port; clients connect to `IP:port`. Ports below 1024 are **well-known** and need root privileges (or a capability) to bind on Linux.

| Port | Protocol |
| --- | --- |
| 22 | SSH |
| 53 | DNS |
| 80 / 443 | HTTP / HTTPS |
| 5432 | PostgreSQL |
| 6379 | Redis |

**TCP** gives a reliable, ordered byte stream: it starts with a **three-way handshake** (SYN, SYN-ACK, ACK), retransmits lost data and closes cleanly. **UDP** just sends independent **datagrams** with no connection or delivery guarantee; it is used by DNS, video calls and **QUIC**, the transport under HTTP/3.

Binding to `0.0.0.0` means "listen on all interfaces"; binding to `127.0.0.1` means "only reachable from this machine". This one detail causes many "works locally, not in Docker" bugs.

### DNS

**DNS** (Domain Name System) maps names to data. A **resolver** (your OS, then a recursive resolver such as your ISP's or `1.1.1.1`) walks the hierarchy from the root servers to the **authoritative name server** for the domain and caches the answer for its **TTL** (time to live, in seconds).

| Record | Purpose |
| --- | --- |
| `A` / `AAAA` | Name to IPv4 / IPv6 address |
| `CNAME` | Alias to another name |
| `MX` | Mail servers for the domain |
| `TXT` | Free text, used for verification and SPF |
| `NS` | Which servers are authoritative |

Locally, `/etc/hosts` is checked before DNS on most Linux systems, which is handy for testing and a classic source of confusion.

### HTTP and TLS

**HTTP** is a request/response protocol: the client sends a **method** (`GET`, `POST`...), a path and **headers**; the server replies with a **status code** and a body. Status classes: `2xx` success, `3xx` redirect, `4xx` client error (`404` not found), `5xx` server error (`502 Bad Gateway` and `504 Gateway Timeout` usually mean a proxy could not get a good answer from your app).

**TLS** (Transport Layer Security, current version 1.3) encrypts the connection and proves the server's identity with a **certificate** signed by a trusted **certificate authority** (CA). HTTPS is HTTP over TLS. The client sends the hostname it wants via **SNI** (Server Name Indication), so one IP can serve many certificates. **TLS termination** means decrypting at a proxy or load balancer and forwarding plain or re-encrypted traffic inward.

### Load balancers, reverse proxies and firewalls

A **reverse proxy** sits in front of servers and receives client requests on their behalf (nginx, HAProxy, Caddy, Envoy, Traefik). It can terminate TLS, route by host or path, cache, compress and add headers like `X-Forwarded-For` so the app knows the real client IP. A **forward proxy**, by contrast, sits in front of clients (corporate egress proxy).

A **load balancer** spreads requests over several **backends** (servers) using an algorithm such as round robin or least connections, and runs **health checks** to stop sending traffic to unhealthy ones. Cloud examples: AWS ALB (L7) and NLB (L4).

A **firewall** allows or blocks traffic by rules on source, destination, port and protocol. On a Linux host this is **nftables** (often through `ufw` or `firewalld`); in clouds it is **security groups** and network ACLs. Firewalls are usually **stateful**: if outbound traffic is allowed, the replies come back automatically.

```mermaid
flowchart LR
  U[Browser] -->|"1. DNS: api.example.com?"| D[DNS resolver]
  D -->|"A 203.0.113.10"| U
  U -->|"2. TCP + TLS :443"| F["Firewall / security group"]
  F --> LB["Load balancer (TLS termination)"]
  LB -->|"3. HTTP :8080"| A1[App server 1]
  LB --> A2[App server 2]
  A1 --> DB[("Postgres :5432")]
  A2 --> DB
```

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>S: SYN
  S->>C: SYN-ACK
  C->>S: ACK
  Note over C,S: TCP connected
  C->>S: TLS ClientHello with SNI
  S->>C: ServerHello and certificate
  Note over C,S: TLS 1.3 keys agreed
  C->>S: GET /health
  S->>C: 200 OK
```

## Example

### 1. Look at your own machine

```bash
ip -brief address            # interfaces and their IPs (-brief = one line each)
ip route                     # routing table; "default via" is the gateway
cat /etc/resolv.conf         # which DNS resolver this machine uses
sudo ss -tlnp                # TCP (-t) listening (-l) sockets, numeric (-n), with process (-p)
```

Expected output (will differ):

```text
lo               UNKNOWN        127.0.0.1/8 ::1/128
eth0             UP             10.0.1.23/24 fe80::a00:27ff:fe4e:66a1/64
default via 10.0.1.1 dev eth0 proto dhcp src 10.0.1.23 metric 100
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.23
nameserver 127.0.0.53
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      4096   127.0.0.53%lo:53        0.0.0.0:*     users:(("systemd-resolve",pid=612,fd=14))
LISTEN 0      128          0.0.0.0:22        0.0.0.0:*     users:(("sshd",pid=901,fd=3))
```

Reading it: this host is `10.0.1.23` in the `10.0.1.0/24` subnet, sends everything else via `10.0.1.1`, and SSH listens on all interfaces while the local DNS stub only listens on loopback.

### 2. Follow a request link by link

```bash
dig +short example.com A                  # DNS: name -> IPv4
dig example.com A | grep -A1 "ANSWER SECTION"   # shows the TTL too
nc -vz example.com 443                    # TCP: can we open a connection to port 443?
curl -sS -o /dev/null -w "%{http_code} dns=%{time_namelookup}s connect=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s\n" https://example.com/
openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -enddate   # TLS certificate
```

Expected output (IPs and timings vary; `nc` output format varies by netcat flavour):

```text
93.184.215.14
example.com.		1800	IN	A	93.184.215.14
Connection to example.com (93.184.215.14) 443 port [tcp/https] succeeded!
200 dns=0.012s connect=0.043s tls=0.091s total=0.142s
subject=CN = example.com
notAfter=Jan 15 23:59:59 2027 GMT
```

If `dig` fails, it is DNS. If `dig` works but `nc` times out, it is routing or a firewall. If `nc` connects but `curl` shows a TLS error, it is the certificate. If TLS works but you get `502`, the proxy cannot reach the app. This top-down order is the most useful habit in network debugging.

### 3. A reverse proxy load balancing two backends

Run two tiny backends and nginx in front of them with Docker (works on any machine with Docker).

```bash
docker network create demo-net
docker run -d --name app1 --network demo-net hashicorp/http-echo -listen=:5678 -text="hello from app1"
docker run -d --name app2 --network demo-net hashicorp/http-echo -listen=:5678 -text="hello from app2"

cat > nginx.conf <<'EOF'
events {}
http {
  upstream backends {                 # a pool of servers to balance across
    server app1:5678;                 # container names resolve via Docker's built-in DNS
    server app2:5678;
  }
  server {
    listen 80;
    location / {
      proxy_pass http://backends;     # round robin by default
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;   # real client IP for the app
    }
  }
}
EOF

docker run -d --name lb --network demo-net -p 8080:80 \
  -v "$PWD/nginx.conf:/etc/nginx/nginx.conf:ro" nginx:stable
for i in 1 2 3 4; do curl -s localhost:8080; done

docker stop app2                      # simulate a failed backend
for i in 1 2 3; do curl -s localhost:8080; done
docker rm -f app1 app2 lb && docker network rm demo-net
```

Expected output:

```text
hello from app1
hello from app2
hello from app1
hello from app2
hello from app1
hello from app1
hello from app1
```

`-p 8080:80` is destination NAT from your laptop's port 8080 to the container's port 80. When `app2` stops, open-source nginx marks it failed after a connection error (passive health checking) and keeps serving from `app1`; the first request after the stop can take a few seconds while that connection attempt fails; dedicated load balancers also run active health checks.

## Pitfalls

- **App listens on `127.0.0.1` inside a container or VM.** It is then unreachable from outside, even with the port published. Bind to `0.0.0.0` (or the right interface) for anything that must accept external connections.
- **Forgetting DNS caching and TTLs.** You change a record and half the users still hit the old IP for hours. Lower the TTL (for example to 60 s) a day before a planned migration, then raise it again.
- **Overlapping CIDR ranges.** Two VPCs or a VPC and the office VPN both using `10.0.0.0/16` cannot be peered or routed cleanly. Plan address space up front and keep a registry of ranges.
- **Opening `0.0.0.0/0` on database or SSH ports.** Bots scan the whole IPv4 space within minutes. Allow only specific source ranges or security groups, and keep databases in private subnets.
- **Losing the client IP behind a proxy.** The app sees the load balancer's address in every request. Use `X-Forwarded-For` (or the PROXY protocol at L4) and configure the app to trust only your proxy's address for that header.
- **Misreading 502 vs 504.** `502` means the proxy got an invalid response or connection refusal from the app (often a crash or wrong port); `504` means the app was too slow. Check the app's logs and health before blaming the network.
- **Testing with `ping` only.** ICMP is often blocked while TCP works, and vice versa. Test the actual port and protocol with `nc`, `curl` or `openssl s_client`.

> **Note:** Debug in order: DNS, then routing/firewall (can a TCP connection open?), then TLS, then HTTP, then the app. Each tool answers exactly one of those questions.

## Revision questions

<details>
<summary>How many addresses are in `10.20.0.0/20`, and what is the last address in that block?</summary>

2^(32-20) = 4,096 addresses. A /20 spans 16 values of the third octet, so the block is `10.20.0.0` to `10.20.15.255`.

</details>

<details>
<summary>Why does DNS mostly use UDP, while HTTP/1.1 and HTTP/2 use TCP?</summary>

A DNS query is a single small question and answer, so UDP avoids the cost of a handshake and the client simply retries on loss (DNS falls back to TCP for large responses). HTTP needs a reliable ordered stream for arbitrary-size bodies, which TCP provides. HTTP/3 uses QUIC over UDP and rebuilds reliability itself.

</details>

<details>
<summary>What is the difference between a reverse proxy and a load balancer?</summary>

A reverse proxy is any server that accepts client requests on behalf of backends (TLS termination, routing, caching). A load balancer specifically distributes traffic across several backends with health checks. Many tools, such as nginx or an AWS ALB, do both.

</details>

<details>
<summary>What would happen if you change an A record with a TTL of 86400 and shut the old server down immediately?</summary>

Resolvers that cached the old record keep sending clients to the old IP for up to 24 hours, so those users see failures. Lower the TTL well in advance, run old and new servers in parallel during the switch, and retire the old one after the old TTL has expired.

</details>

<details>
<summary>A container runs `python -m http.server --bind 127.0.0.1 8000` and is started with `-p 8000:8000`. Why does `curl localhost:8000` on the host fail?</summary>

Docker forwards host traffic to the container's network interface, not its loopback. The server only listens on the container's own `127.0.0.1`, so the connection is refused. Binding to `0.0.0.0` fixes it.

</details>

<details>
<summary>Practical: find which process is listening on port 5432 and test whether a remote host can reach it.</summary>

```bash
sudo ss -tlnp 'sport = :5432'      # on the server: who listens, on which address
nc -vz db.internal 5432            # from the client: can a TCP connection open?
```

If `ss` shows `127.0.0.1:5432`, Postgres only accepts local connections (`listen_addresses` in `postgresql.conf`). If it shows `0.0.0.0:5432` but `nc` times out, look at firewalls and security groups.

</details>

## Related

- [[linux-essentials]]
- [[docker-basics]]
- [[kubernetes-networking-storage]]
- [[aws-core]]
- [[security-devsecops]]
- [[backend/http-fundamentals]]
