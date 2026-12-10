---
title: "Git and branching workflows"
summary: "How Git stores history (commits, branches, HEAD), merging vs rebasing, tags and releases, and the team workflows built on them: feature branches with pull requests, GitHub Flow, Git Flow and trunk-based development."
parent: null
order: 30
level: beginner
tags: [devops]
updated: 2026-12-09
sources:
  - https://git-scm.com/docs
  - https://git-scm.com/book/en/v2
  - https://docs.github.com/en/get-started/using-github/github-flow
  - https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
  - https://trunkbaseddevelopment.com/
  - https://nvie.com/posts/a-successful-git-branching-model/
  - https://semver.org/
  - https://www.conventionalcommits.org/en/v1.0.0/
---

## TL;DR

**Git** records your project as a chain of **commits** (snapshots), and a **branch** is just a movable label pointing at one commit. You combine work by **merging** (keeps history as it happened) or **rebasing** (rewrites your commits on top of the latest main for a straight line). **Tags** mark releases. A **branching workflow** is the team agreement on how branches flow into `main`; for teams doing CI/CD the modern default is short-lived feature branches merged quickly through pull requests (**GitHub Flow**, close to **trunk-based development**), while long-lived **Git Flow** suits only products with several supported releases.

## Explained simply

### The problem, before any jargon

Three people work on the same web shop. One adds a cart, one fixes a price bug, one starts a checkout page that will take a week. Without a system they email zip files, overwrite each other's work, and nobody can answer "what exactly was live last Tuesday?" or "which change broke the prices?"

**Git** solves the storage half: it keeps every saved version of the project and lets people work on separate lines of changes, then combine them. A **branching workflow** solves the people half: it is the team's agreement on how those separate lines flow back into the shared version, and when that version gets released.

### The picture to keep in your head

Think of a photo album for a book you are writing with friends.

- Every time you finish a piece of work, you photograph the whole manuscript and glue the photo in with a short note. That photo is a **commit**: a snapshot of the whole project plus author, message and time. Each photo also records which photo came before it, its **parent**. Photos are labelled with a fingerprint of their contents called a **SHA** (such as `3f2a1c0`). Change an old photo and every fingerprint after it changes, so history cannot be quietly edited.
- A **branch** is a sticky note saying "the cart work is at this photo". When you add a photo on that branch, the sticky note moves to it. Sticky notes are free, so you make one per task. `main` is just the sticky note everyone agrees is the shared version.
- **HEAD** is a pin meaning "you are here", usually stuck to the branch you are on.
- Before a photo goes in the album you lay out the pages you want in it. That table is the **staging area**: `git add` puts changes on the table, `git commit` takes the photo.
- A **remote** (normally called `origin`, for example on GitHub) is a copy of the album somewhere else. `git push` sends your photos there, `git fetch` brings theirs back, `git pull` fetches and then combines.
- A **tag** is a gold star on one photo labelled `v1.5.0`. Unlike a sticky note, it never moves.

### Step by step: two lines of work, then combine them

Start with a repo whose `main` has two commits: `3f2a1c0 chore: initial commit` and `8b7d9e2 feat: add cart`.

1. `git switch -c feat/checkout` creates a new sticky note at `8b7d9e2` and moves HEAD to it.
2. You commit `feat: add checkout`. Call it C. The `feat/checkout` note moves to C. `main` stays at `8b7d9e2`.
3. Meanwhile someone commits `fix: price rounding` on main, at `1c4e5a7`. Now the two lines have **diverged**: both grew from `8b7d9e2` in different directions.

| Branch | Points at | Its history |
| --- | --- | --- |
| main | `1c4e5a7` fix | initial, cart, fix |
| feat/checkout | C checkout | initial, cart, checkout |

Now you must combine them. Two choices:

4a. **Merge**: on main, `git merge feat/checkout`. Git creates a new **merge commit** with *two* parents (the fix and C). Nothing is rewritten; the album shows the two lines joining.

4b. **Rebase**: on feat/checkout, `git rebase main`. Git lifts your checkout commit off and replays it on top of the fix, producing a *new* commit with a new SHA, `d93b0f1`. The old C is discarded. Then `git switch main && git merge --ff-only feat/checkout` simply slides main's note forward to `d93b0f1`. Sliding a note forward without creating a merge commit is called a **fast-forward**.

5. With the rebase route, `git log --oneline --graph` shows one straight line:

```text
* d93b0f1 (HEAD -> main, feat/checkout) feat: add checkout
* 1c4e5a7 fix: price rounding
* 8b7d9e2 (feat/cart) feat: add cart
* 3f2a1c0 chore: initial commit
```

Rule of thumb: merging keeps history exactly as it happened; rebasing makes it read as one clean story, at the cost of rewriting your commits.

### Why rebasing shared work is dangerous

Rebasing throws away the old photos and makes new ones. If a teammate already copied your old C and built on it, their work now hangs off a photo that no longer exists in your album. So the **golden rule**: only rebase commits nobody else has based work on, typically your own branch before review. After rebasing a branch you already pushed, the remote will reject a normal push, and you use `git push --force-with-lease`, which refuses if someone else pushed in the meantime.

### How the workflows differ

All common workflows build on the **feature branch** habit: each change gets its own branch and reaches main through a **pull request** (PR), where teammates review it and automated tests (**CI**) run. They differ in how long branches live.

- **GitHub Flow**: only `main` lives long and is always deployable. Branch, commit, open a PR, get approval and green CI, merge, deploy. The default for most web teams.
- **Trunk-based development**: everyone merges into main (the **trunk**) at least daily, with branches that last hours. Unfinished features hide behind **feature flags** (switches in the code) rather than long branches. Small merges mean small conflicts.
- **Git Flow**: adds a long-lived `develop` branch plus `release/*` and `hotfix/*` branches. Useful when you ship numbered versions and support old ones (desktop apps, libraries), heavy for a web app that deploys on every merge.

When a PR is accepted, platforms often **squash merge**: all its commits become one commit on main, easy to read and easy to undo.

### Releases and protection

Releases get an **annotated tag** following **Semantic Versioning**, `MAJOR.MINOR.PATCH`: bump MAJOR for breaking changes, MINOR for new features, PATCH for fixes. Discount codes are a new feature, so `v1.4.0` becomes `v1.5.0`. Tags are not pushed automatically: `git push origin v1.5.0`. Teams also turn on **branch protection** for main: require a PR, passing checks and an approval, and block force pushes.

### How you will use this

- Every task: `git switch main && git pull`, then `git switch -c feat/...`, small commits, push, open a PR.
- Your branch is behind main: rebase it onto main if only you use it, otherwise merge main in.
- Pushing after a rebase: `--force-with-lease`, never plain `--force`.
- A branch older than a few days: split it or merge part of it behind a flag.
- Shipping a version: annotated tag, then push the tag, which often triggers the release pipeline.
- Lost a commit after a bad rebase or reset: `git reflog` lists where your branch notes pointed recently, so you can recover it.

## Core idea

### How Git stores history

A **repository** (repo) is your project plus a hidden `.git` directory holding its entire history. Git has three areas you move changes between:

| Area | What it is | Command to move into it |
| --- | --- | --- |
| **Working tree** | The files you edit | (you edit them) |
| **Staging area** (index) | The exact changes for the next commit | `git add` |
| **Repository** | Permanent commits | `git commit` |

A **commit** is a snapshot of the whole project plus metadata (author, message, timestamp) and a pointer to its **parent** commit(s). It is identified by a **SHA**, a hash of its contents such as `a1b2c3d`. Because each commit includes its parent's hash, history cannot be silently altered: changing an old commit changes every hash after it.

A **branch** is a lightweight, movable pointer to a commit. Committing on a branch moves the pointer forward. **HEAD** is a pointer to "where you are now", usually the current branch. Creating a branch costs almost nothing, which is why Git workflows use them freely.

A **remote** is another copy of the repo, normally called `origin` (GitHub, GitLab). `git fetch` downloads new commits without changing your branches; `git pull` is fetch plus merge (or rebase, if configured); `git push` uploads your commits. `origin/main` is a **remote-tracking branch**: your local record of where `main` was on the remote at the last fetch.

Modern Git (2.23 and later) split the overloaded `checkout` command: `git switch` changes branches and `git restore` discards file changes. Both are clearer for beginners.

### Merge vs rebase

When `main` has moved on since you branched, there are two ways to combine work.

A **merge** creates a **merge commit** with two parents, tying both lines together. If `main` has not moved, Git can do a **fast-forward**: just slide the pointer forward, no merge commit.

A **rebase** takes your commits and replays them one by one on top of the new `main`, creating new commits with new SHAs. History becomes a straight line, as if you had started from the latest code.

| | Merge | Rebase |
| --- | --- | --- |
| History shape | True, branching graph | Linear |
| Rewrites commits | No | Yes (new SHAs) |
| Safe on shared branches | Yes | No, unless everyone agrees |
| Conflict resolution | Once, in the merge commit | Possibly once per replayed commit |
| Typical use | Integrating a finished PR | Updating your private branch, cleaning up before review |

The **golden rule of rebasing**: do not rebase commits that others have already based work on. After rebasing a branch you already pushed, you must force-push; use `git push --force-with-lease`, which refuses if someone else pushed in the meantime.

Hosting platforms offer three ways to merge a **pull request** (PR, called merge request in GitLab): a **merge commit**, **squash merge** (all PR commits become one commit on main) and **rebase merge** (commits replayed linearly). Squash merge is popular because each PR becomes one clean, revertible commit.

**Interactive rebase** (`git rebase -i HEAD~3`) lets you reorder, edit, squash or reword your recent commits before sharing them.

```mermaid
flowchart LR
  subgraph merge["Merge"]
    M1((A)) --> M2((B)) --> M3((E))
    M1 --> F1((C)) --> F2((D)) --> M3
  end
  subgraph rebase["Rebase"]
    R1((A)) --> R2((B)) --> R3(("C'")) --> R4(("D'"))
  end
```

In the merge picture, `E` is a merge commit with parents `B` and `D`. In the rebase picture, `C'` and `D'` are new copies of `C` and `D` placed after `B`.

### Tags and releases

A **tag** is a fixed name for one commit, used to mark releases. An **annotated tag** (`git tag -a v1.4.0 -m "..."`) stores the tagger, date and message and can be signed; a **lightweight tag** is just a name. Use annotated tags for releases. Tags are not pushed by default: `git push origin v1.4.0` or `git push --tags`.

**Semantic Versioning** (SemVer) names versions `MAJOR.MINOR.PATCH`: bump MAJOR for breaking changes, MINOR for backwards-compatible features, PATCH for bug fixes. **Conventional Commits** (`feat:`, `fix:`, `feat!:`) is a commit message convention that lets tools calculate the next version and changelog automatically.

### Branching workflows

**Feature branch workflow**: every change happens on its own branch, then goes through a PR with review and CI before reaching `main`. All the workflows below build on it.

**GitHub Flow**: one long-lived branch, `main`, always deployable. Branch, commit, open a PR, get review and green CI, merge, deploy. Simple and ideal for web apps with continuous deployment.

**Trunk-based development**: everyone integrates into the **trunk** (`main`) at least daily, either directly in small commits or via very short-lived branches (hours to a couple of days). Unfinished features are hidden behind **feature flags** instead of long branches. This is what high-performing CI/CD teams converge on because it keeps merge conflicts small.

**Git Flow**: long-lived `main` (released code) and `develop` (integration) branches, plus `feature/*`, `release/*` and `hotfix/*` branches. It provides structure for software that ships versioned releases and supports old versions (desktop apps, libraries, firmware), but it adds overhead and slows feedback for a continuously deployed service. Its original author has said it is not a good fit for continuously delivered web apps.

| | Trunk-based | GitHub Flow | Git Flow |
| --- | --- | --- | --- |
| Long-lived branches | `main` | `main` | `main`, `develop` |
| Branch lifetime | Hours | Hours to days | Days to weeks |
| Release style | Continuous, flags | Deploy on merge | Scheduled versions |
| Merge conflict risk | Lowest | Low | Highest |
| Best for | Mature CI/CD teams | Most web teams | Multiple supported versions |

```mermaid
flowchart LR
  A["git switch -c feat/login"] --> B[Small commits]
  B --> C["git push + open PR"]
  C --> D{"CI green and review approved?"}
  D -->|no| B
  D -->|yes| E["Squash merge to main"]
  E --> F["CI deploys main"]
  F --> G["Tag v1.4.0 for a release"]
```

### Protecting main

**Branch protection rules** (or GitHub **rulesets**) on `main` enforce the workflow: require PRs, require passing status checks, require approvals, block force pushes, and optionally require linear history or signed commits. A **CODEOWNERS** file auto-requests reviews from the owners of specific paths.

## Example

### 1. The basic loop: branch, commit, merge

```bash
git config --global init.defaultBranch main
mkdir shop && cd shop && git init
echo "# Shop" > README.md
git add README.md && git commit -m "chore: initial commit"

git switch -c feat/cart                 # create and switch to a new branch
echo "cart v1" > cart.txt
git add cart.txt && git commit -m "feat: add cart"
git switch main
git merge feat/cart                     # main has not moved, so this fast-forwards
git log --oneline --graph
```

Expected output (SHAs will differ):

```text
Initialized empty Git repository in /home/tapan/shop/.git/
[main (root-commit) 3f2a1c0] chore: initial commit
 1 file changed, 1 insertion(+)
 create mode 100644 README.md
Switched to a new branch 'feat/cart'
[feat/cart 8b7d9e2] feat: add cart
 1 file changed, 1 insertion(+)
 create mode 100644 cart.txt
Switched to branch 'main'
Updating 3f2a1c0..8b7d9e2
Fast-forward
 cart.txt | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 cart.txt
* 8b7d9e2 (HEAD -> main, feat/cart) feat: add cart
* 3f2a1c0 chore: initial commit
```

### 2. Diverged branches: merge commit vs rebase

```bash
git switch -c feat/checkout
echo "checkout" > checkout.txt && git add . && git commit -m "feat: add checkout"
git switch main
echo "fix" > hotfix.txt && git add . && git commit -m "fix: price rounding"   # main moved on

# Option A: rebase the feature onto the new main, then fast-forward
git switch feat/checkout
git rebase main                         # replays "add checkout" on top of the fix
git switch main && git merge --ff-only feat/checkout   # --ff-only refuses to create a merge commit
git log --oneline --graph
```

Expected output from the rebase onward (SHAs will differ):

```text
Successfully rebased and updated refs/heads/feat/checkout.
Updating 1c4e5a7..d93b0f1
Fast-forward
 checkout.txt | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 checkout.txt
* d93b0f1 (HEAD -> main, feat/checkout) feat: add checkout
* 1c4e5a7 fix: price rounding
* 8b7d9e2 (feat/cart) feat: add cart
* 3f2a1c0 chore: initial commit
```

If you had run `git merge feat/checkout` without rebasing, Git would have created a merge commit (`Merge branch 'feat/checkout'`) and `--graph` would show the two lines joining.

### 3. A realistic PR flow with a conflict, a fixup and a release tag

This is what a normal day looks like with GitHub Flow, assuming a remote `origin` and the GitHub CLI `gh`.

```bash
git switch main && git pull --rebase         # start from the latest main
git switch -c feat/discount-codes
# ... edit src/pricing.py, then:
git commit -am "feat: support discount codes"
git push -u origin feat/discount-codes       # -u sets upstream so later pushes are just "git push"
gh pr create --fill --base main              # open the PR using the commit message

# Review asks for a change; make it as a fixup of the original commit
git commit -a --fixup HEAD                   # creates "fixup! feat: support discount codes"
git fetch origin
git rebase -i --autosquash origin/main       # folds the fixup in and updates onto latest main
# CONFLICT (content): Merge conflict in src/pricing.py
#   edit the file, keep the right lines, then:
git add src/pricing.py && git rebase --continue
git push --force-with-lease                  # safe force push of the rewritten branch

gh pr merge --squash --delete-branch         # after CI is green and the PR is approved
git switch main && git pull
git tag -a v1.5.0 -m "Discount codes"        # annotated release tag (MINOR bump: new feature)
git push origin v1.5.0                       # tags are not pushed automatically
git describe --tags
```

Expected output of the last command:

```text
v1.5.0
```

Pushing the tag is commonly what triggers a release pipeline (see [[ci-cd-pipelines]]). With Git 2.44+ you can skip the editor in the autosquash step by running `git rebase --autosquash origin/main` without `-i`.

## Pitfalls

- **Long-lived feature branches.** After two weeks the branch conflicts with everything. Keep branches small and merge daily or every few days; hide incomplete work behind feature flags.
- **Rebasing or force-pushing a shared branch.** Teammates' copies now point to commits that no longer exist. Only rebase your own branches, and use `--force-with-lease`, never plain `--force`.
- **Committing secrets.** Removing a key in a later commit does not remove it from history. Rotate the secret immediately, use `.gitignore` and pre-commit secret scanners, and enable push protection on the host.
- **Huge, mixed commits.** "Fix stuff" touching 40 files is impossible to review or revert. Make each commit one logical change with a message that explains why.
- **Forgetting to push tags.** The release pipeline never runs because the tag exists only on your laptop. Push tags explicitly or use `git push --follow-tags`.
- **Using Git Flow for a continuously deployed web app.** Extra branches add process without benefit. Prefer GitHub Flow or trunk-based development unless you truly maintain multiple released versions.
- **`git pull` creating noisy merge commits on main.** Configure `git config --global pull.rebase true` (or use `pull --ff-only`) so local updates stay linear.

> **Note:** A branch is only a pointer to a commit. Once that clicks, merge, rebase, reset and tags all become "which pointer moves where", and lost work can almost always be found again with `git reflog`.

## Revision questions

<details>
<summary>What is the difference between `git fetch` and `git pull`?</summary>

`git fetch` downloads new commits and updates remote-tracking branches such as `origin/main` without touching your local branches or files. `git pull` does a fetch and then integrates `origin/<branch>` into your current branch by merging, or rebasing if configured.

</details>

<details>
<summary>Why is rebasing a branch that teammates have pulled considered dangerous?</summary>

Rebase creates new commits with new SHAs and abandons the old ones. Teammates still have the old commits, so when they pull they get duplicate commits and confusing conflicts. Only rebase branches nobody else builds on.

</details>

<details>
<summary>When would Git Flow be a better choice than trunk-based development?</summary>

When you ship versioned releases on a schedule and must maintain several versions at once, for example a mobile app, an on-premise product or a library with LTS lines. Release and hotfix branches let you stabilise and patch old versions independently.

</details>

<details>
<summary>What would happen if you ran `git push --force` after rebasing while a colleague had pushed a commit to the same branch?</summary>

Your push overwrites the remote branch, and the colleague's commit disappears from it. `--force-with-lease` would instead refuse because the remote moved since your last fetch, letting you fetch and incorporate their work first.

</details>

<details>
<summary>What is a squash merge and why do many teams prefer it for PRs?</summary>

It combines all commits of a PR into a single new commit on the target branch. `main` stays linear with one commit per change, which makes history easy to read and a whole feature easy to revert with one `git revert`.

</details>

<details>
<summary>Practical: you committed to `main` by mistake instead of a new branch (not pushed yet). Move the commit to a branch.</summary>

```bash
git branch feat/oops          # new branch pointing at the current commit
git reset --hard HEAD~1       # move main back one commit
git switch feat/oops          # the commit is safe here
```

Since nothing was pushed, rewriting local `main` is safe. Make sure the working tree is clean first, because `--hard` discards uncommitted changes.

</details>

## Related

- [[ci-cd-pipelines]]
- [[deployment-strategies]]
- [[bash-scripting]]
- [[infrastructure-as-code]]
- [[ai-engineering/ai-native-sdlc]]
