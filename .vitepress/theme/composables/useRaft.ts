/**
 * useRaft — Pure-logic Raft Consensus state machine and simulation engine (Task 2.2.8).
 *
 * Implements:
 *   • Leader Election (Follower -> Candidate -> Leader transition with RequestVote RPCs)
 *   • Log Replication & Majority Quorum Commitment (AppendEntries RPCs with match index)
 *   • Split-Brain & Minority Partition Isolation (3 vs 2 partition where minority cannot commit)
 *   • Stepping & Play/Pause timeline orchestration
 */

export type RaftRole = "leader" | "follower" | "candidate" | "crashed";

export interface RaftLogEntry {
  term: number;
  index: number;
  command: string;
  committed: boolean;
}

export interface RaftNode {
  id: string;
  name: string;
  role: RaftRole;
  term: number;
  votedFor: string | null;
  log: RaftLogEntry[];
  commitIndex: number;
  electionTimer: number; // 0 to 100%
  partitionGroup: "majority" | "minority";
}

export interface RaftMessage {
  id: number;
  from: string;
  to: string;
  type:
    | "heartbeat"
    | "replicate"
    | "ack"
    | "request-vote"
    | "vote-granted"
    | "commit";
  term: number;
  payload?: string;
  status: "in-flight" | "delivered" | "blocked";
}

export interface RaftTimelineEvent {
  step: number;
  term: number;
  type:
    | "election"
    | "write"
    | "heartbeat"
    | "partition"
    | "failover"
    | "commit";
  title: string;
  description: string;
  activeLeader: string | null;
}

/**
 * Creates initial 5-node cluster (S1 as initial leader, S2-S5 as followers).
 */
export function createInitialRaftNodes(): RaftNode[] {
  const initialLog: RaftLogEntry[] = [
    { term: 1, index: 0, command: "INIT", committed: true },
  ];

  return [
    {
      id: "S1",
      name: "Node 1",
      role: "leader",
      term: 1,
      votedFor: "S1",
      log: JSON.parse(JSON.stringify(initialLog)),
      commitIndex: 0,
      electionTimer: 100,
      partitionGroup: "majority",
    },
    {
      id: "S2",
      name: "Node 2",
      role: "follower",
      term: 1,
      votedFor: "S1",
      log: JSON.parse(JSON.stringify(initialLog)),
      commitIndex: 0,
      electionTimer: 40,
      partitionGroup: "majority",
    },
    {
      id: "S3",
      name: "Node 3",
      role: "follower",
      term: 1,
      votedFor: "S1",
      log: JSON.parse(JSON.stringify(initialLog)),
      commitIndex: 0,
      electionTimer: 60,
      partitionGroup: "majority",
    },
    {
      id: "S4",
      name: "Node 4",
      role: "follower",
      term: 1,
      votedFor: "S1",
      log: JSON.parse(JSON.stringify(initialLog)),
      commitIndex: 0,
      electionTimer: 30,
      partitionGroup: "minority",
    },
    {
      id: "S5",
      name: "Node 5",
      role: "follower",
      term: 1,
      votedFor: "S1",
      log: JSON.parse(JSON.stringify(initialLog)),
      commitIndex: 0,
      electionTimer: 50,
      partitionGroup: "minority",
    },
  ];
}

/**
 * RaftCluster Simulation Engine
 */
export class RaftClusterEngine {
  nodes: RaftNode[];
  term: number;
  stepCount: number;
  isPartitioned: boolean;
  timeline: RaftTimelineEvent[];
  pendingMessages: RaftMessage[];
  messageCounter: number;

  constructor(initialNodes?: RaftNode[]) {
    this.nodes = initialNodes || createInitialRaftNodes();
    this.term = 1;
    this.stepCount = 0;
    this.isPartitioned = false;
    this.timeline = [];
    this.pendingMessages = [];
    this.messageCounter = 0;

    this.logEvent(
      "election",
      "Cluster Initialized",
      "Node 1 is elected initial leader for Term 1. Quorum size is 3 of 5 nodes.",
      "S1"
    );
  }

  getLeader(): RaftNode | undefined {
    return this.nodes.find((n) => n.role === "leader");
  }

  getQuorumSize(): number {
    return Math.floor(this.nodes.length / 2) + 1; // 3 of 5
  }

  logEvent(
    type: RaftTimelineEvent["type"],
    title: string,
    description: string,
    leaderId: string | null = this.getLeader()?.id || null
  ) {
    this.timeline.unshift({
      step: ++this.stepCount,
      term: this.term,
      type,
      title,
      description,
      activeLeader: leaderId,
    });
    if (this.timeline.length > 50) {
      this.timeline.pop();
    }
  }

  /**
   * Broadcasts heartbeats from current leader to all active followers.
   */
  sendHeartbeats(): RaftMessage[] {
    const leader = this.getLeader();
    if (!leader || leader.role === "crashed") return [];

    const messages: RaftMessage[] = [];
    this.nodes.forEach((follower) => {
      if (follower.id === leader.id || follower.role === "crashed") return;

      const isBlocked =
        this.isPartitioned && follower.partitionGroup !== leader.partitionGroup;

      messages.push({
        id: ++this.messageCounter,
        from: leader.id,
        to: follower.id,
        type: "heartbeat",
        term: this.term,
        status: isBlocked ? "blocked" : "delivered",
      });

      if (!isBlocked) {
        follower.electionTimer = 0; // Reset election timer
        follower.votedFor = leader.id;
      }
    });

    this.pendingMessages = messages;
    return messages;
  }

  /**
   * Submits a client command to the leader for log replication.
   */
  clientWrite(command: string): { success: boolean; message: string } {
    const leader = this.getLeader();
    if (!leader || leader.role === "crashed") {
      this.logEvent(
        "write",
        "Write Rejected",
        `Failed to execute "${command}": No healthy leader reachable.`,
        null
      );
      return { success: false, message: "No active leader to accept writes." };
    }

    const nextIndex = leader.log.length;
    const newEntry: RaftLogEntry = {
      term: this.term,
      index: nextIndex,
      command,
      committed: false,
    };

    // 1. Leader appends entry to its own log
    leader.log.push(newEntry);

    // 2. Leader replicates entry to peers
    let ackCount = 1; // Leader itself
    const replicationMessages: RaftMessage[] = [];

    this.nodes.forEach((node) => {
      if (node.id === leader.id || node.role === "crashed") return;

      const isBlocked =
        this.isPartitioned && node.partitionGroup !== leader.partitionGroup;

      if (!isBlocked) {
        // Follower appends entry
        node.log.push({ ...newEntry });
        ackCount++;

        replicationMessages.push({
          id: ++this.messageCounter,
          from: leader.id,
          to: node.id,
          type: "replicate",
          term: this.term,
          payload: command,
          status: "delivered",
        });
      } else {
        replicationMessages.push({
          id: ++this.messageCounter,
          from: leader.id,
          to: node.id,
          type: "replicate",
          term: this.term,
          payload: command,
          status: "blocked",
        });
      }
    });

    this.pendingMessages = replicationMessages;

    // 3. Check majority quorum
    const quorum = this.getQuorumSize();
    if (ackCount >= quorum) {
      // Commit entry across leader and replicating followers
      leader.commitIndex = nextIndex;
      newEntry.committed = true;
      leader.log[nextIndex].committed = true;

      this.nodes.forEach((node) => {
        if (node.log[nextIndex]) {
          node.log[nextIndex].committed = true;
          node.commitIndex = nextIndex;
        }
      });

      this.logEvent(
        "commit",
        `Entry Committed: "${command}"`,
        `Command replicated to ${ackCount}/${this.nodes.length} nodes (Quorum >= ${quorum}). Log index #${nextIndex} committed.`,
        leader.id
      );
      return {
        success: true,
        message: `Committed "${command}" at index ${nextIndex} (Quorum ${ackCount}/${this.nodes.length}).`,
      };
    } else {
      this.logEvent(
        "write",
        `Quorum Lost: "${command}" Pending`,
        `Replicated to only ${ackCount}/${this.nodes.length} nodes (Requires Quorum >= ${quorum}). Entry remains uncommitted.`,
        leader.id
      );
      return {
        success: false,
        message: `Only ${ackCount}/${this.nodes.length} ACKs received. Quorum not met.`,
      };
    }
  }

  /**
   * Crashes the active leader and initiates an election sequence.
   */
  killLeader(): RaftNode | null {
    const leader = this.getLeader();
    if (!leader) return null;

    leader.role = "crashed";
    this.logEvent(
      "failover",
      `Leader ${leader.name} Crashed`,
      `${leader.name} stopped sending heartbeats. Follower election timers are counting down...`,
      null
    );

    return leader;
  }

  /**
   * Advances cluster simulation by one discrete step.
   * If leader is dead, increments follower timers until election triggers.
   */
  step(): { event: string; leaderId: string | null } {
    const leader = this.getLeader();

    // If a healthy leader exists and not in partition, send heartbeats
    if (leader && leader.role === "leader") {
      this.sendHeartbeats();
      return { event: "heartbeat", leaderId: leader.id };
    }

    // Leader is missing: find candidate with highest timer or pick first available majority follower
    const candidate = this.nodes.find(
      (n) => n.role !== "crashed" && n.partitionGroup === "majority"
    );

    if (!candidate) {
      this.logEvent(
        "election",
        "Total Cluster Failure",
        "No healthy nodes available in majority partition to hold an election.",
        null
      );
      return { event: "deadlock", leaderId: null };
    }

    // Conduct election for next term
    this.term++;
    candidate.role = "candidate";
    candidate.term = this.term;
    candidate.votedFor = candidate.id;

    let votesGranted = 1; // Votes for self
    const voteMessages: RaftMessage[] = [];

    this.nodes.forEach((peer) => {
      if (peer.id === candidate.id || peer.role === "crashed") return;

      const isBlocked =
        this.isPartitioned && peer.partitionGroup !== candidate.partitionGroup;

      if (!isBlocked) {
        peer.term = this.term;
        peer.votedFor = candidate.id;
        peer.role = "follower";
        votesGranted++;

        voteMessages.push({
          id: ++this.messageCounter,
          from: peer.id,
          to: candidate.id,
          type: "vote-granted",
          term: this.term,
          status: "delivered",
        });
      }
    });

    this.pendingMessages = voteMessages;
    const quorum = this.getQuorumSize();

    if (votesGranted >= quorum) {
      candidate.role = "leader";
      this.logEvent(
        "election",
        `New Leader Elected: ${candidate.name}`,
        `${candidate.name} collected ${votesGranted}/${this.nodes.length} votes in Term ${this.term} (Quorum >= ${quorum}). Crowned Leader 👑.`,
        candidate.id
      );
      this.sendHeartbeats();
      return { event: "new-leader", leaderId: candidate.id };
    } else {
      this.logEvent(
        "election",
        `Split Vote in Term ${this.term}`,
        `Candidate ${candidate.name} received only ${votesGranted}/${this.nodes.length} votes. Quorum of ${quorum} not reached.`,
        null
      );
      return { event: "split-vote", leaderId: null };
    }
  }

  /**
   * Partitions the cluster into 3 nodes (majority: S1-S3) vs 2 nodes (minority: S4-S5).
   */
  triggerPartition(): void {
    this.isPartitioned = true;
    this.logEvent(
      "partition",
      "Network Partition Triggered (3 vs 2 Split)",
      "Cluster split into Majority {S1, S2, S3} and Minority {S4, S5}. Minority cannot achieve Quorum (>= 3).",
      this.getLeader()?.id || null
    );
  }

  /**
   * Heals the network partition and reconnects all nodes.
   */
  healPartition(): void {
    this.isPartitioned = false;
    const leader = this.getLeader();

    // Catch up minority nodes with leader log
    if (leader) {
      this.nodes.forEach((node) => {
        if (node.role !== "crashed" && node.id !== leader.id) {
          node.term = leader.term;
          node.log = JSON.parse(JSON.stringify(leader.log));
          node.commitIndex = leader.commitIndex;
          node.role = "follower";
        }
      });
    }

    this.logEvent(
      "partition",
      "Network Partition Healed",
      "Full network connectivity restored. All followers caught up with Leader log.",
      leader?.id || null
    );
  }

  /**
   * Recovers a crashed node and rejoins it to the cluster.
   */
  recoverNode(nodeId: string): void {
    const node = this.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const leader = this.getLeader();
    node.role = "follower";
    if (leader) {
      node.term = leader.term;
      node.votedFor = leader.id;
      node.log = JSON.parse(JSON.stringify(leader.log));
      node.commitIndex = leader.commitIndex;
    }

    this.logEvent(
      "failover",
      `Node ${node.name} Recovered`,
      `${node.name} rejoined the cluster as Follower and synced latest committed logs.`,
      leader?.id || null
    );
  }

  /**
   * Resets the entire cluster to initial Term 1 state.
   */
  reset(): void {
    this.nodes = createInitialRaftNodes();
    this.term = 1;
    this.stepCount = 0;
    this.isPartitioned = false;
    this.timeline = [];
    this.pendingMessages = [];
    this.messageCounter = 0;

    this.logEvent(
      "election",
      "Cluster Reset",
      "Raft cluster reset to initial Term 1 state with Node 1 as Leader.",
      "S1"
    );
  }
}
