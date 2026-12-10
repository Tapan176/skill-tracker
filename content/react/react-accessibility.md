---
title: "Accessibility in React"
summary: "Making React apps usable by everyone: semantic HTML first, ARIA roles, states and live regions, focus management, keyboard navigation patterns, forms, route changes in SPAs, and automated plus manual testing."
parent: null
order: 160
level: intermediate
tags: [react, accessibility, a11y, aria]
updated: 2026-12-09
sources:
  - https://react.dev/learn/accessibility
  - https://www.w3.org/WAI/WCAG22/quickref/
  - https://www.w3.org/WAI/ARIA/apg/
  - https://developer.mozilla.org/en-US/docs/Web/Accessibility
  - https://github.com/dequelabs/axe-core
  - https://playwright.dev/docs/accessibility-testing
---

## TL;DR

**Accessibility (a11y)** means people with disabilities, and anyone using a keyboard, screen reader, zoom or voice control, can use your app. In React the order of preference is: use semantic HTML (`button`, `a`, `label`, `nav`, `main`), add ARIA only to fill gaps, make everything operable by keyboard with visible focus, manage focus when content changes (dialogs, route changes), and test with automated tools plus manual keyboard and screen-reader checks.

## Explained simply

### The problem, before any jargon

Many people do not use a website the way its developer does. Someone who is blind listens to the page through a **screen reader**, software that reads it aloud. Someone with a tremor or a broken arm uses only the keyboard. Someone with low vision zooms to 200%. If your app only works for a mouse and good eyesight, these people hit a wall: a "button" that cannot be reached with Tab, a form error nobody announces, a popup that traps them.

**Accessibility** (shortened to **a11y**: an "a", 11 letters, a "y") is the practice of making the app usable by all of them. The reference rulebook is **WCAG** (Web Content Accessibility Guidelines, version 2.2), and most laws and contracts ask for its middle level, **AA**. React does not make apps inaccessible on its own, but it makes it very easy to build everything out of clickable `<div>`s, and that is where most problems start.

### The picture to keep in your head

Picture your app as a building.

- Sighted mouse users walk in through the glass front doors and see every room.
- A screen reader user cannot see the rooms. They navigate by a spoken floor plan: "main area, heading Checkout, button called Pay, form with three fields". The browser builds this floor plan from your HTML, and it is called the **accessibility tree**. For each element it records a **role** (what it is: button, link, heading), an **accessible name** (what it is called) and a **state** (checked, expanded, disabled).
- **Semantic HTML** means using the element that already means what you want: `<button>` for actions, `<a href>` for links, `<label>` for form fields, `<nav>` and `<main>` for regions. These elements draw the floor plan correctly for free, and they come with keyboard behaviour built in.
- **ARIA** (Accessible Rich Internet Applications) is a set of attributes such as `aria-label` or `aria-expanded`. Think of them as handwritten sticky notes on doors. They change what the floor plan says, but they install no handles: they add **no behaviour**. If the note disagrees with the room, visitors get lost, so add notes only when no native element fits.
- A keyboard user moves from door to door with the Tab key. The door they are at right now has **focus**, and the visible ring around it is the **focus indicator**.
- **Focus management** is the staff member who walks a visitor to the right room after something changes (a dialog opens, the page changes), instead of leaving them in the lobby.
- A **live region** is the building's public address system: an element whose text changes are read aloud, used for messages like "Saved" or "Email is invalid".

### Step by step: fixing a save button

Here is a button a developer might write, and what each kind of user experiences.

```tsx
<div className="btn" onClick={save}><SaveIcon /></div>
```

1. **Mouse user** clicks the floppy-disk icon. It works.
2. **Keyboard user** presses Tab. Focus skips straight past it, because a `div` is not focusable. They cannot save at all.
3. **Screen reader user** explores the page. The accessibility tree shows a generic element with no name. They hear nothing that sounds like "save".
4. A first attempt at a fix adds `role="button"`. Now the screen reader says "button", but the element is still not focusable and pressing Enter or Space does nothing. The sticky note says "door", but there is no handle.
5. The real fix uses the native element and gives it a name:

```tsx
<button type="button" onClick={save} aria-label="Save draft">
  <SaveIcon aria-hidden="true" />
</button>
```

6. Now Tab reaches it, Enter and Space both trigger `save`, the screen reader announces "Save draft, button", and `aria-hidden="true"` stops the decorative icon from being read twice.

| Version | Focusable by Tab | Enter/Space work | Announced as |
| --- | --- | --- | --- |
| `div` with `onClick` | No | No | nothing useful |
| `div` with `role="button"` | No | No | "button" (no name) |
| `<button>` with `aria-label` | Yes | Yes | "Save draft, button" |

The lesson generalises: reach for the native element first, and treat ARIA as the last resort.

### Moving focus when React changes the screen

React re-renders change what is on screen, but they never move focus. You do that yourself, usually with a `ref`.

- **Dialogs**: when a modal opens, focus must go inside it, Tab must stay inside it (a **focus trap**), Esc must close it, and on close focus must return to the button that opened it. The native `<dialog>` element opened with `showModal()` does all of this for you.
- **Route changes**: in a single-page app, clicking a link does not reload the page, so a screen reader hears nothing. Update the page title and move focus to the new `h1`, or use a **route announcer** (Next.js has one built in).
- **Deleting the focused item**: if the user deletes a list row they were on, focus falls back to the top of the page. Move it to a neighbouring row.

### Forms and announcements

Every input needs a visible `<label htmlFor={id}>` (React uses `htmlFor`, not `for`), and `useId()` gives you a unique id per component instance. When validation fails, set `aria-invalid="true"` on the field, connect the message with `aria-describedby`, and write the message as text, not just a red border. For "Saved" or "3 results", keep an empty `<p role="status">` always rendered and change its text; a live region that appears at the same moment as its message is often not announced. Use `role="alert"` only for urgent errors, because it interrupts whatever is being read.

### Widgets with many parts

Tabs, menus and radio groups should be one Tab stop, and the arrow keys move inside them. The common trick is the **roving tabindex**: only the active item has `tabIndex={0}`, the rest have `-1`, and arrow keys move the zero. Rather than writing these by hand, use a headless component library (Radix UI, React Aria, Headless UI) that already follows the official keyboard patterns.

### How to spot it

- Unplug the mouse and Tab through a flow. If you get stuck, lose the focus ring, or cannot trigger something, it is broken.
- `onClick` on a `div` or `span` in a code review is a red flag.
- Icon-only buttons with no `aria-label`, or images with no `alt` (use `alt=""` for decorative ones).
- Errors shown only with colour, and toasts that a screen reader never mentions.
- Run the tools: `eslint-plugin-jsx-a11y` while coding, `getByRole` plus axe in component tests, `@axe-core/playwright` end to end. They catch only part of the problems, so also try VoiceOver (Cmd+F5 on macOS) or the free NVDA on Windows.

## Core idea

### Who this is for and what the standards say

Users include people who are blind (screen readers such as NVDA, JAWS, VoiceOver, TalkBack), have low vision (zoom, high contrast), cannot use a mouse (keyboard, switch devices, voice control), are deaf (captions), or have cognitive or motor differences. It also covers temporary and situational limits such as a broken arm or bright sunlight.

The reference standard is **WCAG** (Web Content Accessibility Guidelines), currently version 2.2, organised around four principles, **POUR**:

- **Perceivable**: text alternatives, captions, sufficient contrast, content that adapts to zoom.
- **Operable**: everything works with a keyboard, no keyboard traps, enough time, no seizure-inducing flashes, visible focus.
- **Understandable**: predictable navigation, clear labels, helpful error messages.
- **Robust**: works with assistive technologies, which means valid, semantic markup.

Conformance levels are A, AA and AAA; most laws and contracts (the European Accessibility Act, ADA-related litigation, Section 508) point to **AA**. This is practical, not optional: it is a legal requirement for many products and a frequent interview topic.

### How assistive technology sees your page: the accessibility tree

The browser builds an **accessibility tree** from the DOM: for each element a **role** (what it is: button, heading, link), an **accessible name** (what it is called), a **state** (expanded, checked, disabled) and a **description**. Screen readers read this tree, not the pixels. A `<div onClick>` styled like a button has role `generic`, no name, and no keyboard support, so it is invisible as a control.

### Rule 1: semantic HTML first

The first rule of ARIA is "do not use ARIA if a native element does the job". Native elements give role, keyboard handling and focus for free.

| Need | Use | Not |
| --- | --- | --- |
| Action | `<button type="button">` | `<div onClick>` |
| Navigation to a URL | `<a href>` (or Next.js `<Link>`, which renders an `<a>`) | `<span onClick={navigate}>` |
| Page regions | `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>` | a pile of `<div>` |
| Headings | `<h1>`...`<h6>` in order, one `h1` per page | bold text styled big |
| Lists | `<ul>`, `<ol>`, `<li>` | `<div>`s with bullets |
| Form fields | `<label>` + `<input>` | placeholder text as the label |
| Tables | `<table>`, `<th scope>` | grids of `div`s |
| Images | `<img alt>` | background images carrying meaning |

In React specifics: use `htmlFor` (not `for`) on labels, and `<Fragment>` (`<>...</>`) to avoid adding wrapper `div`s that break semantics such as `<dl>` or `<table>` structure.

### Rule 2: names, labels and alt text

Every interactive control needs an accessible name. Sources, in the order the browser computes them: `aria-labelledby`, `aria-label`, native label (`<label>`, `<legend>`, `alt`, text content), `title`.

- Icon-only button: `<button aria-label="Close"><XIcon aria-hidden="true" /></button>`.
- Image alt text: describe purpose, not appearance. Decorative image: `alt=""` so screen readers skip it.
- Links must make sense out of context: "Read the pricing guide", not "Click here".
- Use `useId()` to generate unique ids for label and description wiring, so component instances never collide (including under server rendering).

### Rule 3: ARIA, used sparingly

**ARIA (Accessible Rich Internet Applications)** attributes add or override accessibility information. Three categories:

- **Roles**: `role="dialog"`, `tab`, `tablist`, `tabpanel`, `menu`, `alert`, `status`, `switch`. Define what the element is.
- **States and properties**: `aria-expanded`, `aria-pressed`, `aria-checked`, `aria-selected`, `aria-disabled`, `aria-current="page"`, `aria-invalid`, `aria-required`, `aria-controls`, `aria-haspopup`.
- **Relationships and naming**: `aria-labelledby`, `aria-describedby`, `aria-label`, `aria-owns`.

Important: ARIA changes only what assistive tech is told. It adds **no behaviour**. `role="button"` on a `div` does not make it focusable or respond to Enter and Space; you must add `tabIndex={0}` and key handlers, which is exactly why a `<button>` is better. In JSX, ARIA attributes keep their hyphenated names (`aria-label`), unlike most camelCased props.

When ARIA is genuinely needed (custom widgets: combobox, tabs, tree, dialog), follow the **ARIA Authoring Practices Guide (APG)** patterns, or better, use a headless library (Radix UI, React Aria, Headless UI, Ark UI) that implements them correctly, as discussed in [[styling-react]].

### Rule 4: keyboard operability and focus

Everything a mouse can do must be possible with a keyboard:

- **Tab / Shift+Tab** moves between focusable elements in DOM order. Do not use a positive `tabIndex` (`tabIndex={5}`), which creates a confusing order. `tabIndex={0}` adds an element to the natural order; `tabIndex={-1}` makes it focusable by script only.
- **Enter** activates links and buttons; **Space** activates buttons and checkboxes; **Esc** closes dialogs and popovers; **arrow keys** move within composite widgets (tabs, menus, radio groups, listboxes).
- **Visible focus**: keep the browser's outline or style `:focus-visible` clearly (WCAG 2.2 adds a "focus appearance" idea and "focus not obscured" so sticky headers must not cover the focused item).
- **Skip link**: first focusable element `<a href="#main">Skip to content</a>` so keyboard users bypass repeated navigation.

#### Roving tabindex and `aria-activedescendant`

Composite widgets (a toolbar, a tab list) should be **one tab stop**, then arrows move inside. Two patterns:

1. **Roving tabindex**: only the active item has `tabIndex={0}`, the others `-1`; arrow keys move the zero and call `.focus()`.
2. **`aria-activedescendant`**: real focus stays on the container (for example a combobox input), and the attribute points to the id of the "virtually" active option.

### Rule 5: focus management in React

React re-renders do not move focus. You manage it with refs (see [[react-refs]]).

- **Dialogs and modals**: on open, move focus into the dialog (first field or the dialog itself); **trap** Tab inside; on close, **return focus** to the element that opened it. The native `<dialog>` element with `showModal()` handles the trap, Esc, inert background and top-layer for you, and has good support in all current browsers, so prefer it or a headless library.
- **Inert content**: the `inert` attribute makes a subtree unfocusable and hidden from AT; React 19 supports it as a boolean prop.
- **Newly revealed content**: if inserted content needs attention (an error summary), focus it with `ref.current?.focus()` (give it `tabIndex={-1}` if it is not natively focusable).
- **Deleting the focused element** (removing a list row) drops focus to `body`; move it to a sensible neighbour.

### Rule 6: live regions and announcing changes

Sighted users see an updated toast or counter; screen reader users hear nothing unless it is announced. A **live region** is an element whose content changes are announced.

| Use | Markup | Behaviour |
| --- | --- | --- |
| Important, urgent (errors) | `role="alert"` (implicit `aria-live="assertive"`) | interrupts current speech |
| Status updates (saved, 3 results) | `role="status"` (implicit `aria-live="polite"`) | waits for a pause |
| Custom | `aria-live="polite"` with `aria-atomic="true"` | you choose |

The live region container must exist in the DOM before you change its text, or some screen readers will not announce it. Render an empty `<div role="status">` always, and update its children.

### Rule 7: forms

- Every field has a visible `<label htmlFor>`; group related controls with `<fieldset><legend>`.
- Mark required fields with `required` or `aria-required="true"` and say so in text, not just with a red asterisk.
- Validation: set `aria-invalid="true"` on bad fields, link the message with `aria-describedby`, show messages in text (not colour alone), and move focus to the first invalid field or an error summary on failed submit.
- Use correct `type` (`email`, `tel`, `number`) and `autoComplete` tokens to help assistive tech and password managers.

### Rule 8: single-page apps and route changes

A full page load resets focus and announces the new title. A client-side route change does not, so a screen reader user may hear nothing. Mitigations:

- Update `document.title` on every route (Next.js `metadata` does this).
- Move focus to the new page's `h1` or main container after navigation, or use a route announcer. Next.js includes a built-in **route announcer** (a live region that reads the new page title or `h1`); React Router apps need to add something equivalent.
- Keep one `h1` and a logical heading outline per view.

### Colour, motion and zoom (the CSS side)

Contrast ratios (4.5:1 text, 3:1 large text and UI), not relying on colour alone, `prefers-reduced-motion`, and supporting 200% text zoom and reflow at 320 CSS pixels width (WCAG 1.4.10) are covered in [[styling-react]]. Target size at least 24x24 CSS pixels is new in WCAG 2.2 (2.5.8).

### Testing accessibility

Automated tools catch roughly a third to half of issues (a commonly quoted range, not a precise figure); manual testing is mandatory.

1. **Lint**: `eslint-plugin-jsx-a11y` flags missing `alt`, click handlers on non-interactive elements, invalid ARIA.
2. **Unit and component tests**: query with `getByRole` (see [[react-testing]]); add `jest-axe` or `vitest-axe` to run **axe-core** on rendered output.
3. **E2E**: `@axe-core/playwright` scans real pages: `new AxeBuilder({ page }).analyze()`.
4. **Browser tools**: Lighthouse accessibility audit, axe DevTools, the Accessibility panel in Chrome DevTools.
5. **Manual**: unplug the mouse and tab through every flow; zoom to 200%; run a screen reader (VoiceOver on macOS with Cmd+F5, NVDA on Windows is free); check with reduced-motion and high-contrast modes on.

```mermaid
flowchart LR
  A["Write semantic JSX"] --> B["Lint: jsx-a11y"]
  B --> C["Component tests: getByRole + axe"]
  C --> D["E2E: Playwright + axe"]
  D --> E["Manual: keyboard + screen reader"]
```

## Example

### Example 1: a button-like div versus a real button

```tsx
// Bad: no role, not focusable, no keyboard support, no name for icon
<div className="btn" onClick={save}><SaveIcon /></div>

// Good: native element supplies role, focus, Enter/Space; label supplies the name
<button type="button" onClick={save} aria-label="Save draft">
  <SaveIcon aria-hidden="true" />
</button>
```

### Example 2: an accessible form field with error and live status

```tsx
import { useId, useState } from "react";

export function EmailField() {
  const id = useId();                       // unique, SSR-safe
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.includes("@")) { setError("Enter an email address like name@example.com"); return; }
    setError(""); setStatus("Subscribed");
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <label htmlFor={id}>Email</label>
      <input
        id={id} type="email" autoComplete="email" required
        value={value} onChange={(e) => setValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      {error && <p id={`${id}-err`} role="alert">{error}</p>}
      <button type="submit">Subscribe</button>
      <p role="status">{status}</p>  {/* always rendered so updates are announced politely */}
    </form>
  );
}
```

### Example 3: a modal using the native dialog, with focus return

```tsx
import { useRef } from "react";

export function ConfirmDelete({ onConfirm }: { onConfirm: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => dialogRef.current?.showModal()}>Delete</button>
      {/* showModal() traps focus, makes the page inert, closes on Esc, and restores focus to the opener on close */}
      <dialog ref={dialogRef} aria-labelledby="del-title">
        <h2 id="del-title">Delete this item?</h2>
        <button onClick={() => { onConfirm(); dialogRef.current?.close(); }}>Delete</button>
        <button onClick={() => dialogRef.current?.close()} autoFocus>Cancel</button>
      </dialog>
    </>
  );
}
```

### Example 4: automated check with axe in a component test

```tsx
import { render } from "@testing-library/react";
import { axe } from "vitest-axe";

it("has no detectable a11y violations", async () => {
  const { container } = render(<EmailField />);
  expect(await axe(container)).toHaveNoViolations();
});
```

### Common widgets and their keyboard contract

| Widget | Role / native element | Keys |
| --- | --- | --- |
| Button | `<button>` | Enter, Space |
| Link | `<a href>` | Enter |
| Checkbox / switch | `<input type="checkbox">`, `role="switch"` | Space |
| Radio group | `<input type="radio">` with same `name` | Arrow keys move and select, one tab stop |
| Tabs | `tablist`, `tab`, `tabpanel` | Left/Right arrows, Home/End, Tab goes to panel |
| Menu | `menu`, `menuitem` | Arrow keys, Enter, Esc |
| Combobox | `combobox` + `listbox` | Arrows, Enter, Esc, typing filters |
| Dialog | `<dialog>` or `role="dialog"` | Tab trapped, Esc closes |
| Accordion | `<button aria-expanded>` per header | Enter, Space |

## Pitfalls

- **`div`/`span` with `onClick`** has no role, no focus, no keyboard support. Use `button` or `a`.
- **Placeholder as label**: it disappears on input and has weak contrast. Always use a real `<label>`.
- **Removing the focus outline** without a replacement makes keyboard use impossible.
- **Overusing ARIA**: wrong roles are worse than none. A common bug is `aria-label` on a plain `div` (ignored) or `role="button"` without keyboard handlers. "No ARIA is better than bad ARIA."
- **Skipped heading levels and multiple `h1`s** break navigation by headings; choose the level for meaning, then style with CSS.
- **Modals without focus management**: focus stays behind the dialog or is lost on close.
- **Live region created at the moment of the message**: not announced. Keep the container mounted.
- **Positive `tabIndex` values and keyboard traps** (focus enters a widget and cannot leave).
- **Colour as the only signal** for errors, status or required fields.
- **Autoplaying media and motion** without controls or a `prefers-reduced-motion` fallback.

> **Note:** Automated scanners cannot judge whether alt text is meaningful, whether focus order makes sense, or whether a custom widget really works with a screen reader. Treat them as a regression guard, never as proof of accessibility.

## Revision questions

<details>
<summary>What is the first rule of ARIA and why does it matter in React?</summary>

If a native HTML element or attribute provides the semantics and behaviour you need, use it instead of adding ARIA. Native `button`, `a`, `input` and `dialog` come with role, name, keyboard handling and focus. ARIA only changes what is announced and adds no behaviour, so `div role="button"` still needs tabIndex and key handlers you must write yourself.

</details>

<details>
<summary>How does a screen reader decide what to announce for a control?</summary>

It reads the browser's accessibility tree, which assigns each element a role, an accessible name, and states. The name is computed from `aria-labelledby`, `aria-label`, native labelling (`<label>`, `alt`, content) and finally `title`. Missing name or wrong role means the control is unannounced or mislabelled.

</details>

<details>
<summary>A user opens a modal and later closes it. What must your code guarantee about focus?</summary>

On open, focus moves inside the dialog and Tab is trapped within it (background inert). Esc closes it. On close, focus returns to the element that opened it. Using the native `<dialog>` with `showModal()` or a headless library handles all of this.

</details>

<details>
<summary>Why can client-side route changes be inaccessible and how do you fix it?</summary>

There is no page load, so screen readers neither announce the new page nor reset focus. Update `document.title`, move focus to the new `h1` or main region, or use a route announcer live region. Next.js ships a built-in route announcer; other routers need one added.

</details>

<details>
<summary>Difference between `role="alert"` and `role="status"`?</summary>

`alert` is an assertive live region that interrupts speech, for urgent errors. `status` is polite and waits until the screen reader is idle, for non-urgent updates such as "Saved". Both containers should already be in the DOM before their text changes so changes are announced.

</details>

<details>
<summary>How do you test accessibility in a React project?</summary>

Layered: `eslint-plugin-jsx-a11y` while coding, role-based queries and `axe` in component tests, `@axe-core/playwright` in E2E, Lighthouse in CI, and manual checks (keyboard-only walkthrough, screen reader, 200% zoom). Automation finds only a portion of issues, so manual testing is required.

</details>

## Related

- [[styling-react]] for contrast, focus styles and reduced motion
- [[react-testing]] for role-based queries and axe in tests
- [[react-refs]] for focusing elements imperatively
- [[react-forms]] for labelled, validated forms
- [[react-router]] for route-change handling in SPAs
- [[nextjs-app-router]] for the built-in route announcer and metadata titles
- [[javascript/dom-and-events]] for keyboard events and event handling basics
- [[javascript/browser-rendering]] for how the accessibility tree relates to the DOM
