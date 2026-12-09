---
title: "Refs and the DOM"
summary: "useRef for values that persist without re-rendering and for DOM access: focus and measurement, callback refs with cleanup, ref as a plain prop in React 19, useImperativeHandle, and when not to use refs."
parent: react-effects
order: 10
level: intermediate
tags: [react, hooks, refs, dom]
updated: 2026-12-09
sources:
  - https://react.dev/learn/referencing-values-with-refs
  - https://react.dev/learn/manipulating-the-dom-with-refs
  - https://react.dev/reference/react/useRef
  - https://react.dev/reference/react/useImperativeHandle
  - https://react.dev/blog/2024/12/05/react-19
  - https://react.dev/reference/react-dom/components/common#ref-callback
---

## TL;DR

A **ref** is a box (`{ current: value }`) that React keeps across renders. Changing `ref.current` does **not** trigger a re-render, so refs are for values the UI does not display: timer IDs, previous values, and above all **DOM nodes** you must touch imperatively (focus, scroll, measure, play a video). In React 19, `ref` is just a normal prop on function components, so `forwardRef` is no longer needed.

## Explained simply

### The problem, before any jargon

A React component is a function that React calls again every time the screen needs updating. Each call is a **render**. Ordinary local variables inside that function are created fresh on every call, so they forget everything between renders. To remember something, you normally use **state** (`useState`): React keeps the value for you, and every time you change it React re-renders the component so the screen shows the new value.

But some things need remembering and have nothing to do with what the screen shows:

- the ID of a running timer, so a Stop button can cancel it later;
- the actual `<input>` element on the page, so you can put the cursor in it;
- a flag saying "the analytics event was already sent".

Putting these in state works badly: each change causes a pointless re-render, and state values are snapshots that you cannot change in place. Putting them in a plain variable does not work at all, because the next render wipes them. A **ref** is React's answer: a place to keep a value across renders that you can change freely, without causing a re-render.

### The picture to keep in your head

State is a **whiteboard at the front of a meeting room**. Whenever you change it, everyone is told and the room redraws itself (a re-render).

A ref is a **sticky note in your own pocket**. You can scribble on it whenever you like, it survives from one meeting to the next, but nobody is notified when it changes, and the room does not redraw.

- `useRef(initial)` hands you the pocket note. Technically it is a tiny object, `{ current: initial }`, and React gives you the **same object** on every render.
- `ref.current` is what is written on the note. You read and overwrite it directly: `ref.current = 5`.
- A **DOM ref** is a pocket note that React fills in for you with a **remote control** for one real element on the page (the **DOM node**, the browser's own object for that element). You get it by writing `<input ref={inputRef} />`. With it you can press buttons the browser offers: `focus()`, `scrollIntoView()`, `play()`, or read its size.

Where the analogy matters most: you may press the remote's buttons, but you should not use it to rebuild the stage (change text or remove children of elements React draws). React does not know about those edits and may overwrite them or crash on the next render.

### Step by step: a click counter two ways

```tsx
function Demo() {
  const [shown, setShown] = useState(0);
  const silent = useRef(0);
  console.log("render, shown =", shown);

  return (
    <>
      <p>Shown: {shown}</p>
      <button onClick={() => { silent.current += 1; console.log("silent =", silent.current); }}>
        Count silently
      </button>
      <button onClick={() => setShown(silent.current)}>Show it</button>
    </>
  );
}
```

Trace what happens, starting from the first render:

| Step | Action | `silent.current` | `shown` | Console output | Screen |
| --- | --- | --- | --- | --- | --- |
| 1 | First render | 0 | 0 | `render, shown = 0` | Shown: 0 |
| 2 | Click "Count silently" | 1 | 0 | `silent = 1` | Shown: 0 |
| 3 | Click "Count silently" | 2 | 0 | `silent = 2` | Shown: 0 |
| 4 | Click "Count silently" | 3 | 0 | `silent = 3` | Shown: 0 |
| 5 | Click "Show it" | 3 | 3 | `render, shown = 3` | Shown: 3 |

Steps 2 to 4 change the ref three times and cause zero renders; the screen stays at 0. The value was not lost, though: in step 5, state copies it, React re-renders, and the screen catches up. That is the whole difference between the two tools.

Notice the reads and writes of `silent.current` happen inside click handlers, not in the body that builds the JSX. That is deliberate (see below).

### When a DOM ref gets filled in

React works in two phases. In **render**, it calls your function to find out what the page should look like. In **commit**, it actually creates or updates the real elements. So for `<input ref={inputRef} />`:

1. `useRef<HTMLInputElement>(null)` starts the note at `null`.
2. During the first render, the input does not exist yet, so `inputRef.current` is still `null`.
3. During commit, React creates the input and writes it into `inputRef.current`.
4. By the time event handlers and effects (code React runs after the screen updates) execute, the note holds the element, so `inputRef.current?.focus()` works.
5. If the input is removed, React sets `inputRef.current` back to `null`.

This is why the rule is: do not read or write `ref.current` while rendering (except to set it up once). Do it in handlers and effects, and always allow for `null`.

### The other moving parts in one sentence each

- **Callback ref**: instead of an object, you pass a function to `ref`; React calls it with the element when it appears, which is handy for lists where you cannot call `useRef` once per item. In React 19 that function can return a cleanup function that runs when the element goes away.
- **Refs to your own components**: in React 19, `ref` is an ordinary prop, so a `TextInput` component can receive `ref` and pass it to its inner `<input>`; React 18 and earlier needed a wrapper called `forwardRef`.
- **`useImperativeHandle`**: lets a component hand its parent a small, chosen remote (say only `focus()` and `clear()`) instead of the full DOM element.

### How to choose

- Does the screen show it? Use state.
- Is it a real element you need to focus, scroll, measure or play? Use a DOM ref.
- Must it survive re-renders without causing one (timer ID, previous value, third-party chart object)? Use `useRef`.
- None of the above? A plain variable inside the function is fine.

### When you will meet this

- Autofocusing a search box, or moving focus to a dialog when it opens.
- Scrolling a chat list to the newest message.
- Storing `setInterval` IDs in a stopwatch or polling loop so Stop can clear them.
- Wrapping a non-React library (a map, a chart, a video player) that needs a real element to attach to.
- A bug where "the value changed but the screen did not update" usually means someone used a ref where state was needed.

## Core idea

### useRef as a mutable box

```tsx
import { useRef } from "react";

const ref = useRef(0);   // { current: 0 }
ref.current = ref.current + 1;   // mutate freely, no re-render
```

`useRef(initial)` returns the **same object** on every render. Compared with state:

| | `useState` | `useRef` |
| --- | --- | --- |
| Returns | `[value, setter]` | `{ current }` |
| Update triggers re-render | Yes | No |
| Mutable in place | No (treat as immutable) | Yes |
| Read during render | Yes, expected | Avoid (except lazy init) |
| Use for | Anything shown on screen | Anything *not* shown: timer ids, flags, DOM nodes, latest-callback holders |

**Rule:** do not read or write `ref.current` during rendering, except to initialise it once. It breaks purity (see [[react-rendering]]). Read and write refs in event handlers and effects.

Typical non-DOM uses:

- Store a `setTimeout`/`setInterval` ID so another handler can clear it.
- Track the **previous value** of a prop or state.
- Hold a mutable instance of a third-party object (a chart, a socket).
- Remember whether something already happened (an analytics event sent) without a re-render.
- Keep the **latest callback** in a ref so a long-lived effect can call it (the pattern `useEffectEvent` formalises, see [[react-effects]]).

### Refs to DOM nodes

Pass a ref object to a JSX element's `ref` attribute. After React commits, `ref.current` holds the real DOM node (and is set back to `null` when the element unmounts):

```tsx
function SearchBox() {
  const inputRef = useRef<HTMLInputElement>(null);   // starts as null
  return (
    <>
      <input ref={inputRef} />
      <button onClick={() => inputRef.current?.focus()}>Focus</button>
    </>
  );
}
```

React sets `ref.current` during the commit phase, so it is `null` during the first render and populated by the time effects and handlers run. That is why access belongs in handlers and effects, and TypeScript types the ref as `HTMLInputElement | null`.

Legitimate DOM uses ("escape hatches"): focus, text selection, scrolling into view, measuring size/position (`getBoundingClientRect`), playing/pausing media, integrating a non-React library, triggering browser APIs like `showModal()`. Avoid manual DOM changes to nodes React manages (setting text, adding/removing children): React will not know about it and the next render can crash or revert it. Changing a DOM node's attribute that React does not control (e.g. `focus()`, `scrollTop`) is safe.

### Refs in lists and callback refs

You cannot call `useRef` in a loop. For many nodes, use a **callback ref**: a function passed to `ref`. React calls it with the node on mount and with `null` on unmount.

```tsx
const nodes = useRef(new Map<string, HTMLElement>());

{items.map(item => (
  <li
    key={item.id}
    ref={node => {
      if (node) nodes.current.set(item.id, node);
      return () => nodes.current.delete(item.id);   // React 19: cleanup function
    }}
  >
    {item.text}
  </li>
))}
```

**React 19** lets a callback ref return a **cleanup function**, called when the element is removed or the callback changes (instead of being called with `null`). If you return a cleanup, React no longer calls the ref with `null`. This also enables a neat pattern for observers:

```tsx
<div ref={el => {
  const ro = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
  ro.observe(el!);
  return () => ro.disconnect();
}} />
```

Note an **inline** callback ref is a new function each render, so React re-runs it each render (cleanup then setup). Stabilise with `useCallback` if that is costly.

### Passing refs to your own components

Before React 19, function components could not receive `ref` as a prop; you had to wrap them in `forwardRef`. In **React 19**, `ref` is a regular prop for function components:

```tsx
// React 19
function TextInput({ ref, ...props }: React.ComponentProps<"input">) {
  return <input ref={ref} {...props} />;
}
<TextInput ref={myRef} placeholder="Name" />
```

`forwardRef` still works in 19 but is deprecated and a codemod can remove it; React 18 and earlier still need it. Class components never receive `ref` as a prop (it gives the instance).

### Exposing a limited API: useImperativeHandle

By default, a parent holding a ref gets the raw DOM node, which exposes everything. `useImperativeHandle` lets a component expose a **curated object** instead:

```tsx
type FancyInputHandle = { focus(): void; clear(): void };

function FancyInput({ ref }: { ref: React.Ref<FancyInputHandle> }) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focus: () => inner.current?.focus(),
    clear: () => { if (inner.current) inner.current.value = ""; },
  }), []);
  return <input ref={inner} />;
}
```

Use sparingly; prefer props and state (declarative) over imperative handles. Typical valid uses: `focus()`, `scrollTo()`, `play()`, `reset()` on a reusable widget library component.

### Refs and timing

```mermaid
sequenceDiagram
  participant R as React
  participant D as DOM
  participant Ref as ref.current
  R->>R: render (ref.current is null)
  R->>D: commit creates node
  R->>Ref: set ref.current = node
  R->>R: layout effects, paint, effects (ref available)
  Note over R,Ref: element removed
  R->>Ref: ref.current = null (or run cleanup)
```

Two practical consequences. First, `flushSync` is needed if you update state and must access the resulting DOM synchronously in the same handler (for example scrolling to a just-added list item); otherwise `ref.current` still shows the old DOM because state updates are batched ([[react-state]]). Second, a state change that renders an element conditionally means the ref is `null` until the next commit.

### Choosing between state, ref and effect

```mermaid
flowchart TD
  A["Value to remember"] --> B{"Shown on screen?"}
  B -->|yes| S["useState"]
  B -->|no| C{"A DOM node?"}
  C -->|yes| D["ref + ref attribute"]
  C -->|no| E{"Must survive re-render without causing one?"}
  E -->|yes| F["useRef"]
  E -->|no| G["Plain local variable"]
```

## Example

### 1. Stopwatch with an interval ID in a ref

```tsx
function Stopwatch() {
  const [elapsed, setElapsed] = useState(0);        // displayed: state
  const timer = useRef<number | null>(null);        // not displayed: ref

  function start() {
    if (timer.current !== null) return;             // already running
    const startedAt = Date.now() - elapsed;
    timer.current = window.setInterval(() => setElapsed(Date.now() - startedAt), 50);
  }
  function stop() {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }
  useEffect(() => stop, []);                        // cleanup on unmount

  return (<><p>{(elapsed / 1000).toFixed(2)} s</p><button onClick={start}>Start</button><button onClick={stop}>Stop</button></>);
}
```

### 2. Previous value hook

```tsx
function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => { ref.current = value; });        // runs after render; ref lags one render behind
  return ref.current;                               // reads the value from the previous render
}
```

Reading `ref.current` during render here is a conscious trade-off documented in the React docs as discouraged; for most cases storing previous state in `useState` is the purist approach.

### 3. Focus after conditional render, and scroll to bottom

```tsx
function Chat() {
  const [messages, setMessages] = useState<string[]>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function send(text: string) {
    flushSync(() => setMessages(m => [...m, text]));        // commit DOM now
    listRef.current?.lastElementChild?.scrollIntoView({ behavior: "smooth" });
    inputRef.current?.focus();
  }
  return (
    <>
      <ul ref={listRef}>{messages.map((m, i) => <li key={i}>{m}</li>)}</ul>
      <input ref={inputRef} onKeyDown={e => { if (e.key === "Enter") { send(e.currentTarget.value); e.currentTarget.value = ""; } }} />
    </>
  );
}
```

(`flushSync` comes from `react-dom`; index keys are acceptable here only because messages are append-only.)

### Comparison: ref callbacks versus ref objects

| | Ref object (`useRef`) | Callback ref |
| --- | --- | --- |
| Many dynamic nodes | Awkward (needs a Map) | Natural |
| Run code when node attaches | Needs an effect | Directly in callback |
| Cleanup | Effect cleanup | Return a function (React 19) |
| Identity | Stable | New each render unless memoised |

## Pitfalls

- **Reading or writing `ref.current` during render** (other than lazy init). Output becomes unpredictable and StrictMode/concurrent rendering will reveal it.
- **Using a ref when you need the UI to update.** If the screen should change, use state.
- **Mutating DOM nodes that React manages** (`el.innerHTML = ...`, removing children). Use state; keep refs for focus, measuring, scrolling and third-party widgets.
- **Accessing `ref.current` before commit**: it is `null` in the first render and for conditionally rendered elements; always null-check.
- **`useRef` in a loop or callback**: breaks the rules of hooks. Use callback refs or a Map.
- **Forgetting React 18 needs `forwardRef`**: in older versions a `ref` prop on your component silently does not arrive (a warning is logged).
- **Using a ref to dodge effect dependencies** without understanding why; prefer `useEffectEvent` (19.2+) or restructure.
- **Assuming refs trigger effects**: putting `ref.current` in a dependency array does nothing useful because mutation does not re-render.

> **Note:** TypeScript with React 19 types: `useRef` requires an initial argument (`useRef<HTMLDivElement>(null)`), and `RefObject<T>` has a mutable `current`. For DOM refs initialise with `null`.

## Revision questions

<details>
<summary>How does useRef differ from useState?</summary>

`useRef` returns a stable object whose `current` can be mutated without causing a re-render, so it is for values not displayed on screen. `useState` triggers a re-render when updated and its value is a snapshot treated as immutable. Both persist across renders.

</details>

<details>
<summary>When is `ref.current` populated for a DOM ref, and why does that matter?</summary>

React assigns it during the commit phase, after the DOM node exists, and resets it to `null` on unmount. It is `null` during the first render, so you must access it in event handlers or effects and null-check it.

</details>

<details>
<summary>What changed about passing refs to function components in React 19?</summary>

`ref` is now an ordinary prop for function components, so you can destructure `{ ref }` and pass it to a child element; `forwardRef` is no longer required (it is deprecated but still supported). Callback refs can also return a cleanup function. React 18 and earlier still need `forwardRef`.

</details>

<details>
<summary>Why would you use useImperativeHandle?</summary>

To expose a limited, intentional API (like `focus()` or `reset()`) from a component through its ref rather than leaking the entire DOM node or internal state. It keeps encapsulation but is an escape hatch; prefer declarative props when possible.

</details>

<details>
<summary>Why shouldn't you read or write ref.current during rendering?</summary>

Rendering must be pure and repeatable; React can render a component multiple times or discard renders. A ref is mutable external state, so reading it during render makes output depend on hidden mutable data, and writing it is a side effect. Do it in handlers and effects.

</details>

<details>
<summary>How do you manage refs for a list of items of unknown length?</summary>

You cannot call hooks in a loop, so use a single ref that holds a `Map` of id to node and a callback ref on each item that adds the node on mount and removes it on unmount (returning a cleanup in React 19, or handling `null` in older versions).

</details>

## Related

- [[react-effects]] for when refs are safe to read and the latest-callback pattern
- [[react-state]] for choosing state versus a ref
- [[react-rendering]] for render and commit timing
- [[custom-hooks]] for hooks like `usePrevious` and `useEventListener`
- [[react-accessibility]] for focus management
- [[react-19-features]] for the other React 19 changes
- [[javascript/dom-and-events]] for the DOM APIs refs give you access to
