---
title: "Monitoring and alerting"
summary: "Measure your systems with metrics, store and query them with Prometheus, visualise them in Grafana, and page humans only when users are affected, using SLIs, SLOs, error budgets and burn-rate alerts."
parent: null
order: 90
level: intermediate
tags: [devops]
updated: 2026-12-06
sources:
  - https://prometheus.io/docs/introduction/overview/
  - https://prometheus.io/docs/concepts/metric_types/
  - https://prometheus.io/docs/prometheus/latest/querying/basics/
  - https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
  - https://prometheus.io/docs/alerting/latest/alertmanager/
  - https://prometheus.io/docs/practices/naming/
  - https://grafana.com/docs/grafana/latest/
  - https://sre.google/sre-book/monitoring-distributed-systems/
  - https://sre.google/workbook/alerting-on-slos/
  - https://opentelemetry.io/docs/
---

## TL;DR

**Monitoring** means continuously collecting numbers about your systems (request rate, errors, latency, CPU) so you can see how they behave and get warned when something breaks. **Prometheus** scrapes those numbers from your services every few seconds and stores them as time series; **PromQL** queries them; **Grafana** draws dashboards; **Alertmanager** sends notifications. Good alerting pages a human only when users are hurt, which you define with an **SLI** (what you measure), an **SLO** (the target, e.g. 99.9% of requests succeed) and the **error budget** (the 0.1% you are allowed to fail).

## Core idea

### Why monitor, and what is observability?

Without monitoring you learn about outages from angry users. Monitoring answers two questions: "is it working right now?" and "what changed?". **Observability** is the broader property of being able to understand a system's internal state from its outputs, traditionally through three **signals**:

| Signal | What it is | Good at | Example |
| --- | --- | --- | --- |
| **Metrics** | Numbers sampled over time | Trends, alerting, cheap to store | `http_requests_total` = 18,342 |
| **Logs** | Timestamped text or JSON events | Details of one event | `ERROR payment declined order=812` |
| **Traces** | The path of one request across services | Finding which hop is slow | checkout 420 ms, of which db 380 ms |

This page focuses on metrics and alerting. Logs are in [[logging-stack]]; tracing and **OpenTelemetry** (the vendor-neutral standard for producing all three signals) are covered in [[backend/observability]].

### What to measure: golden signals, RED and USE

- **The four golden signals** (Google SRE book): **latency**, **traffic**, **errors**, **saturation** (how full a resource is).
- **RED** for request-driven services: **R**ate, **E**rrors, **D**uration.
- **USE** for resources like CPU, disk, network: **U**tilisation, **S**aturation, **E**rrors.

Measure from the user's point of view first (RED on your API), then resources (USE) to explain why.

### How Prometheus works

**Prometheus** (current major version 3.x) is an open-source monitoring system and time-series database, a CNCF graduated project.

- It **pulls** (scrapes) metrics over HTTP from a `/metrics` endpoint on each **target** at a fixed **scrape interval** (the default is 1 minute; 15 to 30 seconds is common).
- Applications expose metrics using a **client library** (Go, Python, Java, Node...). For things you cannot change (Linux hosts, databases), you run an **exporter**, a small adapter such as `node_exporter` or `postgres_exporter`.
- Targets are found through **service discovery** (Kubernetes, EC2, Consul, static lists).
- Each series is a metric name plus **labels**: `http_requests_total{method="GET", status="500", service="api"}`. Every unique label combination is a separate **time series**.
- It evaluates **recording rules** (precompute expensive queries) and **alerting rules** (conditions that fire alerts), and sends firing alerts to **Alertmanager**.
- **Alertmanager** deduplicates, groups, silences and **routes** alerts to receivers: Slack, email, PagerDuty, Opsgenie, webhooks.

```mermaid
flowchart LR
  APP["App /metrics"] -->|scrape| P["Prometheus"]
  NE["node_exporter"] -->|scrape| P
  SD["Service discovery"] -.->|targets| P
  P -->|"rules fire"| AM["Alertmanager"]
  AM -->|route| SL["Slack"]
  AM -->|route| PD["PagerDuty"]
  P -->|PromQL| G["Grafana dashboards"]
```

For long-term storage and many clusters, Prometheus is often paired with **Thanos**, **Mimir** or **VictoriaMetrics**, or replaced by a managed service (Amazon Managed Service for Prometheus, Grafana Cloud). Cloud-native alternatives include **CloudWatch**, **Datadog** and **New Relic**; the concepts transfer.

### Metric types

| Type | Behaviour | Example | Query with |
| --- | --- | --- | --- |
| **Counter** | Only goes up (resets to 0 on restart) | `http_requests_total` | `rate()` or `increase()` |
| **Gauge** | Goes up and down | `memory_usage_bytes`, `queue_depth` | Directly, `avg_over_time()` |
| **Histogram** | Counts observations into **buckets** | `http_request_duration_seconds_bucket` | `histogram_quantile()` |
| **Summary** | Client-side quantiles | Older style | Rarely preferred now |

Never alert on a raw counter value; use its **rate** of change.

### PromQL in five minutes

```text
http_requests_total                         # instant vector: latest value of every series
http_requests_total{status=~"5.."}          # label matcher with regex
rate(http_requests_total[5m])               # per-second rate averaged over 5 minutes
sum by (service) (rate(http_requests_total[5m]))           # aggregate across Pods
sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))       # error ratio
histogram_quantile(0.95,
  sum by (le) (rate(http_request_duration_seconds_bucket[5m])))  # p95 latency
```

`[5m]` makes a **range vector** (all samples in the last 5 minutes); functions like `rate` turn it back into one value per series. **p95** (95th percentile) latency means 95% of requests were faster than this; averages hide slow outliers, so percentiles matter.

### Grafana

**Grafana** is a visualisation tool that queries data sources (Prometheus, Loki, CloudWatch, SQL databases) and shows dashboards of panels. A good service dashboard starts with RED panels at the top, then saturation and dependencies below. Grafana can also evaluate alerts itself, but keeping alert rules in Prometheus files in Git is easier to review.

### SLIs, SLOs and error budgets

- **SLI** (Service Level Indicator): a measured ratio of good events to all events. "Proportion of HTTP requests that returned non-5xx in under 300 ms."
- **SLO** (Service Level Objective): the target for the SLI over a window. "99.9% over 30 days."
- **SLA** (Service Level Agreement): a contract with customers with penalties; set looser than the SLO.
- **Error budget**: 100% minus the SLO. At 99.9% over 30 days you may fail 0.1% of requests, which for full downtime equals about **43 minutes** (30 x 24 x 60 x 0.001 = 43.2).

| SLO | Allowed downtime per 30 days |
| --- | --- |
| 99% | 7 h 12 min |
| 99.5% | 3 h 36 min |
| 99.9% | 43.2 min |
| 99.95% | 21.6 min |
| 99.99% | 4.3 min |

The budget turns reliability into a decision tool: while budget remains, ship features; when it is spent, prioritise reliability work. More on this in [[sre-incidents]].

### Alerting well

Good alerts are **actionable**, **urgent** and **user-facing**. Alert on **symptoms** (users see errors) rather than **causes** (CPU is 90%, which may be fine). Two tiers:

- **Page**: wakes someone up. Only for user impact that needs action now.
- **Ticket**: needs attention within days (disk will fill in 4 days, certificate expires in 14 days).

A modern technique is **burn-rate alerting**: the **burn rate** is how fast you consume the error budget relative to plan. Burn rate 1 spends exactly the budget over 30 days; burn rate 14.4 spends 2% of a 30-day budget in 1 hour. The Google SRE workbook recommends paging when a fast burn is seen over both a long and a short window (e.g. 1 h and 5 min), which catches big outages quickly and resets fast once fixed.

```mermaid
stateDiagram-v2
  [*] --> Inactive
  Inactive --> Pending: expression true
  Pending --> Inactive: false before the for period ends
  Pending --> Firing: true for the whole for period
  Firing --> Inactive: expression false, resolved sent
```

The `for` clause stops a single bad scrape from paging anyone.

## Explained simply

Think of a car dashboard. The **speedometer** and **fuel gauge** are metrics (gauges); the **odometer** is a counter (only goes up; the interesting number is how fast it changes, which is your speed). You glance at the dashboard (Grafana) now and then, but you do not stare at it while driving. Instead, a **warning light** turns on only when something needs you: low fuel, engine overheating. That is alerting.

A bad car would flash a light every time the engine got a bit warm: you would learn to ignore it, and miss the real overheating. That is **alert fatigue**.

The SLO is your promise to passengers: "we arrive on time 999 trips out of 1,000". The error budget is the one late trip you are allowed. If you have already been late this month, you stop experimenting with shortcuts and drive the safe route.

## Example

Requirements: Python 3.10+, Docker. Prometheus 3.x.

### 1. Instrument a small Python service

```bash
python -m venv .venv && source .venv/bin/activate
pip install prometheus-client
```

```python
# app.py
import random, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from prometheus_client import Counter, Histogram, start_http_server

REQUESTS = Counter("http_requests_total", "HTTP requests", ["path", "status"])
LATENCY = Histogram("http_request_duration_seconds", "Request latency",
                    ["path"], buckets=[0.05, 0.1, 0.3, 1.0])   # seconds

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        with LATENCY.labels(self.path).time():      # measures the block duration
            time.sleep(random.uniform(0.01, 0.4))   # pretend work
            status = 500 if random.random() < 0.05 else 200   # ~5% errors
            self.send_response(status)
            self.end_headers()
        REQUESTS.labels(self.path, str(status)).inc()

    def log_message(self, *args):                   # keep the console quiet
        pass

start_http_server(9100)                             # /metrics on port 9100
HTTPServer(("", 8000), Handler).serve_forever()     # the app on port 8000
```

```bash
python app.py &
for i in $(seq 50); do curl -s -o /dev/null localhost:8000/checkout; done
curl -s localhost:9100/metrics | grep -E '^http_(requests_total|request_duration_seconds_bucket)'
```

Expected output (numbers vary):

```text
http_requests_total{path="/checkout",status="200"} 48.0
http_requests_total{path="/checkout",status="500"} 2.0
http_request_duration_seconds_bucket{le="0.05",path="/checkout"} 6.0
http_request_duration_seconds_bucket{le="0.1",path="/checkout"} 11.0
http_request_duration_seconds_bucket{le="0.3",path="/checkout"} 37.0
http_request_duration_seconds_bucket{le="1.0",path="/checkout"} 50.0
http_request_duration_seconds_bucket{le="+Inf",path="/checkout"} 50.0
```

Histogram buckets are cumulative: 37 requests took at most 0.3 s.

### 2. Scrape it with Prometheus and query with PromQL

```yaml
# prometheus.yml
global:
  scrape_interval: 15s
rule_files:
  - rules.yml
scrape_configs:
  - job_name: checkout
    static_configs:
      - targets: ["host.docker.internal:9100"]   # the Python app on your machine
```

Create an empty `rules.yml` for now (`touch rules.yml`), then:

```bash
docker run -d --name prom -p 9090:9090 \
  --add-host=host.docker.internal:host-gateway \
  -v "$PWD/prometheus.yml:/etc/prometheus/prometheus.yml" \
  -v "$PWD/rules.yml:/etc/prometheus/rules.yml" \
  prom/prometheus:v3.5.0

# generate steady traffic for a few minutes
while true; do curl -s -o /dev/null localhost:8000/checkout; sleep 0.2; done &

# Error ratio over 5 minutes via the HTTP API (also try it in the UI at :9090)
curl -s 'localhost:9090/api/v1/query' --data-urlencode \
  'query=sum(rate(http_requests_total{status="500"}[5m])) / sum(rate(http_requests_total[5m]))' \
  | python -m json.tool | grep -A2 '"value"'
```

Expected output (after a couple of minutes):

```text
                "value": [
                    1765016400.123,
                    "0.0493"
```

About 5% of requests fail, as designed. Try `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))` in the UI; it should show roughly 0.3 to 0.4 seconds. Any 3.x image tag works; pin one explicitly as shown.

### 3. SLO burn-rate alert and Alertmanager routing

Suppose the SLO is 99% of checkout requests succeed over 30 days (error budget 1%). A burn rate of 14.4 means an error ratio of 14.4 x 1% = 14.4%. Our 5% error rate is a burn rate of 5: worth a ticket, not a page. Put this in `rules.yml`:

```yaml
# rules.yml
groups:
  - name: checkout-slo
    rules:
      # recording rules: precompute the error ratio over two windows
      - record: job:checkout_error_ratio:rate5m
        expr: sum(rate(http_requests_total{status="500"}[5m])) / sum(rate(http_requests_total[5m]))
      - record: job:checkout_error_ratio:rate1h
        expr: sum(rate(http_requests_total{status="500"}[1h])) / sum(rate(http_requests_total[1h]))

      - alert: CheckoutErrorBudgetFastBurn
        expr: job:checkout_error_ratio:rate1h > (14.4 * 0.01) and job:checkout_error_ratio:rate5m > (14.4 * 0.01)
        for: 2m
        labels:
          severity: page
        annotations:
          summary: "Checkout is burning its 30-day error budget 14x too fast"
          runbook_url: "https://wiki.example.com/runbooks/checkout-errors"

      - alert: CheckoutErrorBudgetSlowBurn
        expr: job:checkout_error_ratio:rate1h > (3 * 0.01)
        for: 15m
        labels:
          severity: ticket
        annotations:
          summary: "Checkout error ratio {{ $value | humanizePercentage }} over 1h"
```

```bash
docker run --rm -v "$PWD:/w" --entrypoint promtool prom/prometheus:v3.5.0 check rules /w/rules.yml
curl -X POST localhost:9090/-/reload || docker restart prom   # reload rules
sleep 1200   # wait ~20 minutes, then:
curl -s localhost:9090/api/v1/alerts | python -m json.tool | grep -E '"(alertname|state|severity)"'
```

Expected output:

```text
Checking /w/rules.yml
  SUCCESS: 4 rules found

            "alertname": "CheckoutErrorBudgetSlowBurn",
            "severity": "ticket"
            "state": "firing",
```

(The reload endpoint needs `--web.enable-lifecycle`; restarting the container works too.) Finally, Alertmanager decides where each severity goes:

```yaml
# alertmanager.yml
route:
  receiver: slack-tickets            # default
  group_by: [alertname, service]
  group_wait: 30s                    # wait to batch related alerts
  repeat_interval: 4h
  routes:
    - matchers: ['severity="page"']
      receiver: pagerduty-oncall
receivers:
  - name: slack-tickets
    slack_configs:
      - api_url_file: /etc/alertmanager/slack_url    # keep the webhook URL out of Git
        channel: "#checkout-alerts"
  - name: pagerduty-oncall
    pagerduty_configs:
      - routing_key_file: /etc/alertmanager/pd_key
```

Point Prometheus at it with an `alerting:` block (`alertmanagers: [{static_configs: [{targets: ["alertmanager:9093"]}]}]`). Now only the fast-burn alert wakes someone up; the slow burn lands in Slack.

## Pitfalls

- **Alerting on causes instead of symptoms.** "CPU above 80%" pages people for situations users never notice. Page on SLO burn, error rate and latency; keep resource alerts as tickets or dashboard panels.
- **Alert fatigue.** Too many noisy alerts train people to ignore pages. Every page must be actionable; delete or downgrade any alert that fired without needing action.
- **High-cardinality labels.** Putting user IDs, request IDs or full URLs in labels creates millions of series and can take Prometheus down. Use bounded labels (route template, status class); put unique IDs in logs and traces.
- **Querying counters without `rate()`.** Raw counters reset on restart and only grow. Use `rate()` or `increase()` with a window at least four times the scrape interval.
- **Using averages for latency.** An average of 100 ms can hide 5% of users waiting 3 seconds. Use histograms and percentiles (p95, p99).
- **Missing `for` durations.** Without them a single spike pages someone. Add `for:` and multi-window conditions.
- **Not monitoring the monitoring.** If Prometheus or Alertmanager dies, all alerts silently stop. Alert on `up == 0` for targets, run a **dead man's switch** (an always-firing alert that an external service expects to receive), and monitor Prometheus from outside.
- **Alerts without runbooks.** A 3 a.m. page saying only "HighErrorRate" wastes precious minutes. Add a `runbook_url` annotation to every paging alert.

> **Note:** Page a human only when users are affected or soon will be, and only if a human can do something about it. Everything else is a ticket or a dashboard.

## Revision questions

<details>
<summary>What is the difference between a counter and a gauge, and how do you query each?</summary>

A counter only increases (and resets on restart), like total requests; you query it with `rate()` or `increase()` to get per-second or per-window change. A gauge goes up and down, like memory in use or queue length, and you read it directly or with functions such as `avg_over_time()`.

</details>

<details>
<summary>Explain SLI, SLO and error budget with an example.</summary>

SLI: the fraction of checkout requests that succeed in under 300 ms. SLO: that fraction should be at least 99.9% over 30 days. Error budget: the remaining 0.1%, about 43 minutes of full outage per month; while budget remains you can take risks, and when it is gone you focus on reliability.

</details>

<details>
<summary>Why alert on symptoms rather than causes?</summary>

Symptoms (errors, latency seen by users) directly reflect user pain and cover every cause, including ones you did not anticipate. Cause alerts (high CPU) fire when nothing is wrong and miss failures with unexpected causes, creating noise and blind spots.

</details>

<details>
<summary>What would happen if you added a `user_id` label to `http_requests_total` on a site with a million users?</summary>

Each user would create new time series (times every path and status), producing millions of series. Prometheus memory and storage would explode, queries would slow down, and the server could crash. User-level detail belongs in logs or traces.

</details>

<details>
<summary>What does a burn rate of 1 mean, and why use two windows in a burn-rate alert?</summary>

Burn rate 1 means you would use exactly your whole error budget by the end of the SLO window. Requiring both a long window (e.g. 1 h) and a short window (e.g. 5 min) to exceed the threshold makes the alert reliable (not triggered by a blip) while also letting it resolve quickly once the problem is fixed.

</details>

<details>
<summary>Practical: write a PromQL query for p99 latency per path over the last 10 minutes.</summary>

```text
histogram_quantile(0.99,
  sum by (le, path) (rate(http_request_duration_seconds_bucket[10m])))
```

`le` must be kept in the `by` clause because `histogram_quantile` needs the bucket boundaries.

</details>

## Related

- [[logging-stack]]
- [[sre-incidents]]
- [[kubernetes-basics]]
- [[backend/observability]]
- [[deployment-strategies]]
