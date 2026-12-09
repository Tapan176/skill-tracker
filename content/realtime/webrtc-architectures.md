---
title: "WebRTC architectures: mesh, SFU and MCU"
summary: "How multi-party WebRTC calls are wired: full mesh, SFU and MCU topologies, simulcast and SVC, SFU products (LiveKit, mediasoup), recording and egress, and how to scale rooms and fleets."
parent: webrtc
order: 10
level: advanced
tags: [realtime, webrtc, sfu, architecture]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc7667
  - https://docs.livekit.io/
  - https://mediasoup.org/documentation/v3/
  - https://www.w3.org/TR/webrtc-svc/
  - https://www.rfc-editor.org/rfc/rfc8853
  - https://webrtcforthecurious.com/
---

## TL;DR

Direct WebRTC connections work for two people, but groups need a topology. **Mesh** connects every pair directly: no servers, but upload bandwidth and CPU grow with every participant, so it stops working past about 4 people. An **SFU** (Selective Forwarding Unit) receives each person's stream once and forwards copies to others without decoding, using **simulcast** or **SVC** to send each viewer a suitable quality. An **MCU** (Multipoint Control Unit) decodes and mixes everything into one stream per viewer: cheapest for clients, most expensive for servers. Most modern products use an SFU.

## Explained simply

### The problem, before any jargon

A video call between two people is simple: each browser sends its camera and microphone directly to the other. **WebRTC**, the browser technology for real-time audio and video, was designed for exactly that. The trouble starts with a group. In a call with N people, everyone wants to see and hear the other N - 1. Someone has to get each person's video to everyone else, and video is heavy: encoding it uses a lot of CPU, and home internet connections usually have far less **upload** capacity than download capacity.

There are three basic ways to wire a group call, called **topologies**. They differ in who does the work: the participants' own devices, or servers you pay for. Picking the wrong one either melts people's laptops and connections or burns money on servers.

### The picture to keep in your head

Imagine a dinner party where every guest wants to share their story with everyone else.

- **Mesh**: every guest walks up to each other guest and tells the story separately. No host needed, but with six guests each one repeats the story five times. In WebRTC terms, every participant opens a direct connection (a **peer connection**) to every other participant and uploads N - 1 copies of its video.
- **SFU (Selective Forwarding Unit)**: a host with a loudspeaker. You tell your story once to the host, who passes it on exactly as you said it to whoever wants to hear it. The host does not rewrite anything, so the job is light. Technically, each participant uploads **one** stream to a server, which forwards the already-encoded packets to subscribers without decoding them.
- **MCU (Multipoint Control Unit)**: a host who listens to everyone, writes one combined summary and reads that single summary to each guest. Guests barely work, but the host is exhausted and the summary arrives a bit late. Technically, the server **decodes** every incoming stream, mixes them into one video layout and one audio track, **re-encodes**, and sends each participant a single stream.

Two SFU refinements fit the same picture:

- **Simulcast**: you tell your story in three versions at once (full, medium, short), and the host hands each guest the version they can handle. The sender encodes the same video at several resolutions, such as full, half and quarter size, and the SFU picks one per viewer.
- **SVC (Scalable Video Coding)**: you tell one layered story where later details build on the basics, and the host can cut off the details for some listeners. One stream with layers that the SFU can drop. It is more upload-efficient, but depends on codec and browser support (usually VP9 or AV1).

Where the analogy breaks: the host in an SFU still handles all the traffic, so server **bandwidth** (data through the network card) is high even though its CPU work is light.

### Step by step: counting the load

Assume each video stream is 1.5 Mbps (an illustrative figure) and compare a 6-person call in each topology.

1. **Mesh, per participant.** Upload: N - 1 = 5 streams × 1.5 = **7.5 Mbps**. Download: also 5 streams, 7.5 Mbps. The device also encodes video for 5 connections. Many home uplinks cannot sustain 7.5 Mbps.
2. **Mesh, whole call.** Connections = N × (N - 1) ÷ 2 = 6 × 5 ÷ 2 = **15**. No servers involved.
3. **SFU, per participant.** Upload: 1 stream. With simulcast at 1.5, 0.5 and 0.15 Mbps layers, that is about **2.2 Mbps**. Download: up to 5 streams, but the SFU can send small layers for thumbnails and only the active speakers in full.
4. **SFU, server.** Receives 6 streams and forwards up to 6 × 5 = 30 copies. Little CPU (no decoding), lots of bandwidth.
5. **MCU, per participant.** Upload 1 stream, download 1 mixed stream: about 1.5 Mbps each way. Ideal for weak devices.
6. **MCU, server.** Decodes 6 streams, composes layouts, encodes output: heavy CPU or GPU work, and extra delay from buffering.

| Call size N | Mesh upload per person | Mesh connections | SFU upload per person (simulcast) |
| --- | --- | --- | --- |
| 2 | 1.5 Mbps | 1 | about 2.2 Mbps |
| 4 | 4.5 Mbps | 6 | about 2.2 Mbps |
| 6 | 7.5 Mbps | 15 | about 2.2 Mbps |
| 10 | 13.5 Mbps | 45 | about 2.2 Mbps |

The mesh column grows with every new person; the SFU column stays flat. That is why mesh stops being practical at around 4 to 6 participants and most products use an SFU.

### What an SFU does besides forwarding

- **Bandwidth estimation**: for each viewer it measures how much data the connection can take and chooses the simulcast layer to match.
- **Active speaker and last-N**: in large rooms it forwards audio from the loudest speakers and video from only the last N people who spoke.
- **Selective subscription**: a client can ask for only the tracks and sizes it is displaying.

One consequence to remember: the SFU decrypts each connection's transport encryption, so it **can see the media**. True **end-to-end encryption** needs an extra layer (SFrame with browser insertable streams) and then the server can no longer record or transcode.

### Recording, big audiences and scaling

- **Recording** is usually done by a separate **egress** service: a hidden participant joins the room, subscribes to the tracks and writes a file or pushes a live stream. Keeping it out of the SFU process protects live call quality.
- **Big audiences**: speakers use WebRTC through the SFU; thousands of viewers watch a broadcast format such as HLS, or a WHEP feed (WHIP and WHEP are standard HTTP-based ways to publish and play WebRTC streams).
- **Scaling**: one room normally lives on one SFU node. A control plane spreads rooms across nodes by load. For global or very large rooms, SFUs in several regions relay tracks between each other (**cascading**), so each client connects to a nearby node. When scaling down, drain nodes by waiting for rooms to end instead of killing live calls.

Common SFU products, as of December 2026, include LiveKit (open-source, Go), mediasoup (a lower-level Node.js and Rust toolkit), Janus and Jitsi Videobridge, plus hosted services. Features and APIs change, so check current documentation.

### How to choose

- One-to-one call, privacy matters: mesh (direct peer-to-peer), with a TURN relay server as fallback for strict networks.
- Team meeting of 5 to 50, possibly recorded: SFU with simulcast and separate egress for recording.
- Webinar with a few speakers and hundreds of viewers: SFU for speakers plus a broadcast stream for the audience.
- Phone dial-in, legacy room systems or very weak devices: an MCU or a mixing gateway for those participants.
- Warning signs: a mesh design for more than about 6 people, an SFU deployment where UDP ports are not reachable, or "end-to-end encrypted" claims for a service that also records on the server.

## Core idea

### The multi-party problem

In a one-to-one call each side sends one stream and receives one stream. With N participants everyone wants to see and hear N-1 others. Video upload is the scarce resource: a typical home uplink is a few Mbps, and encoding video is CPU-intensive (see [[webrtc]] for peer connection basics).

### Topology 1: full mesh

Every participant opens a peer connection to every other participant.

```mermaid
flowchart LR
  A((A)) --- B((B))
  A --- C((C))
  A --- D((D))
  B --- C
  B --- D
  C --- D
```

- Each client uploads N-1 copies of its video and encodes N-1 times (browsers may share the encoder across senders in some cases, but you still send N-1 streams).
- Connections in total: N x (N-1) / 2.
- Illustrative numbers: at 1.5 Mbps per video stream, a 6-person mesh needs each client to upload 5 x 1.5 = 7.5 Mbps and download the same, which exceeds many home uplinks.
- Pros: no media server cost, lowest latency, true peer-to-peer privacy (media never touches your servers unless TURN relay is used).
- Cons: does not scale beyond about 4 to 6 users, no server-side recording, hard to manage quality per viewer.
- Use for: 1:1 calls, small private groups, P2P file transfer.

### Topology 2: SFU (Selective Forwarding Unit)

Each participant sends **one** upstream to the SFU. The SFU forwards (relays RTP packets, without decoding or re-encoding) to every other participant who subscribes.

```mermaid
flowchart LR
  A["Client A"] -->|"1 upstream"| SFU["SFU"]
  B["Client B"] -->|"1 upstream"| SFU
  C["Client C"] -->|"1 upstream"| SFU
  SFU -->|"B and C streams"| A
  SFU -->|"A and C streams"| B
  SFU -->|"A and B streams"| C
```

- Uplink per client: 1 stream (or a few simulcast layers). Downlink: N-1 streams, which the SFU can reduce by only forwarding visible or active-speaker streams.
- SFU CPU cost is low (packet forwarding, bandwidth management, no transcoding), so one server can handle hundreds to a few thousand streams depending on hardware and bitrate (always load test; figures depend on codec, bitrate and NIC).
- The SFU terminates each client's DTLS/SRTP session, so it **can see media** unless you add end-to-end encryption with insertable streams / **SFrame** (RFC 9605 for SFrame; browser support for the underlying transform APIs varies).
- RFC 7667 describes RTP topologies including SFU-style relays.

#### Simulcast and SVC

Different receivers have different bandwidth and window sizes. The SFU needs different qualities of the same source without transcoding:

- **Simulcast**: the sender encodes the same video as several independent streams (for example 1080p, 540p and 270p, often labelled `h`, `m`, `l` or by `rid` values) and sends all of them. The SFU picks one per receiver and switches as bandwidth changes. Costs extra uplink and sender CPU. Widely supported (VP8, H.264, and VP9/AV1 in many stacks).
- **SVC (Scalable Video Coding)**: a single stream with layers (spatial, temporal) where higher layers build on lower ones; the SFU drops layers per receiver. More efficient than simulcast on the uplink, with modes such as `L3T3` (3 spatial and 3 temporal layers) defined in the W3C WebRTC SVC extension. Codec and browser support varies (VP9 and AV1 are the usual candidates), so check before relying on it.
- **Dominant-speaker detection and last-N**: forward only audio from the loudest speakers and video from the last N active speakers; essential for large rooms.
- **Bandwidth estimation**: the SFU runs congestion control on each downstream leg (transport-wide congestion control / Google Congestion Control) and picks layers within the estimated budget.
- **Selective subscription**: clients request specific tracks and sizes (for example thumbnails get the lowest layer).

### Topology 3: MCU (Multipoint Control Unit)

The server **decodes** every incoming stream, composites them into a single mixed video layout and mixed audio, encodes it, and sends one stream per participant.

```mermaid
flowchart LR
  A["Client A"] --> MCU["MCU: decode, mix, encode"]
  B["Client B"] --> MCU
  C["Client C"] --> MCU
  MCU -->|"1 mixed stream"| A
  MCU -->|"1 mixed stream"| B
  MCU -->|"1 mixed stream"| C
```

- Each client has 1 upstream and 1 downstream: ideal for weak devices, SIP/H.323 room systems, and phone dial-in.
- The server pays: decode + compose + encode per participant is CPU or GPU heavy, and latency is higher (extra buffering).
- Layout is fixed server-side (clients cannot rearrange tiles).
- Use for: legacy interop, low-power endpoints, broadcast compositing, and **recording** in a single mixed file (often done in a separate **egress** component rather than the live path).

### Comparison

| | Mesh | SFU | MCU |
| --- | --- | --- | --- |
| Client upload | N-1 streams | 1 stream (x simulcast layers) | 1 stream |
| Client download | N-1 streams | Up to N-1 (selectable) | 1 stream |
| Server CPU | None | Low | High (transcode) |
| Server bandwidth | None (or TURN) | High (all media) | High |
| Added latency | Lowest | Low | Higher |
| Layout control | Client | Client | Server |
| E2EE feasible | Yes | With SFrame | No (server decodes) |
| Typical max room | 4-6 | 10s to 1000s (with last-N and subscriptions) | Tens |
| Cost | Lowest | Medium | Highest |

### SFU products

| Option | Notes |
| --- | --- |
| **LiveKit** | Open-source (Apache 2.0) SFU written in Go, with a cloud offering; server APIs, SDKs for web, mobile and server; built-in rooms, tracks, simulcast, egress/ingress (recording, RTMP in/out), agents framework for AI voice participants. |
| **mediasoup** | A Node.js (and Rust) library with a C++ worker; low-level SFU toolkit: you write your own signaling and room logic. Flexible, more engineering. |
| **Janus** | C-based general-purpose WebRTC server with plugins (VideoRoom is an SFU plugin). |
| **Jitsi (Videobridge)** | Java SFU used by Jitsi Meet; full app available to self-host. |
| **Pion** | Go WebRTC library; many SFUs are built on it (LiveKit uses Pion). |
| **Managed** | Hosted platforms (Twilio, Agora, Daily, Cloudflare Calls and others) sell SFU as a service; see [[realtime-managed-services]]. Check current product status and pricing. |

### Recording and streaming out

- **Client-side recording** with `MediaRecorder`: simple but unreliable (users close tabs) and only what that client receives.
- **Server-side egress**: a headless client or compositor joins the room as a hidden participant, subscribes to tracks, and writes files (WebM/MP4) or pushes to **RTMP/HLS** for viewers beyond the interactive limit. LiveKit calls this Egress.
- **Track recording**: store each participant's raw track separately for later editing (needs no live compositing).
- **Large audiences**: interactive participants use WebRTC; thousands of viewers watch HLS/DASH or WHEP-based low-latency feeds. **WHIP** (ingest) and **WHEP** (egress) are IETF protocols to publish and subscribe over HTTP without custom signaling.

### Scaling calls

A single room normally lives on one SFU node, because forwarding needs local access to all tracks. Scaling then means:

1. **Many rooms across many nodes**: a control plane assigns each room to a node by load (CPU, bandwidth, participants), tracked in Redis or a database.
2. **Large rooms**: SFU **cascading**: several SFUs in different regions relay tracks between themselves, with clients attaching to the nearest SFU. This reduces latency for global rooms and lets a room exceed one node's limits.
3. **Geography**: place SFUs near users, keep TURN close, and use anycast or latency-based routing.
4. **Autoscaling**: scale on bandwidth and CPU, drain nodes by waiting for rooms to end (do not kill live calls), and put new rooms on fresh nodes.
5. **Ports and networking**: SFUs need UDP ports reachable from the internet (often one UDP port multiplexed, plus TCP/TLS fallback on 443), public IPs or correct NAT announcements, and a TURN fallback. Kubernetes needs host networking or specially exposed UDP ranges.
6. **Observability**: monitor per-participant RTT, packet loss, jitter, bitrate and quality-limitation reasons from `getStats()` and server metrics (see [[backend/observability]]).

## Example

### Joining a LiveKit room and publishing (TypeScript, `livekit-client` and `livekit-server-sdk`)

Server: mint a short-lived access token (the API secret never leaves the server).

```ts
import { AccessToken } from "livekit-server-sdk";

export async function tokenFor(user: string, room: string) {
  const at = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
    identity: user,
    ttl: "10m",                                   // short-lived
  });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });
  return await at.toJwt();                        // toJwt is async in recent SDK versions
}
```

Client:

```ts
import { Room, RoomEvent, Track } from "livekit-client";

const room = new Room({ adaptiveStream: true, dynacast: true }); // subscribe to right-sized layers; pause unused layers
room.on(RoomEvent.TrackSubscribed, (track) => {
  if (track.kind === Track.Kind.Video) track.attach(document.querySelector("#remote")!);
});
await room.connect(process.env.NEXT_PUBLIC_LIVEKIT_URL!, token);
await room.localParticipant.setCameraEnabled(true);   // publishes with simulcast by default
await room.localParticipant.setMicrophoneEnabled(true);
```

API details evolve; confirm against the current LiveKit docs before copying.

### Plain WebRTC simulcast (browser)

```ts
const pc = new RTCPeerConnection(config);
pc.addTransceiver(videoTrack, {
  direction: "sendonly",
  sendEncodings: [
    { rid: "h", maxBitrate: 1_500_000 },
    { rid: "m", maxBitrate: 500_000, scaleResolutionDownBy: 2 },
    { rid: "l", maxBitrate: 150_000, scaleResolutionDownBy: 4 },
  ],
});
// An SFU receiving three rids forwards one of them per subscriber
```

### Choosing a topology (worked scenarios)

- 1:1 telehealth visit: mesh (P2P) with TURN fallback, E2E privacy simple. Cost: only TURN.
- 8-person team stand-up, recorded: SFU with simulcast, server egress for recording. Each client uploads about 3 layers (illustratively 1.5 + 0.5 + 0.15, roughly 2.2 Mbps).
- 200-person webinar, 5 speakers: SFU for speakers plus HLS or low-latency WHEP for the audience, or a cascade of SFUs with audience clients as subscribe-only.
- Joining from a phone dial-in or legacy SIP room system: gateway or MCU-style mixing for those endpoints.

## Pitfalls

- **Choosing mesh "to save money".** Client bandwidth and CPU then limit quality and device support, and each added participant degrades everyone's call. Move to an SFU before 5 or 6 participants.
- **Forgetting that an SFU sees media.** DTLS-SRTP terminates at the SFU; true end-to-end encryption needs SFrame/insertable streams and key management, which also disables server-side recording and transcoding.
- **Simulcast without sender headroom.** Sending three layers raises uplink and CPU; weak senders may need fewer layers or `dynacast`-style pausing of unused layers.
- **Not subscribing selectively.** Rendering 50 tiles at full resolution wastes downlink; request low layers for thumbnails, pause off-screen tracks, use last-N.
- **Killing nodes mid-call.** Autoscaling by terminating pods drops live rooms. Drain: stop assigning new rooms, wait for rooms to end or migrate gracefully.
- **UDP not reachable.** Many deployments fail in containers or clouds because UDP port ranges or announced public IPs are wrong. Test with a client behind a strict firewall and enable TCP/TLS TURN fallback.
- **Recording in the live path.** Compositing and encoding inside the SFU process steals CPU from forwarding; run egress as a separate service.
- **Treating TURN as optional.** The SFU lowers but does not remove the need for relay fallbacks for restricted networks (see [[webrtc]]).

> **Note:** Treat vendor features (simulcast defaults, SVC modes, E2EE support, API names) as version-dependent. Verify against the current documentation of LiveKit, mediasoup or your provider before designing around a specific capability.

## Revision questions

<details>
<summary>Why does a mesh WebRTC call stop scaling, and what are the numbers?</summary>

Each participant must send a separate encoded stream to every other participant, so uplink and encoding load grow linearly per client (N-1 streams) and the total connections grow as N(N-1)/2. For example, 6 people at 1.5 Mbps each means 7.5 Mbps of upload per client, beyond many home connections. Practical limit is around 4 to 6.

</details>

<details>
<summary>What does an SFU do, and why doesn't it need to decode video?</summary>

It receives each participant's RTP stream and forwards packets to subscribers, deciding which stream or layer each receiver gets based on bandwidth, visibility and active speaker. Because it relays encoded packets (rewriting headers and sequence numbers), it needs no decode or re-encode, making it CPU-cheap.

</details>

<details>
<summary>Explain simulcast versus SVC.</summary>

Simulcast sends several independent encodings of the same source at different resolutions and bitrates; the SFU picks one per subscriber. SVC sends one layered encoding where the SFU can drop enhancement layers. SVC is more uplink-efficient but depends on codec and browser support (VP9, AV1); simulcast is more widely supported but uses extra uplink and encoding CPU.

</details>

<details>
<summary>When would you choose an MCU over an SFU?</summary>

When endpoints cannot decode multiple streams (very low-power devices), when you must interoperate with legacy systems such as SIP or H.323 rooms or phone bridges, or when you need a single composited feed. The trade-offs: high server CPU, extra latency, fixed layout and no end-to-end encryption.

</details>

<details>
<summary>How would you scale a global video platform with rooms of up to 500 participants?</summary>

Use many SFU nodes with a control plane that assigns rooms by load, cascade SFUs across regions so clients connect to the nearest node, limit forwarded streams with last-N, dominant speaker and selective subscription, use simulcast/SVC and bandwidth estimation per downstream, and provide HLS/WHEP for view-only audience beyond interactive limits. Run recording as separate egress workers, drain nodes before scaling in, and monitor per-participant stats.

</details>

<details>
<summary>How can you record a WebRTC room reliably?</summary>

Do not rely on a client's browser. Use server-side egress: a recorder joins as a hidden participant, subscribes to tracks, and either composites them into a single file or stores per-track files. Run it separately from the SFU's forwarding path so recording load cannot degrade live quality.

</details>

## Related

- [[webrtc]] for peer connections, ICE and signaling fundamentals
- [[realtime-overview]] for choosing between real-time techniques
- [[scaling-websockets]] for the signaling tier, which scales like any WebSocket service
- [[realtime-managed-services]] for hosted SFUs and when to buy rather than build
- [[system-design/design-video-streaming]] for broadcast-style streaming with HLS and CDNs
- [[system-design/load-balancing]] for placing rooms and sessions across nodes
- [[networking/udp]] for the transport carrying the media
- [[backend/observability]] for monitoring call quality
