---
title: "JavaScript basics and types"
summary: "The JavaScript type system from the ground up: the seven primitives and objects, let/const/var, type coercion, == vs ===, truthiness, typeof quirks, and the equality and comparison rules interviewers love."
parent: null
order: 10
level: beginner
tags: [javascript, types, fundamentals]
updated: 2026-12-08
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Grammar_and_types
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Equality_comparisons_and_sameness
  - https://tc39.es/ecma262/
  - https://exploringjs.com/js/book/
---

## TL;DR

JavaScript has **seven primitive types** (string, number, bigint, boolean, undefined, null, symbol) that are immutable and compared by value, and **objects** (including arrays and functions) that are compared by reference. Use `const` by default, `let` when you must reassign, and avoid `var`. The language silently converts types (**coercion**), so prefer `===` over `==`, know the eight **falsy** values, and remember that `typeof null` is `"object"` for historical reasons.

## Core idea

### Values and variables

A **value** is a piece of data (`42`, `"hi"`, `{ a: 1 }`). A **variable** is a named slot that holds a value. JavaScript is **dynamically typed**: variables have no declared type, values do. The same variable can hold a number now and a string later. It is also **weakly typed** in the sense that operators will convert values between types for you.

```js
let x = 42;     // x holds a number
x = "forty-two"; // now it holds a string; no error
```

(TypeScript adds static types on top at build time; see [[typescript-basics]].)

### The primitive types

A **primitive** is a value that is not an object and has no methods of its own. Primitives are **immutable**: you cannot change a string in place, you can only create a new one.

| Type | Example | Notes |
| --- | --- | --- |
| `string` | `"hello"`, `'hi'`, `` `x=${1}` `` | UTF-16 code units. Immutable. |
| `number` | `42`, `3.14`, `NaN`, `Infinity` | 64-bit IEEE 754 double. No separate integer type. |
| `bigint` | `9007199254740993n` | Arbitrary-precision integers. Cannot mix with `number` in arithmetic. |
| `boolean` | `true`, `false` | |
| `undefined` | `undefined` | "No value assigned yet." Default for unassigned variables and missing properties. |
| `null` | `null` | "Intentionally no value." Set by the programmer. |
| `symbol` | `Symbol("id")` | Unique, unguessable keys. Used for protocols like `Symbol.iterator`. |

Everything else is an **object**: plain objects, arrays, functions, dates, maps, sets, regexes, errors.

### Number quirks

Because `number` is a double, `0.1 + 0.2 === 0.30000000000000004`. Integers are exact only up to `Number.MAX_SAFE_INTEGER` (2^53 - 1 = 9007199254740991). Beyond that use `bigint`. `NaN` ("not a number") is a `number` value produced by failed math (`0 / 0`, `Number("abc")`) and is the only value not equal to itself, so use `Number.isNaN(x)` (not the older global `isNaN`, which coerces first).

```js
0.1 + 0.2;                    // 0.30000000000000004
Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON; // true: compare floats with a tolerance
NaN === NaN;                  // false
Number.isNaN("abc");          // false (not coerced)
isNaN("abc");                 // true  (coerced to NaN first; avoid)
2 ** 53 === 2 ** 53 + 1;      // true: precision lost beyond the safe range
```

### Primitives vs objects: value vs reference

When you assign or pass a primitive, the value is copied. When you assign or pass an object, you copy the **reference** (a pointer to the same object in memory). Two variables then point at one object.

```mermaid
flowchart LR
  subgraph Stack["Variables"]
    a["a = 5"]
    b["b = 5"]
    o1["o1 -> ref"]
    o2["o2 -> ref"]
  end
  subgraph Heap["Heap"]
    obj["{ n: 1 }"]
  end
  o1 --> obj
  o2 --> obj
```

(Engines may store things differently internally; this is the mental model the language guarantees.)

```js
let a = 5;
let b = a;
b = 6;
console.log(a); // 5: primitives are copied

const o1 = { n: 1 };
const o2 = o1;   // copies the reference, not the object
o2.n = 2;
console.log(o1.n); // 2: both names see the same object

console.log({ n: 1 } === { n: 1 }); // false: different objects
console.log("a" === "a");           // true: primitives compare by value
```

### Declaring variables: `var`, `let`, `const`

| | `var` | `let` | `const` |
| --- | --- | --- | --- |
| Scope | Function (or global) | Block `{ }` | Block `{ }` |
| Re-declare in same scope | Allowed | Error | Error |
| Re-assign | Yes | Yes | No |
| Hoisted | Yes, initialised to `undefined` | Yes, but in the **TDZ** until declared | Same as `let` |
| Becomes property of `globalThis` at top level (scripts) | Yes | No | No |

`const` prevents re-assigning the **binding**, not mutating the **value**: `const arr = []; arr.push(1)` is fine. Scope, hoisting and the **temporal dead zone (TDZ)** are covered in [[scope-closures-hoisting]]. Practical rule: `const` by default, `let` for values that change, never `var` in new code.

### `typeof` and its quirks

`typeof` returns a string naming the type of its operand.

```js
typeof "a";          // "string"
typeof 1;            // "number"
typeof 1n;           // "bigint"
typeof true;         // "boolean"
typeof undefined;    // "undefined"
typeof Symbol();     // "symbol"
typeof {};           // "object"
typeof [];           // "object"   (arrays are objects; use Array.isArray)
typeof null;         // "object"   (historical bug, never fixed for compatibility)
typeof function(){}; // "function" (functions are objects, but get their own label)
typeof undeclaredVar;// "undefined" (does not throw, unlike reading the variable)
```

Better checks: `Array.isArray(x)`, `x === null`, `x instanceof Date`, `Object.prototype.toString.call(x)` (`"[object Date]"`), and `Number.isInteger(x)`.

### Type coercion

**Coercion** is automatic (implicit) or manual (explicit) conversion between types. Three target conversions exist: to string, to number, to boolean (plus to primitive for objects).

**Explicit:** `String(x)`, `Number(x)`, `Boolean(x)`, `parseInt("42px", 10)` (parses a prefix), `parseFloat`, unary `+x`.

**Implicit** happens with operators:

- `+` with any string operand does **string concatenation**: `1 + "2"` is `"12"`.
- Other arithmetic (`-`, `*`, `/`, `%`) converts both sides to numbers: `"6" / "2"` is `3`, `"a" - 1` is `NaN`.
- Comparison operators `<`, `>` convert to numbers (unless both are strings, which compare lexicographically): `"10" < "9"` is `true`, `"10" < 9` is `false`.
- `if`, `!`, `&&`, `||`, `? :` convert to boolean.

When an object meets an operator, it is converted to a primitive via `Symbol.toPrimitive`, then `valueOf()`, then `toString()`. That is why `[] + {}` is `"[object Object]"` and `[1,2] + [3]` is `"1,23"`.

```js
Number("");        // 0
Number(" 12 ");    // 12
Number("12px");    // NaN
Number(null);      // 0
Number(undefined); // NaN
Number([]);        // 0     ([] -> "" -> 0)
Number([5]);       // 5
Number(true);      // 1
String(null);      // "null"
String([1, [2, 3]]);// "1,2,3"
```

### `==` vs `===`

`===` (**strict equality**) compares without conversion: different types are never equal (except it treats `NaN !== NaN` and `+0 === -0`). `==` (**loose equality**) applies the **Abstract Equality** algorithm, which coerces. Key rules for `==`:

1. Same type: behaves like `===`.
2. `null == undefined` is `true`, and neither equals anything else with `==`.
3. number vs string: the string becomes a number.
4. boolean vs anything: the boolean becomes a number first (`true` to 1), then rules repeat. This is why `"1" == true` is `true` but `"true" == true` is `false`.
5. object vs primitive: the object is converted to a primitive.

```js
0 == "";          // true
0 == "0";         // true
"" == "0";        // false  (both strings; no conversion; not transitive!)
null == undefined;// true
null == 0;        // false
false == "false"; // false  (false -> 0, "false" -> NaN)
[] == false;      // true   ([] -> "" -> 0; false -> 0)
[] == ![];        // true   (![] is false)
NaN == NaN;       // false
```

The only widely accepted use of `==` is `x == null`, which tests for `null` **or** `undefined` in one check. Everything else: use `===`. A third comparison, `Object.is(a, b)`, is like `===` except `Object.is(NaN, NaN)` is `true` and `Object.is(0, -0)` is `false`. That is "SameValue"; Map/Set use "SameValueZero" (NaN equals NaN, +0 equals -0).

### Truthiness

In a boolean context, every value is **truthy** or **falsy**. There are exactly eight falsy values:

`false`, `0`, `-0`, `0n`, `""` (empty string), `null`, `undefined`, `NaN`

(Plus `document.all` as a legacy browser oddity.) Everything else is truthy, including `"0"`, `"false"`, `[]`, `{}`, and `new Boolean(false)` (an object).

```js
if ([]) console.log("empty array is truthy");
if ("0") console.log("string zero is truthy");
const count = 0;
const label = count || "none";   // "none"   (0 is falsy: a bug if 0 is valid)
const label2 = count ?? "none";  // 0        (?? only treats null/undefined as missing)
```

`&&` and `||` return one of their **operands**, not a boolean: `a || b` returns `a` if truthy else `b`; `a && b` returns `a` if falsy else `b`. The nullish operators `??` and `?.` are covered in [[objects-arrays-es]].

### Wrapper objects and strings

Primitives borrow methods through temporary **wrapper objects**: `"abc".toUpperCase()` briefly boxes the string in `String`. `new String("abc")` creates a real object, which is truthy and `typeof` `"object"`; never use `new` with `String`, `Number` or `Boolean`. Strings are sequences of UTF-16 **code units**; emoji outside the BMP take two, so `"😀".length` is `2`. Iterate with `for...of` or `[...str]` to get code points.

### Template literals, and a note on statements

Backtick strings support interpolation and multiline text: `` `Hello ${name}` ``. **Tagged templates** (`` tag`...` ``) pass the pieces to a function (used by styled-components and SQL libraries to escape values).

Semicolons are optional because of **automatic semicolon insertion (ASI)**, but a line beginning with `(`, `[` or a template literal can be glued to the previous line. Pick a formatter (Prettier) and let it decide.

## Explained simply

Think of a variable as a labelled sticky note. For a primitive (number, string), the note carries the actual value written on it; photocopy the note and you have two independent values. For an object, the note carries an address of a house; photocopy the note and both copies point at the same house. If someone repaints the house, both notes show a repainted house. `===` on objects asks "same house?", not "do the houses look alike?".

Coercion is JavaScript trying to be helpful: you asked it to add a number and a string, so it assumes you meant text. `===` says "no helping: types must match". Falsy values are the ones that count as "nothing" in an `if`: zero, empty, missing.

## Example

### 1. A type-inspection helper

```js
function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  const t = typeof v;
  if (t !== "object") return t;                 // string, number, function, ...
  return Object.prototype.toString.call(v).slice(8, -1).toLowerCase(); // date, regexp, map...
}

console.log(typeOf(null), typeOf([]), typeOf(new Date()), typeOf(/x/), typeOf(new Map()));
// null array date regexp map
```

### 2. Coercion puzzles with explanations

```js
console.log(1 + 2 + "3");   // "33"  left to right: 3 then "3" concatenates
console.log("3" + 1 + 2);   // "312"
console.log("5" - 2);       // 3     minus forces numbers
console.log("5" * "2");     // 10
console.log(true + true);   // 2
console.log([] + []);       // ""
console.log([10, 9, 1].sort()); // [1, 10, 9]: default sort compares as strings
console.log([10, 9, 1].sort((a, b) => a - b)); // [1, 9, 10]
```

### 3. Safe defaults: `||` vs `??`

```js
function render({ title, count }) {
  const t = title || "Untitled";   // "" becomes "Untitled" (maybe unwanted)
  const c = count ?? 0;            // 0 stays 0; only null/undefined default
  return `${t}: ${c}`;
}
console.log(render({ title: "", count: 0 })); // "Untitled: 0"
console.log(render({}));                      // "Untitled: 0"
```

### Equality cheat table

| Expression | `==` | `===` |
| --- | --- | --- |
| `1` vs `"1"` | true | false |
| `null` vs `undefined` | true | false |
| `0` vs `false` | true | false |
| `""` vs `false` | true | false |
| `NaN` vs `NaN` | false | false |
| `{}` vs `{}` | false | false |

## Pitfalls

- **Using `==` casually.** Rules 2 and 4 above make it non-transitive (`"" == 0`, `0 == "0"`, but `"" != "0"`). Default to `===`; allow `== null` only as a deliberate idiom, and configure ESLint `eqeqeq` with `"null": "ignore"`.
- **`typeof null === "object"`.** Always test `null` explicitly before treating a `typeof "object"` value as an object. Also `typeof []` is `"object"`.
- **Floating point.** Never compare money or results of decimal math with `===`; use integer cents, a decimal library, or `bigint`. Use `toFixed` only for display.
- **Mutating "copies".** `const b = a` for objects shares state. Copy with spread (shallow) or `structuredClone` (deep); see [[objects-arrays-es]].
- **`const` is not immutability.** It freezes the binding only. Use `Object.freeze` (shallow) or immutable update patterns.
- **`parseInt` without a radix and with arrays.** `["1","2","3"].map(parseInt)` gives `[1, NaN, NaN]` because `map` passes the index as the second argument (radix). Use `.map(Number)`.
- **Default `Array.prototype.sort`.** Compares as strings; always pass a comparator for numbers.
- **`isNaN` / `isFinite` globals coerce.** Prefer `Number.isNaN` and `Number.isFinite`.

> **Note:** Interviewers use coercion puzzles to test whether you know the algorithm, not whether you have memorised outputs. State the rule (which operand is converted, to what type) as you evaluate each step, and then say you would never ship that code.

## Revision questions

<details>
<summary>What are JavaScript's primitive types, and how do primitives differ from objects?</summary>

There are seven: string, number, bigint, boolean, undefined, null, symbol. Primitives are immutable and compared and copied by value. Objects (including arrays, functions, dates, maps) are mutable, stored by reference, and `===` compares identity, so two structurally identical objects are not equal.

</details>

<details>
<summary>Why is `typeof null` `"object"`, and how do you reliably detect null, arrays and dates?</summary>

It is a bug from the first JavaScript implementation, where null's type tag matched the object tag; it was kept for backward compatibility. Use `x === null`, `Array.isArray(x)`, `x instanceof Date` or `Object.prototype.toString.call(x)`.

</details>

<details>
<summary>What is the difference between `==` and `===`? When would you use `==`?</summary>

`===` compares type and value with no conversion. `==` coerces operands following the Abstract Equality rules (for example string to number, boolean to number, object to primitive), which produces surprises like `"" == 0` and non-transitivity. The one common legitimate use is `x == null` to check for null or undefined together.

</details>

<details>
<summary>List the falsy values. Is `[]` truthy? Is `"0"`?</summary>

`false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN` (and legacy `document.all`). Everything else is truthy, so `[]`, `{}` and `"0"` are all truthy.

</details>

<details>
<summary>What does `1 + "2" - 1` evaluate to, and why?</summary>

`1 + "2"` is `"12"` (a string operand makes `+` concatenate), then `"12" - 1` converts the string to a number and gives `11`. Evaluation is left to right and `-` always means numeric subtraction.

</details>

<details>
<summary>Why does `0.1 + 0.2 !== 0.3`, and how do you handle it?</summary>

Numbers are IEEE 754 binary doubles, and 0.1 and 0.2 have no exact binary representation, so the sum is 0.30000000000000004. Compare with a tolerance (`Math.abs(a - b) < Number.EPSILON` for values near 1), do money math in integer minor units, or use `bigint` or a decimal library.

</details>

## Related

- [[scope-closures-hoisting]] for how `var`, `let` and `const` are scoped and hoisted
- [[objects-arrays-es]] for copying, spread, `??` and `?.`
- [[this-and-functions]] for functions as first-class values
- [[typescript-basics]] for adding static types to these rules
- [[js-interview-questions]] for more puzzles in this family
- [[browser-event-loop]] for how JavaScript executes over time
