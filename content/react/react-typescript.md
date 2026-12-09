---
title: "React with TypeScript"
summary: "Typing React components properly: props, children, events, refs, hooks, context, generic components, discriminated-union props, polymorphic components and the utility types that make it all manageable."
parent: null
order: 140
level: intermediate
tags: [react, typescript, types]
updated: 2026-12-09
sources:
  - https://react.dev/learn/typescript
  - https://www.typescriptlang.org/docs/handbook/jsx.html
  - https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions
  - https://react-typescript-cheatsheet.netlify.app/
  - https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react
---

## TL;DR

TypeScript checks your React code at compile time: props, state, events, refs and context all get types, so mistakes such as a missing prop or a wrong event handler are caught in the editor. Type props with an `interface` or `type`, let TypeScript infer hook state where it can, type events with `React.ChangeEvent<HTMLInputElement>` and friends, and use **generics** and **discriminated unions** for reusable components whose prop combinations are related. Types disappear at runtime, so they never replace validation of external data.

## Explained simply

### The problem, before any jargon

JavaScript lets you pass anything anywhere. You can give a `Button` a number where it expects a label, forget a required prop, or write `user.nmae` instead of `user.name`. Nothing complains until a user hits that screen and it breaks, or worse, shows `undefined`.

**TypeScript** is JavaScript plus a checker that reads your code before it runs. You describe the shape of your data (a **type**), and the checker flags every place that does not match, right in your editor. When the code is built, the types are removed and plain JavaScript is what runs.

In React, this is especially helpful because components are functions that receive an object of **props**, and typos or missing props are the most common bugs.

### The picture to keep in your head

Think of each component as a vending machine with labelled slots.

- Without TypeScript, anyone can jam anything into any slot. You find out when the machine breaks.
- With TypeScript, each slot is shaped: the coin slot only fits coins (`number`), the card reader only fits cards (`string`).
- Some slots are marked optional (`disabled?: boolean`).
- Some machines have a mode switch. When the switch says "confirm", two extra slots appear (OK and Cancel). When it says "loading", no slots are needed. That switch is a **discriminant**, and the whole setup is a **discriminated union**.
- A **generic** component is a machine that adapts to what you load it with (apples or batteries) but promises that what comes out matches what went in.

Where it bends: the slots only exist while you write code. At runtime, types are erased, so data from the network is never checked by TypeScript. That needs separate validation.

### Step by step: letting the checker catch mistakes

Here is a small component and some uses of it:

```tsx
interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

function Button({ label, onClick, disabled = false }: ButtonProps) {
  return <button onClick={onClick} disabled={disabled}>{label}</button>;
}
```

| Usage | What the checker says | Why |
| --- | --- | --- |
| `<Button label="Save" onClick={save} />` | OK | `disabled` is optional |
| `<Button label="Save" />` | Error | `onClick` is required |
| `<Button label={42} onClick={save} />` | Error | `label` must be a string |
| `<Button label="Save" onClick={save} color="red" />` | Error | `color` is not in `ButtonProps` |

All four are caught while typing. Without types, the second would fail only when someone clicked the button.

Now a mode switch. A message alert needs text. A confirm alert needs text and two callbacks. A loading alert needs nothing:

```tsx
type AlertProps =
  | { kind: "message"; text: string }
  | { kind: "confirm"; text: string; onConfirm: () => void; onCancel: () => void }
  | { kind: "loading" };

function Alert(props: AlertProps) {
  switch (props.kind) {
    case "message": return <p>{props.text}</p>;
    case "confirm": return <div>{props.text}<button onClick={props.onConfirm}>OK</button></div>;
    case "loading": return <span role="status">Loading</span>;
  }
}
```

1. Inside `case "confirm"`, the checker has **narrowed** the type: it knows `props.kind` is `"confirm"`, so `onConfirm` exists and is safe to use.
2. Inside `case "message"`, writing `props.onConfirm` is an error, because that variant does not have it.
3. At the call site, `<Alert kind="confirm" text="Delete?" />` is an error: `onConfirm` and `onCancel` are required for that kind.

This makes impossible states impossible: you cannot render a confirm dialog with no way to confirm.

### Typing the everyday pieces

- **State**: `useState(0)` is inferred as `number`. When the starting value does not show all possibilities, say it: `useState<User | null>(null)`. Without the annotation, the type would be just `null` and you could never store a user.
- **Events**: React wraps browser events. The type is `React.<Kind>Event<Element>`, for example `React.ChangeEvent<HTMLInputElement>` for an input's `onChange`. Inline handlers (`onChange={e => setName(e.target.value)}`) need no annotation, because the context supplies the type. Prefer `event.currentTarget` (the element the handler is on) over `event.target` (could be any child).
- **Children**: use `React.ReactNode` for "anything that can be rendered".
- **Refs**: `useRef<HTMLInputElement>(null)` gives a `current` that is either the element or `null`, so you must check before using it. In React 19, `ref` is an ordinary prop on function components, so `forwardRef` is no longer needed in new code.
- **Wrapping a native element**: reuse its props instead of retyping them: `React.ComponentProps<"button"> & { variant?: "primary" | "ghost" }`.
- **Custom hook returning a pair**: write `return [on, toggle] as const` so the type is a fixed pair `[boolean, () => void]` and not an array of "either".

### Generic components

Suppose a `List` should work for users, products and invoices, yet still check that `renderItem` receives the right kind of item:

```tsx
interface ListProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
}
function List<T>({ items, getKey, renderItem }: ListProps<T>) { /* ... */ }
```

`T` is a placeholder. When you write `<List items={[{ id: 1, name: "Ada" }]} ... />`, TypeScript infers `T` as `{ id: number; name: string }` from `items`, so `renderItem={u => u.name}` is checked and `u.nmae` is an error. You can limit what `T` may be: `T extends { id: string }`.

### Types stop at the network edge

`const user = (await res.json()) as User` is a promise to the checker, not a test. If the server sends something else, the code still crashes at runtime. For API responses, form data and URL parameters, validate with a schema library such as Zod, then derive the type from the schema (`z.infer<typeof UserSchema>`), so the runtime check and the type can never disagree.

### How you will use this

- Turn on `"strict": true` in `tsconfig.json` from day one. It enables the null checks that catch most real bugs.
- Annotate the props parameter of a function component; skip annotations where inference already works.
- Reach for a discriminated union when some props only make sense together.
- Read errors from the bottom up: the last line of a long TypeScript error usually names the real mismatch.
- Never use `as` to silence an error about external data. Validate instead.

## Core idea

### Setup and the type packages

- **TypeScript (TS)** is JavaScript plus a static type system. The compiler (`tsc`) or your bundler strips types and emits JavaScript.
- React's own types come from `@types/react` and `@types/react-dom` (DefinitelyTyped). With React 19 these packages are versioned in line with React.
- Files containing JSX use the `.tsx` extension. In `tsconfig.json` set `"jsx": "preserve"` (Next.js) or `"react-jsx"` (Vite) and `"strict": true`. **Strict mode** turns on `strictNullChecks`, `noImplicitAny` and more; it is the baseline for any serious project.
- Starting a project: `npm create vite@latest my-app -- --template react-ts`, or `npx create-next-app@latest` (TypeScript is the default).

### Typing props

A **prop type** describes the object a component receives. `interface` and `type` both work; pick one convention. Use `interface` when you expect extension, and `type` for unions and mapped types.

```tsx
interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;          // optional prop: type is boolean | undefined
}

// Plain function with a typed parameter. Recommended style.
function Button({ label, onClick, disabled = false }: ButtonProps) {
  return <button onClick={onClick} disabled={disabled}>{label}</button>;
}
```

Why not `React.FC<ButtonProps>`? `FC` used to add an implicit `children` prop (removed in `@types/react` 18), cannot be generic, and hides the return type. It is still legal; most style guides, including the React docs, annotate the parameter instead.

### Typing children

`children` is just another prop. Choose the type by what you accept:

| Type | Accepts | Use when |
| --- | --- | --- |
| `React.ReactNode` | anything renderable: elements, strings, numbers, arrays, `null`, `undefined`, booleans | the default for "any content" |
| `React.ReactElement` | a single JSX element (not strings) | you need to clone or inspect the element |
| `string` | only text | labels |
| `(value: T) => React.ReactNode` | a render-prop function | render props |
| `React.PropsWithChildren<P>` | shortcut that adds `children?: ReactNode` | quick typing of wrappers |

```tsx
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}
```

### Typing events

React wraps native events in **synthetic events** with generic types: `React.<Kind>Event<ElementType>`. The element type parameter tells TypeScript what `event.currentTarget` is.

| Event | Type | Typical handler |
| --- | --- | --- |
| click | `React.MouseEvent<HTMLButtonElement>` | `onClick` |
| input change | `React.ChangeEvent<HTMLInputElement>` | `onChange` (also `HTMLSelectElement`, `HTMLTextAreaElement`) |
| form submit | `React.FormEvent<HTMLFormElement>` | `onSubmit` |
| keyboard | `React.KeyboardEvent<HTMLInputElement>` | `onKeyDown` |
| focus | `React.FocusEvent<HTMLInputElement>` | `onFocus`, `onBlur` |
| drag | `React.DragEvent<HTMLDivElement>` | `onDrop` |

Two shortcuts:

1. **Inline handlers are inferred**: `<input onChange={(e) => setName(e.target.value)} />` needs no annotation because the context supplies the type.
2. **Handler type aliases**: `React.ChangeEventHandler<HTMLInputElement>` types the whole function: `const onChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {...}`.

Use `event.currentTarget` (the element the handler is attached to, correctly typed) rather than `event.target` (could be any descendant, typed as `EventTarget`).

### Typing hooks

- **`useState`**: infers from the initial value. Annotate when the initial value does not represent all cases.

```tsx
const [count, setCount] = useState(0);                 // number
const [user, setUser] = useState<User | null>(null);   // must annotate, else type is null
const [items, setItems] = useState<string[]>([]);      // otherwise never[] in older configs
```

- **`useReducer`**: type state and a discriminated-union action; the reducer then narrows by `action.type`.
- **`useRef`**: three flavours. For DOM nodes pass the element type and `null`: `useRef<HTMLInputElement>(null)` returns a `RefObject` whose `.current` is `HTMLInputElement | null`. For a mutable value holder, pass an initial value: `useRef<number>(0)`. In React 19 types, `useRef` requires an argument, and `RefObject<T>.current` is mutable.
- **`useContext`**: create the context with a default; a common pattern is `createContext<Value | null>(null)` plus a custom hook that throws if the value is null so consumers get a non-null type.
- **`useMemo` / `useCallback`**: return types are inferred. Annotate parameters of `useCallback`.
- **`useEffect`**: cleanup returns `void | (() => void)`; async effect callbacks are rejected by the types because they return a Promise.
- **Custom hooks**: return tuples with `as const` so the types are positional rather than an array union.

```tsx
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback(() => setOn((v) => !v), []);
  return [on, toggle] as const;   // readonly [boolean, () => void], not (boolean | (() => void))[]
}
```

### Typing refs and forwarding

Since React 19, `ref` is a normal prop for function components, so you type it as a prop; `forwardRef` is no longer needed in new code (it still works).

```tsx
// React 19: ref is just a prop
function TextInput({ ref, ...rest }: React.ComponentProps<"input">) {
  return <input ref={ref} {...rest} />;
}
```

### Extending native element props

To wrap a native element, reuse its prop type instead of retyping each attribute:

```tsx
type ButtonProps = React.ComponentProps<"button"> & { variant?: "primary" | "ghost" };

function Button({ variant = "primary", className, ...rest }: ButtonProps) {
  return <button className={`${variant} ${className ?? ""}`} {...rest} />;
}
```

Related helpers: `React.ComponentPropsWithoutRef<"button">`, `React.ComponentProps<typeof MyComponent>` (props of any component), and `React.HTMLAttributes<HTMLDivElement>`. Use `Omit<..., "key">` to remove conflicting keys, for example `Omit<React.ComponentProps<"input">, "size"> & { size: "sm" | "lg" }`.

### Discriminated-union props

A **discriminated union** is a union of object types that share a literal-typed property (the **discriminant**). Checking it narrows the type. It models props where some combinations are valid and others are not.

```tsx
type AlertProps =
  | { kind: "message"; text: string }
  | { kind: "confirm"; text: string; onConfirm: () => void; onCancel: () => void }
  | { kind: "loading" };

function Alert(props: AlertProps) {
  switch (props.kind) {
    case "message": return <p>{props.text}</p>;
    case "confirm": return <div>{props.text}<button onClick={props.onConfirm}>OK</button></div>;
    case "loading": return <span role="status">Loading</span>;
  }
}
// <Alert kind="confirm" text="Delete?" />   // error: onConfirm and onCancel are required
```

Another variant, **mutually exclusive props**, uses `never` to forbid a prop: `{ href: string; onClick?: never } | { onClick: () => void; href?: never }`.

Do not destructure a union in the function signature before narrowing; TypeScript (before 4.6) lost the correlation. Modern TypeScript supports destructured discriminants for simple cases, but `switch (props.kind)` is always safe.

```mermaid
flowchart LR
  P["props: AlertProps"] --> K{"props.kind"}
  K -- "message" --> M["text available"]
  K -- "confirm" --> C["text + onConfirm + onCancel"]
  K -- "loading" --> L["no extra props"]
```

### Generic components

A **generic component** has a type parameter so one component works with many data types while keeping type safety between its props.

```tsx
interface ListProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => React.ReactNode;
}

// Note the comma in <T,> inside .tsx files only when using arrow functions (to avoid JSX ambiguity)
function List<T>({ items, getKey, renderItem }: ListProps<T>) {
  return <ul>{items.map((item) => <li key={getKey(item)}>{renderItem(item)}</li>)}</ul>;
}

<List items={[{ id: 1, name: "Ada" }]} getKey={(u) => u.id} renderItem={(u) => u.name} />
// T is inferred as { id: number; name: string }, so u.name is checked
```

Constrain with `extends`: `function Select<T extends { id: string; label: string }>(...)`. Arrow-function generics in `.tsx` need `<T,>` or `<T extends unknown>` so the parser does not read `<T>` as JSX.

A well-known limitation: `React.memo` and `forwardRef` erase generics. Cast the result: `const MemoList = React.memo(List) as typeof List;`.

### Polymorphic components (the `as` prop)

A polymorphic component can render as different elements (`<Text as="h1">`). Typing it correctly means the props change with the element.

```tsx
type TextProps<E extends React.ElementType> = {
  as?: E;
} & Omit<React.ComponentPropsWithoutRef<E>, "as">;

function Text<E extends React.ElementType = "span">({ as, ...rest }: TextProps<E>) {
  const Component = as ?? "span";
  return <Component {...rest} />;
}
// <Text as="a" href="/x" />  OK;  <Text as="span" href="/x" />  error: href not valid on span
```

### Utility types you will use constantly

- `Partial<T>`, `Required<T>`, `Pick<T, K>`, `Omit<T, K>`: reshape prop types.
- `ReturnType<typeof fn>`, `Parameters<typeof fn>`, `Awaited<T>`.
- `typeof obj[number]` and `keyof typeof obj` for deriving union types from constants (`as const`).
- `satisfies`: checks a value against a type without widening it, ideal for config objects.

### Types at the boundary: validate external data

TypeScript types are erased. `const user = (await res.json()) as User` is a promise, not a check. For API responses, form input and URL params, validate at runtime with a schema library (Zod, Valibot, ArkType) and infer the type from the schema: `type User = z.infer<typeof UserSchema>`.

## Example

### Example 1: a typed form with a reducer

```tsx
import { useReducer } from "react";

type State = { name: string; email: string; submitting: boolean };
type Action =
  | { type: "field"; field: "name" | "email"; value: string }
  | { type: "submit" }
  | { type: "done" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "field": return { ...state, [action.field]: action.value }; // field narrowed to the two keys
    case "submit": return { ...state, submitting: true };
    case "done": return { ...state, submitting: false };
  }
}

export function SignupForm() {
  const [state, dispatch] = useReducer(reducer, { name: "", email: "", submitting: false });

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    dispatch({ type: "field", field: e.currentTarget.name as "name" | "email", value: e.currentTarget.value });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    dispatch({ type: "submit" });
  };

  return (
    <form onSubmit={onSubmit}>
      <input name="name" value={state.name} onChange={onChange} />
      <input name="email" value={state.email} onChange={onChange} />
      <button disabled={state.submitting}>Join</button>
    </form>
  );
}
```

### Example 2: typed context with a safe hook

```tsx
import { createContext, useContext, useState } from "react";

type Theme = "light" | "dark";
type ThemeCtx = { theme: Theme; toggle: () => void };

const ThemeContext = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const value: ThemeCtx = { theme, toggle: () => setTheme((t) => (t === "light" ? "dark" : "light")) };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider"); // narrows null away for callers
  return ctx;
}
```

### Example 3: runtime-validated fetch

```ts
import { z } from "zod";

const User = z.object({ id: z.number(), name: z.string() });
type User = z.infer<typeof User>;   // { id: number; name: string }

export async function getUser(id: number): Promise<User> {
  const res = await fetch(`/api/users/${id}`);
  return User.parse(await res.json()); // throws a ZodError if the server sends a bad shape
}
```

Expected: a valid payload returns a typed `User`; a payload such as `{ "id": "7" }` throws at runtime with a message naming the failing field.

### Comparison: ways to type a component

| Style | Generics | Implicit children | Notes |
| --- | --- | --- | --- |
| `function C(props: P)` | Yes | No | Recommended |
| `const C = (props: P) => ...` | Yes (`<T,>`) | No | Fine |
| `React.FC<P>` | No | No (since @types/react 18) | Legacy style, still common |
| `React.forwardRef<El, P>` | Erased | No | Not needed with React 19 ref-as-prop |

## Pitfalls

- **`as` casts and `any`** silence errors rather than fix them. Prefer narrowing, `satisfies`, or schema validation. Turn on `@typescript-eslint/no-explicit-any`.
- **`useState(null)` without a generic** locks the type to `null`. Write `useState<User | null>(null)`.
- **Using `event.target.value`** often fails because `target` is `EventTarget`. Use `e.currentTarget` or type the event with the element generic.
- **Trusting `res.json() as T`**: the compiler cannot know what the server sent. Validate at the boundary.
- **Optional props vs `undefined` unions**: with `exactOptionalPropertyTypes` enabled, `x?: string` differs from `x: string | undefined`. Know your tsconfig.
- **Over-engineered types**: deeply conditional prop types make error messages unreadable. Prefer a discriminated union or two simple components.
- **Overloading with `children: string`** when you actually accept elements; use `ReactNode`.
- **Forgetting the `.tsx` extension** (or the `jsx` compiler option) yields confusing syntax errors on JSX.

> **Note:** React 19 changed several types: `ref` as a prop, `useRef` requiring an argument, the global `JSX` namespace moved to `React.JSX`, and `ReactElement["props"]` defaulting to `unknown`. When upgrading, run the official codemods (`npx types-react-codemod@latest preset-19 ./src`).

## Revision questions

<details>
<summary>Why do many teams prefer typing the props parameter over using `React.FC`?</summary>

`FC` cannot be generic, hides the return type, and (before `@types/react` 18) added an implicit `children`. Annotating the parameter is plain TypeScript, supports generics, and makes `children` explicit.

</details>

<details>
<summary>How do you type the state of a value that is `null` until data loads?</summary>

Give `useState` a union type argument: `useState<User | null>(null)`. Without it TypeScript infers `null` and `setUser(user)` fails to compile. Then narrow with a null check before reading the value.

</details>

<details>
<summary>What is a discriminated union for props and when would you use it?</summary>

A union of object types sharing a literal-typed field (`kind`, `variant`). Checking that field narrows to the right member. Use it when some props are only valid in certain modes, for example a `confirm` alert requiring `onConfirm` while a `message` alert must not have it. It makes impossible prop combinations a compile error.

</details>

<details>
<summary>How do you write a generic list component and why does `React.memo` break it?</summary>

Declare `function List<T>(props: ListProps<T>)` with `items: T[]` and `renderItem: (item: T) => ReactNode`; T is inferred from `items`. `React.memo` and `forwardRef` return non-generic types, so the generic is erased; recover it with a cast: `React.memo(List) as typeof List`.

</details>

<details>
<summary>TypeScript types vanish at runtime. How do you make API data type-safe anyway?</summary>

Parse it with a runtime schema (Zod, Valibot) and derive the static type with `z.infer`. The parse step throws or returns an error on mismatched data, so everything downstream really has the type you declared.

</details>

<details>
<summary>How would you type a Button component that accepts all native button props plus a `variant`?</summary>

`type Props = React.ComponentProps<"button"> & { variant?: "primary" | "ghost" }`, then destructure `variant` and spread `...rest` onto the `<button>`. Use `Omit` if one of your props conflicts with a native attribute.

</details>

## Related

- [[javascript/typescript-basics]] for the type-system fundamentals used here
- [[javascript/typescript-generics]] for generics in depth, including constraints
- [[javascript/typescript-narrowing]] for how discriminated unions narrow
- [[javascript/typescript-advanced-types]] for mapped, conditional and utility types
- [[react-state]] for the hooks being typed
- [[react-context-reducer]] for typed context and reducers
- [[custom-hooks]] for typed return tuples
- [[react-19-features]] for the React 19 ref and type changes
