---
title: "React Server Components"
summary: "Components that run only on the server: server vs client components, the use client boundary, the serialisation rules for props, fetching data on the server, composition patterns, the RSC payload, and common mistakes."
parent: nextjs-app-router
order: 10
level: advanced
tags: [react, server-components, nextjs, rsc]
updated: 2026-12-09
sources:
  - https://react.dev/reference/rsc/server-components
  - https://react.dev/reference/rsc/use-client
  - https://react.dev/reference/rsc/use-server
  - https://nextjs.org/docs/app/getting-started/server-and-client-components
  - https://react.dev/blog/2020/12/21/data-fetching-with-react-server-components
  - https://react.dev/blog/2024/12/05/react-19
---

## TL;DR

A **Server Component** is a React component that runs only on the server (at build time or per request), can be `async`, can read databases and secrets directly, and sends no JavaScript for itself to the browser. A **Client Component** (marked `"use client"`) is the familiar kind that hydrates and uses state, effects and event handlers. You compose them: server components render the data-heavy structure and pass serialisable props into small interactive client "islands". This shrinks bundles and removes client-side fetch waterfalls, at the cost of learning a strict boundary.

## Explained simply

### The problem, before any jargon

In classic React, every component you write is shipped to the browser as JavaScript. That has two costs.

First, size. A blog page that turns Markdown into HTML would send the Markdown parser, and every library it depends on, to every visitor, just to display text that never changes. Second, data. A component running in the browser cannot read your database. It has to load, then call an API, then wait for the answer, then render. The user sees HTML, then JavaScript downloads, then a spinner, then data. Each "then" is a round trip, and a chain of them is called a **waterfall**.

**React Server Components (RSC)** fix both by letting some components run only on the server. They can read the database directly, use secret keys safely, and send back only their finished output. Their own code never reaches the browser.

### The picture to keep in your head

Think of a restaurant.

- The **kitchen** is the server. It has the pantry, the fridge and the supplier's phone number: your database, files and secrets.
- A **Server Component** is a dish cooked in the kitchen. The diner receives the finished plate, not the recipe or the pantry. In code: a normal React component with no special marker, which may be `async` and `await` a database query. No JavaScript for it is sent to the browser.
- A **Client Component** is a tool handed to the diner, such as a pepper grinder, because it needs the diner's own hands. In code: a component in a file that starts with `"use client"`. It can use state (`useState`), effects (`useEffect`) and click handlers, and its JavaScript *is* sent to the browser.
- The **pass** between kitchen and dining room is the **boundary**. Only things that can be packed and carried can cross it. Props sent from a Server Component to a Client Component must be **serialisable**: turned into text and rebuilt on the other side. Numbers, strings, plain objects, arrays, dates and JSX are fine. A function or a live database connection is like trying to hand the diner a lit gas stove: it cannot cross.
- The packed description of everything that crosses, finished output plus "put a pepper grinder here with these settings", is the **RSC payload**.
- Sometimes the diner needs to ask the kitchen to do something, such as "add this to my order". That is a **Server Function** (marked `"use server"`): code that stays on the server but can be called from a Client Component like a normal async function.

One common confusion: RSC is not the same as **SSR** (server-side rendering). SSR renders components to HTML on the server for a fast first paint, and then runs them *again* in the browser to make them interactive (this is called **hydration**). Client Components still get SSR. Server Components are never run in the browser at all.

### Step by step: a product list with an "Add to cart" button

Files:

- `page.tsx` (no directive, so a Server Component): `async`, queries `products` and renders a list.
- `AddToCart.tsx` (starts with `"use client"`): a button with `useState` that shows "Adding..." then "Added".
- `actions.ts` (starts with `"use server"`): an `addToCart(productId)` function.

Walk through one visit:

1. The browser requests `/products`.
2. On the server, `ProductsPage` runs and awaits the database. Say it gets two rows: `{id: 1, name: "Mug", price: 8}` and `{id: 2, name: "Pen", price: 2}`.
3. It renders `<li>Mug: $8 <AddToCart productId={1} /></li>` and the same for Pen. React sees that `AddToCart` comes from a `"use client"` file, so it does not need to know its insides here; it records "a client component goes here, with prop `productId: 1`". The number 1 is serialisable, so this is allowed.
4. The server sends two things, streamed together: **HTML** for an instant first paint (the button's initial HTML included, via SSR), and the **RSC payload** describing the tree.
5. The browser downloads JavaScript for `AddToCart` and React itself. It downloads nothing for `ProductsPage` or the database library.
6. React **hydrates** only the two buttons, attaching their click handlers. The list text is already final.
7. The user clicks "Add to cart" on Mug. The button calls `addToCart(1)`. Behind the scenes this becomes an HTTP POST to the server, the function runs there, and the result comes back. The button state changes to "Added".
8. The user clicks a link to `/products/1`. The browser fetches only the RSC payload for the new page (no full HTML reload), and React merges it in, keeping state in shared layouts.

| Piece | Runs on | JavaScript sent to browser? |
| --- | --- | --- |
| `ProductsPage` | Server only | No |
| Database library | Server only | No |
| `AddToCart` | Server (initial HTML) and browser | Yes |
| `addToCart` Server Function | Server only, called from browser | Only a small reference |

### The rules that fall out of the boundary

- `"use client"` goes at the top of the file where interactivity *starts*. Everything that file imports also becomes client code, so put the marker as close to the leaves as you can.
- A Server Component can import and render a Client Component.
- A Client Component cannot import a Server Component. It can, however, receive one already rendered as `children` or another prop. Example: a client `Modal` with open/close state can wrap `<ExpensiveServerSpecs />` passed from the page. The kitchen cooked the dish; the client only decides when to show it.
- Server Components cannot use state, effects, click handlers or context. If something must react to the user, it belongs in a Client Component.
- Anything you pass as a prop to a Client Component is visible in the browser. Never pass secrets or full database rows with private columns. Adding `import "server-only"` to a module makes the build fail if client code ever imports it.

### Fetching data without waterfalls

Because a Server Component can `await`, you fetch data where it is needed. Two warnings. If you write three `await`s in a row for unrelated data, they run one after another on the server, which is a waterfall again; start them together with `Promise.all`, or put slow parts in separate `<Suspense>` boundaries so the page streams in pieces. And if two components need the same data, React deduplicates identical `fetch` calls within one render, and `React.cache` does the same for other functions.

### How you will use this

- Default to Server Components for pages, layouts, lists and anything that only displays data.
- Add `"use client"` only for buttons, forms, inputs, and widgets that need state or browser APIs (`window`, `localStorage`).
- Wrap context providers and client-only libraries in a small `"use client"` file and render `{children}` through it.
- Use Server Functions for writes, and treat each one as a public endpoint: check who is calling and validate every input.
- An error like "functions cannot be passed directly to Client Components" means a non-serialisable prop is crossing the boundary.
- Keep React and Next.js patched; serious RSC protocol vulnerabilities were disclosed in December 2025.

## Core idea

### The problem RSC solves

Before RSC every component shipped to the browser, so a page showing a Markdown article would send the Markdown parser and all its dependencies just to render static text. Fetching data required either client-side `useEffect` fetching (a **waterfall**: HTML, JS, then data) or framework-specific server functions (`getServerSideProps`) that worked only at the page level. RSC lets any component in the tree decide whether it runs on the server, and leaves heavy dependencies on the server. React 19 stabilised the underlying features (Server Components and Server Functions); frameworks such as Next.js App Router implement the bundler and routing integration. As of December 2026 Next.js 16 is the most widely used RSC framework; React Router 7 and others have been adding support.

Important: **RSC is not SSR.** SSR renders components to HTML on the server and then also runs them again in the browser (hydration). Server Components are never sent to or run in the browser. A Client Component still gets SSR'd for the initial HTML; a Server Component is only rendered on the server.

### Three kinds of code, two environments

| | Server Component | Client Component |
| --- | --- | --- |
| Directive | none (default in App Router) | `"use client"` at the top of the file |
| Runs where | server only (build or request) | server (for initial HTML) and browser |
| JS sent to browser | none | yes (bundle) |
| `async`/`await` in component | Yes | No (use `use()`, TanStack Query, etc.) |
| Can access | DB, filesystem, secrets, internal services | `window`, DOM, browser APIs |
| `useState`, `useReducer`, `useEffect`, refs | No | Yes |
| Event handlers (`onClick`) | No | Yes |
| Context (`useContext`, providers) | Can render a Provider's children but not read context | Yes |
| Class components | No | Yes |
| Browser-only hooks and libraries | No | Yes |

A third thing, **Server Functions** (marked `"use server"`, a.k.a. Server Actions when used for mutations), is code on the server that Client Components can call as if it were a local async function; see [[nextjs-server-actions]]. `"use server"` does not mark a Server Component; Server Components need no directive.

### The `"use client"` boundary

`"use client"` marks a **module boundary**: that file and everything it imports become part of the client bundle. You write it once at the entry point of an interactive subtree, not in every file below it.

```mermaid
flowchart TD
  P["page.tsx - server"] --> H["Header - server"]
  P --> L["ProductList - server, async DB query"]
  L --> C["AddToCartButton - use client"]
  C --> U["Icon - imported by client, so client"]
  P --> S["SearchBox - use client"]
```

Rules that fall out of this:

- A Server Component can import and render a Client Component.
- A Client Component **cannot import a Server Component** (the import would pull server-only code into the browser). But a Client Component can *render* a Server Component that is **passed to it as `children` or a prop**, because the server has already rendered it. This is the key composition trick.
- Everything imported by a `"use client"` file is client code, even if it has no directive. Keep the boundary as deep (as close to the leaves) as possible.

### What crosses the boundary: serialisation

When a Server Component renders a Client Component, props are serialised into the **RSC payload** and sent to the browser. Props therefore must be **serialisable**:

| Allowed | Not allowed |
| --- | --- |
| strings, numbers, booleans, `null`, `undefined`, bigint | functions (except Server Functions marked `"use server"`) |
| arrays, plain objects, `Map`, `Set`, typed arrays, `Date` | class instances with methods, symbols (non-registered) |
| Promises (client reads them with `use()`) | DOM nodes, streams (partial) |
| JSX elements (including other server components rendered to JSX) | anything holding a database connection or secret |
| Server Function references | `window`-bound objects |

Never pass secrets as props to Client Components: props are visible in the browser. For safety use the `server-only` package (`import "server-only"` makes the build fail if a client module imports that file) and React's **taint** APIs (`experimental_taintObjectReference` and `experimental_taintUniqueValue`, still experimental) as an extra guard.

### The RSC payload and how rendering works

A server render produces two things: the **HTML** (for first paint, via SSR) and the **RSC payload**, a compact serialised description of the rendered tree: server component output, placeholders for client components with their props and module references, and slots for Suspense boundaries still pending. On the first load the browser gets HTML immediately, then the payload (embedded in the document stream) tells React how to build its tree and hydrate only the client components. On client-side navigation Next.js fetches only the payload for the new route segments and React reconciles the tree, preserving client state in shared layouts.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: GET /products
  Note over S: Server Components run, query DB
  S-->>B: HTML plus RSC payload streamed
  Note over B: HTML painted, client components hydrate
  B->>S: click Link to /products/7
  S-->>B: RSC payload only
  Note over B: tree updated, layout state preserved
```

### Fetching data on the server

An `async` Server Component can `await` data directly. No `useEffect`, no loading state hooks, no API route for your own UI.

```tsx
// Server Component (default)
import { db } from "@/lib/db";   // never ships to the browser

export default async function Products() {
  const rows = await db.query("select id, name from products order by name");
  return <ul>{rows.map((r) => <li key={r.id}>{r.name}</li>)}</ul>;
}
```

Guidelines:

- **Fetch where the data is needed**, not only at the page, and let duplicate requests be **deduplicated**: React memoises `fetch` with identical arguments within a single render pass, and for non-fetch sources wrap with `React.cache(fn)` so the same query called from two components runs once per request.
- **Avoid sequential waterfalls**: independent fetches should start together (`Promise.all`) or live in sibling components with their own `<Suspense>` so they run in parallel.
- **Pass promises to Client Components**: start the fetch on the server without awaiting, pass the promise as a prop, and unwrap it with the `use()` hook inside a Client Component wrapped in `<Suspense>`. This streams and keeps the client component interactive.
- Caching decisions for server-fetched data are in [[nextjs-data-caching]].

### Composition patterns

**1. Server shell, client leaves.** The page is a Server Component; only buttons, forms and widgets that need state are Client Components.

**2. Children as slots.** Pass server-rendered content into a client wrapper:

```tsx
// Modal.tsx
"use client";
import { useState } from "react";
export function Modal({ trigger, children }: { trigger: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <button onClick={() => setOpen(true)}>{trigger}</button>
    {open && <div role="dialog">{children}</div>}   {/* children rendered on the server earlier */}
  </>;
}

// page.tsx (server)
<Modal trigger="Show specs"><ExpensiveServerSpecs id={id} /></Modal>
```

**3. Providers wrapped at the top.** Context providers (`ThemeProvider`, `QueryClientProvider`) must be client components. Make a small `Providers` client component that renders `{children}` and use it in the layout; the children passed through remain server components.

**4. Third-party client-only libraries.** Many libraries use hooks without a directive. Wrap them in your own `"use client"` file and re-export, or import them in a client module.

**5. Sharing server code safely.** Mark modules that must never reach the client with `import "server-only"`; mark browser-only modules with `import "client-only"`.

**6. Server Functions as the write path.** Client Components call exported `"use server"` functions for mutations; after a mutation, revalidate cached data so Server Components re-render with fresh data.

### Streaming and Suspense with RSC

Each `<Suspense>` boundary is a streaming unit: the server sends the shell and fills the fallback as each async Server Component resolves (see [[rendering-strategies]]). Placing boundaries around independent slow components prevents one slow query from blocking everything.

### Limits and testing

- Server Components cannot hold state or respond to events; interactions require a client island or navigating (search params) to cause a re-render on the server.
- Re-rendering happens per request or navigation, not per state change.
- Because they are `async`, Server Components cannot be rendered with React Testing Library today; test their data helpers as plain functions and verify the page in E2E ([[react-testing]]).
- Debugging: the React DevTools show server and client components, and `next build` output marks routes static or dynamic.

## Example

### Example 1: server list with a client button and a Server Function

```tsx
// app/products/page.tsx  (Server Component)
import { db } from "@/lib/db";
import { AddToCart } from "./AddToCart";

export default async function ProductsPage() {
  const products = await db.query("select id, name, price from products limit 20");
  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>
          {p.name}: ${p.price}
          {/* only serialisable props cross the boundary: a number here */}
          <AddToCart productId={p.id} />
        </li>
      ))}
    </ul>
  );
}
```

```tsx
// app/products/AddToCart.tsx
"use client";
import { useState, useTransition } from "react";
import { addToCart } from "./actions";    // a Server Function

export function AddToCart({ productId }: { productId: number }) {
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(false);
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await addToCart(productId); setAdded(true); })}
    >
      {added ? "Added" : pending ? "Adding..." : "Add to cart"}
    </button>
  );
}
```

```ts
// app/products/actions.ts
"use server";                                  // exported async functions become callable from the client
import { cookies } from "next/headers";
export async function addToCart(productId: number) {
  const cart = (await cookies()).get("cart")?.value; // runs on the server, with access to request data
  // validate productId, persist, then revalidate caches as needed
}
```

### Example 2: streaming a slow component, and unwrapping a promise on the client

```tsx
// page.tsx (Server)
import { Suspense } from "react";
import { Comments } from "./Comments";

export default function Page() {
  const commentsPromise = fetchComments();     // started on the server, NOT awaited here
  return (
    <>
      <h1>Post</h1>
      <Suspense fallback={<p>Loading comments...</p>}>
        <Comments commentsPromise={commentsPromise} />
      </Suspense>
    </>
  );
}
```

```tsx
// Comments.tsx
"use client";
import { use } from "react";
export function Comments({ commentsPromise }: { commentsPromise: Promise<{ id: number; text: string }[]> }) {
  const comments = use(commentsPromise);      // suspends until resolved; stream continues meanwhile
  return <ul>{comments.map((c) => <li key={c.id}>{c.text}</li>)}</ul>;
}
```

### Example 3: guarding server-only code

```ts
// lib/secrets.ts
import "server-only";                          // build error if a client module imports this file
export const getStripeKey = () => process.env.STRIPE_SECRET_KEY!;  // read from the environment, never hard-coded
```

### Deciding server or client

| You need | Use |
| --- | --- |
| Fetch data, read DB, use secrets, render large static markup | Server Component |
| Heavy library only needed for output (markdown, syntax highlight) | Server Component |
| `useState`, `useEffect`, event handlers, refs | Client Component |
| Browser APIs (`localStorage`, `window`, geolocation) | Client Component |
| Context provider, TanStack Query client | Client Component (thin wrapper) |
| Mutation from the UI | Client Component calling a Server Function |
| Data that must update live without navigation | Client Component (query library, WebSocket) |

## Pitfalls

- **Putting `"use client"` on the page or layout** "to make it work": the whole subtree becomes client code and you lose the benefits. Extract small client leaves.
- **Passing functions or class instances as props** from server to client fails to serialise. Use Server Functions for callbacks, or move the logic into the client component.
- **Leaking secrets**: any prop sent to a Client Component is visible in the browser. Use `server-only`, filter data to view models (DTOs), and never pass raw database rows with sensitive columns.
- **Assuming a Server Component re-renders on state change**: it does not. Interactivity belongs in client components, which can trigger `router.refresh()` or Server Actions to refetch.
- **Importing a Server Component into a Client Component** converts it to client code (and fails for server-only code). Pass it as `children` instead.
- **Server-side waterfalls** from sequential `await`s. Parallelise with `Promise.all` or Suspense siblings.
- **Using Context in Server Components**: `createContext` and `useContext` are not available; pass props or use `React.cache` for per-request values.
- **Hydration and library surprises**: libraries using `useState` or `createContext` at import time without `"use client"` will throw in a server module. Wrap them.
- **Not treating Server Functions as public endpoints**: each exported `"use server"` function is reachable by an HTTP POST. Authenticate and validate inputs inside every one.

> **Note:** "RSC vulnerabilities" are an area where details change. In December 2025, critical flaws in the React Server Components protocol (a remote code execution issue in the Flight protocol, affecting React 19.0 to 19.2 and the Next.js versions that bundle them) required prompt upgrades. Keep React and Next.js patched and follow the official security advisories.

## Revision questions

<details>
<summary>What is the difference between Server Components, SSR and Client Components?</summary>

Server Components run only on the server and ship no JavaScript, so they cannot use state, effects or event handlers but can `await` data directly. SSR is a rendering mode that produces the initial HTML for components (including Client Components), which then hydrate in the browser. Client Components (`"use client"`) are bundled and run in the browser, and are also pre-rendered to HTML on the server.

</details>

<details>
<summary>What does `"use client"` do, and where should you place it?</summary>

It marks a module as the entry of the client bundle: the file and everything it imports run in the browser. Put it at the top of the smallest interactive components (buttons, forms, widgets), not on pages or layouts, so most of the tree stays server-rendered.

</details>

<details>
<summary>Can a Client Component render a Server Component?</summary>

It cannot import one, because the import would make it client code. It can render one passed in as `children` or another prop, because the server has already rendered that part and the client just receives the output. This "children as slot" pattern keeps server content inside interactive wrappers like modals and tabs.

</details>

<details>
<summary>What can and cannot be passed as props from a Server to a Client Component?</summary>

Serialisable values: primitives, arrays, plain objects, Map/Set, Date, Promises, JSX and Server Function references. Not allowed: ordinary functions, class instances, and non-serialisable objects such as connections. Anything passed is visible to the browser, so no secrets.

</details>

<details>
<summary>How do you avoid request waterfalls and duplicate queries with Server Components?</summary>

Start independent requests together (`Promise.all`) or place them in sibling components with separate Suspense boundaries; deduplicate with React's request memoisation of `fetch` or `React.cache()` for database calls so repeated calls in one render run once; and pass unresolved promises to client components consumed with `use()`.

</details>

<details>
<summary>Why must you authenticate inside Server Functions?</summary>

Every exported `"use server"` function is an HTTP-reachable endpoint that anyone can call with crafted input, regardless of whether your UI exposes a button for it. Always check the session and validate arguments inside the function itself.

</details>

## Related

- [[nextjs-app-router]] for the routing and file conventions that host server components
- [[rendering-strategies]] for SSR, streaming and hydration
- [[nextjs-server-actions]] for Server Functions and mutations
- [[nextjs-data-caching]] for caching server-fetched data
- [[react-concurrent]] for Suspense and transitions
- [[react-19-features]] for `use()` and the other React 19 additions
- [[data-fetching-tanstack-query]] for client-side data that must stay live
- [[backend/web-security-cors-csp]] for securing endpoints exposed by Server Functions
