---
title: "Clean code and refactoring"
summary: "Writing code that humans can read and change: naming, small functions, honest comments, the main code smells, a catalogue of safe refactorings, and when DRY, KISS and YAGNI help or hurt."
parent: null
order: 60
level: beginner
tags: [clean-code, refactoring, design]
updated: 2026-12-08
sources:
  - https://refactoring.guru/refactoring/catalog
  - https://refactoring.guru/refactoring/smells
  - https://martinfowler.com/books/refactoring.html
  - https://martinfowler.com/bliki/Yagni.html
  - https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction
---

## TL;DR

**Clean code** is code that a teammate can read, understand and change safely without asking you what it does. **Refactoring** is changing the internal structure of code without changing its observable behaviour, done in tiny steps protected by tests. Good names, small focused functions, and spotting **code smells** (symptoms of deeper design trouble) get you most of the way. DRY, KISS and YAGNI are heuristics, not laws.

## Core idea

Code is read far more often than it is written. Most of the cost of software is maintenance, so the goal is to minimise the time a new reader needs to understand a piece of code and to make a change with confidence.

### Naming

A name is a tiny piece of documentation that cannot go stale if the code is renamed with it.

- **Reveal intent**: `elapsedDays` beats `d`. `isEligibleForDiscount(user)` beats `check(user)`.
- **Use the domain's words**: if the business says "invoice", do not call it `bill` in one file and `receipt` in another. This shared vocabulary is called a **ubiquitous language** (see [[backend/ddd-cqrs-event-sourcing]]).
- **Nouns for things, verbs for actions**: classes and variables are nouns (`PaymentGateway`), functions are verbs (`chargeCard`). Booleans read as questions (`isActive`, `hasPermission`).
- **Length matches scope**: `i` is fine in a three-line loop; a module-level constant deserves a long, precise name.
- **Avoid noise and encodings**: `data`, `info`, `manager`, `util`, `UserObj`, Hungarian prefixes. Avoid abbreviations only your team understands.
- **One word per concept**: do not mix `fetch`, `get`, `retrieve` for the same operation.
- **Avoid misleading names**: `accountList` that is actually a set; `getUser` that also creates a user.

### Functions

- **Do one thing** at one level of abstraction. If you can describe a function only with "and", split it. A function that mixes high-level steps with low-level string handling is hard to read.
- **Small**: not a line-count rule, but if you need to scroll or add comments to mark sections, extract functions named after those sections.
- **Few parameters**: more than three is a smell. Group related values into an object (**parameter object**), for example `DateRange(start, end)`.
- **No flag arguments**: `render(true)` is unreadable. Prefer `renderForPrint()` and `renderForScreen()`.
- **Command-query separation**: a function either changes state (command) or returns information (query), not both. `stack.pop()` is a famous deliberate exception.
- **Avoid hidden side effects**: a function called `validate` should not write to the database.
- **Prefer early returns (guard clauses)** over deep nesting.
- **Pure functions** (same inputs give same outputs, no side effects) are the easiest code to test and reason about. Push side effects to the edges.

### Comments

The best comment is code that needs none, but comments are still valuable when they explain things code cannot.

| Good comment | Bad comment |
| --- | --- |
| Why a decision was made ("the vendor API rate-limits to 5 rps") | Restating the code (`i++ // increment i`) |
| A warning about a non-obvious consequence | Commented-out code (version control remembers it) |
| Link to an issue, RFC or spec | Journal or changelog comments (use git history) |
| Public API documentation (docstrings, TSDoc) | A comment that apologises for confusing code (fix the code) |
| `TODO(ticket)` with an owner | Comments that drifted out of date and now lie |

### Code smells

A **code smell** is a surface symptom that often (not always) points to a deeper design problem. The term comes from Kent Beck and Martin Fowler. Here are the classic families.

| Smell | What it looks like | Typical refactoring |
| --- | --- | --- |
| Long function | Scrolling, section comments | Extract Function |
| Large class (God object) | One class with many unrelated fields and methods | Extract Class |
| Long parameter list | 5+ arguments | Introduce Parameter Object |
| Duplicated code | Same logic copy-pasted | Extract Function, Pull Up Method |
| Feature envy | A method uses another object's data more than its own | Move Method |
| Data clumps | The same 3 fields travel together everywhere | Extract Class / Value Object |
| Primitive obsession | Strings and ints for money, emails, ids | Replace Primitive with Object |
| Switch statements on type | Same `switch` repeated in many places | Replace Conditional with Polymorphism |
| Shotgun surgery | One change needs edits in many files | Move Method / Inline Class to gather |
| Divergent change | One class changes for many unrelated reasons | Extract Class (single responsibility) |
| Speculative generality | Hooks and abstractions nobody uses | Remove, Inline |
| Dead code | Unused functions, branches, flags | Delete |
| Message chains | `a.getB().getC().getD()` | Hide Delegate (Law of Demeter) |
| Middle man | A class that only delegates | Remove Middle Man |
| Inappropriate intimacy | Two classes poke each other's internals | Move Method, Extract Class |
| Comments as deodorant | Long comment compensating for a messy block | Extract Function with a good name |
| Mutable global state | Hidden coupling | Pass dependencies explicitly |
| Magic numbers | `if (status === 3)` | Replace with named constant or enum |

### Refactoring catalogue

**Refactoring** (Fowler) is a disciplined technique for restructuring code without changing behaviour. The workflow is a loop: ensure tests pass, make one small structural change, run tests, commit. Never mix refactoring and feature work in the same commit; it makes review and rollback painful. The most useful moves:

- **Extract Function / Method**: turn a block into a named function. The single most used refactoring.
- **Inline Function**: the reverse, when the body is as clear as the name.
- **Extract Variable**: name a complex expression (`const isWeekend = day === 0 || day === 6`).
- **Rename**: the cheapest, highest-value refactoring. Use the IDE's rename so all usages update.
- **Move Function / Field**: put behaviour next to the data it uses.
- **Extract Class / Inline Class**: split or merge responsibilities.
- **Introduce Parameter Object**: bundle parameters that travel together.
- **Replace Conditional with Polymorphism**: replace repeated `switch` on a type with subclasses or strategy objects (see [[design-patterns-behavioral]]).
- **Decompose Conditional**: extract condition and branches into named functions.
- **Replace Nested Conditional with Guard Clauses**.
- **Replace Magic Number with Symbolic Constant**.
- **Encapsulate Variable / Collection**: hide raw state behind accessors.
- **Replace Temp with Query**, **Split Variable**, **Remove Dead Code**.
- **Strangler fig** at system scale: grow new code around the old and redirect traffic piece by piece instead of a big rewrite (see [[software-architecture]]).

```mermaid
flowchart LR
  A["Tests are green"] --> B["One small structural change"]
  B --> C["Run tests"]
  C -->|green| D["Commit"]
  C -->|red| E["Revert, take a smaller step"]
  D --> A
  E --> B
```

### DRY, KISS, YAGNI and friends

- **DRY (Don't Repeat Yourself)**: every piece of knowledge should have one authoritative representation. It is about duplicated *knowledge*, not duplicated characters. Two code blocks that look the same but change for different reasons should stay separate. Sandi Metz: "duplication is far cheaper than the wrong abstraction". A useful rule is the **rule of three**: tolerate duplication twice, abstract on the third occurrence, when you can see the real pattern.
- **KISS (Keep It Simple)**: choose the simplest design that solves the problem. Simple is not the same as easy; it means few moving parts.
- **YAGNI (You Aren't Gonna Need It)**: do not build features or flexibility for hypothetical future needs. Speculative code costs to write, read and maintain, and the guess is usually wrong. YAGNI does not forbid good design or tests; it forbids unneeded capability.
- **Law of Demeter**: talk to your friends, not strangers (avoid long call chains).
- **Boy Scout rule**: leave code a little cleaner than you found it.
- **Tell, don't ask**: tell an object to do something rather than pull its data and decide for it.
- **Separation of concerns** and **single responsibility** (see [[solid-principles]]).

### When not to refactor

Without tests you cannot be sure behaviour is preserved, so first add **characterization tests** that pin down current behaviour (see [[testing-strategy]]). Do not refactor code you are about to delete, and do not start a refactor right before a release. Keep the change set small enough to review.

## Explained simply

Think of a kitchen. A clean kitchen has labelled jars (names), one tool per job (small functions), and a recipe that says why you rest the dough rather than "rest dough" next to every step (comments explaining why). Smells are the smell of old milk: not yet an illness, but a sign something needs attention. Refactoring is tidying the kitchen while service continues, one drawer at a time, and checking after each drawer that the stove still works (tests).

## Example

### Example 1: one function, three refactorings

Before (TypeScript):

```ts
function proc(o: any) {
  // calc total
  let t = 0;
  for (let i = 0; i < o.items.length; i++) {
    t += o.items[i].p * o.items[i].q;
  }
  if (o.cust.type == 2) {
    t = t * 0.9;
  }
  if (t > 1000) {
    t = t - 50;
  }
  return t;
}
```

After: renamed, magic numbers named, conditionals extracted, one level of abstraction per function.

```ts
type Item = { price: number; quantity: number };
type Customer = { tier: "regular" | "premium" };
type Order = { items: Item[]; customer: Customer };

const PREMIUM_DISCOUNT = 0.1;
const BULK_THRESHOLD = 1000;
const BULK_REBATE = 50;

const subtotal = (items: Item[]) =>
  items.reduce((sum, i) => sum + i.price * i.quantity, 0);

const applyTierDiscount = (amount: number, c: Customer) =>
  c.tier === "premium" ? amount * (1 - PREMIUM_DISCOUNT) : amount;

const applyBulkRebate = (amount: number) =>
  amount > BULK_THRESHOLD ? amount - BULK_REBATE : amount;

export function orderTotal(order: Order): number {
  const discounted = applyTierDiscount(subtotal(order.items), order.customer);
  return applyBulkRebate(discounted);
}
```

Behaviour is identical (`type == 2` became `"premium"`), and each rule can be tested alone. The refactor was done as: Rename, Replace Magic Number, Extract Function, run tests after each.

### Example 2: replace conditional with polymorphism (Python)

```python
# Before: the same switch will be repeated for every new operation
def area(shape):
    if shape["kind"] == "circle":
        return 3.14159 * shape["r"] ** 2
    elif shape["kind"] == "rect":
        return shape["w"] * shape["h"]
    raise ValueError(shape["kind"])

# After: adding a shape means adding a class, not editing every switch
from dataclasses import dataclass
from math import pi
from typing import Protocol

class Shape(Protocol):
    def area(self) -> float: ...

@dataclass
class Circle:
    r: float
    def area(self) -> float:
        return pi * self.r ** 2

@dataclass
class Rect:
    w: float
    h: float
    def area(self) -> float:
        return self.w * self.h

print(sum(s.area() for s in [Circle(1), Rect(2, 3)]))  # 9.141592653589793
```

### Example 3: guard clauses

```python
# Nested
def ship(order):
    if order is not None:
        if order.paid:
            if order.items:
                return dispatch(order)
    return None

# Flat
def ship(order):
    if order is None or not order.paid or not order.items:
        return None
    return dispatch(order)
```

## Pitfalls

- **Abstracting too early.** Merging two similar-looking pieces of code creates a shared function full of flags. Wait for the third case, or until you know they change together.
- **Refactoring without tests.** You cannot prove behaviour is unchanged. Add characterization tests first.
- **Mixing refactor and feature commits.** Reviewers cannot tell what changed in behaviour. Separate commits or PRs.
- **Over-small functions.** Dozens of one-line functions that must be read in sequence hurt as much as one giant function. Extract for meaning, not for line count.
- **Comments that restate or lie.** Delete them or fix them when the code changes.
- **Cosmetic arguments.** Style disputes belong to formatters and linters (Prettier, Black, ESLint, Ruff), not code review.
- **Big-bang rewrites.** They usually take longer than planned and lose hidden behaviour. Prefer incremental refactoring or the strangler approach.
- **Treating principles as laws.** DRY, KISS and YAGNI sometimes conflict (DRY adds abstraction, YAGNI says wait). Use judgement and consider the cost of change.

> **Note:** Clean code is not about beauty. It is a bet that the code will be changed again by someone who does not remember why it was written. Optimise for that reader, and measure by how safely you can change it.

## Revision questions

<details>
<summary>What is the difference between refactoring and rewriting, and what makes refactoring safe?</summary>

Refactoring changes structure without changing observable behaviour, in small steps, each verified by automated tests and committed independently. A rewrite replaces code wholesale and risks losing behaviour. Safety comes from tests (add characterization tests for legacy code), tiny steps, IDE-automated moves, and not mixing in feature changes.

</details>

<details>
<summary>Is DRY always right? Give a case where removing duplication makes code worse.</summary>

No. DRY is about duplicated knowledge, not similar text. If two blocks look alike but change for different business reasons (say shipping and tax rounding), merging them couples unrelated rules and the shared function grows flags and branches. That is the "wrong abstraction". Use the rule of three and abstract once the real pattern is clear.

</details>

<details>
<summary>Name five code smells and the refactoring you would use for each.</summary>

Long function: Extract Function. Long parameter list: Introduce Parameter Object. Feature envy: Move Method. Repeated type switch: Replace Conditional with Polymorphism. Primitive obsession: Replace Primitive with Object (a Money or Email value object). Others: shotgun surgery (Move Method), message chains (Hide Delegate), dead code (delete).

</details>

<details>
<summary>What does YAGNI mean and how does it differ from skipping good design?</summary>

YAGNI says do not build capability you do not need yet, because speculative features cost effort and are usually guessed wrong. It does not say write messy code: keep code simple, tested and easy to change so adding the feature later is cheap. Good design lowers the cost of change; speculation pays it up front.

</details>

<details>
<summary>When is a comment better than a rename or an extracted function?</summary>

When the information is not expressible in code: why a decision was made, a business or legal constraint, a workaround for a library bug with a link, a performance trade-off, or public API documentation. For "what does this block do", extract a function with a good name instead.

</details>

<details>
<summary>What is command-query separation and why does it help?</summary>

A method should either change state (command, returns nothing) or return data (query, no side effects), not both. Queries become safe to call repeatedly, reorder, cache and test; side effects are visible at the call site.

</details>

## Related

- [[oop-principles]] for the object model that smells and refactorings operate on
- [[solid-principles]] for the design rules behind many refactorings
- [[design-patterns-behavioral]] for the patterns that replace conditionals
- [[testing-strategy]] for the safety net that makes refactoring possible
- [[code-review-collaboration]] for reviewing refactors well
- [[software-architecture]] for refactoring at system scale
- [[backend/testing-backend]] for testing in backend services
