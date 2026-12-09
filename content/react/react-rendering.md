---
title: "How React renders: virtual DOM, reconciliation and Fiber"
summary: "The render and commit phases, how React diffs element trees with reconciliation and keys, what a Fiber is, exactly when components re-render, and why StrictMode renders twice in development."
parent: react-state
order: 10
level: intermediate
tags: [react, rendering, fiber, reconciliation]
updated: 2026-12-09
sources:
  - https://react.dev/learn/render-and-commit
  - https://react.dev/learn/preserving-and-resetting-state
  - https://react.dev/reference/react/StrictMode
  - https://react.dev/reference/react/memo
  - https://legacy.reactjs.org/docs/reconciliation.html
  - https://github.com/acdlite/react-fiber-architecture
---

## TL;DR

Updating the UI in React has three steps: **trigger** (state changes), **render** (React calls your components to get a new tree of elements, a pure calculation) and **commit** (React applies the differences to the real DOM). **Reconciliation** compares the new tree with the previous one using type and `key` to decide what to update, reuse or remount. **Fiber** is the internal data structure that lets React split rendering into interruptible units. A component re-renders when its state changes or its parent re-renders, not merely when props "change".

## Core idea

### The three steps

```mermaid
flowchart LR
  T["1. Trigger<br/>initial render or setState"] --> R["2. Render<br/>call components, build element tree"]
  R --> C["3. Commit<br/>mutate DOM, run layout effects"]
  C --> P["Browser paints"]
  P --> E["Passive effects run (useEffect)"]
```

1. **Trigger.** Either the initial `root.render(<App />)`, or a state update in a component (or its ancestors' re-render).
2. **Render.** React calls your component functions top-down, starting at the updated component. Each returns JSX (React elements). This phase must be **pure**. The result is a description of the desired UI. Nothing in the DOM changes yet.
3. **Commit.** React compares the result with the previous one and applies the minimal set of DOM operations (`appendChild`, `setAttribute`, `textContent`...). Then it runs **layout effects** (`useLayoutEffect`) synchronously, the browser **paints**, and **passive effects** (`useEffect`) run after paint (React may also flush them earlier when needed, for example before the next render).

"Rendering" in React means *calling your component function*, not painting pixels. A component can render without any DOM change: if the output is the same, commit does nothing for it.

### Virtual DOM

The **virtual DOM** is the idea (not a separate library) that React works with lightweight JavaScript objects describing the UI (**React elements**, `{ type: "div", props: {...} }`) and diffs them, instead of reading or writing the real DOM on every change. Touching the real DOM is not itself slow, but doing it carelessly (layout thrash, replacing whole subtrees) is. Diffing descriptions lets React batch and minimise real mutations. Note that the virtual DOM is not a performance guarantee: a well hand-tuned imperative update will be faster; its value is a declarative model with decent default performance.

### Reconciliation

**Reconciliation** is the algorithm that compares the previous element tree with the next one. A general tree diff is O(n^3); React uses two **heuristics** to get O(n):

1. **Different element types produce different trees.** If a `<div>` becomes a `<span>`, or `<Counter>` becomes `<Timer>`, React destroys the old subtree (unmounting components, discarding their state, removing DOM nodes) and builds the new one from scratch.
2. **Keys identify children across renders.** For lists, `key` tells React which child is which.

Walk-through at one position:

- **Same type, same position:** React keeps the DOM node or component instance and updates props. State is **preserved**. For DOM elements it changes only attributes that differ. For components it re-renders them with new props and recurses into children.
- **Different type:** unmount and remount; state **lost**.
- **No match:** newly added children **mount**; removed ones **unmount**.

State therefore belongs to a *position in the tree plus a type*, not to the function itself:

```tsx
{isFancy ? <Counter isFancy /> : <Counter />}   // same type, same position: state kept
{isFancy ? <div><Counter /></div> : <section><Counter /></section>}  // different parent type: reset
```

**Keys on lists.** Without keys React compares children index by index. Prepending an item then looks like every item changed. With stable keys React matches by identity and only inserts the new node. Changing the `key` of a component (not just in lists) resets it, which is the standard way to reset state.

### Fiber

Before React 16, reconciliation was a recursive call stack that could not be paused: a big update blocked the main thread, making typing and animation janky. React 16 rewrote the engine as **Fiber**.

A **fiber** is a JavaScript object representing one unit of work: one component instance, DOM node, or fragment. Each fiber stores its `type`, `key`, props, state (the hooks list), and pointers to its `child`, `sibling` and `return` (parent) fibers, forming a linked-list tree. Because the traversal uses explicit pointers instead of the JS call stack, React can:

- **Pause** rendering after any fiber, yield to the browser, and **resume** later.
- **Prioritise** work: urgent updates (typing) can interrupt low-priority ones (rendering a big list).
- **Abort** and restart a render that is no longer needed.
- **Reuse** previously computed work.

React keeps two fiber trees (**double buffering**): the **current** tree (what is on screen) and the **work-in-progress** tree built during render. At commit it swaps the pointers: work-in-progress becomes current. The **render phase is interruptible** (in concurrent features such as transitions and Suspense, see [[react-concurrent]]), but the **commit phase is synchronous and cannot be interrupted**, so the DOM never shows half an update.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Render: update scheduled
  Render --> Render: yield to browser (concurrent)
  Render --> Commit: work-in-progress tree complete
  Render --> Idle: render discarded
  Commit --> Idle: current tree swapped
```

Since React 18, **lanes** (a bitmask of priorities) schedule updates: a discrete event such as a click has higher priority than a transition.

### When does a component re-render?

A component re-renders when:

1. **Its own state changes** (and the new value differs by `Object.is`).
2. **Its parent re-renders** (default behaviour: React re-renders all children recursively, regardless of whether their props changed).
3. **A context it reads via `useContext`/`use` changes** its value (even if the component is wrapped in `memo`).
4. A hook it uses causes an update (e.g. an external store via `useSyncExternalStore`).

It does **not** re-render just because a variable it closes over changed, or because props are "deep equal". Rule 2 surprises people: `<Child />` with no props at all still re-renders when the parent does.

Ways to skip work:

| Technique | What it does | When to use |
| --- | --- | --- |
| `React.memo(Child)` | Skips re-render if props are shallow-equal (`Object.is` per prop) | Child is expensive and parent re-renders often with unchanged props |
| Pass `children` / elements as props | The element objects are created by a higher parent and stay identical, so React bails out | Moving state down or wrapping with state-owning component |
| Move state down | Isolate the changing state in a small component | First thing to try |
| `useMemo` / `useCallback` | Keeps object/function identity stable so `memo` can work | Only with `memo`ised children or effect dependencies |
| **React Compiler** (v1.0, October 2025) | Build-time tool that auto-memoises components and hooks | Optional; removes most manual memoisation. See [[react-performance]] |

`memo` comparison is shallow: passing a new object, array or inline function each render defeats it. Do not apply `memo` everywhere by default; measure first with the React DevTools **Profiler**.

### Render phase vs. effects vs. refs

Render must be pure. Anything that touches the outside world runs after the render is committed: event handlers (on user action), `useLayoutEffect` (after DOM mutation, before paint; for measuring), `useEffect` (after paint; for synchronisation, see [[react-effects]]), and refs (to read DOM nodes, see [[react-refs]]).

### StrictMode double rendering

`<StrictMode>` is a development-only wrapper that surfaces impurity bugs. In development it:

- **Renders components twice** (calls the function body twice, including `useState` initialisers, `useMemo` callbacks and updater functions) and discards one result. If your render is pure, you see no difference; if you mutate a global or push into an array prop, the bug shows up.
- **Re-runs effects once**: it mounts, immediately simulates unmount (runs cleanups) and mounts again, to verify each effect has a correct cleanup. (Since React 18.)
- **Re-runs ref callbacks** an extra time (React 19).
- Warns about deprecated APIs.

None of this happens in production builds. In React 19, during the second render React reuses the memoised results (`useMemo`, `useCallback`) from the first render. "My `console.log` prints twice" is almost always StrictMode; React DevTools can dim the second log.

### Where rendering happens: CSR, SSR, SSG, ISR, streaming, RSC

"Render" above means calling components; React can do that in different places and at different times. Full trade-offs are in [[rendering-strategies]].

- **Client-side rendering (CSR)**: the browser downloads JS, renders into an empty `<div id="root">`. Simple hosting; slow first content and poor for crawlers. Use for logged-in apps.
- **Server-side rendering (SSR)**: the server renders HTML per request, the browser shows it, then React **hydrates** (attaches handlers and reuses the DOM). Fast first paint, needs a server.
- **Static site generation (SSG)**: HTML rendered once at build time and served from a CDN. Fastest; content is stale until rebuilt. Use for docs and marketing pages.
- **Incremental static regeneration (ISR)**: SSG pages re-rendered in the background after a time or on demand. Good for catalogs and blogs.
- **Streaming SSR**: the server sends HTML in chunks and fills `<Suspense>` boundaries as data arrives, so slow parts do not block the page.
- **React Server Components (RSC)**: components that run only on the server (no client JS, direct data access) and send a serialised result; interactive parts are marked with `"use client"`.

| Mode | Rendered | HTML on first load | Needs server at request time | Hydration |
| --- | --- | --- | --- | --- |
| CSR | Browser | Empty shell | No | Not applicable |
| SSR | Server per request | Full | Yes | Yes |
| SSG | Build time | Full | No | Yes |
| ISR | Build plus background | Full | Occasionally | Yes |
| Streaming SSR | Server, in chunks | Progressive | Yes | Selective |
| RSC | Server (server parts) | Full, no JS for server parts | Yes, or at build | Client parts only |

## Explained simply

Think of an architect and a construction crew. When the client changes a requirement (state change), the architect (render) redraws the blueprint of the affected building floors. Drawing is cheap and has no effect on the actual building. Then a foreman (reconciliation) lays the new blueprint over the old one and makes a to-do list: "repaint this wall, nothing else". The crew (commit) executes only that list in one go, so residents never see a half-built floor. Fiber is the project management system that lets the architect put down the pen when an urgent request arrives (typing) and pick the large job up again afterwards. StrictMode is a quality inspector who asks the architect to draw every blueprint twice and compares them; if they differ, the architect was doing something naughty such as taking supplies from a shared stash.

## Example

### 1. Re-render rules in action

```tsx
function Parent() {
  const [n, setN] = useState(0);
  console.log("Parent render");
  return (
    <>
      <button onClick={() => setN(n + 1)}>{n}</button>
      <Child />            {/* re-renders every time Parent does */}
      <MemoChild />        {/* skipped: no props, memoised */}
    </>
  );
}
function Child() { console.log("Child render"); return <p>child</p>; }
const MemoChild = memo(function MemoChild() { console.log("MemoChild render"); return <p>memo</p>; });
```

Click once, console (production build): `Parent render`, `Child render`. `MemoChild` does not log. In development with StrictMode each line appears twice.

### 2. Moving state down avoids re-rendering a heavy tree

```tsx
// Before: typing in the input re-renders <SlowTree /> on each keystroke
function Page() {
  const [text, setText] = useState("");
  return (<><input value={text} onChange={e => setText(e.target.value)} /><SlowTree /></>);
}

// After: state is isolated; Page never re-renders on typing
function Page() { return (<><TextField /><SlowTree /></>); }
function TextField() {
  const [text, setText] = useState("");
  return <input value={text} onChange={e => setText(e.target.value)} />;
}
```

### 3. Key effects on state

```tsx
function Chat({ contactId }: { contactId: string }) {
  return <Compose key={contactId} />;   // typing a draft for Ada and switching to Bob starts blank
}
function Compose() {
  const [draft, setDraft] = useState("");
  return <textarea value={draft} onChange={e => setDraft(e.target.value)} />;
}
```

Without `key`, the draft for Ada would remain when switching to Bob, because it is the same component type at the same position.

### 4. StrictMode reveals impurity

```tsx
const seen: string[] = [];
function List({ item }: { item: string }) {
  seen.push(item);                 // impure: mutates module state during render
  return <p>{seen.length}</p>;     // shows 2 on first render in dev, not 1
}
```

## Pitfalls

- **Believing "render" means DOM update.** A render can produce an identical tree and touch nothing. Conversely, expensive renders can happen with zero DOM changes.
- **Assuming props changes cause re-renders.** The parent re-rendering does. Only `memo` adds a props check.
- **Defining a component inside another component.** New function identity each render means a different type, so React remounts it and destroys state and DOM.
- **Unstable props defeating `memo`:** inline objects (`style={{}}`), arrays and arrow functions create new references every render. Stabilise only when a memoised child or effect dependency needs it.
- **Premature `useMemo`/`useCallback` everywhere.** They have a cost and clutter code. Profile first, or adopt the React Compiler.
- **Side effects in render** (logging analytics, mutating globals, `fetch`). StrictMode and concurrent rendering will repeat or discard them.
- **Using the index as key in dynamic lists**, which makes React match the wrong items and keep stale state.
- **Mistaking StrictMode double calls for a bug in your app** and "fixing" it by removing StrictMode instead of making the code pure.

> **Note:** React may call your render function and then throw the result away (an interrupted concurrent render, a Suspense fallback, a StrictMode second pass). Only the *committed* render is the one the user sees. Never assume "render ran" implies "UI updated".

## Revision questions

<details>
<summary>Explain React's render and commit phases. Which can be interrupted?</summary>

Render phase: React calls components to compute the next element tree; it is pure and, with concurrent features (transitions, Suspense), it can be paused, resumed, or discarded. Commit phase: React applies DOM mutations, runs layout effects, and later passive effects; mutation is synchronous and cannot be interrupted, so the user never sees a partial update.

</details>

<details>
<summary>How does React's diffing algorithm achieve O(n), and what are its assumptions?</summary>

A general tree-diff is O(n^3). React assumes (1) elements of different types produce different subtrees, so it replaces rather than diffs them, and (2) keys identify which children are stable across renders. Elements are compared level by level at the same position, so it needs only one pass.

</details>

<details>
<summary>What is a Fiber and why was it introduced?</summary>

A fiber is an internal object per component or DOM node holding type, props, state, and pointers to child, sibling and parent. Fiber (React 16) replaced the recursive stack reconciler with an explicit linked structure so rendering can be split into small units, paused, prioritised and resumed. That enables concurrent features like transitions and Suspense and keeps the UI responsive during big updates.

</details>

<details>
<summary>Name all the reasons a component may re-render. Does a prop change by itself trigger it?</summary>

Its own state changes, its parent re-renders, a context it consumes changes, or an external store subscription fires. A prop change is only visible because the parent re-rendered; with `React.memo` the props are shallow-compared to skip the re-render. A child with identical props still re-renders if its parent does and the child is not memoised.

</details>

<details>
<summary>Why does my component render twice in development?</summary>

StrictMode intentionally calls component functions (and initialisers/updaters) twice, and in React 18+ it also mounts, unmounts and remounts effects once, to expose impure render logic and missing effect cleanup. It affects only development builds. Fix the impurity or cleanup rather than removing StrictMode.

</details>

<details>
<summary>When is state preserved and when is it reset between renders?</summary>

State is preserved when the same component type renders at the same position in the tree with the same key. It is reset when the type changes, when the position changes (e.g. a different parent element type), when the component is removed and later re-added, or when you change its `key`.

</details>

## Related

- [[react-state]] for the updates that trigger renders
- [[react-effects]] for what runs after commit
- [[react-refs]] for reading the DOM after commit
- [[react-performance]] for memo, the Compiler and the Profiler in practice
- [[react-concurrent]] for transitions, Suspense and the interruptible render phase
- [[rendering-strategies]] for SSR, SSG and hydration
- [[javascript/browser-rendering]] for the browser's own layout and paint pipeline
