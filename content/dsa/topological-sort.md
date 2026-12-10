---
title: "Topological sort and cycle detection"
summary: "Ordering a directed acyclic graph so dependencies come first: Kahn's BFS algorithm, DFS with three colours, cycle detection in directed and undirected graphs, course schedule, build order, alien dictionary and DAG dynamic programming, in Python and TypeScript."
parent: graphs-basics
order: 20
level: intermediate
tags: [dsa, graph, topological-sort, cycle-detection]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://algs4.cs.princeton.edu/42digraph/
  - https://leetcode.com/problems/course-schedule-ii/
  - https://leetcode.com/problems/alien-dictionary/
  - https://en.wikipedia.org/wiki/Topological_sorting
---

## TL;DR

A **topological order** lists the nodes of a directed graph so that every edge `u -> v` has `u` before `v`. It exists if and only if the graph has no directed cycle (it is a **DAG**, directed acyclic graph). Two standard algorithms: **Kahn's** (repeatedly remove nodes with in-degree 0, BFS style) and **DFS** (reverse the finishing order). Both run in O(V + E) and both detect cycles for free.

## Explained simply

### The problem, before any jargon

Lots of jobs come as a pile of tasks where some must happen before others. You cannot take Machine learning before Calculus. A build tool cannot compile a file before the files it imports. A spreadsheet cannot recalculate a total before the cells it adds up. Each rule on its own is simple ("A before B"), but with dozens of rules it is easy to pick an order that breaks one of them, and sometimes the rules contradict each other ("A before B" and "B before A"), so no valid order exists at all.

You want a mechanical procedure that either produces an order that respects every rule, or tells you clearly that the rules go round in a circle. That procedure is **topological sort**.

### The picture to keep in your head

Picture a wall of sticky notes, one per task, with arrows drawn between them.

- Each note is a **node**. An arrow from note A to note B means "A must come before B". That arrow is a **directed edge**, and the whole wall is a **directed graph**.
- The number of arrows pointing **into** a note is its **in-degree**: how many things it is still waiting for. A note with in-degree 0 is free to do right now; it is called a **source**.
- A set of arrows that leads you back to where you started (A to B to C to A) is a **cycle**. A wall with no cycles is a **DAG** (directed acyclic graph). A valid order exists exactly when the wall is a DAG.
- A **topological order** is any lineup of all the notes where every arrow points forward, from earlier to later. Most walls allow several valid lineups; which one you get depends on how you break ties.

The simplest way to find one, called **Kahn's algorithm**: take any note nothing is waiting on, do it, peel it off the wall along with its outgoing arrows, and repeat. Peeling a note may drop some neighbours to in-degree 0, which makes them free in turn.

### Step by step: five courses with Kahn's algorithm

The courses and their rules:

- Algebra before Calculus, Algebra before Statistics.
- Calculus before Machine learning, Statistics before Machine learning, Programming before Machine learning.

So there are 5 nodes and 5 edges. Count the arrows pointing into each course: Algebra 0, Programming 0, Calculus 1, Statistics 1, Machine learning 3.

Keep a **queue** (a first-in, first-out waiting line) of courses whose in-degree is 0. It starts as [Algebra, Programming].

| Step | Take from queue | Result so far | In-degree changes | Queue after |
| --- | --- | --- | --- | --- |
| 1 | Algebra | Algebra | Calculus 1 to 0, Statistics 1 to 0 (both join) | [Programming, Calculus, Statistics] |
| 2 | Programming | + Programming | ML 3 to 2 | [Calculus, Statistics] |
| 3 | Calculus | + Calculus | ML 2 to 1 | [Statistics] |
| 4 | Statistics | + Statistics | ML 1 to 0 (joins) | [ML] |
| 5 | ML | + ML | none | [] |

Final order: Algebra, Programming, Calculus, Statistics, Machine learning. Check every rule: each arrow points from an earlier course to a later one. The result holds all 5 courses, so there was no cycle.

**Now break it.** Three tasks: X needs Y, Y needs Z, Z needs X. Every task has in-degree 1, so the queue starts empty and the result ends with 0 of 3 tasks. Whenever the result is shorter than the number of nodes, the leftovers are stuck on (or behind) a cycle. Cycle detection comes free.

### The other method: depth-first search and finishing times

The second standard approach uses **depth-first search (DFS)**: from a node, follow one arrow as far as it goes before backing up. The trick is to note the moment each node **finishes**, meaning everything reachable from it has been explored. Then reverse the list of finishes.

On the same courses, starting at Algebra:

1. Enter Algebra, follow an arrow to Calculus, then to ML. ML has no outgoing arrows, so it finishes first. Finished: [ML].
2. Back at Calculus, nothing else to explore: finished [ML, Calculus].
3. Back at Algebra, follow the other arrow to Statistics. Its only arrow leads to ML, already done. Finished [ML, Calculus, Statistics].
4. Algebra has nothing left: finished [ML, Calculus, Statistics, Algebra].
5. Programming has not been visited. Its arrow leads to ML, already done. Finished [ML, Calculus, Statistics, Algebra, Programming].

Reverse it: Programming, Algebra, Statistics, Calculus, ML. A different order from Kahn's, and also valid. It works because a node can only finish after everything it points to has finished, so after reversal it comes first.

To catch cycles, DFS gives each node one of three **colours**: **white** (not visited), **grey** (entered but not finished, so it is on the current path) and **black** (finished). Following an arrow into a grey node means you have walked in a circle back onto your own path: a **back edge**, which proves a cycle. Reaching a black node is harmless; it just means two paths share a destination. A single "visited" flag cannot tell those two cases apart, which is the classic bug.

### Which one to use

- Both visit every node and every edge once, so both cost **O(V + E)** time, where V is the number of nodes and E the number of edges.
- Kahn's is a plain loop, so it cannot overflow the call stack on a very deep graph, and it naturally works in "waves": everything in the queue at the same moment could be done in parallel, which answers "minimum number of semesters" questions.
- Swap Kahn's queue for a min-heap and you get the alphabetically or numerically smallest valid order.
- DFS makes it easy to report the actual cycle (follow the path back from the grey node), and it is the basis of algorithms for **strongly connected components**: groups of nodes that can all reach each other.

### When you will meet this

- Package managers and build systems (make, Bazel) deciding install or compile order, and reporting "circular dependency" errors.
- Database migrations, task schedulers and spreadsheet recalculation.
- Interview problems phrased as courses with prerequisites, tasks with dependencies, or an "alien dictionary" where you derive letter order from sorted words.
- Dynamic programming on a DAG (longest path, number of paths): process nodes in topological order so each node's inputs are already final.

## Core idea

### The problem

You have tasks with dependencies: "course B needs course A", "file X must compile before file Y". Model tasks as nodes and each dependency as a directed edge `A -> B` ("A must come first"). A topological order is a valid schedule. If the dependencies loop (A needs B, B needs A) no schedule exists.

Vocabulary:

- **In-degree** of a node: number of edges pointing into it (number of unmet prerequisites). **Out-degree**: edges leaving it.
- **Source**: a node with in-degree 0 (no prerequisites). **Sink**: out-degree 0.
- **DAG**: a directed graph with no directed cycle.
- A DAG usually has **many** valid orders. Which one you get depends on tie-breaking.

```mermaid
flowchart LR
  A["Algebra"] --> C["Calculus"]
  A --> S["Statistics"]
  C --> M["Machine learning"]
  S --> M
  P["Programming"] --> M
```

Valid orders include `Algebra, Programming, Calculus, Statistics, Machine learning` and `Programming, Algebra, Statistics, Calculus, Machine learning`.

### Kahn's algorithm (BFS on in-degrees)

1. Compute the in-degree of every node.
2. Put all nodes with in-degree 0 into a queue.
3. Pop a node, append it to the result, and for each outgoing edge decrement the neighbour's in-degree; if it becomes 0, push it.
4. If the result holds fewer than V nodes, the leftover nodes sit on or behind a cycle: **a cycle exists**.

Intuition: you are "taking" every course whose prerequisites are all done, then unlocking the courses that depended on it. The queue is the set of currently takeable courses.

Variants by the container you use:

- **Queue (FIFO)**: processes in "waves"; counting waves gives the **longest chain / minimum number of semesters** (Parallel Courses).
- **Min-heap**: returns the **lexicographically smallest** order (Course Schedule variants, "smallest task id first").
- **Stack (LIFO)**: still valid, just a different order.
- **Uniqueness check**: the order is unique only if the queue never holds more than one node at a time (Sequence Reconstruction).

### DFS-based topological sort and three colours

Run DFS; when a node **finishes** (all descendants explored), push it on a list. The reverse of that list is a topological order. Why: if `u -> v`, then `v` always finishes before `u` finishes (in a DAG), so `u` appears earlier after reversal.

To detect cycles in a **directed** graph use three states per node, usually called **colours**:

| Colour | Meaning | State name |
| --- | --- | --- |
| White (0) | Not visited yet | unvisited |
| Grey (1) | On the current recursion stack | visiting |
| Black (2) | Fully processed | done |

If DFS follows an edge to a **grey** node, it found a **back edge**, which closes a cycle. Reaching a black node is fine (it is just a shared descendant). A common bug is using a single `visited` boolean: that wrongly reports a cycle on a diamond (A -> B, A -> C, B -> D, C -> D) because D is reached twice via different paths.

```mermaid
stateDiagram-v2
  [*] --> White
  White --> Grey: "enter node"
  Grey --> Black: "all neighbours done"
  Grey --> Grey: "edge to grey = cycle"
  Black --> [*]
```

### Kahn vs DFS

| Aspect | Kahn (BFS) | DFS finishing order |
| --- | --- | --- |
| Time and space | O(V + E), O(V) | O(V + E), O(V) plus recursion depth |
| Cycle detection | Result shorter than V | Back edge to a grey node |
| Recursion depth risk | None (iterative) | Deep graphs can overflow the stack |
| Gives levels or waves | Yes, naturally | No |
| Lexicographically smallest order | Yes, with a heap | Awkward |
| Finds the actual cycle | Needs extra work | Easy: follow the parent chain from the grey node |
| Extra uses | Parallel scheduling | Strongly connected components (Tarjan, Kosaraju) |

### Cycle detection in every graph type

| Graph | Method | Time | Notes |
| --- | --- | --- | --- |
| Directed | Three-colour DFS, or Kahn (leftover nodes) | O(V + E) | Back edge to grey node |
| Undirected | DFS tracking parent, or Union-Find ([[union-find]]) | O(V + E) or near-linear | An edge to a visited node that is not the parent is a cycle; Union-Find: edge whose ends are already connected |
| Undirected, via leaves | Peel degree-1 nodes; a tree peels completely | O(V + E) | Leftover nodes sit on cycles |
| Functional graph (each node has one outgoing edge) | Floyd tortoise-and-hare, or visited-with-stamp | O(V) | Linked-list cycle, Find the Duplicate Number, Happy Number |
| Multigraph | Count parallel edges too | O(V + E) | Two edges between the same pair form a cycle in an undirected multigraph |

For undirected graphs, the three-colour trick is not what you want: every edge is bidirectional, so you must ignore the edge back to the immediate parent. Union-Find is often shorter to write.

### Strongly connected components in one paragraph

When a directed graph *has* cycles, the nodes that can all reach each other form a **strongly connected component (SCC)**. Collapsing each SCC to a single node always gives a DAG (the **condensation**), which you can then topologically sort. **Tarjan's** algorithm (one DFS with low-link values) and **Kosaraju's** (two DFS passes, second on the reversed graph) find SCCs in O(V + E). Tarjan emits components in reverse topological order of the condensation.

### Uses of a topological order

- **Dependency resolution**: package managers, build systems (make, Bazel), task schedulers, spreadsheets recalculating formulas.
- **DP over a DAG**: process nodes in topological order so each node's inputs are final. Longest path in a DAG, number of paths, shortest path with negative weights ([[shortest-paths]]).
- **Compilation and linking order**, database migration ordering, import cycle detection.
- **Derived constraints**: Alien Dictionary builds edges from adjacent words, then sorts letters.

## Example

### Course Schedule I and II with Kahn's algorithm

`numCourses` courses labelled `0..n-1`, `prerequisites[i] = [a, b]` means take `b` before `a`. Return a valid order, or an empty list if impossible.

```python
from collections import deque

def find_order(num_courses, prerequisites):
    adj = [[] for _ in range(num_courses)]
    indeg = [0] * num_courses
    for a, b in prerequisites:           # edge b -> a
        adj[b].append(a)
        indeg[a] += 1

    q = deque(i for i in range(num_courses) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)

    return order if len(order) == num_courses else []   # fewer means a cycle

def can_finish(num_courses, prerequisites):
    return len(find_order(num_courses, prerequisites)) == num_courses

print(find_order(4, [[1,0],[2,0],[3,1],[3,2]]))  # [0, 1, 2, 3]
print(find_order(2, [[1,0],[0,1]]))              # []
```

```ts
function findOrder(numCourses: number, prerequisites: number[][]): number[] {
  const adj: number[][] = Array.from({ length: numCourses }, () => []);
  const indeg = Array(numCourses).fill(0);
  for (const [a, b] of prerequisites) {  // edge b -> a
    adj[b].push(a);
    indeg[a]++;
  }
  const queue: number[] = [];
  for (let i = 0; i < numCourses; i++) if (indeg[i] === 0) queue.push(i);
  const order: number[] = [];
  for (let head = 0; head < queue.length; head++) { // index pointer avoids O(n) shift
    const u = queue[head];
    order.push(u);
    for (const v of adj[u]) if (--indeg[v] === 0) queue.push(v);
  }
  return order.length === numCourses ? order : [];
}
```

Complexity: O(V + E) time, O(V + E) space.

### DFS with three colours (cycle detection and order)

```python
def topo_dfs(n, edges):
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)

    WHITE, GREY, BLACK = 0, 1, 2
    color = [WHITE] * n
    post = []

    def dfs(u):
        color[u] = GREY
        for v in adj[u]:
            if color[v] == GREY:
                return False             # back edge: cycle
            if color[v] == WHITE and not dfs(v):
                return False
        color[u] = BLACK
        post.append(u)                   # finished: all descendants already in post
        return True

    for s in range(n):
        if color[s] == WHITE and not dfs(s):
            return None                  # cycle
    return post[::-1]

print(topo_dfs(4, [(0,1),(0,2),(1,3),(2,3)]))  # [0, 2, 1, 3]
```

```ts
function topoDfs(n: number, edges: [number, number][]): number[] | null {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) adj[u].push(v);
  const color = Array(n).fill(0); // 0 white, 1 grey, 2 black
  const post: number[] = [];
  const dfs = (u: number): boolean => {
    color[u] = 1;
    for (const v of adj[u]) {
      if (color[v] === 1) return false;
      if (color[v] === 0 && !dfs(v)) return false;
    }
    color[u] = 2;
    post.push(u);
    return true;
  };
  for (let s = 0; s < n; s++) if (color[s] === 0 && !dfs(s)) return null;
  return post.reverse();
}
```

Complexity: O(V + E) time, O(V) space for colours plus recursion depth up to V. In Python, raise the recursion limit or use an explicit stack for graphs deeper than about 1000 nodes.

### Alien Dictionary (build edges, then sort)

Given words sorted in an unknown alphabet, recover a letter order. Compare each adjacent pair of words; at the first differing position `a != b` add edge `a -> b`. If a longer word comes before its own prefix (`["abc","ab"]`), the input is invalid. Then run Kahn over the letters that appear.

```python
from collections import defaultdict, deque

def alien_order(words):
    adj = defaultdict(set)
    indeg = {c: 0 for w in words for c in w}
    for w1, w2 in zip(words, words[1:]):
        if len(w1) > len(w2) and w1.startswith(w2):
            return ""                    # invalid: prefix must come first
        for a, b in zip(w1, w2):
            if a != b:
                if b not in adj[a]:      # avoid counting a duplicate edge twice
                    adj[a].add(b)
                    indeg[b] += 1
                break
    q = deque(c for c in indeg if indeg[c] == 0)
    out = []
    while q:
        c = q.popleft()
        out.append(c)
        for nb in adj[c]:
            indeg[nb] -= 1
            if indeg[nb] == 0:
                q.append(nb)
    return "".join(out) if len(out) == len(indeg) else ""

print(alien_order(["wrt", "wrf", "er", "ett", "rftt"]))  # "wertf"
```

```ts
function alienOrder(words: string[]): string {
  const adj = new Map<string, Set<string>>();
  const indeg = new Map<string, number>();
  for (const w of words) for (const c of w) { indeg.set(c, 0); adj.set(c, new Set()); }
  for (let i = 0; i + 1 < words.length; i++) {
    const [w1, w2] = [words[i], words[i + 1]];
    if (w1.length > w2.length && w1.startsWith(w2)) return "";
    for (let j = 0; j < Math.min(w1.length, w2.length); j++) {
      if (w1[j] !== w2[j]) {
        if (!adj.get(w1[j])!.has(w2[j])) {
          adj.get(w1[j])!.add(w2[j]);
          indeg.set(w2[j], indeg.get(w2[j])! + 1);
        }
        break;
      }
    }
  }
  const queue = [...indeg.keys()].filter((c) => indeg.get(c) === 0);
  let out = "";
  for (let h = 0; h < queue.length; h++) {
    const c = queue[h];
    out += c;
    for (const nb of adj.get(c)!) {
      indeg.set(nb, indeg.get(nb)! - 1);
      if (indeg.get(nb) === 0) queue.push(nb);
    }
  }
  return out.length === indeg.size ? out : "";
}
```

Complexity: O(total characters + alphabet edges), so O(C) where C is the total length of all words, plus up to 26 * 26 edges. Any order is accepted when several are valid.

## Pitfalls

- **Edge direction mix-ups.** "Take `b` before `a`" is edge `b -> a`. Draw one tiny example first; reversing edges gives the reverse order and flips in-degrees.
- **One `visited` boolean for directed cycle detection.** It flags diamonds as cycles. You need grey (on stack) versus black (finished), or a separate recursion-stack set.
- **Undirected cycle check treating the parent as a cycle.** Every undirected edge shows up twice; skip the parent (by id, not by value, if there are parallel edges).
- **Not seeding all components.** Run the outer loop over every node. A graph can be disconnected, and Kahn's seed step handles that automatically but DFS needs the loop.
- **Duplicate edges inflating in-degree.** Alien Dictionary compares many adjacent pairs and can add the same edge twice; either dedupe with a set or make sure in-degree is counted per added edge only.
- **Forgetting letters or nodes with no edges.** Initialise in-degree for every node that appears, not just those in an edge, or isolated nodes vanish from the output.
- **Recursion depth.** DFS on a 100,000-node chain overflows Python's default stack and can overflow JavaScript's. Prefer Kahn or an explicit stack.
- **Assuming the order is unique.** Interview prompts say "any valid order" unless they specify smallest or unique; read that line.

> **Note:** "Cycle" means something different per graph type. In a directed graph a back edge to an ancestor (grey) is a cycle; in an undirected graph any non-parent visited neighbour is. Always say which graph type you are in before coding.

## Revision questions

<details>
<summary>Explain Kahn's algorithm and how it detects a cycle.</summary>

Compute in-degrees, queue every node with in-degree 0, repeatedly pop a node, output it and decrement its neighbours, queuing any that reach 0. If the output has fewer than V nodes, the remaining nodes each still have a prerequisite among themselves or behind a cycle, so a cycle exists. O(V + E).

</details>

<details>
<summary>Why does reversing DFS post-order give a topological order?</summary>

In a DAG, for an edge `u -> v`, DFS finishes `v` before it finishes `u` (either `v` was explored from `u`, or it was already finished). So `u` has a later finish time, and reversing the post-order puts `u` before `v`. If `v` were still on the stack when `u` looks at it, that would be a back edge, meaning a cycle.

</details>

<details>
<summary>How do you detect a cycle in a directed graph with DFS, and why do you need three states?</summary>

Mark nodes unvisited, in-progress (on the recursion stack) or done. An edge into an in-progress node is a back edge and means a cycle. Reaching a done node is harmless. With only two states a diamond shaped graph (A to B and C, both to D) is wrongly reported as cyclic.

</details>

<details>
<summary>How would you get the lexicographically smallest topological order? The minimum number of semesters?</summary>

Smallest order: Kahn with a min-heap in place of the queue (O((V + E) log V)). Minimum semesters: Kahn processed in levels; each wave is one semester and the number of waves is the longest path length in nodes. If a cycle exists the answer is -1.

</details>

<details>
<summary>How do you detect a cycle in an undirected graph?</summary>

DFS or BFS while remembering the parent: if you meet a visited node that is not the parent, there is a cycle. Or union the endpoints of each edge in Union-Find: if they already share a root, that edge closes a cycle. Or repeatedly strip degree-1 nodes; whatever remains lies on a cycle.

</details>

<details>
<summary>Can a graph with cycles still be processed in a dependency order?</summary>

Not as individual nodes. But you can compute strongly connected components (Tarjan or Kosaraju, O(V + E)), contract each to one node, and the resulting condensation is always a DAG that can be topologically sorted. Build systems use this to report "these modules depend on each other" as a group.

</details>

## Related

- [[graphs-basics]] for BFS, DFS and representations
- [[shortest-paths]] for shortest and longest paths on a DAG
- [[union-find]] for undirected cycle detection
- [[heaps-priority-queues]] for the lexicographically smallest variant
- [[recursion-and-backtracking]] for the recursion mechanics behind DFS
- [[dynamic-programming]] for DP over DAG states
- [[dsa-interview-patterns]] for recognising dependency problems
