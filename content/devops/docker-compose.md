---
title: "Docker Compose"
summary: "Define and run a multi-container app (API, database, cache, worker) from one compose.yaml: services, ports, volumes, networks, environment and .env files, healthcheck-based startup order, profiles, overrides and live reload with compose watch."
parent: docker-basics
order: 20
level: beginner
tags: [docker]
updated: 2026-12-09
sources:
  - https://docs.docker.com/compose/
  - https://docs.docker.com/reference/compose-file/
  - https://docs.docker.com/compose/how-tos/startup-order/
  - https://docs.docker.com/compose/how-tos/environment-variables/
  - https://docs.docker.com/compose/how-tos/file-watch/
  - https://docs.docker.com/compose/how-tos/profiles/
  - https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/
  - https://compose-spec.io/
---

## TL;DR

**Docker Compose** lets you describe a whole application, for example an API, a Postgres database, a Redis cache and a background worker, in one YAML file (`compose.yaml`), and start everything with `docker compose up`. Compose creates a private network where services reach each other by name, manages named volumes for data, and can wait for dependencies to be healthy before starting the next service. It is the standard tool for local development and simple single-host deployments; for multi-server production you move to an orchestrator like Kubernetes.

## Explained simply

### The problem, before any jargon

A real app is rarely one program. A typical web app has an API server, a database, a cache and maybe a background worker. With plain Docker, each of those is a separate container you start with a long `docker run` command full of flags: which network, which ports, which environment variables, which folder to store data in. You must start them in the right order (the database before the API), and every teammate must type the same commands exactly. Someone always forgets a flag, and "works on my machine" returns.

**Docker Compose** fixes this. You write the whole setup once in a single file, `compose.yaml`, commit it with your code, and anyone starts the entire app with one command: `docker compose up`. The file is **declarative**: it describes what should be running, and Compose works out what to create, change or remove to get there.

### The picture to keep in your head

Think of a band playing a gig.

- Starting containers one by one with `docker run` is like phoning each musician separately to tell them the venue, the song and when to start, and hoping the drummer is set up before the singer begins.
- The **compose file** is the **set list and stage plan** handed to the whole band at once: who plays, on what instrument, where they stand, who must be ready before whom.
- Each musician is a **service**: one component of the app (the API, the database), described by an **image** to run or a Dockerfile to **build**, plus its settings. A running copy of a service is a **container**.
- The whole gig is a **project**. Its name defaults to the folder name, and Compose prefixes everything it creates with it, like `shop-db-1`.
- The **stage** is a private **network** Compose creates for the project. On stage, musicians call each other by name: the API reaches the database at the hostname `db`, simply because the service is called `db`. That built-in name lookup is **service discovery**.
- The **audience** is your own computer (your browser, your desktop tools). It can only hear musicians who have a **microphone pointed outward**: a **port mapping** like `"8000:8000"` (your computer's port 8000 goes to the container's port 8000). Musicians talking to each other on stage need no microphone.
- The **equipment van** is a **named volume**: storage that lives outside the container. When the band goes home (`docker compose down`), the containers are thrown away, but the gear in the van is still there next time.
- A **healthcheck** is the singer waiting for the guitarist to actually finish tuning, not just to walk on stage. It is a small command Compose runs repeatedly to ask "are you really ready?"

### Step by step: what `docker compose up` does

Take this small file in a folder called `counter`, next to a Flask app that counts visits in Redis:

```yaml
services:
  web:
    build: .
    ports:
      - "5000:5000"
    depends_on:
      - redis
  redis:
    image: redis:8-alpine
```

Run `docker compose up -d --build` (`-d` means run in the background):

1. **Read and fill in the file.** Compose reads `compose.yaml` (and `compose.override.yaml` if it exists) and replaces any `${VAR}` placeholders from your shell or a `.env` file.
2. **Create the stage.** It creates a network called `counter_default` (project name plus `_default`).
3. **Build what needs building.** `web` has `build: .`, so Compose builds an image from the Dockerfile in this folder. `redis` uses a ready-made image, pulled if not already present.
4. **Work out the order.** `web` depends on `redis`, so `redis` starts first: container `counter-redis-1`.
5. **Start the rest.** Then `counter-web-1` starts, joined to the same network, with your computer's port 5000 connected to the container's port 5000.
6. **Use it.** `curl localhost:5000` reaches `web` through the published port. Inside, the Flask code connects to the hostname `redis`, which the network's name lookup turns into the Redis container's address. You see `visits: 1`, then `visits: 2`.
7. **Tear down.** `docker compose down` removes both containers and the network. The count is gone, because Redis kept it only in container memory and there was no volume.

| Command | What exists afterwards |
| --- | --- |
| `up -d --build` | network, two containers, web image |
| `down` | only the images (and any named volumes) |
| `down -v` | only the images; named volumes deleted too |

Note what `redis` does **not** have: a `ports` entry. Your computer cannot reach it directly, but `web` can, over the private network. Leaving databases and caches unpublished keeps them private.

### Why "depends on" is not "ready"

`depends_on: [redis]` only guarantees Redis's container was **started** first. A database like Postgres can take several seconds after starting before it accepts connections, so an API that starts right after it may crash with "connection refused". The fix is to give the database a healthcheck (for Postgres, `pg_isready`) and write the dependency as `condition: service_healthy`. There is also `service_completed_successfully`, for one-off jobs like database migrations that must finish before the API starts. Even then, make the app retry its connection, because databases can restart later too.

### Two kinds of environment variables

This is a common source of confusion. A `.env` file next to `compose.yaml` fills in `${VAR}` placeholders **in the compose file**. The `environment:` key sets variables **inside the container**. A value in `.env` reaches the container only if the compose file uses it. `docker compose config` prints the final file with everything filled in, which is the quickest way to debug either. Keep `.env` out of Git if it holds real secrets.

### Extra tools, briefly

- **Override files**: `compose.override.yaml` is merged automatically for development settings; `-f compose.yaml -f compose.prod.yaml` picks files explicitly.
- **Profiles**: mark optional services (a database admin UI) so they start only with `--profile debug`.
- **Watch**: `docker compose watch` copies changed source files into running containers, giving live reload while you code.

### How you will use this

- Starting a project's local environment: `docker compose up -d`, then `docker compose ps` and `docker compose logs <service>`.
- Connecting services: use the service name as the hostname, never `localhost` (inside a container, `localhost` is that container itself).
- Keeping data: put databases on a named volume, and use plain `down`, not `down -v`, day to day.
- Reaching a service from your browser or a desktop client: add a quoted `ports` mapping.
- Seeing "port is already allocated": another project or program already uses that host port; change the left side of the mapping.
- Outgrowing one server: Compose runs on one machine; multi-server production is Kubernetes territory.

## Core idea

### The problem: many `docker run` commands

A realistic app has several containers. Starting them by hand means long `docker run` commands with networks, volumes, environment variables and ports, typed in the right order, and remembered by every teammate. Compose replaces that with a **declarative** file: you describe the desired end state, and Compose works out what to create, update or remove.

### Key terms

- **Compose file**: the YAML file, by default `compose.yaml` (older names `docker-compose.yml` still work).
- **Service**: one component of the app, defined by an image or a build, plus settings. A service can run one or more **containers** (replicas).
- **Project**: the set of resources from one Compose file. Its name defaults to the directory name and prefixes everything Compose creates (`shop-db-1`, `shop_default`).
- **Compose Specification**: the open standard defining the file format. Docker Compose v2 implements it.

Compose v2 is a Docker CLI plugin, so the command is `docker compose` (space). The old standalone Python `docker-compose` (hyphen, v1) is end-of-life. The top-level `version:` key is obsolete and only triggers a warning; leave it out.

### Anatomy of a compose file

| Top-level key | Purpose |
| --- | --- |
| `services` | The containers that make up the app (required) |
| `volumes` | Named volumes the services use |
| `networks` | Custom networks (a `default` network is created automatically) |
| `configs` / `secrets` | Files mounted into services, secrets kept out of env vars |
| `name` | Explicit project name |

Common per-service keys:

| Key | What it does | Equivalent `docker run` flag |
| --- | --- | --- |
| `image` | Image to run | the image argument |
| `build` | Build from a Dockerfile instead (`context`, `dockerfile`, `target`) | `docker build` |
| `ports` | Publish `"HOST:CONTAINER"` | `-p` |
| `environment` / `env_file` | Set environment variables | `-e` / `--env-file` |
| `volumes` | Named volumes or bind mounts | `-v` |
| `depends_on` | Start order and readiness conditions | none |
| `healthcheck` | How to tell the service is healthy | `--health-cmd` |
| `restart` | `no`, `always`, `on-failure`, `unless-stopped` | `--restart` |
| `command` / `entrypoint` | Override the image's `CMD` / `ENTRYPOINT` | arguments / `--entrypoint` |
| `profiles` | Only start the service when the profile is enabled | none |

### Networking and service discovery

Compose creates a network named `<project>_default` and attaches every service to it. Each service is reachable from the others **by its service name** through Docker's DNS: the API connects to `postgres://db:5432`, not `localhost:5432`. Inside a container, `localhost` means that container itself.

`ports` is only needed for access **from your host machine** (your browser, a desktop DB client). Service-to-service traffic never needs it. Leaving a database without `ports` keeps it private to the project network.

### Startup order and health

`depends_on` controls **order**, not **readiness**. By default it only waits for the dependency's container to be started, while Postgres may still be initialising for several seconds. To wait for readiness, give the dependency a `healthcheck` and use the long form:

```yaml
depends_on:
  db:
    condition: service_healthy     # wait until db's healthcheck passes
```

Other conditions: `service_started` (default) and `service_completed_successfully` (for one-off jobs like migrations that must finish first).

```mermaid
sequenceDiagram
  participant C as docker compose up
  participant DB as db
  participant M as migrate
  participant API as api
  C->>DB: create and start
  loop healthcheck every 5s
    C->>DB: pg_isready
  end
  DB-->>C: healthy
  C->>M: start
  M-->>C: exited with code 0
  C->>API: start
  Note over API: connects to db:5432
```

### Environment variables and .env

Two separate things are easy to confuse:

1. **Interpolation**: `${VAR}` placeholders inside the compose file are filled from your shell environment or from a `.env` file next to the compose file. `${TAG:-latest}` provides a default; `${DB_PASSWORD:?set it}` fails if missing.
2. **Container environment**: `environment:` and `env_file:` set variables **inside** the container.

`docker compose config` prints the final, fully interpolated file, which is the best way to debug both.

### Multiple files, profiles and watch

- **Override files**: if `compose.override.yaml` exists, `docker compose up` merges it automatically on top of `compose.yaml`. Use it for dev-only settings. Choose files explicitly with `-f compose.yaml -f compose.prod.yaml`. Compose also has an `include:` key to pull in other compose files as sub-projects.
- **Profiles**: mark optional services (an admin UI, a load-test tool) with `profiles: [debug]`; they start only with `docker compose --profile debug up`.
- **Watch**: the `develop.watch` section and `docker compose watch` sync source files into running containers or rebuild when files change, giving live reload without bind-mounting the whole project.

```mermaid
flowchart LR
  subgraph net["Network: shop_default"]
    API["api :8000"] --> DB[("db :5432")]
    API --> R[("redis :6379")]
    W[worker] --> R
    W --> DB
  end
  H["Host browser"] -->|"localhost:8000"| API
  DB --- V[("volume: pgdata")]
```

### Compose vs other tools

| | `docker run` | Docker Compose | Kubernetes |
| --- | --- | --- | --- |
| Scope | One container | One app on one host | Many apps across many nodes |
| Config | CLI flags | `compose.yaml` | YAML manifests, Helm charts |
| Self-healing across machines | No | No (restart policy only) | Yes |
| Typical use | Quick experiments | Local dev, CI test stacks, small servers | Production at scale |

## Example

### 1. A two-service stack: web app plus Redis counter

```bash
mkdir counter && cd counter
cat > app.py <<'EOF'
import os, redis
from flask import Flask
app = Flask(__name__)
r = redis.Redis(host=os.getenv("REDIS_HOST", "redis"), port=6379)   # "redis" is the service name

@app.get("/")
def hit():
    return f"visits: {r.incr('hits')}\n"
EOF
printf 'flask==3.1.*\nredis==6.*\n' > requirements.txt
cat > Dockerfile <<'EOF'
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
CMD ["flask", "--app", "app", "run", "--host", "0.0.0.0", "--port", "5000"]
EOF

cat > compose.yaml <<'EOF'
services:
  web:
    build: .                 # build the image from ./Dockerfile
    ports:
      - "5000:5000"          # host:container, quoted so YAML never misreads it
    depends_on:
      - redis
  redis:
    image: redis:8-alpine    # no ports: only reachable by other services
EOF

docker compose up -d --build
docker compose ps --format "table {{.Service}}\t{{.State}}\t{{.Ports}}"
curl -s localhost:5000; curl -s localhost:5000
docker compose down
```

Expected output (abridged):

```text
 ✔ Network counter_default    Created
 ✔ Container counter-redis-1  Started
 ✔ Container counter-web-1    Started
SERVICE   STATE     PORTS
redis     running   6379/tcp
web       running   0.0.0.0:5000->5000/tcp
visits: 1
visits: 2
 ✔ Container counter-web-1    Removed
 ✔ Container counter-redis-1  Removed
 ✔ Network counter_default    Removed
```

The counter lives only in Redis's container memory, so `down` loses it. That leads to the next example.

### 2. A typical dev stack: API, Postgres with a volume, healthchecks, migrations and .env

```bash
cat > .env <<'EOF'
POSTGRES_PASSWORD=devsecret
API_TAG=dev
EOF
echo ".env" >> .gitignore                 # never commit real secrets
```

```yaml
# compose.yaml
name: shop

services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: shop
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}
      POSTGRES_DB: shop
    volumes:
      - pgdata:/var/lib/postgresql/data   # named volume survives "down"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U shop -d shop"]
      interval: 5s
      timeout: 3s
      retries: 10
    restart: unless-stopped

  migrate:
    image: postgres:17
    command: >
      psql postgresql://shop:${POSTGRES_PASSWORD}@db:5432/shop
      -c "CREATE TABLE IF NOT EXISTS orders(id serial primary key, item text);"
    depends_on:
      db:
        condition: service_healthy          # wait for real readiness, not just "started"

  api:
    image: ghcr.io/acme/shop-api:${API_TAG:-latest}
    environment:
      DATABASE_URL: postgresql://shop:${POSTGRES_PASSWORD}@db:5432/shop   # "db" = service name
    ports:
      - "8000:8000"
    depends_on:
      migrate:
        condition: service_completed_successfully   # run only after migrations exited 0

  adminer:
    image: adminer
    ports: ["8081:8080"]
    profiles: [debug]                       # only with --profile debug

volumes:
  pgdata:
```

```bash
docker compose config --services            # which services are active (profiles applied)
docker compose up -d db migrate             # start just these (the api image here is a placeholder)
docker compose logs migrate
docker compose exec db psql -U shop -d shop -c "INSERT INTO orders(item) VALUES ('book');"
docker compose down                         # removes containers and network, keeps the volume
docker compose up -d db && sleep 5
docker compose exec db psql -U shop -d shop -tAc "SELECT count(*) FROM orders;"
docker compose --profile debug up -d adminer   # optional DB UI on localhost:8081
docker compose down -v                      # -v also deletes named volumes: data gone
```

Expected output (abridged):

```text
db
migrate
api
 ✔ Container shop-db-1       Healthy
 ✔ Container shop-migrate-1  Started
migrate-1  | CREATE TABLE
INSERT 0 1
1
```

`config --services` does not list `adminer` because its profile is not active. The count is still 1 after `down`, because the data is in the `pgdata` volume; only `down -v` wipes it.

### 3. Real-world dev loop: live reload with watch and a production override

Add a `develop` section to a service you build locally (here, the Flask service from example 1), and keep production differences in a separate file.

```yaml
# compose.yaml (web service from example 1, extended)
services:
  web:
    build: .
    ports: ["5000:5000"]
    develop:
      watch:
        - action: sync               # copy changed files into the running container
          path: ./app.py
          target: /app/app.py
        - action: rebuild            # dependencies changed: rebuild the image
          path: requirements.txt
    command: ["flask", "--app", "app", "run", "--host", "0.0.0.0", "--port", "5000", "--debug"]
  redis:
    image: redis:8-alpine
```

```yaml
# compose.prod.yaml: merged on top for a single-server deployment
services:
  web:
    image: ghcr.io/acme/counter:1.3.0   # use a prebuilt, versioned image
    command: ["gunicorn", "-b", "0.0.0.0:5000", "app:app"]
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 256M                   # honoured by docker compose on a single host
  redis:
    restart: unless-stopped
    volumes: ["redisdata:/data"]
volumes:
  redisdata:
```

```bash
docker compose watch &                       # starts the stack and watches files (Compose 2.22+)
sleep 10 && curl -s localhost:5000
sed -i 's/visits:/hits:/' app.py              # edit code; watch syncs it, Flask debug reloads
sleep 3 && curl -s localhost:5000
kill %1 && docker compose down

# On the server (gunicorn would need adding to requirements.txt for this image):
docker compose -f compose.yaml -f compose.prod.yaml config --images   # images after merging
```

Expected output (abridged):

```text
visits: 1
hits: 2
ghcr.io/acme/counter:1.3.0
redis:8-alpine
```

`config` shows the merged result: the production file replaced the web image (and its command, visible with plain `config`). Note that the `develop` section is ignored outside `docker compose watch`, so the same base file serves both cases.

## Pitfalls

- **Using `localhost` to reach another service.** Inside a container, `localhost` is that container. Use the service name (`db`, `redis`) as the hostname.
- **Assuming `depends_on` waits for readiness.** The short form only orders container starts, so the API crashes on "connection refused" while Postgres initialises. Add a `healthcheck` and `condition: service_healthy`, and still make the app retry connections.
- **Running `docker compose down -v` casually.** `-v` deletes named volumes, which means your local database. Use plain `down` day to day.
- **Committing `.env` with real secrets.** It is read automatically and easy to forget. Add it to `.gitignore`, commit a `.env.example` with placeholders, and use Compose `secrets` or a secret manager for anything real.
- **Unquoted port mappings.** YAML can parse values like `22:22` as a base-60 number in older parsers. Always quote: `"2222:22"`.
- **Expecting code changes to appear without a rebuild.** With `build:` and no bind mount or watch, the image contains the old code. Run `docker compose up --build`, or use `docker compose watch` in development.
- **Treating Compose as a production cluster.** It runs on one host, with no cross-node scheduling or rolling updates. That is fine for small apps; beyond that, use Kubernetes or a managed container service.

> **Note:** Services talk to each other by **service name** on the project network; `ports` is only for reaching them from your host. Most Compose confusion comes from mixing those two up.

## Revision questions

<details>
<summary>What is the difference between `docker compose down` and `docker compose down -v`?</summary>

Both stop and remove the project's containers and networks. Only `-v` also removes the named volumes declared in the file (and anonymous volumes), deleting persistent data such as database files.

</details>

<details>
<summary>Why might an API service crash on startup even with `depends_on: [db]`?</summary>

The short form of `depends_on` only waits for the db container to start, not for Postgres to accept connections. Use a healthcheck on `db` with `condition: service_healthy`, and add connection retries in the app for robustness.

</details>

<details>
<summary>How do `.env` and `environment:` differ?</summary>

The `.env` file next to the compose file feeds `${VAR}` interpolation in the compose file itself. `environment:` (and `env_file:`) set variables inside the container at runtime. A value in `.env` reaches the container only if the compose file references it.

</details>

<details>
<summary>What would happen if two projects on the same machine both publish `"5432:5432"`?</summary>

The second `up` fails with a "port is already allocated" (address already in use) error, because only one process can bind host port 5432. Either change the host side (`"5433:5432"`) or do not publish the database port at all if only other services need it.

</details>

<details>
<summary>When would you use profiles instead of a separate compose file?</summary>

When a service is optional but belongs with the stack, such as a database UI, a mail catcher or a load generator. Profiles keep it in the same file but off by default, enabled with `--profile name`. Override files are better for changing settings of the same services between environments.

</details>

<details>
<summary>Practical: add a Redis service to a compose file so data survives restarts and the API waits for it to be healthy.</summary>

```yaml
services:
  redis:
    image: redis:8-alpine
    command: ["redis-server", "--appendonly", "yes"]   # persist to disk
    volumes: ["redisdata:/data"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      retries: 5
  api:
    depends_on:
      redis:
        condition: service_healthy
volumes:
  redisdata:
```

</details>

## Related

- [[docker-basics]]
- [[dockerfile-best-practices]]
- [[ci-cd-pipelines]]
- [[kubernetes-basics]]
- [[backend/databases-relational]]
