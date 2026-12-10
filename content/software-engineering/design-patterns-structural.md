---
title: "Structural design patterns"
summary: "Patterns for composing classes and objects into larger structures: adapter, bridge, composite, decorator, facade, flyweight and proxy (with all proxy kinds), plus how to tell the look-alikes apart."
parent: null
order: 30
level: intermediate
tags: [design-patterns, oop, lld]
updated: 2026-12-09
sources:
  - https://refactoring.guru/design-patterns/structural-patterns
  - https://www.oreilly.com/library/view/design-patterns-elements/0201633612/
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy
  - https://docs.python.org/3/glossary.html#term-decorator
---

## TL;DR

**Structural patterns** explain how to assemble objects and classes into bigger structures while keeping them flexible. The seven classic ones are **Adapter** (make incompatible interfaces fit), **Bridge** (split abstraction from implementation), **Composite** (treat trees uniformly), **Decorator** (add behaviour by wrapping), **Facade** (one simple entry to a subsystem), **Flyweight** (share common state) and **Proxy** (a stand-in that controls access). Several look alike structurally; they differ in *intent*.

## Explained simply

### The problem, before any jargon

Real programs are built from many objects that must work together: your code, a vendor's library, an old module nobody wants to touch, a slow remote service. They rarely fit together cleanly. A payment library uses different method names from the rest of your app. A feature needs "logging plus retries plus caching" on some calls but not others. A tree of folders needs the same question asked of a single file and of a whole folder.

The naive fixes are copying code, editing vendor code you do not own, or writing a subclass for every combination (`EmailWithSmsAndSlackNotifier`), which multiplies fast. **Structural patterns** are seven well-known recipes for connecting objects so they fit together and stay flexible. They were catalogued in the 1994 "Gang of Four" book, and you will see them in almost every framework.

### The picture to keep in your head

Nearly all seven use the same move: **one object holds another and passes calls to it**. This is called **composition** (as opposed to **inheritance**, where a class extends another). The outer object is a **wrapper**; the inner one is the **wrapped object**; the code calling the wrapper is the **client**.

Think of a gift being passed through several hands before it reaches you. What makes each pattern different is not the shape (it is always "someone holding something") but **why** they hold it, their **intent**:

- **Adapter**: a travel plug adapter. It changes the *shape* of the connection so a UK plug (your code) fits a European socket (the vendor's class, called the **adaptee**), and does nothing else.
- **Facade**: a hotel concierge. You say "dinner for two tonight"; they handle the booking, the taxi and the reminder. One simple entry point to a complicated **subsystem** (a group of classes).
- **Decorator**: gift wrapping. The gift is still a gift, with the *same interface* (the same set of methods), but each layer adds something, and you can wrap as many times as you like.
- **Proxy**: a receptionist. The call looks as if it goes straight to the boss, but the receptionist decides whether to forward it, delay it or answer it. Same interface, but the purpose is controlling *access*.
- **Composite**: folders and files. "How big is this?" works the same on one file (a **leaf**) or a folder full of folders (a **composite**).
- **Bridge**: TV remotes and TVs. Remote types and TV brands vary separately and connect through a fixed set of signals, so any remote works with any TV.
- **Flyweight**: a printing press with one set of letter blocks reused across the whole page, instead of carving a new "e" for every "e".

### Step by step: stacking decorators on a coffee

Every drink has a `cost()` method. `Espresso` returns 250 (cents). `Milk` is a decorator: it holds a drink and returns `inner.cost() + 20`. `Whip` holds a drink and returns `inner.cost() + 40`.

Build the order at runtime: `new Whip(new Milk(new Espresso()))`, then call `cost()` on the outer object.

1. `Whip.cost()` runs. It cannot answer alone, so it asks its inner drink, the `Milk`.
2. `Milk.cost()` asks its inner drink, the `Espresso`.
3. `Espresso.cost()` returns **250**. Nothing inside it to ask.
4. Back in `Milk`: 250 + 20 = **270**.
5. Back in `Whip`: 270 + 40 = **310**. The client gets 310.

| Call | Asks | Gets back | Returns |
| --- | --- | --- | --- |
| Whip.cost() | Milk | 270 | 310 |
| Milk.cost() | Espresso | 250 | 270 |
| Espresso.cost() | nothing | | 250 |

The client only knew it held "a drink". Want double milk? `new Milk(new Milk(new Espresso()))` gives 290, with no new class. With inheritance you would need a class per combination; three extras already allow eight combinations, each a separate class.

Real decorators work exactly like this: Express middleware wrapping a request handler, Java's `BufferedInputStream(new FileInputStream(...))`, Python's `@retry(3)` wrapping a function. Order matters: in Python, `@timed` above `@retry(3)` times the *whole* retrying call, including every retry.

### Telling the look-alikes apart

Decorator and Proxy are built identically (same interface, holding the inner object), as are Adapter and Facade in a looser way. Ask two questions about any wrapper:

1. **Does it change the interface?**
   - Yes, to fit an interface the client already requires (the **target**): **Adapter**.
   - Yes, to offer a simpler one over many objects: **Facade**.
2. **If the interface stays the same, what is it for?**
   - Adding behaviour the client chooses and can stack: **Decorator**.
   - Controlling access or the inner object's lifecycle (lazy creation, permission checks, caching, a stand-in for a remote service): **Proxy**.
   - Holding children of the same type and combining their answers: **Composite**.

For example, a `LazyImage` that creates the heavy `HeavyImage` only the first time `render()` is called is a Proxy (a **virtual proxy**): it manages *when* the real object exists, and the client cannot tell it apart from the real thing.

### The other two in plain sentences

- **Bridge** is designed up front. When a class varies along two independent axes, such as shape (circle, square, triangle) and renderer (SVG, canvas, PDF), inheritance needs 3 times 3 = 9 classes. Splitting them into two families joined by composition needs 3 + 3 = 6, and adding a fourth renderer is one class, not three. Adapter, by contrast, is applied after the fact to make existing classes fit.
- **Flyweight** saves memory when you have huge numbers of similar objects. Split each object's data into **intrinsic** state (shared and unchanging, like a tree's 3D model) and **extrinsic** state (per object, like its position). A million trees then share one model and store only their coordinates. Reach for it only when profiling shows memory is the problem.

### When you will meet this

- Wrapping a vendor SDK behind your own interface so you can switch vendors later: Adapter.
- A service method like `placeOrder()` that coordinates inventory, payment and email: Facade.
- Middleware chains, function decorators, HTTP clients with retry and logging layers: Decorator.
- ORM lazy-loaded relations, gRPC client stubs, caching wrappers, nginx in front of an app: Proxy.
- React and DOM component trees, file systems, menus with sub-menus: Composite.
- Interview questions asking "what is the difference between Decorator and Proxy?": the answer is intent, not structure.

## Core idea

### What "structural" means

All of these patterns rely on **composition**: an object holds a reference to another object and delegates to it. The prevailing advice from the Gang of Four book is "favour composition over inheritance", because composition can change at runtime and does not lock you into a class hierarchy. Terms used below: a **client** is code using the structure; a **wrapper** is an object that holds another and forwards calls; the **wrapped object** (also **subject**, **component** or **adaptee** depending on the pattern) is the inner one.

| Pattern | One-line intent | Wrapper changes the interface? |
| --- | --- | --- |
| Adapter | Convert one interface to another | Yes |
| Bridge | Let abstraction and implementation vary independently | Designed upfront |
| Composite | Treat single objects and groups the same | Same interface for leaf and group |
| Decorator | Add responsibilities dynamically | No, same interface |
| Facade | Simplify a complex subsystem | New, simpler interface |
| Flyweight | Share fine-grained objects to save memory | No |
| Proxy | Control access to an object | No, same interface |

### Adapter

**What it is**: a wrapper that translates calls from the interface your client expects (the **target**) to the interface of an existing class that cannot be changed (the **adaptee**).

**Two forms**:

- **Object adapter** (composition): the adapter holds an adaptee instance. This is the normal choice and works in every language.
- **Class adapter** (inheritance): the adapter extends the adaptee and implements the target. Needs multiple inheritance, so it is C++-style and rare elsewhere.

**Examples**: wrapping a third-party payment SDK behind your own `PaymentGateway` interface; adapting XML data to a JSON-based consumer; the `Array.from` call that adapts iterables; JDBC drivers adapting vendor protocols; hexagonal architecture "adapters" for databases and queues.

**When to use**: integrating legacy or vendor code, or isolating a library so you can replace it. The adapter is the one place that knows the vendor's shape.

### Bridge

**What it is**: split a class that has two independent dimensions of variation into two hierarchies, an **abstraction** and an **implementor**, connected by composition. Without it, two dimensions multiply: 3 shapes times 3 renderers becomes 9 classes. With a bridge it is 3 plus 3.

**How it works**: `Shape` (abstraction) holds a `Renderer` (implementor) reference. `Circle` and `Square` extend `Shape`; `SvgRenderer` and `CanvasRenderer` implement `Renderer`. You can add a renderer without touching shapes. Examples: JDBC (the `Connection` abstraction over driver implementations), device remote controls over different TVs, notification type (alert, digest) over channel (email, SMS, push).

**Bridge vs Adapter**: an adapter is applied after the fact to make existing mismatched classes fit; a bridge is designed upfront so two hierarchies evolve separately.

### Composite

**What it is**: compose objects into a tree and let clients treat a single object (**leaf**) and a group (**composite**) through the same interface.

**How it works**: a `FileSystemNode` interface has `size()`. `File.size()` returns its bytes; `Folder.size()` sums `size()` of its children, which may be files or folders. Recursion happens inside the composite, so the client calls `root.size()` and does not care about structure.

**Examples**: file systems, UI component trees (React/DOM), organisation charts, menu items with sub-menus, expression trees, AST nodes, a game scene graph.

**Design choice**: **transparency vs safety**. Putting `add(child)` on the common interface is transparent (all nodes look the same) but forces leaves to throw. Putting it only on the composite is safer but the client must know the type.

### Decorator

**What it is**: wrap an object with another that implements the same interface and adds behaviour before or after delegating. Decorators can stack.

**How it works**: `Coffee` interface with `cost()`. `MilkDecorator` holds a `Coffee` and returns `inner.cost() + 20`. Stack `new Whip(new Milk(new Espresso()))`. Because every layer has the same interface, order and combinations are chosen at runtime, avoiding a class explosion like `EspressoWithMilkAndWhip`.

**Where you meet it**: Java `BufferedInputStream(new FileInputStream(...))`; Express/Koa **middleware** chains; Python function decorators (`@cache`, `@login_required`) and TypeScript/NestJS decorators (language-level syntax for the same idea of wrapping); HTTP client wrappers that add retry, logging or auth.

**Decorator vs inheritance**: inheritance fixes behaviour at compile time for all instances; a decorator adds it per object at runtime.

### Facade

**What it is**: a class offering a simple, high-level interface to a complicated subsystem of many classes.

**Example**: `VideoConverter.convert(file, "mp4")` hides codec factories, bitrate readers, audio mixers and file writers. In backends, a service layer method `placeOrder()` hides inventory, payment, tax and email calls. SDK clients (`s3.upload(file)`) are facades.

**Key point**: a facade does not stop clients from using the subsystem directly when they need advanced control. It is about convenience and reducing coupling, not enforcement. If it forbids bypass, you have an API boundary rather than a facade.

### Flyweight

**What it is**: share the common, immutable part of many similar objects instead of storing it in each one.

**Vocabulary**: **intrinsic state** is shared and context-free (a glyph's shape, a tree's mesh and texture); **extrinsic state** is per use and passed in by the caller (position, colour at that spot). A **flyweight factory** caches and returns shared instances by key.

**Examples**: text editors (one object per distinct character style, not per character), game forests (one `TreeType`, a million small `Tree` records holding only coordinates), Java `Integer.valueOf` cache for small values, string interning, map tile rendering.

**When to use**: you have a huge number of objects and profiling shows memory is the problem. It trades CPU and complexity for RAM.

### Proxy

**What it is**: a stand-in with the same interface as the real object that controls access to it. The client cannot tell the difference.

**All the important kinds**:

| Kind | Purpose | Example |
| --- | --- | --- |
| Virtual proxy | Delay creating an expensive object until needed | Lazy-loaded image, ORM lazy relation |
| Remote proxy | Local object representing something in another process or machine | gRPC / RMI stub, REST client generated from OpenAPI |
| Protection (access) proxy | Check permissions before forwarding | Role check wrapper around a service |
| Caching proxy | Store results of expensive calls | Memoising API client, CDN in front of an origin |
| Logging / monitoring proxy | Record calls, timings, metrics | Tracing wrapper |
| Smart reference | Reference counting, locking, copy-on-write | `shared_ptr`, lock-guarding wrapper |
| Firewall / reverse proxy | Network-level access control and routing | nginx, Envoy (see [[backend/web-servers-reverse-proxies]]) |

**JavaScript note**: `new Proxy(target, handler)` is a language-level proxy that can intercept property reads, writes and calls. Vue 3 reactivity and many validation libraries are built on it.

**Decorator vs Proxy**: structurally identical (same interface, holds the inner object). Intent differs: a decorator adds *new behaviour the client controls* (stack them as you like); a proxy manages *access and lifecycle* of the object (often creates the inner object itself and is typically a single layer).

### Telling the look-alikes apart

```mermaid
flowchart TD
  Q["I wrap or hold another object"] --> A{"Does my interface differ from the inner one?"}
  A -- "Yes, to fit a client" --> AD["Adapter"]
  A -- "Yes, simpler over many objects" --> FA["Facade"]
  A -- No --> B{"What is my purpose?"}
  B -- "Add behaviour, stackable" --> DE["Decorator"]
  B -- "Control access or lifecycle" --> PR["Proxy"]
  B -- "Hold children of same type" --> CO["Composite"]
```

A static view of Decorator, which most interviewers expect you to draw:

```mermaid
classDiagram
  class Notifier {
    <<interface>>
    +send(msg) void
  }
  class EmailNotifier {
    +send(msg) void
  }
  class NotifierDecorator {
    -inner: Notifier
    +send(msg) void
  }
  class SmsDecorator {
    +send(msg) void
  }
  class SlackDecorator {
    +send(msg) void
  }
  Notifier <|.. EmailNotifier
  Notifier <|.. NotifierDecorator
  NotifierDecorator <|-- SmsDecorator
  NotifierDecorator <|-- SlackDecorator
  NotifierDecorator o-- Notifier
```

## Example

### 1. Adapter around a vendor SDK (TypeScript)

```ts
// What our app wants
interface PaymentGateway {
  charge(amountCents: number, currency: string): Promise<{ ok: boolean; id: string }>;
}

// Vendor SDK we cannot change: different names, units (dollars as float)
class AcmePayClient {
  async makePayment(opts: { total: number; cur: string }) {
    return { status: "SUCCESS", reference: "ref_1" };
  }
}

class AcmePayAdapter implements PaymentGateway {
  constructor(private readonly client: AcmePayClient) {}
  async charge(amountCents: number, currency: string) {
    const res = await this.client.makePayment({ total: amountCents / 100, cur: currency });
    return { ok: res.status === "SUCCESS", id: res.reference };   // translate the response shape
  }
}
// Business code only knows PaymentGateway; switching vendors means writing one new adapter.
```

### 2. Decorators stacking (Python)

```python
import time, functools

def timed(fn):                      # decorator 1: logging/timing
    @functools.wraps(fn)
    def wrapper(*a, **kw):
        t = time.perf_counter()
        try:
            return fn(*a, **kw)
        finally:
            print(f"{fn.__name__} took {time.perf_counter() - t:.4f}s")
    return wrapper

def retry(times):                   # decorator 2: parameterised, adds retry
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*a, **kw):
            for attempt in range(times):
                try:
                    return fn(*a, **kw)
                except ConnectionError:
                    if attempt == times - 1:
                        raise
        return wrapper
    return deco

@timed
@retry(3)                           # order matters: timed wraps the retrying function
def fetch():
    return "data"

print(fetch())
# fetch took 0.0000s
# data
```

### 3. Composite and a virtual proxy (TypeScript)

```ts
interface Node { size(): number }
class FileNode implements Node {
  constructor(private bytes: number) {}
  size() { return this.bytes; }
}
class Folder implements Node {
  private children: Node[] = [];
  add(n: Node) { this.children.push(n); return this; }
  size() { return this.children.reduce((s, c) => s + c.size(), 0); } // recursion hidden here
}
const root = new Folder().add(new FileNode(100)).add(new Folder().add(new FileNode(50)));
console.log(root.size());
// -> 150

// Virtual proxy: creates the heavy object only on first use
interface Image { render(): string }
class HeavyImage implements Image {
  constructor(private path: string) { console.log("loading", path); }
  render() { return `drawing ${this.path}`; }
}
class LazyImage implements Image {
  private real?: HeavyImage;
  constructor(private path: string) {}
  render() { this.real ??= new HeavyImage(this.path); return this.real.render(); }
}
const img = new LazyImage("big.png");   // nothing loaded yet
console.log(img.render());              // loading big.png, then: drawing big.png
```

### Comparison: which pattern, when

| Situation | Pattern | Why not the neighbour |
| --- | --- | --- |
| Vendor API shape differs from your interface | Adapter | Facade simplifies; it does not translate to a required target interface |
| Two orthogonal dimensions causing class explosion | Bridge | Inheritance multiplies classes |
| Hierarchical data processed recursively | Composite | A flat list loses structure |
| Optional, combinable features per object | Decorator | Subclass per combination explodes |
| Subsystem with 10 classes and a common workflow | Facade | Adapter needs a fixed target |
| Millions of similar objects, memory-bound | Flyweight | Plain objects waste RAM |
| Lazy load, auth check, caching, remote call | Proxy | Decorator is for client-chosen behaviour |

## Pitfalls

- **Confusing Adapter, Facade and Proxy**: ask what the wrapper does to the interface. Translates to a required one: adapter. Simplifies many things: facade. Same interface, controls access: proxy.
- **Decorator order bugs**: `cache(auth(fn))` caches unauthorised results for everyone, while `auth(cache(fn))` does not. Document the intended order and test it.
- **Decorator identity**: wrappers break `instanceof` checks and equality, and a stack of ten layers is hard to debug. Keep stacks shallow and name layers clearly.
- **Composite leaking**: putting `add()` on leaves and throwing at runtime moves a compile-time guarantee to a runtime failure. Choose transparency or safety deliberately.
- **Facade turning into a god class**: if the facade accumulates logic, it becomes the subsystem. Keep it delegating only.
- **Flyweight with mutable shared state**: shared objects must be immutable; if one client mutates it, everyone sees it. It also adds lookup overhead, so measure first.
- **Proxy hiding cost**: a remote proxy that looks like a local call hides network latency and failure. Surface timeouts and errors (see [[backend/resilience-patterns]]).
- **Over-wrapping**: three layers of adapters around your own code is indirection without a vendor boundary to justify it.

> **Note:** Interviewers love "Decorator vs Proxy" and "Adapter vs Facade". Answer with intent first, then show that the class diagrams can look identical.

## Revision questions

<details>
<summary>What is the difference between Decorator and Proxy?</summary>

Both implement the same interface as the object they wrap. A decorator adds new responsibilities and the client decides which to stack (milk, whip). A proxy controls access to the subject (lazy creation, permissions, caching, remote call) and usually manages the real object's lifecycle itself. The structure is almost identical; the intent differs.

</details>

<details>
<summary>When would you use Adapter versus Facade?</summary>

Use an adapter when an existing class has the wrong interface and you must conform to a target interface your client expects (one-to-one translation). Use a facade when a subsystem of many classes is too complex and you want a new, simple entry point. An adapter makes things fit; a facade makes things easy.

</details>

<details>
<summary>What problem does the Bridge pattern solve? Give an example.</summary>

It prevents a class explosion when something varies in two independent dimensions. With shapes (circle, square) and renderers (SVG, canvas), subclassing gives shape-times-renderer classes. With a bridge, `Shape` holds a `Renderer` reference, giving shape-plus-renderer classes, and each side can be extended independently.

</details>

<details>
<summary>Name the kinds of proxy and give a real use for each.</summary>

Virtual (lazy load an image or ORM relation), remote (gRPC stub representing a service elsewhere), protection (check roles before forwarding), caching (memoise an expensive API call), logging or monitoring (record calls and latency), and smart reference (reference counting or locking, like `shared_ptr`). JavaScript's `Proxy` object lets you build any of these by intercepting operations.

</details>

<details>
<summary>How does Flyweight save memory, and what are intrinsic and extrinsic state?</summary>

It shares the part of an object that is identical across many instances (intrinsic state, immutable, such as a tree's mesh or a glyph's outline) and passes the part that varies (extrinsic state, such as coordinates) in from outside. A factory caches flyweights by key. Millions of trees then hold only a pointer to the shared type plus a position.

</details>

<details>
<summary>Why does Composite let clients ignore the difference between leaf and group?</summary>

Both implement one interface, and the composite forwards the call to its children and combines results. So `size()` or `render()` works on a single file or an entire folder tree without the client checking types or writing recursion. The trade-off is where to place child-management methods: on the shared interface (transparent) or only on the composite (safer).

</details>

## Related

- [[design-patterns-creational]] for patterns that build the objects these wrap
- [[design-patterns-behavioral]] for patterns about how objects communicate
- [[solid-principles]] for the Open/Closed and Dependency Inversion ideas behind wrapping
- [[oop-principles]] for composition vs inheritance
- [[low-level-design]] for using these patterns in an LLD round
- [[backend/web-servers-reverse-proxies]] for network-level proxies
- [[backend/architecture-styles]] for hexagonal ports and adapters at system scale
