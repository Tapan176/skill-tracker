---
title: "Custom hooks"
summary: "The rules of hooks and why they exist, extracting reusable stateful logic into custom hooks, worked examples (useDebounce, useLocalStorage, useFetch), design guidelines and how to test hooks."
parent: null
order: 50
level: intermediate
tags: [react, hooks, custom-hooks, testing]
updated: 2026-12-08
sources:
  - https://react.dev/learn/reusing-logic-with-custom-hooks
  - https://react.dev/reference/rules/rules-of-hooks
  - https://react.dev/reference/react/useSyncExternalStore
  - https://react.dev/reference/react/useCallback
  - https://testing-library.com/docs/react-testing-library/api/#renderhook
  - https://usehooks.com/
---

## TL;DR

A **custom hook** is a function whose name starts with `use` and that calls other hooks. It lets you reuse **stateful logic** (not state itself: each call gets its own state) across components. Hooks must follow two rules: call them only at the top level of a component or another hook, and only from React functions. Good custom hooks have a clear purpose, a small stable API, correct cleanup and dependency handling, and are tested with `renderHook`.

## Core idea

### Rules of hooks

**Hooks** (`useState`, `useEffect`, `useContext`, `useRef`, `useReducer`, ...) are functions that let components use React features. Two rules apply:

1. **Only call hooks at the top level.** Not inside loops, conditions, nested functions, `try/catch`, or after an early `return`.
2. **Only call hooks from React function components or from other custom hooks.** Not from regular functions, class components or event handlers.

Why? React does not identify hooks by name. For each component instance it keeps an ordered list (a linked list on the **fiber**, see [[react-rendering]]): the first `useState` call reads slot 0, the second slot 1, and so on. If a condition changes the order of calls between renders, state is read from the wrong slot.

```tsx
function Bad({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn) {
    const [name, setName] = useState("");   // slot 0 only sometimes: breaks state alignment
  }
  const [count, setCount] = useState(0);     // slot 0 or 1 depending on loggedIn
}
```

The ESLint plugin `eslint-plugin-react-hooks` (`rules-of-hooks` and `exhaustive-deps`) catches these; keep it on as errors. The React 19.2-era plugin also ships React Compiler lint rules. The one exception to the conditional rule: the `use()` API (React 19) may be called conditionally ([[react-19-features]]).

### What a custom hook is

Start with duplicated logic in two components, for example tracking online status:

```tsx
function StatusBar() {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  return <h1>{isOnline ? "Online" : "Disconnected"}</h1>;
}
```

Extract the hook body verbatim:

```tsx
function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => { /* same as above */ }, []);
  return isOnline;
}
function StatusBar()  { return <h1>{useOnlineStatus() ? "Online" : "Disconnected"}</h1>; }
function SaveButton() { const online = useOnlineStatus(); return <button disabled={!online}>Save</button>; }
```

Key properties:

- The name **must start with `use`** followed by a capital: it tells readers and the linter that the function contains hooks.
- Custom hooks share **logic, not state**. Each component that calls `useOnlineStatus()` gets its own independent state and effect. To share state, use context or a store ([[react-context-reducer]]).
- Hooks compose: a custom hook can call other custom hooks.
- They can take arguments and return anything: a value, a tuple (`[value, setValue]` like `useState`), or an object (better when returning 3+ things, so callers pick by name).
- When reactive values (props, state) are passed in as arguments, they are reactive: the hook re-runs with the new value on the next render.

### When to extract (and when not to)

Extract when: the same state plus effect combination appears in more than one place; a component mixes unrelated concerns and a name would make the intent clearer; you want to hide an escape hatch (effect, ref, subscription) behind a declarative API; or you need to test the logic separately.

Do not extract: single-use, trivial code (`useCounter` wrapping one `useState`), or lifecycle-shaped wrappers such as `useMount(fn)` / `useUpdateEffect`, which conflict with the effect model and the linter. Prefer purpose-specific hooks (`useChatRoom(roomId)`) over generic lifecycle ones.

### Design guidelines

- **Return stable references** when callers may put them in dependency arrays or pass them to `memo` children: wrap returned functions in `useCallback` (unneeded if you use the React Compiler, see [[react-performance]]).
- **Accept options and callbacks, but do not demand stable ones.** If your hook runs an effect that calls `onChange`, store the latest callback in a ref or use `useEffectEvent` (19.2+), so a caller passing an inline arrow does not cause re-subscription ([[react-effects]]).
- **Always clean up** timers, listeners and requests in effects.
- **Be SSR-safe**: do not read `window`/`localStorage` during render in a server-rendered app. Use `useSyncExternalStore` (with a server snapshot) or read inside effects.
- **Type generically** (`useLocalStorage<T>`), avoid `any` ([[react-typescript]]).
- **Keep hooks focused** and name by what they provide (`useUser`) or do (`useDebounce`), not by implementation.
- For **external stores** (browser APIs that change: online status, media queries, `localStorage` events), prefer `useSyncExternalStore`: it is concurrent-safe and avoids tearing (parts of the UI showing different values of the same store).

```mermaid
flowchart TD
  C1["ComponentA"] --> H1["useOnlineStatus (own state)"]
  C2["ComponentB"] --> H2["useOnlineStatus (own state)"]
  H1 --> B["window online/offline events"]
  H2 --> B
```

### Testing custom hooks

Hooks can only run inside a component, so tests render one. **React Testing Library** (`@testing-library/react`, v13.1+) provides `renderHook`; wrap state updates in `act()` so React flushes updates before assertions. Fake timers handle debouncing. For hooks that need context, pass a `wrapper`. Alternatively test through a tiny test component, which also exercises how users actually use it. Pure logic extracted into plain functions (a reducer, a parser) is even easier to test with no React at all ([[react-testing]]).

## Explained simply

A custom hook is a **recipe card** you can photocopy. The recipe (logic) is the same, but each cook (component) who follows it works in their own kitchen with their own ingredients (state). Following the recipe in two kitchens does not make one shared pot of soup. The rule "call hooks in the same order every time" is the same as a recipe with numbered steps: if one cook skips step 2 on some days, the pots on the stove no longer match the steps, and step 3 stirs the wrong pot.

## Example

### 1. useDebounce

```tsx
import { useEffect, useState } from "react";

export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);               // each change cancels the pending update
  }, [value, delayMs]);
  return debounced;
}

// Usage
function Search() {
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, 400);
  useEffect(() => { if (debouncedQ) console.log("search for", debouncedQ); }, [debouncedQ]);
  return <input value={q} onChange={e => setQ(e.target.value)} />;
}
```

Typing "abc" quickly logs only `search for abc`, once, 400 ms after the last keystroke.

### 2. useLocalStorage (SSR-safe with useSyncExternalStore)

```tsx
import { useCallback, useSyncExternalStore } from "react";

export function useLocalStorage<T>(key: string, initial: T) {
  const subscribe = useCallback((cb: () => void) => {
    const handler = (e: StorageEvent) => { if (e.key === key || e.key === null) cb(); };
    window.addEventListener("storage", handler);       // other tabs
    window.addEventListener(`ls:${key}`, cb);           // same tab (custom event)
    return () => { window.removeEventListener("storage", handler); window.removeEventListener(`ls:${key}`, cb); };
  }, [key]);

  // Snapshot must be a primitive or stable reference: return the raw string
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,                                         // server snapshot
  );

  const value: T = raw === null ? initial : (JSON.parse(raw) as T);

  const setValue = useCallback((next: T | ((prev: T) => T)) => {
    const current = localStorage.getItem(key);
    const prev = current === null ? initial : (JSON.parse(current) as T);
    const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
    localStorage.setItem(key, JSON.stringify(resolved));
    window.dispatchEvent(new Event(`ls:${key}`));       // notify same-tab subscribers
  }, [key, initial]);

  return [value, setValue] as const;
}
```

Because `getSnapshot` returns the stored **string** (a stable primitive) rather than a freshly parsed object, React does not see a "new" value on every call. `initial` should itself be stable (a constant) or the callback changes each render. A simpler version using `useState` + `useEffect` is fine for client-only apps, at the cost of a flash of the default value on first paint.

### 3. useFetch with abort and states

```tsx
import { useEffect, useState } from "react";

type State<T> =
  | { status: "loading" }
  | { status: "error"; error: Error }
  | { status: "success"; data: T };

export function useFetch<T>(url: string | null): State<T> {
  const [state, setState] = useState<State<T>>({ status: "loading" });
  useEffect(() => {
    if (url === null) return;
    const controller = new AbortController();
    setState({ status: "loading" });
    fetch(url, { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<T>; })
      .then(data => setState({ status: "success", data }))
      .catch(error => { if (error.name !== "AbortError") setState({ status: "error", error }); });
    return () => controller.abort();
  }, [url]);
  return state;
}

// Usage
const state = useFetch<{ name: string }>(`/api/users/${id}`);
if (state.status === "loading") return <Spinner />;
if (state.status === "error") return <p>{state.error.message}</p>;
return <h1>{state.data.name}</h1>;
```

This is a teaching version. Production code usually uses [[data-fetching-tanstack-query]] for caching, retries, deduplication and refetching.

### 4. Testing useDebounce

```tsx
import { renderHook, act } from "@testing-library/react";
import { vi, test, expect } from "vitest";
import { useDebounce } from "./useDebounce";

test("emits the latest value only after the delay", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: "a" } });
  rerender({ v: "ab" });
  rerender({ v: "abc" });
  expect(result.current).toBe("a");                 // nothing yet
  act(() => { vi.advanceTimersByTime(300); });
  expect(result.current).toBe("abc");               // only the last value
  vi.useRealTimers();
});
```

### Comparison: sharing logic

| Approach | Shares | Typical use |
| --- | --- | --- |
| Custom hook | Logic (state per caller) | `useDebounce`, `useFetch`, `useOnlineStatus` |
| Context + hook | State between components | Auth, theme |
| Higher-order component | Logic via wrapping (legacy) | Older libraries (e.g. `connect`) |
| Render props | Logic via child function | Headless components that render for the caller |
| Plain utility function | Pure computation, no React | Formatting, parsing |

## Pitfalls

- **Conditional or looped hook calls**, including after an early return. Move the condition inside the hook, or split into components.
- **Assuming hooks share state.** Two components calling the same hook each own separate state.
- **Hooks that return a new object or function every render** and are then used as effect dependencies, causing loops. Memoise or restructure.
- **Missing cleanup** (listeners, timers, requests) leading to leaks and race conditions.
- **Naming a function `useX` without calling hooks**, or calling hooks in a function not starting with `use`. The linter and readers rely on the convention.
- **Generic lifecycle hooks** (`useMount`, `useDidUpdate`) hide dependencies and fight the linter.
- **Touching `window`/`localStorage` in render** breaking SSR and hydration ("hydration mismatch").
- **Stale closure in returned callbacks**: a returned `save` function capturing old state because dependencies are wrong.

> **Note:** A custom hook that wraps an effect should make the effect's dependencies derive from the hook's arguments. If you find yourself disabling the exhaustive-deps lint rule inside a hook, that is a design smell: redesign the API (take the latest callback via `useEffectEvent`, or accept primitive options).

## Revision questions

<details>
<summary>What are the rules of hooks and why do they exist?</summary>

Call hooks only at the top level of a component or custom hook and only from React functions. React stores hook state in a per-component ordered list indexed by call order, so the order and number of hook calls must be identical on every render; conditions, loops and early returns would shift the indexes and mix up state.

</details>

<details>
<summary>Do two components that use the same custom hook share state?</summary>

No. A custom hook shares logic, not state. Each call creates its own state, effects and refs for the calling component instance. To share state, lift it up, use context, or use an external store.

</details>

<details>
<summary>Implement useDebounce and explain how it works.</summary>

Keep a `debounced` state initialised to the value; in an effect depending on `[value, delay]`, set a `setTimeout` that updates `debounced` after the delay and return a cleanup that clears the timeout. Every change to `value` cancels the pending timer, so `debounced` only updates when the value has been stable for `delay` ms.

</details>

<details>
<summary>Why is useSyncExternalStore preferred over useState plus useEffect for subscribing to browser or external state?</summary>

It reads the store consistently during concurrent rendering, avoiding tearing (different components showing different values for the same store), supports a separate server snapshot for SSR and hydration, and handles subscribe/unsubscribe correctly. The `useEffect` version can render stale values for one frame and gives hydration mismatches.

</details>

<details>
<summary>How would you test a custom hook?</summary>

Use `renderHook` from React Testing Library, which renders a tiny host component and returns `result.current`; use `rerender` to change props and `act` for updates triggered outside React events. Use fake timers for timing-based hooks and a `wrapper` option to provide context. Where possible, move pure logic into plain functions or reducers and test those directly.

</details>

<details>
<summary>Should a custom hook return an array or an object?</summary>

An array tuple (`[value, setValue]`) is ergonomic when there are two items and callers will rename them, like `useState`. Return an object when there are more than about two values or the order is not obvious, so callers destructure by name and you can add fields without breaking them.

</details>

## Related

- [[react-effects]] for the effect rules your hooks wrap
- [[react-state]] for `useState` behaviour inside hooks
- [[react-refs]] for the latest-callback and previous-value patterns
- [[react-context-reducer]] for sharing state rather than logic
- [[react-testing]] for Testing Library and Vitest in depth
- [[data-fetching-tanstack-query]] for the production version of `useFetch`
- [[react-typescript]] for generic hook typing
- [[javascript/scope-closures-hoisting]] for why stale closures happen
