---
title: "The DOM and events"
summary: "How the browser exposes a page as a tree you can query and change, how events travel through it (capturing, target, bubbling), event delegation, every event family, forms, and the fetch API."
parent: null
order: 80
level: beginner
tags: [javascript, dom, browser, events]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction
  - https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling
  - https://dom.spec.whatwg.org/#events
  - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
  - https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement
  - https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events
---

## TL;DR

The **DOM** (Document Object Model) is the live tree of objects the browser builds from your HTML; JavaScript reads and changes the page by reading and changing that tree. User actions and browser activity produce **events** that travel down and back up the tree (capturing, then bubbling), which lets one listener on a parent handle many children (**event delegation**). Forms and `fetch` are how pages collect input and talk to servers.

## Explained simply

### The problem, before any jargon

An HTML file is just text. It describes a page once, when it loads. But real pages change while you use them: a to-do item appears when you click "Add", an error shows under a form field, a menu opens. Something has to connect your JavaScript code to what is on screen, and something has to tell your code that the user just clicked, typed or scrolled.

The browser solves the first problem by turning the HTML into a structure of objects your code can read and change, called the **DOM** (Document Object Model). It solves the second with **events**: little announcements that something happened. The tricky part, and the source of most beginner confusion, is that events do not just land on the thing you clicked. They travel through the page. Once you understand that journey, a lot of "why did my handler run twice?" and "why does my new button not work?" questions answer themselves.

### The picture to keep in your head

Think of the page as an apartment building.

- The whole building is `document`. Inside it are floors (`<body>`), inside floors are apartments (`<ul>`), inside apartments are rooms (`<li>`), and inside rooms there can be furniture (a `<button>`). Each of these is a **node**; the ones made from tags are **elements**. Because everything sits inside something else, the structure is a **tree**: every element has one **parent** and can have **children**.
- Your JavaScript is the building manager with a master plan. Changing the plan (adding a room, repainting a door) changes the building on screen immediately. You find things with **selectors**, the same patterns CSS uses: `document.querySelector("#todos")` finds the element with id `todos`.
- When someone presses a button in a room, a notice is sent. It starts at the building entrance and walks **down** through each level to that room (the **capturing phase**), is delivered at the room itself (the **target phase**), then walks back **up** level by level to the entrance (the **bubbling phase**).
- Anyone on the route can be listening. A **listener** (or **handler**) is a function you attach with `addEventListener("click", fn)`. By default listeners hear the notice on its way up.
- Instead of hiring a doorman for every room, one manager can sit in the lobby of an apartment and handle every notice that bubbles up from any of its rooms, including rooms built later. That is **event delegation**.
- Some rooms have a built-in automatic reaction: a link door opens onto another page, a form door submits. Calling `event.preventDefault()` cancels that automatic reaction. Calling `event.stopPropagation()` stops the notice travelling any further. These are separate things.

Where the analogy breaks: a few event types do not bubble back up (`focus`, `blur`, `mouseenter`), so the lobby manager never hears them. Each has a bubbling cousin (`focusin`, `focusout`, `mouseover`) you use instead.

### Step by step: one click, three listeners

```html
<ul id="todos">
  <li>Buy milk <button class="del"><span>x</span></button></li>
</ul>
```

```js
const list = document.querySelector("#todos");
document.body.addEventListener("click", () => console.log("body capture"), { capture: true });
document.body.addEventListener("click", () => console.log("body bubble"));
list.addEventListener("click", (event) => {
  console.log("list sees target:", event.target.tagName);
  const btn = event.target.closest(".del");
  if (btn) btn.closest("li").remove();
});
```

The user clicks the letter `x`, which is inside a `<span>` inside the button.

1. The browser creates a click **event object**. Its `target` (where it started) is the `<span>`.
2. **Capturing**, walking down from the top: `window`, `document`, `html`, `body`. The body listener registered with `{ capture: true }` runs and prints `body capture`.
3. It continues down through `ul` and `li` and `button`. No capture listeners there.
4. **Target**: the `<span>`. Nothing listens on it.
5. **Bubbling**, walking up: `button`, `li`, then `ul`. The list's listener runs. `event.target` is still the `<span>`, so it prints `list sees target: SPAN`. Inside that listener, `event.currentTarget` (the element the running listener is attached to) is the `ul`.
6. `event.target.closest(".del")` walks up from the span to the nearest ancestor matching `.del` and finds the button. The listener removes the whole `<li>`.
7. Bubbling continues to `body`, whose normal listener prints `body bubble`.

| Order | Phase | Element | Printed |
| --- | --- | --- | --- |
| 1 | capture | body | `body capture` |
| 2 | bubble | ul | `list sees target: SPAN` |
| 3 | bubble | body | `body bubble` |

Two lessons from this trace. First, `event.target` is often a child of what you care about, which is why `closest()` matters. Second, the list's single listener would work for a hundred items, including ones added after the page loaded, because every click bubbles up through the `ul`.

### Changing the page safely

To add something, create it and attach it: `document.createElement("li")`, then `list.append(li)`. To set text, use `el.textContent = text`: the browser shows it as plain characters. `el.innerHTML = text` instead parses the text as HTML, which is dangerous with anything a user typed, because they could inject a script (an attack called **XSS**, cross-site scripting). Toggle CSS classes with `el.classList.toggle("open")` rather than writing styles by hand.

### Forms and talking to the server

A form fires a `submit` event on the `<form>` when the user presses Enter or a submit button. Call `preventDefault()` to stop the browser loading a new page, then gather the values with `new FormData(form)`. The browser can also check simple rules for you (`required`, `type="email"`), but the server must check again.

To send data, use `fetch(url, options)`. It returns a **Promise**, a placeholder for a result that arrives later. Two surprises: the response headers arrive first and reading the body (`await res.json()`) is a second step, and a `404` or `500` is not treated as an error. Only a network failure is. Always check `res.ok`.

### How to spot it

- A handler runs for clicks on elements you did not attach it to: bubbling, the event came up from a child.
- New items added by JavaScript do not respond to clicks: listeners were attached per item before they existed. Use delegation.
- `event.target` is an icon or `<span>` instead of the button: use `event.target.closest(...)`.
- A form reloads the page instead of running your code: missing `preventDefault()` in the `submit` handler.
- `fetch` "succeeds" but the data is an error page: missing `res.ok` check.
- A delegated `focus` or `mouseenter` handler never fires: those events do not bubble.

## Core idea

### The DOM is a tree of nodes

When the browser parses HTML it builds a tree. Every item in it is a **node**. The important node types:

| Node type | Example | `nodeType` |
| --- | --- | --- |
| Element | `<div>`, `<button>` | 1 |
| Text | the characters inside a tag | 3 |
| Comment | `<!-- note -->` | 8 |
| Document | `document` (the root) | 9 |
| DocumentFragment | a lightweight off-tree container | 11 |

```mermaid
flowchart TD
  D["document"] --> H["html"]
  H --> HE["head"]
  H --> B["body"]
  B --> UL["ul#list"]
  UL --> L1["li"]
  UL --> L2["li"]
  B --> BT["button"]
```

The DOM is an **API**, not part of the JavaScript language. It is defined by the WHATWG DOM standard, and Node.js has no `document` unless you add a library such as jsdom.

### Selecting elements

| API | Returns | Live? | Notes |
| --- | --- | --- | --- |
| `document.getElementById("a")` | one element or `null` | n/a | Fastest, id must be unique |
| `querySelector(css)` | first match or `null` | n/a | Any CSS selector |
| `querySelectorAll(css)` | static `NodeList` | No (snapshot) | Has `forEach`, not `map` |
| `getElementsByClassName` / `getElementsByTagName` | `HTMLCollection` | Yes (updates automatically) | No `forEach`; use `Array.from` |
| `el.closest(css)` | nearest ancestor (or itself) matching | n/a | Essential for delegation |
| `el.matches(css)` | boolean | n/a | Test an element against a selector |

A **live** collection changes as the DOM changes, which can produce surprising infinite loops if you add matching elements while iterating it. Prefer `querySelectorAll` and convert with `Array.from(...)` or spread when you need array methods.

### Navigating and manipulating

Relationships: `parentElement`, `children`, `firstElementChild`, `nextElementSibling`, `previousElementSibling`. (Properties without `Element` in the name, like `childNodes`, include text and comment nodes, usually whitespace you did not mean to include.)

Creating and changing:

- `document.createElement("li")`, `el.append(child, "text")`, `el.prepend(...)`, `el.before(...)`, `el.after(...)`, `el.replaceWith(...)`, `el.remove()`.
- `el.textContent = "x"` sets plain text. Safe: the browser does not parse it as HTML.
- `el.innerHTML = "<b>x</b>"` parses a string as HTML. **Dangerous with untrusted input** (XSS, see [[browser-storage-security]]).
- `el.insertAdjacentHTML("beforeend", html)` inserts HTML without re-parsing the whole element (same XSS risk).
- Attributes: `getAttribute`, `setAttribute`, `removeAttribute`, `toggleAttribute`. **Properties** (`input.value`, `el.id`) are the live JS-side state; **attributes** are what the HTML says. For an `<input>`, the `value` attribute is the default, the `value` property is what the user typed.
- Classes: `el.classList.add/remove/toggle/contains/replace`.
- Styles: `el.style.color = "red"` writes inline style; read computed styles with `getComputedStyle(el)`. Prefer toggling classes.
- Data attributes: `data-user-id="5"` is read as `el.dataset.userId`.
- Templates: `<template>` content is inert until cloned with `tpl.content.cloneNode(true)`.
- `DocumentFragment`: build many nodes off-tree, then append once so the live tree changes a single time.

### The event model

An **event** is an object announcing that something happened (click, keypress, network load). You attach a **listener** (handler function) with `addEventListener(type, handler, options)`.

Three ways to attach handlers (only the first is recommended):

1. `el.addEventListener("click", fn)`: many listeners per event, options, removable.
2. `el.onclick = fn`: only one handler per event, last assignment wins.
3. `<button onclick="...">` inline attribute: mixes code into markup and breaks under strict CSP (see [[backend/web-security-cors-csp]]).

The event object (`event`) has `type`, `target` (the element that originally fired it), `currentTarget` (the element the running listener is attached to), `timeStamp`, `defaultPrevented`, `isTrusted` (false for synthetic events created by script), and methods `preventDefault()`, `stopPropagation()`, `stopImmediatePropagation()`.

### Capturing, target, bubbling

An event does not just fire on the target. It travels in three phases:

1. **Capturing phase**: from `window` down through ancestors to the target's parent.
2. **Target phase**: at the element itself.
3. **Bubbling phase**: from the target back up to `window`.

```mermaid
sequenceDiagram
  participant W as window
  participant B as body
  participant U as ul
  participant L as li (target)
  W->>B: capture
  B->>U: capture
  U->>L: capture
  Note over L: target phase
  L-->>U: bubble
  U-->>B: bubble
  B-->>W: bubble
```

By default listeners run in the bubbling phase. Pass `{ capture: true }` (or `true` as the third argument) to listen while the event goes down. Most events bubble, but not all: `focus`, `blur`, `mouseenter`, `mouseleave`, `load`, `scroll` (on elements) do not bubble. Use their bubbling siblings `focusin`, `focusout`, `mouseover`, `mouseout` for delegation.

`stopPropagation()` prevents the event from moving to the next node; other listeners on the same node still run. `stopImmediatePropagation()` also stops the remaining listeners on the same node. `preventDefault()` cancels the browser's default action (following a link, submitting a form) and is a separate concern from propagation. Overusing `stopPropagation` breaks analytics and unrelated components that listen higher up.

### Listener options

`addEventListener(type, fn, { once, passive, capture, signal })`:

- `once: true` removes the listener after the first call.
- `passive: true` promises you will not call `preventDefault()`, which lets the browser scroll immediately on touch and wheel events. Listeners for `touchstart`, `touchmove` and `wheel` on `window`, `document` and `body` are passive by default.
- `signal`: pass an `AbortSignal`; calling `controller.abort()` removes the listener. One controller can remove many listeners at once, which is the modern cleanup pattern.

### Event delegation

Instead of attaching a listener to every child, attach one to a common ancestor and use `event.target` to see which child was hit. It works because of bubbling.

Benefits: fewer listeners (memory), works for elements added later, and one place to clean up. Costs: the event must bubble; and `event.target` may be a nested child (an icon inside a button), so use `closest`.

### Event families (every important type)

| Family | Events | Notes |
| --- | --- | --- |
| Mouse | `click`, `dblclick`, `mousedown`, `mouseup`, `mousemove`, `mouseover/out`, `mouseenter/leave`, `contextmenu` | `click` also fires for keyboard activation of buttons |
| Pointer | `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerenter/leave` | One API for mouse, touch and pen; `setPointerCapture` for drags. Prefer over mouse + touch |
| Touch | `touchstart`, `touchmove`, `touchend` | Legacy; pointer events replace most uses |
| Keyboard | `keydown`, `keyup` | Use `event.key` ("Enter") or `event.code` ("KeyA", physical key). `keypress` is deprecated |
| Focus | `focus`, `blur` (no bubble), `focusin`, `focusout` (bubble) | |
| Input and form | `input` (every change), `change` (on commit/blur), `submit`, `reset`, `invalid` | Prefer `input` for live updates |
| Clipboard | `copy`, `cut`, `paste` | |
| Drag and drop | `dragstart`, `dragover`, `drop` | `dragover` needs `preventDefault` to allow drop |
| Scroll and resize | `scroll`, `resize` | Fire at a high rate; throttle or use Observers |
| Page lifecycle | `DOMContentLoaded`, `load`, `beforeunload`, `visibilitychange`, `pageshow`, `pagehide` | Use `visibilitychange`/`pagehide` for saving state; `unload` is discouraged |
| Media | `play`, `pause`, `ended`, `timeupdate`, `loadedmetadata` | Do not bubble |
| Animation/transition | `animationend`, `transitionend` | |
| Custom | `new CustomEvent("cart:add", { detail, bubbles: true })` | Dispatch with `el.dispatchEvent(ev)` |

For things you would otherwise detect by polling the `scroll` event, use **Observers**: `IntersectionObserver` (element enters viewport: lazy loading, infinite scroll), `ResizeObserver` (element size changes), `MutationObserver` (DOM changes). They deliver batches asynchronously and are cheaper than scroll handlers. See [[browser-event-loop]] for how handlers are queued, and [[js-interview-questions]] for debounce/throttle.

### Document lifecycle

- `DOMContentLoaded`: HTML parsed, deferred scripts have run, images and stylesheets may still be loading.
- `load` (on `window`): everything, including images and subframes, has finished.
- Scripts: a classic script element blocks parsing; `defer` downloads in parallel and runs in order after parsing; `async` runs as soon as downloaded, in any order; `type="module"` behaves like `defer` by default. Put scripts at the end of `<body>` or use `defer`, and you rarely need a `DOMContentLoaded` listener.

### Forms

A `<form>` groups controls (`input`, `select`, `textarea`, `button`). Key points:

- The `submit` event fires on the form (not the button) when the user presses a submit button or Enter in a field. Call `event.preventDefault()` to handle it with JavaScript instead of a page navigation.
- `new FormData(form)` collects every named control. `Object.fromEntries(new FormData(form))` makes a plain object (repeated names collapse; use `getAll`).
- Built-in **constraint validation**: attributes `required`, `type="email"`, `min`, `max`, `minlength`, `pattern`. Use `form.checkValidity()`, `input.validity`, `input.setCustomValidity(msg)`, and `form.reportValidity()`. This gives accessible errors for free, but **always validate again on the server**.
- Controls: `input.value` (string), `checkbox.checked` (boolean), `select.value`, `input.files` for file inputs, `valueAsNumber` for number inputs.
- Labels: `<label for="id">` links text to a control; it improves accessibility and enlarges the click target.

### The fetch API

`fetch(url, options)` returns a **Promise** that resolves to a `Response` as soon as headers arrive. See [[async-js]] for promises.

Critical behaviours:

- **`fetch` does not reject on HTTP errors** like 404 or 500. It rejects only on network failure (and on abort). Always check `response.ok`.
- Reading the body is a second async step: `response.json()`, `.text()`, `.blob()`, `.arrayBuffer()`, `.formData()`. The body can be read once; use `response.clone()` to read twice.
- Options: `method`, `headers`, `body`, `credentials` (`"omit"`, `"same-origin"` default, `"include"` to send cookies cross-origin), `mode` (`"cors"` default, `"same-origin"`, `"no-cors"`), `cache`, `redirect`, `signal`.
- **Cancellation** and timeouts: `AbortController`, or `AbortSignal.timeout(5000)`.
- Cross-origin requests are subject to **CORS**; the browser blocks reading the response unless the server allows it. See [[backend/web-security-cors-csp]].
- Streaming: `response.body` is a `ReadableStream`; useful for large downloads and server-sent text.

## Example

### 1. Delegation with a dynamic list

```html
<ul id="todos">
  <li data-id="1">Buy milk <button class="del">x</button></li>
  <li data-id="2">Write notes <button class="del">x</button></li>
</ul>
<button id="add">Add</button>
```

```js
// loaded with a module script (defer by default), so the DOM above already exists
const list = document.querySelector("#todos");

  // One listener handles current AND future items
  list.addEventListener("click", (event) => {
    const btn = event.target.closest(".del");        // target may be a child of the button
    if (!btn || !list.contains(btn)) return;         // ignore clicks elsewhere
    btn.closest("li").remove();
  });

  document.querySelector("#add").addEventListener("click", () => {
    const li = document.createElement("li");
    li.dataset.id = String(Date.now());
    li.append("New item ");
    const b = document.createElement("button");
    b.className = "del";
    b.textContent = "x";                             // textContent: no HTML injection
    li.append(b);
    list.append(li);                                 // delete works with no new listener
  });
```

Clicking `x` on any item (old or new) removes its `<li>`.

### 2. Phases and order

```js
const log = (msg) => console.log(msg);
document.body.addEventListener("click", () => log("body capture"), { capture: true });
document.body.addEventListener("click", () => log("body bubble"));
const btn = document.querySelector("button");
btn.addEventListener("click", () => log("button"));
// Clicking the button prints:
// body capture
// button
// body bubble
```

### 3. Form handling with validation and fetch

```js
const form = document.querySelector("#signup");
const controller = new AbortController();           // remove listeners later with controller.abort()

form.addEventListener("submit", async (event) => {
  event.preventDefault();                           // stop full-page navigation
  if (!form.reportValidity()) return;               // built-in validation UI

  const data = Object.fromEntries(new FormData(form));
  try {
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(8000),            // reject after 8 s
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does NOT throw on 4xx/5xx
    const json = await res.json();
    console.log("created", json.id);
  } catch (err) {
    console.error("signup failed", err.name, err.message);
  }
}, { signal: controller.signal });
```

If the server answers 422, the output is `signup failed Error HTTP 422`; if the request takes longer than 8 seconds, `err.name` is `TimeoutError`.

## Pitfalls

- Using `innerHTML` with user-provided text. Use `textContent`, or sanitize with a vetted library or the Sanitizer API where supported.
- Forgetting `response.ok`: a 500 page is happily parsed (or fails at `.json()` with a confusing error).
- `removeEventListener` with a different function reference (for example an inline arrow). Keep a reference, or use an `AbortController` signal.
- Delegating a non-bubbling event such as `focus` or `mouseenter`; use `focusin`/`mouseover`, or capture.
- Calling `stopPropagation()` to "fix" a bug, which silently breaks listeners higher up (analytics, "click outside" closers).
- Layout thrashing: alternating DOM reads (`offsetHeight`) and writes in a loop forces repeated layout. Batch reads, then writes (see [[browser-rendering]]).
- Attaching `scroll`/`mousemove` handlers that do heavy work on every event. Throttle, use `requestAnimationFrame`, or an Observer.
- Assuming `NodeList` has `map`, or that `getElementsBy*` results are a snapshot.

> **Note:** `event.target` is where the event started; `event.currentTarget` is where your listener is attached. In delegation they differ on purpose. Also, `currentTarget` is only valid during dispatch; it becomes `null` if you read it in an async callback.

## Revision questions

<details>
<summary>Explain event bubbling and capturing. In which order do listeners run, and how do you choose the phase?</summary>

Events travel `window` to target (capturing), run at the target, then travel back up to `window` (bubbling). Listeners default to the bubbling phase; pass `{ capture: true }` to run during capturing, which fires before target and bubble listeners. Not every event bubbles (`focus`, `blur`, `mouseenter`, `load`), but all go through capturing.

</details>

<details>
<summary>What is event delegation and when does it not work?</summary>

Attach one listener to an ancestor and inspect `event.target` (usually with `closest`) to handle many descendants, including ones added later. It does not work for events that do not bubble (use `focusin`, `mouseover`, or capture), or when some intermediate handler calls `stopPropagation()`.

</details>

<details>
<summary>What is the difference between `preventDefault()`, `stopPropagation()` and `stopImmediatePropagation()`?</summary>

`preventDefault()` cancels the browser's default action (navigation, submit) but the event keeps propagating. `stopPropagation()` stops it moving to other nodes while other listeners on the current node still run. `stopImmediatePropagation()` additionally prevents the remaining listeners on the current node.

</details>

<details>
<summary>Why does `fetch` not throw on a 404, and how do you handle errors correctly?</summary>

The promise represents completing the HTTP exchange, not success of the application request. It rejects only on network errors or abort. Check `response.ok` (status 200-299) or `response.status`, and throw yourself; also read the error body if the API returns one.

</details>

<details>
<summary>`querySelectorAll` vs `getElementsByClassName`: what is the difference?</summary>

`querySelectorAll` returns a static `NodeList` snapshot taking any CSS selector. `getElementsByClassName` returns a live `HTMLCollection` that updates as the DOM changes, which can surprise you in loops, and it lacks array and `forEach` helpers.

</details>

<details>
<summary>How do you cancel a fetch or add a timeout, and how do you remove many listeners at once?</summary>

Pass `signal` from an `AbortController` (or `AbortSignal.timeout(ms)`) to `fetch`; aborting rejects with `AbortError` (or `TimeoutError`). The same `signal` option on `addEventListener` removes the listener when the controller aborts, so one `abort()` cleans up many listeners.

</details>

## Related

- [[browser-rendering]] for what happens after you change the DOM (layout, paint, composite)
- [[browser-storage-security]] for XSS, CSRF and where to store data
- [[browser-event-loop]] for how handlers and promises are scheduled
- [[async-js]] for promises and async/await used with fetch
- [[js-interview-questions]] for debounce, throttle and an event emitter implementation
- [[backend/http-fundamentals]] for the HTTP semantics behind fetch
- [[backend/web-security-cors-csp]] for CORS and CSP
- [[react/react-fundamentals]] for how React replaces manual DOM manipulation
