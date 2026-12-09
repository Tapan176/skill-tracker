---
title: "TCP congestion control and performance"
summary: "How TCP avoids melting the network: slow start, AIMD, fast recovery, Reno, CUBIC and BBR, ECN, bufferbloat and AQM, head-of-line blocking, the bandwidth-delay product and practical Linux tuning."
parent: tcp
order: 10
level: advanced
tags: [networking, tcp, performance, interview]
updated: 2026-12-08
sources:
  - https://www.rfc-editor.org/rfc/rfc5681
  - https://www.rfc-editor.org/rfc/rfc9438
  - https://www.rfc-editor.org/rfc/rfc6928
  - https://www.rfc-editor.org/rfc/rfc8289
  - https://queue.acm.org/detail.cfm?id=3022184
  - https://www.kernel.org/doc/html/latest/networking/ip-sysctl.html
---

## TL;DR

**Congestion control** is how a TCP sender decides how fast to send when it cannot see the network. It keeps a **congestion window (cwnd)** that grows while ACKs arrive and shrinks when loss (or delay, or ECN marks) signals overload. Classic algorithms (Reno, **CUBIC**, the Linux default) treat packet loss as the signal; **BBR** models bandwidth and round-trip time instead. Throughput is ultimately bounded by `min(cwnd, rwnd) / RTT`, so long fat paths need big windows, and over-sized router buffers cause **bufferbloat**.

## Core idea

### Why congestion control exists

In 1986 the early internet suffered **congestion collapse**: routers dropped packets, senders retransmitted them, the retransmissions caused more drops, and useful throughput fell to almost nothing. Van Jacobson's fix (1988) put the responsibility on the **endpoints**: each sender infers congestion and slows down. This is **end-to-end congestion control**, specified for the baseline in RFC 5681.

Two windows limit how much unacknowledged data (**bytes in flight**) a sender may have:

- **rwnd** (receive window): advertised by the receiver; protects the receiver. See [[tcp]].
- **cwnd** (congestion window): maintained by the sender; protects the network.

The sender may have at most `min(cwnd, rwnd)` bytes in flight, and the sustainable rate is roughly `window / RTT`.

Other terms:

- **RTT (round-trip time)**: time for a packet to go out and its ACK to return.
- **MSS**: maximum segment size, usually 1460 bytes on Ethernet.
- **ssthresh**: slow-start threshold, the cwnd value at which growth switches from exponential to linear.
- **Bottleneck link**: the slowest hop on the path. Its rate is the path's capacity, and its queue is where congestion happens.

### Slow start

A new connection does not know the path capacity, so it probes. In **slow start** cwnd begins at the **initial window (IW)** and grows by one MSS for every ACK received, which **doubles cwnd every RTT** (exponential growth, despite the name). RFC 6928 raised the initial window to **10 segments** (about 14.6 KB), which Linux uses since kernel 3.0 era; this matters because most web responses are small, so many requests finish within the first few round trips.

Slow start ends when cwnd reaches ssthresh or when loss is detected. Example (illustrative): IW=10, MSS=1460, RTT=50 ms. After 1 RTT cwnd=20 segments, 2 RTT: 40, 3 RTT: 80 (about 117 KB). Downloading 1 MB from a fresh connection takes several RTTs before it reaches full speed, which is why connection reuse and fewer handshakes matter ([[http-evolution]]).

**HyStart / HyStart++ (RFC 9406)** exits slow start early when RTT starts rising, before packets are lost, avoiding a huge burst of loss at the end of slow start.

### Congestion avoidance and AIMD

After ssthresh, TCP is in **congestion avoidance**: cwnd grows by about **one MSS per RTT** (additive increase). On a loss signal it cuts cwnd (multiplicative decrease, classically halving). This is **AIMD (additive increase, multiplicative decrease)**. AIMD is provably stable and converges to a fair share when many flows share a bottleneck, which is why it survived decades.

The result is the famous sawtooth:

```mermaid
stateDiagram-v2
  [*] --> SlowStart
  SlowStart --> CongestionAvoidance: cwnd reaches ssthresh
  SlowStart --> FastRecovery: 3 duplicate ACKs
  CongestionAvoidance --> FastRecovery: 3 duplicate ACKs
  FastRecovery --> CongestionAvoidance: new data ACKed
  SlowStart --> SlowStart: RTO, cwnd reset to IW
  CongestionAvoidance --> SlowStart: RTO, cwnd reset to IW
```

Loss is detected two ways (see [[tcp]]):

| Signal | Meaning | Reaction (Reno) |
| --- | --- | --- |
| 3 duplicate ACKs | Isolated loss, packets still flowing | **Fast retransmit**, then **fast recovery**: ssthresh = cwnd/2, cwnd = ssthresh, keep sending |
| Retransmission timeout (RTO) | Severe loss, ACK clock stopped | ssthresh = cwnd/2, **cwnd = 1 MSS (or IW)**, restart slow start |

An RTO is far more costly than fast retransmit, so tail losses (last packets of a response) are especially bad. **Tail Loss Probe (TLP)** and **RACK** (RFC 8985) in Linux use timing to detect those losses sooner.

### Congestion control algorithms (all the important kinds)

Algorithms differ in what they treat as the congestion signal and how they probe.

**Loss-based**

- **Tahoe**: the original; any loss resets cwnd to 1 and re-enters slow start.
- **Reno**: adds fast retransmit and fast recovery (halve on triple dup-ACK). **NewReno** (RFC 6582) handles multiple losses in one window. Simple, but slow to grow on high-BDP links (one MSS per RTT).
- **CUBIC** (RFC 9438): the **Linux default** since 2.6.19 and the default on Windows and macOS too. Window growth is a cubic function of time since the last loss event: fast climb back to the previous maximum `W_max`, a plateau near it, then aggressive probing beyond. Because growth depends on time rather than ACK count, it is fair between flows with different RTTs and fills high-BDP paths quickly. Still loss-based, so it fills router buffers until they overflow.
- **HTCP, Scalable, Westwood**: older variants for high-speed or lossy wireless links; rarely chosen today.

**Delay-based**

- **Vegas**: reduces cwnd when RTT rises above the base RTT, before loss. Keeps queues short but loses to loss-based flows sharing the same link (they keep filling the buffer), so it is rarely used on the open internet.

**Model-based**

- **BBR (Bottleneck Bandwidth and Round-trip propagation time)**, from Google (2016; in Linux since 4.9): estimates the bottleneck bandwidth (`BtlBw`) and minimum RTT (`RTprop`), and paces packets at about `BtlBw` while keeping inflight near the **BDP**. It periodically probes for more bandwidth and for lower RTT. It does not treat loss as the main signal, so it performs well on lossy links (long-haul, wireless) and keeps queues short. BBRv1 was criticised for being unfair to CUBIC flows and for ignoring loss; **BBRv2/BBRv3** add loss and ECN response and better coexistence. Google uses BBR on its services and YouTube, and Linux kernels ship v1 as `bbr`; check your kernel and distribution for newer versions.

**ECN-assisted**

- **ECN (Explicit Congestion Notification, RFC 3168)**: routers mark packets with a CE bit instead of dropping them; the receiver echoes it and the sender reduces cwnd as if there had been a loss, but without retransmitting. **DCTCP** (RFC 8257) reduces cwnd in proportion to the fraction of marked packets and is used inside data centres. **L4S** (RFC 9330-9332) extends this idea for low-latency internet traffic with scalable congestion controllers such as TCP Prague.

| Algorithm | Signal | Strength | Weakness | Use |
| --- | --- | --- | --- | --- |
| Reno / NewReno | Loss | Simple, well understood | Slow on high-BDP paths | Baseline, teaching |
| CUBIC | Loss | Great on high-BDP, RTT-fair | Fills buffers, bufferbloat | Default for most servers |
| BBR (v1/v3) | Bandwidth and RTT model | High throughput on lossy or long paths, small queues | Fairness vs CUBIC, tuning | CDNs, video, long-haul links |
| Vegas | RTT growth | Small queues | Starved by loss-based flows | Controlled networks |
| DCTCP | ECN fraction | Low latency in data centres | Needs ECN fabric | Data centre east-west traffic |

QUIC ([[http3-quic]]) runs congestion control in user space and typically ships CUBIC or BBR as well; the principles are identical.

### Bandwidth-delay product

The **BDP (bandwidth-delay product)** = bandwidth x RTT is the amount of data that must be in flight to keep a path full.

- 100 Mbit/s x 20 ms = 12.5 MB/s x 0.02 s = 250 KB.
- 1 Gbit/s x 100 ms = 125 MB/s x 0.1 s = **12.5 MB**.

If `min(cwnd, rwnd)` is below the BDP the link sits idle part of every RTT. Hence receive-buffer autotuning (Linux `tcp_rmem`), window scaling (RFC 7323) and quick cwnd growth all matter for transcontinental transfers. For a single flow, doubling the RTT halves the throughput at a fixed window.

### Bufferbloat

**Bufferbloat** is excess queuing delay caused by oversized buffers in routers, modems and Wi-Fi drivers. Loss-based senders (CUBIC) keep sending until a queue overflows, so a big buffer means the queue stays full and every packet waits behind it. Symptoms: a ping that is 10 ms when idle becomes 800 ms while someone uploads; video calls stutter during large downloads.

Fixes live in the network, using **AQM (active queue management)**:

- **CoDel** (RFC 8289) drops or marks packets when the minimum queue delay stays above a target (5 ms) for an interval (100 ms).
- **fq_codel** (RFC 8290) adds per-flow queues so a bulk transfer cannot starve small flows. Linux uses `fq_codel` as the default qdisc on many distributions.
- **CAKE**: a combined shaper plus AQM popular on home routers (OpenWrt "SQM").
- **ECN** marks and **BBR** (small queues) help from the endpoint side.

Measure bufferbloat by running a latency test (`ping`) during a saturated upload and download.

### Head-of-line blocking

**Head-of-line (HOL) blocking** means one stuck item blocks everything behind it. TCP delivers a **single ordered byte stream**, so one lost segment blocks delivery of all later bytes to the application until the retransmission arrives, even if those bytes are already in the receiver's buffer. With HTTP/2, many logical streams share one TCP connection, so one lost packet stalls all of them ([[http2]]). This is **transport-layer HOL blocking**; HTTP/1.1 has its own **application-layer** HOL blocking (one response at a time per connection). QUIC fixes the transport variety by making streams independent ([[http3-quic]]).

### Throughput limits, step by step

Throughput of a long-lived flow is limited by the minimum of: the window limit `min(cwnd, rwnd)/RTT`, the bottleneck capacity, and the loss limit. The classic **Mathis formula** estimates loss-limited Reno throughput as roughly `MSS / (RTT x sqrt(p))`, where `p` is the loss rate; it shows why even 1% loss devastates a long-RTT loss-based flow. This is why BBR helps on lossy long-distance links.

### Practical tuning on Linux

```bash
# which algorithms are available and which is active
sysctl net.ipv4.tcp_available_congestion_control
sysctl net.ipv4.tcp_congestion_control
# enable BBR (kernel module tcp_bbr must be available; pair with fq for pacing on older kernels)
sudo sysctl -w net.core.default_qdisc=fq
sudo sysctl -w net.ipv4.tcp_congestion_control=bbr
# buffers: min default max (bytes); max must cover your BDP
sysctl net.ipv4.tcp_rmem net.ipv4.tcp_wmem
# per-connection internals (cwnd, rtt, retrans, delivery_rate)
ss -ti dst 203.0.113.10
```

Per-socket choice: `setsockopt(fd, IPPROTO_TCP, TCP_CONGESTION, "bbr", ...)` lets different services pick different algorithms. Other knobs: `tcp_slow_start_after_idle` (set to 0 so idle persistent connections keep their cwnd), `initcwnd` via `ip route`, `tcp_notsent_lowat` (limit unsent data buffered in the kernel to reduce latency), and keeping `TCP_NODELAY` on for latency-sensitive RPC.

## Explained simply

Imagine a pipe whose width you cannot see, shared with strangers. You start pouring a small amount of water. If it flows fine, you pour twice as much next time (slow start). Once you get close to what you think the limit is, you only add a little more each round (additive increase). When the pipe overflows (loss), you cut your flow in half and start creeping up again. Everyone doing this at the same time ends up sharing the pipe roughly fairly.

BBR works differently: instead of waiting for overflow, it measures how fast water comes out the far end and how long a drop takes to travel through, then pours at exactly the rate that keeps the pipe full but not backed up.

Bufferbloat is a huge bucket in the middle of the pipe. The bucket hides overflow for a long time, so everyone keeps pouring, and your drop of water waits in the bucket for ages.

## Example

### 1. Inspect a live connection

```bash
$ ss -ti dst 203.0.113.10
ESTAB 0 0 10.0.0.5:51234 203.0.113.10:443
  cubic wscale:7,7 rto:204 rtt:20.5/3.1 mss:1448 cwnd:42 ssthresh:30 bytes_sent:9210333 bytes_retrans:14480
  delivery_rate 38.2Mbps pacing_rate 76.3Mbps retrans:0/10 rcv_space:64240
```

(Illustrative output.) Reading it: algorithm `cubic`, RTT about 20 ms, `cwnd:42` segments x 1448 B = about 60 KB in flight, so the rate cap is `60 KB / 20 ms` = about 24 Mbit/s unless cwnd grows. `bytes_retrans` over `bytes_sent` shows the loss level. A low `delivery_rate` with a small `cwnd` and rising `retrans` points to congestion; a small `rcv_space` hints at a receiver-window limit.

### 2. Worked BDP and tuning calculation

A nightly backup copies data from Frankfurt to Singapore: 1 Gbit/s link, RTT 160 ms. BDP = 125 MB/s x 0.16 s = **20 MB**. With a default 6 MB maximum receive buffer, one flow reaches at most `6 MB / 0.16 s` = 37.5 MB/s = 300 Mbit/s. Fixes: raise `tcp_rmem` max to at least 32 MB on the receiver, use BBR on the sender to handle residual loss, and run 4 to 8 parallel streams if the tool supports it.

### 3. Switching a service to BBR and checking it

```bash
sudo modprobe tcp_bbr
sudo sysctl -w net.core.default_qdisc=fq
sudo sysctl -w net.ipv4.tcp_congestion_control=bbr
sysctl net.ipv4.tcp_congestion_control   # expect: net.ipv4.tcp_congestion_control = bbr
# compare with iperf3 (test only on hosts you own)
iperf3 -c $TEST_SERVER -t 30 -C bbr
```

Measure before and after on the real path and on lossy paths: BBR wins most clearly when RTT is high or loss is non-zero, and can be neutral on clean short-RTT links.

## Pitfalls

- Believing slow start is slow. It is exponential; the problem is that many short HTTP responses finish before cwnd reaches the BDP. Reuse connections and keep `tcp_slow_start_after_idle=0` for persistent connections.
- Raising only `tcp_rmem`/`tcp_wmem` max without checking `rmem_max`/`wmem_max`, or tuning one side. Both endpoints and every middlebox need adequate windows; window scaling must also not be stripped by firewalls.
- Switching to BBR everywhere without testing: BBRv1 can crowd out CUBIC flows and has shown high retransmission rates in shallow-buffer networks. Roll out gradually and compare p95 latency and retransmits.
- Blaming the network for slowness that is the application: a small socket `SO_SNDBUF`, a slow reader, or `TCP_NODELAY` missing are common causes. Check `ss -ti` for `snd_wnd`/`rwnd_limited`/`app_limited` hints.
- Fixing bufferbloat by shrinking buffers on servers. The bloat is usually at the slowest link (your router or ISP). Use `fq_codel`/CAKE there.
- Assuming more parallel connections is always better. They multiply aggressiveness unfairly and each pays slow start. HTTP/2 and HTTP/3 reduce the need.
- Treating HOL blocking as an HTTP/2 bug. It is a TCP property, visible only with loss; on clean networks HTTP/2 is excellent.

> **Note:** Congestion control is about the sender's behaviour. You cannot "fix" a bad path from the receiver, but you can pick the sender's algorithm: that is why CDNs and cloud providers tune it on the server side.

## Revision questions

<details>
<summary>What do slow start and congestion avoidance do, and how do they differ?</summary>

Slow start grows cwnd by one MSS per ACK, doubling it every RTT, until ssthresh or loss. Congestion avoidance then grows cwnd by about one MSS per RTT (additive increase). On loss the sender multiplicatively decreases (halves on fast retransmit; resets to the initial window on an RTO), giving AIMD.

</details>

<details>
<summary>Why is a retransmission timeout much worse than a fast retransmit?</summary>

Triple duplicate ACKs prove packets are still flowing, so Reno halves cwnd and keeps the ACK clock running. An RTO means the ACK stream stopped, so the sender waits a full timer (at least 200 ms on Linux, doubling on repeats) and collapses cwnd to the initial window, restarting slow start.

</details>

<details>
<summary>A 1 Gbit/s, 100 ms path only reaches about 40 Mbit/s with one TCP flow. What do you check?</summary>

The BDP is 12.5 MB, so the window must be that large. Check window scaling is negotiated, `tcp_rmem`/`tcp_wmem` maxima and `rmem_max`/`wmem_max`, the application's socket buffer settings, and loss (use `ss -ti`). Consider BBR if there is loss, or parallel streams.

</details>

<details>
<summary>How does BBR differ from CUBIC?</summary>

CUBIC is loss-based: it grows cwnd as a cubic function of time since the last loss and backs off when loss occurs, filling buffers. BBR builds a model of bottleneck bandwidth and minimum RTT, paces at the estimated rate and keeps inflight near the BDP, so it keeps queues short and tolerates random loss. Early versions were unfair to loss-based flows; BBRv2/v3 respond to loss and ECN.

</details>

<details>
<summary>What is bufferbloat and how do you fix it?</summary>

Excessive queuing delay from large unmanaged buffers combined with loss-based senders that keep filling them. Fix with AQM at the bottleneck (CoDel, fq_codel, CAKE), ECN, shaping slightly below the link rate, and delay-aware senders such as BBR.

</details>

<details>
<summary>Why does HTTP/2 over TCP suffer from head-of-line blocking and how does HTTP/3 avoid it?</summary>

TCP delivers one ordered byte stream, so a lost segment delays all multiplexed HTTP/2 streams until it is retransmitted. QUIC provides independent streams over UDP, so loss on one stream only stalls that stream.

</details>

## Related

- [[tcp]] for the handshake, flow control, retransmission and states
- [[udp]] for the transport without congestion control
- [[http2]] and [[http3-quic]] for how multiplexing interacts with loss
- [[http-evolution]] for connection reuse and why it saves slow-start cost
- [[network-debugging]] for `ss`, `tcpdump` and diagnosing slow transfers
- [[backend/how-the-web-works]] for the wider request path
