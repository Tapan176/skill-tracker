---
title: "Effects with useEffect"
summary: "Using useEffect to synchronise a component with an external system: the dependency array, cleanup, StrictMode re-runs, race conditions in data fetching, useEffectEvent, and when you do not need an effect at all."
parent: null
order: 30
level: intermediate
tags: [react, hooks, useeffect, side-effects]
updated: 2026-12-09
sources:
  - https://react.dev/learn/synchronizing-with-effects
  - https://react.dev/learn/you-might-not-need-an-effect
  - https://react.dev/learn/lifecycle-of-reactive-effects
  - https://react.dev/learn/separating-events-from-effects
  - https://react.dev/reference/react/useEffect
  - https://react.dev/reference/react/useEffectEvent
---

## TL;DR

An **Effect** runs code after React has rendered and committed, to **synchronise** your component with something outside React: a server connection, a browser API, a timer, a non-React widget. You declare *what to synchronise with* and *which values it depends on*; React re-runs it when dependencies change and runs your **cleanup** first. Most things people reach for effects for (derived data, resetting state, handling clicks) do not need one.

## Explained simply

### The problem, before any jargon

A React component is supposed to be a plain calculation: give it props and state, and it returns a description of the screen. Nothing else should happen while it calculates, and React may run it several times.

But real pages must also talk to things React does not control: a chat server, a timer, the browser window's size, a map widget from another library. Those things need to be started, kept up to date and shut down. Where should that code live?

It cannot go in the calculation (it would run at the wrong times, over and over). It cannot only live in click handlers either, because sometimes the reason to act is not a click: the page simply appeared, or a value on screen changed. The place for that code is an **Effect**, written with `useEffect`.

### The picture to keep in your head

An effect is a **thermostat setting** for something outside your house.

- You do not say "when the component mounts, turn the heating on; when it updates, turn it off and on again". You say "keep the room at the temperature *t*".
- The **setup** function is the plan: start heating to *t*.
- The **cleanup** function undoes the plan: stop heating.
- The **dependency array** is the list of dials the plan reads, such as `[t]`.
- When a dial changes, React runs the old plan's cleanup, then starts a new plan with the new reading. When you leave the house (the component disappears), it runs cleanup one last time.

Where the analogy bends: a real thermostat has one setting at a time, but your component can have many effects, each with its own dials and its own cleanup.

So the way to think is not "what happens on mount or update?" but "what outside thing am I keeping in sync, and which values does it depend on?"

### Step by step: switching chat rooms

```tsx
function ChatRoom({ roomId }: { roomId: string }) {
  useEffect(() => {
    const conn = createConnection(roomId);
    conn.connect();
    return () => conn.disconnect();
  }, [roomId]);
  return <h1>Room {roomId}</h1>;
}
```

Suppose the user opens room "a", then picks room "b", then leaves the page. Here is what React does:

| Step | What happens | Connection open afterwards |
| --- | --- | --- |
| 1 | First render with `roomId = "a"`, screen updates | none yet |
| 2 | After the screen is updated, setup runs: connect to "a" | a |
| 3 | User picks "b"; render again with `roomId = "b"` | a |
| 4 | React compares `["b"]` with `["a"]`, they differ. Cleanup from step 2 runs: disconnect from "a" | none |
| 5 | Setup runs again with the new value: connect to "b" | b |
| 6 | Component leaves the page. Cleanup runs: disconnect from "b" | none |

If a re-render happened but `roomId` stayed `"a"`, the comparison (done with `Object.is`, a strict "same value" check) would find no change and React would skip the effect completely.

In development, React's **StrictMode** deliberately runs setup, cleanup, setup on the first mount. That is a test: if your cleanup truly reverses your setup, the extra cycle is invisible. If you see two connections or double analytics events, your cleanup is missing or wrong. This extra cycle does not happen in production.

### The dependency array is a fact, not a choice

You do not decide what goes in the array. The code decides: every value from the component (props, state, anything declared in its body) that the effect reads must be listed. The `react-hooks/exhaustive-deps` lint rule checks this.

If you leave one out, the effect keeps using the value from the render when it was created. That is a **stale closure**: the thermostat is reading an old dial. If the lint rule's demands make the effect run too often, change the code instead of the array:

- Move values that never change outside the component.
- Create objects and functions inside the effect, so they are not dependencies.
- Use the updater form `setCount(c => c + 1)` so you do not need to read `count`.
- Use `useEffectEvent` (stable in React 19.2) for logic that should read the latest value without restarting the sync. For example, a "Connected" toast that uses the current theme should not reconnect when only the theme changes.

### Fetching data and the race condition

Say the effect fetches `/api/users/${id}`. The user clicks user 1, then quickly user 2. Request 1 is slow, request 2 is fast:

1. Request 1 starts. Request 2 starts.
2. Request 2 finishes: the screen shows user 2.
3. Request 1 finally finishes: the screen now shows user 1, while the page says user 2.

This is a **race condition**. The fix uses cleanup: when `id` changes, cleanup runs first and calls `controller.abort()` on an `AbortController`, which cancels the old request. The stale response can no longer update state. (A simpler variant is a flag `ignore = true` set in cleanup.) For real apps, a data library or Server Components also give you caching and retries, so a hand-written fetch effect is usually a stepping stone.

### You might not need an effect

The most common mistake is using an effect for something React can do during rendering. Ask: "Is there an outside system involved?" If you only touch props and state, you probably do not need one.

- Computing `fullName` from `first` and `last`? Just calculate it during render. An effect plus `setFullName` causes a second render and a flash of stale data.
- Reacting to a click or submit? Put the code in the event handler. Effects are for "because it is on screen", handlers are for "because the user did this".
- Resetting a form when a different item is chosen? Give the component a `key` that changes with the item.

### How to spot it

- Reach for an effect when you open a connection, add a window or document listener, start a timer, send a page-view event, or drive a non-React widget. Always ask what the cleanup is.
- Suspect a bug when you see an effect that only calls `setState` from other state, an `eslint-disable` on the dependency line, or an `async` function passed straight to `useEffect` (it returns a Promise, which React does not accept as cleanup).
- Infinite render loops usually mean the effect sets a value it also depends on, or lists an object or function that is recreated on every render.

## Core idea

### Events versus effects

Two kinds of code run in a component:

- **Rendering code** is pure: it computes JSX from props and state.
- **Event handlers** run because of a specific user action (click, submit) and can have side effects.
- **Effects** run because the component **rendered** (appeared or its values changed), not because of a particular interaction. Typical uses: open a WebSocket while a chat page is on screen, subscribe to `window` resize, start a timer, fetch data for the current `id`, send an analytics page-view, control a non-React library (a map, a video player).

If something happens *because the user clicked*, put it in the handler. If it must stay *in sync with what is on screen*, use an effect.

### Anatomy

```tsx
import { useEffect } from "react";

function ChatRoom({ roomId }: { roomId: string }) {
  useEffect(() => {
    const conn = createConnection(roomId);   // setup: start synchronising
    conn.connect();
    return () => conn.disconnect();           // cleanup: stop synchronising
  }, [roomId]);                               // dependencies
  return <h1>Room {roomId}</h1>;
}
```

- **Setup function**: runs after the component is committed to the screen.
- **Cleanup function** (optional return): runs before the effect runs again with new values and when the component unmounts.
- **Dependency array**: the list of **reactive values** (props, state, and anything declared in the component body) that the effect reads. React compares each with `Object.is` after every render; if none changed, the effect is skipped.

Three forms:

| Form | Runs | Typical use |
| --- | --- | --- |
| `useEffect(fn)` (no array) | After every render | Almost never |
| `useEffect(fn, [])` | Once after mount (plus cleanup on unmount) | Truly independent setup: a global listener, one-time connection |
| `useEffect(fn, [a, b])` | After mount and whenever `a` or `b` changes | Normal case |

### The lifecycle is about synchronisation, not mounts

Do not think "componentDidMount / componentDidUpdate / componentWillUnmount". Think: **each effect starts and stops a synchronisation process**, and React starts a new process whenever its inputs change.

```mermaid
sequenceDiagram
  participant R as React
  participant E as Effect
  R->>E: render roomId = "a", commit
  E->>E: setup: connect to a
  R->>E: render roomId = "b", commit
  E->>E: cleanup: disconnect from a
  E->>E: setup: connect to b
  R->>E: component unmounts
  E->>E: cleanup: disconnect from b
```

### The dependency array is not a choice

You do not pick dependencies; the code **declares** them. Every reactive value read inside the effect must be listed. The `react-hooks/exhaustive-deps` ESLint rule enforces this. Omitting a dependency causes **stale closures**: the effect keeps using an old value from the render in which it was created. If a dependency changes too often, change the code, not the array:

- Move values that are not reactive **outside** the component (constants, module-level functions).
- Move object/function creation **inside** the effect so it is not a dependency.
- Use an **updater function** (`setCount(c => c + 1)`) so you do not read the state.
- Use **`useEffectEvent`** (below) for logic that should read the latest values without re-synchronising.
- Depend on primitives (`user.id`), not on the whole object, if only the id matters.

### StrictMode and cleanup

In development with StrictMode, React runs setup, then cleanup, then setup again on mount. This stress-test checks that your cleanup correctly mirrors your setup. If something breaks (double subscriptions, double analytics), you are missing a cleanup (or the code is not really an effect). It does not run in production.

### Data fetching and race conditions

Fetching in an effect has a classic bug: responses may arrive out of order. The user switches from user 1 to user 2, but user 1's slow response arrives last and overwrites the UI. This is a **race condition**. Fix with an **ignore flag** or an `AbortController`:

```tsx
useEffect(() => {
  const controller = new AbortController();
  setStatus("loading");
  fetch(`/api/users/${id}`, { signal: controller.signal })
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(data => { setUser(data); setStatus("ok"); })
    .catch(err => { if (err.name !== "AbortError") setStatus("error"); });
  return () => controller.abort();     // cancels the stale request on id change/unmount
}, [id]);
```

A plain `let ignore = false; ... if (!ignore) setX(...); return () => { ignore = true; }` also works when the API does not support aborts.

Hand-written fetch effects still lack caching, deduplication, retries and background refresh, and do not run on the server. For real apps use a data library ([[data-fetching-tanstack-query]]), your framework's loaders, or Server Components ([[react-server-components]]). React 19's `use(promise)` with Suspense is another route ([[react-19-features]]).

### You might not need an effect

Effects are an **escape hatch**; many uses are wrong and cause extra renders and bugs. Replace them as follows:

| Smell | Better alternative |
| --- | --- |
| Effect computes `fullName` from state then `setFullName` | Calculate during render: `const fullName = first + " " + last` |
| Expensive derived list stored in state | Compute in render; wrap in `useMemo` only if measured slow |
| Effect resets state when a prop changes | Give the component a `key`, or compute from the prop during render |
| Effect adjusts part of state when a prop changes | Store the id/selection and derive the rest during render |
| Effect runs on `submit`/`click` result (`useEffect(() => { if (submitted) post() })`) | Do it directly in the event handler |
| Chain of effects each setting state for the next | Compute everything in one handler or reducer |
| Notify parent after state change in effect | Call the parent's callback in the same event handler |
| Subscribe to an external store with effect + state | `useSyncExternalStore` |
| App initialisation (once per page load) | Module-level code or a guard, not `[]` effect |

Test: "Is there an external system?" If the only things you touch are React state and props, you probably do not need an effect.

### useEffectEvent (React 19.2)

Sometimes an effect should *re-synchronise* when one value changes (the `roomId`) but merely *read* another (the `theme` used in a toast on connect). Listing `theme` as a dependency would reconnect on theme change. **`useEffectEvent`**, stable in **React 19.2**, wraps a function that always sees the latest props and state but is **not** a dependency:

```tsx
import { useEffect, useEffectEvent } from "react";

function ChatRoom({ roomId, theme }: { roomId: string; theme: string }) {
  const onConnected = useEffectEvent(() => showToast("Connected", theme)); // reads latest theme
  useEffect(() => {
    const conn = createConnection(roomId);
    conn.on("connected", onConnected);
    conn.connect();
    return () => conn.disconnect();
  }, [roomId]);          // theme and onConnected are not dependencies
}
```

Rules: only call an Effect Event from inside effects (not during render and not pass it to other components), and do not use it just to silence the linter. On older versions this is done with a ref that stores the latest callback.

### Effect timing variants

| Hook | Runs | Use |
| --- | --- | --- |
| `useEffect` | After paint (passive) | Almost everything |
| `useLayoutEffect` | After DOM mutation, before paint; blocks painting | Measure layout then adjust (tooltips); avoids flicker |
| `useInsertionEffect` | Before DOM mutations | CSS-in-JS library authors |

Effects never run on the server during server rendering; `useEffect` runs only in the browser after hydration ([[rendering-strategies]]).

## Example

### 1. Subscribing to browser events with cleanup

```tsx
function useWindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);  // prevents leaks
  }, []);
  return width;
}
```

(On the server `window` is undefined; `useSyncExternalStore` is the robust version.)

### 2. A search that handles races and debounce

```tsx
function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    if (!query) { setResults([]); return; }
    const controller = new AbortController();
    const t = setTimeout(() => {                 // debounce 300 ms
      fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(r => r.json())
        .then(setResults)
        .catch(e => { if (e.name !== "AbortError") console.error(e); });
    }, 300);
    return () => { clearTimeout(t); controller.abort(); };  // each keystroke cancels the previous
  }, [query]);

  return (
    <>
      <input value={query} onChange={e => setQuery(e.target.value)} />
      <ul>{results.map(r => <li key={r}>{r}</li>)}</ul>
    </>
  );
}
```

Expected behaviour: typing "re", "rea", "reac" within 300 ms sends a single request for "reac"; a slow earlier request is aborted and cannot overwrite newer results.

### 3. Replacing a needless effect

```tsx
// Wrong: extra render, state can briefly be out of date
const [items, setItems] = useState<Item[]>([]);
const [visible, setVisible] = useState<Item[]>([]);
useEffect(() => { setVisible(items.filter(i => i.active)); }, [items]);

// Right: derive during render
const visible = items.filter(i => i.active);
```

### 4. Analytics fired from an effect versus a handler

```tsx
// Page view belongs in an effect (it is about being on screen)
useEffect(() => { track("page_view", { path }); }, [path]);
// Purchase belongs in the handler (it is about a click)
function handleBuy() { api.buy(cartId); track("purchase", { cartId }); }
```

## Pitfalls

- **Lying about dependencies** (`// eslint-disable-next-line`) leads to stale closures and subtle bugs. Fix the code instead.
- **Missing cleanup**: leaked listeners, intervals, subscriptions and sockets; visible in StrictMode as doubled behaviour.
- **Infinite loops**: an effect that sets state it also depends on, or lists an object or function recreated every render (`{}` / `() => {}`) as a dependency.
- **Async effect callback**: `useEffect(async () => ...)` returns a promise, not a cleanup. Define an inner async function and call it.
- **Fetch races** without abort or ignore flag.
- **Effect chains** where effect A sets state that triggers effect B; hard to follow and wasteful. Compute in a single place.
- **Putting event logic in effects** (e.g. showing a toast after `submitted` becomes true); it re-runs on unrelated dependency changes and in StrictMode.
- **Reading `window`/`document`/`localStorage` during render** in SSR frameworks; read in effects or use `useSyncExternalStore`.

> **Note:** The empty array `[]` does not mean "mount only" semantically; it means "this effect depends on no reactive values". If the effect actually reads a prop or state, React's rules say it must be listed. Also, in StrictMode development `[]` effects run twice by design.

## Revision questions

<details>
<summary>What is an effect for, and how does it differ from an event handler?</summary>

An effect synchronises a component with an external system and runs because the component rendered (or its dependencies changed). An event handler runs because of a specific user interaction. Side effects caused by a particular action belong in the handler; effects are for keeping something in sync with what is displayed.

</details>

<details>
<summary>Walk me through what happens when a dependency changes.</summary>

React re-renders the component, commits, then before running the new effect it runs the previous effect's cleanup with the old values, then runs the setup with the new values. When the component unmounts, only the cleanup runs.

</details>

<details>
<summary>How do you prevent a race condition when fetching in useEffect?</summary>

Make the cleanup invalidate the in-flight request: either abort it with an `AbortController` (and ignore `AbortError`) or set a local `ignore` flag in cleanup and skip `setState` if it is true. This ensures an out-of-date response cannot overwrite the result for the current props. Libraries like TanStack Query also handle this for you.

</details>

<details>
<summary>Why does my effect run twice in development?</summary>

StrictMode mounts, unmounts and re-mounts each component once to check that effects are resilient and have proper cleanup. It only happens in development. The correct fix is to ensure the cleanup undoes the setup, not to remove StrictMode or use a ref guard.

</details>

<details>
<summary>Give three examples of code that does not need useEffect and what to do instead.</summary>

Derived values (compute during render, `useMemo` if costly), resetting state on prop change (use a `key`), and responding to a click or submit (do it in the event handler). Subscribing to external stores should use `useSyncExternalStore`, and server data should use a data-fetching library or Server Components.

</details>

<details>
<summary>What problem does useEffectEvent solve?</summary>

It lets an effect call a function that reads the latest props and state without making them dependencies, so the effect does not re-run (for example reconnect) when only those values change. It is stable from React 19.2, must only be called from inside effects, and is not a general replacement for `useCallback`.

</details>

## Related

- [[react-rendering]] for when effects run relative to render and commit
- [[react-refs]] for storing values that should not trigger renders
- [[custom-hooks]] for packaging effects like `useFetch` or `useWindowWidth`
- [[data-fetching-tanstack-query]] for the production-grade alternative to fetch effects
- [[react-state]] for derived state and the `key` reset trick
- [[react-19-features]] for `use`, Actions and what replaces many effects
- [[javascript/async-js]] for promises, `AbortController` and ordering
