---
title: "Design a ride-sharing service"
summary: "Case study: matching riders to nearby drivers at city scale. Geospatial indexes (geohash, quadtree, S2, H3), high-rate location updates, dispatch and matching, ETA, surge pricing, trip state machine and failure handling."
parent: case-studies
order: 70
level: advanced
tags: [system-design, geospatial, case-study, real-time]
updated: 2026-12-08
sources:
  - https://h3geo.org/docs/
  - https://redis.io/docs/latest/commands/geosearch/
  - https://www.uber.com/blog/h3/
  - https://s2geometry.io/
  - https://en.wikipedia.org/wiki/Geohash
---

## TL;DR

A ride-sharing service must answer one question very fast: "which available drivers are near this rider?" while millions of drivers stream GPS updates every few seconds. The core ideas are a **spatial index** that turns 2D location into a cheap lookup key (geohash, quadtree, S2 or H3 cells), an in-memory store of driver positions, a **dispatch** service that ranks candidates by ETA, and a **trip state machine** that survives failures. Surge pricing is a per-cell supply/demand ratio.

## Core idea

### Step 1: Requirements

**Functional**

- Rider requests a ride from pickup A to destination B and sees a fare estimate and ETA.
- Drivers go online/offline and report their location continuously.
- System matches a rider with a nearby available driver; driver can accept or decline.
- Live tracking of the driver during pickup and the trip.
- Payment at the end, ratings (out of scope here, see [[design-payment-system]]).
- Surge (dynamic) pricing when demand exceeds supply.

**Non-functional**

- Low latency match (a few seconds end to end), location read freshness under about 5 seconds.
- High availability for the request path; a lost location ping is fine, a lost trip is not.
- Scales per city: traffic is geographically local, so partition by region.
- Consistency: a driver must never be assigned to two trips at once (strong consistency on the assignment, eventual on the map view).

### Step 2: Estimates (illustrative numbers)

Assume 10 million rides per day globally, 1 million drivers online at peak, location update every 4 seconds.

| Quantity | Calculation | Result |
| --- | --- | --- |
| Location writes | 1,000,000 / 4 s | about 250,000 writes per second |
| Ride requests | 10M / 86,400 s | about 115 per second average, maybe 500 peak |
| Per update size | driver id, lat, lng, heading, speed, timestamp | about 50 bytes |
| Location write bandwidth | 250k x 50 B | about 12.5 MB/s |
| Hot location state | 1M drivers x 100 B | about 100 MB (fits in memory easily) |
| Location history | 250k x 50 B x 86,400 | about 1 TB per day if all stored |

Takeaways: the system is **write-heavy on location** (250k/s) and **read-light on matching** (hundreds/s). Current positions are tiny and belong in memory; history goes to a stream and cold storage, and can be sampled.

### Step 3: API

```
POST /v1/drivers/me/location   { lat, lng, heading, speed, ts }     // or over a persistent connection
POST /v1/drivers/me/status     { status: "online" | "offline" }
POST /v1/rides/estimate        { pickup, dropoff }  -> { fare_range, eta_seconds, surge_multiplier }
POST /v1/rides                 { pickup, dropoff, product } + Idempotency-Key -> { ride_id, status }
GET  /v1/rides/{id}            -> { status, driver, eta, polyline }
POST /v1/rides/{id}/cancel
POST /v1/offers/{offer_id}/accept | /decline   (driver app)
```

Drivers typically hold a **WebSocket** or gRPC stream (see [[backend/websockets-realtime]]) for sending locations and receiving offers. Ride creation uses an idempotency key so a retry does not create two rides (see [[idempotency-exactly-once]]).

### Step 4: Geospatial indexing, every approach

The central problem: given a point, find the K nearest available drivers without scanning all 1 million. We need an index that maps 2D space to a 1D key we can bucket and look up.

#### Geohash

A **geohash** interleaves bits of latitude and longitude (binary search on each) and encodes them in base 32, for example `9q8yy`. Longer string means a smaller cell. A shared prefix means the cells are close (mostly).

| Geohash length | Approx cell size |
| --- | --- |
| 4 | 39 km x 19.5 km |
| 5 | 4.9 km x 4.9 km |
| 6 | 1.2 km x 0.6 km |
| 7 | 153 m x 153 m |

How it works for matching: store drivers in a map `geohash6 -> set(driver_id)`. To find nearby drivers, compute the rider's cell and its 8 neighbors and read those 9 sets. Neighbors are needed because a point near a cell edge has its nearest driver in the next cell.

Strengths: trivial, works with any key-value store or a sorted set (Redis GEO is a geohash stored in a sorted set score). Weaknesses: cells are rectangles with distorted size near the poles; **edge discontinuities** mean two close points can have totally different prefixes (across the equator or prime meridian); non-uniform neighbors.

#### Quadtree

A **quadtree** recursively splits a square region into four children until each leaf holds at most N drivers (for example 100). Dense downtown areas split deeply; empty countryside stays one big leaf, so cell size adapts to density.

Strengths: adapts to density, good K-nearest search by walking up/down the tree. Weaknesses: it is a tree in memory, not a flat key, so it is harder to shard and update at 250k writes/s (each move may delete from one leaf and insert into another, and leaves split and merge). Typically used in a single in-memory service per region, rebuilt from the stream on restart.

#### S2 (Google)

**S2** projects the sphere onto the six faces of a cube and uses a **Hilbert curve** to number cells, giving a hierarchical 64-bit cell id with 31 levels. Cells are near-squares, and Hilbert order keeps nearby cells close in id order, so a region becomes a small number of id ranges. Used by Google Maps, MongoDB 2dsphere indexes and many others. Strong when you need exact region covering (`RegionCoverer`).

#### H3 (Uber)

**H3** divides the globe into **hexagons** (plus 12 pentagons) at 16 resolutions (0 to 15). Hexagons have a big advantage: all six neighbors are at equal distance from the center, which makes "ring" queries and smooth heatmaps/pricing simple. Resolution 8 cells average about 0.74 km2 and resolution 9 about 0.1 km2 (see the H3 docs table).

```python
import h3  # h3-py v4

cell = h3.latlng_to_cell(37.7749, -122.4194, 9)   # res 9 hexagon id
ring = h3.grid_disk(cell, 2)                       # the cell + 2 rings of neighbors (19 cells)
print(cell, len(ring))                             # e.g. 8928308280fffff 19
```

`grid_disk(cell, k)` is the "k-ring": the exact set of cells within k steps. Expanding k widens the search radius in small, even steps, which is ideal for "search 1 ring, then 2, then 3 until enough drivers found".

#### Other: R-tree, k-d tree, PostGIS

An **R-tree** (PostGIS GiST index) stores bounding boxes and is excellent for static data like points of interest, polygons and geofences, but it is a poor fit for 250k moving points per second. A **k-d tree** is a binary space partition good for static point sets. Use these for static geo data, not for live driver positions.

#### Comparison

| Method | Cell shape | Adapts to density | Neighbor lookup | Update cost | Best for |
| --- | --- | --- | --- | --- | --- |
| Geohash | Rectangle, variable | No (fixed level) | 8 neighbors, edge quirks | O(1) | Simple, Redis GEO |
| Quadtree | Square, adaptive | Yes | Tree walk | Medium (splits/merges) | Single-node in-memory index |
| S2 | Near-square, Hilbert ordered | By level choice | Range scans of ids | O(1) | Region covering, big geo platforms |
| H3 | Hexagon | By resolution | Uniform k-ring | O(1) | Ride-hailing, pricing, analytics |
| R-tree / PostGIS | Bounding boxes | Yes | Index scan | High for moving data | Static POIs and polygons |

### Step 5: High-level design

```mermaid
flowchart LR
  D["Driver app"] -->|"location stream"| LG["Location gateway"]
  LG --> K[("Kafka: driver-locations")]
  K --> LS["Location service"]
  LS --> R[("In-memory geo index<br/>per city shard")]
  K --> H[("History store")]
  P["Rider app"] --> API["API gateway"]
  API --> RS["Ride service"]
  RS --> M["Matching and dispatch"]
  M --> R
  M --> ETA["ETA and routing"]
  M --> N["Push or WebSocket to driver"]
  RS --> DB[("Trips DB")]
  RS --> PR["Pricing and surge"]
  PR --> R
```

Components:

- **Location gateway**: terminates millions of persistent connections, authenticates, forwards pings to Kafka. See [[load-balancing]] for sticky/long-lived connections.
- **Location service**: consumes the stream and writes the latest position per driver into the geo index, keyed by H3 cell. It also drops stale drivers (no ping for 30 seconds means offline).
- **Matching service**: the brain, described below.
- **Trips DB**: durable source of truth for rides, for example a sharded SQL store keyed by ride id or city.
- **Pricing**: computes fare and surge from demand/supply counters.

### Step 6: Deep dive on location updates

250k writes per second is the load. Reduce it:

- **Adaptive frequency**: send every 4 s while moving or on a trip, every 15 to 30 s when idle or stationary.
- **Client-side batching and delta encoding**: send a few points at once; skip pings if the movement is below a threshold.
- **Separate hot and cold paths**: the hot path only overwrites "latest position" (a key-value `SET`), no history. The cold path appends to Kafka and then to object storage for analytics and dispute resolution.
- **Shard by city or H3 parent cell**: a driver in Mumbai never needs to be in the same node as one in Berlin. Hash by region so each shard holds tens of thousands of drivers.

Index data structure in Redis: `GEOADD drivers:sf lng lat driver42` plus `GEOSEARCH drivers:sf FROMLONLAT -122.4194 37.7749 BYRADIUS 2 km ASC COUNT 10`. This stores a 52-bit geohash as the sorted-set score. Limitation: a single sorted set per city is one hot key, and you cannot filter by status inside the command, so many designs keep one set per H3 cell and per status ("available").

When a driver moves between cells, the location service does `SREM old_cell`, `SADD new_cell` and updates a driver hash with `{lat, lng, cell, status, ts}`. Use a TTL on the driver hash so crashed apps vanish automatically.

### Step 7: Matching and dispatch

1. Rider submits a request with pickup point. Compute the pickup H3 cell.
2. **Candidate search**: read available drivers in `grid_disk(cell, 1)`; if fewer than N (say 10), expand to ring 2, 3, up to a max radius.
3. **Rank**: straight-line distance is a bad proxy, so call the routing service for road ETA from each candidate to pickup (batched many-to-one "matrix" call). Rank by ETA, optionally adjusted by driver rating, vehicle type, trip direction and fairness.
4. **Offer**: send the offer to the best driver with a timeout (about 10 to 15 seconds). To prevent double assignment, **atomically lock** the driver: `SET driver:42:lock ride:900 NX EX 15`. If it succeeds, send the offer.
5. Accept: persist the assignment in the Trips DB in a transaction (driver state to `ON_TRIP`, ride state to `ACCEPTED`). Decline or timeout: release the lock, try the next candidate.

Dispatch strategies:

| Strategy | How it works | Pros | Cons |
| --- | --- | --- | --- |
| Greedy nearest | Offer to the single best ETA | Simple, fast | Locally optimal only |
| Sequential offers | One driver at a time with timeout | Fair, no wasted offers | Slower when drivers decline |
| Broadcast to top-K | Offer to K drivers, first accept wins | Faster accept | Drivers see lost offers, needs race-safe lock |
| Batched global matching | Collect requests for 2 to 5 seconds, solve assignment (bipartite matching, Hungarian or greedy) | Lower total wait time, better supply use | Adds small delay, more complex |

### Step 8: Surge pricing

Per cell (H3 resolution 7 or 8) maintain two sliding-window counters: open ride requests (demand) and available drivers (supply) over the last few minutes. Compute `ratio = demand / max(supply, 1)` and map it through a smoothed, capped function to a multiplier (for example 1.0x to 3.0x). Smoothing (exponential moving average, hysteresis) avoids flicker; neighboring cells are blended so prices do not jump at borders. Quote the multiplier at request time and lock it for a few minutes so the rider's price does not change between estimate and confirm.

### Step 9: Trip lifecycle

```mermaid
stateDiagram-v2
  [*] --> REQUESTED
  REQUESTED --> MATCHING
  MATCHING --> ACCEPTED: driver accepts
  MATCHING --> CANCELLED: no driver found or rider cancels
  ACCEPTED --> ARRIVED: driver at pickup
  ACCEPTED --> CANCELLED
  ARRIVED --> IN_PROGRESS: trip started
  IN_PROGRESS --> COMPLETED: trip ended
  COMPLETED --> [*]
  CANCELLED --> [*]
```

Persist every transition with a version number (optimistic locking). Make each transition idempotent so duplicate messages are harmless.

### Step 10: Trade-offs and failures

- **Staleness**: the map shows positions a few seconds old; acceptable. The assignment must be strongly consistent.
- **Regional partitioning**: cities are independent, so a regional outage affects only that region. Cross-region trips (airport near a border) are handled by keying on the pickup cell.
- **Hot cells**: stadium exits create a hot cell. Split by using a finer resolution for that area or add replicas for reads.
- **Location service crash**: it rebuilds the index from Kafka (replay recent minutes) or from drivers re-pinging within seconds.
- **Matching service crash mid-offer**: offers carry an expiry; the lock TTL guarantees the driver is released.
- **GPS spoofing and fraud**: sanity checks on speed and jumps.

## Explained simply

Imagine the city as graph paper. Every square has a name (the cell). Each driver writes their name on the square they are standing in and wipes it off when they move. When you want a ride, you look at your square and the ring of squares around yours, collect the names, and ask a map app how long each of those drivers would take by road. You call the closest one; if they say no, you call the next. Surge pricing is simply counting people waiting versus drivers free in each square: lots of waiters and few drivers means the price goes up and pulls drivers in.

## Example

### Example 1: Candidate search with H3 and expanding rings

```python
import h3
from collections import defaultdict

RES = 9
available = defaultdict(set)  # cell -> {driver_id}

def update_driver(driver_id, lat, lng, prev_cell=None):
    cell = h3.latlng_to_cell(lat, lng, RES)
    if prev_cell and prev_cell != cell:
        available[prev_cell].discard(driver_id)   # leave old cell
    available[cell].add(driver_id)                # join new cell
    return cell

def find_candidates(lat, lng, want=10, max_k=5):
    origin = h3.latlng_to_cell(lat, lng, RES)
    found = set()
    for k in range(0, max_k + 1):                 # grow the search ring by ring
        for cell in h3.grid_ring(origin, k) if k else [origin]:
            found |= available.get(cell, set())
        if len(found) >= want:
            break
    return found
```

Complexity: each ring k adds 6k cells, so scanning up to k rings touches O(k^2) cells, each an O(1) dictionary lookup. Updates are O(1).

### Example 2: Redis atomic driver claim

```bash
# Try to claim driver 42 for ride 900 for 15 seconds. Returns OK only for the first caller.
redis-cli SET driver:42:lock ride:900 NX EX 15
# OK
redis-cli SET driver:42:lock ride:901 NX EX 15
# (nil)   <- a second dispatcher loses the race
```

### Example 3: Surge worked scenario (illustrative numbers)

Cell has 40 open requests and 10 available drivers in the last 5 minutes: ratio 4.0. A policy table might map ratio under 1.2 to 1.0x, 1.2 to 2.0 to 1.2x to 1.8x (linear), above 3.0 capped at 2.5x. Ratio 4.0 gives 2.5x. A 10 km base fare of 12.00 becomes 30.00 and is shown to the rider before confirming.

## Pitfalls

- Using straight-line distance for ranking: rivers, one-way streets and highways make it wrong. Use road ETA for the final shortlist, straight-line only for the cheap prefilter.
- Forgetting neighbor cells in geohash/H3 lookups, which misses the nearest driver across a cell edge.
- Writing every GPS ping to a relational database: 250k writes/s will crush it. Keep latest state in memory, history in a log.
- Assigning without an atomic lock: two dispatchers offer the same driver, causing double bookings.
- A single global index or one hot key for a whole city; shard by region or cell.
- Surge that changes between estimate and confirmation, or that flickers; smooth and lock quotes.
- Not expiring offline drivers: ghosts get matched and riders wait. Use heartbeats with TTL.
- Trusting client clocks and GPS blindly; validate timestamps and speed.

> **Note:** In an interview, state clearly which part needs strong consistency (assignment, payment) and which tolerates staleness (map positions). That separation is what makes the design scale.

## Revision questions

<details>
<summary>How would you find the nearest available drivers to a rider among a million drivers?</summary>

Use a spatial index that maps location to a cell id (geohash, S2 or H3). Keep a map from cell to the set of available drivers, look up the rider's cell and its neighbor rings, then rank the shortlist by road ETA. This turns an O(N) scan into a handful of O(1) lookups.

</details>

<details>
<summary>Compare geohash, quadtree and H3 for a ride-hailing service.</summary>

Geohash is simple and works in Redis but has rectangular cells and edge discontinuities. A quadtree adapts to density but is harder to shard and update at high write rates. H3 uses hexagons with uniform neighbor distance and cheap k-ring expansion, which suits matching, heatmaps and surge pricing.

</details>

<details>
<summary>250,000 location updates per second arrive. How do you handle them?</summary>

Send them through a partitioned log (Kafka) keyed by driver or region, have a location service overwrite only the latest position in an in-memory store sharded by city, and archive history asynchronously. Reduce volume with adaptive ping rates, batching and delta thresholds.

</details>

<details>
<summary>How do you prevent a driver from being assigned two rides at once?</summary>

Take an atomic claim before sending the offer, for example `SET driver:id:lock ride NX EX 15`, and on acceptance commit the assignment in a database transaction with a version check. The TTL releases the driver if the dispatcher crashes.

</details>

<details>
<summary>How would you implement surge pricing?</summary>

Maintain per-cell sliding-window counters of demand and supply, compute their ratio, map it to a capped multiplier with smoothing and neighbor blending, and lock the quoted multiplier for the rider for a few minutes.

</details>

<details>
<summary>What data would be stored where?</summary>

Latest driver position: in-memory store with TTL. Trips and payments: durable, transactional database sharded by city or ride id. Location history: Kafka then object storage or a time-series store for analytics, audits and ETA model training.

</details>

## Related

- [[consistent-hashing]] for sharding the location index
- [[sharding-partitioning]] for splitting by city or cell
- [[backend/websockets-realtime]] for driver connections
- [[idempotency-exactly-once]] for safe ride creation
- [[design-payment-system]] for settling the fare
- [[design-notification-system]] for offers and push
- [[load-balancing]] for long-lived connections
- [[back-of-envelope-estimation]] for the estimation method
