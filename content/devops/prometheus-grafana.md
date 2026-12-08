---
title: "Prometheus and Grafana in practice"
summary: "The Prometheus data model, scraping and exporters, the PromQL you need daily (rate, sum by, histogram_quantile), recording and alert rules, Alertmanager routing, and building Grafana dashboards."
parent: monitoring-alerting
order: 20
level: intermediate
tags: [devops, monitoring, prometheus, grafana]
updated: 2026-12-08
sources:
  - https://prometheus.io/docs/concepts/data_model/
  - https://prometheus.io/docs/prometheus/latest/querying/basics/
  - https://prometheus.io/docs/prometheus/latest/querying/functions/
  - https://prometheus.io/docs/practices/rules/
  - https://prometheus.io/docs/alerting/latest/configuration/
  - https://grafana.com/docs/grafana/latest/dashboards/
---

## TL;DR

**Prometheus** stores every metric as a **time series**: a name plus **labels** (key-value pairs), sampled at each **scrape** from an HTTP `/metrics` endpoint. You ask questions in **PromQL**, mostly with `rate()` on counters, `sum by (label)` to aggregate and `histogram_quantile()` for latency percentiles. **Recording rules** precompute expensive queries, **alerting rules** fire alerts to **Alertmanager** (which groups and routes them), and **Grafana** turns the same queries into dashboards.

## Core idea

This page is the hands-on companion to [[monitoring-alerting]], which covers why to monitor, SLOs and burn-rate alerting. Here we focus on the tools themselves.

### The data model

A **time series** is a stream of (timestamp, value) pairs identified by a **metric name** and a set of **labels**:

```text
http_requests_total{service="api", method="GET", status="500"}  1027
```

- The metric name describes what is measured (`http_requests_total`).
- **Labels** add dimensions. Every distinct combination of label values is a separate series.
- Values are 64-bit floats; timestamps are millisecond precision.
- Prometheus adds labels itself when scraping: `job` (the scrape config name) and `instance` (host:port of the target). It also records `up` (1 if the scrape worked, 0 if not) for every target.

Four **metric types** are defined in client libraries:

| Type | Behaviour | Example | How to query |
| --- | --- | --- | --- |
| **Counter** | Only goes up (resets to 0 on restart) | `http_requests_total` | `rate()` or `increase()` |
| **Gauge** | Goes up and down | `memory_usage_bytes`, `queue_length` | Use directly, or `avg_over_time()` |
| **Histogram** | Counts observations in buckets | `http_request_duration_seconds_bucket` | `histogram_quantile()` |
| **Summary** | Pre-computed quantiles on the client | `rpc_duration_seconds{quantile="0.99"}` | Use directly (cannot aggregate across instances) |

**Cardinality** is the number of unique series. Putting an unbounded value in a label (user ID, full URL, request ID) creates millions of series and can crash the server. Labels should have a small, bounded set of values.

Since Prometheus 3.0 a **native histogram** type is available (stored as one efficient series rather than a series per bucket, enabled with a feature flag or scrape setting in 3.x). The classic bucket-based histogram in this page remains the most widely deployed form.

### Scraping, targets and exporters

Prometheus uses a **pull** model: it fetches `/metrics` from each **target** every `scrape_interval`. The response is plain text:

```text
# HELP http_requests_total Total HTTP requests.
# TYPE http_requests_total counter
http_requests_total{method="GET",status="200"} 18342
```

Where do the endpoints come from?

- **Instrumented applications** use a **client library** (Go, Java, Python, Node.js and others) to expose their own metrics.
- **Exporters** are adapters for software you cannot change: `node_exporter` (Linux host CPU, memory, disk), `blackbox_exporter` (probes URLs and ports), `postgres_exporter`, `kube-state-metrics` (Kubernetes object state), `cAdvisor` (container usage, built into the kubelet).
- **Service discovery** finds targets dynamically: `kubernetes_sd_configs`, `ec2_sd_configs`, `consul_sd_configs`, or a static list. **Relabeling** rewrites or drops labels and targets before scraping.
- **Pushgateway** exists for short-lived batch jobs that finish before a scrape; it is not a general push path.
- **Remote write** sends data to long-term stores (Grafana Mimir, Thanos, VictoriaMetrics, Cortex) since a single Prometheus keeps data on local disk (15 days by default).

On Kubernetes most people install **kube-prometheus-stack** (a Helm chart, see [[helm]]) that bundles Prometheus Operator, Prometheus, Alertmanager, Grafana, node_exporter, kube-state-metrics and ready-made dashboards. The **Prometheus Operator** adds CRDs such as `ServiceMonitor`, `PodMonitor` and `PrometheusRule` so you declare scraping and rules as Kubernetes objects.

```mermaid
flowchart LR
  A["App with client library"] -->|"/metrics"| P["Prometheus"]
  X["Exporters"] -->|"/metrics"| P
  SD["Service discovery"] -.-> P
  P -->|"evaluate rules"| P
  P -->|"firing alerts"| AM["Alertmanager"]
  AM --> N["Slack, PagerDuty, email"]
  P -->|"PromQL queries"| G["Grafana"]
  P -.->|"remote write"| L["Long-term storage"]
```

### PromQL basics

**PromQL** (Prometheus Query Language) is a functional query language. The result of a query is either an **instant vector** (one value per series at a moment), a **range vector** (a window of samples per series, written `[5m]`), or a scalar.

**Selectors** filter by label:

```promql
http_requests_total{service="api", status=~"5.."}   # =~ is regex match
http_requests_total{service="api", status!="200"}   # != is not equal
```

**`rate()`** turns an ever-growing counter into a per-second increase averaged over the window. It handles counter resets and is the function you will use most:

```promql
rate(http_requests_total[5m])        # requests per second over the last 5 minutes
increase(http_requests_total[1h])    # total increase over an hour
```

Never graph a raw counter and never apply `rate()` to a gauge. The range window should be at least four times the scrape interval so it always contains enough samples.

**Aggregation** collapses many series: `sum`, `avg`, `min`, `max`, `count`, `topk`. Use `by (...)` to keep chosen labels, or `without (...)` to drop chosen ones:

```promql
sum by (service) (rate(http_requests_total[5m]))        # request rate per service
sum without (instance, pod) (rate(http_requests_total[5m]))
topk(3, sum by (service) (rate(http_requests_total[5m])))   # three busiest services
```

**Operators** work between vectors and match series by labels. The classic ratio is the **error rate**:

```promql
sum by (service) (rate(http_requests_total{status=~"5.."}[5m]))
/
sum by (service) (rate(http_requests_total[5m]))
```

**`histogram_quantile()`** estimates a percentile from histogram buckets. The `le` label ("less than or equal") holds the bucket's upper bound, so keep it in the aggregation:

```promql
histogram_quantile(
  0.95,
  sum by (le, service) (rate(http_request_duration_seconds_bucket[5m]))
)
```

This returns the 95th-percentile latency in seconds per service. It is an estimate, accurate only as far as the bucket boundaries are sensible. Averages hide tail latency, so prefer percentiles for user-facing latency.

Other useful pieces: `up == 0` (find dead targets), `absent(metric)` (alert when a metric disappears), `avg_over_time()`, `predict_linear()` (disk full in 4 hours), `offset 1d` (compare with yesterday), and `label_replace()`.

### Recording rules and alerting rules

Both are defined in rule files, evaluated every `evaluation_interval` (default 1 minute) in groups.

**Recording rules** save a query result as a new series. They make dashboards fast and keep complex alert expressions readable. By convention the name is `level:metric:operations`:

```yaml
groups:
  - name: http
    rules:
      - record: service:http_requests:rate5m
        expr: sum by (service) (rate(http_requests_total[5m]))
```

**Alerting rules** turn a boolean query into alerts. The expression returns series when the condition is true:

```yaml
      - alert: HighErrorRate
        expr: |
          sum by (service) (rate(http_requests_total{status=~"5.."}[5m]))
          / sum by (service) (rate(http_requests_total[5m])) > 0.05
        for: 10m                  # must stay true 10 minutes before firing
        labels:
          severity: page
        annotations:
          summary: "{{ $labels.service }} error rate is {{ $value | humanizePercentage }}"
```

An alert is **pending** while the condition is true but `for` has not elapsed, then **firing**. The `for` clause suppresses flapping from momentary blips.

### Alertmanager

Prometheus only decides *what* is wrong. **Alertmanager** decides *who hears about it*:

- **Grouping** batches related alerts (all alerts for one cluster) into a single notification.
- **Deduplication** merges identical alerts sent by several Prometheus replicas.
- **Routing** is a tree matching on labels: `severity=page` goes to PagerDuty, `severity=ticket` goes to a Slack channel, by `team` label to different on-call rotations.
- **Inhibition** mutes lesser alerts when a bigger one fires (suppress "service slow" if "datacenter down" is firing).
- **Silences** mute alerts for a time window, for example during planned maintenance.

```yaml
route:
  receiver: slack-default
  group_by: [alertname, service]
  group_wait: 30s            # wait to collect more alerts into the first notification
  group_interval: 5m
  repeat_interval: 4h        # re-notify if still firing
  routes:
    - matchers: ['severity="page"']
      receiver: pagerduty
receivers:
  - name: slack-default
    slack_configs:
      - channel: '#alerts'
        api_url_file: /etc/alertmanager/slack-url   # keep the webhook out of the config
  - name: pagerduty
    pagerduty_configs:
      - routing_key_file: /etc/alertmanager/pd-key
```

### Grafana dashboards

**Grafana** is the visualisation layer. It does not store metrics; it queries **data sources** (Prometheus, Loki for logs, Tempo for traces, SQL databases and many more).

- A **dashboard** is a page of **panels** (time series, stat, gauge, table, heatmap, logs). Each panel has one or more queries.
- **Variables** (a `$service` dropdown populated by `label_values(http_requests_total, service)`) make one dashboard serve every service and environment.
- **Grafana-managed alerts** can also evaluate queries and notify, but many teams keep Prometheus alerting rules in Git and use Grafana for exploration.
- **Provisioning**: data sources and dashboards can be defined in files or the Kubernetes sidecar, and dashboard JSON can be kept in Git, so dashboards are reproducible instead of hand-built.
- Start from community dashboards (grafana.com/grafana/dashboards, for example **Node Exporter Full**) and then trim.

A good service dashboard follows RED: a row for **request rate**, one for **error ratio**, one for **latency p50/p95/p99**, then saturation (CPU, memory, queue depth) underneath.

## Explained simply

Think of a hospital ward. Every few seconds a nurse (Prometheus) walks round to each bed, reads the chart numbers (scrape), and writes them in a big logbook with the bed's name on every line (labels). Some patients cannot wear a standard sensor, so a technician (an exporter) rigs one up. The nurse never asks "how many heartbeats in total since birth?" but "how many beats per minute lately?", which is exactly what `rate()` does to a running total.

Rules are the ward's standing orders. A **recording rule** says "calculate the average for the whole floor each minute and write it on the whiteboard so doctors do not recompute it". An **alerting rule** says "if a patient's temperature stays high for 10 minutes, raise an alarm". The alarm goes to the switchboard (Alertmanager), which batches calls, avoids ringing five doctors for the same incident, and picks who gets the call by specialty (routing). Grafana is the big status screen above the nurses' station, drawing the logbook's numbers as charts.

## Example

Requirements: Docker with Compose. This stack runs Prometheus, node_exporter, Alertmanager and Grafana locally (Prometheus 3.x images). Create the files in an empty directory.

### 1. Run Prometheus with an exporter and query it

```yaml
# docker-compose.yml
services:
  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./rules.yml:/etc/prometheus/rules.yml:ro
    ports: ["9090:9090"]
  node-exporter:
    image: prom/node-exporter:latest      # exposes host-like metrics on :9100
  alertmanager:
    image: prom/alertmanager:latest
    volumes:
      - ./alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro
    ports: ["9093:9093"]
  grafana:
    image: grafana/grafana:latest
    ports: ["3000:3000"]                  # default login admin / admin
```

```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
rule_files: [rules.yml]
alerting:
  alertmanagers:
    - static_configs: [{ targets: ["alertmanager:9093"] }]
scrape_configs:
  - job_name: prometheus                  # Prometheus scrapes itself
    static_configs: [{ targets: ["localhost:9090"] }]
  - job_name: node
    static_configs: [{ targets: ["node-exporter:9100"] }]
```

```bash
docker compose up -d
# Ask the HTTP API what is up (the same thing the UI at :9090 shows)
curl -s 'http://localhost:9090/api/v1/query?query=up' | python3 -m json.tool | head -20
```

Expected output: JSON with `"status": "success"` and one result per target, e.g. `"metric": {"__name__": "up", "instance": "node-exporter:9100", "job": "node"}` with `"value": [1733..., "1"]`. Open `http://localhost:9090/targets` to see both targets in state `UP`.

### 2. PromQL queries and a recording rule

Run these in the Prometheus UI (Graph tab) at `http://localhost:9090`:

```promql
# CPU busy percentage per host: idle is a counter, so use rate() on it
100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)

# Memory used ratio from two gauges
1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)

# Which 3 Prometheus endpoints receive the most requests per second
topk(3, sum by (handler) (rate(prometheus_http_requests_total[5m])))

# 95th percentile of Prometheus' own HTTP latency
histogram_quantile(0.95,
  sum by (le, handler) (rate(prometheus_http_request_duration_seconds_bucket[5m])))
```

Expected output: the first query returns one series such as `{instance="node-exporter:9100"}` with a value like `3.2` (percent) on an idle laptop; the second returns a ratio like `0.41`; the third returns up to three rows with handlers such as `/api/v1/query` or `/metrics`; the fourth returns latencies like `0.0087` seconds per handler. Now add a recording rule file:

```yaml
# rules.yml
groups:
  - name: node
    rules:
      - record: instance:node_cpu_busy:ratio5m   # level:metric:operation naming
        expr: 1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m]))
      - alert: InstanceDown
        expr: up == 0                            # any target that failed its scrape
        for: 1m
        labels: { severity: page }
        annotations:
          summary: "{{ $labels.instance }} is down"
```

```bash
docker compose kill -s SIGHUP prometheus      # reload config and rules without restart
curl -s localhost:9090/api/v1/rules | python3 -m json.tool | grep '"name"'
```

Expected output: the `"name"` lines list `node`, `instance:node_cpu_busy:ratio5m` and `InstanceDown`. Within a minute, query `instance:node_cpu_busy:ratio5m` and it returns the precomputed series.

### 3. Fire an alert, route it, and chart it in Grafana

```yaml
# alertmanager.yml - minimal, prints to a webhook that does not exist, so we just inspect the UI
route:
  receiver: default
  group_by: [alertname]
  group_wait: 10s
receivers:
  - name: default          # no integrations: alerts are visible in the UI at :9093
```

```bash
docker compose up -d alertmanager
docker compose stop node-exporter              # simulate an outage
sleep 90                                       # scrape fails, then wait out "for: 1m"
curl -s localhost:9093/api/v2/alerts | python3 -m json.tool | grep -E 'alertname|state'
```

Expected output: `"alertname": "InstanceDown"` and `"state": "active"`. In the Prometheus UI, **Alerts** first shows `InstanceDown` as **pending** and then **firing**. Restart with `docker compose start node-exporter` and the alert resolves.

Then in Grafana (`http://localhost:3000`, login `admin` / `admin`): **Connections, Data sources, Add, Prometheus**, URL `http://prometheus:9090` (the Compose service name), **Save & test** (expect "Successfully queried the Prometheus API"). Create a dashboard, add a **Time series** panel with the query `instance:node_cpu_busy:ratio5m`, set the unit to Percent (0.0-1.0), and save. To get a ready-made view, **Dashboards, New, Import**, enter ID `1860` (Node Exporter Full) and pick your Prometheus data source.

## Pitfalls

- **High-cardinality labels.** Labels like `user_id`, `email` or raw URL paths create millions of series and exhaust memory. Keep label values bounded, normalise paths to route templates (`/users/:id`), and check `topk(10, count by (__name__)({__name__=~".+"}))` when memory grows.
- **Using `rate()` on gauges or graphing raw counters.** A raw counter is a line that only goes up and tells you nothing; `rate()` on a gauge gives garbage. Match function to type.
- **Averaging percentiles or using `avg` on quantiles.** Percentiles cannot be averaged across instances. Aggregate histogram buckets with `sum by (le)` first, then call `histogram_quantile()`. Summaries cannot be aggregated at all.
- **Too-short `rate()` windows.** `rate(x[30s])` with a 30-second scrape interval has one sample and returns nothing. Use at least four scrape intervals (`[2m]` for 30s scrapes, `[5m]` is a safe default).
- **Alerts without `for`, or on causes instead of symptoms.** Alerting instantly on CPU > 80% pages people for harmless spikes. Alert on user-facing symptoms (error ratio, latency), add `for:`, and put detail on dashboards.
- **Missing-data blind spots.** If a target vanishes, queries just return nothing and `> 0.05` never fires. Add `up == 0` and `absent()` alerts for critical series.
- **Pushgateway misuse.** Pushed series never expire on their own and hide dead jobs. Use it only for batch jobs, delete stale groups, and prefer pull plus service discovery.

> **Note:** A single Prometheus server is not highly available or horizontally scalable by itself. For HA run two identical replicas scraping the same targets (Alertmanager deduplicates), and for long retention or a global view add Thanos, Mimir or VictoriaMetrics through remote write.

## Revision questions

<details>
<summary>What is the difference between a counter and a gauge, and which PromQL function do you apply to a counter?</summary>

A counter only increases (and resets to zero when the process restarts), for example total requests. A gauge can go up and down, for example memory in use. Apply `rate()` (per-second average) or `increase()` (total over the window) to a counter; gauges are read directly or with `avg_over_time`, `max_over_time` and similar.

</details>

<details>
<summary>Write a PromQL query for the 99th percentile request latency per service from a histogram.</summary>

```promql
histogram_quantile(0.99,
  sum by (le, service) (rate(http_request_duration_seconds_bucket[5m])))
```

Take the per-second rate of each bucket, sum across instances while keeping `le` and `service`, then compute the quantile.

</details>

<details>
<summary>What does `for: 10m` do in an alerting rule?</summary>

It requires the alert expression to be continuously true for 10 minutes before the alert moves from pending to firing and is sent to Alertmanager. It filters out short spikes and reduces noisy, flapping pages.

</details>

<details>
<summary>What do Alertmanager's grouping, inhibition and silences each do?</summary>

Grouping combines related alerts into one notification so you do not receive a storm. Inhibition suppresses lower-priority alerts when a related higher-priority alert is firing. Silences temporarily mute matching alerts, typically for planned maintenance.

</details>

<details>
<summary>Why is high label cardinality dangerous, and how do you avoid it?</summary>

Every unique label combination creates a new time series that costs memory, disk and query time. Unbounded values such as user IDs or full URLs can produce millions of series and take down Prometheus. Use only labels with a small, bounded set of values, normalise URLs to route patterns, and keep per-request detail in logs or traces.

</details>

<details>
<summary>Why use recording rules, and what naming convention do they follow?</summary>

They precompute expensive or frequently reused expressions so dashboards load fast and alert rules stay short and consistent. The convention is `level:metric:operations`, for example `service:http_requests:rate5m`, which shows the aggregation level, source metric and operations applied.

</details>

## Related

- [[monitoring-alerting]] for the bigger picture: signals, SLIs, SLOs and burn-rate alerts
- [[opentelemetry]] for producing traces, metrics and logs with a vendor-neutral standard
- [[logging-stack]] for the logs side of observability
- [[sre-incidents]] for what to do when an alert pages you
- [[helm]] for installing kube-prometheus-stack
- [[kubernetes-basics]] for the workloads and nodes you will be monitoring
- [[backend/observability]] for instrumenting application code
