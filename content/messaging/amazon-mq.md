---
title: "Amazon MQ"
summary: "AWS's managed message broker service for Apache ActiveMQ and RabbitMQ: when to choose it over SQS and SNS, protocol compatibility and lift-and-shift migrations, broker types, high-availability deployments and operations."
parent: null
order: 40
level: intermediate
tags: [messaging, aws, amazon-mq, activemq, rabbitmq]
updated: 2026-12-09
sources:
  - https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/welcome.html
  - https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/amazon-mq-broker-architecture.html
  - https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/rabbitmq-broker-architecture.html
  - https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/amazon-mq-creating-configuring-network-of-brokers.html
  - https://activemq.apache.org/components/classic/documentation/features
  - https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/security.html
---

## TL;DR

**Amazon MQ** is a managed service that runs real **Apache ActiveMQ** or **RabbitMQ** brokers for you: AWS handles provisioning, patching, backups and failover, while your applications keep using the standard protocols and client libraries (JMS, AMQP, MQTT, STOMP, OpenWire). Choose it to **lift and shift** existing broker-based applications to AWS without rewriting them; choose **SQS/SNS** (or Kafka/MSK) for new cloud-native designs that do not need broker protocols.

## Explained simply

### The problem, before any jargon

A **message broker** is a server that sits between programs and passes messages from senders to receivers, holding them safely until the receiver is ready. Many companies already run applications built around a particular broker such as Apache ActiveMQ or RabbitMQ. Those applications speak the broker's standard "language" (a **protocol** such as JMS, AMQP, MQTT or STOMP) through ready-made client libraries.

Now the company wants to move to AWS. There are two awkward choices. Rewrite every application to use AWS's own queue service (SQS), which is expensive and risky. Or install the broker yourself on virtual machines, which means you must handle disk, patching, backups and what happens when a machine dies. **Amazon MQ** is the third option: AWS runs the real ActiveMQ or RabbitMQ for you. Your applications keep their libraries and their code, and only the address changes.

### The picture to keep in your head

Think of a company with its own internal mail system and staff who know exactly how to use it.

- Moving offices to a new city is easy if you rent **the same mail system**, installed and maintained by a facilities company. Staff change nothing except the address on the envelope. That is Amazon MQ.
- The **postal service of the new city** (SQS and SNS) is cheaper to run and can handle any volume, but everyone must learn new procedures, and some special services (detailed sorting rules, transactions) are not offered.
- The facilities company handles repairs, backups and replacing broken equipment (patching, failover). You cannot walk into the machine room (no shell access), and you can only install the add-ons they list.

Where the analogy breaks: a rented mail room has a fixed size. With Amazon MQ you choose a **broker instance size** and storage, and you scale it on purpose. SQS gives you no such sizing decisions.

### Step by step: moving an existing Java app

Scenario: an order system uses ActiveMQ on-premises. A Java app publishes to a queue named `ORDERS` with standard **JMS** (Java Message Service, Java's broker API).

1. **List what you use.** Which protocol (OpenWire over JMS), which engine version, which features (selectors, transactions, durable subscriptions), how many messages per second, and how large the backlog gets at peak.
2. **Create a matching broker.** Choose the ActiveMQ engine with the nearest supported version. For production, pick **active/standby**: two brokers in two availability zones (AZs, separate data centres in one region) sharing storage. Put it in your private network (VPC), not on the public internet.
3. **Change only the connection string.** The code stays standard JMS. The URL becomes a **failover URL** that lists both broker endpoints, so the client switches to the standby when the active broker fails: `failover:(ssl://<endpoint-1>:61617,ssl://<endpoint-2>:61617)`. The username and password come from environment variables or a secrets manager.
4. **Run old and new in parallel.** Connect the brokers with a bridge, or publish to both, while you check that the new one behaves correctly.
5. **Cut over.** Let the old broker drain its backlog, switch the consumers first, then the producers.
6. **Load-test** before relying on it: a managed broker has connection and throughput limits that depend on the instance size you chose.

### Keeping it available

- **Single-instance broker**: one broker in one AZ. Cheapest, for development and testing only. If the zone fails, the broker is down.
- **ActiveMQ active/standby**: only the active broker serves clients, and on failure the standby takes over, typically within minutes. Clients must use the failover URL and reconnect.
- **RabbitMQ cluster**: three nodes across three AZs behind one load-balanced endpoint, with **quorum queues** (queues replicated across nodes) so data survives a node failure.
- AWS patches brokers in a weekly maintenance window, and a patch or failover drops connections. Whatever the setup, clients must retry and reconnect.
- High availability is not a backup. A standby copies a deleted queue just as faithfully as it copies a healthy one.

### Security, in brief

Clients log in with broker-level usernames and passwords (ActiveMQ can also use LDAP), not with AWS IAM. IAM only controls who may create, reboot or change brokers through the AWS API. So keep passwords in a secrets manager and rotate them. Traffic is encrypted with TLS, data at rest with KMS keys, and brokers should be private, with security groups allowing only the ports and clients that need them.

### How to spot when to use it

- You already have JMS, AMQP, MQTT, STOMP or OpenWire clients and want minimal code change: Amazon MQ.
- You need broker-specific features such as selectors, JMS transactions, exchanges or virtual topics: Amazon MQ.
- You are building something new on AWS and only need a queue or simple fan-out: use SQS and SNS ([[amazon-sqs]], [[sns-eventbridge]]). They cost less to operate and scale without capacity planning.
- You need replay or high-throughput streaming: look at Kafka or MSK instead ([[choosing-a-broker]]).
- You need unsupported plugins or an unlisted version: run the broker yourself.
- Remember that pricing is hourly per broker plus storage (not per request as in SQS). Compare against the current AWS pricing page for your volume.

## Core idea

### The problem it solves

Many enterprises have applications built against a message broker's standard API: Java apps using **JMS** (Java Message Service) with ActiveMQ, or services using AMQP with RabbitMQ. Moving to AWS by rewriting them for the SQS API is expensive and risky. Running brokers yourself on EC2 means managing replication, disk, patching and failover. Amazon MQ sits between: the broker is the real open-source engine (so clients and wire protocols are unchanged), but it is operated by AWS.

You still get a **broker** with its features: queues and topics, selectors, routing, transactions, and its own admin UI. You do not get SQS's "infinite scale and no capacity thinking": a broker has a **size** (instance type and storage) that you choose and scale deliberately.

### Supported engines and protocols

| Engine | Protocols and APIs | Notes |
| --- | --- | --- |
| **Apache ActiveMQ (Classic)** | JMS API, OpenWire, AMQP 1.0, STOMP, MQTT, WebSocket | Versions on 5.x (for example 5.17 and 5.18 lines); AWS retires old versions, so track supported versions. Config via XML configuration managed through Amazon MQ |
| **RabbitMQ** | AMQP 0-9-1 (plus management API) | Versions 3.x and 4.x are offered; a limited set of plugins is supported. Details of the engine itself are in [[rabbitmq]] |

Check the developer guide for the current list of versions: AWS adds new ones and ends support for older ones on a schedule, and may force upgrades during maintenance windows.

### Deployment modes and high availability

```mermaid
flowchart TB
  subgraph ActiveStandby["ActiveMQ active/standby"]
    C1["Clients use failover URL"] --> A["Active broker, AZ 1"]
    C1 -.-> S["Standby broker, AZ 2"]
    A --- ST[("Shared durable storage, multi-AZ")]
    S --- ST
  end
  subgraph RabbitCluster["RabbitMQ cluster"]
    C2["Clients via NLB endpoint"] --> N1["Node, AZ 1"]
    C2 --> N2["Node, AZ 2"]
    C2 --> N3["Node, AZ 3"]
    N1 --- N2 --- N3
  end
```

**ActiveMQ**

- **Single-instance broker**: one broker in one availability zone (AZ), storage replicated within the zone. Cheapest, for dev and test. If the zone fails, the broker is unavailable.
- **Active/standby broker**: two brokers in two AZs sharing storage (Amazon EFS, spread across AZs). Only the active broker serves clients; on failure the standby takes over, typically within minutes. Clients must use the **failover transport** with both endpoint URLs, for example `failover:(ssl://b-1...:61617,ssl://b-2...:61617)`.
- **Network of brokers**: several brokers (single or HA pairs) connected so messages can be forwarded between them. Used to scale horizontally and to spread load, with the usual caveats of ordering and consumer locality.

**RabbitMQ**

- **Single-instance broker**: one node, for dev and test.
- **Cluster deployment**: three nodes across three AZs behind a Network Load Balancer endpoint. Uses **quorum queues** (recommended) so data is replicated across nodes ([[rabbitmq-reliability]]). Clients connect to one cluster endpoint and must reconnect on failover.

### Instances, storage and networking

- Brokers run on chosen **instance types** (smaller burstable `mq.t3.micro` for tests; `mq.m5`/`mq.m7g` and larger for production, availability differs per engine). Size by message rate, message size, connection count and retained backlog.
- ActiveMQ storage choices: **durability optimised** (EFS, multi-AZ replication) or **throughput optimised** (EBS, faster, but within a single AZ, so it is only offered for single-instance brokers). RabbitMQ uses EBS volumes per node.
- Brokers live in your **VPC**. **Public accessibility** can be enabled but private access (VPC only, security groups) is the secure default. Use security groups to limit which clients can reach the broker ports (for example 61617 for OpenWire over TLS, 5671 for AMQPS).
- **Encryption**: in transit with TLS, at rest with AWS-managed or customer KMS keys.
- **Authentication**: broker-level users and passwords (ActiveMQ also integrates with LDAP); management consoles are protected the same way. Amazon MQ does not use IAM for client message authentication, so store credentials in a secrets manager and rotate them. IAM governs the control plane (create, reboot, update broker).
- **Monitoring**: CloudWatch metrics (CPU, heap, storage, connection count, queue depth) and logs; for RabbitMQ also the management UI and Prometheus-style metrics. Set alarms on storage and memory since a full broker blocks producers.
- **Maintenance**: AWS applies patches in a weekly maintenance window. Design clients to reconnect, because a failover or restart drops connections.
- **Disaster recovery**: ActiveMQ supports **cross-Region data replication** with active/standby brokers (check availability for your version); otherwise use application-level replication or the RabbitMQ Shovel/Federation approach where supported.

### Amazon MQ vs SQS/SNS vs self-managed

| | Amazon MQ | SQS / SNS | Self-managed broker on EC2 |
| --- | --- | --- | --- |
| Operations | AWS patches, backs up, fails over | None (serverless) | You do everything |
| Protocols | JMS, AMQP, MQTT, STOMP, OpenWire (ActiveMQ); AMQP 0-9-1 (RabbitMQ) | AWS HTTPS API and SDKs only | Anything |
| Scaling | Choose instance size; vertical or add brokers | Practically unlimited, automatic | You design it |
| Cost model | Hourly per broker plus storage | Per request | EC2 plus ops effort |
| Features | Selectors, JMS transactions, virtual topics, exchanges, routing | Simple queue and pub/sub, filters | Full feature set and plugins |
| Best for | Migrating existing broker apps; protocol-specific needs | New cloud-native apps with simple queueing | Unsupported plugins or versions, special tuning |
| Ordering | Broker semantics (per queue, consumers matter) | FIFO option | Broker semantics |

### Decision flow

```mermaid
flowchart TD
  A["Existing app uses JMS, AMQP, MQTT or STOMP?"] -->|"yes, want minimal code change"| B["Amazon MQ"]
  A -->|"no, building new on AWS"| C["Need simple queue or fan-out?"]
  C -->|"yes"| D["SQS and SNS"]
  C -->|"need replay or streaming"| E["Kafka or MSK"]
  A -->|"yes, but need unsupported plugins"| F["Self-managed on EC2 or EKS"]
```

### Migration notes (lift and shift)

1. Inventory protocols, client libraries, JMS features used (selectors, transactions, durable subscriptions, virtual destinations), message volumes and peak backlog.
2. Pick the same engine and the closest version. For ActiveMQ the broker config (`activemq.xml`) is supported with restrictions; apply it through an Amazon MQ configuration, not by SSH (there is no OS access).
3. Create the broker in the right subnets and security groups, update client endpoint URLs and credentials, and use failover URIs.
4. Run old and new in parallel (bridge or dual-publish), drain the old broker, cut over consumers, then producers.
5. Load-test: managed brokers have connection and throughput limits that depend on instance size.

Once migrated, many teams gradually move edge flows to SQS/SNS or EventBridge and keep Amazon MQ only for the protocol-bound core ([[sns-eventbridge]]).

### ActiveMQ destination and broker kinds

Amazon MQ runs **ActiveMQ Classic** (not Artemis, the newer sibling engine, which is not offered). Inside it you choose among destination kinds, which map to the messaging models in [[messaging-fundamentals]]:

- **Queue**: point-to-point; each message goes to one of the competing consumers. Example: `queue://orders`.
- **Topic**: publish/subscribe; every active subscriber gets a copy. Non-durable subscribers miss messages sent while offline; **durable subscriptions** keep them.
- **Virtual topic**: publishers write to `VirtualTopic.Orders`, and each consuming application reads its own queue `Consumer.A.VirtualTopic.Orders`. Gives pub/sub fan-out with per-consumer load balancing and persistence; the usual choice for clustered consumers.
- **Composite destination**: one send delivered to several named destinations at once.

| Kind | Delivery | Consumers scale by | Use |
| --- | --- | --- | --- |
| Queue | One consumer per message | Adding consumers | Work distribution |
| Topic | All live subscribers | Not safely (duplicates) | Broadcast, ephemeral |
| Durable topic subscription | All, including offline ones | Single subscriber per name | Must not miss events |
| Virtual topic | One queue per application | Consumers per queue | Fan-out to multiple apps |

## Example

### Create a RabbitMQ cluster broker (AWS CLI)

```bash
$ aws mq create-broker \
    --broker-name orders-rmq \
    --engine-type RABBITMQ \
    --engine-version "$RABBITMQ_VERSION" \
    --deployment-mode CLUSTER_MULTI_AZ \
    --host-instance-type mq.m5.large \
    --no-publicly-accessible \
    --subnet-ids "$SUBNET_A" \
    --users "Username=app,Password=$BROKER_PASSWORD"
{ "BrokerId": "b-...", "BrokerArn": "arn:aws:mq:..." }

$ aws mq describe-broker --broker-id "$BROKER_ID" --query 'BrokerState'
"RUNNING"
```

The password comes from a secret store via `$BROKER_PASSWORD`. Instance types, versions, and subnet requirements differ per engine and mode (cluster mode ignores `--subnet-ids`; single-instance needs one subnet), so check the CLI reference for your case.

### Connecting an existing JMS app to ActiveMQ (Java)

```java
// OpenWire over TLS with failover between the active and standby endpoints
String url = "failover:(ssl://" + System.getenv("MQ_ENDPOINT_1") + ":61617,"
           + "ssl://" + System.getenv("MQ_ENDPOINT_2") + ":61617)";
ActiveMQConnectionFactory f = new ActiveMQConnectionFactory(url);
f.setUserName(System.getenv("MQ_USER"));
f.setPassword(System.getenv("MQ_PASSWORD"));

try (Connection c = f.createConnection()) {
    Session s = c.createSession(false, Session.CLIENT_ACKNOWLEDGE);
    MessageProducer p = s.createProducer(s.createQueue("ORDERS"));
    p.send(s.createTextMessage("{\"orderId\":\"o-1\"}"));
}
```

The code is ordinary JMS: only the URL and credentials point at Amazon MQ, which is the entire point of the service.

### Connecting to RabbitMQ on Amazon MQ (Python)

```python
import os, ssl, pika

ctx = ssl.create_default_context()
params = pika.URLParameters(os.environ["AMQPS_URL"])   # amqps://<broker endpoint>:5671 plus credentials
params.ssl_options = pika.SSLOptions(ctx)
params.heartbeat = 30
conn = pika.BlockingConnection(params)                 # same code as any RabbitMQ
```

## Pitfalls

- **Choosing Amazon MQ for greenfield work "because messaging".** SQS/SNS cost less to operate and scale without capacity planning. Use MQ when a protocol or feature requires it.
- **Single-instance brokers in production.** One AZ failure or maintenance restart means downtime; use active/standby or the three-node cluster.
- **Clients without failover or reconnect logic.** Failover and patching drop connections; the app must retry.
- **Under-sizing instance and storage.** A backlog filling the disk or memory blocks producers. Alarm on storage and heap, and size for the worst backlog.
- **Assuming full open-source parity.** Not every plugin, config option or version is available, and there is no shell access.
- **Public accessibility enabled casually.** Keep brokers private and allow only needed security groups.
- **Ignoring version support timelines.** AWS retires engine versions; unplanned upgrades during maintenance can break clients.
- **Mixing up HA and backup.** Standby protects against node or zone failure, not against someone deleting queues or poisoning data.

> **Note:** Amazon MQ pricing is hourly per broker instance plus storage and data transfer, unlike SQS's per-request model. At low or spiky volume SQS is almost always cheaper; at steady high volume with broker features required, MQ can be competitive. Compare using the current pricing page.

## Revision questions

<details>
<summary>When would you choose Amazon MQ over SQS and SNS?</summary>

When migrating existing applications that use JMS, AMQP, MQTT, STOMP or OpenWire (lift and shift) so code does not change, or when you need broker features such as selectors, JMS transactions, exchanges and complex routing. For new cloud-native services with simple queue or pub/sub needs, SQS and SNS are cheaper to run and scale automatically.

</details>

<details>
<summary>Describe the HA options for ActiveMQ and RabbitMQ on Amazon MQ.</summary>

ActiveMQ: single instance (no HA), active/standby across two AZs with shared storage and a failover URL, or a network of brokers for scale. RabbitMQ: a three-node cluster across three AZs behind a load balancer with quorum queues. Clients must reconnect on failover in both.

</details>

<details>
<summary>What do you give up compared with running your own broker on EC2?</summary>

OS and shell access, arbitrary plugins and versions, and some low-level tuning. In return AWS handles provisioning, patching, backups, storage and failover.

</details>

<details>
<summary>How do clients authenticate to Amazon MQ, and how does that affect secrets handling?</summary>

Clients use broker-level usernames and passwords (ActiveMQ can also use LDAP), not IAM. IAM only controls broker management through the API. So keep credentials in a secrets manager, inject them as environment variables, and rotate them.

</details>

<details>
<summary>Outline a low-risk migration of a JMS application from on-premises ActiveMQ to Amazon MQ.</summary>

Inventory features and volumes, create a matching-version broker with a copied configuration in the VPC, switch clients to a failover URL and new credentials, run both brokers in parallel (network bridge or dual publish), drain and cut over consumers then producers, load-test, and finally decommission the old broker.

</details>

## Related

- [[amazon-sqs]] for the serverless queue alternative
- [[sns-eventbridge]] for AWS-native fan-out and routing
- [[rabbitmq]] for the RabbitMQ engine that Amazon MQ can host
- [[rabbitmq-reliability]] for quorum queues, clustering and monitoring
- [[choosing-a-broker]] for comparing managed brokers with Kafka and NATS
- [[messaging-fundamentals]] for the core messaging models
- [[devops/aws-vpc-iam]] for VPC, security groups and IAM context
- [[devops/aws-core]] for AWS service basics
