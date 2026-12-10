---
title: "Union-Find (disjoint set union)"
summary: "The disjoint set union structure: find with path compression, union by rank or size, near-constant amortised time, connected components, redundant connection, accounts merge, weighted and rollback variants, and Kruskal, in Python and TypeScript."
parent: graphs-basics
order: 30
level: intermediate
tags: [dsa, graph, union-find, disjoint-set]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://algs4.cs.princeton.edu/15uf/
  - https://leetcode.com/problems/redundant-connection/
  - https://leetcode.com/problems/accounts-merge/
  - https://en.wikipedia.org/wiki/Disjoint-set_data_structure
---

## TL;DR

**Union-Find**, also called **disjoint set union (DSU)**, tracks a collection of non-overlapping groups and supports two operations: `find(x)` (which group is x in?) and `union(a, b)` (merge two groups). With **path compression** and **union by rank or size**, each operation costs O(alpha(n)) amortised, where alpha is the inverse Ackermann function, below 5 for any input that fits in the universe. Use it when connectivity only grows: components, cycle detection in undirected graphs, Kruskal's MST and grouping equivalent items.

## Explained simply

### The problem, before any jargon

Suppose a social app receives a stream of facts: "Ana is friends with Ben", "Cy is friends with Dee", "Ben is friends with Dee". Between facts, someone asks: "Are Ana and Cy in the same friend circle?" or "How many separate circles are there right now?"

You could store the friendships as a graph and run a search from Ana every time someone asks. That works, but each search may visit every person and every friendship, and with millions of questions it is far too slow. What you really need is a structure that remembers *which group everyone belongs to* and can merge two groups quickly. That structure is **Union-Find**, also called **disjoint set union (DSU)**. "Disjoint" means every person is in exactly one group, never two.

It has one limit worth knowing up front: groups only ever merge. If a friendship is removed, Union-Find cannot split a group apart.

### The picture to keep in your head

Think of clubs in a school.

- At the start every student is a one-person club and is their own president. Each club is a **set** (also called a **component**).
- Every student carries a note saying "my boss is ...". That note is the **parent** pointer, stored in an array called `parent`. A president's note points to themselves.
- The president at the top of a chain of notes is the club's **representative**, or **root**. Two students are in the same club exactly when following their notes upward ends at the same president. Doing that walk is the operation **`find(x)`**.
- Merging two clubs is **`union(a, b)`**: find both presidents, and if they differ, the president of one club writes "my boss is the other president" on their note. Now there is one club with one president.

Two habits keep the chains of notes short, which is what makes everything fast:

- **Union by size**: when merging, the president of the *smaller* club bows to the president of the *larger* one. Keep a `size` count for each president.
- **Path compression**: whenever you walk a chain during `find`, rewrite the notes you passed so they point closer to the president. Next time the walk is shorter. The version used here, **path halving**, makes each visited student point to their grandparent.

### Step by step: six students, six merges

Students 0 to 5. Start: `parent = [0,1,2,3,4,5]`, every size is 1, and there are 6 clubs. Only the sizes of presidents matter.

| Step | Call | What happens | parent after | Clubs |
| --- | --- | --- | --- | --- |
| 1 | union(0, 1) | Presidents 0 and 1, sizes tie, so 1 points to 0. Size of 0 becomes 2. | [0,0,2,3,4,5] | 5 |
| 2 | union(2, 3) | Presidents 2 and 3, tie, so 3 points to 2. Size of 2 becomes 2. | [0,0,2,2,4,5] | 4 |
| 3 | union(1, 3) | find(1) = 0, find(3) = 2. Both have size 2, so 2 points to 0. Size of 0 becomes 4. | [0,0,0,2,4,5] | 3 |
| 4 | union(4, 5) | 5 points to 4. | [0,0,0,2,4,4] | 2 |
| 5 | union(3, 1) | find(3) walks 3 to 2 to 0, and on the way rewrites 3 to point at its grandparent 0. find(1) = 0. Same president, so nothing merges and the call returns False. | [0,0,0,0,4,4] | 2 |
| 6 | union(5, 0) | find(5) = 4 (size 2), find(0) = 0 (size 4). The smaller club's president 4 points to 0. | [0,0,0,0,0,4] | 1 |

Things to notice:

1. In step 3 student 3 was two hops from the president. In step 5 the `find` shortened that to one hop, without anyone asking. That is path compression at work.
2. Step 5 returned False because 3 and 1 were already in the same club. In a graph, that edge would close a **cycle**. This is exactly how the classic "Redundant Connection" problem finds the extra edge.
3. The club count started at 6 and went down by one only on successful merges. After step 6 everyone is in one club.
4. Student 5 still points at 4, not 0. That is fine: `find(5)` goes 5 to 4 to 0 and would shorten itself the next time.

### Why both habits matter

Without either habit, merging in an unlucky order builds a long chain (0 to 1 to 2 to ... to n), so one `find` can take n steps. Union by size alone keeps trees at most about log n tall. Path compression alone also gets you to about log n on average. With both, each operation costs O(alpha(n)) on average over many calls, where alpha is the inverse Ackermann function, a number below 5 for any input you could ever store. In practice and in interviews, call it "effectively constant time".

One catch: if you need to undo merges (a "rollback" DSU), you must give up path compression, because rewritten notes are hard to restore. Union by size alone then gives O(log n).

### What you can build on top

- **Are a and b connected?** Compare `find(a)` with `find(b)`. Never compare `parent[a]` with `parent[b]` directly.
- **How many groups?** Start at n, subtract one on each successful union.
- **How big is a's group?** Read `size[find(a)]`.
- **Does this undirected edge close a cycle?** It does if both ends already share a root.
- **Minimum spanning tree (Kruskal)**: sort edges by weight and keep an edge only if `union` succeeds.
- **Grouping by shared items**: accounts that share an email, strings that are equivalent, use a dictionary instead of an array when keys are not small integers.

### How to spot it

- The problem says "connected", "same group", "merge", "friend circles", "provinces" or "equivalent".
- Connections arrive over time and questions are mixed in between.
- You need to count components or detect a cycle in an **undirected** graph.
- Connections are only added, never removed (or removals can be processed in reverse as additions).
- You do *not* need the actual path or distance between nodes; for that, use BFS or DFS instead.

## Core idea

### The problem it solves

You receive pairs like "A is connected to B" over time and are asked "are A and C connected?" or "how many groups exist?". A graph search per query costs O(V + E) each. Union-Find answers each in near-constant time, as long as you never need to **split** groups (deleting an edge is not supported; see the offline trick below).

Vocabulary:

- A **set** (or **component**) is a group of elements that are all connected. Sets are **disjoint**: every element is in exactly one.
- The **representative** (or **root**, or **leader**) is one chosen member that names the set. Two elements are in the same set exactly when `find` returns the same root.
- **Forest representation**: each set is a tree stored in a `parent` array; a root points to itself.

### Naive version and why it is slow

```
parent = [0, 1, 2, ..., n-1]     # everyone is their own root
find(x):  while parent[x] != x: x = parent[x]
union(a, b): parent[find(a)] = find(b)
```

Unioning in a bad order builds a long chain (1 -> 2 -> 3 -> ... -> n), so `find` becomes O(n). Two optimisations fix that.

### Optimisation 1: path compression

During `find(x)`, after you locate the root, point every node on the path directly at the root. Future finds on those nodes take one step. Variants:

- **Full compression**: all nodes on the path point to the root (two-pass or recursive).
- **Path halving**: every node on the path points to its grandparent as you walk (`parent[x] = parent[parent[x]]`). One pass, no recursion, nearly the same effect.
- **Path splitting**: every node points to its grandparent but you move to the old parent.

### Optimisation 2: union by rank or size

Always attach the **smaller** tree under the **larger** one so trees stay shallow.

- **Union by size**: compare the number of elements; the new root's size is the sum. Size is useful because you can also read the component size.
- **Union by rank**: **rank** is an upper bound on tree height; attach the lower rank under the higher; increase rank by one only on a tie. Rank is not decreased by path compression, which is why it is an upper bound.

Either rule alone gives O(log n) per operation. Both together give O(alpha(n)) amortised, proved by Tarjan. For interviews, say "effectively constant".

```mermaid
flowchart TD
  subgraph Before
    A1["root A, size 3"] --- A2["x"]
    A1 --- A3["y"]
    B1["root B, size 1"]
  end
  subgraph After
    R["root A, size 4"] --- X["x"]
    R --- Y["y"]
    R --- B["root B"]
  end
```

Here B (size 1) is attached under A (size 3), so the tree height does not grow.

### Typical operations built on it

- **Connected?** `find(a) == find(b)`.
- **Number of components**: start at n and subtract 1 on each successful union.
- **Component size**: maintain `size[root]`.
- **Cycle in an undirected graph**: while adding edge `(u, v)`, if `find(u) == find(v)` already, the edge closes a cycle (this is **Redundant Connection**).
- **Kruskal's MST**: sort edges by weight, take an edge if it joins two different sets ([[minimum-spanning-tree]]).
- **Grouping by equivalence**: accounts that share an email, equations `a == b`, similar strings, stones sharing a row or column.

### Variants worth knowing

| Variant | What it adds | How | Example problems |
| --- | --- | --- | --- |
| Basic DSU | Connectivity | parent array | Number of Provinces |
| DSU with size | Component size, largest group | size array | Largest Component, Max Area of Island II |
| DSU with component count | Counting groups | decrement on union | Number of Islands II (online) |
| Weighted DSU (with offsets) | Ratio or difference to the root | store `weight[x]` = value of x relative to parent; update during compression | Evaluate Division, Satisfiability of Equality Equations |
| Parity DSU | Two-colour constraints | store parity to root; odd cycle if same root and same parity | Is Graph Bipartite, Possible Bipartition |
| DSU with rollback | Undo the last union | union by size without path compression, keep a stack of changes | Offline dynamic connectivity |
| Offline deletions | Handle edge removals | process operations in reverse, turning deletions into additions | Bricks Falling When Hit |
| DSU on a hash map | Non-integer keys | dictionary parent, lazy creation | Accounts Merge, Longest Consecutive Sequence |
| Virtual node | Group many things into one | add a dummy node (for example "ground" or "border") | Surrounded Regions |

**Rollback DSU** cannot use path compression (compression is hard to undo), so it relies on union by size alone for O(log n) per operation. It is the base for offline "dynamic connectivity" with a divide-and-conquer over time.

### DSU vs graph search

| Need | Union-Find | BFS/DFS |
| --- | --- | --- |
| Edges arrive over time, many connectivity queries | Best | Recompute each time |
| Static graph, one traversal | Works, no better | Simpler |
| Need actual path between nodes | No (loses structure) | Yes |
| Need shortest path or distances | No | BFS or [[shortest-paths]] |
| Edges are removed | No (unless offline reverse trick) | Recompute |
| Cycle detection, undirected | Excellent | Fine |
| Cycle detection, directed | Wrong tool | Use [[topological-sort]] methods |

## Example

### Reusable DSU class

```python
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n
        self.components = n

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # path halving
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False                                   # already connected
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra                               # attach smaller under larger
        self.size[ra] += self.size[rb]
        self.components -= 1
        return True

    def connected(self, a, b):
        return self.find(a) == self.find(b)

d = DSU(5)
d.union(0, 1); d.union(3, 4)
print(d.connected(0, 1), d.connected(1, 3), d.components)  # True False 3
```

```ts
class DSU {
  parent: number[];
  size: number[];
  components: number;
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.size = Array(n).fill(1);
    this.components = n;
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]]; // path halving
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number): boolean {
    let ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;
    if (this.size[ra] < this.size[rb]) [ra, rb] = [rb, ra];
    this.parent[rb] = ra;
    this.size[ra] += this.size[rb];
    this.components--;
    return true;
  }
  connected(a: number, b: number): boolean {
    return this.find(a) === this.find(b);
  }
}
```

Complexity: O(n) to build, O(alpha(n)) amortised per `find` and `union`, O(n) space.

### Redundant Connection and Number of Provinces

Redundant Connection: a tree of `n` nodes got one extra edge. Return the edge that, when removed, restores a tree (the last one in the input if several qualify). The extra edge is the first one whose endpoints are already connected.

```python
def find_redundant_connection(edges):
    d = DSU(len(edges) + 1)              # nodes are labelled 1..n
    for u, v in edges:
        if not d.union(u, v):            # union failed: u and v already connected
            return [u, v]

def find_circle_num(is_connected):       # Number of Provinces, adjacency matrix
    n = len(is_connected)
    d = DSU(n)
    for i in range(n):
        for j in range(i + 1, n):
            if is_connected[i][j]:
                d.union(i, j)
    return d.components

print(find_redundant_connection([[1,2],[1,3],[2,3]]))      # [2, 3]
print(find_circle_num([[1,1,0],[1,1,0],[0,0,1]]))          # 2
```

```ts
function findRedundantConnection(edges: number[][]): number[] {
  const d = new DSU(edges.length + 1);
  for (const [u, v] of edges) if (!d.union(u, v)) return [u, v];
  return [];
}

function findCircleNum(isConnected: number[][]): number {
  const n = isConnected.length;
  const d = new DSU(n);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) if (isConnected[i][j]) d.union(i, j);
  return d.components;
}
```

Complexity: Redundant Connection O(E * alpha(V)); Provinces O(n^2 * alpha(n)) because the matrix has n^2 entries.

### Accounts Merge (DSU over strings) and Kruskal

Accounts Merge: each account is `[name, email1, email2, ...]`; two accounts belong to the same person if they share any email. Map each email to the first account index that owned it and union account indices.

```python
from collections import defaultdict

def accounts_merge(accounts):
    d = DSU(len(accounts))
    owner = {}                           # email -> account index
    for i, acc in enumerate(accounts):
        for email in acc[1:]:
            if email in owner:
                d.union(i, owner[email])
            else:
                owner[email] = i
    groups = defaultdict(list)
    for email, i in owner.items():
        groups[d.find(i)].append(email)
    return [[accounts[r][0]] + sorted(emails) for r, emails in groups.items()]

def kruskal(n, edges):                   # edges: (weight, u, v)
    d = DSU(n)
    total, used = 0, []
    for w, u, v in sorted(edges):
        if d.union(u, v):                # joins two different components
            total += w
            used.append((u, v, w))
    return (total, used) if d.components == 1 else (None, used)  # None: graph disconnected
```

```ts
function accountsMerge(accounts: string[][]): string[][] {
  const d = new DSU(accounts.length);
  const owner = new Map<string, number>();
  accounts.forEach((acc, i) => {
    for (const email of acc.slice(1)) {
      if (owner.has(email)) d.union(i, owner.get(email)!);
      else owner.set(email, i);
    }
  });
  const groups = new Map<number, string[]>();
  for (const [email, i] of owner) {
    const r = d.find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(email);
  }
  return [...groups].map(([r, emails]) => [accounts[r][0], ...emails.sort()]);
}

function kruskal(n: number, edges: [number, number, number][]): number | null {
  const d = new DSU(n);
  let total = 0;
  for (const [w, u, v] of [...edges].sort((a, b) => a[0] - b[0])) {
    if (d.union(u, v)) total += w;
  }
  return d.components === 1 ? total : null;
}
```

Complexity: Accounts Merge O(N * alpha + N log N) where N is the total number of emails (the log factor is the sort). Kruskal O(E log E) dominated by sorting.

## Pitfalls

- **Forgetting to call `find` on both inputs.** `parent[a] = b` without finding roots merges nodes, not sets, and corrupts the structure.
- **Comparing `parent[a] == parent[b]`.** That is not the root check unless fully compressed. Always compare `find(a)` and `find(b)`.
- **Using DSU where deletions occur.** DSU cannot split a set. Either process offline in reverse, use rollback DSU, or choose another approach.
- **Treating directed edges as connectivity.** DSU models undirected equivalence. For directed reachability or cycles use DFS ([[graphs-basics]], [[topological-sort]]).
- **Mistaking rank for height after compression.** Rank is only an upper bound; do not report it as depth.
- **Recursive `find` stack depth.** A recursive compressing `find` on a 10^6-node chain can overflow Python's stack. Use the iterative halving form.
- **Off-by-one labelling.** Problems with nodes labelled 1..n need an array of size n + 1 (or subtract one).
- **Counting components wrongly.** Decrement only when a union actually merges two different roots; otherwise repeated edges drive the count too low.

> **Note:** The O(alpha(n)) bound needs both optimisations. Path compression alone gives O(log n) amortised and union by size alone gives O(log n) worst case; you may be asked why you need both, and which one rollback DSU keeps.

## Revision questions

<details>
<summary>Describe Union-Find and the two optimisations that make it fast.</summary>

It keeps disjoint sets as a forest in a parent array with `find` (return the root) and `union` (link two roots). Path compression repoints nodes on a find path directly at the root. Union by rank or size attaches the smaller tree beneath the larger. Together they give O(alpha(n)) amortised per operation, effectively constant.

</details>

<details>
<summary>How do you detect a cycle in an undirected graph with Union-Find?</summary>

Process each edge: if `find(u) == find(v)` the endpoints are already connected, so adding the edge creates a cycle. Otherwise union them. This finds Redundant Connection in O(E * alpha(V)). It does not work for directed graphs.

</details>

<details>
<summary>How does Kruskal's algorithm use Union-Find?</summary>

Sort edges by weight and scan them; for each edge, if its endpoints are in different sets, take the edge and union them, otherwise skip it because it would form a cycle. Stop after V - 1 edges. Time O(E log E) for the sort, near-linear for the DSU work.

</details>

<details>
<summary>Can Union-Find handle edge deletions? What are the workarounds?</summary>

Not directly, since sets cannot be split. If all operations are known in advance, process them in reverse so deletions become unions (Bricks Falling When Hit). For general offline dynamic connectivity use a rollback DSU (union by size, no path compression, a stack of undo records) with divide and conquer over time, at O(log n) per operation.

</details>

<details>
<summary>How would you evaluate equations like a / b = 2.0 and b / c = 3.0 with DSU?</summary>

Use a weighted DSU where `weight[x]` is the ratio of x to its parent. `find` compresses the path while multiplying weights so each node stores its ratio to the root. A query `a / c` is answerable if both share a root, with value `weight[a] / weight[c]`. Alternatively model it as a weighted graph and use DFS.

</details>

<details>
<summary>When would you choose DFS or BFS over Union-Find for connectivity?</summary>

When the graph is static and you need only a single pass, when you need the path, distances or traversal order, or when the graph is directed. DSU wins when edges arrive incrementally with interleaved connectivity queries, or when the question is purely "same group or not".

</details>

## Related

- [[graphs-basics]] for BFS and DFS connected components
- [[minimum-spanning-tree]] for Kruskal in full
- [[topological-sort]] for directed cycle detection
- [[shortest-paths]] for weighted traversal problems DSU cannot solve
- [[hashing]] for DSU over string and tuple keys
- [[trees-and-traversals]] for tree structure behind the parent array
- [[dsa-interview-patterns]] for spotting connectivity problems
