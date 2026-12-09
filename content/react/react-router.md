---
title: "Routing with React Router"
summary: "Client-side routing from scratch: how the History API powers SPAs, React Router's three modes (declarative, data, framework), nested layouts, params, loaders and actions, forms, fetchers, navigation and error handling."
parent: null
order: 120
level: intermediate
tags: [react, routing, react-router, spa]
updated: 2026-12-08
sources:
  - https://reactrouter.com/home
  - https://reactrouter.com/start/modes
  - https://reactrouter.com/start/data/routing
  - https://reactrouter.com/upgrading/v7
  - https://developer.mozilla.org/en-US/docs/Web/API/History_API
---

## TL;DR

A **router** maps URLs to components so a single-page app (SPA) can have pages, back/forward buttons and shareable links without full reloads. React Router (v8 as of December 2026, needing React 19.2.7+ and Node 22.22+) works in three modes: **declarative** (`<BrowserRouter>` and `<Routes>`), **data** (`createBrowserRouter` with `loader`, `action`, `<RouterProvider>`) and **framework** (a Vite plugin with file-based or config routes, SSR, typegen). Nested routes render layouts through `<Outlet>`, and loaders fetch data before the page renders.

## Core idea

### How an SPA router works

A traditional site asks the server for a new HTML page on each link click. An **SPA** loads one HTML shell and JavaScript changes what you see. The router has to keep the URL bar honest:

1. Intercept link clicks and call `history.pushState(state, "", "/users/7")` (the browser **History API**), which changes the URL without a request.
2. Listen for the `popstate` event (back/forward buttons) and update the UI.
3. Match the current path against a route table and render the matching components.

Because refreshing `/users/7` asks the server for that path, the server must return the SPA's `index.html` for unknown paths (a **fallback** or "rewrite to index"), or you use hash URLs (`/#/users/7`) that never reach the server.

### The three modes

| Mode | Entry point | Features | Use when |
| --- | --- | --- | --- |
| Declarative | `<BrowserRouter><Routes><Route /></Routes></BrowserRouter>` | Matching, links, nested routes, params, hooks like `useNavigate` | Small apps, add routing to an existing app |
| Data | `createBrowserRouter(routes)` + `<RouterProvider>` | Everything above plus `loader`, `action`, `<Form>`, `useFetcher`, pending UI, error boundaries, middleware | SPAs that want data loading without effects |
| Framework | `@react-router/dev` Vite plugin, `routes.ts`, `root.tsx` | Everything above plus SSR/SSG/SPA mode, code splitting, type-safe route modules, meta, deployment adapters | Full-stack apps (successor to Remix) |

React Router v7 merged Remix into React Router; v8 removed legacy compatibility, notably the `react-router-dom` package (import everything from `react-router`, and `RouterProvider` for the DOM from `react-router/dom`).

### Router types (history sources)

| Router | Created with | Uses | When |
| --- | --- | --- | --- |
| Browser | `createBrowserRouter`, `<BrowserRouter>` | History API, clean URLs | Default for web, needs server fallback |
| Hash | `createHashRouter`, `<HashRouter>` | `location.hash` | Static hosting with no rewrite rules |
| Memory | `createMemoryRouter`, `<MemoryRouter>` | In-memory stack | Tests, Storybook, embedded widgets |
| Static | `createStaticHandler` + `<StaticRouter>` / `StaticRouterProvider` | One request, no navigation | Server rendering |

### Declarative routing

```tsx
import { BrowserRouter, Routes, Route, Link, NavLink, Outlet, useParams } from "react-router";

function Layout() {
  return (
    <>
      <nav>
        <NavLink to="/" end>Home</NavLink>          {/* gets an "active" class when matched */}
        <NavLink to="/users">Users</NavLink>
      </nav>
      <Outlet />                                    {/* child route renders here */}
    </>
  );
}

function User() {
  const { id } = useParams();                       // string | undefined
  return <h1>User {id}</h1>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>               {/* pathless layout route */}
          <Route index element={<h1>Home</h1>} />
          <Route path="users" element={<Outlet />}>
            <Route index element={<p>Pick a user</p>} />
            <Route path=":id" element={<User />} /> {/* dynamic segment */}
          </Route>
          <Route path="files/*" element={<p>Splat</p>} /> {/* catch-all segment */}
          <Route path="*" element={<h1>404</h1>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

Route kinds you should know:

- **Index route** (`index`): renders in the parent's `<Outlet>` when the URL matches the parent exactly.
- **Layout route**: a parent with an `element` that renders `<Outlet>`; with no `path` it is a **pathless layout** that groups routes without adding a URL segment.
- **Dynamic segment** `:id`, **optional segment** `:lang?`, **splat** `*` (value in `params["*"]`).
- **Ranking**: React Router picks the most specific match, not the first one in the list, so order does not usually matter.

### Nested routes visualized

```mermaid
flowchart TD
  R["Root layout: nav + Outlet"] --> H["index: Home"]
  R --> U["users: Users layout + Outlet"]
  U --> UI["index: user list"]
  U --> UD["':id': user detail"]
  R --> NF["'*': NotFound"]
```

For `/users/7` React renders `Root` containing `Users` containing `UserDetail`; each level fills the `<Outlet>` of its parent. Navigating from `/users/7` to `/users/8` keeps the layouts mounted and changes only the innermost component.

### Navigation APIs

| API | Purpose |
| --- | --- |
| `<Link to>` | Anchor that navigates without reload (supports `replace`, `state`, `viewTransition`) |
| `<NavLink>` | Link that knows if it is active/pending; `className` and `style` can be functions |
| `useNavigate()` | Imperative navigation: `navigate("/x")`, `navigate(-1)`, `{ replace: true }` |
| `<Navigate to>` | Redirect while rendering (avoid for data flows, prefer `redirect` in loaders) |
| `redirect()` / `redirectDocument()` | Return from loader/action to send the user elsewhere |
| `useParams()` | Dynamic segments |
| `useSearchParams()` | Read/write the query string like `useState` |
| `useLocation()` | `pathname`, `search`, `hash`, `state` |
| `useMatches()` | All matched routes (for breadcrumbs); route `handle` data |
| `useBlocker()` | Prevent leaving with unsaved changes |

Relative links resolve against the route hierarchy: `<Link to="edit">` inside `/users/7` goes to `/users/7/edit`; `to=".."` goes to the parent route.

### Data mode: loaders, actions, forms

In data mode a route object can carry the data it needs. The router calls `loader` functions for all matched routes in parallel before rendering, which avoids the **waterfall** where a parent renders, then its child starts fetching, and so on.

```tsx
import { createBrowserRouter, redirect, useLoaderData, Form, useNavigation, isRouteErrorResponse, useRouteError } from "react-router";
import { RouterProvider } from "react-router/dom";

const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    ErrorBoundary: RootError,
    children: [
      { index: true, Component: Home },
      {
        path: "contacts/:id",
        loader: async ({ params, request }) => {
          const res = await fetch(`/api/contacts/${params.id}`, { signal: request.signal });
          if (res.status === 404) throw new Response("Not found", { status: 404 });
          return res.json();                                     // becomes loader data
        },
        action: async ({ request, params }) => {
          const form = await request.formData();                 // submitted by <Form method="post">
          await fetch(`/api/contacts/${params.id}`, {
            method: "PUT", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: form.get("name") }),
          });
          return redirect(`/contacts/${params.id}`);
        },
        Component: Contact,
      },
    ],
  },
]);

function Contact() {
  const contact = useLoaderData() as { name: string };
  const navigation = useNavigation();                            // "idle" | "loading" | "submitting"
  return (
    <Form method="post">
      <input name="name" defaultValue={contact.name} />
      <button disabled={navigation.state === "submitting"}>Save</button>
    </Form>
  );
}

function RootError() {
  const err = useRouteError();
  return <p>{isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : "Something broke"}</p>;
}

export function App() { return <RouterProvider router={router} />; }
```

How the pieces fit:

```mermaid
sequenceDiagram
  participant U as User
  participant R as Router
  participant L as Loaders
  participant C as Components
  U->>R: click Link to /contacts/7
  R->>L: run matched loaders in parallel
  L-->>R: data or thrown Response
  R->>C: render with loader data
  U->>R: submit Form method post
  R->>R: call route action
  R->>L: revalidate loaders after action
  R->>C: re-render with fresh data
```

Key behaviors:

- After an `action` succeeds, React Router **revalidates** all active loaders automatically, so lists update without manual cache code. Control it with `shouldRevalidate`.
- `<Form>` works without JavaScript semantics (a normal HTML form), and the router upgrades it to a client-side submit. `method="get"` Forms navigate with a query string, ideal for search.
- **`useFetcher`** submits or loads data without navigating: inline edits, like buttons, typeahead. Each fetcher has its own `state` and `data`.
- Thrown `Response` objects and errors go to the nearest `ErrorBoundary` (`errorElement` in older syntax), keeping parent layouts intact.
- `lazy` on a route object loads its code (component, loader, action) on demand for code splitting.
- **Middleware** (stable in v8) lets you run code around loaders/actions, for example auth checks, with a shared `context`.
- Handler arguments include `request`, `params` and `context`; v8 also provides a normalized `url`, since `request.url` is no longer normalized.
- `hydrateFallback` / `HydrateFallback` renders while initial loaders run on first load.

### Framework mode in brief

You define routes in `app/routes.ts` and each route is a module exporting `loader`, `action`, `clientLoader`, `default` component, `meta`, `links`, `ErrorBoundary`. The `reactRouter()` Vite plugin generates **types** (`Route.LoaderArgs`, `Route.ComponentProps`), splits route modules for smaller bundles and can server-render, pre-render or run as SPA (`ssr: false`).

```ts
// app/routes.ts
import { type RouteConfig, index, route, layout } from "@react-router/dev/routes";
export default [
  index("./home.tsx"),
  layout("./layouts/app.tsx", [route("contacts/:id", "./contact.tsx")]),
] satisfies RouteConfig;
```

Compare with [[nextjs-app-router]], where the file system defines routes and Server Components fetch data.

### Auth and protected routes

A common pattern: a layout route whose loader (or middleware) checks the session and `throw redirect("/login")`. Doing it in a loader prevents flashing protected UI; client-side checks alone are only UX, since real authorization must happen on the server for each API call.

### Router libraries compared

| | React Router | TanStack Router | Next.js App Router |
| --- | --- | --- | --- |
| Routing | Config or files (framework) | Type-safe, file-based or code | File system |
| Data loading | loaders/actions | loaders + built-in cache integration | Server Components, fetch |
| Type safety | Good in framework mode (typegen) | Excellent end to end, including search params | Typed routes option |
| Rendering | SPA, SSR, SSG | SPA, SSR (TanStack Start) | SSR/SSG/RSC |

## Explained simply

A router is a receptionist at a hotel. The URL is the room number you ask for. In an old website, every request sends you to a different building. With an SPA, you stay in the same building and the receptionist rearranges the furniture to look like the room you asked for, and updates your key card (the address bar) so you can come back to it later. Nested routes are rooms inside rooms: the building lobby (root layout) stays, the department floor (users layout) stays, and only the final desk (user detail) changes. A **loader** is the receptionist fetching your files before you enter the room, so you never walk into an empty office; an **action** is you handing in a signed form and the receptionist refreshing everything on your desk afterward.

## Example

### Minimal data-mode app with search via query string

```tsx
import { createBrowserRouter, Form, Link, Outlet, useLoaderData } from "react-router";
import { RouterProvider } from "react-router/dom";
import { createRoot } from "react-dom/client";

type Post = { id: number; title: string };

async function postsLoader({ request }: { request: Request }) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const res = await fetch(`/api/posts?q=${encodeURIComponent(q)}`, { signal: request.signal });
  return { q, posts: (await res.json()) as Post[] };
}

function Posts() {
  const { q, posts } = useLoaderData() as { q: string; posts: Post[] };
  return (
    <>
      <Form method="get">                          {/* GET navigation: /posts?q=react */}
        <input name="q" defaultValue={q} />
        <button>Search</button>
      </Form>
      <ul>{posts.map(p => <li key={p.id}><Link to={String(p.id)}>{p.title}</Link></li>)}</ul>
    </>
  );
}

const router = createBrowserRouter([
  { path: "/", Component: () => <Outlet />, children: [{ path: "posts", loader: postsLoader, Component: Posts }] },
]);

createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />);
```

Typing `react` and submitting changes the URL to `/posts?q=react`, calls the loader again and renders the filtered list. The URL is shareable and the back button restores the previous search.

### Inline update with a fetcher

```tsx
function LikeButton({ id }: { id: number }) {
  const fetcher = useFetcher();
  return (
    <fetcher.Form method="post" action={`/posts/${id}/like`}>
      <button disabled={fetcher.state !== "idle"}>Like</button>
    </fetcher.Form>
  );
}
```

No navigation happens; after the action, the visible loaders revalidate and the count updates.

### Server fallback for BrowserRouter (nginx)

```nginx
location / {
  try_files $uri /index.html;   # unknown paths return the SPA shell
}
```

## Pitfalls

- Importing from `react-router-dom` in v8 projects. The package was removed; use `react-router` (and `react-router/dom` for `RouterProvider`). In v6 and v7 code you will still see the old imports.
- Forgetting the server fallback, so refreshing `/users/7` returns 404 in production.
- Using `useEffect` to fetch inside a routed component and creating waterfalls when a loader would fetch in parallel and avoid loading flashes.
- Calling `useNavigate` during render. Navigate in event handlers or effects; for render-time redirects use `<Navigate>` or, better, a loader `redirect`.
- Using `<a href>` instead of `<Link>`, which triggers a full page reload and loses client state.
- Relative path confusion: `to="edit"` is relative to the route, not the URL; a trailing slash does not matter, but route nesting does.
- `NavLink` to `/` is always active unless you add `end`.
- Putting secrets or authorization only in client-side guards. Anyone can edit client code; always enforce on the API.
- Trusting loader data types: `useLoaderData()` is untyped in data mode unless you cast or use framework-mode typegen; validate external data at the boundary.

> **Note:** Search params and route params are the source of truth for shareable UI state (filters, tabs, pagination). Keep them in the URL rather than in `useState` or a store. See [[state-management]].

## Revision questions

<details>
<summary>How does client-side routing work without reloading the page?</summary>

The router intercepts link clicks, calls `history.pushState` to change the URL, matches the new path against its route table and re-renders the matching components. It listens to `popstate` for back and forward. On refresh the server must serve the SPA shell for any path, or you use hash routing.

</details>

<details>
<summary>What are React Router's three modes and how do you choose?</summary>

Declarative (`BrowserRouter`, `Routes`) gives matching and navigation only. Data mode (`createBrowserRouter`, `RouterProvider`) adds loaders, actions, forms, fetchers and pending state. Framework mode (Vite plugin) adds SSR/SSG, typegen, route modules and code splitting. Choose declarative for simple apps, data mode for SPAs with server data, framework mode for full-stack apps.

</details>

<details>
<summary>What do nested routes and Outlet give you, and what is an index or pathless layout route?</summary>

Parent routes render shared layout and an `<Outlet>` where the matched child appears, so layouts stay mounted between navigations. An index route renders at the parent's exact URL; a pathless layout route wraps children without adding a path segment.

</details>

<details>
<summary>How do loaders and actions work, and why do they avoid fetch waterfalls?</summary>

On navigation the router runs all matched routes' loaders in parallel before rendering, passing `request` and `params`. Components read results with `useLoaderData`. Submitting a `<Form>` calls the route `action`; afterwards active loaders revalidate automatically. Parallel loading avoids parent-then-child fetch chains.

</details>

<details>
<summary>When would you use useFetcher instead of Form or useNavigate?</summary>

When you need to call an action or loader without changing the URL: like buttons, inline edits, typeahead and background saves. Each fetcher tracks its own state and data and triggers revalidation, but does not add a history entry.

</details>

<details>
<summary>What changed in React Router v7 and v8 that affects migrations?</summary>

v7 merged Remix into React Router and added framework mode. v8 requires newer React and Node versions, removes `react-router-dom` (import from `react-router`), makes middleware and several future flags default, and renames `data` to `loaderData` in `meta` and `useMatches`. Upgrade by enabling v7 future flags first, then bumping.

</details>

## Related

- [[react-fundamentals]] for components, props and JSX
- [[react-effects]] for why loaders beat fetching in effects
- [[data-fetching-tanstack-query]] for caching on top of or instead of loaders
- [[state-management]] for URL state vs store state
- [[react-19-features]] for Actions and forms that loaders and actions complement
- [[nextjs-app-router]] for file-system routing with Server Components
- [[rendering-strategies]] for SPA vs SSR vs SSG choices
- [[react-forms]] for form handling patterns
