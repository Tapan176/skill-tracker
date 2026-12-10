---
title: "Graphs: representation, BFS and DFS"
summary: "Graph types and representations (adjacency list, matrix, edge list), BFS and DFS recursive and iterative, unweighted shortest path, connected components, grid graphs, multi-source BFS and bipartite checks, in Python and TypeScript."
parent: null
order: 130
level: intermediate
tags: [dsa, graph, bfs, dfs]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://algs4.cs.princeton.edu/40graphs/
  - https://leetcode.com/problems/number-of-islands/
  - https://leetcode.com/problems/rotting-oranges/
  - https://en.wikipedia.org/wiki/Breadth-first_search
  - https://en.wikipedia.org/wiki/Depth-first_search
---

## TL;DR

A **graph** is a set of **vertices** (nodes) connected by **edges**. Store it as an **adjacency list** (the default; O(V + E) space) or an **adjacency matrix** (O(V^2), fast edge lookup for dense graphs). **BFS** (breadth-first search) explores level by level with a queue and finds shortest paths in unweighted graphs; **DFS** (depth-first search) dives deep with recursion or a stack and powers components, cycle detection, topological sort and backtracking. Both run in O(V + E).

## Explained simply

### The problem, before any jargon

Lots of questions are really about **things and the connections between them**. Who is a friend of a friend? What is the fewest number of flights from Lisbon to Tokyo? Which course must I take before which? How many separate islands are on this map? Can this puzzle be solved in five moves?

Lists and tables are bad at this, because the interesting part is not any single item but how the items link up. A **graph** is the data structure for "items plus links". Once a problem is phrased as a graph, two simple, general ways of walking through it, **BFS** and **DFS**, solve a surprising number of problems with the same short code.

### The picture to keep in your head

Picture a city map.

- Each **intersection** is a **vertex** (also called a **node**).
- Each **street** joining two intersections is an **edge**. Intersections joined by a street are **neighbours** (or **adjacent**).
- Two-way streets make an **undirected** graph. One-way streets make a **directed** graph. If streets have lengths or tolls, the graph is **weighted**; if every street counts as "one block", it is **unweighted**.
- A route along streets is a **path**. A route that comes back to where it started is a **cycle**.
- If some neighbourhoods have no streets to the rest of the city, the city is split into **connected components**: groups where everyone can reach everyone else.

How do you write the map down? The usual way is an **adjacency list**: for each intersection, a list of the intersections one street away, like a street directory. It takes space proportional to the number of vertices plus edges, written **O(V + E)**. The alternative is an **adjacency matrix**: a big V by V grid with a tick wherever a street exists. Checking one pair is instant, but it needs V × V cells even when most streets do not exist, so it suits only small or very dense graphs.

Now two ways to explore the city from a starting intersection:

- **Breadth-first search (BFS)** is like sending out messengers in waves. Wave 1 goes to every intersection one block away. Wave 2 goes to everything one block further, and so on, like ripples on a pond. You keep a **queue** (first in, first out) of intersections waiting for their turn. Because the waves go out in order of distance, the first time a messenger reaches an intersection, it has taken the fewest possible blocks. That is why BFS finds **shortest paths in unweighted graphs**.
- **Depth-first search (DFS)** is one explorer with a ball of thread in a maze. They take a street and keep going as far as possible; at a dead end they follow the thread back to the last junction with an untried street (**backtracking**). The "thread" is a **stack** (last in, first out), either an explicit one or the function call stack when DFS is written with recursion.

Both explorers chalk a mark on each intersection they reach (the **visited** set), so they never go round in circles.

### Step by step: BFS on a five-intersection map

Streets (all two-way): 0-1, 0-2, 1-3, 2-3, 3-4. The adjacency list is:

| Vertex | Neighbours |
| --- | --- |
| 0 | 1, 2 |
| 1 | 0, 3 |
| 2 | 0, 3 |
| 3 | 1, 2, 4 |
| 4 | 3 |

Start BFS at 0. `dist` holds the number of blocks from 0, with -1 meaning "not reached yet".

| Step | Take from queue | New neighbours found (dist) | Queue after | dist for 0..4 |
| --- | --- | --- | --- | --- |
| start | none | 0 (0) | [0] | 0, -1, -1, -1, -1 |
| 1 | 0 | 1 (1), 2 (1) | [1, 2] | 0, 1, 1, -1, -1 |
| 2 | 1 | 3 (2); 0 already marked | [2, 3] | 0, 1, 1, 2, -1 |
| 3 | 2 | none; 0 and 3 already marked | [3] | 0, 1, 1, 2, -1 |
| 4 | 3 | 4 (3); 1 and 2 already marked | [4] | 0, 1, 1, 2, 3 |
| 5 | 4 | none | [] | 0, 1, 1, 2, 3 |

Final distances: `[0, 1, 1, 2, 3]`. Notice step 3: vertex 3 was already marked when it was found from 1, so going through 2 did not queue it twice. That is why you mark a vertex as visited **when you put it in the queue**, not when you take it out.

### Step by step: DFS on the same map

Recursive DFS from 0, always trying neighbours in list order:

1. Visit **0**. First neighbour is 1, not visited: go there.
2. Visit **1**. Neighbour 0 is visited; neighbour 3 is not: go there.
3. Visit **3**. Neighbour 1 is visited; neighbour 2 is not: go there.
4. Visit **2**. Neighbours 0 and 3 are both visited. Dead end: back up to 3.
5. At 3, the next untried neighbour is 4: go there.
6. Visit **4**. Its only neighbour, 3, is visited. Back up to 3, then 1, then 0; nothing left untried. Done.

Visit order: `[0, 1, 3, 2, 4]`. DFS reached 2 by the long way round (three blocks), even though it is one block from 0. That is why DFS does not give shortest paths. What it does well is explore everything reachable, which is all you need for counting components, detecting cycles and ordering dependencies.

Both searches touch each vertex once and look along each street a constant number of times, so both run in **O(V + E)** time.

### Grids are graphs in disguise

A grid, such as a map of land `1` and water `0`, is a graph you never write down: each cell is a vertex and its up, down, left and right cells are its neighbours. "Count the islands" means "count connected components of land": scan every cell, and each time you hit unvisited land, add one and run a DFS or BFS that marks the whole island. "How many minutes until every orange is rotten?" is **multi-source BFS**: put every rotten orange in the queue at time 0 and let the waves spread together.

### Choosing between them

- Need the fewest steps or moves, with every step costing the same? **BFS**.
- Need to visit everything, find groups, detect a cycle, or try all possibilities with undo? **DFS** (recursion is shortest to write; switch to an explicit stack when paths can be thousands deep).
- Streets have different lengths? Neither: BFS counts streets, not distance. Use Dijkstra's algorithm, covered in [[shortest-paths]].

### How to spot it

- The input is `n` plus a list of pairs `edges = [[a, b], ...]`: build an adjacency list first.
- Words like "connected", "reachable", "network", "friends", "prerequisites", "islands", "regions".
- "Minimum number of moves/steps/transformations": BFS over states, even if no graph is mentioned.
- A grid with walls and open cells, or any 2D map.
- "Can these be split into two groups so no link stays within a group?": a two-colouring (bipartite) check with BFS.

## Core idea

### Vocabulary and kinds of graphs

A graph G = (V, E) has **vertices** V and **edges** E. Two vertices joined by an edge are **adjacent** or **neighbours**. The **degree** of a vertex is the number of edges touching it (for directed graphs, **in-degree** and **out-degree**). A **path** is a sequence of vertices where consecutive ones are adjacent; a **cycle** is a path that returns to its start.

Graphs come in many kinds. Interview problems hinge on identifying which kind you have.

| Kind | Meaning | Example | Typical algorithms |
| --- | --- | --- | --- |
| **Undirected** | Edges have no direction (u-v equals v-u) | Friendships, road between two towns | BFS, DFS, union-find, MST |
| **Directed** (digraph) | Edges go one way (u to v) | Follows on social media, web links, prerequisites | DFS, topological sort, SCC |
| **Weighted** | Each edge has a cost | Road lengths, latencies | Dijkstra, Bellman-Ford, MST |
| **Unweighted** | All edges equal cost (cost 1) | Moves in a puzzle | BFS |
| **Cyclic / acyclic** | Contains a cycle or not | A **DAG** (directed acyclic graph) is a dependency graph | Topological sort needs a DAG |
| **Connected / disconnected** | Every pair reachable, or not | Network split into islands | Connected components |
| **Strongly connected** (directed) | Every vertex reaches every other | Mutually reachable web pages | Tarjan, Kosaraju |
| **Tree** | Connected and acyclic, V - 1 edges | File system | Tree algorithms |
| **Bipartite** | Vertices split into two sets, edges only across | Students and courses | 2-colouring via BFS or DFS |
| **Complete** | Every pair adjacent, V(V-1)/2 edges | Small clique | Dense algorithms (Floyd-Warshall) |
| **Sparse / dense** | E much smaller than V^2, or close to it | Road networks are sparse | Choose list vs matrix |
| **Multigraph / self-loop** | Parallel edges or edges from a vertex to itself | Flights between two cities | Handle duplicates explicitly |
| **Grid graph** | Cells are vertices, 4 or 8 neighbours | Maze, image | BFS and DFS on a matrix |
| **Implicit graph** | Vertices generated on demand | Word ladder, puzzle states | BFS over states |

### Representations

There are three standard ways to store a graph in memory.

**1. Adjacency list.** For each vertex keep a list of its neighbours (and weights). In Python a `dict[int, list[int]]` or `list[list[int]]`; in TypeScript a `number[][]` or `Map<number, number[]>`.

- Space O(V + E). Iterating neighbours of u costs O(deg u). Checking "is there an edge u-v" costs O(deg u) (or O(1) with a set).
- The default choice: most real graphs are sparse.

**2. Adjacency matrix.** A V x V table where `m[u][v]` is 1 (or the weight) if an edge exists.

- Space O(V^2). Edge lookup O(1). Iterating neighbours O(V).
- Good when the graph is dense, V is small (a few hundred), or you need quick edge queries and Floyd-Warshall.

**3. Edge list.** A plain list of `(u, v, w)` triples.

- Space O(E). Perfect for **Kruskal's** algorithm (sort edges), **Bellman-Ford** (relax all edges V - 1 times) and union-find. Poor for neighbour lookup.

**4. Others worth knowing.** An **incidence matrix** (vertices by edges) appears in theory; **compressed sparse row (CSR)** packs adjacency lists into two flat arrays for speed in large-graph libraries; an **implicit graph** is never stored: you compute neighbours with a function (word ladder, sliding puzzle, chess knight moves).

| Operation | Adjacency list | Adjacency matrix | Edge list |
| --- | --- | --- | --- |
| Space | O(V + E) | O(V^2) | O(E) |
| Add edge | O(1) | O(1) | O(1) |
| Has edge u-v | O(deg u) | O(1) | O(E) |
| Iterate neighbours of u | O(deg u) | O(V) | O(E) |
| Iterate all edges | O(V + E) | O(V^2) | O(E) |

For undirected graphs, add each edge in both directions in a list or matrix. For input given as `n` and `edges = [[a, b], ...]`, build the list first; the vertices are usually numbered 0 to n - 1.

### Breadth-first search (BFS)

**BFS** visits vertices in order of their distance (number of edges) from the start. It uses a **queue** (FIFO). Steps:

1. Put the start in the queue and mark it **visited**.
2. Pop a vertex u. For each neighbour v not yet visited, mark it visited and push it.
3. Repeat until the queue is empty.

Mark vertices visited **when you push them**, not when you pop them; otherwise the same vertex can be queued many times.

Properties:

- Time O(V + E); space O(V) for the queue and visited set.
- In an **unweighted** graph, the first time BFS reaches a vertex is along a shortest path. Record `dist[v] = dist[u] + 1`, or process the queue **level by level** so the loop count equals the distance.
- **Why it works:** the queue holds vertices in non-decreasing distance; all distance d vertices are processed before any distance d + 1 vertex.

```mermaid
flowchart LR
  A((A)) --- B((B))
  A --- C((C))
  B --- D((D))
  C --- D
  D --- E((E))
```

BFS from A visits A, then B and C (distance 1), then D (2), then E (3). DFS from A (going to B first) visits A, B, D, C, E depending on neighbour order.

### Depth-first search (DFS)

**DFS** follows one path as far as possible, then **backtracks**. Implement with recursion (the call stack is the stack) or an explicit **stack**.

- Time O(V + E); space O(V) for the visited set plus the recursion depth, up to O(V) in a path-like graph.
- In deep graphs recursion can overflow: Python's default limit is about 1000 frames and JavaScript engines allow roughly ten thousand frames. Use an explicit stack for graphs with more than a few thousand sequential vertices.
- DFS records **discovery** and **finish** times, which give edge classification (tree, back, forward, cross edges). A **back edge** (to an ancestor still in progress) means a cycle in a directed graph. See [[topological-sort]].

What DFS is good for: connected components, cycle detection, topological ordering, path existence, **bridges and articulation points** (Tarjan), strongly connected components, and any problem where you explore all possibilities (backtracking).

### BFS vs DFS

| Aspect | BFS | DFS |
| --- | --- | --- |
| Data structure | Queue | Stack or recursion |
| Order | Level by level | Deep first |
| Shortest path (unweighted) | Yes | No |
| Memory | Up to the widest level (can be O(V)) | Up to the deepest path (can be O(V)) |
| Detect cycle | Possible (track parent) | Natural (colouring) |
| Topological sort | Kahn's (BFS-style) | Reverse post-order |
| Best when | Target is near the start; shortest moves | Explore all, structure, backtracking |

### Connected components

An undirected graph's **connected components** are its maximal groups of mutually reachable vertices. Loop over all vertices; whenever you find one that is not visited, start a BFS or DFS from it, count one component and mark everything it reaches. Time O(V + E). For a dynamic graph where edges arrive over time, [[union-find]] is more convenient.

### Grids as graphs

A matrix is an implicit graph: each cell is a vertex, adjacent cells (up, down, left, right, sometimes the diagonals) are neighbours. You never build the adjacency list. Use a direction array `DIRS = [(1,0),(-1,0),(0,1),(0,-1)]` and bounds checks.

- **Number of Islands** (LeetCode 200): count connected components of `'1'` cells.
- **Max area of island**, **flood fill**, **surrounded regions**, **pacific atlantic water flow** (run DFS or BFS from the borders inward).
- **Shortest path in binary matrix**: BFS from the start; the level equals the distance.
- **Multi-source BFS** (Rotting Oranges, 01 Matrix, Walls and Gates): push all sources into the queue at distance 0, then run BFS once. Every cell gets its distance to the nearest source in O(rows * cols).

A trick: instead of a `visited` array you can mutate the grid (`'1'` to `'0'`) when you are allowed to modify the input. State the trade-off aloud.

### Other BFS/DFS applications

- **Bipartite check (2-colouring).** Colour a start vertex 0, colour all neighbours 1, their neighbours 0, and so on. If an edge joins two vertices of the same colour, the graph is not bipartite. Equivalent: the graph has no odd-length cycle. Run per component.
- **Cycle detection in an undirected graph.** In DFS, meeting a visited vertex that is not the parent means a cycle. In a directed graph you need three colours (white, grey, black); a grey neighbour means a cycle.
- **Clone graph** (LeetCode 133): map old node to new node while traversing.
- **Path reconstruction.** Store `parent[v] = u` when you discover v, then walk back from the target.
- **Word ladder**: implicit graph where words differing by one letter are adjacent; BFS gives the shortest transformation.
- **Bidirectional BFS.** Run BFS from both start and goal, always expanding the smaller frontier. For branching factor b and distance d it explores about 2 * b^(d/2) vertices instead of b^d.
- **0-1 BFS** and **Dijkstra**: when edges have weights, BFS no longer gives shortest paths. See [[shortest-paths]].
- **Iterative deepening DFS**: DFS with a depth limit that grows; uses BFS-like optimality with DFS memory.

## Example

### Building a graph and running BFS and DFS

```python
from collections import deque, defaultdict

def build_graph(n: int, edges: list[list[int]], directed: bool = False) -> list[list[int]]:
    adj = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
        if not directed:
            adj[v].append(u)
    return adj

def bfs_distances(adj: list[list[int]], start: int) -> list[int]:
    dist = [-1] * len(adj)          # -1 means unreachable
    dist[start] = 0
    q = deque([start])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if dist[v] == -1:       # first visit is the shortest in an unweighted graph
                dist[v] = dist[u] + 1
                q.append(v)
    return dist

def dfs_recursive(adj: list[list[int]], start: int) -> list[int]:
    seen, order = set(), []
    def go(u: int) -> None:
        seen.add(u)
        order.append(u)
        for v in adj[u]:
            if v not in seen:
                go(v)
    go(start)
    return order

def dfs_iterative(adj: list[list[int]], start: int) -> list[int]:
    seen, order, stack = set(), [], [start]
    while stack:
        u = stack.pop()
        if u in seen:
            continue
        seen.add(u)
        order.append(u)
        for v in reversed(adj[u]):  # reversed so the first neighbour is explored first
            if v not in seen:
                stack.append(v)
    return order

adj = build_graph(5, [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]])
print(bfs_distances(adj, 0))   # [0, 1, 1, 2, 3]
print(dfs_recursive(adj, 0))   # [0, 1, 3, 2, 4]
print(dfs_iterative(adj, 0))   # [0, 1, 3, 2, 4]
```

```ts
function buildGraph(n: number, edges: number[][], directed = false): number[][] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    if (!directed) adj[v].push(u);
  }
  return adj;
}

function bfsDistances(adj: number[][], start: number): number[] {
  const dist = new Array<number>(adj.length).fill(-1);
  dist[start] = 0;
  // Array + head index: avoids O(n) shift() cost
  const q: number[] = [start];
  for (let head = 0; head < q.length; head++) {
    const u = q[head];
    for (const v of adj[u]) {
      if (dist[v] === -1) {
        dist[v] = dist[u] + 1;
        q.push(v);
      }
    }
  }
  return dist;
}

function dfsIterative(adj: number[][], start: number): number[] {
  const seen = new Set<number>();
  const order: number[] = [];
  const stack = [start];
  while (stack.length) {
    const u = stack.pop()!;
    if (seen.has(u)) continue;
    seen.add(u);
    order.push(u);
    for (let i = adj[u].length - 1; i >= 0; i--) {
      if (!seen.has(adj[u][i])) stack.push(adj[u][i]);
    }
  }
  return order;
}
```

Complexity: O(V + E) time and O(V) extra space for each traversal.

### Number of Islands (grid DFS) and Rotting Oranges (multi-source BFS)

```python
def num_islands(grid: list[list[str]]) -> int:
    rows, cols = len(grid), len(grid[0])
    count = 0

    def sink(r: int, c: int) -> None:
        # iterative DFS to avoid recursion limits on large grids
        stack = [(r, c)]
        grid[r][c] = "0"
        while stack:
            x, y = stack.pop()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < rows and 0 <= ny < cols and grid[nx][ny] == "1":
                    grid[nx][ny] = "0"   # mark visited when pushing
                    stack.append((nx, ny))

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                count += 1
                sink(r, c)
    return count

def oranges_rotting(grid: list[list[int]]) -> int:
    rows, cols = len(grid), len(grid[0])
    q, fresh = deque(), 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 2:
                q.append((r, c))      # every rotten orange is a source at time 0
            elif grid[r][c] == 1:
                fresh += 1
    minutes = 0
    while q and fresh:
        for _ in range(len(q)):       # one full level = one minute
            r, c = q.popleft()
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    q.append((nr, nc))
        minutes += 1
    return minutes if fresh == 0 else -1

print(num_islands([list("11000"), list("11000"), list("00100"), list("00011")]))  # 3
print(oranges_rotting([[2, 1, 1], [1, 1, 0], [0, 1, 1]]))                          # 4
```

```ts
function numIslands(grid: string[][]): number {
  const rows = grid.length, cols = grid[0].length;
  let count = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== "1") continue;
      count++;
      grid[r][c] = "0";
      const stack: [number, number][] = [[r, c]];
      while (stack.length) {
        const [x, y] = stack.pop()!;
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < rows && ny >= 0 && ny < cols && grid[nx][ny] === "1") {
            grid[nx][ny] = "0";
            stack.push([nx, ny]);
          }
        }
      }
    }
  }
  return count;
}
```

Complexity: both are O(rows * cols) time. Space is O(rows * cols) in the worst case for the stack or queue.

### Bipartite check

```python
def is_bipartite(adj: list[list[int]]) -> bool:
    color = [-1] * len(adj)
    for s in range(len(adj)):          # handle disconnected graphs
        if color[s] != -1:
            continue
        color[s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for v in adj[u]:
                if color[v] == -1:
                    color[v] = 1 - color[u]
                    q.append(v)
                elif color[v] == color[u]:
                    return False       # odd cycle found
    return True

print(is_bipartite(build_graph(4, [[0, 1], [1, 2], [2, 3], [3, 0]])))  # True (even cycle)
print(is_bipartite(build_graph(3, [[0, 1], [1, 2], [2, 0]])))          # False (triangle)
```

```ts
function isBipartite(adj: number[][]): boolean {
  const color = new Array<number>(adj.length).fill(-1);
  for (let s = 0; s < adj.length; s++) {
    if (color[s] !== -1) continue;
    color[s] = 0;
    const q = [s];
    for (let h = 0; h < q.length; h++) {
      const u = q[h];
      for (const v of adj[u]) {
        if (color[v] === -1) { color[v] = 1 - color[u]; q.push(v); }
        else if (color[v] === color[u]) return false;
      }
    }
  }
  return true;
}
```

Complexity: O(V + E) time, O(V) space.

## Pitfalls

- **Marking visited on pop instead of on push (BFS).** The same vertex enters the queue many times; runtime and memory blow up and distances may be wrong.
- **Forgetting disconnected graphs.** Running one BFS from vertex 0 misses other components. Loop over all vertices.
- **Undirected edges stored once.** If the input is undirected you must add both directions, otherwise traversal misses half the graph.
- **Revisiting the parent in undirected cycle detection.** The edge back to the parent is not a cycle; track the parent (or the edge id for multigraphs).
- **Recursion depth.** A grid with 10^6 cells can overflow the stack in DFS. Use an iterative stack, or in Python raise the limit carefully and consider threading.
- **Using `list.pop(0)` in Python or `shift()` in JavaScript as a queue.** Both are O(n); use `collections.deque` or an array plus a head index.
- **BFS for weighted shortest paths.** It counts edges, not total weight. Use [[shortest-paths]] (Dijkstra) instead; with weights 0 and 1 use 0-1 BFS.
- **Mutating the input grid** without telling the interviewer, or when the caller still needs the grid. Copy or restore if needed.
- **Choosing a matrix for a sparse graph.** 10^5 vertices in a matrix needs 10^10 cells.

> **Note:** For grid problems always write the neighbour loop and bounds check once, carefully; most grid bugs are off-by-one or swapped row/column indices. Visiting order and diagonal moves (8 directions) change the answer only where the problem says so.

## Revision questions

<details>
<summary>When would you choose an adjacency matrix over an adjacency list?</summary>

When the graph is dense (E close to V^2), V is small enough that V^2 memory is fine, or you need O(1) "is there an edge u-v" checks (and algorithms like Floyd-Warshall that index the matrix directly). For sparse graphs, which most real graphs are, an adjacency list uses O(V + E) space and iterates neighbours in O(degree).

</details>

<details>
<summary>Why does BFS find shortest paths in unweighted graphs, and what breaks with weighted edges?</summary>

BFS processes vertices in non-decreasing order of edge count from the source, because the FIFO queue finishes distance d before starting d + 1. The first discovery of a vertex therefore uses the fewest edges. With weights, a path with more edges can be cheaper, and BFS ignores the weights; you need Dijkstra (non-negative weights) or Bellman-Ford (negative weights).

</details>

<details>
<summary>What is the time and space complexity of BFS and DFS on a graph with V vertices and E edges?</summary>

Both are O(V + E) time with an adjacency list, since every vertex is enqueued or pushed once and every edge examined once (twice for undirected). Space is O(V) for the visited structure plus the queue (BFS) or stack/recursion depth (DFS). With an adjacency matrix, time becomes O(V^2).

</details>

<details>
<summary>How do you count connected components and detect whether a graph is bipartite?</summary>

For components, loop over all vertices; each unvisited vertex starts a new BFS/DFS and increments the count. For bipartiteness, 2-colour the graph with BFS or DFS, alternating colours along edges; if an edge connects two same-coloured vertices there is an odd cycle and the graph is not bipartite. Run it from every uncoloured vertex to cover disconnected graphs.

</details>

<details>
<summary>How does multi-source BFS work and what problems use it?</summary>

Put all sources in the queue at distance 0 before starting, then run a normal BFS. Each vertex's recorded distance is the distance to its nearest source, computed in one O(V + E) pass instead of one BFS per source. It solves Rotting Oranges, 01 Matrix, Walls and Gates and "nearest exit" style problems.

</details>

<details>
<summary>How do you detect a cycle in a directed graph versus an undirected graph?</summary>

Undirected: during DFS, if you reach a visited vertex that is not the parent of the current vertex, there is a cycle (or use union-find: an edge joining two vertices already in the same set). Directed: use three states (unvisited, in progress, done); reaching an in-progress vertex is a back edge, which means a cycle. Kahn's algorithm also detects it: if fewer than V vertices are processed, a cycle exists.

</details>

## Related

- [[trees-and-traversals]] for trees, which are graphs with no cycles
- [[shortest-paths]] for weighted graphs: Dijkstra, Bellman-Ford, Floyd-Warshall
- [[topological-sort]] for ordering a DAG and cycle detection in directed graphs
- [[union-find]] for dynamic connectivity and components
- [[minimum-spanning-tree]] for connecting all vertices cheaply
- [[recursion-and-backtracking]] for DFS with undo
- [[stacks-and-queues]] for the deque and stack used by BFS and DFS
- [[networking/routing-and-bgp]] for real-world graph routing
