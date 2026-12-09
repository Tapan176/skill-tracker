---
title: "Recursion and backtracking"
summary: "How recursion works on the call stack, writing base and recursive cases, and the backtracking template for subsets, permutations, combinations and N-Queens, with pruning and the real cost of exhaustive search."
parent: null
order: 90
level: intermediate
tags: [dsa, recursion, backtracking]
updated: 2026-12-09
sources:
  - https://docs.python.org/3/library/sys.html#sys.setrecursionlimit
  - https://docs.python.org/3/library/itertools.html
  - https://leetcode.com/problems/n-queens/
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
---

## TL;DR

**Recursion** solves a problem by calling the same function on a smaller piece of it, with a **base case** that stops the descent. **Backtracking** is recursion that builds a solution one choice at a time, explores it, then **undoes** the choice to try the next one. Use it for generating all subsets, permutations, combinations and for constraint puzzles such as N-Queens and Sudoku. It is exponential by nature, so **pruning** (abandoning branches that cannot succeed) is what makes it feasible.

## Core idea

### Recursion and the call stack

A recursive function has two parts:

1. **Base case**: an input small enough to answer directly (empty list, `n == 0`, leaf node).
2. **Recursive case**: reduce to one or more smaller inputs, call yourself, and combine the results.

Each call gets its own **stack frame** on the **call stack**: its parameters, local variables and the return address. Calls pile up until a base case returns, then frames pop in reverse order. If the base case is missing or unreachable you get a **stack overflow**: `RecursionError` in Python (default limit about 1000 frames, adjustable with `sys.setrecursionlimit`, but raising it does not enlarge the real C stack), `RangeError: Maximum call stack size exceeded` in JavaScript.

```mermaid
flowchart TD
  F4["fact(4)"] --> F3["fact(3)"]
  F3 --> F2["fact(2)"]
  F2 --> F1["fact(1) = 1 base case"]
  F1 -- "returns 1" --> F2
  F2 -- "returns 2" --> F3
  F3 -- "returns 6" --> F4
```

A reliable way to design recursion is the **leap of faith**: assume the function already works for smaller inputs, and only write how to build the answer for the current input from those. Then check that every call makes progress toward a base case.

Complexity of recursion is analysed with a **recurrence**. Examples: `T(n) = T(n-1) + O(1)` gives O(n) (factorial, list sum); `T(n) = 2T(n/2) + O(n)` gives O(n log n) (merge sort); `T(n) = T(n-1) + T(n-2)` gives O(2^n) (naive Fibonacci). Space includes the **depth** of the stack, not just explicit memory.

Naive Fibonacci recomputes the same subproblems exponentially many times. Caching results (**memoization**) turns it into O(n); that is the doorway to [[dynamic-programming]].

**Tail recursion** (the recursive call is the last action) can be turned into a loop by some compilers, but Python and JavaScript engines in general do not guarantee tail-call optimization, so write loops for deep linear recursion.

### Backtracking: the decision tree

Backtracking explores a **decision tree**: at each level you choose one option from a set, move deeper, and when finished (a full solution found, or a dead end) you **undo** the choice (**backtrack**) and try the next option. A **state** (the partial solution) is mutated in place and restored on the way back, which saves copying.

The universal template:

```
def backtrack(state, choices):
    if is_solution(state):
        record(state)          # copy it!
        return
    for choice in choices:
        if not valid(state, choice):   # pruning
            continue
        apply(choice)          # choose
        backtrack(state, next_choices)   # explore
        undo(choice)           # un-choose
```

```mermaid
flowchart TD
  R["[]"] --> A["[1]"]
  R --> B["[2]"]
  R --> C["[3]"]
  A --> AB["[1,2]"]
  A --> AC["[1,3]"]
  AB --> ABC["[1,2,3]"]
```

The tree above is the subset/combination structure for `[1,2,3]` choosing in increasing index order.

### Problem shapes and their templates

| Problem | Choice at each step | Avoid duplicates by | Number of leaves |
| --- | --- | --- | --- |
| Subsets (power set) | include or exclude element i (or pick next index >= start) | moving a `start` index forward | 2^n |
| Combinations C(n, k) | pick the next element with index >= start, until size k | `start` index | C(n, k) |
| Permutations | pick any unused element | `used` array | n! |
| Combination sum | pick candidate (may reuse same one) | `start` index, no going back | depends on target |
| N-Queens | choose a column for each row | track columns and diagonals | at most n! before pruning |
| Word search / path in grid | move to one of 4 neighbours | mark cell visited, unmark on return | up to 4 * 3^(L-1) |

**Subsets** can be seen two ways: (a) for each element decide in or out (binary tree of depth n); (b) at each node, record the current path as a subset, then loop `for i in range(start, n)`. Style (b) records a subset at every node and naturally avoids duplicates.

**Permutations** need a `used` set (or swap-in-place), since order matters and every element is eligible unless already placed.

**Duplicates in input** (`[1,2,2]`): sort first, then skip an element if it equals the previous one *at the same recursion level* (`i > start and nums[i] == nums[i-1]`).

**N-Queens**: place one queen per row; keep sets for occupied columns, diagonals (`row - col`) and anti-diagonals (`row + col`). A placement is valid if none of its three coordinates is taken. This turns validity checking from O(n) into O(1) and prunes enormous parts of the n! tree.

### Pruning and its power

**Pruning** cuts a branch as soon as it cannot lead to a valid solution:

- Sum already exceeds target (combination sum, with sorted candidates you can `break`, not just `continue`).
- Constraint violated (queen attacked, Sudoku digit repeated in row/column/box).
- Remaining items cannot fill the required size (`n - i < k - len(path)`).
- Best-so-far bound (branch and bound) in optimisation.

Good ordering heuristics (try the most constrained choice first, e.g. Sudoku cell with fewest candidates) often matter more than anything else.

### Complexity of backtracking

You count **nodes in the decision tree** times the **work per node**:

- Subsets: 2^n subsets, copying each costs O(n), total **O(n * 2^n)**.
- Permutations: n! leaves, each copy O(n), total **O(n * n!)**.
- Combinations C(n, k): **O(k * C(n, k))**.
- N-Queens: roughly O(n!) without pruning; pruning reduces the search drastically. The number of solutions grows (92 for n = 8, 724 for n = 10) while the explored tree stays far below n!.
- Space: O(depth) for the recursion plus the output.

Backtracking is acceptable when the answer set is itself exponential (listing all subsets) or when n is small (typically n <= 15 to 25, depending on pruning). If the question asks for a *count* or an *optimum* and subproblems overlap, you probably want DP rather than backtracking.

### Backtracking vs related ideas

| Technique | Explores | Typical use |
| --- | --- | --- |
| Brute force / enumeration | All candidates, no early stop | Tiny inputs |
| Backtracking | Partial solutions, abandons dead ends | Constraint satisfaction, listing all solutions |
| DFS on a graph | Graph nodes with a visited set | Reachability; see [[graphs-basics]] |
| Dynamic programming | Subproblems cached | Overlapping subproblems, optimisation/counting |
| Branch and bound | Backtracking plus a bound on best result | Optimisation (knapsack, TSP) |

### Kinds of recursion

Recursion is classified by how and where the call happens.

| Kind | Shape | Example | Notes |
| --- | --- | --- | --- |
| Direct | function calls itself | `fact(n) = n * fact(n-1)` | the common case |
| Indirect (mutual) | `f` calls `g`, `g` calls `f` | `is_even(n)` and `is_odd(n)` | harder to trace, still needs base cases |
| Linear | at most one recursive call per invocation | list sum, factorial | depth n, O(n) stack |
| Tail | recursive call is the last action, nothing left to do after it | accumulator-style `sum(n, acc)` | loop-equivalent; no TCO in Python/JS |
| Head (non-tail) | work happens after the recursive call returns | print list in reverse | builds up pending work on the stack |
| Binary / tree | two recursive calls | naive Fibonacci, tree traversal | exponential unless subproblems are cached |
| Multiple (k-way) | k calls per step | subsets, permutations | branching factor k drives cost |
| Nested | argument is itself a recursive call | Ackermann function `A(m-1, A(m, n-1))` | grows extremely fast |
| Divide and conquer | split input, solve parts, combine | merge sort, binary search | recurrence `T(n) = aT(n/b) + f(n)` |
| Memoised (top-down DP) | recursion plus a cache | Fibonacci with a dict | leads to [[dynamic-programming]] |

Example of tail versus head recursion:

```python
def count_down(n):          # head: prints on the way back, in reverse
    if n == 0: return
    count_down(n - 1)
    print(n)                # prints 1 2 3 ...

def total(n, acc=0):        # tail: result carried in acc, nothing pending
    return acc if n == 0 else total(n - 1, acc + n)
```

Pick linear recursion for lists and chains, tree recursion for branching structures, divide and conquer when halves are independent, memoisation when subproblems repeat, and a loop with an explicit stack when depth could exceed the recursion limit.

## Explained simply

Imagine a maze. At every junction you pick a corridor. If it dead-ends, you walk back to the last junction and pick another unexplored corridor. You never try the same sequence twice, and you leave no chalk marks behind when you return (you undo your choice), so the next attempt starts clean.

Recursion alone is like Russian nesting dolls: to open the biggest doll you open the next smaller one first, down to the tiny solid doll (the base case), then close them back up in order.

Generating subsets of `{a, b}`: standing at the start with an empty bag, you write down `{}`. Then try adding `a`: write `{a}`; from there try adding `b`: write `{a, b}`; nothing more to add, so take `b` out and `a` out. Now try starting with `b`: write `{b}`. That is all four.

## Example

### Subsets

```python
def subsets(nums: list[int]) -> list[list[int]]:
    res, path = [], []

    def dfs(start: int) -> None:
        res.append(path[:])                  # copy the current path: it is a valid subset
        for i in range(start, len(nums)):
            path.append(nums[i])             # choose
            dfs(i + 1)                       # explore with later elements only
            path.pop()                       # un-choose (backtrack)

    dfs(0)
    return res

print(subsets([1, 2, 3]))
# [[], [1], [1, 2], [1, 2, 3], [1, 3], [2], [2, 3], [3]]
```

```ts
function subsets(nums: number[]): number[][] {
  const res: number[][] = [];
  const path: number[] = [];
  const dfs = (start: number): void => {
    res.push([...path]);                     // copy, since path keeps mutating
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);
      dfs(i + 1);
      path.pop();
    }
  };
  dfs(0);
  return res;
}
```

Complexity: time O(n * 2^n), space O(n) recursion plus O(n * 2^n) output.

### Permutations and combination sum

```python
def permutations(nums: list[int]) -> list[list[int]]:
    res, path, used = [], [], [False] * len(nums)

    def dfs() -> None:
        if len(path) == len(nums):
            res.append(path[:])
            return
        for i, x in enumerate(nums):
            if used[i]:
                continue                     # element already placed
            used[i] = True; path.append(x)
            dfs()
            path.pop(); used[i] = False

    dfs()
    return res

def combination_sum(cands: list[int], target: int) -> list[list[int]]:
    cands.sort()                             # sorting enables early break
    res, path = [], []

    def dfs(start: int, remain: int) -> None:
        if remain == 0:
            res.append(path[:]); return
        for i in range(start, len(cands)):
            if cands[i] > remain:
                break                        # prune: all later candidates are larger
            path.append(cands[i])
            dfs(i, remain - cands[i])        # i, not i+1: reuse allowed
            path.pop()

    dfs(0, target)
    return res

print(len(permutations([1, 2, 3])))          # 6
print(combination_sum([2, 3, 6, 7], 7))      # [[2, 2, 3], [7]]
```

```ts
function combinationSum(cands: number[], target: number): number[][] {
  cands.sort((a, b) => a - b);
  const res: number[][] = [], path: number[] = [];
  const dfs = (start: number, remain: number): void => {
    if (remain === 0) { res.push([...path]); return; }
    for (let i = start; i < cands.length; i++) {
      if (cands[i] > remain) break;          // prune
      path.push(cands[i]);
      dfs(i, remain - cands[i]);
      path.pop();
    }
  };
  dfs(0, target);
  return res;
}
```

Complexity: permutations O(n * n!) time, O(n) space besides output. Combination sum is bounded by O(n^(T/m)) for target T and smallest candidate m; state this as an upper bound rather than a tight figure.

### N-Queens with O(1) conflict checks

```python
def solve_n_queens(n: int) -> list[list[str]]:
    cols, diag, anti = set(), set(), set()   # occupied column, row-col, row+col
    board = [-1] * n                         # board[r] = column of the queen in row r
    res = []

    def dfs(r: int) -> None:
        if r == n:
            res.append(["." * c + "Q" + "." * (n - c - 1) for c in board])
            return
        for c in range(n):
            if c in cols or (r - c) in diag or (r + c) in anti:
                continue                     # prune: square is attacked
            cols.add(c); diag.add(r - c); anti.add(r + c); board[r] = c
            dfs(r + 1)
            cols.remove(c); diag.remove(r - c); anti.remove(r + c)

    dfs(0)
    return res

print(len(solve_n_queens(6)), len(solve_n_queens(8)))   # 4 92
```

```ts
function solveNQueens(n: number): number {
  const cols = new Set<number>(), diag = new Set<number>(), anti = new Set<number>();
  let count = 0;
  const dfs = (r: number): void => {
    if (r === n) { count++; return; }
    for (let c = 0; c < n; c++) {
      if (cols.has(c) || diag.has(r - c) || anti.has(r + c)) continue;
      cols.add(c); diag.add(r - c); anti.add(r + c);
      dfs(r + 1);
      cols.delete(c); diag.delete(r - c); anti.delete(r + c);
    }
  };
  dfs(0);
  return count;                               // returns the number of solutions
}
console.log(solveNQueens(8));                 // 92
```

Complexity: worst case O(n!) nodes, but pruning makes the real count far smaller; space O(n).

## Pitfalls

- **Appending the live path instead of a copy.** `res.append(path)` stores a reference that later mutations destroy. Copy with `path[:]` / `[...path]`.
- **Forgetting to undo state** (pop, unmark `used`, remove from sets). Symptoms: missing solutions or duplicates.
- **Missing or unreachable base case**, or recursion that does not shrink the problem, causing stack overflow.
- **Duplicate results** from repeated input values: sort and skip equal siblings at the same level; do not skip across levels.
- **Using `start = i` vs `i + 1` incorrectly.** `i` allows reuse of the same element (combination sum), `i + 1` does not.
- **Deep recursion in Python** (inputs of 10^5 and above): use an explicit stack or iterate. `sys.setrecursionlimit` can crash the interpreter if set too high.
- **Using backtracking when DP applies.** If you only need a count or best value and subproblems repeat (for example partition into subsets with a given sum), memoize or tabulate instead.
- **Checking validity late.** Test constraints before descending, not at the leaf; it is the difference between milliseconds and hours.

> **Note:** Backtracking complexity answers are "number of leaves times cost per leaf", not "O(n^2)". Always say what grows exponentially and why the exponential is unavoidable (output size) or reduced by pruning.

## Revision questions

<details>
<summary>What are the essential parts of a recursive function, and what happens without a base case?</summary>

A base case that returns directly, and a recursive case that moves strictly toward the base case. Without a reachable base case calls never stop and the call stack overflows (RecursionError in Python, RangeError in JavaScript).

</details>

<details>
<summary>Describe the backtracking template and the role of the "undo" step.</summary>

Choose an option, recurse, then undo the option so the shared state is restored for the next sibling. Without undo, state from one branch leaks into the next. Record a result only by copying the state.

</details>

<details>
<summary>What is the time complexity of generating all subsets and all permutations of n elements?</summary>

Subsets: 2^n subsets, O(n * 2^n) counting the copy. Permutations: n! permutations, O(n * n!). Both are optimal in the sense that the output itself has that size.

</details>

<details>
<summary>How do you avoid duplicate subsets when the input has repeated values?</summary>

Sort the array, and inside the loop skip `nums[i]` if `i > start` and `nums[i] == nums[i-1]`. This prevents using the same value as the first pick at one recursion level more than once while still allowing it deeper.

</details>

<details>
<summary>Solve N-Queens efficiently. How do you check attacks in O(1)?</summary>

Place one queen per row. Keep sets for used columns, `row - col` diagonals and `row + col` anti-diagonals; a square is safe if all three are free. Backtrack by removing the entries. This prunes most of the n! tree.

</details>

<details>
<summary>When should you use DP instead of backtracking?</summary>

When you need a count or optimum rather than every solution, and subproblems repeat so results can be cached (for example coin change, partition sum). Backtracking enumerates paths; memoized recursion collapses identical states.

</details>

## Related

- [[dynamic-programming]] for turning overlapping recursion into cached subproblems
- [[trees-and-traversals]] where recursion is the natural tool
- [[graphs-basics]] for DFS with a visited set
- [[stacks-and-queues]] for converting recursion to an explicit stack
- [[sorting-algorithms]] for merge sort and quicksort as recursive algorithms
- [[big-o-complexity]] for solving recurrences
- [[dsa-interview-patterns]] for recognising when to backtrack
- [[problem-solving-approach]] for a method that starts with brute force
