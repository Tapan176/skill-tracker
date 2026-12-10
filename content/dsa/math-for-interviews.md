---
title: "Math for coding interviews"
summary: "The small toolkit of number theory and combinatorics that interviews reuse: gcd/lcm, modular arithmetic, fast exponentiation, prime sieves, nCr, integer overflow and random sampling (Fisher-Yates, reservoir)."
parent: null
order: 170
level: intermediate
tags: [dsa, math, number-theory, interviews]
updated: 2026-12-09
sources:
  - https://cp-algorithms.com/algebra/euclid-algorithm.html
  - https://cp-algorithms.com/algebra/binary-exp.html
  - https://cp-algorithms.com/algebra/sieve-of-eratosthenes.html
  - https://docs.python.org/3/library/math.html
  - https://en.wikipedia.org/wiki/Reservoir_sampling
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt
---

## TL;DR

Most "math" interview questions need only a handful of tools: **Euclid's algorithm** for gcd/lcm, **modular arithmetic** (answers "modulo 1,000,000,007"), **fast exponentiation** in O(log n), a **sieve** to list primes, **nCr** via Pascal's triangle or modular inverses, and care about **integer overflow**. Randomised questions use **Fisher-Yates** (shuffle) and **reservoir sampling** (pick uniformly from a stream of unknown length).

## Explained simply

### The problem, before any jargon

Some interview questions look like math puzzles: "count the paths through a grid, return the answer modulo 1,000,000,007", "count the primes below n", "implement pow(x, n)", "shuffle an array fairly". They are not testing whether you studied number theory. They reuse the same half-dozen small tools, and they punish two kinds of mistakes: answers so large they no longer fit in a normal integer (**integer overflow**, where the number silently wraps around or loses precision), and loops that are far too slow because they do something n times when log n would do.

This section gives you the core picture behind the most common tool, modular arithmetic, then walks two of the tools by hand so you can reproduce them on a whiteboard.

### The picture to keep in your head

Picture a weekday wheel with 7 slots, numbered 0 to 6. Moving forward past 6 wraps back to 0.

- Doing arithmetic on the wheel is **modular arithmetic**. The size of the wheel, 7, is the **modulus** m. Landing on a slot means taking the **remainder** after dividing by m, written `a mod m` (in code, `a % m`). For example 10 mod 7 = 3: ten steps from 0 lands on slot 3.
- The wheel never grows. However many steps you take, you are always on one of 7 slots. That is why interview problems say "return the answer modulo 10^9 + 7": the real answer may have hundreds of digits, but on a wheel of size 1,000,000,007 every intermediate value stays small enough for a 64-bit integer.
- Adding and multiplying work slot by slot. You may reduce at every step: `(a + b) mod m = ((a mod m) + (b mod m)) mod m`, and the same for `*`. So reduce after every operation, before numbers grow.
- Going backwards needs care. 2 minus 5 on the wheel is slot 4, but in Java, C++ or JavaScript `(2 - 5) % 7` gives -3. Write `((a - b) % m + m) % m`. Python's `%` already returns 4.
- Dividing is the odd one out. There is no simple "divide on the wheel". Instead, you multiply by a number that undoes the multiplication, the **modular inverse**. On the 7-wheel, the inverse of 3 is 5, because 3 × 5 = 15, and 15 mod 7 = 1. An inverse exists only when the number and m share no common factor (they are **coprime**). When m is prime, like 7 or 10^9 + 7, every non-zero number has one, and it equals `b^(m-2) mod m` (Fermat's little theorem). In Python, `pow(b, -1, m)` computes it directly.

Where the analogy breaks: real moduli are a billion slots wide, so you never draw the wheel. You only apply the rules.

### Step by step: fast power, by hand

Computing `2^10 mod 1000` by multiplying 2 ten times takes 10 steps. For an exponent like 10^9 + 5 that is a billion steps. **Binary exponentiation** uses the binary digits of the exponent and needs only about log₂(n) steps.

10 in binary is `1010`. Start with `result = 1`, `base = 2`, `exp = 10`. Repeat while `exp > 0`: if the lowest bit of `exp` is 1, multiply `result` by `base`; then square `base`; then halve `exp` (shift right). Reduce mod 1000 after every multiply.

| Step | exp (binary) | Lowest bit | result | base after squaring |
| --- | --- | --- | --- | --- |
| 1 | 1010 | 0 | 1 | 4 |
| 2 | 101 | 1 | 1 × 4 = 4 | 16 |
| 3 | 10 | 0 | 4 | 256 |
| 4 | 1 | 1 | 4 × 256 = 1024 → 24 | 65536 → 536 |

`exp` is now 0, so the answer is **24**. Check: 2^10 = 1024, and 1024 mod 1000 = 24. Four rounds instead of ten; for an exponent near a billion it is about 30 rounds instead of a billion. The same loop, with "multiply" meaning "multiply matrices", gives Fibonacci numbers in O(log n).

### Step by step: Euclid's gcd, by hand

The **greatest common divisor (gcd)** of two numbers is the largest number that divides both. **Euclid's algorithm** uses one fact: `gcd(a, b) = gcd(b, a mod b)`. Repeat until the second number is 0.

| a | b | a mod b |
| --- | --- | --- |
| 48 | 18 | 12 |
| 18 | 12 | 6 |
| 12 | 6 | 0 |
| 6 | 0 | stop |

gcd(48, 18) = **6**. The **least common multiple (lcm)**, the smallest number both divide, follows from `gcd × lcm = a × b`: 48 / 6 × 18 = **144**. Dividing before multiplying keeps the intermediate number small. Each round shrinks the numbers quickly, so the cost is O(log min(a, b)).

### The other tools in one sentence each

- **Primes.** To test one number n, try divisors up to √n (if n = p × q with p ≤ q, then p ≤ √n). To list all primes below n, the **sieve of Eratosthenes** crosses out multiples of each prime starting at p × p; there are 25 primes below 100.
- **Counting choices.** `nCr`, "n choose r", counts unordered selections. Paths in a grid moving only right or down are a choice of which moves go down: a 3 by 7 grid has C(8, 2) = 28 paths. Never compute n! and then divide; use Pascal's rule `C(n, r) = C(n-1, r-1) + C(n-1, r)`, or tables of factorials and their modular inverses.
- **Overflow limits.** A 32-bit `int` holds up to 2,147,483,647. JavaScript numbers are exact only up to 2^53 − 1, so multiplying two values near 10^9 needs `BigInt`. Compute a midpoint as `lo + (hi - lo) / 2`, not `(lo + hi) / 2`.
- **Fair shuffle.** **Fisher-Yates**: for i from the last index down to 1, swap position i with a random position from 0 to i. Picking from the whole array every time is biased.
- **Fair pick from a stream.** **Reservoir sampling**: keep the first item; replace it with the i-th item with probability 1/i. Every item ends up chosen with equal chance, using O(1) memory.

### How to spot it

- "Return the answer modulo 10^9 + 7": modular arithmetic, reduce after every `+` and `*`, use inverses for division.
- "pow(x, n)", "a^b mod m", huge n: binary exponentiation.
- Fractions, slopes, "tile a rectangle", "lcm of a list": gcd.
- "Count primes", "smallest prime factor": a sieve if n ≤ about 10^6 to 10^7; trial division for a single number.
- "How many ways", grid paths, "choose k of n": nCr, Pascal's triangle or factorial tables.
- "Reverse integer", "atoi", products of large values in Java, C++ or JS: overflow checks.
- "Shuffle", "random pick from a stream", "rand10 from rand7": Fisher-Yates, reservoir or rejection sampling.

## Core idea

### Divisibility, gcd and lcm

The **greatest common divisor (gcd)** of two integers is the largest integer that divides both. The **least common multiple (lcm)** is the smallest positive integer both divide. They are linked by `gcd(a, b) * lcm(a, b) = a * b`, so you compute lcm from gcd (divide first, `a / gcd * b`, to avoid overflow).

**Euclid's algorithm** rests on one identity: `gcd(a, b) = gcd(b, a mod b)`. Repeat until the second number is 0; the first number is the answer. Each step at least halves one of the numbers every two iterations, so it runs in O(log min(a, b)).

Useful consequences:

- gcd of many numbers: fold the pair gcd over the list (`gcd(gcd(a, b), c)`).
- Reduce a fraction `p/q` by dividing both by `gcd(p, q)`; use this as a canonical key for **slopes** (for example "max points on a line") to avoid floating point.
- Two numbers are **coprime** when their gcd is 1.
- The **extended Euclidean algorithm** also finds integers x, y with `a*x + b*y = gcd(a, b)`; that is how you get a modular inverse for any modulus.

### Modular arithmetic

When a result is huge (counting paths, permutations), problems ask for it **modulo** m, written `a mod m`, the remainder after dividing by m. The usual modulus is `1_000_000_007` (10^9 + 7, a prime). The key rules, valid for `+`, `-` and `*`:

- `(a + b) mod m = ((a mod m) + (b mod m)) mod m`
- `(a * b) mod m = ((a mod m) * (b mod m)) mod m`
- `(a - b) mod m` needs care: in C++/Java/JS the `%` of a negative number can be negative, so write `((a - b) % m + m) % m`. Python's `%` already returns a non-negative result for positive m.

**Division does not work like that.** `(a / b) mod m` is not `(a mod m) / (b mod m)`. Instead you multiply by the **modular inverse** of b: a number `b^-1` with `b * b^-1 ≡ 1 (mod m)`. It exists only when `gcd(b, m) = 1`. Two ways to compute it:

| Method | Works when | Cost | Idea |
| --- | --- | --- | --- |
| Fermat's little theorem | m is prime | O(log m) | `b^(m-2) mod m` using fast power |
| Extended Euclid | any m with gcd(b, m) = 1 | O(log m) | solve `b*x + m*y = 1`, take x |
| Python `pow(b, -1, m)` | Python 3.8+, gcd = 1 | O(log m) | built-in, uses extended Euclid |

### Fast exponentiation (binary exponentiation)

Computing `a^n` by multiplying n times is O(n). **Binary exponentiation** (also "exponentiation by squaring") uses the binary digits of n:

- `a^n = (a^(n/2))^2` when n is even.
- `a^n = a * a^(n-1)` when n is odd.

That is O(log n) multiplications. Iterative form: keep `result = 1`, `base = a`; while n > 0, if the lowest bit of n is 1 multiply result by base; square base; shift n right. The same pattern powers modular exponentiation (take `mod` after every multiply), matrix exponentiation (Fibonacci in O(log n)), and `Pow(x, n)` with negative n (compute `x^|n|` then invert).

```mermaid
flowchart TD
  A["pow(a, n)"] --> B{"n == 0 ?"}
  B -- yes --> C["return 1"]
  B -- no --> D{"n is even ?"}
  D -- yes --> E["half = pow(a, n/2)<br/>return half * half"]
  D -- no --> F["return a * pow(a, n-1)"]
```

### Primes and sieves

A **prime** is an integer greater than 1 with no divisors except 1 and itself. Three tools, by what you are asked:

**Primality test of one number n.**

- **Trial division**: test divisors 2..sqrt(n). O(sqrt n). Fine up to about 10^12 in a compiled language, and enough for almost every interview. Why sqrt: if n = p*q with p <= q then p <= sqrt(n).
- **Miller-Rabin**: a probabilistic test, O(k log^2 n) for k rounds. With a fixed set of bases it is deterministic for 64-bit integers. Mention it, rarely implement it.

**All primes up to n.** The **sieve of Eratosthenes** keeps a boolean array; for each prime p, cross out p*p, p*p+p, ... (multiples below p*p were already crossed by smaller primes). Time O(n log log n), memory O(n).

- **Linear sieve** (Euler's sieve): each composite is crossed out exactly once by its smallest prime factor, so O(n). It also records the smallest prime factor for every number, which lets you factorise any number below n in O(log n).
- **Segmented sieve**: sieve a range [L, R] using only primes up to sqrt(R). Use when R is large (10^12) but R - L is small.

**Factorisation of one number.** Trial-divide by 2, then odd numbers up to sqrt(n); whatever remains above 1 is a prime factor. O(sqrt n). With a precomputed smallest-prime-factor table it is O(log n) per query.

### Combinatorics: nCr and friends

**Permutations** count ordered arrangements: `n! / (n - r)!`. **Combinations** `nCr = n! / (r! (n - r)!)` count unordered choices. Interview relevant facts:

- **Pascal's rule**: `C(n, r) = C(n-1, r-1) + C(n-1, r)`. A DP table of size n x r computes every value without division; this is the safe way when the modulus is not prime or n is small (a few thousand).
- **Multiplicative formula**: `C(n, r) = C(n, r-1) * (n - r + 1) / r`, computed iteratively; each intermediate value is an integer, so integer division is exact. Use `r = min(r, n - r)`.
- **Factorials plus inverse factorials** modulo a prime: precompute `fact[i]` and `inv_fact[i]` for i up to n in O(n); then each `nCr` is O(1): `fact[n] * inv_fact[r] % m * inv_fact[n-r] % m`. This is the standard approach for many queries.
- **Grid paths**: moving only right/down in an m x n grid needs `(m-1)` downs and `(n-1)` rights, so `C(m+n-2, m-1)` paths.
- **Stars and bars**: the number of ways to put n identical items into k bins is `C(n + k - 1, k - 1)`.
- **Catalan numbers** `C(2n, n) / (n + 1)` count balanced parenthesis strings of n pairs, binary trees with n nodes, and monotone paths that do not cross the diagonal.
- **Inclusion-exclusion**: `|A ∪ B| = |A| + |B| - |A ∩ B|`, extended to more sets with alternating signs.

### Integer overflow

An **integer overflow** happens when a result does not fit in the type. Where you will meet it:

| Environment | Integer range | What happens on overflow |
| --- | --- | --- |
| Java / C# `int` | -2^31 .. 2^31-1 (about ±2.1 billion) | Silent wrap-around |
| Java `long`, C++ `long long` | -2^63 .. 2^63-1 (about ±9.2 * 10^18) | Silent wrap (signed overflow is undefined behaviour in C++) |
| JavaScript / TypeScript `number` | exact integers up to 2^53-1 (`Number.MAX_SAFE_INTEGER`) | Silent precision loss |
| JS/TS `BigInt` | arbitrary | Never overflows, slower |
| Python `int` | arbitrary | Never overflows |

Habits that avoid trouble:

- Midpoint: `lo + (hi - lo) / 2`, not `(lo + hi) / 2`.
- Multiplying two values below 10^9 + 7 fits in a signed 64-bit integer (about 10^18), so `a * b % m` is safe in Java/C++ with `long`. In JS/TS it is **not** safe with `number`; use `BigInt`.
- `abs(INT_MIN)` overflows in 32-bit; negating the minimum is the classic bug in `atoi` and `Reverse Integer`.
- Detect overflow before it happens: for reverse-integer, check `rev > INT_MAX / 10` before `rev * 10 + digit`.
- Use `Math.imul` or `>>> 0` in JS when you need 32-bit wrap semantics (hashes).

### Random sampling

Interviewers like these because the proof of uniformity is the question.

- **Fisher-Yates shuffle**: for i from n-1 down to 1, pick j uniformly in [0, i] and swap a[i], a[j]. Every one of the n! permutations is equally likely; O(n) time, O(1) extra space. The bug to avoid is choosing j from [0, n-1] every time, which produces n^n equally likely swap sequences that cannot map evenly onto n! permutations.
- **Reservoir sampling** picks k items uniformly from a stream of unknown length in one pass using O(k) memory. For k = 1: keep the first item; for the i-th item (1-indexed) replace the kept item with probability 1/i. By induction each of the first i items is kept with probability 1/i. For general k, fill the reservoir with the first k, then for item i > k pick j in [1, i] and, if j <= k, replace slot j.
- **Rejection sampling**: build a bigger uniform generator from a smaller one and discard values outside the wanted range. Example: implement `rand10()` from `rand7()` via `(rand7() - 1) * 7 + rand7()` giving 1..49 uniformly, reject values above 40, return `(v - 1) % 10 + 1`.
- **Weighted random pick**: build a prefix-sum array of the weights, draw a uniform number in [0, total), binary search the first prefix above it. O(log n) per pick; see [[prefix-sums]] and [[binary-search]].

### A catalogue of other small tools

| Tool | What it answers | Key idea |
| --- | --- | --- |
| Digit extraction | Reverse integer, palindrome number, happy number | `n % 10` gets the last digit, `n // 10` drops it |
| Base conversion | Excel column title, add binary, base-7 | Repeated divmod; for 1-indexed bases use `n - 1` first |
| Integer square root | `Sqrt(x)` | Binary search for the largest r with r*r <= x (see [[binary-search]]) |
| Trailing zeros of n! | Count factors of 5 | `n/5 + n/25 + n/125 + ...` |
| Number of divisors | Divisor counting problems | Factorise: if n = p1^a1 * p2^a2 ..., count = (a1+1)(a2+1)... |
| Sum formulas | 1+2+...+n, missing number | `n(n+1)/2`; squares `n(n+1)(2n+1)/6` |
| Floyd cycle detection | Happy number, duplicate number | Slow and fast pointers on the sequence |
| Geometry by cross product | Collinear points, polygon area | `(b-a) x (c-a) == 0` means collinear; avoid floats |

## Example

### 1. gcd, lcm and fast modular power

```python
from math import gcd  # built-in, but know how to write it

def my_gcd(a: int, b: int) -> int:
    while b:                 # Euclid: (a, b) -> (b, a mod b)
        a, b = b, a % b
    return abs(a)

def lcm(a: int, b: int) -> int:
    return a // gcd(a, b) * b   # divide first to keep numbers small

def mod_pow(base: int, exp: int, mod: int) -> int:
    result = 1
    base %= mod
    while exp > 0:
        if exp & 1:                      # lowest bit set: multiply it in
            result = result * base % mod
        base = base * base % mod         # square for the next bit
        exp >>= 1
    return result

print(my_gcd(48, 18), lcm(48, 18))  # 6 144
print(mod_pow(2, 10, 1000))          # 24   (1024 mod 1000)
print(mod_pow(3, 200, 13))           # 9
M = 1_000_000_007
print(mod_pow(3, M - 2, M) * 3 % M)  # 1    (inverse of 3 times 3)
```

```ts
function gcd(a: number, b: number): number {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return Math.abs(a);
}

const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

// BigInt, because a * b can exceed 2^53 when mod is about 1e9
function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return result;
}

console.log(gcd(48, 18), lcm(48, 18)); // 6 144
console.log(modPow(2n, 10n, 1000n));   // 24n
```

Complexity: gcd O(log min(a, b)); modPow O(log exp) multiplications, O(1) space.

### 2. Sieve of Eratosthenes (count primes below n)

```python
def count_primes(n: int) -> int:
    if n < 3:
        return 0
    is_prime = [True] * n          # index i means "is i prime"
    is_prime[0] = is_prime[1] = False
    i = 2
    while i * i < n:               # only need primes up to sqrt(n)
        if is_prime[i]:
            for j in range(i * i, n, i):   # start at i*i: smaller multiples already crossed
                is_prime[j] = False
        i += 1
    return sum(is_prime)

print(count_primes(30))   # 10  (2,3,5,7,11,13,17,19,23,29)
print(count_primes(100))  # 25  (primes strictly below 100)
```

```ts
function countPrimes(n: number): number {
  if (n < 3) return 0;
  const isPrime = new Uint8Array(n).fill(1); // compact memory
  isPrime[0] = isPrime[1] = 0;
  for (let i = 2; i * i < n; i++) {
    if (isPrime[i]) {
      for (let j = i * i; j < n; j += i) isPrime[j] = 0;
    }
  }
  let count = 0;
  for (let i = 0; i < n; i++) count += isPrime[i];
  return count;
}
console.log(countPrimes(30)); // 10
```

Complexity: O(n log log n) time, O(n) space.

### 3. nCr modulo a prime, and reservoir sampling

```python
import random

M = 1_000_000_007
N = 1000
fact = [1] * (N + 1)
for i in range(1, N + 1):
    fact[i] = fact[i - 1] * i % M
inv_fact = [1] * (N + 1)
inv_fact[N] = pow(fact[N], M - 2, M)          # Fermat inverse, once
for i in range(N, 0, -1):
    inv_fact[i - 1] = inv_fact[i] * i % M      # walk the inverses down

def ncr(n: int, r: int) -> int:
    if r < 0 or r > n:
        return 0
    return fact[n] * inv_fact[r] % M * inv_fact[n - r] % M

print(ncr(10, 3))        # 120
print(ncr(8, 2))         # 28  -> unique paths in a 3 x 7 grid

def reservoir_pick(stream):
    chosen, seen = None, 0
    for item in stream:
        seen += 1
        if random.randrange(seen) == 0:   # probability 1/seen
            chosen = item
    return chosen
```

```ts
function reservoirPick<T>(stream: Iterable<T>): T | undefined {
  let chosen: T | undefined;
  let seen = 0;
  for (const item of stream) {
    seen++;
    if (Math.floor(Math.random() * seen) === 0) chosen = item; // 1 / seen
  }
  return chosen;
}
```

Complexity: precompute O(N); each `ncr` O(1). Reservoir: O(n) time, O(1) space for k = 1.

## Pitfalls

- **Taking `%` of a difference.** `(a - b) % m` can be negative outside Python. Add `m` before the final `%`.
- **Dividing under a modulus.** Use the modular inverse, and remember it only exists if the divisor is coprime to the modulus. Fermat's shortcut requires a prime modulus.
- **`a * b` overflow before `% m`.** Safe for m about 10^9 in 64-bit integers, unsafe for `number` in JS/TS and for 32-bit `int`. Use `BigInt` or `long`.
- **Sieve loop starting at `2*i` and bound errors.** Start at `i*i` and loop `i*i < n`; for "primes less than n" the array has size n, for "up to n" size n + 1.
- **`(lo + hi) / 2` overflow** and `abs(INT_MIN)` in fixed-width languages.
- **Biased shuffles.** Sorting by `Math.random() - 0.5` or swapping with a random index from the whole array is not uniform. Use Fisher-Yates.
- **Floating point for exact answers.** `Math.sqrt`, `pow` and slope division can be off by one; prefer integer sqrt by binary search, and compare fractions by cross multiplication or reduced `(dy/g, dx/g)` pairs.
- **Computing `n!` then dividing.** The factorial explodes; use Pascal's triangle, the multiplicative formula, or modular factorial tables.

> **Note:** Check the constraints first. If n <= 10^6 a sieve is fine; if n <= 10^12 you need trial division up to 10^6 or a segmented sieve; if the problem says "return modulo 10^9 + 7" it is telling you to use modular arithmetic and that the exact answer is huge.

## Revision questions

<details>
<summary>How does Euclid's algorithm work and what is its complexity? How do you get lcm from it?</summary>

It uses `gcd(a, b) = gcd(b, a mod b)` and stops when b is 0. Every two steps one operand at least halves, so it takes O(log min(a, b)) steps. `lcm(a, b) = a / gcd(a, b) * b`; dividing first avoids overflow.

</details>

<details>
<summary>Implement Pow(x, n) in O(log n). What changes for negative n and for a modulus?</summary>

Use binary exponentiation: square the base each step and multiply it into the result when the current bit of n is 1. For negative n compute with `|n|` and take the reciprocal (watch `|INT_MIN|` overflow; use a 64-bit exponent). With a modulus, reduce after every multiplication, and use `BigInt` or 64-bit types so the product does not overflow.

</details>

<details>
<summary>Why does the sieve of Eratosthenes start crossing out at p squared, and why is it O(n log log n)?</summary>

Any multiple p*k with k < p has a smaller prime factor and was already crossed out when that smaller prime was processed. The total work is the sum over primes p <= n of n/p, which is about n log log n. We only need to sieve with primes up to sqrt(n).

</details>

<details>
<summary>How do you compute nCr mod 1e9+7 for many queries, and why can't you divide directly?</summary>

Modular arithmetic has no ordinary division. Precompute factorials and inverse factorials up to n (inverse of n! by Fermat's little theorem `pow(fact, M-2, M)`, then walk down using `inv_fact[i-1] = inv_fact[i] * i`). Each query is then `fact[n] * inv_fact[r] * inv_fact[n-r] mod M` in O(1). This requires that M is prime and n < M.

</details>

<details>
<summary>Prove that the simple reservoir sampling algorithm for k = 1 picks each item with equal probability.</summary>

Item i is chosen when it arrives with probability 1/i and then survives each later step j (replacement probability 1/j means survival probability (j-1)/j). The probability is `1/i * (i/(i+1)) * ((i+1)/(i+2)) * ... * ((n-1)/n) = 1/n`, since the product telescopes. So every item ends with probability 1/n.

</details>

<details>
<summary>Why is `arr.sort(() => Math.random() - 0.5)` a bad shuffle, and what is the correct one?</summary>

The comparator is inconsistent, so results depend on the sort algorithm and the permutations are not uniformly distributed. The correct method is Fisher-Yates: for i from n-1 to 1, swap a[i] with a[j] where j is uniform in [0, i]. It is O(n) and produces each permutation with probability 1/n!.

</details>

## Related

- [[big-o-complexity]] for the log n and n log log n cost arguments used here
- [[binary-search]] for integer square root and weighted random picking
- [[prefix-sums]] for the weighted random pick and range sums
- [[bit-manipulation]] for the bit-by-bit view of fast exponentiation
- [[hashing]] for rolling-hash arithmetic that relies on modular multiplication
- [[dynamic-programming]] for Pascal-triangle style nCr tables and grid path counting
- [[string-algorithms]] for polynomial hashes that use these modular rules
- [[dsa-interview-patterns]] for where math tricks sit among all interview patterns
