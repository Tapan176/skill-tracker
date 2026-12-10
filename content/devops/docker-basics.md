---
title: "Docker fundamentals"
summary: "What containers are and why they beat 'works on my machine': images and layers, containers and their lifecycle, registries and tags, Dockerfiles, port publishing, volumes and networks, with the everyday docker CLI."
parent: null
order: 40
level: beginner
tags: [docker]
updated: 2026-12-09
sources:
  - https://docs.docker.com/get-started/docker-overview/
  - https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/
  - https://docs.docker.com/reference/cli/docker/
  - https://docs.docker.com/reference/dockerfile/
  - https://docs.docker.com/engine/storage/volumes/
  - https://docs.docker.com/engine/network/
  - https://opencontainers.org/
---

## TL;DR

**Docker** packages an application together with everything it needs (runtime, libraries, config) into an **image**, and runs that image as an isolated process called a **container**. The same image runs identically on a laptop, a CI runner and a production server. Images are built from a **Dockerfile** in stacked, cached **layers** and shared through a **registry**. Containers are disposable, so data you care about goes in **volumes**, and containers talk to each other over Docker **networks**.

## Explained simply

### The problem, before any jargon

You write a small web app on your laptop. It needs Python 3.13, two libraries and an environment variable. It works. Then you copy it to a server that has Python 3.10 and a different version of one library, and it crashes. A colleague tries it on their laptop and gets a third error. Every machine is slightly different, and you spend more time fixing machines than writing code. This is the "works on my machine" problem.

The fix is to stop shipping only your code and start shipping your code **together with everything it needs to run**, sealed in one package that behaves the same everywhere. **Docker** is the most common tool for building and running such packages.

### The picture to keep in your head

Think of standard shipping containers in global trade. Before them, barrels, sacks and cars each needed special handling at every port. A steel box of a standard size changed that: a crane does not care what is inside, it just moves boxes.

- An **image** is the sealed box design plus everything packed inside it: your app, the language runtime, the libraries and default settings. It is read-only: once built, it never changes.
- A **container** is one actual box made from that design and running on a ship (a server). You can run many identical containers from one image. Technically a container is just an ordinary process on the machine that the operating system walls off, so it sees only its own files, its own network and its own process list.
- A **Dockerfile** is the packing list: a text file of steps ("start from Python 3.13, copy app.py, run it") that Docker follows to build the image.
- An image is built in **layers**, like a stack of trays. Each step that changes files adds one tray on top. If you rebuild after changing only your code, Docker reuses the lower trays from its **build cache** and only redoes the top one.
- A **registry** is the warehouse where images are stored so any server can fetch them. **Docker Hub** is the default public one.
- Anything a worker scribbles inside a box is lost when the box is thrown away. Important records go into a filing cabinet bolted to the dock, outside the box: a **volume**.

Where the analogy breaks: a real box is heavy and isolated. A container is light because it shares the host machine's operating system core (the **kernel**) instead of carrying its own. That is the difference from a **virtual machine**, which boots a full separate operating system and takes tens of seconds to start, while a container starts in milliseconds to seconds.

### Step by step: packing and running a tiny web app

Suppose you have a file `app.py` that answers web requests on port 8000. You write this Dockerfile next to it:

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY app.py .
EXPOSE 8000
CMD ["python", "-u", "app.py"]
```

1. **Build.** You run `docker build -t hello-api:1.0 .`. The `.` is the **build context**: the folder whose files the build may copy. Docker downloads `python:3.13-slim` from Docker Hub (layer 1), creates the `/app` folder (layer 2), copies `app.py` in (layer 3), and records that the default command is `python -u app.py`. The result is an image named `hello-api` with the **tag** `1.0`, a label you choose so you can tell versions apart.
2. **Run.** You run `docker run -d --name api -p 8000:8000 hello-api:1.0`. Docker creates a container from the image, adds a thin writable layer on top of the read-only ones, and starts the command. `-d` runs it in the background.
3. **Reach it.** The container has its own private network, so by default nothing outside can reach port 8000 inside it. `-p 8000:8000` **publishes** the port: traffic to port 8000 on your machine is forwarded to port 8000 in the container. Now `curl localhost:8000` gets an answer. (`EXPOSE` in the Dockerfile is only a note for humans; it does not publish anything.)
4. **Change the code.** You edit one line in `app.py` and build again. Layers 1 and 2 are reused from the cache and only the `COPY` layer is rebuilt, so the build takes a second.
5. **Replace, do not patch.** You remove the old container with `docker rm -f api` and run a new one from the new image. Any file the old container wrote in its writable layer is gone with it.

| Step | What exists afterwards |
| --- | --- |
| build | image `hello-api:1.0` (3 layers on top of the Python base) |
| run | one running container named `api` |
| -p 8000:8000 | host port 8000 forwards to container port 8000 |
| rebuild | new image, base and WORKDIR layers reused |
| rm -f | container and its writable layer deleted; the image remains |

### Keeping data and connecting containers

Because containers are thrown away and replaced all the time, a database inside a container would lose its data on every redeploy. The answer is a **named volume**, a storage area Docker manages outside any container. You attach it with `-v pgdata:/var/lib/postgresql/data`: the database writes to that folder, the data really lives in the volume `pgdata`, and a new container attached to the same volume sees the same data.

Real apps are often several containers: an API and a database, for example. If you create your own **network** with `docker network create appnet` and run both containers on it, they can find each other by name: the API connects to the hostname `db`, and Docker's built-in name lookup points it at the database container. On the default network this lookup by name does not work.

### Who does the work

When you type `docker run`, the `docker` command is only a **client**. It sends a request to a background service on the machine, the **Docker daemon**, which pulls images, builds them and starts containers. On macOS and Windows, Docker Desktop runs a small hidden Linux virtual machine, because Linux containers need a Linux kernel to share. Images follow an open standard (the **OCI** format), so an image you build with Docker also runs on other tools such as Podman and Kubernetes.

### How to spot it

- A project has a file named `Dockerfile` and maybe a `.dockerignore` listing files to leave out of the build.
- Deployment instructions say "pull `ghcr.io/acme/api:1.4.2`" instead of "install Python and these libraries".
- A teammate's database lost all its data after a redeploy: it was stored in the container, not in a volume.
- `curl localhost:8080` fails even though the container is running: the port was not published with `-p`, or the app listens on `127.0.0.1` inside the container instead of `0.0.0.0`.
- Two servers run "the same" image but behave differently: both used the moving `latest` tag, which pointed at different builds.

## Core idea

### The problem containers solve

Without containers, deploying means installing the right language version, system libraries and config on every server, and drift between machines causes "works on my machine" bugs. A **container** bundles the app with its dependencies and runs it isolated from other processes, so the environment travels with the code.

Containers are not virtual machines. A **virtual machine** (VM) emulates hardware and boots a full guest operating system with its own kernel. A container is just a normal Linux process that the kernel isolates using two features:

- **Namespaces** give the process its own view of process IDs, network interfaces, mount points and hostname, so it thinks it is alone.
- **Control groups** (cgroups) limit how much CPU, memory and I/O it may use.

| | Container | Virtual machine |
| --- | --- | --- |
| Kernel | Shares the host kernel | Has its own kernel |
| Startup time | Milliseconds to seconds | Tens of seconds to minutes |
| Size | Megabytes | Gigabytes |
| Isolation | Process-level (good) | Hardware-level (stronger) |
| Runs a different OS kernel | No (Linux containers need a Linux kernel) | Yes |

On macOS and Windows, **Docker Desktop** runs a small Linux VM behind the scenes, so Linux containers still have a Linux kernel to share.

### Architecture: client, daemon, registry

Docker is a **client-server** system. The `docker` command (client) sends API requests to the **Docker daemon** (`dockerd`), which builds images and manages containers. The daemon delegates the low-level work to **containerd** and **runc**. A **registry** stores images: **Docker Hub** is the default public one; others include GitHub Container Registry (`ghcr.io`), Amazon ECR and Google Artifact Registry.

Image and runtime formats are standardised by the **Open Container Initiative** (OCI), so images built by Docker also run on Podman, containerd and Kubernetes.

```mermaid
flowchart LR
  CLI["docker CLI"] -->|REST API| D["Docker daemon (dockerd)"]
  D --> CT[containerd]
  CT --> R["runc: starts container processes"]
  D <-->|"push / pull"| REG[("Registry: Docker Hub, ghcr.io, ECR")]
  D --> IMG[(Local images)]
  D --> VOL[(Volumes)]
  D --> NET[Networks]
```

### Images, layers and tags

An **image** is a read-only template: a filesystem snapshot plus metadata such as the default command, environment variables and exposed ports. It is built from **layers**. Each instruction in a Dockerfile that changes files (`RUN`, `COPY`, `ADD`) creates a new layer containing only the differences. Layers are content-addressed and shared, so ten images based on `python:3.13-slim` store that base only once, and unchanged layers are reused from the **build cache** on rebuild.

An image reference looks like `registry/namespace/name:tag`, for example `ghcr.io/acme/api:1.4.2`. If you omit the registry, Docker Hub is used; if you omit the tag, `latest` is used. A **tag** is a movable label (like a Git branch); a **digest** (`@sha256:...`) is the immutable content hash (like a commit SHA). **Official images** on Docker Hub (`nginx`, `postgres`, `python`) have no namespace.

### Containers and their lifecycle

A **container** is a running (or stopped) instance of an image. Docker adds a thin writable layer on top of the image's read-only layers; any file the container changes lives there and is **deleted with the container**. That is why containers are treated as disposable: you replace them, you do not patch them.

```mermaid
stateDiagram-v2
  [*] --> created: docker create
  created --> running: docker start
  [*] --> running: docker run
  running --> paused: docker pause
  paused --> running: docker unpause
  running --> exited: main process ends or docker stop
  exited --> running: docker start
  exited --> [*]: docker rm
```

A container lives exactly as long as its **main process** (PID 1 inside it). When that process exits, the container stops. `docker stop` sends SIGTERM, waits 10 seconds by default, then sends SIGKILL.

### Dockerfile basics

A **Dockerfile** is a text recipe for building an image. The most common instructions:

| Instruction | Purpose |
| --- | --- |
| `FROM` | Base image to start from |
| `WORKDIR` | Set (and create) the working directory |
| `COPY` | Copy files from the **build context** into the image |
| `RUN` | Execute a command at build time (installs, compiles) |
| `ENV` | Set an environment variable |
| `EXPOSE` | Document which port the app listens on (does not publish it) |
| `USER` | Which user runs the following instructions and the container |
| `CMD` | Default command when the container starts (overridable) |
| `ENTRYPOINT` | Fixed executable; `CMD` then supplies default arguments |

The **build context** is the directory you pass to `docker build` (usually `.`); only files in it can be copied, and `.dockerignore` excludes files from it. Modern Docker builds with **BuildKit** (the default builder since Docker Engine 23.0), which runs independent steps in parallel and caches aggressively. Detailed advice lives in [[dockerfile-best-practices]].

### Ports, volumes and networks

**Port publishing**: a container has its own network namespace, so its ports are invisible from the host until you publish them with `-p HOST:CONTAINER`, for example `-p 8080:80`.

**Storage options**:

| Type | Syntax example | Managed by | Use for |
| --- | --- | --- | --- |
| **Named volume** | `-v pgdata:/var/lib/postgresql/data` | Docker | Databases and any persistent data |
| **Bind mount** | `-v "$PWD":/app` | You (host path) | Live-editing source code in development |
| **tmpfs** | `--tmpfs /tmp` | Memory | Scratch data that must not hit disk |

**Networks**: by default containers join the **bridge** network and can reach the internet. On a **user-defined bridge network** (`docker network create`), containers can also reach each other **by container name** through Docker's built-in DNS. The **host** network driver removes isolation and shares the host's network stack (Linux only); **none** disables networking.

## Example

### 1. Run, inspect and remove containers

```bash
docker run --rm hello-world | head -2       # --rm deletes the container when it exits
docker run -d --name web -p 8080:80 nginx:stable   # -d = detached (background)
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}"
curl -s localhost:8080 | grep -o "<title>.*</title>"
docker logs web 2>&1 | tail -1               # nginx writes access logs to stdout
docker exec web nginx -v                     # run a command inside the running container
docker stop web && docker rm web
```

Expected output (IDs, versions and times differ):

```text

Hello from Docker!
NAMES     IMAGE          PORTS                                     STATUS
web       nginx:stable   0.0.0.0:8080->80/tcp, [::]:8080->80/tcp   Up 2 seconds
<title>Welcome to nginx!</title>
172.17.0.1 - - [06/Dec/2026:10:00:05 +0000] "GET / HTTP/1.1" 200 615 "-" "curl/8.5.0" "-"
nginx version: nginx/1.28.0
web
web
```

### 2. Build your own image

```bash
mkdir hello-api && cd hello-api
cat > app.py <<'EOF'
from http.server import BaseHTTPRequestHandler, HTTPServer
import os, socket

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        body = f"hello from {socket.gethostname()} env={os.getenv('APP_ENV', 'dev')}\n"
        self.send_response(200); self.end_headers(); self.wfile.write(body.encode())

HTTPServer(("0.0.0.0", 8000), H).serve_forever()   # 0.0.0.0 so it is reachable from outside the container
EOF

cat > Dockerfile <<'EOF'
FROM python:3.13-slim
WORKDIR /app
COPY app.py .
EXPOSE 8000
CMD ["python", "-u", "app.py"]
EOF

docker build -t hello-api:1.0 .
docker image ls hello-api
docker run -d --name api -p 8000:8000 -e APP_ENV=staging hello-api:1.0
curl -s localhost:8000
docker history hello-api:1.0 --format "{{.CreatedBy}}" | head -3   # newest layers first
docker rm -f api
```

Expected output (trimmed; hostname is the container ID):

```text
 => [internal] load build definition from Dockerfile
 => [1/3] FROM docker.io/library/python:3.13-slim
 => [2/3] WORKDIR /app
 => [3/3] COPY app.py .
 => naming to docker.io/library/hello-api:1.0
REPOSITORY   TAG   IMAGE ID       CREATED         SIZE
hello-api    1.0   5c1d2e3f4a5b   3 seconds ago   ~150MB
hello from 4f9a1b2c3d4e env=staging
CMD ["python" "-u" "app.py"]
EXPOSE map[8000/tcp:{}]
COPY app.py . # buildkit
api
```

Run the build again without changes and every step shows `CACHED`. Edit `app.py` and only the `COPY` layer is rebuilt.

### 3. A database with a volume and a private network

This is the real-world pattern: an app container and a database container on a user-defined network, with the database's data in a named volume so it survives container replacement.

```bash
docker network create appnet
docker volume create pgdata

docker run -d --name db --network appnet \
  -e POSTGRES_PASSWORD=devsecret \
  -v pgdata:/var/lib/postgresql/data \
  postgres:17                                 # no -p: the DB is reachable only on appnet

sleep 5
docker run --rm --network appnet -e PGPASSWORD=devsecret postgres:17 \
  psql -h db -U postgres -c "CREATE TABLE notes(t text); INSERT INTO notes VALUES ('survives');"
# -h db works because user-defined networks give containers DNS names

docker rm -f db                                # destroy the container...
docker run -d --name db --network appnet -e POSTGRES_PASSWORD=devsecret \
  -v pgdata:/var/lib/postgresql/data postgres:17   # ...and start a fresh one on the same volume
sleep 5
docker run --rm --network appnet -e PGPASSWORD=devsecret postgres:17 \
  psql -h db -U postgres -tAc "SELECT t FROM notes;"

docker rm -f db && docker volume rm pgdata && docker network rm appnet   # clean up
```

Expected output (container and network IDs printed by `create` and `run -d` omitted):

```text
pgdata
CREATE TABLE
INSERT 0 1
db
survives
db
pgdata
appnet
```

The row survived because it lived in the `pgdata` volume, not in the container's writable layer. Note that the Postgres 18 image changed its default data directory layout, so check the image docs before upgrading major versions. Wiring several containers by hand like this gets tedious, which is what [[docker-compose]] solves.

## Pitfalls

- **Storing data in the container's writable layer.** It disappears on `docker rm` or on every redeploy. Put databases, uploads and anything persistent in volumes.
- **Using `:latest` in deployments.** `latest` is just a default tag that moves; two servers can run different code under the same name. Pin explicit version tags (and digests for maximum reproducibility).
- **App binding to `127.0.0.1` inside the container.** Publishing the port then gives "connection reset". Bind to `0.0.0.0`.
- **Thinking `EXPOSE` publishes a port.** It is only documentation. You still need `-p` (or a Compose `ports:` entry).
- **Running containers as root by default.** A container escape or a mounted host path becomes a root-level problem. Add a `USER` in your Dockerfile; see [[dockerfile-best-practices]].
- **Disk filling with old images and stopped containers.** Check `docker system df` and clean up with `docker system prune` (add `--volumes` only if you are sure you do not need the data).
- **Baking secrets into images.** `ENV API_KEY=...` or a copied `.env` file is visible to anyone who can pull the image, via `docker history` or the layers. Pass secrets at runtime or with BuildKit secret mounts.
- **Expecting containers to be VMs.** No SSH, no systemd, one main process. Treat containers as immutable and replace them instead of logging in to fix them.

> **Note:** Images are immutable templates; containers are disposable instances. Anything that must outlive a container goes in a volume or an external service, and anything that changes the app means building a new image.

## Revision questions

<details>
<summary>What is the difference between an image and a container?</summary>

An image is a read-only, layered template containing a filesystem and metadata. A container is a running or stopped instance of that image with its own thin writable layer, process namespace and network settings. Many containers can run from one image.

</details>

<details>
<summary>Why do containers start so much faster than virtual machines?</summary>

A container is an isolated process on the already-running host kernel, so there is no hardware emulation and no operating system to boot. A VM must boot a full guest kernel and init system first.

</details>

<details>
<summary>Why does changing one line of source code usually rebuild only the last part of an image?</summary>

Each Dockerfile instruction produces a cached layer, and the cache is reused until an instruction's inputs change. Changing a source file invalidates the `COPY` that includes it and every instruction after it, but the base image and dependency layers above it are reused.

</details>

<details>
<summary>What would happen to your Postgres data if you ran it without a volume and then redeployed with `docker rm -f db && docker run ... postgres:17`?</summary>

The data lived in the old container's writable layer, which was deleted with the container, so the new database starts empty. (The official image does declare an anonymous volume, but a new container gets a new anonymous volume, so the effect is the same.) Use a named volume to keep data across containers.

</details>

<details>
<summary>Two containers on the default bridge network cannot reach each other by name. Why, and how do you fix it?</summary>

Docker's built-in DNS for container names only works on user-defined networks. Create one with `docker network create appnet` and run both containers with `--network appnet`; they can then use each other's names as hostnames.

</details>

<details>
<summary>Practical: run Redis in the background, check it responds, and see its memory usage.</summary>

```bash
docker run -d --name cache redis:8
docker exec cache redis-cli ping        # expected: PONG
docker stats --no-stream cache          # one-off CPU and memory snapshot
docker rm -f cache
```

</details>

## Related

- [[dockerfile-best-practices]]
- [[docker-compose]]
- [[linux-essentials]]
- [[networking-basics]]
- [[kubernetes-basics]]
