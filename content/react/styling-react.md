---
title: "Styling React apps"
summary: "Every major way to style React: plain CSS, CSS Modules, utility CSS with Tailwind, CSS-in-JS (runtime and zero-runtime), inline styles, Sass, component libraries such as shadcn/ui and MUI, plus accessibility basics."
parent: null
order: 130
level: beginner
tags: [react, css, tailwind, styling]
updated: 2026-12-08
sources:
  - https://react.dev/learn#adding-styles
  - https://tailwindcss.com/docs
  - https://ui.shadcn.com/docs
  - https://mui.com/material-ui/getting-started/
  - https://github.com/css-modules/css-modules
  - https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics
---

## TL;DR

React does not ship a styling system: a component renders elements, and you style them with ordinary CSS delivered in one of several ways. The main options are global CSS, **CSS Modules** (scoped class names), **utility-first CSS** such as Tailwind, **CSS-in-JS** (styles written in JavaScript), and prebuilt **component libraries**. Pick based on team size, server-rendering needs and how much design you want to own, and always keep accessibility (contrast, focus rings, reduced motion) in mind.

## Core idea

### The problem all styling tools solve

CSS has one global namespace. A rule `.button { color: red }` in one file affects every `.button` in the app. In a large React app with hundreds of components this causes three recurring problems:

- **Name collisions**: two teams both write `.card`.
- **Dead code**: nobody dares delete a rule because something somewhere might use it.
- **Dynamic styling**: a component's look depends on props or state (`variant="danger"`, `isActive`), and plain CSS cannot see JavaScript values.

Every approach below is a different answer to "how do I scope styles to a component and make them react to props?". In React you attach a CSS class with the `className` prop (not `class`, because `class` is a reserved word in JavaScript) or inline styles with the `style` prop.

```tsx
// className takes a string of class names; style takes an object with camelCased keys
<button className="btn btn-primary" style={{ marginTop: 8, backgroundColor: "teal" }}>
  Save
</button>
```

### Type 1: plain global CSS (and Sass)

You write a `.css` file and import it once, usually in the root. In Next.js App Router, global CSS may be imported only from layouts or the root layout (`app/layout.tsx`).

- **How it works**: the bundler extracts the CSS to a stylesheet; class names are global.
- **Sass/SCSS**: a CSS preprocessor adding variables, nesting and mixins. Modern CSS now has native nesting and custom properties, so Sass is less necessary than it was; it still works in Vite and Next.js after installing `sass`.
- **Best for**: resets, typography, design tokens (CSS custom properties such as `--color-brand`), and small projects.
- **Trade-off**: no scoping. Use a naming convention such as **BEM** (`block__element--modifier`) to avoid collisions.

### Type 2: CSS Modules

A **CSS Module** is a normal CSS file named `Button.module.css`. The build tool rewrites every class name to a unique one (for example `Button_primary__3xK9a`) and gives you an object mapping your names to the generated names.

```tsx
import styles from "./Button.module.css";

export function Button({ danger, children }: { danger?: boolean; children: React.ReactNode }) {
  // styles.btn is the scoped, generated class name
  return <button className={`${styles.btn} ${danger ? styles.danger : ""}`}>{children}</button>;
}
```

- **Scoping**: automatic and local by default. Use `:global(.something)` to opt out.
- **Dynamic styles**: toggle class names, or set CSS custom properties through the `style` prop and read them in CSS (`background: var(--bg)`).
- **Runtime cost**: none, it is static CSS.
- **Best for**: teams that like writing real CSS, server-rendered apps, and long-lived codebases. Supported out of the box by Vite, Next.js, Create React App-style setups.

### Type 3: utility-first CSS (Tailwind CSS)

**Tailwind CSS** provides thousands of tiny single-purpose classes (`p-4`, `flex`, `text-sm`, `hover:bg-blue-600`) that you compose directly in markup. A build step scans your source files for class names and generates only the CSS actually used, so the output is small.

```tsx
export function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
      {children}
    </span>
  );
}
```

Key facts (Tailwind v4, current as of December 2026):

- Tailwind v4 is configured mainly in CSS (`@import "tailwindcss";` and an `@theme` block for design tokens) rather than a JavaScript config file, and uses a faster engine. Verify exact setup against the docs for the version you install.
- **Variants** are prefixes: `hover:`, `focus-visible:`, `md:` (responsive), `dark:` (dark mode), `disabled:`.
- **Do not build class names dynamically**: `` `bg-${color}-500` `` is invisible to the scanner and the CSS is never generated. Use complete strings in a lookup object.
- Merge conditional classes with helpers: `clsx` joins truthy values, `tailwind-merge` resolves conflicts (`px-2 px-4` becomes `px-4`). The popular combination is a `cn()` helper.
- **Variants of a component** are often modeled with `class-variance-authority` (CVA).
- **Best for**: fast iteration, consistent spacing/colour scales, and design systems built from small components. **Trade-off**: long class strings; you must extract components (not `@apply` everywhere) to avoid repetition.

### Type 4: CSS-in-JS

**CSS-in-JS** means writing styles in JavaScript/TypeScript and letting a library produce class names and inject CSS. There are two very different sub-families.

**Runtime CSS-in-JS** (styled-components, Emotion): styles are computed in the browser while the component renders, then injected into the document head as style elements.

```tsx
import styled from "styled-components";

// Tagged template literal; props can drive the CSS
const Button = styled.button<{ $danger?: boolean }>`
  padding: 8px 16px;
  background: ${(p) => (p.$danger ? "crimson" : "teal")};
`;
```

- Pros: styles live next to the component, full power of JavaScript for theming, dynamic props are trivial.
- Cons: runtime cost on every render, extra work to support server rendering, and poor fit with **React Server Components** because the libraries rely on context and client-side hooks. Many Next.js App Router projects therefore avoid runtime CSS-in-JS. styled-components has been in maintenance mode since 2025, so check its status before choosing it for a new project.

**Zero-runtime CSS-in-JS** (vanilla-extract, Panda CSS, StyleX, Linaria): you write styles in TypeScript, but they are compiled to static CSS files at build time.

- Pros: type-safe styles, no runtime cost, compatible with server components.
- Cons: more build tooling, and truly dynamic values need CSS variables.

### Type 5: inline styles

The `style` prop takes an object. Values are applied directly to the element.

- Good for: genuinely dynamic values (`style={{ width: `${percent}%` }}`, a computed transform, a CSS variable).
- Not possible with inline styles: pseudo-classes (`:hover`), media queries, pseudo-elements, keyframes. Anything needing those must go in CSS.
- Specificity: inline styles beat most selectors, which makes overrides painful. Use sparingly.

### Type 6: component libraries

A **component library** gives you finished, accessible components (dialog, select, date picker) so you do not build them from scratch. There are three styles of library:

| Style | Examples | You get | You own |
| --- | --- | --- | --- |
| Styled, installed as a dependency | MUI (Material UI), Ant Design, Chakra UI, Mantine | Complete, themed components | Theme overrides only |
| Headless (behaviour without styles) | Radix UI, React Aria, Headless UI, Ark UI | Accessibility, keyboard handling, focus management | All the styling |
| Copy-into-your-repo | shadcn/ui | Source code for components built on Radix/Base UI primitives and styled with Tailwind | The code itself |

- **MUI** implements Google's Material Design, themed through a `ThemeProvider`. Fast to start, large bundle surface, and its default look is recognisable.
- **shadcn/ui** is not an npm package of components. A CLI (`npx shadcn@latest add button`) copies component source into your `components/ui` folder; you edit it freely. It pairs with Tailwind and uses the `cn()` helper.
- **Headless** libraries solve the hard part (a11y and interaction) and leave visuals to you.

### Responsive design and theming

- **Mobile first**: write base styles for small screens, then widen with `min-width` media queries (Tailwind: `md:`, `lg:`).
- **Container queries** (`@container`) let a component respond to its parent's width, and are supported in all current browsers.
- **Dark mode**: either follow `prefers-color-scheme` or toggle a `class`/`data-theme` attribute on `<html>`. Define colours as CSS custom properties and swap the values per theme; a no-flash script or cookie avoids a flash of the wrong theme on load.
- **Design tokens**: named values (colour, spacing, radius, font size) held as CSS variables so every approach above can share them.

### Accessibility basics for styling

Styling can break accessibility more easily than markup can. Minimum checklist:

- **Contrast**: WCAG 2.2 AA needs 4.5:1 for normal text and 3:1 for large text and UI component boundaries.
- **Focus visibility**: never `outline: none` without a replacement. Use `:focus-visible` to show a ring for keyboard users only.
- **Do not rely on colour alone** to convey state (add an icon or text for errors).
- **Respect `prefers-reduced-motion`** by disabling or shortening animations.
- **Text must scale**: use `rem`, not `px`, for font sizes so browser zoom and user font preferences work.
- **Hit targets**: aim for at least 24x24 CSS pixels (WCAG 2.2 minimum), ideally 44x44 on touch.

See [[react-accessibility]] for markup, ARIA and focus management.

## Explained simply

Think of a restaurant kitchen with a shared pantry. Global CSS is one pantry everybody grabs from: fast, but someone eventually uses your labelled jar. CSS Modules give each cook (component) a private shelf with automatically unique labels. Tailwind is a wall of pre-measured ingredient sachets: you combine them right at the stove without a recipe card. CSS-in-JS is cooking from a recipe written by the chef on the order ticket itself, flexible but the chef has to read it every time unless it was prepared in advance (zero-runtime). A component library is a meal kit: finished parts that you assemble.

```mermaid
flowchart TD
  A["Need to style React components"] --> B{"Need finished components?"}
  B -- "Yes, fast" --> C["Styled library: MUI, Mantine"]
  B -- "Yes, own the code" --> D["shadcn/ui + Tailwind"]
  B -- "No" --> E{"Prefer writing CSS files?"}
  E -- "Yes" --> F["CSS Modules"]
  E -- "No" --> G{"Server components or SSR?"}
  G -- "Yes" --> H["Tailwind or zero-runtime CSS-in-JS"]
  G -- "No" --> I["Any, including runtime CSS-in-JS"]
```

## Example

### Example 1: one Button, three ways

```tsx
// 1) CSS Module  (Button.module.css has .btn { padding: 8px 16px } and .danger { background: crimson })
import styles from "./Button.module.css";
export const A = ({ danger }: { danger?: boolean }) => (
  <button className={[styles.btn, danger && styles.danger].filter(Boolean).join(" ")}>Save</button>
);

// 2) Tailwind with a typed variant lookup (complete class strings, so the scanner sees them)
const variants = {
  primary: "bg-teal-600 text-white hover:bg-teal-700",
  danger: "bg-red-600 text-white hover:bg-red-700",
} as const;
export const B = ({ variant = "primary" }: { variant?: keyof typeof variants }) => (
  <button className={`rounded px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 ${variants[variant]}`}>
    Save
  </button>
);

// 3) Inline style only for a genuinely dynamic value
export const C = ({ pct }: { pct: number }) => (
  <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 bg-gray-200">
    <div className="h-2 bg-teal-600" style={{ width: `${pct}%` }} />
  </div>
);
```

### Example 2: the `cn()` helper used by shadcn/ui

```ts
// lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// clsx: join conditionals; twMerge: later Tailwind classes win over earlier conflicting ones
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// cn("px-2 py-1", true && "px-4", false && "hidden")  ->  "py-1 px-4"
```

### Example 3: adding a shadcn/ui component

```bash
$ npx shadcn@latest init          # asks for style and base colour, writes components.json
$ npx shadcn@latest add button    # copies components/ui/button.tsx into your repo
```

```tsx
import { Button } from "@/components/ui/button";
export default function Page() {
  return <Button variant="outline" size="sm">Click</Button>; // variants come from CVA inside the file you now own
}
```

### Comparison of approaches

| Approach | Scoping | Runtime cost | Works with Server Components | Dynamic props | Learning curve |
| --- | --- | --- | --- | --- | --- |
| Global CSS / Sass | None (convention) | None | Yes | Via classes/variables | Low |
| CSS Modules | Automatic | None | Yes | Class toggling, CSS variables | Low |
| Tailwind | Utility classes | None | Yes | Conditional class strings | Medium (vocabulary) |
| Runtime CSS-in-JS | Automatic | Yes | Poor (client components only) | Excellent | Medium |
| Zero-runtime CSS-in-JS | Automatic | None | Yes | Via CSS variables | Medium-high |
| Inline `style` | Per element | Small | Yes | Excellent | Low (limited features) |
| Styled library (MUI) | Library-managed | Some | Mostly client components | Theme and `sx` prop | Medium |
| shadcn/ui | Tailwind | None | Yes (many parts are client) | CVA variants | Medium |

## Pitfalls

- **Dynamic Tailwind class names** like `` `text-${color}-500` `` produce no CSS. Map to full class strings instead.
- **Removing focus outlines** (`outline: none`) leaves keyboard users blind. Replace with a visible `:focus-visible` style.
- **Using `class` instead of `className`** in JSX; React warns but it is a frequent beginner error. Likewise inline `style` needs an object, not a string.
- **Mixing many approaches** in one app (some Modules, some Tailwind, some styled-components) doubles the mental load and the bundle. Choose one primary system and use exceptions deliberately.
- **Runtime CSS-in-JS with React Server Components** fails or forces `"use client"` everywhere. Prefer static CSS approaches in App Router apps.
- **Specificity wars**: heavy `!important` use signals a structural problem. Tailwind's `!` modifier and CSS `@layer` are cleaner ways to control order.
- **Contrast failures in dark mode**: a palette that passes in light mode can fail in dark mode. Test both.
- **Importing a whole component library** without tree-shaking friendly imports bloats bundles; check bundle size.

> **Note:** A library's popularity changes quickly. Treat "what is trending" as a hint and check maintenance status (recent releases, React 19 support) before adopting a styling dependency.

## Revision questions

<details>
<summary>Why do CSS Modules avoid class-name collisions?</summary>

The build tool rewrites each local class name to a unique generated name (for example `Button_btn__x7Qa2`) and exports a mapping object you import as `styles`. Two components can both define `.card` and they never clash because the compiled names differ.

</details>

<details>
<summary>Why does `bg-${color}-500` not work in Tailwind?</summary>

Tailwind generates CSS by statically scanning source files for complete class-name strings. A string assembled at runtime is never seen, so no CSS rule exists for it. Use full class names, for example a lookup object `{ red: "bg-red-500", blue: "bg-blue-500" }`.

</details>

<details>
<summary>What is the difference between runtime and zero-runtime CSS-in-JS, and why does it matter for Next.js App Router?</summary>

Runtime libraries (styled-components, Emotion) compute and inject styles while components render in the browser, relying on client-side context. Zero-runtime tools (vanilla-extract, Panda, StyleX) compile to static CSS at build time. Server Components cannot use client hooks or context, so runtime libraries force client components and add overhead; static CSS approaches fit RSC naturally.

</details>

<details>
<summary>How is shadcn/ui different from MUI?</summary>

MUI is an npm dependency of prebuilt, themed components you configure through a theme. shadcn/ui is a CLI that copies component source code (built on headless primitives and styled with Tailwind) into your repository, so you own and can modify every line, at the cost of maintaining them.

</details>

<details>
<summary>Name four accessibility concerns that are specifically about CSS.</summary>

Colour contrast (4.5:1 for body text under WCAG AA), visible keyboard focus (`:focus-visible`), not conveying meaning by colour alone, and honouring `prefers-reduced-motion`. Also use relative units so text scales with user settings.

</details>

<details>
<summary>When is an inline `style` prop the right tool?</summary>

For values that are truly computed at runtime, such as a progress bar width, a transform from drag coordinates, or setting a CSS custom property. It cannot express pseudo-classes or media queries, so everything else belongs in a stylesheet or utility classes.

</details>

## Related

- [[react-accessibility]] for markup, ARIA and focus handling that styling must not break
- [[react-fundamentals]] for JSX, props and the `className`/`style` basics
- [[react-typescript]] for typing variant props and polymorphic components
- [[react-server-components]] for why runtime CSS-in-JS conflicts with server components
- [[nextjs-app-router]] for where global CSS and CSS Modules are allowed
- [[javascript/browser-rendering]] for how the browser turns CSS into pixels
- [[react-performance]] for the cost of runtime styling and bundle size
