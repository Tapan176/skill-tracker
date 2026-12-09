---
title: "Proxies, load balancers and tunnels"
summary: "Forward, reverse, transparent and SOCKS proxies, L4 vs L7 load balancing, algorithms, health checks, TLS termination, X-Forwarded-For and the PROXY protocol, HTTP CONNECT, and tunnels such as SSH, VPN and Cloudflare Tunnel."
parent: null
order: 110
level: intermediate
tags: [networking, proxy, load-balancing, http]
updated: 2026-12-08
sources:
  - https://www.rfc-editor.org/rfc/rfc9110#name-connect
  - https://www.rfc-editor.org/rfc/rfc7239
  - https://www.haproxy.org/download/3.0/doc/proxy-protocol.txt
  - https://nginx.org/en/docs/http/load_balancing.html
  - https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/overview
  - https://datatracker.ietf.org/doc/html/rfc1928
---

## TL;DR

A **proxy** is a middleman that forwards traffic on behalf of someone else. A **forward proxy** acts for clients (egress, filtering, anonymity); a **reverse proxy** acts for servers (TLS termination, caching, routing, load balancing). A **load balancer** is a reverse proxy (or packet forwarder) that spreads requests over many backends and removes unhealthy ones, at **L4** (TCP/UDP) or **L7** (HTTP). When a proxy hides the client address you need `X-Forwarded-For`, `Forwarded` or the PROXY protocol to recover it.

## Core idea

Without a proxy, a client opens a connection straight to the server. A proxy inserts itself into the path, creating **two connections**: client to proxy, and proxy to destination. That single idea enables almost everything below.

```mermaid
flowchart LR
  subgraph Forward["Forward proxy (acts for clients)"]
    C1[Client] --> FP[Proxy] --> Net[Internet]
  end
  subgraph Reverse["Reverse proxy (acts for servers)"]
    Net2[Internet] --> RP[Proxy / LB] --> B1[Backend A]
    RP --> B2[Backend B]
  end
```

### Types of proxies

| Type | Who configures it | What it does | Example |
| --- | --- | --- | --- |
| **Forward (explicit) proxy** | The client (browser/OS/env var `HTTPS_PROXY`) | Client sends requests to the proxy, which fetches on its behalf. Used for corporate filtering, auditing, caching, egress allow-lists, hiding client IP. | Squid, Zscaler, mitmproxy |
| **Transparent (intercepting) proxy** | Nobody on the client; the network redirects traffic (iptables, WCCP, router) | Same as forward, but clients are unaware. Cannot see inside HTTPS without breaking TLS. | ISP caches, captive portals |
| **Reverse proxy** | The server operator | Sits in front of servers; clients think it is the origin. TLS termination, caching, compression, auth, routing by host/path, WAF. | NGINX, HAProxy, Envoy, Traefik, Caddy, Apache |
| **API gateway** | The server operator | A reverse proxy plus API features: authn/z, rate limiting, transformation, versions. | Kong, AWS API Gateway, Apigee (see [[system-design/api-gateway-service-discovery]]) |
| **CDN / edge proxy** | The operator, via DNS | Globally distributed reverse proxies that cache and absorb attacks. | Cloudflare, Fastly, CloudFront (see [[system-design/cdn-and-edge]]) |
| **SOCKS proxy** | The client | Protocol-agnostic TCP (and with SOCKS5, UDP) relay at the session layer; no HTTP awareness. SOCKS5 (RFC 1928) adds auth and domain-name resolution at the proxy. | `ssh -D`, Tor, Dante |
| **Sidecar proxy** | The platform | A reverse and forward proxy next to each app instance for service mesh traffic: mTLS, retries, telemetry. | Envoy in Istio, Linkerd2-proxy (see [[devops/service-mesh]]) |
| **Anonymizing / residential proxy** | The client | Routes through third-party IPs; used for privacy or scraping. | Commercial proxy networks |

### Forward proxies and HTTP CONNECT

For plain HTTP, a forward proxy receives a request with an absolute URL (`GET http://example.com/ HTTP/1.1`) and relays it. For HTTPS the proxy cannot read the encrypted bytes, so the client uses the **CONNECT** method (RFC 9110) to ask the proxy to open a raw TCP tunnel:

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Forward proxy
  participant S as example.com
  C->>P: CONNECT example.com:443 HTTP/1.1
  P->>S: TCP connect to port 443
  P-->>C: 200 Connection Established
  C->>S: TLS handshake and HTTPS (opaque to the proxy)
  S-->>C: encrypted response
```

The proxy sees only the destination host and port (and bytes transferred), not the URL or content. Corporate **TLS inspection** works by the proxy presenting its own certificate signed by a company CA that is installed on managed devices (see [[certificates-pki]]); this is deliberate man-in-the-middle with consent. `CONNECT` is also the building block of HTTP/2 and HTTP/3 extended CONNECT used by WebSockets-over-HTTP/2 and **MASQUE** proxies (CONNECT-UDP, CONNECT-IP) that tunnel UDP or IP over HTTP/3 ([[http3-quic]]).

### Reverse proxy duties

A reverse proxy commonly does:

- **TLS termination**: decrypts HTTPS, so backends speak plain HTTP (simpler certificates, central security policy). Alternatives: **TLS passthrough** (proxy forwards encrypted bytes untouched, routing only by SNI) and **re-encryption** (terminate, then open a new TLS connection to the backend, needed for compliance or zero-trust).
- **Routing** by host, path, header or cookie.
- **Caching and compression** of responses, HTTP/2 or HTTP/3 to clients while speaking HTTP/1.1 to backends.
- **Connection pooling/keep-alive** to backends, which absorbs slow clients.
- **Security**: rate limits, WAF rules, request size limits, hiding backend topology.
- **Load balancing** (next section).

For configuring NGINX specifically, see [[backend/web-servers-reverse-proxies]] and [[devops/nginx-load-balancing]]; this page covers the concepts behind them.

### Load balancing: L4 vs L7

A **load balancer (LB)** distributes traffic across a **pool** of backends to increase capacity, availability and allow rolling deployments. The layers refer to the OSI model in [[network-models]].

| | **L4 load balancer** | **L7 load balancer** |
| --- | --- | --- |
| Decides using | IP, port, protocol (TCP/UDP) | Full request: host, path, headers, cookies, gRPC method |
| Connection handling | Passes packets or splices a TCP connection; does not parse payload | Terminates the client connection, opens separate backend connections |
| Speed | Very fast, low overhead, millions of connections | More CPU, richer features |
| TLS | Passthrough, or terminate at LB (then it behaves like L7) | Terminates and inspects |
| Features | Health checks, simple balancing, DDoS absorption | Content routing, rewrites, auth, canary, retries, per-request balancing for HTTP/2 and gRPC |
| Examples | AWS NLB, HAProxy `mode tcp`, IPVS/LVS, Maglev, Katran, Google Cloud network LB | AWS ALB, NGINX, Envoy, HAProxy `mode http`, Traefik |

L4 modes worth knowing:

- **NAT mode**: LB rewrites destination IP; replies must return via the LB.
- **DSR (direct server return)**: LB forwards the request (rewriting only the MAC address or using tunnelling); the backend answers the client directly, so the LB handles only inbound traffic. Great for download-heavy workloads.
- **Anycast + ECMP**: the same IP is advertised from many places; routers spread flows across LBs using hashing (see [[routing-and-bgp]]).

### Balancing algorithms

| Algorithm | How | Good for | Caveat |
| --- | --- | --- | --- |
| **Round robin** | Next backend in turn | Uniform, stateless requests | Ignores load differences |
| **Weighted round robin** | Proportional to weights | Mixed server sizes | Static weights |
| **Least connections** | Backend with fewest active connections | Long or variable requests | Needs connection tracking |
| **Least response time / EWMA** | Fastest recent latency | Heterogeneous backends | Slow-start effects |
| **Power of two choices** | Pick 2 random, choose the less loaded | Large fleets; near-optimal with cheap state | Needs load signal |
| **IP hash / source hash** | Hash of client IP | Cheap stickiness | Bad behind NAT; reshuffles when pool changes |
| **Consistent hashing** | Key maps to a hash ring | Caches, stateful shards | Add/remove moves few keys (see [[system-design/consistent-hashing]]) |
| **Random** | Random backend | Simple | Uneven short term |
| **Ring hash / Maglev** | Hash with minimal disruption | Sticky L4/L7 at scale | Needs consistent config |

**Session affinity (sticky sessions)** pins a user to one backend using a cookie or hash. Prefer stateless backends with shared session storage ([[backend/auth]], [[redis/redis-basics]]), because stickiness hurts balance and failover.

### Health checks, draining and failure handling

- **Active health checks**: the LB probes `/healthz` or opens a TCP connection every few seconds; N failures remove the backend, M successes restore it.
- **Passive checks (outlier detection)**: the LB watches real traffic and ejects backends returning 5xx or timeouts (Envoy outlier detection, NGINX `max_fails`).
- **Connection draining**: when a backend is removed (deploy, scale-in), existing requests finish before it is shut down.
- **Retries and timeouts**: retry only idempotent requests, with a retry budget, to avoid retry storms ([[backend/resilience-patterns]]).
- **Slow start**: ramp traffic gradually onto new or cold backends.
- **Global load balancing**: DNS (GeoDNS, latency-based), anycast or a global edge steers users to regions ([[dns-deep-dive]]).
- Make the LB itself redundant: active/passive pair with VRRP/keepalived, or a managed multi-AZ service.

### Preserving the client address

When a proxy opens a new connection to the backend, the backend sees the proxy's IP. Ways to pass the real client address:

- **`X-Forwarded-For` (XFF)**: de facto header listing client then each proxy: `X-Forwarded-For: 203.0.113.7, 10.0.0.5`. Also `X-Forwarded-Proto` (original scheme) and `X-Forwarded-Host`.
- **`Forwarded`** (RFC 7239): standardised version, `Forwarded: for=203.0.113.7;proto=https;host=example.com`.
- **PROXY protocol** (HAProxy, v1 text and v2 binary): the proxy prepends a small header to the TCP stream carrying the original source and destination addresses. Works for any TCP protocol (including TLS passthrough, where headers are not available) but both sides must be configured to expect it; a backend not expecting it sees garbage and a client sending it unexpectedly breaks the protocol.
- **Transparent proxying / TPROXY, DSR**: preserve addresses at the IP layer.

**Security rule**: the left part of XFF is client-controlled. Anyone can send `X-Forwarded-For: 1.2.3.4`. Trust only the entries added by your own proxies, and configure which upstream proxy IPs are trusted (NGINX `set_real_ip_from`, Express `trust proxy`, Django `SECURE_PROXY_SSL_HEADER`). Use the rightmost-trusted-hop logic; never use raw XFF for rate limiting or access control ([[backend/rate-limiting]]).

### Tunnels

A **tunnel** wraps one protocol's traffic inside another so it can cross a network that would otherwise block or expose it.

| Tunnel | How it works | Typical use |
| --- | --- | --- |
| **HTTP CONNECT** | TCP relay through a proxy | HTTPS through forward proxies |
| **SSH tunnels** | `-L` local forward, `-R` remote forward, `-D` SOCKS | Reach a private DB via a bastion (see [[devops/ssh-and-tls]]) |
| **VPN (WireGuard, IPsec, OpenVPN)** | Encrypted virtual network interface | Site-to-site and remote access |
| **Reverse tunnels (Cloudflare Tunnel, ngrok, Tailscale Funnel)** | An outbound connection from your machine to the provider, which then proxies inbound requests down it | Expose a local or NATed service without opening ports ([[nat-and-firewalls]]) |
| **GRE / VXLAN / Geneve** | Encapsulation of L2/L3 in IP/UDP | Cloud overlay networks, Kubernetes CNIs |
| **MASQUE (CONNECT-UDP/IP)** | Proxying UDP/IP over HTTP/3 | Privacy relays, VPN-like |

## Explained simply

A forward proxy is a personal assistant who makes phone calls for you: the person on the other end only sees the assistant's number. A reverse proxy is a hotel receptionist: guests deal only with the front desk, who routes requests to housekeeping, the kitchen or maintenance, and who checks which staff member is free. An L4 load balancer is a doorman who directs people to the shortest queue without asking what they want; an L7 load balancer reads the request and sends "restaurant booking" to one desk and "laundry" to another. The PROXY protocol is the receptionist slipping a note to staff saying "this guest called from room 12".

## Example

### Minimal reverse proxy and load balancer (NGINX)

```nginx
upstream app {
    least_conn;                       # balancing algorithm
    server 10.0.1.11:8080 max_fails=3 fail_timeout=10s;   # passive health check
    server 10.0.1.12:8080 max_fails=3 fail_timeout=10s;
    keepalive 32;                     # pooled connections to backends
}

server {
    listen 443 ssl;
    http2 on;
    server_name example.com;
    ssl_certificate     /etc/ssl/example.com/fullchain.pem;   # TLS terminates here
    ssl_certificate_key /etc/ssl/example.com/privkey.pem;

    location / {
        proxy_pass http://app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;  # append, do not trust blindly
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### L4 with the PROXY protocol (HAProxy)

```text
frontend tcp_in
    bind :443
    mode tcp
    default_backend web

backend web
    mode tcp
    balance roundrobin
    option tcp-check                        # active health check
    server s1 10.0.1.11:443 check send-proxy-v2   # prepend PROXY v2 header
    server s2 10.0.1.12:443 check send-proxy-v2
```

On the backend NGINX, accept it and use the real address:

```nginx
server {
    listen 443 ssl proxy_protocol;
    set_real_ip_from 10.0.1.0/24;      # only trust the LB subnet
    real_ip_header proxy_protocol;
}
```

### Using a forward proxy and seeing CONNECT

```bash
# Route curl through a proxy (value is a placeholder)
export HTTPS_PROXY="http://proxy.internal.example:3128"
curl -v https://example.com 2>&1 | grep -E "CONNECT|Established|HTTP/"
# > CONNECT example.com:443 HTTP/1.1
# < HTTP/1.1 200 Connection established
# < HTTP/2 200

# SSH SOCKS tunnel through a bastion, then use it
ssh -N -D 1080 bastion.example.com &
curl --socks5-hostname localhost:1080 https://intranet.example/
```

### Worked scenario: why least connections beats round robin

Two backends, requests alternate between 10 ms and 2000 ms jobs. Round robin sends every slow job to backend A (every other request) and every fast job to B, so A has a growing queue while B idles. Least connections sees A with many open connections and sends new work to B. (Illustrative, not a benchmark.)

## Pitfalls

- **Trusting `X-Forwarded-For` from the internet**: attackers spoof it to bypass IP allow-lists or rate limits. Configure trusted proxies explicitly.
- **Enabling PROXY protocol on one side only**: the backend sees `PROXY TCP4 ...` as the start of the request and fails, or an attacker can spoof addresses if the backend accepts PROXY from anyone. Restrict by source IP.
- **L4 balancing of HTTP/2 or gRPC**: one long-lived connection pins all traffic to one backend. Use L7 or client-side balancing ([[grpc-protobuf]]).
- **Single LB as a single point of failure** and ignoring that the LB is also a capacity limit (connections, bandwidth, TLS CPU).
- **Wrong timeouts**: LB idle timeout shorter than the app's keep-alive causes sporadic 502/504; align them (LB idle timeout longer than backend keep-alive).
- **Health check that checks nothing** (`/` returns 200 from cache) or is too deep (checks the database, so a DB blip removes all backends at once). Use shallow liveness plus readiness.
- **Sticky sessions hiding statefulness**: users lose sessions on failover and load becomes uneven.
- **Buffering surprises**: proxy buffering can break streaming (SSE, WebSockets) unless disabled or upgraded properly ([[backend/websockets-realtime]]).

> **Note:** A reverse proxy that terminates TLS means the client-visible scheme is HTTPS while the backend sees HTTP. Apps that build absolute URLs or set `Secure` cookies must read `X-Forwarded-Proto` from a trusted proxy, or they will generate `http://` links and redirect loops.

## Revision questions

<details>
<summary>What is the difference between a forward proxy and a reverse proxy?</summary>

A forward proxy represents clients: clients are configured to send requests through it to reach many external servers (filtering, egress control, anonymity). A reverse proxy represents servers: clients talk to it thinking it is the origin and it routes to backends (TLS termination, caching, load balancing). The direction of trust and who knows about the proxy differ.

</details>

<details>
<summary>Compare L4 and L7 load balancing. When would you pick each?</summary>

L4 balances TCP/UDP connections using addresses and ports only: very fast, protocol-agnostic, good for non-HTTP traffic and huge connection counts. L7 parses the application protocol so it can route by path, host or header, do retries, auth and per-request balancing for HTTP/2/gRPC, at higher CPU cost. Use L4 in front of non-HTTP services or as the outer tier; use L7 for HTTP microservices and canary routing.

</details>

<details>
<summary>How does a backend learn the real client IP behind a load balancer, and how can it be abused?</summary>

Through `X-Forwarded-For`/`Forwarded` headers appended by proxies or through the PROXY protocol header at the TCP layer. The leftmost XFF values are client supplied and can be forged, so the backend must only trust hops added by known proxies, taking the address immediately to the left of the trusted chain.

</details>

<details>
<summary>What happens at the network level when a browser uses an HTTPS forward proxy?</summary>

The browser sends `CONNECT host:443` to the proxy; the proxy opens a TCP connection to the target and replies `200 Connection Established`. From then on it relays opaque bytes, and the browser does the TLS handshake end to end with the origin. The proxy sees only host and port unless it performs TLS inspection with its own CA.

</details>

<details>
<summary>Explain TLS termination vs passthrough vs re-encryption.</summary>

Termination: the LB holds the certificate, decrypts, and talks plain HTTP to backends (L7 features available, simple certs, but internal traffic unencrypted). Passthrough: the LB forwards encrypted bytes, only seeing SNI, so it cannot inspect or route by HTTP details but keeps end-to-end encryption. Re-encryption: terminate, inspect, then open a new TLS connection to the backend, combining L7 features with encrypted internal hops.

</details>

<details>
<summary>Why can least-connections outperform round robin, and what is power of two choices?</summary>

Round robin ignores request cost, so uneven job durations create hotspots. Least connections uses current load as the signal. Power of two choices samples two random backends and picks the less loaded; it gets close to the benefit of global least-loaded without needing global state, and avoids herd behaviour when many LBs act on stale data.

</details>

## Related

- [[backend/web-servers-reverse-proxies]] for the practical NGINX and web server view
- [[devops/nginx-load-balancing]] for configuration recipes
- [[system-design/load-balancing]] for load balancing in system design interviews
- [[tls]] for what terminating or passing through TLS means
- [[certificates-pki]] for certificates, chains and TLS inspection CAs
- [[nat-and-firewalls]] for NAT, port forwarding and why reverse tunnels work
- [[network-security-attacks]] for DDoS and spoofing that proxies help absorb
- [[devops/service-mesh]] for sidecar proxies and mTLS between services
