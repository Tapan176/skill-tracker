---
title: "Shortest paths: Dijkstra, Bellman-Ford, Floyd-Warshall"
summary: "Single-source and all-pairs shortest paths: BFS, 0-1 BFS, Dijkstra with a heap, Bellman-Ford with negative edges and cycle detection, Floyd-Warshall, DAG relaxation and A*, with Python and TypeScript templates and a chooser table."
parent: graphs-basics
order: 10
level: advanced
tags: [dsa, graph, shortest-path, dijkstra]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://algs4.cs.princeton.edu/44sp/
  - https://leetcode.com/problems/network-delay-time/
  - https://leetcode.com/problems/cheapest-flights-within-k-stops/
  - https://en.wikipedia.org/wiki/A*_search_algorithm
---

## TL;DR

A **shortest path** problem asks for the minimum total edge weight between nodes. Pick the algorithm from the graph: BFS for unweighted edges, 0-1 BFS for weights 0 and 1, Dijkstra for non-negative weights, Bellman-Ford when negative edges exist, a topological-order sweep for DAGs, and Floyd-Warshall when you need every pair on a small graph. Dijkstra is the interview workhorse: O((V + E) log V) with a binary heap.

## Explained simply

### The problem, before any jargon

A map app needs the fastest route from your home to the airport. A network needs to know how long a signal takes to reach every machine. A game character needs the cheapest way through a maze. All of these are the same question: given places connected by roads, and a cost on each road, what is the cheapest way to get from one place to another?

The obvious approach, trying every possible route, explodes: even a small city has more routes than you could ever list. Shortest-path algorithms avoid that by keeping only the best cost found so far for each place, and improving those numbers until they cannot improve any more.

### The picture to keep in your head

Imagine planning a drive with a stack of sticky notes, one on each town.

- The towns are **nodes**, the roads are **edges**, and the minutes on each road are its **weight**. A road map with numbers on the roads is a **weighted graph**.
- The total minutes of a route is its **path weight**, the sum of its road weights.
- Each sticky note holds the best time found so far to reach that town. This is `dist[town]`. Home starts at 0; every other town starts at "infinity" (not reached yet).
- The single move behind every algorithm here is **relaxation**: looking at one road from town `u` to town `v` with weight `w` and asking "does going through `u` beat what is written on `v`'s note?" If `dist[u] + w < dist[v]`, cross out the old number, write the smaller one, and note that you came from `u` (the **parent**). Following parents backwards later gives you the route itself.
- **Dijkstra's algorithm** decides which notes to trust first: always pick the unfinished town with the smallest number. A **min-heap** (a priority queue that always hands you the smallest item) makes that pick fast.

Where the picture breaks: real roads never pay you to drive on them, but graphs can have **negative edges** (for example, a trade that earns money). Those break Dijkstra, as you will see below.

### Step by step: Dijkstra on four towns

Roads (one-way): A to B costs 4, A to C costs 1, C to B costs 2, B to D costs 1, C to D costs 5. Start at A.

1. Notes: A = 0, B = C = D = infinity. Heap: (0, A).
2. Pop (0, A). Relax A to B: 0 + 4 = 4, better than infinity, so B = 4. Relax A to C: C = 1. Heap: (1, C), (4, B).
3. Pop (1, C), the smallest. Relax C to B: 1 + 2 = 3, better than 4, so B = 3. Relax C to D: D = 6. Heap: (3, B), (4, B), (6, D).
4. Pop (3, B). Relax B to D: 3 + 1 = 4, better than 6, so D = 4. Heap: (4, B), (4, D), (6, D).
5. Pop (4, B). B's note already says 3, so this entry is out of date (a **stale** entry). Skip it.
6. Pop (4, D). D is final at 4. Pop (6, D): stale, skip. The heap is empty.

| Step | A | B | C | D |
| --- | --- | --- | --- | --- |
| Start | 0 | ∞ | ∞ | ∞ |
| After A | 0 | 4 | 1 | ∞ |
| After C | 0 | 3 | 1 | 6 |
| After B | 0 | 3 | 1 | 4 |

Final route to D: follow parents back from D to B to C to A, so A, C, B, D with cost 1 + 2 + 1 = 4. Notice the direct-looking road A to B (4) lost to the detour through C (3). Pushing a fresh entry whenever a note improves, then skipping stale ones, is called **lazy deletion**; it is how Dijkstra is written with standard library heaps.

### Why Dijkstra can trust the smallest note

When a town has the smallest number among unfinished towns, any other route to it would have to pass through some unfinished town that already costs at least as much, then add a road of zero or more. So it cannot be cheaper, and the number is final. That argument needs every road to be zero or more.

Add a road that pays you: A to B costs 1, A to C costs 4, C to B costs −5. Dijkstra finalises B at 1 first, but A, C, B actually costs 4 − 5 = **−1**. The "smallest is final" promise was false.

### When roads can be negative: Bellman-Ford

**Bellman-Ford** is humbler. It simply relaxes every road, over and over. A shortest route in a graph with V towns uses at most V − 1 roads (more would mean visiting a town twice), so V − 1 full passes are enough. With 3 towns and roads 0 to 1 (4), 1 to 2 (−2), 0 to 2 (5), it ends with distances 0, 4, 2.

If a road still improves on an extra pass, there is a **negative cycle**: a loop whose total is below zero. You could drive it forever and keep lowering the cost, so "shortest" has no answer, and Bellman-Ford reports that.

### The rest of the toolbox in one line each

- **BFS** (breadth-first search): when every road costs 1, exploring level by level reaches each town first by its shortest route.
- **0-1 BFS**: when roads cost only 0 or 1, a double-ended queue (0-cost neighbours to the front, 1-cost to the back) does Dijkstra's job without a heap.
- **DAG relaxation**: in a graph with no cycles, process towns in dependency order once; negative roads are fine.
- **Floyd-Warshall**: for every pair of towns, ask "would going via town 1 help? via town 2?" and keep the best. It costs V × V × V steps, so it suits a few hundred towns at most.
- **A\***: Dijkstra plus a guess of the remaining distance (like straight-line distance on a map), so it heads toward the goal instead of spreading in all directions.

### How to spot it

- The problem says "minimum cost", "fastest time", "fewest moves" or "cheapest route" between points.
- All edge costs are equal: reach for BFS. Costs differ but none is negative: Dijkstra. Some are negative: Bellman-Ford.
- You need answers between every pair of a small number of nodes: Floyd-Warshall.
- "At most K stops" or similar limits: run Bellman-Ford for exactly K + 1 passes.
- The "node" is really a state, like (city, stops used) or (cell, keys held): same algorithms on a bigger graph.

## Core idea

### Vocabulary

- A **weighted graph** gives every edge a number, its **weight** (cost, distance, time). The **path weight** is the sum of its edge weights.
- **Single-source shortest paths (SSSP)**: distances from one source to every node. **All-pairs shortest paths (APSP)**: distances between every pair.
- **Relaxation**: the one operation behind all of these algorithms. For edge `u -> v` with weight `w`, if `dist[u] + w < dist[v]`, set `dist[v] = dist[u] + w` and record `parent[v] = u`. Every algorithm below is a different order of doing relaxations.
- A **negative edge** has weight below zero. A **negative cycle** is a cycle whose total weight is negative; if one is reachable, "shortest" is undefined because you can loop forever and keep decreasing the cost.
- **Optimal substructure**: a subpath of a shortest path is itself a shortest path. This is why a table of `dist` values is enough and you never need to store whole paths (just parents).

### Choosing the algorithm

| Situation | Algorithm | Time | Notes |
| --- | --- | --- | --- |
| Unweighted (every edge cost 1) | BFS | O(V + E) | Level number is the distance |
| Weights only 0 or 1 | 0-1 BFS with a deque | O(V + E) | Push 0-edges to the front |
| Small integer weights up to C | Dial's buckets | O(V + E + C*V) | Rare in interviews |
| Non-negative weights | Dijkstra (binary heap) | O((V + E) log V) | Default choice |
| Dense graph, non-negative | Dijkstra with array, O(V^2) | O(V^2) | Beats heap when E is near V^2 |
| Negative edges, no negative cycle | Bellman-Ford | O(V * E) | Also detects negative cycles |
| Negative edges, sparse, speed matters | SPFA (queue Bellman-Ford) | O(V * E) worst | Fast in practice, bad worst case |
| DAG, any weights | Topological order relaxation | O(V + E) | Also gives longest path by negating |
| All pairs, V up to a few hundred | Floyd-Warshall | O(V^3) | Handles negatives, no negative cycles |
| All pairs, sparse, negatives | Johnson's algorithm | O(V E log V) | Reweight with Bellman-Ford, then Dijkstra from each node |
| Single target with a good guess | A* | depends on heuristic | Dijkstra plus a heuristic |

### BFS for unweighted graphs

If all edges cost 1, BFS visits nodes in order of increasing distance, so the first time you reach a node is the shortest way. See [[graphs-basics]] for the template. Use it for word ladders, grid mazes and "minimum number of moves" puzzles. Do not use it when edges differ in cost, even if the weights look small.

### 0-1 BFS

When every weight is 0 or 1 (for example, "free to walk through a corridor, cost 1 to break a wall"), use a **deque** (double-ended queue). When you relax an edge of weight 0, push the neighbour to the **front**; weight 1 goes to the **back**. The deque always stays sorted by distance within one unit, so you get Dijkstra's answer in O(V + E) with no heap.

### Dijkstra's algorithm

**Idea (greedy):** keep a set of nodes whose distance is final. Repeatedly take the not-yet-final node with the smallest tentative distance, finalise it, and relax its outgoing edges. A **min-heap** (priority queue, see [[heaps-priority-queues]]) finds that node quickly.

**Why it is correct:** when node `u` has the smallest tentative distance among unfinalised nodes, any other path to `u` must leave the finalised set through some node with distance at least `dist[u]`, then add a non-negative weight, so it cannot be shorter. This argument breaks the moment a negative edge exists, because a later detour could subtract cost.

**Lazy deletion.** Standard libraries have no decrease-key operation. Instead, push a new `(dist, node)` pair every time you improve a node, and when popping skip entries whose `dist` is larger than the recorded best (a **stale** entry). The heap can hold up to E entries, so the cost is O(E log E), which equals O(E log V) because E is at most V^2.

```mermaid
flowchart TD
  A["Push (0, source)"] --> B["Pop smallest (d, u)"]
  B --> C{"d > dist[u]?"}
  C -->|yes| B
  C -->|no| D["For each edge u to v with weight w"]
  D --> E{"d + w < dist[v]?"}
  E -->|yes| F["dist[v] = d + w and push (d + w, v)"]
  E -->|no| D
  F --> D
  D --> B
```

**Early exit.** If you only need one target, return as soon as you pop it: its distance is final at that moment.

**Recovering the path.** Store `parent[v] = u` whenever you relax. Walk back from the target to the source and reverse.

### Bellman-Ford

**Idea:** a shortest path in a graph with V nodes uses at most V - 1 edges (otherwise it repeats a node, which means a cycle that cannot help unless it is negative). So relax **every edge** V - 1 times. After pass `k`, every node whose shortest path has at most `k` edges is correct.

**Negative cycle detection:** run one more pass. If any edge still relaxes, a negative cycle is reachable from the source. To list the affected nodes, keep relaxing and mark everything reachable from a node that still improves.

**Early stop:** if a full pass changes nothing, you are done. This makes typical runs much faster than V * E.

**Bounded edges (Cheapest Flights Within K Stops):** because pass `k` considers paths with at most `k` edges, running exactly `K + 1` passes answers "cheapest path using at most K stops". You must relax from a copy of the previous pass's array, otherwise one pass can chain several edges. Dijkstra struggles here because the best state depends on both cost and edge count.

### SPFA

The **Shortest Path Faster Algorithm** keeps a queue of nodes whose distance changed and only relaxes their edges. It is Bellman-Ford with a worklist. Average behaviour is good, worst case is still O(V * E), and adversarial tests exist, so prefer Dijkstra when there are no negative edges.

### Floyd-Warshall

**Idea (dynamic programming):** let `d[k][i][j]` be the shortest path from `i` to `j` using only nodes `0..k-1` as intermediates. Either the path avoids `k`, or it goes `i -> k -> j`:

`d[k+1][i][j] = min(d[k][i][j], d[k][i][k] + d[k][k][j])`

The `k` dimension can be dropped in place, giving three nested loops with `k` **outermost** (the most common bug is putting it inside). A negative number on the diagonal `d[i][i] < 0` after the run means node `i` lies on a negative cycle. Time O(V^3), space O(V^2). Also used for **transitive closure** (replace min and plus with OR and AND) and for finding the graph's diameter.

### Shortest paths on a DAG

In a **directed acyclic graph**, process nodes in topological order (see [[topological-sort]]) and relax each node's outgoing edges once. Because all predecessors of a node are processed before it, its distance is final when reached. This is O(V + E), handles negative weights, and works for **longest path** too (negate weights, or use max). It is the base of critical-path analysis in project scheduling.

### A* search

**A\*** is Dijkstra with a **heuristic** `h(n)`: an estimate of the remaining cost to the goal. The heap orders by `g(n) + h(n)` where `g` is the cost so far. If `h` is **admissible** (never overestimates) the result is optimal; if it is also **consistent** (`h(u) <= w(u,v) + h(v)`) you can finalise a node the first time you pop it. Manhattan distance on a 4-direction grid and straight-line distance on a map are classic heuristics. `h = 0` gives Dijkstra back. Interviews rarely require it, but you should be able to explain it.

### Other variants worth knowing

- **Bidirectional search**: run BFS or Dijkstra from both ends and stop when they meet; cuts the explored area dramatically on large graphs.
- **Multi-source Dijkstra**: push every source with distance 0 initially (for example, "distance to the nearest hospital").
- **State-space Dijkstra**: the node is a tuple like `(position, keys_held)` or `(city, stops_used)`. Same algorithm, bigger graph.
- **Minimax path (bottleneck)**: minimise the maximum edge on the path. Use Dijkstra with `max(d, w)` instead of `d + w` (Path With Minimum Effort), or a minimum spanning tree ([[minimum-spanning-tree]]).
- **Counting shortest paths**: when relaxing, if `new == dist[v]` add `ways[u]` to `ways[v]`.
- **Product or probability paths**: for "maximum probability" use a max-heap with multiplication (all factors in 0..1), or take `-log` and run ordinary Dijkstra.

## Example

### Dijkstra template (Network Delay Time)

Given directed weighted edges `times[i] = [u, v, w]` and a source `k`, return the time for a signal to reach all `n` nodes, or -1 if impossible.

```python
import heapq
from collections import defaultdict

def network_delay_time(times, n, k):
    graph = defaultdict(list)
    for u, v, w in times:
        graph[u].append((v, w))

    dist = {k: 0}
    heap = [(0, k)]                      # (distance so far, node)
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist.get(u, float("inf")):
            continue                     # stale entry: a shorter one was processed
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd             # relax
                heapq.heappush(heap, (nd, v))

    return max(dist.values()) if len(dist) == n else -1

print(network_delay_time([[2,1,1],[2,3,1],[3,4,1]], 4, 2))  # 2
```

Complexity: O((V + E) log V) time, O(V + E) space.

```ts
// TypeScript has no built-in heap. Minimal binary min-heap of [dist, node].
class MinHeap {
  private a: [number, number][] = [];
  get size() { return this.a.length; }
  push(x: [number, number]) {
    const a = this.a; a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        let s = i; const l = 2 * i + 1, r = l + 1;
        if (l < a.length && a[l][0] < a[s][0]) s = l;
        if (r < a.length && a[r][0] < a[s][0]) s = r;
        if (s === i) break;
        [a[s], a[i]] = [a[i], a[s]]; i = s;
      }
    }
    return top;
  }
}

function networkDelayTime(times: number[][], n: number, k: number): number {
  const graph = new Map<number, [number, number][]>();
  for (const [u, v, w] of times) {
    if (!graph.has(u)) graph.set(u, []);
    graph.get(u)!.push([v, w]);
  }
  const dist = new Map<number, number>([[k, 0]]);
  const heap = new MinHeap();
  heap.push([0, k]);
  while (heap.size) {
    const [d, u] = heap.pop();
    if (d > (dist.get(u) ?? Infinity)) continue; // stale
    for (const [v, w] of graph.get(u) ?? []) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        heap.push([nd, v]);
      }
    }
  }
  return dist.size === n ? Math.max(...dist.values()) : -1;
}
```

### Bellman-Ford with negative cycle detection and the K-stops variant

```python
def bellman_ford(n, edges, src):
    """edges: list of (u, v, w). Returns (dist, has_negative_cycle)."""
    INF = float("inf")
    dist = [INF] * n
    dist[src] = 0
    for _ in range(n - 1):
        changed = False
        for u, v, w in edges:
            if dist[u] != INF and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                changed = True
        if not changed:
            break                        # early stop
    for u, v, w in edges:                # V-th pass: any improvement means a negative cycle
        if dist[u] != INF and dist[u] + w < dist[v]:
            return dist, True
    return dist, False

def cheapest_within_k_stops(n, flights, src, dst, k):
    INF = float("inf")
    dist = [INF] * n
    dist[src] = 0
    for _ in range(k + 1):               # at most k+1 edges
        nxt = dist[:]                    # copy so one pass adds at most one edge
        for u, v, w in flights:
            if dist[u] != INF and dist[u] + w < nxt[v]:
                nxt[v] = dist[u] + w
        dist = nxt
    return -1 if dist[dst] == INF else dist[dst]

print(bellman_ford(3, [(0,1,4),(1,2,-2),(0,2,5)], 0))  # ([0, 4, 2], False)
```

```ts
function bellmanFord(n: number, edges: [number, number, number][], src: number): [number[], boolean] {
  const dist = Array(n).fill(Infinity);
  dist[src] = 0;
  for (let i = 0; i < n - 1; i++) {
    let changed = false;
    for (const [u, v, w] of edges) {
      if (dist[u] !== Infinity && dist[u] + w < dist[v]) { dist[v] = dist[u] + w; changed = true; }
    }
    if (!changed) break;
  }
  for (const [u, v, w] of edges) {
    if (dist[u] !== Infinity && dist[u] + w < dist[v]) return [dist, true];
  }
  return [dist, false];
}

function cheapestWithinKStops(n: number, flights: number[][], src: number, dst: number, k: number): number {
  let dist = Array(n).fill(Infinity);
  dist[src] = 0;
  for (let i = 0; i <= k; i++) {
    const nxt = dist.slice();            // previous pass is read-only
    for (const [u, v, w] of flights) {
      if (dist[u] !== Infinity && dist[u] + w < nxt[v]) nxt[v] = dist[u] + w;
    }
    dist = nxt;
  }
  return dist[dst] === Infinity ? -1 : dist[dst];
}
```

Complexity: O(V * E) time, O(V) space. The K-stops version is O(K * E).

### Floyd-Warshall and 0-1 BFS

```python
from collections import deque

def floyd_warshall(n, edges):
    INF = float("inf")
    d = [[INF] * n for _ in range(n)]
    for i in range(n):
        d[i][i] = 0
    for u, v, w in edges:
        d[u][v] = min(d[u][v], w)
    for k in range(n):                   # k MUST be the outer loop
        for i in range(n):
            for j in range(n):
                if d[i][k] + d[k][j] < d[i][j]:
                    d[i][j] = d[i][k] + d[k][j]
    return d                             # d[i][i] < 0 means a negative cycle through i

def zero_one_bfs(graph, src, n):
    """graph[u] = list of (v, w) with w in {0, 1}."""
    dist = [float("inf")] * n
    dist[src] = 0
    dq = deque([src])
    while dq:
        u = dq.popleft()
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                (dq.appendleft if w == 0 else dq.append)(v)
    return dist
```

```ts
function floydWarshall(n: number, edges: [number, number, number][]): number[][] {
  const d = Array.from({ length: n }, (_, i) => Array(n).fill(Infinity).map((x, j) => (i === j ? 0 : x)));
  for (const [u, v, w] of edges) d[u][v] = Math.min(d[u][v], w);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  return d;
}
```

Complexity: Floyd-Warshall O(V^3) time, O(V^2) space. 0-1 BFS O(V + E) time, O(V) space. In TypeScript, a deque is usually a plain array with an index or a small linked structure, since `shift` on arrays is O(n) in worst case.

## Pitfalls

- **Dijkstra with negative edges.** It silently returns wrong answers instead of failing. If any weight can be negative, use Bellman-Ford, or reweight (Johnson). Zero-weight edges are fine.
- **Forgetting the stale check.** Without `if d > dist[u]: continue` the algorithm is still correct but can re-expand nodes many times and degrade toward O(V * E).
- **Marking visited on push instead of on pop.** In BFS that is fine; in Dijkstra it finalises a node before its shortest distance is known. Finalise on pop.
- **Floyd-Warshall loop order.** `k` must be outermost. Putting it innermost looks plausible and gives wrong answers.
- **Overflow of INF.** In languages with fixed-width integers, `INF + w` can wrap. Use a large sentinel such as 10^18 or check `dist[u] != INF` before adding (Python and JavaScript floats handle `Infinity` safely).
- **Bellman-Ford K-stops without a copy.** Relaxing in place lets one pass use several edges, so you return paths with more than K stops.
- **Undirected graphs with negative edges.** One negative undirected edge is a negative cycle (go back and forth). Bellman-Ford will flag it.
- **Using the wrong algorithm for the question.** Fewest edges is BFS, not Dijkstra; most reliable path (multiply probabilities) is a max-heap variant; a bottleneck path is a minimax variant.

> **Note:** Dijkstra has no cheap `decrease-key` in Python's `heapq` or JavaScript, so the "push duplicates and skip stale ones" form is the standard interview answer. With a Fibonacci heap the bound is O(E + V log V), but its constants make it rare in practice.

## Revision questions

<details>
<summary>Why does Dijkstra fail with negative edges, and what do you use instead?</summary>

Dijkstra finalises the smallest tentative node because any other route to it must add only non-negative weights. A negative edge can make a longer-looking route shorter later, so finalised distances can be wrong. Use Bellman-Ford (O(V * E)), or on a DAG a topological-order sweep (O(V + E)). Johnson's algorithm reweights edges to be non-negative using Bellman-Ford potentials so Dijkstra can then be used for all pairs.

</details>

<details>
<summary>What is the complexity of Dijkstra with a binary heap, and when is an array better?</summary>

O((V + E) log V) with a binary heap and lazy deletion. With a plain array for finding the minimum it is O(V^2), which is better for dense graphs where E is close to V^2, because it avoids the log factor on every edge.

</details>

<details>
<summary>How does Bellman-Ford detect a negative cycle?</summary>

A simple shortest path has at most V - 1 edges, so V - 1 rounds of relaxing all edges suffice. If a further round (the V-th) can still improve any distance, there is a cycle with negative total weight reachable from the source.

</details>

<details>
<summary>Find the cheapest price from src to dst with at most K stops. Why not plain Dijkstra?</summary>

The best state depends on both cost and number of edges used, so the cheapest path to a node may use too many stops and block a costlier but shorter one. Either run Bellman-Ford for K + 1 rounds with a copied array, or run Dijkstra or BFS over states `(node, stops)`. Complexity O(K * E) for Bellman-Ford.

</details>

<details>
<summary>When would you use 0-1 BFS, and how does it work?</summary>

When every edge weight is 0 or 1, for example a grid where moving through open cells is free and breaking a wall costs 1. Use a deque: relaxing a 0-weight edge pushes the neighbour to the front, a 1-weight edge pushes to the back. It computes Dijkstra's result in O(V + E).

</details>

<details>
<summary>All pairs shortest paths on a 400-node graph with some negative edges: what do you choose?</summary>

Floyd-Warshall: O(V^3) = 64 million basic steps, simple, handles negative edges. Check the diagonal for negatives to detect negative cycles. For a large sparse graph use Johnson's algorithm: one Bellman-Ford then V Dijkstra runs.

</details>

## Related

- [[graphs-basics]] for BFS, DFS and graph representations
- [[heaps-priority-queues]] for the heap behind Dijkstra
- [[topological-sort]] for DAG shortest and longest paths
- [[minimum-spanning-tree]] for bottleneck paths and the difference from shortest paths
- [[union-find]] for connectivity questions that need no weights
- [[dynamic-programming]] for the DP view of Floyd-Warshall and Bellman-Ford
- [[dsa-interview-patterns]] for recognising shortest-path problems in interviews
