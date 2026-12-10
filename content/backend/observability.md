---
title: "Logging, metrics and tracing"
summary: "How to see inside a running backend: structured logs, metrics (counters, gauges, histograms) and distributed traces, how they connect through trace ids, the RED and USE methods, SLO-based alerting, and instrumenting with OpenTelemetry."
parent: null
order: 100
level: intermediate
tags: [backend]
updated: 2026-12-09
sources:
  - https://opentelemetry.io/docs/concepts/signals/
  - https://opentelemetry.io/docs/languages/python/
  - https://opentelemetry.io/docs/specs/semconv/http/http-spans/
  - https://www.w3.org/TR/trace-context/
  - https://prometheus.io/docs/concepts/metric_types/
  - https://prometheus.io/docs/practices/naming/
  - https://prometheus.github.io/client_python/
  - https://sre.google/sre-book/monitoring-distributed-systems/
  - https://sre.google/workbook/alerting-on-slos/
---

## TL;DR

**Observability** is how well you can understand what a system is doing from the data it emits. The three main **signals** are **logs** (timestamped records of events), **metrics** (numbers aggregated over time, cheap to store and alert on) and **traces** (the path of one request through all the services it touches). Emit logs as structured JSON, track request **rate, errors and duration** for every service, propagate a **trace id** across service calls so all three signals can be joined, and alert on user-visible symptoms measured against SLOs. **OpenTelemetry** is the vendor-neutral standard for producing all of this.

## Explained simply

### The problem, before any jargon

Your checkout API is in production on six servers. At 14:05 a customer writes in: "paying takes forever". You cannot attach a debugger to a live server, you cannot reproduce it on your laptop, and the request that was slow is already gone. All you have is whatever the running system wrote down about itself while it happened.

**Observability** is how well you can answer questions like "which requests were slow, since when, and which step was slow?" from that recorded data, without shipping new code. It has a narrower sibling, **monitoring**: watching for problems you predicted in advance, such as "error rate above 1%". Monitoring tells you *that* something is wrong; observability helps you find *why*.

### The picture to keep in your head

Think of a hospital patient.

- The bedside monitor shows heart rate and blood pressure, updated every second, with an alarm when a number crosses a line. These are **metrics**: numbers aggregated over time, cheap to store, ideal for graphs and alerts. They tell you quickly that something is off, but not what.
- The nurses' notes say "14:02 gave medication X; 14:10 patient reported dizziness". These are **logs**: timestamped records of individual events. Rich in detail, but you have to search and read them.
- Following one blood sample through the lab ("drawn 14:00, waited 20 minutes at reception, analysed in 5 minutes, result sent 14:30") is a **trace**: the timed path of one request through every service it touches. It shows exactly where time went.
- The patient's wristband number appears on the notes, the sample label and the monitor. That is the **trace id**: one shared identifier stamped on every log line and every step of a request, so you can join all three views for the same request.
- The hospital agreeing on one standard form that every lab can read is **OpenTelemetry (OTel)**: a vendor-neutral standard and set of libraries for producing logs, metrics and traces.

These three kinds of data are called the three **signals**.

### Step by step: one slow checkout

Follow the 14:05 complaint from alert to cause.

1. **The metric fires.** Each server counts requests and records how long each took into a **histogram**: a set of buckets such as "under 50 ms", "under 100 ms", "under 250 ms". From the buckets you can compute the **p95** (the time 95% of requests stay under). A dashboard shows p95 for `/checkout` jumped from 80 ms to 400 ms at 14:05. Averages would hide this; a few very slow requests barely move the mean.
2. **You pick a slow example.** The histogram bucket carries an **exemplar**, a sample trace id of a request that landed there, say `4bf92f35...`.
3. **You open that trace.** It is a tree of **spans**, each one a timed unit of work with a name and a parent:

| Span | Parent | Duration |
| --- | --- | --- |
| `POST /checkout` (gateway) | none | 150 ms |
| `SELECT orders` (database) | checkout | 30 ms |
| `POST /charge` (payments service) | checkout | 120 ms |

Of 150 ms, 120 ms is the payments call. The database is fine.

4. **You pull the logs.** You search the log store for `trace_id = 4bf92f35...` and get every line that request wrote, across all services, in order. The payments service logged `{"level": "WARNING", "msg": "retrying card network", "attempt": 2}`.
5. **You have the cause.** The card network is slow and payments retries it. The metric said *that*, the trace said *where*, the log said *why*.

That chain only works if each service passes the trace id along. When the gateway calls the orders service, it adds an HTTP header defined by the W3C **Trace Context** standard:

```text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
```

The long middle part is the trace id; the next part is the caller's span id, so the callee knows its parent; `01` at the end means "this trace is being kept". Passing it on is called **context propagation**. If one service drops the header, the trace breaks into unconnected pieces.

### Each signal done well, in plain words

- **Logs** should be **structured**: JSON with named fields like `{"event": "order_created", "order_id": 42}` instead of the sentence "Created order 42". Named fields can be filtered and counted; sentences need fragile pattern matching. Each line carries a **level** (`DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`) and the trace id. Containers write logs to standard output and an agent ships them to a central store. Never log passwords, tokens or card numbers.
- **Metrics** come in a few types. A **counter** only goes up (total requests); you usually look at its rate per second. A **gauge** goes up and down (queue length, memory in use). A histogram stores a distribution. Metrics can be split by **labels** such as `route="/orders/{id}"` and `status="500"`. Every distinct combination of label values is a separate stored series, so a label like `user_id` with 5 million users creates millions of series. That problem is called **high cardinality**, and it can crash the metrics system.
- **Traces** are expensive to keep for every request, so systems use **sampling**: decide up front to keep, say, 10% (**head sampling**), or decide after the request finishes and keep every slow or failed one plus a fraction of the rest (**tail sampling**).

### What to measure: two short checklists

For anything that serves requests, measure **RED**: **R**ate (requests per second), **E**rrors (failed requests per second) and **D**uration (latency distribution). For resources such as CPU, disks, connection pools and queues, measure **USE**: **U**tilization (how busy), **S**aturation (how much work is waiting) and **E**rrors.

### When to wake someone up

Page a human only for what users feel: errors, slowness, downtime. A single pod restarting or CPU at 80% goes to a dashboard, not a phone. The usual yardstick is an **SLO** (service level objective), for example "99.9% of requests succeed over 30 days". The allowed 0.1% of failures is the **error budget**. A **burn-rate alert** fires when that budget is being spent far faster than it should be, for example fast enough to use a month's budget in two days.

### How OpenTelemetry fits

Your code calls the OTel **API** to create spans and metrics. The **SDK** batches and samples them. Ready-made **instrumentation libraries** add spans for web frameworks, HTTP clients and database drivers, including the `traceparent` header, with little or no code. Data is sent in the **OTLP** format to the **Collector**, a separate process that filters, redacts and samples it, then forwards it to whichever storage tools you use (Prometheus for metrics, Tempo or Jaeger for traces, Loki for logs).

### How to spot it in practice

- A dashboard of request rate, error ratio and p95 per route: RED metrics.
- A log line with a `trace_id` field: logs joined to traces.
- A waterfall chart of nested bars: a trace and its spans.
- A `traceparent` header in an HTTP request dump: context propagation.
- A metrics bill or memory usage that exploded after a deploy: probably a new high-cardinality label.

## Core idea

### Monitoring vs observability

**Monitoring** watches for problems you predicted: "alert if CPU is above 90%" or "alert if the error rate is above 1%". **Observability** is broader: being able to answer *new* questions you did not anticipate, such as "why are checkout requests from Android users in Brazil slow since 14:05?", without shipping new code. You need both. Monitoring tells you *that* something is wrong; observability helps you find *why*.

### The three signals

| Signal | What it is | Strengths | Weaknesses | Typical tools |
| --- | --- | --- | --- | --- |
| **Logs** | Discrete event records with a timestamp, level and message (ideally structured fields) | Rich detail, easy to add | Expensive at volume, hard to aggregate if unstructured | Loki, Elasticsearch/OpenSearch, CloudWatch Logs |
| **Metrics** | Numeric measurements aggregated over time, labelled by dimensions | Cheap, fast queries, ideal for dashboards and alerts | Lose per-request detail; label explosion is costly | Prometheus, Grafana Mimir, Datadog, CloudWatch |
| **Traces** | A tree of timed **spans** showing one request's journey across services | Shows where time goes and which call failed | Usually sampled; needs instrumentation in every service | Jaeger, Grafana Tempo, Zipkin, Honeycomb |

**Profiles** (continuous CPU and memory profiling) are increasingly called a fourth signal; OpenTelemetry has been adding profiling support.

### Logs done right

- **Structured logging**: emit JSON (or key=value) with named fields instead of free text. `{"event": "order_created", "order_id": 42, "user_id": 7}` can be filtered and aggregated; `"Created order 42 for user 7"` needs fragile regular expressions.
- **Log levels**: `DEBUG` (developer detail, usually off in production), `INFO` (normal significant events), `WARNING` (unexpected but handled), `ERROR` (an operation failed), `CRITICAL` (the service is in trouble).
- **Context**: every line from a request should carry the same **request id** or **trace id** so you can pull up the full story.
- **Write to stdout**: in containers, the platform collects standard output and ships it (via an agent such as Fluent Bit, Vector or the OpenTelemetry Collector) to a central store. Do not manage log files inside the app.
- **Never log secrets or sensitive personal data** (passwords, tokens, full card numbers). Redact at the source.

### Metrics done right

Metric types (Prometheus naming, which OpenTelemetry maps to):

- **Counter**: a value that only goes up (resets on restart). Example: `http_requests_total`. You almost always look at its **rate** (per second over a window).
- **Gauge**: a value that goes up and down. Example: queue depth, memory in use, active connections.
- **Histogram**: counts observations into **buckets** (for example request durations under 50 ms, 100 ms, 250 ms...). Lets you compute **percentiles** like p95 across many servers.
- **Summary**: computes quantiles on the client; cannot be aggregated across instances, so histograms are usually preferred.

**Labels** (also called attributes or dimensions) split a metric: `http_requests_total{method="GET", route="/orders", status="200"}`. Each unique label combination is a separate **time series** that costs memory. Never use unbounded values such as user ids, emails or full URLs as labels; this **high cardinality** can overload the metrics system.

Two classic checklists for what to measure:

| Method | For | Measure |
| --- | --- | --- |
| **RED** | Request-driven services (APIs) | **R**ate (requests/sec), **E**rrors (failed requests/sec), **D**uration (latency distribution) |
| **USE** | Resources (CPU, disk, connection pools, queues) | **U**tilization (% busy), **S**aturation (queued work), **E**rrors |

Google's SRE book names four **golden signals**: latency, traffic, errors and saturation, which combine the two views.

### Traces done right

A **trace** represents one request end to end. It is made of **spans**; each span is one unit of work (an HTTP handler, a database query, a call to another service) with a name, start time, duration, status and **attributes** (key-value details). Spans have a **parent**, forming a tree. All spans of one trace share a **trace id**; each span has its own **span id**.

For the tree to cross service boundaries, the caller must send the trace context to the callee. This is **context propagation**, standardized by the W3C **Trace Context** spec as an HTTP header:

```text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ver-trace id (32 hex)--------------- parent span id - flags (01 = sampled)
```

```mermaid
sequenceDiagram
  participant C as Client
  participant G as API gateway
  participant O as Orders service
  participant DB as Postgres
  participant P as Payments service
  C->>G: POST /checkout
  Note over G: start trace abc, span 1
  G->>O: "traceparent: abc, span 1"
  Note over O: span 2, parent 1
  O->>DB: INSERT order (span 3)
  O->>P: "traceparent: abc, span 2"
  Note over P: span 4, parent 2
  P-->>O: 200
  O-->>G: 201
  G-->>C: 201
```

Because tracing every request is costly at high volume, systems use **sampling**: **head sampling** decides at the start (keep 10% of traces), **tail sampling** decides after the trace finishes (keep all slow or failed traces plus a fraction of the rest), usually inside the OpenTelemetry Collector.

### Connecting the signals

The power comes from joining them. A latency alert (metric) leads you to a dashboard; an **exemplar** (a sample trace id attached to a histogram bucket) takes you to a slow trace; the trace shows the slow span; the span's trace id finds every log line from that request. To make this work, put the trace id into every log line.

### OpenTelemetry

**OpenTelemetry (OTel)** is a CNCF project that standardizes how telemetry is produced and shipped, independent of vendor:

- **API**: what your code (and libraries) call to create spans, metrics and logs.
- **SDK**: the implementation that batches, samples and exports the data.
- **Instrumentation libraries**: automatic spans and metrics for popular frameworks and clients (Flask, FastAPI, Django, Express, `net/http`, gRPC, database drivers). **Auto-instrumentation** agents can add them with no code changes.
- **OTLP**: the OpenTelemetry Protocol for sending data.
- **Collector**: a separate process that receives telemetry, processes it (batching, filtering, redaction, tail sampling) and exports it to one or more backends.
- **Semantic conventions**: standard attribute names such as `http.request.method`, `http.route`, `http.response.status_code`, `db.system.name`, so dashboards work across languages.

Traces and metrics are stable in the main languages; logs support is stable in the specification and maturing per language, usually by bridging your existing logging library.

```mermaid
flowchart LR
  A["Service A + OTel SDK"] -->|OTLP| COL[OTel Collector]
  B["Service B + OTel SDK"] -->|OTLP| COL
  COL --> T["Traces: Tempo or Jaeger"]
  COL --> M["Metrics: Prometheus or Mimir"]
  COL --> L["Logs: Loki or OpenSearch"]
  T & M & L --> GR[Grafana dashboards and alerts]
```

### Alerting on what matters

Page a human only for **symptoms** users feel (errors, latency, unavailability), not for every cause (one pod restarting, CPU at 80%). Base alerts on **SLOs**: if the target is 99.9% successful requests over 30 days, the **error budget** is 0.1%. **Burn-rate alerts** fire when the budget is being consumed much faster than sustainable (for example, at a rate that would exhaust a month's budget in two days). Every alert should be actionable and link to a **runbook** (step-by-step response notes).

## Example

Python 3.12+. Example 1 needs nothing extra. Example 2 needs `pip install prometheus-client`. Example 3 needs `pip install opentelemetry-sdk`.

### 1. Structured JSON logs with a request id

```python
# logs.py
import json, logging, sys, time, uuid
from contextvars import ContextVar

request_id: ContextVar[str] = ContextVar("request_id", default="-")   # per-request, async-safe

class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(record.created)) + "Z",
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": request_id.get(),
            **getattr(record, "fields", {}),          # structured extras passed by the caller
        }
        return json.dumps(entry)

handler = logging.StreamHandler(sys.stdout)          # containers: log to stdout
handler.setFormatter(JsonFormatter())
log = logging.getLogger("orders")
log.addHandler(handler)
log.setLevel(logging.INFO)

def handle_request(user_id: int, cents: int):
    request_id.set(uuid.uuid4().hex[:8])              # in a web app, middleware sets this
    log.info("order received", extra={"fields": {"user_id": user_id, "cents": cents}})
    if cents <= 0:
        log.warning("rejected order", extra={"fields": {"reason": "non_positive_amount"}})
        return
    log.info("order created", extra={"fields": {"order_id": 1001}})

handle_request(7, 2599)
handle_request(8, 0)
```

```bash
python3 logs.py
```

```text
{"ts": "2026-12-06T10:15:02Z", "level": "INFO", "logger": "orders", "msg": "order received", "request_id": "3f9a1c2e", "user_id": 7, "cents": 2599}
{"ts": "2026-12-06T10:15:02Z", "level": "INFO", "logger": "orders", "msg": "order created", "request_id": "3f9a1c2e", "order_id": 1001}
{"ts": "2026-12-06T10:15:02Z", "level": "INFO", "logger": "orders", "msg": "order received", "request_id": "b07d44e1", "user_id": 8, "cents": 0}
{"ts": "2026-12-06T10:15:02Z", "level": "WARNING", "logger": "orders", "msg": "rejected order", "request_id": "b07d44e1", "reason": "non_positive_amount"}
```

Timestamps and ids will differ. In a log store you can now run queries like "all `WARNING` lines where `reason = non_positive_amount` in the last hour", or pull every line for `request_id = b07d44e1`. Libraries such as `structlog` (Python), `pino` (Node.js) and `log/slog` (Go standard library) do this out of the box.

### 2. RED metrics with Prometheus

```python
# metrics.py
import random, time
from prometheus_client import Counter, Histogram, generate_latest

REQUESTS = Counter("http_requests", "HTTP requests", ["method", "route", "status"])  # exposed as http_requests_total
LATENCY = Histogram("http_request_duration_seconds", "Request latency", ["route"],
                    buckets=[0.05, 0.1, 0.25, 0.5, 1.0])   # choose buckets around your SLO

def fake_request(route: str):
    with LATENCY.labels(route=route).time():                # records elapsed time into a bucket
        time.sleep(random.choice([0.01, 0.02, 0.03, 0.2]))
        status = "500" if random.random() < 0.1 else "200"
    REQUESTS.labels(method="GET", route=route, status=status).inc()   # route template, never the raw URL

random.seed(42)
for _ in range(20):
    fake_request("/orders/{id}")

text = generate_latest().decode()                           # what Prometheus scrapes from /metrics
for line in text.splitlines():
    if line.startswith(("http_requests_total", "http_request_duration_seconds_bucket", "http_request_duration_seconds_count")):
        print(line)
```

```bash
python3 metrics.py
```

```text
http_requests_total{method="GET",route="/orders/{id}",status="200"} 16.0
http_requests_total{method="GET",route="/orders/{id}",status="500"} 4.0
http_request_duration_seconds_bucket{le="0.05",route="/orders/{id}"} 17.0
http_request_duration_seconds_bucket{le="0.1",route="/orders/{id}"} 17.0
http_request_duration_seconds_bucket{le="0.25",route="/orders/{id}"} 20.0
http_request_duration_seconds_bucket{le="0.5",route="/orders/{id}"} 20.0
http_request_duration_seconds_bucket{le="1.0",route="/orders/{id}"} 20.0
http_request_duration_seconds_bucket{le="+Inf",route="/orders/{id}"} 20.0
http_request_duration_seconds_count{route="/orders/{id}"} 20.0
```

The seeded random draws give 17 fast requests, 3 slow ones and 4 errors. Buckets are **cumulative**: each counts requests at or below its limit. In a real service you expose these with `start_http_server(8000)` or your framework's `/metrics` endpoint, and Prometheus queries turn them into RED dashboards:

```text
sum(rate(http_requests_total[5m]))                                         # Rate
sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))   # Error ratio
histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))  # p95 Duration
```

### 3. A trace with nested spans, and the trace id in logs (OpenTelemetry)

```python
# tracing.py
import time
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

exporter = InMemorySpanExporter()     # real apps: OTLPSpanExporter to a Collector, with BatchSpanProcessor
provider = TracerProvider(resource=Resource.create({"service.name": "orders"}))
provider.add_span_processor(SimpleSpanProcessor(exporter))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("orders.checkout")

def query_db():
    with tracer.start_as_current_span("SELECT orders") as span:
        span.set_attribute("db.system.name", "postgresql")   # semantic-convention attribute
        time.sleep(0.03)

def call_payments():
    with tracer.start_as_current_span("POST /charge") as span:
        span.set_attribute("http.request.method", "POST")
        time.sleep(0.12)                                     # the slow part

with tracer.start_as_current_span("POST /checkout") as root:
    root.set_attribute("http.route", "/checkout")
    trace_id = format(root.get_span_context().trace_id, "032x")  # put this in every log line
    print("log:", {"msg": "checkout started", "trace_id": trace_id[:8] + "..."})
    query_db()
    call_payments()

spans = sorted(exporter.get_finished_spans(), key=lambda s: s.start_time)
for s in spans:
    depth = 0 if s.parent is None else 1
    ms = (s.end_time - s.start_time) / 1e6                   # times are in nanoseconds
    print(f"{'  ' * depth}{s.name:<16} {ms:6.0f} ms  same trace: {format(s.context.trace_id, '032x') == trace_id}")
```

```bash
python3 tracing.py
```

```text
log: {'msg': 'checkout started', 'trace_id': '5b8efff7...'}
POST /checkout      150 ms  same trace: True
  SELECT orders        30 ms  same trace: True
  POST /charge       120 ms  same trace: True
```

The trace id and exact milliseconds will vary slightly. The span tree immediately shows that most of the checkout time is spent in the payments call, not the database. In production you would add auto-instrumentation (for example `opentelemetry-instrumentation-fastapi` and `opentelemetry-instrumentation-requests`) so HTTP and database spans, and `traceparent` propagation, happen without manual code.

## Pitfalls

- **Unstructured log messages.** Free text cannot be filtered or aggregated reliably. Log JSON with consistent field names and include the request or trace id in every line.
- **High-cardinality metric labels.** Labels such as `user_id`, `email` or raw URL paths create millions of time series and can take down Prometheus. Use bounded values (route templates like `/orders/{id}`, status classes) and put per-request detail in traces and logs.
- **Averages instead of histograms.** An average hides slow outliers. Record latency in histograms and watch p95/p99.
- **Broken context propagation.** If one service or a message queue drops the `traceparent`, traces split into disconnected fragments. Use instrumentation libraries for every HTTP client, server and queue, and pass trace context in message headers.
- **Logging secrets and personal data.** Tokens, passwords and personal data in logs leak to everyone with log access and may break privacy laws. Redact at the source and add Collector processors as a safety net.
- **Alerting on causes, not symptoms.** Pages for CPU spikes or one restarted pod cause alert fatigue, and people start ignoring real problems. Page on SLO burn rate; send cause-level signals to dashboards or tickets.
- **Logging everything at DEBUG in production.** Cost and noise explode, and the useful lines drown. Default to `INFO`, sample noisy events, and allow temporary per-service level changes.
- **Instrumenting only after an incident.** Without baseline metrics and traces you cannot tell what "normal" looked like. Add RED metrics and tracing when the service is built.

> **Note:** The trace id is the glue. If every log line, span and (via exemplars) metric carries the same trace id, you can jump from an alert to the exact request and the exact line that failed.

## Revision questions

<details>
<summary>Name the three main observability signals and one thing each is best at.</summary>

Metrics: cheap aggregated numbers, best for dashboards and alerting on trends. Logs: detailed records of discrete events, best for understanding exactly what happened in a specific case. Traces: the timed path of one request across services, best for finding where latency or errors originate.

</details>

<details>
<summary>What do RED and USE stand for, and when do you use each?</summary>

RED is Rate, Errors, Duration, used for request-driven services such as APIs. USE is Utilization, Saturation, Errors, used for resources such as CPU, memory, disks, connection pools and queues.

</details>

<details>
<summary>Why are histograms preferred over averages, and over summaries, for latency?</summary>

Averages hide tail latency: a few very slow requests barely move the mean. Histograms keep the distribution so you can compute percentiles like p95 and p99. Unlike summaries, histogram buckets can be summed across many instances before computing a percentile, so you get a correct service-wide p95.

</details>

<details>
<summary>What would happen if you added `user_id` as a label on your request counter for a service with 5 million users?</summary>

Each user creates a separate time series (multiplied by every other label combination), so the metrics backend would have to hold millions of series. Memory and storage costs explode, queries slow down and Prometheus may crash. Keep per-user detail in logs and traces instead.

</details>

<details>
<summary>How does a trace stay connected when a request goes from service A to service B?</summary>

Service A injects the trace context into the outgoing request, normally the W3C `traceparent` header carrying the trace id and A's current span id. Service B extracts it and starts its spans as children of that span with the same trace id. For queues, the same context travels in message headers.

</details>

<details>
<summary>Practical task: write a PromQL query for the 5-minute error ratio of a service whose counter is `http_requests_total` with a `status` label.</summary>

```text
sum(rate(http_requests_total{status=~"5.."}[5m]))
  /
sum(rate(http_requests_total[5m]))
```

A result of `0.002` means 0.2% of requests are failing with server errors.

</details>

## Related

- [[testing-backend]]
- [[system-design]]
- [[message-queues]]
- [[architecture-styles]]
- [[devops/monitoring-alerting]]
- [[devops/logging-stack]]
