---
title: "MQTT and IoT messaging"
summary: "The lightweight publish/subscribe protocol of IoT: brokers, topics and wildcards, QoS 0/1/2, retained messages, Last Will, persistent sessions, MQTT 5 features, Mosquitto vs EMQX, MQTT over WebSockets, and how CoAP differs."
parent: null
order: 40
level: intermediate
tags: [realtime, mqtt, iot, pubsub]
updated: 2026-12-09
sources:
  - https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html
  - https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/mqtt-v3.1.1.html
  - https://mosquitto.org/documentation/
  - https://docs.emqx.com/en/emqx/latest/
  - https://www.rfc-editor.org/rfc/rfc7252
---

## TL;DR

**MQTT** (originally "MQ Telemetry Transport") is a tiny publish/subscribe protocol that runs over TCP and is built for unreliable networks and constrained devices such as sensors, meters and vehicles. Clients never talk to each other directly. They publish to named **topics** on a central **broker**, which routes each message to every client subscribed to a matching topic filter. Three delivery levels (QoS 0, 1, 2), retained messages, a Last Will message and persistent sessions cover most IoT needs; MQTT 5 added reason codes, shared subscriptions, message expiry and more.

## Explained simply

### The problem, before any jargon

Picture 10,000 small sensors on batteries: thermometers, electricity meters, trackers on trucks. Each sends a few bytes every few seconds, often over a weak mobile or Wi-Fi connection that drops out now and then. You also want to send commands back, such as "turn the heater on".

Plain HTTP is a poor fit. Every report would pay for opening a connection, a security handshake and hundreds of bytes of headers, and HTTP clients call servers, not the other way round, so you cannot push a command down to a sensor. (Workarounds exist, see [[polling-long-polling]], but they cost battery and bandwidth.)

**MQTT** was designed for this. Each device keeps one long-lived connection open, the smallest packet is only 2 bytes of overhead, and a central server pushes messages down that same connection whenever something is published.

### The picture to keep in your head

Think of a building's notice board with labelled sections.

- The board is the **broker**, the central server. Devices (**clients**) connect to it; they never talk to each other directly.
- A section heading is a **topic**, such as `home/kitchen/temp`. Levels are separated by `/`. A topic exists the moment someone publishes to it.
- Pinning a note under a heading is **publishing**.
- Asking the board "tell me about anything under this heading" is **subscribing**. The heading you subscribe with is called a **topic filter**, and it can use wildcards.
- The sensor and the dashboard never know about each other. They only know the board. That is why you can add a new dashboard without touching any sensor.

Where it bends: unlike a real board, the broker normally forgets a note once it has delivered it, unless you ask it to keep the latest one (the retained message, below).

### Step by step: a small smart home

Three clients connect to a broker: a kitchen sensor, a living-room sensor and a dashboard.

1. The dashboard subscribes to the filter `home/+/temp`. The `+` matches exactly one level, so this covers `home/kitchen/temp` and `home/livingroom/temp`, but not `home/a/b/temp`. (The other wildcard, `#`, matches any number of remaining levels and must be last: `home/kitchen/#`.)
2. The kitchen sensor publishes `21.5` to `home/kitchen/temp`.
3. The broker checks its list of subscriptions, finds that the dashboard's filter matches, and forwards the message.
4. The dashboard receives topic `home/kitchen/temp`, payload `21.5`.
5. The living-room sensor publishes `19.0`. The dashboard receives that too. The sensors never learned that a dashboard exists.

Wildcards are only allowed in subscriptions. You always publish to one exact topic.

### Delivery promises: QoS 0, 1 and 2

**QoS** (quality of service) is how hard the protocol tries to deliver, chosen per message and per hop (device to broker, then broker to subscriber; the lower of the two levels applies on the second hop).

| QoS | Meaning | How | Use for |
| --- | --- | --- | --- |
| 0 | At most once | Send and forget. Lost if the link drops | Frequent telemetry where one lost reading is fine |
| 1 | At least once | Sender repeats until the receiver acknowledges, so duplicates are possible | Most commands and events (make handlers safe to repeat) |
| 2 | Exactly once | A four-packet handshake (PUBLISH, PUBREC, PUBREL, PUBCOMP) | Cases where a duplicate is harmful |

"Exactly once" covers the protocol hop only. Your own code can still process a message twice after a crash, so many systems use QoS 1 plus handlers that tolerate repeats.

### Three features that handle flaky devices

- **Retained message**: if you publish with the retain flag, the broker keeps the latest message on that topic and hands it to anyone who subscribes later. A thermostat that publishes `ON` once will still show `ON` on a dashboard that starts an hour later.
- **Last Will**: when connecting, a client can leave a note for the broker: "if I vanish without a clean goodbye, publish `offline` on `devices/d42/status`". The broker also notices vanishing through the **keep-alive**: the client promises to send something within N seconds, and after about 1.5 times N of silence the broker declares it dead.
- **Persistent session**: the broker can remember a client's subscriptions and queued QoS 1 and 2 messages while it is offline. In MQTT 5 you set how long to keep them (the session expiry interval), so abandoned sessions do not fill memory forever.

Combine retain and Last Will for online status: on connect, publish retained `online` to `devices/d42/status` and register a retained `offline` will on the same topic. Anyone who subscribes to `devices/+/status` immediately sees the true state of every device.

### What MQTT 5 added and where it runs

MQTT 5 (2019) adds reason codes (the broker says why it refused something), message expiry, shared subscriptions (`$share/workers/topic` spreads messages across a group of workers, so backend consumers scale out), and request/response properties.

Brokers include Mosquitto (small, single node, good for the edge and development) and EMQX (clustered, for very large fleets), plus cloud services such as AWS IoT Core. Browsers cannot open raw TCP sockets, so brokers also accept MQTT inside a WebSocket (`wss://`), which lets a web dashboard see the same topics as the devices. Use short-lived tokens for those logins, never a shared password in the page's code.

### How to spot it

- You meet MQTT when many small or unreliable devices report data, or when you need to send commands to devices that sit behind home or mobile networks.
- If a design says "devices poll an HTTP endpoint every few seconds", ask whether MQTT with a retained state topic would be cheaper.
- Pick QoS by the cost of loss versus duplicates: telemetry QoS 0, commands QoS 1, rare billing-like events QoS 2.
- Design topics from general to specific, include a stable device ID, and keep them short, because the topic string travels with every publish.
- CoAP is the other well-known IoT protocol. It looks like compact HTTP over UDP and suits direct device requests; MQTT suits broker-based fan-out.

## Core idea

### Why not just HTTP?

A battery-powered sensor reporting every few seconds over HTTP pays for a TCP and TLS handshake, headers of hundreds of bytes and a request/response round trip each time. And if you want to send a command back to the device, you cannot: HTTP clients call servers, not the other way round (see [[polling-long-polling]] for the workarounds). MQTT keeps **one long-lived TCP connection** per device, has a minimum packet overhead of 2 bytes, and lets the broker push messages down the same connection whenever something is published.

### The pieces

- **Client**: anything that connects to a broker: a sensor, a phone app, a backend service. A client can publish, subscribe, or both.
- **Broker**: the server. It authenticates clients, keeps the subscription table, matches published messages to subscribers and delivers them. Publishers and subscribers never know about each other (decoupled in space, time, and, with persistent sessions, even availability).
- **Topic**: a UTF-8 string with levels separated by `/`, for example `factory1/line3/motor7/temperature`. Topics are not created in advance; publishing to one brings it into existence.
- **Topic filter**: what a subscriber supplies. It can contain wildcards.
- **Client ID**: a unique string identifying the client to the broker. Two clients connecting with the same ID cause the broker to disconnect the older one.
- **Keep-alive**: the client promises to send some packet (a `PINGREQ` if it has nothing else) within N seconds. If the broker hears nothing for roughly 1.5 times that interval, it considers the client dead and fires its Last Will.

```mermaid
flowchart LR
  S1["Sensor A<br/>publishes"] -->|"home/livingroom/temp"| B(("Broker"))
  S2["Sensor B<br/>publishes"] -->|"home/kitchen/temp"| B
  B -->|"filter: home/+/temp"| D["Dashboard"]
  B -->|"filter: home/kitchen/#"| A["Alerting service"]
  C["Phone app"] -->|"home/livingroom/heater/set"| B
  B -->|"home/livingroom/heater/set"| H["Heater controller"]
```

### Topics and wildcards

| Wildcard | Matches | Example filter | Matches topics |
| --- | --- | --- | --- |
| `+` | exactly one level | `home/+/temp` | `home/kitchen/temp`, `home/hall/temp`; not `home/a/b/temp` |
| `#` | zero or more remaining levels; must be last | `home/kitchen/#` | `home/kitchen`, `home/kitchen/temp`, `home/kitchen/oven/state` |

Rules worth knowing:

- Wildcards are only allowed in **subscriptions**, never in the topic you publish to.
- Topics starting with `$` (such as `$SYS/#`) are reserved for broker statistics. A filter of `#` does not match them.
- Topics are case sensitive. A leading `/` creates an empty first level, which is legal but usually a mistake.
- Design topics from general to specific, include a stable device identifier, avoid putting data that changes (like a value) in the topic, and keep them short because the string is sent with every publish.

### Quality of Service (QoS)

QoS is negotiated **per hop**: publisher to broker uses the QoS in the PUBLISH, and broker to subscriber uses the **minimum** of the published QoS and the QoS the subscriber requested.

| QoS | Name | Packets | Guarantee | Cost | Use for |
| --- | --- | --- | --- | --- | --- |
| 0 | At most once | PUBLISH | Fire and forget; lost if the connection drops | Cheapest | Frequent telemetry where a lost sample is fine |
| 1 | At least once | PUBLISH, PUBACK | Delivered, but may be **duplicated** if the ack is lost and the sender retries | Moderate | Most commands and events (make handlers idempotent) |
| 2 | Exactly once | PUBLISH, PUBREC, PUBREL, PUBCOMP | No loss, no duplicates (for that hop) | Four-packet handshake | Billing, one-shot actuations where duplicates are harmful |

```mermaid
sequenceDiagram
  participant P as Publisher
  participant B as Broker
  P->>B: PUBLISH QoS 2, packet id 7
  B->>P: PUBREC id 7
  P->>B: PUBREL id 7
  B->>P: PUBCOMP id 7
  Note over B: delivers to subscribers once, on PUBLISH or after PUBREL
```

"Exactly once" in MQTT only covers the protocol hop. Your application can still process a message twice (for example after a crash between receiving and saving), so the end-to-end problem is the same one covered in [[system-design/idempotency-exactly-once]]. Many production systems use QoS 1 plus idempotent consumers.

### Retained messages

If a message is published with the **retain** flag, the broker stores the latest one for that topic. Any client that subscribes later (to a matching filter) immediately receives it. This solves "what is the current state?" for devices that publish rarely: a thermostat's `home/hall/heater/state` is `ON` until it changes, and a dashboard that starts up an hour later still sees it. To delete a retained message, publish an empty payload with retain set. Only one retained message exists per topic.

### Last Will and Testament (LWT)

When a client connects it can register a **will**: a topic, payload, QoS and retain flag. If the client disappears without a clean `DISCONNECT` (power loss, network drop, keep-alive timeout), the broker publishes the will on its behalf. The standard pattern combines it with retain:

1. On connect, publish retained `devices/d42/status = online`.
2. Register a will: topic `devices/d42/status`, payload `offline`, retained.
3. On clean shutdown, publish `offline` yourself.

Anyone subscribing to `devices/+/status` gets accurate presence for every device. Compare with the application-level approach in [[presence-and-fanout]].

### Sessions: clean vs persistent

The broker can keep state for a client ID between connections: its subscriptions, and QoS 1 and 2 messages that were queued while it was offline plus in-flight messages.

- **MQTT 3.1.1**: the `cleanSession` flag. `true` means start fresh and discard everything on disconnect. `false` means a **persistent session**.
- **MQTT 5**: replaced by `cleanStart` (discard any existing session at connect) plus **Session Expiry Interval** (how many seconds the broker keeps the session after disconnect; 0 means delete at disconnect). This fixes the 3.1.1 problem that a persistent session lived forever and quietly filled broker memory.

Queued messages are only kept for subscriptions made at QoS 1 or 2. A QoS 0 subscription gets nothing while offline.

### MQTT 5 highlights (OASIS standard, March 2019)

| Feature | What it gives you |
| --- | --- |
| Reason codes and reason strings | Acks and disconnects say why (not authorized, quota exceeded, packet too large) instead of silently closing |
| User properties | Key-value metadata on any packet (like HTTP headers) |
| Message expiry interval | Broker drops queued messages that are too old |
| Shared subscriptions | `$share/group/topic` load-balances messages across a group of subscribers, so backend workers scale horizontally |
| Request/response | `Response Topic` and `Correlation Data` properties standardise RPC-style flows |
| Topic aliases | Replace a long topic string with a 2-byte integer after the first publish |
| Payload format and content type | Declare UTF-8 text vs binary and a MIME type |
| Flow control (`Receive Maximum`) | Limits unacknowledged in-flight QoS 1/2 messages so a slow client is not flooded |
| Enhanced auth | Challenge/response methods such as SCRAM |
| Will delay interval | Wait a while before sending the will, so brief reconnects do not look like outages |
| No-local, retain handling | Do not echo my own publishes back; control when retained messages are sent on subscribe |

### Brokers

| Broker | Nature | Notes (as of December 2026, check current docs) |
| --- | --- | --- |
| **Eclipse Mosquitto** | Lightweight C broker, single node | Tiny footprint, great for edge devices, development and small deployments; supports MQTT 5; clustering is not built in |
| **EMQX** | Distributed broker in Erlang/OTP | Clusters to millions of connections, rule engine, data bridges to Kafka and databases, built-in auth backends |
| **HiveMQ** | Java, commercial with a community edition | Enterprise features, Kubernetes operator |
| **VerneMQ** | Erlang, clustered | Open source, distributed |
| **NanoMQ** | C, very light | Edge gateways |
| Cloud services | AWS IoT Core, Azure Event Grid MQTT broker, Google (IoT Core was retired in 2023) | Managed, device identity and rules integration; see [[realtime-managed-services]] |

### MQTT over WebSockets

Browsers cannot open raw TCP sockets, so brokers expose a **WebSocket listener** (commonly a dedicated port or path) and the client sends MQTT packets inside WebSocket binary frames, using the `mqtt` subprotocol. Libraries such as MQTT.js work the same in Node and browsers. This gives web dashboards live access to the same topics devices use. Details of the transport are in [[websockets-protocol]]. Always use `wss://` and authenticate with short-lived tokens, never a shared password baked into JS.

### CoAP, briefly

**CoAP** (Constrained Application Protocol, RFC 7252) is the other well-known IoT protocol. It looks like a compact HTTP: request/response with GET/POST/PUT/DELETE over **UDP**, with optional confirmable messages, plus an **Observe** extension for subscriptions. It suits very constrained devices and local networks and maps cleanly to REST. MQTT wins when you need many-to-many fan-out through a broker over TCP; CoAP wins for direct device-to-device requests and when UDP is preferred. Related: **MQTT-SN** adapts MQTT for non-TCP networks like Zigbee and UDP.

## Example

### Publish and subscribe with Mosquitto clients

```bash
# Terminal 1: subscribe with a single-level wildcard, QoS 1, verbose to show topics
mosquitto_sub -h localhost -t 'home/+/temp' -q 1 -v

# Terminal 2: publish, retained, at QoS 1
mosquitto_pub -h localhost -t 'home/kitchen/temp' -m '21.5' -q 1 -r
# Terminal 1 prints:
# home/kitchen/temp 21.5
```

### A device with a Last Will (Python, paho-mqtt 2.x)

```python
import os, time
import paho.mqtt.client as mqtt

c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="d42", protocol=mqtt.MQTTv5)
c.username_pw_set("d42", os.environ["MQTT_TOKEN"])  # token from env, never hard-coded
c.tls_set()                                           # TLS with system CAs

# If we vanish uncleanly, the broker publishes "offline" (retained)
c.will_set("devices/d42/status", payload="offline", qos=1, retain=True)

c.connect(os.environ["MQTT_HOST"], 8883, keepalive=30)
c.loop_start()
c.publish("devices/d42/status", "online", qos=1, retain=True)

while True:
    c.publish("devices/d42/telemetry", '{"t":21.5}', qos=0)  # telemetry: loss is OK
    time.sleep(10)
```

### Browser over WebSockets (TypeScript, MQTT.js)

```ts
import mqtt from "mqtt";

const client = mqtt.connect("wss://broker.example.com/mqtt", {
  username: "dash",
  password: tokenFromLogin, // short-lived token issued by your backend
  protocolVersion: 5,
});

client.on("connect", () => client.subscribe("devices/+/status", { qos: 1 }));
client.on("message", (topic, payload) => {
  console.log(topic, payload.toString()); // e.g. devices/d42/status offline
});
```

### Shared subscription for scaling consumers (MQTT 5)

```bash
# Run this in 3 terminals; each message goes to only ONE of them
mosquitto_sub -h localhost -V mqttv5 -t '$share/workers/factory/+/events' -q 1
```

## Pitfalls

- Using QoS 2 everywhere. It costs four packets and more broker state; most telemetry is fine at QoS 0 and most events at QoS 1 with idempotent handling.
- Forgetting that subscriber QoS is downgraded to the lower of the two levels, so a QoS 0 subscription turns a QoS 1 publish into at-most-once.
- Reusing a client ID across devices: each connect kicks the previous holder off, producing a reconnect storm.
- Persistent sessions with no expiry (3.1.1) or very long expiry (MQTT 5) pile up queued messages for devices that never return, exhausting broker memory.
- Subscribing to `#` in production. The broker pushes the entire message firehose to that client.
- Stuffing variable data into topic names (a topic per message ID), which explodes the topic tree and subscription matching.
- Shared passwords and no TLS. Use per-device credentials or client certificates, ACLs that restrict each device to its own topic subtree, and `mqtts` (port 8883) or `wss`.
- Treating the LWT as instantaneous. It fires only after the keep-alive timeout (around 1.5 times the interval) unless the TCP connection is visibly reset.

> **Note:** Retained messages are not a database. Each topic keeps only the last one, and it survives only as long as the broker persists it. Use retain for "current state" and a real store (see [[databases/time-series-databases]]) for history.

## Revision questions

<details>
<summary>What is the difference between `+` and `#` in MQTT topic filters, and where can they be used?</summary>

`+` matches exactly one topic level and can appear at any level; `#` matches any number of remaining levels (including zero) and must be the last character. Both are valid only in subscription filters, never in the topic of a PUBLISH. Topics starting with `$` are not matched by a leading wildcard.

</details>

<details>
<summary>Explain MQTT QoS 0, 1 and 2 and when you would pick each.</summary>

QoS 0 is at most once with no ack, good for high-rate telemetry. QoS 1 is at least once (PUBLISH then PUBACK) so duplicates are possible, the usual default for events and commands with idempotent handlers. QoS 2 uses a four-step handshake to achieve exactly-once on that hop, for cases where duplicates cause harm. QoS applies per hop, and the delivery QoS is the minimum of the publish QoS and the subscription QoS.

</details>

<details>
<summary>How do Last Will and retained messages combine to give device presence?</summary>

On connect the device publishes a retained `online` to a status topic and registers a will of `offline` (retained) on the same topic. If the connection dies uncleanly the broker publishes the will, so the retained value flips to offline. Any new subscriber instantly receives the current status. A clean shutdown publishes `offline` explicitly because the will is not sent on a normal DISCONNECT.

</details>

<details>
<summary>What problem do persistent sessions solve, and what changed in MQTT 5?</summary>

They let a client that disconnects (for example a device on a flaky cellular link) resume with its subscriptions intact and receive QoS 1 and 2 messages queued in the meantime. In 3.1.1 the cleanSession flag made sessions effectively unbounded. MQTT 5 splits it into cleanStart and a Session Expiry Interval so the broker discards abandoned sessions after a set time.

</details>

<details>
<summary>How would you scale a fleet of backend consumers reading from MQTT without each processing every message?</summary>

Use MQTT 5 shared subscriptions (`$share/<group>/<filter>`): the broker distributes messages across the group members. On a broker without it (or with MQTT 3.1.1) bridge the broker into Kafka or a queue and scale consumers there; see [[messaging/kafka-ecosystem]] and [[backend/message-queues]].

</details>

<details>
<summary>How is MQTT different from CoAP and from plain WebSockets?</summary>

MQTT is broker-based publish/subscribe over TCP with QoS, retain, will and sessions built in. CoAP is a REST-like request/response protocol over UDP with an observe option and no broker. WebSockets are just a bidirectional transport with no routing, delivery guarantees or topic model, so you build those yourself; MQTT can ride on top of them for browsers.

</details>

## Related

- [[realtime-overview]] for where MQTT sits among real-time options
- [[websockets-protocol]] for the transport used by MQTT over WebSockets
- [[backend/message-queues]] for the broker concepts that MQTT shares and differs on
- [[messaging/messaging-fundamentals]] for pub/sub vs queues
- [[messaging/delivery-guarantees]] for at-most-once, at-least-once and exactly-once
- [[presence-and-fanout]] for application-level presence
- [[realtime-managed-services]] for AWS IoT Core and other managed brokers
- [[networking/udp]] for the transport CoAP uses
