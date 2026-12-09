---
title: "Data fetching with TanStack Query"
summary: "Server state vs client state, and how TanStack Query v5 handles queries, mutations, caching, staleness, invalidation, optimistic updates, pagination, infinite lists, prefetching and Suspense."
parent: null
order: 100
level: intermediate
tags: [react, tanstack-query, data-fetching, caching]
updated: 2026-12-08
sources:
  - https://tanstack.com/query/latest/docs/framework/react/overview
  - https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
  - https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
  - https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5
  - https://tkdodo.eu/blog/practical-react-query
---

## TL;DR

Most "state" in a web app is really **server state**: data owned by a backend, fetched asynchronously, shared by many components and able to go stale. TanStack Query (formerly React Query, v5 as of December 2026) is a cache for that data. You describe a **query** with a key and a function; it fetches, caches, de-duplicates, refetches in the background, retries and garbage-collects. **Mutations** change server data, and you keep the cache correct with **invalidation** or **optimistic updates**.

## Core idea

### Server state vs client state

| | Client state | Server state |
| --- | --- | --- |
| Owner | The browser | The backend / database |
| Examples | Modal open, selected tab, draft text | Users, products, orders |
| Synchronous? | Yes | No: loading, error, success |
| Can become outdated without you knowing? | No | Yes, anyone else can change it |
| Right tool | `useState`, `useReducer`, Zustand | TanStack Query, SWR, RTK Query, framework loaders |

Putting server data in `useState` + `useEffect` forces you to hand-write loading flags, error handling, race-condition guards, de-duplication, caching, retries and refetch on focus. TanStack Query does all of this. See [[react-effects]] for why `useEffect` fetching is fragile and [[state-management]] for client state.

### Setup

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } }, // example default
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Routes />
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
```

Create the `QueryClient` outside components (or in `useState`) so it survives re-renders. v5 requires React 18 or newer and has a single-object signature for all hooks.

### Queries

```tsx
import { useQuery } from "@tanstack/react-query";

function useTodos() {
  return useQuery({
    queryKey: ["todos", { status: "open" }], // identity of this data
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/todos?status=open", { signal }); // signal enables cancellation
      if (!res.ok) throw new Error(`HTTP ${res.status}`);               // fetch does not throw on 4xx/5xx
      return res.json() as Promise<Todo[]>;
    },
  });
}
```

Key parts:

- **Query key**: an array that uniquely identifies the data. It is hashed deterministically (object key order does not matter), so `["todos", { page: 1 }]` is one cache entry. Include every variable the function uses, like dependencies in an effect.
- **Query function**: returns a Promise; throw to signal failure.
- **Status flags (v5)**: `status` is `'pending' | 'error' | 'success'`. `fetchStatus` is `'fetching' | 'paused' | 'idle'`. They are independent: a query can be `success` and `fetching` (background refetch). `isPending` means no data yet; `isLoading` is `isFetching && isPending` (first load in flight); `isFetching` is any in-flight request.

### The cache lifecycle: stale, fresh, inactive

```mermaid
stateDiagram-v2
  [*] --> Fetching: "first useQuery"
  Fetching --> Fresh: "data arrives"
  Fresh --> Stale: "staleTime elapsed"
  Stale --> Fetching: "refetch trigger"
  Stale --> Inactive: "no observers"
  Fresh --> Inactive: "no observers"
  Inactive --> Fetching: "observer returns and stale"
  Inactive --> [*]: "gcTime elapsed"
```

Two timers matter, and confusing them is the most common beginner mistake:

- **`staleTime`** (default `0`): how long data counts as **fresh**. Fresh data is served from cache with no network request. With `0`, data is stale immediately, so every new mount triggers a background refetch (you still see cached data instantly).
- **`gcTime`** (default 5 minutes; renamed from `cacheTime` in v5): how long **unused** (inactive, no components observing) data stays in memory before garbage collection.

Automatic refetch triggers for stale queries: a new observer mounts (`refetchOnMount`), the window regains focus (`refetchOnWindowFocus`), the network reconnects (`refetchOnReconnect`), or an interval (`refetchInterval`). Failed queries retry 3 times with exponential backoff by default (on the client).

### Mutations

`useMutation` runs a side effect on the server. It does not cache by key and does not run automatically; you call `mutate`.

```tsx
const queryClient = useQueryClient();

const addTodo = useMutation({
  mutationFn: (title: string) =>
    fetch("/api/todos", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }) }).then(r => r.json() as Promise<Todo>),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["todos"] }); // mark stale + refetch active ones
  },
});

addTodo.mutate("Write notes");           // fire and forget
// await addTodo.mutateAsync("Write notes") // returns a promise
```

Lifecycle callbacks: `onMutate` (before the request), `onError`, `onSuccess`, `onSettled` (always). `mutation.isPending`, `isError`, `isSuccess` and `variables` describe state; `useMutationState` lets other components observe mutations.

### Keeping the cache correct: four strategies

1. **Invalidate and refetch**: `invalidateQueries({ queryKey })` marks matching queries stale and refetches the ones currently on screen. Matching is by prefix: `["todos"]` also matches `["todos", { status: "open" }]`. Use `exact: true` to limit it. Simple and safe; costs one extra request.
2. **Update from the mutation response**: `queryClient.setQueryData(["todo", id], updated)` writes the server's response directly into the cache. No extra request.
3. **Optimistic update via the cache**: change the cache before the server replies and roll back on error (below).
4. **Optimistic update via the UI** (v5): render `mutation.variables` while `isPending` without touching the cache. Less code, no rollback needed.

### Optimistic updates

```tsx
const toggle = useMutation({
  mutationFn: (todo: Todo) => api.patchTodo(todo.id, { done: !todo.done }),
  onMutate: async (todo) => {
    await queryClient.cancelQueries({ queryKey: ["todos"] });        // stop in-flight refetch overwriting us
    const previous = queryClient.getQueryData<Todo[]>(["todos"]);    // snapshot for rollback
    queryClient.setQueryData<Todo[]>(["todos"], (old = []) =>
      old.map(t => (t.id === todo.id ? { ...t, done: !t.done } : t)));
    return { previous };                                              // becomes `context`
  },
  onError: (_err, _todo, context) => {
    queryClient.setQueryData(["todos"], context?.previous);          // roll back
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ["todos"] }), // reconcile with the server
});
```

The UI-driven version (no cache writes):

```tsx
const { isPending, variables, mutate } = useMutation({ mutationFn: addTodoApi, onSettled: () =>
  queryClient.invalidateQueries({ queryKey: ["todos"] }) });
// in JSX:  {isPending && <li style={{ opacity: 0.5 }}>{variables}</li>}
```

Compare with React 19's `useOptimistic` in [[react-19-features]]: it is local to a component, while the cache approach updates every component showing that data.

### Query types and patterns

| Pattern | API | What it is | When to use |
| --- | --- | --- | --- |
| Basic query | `useQuery` | One cached async value | Detail pages, lists |
| Dependent query | `enabled: !!userId` | Query waits for a value | Fetch B after A |
| Parallel queries | several `useQuery`, or `useQueries` | Independent fetches | Dashboards, dynamic lists of ids |
| Paginated | `placeholderData: keepPreviousData` | Keep old page visible while next loads | Page numbers |
| Infinite | `useInfiniteQuery` with `getNextPageParam`, `initialPageParam` | Pages appended in one cache entry | "Load more", infinite scroll |
| Suspense | `useSuspenseQuery`, `useSuspenseQueries` | `data` is never undefined; suspends on load | With `<Suspense>` and error boundaries |
| Prefetch | `queryClient.prefetchQuery`, `ensureQueryData` | Fill cache before render | Hover, route loaders |
| Initial / placeholder data | `initialData`, `placeholderData` | Seed cache (persisted) or show fake data (not persisted) | List to detail transitions |
| Polling | `refetchInterval` | Timer-based refresh | Status dashboards |
| Streaming/real-time | `setQueryData` from socket/SSE | Push updates into cache | Chat, prices |
| Hydrated (SSR) | `HydrationBoundary`, `dehydrate` | Server-fetched cache sent to client | Next.js / Remix / Start |

Infinite query example:

```tsx
const q = useInfiniteQuery({
  queryKey: ["feed"],
  queryFn: ({ pageParam }) => fetch(`/api/feed?cursor=${pageParam}`).then(r => r.json()),
  initialPageParam: "start",
  getNextPageParam: (last) => last.nextCursor ?? undefined, // undefined stops paging
});
// q.data.pages is an array of pages; q.fetchNextPage(); q.hasNextPage
```

### Query key factories and `queryOptions`

Centralize keys to avoid typos and to invalidate by prefix:

```ts
import { queryOptions } from "@tanstack/react-query";

export const todoKeys = {
  all: ["todos"] as const,
  list: (filters: { status: string }) => [...todoKeys.all, "list", filters] as const,
  detail: (id: number) => [...todoKeys.all, "detail", id] as const,
};

export const todoQuery = (id: number) =>
  queryOptions({ queryKey: todoKeys.detail(id), queryFn: () => api.getTodo(id), staleTime: 60_000 });

// useQuery(todoQuery(1))   queryClient.prefetchQuery(todoQuery(1))   fully typed everywhere
```

### Errors

- `throwOnError: true` (or a function) rethrows to an Error Boundary; pair with `QueryErrorResetBoundary`.
- v5 removed `onSuccess`, `onError`, `onSettled` callbacks from `useQuery` (they remain on mutations). Use effects, the global `QueryCache` callbacks, or derive from `data` instead.
- Global handling: `new QueryClient({ queryCache: new QueryCache({ onError }) })`.
- Retry policy: `retry: (count, error) => error.status !== 404 && count < 3`.

### Comparison with alternatives

| Library | Strength | Trade-off |
| --- | --- | --- |
| TanStack Query | Framework-agnostic, rich cache controls, devtools | Another dependency; you design keys |
| SWR (Vercel) | Tiny, simple stale-while-revalidate | Fewer features (mutations, infinite are lighter) |
| RTK Query | Fits Redux Toolkit, codegen from OpenAPI | Requires Redux store |
| Apollo / urql | GraphQL normalized cache | GraphQL only |
| Router loaders (see [[react-router]]) | Fetch before render, no waterfalls | Less fine-grained caching |
| Framework fetch (Next.js) | Server-side, no client JS | See [[nextjs-data-caching]] |

## Explained simply

Imagine a librarian with a desk of recently borrowed books. When you ask for "todos", the librarian hands you the copy on the desk immediately and, if the copy looks old (stale), quietly checks the main library for a newer edition and swaps it in. The **query key** is the label on the book. **staleTime** is how long the librarian trusts the copy without checking. **gcTime** is how long a book nobody is reading stays on the desk before being put away. A **mutation** is you writing a note to the main library; afterwards you tell the librarian "the todos shelf changed" (**invalidate**), and they re-check that shelf. An **optimistic update** is crossing the item off your own list before the library confirms, and un-crossing it if they say no.

## Example

### Complete todo list with query, mutation and invalidation

```tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

type Todo = { id: number; title: string; done: boolean };

async function getTodos(): Promise<Todo[]> {
  const res = await fetch("/api/todos");
  if (!res.ok) throw new Error("Failed to load");
  return res.json();
}

export function Todos() {
  const qc = useQueryClient();
  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["todos"],
    queryFn: getTodos,
    staleTime: 10_000,
  });

  const add = useMutation({
    mutationFn: (title: string) =>
      fetch("/api/todos", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }) }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["todos"] }),
  });

  if (isPending) return <p>Loading...</p>;
  if (isError) return <p role="alert">{error.message}</p>;

  return (
    <>
      {isFetching && <small>Refreshing...</small>}
      <ul>{data.map(t => <li key={t.id}>{t.title}</li>)}</ul>
      <button onClick={() => add.mutate("New todo")} disabled={add.isPending}>Add</button>
    </>
  );
}
```

Expected behavior: first render shows "Loading...", then the list. Switching browser tabs and back after 10 seconds triggers a background refetch with the "Refreshing..." label and no spinner flash.

### Worked timing scenario (illustrative)

`staleTime: 60_000`, `gcTime: 300_000`. At t=0 you open the page: fetch. At t=30s you navigate away and back: cache is fresh, no request. At t=90s you return: data is stale, so cached data renders instantly and a background request runs. If you stay away from the page for more than 5 minutes after leaving, the entry is garbage collected and the next visit shows a loading state.

### Prefetching on hover

```tsx
<Link to={`/todos/${id}`} onMouseEnter={() => queryClient.prefetchQuery(todoQuery(id))}>
  {title}
</Link>
```

## Pitfalls

- Leaving `staleTime` at `0` and wondering why requests fire on every mount. Pick a default that fits your data (for example 30 seconds) and tune per query.
- Mixing up `staleTime` and `gcTime`. One controls refetching, the other controls memory.
- Omitting a variable from the query key. The function uses `page` but the key does not, so every page shares one cache entry and stale data appears.
- `fetch` does not reject on HTTP 4xx/5xx. Check `res.ok` and throw, or the query will be `success` with an error body.
- Copying `data` into `useState`. You lose updates and create two sources of truth. Derive values with `select` or compute during render.
- Calling `useQuery` conditionally. Use `enabled` instead; hooks must run unconditionally.
- Optimistic updates without `cancelQueries` allow an in-flight refetch to overwrite your guess.
- Storing a fresh object in a key each render is fine (keys are hashed), but putting non-serializable values (functions, class instances) in keys is not.
- Relying on `onSuccess` in `useQuery` after upgrading from v4; it was removed in v5.

> **Note:** Query data is shared and treated as immutable. Never mutate `data` in place; return new objects in `setQueryData`. TanStack Query uses **structural sharing** to keep unchanged parts referentially equal, which keeps re-renders cheap.

## Revision questions

<details>
<summary>What is the difference between server state and client state, and why use a library for the former?</summary>

Server state is owned remotely, asynchronous, shared and can go stale without you knowing. It needs caching, de-duplication, retries, background refetching and invalidation. Client state is local and synchronous. TanStack Query implements the server-state concerns so you do not hand-roll them with `useEffect`.

</details>

<details>
<summary>Explain staleTime vs gcTime.</summary>

`staleTime` (default 0) is how long fetched data is considered fresh and served without a refetch. `gcTime` (default 5 minutes) is how long data with no active observers stays in the cache before being removed. Data can be stale but still cached, which is why you see old data instantly while a refetch runs.

</details>

<details>
<summary>How do you implement an optimistic update with rollback?</summary>

In `onMutate`: cancel related queries, snapshot with `getQueryData`, write the guess with `setQueryData` and return the snapshot as context. In `onError`: restore the snapshot from context. In `onSettled`: `invalidateQueries` to sync with the server. Alternatively, render `mutation.variables` while pending and skip cache writes.

</details>

<details>
<summary>How does invalidateQueries match keys, and what does it actually do?</summary>

It matches by key prefix (use `exact: true` to restrict), marks matching queries stale and immediately refetches those that are currently being observed. Inactive ones refetch on next use.

</details>

<details>
<summary>How would you build infinite scrolling and paginated lists?</summary>

Pagination: put the page in the key and use `placeholderData: keepPreviousData` to avoid flicker. Infinite: `useInfiniteQuery` with `initialPageParam` and `getNextPageParam` (return `undefined` to stop); data is `data.pages`, load more with `fetchNextPage`, guard with `hasNextPage` and `isFetchingNextPage`.

</details>

<details>
<summary>What changed in v5 that commonly breaks v4 code?</summary>

Single-object signatures (`useQuery({ queryKey, queryFn })`), `cacheTime` became `gcTime`, `isLoading` became `isPending` for "no data yet" (new `isLoading` means pending and fetching), `keepPreviousData` became the `placeholderData: keepPreviousData` helper, `onSuccess`/`onError` removed from queries, and React 18 is required.

</details>

## Related

- [[react-effects]] for why effect-based fetching is error-prone
- [[state-management]] for client state libraries that complement a server-state cache
- [[react-19-features]] for `use`, Actions and `useOptimistic`
- [[react-router]] for loaders that can seed or replace query fetching
- [[nextjs-data-caching]] for server-side caching layers
- [[react-concurrent]] for Suspense and transitions used by `useSuspenseQuery`
- [[backend/caching]] for the HTTP and server cache layers behind your API
