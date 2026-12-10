---
title: "React performance"
summary: "Find the real bottleneck first, then fix it: state colocation, memo, useMemo, useCallback, the React Compiler, the Profiler, list virtualisation, code splitting with lazy, and transitions."
parent: null
order: 70
level: advanced
tags: [react, performance, memo, react-compiler, profiling]
updated: 2026-12-09
sources:
  - https://react.dev/learn/react-compiler
  - https://react.dev/reference/react/memo
  - https://react.dev/reference/react/useMemo
  - https://react.dev/reference/react/Profiler
  - https://react.dev/reference/react/lazy
  - https://web.dev/articles/inp
---

## TL;DR

React is usually fast enough. When it is not, the cause is nearly always **too much work per render** (an expensive calculation, thousands of DOM nodes) or **too many unnecessary re-renders** (state kept too high in the tree). Measure with the React DevTools Profiler first, then apply, in order: move state down, split components, `memo` / `useMemo` / `useCallback` where measured, virtualise long lists, split code with `lazy`, and use transitions for heavy updates. In 2026 the **React Compiler** (1.0 since October 2025) adds most memoisation automatically, so hand-written memoisation becomes the exception.

## Explained simply

### The problem, before any jargon

React apps usually feel fast with no special effort. When one does not, the symptom is easy to notice and hard to explain: typing into a search box lags behind your fingers, a long list stutters as you scroll, or the first page takes seconds to appear. The temptation is to sprinkle "optimisation" code everywhere. That often adds complexity without fixing anything, because the slow part is rarely where you guess.

Almost every React slowdown has one of three causes: React redoes far more work than the change required, one piece of work is genuinely heavy, or the browser has to download and start too much JavaScript. The skill is to measure which one you have, then apply the cheapest fix for it.

### The picture to keep in your head

Picture a restaurant kitchen where the head chef follows one simple rule.

- Each dish on the pass is a **component**: a function that takes inputs and returns what should appear on screen. Cooking a dish is a **render**: React calls the component function to get its output.
- A table's current order is **state**: data a component owns that can change. **Props** are the instructions a dish receives from the dish that contains it (its **parent**).
- The chef's rule: when a table changes its order, re-cook that table's dish *and every dish plated inside it*, just in case. That is a **re-render**, and it cascades down to all **child** components by default, even ones whose instructions did not change.
- After cooking, the chef compares each new plate with the old one and only swaps out what actually differs. That comparison means a re-render does not automatically touch the page (the **DOM**), but the cooking itself still costs time.
- A cook who keeps a finished plate warm and hands it out again if the instructions are identical is doing **memoisation**: caching a result and reusing it while the inputs are unchanged.
- Before changing anything in the kitchen, you time it with a stopwatch. In React that stopwatch is the **Profiler** in React DevTools, which shows which components rendered and how long each took.

### Step by step: a laggy search box

An app has a search box in the header and a dashboard with charts that takes about 40 ms to render. The search text is stored in the top-level `App` component:

```tsx
function App() {
  const [query, setQuery] = useState("");
  return (
    <>
      <SearchBox value={query} onChange={setQuery} />
      <Dashboard />
    </>
  );
}
```

You type "react" (5 keystrokes).

1. **Measure.** Record in the Profiler while typing. Each keystroke shows `App`, `SearchBox` and `Dashboard` rendering. `Dashboard` takes 40 ms every time, so typing 5 letters costs about 5 × 40 = 200 ms of wasted work, and each keystroke waits 40 ms before the screen can update.
2. **Ask why Dashboard rendered.** It does not use `query`. It re-rendered only because its parent, `App`, re-rendered when `query` changed.
3. **Fix the structure (free).** Move `query` into `SearchBox`, the only component that needs it. This is **state colocation**: keeping state in the lowest component that uses it. Now a keystroke re-renders only `SearchBox`. Dashboard renders: 0 per keystroke.
4. **If the state must stay high** (say `App` also needs `query` for something else), wrap the dashboard: `const Dashboard = memo(DashboardImpl)`. `memo` tells React to skip the component when its props are the same as last time. Dashboard has no props, so it is skipped.
5. **The trap.** Later someone writes `<Dashboard onRefresh={() => reload()} />`. Each render of `App` creates a brand-new arrow function, and in JavaScript two separately created functions are never equal, so `memo` sees "new props" and re-renders anyway. Back to 40 ms per keystroke. `useCallback(() => reload(), [])` keeps the same function between renders and restores the skip. `useMemo` does the same for objects and arrays.

| Version | Components rendered per keystroke | Dashboard time per keystroke |
| --- | --- | --- |
| State in App | App, SearchBox, Dashboard | 40 ms |
| State in SearchBox | SearchBox | 0 ms |
| State in App, `memo(Dashboard)` | App, SearchBox | 0 ms |
| Same, plus inline arrow prop | App, SearchBox, Dashboard | 40 ms |
| Same, with `useCallback` | App, SearchBox | 0 ms |

The lesson in the table: structure first, then memoisation, and memoisation only works when props keep the same identity.

### The React Compiler does step 5 for you

Writing `memo`, `useMemo` and `useCallback` by hand is fiddly and easy to get wrong. The **React Compiler** is a build-time tool that reads your components and inserts this caching automatically. It reached version 1.0 in October 2025, and as of December 2026 it is the usual way new projects handle memoisation. It requires components to follow the **Rules of React** (for example, never mutating props or state directly) and quietly skips code it cannot prove safe. Structure fixes like state colocation still matter, because the compiler cannot move your state for you.

### The other two causes in plain words

- **Too much on screen.** A list of 10,000 rows creates 10,000 sets of page elements, though only about 20 fit in the window. **Virtualisation** renders just the visible rows plus a few spare ones and swaps them as you scroll.
- **Too much to download.** If the first page ships the code for every screen, users wait for code they may never use. **Code splitting** with `React.lazy` and `<Suspense>` loads a piece (a chart library, a settings page) only when it is first needed.
- **One update is genuinely heavy.** Filtering 20,000 items on every keystroke takes real time no matter how clean the code is. Marking it non-urgent with `useTransition` or `useDeferredValue` lets React keep the input responsive and finish the heavy update in the background.

Responsiveness is measured in the real world by **INP** (Interaction to Next Paint): how long after a click or key press the screen visibly updates. Google counts 200 ms or less (at the 75th percentile of visits) as good.

### How to spot it

- Typing or clicking lags: record in the Profiler and look for large components rendering when they did not need to.
- Turn on "Highlight updates when components render" in DevTools: if half the page flashes on every keystroke, state is kept too high.
- A `memo` component still re-renders: look for inline objects, arrays or arrow functions in its props.
- Scrolling a long table stutters: count DOM rows; if there are thousands, virtualise.
- The first load is slow but interactions are fine: analyse the bundle and split heavy routes or widgets.

## Core idea

### What "slow" means

Two different problems are often confused:

- **Render cost**: time React spends calling your components and diffing (the **render phase**), plus committing changes to the DOM (the **commit phase**). See [[react-rendering]].
- **Responsiveness**: how quickly the page reacts to a click or key press. Google's Core Web Vital **INP** (Interaction to Next Paint) measures this; a good value is 200 ms or less at the 75th percentile.
- **Load cost**: JavaScript bundle size, network, hydration. Fixed by code splitting, server rendering ([[rendering-strategies]]) and Server Components ([[react-server-components]]).

Do not optimise before you measure. Unmeasured `useMemo` calls add code, allocation and comparison cost, and can make things slower.

### Why components re-render

A component re-renders when (1) its own state changes, (2) its parent re-renders (even if props are identical, by default), or (3) a context it reads changes. Re-rendering is not the same as DOM updating: React compares the new output with the old and only touches the DOM for differences. A re-render that produces identical output is cheap but not free, and it becomes costly when it cascades through a huge subtree or does heavy computation.

### The optimisation ladder

Start at the top. Most apps never need the bottom rungs.

```mermaid
flowchart TD
  A["Slow interaction"] --> B["Profile with DevTools"]
  B --> C{"Too many re-renders?"}
  C -- yes --> D["Colocate state, lift content up"]
  D --> E["memo + stable props, or React Compiler"]
  C -- no --> F{"Expensive render work?"}
  F -- yes --> G["useMemo, move work out, Web Worker"]
  F -- no --> H{"Too many DOM nodes?"}
  H -- yes --> I["Virtualise or paginate"]
  H -- no --> J{"Slow load?"}
  J -- yes --> K["Code split with lazy, trim bundle"]
```

### Technique 1: structure first (free optimisations)

1. **State colocation.** Keep state in the lowest component that needs it. If a search box's text is stored in `App`, every keystroke re-renders the entire app; stored in `SearchBox`, only that component re-renders.
2. **Lift content up (children as props).** A component that holds fast-changing state can receive slow parts as `children`; since `children` elements are created by the parent that did not re-render, React reuses them.

```tsx
function MouseTracker({ children }: { children: React.ReactNode }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  return (
    <div onPointerMove={(e) => setPos({ x: e.clientX, y: e.clientY })}>
      <Dot pos={pos} />
      {children /* <ExpensiveTree /> is not re-rendered on each move */}
    </div>
  );
}
```

3. **Stable keys and no needless remounting.** Changing a `key` or defining a component inside another component destroys and recreates state and DOM every render.
4. **Split context.** A context whose value changes often should not hold rarely changing data; split into several contexts (see [[react-context-reducer]]).

### Technique 2: memoisation, the family of tools

**Memoisation** means caching the result of a calculation and reusing it while inputs are unchanged. React has three manual tools plus the compiler:

| Tool | Caches | Skips | Compares |
| --- | --- | --- | --- |
| `React.memo(Component)` | Component output | The whole component render if props are equal | Props, shallowly (`Object.is` per prop) |
| `useMemo(fn, deps)` | A computed value | Recalculation | Dependency array |
| `useCallback(fn, deps)` | A function identity | Creating a new function (so memoised children are not invalidated) | Dependency array |
| `useRef` as a cache | Any mutable value | Anything, no re-render | Manual |
| React Compiler | All of the above, automatically | Redundant renders and calculations | Compiler-inserted checks |

How they work together: `memo` only helps if props are **referentially stable**. In JavaScript, `{}` !== `{}` and a function created in render is a new function each render. So a `memo`-wrapped child that receives an inline object, array or arrow function gets "new" props every time and re-renders anyway. `useMemo` / `useCallback` exist to keep those references stable.

```tsx
const Row = memo(function Row({ item, onSelect }: Props) { /* ... */ });

function List({ items }: { items: Item[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  // Stable identity: Row can skip re-render when only `selected` changes elsewhere
  const onSelect = useCallback((id: string) => setSelected(id), []);
  return items.map((i) => <Row key={i.id} item={i} onSelect={onSelect} />);
}
```

When `useMemo` is worth it: the calculation takes noticeable time (the React docs suggest checking if it takes 1 ms or more, measured with CPU throttling), or the result is passed to a memoised child or used as an effect dependency. It is **not** a semantic guarantee: React may discard cached values (for example during development or future features), so correctness must never depend on it.

### Technique 3: the React Compiler

The **React Compiler** is a build-time tool (a Babel plugin, `babel-plugin-react-compiler`) that analyses components and hooks and inserts memoisation so that values and JSX are recomputed only when their inputs change. Version 1.0 was announced as stable in October 2025. Facts to know:

- It works with React 19, and with React 17 and 18 by adding the `react-compiler-runtime` package and a `target` setting.
- It needs code that follows the **Rules of React** (pure components, no mutating props or state, hooks at top level). It skips (bails out of) code it cannot prove safe instead of breaking it. The `eslint-plugin-react-hooks` package includes compiler-powered rules that report violations.
- Opt-out for a component: put the directive `"use no memo"` at the top of the function. Opt-in mode (`compilationMode: "annotation"`) compiles only functions marked `"use memo"`.
- Setup: Vite via the Babel plugin option in `@vitejs/plugin-react`; Next.js via the `reactCompiler` option in `next.config` (check the current docs for the exact stability of the option in your Next.js version); Expo and others have built-in support.
- React DevTools shows a badge ("Memo") next to compiled components.
- It memoises more finely than humans do (even values after an early `return`, which `useMemo` cannot), so you can usually delete manual `useMemo`, `useCallback` and `memo` in new code. Keep them where you need identity guarantees for effects.

```mermaid
flowchart LR
  S["Your component source"] --> C["React Compiler (Babel plugin)"]
  C --> O["Output with cached values and JSX"]
  O --> R["Runtime: re-render, reuse cached parts"]
```

### Technique 4: profile with React DevTools

React DevTools (browser extension) has a **Profiler** tab. Workflow:

1. Build or run in development (production profiling needs the profiling build; in dev, StrictMode double renders, so absolute times are inflated).
2. Click record, perform the slow interaction, stop.
3. Read the **flamegraph** (each bar is a component; width is render time, grey means it did not render in that commit) and the **ranked chart** (slowest first).
4. Turn on "Record why each component rendered" in settings to see "props changed" or "hooks changed".
5. Also use the Chrome Performance panel for long tasks, scripting vs layout vs paint, and the programmatic `<Profiler id onRender>` component for production telemetry.

The setting "Highlight updates when components render" draws a flashing border around every component that renders, a quick visual check for runaway re-renders.

### Technique 5: virtualisation (windowing) for long lists

Rendering 10,000 rows creates 10,000 DOM nodes even though only about 20 fit on screen. **Virtualisation** renders only the visible rows plus a small buffer (the **overscan**), using absolutely positioned items inside a scroll container of full height. Libraries: **TanStack Virtual** (headless, flexible, supports dynamic row heights, horizontal and grid), **react-window** (small, fixed and variable size lists and grids), **react-virtuoso** (batteries included: grouped lists, reverse scroll for chat, infinite loading). Trade-offs: browser find-in-page does not see unrendered rows, accessibility needs `aria-rowcount` / `aria-setsize` thought, and variable-height measurement adds complexity. Alternatives that avoid it: **pagination**, **infinite scroll** with a bounded window, or CSS `content-visibility: auto`.

### Technique 6: code splitting with lazy and Suspense

**Code splitting** breaks the bundle so users download only what the current screen needs. `React.lazy` takes a function returning a dynamic `import()` and gives a component that loads on first render; wrap it in `<Suspense fallback>` (see [[react-concurrent]]).

```tsx
const Chart = lazy(() => import("./Chart"));      // Chart must be a default export

function Report() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Chart />
    </Suspense>
  );
}
```

Where to split, best value first: **routes** (each page a chunk, often automatic in frameworks, or `lazy` in React Router, see [[react-router]]), **heavy widgets** behind a click or tab (rich text editor, chart library, map, PDF viewer), **rarely used modals**. Also: analyse the bundle (`vite-bundle-visualizer`, `@next/bundle-analyzer`, `source-map-explorer`), prefer smaller libraries, import specific functions rather than whole libraries, and preload a chunk on hover or focus with `import()` called early.

### Technique 7: scheduling work with transitions

If an update is inherently heavy (filtering 20,000 items), mark it non-urgent so typing stays responsive: `useTransition` or `useDeferredValue`. React then renders the heavy update in the background and can interrupt it. This improves INP without reducing total work. Details in [[react-concurrent]].

### Technique 8: other levers

- **Debounce / throttle** input that triggers expensive work (search requests, layout measurement).
- **Move work off the main thread** with a Web Worker (parsing big files, heavy maths).
- **Avoid layout thrashing**: batch DOM reads then writes; prefer CSS transforms for animation.
- **External stores with selectors** (Zustand, Redux with `useSelector`) so components subscribe only to the slice they need (see [[state-management]]).
- **Server rendering and Server Components** reduce client JavaScript and time to content.
- **`useSyncExternalStore`** for subscribing to non-React data without tearing.
- **Image and font optimisation**: correct sizes, `loading="lazy"`, modern formats; often a bigger win than any React tweak.

### Comparing the techniques

| Technique | Fixes | Cost | Use when |
| --- | --- | --- | --- |
| State colocation | Cascading re-renders | None | Always first |
| `memo` | Re-render of expensive child | Needs stable props | Profiled expensive child with frequent parent renders |
| `useMemo` | Expensive calculation, unstable object | Memory, deps bugs | Calculation measured at 1 ms or more, or stable reference needed |
| `useCallback` | Unstable function prop | Same | Passing callbacks to `memo` children or effect deps |
| React Compiler | All of the above | Build step, Rules of React | New or modern codebases |
| Virtualisation | Too many DOM nodes | Complexity, a11y | Lists above a few hundred complex rows |
| `lazy` + Suspense | Large initial bundle | Loading states | Routes, heavy rarely used widgets |
| Transitions | Janky input during heavy updates | Stale UI briefly | Expensive filters, tab switches |
| Web Worker | Heavy CPU work | Message passing | Parsing, crunching, image processing |

## Example

### Example 1: finding and fixing a needless re-render

```tsx
// Before: typing in the input re-renders <HugeTable> on every keystroke
function Page() {
  const [text, setText] = useState("");
  return (
    <>
      <input value={text} onChange={(e) => setText(e.target.value)} />
      <HugeTable rows={rows} />
    </>
  );
}

// After option A: colocate the state
function Page() {
  return (
    <>
      <SearchInput />        {/* owns its own state */}
      <HugeTable rows={rows} />
    </>
  );
}

// After option B: memo the table (rows must be a stable reference)
const HugeTable = memo(function HugeTable({ rows }: { rows: Row[] }) { /* ... */ });
```

Measurement: in the Profiler, record 10 keystrokes. Before: `HugeTable` shows 10 renders at, say, 40 ms each (illustrative). After: 0 renders. Option A is preferable because it needs no memo and cannot silently break when someone passes an inline array.

### Example 2: virtualising 50,000 rows with TanStack Virtual

```tsx
// npm i @tanstack/react-virtual
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

export function BigList({ items }: { items: string[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: items.length,                  // total rows
    getScrollElement: () => parentRef.current,
    estimateSize: () => 36,               // estimated row height in px
    overscan: 8,                          // extra rows rendered above and below
  });

  return (
    <div ref={parentRef} style={{ height: 400, overflow: "auto" }}>
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map((v) => (
          <div
            key={v.key}
            style={{
              position: "absolute", top: 0, left: 0, width: "100%",
              height: v.size, transform: `translateY(${v.start}px)`,
            }}
          >
            {items[v.index]}
          </div>
        ))}
      </div>
    </div>
  );
}
```

The DOM contains roughly 20 to 30 rows regardless of whether `items` has 50 or 50,000 entries.

### Example 3: enabling the React Compiler with Vite

```bash
npm install -D babel-plugin-react-compiler
# optional: eslint-plugin-react-hooks (latest) reports Rules of React violations
```

```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react({
      babel: { plugins: [["babel-plugin-react-compiler", {}]] },
    }),
  ],
});
```

Open React DevTools: compiled components show a "Memo" badge. Delete a `useCallback` you previously added; if behaviour and Profiler results stay the same, the compiler is covering it. To exclude a problematic component, add `"use no memo";` as the first statement in its body.

## Pitfalls

- **Optimising by feel.** Always record a Profiler session before and after. Many "optimisations" change nothing.
- **`memo` with unstable props.** An inline `{}`, `[]` or `() => {}` defeats it. Stabilise props or let the Compiler do it.
- **Wrong dependency arrays.** Missing deps give stale values; listing an object recreated each render makes the memo recompute every time. Use the exhaustive-deps lint rule.
- **Memoising everything.** Each memo has a comparison and memory cost; cheap components are faster to re-render than to compare.
- **Defining components inside components.** The inner component is a new type each render, so React remounts it and loses state. Define at module level.
- **Context value as a fresh object.** `<Ctx.Provider value={{ a, b }}>` re-renders all consumers on every provider render; memoise the value or split contexts.
- **Using index keys on reorderable lists.** Causes remounts and wrong state (see [[react-rendering]]).
- **Profiling dev builds and trusting absolute numbers.** Development mode and StrictMode inflate times; use relative comparisons or a production profiling build.
- **Putting derived data in state.** Computing during render (and memoising if costly) avoids extra renders and sync bugs.

> **Note:** The React Compiler assumes your code follows the Rules of React. If a component mutates props, reads refs during render or has side effects in render, the compiler may skip it or, rarely, produce wrong behaviour that was previously hidden. Fix the code (the ESLint rules point to it) instead of disabling the compiler everywhere.

## Revision questions

<details>
<summary>A parent re-renders and a memoised child still re-renders. Why?</summary>

`memo` does a shallow comparison of props. If the parent passes a new object, array or function each render (inline literals, functions created in the body), `Object.is` sees a different reference, so the child re-renders. Stabilise the props with `useMemo` / `useCallback`, move them outside the component, or enable the React Compiler. Also check whether the child reads a context that changed or has `children` passed as new JSX.

</details>

<details>
<summary>What is the difference between useMemo, useCallback and React.memo?</summary>

`useMemo` caches a computed value between renders; `useCallback(fn, deps)` is `useMemo(() => fn, deps)`, caching a function identity; `React.memo` wraps a component to skip re-rendering when its props are shallowly equal. `useMemo` and `useCallback` save work or preserve reference identity inside a component, while `memo` prevents a child from rendering at all. They are often combined: stable props via the hooks so that `memo` can work.

</details>

<details>
<summary>What does the React Compiler do, and does it make useMemo and useCallback obsolete?</summary>

It is a build-time transform that automatically memoises components, values and callbacks based on data flow analysis, provided code follows the Rules of React. In new code you rarely write `useMemo`, `useCallback` or `memo`. You still may need them for cases where identity is semantically required (an effect dependency you want to control) or in code the compiler cannot handle. It does not fix algorithmic problems, large DOM, or bundle size.

</details>

<details>
<summary>How would you debug a slow React screen?</summary>

Reproduce it, then record in the React DevTools Profiler with "why did this render" enabled, and in the Chrome Performance panel to see whether time goes to scripting, layout or paint. Identify components with many or slow renders in the flamegraph. Fix in order: colocate state, break up components, memoise or let the compiler do it, virtualise big lists, defer heavy updates with transitions, and split code. Re-measure after each change.

</details>

<details>
<summary>Why virtualise a list and what are the downsides?</summary>

Because DOM node count dominates cost: thousands of nodes slow layout, paint, memory and React reconciliation. Virtualisation renders only the visible window plus overscan. Downsides are complexity with dynamic heights, loss of native find-in-page for unrendered rows, extra work for accessibility and scroll restoration, and flicker if overscan is too small. Pagination or `content-visibility: auto` can be simpler alternatives.

</details>

<details>
<summary>How do React.lazy and Suspense reduce load time?</summary>

`lazy(() => import("./X"))` turns X into a separate chunk that is downloaded only when it first renders. Until it arrives, the nearest `Suspense` boundary shows its fallback. This shrinks the initial bundle, improving parse and execution time. Best split points are routes and heavy, rarely used widgets, and chunks can be preloaded on hover.

</details>

## Related

- [[react-rendering]] for why and when components re-render
- [[react-concurrent]] for transitions, deferred values and Suspense
- [[react-context-reducer]] for context re-render behaviour
- [[state-management]] for selector-based stores that limit re-renders
- [[rendering-strategies]] for SSR, SSG and streaming to improve load
- [[react-server-components]] for shipping less JavaScript
- [[react-testing]] for guarding behaviour while refactoring for speed
