---
title: "Design a video streaming platform"
summary: "Designing YouTube or Netflix style streaming: resumable uploads, a parallel transcoding pipeline, codecs and bitrate ladders, HLS vs DASH adaptive bitrate, CDN delivery, DRM, metadata, live vs on-demand and storage numbers."
parent: case-studies
order: 60
level: advanced
tags: [system-design, case-study, video, cdn]
updated: 2026-12-09
sources:
  - https://datatracker.ietf.org/doc/html/rfc8216
  - https://dashif.org/guidelines/
  - https://netflixtechblog.com/
  - https://developer.apple.com/streaming/
  - https://www.iso.org/standard/79106.html
  - https://aomedia.org/av1/
---

## TL;DR

A video platform has two halves. The **write path** ingests an upload, then runs a **transcoding pipeline** that converts it into many resolutions and bitrates, cut into small **segments** with a **manifest** (HLS or DASH). The **read path** serves those segments from a **CDN**, while the player picks a quality per segment based on measured bandwidth (**adaptive bitrate streaming, ABR**). Storage is cheap and huge (blob store), egress bandwidth is the dominant cost, and the whole pipeline is asynchronous and queue-driven.

## Explained simply

### The problem, before any jargon

A phone on a train with a weak signal and a 4K television on fast home fiber both press play on the same video. If you send both one big file, the phone stalls every few seconds and the TV gets a blurry picture. If you send everyone the highest quality, most people wait forever. And if millions of people watch at once from one set of servers, the network pipe out of your data center melts.

So a streaming platform has two jobs. First, when a video is uploaded, prepare it: convert it into many versions of different sizes and cut each into short pieces. Second, when people watch, deliver those pieces from servers close to them and let each viewer's player choose, piece by piece, the best version their connection can handle right now. Designing YouTube or Netflix in an interview means explaining both jobs and the numbers that drive them.

### The picture to keep in your head

Think of a film distribution company with factories, depots and delivery trucks.

- **The factory** is the **transcoding pipeline**. It takes the uploaded film (the original) and makes copies in several sizes, from small 240p up to 4K. Converting video from one compressed format into another is **transcoding**, and the set of sizes with their data rates is the **bitrate ladder** (for example 360p at 700 kbps, 480p at 1.2 Mbps, 720p at 2.5 Mbps, 1080p at 5 Mbps).
- **Slicing**: every copy is cut into short pieces of 2 to 10 seconds called **segments**. A small text file, the **manifest**, lists which sizes exist and where each segment lives. The two common manifest formats are **HLS** (Apple, `.m3u8` files) and **DASH** (an open standard, `.mpd` files).
- **The depots** are the **CDN** (content delivery network): many caching servers spread around the world, close to viewers. Popular segments sit in a nearby depot, so most requests never reach your own servers.
- **The delivery truck** is the **player** on the viewer's device. It orders one segment at a time and, after each delivery, checks how fast it arrived. It picks the next segment's size from that. This is **adaptive bitrate streaming (ABR)**. The decision happens in the player, not on the server.
- The player also keeps a **buffer**: a few seconds of video downloaded ahead of what is on screen. If the buffer runs dry, the picture freezes (a **rebuffer**).

### Step by step: a player choosing segments

Take 4-second segments and the ladder above. The player's rule: choose the highest version whose bitrate is at most 80% of the last measured speed (the 20% is a safety margin). The first segment starts low on purpose, so the video starts fast.

1. **Segment 1**: no measurement yet, so 360p (0.7 Mbps). Size: 0.7 x 4 = 2.8 megabits. The network gives 7 Mbps, so it arrives in 2.8 / 7 = 0.4 s. Playback starts with 4 s in the buffer.
2. **Segment 2**: measured 7 Mbps, 80% is 5.6, so 1080p (5 Mbps) fits. Size 20 megabits, download 20 / 7 = 2.86 s. During that time 2.86 s of video played, then 4 s arrived: buffer 4 - 2.86 + 4 = 5.14 s.
3. **Segment 3**: still 1080p, because the last measurement was 7 Mbps. But the train enters a tunnel and the network drops to 3 Mbps. Download takes 20 / 3 = 6.67 s, longer than the 5.14 s in the buffer, so the picture freezes for about 1.5 s.
4. **Segment 4**: measured 3 Mbps, 80% is 2.4, so 480p (1.2 Mbps). Size 4.8 megabits, 1.6 s to download. Buffer grows back to 6.4 s.

| Segment | Last speed | Choice | Download | Buffer after | Freeze |
| --- | --- | --- | --- | --- | --- |
| 1 | none | 360p | 0.4 s | 4.0 s | no |
| 2 | 7 Mbps | 1080p | 2.86 s | 5.14 s | no |
| 3 | 7 Mbps | 1080p | 6.67 s | 4.0 s | about 1.5 s |
| 4 | 3 Mbps | 480p | 1.6 s | 6.4 s | no |

Step 3 shows why real players do not rely on speed alone: they also watch the buffer, dropping quality fast when the buffer is low and climbing slowly when it is healthy. Each segment starts with a full picture (a **keyframe**), which is what makes switching size at every segment boundary possible.

### Why the factory works in parallel

Encoding a two-hour film into six sizes on one machine takes hours. The trick is to split the film into chunks (say 1,000) at points where a new full picture starts, give each chunk to a separate worker, encode them all at once, then stitch the results together. Hours become minutes. A **job queue** holds the work; if one worker dies, only its chunk is retried. Codecs matter here too: a **codec** is the compression method (H.264 plays everywhere; newer HEVC, VP9 and AV1 need fewer bits for the same quality but are slower to encode).

### Why the numbers point to a CDN

Using the topic's illustrative numbers: 50 million daily viewers watching 45 minutes each means about 50M x 45 / 1,440 = 1.6 million people watching at any moment on average, and roughly 4.7 million at a 3x peak. At 3 Mbps each, the peak is about 14 terabits per second. No single data center can push that. Segments never change once made, so they are perfect for caching at the edge, and your own servers only handle the small stuff: video titles, login and signed links. Metadata for 100 million videos at 1 KB each is just 100 GB; the video bytes are the real problem, and bandwidth out (egress) is the biggest cost.

### How you will use this

- In an interview, split the design into the upload and processing path and the watch path, and keep video bytes away from application servers.
- Upload big files in resumable chunks straight to object storage, then trigger processing through a queue.
- Mention the bitrate ladder, segments plus manifest, HLS for Apple devices and DASH elsewhere, and that the player decides quality.
- Put a CDN in front, with long cache times for segments and short ones for live manifests.
- For premium content, say segments are encrypted and the player gets a key from a license server (DRM).
- For live streaming, say segments are produced in real time and latency ranges from 15 to 30 s for standard HLS down to 2 to 5 s for low-latency variants.

## Core idea

### Requirements

**Functional**
- Upload videos (large files, flaky networks); watch videos on web, mobile, TV.
- Search and browse by metadata (title, tags, channel); recommendations (separate system).
- Playback adapts to network; supports seeking, resolutions, subtitles and multiple audio tracks.
- (Optional) live streaming, DRM, comments, view counts.

**Non-functional**
- **Smooth playback**: low startup time (under 2 s), minimal rebuffering.
- **Availability** and global reach; **durability** of originals (never lose the source).
- Cost efficiency: egress and storage dominate; transcoding is CPU/GPU heavy but bursty.
- Eventual consistency is fine for counts and recommendations.

### Estimates (illustrative assumptions)

| Quantity | Assumption | Result |
| --- | --- | --- |
| Uploads | 200,000 videos/day, avg original 200 MB | 40 TB/day raw |
| Transcoded renditions | about 2x original size across the ladder (varies widely with codec and ladder) | about 80 TB/day, about 30 PB/year new storage (plus 3x replication or erasure coding overhead) |
| Viewers | 50M DAU, 45 min/day, average 3 Mbps | each user about 1 GB/day, so about 50 PB/day egress |
| Concurrency | 50M x 45 / 1440 min = about 1.6M average concurrent viewers, peak 3x about 4.7M | about 14 Tbps peak at 3 Mbps |
| Metadata | 1 KB per video, 100M videos | 100 GB: fits comfortably in a sharded SQL/NoSQL store |

Conclusions: you cannot serve 14 Tbps from your own data centers' front doors; you need a **CDN** (or your own edge caches inside ISPs, like Netflix Open Connect). Metadata is tiny; video bytes are the problem. See [[back-of-envelope-estimation]].

### High-level architecture

```mermaid
flowchart LR
  U["Uploader"] -->|"resumable upload"| UP["Upload service"]
  UP --> RAW[("Raw blob store")]
  UP --> Q["Transcode job queue"]
  Q --> TW["Transcoding workers: GPU/CPU fleet"]
  TW --> OUT[("Processed blob store: segments + manifests")]
  TW --> MD[("Metadata DB")]
  TW --> TH["Thumbnails + captions + QC"]
  OUT --> OR["Origin / shield cache"]
  OR --> CDN["CDN edge"]
  V["Viewer player"] --> API["API: metadata, auth, URLs"]
  API --> MD
  V -->|"segments"| CDN
```

Control plane (API, metadata, auth, search) is separate from the data plane (video bytes), so the heavy traffic never touches application servers.

### Upload path

- Large files over unreliable networks need **resumable uploads**: the client splits the file into chunks (for example 8 MB), uploads each with the chunk index, and can resume after failure by asking which chunks exist. Protocols: tus.io, S3 **multipart upload** with pre-signed URLs (client uploads straight to object storage, not through your servers), Google resumable upload.
- When all parts arrive, the upload service marks the video `UPLOADED`, writes metadata and publishes a job to the transcode queue (see [[storage-blob-and-file]]).
- Validate type, size, virus/policy scanning, and copyright fingerprinting (Content ID style) as asynchronous stages.

### Transcoding pipeline

**Transcoding** converts the source into formats and bitrates devices can play. Raw uploads (H.264, ProRes, phone HEVC) are not directly streamable at scale.

Concepts:
- **Codec** (compression algorithm) vs **container** (file wrapper: MP4/fMP4, MPEG-TS, WebM, MKV).
- **Bitrate ladder**: a set of renditions, for example 240p@300 kbps, 360p@700 kbps, 480p@1.2 Mbps, 720p@2.5 Mbps, 1080p@5 Mbps, 4K@15 Mbps. Modern services use **per-title** or per-shot encoding (Netflix pioneered this) tuned to content complexity: an animated show needs fewer bits than a sports match for the same quality.
- **GOP (group of pictures)** and **keyframes**: segments must start on a keyframe so the player can switch quality at segment boundaries.

| Codec | Compression efficiency | Hardware decode | Licensing | Typical use |
| --- | --- | --- | --- | --- |
| **H.264 / AVC** | Baseline | Everywhere | Patent pool, widely licensed | Universal compatibility |
| **H.265 / HEVC** | About 30 to 50% fewer bits than H.264 | Most modern devices | Complex patent pools | Apple devices, 4K/HDR |
| **VP9** | Similar to HEVC | Wide (Android, Chrome, TVs) | Royalty-free (Google) | YouTube |
| **AV1** | About 30% or more better than HEVC | Growing hardware support (recent phones, GPUs, TVs) | Royalty-free (AOMedia) | Netflix, YouTube at scale; slow software encode |
| **AV2/VVC** | Next generation | Limited | Varies | Emerging; check current status |

Audio is encoded separately (AAC, Opus, Dolby/EAC3), with subtitles as WebVTT/TTML.

**Pipeline as a DAG** (directed acyclic graph of tasks), run by a workflow engine (Temporal, Airflow, Step Functions or an in-house scheduler):

```mermaid
flowchart LR
  I["Inspect + validate"] --> SPL["Split into chunks at scene/GOP boundaries"]
  SPL --> E1["Encode chunk 1 x ladder"]
  SPL --> E2["Encode chunk 2 x ladder"]
  SPL --> E3["Encode chunk N x ladder"]
  E1 --> PK["Package: segments + manifests"]
  E2 --> PK
  E3 --> PK
  I --> AU["Audio + captions"] --> PK
  I --> TH["Thumbnails + preview"]
  PK --> QC["Quality check (VMAF)"] --> PUB["Publish + invalidate caches"]
```

**Chunked parallel encoding** is the key scale trick: a 2-hour movie split into 1,000 chunks can be encoded by 1,000 workers in parallel, turning hours into minutes. Workers are stateless and pull from the queue; failed chunks retry independently (idempotent by `(video_id, chunk, rendition)`). Use spot/preemptible instances for cost, with checkpointing. Quality is measured with metrics such as **VMAF** (Netflix) to avoid wasting bits.

### Streaming protocols: HLS vs DASH vs others

The classic approach is **HTTP-based adaptive streaming**: the video is pre-cut into short **segments** (2 to 10 seconds) per rendition, served over plain HTTP, so any web server and CDN can deliver it.

| Protocol | Origin | Container | Manifest | Notes |
| --- | --- | --- | --- | --- |
| **HLS** (HTTP Live Streaming, RFC 8216) | Apple | MPEG-TS originally; **fMP4/CMAF** now | `.m3u8` playlists (master + media playlists) | Required for iOS Safari; supported nearly everywhere; low-latency extension (LL-HLS) |
| **MPEG-DASH** | ISO/MPEG standard | fMP4 / CMAF | `.mpd` XML | Codec-agnostic, open; not natively on iOS Safari; used by YouTube, Netflix on many devices |
| **CMAF** (Common Media Application Format) | Apple + Microsoft | fMP4 | Works with both HLS and DASH | Lets you store **one set of segments** and serve both manifests, halving storage and cache footprint |
| **Smooth Streaming** | Microsoft | fMP4 | `.ism` | Legacy |
| **Progressive download** | Plain MP4 over HTTP with range requests | MP4 | None | Single quality, simple; fine for short clips; poor adaptation |
| **RTMP / SRT** | Ingest from encoders (OBS) | FLV / MPEG-TS | n/a | Contribution protocols for live ingest, not for playback at scale |
| **WebRTC** | Real-time | RTP | Signalling | Sub-second latency, harder to scale; see [[realtime/webrtc]] |

An HLS master playlist (example):

```
#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
1080p/index.m3u8
```

Each media playlist lists segment files (`seg_00001.m4s`, ...) with durations.

### Adaptive bitrate (ABR) logic

The **player** (not the server) chooses the next segment's rendition:

1. Download segment N, measure throughput = bytes / time.
2. Estimate bandwidth (smoothed, for example EWMA) and track **buffer level** (seconds of video ahead).
3. Pick the highest rendition whose bitrate fits under the estimate with a safety margin; drop quickly when the buffer is low, step up slowly when it is healthy.

| ABR algorithm | Idea | Trade-off |
| --- | --- | --- |
| **Throughput-based** | Choose by estimated bandwidth | Reactive, oscillates on noisy networks |
| **Buffer-based** (BBA) | Choose by buffer occupancy | Stable, slower to ramp up |
| **Hybrid / control-theoretic** (MPC, BOLA, Pensieve-style RL) | Combine throughput prediction and buffer to optimize quality, rebuffers and switches | Best QoE; more complex |

**QoE** metrics: startup time, rebuffer ratio, average bitrate, switch count. Smaller segments adapt faster but add request overhead; start with a low-quality first segment for fast startup.

### CDN and delivery

- Segments are **immutable files** with long cache TTLs, ideal for CDN caching; manifests for live or changing content get short TTLs.
- Hierarchy: **edge** (near users) to **regional/shield** to **origin** (blob store). A shield layer collapses concurrent edge misses into a single origin request (**request coalescing**) so a premiere does not hammer the origin.
- Popular titles are **pre-positioned** (pushed to edge in off-peak hours based on predicted demand). Netflix's Open Connect places appliances inside ISP networks; the long tail is fetched on demand, and "head" content is served from edge caches.
- Multi-CDN with steering based on real-user measurements improves availability and cost.
- Signed URLs/cookies and token auth restrict access; geo-restriction at the CDN. See [[cdn-and-edge]].

### Metadata and API

```
POST /v1/videos                     -> { video_id, upload_url(s) }
POST /v1/videos/{id}/complete       -> triggers processing
GET  /v1/videos/{id}                -> title, status, manifest_url (signed), thumbnails
GET  /v1/videos/{id}/playback       -> returns signed manifest URL and DRM license server
GET  /v1/search?q=...               -> see search topic
```

Metadata (video, channel, tags, status `UPLOADED|PROCESSING|READY|FAILED`) lives in a relational or wide-column database sharded by `video_id`, fronted by a cache. View counts use batched/streamed aggregation (Kafka to counters) rather than synchronous increments. Search uses an inverted index ([[search-and-indexing-at-scale]]).

### DRM and content protection

Premium content uses **DRM** (Digital Rights Management): the segments are encrypted (CENC, Common Encryption) and the player obtains a key from a **license server** after authenticating. Three systems cover all devices: **Widevine** (Google: Chrome, Android), **FairPlay** (Apple), **PlayReady** (Microsoft). CMAF with CENC lets one encrypted file serve all. Simpler protection: signed URLs and AES-128 HLS encryption (weaker, keys can be shared).

### Live streaming (what changes)

Live adds an **ingest** step (RTMP or SRT from the broadcaster, or WebRTC/WHIP), a **real-time transcoder** that outputs segments as they are produced, and a rolling manifest. Latency choices: standard HLS/DASH 15 to 30 s, **LL-HLS / LL-DASH (CMAF chunked transfer)** 2 to 5 s, WebRTC under 1 s but hard to scale. Segments are short and manifests update every few seconds, so CDN caching windows are tiny. Recording and VOD replay reuse the same segments.

### Reliability and operations

- **Idempotent, retryable pipeline steps**; poison-pill handling for corrupt uploads; DLQ for failed jobs.
- Replicate or erasure-code stored data across zones; keep the original source forever (re-encode with newer codecs later).
- **Cost levers**: encode less popular videos with a cheaper ladder first and upgrade ("encode on demand") when views grow; tiered storage (hot, infrequent access, archive); better codecs reduce egress.
- Observability: per-stage latency, queue depth, encode failures, player telemetry (rebuffer rate by CDN/ISP/device).

## Example

### Transcode a video into an HLS ladder with FFmpeg

```bash
# Two renditions (720p, 360p), 4 s segments, fMP4 segments, master playlist generated
ffmpeg -i input.mp4 \
  -filter_complex "[0:v]split=2[v1][v2];[v1]scale=-2:720[v720];[v2]scale=-2:360[v360]" \
  -map "[v720]" -c:v:0 libx264 -b:v:0 2800k -maxrate:v:0 3000k -bufsize:v:0 6000k \
  -map "[v360]" -c:v:1 libx264 -b:v:1 800k  -maxrate:v:1 900k  -bufsize:v:1 1800k \
  -map 0:a -c:a aac -b:a 128k \
  -g 96 -keyint_min 96 -sc_threshold 0 \
  -f hls -hls_time 4 -hls_playlist_type vod -hls_segment_type fmp4 \
  -var_stream_map "v:0,a:0 v:1,a:0" -master_pl_name master.m3u8 \
  out/stream_%v/index.m3u8
# Result: out/master.m3u8, out/stream_0/ (720p) and out/stream_1/ (360p) with .m4s segments.
# -g 96 at 24 fps = keyframe every 4 s, matching the segment length so switching works.
```

### Orchestrating chunked encoding (Python sketch)

```python
def process_video(video_id: str):
    meta = inspect(f"raw/{video_id}")
    chunks = split_on_keyframes(meta, target_seconds=10)       # [(start, end), ...]
    ladder = choose_ladder(meta)                                # per-title ladder
    jobs = [(video_id, i, c, r) for i, c in enumerate(chunks) for r in ladder]
    results = run_parallel(encode_chunk, jobs)                  # idempotent; retried per job
    for r in ladder:
        package_hls_dash([x for x in results if x.rendition == r])
    write_manifests(video_id, ladder)
    if quality_check(video_id):                                 # e.g. VMAF above threshold
        mark_ready(video_id); invalidate_cdn(video_id)
```

### Worked ABR step

Buffer = 6 s, measured throughput = 4.2 Mbps, ladder = {0.8, 1.2, 2.5, 5, 8 Mbps}. With a safety factor 0.8, usable = 3.4 Mbps, so the player picks the 2.5 Mbps rendition. After a segment arrives at 1.0 Mbps measured, usable = 0.8 Mbps and buffer falls under 4 s: it drops to the 0.8 Mbps rendition immediately to avoid stalling.

## Pitfalls

- **Streaming the original upload**: unsupported codecs, huge bitrates, no adaptation. Always transcode to a ladder.
- **Proxying video through application servers**: use pre-signed URLs for upload and CDN for playback; app servers handle only metadata.
- **Segments not aligned on keyframes** or inconsistent across renditions: quality switches glitch or fail.
- **One monolithic transcode job per video**: slow and fragile; chunk and parallelize with idempotent tasks.
- **Fixed ladder for every title**: wastes bandwidth on simple content and under-serves complex content; use per-title tuning.
- **Cold-start origin stampede** for a viral or live event: use shield caches, request coalescing, pre-warming.
- **Ignoring codec/device matrix**: AV1 saves bandwidth only where hardware decode exists; fall back to H.264 and test by device.
- **Cache keys polluted with signed-URL parameters**, giving near-zero CDN hit rate; sign with tokens excluded from the cache key or use cookies.
- **Counting views synchronously** with a database row update per play: use batched event aggregation.

> **Note:** Egress is usually the biggest recurring cost, which is why large platforms invest in better codecs, per-title ladders and caches embedded inside ISPs. Optimizing bitrate by 10% at scale often saves more money than optimizing any server code.

## Revision questions

<details>
<summary>Why do we transcode into multiple renditions and segments instead of serving the uploaded file?</summary>

Viewers have different devices and bandwidths. Multiple renditions let the player adapt to network conditions, and short segments allow quality switches at segment boundaries and efficient CDN caching of immutable files over plain HTTP. The uploaded source may be in an unsupported codec or an unstreamably high bitrate.

</details>

<details>
<summary>Compare HLS and MPEG-DASH. What does CMAF change?</summary>

HLS (Apple, .m3u8 playlists) is required on iOS and supported broadly; DASH (ISO standard, .mpd manifest) is codec-agnostic and used widely elsewhere. Both are HTTP segmented adaptive streaming. CMAF standardizes fMP4 segments usable by both, so you store and cache one set of media files and just generate two manifests.

</details>

<details>
<summary>How would you speed up transcoding of a 2-hour video?</summary>

Split the source at keyframe or scene boundaries into chunks, encode chunks and renditions in parallel on a fleet of stateless workers coordinated by a workflow engine, then stitch and package. Tasks are idempotent so failed chunks retry independently; spot instances reduce cost.

</details>

<details>
<summary>How does adaptive bitrate selection work, and who makes the decision?</summary>

The client player decides. It measures download throughput and buffer level for each segment and picks the highest rendition that fits a safety-margined bandwidth estimate, dropping quickly when the buffer is low. Algorithms range from throughput-based to buffer-based (BBA, BOLA) to hybrid/ML models.

</details>

<details>
<summary>How do you deliver a newly released popular video to millions of simultaneous viewers?</summary>

Serve immutable segments through a CDN with long TTLs, use a shield tier with request coalescing so only one request per segment reaches the origin, pre-position popular content on edges before release, and possibly use multiple CDNs with steering. The origin and metadata services are never on the video byte path.

</details>

<details>
<summary>What changes for live streaming compared to video on demand?</summary>

An ingest protocol (RTMP/SRT/WebRTC), real-time transcoding, rolling manifests updated every segment, and a latency versus scale trade-off: standard HLS/DASH is 15 to 30 seconds, low-latency HLS/DASH about 2 to 5, WebRTC under a second but costly at scale. CDN TTLs for manifests become very small.

</details>

## Related

- [[cdn-and-edge]] for edge caching, shielding and invalidation
- [[storage-blob-and-file]] for object storage, multipart uploads and tiering
- [[search-and-indexing-at-scale]] for video search and ranking
- [[design-news-feed]] for feed and recommendation fanout
- [[realtime/webrtc]] and [[realtime/realtime-overview]] for low-latency live
- [[messaging/kafka]] for the job and event pipelines
- [[back-of-envelope-estimation]] for the numbers approach
- [[case-studies]] for the framework used on this page
