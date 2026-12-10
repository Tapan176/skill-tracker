---
title: "OpenTelemetry"
summary: "OpenTelemetry is the vendor-neutral standard for traces, metrics and logs: spans, context propagation, SDKs versus auto-instrumentation, the Collector pipeline, and exporting to Jaeger, Tempo or commercial backends."
parent: monitoring-alerting
order: 30
level: intermediate
tags: [devops, observability, opentelemetry, tracing]
updated: 2026-12-09
sources:
  - https://opentelemetry.io/docs/concepts/
  - https://opentelemetry.io/docs/concepts/signals/traces/
  - https://opentelemetry.io/docs/concepts/context-propagation/
  - https://opentelemetry.io/docs/collector/
  - https://opentelemetry.io/docs/zero-code/
  - https://www.w3.org/TR/trace-context/
---

## TL;DR

**OpenTelemetry** (**OTel**) is a CNCF open standard and set of tools for producing **telemetry**, meaning traces, metrics and logs, from your applications in one consistent format called **OTLP**. A **trace** follows one request across many services as a tree of **spans**, linked by **context propagation** headers. You can instrument by adding the **SDK** to your code or by attaching **auto-instrumentation**, and you send the data to a **Collector** that processes it and exports it to Jaeger, Tempo, Prometheus or any commercial vendor, so you are never locked in to one.

## Explained simply

### The problem, before any jargon

A customer complains that checkout took almost half a second. In a system built from several services, that one click might pass through a frontend, an orders service, a payments service, a database and an outside card company. Each service writes its own logs, on its own machine, with no shared thread connecting them. Finding which hop was slow means opening five log files, guessing which lines belong to this customer's request, and lining up the clocks by hand.

The second problem is about tools. For years every monitoring company shipped its own agent and its own library. Your code ended up full of one vendor's calls, and switching vendors meant rewriting all of it.

**OpenTelemetry** (often shortened to **OTel**) solves both. It is an open standard, plus free libraries and tools, for making your applications describe what they are doing in one common format, and for sending that description to whichever storage and dashboard tool you like. It records data; it does not store or display it.

### The picture to keep in your head

Think of a parcel travelling across the country through several depots.

- At the first depot, someone sticks a **tracking number** on the parcel. In OTel that is the **trace ID**, and the whole journey of one request is a **trace**.
- Every depot scans the parcel and writes down "arrived 10:02, left 10:40". Each of those timed records is a **span**: one operation with a start time and a duration. Each span has its own **span ID** and notes which span handed the work over, its **parent span ID**. Parent links turn the spans into a tree.
- A clerk can add notes such as "fragile, order 812". Those key-value notes are **attributes**. OTel defines standard names for common ones (for example `http.response.status_code`), called **semantic conventions**, so every tool understands them.
- The label must travel *with* the parcel to the next depot. Passing the trace ID along inside each request is **context propagation**. If one depot peels off the label, the journey splits into two unrelated histories.
- The scanners at each depot are the **SDK** (software development kit), the library inside your application that creates and sends spans. In modern depots the scanner is built into the conveyor belt: **auto-instrumentation** adds spans for web requests, database calls and so on without you writing code. In others, a clerk scans by hand: **manual instrumentation**, where you write spans for your own business steps.
- All scans go to a **sorting room**, the **Collector**: a separate program that receives the data, tidies it, and forwards copies to whichever head office wants them. That might be a free tool such as **Jaeger** or **Grafana Tempo**, or a paid vendor. Changing head office means changing the sorting room's address list, not retraining every depot.
- The common envelope format everything uses is **OTLP** (the OpenTelemetry Protocol).

Traces are one of three kinds of data OTel handles, called **signals**. **Metrics** are numbers over time (requests per second, error count, latency distribution). **Logs** are individual timestamped records. OTel's added value for logs is stamping each line with the current trace ID, so you can jump from a slow span straight to its log lines.

### Step by step: one checkout request

A browser asks the frontend for `GET /checkout`.

1. **Frontend receives the request.** No trace exists yet, so the SDK creates a new 32-hex-character trace ID, `4bf92f3577b34da6a3ce929d0e0e4736`, and starts span A, "GET /checkout".
2. **Frontend calls the orders service.** Before sending, the SDK *injects* the context into a request header, using the standard **W3C Trace Context** format:

```text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
```

The parts are: version `00`, the trace ID, the ID of the calling span (`00f067aa0ba902b7`), and flags (`01` means "this trace is being recorded").

3. **Orders receives it.** Its SDK *extracts* the header and starts span B, "POST /orders", with the same trace ID and the frontend's span as its parent.
4. **Orders queries the database** (span C, 25 ms) and **calls payments** (span D, "POST /charge"), again passing the header along.
5. **Payments calls the card company** (span E, 290 ms).
6. **Every span finishes and is sent** to the Collector, which forwards them to the trace backend.
7. **The backend rebuilds the tree** from parent IDs:

| Span | Service | Duration | Parent |
| --- | --- | --- | --- |
| A: GET /checkout | frontend | 420 ms | none |
| B: POST /orders | orders | 380 ms | A |
| C: SELECT stock | postgres | 25 ms | B |
| D: POST /charge | payments | 310 ms | B |
| E: call card gateway | payments | 290 ms | D |

Read down the tree: of 420 ms, 380 ms is in orders, 310 ms of that is in payments, and 290 ms of *that* is waiting for the card gateway. The bottleneck takes seconds to find, and no single service's logs could have shown it.

### Why the Collector sits in the middle

Applications could send data straight to a backend, but a Collector in between lets you switch backends without redeploying apps, keep vendor API keys out of application code, add details such as the Kubernetes pod name, drop noisy data, and batch and retry when a backend is slow. It is configured as **pipelines**: **receivers** take data in, **processors** change it in flight, and **exporters** send it out.

### Why you cannot keep every trace

A busy service can produce millions of traces a day. **Sampling** decides which to keep. **Head sampling** decides at the start (for example, keep 10% of traces); it is cheap but cannot know which requests will fail. **Tail sampling** decides after the trace finishes, so it can keep every error and every slow trace plus a sample of the rest, at the cost of extra work in the Collector. Metrics are not sampled, so error rates should come from metrics, not from counted traces.

### How you will use this

- Start with auto-instrumentation to get web, database and HTTP-client spans in minutes, then add a few manual spans with business attributes such as an order ID.
- Always set `service.name`, or every service shows up as "unknown".
- When a trace is broken into pieces, look for the service, proxy or queue that does not pass the `traceparent` header along.
- Run a Collector between apps and backends, and point exporters at Jaeger, Tempo or a vendor as needed.
- Include trace IDs in logs so you can move from a slow span to its exact log lines.

## Core idea

### Why OpenTelemetry exists

Before OTel every monitoring vendor shipped its own agent and SDK. Switching vendors meant re-instrumenting all your code. OpenTelemetry (formed in 2019 by merging the OpenTracing and OpenCensus projects) separates two things: **how you generate telemetry** (one standard API and SDK) from **where you send it** (any backend). It is the second most active CNCF project after Kubernetes. It is not a backend itself; it stores and shows nothing.

The overview of observability signals is in [[monitoring-alerting]]; the Prometheus-specific side is in [[prometheus-grafana]].

### The three signals

| Signal | Question it answers | Shape |
| --- | --- | --- |
| **Traces** | Where did this one request spend its time, and where did it fail? | Tree of spans per request |
| **Metrics** | How is the system behaving in aggregate over time? | Numbers: counters, gauges, histograms |
| **Logs** | What exactly happened at this moment? | Timestamped records, ideally carrying the current trace ID |

The signals are most powerful when linked: a latency spike in a metric leads you to example traces, and a trace leads you to the logs of the slow span. Status in the project: the traces, metrics and logs specifications are stable, though per-language SDK maturity varies (check the status table for your language at opentelemetry.io/docs/languages/).

### Traces, spans and attributes

A **trace** is the full journey of one request, identified by a 16-byte **trace ID**. It is made of **spans**. A **span** is one timed operation (an HTTP handler, a database query, a call to another service) and carries:

- a **span ID** and the **parent span ID** (which builds the tree),
- a name, start time and duration,
- a **span kind**: `SERVER`, `CLIENT`, `INTERNAL`, `PRODUCER`, `CONSUMER`,
- **attributes**: key-value metadata such as `http.request.method=GET`, `http.response.status_code=200`, `db.system=postgresql`. Names follow the **semantic conventions**, a shared vocabulary so every tool understands them,
- **events** (timestamped notes inside the span, such as exceptions), **links** to other spans, and a **status** (`Unset`, `Ok`, `Error`).

```mermaid
flowchart TB
  A["GET /checkout 420 ms (frontend)"] --> B["POST /orders 380 ms (orders)"]
  B --> C["SELECT stock 25 ms (postgres)"]
  B --> D["POST /charge 310 ms (payments)"]
  D --> E["call card gateway 290 ms"]
```

Reading this tree you can see in seconds that the card gateway is the bottleneck, which no single service's logs would tell you.

### Context propagation

For spans in different services to join one trace, the trace ID must travel with the request. That is **context propagation**. When service A calls service B over HTTP, the SDK **injects** the context into request headers; B's SDK **extracts** it and starts its spans as children.

The default standard is **W3C Trace Context**, a header like:

```text
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             ver  trace-id (32 hex)               parent span-id    flags (01 = sampled)
```

An optional `tracestate` header carries vendor data, and **baggage** (`baggage: userId=42`) carries your own key-values to every downstream service. Message queues work the same way, with the context stored in message headers. Inside a process, the context is held in a context object (thread-local or async-context) so child spans find their parent automatically. If one service in the chain does not propagate, the trace breaks into two separate traces.

```mermaid
sequenceDiagram
  participant U as Browser
  participant F as Frontend
  participant O as Orders
  U->>F: GET /checkout
  Note over F: start span, new trace ID
  F->>O: POST /orders with traceparent header
  Note over O: extract context, child span
  O-->>F: 201 Created
  F-->>U: 200 OK
```

### Metrics and logs in OTel

**Metrics** use instruments: **Counter** (only up), **UpDownCounter**, **Gauge**, **Histogram** (distribution, e.g. latency). Each data point carries attributes like Prometheus labels, and the same cardinality warning applies. Exemplars can attach a trace ID to a metric point so you can jump from a latency bucket to a real trace. OTel metrics can be exported by OTLP or exposed in Prometheus format.

**Logs**: you usually keep your existing logging library (Log4j, Python `logging`, `slog`, pino) and a **log bridge** forwards records through the OTel SDK, adding `trace_id` and `span_id` automatically. The point is correlation, not replacing your logger.

### API, SDK and instrumentation

OTel is split on purpose:

- **API**: the interfaces your code calls (`tracer.start_span`). Safe for libraries to depend on, does nothing without an SDK.
- **SDK**: the implementation: sampling, batching, resources, exporters. You configure it once in the application.
- **Instrumentation libraries**: wrappers for frameworks and clients (Express, Flask, Spring, JDBC, gRPC, `net/http`) that create spans for you.
- **Resource**: attributes describing who emits telemetry: `service.name`, `service.version`, `deployment.environment.name`, `k8s.pod.name`. Always set `service.name`.

There are two ways to instrument:

| | Auto-instrumentation (zero-code) | Manual SDK instrumentation |
| --- | --- | --- |
| How | Attach an agent or wrapper at startup (Java `-javaagent`, Python `opentelemetry-instrument`, Node `--require`, .NET and Go via eBPF or the Kubernetes Operator) | Add the SDK and write spans and metrics in code |
| Effort | Minutes | More work |
| Gives you | Spans for HTTP, DB, messaging and framework calls | Business-level spans and attributes (`order.id`, `cart.items`) |
| Typical use | Start here to get a baseline | Add on top where it matters |

Most teams combine both: auto-instrumentation for plumbing, a few manual spans for business logic. On Kubernetes the **OpenTelemetry Operator** can inject auto-instrumentation into pods through an annotation such as `instrumentation.opentelemetry.io/inject-python: "true"`.

### Sampling

Recording every trace is expensive at scale. **Sampling** decides which traces to keep.

- **Head sampling**: decided at the start of the trace, e.g. `ParentBased(TraceIdRatioBased(0.1))` keeps 10% of traces. Cheap, but cannot know in advance which requests will fail.
- **Tail sampling**: decided after the trace completes, in a Collector (`tail_sampling` processor). Keep all errors and slow traces plus a sample of the rest. It needs all spans of a trace to reach the same Collector, so it requires careful routing.

Metrics are never sampled; derive error rates from metrics, not from sampled traces.

### The Collector

The **OpenTelemetry Collector** is a standalone, vendor-neutral service that receives, processes and exports telemetry. Apps send OTLP to it (default ports `4317` gRPC and `4318` HTTP); it then fans out to backends. Reasons to use it: change backends without redeploying apps, add metadata, drop noisy data, batch and retry, and keep API keys out of applications.

A Collector is configured as **pipelines** built from four component types:

| Component | Role | Examples |
| --- | --- | --- |
| **Receivers** | Get data in | `otlp`, `prometheus`, `filelog`, `hostmetrics`, `kafka` |
| **Processors** | Transform in flight | `batch`, `memory_limiter`, `attributes`, `resource`, `k8sattributes`, `tail_sampling` |
| **Exporters** | Send data out | `otlp`, `otlphttp`, `debug`, `prometheusremotewrite`, `loki`, vendor exporters |
| **Connectors** | Join two pipelines | `spanmetrics` (turn spans into RED metrics) |

Two distributions are common: **core** (minimal) and **contrib** (hundreds of community components). Production setups often run an **agent** Collector per node (DaemonSet) that forwards to a central **gateway** Collector deployment.

```mermaid
flowchart LR
  A1["App with SDK"] -->|"OTLP"| R["Collector: receivers"]
  A2["Auto-instrumented app"] -->|"OTLP"| R
  R --> P["Processors: memory_limiter, batch"]
  P --> E1["Exporter: Tempo or Jaeger"]
  P --> E2["Exporter: Prometheus"]
  P --> E3["Exporter: vendor backend"]
```

### Backends: where does the data go?

OTel gives you data, not storage. Common destinations:

- **Jaeger** (CNCF graduated): open-source trace storage and UI; accepts OTLP natively in v2 (built on the Collector).
- **Grafana Tempo**: cost-effective trace backend using object storage, pairs with Grafana for viewing and linking to logs and metrics.
- **Prometheus** (via OTLP receiver or remote write), **Grafana Mimir** for metrics; **Loki** for logs.
- **Commercial vendors**: Datadog, New Relic, Honeycomb, Dynatrace, Grafana Cloud, Elastic, Splunk, AWS X-Ray and others all ingest OTLP. Switching is changing an exporter endpoint in the Collector.

## Example

Requirements: Docker with Compose and Python 3.10+. We build a small Flask app, run it with auto-instrumentation, send its telemetry through a Collector to Jaeger, then add a manual span. Versions are not pinned; use current releases.

### 1. Jaeger plus a Collector

```yaml
# docker-compose.yml
services:
  jaeger:
    image: jaegertracing/jaeger:latest       # Jaeger v2 accepts OTLP natively
    ports:
      - "16686:16686"                        # Jaeger UI
  collector:
    image: otel/opentelemetry-collector-contrib:latest
    command: ["--config=/etc/otelcol/config.yaml"]
    volumes:
      - ./otel-config.yaml:/etc/otelcol/config.yaml:ro
    ports:
      - "4317:4317"                          # OTLP gRPC
      - "4318:4318"                          # OTLP HTTP
    depends_on: [jaeger]
```

```yaml
# otel-config.yaml
receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
processors:
  memory_limiter:                # protects the Collector from running out of memory
    check_interval: 1s
    limit_mib: 400
  batch: {}                      # group data into larger requests before sending
exporters:
  otlp/jaeger:
    endpoint: jaeger:4317        # send to Jaeger over OTLP gRPC
    tls: { insecure: true }      # fine for a local demo only
  debug:
    verbosity: basic             # also print a summary to the Collector log
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp/jaeger, debug]
```

```bash
docker compose up -d
docker compose logs collector | tail -3
```

Expected output: a log line similar to `Everything is ready. Begin running and processing data.` Open `http://localhost:16686` to see the Jaeger UI, which will be empty for now.

### 2. Auto-instrument a Flask app with zero code changes

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install flask requests opentelemetry-distro opentelemetry-exporter-otlp
opentelemetry-bootstrap -a install      # detects installed libraries and adds matching instrumentation
```

```python
# app.py - note: no OpenTelemetry imports at all
from flask import Flask
import requests

app = Flask(__name__)

@app.route("/checkout")
def checkout():
    # an outgoing HTTP call: auto-instrumentation creates a CLIENT span and propagates context
    r = requests.get("http://localhost:5000/stock")
    return f"stock says {r.text}"

@app.route("/stock")
def stock():
    return "42 in stock"

if __name__ == "__main__":
    app.run(port=5000, threaded=True)     # threaded: the app calls itself, so it needs 2 workers
```

```bash
export OTEL_SERVICE_NAME=shop                        # the Resource service.name
export OTEL_TRACES_EXPORTER=otlp
export OTEL_METRICS_EXPORTER=none                    # keep the demo to traces
export OTEL_LOGS_EXPORTER=none
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
opentelemetry-instrument python app.py &             # wraps the app with the instrumentation
sleep 3
curl localhost:5000/checkout
```

Expected output: `stock says 42 in stock`. In Jaeger (refresh, choose service `shop`, **Find Traces**) you see one trace with about three spans: `GET /checkout` (SERVER), `GET` (CLIENT, the outgoing call), `GET /stock` (SERVER, a child through the `traceparent` header), showing the whole tree even though you wrote no tracing code.

### 3. Add a manual span with business attributes

```python
# app.py - add these lines
from opentelemetry import trace

tracer = trace.get_tracer("shop.checkout")           # name identifies your instrumentation scope

@app.route("/pay")
def pay():
    # becomes a child of the auto-created SERVER span, because context is active
    with tracer.start_as_current_span("charge-card") as span:
        span.set_attribute("order.id", "A-812")      # business-level attribute
        span.set_attribute("order.amount", 49.90)
        try:
            raise ValueError("card declined")        # simulate a failure
        except ValueError as e:
            span.record_exception(e)                 # stored as an event on the span
            span.set_status(trace.Status(trace.StatusCode.ERROR, "declined"))
        return "payment failed", 402
```

```bash
kill %1 && opentelemetry-instrument python app.py &   # restart so the new route loads
sleep 3 && curl -i localhost:5000/pay
```

Expected output: `HTTP/1.1 402 ...` and `payment failed`. In Jaeger, the new trace shows `GET /pay` containing a child `charge-card` span marked with a red error icon, tags `order.id = A-812` and `order.amount = 49.9`, and a log entry with the `ValueError` exception. In Jaeger's search form you can now filter by tag `order.id=A-812` to find that exact request.

## Pitfalls

- **Broken propagation.** A proxy, queue or hand-written HTTP client that drops the `traceparent` header splits traces. Use instrumented clients, forward headers through gateways, and for queues put context in message headers.
- **Forgetting `service.name`.** Unset, spans show up as `unknown_service`. Set `OTEL_SERVICE_NAME` (or the resource) in every service.
- **Sending straight to a vendor from every app.** API keys and endpoints spread across all services, and backend changes need redeploys. Route through a Collector.
- **Unbounded attributes.** Putting user IDs or raw URLs into metric attributes explodes cardinality, just like Prometheus labels. High-cardinality detail belongs on spans and logs, not metrics.
- **Capturing sensitive data.** Instrumentation may record SQL text, URLs with tokens or headers. Review semantic-convention settings, scrub with the Collector `attributes` or `redaction` processor, and never record secrets or personal data.
- **Tracing everything at 100% in production.** Costs and overhead grow with traffic. Apply head sampling, or tail sampling in a gateway Collector (and route all spans of a trace to the same instance).
- **Missing `memory_limiter` and `batch`.** Without them a traffic spike can OOM the Collector, and tiny unbatched sends waste network. Put `memory_limiter` first and `batch` last in processors.
- **Mixing instrumentation conventions across versions.** Semantic conventions evolved (for example `http.method` became `http.request.method`), so dashboards built on old names can break after upgrades. Pin versions and check release notes.

> **Note:** OpenTelemetry does not replace Prometheus or Jaeger. It standardises how data is produced and shipped. You still need a backend to store and query it, and many teams keep Prometheus for metrics while using OTel for traces and logs.

## Revision questions

<details>
<summary>What is the difference between a trace and a span?</summary>

A trace is the whole journey of one request across all services, identified by a trace ID. A span is a single timed operation within that journey (an HTTP handler, a DB query) with a span ID, parent span ID, attributes and status. A trace is a tree of spans.

</details>

<details>
<summary>How does context propagation make a trace span multiple services?</summary>

The calling service's SDK injects the trace context into the outgoing request headers (W3C `traceparent` by default: trace ID, parent span ID and sampling flag). The receiving service's SDK extracts it and creates its spans as children in the same trace. If any hop drops those headers, the trace is split.

</details>

<details>
<summary>When would you use auto-instrumentation versus manual instrumentation?</summary>

Auto-instrumentation gives fast baseline coverage of frameworks, HTTP, databases and messaging without code changes, so start there. Add manual instrumentation with the SDK for business-specific spans and attributes, such as order ID or payment outcome, that no library can know about. Most production systems use both.

</details>

<details>
<summary>What are the four types of components in a Collector pipeline, and why put a Collector between apps and the backend?</summary>

Receivers (input), processors (transform, batch, filter, sample), exporters (output) and connectors (link pipelines, e.g. spans to metrics). A Collector decouples applications from backends, so you can change or add destinations, scrub data, sample, batch, retry and keep credentials centrally without touching or redeploying applications.

</details>

<details>
<summary>What is the difference between head and tail sampling?</summary>

Head sampling decides whether to keep a trace at its start (for example 10% by trace ID), which is cheap but blind to the outcome. Tail sampling waits until the trace is complete and then decides, so it can keep all errors and slow traces. It requires a Collector that sees every span of the trace.

</details>

<details>
<summary>Does OpenTelemetry store or visualise telemetry?</summary>

No. It defines the API, SDKs, the OTLP protocol and the Collector for generating and moving data. You send it to a backend such as Jaeger, Tempo, Prometheus, Loki or a commercial vendor that stores and visualises it.

</details>

## Related

- [[monitoring-alerting]] for the three signals, SLOs and alerting
- [[prometheus-grafana]] for the metrics stack that OTel metrics often feed
- [[logging-stack]] for collecting and searching logs
- [[backend/observability]] for instrumenting application code
- [[sre-incidents]] for using traces during incident investigation
- [[kubernetes-basics]] for running the Collector as a DaemonSet or Deployment
- [[service-mesh]] for meshes that emit traces and metrics for service-to-service calls
