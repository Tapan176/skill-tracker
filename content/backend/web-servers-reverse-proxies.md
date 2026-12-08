---
title: "Web servers and reverse proxies"
summary: "What sits between the internet and your app: web servers vs app servers, reverse proxies (nginx, Caddy, HAProxy), load balancing algorithms, TLS termination, forward proxies and sticky sessions."
parent: how-the-web-works
order: 30
level: intermediate
tags: [backend, nginx, proxy, load-balancing]
updated: 2026-12-08
sources:
  - https://nginx.org/en/docs/http/ngx_http_proxy_module.html
  - https://nginx.org/en/docs/http/ngx_http_upstream_module.html
  - https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
  - https://docs.haproxy.org/
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Proxy_servers_and_tunneling
---

## TL;DR

Your application rarely faces the internet directly. A **reverse proxy** (nginx, Caddy, HAProxy) sits in front, terminates TLS, serves static files, enforces limits and forwards requests to one or many **app servers**. When there are several backends, a **load balancer** spreads requests using an algorithm such as round robin or least connections. A **forward proxy** is the mirror image: it sits in front of clients, not servers.

## Core idea

### Web server vs app server

These terms overlap, but the distinction is useful.

- A **web server** speaks HTTP and is excellent at generic work: accepting thousands of connections, serving **static files** (images, CSS, JS) straight from disk, compression, TLS, and routing by hostname or path. Examples: nginx, Apache httpd, Caddy.
- An **application server** runs your code and produces dynamic responses. Examples: Gunicorn or Uvicorn (Python), Node.js with Express or Fastify, Puma (Ruby), Tomcat (Java), Kestrel (.NET), Go's built-in `net/http`.

Many modern runtimes (Node, Go) can serve HTTP perfectly well on their own, but putting a dedicated web server in front still pays off: it absorbs slow clients, protects the app from malformed or oversized requests, and gives you one place to handle TLS, caching, logging and routing. Older stacks needed it because the app server spoke a special protocol (**CGI**, **FastCGI**, **WSGI**, **AJP**) rather than plain HTTP, and the web server translated.

### What a reverse proxy does

A **reverse proxy** accepts requests from clients on behalf of one or more **upstream** servers (also called **backends** or the **origin**), forwards them, and relays the responses. Clients only see the proxy's address. Typical jobs:

- **Routing**: `/api/*` goes to the API service, `/` goes to the frontend, `admin.example.com` goes elsewhere.
- **TLS termination**: the proxy holds the certificate, decrypts HTTPS and speaks plain HTTP (or re-encrypts) to backends.
- **Load balancing** across several backends, with **health checks** to stop sending traffic to dead ones.
- **Static file serving and caching**, **compression** (gzip, Brotli), **HTTP/2 and HTTP/3** to clients while using simple HTTP/1.1 upstream.
- **Protection**: request size limits, timeouts, **rate limiting**, IP allow/deny lists, hiding internal topology.
- **Observability**: one consistent access log and request ID header.

```mermaid
flowchart LR
  C1["Client A"] --> P["Reverse proxy<br/>TLS, routing, limits"]
  C2["Client B"] --> P
  P -->|"/api"| A1["App server 1"]
  P -->|"/api"| A2["App server 2"]
  P -->|"/static"| F["Static files"]
  A1 --> DB[("Database")]
  A2 --> DB
```

### The main players

| Tool | Strengths | Config style | Typical use |
| --- | --- | --- | --- |
| **nginx** | Very fast, battle-tested, huge ecosystem, static files, caching | `nginx.conf` blocks | The default front door for most stacks |
| **Caddy** | Automatic HTTPS (gets and renews certificates by itself), tiny config | `Caddyfile` or JSON | Small to medium deployments, quick setups |
| **HAProxy** | Best-in-class load balancing, rich health checks, layer 4 and 7, detailed stats | `haproxy.cfg` | High-traffic load balancing, TCP services |
| **Apache httpd** | Modules, `.htaccess`, long history | `httpd.conf` | Legacy and shared hosting |
| **Traefik, Envoy** | Dynamic config from Docker/Kubernetes, service discovery | labels, YAML, APIs | Containers, service meshes |

Cloud load balancers (AWS ALB/NLB, Google Cloud Load Balancing) fill the same role as managed services. In Kubernetes, an **Ingress** or Gateway controller is a reverse proxy configured by cluster objects; see [[devops/kubernetes-networking-storage]].

### Layer 4 vs layer 7

A proxy can work at two levels of the network stack, described in [[devops/networking-basics]]:

- **Layer 4** (transport): forwards TCP or UDP connections without reading them. Very fast, protocol-agnostic (databases, MQTT, raw TLS), but cannot route by URL or header.
- **Layer 7** (application): parses HTTP, so it can route by host, path, header or cookie, rewrite requests, cache and compress.

### Load balancing algorithms

A **load balancer** picks which backend gets each new request or connection.

| Algorithm | How it picks | Good when | Watch out |
| --- | --- | --- | --- |
| **Round robin** | Each backend in turn | Identical servers, similar request cost | Ignores current load |
| **Weighted round robin** | Round robin, but bigger servers get more turns | Mixed hardware | Weights are static |
| **Least connections** | Backend with fewest open connections | Long or uneven requests, WebSockets | Needs connection tracking |
| **Least response time** | Fastest recent responder (HAProxy, commercial nginx) | Uneven backends | More state to maintain |
| **IP hash** | Hash of client IP picks the backend | Crude stickiness with no cookies | Many users behind one NAT land on one server |
| **Consistent hashing** | Hash of a key (URL, user id) on a ring | Cache servers: adding or removing a node moves few keys | Can cause hot spots |
| **Random, power of two choices** | Pick two at random, take the less loaded | Large fleets, low coordination | Probabilistic |

**Health checks** are what make load balancing safe. **Passive** checks watch real traffic and eject a backend after several failures; **active** checks poll an endpoint such as `GET /healthz` every few seconds. A good health endpoint checks that the app can reach its own dependencies, but beware of making it so strict that a slow database takes every backend out of rotation at once. The load balancer itself must not become a **single point of failure**, so production setups run two or more behind a shared virtual IP (**keepalived**/VRRP) or a managed cloud balancer.

### TLS termination

**TLS termination** means the proxy ends the encrypted connection. Benefits: one place to manage certificates, less CPU work in each app, and the proxy can then inspect HTTP to route it. Trade-off: traffic between proxy and backend is plain text unless you also encrypt it. Options:

- **Termination**: client to proxy is HTTPS; proxy to backend is HTTP. Fine inside a trusted private network.
- **Re-encryption** (TLS bridging): proxy decrypts, inspects, and opens a new TLS connection to the backend. Use where policy requires encryption everywhere.
- **Passthrough**: the proxy forwards the encrypted bytes at layer 4 and never sees the plaintext. The backend holds the certificate; the proxy cannot route by path.

Because the backend now sees the proxy as the client, the proxy passes the original details in headers: `X-Forwarded-For` (client IP), `X-Forwarded-Proto` (`https` or `http`) and `X-Forwarded-Host`, or the standardised `Forwarded` header (RFC 7239). Your app must be told to trust these headers only from the proxy, or clients can forge them. Certificates are typically from **Let's Encrypt**, which Caddy automates fully and nginx handles with `certbot` or `acme.sh`.

### Forward proxies

A **forward proxy** sits in front of **clients**. Clients (an office network, a scraper, a corporate laptop) send outbound requests through it, and the destination server sees the proxy's IP. Uses: access control and content filtering, caching, audit logs, hiding client identity, and reaching the internet from locked-down networks. Clients configure it explicitly or the network forces it (a **transparent proxy**). For HTTPS, clients send `CONNECT host:443` and the proxy tunnels bytes, unless it performs inspection with a company-installed CA certificate.

```mermaid
flowchart LR
  subgraph FWD["Forward proxy"]
    direction LR
    CA["Clients"] --> FP["Proxy"] --> INT["Internet servers"]
  end
  subgraph REV["Reverse proxy"]
    direction LR
    INT2["Internet clients"] --> RP["Proxy"] --> SV["Your servers"]
  end
```

A quick rule: the forward proxy **hides clients** from servers; the reverse proxy **hides servers** from clients.

### Sticky sessions

A **session** remembers who a user is across requests. If the backend stores it in its own memory, request two must reach the same server as request one. **Sticky sessions** (**session affinity**) make the balancer do that, by IP hash or by a cookie the balancer sets (for example `SERVERID`). Drawbacks: load becomes uneven, a server restart logs its users out, and scaling down is awkward. The cleaner design is **stateless** app servers that keep sessions in a shared store such as Redis or in a signed token, so any backend can serve any request (see [[auth]] and [[caching]]). Sticky routing is still justified for WebSockets that reconnect to server-local state and for legacy apps you cannot change; see [[websockets-realtime]].

## Explained simply

Picture a restaurant. Customers do not walk into the kitchen. A host at the front door (the reverse proxy) greets them, checks they are allowed in, takes them to the right section (routing), and brings out cold drinks from the fridge right away (static files, caching). The kitchen has several chefs (app servers). The host sends each order to a free chef (load balancing) and stops using a chef who has gone home sick (health check). If a regular customer always wants the same waiter who remembers their preferences, the host will remember that (sticky session), but it works better if every waiter can look up the customer's notes on a shared tablet (shared session store).

A forward proxy is the opposite: a company's mail room that sends all employees' letters out under the company's name, so recipients never see individual desks.

## Example

You will run three small backends and put a proxy in front. Requires Docker with Compose v2 and Python 3 (any recent version).

### 1. nginx as a reverse proxy and load balancer

First start three trivial backends on different ports:

```bash
# each one answers with its own port, so you can see which was chosen
for p in 9001 9002 9003; do
  mkdir -p /tmp/be$p && echo "backend $p" > /tmp/be$p/index.html
  (cd /tmp/be$p && python3 -m http.server $p --bind 127.0.0.1 >/dev/null 2>&1 &)   # runs in background
done
curl -s http://127.0.0.1:9001/    # prints: backend 9001
```

Now an nginx config, saved as `/tmp/nginx.conf`:

```nginx
events {}
http {
  upstream app {
    # no algorithm line = weighted round robin; add "least_conn;" here to switch
    server 127.0.0.1:9001 weight=2;     # weight=2: gets twice as many requests
    server 127.0.0.1:9002;
    server 127.0.0.1:9003 backup;       # only used when the others are down
    keepalive 16;                       # reuse upstream connections
  }
  server {
    listen 8080;
    location / {
      proxy_pass http://app;                             # forward to the upstream group
      proxy_set_header Host $host;                       # keep the original Host header
      proxy_set_header X-Forwarded-For $remote_addr;     # tell the backend the real client IP
      proxy_set_header X-Forwarded-Proto $scheme;
      proxy_http_version 1.1;                            # required for upstream keepalive
      proxy_set_header Connection "";
      proxy_connect_timeout 2s;                          # fail fast on dead backends
      proxy_read_timeout 30s;
    }
  }
}
```

```bash
# --network host lets the container reach 127.0.0.1 backends (Linux). On macOS/Windows use host.docker.internal instead.
docker run --rm --network host -v /tmp/nginx.conf:/etc/nginx/nginx.conf:ro nginx:stable &
sleep 2
for i in 1 2 3 4 5 6; do curl -s http://127.0.0.1:8080/; done
```

Expected output: only `backend 9001` and `backend 9002` appear, with 9001 twice as often as 9002 (weights 2 and 1), because 9003 is a `backup`:

```text
backend 9001
backend 9002
backend 9001
backend 9001
backend 9002
backend 9001
```

Stop `backend 9001` and repeat: nginx marks it failed after a connection error and the requests flow to 9002, then to the backup 9003 if 9002 also stops.

### 2. Caddy with automatic HTTPS

Caddy needs a real domain pointing at the server (see [[dns-and-hosting]]) and ports 80 and 443 open. The whole `Caddyfile`:

```text
app.example.com {
	encode zstd gzip                      # compress responses
	handle /static/* {
		root * /srv/site                  # serve files from disk
		file_server
	}
	reverse_proxy 127.0.0.1:9001 127.0.0.1:9002 {
		lb_policy least_conn              # also: round_robin, random, ip_hash, cookie
		health_uri /healthz               # active health check
		health_interval 10s
	}
}
```

```bash
caddy run --config Caddyfile     # or: caddy start; caddy reload after edits
curl -I https://app.example.com/ # expect HTTP/2 200 and a valid Let's Encrypt or ZeroSSL certificate
```

Caddy obtains and renews the certificate itself and sends `X-Forwarded-For` and `X-Forwarded-Proto` automatically. That is the entire TLS setup.

### 3. HAProxy with health checks and sticky cookie

```text
# haproxy.cfg
defaults
  mode http
  timeout connect 3s
  timeout client  30s
  timeout server  30s

frontend web
  bind *:8081
  default_backend app

backend app
  balance roundrobin
  option httpchk GET /healthz               # active health check on every server
  cookie SERVERID insert indirect nocache   # sticky sessions via a cookie HAProxy sets
  server s1 127.0.0.1:9001 check cookie s1  # "check" enables the health check
  server s2 127.0.0.1:9002 check cookie s2
```

```bash
haproxy -c -f haproxy.cfg                  # validate: prints "Configuration file is valid"
haproxy -f haproxy.cfg &
curl -s -c jar.txt http://127.0.0.1:8081/  # first request: no cookie yet, gets backend 9001 or 9002 and stores SERVERID
for i in 1 2 3; do curl -s -b jar.txt http://127.0.0.1:8081/; done   # always the same backend now
```

The three repeated requests print the same backend line each time; without `-b jar.txt` they would alternate. If the stuck server's health check fails, HAProxy redistributes the client to the other server.

## Pitfalls

- **Trusting `X-Forwarded-For` blindly.** Clients can send fake headers. Configure the app or proxy to trust them only from known proxy IPs (nginx `set_real_ip_from`, Express `trust proxy`), and use the right hop of the list.
- **Backend sees `http` and generates broken links or redirect loops.** After TLS termination the app thinks the request was insecure. Forward `X-Forwarded-Proto` and make the framework honour it.
- **Missing or default timeouts.** Without `proxy_connect_timeout`, `proxy_read_timeout` and similar settings, slow backends pile up connections. Set explicit timeouts, and raise them deliberately for long uploads or streaming.
- **Not allowing WebSocket upgrades.** nginx needs `proxy_http_version 1.1`, `proxy_set_header Upgrade $http_upgrade` and `proxy_set_header Connection "upgrade"` for WebSockets, or connections drop.
- **Relying on sticky sessions for correctness.** A server restart or scale-down loses its sessions. Store sessions in a shared store and treat stickiness as an optimisation.
- **Making the proxy a single point of failure.** Run at least two instances behind a floating IP or managed balancer, and monitor them.
- **Wrong algorithm for the workload.** Round robin with very uneven request costs overloads some servers; prefer least connections, and use consistent hashing for caches.

> **Note:** nginx caches the IP address of an upstream hostname when it starts (open-source nginx resolves it only at load time unless you use a variable with a `resolver`). If your backends' IPs change, for example in containers, reload nginx or use a resolver-aware configuration, otherwise you will get 502 errors that vanish after a reload.

## Revision questions

<details>
<summary>What is the difference between a forward proxy and a reverse proxy?</summary>

A forward proxy sits in front of clients and sends their outbound requests to the internet, hiding the clients from servers. A reverse proxy sits in front of servers and receives inbound requests for them, hiding the servers from clients. Both relay traffic, but they act on behalf of different parties.

</details>

<details>
<summary>Why put nginx or Caddy in front of an app server that already speaks HTTP?</summary>

The proxy handles TLS, compression, static files, request limits and slow clients, so the app does not have to. It gives one entry point for routing, logging and load balancing across several instances, and lets you restart or replace app servers without exposing them.

</details>

<details>
<summary>Compare round robin, least connections and IP hash.</summary>

Round robin cycles through servers regardless of load and works well when requests are similar. Least connections sends each request to the server with the fewest open connections, which suits uneven or long-lived requests. IP hash maps a client IP to a fixed backend, giving crude stickiness, but users behind a shared NAT all land on one server.

</details>

<details>
<summary>What is TLS termination and what are its trade-offs compared with passthrough?</summary>

Termination means the proxy decrypts HTTPS, so it can inspect and route HTTP and manage certificates centrally, but the hop to the backend is plain text unless re-encrypted. Passthrough forwards encrypted bytes untouched at layer 4, which keeps end-to-end encryption but prevents routing by path or header and leaves certificates on every backend.

</details>

<details>
<summary>Why are sticky sessions considered a workaround rather than a good design, and what is the alternative?</summary>

They tie a user to one server, causing uneven load and lost sessions on restart or scale-in. The alternative is stateless app servers with sessions in a shared store such as Redis or in signed tokens, so any server can handle any request.

</details>

<details>
<summary>How does a load balancer know a backend is unhealthy?</summary>

Passive checks count failed or timed-out real requests and eject the server after a threshold. Active checks send periodic probes, such as `GET /healthz`, and mark the server down after consecutive failures, then back up after consecutive successes.

</details>

## Related

- [[how-the-web-works]] for the end-to-end request journey
- [[dns-and-hosting]] for pointing a domain at your proxy and choosing hosting
- [[http-fundamentals]] for the headers and methods the proxy is forwarding
- [[caching]] for caching responses at the proxy and shared session stores
- [[system-design]] for scaling a service behind a load balancer
- [[devops/networking-basics]] for layers, ports and TCP behind layer 4 and 7
- [[devops/kubernetes-networking-storage]] for Ingress controllers
