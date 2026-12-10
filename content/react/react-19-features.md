---
title: "React 19 features"
summary: "What React 19 added and removed: Actions, useActionState, useOptimistic, useFormStatus, the use() API, ref as a prop, document metadata and resource hints, plus what 19.2 added and what broke since 18."
parent: null
order: 90
level: intermediate
tags: [react, react-19, actions, forms]
updated: 2026-12-09
sources:
  - https://react.dev/blog/2024/12/05/react-19
  - https://react.dev/blog/2024/04/25/react-19-upgrade-guide
  - https://react.dev/blog/2025/10/01/react-19-2
  - https://react.dev/reference/react/use
  - https://react.dev/reference/react/useActionState
  - https://react.dev/reference/react/useOptimistic
---

## TL;DR

React 19 (stable December 2024) makes async work and forms first-class. An **Action** is an async function passed to a transition or a form's `action` prop; React tracks pending state, errors, optimistic updates and form resets for you. New hooks (`useActionState`, `useOptimistic`, `useFormStatus`, `use`) and conveniences (`ref` as a prop, document metadata tags, `<Context>` as a provider) remove a lot of boilerplate. Several old APIs were removed, so upgrading from 18 needs a checklist. As of December 2026 the current line is 19.x (19.2 added `<Activity>` and `useEffectEvent`).

## Explained simply

### The problem, before any jargon

Almost every app has forms that send something to a server: rename your profile, post a comment, press "like". Each of those needs the same chores around the actual request. While it is in flight, disable the button and show "Saving...". If it fails, show an error. If two clicks happen quickly, make sure the older response does not overwrite the newer one. Ideally, show the result immediately and undo it if the server says no.

In React 18 you wrote all of that by hand, with a separate piece of state for "pending", another for "error", and code that had to reset them correctly in every branch. It was easy to forget a reset and leave a button disabled forever. React 19 (stable since December 2024; the current line as of December 2026 is 19.x, with 19.2 the latest feature release) makes this pattern built in. You hand React the async function, and React keeps track of the chores.

### The picture to keep in your head

Think of a restaurant with a ticket system.

- In React 18 you were the waiter doing everything: walking the order to the kitchen, remembering the kitchen is busy, handling refusals, clearing the table.
- In React 19 you hand over a **ticket**. That ticket is an **Action**: by convention, any async function you pass to a transition (`startTransition`) or to a form's `action` prop. React runs it and handles the rest.
- The "order in progress" light is the **pending** flag. React keeps it on from the moment the Action starts until the final result is shown.
- Putting a pretend plate on the table right away, then swapping in the real one when it arrives, is an **optimistic update**, provided by the `useOptimistic` hook. If the kitchen refuses, the pretend plate disappears automatically.
- A refused order goes to the manager, which is the nearest **Error Boundary** (a component that catches errors thrown below it and shows a fallback).
- The receipt that records what happened last time is the **action state**, managed by `useActionState`: whatever your Action returns becomes the new state, and the previous state is passed into the next call.
- Any staff member at the table can see whether the order light is on. That is `useFormStatus`: a child component inside a `<form>` can read whether the form is submitting, without being passed a prop.
- A waiter who says "I will wait here for the dish" while the rest of the restaurant carries on is the new `use` API: reading a **Promise** (a value that will arrive later) during render. The component **suspends**, meaning React shows the nearest `<Suspense>` fallback (such as "Loading...") until the value arrives.

### Step by step: a rename form with useActionState

The action checks the name, saves it and returns a new state:

```tsx
async function saveName(prev: State, formData: FormData): Promise<State> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Name too short" };
  await fetch("/api/name", { method: "POST", body: JSON.stringify({ name }) });
  return { error: null, saved: name };
}

const [state, formAction, isPending] = useActionState(saveName, { error: null });
// <form action={formAction}> ... <button disabled={isPending}>
```

Trace two submissions:

| Moment | What happens | `state` | `isPending` | Button shows |
| --- | --- | --- | --- | --- |
| First render | Nothing yet | `{ error: null }` | false | Save |
| Submit "A" | React builds a `FormData` and calls `saveName` | `{ error: null }` | true | Saving... |
| Action returns | Name too short | `{ error: "Name too short" }` | false | Save, with the error shown |
| Submit "Ada" | Called again; `prev` is the error state | `{ error: "Name too short" }` | true | Saving... |
| Fetch finishes | Returns the saved state | `{ error: null, saved: "Ada" }` | false | Save, "Saved Ada" shown |

You never wrote `setIsPending(true)` or `setIsPending(false)`. If two submissions are queued, `useActionState` runs them one after another, so responses cannot arrive out of order. After a successful submit, React also resets the form's uncontrolled inputs (inputs that keep their own value rather than being driven by state).

### Step by step: an optimistic like button

The button starts at `liked: false, count: 10`.

1. The user clicks. Inside `startTransition`, the code calls `setOptimistic(true)`. The screen shows "Unlike (11)" immediately.
2. `await toggle()` sends the request. While it runs, the transition is pending.
3. If it succeeds, the parent passes new real props `liked: true, count: 11`. The optimistic layer is dropped and the real values match, so nothing visibly changes.
4. If it throws, the optimistic value is discarded, the button snaps back to "Like (10)", and the error goes to the nearest Error Boundary.

A common surprise: if the real data is never refreshed after success, the optimistic value still disappears when the action ends, and the UI looks as if it reverted.

### The smaller conveniences

- **`ref` as a prop**: a **ref** is a handle to a real DOM element. Function components now receive `ref` like any other prop, so the old `forwardRef` wrapper is no longer needed. Ref callbacks may return a cleanup function.
- **`<Context value>`**: you write `<ThemeContext value="dark">` instead of `<ThemeContext.Provider value="dark">`.
- **Document metadata**: `<title>`, `<meta>` and `<link>` can be rendered inside any component; React moves (**hoists**) them into the page `<head>`.
- **19.2 additions**: `<Activity mode="hidden">` hides a part of the screen while keeping its state, and `useEffectEvent` lets an Effect read the latest values without re-running when they change.

### What breaks when upgrading from 18

Some old APIs were removed: `propTypes` checks are ignored, `defaultProps` on function components no longer applies (use default parameter values), `ReactDOM.render` is gone (use `createRoot`), and string refs and `findDOMNode` are gone. The safe path is to upgrade to 18.3 first, which prints a warning for each of these, then run the official codemods.

### How you will use this

- Pass an async function to `<form action={...}>` instead of writing an `onSubmit` with manual pending state.
- Use `useActionState` when the form needs to show the result or error of the last submit.
- Put `useFormStatus` in a child submit button; it does not see a form rendered by the same component.
- Use `useOptimistic` for likes, toggles and new list items that should appear instantly.
- Use `use(promise)` with a `<Suspense>` boundary, but create the promise outside the component body (in a server component, a cache or a router loader), or it is recreated every render and loops.
- When you see `forwardRef`, `defaultProps` or `ReactDOM.render` in a codebase, you are looking at pre-19 code.

## Core idea

### Versions at a glance

| Version | Date | Headline |
| --- | --- | --- |
| 18 | March 2022 | Concurrent rendering, automatic batching, `useTransition`, Suspense on the server |
| 19.0 | December 2024 | Actions, `use`, `useActionState`, `useOptimistic`, `ref` as prop, metadata, Server Components stable for frameworks |
| 19.1 | 2025 | Stability and Suspense improvements, owner stacks for debugging |
| 19.2 | October 2025 | `<Activity>`, `useEffectEvent`, `cacheSignal`, Performance Tracks in DevTools, partial pre-rendering APIs |

Check the React blog for anything newer than 19.2 before relying on this table for brand-new releases.

### The problem Actions solve

In React 18, a form that saves data needed hand-written state for everything around the request:

```tsx
const [name, setName] = useState("");
const [error, setError] = useState<string | null>(null);
const [isPending, setIsPending] = useState(false);

async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  setIsPending(true);
  const err = await updateName(name);
  setIsPending(false);
  if (err) { setError(err); return; }
  redirect("/profile");
}
```

You forget to reset `isPending` in some branch, requests race, and nothing is optimistic. In React 19, **by convention an async function used inside a transition is called an Action**. React then handles:

- **Pending state**: a flag that stays true from the start of the request until the final state is committed.
- **Errors**: thrown errors propagate to the nearest **Error Boundary** (a component that catches render errors), and optimistic updates roll back automatically.
- **Optimistic updates**: show the expected result immediately via `useOptimistic`.
- **Forms**: `<form action={fn}>` calls `fn(formData)` and resets uncontrolled fields when it succeeds.

### Async transitions

`useTransition` (introduced in 18) now accepts async functions:

```tsx
const [isPending, startTransition] = useTransition();

function save() {
  startTransition(async () => {
    const error = await updateName(name); // runs inside the transition
    if (error) { setError(error); return; }
    redirect("/profile");
  });
}
```

Caveat: state updates after an `await` inside `startTransition` are not automatically part of the transition. Wrap them in another `startTransition` if you want them marked as low priority.

### `<form action>` and `FormData`

React DOM lets you pass a function to `action` (and `formAction` on buttons). On submit React calls it with a `FormData` object and then resets the form's uncontrolled inputs.

```tsx
function Rename() {
  async function rename(formData: FormData) {
    "use server"; // only in a framework with Server Functions; omit for a client function
    await db.user.update({ name: String(formData.get("name")) });
  }
  return (
    <form action={rename}>
      <input name="name" />
      <button type="submit">Save</button>
    </form>
  );
}
```

If the function is a **Server Function** (marked `"use server"`), the form also works before JavaScript loads, which is called **progressive enhancement**. See [[nextjs-server-actions]] for the framework side.

### `useActionState`

`useActionState(action, initialState, permalink?)` wraps an action and returns `[state, formAction, isPending]`. The previous state is passed as the first argument to your action, and whatever the action returns becomes the next state. It replaced the Canary-era `ReactDOM.useFormState`.

```tsx
"use client";
import { useActionState } from "react";

type State = { error: string | null; saved?: string };

async function saveName(prev: State, formData: FormData): Promise<State> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Name too short" };
  await fetch("/api/name", { method: "POST", body: JSON.stringify({ name }) });
  return { error: null, saved: name };
}

export function NameForm() {
  const [state, formAction, isPending] = useActionState(saveName, { error: null });
  return (
    <form action={formAction}>
      <input name="name" />
      <button disabled={isPending}>{isPending ? "Saving..." : "Save"}</button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.saved && <p>Saved {state.saved}</p>}
    </form>
  );
}
```

Actions queued through `useActionState` run one after another (sequentially), which avoids out-of-order responses.

### `useFormStatus`

Imported from `react-dom`, it reads the status of the **parent** `<form>` from any child component, so design-system buttons need no `isPending` prop.

```tsx
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending, data, method, action } = useFormStatus();
  return <button disabled={pending}>{pending ? "Working..." : "Submit"}</button>;
}
```

It must be rendered inside a `<form>`; it will not see a form rendered by the same component.

### `useOptimistic`

`useOptimistic(state, reducer?)` returns `[optimisticState, addOptimistic]`. While an Action is pending, `optimisticState` shows your guess; when the action finishes React switches back to the real `state` (which, on success, now contains the real data; on failure, the guess disappears).

```tsx
function Todos({ todos, addTodo }: { todos: Todo[]; addTodo: (t: string) => Promise<void> }) {
  const [optimisticTodos, addOptimisticTodo] = useOptimistic(
    todos,
    (current, title: string) => [...current, { id: crypto.randomUUID(), title, sending: true }]
  );

  async function action(formData: FormData) {
    const title = String(formData.get("title"));
    addOptimisticTodo(title);  // instant UI update
    await addTodo(title);      // real request; parent updates `todos` afterwards
  }

  return (
    <form action={action}>
      <input name="title" />
      <ul>{optimisticTodos.map(t => <li key={t.id} style={{ opacity: t.sending ? 0.5 : 1 }}>{t.title}</li>)}</ul>
    </form>
  );
}
```

### The `use` API

`use(resource)` reads a **Promise** or a **Context** during render. Unlike hooks it may be called inside conditionals and loops.

- With a Promise: the component **suspends** (shows the nearest `<Suspense>` fallback) until it resolves. If it rejects, the nearest Error Boundary renders.
- With Context: like `useContext`, but callable after an early return.
- The Promise must be stable across renders. Create it in a Server Component, a cache, or a route loader, and pass it down. Creating `fetch()` inside the Client Component body makes a new promise every render and causes a loop; React warns about this.

```tsx
import { use, Suspense } from "react";

function Comments({ commentsPromise }: { commentsPromise: Promise<Comment[]> }) {
  const comments = use(commentsPromise); // suspends until resolved
  return <ul>{comments.map(c => <li key={c.id}>{c.text}</li>)}</ul>;
}

export function Post({ commentsPromise }: { commentsPromise: Promise<Comment[]> }) {
  return (
    <Suspense fallback={<p>Loading comments...</p>}>
      <Comments commentsPromise={commentsPromise} />
    </Suspense>
  );
}
```

`use` is the building block that frameworks and libraries such as TanStack Query's Suspense mode and React Router's loaders rely on.

```mermaid
flowchart TD
  A["Component renders"] --> B{"use(promise)"}
  B -->|"pending"| C["Suspend: show nearest Suspense fallback"]
  B -->|"fulfilled"| D["Continue render with value"]
  B -->|"rejected"| E["Nearest Error Boundary"]
  C -->|"promise settles"| A
```

### `ref` as a prop and cleanup functions

Function components receive `ref` as an ordinary prop, so `forwardRef` is no longer needed for new code (it still works and is expected to be deprecated later). Ref callbacks may also return a **cleanup function**, called when the element is removed, replacing the old "called with null" convention.

```tsx
function MyInput({ placeholder, ref }: { placeholder: string; ref?: React.Ref<HTMLInputElement> }) {
  return <input placeholder={placeholder} ref={ref} />;
}

<input ref={(node) => {
  const observer = new ResizeObserver(() => {});
  if (node) observer.observe(node);
  return () => observer.disconnect(); // cleanup (React 19)
}} />
```

Because an implicit return from an arrow function is now treated as cleanup, TypeScript rejects `ref={el => (instance = el)}`; use braces.

### Context as a provider and other small wins

- `<ThemeContext value="dark">` replaces `<ThemeContext.Provider value="dark">`.
- `useDeferredValue(value, initialValue)` accepts an initial value for the first render.
- Better error reporting: hydration mismatches show a diff, and errors are not logged twice. New root options `onCaughtError`, `onUncaughtError`, `onRecoverableError` let you send them to monitoring.
- Custom Elements (Web Components) are fully supported: props are set as properties when the element defines them.

### Document metadata and resource hints

You can render `<title>`, `<meta>` and `<link>` anywhere in the tree; React **hoists** them into `<head>`. Stylesheets accept `precedence` so React orders and de-duplicates them and can wait for them before revealing Suspense content. Async scripts de-duplicate too.

```tsx
function BlogPost({ post }: { post: Post }) {
  return (
    <article>
      <title>{post.title}</title>
      <meta name="description" content={post.excerpt} />
      <link rel="stylesheet" href="/post.css" precedence="default" />
      <h1>{post.title}</h1>
    </article>
  );
}
```

React DOM also exports imperative hints: `prefetchDNS`, `preconnect`, `preload`, `preinit`, plus `preloadModule` and `preinitModule`.

### Server Components and Server Functions

React 19 marks **Server Components** (components that render only on the server and ship no JS) and **Server Functions** (`"use server"` functions callable from the client) as stable for frameworks and bundlers that implement the protocol. You normally use them through Next.js or React Router's framework mode, not directly. See [[react-server-components]].

### React 19.2 additions

- **`<Activity mode="visible" | "hidden">`**: hides a subtree, keeps its state, unmounts its effects and defers its updates. Good for tab panels or pre-rendering the next screen.
- **`useEffectEvent`**: creates a function that always sees the latest props and state but is not a dependency of the Effect, fixing "I need the latest value but must not re-run the effect" problems. Only call it from inside Effects. See [[react-effects]].
- **`cacheSignal`** (Server Components): an `AbortSignal` that fires when a `cache()` entry is no longer needed.
- Performance Tracks in Chrome DevTools, and `eslint-plugin-react-hooks` v6 with a flat config recommended preset.

### What was removed or changed since 18

| Removed or changed | Replace with |
| --- | --- |
| `propTypes` checks (silently ignored) | TypeScript |
| `defaultProps` on function components | Default parameter values |
| `ReactDOM.render`, `hydrate` | `createRoot`, `hydrateRoot` |
| `unmountComponentAtNode`, `findDOMNode` | Root `.unmount()`, refs |
| String refs, legacy `contextTypes` | Callback/object refs, `createContext` |
| `react-test-renderer/shallow`, `react-dom/test-utils` `act` | React Testing Library, `act` from `react` |
| Module-pattern factory components | Normal function components |
| `useFormState` (Canary) | `useActionState` |
| Global `JSX` namespace in types | `React.JSX` |
| `useRef()` with no argument in TS | `useRef<T>(null)` or `useRef<T>(undefined)` |

The official `react-codemod` package and a `types-react-codemod` handle most of the mechanical changes. Upgrade to 18.3 first: it adds warnings for everything removed in 19.

## Example

### Optimistic like button with an Action and rollback

```tsx
"use client";
import { useOptimistic, useTransition } from "react";

export function LikeButton({ liked, count, toggle }:
  { liked: boolean; count: number; toggle: () => Promise<void> }) {
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    { liked, count },
    (cur, next: boolean) => ({ liked: next, count: cur.count + (next ? 1 : -1) })
  );

  return (
    <button
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic.liked); // instant
          await toggle();                   // if this throws, the optimistic value is discarded
        })
      }
    >
      {optimistic.liked ? "Unlike" : "Like"} ({optimistic.count})
    </button>
  );
}
```

Expected behavior: clicking flips the label and count immediately. When `toggle()` finishes and the parent passes new props, they match the guess. If `toggle()` throws, the label snaps back and the error goes to the nearest Error Boundary.

### Form with pending state in a child button

```tsx
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

function Submit() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Sending..." : "Send"}</button>;
}

export function Contact({ send }: { send: (prev: string, fd: FormData) => Promise<string> }) {
  const [message, action] = useActionState(send, "");
  return (
    <form action={action}>
      <input name="email" type="email" required />
      <Submit />
      <p aria-live="polite">{message}</p>
    </form>
  );
}
```

### Upgrade commands

```bash
npm install react@19 react-dom@19
npm install -D @types/react@19 @types/react-dom@19
npx codemod@latest react/19/migration-recipe   # official migration recipe
```

## Pitfalls

- Creating a Promise inside a Client Component and passing it to `use()` causes a new Promise each render and an infinite suspend loop. Pass promises from a Server Component, a cache or a router loader.
- `useFormStatus` returns `pending: false` if called in the same component that renders the `<form>`. Move it into a child.
- Forms reset automatically after an Action completes. If you want to keep what the user typed on a validation error, return the values from the action and use them as `defaultValue`, or use controlled inputs.
- `useOptimistic` state is derived from the real state. If you never update the real state (for example, you do not refetch or revalidate), the optimistic value disappears after the action and the UI looks like it reverted.
- After an `await` inside an async transition, `setState` calls are no longer inside the transition. Wrap them in `startTransition`.
- Removing `defaultProps` and `propTypes` silently changes behavior (defaults vanish). Search for them before upgrading.
- Third-party libraries pinned to React 18 internals (`findDOMNode`, legacy context) will break; check peer dependency ranges.
- `use` is not a data-fetching solution on its own; it only reads a promise. You still need caching, which is what TanStack Query or a framework gives you.

> **Note:** "Action" is a convention, not a separate API. Any async function you pass to `startTransition`, `<form action>`, or `useActionState` is an Action, and the benefits (pending, error, optimistic, ordering) come from the surrounding React primitive.

## Revision questions

<details>
<summary>What is an Action in React 19 and what does React do for you?</summary>

An Action is an async function used in a transition or as a form's `action`. React tracks its pending state, routes thrown errors to Error Boundaries, supports optimistic updates that roll back on failure, resets uncontrolled form fields after success and, with `useActionState`, runs queued actions sequentially.

</details>

<details>
<summary>How do useActionState, useFormStatus and useOptimistic differ?</summary>

`useActionState` wraps an action and returns its latest result state, a bound form action and a pending flag. `useFormStatus` (from `react-dom`) lets a child component read the pending status and data of its parent form. `useOptimistic` returns a temporary value layered over real state while an action is in flight and reverts automatically.

</details>

<details>
<summary>How is use() different from a hook like useContext, and what are its rules for promises?</summary>

`use` can be called conditionally and in loops. With a promise it suspends the component until it settles, throwing to an Error Boundary on rejection. The promise must be stable between renders (created on the server, cached, or from a loader); creating it in the component body each render causes a loop.

</details>

<details>
<summary>What happened to forwardRef in React 19?</summary>

Function components receive `ref` as a normal prop, so you pass it down directly. `forwardRef` still works but is no longer necessary and is slated for deprecation. Ref callbacks may return a cleanup function, so React no longer calls them with `null` on unmount.

</details>

<details>
<summary>Name five things removed in React 19 and how you would find them before upgrading.</summary>

`propTypes`, `defaultProps` on function components, `ReactDOM.render`/`hydrate`, string refs and legacy context, `findDOMNode`, `react-test-renderer/shallow`. Upgrade to 18.3 first (it logs deprecation warnings for each), run the official codemods and check library peer dependencies.

</details>

<details>
<summary>What did React 19.2 add and what problem does useEffectEvent solve?</summary>

19.2 added `<Activity>` (hide UI while preserving state), `useEffectEvent`, `cacheSignal` and DevTools Performance Tracks. `useEffectEvent` wraps logic that must read the latest props and state from inside an Effect without making them dependencies, so the Effect does not re-run when they change.

</details>

## Related

- [[react-effects]] for the Effect model that `useEffectEvent` refines
- [[react-forms]] for controlled vs uncontrolled form patterns
- [[react-concurrent]] for transitions and Suspense that Actions build on
- [[react-server-components]] for Server Components and Server Functions in depth
- [[nextjs-server-actions]] for Server Actions in Next.js
- [[react-refs]] for refs and the `ref` prop
- [[data-fetching-tanstack-query]] for caching server data that `use` alone does not provide
