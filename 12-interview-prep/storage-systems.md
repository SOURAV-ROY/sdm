---
title: Storage Systems
related:
  - interview-prep/back-of-envelope-estimation
  - interview-prep/caching
  - interview-prep/consistency-patterns
  - interview-prep/database-scaling
  - interview-prep/databases
---

# Storage Systems — Core Concepts

<DifficultyBadge level="advanced" />

> **Interview Relevance: High** — Any system that stores media, files, or large data blobs requires you to choose the right storage type. "Design YouTube", "Design Dropbox", "Design S3" all depend on this.

---

## The Three Storage Types

```mermaid
flowchart TD
    subgraph BLOCK["🧱 Block Storage\n(Raw disk blocks)"]
        direction TB
        B1["Lowest level of abstraction\nData stored in fixed-size blocks\nNo file system — OS manages it"]
        B2["Examples:\nAWS EBS, Google Persistent Disk,\nSAN, NVMe drives"]
        B3["Use: OS boot volumes,\ndatabases (raw performance),\nVM disks"]
    end

    subgraph FILE["📁 File Storage\n(Hierarchical file system)"]
        direction TB
        F1["Traditional files & folders\nShared over network (NFS, SMB)\nMultiple clients mount the same FS"]
        F2["Examples:\nAWS EFS, Azure Files,\nNFS servers, NAS"]
        F3["Use: Shared config files,\nlegacy apps that need a file system,\nHome directories"]
    end

    subgraph OBJECT["📦 Object Storage\n(Flat key-value blobs)"]
        direction TB
        O1["Flat namespace (no hierarchy)\nEvery object = key + data + metadata\nHTTP API (PUT/GET/DELETE)"]
        O2["Examples:\nAWS S3, Google Cloud Storage,\nAzure Blob, MinIO"]
        O3["Use: Images, videos, backups,\nlogs, ML datasets,\nstatic website assets"]
    end

    style BLOCK fill:#ef4444,color:#fff,stroke:none
    style FILE fill:#f59e0b,color:#fff,stroke:none
    style OBJECT fill:#10b981,color:#fff,stroke:none
```

---

## Comparison Table

| Feature           | Block Storage            | File Storage          | Object Storage            |
| ----------------- | ------------------------ | --------------------- | ------------------------- |
| **Access method** | Raw I/O (OS/kernel)      | File system (NFS/SMB) | HTTP REST API             |
| **Hierarchy**     | None (raw blocks)        | Directories & files   | Flat (bucket + key)       |
| **Mutability**    | ✅ In-place update       | ✅ In-place update    | ❌ Replace whole object   |
| **Performance**   | ✅ Lowest latency        | Medium                | Higher latency (network)  |
| **Scalability**   | Limited (attached to VM) | Medium                | ✅ Unlimited (exabytes)   |
| **Cost**          | Highest ($/GB)           | Medium                | ✅ Cheapest ($/GB)        |
| **Sharing**       | ❌ Single VM only        | ✅ Multi-client mount | ✅ Global HTTP access     |
| **Durability**    | ✅ RAID replication      | ✅ RAID replication   | ✅ 11 nines (S3)          |
| **Best for**      | DBs, VM boot disk        | Shared config, legacy | Media, backups, data lake |

---

## Object Storage Deep Dive (S3)

Object storage is the **most discussed in interviews** — it underpins YouTube, Netflix, Dropbox, Instagram, and more.

### Core Concepts

```mermaid
flowchart LR
    subgraph S3_MODEL["AWS S3 Model"]
        direction TB
        BUCKET["🪣 Bucket\n(globally unique name)\nexample: 'my-app-videos'\nBelongs to a region"]

        OBJ1["📦 Object 1\nKey: 'videos/2024/cat.mp4'\nValue: [binary data — up to 5TB]\nMetadata: { content-type, size, etag, ... }"]

        OBJ2["📦 Object 2\nKey: 'thumbnails/2024/cat.jpg'\nValue: [binary data]\nMetadata: { ... }"]

        OBJ3["📦 Object 3\nKey: 'transcoded/cat_720p.mp4'\nValue: [binary data]"]

        BUCKET --> OBJ1 & OBJ2 & OBJ3
    end
```

### Uploading Large Files — Multipart Upload

```mermaid
sequenceDiagram
    participant C as 📱 Client
    participant API as ⚙️ App Server
    participant S3 as 📦 S3

    Note over C,S3: File: cat.mp4 (2GB)

    C->>API: POST /videos/upload
    API->>S3: CreateMultipartUpload("videos/cat.mp4")
    S3-->>API: uploadId: "abc-123"
    API-->>C: { uploadId: "abc-123", presigned_urls: [...] }

    Note over C,S3: Client uploads parts directly to S3 (parallel)
    C->>S3: PUT /part1 (512MB) — UploadId: abc-123
    C->>S3: PUT /part2 (512MB) — UploadId: abc-123
    C->>S3: PUT /part3 (512MB) — UploadId: abc-123
    C->>S3: PUT /part4 (512MB) — UploadId: abc-123

    S3-->>C: ETag for each part

    C->>S3: CompleteMultipartUpload(uploadId, [ETag1, ETag2, ETag3, ETag4])
    S3->>S3: Assemble parts into single object ✅
    S3-->>C: { location: "https://bucket.s3.amazonaws.com/videos/cat.mp4" }
```

**Multipart upload benefits:**

- ✅ Upload parts in parallel → much faster for large files
- ✅ Retry only failed parts (not the whole file)
- ✅ Required for files > 5GB (S3 limit on single PUT)
- ✅ Can pause and resume

### Pre-signed URLs — Secure Direct Upload

```mermaid
sequenceDiagram
    participant C as 📱 Client (Browser/Mobile)
    participant API as ⚙️ App Server
    participant S3 as 📦 S3

    Note over C,S3: ❌ Don't proxy through app server (wastes bandwidth + CPU)

    C->>API: "I want to upload a profile photo"
    API->>API: Verify user auth (JWT valid)
    API->>S3: GeneratePresignedURL("photos/user-42.jpg", TTL=300s)
    S3-->>API: Pre-signed URL (contains HMAC signature, expires in 5 min)
    API-->>C: { upload_url: "https://s3.amazonaws.com/...?X-Amz-Signature=..." }

    Note over C,S3: ✅ Client uploads DIRECTLY to S3
    C->>S3: PUT https://...presigned-url... [photo bytes]
    S3-->>C: 200 OK (ETag)

    C->>API: "Upload complete — photo key: photos/user-42.jpg"
    API->>API: Update DB: user 42 photo_url = CDN URL
```

---

## How S3 Works Internally

```mermaid
flowchart TD
    subgraph S3_INTERNAL["S3 Internal Architecture (simplified)"]
        CLIENT_API["Client: PUT bucket/key"]

        subgraph FRONTEND["Front-end Layer"]
            FE["Load Balancer\n+ Request Router"]
        end

        subgraph INDEX["Index Layer"]
            META["Metadata Store\n(key → location mapping)\nDistributed KV (DynamoDB-like)"]
        end

        subgraph STORAGE["Storage Layer"]
            SN1["Storage Node 1\n(chunk of data)"]
            SN2["Storage Node 2\n(replica 1)"]
            SN3["Storage Node 3\n(replica 2)"]
        end

        CLIENT_API --> FE
        FE -->|"Write key → location"| META
        FE -->|"Erasure code data\ninto chunks"| SN1 & SN2 & SN3
    end
```

**S3 Durability: 99.999999999% (11 nines)**

- Data split into chunks using **erasure coding** (like RAID 6 — can lose multiple chunks and still reconstruct)
- Stored across **≥ 3 Availability Zones** in a region
- Automatic bit-rot detection and self-healing

---

## Storage for Common Interview Systems

### Design YouTube — Video Storage Pipeline

```mermaid
flowchart TD
    UPLOAD["📱 Creator Uploads Video\n(Raw .mov, 4K, 10GB)"]

    subgraph INGEST["Ingest"]
        API3["Upload Service\n(generates pre-signed S3 URL)"]
        RAW_S3["📦 S3: raw-videos/\n(original file)"]
    end

    subgraph PROCESS["Processing Pipeline"]
        KAFKA2["Kafka\n(VideoUploaded event)"]
        WORKERS["Transcoding Workers\n(FFmpeg)\n- 1080p\n- 720p\n- 480p\n- 360p"]
    end

    subgraph DELIVER["Delivery"]
        CDN_S3["📦 S3: transcoded-videos/\nvideo-123/720p.mp4\nvideo-123/480p.mp4"]
        CDN2["🌐 CloudFront CDN\n(edge caching globally)"]
        VIEWER(["👤 Viewer"])
    end

    UPLOAD --> API3 --> RAW_S3
    RAW_S3 --> KAFKA2 --> WORKERS --> CDN_S3 --> CDN2 --> VIEWER
```

### Design Dropbox — File Sync

```mermaid
flowchart TD
    subgraph DROPBOX["Dropbox-style File Storage"]
        direction TB

        CLIENT_DB(["💻 Desktop Client\n(file watcher)"])
        BLOCK_SVC["Block Service\n(deduplication)"]
        META_DB[("Metadata DB\n(file → block list mapping)")]
        BLOCK_STORE["📦 S3\n(content-addressable:\nsha256(block) → data)"]
        NOTIF_SVC["Notification Service\n(WebSocket — tell other devices)"]

        CLIENT_DB -->|"File changed: cat.pdf\nCompute block hashes"| BLOCK_SVC
        BLOCK_SVC -->|"Check: blocks already in S3?\n(dedup — only upload new blocks)"| BLOCK_STORE
        BLOCK_SVC -->|"Update file → block list"| META_DB
        META_DB -->|"Sync event"| NOTIF_SVC
        NOTIF_SVC -->|"Hey, cat.pdf changed!"| CLIENT_DB
    end
```

**Dropbox deduplication insight:**

```
File: cat.pdf (100MB) split into 4MB blocks
Block hashes: [sha256_1, sha256_2, sha256_3...]

If sha256_3 already exists in S3 → skip uploading that block
Same block used across different files (e.g., attached PDFs) → stored once
Result: 50%+ storage savings on average
```

---

## Storage Tiers — Cost vs. Access Speed

```mermaid
flowchart LR
    subgraph TIERS["S3 Storage Classes (Hot → Cold)"]
        direction TB
        HOT["🔥 S3 Standard\n$0.023/GB/month\nLatency: ms\nUse: Active data, frequent access"]
        WARM["☀️ S3 Standard-IA\n(Infrequent Access)\n$0.0125/GB/month\n+ retrieval fee\nUse: Backups accessed monthly"]
        COOL["❄️ S3 Glacier\n$0.004/GB/month\nRetrieval: minutes–hours\nUse: Compliance archives"]
        COLD["🥶 S3 Glacier Deep Archive\n$0.00099/GB/month\nRetrieval: 12–48 hours\nUse: 7-year legal retention"]

        HOT --> WARM --> COOL --> COLD
    end
```

**Lifecycle policy (automatic tiering):**

```json
{
  "Rules": [
    { "Transition": { "Days": 30, "StorageClass": "STANDARD_IA" } },
    { "Transition": { "Days": 90, "StorageClass": "GLACIER" } },
    { "Expiration": { "Days": 365 } }
  ]
}
```

→ Hot for 30 days → cheaper for 60 more → archived → deleted after 1 year

---

## Interview Cheat Sheet

### One-Line Summaries

```
Block Storage:    Raw disk blocks — fastest I/O, single VM, databases (EBS)
File Storage:     Shared file system — multi-client, NFS (EFS)
Object Storage:   HTTP key-value blobs — unlimited, cheap, global (S3)
Multipart Upload: Split large files, upload parts in parallel, retry failed parts
Pre-signed URL:   Short-lived S3 URL for direct client upload — no server proxy
Erasure coding:   Like RAID — store redundant chunks, survive node failures
Deduplication:    Store unique blocks by hash — Dropbox saves 50%+ storage
Storage tiers:    Hot (ms) → Warm (IA) → Cold (Glacier) — tiered by access freq
CDN + S3:         S3 as origin, CloudFront at edge — global low-latency delivery
```

### The Interview Phrase

```
"For storing user-uploaded videos, I'd use S3 as the object store
 with a two-bucket approach: raw-videos for originals and
 transcoded-videos for processed output. Uploads go directly from
 the client to S3 via a pre-signed URL — this avoids proxying
 gigabytes of video through my app servers. For large files, I'd
 use S3 multipart upload with 100MB parts so chunks can be uploaded
 in parallel and failed parts retried individually. After upload,
 a VideoUploaded event triggers Kafka, which fans out to transcoding
 workers that produce 1080p/720p/480p variants. All variants are
 served through CloudFront so viewers get the nearest edge node.
 Raw originals are moved to S3 Glacier after 90 days via a
 lifecycle policy to cut storage costs."
```

---

## Red Flags vs. Green Flags

| 🔴 Red Flag                         | 🟢 Green Flag                                      |
| ----------------------------------- | -------------------------------------------------- |
| Proxy uploads through app server    | Use pre-signed URLs for direct client-to-S3 upload |
| Single PUT for 10GB video file      | Multipart upload — parallel + resumable            |
| Store everything in S3 Standard     | Lifecycle policies to tier cold data to Glacier    |
| Use block storage for media files   | Object storage (S3) for unstructured blobs         |
| Use object storage for a running DB | Block storage (EBS) for low-latency DB I/O         |
| No deduplication for user file sync | Content-addressable storage (hash-keyed blocks)    |

> [!IMPORTANT]
> **Never proxy large file uploads through your app servers.** It wastes CPU, memory, and bandwidth. Always generate a pre-signed URL and let the client upload directly to S3. Your server only processes the metadata.

> [!TIP]
> For "Design Dropbox" questions, the key insight is **block-level deduplication**: split files into 4MB chunks, hash each chunk, only store unique chunks. This is what makes Dropbox storage-efficient and sync fast — only changed blocks are re-uploaded.
