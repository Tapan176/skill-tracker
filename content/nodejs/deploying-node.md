---
title: "Deploying Node in production"
summary: "Running Node reliably: NODE_ENV, process managers (pm2, systemd), a Docker image for Node, graceful shutdown on SIGTERM, health checks, zero-downtime restarts and rolling deploys, plus serverless and PaaS options."
parent: null
order: 110
level: advanced
tags: [nodejs, deployment, docker, devops]
updated: 2026-12-08
sources:
  - https://nodejs.org/en/learn/getting-started/nodejs-the-difference-between-development-and-production
  - https://pm2.keymetrics.io/docs/usage/cluster-mode/
  - https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html
  - https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md
  - https://nodejs.org/api/process.html#signal-events
  - https://nodejs.org/api/http.html#serverclosecallback
  - https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html
  - https://cloud.google.com/run/docs/tips/nodejs
---

## TL;DR

Running `node server.js` in a terminal is not deployment. In production you need: `NODE_ENV=production` and only production dependencies; something that **restarts** the process when it crashes (systemd, pm2, or a container orchestrator); **graceful shutdown** so a deploy finishes in-flight requests instead of cutting them off; **health checks** so the platform knows when your app is alive and ready; and a rollout strategy that starts the new version before stopping the old one. You can run all of that yourself on a server, in Docker, or hand most of it to a PaaS or serverless platform.

## Core idea

### What changes between development and production

In development you want fast feedback: restart on save, verbose errors, readable logs. In production you want **reliability, security and efficiency**.

- **`NODE_ENV=production`**: a convention (not a Node feature) that libraries read. Express then caches view templates and sends less verbose errors, and many libraries skip development-only checks. Set it in your environment, not in code. Also install only runtime packages: `npm ci --omit=dev` (see [[npm-packages]]), which uses the lockfile for exact versions.
- **Configuration from the environment**: ports, database URLs and secrets come from environment variables, never from files committed to git (see [[security-node]]). Validate them at startup and exit if one is missing.
- **Logs to stdout as JSON**, collected by the platform ([[logging-debugging-node]]).
- **Use a current LTS release**. Node uses even-numbered major versions for **LTS** (Long-Term Support) releases, which get security fixes for about 30 months; odd-numbered ones are short-lived. Pin the version in your Dockerfile or `.nvmrc`, and check the release schedule at nodejs.org so you upgrade before end of life.
- **Do not terminate TLS or serve static files in Node.** Put a reverse proxy (nginx, Caddy, a cloud load balancer) in front for HTTPS, compression, caching and slow-client protection.

### Keeping the process alive: process managers

A Node process that throws an uncaught exception exits, and nothing restarts it. A **process manager** (also called a **supervisor**) starts your app, restarts it on crash, starts it at boot and collects logs.

| Option | Good for | Notes |
| --- | --- | --- |
| **systemd** | A single Linux server or VM | Already installed on most Linux distributions. Declarative unit file, `journalctl` logs, hardening options |
| **pm2** | Quick setups, running several copies | `pm2 start`, `pm2 logs`, `pm2 reload`. **Cluster mode** runs one worker per CPU core and reloads them one at a time |
| **Docker restart policy or an orchestrator** (Kubernetes, ECS, Nomad) | Containerised apps | The platform restarts crashed containers, so you do not run pm2 inside a container |
| **nodemon / `node --watch`** | Development only | Restarts on file changes, not for production |

Note that a single Node process uses one CPU core for JavaScript. To use all cores on a server, run one process per core: with pm2 cluster mode, with Node's `cluster` module ([[worker-threads-cluster]]), or by running several containers behind a load balancer. In Kubernetes the usual approach is one process per container and many replicas.

### Docker for Node

A **container** packages your app, its Node version and its dependencies into an **image**, so it runs identically on your laptop and the server. Key practices for a Node image (see [[devops/docker-basics]] and [[devops/dockerfile-best-practices]]):

- **Multi-stage build**: compile or install with all tools in one stage, then copy only the result into a small final stage.
- **Small base**: `node:24-slim` (Debian, safest default) or `node:24-alpine` (smaller, but uses musl instead of glibc, which can break native modules).
- **Layer caching**: copy `package.json` and the lockfile first, run `npm ci`, and only then copy source code, so dependencies are not reinstalled on each code change.
- **`USER node`**: the official image includes a non-root user.
- **`CMD ["node", "server.js"]`** in exec form (a JSON array), **not** `npm start` or the shell form. `npm` and a shell sit in front of Node and often do not forward `SIGTERM`, so your graceful shutdown never runs. Also make sure signals reach Node: use `docker run --init` or an init such as `tini`, because the process with ID 1 in a container does not get default signal handling.
- **`.dockerignore`** with `node_modules`, `.git` and `.env`.

### Graceful shutdown

Every deploy, scale-down or crash restart tells your process to stop. Platforms send **SIGTERM** (a polite "please stop") and, after a grace period (10 seconds by default for `docker stop`, 30 for Kubernetes), **SIGKILL**, which cannot be caught. If you ignore SIGTERM, in-flight requests are cut off and users see errors. **Graceful shutdown** means:

1. On SIGTERM, mark yourself **not ready** so the load balancer stops sending new traffic.
2. Stop accepting new connections: `server.close()`. It lets existing requests finish; in Node 19 and later it also closes idle keep-alive connections, and `server.closeIdleConnections()` does so explicitly.
3. Wait for in-flight work, then close dependencies (database pool, Redis, queue consumers) and flush logs.
4. Exit with code 0. Set a **force timer** shorter than the platform's grace period that exits with 1 if draining hangs.

```mermaid
sequenceDiagram
  participant P as Platform
  participant N as Node process
  participant LB as Load balancer
  P->>N: SIGTERM
  N->>N: mark not ready, server.close
  LB->>N: readiness check fails
  Note over LB: stop routing new requests
  N->>N: finish in-flight requests
  N->>N: close DB pool, flush logs
  N-->>P: exit 0
  P->>N: SIGKILL only if still alive after grace period
```

### Health checks

A **health check** is an endpoint the platform polls. Two kinds, used by Kubernetes and most load balancers:

- **Liveness** (`/healthz`): "is the process working at all?" If it fails repeatedly, the platform restarts it. Keep it cheap and independent of the database; otherwise a database outage makes every instance restart and makes things worse.
- **Readiness** (`/readyz`): "can I take traffic right now?" Returns 503 during startup, during shutdown, or when a critical dependency is down. A failing readiness check only removes the instance from rotation; it does not restart it.

### Zero-downtime restarts and rollouts

**Zero downtime** means users never see an error during a deploy. The principle: start the new version, wait until it is ready, send it traffic, then drain and stop the old one.

```mermaid
flowchart LR
  A["v1 running x3"] --> B["Start v2 instance"]
  B --> C{"v2 ready?"}
  C -->|yes| D["Route traffic to v2"]
  C -->|no| E["Abort and keep v1"]
  D --> F["SIGTERM one v1 instance"]
  F --> G["v1 drains and exits"]
  G --> H["Repeat until all are v2"]
```

Ways to do this:

- **pm2 cluster mode**: `pm2 reload app` restarts workers one at a time, always keeping some alive (`pm2 restart` kills them all at once, so use `reload`). Reloads rely on your app handling shutdown and, optionally, signalling readiness.
- **Rolling update** (Kubernetes, ECS, most PaaS): replace instances gradually, gated by readiness checks.
- **Blue-green**: run the new version beside the old one, then switch the load balancer in one step; instant rollback by switching back.

All of these mean **two versions run at the same time for a while**, so database migrations must be backward compatible (add a column first, remove old columns in a later release). See [[databases-node]] and [[devops/deployment-strategies]]. Long-lived WebSocket connections will drop on each deploy, so clients must reconnect ([[websockets-node]]).

### Serverless and PaaS

You do not have to run servers at all.

| Model | Examples | You manage | Good for | Watch out for |
| --- | --- | --- | --- | --- |
| **PaaS** (platform as a service) | Render, Railway, Fly.io, Heroku, DigitalOcean App Platform | Code and config; platform builds and runs it | Most web apps and APIs: git push to deploy, built-in TLS, rolling deploys and health checks | Cost at scale; your app must listen on the port in `PORT` |
| **Serverless containers** | Google Cloud Run, AWS App Runner, Azure Container Apps | A container image | Normal HTTP servers that scale to zero | Cold starts, per-instance concurrency, no local disk persistence |
| **Functions** (FaaS) | AWS Lambda, Vercel Functions, Netlify Functions | A handler function, not a server | Bursty or event-driven work, small APIs | Cold starts, execution time limits, **database connection storms** (use a pooler or proxy), no long-lived WebSockets |
| **Edge runtimes** | Cloudflare Workers, Vercel Edge, Deno Deploy | Small handlers | Low-latency global logic | Not full Node: limited APIs, no native modules (Workers offers a Node compatibility layer) |
| **VM or bare metal with systemd** | Any cloud VM | Everything | Full control, predictable cost | You own patching, scaling and monitoring |

In serverless, there is no process manager, no graceful shutdown of your own, and no long-lived state: the platform starts and stops instances for you. Keep the handler stateless, reuse expensive objects (database client) by creating them outside the handler so warm invocations share them, and keep dependencies small to reduce cold-start time.

## Explained simply

Think of your app as a food truck.

- **`NODE_ENV=production`** is switching from rehearsal mode to opening day: the chalkboard scribbles are gone, the menu is fixed.
- **A process manager** is a manager who, when the cook faints, immediately puts a new cook at the grill, and unlocks the truck every morning.
- **Docker** is a pre-packed truck: the same kitchen, same stove, same ingredients, parked anywhere.
- **Graceful shutdown** is closing time done properly: you flip the sign to "closed" (not ready), finish the orders already on the grill, wash up (close the database), then lock the door. A forced shutdown is cutting power mid-order.
- **A health check** is the inspector asking "open for business?" The truck says yes only when the grill is hot (ready), and is towed away only if it does not answer at all (liveness).
- **Zero-downtime deploy** is parking a fresh truck next to the old one, waiting until its grill is hot, pointing customers to it, then letting the old truck finish its queue and drive away.
- **Serverless** is a pop-up stand that appears when a customer shows up, so you pay only while serving, but the first customer waits for setup (a cold start).

## Example

### Example 1: a server with graceful shutdown and health checks

```js
// server.mjs
import { createServer } from 'node:http';

let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  if (req.url === '/healthz') return res.end('alive\n');          // liveness: process is running
  if (req.url === '/readyz') {                                     // readiness: should I get traffic?
    res.statusCode = ready && !shuttingDown ? 200 : 503;
    return res.end(res.statusCode === 200 ? 'ready\n' : 'not ready\n');
  }
  if (req.url === '/slow') {                                       // simulates a request that is in flight
    await new Promise((r) => setTimeout(r, 3000));
    return res.end('slow done\n');
  }
  res.end('hello\n');
});

async function shutdown(signal) {
  if (shuttingDown) return;                  // ignore repeated signals
  shuttingDown = true;                       // readiness now returns 503
  console.log(`${signal} received, draining`);
  const force = setTimeout(() => {           // safety net: must be below the platform grace period
    console.error('forced exit after timeout');
    process.exit(1);
  }, 10_000);
  force.unref();                             // do not keep the process alive just for this timer
  server.close((err) => {                    // callback runs after all connections end
    // await db.end(); await redis.quit(); flush logs here
    console.log('closed cleanly');
    process.exit(err ? 1 : 0);
  });
  server.closeIdleConnections();             // drop idle keep-alive sockets so close() can finish
}

process.on('SIGTERM', () => shutdown('SIGTERM')); // sent by docker stop, Kubernetes, systemd, pm2
process.on('SIGINT', () => shutdown('SIGINT'));   // Ctrl+C in a terminal

server.listen(Number(process.env.PORT ?? 3005), () => {
  ready = true;
  console.log('listening on', process.env.PORT ?? 3005);
});
```

```bash
node server.mjs &                              # start and remember the PID via $!
PID=$!; sleep 1
curl -s localhost:3005/readyz                  # ready
curl -s localhost:3005/slow &                  # a request still running when we stop
sleep 0.5; kill -TERM $PID                     # what a deploy does
wait
```

Expected output (the in-flight `/slow` request completes before the process exits):

```text
listening on 3005
ready
SIGTERM received, draining
slow done
closed cleanly
```

### Example 2: a production Dockerfile and compose healthcheck

```dockerfile
# Dockerfile
# ---- build stage: full toolchain ----
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci                      # exact versions from the lockfile, including dev dependencies
COPY . .
RUN npm run build               # for TypeScript or bundled apps; remove if you run plain JS
RUN npm prune --omit=dev        # leave only production dependencies in node_modules

# ---- runtime stage: small and unprivileged ----
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json ./
USER node                       # never run as root
EXPOSE 3000
# Node 24 has global fetch; exit code 1 marks the container unhealthy
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://localhost:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]  # exec form so SIGTERM reaches Node directly
```

```yaml
# compose.yaml
services:
  api:
    build: .
    init: true                  # tiny init as PID 1 forwards signals and reaps zombies
    ports: ["3000:3000"]
    environment:
      PORT: "3000"
      DATABASE_URL: ${DATABASE_URL}   # injected from the environment, not baked into the image
    restart: unless-stopped     # restart on crash or reboot
    stop_grace_period: 20s      # time between SIGTERM and SIGKILL
```

```bash
docker compose up --build -d
docker compose ps               # STATUS shows "(healthy)" once /healthz answers
docker compose stop api         # sends SIGTERM and waits for graceful shutdown
```

Expected output of `docker compose ps` after about 15 seconds (columns shortened):

```text
NAME      SERVICE   STATUS                    PORTS
app-api   api       Up 15 seconds (healthy)   0.0.0.0:3000->3000/tcp
```

### Example 3: systemd unit and pm2 cluster mode

On a plain Linux server, systemd supervises the process. Create `/etc/systemd/system/myapp.service`:

```ini
[Unit]
Description=My Node app
After=network-online.target
Wants=network-online.target

[Service]
User=myapp                      # dedicated unprivileged user
WorkingDirectory=/srv/myapp
EnvironmentFile=/etc/myapp.env  # NODE_ENV=production, DATABASE_URL=..., chmod 600
ExecStart=/usr/bin/node dist/server.js
Restart=on-failure              # restart on crash, not on a clean exit
RestartSec=2
KillSignal=SIGTERM              # graceful shutdown signal (the default)
TimeoutStopSec=20               # then SIGKILL
NoNewPrivileges=true            # basic hardening
ProtectSystem=full

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now myapp     # start now and at every boot
systemctl status myapp                # Active: active (running)
journalctl -u myapp -f                # follow the app's stdout and stderr
```

Alternatively, pm2 gives you one worker per CPU core and rolling reloads with a short config file:

```js
// ecosystem.config.cjs
module.exports = {
  apps: [{
    name: 'api',
    script: 'dist/server.js',
    exec_mode: 'cluster',       // uses Node's cluster module to share one port
    instances: 'max',           // one worker per CPU core
    env: { NODE_ENV: 'production', PORT: 3000 },
    kill_timeout: 20000,        // ms to wait after SIGINT before SIGKILL
    max_memory_restart: '500M', // recycle a worker that leaks past this size
  }],
};
```

```bash
npm i -g pm2
pm2 start ecosystem.config.cjs        # start all workers
pm2 reload api                        # zero-downtime restart, one worker at a time
pm2 startup && pm2 save               # print a command that installs boot-time start, then save the process list
pm2 logs api
```

`pm2 start` prints a table with one row per worker, each `online`.

> **Note:** pm2 sends SIGINT first (not SIGTERM) when stopping, so handle both signals as shown in Example 1.

## Pitfalls

- **Running with `npm start` as the container command.** `npm` and shells often swallow SIGTERM, so shutdown never runs and the platform kills you after the timeout. Use `CMD ["node", "server.js"]` in exec form, and `init: true` or `--init`.
- **No graceful shutdown.** Deploys then produce a burst of 502s and half-finished writes. Handle SIGTERM, drain, close the pool, and add a force-exit timer.
- **Liveness checks that depend on the database.** A short database outage restarts every instance at once. Make liveness trivial and put dependency checks in readiness.
- **Hard-coded port or host.** PaaS platforms assign the port through `PORT`, and containers must listen on `0.0.0.0` (not `127.0.0.1`) to be reachable from outside. Read `process.env.PORT` and bind accordingly.
- **Secrets baked into images or committed `.env` files.** Anyone with the image can read them. Inject at runtime through environment variables or the platform's secret store.
- **Running as root and with dev dependencies.** It enlarges the attack surface and image size. Use `USER node` and `npm ci --omit=dev`.
- **Incompatible migrations during rolling deploys.** Old and new code run side by side; a migration that drops a column breaks the old version. Use expand-then-contract changes.
- **Using `pm2 restart` in production.** It drops all workers at once. Use `reload`, and skip pm2 inside Kubernetes, where the orchestrator already supervises containers.

## Revision questions

<details>
<summary>What does NODE_ENV=production actually do?</summary>

Node itself does not change behaviour; it is a convention that libraries read. Frameworks like Express enable caching and hide verbose error output, and many packages skip development checks, which improves performance. It does not install packages, so also use `npm ci --omit=dev`.

</details>

<details>
<summary>Describe the steps of a graceful shutdown in a Node HTTP server.</summary>

On SIGTERM: mark the app not ready so the load balancer stops sending traffic, call `server.close()` (and close idle connections) to stop accepting new ones while in-flight requests finish, then close database pools and other resources and flush logs, and exit with code 0. Add a force timer, shorter than the platform's kill timeout, that exits with code 1 if draining hangs.

</details>

<details>
<summary>What is the difference between a liveness check and a readiness check?</summary>

Liveness asks whether the process is working at all; failing repeatedly causes the platform to restart it, so it should be cheap and not depend on external services. Readiness asks whether the instance can serve traffic right now; failing removes it from the load balancer rotation without restarting, which suits startup, shutdown and dependency outages.

</details>

<details>
<summary>Why is `CMD ["node", "server.js"]` preferred over `CMD npm start` in a Dockerfile?</summary>

Exec form runs Node directly as the container's main process, so SIGTERM from `docker stop` or Kubernetes reaches your shutdown handler. `npm start` or shell form puts extra processes in between that often do not forward signals, so the container is killed hard after the timeout.

</details>

<details>
<summary>How do you achieve zero-downtime deployments, and what must you watch out for in the database?</summary>

Start new instances first, wait for their readiness check, shift traffic, then drain and stop old instances (rolling, blue-green or canary, or `pm2 reload` on one host). Because old and new versions run together, migrations must be backward compatible: add before use, and remove old columns only in a later release.

</details>

<details>
<summary>When would you choose serverless functions, a PaaS, or a VM with systemd for a Node app?</summary>

Functions suit bursty, event-driven or small stateless APIs where you want scale-to-zero, accepting cold starts, time limits and connection management concerns. A PaaS suits most web apps wanting git-push deploys with managed TLS and rolling updates. A VM with systemd suits teams wanting full control and predictable cost, who handle patching, scaling and monitoring themselves.

</details>

## Related

- [[logging-debugging-node]] for structured logs that platforms can collect
- [[security-node]] for secrets, non-root users and dependency hygiene
- [[databases-node]] for connection pools and migrations during rollouts
- [[websockets-node]] for reconnects and sticky sessions behind load balancers
- [[worker-threads-cluster]] for using every CPU core with the cluster module
- [[performance-node]] for sizing and finding bottlenecks before you scale
- [[http-module]] for the `server.close()` behaviour behind graceful shutdown
- [[devops/docker-basics]] for container fundamentals
- [[devops/dockerfile-best-practices]] for image size and caching
- [[devops/deployment-strategies]] for rolling, blue-green and canary releases
- [[devops/ci-cd-pipelines]] for automating builds and deploys
