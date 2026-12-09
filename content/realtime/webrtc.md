---
title: "WebRTC"
summary: "Browser-to-browser audio, video and data: RTCPeerConnection, signaling, SDP offer/answer, ICE candidates, STUN and TURN, NAT traversal, data channels, media tracks, security, and a working code skeleton."
parent: null
order: 30
level: advanced
tags: [realtime, webrtc, networking, p2p]
updated: 2026-12-08
sources:
  - https://www.w3.org/TR/webrtc/
  - https://www.rfc-editor.org/rfc/rfc8445
  - https://www.rfc-editor.org/rfc/rfc8489
  - https://www.rfc-editor.org/rfc/rfc8656
  - https://www.rfc-editor.org/rfc/rfc8866
  - https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API
  - https://webrtc.org/getting-started/overview
---

## TL;DR

**WebRTC** (Web Real-Time Communication) lets browsers and apps exchange audio, video and arbitrary data directly, usually over UDP, with encryption mandatory. Two peers first swap connection details through a **signaling** channel that you build (typically a WebSocket), describing their capabilities in **SDP** (offer/answer) and their reachable network addresses as **ICE candidates**. **STUN** discovers a peer's public address; **TURN** relays traffic when a direct path is impossible. After that, media flows peer to peer with low latency.

## Core idea

### What WebRTC gives you

WebRTC is a bundle of standards (W3C APIs plus IETF protocols):

| Piece | Purpose |
| --- | --- |
| `getUserMedia` / `getDisplayMedia` | Capture camera, microphone, screen |
| `RTCPeerConnection` | The connection object: negotiation, ICE, encryption, media transport |
| `RTCDataChannel` | Arbitrary data (text/binary) over the same connection |
| ICE (RFC 8445) | Finds a working network path between peers |
| STUN (RFC 8489) / TURN (RFC 8656) | Address discovery / relay |
| SDP (RFC 8866) | Text format describing media and transport capabilities |
| DTLS and SRTP | Encryption: DTLS handshake keys the media (SRTP) and data (SCTP over DTLS) |
| RTP/RTCP | Media packetization, timing, feedback (packet loss, bandwidth) |
| Codecs | Audio: Opus (mandatory), G.711. Video: VP8 and H.264 (mandatory to implement), VP9 and AV1 commonly available |

All WebRTC traffic is **encrypted** (DTLS-SRTP); there is no unencrypted mode. Browsers also require a **secure context** (HTTPS or localhost) for camera and microphone access.

### Why it is hard: NAT

Most devices sit behind a **NAT** (network address translator) in a home router or mobile carrier, with a private address like `192.168.1.20`. A peer's private address is useless to a remote peer, and NATs usually block unsolicited incoming packets. **NAT traversal** is the set of tricks to get two NATed peers talking directly. See [[networking/nat-and-firewalls]] and [[networking/udp]].

### ICE, STUN and TURN

**ICE** (Interactive Connectivity Establishment) gathers **candidates**, each a possible address and port for reaching you, and tests pairs until one works.

Candidate types:

| Type | Meaning | How obtained |
| --- | --- | --- |
| `host` | Local interface address (LAN IP) | Read from the network card; browsers may hide it behind an mDNS name (`xxxx.local`) for privacy |
| `srflx` (server reflexive) | Your public IP:port as seen from outside | Ask a **STUN** server "what address do you see me as?" |
| `prflx` (peer reflexive) | Address learned during connectivity checks | Discovered mid-check |
| `relay` | Address on a **TURN** server that forwards traffic | Allocated on a TURN server |

- **STUN** is a tiny request/response: cheap, stateless, and lets a client learn its public mapping. It works for many NAT types but not for symmetric NATs (the mapping changes per destination) or strict firewalls.
- **TURN** is a relay: both peers send media to the TURN server, which forwards it. It almost always works (TCP/TLS on port 443 can even pass restrictive firewalls) but costs bandwidth and money since you carry all the media. Industry experience commonly cites that a sizeable minority of sessions (roughly 10-20% is a frequently quoted ballpark, varies by audience) need a relay, so you must run TURN (coturn is the common open-source server) or buy it.
- **Trickle ICE**: send candidates to the other side as they are discovered instead of waiting for all, so connection starts sooner.

ICE tries candidate pairs in priority order (host, then srflx, then relay), and the controlling peer nominates the best working pair. If conditions change (Wi-Fi to cellular), an **ICE restart** finds a new path.

### Signaling

Peers cannot connect until they exchange information, but the WebRTC spec does **not** define how. You build **signaling** with any channel: WebSocket (most common, see [[websockets-protocol]]), SSE plus POST, or even copy/paste. It carries:

1. An **offer**: SDP from the caller.
2. An **answer**: SDP from the callee.
3. **ICE candidates** in both directions.
4. Room/join/leave messages, authentication, and so on.

The signaling server never sees media; it only needs to relay small JSON messages. After the connection is up it can go away.

### SDP offer/answer

**SDP** (Session Description Protocol) is a text blob that lists media sections (audio, video, application for data), codecs, ICE credentials (`ice-ufrag`, `ice-pwd`), DTLS fingerprints, and directions (`sendrecv`, `sendonly`, `recvonly`, `inactive`). The **offer/answer model**: one side creates an offer, sets it as its **local description**, sends it; the other sets it as the **remote description**, creates an answer, sets it as local, sends it back; the first side sets that as remote.

```mermaid
sequenceDiagram
  participant A as Alice
  participant SIG as Signaling server
  participant B as Bob
  A->>A: getUserMedia then addTrack
  A->>A: createOffer then setLocalDescription
  A->>SIG: offer SDP
  SIG->>B: offer SDP
  B->>B: setRemoteDescription then createAnswer then setLocalDescription
  B->>SIG: answer SDP
  SIG->>A: answer SDP
  A->>A: setRemoteDescription
  A-->>SIG: ICE candidate
  SIG-->>B: ICE candidate
  B-->>SIG: ICE candidate
  SIG-->>A: ICE candidate
  Note over A,B: ICE checks pick a path then DTLS handshake
  A-->>B: encrypted media and data
```

Extra details worth knowing:

- **Perfect negotiation**: a recommended pattern (documented in the spec and MDN) that handles **glare**, where both peers send offers simultaneously, by designating one peer **polite** (rolls back) and one **impolite**.
- **Transceivers** (`addTransceiver`) control direction and codecs per media section.
- Changing tracks or adding data channels later triggers **renegotiation** via the `negotiationneeded` event.

### Connection state

```mermaid
stateDiagram-v2
  [*] --> new
  new --> connecting: ICE and DTLS start
  connecting --> connected: path found
  connected --> disconnected: network lost
  disconnected --> connected: recovered
  disconnected --> failed: timeout
  failed --> connecting: ICE restart
  connected --> closed: close called
  failed --> closed
```

Listen to `connectionstatechange` and `iceconnectionstatechange`. On `failed`, call `pc.restartIce()` (or create a new offer with `iceRestart: true`).

### Media: tracks, codecs and adaptation

A **MediaStream** is a bundle of **MediaStreamTracks** (one audio, one video). You add tracks to the connection with `pc.addTrack`. WebRTC continuously adapts to the network using RTCP feedback and congestion control (Google Congestion Control / transport-wide feedback): it lowers bitrate, resolution or framerate when packets are lost or delayed. Useful knobs: `RTCRtpSender.setParameters()` (`maxBitrate`, `scaleResolutionDownBy`), `contentHint` (`"motion"` vs `"detail"`), and constraints on `getUserMedia`. Stats from `pc.getStats()` expose round-trip time, jitter, packet loss and bitrate for monitoring.

### Data channels

An **RTCDataChannel** carries arbitrary messages over **SCTP on DTLS**. Created with `pc.createDataChannel("label", options)`:

| Option | Effect |
| --- | --- |
| `ordered` (default true) | In-order delivery |
| `maxRetransmits` or `maxPacketLifeTime` | Unreliable mode: give up after N retries or T ms (for game state, cursors) |
| `negotiated` + `id` | Both sides create it with an agreed ID, no in-band negotiation |

Reliable + ordered behaves like TCP; unreliable + unordered behaves like UDP without head-of-line blocking, which is why data channels are used for games ([[realtime-game-networking]]). Message size is limited in practice (commonly cap around 16 KiB for cross-browser interoperability; larger via chunking), and `bufferedAmount` plus `bufferedAmountLowThreshold` give backpressure.

### Security and privacy

- Media is encrypted, but **signaling is yours to secure**: authenticate users, authorize room joins, and use `wss://`.
- **TURN credentials** should be short-lived: generate time-limited username/password pairs from a shared secret (the TURN REST API pattern used by coturn's `use-auth-secret`) on your server, never hard-code static long-lived credentials in client code.
- **IP leakage**: WebRTC can reveal local and public IPs to the remote peer and to JavaScript; browsers mitigate local IPs with mDNS candidates. Some privacy modes force relay (`iceTransportPolicy: "relay"`).
- Peer-to-peer is not end-to-end verified by default: DTLS fingerprints in SDP are only as trustworthy as the signaling channel. For true **end-to-end encryption** through an SFU, use **insertable streams / SFrame** ([[webrtc-architectures]]).

## Explained simply

Two people in different houses want to talk directly, but each house has a locked front gate (NAT) that only opens for people the household has already called. First they use a mutual friend (the signaling server) to pass notes: "I speak Opus and VP8, here is my number (offer)". "Great, I speak the same, here is mine (answer)". Each also asks a stranger on the street (STUN), "what is my house's public address as you see it?" and sends that along as well. Then both try phoning each other's numbers at the same moment, which opens both gates. If the gates are too strict, they hire a switchboard (TURN) and both phone it instead, and it patches them through, at the cost of the switchboard's fee.

## Example

### Minimal two-peer skeleton (browser TypeScript)

Signaling is a WebSocket carrying JSON `{ type: "offer" | "answer" | "candidate", ... }`; the server just forwards to the other peer in the room.

```ts
const ICE = { iceServers: [
  { urls: "stun:stun.example.com:3478" },
  // Short-lived credentials generated by YOUR backend (time-limited HMAC), not hard-coded
  { urls: "turns:turn.example.com:443?transport=tcp", username: turnUser, credential: turnCred },
]};

const signaling = new WebSocket("wss://example.com/signal?room=abc&ticket=" + ticket);
const pc = new RTCPeerConnection(ICE);

// 1) Send my ICE candidates as they are found (trickle ICE)
pc.onicecandidate = (e) => {
  if (e.candidate) signaling.send(JSON.stringify({ type: "candidate", candidate: e.candidate }));
};

// 2) Show remote media
pc.ontrack = (e) => { remoteVideo.srcObject = e.streams[0]; };

// 3) Optional data channel
const dc = pc.createDataChannel("chat");
dc.onopen = () => dc.send("hello");
pc.ondatachannel = (e) => { e.channel.onmessage = (m) => console.log("peer:", m.data); };

// 4) Caller: capture media and send offer
async function call() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
  localVideo.srcObject = stream;
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  await pc.setLocalDescription(await pc.createOffer());   // implicit createOffer + set
  signaling.send(JSON.stringify({ type: "offer", sdp: pc.localDescription }));
}

// 5) Handle signaling messages (both roles)
const pending: RTCIceCandidateInit[] = [];
signaling.onmessage = async (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.type === "offer") {                              // callee path
    await pc.setRemoteDescription(msg.sdp);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    await pc.setLocalDescription(await pc.createAnswer());
    signaling.send(JSON.stringify({ type: "answer", sdp: pc.localDescription }));
    pending.splice(0).forEach((c) => pc.addIceCandidate(c)); // flush early candidates
  } else if (msg.type === "answer") {                      // caller path
    await pc.setRemoteDescription(msg.sdp);
    pending.splice(0).forEach((c) => pc.addIceCandidate(c));
  } else if (msg.type === "candidate") {
    if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate);
    else pending.push(msg.candidate);                       // candidates can arrive before the SDP
  }
};

pc.onconnectionstatechange = () => {
  if (pc.connectionState === "failed") pc.restartIce();     // then renegotiate via negotiationneeded
};
```

`stun:stun.example.com` and `turn.example.com` are placeholders for your own or a provider's servers; `$TURN_SECRET` for credential generation belongs only on your backend.

### Time-limited TURN credentials (Node.js backend)

```ts
import { createHmac } from "node:crypto";

export function turnCredentials(userId: string, ttlSeconds = 3600) {
  const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
  const username = `${expiry}:${userId}`;                        // coturn REST API format
  const credential = createHmac("sha1", process.env.TURN_SECRET!)  // same secret as coturn static-auth-secret
    .update(username).digest("base64");
  return { username, credential };
}
```

### Inspecting what path was chosen

```ts
const stats = await pc.getStats();
stats.forEach((r) => {
  if (r.type === "candidate-pair" && r.nominated) console.log("selected pair:", r.localCandidateId, r.remoteCandidateId, "rtt", r.currentRoundTripTime);
});
// In Chrome: open chrome://webrtc-internals to see candidates, bitrate and packet loss graphs
```

If the selected local candidate has `candidateType: "relay"` you are going through TURN.

## Pitfalls

- **No TURN server.** Works on your office network and fails for a chunk of real users behind symmetric NAT or strict firewalls. Always deploy TURN (including `turns:` on 443/TCP) in production.
- **Static TURN credentials in client code.** Anyone can scrape them and use your bandwidth. Issue time-limited credentials per session.
- **Adding ICE candidates before the remote description.** Throws errors. Queue candidates until `setRemoteDescription` has completed.
- **Glare (simultaneous offers).** Without perfect negotiation, both peers can get stuck in `have-local-offer`. Implement polite/impolite roles.
- **Assuming peer-to-peer scales.** Mesh topologies explode in bandwidth and CPU as participants grow (see [[webrtc-architectures]]).
- **Autoplay and permissions.** Browsers block autoplay of audio without a user gesture and require permission prompts; handle `NotAllowedError` and `NotFoundError` from `getUserMedia`, and stop tracks (`track.stop()`) when done or the camera light stays on.
- **Testing only on localhost or one network.** Test across NAT types, mobile data, VPNs and corporate proxies; use `chrome://webrtc-internals` or `about:webrtc` in Firefox.
- **Trusting signaling blindly.** An attacker who can inject into signaling can man-in-the-middle peers by swapping SDP fingerprints. Authenticate signaling.

> **Note:** Treat the codec and API landscape as moving. AV1 support, scalable video coding (SVC) modes and APIs such as `RTCRtpScriptTransform` (insertable streams) differ across browsers and versions; check MDN compatibility data when you depend on them.

## Revision questions

<details>
<summary>Walk through how two browsers establish a WebRTC call. What does the signaling server do?</summary>

Caller captures media, creates a peer connection, `createOffer`, `setLocalDescription`, and sends the SDP offer through signaling. The callee `setRemoteDescription`s the offer, creates and sets an answer, and returns it. Both gather ICE candidates and exchange them (trickle ICE) through signaling. ICE tests candidate pairs, DTLS handshakes, and media/data flows directly or via TURN. The signaling server only relays these small messages (and handles rooms/auth); it never carries media.

</details>

<details>
<summary>What is the difference between STUN and TURN, and when is TURN needed?</summary>

STUN tells a client its public IP and port so peers can attempt a direct path; it relays nothing. TURN relays all media through a server. TURN is needed when direct connectivity fails, for example symmetric NATs, restrictive firewalls or UDP being blocked. It is more expensive since you pay for the relayed bandwidth, so production deployments run both, and ICE prefers direct paths automatically.

</details>

<details>
<summary>What is trickle ICE and why use it?</summary>

Instead of waiting until all candidates are gathered before sending the offer or answer, candidates are sent incrementally as discovered. It shortens call setup because connectivity checks can begin as soon as the first candidates arrive.

</details>

<details>
<summary>How are data channels different from WebSockets, and when would you use each?</summary>

Data channels run over SCTP/DTLS on a peer-to-peer (or relayed) UDP path, can be configured unordered or unreliable to avoid head-of-line blocking, and need no server hop once connected. WebSockets are client-server over TCP, ordered and reliable. Use data channels for latency-sensitive P2P (games, file transfer, cursor data), WebSockets for server-mediated messaging.

</details>

<details>
<summary>How is WebRTC traffic secured, and what remains your responsibility?</summary>

DTLS handshakes key SRTP for media and secure SCTP for data, so everything is encrypted. You must secure signaling (authentication, authorization, TLS), issue short-lived TURN credentials, consider IP-leak implications, and use insertable streams/SFrame if you need end-to-end encryption through an SFU.

</details>

<details>
<summary>What is "glare" and how does perfect negotiation solve it?</summary>

Glare is both peers sending offers simultaneously, leaving them in conflicting states. Perfect negotiation assigns roles: the polite peer rolls back its own offer and accepts the incoming one, while the impolite peer ignores the colliding offer. This lets either side renegotiate at any time safely.

</details>

## Related

- [[webrtc-architectures]] for mesh, SFU and MCU topologies
- [[websockets-protocol]] for a common signaling transport
- [[realtime-overview]] for when WebRTC is the right choice
- [[networking/nat-and-firewalls]] for the NAT behaviour that makes ICE necessary
- [[networking/udp]] for the transport under most WebRTC media
- [[networking/tls]] for the TLS family that DTLS adapts to datagrams
- [[realtime-game-networking]] for unreliable data channels in games
- [[realtime-managed-services]] for hosted WebRTC and signaling options
