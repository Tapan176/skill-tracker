---
title: "CDNs and edge computing"
summary: "How content delivery networks cut latency and origin load: push vs pull, cache keys, Cache-Control and invalidation, origin shield, edge functions, and delivering static assets and video."
parent: scalability-basics
order: 20
level: intermediate
tags: [system-design, cdn, caching, edge]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching
  - https://www.rfc-editor.org/rfc/rfc9111
  - https://www.rfc-editor.org/rfc/rfc5861
  - https://developers.cloudflare.com/cache/concepts/default-cache-behavior/
  - https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html
---

## TL;DR

A **CDN** (content delivery network) is a global fleet of cache servers (**points of presence**, PoPs) that serve content from near the user, cutting latency and shielding your **origin** server from load. Most CDNs are **pull**: they fetch from origin on first request and cache by a **cache key** according to `Cache-Control` headers. Invalidation is the hard part, solved best with versioned (fingerprinted) URLs. Modern CDNs also run code at the **edge** and deliver video as cached chunks.

## Explained simply

### The problem, before any jargon

Your website runs on one server in Virginia. A user in Sydney opens it. Light in fibre takes roughly 5 ms per 1,000 km one way, and cables are not straight, so a single round trip between Sydney and Virginia costs 200 ms or more before your server has done any work. A page needs several round trips (DNS lookup, TCP connection, TLS handshake, the HTTP request itself), so the page feels slow however fast your code is.

There is a second problem: bandwidth. If a 5 MB image is requested 100 million times, your one server has to send 500 TB, and it will be overwhelmed, and the bandwidth bill will hurt. Distance and load are the two problems a **CDN** (content delivery network) solves.

### The picture to keep in your head

A publisher in one city prints a book, and every reader in the country orders it by post from that city. It is slow, and the warehouse is swamped. A CDN is a chain of local bookshops.

- The **origin** is the publisher's warehouse: your real server or storage bucket, where the original content lives.
- A **PoP** (point of presence, also called an **edge** server) is a local bookshop: a cache server placed in a city near users, found all around the world.
- A **pull** CDN works like this: the first time someone in a town asks for a title, the local shop orders it from the warehouse and keeps a copy on the shelf. Everyone after that gets it instantly. (A **push** CDN is when you ship copies to the shops in advance, useful for big, rarely changing files like game patches.)
- A **cache hit** is "the shop had it". A **cache miss** is "the shop had to order it". The **cache hit ratio** (hits divided by all requests) is the main score; aim for 90 percent or more on static content.
- An **origin shield** is a regional depot between the shops and the warehouse. When many shops miss at once, they ask the depot, so the warehouse sees one request instead of one per shop.

Users find the nearest shop either through DNS that returns a nearby address, or through **anycast**, where every PoP announces the same IP address and the network routes each user to the closest one.

Where the analogy breaks: books do not change. Web content does, which is why the hardest part of a CDN is knowing when a copy is stale.

### Step by step: one file, three visits

A site serves `/assets/app.3f9a1c.js` with the header `Cache-Control: public, max-age=31536000, immutable`. (`max-age` means any cache may reuse the file for that many seconds, here one year. `immutable` says the file never changes while fresh. `public` allows shared caches such as the CDN.)

1. **Visit 1, Sydney user.** Browser has nothing. It asks the Sydney PoP. The PoP has no copy (miss). It asks the origin shield, which also misses, so it fetches from the origin in Virginia. This one request is slow. The file travels back, and the PoP and shield each keep a copy.
2. **Visit 2, another Sydney user a minute later.** The Sydney PoP has the file (hit). It replies within a few milliseconds. The origin never hears about it.
3. **Visit 3, a user in Singapore.** Singapore's PoP misses, but asks the shield, which has the file from step 1. The origin is still untouched.
4. **You deploy a new version.** The bundler produces `app.7b2e04.js`. The HTML page, which has a short cache time, now points to the new name. Because the filename contains a content hash (a fingerprint), the old URL is never reused and never needs to be purged. That is why this is the best form of **invalidation** (making cached copies go away): change the URL, not the copy.

Now the HTML itself. It changes more often, so give it `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=600`. `s-maxage` is the CDN's lifetime (60 seconds). `stale-while-revalidate` lets the CDN serve a slightly old copy for up to 10 minutes while it refreshes in the background, so users never wait.

### What counts as "the same request": the cache key

The **cache key** decides when two requests share one cached copy. By default it is host plus path plus query string. This causes trouble: `?utm_source=email` and `?utm_source=ad` request identical content, but create two separate cache entries and wreck the hit ratio. Fix it by ignoring tracking parameters. A `Vary` header or cookies can also split the cache into near-useless pieces, so strip cookies on static routes.

### The headers you choose

- `no-store`: never cache (sensitive data).
- `private`: only the browser may cache, not the CDN (user-specific data).
- `no-cache`: store it, but ask the origin whether it changed before reusing.
- `ETag` and `Last-Modified`: let a cache ask "has this changed?" and get a cheap `304 Not Modified`.

If you must remove something right now, use an explicit **purge** through the CDN API, ideally by tag, which can take from a second to tens of seconds to spread. Purging a hugely popular object can cause a **thundering herd**, where every PoP hits the origin at once. Origin shield and request collapsing (merging simultaneous misses into one fetch) soften that.

### Beyond caching: video and edge code

Video is delivered as many small files. It is converted to several resolutions, each cut into short segments of 2 to 10 seconds, plus a manifest listing them. The player downloads the manifest and then the segments over plain HTTP, switching quality as bandwidth changes. Since segments are ordinary static files, any CDN can cache them.

**Edge computing** runs your code in the PoPs: redirects, A/B tests, token checks before reaching the origin. It is fast only if the data it needs is also nearby (a function in Tokyo that queries a single database in Virginia loses the benefit).

### How you will use this

- Static files: fingerprint the filename, compress, set a one-year immutable cache.
- Public pages: a short `s-maxage` plus `stale-while-revalidate`.
- Per-user pages and APIs: `private` or `no-store`, never shared.
- Slow in far-away regions or a big egress bill: check hit ratio first, then cache keys, then add a shield.

## Core idea

### The problem a CDN solves

Distance sets a latency floor: light in fibre takes roughly 5 ms per 1,000 km one way, so a user in Sydney talking to a server in Virginia pays 200 ms or more per round trip before any server work, and a page needs several round trips (DNS, TCP, TLS, HTTP). Bandwidth is the second problem: serving a 5 MB image 100 million times from one origin is slow and expensive. A CDN fixes both by keeping copies near users.

```mermaid
flowchart LR
  U1["User: Sydney"] --> E1["PoP: Sydney"]
  U2["User: Berlin"] --> E2["PoP: Frankfurt"]
  E1 -->|"miss"| SH["Origin shield<br/>regional cache"]
  E2 -->|"miss"| SH
  SH -->|"miss"| O["Origin: object store or app"]
```

How users reach the nearest PoP: DNS returns an address that is close (geo or latency-aware DNS), or **anycast** routing announces the same IP from every PoP and the network delivers each packet to the nearest one (see [[load-balancing]] for GSLB and [[networking/routing-and-bgp]]).

### Pull CDN vs push CDN

| Aspect | Pull (origin pull) | Push |
| --- | --- | --- |
| How content arrives | CDN fetches from origin on first request (lazy) | You upload files to CDN storage in advance |
| First request | Slow (cache miss goes to origin) | Fast, already there |
| Origin load | Spikes on cold cache or after purge | None at request time |
| Management | Low: set headers and forget | You manage uploads, deletes, versions |
| Best for | Websites, APIs, frequently changing catalogues | Big, rarely changing assets: software downloads, game patches, video libraries |
| Examples | Default mode of Cloudflare, CloudFront, Fastly, Akamai | Object storage fronted by a CDN, Akamai NetStorage |

Pull is the default because it needs no workflow. In practice the line blurs: object storage (S3, GCS) acts as an origin you "push" to, while the CDN pulls from it.

### Cache hierarchy and origin shield

A request goes: browser cache, then the **edge PoP** (L1), then often a **regional or shield tier** (L2), then the origin. An **origin shield** is a designated middle layer that all PoPs ask on a miss, so the origin sees one request per object instead of one per PoP (**request collapsing** also merges simultaneous misses for the same key into one origin fetch, avoiding stampedes; see [[backend/caching]]).

Useful metrics: **cache hit ratio** (requests served from cache divided by all; aim for 90%+ for static content), **offload** (bytes served from cache versus origin), and **TTFB** (time to first byte).

### Cache keys

The **cache key** decides when two requests share one cached response. By default it is host plus path plus query string. Controlling it is a major lever:

- **Query strings**: `?utm_source=x` creates a distinct key for identical content and wrecks hit ratio. Ignore tracking parameters or sort and whitelist the ones that matter.
- **Headers and the `Vary` header**: `Vary: Accept-Encoding` stores gzip and brotli versions separately. `Vary: Cookie` or `Vary: User-Agent` can fragment the cache into near-uselessness.
- **Cookies**: requests with cookies are often treated as uncacheable by default. Strip cookies on static routes.
- **Device and language variants**: normalise (map thousands of user agents to "mobile" or "desktop") before they enter the key.

### Controlling what is cached: HTTP headers

CDNs follow standard HTTP caching (RFC 9111). Key directives:

| Header / directive | Meaning |
| --- | --- |
| `Cache-Control: max-age=N` | Any cache (browser and CDN) may reuse for N seconds |
| `s-maxage=N` | Like max-age but for shared caches (CDN) only; overrides max-age there |
| `public` / `private` | `private` forbids shared caches (user-specific data) |
| `no-store` | Never store (sensitive data) |
| `no-cache` | Store, but revalidate with origin before reuse |
| `immutable` | Content never changes while fresh; browser skips revalidation |
| `stale-while-revalidate=N` | Serve stale for N seconds while refreshing in the background (RFC 5861) |
| `stale-if-error=N` | Serve stale if origin errors (RFC 5861) |
| `ETag`, `Last-Modified` | Validators for cheap `304 Not Modified` revalidation |
| `Surrogate-Key` / `Cache-Tag` (vendor specific) | Tag objects so you can purge groups at once |

Typical policies:

```text
Fingerprinted assets (app.3f9a1c.js):  Cache-Control: public, max-age=31536000, immutable
HTML pages:                             Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=600
Authenticated API responses:            Cache-Control: private, no-store
```

### Invalidation

Cache invalidation is famously hard. Options from best to worst:

1. **Versioned (fingerprinted) URLs.** Put a content hash in the filename (`app.3f9a1c.js`). A new deploy produces a new URL; old URLs never need purging and can be cached for a year. Only the small HTML entry file (short TTL) points at the new names. This is what bundlers do by default.
2. **Short TTLs plus `stale-while-revalidate`.** Accept bounded staleness for content that changes, like a news front page with s-maxage of 30 to 60 seconds.
3. **Explicit purge.** Call the CDN API to purge a URL, a prefix or a **tag**. Propagation across PoPs takes from about a second to tens of seconds depending on the provider (some advertise sub-second to a few seconds). Tag-based purge (purge everything tagged `product:42`) lets you invalidate a page and all pages embedding that product.
4. **Soft purge**: mark as stale rather than delete, so the next request is served stale while revalidating, avoiding an origin spike.

Purging a very popular object causes a **thundering herd** at origin; request collapsing and origin shield mitigate it.

### Dynamic content and APIs at the edge

CDNs also help with non-cacheable traffic:

- **Connection optimisation**: terminate TLS near the user, keep warm persistent connections to origin, use HTTP/2 and HTTP/3 (see [[networking/http3-quic]]). Even uncacheable requests get faster.
- **Short-TTL caching of API GETs** (1 to 5 seconds) can absorb a traffic spike to a hot endpoint with negligible staleness.
- **Security**: DDoS absorption (attack traffic hits the large edge network, not your origin), WAF, bot management, rate limiting (see [[backend/rate-limiting]]).
- **Compression and image optimisation**: brotli, WebP/AVIF conversion, resizing by URL parameter.

### Edge computing

**Edge computing** runs code in the PoPs, close to users. Platforms: Cloudflare Workers, AWS CloudFront Functions and Lambda@Edge, Fastly Compute, Vercel and Netlify edge functions, Deno Deploy. Typical uses:

- A/B testing and feature flags decided at the edge without a round trip to origin.
- Request rewriting, redirects, header manipulation, geo-based routing.
- Authentication checks (verify a signed token) before hitting origin.
- Personalisation assembled from a cached shell plus small dynamic fragments.
- Lightweight APIs, using edge key-value stores.

Constraints: limited CPU time and memory per invocation, restricted runtime APIs (often V8 isolates or WebAssembly, not full Node.js), cold-start and size limits that vary by provider, and **data gravity**: code at the edge is fast only if the data it needs is also near. A function in Tokyo that queries a single-region database in Virginia is slower than serving from the origin region. Solutions: edge KV stores, read replicas, caching, or restricting the edge to decisions that need no database. See [[consistent-hashing]] and [[replication]] for spreading data.

### Static assets and video

**Static assets** (JS, CSS, images, fonts): fingerprint, compress (brotli), set one-year immutable caching, serve from a separate cookieless domain or path, use responsive images and modern formats.

**Video** is the largest share of internet traffic and is delivered as many small files, not one big one:

1. The video is transcoded into several **renditions** (resolution and bitrate pairs, for example 240p to 4K).
2. Each rendition is split into short **segments** (typically 2 to 10 seconds) and described by a **manifest** (HLS `.m3u8` or MPEG-DASH `.mpd`).
3. The player downloads the manifest then fetches segments over plain HTTP, switching rendition per segment based on measured bandwidth (**adaptive bitrate streaming**, ABR).
4. Because segments are ordinary static files, any HTTP CDN caches them. Popular segments get very high hit ratios. Live streaming works the same with a constantly updating manifest and short TTLs on it.

Large streaming companies go further by placing caching appliances inside ISP networks (for example Netflix Open Connect) so popular titles are served from inside the user's ISP. See [[design-video-streaming]] for the full design and [[storage-blob-and-file]] for origin storage.

### Choosing what to put on a CDN

| Content | CDN fit | Notes |
| --- | --- | --- |
| Fingerprinted JS, CSS, images, fonts | Excellent | One-year TTL |
| Video segments, large downloads | Excellent | Range requests supported |
| Public HTML, marketing pages | Good | Short TTL plus SWR |
| Public API reads | Good | 1 to 60 s TTL, vary carefully |
| Per-user pages and APIs | Poor | Cache only fragments, or `private` |
| Writes (POST, PUT) | Not cached | Still benefits from edge TLS and routing |

## Example

### 1. Header policy for a static site (Node, Express)

```typescript
import express from "express";
import path from "node:path";
const app = express();

// Fingerprinted build output: cache for a year, never revalidate
app.use("/assets", express.static(path.join(__dirname, "dist/assets"), {
  immutable: true,
  maxAge: "365d",         // Cache-Control: public, max-age=31536000, immutable
}));

// HTML: CDN may keep it 60 s and serve stale up to 10 min while refreshing
app.get("/", (_req, res) => {
  res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=600");
  res.set("Surrogate-Key", "home");          // tag for targeted purge (vendor-specific header name)
  res.sendFile(path.join(__dirname, "dist/index.html"));
});

app.listen(8080);
```

Check what the CDN did:

```bash
$ curl -sI https://www.example.com/assets/app.3f9a1c.js | grep -iE "cache-control|age|cf-cache-status|x-cache"
cache-control: public, max-age=31536000, immutable
age: 8421
x-cache: Hit from cloudfront
```

`age` is how many seconds the object has sat in the cache, and the hit header (name varies per CDN) confirms the edge served it.

### 2. Cache key normalisation and hit ratio (worked numbers, illustrative)

```text
Site: 10M requests/day for /product/{id} pages. 50 distinct tracking parameter values.
Before: cache key includes full query string -> effective distinct keys multiplied
        by up to 50, hit ratio ~ 55%, origin sees 4.5M requests/day.
After : drop utm_* and fbclid from key -> hit ratio ~ 95%, origin sees 0.5M requests/day.
Origin load falls 9x with a config change, no code change.
```

### 3. Edge function: A/B test and token check (Cloudflare Workers style)

```typescript
export default {
  async fetch(request: Request, env: { PUBLIC_KEY: string }): Promise<Response> {
    const url = new URL(request.url);

    // cheap auth gate: reject before reaching origin
    if (url.pathname.startsWith("/members")) {
      const token = request.headers.get("Authorization");
      if (!token) return new Response("Unauthorized", { status: 401 });
      // verify signature with env.PUBLIC_KEY here (omitted)
    }

    // sticky A/B bucket via cookie, decided at the edge
    const cookie = request.headers.get("Cookie") ?? "";
    const bucket = /ab=(a|b)/.exec(cookie)?.[1] ?? (Math.random() < 0.5 ? "a" : "b");
    url.pathname = bucket === "b" ? "/variants/b" + url.pathname : url.pathname;

    const resp = await fetch(url.toString(), request);    // forwarded, cacheable per variant
    const out = new Response(resp.body, resp);
    out.headers.append("Set-Cookie", `ab=${bucket}; Path=/; Max-Age=86400`);
    return out;
  },
};
```

Note that the variant path is part of the cache key, so both variants are cached separately without a `Vary: Cookie` explosion.

### Purge flow

```mermaid
sequenceDiagram
  participant Dev as Deploy pipeline
  participant API as CDN API
  participant Edge as Edge PoPs
  participant U as User
  Dev->>API: purge tag product-42
  API->>Edge: propagate purge
  U->>Edge: GET /product/42
  Edge->>Edge: miss, collapse requests
  Edge->>API: single fetch to origin shield
  Edge-->>U: fresh page
```

## Pitfalls

- **Caching personalised responses.** A missing `private` or `Vary` can serve one user's page to another. Never cache responses that depend on cookies or auth unless the key accounts for it. This is a classic security incident.
- **Query-string and cookie fragmentation.** Unnormalised keys destroy hit ratio. Audit the key and strip irrelevant parts.
- **Relying on purge for correctness.** Purges are eventually consistent across PoPs and rate-limited. Prefer versioned URLs; use purge for emergencies and HTML.
- **Origin stampede after a purge or deploy.** Thousands of PoPs miss simultaneously. Use an origin shield, request collapsing, soft purge and `stale-while-revalidate`.
- **Forgetting the browser cache.** Even after a CDN purge, browsers holding a one-year TTL keep the old file. This is why TTL changes and fingerprinting matter more than purges.
- **Caching error responses.** A transient 500 cached for an hour makes an outage last an hour. Set short or no TTL for 5xx responses (negative caching should be brief).
- **Edge functions with a distant database.** Code near users that calls a far database is slower, not faster. Co-locate data or cache.
- **Ignoring cost.** CDN egress is billed per GB and per request, and some providers charge for purges or edge compute. Estimate from [[back-of-envelope-estimation]].

> **Note:** Defaults differ across providers: some do not cache HTML or responses with cookies unless told to, and some honour `max-age` but ignore `s-maxage` unless configured. Always read your CDN's default cache behaviour and verify with response headers.

## Revision questions

<details>
<summary>What is the difference between a push CDN and a pull CDN, and which is more common?</summary>

Pull CDNs fetch content from the origin on the first request and cache it, needing no upload workflow, and are the common default. Push CDNs require you to upload content ahead of time, giving a warm cache and no origin hit but more management; they suit large, rarely changing files like installers and video libraries.

</details>

<details>
<summary>How do you update a cached static asset immediately for all users?</summary>

Use versioned URLs: include a content hash in the file name and update the reference in the short-TTL HTML. The new URL is a different cache key, so no purge and no stale copy in browsers or CDN. Purging a fixed URL is eventually consistent and does not clear browser caches.

</details>

<details>
<summary>What is a cache key and how can a bad one hurt you?</summary>

It is the set of request attributes (host, path, selected query parameters, headers, cookies) that identify a cached object. Including irrelevant parameters (tracking IDs) or high-cardinality headers (`Vary: Cookie`) fragments the cache and lowers the hit ratio. Excluding something that does matter (for example a language header) serves the wrong variant.

</details>

<details>
<summary>Explain how adaptive bitrate video streaming uses a CDN.</summary>

Video is transcoded into multiple bitrate renditions and split into a few seconds long segments listed in an HLS or DASH manifest. The player fetches segments over HTTP and switches rendition per segment based on throughput. Because segments are static files, CDNs cache them with high hit ratios; manifests for live streams get short TTLs.

</details>

<details>
<summary>What are the benefits and limits of edge functions?</summary>

They run logic near users for low latency: redirects, auth checks, A/B tests, personalisation and light APIs, and they reduce origin load. Limits are tight CPU, memory and runtime restrictions, and data gravity: unless the data is also at the edge (KV, replicas, caches), calls back to a central database erase the latency gain.

</details>

<details>
<summary>What is an origin shield and what problem does it solve?</summary>

It is an intermediate caching layer that all edge PoPs query on a miss before reaching the origin. Combined with request collapsing, the origin receives about one request per object instead of one per PoP, preventing stampedes after cold starts or purges.

</details>

## Related

- [[backend/caching]] for general caching patterns, TTLs and stampedes
- [[scalability-basics]] for the broader scaling toolkit
- [[load-balancing]] for GSLB and anycast steering
- [[design-video-streaming]] for a full video delivery design
- [[storage-blob-and-file]] for object storage as an origin
- [[back-of-envelope-estimation]] for bandwidth and egress estimates
- [[networking/http3-quic]] for transport improvements CDNs deploy
- [[backend/http-fundamentals]] for HTTP caching headers
