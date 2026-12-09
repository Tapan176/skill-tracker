---
title: "Rendering strategies: CSR, SSR, SSG, ISR and streaming"
summary: "Where and when HTML is produced: client-side rendering, server-side rendering, static generation, incremental regeneration, streaming SSR, partial prerendering, islands and hydration, with TTFB, LCP and SEO trade-offs."
parent: null
order: 170
level: intermediate
tags: [react, rendering, ssr, performance, nextjs]
updated: 2026-12-09
sources:
  - https://web.dev/articles/rendering-on-the-web
  - https://react.dev/reference/react-dom/client/hydrateRoot
  - https://react.dev/reference/react/Suspense
  - https://nextjs.org/docs/app/getting-started/server-and-client-components
  - https://nextjs.org/docs/app/guides/incremental-static-regeneration
  - https://web.dev/articles/vitals
---

## TL;DR

A web page's HTML can be produced in the browser (**CSR**), on the server for every request (**SSR**), once at build time (**SSG**), at build time and refreshed in the background (**ISR**), or streamed in pieces as it becomes ready (**streaming SSR**). Newer models mix these inside a single page (partial prerendering, islands, React Server Components). The choice trades time to first byte, time to a visible meaningful page, interactivity, freshness, server cost and SEO.

## Explained simply

### The problem, before any jargon

A browser can only show a page once it has **HTML**: the text that says "here is a heading, here is a list of products". With React, that HTML is produced by running your components. The big question is simply **who runs them, and when**:

- the visitor's browser, after it downloads your JavaScript,
- your server, every time someone asks for the page,
- your build machine, once, before anyone visits,
- or some mix of these.

Each answer changes how long the visitor stares at a blank screen, how fresh the content is, whether search engines and link previews can read it, and how much server you pay for. There is no single best answer, which is why there are so many acronyms.

### The picture to keep in your head

A pizza shop, where the pizza is the finished HTML page.

- **CSR (client-side rendering)**: the shop hands you a box with dough, toppings and a recipe, and you bake it at home. The shop is cheap to run, but you wait while you assemble and bake. In web terms: the server sends an almost empty page plus a JavaScript bundle, and the browser builds the content.
- **SSR (server-side rendering)**: the kitchen bakes a fresh pizza for every order. Always hot and made to your order (it can be personalised), but the kitchen is busy and you wait for the oven.
- **SSG (static site generation)**: every pizza is baked in the morning and kept in a warmer. Instant service, but toppings are whatever was decided that morning (the last **build**).
- **ISR (incremental static regeneration)**: the warmer, but every hour (or when the owner says so) a fresh pizza quietly replaces the old one. Customers in between still get the slightly older one; that is called **stale-while-revalidate**.
- **Streaming SSR**: the waiter brings the garlic bread the moment it is ready, while the pizza is still in the oven, instead of holding everything until the slowest item is done.
- **PPR (partial prerendering)**: the base is pre-baked in the morning and served immediately; your personal toppings are added at the counter.

One step has no pizza equivalent. Server-made HTML looks finished but its buttons do nothing yet. The browser must still download the JavaScript and let React attach click handlers to the existing HTML. That step is **hydration**. Until it finishes, the page looks ready but does not respond.

### The numbers people measure

- **TTFB** (time to first byte): when the first bit of the response arrives.
- **LCP** (largest contentful paint): when the biggest visible element appears. Google counts 2.5 seconds or less as good.
- **INP** (interaction to next paint): how quickly the page reacts to a click. 200 ms or less is good.

### Step by step: one product page, four ways

Take illustrative timings: the CDN answers in 50 ms, the database query takes 400 ms, downloading and running the JavaScript bundle takes 600 ms, and an API call from the browser takes 450 ms. Ignore everything else to keep the arithmetic easy.

**CSR**

1. 0 to 50 ms: an empty shell arrives (`<div id="root"></div>`). The screen is blank.
2. 50 to 650 ms: the bundle downloads and runs. Still blank.
3. 650 to 1,100 ms: the browser calls the API for the product data.
4. About 1,100 ms: content appears, already interactive.

**SSR**

1. 0 to 400 ms: the server runs the query. Nothing has been sent yet.
2. About 450 ms: full HTML with the product arrives (TTFB around 450 ms) and is painted.
3. 450 to 1,050 ms: the bundle downloads and hydrates. The page is visible but buttons are dead.
4. About 1,050 ms: interactive.

**SSG**

1. About 50 ms: a ready-made HTML file comes from the CDN and is painted.
2. 50 to 650 ms: hydration.
3. About 650 ms: interactive. But the stock count is whatever it was at build time.

**Streaming SSR**

1. About 60 ms: the server sends the header, layout and a "Loading reviews..." placeholder at once.
2. About 450 ms: the server sends the reviews' HTML plus a tiny script that swaps out the placeholder.
3. Hydration happens piece by piece, starting with whatever the user clicks.

| Strategy | First paint | Content visible | Interactive |
| --- | --- | --- | --- |
| CSR | 1,100 ms | 1,100 ms | 1,100 ms |
| SSR | 450 ms | 450 ms | 1,050 ms |
| SSG | 50 ms | 50 ms (maybe stale) | 650 ms |
| Streaming | 60 ms (shell) | 450 ms (reviews) | in pieces |

Change the numbers and the ranking changes. With a very slow database, SSR's first byte can arrive later than a CSR shell from a CDN, which is why you measure rather than assume.

### Why freshness and cost pull the other way

SSG and ISR are fast because the work was done ahead of time, which also means the page can be out of date and cannot depend on who is asking. SSR is always fresh and can read the visitor's cookies, but the server works on every request, and that costs money and must scale under traffic spikes. ISR and PPR are compromises: mostly pre-made, with bounded staleness or small fresh holes.

### Hydration mismatches

Hydration assumes the browser's first render produces exactly the same HTML as the server did. If a component prints the current time, a random number or the window width during render, the two disagree. React warns and may throw away the server HTML and render again on the client. The fix is to compute such values after the page loads (in `useEffect`) or to pass the server's value down.

### How you will use this

- **"View source" test**: if the raw HTML contains your text, it was server or build rendered; an empty root `div` means CSR.
- Blog, docs, marketing pages: SSG.
- Large product catalogue or news site: ISR (in Next.js 16, `"use cache"` with `cacheLife` expresses the same idea).
- Logged-in dashboard with no SEO needs: CSR or SSR.
- Personalised page that must be indexed: SSR, ideally streamed, or PPR.
- One slow section blocking a whole page: wrap it in `<Suspense>` so the rest streams first.
- Next.js lets you choose per route, so most real apps are **hybrid**.

## Core idea

### Vocabulary: what are we measuring?

- **TTFB (Time To First Byte)**: how long until the first byte of the response arrives. Slow server work raises it.
- **FCP (First Contentful Paint)**: when any content first appears.
- **LCP (Largest Contentful Paint)**: when the biggest above-the-fold element (hero image or heading) renders. A Core Web Vital; "good" is 2.5 seconds or less at the 75th percentile.
- **INP (Interaction to Next Paint)**: responsiveness to user input, replaced FID as a Core Web Vital in March 2024; "good" is 200 ms or less.
- **CLS (Cumulative Layout Shift)**: visual stability; "good" is 0.1 or less.
- **TTI / hydration delay**: the time until the page not only looks ready but responds to clicks.
- **Hydration**: after server-rendered HTML arrives, React runs in the browser, rebuilds its component tree, and attaches event handlers to the existing DOM instead of recreating it (`hydrateRoot`). Until hydration finishes, the page looks interactive but is not.
- **Crawler / SEO**: search engines can run JavaScript but do so in a delayed, resource-limited second pass; other crawlers, link-preview bots and AI scrapers often do not run it at all. HTML that already contains the content is safer.

### Strategy 1: Client-Side Rendering (CSR)

The server sends a near-empty HTML shell (`<div id="root"></div>`) and a JavaScript bundle. The browser downloads, parses and executes the bundle, then fetches data and builds the DOM.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Static host or CDN
  participant A as API
  B->>S: GET /
  S-->>B: empty shell + script tags
  B->>S: GET bundle.js
  S-->>B: JavaScript
  Note over B: JS runs, page still blank
  B->>A: GET /api/data
  A-->>B: JSON
  Note over B: DOM built, content visible
```

- **Used by**: Vite + React single-page apps (SPAs), dashboards behind a login.
- **Pros**: simple hosting (any static host), smooth navigation after load (client routing), no server rendering cost, easy to reason about.
- **Cons**: blank screen until JS and data finish (a waterfall: HTML, then JS, then data); slower FCP and LCP, especially on slow devices; weak SEO and link previews unless pre-rendered; large bundles delay INP.
- **Best for**: authenticated apps where SEO is irrelevant and users return often (caching helps), internal tools.

### Strategy 2: Server-Side Rendering (SSR)

For each request the server runs your React components, produces full HTML with data already inside, and sends it. The browser shows it immediately, then downloads JS and **hydrates**.

- **Pros**: content visible early (good FCP/LCP), crawlers see real HTML, personalised content (cookies, headers, geolocation).
- **Cons**: TTFB includes server work, because HTML cannot start until data is loaded (in classic `renderToString` SSR); a server (or serverless function) must run for every request, which costs money and needs scaling; hydration still downloads and executes the full JS for those components, and the "uncanny valley" gap (visible but not yet interactive) exists.
- **Best for**: personalised or frequently changing pages that must be indexable (product pages with live stock, social feeds).

### Strategy 3: Static Site Generation (SSG)

HTML is generated once at build time and served as files from a CDN.

- **Pros**: best TTFB (a CDN edge file), cheap, resilient to traffic spikes and server failure, excellent SEO.
- **Cons**: content is as old as the last build; build time grows with page count; per-user content must be fetched on the client after load.
- **Best for**: docs, blogs, marketing pages, this site (Next.js `output: "export"`). In the Next.js App Router, a route with no dynamic API usage is statically prerendered at build; dynamic segments need `generateStaticParams` to list which params to build.

### Strategy 4: Incremental Static Regeneration (ISR)

ISR keeps SSG's speed but lets static pages refresh without a full rebuild. A page is served from cache; after a `revalidate` interval (or when you call `revalidateTag`/`revalidatePath` on demand) the next request triggers a background regeneration while visitors continue to get the stale copy (**stale-while-revalidate**). Pages not generated at build can be generated on the first request and cached.

- **Pros**: static performance with bounded staleness; huge catalogues without giant builds.
- **Cons**: needs a server runtime with a cache store (not available in a pure static export); in multi-instance deployments the cache must be shared; a visitor can see stale data until regeneration finishes.
- **Best for**: e-commerce catalogues, news articles, CMS-driven pages. In Next.js 16 the same idea is expressed with `"use cache"` and `cacheLife` (see [[nextjs-data-caching]]).

### Strategy 5: Streaming SSR and Suspense

Classic SSR is all-or-nothing: the slowest query blocks the whole page. **Streaming SSR** sends HTML in chunks over a single HTTP response (chunked transfer encoding). React 18+ (`renderToPipeableStream`, `renderToReadableStream`) renders the shell immediately, and wraps slow parts in `<Suspense fallback>`. When a slow part is ready, React streams its HTML plus a tiny inline script that swaps out the fallback.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: GET /product/42
  S-->>B: shell HTML with header and Suspense fallbacks
  Note over B: Content already painting, LCP can happen
  S-->>B: chunk: reviews HTML + swap script
  S-->>B: chunk: recommendations HTML + swap script
  Note over B: JS hydrates in pieces
```

Two benefits stack. **Streaming** improves TTFB and FCP because bytes flow early. **Selective hydration** lets React hydrate Suspense boundaries independently and prioritise the one a user clicks. In Next.js App Router, `loading.tsx` creates a Suspense boundary around a route segment automatically.

Caveats: HTTP status and headers are sent with the first chunk, so a late failure cannot change the status to 404 or redirect the response (Next.js handles `notFound()` and `redirect()` specially, but only before streaming begins); some proxies buffer responses and defeat streaming.

### Strategy 6: Partial Prerendering (PPR) and Cache Components

**Partial prerendering** combines static and dynamic output in one route. At build time the static **shell** (layout, navigation, anything not request-specific) is prerendered and served from the CDN instantly. Dynamic holes, wrapped in `<Suspense>`, stream in at request time. In Next.js 16 this behaviour comes with Cache Components (`cacheComponents: true` in `next.config`), which supersedes the earlier experimental `ppr` flag. Check the current docs before depending on exact config names, since this area has moved quickly.

- **Pros**: static TTFB plus personalised or fresh content, with one route and no choice between "static page" and "dynamic page".
- **Cons**: requires disciplined Suspense boundaries and caching decisions; ties you to a framework with this feature and to a host that supports streaming.

### Strategy 7: Islands architecture and progressive/resumable approaches

- **Islands (Astro, Fresh, Eleventy with partial hydration)**: render the page to static HTML and hydrate only small interactive components ("islands"). Very little JS shipped. Astro lets you use React for the islands.
- **React Server Components (RSC)**: components that run only on the server and never ship their JS to the browser, so even hydrated pages carry less client JavaScript. This is orthogonal to SSR: SSR makes HTML, RSC decides which components exist on the client (see [[react-server-components]]).
- **Resumability (Qwik)**: serialises app state into HTML so the client resumes without re-running component code to hydrate. Different mental model, same goal: avoid hydration cost.
- **Progressive enhancement**: server-rendered forms work without JavaScript (React 19 Actions, Next.js Server Actions), improving robustness.

### Strategy 8: Edge rendering and on-demand/hybrid

SSR can run at CDN edge locations (Cloudflare Workers, Vercel Edge/Fluid compute) close to the user to reduce TTFB, though a database in one region can erase the gain (the **data gravity** problem). Many production apps are **hybrid**: static marketing pages, ISR for the catalogue, SSR for the cart, CSR for the account dashboard. Next.js lets you choose per route, and even per component.

### Hydration issues

Hydration expects the first client render to produce exactly the same DOM as the server HTML. Mismatches (a `Date.now()`, `Math.random()`, `window.innerWidth`, or locale-dependent formatting evaluated during render) cause a **hydration mismatch** warning in React and can make it discard server HTML and re-render on the client. Fixes: compute differing values in `useEffect` (client only), use `useId` for ids, pass the server's timestamp or locale down as props, or `suppressHydrationWarning` for single unavoidable text differences (one level deep). Browser extensions that modify the DOM can also trigger mismatches.

### Choosing a strategy

```mermaid
flowchart TD
  A["New page"] --> B{"Content same for all users?"}
  B -- "No: per user" --> C{"Needs SEO?"}
  C -- "No" --> CSR["CSR or SSR behind login"]
  C -- "Yes" --> SSR["SSR or PPR with streamed holes"]
  B -- "Yes" --> D{"Changes often?"}
  D -- "Rarely" --> SSG["SSG"]
  D -- "Hourly or on events" --> ISR["ISR / use cache + cacheLife"]
  D -- "Every request" --> SSR
```

### Comparison table

| Strategy | HTML produced | TTFB | LCP | Freshness | SEO | Server cost | JS to hydrate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CSR | Browser, after JS | Fast (static shell) | Slow | Live data after load | Weak | Minimal | All |
| SSR | Server per request | Slower (waits for data) | Good | Always fresh | Strong | High | All SSR'd components |
| Streaming SSR | Server, in chunks | Fast (shell first) | Good | Fresh | Strong | High | Selective, in pieces |
| SSG | Build time | Best (CDN file) | Best | Stale until rebuild | Strong | Lowest | Interactive parts |
| ISR | Build + background refresh | Best (cache hit) | Best | Bounded staleness | Strong | Low-medium | Interactive parts |
| PPR | Static shell + streamed holes | Best (shell from CDN) | Good-best | Mixed | Strong | Medium | Interactive parts |
| Islands | Build or server, mostly static | Best | Best | Depends | Strong | Low | Only islands |

(Qualitative ratings; real numbers depend on your data sources, CDN, bundle size and device mix, so measure.)

## Example

### Example 1: spot the strategy from the HTML

```bash
$ curl -s https://example.com/ | head -c 300
# CSR shell:      <body><div id="root"></div>(a module script tag pointing at /assets/index-a1b2.js)
# SSR/SSG output: <body><main><h1>Spring sale</h1><ul><li>Blue shirt</li>...
```

The simple check: "view source" (not the Elements panel). Content in the raw HTML means SSR/SSG/ISR; an empty root means CSR.

### Example 2: choosing strategies per route in Next.js App Router

```tsx
// app/blog/[slug]/page.tsx  -> SSG: params listed at build time
export async function generateStaticParams() {
  const posts = await fetch("https://cms.example.com/posts").then((r) => r.json());
  return posts.map((p: { slug: string }) => ({ slug: p.slug }));
}

// app/dashboard/page.tsx  -> dynamic: reads cookies, so it renders per request
import { cookies } from "next/headers";
export default async function Dashboard() {
  const session = (await cookies()).get("session")?.value;
  return <h1>{session ? "Welcome back" : "Please sign in"}</h1>;
}
```

```tsx
// app/product/[id]/page.tsx  -> static shell + streamed dynamic hole
import { Suspense } from "react";
export default function Product({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <ProductDetails params={params} />            {/* cached or static */}
      <Suspense fallback={<p>Loading stock...</p>}>
        <LiveStock params={params} />                {/* request-time data, streamed in later */}
      </Suspense>
    </>
  );
}
```

### Example 3: a hydration mismatch and its fix

```tsx
// Bug: server and client compute different strings
function Clock() { return <p>{new Date().toLocaleTimeString()}</p>; }

// Fix: render a stable value first, then update on the client only
function Clock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => { setNow(new Date().toLocaleTimeString()); }, []); // runs only in the browser
  return <p>{now ?? "--:--:--"}</p>;
}
```

### Example 4: manual streaming with React (concept)

```tsx
// Node server entry (simplified): shell is sent as soon as it is ready; Suspense parts follow
import { renderToPipeableStream } from "react-dom/server";

app.get("/", (req, res) => {
  const { pipe } = renderToPipeableStream(<App />, {
    bootstrapScripts: ["/client.js"],
    onShellReady() { res.setHeader("content-type", "text/html"); pipe(res); },
    onShellError() { res.statusCode = 500; res.send("Error"); },
  });
});
```

## Pitfalls

- **Assuming SSR is always faster**: for a slow database, SSR's TTFB can be worse than a CSR shell from a CDN. Measure TTFB and LCP with real-user data.
- **Equating SSR with no JavaScript**: SSR pages still ship and run JS to hydrate; hydration cost can dominate INP on low-end phones.
- **Hydration mismatches** from dates, random values, browser-only globals (`window`, `localStorage`) during render. Guard them behind `useEffect`.
- **One slow query blocking the page**: wrap independent slow parts in separate `<Suspense>` boundaries so they stream.
- **Request waterfalls on the server**: awaiting data sequentially (`await a(); await b();`) when they are independent; use `Promise.all`.
- **Using ISR on a static export**: `output: "export"` has no server to regenerate pages; ISR needs a Node or platform runtime.
- **Proxies that buffer** (some CDNs, nginx without `proxy_buffering off`) negate streaming.
- **Caching personalised HTML** at a CDN by mistake leaks one user's page to another. Vary or bypass cache for cookie-dependent responses.
- **Ignoring layout shift** from fallbacks: give skeletons the same dimensions as real content.

> **Note:** The terms are often used loosely. "SSR" in framework docs may mean "any server-produced HTML" (including SSG at build time). Ask what is rendered when: at build, per request, or on a schedule.

## Revision questions

<details>
<summary>Compare CSR, SSR and SSG in terms of TTFB, LCP, SEO and server cost.</summary>

CSR: fast TTFB (static shell) but slow LCP because content waits for JS and data, weak SEO, minimal server cost. SSR: TTFB includes server work, LCP good because HTML has content, strong SEO, highest server cost. SSG: best TTFB and LCP from a CDN, strong SEO, lowest cost, but content is as stale as the last build.

</details>

<details>
<summary>What is hydration and what causes a hydration mismatch?</summary>

Hydration attaches React's event handlers and state to HTML that the server already produced, by re-running components in the browser and reusing the DOM. If the first client render differs from server HTML, for example because of `Date.now()`, `Math.random()`, `window` checks or locale differences, React warns and may re-render from scratch. Compute such values in effects or pass them as props.

</details>

<details>
<summary>How does ISR work and when would you choose it over SSR?</summary>

A static page is served from cache; after the revalidate window (or on-demand invalidation) the next request triggers a background regeneration while still serving the stale copy (stale-while-revalidate). Choose it when pages are shared across users and can tolerate bounded staleness, giving CDN speed without rendering on every request. Use SSR when content is per-user or must be exactly current.

</details>

<details>
<summary>How does streaming SSR improve user-perceived performance?</summary>

The server sends the shell immediately and streams Suspense-wrapped sections as they resolve, so TTFB and FCP are not blocked by the slowest data source. React also hydrates boundaries selectively, prioritising what the user interacts with. The trade-off is that status code and headers are fixed at the first chunk.

</details>

<details>
<summary>What problem does partial prerendering solve?</summary>

It removes the per-route choice between static and dynamic. The static shell is prerendered and served from the CDN with minimal TTFB, while request-specific parts inside Suspense boundaries stream in dynamically. In Next.js 16 this is enabled through Cache Components.

</details>

<details>
<summary>How would you decide the rendering strategy for a marketing site, a product catalogue and a logged-in dashboard?</summary>

Marketing site: SSG (changes rarely, SEO critical). Catalogue: ISR or `use cache` with a revalidation time, plus on-demand revalidation when products change, and streamed dynamic parts for stock or price. Dashboard: CSR or SSR behind auth with streaming; SEO is irrelevant and data is per user.

</details>

## Related

- [[nextjs-app-router]] for how these strategies map onto routes and files
- [[react-server-components]] for reducing client JavaScript
- [[nextjs-data-caching]] for `use cache`, `cacheLife` and revalidation
- [[react-concurrent]] for Suspense and transitions underpinning streaming
- [[react-performance]] for bundle size and hydration costs
- [[javascript/browser-rendering]] for the critical rendering path in the browser
- [[backend/caching]] for CDN and cache-layer fundamentals
- [[nextjs-production]] for deployment targets that support each strategy
