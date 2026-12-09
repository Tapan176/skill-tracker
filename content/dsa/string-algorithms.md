---
title: "String algorithms"
summary: "Pattern matching and palindrome techniques for interviews: naive, KMP, Z-function, Rabin-Karp rolling hash, Boyer-Moore, Aho-Corasick, plus expand-around-centre, DP and Manacher for palindromes, and when each fits."
parent: arrays-and-strings
order: 40
level: advanced
tags: [dsa, strings, kmp, rolling-hash, palindromes]
updated: 2026-12-08
sources:
  - https://cp-algorithms.com/string/prefix-function.html
  - https://cp-algorithms.com/string/z-function.html
  - https://cp-algorithms.com/string/string-hashing.html
  - https://cp-algorithms.com/string/manacher.html
  - https://en.wikipedia.org/wiki/Knuth%E2%80%93Morris%E2%80%93Pratt_algorithm
  - https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/
---

## TL;DR

Finding a pattern of length m in a text of length n naively costs O(n*m). **KMP** and the **Z-function** do it in O(n + m) by never re-examining text characters; **Rabin-Karp** does it in expected O(n + m) using a **rolling hash**. Palindrome problems are usually solved by **expanding around each centre** in O(n^2), with **Manacher's algorithm** as the O(n) upgrade. In practice you call the language's built-in search, but interviewers ask for these to see how you reason about repeated work.

## Core idea

### The problem and the naive baseline

**Exact pattern matching**: given a **text** T (length n) and a **pattern** P (length m), find every index i where `T[i : i + m] == P`. The **naive** approach tries each start and compares character by character:

```text
for i in 0 .. n - m:
    j = 0
    while j < m and T[i + j] == P[j]: j += 1
    if j == m: report i
```

Worst case O(n*m) (for example `T = "aaaaaaaab"`, `P = "aaaab"`). Average case on random text is close to O(n), which is why built-ins are fast in practice. The smarter algorithms remove the wasted re-comparison when a mismatch happens.

Terminology used below:

- **Prefix** of a string: its first k characters. **Suffix**: its last k characters.
- **Border** of a string: a non-empty proper prefix that is also a suffix. `"abcab"` has the border `"ab"`.
- **Substring** is contiguous; **subsequence** may skip characters.

### KMP (Knuth-Morris-Pratt)

When a mismatch happens after matching j characters of P, the naive algorithm throws the work away. But we already know the last j text characters equal `P[0..j-1]`. If `P[0..j-1]` has a border of length k, then the last k of those characters equal `P[0..k-1]`, so we can continue by comparing `P[k]` with the current text character, without moving back in the text.

KMP precomputes, for every prefix of the pattern, the length of its **longest border**. This is the **prefix function** (also called the LPS array, "longest proper prefix which is also a suffix", or the failure function): `pi[i]` = length of the longest border of `P[0..i]`.

For `P = "aabaaab"`: `pi = [0, 1, 0, 1, 2, 2, 3]`.

**Building `pi`** (O(m)): keep `k`, the length of the current border. For each new character c = `P[i]`: while `k > 0` and `P[k] != c`, fall back `k = pi[k-1]`; if `P[k] == c` increment k; store `pi[i] = k`.

**Matching** (O(n)): run the same loop with the text characters against P. When `k == m`, a match ends at the current text index; record it and set `k = pi[k-1]` to look for overlapping matches.

Why linear? k increases by at most one per character, and every fallback decreases it, so the total number of fallbacks is at most n.

```mermaid
flowchart TD
  S["read next text char c"] --> Q{"k > 0 and P[k] != c ?"}
  Q -- yes --> F["k = pi[k-1]"]
  F --> Q
  Q -- no --> M{"P[k] == c ?"}
  M -- yes --> I["k = k + 1"]
  M -- no --> N["k stays 0"]
  I --> D{"k == m ?"}
  N --> S
  D -- yes --> R["match found, k = pi[k-1]"]
  D -- no --> S
  R --> S
```

Beyond searching, the prefix function solves:

- **Smallest period / repeated substring pattern** (LeetCode 459): with `p = n - pi[n-1]`, the string is a repetition of a block iff `pi[n-1] > 0` and `n % p == 0`.
- **Shortest palindrome by prepending characters** (214): compute `pi` of `s + "#" + reverse(s)`; the last value is the longest palindromic prefix.
- **Counting occurrences of each prefix** and **string compression** variants.

### Z-function

The **Z-array** of a string S has `z[i]` = length of the longest substring starting at i that is also a prefix of S (`z[0]` is usually defined as 0 or n). For `"aabxaab"`: `z = [0, 1, 0, 0, 3, 1, 0]`.

Computed in O(n) with a window `[l, r)` that remembers the rightmost segment matching a prefix: for position i inside the window, start from `min(r - i, z[i - l])` (a copy of an earlier answer), then extend by direct comparison and move the window if it grows.

To search P in T: build `Z` on `P + "$" + T` (a separator not in either string); every position with `z[i] == m` is a match. Z and KMP are equivalent in power; pick the one you can write from memory. Z is often easier to reason about ("how much of the prefix matches here?").

### Rabin-Karp and the rolling hash

**Rabin-Karp** compares **hashes** instead of strings. A **hash** is a number computed from a string; equal strings always give equal hashes, but different strings can collide. A **polynomial rolling hash** treats a string as digits in a base b:

`H(s) = (s[0] * b^(m-1) + s[1] * b^(m-2) + ... + s[m-1]) mod M`

A **rolling hash** updates the window hash in O(1) when it slides one position right: remove the leading character, shift, add the new one:

`H' = ((H - s[i] * b^(m-1)) * b + s[i + m]) mod M`

Algorithm: hash P; hash the first window of T; at each position compare hashes, and only on equality verify with a real string comparison (to rule out collisions). Expected O(n + m); worst case O(n*m) if collisions are constant. Choose a large prime M (around 10^9 or 2^61 - 1) and a base larger than the alphabet size; randomising the base resists adversarial inputs, and double hashing (two moduli) makes collisions negligible.

Rabin-Karp shines when you look for **many patterns of the same length** (put their hashes in a set), for **2D pattern matching**, and for problems about **repeated or duplicate substrings** of a fixed length, such as "Longest Duplicate Substring" (1044: binary search on the length plus a rolling hash) or "Repeated DNA Sequences" (187).

### Other matching algorithms to know by name

| Algorithm | Idea | Time | Use when |
| --- | --- | --- | --- |
| Naive | Try every start | O(n*m) worst | Tiny inputs, simplest code |
| KMP | Prefix function avoids re-reading text | O(n + m) | One pattern, guaranteed linear |
| Z-function | Prefix match length at each index | O(n + m) | Same as KMP; prefix-match questions |
| Rabin-Karp | Rolling hash plus verification | O(n + m) expected | Many patterns of equal length, substring dedup |
| Boyer-Moore | Compare from the right; bad-character and good-suffix shifts skip text | Often sublinear; O(n*m) worst (O(n + m) with Galil rule) | Long patterns in text; used in `grep`-style tools |
| Boyer-Moore-Horspool | Simplified bad-character table | O(n*m) worst, fast typical | Simple fast search |
| Aho-Corasick | Trie of patterns plus failure links (KMP generalised) | O(n + m_total + matches) | Many different patterns at once (dictionary, filters) |
| Suffix array / suffix automaton | Index the text for many queries | O(n log n) build | Many queries over one text, longest repeated substring |
| Regex engines | NFA/DFA simulation or backtracking | varies | Pattern classes, not fixed strings |

Language built-ins: Python's `str.find` uses a hybrid of Boyer-Moore-Horspool and other ideas (two-way algorithm for longer needles since 3.10); Java's `String.indexOf` is a naive scan with intrinsics; JavaScript engines optimise `indexOf` heavily. In interviews, say you would use the built-in in production and implement KMP only when asked.

### Palindromes

A **palindrome** reads the same forwards and backwards. Techniques, from simplest to most advanced:

1. **Two pointers from the ends**: check one string in O(n) (valid palindrome, ignoring non-alphanumerics; "valid palindrome II" allows one deletion). See [[two-pointers]].
2. **Expand around centre**: a palindrome grows symmetrically from its centre, which is a character (odd length) or the gap between two characters (even length). There are `2n - 1` centres; expand each while the two ends match. O(n^2) time, O(1) space. This is the standard answer for "longest palindromic substring" (5) and "palindromic substrings count" (647).
3. **Dynamic programming**: `dp[i][j]` is true if `s[i] == s[j]` and `dp[i+1][j-1]` is true (or the inner part is empty or one character). O(n^2) time and space; extend to "palindrome partitioning" (131, 132) and "longest palindromic subsequence" (516, where the DP counts characters: if equal `2 + dp[i+1][j-1]`, else the max of dropping either end).
4. **Manacher's algorithm**: computes the palindrome radius at every centre in O(n) by reusing the mirror image of a centre inside the current rightmost palindrome. It is the optimal answer to longest palindromic substring, rarely required but worth being able to describe.
5. **Hashing**: compare forward and reverse rolling hashes to test substring palindromes in O(1) after O(n) preprocessing; combine with binary search for the longest.
6. **Palindromic tree (eertree)** and **suffix structures**: advanced, competitive only.

Palindrome pairs (336) use a [[tries]] or a hash map of reversed words.

### Related string-problem families

| Family | Typical technique | Example |
| --- | --- | --- |
| Anagrams and permutations | Frequency counts or sorted keys; sliding window | 438 Find All Anagrams, 567 Permutation in String; see [[sliding-window]] |
| Longest substring with a constraint | Sliding window plus hash map | 3, 340, 424 |
| Parsing and simulation | Stack, pointers | 224 Basic Calculator, 394 Decode String; see [[stacks-and-queues]] |
| Edit distance, LCS, interleaving | 2D DP | 72, 1143, 97; see [[dp-patterns]] |
| Prefix/dictionary queries | Trie | 208, 211, 212; see [[tries]] |
| Lexicographic order | Sorting with custom comparator, greedy, monotonic stack | 179, 316, 402 |
| Run-length and compression | Two pointers | 443, 38 |

## Explained simply

Imagine looking for the phrase "abcaby" in a long book. The naive reader, after reading "abcab" and then seeing a wrong letter, goes back to the second letter of the phrase's first occurrence and starts again. KMP notices that having just read "abcab" already contains the beginning "ab" of the phrase, so it keeps the reading position and resumes as if "ab" had just been matched. The prefix function is the cheat sheet that says, for every partial match, "if this fails, you can still count on matching this many characters".

Rabin-Karp is like comparing fingerprints instead of faces. Compute a fingerprint of the phrase, slide a window across the book updating the fingerprint cheaply, and only when two fingerprints agree take the time to compare the actual letters.

Expanding around the centre is like dropping a pebble in water: ripples spread out one step each side as long as both sides show the same letter; when they differ, the ripple stops, and the largest ripple seen is the answer.

## Example

### 1. KMP: prefix function and find all matches

```python
def prefix_function(p: str) -> list[int]:
    pi = [0] * len(p)
    k = 0                                   # length of the current border
    for i in range(1, len(p)):
        while k and p[i] != p[k]:           # mismatch: fall back to a shorter border
            k = pi[k - 1]
        if p[i] == p[k]:
            k += 1
        pi[i] = k
    return pi

def kmp_find_all(text: str, pat: str) -> list[int]:
    if not pat:
        return []
    pi = prefix_function(pat)
    res, k = [], 0
    for i, c in enumerate(text):
        while k and c != pat[k]:
            k = pi[k - 1]
        if c == pat[k]:
            k += 1
        if k == len(pat):                   # full match ending at i
            res.append(i - k + 1)
            k = pi[k - 1]                   # allow overlapping matches
    return res

print(prefix_function("aabaaab"))                  # [0, 1, 0, 1, 2, 2, 3]
print(kmp_find_all("abxabcabcaby", "abcaby"))      # [6]
print(kmp_find_all("aaaaa", "aa"))                 # [0, 1, 2, 3]
```

```ts
function prefixFunction(p: string): number[] {
  const pi = new Array<number>(p.length).fill(0);
  let k = 0;
  for (let i = 1; i < p.length; i++) {
    while (k > 0 && p[i] !== p[k]) k = pi[k - 1];
    if (p[i] === p[k]) k++;
    pi[i] = k;
  }
  return pi;
}

function kmpFindAll(text: string, pat: string): number[] {
  if (pat.length === 0) return [];
  const pi = prefixFunction(pat);
  const res: number[] = [];
  let k = 0;
  for (let i = 0; i < text.length; i++) {
    while (k > 0 && text[i] !== pat[k]) k = pi[k - 1];
    if (text[i] === pat[k]) k++;
    if (k === pat.length) {
      res.push(i - k + 1);
      k = pi[k - 1];
    }
  }
  return res;
}
```

Complexity: O(n + m) time, O(m) space.

### 2. Rabin-Karp with a rolling hash

```python
def rabin_karp(text: str, pat: str, base: int = 256, mod: int = 1_000_000_007) -> list[int]:
    n, m = len(text), len(pat)
    if m == 0 or m > n:
        return []
    high = pow(base, m - 1, mod)            # weight of the leading character
    hp = ht = 0
    for i in range(m):                      # hash of pattern and first window
        hp = (hp * base + ord(pat[i])) % mod
        ht = (ht * base + ord(text[i])) % mod
    out = []
    for i in range(n - m + 1):
        if hp == ht and text[i:i + m] == pat:   # verify to rule out collisions
            out.append(i)
        if i < n - m:                       # roll: drop text[i], add text[i + m]
            ht = ((ht - ord(text[i]) * high) * base + ord(text[i + m])) % mod
    return out

print(rabin_karp("abxabcabcaby", "abc"))    # [3, 6]
```

```ts
function rabinKarp(text: string, pat: string, base = 256, mod = 1_000_000_007): number[] {
  const n = text.length, m = pat.length;
  if (m === 0 || m > n) return [];
  let high = 1;
  for (let i = 0; i < m - 1; i++) high = (high * base) % mod; // base^(m-1)
  let hp = 0, ht = 0;
  for (let i = 0; i < m; i++) {
    hp = (hp * base + pat.charCodeAt(i)) % mod;
    ht = (ht * base + text.charCodeAt(i)) % mod;
  }
  const out: number[] = [];
  for (let i = 0; i <= n - m; i++) {
    if (hp === ht && text.startsWith(pat, i)) out.push(i);
    if (i < n - m) {
      // values stay below 2^53 because base is small; keep the result non-negative
      ht = (((ht - text.charCodeAt(i) * high) % mod + mod) * base + text.charCodeAt(i + m)) % mod;
    }
  }
  return out;
}
```

Complexity: expected O(n + m), worst case O(n*m) with many collisions; O(1) extra space. In TypeScript the products stay below 2^53 only because `base` is small; with a large base use `BigInt`.

### 3. Palindromes: expand around the centre, and Z-function

```python
def longest_palindrome(s: str) -> str:
    best_l, best_r = 0, 0                    # half-open [l, r)

    def expand(l: int, r: int) -> tuple[int, int]:
        while l >= 0 and r < len(s) and s[l] == s[r]:
            l -= 1
            r += 1
        return l + 1, r                      # last valid window

    for i in range(len(s)):
        for l, r in (expand(i, i), expand(i, i + 1)):   # odd and even centres
            if r - l > best_r - best_l:
                best_l, best_r = l, r
    return s[best_l:best_r]

print(longest_palindrome("babad"))   # bab  (aba is also valid)
print(longest_palindrome("cbbd"))    # bb

def z_function(s: str) -> list[int]:
    n = len(s)
    z = [0] * n
    l = r = 0                                # rightmost prefix-match window [l, r)
    for i in range(1, n):
        if i < r:
            z[i] = min(r - i, z[i - l])      # reuse a mirrored answer
        while i + z[i] < n and s[z[i]] == s[i + z[i]]:
            z[i] += 1
        if i + z[i] > r:
            l, r = i, i + z[i]
    return z

print(z_function("aabxaab"))         # [0, 1, 0, 0, 3, 1, 0]
```

```ts
function longestPalindrome(s: string): string {
  let bestL = 0, bestR = 0; // half-open [l, r)
  const expand = (l: number, r: number): [number, number] => {
    while (l >= 0 && r < s.length && s[l] === s[r]) { l--; r++; }
    return [l + 1, r];
  };
  for (let i = 0; i < s.length; i++) {
    for (const [l, r] of [expand(i, i), expand(i, i + 1)]) {
      if (r - l > bestR - bestL) { bestL = l; bestR = r; }
    }
  }
  return s.slice(bestL, bestR);
}
```

Complexity: expand-around-centre O(n^2) time, O(1) space; Z-function O(n) time and space.

## Pitfalls

- **Forgetting the even-length palindromes.** Expanding only from single characters misses `"abba"`. Expand from `(i, i)` and `(i, i+1)`.
- **Hash collisions treated as equality.** Always verify on a hash match (or use double hashing and accept a tiny risk). A negative hash after subtraction in languages where `%` can be negative is another classic bug; add the modulus back.
- **Weak hash parameters.** A small modulus or a base equal to the alphabet size makes collisions easy; anti-hash test cases exist for fixed bases on judges.
- **Off-by-one in KMP's match handling.** After a full match set `k = pi[k-1]`, not 0, if overlapping matches count; and guard the empty pattern.
- **Mixing up subsequence and substring** in palindrome problems: longest palindromic substring is O(n^2) expand/DP; longest palindromic subsequence is a different DP.
- **String immutability costs.** Repeated `s = s + c` or slicing inside loops (`text[i:i+m]`) can turn O(n) into O(n^2) in languages with immutable strings; use arrays or indices. Python slicing in Rabin-Karp verification is O(m) only on hash matches, which is fine.
- **Unicode.** JavaScript strings are UTF-16 code units, so `"😀".length === 2`; index-based algorithms work on code units. Python indexes code points. Mention this if the input may contain non-ASCII text.
- **Reinventing built-ins.** If the question is just "find the index of a needle", `find`/`indexOf` is accepted unless the interviewer asks for the algorithm.

> **Note:** KMP, Z and Rabin-Karp all answer "where does P occur in T". For interviews, remember the prefix function well enough to derive it: it is "the border length", built incrementally with a fall-back loop, and its amortised O(n) cost comes from k never growing faster than i.

## Revision questions

<details>
<summary>Explain the KMP prefix function and why matching is O(n + m).</summary>

`pi[i]` is the length of the longest proper prefix of `P[0..i]` that is also its suffix. On a mismatch after matching k characters you resume from `pi[k-1]` instead of restarting, so the text pointer never moves back. The pointer k increases by at most 1 per text character and each fall-back decreases it, so the total number of fall-backs is at most n; building `pi` follows the same argument over the pattern.

</details>

<details>
<summary>How does a rolling hash work, and what are the failure modes of Rabin-Karp?</summary>

Treat the window as a number in base b modulo M. Sliding right is `H' = ((H - s[i] * b^(m-1)) * b + s[i+m]) mod M`, O(1). Different strings can share a hash, so you must verify real equality on a hash match; adversarial or poorly chosen parameters give many collisions and an O(n*m) worst case. Use a large prime modulus, a random base, or double hashing.

</details>

<details>
<summary>Find the longest palindromic substring. What approaches exist and what are their complexities?</summary>

Expand around the 2n-1 centres: O(n^2) time, O(1) space. DP over `dp[i][j]`: O(n^2) time and space. Manacher's algorithm: O(n) time by reusing mirrored palindrome radii inside the rightmost palindrome. Hashing plus binary search can also work in O(n log n), but palindromic length is not monotonic for substrings in general, so Manacher or expansion is preferred.

</details>

<details>
<summary>How would you check whether a string is made by repeating a smaller block?</summary>

Compute the prefix function. Let `p = n - pi[n-1]`. The string is a repetition of a block of length p if `pi[n-1] > 0` and `n % p == 0`. A trick alternative is checking whether `s` occurs in `(s + s)[1:-1]`.

</details>

<details>
<summary>When would you choose Aho-Corasick or a trie instead of KMP?</summary>

KMP handles one pattern. For many patterns at once (a banned-words list, DNA motifs) build a trie of all patterns and add KMP-style failure links to get Aho-Corasick, which scans the text once in O(n + total pattern length + number of matches). For prefix-only dictionary queries a plain trie suffices.

</details>

<details>
<summary>How does the Z-function find a pattern in a text, and how does it relate to KMP?</summary>

Build the Z-array of `P + "$" + T` where `$` is a character absent from both. Any index i with `z[i] == |P|` marks a match starting at `i - |P| - 1` in T. It computes the same information as the prefix function in a different form (prefix-match length starting at each position rather than border length ending at each position) with the same O(n + m) cost.

</details>

## Related

- [[arrays-and-strings]] for the parent topic: indexing, immutability and in-place techniques
- [[two-pointers]] for palindrome checks from both ends
- [[sliding-window]] for anagram and substring-with-constraint problems
- [[hashing]] for hash tables and the collision ideas behind rolling hashes
- [[tries]] for prefix dictionaries and the base of Aho-Corasick
- [[dp-patterns]] for palindromic subsequence, edit distance and LCS
- [[math-for-interviews]] for modular arithmetic and fast power used in hashing
- [[dsa-interview-patterns]] for mapping string problems to patterns
