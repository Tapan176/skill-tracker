---
title: "State management: Redux Toolkit, Zustand and friends"
summary: "When React's built-in state is enough and when you need a store: Redux Toolkit (slices, thunks, RTK Query), Zustand, Jotai, Valtio, XState, Context and URL state, with a decision guide."
parent: null
order: 110
level: intermediate
tags: [react, redux, zustand, state-management]
updated: 2026-12-09
sources:
  - https://redux-toolkit.js.org/introduction/getting-started
  - https://redux-toolkit.js.org/rtk-query/overview
  - https://zustand.docs.pmnd.rs/
  - https://jotai.org/docs/introduction
  - https://jotai.org/docs/guides/migrating-to-v3
  - https://react.dev/learn/scaling-up-with-reducer-and-context
---

## TL;DR

Start with `useState`, `useReducer`, lifting state up and Context. Reach for a store only when many distant components share frequently changing state or you need devtools, middleware or persistence. Redux Toolkit (RTK 2.x) is the standard structured option, Zustand is a tiny hook-based store, Jotai uses atoms for fine-grained updates. Server data belongs in a cache (RTK Query, TanStack Query), not in a general store.

## Explained simply

### The problem, before any jargon

In React, **state** is data that, when it changes, should update what is on screen. The simplest tool, `useState`, keeps state inside one component. That covers a text box or an open/closed menu. Trouble starts when two components far apart in the page need the same data. A shopping cart is the classic case: the "Add to cart" button lives deep inside a product card, while the cart badge showing "3 items" lives in the header.

The built-in fixes are:

- **Lifting state up**: move the data to the nearest component that contains both, and pass it down as **props** (arguments to child components). Fine for neighbours, painful when the data must pass through ten layers that do not care about it.
- **Context**: React's way to make a value available to any component below a **provider** without passing it by hand. Good for things that rarely change, such as the theme or the logged-in user.

Context has one weakness: when its value changes, **every** component that reads it re-renders (React calls it again to recompute its output), even if that component only cared about a part that did not change. For a cart or other fast-changing data read by many components, that wastes work. A **state library** (a "store") fixes this, and adds tools like debugging timelines and saving to local storage.

### The picture to keep in your head

Picture a school.

- Each student's **own notebook** is local state (`useState`): nobody else needs it.
- A **noticeboard in one classroom** is lifted state: everyone in that room sees it, nobody outside does.
- The **school loudspeaker** is Context: perfect for rare announcements, but every time anyone speaks, every classroom stops and listens, even if the message was not for them.
- A **school office with labelled pigeonholes** is a **store**: one shared place holding the data, outside any single component. Each class subscribes to its own pigeonhole using a **selector** (a small function that picks the part of the data a component needs, such as `s => s.count`). When something changes, the office only notifies classes whose pigeonhole contents actually changed.

The three popular offices differ in style:

- **Redux Toolkit**: strict paperwork. You change data only by sending an **action** (a message like "item added"), and a **reducer** (a function from old state plus action to new state) applies it. This leaves a full audit trail you can replay in the debugger.
- **Zustand**: the same office with a simple suggestion box. You call a function that updates the store directly; little ceremony, no provider needed.
- **Jotai**: every fact gets its own tiny pigeonhole, an **atom**, and some pigeonholes are computed from others (a "total" atom built from "price" and "quantity").

### Step by step: one click on "Add to cart"

Take a page with five components: `Header` shows the cart count, `UserMenu` shows the user's name, `ProductCard` has the button, `CartDrawer` lists the items, and `Footer` shows the current language. Suppose the app first put everything into one Context value: `{ user, language, cartItems }`. The user clicks "Add to cart" once.

**With one big Context:**

1. The click replaces `cartItems`, which creates a new Context value object.
2. React sees the value changed and re-renders every component that reads this Context: `Header`, `UserMenu`, `ProductCard`, `CartDrawer` and `Footer`.
3. Only `Header` and `CartDrawer` show anything different. Three of five re-renders were wasted.

**With a Zustand store and selectors:**

```ts
const useCart = create<{ items: Record<string, number>; add: (id: string) => void }>()(
  (set) => ({
    items: {},
    add: (id) => set((s) => ({ items: { ...s.items, [id]: (s.items[id] ?? 0) + 1 } })),
  })
);
// Header:      const count = useCart((s) => Object.values(s.items).reduce((a, b) => a + b, 0));
// ProductCard: const add = useCart((s) => s.add);
```

1. The click calls `add("shoe-7")`. The store's `items` goes from `{}` to `{ "shoe-7": 1 }`.
2. The store runs each subscriber's selector on the new state and compares with the old result.
3. `Header`'s selector returned 0 before and returns 1 now: changed, so `Header` re-renders and shows 1.
4. `ProductCard`'s selector returns the same `add` function as before: unchanged, no re-render.
5. `CartDrawer` (selecting `items`) re-renders. `UserMenu` and `Footer` do not read the cart store at all, so nothing happens to them.

| Component | One big Context | Store with selectors |
| --- | --- | --- |
| Header | re-renders | re-renders |
| CartDrawer | re-renders | re-renders |
| ProductCard | re-renders | skipped |
| UserMenu | re-renders | skipped |
| Footer | re-renders | skipped |

With five components this hardly matters. With hundreds of list rows reading a value that changes many times a second, it is the difference between smooth and sluggish.

### The catch with selectors

The store decides "changed or not" by comparing the old and new result by reference (is it the same object?). A selector like `s => ({ a: s.a })` builds a brand-new object every time, so it always looks changed and re-renders on every update; in Zustand 5 it can even loop forever. The fixes are `useShallow` in Zustand or `createSelector` (a memoizing helper) in Redux Toolkit.

### Most "global state" is really server data

A large share of what people put in Redux is data fetched from an API: users, orders, products. That data has its own problems (loading flags, caching, refetching when stale), so it belongs in a server-data cache such as **TanStack Query** or **RTK Query**, not a general store. Other kinds have natural homes too: filters and page numbers go in the URL so links are shareable; form fields go in a form library; multi-step flows like checkout fit a state machine (XState). Once those are moved out, what is left is usually small.

### How to decide

- Fetched from a server? Use TanStack Query or RTK Query.
- Should survive a page reload or be shareable as a link? Put it in the URL.
- Used by one component, or a parent and child? Use `useState` or lift it up.
- Shared widely but changes rarely (theme, locale, current user)? Context is fine.
- Shared widely and changes often? Use Zustand, Jotai or Redux Toolkit. Redux Toolkit suits big teams that want strict conventions and time-travel debugging; Zustand and Jotai suit smaller teams that want less code.

### When you will meet this

- A React DevTools profiler showing many components re-rendering on every keystroke: often one big Context.
- A codebase with `createSlice`, `configureStore` and `useSelector`: modern Redux Toolkit.
- A file with `create(...)` from `zustand` and no provider in sight.
- Code review comments like "this belongs in TanStack Query, not the store" or "select narrowly".
- Server-rendered apps where one store defined at module level leaks data between users; those need a store per request.

## Core idea

### Kinds of state

Before picking a library, classify the state. Most apps need several tools, each for one kind.

| Kind | Example | Best home |
| --- | --- | --- |
| Local UI state | Input text, dropdown open | `useState` in the component |
| Shared UI state (nearby) | Accordion selection | Lift state to common parent |
| Shared UI state (far apart) | Theme, sidebar, cart | Context, or Zustand/Redux/Jotai |
| Server state | Users, orders | TanStack Query / RTK Query ([[data-fetching-tanstack-query]]) |
| URL state | Filters, page, tab | Query string via the router ([[react-router]]) |
| Form state | Field values, errors | React Hook Form / form actions ([[react-forms]]) |
| Finite workflow state | Checkout steps, media player | State machine (XState) |

### Why built-in tools run out

Context re-renders every consumer whenever its value changes, with no selector to say "I only care about `count`". For slow-changing data (theme, locale, current user) that is fine. For a fast-changing value used by hundreds of components it causes needless re-renders. External stores solve this with **selectors**: a component subscribes to a slice and re-renders only if that slice changes. React 18+ exposes `useSyncExternalStore` so stores can integrate safely with concurrent rendering; Redux, Zustand and Jotai all build on it. See [[react-context-reducer]] and [[react-performance]].

```mermaid
flowchart LR
  A["Component A"] -->|"select count"| S[("Store")]
  B["Component B"] -->|"select user"| S
  S -->|"count changed"| A
  S -.->|"no re-render"| B
```

### Redux Toolkit (RTK)

**Redux** is a predictable container: one **store**, state changed only by dispatching plain **actions**, processed by pure **reducers**. **Redux Toolkit** is the official, recommended way to write Redux (RTK 2.x, Redux core 5.x, React-Redux 9.x as of 2026). It removes boilerplate.

Pieces:

- **`configureStore`**: creates the store, adds `redux-thunk`, Redux DevTools and development checks for accidental mutation and non-serializable values.
- **`createSlice`**: defines state, reducers and generates action creators. Inside reducers you may "mutate" the draft because **Immer** turns it into an immutable update.
- **`createAsyncThunk`**: async logic with `pending`/`fulfilled`/`rejected` actions.
- **`createListenerMiddleware`**: run side effects in response to actions.
- **`createEntityAdapter`**: normalized `{ ids, entities }` state with CRUD helpers and selectors.
- **`createSelector`** (Reselect): memoized derived data.
- **`combineSlices`** (RTK 2): lazy-loadable slices with injection.
- **RTK Query**: data-fetching and caching built into the store.

```mermaid
flowchart LR
  UI["Component"] -->|"dispatch(action)"| MW["Middleware"]
  MW --> R["Reducers"]
  R --> ST[("Store state")]
  ST -->|"useSelector"| UI
```

#### Slice example

```ts
// store/cartSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

type Item = { id: string; qty: number };
const cartSlice = createSlice({
  name: "cart",
  initialState: { items: [] as Item[] },
  reducers: {
    added(state, action: PayloadAction<string>) {
      const found = state.items.find(i => i.id === action.payload);
      if (found) found.qty += 1;                       // looks like mutation; Immer makes it immutable
      else state.items.push({ id: action.payload, qty: 1 });
    },
    cleared: (state) => { state.items = []; },
  },
  selectors: { selectCount: (s) => s.items.reduce((n, i) => n + i.qty, 0) }, // RTK 2 slice selectors
});
export const { added, cleared } = cartSlice.actions;
export default cartSlice;

// store/index.ts
import { configureStore } from "@reduxjs/toolkit";
export const store = configureStore({ reducer: { cart: cartSlice.reducer } });
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// typed hooks
import { useDispatch, useSelector } from "react-redux";
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

#### RTK Query

RTK Query defines endpoints and generates hooks, caching by endpoint + arguments, with subscription-based reference counting, tag-based invalidation and optimistic update helpers.

```ts
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  tagTypes: ["Post"],
  endpoints: (build) => ({
    getPosts: build.query<Post[], void>({
      query: () => "posts",
      providesTags: ["Post"],
    }),
    addPost: build.mutation<Post, Partial<Post>>({
      query: (body) => ({ url: "posts", method: "POST", body }),
      invalidatesTags: ["Post"],       // refetches getPosts
    }),
  }),
});
export const { useGetPostsQuery, useAddPostMutation } = api;
// add api.reducer and api.middleware to configureStore
```

When to choose RTK Query over TanStack Query: you already use Redux and want one store and DevTools for everything, or you generate endpoints from an OpenAPI spec. Otherwise TanStack Query is framework-agnostic and has a larger feature surface.

### Zustand

**Zustand** (German for "state") is a small store (about 1 KB) with no provider. You create a hook with `create`, and components select what they need.

```ts
import { create } from "zustand";
import { persist, devtools } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";

type CartState = {
  items: Record<string, number>;
  add: (id: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  devtools(persist(
    (set) => ({
      items: {},
      add: (id) => set((s) => ({ items: { ...s.items, [id]: (s.items[id] ?? 0) + 1 } })),
      clear: () => set({ items: {} }),
    }),
    { name: "cart" }            // localStorage key
  ))
);

// usage: select narrowly
const count = useCart((s) => Object.values(s.items).reduce((a, b) => a + b, 0));
const { add, clear } = useCart(useShallow((s) => ({ add: s.add, clear: s.clear })));
```

Notes for Zustand 5: it uses React's `useSyncExternalStore`, requires React 18+, and a selector that returns a new object or array every call (`s => ({ a: s.a })`) can loop infinitely; wrap it in `useShallow`. It supports middleware (`persist`, `devtools`, `immer`, `subscribeWithSelector`), slices pattern, and use outside React via `useCart.getState()` and `.subscribe`.

### Jotai (atoms)

**Jotai** is bottom-up: state is made of small **atoms**, and derived atoms compute from others, so components re-render only for the atoms they read. Jotai 3 (2026) is ESM-only, requires React 18+ and Node 22+ tooling, and moved `atomFamily` to the `jotai-family` package and removed `loadable`.

```tsx
import { atom, useAtom, useAtomValue } from "jotai";

const priceAtom = atom(10);
const qtyAtom = atom(2);
const totalAtom = atom((get) => get(priceAtom) * get(qtyAtom)); // derived, read-only

function Total() { return <b>{useAtomValue(totalAtom)}</b>; }
function Qty() {
  const [qty, setQty] = useAtom(qtyAtom);
  return <button onClick={() => setQty(qty + 1)}>{qty}</button>;
}
```

### Other options

| Tool | Model | Use when |
| --- | --- | --- |
| Valtio | Proxy-based mutable state (`proxy`, `useSnapshot`) | You like mutating objects and want automatic tracking |
| XState / Stately | Statecharts and actors | Complex flows with explicit states and transitions |
| MobX | Observables, reactive classes | OOP style, automatic fine-grained reactivity |
| Recoil | Atoms (Meta) | Archived; avoid for new projects (Jotai is the successor path) |
| Context + useReducer | Built in | Small apps, low-frequency updates |
| URL / router state | Query string | Anything shareable or bookmarkable |
| Browser storage | localStorage, IndexedDB | Persistence (wrap in a store) |
| Signals libraries | Fine-grained reactive primitives | Niche in React; not the default model |

### Comparison and decision guide

| | Context + useReducer | Redux Toolkit | Zustand | Jotai |
| --- | --- | --- | --- | --- |
| Boilerplate | Low | Medium | Very low | Very low |
| Selectors / avoids re-renders | No (manual splitting) | Yes | Yes | Yes (per atom) |
| DevTools | React DevTools only | Excellent (time travel) | Via middleware | Via devtools package |
| Needs provider | Yes | Yes | No | Optional |
| Learning curve | Low | Medium | Low | Low-medium |
| Structure for big teams | Weak | Strong conventions | Flexible | Flexible |
| Built-in data fetching | No | RTK Query | No | `atomWithQuery` integrations |

```mermaid
flowchart TD
  Q1{"Is it server data?"} -->|"yes"| TQ["TanStack Query or RTK Query"]
  Q1 -->|"no"| Q2{"Shareable via URL?"}
  Q2 -->|"yes"| URL["Router search params"]
  Q2 -->|"no"| Q3{"Used by one component or a parent and child?"}
  Q3 -->|"yes"| LS["useState or lift up"]
  Q3 -->|"no"| Q4{"Changes often, many consumers?"}
  Q4 -->|"no"| CTX["Context"]
  Q4 -->|"yes"| STORE["Zustand, Jotai or Redux Toolkit"]
```

## Example

### The same counter in three libraries

Redux Toolkit:

```tsx
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";

const counter = createSlice({ name: "counter", initialState: { n: 0 },
  reducers: { inc: (s) => { s.n += 1; } } });
const store = configureStore({ reducer: { counter: counter.reducer } });

function Counter() {
  const n = useSelector((s: ReturnType<typeof store.getState>) => s.counter.n);
  const dispatch = useDispatch();
  return <button onClick={() => dispatch(counter.actions.inc())}>{n}</button>;
}
export const App = () => <Provider store={store}><Counter /></Provider>;
```

Zustand:

```tsx
import { create } from "zustand";
const useStore = create<{ n: number; inc: () => void }>()((set) => ({
  n: 0, inc: () => set((s) => ({ n: s.n + 1 })),
}));
export const Counter = () => {
  const n = useStore((s) => s.n);
  const inc = useStore((s) => s.inc);
  return <button onClick={inc}>{n}</button>;
};
```

Jotai:

```tsx
import { atom, useAtom } from "jotai";
const nAtom = atom(0);
export const Counter = () => {
  const [n, setN] = useAtom(nAtom);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
};
```

Each prints a button showing `0` that increments by one per click. Notice Zustand and Jotai need no provider.

### Async thunk with loading state (RTK)

```ts
export const fetchUser = createAsyncThunk("user/fetch", async (id: string, { rejectWithValue }) => {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) return rejectWithValue(`HTTP ${res.status}`);
  return (await res.json()) as User;
});

const userSlice = createSlice({
  name: "user",
  initialState: { entity: null as User | null, status: "idle" as "idle" | "loading" | "failed" },
  reducers: {},
  extraReducers: (b) => b
    .addCase(fetchUser.pending, (s) => { s.status = "loading"; })
    .addCase(fetchUser.fulfilled, (s, a) => { s.status = "idle"; s.entity = a.payload; })
    .addCase(fetchUser.rejected, (s) => { s.status = "failed"; }),
});
```

For new code, prefer RTK Query or TanStack Query for this exact case.

## Pitfalls

- Putting everything in a global store. Form drafts and open dropdowns belong locally; fetched data belongs in a server-state cache.
- Subscribing to the whole store (`useStore()` with no selector) re-renders on every change.
- Selectors that return new objects every time (`useSelector(s => ({ a: s.a }))` or Zustand without `useShallow`) cause extra renders or loops; memoize with `createSelector` or `useShallow`.
- Mutating state outside Immer-powered reducers. In Redux Toolkit mutate only the draft inside reducers; never mutate `state` elsewhere.
- Putting non-serializable values (class instances, functions, Promises) in Redux state triggers the serializability middleware warning and breaks time travel.
- Using Context for fast-changing values (mouse position, scroll) and then blaming React for slowness.
- Creating a Zustand store inside a component, so each render makes a new store; define stores at module level (or use the context pattern for SSR per-request stores).
- With SSR frameworks, module-level stores are shared between requests on the server; create a store per request to avoid leaking one user's data to another.
- Persisting sensitive data (tokens) to `localStorage` via `persist`; it is readable by any script on the page.

> **Note:** "Do I need Redux?" is usually answered by server state. Once fetched data lives in TanStack Query or RTK Query, the remaining client state is small enough that Context, Zustand or Jotai often suffices.

## Revision questions

<details>
<summary>When would you choose a state library over useState and Context?</summary>

When many distant components share state that changes often (re-render cost matters), when you need selectors, middleware, persistence, devtools or time travel, or when logic must run outside React. For low-frequency global values like theme or locale, Context is fine.

</details>

<details>
<summary>How does Redux Toolkit let you write mutating code and still keep state immutable?</summary>

`createSlice` reducers run through Immer: you modify a draft proxy and Immer produces a new immutable state with structural sharing. You must either mutate the draft or return a new value, never both.

</details>

<details>
<summary>What problem does RTK Query solve and how does cache invalidation work there?</summary>

It generates hooks and caching for API endpoints inside the Redux store. Queries declare `providesTags`, mutations declare `invalidatesTags`; when a mutation succeeds, queries whose tags match are refetched. It keeps subscription counts and removes unused data after `keepUnusedDataFor` (60 seconds by default).

</details>

<details>
<summary>Compare Zustand with Redux Toolkit and with Context.</summary>

Zustand is a provider-less store with selector subscriptions and optional middleware, with far less ceremony than Redux and none of Context's re-render-everyone behavior. Redux Toolkit adds enforced conventions, time-travel DevTools, RTK Query and a large ecosystem, which suits big teams. Context has no selectors, so all consumers re-render on any value change.

</details>

<details>
<summary>What is a selector, and why can a bad one hurt performance?</summary>

A selector is a function from store state to the slice a component needs; the component re-renders only if the selected value changes (compared by reference). A selector that creates a new object or array each call always looks changed, so the component re-renders on every store update; fix with memoized selectors (`createSelector`) or `useShallow`.

</details>

<details>
<summary>How do atoms in Jotai differ from a single store like Redux?</summary>

Jotai state is a graph of independent atoms; derived atoms compute from others and components subscribe only to the atoms they read, so updates are fine-grained without writing selectors. Redux keeps one tree and relies on selectors for granularity.

</details>

## Related

- [[react-state]] for useState and lifting state up
- [[react-context-reducer]] for Context and useReducer, the built-in baseline
- [[data-fetching-tanstack-query]] for server state, which removes most need for global stores
- [[react-performance]] for re-render diagnosis and memoization
- [[react-forms]] for form state libraries
- [[react-router]] for URL state
- [[react-typescript]] for typing stores, selectors and hooks
