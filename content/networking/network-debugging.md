---
title: "Network debugging tools"
summary: "A practical toolkit and troubleshooting playbook: ping, traceroute and mtr, dig, curl -v, ss and netstat, ip, tcpdump, Wireshark, nc and openssl s_client, plus a layer-by-layer method to find where a connection fails."
parent: null
order: 130
level: intermediate
tags: [networking, debugging, tools, troubleshooting]
updated: 2026-12-09
sources:
  - https://man7.org/linux/man-pages/man8/ss.8.html
  - https://www.tcpdump.org/manpages/tcpdump.1.html
  - https://www.wireshark.org/docs/wsug_html_chunked/
  - https://curl.se/docs/manpage.html
  - https://linux.die.net/man/1/dig
  - https://www.openssl.org/docs/manmaster/man1/openssl-s_client.html
---

## TL;DR

Network debugging is **isolating the layer** where a request fails: is the name resolved (`dig`), is the host reachable (`ping`, `mtr`), is the port open (`nc`, `ss`), does TLS work (`openssl s_client`), does the application respond (`curl -v`), and what is really on the wire (`tcpdump`, Wireshark)? Work from the bottom up, change one thing at a time, and compare against a working path.

## Explained simply

### The problem, before any jargon

"It does not work" is the worst bug report. A web request passes through many steps: turn a name into an address, find a route to that address, open a connection to a port, agree on encryption, then finally exchange HTTP messages. Any step can fail, and from the outside several of them look identical: a spinner, then an error. Randomly changing things wastes hours.

Network debugging is a method, not a pile of commands. You find out **which step** fails, then investigate only that step. Each common tool answers exactly one question about one step.

### The picture to keep in your head

You sent a package and it never arrived. You check the chain in order:

1. **Does the address exist?** That is DNS, checked with `dig`.
2. **Is the road to town open?** That is reachability and path, checked with `ping`, `traceroute` and `mtr`.
3. **Is the building open and is the front desk staffed?** That is whether the port accepts connections, checked with `nc` (netcat) from outside and `ss` on the server.
4. **Does the guard accept your delivery ID?** That is the TLS handshake and certificate, checked with `openssl s_client`.
5. **Does the person upstairs sign for it?** That is the HTTP response, checked with `curl -v`.
6. **When the story does not add up, watch the CCTV.** That is packet capture with `tcpdump` or Wireshark.

Work from the bottom up. The first step that fails is where to dig.

### Step by step: "api.example.com is unreachable"

Here is a realistic session. The illustrative output is the kind of thing you would see.

1. **DNS.** `dig +short api.example.com` prints `203.0.113.50`. The name resolves, so DNS is fine. (If it printed nothing, or `NXDOMAIN` appeared in the full output, stop here and fix DNS.)
2. **Port.** `nc -vz -w 3 203.0.113.50 443` prints `timed out`.
3. **Read the failure carefully.** There are two very different outcomes. **Connection refused** means a machine answered with a reset: it is reachable but nothing listens on that port. **Timeout** means no answer at all, usually a firewall or security group silently dropping packets, or a routing problem. Here it is a timeout, so packets are being dropped somewhere.
4. **Find where.** Run `mtr -rwc 20 -T -P 443 203.0.113.50` to see the path with TCP probes. Then on the server run `sudo tcpdump -i eth0 -nn 'host 198.51.100.7 and port 443'`, where that address is the client.
5. **Interpret the capture.**
   - No packets arrive: the problem is upstream (a firewall, security group or route).
   - A SYN (connection request) arrives but no SYN-ACK goes out: a host firewall, or nothing is listening.
6. If the port opens, move up: `openssl s_client -connect ... -servername api.example.com` for TLS, then `curl -v` for HTTP.

### Reading one latency number

`curl -o /dev/null -s -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\n' https://example.com` might print `dns=0.012 tcp=0.045 tls=0.110 ttfb=0.320 total=0.335`. The values are cumulative, so subtract:

| Stage | Cumulative | This stage |
| --- | --- | --- |
| DNS | 12 ms | 12 ms |
| TCP connect | 45 ms | 33 ms |
| TLS done | 110 ms | 65 ms |
| First byte | 320 ms | 210 ms |

About 210 ms is the server thinking, so the backend, not the network, is slow.

### Three traps that fool people

- **No ping reply does not mean down.** Many firewalls and cloud security groups drop ICMP (the protocol ping uses).
- **`* * *` in traceroute is often harmless.** A router may just refuse to answer probes. What matters is whether later hops respond and loss persists to the final destination.
- **"Works on the server, not remotely."** In `ss -tlnp`, a service listening on `127.0.0.1` accepts only local clients. `0.0.0.0` means all IPv4 addresses.

### How to spot it

- Name does not resolve: `dig`, `resolvectl query`; compare your resolver with `dig @1.1.1.1`.
- Refused: service down or wrong port; check `ss -tlnp` on the server.
- Timeout: firewall, routing; `mtr` and `tcpdump` on both ends.
- Certificate errors: expiry, missing chain, or a missing `-servername` (SNI).
- Slow but working: `curl -w` timings, then `mtr` for path loss.
- Many connections stuck in `CLOSE_WAIT` in `ss`: your application is not closing sockets.
- Only capture traffic you are authorised to see, since captures can hold credentials.

## Core idea

Every tool answers one question at one layer of the stack ([[network-models]]). Knowing the question avoids random poking.

| Question | Layer | Tool |
| --- | --- | --- |
| Is my interface up, what IP and route do I have? | L2/L3 local | `ip addr`, `ip route`, `ip neigh`, `ifconfig`, `ipconfig` |
| Is the host alive and how slow? | L3 | `ping` |
| Where on the path does it break or slow down? | L3 | `traceroute`, `tracepath`, `mtr` |
| Does the name resolve and to what? | DNS | `dig`, `nslookup`, `host`, `resolvectl` |
| Is something listening locally, who owns the port? | L4 | `ss`, `netstat`, `lsof -i` |
| Can I open a TCP/UDP port remotely? | L4 | `nc`, `nmap`, `telnet`, `curl telnet://` |
| Does the TLS handshake and certificate work? | TLS | `openssl s_client`, `curl -v`, `testssl.sh` |
| What does the HTTP exchange look like? | L7 | `curl -v`, `httpie`, browser DevTools network tab |
| What bytes are actually on the wire? | All | `tcpdump`, Wireshark/`tshark` |
| How fast is the link? | Throughput | `iperf3` |

### ping: reachability and latency

**ping** sends **ICMP echo requests** and measures replies. It reports round trip time (RTT), packet loss and TTL.

```bash
ping -c 4 example.com
# 64 bytes from 93.184.216.34: icmp_seq=1 ttl=56 time=12.3 ms
# 4 packets transmitted, 4 received, 0% packet loss
```

Interpreting: **no reply does not always mean down**, because firewalls and cloud security groups commonly drop ICMP. High variance (jitter) suggests congestion or Wi-Fi problems. `ping -M do -s 1472 host` tests path MTU (don't-fragment bit), useful for tunnel and VPN issues. See [[ip-addressing-subnetting]] and [[tcp]] for MSS/MTU relations. Use `ping -6` or `ping6` for [[ipv6]].

### traceroute and mtr: the path

**traceroute** sends probes with increasing **TTL (hop limit)**. Each router decrements TTL and, at zero, replies with ICMP "time exceeded", revealing its address. Default Linux traceroute uses UDP; `traceroute -I` uses ICMP, `traceroute -T -p 443` uses TCP SYN, which gets through more firewalls.

```bash
traceroute -n example.com
#  1  192.168.1.1     1.1 ms
#  2  10.20.0.1       8.4 ms
#  3  * * *                      # router does not answer probes (normal)
#  4  93.184.216.34   14.0 ms
```

`* * *` often means a router rate-limits or blocks ICMP, not necessarily a fault; what matters is whether later hops respond and whether loss continues to the destination.

**mtr** combines ping and traceroute continuously, showing per-hop loss and latency:

```bash
mtr -rwzc 50 example.com     # report mode, wide, show AS numbers, 50 cycles
# HOST            Loss%  Snt  Last  Avg  Best  Wrst
# 1. router        0.0%   50   1.0   1.1   0.9   2.0
# 2. isp-gw        0.0%   50   8.0   8.4   7.5  15.0
# 3. ???          100.0   50   0.0   0.0   0.0   0.0   <- hidden, ignore if next hops are fine
# 4. example.com   0.0%   50  14.0  14.2  13.1  20.0
```

Rule: loss that appears at one hop but **not** at later hops is ICMP rate limiting and harmless; loss that persists to the final hop is real. Asymmetric routing means the return path can differ (run mtr from both ends).

### dig: DNS

**dig** queries DNS servers directly ([[dns-deep-dive]]).

```bash
dig example.com A +short                 # just the answer
# 93.184.216.34
dig example.com MX
dig @1.1.1.1 example.com AAAA            # ask a specific resolver
dig +trace example.com                   # follow delegation from the root
dig -x 93.184.216.34                     # reverse lookup
dig example.com +noall +answer +ttlunits # see TTLs
```

Look at `status:` (`NOERROR`, `NXDOMAIN` = name does not exist, `SERVFAIL` = resolver or DNSSEC failure), the flags (`aa` authoritative answer, `rd`/`ra`) and TTL. Compare your local resolver with a public one to detect stale cache or split-horizon DNS. `resolvectl query` shows what systemd-resolved does; `getent hosts name` shows what applications using libc actually get, including `/etc/hosts`.

### curl -v: the application layer

```bash
curl -v https://example.com/api/health
# * Host example.com:443 was resolved.
# *   Trying 93.184.216.34:443...
# * Connected to example.com (93.184.216.34) port 443
# * ALPN: curl offers h2,http/1.1
# * SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384
# * Server certificate: subject: CN=example.com; expire date: ...
# > GET /api/health HTTP/2
# < HTTP/2 200
```

The verbose output shows each stage: DNS result, TCP connect, TLS version and certificate, request and response headers. Useful flags:

| Flag | Purpose |
| --- | --- |
| `-I` | HEAD request, headers only |
| `-L` | follow redirects |
| `--resolve host:443:1.2.3.4` | bypass DNS and force an IP (test a specific backend or new server before cutover) |
| `-H "Host: example.com"` | set a Host header against an IP |
| `--http1.1`, `--http2`, `--http3` | force protocol version ([[http-evolution]]) |
| `-k` | skip cert verification (diagnosis only) |
| `--connect-timeout`, `-m` | timeouts |
| `-w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}\n'` | timing breakdown |
| `-x http://proxy:3128` | use a proxy ([[proxies-load-balancers]]) |
| `--cacert`, `--cert`, `--key` | custom CA and client certs for mTLS |

### ss and netstat: sockets on this machine

**ss** (socket statistics, from iproute2) replaced **netstat** on modern Linux ([[sockets-and-ports]]).

```bash
ss -tlnp            # TCP, listening, numeric, show process
# State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
# LISTEN 0      4096   0.0.0.0:8080        0.0.0.0:*     users:(("node",pid=1234,fd=20))

ss -tn state established '( dport = :443 )'   # established connections to port 443
ss -s                                          # summary: counts per state
ss -tan | awk '{print $1}' | sort | uniq -c    # connections per TCP state
```

Interpretation: `LISTEN` on `127.0.0.1` means only local clients can connect (a common "works locally, not remotely" cause); `0.0.0.0` or `*` listens on all IPv4; `[::]` includes IPv6. A pile of `TIME_WAIT` is normal for busy clients; many `CLOSE_WAIT` means your application is not closing sockets; many `SYN-RECV` can mean a SYN flood or a full accept queue ([[tcp]], [[network-security-attacks]]). `Recv-Q`/`Send-Q` growth shows slow consumers or a congested peer. `lsof -i :8080` and `fuser` also find the owner of a port. On macOS use `lsof -nP -iTCP -sTCP:LISTEN` and `netstat -an`; on Windows `netstat -ano` and `Get-NetTCPConnection`.

### ip: addresses, routes, neighbours

```bash
ip -br addr              # brief interface/IP list
ip route get 8.8.8.8     # which route and source IP would be used
# 8.8.8.8 via 192.168.1.1 dev eth0 src 192.168.1.20
ip neigh                 # ARP / NDP cache (L2 neighbours), see ethernet-arp-switching
ip -s link               # per-interface error and drop counters
```

### nc (netcat), nmap and port tests

```bash
nc -vz example.com 443           # TCP connect test (-z scan, -v verbose)
# Connection to example.com 443 port [tcp/https] succeeded!
nc -vzu 10.0.0.5 5353            # UDP test is unreliable (no handshake)
nc -l 9000                       # listen on a port (quick server)
echo "ping" | nc 10.0.0.5 9000   # send data
```

"Connection refused" means a host answered with RST: reachable but nothing is listening (or a firewall rejects). **Timeout** usually means a firewall silently dropping packets or a routing problem. That distinction is the single most useful diagnostic. `nmap -p 1-1000 host` scans ports; only scan hosts you are authorized to test.

### openssl s_client: TLS

```bash
openssl s_client -connect example.com:443 -servername example.com -alpn h2 </dev/null
# Verify return code: 0 (ok)
# Protocol  : TLSv1.3
# ALPN protocol: h2
openssl s_client -connect mail.example.com:587 -starttls smtp   # STARTTLS protocols
```

Shows the certificate chain, negotiated protocol, cipher and verification result ([[tls]], [[certificates-pki]]). Always pass `-servername` or you may get a default certificate instead of the right one (SNI).

### tcpdump: capture packets

**tcpdump** captures packets on an interface, filtered by **BPF (Berkeley Packet Filter)** expressions. Needs root.

```bash
sudo tcpdump -i any -nn port 53                      # DNS traffic, no name resolution
sudo tcpdump -i eth0 -nn 'tcp port 443 and host 203.0.113.7'
sudo tcpdump -i eth0 -nn 'tcp[tcpflags] & (tcp-syn) != 0'   # only SYN packets
sudo tcpdump -i eth0 -w capture.pcap -c 1000         # save 1000 packets for Wireshark
sudo tcpdump -r capture.pcap -nn -A 'port 80'        # read file, print ASCII payload
```

Typical line: `10:00:01.123 IP 10.0.0.2.51234 > 203.0.113.7.443: Flags [S], seq 1000, win 64240, options [mss 1460]`. Flags: `S` SYN, `S.` SYN-ACK, `.` ACK, `P.` PSH-ACK, `F.` FIN, `R` RST. Seeing SYNs repeated with no SYN-ACK points to a firewall or dead host; seeing SYN-ACK but the client never acks points to asymmetric routing. Capture on both ends to see where packets vanish. Do not capture sensitive traffic you are not authorized to see; captures can contain credentials and cookies.

### Wireshark and tshark

**Wireshark** is the GUI packet analyser with protocol decoders; **tshark** is its CLI. Useful features:

- **Display filters** (different from capture filters): `ip.addr == 10.0.0.2`, `tcp.flags.syn == 1`, `http.request`, `dns.qry.name contains "example"`, `tls.handshake.type == 1` (ClientHello), `tcp.analysis.retransmission`.
- **Follow TCP stream** to reconstruct a conversation; **Statistics > Conversations, I/O graph, TCP stream graphs** for throughput and retransmissions.
- Decrypting TLS: set the `SSLKEYLOGFILE` environment variable for curl/Firefox/Chrome and point Wireshark's TLS preferences at that file (works with TLS 1.3 and QUIC, see [[http3-quic]]).
- Expert Info flags retransmissions, zero windows and resets.

### Other useful tools

| Tool | Use |
| --- | --- |
| `iperf3` | Measure TCP/UDP throughput between two hosts |
| `nmap` | Port and service discovery |
| `whois` | Domain and IP ownership |
| `arping`, `arp -a` | L2 reachability |
| `ethtool` | NIC speed, duplex, errors |
| `iptables -L -n -v`, `nft list ruleset` | Host firewall rules and counters ([[nat-and-firewalls]]) |
| `conntrack -L` | NAT/connection-tracking entries |
| `curl -w` timing, `hey`, `wrk` | HTTP latency and load |
| Browser DevTools, `chrome://net-export` | Request waterfall, protocol, timing |
| `kubectl exec`, `kubectl debug`, `netshoot` image | Debugging inside Kubernetes ([[devops/kubernetes-networking-storage]]) |
| `testssl.sh`, SSL Labs | TLS configuration audits |

## Example

### A playbook: "my service at api.example.com is unreachable"

```mermaid
flowchart TD
  A["Symptom"] --> B{"dig: name resolves?"}
  B -->|"no"| B1["Fix DNS: records, TTL, resolver, split-horizon"]
  B -->|"yes"| C{"nc -vz ip 443: port opens?"}
  C -->|"refused"| C1["Service down or wrong port: check ss -tlnp on server"]
  C -->|"timeout"| C2["Firewall, security group, routing: mtr, tcpdump on both ends"]
  C -->|"open"| D{"openssl s_client: TLS OK?"}
  D -->|"no"| D1["Cert chain, expiry, SNI, protocol mismatch"]
  D -->|"yes"| E{"curl -v: HTTP status?"}
  E -->|"4xx/5xx"| E1["Application or proxy logs, headers, auth"]
  E -->|"200 but slow"| E2["curl -w timings, mtr, server load"]
```

Commands in order (illustrative output):

```bash
dig +short api.example.com
# 203.0.113.50

nc -vz -w 3 203.0.113.50 443
# nc: connect to 203.0.113.50 port 443 (tcp) timed out: Operation now in progress

# Timeout, not refused: packets are dropped. Check path and capture on the server.
mtr -rwc 20 -T -P 443 203.0.113.50      # TCP-mode mtr to port 443
# On the server:
sudo tcpdump -i eth0 -nn 'host 198.51.100.7 and port 443'
# No packets arrive -> upstream firewall / security group / routing issue.
# SYN arrives but no SYN-ACK leaves -> host firewall or app not listening.
```

### Splitting latency with curl timings

```bash
curl -o /dev/null -s -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\n' https://example.com
# dns=0.012 tcp=0.045 tls=0.110 ttfb=0.320 total=0.335
```

Reading it: DNS 12 ms; TCP handshake took 33 ms (RTT about 33 ms); TLS added 65 ms; server think time (TTFB minus TLS) about 210 ms, so the backend, not the network, is the bottleneck. Numbers are illustrative.

### Quick local test server

```bash
python3 -m http.server 8000 --bind 0.0.0.0 &     # something to listen
ss -tlnp | grep 8000
# LISTEN 0 5 0.0.0.0:8000 0.0.0.0:* users:(("python3",pid=2211,fd=3))
curl -sI http://localhost:8000 | head -1
# HTTP/1.0 200 OK
```

## Pitfalls

- **Trusting ping as the truth**: ICMP is often filtered, deprioritised or rate limited; test the real protocol and port instead.
- **Misreading traceroute**: asterisks mid-path and high latency at one hop (control-plane rate limiting) are usually not the cause; look at the final hop and use `mtr`.
- **Confusing refused with timeout**: refused means reachable but closed; timeout means dropped or unreachable. They lead to different fixes.
- **Testing from the wrong place**: the problem may only exist from your client network, the VPN, a container or the other IP family (IPv6 vs IPv4). Test from where the failure is reported.
- **DNS caching**: local, browser, OS and resolver caches hide changes. Query the authoritative server and mind TTLs ([[dns-deep-dive]]).
- **Capture filter vs display filter** syntax confusion in Wireshark; and capturing on `any` can show duplicate packets.
- **Capturing as root and sharing the pcap**: captures contain cookies, tokens and PII. Redact and delete after use.
- **`curl -k` left in scripts** hides the very certificate problem you were debugging.

> **Note:** TLS 1.3 hides most of the handshake, so Wireshark can't show certificates or HTTP content without the session keys (`SSLKEYLOGFILE`). That is intended; get keys from the client, not by weakening the server.

## Revision questions

<details>
<summary>You get "connection refused" in one case and "connection timed out" in another. What does each tell you?</summary>

Refused: a TCP RST came back, so the host is reachable but nothing listens on that port (or a firewall actively rejects). Timed out: no response at all, which typically means packets are silently dropped by a firewall or security group, a routing problem, or the host is down. For refused check the service and bind address with `ss -tlnp`; for timeouts trace the path and capture on both ends.

</details>

<details>
<summary>How does traceroute work, and why might it show asterisks?</summary>

It sends packets with TTL 1, 2, 3... Each router decrements the TTL and the one that reaches zero returns ICMP Time Exceeded, revealing its address and RTT. Asterisks mean no reply was received: routers may rate-limit or block ICMP, or the probe type (UDP/ICMP) is filtered. If later hops respond, the path is fine.

</details>

<details>
<summary>A website works in the browser but `curl` fails with a certificate error. How do you investigate?</summary>

Run `curl -v` and `openssl s_client -showcerts -servername host` to see the chain the server sends. Likely causes are a missing intermediate (browser fetches it, curl does not), a private CA absent from the system trust store, or a hostname/SNI mismatch. Fix by serving the full chain or adding the CA via `--cacert`, not by using `-k`.

</details>

<details>
<summary>How would you find which process is using port 8080 and whether it is reachable externally?</summary>

`ss -tlnp | grep 8080` shows the PID and the bind address. If it is bound to `127.0.0.1` only local clients can connect. From another host test with `nc -vz host 8080`, and check host firewall (`iptables`/`nft`), cloud security groups and any NAT or load balancer in front.

</details>

<details>
<summary>What do many sockets in CLOSE_WAIT versus TIME_WAIT indicate?</summary>

TIME_WAIT is the normal state of the side that closed first, holding the connection for 2xMSL to absorb stray packets; many are normal for busy clients. CLOSE_WAIT means the remote closed but your application has not called close(), which is a socket leak bug in your code.

</details>

<details>
<summary>Describe a systematic approach to troubleshoot "the site is slow".</summary>

Measure each stage with `curl -w` (DNS, TCP, TLS, TTFB, total). High DNS: resolver or TTL issue. High TCP connect: network RTT or loss (`mtr`). High TLS: handshake round trips or chain size. High TTFB after TLS: backend or database. Then confirm with captures or server metrics, compare with a baseline and a different network, and change one variable at a time.

</details>

## Related

- [[network-models]] for the layers used to organise the toolkit
- [[what-happens-url]] for the full path a request takes, step by step
- [[dns-deep-dive]] for what `dig` is showing you
- [[tcp]] for flags, states and retransmissions seen in captures
- [[tls]] for the handshake that `openssl s_client` exposes
- [[certificates-pki]] for chain and certificate problems
- [[sockets-and-ports]] for listening, binding and port states
- [[devops/linux-essentials]] for the surrounding Linux command-line skills
