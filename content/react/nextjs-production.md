---
title: "Next.js in production"
summary: "Taking a Next.js 16 app live: proxy.ts (ex-middleware), auth patterns, next/image and next/font, environment variables, deployment targets (Vercel, Node, Docker standalone, static export, adapters), caching in multi-instance setups and performance."
parent: nextjs-app-router
order: 40
level: advanced
tags: [nextjs, deployment, docker, performance]
updated: 2026-12-09
sources:
  - https://nextjs.org/docs/app/guides/self-hosting
  - https://nextjs.org/docs/app/api-reference/file-conventions/proxy
  - https://nextjs.org/docs/app/getting-started/deploying
  - https://nextjs.org/docs/app/guides/data-security
  - https://nextjs.org/docs/app/api-reference/components/image
  - https://nextjs.org/docs/app/api-reference/components/font
---

## TL;DR

Production Next.js is mostly decisions about four things: where code runs (deployment target), who is allowed in (auth enforced close to the data, with `proxy.ts` as only a first filter), what ships to the browser (images, fonts, bundles, `NEXT_PUBLIC_` variables inlined at build time) and how caches behave across instances. As of December 2026 (Next.js 16) `middleware.ts` is renamed `proxy.ts` and runs on the Node.js runtime by default.

## Explained simply

### The problem, before any jargon

On your laptop, `next dev` hides almost every hard question. There is one process, one user (you), no attackers, every page rebuilds instantly, and the "server" and the "browser" sit on the same machine. Going live changes all of that. You must decide where the code actually runs. Real users arrive, some of whom will try URLs they should not see. Images and fonts that loaded instantly on localhost now cross slow mobile networks. Settings like database passwords must reach the server without leaking into the browser. And if you run three copies of the app behind a load balancer, each copy has its own memory, so they can disagree about what is cached.

Taking Next.js to production is mostly making four decisions well: **where code runs**, **who is allowed in**, **what ships to the browser**, and **how caches behave across copies**. As of December 2026 this means Next.js 16.

### The picture to keep in your head

Think of opening a shop.

- The building you rent is the **deployment target**. **Vercel** is a unit in a managed mall: the landlord handles electricity, security cameras and expansion. A **Node.js server** (`next build` then `next start`) is a shop you run yourself. **Docker** is a shipping container you can drop in any yard (Kubernetes, Cloud Run, Fly.io); Next.js builds a slim one with `output: "standalone"`. A **static export** is a market stall that sells only pre-packed goods: plain HTML files on a CDN, with no server code at all.
- The doorman is **`proxy.ts`** (called `middleware.ts` before Next.js 16): code that runs before a request reaches any page, and can redirect, rewrite or add headers. The doorman glances at tickets. Quick and useful, but not who guards the safe.
- The till and the safe are the **data access layer (DAL)**: a set of server-only functions that every database read or write must go through, and that check who you are and whether this record is yours.
- Two words for the guard's job: **authentication** proves who you are; **authorisation** decides what you may touch. Your login state is a **session**, usually remembered by a cookie.
- The shop sign is your images and fonts. `next/image` resizes images and converts them to modern formats; `next/font` downloads fonts at build time and serves them yourself. Both stop the page from jumping around as things load.
- Price labels are **environment variables**. Public ones, whose names start with `NEXT_PUBLIC_`, are printed onto the signs when the shop is fitted out (copied into the JavaScript at `next build`), so changing them means reprinting. Secret ones, like `DATABASE_URL`, stay in the back office: the server reads them and they never reach the browser.
- Each branch of a chain keeping its own stockroom is the **cache** problem: with several instances, each one has its own copy unless you give them a shared store.

### Step by step: one request to a protected page

A user opens `/dashboard/invoices/42`. Follow the request through each layer.

1. **The proxy runs first.** It checks whether a `session` cookie exists, without touching the database. No cookie: it redirects to `/login?next=/dashboard/invoices/42`. Cookie present: it lets the request through. This is an **optimistic** check: cheap, but a forged or expired cookie would pass it.
2. **The page renders on the server.** It calls `getInvoice("42")` from the DAL.
3. **The DAL verifies the session.** `verifySession()` reads the cookie and looks it up in the database (or checks a signed token). Expired or forged: redirect to login. Valid: it now knows `userId = 7`.
4. **The DAL checks ownership.** It loads invoice 42 and compares `invoice.ownerId` with `7`. If invoice 42 belongs to user 9, it returns `null` and the page shows "not found". This is the authorisation step.
5. **The page streams HTML to the browser.** Slow parts wrapped in `<Suspense>` arrive later without blocking the rest.

| Visitor | Proxy (step 1) | DAL session (step 3) | Ownership (step 4) | Result |
| --- | --- | --- | --- | --- |
| No cookie | redirect | (not reached) | (not reached) | login page |
| Forged cookie | passes | fails | (not reached) | login page |
| User 9 asking for user 7's invoice | passes | passes | fails | not found |
| User 7 | passes | passes | passes | invoice shown |

The second and third rows are the important ones: the proxy let both through, and only the DAL stopped them. There is another reason proxy alone is not enough. A **Server Action** (a server function your forms call directly) is a POST to a page route, and a proxy `matcher` that skips that route also skips the action. If every data function goes through the DAL, every path is covered.

### Environment variables: build time versus run time

You build one Docker image and want to run it in staging and then in production. The database password is a normal server variable, so you pass a different `DATABASE_URL` to each container at run time, and it works. But if the image was built with `NEXT_PUBLIC_API_BASE=https://staging-api...`, that URL is now baked into the JavaScript files inside the image. Production would call the staging API. The fix: pass public values as build arguments and build once per environment, or keep such values server-side. And never put a secret in a `NEXT_PUBLIC_` variable, because every visitor can read it.

### Several copies of the app

On a single server, Next.js keeps its cache on that server's disk and memory (memory defaults to 50 MB). Run three pods and each has its own cache, so after one pod refreshes a page, the other two may keep serving the old version. Give them a shared cache handler backed by Redis or object storage. Also give every instance the same `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, so a Server Action started on one pod can be completed on another. If you put nginx in front, turn off response buffering, or streamed pages arrive all at once instead of piece by piece.

### Choosing where to run

- Want the shortest path, with a preview URL for every pull request: Vercel.
- Want predictable cost and your own infrastructure: Docker with `output: "standalone"`.
- Content that is the same for everyone and changes only on deploy (docs, blogs): static export. You lose proxy, Server Actions, cookies-based rendering and the built-in image optimiser.

### How you will use this

- Before launch, check: every data read goes through a DAL that verifies the session and ownership, and proxy is only a convenience redirect.
- Add a `matcher` to `proxy.ts` that skips `_next/static`, `_next/image` and public files.
- Allow external image hosts in `images.remotePatterns`; mark the main above-the-fold image as priority.
- Grep for `NEXT_PUBLIC_` and confirm none of those values is secret; add `import "server-only"` to modules that touch secrets.
- Running more than one instance: shared cache handler, shared encryption key, and a graceful shutdown of 10 to 30 seconds.
- Measure Core Web Vitals (LCP, INP, CLS) from real users before and after changes.

## Core idea

### Deployment targets: every option

Next.js supports several ways to run. Pick based on which features you need (server rendering, Server Actions, image optimisation, proxy, ISR).

| Target | What it is | Supports server features? | Good for | Watch out for |
| --- | --- | --- | --- | --- |
| Vercel (managed platform) | Git-push deploys, per-route serverless compute, global CDN, built-in image optimisation and cache | Yes, all | Fastest path, preview deployments per pull request | Cost at scale, vendor-specific features |
| Node.js server (`next build` then `next start`) | One long-running Node process on a VM or PaaS | Yes, all | Simple self-hosting, predictable cost | You manage scaling, TLS, restarts; put a reverse proxy in front |
| Docker container (`output: "standalone"`) | Minimal image with a traced `server.js` | Yes, all | Kubernetes, ECS, Cloud Run, Fly.io, any container host | Multi-instance cache and encryption key (below) |
| Static export (`output: "export"`) | Plain HTML/CSS/JS in `out/` | No: no proxy, Server Actions, cookies/headers-based rendering, ISR or default image optimiser | Docs sites, CDN-only hosting (this site is one) | Needs a custom image loader; dynamic routes need `generateStaticParams` |
| Adapters (deployment adapter API) | Platform-specific packages that map the build output to a provider (for example edge or serverless platforms) | Depends on the adapter | Non-Vercel serverless/edge platforms | Feature parity varies; check the provider's docs |
| Serverless functions (AWS Lambda, Cloudflare Workers via adapters) | Per-request compute | Mostly | Spiky traffic, scale-to-zero | Cold starts, ephemeral in-memory cache, limited Node APIs on some runtimes |

### proxy.ts (formerly middleware)

**Proxy** is code that runs before a request reaches your routes, at the network boundary. In Next.js 16.0 the `middleware` file convention was deprecated and renamed `proxy` (migrate with `npx @next/codemod@canary middleware-to-proxy .`). Key facts:

- The file is `proxy.ts` at the project root (or in `src/`), exporting a function named `proxy` (or a default export) and an optional `config.matcher`.
- It runs on the **Node.js runtime** by default; you cannot set `runtime` in it. (Middleware could use Node.js from 15.5 as stable; before that it ran on the Edge runtime.)
- It can **redirect**, **rewrite**, set request/response headers and cookies, or return a response directly.
- Without a `matcher` it runs on every request, including `_next/static`, `_next/image` and `public/` files. Use a negative-lookahead matcher so you do not block assets.
- It is unsupported in static export.
- Docs describe it as a last resort: prefer redirects/rewrites in `next.config`, or logic in layouts and data access code, where possible.
- Server Actions are POSTs to a page route; a matcher that excludes the route also skips them. So proxy must never be your only auth check.

Typical legitimate uses: locale redirects, A/B test rewrites, cheap optimistic "is there a session cookie?" redirects, adding a CSP nonce header, bot blocking, simple logging.

### Authentication and authorisation patterns

Terms: **authentication (authn)** proves who you are; **authorisation (authz)** decides what you may do. A **session** is server-recognised login state, usually stored in a cookie holding either a random ID (looked up in a database or Redis) or a signed/encrypted token (**JWT** or similar).

Layers of checks, from cheap to authoritative:

```mermaid
flowchart LR
  R["Request"] --> P["proxy.ts: optimistic cookie check"]
  P --> L["Layout or page: verify session"]
  L --> D["Data access layer: auth + ownership check"]
  D --> DB[("Database")]
  A["Server Action or route handler"] --> D
```

| Pattern | What it does | Strength | Weakness |
| --- | --- | --- | --- |
| Optimistic check in proxy | Redirect to `/login` if no session cookie, without a database call | Fast, avoids rendering protected pages for anonymous users | Not secure alone; bypassable, does not cover Server Actions reliably |
| Check in layout/page (Server Component) | Read session via `cookies()`, redirect or render 404 | Close to the UI | Layouts do not re-render on every client navigation, so a layout check can be skipped; check in each page or in the data layer |
| Data access layer (DAL) | Every data function calls `verifySession()` and enforces ownership; marked `server-only` | The authoritative check; reused by components, actions and route handlers | Discipline: every read/write must go through it |
| Row-level security in the database | Database enforces per-user row access (for example Postgres RLS) | Defence in depth | More setup, harder to debug |

Library choices: **Auth.js (NextAuth)**, **Better Auth**, **Clerk**, **Supabase Auth**, **Firebase Auth** or a hand-rolled session (database sessions + `HttpOnly`, `Secure`, `SameSite=Lax` cookies). Hand-rolling crypto and password storage is error-prone; use a maintained library and a proven password hash (Argon2id or bcrypt). Related protocol knowledge lives in [[backend/auth]] and [[backend/oauth-oidc]].

### Images

`next/image` serves resized, modern-format images (WebP, optionally AVIF), prevents layout shift by requiring `width`/`height` (or `fill`), lazy-loads by default and caches the optimised variants.

- Remote images must be allowed in `images.remotePatterns` (protocol, hostname, optionally pathname), otherwise the optimiser refuses them. This stops anyone using your server as an open image resizer.
- Mark the **LCP** (Largest Contentful Paint) image with `priority` (in newer versions you can use `preload`; check the version docs) so it is not lazy-loaded.
- Use `sizes` with responsive layouts so the browser picks the right candidate.
- Self-hosting: optimisation works with `next start` using sharp; on glibc Linux you may need allocator tweaks to avoid memory growth. You can also set a custom `loader` to send images to a CDN or image service, or set `unoptimized`.
- Optimised images are cached; control the lifetime with `images.minimumCacheTTL`.

### Fonts

`next/font` (`next/font/google` or `next/font/local`) downloads Google fonts at build time and self-hosts them, adds `size-adjust` fallback metrics to avoid layout shift, and avoids runtime requests to Google. Apply the generated `className` on `<html>` or `<body>`, or use the CSS variable option with Tailwind.

### Environment variables

| Kind | Syntax | When read | Visible to browser? |
| --- | --- | --- | --- |
| Server-only | `DATABASE_URL`, `STRIPE_SECRET` | Runtime on the server (when rendering is dynamic) | No |
| Public | `NEXT_PUBLIC_API_BASE` | **Inlined into the JS bundle at `next build`** | Yes |

Consequences: changing a `NEXT_PUBLIC_` variable requires a rebuild; one Docker image cannot be promoted from staging to production if it contains inlined public values for staging. For server values to be read at runtime rather than frozen at build, read them in dynamic rendering (after `await connection()` or inside a runtime-API scope). Files load in this order of precedence: `process.env`, `.env.$(NODE_ENV).local`, `.env.local` (not in test), `.env.$(NODE_ENV)`, `.env`. Never commit `.env.local`; never prefix a secret with `NEXT_PUBLIC_`. Add `import "server-only"` to modules that touch secrets so the build fails if a Client Component imports them.

### Docker with standalone output

Setting `output: "standalone"` makes `next build` trace the files each route needs and emit `.next/standalone/` with a minimal `server.js`, so images do not need the whole `node_modules`. You must copy `public/` and `.next/static/` yourself (they are expected to be served by a CDN, but can be served by the server too).

### Caching in multi-instance deployments

This is where production differs sharply from `next dev`:

- The default Next.js server cache lives on each instance's disk and memory (memory defaults to 50 MB). Each Kubernetes pod keeps its own copy, so one pod may serve stale pages after another has revalidated.
- Provide a shared `cacheHandler` (for ISR and fetch caching) and/or `cacheHandlers` (for `"use cache"`), backed by Redis or object storage; use `"use cache: remote"` when you need durable shared entries. Handlers must serialise `Buffer` and `Map` values, index tags in the shared store and coordinate `revalidateTag` across instances (a `refreshTags()` hook).
- Set a consistent `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` for every instance and a `deploymentId` (or consistent build ID) so rolling deployments detect version skew and force a hard navigation rather than a broken client transition.
- Streaming must not be buffered: with nginx set `X-Accel-Buffering: no`; ensure load balancers pass chunked responses. Without it Suspense and Partial Prerendering lose their benefit.
- Put a reverse proxy in front for slow-request protection, size limits and rate limiting. On shutdown send `SIGTERM` and allow a drain period (10 to 30 seconds recommended) so in-flight requests and `after()` callbacks finish.

See [[nextjs-data-caching]] for the cache model itself.

### Performance checklist

- **Measure first**: Core Web Vitals (LCP, INP, CLS) from real users (`useReportWebVitals`, Vercel Analytics, your RUM tool) and Lighthouse locally.
- **Ship less JavaScript**: keep components Server Components by default; push `"use client"` to small leaves; check bundles with `@next/bundle-analyzer` (or the Turbopack analyzer in newer versions).
- **Stream**: put `<Suspense>` around slow data so the shell appears first ([[react-concurrent]]).
- **Cache**: `"use cache"` for shared data; CDN for static assets and public pages.
- **Load third-party scripts** with `next/script` and an appropriate `strategy` (`afterInteractive`, `lazyOnload`).
- **Dynamic imports** (`next/dynamic`) for heavy client-only widgets.
- **Avoid waterfalls**: start independent fetches in parallel (`Promise.all`) or preload with `cache()`.
- **Build tooling**: Turbopack is the default bundler in Next.js 16; the React Compiler can be enabled via config for automatic memoisation ([[react-performance]]).
- **Observability**: `instrumentation.ts` with OpenTelemetry for traces; error tracking (Sentry or similar) in `error.tsx` and `global-error.tsx`.

### Other production configuration

| Concern | Setting |
| --- | --- |
| Security headers (CSP, HSTS, X-Content-Type-Options, frame-ancestors) | `headers()` in `next.config`, or nonce-based CSP set in `proxy.ts` ([[backend/web-security-cors-csp]]) |
| Redirects and rewrites | `redirects()` / `rewrites()` in `next.config` (preferred over proxy for static rules) |
| Static assets on a CDN | `assetPrefix` |
| Error pages | `error.tsx`, `global-error.tsx`, `not-found.tsx` |
| Health checks | A Route Handler such as `app/api/health/route.ts` |
| Background work after response | `after()` (best-effort; for guaranteed jobs use a queue) |

## Example

### 1. proxy.ts with an optimistic auth redirect and a safe matcher

```ts
// proxy.ts  (Next.js 16; was middleware.ts)
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("session");
  const isProtected = request.nextUrl.pathname.startsWith("/dashboard");

  if (isProtected && !hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);        // optimistic only; real check is in the DAL
  }
  return NextResponse.next();
}

export const config = {
  // skip API, static files, image optimiser and metadata files
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
```

### 2. A data access layer that the whole app goes through

```ts
// lib/dal.ts
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const verifySession = cache(async () => {
  const token = (await cookies()).get("session")?.value;
  const session = token ? await sessions.lookup(token) : null; // DB or signed-token verify
  if (!session) redirect("/login");
  return session;
});

export async function getInvoice(id: string) {
  const { userId } = await verifySession();       // authentication
  const invoice = await db.invoice.findUnique({ where: { id } });
  if (!invoice || invoice.ownerId !== userId) return null; // authorisation (ownership)
  return invoice;
}
```

`cache()` means many calls in one render verify the session once.

### 3. Docker standalone build

```ts
// next.config.ts
import type { NextConfig } from "next";
const config: NextConfig = {
  output: "standalone",
  images: { remotePatterns: [{ protocol: "https", hostname: "images.example.com" }] },
};
export default config;
```

```dockerfile
# Dockerfile (multi-stage)
FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# NEXT_PUBLIC_* values are inlined here, so pass them as build args
ARG NEXT_PUBLIC_API_BASE
ENV NEXT_PUBLIC_API_BASE=$NEXT_PUBLIC_API_BASE
RUN npm run build

FROM node:24-slim AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
$ docker build --build-arg NEXT_PUBLIC_API_BASE=https://api.example.com -t web .
$ docker run -p 3000:3000 -e DATABASE_URL="$DATABASE_URL" web
# expected: the server listens on http://localhost:3000; DATABASE_URL is read at runtime
```

Use the Node.js version your Next.js release supports (check the requirements page); the tag above is illustrative.

## Pitfalls

- Treating `proxy.ts` as the security boundary. Re-check in the data layer and inside every Server Action and route handler.
- No `matcher`, so proxy runs on static files and breaks CSS or images, or an overly clever matcher that silently skips a route.
- Putting secrets in `NEXT_PUBLIC_` variables, or expecting a changed `NEXT_PUBLIC_` value to apply without rebuilding the image.
- Running multiple instances with the default per-instance cache and no shared `cacheHandler`, causing users to see different versions of a page.
- Different `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` per instance or per build in a rolling deploy, giving "Failed to find Server Action" errors.
- Forgetting `remotePatterns`, so remote `next/image` sources fail; or allowing `hostname: "**"` and creating an open image proxy.
- Reverse proxy buffering that defeats streaming; test with a deliberately slow Suspense boundary.
- Using static export and then adding a Server Action, `cookies()` or proxy; they are unsupported and the build fails or behaves differently.
- Copying the standalone output without `.next/static` and `public`, giving 404s for assets.

> **Note:** Platform details such as supported Node.js versions, adapter packages and image `preload`/`priority` naming change between releases. Treat the specifics here as correct for Next.js 16 as of December 2026 and confirm in the docs for your exact version.

## Revision questions

<details>
<summary>What is proxy.ts and how does it differ from the old middleware?</summary>

It is the Next.js 16 name for the former `middleware` file convention: code that runs before a request is completed to redirect, rewrite, modify headers or respond directly. The rename signals it is a network-boundary feature and a last resort, not Express-style middleware. It runs on the Node.js runtime by default (the `runtime` option is not allowed), and a codemod migrates the file and function name.

</details>

<details>
<summary>Where should authorisation checks live in a Next.js app, and why not only in proxy?</summary>

At the data access layer, so every read and write verifies the session and resource ownership, and in each Server Action and route handler. Proxy can be skipped by matcher gaps, does not run per component, and Server Actions are POSTs to page routes, so excluding a route also excludes them. Proxy and layout checks are optimistic UX filters; the DAL is the real gate.

</details>

<details>
<summary>Why can't you promote one Docker image from staging to production if you use NEXT_PUBLIC_ variables?</summary>

`NEXT_PUBLIC_` values are inlined into the client bundle at `next build`, so the image carries the build-time value. Either build per environment, or avoid public build-time config by reading a runtime value on the server and passing it to the client (for example through a Server Component prop or a config endpoint).

</details>

<details>
<summary>What goes wrong when you run several Next.js instances behind a load balancer, and how do you fix it?</summary>

The default cache is per instance, so revalidation on one instance does not reach others; Server Action closure encryption keys differ per build, and rolling deploys create version skew. Fix with a shared cache handler (for example Redis) with tag coordination, `"use cache: remote"` where durable shared entries are needed, a fixed `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, and a `deploymentId` so clients on old versions get a hard navigation.

</details>

<details>
<summary>What does output: "standalone" do?</summary>

It traces the files needed at runtime and emits `.next/standalone` containing a minimal `server.js` plus only required `node_modules`, shrinking Docker images. You still copy `public/` and `.next/static` into the image yourself and start it with `node server.js`.

</details>

<details>
<summary>Name five ways to improve performance of a slow Next.js page.</summary>

Keep components on the server and shrink client JavaScript (small `"use client"` leaves, bundle analyser); stream slow parts behind Suspense; cache shared data with `"use cache"` and serve static content from a CDN; optimise the LCP image with `next/image` and `priority`/`preload` plus correct `sizes`; remove request waterfalls by parallelising fetches; lazy-load heavy widgets with `next/dynamic`; measure with Core Web Vitals.

</details>

## Related

- [[nextjs-app-router]] for routing, layouts and route handlers
- [[nextjs-data-caching]] for cache components, revalidation and ISR
- [[nextjs-server-actions]] for the mutation security model
- [[react-performance]] for memoisation, the React Compiler and profiling
- [[rendering-strategies]] for SSR, SSG, ISR and CSR trade-offs
- [[devops/docker-basics]] for container fundamentals
- [[devops/dockerfile-best-practices]] for multi-stage builds and slim images
- [[backend/web-security-cors-csp]] for security headers and CSP
