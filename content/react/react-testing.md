---
title: "Testing React apps"
summary: "The React testing stack end to end: the test pyramid, Vitest or Jest, React Testing Library queries by role, user-event, async testing, mocking network with MSW, hooks, snapshots, and Playwright end-to-end tests."
parent: null
order: 150
level: intermediate
tags: [react, testing, vitest, playwright]
updated: 2026-12-09
sources:
  - https://testing-library.com/docs/react-testing-library/intro/
  - https://testing-library.com/docs/queries/about/#priority
  - https://vitest.dev/guide/
  - https://mswjs.io/docs/
  - https://playwright.dev/docs/intro
  - https://react.dev/reference/react/act
---

## TL;DR

Test React apps the way users use them: render a component, find elements by their accessible role or label, interact with **user-event**, and assert on what appears on screen. Use **Vitest** (or Jest) as the runner, **React Testing Library** (RTL) for components, **MSW** to fake the network without mocking `fetch` itself, and **Playwright** for a few full-browser end-to-end tests. Test behaviour, not implementation details such as internal state.

## Explained simply

### The problem, before any jargon

You change a component on Monday. On Friday, somebody notices the checkout button no longer works. Without tests, the only way to catch that is a person clicking through the app by hand, every time, forever.

An **automated test** is a small program that does the clicking for you and checks the result. You run all of them in seconds after every change. The catch is that bad tests are worse than none: if a test checks *how* a component is built inside (which variable holds what), then every harmless cleanup breaks the test, and soon nobody trusts the suite.

The idea behind modern React testing is simple: test what the user can see and do, not how your code is arranged.

### The picture to keep in your head

Imagine you build vending machines and want to check one.

- A **unit test** takes one gear out and spins it on the bench. Fast, but it proves little about the whole machine.
- A **component test** puts the whole machine in a workshop. A tester walks up, reads the labels ("Save", "Email"), presses buttons and checks what drops out. The tester has no idea how the gears are laid out. This is what **React Testing Library** (RTL) does, running in a fake browser inside Node called **jsdom**.
- An **end-to-end (E2E) test** drives to a real shop, inserts a real coin into a real machine and waits for a real snack. This is **Playwright**: it drives real Chromium, Firefox or WebKit. It is the most realistic and the slowest.

The pyramid rule follows from this: many cheap component tests, fewer unit tests, and a thin layer of E2E tests for the most important journeys (sign-up, checkout). Static checks (TypeScript, ESLint) catch typos before any test runs.

Where it bends: jsdom has no layout engine, so anything about real sizes or CSS visibility needs a real browser.

### Step by step: testing a counter

The component shows `Count: 0` and an Increment button. The test, in plain words:

```tsx
const user = userEvent.setup();
render(<Counter />);
expect(screen.getByText("Count: 0")).toBeInTheDocument();
await user.click(screen.getByRole("button", { name: /increment/i }));
expect(screen.getByText("Count: 1")).toBeInTheDocument();
```

1. `render(<Counter />)` mounts the component into jsdom.
2. `screen.getByText("Count: 0")` looks through what is on screen. If it finds exactly one match, it returns the element. If none or several, it throws and the test fails.
3. `toBeInTheDocument()` is an assertion (a check). It passes because the element exists.
4. `getByRole("button", { name: /increment/i })` finds an element that a screen reader would announce as a button called "Increment". The `i` makes the match case-insensitive.
5. `await user.click(...)` performs a realistic click: pointer events, focus, then click. It is asynchronous, so `await` it.
6. React updates the state and the screen. The second assertion finds `Count: 1`.

Run with `npx vitest run`. If someone later renames the state variable or changes the CSS class, this test still passes. If someone breaks the button, it fails. That is exactly the behaviour you want.

### Choosing the right query

RTL gives you three families. The difference is what happens when the element is not there:

| Query | Not found | Found | Use it for |
| --- | --- | --- | --- |
| `getBy...` | throws an error | the element | something that must be there now |
| `queryBy...` | returns `null` | the element | proving something is absent |
| `findBy...` | waits up to about 1 second, then fails | the element once it appears | something that shows up later (after a fetch) |

Prefer queries in this order: by **role** (`getByRole`), by label (`getByLabelText`), by visible text, and `getByTestId` only as a last resort. Using role has a bonus: if you cannot find a button by role and name, a screen-reader user cannot either, so the test also checks accessibility.

### Faking the network and waiting for results

A component that loads todos calls `fetch`. In a test you do not want a real server. **MSW** (Mock Service Worker) intercepts requests at the network level and answers with fake data, while your component's real `fetch` code runs unchanged.

Trace of a loading test:

1. `render(<TodoList />)`. The component starts a request and shows "Loading...".
2. `expect(screen.getByText(/loading/i))` passes immediately.
3. `await screen.findByText("Write tests")` keeps checking. MSW answers with the fake todo, React renders it, and the check passes.
4. For the error case, the test calls `server.use(...)` to make that one request return status 500, then awaits `findByRole("alert")`.

If you assert too early, React warns "not wrapped in act(...)". The fix is not to add sleeps. Use `findBy` or `waitFor` so the test waits for the screen to settle.

### Other tools in one sentence each

- **Vitest** (or Jest) is the test runner: it finds test files, runs them and reports. Vitest is the default in Vite projects.
- **user-event** replaces `fireEvent`: it replays the full sequence a browser would, so focus and keyboard behaviour are tested too.
- **Fake timers** (`vi.useFakeTimers()`) let you test debounces and polling by moving the clock forward instead of waiting.
- A **snapshot** stores a copy of the output and fails when it changes. Keep them tiny, because huge snapshots get approved without being read.
- Custom hooks are tested through a small component or with `renderHook`.

### How you will use this

- Writing a component? Write one test per behaviour a user cares about: what appears, what happens on click, what shows on error.
- Test failing after a harmless refactor? You tested implementation details. Rewrite it to query by role or text.
- Flaky test? Look for a missing `await`, a shared `QueryClient`, or a mock that was never reset in `afterEach`.
- Rendering an async Server Component is not supported by RTL as of December 2026. Test its data logic as a plain function and cover the whole page with Playwright.
- Do not chase 100% coverage. Coverage says what code ran, not what was checked.

## Core idea

### The testing pyramid for front ends

Different tests trade speed for realism. A healthy suite has many cheap tests and a few expensive ones.

| Level | What it checks | Tools | Speed | Fragility |
| --- | --- | --- | --- | --- |
| Static | typos, types, lint rules | TypeScript, ESLint | instant | very low |
| Unit | one pure function or hook | Vitest, Jest | milliseconds | low |
| Component / integration | a component (or small tree) rendered in a fake DOM | Vitest + RTL + MSW | tens of ms | medium |
| End-to-end (E2E) | the real app in a real browser against a real or staging backend | Playwright, Cypress | seconds | higher |
| Visual regression | pixel or DOM snapshots of UI | Playwright screenshots, Chromatic | seconds | needs review |

Kent C. Dodds's "testing trophy" argues that most value comes from component-level integration tests, supported by static checks, with a thin layer of E2E.

```mermaid
flowchart TB
  E["E2E: Playwright - few"]
  I["Integration: RTL + MSW - most"]
  U["Unit: pure functions, hooks - some"]
  S["Static: TypeScript and ESLint - always on"]
  E --- I --- U --- S
```

### The runner: Vitest vs Jest

A **test runner** finds test files, executes them, and reports results. Two dominant choices:

- **Vitest**: built on Vite, native ESM and TypeScript, Jest-compatible API (`describe`, `it`, `expect`, `vi.fn()`), fast watch mode. The default for Vite projects. Needs `environment: "jsdom"` (or `happy-dom`) for DOM tests.
- **Jest**: the long-time standard, huge ecosystem, used by Create React App and many Next.js setups (Next.js has a built-in Jest configuration via `next/jest`). Needs Babel or SWC transforms for TS/JSX.

Minimal Vitest config:

```ts
// vite.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",           // a fake browser DOM implemented in Node
    setupFiles: ["./src/test/setup.ts"],
    globals: true,                  // optional: describe/it/expect without imports
  },
});
```

```ts
// src/test/setup.ts
import "@testing-library/jest-dom/vitest"; // adds matchers like toBeInTheDocument
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
afterEach(() => cleanup()); // unmount between tests (automatic when globals: true)
```

**jsdom** is a JavaScript re-implementation of the DOM. It does not do layout, so `getBoundingClientRect` returns zeros and CSS-dependent behaviour (visibility from stylesheets, `IntersectionObserver`) is missing or must be stubbed. Anything layout-dependent belongs in a real-browser test.

### React Testing Library philosophy

RTL's guiding principle: "the more your tests resemble the way your software is used, the more confidence they can give you." Consequences:

- Render the component and query the **DOM output**, not component instances or state.
- Do not assert on internal state, hook calls, or CSS class names. Refactors should not break tests when behaviour is unchanged.
- Find elements as a user (or screen reader) would.

### Queries: the priority order

RTL provides three query families, each with `ByRole`, `ByLabelText`, `ByText`, etc.:

| Family | No match | One match | Many matches | Async |
| --- | --- | --- | --- | --- |
| `getBy...` | throws | element | throws | no |
| `queryBy...` | `null` | element | throws | no |
| `findBy...` | rejects after timeout | element | rejects | yes (waits, default 1000 ms) |
| `getAllBy...` / `queryAllBy...` / `findAllBy...` | array variants | | | |

Use `getBy` when the element must be there now, `queryBy` to assert absence (`expect(queryByText("x")).not.toBeInTheDocument()`), and `findBy` for things that appear later.

Preferred selectors, in the official priority order:

1. **Accessible to everyone**: `getByRole("button", { name: /save/i })`, `getByLabelText("Email")`, `getByPlaceholderText`, `getByText`, `getByDisplayValue`.
2. **Semantic**: `getByAltText`, `getByTitle`.
3. **Last resort**: `getByTestId("cart-count")` via a `data-testid` attribute.

`getByRole` is best because it verifies that the markup is accessible: if you cannot find a button by role and name, a screen-reader user cannot either. Use `screen.logTestingPlaygroundURL()` or `screen.debug()` to see roles, and the `eslint-plugin-testing-library` to catch bad patterns.

### Interacting: user-event, not fireEvent

`fireEvent.click` dispatches a single DOM event. **`@testing-library/user-event`** simulates the full sequence a browser produces: a click is pointer move, pointerdown, mousedown, focus, pointerup, mouseup, click; typing fires keydown, input, keyup per character. Always call `userEvent.setup()` first and `await` each action.

```tsx
const user = userEvent.setup();
await user.type(screen.getByLabelText(/email/i), "ada@example.com");
await user.click(screen.getByRole("button", { name: /subscribe/i }));
await user.tab();            // keyboard navigation
await user.keyboard("{Enter}");
```

### Async behaviour and `act`

React batches state updates. **`act`** is the helper that flushes React work so the DOM reflects updates before you assert. RTL wraps its own APIs (`render`, `fireEvent`, `findBy`, `waitFor`, user-event through RTL's config) in `act` for you. If you see "not wrapped in act(...)" warnings, you usually asserted too early: switch to `await screen.findBy...` or `await waitFor(() => expect(...))`, instead of adding manual `act` calls or arbitrary sleeps.

### Mocking the network with MSW

**MSW (Mock Service Worker)** intercepts requests at the network layer. In Node (tests) it patches the HTTP stack; in the browser it uses a Service Worker. Your component's real `fetch` code runs unchanged, and handlers return fake responses.

Why this beats `vi.mock("fetch")` or mocking a hook: you test the real request URL, method, headers and parsing, and the same handlers can power Storybook and local development.

```ts
// src/test/server.ts
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";

export const handlers = [
  http.get("/api/todos", () => HttpResponse.json([{ id: 1, title: "Write tests", done: false }])),
];
export const server = setupServer(...handlers);

// in setup.ts
// beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
// afterEach(() => server.resetHandlers());
// afterAll(() => server.close());
```

Override per test for error states with `server.use(http.get("/api/todos", () => new HttpResponse(null, { status: 500 })))`. This is the MSW v2 API (`http`, `HttpResponse`); v1 used `rest` and `res(ctx.json())`.

When the code under test uses TanStack Query, create a fresh `QueryClient` per test with `retry: false` so failures are not retried and caches never leak between tests (see [[data-fetching-tanstack-query]]).

### Testing hooks

For a custom hook, either test it through a small component that uses it (preferred, closest to real use) or use `renderHook` from RTL, which returns `result.current`:

```tsx
const { result } = renderHook(() => useCounter(5));
act(() => result.current.increment());
expect(result.current.count).toBe(6);
```

Wrap with `{ wrapper }` if the hook needs context providers.

### Mocking modules and timers

- `vi.fn()` creates a spy; assert with `toHaveBeenCalledWith`. `vi.mock("./module")` replaces a whole module (hoisted to the top). `vi.spyOn(obj, "method")` wraps an existing method.
- Fake timers: `vi.useFakeTimers()` then `vi.advanceTimersByTime(1000)` for debounce, polling, toast timeouts. With user-event pass `advanceTimers: vi.advanceTimersByTime` to `userEvent.setup`.
- Mock Next.js specifics (`next/navigation`'s `useRouter`) in the test setup; server components and async components cannot be rendered with RTL today, so test them with E2E or extract logic into testable functions.

### Snapshot tests

A **snapshot** stores serialised output (`expect(container).toMatchSnapshot()`) and fails when it changes. Large snapshots get approved without reading and test nothing meaningful. Use small inline snapshots (`toMatchInlineSnapshot`) for stable, tiny outputs such as a formatted string or a serialised config.

### End-to-end tests with Playwright

**Playwright** drives real Chromium, Firefox and WebKit. Tests are written in TypeScript, auto-wait for elements to be actionable, and record traces, videos and screenshots on failure.

```ts
import { test, expect } from "@playwright/test";

test("user can add a todo", async ({ page }) => {
  await page.goto("http://localhost:3000");
  await page.getByRole("textbox", { name: "New todo" }).fill("Buy milk");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("listitem")).toHaveText("Buy milk"); // retries until true or timeout
});
```

Practical notes: Playwright's locators mirror RTL's (`getByRole`, `getByLabel`); use `webServer` in `playwright.config.ts` to start your dev or preview server; store login state in a `storageState` file to avoid logging in every test; run in CI with `npx playwright test` and upload the HTML report. Keep E2E to critical journeys (sign-up, checkout), not every component state. Cypress is the other popular E2E tool, running tests inside the browser; Playwright's multi-browser, multi-tab and parallelism support makes it the common default in 2026.

## Example

### Example 1: a component test with RTL and user-event

```tsx
// Counter.tsx
import { useState } from "react";
export function Counter() {
  const [n, setN] = useState(0);
  return (
    <div>
      <p>Count: {n}</p>
      <button onClick={() => setN(n + 1)}>Increment</button>
    </div>
  );
}
```

```tsx
// Counter.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { Counter } from "./Counter";

describe("Counter", () => {
  it("increments when the button is clicked", async () => {
    const user = userEvent.setup();
    render(<Counter />);
    expect(screen.getByText("Count: 0")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /increment/i }));
    expect(screen.getByText("Count: 1")).toBeInTheDocument();
  });
});
```

Run with `npx vitest run`. Expected output (abridged): `Counter > increments when the button is clicked ... passed`, `Tests 1 passed (1)`.

### Example 2: data loading with MSW

```tsx
// TodoList.test.tsx
import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "./test/server";
import { TodoList } from "./TodoList";

it("shows todos from the API", async () => {
  render(<TodoList />);
  expect(screen.getByText(/loading/i)).toBeInTheDocument();
  // findBy waits for the fetch to resolve and React to re-render
  expect(await screen.findByText("Write tests")).toBeInTheDocument();
});

it("shows an error message on server failure", async () => {
  server.use(http.get("/api/todos", () => new HttpResponse(null, { status: 500 })));
  render(<TodoList />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
});
```

Note how the error test uses `role="alert"`: it drives you to render accessible error markup (see [[react-accessibility]]).

### Example 3: a Playwright config that starts the app

```ts
// playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: "http://localhost:3000", trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "npm run build && npm run start", url: "http://localhost:3000", reuseExistingServer: !process.env.CI },
});
```

### Tool comparison

| Need | Vitest + RTL | Jest + RTL | Playwright | Cypress |
| --- | --- | --- | --- | --- |
| Runs in | Node + jsdom | Node + jsdom | Real browsers | Real browser |
| Speed | Very fast | Fast | Slower | Slower |
| Layout / CSS truth | No | No | Yes | Yes |
| Multi-tab, multi-browser | No | No | Yes (3 engines) | Limited |
| Best for | Components, hooks, logic | Same, legacy suites | Critical user journeys | Same, with in-browser debugging |

## Pitfalls

- **Testing implementation details** (calling a setter, checking a class name, reading component state) makes tests break on refactors. Assert on visible output and calls to your public callbacks.
- **Using `getByTestId` first**: it hides accessibility problems. Reach for role, label and text before test ids.
- **Forgetting `await`** on user-event calls produces flaky or unexpected states. Always `await user.click(...)`.
- **Using `waitFor` with side effects** or multiple assertions inside; keep it to one assertion, and prefer `findBy` for a single element.
- **Sharing state between tests**: a global `QueryClient`, a mutated MSW handler without `resetHandlers`, or a leaked fake timer. Reset in `afterEach`.
- **Mocking too much**: if you mock every child and hook, the test only proves your mocks work. Mock at boundaries (network, time, router).
- **Giant snapshots** that reviewers approve blindly.
- **Chasing 100% coverage**: coverage shows what ran, not what was verified. Aim for confidence in critical paths.
- **E2E tests against shared data** with fixed ids create order-dependent failures. Create and clean up data per test.

> **Note:** Async Server Components cannot be rendered by RTL as of December 2026. Test their data logic as plain functions, test client components with RTL, and cover the composed page with Playwright.

## Revision questions

<details>
<summary>Why prefer `getByRole` over `getByTestId` in React Testing Library?</summary>

`getByRole` queries the accessibility tree, so a passing test also proves that a screen reader can discover the element by role and name. Test ids add attributes only tests use and say nothing about accessibility; they are the last resort when no semantic query fits.

</details>

<details>
<summary>What is the difference between `getBy`, `queryBy` and `findBy`?</summary>

`getBy` returns the element or throws, synchronously. `queryBy` returns `null` when absent, so it is for asserting something is not there. `findBy` returns a Promise that retries until the element appears or a timeout (default 1000 ms), so it is for elements that render asynchronously.

</details>

<details>
<summary>Why use user-event instead of fireEvent?</summary>

`fireEvent` dispatches one synthetic DOM event. `user-event` replays the full realistic sequence (pointer events, focus, keydown/input/keyup, selection), so it exercises focus handling, disabled states and keyboard behaviour the way a browser would. It is async, so you `await` it after `userEvent.setup()`.

</details>

<details>
<summary>How and why would you mock API calls with MSW rather than mocking `fetch`?</summary>

MSW intercepts at the network layer, so your real fetching code, URL building, headers and response parsing all run. You define request handlers (`http.get(...)` returning `HttpResponse.json(...)`), start the server in setup, reset handlers after each test and override handlers per test for error cases. The same handlers can serve Storybook and development.

</details>

<details>
<summary>What does the "not wrapped in act(...)" warning mean and how do you fix it properly?</summary>

React state updated outside of a flushed `act` scope, usually because a test asserted before an async update completed. Fix it by awaiting the result with `findBy` or `waitFor`, not by sprinkling manual `act` or sleep calls.

</details>

<details>
<summary>What belongs in end-to-end tests versus component tests?</summary>

Component tests (RTL + MSW) cover logic and states of UI units quickly in jsdom. E2E tests cover few critical, cross-page journeys in a real browser: authentication, checkout, anything depending on real layout, routing, cookies or server rendering. Keeping E2E small limits flakiness and runtime.

</details>

## Related

- [[software-engineering/testing-strategy]] for the general testing pyramid and test doubles
- [[backend/testing-backend]] for the server side of the same journeys
- [[react-accessibility]] because role-based queries enforce accessible markup
- [[data-fetching-tanstack-query]] for test setup when using TanStack Query
- [[custom-hooks]] for the hooks you will test with `renderHook`
- [[react-forms]] for testing validation and submit flows
- [[nextjs-app-router]] for the router mocks and E2E considerations in Next.js
- [[react-server-components]] for why server components need a different test approach
