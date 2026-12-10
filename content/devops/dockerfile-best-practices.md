---
title: "Dockerfile best practices"
summary: "Writing Dockerfiles that build fast, produce small images and run safely: layer caching order, .dockerignore, multi-stage builds, slim and distroless bases, non-root users, exec-form CMD and signals, BuildKit cache and secret mounts, and image scanning."
parent: docker-basics
order: 10
level: intermediate
tags: [docker]
updated: 2026-12-09
sources:
  - https://docs.docker.com/build/building/best-practices/
  - https://docs.docker.com/build/building/multi-stage/
  - https://docs.docker.com/build/cache/
  - https://docs.docker.com/build/building/secrets/
  - https://docs.docker.com/reference/dockerfile/
  - https://docs.docker.com/build/concepts/context/#dockerignore-files
  - https://docs.docker.com/reference/build-checks/
  - https://github.com/GoogleContainerTools/distroless
---

## TL;DR

A good Dockerfile is ordered so that rarely-changing steps (base image, dependency install) come first and your frequently-changing source code comes last, which keeps the **build cache** effective. Use **multi-stage builds** so compilers and dev tools stay in a throwaway build stage and the final image contains only what runs. Start from a small, pinned base image, run as a **non-root user**, use the exec form of `CMD`, keep secrets out of layers with BuildKit secret mounts, and scan the result for vulnerabilities.

## Explained simply

### The problem, before any jargon

A **Dockerfile** is a text file of instructions for building an **image**: a packaged snapshot of an operating system, your app and everything it needs, which Docker then runs as a **container**. Almost any Dockerfile "works". The difference shows up later. The same small Node.js app can produce a 1.1 GB image that reinstalls every dependency whenever you change one line, runs as the all-powerful root user and takes 10 seconds to stop; or a 230 MB image that rebuilds in seconds, runs as an ordinary user and stops instantly. Big, slow, over-privileged images mean slower deploys, slower CI, higher storage bills and more software for attackers to exploit.

Nearly all of that difference comes from a handful of habits about the order of instructions, what you copy, which base you start from and how you start the program.

### The picture to keep in your head

Think of a restaurant kitchen following a recipe card, one line at a time.

- Each line of the card is an **instruction** (`FROM`, `COPY`, `RUN`, `CMD`). After each line, the kitchen takes a photo of the result and files it. Each photo is a **layer**; the image is the stack of photos.
- Next time you cook the same recipe, the kitchen checks each line: same instruction, same ingredients? Then reuse the photo instead of cooking. That is the **build cache**. For `COPY`, "same ingredients" means the copied files have exactly the same contents.
- The moment one line differs, that line and **every line after it** must be cooked again. Nothing after a change can be reused. So you want the lines that rarely change (choosing the base, installing dependencies) at the top, and the line that changes all the time (copying your source code) near the bottom.
- The pile of groceries you hand the kitchen at the start is the **build context**. A **`.dockerignore`** file is a list of things to leave at home: `node_modules`, `.git`, `.env` files.
- Cooking happens in a messy prep kitchen full of knives and pans (compilers, dev tools). You do not send the prep kitchen to the table, only the finished plate. Preparing in one stage and serving from a clean one is a **multi-stage build**.
- The plate you start from is the **base image**. A big full-distro base is a buffet table; a **slim** or **distroless** base is a plain plate with only what the dish needs.
- The cook who serves should carry a staff badge, not the master key to the building. That is running as a **non-root user**.
- At closing time Docker rings a bell called **SIGTERM** ("please finish and leave"). The process with ID 1 inside the container (**PID 1**) must hear it. If a manager stands in front of the chef and never passes the message on, Docker waits 10 seconds and then cuts the power (**SIGKILL**).

### Step by step: what one code edit costs

Two Dockerfiles for the same app. You change one line in `server.js` and rebuild.

Naive:

```dockerfile
FROM node:latest
COPY . .
RUN npm install
CMD npm start
```

Improved (simplified):

```dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=node:node . .
USER node
CMD ["node", "server.js"]
```

Walk the naive file after the edit:

1. `FROM node:latest`: unchanged, reuse. (But `latest` can silently point at a different version tomorrow.)
2. `COPY . .`: one copied file changed, so this layer is rebuilt.
3. `RUN npm install`: comes after a changed step, so it runs again. Every dependency is downloaded and installed, even though none changed.
4. `CMD npm start`: rebuilt too, cheap.

Walk the improved file:

1. `FROM node:24-slim`: unchanged, reuse.
2. `WORKDIR /app`: reuse.
3. `COPY package.json package-lock.json ./`: those two files did not change, reuse.
4. `RUN npm ci --omit=dev`: its inputs did not change, reuse. The slow step is skipped.
5. `COPY --chown=node:node . .`: `server.js` changed, rebuild (copying is fast).
6. `USER node` and `CMD`: rebuilt, cheap.

Same edit, but only the second file skips the dependency install. Now stop each container. The naive `CMD npm start` is written in **shell form**, so PID 1 is `/bin/sh`, which does not pass SIGTERM to node: `docker stop` hangs for 10 seconds and kills it. The improved `CMD ["node", "server.js"]` is **exec form** (a JSON list), so node itself is PID 1, hears the bell, closes cleanly and stops in well under a second.

### Why multi-stage builds shrink images

A Go service needs the whole Go toolchain to compile, but the result is one binary. In a multi-stage build, the first `FROM golang:... AS build` stage compiles; a second `FROM` with a tiny distroless base uses `COPY --from=build` to take only the binary. The compiler and source code never reach the final image, which can be around 10 MB. You can also build just one stage, for example a test stage, with `docker build --target test .`.

### Choosing and pinning the base

- **Slim** images (`node:24-slim`, `python:3.13-slim`) are the usual default for runtime.
- **Alpine** is smaller but uses a different C library (musl) that can break prebuilt native packages; test before switching.
- **Distroless** has no shell or package manager, so there is less to attack, but you cannot `docker exec` into it with `sh`.
- **Pin** versions (`node:24-slim`, not `latest`), and for exact reproducibility pin the digest (`@sha256:...`).

### Keeping layers clean and secrets out

A file deleted in a later `RUN` still exists in the earlier layer and still costs space, so download, use and clean up in the same `RUN`. Never pass passwords or tokens through `ENV`, `ARG` or copied files, because anyone with the image can read its layers and history. BuildKit **secret mounts** (`RUN --mount=type=secret,...`) make a secret available during one step only. **Cache mounts** (`--mount=type=cache,...`) keep package downloads between builds without storing them in the image.

### How to spot it

- Every build reinstalls dependencies after a tiny code change: `COPY . .` comes before the install step.
- Builds start slowly with "transferring context" of hundreds of MB: missing `.dockerignore`.
- Images near 1 GB for a small service: full base image, or build tools shipped in the final stage.
- `docker stop` always takes about 10 seconds: shell-form `CMD`, or the app ignores SIGTERM.
- `docker exec <container> whoami` prints `root`: add a `USER`.
- `FROM something:latest` or no tag: unpinned base, so builds can change without any commit.
- `docker build --check .`, hadolint and image scanners (Docker Scout, Trivy, Grype) flag these in CI.

## Core idea

### Why Dockerfile quality matters

The same app can produce a 1.2 GB image that takes 6 minutes to build and runs as root, or a 60 MB image that rebuilds in 10 seconds and runs as an unprivileged user. The second one deploys faster, costs less to store and transfer, has fewer packages for attackers to exploit (a smaller **attack surface**), and gives CI quicker feedback. Almost all the difference comes from a handful of habits.

### Rule 1: order instructions for the cache

Docker caches each instruction's resulting **layer**. On rebuild, BuildKit reuses a layer if the instruction and its inputs are unchanged; as soon as one step's inputs change (**cache invalidation**), that step and **every step after it** are rebuilt.

For `COPY` and `ADD`, the inputs are the checksums of the copied files. So copying your whole project before installing dependencies means any code edit reinstalls every dependency. The fix is to copy only the dependency manifest first:

```dockerfile
# Slow: any source change re-runs npm ci
COPY . .
RUN npm ci

# Fast: npm ci re-runs only when package*.json change
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
```

The same pattern applies to `requirements.txt` or `uv.lock` (Python), `go.mod`/`go.sum` (Go), `pom.xml` (Java).

### Rule 2: keep the build context small with .dockerignore

The **build context** is the set of files sent to the builder. A `.dockerignore` file (same syntax idea as `.gitignore`) excludes files from it. Without one, `COPY . .` drags in `node_modules`, `.git`, local `.env` files and build output: slower builds, cache busts on irrelevant changes, and possible leaked secrets.

### Rule 3: multi-stage builds

A **multi-stage build** has several `FROM` lines in one Dockerfile. Each `FROM` starts a new **stage**, which you can name with `AS`. A later stage copies only the files it needs from an earlier one with `COPY --from=<stage>`. Only the final stage becomes the image you ship; earlier stages are discarded.

```mermaid
flowchart LR
  subgraph build["Stage: build (golang:1.26)"]
    S[Source code] --> C["go build"]
    T["Compiler, modules, tests"] --> C
    C --> B[Static binary]
  end
  subgraph runtime["Stage: runtime (distroless)"]
    B2[Binary only]
  end
  B -->|"COPY --from=build"| B2
  runtime --> IMG["Final image ~10 MB"]
```

BuildKit also skips stages the target does not depend on and builds independent stages in parallel. You can build a specific stage with `docker build --target test .`, which is handy for running tests in CI with the same Dockerfile.

### Rule 4: choose and pin a small base image

| Base image type | Example | Size (approx.) | Has shell and package manager | Good for |
| --- | --- | --- | --- | --- |
| Full distro | `python:3.13`, `node:24` | 400 MB to 1 GB | Yes | Build stages, debugging |
| Slim | `python:3.13-slim`, `node:24-slim` | 50 to 150 MB | Yes | Most runtime images |
| Alpine | `python:3.13-alpine` | 20 to 60 MB | Yes (`apk`, musl libc) | Small images, if your deps support musl |
| Distroless | `gcr.io/distroless/static-debian12` | 2 to 25 MB | No | Compiled languages, hardened runtime |
| Scratch | `scratch` | 0 MB | No | Fully static binaries only |

**Alpine** uses **musl libc** instead of glibc, which can break prebuilt binary wheels or native modules and cause subtle DNS or performance differences; prefer `-slim` unless you have tested Alpine. **Distroless** images contain only the app's runtime dependencies, without shell or package manager, which shrinks the attack surface (and makes `docker exec sh` impossible, so debug differently).

**Pin** versions: `node:24-slim` is far better than `node:latest`; for full reproducibility, pin the digest too: `FROM node:24-slim@sha256:...`. Tools like Dependabot or Renovate can then raise PRs when the base image updates.

### Rule 5: write efficient RUN instructions

- Combine related commands in one `RUN` so temporary files never land in a layer, and clean up in the same step. A file deleted in a later layer still exists in the earlier layer and still costs space.
- Always run `apt-get update` and `apt-get install` in the same `RUN`; separately, the cached `update` layer goes stale.
- Use `--no-install-recommends` (Debian/Ubuntu) and `--no-cache` (`apk`) to avoid extras.
- Use **BuildKit cache mounts** to keep package-manager caches between builds without putting them in the image: `RUN --mount=type=cache,target=/root/.npm npm ci`.
- Put comments on their own lines. A `#` only starts a comment at the beginning of a line; after an instruction such as `ENV`, `COPY` or `CMD [...]` it becomes part of the arguments (after `RUN` it happens to work only because the shell ignores it).
- Start the Dockerfile with `# syntax=docker/dockerfile:1` to always use the latest stable Dockerfile frontend features.

### Rule 6: run as a non-root user

By default, processes in a container run as **root** (UID 0). Container isolation reduces the damage, but a kernel bug, a misconfigured mount or a privileged flag can turn a container compromise into a host compromise. Create or use an unprivileged user and switch with `USER`. Official `node` images ship a `node` user; distroless offers `:nonroot` tags (UID 65532). Make sure files the app writes to are owned by that user (`COPY --chown=...`).

### Rule 7: CMD, ENTRYPOINT and signals

Instructions like `CMD` have two forms:

| Form | Example | What runs as PID 1 |
| --- | --- | --- |
| **Exec form** (JSON array) | `CMD ["node", "server.js"]` | `node` directly |
| **Shell form** | `CMD node server.js` | `/bin/sh -c "node server.js"` |

With shell form, PID 1 is the shell, which does not forward SIGTERM to your app. `docker stop` then waits 10 seconds and SIGKILLs it, so you lose graceful shutdown. Use exec form, and make sure your app handles SIGTERM. If your process spawns children, add a tiny init with `docker run --init` (or `tini`) to reap zombies and forward signals.

`ENTRYPOINT` sets the fixed executable and `CMD` its default, overridable arguments: `ENTRYPOINT ["python", "-m", "mytool"]` plus `CMD ["--help"]`.

### Rule 8: secrets, metadata and checks

- Never put secrets in `ENV`, `ARG` or copied files: they are visible in the image history or layers. Use **secret mounts**: `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci`, built with `docker build --secret id=npmrc,src=$HOME/.npmrc .`. The secret exists only during that `RUN`.
- Add a `HEALTHCHECK` (Docker and Compose use it; Kubernetes ignores it and uses its own probes).
- Add `LABEL org.opencontainers.image.source=...` and similar OCI labels so images link back to their repo.
- **Build checks**: `docker build --check .` (Buildx 0.15 and later) lints the Dockerfile for common mistakes such as shell-form `CMD`. Tools like **hadolint** do the same in CI.
- **Scan** the image for known vulnerabilities (CVEs) with `docker scout cves`, Trivy or Grype, and fail CI on critical findings.

```mermaid
flowchart TD
  A["FROM pinned slim base"] --> B["COPY dependency manifests"]
  B --> C["RUN install deps (cache mount)"]
  C --> D["COPY source"]
  D --> E["RUN build / test"]
  E --> F["New stage: minimal runtime base"]
  F --> G["COPY --from=build artifacts only"]
  G --> H["USER non-root"]
  H --> I["CMD exec form"]
  I --> J["Scan + push"]
```

## Example

### 1. A naive Dockerfile and a cache-friendly fix (Node.js)

Setup: a tiny Express app.

```bash
mkdir node-api && cd node-api
npm init -y >/dev/null && npm install express@5 >/dev/null
cat > server.js <<'EOF'
const express = require("express");
const app = express();
app.get("/", (_req, res) => res.send("ok\n"));
const server = app.listen(3000, () => console.log("listening on 3000"));
process.on("SIGTERM", () => { console.log("SIGTERM: closing"); server.close(() => process.exit(0)); });
EOF
printf 'node_modules\n.git\n.env\nnpm-debug.log\n' > .dockerignore
```

The naive version:

```dockerfile
# Dockerfile.naive
FROM node:latest
COPY . .
RUN npm install
CMD npm start
```

The improved version:

```dockerfile
# syntax=docker/dockerfile:1
# Dockerfile
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev   # reproducible install from the lockfile
COPY --chown=node:node . .
# unprivileged user shipped in the official node images
USER node
EXPOSE 3000
# exec form: node itself is PID 1 and receives SIGTERM
CMD ["node", "server.js"]
```

```bash
docker build -f Dockerfile.naive -t api:naive . -q && docker build -t api:good . -q
docker image ls api --format "{{.Tag}}\t{{.Size}}"
echo "// tweak" >> server.js
docker build --progress=plain -t api:good . 2>&1 | grep -A1 -E "\[[34]/5\]"   # show the two dependency steps
docker run -d --name api -p 3000:3000 api:good && sleep 1
docker exec api whoami
time docker stop api                   # graceful: should take well under a second
docker logs api; docker rm api
```

Expected output (sizes, step numbers and times approximate):

```text
naive   1.1GB
good    230MB
#8 [3/5] COPY package.json package-lock.json ./
#8 CACHED
--
#9 [4/5] RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev
#9 CACHED
node
api
real    0m0.4s
listening on 3000
SIGTERM: closing
```

After editing `server.js`, the dependency layers are `CACHED`. With the naive image, `docker stop` takes about 10 seconds, because the shell-form `CMD npm start` puts `/bin/sh` at PID 1 and the SIGTERM never reaches node.

### 2. Multi-stage build for a Go service onto distroless

```bash
mkdir go-api && cd go-api
cat > main.go <<'EOF'
package main

import (
	"fmt"
	"net/http"
)

func main() {
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { fmt.Fprintln(w, "ok") })
	http.ListenAndServe(":8080", nil)
}
EOF
cat > go.mod <<'EOF'
module example.com/goapi

go 1.26
EOF
```

```dockerfile
# syntax=docker/dockerfile:1
FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod ./
RUN go mod download                       # cached unless go.mod changes
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api .   # static binary, stripped

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/api"]
```

```bash
docker build -t go-api:1.0 .
docker image ls go-api --format "{{.Tag}}\t{{.Size}}"
docker run --rm -d --name g -p 8080:8080 go-api:1.0 && sleep 1 && curl -s localhost:8080
docker exec g sh || echo "no shell in distroless"
docker rm -f g >/dev/null
```

Expected output (size approximate, error text abridged by your Docker version):

```text
1.0     9.5MB
ok
OCI runtime exec failed: exec failed: unable to start container process: exec: "sh": executable file not found in $PATH: unknown
no shell in distroless
```

The `golang` build stage is over 800 MB, but none of it ships. CGO is disabled so the binary has no libc dependency and runs on the `static` distroless image.

### 3. Production Python image: build stage, secret, healthcheck, test target

A real-world service that installs a dependency from a private package index, runs tests in CI from the same Dockerfile, and ships a lean runtime.

```dockerfile
# syntax=docker/dockerfile:1
ARG PY=3.13

FROM python:${PY}-slim AS base
# no .pyc files; logs flushed immediately
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

FROM base AS deps
RUN python -m venv /venv
ENV PATH="/venv/bin:$PATH"
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip \
    --mount=type=secret,id=pip_index_url,env=PIP_INDEX_URL \
    pip install -r requirements.txt               # secret is an env var only for this RUN

FROM deps AS test
COPY requirements-dev.txt .
RUN pip install -r requirements-dev.txt
COPY . .
RUN pytest -q                                     # build fails if tests fail

FROM base AS runtime
RUN useradd --create-home --uid 10001 app
COPY --from=deps /venv /venv
ENV PATH="/venv/bin:$PATH"
COPY --chown=app:app src/ ./src/
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)"]
LABEL org.opencontainers.image.source="https://github.com/acme/orders"
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "src.app:app"]
```

```bash
export PIP_INDEX_URL="https://user:token@pypi.internal.example/simple"   # never committed
docker build --target test --secret id=pip_index_url,env=PIP_INDEX_URL .   # CI: run tests
docker build --target runtime --secret id=pip_index_url,env=PIP_INDEX_URL -t orders:1.8.0 .
docker history orders:1.8.0 --no-trunc | grep -c token || true              # secret not in history
docker scout cves orders:1.8.0 --only-severity critical,high                # or: trivy image orders:1.8.0
```

Expected output (abridged):

```text
#14 [test 5/5] RUN pytest -q
#14 1.9s 12 passed in 0.84s
...
0
    ✓ No vulnerabilities found
```

The `env=` target on secret mounts requires a recent Dockerfile frontend (the `# syntax=docker/dockerfile:1` line takes care of that). Because the `test` stage is not a dependency of `runtime`, BuildKit skips it when you build `--target runtime`, so production builds stay fast; CI runs the `test` target first.

## Pitfalls

- **`COPY . .` before installing dependencies.** Every code change reinstalls everything. Copy lockfiles first, install, then copy the source.
- **No `.dockerignore`.** Local `node_modules`, `.git` and `.env` files get sent to the builder, bust the cache and can leak secrets into the image. Add one on day one.
- **Unpinned base images (`latest`).** Builds become non-reproducible and break when upstream changes. Pin a version tag, ideally plus a digest, and let a bot update it.
- **Cleaning up in a separate `RUN`.** `RUN rm -rf /var/lib/apt/lists/*` in a later layer does not shrink the image. Do install and cleanup in the same `RUN`, or use a cache mount.
- **Shell-form `CMD` or `ENTRYPOINT`.** SIGTERM goes to `/bin/sh`, not your app, so shutdowns are slow and ungraceful. Use exec form and handle SIGTERM in the app.
- **Secrets in `ARG` or `ENV`.** Build arguments are recorded in image history. Use `--mount=type=secret`, or inject secrets at runtime.
- **Running as root because "it is just a container".** Add `USER` with a fixed UID and make writable paths owned by it; Kubernetes `runAsNonRoot` policies will reject root images anyway.
- **Choosing Alpine blindly for size.** musl incompatibilities can cost days of debugging. Measure `-slim` first; go Alpine or distroless when you have tested it.

> **Note:** Put what changes least at the top and what changes most at the bottom, and ship only the final stage. Those two ideas (cache order and multi-stage) deliver most of the speed, size and security gains.

## Revision questions

<details>
<summary>Why does copying `package.json` and running `npm ci` before `COPY . .` speed up builds?</summary>

The layer cache for `npm ci` depends only on the files copied before it. If only the lockfile and manifest are copied, source code edits do not invalidate that layer, so dependencies are reused from cache and only the final `COPY` reruns.

</details>

<details>
<summary>What ends up in the final image of a multi-stage build?</summary>

Only the final stage (or the one named with `--target`): its base image layers plus whatever it explicitly copies with `COPY --from`. Compilers, source and caches in earlier stages are discarded.

</details>

<details>
<summary>Why does `CMD npm start` make `docker stop` take 10 seconds?</summary>

Shell form runs `/bin/sh -c "npm start"`, so the shell is PID 1. It does not forward SIGTERM to the Node process, so Docker waits for the default 10 s timeout and sends SIGKILL. Exec form `CMD ["node", "server.js"]` makes Node PID 1 so it receives SIGTERM directly.

</details>

<details>
<summary>What would happen if you added `RUN rm /app/.env` after `COPY . .` to remove a secret?</summary>

The file is hidden from the final filesystem view but still exists in the earlier `COPY` layer, so anyone who pulls the image can extract it. Exclude it with `.dockerignore` and use secret mounts or runtime injection instead.

</details>

<details>
<summary>When is a distroless or scratch base a poor choice?</summary>

When the app needs a shell, an interpreter or system tools at runtime (shell scripts in entrypoints, dynamic plugins), or when your team relies on `docker exec` to debug. They suit compiled, self-contained binaries; for interpreted languages use the language-specific distroless images or a slim base.

</details>

<details>
<summary>Practical: rewrite these lines to produce one small, correct layer: `RUN apt-get update` then `RUN apt-get install -y curl` then `RUN rm -rf /var/lib/apt/lists/*`.</summary>

```dockerfile
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*
```

Update and install together avoid a stale cached index, and cleaning in the same `RUN` keeps the package lists out of the layer.

</details>

## Related

- [[docker-basics]]
- [[docker-compose]]
- [[ci-cd-pipelines]]
- [[security-devsecops]]
- [[kubernetes-basics]]
