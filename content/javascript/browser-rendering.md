---
title: "How browsers render pages"
summary: "From bytes to pixels: the critical rendering path, style/layout/paint/composite, what triggers reflow, how scripts and CSS block rendering, Core Web Vitals (LCP, INP, CLS) and concrete performance fixes."
parent: dom-and-events
order: 10
level: advanced
tags: [browser, performance, rendering, web-vitals]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path
  - https://web.dev/articles/vitals
  - https://web.dev/articles/inp
  - https://web.dev/articles/lcp
  - https://web.dev/articles/cls
  - https://developer.chrome.com/docs/chromium/renderingng
---

## TL;DR

To show a page, the browser parses HTML into the **DOM**, CSS into the **CSSOM**, combines them into a **render tree**, then runs **layout**, **paint** and **composite**. Anything that forces earlier stages to re-run (changing geometry, blocking scripts, late-loading fonts and images) costs frames. **Core Web Vitals** measure the result users feel: LCP (loading), INP (responsiveness) and CLS (visual stability).

## Explained simply

### The problem, before any jargon

A web server does not send a picture of a page. It sends text: HTML that says what is on the page, CSS that says how it should look, and JavaScript that changes things later. The browser has to turn that text into coloured pixels, and it has to do it again, partly or fully, every time something changes. On a 60 Hz screen it gets about 16.7 ms per frame to do so.

Most "this site feels slow" complaints come from a few places in that process: the browser was waiting for a file before it could draw anything, the main thread was busy so a tap got no response, or content jumped because something loaded late. Knowing the steps tells you which change is cheap, which is expensive, and which number to measure.

### The picture to keep in your head

Imagine a print shop making a poster, with one busy designer and a light table at the end.

- The **content list** is the HTML. The designer reads it into a tree of items called the **DOM** (Document Object Model). Reading can start before the whole list arrives.
- The **style guide** is the CSS. It becomes a second tree, the **CSSOM**. The designer refuses to print anything until the style guide has arrived, otherwise the poster would come out unstyled. That is why CSS is **render-blocking**.
- **Style** is matching each item with its rules: "this heading is 32px, dark blue".
- **Layout** (also called **reflow**) is measuring: where does each box go, and how big is it? Move one box and its neighbours may have to be re-measured too.
- **Paint** is colouring in: text, backgrounds, borders, shadows, drawn onto transparent sheets called **layers**.
- **Composite** is stacking those transparent sheets on the light table in the right order. Sliding a whole sheet sideways or making it more see-through needs no re-measuring and no repainting. This is done by a helper (the **compositor thread** and the GPU), not by the designer.
- The designer is the **main thread**. It also runs all your JavaScript. While it is running a long script, it cannot measure, paint or answer the phone (react to a click).

The whole route from first byte to first pixels is the **critical rendering path**.

### Step by step: a tiny page, from bytes to pixels

```html
<link rel="stylesheet" href="site.css">
<img src="hero.jpg" width="800" height="400" alt="Hero">
<h1>Spring sale</h1>
<p>Everything 20% off.</p>
```

1. HTML bytes start arriving. The parser begins building the DOM. A **preload scanner** reads ahead in the raw text, spots `site.css` and `hero.jpg`, and starts both downloads early.
2. The DOM now has `img`, `h1` and `p` nodes, but nothing is drawn: `site.css` has not arrived and CSS blocks rendering.
3. `site.css` arrives and becomes the CSSOM. **Style** gives each element its computed values.
4. **Layout** places the boxes. Because the `img` tag says `width="800" height="400"`, the browser reserves a 800 by 400 slot even though the photo is still downloading.
5. **Paint** and **composite**: the heading and paragraph appear. This moment is **FCP** (first contentful paint).
6. `hero.jpg` finishes and is painted into its reserved slot. It is the biggest thing on screen, so this moment is **LCP** (Largest Contentful Paint). Nothing moved, because space was reserved.

Now remove `width` and `height` from the image. At step 4 the image takes 0 px, so the text sits at the top. When the photo arrives it suddenly takes 400 px and pushes the text down. That jump is a **layout shift**.

### Step by step: scoring that jump

Browsers score each unexpected shift as **impact fraction times distance fraction**, both measured against the viewport. Say the viewport is 800 px tall, the heading and paragraph together are 200 px tall and start at the top, and the late image pushes them down by its 400 px height:

| Quantity | How it is worked out | Value |
| --- | --- | --- |
| Impact fraction | screen area the text covered before or after the move: it spans 0 to 600 px, so 600 / 800 | 0.75 |
| Distance fraction | distance moved / viewport height: 400 / 800 | 0.5 |
| Shift score | 0.75 × 0.5 | 0.375 |

The total of these scores over a visit (grouped into short windows) is **CLS** (Cumulative Layout Shift). 0.375 is past the "poor" line of 0.25; "good" is 0.1 or less. Putting `width` and `height` back on the image brings this shift to 0.

### What a change costs

Once the page is up, every change restarts the pipeline from some stage:

- Change **geometry** (`width`, `top`, `margin`, font size, adding nodes): layout, then paint, then composite. Most expensive.
- Change **appearance only** (`color`, `background`, `box-shadow`): paint and composite.
- Change **`transform` or `opacity`** on its own layer: composite only. Cheapest, and handled off the main thread, which is why such animations stay smooth even while JavaScript is busy.

A trap: JavaScript that writes a style and then immediately reads a measurement (`offsetWidth`, `getBoundingClientRect()`) forces the designer to measure right now. Doing that in a loop, write, read, write, read, is **layout thrashing**. Read everything first, then write.

### How scripts get in the way

A plain script tag with a `src` stops HTML parsing until it has downloaded and run. Adding `defer` lets parsing continue and runs the script after parsing finishes, in order. Adding `async` runs it as soon as it arrives, in any order. Either way, the code still runs on the main thread, so a 400 ms function means a click during it waits up to 400 ms.

### The three numbers users feel

The **Core Web Vitals** (Google's user-experience metrics, measured on real visits at the 75th percentile) put this into three questions, with thresholds as of 2026:

- **LCP**: how soon did I see the main thing? Good is 2.5 s or less.
- **INP** (Interaction to Next Paint): when I tap, how long until the screen reacts? Good is 200 ms or less. It replaced FID in March 2024.
- **CLS**: did things jump while I read? Good is 0.1 or less.

### How to spot it

- Blank screen for a while, then everything at once: render-blocking CSS or synchronous scripts in the head.
- The hero image appears late: it was lazy-loaded, injected by JavaScript, or not given high priority.
- Taps feel stuck: long main-thread tasks (over 50 ms); the Performance panel shows wide yellow script blocks.
- Text jumps when an image, ad, banner or web font arrives: missing size reservations (high CLS).
- Choppy animation with purple "Layout" slices every frame in DevTools: animating `top`/`left`/`width` instead of `transform`.
- Lighthouse looks fine but users complain: you are reading lab data; check field data (CrUX or your own monitoring).

## Core idea

### The critical rendering path

The **critical rendering path** is the sequence of steps from receiving bytes to painting pixels.

```mermaid
flowchart LR
  A["HTML bytes"] --> B["Parse: DOM"]
  C["CSS bytes"] --> D["Parse: CSSOM"]
  B --> E["Style: computed styles"]
  D --> E
  E --> F["Layout: size and position"]
  F --> G["Paint: draw layers"]
  G --> H["Composite: GPU combines layers"]
```

1. **Parse HTML**: bytes become tokens, then nodes, then the DOM. Parsing is incremental: the browser can start before the whole file arrives. A **preload scanner** looks ahead in the raw HTML and starts downloading images, scripts and stylesheets early.
2. **Parse CSS** into the **CSSOM** (CSS Object Model). CSS is **render-blocking**: the browser will not paint until it has the CSS that applies to the content, otherwise you would see a flash of unstyled content.
3. **Style (recalculate styles)**: match selectors, resolve cascade and inheritance, producing a **computed style** for each element.
4. **Layout** (also called **reflow**): compute each box's size and position from the viewport, box model and flow. Produces the **layout tree** (the render tree excludes `display: none` elements; `visibility: hidden` still takes space).
5. **Paint**: turn boxes into draw operations (text, borders, backgrounds, shadows), recorded per **layer**.
6. **Composite**: layers are rasterized into tiles (often on the GPU) and combined in the right order. Transforms and opacity on their own layer can change at this stage without layout or paint.

Modern browsers (Chromium's **RenderingNG**, Firefox's WebRender, Safari/WebKit) split work across threads: the **main thread** runs JavaScript, style, layout and most paint recording; the **compositor thread** and GPU process handle scrolling and compositor-only animations. That is why a transform animation can stay smooth while the main thread is busy, and why long JavaScript tasks make clicks feel stuck.

### What blocks what

| Resource | Blocks parsing? | Blocks rendering? | Notes |
| --- | --- | --- | --- |
| CSS `<link rel=stylesheet>` | No (parser continues) | Yes | But a later sync script waits for pending CSS |
| Sync script with `src` | Yes | Yes (parsing stops) | Must download and run |
| Script with `defer` | No | No | Runs after parsing, in order, before `DOMContentLoaded` |
| Script with `async` | No while downloading | Can pause parsing when it runs | Runs ASAP, any order |
| Module script (`type="module"`) | No | No | Deferred by default |
| Images | No | No (but cause layout shift if size unknown) | Use `width`/`height` |
| Web fonts | No | Text may be invisible or swapped | `font-display` controls this |

### The pixel pipeline and what triggers it

Each frame (usually 16.7 ms at 60 Hz, 8.3 ms at 120 Hz) the browser may run: JavaScript, style, layout, paint, composite. Changing a property re-runs the pipeline from a certain stage:

| Change | Stage restarted | Examples |
| --- | --- | --- |
| Geometry | Layout, paint, composite | `width`, `height`, `margin`, `top`, `font-size`, adding/removing nodes |
| Appearance only | Paint, composite | `color`, `background`, `box-shadow`, `border-radius` |
| Compositor-only | Composite only | `transform`, `opacity` (on their own layer) |

So animate `transform` and `opacity`, not `top`/`left`/`width`. Hint with `will-change: transform` sparingly: every layer uses GPU memory.

### Forced synchronous layout and layout thrashing

Layout is normally lazy and batched. But reading a layout-dependent value (`offsetWidth`, `getBoundingClientRect()`, `scrollTop`, `getComputedStyle(...).height`) after a write forces the browser to run layout immediately. Repeating read-write-read-write in a loop is **layout thrashing**.

```js
// Bad: each iteration forces layout
for (const el of items) {
  el.style.width = box.offsetWidth + "px"; // read after write
}
// Good: batch reads, then writes
const w = box.offsetWidth;
for (const el of items) el.style.width = w + "px";
```

Use `requestAnimationFrame` to schedule visual writes just before the next paint. For measuring, prefer `ResizeObserver` and `IntersectionObserver`, which do not force layout.

### Core Web Vitals

**Core Web Vitals** are Google's field metrics for user experience, measured at the 75th percentile of real page loads, separately for mobile and desktop. As of 2026 the three are:

| Metric | Measures | Good | Needs improvement | Poor |
| --- | --- | --- | --- | --- |
| **LCP** Largest Contentful Paint | Loading: time until the largest image or text block in the viewport is rendered | ≤ 2.5 s | 2.5 to 4 s | > 4 s |
| **INP** Interaction to Next Paint | Responsiveness: latency of the worst (near-worst) click, tap or key interaction during the visit, until the next frame is painted | ≤ 200 ms | 200 to 500 ms | > 500 ms |
| **CLS** Cumulative Layout Shift | Stability: sum of unexpected layout shift scores (impact fraction times distance fraction), grouped in session windows | ≤ 0.1 | 0.1 to 0.25 | > 0.25 |

INP replaced **FID** (First Input Delay) as a Core Web Vital in March 2024. FID only measured the delay before the first interaction started; INP covers every interaction and includes input delay, processing time and presentation delay. Other useful (non-core) metrics: **TTFB** (time to first byte), **FCP** (first contentful paint), **TBT** (total blocking time, a lab proxy for INP).

**Lab vs field data**: Lighthouse and DevTools produce **lab** data in a simulated environment (reproducible, good for debugging). The Chrome User Experience Report (CrUX), `web-vitals` library, and RUM tools provide **field** data from real users (what Google uses for ranking signals and what you should trust).

### Improving each metric

**LCP**: LCP time is the sum of four parts: TTFB, resource load delay, resource load time and element render delay.
- Make the LCP element discoverable in HTML (not injected by JS or CSS background): use `<img>` with `fetchpriority="high"` and never `loading="lazy"` for it.
- Reduce TTFB: CDN, caching, server-side rendering or static generation (see [[react/rendering-strategies]]), HTTP/2 or HTTP/3.
- Right-size and compress images (AVIF/WebP, `srcset`, `sizes`); preload the hero image or key font with `<link rel="preload">`.
- Cut render-blocking CSS and JS: inline critical CSS, `defer` scripts.

**INP**: it is almost always main-thread congestion.
- Break long tasks (> 50 ms) into chunks: `await scheduler.yield()` where supported, otherwise `setTimeout(0)` or `requestIdleCallback`.
- Do less work per interaction: debounce, virtualize large lists, avoid heavy synchronous re-renders (see [[react/react-performance]]).
- Move CPU work to a Web Worker; keep event handlers small and defer non-visual work (analytics) until after paint.
- Reduce DOM size (large DOMs make every style/layout slower), and avoid layout thrashing.

**CLS**: reserve space before content arrives.
- Always set `width` and `height` (or CSS `aspect-ratio`) on images, video, iframes and ads.
- Do not insert content above existing content after load (banners, consent bars); use fixed slots or overlays.
- Fonts: `font-display: swap` with metric-compatible fallbacks (`size-adjust`) to avoid reflow when the font loads.
- Animate with `transform`, not layout properties. Layout shifts within 500 ms of a user input are excluded.

### Resource hints and loading priorities

| Hint | Purpose |
| --- | --- |
| `<link rel="preload" as="...">` | Fetch a known-critical resource now (current page) |
| `rel="preconnect"` | Open DNS+TCP+TLS to an origin early |
| `rel="dns-prefetch"` | Resolve DNS only (cheap fallback) |
| `rel="prefetch"` | Low-priority fetch for a likely next navigation |
| Speculation Rules (a JSON script of type `speculationrules`) | Prefetch or prerender likely next pages (Chromium) |
| `fetchpriority="high|low"` | Adjust priority of an image, link or script element |
| `loading="lazy"` | Defer offscreen images and iframes |
| `content-visibility: auto` | Skip rendering work for offscreen sections |

### Other rendering concepts worth knowing

- **Stacking contexts and layers**: `position`, `opacity < 1`, `transform`, `will-change` can create new stacking contexts/layers. Too many layers cost memory.
- **bfcache** (back/forward cache): pages can be frozen and restored instantly on back navigation unless they use `unload` handlers or `Cache-Control: no-store` in some cases. Use `pageshow`/`pagehide` events.
- **Hydration**: with SSR frameworks the HTML paints early but is not interactive until JavaScript runs; large bundles hurt INP and TBT. See [[react/react-server-components]] for reducing client JS.
- **Compositing and scrolling**: passive listeners let scroll run on the compositor thread without waiting for JS.

## Example

### 1. Smooth animation versus janky animation

```css
.box { width: 100px; height: 100px; background: teal; }
/* Bad: animating 'left' triggers layout every frame */
.bad  { position: relative; animation: bad 1s infinite alternate; }
@keyframes bad  { to { left: 300px; } }
/* Good: transform is compositor-only */
.good { animation: good 1s infinite alternate; will-change: transform; }
@keyframes good { to { transform: translateX(300px); } }
```

```html
<div class="box bad"></div>
<div class="box good"></div>
```

In Chrome DevTools, Performance panel, the `.bad` box shows purple "Layout" and green "Paint" slices every frame; the `.good` box shows only "Composite Layers".

### 2. Measuring Core Web Vitals in the field

```ts
import { onLCP, onINP, onCLS } from "web-vitals";

function send(metric: { name: string; value: number; id: string; rating: string }) {
  // sendBeacon survives page unload; replace the URL with your collector
  navigator.sendBeacon("/analytics", JSON.stringify(metric));
}

onLCP(send);   // e.g. { name: "LCP", value: 1840, rating: "good" }
onINP(send);   // reported when the page is hidden or on interaction updates
onCLS(send);   // e.g. { name: "CLS", value: 0.03, rating: "good" }
```

### 3. Fixing a slow interaction by yielding

```ts
async function processAll(items: number[]) {
  let last = performance.now();
  for (const item of items) {
    heavyWork(item);
    if (performance.now() - last > 40) {        // stay under the 50 ms long-task line
      // Yield so the browser can handle input and paint
      if ("scheduler" in globalThis && "yield" in (globalThis as any).scheduler) {
        await (globalThis as any).scheduler.yield();
      } else {
        await new Promise((r) => setTimeout(r, 0));
      }
      last = performance.now();
    }
  }
}
```

Before: one 400 ms task, so a click during it waits up to 400 ms (INP poor). After: many tasks of about 40 ms, so INP drops toward the 200 ms good threshold.

## Pitfalls

- Optimizing the Lighthouse score only. Lab numbers are not field numbers; check CrUX or RUM at p75.
- Lazy-loading the LCP image (`loading="lazy"`), which delays the most important resource.
- Missing `width`/`height` on images and embeds, causing CLS.
- Animating layout properties (`top`, `width`, `margin`), or putting `will-change` on everything and exhausting GPU memory.
- Loading large third-party scripts (tags, chat widgets) synchronously; they dominate main-thread time and INP.
- Reading layout properties inside write loops (forced reflow).
- Assuming `async` scripts are free: they still execute on the main thread and can block rendering when they run.
- Using an `unload` handler, which disables bfcache in many browsers.

> **Note:** Thresholds and the set of Core Web Vitals are maintained by Google and have changed before (FID was replaced by INP in 2024). Re-check web.dev/vitals before quoting numbers in an interview or a performance budget.

## Revision questions

<details>
<summary>Walk through the critical rendering path.</summary>

Parse HTML to the DOM and CSS to the CSSOM, compute styles, build the layout (render) tree and run layout to get sizes and positions, paint draw operations into layers, then composite layers (usually on the GPU) to the screen. CSS blocks rendering and sync scripts block parsing, so these are the levers to optimize.

</details>

<details>
<summary>What is the difference between reflow, repaint and composite, and which CSS properties avoid the first two?</summary>

Reflow (layout) recomputes geometry; repaint redraws pixels of affected boxes; composite just recombines layers. `transform` and `opacity` (on a promoted layer) can animate with composite only. Geometry properties trigger all three stages, appearance-only properties trigger paint and composite.

</details>

<details>
<summary>Name the Core Web Vitals and how you would improve a slow LCP.</summary>

LCP (loading, good at 2.5 s or less), INP (responsiveness, 200 ms or less) and CLS (visual stability, 0.1 or less), measured at p75 of field data. For LCP: make the hero element discoverable in HTML, give it `fetchpriority="high"`, never lazy-load it, optimize its format and size, reduce TTFB with CDN/caching/SSR, and remove render-blocking CSS and JS.

</details>

<details>
<summary>Why did INP replace FID, and what usually causes bad INP?</summary>

FID only measured input delay of the first interaction, which missed slow handlers and slow rendering afterwards. INP considers all interactions in a visit and measures until the next paint. Bad INP is almost always long main-thread tasks: heavy event handlers, big React re-renders, third-party scripts and large DOMs. Fix by yielding, splitting work, workers and virtualization.

</details>

<details>
<summary>`defer` versus `async` scripts?</summary>

Both download in parallel with parsing. `defer` scripts execute in document order after parsing finishes and before `DOMContentLoaded`. `async` scripts execute as soon as they are downloaded, in any order, possibly interrupting parsing. Use `defer` for app code with dependencies, `async` for independent scripts like analytics.

</details>

<details>
<summary>What is layout thrashing and how do you avoid it?</summary>

Interleaving DOM writes and layout-reading APIs (`offsetHeight`, `getBoundingClientRect`) forces the browser to recompute layout synchronously each time. Batch all reads, then all writes; use `requestAnimationFrame`, `ResizeObserver` or libraries that batch (React batches updates for you).

</details>

## Related

- [[dom-and-events]] for the DOM and event APIs that trigger rendering work
- [[browser-event-loop]] for how tasks, microtasks and rendering steps interleave
- [[browser-storage-security]] for the other major browser topic: storage and attacks
- [[react/react-performance]] for avoiding wasted renders
- [[react/rendering-strategies]] for SSR, SSG and CSR trade-offs on LCP
- [[backend/caching]] for CDN and HTTP caching that reduce TTFB
- [[backend/web-servers-reverse-proxies]] for compression and HTTP/2 or HTTP/3 delivery
