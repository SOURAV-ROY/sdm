/**
 * useCAP — Pure-logic algorithms and database taxonomy for the CAP Theorem Visualizer (Task 2.2.7).
 *
 * Implements:
 *   • Simplex / Barycentric coordinate transformations for the CAP triangle
 *   • Archetype classification (CP, AP, CA, Tunable)
 *   • Real-world database distance matching & PACELC taxonomy
 *   • Network partition simulation (Split-brain, write rejection, eventual consistency)
 */

export type CAPProperty = "C" | "A" | "P";
export type CAPArchetype = "CP" | "AP" | "CA" | "TUNABLE";

export interface CAPWeights {
  c: number; // 0 to 100
  a: number; // 0 to 100
  p: number; // 0 to 100
}

export interface DatabaseProfile {
  id: string;
  name: string;
  archetype: CAPArchetype;
  pacelc: string; // e.g., "PC/EC", "PA/EL"
  description: string;
  partitionBehavior: string;
  weights: CAPWeights;
  category:
    | "NoSQL"
    | "Relational"
    | "Distributed SQL"
    | "Consensus Store"
    | "In-Memory";
  tags: string[];
}

export interface DatabaseMatchResult {
  db: DatabaseProfile;
  distance: number;
  matchScore: number; // 0 to 100%
  isHighlighted: boolean;
}

export interface PartitionSimulation {
  archetype: CAPArchetype;
  partitionActive: boolean;
  status: "success" | "rejected" | "split-brain" | "eventual";
  title: string;
  node1State: string;
  node2State: string;
  clientResponse: string;
  explanation: string;
}

/**
 * Normalizes C, A, P weights so that their sum equals 100.
 */
export function normalizeWeights(c: number, a: number, p: number): CAPWeights {
  const safeC = Math.max(0, c);
  const safeA = Math.max(0, a);
  const safeP = Math.max(0, p);
  const sum = safeC + safeA + safeP;

  if (sum === 0) {
    return { c: 33.33, a: 33.33, p: 33.34 };
  }

  return {
    c: Math.round((safeC / sum) * 1000) / 10,
    a: Math.round((safeA / sum) * 1000) / 10,
    p: Math.round((safeP / sum) * 1000) / 10,
  };
}

/**
 * Classifies weights into canonical archetype.
 */
export function determineArchetype(weights: CAPWeights): CAPArchetype {
  const { c, a, p } = weights;

  // If Partition Tolerance is very low (< 20%), system operates as CA (single node / local network)
  if (p < 20 && c >= 30 && a >= 30) {
    return "CA";
  }

  // If C and P dominate
  if (c >= 35 && p >= 35 && a < 35) {
    return "CP";
  }

  // If A and P dominate
  if (a >= 35 && p >= 35 && c < 35) {
    return "AP";
  }

  // If roughly balanced or intermediate
  return "TUNABLE";
}

/**
 * Comprehensive catalog of real-world databases and their CAP/PACELC taxonomy.
 */
export function getDatabaseCatalog(): DatabaseProfile[] {
  return [
    {
      id: "spanner",
      name: "Google Cloud Spanner",
      archetype: "CP",
      pacelc: "PC/EC",
      description:
        "Globally distributed relational database with external consistency (linearizability) using atomic clocks and TrueTime API.",
      partitionBehavior:
        "Halts writes across partitioned Paxos quorums until majority consensus is restored. Refuses stale reads to guarantee linearizability.",
      weights: { c: 48, a: 4, p: 48 },
      category: "Distributed SQL",
      tags: ["Paxos", "TrueTime", "ACID", "Global Scale"],
    },
    {
      id: "cockroachdb",
      name: "CockroachDB",
      archetype: "CP",
      pacelc: "PC/EC",
      description:
        "Distributed SQL database designed for survivability and serializable ACID transactions over multi-node clusters.",
      partitionBehavior:
        "Uses Raft consensus per range. If a minority partition is isolated, it rejects mutations and cannot serve consistent reads.",
      weights: { c: 45, a: 10, p: 45 },
      category: "Distributed SQL",
      tags: ["Raft", "Postgres-Compatible", "ACID", "Multi-Region"],
    },
    {
      id: "mongodb",
      name: "MongoDB (Majority Write)",
      archetype: "CP",
      pacelc: "PC/EC",
      description:
        "Document-oriented database configuring replica sets with majority write concern (`w: majority`) and linearizable reads.",
      partitionBehavior:
        "If a primary is isolated from the majority of replicas, it automatically steps down to secondary. Minority partition rejects writes.",
      weights: { c: 44, a: 12, p: 44 },
      category: "NoSQL",
      tags: ["Document", "Replica Sets", "Tunable", "Flexible Schema"],
    },
    {
      id: "etcd",
      name: "etcd / ZooKeeper",
      archetype: "CP",
      pacelc: "PC/EC",
      description:
        "High-consistency distributed key-value store powering Kubernetes state, service discovery, and distributed locking.",
      partitionBehavior:
        "Strict Raft consensus. Rejects all mutations if quorum is lost. Ensures configuration state is strictly ordered and non-stale.",
      weights: { c: 50, a: 0, p: 50 },
      category: "Consensus Store",
      tags: ["Raft", "Kubernetes", "Strong Consensus", "Coordination"],
    },
    {
      id: "hbase",
      name: "Apache HBase",
      archetype: "CP",
      pacelc: "PC/EC",
      description:
        "Columnar distributed data store built on top of HDFS, engineered for massive linear scalability and immediate consistency.",
      partitionBehavior:
        "Region servers serve single-copy primary reads/writes. If a RegionServer becomes unreachable, region remains offline until failover.",
      weights: { c: 46, a: 8, p: 46 },
      category: "NoSQL",
      tags: ["Hadoop", "Columnar", "HDFS", "Big Data"],
    },
    {
      id: "cassandra",
      name: "Apache Cassandra",
      archetype: "AP",
      pacelc: "PA/EL",
      description:
        "Decentralized masterless wide-column store designed for 100% operational uptime and ultra-high write throughput.",
      partitionBehavior:
        "All nodes accept writes even during complete network splits via hinted handoffs and gossip. Resolves conflicts using Last-Write-Wins (LWW) or Read Repair.",
      weights: { c: 8, a: 46, p: 46 },
      category: "NoSQL",
      tags: ["Masterless", "Dynamo-Style", "LWW", "High Write"],
    },
    {
      id: "dynamodb",
      name: "Amazon DynamoDB",
      archetype: "AP",
      pacelc: "PA/EL",
      description:
        "Fully managed serverless key-value and document store delivering single-digit millisecond latency at any scale.",
      partitionBehavior:
        "Defaults to eventually consistent reads to maximize availability across AWS availability zones. Strongly consistent read option available on request ($R+W>N$).",
      weights: { c: 14, a: 44, p: 42 },
      category: "NoSQL",
      tags: ["Serverless", "AWS", "Key-Value", "Predictable Latency"],
    },
    {
      id: "couchdb",
      name: "Apache CouchDB",
      archetype: "AP",
      pacelc: "PA/EL",
      description:
        "Document store using Multi-Version Concurrency Control (MVCC) designed for offline-first web and mobile synchronizations.",
      partitionBehavior:
        "Both sides of a partition freely accept concurrent updates. Generates deterministic conflict revisions that can be resolved asynchronously.",
      weights: { c: 5, a: 48, p: 47 },
      category: "NoSQL",
      tags: ["Offline-First", "MVCC", "HTTP API", "Replication"],
    },
    {
      id: "postgres",
      name: "PostgreSQL (Single Node)",
      archetype: "CA",
      pacelc: "PC/EC (Local)",
      description:
        "Standard monolithic relational database providing full ACID transactions, strict constraints, and immediate consistency.",
      partitionBehavior:
        "Not designed to span network partitions natively without external failover software (e.g. Patroni). A network split can induce fatal split-brain.",
      weights: { c: 50, a: 50, p: 0 },
      category: "Relational",
      tags: ["ACID", "SQL", "Monolith", "Transactions"],
    },
    {
      id: "redis",
      name: "Redis (Standalone / Sentinel)",
      archetype: "CA",
      pacelc: "PA/EL (Default)",
      description:
        "High-performance in-memory data store with sub-millisecond latency for caching, queues, and pub/sub.",
      partitionBehavior:
        "Async replication by default means failover during a network partition may lose acknowledged writes. Can operate with `WAIT` for stronger durability.",
      weights: { c: 45, a: 45, p: 10 },
      category: "In-Memory",
      tags: ["In-Memory", "Cache", "Sub-ms Latency", "Pub/Sub"],
    },
  ];
}

/**
 * Calculates Euclidean distance in barycentric coordinate space between active weights and database profiles.
 */
export function calculateDatabaseMatches(
  weights: CAPWeights,
  catalog: DatabaseProfile[] = getDatabaseCatalog(),
  threshold = 32
): DatabaseMatchResult[] {
  const norm = normalizeWeights(weights.c, weights.a, weights.p);

  return catalog
    .map((db) => {
      // Euclidean distance in 3D weights space
      const dc = norm.c - db.weights.c;
      const da = norm.a - db.weights.a;
      const dp = norm.p - db.weights.p;
      const distance = Math.sqrt(dc * dc + da * da + dp * dp);

      // Convert distance to a normalized 0–100 match score (distance 0 = 100%, distance >= 80 = 0%)
      const matchScore = Math.max(0, Math.round((1 - distance / 70) * 100));
      const isHighlighted = distance <= threshold;

      return {
        db,
        distance: Math.round(distance * 10) / 10,
        matchScore,
        isHighlighted,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

/**
 * Converts Barycentric (C, A, P) weights into 2D Cartesian SVG coordinates.
 * Triangle vertices:
 *   Top (C): (width / 2, padding)
 *   Bottom-Left (A): (padding, height - padding)
 *   Bottom-Right (P): (width - padding, height - padding)
 */
export function barycentricToCartesian(
  weights: CAPWeights,
  size: { width: number; height: number; padding: number } = {
    width: 400,
    height: 340,
    padding: 40,
  }
): { x: number; y: number } {
  const norm = normalizeWeights(weights.c, weights.a, weights.p);

  const top = { x: size.width / 2, y: size.padding };
  const bLeft = { x: size.padding, y: size.height - size.padding };
  const bRight = {
    x: size.width - size.padding,
    y: size.height - size.padding,
  };

  const cRatio = norm.c / 100;
  const aRatio = norm.a / 100;
  const pRatio = norm.p / 100;

  const x = cRatio * top.x + aRatio * bLeft.x + pRatio * bRight.x;
  const y = cRatio * top.y + aRatio * bLeft.y + pRatio * bRight.y;

  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
}

/**
 * Converts 2D Cartesian SVG coordinates back into normalized Barycentric (C, A, P) weights.
 */
export function cartesianToBarycentric(
  point: { x: number; y: number },
  size: { width: number; height: number; padding: number } = {
    width: 400,
    height: 340,
    padding: 40,
  }
): CAPWeights {
  const top = { x: size.width / 2, y: size.padding };
  const bLeft = { x: size.padding, y: size.height - size.padding };
  const bRight = {
    x: size.width - size.padding,
    y: size.height - size.padding,
  };

  const denom =
    (bLeft.y - bRight.y) * (top.x - bRight.x) +
    (bRight.x - bLeft.x) * (top.y - bRight.y);

  if (Math.abs(denom) < 0.0001) {
    return { c: 33.3, a: 33.3, p: 33.4 };
  }

  const wC =
    ((bLeft.y - bRight.y) * (point.x - bRight.x) +
      (bRight.x - bLeft.x) * (point.y - bRight.y)) /
    denom;

  const wA =
    ((bRight.y - top.y) * (point.x - bRight.x) +
      (top.x - bRight.x) * (point.y - bRight.y)) /
    denom;

  const wP = 1 - wC - wA;

  // Clamp within the valid simplex
  const clampedC = Math.max(0, Math.min(1, wC));
  const clampedA = Math.max(0, Math.min(1, wA));
  const clampedP = Math.max(0, Math.min(1, wP));

  return normalizeWeights(clampedC * 100, clampedA * 100, clampedP * 100);
}

/**
 * Simulates system behavior under an active network partition.
 */
export function simulatePartitionBehavior(
  archetype: CAPArchetype,
  writeKey = "account_balance",
  writeVal = "$1,500"
): PartitionSimulation {
  switch (archetype) {
    case "CP":
      return {
        archetype: "CP",
        partitionActive: true,
        status: "rejected",
        title: "CP Mode: Consistency Over Availability",
        node1State: `Primary (Quorum DC): Committed "${writeKey} = ${writeVal}"`,
        node2State: `Isolated Secondary (Minority DC): Locked / Read-Only (Rejected write)`,
        clientResponse:
          "HTTP 503 / ConsensusTimeoutException (on isolated partition)",
        explanation:
          "To prevent stale or conflicting data, nodes in the minority partition refuse writes. Every read from the majority partition guarantees the latest committed value.",
      };

    case "AP":
      return {
        archetype: "AP",
        partitionActive: true,
        status: "eventual",
        title: "AP Mode: Availability Over Consistency",
        node1State: `Node A (DC-East): Accepted "${writeKey} = ${writeVal}" (v2)`,
        node2State: `Node B (DC-West): Accepted "${writeKey} = $1,200" (v1 concurrent)`,
        clientResponse: "HTTP 200 OK (Accepted by both partitions)",
        explanation:
          "Both partitions remain fully available and accept writes. Data temporarily diverges between nodes. Once the network partition heals, conflicts are reconciled via Vector Clocks or Last-Write-Wins (LWW).",
      };

    case "CA":
      return {
        archetype: "CA",
        partitionActive: true,
        status: "split-brain",
        title: "CA Mode: Vulnerable to Network Partitions",
        node1State: `Instance A: Presumes it is sole primary and mutates local state`,
        node2State: `Instance B: Also claims primary role or hard locks waiting for heartbeat`,
        clientResponse: "Split-Brain Corruption or System Deadlock",
        explanation:
          "CA systems operate under the assumption that network partitions never occur. When a physical cable cuts or network router fails, the system either loses availability or suffers silent data corruption from dual primaries.",
      };

    case "TUNABLE":
    default:
      return {
        archetype: "TUNABLE",
        partitionActive: true,
        status: "eventual",
        title: "Tunable Quorum (R + W > N)",
        node1State: `Quorum Nodes: Validated quorum with W=2 replicas`,
        node2State: `Non-Quorum Node: Pending sync via hinted handoff`,
        clientResponse:
          "HTTP 200 OK (Strong Consistency maintained via Quorum)",
        explanation:
          "Developers configure per-request read and write consistency levels. When Read Quorum (R) + Write Quorum (W) > Total Replicas (N), strong consistency is achieved even without a single leader.",
      };
  }
}
