---
title: "Collaborative editing: OT and CRDTs"
summary: "How several people edit the same document at once without losing work: operational transformation, the CRDT families (counters, registers, sets, sequences), Yjs and Automerge, and local-first sync."
parent: null
order: 70
level: advanced
tags: [realtime, crdt, ot, collaboration, local-first]
updated: 2026-12-09
sources:
  - https://crdt.tech/
  - https://docs.yjs.dev/
  - https://automerge.org/docs/hello/
  - https://www.inkandswitch.com/essay/local-first/
  - https://hal.inria.fr/inria-00555588/document
  - https://arxiv.org/abs/2409.14252
---

## TL;DR

When two people edit the same text at the same time, their edits cross on the network and must be merged so that everyone ends up with the same document. **Operational transformation (OT)** rewrites incoming operations against concurrent ones, usually with a central server ordering them. **CRDTs (conflict-free replicated data types)** are data structures designed so that replicas merge automatically in any order, which makes peer-to-peer and offline editing natural. Yjs and Automerge are the mainstream CRDT libraries; Google Docs is the classic OT system.

## Explained simply

### The problem, before any jargon

In a shared document, every person must see their own typing instantly. Waiting for a server round trip before a letter appears would feel awful. So each person edits their own copy first, then sends the edit to everyone else.

That creates a problem. Two people can edit at the same moment, each without having seen the other's change yet. The edits cross on the network. If each side just replays the other's edit exactly as it was written, the copies can end up different, or an edit can land in the wrong place.

Here is the smallest example. The document is `cat`. Alice adds an `s` at position 3 (counting from 0), making `cats`. At the same instant Bob deletes the letter at position 0, making `at`. Bob then receives "insert `s` at position 3". But his text is now only 2 letters long, so position 3 does not exist, or points to the wrong place. The number 3 meant something in Alice's version and means something else in Bob's.

A good solution must guarantee three things:

- **Convergence**: once everyone has received everything, all copies are identical.
- **Causality**: if an edit was made after seeing another edit, everyone applies them in that order.
- **Intention**: the result matches what each person meant. Alice's `s` still ends the word.

Two words you will see everywhere: a **replica** is one copy of the document (a browser tab, a phone, a server), and two edits are **concurrent** when neither author had seen the other's edit yet.

### The picture to keep in your head

Imagine two people with photocopies of a shopping list, each marking changes on a plane with no contact.

- **Operational transformation (OT)** is a clerk who collects everyone's scribbles later. For each one the clerk says: "Bob already crossed out line 1, so Alice's note about line 3 now belongs on line 2." The edits keep their position numbers, and the clerk rewrites the numbers.
- A **CRDT** (conflict-free replicated data type) is a list where every line has a permanent ID written next to it, and a crossed-out line stays in the list, just hidden. Edits say "put this line after the line with ID 7", never "put this at position 3". IDs never shift, so photocopies can be combined in any order, even twice, and always give the same list. No clerk is needed.

### Step by step: the same conflict, solved both ways

Start with `cat`. Alice inserts `s` at the end. Bob deletes the `c`.

**With OT** (a central server decides the order):

1. Server receives Alice's `insert(3, "s")` first, giving `cats`.
2. Server receives Bob's `delete(0)`, which was based on the old version. It transforms it against Alice's edit: Alice inserted at 3, which is after 0, so Bob's operation is unchanged. Result `ats`.
3. Bob's screen is already `at`. He receives Alice's edit, transformed against his own: his delete at 0 comes before 3, so everything after it shifted left by one. `insert(3, "s")` becomes `insert(2, "s")`. Result `ats`.
4. Alice's screen is `cats`. She receives `delete(0)` unchanged. Result `ats`.

Everyone ends on `ats`.

**With a sequence CRDT** (each letter has an ID):

1. Every letter has an ID of the form (replica, counter): `c(A,1)`, `a(A,2)`, `t(A,3)`.
2. Alice's insert says: "new letter `s` with ID (A,4), placed after the letter with ID (A,3)".
3. Bob's delete says: "mark the letter with ID (A,1) as deleted". The letter stays in the list as a hidden **tombstone**, because someone else's edit might still refer to it.
4. Each side receives the other's message. Neither message mentions positions, so no rewriting is needed. The full list is `c(deleted) a t s`, which shows as `ats`.

You can reproduce this with the Yjs library: two documents, concurrent edits, exchange updates in either order, and both print `ats`.

### The building blocks of CRDTs

A CRDT merges by a rule that gives the same answer in any order. Small ones you will meet:

- **G-Counter** (grow-only counter): each replica owns one slot and only raises its own slot. Merge takes the larger number per slot; the value is the sum. If A has `{A:3, B:0}` and B has `{A:0, B:2}`, the merge is `{A:3, B:2}`, value 5. Merging again changes nothing.
- **LWW-Register** (last writer wins): one value plus a timestamp, the newest wins. Simple, but when two people write at once, one write is silently lost.
- **OR-Set** (observed-remove set): each add gets a unique tag, and a remove deletes only the tags it has seen. A concurrent add on another replica survives.
- **Sequence CRDTs** (RGA, YATA used by Yjs, Fugue) are the ones for text, as in the cat example. They differ in how they order two inserts at the same spot and how they avoid interleaving two people's words letter by letter.

### OT or CRDT?

OT is compact and mature (Google Docs, Etherpad), but it practically needs a central server to give one order, and every pair of operation types needs a transform rule. CRDTs work offline and peer to peer, because correctness lives in the data structure, but they carry extra metadata (an ID per character, plus tombstones) that libraries compress heavily.

CRDTs do not enforce rules like "the balance never goes below zero" or "only one person can book the last seat". Rules like that still need a server check.

### How you will use this

- Building a shared editor? Use a library: **Yjs** (shared text, arrays, maps, with editor bindings) or **Automerge** (a JSON-like document with full history). Do not write your own merge.
- Cursors, names and "who is typing" do not belong in the document. Send them as short-lived presence data, see [[presence-and-fanout]].
- Plan for growth: tombstones and history accumulate, so use the library's garbage collection or snapshots for long-lived documents.
- Still authenticate and validate updates on your server. Merging being automatic does not mean every update is trustworthy.
- Offline-first apps (the "local-first" idea: the main copy lives on the user's device and the network only syncs it) are the natural home for CRDTs.

## Core idea

### The problem: concurrent edits

Take the document `"cat"`. Alice inserts `"s"` at index 3 (making `"cats"`). At the same moment Bob deletes the character at index 0 (making `"at"`). Each applies their own edit locally first, because the UI must feel instant, then sends it to the other. If Alice applies Bob's `delete(0)` naively she gets `"ats"`, which is correct. But Bob applying Alice's `insert(3, "s")` to `"at"` is out of range or lands in the wrong place, because Bob's text is now shorter and the index 3 no longer means what Alice meant. Positions shift when other edits happen first.

The goals of any collaborative-editing algorithm are the classic three:

- **Convergence**: after all operations are delivered, every replica holds the same document.
- **Causality preservation**: if edit B was made after seeing edit A, everyone applies A before B.
- **Intention preservation**: the result matches what each user meant (Alice's "s" is still at the end of the word, not in the middle of it).

A **replica** is one copy of the document (a browser tab, a phone, a server). **Concurrent** operations are ones where neither author had seen the other's edit when they made their own; they are not ordered by time but by knowledge ("happened-before").

### Approach 1: Operational transformation (OT)

OT keeps operations as position-based edits, such as `insert(pos, char)` and `delete(pos)`. Before applying a remote operation, a replica **transforms** it against the local operations that were concurrent with it, adjusting positions so the intent survives.

For a pair of concurrent operations `a` and `b`, define `transform(a, b)` that returns a version of `a` to apply after `b`. The correctness requirement is the diamond property (called **TP1**): applying `a` then `transform(b, a)` must equal applying `b` then `transform(a, b)`.

```mermaid
sequenceDiagram
  participant A as Alice
  participant S as Server
  participant B as Bob
  A->>S: insert 3 "s" based on rev 5
  B->>S: delete 0 based on rev 5
  S->>S: order: Alice first at rev 6
  S->>S: transform Bob's op against Alice's op, becomes rev 7
  S-->>A: ack rev 6 and Bob's transformed op rev 7
  S-->>B: Alice's op transformed against Bob's, rev 6 and ack rev 7
```

Practical OT systems (Google Docs, the older Google Wave, Etherpad, ShareDB for JSON documents) use a **central server** as the single ordering point. Clients send an operation tagged with the revision it was based on; the server transforms it against everything committed since, assigns the next revision number and broadcasts. This avoids the need for the notoriously hard **TP2** property (transform functions that stay correct when three or more peers transform in different orders). Fully peer-to-peer OT algorithms were repeatedly published and then found to be incorrect, which is a major reason people moved to CRDTs.

OT pros: compact operations, no per-character metadata, mature in production for rich text. Cons: the transform functions grow quadratically in the number of operation types (every pair needs a rule), a server is effectively required, and offline editing for long periods means transforming huge operation histories.

### Approach 2: CRDTs

A **CRDT** is a data type whose merge function makes replicas converge without coordination. There are two styles:

- **State-based (CvRDT, convergent)**: replicas send their whole state (or a delta of it). The state forms a **join-semilattice**: a **merge** function that is commutative (`a ∪ b = b ∪ a`), associative and idempotent (merging the same state twice changes nothing). Because of that, messages can be reordered, duplicated or dropped and replicas still converge.
- **Operation-based (CmRDT, commutative)**: replicas send operations. Operations must commute (order does not matter for concurrent ones), and the transport must deliver each operation exactly once and in causal order.

The mental shortcut: CRDT correctness is built into the data structure, not into a central referee. That is why the same document can sync via a server, peer-to-peer, a USB stick or a file in Dropbox.

### Building blocks: the CRDT type zoo

Each type below is a small, real CRDT you will meet in interviews and in libraries.

#### G-Counter (grow-only counter)

Each replica `i` owns one slot in a vector. It only increments its own slot. The value is the sum of all slots; merge takes the element-wise maximum.

```text
A: {A:3, B:0}   B: {A:0, B:2}
merge -> {A:3, B:2}   value = 5
```

Use when: counting likes, page views, event totals. It cannot decrease.

#### PN-Counter (positive-negative counter)

Two G-Counters: one for increments (P) and one for decrements (N). Value = sum(P) minus sum(N). Use for counters that go both ways, such as inventory adjustments. It can go negative, so it cannot enforce a "never below zero" invariant on its own.

#### LWW-Register (last-writer-wins register)

Holds one value with a timestamp. Merge keeps the value with the larger timestamp; ties are broken deterministically (for example by replica id). Simple and cheap, but **it silently discards one of two concurrent writes**, and wall clocks can be wrong, so systems use a **Lamport clock** (a counter that increases past any timestamp it has seen) or a **hybrid logical clock** instead. Use for single-value fields such as a profile name or a shape's colour.

#### MV-Register (multi-value register)

Keeps all concurrent values and lets the application resolve them (this is how Amazon's Dynamo shopping cart exposed conflicts as "siblings"). It uses **version vectors** to know which writes were concurrent. Use when losing a write is unacceptable and the app can merge.

#### G-Set, 2P-Set, OR-Set

- **G-Set**: add only; merge is union.
- **2P-Set**: a G-Set of added items plus a G-Set of removed items ("tombstones"); once removed, an element can never be re-added.
- **OR-Set (observed-remove set)**: every add gets a unique tag; remove deletes only the tags the remover has seen. A concurrent add on another replica survives ("add wins"). This is the usual choice for real sets, such as a list of members.

#### Maps and JSON CRDTs

A **map CRDT** is a map whose values are themselves CRDTs (a register, a counter, a nested map). Automerge and Yjs both expose JSON-like documents built this way. Deleting a key concurrently with updating it has to be defined by the library (usually update-wins or add-wins).

#### Sequence CRDTs (for text and lists)

This is the hard and interesting family. Instead of numeric positions, each character gets a **unique, immutable identity** and a rule for where it sits relative to others.

- **RGA (Replicated Growable Array)**: each inserted element records the id of the element it was inserted **after**. Ids are `(lamport counter, replica id)`. Concurrent inserts after the same element are ordered by id (higher first). Deletes leave a **tombstone** (the element stays, marked invisible) because other replicas may still reference it as an anchor.
- **Logoot / LSEQ**: each character gets a **fractional position identifier** between its neighbours (for example `0.5` between `0` and `1`). No tombstones, but identifiers can grow long.
- **Treedoc**: positions are paths in a binary tree.
- **YATA (used by Yjs)**: items store both the left and right origin at insertion time, which gives stronger interleaving guarantees (two users typing words at the same spot do not get their letters interleaved) and good performance.
- **Fugue / Eg-walker (recent research)**: Fugue is a sequence CRDT designed to minimise interleaving anomalies; **Eg-walker** (Gentle and Kleppmann, 2024-2025) stores operations as an event graph like OT and builds CRDT structure only temporarily while merging, giving small memory and fast load.

```mermaid
flowchart LR
  H["head"] --> C["c (A,1)"]
  C --> A["a (A,2)"]
  A --> T["t (A,3)"]
  T --> X["s (B,4) inserted after t"]
  A -.-> D["deleted char kept as tombstone"]
```

The cost of sequence CRDTs is metadata: every character carries an id and sometimes a tombstone. Modern libraries compress this heavily (Yjs merges runs of consecutive characters into one item; Automerge uses a columnar binary format), so a long document remains manageable.

### OT vs CRDT at a glance

| Aspect | OT | CRDT |
| --- | --- | --- |
| Central server needed | Practically yes | No (server optional) |
| Offline and peer-to-peer | Hard | Natural |
| Per-character metadata | Small | Larger (compressed in practice) |
| Algorithm complexity | In the transform functions (n squared rules) | In the data structure design |
| Deleting history | Easy to truncate after ack | Tombstones; needs garbage collection |
| Typical users | Google Docs, Etherpad, ShareDB | Yjs, Automerge, Loro, Figma-style custom designs |

### Yjs and Automerge in practice

**Yjs** is a JavaScript CRDT framework using YATA. It gives shared types (`Y.Text`, `Y.Array`, `Y.Map`, `Y.XmlFragment`), a binary update format, and ready providers: `y-websocket`, `y-webrtc`, `y-indexeddb` for offline storage, and bindings for ProseMirror, Tiptap, Lexical, CodeMirror, Monaco and Quill. The **awareness protocol** carries ephemeral state (cursors, names) that is not part of the document history.

**Automerge** (Ink & Switch) is a JSON-document CRDT with a Rust core compiled to WebAssembly and bindings for JavaScript, Rust and other languages. It stores the full change history, supports branching and merging like Git, and has a sync protocol (`automerge-repo`) with network and storage adapters.

Others to recognise: **Loro** (Rust, rich text and movable trees), **Diamond Types** (very fast text CRDT), and hosted layers such as **Liveblocks** and **PartyKit** (now part of Cloudflare) that run rooms on top of CRDT libraries.

### Beyond text: moves, trees and presence

- **Move operations**: moving a list item as delete plus insert duplicates it under concurrency. A **movable list/tree CRDT** (Loro, Automerge) tracks identity across moves.
- **Tree moves**: moving a folder into its own descendant under concurrency can create cycles; Kleppmann's tree-move algorithm undoes and redoes operations to keep trees valid.
- **Presence/cursors**: do not put cursors in the CRDT history. Send them ephemerally (Yjs awareness, see [[presence-and-fanout]]) and anchor cursors to character ids ("relative positions") so they survive remote edits.
- **Undo**: undo must reverse only your own operations, not everyone's. Yjs `UndoManager` tracks per-origin changes.

### Local-first software

The **local-first** idea (Ink & Switch, 2019) says the primary copy of the data lives on the user's device and the network is for sync, not for permission to work. The seven ideals include fast (no spinners), multi-device, offline, collaboration, longevity, privacy and user control. CRDTs are the common enabler. Today's **sync engines** (Replicache and successors such as Zero, ElectricSQL, PowerSync, Jazz, TinyBase) package the same idea around databases rather than documents. Many of them are not pure CRDTs; some use server reconciliation instead (the server stays authoritative and clients rebase pending mutations), which allows enforcing business rules.

## Example

### 1. G-Counter and OR-Set merge in TypeScript

```ts
// G-Counter: one slot per replica, merge = element-wise max
type GCounter = Record<string, number>;

const inc = (c: GCounter, id: string): GCounter => ({ ...c, [id]: (c[id] ?? 0) + 1 });
const value = (c: GCounter) => Object.values(c).reduce((a, b) => a + b, 0);
const merge = (a: GCounter, b: GCounter): GCounter => {
  const out: GCounter = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
};

let a: GCounter = {}, b: GCounter = {};
a = inc(inc(a, "A"), "A");   // A counted 2
b = inc(b, "B");              // B counted 1
console.log(value(merge(a, b)));                 // 3
console.log(value(merge(merge(a, b), merge(b, a)))); // 3 (idempotent, commutative)
```

### 2. Two Yjs documents converging

```ts
import * as Y from "yjs";

const docA = new Y.Doc();
const docB = new Y.Doc();
docA.getText("t").insert(0, "cat");
Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA)); // B starts with "cat"

// Concurrent, offline edits
docA.getText("t").insert(3, "s");      // Alice: "cats"
docB.getText("t").delete(0, 1);        // Bob:   "at"

// Exchange updates in any order
Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

console.log(docA.getText("t").toString()); // "ats"
console.log(docB.getText("t").toString()); // "ats"
```

### 3. Worked OT transform

Base text `"cat"`. Op `a = insert(3,"s")`, op `b = delete(0)`.

- Server applies `a` first: `"cats"`. Transform `b` against `a`: `a` inserted at index 3, after `b`'s index 0, so `b` is unchanged: `delete(0)` gives `"ats"`.
- Client of `b` already has `"at"`. It receives `a` transformed against `b`: `b` deleted index 0 which is before 3, so `a` becomes `insert(2,"s")`, giving `"ats"`.

Both paths end at `"ats"`, which is the diamond property in action.

## Pitfalls

- **Using LWW everywhere.** It never errors, but concurrent edits to the same field lose data silently. Use sequence or multi-value types where edits must merge.
- **Wall-clock timestamps.** Clock skew makes "last" wrong. Use Lamport or hybrid logical clocks.
- **Unbounded tombstones and history.** Documents grow forever unless you garbage collect (Yjs `gc`, snapshots) or compact; plan for it before long-lived documents.
- **Assuming CRDTs enforce invariants.** A PN-Counter can go negative; two users can both book the last seat. Invariants such as uniqueness or balances need coordination or a server check.
- **Syncing cursors through the document.** It bloats history and conflicts. Use awareness/presence channels.
- **Interleaving anomalies.** Naive sequence CRDTs can interleave two users' concurrent words letter by letter; choose an algorithm (YATA, Fugue) that handles it.
- **Treating the server as optional for security.** Peer-to-peer merge means any peer can send a malicious or oversized update; authenticate, authorise per document, and validate or size-limit updates.
- **Schema changes.** Evolving a CRDT document's structure while old clients still write needs explicit versioning.

> **Note:** "Eventually consistent" in CRDT terms is **strong eventual consistency**: replicas that have received the same set of updates are in the same state, with no rollback ever needed.

## Revision questions

<details>
<summary>Why can't you just use array indices for concurrent text edits?</summary>

Indices are relative to a particular document state. A concurrent insert or delete shifts them, so the same index points to a different place on another replica and the intent is lost. OT fixes this by transforming indices against concurrent ops; CRDTs avoid indices and give each element a stable unique id.

</details>

<details>
<summary>How does operational transformation work, and why do most OT systems use a central server?</summary>

Operations are position-based, and a remote op is transformed against concurrent local ops so that applying them in either order gives the same result (TP1). A central server gives a single total order, which avoids the very difficult TP2 requirement needed for peer-to-peer OT.

</details>

<details>
<summary>What properties must a state-based CRDT merge function have, and why?</summary>

It must be commutative, associative and idempotent (a join over a semilattice). Then messages can arrive reordered, duplicated or late and all replicas still converge to the same state.

</details>

<details>
<summary>Explain G-Counter, PN-Counter, LWW-Register and OR-Set and when each fits.</summary>

G-Counter: per-replica slots, merge by max, grow-only (views). PN-Counter: two G-Counters for increments and decrements. LWW-Register: single value, highest timestamp wins, loses concurrent writes. OR-Set: adds carry unique tags and removes delete only observed tags, so a concurrent add survives; good for membership lists.

</details>

<details>
<summary>How does a sequence CRDT such as RGA or YATA place and delete characters?</summary>

Each character has a unique id (Lamport counter plus replica id) and records its neighbour at insert time. Concurrent inserts at the same spot are ordered deterministically by id. Deletes only mark the item as a tombstone so later inserts can still anchor to it; garbage collection removes tombstones no one can reference.

</details>

<details>
<summary>When would you choose OT over a CRDT, or neither?</summary>

OT when you already have a central server, compact operations matter and offline use is short. CRDTs for offline-first, peer-to-peer or multi-device sync. Neither (server-authoritative mutations with rebasing) when business invariants such as balances or unique bookings must hold.

</details>

## Related

- [[websockets-protocol]] for the transport most editors use to ship updates
- [[presence-and-fanout]] for cursors, awareness and room fan-out
- [[scaling-websockets]] for running many document rooms across servers
- [[realtime-managed-services]] for hosted sync and room services
- [[backend/distributed-systems-cap]] for consistency trade-offs behind CRDTs
- [[system-design/consistency-models]] for strong versus eventual consistency
- [[system-design/idempotency-exactly-once]] for why idempotent merges tolerate duplicates
