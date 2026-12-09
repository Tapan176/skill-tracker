---
title: "Minimum spanning trees"
summary: "Spanning trees of weighted undirected graphs: cut and cycle properties, Kruskal with Union-Find, Prim with a heap, Boruvka, uniqueness, maximum and bottleneck variants, Min Cost to Connect All Points, and applications, in Python and TypeScript."
parent: graphs-basics
order: 40
level: advanced
tags: [dsa, graph, mst, kruskal, prim]
updated: 2026-12-08
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://algs4.cs.princeton.edu/43mst/
  - https://leetcode.com/problems/min-cost-to-connect-all-points/
  - https://leetcode.com/problems/find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree/
  - https://en.wikipedia.org/wiki/Minimum_spanning_tree
---

## TL;DR

A **spanning tree** of a connected undirected graph is a subset of edges that connects all V nodes with no cycle, so it has exactly V - 1 edges. A **minimum spanning tree (MST)** is one with the smallest total weight. **Kruskal** sorts edges and adds each one that does not make a cycle (using Union-Find), O(E log E). **Prim** grows one tree outward from a start node using a heap, O(E log V). Both are greedy and correct because of the **cut property**.

## Core idea

### Definitions

- A **tree** is a connected graph with no cycles. With V nodes it has exactly V - 1 edges, and adding any edge creates exactly one cycle.
- A **spanning tree** uses all nodes of the graph. A connected graph can have many; a disconnected graph has none, only a **spanning forest** (one tree per component).
- An **MST** minimises the sum of edge weights. If all weights are distinct the MST is **unique**. With ties there can be several, but all have the same total weight.
- A **cut** splits the nodes into two non-empty groups. A **crossing edge** has one end on each side.

Do not confuse the MST with a shortest path tree. The MST minimises total weight of the whole network; a shortest path tree from a source minimises each node's distance to the source. They can differ ([[shortest-paths]]).

```mermaid
flowchart LR
  A((A)) ---|"1"| B((B))
  A ---|"4"| C((C))
  B ---|"2"| C
  B ---|"5"| D((D))
  C ---|"3"| D
```

MST of this graph: edges A-B (1), B-C (2), C-D (3), total 6. The edges A-C (4) and B-D (5) would each close a cycle with cheaper edges.

### Why greedy works: two properties

- **Cut property**: for any cut, the lightest crossing edge belongs to some MST (to every MST if it is the unique lightest). So whenever you can pick the cheapest edge leaving a growing region, it is safe.
- **Cycle property**: in any cycle, the heaviest edge (if unique) is in no MST. So you can safely discard it.

Kruskal applies the cycle property (skip edges that close a cycle); Prim applies the cut property (the cut is "inside the tree versus outside").

### Kruskal's algorithm

1. Sort all edges by weight ascending.
2. Scan the edges. For each, if its endpoints are in different components, take the edge and union the components; otherwise skip it.
3. Stop when V - 1 edges are chosen. If fewer, the graph is disconnected.

The component check uses **Union-Find** ([[union-find]]). Time O(E log E) for sorting (equal to O(E log V)), space O(V + E). Kruskal works directly on an edge list, handles disconnected graphs (gives a forest) and is the simplest to code. It is best on **sparse** graphs.

### Prim's algorithm

1. Start with any node in the tree.
2. Repeatedly add the cheapest edge connecting a tree node to a non-tree node.
3. A min-heap of candidate edges `(weight, node)` finds that edge quickly. Skip a popped entry if its node is already in the tree.

Time O(E log V) with a binary heap; with an adjacency matrix and an array scan it is O(V^2), which is better on **dense** graphs. Prim needs an adjacency structure and, as written, builds only the component of the start node.

Prim looks like Dijkstra, but with one change: Dijkstra keys a node by its total distance from the source (`dist[u] + w`), while Prim keys it by the single edge weight `w` that connects it to the tree.

### Borůvka's algorithm

In each round, every component picks its cheapest outgoing edge; all those edges are added and components merge. The number of components at least halves each round, so there are O(log V) rounds, each O(E): total O(E log V). It is naturally **parallel** and is the basis of many distributed and GPU implementations. Needs a consistent tie-break (for example, by edge index) to avoid creating cycles when weights tie.

### Reverse-delete

Sort edges in descending order and delete each edge if the graph stays connected. Correct (cycle property) but slow, so it is mostly of theoretical interest.

### Choosing between them

| Algorithm | Strategy | Time | Best for | Data structure |
| --- | --- | --- | --- | --- |
| Kruskal | Global: cheapest edge that makes no cycle | O(E log E) | Sparse graphs, edge lists, disconnected graphs, offline | Sort plus Union-Find |
| Prim (binary heap) | Local: grow one tree | O(E log V) | General connected graphs, adjacency lists | Min-heap |
| Prim (array scan) | Local, no heap | O(V^2) | Dense graphs, implicit complete graphs | Arrays |
| Prim (Fibonacci heap) | Local | O(E + V log V) | Theory; rarely used | Fibonacci heap |
| Borůvka | Each component picks an edge | O(E log V) | Parallel and distributed | Union-Find or labels |
| Reverse-delete | Remove heaviest non-bridge | Slow without a dynamic connectivity structure | Theory | Dynamic connectivity |

Faster randomised and near-linear algorithms exist (Karger-Klein-Tarjan expected O(E); Chazelle's O(E alpha(E))) but they are not interview material.

### Variants and related questions

- **Maximum spanning tree**: negate the weights, or sort descending in Kruskal.
- **Bottleneck spanning tree**: minimise the largest edge. Every MST is also a minimum bottleneck spanning tree. The **minimax path** between two nodes is the maximum edge on their path in the MST.
- **Second-best MST**: for each non-tree edge, add it and remove the heaviest edge on the cycle it forms; take the best result. Needs max-edge-on-path queries.
- **Critical and pseudo-critical edges**: an edge is **critical** if removing it raises the MST weight (or disconnects), **pseudo-critical** if it can appear in some MST but not all. Test by forcing an edge in and forbidding it, comparing MST totals.
- **Is this edge in some MST?** Edge `(u, v, w)` is in some MST iff no path from `u` to `v` uses only edges strictly lighter than `w`.
- **Minimum spanning forest**: run Kruskal on a disconnected graph.
- **Steiner tree** (connect only a subset of terminals): NP-hard, unlike MST.
- **Directed MST** (minimum arborescence): needs the Chu-Liu/Edmonds algorithm; ordinary Kruskal and Prim do not apply to directed graphs.
- **Implicit graphs**: Min Cost to Connect All Points has V points and V^2 / 2 possible edges; use Prim O(V^2) without building edges.
- **Adding a new edge to a known MST**: add it, find the cycle it creates, and remove the heaviest edge on that cycle.

### Applications

- Network design: cheapest cabling, pipelines or roads connecting sites.
- **Single-linkage clustering**: run Kruskal and stop at k components; the skipped heaviest edges separate the clusters.
- Approximation algorithm for the metric travelling salesman problem (2-approximation by MST plus tree walk).
- Image segmentation, maze generation (randomised Kruskal or Prim), and circuit layout.

## Explained simply

You must connect several villages with roads at the lowest total cost, and every village must be reachable from every other. Kruskal's way: list all possible roads from cheapest to most expensive, and build each one unless the two villages are already linked by existing roads (a second road would be wasted). Keep going until everyone is connected.

Prim's way: pick a village and call it "the network". Look at all roads from the network to outside villages, build the cheapest one, and the new village joins the network. Repeat. Both give the same total cost because at any moment the cheapest road that links two currently separate groups is always worth building.

## Example

### Kruskal (edge list, Union-Find)

```python
def kruskal_mst(n, edges):
    """edges: list of (w, u, v) for an undirected graph with nodes 0..n-1.
    Returns (total_weight, chosen_edges) or (None, ...) if disconnected."""
    parent = list(range(n))
    size = [1] * n

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]    # path halving
            x = parent[x]
        return x

    total, chosen = 0, []
    for w, u, v in sorted(edges):
        ru, rv = find(u), find(v)
        if ru == rv:
            continue                          # would form a cycle
        if size[ru] < size[rv]:
            ru, rv = rv, ru
        parent[rv] = ru
        size[ru] += size[rv]
        total += w
        chosen.append((u, v, w))
        if len(chosen) == n - 1:
            break
    return (total, chosen) if len(chosen) == n - 1 else (None, chosen)

edges = [(1,0,1), (4,0,2), (2,1,2), (5,1,3), (3,2,3)]
print(kruskal_mst(4, edges))   # (6, [(0, 1, 1), (1, 2, 2), (2, 3, 3)])
```

```ts
function kruskalMst(n: number, edges: [number, number, number][]): number | null {
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = Array(n).fill(1);
  const find = (x: number): number => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  let total = 0, count = 0;
  for (const [w, u, v] of [...edges].sort((a, b) => a[0] - b[0])) {
    let ru = find(u), rv = find(v);
    if (ru === rv) continue;
    if (size[ru] < size[rv]) [ru, rv] = [rv, ru];
    parent[rv] = ru; size[ru] += size[rv];
    total += w;
    if (++count === n - 1) break;
  }
  return count === n - 1 ? total : null;
}
```

Complexity: O(E log E) time (sort), O(V + E) space.

### Prim with a heap (adjacency list)

```python
import heapq

def prim_mst(n, adj):
    """adj[u] = list of (v, w). Returns total weight of the MST of the component containing 0."""
    in_tree = [False] * n
    heap = [(0, 0)]                           # (edge weight connecting to tree, node)
    total, taken = 0, 0
    while heap and taken < n:
        w, u = heapq.heappop(heap)
        if in_tree[u]:
            continue                          # stale: u already joined via a cheaper edge
        in_tree[u] = True
        total += w
        taken += 1
        for v, wv in adj[u]:
            if not in_tree[v]:
                heapq.heappush(heap, (wv, v))
    return total if taken == n else None      # None if the graph is disconnected

adj = [[(1,1),(2,4)], [(0,1),(2,2),(3,5)], [(0,4),(1,2),(3,3)], [(1,5),(2,3)]]
print(prim_mst(4, adj))   # 6
```

```ts
// Reuses a MinHeap of [weight, node] tuples (see the shortest-paths topic for an implementation).
function primMst(n: number, adj: [number, number][][], heap: { push(x: [number, number]): void; pop(): [number, number]; size: number }): number | null {
  const inTree = Array(n).fill(false);
  heap.push([0, 0]);
  let total = 0, taken = 0;
  while (heap.size > 0 && taken < n) {
    const [w, u] = heap.pop();
    if (inTree[u]) continue;
    inTree[u] = true; total += w; taken++;
    for (const [v, wv] of adj[u]) if (!inTree[v]) heap.push([wv, v]);
  }
  return taken === n ? total : null;
}
```

Complexity: O(E log V) time, O(V + E) space.

### Min Cost to Connect All Points (implicit complete graph)

Given `points[i] = [x, y]`, the cost between two points is Manhattan distance. There are V(V - 1) / 2 edges, so build none and use the O(V^2) array form of Prim.

```python
def min_cost_connect_points(points):
    n = len(points)
    INF = float("inf")
    best = [INF] * n                          # cheapest edge from the tree to each node
    best[0] = 0
    used = [False] * n
    total = 0
    for _ in range(n):
        u = -1
        for i in range(n):                    # pick the unused node with the smallest key
            if not used[i] and (u == -1 or best[i] < best[u]):
                u = i
        used[u] = True
        total += best[u]
        for v in range(n):
            if not used[v]:
                d = abs(points[u][0] - points[v][0]) + abs(points[u][1] - points[v][1])
                if d < best[v]:
                    best[v] = d
    return total

print(min_cost_connect_points([[0,0],[2,2],[3,10],[5,2],[7,0]]))  # 20
```

```ts
function minCostConnectPoints(points: number[][]): number {
  const n = points.length;
  const best = Array(n).fill(Infinity);
  best[0] = 0;
  const used = Array(n).fill(false);
  let total = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!used[i] && (u === -1 || best[i] < best[u])) u = i;
    used[u] = true;
    total += best[u];
    for (let v = 0; v < n; v++) {
      if (used[v]) continue;
      const d = Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1]);
      if (d < best[v]) best[v] = d;
    }
  }
  return total;
}
```

Complexity: O(V^2) time, O(V) space. A Kruskal solution would need O(V^2 log V) for sorting all pairs, so Prim wins here.

## Pitfalls

- **Applying MST to a directed graph.** Kruskal and Prim are for undirected graphs. A directed minimum arborescence needs Chu-Liu/Edmonds.
- **Forgetting the graph might be disconnected.** Check for V - 1 edges (Kruskal) or `taken == n` (Prim); otherwise you silently return the weight of a forest or one component.
- **Mixing up Prim and Dijkstra keys.** Pushing `dist[u] + w` into a Prim heap computes a shortest-path tree, not an MST.
- **Assuming the MST is unique.** With equal weights several MSTs exist. Only the total is guaranteed; if a problem asks for a specific tree it will state a tie-break.
- **Building all edges for a huge implicit graph.** For V = 1000 points that is half a million edges per query; use O(V^2) Prim without storing edges.
- **Claiming an MST gives shortest paths.** The path between two nodes inside the MST is not necessarily the shortest path in the graph.
- **Skipping the early exit.** Kruskal can stop at V - 1 edges; sorting is still the cost but the scan ends early.
- **Negative weights worry.** MST algorithms handle negative weights fine, because only the ordering of edges matters (unlike Dijkstra).

> **Note:** Kruskal's inner loop is Union-Find, so the complexity statement is "O(E log E) for sorting plus O(E alpha(V)) for unions". Sorting dominates; with already sorted or integer-bounded weights (counting sort) Kruskal becomes nearly linear.

## Revision questions

<details>
<summary>State the cut property and explain how it proves Prim's algorithm correct.</summary>

For any cut of the nodes, the minimum-weight crossing edge belongs to some MST (all MSTs if it is the unique minimum). Prim keeps a tree and considers the cut between tree nodes and the rest; the edge it adds is the lightest crossing edge, so by the cut property it is safe to include, and by induction the final tree is an MST.

</details>

<details>
<summary>Compare Kruskal and Prim. When would you pick each?</summary>

Kruskal sorts edges and uses Union-Find, O(E log E); simple on edge lists, works on disconnected graphs, good for sparse graphs. Prim grows one tree with a heap, O(E log V), or O(V^2) with arrays; better for dense graphs and implicit graphs where building the edge list is expensive.

</details>

<details>
<summary>How is Prim's algorithm different from Dijkstra's?</summary>

Both use a heap and relax neighbours. Dijkstra's key is the total path cost `dist[u] + w`; Prim's key is only the connecting edge weight `w`. Dijkstra builds a shortest path tree from a source and requires non-negative weights; Prim builds an MST and tolerates negative weights.

</details>

<details>
<summary>How many edges does a spanning tree have, and how do you detect that the graph is disconnected?</summary>

V - 1. If Kruskal ends with fewer than V - 1 chosen edges, or Prim's heap empties before all nodes are in the tree, the graph is disconnected and only a spanning forest exists.

</details>

<details>
<summary>How would you find the minimum bottleneck path between two nodes?</summary>

Build an MST; the minimum bottleneck path between any two nodes is the path in the MST, and its bottleneck is the maximum edge on it. Alternatively run Dijkstra with `max(d, w)` instead of `d + w`, or union edges by increasing weight with Union-Find until the two nodes connect.

</details>

<details>
<summary>An MST is built. A new edge is added to the graph. How do you update it efficiently?</summary>

Add the edge to the MST, which creates exactly one cycle. Remove the heaviest edge on that cycle (possibly the new edge itself). Finding the heaviest edge on a tree path takes O(V) with DFS, so the update is O(V) instead of recomputing from scratch.

</details>

## Related

- [[union-find]] for the data structure inside Kruskal
- [[shortest-paths]] for how Prim differs from Dijkstra and when paths are needed
- [[graphs-basics]] for graph representations used by Prim
- [[heaps-priority-queues]] for the heap in Prim
- [[greedy-algorithms]] for the exchange argument behind MST
- [[sorting-algorithms]] for the sort that dominates Kruskal
- [[dsa-interview-patterns]] for spotting MST-shaped problems
