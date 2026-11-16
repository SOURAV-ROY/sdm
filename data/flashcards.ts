export interface FlashcardItem {
  id: string;
  term: string;
  category: string;
  question: string;
  definition: string;
  keyInsight: string;
  tradeOff: string;
}

export const FLASHCARDS_DATA: FlashcardItem[] = [
  {
    id: "fc-cap-theorem",
    term: "CAP Theorem",
    category: "Foundations",
    question: "What does the CAP Theorem state for distributed data stores?",
    definition:
      "A distributed system can guarantee at most two out of three properties simultaneously: Consistency (all nodes see same data at same time), Availability (every request receives a non-error response), and Partition Tolerance (system continues operating despite network packet loss).",
    keyInsight:
      "Because network partitions are physically inevitable over real networks, distributed systems must choose between CP (Consistency) or AP (Availability) during a network cut.",
    tradeOff:
      "CP rejects writes during a partition to protect data truth; AP accepts writes to keep services running at the risk of stale reads or conflicting data.",
  },
  {
    id: "fc-pacelc",
    term: "PACELC Theorem",
    category: "Foundations",
    question:
      "How does PACELC extend the CAP theorem for normal operating conditions?",
    definition:
      "If there is a Partition (P), how does the system trade Availability (A) vs Consistency (C)? Else (E), when running normally, how does it trade Latency (L) vs Consistency (C)?",
    keyInsight:
      "Examples: MongoDB is PC/EC (favors consistency always); DynamoDB/Cassandra are PA/EL (favors availability during partitions, low latency in normal conditions).",
    tradeOff:
      "Strict serializability in normal state requires multi-node round trips, directly increasing read/write latency.",
  },
  {
    id: "fc-consistent-hashing",
    term: "Consistent Hashing",
    category: "Scalability",
    question:
      "What is Consistent Hashing and why is it superior to modulo hashing?",
    definition:
      "A partitioning technique that maps both cache servers and data keys onto a circular 360° ring (0 to 2³² - 1). A key is routed to the first server encountered moving clockwise.",
    keyInsight:
      "When adding or removing a node from an N-node cluster, only K / (N + 1) keys are remapped on average, compared to ~100% in modulo hashing.",
    tradeOff:
      "Requires virtual nodes (v-nodes) to avoid non-uniform distribution and server hotspotting.",
  },
  {
    id: "fc-write-ahead-log",
    term: "Write-Ahead Logging (WAL)",
    category: "Databases",
    question:
      "What is a Write-Ahead Log (WAL) and how does it ensure durability?",
    definition:
      "An append-only disk log where mutations must be securely flushed to persistent storage before in-memory data structures (like B-trees or Memtables) are modified.",
    keyInsight:
      "Sequential disk writes are orders of magnitude faster than random disk updates, enabling fast commit acknowledgments and crash recovery replay.",
    tradeOff:
      "Disk space overhead and the need for periodic checkpoints / log truncation.",
  },
  {
    id: "fc-bloom-filter",
    term: "Bloom Filter",
    category: "Design Patterns",
    question:
      "What is a Bloom Filter and what are its mathematical guarantees?",
    definition:
      "A space-efficient probabilistic data structure used to test whether an element is a member of a set using a bit array and k independent hash functions.",
    keyInsight:
      "Guarantees ZERO false negatives (if query says 'absent', it is 100% not in set). May produce false positives due to hash collisions.",
    tradeOff:
      "Standard Bloom filters cannot delete elements without bit corruption; requires Counting Bloom Filter to support deletion.",
  },
  {
    id: "fc-circuit-breaker",
    term: "Circuit Breaker Pattern",
    category: "Microservices",
    question:
      "How does the Circuit Breaker pattern prevent cascading system failures?",
    definition:
      "Monitors client calls to a downstream service. If failure rate exceeds a threshold, trips to 'Open' state, failing immediately without invoking the failing service.",
    keyInsight:
      "Has 3 states: Closed (normal), Open (fail immediately/fallback), and Half-Open (send probe requests to test if downstream recovered).",
    tradeOff:
      "Clients receive degraded fallback responses while Open, requiring graceful fallback UI/UX design.",
  },
  {
    id: "fc-idempotency-key",
    term: "Idempotency Key",
    category: "Design Patterns",
    question:
      "What is an Idempotency Key and why is it vital for payment APIs?",
    definition:
      "A unique client-generated UUID sent in headers (e.g., `Idempotency-Key: abc-123`) ensuring that duplicate network requests perform the operation exactly once.",
    keyInsight:
      "The server records the key and cached response in a fast store (Redis/DB). If retried, it returns the cached result without charging the customer twice.",
    tradeOff:
      "Requires storage overhead and lock synchronization with a defined TTL for idempotency state.",
  },
  {
    id: "fc-dead-letter-queue",
    term: "Dead Letter Queue (DLQ)",
    category: "Messaging",
    question:
      "What is the purpose of a Dead Letter Queue (DLQ) in message pipelines?",
    definition:
      "A secondary message queue where messages that repeatedly fail processing after a maximum retry count are isolated.",
    keyInsight:
      "Prevents un-processable 'poison-pill' messages from blocking the entire consumer partition or consuming infinite CPU in retry loops.",
    tradeOff:
      "Requires monitoring, alerting, and manual or scheduled dead-letter replay procedures.",
  },
  {
    id: "fc-two-phase-commit",
    term: "Two-Phase Commit (2PC)",
    category: "Databases",
    question: "What are the two phases of 2PC and what is its major weakness?",
    definition:
      "An atomic distributed consensus protocol: Phase 1 (Prepare): Coordinator asks cohorts to vote YES/NO and lock resources; Phase 2 (Commit/Abort): Coordinator issues final command.",
    keyInsight:
      "Provides strong ACID atomic guarantees across multiple distinct databases.",
    tradeOff:
      "It is a blocking protocol. If the coordinator crashes during Phase 2, cohort nodes remain locked indefinitely, severely hurting availability.",
  },
  {
    id: "fc-raft-consensus",
    term: "Raft Consensus Protocol",
    category: "Reliability",
    question:
      "How does the Raft consensus protocol maintain cluster state consistency?",
    definition:
      "A leader-based consensus algorithm designed for understandability. It decomposes consensus into Leader Election, Log Replication, and Safety invariants.",
    keyInsight:
      "A leader only commits a log entry once it has been successfully replicated onto a majority quorum (⌊N/2⌋ + 1) of cluster nodes.",
    tradeOff:
      "Network partitions isolating the leader cause write rejections until a new leader is elected by the majority partition.",
  },
  {
    id: "fc-lsm-tree",
    term: "LSM-Tree vs B-Tree",
    category: "Databases",
    question: "What are the core trade-offs between LSM-Trees and B-Trees?",
    definition:
      "LSM-Trees buffer writes in memory (Memtable) and flush append-only immutable files (SSTables) to disk. B-Trees update pages in place with tree balancing.",
    keyInsight:
      "LSM-Trees provide superior write throughput because all disk operations are sequential; B-Trees provide superior read throughput because lookups avoid multi-SSTable merging.",
    tradeOff:
      "LSM-Trees suffer from write amplification during background compaction; B-Trees suffer from random write disk latency.",
  },
  {
    id: "fc-cache-stampede",
    term: "Cache Stampede (Thundering Herd)",
    category: "Caching",
    question: "What causes a Cache Stampede and how is it mitigated?",
    definition:
      "Occurs when a high-traffic cached key expires, causing hundreds of concurrent client threads to simultaneously query the underlying database for the same key.",
    keyInsight:
      "Can easily crash primary databases. Mitigated with distributed mutex locks on cache misses, adding TTL jitter, or probabilistic early recomputation (XFetch).",
    tradeOff:
      "Mutex locking adds brief latency for concurrent waiters; background pre-fetching consumes slight memory/CPU.",
  },
  {
    id: "fc-read-your-own-writes",
    term: "Read-Your-Own-Writes Consistency",
    category: "Databases",
    question:
      "What is Read-Your-Own-Writes consistency and how is it implemented?",
    definition:
      "Guarantees that a user who updates a resource will always see their own updates on subsequent reads, even when read replicas are asynchronously lagging.",
    keyInsight:
      "Implemented by routing reads for recently updated users to the primary for a 5-second window, or checking replica WAL offset against the user's latest transaction timestamp.",
    tradeOff: "Increases read load on the primary database for active writers.",
  },
  {
    id: "fc-backpressure",
    term: "Backpressure",
    category: "Messaging",
    question: "What is backpressure in streaming architectures?",
    definition:
      "A flow-control mechanism where a downstream component signals upstream producers to slow down or pause ingestion when consumer buffers near saturation.",
    keyInsight:
      "Prevents Out-Of-Memory (OOM) crashes and runaway message queues by bounding buffer capacity and rejecting/delaying upstream input.",
    tradeOff:
      "Upstream callers experience higher latency or throttled responses (e.g. HTTP 429 / dropped packets).",
  },
  {
    id: "fc-saga-pattern",
    term: "Saga Pattern",
    category: "Microservices",
    question:
      "How does the Saga pattern manage distributed transactions across microservices?",
    definition:
      "Replaces distributed 2PC locks with a sequence of local transactions. Each step updates its database and publishes an event; failures trigger compensating transactions in reverse order.",
    keyInsight:
      "Enables eventual consistency across heterogeneous services without holding cross-database locks.",
    tradeOff:
      "Lack of read isolation (intermediate dirty reads are visible before compensation completes).",
  },
  {
    id: "fc-gossip-protocol",
    term: "Gossip Protocol (SWIM)",
    category: "Reliability",
    question:
      "How do Gossip protocols disseminate cluster membership and node health?",
    definition:
      "A decentralized peer-to-peer communication protocol where nodes periodically exchange state and heartbeats with a small random subset of peers.",
    keyInsight:
      "Achieves O(log N) epidemic spread with zero centralized coordinator SPOF. Highly resilient against arbitrary packet loss.",
    tradeOff:
      "Eventual convergence takes time; information takes multiple rounds to propagate across the entire cluster.",
  },
  {
    id: "fc-cqrs",
    term: "CQRS (Command Query Responsibility Segregation)",
    category: "Microservices",
    question: "What is CQRS and when should you use it?",
    definition:
      "Separates read operations (Queries) from write/update operations (Commands) into distinct models and datastores optimized independently.",
    keyInsight:
      "Enables read models to use denormalized, fast search engines (Elasticsearch) while writes commit to normalized relational stores.",
    tradeOff:
      "Eventual consistency lag between command store and query projections; architectural complexity.",
  },
  {
    id: "fc-event-sourcing",
    term: "Event Sourcing",
    category: "Databases",
    question:
      "What is Event Sourcing and how does it differ from traditional CRUD?",
    definition:
      "Instead of storing only the current entity state, the system records all state mutations as an append-only sequence of immutable domain events.",
    keyInsight:
      "Provides a complete, tamper-proof audit trail and allows reconstructing historical state at any point in time.",
    tradeOff:
      "Querying current state requires replaying events or maintaining asynchronous snapshot projections.",
  },
  {
    id: "fc-token-bucket",
    term: "Token Bucket Algorithm",
    category: "Scalability",
    question: "How does the Token Bucket rate-limiter operate?",
    definition:
      "Tokens are added to a bucket of fixed capacity at a constant refill rate. Each incoming request consumes a token; requests are rejected if the bucket is empty.",
    keyInsight:
      "Allows instantaneous traffic bursts equal to bucket capacity while enforcing an average throughput limit over time.",
    tradeOff:
      "Requires synchronized token state in distributed systems (often solved via Redis Lua scripts).",
  },
  {
    id: "fc-single-point-of-failure",
    term: "Single Point of Failure (SPOF)",
    category: "Reliability",
    question: "What is an SPOF and how do architects eliminate it?",
    definition:
      "Any individual component (hardware, software, network switch, or third-party service) whose failure causes the entire system to stop functioning.",
    keyInsight:
      "Eliminated by designing redundancy (N+1, active-passive, active-active) paired with automated health detection and failover routing.",
    tradeOff:
      "Multiplies infrastructure costs and adds failover consensus complexity.",
  },
  {
    id: "fc-anycast-routing",
    term: "Anycast Routing",
    category: "Networking",
    question: "What is Anycast routing and how does it power CDNs and DNS?",
    definition:
      "A network addressing technique where multiple physical servers across the globe announce the exact same IP address via BGP (Border Gateway Protocol).",
    keyInsight:
      "Internet routers automatically deliver client packets to the topologically closest server, providing low latency and natural DDoS absorption.",
    tradeOff:
      "BGP route flap can occasionally route mid-connection TCP packets to different server instances, favoring stateless UDP or TLS session tickets.",
  },
  {
    id: "fc-bulkhead-pattern",
    term: "Bulkhead Pattern",
    category: "Reliability",
    question:
      "What is the Bulkhead pattern inspired by, and how does it protect services?",
    definition:
      "Inspired by watertight compartments in ship hulls. Partitions system resources (thread pools, memory, connections) so a failure in one area cannot sink the whole application.",
    keyInsight:
      "If downstream Payment service hangs, only the 10 threads allocated to Payments become blocked; the Search and Browse thread pools remain completely healthy.",
    tradeOff:
      "Fixed capacity partitioning can result in idle capacity in some pools while others are saturated.",
  },
  {
    id: "fc-vector-clock",
    term: "Vector Clocks",
    category: "Databases",
    question:
      "What problem do Vector Clocks solve in distributed leaderless systems?",
    definition:
      "An algorithm that generates logical clock vectors across nodes to establish causal ordering of events without relying on synchronized physical clocks.",
    keyInsight:
      "Detects concurrent, conflicting writes (causal divergence) in leaderless systems like Amazon DynamoDB or Riak, flagging them for client resolution.",
    tradeOff:
      "Vector clock size grows proportionally with the number of participating nodes.",
  },
  {
    id: "fc-strangler-fig",
    term: "Strangler Fig Pattern",
    category: "Microservices",
    question: "What is the Strangler Fig pattern for legacy migrations?",
    definition:
      "Incrementally migrates a legacy monolithic application to microservices by replacing specific features piece by piece behind an API gateway facade.",
    keyInsight:
      "Eliminates high-risk 'big bang' rewrites; traffic is gradually shifted from old code paths to new microservices until the legacy monolith can be safely decommissioned.",
    tradeOff:
      "Requires running both old and new systems concurrently with synchronization adapters for shared databases.",
  },
  {
    id: "fc-database-index-btree",
    term: "B+ Tree Indexing",
    category: "Databases",
    question:
      "Why do relational databases predominantly use B+ Trees rather than Binary Search Trees for disk indexes?",
    definition:
      "A self-balancing search tree with a high branching factor (fan-out of 100+). All data records or row pointers are stored exclusively in leaf nodes linked as a doubly linked list.",
    keyInsight:
      "High fan-out minimizes disk I/O depth (3–4 disk seeks can search 100 million records). Linked leaf nodes make range scans extremely fast.",
    tradeOff:
      "Write operations require node splitting and random disk I/O to maintain balanced depth.",
  },
];
