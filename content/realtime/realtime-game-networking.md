---
title: "Real-time game and multiplayer networking"
summary: "How multiplayer games stay playable over lossy, laggy networks: UDP, authoritative servers, tick rate, snapshots and delta compression, client-side prediction, interpolation, lag compensation, lockstep and rollback netcode."
parent: null
order: 90
level: advanced
tags: [realtime, games, udp, netcode, prediction]
updated: 2026-12-09
sources:
  - https://gafferongames.com/post/what_every_programmer_needs_to_know_about_game_networking/
  - https://gafferongames.com/post/snapshot_interpolation/
  - https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking
  - https://www.gabrielgambetta.com/client-server-game-architecture.html
  - https://datatracker.ietf.org/doc/html/rfc768
  - https://github.com/pond3r/ggpo
---

## TL;DR

Multiplayer games run on the same internet as web apps but need updates 20 to 128 times per second with lag of tens of milliseconds. The standard recipe: UDP transport, an **authoritative server** that runs the true simulation at a fixed **tick rate**, clients that **predict** their own movement to feel instant, **interpolate** other players between snapshots to look smooth, and the server **rewinds time** (lag compensation) so hits land where the shooter saw the target. Fighting games use **rollback** instead.

## Explained simply

### The problem, before any jargon

A web page is fine if a response takes 200 ms. A shooting game is not. Players expect to see themselves move at once, to see others move smoothly, and to have a shot count when their crosshair was on the target. Yet every message takes real time to cross the internet.

Two numbers describe this. **Latency** (ping, round-trip time) is how long a packet takes to reach the server and come back; under about 50 ms feels instant in most action games. **Jitter** is how much that time varies from packet to packet. A third problem is **packet loss**: some packets never arrive.

On top of this, you cannot trust players. If the game believed a client that said "I am now at x=10", anyone could write a cheat that teleports. So the design has to feel instant, look smooth, stay fair and resist cheating, all at once.

### The picture to keep in your head

Picture a live orchestra whose members are in different cities.

- The **conductor** is the **authoritative server**. It decides what the music really is. Musicians send only what they did (the **inputs**: keys pressed, aim angle), never claims about the result.
- Each musician plays their own part immediately, without waiting for the conductor, so it feels natural. That is **client-side prediction**. When the conductor's correction arrives, they adjust (**reconciliation**).
- What you hear of the other musicians is deliberately a beat behind, so it plays smoothly even if one note arrives late. That is **interpolation**.
- If you shout "I clapped exactly when he moved!", the conductor rewinds the recording to that moment to judge. That is **lag compensation**.

The server runs a **tick**: one fixed step of the simulation, for example 60 per second (every 16.67 ms). Each tick it reads inputs, advances the world and sends out state **snapshots**, often at a lower rate such as 20 per second to save bandwidth.

### Step by step: prediction and reconciliation with numbers

Each key press moves the player 1 unit. The client numbers its inputs and remembers the ones the server has not confirmed.

1. The client starts at x = 0. The player presses right three times, creating inputs 1, 2 and 3. The client moves at once using the same movement code as the server. It now shows x = 3 and keeps inputs 1, 2 and 3 in a list. Each input is also sent to the server.
2. Meanwhile the server has only received input 1. It simulates it and sends a snapshot: "last processed input = 1, your x = 1".
3. The snapshot reaches the client. The client sets its position to the server's value (x = 1) and discards input 1 from its list.
4. It then **replays** the remaining inputs 2 and 3 on top of x = 1: x = 3 again.

The player saw no change at all. Prediction was right.

Now suppose another player bumped into you, and the server says "after input 1, your x = 0.5". The client replays inputs 2 and 3 from 0.5 and gets x = 2.5. The player's screen moves from 3 to 2.5: a small correction, usually smoothed over a few frames.

Prediction works for your own character, because it depends on your own inputs. It cannot work for other players, whose inputs you do not know. For them you use interpolation.

### Step by step: interpolation and lag compensation

Snapshots about other players arrive every 50 ms (20 per second). Drawing them as they arrive looks choppy. So the client draws other players 100 ms in the past, always between two snapshots it already has.

- Snapshots: at 900 ms the enemy was at x = 11, at 950 ms at x = 12.
- Current time is 1025 ms, so the client renders time 925 ms. That is halfway between the two snapshots.
- Drawn position: 11 + 0.5 x (12 - 11) = 11.5.

The price of smoothness is that you see enemies 100 ms behind. That creates a fairness problem for shooting. Say your ping is 80 ms (40 ms each way). You shoot at what you see. By the time the shot reaches the server, the enemy has moved. So the server keeps a short history of positions, **rewinds** the target to the time you fired, which is roughly 40 + 100 = 140 ms before the shot arrived, tests the hit there, and then restores the present. "I hit him on my screen" counts. The side effect is that a victim can be hit after reaching cover on their own screen, so servers limit how far they rewind.

### Choosing how to send: UDP and the other models

**UDP** is a transport that does not resend lost packets or enforce order. TCP does both, but if one packet is lost, everything behind it waits (**head-of-line blocking**). For a position that will be replaced 16 ms later, resending the old one is wasted time. So most games use UDP plus a thin reliability layer for important events (a player died, a chat line), and let state simply be overwritten by the next snapshot. Browser games use WebSocket (TCP), or WebRTC data channels and [[webtransport]] when they need unreliable delivery.

Other models, in one sentence each:

- **Deterministic lockstep** (many strategy games): everyone sends only inputs and runs an identical simulation, waiting for the slowest player each turn.
- **Rollback** (fighting games): guess the other player's input, keep simulating, and if the guess was wrong, go back a few frames and re-run quickly.
- **Client-authoritative**: the client reports its state. Easy and instant, but trivial to cheat, so only for casual or co-op games.

### How to spot it

- If the design says "the client sends its position", expect cheating. Ask for inputs up and snapshots down instead.
- Pick tick rate by genre and cost: roughly 20 to 30 Hz for large-scale games, 64 to 128 Hz for competitive shooters. Higher is smoother but costs more CPU and bandwidth per player.
- Bandwidth budgets are small. For example, 20 visible entities at 24 bytes each, 20 snapshots a second, is about 20 x 24 x 20 = 9,600 bytes per second per player (illustrative), which is why games compress and only send what a player can see.
- Always validate inputs on the server (maximum speed, fire rate, line of sight) and send each client only what it may know.

## Core idea

### Why games are different from web apps

A web page is fine with 200 ms latency and reliable ordered delivery. A shooter is not: at 30 ms ping a stale packet is worthless because a newer one supersedes it. Terms:

- **Latency (ping, RTT)**: time for a packet to go to the server and back. Under about 50 ms feels instant in most action games; above 100 ms needs compensation to feel fair.
- **Jitter**: variation in latency between packets.
- **Packet loss**: the share of packets that never arrive.
- **Bandwidth**: bytes per second; budgets are small (tens of KB/s per player is typical).
- **Tick**: one step of the simulation. **Tick rate** is steps per second (Hz). Commonly cited values range from 20 to 30 Hz in large-scale games to 64 to 128 Hz in competitive shooters; the right number depends on genre and cost.

### Transport: why UDP (and when not)

**TCP** gives reliable, ordered delivery, but if one packet is lost, every later packet waits behind it (**head-of-line blocking**) and congestion control slows everything. For a position update that will be replaced in 16 ms, retransmitting the old one is waste. **UDP** (RFC 768) is connectionless and unreliable: no retransmit, no ordering, no congestion control, so the game builds only what it needs on top.

| Transport | Reliability | Ordering | Typical game use |
| --- | --- | --- | --- |
| Raw **UDP** | None | None | Position and input streams, voice |
| **UDP plus a reliability layer** (ENet, Steam Sockets, Valve GameNetworkingSockets, Yojimbo, Photon, Unity Netcode, RakNet) | Per-channel selectable | Per-channel selectable | Most native games: reliable channel for chat and events, unreliable for state |
| **TCP** | Full | Full | Turn-based games, lobbies, login, matchmaking, store |
| **WebSocket** (over TCP) | Full | Full | Browser games, slower-paced or turn-based |
| **WebRTC DataChannel** | Configurable | Configurable | Browser peer-to-peer or server games needing unreliable mode (see [[webrtc]]) |
| **WebTransport** (HTTP/3, QUIC) | Streams and datagrams | Configurable | Newer browser option for unreliable datagrams (see [[webtransport]]) |
| **QUIC** | Streams and datagrams | Per stream | Emerging in native engines |

A game protocol typically sends a **packet header with a sequence number and an ack bitfield** acknowledging the last 32 received packets. That gives the sender loss information and lets it resend only data that must be reliable (events), while state is simply superseded by the next snapshot. MTU matters: keep packets under about 1200 bytes to avoid IP fragmentation.

### Network topologies

| Topology | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Dedicated authoritative server** | Server owns the truth; clients send inputs | Anti-cheat, consistent, scales | Server cost, latency to server |
| **Listen server** | One player's machine is the server | Cheap | Host advantage, host leaves, NAT problems |
| **Peer-to-peer (full mesh)** | Everyone talks to everyone | No server, direct paths | O(n squared) links, cheating, NAT traversal, scales to few players |
| **Relay / P2P through relay** | Peers via relay servers (Steam Datagram Relay, TURN) | Hides IPs, NAT-proof | Extra hop |
| **Client-authoritative** | Client reports its state | Trivial, no latency | Anyone can cheat; only for casual or co-op games |
| **Server mesh / sharded worlds** | World split across many servers (MMOs) | Huge worlds | Handoff complexity |

### The authoritative server model

The client is **untrusted**. It sends only **inputs** (keys pressed, aim angle), never "I am now at x=10". The server applies inputs to the one true simulation and sends back the resulting state. This stops teleport and speed hacks, but a naive version feels laggy because you wait a full round trip to see yourself move. The next techniques fix feel without giving up authority.

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  C->>C: apply input locally and predict
  C->>S: input number 41 move right
  S->>S: simulate tick with input 41
  S-->>C: snapshot with last processed input 41 and position
  C->>C: reconcile with server and replay inputs 42 to 45
```

### The server loop

The server runs a **fixed timestep** loop (for example 60 ticks per second = 16.67 ms per tick). Each tick: read all received inputs, step the simulation, build snapshots, send them. Fixed steps make the simulation deterministic and independent of frame rate (see Glenn Fiedler's "Fix Your Timestep"). Clients render at their own frame rate and may send inputs every frame but the server applies them per tick.

Send rate and tick rate can differ: the server may simulate at 60 Hz but send state to clients at 20 to 30 Hz to save bandwidth. Higher rates cut perceived latency and improve hit registration but increase CPU and bandwidth per player.

### State synchronisation techniques

#### Snapshots, deltas and interest management

A **snapshot** is the world state at a tick. Sending everything every tick is wasteful, so:

- **Delta compression**: send only what changed relative to the last snapshot the client acknowledged (Quake 3 style). If the client has not acked, fall back to an older baseline or a full snapshot.
- **Quantisation**: encode positions as fixed-point integers in a known range (for example 16 bits per axis) and rotations as smallest-three quaternions.
- **Interest management** (area of interest): send each client only entities near it or visible to it. This is both a bandwidth optimisation and an anti-cheat measure (do not send enemy positions behind walls).
- **Prioritisation**: entities get an accumulated priority score per tick; send highest priority within the byte budget.
- **Bit packing and entropy coding** for the remaining bytes.

#### Entity replication vs event replication

State (positions, health) is continuous and can be unreliable. **Events** (a door opened, a player died, a chat line) must arrive exactly once, so they go through a reliable channel or are repeated in every snapshot until acknowledged.

### Client-side prediction and reconciliation

**Client-side prediction** means the client applies its own input immediately using the same movement code as the server, so the player sees zero delay. Each input has a sequence number and is kept in a buffer. When a server snapshot arrives with "last processed input = N", the client:

1. Sets its state to the server's authoritative state.
2. **Re-applies** all stored inputs after N (**reconciliation**, or "replay").

If prediction was right, nothing visibly changes. If wrong (you were pushed by another player, or collided), the client snaps or smooths to the corrected position. Prediction works well for your own character because it depends mostly on your own inputs; it does not work for other players, whose inputs you do not know.

### Entity interpolation and extrapolation

Other entities arrive as discrete snapshots, say 20 per second. Showing them as-is looks choppy. **Interpolation** renders other players slightly in the past (for example 100 ms behind, or two snapshot intervals), smoothly blending between the two snapshots that bracket the render time. The cost is a deliberate **interpolation delay**; the benefit is smoothness even with one lost packet. **Extrapolation** (dead reckoning) predicts forward from the last known velocity when no newer snapshot exists; it is cheaper in latency but produces visible errors when players change direction, so it is used briefly for fast, predictable objects (vehicles, projectiles) with a cap.

```mermaid
flowchart LR
  A["Snapshot t0"] --> I["Render at t minus 100 ms: interpolate"]
  B["Snapshot t1"] --> I
  C["Snapshot t2 not yet arrived"] -.-> E["If late: extrapolate briefly"]
```

### Lag compensation

A shooter sees an enemy where the enemy was about `ping/2 + interpolation delay` ago. By the time the shot reaches the server the enemy has moved. **Lag compensation** (Valve's Source engine, also used by Overwatch and many shooters) has the server keep a short history of entity positions (for example 200 to 1000 ms), **rewind** the target positions to the time the shooter fired (command time minus latency minus interpolation), run the hit test there, then restore. This favours the shooter: "I hit him on my screen, it counts." The downside is the **shot behind cover** effect, where the victim has already moved behind a wall on their own screen but still dies. Servers cap how far back they will rewind to limit abuse by high-ping players.

### Deterministic lockstep

In **lockstep** (RTS games like Age of Empires and StarCraft), clients exchange only **inputs**, never state. Every client runs an identical, **deterministic** simulation (same inputs gives bit-identical result, so no uncontrolled floating-point or random behaviour). Each turn the game waits until it has everyone's inputs for that turn before advancing. This supports thousands of units with tiny bandwidth, but speed equals the slowest player and any desync (a single nondeterministic operation) is fatal, so games checksum state periodically. Common mitigation: input delay of a few frames.

### Rollback netcode

**Rollback** (GGPO, used in fighting games and modern titles) also exchanges inputs and runs deterministically, but it does not wait. Each client **predicts** the remote player's input (usually "same as last frame") and keeps simulating. When the real input arrives and differs, it **rolls back** to that frame's saved state and **re-simulates** forward to the present within a single frame, invisible to the player. It needs fast save/restore of game state and a deterministic engine, but the result feels like local play up to roughly 100+ ms of latency.

### Anti-cheat, security and fairness

- Authoritative server: validate every input (max speed, fire rate, cooldowns, line of sight).
- Do not trust client-reported hits, positions or damage.
- Replicate only what a client may know (fog of war).
- Encrypt and authenticate packets (DTLS, or token-authenticated connections like netcode.io) so third parties cannot spoof or hijack sessions.
- Rate-limit and protect against **UDP reflection and amplification**: do not respond to unauthenticated packets with larger replies.
- Fairness features: skill and latency based **matchmaking**, region selection, peeker's advantage awareness, tick-rate and interpolation settings.

### NAT traversal and connection setup

Most players are behind **NAT** and cannot accept inbound connections. Solutions: dedicated servers with public IPs; **STUN** to discover public address and **UDP hole punching** for peer-to-peer; **TURN** or platform relays as a fallback (see [[webrtc]]). Matchmaking and lobbies normally use HTTPS or WebSocket and hand clients a server address plus a signed connection token.

### Comparison of synchronisation models

| Model | Sends | Bandwidth | Latency feel | Cheat resistance | Typical genres |
| --- | --- | --- | --- | --- | --- |
| Authoritative state + prediction + interpolation | Inputs up, snapshots down | Medium | Great for self, slightly delayed others | High | FPS, battle royale, action RPG |
| Deterministic lockstep | Inputs only | Very low | Delayed by slowest peer | Medium (maphack risk) | RTS, some strategy |
| Rollback | Inputs only | Low | Near-local | Medium | Fighting games, some platformers |
| Client authoritative | State up | Low | Instant | Very low | Casual co-op |
| Turn-based request/response | Moves | Minimal | Not time-critical | High | Cards, board games |

## Example

### 1. Fixed-timestep server loop (TypeScript)

```ts
const TICK_MS = 1000 / 60;            // 60 Hz simulation
let acc = 0, last = performance.now(), tick = 0;

function loop() {
  const now = performance.now();
  acc += now - last; last = now;
  while (acc >= TICK_MS) {            // catch up in fixed steps
    for (const input of drainInputs()) applyInput(world, input); // validate first
    stepWorld(world, TICK_MS / 1000);
    if (++tick % 3 === 0) broadcastSnapshots(world, tick); // send at 20 Hz
    acc -= TICK_MS;
  }
  setTimeout(loop, 1);
}
loop();
```

### 2. Client prediction and reconciliation

```ts
const pending: {seq: number; dx: number}[] = [];
let seq = 0;

function onLocalInput(dx: number) {
  const input = { seq: ++seq, dx };
  player.x += dx * SPEED;            // predict immediately, same code as server
  pending.push(input);
  socket.send(encode(input));
}

function onSnapshot(s: { lastProcessedSeq: number; x: number }) {
  player.x = s.x;                                   // trust the server state
  while (pending.length && pending[0].seq <= s.lastProcessedSeq) pending.shift();
  for (const p of pending) player.x += p.dx * SPEED; // replay unacknowledged inputs
}
```

### 3. Worked interpolation and lag-compensation numbers (illustrative)

Server sends snapshots at 20 Hz (every 50 ms). The client renders others 100 ms in the past, so it always has two snapshots to blend. Shooter ping is 80 ms (one way 40 ms) and interpolation delay 100 ms. The shot reaches the server at time T; the server rewinds the target to about `T - 40 - 100 = T - 140 ms`, tests the hit against that historical position, then restores the present state.

Bandwidth sketch: 20 players visible, 24 bytes per entity after quantisation and delta, 20 snapshots per second gives about `20 x 24 x 20 = 9.6 KB/s` per client before headers (illustrative).

## Pitfalls

- **Trusting the client.** Client-reported damage, positions or cooldowns will be abused; validate server-side.
- **Variable timestep in simulation.** Physics and prediction diverge; use a fixed step and decouple rendering.
- **Prediction code that differs from the server.** Clients and server must share movement code, or reconciliation constantly corrects.
- **Using TCP for state streams.** Head-of-line blocking creates rubber-banding spikes after any loss.
- **No interest management.** Bandwidth grows O(n squared) with players and leaks hidden positions.
- **Floating-point nondeterminism in lockstep or rollback.** Different CPUs or compilers can desync; use fixed-point or locked math and checksum state.
- **Unlimited lag compensation.** A high-ping player can shoot "into the past"; cap the rewind window.
- **Ignoring clock sync.** Use sequence numbers and tick numbers, not wall-clock time, for ordering.
- **Packets above MTU.** Fragmentation magnifies loss; keep under about 1200 bytes.

> **Note:** Tick rates, buffer sizes and interpolation delays are tuned per game; the figures here are typical illustrations, not standards. Measure with real network conditions (use a tool such as `tc netem` on Linux to add delay, jitter and loss).

## Revision questions

<details>
<summary>Why do real-time games use UDP instead of TCP?</summary>

TCP's reliable in-order delivery causes head-of-line blocking: a lost packet stalls newer, more relevant ones. Game state is superseded every few milliseconds, so retransmission is waste. UDP lets the game choose per message type: unreliable for state, a selectively reliable channel for events.

</details>

<details>
<summary>Explain client-side prediction and server reconciliation.</summary>

The client applies its inputs immediately using the same simulation code as the server and stores each input with a sequence number. When the authoritative snapshot arrives containing the last processed input number, the client adopts that state and replays the inputs not yet acknowledged. If prediction matched, nothing changes; otherwise the position is corrected.

</details>

<details>
<summary>What is entity interpolation, and why render other players in the past?</summary>

Other players arrive as discrete snapshots. Rendering them about two snapshot intervals behind lets the client always blend between two known snapshots, giving smooth motion and tolerance to a lost packet, at the cost of a small intentional delay.

</details>

<details>
<summary>How does lag compensation work and what is its downside?</summary>

The server stores recent position history, rewinds targets to what the shooter saw at fire time (minus latency and interpolation delay), tests the hit, then restores. It makes shots feel fair for the shooter, but victims can be hit after reaching cover. Rewind is capped to limit abuse.

</details>

<details>
<summary>Compare lockstep and rollback netcode.</summary>

Both send only inputs and need a deterministic simulation. Lockstep waits for all inputs each turn, so latency equals the slowest player; it scales to thousands of units (RTS). Rollback predicts remote inputs, simulates immediately, and re-simulates from a saved state when the real input differs, giving near-local feel (fighting games) at the cost of fast state save/restore.

</details>

<details>
<summary>What does a tick rate trade off?</summary>

Higher tick rates reduce simulation and input latency and improve hit accuracy, but raise server CPU and bandwidth per player. Simulation tick and snapshot send rate can be decoupled, for example simulating at 60 Hz and sending at 20 Hz.

</details>

## Related

- [[webrtc]] for peer-to-peer data channels and NAT traversal
- [[webtransport]] for unreliable datagrams in browsers
- [[websockets-protocol]] for browser games that accept TCP semantics
- [[networking/udp]] for the transport underneath
- [[networking/tcp]] for why head-of-line blocking happens
- [[networking/nat-and-firewalls]] for why peers cannot connect directly
- [[scaling-websockets]] for scaling connection-holding servers
