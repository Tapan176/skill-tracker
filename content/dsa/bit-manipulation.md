---
title: "Bit manipulation"
summary: "Binary representation, two's complement, the bitwise operators AND, OR, XOR, NOT and shifts, and the interview tricks built on them: single number, counting bits, power of two, masks and subset enumeration."
parent: null
order: 160
level: intermediate
tags: [dsa, bit-manipulation, interviews, binary]
updated: 2026-12-08
sources:
  - https://en.wikipedia.org/wiki/Bitwise_operation
  - https://en.wikipedia.org/wiki/Two%27s_complement
  - https://graphics.stanford.edu/~seander/bithacks.html
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Bitwise_AND
  - https://docs.python.org/3/library/stdtypes.html#bitwise-operations-on-integer-types
---

## TL;DR

Computers store integers as bits. **Bitwise operators** work on those bits directly: AND, OR, XOR, NOT and shifts. A small toolkit (`x & (x-1)`, `x & -x`, XOR cancelling pairs, `1 << i` masks) solves a surprising set of interview problems in O(1) extra space: finding the unique element, counting set bits, testing powers of two and enumerating subsets.

## Core idea

### Binary and two's complement

A **bit** is 0 or 1. A number is a sum of powers of two: `13 = 8 + 4 + 1 = 0b1101`. Bit positions are counted from the right starting at 0 (the **least significant bit**, LSB). The leftmost is the **most significant bit** (MSB).

Signed integers use **two's complement**: in w bits, the top bit has weight `-2^(w-1)`. So `-1` is all ones (`1111...1`), and you negate a number by inverting all bits and adding 1: `-x == ~x + 1`. An 8-bit example: `5 = 00000101`, `-5 = 11111011`. Range of w bits signed is `-2^(w-1)` to `2^(w-1) - 1`. Consequence: `INT_MIN` has no positive counterpart, and `-INT_MIN` overflows.

### The operators

| Operator | Symbol | Rule per bit | Typical use |
| --- | --- | --- | --- |
| AND | `a & b` | 1 only if both 1 | Test or clear bits, mask |
| OR | `a \| b` | 1 if either 1 | Set bits, merge masks |
| XOR | `a ^ b` | 1 if bits differ | Toggle, find the odd one out, swap |
| NOT | `~a` | flip all bits | Build inverse masks (`~0` is all ones) |
| Left shift | `a << k` | move left, fill 0 | Multiply by 2^k, build `1 << i` |
| Arithmetic right shift | `a >> k` | move right, copy sign bit | Divide by 2^k rounding toward negative infinity |
| Logical right shift | `a >>> k` (JS), `>>>` (Java) | move right, fill 0 | Treat as unsigned |

XOR properties worth memorising: `x ^ x = 0`, `x ^ 0 = x`, commutative and associative. So XOR of a list cancels every value appearing an even number of times.

### Language differences you must know

- **Python**: integers are arbitrary precision. `~x` is `-x - 1`; negative numbers behave as if they had infinitely many leading ones. To emulate 32-bit use a mask: `x & 0xFFFFFFFF`. `>>` is arithmetic.
- **TypeScript / JavaScript**: bitwise operators convert numbers to **32-bit signed integers** first. `1 << 31` is `-2147483648`. `>>>` gives an unsigned 32-bit result. For 64-bit use `BigInt` (`1n << 40n`).
- **C, C++, Java, Go**: fixed widths; signed overflow is undefined behaviour in C and C++, wraps in Java and Go.

### The essential bit tricks

Each is an idiom to recognise instantly.

| Goal | Expression | Why it works |
| --- | --- | --- |
| Test bit i | `(x >> i) & 1` | shift the bit to position 0 |
| Set bit i | `x \| (1 << i)` | OR with a one-hot mask |
| Clear bit i | `x & ~(1 << i)` | AND with all ones except bit i |
| Toggle bit i | `x ^ (1 << i)` | XOR flips that bit |
| Clear lowest set bit | `x & (x - 1)` | subtracting 1 flips the lowest 1 and the zeros below it |
| Isolate lowest set bit | `x & -x` | `-x` is `~x + 1`, matches only the lowest 1 |
| Power of two (x > 0) | `x & (x - 1) == 0` | exactly one bit set |
| Lowest bits mask of length k | `(1 << k) - 1` | k ones |
| Odd or even | `x & 1` | LSB |
| Swap without temp | `a ^= b; b ^= a; a ^= b` | works, but unclear; breaks if both refer to the same memory |

### How `x & (x - 1)` works

```mermaid
flowchart LR
  A["x = 0b101100"] --> B["x - 1 = 0b101011"]
  B --> C["x AND x-1 = 0b101000"]
  C --> D["lowest set bit removed"]
```

Subtracting 1 borrows from the lowest set bit: that bit becomes 0 and all lower zeros become ones. AND-ing with the original wipes the lowest set bit and everything below it. Repeating until zero counts the set bits, which is **Brian Kernighan's algorithm** (time proportional to the number of set bits).

### Bitmasks as sets

A **bitmask** represents a subset of n items (n at most about 30) as an integer: bit i is 1 if item i is included. Operations map to set algebra:

| Set operation | Bitmask |
| --- | --- |
| Union | `a \| b` |
| Intersection | `a & b` |
| Difference | `a & ~b` |
| Contains i | `(a >> i) & 1` |
| Size | popcount (count of set bits) |
| Empty set / full set | `0` / `(1 << n) - 1` |

All 2^n subsets are the integers `0 .. 2^n - 1`. To enumerate **submasks** of `mask`: `sub = mask; while sub: ...; sub = (sub - 1) & mask`. Over all masks this totals O(3^n). Bitmasks power bitmask DP ([[dp-patterns]]) and compact state in search.

## Explained simply

Think of an integer as a row of light switches. AND with a mask looks only at the switches you care about. OR with a mask turns chosen switches on. XOR with a mask flips chosen switches. Shifting slides the whole row left or right, which is like multiplying or dividing by two. Now the "single number" puzzle: every number except one appears twice. XOR is "switch pairs cancel": flipping the same switch twice returns it to the start, so XOR-ing all numbers leaves only the number that was not paired.

## Example

### 1. Single number (and its variants)

Every element appears twice except one. Find it in O(n) time and O(1) space.

```python
def single_number(nums):
    acc = 0
    for x in nums:
        acc ^= x                  # pairs cancel
    return acc                    # O(n) time, O(1) space

print(single_number([4, 1, 2, 1, 2]))   # 4
```

```ts
function singleNumber(nums: number[]): number {
  let acc = 0;
  for (const x of nums) acc ^= x;
  return acc; // O(n) time, O(1) space
}
```

Variants:

- **Appears three times except one** (single number II): count each bit position modulo 3. Keep two accumulators `ones, twos`: `ones = (ones ^ x) & ~twos; twos = (twos ^ x) & ~ones`. Answer is `ones`. Or sum each of the 32 bit positions and take modulo 3.
- **Two unique numbers** (single number III): XOR everything to get `a ^ b`. Take the lowest set bit `d = xor & -xor`; it separates a from b. XOR the numbers having that bit set to get one value, the rest to get the other.
- **Missing number in 0..n**: XOR all indices and values, or use the sum formula.

### 2. Count set bits (Hamming weight) and counting bits 0..n

```python
def popcount(x: int) -> int:
    count = 0
    while x:
        x &= x - 1               # drop the lowest set bit
        count += 1
    return count                 # O(number of set bits)

def count_bits(n: int) -> list[int]:
    ans = [0] * (n + 1)
    for i in range(1, n + 1):
        ans[i] = ans[i >> 1] + (i & 1)   # DP: drop last bit, add it back
    return ans                           # O(n) time, O(n) space

print(popcount(0b101101))        # 4
print(count_bits(5))             # [0, 1, 1, 2, 1, 2]
```

```ts
function popcount(x: number): number {
  let c = 0;
  x >>>= 0;                      // treat as unsigned 32-bit
  while (x !== 0) { x &= x - 1; c++; }
  return c;
}

function countBits(n: number): number[] {
  const ans = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= n; i++) ans[i] = ans[i >> 1] + (i & 1);
  return ans;
}
```

Built-ins: Python `int.bit_count()` (3.10+), Java `Integer.bitCount`, Go `bits.OnesCount`, C++20 `std::popcount`, JavaScript has none (use the loop above). CPUs have a `POPCNT` instruction.

### 3. Power of two, power of four, and other checks

```python
def is_power_of_two(x: int) -> bool:
    return x > 0 and (x & (x - 1)) == 0        # O(1)

def is_power_of_four(x: int) -> bool:
    return is_power_of_two(x) and (x & 0x55555555) != 0   # the single bit sits on an even position

print(is_power_of_two(64), is_power_of_two(96))  # True False
```

```ts
const isPowerOfTwo = (x: number): boolean => x > 0 && (x & (x - 1)) === 0;
```

### 4. All subsets via bitmask

```python
def subsets(nums):
    n = len(nums)
    result = []
    for mask in range(1 << n):                    # 2^n masks
        result.append([nums[i] for i in range(n) if (mask >> i) & 1])
    return result                                 # O(n 2^n) time and output size

print(subsets([1, 2, 3]))
# [[], [1], [2], [1, 2], [3], [1, 3], [2, 3], [1, 2, 3]]
```

```ts
function subsets(nums: number[]): number[][] {
  const n = nums.length, out: number[][] = [];
  for (let mask = 0; mask < (1 << n); mask++) {
    const cur: number[] = [];
    for (let i = 0; i < n; i++) if ((mask >> i) & 1) cur.push(nums[i]);
    out.push(cur);
  }
  return out; // n must be < 31 in JS
}
```

Compare with backtracking ([[recursion-and-backtracking]]): same complexity, no recursion, but you cannot prune early.

### 5. Reverse bits, swap, and Gray code (quick forms)

- Reverse 32 bits: loop 32 times, `res = (res << 1) | (x & 1); x >>= 1`. In JS finish with `>>> 0` to read it as unsigned.
- **Gray code** (adjacent values differ by one bit): `g = i ^ (i >> 1)`.
- Sum of two integers without `+`: `while b: carry = (a & b) << 1; a ^= b; b = carry` (in Python mask to 32 bits to handle negatives).
- Check opposite signs: `(a ^ b) < 0`.

### Choosing a technique

| Problem signal | Technique |
| --- | --- |
| Everything pairs up except one or two | XOR accumulate |
| "Number of 1 bits", "bits of numbers 0..n" | `x & (x-1)`, DP on `i >> 1` |
| Small n, all subsets or states | Bitmask enumeration or bitmask DP |
| Maximise XOR of two numbers | Binary trie on bits ([[tries]]) |
| Boolean flags in tiny memory, permissions | Bit flags |
| Multiply, divide by 2^k | Shifts (compilers do this for you) |

## Pitfalls

- **Operator precedence.** In C, Java and JavaScript, `==` binds tighter than `&`, so `x & 1 == 0` means `x & (1 == 0)`. Always parenthesise: `(x & 1) === 0`.
- **JavaScript 32-bit truncation.** Numbers above 2^32 silently lose high bits in bitwise operations, and `1 << 31` is negative. Use `>>> 0` to get an unsigned view or `BigInt` for wider values.
- **Python negatives.** `~5` is `-6` and `-1 >> 1` is `-1` forever, so loops like `while x: x >>= 1` never terminate for negatives. Mask with `0xFFFFFFFF` first.
- **Shifting by too much.** In C and Java, shifting by the width or more is undefined or wraps modulo width (Java uses `shift & 31`). `1 << 32` is `1` in JavaScript.
- **`x & -x` with INT_MIN** and `abs(INT_MIN)` overflow in fixed-width languages.
- **Premature cleverness.** Using XOR swap or shifts for arithmetic in production code hurts readability and gains nothing, since compilers optimise `x * 2`.
- **Signed versus unsigned right shift.** `>>` keeps the sign; `>>>` does not. Hash or checksum code often needs the unsigned form.

> **Note:** In interviews, state the integer width you assume (usually 32-bit) and mention how negative numbers behave in your language before using `~` or `>>`. Interviewers often add "what about negative inputs?" as a follow-up.

## Revision questions

<details>
<summary>How do you find the element that appears once when every other appears twice, in O(1) space?</summary>

XOR all elements. Since `x ^ x = 0` and XOR is commutative and associative, paired values cancel and the unique value remains. Time O(n), space O(1).

</details>

<details>
<summary>What does `x & (x - 1)` do and where is it used?</summary>

It clears the lowest set bit. Applied repeatedly it counts set bits in time proportional to the popcount (Kernighan). With a zero test, `x > 0 and x & (x-1) == 0` checks that x is a power of two.

</details>

<details>
<summary>Given two numbers appear once and all others twice, how do you find both?</summary>

XOR everything to get `a ^ b`, which is nonzero. Pick any set bit of it, e.g. `d = xor & -xor`. That bit differs between a and b, so partition the array by whether the bit is set and XOR within each group; each group yields one of the two unique numbers.

</details>

<details>
<summary>Explain two's complement and why `-x == ~x + 1`.</summary>

In two's complement the top bit has negative weight, so negation is defined to make `x + (-x) = 0` modulo 2^w. Since `x + ~x` is all ones, which equals -1 (or 2^w - 1), adding 1 gives zero modulo 2^w, so `-x = ~x + 1`. This is why signed and unsigned addition use the same hardware.

</details>

<details>
<summary>How do you enumerate all subsets of an n-element set with bitmasks, and what is the cost?</summary>

Loop mask from 0 to 2^n - 1; element i is in the subset when bit i of mask is set. Cost is O(n 2^n) to build every subset, or O(2^n) to visit the masks. Submasks of one mask are enumerated by `sub = (sub - 1) & mask`, and summing over all masks is O(3^n).

</details>

<details>
<summary>What differs between bit operations in JavaScript and Python?</summary>

JavaScript converts operands to 32-bit signed integers, so large values truncate and `1 << 31` is negative; `>>>` gives an unsigned result. Python integers are unbounded, `~x` equals `-x - 1`, and there is no unsigned shift, so you mask with `0xFFFFFFFF` to emulate 32-bit behaviour.

</details>

## Related

- [[dp-patterns]] for bitmask DP built on these operations
- [[recursion-and-backtracking]] for the alternative way to generate subsets
- [[tries]] for the binary trie used in maximum XOR problems
- [[hashing]] for the other common way to find duplicates and uniques
- [[math-for-interviews]] for modular arithmetic and number theory
- [[software-engineering/computer-architecture-basics|software-engineering/computer-architecture-basics]]
