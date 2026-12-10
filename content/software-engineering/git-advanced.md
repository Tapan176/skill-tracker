---
title: "Git beyond the basics"
summary: "Rebase vs merge (every merge style), interactive rebase, reset and revert, cherry-pick, bisect, reflog recovery, stash, worktrees, hooks and conventional commits: the Git skills interviewers and teammates expect."
parent: null
order: 110
level: intermediate
tags: [git, workflow, tooling]
updated: 2026-12-09
sources:
  - https://git-scm.com/docs/git-rebase
  - https://git-scm.com/docs/git-bisect
  - https://git-scm.com/docs/git-reflog
  - https://git-scm.com/docs/git-worktree
  - https://git-scm.com/book/en/v2
  - https://www.conventionalcommits.org/en/v1.0.0/
---

## TL;DR

Git stores history as a graph of immutable **commits**; branches and `HEAD` are just movable pointers into that graph. Once you see that, advanced tools stop being scary: **merge** joins histories, **rebase** replays commits onto a new base, **reset** moves a pointer, **revert** adds an undo commit, **reflog** records where every pointer used to be (so almost nothing is truly lost), and **bisect** binary-searches history for the commit that broke something. This topic is the intermediate layer on top of [[devops/git-workflows]].

## Explained simply

### The problem, before any jargon

Basic Git (add, commit, push, pull) works fine until something unusual happens. Your branch has fallen behind `main` and the pull request shows conflicts. You committed five times with messages like "wip" and "fix typo" and want one clean commit before review. You ran a command that seemed to delete a day of work. A test that passed last month now fails and nobody knows which of 300 commits broke it. Each of these has a Git command made for it, but the commands feel dangerous until you understand what Git is actually storing. Once you have that picture, almost every "advanced" command turns out to be one of three moves: add new commits, move a label, or look up where a label used to be.

### The picture to keep in your head

Picture history as a **book of permanent pages**, with **sticky notes** marking some of them.

- Each page is a **commit**: a full snapshot of every file, plus the author, a message, and a pointer to the page (or pages) it follows, called its **parent**. Pages are never edited. The page number is a code computed from its content (the commit **ID** or **hash**, like `1a2b3c4`), so a page with a different parent or message is a different page with a different number.
- A **branch** is a sticky note with a name, like `main` or `feature`, stuck on one page. Making a commit adds a page after the current one and moves the sticky note onto it.
- **HEAD** is a little arrow saying "this is the sticky note I am using right now".
- The **reflog** is a private diary listing every page each sticky note has ever been stuck on, with times. Because pages are not thrown away straight away, an old page can almost always be found again by looking it up in this diary.

With that picture:

- **Merge** writes a new page that says "this continues from both page X and page Y". It has two parents. Nothing old changes.
- **Rebase** photocopies your pages and pastes the copies after the newest page of another branch, then moves your sticky note to the copies. The copies have the same changes but new numbers, because their parent changed.
- **Reset** peels a sticky note off and puts it on a different page.
- **Revert** writes a new page that undoes what an earlier page did.

The analogy breaks in one place: work you never committed (edited files that are not yet on any page) is not in the book at all, so the diary cannot bring it back.

### Step by step: rebasing a branch, then recovering from a mistake

Start: `main` has commits A and B. You branched from A and made C and D on `feature`. Meanwhile a teammate added E to `main`.

```text
A - B - E          (main)
 \
  C - D            (feature, HEAD)
```

1. **Update your branch with rebase.** On `feature`, run `git rebase main`. Git finds the commits on `feature` that `main` lacks (C and D), sets them aside as changes, moves the `feature` note to E, and re-applies C then D. The result is copies C' and D' with new IDs:

   ```text
   A - B - E - C' - D'   (feature)
   ```

   The history is now a straight line, and your pull request has no conflicts against `main`.

2. **Tidy it up.** `git rebase -i main` opens a list, oldest first: `pick C'`, `pick D'`. D' was only a typo fix, so you change its line to `fixup`. Git folds D' into C' and you get one commit, C'', again with a new ID.

3. **Push it.** The remote still has the old C and D, so a normal push is refused. You use `git push --force-with-lease`, which overwrites the remote branch only if nobody else has pushed to it since you last fetched. This is safe because `feature` is your own branch.

4. **Make a mistake.** Later you run `git reset --hard HEAD~1`, meaning "move my note back one page and make my files match". C'' seems to be gone.

5. **Recover.** `git reflog` shows the diary:

   ```text
   e5e5e5e HEAD@{0}: reset: moving to HEAD~1
   9f9f9f9 HEAD@{1}: rebase -i (finish): returning to refs/heads/feature
   ```

   `9f9f9f9` is C''. Run `git reset --hard 9f9f9f9` (or `git branch rescue 9f9f9f9`) and the note is back on it. Nothing was lost, because the page was still in the book.

Why could you rebase here? Because only you had C and D. If teammates had already built on them, your rewrite would leave them with the old pages while you have copies, and both versions would collide later. That is the **golden rule**: never rebase commits other people have already pulled.

### Undo commands sorted by how much they touch

There are three places your changes can live: the **working tree** (files on disk), the **staging area** or **index** (what the next commit will contain), and the **repository** (the book). The undo commands differ in which of these they change:

- `git restore --staged file`: take a file out of the staging area. Files on disk untouched.
- `git reset --soft HEAD~1`: move the branch note back one page; the changes stay staged, ready to recommit.
- `git reset --mixed HEAD~1` (the default): move the note back and unstage; changes stay on disk.
- `git reset --hard HEAD~1`: move the note back and make the files on disk match. Uncommitted edits are gone for good.
- `git revert <id>`: add a new page that undoes an old one. This is the only one safe on a shared branch, because it adds history instead of rewriting it.

### Tools for finding things

- **Cherry-pick** copies the change from one commit onto your current branch. Typical use: a bug fix landed on `main` and you need it on the `release-1.2` branch too.
- **Bisect** finds which commit broke something by halving the search each time. You mark one good and one bad commit; Git checks out the middle one; you test and say good or bad. With 1,000 commits that takes about 10 tests, because 2^10 is 1,024. `git bisect run ./test.sh` does the testing for you.
- **Stash** puts uncommitted changes in a temporary drawer; **worktrees** check out a second branch in a second folder that shares the same book.

### Commit messages that tools can read

**Conventional Commits** is a format for messages: `type(scope): description`, for example `fix(auth): reject expired refresh tokens`. `feat` means a new feature, `fix` a bug fix, and `!` or a `BREAKING CHANGE:` footer means an incompatible change. Release tools read these words to pick the next version number and write the changelog.

### When you will meet this

- Your pull request says "This branch has conflicts": rebase onto `main` (or merge `main` in) and resolve them.
- A reviewer asks for "a cleaner history": interactive rebase with `fixup` and `reword`.
- You ran `reset --hard` or a rebase went wrong: `git reflog` first, before anything else.
- "It worked in v2.3.0": `git bisect` between that tag and `HEAD`.
- A fix must go to an older release branch: `git cherry-pick -x <id>`.
- A bad commit is already on the shared `main`: `git revert`, never `reset`.

## Core idea

### The model in 60 seconds

- A **commit** is a snapshot of the whole tree plus metadata (author, message, parent commit IDs). Its ID is a hash of its content, so changing anything about a commit (message, parent, content) creates a new commit with a new ID.
- A **branch** is a file holding one commit ID. Committing moves the current branch pointer forward.
- **HEAD** points at the branch you are on (or directly at a commit, called **detached HEAD**).
- Three areas matter: the **working tree** (files on disk), the **index** or **staging area** (what the next commit will contain), and the **repository** (commits).
- A **remote** (such as `origin`) is another copy of the repository; **remote-tracking branches** like `origin/main` are your local record of where the remote branch was at last fetch.

```mermaid
gitGraph
  commit id: "A"
  commit id: "B"
  branch feature
  checkout feature
  commit id: "C"
  commit id: "D"
  checkout main
  commit id: "E"
  merge feature id: "M"
```

### Merge: every style

All of these integrate branch `feature` into `main`; they differ in the history they leave behind.

| Style | Command | Resulting history | Use when |
| --- | --- | --- | --- |
| **Fast-forward** | `git merge --ff-only feature` | Linear; `main` pointer just slides forward (only possible if `main` has no new commits) | Small branches, want linear history |
| **Three-way merge (merge commit)** | `git merge --no-ff feature` | A new commit with two parents; branch shape preserved | You want to see where a feature landed and revert it as a unit |
| **Squash merge** | `git merge --squash feature` then `git commit` | One new commit with all changes; no link to the branch commits | PRs full of "wip" commits; one commit per PR |
| **Rebase then fast-forward** | `git rebase main` on feature, then `git merge --ff-only` | Linear; feature commits are rewritten on top of `main` | Teams that want linear history but keep individual commits |
| **Octopus merge** | `git merge a b c` | One commit with 3+ parents | Rare; combining many topic branches with no conflicts |
| **Merge strategies** | `-s ort` (default since Git 2.34), `-s ours`, `-X theirs` | Controls conflict handling | `-s ours` records a merge but keeps your tree unchanged (supersede an old branch) |

A **three-way merge** uses three snapshots: the two branch tips and their **merge base** (the nearest common ancestor). For each file, if only one side changed it, take that change; if both changed the same lines, you get a **conflict** to resolve by hand.

GitHub and GitLab expose three buttons that map to the above: "Create a merge commit", "Squash and merge", "Rebase and merge". Note the last one rewrites commits (new IDs) and loses the original committer information, which matters if you signed commits.

### Rebase: replaying commits

`git rebase main` (while on `feature`) finds commits on `feature` not in `main`, saves them as patches, resets `feature` to `main`, then reapplies each patch. The commits have the same changes but **new IDs**, because their parent changed.

```mermaid
flowchart LR
  subgraph Before
    A1["A"] --> B1["B (main)"]
    A1 --> C1["C"] --> D1["D (feature)"]
  end
  subgraph After
    A2["A"] --> B2["B (main)"] --> C2["C'"] --> D2["D' (feature)"]
  end
```

The **golden rule**: never rebase commits that others have already based work on (public, shared branches). Rewriting them forces everyone else to reconcile two versions of the same commits. Rebasing your own unpushed or private feature branch is safe. If you must push a rewritten branch, use `git push --force-with-lease`, which refuses to overwrite remote commits you have not seen, unlike plain `--force`.

Useful variants:

- `git pull --rebase` (or `git config --global pull.rebase true`): fetch then rebase local commits onto upstream, avoiding noisy "Merge branch main into main" commits.
- `git rebase --onto newbase oldbase branch`: transplant a range, for example move a branch that was started from the wrong parent.
- `git rebase --abort` / `--continue` / `--skip`: control a rebase that stopped on a conflict.
- `git rebase --rebase-merges`: preserve merge commits instead of flattening them.

### Interactive rebase

`git rebase -i HEAD~5` opens an editor listing the last five commits (oldest first). You change the word at the start of each line, and Git rewrites history accordingly.

| Command | Short | Effect |
| --- | --- | --- |
| `pick` | `p` | Keep the commit as is |
| `reword` | `r` | Keep changes, edit the message |
| `edit` | `e` | Stop so you can amend or split the commit |
| `squash` | `s` | Meld into previous commit, combine messages |
| `fixup` | `f` | Meld into previous commit, discard this message |
| `drop` | `d` | Delete the commit |
| `exec` | `x` | Run a shell command after the commit (for example run tests) |
| `break` | `b` | Pause here |
| `label`, `reset`, `merge` | | Used with `--rebase-merges` to rebuild merge topology |

You can reorder lines to reorder commits. A neat workflow is **autosquash**: `git commit --fixup <sha>` creates a commit titled `fixup! <original title>`; later `git rebase -i --autosquash <base>` automatically places and marks it as `fixup`. Set `git config --global rebase.autoSquash true` to make this the default.

### Undoing things: reset, restore, revert, clean

| Goal | Command | What changes |
| --- | --- | --- |
| Unstage a file | `git restore --staged file` | Index only |
| Discard working-tree edits | `git restore file` | Working tree (irreversible for uncommitted work) |
| Move branch, keep changes staged | `git reset --soft HEAD~1` | Branch pointer only |
| Move branch, unstage changes (default) | `git reset --mixed HEAD~1` | Pointer + index |
| Move branch, throw away changes | `git reset --hard HEAD~1` | Pointer + index + working tree |
| Undo a pushed commit safely | `git revert <sha>` | Adds a new commit that inverts it |
| Fix the last commit | `git commit --amend` | Replaces the tip commit (new ID) |
| Delete untracked files | `git clean -fd` (try `-n` first) | Working tree |

Rule of thumb: **reset rewrites history (local only), revert adds history (safe for shared branches)**. To revert a merge commit you must choose which parent line to keep: `git revert -m 1 <merge-sha>`.

### Cherry-pick

`git cherry-pick <sha>` applies the change introduced by one commit on top of the current branch, creating a new commit. Use it to backport a bugfix to a release branch (`git cherry-pick -x <sha>` appends "(cherry picked from commit ...)" to the message), or to grab a range: `git cherry-pick A..B` (excludes A). Cherry-picked commits are copies; if you later merge the original branch, Git usually handles the duplication but can produce conflicts. Overuse is a smell that your branching strategy is off.

### Stash

`git stash push -m "wip login"` saves tracked changes and cleans the tree; `-u` includes untracked files; `git stash list`, `git stash pop` (apply and drop), `git stash apply` (apply and keep), `git stash branch name` (create a branch from the stash). It is a quick context switch tool, but worktrees (below) are often better for longer interruptions.

### Worktrees

`git worktree add ../hotfix hotfix/1.2` checks out another branch in a **second directory** that shares the same `.git` object store. You can run a long test suite on one branch while editing another, or review a PR without stashing. Commands: `git worktree list`, `git worktree remove ../hotfix`. A branch can be checked out in only one worktree at a time. AI coding agents commonly use worktrees to work on several tasks in parallel without trampling each other.

### Reflog: the safety net

The **reflog** is a local journal of every position `HEAD` (and each branch) has been at: commits, resets, rebases, checkouts. `git reflog` shows entries like `HEAD@{3}`. After a bad `reset --hard` or botched rebase, find the old commit and restore: `git reset --hard HEAD@{4}` or `git branch rescue <sha>`. Reflog entries expire (default about 90 days for reachable, 30 days for unreachable commits) and are **local only**: they do not exist on the remote and are not cloned. Unreachable commits are eventually removed by `git gc`.

### Bisect: find the commit that broke it

`git bisect` does a binary search over history. You tell Git one **bad** commit (usually current) and one **good** commit (an old working one); it checks out the midpoint, you test and say good or bad, and after about log2(N) steps it names the first bad commit. For 1,000 commits that is about 10 tests.

```mermaid
flowchart TD
  S["bisect start: bad=HEAD, good=v1.0"] --> M["Git checks out midpoint"]
  M --> T{"Test passes?"}
  T -- yes --> G["git bisect good"]
  T -- no --> B["git bisect bad"]
  G --> M
  B --> M
  M --> F["Done: first bad commit found"]
```

Automate it with `git bisect run ./test.sh`: the script must exit 0 for good, 1-127 (except 125) for bad, and 125 to skip an untestable commit. Related tools: `git blame -L 10,20 file` (who last changed lines), `git log -S"symbol"` (pickaxe: commits that added or removed a string), `git log -G"regex"`, and `git log --follow file`.

### Hooks, rerere and other helpers

- **Hooks** are scripts in `.git/hooks` (not versioned). Common: `pre-commit` (lint, format), `commit-msg` (validate message), `pre-push` (run tests). Share them with tools like **pre-commit**, **Husky** or **lefthook**, or set `core.hooksPath`. Client hooks can be bypassed (`--no-verify`), so enforce the same checks in CI.
- **rerere** ("reuse recorded resolution"): `git config rerere.enabled true` makes Git remember how you resolved a conflict and replay it, useful for long-lived rebases.
- **Sparse checkout** and **partial clone** (`--filter=blob:none`) help with huge monorepos.
- **Signed commits** (`commit.gpgsign`, SSH or GPG signing) prove authorship; GitHub shows a "Verified" badge.
- **`git switch` and `git restore`** (Git 2.23+) split the overloaded `git checkout` into clearer commands.

### Conventional Commits

**Conventional Commits** is a lightweight convention (spec v1.0.0) for commit messages: `type(scope): description`, optional body, optional footers.

```text
feat(auth): add refresh token rotation

Rotates the refresh token on every use and revokes the old one.

BREAKING CHANGE: /token now returns a new refresh_token field that clients must store.
Closes #482
```

| Type | Meaning | SemVer effect |
| --- | --- | --- |
| `feat` | New feature | MINOR |
| `fix` | Bug fix | PATCH |
| `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert` | Everything else (common set from the Angular convention) | none |
| `!` after type or `BREAKING CHANGE:` footer | Incompatible change | MAJOR |

Tools such as semantic-release, release-please and commitlint read these messages to compute version numbers and generate changelogs automatically. Good messages also follow the older rules: a subject of roughly 50 characters in the imperative mood ("add", not "added"), a blank line, then a body that explains **why**, since the diff already shows **what**.

## Example

### 1. Clean up a messy branch before opening a PR

```bash
git log --oneline main..HEAD          # see what is on the branch
# 9c1d2e3 fix typo
# 5b7a8f1 wip
# 1a2b3c4 add search endpoint
git rebase -i main
```

Editor contents, changed to:

```text
pick 1a2b3c4 add search endpoint
fixup 5b7a8f1 wip
fixup 9c1d2e3 fix typo
```

```bash
git log --oneline main..HEAD
# 7d8e9f0 add search endpoint        <- one tidy commit with a new ID
git push --force-with-lease            # safe overwrite of your own PR branch
```

### 2. Recover from a bad hard reset

```bash
git reset --hard HEAD~3               # oops, lost three commits
git reflog
# a1b2c3d HEAD@{0}: reset: moving to HEAD~3
# f4e5d6c HEAD@{1}: commit: add invoice export     <- the lost tip
git reset --hard f4e5d6c               # or: git branch rescue f4e5d6c
```

### 3. Automated bisect

```bash
cat > /tmp/check.sh <<'SCRIPT'
#!/usr/bin/env bash
npm ci --silent && npm test --silent -- billing   # exit 0 = good, non-zero = bad
SCRIPT
chmod +x /tmp/check.sh

git bisect start
git bisect bad HEAD
git bisect good v2.3.0
git bisect run /tmp/check.sh
# ... prints: 3e4f5a6b7c is the first bad commit
git bisect reset                       # return to your original branch
```

If a commit cannot build, the script should `exit 125` so bisect skips it.

## Pitfalls

- **Rebasing shared branches.** Rewriting commits others have pulled causes duplicate commits and painful conflicts. Rebase only private work; use `--force-with-lease`, never bare `--force`.
- **`git reset --hard` with uncommitted work.** Uncommitted changes are not in the reflog and cannot be recovered. Commit or stash first; `git stash` also protects against surprise.
- **Resolving conflicts by taking "ours" blindly.** During a rebase, "ours" and "theirs" are swapped relative to a merge ("ours" is the branch you are rebasing onto). Read the diff and run tests.
- **Squash-merging then continuing on the same branch.** The squash commit is unrelated to your original commits, so Git sees them as new and conflicts reappear. Delete the branch after a squash merge and start fresh from main.
- **Committing secrets, then deleting them.** The secret stays in history and in clones. Rotate the credential first; only then consider rewriting history with `git filter-repo` (the modern replacement for `filter-branch`).
- **Huge "fix stuff" commits.** They defeat bisect and revert. Keep commits atomic: one logical change that builds and passes tests.
- **Trusting hooks as enforcement.** Hooks are local and skippable. Duplicate the checks in CI.
- **Cherry-picking instead of fixing branching.** Constant backports usually mean release branches have drifted; consider trunk-based development.

> **Note:** Nothing in Git is deleted immediately. Committed work almost always survives in the reflog for weeks; uncommitted and unstaged work is the exception. When in doubt, make a backup branch (`git branch backup`) before any history-rewriting command.

## Revision questions

<details>
<summary>What is the difference between git merge and git rebase, and when would you pick each?</summary>

Merge joins two histories with a new commit that has two parents, preserving exactly what happened. Rebase replays your commits on top of another base, producing new commits and a linear history. Use rebase to update a private feature branch and tidy it before review; use merge (or squash merge) to integrate into shared branches. Never rebase commits that others have already built on.

</details>

<details>
<summary>Explain git reset --soft, --mixed and --hard. How is git revert different?</summary>

All three move the current branch pointer to the target commit. `--soft` leaves the index and working tree alone (changes stay staged), `--mixed` (default) resets the index but keeps working-tree changes, `--hard` resets everything and discards changes. `revert` does not move history backwards: it creates a new commit that applies the inverse of an earlier commit, so it is safe on shared branches.

</details>

<details>
<summary>You ran git reset --hard and lost commits. How do you get them back?</summary>

Run `git reflog` to find the commit ID `HEAD` pointed at before the reset, then `git reset --hard <sha>` or `git branch rescue <sha>`. This works for committed work (until reflog expiry and gc). Uncommitted changes that were never staged or stashed are not recoverable this way.

</details>

<details>
<summary>How does git bisect work, and how would you automate it?</summary>

It binary-searches the commits between a known good and known bad commit, checking out the midpoint each time; you mark it good or bad until Git reports the first bad commit, in about log2(N) steps. Automate with `git bisect run <cmd>`, where exit code 0 means good, 1 to 127 (except 125) means bad, and 125 means skip.

</details>

<details>
<summary>What does git push --force-with-lease do and why is it preferred over --force?</summary>

It only overwrites the remote branch if the remote still points at the commit your local remote-tracking branch expects. If a teammate pushed in the meantime, the push is rejected instead of silently destroying their commits.

</details>

<details>
<summary>What is a Conventional Commit, and what does it enable?</summary>

A message in the form `type(scope): description` with optional body and footers, where `feat` maps to a MINOR release, `fix` to PATCH, and `!` or a `BREAKING CHANGE:` footer to MAJOR. It lets tools generate changelogs, compute semantic versions and trigger releases automatically, and makes history easier to scan.

</details>

## Related

- [[devops/git-workflows]] for branching strategies such as GitHub Flow, Git Flow and trunk-based development
- [[code-review-collaboration]] for writing small, reviewable pull requests
- [[devops/ci-cd-pipelines]] for running the checks that hooks cannot enforce
- [[devops/github-actions]] for automating releases from conventional commits
- [[testing-strategy]] for the test suite that makes `git bisect run` useful
- [[ai-productivity/agentic-coding-workflow]] for worktrees and branches when running coding agents in parallel
