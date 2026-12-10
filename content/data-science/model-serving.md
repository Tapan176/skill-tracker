---
title: "Serving models as APIs"
summary: "How to put a trained model to work: batch versus online inference, saving a full preprocessing-plus-model pipeline, wrapping it in a FastAPI service with input validation and health checks, packaging it with Docker, and the latency, scaling and versioning basics of production serving."
parent: mlops
order: 10
level: advanced
tags: [mlops, api]
updated: 2026-12-09
sources:
  - https://fastapi.tiangolo.com/
  - https://fastapi.tiangolo.com/advanced/events/
  - https://fastapi.tiangolo.com/deployment/docker/
  - https://docs.pydantic.dev/latest/
  - https://scikit-learn.org/stable/model_persistence.html
  - https://docs.docker.com/get-started/
---

## TL;DR

**Model serving** means making a trained model's predictions available to other systems. With **batch inference**, a scheduled job scores many rows at once and stores the results. With **online inference**, the model sits behind an **HTTP API** and answers one request at a time in milliseconds. The common Python recipe is: save the whole preprocessing-and-model **pipeline** to a file, load it once inside a **FastAPI** app, validate inputs with **Pydantic**, expose `/predict` and `/health` endpoints, and package everything in a **Docker** image so it runs the same everywhere.

## Explained simply

### The problem, before any jargon

You trained a model in a notebook that predicts whether a loan applicant will default. It scores well on your test set. Now the loan team asks: "Great, how do we use it?" The model lives in your notebook's memory. When you close the laptop it is gone, and nobody else's software can talk to it.

**Model serving** is everything between "the model works in my notebook" and "other systems get predictions from it every day". That means saving the model to a file, deciding *when* predictions are made, wrapping the model in something other programs can call, checking the inputs they send, and packaging it so it runs the same on a server as on your laptop. Most failures at this stage are not bugs in the model, but differences between how it was trained and how it is called.

### The picture to keep in your head

Think of the trained model as a chef's recipe, and serving as opening a food business with it.

- **Inference** is cooking with the recipe (making predictions), as opposed to inventing it (training).
- **Batch inference** is a **bakery** that bakes all of tomorrow's bread overnight. A scheduled job scores a whole table of rows at once and stores the answers in a database. If something breaks at 2 a.m., you simply bake again.
- **Online inference** is a **restaurant kitchen** cooking each order as it arrives. The model sits behind an **API** (a web address other programs send requests to) and answers one request in milliseconds, while a customer waits.
- The **pipeline** is the *whole* recipe, including the prep steps: "sift the flour, preheat to 180 degrees". For a model, that means the exact scaling, category encoding and missing-value filling used in training, bundled with the model and saved as one file. If the kitchen improvises the prep steps instead, the dish comes out different. That mismatch is called **training-serving skew**.
- **FastAPI** is the **waiter**. It takes the order, checks it makes sense, passes it to the kitchen and brings back the dish. The checking is done by **Pydantic**, a library that compares incoming data to a typed description (a **schema**): "income must be a positive number; employment must be one of three words". Orders that fail the check are sent back with a clear error and never reach the kitchen.
- The **health check** is the manager asking "is the kitchen open and is the recipe on the counter?" every few seconds. It is a tiny `/health` address that a load balancer polls.
- **Docker** is a **food truck** containing the entire kitchen: the same Python version, the same library versions and the model file. Park it on any cloud and it cooks exactly the same. The truck design is the **image**; a running truck is a **container**.

### Step by step: one loan request through an online service

Assume the pipeline was saved as `model.joblib` and a FastAPI app serves it on port 8000.

1. **Startup.** When the server starts, it loads `model.joblib` from disk into memory **once**. This can take seconds, which is why it must not happen per request. The `/health` endpoint now reports `model_loaded: true`, and the load balancer starts sending traffic.
2. **A request arrives.** The loan website sends a POST to `/predict` with JSON: `{"income": 22000, "loan_amount": 18000, "employment": "unemployed"}`.
3. **Validation.** Pydantic checks it: income is a number greater than 0, loan amount likewise, employment is one of `salaried`, `self_employed`, `unemployed`. All good.
4. **Shape the input.** The app turns the JSON into a one-row table with the **same column names** used in training.
5. **Predict.** The saved pipeline scales the two numbers using the averages it learned in training, encodes `unemployed` the same way as in training, and the model outputs a probability of default, say 0.93.
6. **Decide and reply.** The app applies a business rule (0.5 or more means "review"), and returns `{"default_prob": 0.93, "decision": "review", "model_version": "1.0.0"}` with status 200. Including the version means any answer can later be traced to the exact model that produced it.
7. **A bad request.** Another caller sends `{"income": -5, "loan_amount": 18000, "employment": "student"}`. Pydantic rejects it at step 3 with status **422** and a list naming both bad fields. The model is never called, so it cannot produce a silent nonsense answer.

| Step | Where | Result |
| --- | --- | --- |
| Load model | server startup | model in memory |
| Validate | Pydantic | pass, or 422 with reasons |
| Preprocess | saved pipeline | same transforms as training |
| Predict | model | probability 0.93 |
| Respond | FastAPI | JSON with score, decision, version |

The batch version of the same model is just a script: load the pipeline, read tonight's applicants from a table, call `predict_proba` on all of them at once, write the scores back. Run it on a schedule and that *is* a serving system.

### Which one do you need?

Use **batch unless the prediction must happen during a live interaction**, or its inputs only exist at that moment (the contents of a basket at checkout). Batch is simpler, cheaper and easier to debug: no always-on server, no millisecond deadline. Online serving is needed for fraud checks at checkout, search ranking, or recommendations on page load. Many systems mix both: heavy work precomputed in batch, a fast online step on top.

### What keeps an online service healthy

- **Speed is measured in percentiles.** **p50** is the response time half of requests beat; **p99** is the time 99% beat. Users feel the slow tail, so watch p99, not the average.
- **More traffic means more copies.** You run several identical containers (**replicas**) behind a **load balancer** that spreads requests among them, and add more when CPU or request rate rises.
- **Do not block the waiter.** In FastAPI, write the predict function with plain `def` (not `async def`) when the model does heavy CPU work, so it runs in a pool of threads and other requests are not stuck behind it.
- **Pin library versions.** A model file saved with one scikit-learn version may fail or behave differently under another. The Docker image locks them in.
- **Only load model files you trust.** The common `pickle`/`joblib` format can run code when loaded.

### How you will use this

- Deciding between a nightly scoring job and a live API for a new model: ask "is the prediction needed while someone waits?"
- Saving a model: save the fitted pipeline (preprocessing plus model), never just the estimator.
- Writing an API: one schema per request, load at startup, `/predict`, `/health`, and the model version in every response.
- Packaging: a Dockerfile that installs pinned requirements, copies the app and model, and runs as a non-root user.
- Debugging odd live predictions: first compare serving inputs and library versions with training before blaming the model.

## Core idea

### Batch versus online inference

**Inference** is using a trained model to make predictions (as opposed to training it). The first design decision is *when* predictions are needed.

| | **Batch (offline)** | **Online (real-time)** |
| --- | --- | --- |
| Trigger | Schedule (nightly, hourly) | A user or system request |
| Input | A table or files of many rows | One row (or a small batch) per request |
| Output | Written to a database table or file | Returned in the HTTP response |
| Latency need | Minutes to hours is fine | Usually under 100 to 300 ms |
| Infrastructure | A script plus a scheduler (cron, Airflow) | An always-on web service, load balancer, autoscaling |
| Failure impact | Rerun the job | Users see errors immediately |
| Examples | Churn scores for tomorrow's call list, weekly demand forecast | Fraud check at checkout, search ranking, recommendations on page load |

Rule of thumb: **use batch unless you need the prediction during a live interaction**, or the inputs only exist at request time (the basket contents at checkout). Batch is simpler, cheaper and easier to debug. A hybrid is common: precompute heavy features in batch, then do a fast online prediction.

There is also **streaming inference** (consume events from a queue such as Kafka and emit predictions continuously) and **edge inference** (run on the device), covered briefly in [[mlops]].

### Save the whole pipeline, not just the model

A model alone is useless without the exact preprocessing used in training: scaling, encoding categories, filling missing values. If serving code reimplements those steps, small differences cause **training-serving skew**, where the live model sees inputs it was never trained on.

The fix is to bundle preprocessing with the model, for example a scikit-learn `Pipeline` containing a `ColumnTransformer` and the estimator, and save that single object. Formats:

| Format | For | Notes |
| --- | --- | --- |
| `joblib` / `pickle` | scikit-learn, any Python object | Simple; must load with compatible library versions; **never load untrusted files** (unpickling can run code) |
| `skops` | scikit-learn | Safer, inspectable alternative to pickle |
| PyTorch `state_dict` (`.pt`) | PyTorch | Rebuild the class, then load weights |
| **ONNX** | Many frameworks | Framework-neutral; fast runtime (ONNX Runtime); good for cross-language serving |
| MLflow model | Any flavour | Bundles model, environment and a standard `predict` interface |

### Anatomy of a model API

An online model service is a small web application. **FastAPI** is the most popular Python choice: it is fast, uses Python type hints, validates requests with **Pydantic** (a library that checks data against typed schemas), and generates interactive **OpenAPI** documentation at `/docs` automatically.

Key pieces:

- **Request schema**: a Pydantic model defining required fields, types and allowed ranges. Invalid requests are rejected with HTTP **422** before reaching the model.
- **Model loading at startup**: load the model once when the server starts (FastAPI's **lifespan** handler), never inside each request, because loading can take seconds.
- **`/predict` endpoint**: converts validated input to the model's format, predicts, returns JSON.
- **`/health` endpoint**: lets a load balancer or Kubernetes check the service is alive and the model is loaded.
- **Version information**: return the model version with each prediction so you can trace any answer to a model.
- **ASGI server**: FastAPI apps run on **Uvicorn** (an ASGI server, the standard Python interface for async web apps). The `fastapi run` command, available with `pip install "fastapi[standard]"`, starts Uvicorn in production mode.

```mermaid
sequenceDiagram
  participant C as Client
  participant LB as Load balancer
  participant API as FastAPI
  participant M as Model in memory
  C->>LB: POST /predict JSON
  LB->>API: forward request
  API->>API: Pydantic validation
  alt invalid input
    API-->>C: 422 with error details
  else valid input
    API->>M: predict_proba(features)
    M-->>API: probability
    API-->>C: 200 JSON with score and version
  end
```

### Sync vs async endpoints

In FastAPI, an endpoint declared with plain `def` runs in a **thread pool**, so a slow, CPU-heavy `model.predict` does not block other requests. An `async def` endpoint runs on the **event loop**; calling a CPU-heavy model directly inside it blocks every other request on that worker. For typical scikit-learn or PyTorch CPU inference, use plain `def` endpoints, and run several worker processes (`--workers`) to use multiple CPU cores.

### Packaging with Docker

A **container** bundles your code, the Python version, pinned libraries and the model file into one **image** that runs identically on a laptop, a CI server or the cloud (see [[devops/docker-basics]]). A **Dockerfile** is the recipe for the image. Good practice for model images:

- Start from a slim official base, such as `python:3.12-slim`.
- Copy `requirements.txt` and install dependencies **before** copying code, so Docker's layer cache skips reinstalling when only code changes.
- Pin exact versions, especially of the library the model was trained with.
- Run as a non-root user; expose one port; define a health check.
- Keep large models out of Git: download them from a registry or object storage at build or start time.

### Production concerns

```mermaid
flowchart LR
  R["Model registry"] -->|"pull version"| B["Docker build"]
  B --> I["Image in registry"]
  I --> D1["Replica 1"]
  I --> D2["Replica 2"]
  LB["Load balancer"] --> D1
  LB --> D2
  D1 --> MON["Logs and metrics"]
  D2 --> MON
```

- **Latency**: measure p50, p95 and p99 (the 50th, 95th and 99th percentile response times). Users feel the tail, so watch p99.
- **Throughput and scaling**: run more **replicas** behind a load balancer; autoscale on CPU or request rate (Kubernetes, AWS ECS, Google Cloud Run, Azure Container Apps).
- **Micro-batching**: for GPU models, grouping several concurrent requests into one forward pass greatly improves throughput. Dedicated **model servers** do this for you: NVIDIA Triton, TorchServe, BentoML, Ray Serve, KServe, and for LLMs vLLM or Hugging Face TGI.
- **Versioning**: put the model version in the URL (`/v1/predict`) or response, and deploy new versions with canary or shadow traffic.
- **Logging**: log inputs (minus personal data), predictions, model version and latency; these logs feed drift monitoring and future training data.
- **Security**: require authentication, enforce input size limits, and rate-limit public endpoints (see [[backend/api-security]]).

## Example

A loan-default model served three ways. Requires Python 3.10+ and `pip install scikit-learn pandas joblib "fastapi[standard]"`; Example 3 also needs Docker.

### 1. Train, save the full pipeline, and run batch inference

```python
# train_and_batch.py
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

rng = np.random.default_rng(0)
n = 2000
df = pd.DataFrame({
    "income": rng.normal(50_000, 15_000, n).clip(5_000),
    "loan_amount": rng.normal(15_000, 6_000, n).clip(1_000),
    "employment": rng.choice(["salaried", "self_employed", "unemployed"], n, p=[0.7, 0.2, 0.1]),
})
risk = df.loan_amount / df.income + (df.employment == "unemployed") * 0.5
df["default"] = (risk + rng.normal(0, 0.1, n) > 0.55).astype(int)   # synthetic label

pipe = Pipeline([
    ("prep", ColumnTransformer([
        ("num", StandardScaler(), ["income", "loan_amount"]),
        ("cat", OneHotEncoder(handle_unknown="ignore"), ["employment"]),  # unseen category -> zeros
    ])),
    ("clf", LogisticRegression(max_iter=1000)),
])
pipe.fit(df.drop(columns="default"), df["default"])
joblib.dump(pipe, "model.joblib")                    # preprocessing + model in one file
print("saved model.joblib")

# ---- batch inference: score a whole table, write results ----
new_customers = pd.DataFrame({
    "income": [80_000, 22_000, 45_000],
    "loan_amount": [10_000, 18_000, 30_000],
    "employment": ["salaried", "unemployed", "self_employed"],
})
model = joblib.load("model.joblib")
new_customers["default_prob"] = model.predict_proba(new_customers)[:, 1].round(3)
new_customers.to_csv("scores.csv", index=False)      # in production: a database table
print(new_customers)
```

```text
saved model.joblib
   income  loan_amount     employment  default_prob
0   80000        10000       salaried         0.0xx
1   22000        18000     unemployed         0.9xx
2   45000        30000  self_employed         0.9xx
```

Exact probabilities depend on library versions, but the ordering is stable: a well-paid salaried borrower with a small loan is low risk; an unemployed borrower with a large loan relative to income is high risk. Scheduled nightly, this script *is* a batch serving system.

### 2. Online inference with FastAPI

```python
# app.py
from contextlib import asynccontextmanager
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

MODEL_VERSION = "1.0.0"
state = {}                                           # holds the loaded model

@asynccontextmanager
async def lifespan(app: FastAPI):
    state["model"] = joblib.load("model.joblib")    # load ONCE at startup
    yield                                            # app serves requests here
    state.clear()                                    # runs at shutdown

app = FastAPI(title="Loan default model", lifespan=lifespan)

class Applicant(BaseModel):
    income: float = Field(gt=0, le=10_000_000)       # validation: must be positive
    loan_amount: float = Field(gt=0, le=5_000_000)
    employment: Literal["salaried", "self_employed", "unemployed"]

class Prediction(BaseModel):
    default_prob: float
    decision: Literal["approve", "review"]
    model_version: str

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": "model" in state, "model_version": MODEL_VERSION}

@app.post("/predict", response_model=Prediction)
def predict(applicant: Applicant):                   # plain def: runs in a thread pool
    X = pd.DataFrame([applicant.model_dump()])       # same column names as in training
    prob = float(state["model"].predict_proba(X)[0, 1])
    return Prediction(default_prob=round(prob, 3),
                      decision="review" if prob >= 0.5 else "approve",
                      model_version=MODEL_VERSION)

@app.post("/predict/batch", response_model=list[Prediction])
def predict_batch(applicants: list[Applicant]):      # small batches in one call: fewer round trips
    X = pd.DataFrame([a.model_dump() for a in applicants])
    probs = state["model"].predict_proba(X)[:, 1]
    return [Prediction(default_prob=round(float(p), 3),
                       decision="review" if p >= 0.5 else "approve",
                       model_version=MODEL_VERSION) for p in probs]
```

Run it and call it:

```bash
fastapi run app.py --port 8000          # or: uvicorn app:app --host 0.0.0.0 --port 8000

# in another terminal
curl -s localhost:8000/health
curl -s -X POST localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"income": 22000, "loan_amount": 18000, "employment": "unemployed"}'
curl -s -X POST localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"income": -5, "loan_amount": 18000, "employment": "student"}'
```

```text
{"status":"ok","model_loaded":true,"model_version":"1.0.0"}
{"default_prob":0.9xx,"decision":"review","model_version":"1.0.0"}
{"detail":[{"type":"greater_than","loc":["body","income"],"msg":"Input should be greater than 0",...},
           {"type":"literal_error","loc":["body","employment"],"msg":"Input should be 'salaried', 'self_employed' or 'unemployed'",...}]}
```

The third call never reaches the model: Pydantic rejects it with status 422 and says exactly which fields are wrong. Open `http://localhost:8000/docs` for interactive documentation generated from the schemas. You can also test without a server using FastAPI's `TestClient` inside a `with TestClient(app) as client:` block (the `with` makes the lifespan load the model) in [[python/testing-pytest]].

### 3. Package the service with Docker

```text
project/
  app.py
  model.joblib
  requirements.txt
  Dockerfile
```

```text
# requirements.txt: pin the versions you trained with (check with: pip freeze)
fastapi[standard]==0.1xx.x
scikit-learn==1.x.x
pandas==2.x.x
joblib==1.x.x
```

Replace the `x` placeholders with the exact versions from your training environment; a model pickled with one scikit-learn version may fail or misbehave under another.

```dockerfile
FROM python:3.12-slim

WORKDIR /app
# Install dependencies first so this layer is cached when only code changes
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py model.joblib ./

# Do not run as root inside the container
RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
# 2 worker processes to use 2 CPU cores; tune to the container's CPU limit
CMD ["fastapi", "run", "app.py", "--port", "8000", "--workers", "2"]
```

```bash
docker build -t loan-model:1.0.0 .
docker run --rm -d -p 8000:8000 --name loan-model loan-model:1.0.0
curl -s localhost:8000/health
docker logs loan-model | tail -n 3      # startup logs from Uvicorn
docker stop loan-model
```

```text
{"status":"ok","model_loaded":true,"model_version":"1.0.0"}
INFO:     Started parent process [1]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

Log lines vary slightly between FastAPI and Uvicorn versions. Tag the image with the model version (`loan-model:1.0.0`) so every running container can be traced to an exact model; the same image can now run on any container platform (Cloud Run, ECS, Kubernetes).

## Pitfalls

- **Loading the model inside the request handler.** Every request then pays seconds of disk I/O. Load once at startup with the lifespan handler and keep it in memory.
- **Reimplementing preprocessing in the API.** Hand-written scaling or encoding drifts from training. Save the fitted pipeline and call it on the raw input columns.
- **Version mismatch between training and serving.** A pickle made with one scikit-learn version may fail or warn under another. Pin exact versions in `requirements.txt` and build the image from them.
- **CPU-heavy work in `async def` endpoints.** It blocks the event loop and stalls all concurrent requests. Use plain `def` for model calls, or offload to a thread or process pool.
- **No input validation.** Without schemas, a missing field or a string where a number belongs produces a 500 error or, worse, a silent wrong prediction. Define strict Pydantic models with ranges and allowed values.
- **Loading untrusted pickles.** Unpickling can execute arbitrary code. Only load model files you produced, from a trusted registry, or use safer formats (skops, ONNX, safetensors).
- **Choosing online serving when batch would do.** An always-on API needs scaling, on-call and latency budgets. If predictions can be computed ahead of time, a scheduled batch job is cheaper and more reliable.
- **Missing health checks and version info.** Without `/health`, orchestrators cannot restart a broken container; without a version in responses, you cannot trace a bad prediction to a model.

> **Note:** Serve the exact artifact you evaluated: the same fitted pipeline file, the same library versions, inside a versioned container. Most serving bugs are differences between training and serving, not bugs in the model.

## Revision questions

<details>
<summary>What are the main differences between batch and online inference, and when would you pick each?</summary>

Batch scores many rows on a schedule and stores results; online answers individual requests in real time through an API. Pick batch when predictions can be precomputed (nightly scores), and online when the prediction is needed during a live interaction or depends on request-time inputs.

</details>

<details>
<summary>Why save a scikit-learn `Pipeline` rather than just the fitted estimator?</summary>

The pipeline contains the fitted preprocessing (scaling, encoding, imputation) together with the model, so serving applies exactly the training-time transformations. Saving only the estimator forces you to reimplement preprocessing, which causes training-serving skew.

</details>

<details>
<summary>What happens in FastAPI when a request fails Pydantic validation?</summary>

FastAPI returns HTTP 422 Unprocessable Entity with a JSON list of errors naming each invalid field and the reason, and the endpoint function (and model) is never called.

</details>

<details>
<summary>Why load the model in the lifespan handler instead of at the top of each request?</summary>

Loading from disk is slow and memory-hungry; doing it per request adds large latency and wastes resources. The lifespan handler loads it once when the server starts and keeps it in memory for all requests.

</details>

<details>
<summary>What would happen if you called a slow CPU-bound `model.predict` inside an `async def` endpoint under load?</summary>

It would block the event loop of that worker, so no other request on that worker could be processed until it finished, and latency for everyone would spike. Use a plain `def` endpoint (thread pool), more worker processes, or offload the work.

</details>

<details>
<summary>Why copy `requirements.txt` and install dependencies before copying the application code in a Dockerfile?</summary>

Docker caches each layer. Installing dependencies in an earlier layer means that changing only `app.py` reuses the cached install layer, making rebuilds fast.

</details>

<details>
<summary>Practical task: add an endpoint to the FastAPI app that returns the model's expected input fields.</summary>

Add `@app.get("/schema")` returning `Applicant.model_json_schema()`. Clients can then see field names, types and allowed values; FastAPI's `/openapi.json` already includes this, but a dedicated endpoint is handy for simple clients.

</details>

## Related

- [[mlops]]
- [[model-evaluation]]
- [[scikit-learn]]
- [[devops/docker-basics]]
- [[python/web-frameworks]]
- [[backend/rest-api-design]]
