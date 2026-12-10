---
title: "Arrays and strings"
summary: "How arrays and strings sit in memory, why indexing is O(1) but inserting is O(n), how dynamic arrays grow, why strings are immutable, and the in-place and matrix techniques interviews expect."
parent: null
order: 30
level: beginner
tags: [dsa, arrays, strings, matrix]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/tutorial/datastructures.html
  - https://wiki.python.org/moin/TimeComplexity
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String
  - https://go.dev/blog/slices-intro
---

## TL;DR

An **array** stores elements in one contiguous block of memory, so reading or writing index `i` is O(1), but inserting or deleting in the middle shifts elements and costs O(n). **Dynamic arrays** (Python `list`, JS `Array`, Java `ArrayList`) grow automatically with O(1) amortised appends. **Strings** are arrays of characters that are immutable in Python, JS, Java and Go, so repeated concatenation is a hidden O(n^2) trap; build with a list or builder instead. Most interview array problems come down to indexing carefully, working in place, and choosing a pattern such as [[two-pointers]], [[sliding-window]] or [[prefix-sums]].

## Explained simply

### The problem, before any jargon

A program constantly needs to keep "a bunch of things in order": the scores of a game, the letters of a word, the rows of a spreadsheet. The computer has one big strip of memory with numbered addresses, and it needs a way to put the bunch somewhere so that it can (a) find item number 500 instantly and (b) add or remove items without chaos.

The simplest answer is to put the items side by side, in one unbroken stretch of memory. That is an **array**. Almost every other data structure is built on top of it, and almost every interview problem uses one. The trade-offs it makes (instant lookup, slow insertion in the middle) explain a surprising number of "why is my code slow?" moments.

### The picture to keep in your head

Picture a row of numbered lockers bolted to a wall, every locker the same width.

- The row starts at a known spot on the wall, the **base address**. Every locker has the same width, the **element size** (for example 4 bytes for a 32-bit integer). Locker numbers start at 0: this is the **index**.
- To find locker `i`, you do not walk along the row. You measure: `base + i * size`. One multiplication and one addition, no matter how long the row is. That is why reading `a[i]` is **O(1)** (constant time).
- To squeeze a new item into position 2, every locker from position 2 onwards must be emptied into the next one to make room. In the worst case that touches all `n` items: **O(n)**.
- A fixed row is a **static array**. A **dynamic array** (Python `list`, JavaScript `Array`, Java `ArrayList`) is a row with spare empty lockers at the end. It tracks two numbers: **length** (lockers in use) and **capacity** (lockers that exist). When the spare ones run out, it builds a bigger row elsewhere, moves everything over, and throws the old row away.
- A **string** is a row of character lockers with a padlock on every door. In Python, JavaScript, Java and Go strings are **immutable**: you can read any letter, but "changing" a letter really builds a whole new row.

### Step by step: lookup, insert and growth by hand

Take an array of 4-byte integers starting at address 1000, holding `[10, 20, 30, 40]` in a dynamic array with capacity 6.

**Lookup.** Where is `a[3]`? 1000 + 3 x 4 = 1012. Read it: 40. One calculation.

**Insert 15 at index 1.** There is spare capacity, but the middle is full, so the tail moves right, starting from the end so nothing is overwritten:

| Step | Action | Array (capacity 6) |
| --- | --- | --- |
| 0 | start | [10, 20, 30, 40, _, _] |
| 1 | copy a[3] to a[4] | [10, 20, 30, 40, 40, _] |
| 2 | copy a[2] to a[3] | [10, 20, 30, 30, 40, _] |
| 3 | copy a[1] to a[2] | [10, 20, 20, 30, 40, _] |
| 4 | write 15 into a[1] | [10, 15, 20, 30, 40, _] |

Three moves for a 4-item array. For a million items inserted at the front, a million moves. Appending at the end needs zero moves, which is why the end is the cheap place to add things.

**Growth.** Now start from an empty dynamic array with capacity 1 that doubles when full, and append 5 items:

| Append | Capacity before | Full? | Items copied | Capacity after |
| --- | --- | --- | --- | --- |
| 1st | 1 | no | 0 | 1 |
| 2nd | 1 | yes | 1 | 2 |
| 3rd | 2 | yes | 2 | 4 |
| 4th | 4 | no | 0 | 4 |
| 5th | 4 | yes | 4 | 8 |

Seven copies for five appends. Keep going and the total number of copies never exceeds the number of appends: the copies are 1 + 2 + 4 + ..., and that sum is always smaller than the size of the next resize. So a single append is occasionally slow, but on average each one is constant time. This is called **amortised O(1)**. Real runtimes use different growth factors (CPython's list over-allocates by roughly 12.5% plus a small constant), but the idea is the same.

### Why strings need a builder

Because strings cannot change, this innocent loop is a trap:

```python
s = ""
for ch in "abcd":
    s += ch
```

Each `+=` may build a new string and copy everything so far: 1 letter, then 2, then 3, then 4, for 10 copies in total. For `n` letters that is about `n * n / 2` copies, which is **O(n^2)**. The fix is to collect pieces in a list and join once at the end (`"".join(parts)` in Python, `strings.Builder` in Go, `StringBuilder` in Java): each letter is copied once, so O(n).

Two more string facts that bite beginners:

- "Length" depends on what you count. Python counts Unicode code points, JavaScript counts 16-bit units (an emoji can have length 2), Go counts bytes, so `"héllo"` is 5 in Python and 6 in Go.
- Comparing or hashing a string looks at every character, so it costs O(length), not O(1).

### Working in place and in grids

Many problems ask you to work **in place**, meaning with O(1) extra memory: you rearrange the input array instead of building a new one. The usual tricks are swapping two elements, keeping a separate "write" position that trails behind the "read" position, and filling from the back so you never overwrite something you have not read yet.

A **matrix** (grid) is an array of rows, read as `grid[r][c]`. Most grid bugs come from the edges: check bounds before you step to a neighbour, and do not assume `grid[0]` exists when the grid might be empty.

### How to spot it

- Code uses `insert(0, x)`, `pop(0)`, `shift()` or `unshift()` inside a loop: an O(n) operation repeated n times. Use a deque or rethink the order.
- A string grows with `+=` in a loop: switch to a builder.
- `x in some_list` inside a loop: each check is a full scan. A set is O(1) on average.
- An interview problem says "in place" or "O(1) extra space": think read and write pointers, or swaps.
- A grid problem: write down the directions array and the bounds check before anything else.
- Text with emoji or accents: ask whether input is plain ASCII before indexing characters.

## Core idea

### Memory layout

A **static array** has a fixed length and its elements sit side by side. If the array starts at address `base` and each element takes `s` bytes, element `i` lives at `base + i * s`. That arithmetic is why random access is **O(1)**. Contiguous memory is also **cache friendly**: the CPU loads neighbouring elements into its cache together, so sequential scans are fast in practice.

| Operation | Static array | Why |
| --- | --- | --- |
| Read or write `a[i]` | O(1) | address arithmetic |
| Search unsorted | O(n) | scan |
| Search sorted | O(log n) | [[binary-search]] |
| Insert/delete at end | O(1) (if space) | no shifting |
| Insert/delete at index `i` | O(n) | shift the tail |
| Insert/delete at front | O(n) | shift everything |

```mermaid
flowchart LR
  subgraph Memory
    A0["a0 (addr 1000)"] --- A1["a1 (1004)"] --- A2["a2 (1008)"] --- A3["a3 (1012)"]
  end
```

### Dynamic arrays

A **dynamic array** wraps a fixed buffer plus two numbers: **length** (elements in use) and **capacity** (buffer size). Append writes into spare capacity. When the buffer is full, the array allocates a larger one (the growth factor varies by runtime, commonly 1.5x to 2x; CPython's list over-allocates by roughly 12.5% plus a small constant), copies the elements, and frees the old buffer. That is O(n) once, but amortised O(1) per append (see [[big-o-complexity]]).

Typical costs for Python `list` (see the TimeComplexity page for the full table): `append` and `pop()` from the end O(1) amortised; `pop(0)` and `insert(0, x)` O(n); `x in lst` O(n); slicing `lst[a:b]` O(b - a) because it copies; `lst.sort()` O(n log n). JavaScript arrays are engine-optimised and can behave like dense arrays or like hash-backed sparse objects, but you should still treat `shift()` and `unshift()` as O(n) in reasoning (engines have fast paths, so do not depend on that). Go slices are a view over an array with `len` and `cap`; `append` may reallocate, which can surprise you when two slices share the same backing array (see [[golang/slices-maps]]).

### Strings

A **string** is a sequence of characters. Key facts interviewers rely on:

- **Immutable** in Python, Java, JavaScript and Go: you cannot change a character in place; "modifying" creates a new string. So `s[i] = 'x'` is an error in Python/JS, and `s += ch` in a loop may copy the whole string each time, giving O(n^2) overall. In practice CPython can sometimes resize in place, but this is an implementation detail; never rely on it.
- Build strings with a **builder**: a list of pieces joined once (`"".join(parts)` in Python, `parts.join("")` in JS, `strings.Builder` in Go, `StringBuilder` in Java), which is O(n) total.
- **Length and indexing**: `len(s)` and `s[i]` are O(1) in Python and Java arrays of code units, but Unicode complicates this. Python 3 `str` is a sequence of Unicode code points; JS strings are UTF-16 code units, so an emoji can have length 2; Go strings are bytes (UTF-8), and ranging over them gives runes. For interview problems, assume ASCII or lowercase letters unless told otherwise, and ask.
- **Comparison** costs O(length). Hashing a string costs O(length) too, so using strings as hash keys is not free.
- Convert to a mutable list of characters when you need in-place edits: `chars = list(s)` then `"".join(chars)`.

### In-place operations

An algorithm is **in place** if it uses O(1) extra space beyond the input. Three techniques come up constantly:

1. **Swap** elements: reverse an array with two indices moving inward.
2. **Overwrite with a write pointer:** read pointer scans everything, write pointer marks where the next kept element goes (remove duplicates, move zeroes, remove element).
3. **Fill from the back:** to merge into an array with spare space at the end, start from the largest index so you never overwrite unread elements.

### 2D arrays and matrices

A **matrix** is an array of arrays; element `(r, c)` is `grid[r][c]`. Languages that store it as a flat row-major block compute index `r * cols + c`. Always confirm `rows` and `cols` (a jagged or empty grid can break `grid[0]`).

Common traversals:

- **Row by row:** nested loops, O(R * C).
- **Directions:** use a direction array, `dirs = [(1,0), (-1,0), (0,1), (0,-1)]`, and check bounds before accessing.
- **Spiral:** maintain four boundaries `top, bottom, left, right`, walk the edge, shrink the boundary.
- **Diagonals:** cells on the same diagonal share `r - c`; on the same anti-diagonal they share `r + c`.
- **Rotate 90 degrees clockwise in place:** transpose (swap `m[i][j]` with `m[j][i]`), then reverse each row.

### Kinds of arrays and string representations

"Array" covers several variants; name the one you mean.

| Kind | What it is | Example | Use when |
| --- | --- | --- | --- |
| Static (fixed) array | length fixed at creation, contiguous | C `int a[10]`, Java `int[]` | size known, tight memory |
| Dynamic array | growable buffer with length and capacity | Python `list`, Java `ArrayList`, C++ `vector` | default choice, unknown size |
| Multi-dimensional array | one flat block indexed by `r * cols + c` | NumPy `ndarray` | dense grids, images |
| Jagged array | array of arrays with different row lengths | Java `int[3][]` | triangular or ragged data |
| Sparse array | stores only non-default entries, usually in a hash map | `{index: value}` | mostly zeros, huge index range |
| Circular (ring) buffer | fixed array with wrapping head and tail | `buf[(head + i) % cap]` | queues, streaming windows |
| Bit array (bitset) | one bit per flag, packed into words | Python `int` as bitmask, C++ `bitset` | many booleans, sieve, subsets |
| Parallel arrays | several arrays sharing one index | `names[i]`, `ages[i]` | cache-friendly columns |

String representations differ too:

- **ASCII / single-byte**: one byte per character, `s[i]` is O(1). Fine for lowercase-letter problems (use a 26-slot count array).
- **UTF-8**: variable 1 to 4 bytes per code point, so byte index and character index differ (Go strings, Rust `str`).
- **UTF-16**: 2 or 4 bytes per code point (JavaScript, Java); characters outside the basic plane use two code units (a surrogate pair).
- **UTF-32 / code point arrays**: fixed 4 bytes, O(1) indexing, memory heavy (Python picks 1, 2 or 4 bytes per character internally).
- **Rope**: a balanced tree of string chunks giving O(log n) concatenation and insertion in the middle; used by text editors.
- **Mutable builders** (`StringBuilder`, list of characters): for repeated edits, then convert once.

Example: `len("héllo")` is 5 in Python (code points) but 6 in Go (bytes). Choose a plain array for fixed dense data, a dynamic array by default, a bitset for flag sets, and a hash map for sparse data.

## Example

### Example 1: remove duplicates from a sorted array in place

Keep the first occurrence of each value; return the new length. Read pointer `r` scans; write pointer `w` marks the next slot.

```python
def remove_duplicates(nums: list[int]) -> int:
    if not nums:
        return 0
    w = 1                              # nums[0] is always kept
    for r in range(1, len(nums)):
        if nums[r] != nums[w - 1]:     # new value found
            nums[w] = nums[r]
            w += 1
    return w                           # first w slots are the answer

a = [0, 0, 1, 1, 1, 2, 2, 3]
k = remove_duplicates(a)
print(k, a[:k])   # 4 [0, 1, 2, 3]
```

```ts
function removeDuplicates(nums: number[]): number {
  if (nums.length === 0) return 0;
  let w = 1;
  for (let r = 1; r < nums.length; r++) {
    if (nums[r] !== nums[w - 1]) nums[w++] = nums[r];
  }
  return w;
}
```

Time O(n), space O(1).

### Example 2: rotate a matrix 90 degrees clockwise in place

```python
def rotate(m: list[list[int]]) -> None:
    n = len(m)
    for i in range(n):                    # transpose
        for j in range(i + 1, n):
            m[i][j], m[j][i] = m[j][i], m[i][j]
    for row in m:                         # reverse each row
        row.reverse()

grid = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
rotate(grid)
print(grid)   # [[7, 4, 1], [8, 5, 2], [9, 6, 3]]
```

```ts
function rotate(m: number[][]): void {
  const n = m.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) [m[i][j], m[j][i]] = [m[j][i], m[i][j]];
  for (const row of m) row.reverse();
}
```

Time O(n^2), which is optimal since every cell must move; space O(1).

### Example 3: spiral order

```python
def spiral(m: list[list[int]]) -> list[int]:
    out = []
    top, bottom, left, right = 0, len(m) - 1, 0, len(m[0]) - 1
    while top <= bottom and left <= right:
        out += m[top][left:right + 1]                 # top row
        out += [m[i][right] for i in range(top + 1, bottom + 1)]   # right col
        if top < bottom and left < right:
            out += m[bottom][left:right][::-1]        # bottom row, reversed
            out += [m[i][left] for i in range(bottom - 1, top, -1)]  # left col up
        top += 1; bottom -= 1; left += 1; right -= 1
    return out

print(spiral([[1,2,3],[4,5,6],[7,8,9]]))   # [1, 2, 3, 6, 9, 8, 7, 4, 5]
```

The `top < bottom and left < right` guard avoids visiting a single remaining row or column twice. Time O(R * C), space O(1) beyond output.

### Example 4: string building

```python
# Slow: possible O(n^2)
s = ""
for i in range(100_000):
    s += "x"

# Fast: O(n)
parts = []
for i in range(100_000):
    parts.append("x")
s = "".join(parts)
```

## Pitfalls

- **Modifying an array while iterating over it.** Removing items inside `for x in lst` skips elements. Iterate over a copy, iterate backwards, or build a new list.
- **Off-by-one errors.** Decide whether ranges are half-open `[l, r)` or closed `[l, r]` and stay consistent; slicing in Python is half-open.
- **Aliasing 2D arrays.** `[row] * r` (with `row = [0] * c`) creates `r` references to the same row in Python; changing one row changes all. Use `[[0] * c for _ in range(r)]`.
- **Shallow copies.** `b = a` or `a[:]` of a nested list shares inner lists. Use `copy.deepcopy` or a comprehension when you need independence.
- **O(n) operations hidden inside loops.** `pop(0)`, `insert(0, x)`, `x in list`, `lst[1:]` and `s += ch` turn a linear loop into a quadratic one. Use `collections.deque`, a set, indices instead of slices, and builders.
- **Unicode assumptions.** Reversing or indexing text with combining characters or emoji can split a visible character; ask whether input is ASCII.
- **Forgetting empty input.** `grid[0]` fails on an empty grid; `max(nums)` fails on an empty list.
- **Integer overflow.** In Java, C++ and Go, `(l + r) / 2` can overflow; use `l + (r - l) / 2`. Python ints are arbitrary precision.

> **Note:** "In place" does not mean "no extra variables"; it means O(1) extra space. Be explicit when an interviewer asks you to mutate the input, because many real codebases forbid mutating arguments. State the trade-off.

## Revision questions

<details>
<summary>Why is array indexing O(1) but inserting in the middle O(n)?</summary>

Elements are contiguous and equally sized, so the address of index i is base plus i times element size, one computation regardless of n. Inserting at index i requires shifting every element after i one slot to make room, which touches up to n elements.

</details>

<details>
<summary>How can append be O(1) on a dynamic array if resizing copies everything?</summary>

Resizing is rare: with geometric growth, capacity increases by a constant factor each time, so the copy costs form a geometric series summing to O(n) over n appends. The cost is O(1) amortised per append, though an individual append that triggers a resize is O(n).

</details>

<details>
<summary>Why is building a string with += in a loop a problem, and what do you do instead?</summary>

Strings are immutable in Python, Java, JS and Go, so each concatenation may allocate a new string and copy all previous characters, giving O(n^2) total for n appends. Collect pieces in a list or builder and join once at the end for O(n). Some runtimes optimise simple cases, but you should not rely on it.

</details>

<details>
<summary>How would you rotate an n x n matrix 90 degrees clockwise in place?</summary>

Transpose it by swapping m[i][j] with m[j][i] for j greater than i, then reverse each row. It is O(n^2) time and O(1) space. For counter-clockwise, reverse each row first and then transpose, or transpose and then reverse the order of the rows.

</details>

<details>
<summary>Two pointers read and write into the same array to remove an element. Why does this stay O(1) space and what is the invariant?</summary>

The read pointer visits every element; the write pointer only advances when a kept element is found. The invariant is that everything before the write pointer is the finished answer for the prefix processed so far. Since you overwrite only slots that the read pointer has already passed, no unread data is lost, and no extra array is needed.

</details>

<details>
<summary>What does `grid = [row] * 3` with `row = [0] * 3` produce in Python and why is it a bug in grid problems?</summary>

It creates a list containing three references to the same inner list, so assigning grid[0][0] = 1 changes all rows. Build a grid with a comprehension, `[[0] * 3 for _ in range(3)]`, so each row is a distinct list.

</details>

## Related

- [[big-o-complexity]] for amortised analysis of dynamic arrays
- [[two-pointers]] for in-place scans over sorted arrays and strings
- [[sliding-window]] for contiguous subarray and substring problems
- [[prefix-sums]] for fast range queries on arrays
- [[string-algorithms]] for KMP, Rabin-Karp and palindromes
- [[hashing]] for frequency counting on arrays and strings
- [[python/data-structures]] for Python list and string specifics
- [[golang/slices-maps]] for how Go slices share backing arrays
