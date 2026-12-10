---
title: "React interview questions"
summary: "Top React interview questions with crisp answers (components, state, hooks, rendering, performance, React 19, Server Components) plus four small coding tasks: counter, todo list, debounced autocomplete and infinite scroll."
parent: null
order: 190
level: intermediate
tags: [react, interview, hooks, frontend]
updated: 2026-12-09
sources:
  - https://react.dev/learn
  - https://react.dev/reference/react/hooks
  - https://react.dev/learn/you-might-not-need-an-effect
  - https://react.dev/blog/2024/12/05/react-19
  - https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
---

## TL;DR

React interviews test four things: the mental model (UI is a function of state, renders are snapshots), hooks and their rules, rendering and performance (what causes re-renders, memoisation, keys, concurrency) and your ability to build small components live without bugs. Learn the answers below in your own words, then practise the four coding tasks until you can write them from memory, including the cleanup and edge cases interviewers probe.

## Explained simply

### The problem, before any jargon

Most people who know React still struggle in a React interview. The usual reason is not missing knowledge. It is that they have used React for months without ever putting its ideas into words, or they can explain a concept but freeze when asked to write a small component live with someone watching.

An interview tests four things, and it helps to know which one a question is aiming at:

1. **Mental model**: how React thinks. The UI is a function of state (`UI = f(state)`), and each render is a snapshot.
2. **Hooks**: the built-in functions such as `useState` and `useEffect`, and the rules for using them.
3. **Rendering and performance**: what makes a component draw again, and what to do about slow screens.
4. **Live coding**: building a small working component (a counter, a todo list, a search box, an endless list) without bugs.

### The picture to keep in your head

Treat each question like a three-part answer in a restaurant order: **definition, how it works, the trap**.

- **Definition**: one sentence. "`useEffect` runs code after React has put the result on the screen, to sync with something outside React."
- **How it works**: one or two sentences, ideally with a tiny example.
- **The trap**: the mistake people make. "If you forget the cleanup function, listeners pile up."

Junior questions stop after the definition. Senior interviewers push on the trap ("what if the dependency changes while the request is still running?"). If you always arrive at the trap before they ask, you sound senior.

Questions also fall into three types, and each needs a different kind of preparation:

- **Facts** ("effects run after paint"): memorise them.
- **Mechanisms** ("why does the handler see the old `count`?"): be able to explain with a tiny example.
- **Judgement** ("should I wrap this in `useMemo`?"): state the trade-off. Measure first, add memoisation when a profile shows a problem.

### Step by step: the classic "why does it only add 1?"

An interviewer shows this and asks what happens after one click when `count` starts at 0:

```tsx
function handleClick() {
  setCount(count + 1);
  setCount(count + 1);
  setCount(count + 1);
}
```

Walk through it out loud, like this:

1. A render is a snapshot. During this render, `count` is `0`, and it stays `0` for the whole handler. It does not change halfway through.
2. So each line is really `setCount(0 + 1)`, which means "set the state to 1".
3. React batches these updates (collects them and renders once), so the queue is: set to 1, set to 1, set to 1.
4. Result: the next render shows `1`, not `3`.

The fix is the **updater form**, where you pass a function that receives the latest queued value:

```tsx
setCount(c => c + 1);
setCount(c => c + 1);
setCount(c => c + 1);
```

| Queue step | Input `c` | Returns |
| --- | --- | --- |
| 1 | 0 | 1 |
| 2 | 1 | 2 |
| 3 | 2 | 3 |

The next render shows `3`. Now state the trap: "any time the next value depends on the previous one, use the updater form". That is a complete, senior-sounding answer in about thirty seconds.

### Reading a coding task like a checklist

Live-coding tasks are small on purpose. Interviewers are watching your habits. Use the same routine each time and say it aloud:

1. **State shape first.** What must React remember? For a todo list: the list of items and the text in the input. Do not store what you can calculate (a filtered list is derived during render).
2. **Then events.** What can the user do? Add, toggle, remove.
3. **Then edge cases.** Empty input, loading, error, and cleanup of timers or requests.

Four tasks come up again and again, each testing a specific habit:

- **Counter**: the updater form, and that Reset restores the initial value.
- **Todo list**: unique `key`s (an ID, not the array index), and never mutating state (`push` changes the old array, so React may not notice; build a new array with spread, `map` or `filter`).
- **Debounced autocomplete**: a **debounce** waits until the user pauses typing (for example 300 ms) before searching, and the effect's cleanup cancels old timers and requests so a slow stale response cannot overwrite a newer one.
- **Infinite scroll**: watch an empty marker element at the bottom with `IntersectionObserver`, load the next page by cursor, stop when there is no next cursor, and disconnect the observer in cleanup.

### Questions that trip people up

- "What makes a component re-render?" Its own state changes, its parent re-renders, or a context it reads changes. A prop changing is not the trigger by itself; the parent rendering is.
- "Why is React fast?" Do not say "the Virtual DOM". Say it makes declarative updates affordable: React compares the new description with the old one and applies only the differences.
- "Server Component vs Client Component?" A Server Component runs only on the server and sends no JavaScript for itself; it cannot hold state or use browser APIs. A Client Component (`"use client"`) is interactive.

If you do not know an answer, say what you do know and how you would find out: read the docs, profile, or write a small test. That scores better than a confident wrong answer.

### How you will use this

- Pick a question, answer it out loud in the definition, mechanism, trap order, and time yourself under a minute.
- Type each of the four tasks from a blank file, without autocomplete help, until the cleanup and edge cases come without thinking.
- Link each answer back to its full topic when you want depth: [[react-state]] for snapshots and batching, [[react-effects]] for dependencies and cleanup, [[react-performance]] for memoisation and the React Compiler, [[react-server-components]] for the server/client split.

## Core idea

### How to use this note

Every answer follows the same shape: one-sentence definition, how it works, a trap. Speak in that order. Interviewers at senior level push on the trap ("what if the dependency changes mid-request?"). Versions: answers assume React 19 (stable since December 2024) and the 19.x line, and Next.js 16 where relevant.

### Fundamentals

**What is React and what problem does it solve?** A library for building UIs from components. You describe what the UI should look like for a given state, and React works out the minimal DOM changes. The core idea is `UI = f(state)`.

**What is JSX?** Syntax sugar that compiles to function calls (`jsx()` from the automatic runtime). It is not HTML: use `className`, `htmlFor`, camelCase events, close all tags, return one root (or a Fragment `<>...</>`), embed expressions in `{}`.

**Props vs state?** Props are inputs passed from a parent, read-only in the child. State is memory owned by a component, changed through its setter, and a change triggers a re-render. Data flows down (props); events flow up (callbacks).

**Controlled vs uncontrolled components?** Controlled: React state is the source of truth (`value` + `onChange`). Uncontrolled: the DOM holds the value, read via a ref or `FormData` (`defaultValue`). Controlled gives instant validation and derived UI; uncontrolled is simpler and cheaper for big forms. See [[react-forms]].

**Why do lists need keys?** Keys identify items across renders so React can match, reorder, preserve state and avoid recreating DOM nodes. Use a stable unique ID, not the array index when items can be reordered, inserted or removed; also not `Math.random()`. Changing a component's `key` deliberately resets its state.

**What is the Virtual DOM and reconciliation?** React builds a lightweight tree of elements each render, diffs it against the previous tree (same type at the same position = update, different type = remount; keys identify siblings) and commits only the differences. It is not inherently faster than hand-written DOM code; it is what makes declarative UI practical. Under the hood, the **Fiber** architecture splits rendering into interruptible units of work. See [[react-rendering]].

### Hooks

**Name the rules of hooks.** Call hooks only at the top level (not in conditions, loops or after early returns) and only from components or other hooks. React tracks hooks by call order, so the order must be identical every render. ESLint's `react-hooks` plugin enforces this.

**Every built-in hook family, in one table:**

| Family | Hooks | One-line purpose |
| --- | --- | --- |
| State | `useState`, `useReducer` | Local data; reducer for multi-field/transition logic |
| Context | `useContext` (and `use(Context)` in 19) | Read shared values without prop drilling |
| Ref | `useRef`, `useImperativeHandle` | Mutable box not tied to rendering; DOM nodes; expose imperative API |
| Effect | `useEffect`, `useLayoutEffect`, `useInsertionEffect` | Sync with external systems; layout effect runs before paint; insertion for CSS-in-JS libraries |
| Performance | `useMemo`, `useCallback`, `useTransition`, `useDeferredValue` | Cache values/functions; mark updates non-urgent |
| Resource and misc | `use`, `useId`, `useSyncExternalStore`, `useDebugValue` | Read promises/context; stable IDs for SSR; subscribe to external stores |
| Actions (19) | `useActionState`, `useFormStatus`, `useOptimistic` | Form actions, pending status, optimistic UI. See [[react-19-features]] |

**useState: why does `setCount(count + 1)` three times add only 1?** State is a snapshot per render: `count` is the same value in all three calls. Use the updater form `setCount(c => c + 1)` to chain from the latest pending state. Updates are batched, and since React 18 batching is automatic everywhere (events, timeouts, promises). See [[react-state]].

**useEffect: when does it run, and what is the dependency array?** After the browser paints the committed render, it runs the effect; it re-runs when any dependency changed (`Object.is` comparison). `[]` means once on mount (twice in development under StrictMode, to surface missing cleanup); omitted means after every render. The returned function is cleanup, run before the next effect and on unmount. Effects are for synchronising with external systems (subscriptions, timers, network, non-React widgets), not for deriving state from props. See [[react-effects]].

**"You might not need an effect": give examples.** Derive values during render instead of effect-then-setState; handle user actions in event handlers; reset state with a `key`; use `useSyncExternalStore` for external stores; fetch with a library or framework rather than a raw effect.

**How do you handle a race condition when fetching in an effect?** Either set an `ignore` flag in cleanup, or abort with `AbortController`. Otherwise a slow response for an old query can overwrite a newer one.

**useRef vs useState?** Both persist across renders. Changing a ref does not re-render. Use refs for DOM nodes, timers, previous values, any mutable value not displayed. In React 19, `ref` is an ordinary prop on function components (no `forwardRef` needed). See [[react-refs]].

**useMemo vs useCallback vs React.memo?** `useMemo` caches a computed value, `useCallback` caches a function identity (it is `useMemo(() => fn)`), `React.memo` skips re-rendering a component when its props are shallowly equal. A memoised callback only helps if the receiving child is memoised or the function is an effect dependency. The **React Compiler** (stable as 1.0 in October 2025, opt-in) auto-memoises, reducing manual use. See [[react-performance]].

**useLayoutEffect vs useEffect?** `useLayoutEffect` fires synchronously after DOM mutation but before paint; use it to measure layout and adjust without flicker. It blocks painting, so use sparingly, and it does not run on the server.

**What are custom hooks?** Functions named `useX` that call other hooks to share stateful logic (not state itself: each call gets its own state). Examples: `useDebounce`, `useLocalStorage`, `useFetch`. See [[custom-hooks]].

**When do you use useReducer?** When state has several related fields or transitions described by named actions, or when next state depends on complex logic; also pairs with context to avoid prop drilling. See [[react-context-reducer]].

### Rendering and performance

**What causes a component to re-render?** Its own state changes, its parent re-renders (even with unchanged props, unless memoised), or a context it consumes changes. Props changing is not itself the trigger; the parent's render is.

```mermaid
flowchart TD
  A["Something changed"] --> B{"What?"}
  B -->|"setState in component"| C["Component re-renders"]
  B -->|"Parent re-rendered"| D{"Wrapped in memo?"}
  D -->|"No"| C
  D -->|"Yes, props equal"| E["Skipped"]
  D -->|"Yes, props differ"| C
  B -->|"Context value changed"| F["All consumers re-render"]
  C --> G["Children re-render too, unless memoised"]
```

**Render phase vs commit phase?** Render: React calls your components (must be pure; may be paused, repeated or discarded). Commit: React applies DOM changes, then runs layout effects and then passive effects. Never perform side effects during render.

**What is StrictMode?** A development-only wrapper that double-invokes renders, effects (mount, unmount, mount) and ref callbacks to expose impurity and missing cleanup. It has no effect in production.

**Name the ways to prevent unnecessary re-renders.** Move state down (colocate) or lift content up (pass children), `React.memo`, stable props via `useMemo`/`useCallback`, split context, select state with a store like Zustand or Redux selectors, virtualise long lists, and the React Compiler.

**What is code splitting?** Loading code on demand: `React.lazy(() => import("./Chart"))` with `<Suspense fallback>`, route-level splitting in frameworks, `next/dynamic` in Next.js.

**Suspense, transitions, deferred values?** `<Suspense>` shows a fallback while children wait for data or code. `useTransition` marks a state update as non-urgent so the UI stays responsive and you get `isPending`. `useDeferredValue` lets a value lag behind during heavy renders. See [[react-concurrent]].

**What is hydration and a hydration mismatch?** Hydration attaches event handlers to server-rendered HTML. A mismatch occurs when the client's first render differs from the server HTML (for example `Date.now()`, `Math.random()`, `window` checks); fix by rendering the same output initially and updating in an effect, or `suppressHydrationWarning` for harmless text.

### State management: every approach

| Approach | What it is | Use when | Trade-off |
| --- | --- | --- | --- |
| Local state (`useState`) | Per-component | Most UI state | Does not share |
| Lifting state up | Move to common parent | Two siblings need it | Prop drilling grows |
| Context | Broadcast a value down the tree | Theme, user, locale, rarely changing | All consumers re-render on change |
| `useReducer` + context | Local "store" | Mid-size feature state | Manual wiring |
| External stores (Redux Toolkit, Zustand, Jotai, Valtio) | Global state with selectors | Large apps, cross-cutting client state | Extra library |
| Server state libraries (TanStack Query, SWR, RTK Query) | Cache of remote data with refetching | Anything from an API | Different from client state; do not duplicate it in Redux |
| URL state | Query string and route params | Filters, pagination, shareable views | Strings only |
| Form libraries (React Hook Form) | Form state | Large forms | See [[react-forms]] |

See [[state-management]] and [[data-fetching-tanstack-query]].

### React 19, Server Components, Next.js

**What changed in React 19?** Actions (async functions in transitions) with `useActionState`, `useFormStatus`, `useOptimistic`; `use()` to read promises and context (including conditionally); `ref` as a prop; document metadata (`<title>`, `<meta>`) hoisting; improved error reporting and hydration diagnostics; Server Components and Server Functions stable for frameworks. See [[react-19-features]].

**Server Components vs Client Components?** Server Components render on the server only, can be `async`, access databases and secrets, and ship no JavaScript for themselves. Client Components (`"use client"`) run in the browser (and are pre-rendered on the server), and are needed for state, effects and event handlers. Props crossing the boundary must be serialisable. See [[react-server-components]].

**SSR vs SSG vs ISR vs CSR?** CSR renders in the browser; SSR renders HTML per request; SSG renders at build time; ISR regenerates static pages in the background after a time or on demand. See [[rendering-strategies]] and [[nextjs-data-caching]].

## Example

### 1. Counter (the warm-up that tests the updater form)

```tsx
import { useState } from "react";

export function Counter({ initial = 0, step = 1 }: { initial?: number; step?: number }) {
  const [count, setCount] = useState(initial);
  return (
    <div>
      <output aria-live="polite">{count}</output>
      <button onClick={() => setCount((c) => c - step)}>-</button>
      <button onClick={() => setCount((c) => c + step)}>+</button>
      <button onClick={() => setCount(initial)}>Reset</button>
    </div>
  );
}
```

Follow-ups: why the updater form? (Several updates in one event chain correctly.) How would you add undo? (`useReducer` with a history stack.) Test: click `+` twice, the output reads `2`.

### 2. Todo list (keys, immutable updates, controlled input)

```tsx
import { useState } from "react";

type Todo = { id: string; text: string; done: boolean };

export function Todos() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");

  function add(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setTodos((prev) => [...prev, { id: crypto.randomUUID(), text: t, done: false }]); // new array
    setText("");
  }
  const toggle = (id: string) =>
    setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));  // new object
  const remove = (id: string) => setTodos((prev) => prev.filter((x) => x.id !== id));

  return (
    <form onSubmit={add}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="New todo" />
      <button>Add</button>
      <ul>
        {todos.map((t) => (
          <li key={t.id}>
            <label style={{ textDecoration: t.done ? "line-through" : "none" }}>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.text}
            </label>
            <button type="button" onClick={() => remove(t.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </form>
  );
}
```

Points to say aloud: ID as key, never mutate state (`push` would not re-render reliably), trim and ignore empty input, form `onSubmit` so Enter works. Extensions: filters (derive the visible list during render, do not store it), persistence to `localStorage` through a custom hook, `useReducer` for actions.

### 3. Autocomplete (debounce plus race-condition safety)

```tsx
import { useEffect, useState } from "react";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);               // cancel on each keystroke
  }, [value, ms]);
  return v;
}

export function Autocomplete() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const query = useDebounced(q.trim(), 300);

  useEffect(() => {
    if (!query) { setItems([]); setStatus("idle"); return; }
    const ctrl = new AbortController();
    setStatus("loading");
    fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((data: string[]) => { setItems(data); setStatus("idle"); })
      .catch((e) => { if (e.name !== "AbortError") setStatus("error"); });
    return () => ctrl.abort();                   // stale request cannot overwrite newer results
  }, [query]);

  return (
    <div>
      <input role="combobox" aria-expanded={items.length > 0} value={q} onChange={(e) => setQ(e.target.value)} />
      {status === "loading" && <p>Loading...</p>}
      {status === "error" && <p>Something went wrong.</p>}
      <ul role="listbox">{items.map((i) => <li role="option" key={i}>{i}</li>)}</ul>
    </div>
  );
}
```

Complexity talk: each keystroke costs O(1) work plus a timer; the network is limited to one request per pause. Extensions interviewers ask for: keyboard navigation (arrow keys with an `activeIndex`, Enter to select, Escape to close), caching results in a `Map`, highlighting matches, accessibility attributes (`aria-activedescendant`), and switching to TanStack Query. In plain JavaScript terms the debounce is a closure over a timer ID; throttle differs by guaranteeing at most one call per interval rather than waiting for silence.

### 4. Infinite scroll (IntersectionObserver)

```tsx
import { useEffect, useRef, useState } from "react";

type Page = { items: string[]; nextCursor: string | null };

export function InfiniteList() {
  const [items, setItems] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>("");   // "" = first page, null = finished
  const [loading, setLoading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cursor === null || loading) return;
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();                                      // one load per intersection
        setLoading(true);
        try {
          const res = await fetch(`/api/items?cursor=${encodeURIComponent(cursor)}`);
          const page: Page = await res.json();
          setItems((prev) => [...prev, ...page.items]);
          setCursor(page.nextCursor);
        } finally {
          setLoading(false);
        }
      },
      { rootMargin: "200px" }                                 // start loading before the end is visible
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loading]);

  return (
    <>
      <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
      {cursor !== null && <div ref={sentinel}>{loading ? "Loading..." : ""}</div>}
    </>
  );
}
```

Say: a sentinel element at the bottom is observed instead of listening to `scroll` (cheaper, no throttling needed); cursor pagination avoids duplicates when items are inserted; stop when `nextCursor` is null; for thousands of rows add virtualisation (react-window or TanStack Virtual) because the DOM would otherwise grow without bound. In production you would use `useInfiniteQuery` from TanStack Query.

## Pitfalls

- Memorising definitions without being able to write code. Practise typing the four tasks without autocomplete help.
- Mutating state (`arr.push`, `obj.x = 1`) and then calling `setState` with the same reference.
- Using the index as a key in lists that change, then having input values jump rows.
- Effects without cleanup (timers, listeners, subscriptions, fetches), visible as double behaviour under StrictMode.
- Missing dependencies, or "fixing" the lint warning by deleting the dependency instead of restructuring (move logic into the effect, use the updater form, or a ref).
- Over-memoising everything; claiming `useCallback` makes things faster by itself.
- Saying "React re-renders when props change" rather than "when the parent renders, state changes or consumed context changes".
- Claiming the Virtual DOM is why React is fast; the honest answer is that it makes declarative updates affordable.

> **Note:** If you do not know an answer, say what you do know and how you would find out (read the docs, profile, write a small test). Interviewers at senior level value that more than a confident wrong answer.

## Revision questions

<details>
<summary>Why does updating state in a loop three times with setCount(count + 1) only increment once, and how do you fix it?</summary>

Each render has its own `count`; all three calls compute the same next value from the same snapshot, and batching merges them. Use the updater `setCount(c => c + 1)` so each call receives the latest queued state.

</details>

<details>
<summary>What is the difference between useEffect and useLayoutEffect, and when do you need the latter?</summary>

`useEffect` runs after paint and is for synchronising with external systems. `useLayoutEffect` runs after DOM mutations but before the browser paints, so you can measure layout and re-position synchronously without flicker (tooltips, scroll restoration). It blocks painting and does not run during server rendering.

</details>

<details>
<summary>How do you avoid a stale response overwriting a newer one in a search box?</summary>

Debounce input, and in the effect create an `AbortController` (or an `ignore` flag) and cancel it in the cleanup. Because cleanup runs before the next effect, only the latest request can set state. A data library such as TanStack Query handles this with keyed queries.

</details>

<details>
<summary>What triggers a re-render, and how do you stop an expensive child re-rendering?</summary>

State changes in the component, a re-render of its parent, or a changed context value. Prevent it by colocating state lower, passing `children` from above, wrapping the child in `React.memo` with stable props (`useMemo`/`useCallback`), splitting context, or using the React Compiler. Always profile with React DevTools before optimising.

</details>

<details>
<summary>What is the difference between a Server Component and a Client Component in React 19?</summary>

A Server Component runs only on the server, can be async, accesses backend resources directly and sends no component JavaScript to the browser, but cannot use state, effects or browser APIs. A Client Component (marked `"use client"`) is hydrated in the browser and supports interactivity. Server Components can render Client Components and pass them serialisable props; Client Components cannot import Server Components but can receive them as `children`.

</details>

<details>
<summary>How would you implement infinite scroll without a scroll event listener?</summary>

Render a sentinel element after the list, observe it with `IntersectionObserver` (with a `rootMargin` to prefetch early), fetch the next page by cursor when it intersects, append immutably, stop when the cursor is null, and disconnect the observer in the effect cleanup. For very large lists add virtualisation.

</details>

## Related

- [[react-fundamentals]] for components, JSX, props and keys
- [[react-state]] for snapshots, batching and updater functions
- [[react-effects]] for dependency arrays, cleanup and race conditions
- [[react-performance]] for memo, the React Compiler and profiling
- [[react-19-features]] for Actions, use() and optimistic UI
- [[react-server-components]] for the server/client component model
- [[javascript/js-interview-questions]] for JavaScript language questions that accompany React rounds
- [[software-engineering/swe-interview-prep]] for general interview strategy
