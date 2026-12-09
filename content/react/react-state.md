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

## Explained simply

### The problem, before any jargon

A React component is a function that returns what the screen should look like. React calls that function again whenever it needs a fresh picture, and every call starts from scratch. So a normal variable like `let count = 0` is reset to 0 on every call, and changing it does nothing visible, because React has no idea it changed and never asks for a new picture.

Real interfaces need memory: how many times a button was clicked, what the user typed, whether a menu is open. They also need a way to say "this changed, please redraw". **State** is that memory, and the **setter** is that "please redraw" signal.

### The picture to keep in your head

Think of a meeting room with a whiteboard.

- The whiteboard holds the real numbers. React keeps this board for you, one per component on the screen. That stored value is the **state**.
- At the start of every meeting someone takes a **photograph** of the board, and everyone in the room works only from that photo. One run of your component function is a **render**, and the photo is its **snapshot**: inside one render, `count` is a fixed number that never changes.
- People in the room react to things that happen, such as a click. The function that responds is an **event handler** (`onClick`, `onChange`). It reads values from the photo of the meeting it belongs to.
- Nobody writes on the board directly. They drop a note in a tray: "set it to 1" or "add one to whatever is there". Calling the setter (`setCount`) drops a note in the tray.
- When the current handler finishes, a clerk (React) applies every note in the tray in order, in one go. This is **batching**. Then the clerk takes a new photo and starts the next meeting, which is the next render.

The analogy breaks in one place: the board is not shared by the whole app. Each component instance has its own board, so two `<Counter />` elements count separately.

### Step by step: one click, two kinds of notes

Here is the counter from the topic's example, with two buttons:

```tsx
const [count, setCount] = useState(0);

<button onClick={() => { setCount(count + 3); setCount(count + 3); }}>value form</button>
<button onClick={() => { setCount(c => c + 3); setCount(c => c + 3); }}>updater form</button>
```

`useState(0)` gives back a pair: the current value and the setter. The `0` is the **initial state**, used only on the very first render.

Click the "value form" button once, starting from 0:

1. The handler belongs to the render where `count` is 0, so `count + 3` is 3.
2. First call drops the note "set to 3" in the tray.
3. Second call computes `count + 3` again. `count` is still 0 in this photo, so it drops another "set to 3".
4. The handler ends. React applies the notes: 0 becomes 3, then 3 becomes 3.
5. One re-render. The screen shows 3, not 6.

Now click the "updater form" button once, starting from 3. A function passed to the setter is an **updater function**: a note that says "take whatever the latest value is and do this to it".

| Note in the tray | Value it receives | Value it produces |
| --- | --- | --- |
| `c => c + 3` | 3 | 6 |
| `c => c + 3` | 6 | 9 |

React runs the notes in order, feeding each one the result of the previous one. One re-render, and the screen shows 9.

The rule that comes out of this: if the new value is computed from the old one, use an updater (`prev => prev + 1`). If it is independent of the old one, a plain value is fine (`setName(e.target.value)`).

A related surprise: `setCount(5); console.log(count)` prints the old value. The setter does not change the variable in the photo you are holding; it only requests a new photo.

### Why you must replace, never edit

State can hold objects and arrays too, such as a list of todos. React decides whether something changed by checking whether you handed it a *different* value (it compares with `Object.is`, which for objects means "is it the same object in memory?").

If you edit the existing object in place (`user.age++`, `todos.push(item)`) and then call the setter with that same object, React sees the same object, concludes nothing changed, and skips the redraw. So treat state as **immutable** (never modified after creation): make a new copy with the change applied.

- Add to a list: `[...prev, item]` instead of `push`.
- Remove: `prev.filter(t => t.id !== id)` instead of `splice`.
- Change one field: `{ ...user, age: user.age + 1 }` instead of `user.age++`.

The `...` (spread) copies only the top level, so for nested data you copy each level you change.

### Sharing state between components

Sometimes two components need the same data, for example a search box and the result list below it. Neither can own it, because each component's board is private. The fix is **lifting state up**: move the state into their closest common parent. The parent passes the value down to both as props, and passes a function down to the search box so it can report changes upward. Data flows down, events flow up. This is called **one-way data flow**, and it means there is exactly one board holding the truth.

A last useful fact: React ties a component's board to its position on the screen. If you give a component a `key` and the key changes (for example `<Profile key={userId} />`), React throws the old board away and starts a fresh one.

### How to spot it

- A value shows on screen and must change when the user does something: it is state.
- A handler calls the same setter several times and the result is smaller than expected: switch to updater functions.
- You changed an object or array and the screen did not update: you mutated it instead of replacing it.
- You can compute a value from other state (a total, a filtered list, a "3 left" counter): do not store it, compute it during render.
- Two sibling components disagree about the same data: lift the state to their parent.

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
