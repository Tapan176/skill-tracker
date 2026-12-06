---
title: "MLOps and deployment"
summary: "How models go from a notebook to a reliable production system: reproducible pipelines, experiment tracking, model registry, deployment patterns, monitoring for data and concept drift, and automated retraining, with MLflow and plain Python examples."
parent: null
order: 120
level: advanced
tags: [mlops]
updated: 2026-12-06
sources:
  - https://mlflow.org/docs/latest/index.html
  - https://mlflow.org/docs/latest/ml/model-registry/
  - https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning
  - https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html
  - https://dvc.org/doc
  - https://docs.evidentlyai.com/
---

## TL;DR

**MLOps** (machine learning operations) is the set of practices that take a model from a notebook to a system that keeps working in production. You make training **reproducible** (versioned code, data and environment), **track experiments** so you know which run produced which model, store approved models in a **model registry**, **deploy** them behind an API or batch job, **monitor** inputs and predictions for **drift**, and **retrain** when performance decays. It is DevOps plus the extra problem that a model's behaviour depends on data, which changes.

## Core idea

### Why models need more than DevOps

In ordinary software, behaviour is defined by code: if the code does not change, behaviour does not change. A machine-learning system's behaviour is defined by **code + data + model weights + configuration**, and the world that generates the data keeps changing. A model that was 92% accurate at launch can silently fall to 80% six months later without a single line of code changing.

A well-known 2015 Google paper, "Hidden Technical Debt in Machine Learning Systems", pointed out that the model code is a small box in a large system of data collection, feature extraction, serving, monitoring and configuration. MLOps is about that surrounding system.

### The ML lifecycle

```mermaid
flowchart LR
  A["Data ingestion and validation"] --> B["Feature engineering"]
  B --> C["Training + experiment tracking"]
  C --> D["Evaluation vs baseline"]
  D --> E["Model registry"]
  E --> F["Deployment"]
  F --> G["Monitoring"]
  G -->|"drift or decay"| H["Retraining trigger"]
  H --> A
```

Each box is a place where things go wrong, so each gets automation and checks.

### Reproducibility: version everything

To reproduce a model you need the exact:

- **Code**: Git commit.
- **Data**: a snapshot or version of the training data. Tools: **DVC** (data version control, stores data in cloud storage and pointers in Git), lakeFS, Delta Lake or Apache Iceberg table versions, or simply immutable dated files in object storage.
- **Environment**: pinned package versions (`requirements.txt` with exact versions, `uv.lock`, or a Docker image).
- **Configuration and randomness**: hyperparameters in a config file and fixed **random seeds**.

### Experiment tracking

An **experiment** is a set of training **runs** for one problem. **Experiment tracking** records, for each run, its **parameters** (inputs such as learning rate), **metrics** (outputs such as validation AUC), **artifacts** (files such as the model, plots, the confusion matrix) and metadata (Git commit, data version, author, time). It replaces "final_model_v3_really_final.pkl" and spreadsheet notes.

**MLflow** is the most widely used open-source option (MLflow 3.x is current as of late 2026); alternatives include Weights & Biases, Neptune, Comet and cloud-native tools in SageMaker, Vertex AI and Azure ML.

### Model registry

A **model registry** is a central catalogue of models that are candidates for or already in production. Each **registered model** (say `churn-model`) has numbered **versions**, each linked to the run that produced it. Instead of copying files around, deployment code asks for "the version tagged `champion`". In MLflow, versions get **aliases** (such as `champion` and `challenger`) and **tags**; the older "stages" (Staging, Production) are deprecated in favour of aliases.

The registry is where governance happens: who approved this version, which data it saw, what its evaluation scores were.

### Deployment patterns

| Pattern | How predictions are made | Latency | Example |
| --- | --- | --- | --- |
| **Batch (offline) inference** | Scheduled job scores many rows, writes results to a table | Minutes to hours | Nightly churn scores for the CRM |
| **Online (real-time) inference** | Model behind an HTTP/gRPC API, one request at a time | Milliseconds | Fraud check at checkout |
| **Streaming inference** | Consumes events from a queue (Kafka), emits predictions | Seconds | Live anomaly detection on sensor data |
| **Edge / on-device** | Model runs on the phone or device | Very low, works offline | Keyboard suggestions |

Online serving with FastAPI and Docker is covered in detail in [[model-serving]].

Safe rollout strategies borrowed from DevOps (see [[devops/deployment-strategies]]):

- **Shadow deployment**: the new model receives real traffic and its predictions are logged but not used. Zero risk; lets you compare against the current model.
- **Canary release**: send a small share of traffic (say 5%) to the new model, watch metrics, then increase.
- **A/B test**: split users randomly between models and compare a business metric with a statistical test (see [[inferential-statistics]]).
- **Rollback**: always keep the previous version ready; with a registry, rolling back means moving an alias back.

### Monitoring and drift

Once deployed, you monitor three layers:

1. **Service health**: latency, throughput, error rate, CPU and memory. Same as any API (see [[backend/observability]]).
2. **Data quality**: missing values, out-of-range values, schema changes, new categories.
3. **Model quality**: the distribution of inputs and predictions, and, when ground-truth labels arrive, real accuracy.

**Drift** means the world has moved away from the training data:

| Type | What changes | Example | How to detect |
| --- | --- | --- | --- |
| **Data drift** (covariate shift) | Input distribution `P(X)` | New marketing campaign brings younger users | Compare feature distributions: PSI, KS test |
| **Prediction drift** | Output distribution | Share of "fraud" predictions doubles | Track prediction rates |
| **Concept drift** | Relationship `P(y given X)` | Fraudsters change tactics; same features, different meaning | Needs labels: falling accuracy on recent data |
| **Label drift** (prior shift) | Class balance `P(y)` | Churn rate rises in a recession | Track label rates as they arrive |

Two common drift statistics:

- **Population Stability Index (PSI)** bins a feature using the training distribution and compares bin proportions: `PSI = sum((actual% - expected%) * ln(actual% / expected%))`. A widely used rule of thumb: below 0.1 is stable, 0.1 to 0.25 is a moderate shift, above 0.25 is a significant shift. Thresholds are conventions, not laws.
- **Kolmogorov-Smirnov (KS) test**: compares two continuous distributions; with large samples it flags even tiny, harmless differences, so look at effect size too.

A key difficulty is **label delay**: you learn whether a loan defaulted months later. Until labels arrive, drift in inputs and predictions is your early-warning proxy. Tools like Evidently, NannyML, WhyLabs and cloud monitoring services automate these reports.

### Retraining and CI/CD for ML

**Retraining** strategies:

- **Scheduled**: retrain weekly or monthly on a recent window of data. Simple and common.
- **Triggered**: retrain when drift or performance metrics cross a threshold.
- **Continuous / online learning**: update with each new batch of data. Powerful but harder to control.

Retraining should run as an automated **pipeline** (orchestrated with tools like Airflow, Prefect, Dagster, Kubeflow Pipelines or cloud equivalents), and a new model should only be promoted if it beats the current **champion** on the same held-out evaluation data.

**CI/CD for ML** extends normal continuous integration (see [[devops/ci-cd-pipelines]]): in addition to unit tests on code, you test data (schema and value checks), test training (it runs on a small sample), and gate deployment on model metrics.

### MLOps maturity

| Level | What it looks like |
| --- | --- |
| 0: Manual | Notebooks, models handed over as files, no monitoring |
| 1: Pipeline automation | Training is a reproducible pipeline; experiments are tracked; models are registered |
| 2: CI/CD automation | Code, data and model changes trigger tests, retraining and gated deployment automatically |

Most teams do not need level 2 on day one. Tracking, a registry and basic monitoring give most of the value.

```mermaid
stateDiagram-v2
  [*] --> Training
  Training --> Candidate: metrics logged
  Candidate --> Rejected: worse than champion
  Candidate --> Challenger: beats champion offline
  Challenger --> Champion: wins shadow or canary
  Champion --> Archived: replaced
  Champion --> Training: drift or decay
  Rejected --> [*]
  Archived --> [*]
```

## Explained simply

Think of a model as a weather forecaster you hired. Training is their education. **Experiment tracking** is keeping their exam papers so you know exactly how they were trained and graded. The **model registry** is the HR file saying which forecaster is currently on air and who is the stand-in.

**Deployment** is putting them on TV (online) or having them write the weekly forecast for the newspaper (batch). **Monitoring** is checking their forecasts against what actually happened. **Drift** is the climate changing: their education was about last decade's weather, and they are slowly getting worse even though they have not changed at all. **Retraining** is sending them on a refresher course with recent data, and only putting them back on air if they now beat the current presenter.

## Example

Examples 1 and 3 need `pip install mlflow scikit-learn pandas` (MLflow 3.x). Example 2 needs only NumPy. Run them from an empty folder: MLflow writes its tracking data locally by default.

### 1. Track experiments and register the best model with MLflow

```python
import mlflow
import mlflow.sklearn
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score

mlflow.set_tracking_uri("sqlite:///mlflow.db")   # local database; a server URL in a team setup
mlflow.set_experiment("churn")                   # created on first use

X, y = make_classification(n_samples=5000, n_features=20, weights=[0.8], random_state=0)
X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)

for n_estimators, max_depth in [(100, 4), (200, 8), (300, None)]:
    with mlflow.start_run():
        params = {"n_estimators": n_estimators, "max_depth": max_depth, "random_state": 0}
        model = RandomForestClassifier(**params).fit(X_tr, y_tr)
        auc = roc_auc_score(y_val, model.predict_proba(X_val)[:, 1])
        mlflow.log_params(params)                # inputs of the run
        mlflow.log_metric("val_auc", auc)        # outputs of the run
        mlflow.sklearn.log_model(model, name="model",          # MLflow 3; 2.x used artifact_path=
                                 registered_model_name="churn-model")  # new registry version
        print(f"depth={max_depth}, trees={n_estimators}: val_auc={auc:.3f}")

# Find the best run and give its model version the 'champion' alias
client = mlflow.MlflowClient()
best = max(client.search_model_versions("name='churn-model'"),
           key=lambda v: client.get_run(v.run_id).data.metrics["val_auc"])
client.set_registered_model_alias("churn-model", "champion", best.version)
print("champion is version", best.version)

champion = mlflow.sklearn.load_model("models:/churn-model@champion")  # what serving code loads
print(champion.predict(X_val[:5]))
```

```text
depth=4, trees=100: val_auc=0.9xx
depth=8, trees=200: val_auc=0.9xx
depth=None, trees=300: val_auc=0.9xx
champion is version N   (whichever run scored best)
[0 0 1 0 0]
```

Exact AUCs and the winning version depend on library versions. Run `mlflow ui --backend-store-uri sqlite:///mlflow.db` and open `http://127.0.0.1:5000` to compare runs side by side. The important line is the last load: serving code refers to `@champion`, so promoting or rolling back a model is just moving the alias, with no code change.

### 2. Detect data drift with the Population Stability Index

```python
import numpy as np

def psi(expected, actual, bins=10):
    # Bin edges from training-data quantiles, so each bin holds ~10% of training rows
    edges = np.quantile(expected, np.linspace(0, 1, bins + 1))
    edges[0], edges[-1] = -np.inf, np.inf            # catch values outside the training range
    e_pct = np.histogram(expected, edges)[0] / len(expected)
    a_pct = np.histogram(actual, edges)[0] / len(actual)
    e_pct = np.clip(e_pct, 1e-6, None)               # avoid log(0) for empty bins
    a_pct = np.clip(a_pct, 1e-6, None)
    return float(np.sum((a_pct - e_pct) * np.log(a_pct / e_pct)))

rng = np.random.default_rng(7)
train_income = rng.normal(50_000, 12_000, 10_000)    # feature at training time
same_month   = rng.normal(50_000, 12_000, 2_000)     # live data, same distribution
later_month  = rng.normal(58_000, 15_000, 2_000)     # live data after the user base changed

for name, live in [("same distribution", same_month), ("shifted", later_month)]:
    score = psi(train_income, live)
    status = "OK" if score < 0.1 else "WATCH" if score < 0.25 else "DRIFT"
    print(f"{name:18s} PSI={score:.3f} -> {status}")
```

```text
same distribution  PSI=0.005 -> OK
shifted            PSI=0.408 -> DRIFT
```

In production you would compute this per feature on a schedule (daily, say) and alert when several important features drift. Drift is a signal to investigate, not proof the model is worse; that needs labels.

### 3. A retraining job with a champion-challenger gate

This is the logic a scheduled pipeline would run: retrain on recent data, compare the challenger with the current champion on the **same** fresh holdout, and promote only if it is clearly better. It reuses the registry from Example 1.

```python
import mlflow
import mlflow.sklearn
from sklearn.datasets import make_classification
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

mlflow.set_tracking_uri("sqlite:///mlflow.db")
mlflow.set_experiment("churn")
client = mlflow.MlflowClient()
MIN_GAIN = 0.005                                     # require a real improvement, not noise

# Pretend this is the last 90 days of labelled data (shifted: different random_state)
X, y = make_classification(n_samples=5000, n_features=20, weights=[0.75], random_state=1)
X_tr, X_hold, y_tr, y_hold = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)

champion = mlflow.sklearn.load_model("models:/churn-model@champion")
champ_auc = roc_auc_score(y_hold, champion.predict_proba(X_hold)[:, 1])

with mlflow.start_run(run_name="scheduled-retrain") as run:
    challenger = RandomForestClassifier(n_estimators=300, max_depth=8, random_state=0).fit(X_tr, y_tr)
    chall_auc = roc_auc_score(y_hold, challenger.predict_proba(X_hold)[:, 1])
    mlflow.log_metrics({"holdout_auc": chall_auc, "champion_holdout_auc": champ_auc})
    info = mlflow.sklearn.log_model(challenger, name="model", registered_model_name="churn-model")

new_version = info.registered_model_version
print(f"champion AUC {champ_auc:.3f} | challenger AUC {chall_auc:.3f}")
if chall_auc >= champ_auc + MIN_GAIN:
    client.set_registered_model_alias("churn-model", "champion", new_version)
    print(f"promoted version {new_version} to champion")
else:
    client.set_registered_model_alias("churn-model", "challenger", new_version)
    print(f"kept champion; version {new_version} saved as challenger")
```

```text
champion AUC 0.5xx | challenger AUC 0.9xx
promoted version 4 to champion
```

Because the new data was generated with a different random relationship between features and label, the old champion is close to random guessing on it (an extreme, simulated concept drift), and the retrained model is promoted. In a real system, promotion would usually go through a shadow or canary phase before taking full traffic, and someone would be notified.

## Pitfalls

- **Training-serving skew.** Features computed one way in the training notebook and another way in the serving code (different units, missing-value handling, time zones). Share one feature-transformation code path, ideally saved inside the model pipeline (for example a scikit-learn `Pipeline`), or use a **feature store**.
- **No record of what produced a model.** Without the Git commit, data version and parameters, you cannot reproduce or debug a model. Log them with every run, automatically.
- **Monitoring only the service, not the model.** A model can return HTTP 200 in 20 ms while being badly wrong. Monitor input distributions, prediction distributions and, when labels arrive, real quality.
- **Alerting on every statistically significant drift.** With large samples, tests flag tiny harmless shifts and teams start ignoring alerts. Use effect-size thresholds (like PSI) on important features and tie alerts to business impact.
- **Retraining blindly on a schedule.** Automatically deploying whatever the retrain produces can ship a worse model (for example after a data pipeline bug). Always gate on a champion-challenger comparison and data validation.
- **Data leakage in time.** Random train/test splits on time-ordered data let the model peek at the future and overstate accuracy. Validate on a later time window than you train on.
- **Overbuilding the platform.** Kubernetes, feature stores and streaming before you have one model in production is wasted effort. Start with tracking, a registry, a simple deployment and basic monitoring.

> **Note:** A model in production is never "done". Plan from day one how you will know it is getting worse (monitoring) and what you will do about it (retraining and rollback).

## Revision questions

<details>
<summary>Why is versioning code alone not enough to reproduce a machine-learning model?</summary>

The model also depends on the exact training data, package versions, hyperparameters and random seeds. Changing any of them can produce a different model, so all must be versioned or logged.

</details>

<details>
<summary>What is the difference between data drift and concept drift?</summary>

Data drift is a change in the input distribution `P(X)`, such as a new customer segment. Concept drift is a change in the relationship between inputs and target `P(y given X)`, such as fraudsters changing tactics; it usually needs labels to detect.

</details>

<details>
<summary>What does a model registry give you that a folder of pickle files does not?</summary>

Named, versioned models linked to the runs, data and metrics that produced them, plus aliases like `champion` so deployment code never changes and rollback is a metadata update. It also gives an audit trail of who approved what.

</details>

<details>
<summary>When would you choose batch inference over an online API?</summary>

When predictions are not needed instantly and can be precomputed, such as nightly churn scores or weekly demand forecasts. Batch is simpler, cheaper and easier to monitor; online is for decisions that must happen during a user request.

</details>

<details>
<summary>What would happen if your retraining pipeline promoted every new model automatically and a data bug filled one feature with zeros?</summary>

The retrained model would learn from corrupted data and could be promoted, degrading production predictions. Data validation checks and a champion-challenger gate on a trusted holdout would catch it.

</details>

<details>
<summary>What is training-serving skew, and how do you prevent it?</summary>

A mismatch between how features are computed at training time and at prediction time, which silently hurts accuracy. Prevent it by sharing one transformation code path, bundling preprocessing with the model, or using a feature store.

</details>

<details>
<summary>Practical task: in Example 2, what PSI do you get if live income is the training income plus 1,000 for everyone, and what does that tell you?</summary>

Run `psi(train_income, train_income + 1000)`. You get a very small value (below 0.01 with this seed), far under 0.1, showing that a small shift relative to the spread (12,000 standard deviation) is not flagged as drift.

</details>

## Related

- [[model-serving]]
- [[model-evaluation]]
- [[deep-learning]]
- [[devops/ci-cd-pipelines]]
- [[devops/monitoring-alerting]]
- [[devops/docker-basics]]
