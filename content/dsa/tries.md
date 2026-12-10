---
title: "Tries (prefix trees)"
summary: "The prefix tree: insert, search and startsWith in O(L), array vs hash-map nodes, compressed and ternary variants, autocomplete, Word Search II and the memory trade-offs, in Python and TypeScript."
parent: null
order: 120
level: intermediate
tags: [dsa, trie, strings, prefix-tree]
updated: 2026-12-09
sources:
  - https://en.wikipedia.org/wiki/Trie
  - https://leetcode.com/problems/implement-trie-prefix-tree/
  - https://leetcode.com/problems/word-search-ii/
  - https://algs4.cs.princeton.edu/52trie/
  - https://en.wikipedia.org/wiki/Radix_tree
---

## TL;DR

A **trie** (pronounced "try", also called a **prefix tree**) stores a set of strings as paths in a tree where each edge is one character. Insert, exact search and prefix search all cost O(L) where L is the length of the word, independent of how many words are stored. Tries shine for autocomplete, prefix counting and multi-word search on a grid (Word Search II), at the price of memory for pointers.

## Explained simply

### The problem, before any jargon

You type "ca" into a search box and it instantly suggests "car", "card", "care" and "cat". How does it find those words without checking every word in its list? A plain list would have to compare "ca" against all of them. A hash set (Python `set`, JavaScript `Set`) can tell you instantly whether "car" is a stored word, but it has no idea which stored words *start with* "ca": hashing scrambles strings, so similar words end up in unrelated places.

What you want is a structure where words that begin the same way are stored together, so that reaching "ca" takes you straight to every word that begins with it. That structure is the **trie** (pronounced "try"), also called a **prefix tree**. A **prefix** is simply the start of a word: "c", "ca" and "car" are prefixes of "card".

### The picture to keep in your head

Think of a paper dictionary with thumb tabs, but taken further. You open the "c" tab, inside it there is an "a" tab, inside that an "r" tab, and so on. Each tab narrows the pile to words that share everything you have matched so far.

- Each tab is a **node** in a tree. The starting point, before any letter, is the **root**.
- From each node, there is one link (an **edge**) per possible next letter. The nodes you can reach in one step are that node's **children**.
- Spelling a word means walking from the root, following one edge per letter. Words that share a beginning share the same path for that beginning, so "car", "card" and "care" all walk through c, a, r.
- Some nodes carry a little star saying "a stored word ends here". This is the **end-of-word** flag (also called **terminal**). It is needed because the path c-a-r exists whenever "card" is stored, even if "car" itself was never added. The star is what tells the two cases apart.

Where the analogy breaks: a dictionary prints every word in full, while a trie never stores a whole word anywhere. The word is the path.

### Step by step: building and querying a tiny trie

Insert five words, in order: car, card, care, cat, dog. Each node also keeps a **count** of how many words pass through it, which lets us answer "how many words start with this prefix?".

| Insert | New nodes created | Nodes reused | Star placed on |
| --- | --- | --- | --- |
| car | c, a, r | none | r |
| card | d (under r) | c, a, r | d |
| care | e (under r) | c, a, r | e |
| cat | t (under a) | c, a | t |
| dog | d, o, g (under root) | none | g |

1. After all five, there are 9 nodes below the root. The five words have 17 letters in total, so sharing saved 8 nodes.
2. Counts: the `c` node has 4 (car, card, care, cat pass through it), `a` has 4, `r` has 3, and each of `d`, `e`, `t` under them has 1. On the other branch, `d`, `o` and `g` have 1 each.
3. **search("car")**: root to c to a to r. Every edge exists and `r` has a star, so the answer is true.
4. **search("ca")**: root to c to a. The edges exist, but `a` has no star, so the answer is false. "ca" is a prefix, not a stored word.
5. **startsWith("ca")**: the same walk, but we only ask whether the path exists. It does, so true.
6. **count of words starting with "car"**: walk to `r` and read its count: 3.
7. **search("cow")**: root to c, then look for an `o` child under c. There is none, so stop at once: false.
8. **autocomplete("ca")**: walk to `a`, then explore everything below it in alphabetical order, writing down a word each time you pass a star: car, card, care, cat.

Every one of these took as many steps as the length of the word or prefix (written **L**), never more. That is the central property: the cost is **O(L)**, whether the trie holds five words or five million.

### How a node remembers its children

Each node needs some way to look up "the child for letter x". Two common choices:

- **An array of 26 slots**, one per lowercase letter. Finding a child is a direct index, so it is very fast, but every node pays for 26 slots even if only one is used, and anything outside a to z (capitals, apostrophes, accents) does not fit.
- **A hash map** (`dict` in Python, `Map` in TypeScript) holding only the children that exist. Slightly slower, much more flexible, and the usual choice in interview code.

### What it costs

Tries trade memory for prefix power. A hash set stores each word once and is much smaller. A trie creates a node per letter that is not shared, and each node is an object with its own table of children, which in Python can mean hundreds of bytes each. For a large dictionary that adds up quickly. Variants exist to shrink it: a **compressed trie** (or **radix tree**) merges chains of single-child nodes into one edge labelled with several letters, so "rom" becomes one edge instead of three.

### Why tries help with Word Search II

In the Word Search II problem you have a grid of letters and a list of words, and must find which words can be traced through neighbouring cells. Searching the grid separately for each word repeats the same exploration again and again. Instead, put all the words in one trie and explore the grid once, stepping down the trie as you step across the grid. The moment your path spells something that is not a prefix of any word (say "qz"), the trie has no such edge and you stop exploring that direction.

### How to spot it

- The question mentions prefixes: "starts with", "autocomplete", "suggestions", "how many words begin with".
- Many words must be searched for at once in the same text or grid.
- A dictionary of words is fixed and many queries run against it.
- Bits of integers are treated like letters (the "maximum XOR of two numbers" problem uses a trie whose alphabet is just 0 and 1).
- In system design: routing tables and URL routers matching the longest prefix of an address or path, usually with a compressed trie.
- If you only need "is this exact word stored?", a hash set is simpler and smaller; reach for a trie only when prefixes matter.

## Core idea

### The structure

A **trie** is a rooted tree. The root represents the empty string. Each **node** has links to **children**, one per possible next character. A word is spelled by walking from the root, following one edge per character. Because words that share a prefix share the path for that prefix, "car", "card" and "care" share the nodes for c, a, r.

A node needs a flag, usually called **end-of-word** (or **terminal**), to say "a stored word ends here". Without it you could not tell the difference between the stored word "car" and the mere prefix "car" of "card".

```mermaid
flowchart TD
  R(("root")) --> C["c"]
  C --> A["a"]
  A --> R2["r *"]
  R2 --> D["d *"]
  R2 --> E["e *"]
  A --> T["t *"]
  R --> D2["d"]
  D2 --> O["o"]
  O --> G["g *"]
```

The stars mark end-of-word nodes. This trie holds: car, card, care, cat, dog.

### The three core operations

All three walk down the tree one character at a time:

1. **insert(word)**: for each character, follow the child if it exists, otherwise create it. Mark the last node as end-of-word. Time O(L), extra space O(L) in the worst case (when nothing is shared).
2. **search(word)**: walk the path. If any edge is missing, return false. At the end return whether the last node is end-of-word. Time O(L).
3. **startsWith(prefix)**: same walk, but return true as long as the path exists (no end-of-word check). Time O(L).

The key property: the cost depends on the **length of the key**, not on the number of keys n. A hash set also gives O(L) lookups in practice (you must hash the whole string), but it cannot answer prefix questions. A sorted array can answer prefix questions in O(L log n) by binary search, but inserts are O(n).

### Node representation

How a node stores its children is the main design choice.

| Representation | Child lookup | Memory per node | Notes |
| --- | --- | --- | --- |
| Fixed array of size 26 (or 128, 256) | O(1) by index `ord(c) - ord('a')` | 26 pointers always, even if one child | Fastest; wasteful for sparse nodes; only works for a small known alphabet |
| Hash map (`dict` / `Map`) | O(1) average | Only existing children plus hash overhead | Flexible: any Unicode alphabet; the default in interviews in Python and TypeScript |
| Sorted list of (char, child) | O(log k) or O(k) | Compact | Good for very sparse nodes; slower to update |
| Linked list of siblings ("left-child, right-sibling") | O(k) | 2 pointers per node | Compact, slow; the idea behind ternary search trees |

For lowercase English words an array of 26 is simple and quick. In languages where you must handle arbitrary Unicode, use a map.

### Memory and complexity

Let n be the number of words, L the average length, and sigma the alphabet size.

- **Time**: insert, search, startsWith are O(L).
- **Space**: worst case O(n * L) nodes (no shared prefixes). With a 26-slot array that is up to 26 * n * L pointers. Real-world English word lists share many prefixes, so the node count is much smaller than the total character count, but each node is heavy (an array of 26 pointers is 208 bytes on a 64-bit machine before object headers).
- The trade-off versus a hash set: a set stores each string once (n * L bytes plus overhead) and is far more compact. A trie buys you prefix operations.

### Trie variants (all the important kinds)

When people say "trie" in an interview they mean the plain one, but there are several useful variants. Know what each does and when to pick it.

**1. Standard trie (one character per edge).** Described above. Easiest to code and reason about. Use for interview problems, small dictionaries, autocomplete over short words.

**2. Compressed trie / radix tree / Patricia trie.** Chains of nodes that each have exactly one child are merged into a single edge labelled with a whole substring. For "romane", "romanus", "romulus" the shared "rom" is a single edge, then it branches into "an" and "ulus". Fewer nodes (at most 2n - 1 for n words) and fewer pointer hops. Used in IP routing tables (longest-prefix match), the Linux kernel's radix trees, and HTTP routers such as many Go and Rust frameworks. Insert is more fiddly because you may have to split an edge.

**3. Ternary search tree (TST).** Each node holds one character and three links: less, equal, greater. It is a BST over characters combined with the trie "go to next character" link. Memory is much smaller than an array-based trie (3 pointers per node) while keeping near-trie speed; it also supports partial-match and near-neighbour searches. Described in Bentley and Sedgewick's work and in Sedgewick's *Algorithms*.

**4. Bitwise (binary) trie.** The alphabet is {0, 1} and keys are fixed-width integers. Each node has two children. Classic use: **maximum XOR of two numbers** (for each number, walk the trie preferring the opposite bit at each level, O(32) per query), and IP prefix matching.

**5. Suffix trie / suffix tree.** A trie of all suffixes of a string. Answers "is P a substring of S" in O(|P|). A naive suffix trie uses O(n^2) space; a **suffix tree** (compressed) uses O(n) and can be built in O(n) with Ukkonen's algorithm. Suffix arrays are the practical, lower-memory alternative. Interview relevance is low; know it exists.

**6. Directed acyclic word graph (DAWG) / minimal automaton.** Merges identical suffix subtrees as well as shared prefixes, giving the smallest possible structure for a fixed dictionary (used in spell checkers and Scrabble engines like GADDAG). Read-only after construction, which is the trade-off.

**7. Double-array trie.** Packs the trie into two integer arrays for cache-friendly lookup; used in tokenisers and dictionary lookup in production NLP tools. Hard to update.

| Variant | Edges hold | Space | Typical use | Interview likelihood |
| --- | --- | --- | --- | --- |
| Standard trie | 1 char | High | Autocomplete, dictionary | Very high |
| Radix / Patricia | Substrings | Low | Routers, IP lookup, key-value indexes | Medium (design) |
| Ternary search tree | 1 char, 3 links | Medium | Memory-tight dictionaries | Low |
| Bitwise trie | 1 bit | Medium | Max XOR, IP prefixes | High for the XOR problem |
| Suffix tree | Substrings of all suffixes | O(n) | Substring queries, genome tools | Low |
| DAWG | 1 char, shared suffixes | Lowest | Static spell-check, word games | Low |

### Augmenting nodes

A trie node can carry extra data to answer richer queries in O(L):

- A **count of words passing through** the node answers "how many words start with this prefix" (prefix count).
- A **word index or the word itself** at terminal nodes avoids rebuilding strings during DFS.
- A **top-k list of suggestions** at each node makes autocomplete O(L) instead of O(L + size of subtree), at the cost of memory and update complexity.
- A **frequency** at terminal nodes ranks suggestions.

### Core patterns

**Pattern 1: dictionary with prefix check.** Implement Trie (LeetCode 208): the three operations above.

**Pattern 2: autocomplete.** Walk to the node for the prefix, then DFS the subtree collecting words (optionally limited to top k by frequency). Cost O(L + m) where m is the number of nodes visited. For huge dictionaries store the top suggestions in each node.

**Pattern 3: wildcard search** (Design Add and Search Words, LeetCode 211): for `.` DFS into every child; for a letter follow one child. Worst case explores the whole trie, so O(sigma^L) in theory but bounded by the trie size.

**Pattern 4: Word Search II** (LeetCode 212): given a board and many words, find all words that can be traced through adjacent cells. Running DFS for each word costs O(W * cells * 4^L). Instead, build a trie of all words and run one DFS from each cell, advancing in the trie as you go; the trie prunes any path that is not a prefix of some word. Remove found words (or prune empty branches) to avoid duplicates and to speed up the search.

**Pattern 5: longest common prefix** of many strings: insert all, then walk from the root while the node has exactly one child and is not end-of-word.

**Pattern 6: replace words / stream of characters** (LeetCode 648, 1032): store the dictionary (sometimes reversed) and walk it as characters arrive.

**Pattern 7: max XOR with a bitwise trie** (LeetCode 421).

## Example

### Implement Trie (insert, search, startsWith)

Python with a dict per node:

```python
class TrieNode:
    __slots__ = ("children", "end", "count")  # slots reduces per-node memory

    def __init__(self):
        self.children: dict[str, "TrieNode"] = {}
        self.end = False   # True if a stored word ends here
        self.count = 0     # how many words pass through this node


class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        node = self.root
        for ch in word:
            if ch not in node.children:
                node.children[ch] = TrieNode()
            node = node.children[ch]
            node.count += 1
        node.end = True

    def _walk(self, s: str) -> "TrieNode | None":
        node = self.root
        for ch in s:
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def search(self, word: str) -> bool:
        node = self._walk(word)
        return node is not None and node.end

    def starts_with(self, prefix: str) -> bool:
        return self._walk(prefix) is not None

    def count_prefix(self, prefix: str) -> int:
        node = self._walk(prefix)
        return node.count if node else 0


t = Trie()
for w in ["car", "card", "care", "cat", "dog"]:
    t.insert(w)
print(t.search("car"), t.search("ca"), t.starts_with("ca"), t.count_prefix("car"))
# True False True 3
```

TypeScript with a `Map`:

```ts
class TrieNode {
  children = new Map<string, TrieNode>();
  end = false;
  count = 0;
}

class Trie {
  private root = new TrieNode();

  insert(word: string): void {
    let node = this.root;
    for (const ch of word) {
      let next = node.children.get(ch);
      if (!next) {
        next = new TrieNode();
        node.children.set(ch, next);
      }
      node = next;
      node.count++;
    }
    node.end = true;
  }

  private walk(s: string): TrieNode | undefined {
    let node: TrieNode | undefined = this.root;
    for (const ch of s) {
      node = node.children.get(ch);
      if (!node) return undefined;
    }
    return node;
  }

  search(word: string): boolean {
    return this.walk(word)?.end === true;
  }

  startsWith(prefix: string): boolean {
    return this.walk(prefix) !== undefined;
  }
}
```

Complexity: each method is O(L) time. Space for n words is O(total characters) nodes in the worst case.

### Autocomplete with a DFS

```python
def autocomplete(trie: Trie, prefix: str, limit: int = 5) -> list[str]:
    node = trie._walk(prefix)
    if node is None:
        return []
    out: list[str] = []

    def dfs(n: TrieNode, path: list[str]) -> None:
        if len(out) >= limit:
            return
        if n.end:
            out.append(prefix + "".join(path))
        for ch in sorted(n.children):      # sorted gives alphabetical suggestions
            path.append(ch)
            dfs(n.children[ch], path)
            path.pop()

    dfs(node, [])
    return out

print(autocomplete(t, "ca"))  # ['car', 'card', 'care', 'cat']
```

```ts
function autocomplete(root: TrieNode, prefix: string, limit = 5): string[] {
  let node: TrieNode | undefined = root;
  for (const ch of prefix) {
    node = node.children.get(ch);
    if (!node) return [];
  }
  const out: string[] = [];
  const dfs = (n: TrieNode, path: string): void => {
    if (out.length >= limit) return;
    if (n.end) out.push(path);
    for (const ch of [...n.children.keys()].sort()) {
      dfs(n.children.get(ch)!, path + ch);
    }
  };
  dfs(node, prefix);
  return out;
}
```

Complexity: O(L + S log sigma) where S is the number of nodes visited in the subtree (the sort of child keys adds the log factor; with a 26-array it is O(L + S)). Without the `limit` the cost is the size of the subtree.

### Word Search II

```python
def find_words(board: list[list[str]], words: list[str]) -> list[str]:
    root: dict = {}
    for w in words:
        node = root
        for ch in w:
            node = node.setdefault(ch, {})
        node["$"] = w            # store the full word at the terminal node

    rows, cols = len(board), len(board[0])
    found: list[str] = []

    def dfs(r: int, c: int, parent: dict) -> None:
        ch = board[r][c]
        node = parent.get(ch)
        if node is None:
            return
        if "$" in node:
            found.append(node.pop("$"))   # pop so the word is reported once
        board[r][c] = "#"                 # mark visited in place
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and board[nr][nc] != "#":
                dfs(nr, nc, node)
        board[r][c] = ch                  # backtrack
        if not node:                      # prune exhausted branches
            parent.pop(ch)

    for r in range(rows):
        for c in range(cols):
            dfs(r, c, root)
    return found

board = [list("oaan"), list("etae"), list("ihkr"), list("iflv")]
print(sorted(find_words(board, ["oath", "pea", "eat", "rain"])))  # ['eat', 'oath']
```

```ts
function findWords(board: string[][], words: string[]): string[] {
  const root: any = {};
  for (const w of words) {
    let node = root;
    for (const ch of w) node = node[ch] ??= {};
    node.$ = w;
  }
  const rows = board.length, cols = board[0].length;
  const found: string[] = [];

  const dfs = (r: number, c: number, parent: any): void => {
    const ch = board[r][c];
    const node = parent[ch];
    if (!node) return;
    if (node.$) { found.push(node.$); delete node.$; }
    board[r][c] = "#";
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] !== "#") {
        dfs(nr, nc, node);
      }
    }
    board[r][c] = ch;
    if (Object.keys(node).length === 0) delete parent[ch];
  };

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dfs(r, c, root);
  return found;
}
```

Complexity: building the trie is O(total word length). The search is O(R * C * 3^(Lmax - 1) * 4) in the worst case (each cell starts a DFS; after the first step at most 3 unvisited neighbours), but the trie prunes dead paths heavily, so it beats running one DFS per word. Space O(total word length) for the trie plus O(Lmax) recursion.

### Max XOR of two numbers (bitwise trie)

```python
def find_maximum_xor(nums: list[int]) -> int:
    root: dict = {}
    for n in nums:
        node = root
        for i in range(31, -1, -1):
            bit = (n >> i) & 1
            node = node.setdefault(bit, {})
    best = 0
    for n in nums:
        node, cur = root, 0
        for i in range(31, -1, -1):
            bit = (n >> i) & 1
            want = 1 - bit              # prefer the opposite bit to maximise XOR
            if want in node:
                cur |= 1 << i
                node = node[want]
            else:
                node = node[bit]
        best = max(best, cur)
    return best

print(find_maximum_xor([3, 10, 5, 25, 2, 8]))  # 28 (5 XOR 25)
```

Complexity: O(32 * n) time and space.

## Pitfalls

- **Forgetting the end-of-word flag.** Returning true for `search("ca")` just because the path exists confuses a prefix with a word. Always check `end` in `search` but not in `startsWith`.
- **Array-of-26 nodes with non-lowercase input.** An uppercase letter or an apostrophe indexes out of range. Normalise input or use a map.
- **Huge memory in real use.** A Python object per node costs on the order of hundreds of bytes (dict plus object). For a million words this can reach gigabytes. Use `__slots__`, arrays, compressed tries or a plain sorted list with `bisect` when you only need prefix lookups on static data.
- **Building a new string at every DFS step** is O(L) per step. Pass a list and join once, or store the whole word at the terminal node as in Word Search II.
- **Duplicates in Word Search II.** The same word can be found via multiple paths. Remove the word from the trie when found (or use a set).
- **Not pruning in Word Search II.** Without pruning exhausted branches, runtime degrades on boards with many repeated letters.
- **Mutating the board without restoring it** during backtracking corrupts later searches.
- **Using a trie when a hash set is enough.** If you only need exact membership, a set is simpler and smaller.
- **Unicode.** Iterating a Python `str` yields code points, JavaScript `for...of` yields code points but indexing yields UTF-16 units. Be consistent.

> **Note:** If an interviewer asks for autocomplete at scale, say a trie alone is not the answer: you store top-k suggestions per node (or per prefix in a key-value store), update them asynchronously from query logs, and shard by prefix. See [[system-design/design-typeahead-leaderboard]].

## Revision questions

<details>
<summary>What is the time complexity of insert, search and startsWith in a trie, and why does it not depend on the number of words?</summary>

All three are O(L) where L is the length of the word or prefix. Each step follows exactly one edge (one character), so the number of steps equals the length of the key. How many other words are stored only affects branching, not the path length.

</details>

<details>
<summary>Why does a trie node need an end-of-word flag? What breaks without it?</summary>

Words are prefixes of other words (car is a prefix of card). The path for "car" exists whenever "card" is stored, so without the flag you could not tell whether "car" itself was inserted. `search` would wrongly return true for any prefix.

</details>

<details>
<summary>How would you solve Word Search II efficiently, and why is a trie better than running a DFS per word?</summary>

Insert all words into a trie, then run one DFS from every cell, moving down the trie in step with the board path. If the current path is not a trie prefix, stop immediately. This shares work across words that have common prefixes and prunes impossible paths early; per-word DFS repeats the same board exploration for every word. Remove found words and empty branches to avoid duplicates and speed up later searches.

</details>

<details>
<summary>Compare a standard trie, a radix tree and a hash set for storing a dictionary. When would you choose each?</summary>

A hash set is the smallest and fastest for exact membership but cannot answer prefix queries. A standard trie supports prefix queries in O(L) but spends a node per character. A radix (compressed) tree merges single-child chains, cutting node count and pointer chasing, and is the usual choice for production routing tables and prefix indexes. Choose the set for exact lookup, the standard trie for interview code and short keys, and the radix tree when memory and cache behaviour matter.

</details>

<details>
<summary>How do you find the maximum XOR of any two numbers in an array in O(n)?</summary>

Insert each number into a binary trie from the most significant bit down. For each number, walk the trie choosing the opposite bit whenever that branch exists, since a 1 in a higher bit outweighs everything below it. The XOR collected on the walk is the best partner for that number; take the maximum over all numbers. Each walk is 32 steps, so total time is O(32 n).

</details>

<details>
<summary>How would you reduce the memory use of a trie holding millions of words?</summary>

Use a compressed (radix) trie so single-child chains collapse into one edge, use compact child storage (sorted arrays or small hash maps instead of 26-slot arrays), intern the characters, pack nodes into flat integer arrays (double-array trie), or minimise a static dictionary into a DAWG that also shares suffixes. If the data is static and only needs prefix lookups, a sorted array with binary search is far smaller.

</details>

## Related

- [[hashing]] for the exact-match alternative and when a set is enough
- [[recursion-and-backtracking]] for the DFS-with-undo pattern used in Word Search II
- [[arrays-and-strings]] for string basics and immutability costs
- [[string-algorithms]] for KMP and rolling hashes, other ways to match patterns
- [[graphs-basics]] for grid DFS which Word Search II builds on
- [[trees-and-traversals]] for general tree terminology and DFS
- [[system-design/design-typeahead-leaderboard]] for autocomplete at scale
- [[system-design/search-and-indexing-at-scale]] for prefix and inverted indexes in production
