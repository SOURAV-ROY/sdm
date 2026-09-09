# 🎬 Netflix System Design & Architecture

<DifficultyBadge level="intermediate" />

> A deep-dive into how Netflix serves **260M+ subscribers** across **190 countries**, streaming **~15% of global internet traffic** at peak hours.

---

## 📐 Table of Contents

1. [High-Level Architecture Overview](#architecture-overview)
2. [Client Layer](#client-layer)
3. [API Gateway & Load Balancing](#api-gateway)
4. [Microservices Architecture](#microservices)
5. [Video Encoding Pipeline](#video-encoding)
6. [Content Delivery Network (Open Connect)](#cdn)
7. [Data Storage Strategy](#data-storage)
8. [Recommendation Engine](#recommendations)
9. [Real-Time Streaming Data Pipeline](#data-pipeline)
10. [Fault Tolerance & Resilience](#fault-tolerance)
11. [Security Architecture](#security)
12. [Capacity & Scale Estimates](#capacity)
13. [Complete System Flow](#system-flow)
14. [Technology Stack Summary](#tech-stack)

---

## <a id="architecture-overview"></a>1. High-Level Architecture Overview

Netflix is a **cloud-native** platform built entirely on **AWS**, using a microservices architecture. It is split into three major zones:

- **Client Zone** — Apps (TV, mobile, web, game consoles)
- **Backend Zone** — AWS-hosted microservices + data stores
- **CDN Zone** — Open Connect Appliances (OCA) deployed at ISPs globally

```mermaid
flowchart TD
    subgraph Clients["📱 Client Layer"]
        A1[Web Browser]
        A2[iOS / Android App]
        A3[Smart TV / Roku]
        A4[Game Console / Set-top Box]
    end

    subgraph CDN["🌐 Open Connect CDN"]
        C1[OCA - ISP Tier 1]
        C2[OCA - ISP Tier 2]
        C3[OCA - Regional Cache]
    end

    subgraph AWS["☁️ AWS Backend - us-east-1 / Multi-region"]
        subgraph Gateway["API Gateway Layer"]
            G1[Zuul API Gateway]
            G2[Eureka Service Discovery]
            G3[Ribbon Load Balancer]
        end

        subgraph Services["Core Microservices"]
            S1[Auth Service]
            S2[User Profile Service]
            S3[Recommendation Service]
            S4[Search Service]
            S5[Playback Service]
            S6[Billing Service]
            S7[Content Metadata Service]
        end

        subgraph Data["Data Layer"]
            D1[(MySQL - Billing)]
            D2[(Cassandra - User Activity)]
            D3[(ElasticSearch - Search)]
            D4[(Redis - Sessions/Cache)]
            D5[(S3 - Media Assets)]
            D6[(Kafka - Event Streams)]
        end
    end

    Clients -->|HTTPS| G1
    G1 --> Services
    Services --> Data
    Clients -->|Video Stream| CDN
    CDN -->|Cache Miss| D5
```

---

## <a id="client-layer"></a>2. Client Layer

Netflix supports **2000+ device types**. Each client handles adaptive streaming differently but follows a common protocol.

### Key Responsibilities

| Component        | Role                                                        |
| ---------------- | ----------------------------------------------------------- |
| **Player SDK**   | Adaptive bitrate (ABR) switching using custom algorithms    |
| **DASH / HLS**   | Streaming protocols for video delivery                      |
| **DRM Client**   | Widevine (Android), FairPlay (Apple), PlayReady (Microsoft) |
| **Pre-fetching** | Downloads next episode proactively on Wi-Fi                 |

### Example: Adaptive Bitrate Logic

```
User starts stream at 4K (15 Mbps)
  └─> Network drops to 5 Mbps
        └─> Player detects buffer under-run
              └─> Switches to 1080p (8 Mbps) segment
                    └─> Network recovers
                          └─> Gradually steps back up to 4K
```

---

## <a id="api-gateway"></a>3. API Gateway & Load Balancing

Netflix open-sourced much of its infrastructure stack.

```mermaid
flowchart LR
    Client -->|Request| Zuul["Zuul\n(API Gateway)"]
    Zuul -->|Auth Token Validation| Auth["Auth Service\n(OAuth 2.0)"]
    Zuul -->|Route to service| Ribbon["Ribbon\n(Client-Side Load Balancer)"]
    Ribbon -->|Discover instances| Eureka["Eureka\n(Service Registry)"]
    Ribbon -->|Forward| MS["Target Microservice"]

    Zuul -->|Rate Limiting| RL["Rate Limiter\n(Leaky Bucket)"]
    Zuul -->|Circuit Breaker| Hystrix["Hystrix\n(Circuit Breaker)"]
```

### Netflix OSS Stack

| Tool         | Function                                 |
| ------------ | ---------------------------------------- |
| **Zuul**     | Edge proxy, routing, auth, rate limiting |
| **Eureka**   | Service discovery registry               |
| **Ribbon**   | Client-side load balancing               |
| **Hystrix**  | Circuit breaker pattern                  |
| **Archaius** | Dynamic property management              |
| **Feign**    | Declarative HTTP client                  |

### Example Flow — User Clicks "Play"

```
1. Client sends GET /playback?contentId=tt1234 to Zuul
2. Zuul validates JWT token with Auth Service
3. Zuul looks up Playback Service instances in Eureka
4. Ribbon selects healthy instance (least connections)
5. Playback Service fetches manifest from Content Metadata
6. Returns CDN URLs for video chunks → Client starts streaming
```

---

## <a id="microservices"></a>4. Microservices Architecture

Each Netflix service owns its data and is independently deployable.

```mermaid
flowchart TD
    subgraph UserDomain["👤 User Domain"]
        US[User Service]
        PS[Profile Service]
        BS[Billing Service]
    end

    subgraph ContentDomain["🎬 Content Domain"]
        CMS[Content Metadata Service]
        SS[Search Service]
        RS[Recommendation Service]
    end

    subgraph PlaybackDomain["▶️ Playback Domain"]
        PB[Playback Service]
        AB[ABR Optimizer]
        DRM[DRM License Service]
    end

    subgraph NotifDomain["🔔 Notification Domain"]
        NS[Notification Service]
        ES[Email Service]
        PNS[Push Notification Service]
    end

    US --> PS
    US --> BS
    PB --> CMS
    PB --> DRM
    PB --> AB
    RS --> CMS
    SS --> CMS

    KafkaBus["📨 Kafka Event Bus"]
    US -->|user.created| KafkaBus
    BS -->|payment.processed| KafkaBus
    PB -->|view.started| KafkaBus
    KafkaBus --> NS
    KafkaBus --> RS
```

### Decomposition Strategy

Netflix uses **domain-driven design** to split services:

```
netflix-services/
├── user-service/         # Signup, login, profile CRUD
├── billing-service/      # Subscriptions, payments (Stripe)
├── content-service/      # Titles, metadata, thumbnails
├── recommendation-svc/   # ML-based recommendations
├── search-service/       # ElasticSearch-backed search
├── playback-service/     # Streaming manifest, DRM
├── encoding-service/     # Video transcoding pipeline
└── notification-service/ # Email, push, in-app alerts
```

---

## <a id="video-encoding"></a>5. Video Encoding Pipeline

Netflix encodes every title into **~1200+ format variants** for different devices, resolutions, and codecs.

```mermaid
flowchart LR
    Upload["📼 Studio\nUploads Master\n(4K ProRes RAW)"]
    S3Raw["S3\nRaw Storage"]

    subgraph Encoding["🎛️ Encoding Farm (EC2 Spot Instances)"]
        QC[Quality Control\n& Validation]
        SC[Scene Change\nDetection]

        subgraph Parallel["Parallel Encoding Jobs"]
            E1["H.264\n360p–1080p"]
            E2["H.265/HEVC\n1080p–4K"]
            E3["VP9\nAndroid/Chrome"]
            E4["AV1\nNew gen devices"]
        end

        AU[Audio Tracks\nDolby Atmos / 5.1]
        SU[Subtitles\n30+ languages]
    end

    CDNPush["📤 Push to\nOpen Connect CDN"]

    Upload --> S3Raw --> QC --> SC
    SC --> Parallel
    SC --> AU
    SC --> SU
    Parallel --> CDNPush
    AU --> CDNPush
    SU --> CDNPush
```

### Encoding Details

| Codec        | Use Case                    | Compression           |
| ------------ | --------------------------- | --------------------- |
| H.264 (AVC)  | Legacy devices, wide compat | Baseline              |
| H.265 (HEVC) | 4K HDR content              | 40% better than H.264 |
| VP9          | Android, Chrome             | 35% better than H.264 |
| AV1          | New smart TVs, future-proof | 50% better than H.264 |

### Per-Encoding Profiles (example for 1 title)

```
Resolution   Bitrate       Codec    File Size
-----------------------------------------------
240p         0.235 Mbps    H.264    ~100 MB
360p         0.560 Mbps    H.264    ~240 MB
480p         1.050 Mbps    H.264    ~450 MB
720p         2.800 Mbps    H.264    ~1.2 GB
1080p        5.800 Mbps    H.265    ~1.5 GB (HEVC savings)
4K HDR      15.600 Mbps    AV1      ~3.0 GB (AV1 savings)
-----------------------------------------------
Total for 2hr movie: ~120 variants × avg 800MB = ~96 GB/title
```

---

## <a id="cdn"></a>6. Content Delivery Network (Open Connect)

Netflix built its **own CDN** — Open Connect — instead of paying Akamai/Cloudflare.

```mermaid
flowchart TD
    subgraph Netflix_AWS["☁️ Netflix AWS (Origin)"]
        Origin["Origin Servers\nS3 + EC2"]
    end

    subgraph IXP["🌐 Internet Exchange Points (IXP)"]
        IXP1["NYC IXP\nOCA Cluster"]
        IXP2["London IXP\nOCA Cluster"]
        IXP3["Singapore IXP\nOCA Cluster"]
    end

    subgraph ISP["🏠 ISP Embedded OCAs"]
        ISP1["Comcast\nOCA Appliance"]
        ISP2["Verizon\nOCA Appliance"]
        ISP3["AT&T\nOCA Appliance"]
        ISP4["Reliance Jio\nOCA Appliance"]
    end

    Users["👥 End Users"]

    Origin -->|Nightly Fill\nOff-peak hours| IXP1 & IXP2 & IXP3
    IXP1 -->|Fill| ISP1 & ISP2
    IXP2 -->|Fill| ISP3
    IXP3 -->|Fill| ISP4

    Users -->|DNS Steering| ISP1
    Users -->|Closest OCA| ISP2
```

### How Steering Works

```
User clicks Play in New York:
1. DNS query → Netflix Steering Service
2. Netflix checks: which OCA is closest to user's IP?
3. Also checks: what's the OCA's load and cache hit rate?
4. Returns CDN URL pointing to nearest healthy OCA
5. Client fetches video chunks from OCA directly

If OCA Cache Miss:
OCA → IXP cluster → Origin (S3) → fill OCA cache → serve user
```

### Open Connect Appliances (OCAs)

| Tier  | Hardware        | Storage               | Location         |
| ----- | --------------- | --------------------- | ---------------- |
| Small | 36TB HDD        | Cache popular content | ISP co-location  |
| Large | 100TB HDD + SSD | Cache entire catalog  | IXP data centers |
| Flash | All-NVMe SSD    | Ultra-low latency     | Top-tier ISPs    |

---

## <a id="data-storage"></a>7. Data Storage Strategy

Netflix uses **polyglot persistence** — the right database for each use case.

```mermaid
flowchart LR
    subgraph Operational["🔄 Operational Stores"]
        MySQL["MySQL\n+ RDS\nBilling, Users"]
        Cassandra["Apache Cassandra\nUser activity,\nViewing history"]
        Redis["Redis Cluster\nSessions, Cache\nRate limiting"]
    end

    subgraph Analytical["📊 Analytical Stores"]
        Hive["Apache Hive\nData Warehouse"]
        Presto["Presto\nAd-hoc queries"]
        Spark["Apache Spark\nML Training"]
        S3_DL["S3 Data Lake\nRaw events"]
    end

    subgraph Search["🔍 Search"]
        ES["ElasticSearch\nContent search\nFull-text index"]
    end

    subgraph Streaming["⚡ Stream Processing"]
        Kafka["Apache Kafka\n700B events/day"]
        Flink["Apache Flink\nReal-time aggregations"]
    end

    App["Microservices"] --> MySQL & Cassandra & Redis & ES
    App -->|Events| Kafka
    Kafka --> Flink
    Kafka --> S3_DL
    S3_DL --> Hive --> Presto
    S3_DL --> Spark
```

### Database Selection Rationale

| Database          | Use Case                      | Why?                                                       |
| ----------------- | ----------------------------- | ---------------------------------------------------------- |
| **MySQL**         | Billing, user accounts        | ACID, strong consistency needed                            |
| **Cassandra**     | Viewing history, ratings      | Write-heavy, globally distributed, eventual consistency OK |
| **Redis**         | Sessions, rate limit counters | Sub-millisecond reads, TTL support                         |
| **ElasticSearch** | Title search, autocomplete    | Full-text search, faceting                                 |
| **S3**            | Video files, thumbnails       | Infinite storage, cheap, durable                           |
| **Kafka**         | Event streaming               | High-throughput, durable log                               |

### Cassandra Data Model Example

```
Table: viewing_history
Partition Key: user_id
Clustering Key: watched_at (DESC)

user_id     | watched_at           | content_id | progress_pct | device
------------+----------------------+------------+--------------+--------
usr_123     | 2024-01-15 20:30:00  | tt0944947  | 45%          | TV
usr_123     | 2024-01-14 21:00:00  | tt0903747  | 100%         | Mobile
usr_123     | 2024-01-13 19:45:00  | tt1254207  | 23%          | Web
```

---

## <a id="recommendations"></a>8. Recommendation Engine

Netflix's recommendation system drives **~80% of content watched**.

```mermaid
flowchart TD
    subgraph DataSources["📡 Data Sources"]
        VH[Viewing History]
        SR[Search & Browse]
        RT[Ratings & Thumbs]
        DV[Device & Time]
        SI[Similar Users]
    end

    subgraph Offline["🌙 Offline Pipeline (Spark)"]
        CF[Collaborative\nFiltering]
        CB[Content-Based\nFiltering]
        MF[Matrix\nFactorization]
        NLP[NLP on\nDescriptions]
    end

    subgraph NearRealTime["⚡ Near Real-Time (Flink)"]
        SE[Session-based\nExploration]
        TH[Trending\nHot Content]
    end

    subgraph Serving["🎯 Recommendation Serving"]
        RC[Ranker &\nCandidate Selector]
        AB[A/B Test\nAssignment]
        PG[Page\nGenerator]
    end

    DataSources --> Offline & NearRealTime
    Offline -->|Pre-computed vectors| RC
    NearRealTime -->|Live signals| RC
    RC --> AB --> PG

    PG --> Rows["Home Page Rows\n'Because you watched...',\n'Trending Now',\n'Top Picks for You'"]
```

### Recommendation Algorithms

| Algorithm                     | Description                 | Example                                                     |
| ----------------------------- | --------------------------- | ----------------------------------------------------------- |
| **Collaborative Filtering**   | Users with similar taste    | "Users who watched Stranger Things also liked Dark"         |
| **Content-Based**             | Match content attributes    | Genre, actors, director, tone                               |
| **Matrix Factorization**      | Latent factor decomposition | Finds hidden preference patterns                            |
| **Contextual Bandits**        | Real-time exploration       | Tests new content on similar users                          |
| **Thumbnail Personalization** | Shows best image per user   | Action fan sees action shot vs. romance fan sees love scene |

### Thumbnail A/B Test Example

```
Title: "The Crown"
├── Thumbnail A: Queen Elizabeth II portrait  → CTR: 3.2%
├── Thumbnail B: Scene of drama/conflict      → CTR: 4.8%
└── Thumbnail C: Family sitting together      → CTR: 2.9%

Winner: Thumbnail B → served to all users (until next test)
Personalization: History + period drama fans get Thumbnail A
```

---

## <a id="data-pipeline"></a>9. Real-Time Streaming Data Pipeline

Netflix processes **~700 billion events per day** using a unified streaming platform called **Keystone**.

```mermaid
flowchart LR
    subgraph Producers["📡 Event Producers"]
        App1[Client Apps]
        App2[Microservices]
        App3[CDN OCAs]
        App4[AB Tests]
    end

    subgraph Ingestion["⬇️ Ingestion"]
        KP["Kafka\nProducers"]
        KC["Kafka Clusters\n(Keystone)"]
    end

    subgraph Processing["⚙️ Stream Processing"]
        Flink1["Flink Job:\nReal-time\nAggregation"]
        Flink2["Flink Job:\nAnomaly\nDetection"]
        Flink3["Flink Job:\nSession\nAnalytics"]
    end

    subgraph Sinks["📦 Data Sinks"]
        ES2[ElasticSearch\nDashboards]
        Atlas[Atlas\nMonitoring]
        S3DL[S3\nData Lake]
        Druid[Apache Druid\nOLAP Queries]
    end

    Producers --> KP --> KC
    KC --> Flink1 & Flink2 & Flink3
    Flink1 --> ES2 & Druid
    Flink2 --> Atlas
    Flink3 --> S3DL

    S3DL -->|Batch| SparkML["Spark ML\n(Daily retraining)"]
    SparkML --> RS["Recommendation\nModel Update"]
```

### Event Types & Volume

| Event Type             | Approx Volume/Day | Use Case               |
| ---------------------- | ----------------- | ---------------------- |
| `play_start`           | 50M               | Playback analytics     |
| `buffer_event`         | 200M              | CDN quality monitoring |
| `view_segment`         | 400M              | Progress tracking      |
| `search_query`         | 20M               | Search improvement     |
| `thumbnail_impression` | 5B                | A/B test measurement   |
| `payment_event`        | 2M                | Billing reconciliation |

---

## <a id="fault-tolerance"></a>10. Fault Tolerance & Resilience

Netflix invented the **Chaos Engineering** discipline and created tools to validate resilience.

```mermaid
flowchart TD
    subgraph Patterns["🛡️ Resilience Patterns"]
        CB2["Circuit Breaker\n(Hystrix)"]
        RT["Retry with\nExponential Backoff"]
        TM["Timeout\nEnforcement"]
        FB["Fallback\nResponses"]
        RL2["Rate\nLimiting"]
        BD["Bulkhead\nIsolation"]
    end

    subgraph ChaosEng["🐒 Chaos Engineering"]
        CM["Chaos Monkey\nKills random EC2 instances"]
        LM["Latency Monkey\nInjects network delays"]
        Janitor["Janitor Monkey\nCleans unused resources"]
        Security["Security Monkey\nFinds IAM misconfigs"]
        CF["Conformity Monkey\nEnforces best practices"]
    end

    subgraph MultiRegion["🌍 Multi-Region Active-Active"]
        USEast["us-east-1\nPrimary"]
        USWest["us-west-2\nSecondary"]
        EUWest["eu-west-1\nEurope"]
    end

    USEast <-->|Replication| USWest
    USEast <-->|Replication| EUWest
    USWest <-->|Replication| EUWest

    ChaosEng -->|Continuously tests| MultiRegion
```

### Circuit Breaker Example

```
Recommendation Service calls ML Model Service:

CLOSED state (normal):
  Request → ML Model → Success → Return recommendations

OPEN state (ML Model failing >50% in 10s):
  Request → Circuit OPEN → Return cached/fallback recommendations
  (Fallback: "Popular in your region" list)

HALF-OPEN state (after 30s):
  1 probe request → ML Model →
  Success? → CLOSE circuit
  Fail?    → OPEN again for another 30s
```

### Fallback Strategy Hierarchy

```
1. Primary: Personalized ML recommendations
   ↓ (if fails)
2. Secondary: Pre-computed popular list per genre
   ↓ (if fails)
3. Tertiary: Global trending (cached in Redis, 5 min TTL)
   ↓ (if fails)
4. Static: Hardcoded editorial picks (always works)
```

---

## <a id="security"></a>11. Security Architecture

```mermaid
flowchart TD
    subgraph Perimeter["🔒 Perimeter Security"]
        WAF["AWS WAF\nDDoS Protection"]
        TLS["TLS 1.3\nAll traffic encrypted"]
        CF2["CloudFront\nEdge Security"]
    end

    subgraph AuthN["🔑 Authentication"]
        OAuth["OAuth 2.0\nAuthorization"]
        JWT["JWT Tokens\n(Short-lived: 1hr)"]
        MFA["MFA / Device Trust"]
        SSO["SSO Integration"]
    end

    subgraph DRM["🔐 DRM (Content Protection)"]
        WV["Widevine\n(Android, Chrome)"]
        FP["FairPlay\n(Apple)"]
        PR["PlayReady\n(Microsoft)"]
        MA["Multi-key\nEncryption AES-128"]
    end

    subgraph DataSec["🗄️ Data Security"]
        KMS["AWS KMS\nKey Management"]
        Enc["Encryption at Rest\nAES-256"]
        VPC["VPC Isolation\nPrivate subnets"]
        IAM["IAM Roles\nLeast privilege"]
    end

    WAF --> TLS --> OAuth --> JWT
    JWT --> MFA
    DRM --> MA
    DataSec --> KMS
```

---

## <a id="capacity"></a>12. Capacity & Scale Estimates

### Traffic Assumptions

```
Users:           260 million subscribers
Daily active:    ~130 million (50% DAU)
Peak concurrent: ~20 million streams at once
Average bitrate: 5 Mbps (mix of 1080p / 4K)
```

### Bandwidth Calculation

```
Peak bandwidth = 20M streams × 5 Mbps
              = 100,000 Gbps
              = 100 Tbps (at peak)

Netflix = ~15% of global internet traffic at peak
```

### Storage Calculation

```
Catalog size:        ~36,000 titles
Encoding variants:   ~1,200 per title
Average variant:     ~1.5 GB
Total storage:       36,000 × 1,200 × 1.5 GB
                   = ~65 Petabytes (video only)

User data (history, profiles): ~5 PB
Event logs (Kafka + S3):       ~20 PB/year
```

### Request Rates

```
API Gateway (Zuul):    ~2 million requests/sec (peak)
Kafka events:          ~8 million events/sec
Redis operations:      ~50 million ops/sec
Cassandra reads:       ~20 million reads/sec
```

---

## <a id="system-flow"></a>13. Complete System Flow: "User Presses Play"

```mermaid
sequenceDiagram
    actor User
    participant App as Netflix App
    participant Zuul as Zuul Gateway
    participant Auth as Auth Service
    participant Play as Playback Service
    participant DRM as DRM Service
    participant Meta as Metadata Service
    participant Steer as Steering Service
    participant OCA as Open Connect OCA

    User->>App: Clicks "Play" on title
    App->>Zuul: GET /playback/{contentId}
    Zuul->>Auth: Validate JWT token
    Auth-->>Zuul: Token valid, user_id=123
    Zuul->>Play: Forward request + user context
    Play->>Meta: Fetch content manifest & encoding info
    Meta-->>Play: Return available qualities & chunk URLs
    Play->>DRM: Request license for user+device
    DRM-->>Play: Return encrypted license key
    Play->>Steer: Which OCA for user IP 203.x.x.x?
    Steer-->>Play: OCA at Comcast NY (oca-ny-01.netflix.com)
    Play-->>App: Return manifest + CDN URLs + DRM license
    App->>OCA: GET /chunk/1?quality=1080p
    OCA-->>App: Video chunk (cached, <5ms)
    App->>User: Video plays! 🎬

    Note over App,OCA: Subsequent chunks fetched every 2-4 seconds
    Note over App: ABR algorithm adjusts quality based on bandwidth
```

---

## <a id="tech-stack"></a>14. Technology Stack Summary

| Category              | Technologies                               |
| --------------------- | ------------------------------------------ |
| **Cloud**             | AWS (EC2, S3, RDS, Lambda, ECS)            |
| **API Gateway**       | Zuul 2.0                                   |
| **Service Discovery** | Eureka                                     |
| **Load Balancing**    | Ribbon, AWS ALB                            |
| **Circuit Breaker**   | Hystrix, Resilience4j                      |
| **Messaging**         | Apache Kafka (Keystone)                    |
| **Stream Processing** | Apache Flink, Spark Streaming              |
| **Batch Processing**  | Apache Spark, Hive                         |
| **Databases**         | Cassandra, MySQL, CockroachDB              |
| **Cache**             | Redis, Memcached, EVCache                  |
| **Search**            | ElasticSearch                              |
| **CDN**               | Open Connect (proprietary)                 |
| **Video Codecs**      | H.264, H.265, VP9, AV1                     |
| **DRM**               | Widevine, FairPlay, PlayReady              |
| **Monitoring**        | Atlas, Spectator, Mantis                   |
| **Chaos Eng**         | Simian Army (Chaos Monkey, etc.)           |
| **Languages**         | Java, Python, JavaScript, Go               |
| **ML/AI**             | TensorFlow, PyTorch (recommendations)      |
| **Container**         | Docker, Titus (Netflix's own orchestrator) |

---

> **Sources**: Netflix Tech Blog (netflixtechblog.com), AWS re:Invent sessions, Netflix OSS GitHub repositories.
