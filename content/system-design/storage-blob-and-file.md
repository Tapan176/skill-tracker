---
title: "Blob, block and file storage"
summary: "Object, block and file storage compared: S3-style buckets, presigned URLs, multipart upload, consistency, storage classes, erasure coding, plus data lakes and when to use each storage type."
parent: null
order: 120
level: intermediate
tags: [system-design, storage, s3, object-storage]
updated: 2026-12-08
sources:
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html
  - https://cloud.google.com/storage/docs/introduction
  - https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html
---

## TL;DR

There are three storage models. **Block storage** is a raw disk volume attached to one machine (databases, boot disks). **File storage** is a shared hierarchical file system accessed over a network (NFS, SMB). **Object (blob) storage** is a flat key-to-object store accessed over HTTP (S3), cheap, enormously scalable and durable, the default home for images, videos, backups and data lakes. Apps usually upload and download objects directly with **presigned URLs** and **multipart uploads**, not through the app server.

## Core idea

### The three storage models

**Block storage** exposes a device as fixed-size blocks that the operating system formats with a file system. It offers low latency and random read/write, and is usually attached to one instance (AWS EBS, Google Persistent Disk and Hyperdisk, Azure Managed Disks, SAN with iSCSI or NVMe-oF). Databases and boot volumes live here. Capacity and IOPS are provisioned per volume.

**File storage** is a hierarchy of directories and files with POSIX-like semantics (locks, rename, append) shared by many clients through a protocol: NFS, SMB/CIFS (AWS EFS and FSx, Azure Files, Google Filestore). Use it for shared content, home directories and legacy applications that need a mounted path. Scaling metadata (directory listings, locks) is the hard part.

**Object storage** stores **objects** (data bytes plus metadata) in flat **buckets** addressed by a **key** (`photos/2026/cat.jpg` is just a string; the "folders" are a naming convention using prefixes). Operations are `PUT`, `GET`, `DELETE`, `LIST`, over HTTP. Objects are immutable: to change one you upload a new version, there is no partial in-place update or append (except features such as S3 Express One Zone append). Examples: Amazon S3, Google Cloud Storage, Azure Blob Storage, Cloudflare R2, MinIO and Ceph (self-hosted).

| Aspect | Block | File | Object |
| --- | --- | --- | --- |
| Access | Raw device via OS | Mounted path (NFS/SMB) | HTTP API (S3) |
| Structure | Fixed-size blocks | Directory tree | Flat keys in buckets |
| Edit in place | Yes | Yes | No (replace whole object) |
| Latency | Lowest (sub-ms to ms) | Low to medium | Tens of ms (first byte) |
| Sharing | Usually one host (multi-attach exists) | Many hosts | Anyone with credentials, globally |
| Scale | TBs per volume | PBs, metadata limits | Practically unlimited |
| Cost | Highest per GB | Medium | Lowest per GB |
| Typical use | Databases, VMs | Shared files, CMS, lift-and-shift | Media, backups, logs, data lakes, static sites |

### How object stores achieve durability

Providers advertise very high durability (S3 Standard: 99.999999999%, "eleven nines", across at least three availability zones) by storing redundant data. Two techniques:

- **Replication**: keep full copies (3x). Simple and fast reads, 200% overhead.
- **Erasure coding**: split an object into `k` data shards and compute `m` parity shards (for example Reed-Solomon 10+4); any `k` of `k+m` shards rebuild the object. Overhead is `m/k` (40% for 10+4) while tolerating `m` simultaneous losses. Trade-off: rebuild and small-object reads cost more CPU and network. Large systems often replicate hot or small data and erasure-code cold data.

**Consistency**: S3 provides strong read-after-write consistency for PUT, DELETE and LIST since December 2020. Other stores (GCS, Azure Blob) are also strongly consistent. Older eventual-consistency advice no longer applies to them; Ceph and some compatible stores may differ.

### Presigned URLs

Streaming a 2 GB video through your API server wastes bandwidth and ties up workers. A **presigned URL** is a time-limited URL containing a signature made with your credentials, granting one operation (GET or PUT of a specific key) to whoever holds it.

```mermaid
sequenceDiagram
  participant C as Client
  participant A as App server
  participant S as Object store
  C->>A: request upload (name, size, type)
  A->>A: authorize, choose key
  A-->>C: presigned PUT URL (expires in minutes)
  C->>S: PUT bytes directly
  S-->>C: 200 OK
  C->>A: confirm upload (or event notification)
```

Good practice: short expiry (minutes), constrain key, content type and maximum size (S3 presigned POST policies allow `content-length-range` conditions), generate the key server-side (a UUID), and let the store notify you (S3 Event Notifications to SQS, SNS, Lambda or EventBridge) so you mark the upload complete, scan it and generate thumbnails. Downloads use presigned GET URLs or, for public content, a CDN in front ([[cdn-and-edge]]) with signed URLs or cookies for private content.

### Multipart upload and resumability

A single `PUT` is limited (S3: 5 GB) and restarts from zero on failure. **Multipart upload** splits a large object into parts uploaded independently and in parallel:

1. `CreateMultipartUpload` returns an `UploadId`.
2. `UploadPart` for each part (S3: 5 MiB to 5 GiB per part, up to 10,000 parts, objects up to 5 TiB), each returning an **ETag**.
3. `CompleteMultipartUpload` with the list of part numbers and ETags assembles the object.

Benefits: parallel throughput, retry only failed parts, resume after a crash, start before the whole file exists. Always add a **lifecycle rule** to abort incomplete multipart uploads, since orphaned parts are billed. For browsers, other approaches include the **tus** resumable upload protocol and chunking at the application layer. Reads can use HTTP **range requests** (`Range: bytes=0-1048575`) to fetch pieces or support video seeking.

### Design considerations

- **Keys and prefixes**: keys are not hierarchical; S3 scales request rates per prefix (at least 3,500 writes and 5,500 reads per second per prefix, and prefixes are partitioned automatically), so spreading is rarely a manual concern now, but avoid hot single keys.
- **Metadata**: keep rich metadata (owner, size, hash, status) in a database; the object store holds bytes. `LIST` is slow and expensive at scale.
- **Storage classes** (S3 names, similar tiers exist elsewhere): Standard, Intelligent-Tiering, Standard-IA, One Zone-IA, Glacier Instant Retrieval, Glacier Flexible Retrieval, Glacier Deep Archive, plus Express One Zone for low latency. Lifecycle rules move or expire objects by age. Cheaper classes charge retrieval fees, minimum storage duration and have slower retrieval.
- **Versioning, object lock (WORM), replication** (cross-region replication for disaster recovery), **encryption** (SSE-S3, SSE-KMS, client-side), **access control** (IAM policies, bucket policies, block public access; see [[devops/aws-vpc-iam]]).
- **Content integrity**: store checksums (SHA-256, CRC32C) and verify after upload; use **content-addressed keys** (key = hash) for deduplication.
- **Chunking and dedupe** (Dropbox style): split files into blocks (4 MB), hash each, upload only new blocks, store a manifest. Enables sync of small edits and cross-user dedupe (watch privacy and security implications).
- **Egress and request costs** often dominate; R2 and some providers charge no egress fee.

### Data lakes, lakehouses and file formats

A **data lake** keeps raw and curated data of any shape (logs, JSON, Parquet, images) in object storage so many engines can query it (Spark, Trino, Athena, BigQuery external tables). Organise zones: raw (bronze), cleaned (silver), curated (gold). Use columnar formats (**Parquet**, **ORC**) with partitioned prefixes (`dt=2026-12-08/`) so queries read only the needed columns and partitions ([[databases/columnar-analytics]]). **Lakehouse table formats** (Apache Iceberg, Delta Lake, Apache Hudi) add ACID transactions, schema evolution and time travel on top of object storage by keeping metadata and manifest files, since objects themselves are immutable.

Other layers: **distributed file systems** (HDFS, with a NameNode for metadata and 128 MB blocks replicated 3x, or erasure-coded), **Ceph** (one cluster exposing block via RBD, file via CephFS and object via RGW), **FUSE adapters** (s3fs, Mountpoint for S3) which present buckets as file systems with caveats (no atomic rename, slow listing).

### Choosing

| Need | Choose |
| --- | --- |
| Database data files, low-latency random I/O | Block |
| Shared mounted directory, POSIX semantics | File |
| User uploads, media, static assets, backups, logs | Object |
| Analytics over huge datasets | Object + Parquet/Iceberg |
| Cold archive for compliance | Object archive class |
| High-throughput scratch for HPC and ML training | Parallel file system (FSx for Lustre) |

## Explained simply

Block storage is a hard drive you plug into one computer: fast, but yours alone. File storage is a shared office filing cabinet with drawers and folders everyone on the network can open, with rules about who edits what. Object storage is a huge warehouse with a coat-check: hand over any item with a label (the key) and get a ticket; to change it, hand in a new item with the same label. The warehouse never lets you scribble on part of it, but it can hold unlimited items and keeps spare copies in other buildings. A presigned URL is a one-time pass the front desk gives you to walk straight to the warehouse door without carrying the box through the office.

## Example

### Presigned upload with the AWS SDK (TypeScript)

```ts
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

const s3 = new S3Client({ region: process.env.AWS_REGION }); // credentials come from the environment/role

export async function createUploadUrl(userId: string, contentType: string) {
  const key = `uploads/${userId}/${randomUUID()}`;           // server-chosen key
  const cmd = new PutObjectCommand({
    Bucket: process.env.BUCKET!, Key: key, ContentType: contentType,
  });
  const url = await getSignedUrl(s3, cmd, { expiresIn: 300 }); // valid 5 minutes
  return { key, url };
}
// Client: fetch(url, { method: "PUT", headers: { "Content-Type": contentType }, body: file })
```

### Multipart upload from the command line

```bash
$ aws s3 cp backup.tar.gz s3://$BUCKET/backups/ --expected-size 8000000000
# the CLI switches to multipart automatically above multipart_threshold (default 8 MB)
$ aws s3api list-multipart-uploads --bucket $BUCKET
{ "Uploads": [ { "Key": "backups/backup.tar.gz", "UploadId": "..." } ] }   # leftovers from failed runs
$ aws s3api abort-multipart-upload --bucket $BUCKET --key backups/backup.tar.gz --upload-id $UPLOAD_ID
```

### Lifecycle rule and a worked cost scenario

```json
{ "Rules": [
  { "ID": "tiering", "Status": "Enabled", "Filter": { "Prefix": "logs/" },
    "Transitions": [ { "Days": 30, "StorageClass": "STANDARD_IA" }, { "Days": 180, "StorageClass": "GLACIER" } ],
    "Expiration": { "Days": 730 },
    "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 } } ] }
```

Illustrative estimate: 10 million photo uploads per day averaging 2 MB is 20 TB per day, about 7.3 PB per year before replication. At about 230 uploads per second average the bytes per second are 460 MB/s, which is why uploads must bypass the app servers. Use the arithmetic from [[back-of-envelope-estimation]] and current provider pricing for real costs.

## Pitfalls

- Proxying large uploads and downloads through the application server instead of presigned URLs and a CDN.
- Long-lived or over-permissive presigned URLs, or letting clients choose keys (path overwrite, enumeration).
- Public buckets by accident; enable block public access and audit policies.
- Incomplete multipart uploads accumulating hidden cost.
- Using `LIST` as a database; keep an index in a real database.
- Treating a FUSE-mounted bucket like a POSIX file system (rename is copy plus delete, no locks, slow small writes).
- Many tiny objects, which inflate request cost and metadata, and hit minimum-size charges in infrequent-access classes; batch or pack them.
- Ignoring retrieval fees, minimum duration and egress charges when picking cold tiers.

> **Note:** Object stores are strongly consistent in S3 and GCS today, but never rely on cross-region replication being instant; it is asynchronous.

## Revision questions

<details>
<summary>Compare block, file and object storage and say what you would use for a database, a shared team drive and user photo uploads.</summary>

Block is a raw volume with lowest latency for databases; file gives a shared mounted hierarchy with POSIX semantics for team drives (NFS/SMB); object is flat, HTTP-accessed, immutable and cheapest at scale for photos. So: block, file, object respectively.

</details>

<details>
<summary>How would you let users upload 1 GB videos without overloading your servers?</summary>

The server authorizes the request and returns a presigned URL (or multipart presigned URLs) with a short expiry and constrained key and content type. The client uploads directly to object storage in parallel parts with retries, then an event notification triggers processing such as transcoding. Downloads are served via a CDN.

</details>

<details>
<summary>How does multipart upload work and why use it?</summary>

You initiate an upload to get an ID, upload numbered parts independently (in S3 5 MiB to 5 GiB each, up to 10,000 parts), then complete by listing parts and ETags so the store assembles the object. It enables parallelism, resumability and partial retries; configure a lifecycle rule to abort stale uploads.

</details>

<details>
<summary>Replication versus erasure coding for durability?</summary>

Replication keeps full copies (3x, 200% overhead) with simple fast reads. Erasure coding stores k data and m parity shards, tolerating m losses with m/k overhead, for example 40% for 10+4, at the cost of more CPU and network on reads and repair. Hot or small data is often replicated; cold, large data erasure coded.

</details>

<details>
<summary>What is a data lake and why use Parquet and table formats like Iceberg?</summary>

A data lake stores raw and curated data in cheap object storage for many engines. Parquet is columnar and compressed so queries read only needed columns and partitions. Iceberg, Delta and Hudi add transactions, schema evolution and time travel via metadata on top of immutable objects.

</details>

<details>
<summary>Why can't you append to or edit part of an S3 object, and what do you do instead?</summary>

Objects are immutable units addressed by key; the store replaces the whole object atomically. Write a new object or new version, use multipart to assemble large objects, or keep mutable data in a database or block volume. Append exists in some specialised offerings but not as a general model.

</details>

## Related

- [[cdn-and-edge]] for serving objects close to users
- [[back-of-envelope-estimation]] for storage and bandwidth sizing
- [[design-video-streaming]] for upload, transcode and chunked delivery
- [[replication]] for copies and cross-region replication
- [[devops/aws-core]] for S3, EBS and EFS in AWS
- [[devops/aws-vpc-iam]] for bucket policies and IAM
- [[databases/columnar-analytics]] for Parquet and analytics engines
- [[backend/databases-relational]] for what belongs in a database instead of a blob
