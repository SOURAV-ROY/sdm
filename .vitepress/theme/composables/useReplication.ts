/**
 * useReplication — Pure-logic algorithms for Database Replication Timeline (Task 2.2.5).
 *
 * Implements:
 *   • Leader-Follower (Primary-Replica) & Multi-Leader topologies
 *   • Synchronous vs Asynchronous replication modes
 *   • Write timeline propagation & WAL offset tracking
 *   • Automated failover & replica promotion on leader failure
 */

export type ReplicationTopology = "leader-follower" | "multi-leader";
export type ReplicationMode = "sync" | "async";
export type NodeRole = "leader" | "replica" | "failed";

export interface DbNode {
  id: string;
  name: string;
  role: NodeRole;
  region: string;
  color: string;
  walOffset: number;
  data: Record<string, string>;
  lagMs: number;
}

export interface ReplicationEvent {
  id: number;
  step: number;
  timeMs: number;
  from: string;
  to: string;
  type: "write" | "wal" | "ack" | "failover" | "promotion";
  label: string;
  success: boolean;
}

export interface WriteSimulationResult {
  updatedNodes: DbNode[];
  events: ReplicationEvent[];
  clientAckTimeMs: number;
  consistency: "strong" | "eventual";
}

/**
 * Creates initial nodes for the selected topology.
 */
export function createInitialNodes(
  topology: ReplicationTopology = "leader-follower"
): DbNode[] {
  if (topology === "multi-leader") {
    return [
      {
        id: "p1",
        name: "Leader 1 (US-East)",
        role: "leader",
        region: "US-East",
        color: "#10b981", // Emerald
        walOffset: 120,
        data: { "user:1": "Active" },
        lagMs: 0,
      },
      {
        id: "p2",
        name: "Leader 2 (EU-West)",
        role: "leader",
        region: "EU-West",
        color: "#3b82f6", // Blue
        walOffset: 120,
        data: { "user:1": "Active" },
        lagMs: 0,
      },
      {
        id: "r1",
        name: "Replica 1 (AP-South)",
        role: "replica",
        region: "AP-South",
        color: "#8b5cf6", // Purple
        walOffset: 120,
        data: { "user:1": "Active" },
        lagMs: 0,
      },
    ];
  }

  // Standard Leader-Follower (Primary-Replica)
  return [
    {
      id: "leader",
      name: "Primary (Leader)",
      role: "leader",
      region: "Primary Zone",
      color: "#10b981", // Emerald
      walOffset: 100,
      data: { "user:1": "Active" },
      lagMs: 0,
    },
    {
      id: "replica1",
      name: "Replica 1 (Follower)",
      role: "replica",
      region: "Zone A",
      color: "#3b82f6", // Blue
      walOffset: 100,
      data: { "user:1": "Active" },
      lagMs: 0,
    },
    {
      id: "replica2",
      name: "Replica 2 (Follower)",
      role: "replica",
      region: "Zone B",
      color: "#8b5cf6", // Purple
      walOffset: 100,
      data: { "user:1": "Active" },
      lagMs: 0,
    },
  ];
}

/**
 * Simulates a write request propagating through the database nodes.
 */
export function simulateWrite(
  nodes: DbNode[],
  key: string,
  value: string,
  mode: ReplicationMode,
  leaderId?: string
): WriteSimulationResult {
  const currentLeader =
    nodes.find((n) => n.id === leaderId && n.role === "leader") ||
    nodes.find((n) => n.role === "leader");

  if (!currentLeader) {
    throw new Error("No active leader available to accept writes");
  }

  const updatedNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data },
  }));

  const targetLeader = updatedNodes.find((n) => n.id === currentLeader.id)!;
  targetLeader.walOffset += 1;
  targetLeader.data[key] = value;

  const events: ReplicationEvent[] = [];
  let eventCounter = 1;

  // Step 1: Client -> Leader
  events.push({
    id: eventCounter++,
    step: 1,
    timeMs: 0,
    from: "Client",
    to: targetLeader.name,
    type: "write",
    label: `Write [${key}=${value}]`,
    success: true,
  });

  const followers = updatedNodes.filter(
    (n) => n.id !== targetLeader.id && n.role !== "failed"
  );

  if (mode === "sync") {
    // Synchronous: Leader streams WAL, waits for ACK before acknowledging Client
    let maxFollowerTime = 0;

    followers.forEach((follower, idx) => {
      const travelTime = 25 + (idx + 1) * 15;
      const ackTime = travelTime * 2;
      maxFollowerTime = Math.max(maxFollowerTime, ackTime);

      follower.walOffset = targetLeader.walOffset;
      follower.data[key] = value;
      follower.lagMs = 0;

      events.push({
        id: eventCounter++,
        step: 2,
        timeMs: travelTime,
        from: targetLeader.name,
        to: follower.name,
        type: "wal",
        label: `Sync WAL stream (offset ${targetLeader.walOffset})`,
        success: true,
      });

      events.push({
        id: eventCounter++,
        step: 3,
        timeMs: ackTime,
        from: follower.name,
        to: targetLeader.name,
        type: "ack",
        label: `Replication ACK from ${follower.name}`,
        success: true,
      });
    });

    const clientAckTime = maxFollowerTime + 10;
    events.push({
      id: eventCounter++,
      step: 4,
      timeMs: clientAckTime,
      from: targetLeader.name,
      to: "Client",
      type: "ack",
      label: "200 OK — Write committed on Leader & all Replicas",
      success: true,
    });

    return {
      updatedNodes,
      events,
      clientAckTimeMs: clientAckTime,
      consistency: "strong",
    };
  }

  // Asynchronous: Leader commits locally and ACKs client immediately
  const clientAckTime = 12;
  events.push({
    id: eventCounter++,
    step: 2,
    timeMs: clientAckTime,
    from: targetLeader.name,
    to: "Client",
    type: "ack",
    label: "200 OK — Committed locally on Leader (Async)",
    success: true,
  });

  // Then streams WAL to followers with lag
  followers.forEach((follower, idx) => {
    const lag = 60 + idx * 40;
    follower.walOffset = targetLeader.walOffset;
    follower.data[key] = value;
    follower.lagMs = lag;

    events.push({
      id: eventCounter++,
      step: 3,
      timeMs: lag,
      from: targetLeader.name,
      to: follower.name,
      type: "wal",
      label: `Async WAL replicate (lag: ${lag}ms)`,
      success: true,
    });
  });

  return {
    updatedNodes,
    events,
    clientAckTimeMs: clientAckTime,
    consistency: "eventual",
  };
}

/**
 * Triggers failover: marks leader as failed, finds best replica, and promotes it.
 */
export function executeFailover(nodes: DbNode[]): {
  updatedNodes: DbNode[];
  promotedNode: DbNode | null;
  events: ReplicationEvent[];
} {
  const currentLeader = nodes.find((n) => n.role === "leader");
  if (!currentLeader) {
    return { updatedNodes: nodes, promotedNode: null, events: [] };
  }

  const updatedNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data },
  }));

  const failedLeader = updatedNodes.find((n) => n.id === currentLeader.id)!;
  failedLeader.role = "failed";

  const candidates = updatedNodes.filter((n) => n.role === "replica");
  if (candidates.length === 0) {
    return {
      updatedNodes,
      promotedNode: null,
      events: [
        {
          id: 1,
          step: 1,
          timeMs: 0,
          from: failedLeader.name,
          to: "Cluster",
          type: "failover",
          label: "Leader crashed! No replicas available for promotion.",
          success: false,
        },
      ],
    };
  }

  // Pick candidate with highest WAL offset
  candidates.sort((a, b) => b.walOffset - a.walOffset);
  const promoted = candidates[0];
  promoted.role = "leader";

  const events: ReplicationEvent[] = [
    {
      id: 1,
      step: 1,
      timeMs: 0,
      from: failedLeader.name,
      to: "Cluster",
      type: "failover",
      label: `❌ Health Check FAILED: ${failedLeader.name} heartbeat timed out!`,
      success: false,
    },
    {
      id: 2,
      step: 2,
      timeMs: 250,
      from: "Consensus Election",
      to: promoted.name,
      type: "promotion",
      label: `🏆 ${promoted.name} promoted to NEW LEADER (highest WAL offset: ${promoted.walOffset})`,
      success: true,
    },
  ];

  return { updatedNodes, promotedNode: promoted, events };
}

/**
 * Recovers a failed node as a replica and catches up its WAL.
 */
export function recoverNode(
  nodes: DbNode[],
  nodeId: string
): { updatedNodes: DbNode[]; recoveredNode: DbNode } {
  const leader = nodes.find((n) => n.role === "leader");
  const updatedNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data },
  }));

  const target = updatedNodes.find((n) => n.id === nodeId);
  if (!target) {
    throw new Error(`Node ${nodeId} not found`);
  }

  target.role = "replica";
  if (leader) {
    target.walOffset = leader.walOffset;
    target.data = { ...leader.data };
  }
  target.lagMs = 0;

  return { updatedNodes, recoveredNode: target };
}
