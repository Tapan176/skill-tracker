---
title: "React fundamentals: components, JSX and props"
summary: "What React is and how you build with it: components as functions returning JSX, props and children, composition over inheritance, rendering lists with stable keys and conditional rendering, in React 19."
parent: null
order: 10
level: beginner
tags: [react, jsx, components, props]
updated: 2026-12-09
sources:
  - https://react.dev/learn
  - https://react.dev/learn/writing-markup-with-jsx
  - https://react.dev/learn/passing-props-to-a-component
  - https://react.dev/learn/rendering-lists
  - https://react.dev/learn/conditional-rendering
  - https://react.dev/learn/keeping-components-pure
---

## TL;DR

**React** is a JavaScript library for building user interfaces out of small, reusable functions called **components**. Each component takes inputs (**props**) and returns a description of the screen (**JSX**). You describe what the UI should look like for the current data, and React works out how to update the browser. Lists need stable `key`s, and components must be **pure**: same inputs, same output, no side effects while rendering.

## Explained simply

### The problem, before any jargon

A web page is a tree of elements that the browser keeps in memory, called the **DOM**. Without a library, you change a page by giving it instructions one at a time: find this list, add a row, change that price, hide this button. That style is called **imperative**. It works for a small page, but as the app grows you end up with dozens of places that each poke at the page, and sooner or later the screen and your data disagree: the cart says 3 items while the badge still says 2.

React flips the job around. You write a function that says "given this data, the screen looks like this". When the data changes, React calls the function again, compares the new description with the old one, and changes only the parts of the real page that differ. That style is called **declarative**: you describe the result, not the steps. This topic targets React 19.

### The picture to keep in your head

Think of a bakery with cookie cutters.

- A **component** is a cookie cutter: a JavaScript function, with a name that starts with a capital letter, that returns a description of part of the screen. `ProductCard` is one cutter.
- **Props** (short for properties) are the dough you press into it. They are the inputs a parent hands to a component, written like HTML attributes: `<ProductCard product={mug} />`. Same cutter, different dough, different cookie. A component only reads its props; it never changes them.
- The description the cutter produces is written in **JSX**, a syntax that looks like HTML inside JavaScript. A build tool turns each tag into a function call that returns a plain object, a **React element**, describing one piece of the page. JSX is not HTML: you write `className` instead of `class`, close every tag, and put any JavaScript expression inside `{ }`.
- A baker can put other cutters inside a tray. A `Card` component can draw a border and a title and leave a hole for whatever you put between its tags, which arrives as the special **`children`** prop. Building big things by nesting small ones like this is **composition**.
- A good cutter gives the same cookie every time you use the same dough. React needs components to be **pure**: same props in, same JSX out, and nothing outside the function is changed while it runs. React may call a component twice or skip a call, so anything that changes the outside world (a network call, a counter in another file) belongs in an event handler or an effect, not in the function body.

The analogy breaks in one place: a cookie, once cut, is done. A React element is thrown away and recreated on every render; React keeps the real page node and only updates it.

### Step by step: rendering a one-item product list

Take this code from the topic:

```tsx
function ProductCard({ product }) {
  return (
    <li className="card">
      <strong>{product.name}</strong> ${product.price.toFixed(2)}
      {product.inStock ? <span> In stock</span> : <span> Sold out</span>}
    </li>
  );
}

function ProductList({ products }) {
  if (products.length === 0) return <p>No products yet.</p>;
  return <ul>{products.map(p => <ProductCard key={p.id} product={p} />)}</ul>;
}
```

Render it with `products = [{ id: "a1", name: "Mug", price: 9.5, inStock: true }]`:

1. React calls `ProductList` with props `{ products: [...] }`.
2. `products.length` is 1, so the early return for an empty list is skipped.
3. `products.map` runs once and produces one `<ProductCard key="a1" product={mug} />` element.
4. React sees a capitalised tag, so it calls `ProductCard` with `{ product: mug }`. (The `key` is used by React and is not passed in as a prop.)
5. Inside, `{product.name}` becomes `Mug`, and `price.toFixed(2)` turns `9.5` into `9.50`.
6. `inStock` is true, so the ternary (`condition ? a : b`) picks `<span> In stock</span>`.
7. React turns the finished description into real page nodes:

```html
<ul><li class="card"><strong>Mug</strong> $9.50<span> In stock</span></li></ul>
```

If you later call it with an empty array, step 2 takes the early return and the page shows "No products yet." instead. That is **conditional rendering**: ordinary `if`, `?:` and `&&` deciding what to return.

### Why lists need keys

When a list re-renders, React must work out which old row matches which new row. The **key** is a name tag for each item: a string or number, unique among its siblings, that stays the same for the same item across renders.

Say a list has three rows with text inputs, each showing the name the user typed: Ada, Bo, Cy. You delete Ada.

| Key choice | Keys before | Keys after | What React concludes |
| --- | --- | --- | --- |
| Array index | 0, 1, 2 | 0, 1 | Row 2 was deleted; rows 0 and 1 stayed. Ada's input is reused for Bo's data, so typed text appears on the wrong row. |
| Item id | ada, bo, cy | bo, cy | Row "ada" was deleted. Bo and Cy keep their own inputs. |

So use an id from your data. Never generate a key during render (`Math.random()`), because every row then looks new every time and loses its state.

### Two small traps that follow from "it is just JavaScript"

- `{items.length && <List />}` shows a literal `0` when the list is empty, because `0` is falsy, `&&` returns it, and React prints numbers. Write `items.length > 0 && <List />`.
- A lowercase tag such as `<card />` is treated as an unknown HTML element, not your `Card` component. The capital letter is how React tells them apart.

### How you will use this

- Split the screen into components the way you would describe it out loud: a header, a list, a card in the list.
- Pass data down as props; pass functions down as props when a child needs to tell its parent something happened.
- Use `children` for wrappers like cards, dialogs and page layouts.
- Give every item in a mapped list a stable key from your data.
- Keep the component body free of side effects, so calling it twice is harmless.

## Core idea

### The problem React solves

In plain JavaScript you build a page **imperatively**: find an element, change its text, add a class, remove a child. As an app grows, keeping the DOM in sync with your data becomes the main source of bugs.

React is **declarative**. You write a function that says "given this data, the UI looks like this". When the data changes, you run the function again and React updates only the parts of the real **DOM** (the browser's tree of page elements) that differ. You never write "find that button and disable it"; you write "the button is disabled when `isSaving` is true".

Versions: this note targets **React 19** (stable since December 2024). Everything here also works in React 18 unless marked.

### Components

A **component** is a JavaScript function whose name starts with a capital letter and which returns something React can render (usually JSX, but also strings, numbers, `null`, or arrays of those).

```tsx
function Greeting() {
  return <h1>Hello</h1>;
}
```

You use it like an HTML tag: `<Greeting />`. A capitalised tag means "component"; a lowercase tag (`<div>`) means a built-in DOM element. That is why component names must be capitalised.

Components nest, forming a **component tree**. The top is the **root**, which you attach to a DOM node once:

```tsx
import { createRoot } from "react-dom/client";
createRoot(document.getElementById("root")!).render(<App />);
```

```mermaid
flowchart TD
  App --> Header
  App --> Main
  Main --> ProductList
  ProductList --> ProductCard1["ProductCard"]
  ProductList --> ProductCard2["ProductCard"]
  App --> Footer
```

### JSX

**JSX** is a syntax extension that lets you write markup inside JavaScript. A build tool (Babel, SWC, esbuild, TypeScript) compiles it to function calls. `<h1 className="title">Hi</h1>` becomes roughly `jsx("h1", { className: "title", children: "Hi" })`, which returns a plain JavaScript object (a **React element**) describing the node. JSX is not HTML; it has stricter rules:

1. **Return a single root.** Wrap siblings in a parent element or a **Fragment**: `<>...</>`.
2. **Close every tag.** `<img />`, `<br />`, `<input />`.
3. **camelCase attributes.** `className` (not `class`), `htmlFor`, `onClick`, `tabIndex`. `aria-*` and `data-*` stay hyphenated.
4. **`{}` is a window into JavaScript.** Inside it you can put any expression: `{user.name}`, `{count + 1}`, `{items.map(...)}`. Not statements like `if` or `for`.
5. **Styles are objects.** `style={{ color: "red", fontSize: 14 }}`: outer braces are the JSX escape, inner braces are the object.
6. **Text is escaped.** `{userInput}` is safe against HTML injection by default because React inserts it as text, not markup. The escape hatch `dangerouslySetInnerHTML` is named to scare you.

### Props

**Props** (properties) are the inputs to a component, passed like HTML attributes and received as one object argument. They are **read-only**: a component must never modify its own props.

```tsx
type AvatarProps = { name: string; size?: number };

function Avatar({ name, size = 40 }: AvatarProps) {
  return <img alt={name} width={size} height={size} src={`/img/${name}.png`} />;
}

<Avatar name="ada" size={64} />
```

Points to notice:

- Destructuring in the parameter list plus default values (`size = 40`) is the common style. Defaults apply when the prop is `undefined`, not `null`.
- Strings can be passed as `name="ada"`; everything else needs braces: `size={64}`, `active={true}`, `user={user}`. A bare `<Tab active />` means `active={true}`.
- `{...props}` spreads an object into props. Handy for wrappers, but spreading everything hides what a component accepts.
- Functions are props too. This is how a child tells a parent something happened (`onSelect={handleSelect}`); see [[react-state]].

### Children and composition

Whatever you put between a component's tags arrives as the special `children` prop:

```tsx
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

<Card title="Profile">
  <Avatar name="ada" />
  <p>Mathematician</p>
</Card>
```

`React.ReactNode` is the TypeScript type for "anything renderable". **Composition** means building complex UIs by combining simple components and passing them in as `children` or as other props, instead of inheritance. A `Card` does not need to know what is inside it. You can also pass elements via named props (`<Layout sidebar={<Nav />} content={<Feed />} />`), often called the **slot** pattern. Composition is also the cure for **prop drilling** (passing props through many layers that do not use them): render the deep component higher up and pass it down as `children`.

### Purity

React expects rendering to be a **pure function** of props and state: same inputs, same JSX, and no side effects during render (no mutating outside variables, no network calls, no `Math.random()`/`Date.now()` in output, no writing to the DOM). This is what lets React skip, repeat, pause and reorder renders safely. Creating new local objects during render is fine; mutating something that existed before render is not. Side effects belong in event handlers or `useEffect` ([[react-effects]]).

### Conditional rendering

JSX has no `if` attribute; you use ordinary JavaScript:

```tsx
function Status({ user, isLoading }: { user: User | null; isLoading: boolean }) {
  if (isLoading) return <Spinner />;          // early return
  if (!user) return <LoginButton />;
  return (
    <p>
      {user.name} {user.isAdmin && <Badge />}  {/* && short-circuit */}
      {user.unread > 0 ? <Count n={user.unread} /> : null} {/* ternary */}
    </p>
  );
}
```

`null`, `undefined`, `true` and `false` render nothing. Beware that `0` and `NaN` **do** render: `{items.length && <List />}` prints a literal `0` when the list is empty. Write `{items.length > 0 && <List />}`.

### Rendering lists and keys

Render an array by mapping data to elements:

```tsx
<ul>
  {todos.map(todo => (
    <li key={todo.id}>{todo.text}</li>
  ))}
</ul>
```

The **key** is a string or number that identifies each item among its siblings. React uses it to match items between renders, so it can tell "this item moved" from "this item was deleted and a new one added". Rules:

- Keys must be **unique among siblings** (not globally) and **stable**: the same item must keep the same key across renders.
- Use an ID from your data (database id, UUID created when the item is created). Do not generate keys during render (`key={Math.random()}`): every render would remount every item, losing state and focus.
- The array index is acceptable only when the list is static and never reordered, filtered or inserted into.
- `key` is not passed to the component as a prop. If the child needs the id, pass it separately.
- Key goes on the outermost element returned by `map`. For fragments use `<Fragment key={id}>`.

Keys have a second use: changing a component's `key` forces React to discard and recreate it, resetting its state. More in [[react-rendering]].

```mermaid
flowchart LR
  A["Data array"] -->|map| B["Array of elements with keys"]
  B --> C["React matches by key"]
  C --> D["Minimal DOM updates"]
```

### Kinds of components

- **Function components**: plain functions returning JSX; the standard since hooks (16.8). Everything else in these notes uses them.
- **Class components**: `class X extends React.Component` with `render()` and lifecycle methods. Legacy but still supported; the one place you still need a class is an **error boundary** (`componentDidCatch`).
- **Presentational vs container components**: a convention, not an API. Presentational components only turn props into JSX; containers fetch data or hold state and pass it down. Hooks mostly replaced the container layer.
- **Higher-order components (HOCs)**: a function that takes a component and returns an enhanced one (`withRouter(Page)`). Mostly replaced by hooks.
- **Controlled vs uncontrolled components**: whether React state (controlled) or the DOM (uncontrolled) owns an input's value.
- **Fragments and wrappers**: `<>...</>` groups children without an extra DOM node; **portals** render children elsewhere in the DOM (modals).
- **Server vs client components**: server components run only on the server and ship no JS; client components (`"use client"`) run in the browser and can use state and effects.
- **Memoized components**: `memo(Component)` skips re-rendering when props are unchanged.

| Kind | State and hooks | Runs where | Use today |
| --- | --- | --- | --- |
| Function | Yes | Client (or server) | Default |
| Class | `this.state` | Client | Error boundaries, legacy code |
| HOC | Wraps others | Client | Rare; prefer hooks |
| Server component | No | Server | Data-heavy, non-interactive UI |
| Client component | Yes | Browser | Interactive UI |

## Example

### 1. A small product list with props, children, conditionals and keys

```tsx
type Product = { id: string; name: string; price: number; inStock: boolean };

function ProductCard({ product }: { product: Product }) {
  return (
    <li className="card">
      <strong>{product.name}</strong> ${product.price.toFixed(2)}
      {product.inStock ? <span> In stock</span> : <span> Sold out</span>}
    </li>
  );
}

export default function ProductList({ products }: { products: Product[] }) {
  if (products.length === 0) return <p>No products yet.</p>;
  return (
    <ul>
      {products.map(p => (
        <ProductCard key={p.id} product={p} />
      ))}
    </ul>
  );
}
```

Rendering `<ProductList products={[{ id: "a1", name: "Mug", price: 9.5, inStock: true }]} />` produces:

```html
<ul><li class="card"><strong>Mug</strong> $9.50<span> In stock</span></li></ul>
```

### 2. The impure component bug

```tsx
let guestCount = 0;               // module-level variable
function Guest() {
  guestCount = guestCount + 1;    // mutates outside state during render: impure
  return <h2>Guest #{guestCount}</h2>;
}
```

In development, **StrictMode** (see [[react-rendering]]) renders components twice to expose this. You would see `Guest #2, #4, #6` instead of `#1, #2, #3`. Fix: pass the number in as a prop.

```tsx
function Guest({ n }: { n: number }) {
  return <h2>Guest #{n}</h2>;
}
```

### 3. Key bug demonstration

```tsx
// Each row has an uncontrolled input. Remove the first item from `items`.
{items.map((item, index) => (
  <li key={index}><input defaultValue={item.name} /></li>   // BAD: index key
))}
```

After deleting item 0, React sees keys 0 and 1 (previously 0, 1, 2). It reuses the first `<input>` (still showing the old text the user typed) for what is now item 1. Using `key={item.id}` makes React delete the correct row and keep each input attached to its own data.

### Comparison: ways to give a component content

| Mechanism | Use when | Example |
| --- | --- | --- |
| Plain prop | Simple data | `<Avatar name="ada" />` |
| `children` | One main content area | `<Card>...</Card>` |
| Element-valued props (slots) | Several distinct regions | `<Layout sidebar={<Nav />} />` |
| Render prop (function as prop) | Parent must supply data to the injected UI | `<List renderItem={i => <Row i={i} />} />` |

## Pitfalls

- **Lowercase component names.** `<card />` is treated as an unknown DOM tag, not your `Card` component.
- **Mutating props or other pre-existing objects in render** (`props.items.sort()` sorts the parent's array in place). Copy first: `[...props.items].sort()` or `props.items.toSorted()`.
- **Index or random keys** on dynamic lists cause lost input state, wrong animations and wasted work.
- **Rendering `0`.** `{count && <X />}` shows `0` when `count` is 0. Use a boolean condition.
- **Defining components inside components.** A function declared inside another component's body is a new function every render, so React sees a different component type and remounts it, destroying its state. Declare components at module level.
- **Spreading everything.** `<Button {...props} />` forwards unknown props to the DOM and hides your API; destructure what you use.
- **Calling a component like a function** (`{Greeting()}`) instead of `<Greeting />` bypasses React's tracking and breaks hooks.
- **Forgetting the keys warning means something.** "Each child in a list should have a unique key" is not noise.

> **Note:** In React 19, `ref` is an ordinary prop for function components (no `forwardRef` needed), and `<Context>` can be used directly as a provider. Both are covered in [[react-refs]] and [[react-context-reducer]]. The old `propTypes` and `defaultProps` for function components were removed in 19; use TypeScript and default parameter values.

## Revision questions

<details>
<summary>What is JSX and does the browser understand it?</summary>

JSX is a syntax extension that looks like HTML inside JavaScript. Browsers do not understand it; a compiler (Babel, SWC, esbuild, TypeScript) turns each tag into a `jsx()` call that returns a plain object called a React element. React then uses those objects to create or update real DOM nodes.

</details>

<details>
<summary>Why must React components be pure, and what counts as a side effect during render?</summary>

React may call a component more than once (StrictMode, concurrent rendering, discarded renders) and may skip calls, so output must depend only on props, state and context. Side effects during render include mutating variables or objects created outside the component, network requests, subscriptions, writing to the DOM, and reading non-deterministic values like `Math.random()` for output. These belong in event handlers or effects.

</details>

<details>
<summary>Why do list items need keys, and why is the array index usually a bad key?</summary>

Keys let React match elements between renders so it can reorder, insert and remove the right DOM nodes and preserve each item's state. An index identifies a position, not an item, so when the list is reordered, filtered or has insertions, state (such as input text) stays attached to the position and ends up on the wrong item. Use a stable unique id from the data.

</details>

<details>
<summary>What is the difference between props and state?</summary>

Props are inputs passed from a parent and are read-only for the receiving component. State is memory owned by the component itself that changes over time and triggers a re-render when updated. A parent's state is often passed to a child as props.

</details>

<details>
<summary>How do you share a layout (header, sidebar, footer) across pages without inheritance?</summary>

Use composition: write a `Layout` component that renders the fixed parts and a `children` prop (or named slot props) for the variable part, then wrap each page in it. React favours composition and props over class inheritance because it is more flexible and explicit.

</details>

<details>
<summary>What does `{items.length && <List />}` render when `items` is empty, and how do you fix it?</summary>

It renders the number `0`, because `0` is falsy so `&&` returns it, and React renders numbers. Use `items.length > 0 && <List />` or a ternary returning `null`.

</details>

## Related

- [[react-state]] for how components remember values and respond to events
- [[react-rendering]] for what React does with the elements you return
- [[react-effects]] for the correct place for side effects
- [[react-context-reducer]] for avoiding prop drilling at scale
- [[javascript/js-basics]] for the JavaScript you need (destructuring, arrow functions, array methods)
- [[javascript/typescript-basics]] for typing props
- [[javascript/dom-and-events]] for the DOM that React manages
