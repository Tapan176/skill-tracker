---
title: "Monitoring and alerting"
summary: "Measure your systems with metrics, store and query them with Prometheus, visualise them in Grafana, and page humans only when users are affected, using SLIs, SLOs, error budgets and burn-rate alerts."
parent: null
order: 90
level: intermediate
tags: [devops]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

At 2 a.m. a database change makes 1 in 7 checkouts fail. If nobody is watching, you hear about it at 9 a.m. from angry customers, with no idea when it started. The opposite failure is as bad: a system that emails you whenever the CPU touches 80%, fifty times a day, until everyone mutes the channel and misses the real outage.

**Monitoring** fixes the first problem: you collect numbers about your system all the time, so you can see what it is doing and what changed. **Alerting** done well fixes the second: a person is woken up only when users are actually being hurt and someone needs to act now.

### The picture to keep in your head

Think of a car dashboard.

- Every instrument is a **metric**: a number that is measured again and again over time. The list of readings for one instrument is a **time series**.
- The **fuel gauge** goes up and down. That kind of metric is a **gauge** (memory in use, queue length).
- The **odometer** only ever goes up. That is a **counter** (total requests served, total errors). Nobody cares that the odometer says 48,210 km; what matters is how fast it is changing, which is your speed. With counters you always look at the **rate** of change.
- Someone has to read the instruments. **Prometheus** is the system that visits each of your services every few seconds (it **scrapes** a page called `/metrics`) and writes down every reading. **PromQL** is the language you use to ask questions about those readings.
- **Grafana** is the dashboard itself: charts you glance at, but do not stare at all day.
- The **warning lights** are **alerts**. A rule like "errors above 14.4% for two minutes" turns a light on. **Alertmanager** decides who sees which light: a phone call to the on-call engineer (a **page**) or a quiet message in a chat channel (a **ticket**).
- Your promise to passengers, "we arrive on time 99 trips out of 100", is the **SLO** (Service Level Objective). The thing you measure to check it, "fraction of trips that arrived on time", is the **SLI** (Service Level Indicator). The 1 late trip in 100 you are allowed is the **error budget**.

Where the analogy breaks: a car has one driver, while a real system has many services, each with its own instruments, and Prometheus collects all of them in one place.

### Step by step: from a counter to a page decision

Take a checkout service with the SLO "99% of checkout requests succeed over 30 days". The error budget is 100% minus 99% = 1%.

1. **Read the counter.** Prometheus sees `http_requests_total` at 18,000 at 12:00 and at 18,600 at 12:05. The raw number means little. The rate is (18,600 minus 18,000) / 300 seconds = **2 requests per second**. That is what `rate(http_requests_total[5m])` computes.
2. **Read the error counter.** Over the last hour the service handled 7,200 requests, and 360 of them returned an error. The **error ratio** is 360 / 7,200 = **5%**.
3. **Compare to the budget.** You are allowed 1% errors. You are failing at 5%, which is 5 times faster than planned. That multiple is the **burn rate**: burn rate = error ratio / error budget = 5% / 1% = **5**.
4. **Ask how long the budget lasts.** At burn rate 1 you would use the whole budget in exactly 30 days. At burn rate 5 it is gone in 30 / 5 = **6 days**. Bad, but not "wake someone up at 2 a.m." bad.
5. **Compare to the paging threshold.** A common rule (from the Google SRE workbook) pages when the burn rate is above **14.4**, which here means an error ratio above 14.4 x 1% = 14.4%. At 14.4, one hour eats 14.4 / 720 hours = **2%** of the 30-day budget, and the whole budget lasts about 2 days.
6. **Decide.** 5 is below 14.4, so this becomes a **ticket**: a message in the team channel to fix within working hours. If a bad deploy pushed errors to 20%, the burn rate would be 20 and the on-call engineer's phone would ring.

| Error ratio (1 h) | Burn rate | Budget lasts | Action |
| --- | --- | --- | --- |
| 0.5% | 0.5 | 60 days | nothing |
| 5% | 5 | 6 days | ticket |
| 20% | 20 | 1.5 days | page |

### What to put on the dashboard

There are far more numbers than anyone can watch, so teams use short checklists:

- For anything that answers requests, use **RED**: **R**ate (requests per second), **E**rrors (how many fail), **D**uration (how long they take).
- For resources like CPU, disk and network, use **USE**: **U**tilisation (how busy), **S**aturation (how much work is queued waiting), **E**rrors.

Start from what users feel (RED), then use resources (USE) to explain why. For "how long", use **percentiles**, not averages. The **p95** latency is the time that 95% of requests beat. An average of 100 ms can hide 5% of users waiting 3 seconds; the p95 shows them.

### Why alerts watch symptoms, not causes

A **symptom** is something the user feels: errors, slowness. A **cause** is an internal reason: high CPU, a full queue. CPU at 90% might be perfectly fine, and a failure you never predicted will not show up in any cause alert, but it will always show up as errors. So pages are tied to symptoms (the SLO burn rate), and cause metrics stay on dashboards or become tickets.

Two more guards keep alerts trustworthy:

- A **`for` duration**: the condition must stay true for, say, 2 minutes before firing, so one bad sample does not page anyone.
- **Two windows**: the fast-burn page requires the burn rate to be high over both the last hour and the last 5 minutes. The long window proves it is real; the short window lets the alert clear quickly once you fix it.

### How the pieces fit

```mermaid
flowchart LR
  A["Service /metrics"] -->|scrape| P["Prometheus"]
  P -->|PromQL| G["Grafana"]
  P -->|"rule fires"| AM["Alertmanager"]
  AM -->|page| PD["On-call phone"]
  AM -->|ticket| S["Team chat"]
```

Your code uses a **client library** to expose counters and gauges. For software you cannot change (a Linux host, a database), a small adapter called an **exporter** exposes them for you. Prometheus scrapes everything, stores it, runs the alert rules, and hands firing alerts to Alertmanager, which groups duplicates and routes them.

### How you will use this

- When you build a service, expose a request counter (with labels for path and status) and a latency **histogram** (counts of requests in time buckets, which is what percentiles are computed from).
- When you write a query on a counter, wrap it in `rate()`; a raw counter just grows and resets to 0 on restart.
- When you add labels, keep them to a small fixed set of values. A label like `user_id` creates one time series per user and can crash Prometheus.
- When you write an alert, ask: are users hurt, and can a human do something right now? If not, it is a ticket.
- When an SLO is agreed, compute its error budget in minutes so everyone understands it: 99.9% over 30 days (43,200 minutes) allows about 43 minutes of full outage.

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
