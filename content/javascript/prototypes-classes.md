---
title: "Prototypes and classes"
summary: "How JavaScript objects inherit: the prototype chain, Object.create, constructor functions, class syntax, static and private members, accessors, inheritance with extends, mixins, and when to prefer composition."
parent: null
order: 40
level: intermediate
tags: [javascript, oop, prototypes, classes]
updated: 2026-12-09
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements
  - https://tc39.es/ecma262/
  - https://javascript.info/prototypes
---

## TL;DR

JavaScript has no classical classes at runtime: every object has a hidden link (its **prototype**) to another object, and property lookups walk that chain until they find the name or reach `null`. The `class` keyword (ES2015) is syntax over this mechanism, plus extras such as `extends`, `super`, `static`, getters/setters and truly private `#fields`. Interviews probe the chain, `new`, `this` in methods, and when composition beats inheritance.

## Explained simply

### The problem, before any jargon

Say you build 1,000 dog objects, and every dog can `bark()`. If each object carried its own copy of the `bark` function, you would store the same code 1,000 times, and fixing a bug in it would mean touching 1,000 objects. You want all dogs to *share* one `bark`, while each dog still keeps its own `name`.

Languages like Java solve this with classes that exist at runtime as blueprints. JavaScript solves it differently: objects simply point at other objects and borrow what they lack. The `class` keyword you see in modern code is a friendlier way of writing that same pointing. If you know only the `class` syntax, puzzles like "why is `this` undefined here?" or "why do all my instances share one array?" look random. Once you see the pointing underneath, they become obvious.

### The picture to keep in your head

Think of each object as a person with a personal notebook and one mentor they can ask.

- What is written in a person's own notebook are their **own properties** (for a dog: `name`).
- Their mentor is their **prototype**: a single hidden link to another object. You read it with `Object.getPrototypeOf(obj)`.
- When you ask an object for something (`dog.bark`), it checks its own notebook first. If the answer is not there, it asks its mentor, who checks their notebook and may ask *their* mentor, and so on. This hand-off is called **delegation**, and the line of mentors is the **prototype chain**.
- The chain ends at `null`. If nobody along the chain has the name, the answer is `undefined`.
- Writing is different from reading. `dog.color = "brown"` always writes in the dog's own notebook. It never edits the mentor's notebook.

Shared methods like `bark` are written once in the mentor's notebook, and every dog that has that mentor can use them. That is the whole trick.

A **class** is then a recipe for making people who all get the same mentor. `class Dog { bark() {...} }` creates a function `Dog` plus an object `Dog.prototype` that holds `bark`. Every `new Dog()` gets its own notebook (with `name`) and gets `Dog.prototype` as its mentor. `extends` gives that mentor a mentor of its own: `class Dog extends Animal` makes `Dog.prototype` delegate to `Animal.prototype`.

### Step by step: following a lookup

```js
const animal = { eats: true, walk() { return "walking"; } };
const rabbit = Object.create(animal, { jumps: { value: true, enumerable: true } });

console.log(rabbit.jumps);   // true
console.log(rabbit.eats);    // true
console.log(rabbit.fly);     // undefined
rabbit.eats = false;
console.log(animal.eats, rabbit.eats); // true false
```

`Object.create(animal)` makes a new object whose mentor is `animal`. Now trace it:

| Line | Look in `rabbit` | Look in `animal` | Look in `Object.prototype` | Result |
| --- | --- | --- | --- | --- |
| `rabbit.jumps` | found | (not asked) | (not asked) | `true` |
| `rabbit.eats` | missing | found | (not asked) | `true` |
| `rabbit.fly` | missing | missing | missing, then `null` | `undefined` |

1. `rabbit.jumps` is in rabbit's own notebook, so the lookup stops at step one.
2. `rabbit.eats` is not, so rabbit asks its mentor `animal`, which has it.
3. `rabbit.fly` is nowhere. After `animal` comes `Object.prototype` (where built-in helpers like `toString` live), and after that, `null`. Answer: `undefined`.
4. `rabbit.eats = false` writes into rabbit's own notebook. `animal.eats` is still `true`. The rabbit's new `eats` now hides (or **shadows**) the inherited one.

`Object.hasOwn(rabbit, "eats")` was `false` before step 4 and is `true` after it: it checks only the object's own notebook.

### What `new` does, in four plain steps

When you write `new Dog("Rex")`, the engine:

1. Creates an empty object.
2. Sets its mentor to `Dog.prototype`.
3. Runs the `Dog` function with `this` meaning that new object, so `this.name = "Rex"` writes into its own notebook.
4. Returns the object.

Watch the two similar names. `Dog.prototype` is a property on the *function*: the object that future instances will get as their mentor. `Object.getPrototypeOf(rex)` is the instance's *actual* mentor link. For `rex`, they are the same object.

### What `class` adds on top

The `class` keyword does the steps above with cleaner syntax and a few stricter rules:

- Methods written in the class body go on the shared prototype, once.
- **Fields** (like `count = 0;`) are created in each instance's own notebook. Put state here, never on the prototype, or every instance shares one copy.
- **Private fields** (`#balance`) are enforced by the engine: code outside the class body cannot even name them.
- **`static`** members live on the class function itself, not on instances (for example a factory `Dog.create()`).
- `super(...)` in a child constructor runs the parent's setup. You must call it before using `this`.
- Calling a class without `new` throws an error, which protects you from a classic bug in older constructor functions.

### Inheritance or composition?

Inheritance says "a `Dog` *is an* `Animal`". It works well for short, stable chains. Deep chains get fragile: change a parent and every child changes behaviour. The common alternative is **composition**: build an object from small independent pieces of behaviour (a `canFly` piece, a `canSwim` piece) instead of from a tall family tree. A duck gets both pieces; a robot can reuse `canFly` without pretending to be an animal.

### How to spot it

- A method works as `obj.method()` but throws when passed as a callback (`setTimeout(obj.method)`): the method was borrowed from the prototype and lost its `this`.
- Every instance suddenly shares one list: someone put an array on the prototype instead of in a field.
- `for...in` shows keys you did not set: it walks inherited enumerable keys too; `Object.keys` does not.
- `x instanceof Foo` is true: `Foo.prototype` sits somewhere in `x`'s chain.
- Custom errors (`class HttpError extends Error`) and framework base classes are where you will write `extends` most in practice.

## Core idea

### Objects link to objects

Every object has an internal slot called `[[Prototype]]`. You read it with `Object.getPrototypeOf(obj)` (the legacy accessor `obj.__proto__` exists but avoid it in new code). When you read `obj.name`:

1. If `obj` has its own property `name`, return it.
2. Otherwise look at `obj`'s prototype; repeat.
3. If the chain ends at `null` without a match, the result is `undefined`.

This is **delegation**: an object that lacks a property hands the lookup to its prototype. The sequence of objects is the **prototype chain**. Writes are different: `obj.x = 1` creates or updates an **own** property on `obj` and does not touch the prototype (unless the prototype defines a setter or a non-writable property, which then blocks or intercepts the write).

```mermaid
flowchart LR
  d["dog instance<br/>own: name"] --> DP["Dog.prototype<br/>bark()"]
  DP --> AP["Animal.prototype<br/>speak()"]
  AP --> OP["Object.prototype<br/>toString(), hasOwnProperty()"]
  OP --> N["null"]
```

### Three ways to create a link

**1. `Object.create(proto)`** makes a new object whose prototype is `proto`. It is the most direct form of the mechanism.

**2. Constructor functions and `new`.** A function used with `new` is a **constructor**. Every ordinary function has a `prototype` property (not to be confused with `[[Prototype]]`). `new F(args)` does four things:

1. Creates an empty object.
2. Sets its `[[Prototype]]` to `F.prototype`.
3. Calls `F` with `this` bound to that object.
4. Returns the object (unless `F` explicitly returns a different object).

**3. `class` syntax**, covered below, which does the same work with cleaner syntax and stricter rules.

Terminology trap: `F.prototype` is the object that instances will delegate to; `instance.__proto__` / `Object.getPrototypeOf(instance)` is the link actually used. `F.prototype.constructor === F` points back from the prototype to the function.

### Own versus inherited properties

- `Object.hasOwn(obj, key)` (ES2022) checks own properties only; prefer it over `obj.hasOwnProperty(key)`, which breaks on objects created with `Object.create(null)`.
- `key in obj` checks own and inherited.
- `for...in` iterates enumerable own and inherited string keys; `Object.keys`, `Object.values`, `Object.entries` return own enumerable only.
- `instanceof` checks whether `F.prototype` appears anywhere in an object's prototype chain. `Symbol.hasInstance` can customise it.

**Shadowing**: an own property with the same name as an inherited one hides the inherited one.

### Class syntax

```js
class Animal {
  name;                       // public instance field (ES2022)
  #energy = 10;               // private instance field
  static count = 0;           // static field on the class itself

  constructor(name) {
    this.name = name;
    Animal.count++;
  }

  speak() {                   // goes on Animal.prototype, shared by all instances
    return `${this.name} makes a sound`;
  }

  get energy() { return this.#energy; }     // accessor
  set energy(v) {
    if (v < 0) throw new RangeError("negative energy");
    this.#energy = v;
  }

  #burn(n) { this.#energy -= n; }           // private method
  run() { this.#burn(2); return this; }

  static create(name) { return new this(name); }   // static factory

  static { /* static initialisation block, ES2022 */ }
}
```

Facts to know:

- A class is a function. `typeof Animal === "function"`, but calling it without `new` throws `TypeError`.
- Class declarations are hoisted but sit in the **temporal dead zone** until evaluated, like `let`.
- Class bodies run in **strict mode** automatically.
- Methods are non-enumerable and placed on the prototype. **Fields** (`name;`) are created per instance, so an arrow-function field costs one function object per instance (but gives a bound `this`).
- **Private members** (`#x`, ES2022; supported in all current evergreen browsers and Node 14.6+/18+) are enforced by the engine, not by convention. `obj.#x` outside the class is a syntax error, and `#x in obj` (ergonomic brand check) tests whether an object has that private field. Private names are not inherited by name: a subclass cannot read the parent's `#x`.
- **Accessors** (`get`/`set`) define computed properties.
- **Static** members belong to the constructor function, and subclasses inherit them via the constructor's own prototype chain (`Dog.__proto__ === Animal`).

### Inheritance with `extends` and `super`

```js
class Dog extends Animal {
  constructor(name, tricks = []) {
    super(name);        // must run before touching `this` in a derived constructor
    this.tricks = tricks;
  }
  speak() {
    return super.speak() + ": woof";   // call the parent's method
  }
}
```

`extends` sets up two links: `Dog.prototype` delegates to `Animal.prototype` (instances inherit methods), and `Dog` delegates to `Animal` (statics inherit). In a derived constructor, `this` is uninitialised until `super(...)` returns; touching it earlier throws `ReferenceError`. `extends` also works with built-ins (`Array`, `Error`, `Map`), which is how custom errors are written:

```js
class HttpError extends Error {
  constructor(status, message, options) {
    super(message, options);      // options.cause is supported (ES2022)
    this.name = "HttpError";
    this.status = status;
  }
}
```

### The same thing without `class`

```js
function Animal(name) { this.name = name; }
Animal.prototype.speak = function () { return this.name + " makes a sound"; };

function Dog(name) { Animal.call(this, name); }          // "super" call
Dog.prototype = Object.create(Animal.prototype);         // link the chain
Dog.prototype.constructor = Dog;                         // repair the back-pointer
```

Knowing this is what interviewers mean by "how does inheritance work under the hood".

### Types of object-creation and reuse patterns

| Pattern | How | Pros | Cons | Use when |
| --- | --- | --- | --- | --- |
| Object literal | `{ a: 1 }` | Simplest; prototype is `Object.prototype` | No sharing of methods | One-off objects, config |
| `Object.create(proto)` | Explicit link, optionally with property descriptors | Pure delegation, no constructor | Verbose; no initialiser | Prototype-based design, `Object.create(null)` dictionaries |
| Constructor function + `prototype` | `new F()` | Works everywhere, shared methods | Easy to forget `new`; manual inheritance | Legacy code |
| `class` | `class A {}` | Clear syntax, private fields, `super`, `static` | Hides prototypes; inheritance temptation | Entities with identity and behaviour |
| Factory function (closure) | `function make() { let x; return { get() {...} } }` | True privacy via closure, no `this`, no `new` | Methods duplicated per object (memory) | Small objects, module-like singletons |
| Mixin | Function that takes a base class and returns a subclass | Combine behaviours without deep trees | Hard to trace; name collisions | Cross-cutting capabilities |
| Object composition | Objects hold other objects / copy behaviours with `Object.assign` | Flexible, testable | Delegation boilerplate | Most business logic |

### Mixins

JavaScript supports single inheritance only. A **mixin** is a class factory:

```js
const Serializable = (Base) => class extends Base {
  toJSON() { return { ...this }; }
};
const Timestamped = (Base) => class extends Base {
  createdAt = Date.now();
};

class User extends Timestamped(Serializable(Object)) {}
```

### Inheritance versus composition

**Inheritance** models "is-a" (a `Dog` is an `Animal`). **Composition** models "has-a" or "can-do": an object holds collaborators and delegates to them.

Problems with deep inheritance: tight coupling (the **fragile base class problem**, where changing a parent breaks children), the gorilla/banana problem (you wanted a banana, you got the gorilla holding it and the whole jungle), and hierarchies that cannot express objects that mix traits (a `FlyingSwimmingAnimal`). Guidance used by most teams: favour composition and small interfaces; use inheritance for shallow, stable "is-a" relationships and for framework base classes (`Error`, `HTMLElement`, `Component` in older React).

### Built-in prototypes and their risks

Array methods live on `Array.prototype`; adding to built-ins (monkey patching) can collide with future standard methods. This is why `Array.prototype.flatten` became `flat`: the old library name broke the web (**SmooshGate**). Do not modify built-ins in application code; use polyfills that follow the spec.

## Example

### 1. Inspecting the chain

```js
const animal = { eats: true, walk() { return "walking"; } };
const rabbit = Object.create(animal, { jumps: { value: true, enumerable: true } });

console.log(rabbit.eats);                          // true (inherited)
console.log(Object.hasOwn(rabbit, "eats"));        // false
console.log(Object.getPrototypeOf(rabbit) === animal); // true
for (const k in rabbit) console.log(k);            // "jumps" then "eats"
console.log(Object.keys(rabbit));                  // ["jumps"]

rabbit.eats = false;                               // creates an own property; animal unchanged
console.log(animal.eats, rabbit.eats);             // true false
```

### 2. Method sharing and the lost `this`

```js
class Counter {
  count = 0;
  inc() { this.count++; }           // shared on Counter.prototype
  incArrow = () => { this.count++; } // one per instance, `this` always the instance
}

const c = new Counter();
const { inc, incArrow } = c;
try { inc(); } catch (e) { console.log(e.constructor.name); } // TypeError (this is undefined in strict mode)
incArrow();
console.log(c.count);               // 1
console.log(c.inc === new Counter().inc);          // true: same function on the prototype
console.log(c.incArrow === new Counter().incArrow); // false: distinct closures
```

### 3. Composition instead of a hierarchy

```ts
// Behaviours as small, independent pieces
const canFly = (state: { x: number }) => ({ fly: () => { state.x += 10; return state.x; } });
const canSwim = (state: { x: number }) => ({ swim: () => { state.x += 2; return state.x; } });

function makeDuck(name: string) {
  const state = { x: 0 };            // private via closure
  return { name, ...canFly(state), ...canSwim(state) };
}

const duck = makeDuck("Donald");
console.log(duck.fly(), duck.swim()); // 10 12
```

No `Duck extends FlyingSwimmingBird` tree, and a robot can reuse `canFly` without being an animal.

### 4. Private fields and brand checks

```js
class Account {
  #balance = 0;
  static isAccount(o) { return #balance in o; }   // brand check
  deposit(n) { this.#balance += n; return this; }
}
console.log(Account.isAccount(new Account()));   // true
console.log(Account.isAccount({}));              // false
// new Account().#balance                         // SyntaxError outside the class
```

## Pitfalls

- Mixing up `F.prototype` (the object given to instances) with `obj.__proto__` / `Object.getPrototypeOf(obj)` (an object's actual parent). Only functions have a `prototype` property used by `new`.
- Putting mutable data on a prototype (`Foo.prototype.items = []`): every instance shares the same array. Initialise state in the constructor or a field.
- Passing a method as a callback (`button.onclick = obj.method`) loses `this`. Bind it, use an arrow, or wrap it. See [[this-and-functions]].
- Reading `this` before `super()` in a derived constructor throws `ReferenceError`; forgetting `new` with a class throws `TypeError`, whereas a plain constructor function silently sets globals (or throws in strict mode).
- Arrow-function class fields give correct `this` but one copy per instance, cannot be overridden via `super.method()`, and are not on the prototype (harder to mock/spy).
- Deep inheritance hierarchies: prefer composition. Overriding a method changes behaviour for every caller of the base type, which can silently break the base class's assumptions.
- `Object.setPrototypeOf` and changing `__proto__` after creation deoptimise objects in engines; set the prototype at creation with `Object.create` or `class`.
- Treating `#private` as the same as TypeScript's `private`: TypeScript's keyword is only a compile-time check, while `#x` is enforced at runtime (and costs a little in transpiled output for old targets).

> **Note:** `class` does not give you Java-style classes. Instances are ordinary objects, methods are ordinary functions on a prototype, and `typeof SomeClass` is `"function"`. If a puzzle looks inconsistent with Java rules, think "chain of objects".

## Revision questions

<details>
<summary>What is the prototype chain and how does property lookup work?</summary>

Every object has an internal `[[Prototype]]` link to another object or `null`. On a read, the engine checks the object's own properties, then its prototype, then the prototype's prototype, until it finds the key or hits `null` (result `undefined`). Writes create or update own properties and do not modify the prototype, except when a setter or read-only property on the chain intervenes.

</details>

<details>
<summary>What does the `new` operator do, step by step?</summary>

It creates a fresh object, sets its `[[Prototype]]` to `Constructor.prototype`, calls the constructor with `this` bound to the new object, and returns that object, unless the constructor returns another object, in which case that object is returned instead (primitive return values are ignored).

</details>

<details>
<summary>Is `class` in JavaScript just syntactic sugar? What does it add beyond prototypes?</summary>

Mostly sugar over prototypes and constructor functions, but not purely: class constructors cannot be called without `new`, class bodies are strict, methods are non-enumerable, there is a TDZ, `super` and `extends` set up both the instance and static chains, derived constructors must call `super()`, and private `#` fields and brand checks have no exact prototype equivalent. So it is better described as "sugar plus stricter semantics".

</details>

<details>
<summary>What is the difference between `#private` fields and a `_private` naming convention or TypeScript's `private`?</summary>

`#x` is enforced by the JavaScript engine: access from outside the class body is a syntax error, and it is not visible through reflection (`Object.keys`, proxies do not intercept it). `_x` is only a convention and TypeScript's `private` is erased at compile time, so both are accessible at runtime.

</details>

<details>
<summary>Why do people say "favour composition over inheritance"? Show how you would apply it.</summary>

Inheritance couples a child to a parent's implementation and forces a single hierarchy, which breaks when behaviours need to be combined in ways the tree does not allow. Composition assembles behaviour from independent pieces: a `Logger` or `Cache` object is injected or spread into a factory (as in the `canFly`/`canSwim` example), so parts can be tested and swapped independently. Keep inheritance for shallow, stable is-a relationships and framework base classes.

</details>

<details>
<summary>What does `Object.create(null)` give you and when is it useful?</summary>

An object with no prototype, so it has no inherited keys such as `toString` or `__proto__`. It is a safe dictionary for arbitrary user-supplied keys (avoiding prototype-pollution style bugs), but it lacks helpers like `hasOwnProperty`, so use `Object.hasOwn` or `in`. A `Map` is often an even better choice.

</details>

## Related

- [[this-and-functions]] for how `this` is bound, which decides whether methods work as callbacks
- [[scope-closures-hoisting]] for closure-based privacy used by factory functions
- [[objects-arrays-es]] for destructuring, spread and `structuredClone`, which copy own properties only
- [[js-basics]] for the object and primitive types underneath
- [[typescript-basics]] for `private`, `protected`, `abstract` and interfaces layered on classes
- [[js-interview-questions]] for prototype and `this` puzzles in interview form
- [[react/react-fundamentals]] for why modern React favours composition and function components over class inheritance
