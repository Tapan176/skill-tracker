---
title: "Design a news feed"
summary: "Designing a social timeline like Twitter/X or Facebook: fanout-on-write vs fanout-on-read vs hybrid, the celebrity problem, feed storage and caching, ranking, pagination and the social graph."
parent: case-studies
order: 40
level: advanced
tags: [system-design, case-study, fanout, ranking]
updated: 2026-12-09
sources:
  - https://www.infoq.com/presentations/Twitter-Timeline-Scalability/
  - https://engineering.fb.com/2013/06/25/core-data/tao-the-power-of-the-graph/
  - https://blog.x.com/engineering/en_us/topics/open-source/2023/twitter-recommendation-algorithm
  - https://redis.io/docs/latest/develop/data-types/sorted-sets/
---

## TL;DR

A **news feed** shows each user a ranked list of recent posts from the people they follow. The core design question is **when to do the work**: **fanout-on-write** (push each new post into every follower's precomputed feed) makes reads cheap but writes explode for celebrities; **fanout-on-read** (assemble the feed at request time) keeps writes cheap but makes reads slow. Real systems use a **hybrid**: push for normal users, pull for celebrities, then merge and **rank** the result.

## Explained simply

### The problem, before any jargon

When you open a social app, the home screen shows recent posts from the people you follow, newest or most interesting first, within a fraction of a second. That sounds simple: "find my follows, get their posts, sort". At small scale it is. At 300 million daily users who open the app 10 times a day, it means about 3 billion feed loads a day, roughly 35,000 every second on average. If each load has to look up 200 accounts and sort their posts, the database melts.

So the real design question is **when to do the work** of building each person's feed: when someone posts, or when someone reads. Each answer breaks in a different place, and the famous breaking point is the account with 50 million followers.

### The picture to keep in your head

Think of a newspaper delivery service with reporters (people who post) and subscribers (people who follow them).

- The list of who follows whom is the **social graph**: one row per "follower follows followee" pair.
- **Push** (**fanout-on-write**): every time a reporter files a story, delivery staff immediately put a copy in every subscriber's mailbox. Your mailbox is your **precomputed feed**, a short list of post ids already waiting for you. Opening it is instant. "Fanout" means one action spreading out to many places.
- **Pull** (**fanout-on-read**): nothing is delivered. When you wake up, you walk to each of your 200 favourite reporters' desks and collect their latest pieces. No wasted deliveries, but every morning is slow.
- The superstar columnist with 50 million subscribers is the **celebrity problem**. Under push, one story means 50 million mailbox drops at once, and everyone else's deliveries queue behind them.
- The **hybrid**: staff deliver stories from ordinary reporters to your mailbox, but for the handful of superstars you follow, you pick up their pieces at the newsstand when you open the paper, and merge the two piles.
- The mailbox holds only **slips with story numbers** (post ids), not full copies. When you open it, the service fetches the actual stories, author names and like counts in one batch. That step is **hydration**. It keeps mailboxes small and means an edited or deleted post is correct the moment you read.

Where the analogy stretches: real feeds are usually not purely newest-first. A **ranking** step scores each candidate post (how recent, how close you are to the author, how much engagement it is getting) and orders by that score.

### Step by step: one post, two kinds of author

A tiny network. Alice has 3 followers: Bob, Cara and Dan. Star has 50 million followers, including Bob. The celebrity threshold is 10,000 followers: authors above it are not pushed.

1. **Alice posts** (post id 901 at time 10:00). The post service saves it once, then drops a "post created" event on a **queue**, a waiting line that background **fanout workers** read from, so Alice is not kept waiting.
2. **A worker fans it out.** It asks the graph service for Alice's followers (3, below the threshold), checks each is recently active, and adds `901` to each mailbox.

| Mailbox (feed) | Before | After Alice's post |
| --- | --- | --- |
| Bob | 850, 777 | 901, 850, 777 |
| Cara | 640 | 901, 640 |
| Dan (inactive for a month) | (empty) | skipped, built on demand when he returns |

3. **Star posts** (post id 905 at 10:05). Star has 50 million followers, above the threshold, so nothing is pushed. The post is stored once in Star's own "recent posts" list.
4. **Bob opens the app at 10:06.** The feed service reads Bob's mailbox (`901, 850, 777`) and, in parallel, pulls recent posts from the celebrities Bob follows (`905`).
5. **Merge and rank.** Sorting by time gives `905, 901, 850, 777`. A ranked feed would score them instead.
6. **Hydrate and return a page.** Fetch the four posts and their authors in one batch, drop any that were deleted or are from blocked accounts, return the first 20, plus a **cursor**: a bookmark meaning "older than post 777", so the next page starts exactly there.

What push would have cost for Star: 50 million insertions. Even at 100,000 insertions per second, that is 500 seconds of backlog for one post. What the hybrid cost Bob instead: one extra small read.

### Why neither pure approach survives

- **Pure pull**: every feed load queries all the accounts you follow (200 on average), merges and sorts, at 35,000 loads per second average and about 100,000 at peak. Writes are cheap, reads are crushing.
- **Pure push**: 100 million posts a day times 200 followers each is 20 billion mailbox insertions a day (about 230,000 per second), plus bursts of tens of millions from celebrities, plus wasted deliveries to people who never open the app.
- **Hybrid**: push for ordinary authors to active followers, pull for celebrities, rebuild feeds on demand for inactive users.

### The pieces that make it work

- **Feed storage**: each mailbox is often a Redis **sorted set** (a list kept ordered by a score such as the timestamp), capped at the newest 500 to 1,000 ids, which is all anyone scrolls.
- **Paging with cursors, not page numbers**: "skip 20, give me 20" breaks when new posts arrive at the top, causing duplicates. A cursor ("older than this score and id") stays stable.
- **Deletes and privacy at read time**: rather than chasing a deleted post through millions of mailboxes, hydration simply filters it out.
- **Ranking funnel**: gather candidates (your mailbox, celebrity pulls, recommendations), score quickly with a light model, score the top ones with a heavier model, then filter, mix in variety and insert ads.

### When you will meet this

- Any "design Twitter, Instagram, Facebook or LinkedIn feed" interview question: lead with push versus pull and the celebrity threshold.
- Notification systems and group chats, which face the same "one event, many recipients" trade-off.
- Any per-user list that is read far more than it is written (activity streams, dashboards): precompute it on write.
- Warning signs in a design: offset-based paging on a live feed, storing full post bodies in every feed, pushing to inactive users, or a single fixed celebrity threshold that never adapts to queue lag.

## Core idea

### Requirements

**Functional**
- Users create posts (text, images, video links).
- Users follow/unfollow others.
- Home feed: a paginated, ranked list of posts from followed accounts (and optionally recommended content).
- (Optional) likes, comments, reposts feeding into ranking.

**Non-functional**
- Feed load p99 under 300 ms; **read-heavy** (people open the app far more often than they post).
- New posts visible to followers within seconds (near-real-time, **eventual consistency** is fine).
- High availability; a missing post for a few seconds is acceptable, an empty feed is not.

### Estimates (illustrative)

| Quantity | Assumption | Result |
| --- | --- | --- |
| DAU | 300 million | |
| Feed opens per user per day | 10 | 3 billion/day, about 35,000 feed reads/s average, peak 100,000 |
| Posts per day | 100 million | about 1,150 writes/s average |
| Average followers | 200 | 100M x 200 = 20 billion feed insertions/day under full fanout-on-write (about 230,000 inserts/s) |
| Celebrity | 50 million followers | one post = 50M insertions; at 100,000 inserts/s that is 500 seconds of backlog |
| Feed cache | 800 post IDs x 8 B per user, 300M users | about 1.9 TB in Redis, but only active users need it (say 30%): ~600 GB |

The celebrity row shows why pure push fails; the read row shows why pure pull is costly (each feed read would query 200 users' recent posts).

### Data model

```mermaid
erDiagram
  USER ||--o{ POST : "writes"
  USER ||--o{ FOLLOW : "follower"
  USER ||--o{ FOLLOW : "followee"
  POST ||--o{ LIKE : "has"
  POST ||--o{ COMMENT : "has"
  USER {
    bigint user_id PK
    string name
    int follower_count
  }
  POST {
    bigint post_id PK
    bigint author_id
    string text
    string media_url
    datetime created_at
  }
  FOLLOW {
    bigint follower_id
    bigint followee_id
  }
```

- **Posts** in a sharded store keyed by `post_id` (time-sortable ID, see [[unique-id-generation]]), with a secondary index or table by `author_id` + time for "recent posts of user X".
- **Social graph** (follow edges): two tables, `following(user_id, followee_id)` and `followers(user_id, follower_id)`, both sharded by the first column, because you need both directions fast. Meta's **TAO** is a graph-oriented cache/store built for this. A graph database is not required.
- **Feed store**: per user, a list of `(post_id, score)` in Redis sorted set or a wide-column row, capped to the latest ~500 to 1,000 entries.

### API

```
POST /v1/posts                      body: { text, media_ids }   -> 201 { post_id }
POST /v1/users/{id}/follow          DELETE to unfollow
GET  /v1/feed?cursor=<opaque>&limit=20
     -> { items: [Post...], next_cursor }
```

Use **cursor-based pagination** (cursor encodes the last score/ID), not `offset`: new posts arriving would shift offsets and show duplicates.

### Approach 1: fanout-on-read (pull)

On `GET /feed`: fetch the list of accounts the user follows, fetch each one's recent posts, merge by time (or score), return top N.

- Pros: writes are one insert; no storage amplification; always fresh; trivial for inactive users (no work wasted).
- Cons: read latency is O(number of followees) queries; heavy work repeated every open.

### Approach 2: fanout-on-write (push)

On `POST /posts`: write the post, then asynchronously look up the author's followers and **prepend the post ID into each follower's feed list** (cache). A feed read is then one lookup.

```mermaid
sequenceDiagram
  participant U as Author
  participant P as Post service
  participant Q as Fanout queue
  participant W as Fanout workers
  participant G as Graph service
  participant F as Feed cache
  U->>P: create post
  P->>P: store post
  P->>Q: publish PostCreated
  Q->>W: consume
  W->>G: get followers
  G-->>W: follower ids in pages
  W->>F: ZADD feed:follower post_id (per follower)
  Note over F: feed read is a single ZREVRANGE
```

- Pros: very fast reads; compute amortized at write time.
- Cons: write amplification (one post becomes N writes); wasted work for inactive followers; **celebrity problem** (a million-follower account causes a write storm and delays; also feeds get slightly stale while the fanout runs).

### Approach 3: hybrid (what Twitter described)

- **Normal authors** (below a follower threshold, say 10,000): fanout-on-write.
- **Celebrities**: not pushed. At read time, the feed service fetches the user's precomputed feed **and** pulls recent posts from the celebrities they follow, then merges.
- **Inactive users**: skip fanout entirely; build their feed on demand on next login (tracking "last active" to decide).

```mermaid
flowchart TD
  R["GET /feed"] --> F["Read precomputed feed from cache"]
  R --> C["Find celebrities this user follows"]
  C --> P["Pull their recent posts"]
  F --> M["Merge"]
  P --> M
  M --> K["Rank + filter + hydrate posts"]
  K --> O["Return page + cursor"]
```

### Comparison of feed generation strategies

| Strategy | Write cost | Read cost | Freshness | Handles celebrities | Use when |
| --- | --- | --- | --- | --- | --- |
| Fanout-on-read (pull) | O(1) | O(followees) | Instant | Yes (reads absorb it) | Few follows per user, small scale, early product |
| Fanout-on-write (push) | O(followers) | O(1) | Slight delay | No | Uniform follower counts, read-heavy |
| Hybrid | O(followers) for normal authors | O(1) + O(celebrities followed) | Mostly instant | Yes | Large social networks |
| Precomputed ranked feed (offline ML) | Batch/stream jobs | O(1) | Minutes | Yes | Recommendation-heavy feeds (TikTok style) |

### Feed storage and cache design

- Per user: Redis **sorted set** `feed:{user_id}`, member `post_id`, score = timestamp (or ranking score). `ZADD`, then `ZREMRANGEBYRANK feed:{id} 0 -1001` to cap at 1,000 (see [[redis/redis-data-structures]]).
- Store only **IDs** in the feed, not post bodies. At read time **hydrate**: batch-fetch posts, author info, like counts from a post cache (multi-get), keeping the feed small and posts consistent after edits or deletes.
- **Deletes and privacy changes**: filter at hydration time (post missing or blocked) instead of trying to remove it from millions of feeds.
- Cache miss for a cold user: rebuild by pull, then store.

### Ranking

A chronological feed is the simplest, but most products rank. The pipeline mirrors [[search-and-indexing-at-scale]]:

1. **Candidate generation**: precomputed feed IDs + celebrity pulls + recommended posts from "similar" accounts (in-network and out-of-network, as in Twitter's published recommendation architecture).
2. **Light ranker**: fast scoring features (recency, author affinity, engagement counts).
3. **Heavy ranker**: ML model predicting probabilities of like/reply/share/hide, weighted into one score.
4. **Filters and mixing**: remove blocked/muted, dedupe, enforce diversity (not 10 posts from one author), insert ads at fixed slots.

Features (affinity between users, post engagement velocity) are computed in streams and stored in a **feature store** for low-latency lookup. Online metrics: time spent, session length, hides/reports as guardrails.

### Other deep dives

- **Media**: images/video in blob storage with CDN (see [[cdn-and-edge]], [[design-video-streaming]]); the post stores URLs.
- **Counters** (likes, views): high write rate on hot posts; use sharded counters or batch increments via a queue and eventually consistent aggregation, not a single row lock.
- **Consistency of the graph**: after "unfollow", the old posts may remain in the cache; filter by checking follow status at hydration for sensitive cases.
- **Backpressure**: the fanout queue is partitioned by author or follower shard; workers scale horizontally; priority lanes let near-active users be filled first.

## Example

### Fanout worker and feed read with Redis (Python)

```python
import os, redis
r = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
CELEB_THRESHOLD = 10_000
FEED_CAP = 1000

def on_post_created(author_id: int, post_id: int, ts: float):
    followers = graph.follower_count(author_id)
    if followers >= CELEB_THRESHOLD:
        r.zadd(f"celeb_posts:{author_id}", {post_id: ts})   # pulled at read time
        return
    for batch in graph.follower_batches(author_id, size=1000):   # page through followers
        pipe = r.pipeline()
        for uid in batch:
            if not is_active(uid):                       # skip inactive users
                continue
            pipe.zadd(f"feed:{uid}", {post_id: ts})
            pipe.zremrangebyrank(f"feed:{uid}", 0, -(FEED_CAP + 1))   # keep newest 1000
        pipe.execute()

def read_feed(user_id: int, cursor_ts: float | None, limit=20):
    max_score = cursor_ts if cursor_ts is not None else "+inf"
    ids = r.zrevrangebyscore(f"feed:{user_id}", max_score, "-inf", start=0, num=limit, withscores=True)
    # merge celebrity posts the user follows
    for celeb in graph.followed_celebrities(user_id):
        ids += r.zrevrangebyscore(f"celeb_posts:{celeb}", max_score, "-inf", start=0, num=limit, withscores=True)
    ids.sort(key=lambda x: x[1], reverse=True)
    page = ids[:limit]
    return hydrate([int(i) for i, _ in page]), (page[-1][1] if page else None)  # next cursor
```

(The cursor uses the score; if two posts share a score, use `(score, post_id)` as a composite cursor.)

### Worked numbers: why the threshold matters

Assume 99% of authors have under 1,000 followers and 100 authors have 10 million. A day with 1 post from each of 100 celebrities under pure push means 1 billion inserts; the same day for 100 million normal posts at 200 followers is 20 billion. So celebrities are about 5% of insert volume but they arrive as massive bursts in seconds, which is what breaks latency and queues. The hybrid removes the bursts and costs each reader a handful of extra pulls (only the celebrities they follow, usually under 20).

## Pitfalls

- **Offset pagination** produces duplicates and gaps as new posts arrive; use cursors on `(score, id)`.
- **Pushing to inactive users** wastes most of your write budget. Track last-active and skip.
- **Storing full posts in feeds**: edits, deletes and like counts go stale and storage balloons. Store IDs and hydrate.
- **One global threshold for celebrities** that never adapts. Tune by queue lag and make it per-author dynamic.
- **Ignoring deletes and blocks**: a deleted or blocked post must not appear; filter at read time.
- **Hot posts**: like counters and popular post cache keys become hot keys; shard counters, replicate hot cache entries.
- **Training/serving skew in ranking**: features computed differently offline and online give surprising feed quality drops.
- **Over-engineering early**: a pull model over a well-indexed database is entirely adequate until follower graphs and traffic grow.

> **Note:** "Eventual consistency" here means a new post may take a few seconds to show up for some followers, which is acceptable; never let it mean "a deleted or private post stays visible". Privacy and deletion checks run on read.

## Revision questions

<details>
<summary>Explain fanout-on-write vs fanout-on-read, with the trade-offs.</summary>

Fanout-on-write pushes each new post's ID into every follower's precomputed feed, so reads are a single lookup but writes multiply by follower count and waste work on inactive users. Fanout-on-read assembles the feed from followees' recent posts at request time: cheap writes, but slow, expensive reads. Production systems combine them.

</details>

<details>
<summary>What is the celebrity problem and how do you solve it?</summary>

An account with millions of followers makes push fanout write millions of entries per post, creating bursts, backlog and stale feeds. Solve it with a hybrid: do not push celebrity posts; store them once and pull them into followers' feeds at read time, merging with the precomputed feed.

</details>

<details>
<summary>How do you paginate the feed?</summary>

Cursor-based pagination: the cursor encodes the last item's score or timestamp plus ID (for example opaque base64), and the next query asks for items strictly older. This is stable when new posts arrive, unlike offset pagination.

</details>

<details>
<summary>What do you store in each user's cached feed and why?</summary>

Only post IDs with scores in a capped sorted set (about 500 to 1,000 newest). Bodies, author info and counters are hydrated from separate caches at read time so edits, deletes and counts stay correct and memory stays small.

</details>

<details>
<summary>How would ranking be added to the feed?</summary>

Generate candidates from the precomputed feed, celebrity pulls and recommendations, score with a light ranker then a heavy ML model using features from a feature store (recency, affinity, engagement), then apply filters, diversity and ad insertion. Evaluate with A/B tests on engagement and guardrail metrics.

</details>

<details>
<summary>How do you handle a user who follows 5,000 accounts or has been inactive for a month?</summary>

For heavy followers, limit candidates per followee and rely on the precomputed feed capped in length. For inactive users, skip push fanout; on login, rebuild their feed by pull from recent posts of followees, then resume push.

</details>

## Related

- [[design-chat-system]] for the same fanout trade-off in messaging
- [[design-notification-system]] for notifying followers
- [[search-and-indexing-at-scale]] for the multi-stage ranking funnel
- [[backend/caching]] and [[redis/redis-data-structures]] for sorted-set feeds
- [[sharding-partitioning]] for sharding posts and the graph
- [[unique-id-generation]] for time-sortable post IDs
- [[case-studies]] for the framework used on this page
