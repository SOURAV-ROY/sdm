import { describe, it, expect } from "vitest";
import {
  createInitialRaftNodes,
  RaftClusterEngine,
} from "../../.vitepress/theme/composables/useRaft";

describe("useRaft composable & cluster engine", () => {
  describe("createInitialRaftNodes", () => {
    it("creates 5 nodes with S1 as leader and S2-S5 as followers", () => {
      const nodes = createInitialRaftNodes();
      expect(nodes.length).toBe(5);

      const leader = nodes.find((n) => n.role === "leader");
      expect(leader).toBeDefined();
      expect(leader?.id).toBe("S1");

      const followers = nodes.filter((n) => n.role === "follower");
      expect(followers.length).toBe(4);
    });

    it("initializes log entry #0 as committed INIT entry on all nodes", () => {
      const nodes = createInitialRaftNodes();
      nodes.forEach((n) => {
        expect(n.log.length).toBe(1);
        expect(n.log[0].command).toBe("INIT");
        expect(n.log[0].committed).toBe(true);
        expect(n.commitIndex).toBe(0);
      });
    });
  });

  describe("RaftClusterEngine", () => {
    it("calculates quorum size for 5 nodes as 3", () => {
      const engine = new RaftClusterEngine();
      expect(engine.getQuorumSize()).toBe(3);
    });

    it("sends heartbeats and resets follower timers when leader is alive", () => {
      const engine = new RaftClusterEngine();
      const msgs = engine.sendHeartbeats();
      expect(msgs.length).toBe(4); // To S2, S3, S4, S5
      expect(
        msgs.every((m) => m.type === "heartbeat" && m.status === "delivered")
      ).toBe(true);
    });

    it("replicates and commits a client command when majority is active", () => {
      const engine = new RaftClusterEngine();
      const res = engine.clientWrite("SET balance = 100");
      expect(res.success).toBe(true);

      const leader = engine.getLeader();
      expect(leader?.log.length).toBe(2);
      expect(leader?.log[1].command).toBe("SET balance = 100");
      expect(leader?.log[1].committed).toBe(true);
      expect(leader?.commitIndex).toBe(1);

      // Verify followers also committed
      const activeFollowers = engine.nodes.filter(
        (n) => n.role === "follower" && n.partitionGroup === "majority"
      );
      activeFollowers.forEach((f) => {
        expect(f.log[1]?.command).toBe("SET balance = 100");
        expect(f.log[1]?.committed).toBe(true);
      });
    });

    it("rejects client write when leader is crashed", () => {
      const engine = new RaftClusterEngine();
      engine.killLeader();
      const res = engine.clientWrite("SET balance = 200");
      expect(res.success).toBe(false);
      expect(res.message).toContain("No active leader");
    });

    it("triggers election and promotes new leader when old leader crashes", () => {
      const engine = new RaftClusterEngine();
      expect(engine.term).toBe(1);

      // 1. Crash S1
      engine.killLeader();
      expect(engine.getLeader()).toBeUndefined();

      // 2. Step engine to conduct election
      const stepRes = engine.step();
      expect(stepRes.event).toBe("new-leader");
      expect(engine.term).toBe(2);

      const newLeader = engine.getLeader();
      expect(newLeader).toBeDefined();
      expect(newLeader?.id).not.toBe("S1");
      expect(newLeader?.role).toBe("leader");
    });

    it("simulates 3 vs 2 partition and prevents minority from blocking majority", () => {
      const engine = new RaftClusterEngine();
      engine.triggerPartition();
      expect(engine.isPartitioned).toBe(true);

      // Majority contains S1 (leader), S2, S3
      const writeRes = engine.clientWrite("SET x = 42");
      expect(writeRes.success).toBe(true);

      // Minority S4, S5 should not receive the entry during partition
      const s4 = engine.nodes.find((n) => n.id === "S4");
      expect(s4?.log.length).toBe(1); // Still only INIT

      // Heal partition and ensure minority catches up
      engine.healPartition();
      expect(engine.isPartitioned).toBe(false);
      expect(s4?.log.length).toBe(2);
      expect(s4?.log[1].command).toBe("SET x = 42");
    });

    it("recovers crashed node and synchronizes logs", () => {
      const engine = new RaftClusterEngine();
      engine.clientWrite("SET key = 1");

      const s2 = engine.nodes.find((n) => n.id === "S2")!;
      s2.role = "crashed";

      // Leader commits another entry while S2 is crashed
      engine.clientWrite("SET key = 2");

      // Recover S2
      engine.recoverNode("S2");
      expect(s2.role).toBe("follower");
      expect(s2.log.length).toBe(3);
      expect(s2.log[2].command).toBe("SET key = 2");
    });

    it("resets cluster back to Term 1", () => {
      const engine = new RaftClusterEngine();
      engine.clientWrite("SET a = 1");
      engine.killLeader();
      engine.step();
      expect(engine.term).toBeGreaterThan(1);

      engine.reset();
      expect(engine.term).toBe(1);
      expect(engine.getLeader()?.id).toBe("S1");
      expect(engine.nodes.every((n) => n.log.length === 1)).toBe(true);
    });
  });
});
