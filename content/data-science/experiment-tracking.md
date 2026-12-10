---
title: "Experiment tracking and data versioning"
summary: "How to record every training run so results are reproducible: parameters, metrics and artifacts in MLflow, the MLflow model registry, Weights & Biases, DVC for data and pipelines, and a reproducibility checklist."
parent: mlops
order: 20
level: intermediate
tags: [data-science, mlops, mlflow, dvc, reproducibility]
updated: 2026-12-09
sources:
  - https://mlflow.org/docs/latest/ml/tracking/
  - https://mlflow.org/docs/latest/ml/model-registry/
  - https://docs.wandb.ai/
  - https://dvc.org/doc
---

## TL;DR

**Experiment tracking** means automatically recording, for every training run, the code version, data version, parameters, metrics and output files, so you can compare runs and reproduce the best one months later. **MLflow** and **Weights & Biases** log runs and manage models; **DVC** versions large data files and defines reproducible pipelines on top of Git. Without this you end up with `model_final_v3_really_final.pkl` and no idea how it was made.

## Explained simply

### The problem, before any jargon

Training a machine learning model is trial and error. You try a few algorithms, tweak settings, clean the data a little differently, and train again. After a week you have forty attempts and a folder of files called `model_final.pkl`, `model_final_v2.pkl` and `model_final_v3_really_final.pkl`. Then your manager asks: "The model that scored 0.91 last Tuesday, can you rebuild it?" You cannot. You do not remember which settings it used, the data file has been overwritten since, and a library was upgraded.

**Experiment tracking** is the habit, and the tooling, of automatically writing down everything about every attempt so that you can compare attempts and rebuild any of them later. **Data versioning** does the same for the data, which is usually too large to keep in Git.

### The picture to keep in your head

Think of a chef developing a new sauce, keeping a lab notebook.

- Each pot cooked is a **run**: one execution of your training code.
- The notebook chapter "tomato sauce" is an **experiment**: a named group of related runs, such as "churn-model".
- The amounts the chef chose (two cloves of garlic, 20 minutes) are **parameters** (params): the inputs you pick before training, like learning rate or tree depth. Logged once per run.
- The tasting score is a **metric**: a number measuring the result, such as validation accuracy. You can log it many times per run (after every training round) to draw a curve.
- The photo of the dish is an **artifact**: a file the run produced, such as the trained model or a plot.
- Sticky notes like "supplier: market B" are **tags**: free-form labels such as the Git commit or dataset name.
- The restaurant menu is the **model registry**: of all the recipes, which one is served tonight. Each recipe saved to the menu gets a numbered **version**, and a label like "house special" is an **alias** (for example `champion`). Changing the special means moving the label, not reprinting the kitchen's instructions.
- The pantry log is **DVC** (Data Version Control): it does not store the tomatoes in the notebook. It records which delivery (identified by a **hash**, a fingerprint computed from the file's content) was used and where the stock is kept.

**MLflow** and **Weights & Biases (W&B)** are the notebooks: tools that record runs and show them side by side in a web page.

### Step by step: a four-run sweep and a promotion

You are fitting a Ridge regression (a linear model with a setting called `alpha` that controls how strongly it is simplified) on a small diabetes dataset, and want the best `alpha`.

1. Pick where runs are stored, called the **tracking URI**. For a solo project, a local database file `sqlite:///mlflow.db` is enough.
2. Name the experiment: `diabetes-ridge`.
3. For each `alpha` in 0.01, 0.1, 1.0 and 10.0, open a run, log `alpha` as a param, tag the dataset name, train with 5-fold cross-validation, and log the average R squared score (1.0 is perfect, 0 is no better than guessing the mean) as the metric `cv_r2_mean`.
4. Ask the tracker for all runs sorted by that metric:

| Run name | alpha (param) | cv_r2_mean (metric) |
| --- | --- | --- |
| ridge-alpha-0.01 | 0.01 | 0.4814 |
| ridge-alpha-0.1 | 0.1 | 0.4799 |
| ridge-alpha-1.0 | 1.0 | 0.4102 |
| ridge-alpha-10.0 | 10.0 | 0.1384 |

5. Read it. Smaller `alpha` is better, and the best is the smallest value tried, which hints you should try even smaller values next. You did not have to remember anything: the table is rebuilt from the log.
6. Register the chosen model in the registry as `diabetes-ridge`. Say this produces versions 1 and 2.
7. Point the alias at version 2: `champion -> 2`. The serving code loads `models:/diabetes-ridge@champion` and never mentions a version number.
8. Version 2 misbehaves in production. Move the alias back: `champion -> 1`. That is the whole rollback. No code change, no redeploy of the serving code.

### Why the data needs its own versioning

Git is excellent for code but chokes on gigabytes. DVC solves this by keeping the real file in a **cache** and in **remote storage** (S3, Google Cloud Storage, a shared disk), and putting only a tiny **pointer file** in Git, such as `data.csv.dvc`, which holds the file's hash.

A tiny case: `data.csv` has a header and 3 rows (4 lines). You run `dvc add data.csv` and commit the pointer as "data v1". Later a row is added (5 lines), you `dvc add` and commit "data v2". Now `git checkout` of the first commit followed by `dvc checkout` puts the 4-line file back on disk. Every Git commit now names an exact data version.

DVC also runs **pipelines**: you declare stages with their code, data and parameter inputs, and `dvc repro` re-runs only the stages whose inputs changed, like the build tool `make`. Change `alpha` in `params.yaml` and the training stage re-runs; change nothing and it prints that it skipped.

### What "reproducible" actually requires

To rebuild a result, everything that affects it must be pinned:

- **Code**: the Git commit hash, logged as a tag.
- **Data**: a DVC hash, table snapshot or dated immutable file.
- **Environment**: locked dependencies (a lock file) or a Docker image digest.
- **Configuration**: all settings in one config file, not scattered through the code.
- **Randomness**: fixed **random seeds** (the starting value for random number generators), so a rerun gives the same split and the same initial weights.
- **Artifacts and metrics**: the model file and the exact scores, stored with the run.

Miss any one and two "identical" runs can give different numbers with no way to explain why.

### When you will meet this

- You find yourself naming files `final_v3`: start logging runs instead.
- A colleague asks "which data was this trained on?": log the data hash as a tag on every run.
- You pick the best of many runs: choose on validation or cross-validation scores, not on the test set, or the winning score will be too optimistic.
- A model needs promoting or rolling back in production: move a registry alias rather than editing deployment code.
- A dataset is too big for Git: put it under DVC and commit only the pointer.
- More than one person trains models: log to a shared tracking server, not a folder on one laptop.

## Core idea

### Why track experiments

Machine learning is empirical: you try many combinations of features, algorithms and hyperparameters. After a week you have dozens of runs, and the questions start. Which run gave the 0.91 AUC? What learning rate was it? Which version of the data? Did I change the preprocessing between runs? Notebook cells and filenames cannot answer these.

A tracking system gives you:

- **Comparison**: sort and plot runs side by side.
- **Reproducibility**: rebuild a model exactly, including after a colleague leaves.
- **Auditability**: show which data and code produced the model now in production.
- **Collaboration**: a shared place for the team's results instead of private notebooks.

### The vocabulary

- **Run**: one execution of your training code.
- **Experiment**: a named group of related runs (for example "churn-model").
- **Parameters** (params): the inputs you choose, such as learning rate or tree depth. Logged once per run.
- **Metrics**: numbers measuring results, such as validation accuracy. Can be logged many times per run (per epoch) to draw curves.
- **Artifacts**: files a run produces: the trained model, plots, a confusion matrix image, sample predictions.
- **Tags / metadata**: free-form labels, such as the Git commit, dataset name or author.

```mermaid
flowchart LR
  A["Code + config"] --> B["Training run"]
  C["Data version"] --> B
  B --> D["Params and metrics"]
  B --> E["Artifacts<br/>model, plots"]
  D --> F["Tracking server<br/>compare runs"]
  E --> F
  F --> G["Model registry"]
```

### MLflow tracking

**MLflow** is the most widely used open-source platform for this (version 3.x is current as of December 2026; the examples were tested on 3.18). Its **tracking** component has a few pieces:

- A **tracking URI** says where runs are stored: a local folder, a SQL database such as `sqlite:///mlflow.db`, or a remote tracking server shared by the team (`http://mlflow.mycompany.com`). For new projects a SQL backend is recommended over plain files.
- `mlflow.set_experiment(name)` selects the experiment (creating it if needed).
- `with mlflow.start_run():` opens a run; inside it, `log_param`, `log_metric`, `log_artifact`, `set_tag` and `log_model` record things.
- `mlflow.<flavor>.autolog()` (for scikit-learn, XGBoost, PyTorch Lightning and others) logs parameters, metrics and the model automatically with one line.
- `mlflow ui` starts a web interface for comparing runs, and `mlflow.search_runs()` returns runs as a pandas DataFrame (see [[pandas-dataframes]]).

### The model registry

The **model registry** is a catalogue that turns "a file produced by run 7" into a managed model. A **registered model** (such as `churn-model`) has numbered **versions**; each version points back to the run and artifact that produced it. Deployment code loads a model by name and **alias**:

```text
models:/churn-model@champion
```

An **alias** is a movable named pointer ("champion", "challenger") to one version, so promoting a model or rolling back means moving the alias, with no code change. The older **stages** (Staging, Production, Archived) are deprecated in MLflow 3 in favour of aliases and tags. Tags on versions can hold review status (`validated_by`). The registry works hand in hand with deployment and monitoring; see [[mlops]] and [[model-serving]].

### Weights & Biases and others

**Weights & Biases (W&B)**, plus Neptune, Comet and cloud services like SageMaker Experiments, Vertex AI Experiments and Azure ML, are hosted alternatives. W&B is popular in deep learning for live training curves, system metrics (GPU usage), image and table logging, and **sweeps** (automated hyperparameter search). The API is similar in spirit:

```python
import wandb

run = wandb.init(project="demo", config={"lr": 0.01, "epochs": 3})  # config = params
for epoch in range(run.config.epochs):
    wandb.log({"epoch": epoch, "loss": 1 / (epoch + 1)})            # metric per step
run.finish()
```

Choosing between them: MLflow is open source and easy to self-host and covers the registry and model packaging; W&B has a polished hosted UI and collaboration features. The principle matters more than the tool. Whatever you choose, log to a shared server, not just your laptop.

### Data versioning with DVC

Git is great for code, but bad for gigabytes of data and models. **DVC** (Data Version Control) fills the gap. It stores the real files in a **cache** and in remote storage (S3, GCS, Azure, an SSH server, a shared folder), and keeps only a tiny **pointer file** (`data.csv.dvc`, containing a content hash) in Git. Commit the pointer, and every Git commit is tied to an exact data version.

Core commands:

| Command | What it does |
| --- | --- |
| `dvc init` | Set up DVC inside a Git repo |
| `dvc add data.csv` | Move the file into the cache, create `data.csv.dvc`, add the file to `.gitignore` |
| `dvc remote add -d name url` | Configure default remote storage |
| `dvc push` / `dvc pull` | Upload or download data to and from the remote |
| `dvc checkout` | Make workspace files match the pointers of the current Git commit |
| `dvc stage add` / `dvc repro` | Define and re-run a **pipeline** (stages with dependencies, parameters, outputs) |
| `dvc metrics show` / `diff` | Show or compare metrics files across Git revisions |

`dvc repro` is like `make` for ML: it re-runs only the stages whose dependencies (code, data, params) changed. Related tools: lakeFS, Delta Lake and Apache Iceberg time travel (versioned tables, see [[data-pipelines-etl]]), and Hugging Face datasets revisions.

```mermaid
flowchart TD
  G["Git repo"] --> P["data.csv.dvc<br/>pointer with hash"]
  P -->|"dvc pull"| R["Remote storage<br/>S3, GCS, disk"]
  R -->|"dvc push"| P
  G --> C["Code and params.yaml"]
  C --> S["dvc repro"]
  P --> S
  S --> M["Model and metrics.json"]
```

### A reproducibility checklist

To rebuild a result you need to pin everything that affects it:

1. **Code**: a Git commit hash (log it as a tag; commit before important runs).
2. **Data**: a versioned dataset (DVC hash, table snapshot, or an immutable dated file).
3. **Environment**: locked dependencies (`uv.lock`, `poetry.lock`, pinned `requirements.txt`) or a Docker image digest (see [[devops/docker-basics]]).
4. **Configuration**: all hyperparameters in a config file such as `params.yaml`, not scattered as literals.
5. **Randomness**: fixed **random seeds** for Python, NumPy and the ML framework; split data deterministically (`random_state`).
6. **Hardware notes**: some GPU operations are non-deterministic; record the GPU type and library versions.
7. **Metrics and splits**: log how the validation split was made and the exact metrics code (see [[model-evaluation]]).
8. **Artifacts**: store the trained model and key plots with the run.
9. **Documentation**: a one-line note on *why* you ran it.

## Example

Run Examples 1 and 2 in an empty folder after `pip install mlflow scikit-learn` (tested with MLflow 3.18 and scikit-learn 1.9). Example 3 needs `pip install dvc` and Git (tested with DVC 3.67).

### Example 1: track a hyperparameter sweep with MLflow

```python
import mlflow
from sklearn.datasets import load_diabetes
from sklearn.linear_model import Ridge
from sklearn.model_selection import cross_val_score

mlflow.set_tracking_uri("sqlite:///mlflow.db")   # runs go into a local database file
mlflow.set_experiment("diabetes-ridge")          # created on first use
X, y = load_diabetes(return_X_y=True)

for alpha in [0.01, 0.1, 1.0, 10.0]:
    with mlflow.start_run(run_name=f"ridge-alpha-{alpha}"):
        mlflow.set_tag("dataset", "sklearn-diabetes")      # free-form metadata
        mlflow.log_param("alpha", alpha)                   # an input of this run
        r2 = cross_val_score(Ridge(alpha=alpha), X, y, cv=5, scoring="r2")
        mlflow.log_metric("cv_r2_mean", r2.mean())         # outputs of this run
        mlflow.log_metric("cv_r2_std", r2.std())
        print(f"alpha={alpha:<5} cv_r2={r2.mean():.4f}")

# Query the tracked runs, best first, as a DataFrame
runs = mlflow.search_runs(experiment_names=["diabetes-ridge"],
                          order_by=["metrics.cv_r2_mean DESC"])
print(runs[["tags.mlflow.runName", "params.alpha", "metrics.cv_r2_mean"]].to_string(index=False))
```

```text
alpha=0.01  cv_r2=0.4814
alpha=0.1   cv_r2=0.4799
alpha=1.0   cv_r2=0.4102
alpha=10.0  cv_r2=0.1384
tags.mlflow.runName params.alpha  metrics.cv_r2_mean
   ridge-alpha-0.01         0.01            0.481443
    ridge-alpha-0.1          0.1            0.479882
    ridge-alpha-1.0          1.0            0.410175
   ridge-alpha-10.0         10.0            0.138363
```

MLflow also prints some INFO and warning lines about creating the database; ignore them. Now run `mlflow ui --backend-store-uri sqlite:///mlflow.db` and open `http://127.0.0.1:5000` to see the same four runs in a table with charts. Note that the best alpha is the smallest here, a hint to try even smaller values or a different model.

### Example 2: register a model and move the `champion` alias

```python
import mlflow
from mlflow import MlflowClient
from sklearn.datasets import load_diabetes
from sklearn.linear_model import Ridge

mlflow.set_tracking_uri("sqlite:///mlflow.db")
mlflow.set_experiment("registry-demo")
X, y = load_diabetes(return_X_y=True)

for alpha in [1.0, 0.1]:
    with mlflow.start_run():
        model = Ridge(alpha=alpha).fit(X, y)
        mlflow.log_param("alpha", alpha)
        mlflow.log_metric("train_r2", model.score(X, y))
        # MLflow 3 uses name=; MLflow 2.x used artifact_path=
        mlflow.sklearn.log_model(model, name="model",
                                 registered_model_name="diabetes-ridge")  # makes a new version

client = MlflowClient()
for v in client.search_model_versions("name='diabetes-ridge'"):
    print("version", v.version, "run", v.run_id[:8])

client.set_registered_model_alias("diabetes-ridge", "champion", 2)          # promote version 2
client.set_model_version_tag("diabetes-ridge", "2", "validated_by", "ci-pipeline")
mv = client.get_model_version_by_alias("diabetes-ridge", "champion")
print("champion ->", mv.version, mv.tags)

# Serving code only ever refers to the alias, never to a version number
model = mlflow.sklearn.load_model("models:/diabetes-ridge@champion")
print(model.predict(X[:2]).round(1))

client.set_registered_model_alias("diabetes-ridge", "champion", 1)          # rollback = move alias
print("after rollback champion ->",
      client.get_model_version_by_alias("diabetes-ridge", "champion").version)
```

```text
version 2 run 5dc46f43
version 1 run 0f284dd6
champion -> 2 {'validated_by': 'ci-pipeline'}
[199.8  73.4]
after rollback champion -> 1
```

The run ids will differ on your machine. The pattern to remember: loading `models:/diabetes-ridge@champion` always returns whatever version the alias currently points to, so a promotion or an emergency rollback is a one-line registry change and needs no redeploy of the serving code (see [[model-serving]]).

### Example 3: version data and a pipeline with DVC

```bash
git init && dvc init                       # DVC lives inside a Git repo
printf "id,label\n1,a\n2,b\n3,a\n" > data.csv
dvc add data.csv                           # creates data.csv.dvc and git-ignores data.csv
dvc remote add -d storage /tmp/dvcstore    # a local folder works as a "remote"; use s3:// in real life
dvc push                                   # upload the data to the remote
git add -A && git commit -m "data v1"

printf "4,b\n" >> data.csv                 # the dataset changes
dvc add data.csv && git add -A && git commit -m "data v2"
git checkout HEAD~1 && dvc checkout        # go back in time; data.csv is restored to v1
wc -l data.csv                             # 4 lines (header + 3 rows)
git checkout - && dvc checkout             # return to v2
wc -l data.csv                             # 5 lines

# A tiny pipeline. First create params.yaml and train.py:
printf "train:\n  alpha: 0.5\n" > params.yaml
cat > train.py <<'EOF'
import yaml, json
alpha = yaml.safe_load(open("params.yaml"))["train"]["alpha"]
json.dump({"score": round(1 / (1 + alpha), 3)}, open("metrics.json", "w"))  # fake metric
EOF
dvc stage add -n train -d train.py -d data.csv -p train.alpha -M metrics.json python train.py
dvc repro                                  # runs the stage
dvc metrics show                           # metrics.json  score 0.667
git add -A && git commit -m "baseline"     # record this result in Git

sed -i 's/0.5/1.0/' params.yaml            # change a parameter
dvc repro                                  # re-runs only because a dependency changed
dvc metrics diff                           # compare the workspace with the last commit
dvc repro                                  # nothing changed this time
```

```text
1 file pushed
M       data.csv
4 data.csv
M       data.csv
5 data.csv
Path          Metric    HEAD    workspace    Change
metrics.json  score     0.667   0.5          -0.167
Stage 'train' didn't change, skipping
```

(Only the key output lines are shown; `dvc metrics show` prints `metrics.json  0.667` and other commands print progress messages.) The last line is the key behaviour: DVC hashes the code, data and parameters, and skips work whose inputs have not changed, just like `make`. The `.dvc` pointer, `dvc.yaml` and `dvc.lock` go into Git, so every commit identifies the exact data, pipeline and result. `train.py` needs PyYAML, which DVC installs as a dependency.

## Pitfalls

- **Logging only the final metric.** Without per-epoch metrics you cannot see overfitting or diverging loss. Log metrics inside the training loop with a step number.
- **Forgetting the data version.** Two runs with the same code and params can differ because the data changed. Log the DVC hash, table snapshot id or file checksum as a tag or param.
- **Tracking on your laptop only.** A local `mlruns` folder is lost with the laptop and invisible to colleagues. Use a shared tracking server and shared artifact storage as soon as more than one person works on the project.
- **Not setting seeds.** Without seeds you cannot tell a real improvement from noise. Fix seeds for Python, NumPy and the framework, and for a fair comparison, run several seeds and look at the spread.
- **Tuning on the test set.** If you compare dozens of runs against the same test set and pick the best, the test score becomes optimistic. Select on validation data or cross-validation, and use the test set once at the end (see [[model-evaluation]]).
- **Committing large files to Git.** Models and datasets in Git bloat the repo permanently. Use DVC (or Git LFS) and keep only pointers in Git.
- **Orphaned registry entries.** Registering every run clutters the registry. Register only models that pass an evaluation gate, and use aliases and tags to show status.

> **Note:** Do not store secrets (API keys, passwords) as logged params or tags, because tracking servers are broadly readable. Also check whether your experiment data counts as personal data; logged sample predictions or input examples can leak it.

## Revision questions

<details>
<summary>What should be recorded for every training run so it can be reproduced?</summary>

The code version (Git commit), the data version, the environment (locked dependencies or an image), all parameters and configuration, the random seeds, and the resulting metrics and artifacts such as the model file. Notes on hardware and library versions help when results depend on them.

</details>

<details>
<summary>What is the difference between a parameter, a metric and an artifact in MLflow?</summary>

Parameters are the inputs chosen for a run (learning rate, depth). Metrics are numeric results, possibly logged repeatedly with a step to draw curves. Artifacts are output files such as the model, plots or sample predictions, stored with the run.

</details>

<details>
<summary>Why does the MLflow model registry use aliases instead of stages?</summary>

An alias such as `champion` is a flexible, named pointer to one model version, so you can have any number of them and move them freely; serving code loads `models:/name@champion`. Stages (Staging, Production) were rigid and are deprecated in MLflow 3 in favour of aliases and tags. Promotion or rollback becomes moving an alias.

</details>

<details>
<summary>How does DVC let you version a 10 GB dataset using Git?</summary>

DVC stores the real file in a content-addressed cache and remote storage, and commits only a small `.dvc` pointer file with the file's hash to Git. Checking out a Git commit and running `dvc checkout` or `dvc pull` restores the exact data version that the pointer references.

</details>

<details>
<summary>What does `dvc repro` do and why is it useful?</summary>

It runs the stages in `dvc.yaml` in dependency order and skips any stage whose code, data and parameter dependencies have not changed, similar to `make`. This makes pipelines reproducible, and it saves time because only affected stages re-run after a change.

</details>

<details>
<summary>You select the best of 50 tracked runs using test-set accuracy. What is the problem?</summary>

You have tuned to the test set, so the winning score is optimistically biased and no longer an honest estimate of generalisation. Use a validation set or cross-validation to choose, then evaluate the chosen model on the untouched test set once.

</details>

## Related

- [[mlops]] for the full lifecycle in which tracking and the registry sit
- [[model-serving]] for loading a registered model behind an API
- [[model-evaluation]] for the validation discipline that tracking records
- [[scikit-learn]] for the models and cross-validation used in the examples
- [[data-pipelines-etl]] for the upstream pipelines that produce versioned data
- [[devops/ci-cd-pipelines]] for automating training and gating on metrics
- [[devops/docker-basics]] for pinning the environment
