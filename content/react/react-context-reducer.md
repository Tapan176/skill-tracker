---
title: "Context and useReducer"
summary: "Sharing data without prop drilling using createContext and useContext, organising complex state with the reducer pattern, combining them into a store-like pair of contexts, and avoiding context re-render pitfalls."
parent: null
order: 40
level: intermediate
tags: [react, context, usereducer, state-management]
updated: 2026-12-09
sources:
  - https://react.dev/learn/passing-data-deeply-with-context
  - https://react.dev/learn/extracting-state-logic-into-a-reducer
  - https://react.dev/learn/scaling-up-with-reducer-and-context
  - https://react.dev/reference/react/createContext
  - https://react.dev/reference/react/useReducer
  - https://react.dev/blog/2024/12/05/react-19
---

## TL;DR

**Context** lets a component provide a value to its whole subtree so any descendant can read it with `useContext` (or `use`) without passing props through every layer. **`useReducer`** moves state update logic into a pure function `(state, action) => newState`, making complex transitions explicit and testable. Together, with separate contexts for state and `dispatch`, they give a small built-in store. Context is not a performance-optimised state manager: every consumer re-renders when the value changes.

## Explained simply

### The problem, before any jargon

In React, data normally flows down through **props**: a parent component passes values to its children as arguments. That is clear and predictable, until a value is needed far down the tree. Suppose the top-level `App` knows the current theme (light or dark), and a button five levels deep needs it. Every component in between must accept `theme` and pass it on, though none of them uses it. That chain is called **prop drilling**. It makes code noisy, and every new deep consumer means editing all the layers above it.

A second problem appears inside a single component. A shopping cart or todo list starts with one `useState`, then grows to five, and each click handler updates three of them in slightly different ways. The rules for "what happens when the user does X" end up scattered across many handlers.

**Context** solves the first problem. **`useReducer`** solves the second. Combined, they give you a small, built-in store for state shared across part of your app.

### The picture to keep in your head

Picture an office building.

- **Prop drilling** is a memo from the CEO handed down through every floor manager until it reaches the intern who needs it.
- **Context** is the building's announcement system. You create a channel with **`createContext`**. A **provider** (in React 19, `<ThemeContext value={theme}>`) broadcasts a value to everything inside it. Any component below can tune in with **`useContext(ThemeContext)`** and hear the value directly, with no managers in between. A component hears the **nearest provider above it**, so a nested provider can override the value for one floor.
- The cost: when the announcement changes, everyone tuned in to that channel stops and listens (**re-renders**: React runs that component again to redraw it), even if they only cared about part of the message. There is no way to tune in to half a channel.
- A **reducer** is a **clerk with a rulebook**. Instead of everyone editing the ledger with their own pen (many `setState` calls), people hand the clerk a form describing what happened: an **action**, such as `{ type: "added", text: "Buy milk" }`. Handing in the form is **`dispatch(action)`**. The clerk follows the rulebook, the **reducer** function `(state, action) => newState`, and produces a new ledger. The clerk never scribbles on the old ledger (that would be **mutation**); they always write a fresh copy.

The rulebook must be **pure**: the same ledger and the same form always produce the same new ledger, with no phone calls, no dice rolls and no clock-reading along the way. React may run the reducer twice in development to check this.

### Step by step: a todo list through the clerk

Take the tasks reducer from this page, which understands three kinds of form: `added`, `toggled` and `deleted`. The state is a list of tasks, starting empty.

1. **Start.** State is `[]`.
2. **The user clicks Add.** The handler calls `dispatch({ type: "added", id: 1, text: "a" })`. React calls `tasksReducer([], action)`. The `added` rule returns a new list: `[{ id: 1, text: "a", done: false }]`. Call it `s1`.
3. **React stores `s1` and re-renders** the components that read the tasks.
4. **The user clicks the task.** The handler calls `dispatch({ type: "toggled", id: 1 })`. The `toggled` rule copies the list, and for the task with id 1 makes a copy with `done` flipped. The new state `s2` is `[{ id: 1, text: "a", done: true }]`.
5. **The old state is untouched.** `s1[0].done` is still `false`. Because the reducer made copies, React can compare old and new and see something changed.
6. **A typo, `dispatch({ type: "toogled", id: 1 })`.** The reducer has no rule for it, reaches `default` and throws "Unknown action", so the mistake shows up at once instead of silently doing nothing. (With TypeScript, the typo would not even compile.)

You can run steps 2 to 5 without React at all, as plain function calls, which is why reducers are so easy to test.

### Putting the two together

The pattern the React docs recommend for shared state such as a cart, a task list or auth:

1. A **provider component** (`TasksProvider`) holds `useReducer`.
2. It broadcasts on **two channels**: one for the state (`TasksContext`), one for `dispatch` (`TasksDispatchContext`).
3. **Custom hooks** (`useTasks`, `useTasksDispatch`) read each channel and throw a clear error if no provider is above, instead of quietly returning an empty default.

Why two channels? `dispatch` never changes from one render to the next. An "Add" button that only sends forms listens to the dispatch channel only, so it does not re-render every time the task list changes. The list itself listens to the state channel.

### Why context can be slow, and how to avoid it

React compares the old and new provider value with `Object.is`, which for objects means "is this the very same object?". Writing `value={{ user, setUser }}` builds a brand-new object every time the provider renders, so every listener re-renders even when `user` did not change. Fixes: wrap the object in `useMemo`, keep the provider's own re-renders rare, or split one big context into several by how often each part changes. Wrapping a consumer in `React.memo` does not help: a context change reaches it anyway.

Context is a delivery system, not a high-speed store. For values that change many times a second (mouse position, each keystroke), or when many components need different slices, a store library such as Zustand or Redux Toolkit with selectors fits better. For data fetched from a server, use a library such as TanStack Query.

### When you will use this

- Theme, language, the logged-in user, feature flags: context, because many components need them and they change rarely.
- A component with many related `useState` calls and handlers that update several at once: move the logic into a reducer.
- State shared across a section of the app, like a cart or a wizard: reducer plus two contexts plus custom hooks.
- Only two levels of drilling: try passing the deep component as `children` (composition) before reaching for context.
- In Next.js: providers need `"use client"`, because Server Components cannot use context.

## Core idea

### Prop drilling

**Prop drilling** is passing a prop through many intermediate components that do not use it, just to reach a deep one. Before reaching for context, try:

1. **Composition**: render the deep component high up and pass it down as `children` or a slot prop. The intermediates never see the data.
2. **Moving state** closer to where it is used.

Context fits data that many components at different depths need, and that changes rarely: current user, theme, locale, router location, feature flags.

### Context in three steps

```tsx
import { createContext, useContext, useState } from "react";

// 1. Create it, with a default (used only when there is no provider above)
const ThemeContext = createContext<"light" | "dark">("light");

// 2. Provide a value
function App() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  return (
    <ThemeContext value={theme}>        {/* React 19: Context is the provider */}
      <Page />
      <button onClick={() => setTheme(t => (t === "dark" ? "light" : "dark"))}>Toggle</button>
    </ThemeContext>
  );
}

// 3. Consume anywhere below
function Button() {
  const theme = useContext(ThemeContext);
  return <button className={`btn-${theme}`}>Click</button>;
}
```

- In **React 19** you render `<ThemeContext value={...}>` directly. In React 18 and earlier you must write `<ThemeContext.Provider value={...}>`; `.Provider` still works in 19 and is expected to be deprecated.
- React 19 also adds `use(ThemeContext)`, which reads context like `useContext` but may be called conditionally or after an early return (see [[react-19-features]]).
- A consumer reads the value from the **nearest provider above it**. Providers can be nested to override values for a subtree (a dark sidebar in a light page).
- The **default value** only applies when no provider exists above. It is common to use `null` as default and have a custom hook throw if it is missing (see Example).

### How context updates work, and its main cost

When a provider's `value` changes (compared by `Object.is`), React re-renders **every component that consumes that context**, skipping any `React.memo` bailout between the provider and the consumer. Components that do not call `useContext` for it are unaffected, even when they are descendants (unless the provider's parent re-rendered them).

Pitfall: `value={{ user, setUser }}` creates a **new object every render of the provider**, so all consumers re-render whenever the provider re-renders, even when `user` is unchanged. Fix by memoising the object (`useMemo`) or, more cleanly, by structuring the provider so that it rarely re-renders: it should receive `children` from above (children elements are stable references) and own only the state.

```mermaid
flowchart TD
  P["Provider (owns state)"] --> A["Layout (does not consume)"]
  A --> B["Sidebar (consumes)"]
  A --> C["Content"]
  C --> D["Widget (consumes)"]
  P -. "value changes" .-> B
  P -. "value changes" .-> D
```

Only `Sidebar` and `Widget` re-render because of the context change.

**Split contexts** to limit re-renders: one context for rarely-changing data (user, theme) and another for frequently-changing data; or separate state and dispatch (below). React has no built-in selector (a consumer cannot subscribe to a slice of a context value). If you need fine-grained subscriptions, use an external store such as Zustand, Redux Toolkit, or Jotai ([[state-management]]), or `useSyncExternalStore`.

### useReducer and the reducer pattern

As a component's `useState` calls multiply and handlers start doing several related updates, logic becomes scattered. A **reducer** collects all updates in one function:

```tsx
const [state, dispatch] = useReducer(reducer, initialState);
```

- **State**: the current value.
- **Action**: a plain object describing *what happened* (`{ type: "added", text: "Buy milk" }`), not how to update. Name actions after the user event, not the setter.
- **`dispatch(action)`**: the function you call to send an action. Its identity is stable across renders.
- **Reducer**: `(state, action) => nextState`. It must be **pure** (no fetches, no random values, no mutation of `state`) and return a new state. The reducer runs during render (and twice in StrictMode), which is why it must be pure.

The same state flow as `useState`, but with a clear log of events. Reducers are easy to unit test because they are plain functions, and they work well with discriminated unions in TypeScript.

```mermaid
flowchart LR
  E["Event handler"] -->|"dispatch(action)"| R["reducer(state, action)"]
  R -->|"new state"| S["React stores state, re-renders"]
  S --> UI["UI reads state"]
```

| | `useState` | `useReducer` |
| --- | --- | --- |
| Best for | Independent, simple values | Related fields, many transitions, next state depends on several fields |
| Code size | Smaller up front | More boilerplate, scales better |
| Debugging | Trace several setters | One place; log every action |
| Testability | Test the component | Test reducer in isolation |
| Passing updates down | Many setters | One stable `dispatch` |

Reducer rules: handle unknown action types by throwing (catches typos), never mutate (use spread/`map`/`filter` as in [[react-state]], or Immer's `useImmerReducer`), and keep one action per user intent.

### Combining context and reducer

For state used across a subtree (a todo list, a shopping cart, auth), the React docs recommend this pair:

1. Put `useReducer` state in a **provider component**.
2. Expose **two contexts**: one for `state`, one for `dispatch`. Components that only trigger actions (an "Add" button) consume only the dispatch context, whose value never changes, so they do not re-render when the state changes.
3. Wrap the contexts in **custom hooks** (`useTasks`, `useTasksDispatch`) for a clean API and a helpful error outside a provider.

```mermaid
flowchart TD
  TP["TasksProvider: useReducer"] --> SC["TasksContext (state)"]
  TP --> DC["TasksDispatchContext (dispatch)"]
  SC --> L["TaskList reads state"]
  DC --> B["AddTask button dispatches"]
```

### When context is not enough

Context is a transport mechanism, not a state store. Warning signs: the provider value changes many times per second (mouse position, form input), many consumers need different slices, you need middleware, persistence or devtools, or the data is **server state** (cached remote data). For those use [[data-fetching-tanstack-query]] for server state and a store library for complex client state ([[state-management]]). In Next.js, context providers need the `"use client"` directive; Server Components cannot use context ([[react-server-components]]).

## Example

### 1. A tasks store with reducer and two contexts

```tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react";

type Task = { id: number; text: string; done: boolean };
type Action =
  | { type: "added"; id: number; text: string }
  | { type: "toggled"; id: number }
  | { type: "deleted"; id: number };

function tasksReducer(tasks: Task[], action: Action): Task[] {
  switch (action.type) {
    case "added":
      return [...tasks, { id: action.id, text: action.text, done: false }];
    case "toggled":
      return tasks.map(t => (t.id === action.id ? { ...t, done: !t.done } : t));
    case "deleted":
      return tasks.filter(t => t.id !== action.id);
    default: {
      const _exhaustive: never = action;       // compile error if a case is missed
      throw new Error("Unknown action");
    }
  }
}

const TasksContext = createContext<Task[] | null>(null);
const TasksDispatchContext = createContext<Dispatch<Action> | null>(null);

export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, dispatch] = useReducer(tasksReducer, []);
  return (
    <TasksContext value={tasks}>
      <TasksDispatchContext value={dispatch}>{children}</TasksDispatchContext>
    </TasksContext>
  );
}

export function useTasks() {
  const v = useContext(TasksContext);
  if (v === null) throw new Error("useTasks must be used inside <TasksProvider>");
  return v;
}
export function useTasksDispatch() {
  const v = useContext(TasksDispatchContext);
  if (v === null) throw new Error("useTasksDispatch must be used inside <TasksProvider>");
  return v;
}
```

Usage:

```tsx
let nextId = 1;
function AddTask() {
  const dispatch = useTasksDispatch();       // never changes: this component does not re-render on task changes
  return <button onClick={() => dispatch({ type: "added", id: nextId++, text: "Write notes" })}>Add</button>;
}
function TaskList() {
  const tasks = useTasks();
  const dispatch = useTasksDispatch();
  return <ul>{tasks.map(t => (
    <li key={t.id} onClick={() => dispatch({ type: "toggled", id: t.id })}>{t.done ? <s>{t.text}</s> : t.text}</li>
  ))}</ul>;
}
```

(IDs generated with a module counter are fine for a demo; production IDs should come from `crypto.randomUUID()` or the server.)

### 2. Testing the reducer without React

```ts
import { tasksReducer } from "./tasks";
const s1 = tasksReducer([], { type: "added", id: 1, text: "a" });
// s1 = [{ id: 1, text: "a", done: false }]
const s2 = tasksReducer(s1, { type: "toggled", id: 1 });
// s2[0].done === true, and s1[0].done is still false (no mutation)
```

### 3. Stabilising a context value

```tsx
function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo(() => ({ user, setUser }), [user]);   // new object only when user changes
  return <AuthContext value={value}>{children}</AuthContext>;
}
```

With the React Compiler this memoisation is automatic in most cases ([[react-performance]]).

### Comparison: ways to share state

| Option | Good for | Re-render granularity | Boilerplate |
| --- | --- | --- | --- |
| Props / lifting up | Nearby components | Precise | Low |
| Composition (children) | Avoiding drilling | Precise | Low |
| Context (+ reducer) | Theme, auth, locale, moderate app state | All consumers | Low-medium |
| Zustand / Jotai / Redux Toolkit | Frequent updates, selectors, devtools | Per selector | Medium |
| TanStack Query | Server state | Per query | Low |
| URL / router | Shareable state (filters, tabs) | Per route param | Low |

## Pitfalls

- **Inline object as provider value** (`value={{ a, b }}`) re-renders all consumers on each provider render. Memoise, or keep the provider low-churn.
- **One giant context** that holds everything: any change re-renders every consumer. Split by update frequency and by domain.
- **Putting fast-changing data in context** (pointer position, text input per keystroke) leads to app-wide re-renders; keep it local or use a store.
- **Mutating state in the reducer** (`state.push(...)`, `state.count++`). It may appear to work and then fail under StrictMode or with memoisation.
- **Side effects in a reducer** (fetch, `Date.now()`, `Math.random()`). Generate IDs and timestamps in the event handler and put them in the action.
- **Missing provider** returning a silently wrong default. Use `null` default plus a throwing hook.
- **Expecting `React.memo` to block context updates.** It does not; a memoised consumer still re-renders when the context value it reads changes.
- **Using context in Server Components.** It is a client feature; mark the provider as a Client Component and pass server-rendered `children` through it.

> **Note:** `dispatch` and `setState` functions have stable identity, so they never need to appear as dependencies in `useEffect` (the linter knows this when they come directly from the hook). If you pass `dispatch` through context, the consumer's linter cannot know it is stable; this is one reason to wrap it in a custom hook.

## Revision questions

<details>
<summary>What problem does Context solve and what is its main limitation?</summary>

It avoids prop drilling by making a value available to any descendant without passing it through intermediate components. Its main limitation is that when the provider's value changes, every component consuming that context re-renders, and there is no built-in way to subscribe to only a part of the value; it is not designed as a high-frequency state manager.

</details>

<details>
<summary>When would you choose useReducer over useState?</summary>

When state is an object with several related fields, when the next state depends on multiple fields, when many different events update the same state, or when you want update logic testable in isolation and a clear log of actions. For one or two independent values `useState` is simpler.

</details>

<details>
<summary>Why must a reducer be pure, and what does that rule out?</summary>

React calls reducers during render and may call them twice (StrictMode) or replay them, so the same state and action must always produce the same result with no side effects. It rules out mutating the previous state, network calls, reading time or random numbers, and writing to external variables. Generate IDs and timestamps outside, in the handler.

</details>

<details>
<summary>Why do people split state and dispatch into two contexts?</summary>

`dispatch` has a stable identity, so a context holding only `dispatch` never changes. Components that merely send actions then do not re-render when state changes, while components that read the state subscribe to the state context only.

</details>

<details>
<summary>A consumer of your context re-renders on every keystroke elsewhere in the app. Why, and how do you fix it?</summary>

Likely the provider's parent re-renders and the provider passes a fresh object (`value={{...}}`) each time, or the context holds fast-changing data. Fixes: memoise the value, move the provider so it does not re-render with unrelated state, split the context, or move volatile data into a store with selectors.

</details>

<details>
<summary>What changed about Context in React 19?</summary>

You can render `<MyContext value={...}>` directly instead of `<MyContext.Provider>`, and the `use(MyContext)` API can read context conditionally (including after early returns), unlike `useContext`. `Context.Provider` still works.

</details>

## Related

- [[react-state]] for `useState`, lifting state and immutable updates
- [[react-fundamentals]] for composition as the first answer to prop drilling
- [[custom-hooks]] for wrapping `useContext` and reducers in clean APIs
- [[react-performance]] for memoisation and the React Compiler
- [[state-management]] for Zustand, Redux Toolkit and Jotai
- [[react-server-components]] for context and the server/client boundary
- [[react-typescript]] for typing contexts and discriminated-union actions
