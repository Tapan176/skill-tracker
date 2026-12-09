---
title: "Next.js data fetching, caching and revalidation"
summary: "How Next.js 16 fetches and caches data: Cache Components with the use cache directive, cacheLife and cacheTag, revalidateTag vs updateTag vs revalidatePath, the older fetch-based model, and static vs dynamic rendering."
parent: nextjs-app-router
order: 20
level: advanced
tags: [nextjs, caching, react, ssr]
updated: 2026-12-09
sources:
  - https://nextjs.org/docs/app/getting-started/caching
  - https://nextjs.org/docs/app/getting-started/revalidating
  - https://nextjs.org/docs/app/api-reference/directives/use-cache
  - https://nextjs.org/docs/app/guides/caching-without-cache-components
  - https://react.dev/reference/react/cache
---

## TL;DR

In the App Router you fetch data directly inside async **Server Components**. What gets cached is decided by one of two models. As of December 2026 (Next.js 16), the recommended model is **Cache Components**: you opt functions or components into caching with the `"use cache"` directive, set a lifetime with `cacheLife`, tag entries with `cacheTag`, and invalidate with `revalidateTag`, `updateTag` or `revalidatePath`. Everything not cached either streams behind `<Suspense>` at request time or is prerendered. The older model (`fetch` options, `unstable_cache`, route segment config) still works when `cacheComponents` is off.

## Explained simply

### The problem, before any jargon

A product page on a shop needs the list of products from a database. If the server asks the database on every single visit, a thousand visitors a minute means a thousand identical queries a minute, slow pages and a big database bill, all to fetch a list that changes a few times a day. If instead the server keeps a saved copy forever, the page is fast but a new product never appears.

**Caching** means keeping a saved copy of a result so you can reuse it instead of recomputing it. The hard part is never the saving. It is deciding *what* to save, *for how long*, and *how to throw the copy away* when the real data changes. In Next.js this matters a lot, because the framework can save whole pieces of a page, not just data. This topic is about how Next.js 16 (current as of December 2026) lets you make those three decisions.

### The picture to keep in your head

Think of a restaurant.

- The **static shell** is the table settings and printed menu: prepared before opening, identical for everyone, ready the instant a guest sits down. In Next.js, any part of a page that does not depend on the visitor or on changing data is rendered once ahead of time (**prerendering**) and sent immediately.
- The **soup of the day** is cooked in a big pot once and ladled to everyone. That is a function or component marked with the **`"use cache"` directive**: a string at the top of the function that tells Next.js "save my result and reuse it".
- The **label on the pot** says how long the soup is good for. That is **`cacheLife`**, which sets the lifetime (for example the `"hours"` profile).
- A **sticker on the pot** saying "contains: products" is **`cacheTag`**. Later you can say "everything tagged products is out of date" without knowing where it is used.
- A **steak ordered fresh** is personal data, such as anything based on the visitor's cookies. It cannot come from the shared pot. The table is set and the guest is seated, and the steak arrives when ready: that is **streaming**, done by wrapping the slow part in React's `<Suspense>` with a placeholder (the **fallback**).

All this runs inside **Server Components**: React components that run only on the server, can be `async`, and can query a database directly. The whole approach is called **Cache Components**, switched on with `cacheComponents: true` in `next.config.ts` (on by default in new apps).

### Step by step: one cached product list over a day

Take this helper from the page:

```ts
export async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return db.query("SELECT * FROM products");
}
```

The `"hours"` profile has three clocks: **stale** 5 minutes (how long a browser may reuse its own copy without asking), **revalidate** 1 hour (after this, serve the saved copy but refresh it in the background), **expire** 1 day (after this, the copy is thrown away and the next visitor waits for a fresh one).

1. **09:00, build.** Next.js runs `getProducts()` once and saves the result. The page's shell includes the list.
2. **09:30, a visitor arrives.** The saved copy is 30 minutes old, under 1 hour. Served instantly, no database query.
3. **10:10, another visitor.** The copy is 70 minutes old, past the 1-hour revalidate clock. This visitor still gets the old copy instantly, and Next.js runs the query in the background. The saved copy is now fresh as of 10:10. This pattern is called **stale-while-revalidate**: nobody waits, but one visitor may see slightly old data.
4. **10:20, an admin adds a product** through a form handled by a **Server Action** (a server function a form can call). The action calls `updateTag("products")`. That expires the entry at once, so the admin's next page load waits for a fresh query and shows the new product. This is "read your own writes".
5. **Alternative at 10:20:** the product came from an external system, which calls a webhook route. Routes cannot use `updateTag`, so it calls `revalidateTag("products", "max")`. The next visitor still sees the old list but triggers a background refresh, like step 3.
6. **If nobody visits for more than a day,** the entry passes its expire clock. The next visitor waits for a fresh query, like an uncached page.

Notice what you never wrote: no timers, no manual cache deletes. You stated a lifetime and a tag, then told Next.js when the tag's data changed.

### What can and cannot be cached

A cached function's **cache key** is built from its arguments, so `getUser("a")` and `getUser("b")` are saved separately. Because the result is shared between visitors, a plain `"use cache"` function is not allowed to read `cookies()` or `headers()` itself. Read the cookie outside, in an uncached component, and pass the value in as an argument, so it becomes part of the key. Forgetting this is how one user's data leaks to another.

Anything that is neither cached nor static (an uncached database call, anything reading cookies) must sit inside `<Suspense>`. If you forget, the development overlay reports a "blocking route" error. The result is **Partial Prerendering**: a static shell sent at once, with dynamic holes that stream in.

### The older model you will still meet

Before Next.js 16 (and in 16 with `cacheComponents` off), caching was set per `fetch` call (`cache: "force-cache"`, `next: { revalidate: 3600 }`) or for a whole route (`export const dynamic = "force-dynamic"`). One `cookies()` call made the entire page dynamic. Also, Next.js 14 cached `fetch` by default and Next.js 15 stopped doing so, which is why old tutorials disagree with new ones. Always check which version and which model a codebase uses.

### How you will use this

- Shared, slow-changing data (product lists, blog posts, CMS pages): a `"use cache"` helper with an explicit `cacheLife` and a `cacheTag`.
- A form where the user must see their own change: `updateTag` in the Server Action.
- A CMS webhook: `revalidateTag(tag, "max")` in a Route Handler.
- Anything personal: read cookies outside, stream it behind `<Suspense>`, or pass the value as an argument.
- The same query called by both a layout and a page in one request: wrap it in React's `cache()`, which lasts for that one request only.
- Running on serverless or several servers: the default in-memory store is lost between instances, so look at `"use cache: remote"`.

## Core idea

### Fetching data in the App Router

A **Server Component** is a React component that runs only on the server, so it can be `async` and talk to a database or API directly. There is no `useEffect`, no loading state in your component, and no API route needed just to read data.

```tsx
// app/products/page.tsx  (a Server Component by default)
export default async function Page() {
  const res = await fetch("https://api.example.com/products");
  const products: { id: string; name: string }[] = await res.json();
  return <ul>{products.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}
```

Key terms you need before caching makes sense:

- **Static rendering / prerendering**: HTML is produced at build time (or on first request and then stored) and served from disk or a CDN. Fast and cheap.
- **Dynamic rendering**: HTML is produced on each request, because the output depends on the request (cookies, headers, search params) or on data that must be fresh.
- **Runtime APIs**: `cookies()`, `headers()`, `searchParams`, and dynamic `params`. They only exist once a real request arrives.
- **Revalidation**: refreshing cached data, either by time (after N seconds) or on demand (after a mutation).
- **Request memoization**: within a single render pass, identical `fetch` calls (same URL and options) are deduplicated. For database calls, wrap the function in React's `cache()` to get the same effect.

### Two caching models (know which one you are in)

This is the most common source of confusion, because tutorials from 2023-2025 describe a different default.

| Aspect | Previous model (Next.js 13-15, still available in 16 with `cacheComponents` off) | Cache Components (Next.js 16, `cacheComponents: true`) |
| --- | --- | --- |
| Opt-in mechanism | `fetch(..., { cache: "force-cache" })`, `next: { revalidate, tags }`, `unstable_cache`, segment config such as `export const dynamic` | `"use cache"` directive on a function, component, or file |
| Default for `fetch` | Not cached (since Next.js 15; Next.js 14 and earlier cached `GET` fetches by default) | Not cached; uncached data must be inside `<Suspense>` or in a `"use cache"` scope |
| Whole-route switch | `export const dynamic = "force-dynamic" / "force-static"`, `export const revalidate = N` | No route-level switch; each piece is cached, streamed or static individually |
| Lifetime | `revalidate` seconds | `cacheLife` profile or `{ stale, revalidate, expire }` |
| Rendering result | Page is static or dynamic as a whole (a runtime API makes the route dynamic) | **Partial Prerendering**: a static shell plus streamed dynamic holes |

The rest of this note covers Cache Components first, then the previous model, because you will meet both in real code bases and in interviews.

### Cache Components and "use cache"

Enable it in `next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true, // set explicitly; see docs for migration notes
};
export default nextConfig;
```

New apps made with `create-next-app` have this on. The directive `"use cache"` caches the return value of an async function or component. You can put it at three levels:

- **Function level** (data-level): cache a data helper such as `getProducts()`.
- **Component level** (UI-level): cache a whole component or page, including its rendered output.
- **File level**: at the top of a file, every exported function is cached.

```ts
// app/lib/data.ts
import { cacheLife, cacheTag } from "next/cache";

export async function getProducts() {
  "use cache";
  cacheLife("hours");        // how long the entry stays valid
  cacheTag("products");      // a label for on-demand invalidation
  return db.query("SELECT * FROM products");
}
```

**Cache key**: the arguments and any captured outer-scope values become part of the key, so `getUser("a")` and `getUser("b")` are separate entries. Arguments must be serialisable. Cached functions must not read runtime APIs directly (read `cookies()` outside, pass the value in as an argument), with the exception of the `"use cache: private"` variant.

#### The three variants

| Directive | Where the result is stored | Can read cookies/headers? | When to use |
| --- | --- | --- | --- |
| `"use cache"` | Prerendered output at build time, plus a per-instance in-memory store at runtime (ephemeral on serverless) | No (pass values as arguments) | Shared data: product lists, CMS content |
| `"use cache: remote"` | A durable shared store via a configured cache handler | No | Serverless or multi-instance deployments where the in-memory store is lost; only pays off with a high hit rate because it costs a network round trip |
| `"use cache: private"` | The user's browser only | Yes (cookies, headers, searchParams) | Per-user data that should still join prefetching |

#### cacheLife: three clocks

`cacheLife` takes a profile name or an object with three numbers:

- **stale**: how long the client may use its copy without asking the server.
- **revalidate**: after this time, the next request still gets the cached value but triggers a background refresh (stale-while-revalidate).
- **expire**: after this time with no traffic, the entry is dead and the next request waits for fresh data.

Built-in profiles (from the Next.js docs, December 2026):

| Profile | stale | revalidate | expire |
| --- | --- | --- | --- |
| `default` | 5m | 15m | never |
| `seconds` | 30s | 1s | 60s |
| `minutes` | 5m | 1m | 1h |
| `hours` | 5m | 1h | 1d |
| `days` | 5m | 1d | 1w |
| `weeks` | 5m | 1w | 30d |
| `max` | 5m | 30d | 1y |

A cache is "short-lived" (the `seconds` profile, `revalidate: 0`, or `expire` under 5 minutes) and is then excluded from the prerender and becomes a dynamic hole. Always pair `"use cache"` with an explicit `cacheLife`; otherwise the `default` profile silently applies.

#### The rendering result: a static shell with holes

At build time Next.js renders the tree and sorts every part into one of these buckets:

```mermaid
flowchart TD
  A["Component in the tree"] --> B{"What does it use?"}
  B -->|"Pure code, imports, sync reads"| C["Static shell (automatic)"]
  B -->|"use cache with long enough life"| C
  B -->|"Uncached fetch or DB call"| D["Needs Suspense: streams at request time"]
  B -->|"cookies, headers, searchParams"| D
  B -->|"Math.random, Date.now"| E["connection() + Suspense, or cache the value"]
  C --> F["Sent immediately from CDN or disk"]
  D --> G["Fallback in shell, content streams in"]
```

This is **Partial Prerendering (PPR)**: the static shell is instant, and only the dynamic parts stream. If you forget a `<Suspense>` boundary around uncached or runtime data, the dev overlay reports a "blocking route" error rather than silently making the whole page dynamic. That is the main behavioural change from the previous model, where one `cookies()` call turned the whole route dynamic.

### Revalidation: refreshing what you cached

There are two strategies:

1. **Time-based**: the `cacheLife` clocks above.
2. **On-demand**: you call a function after a mutation or from a webhook.

| API | Where it can be called | Behaviour | Typical use |
| --- | --- | --- | --- |
| `revalidateTag(tag, "max")` | Server Actions and Route Handlers | Stale-while-revalidate: old content served instantly while fresh content is built in the background. The second argument is the profile controlling how long stale content may be served | Webhook from a CMS, content where a short delay is fine |
| `updateTag(tag)` | Server Actions only | Immediately expires the entry so the next read blocks for fresh data (read-your-own-writes) | User submits a form and must see their change right away |
| `revalidatePath(path)` | Server Actions and Route Handlers | Invalidates cached data for a route | You do not know which tags apply; prefer tags when you can |
| `refresh()` | Server Actions | Re-renders the current route on the client router; does not touch tagged data | Refresh uncached UI after a mutation |

In Next.js 16 the single-argument `revalidateTag("x")` form is deprecated: pass the second argument (the docs recommend `"max"`).

### The previous model, in detail

Without `cacheComponents`, caching is controlled per `fetch` or per route:

```ts
// Opt in to caching for one request (not cached by default since Next.js 15)
await fetch(url, { cache: "force-cache" });

// Time-based revalidation, every hour
await fetch(url, { next: { revalidate: 3600 } });

// Tag for on-demand revalidation
await fetch(url, { next: { tags: ["posts"] } });

// Non-fetch data (ORM, SDK): unstable_cache
import { unstable_cache } from "next/cache";
export const getCachedUser = unstable_cache(
  async (id: string) => db.user.findUnique({ where: { id } }),
  ["user"],                       // cache key prefix
  { tags: ["user"], revalidate: 3600 }
);
```

Route segment config (exports from a page, layout or route handler):

| Export | Values | Effect |
| --- | --- | --- |
| `dynamic` | `"auto"` (default), `"force-dynamic"`, `"force-static"`, `"error"` | Forces the whole route dynamic or static; `"error"` fails the build if anything dynamic is used |
| `revalidate` | `false` (default, effectively forever), `0`, or a number of seconds | Default revalidation time for the route; the lowest value across layouts, pages and fetches wins |
| `fetchCache` | `"auto"`, `"default-cache"`, `"only-cache"`, `"force-cache"`, `"default-no-store"`, `"only-no-store"`, `"force-no-store"` | Overrides the `cache` option of every fetch in the segment (advanced) |

The value of `revalidate` must be statically analysable (`600`, not `60 * 10`). **Incremental Static Regeneration (ISR)** is the combination of a prerendered page plus time-based or on-demand revalidation, so you do not rebuild the whole site to update one page. `generateStaticParams` lists dynamic URLs to prerender at build time.

### The caching layers (previous model vocabulary)

Interviewers often ask about the four layers named in Next.js 13-15 docs. They are still useful vocabulary:

| Layer | Where | Lifetime | Purpose |
| --- | --- | --- | --- |
| Request memoization | Server, per render | One request | Dedupe identical `fetch` or `cache()` calls |
| Data Cache | Server, persistent | Until revalidated | Store fetch/`unstable_cache` results across requests |
| Full Route Cache | Server, persistent | Until revalidated or redeploy | Store rendered HTML and RSC payload for static routes |
| Router Cache | Browser, in memory | Session / time based | Reuse visited and prefetched route payloads for instant navigation |

Cache Components folds these ideas into the `"use cache"` store plus the prerendered shell plus the client-side `stale` window.

## Example

### 1. A page with static, cached and streamed parts

```tsx
// app/blog/page.tsx  (cacheComponents: true)
import { Suspense } from "react";
import { cookies } from "next/headers";
import { cacheLife, cacheTag } from "next/cache";

export default function BlogPage() {
  return (
    <>
      <h1>Our Blog</h1>                       {/* static: in the shell */}
      <Posts />                               {/* cached: in the shell */}
      <Suspense fallback={<p>Loading prefs...</p>}>
        <Prefs />                             {/* runtime: streams */}
      </Suspense>
    </>
  );
}

async function Posts() {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");
  const res = await fetch("https://api.example.com/posts");
  const posts: { id: string; title: string }[] = await res.json();
  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}

async function Prefs() {
  const theme = (await cookies()).get("theme")?.value ?? "light";
  return <p>Theme: {theme}</p>;
}
```

Expected behaviour: the heading, the posts list and the fallback paragraph are in the HTML immediately. The theme paragraph streams in after. Calling `revalidateTag("posts", "max")` makes the next visitor trigger a background rebuild of the list.

### 2. Mutating and reading your own write

```ts
// app/lib/actions.ts
"use server";
import { updateTag, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";

export async function createPost(formData: FormData) {
  const post = await db.post.create({
    data: { title: String(formData.get("title")) },
  });
  updateTag("posts");              // author must see the new post at once
  redirect(`/posts/${post.id}`);   // redirect throws, so keep it last
}

// app/api/cms-webhook/route.ts
export async function POST() {
  revalidateTag("posts", "max");   // editors can wait a moment
  return Response.json({ ok: true });
}
```

Server Actions can use `updateTag`; a Route Handler (a webhook) cannot, so it uses `revalidateTag` with a profile.

### 3. Deduplicating a database call and passing runtime values

```tsx
import { cache } from "react";

// cache() dedupes within one render: layout and page share one query
export const getUser = cache(async (id: string) => db.user.findUnique({ where: { id } }));

// Runtime value read outside, passed as an argument (becomes part of the key)
async function Account() {
  const session = (await cookies()).get("session")?.value ?? "";
  return <Orders sessionId={session} />;
}
async function Orders({ sessionId }: { sessionId: string }) {
  "use cache";
  cacheLife("minutes");
  const orders = await fetchOrders(sessionId);
  return <p>{orders.length} orders</p>;
}
```

Note that React's `cache()` lasts for one request only, whereas `"use cache"` lasts across requests.

## Pitfalls

- Following an old tutorial: in Next.js 14 `fetch` was cached by default; in 15 and later it is not. Check the Next.js version and whether `cacheComponents` is on before trusting any caching advice.
- Reading `cookies()`, `headers()` or `searchParams` inside a `"use cache"` function. It is an error; read outside and pass the value as an argument, or use `"use cache: private"`.
- Caching per-user data in a shared cache and leaking it to other users. Anything derived from the session must either be an argument (so it is part of the key) or live in a private cache.
- Forgetting `cacheLife` so the `default` profile applies silently, or choosing the `seconds` profile and wondering why the content is not in the static shell (short-lived caches become dynamic holes).
- Using `revalidatePath` everywhere: it over-invalidates. Tag your data and call `revalidateTag` or `updateTag`.
- Assuming the in-memory cache survives on serverless or across instances. It does not; use `"use cache: remote"` with a cache handler, and note that `revalidateTag` on one self-hosted instance does not reach others unless your handler coordinates tags.
- Calling `redirect()` before revalidating: `redirect` throws, so code after it never runs.
- Using `Math.random()`, `Date.now()` or `crypto.randomUUID()` during render without `connection()` plus `<Suspense>` or a cache; Cache Components flags it.

> **Note:** Next.js caching has changed in almost every major release (14, 15, 16). In an interview, state the version you mean and explain the model, rather than reciting flags. Check https://nextjs.org/docs for the current behaviour before relying on details such as profile values.

## Revision questions

<details>
<summary>What does the "use cache" directive do, and what becomes part of the cache key?</summary>

It caches the return value of an async function, component or every export of a file. The arguments and any values captured from the surrounding scope become part of the key, so different inputs create separate entries. Arguments and return values must be serialisable, and the function cannot read runtime APIs such as `cookies()` directly (except in the `"use cache: private"` variant).

</details>

<details>
<summary>Explain stale, revalidate and expire in cacheLife.</summary>

`stale` is how long the client can reuse its copy without asking the server. `revalidate` is the age after which the server still serves the cached value but refreshes it in the background (stale-while-revalidate). `expire` is the age after which, if no one refreshed it, the entry is discarded and the next request waits for fresh data. For example the `hours` profile is 5m / 1h / 1d.

</details>

<details>
<summary>When would you use updateTag instead of revalidateTag?</summary>

Use `updateTag` in a Server Action when the user who made the change must see it immediately (read-your-own-writes): it expires the entry so the next read blocks for fresh data. Use `revalidateTag(tag, "max")` for stale-while-revalidate behaviour where a short delay is acceptable, and in Route Handlers (webhooks), where `updateTag` is not allowed.

</details>

<details>
<summary>What changed about fetch caching between Next.js 14, 15 and 16?</summary>

In 14 and earlier, `GET` fetches in the App Router were cached by default. In 15 they became uncached by default, and you opt in with `cache: "force-cache"` or `next.revalidate`. In 16, with `cacheComponents: true`, the unit of caching is the `"use cache"` directive; uncached data must be streamed behind Suspense or cached explicitly, and rendering uses Partial Prerendering.

</details>

<details>
<summary>What is the difference between React's cache() and "use cache"?</summary>

`cache()` memoizes a function for the duration of one server render, so layout and page calling the same function run the query once. It is gone after the request. `"use cache"` stores results across requests with a lifetime and tags, and participates in prerendering and revalidation.

</details>

<details>
<summary>A page uses cookies() and your whole route became dynamic. How do you restore a fast page under Cache Components?</summary>

Move the `cookies()` read into a small component wrapped in `<Suspense>` with a fallback, so the rest of the page stays in the static shell. Cache shared data with `"use cache"` and, if the cached part depends on the session, read the cookie outside and pass its value as an argument.

</details>

## Related

- [[nextjs-app-router]] for routing, layouts and route handlers
- [[react-server-components]] for the server and client component model that caching builds on
- [[nextjs-server-actions]] for the mutations that trigger revalidation
- [[nextjs-production]] for multi-instance cache handlers and deployment
- [[rendering-strategies]] for SSR, SSG, ISR and CSR compared
- [[react-concurrent]] for Suspense and streaming
- [[data-fetching-tanstack-query]] for client-side caching of server data
- [[backend/caching]] for general caching concepts such as TTL, invalidation and stampedes
