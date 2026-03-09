# 🐦 System Design: Twitter / X (Social Media Feed)

> One of the most common and complex system design questions.

---

## Step 1: Requirements

### Functional
- Post a tweet (text, images, video)
- Follow users
- View home timeline (tweets from people you follow)
- Like, Retweet, Reply
- Search tweets

### Non-Functional
- 500M users, 200M daily active users
- 500M tweets posted/day
- Read:Write = 100:1 (reading is far more common)
- Latency: Feed load < 200ms
- High availability > 99.99%

---

## Step 2: Capacity Estimation

```
Tweets:      500M/day = ~5,800 tweets/sec
Timeline:    28B reads/day = ~325,000 reads/sec

Storage:
  Each tweet: ~300 bytes
  500M/day × 300 bytes = 150 GB/day text
  Plus media: much more!

Bandwidth:
  325,000 reads/sec × 300 bytes = ~97 MB/s read
```

---

## Step 3: Core Problem — The Fan-Out

When a user with 10M followers posts a tweet, who sees it and when?

```
USER A posts a tweet
  ▼
10 MILLION followers need to see this in their timeline

Option 1: Pull Model (Fan-out on read)
  Store tweet once
  When user opens feed: query all followed users' tweets, merge, sort
  ✅ Storage efficient
  ❌ Timeline generation is SLOW (query millions of users)

Option 2: Push Model (Fan-out on write)
  When tweet is posted: write to every follower's timeline cache
  ✅ Feed is pre-computed, instant read
  ❌ Expensive for celebrities (10M writes per tweet!)
  
Twitter's Solution: HYBRID
  Regular users: Fan-out on write (fast feed)
  Celebrities (>1M followers): Fan-out on read (save storage)
```

---

## Step 4: High-Level Architecture

```
                   ┌──────────────────┐
Clients ──────────►│   API Gateway    │
                   └────────┬─────────┘
                            │
       ┌────────────────────┼──────────────────────┐
       │                    │                       │
       ▼                    ▼                       ▼
┌─────────────┐    ┌──────────────┐      ┌────────────────┐
│  Tweet      │    │   Timeline   │      │  User/Follow   │
│  Service    │    │   Service    │      │  Service       │
└──────┬──────┘    └──────┬───────┘      └────────┬───────┘
       │                  │                        │
       ▼                  ▼                        ▼
┌─────────────┐    ┌──────────────┐      ┌────────────────┐
│ Tweet Store │    │  Feed Cache  │      │  User DB       │
│ (Cassandra) │    │  (Redis)     │      │  (MySQL)       │
└─────────────┘    └──────────────┘      └────────────────┘
       │
       ▼
┌─────────────┐         ┌──────────────────────────────────┐
│   Kafka     │────────►│  Fan-Out Workers                 │
│  (events)   │         │  (distribute to follower feeds)  │
└─────────────┘         └──────────────────────────────────┘
```

---

## Step 5: Tweet Storage Schema

```
tweets table (Cassandra — optimized for high writes):
  tweet_id    TIMEUUID (sortable by time)
  user_id     BIGINT
  content     TEXT
  media_urls  LIST<TEXT>
  like_count  COUNTER
  created_at  TIMESTAMP

user_timeline (Redis - precomputed feed per user):
  Key:   "timeline:{user_id}"
  Value: Sorted Set of tweet_ids (sorted by timestamp)
  Size:  Last 800 tweet IDs per user
```

---

## Step 6: Home Timeline Flow

```
1. User opens Twitter
2. Timeline Service checks Redis:
   GET timeline:{user_id} → Last 20 tweet_ids

3a. Tweet IDs are found in Redis:
   Fetch tweet details for those IDs from Cassandra
   Return to user ✓

3b. Cache miss (new user, first time):
   Query all followed user IDs
   For each: get recent tweets
   Merge + sort by timestamp
   Store in Redis
   Return to user

4. For celebrity tweets not in precomputed feed:
   Inject at read time (hybrid model)
```

---

## Step 7: Search

```
Tweet search uses Elasticsearch:

When tweet is posted:
  Tweet ──► Kafka ──► Elasticsearch Indexer ──► Index tweet

Search flow:
  Query ──► Elasticsearch ──► Ranked results (BM25 + recency signals)
  
For trending topics:
  Count mentions/hashtags in sliding window (Apache Storm)
  Store top trending in Redis
```

---

## Step 8: Notifications

```
Like/Retweet/Follow event occurs:
       │
       ▼
    Kafka event published
       │
       ▼
Notification Service consumes:
  ─ Check user notification preferences
  ─ Batch notifications (don't send 1 email per like!)
  ─ Push: APNs (iOS), FCM (Android)
  ─ Email: SendGrid
  ─ In-app: WebSocket to client
```

---

## 📊 Summary

| Component | Technology |
|---|---|
| API Gateway | Nginx / Kong |
| Tweet Storage | Cassandra (write-heavy) |
| User Data | MySQL (relational) |
| Feed Cache | Redis Sorted Sets |
| Fan-out | Kafka + Worker Pool |
| Search | Elasticsearch |
| Media | S3 + CDN (CloudFront) |
| Notifications | Kafka + Push services |

**Key insight:** Twitter's hardest problem is the fan-out. The hybrid model for celebrity accounts is the critical design decision.
