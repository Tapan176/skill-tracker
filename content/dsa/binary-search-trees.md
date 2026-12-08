---
title: "Binary search trees and balanced trees"
summary: "BST ordering invariant, search, insert and delete, correct validation, the inorder property, why plain BSTs degrade, and intuition for AVL, red-black trees and B-trees used in databases."
parent: trees-and-traversals
order: 10
level: intermediate
tags: [dsa, bst, avl, red-black-tree, b-tree]
updated: 2026-12-08
sources:
  - https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/
  - https://leetcode.com/problems/validate-binary-search-tree/
  - https://leetcode.com/problems/delete-node-in-a-bst/
  - https://www.postgresql.org/docs/current/btree.html
  - https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/TreeMap.html
  - https://www.cs.usfca.edu/~galles/visualization/AVLtree.html
---

## TL;DR

A **binary search tree (BST)** keeps, for every node, all keys in its left subtree smaller and all keys in its right subtree larger. Search, insert and delete walk one root-to-leaf path, so they cost O(h) where h is the height: O(log n) if the tree is balanced, but O(n) if inserts arrive sorted and the tree becomes a linked list. **Self-balancing** trees (AVL, red-black) keep h at O(log n) with rotations. **B-trees** are the wide, disk-friendly cousin used by database indexes.

## Core idea

### The BST invariant

For every node `x` with key `k`:

- every key in `x.left` is `< k`
- every key in `x.right` is `> k`

(For duplicates pick a rule: store counts, or allow equal keys on one chosen side. Interview problems usually say "unique".) The invariant applies to the **whole subtree**, not just direct children. This distinction is the root of the most common BST bug (validation).

Consequence: an **inorder traversal** (left, node, right; see [[trees-and-traversals]]) visits keys in **strictly increasing order**. That gives you sorting for free, k-th smallest element, and a clean way to validate a tree.

### Operations

**Search**: compare with the node; go left if smaller, right if larger, stop when equal or null. O(h).

**Insert**: search for the key; when you fall off the tree, attach a new leaf there. O(h).

**Minimum / maximum**: follow left (or right) pointers to the end. **Successor** of a node (next larger key): if it has a right child, the leftmost node of that subtree; otherwise the nearest ancestor for which the node lies in the left subtree.

**Delete** has three cases for the node `z` to remove:

1. **Leaf**: remove it.
2. **One child**: replace `z` by that child.
3. **Two children**: replace `z`'s key with its **inorder successor** (smallest key in the right subtree), then delete that successor node from the right subtree (it has at most one child, so it falls into case 1 or 2). The predecessor works equally well.

```mermaid
flowchart TD
  D{"delete node z"} --> L{"children of z?"}
  L -- "none" --> A["remove z"]
  L -- "one" --> B["link parent to z's child"]
  L -- "two" --> C["copy successor key into z, delete successor"]
```

### Other BST problems

- **Validate BST**: pass down an allowed open interval `(low, high)`. For the left child the upper bound becomes the parent's key; for the right child the lower bound does. Or check that inorder output is strictly increasing.
- **K-th smallest**: inorder traversal, stop after k visits. O(h + k). If you must answer many queries, augment each node with its subtree size and navigate in O(h).
- **Lowest common ancestor**: walk down while both targets lie on the same side.
- **Convert a sorted array to a height-balanced BST**: pick the middle as root, recurse on halves. O(n).
- **Range query / range sum**: skip subtrees entirely outside `[lo, hi]`.
- **Floor and ceiling** of a key: like search, remembering the best candidate seen.
- **Recover a BST with two swapped nodes**: inorder traversal, find the two violations.

### Why balance matters

Insert keys `1, 2, 3, 4, 5` into an empty BST and you get a chain: the tree is a linked list with height n - 1, and every operation is O(n). The shape depends on insertion order; random order gives expected height about O(log n) but you cannot assume random input.

| Shape | Height | Search / insert / delete |
| --- | --- | --- |
| Balanced | about log2 n | O(log n) |
| Random inserts | O(log n) expected | O(log n) expected |
| Sorted inserts | n - 1 | O(n) |

A **self-balancing BST** restores balance after each insert or delete using **rotations**: local pointer changes that preserve the inorder order while changing heights.

```mermaid
flowchart LR
  subgraph Before["Right rotation at y"]
    Y1["y"] --> X1["x"]
    Y1 --> C1["C"]
    X1 --> A1["A"]
    X1 --> B1["B"]
  end
  subgraph After
    X2["x"] --> A2["A"]
    X2 --> Y2["y"]
    Y2 --> B2["B"]
    Y2 --> C2["C"]
  end
```

A right rotation lifts the left child `x` above `y`; subtree `B` (keys between `x` and `y`) moves across. Inorder order `A x B y C` is unchanged. A left rotation is the mirror image.

### AVL trees

An **AVL tree** (Adelson-Velsky and Landis, 1962) stores a **balance factor** per node: `height(left) - height(right)`, which must be -1, 0 or +1 everywhere. After an insert or delete, walk back up; if a node has factor +/-2, fix it by one of four cases:

| Case | Shape | Fix |
| --- | --- | --- |
| Left-Left | heavy left child, which is left-heavy | right rotation |
| Right-Right | mirror | left rotation |
| Left-Right | heavy left child, which is right-heavy | left rotate child, then right rotate node |
| Right-Left | mirror | right rotate child, then left rotate node |

AVL trees are **strictly balanced**: height is at most about `1.44 log2 n`. Lookups are the fastest among balanced BSTs; inserts and deletes do slightly more rebalancing (at most one rotation pair per insert, up to O(log n) rotations per delete).

### Red-black trees (intuition)

A **red-black tree** colours each node red or black and enforces rules: root is black; red nodes cannot have red children; every path from a node to its null leaves has the same number of black nodes (the **black height**). These imply the longest root-to-leaf path is at most twice the shortest, so height is at most `2 log2(n + 1)`. Insert and delete use recolouring and at most a couple of rotations (at most 2 for insert, 3 for delete). Compared to AVL it is looser (taller) but cheaper to update, which is why standard libraries favour it: Java `TreeMap`/`TreeSet`, C++ `std::map`/`std::set` (in typical implementations), and the Linux kernel's `rbtree`. You do not need to memorise the case analysis for interviews; know the properties, the height bound and the trade-off.

Other balanced structures worth naming: **treaps** (BST plus random heap priorities), **splay trees** (move accessed node to the root, amortized O(log n)), **skip lists** (probabilistic layers, used by Redis sorted sets).

### B-trees and why databases use them

Disks and SSDs read in **pages** (commonly 4 to 16 KB), so the cost to minimise is the number of page reads, not comparisons. A **B-tree** node holds many sorted keys (tens to hundreds) and has that many plus one children, filling a page. Height is `log_m n` with branching factor m in the hundreds, so a table with billions of rows needs only 3 to 5 page reads to find a key. All leaves are at the same depth; nodes split when full and merge or borrow when underfull, which keeps the tree balanced without rotations.

A **B+ tree** stores all records (or row pointers) only in leaf nodes, which are linked in a list; internal nodes hold only separators. That makes range scans (`BETWEEN`, `ORDER BY`) a sequential walk along the leaf list. PostgreSQL's default index, MySQL InnoDB's clustered index and most filesystems' directory indexes use B-tree variants. Details in [[dbms/indexing-structures]] and [[backend/sql-indexes-queries]].

### Choosing an ordered structure

| Structure | Lookup | Ordered iteration / range | Typical home |
| --- | --- | --- | --- |
| Hash table | O(1) average | No | dict, HashMap |
| Sorted array + binary search | O(log n) | Yes, but inserts O(n) | static data |
| BST (unbalanced) | O(h) | Yes | teaching, random data |
| AVL / red-black | O(log n) | Yes | TreeMap, std::map |
| B-tree / B+ tree | O(log_m n) page reads | Yes, efficient | databases, filesystems |

Python has no built-in balanced tree; use `bisect` on a sorted list for small data or the third-party `sortedcontainers`. JavaScript has none; arrays and `Map` (insertion ordered, not sorted) are the norm.

## Explained simply

A BST is the "higher or lower" guessing game turned into a data structure. Each node asks a question: "is your key smaller than mine?" Go left for yes, right for no. Because everything smaller is on one side, every question halves the options, as long as the tree is evenly shaped.

If you hand the tree already-sorted data, it grows only to the right, like a lopsided shelf where every book sits to the right of the previous one: finding the last book means checking all of them. Balanced trees are shelves that are rearranged automatically (rotations) whenever one side gets too heavy.

A B-tree is a library catalogue drawer: instead of choosing between two options at each step, each card divider lets you choose among hundreds of ranges ("A to Ca", "Cb to Dy" ...), so you reach the right card in three or four lookups.

## Example

### BST insert, search, validate, delete

```python
class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None

def insert(root, key):
    if root is None:
        return Node(key)
    if key < root.key:
        root.left = insert(root.left, key)
    elif key > root.key:
        root.right = insert(root.right, key)
    return root                              # duplicates ignored

def search(root, key):
    while root and root.key != key:
        root = root.left if key < root.key else root.right
    return root

def is_valid_bst(node, low=float("-inf"), high=float("inf")) -> bool:
    if node is None:
        return True
    if not (low < node.key < high):          # must respect ALL ancestors' bounds
        return False
    return (is_valid_bst(node.left, low, node.key) and
            is_valid_bst(node.right, node.key, high))

def delete(root, key):
    if root is None:
        return None
    if key < root.key:
        root.left = delete(root.left, key)
    elif key > root.key:
        root.right = delete(root.right, key)
    else:
        if root.left is None:  return root.right    # 0 or 1 child
        if root.right is None: return root.left
        succ = root.right                           # two children: inorder successor
        while succ.left:
            succ = succ.left
        root.key = succ.key
        root.right = delete(root.right, succ.key)
    return root

root = None
for k in [8, 3, 10, 1, 6, 14]:
    root = insert(root, k)
root = delete(root, 3)
print(is_valid_bst(root), search(root, 6) is not None)   # True True
```

```ts
class BNode {
  left: BNode | null = null;
  right: BNode | null = null;
  constructor(public key: number) {}
}

function insert(root: BNode | null, key: number): BNode {
  if (!root) return new BNode(key);
  if (key < root.key) root.left = insert(root.left, key);
  else if (key > root.key) root.right = insert(root.right, key);
  return root;
}

function isValidBst(n: BNode | null, low = -Infinity, high = Infinity): boolean {
  if (!n) return true;
  if (!(low < n.key && n.key < high)) return false;
  return isValidBst(n.left, low, n.key) && isValidBst(n.right, n.key, high);
}
```

Complexity: O(h) per search, insert, delete; `is_valid_bst` is O(n) time and O(h) space. With sorted input h = n, so everything degrades to O(n) and recursion depth can overflow.

### K-th smallest via iterative inorder

```python
def kth_smallest(root, k: int) -> int:
    stack, cur = [], root
    while cur or stack:
        while cur:
            stack.append(cur); cur = cur.left
        cur = stack.pop()
        k -= 1
        if k == 0:
            return cur.key                   # inorder visits ascending keys
        cur = cur.right
    raise ValueError("k out of range")
```

```ts
function kthSmallest(root: BNode | null, k: number): number {
  const stack: BNode[] = [];
  let cur = root;
  while (cur || stack.length) {
    while (cur) { stack.push(cur); cur = cur.left; }
    cur = stack.pop()!;
    if (--k === 0) return cur.key;
    cur = cur.right;
  }
  throw new Error("k out of range");
}
```

Complexity: O(h + k) time, O(h) space.

### Sorted array to balanced BST

```python
def sorted_to_bst(a, lo=0, hi=None):
    hi = len(a) if hi is None else hi
    if lo >= hi:
        return None
    mid = (lo + hi) // 2
    n = Node(a[mid])
    n.left = sorted_to_bst(a, lo, mid)
    n.right = sorted_to_bst(a, mid + 1, hi)
    return n                                  # height is ceil(log2(n + 1))
```

Complexity: O(n) time, O(log n) recursion depth.

## Pitfalls

- **Validating a BST by comparing each node only with its children.** The tree `5 (left 1, right 6 (left 3, right 7))` passes local checks but 3 sits in the right subtree of 5, violating the invariant. Use bounds or inorder.
- **Using `<=` versus `<` inconsistently** with duplicates, and initial bounds of `INT_MIN`/`INT_MAX` that fail when a node holds that value. Use `None`/infinities.
- **Assuming O(log n).** The guarantee requires balance; plain BSTs on sorted input are O(n).
- **Deleting a two-child node by dropping a subtree** instead of replacing with successor or predecessor.
- **Forgetting to reassign child pointers** after recursive insert/delete (`root.left = insert(...)`).
- **Conflating balanced with complete.** A heap is complete but is not a search tree; an AVL tree is balanced but not complete.
- **Implementing rotations wrong** (losing subtree B). In an interview, name the four AVL cases and draw one rotation rather than coding all.
- **Mixing up B-tree and binary tree analysis**: for B-trees count disk page reads, with branching factor m, not binary comparisons.

> **Note:** "Self-balancing" does not mean faster for every workload. A hash table has O(1) lookups; you pay for a BST variant when you need ordering: sorted iteration, range queries, predecessor/successor, floor/ceiling.

## Revision questions

<details>
<summary>What is the BST property, and why does an inorder traversal return sorted keys?</summary>

For every node, all keys in the left subtree are smaller and all in the right are larger. Inorder visits left subtree, node, then right subtree, recursively, so every smaller key comes before the node and every larger one after: the output is ascending.

</details>

<details>
<summary>How do you validate whether a binary tree is a BST?</summary>

Recurse with an allowed range `(low, high)`; the left child inherits `high = node.key`, the right child `low = node.key`. Alternatively run an inorder traversal and check strict increase. Comparing only with direct children is wrong.

</details>

<details>
<summary>Explain deletion in a BST when the node has two children.</summary>

Replace the node's key with its inorder successor (smallest in right subtree) or predecessor, then delete that successor from the right subtree, which has at most one child. Complexity O(h).

</details>

<details>
<summary>Why can a BST degrade to O(n), and how do AVL and red-black trees prevent it?</summary>

Inserting sorted keys creates a chain of height n. AVL trees keep each node's subtree heights within 1 using rotations (height at most about 1.44 log n); red-black trees use colour rules to bound the longest path to twice the shortest (height at most 2 log n). Both give O(log n) operations.

</details>

<details>
<summary>Why do databases use B-trees rather than binary trees?</summary>

Disk access is by page, so the goal is to minimise page reads. A B-tree node packs hundreds of keys per page, giving a very high branching factor and height of only a few levels even for billions of rows. B+ trees also link leaves for fast range scans.

</details>

<details>
<summary>Find the k-th smallest element in a BST, and how would you make repeated queries fast?</summary>

Inorder traversal and stop at the k-th visited node: O(h + k). For many queries, store subtree sizes in each node and descend: compare k with the left subtree size to go left, stop, or go right with k reduced. O(h) per query.

</details>

## Related

- [[trees-and-traversals]] for traversals and tree terminology
- [[heaps-priority-queues]] for the other major tree-in-an-array structure
- [[binary-search]] which BSTs generalise to dynamic data
- [[tries]] for prefix trees over strings
- [[segment-fenwick-trees]] for trees that support range queries and updates
- [[dbms/indexing-structures]] for B+ trees and LSM trees in databases
- [[backend/sql-indexes-queries]] for index usage in SQL
- [[design-data-structures]] for ordered-map style design questions
