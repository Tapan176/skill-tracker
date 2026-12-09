---
title: "Binary trees and traversals"
summary: "Tree terminology, preorder, inorder and postorder DFS (recursive and iterative), level-order BFS, height, diameter and lowest common ancestor, with the recursion patterns interviewers expect."
parent: null
order: 100
level: beginner
tags: [dsa, tree, dfs, bfs]
updated: 2026-12-09
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://leetcode.com/problems/binary-tree-inorder-traversal/
  - https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/
  - https://leetcode.com/problems/diameter-of-binary-tree/
  - https://docs.python.org/3/library/collections.html#collections.deque
---

## TL;DR

A **binary tree** is a hierarchy where each node has at most two children (left and right). You visit its nodes with **depth-first search** (DFS: preorder, inorder, postorder) or **breadth-first search** (BFS: level order). Almost every tree problem is solved by recursion that handles `None` as the base case, asks the children for an answer, and combines them at the current node. Traversals cost O(n) time; space is O(h) for DFS where h is the tree height, and O(w) for BFS where w is the maximum width.

## Core idea

### Terminology

- **Node**: holds a value and pointers to its children. **Root**: the top node, with no parent. **Leaf**: a node with no children.
- **Parent / child / sibling**: direct relationships. **Ancestor / descendant**: any node above or below along a path.
- **Edge**: a link between parent and child. A tree with n nodes has n - 1 edges.
- **Depth** of a node: number of edges from the root to it (root has depth 0). **Height** of a node: number of edges on the longest downward path to a leaf (a leaf has height 0). The height of the tree is the height of the root. Some texts count nodes instead of edges; always clarify, because "max depth" problems usually count nodes (empty tree = 0).
- **Subtree**: a node together with all its descendants.

Special shapes:

| Shape | Definition | Height for n nodes |
| --- | --- | --- |
| Full | every node has 0 or 2 children | varies |
| Complete | all levels filled except possibly the last, filled left to right (heaps) | floor(log2 n) |
| Perfect | all internal nodes have 2 children and all leaves are at the same level | log2(n + 1) - 1, with 2^(h+1) - 1 nodes |
| Balanced | heights of left and right subtrees differ by at most 1 at every node | O(log n) |
| Skewed / degenerate | every node has one child (a linked list) | n - 1 |

The height h drives everything: DFS recursion depth is h, BFS memory is up to the widest level (up to n/2 in a perfect tree's bottom level). Balanced trees keep h at O(log n); see [[binary-search-trees]].

### Representation

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right
```

A **complete** tree can be stored in an array: node `i` has children at `2i + 1` and `2i + 2`, parent at `(i - 1) // 2`. That is the layout of a heap ([[heaps-priority-queues]]).

### Depth-first traversals

DFS goes as deep as possible before backtracking. The three orders differ only in *when* you process the current node relative to its children:

- **Preorder**: node, left, right. Copying a tree, serialising, prefix expressions.
- **Inorder**: left, node, right. On a binary search tree this visits keys in sorted order.
- **Postorder**: left, right, node. Children before parent: deleting a tree, computing heights and subtree sums, evaluating expression trees.

```mermaid
flowchart TD
  A((1)) --> B((2))
  A --> C((3))
  B --> D((4))
  B --> E((5))
```

For the tree above: preorder `1 2 4 5 3`, inorder `4 2 5 1 3`, postorder `4 5 2 3 1`, level order `1 2 3 4 5`.

**Recursive** versions are three lines each. **Iterative** versions use an explicit stack, necessary when depth could exceed the recursion limit (a skewed tree of 10^5 nodes overflows Python's default stack). Two common iterative recipes:

- Preorder: push root; pop a node, visit it, push right then left (so left is processed first).
- Inorder: walk left as far as possible pushing nodes; pop, visit, then move to the right child.
- Postorder: either reverse a "node, right, left" preorder, or use two stacks, or track the last visited node.

### Breadth-first (level order) traversal

BFS visits all nodes at depth d before depth d + 1, using a **queue**. To output level by level, process `len(queue)` nodes per round. Level-order problems: right side view (last node of each level), zigzag traversal, minimum depth (first leaf found), average of levels, connecting next-pointers. Queue basics in [[stacks-and-queues]].

```mermaid
flowchart LR
  Q["queue: root"] --> P["pop node, visit"]
  P --> E["push left then right child"]
  E --> Q
```

DFS vs BFS:

| | DFS (recursive) | BFS |
| --- | --- | --- |
| Data structure | call stack or explicit stack | queue |
| Memory | O(h) | O(w), widest level |
| Best for | path problems, subtree aggregates, backtracking | shortest path in unweighted structure, level-based questions |
| Order on BST | inorder gives sorted | level by level |

### The recursion pattern for tree problems

Almost all tree problems follow one shape:

```
def solve(node):
    if node is None: return BASE
    left  = solve(node.left)
    right = solve(node.right)
    return COMBINE(node, left, right)
```

Decide: what does `solve` return for the subtree (the contract), what is the base value for an empty tree, and how do you combine. Some problems carry information downward as extra parameters (current depth, allowed min/max range, running path sum) and others return information upward (height, subtree sum). Many need both: a *global* answer updated as a side effect while the function returns something different upward.

### Height and diameter

**Height (max depth)**: `1 + max(h(left), h(right))`, with `h(None) = 0` (node-count convention). O(n) time, O(h) space.

**Diameter** is the length (in edges) of the longest path between any two nodes; it may not pass through the root. At each node, the longest path *through that node* is `h(left) + h(right)` (in edges, with the node-count height). Track the maximum in a global/nonlocal variable while returning the height upward. This "return one thing, record another" pattern also solves maximum path sum and longest univalue path.

### Lowest common ancestor (LCA)

The **LCA** of nodes p and q is the deepest node that has both as descendants (a node counts as a descendant of itself). For a general binary tree:

```
lca(node, p, q):
    if node is None or node is p or node is q: return node
    left  = lca(node.left, p, q)
    right = lca(node.right, p, q)
    if left and right: return node     # p and q are in different subtrees
    return left or right
```

If both sides return non-null, the current node is the split point. Time O(n), space O(h). In a **BST** you can do better: walk down; if both values are smaller go left, if both larger go right, else the current node is the LCA, O(h). Assumes p and q exist in the tree.

### Other common tree tasks

- **Same tree / symmetric tree**: recurse on two nodes simultaneously.
- **Path sum**: carry the remaining sum downward.
- **Balanced check**: return height or -1 if unbalanced, in one pass (avoids O(n^2)).
- **Serialize / deserialize**: preorder with null markers.
- **Build tree from preorder + inorder**: the preorder head is the root; its position in inorder splits left and right subtrees; use a hash map for O(n).
- **Invert tree**: swap children recursively.
- **Morris traversal**: inorder in O(1) extra space by temporarily threading pointers; good to know exists.

### Kinds of trees

Beyond the shape names above, trees come in several families, each tuned to a job.

| Tree | Defining rule | Example use | Search cost |
| --- | --- | --- | --- |
| General (n-ary) tree | any number of children | file system, DOM, org chart | O(n) |
| Binary tree | at most 2 children | expression trees, parsing | O(n) |
| Binary search tree | left < node < right ([[binary-search-trees]]) | ordered lookup | O(h) |
| Self-balancing BST (AVL, red-black) | BST with enforced height bound | `TreeMap`, `std::map` | O(log n) |
| Heap | parent beats children, complete shape ([[heaps-priority-queues]]) | priority queues | O(n) for arbitrary key |
| B-tree / B+ tree | many keys per node, all leaves at one depth | database and filesystem indexes | O(log_m n) |
| Trie (prefix tree) | one edge per character; path spells a key | autocomplete, spell check | O(L) for key length L |
| Segment tree | node stores an aggregate of a range | range min, sum with updates | O(log n) |
| Fenwick tree (BIT) | implicit tree of partial sums | prefix sums with updates | O(log n) |
| Union-find forest | each node points to its parent set representative | connected components | almost O(1) amortised |
| Suffix tree / array | all suffixes of a string | substring search | O(m) |
| k-d tree / quadtree | split space by coordinates | nearest-neighbour, maps, games | O(log n) average |
| Merkle tree | each node is a hash of its children | Git, blockchains, sync | O(log n) proof |
| Decision / game tree | nodes are choices or states | ML models, minimax | varies |
| Spanning tree | tree that connects all nodes of a graph ([[graphs-basics]]) | networks, MST | n/a |

Example: a trie for `["car", "cat", "dog"]` shares the prefix `ca`, so checking whether any word starts with `ca` follows two edges regardless of how many words are stored. Use a plain binary tree for hierarchical data, a BST for ordered keys, a trie for prefixes, a segment or Fenwick tree for range queries with updates, and a B+ tree when data lives on disk.

## Explained simply

A tree is a company org chart. The CEO is the root; people without reports are leaves; "height" is how many management layers sit below you.

DFS is like exploring the org chart by following one chain of command to the bottom, then returning to the nearest manager with unexplored reports. Preorder says hello to the manager before the team; postorder collects the team's reports before reporting up (like summing salaries: each manager adds their team totals plus their own); inorder (for a left/right split) visits the left team, then the manager, then the right team.

BFS is a roll call by rank: CEO first, then all VPs, then all directors, level by level.

For LCA, think "who is the lowest boss both Alice and Bob report up to?". If Alice is in the left division and Bob in the right, the boss at the split is the answer.

## Example

### All traversals, recursive and iterative

```python
from collections import deque

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def preorder(root):
    return [root.val] + preorder(root.left) + preorder(root.right) if root else []

def inorder_iter(root):
    out, stack, cur = [], [], root
    while cur or stack:
        while cur:                      # go as far left as possible
            stack.append(cur); cur = cur.left
        cur = stack.pop()
        out.append(cur.val)             # visit between left and right
        cur = cur.right
    return out

def postorder_iter(root):
    out, stack = [], [root] if root else []
    while stack:
        node = stack.pop()
        out.append(node.val)            # node, right, left ...
        if node.left:  stack.append(node.left)
        if node.right: stack.append(node.right)
    return out[::-1]                    # ... reversed gives left, right, node

def level_order(root):
    res, q = [], deque([root] if root else [])
    while q:
        res.append([])
        for _ in range(len(q)):         # one level at a time
            n = q.popleft()
            res[-1].append(n.val)
            if n.left:  q.append(n.left)
            if n.right: q.append(n.right)
    return res

t = TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3))
print(preorder(t), inorder_iter(t), postorder_iter(t), level_order(t))
# [1, 2, 4, 5, 3] [4, 2, 5, 1, 3] [4, 5, 2, 3, 1] [[1], [2, 3], [4, 5]]
```

```ts
class TreeNode {
  constructor(public val = 0, public left: TreeNode | null = null,
              public right: TreeNode | null = null) {}
}

function inorderIter(root: TreeNode | null): number[] {
  const out: number[] = [], stack: TreeNode[] = [];
  let cur = root;
  while (cur || stack.length) {
    while (cur) { stack.push(cur); cur = cur.left; }
    cur = stack.pop()!;
    out.push(cur.val);
    cur = cur.right;
  }
  return out;
}

function levelOrder(root: TreeNode | null): number[][] {
  const res: number[][] = [];
  let level: TreeNode[] = root ? [root] : [];
  while (level.length) {
    res.push(level.map(n => n.val));
    level = level.flatMap(n => [n.left, n.right].filter((c): c is TreeNode => c !== null));
  }
  return res;
}
```

Complexity: every traversal is O(n) time. Space: DFS O(h) stack; BFS O(w). The recursive `preorder` above builds lists with `+`, which is O(n^2) in the worst case; a production version appends to a shared list.

### Max depth and diameter in one pass

```python
def max_depth(root) -> int:
    return 0 if not root else 1 + max(max_depth(root.left), max_depth(root.right))

def diameter(root) -> int:
    best = 0
    def height(node) -> int:            # returns height in nodes
        nonlocal best
        if not node:
            return 0
        l, r = height(node.left), height(node.right)
        best = max(best, l + r)         # longest path through this node, in edges
        return 1 + max(l, r)
    height(root)
    return best
```

```ts
function diameter(root: TreeNode | null): number {
  let best = 0;
  const height = (n: TreeNode | null): number => {
    if (!n) return 0;
    const l = height(n.left), r = height(n.right);
    best = Math.max(best, l + r);
    return 1 + Math.max(l, r);
  };
  height(root);
  return best;
}
```

Complexity: O(n) time, O(h) space. For the example tree above the diameter is 3 (4-2-1-3 or 5-2-1-3).

### Lowest common ancestor (general binary tree)

```python
def lowest_common_ancestor(root, p, q):
    if root is None or root is p or root is q:
        return root
    left = lowest_common_ancestor(root.left, p, q)
    right = lowest_common_ancestor(root.right, p, q)
    if left and right:
        return root                     # p and q found on different sides
    return left or right                # both on the same side (or one missing)
```

```ts
function lca(root: TreeNode | null, p: TreeNode, q: TreeNode): TreeNode | null {
  if (!root || root === p || root === q) return root;
  const l = lca(root.left, p, q), r = lca(root.right, p, q);
  return l && r ? root : (l ?? r);
}
```

Complexity: O(n) time, O(h) space.

## Pitfalls

- **Confusing height and depth, edges and nodes.** Define your convention aloud; the empty tree is height 0 (nodes) or -1 (edges).
- **Forgetting the `None` base case**, which crashes on leaves' children.
- **Recursion depth on skewed trees.** A 10^5-node skewed tree overflows Python's default limit; use an iterative traversal.
- **Wrong iterative postorder.** It is the trickiest of the three. The reverse-of-(node, right, left) trick is reliable.
- **Checking BST validity by comparing only with direct children.** A node must be within a range set by all ancestors; see [[binary-search-trees]].
- **Mutating shared state without resetting** (path lists in path-sum problems). Pop on the way back, as in [[recursion-and-backtracking]].
- **Computing height inside a loop of recursive calls**, giving O(n^2) (e.g. naive balanced check). Return height from the same recursion.
- **LCA assuming both nodes exist.** The simple version returns a node even if only one is present; check existence separately if the problem allows it.

> **Note:** Inorder traversal gives sorted order only for a **binary search tree**. For arbitrary binary trees inorder is just "left, node, right". Interviewers often use that to test whether you remember where the BST property comes in.

## Revision questions

<details>
<summary>Name the three DFS orders and give a use for each.</summary>

Preorder (node, left, right): copy/serialise a tree. Inorder (left, node, right): sorted output from a BST. Postorder (left, right, node): bottom-up computations such as height, subtree sums, deletion.

</details>

<details>
<summary>How do you do an inorder traversal without recursion?</summary>

Use a stack: push nodes while moving left; when you can't, pop a node, visit it, and move to its right child. Repeat until both the pointer and stack are empty. Time O(n), space O(h).

</details>

<details>
<summary>Compute the diameter of a binary tree in O(n).</summary>

Run a postorder height function. At each node, the longest path through it is `height(left) + height(right)`; keep the max in a variable and return `1 + max(left, right)` upward. The diameter may not pass through the root, which is why a single global max is needed.

</details>

<details>
<summary>Find the lowest common ancestor of two nodes in a binary tree. How is it faster in a BST?</summary>

Recurse: return the node if it is `p` or `q`; if both subtrees return a non-null result the current node is the LCA, else propagate the non-null side. O(n). In a BST walk from the root: go left if both values are smaller, right if both are larger, else you have found the split, O(h).

</details>

<details>
<summary>What is the space complexity of DFS versus BFS on a binary tree?</summary>

DFS uses O(h) for the recursion/stack, which is O(log n) for a balanced tree and O(n) for a skewed one. BFS uses O(w), the maximum level width, up to about n/2 for a perfect tree.

</details>

<details>
<summary>Given preorder and inorder traversals of a tree with unique values, how do you reconstruct it?</summary>

The first preorder element is the root. Find it in the inorder array (use a hash map for O(1) lookup); everything left of it is the left subtree, everything right is the right subtree. Recurse using sizes to slice the preorder. O(n) time with the map.

</details>

## Related

- [[binary-search-trees]] for ordered trees, validation and balancing
- [[heaps-priority-queues]] for complete binary trees stored in arrays
- [[recursion-and-backtracking]] for the recursion mechanics used throughout
- [[stacks-and-queues]] for the stack and queue behind DFS and BFS
- [[graphs-basics]] since a tree is a connected acyclic graph
- [[tries]] for a tree keyed by characters
- [[segment-fenwick-trees]] for trees that answer range queries
- [[dbms/indexing-structures]] for B-trees in databases
