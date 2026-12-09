---
title: "State and events"
summary: "How components remember things: useState, event handlers, state as a snapshot, batching and updater functions, immutable updates to objects and arrays, and lifting state up to share it."
parent: null
order: 20
level: beginner
tags: [react, state, hooks, events]
updated: 2026-12-09
sources:
  - https://react.dev/learn/state-a-components-memory
  - https://react.dev/learn/state-as-a-snapshot
  - https://react.dev/learn/queueing-a-series-of-state-updates
  - https://react.dev/learn/updating-objects-in-state
  - https://react.dev/learn/sharing-state-between-components
  - https://react.dev/reference/react/useState
---

## TL;DR

**State** is data a component remembers between renders. You read it from `useState` and change it with the setter, which asks React to re-render with the new value. State is a **snapshot**: inside one render it never changes, so calling `setCount(count + 1)` three times adds 1, not 3. Never mutate state; replace objects and arrays with new copies. When two components need the same data, move the state up to their closest common parent.

## Core idea

### Why plain variables are not enough

```tsx
function Counter() {
  let count = 0;
  return <button onClick={() => { count++; }}>{count}</button>;
}
```

This does not work for two reasons: local variables are thrown away each time the function runs again, and changing a local variable does not tell React to re-render. `useState` fixes both: it **persists** a value across renders and **triggers** a render when you update it.

```tsx
import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);      // [current value, setter]
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

`useState(0)` returns a pair: the current value and a setter function. `0` is the **initial state**, used only on the first render. React stores the value in its own memory, attached to this component's position in the tree. This is why `useState` is a **Hook**: a function starting with `use` that lets a component "hook into" React features. Hooks must be called at the top level, in the same order every render (see [[custom-hooks]]).

Each component instance has its own state. Two `<Counter />` elements count independently.

### Events

An **event handler** is a function you pass to a JSX attribute like `onClick`, `onChange`, `onSubmit`. React calls it when the user interacts. Pass the function itself, do not call it:

```tsx
<button onClick={handleClick}>OK</button>        // correct
<button onClick={handleClick()}>OK</button>      // wrong: runs during render
<button onClick={() => handleClick(id)}>OK</button> // correct: wrapper to pass args
```

Handlers receive a **synthetic event** object, a cross-browser wrapper around the native event with `target`, `preventDefault()`, `stopPropagation()`. Events **bubble** upward through the tree, so a click on a button also fires `onClick` on its parents unless you call `e.stopPropagation()`. In React 17+ handlers are attached to the root container, not `document`. Event handlers are where side effects (network calls, state changes) belong; they do not need to be pure.

### State is a snapshot

This is the concept that trips up most beginners. Each render has its own **snapshot** of props, state and handlers. When a handler runs, it sees the values from the render that created it.

```tsx
const [count, setCount] = useState(0);

function handleClick() {
  setCount(count + 1);   // count is 0 in this snapshot, so this requests 1
  setCount(count + 1);   // requests 1 again
  setCount(count + 1);   // requests 1 again
}
// After the click, count is 1 (not 3)
```

Calling the setter does not change the `count` variable in the running handler. It schedules a new render in which `useState` returns the new value. Even `setTimeout(() => alert(count), 3000)` alerts the value from the render where it was created.

```mermaid
sequenceDiagram
  participant U as User
  participant H as Handler (render 1)
  participant R as React
  U->>H: click
  H->>R: setCount(0 + 1)
  H->>R: setCount(0 + 1)
  Note over H: count is still 0 here
  R->>R: batch then re-render
  R-->>U: render 2 with count = 1
```

### Updater functions

When the next state depends on the previous state, pass a function to the setter. It is called an **updater function**. React queues it and applies it to the latest queued value:

```tsx
function handleClick() {
  setCount(c => c + 1);
  setCount(c => c + 1);
  setCount(c => c + 1);
}
// count goes 0 -> 3
```

Convention: name the parameter after the state (`c`, `prev`). Updaters must be pure (no side effects), because React in StrictMode calls them twice in development.

Rule of thumb: use an updater when the new value is computed from the old one (`prev => prev + 1`, `prev => [...prev, item]`); pass a value when it is independent (`setName(e.target.value)`).

### Batching

React **batches** state updates: it waits until all code in the current event handler finishes, then re-renders once. Since React 18, batching applies everywhere (timeouts, promises, native event handlers), not just inside React handlers. It also means you will not see intermediate UI: the three `setCount` calls above cause one render. If you need to read the DOM after an update synchronously, `flushSync` from `react-dom` exists, but it is rarely appropriate.

Each state update is processed in order: if state is `0` and you call `setCount(5)` then `setCount(n => n + 1)`, the result is `6`. `setCount(n => n + 1)` then `setCount(5)` results in `5`.

### Lazy initial state

`useState(expensive())` runs `expensive()` on every render and discards the result after the first. Pass a function (an **initializer**) so it runs once:

```tsx
const [todos, setTodos] = useState(() => loadFromStorage());  // runs on first render only
```

### Updating objects and arrays immutably

State may hold any JavaScript value, but React only notices a change when the value is **replaced** with a different one (compared using `Object.is`). If you mutate an object in place and call the setter with the same reference, React bails out and nothing re-renders. Treat state as **immutable**: build a new object or array.

| Task | Mutating (avoid) | Immutable (use) |
| --- | --- | --- |
| Add to array | `push`, `unshift` | `[...arr, x]`, `[x, ...arr]` |
| Remove | `splice`, `pop` | `arr.filter(i => i.id !== id)` |
| Replace item | `arr[i] = x` | `arr.map(i => i.id === id ? { ...i, done: true } : i)` |
| Sort / reverse | `sort()`, `reverse()` in place | `arr.toSorted()`, `[...arr].sort()` |
| Update object field | `obj.name = "x"` | `{ ...obj, name: "x" }` |
| Nested update | `obj.a.b = 1` | `{ ...obj, a: { ...obj.a, b: 1 } }` |

Spread copies are **shallow**: only the top level is new, nested objects are shared. That is fine because you also replace every level you change. For deep structures, either **flatten** your state (normalise by id) or use **Immer** (`useImmerReducer` / `produce`), which lets you write mutating-looking code that produces immutable updates.

```mermaid
flowchart LR
  S1["state v1: {user, todos}"] -->|"setState with spread"| S2["state v2: new object, same user ref, new todos"]
  S2 --> R["React compares with Object.is, sees change, re-renders"]
```

Mutating a *new* object you just created in the same render (a local copy) is fine. That is called **local mutation**.

### Structuring state

Guidelines from the React docs:

- **Group related state** that always changes together (x and y of a pointer) into one object.
- **Avoid contradictions**: `isSending` and `isSent` booleans can both be true. Use one `status: "idle" | "sending" | "sent"` variable.
- **Avoid redundant state**: if you can compute it from other state or props during render, do (`const fullName = first + " " + last`). Do not copy props into state.
- **Avoid duplicating objects**: store `selectedId`, not the selected object, so edits to the list do not leave a stale copy.
- **Avoid deep nesting**: normalise.

### Lifting state up

When two sibling components must reflect the same data, neither can own it. Move the state to their closest common parent and pass the value down as props plus a setter (or handler) down as a prop. Data flows **down** via props, events flow **up** via callbacks (**one-way data flow**).

```mermaid
flowchart TD
  P["Parent: owns query state"] -->|"query, onChange"| S["SearchBox"]
  P -->|"query"| L["ResultList"]
  S -.->|"onChange event"| P
```

Components can be **controlled** (their value comes from props, changes reported via callbacks, as in a controlled `<input value={v} onChange={...}>`) or **uncontrolled** (they hold their own state). A controlled component is easier to coordinate but needs wiring.

### State preservation and reset

React ties state to a component's **position in the tree**. Same component type at the same position keeps state across renders; a different type or a different `key` resets it.

```tsx
<Profile key={userId} userId={userId} />   // new userId => fresh state, no manual reset code
```

### Kinds of state

Not all state belongs in `useState`. Choose by who needs it and where it comes from:

- **Local component state** (`useState`, `useReducer`): UI details used by one component, such as an open dropdown. Example: `const [open, setOpen] = useState(false)`.
- **Lifted state**: owned by the nearest common parent of the components that need it (see below).
- **Derived state**: computed during render from other state or props, never stored. Example: `const total = items.reduce(...)`.
- **Shared app state via context** (`useContext`): theme, current user, rarely changing values passed deep without props. See [[react-context-reducer]].
- **External store state** (Redux, Zustand, `useSyncExternalStore`): many distant components read and update it, or it lives outside React.
- **URL state** (path, query string): anything that should survive a refresh or be linkable, such as filters and pagination. The URL is the source of truth.
- **Server state** (cached remote data via TanStack Query, SWR, framework loaders): data owned by a server, with loading, staleness and refetching concerns.
- **Form state**: uncontrolled inputs (the DOM holds the value, read on submit or via a ref) versus controlled inputs (React state holds each value); libraries and form actions help for big forms.
- **Ref values** (`useRef`): mutable data that must not trigger a render. See [[react-refs]].

| Kind | Lives in | Survives refresh | Triggers render |
| --- | --- | --- | --- |
| Local | Component | No | Yes |
| Derived | Not stored | n/a | Follows its inputs |
| Context | Provider | No | Yes, for consumers |
| External store | Outside React | Optional | Yes, for subscribers |
| URL | Address bar | Yes | Yes, via router |
| Server | Server plus client cache | Yes (server) | Yes, on cache update |
| Ref | Component instance | No | No |

Rule of thumb: start local, derive what you can, lift only when two components must agree, and reach for URL or server-state tools before a global store.

## Explained simply

Imagine a whiteboard in a meeting room. Each render is a **photograph** of the whiteboard taken at the start of a meeting. Everyone in the room (your handlers) is looking at their photograph. When someone says "add one to the number", they write a note ("add one") and put it in a tray. When the meeting ends (the handler finishes), a clerk (React) applies all the notes in the tray to the real whiteboard, takes a new photograph, and starts the next meeting from it. If everyone writes "set it to photo-number plus one", the notes are identical and the result is one more. If everyone writes "add one to whatever is on the board", the notes accumulate. That is the difference between `setCount(count + 1)` and `setCount(c => c + 1)`.

## Example

### 1. Counter showing snapshots and updaters

```tsx
import { useState } from "react";

export default function Counter() {
  const [count, setCount] = useState(0);

  return (
    <>
      <h1>{count}</h1>
      <button onClick={() => { setCount(count + 3); setCount(count + 3); }}>
        +3 (value form)   {/* click once: 0 -> 3 */}
      </button>
      <button onClick={() => { setCount(c => c + 3); setCount(c => c + 3); }}>
        +6 (updater form) {/* click once: 3 -> 9 */}
      </button>
    </>
  );
}
```

### 2. A todo list with immutable updates and lifted state

```tsx
type Todo = { id: number; text: string; done: boolean };

export default function TodoApp() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");
  const nextId = useRef(1);                      // see react-refs

  function add() {
    if (!text.trim()) return;
    setTodos(prev => [...prev, { id: nextId.current++, text, done: false }]);
    setText("");
  }
  function toggle(id: number) {
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  }
  function remove(id: number) {
    setTodos(prev => prev.filter(t => t.id !== id));
  }

  return (
    <>
      <input value={text} onChange={e => setText(e.target.value)} />
      <button onClick={add}>Add</button>
      <TodoList todos={todos} onToggle={toggle} onRemove={remove} />
      <p>{todos.filter(t => !t.done).length} left</p>   {/* derived, not stored */}
    </>
  );
}

function TodoList({ todos, onToggle, onRemove }: {
  todos: Todo[]; onToggle(id: number): void; onRemove(id: number): void;
}) {
  return (
    <ul>
      {todos.map(t => (
        <li key={t.id}>
          <label>
            <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} />
            {t.done ? <s>{t.text}</s> : t.text}
          </label>
          <button onClick={() => onRemove(t.id)}>x</button>
        </li>
      ))}
    </ul>
  );
}
```

The count of remaining items is **derived** during render; storing it in another `useState` would risk drifting out of sync.

### 3. The mutation bug

```tsx
const [user, setUser] = useState({ name: "Ada", age: 36 });
function birthday() {
  user.age++;          // mutates the existing object
  setUser(user);       // same reference: React bails out, nothing re-renders
}
// Fix:
function birthdayFixed() {
  setUser(u => ({ ...u, age: u.age + 1 }));
}
```

### Comparison: where should state live?

| Situation | Put state in |
| --- | --- |
| Used by one component only | That component |
| Two siblings need it | Closest common parent |
| Many distant components need it, changes rarely | Context ([[react-context-reducer]]) |
| Complex transitions with many actions | `useReducer` ([[react-context-reducer]]) |
| Server data (cache, refetch, invalidation) | A data-fetching library, see [[data-fetching-tanstack-query]] |
| Should survive refresh or be shareable | URL or storage, see [[react-router]] |

## Pitfalls

- **Reading state right after setting it.** `setCount(5); console.log(count)` logs the old value. Use the new value you computed, or an effect, or the next render.
- **Mutating state** (`push`, `obj.x = ...`, `sort()`) and wondering why the UI does not update, or why `React.memo` children behave strangely.
- **Using the value form when the update depends on previous state** in rapid or repeated calls; use updater functions.
- **Copying props into state** (`useState(props.value)`): the state ignores later prop changes. Either derive from props or reset with a `key`.
- **Storing derived data** (filtered lists, totals, full names) in state, producing sync bugs.
- **Setting state during render unconditionally** causes an infinite loop ("Too many re-renders"). Calling the setter from `onClick={setX(1)}` instead of `onClick={() => setX(1)}` is the classic cause.
- **Expecting object state to merge.** Unlike class `setState`, `setUser({ age: 5 })` replaces the whole object; spread the old one.
- **Putting functions in state** accidentally: `setFn(myFn)` treats `myFn` as an updater and calls it. Use `setFn(() => myFn)`.

> **Note:** Calling the setter with a value identical to the current one (`Object.is`) makes React skip re-rendering the children and effects, though React may still call your component once more before bailing out. Do not rely on render counts for correctness.

## Revision questions

<details>
<summary>Why does calling `setCount(count + 1)` three times in a row only increment by one?</summary>

State is a snapshot: within one render, `count` is a constant, so all three calls queue "set to count + 1" with the same `count`. React batches them into one render and the last queued value wins. Use `setCount(c => c + 1)` so each update receives the latest queued value.

</details>

<details>
<summary>What is batching, and what changed in React 18?</summary>

Batching groups multiple state updates into a single re-render. Before React 18 it happened only inside React event handlers; in React 18 with `createRoot`, it applies automatically everywhere, including promises, `setTimeout` and native event handlers.

</details>

<details>
<summary>Why must you not mutate state directly?</summary>

React detects changes by comparing references with `Object.is`. Mutating in place keeps the same reference, so React may skip the re-render, and previous snapshots, memoised children and effects dependent on identity break. Always create a new object or array with spread, `map`, `filter` and similar.

</details>

<details>
<summary>What does "lifting state up" mean and when do you do it?</summary>

When multiple components need to reflect or change the same data, you move the state to their closest common ancestor and pass the value down as props and change handlers down as callbacks. It keeps a single source of truth and follows one-way data flow.

</details>

<details>
<summary>How do you reset a component's state when a prop like `userId` changes?</summary>

Give the component a `key` equal to that prop: `<Profile key={userId} />`. When the key changes React unmounts the old instance and mounts a new one, discarding its state. This is usually better than syncing state in an effect.

</details>

<details>
<summary>What is the difference between `useState(fn())` and `useState(fn)`?</summary>

`useState(fn())` calls `fn` on every render and only the first result is used, which wastes work. `useState(fn)` passes an initializer that React calls only on the first render. Use the second form for expensive initial values such as parsing storage.

</details>

## Related

- [[react-fundamentals]] for components, props and keys
- [[react-rendering]] for what happens after you call a setter
- [[react-context-reducer]] when state logic or sharing grows
- [[react-effects]] for synchronising state with the outside world
- [[react-forms]] for controlled inputs in depth
- [[custom-hooks]] for reusing stateful logic
- [[javascript/objects-arrays-es]] for spread, destructuring and immutable array methods
