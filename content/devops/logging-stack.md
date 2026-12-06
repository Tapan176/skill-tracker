---
title: "Centralised logging"
summary: "Get logs off individual servers and containers into one searchable place: structured logs, shipping agents (Alloy, Fluent Bit, OTel Collector), storage in Loki or Elasticsearch, LogQL queries, retention and cost."
parent: monitoring-alerting
order: 10
level: intermediate
tags: [devops]
updated: 2026-12-06
sources:
  - https://grafana.com/docs/loki/latest/
  - https://grafana.com/docs/loki/latest/query/
  - https://grafana.com/docs/loki/latest/reference/loki-http-api/
  - https://grafana.com/docs/loki/latest/operations/storage/retention/
  - https://grafana.com/docs/alloy/latest/
  - https://www.elastic.co/docs/get-started
  - https://docs.fluentbit.io/manual
  - https://opentelemetry.io/docs/concepts/signals/logs/
  - https://12factor.net/logs
  - https://kubernetes.io/docs/concepts/cluster-administration/logging/
---

## TL;DR

A **log** is a timestamped record of something that happened. On one server you can `tail` a file, but with dozens of containers that come and go, logs must be **shipped** by an **agent** to a central store where you can search across everything. The common stacks are **Grafana Loki** (cheap: indexes only a few labels, then scans text) and **Elasticsearch/OpenSearch** (the "ELK" stack: indexes every word, faster search, more expensive). Write logs as **structured JSON** to stdout, keep labels low-cardinality, and set a **retention** period so storage costs stay under control.

## Core idea

### What logs are for

Metrics tell you *that* something is wrong ("5% errors on checkout", see [[monitoring-alerting]]). Logs tell you *what* happened in a specific case ("order 812 failed: card declined by issuer"). Logs are also used for auditing (who did what), security investigations, and debugging.

### Structured vs unstructured logs

An **unstructured** log line is free text:

```text
2026-12-06 10:15:02 ERROR Payment failed for order 812 after 3 retries
```

A **structured** log line is machine-readable, usually JSON with consistent field names:

```json
{"ts":"2026-12-06T10:15:02Z","level":"error","msg":"payment failed","order_id":812,"retries":3,"trace_id":"4bf92f3577b34da6"}
```

Structured logs can be filtered by field (`level = error and retries > 2`) without fragile regular expressions. Include a **log level** (`debug`, `info`, `warn`, `error`), a timestamp in UTC (ISO 8601), the service name, and a **correlation ID** or **trace ID** so you can follow one request through several services and jump between logs and traces.

### Where logs come from in modern systems

The **Twelve-Factor App** rule: an application should not manage log files; it writes its event stream to **stdout/stderr**, and the environment captures it.

- **Docker** stores container stdout in a log driver (by default JSON files under `/var/lib/docker/containers/`).
- **Kubernetes**: the container runtime writes each container's stdout to files under `/var/log/pods/` and `/var/log/containers/` on the node; `kubectl logs` reads them. These files are rotated and deleted with the Pod, so without shipping they are lost.
- **systemd** services log to the **journal** (`journalctl`).
- Cloud services log to their own systems (CloudWatch Logs on AWS).

### The pipeline: collect, process, ship, store, query

```mermaid
flowchart LR
  subgraph NODE["Each node"]
    C1["Containers write stdout"] --> F["Log files on the node"]
    F --> AG["Agent: Alloy, Fluent Bit or OTel Collector"]
  end
  AG -->|"parse, add labels, drop noise"| AG
  AG -->|push| ST[("Store: Loki or Elasticsearch")]
  ST --> OBJ[("Object storage S3")]
  UI["Grafana or Kibana"] -->|"LogQL or KQL"| ST
  ST -->|"log-based alerts"| AL["Alertmanager"]
```

- **Agent / shipper**: a small program on every node (a Kubernetes **DaemonSet**) that tails log files, parses them, adds metadata (namespace, Pod, app) and sends them on. Common choices:
  - **Grafana Alloy**: Grafana's OpenTelemetry-compatible collector; it replaced **Promtail**, which was deprecated in Loki 3.4 and reached end of life in early 2026.
  - **Fluent Bit**: very lightweight C agent (CNCF), can send to almost any backend.
  - **OpenTelemetry Collector**: vendor-neutral agent for logs, metrics and traces.
  - **Vector**, **Logstash** (heavier, the "L" in ELK), **Filebeat** / **Elastic Agent**.
- **Processing**: parsing (JSON, regex), adding or removing fields, masking secrets and personal data, dropping noisy debug lines, sampling.
- **Store**: indexes and keeps logs.
- **Query UI**: Grafana for Loki, Kibana for Elasticsearch, OpenSearch Dashboards for OpenSearch.

Pipelines often add a **buffer** (disk buffer in the agent, or Kafka in front of the store) so a backend outage does not lose logs.

### Loki vs Elasticsearch

| | **Grafana Loki** | **Elasticsearch / OpenSearch (ELK)** |
| --- | --- | --- |
| Indexing | Only a small set of **labels** (app, namespace, level). Log text is compressed into **chunks** and scanned at query time | Full-text **inverted index** of every field and word |
| Storage | Cheap object storage (S3, GCS) | Index on fast disks, tiered storage options |
| Cost | Low ingest and storage cost | Higher CPU, memory and disk |
| Query speed | Fast when labels narrow it down, slower for "search everything for X" | Fast arbitrary search and aggregations |
| Query language | **LogQL** (looks like PromQL) | KQL, Lucene, ES\|QL, Query DSL |
| Fits | Kubernetes, teams already on Prometheus and Grafana | Security analytics, complex search, large mixed data |

Elasticsearch is developed by Elastic (version 9.x is current); **OpenSearch** is the Apache-2.0 fork led by the OpenSearch Software Foundation, used by Amazon OpenSearch Service. Managed alternatives include CloudWatch Logs, Google Cloud Logging, Datadog and Grafana Cloud.

### Loki's data model: streams and labels

In Loki a **stream** is the set of log lines sharing exactly the same label set, e.g. `{app="checkout", namespace="prod", level="error"}`. Each distinct label combination is a separate stream with its own chunks. That makes **cardinality** (number of distinct label values) the key design concern: labels such as `app`, `namespace`, `cluster`, `level` are fine; `user_id`, `order_id` or `trace_id` as labels would create millions of tiny streams and cripple Loki. High-cardinality values stay in the log line (or in Loki's **structured metadata**) and are filtered at query time.

### LogQL basics

```text
{app="checkout"}                                   # stream selector (required)
{app="checkout"} |= "timeout"                      # line contains
{app="checkout"} != "healthz"                      # line does not contain
{app="checkout"} |~ "status=5\\d\\d"               # regex match
{app="checkout"} | json | level="error"            # parse JSON, filter on a field
{app="checkout"} | json | duration_ms > 500        # numeric comparison
sum by (level) (count_over_time({app="checkout"} | json [5m]))   # metric from logs
```

The last form turns logs into time series, so you can graph them or alert on them (Loki's **ruler** evaluates such rules and sends alerts to Alertmanager).

### Retention and cost

Logs grow fast: a busy service can emit gigabytes per day. Control cost by:

- Setting a **retention period** per tenant or stream (e.g. 7 days for debug, 30 days for app logs, 1 year or more for audit logs, depending on legal requirements).
- Dropping or sampling noisy lines (health checks, debug) in the agent.
- Archiving to cheap object storage tiers.
- Not logging huge payloads.

Logs often contain **personal data** (emails, IPs) and sometimes leaked secrets, so treat them as sensitive: mask at the source, restrict access, and respect data-protection rules such as GDPR.

## Explained simply

Imagine a chain of 50 shops, each with a paper notebook where staff write down everything unusual. When a customer complains "my refund never arrived", you would have to drive to every shop and read every notebook. And when a shop closes (a container is deleted), its notebook goes in the bin.

Centralised logging puts a courier (the **agent**) in every shop who photocopies each new page and sends it to head office every few seconds. At head office:

- **Loki** files the pages in folders labelled only by shop and department. To find "refund 812" you open the right folders and skim quickly. Cheap to run, a bit slower for wild searches.
- **Elasticsearch** builds a full index at the back of a book, listing every word and every page it appears on. Instant lookups of anything, but making and storing that index takes a lot of staff and shelf space.

**Retention** is the rule that head office shreds pages after 30 days, so the archive room does not overflow.

## Example

Requirements: Docker, `curl`, Python 3.10+, Linux or WSL (the `date +%s%N` nanosecond timestamp is GNU `date`). Loki 3.x.

### 1. Emit structured JSON logs from Python

```python
# log_demo.py
import json, logging, sys, time, uuid

class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(record.created)),
            "level": record.levelname.lower(),
            "service": "checkout",
            "msg": record.getMessage(),
        }
        entry.update(getattr(record, "fields", {}))   # extra structured fields
        return json.dumps(entry)

handler = logging.StreamHandler(sys.stdout)          # stdout, not a file
handler.setFormatter(JsonFormatter())
log = logging.getLogger("checkout")
log.addHandler(handler)
log.setLevel(logging.INFO)

trace_id = uuid.uuid4().hex[:16]
log.info("order received", extra={"fields": {"order_id": 812, "trace_id": trace_id}})
log.error("payment failed", extra={"fields": {"order_id": 812, "retries": 3, "trace_id": trace_id}})
log.debug("this is dropped because level is INFO")
```

```bash
python log_demo.py
```

Expected output (trace ID and time vary):

```text
{"ts": "2026-12-06T10:15:02Z", "level": "info", "service": "checkout", "msg": "order received", "order_id": 812, "trace_id": "9f2c4e1a7b3d5e60"}
{"ts": "2026-12-06T10:15:02Z", "level": "error", "service": "checkout", "msg": "payment failed", "order_id": 812, "retries": 3, "trace_id": "9f2c4e1a7b3d5e60"}
```

Both lines share a trace ID, so you can later pull every line for this one request. In production you might use a library such as `structlog` or `python-json-logger`, but the idea is the same.

### 2. Push logs to Loki and query them with LogQL

Start a single-binary Loki with its bundled local configuration:

```bash
docker run -d --name loki -p 3100:3100 grafana/loki:3.5.0 \
  -config.file=/etc/loki/local-config.yaml
sleep 15 && curl -s localhost:3100/ready
```

Push two lines into one stream using the HTTP push API (timestamps are nanoseconds since the epoch, as strings):

```bash
NOW=$(date +%s%N)
curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" \
  -X POST localhost:3100/loki/api/v1/push --data-raw '{
  "streams": [{
    "stream": { "app": "checkout", "env": "dev" },
    "values": [
      ["'"$NOW"'", "{\"level\":\"info\",\"msg\":\"order received\",\"order_id\":812}"],
      ["'"$((NOW+1000))"'", "{\"level\":\"error\",\"msg\":\"payment failed\",\"order_id\":812}"]
    ]
  }]
}'

# Query: errors in the checkout stream in the last 5 minutes
curl -s -G localhost:3100/loki/api/v1/query_range \
  --data-urlencode 'query={app="checkout"} | json | level="error"' \
  --data-urlencode "start=$(( $(date +%s) - 300 ))" \
  | python -m json.tool | grep -E '"(level|order_id)"|payment'
```

Expected output:

```text
ready
204
                        "level": "error",
                        "order_id": "812",
                    "{\"level\":\"error\",\"msg\":\"payment failed\",\"order_id\":812}"
```

Loki accepted the push (HTTP 204), and the query returned only the error line. The `| json` stage extracted fields at query time; `app` and `env` are the only indexed labels.

### 3. Ship container logs with Grafana Alloy and add retention

In real setups you do not push by hand: an agent tails files. Here Alloy tails Docker container logs and sends them to Loki, and Grafana lets you explore them.

```yaml
# compose.yaml
services:
  loki:
    image: grafana/loki:3.5.0
    command: -config.file=/etc/loki/config.yaml
    volumes: ["./loki.yaml:/etc/loki/config.yaml"]
    ports: ["3100:3100"]
  alloy:
    image: grafana/alloy:latest          # pin a version in real use
    command: run /etc/alloy/config.alloy
    volumes:
      - ./config.alloy:/etc/alloy/config.alloy
      - /var/run/docker.sock:/var/run/docker.sock:ro   # to discover containers
  grafana:
    image: grafana/grafana:12.2.0
    environment: { GF_AUTH_ANONYMOUS_ENABLED: "true", GF_AUTH_ANONYMOUS_ORG_ROLE: Admin }
    ports: ["3000:3000"]
  noisy-app:                             # something to log
    image: busybox:1.37
    command:
      - sh
      - -c
      - |                                # $$ escapes $ from Compose interpolation
        i=0
        while true; do
          i=$$((i+1))
          if [ $$((i % 5)) -eq 0 ]; then
            echo "{\"level\":\"error\",\"msg\":\"timeout calling bank\",\"n\":$$i}"
          else
            echo "{\"level\":\"info\",\"msg\":\"ok\",\"n\":$$i}"
          fi
          sleep 1
        done
```

```hcl
// config.alloy
discovery.docker "local" {
  host = "unix:///var/run/docker.sock"
}

discovery.relabel "containers" {
  targets = discovery.docker.local.targets
  rule {                                   // container name becomes the "container" label
    source_labels = ["__meta_docker_container_name"]
    regex         = "/(.*)"
    target_label  = "container"
  }
}

loki.source.docker "containers" {
  host       = "unix:///var/run/docker.sock"
  targets    = discovery.relabel.containers.output
  forward_to = [loki.process.json.receiver]
}

loki.process "json" {
  stage.json {
    expressions = { level = "level" }      // pull "level" out of the JSON line
  }
  stage.labels {
    values = { level = "" }                // promote it to a label (few values: safe)
  }
  forward_to = [loki.write.local.receiver]
}

loki.write "local" {
  endpoint {
    url = "http://loki:3100/loki/api/v1/push"
  }
}
```

Loki configuration with a 7-day retention, enforced by the **compactor**:

```yaml
# loki.yaml (single binary, filesystem storage)
auth_enabled: false
server:
  http_listen_port: 3100
common:
  path_prefix: /loki
  instance_addr: 127.0.0.1
  replication_factor: 1
  ring: { kvstore: { store: inmemory } }
  storage:
    filesystem: { chunks_directory: /loki/chunks, rules_directory: /loki/rules }
schema_config:
  configs:
    - from: "2024-01-01"
      store: tsdb
      object_store: filesystem
      schema: v13
      index: { prefix: index_, period: 24h }
compactor:
  working_directory: /loki/compactor
  retention_enabled: true                 # without this nothing is ever deleted
  delete_request_store: filesystem
limits_config:
  retention_period: 168h                  # 7 days
```

```bash
docker compose up -d
sleep 30
curl -s -G localhost:3100/loki/api/v1/query \
  --data-urlencode 'query=sum by (level) (count_over_time({container=~".*noisy-app.*"}[1m]))' \
  | python -m json.tool | grep -A4 '"level"'
```

Expected output (roughly 48 info and 12 error lines per minute):

```text
                    "level": "error"
                },
                "value": [
                    1765016460,
                    "12"
--
                    "level": "info"
                },
                "value": [
                    1765016460,
                    "48"
```

Open Grafana at `http://localhost:3000`, add a Loki data source with URL `http://loki:3100`, and use **Explore** with `{container=~".*noisy-app.*", level="error"} | json | line_format "{{.msg}} #{{.n}}"`. In Kubernetes the same Alloy pipeline runs as a DaemonSet using `discovery.kubernetes` and the Grafana Loki Helm chart (see [[helm]]). Tear down with `docker compose down -v`.

## Pitfalls

- **Writing logs to files inside containers.** They disappear with the container and agents may not see them. Log to stdout/stderr and let the platform collect.
- **High-cardinality labels in Loki.** Labels such as `user_id`, `request_id` or `ip` explode the number of streams and slow everything down. Keep labels to a handful of bounded values; filter IDs with `|=` or `| json` at query time.
- **Unstructured, inconsistent messages.** Free text with varying formats makes queries brittle. Log JSON with consistent field names (`level`, `msg`, `trace_id`) across services.
- **Logging secrets and personal data.** Passwords, tokens, card numbers and emails end up in a system many people can read and that is kept for months. Never log credentials; mask sensitive fields in the app or the agent.
- **No retention policy.** Storage grows until the disk fills or the bill shocks someone. Set retention explicitly (in Loki, enable the compactor's retention) and tier or archive old logs.
- **Logging too much in hot paths.** Debug logs on every request in production cost CPU, network and storage, and can slow the app. Use levels, sample high-volume events, and use metrics for counting.
- **Using logs as your only alerting source.** Searching logs for "ERROR" is fragile and slow. Alert primarily on metrics and SLOs; use log-based alerts for specific events (e.g. "admin login from new country").

> **Note:** Logs are for detail, metrics are for detection. Emit structured JSON to stdout with a trace ID, keep indexed labels few and bounded, and always set a retention period.

## Revision questions

<details>
<summary>Why should containers log to stdout instead of to files?</summary>

The platform (Docker, Kubernetes) already captures stdout, rotates it and exposes it to `kubectl logs` and to node agents. Files inside the container vanish when it is replaced, need their own rotation, and are invisible to standard collectors.

</details>

<details>
<summary>What is the main architectural difference between Loki and Elasticsearch?</summary>

Loki indexes only a few labels per stream and stores compressed log text in object storage, scanning it at query time; this is cheap but slower for broad searches. Elasticsearch builds a full-text inverted index of every field, which makes arbitrary search fast but costs much more CPU, memory and disk.

</details>

<details>
<summary>What is a stream in Loki, and why does label cardinality matter?</summary>

A stream is all log lines with exactly the same set of label values. Each distinct label combination creates a new stream with its own index entries and chunks, so labels with many values (user IDs) create huge numbers of tiny streams, which slows ingestion and queries and can overload Loki.

</details>

<details>
<summary>What would happen if you deployed Loki with `retention_period` set but `retention_enabled: false` on the compactor?</summary>

Nothing would be deleted: logs would be kept forever and storage would grow without limit. Retention is only applied when the compactor has retention enabled.

</details>

<details>
<summary>Why include a trace ID in every log line?</summary>

It lets you gather all log lines for one request across many services with a single filter, and jump between logs and the distributed trace for that request in tools like Grafana.

</details>

<details>
<summary>Practical: write a LogQL query that counts error lines per app over 5-minute windows, for the `prod` namespace.</summary>

```text
sum by (app) (count_over_time({namespace="prod"} | json | level="error" [5m]))
```

</details>

## Related

- [[monitoring-alerting]]
- [[sre-incidents]]
- [[kubernetes-basics]]
- [[docker-compose]]
- [[backend/observability]]
- [[security-devsecops]]
