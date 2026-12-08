---
title: "Suspense and concurrent rendering"
summary: "How React 18 and 19 keep the UI responsive: interruptible rendering, Suspense boundaries, useTransition, useDeferredValue, streaming server rendering, selective hydration, Activity and error boundaries."
parent: null
order: 80
level: advanced
tags: [react, suspense, concurrent, transitions, error-boundary]
updated: 2026-12-08
sources:
  - https://react.dev/reference/react/Suspense
  - https://react.dev/reference/react/useTransition
  - https://react.dev/reference/react/useDeferredValue
  - https://react.dev/reference/react/Activity
  - https://react.dev/reference/react-dom/server/renderToPipeableStream
  - https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary
---

## TL;DR

**Concurrent rendering** means React can start rendering an update, pause it, handle something more urgent (like typing), and resume or throw the work away. You opt in by labelling updates as non-urgent with `startTransition` / `useTransition` or `useDeferredValue`. **Suspense** lets a component declare "I am not ready yet" so React shows a fallback instead, and it also drives code splitting, data loading, and **streaming** server rendering. **Error boundaries** catch rendering errors so one broken component does not blank the page. These ideas are enabled by `createRoot` (React 18+) and are the foundation of React 19 features.

## Core idea

### The problem concurrency solves

Before React 18, rendering was **synchronous**: once React started rendering an update it ran to the end, and the browser could not respond to clicks or typing until it finished. With a heavy list, typing in a filter box felt laggy because every keystroke blocked the main thread.

Concurrent rendering makes rendering **interruptible**. React splits work into small units (the **Fiber** architecture, see [[react-rendering]]), yields to the browser between them, and assigns each update a **lane** (priority). Urgent updates (typing, clicking, pressing) interrupt lower-priority ones (a transition re-rendering a big list). Importantly, concurrency is not multithreading: JavaScript is still single-threaded; React just schedules work in slices.

Key terms:

- **Urgent update**: direct feedback that must feel instant (typing in an input, pressing a button).
- **Transition**: an update that may take a while and may show intermediate states (navigating to a new screen, filtering a large list). Marked non-urgent.
- **Suspense boundary**: a `<Suspense fallback={...}>` wrapper; if anything inside suspends, React shows the fallback in its place.
- **Suspend**: a component signals it cannot render yet, because it is waiting for code (`lazy`), data (`use(promise)`, framework data APIs) or a resource.
- **Streaming SSR**: the server sends HTML in chunks as parts become ready, instead of waiting for the whole page.
- **Hydration**: attaching event handlers to server-rendered HTML so it becomes interactive.
- **Error boundary**: a component that catches errors thrown while rendering its children and displays a fallback UI.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Rendering: update scheduled
  Rendering --> Paused: urgent update arrives
  Paused --> Rendering: urgent work done, resume
  Rendering --> Committed: render finished
  Rendering --> Discarded: superseded by newer update
  Committed --> Idle
  Discarded --> Idle
```

### Transitions: useTransition and startTransition

`useTransition` returns `[isPending, startTransition]`. Updates triggered inside `startTransition` are low priority. React renders them in the background, keeps the current UI interactive, and if a new urgent update arrives, abandons the stale render.

```tsx
const [isPending, startTransition] = useTransition();

function selectTab(next: string) {
  startTransition(() => {
    setTab(next);          // low priority: can be interrupted
  });
}
```

Behaviour you should be able to explain:

- **A transition never shows a Suspense fallback for content that is already visible.** If the new tab suspends, React keeps showing the old tab and `isPending` becomes true. This is the main reason to use transitions with Suspense: no flash of spinner on navigation.
- **Urgent state set outside the transition updates immediately**, so the input stays responsive.
- **Transitions cannot control text inputs**: do not wrap `setValue` of a controlled input in a transition; use `useDeferredValue` on the derived value instead.
- **Plain `startTransition`** (imported from `react`) works anywhere hooks are not available, such as libraries and router internals, but gives no `isPending`.
- In React 19, the function passed to `startTransition` may be **async**, which is what **Actions** are built on (see [[react-19-features]]). State updates after an `await` must be wrapped in another `startTransition` call in React 19.

### useDeferredValue

`useDeferredValue(value)` returns a copy of `value` that may lag behind during an urgent update. React first re-renders with the old deferred value (fast), then re-renders in the background with the new one, and interrupts that render if the value changes again.

```tsx
const [query, setQuery] = useState("");
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;
// <input> uses `query` (instant); <Results> uses `deferredQuery` (lags under load)
```

React 19 adds an optional second argument, `initialValue`, used for the first render before the deferred value takes over.

`useTransition` vs `useDeferredValue`: use the transition when you **own the code that sets state**; use the deferred value when you **receive a value** (props, from a library) and cannot wrap the setter. Pair `useDeferredValue` with `memo` on the slow child, otherwise the child still re-renders with the same cost, just later.

### Suspense

A Suspense boundary has two parts: children that may suspend and a `fallback`. If any child suspends, the whole boundary shows the fallback (nested boundaries give finer control).

What can suspend today:

| Source | How it suspends | Notes |
| --- | --- | --- |
| `React.lazy` | Throws while the chunk loads | Code splitting, see [[react-performance]] |
| `use(promise)` | Suspends until the promise resolves | React 19; the promise must be stable across renders (created in a Server Component, a cache, or a data library) |
| Suspense-enabled data libraries | `useSuspenseQuery` (TanStack Query), Relay, SWR with `suspense` | See [[data-fetching-tanstack-query]] |
| Framework data loading | Next.js App Router `loading.tsx` and async Server Components, React Router lazy routes | See [[react-server-components]] |
| `useEffect` / event handler fetches | Do **not** suspend | Plain `fetch` in an effect is invisible to Suspense |

A common pattern is the **waterfall problem**: a parent suspends, then its child starts its own fetch only after the parent renders, so requests run one after another. Avoid by starting fetches early (route loaders, prefetching, `Promise.all` on the server) rather than inside deep children.

Placement guideline: put boundaries around **independent regions** (sidebar, feed, comments), not around every component and not only at the root. A boundary at the root means any suspension blanks the whole page. You can also reveal in a designed order by nesting boundaries.

```mermaid
flowchart TD
  P["Page"] --> S1["Suspense: Header skeleton"]
  P --> S2["Suspense: Feed skeleton"]
  S2 --> F["Feed (suspends)"]
  F --> S3["Suspense: Comments skeleton"]
  S3 --> C["Comments (suspends)"]
```

### Streaming server rendering and selective hydration

Classic **SSR** (server-side rendering) waited for all data, rendered the full HTML, shipped all JavaScript, then hydrated everything in one go: slow parts blocked fast parts. With Suspense:

1. **Streaming HTML**: the server sends the shell immediately with fallbacks in Suspense positions; when a slow part is ready, it streams that HTML plus a tiny inline script that swaps it in. APIs: `renderToPipeableStream` (Node) and `renderToReadableStream` (web streams, edge runtimes). `renderToString` does not support streaming Suspense.
2. **Selective hydration**: React hydrates boundaries independently as their code arrives. If the user clicks inside a not-yet-hydrated boundary, React prioritises hydrating that one first and replays the event.

Frameworks wire this up for you (Next.js App Router, React Router framework mode). See [[rendering-strategies]].

### Activity (React 19.2)

`<Activity mode="visible" | "hidden">` lets you hide part of the UI while **preserving its state** and deprioritising its rendering. A hidden Activity unmounts its effects, defers its updates until idle and keeps DOM state such as form inputs. It is useful for tab panels, back navigation and pre-rendering a screen the user is likely to open. It shipped in React 19.2 (October 2025); check the current docs before relying on details.

### Error boundaries

An **error boundary** is a class component that defines `static getDerivedStateFromError(error)` (to switch to a fallback state) and optionally `componentDidCatch(error, info)` (to log). There is no hook version, so most apps use the `react-error-boundary` package (`<ErrorBoundary FallbackComponent onReset resetKeys>`) or a framework's built-in (`error.tsx` in Next.js, `errorElement` / `ErrorBoundary` in React Router).

What they catch: errors thrown during **rendering**, in lifecycle methods and in constructors of descendants. What they do **not** catch:

- Errors in **event handlers** (use `try/catch`).
- **Asynchronous** code (`setTimeout`, promises not read through `use`/Suspense).
- **Server-side rendering** errors (handled by the server's `onError`).
- Errors thrown **in the boundary itself** (the next boundary up catches it).

React 19 reports errors through root options: `onCaughtError` (caught by a boundary), `onUncaughtError` (not caught) and `onRecoverableError`, so you can send them to logging services. Errors from rejected promises passed to `use` propagate to the nearest error boundary, so the standard nesting is: **ErrorBoundary outside, Suspense inside**.

```tsx
<ErrorBoundary fallback={<p>Could not load comments.</p>}>
  <Suspense fallback={<Spinner />}>
    <Comments />
  </Suspense>
</ErrorBoundary>
```

### The concurrency toolbox compared

| Tool | Purpose | Gives you | Use when |
| --- | --- | --- | --- |
| `startTransition` | Mark an update non-urgent | Interruptible render, no fallback for visible content | You do not need `isPending` |
| `useTransition` | Same plus a pending flag | `isPending` for inline spinners or dimming | You own the setter (tab switch, navigation, filter) |
| `useDeferredValue` | Lag a value | A stale value then a fresh one | You receive the value, or expensive child depends on input |
| `Suspense` | Declare loading regions | Fallback UI, streaming, selective hydration | Async code, data, or lazy components |
| `use` | Read a promise or context in render | Suspends on pending promises | Passing promises from server to client |
| `Activity` | Hide with state preserved | Pre-render and keep state | Tabs, back-navigation, prefetch screens |
| Error boundary | Contain render errors | Fallback and retry UI | Around routes and independent widgets |
| `flushSync` | Opt out: force synchronous update | Immediate DOM update | Rare: scroll position math right after state change |

## Explained simply

Picture a chef cooking a slow stew (a big list render) while a customer shouts "add salt!" (a keystroke). The old kitchen finished the stew before even hearing the customer. The concurrent kitchen stirs the stew in short bursts, listens between bursts, handles the salt first, then goes back to the stew, and if the customer changes the recipe halfway, throws away the half-made stew and starts the new one. `useTransition` is the label "this stew can wait". **Suspense** is the waiter saying "the soup will be 5 minutes, here is bread" (the fallback) while the rest of the table gets served. **Streaming** is bringing dishes out as they are ready instead of holding everything until the last one is done. An **error boundary** is a fire door: if the dessert station burns, the door stops the fire from closing the whole restaurant and puts up a sign: "Dessert unavailable, try again".

## Example

### Example 1: responsive filter with useDeferredValue

```tsx
import { memo, useDeferredValue, useState } from "react";

const SlowList = memo(function SlowList({ query }: { query: string }) {
  const items = [];
  for (let i = 0; i < 5000; i++) {
    if (`Item ${i}`.includes(query)) items.push(<li key={i}>Item {i}</li>);
  }
  return <ul>{items}</ul>;
});

export function Filter() {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);   // lags behind under load
  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <div style={{ opacity: query !== deferred ? 0.5 : 1 }}>
        <SlowList query={deferred} />          {/* memo skips renders while deferred is unchanged */}
      </div>
    </>
  );
}
```

Typing stays instant because the input only depends on `query`. The list re-renders in the background; if you type three more characters before it finishes, React discards the stale render and starts from the latest value.

### Example 2: tab switch with a transition and Suspense

```tsx
function Tabs() {
  const [tab, setTab] = useState<"posts" | "stats">("posts");
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <button onClick={() => startTransition(() => setTab("stats"))}>Stats</button>
      <button onClick={() => startTransition(() => setTab("posts"))}>Posts</button>
      <div style={{ opacity: isPending ? 0.6 : 1 }}>
        <Suspense fallback={<Skeleton />}>
          {tab === "posts" ? <Posts /> : <Stats />}  {/* Stats suspends while loading */}
        </Suspense>
      </div>
    </>
  );
}
```

Clicking Stats keeps Posts on screen (dimmed) until Stats is ready, then swaps. Without `startTransition`, React would immediately replace Posts with the Skeleton.

### Example 3: error boundary plus Suspense with use()

```tsx
import { Suspense, use } from "react";
import { ErrorBoundary } from "react-error-boundary";   // npm i react-error-boundary

// The promise is created once by the parent, not inside Comments' render
function Comments({ promise }: { promise: Promise<string[]> }) {
  const comments = use(promise);                         // suspends, or throws if rejected
  return <ul>{comments.map((c) => <li key={c}>{c}</li>)}</ul>;
}

export function Post({ commentsPromise }: { commentsPromise: Promise<string[]> }) {
  return (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <div role="alert">
          Failed: {error.message}
          <button onClick={resetErrorBoundary}>Retry</button>
        </div>
      )}
    >
      <Suspense fallback={<p>Loading comments...</p>}>
        <Comments promise={commentsPromise} />
      </Suspense>
    </ErrorBoundary>
  );
}
```

Pending shows "Loading comments..."; a resolved promise renders the list; a rejected one shows the alert with a Retry button. Remember to create a **new** promise on retry (for example through a key or your data library).

## Pitfalls

- **Wrapping a controlled input's setter in `startTransition`.** The input then lags or loses characters. Keep the input urgent and defer the derived value.
- **Creating the promise inside the component that calls `use`.** A new promise each render suspends forever. Create it above the boundary, or use a cache or data library.
- **Fetching in `useEffect` and expecting Suspense to react.** Effect-based fetching never suspends; use a Suspense-aware source.
- **One giant Suspense boundary at the root.** Any suspension replaces the whole page. Use several boundaries, aligned with independent regions.
- **Missing error boundaries.** A rejected promise or render error without a boundary unmounts the entire React tree (blank page).
- **Expecting error boundaries to catch event-handler or async errors.** They do not; handle those with `try/catch` and state.
- **`useDeferredValue` without `memo`.** The slow child re-renders with the same cost on the first pass, so nothing is gained.
- **Side effects in render.** Interruptible rendering may call render multiple times and discard results; render must be pure (StrictMode double-invokes to expose bugs).
- **Assuming transitions make code faster.** They keep input responsive but total work stays the same; reduce work with [[react-performance]] techniques.

> **Note:** All concurrent features require `createRoot` (React 18+). If your app still uses the removed `ReactDOM.render` it runs in legacy synchronous mode; React 19 removed it, so migrate to `createRoot` / `hydrateRoot`.

## Revision questions

<details>
<summary>What is concurrent rendering and does it use multiple threads?</summary>

Concurrent rendering is React's ability to prepare a render in small, interruptible slices, pausing or discarding it when a higher-priority update arrives. It uses a single thread: React yields to the browser between units of work and schedules updates by priority (lanes). It does not make code parallel; it makes long renders non-blocking.

</details>

<details>
<summary>When would you use useTransition versus useDeferredValue?</summary>

Use `useTransition` when you control the state setter: wrap the non-urgent `setState` in `startTransition` and use `isPending` for feedback. Use `useDeferredValue` when you only receive the value (a prop or from a library) or when the state drives a controlled input, so the input must stay urgent while a derived value lags. Combine it with `memo` on the expensive child.

</details>

<details>
<summary>How does Suspense work, and what can trigger it?</summary>

When a component suspends (it throws a promise internally, exposed through `lazy`, `use(promise)` or a Suspense-enabled library), React stops rendering that subtree and displays the nearest boundary's `fallback`; when the promise settles, it retries rendering. Data fetched in `useEffect` cannot trigger it. Inside a transition, already revealed content is kept instead of falling back to a spinner.

</details>

<details>
<summary>What does streaming SSR add over classic SSR, and what is selective hydration?</summary>

Classic SSR waits for all data before sending any HTML and hydrates everything at once. Streaming SSR sends the shell right away and streams each Suspense region's HTML as soon as it is ready, so fast parts do not wait for slow ones. Selective hydration hydrates each boundary independently as its JavaScript loads and prioritises the one the user interacts with, replaying the event afterwards.

</details>

<details>
<summary>What do error boundaries catch and not catch, and how do you create one?</summary>

They catch errors thrown during rendering, lifecycle methods and constructors of descendants. They do not catch errors in event handlers, async code, SSR, or in the boundary itself. You write a class with `getDerivedStateFromError` (and optionally `componentDidCatch`), or use `react-error-boundary` or a framework's `error.tsx` / `errorElement`. React 19 adds `onCaughtError` and `onUncaughtError` root options for reporting.

</details>

<details>
<summary>Why can a transition prevent a loading spinner flash?</summary>

When an update is inside a transition and it causes a component to suspend, React keeps the previous UI on screen instead of replacing it with the Suspense fallback, and reports `isPending`. Fallbacks only appear for boundaries that are newly mounting. That produces smoother navigation: the old page remains until the new one is ready.

</details>

## Related

- [[react-rendering]] for render and commit phases and Fiber
- [[react-performance]] for memoisation and splitting that complement transitions
- [[react-19-features]] for Actions, `use`, `useOptimistic` and `useActionState`
- [[data-fetching-tanstack-query]] for `useSuspenseQuery` and prefetching
- [[react-server-components]] for async server components that suspend
- [[rendering-strategies]] for SSR, SSG and streaming trade-offs
- [[react-effects]] for why effect-based fetching does not integrate with Suspense
