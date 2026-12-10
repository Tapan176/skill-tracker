---
title: "Nginx, reverse proxies and load balancing"
summary: "Use nginx as a web server and reverse proxy: server blocks, upstream pools and balancing methods, caching, TLS settings and rate limiting, plus HAProxy and cloud load balancers and the L4 versus L7 distinction."
parent: networking-basics
order: 20
level: intermediate
tags: [devops, networking, nginx, load-balancing, haproxy]
updated: 2026-12-09
sources:
  - https://nginx.org/en/docs/
  - https://nginx.org/en/docs/http/ngx_http_upstream_module.html
  - https://nginx.org/en/docs/http/ngx_http_proxy_module.html
  - https://nginx.org/en/docs/http/ngx_http_limit_req_module.html
  - https://docs.haproxy.org/
  - https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html
---

## TL;DR

**nginx** (pronounced "engine-x") is a fast event-driven server that serves static files, acts as a **reverse proxy** in front of your application, and balances requests across several backends defined in an `upstream` block. It also terminates TLS, caches responses and rate-limits abusers. **HAProxy** and cloud load balancers do similar work, and the key choice is **L4** (forward TCP connections without reading HTTP) versus **L7** (understand HTTP and route by host, path or header).

## Explained simply

### The problem, before any jargon

Your web app runs on one server. Traffic grows, the server is busy all day, and when you restart it to deploy a new version, every user gets an error for thirty seconds. The obvious fix is to run the app on three servers. But users type one address, `example.com`, not three. Something has to stand at that one address, accept every request, and hand each one to a server that is alive and not overloaded. It should also handle the boring jobs every app needs: encryption (HTTPS), serving plain files, blocking someone who sends a thousand requests a second.

That "something" is a **reverse proxy**, and when it spreads work across several servers it is called a **load balancer**. **nginx** (pronounced "engine-x") is the most widely used program for this job.

### The picture to keep in your head

Picture a restaurant with one host stand at the entrance and several kitchens behind a wall.

- The **host stand** is nginx. Guests (browsers) only ever talk to the host. They never see the kitchens. A server that sits in front of other servers like this is a **reverse proxy**.
- The **kitchens** are your app servers, called **backends** (or **upstreams**). The list of kitchens the host may use is an **upstream pool**.
- The host reads the booking name to decide which restaurant section the guest belongs to. In nginx, each website is a **server block**, chosen by the domain name the browser asked for (sent in the `Host` header).
- Inside a section, the host looks at the order to decide what to do with it: `/images/` might be served straight from a shelf (static files), `/api/` is sent to a kitchen. Each of these rules is a **location**.
- How the host picks a kitchen is the **balancing method**. **Round robin** means kitchen A, then B, then C, then A again. **Least connections** means whichever kitchen has the fewest orders in progress right now.
- If a kitchen stops answering, the host notices after a couple of failed deliveries and skips it for a while. That is a **passive health check**: nginx only learns a backend is down when a real request to it fails.
- The host keeps a tray of popular dishes ready (a **cache**) and refuses to let one guest place fifty orders a second (**rate limiting**).

Where the analogy breaks: a real host walks the guest to a table once. nginx stays in the middle of every request and reply, relaying them, which is why it can also decrypt HTTPS (**TLS termination**) and add or rewrite headers.

### Step by step: six requests, then a kitchen fails

Here is a pool of three backends on one machine, each answering with its own port number:

```nginx
upstream app_pool {
    server 127.0.0.1:9001;
    server 127.0.0.1:9002;
    server 127.0.0.1:9003 max_fails=2 fail_timeout=10s;
}
server {
    listen 8080;
    location / {
        proxy_pass http://app_pool;
        proxy_next_upstream error timeout http_502;
    }
}
```

`proxy_pass` means "forward this request to the pool". `proxy_next_upstream` means "if a backend errors or times out, try the next one instead of failing".

1. You test the file with `nginx -t` and apply it with `systemctl reload nginx`. Reload swaps in the new config without dropping open connections.
2. You send six requests to port 8080. Round robin, the default, rotates through the pool:

| Request | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| Backend | 9001 | 9002 | 9003 | 9001 | 9002 | 9003 |

3. You kill backend 9002. The next request that nginx sends there fails to connect.
4. Because of `proxy_next_upstream`, nginx quietly retries that request on another backend. The user still gets a normal reply.
5. nginx marks 9002 as failed and stops sending it traffic for a while (9002 has no settings of its own, so the defaults apply: 1 failure marks it down for 10 seconds). After that it tries 9002 again in case it came back.
6. Six more requests now alternate: 9001, 9003, 9001, 9003, 9001, 9003. Capacity dropped by a third, but nobody saw an error.

Two other parameters appeared above: `max_fails=2 fail_timeout=10s` on 9003 means "two failures within 10 seconds mark it down for 10 seconds". You could also add `weight=3` to a stronger server to give it three times the traffic, or `backup` to a server that is used only when all the others are down.

### Things nginx does at the front door

- **HTTPS.** nginx holds the certificate, decrypts traffic from browsers and talks plain HTTP to backends on a private network. You set it up once instead of in every app. A second server block on port 80 usually just redirects everything to HTTPS.
- **Passing the real visitor along.** Because nginx makes the request to the backend, the backend sees nginx's address as the client. nginx adds headers such as `X-Forwarded-For` (the original client IP) and `X-Forwarded-Proto` (was it HTTPS?) so the app can still log and decide correctly.
- **Caching.** With `proxy_cache`, nginx stores a backend reply on disk and hands out copies until it expires. A header like `X-Cache-Status` shows `MISS` the first time and `HIT` afterwards.
- **Rate limiting.** `limit_req` lets each client IP make, say, 2 requests per second, with a **burst** allowance for short spikes. With a rate of 2 per second and `burst=5`, twelve instant requests give six successes (1 plus the burst of 5) and six rejections with status 429 "Too Many Requests".

### Reading only the envelope, or the whole letter

Load balancers come in two kinds, named after layers of the network model. A **layer 4 (L4)** balancer only looks at the envelope: IP address and port. It forwards whole connections without understanding what is inside, so it is fast and works for any protocol, including databases. A **layer 7 (L7)** balancer opens the letter: it reads the HTTP request, so it can send `/api/` to one pool and `/static/` to another, add headers, cache and rate-limit. nginx does L7 in its `http` section and L4 in its `stream` section. **HAProxy** is a dedicated balancer that does both and has active health checks (it probes backends on a schedule instead of waiting for failures). Cloud providers sell managed versions, such as AWS's Application Load Balancer (L7) and Network Load Balancer (L4).

### When you will meet this

- A server has `/etc/nginx/nginx.conf` and files in `conf.d/` or `sites-enabled/`: every edit should be followed by `nginx -t` before a reload.
- Your app logs show every visitor with the same IP address: the proxy headers are missing or the app does not trust them.
- Users get "502 Bad Gateway": nginx is up, but it could not get a good reply from any backend.
- A deploy should cause no downtime: you take one backend out of the pool, update it, put it back, then repeat.
- A login page is being hammered by a bot: a `limit_req` rule on that one location stops it.

## Core idea

### Web server, reverse proxy, load balancer

- A **web server** answers HTTP requests itself, typically by reading files from disk (HTML, JS, images).
- A **forward proxy** sits in front of clients and fetches things from the internet on their behalf. A **reverse proxy** sits in front of servers: clients talk to nginx, and nginx forwards the request to a hidden **backend** (also called **origin** or **upstream**), then relays the reply.
- A **load balancer** is a reverse proxy with several backends. It picks one per request or connection, removes unhealthy ones, and lets you add capacity (**horizontal scaling**) and deploy without downtime.

Why put nginx in front of an app (Node, Python, Go, Java)? It handles slow clients and thousands of idle connections cheaply, terminates TLS in one place, serves static files without waking the app, adds caching and rate limits, and lets you restart backends one at a time. It uses an **event-driven** architecture: a few **worker processes**, each handling many connections with non-blocking I/O, rather than one thread per connection. Set `worker_processes auto;` to match CPU cores.

### Configuration structure

nginx reads `/etc/nginx/nginx.conf`, which usually includes `conf.d/*.conf` or `sites-enabled/*`. The language is built from **directives** (`name value;`) grouped into nested **contexts** (blocks in braces):

```mermaid
flowchart TD
    M["main context<br/>worker_processes, user"] --> E["events<br/>worker_connections"]
    M --> H["http<br/>shared settings, upstream, caches"]
    H --> U["upstream<br/>backend pool"]
    H --> S1["server<br/>example.com"]
    H --> S2["server<br/>api.example.com"]
    S1 --> L1["location /<br/>static files"]
    S2 --> L2["location /api/<br/>proxy_pass"]
    M --> ST["stream<br/>raw TCP and UDP"]
```

Inheritance matters: a directive set in `http` applies to every `server` below unless overridden. Some directives, like `proxy_set_header` and `add_header`, are **not additive**: defining any in a lower context discards all inherited ones from above.

### Server blocks and location matching

A **server block** is one virtual host. nginx chooses it by the port in `listen` and then by the request's `Host` header matched against `server_name`; if nothing matches, the **default server** (the first one, or the one marked `default_server`) answers. Inside it, `location` blocks choose how to handle the path. Matching priority:

1. `location = /exact` exact match wins immediately.
2. `location ^~ /prefix` longest prefix with `^~` stops regex checks.
3. `location ~ \.php$` (case-sensitive regex) and `~*` (case-insensitive), the first regex that matches in file order.
4. `location /prefix` plain prefix; the longest one is the fallback.

Handy directives: `root /var/www/site;` and `index index.html;` for static content, `try_files $uri $uri/ /index.html;` (serve a file, else a directory, else fall back; the standard pattern for single-page apps), `return 301 https://$host$request_uri;` for redirects, and `rewrite` for more complex rules. After editing, **always** run `nginx -t` (syntax test), then `nginx -s reload` or `systemctl reload nginx`, which applies the config gracefully without dropping connections.

### Reverse proxy directives

`proxy_pass http://backend;` forwards the request. Because the backend sees nginx as the client, you pass original details in headers:

```nginx
location /api/ {
    proxy_pass http://app_pool;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_http_version 1.1;           # needed for keepalive to upstream and WebSockets
    proxy_read_timeout 60s;
}
```

A subtle rule: `proxy_pass http://app_pool;` (no URI) forwards the original path unchanged; `proxy_pass http://app_pool/;` (with a trailing slash) replaces the matched `location` prefix with `/`. For **WebSockets**, add `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`.

### Upstreams and balancing methods

An **upstream** block defines a named pool:

```nginx
upstream app_pool {
    least_conn;                                   # balancing method
    server 10.0.1.11:8080 weight=3;               # gets 3x the traffic
    server 10.0.1.12:8080 max_fails=3 fail_timeout=30s;
    server 10.0.1.13:8080 backup;                 # used only when the others are down
    keepalive 32;                                 # reuse connections to backends
}
```

| Method | Directive | Behaviour | Good for |
| --- | --- | --- | --- |
| **Round robin** | (default) | Rotate through servers in order, honouring `weight` | Similar, stateless requests |
| **Least connections** | `least_conn;` | Send to the server with fewest active connections | Uneven request durations |
| **IP hash** | `ip_hash;` | Same client IP always maps to the same server | Crude **session stickiness** |
| **Generic hash** | `hash $request_uri consistent;` | Hash any variable; `consistent` limits reshuffling when servers change | Cache locality |
| **Random** | `random two least_conn;` | Pick two at random, choose the less loaded | Large pools, multiple LBs |

**Health checks.** Open-source nginx does **passive** checking: after `max_fails` failed attempts within `fail_timeout`, a server is skipped for `fail_timeout`. Actively probing backends with a dedicated health endpoint is a feature of NGINX Plus (the commercial product) and of HAProxy. `proxy_next_upstream error timeout http_502 http_503;` retries another backend, but be careful retrying non-idempotent requests like POST. **Session persistence** for stateful apps is better solved by moving sessions to Redis or a database than by sticky routing.

### Caching

`proxy_cache` stores backend responses on disk so repeated requests skip the app. Define the cache in `http` and enable it in a location:

```nginx
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=appcache:10m max_size=1g inactive=60m use_temp_path=off;

location /api/public/ {
    proxy_cache appcache;
    proxy_cache_valid 200 301 10m;               # how long good responses stay fresh
    proxy_cache_valid 404 1m;
    proxy_cache_use_stale error timeout updating http_500 http_502 http_503;
    add_header X-Cache-Status $upstream_cache_status;   # HIT, MISS, EXPIRED, STALE...
    proxy_pass http://app_pool;
}
```

By default nginx respects the backend's `Cache-Control` and `Expires` headers and does not cache responses that set cookies, so check `X-Cache-Status` rather than assuming. `proxy_cache_use_stale` serves old copies when the backend is down, which can save you during an outage. For static assets, simply set `expires 30d;` and let browsers cache.

### TLS configuration

nginx commonly **terminates TLS**: it decrypts HTTPS from clients and talks plain HTTP to backends on a private network (**TLS offloading**). Use certificates from [[ssh-and-tls]].

```nginx
server {
    listen 443 ssl;
    http2 on;                                      # nginx 1.25.1 and newer; older: "listen 443 ssl http2;"
    server_name example.com;
    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;
    add_header Strict-Transport-Security "max-age=31536000" always;
}
server {
    listen 80;
    server_name example.com;
    return 301 https://$host$request_uri;          # force HTTPS
}
```

Mozilla's SSL Configuration Generator gives vetted cipher lists per nginx and OpenSSL version. **HTTP/3** over QUIC is supported by nginx 1.25 and newer builds with the `listen 443 quic reuseport;` directive plus an `Alt-Svc` header. `ssl_stapling` (OCSP stapling) no longer helps with Let's Encrypt certificates, because the CA stopped issuing OCSP responses in 2025.

### Rate limiting

`limit_req` (requests per second) and `limit_conn` (concurrent connections) protect against bursts and brute force. They use the **leaky bucket** idea: requests drain at a fixed rate and a limited **burst** queue absorbs spikes.

```nginx
limit_req_zone $binary_remote_addr zone=perip:10m rate=5r/s;   # 10 MB of state, 5 requests/s per IP
server {
    location /login {
        limit_req zone=perip burst=10 nodelay;                  # allow 10 extra at once, reject beyond
        limit_req_status 429;                                   # Too Many Requests instead of 503
        proxy_pass http://app_pool;
    }
}
```

Behind another proxy or CDN, `$remote_addr` is the proxy's address, so use the `real_ip` module (`set_real_ip_from`, `real_ip_header X-Forwarded-For`) first, or every user shares one bucket.

### HAProxy and cloud load balancers

**HAProxy** is a dedicated, very high-performance load balancer and proxy for TCP and HTTP, famous for rich **active health checks**, detailed stats and ACL-based routing. A minimal configuration has `frontend` (where it listens), `backend` (the pool) and `defaults`, with `balance roundrobin|leastconn|source` and `server web1 10.0.1.11:8080 check`. nginx is stronger at serving and caching content; HAProxy is stronger as a pure balancer. Many deployments use both, or neither (a cloud service instead).

**Cloud load balancers** are managed services: AWS **Application Load Balancer** (ALB, L7), **Network Load Balancer** (NLB, L4), and **Gateway Load Balancer** (for appliances); Google Cloud Load Balancing and Azure Load Balancer and Application Gateway are the counterparts. They give you managed scaling, built-in health checks, multi-AZ distribution and certificate integration (AWS Certificate Manager, for example) without patching servers. See [[aws-core]]. Inside Kubernetes the equivalents are Services and Ingress controllers (often nginx or Envoy based), covered in [[kubernetes-networking-storage]].

### Layer 4 versus layer 7

Layers refer to the OSI model: **layer 4** is transport (TCP and UDP: IPs and ports), **layer 7** is application (HTTP and friends).

| Aspect | L4 load balancer | L7 load balancer |
| --- | --- | --- |
| Sees | IP, port, TCP flags | Full HTTP: host, path, headers, cookies |
| Routing decisions | By address and port only | By host, path, header, method, cookie |
| TLS | Passes encrypted bytes through (or terminates in some products) | Typically terminates and re-encrypts if needed |
| Speed and overhead | Lower latency, higher throughput | More CPU, more features |
| Extra features | Static IPs, any protocol (databases, MQTT, game traffic) | Rewrites, redirects, WAF, caching, gRPC and WebSocket awareness, auth |
| Examples | NLB, nginx `stream`, HAProxy `mode tcp` | ALB, nginx `http`, HAProxy `mode http` |

```mermaid
flowchart LR
    C["Clients"] --> L7["L7 load balancer<br/>reads HTTP"]
    L7 -->|"/api/*"| A["API pool"]
    L7 -->|"/static/*"| B["Static pool"]
    C2["DB clients"] --> L4["L4 load balancer<br/>ports only"]
    L4 --> P1["Postgres replica 1"]
    L4 --> P2["Postgres replica 2"]
```

Use L7 for web and API traffic where routing by path or host is useful; use L4 for non-HTTP protocols, extreme throughput, or when you want end-to-end encryption to the backend with zero inspection. nginx can do both: the `http` context is L7 and the `stream` context proxies raw TCP/UDP.

## Example

### Example 1: serve a static site and a redirect, test the config

```bash
# Debian/Ubuntu. On RHEL-family use dnf and the same config path: /etc/nginx/conf.d/
sudo apt-get install -y nginx
sudo mkdir -p /var/www/demo && echo '<h1>Hello from nginx</h1>' | sudo tee /var/www/demo/index.html

sudo tee /etc/nginx/conf.d/demo.conf >/dev/null <<'EOF'
server {
    listen 80;
    server_name demo.local;
    root /var/www/demo;
    index index.html;

    location / {
        try_files $uri $uri/ =404;        # serve the file or a clean 404
    }
    location = /old {
        return 301 /;                      # exact-match redirect
    }
}
EOF

sudo nginx -t                              # ALWAYS validate before reloading
sudo systemctl reload nginx                # graceful: no dropped connections

curl -i -H 'Host: demo.local' http://127.0.0.1/          # fake the Host header, no DNS needed
curl -sI -H 'Host: demo.local' http://127.0.0.1/old | head -3
```

Expected output:

```text
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
HTTP/1.1 200 OK
Server: nginx/1.28.0
Content-Type: text/html
Content-Length: 26

<h1>Hello from nginx</h1>
HTTP/1.1 301 Moved Permanently
Server: nginx/1.28.0
Location: http://demo.local/
```

(Version strings vary with your distribution.)

### Example 2: load balance three backends with failover

Start three throwaway backends on one machine, then put nginx in front.

```bash
# three tiny HTTP servers, each answers with its own port number
for p in 9001 9002 9003; do
  mkdir -p /tmp/be$p && echo "backend $p" > /tmp/be$p/index.html
  (cd /tmp/be$p && python3 -m http.server $p --bind 127.0.0.1 >/dev/null 2>&1 &)
done

sudo tee /etc/nginx/conf.d/lb.conf >/dev/null <<'EOF'
upstream app_pool {
    server 127.0.0.1:9001;
    server 127.0.0.1:9002;
    server 127.0.0.1:9003 max_fails=2 fail_timeout=10s;   # passive health check
}
server {
    listen 8080;
    location / {
        proxy_pass http://app_pool;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_next_upstream error timeout http_502;       # retry another backend on failure
    }
}
EOF
sudo nginx -t && sudo systemctl reload nginx

echo "--- 6 requests, round robin"
for i in $(seq 6); do curl -s http://127.0.0.1:8080/; done

echo "--- stop backend 9002, requests still succeed"
pkill -f 'http.server 9002'
for i in $(seq 6); do curl -s http://127.0.0.1:8080/; done
```

Expected output:

```text
--- 6 requests, round robin
backend 9001
backend 9002
backend 9003
backend 9001
backend 9002
backend 9003
--- stop backend 9002, requests still succeed
backend 9001
backend 9003
backend 9001
backend 9003
backend 9001
backend 9003
```

(The very first request after the kill may be silently retried on another backend thanks to `proxy_next_upstream`, so the client never sees an error.) Clean up with `pkill -f 'http.server 900'`. Add `least_conn;` at the top of the upstream to try the other method.

```mermaid
sequenceDiagram
    participant C as Client
    participant N as nginx
    participant A as Backend A
    participant B as Backend B
    C->>N: GET /
    N->>A: forward request
    A-->>N: no response, timeout
    Note over N: mark A failed, fail_timeout starts
    N->>B: retry on next upstream
    B-->>N: 200 OK
    N-->>C: 200 OK
```

### Example 3: cache, rate limit and TLS in one server

```bash
sudo tee /etc/nginx/conf.d/edge.conf >/dev/null <<'EOF'
proxy_cache_path /var/cache/nginx/app keys_zone=appcache:10m max_size=500m inactive=30m;
limit_req_zone $binary_remote_addr zone=perip:10m rate=2r/s;

server {
    listen 443 ssl;
    http2 on;                                  # nginx 1.25.1+
    server_name app.example.com;
    ssl_certificate     /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    location /api/ {
        limit_req zone=perip burst=5 nodelay;  # 2 req/s steady, bursts of 5 extra
        limit_req_status 429;
        proxy_cache appcache;
        proxy_cache_valid 200 1m;
        add_header X-Cache-Status $upstream_cache_status always;
        proxy_pass http://app_pool;
    }
}
server {
    listen 80;
    server_name app.example.com;
    return 301 https://$host$request_uri;
}
EOF
sudo nginx -t && sudo systemctl reload nginx

# cache: first request MISS, second HIT
curl -sI https://app.example.com/api/public | grep -i x-cache-status
curl -sI https://app.example.com/api/public | grep -i x-cache-status

# rate limit: fire 12 rapid requests and show only the status codes
for i in $(seq 12); do curl -s -o /dev/null -w '%{http_code} ' https://app.example.com/api/ping; done; echo
```

Expected output:

```text
X-Cache-Status: MISS
X-Cache-Status: HIT
200 200 200 200 200 200 429 429 429 429 429 429
```

The first six requests pass (1 immediately plus a burst of 5), and the rest are rejected with `429` until the bucket drains at 2 requests per second.

## Pitfalls

- **Reloading without testing.** A syntax error in a reload is rejected (the old config keeps running), but a restart with a bad file takes the site down. Run `nginx -t` first, and prefer `reload` over `restart`.
- **Losing the real client IP.** Backends see nginx's address unless you forward `X-Forwarded-For` and `X-Real-IP` and make the app trust them only from known proxies. For rate limits behind a CDN, configure the `real_ip` module.
- **Trailing-slash and location mistakes.** `proxy_pass http://pool;` versus `proxy_pass http://pool/;` produce different upstream paths, and a regex `location` can win over your prefix. Test with `curl -v` and check backend access logs, and use `nginx -T` to dump the whole effective config.
- **Non-additive `add_header` and `proxy_set_header`.** Defining one in a nested block silently drops the inherited ones, a common cause of missing security headers or `Host`. Repeat the full set, or manage them with `include` files.
- **Retrying non-idempotent requests.** `proxy_next_upstream` can replay a POST on another backend after a timeout, causing duplicate orders. Limit it with `proxy_next_upstream_tries`, restrict to errors that occur before the request was sent, and make endpoints idempotent.
- **Sticky sessions as a crutch.** `ip_hash` breaks when many users share a NAT IP and when the pool changes. Store sessions in a shared store, or use cookie-based stickiness from a proper L7 balancer when you really must.
- **Single point of failure.** One nginx box in front of a redundant pool is itself unredundant. Run two behind a floating IP (keepalived/VRRP), DNS, or a cloud load balancer, and monitor it.
- **Expecting active health checks from open-source nginx.** Passive checks only notice a dead backend when a real user request fails. If you need probes, use HAProxy, NGINX Plus, or a cloud LB, and expose a cheap `/healthz` endpoint on your app.

> **Note:** In a container or Kubernetes setup you rarely edit `nginx.conf` on a server. You mount the config as a file (or ConfigMap) and run `nginx -t` in CI, so the same validation protects every release.

## Revision questions

<details>
<summary>What is the difference between a forward proxy and a reverse proxy?</summary>

A forward proxy sits in front of clients and makes outbound requests for them (for example a corporate web filter). A reverse proxy sits in front of servers: clients think they are talking to it, and it forwards requests to hidden backends, adding TLS termination, caching, balancing and protection.

</details>

<details>
<summary>How does nginx choose which `server` and which `location` handles a request?</summary>

It first matches the listening port, then picks the `server` whose `server_name` matches the `Host` header (otherwise the default server). Within it, an exact `=` location wins, then the longest `^~` prefix, then the first matching regex in file order, and finally the longest plain prefix.

</details>

<details>
<summary>Compare round robin, least connections and ip_hash. When would you choose each?</summary>

Round robin rotates evenly and suits similar, short stateless requests. Least connections favours the backend with the fewest active requests, which suits requests of uneven duration. `ip_hash` pins each client IP to one backend for crude stickiness, but it distributes unevenly behind NAT and reshuffles when servers change.

</details>

<details>
<summary>How does open-source nginx detect a failed backend, and what does that mean for users?</summary>

Passively: after `max_fails` failed attempts within `fail_timeout` it marks the server unavailable for `fail_timeout`. The first failures are real user requests, so use `proxy_next_upstream` to retry elsewhere, or use active health checks in HAProxy, NGINX Plus or a cloud load balancer.

</details>

<details>
<summary>What is the difference between L4 and L7 load balancing, and give an example of each.</summary>

L4 balances TCP or UDP connections by IP and port without understanding the protocol (AWS NLB, nginx `stream`, HAProxy `mode tcp`); it is fast and protocol-agnostic. L7 parses HTTP, so it can route by host, path, header or cookie, terminate TLS and apply WAF or rewrite rules (AWS ALB, nginx `http`, HAProxy `mode http`).

</details>

<details>
<summary>What does `limit_req zone=perip burst=10 nodelay` do?</summary>

Requests are measured per client IP against the zone's rate (for example 5 per second). Up to 10 excess requests above that rate are accepted immediately (`nodelay`) rather than queued and slowed down, and anything beyond the burst is rejected with the configured status (503 by default, or 429 with `limit_req_status 429`).

</details>

## Related

- [[networking-basics]] for IPs, ports, DNS and HTTP, which everything here builds on
- [[ssh-and-tls]] for obtaining and understanding the certificates nginx serves
- [[docker-compose]] for running nginx plus several app containers together
- [[kubernetes-networking-storage]] for Services and Ingress, the cluster version of load balancing
- [[aws-core]] for ALB and NLB in AWS
- [[deployment-strategies]] for blue-green and canary releases that rely on a load balancer
