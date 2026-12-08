---
title: "Next.js App Router fundamentals"
summary: "How the Next.js App Router works: file-system routing, layouts and pages, special files (loading, error, not-found), Link and navigation, dynamic and catch-all routes, route groups, route handlers, metadata and static export."
parent: null
order: 180
level: intermediate
tags: [nextjs, react, routing, app-router]
updated: 2026-12-08
sources:
  - https://nextjs.org/docs/app/getting-started/layouts-and-pages
  - https://nextjs.org/docs/app/api-reference/file-conventions
  - https://nextjs.org/docs/app/getting-started/route-handlers
  - https://nextjs.org/docs/app/guides/static-exports
  - https://nextjs.org/docs/app/api-reference/functions/generate-metadata
  - https://nextjs.org/docs/app/api-reference/components/link
---

## TL;DR

The **App Router** is Next.js's routing system built on React Server Components. Folders inside `app/` become URL segments, and special files inside them (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`) define what renders. Layouts nest and persist across navigation, `<Link>` does client-side transitions with prefetching, dynamic segments use `[brackets]`, and route handlers are API endpoints. As of December 2026 this is Next.js 16 with React 19; this very site uses `output: "export"` to produce static files.

## Core idea

### Next.js in one paragraph

**Next.js** is a React framework that adds routing, rendering strategies (see [[rendering-strategies]]), data fetching, bundling (Turbopack is the default bundler in Next.js 16), image and font optimisation, and deployment targets. It has two routers: the older **Pages Router** (`pages/` directory, `getServerSideProps`) which is still supported, and the **App Router** (`app/` directory), recommended for new projects. Both can coexist in one app during migration.

### File-system routing

You do not write a route table. The folder structure is the route table. A folder is a **route segment**; a route becomes publicly accessible only when the folder contains a `page` file (or a `route` file).

```
app/
  layout.tsx            <- root layout (required): wraps every page, has <html> and <body>
  page.tsx              <- /
  about/
    page.tsx            <- /about
  blog/
    layout.tsx          <- wraps /blog and everything below it
    page.tsx            <- /blog
    [slug]/
      page.tsx          <- /blog/hello-world
  api/
    health/
      route.ts          <- GET /api/health
```

Files in a segment folder can be colocated safely: a `components/` or `utils.ts` next to `page.tsx` is not routable, because only the special files create routes. Prefix a folder with `_` (`_components`) to make the intent explicit and exclude it from routing.

### The special files

| File | Purpose | Notes |
| --- | --- | --- |
| `page.tsx` | The UI unique to a route; makes the segment reachable | Receives `params` and `searchParams` as Promises (since Next.js 15) |
| `layout.tsx` | UI shared by a segment and its children; preserves state, does not re-render on navigation between children | Receives `children`; root layout must render `<html>` and `<body>` |
| `template.tsx` | Like a layout but remounts on every navigation | For enter/exit animations, per-page effects |
| `loading.tsx` | Instant loading UI; wraps the segment's page in a `<Suspense>` boundary | Streams the page when ready |
| `error.tsx` | Error boundary for the segment and children | Must be a Client Component; receives `error` and a `reset` function |
| `global-error.tsx` | Catches errors in the root layout | Replaces the whole document, so renders `<html>` |
| `not-found.tsx` | Rendered when `notFound()` is called or a URL does not match | Root version also handles unmatched URLs |
| `route.ts` | Route Handler: an HTTP endpoint | Cannot coexist with `page.tsx` at the same segment |
| `default.tsx` | Fallback for parallel routes | Advanced |
| `forbidden.tsx` / `unauthorized.tsx` | UI for `forbidden()` and `unauthorized()` calls | Newer; check the docs for stability in your version |
| `opengraph-image.tsx`, `icon.tsx`, `sitemap.ts`, `robots.ts` | Metadata files generated or read at build time | |

The component hierarchy for one segment looks like this:

```mermaid
flowchart TD
  L["layout.tsx"] --> T["template.tsx"]
  T --> E["error.tsx boundary"]
  E --> S["loading.tsx Suspense boundary"]
  S --> N["not-found.tsx boundary"]
  N --> P["page.tsx"]
```

### Layouts and nesting

Layouts are nested automatically: the root layout wraps `blog/layout.tsx`, which wraps `blog/[slug]/page.tsx`. On navigation between pages that share a layout, the layout **does not unmount or re-render**, so state in it (a sidebar scroll position, a search box) survives. A layout cannot read the current pathname's child params directly and cannot pass data to its children via props; share data by fetching in each place (requests are deduplicated or cached; see [[nextjs-data-caching]]) or by using context in a client component.

```tsx
// app/layout.tsx  (root layout: a Server Component by default)
import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "My site", template: "%s | My site" } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav>{/* shared header */}</nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
```

### Navigation

- **`<Link href="/about">`** (from `next/link`) renders an `<a>` and navigates on the client without a full reload. In production, links in the viewport are **prefetched**: the static shell (and in many setups the first loading boundary) is fetched ahead of time, so clicks feel instant. Props include `prefetch`, `replace`, `scroll`.
- **`useRouter()`** (from `next/navigation`, Client Components only) gives `push`, `replace`, `back`, `refresh`, `prefetch` for programmatic navigation. Do not import from `next/router`; that is the Pages Router.
- **`usePathname()`**, **`useSearchParams()`**, **`useParams()`**: read the URL in Client Components. `useSearchParams` makes a static route dynamic unless wrapped in `<Suspense>`.
- **`redirect('/login')`** and **`notFound()`** (from `next/navigation`) work in Server Components, route handlers and Server Actions by throwing special errors, so do not catch them in a blanket `try/catch`. `permanentRedirect` issues a 308.
- Plain `<a href>` triggers a full document load. Use it for external links.

React Router style SPA navigation is in [[react-router]]; the App Router replaces it inside Next.js.

### Dynamic routes

| Pattern | Folder | Matches | `params` |
| --- | --- | --- | --- |
| Dynamic segment | `[slug]` | `/blog/a` | `{ slug: "a" }` |
| Catch-all | `[...parts]` | `/docs/a/b/c` | `{ parts: ["a","b","c"] }` |
| Optional catch-all | `[[...parts]]` | `/docs` and `/docs/a/b` | `{ parts?: string[] }` |
| Route group | `(marketing)` | no URL effect | none |
| Private folder | `_lib` | not routable | none |
| Parallel route slot | `@modal` | renders alongside siblings | props to layout |
| Intercepting route | `(.)photo`, `(..)photo` | shows another route inside the current layout (modals) | |

Since Next.js 15, `params` and `searchParams` are Promises in pages, layouts and handlers:

```tsx
// app/blog/[slug]/page.tsx
export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;          // must be awaited in Next.js 15+
  return <h1>Post: {slug}</h1>;
}

// Tell Next.js which slugs to prerender at build time (required for static export)
export async function generateStaticParams() {
  return [{ slug: "hello-world" }, { slug: "second-post" }];
}
```

For dynamic params you did not list, `dynamicParams` (default `true`) generates them on demand on a server runtime; set `export const dynamicParams = false` to return 404 instead (and static exports need this).

**Route groups** `(name)` organise code and let several layouts exist at the same URL depth: `app/(shop)/layout.tsx` and `app/(admin)/layout.tsx` each wrap their own pages without changing URLs.

### Route Handlers

A **Route Handler** (`route.ts`) defines an HTTP endpoint using the web-standard `Request` and `Response` objects. Export functions named for HTTP methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`.

```ts
// app/api/todos/route.ts
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get("limit") ?? 10);
  return NextResponse.json({ items: [], limit });
}

export async function POST(request: Request) {
  const body = await request.json();                 // validate with a schema in real code
  return NextResponse.json({ created: body }, { status: 201 });
}
```

Use route handlers for webhooks, mobile clients, public APIs and non-HTML responses (RSS, images). For form submissions and mutations from your own UI, prefer Server Actions ([[nextjs-server-actions]]); for reads, fetch directly in Server Components rather than calling your own route handler.

### Metadata and SEO

Export a static `metadata` object or an async `generateMetadata({ params })` from a layout or page. Next.js renders the `<title>`, `<meta>` and Open Graph tags into the HTML head, which streaming-aware crawlers see. Special files `sitemap.ts`, `robots.ts`, `opengraph-image.tsx` and `manifest.ts` generate those assets.

### Static export (this site)

Setting `output: "export"` in `next.config.ts` makes `next build` emit plain HTML, CSS and JS into `out/`, deployable to any static host or CDN. Supported: Server Components (rendered at build time), `<Link>` with client navigation, dynamic routes listed by `generateStaticParams`, route handlers that only use `GET` and are static, metadata. **Not supported**: anything needing a server at request time, such as `cookies()`/`headers()` rendering, Server Actions, `proxy.ts`, ISR/revalidation, `dynamicParams`, and the default image optimiser (use `images: { unoptimized: true }` or a custom loader). This is covered further in [[nextjs-production]].

```ts
// next.config.ts
import type { NextConfig } from "next";
const config: NextConfig = { output: "export", images: { unoptimized: true }, trailingSlash: true };
export default config;
```

### Server and Client Components at a glance

Every file under `app/` is a **Server Component** by default: it runs only on the server (at build or request time), can be `async`, and ships no JS for itself. Add `"use client"` at the top of a file to make it a **Client Component** for state, effects and event handlers. Pages and layouts are usually Server Components that import small Client Component leaves. The full model is in [[react-server-components]].

### Project structure and conventions

- `app/` routes; `public/` static files served at `/`; `next.config.ts`; `proxy.ts` at the root (formerly `middleware.ts`) for request-time interception; `.env*` for env vars.
- Path alias `@/` (configured in `tsconfig.json`) avoids long relative imports.
- Optional `src/` folder keeps config files separate from source.
- Use `next/image` for images, `next/font` for fonts, `next/script` for third-party scripts.

## Explained simply

Think of `app/` as a building directory. Each folder is a door; a door opens to a room only if there is a `page.tsx` inside. A `layout.tsx` is the hallway built around a set of rooms: once you are in the hallway, walking between rooms does not rebuild it, so the lamps stay on. `loading.tsx` is a "please wait" sign shown while the room is being prepared, `error.tsx` is the fire door that confines a problem to one wing, and `not-found.tsx` is the "no such room" sign. A route handler is the loading dock: no pretty room, just goods in and out over HTTP.

## Example

### Example 1: a blog section with layout, loading and error

```
app/blog/
  layout.tsx       <- adds a sidebar; persists while moving between posts
  loading.tsx      <- skeleton while a post streams
  error.tsx        <- "use client"; offers a retry button
  page.tsx         <- list of posts
  [slug]/page.tsx  <- one post
```

```tsx
// app/blog/error.tsx
"use client";   // error boundaries must be Client Components
export default function BlogError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert">
      <p>Could not load the post: {error.message}</p>
      <button onClick={() => reset()}>Try again</button>  {/* re-renders the segment */}
    </div>
  );
}
```

```tsx
// app/blog/[slug]/page.tsx
import { notFound } from "next/navigation";
import type { Metadata } from "next";

async function getPost(slug: string) {
  const res = await fetch(`https://cms.example.com/posts/${slug}`);
  return res.ok ? res.json() : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  return { title: post?.title ?? "Not found" };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();                 // renders the nearest not-found.tsx with a 404
  return <article><h1>{post.title}</h1><div>{post.body}</div></article>;
}
```

### Example 2: active navigation link (a Client Component)

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();                       // current URL path in the browser
  const active = pathname === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={active ? "font-bold" : ""}>
      {children}
    </Link>
  );
}
```

### Example 3: creating and running an app

```bash
$ npx create-next-app@latest my-app   # prompts: TypeScript, ESLint, Tailwind, src dir, App Router, import alias
$ cd my-app && npm run dev
  Next.js 16.x (Turbopack)
  - Local: http://localhost:3000
$ npm run build                       # prints a route table marking each route static or dynamic
```

### Pages Router vs App Router

| Aspect | Pages Router (`pages/`) | App Router (`app/`) |
| --- | --- | --- |
| Components | Client-side React with SSR | Server Components by default |
| Data | `getStaticProps`, `getServerSideProps` | `async` components, `fetch`, `use cache` |
| Layouts | `_app.tsx`, manual per-page layouts | Nested `layout.tsx` that persist |
| Loading/error UI | Manual | `loading.tsx`, `error.tsx` |
| API endpoints | `pages/api/*` | `route.ts` handlers |
| Streaming | Limited | First-class via Suspense |
| Status | Supported, maintenance | Recommended |

## Pitfalls

- **Forgetting to `await params`** in Next.js 15 and 16: they are Promises. Using them synchronously is an error or warning.
- **Importing from `next/router`** in the App Router. Use `next/navigation`.
- **Using hooks or event handlers in a Server Component**: add `"use client"` in a small leaf component, not at the top of every page.
- **Catching `redirect()` or `notFound()` in `try/catch`**: they work by throwing; re-throw or call them outside the `try`.
- **`useSearchParams` without Suspense** makes the whole route dynamic or fails the static build.
- **Putting `page.tsx` and `route.ts` in the same folder**: not allowed. Separate the API under `app/api/...`.
- **Expecting layouts to re-render** on navigation (they do not), or to receive `searchParams` (they do not). Read in the page or client components.
- **Static export surprises**: dynamic routes without `generateStaticParams`, Server Actions, cookies/headers, or default image optimisation fail the build.
- **Assuming a `layout` can guard auth**: layouts are not re-run per navigation, so never rely on one for authorisation; check close to the data ([[nextjs-production]]).

> **Note:** Next.js moves quickly. Convention details such as caching defaults, `proxy.ts` and experimental files change between major versions; always read the docs for the version in your `package.json`.

## Revision questions

<details>
<summary>How does routing work in the Next.js App Router?</summary>

Folders under `app/` are URL segments; a segment is routable only if it contains `page.tsx` (UI) or `route.ts` (HTTP handler). Special files such as `layout`, `loading`, `error` and `not-found` wrap the page in nested boundaries. Dynamic segments use `[param]`, catch-alls `[...param]`, and route groups `(name)` organise without affecting URLs.

</details>

<details>
<summary>What is the difference between a layout and a template?</summary>

A layout persists across navigations between its children: it is not remounted and keeps state. A template wraps children too, but gets a new instance (state reset, effects re-run) on each navigation, which suits enter animations or per-page logging.

</details>

<details>
<summary>What do `loading.tsx` and `error.tsx` actually do?</summary>

`loading.tsx` wraps the segment's page in a Suspense boundary and shows its content as a fallback while the page streams. `error.tsx` creates a React error boundary (hence it must be a Client Component) that catches errors in the segment and its children and exposes a `reset` function to retry.

</details>

<details>
<summary>When do you use a Route Handler instead of a Server Action or fetching in a Server Component?</summary>

Route Handlers are for HTTP endpoints consumed by external clients: webhooks, mobile apps, public APIs, non-HTML responses. For your own UI, read data directly in Server Components and mutate with Server Actions, which avoids an extra network hop and gives type-safe calls.

</details>

<details>
<summary>What works and what does not with `output: "export"`?</summary>

Works: prerendered Server Components, client-side navigation, dynamic routes with `generateStaticParams`, metadata, static GET route handlers. Does not work: anything needing a server at request time, including Server Actions, cookies/headers, `proxy.ts`, ISR/revalidation, on-demand dynamic params and the built-in image optimiser.

</details>

<details>
<summary>Why are `params` awaited in recent Next.js versions?</summary>

Since Next.js 15, `params` and `searchParams` are Promises so the framework can start rendering and prefetching before request-specific values are resolved. You `await params` in async components, or read them with `use(params)` in Client Components.

</details>

## Related

- [[react-server-components]] for server versus client components in depth
- [[rendering-strategies]] for SSG, SSR, ISR and streaming trade-offs
- [[nextjs-data-caching]] for fetching, `use cache` and revalidation
- [[nextjs-server-actions]] for mutations and forms
- [[nextjs-production]] for deployment, `proxy.ts` and static export limits
- [[react-router]] for SPA routing outside Next.js
- [[react-accessibility]] for the built-in route announcer and focus on navigation
- [[styling-react]] for where global CSS and CSS Modules may be imported
