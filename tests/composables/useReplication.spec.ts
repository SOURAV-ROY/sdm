import { describe, it, expect } from "vitest";
import {
  createInitialNodes,
  simulateWrite,
  executeFailover,
  recoverNode,
  type DbNode,
} from "../../.vitepress/theme/composables/useReplication";

describe("useReplication composable", () => {
  describe("createInitialNodes", () => {
    it("creates leader-follower topology with 1 leader and 2 followers", () => {
      const nodes = createInitialNodes("leader-follower");
      expect(nodes.length).toBe(3);
      expect(nodes.filter((n) => n.role === "leader").length).toBe(1);
      expect(nodes.filter((n) => n.role === "replica").length).toBe(2);
    });

    it("creates multi-leader topology with 2 leaders", () => {
      const nodes = createInitialNodes("multi-leader");
      expect(nodes.length).toBe(3);
      expect(nodes.filter((n) => n.role === "leader").length).toBe(2);
    });
  });

  describe("simulateWrite", () => {
    it("handles synchronous replication with strong consistency", () => {
      const nodes = createInitialNodes("leader-follower");
      const res = simulateWrite(nodes, "key1", "val1", "sync");

      expect(res.consistency).toBe("strong");
      expect(res.clientAckTimeMs).toBeGreaterThan(30);

      // Leader and replicas should both have the data committed
      const leader = res.updatedNodes.find((n) => n.role === "leader");
      const replicas = res.updatedNodes.filter((n) => n.role === "replica");

      expect(leader?.data["key1"]).toBe("val1");
      expect(leader?.walOffset).toBe(101);
      replicas.forEach((r) => {
        expect(r.data["key1"]).toBe("val1");
        expect(r.walOffset).toBe(101);
        expect(r.lagMs).toBe(0);
      });
    });

    it("handles asynchronous replication with low ACK latency and eventual consistency", () => {
      const nodes = createInitialNodes("leader-follower");
      const res = simulateWrite(nodes, "key2", "val2", "async");

      expect(res.consistency).toBe("eventual");
      expect(res.clientAckTimeMs).toBeLessThanOrEqual(20);

      const leader = res.updatedNodes.find((n) => n.role === "leader");
      expect(leader?.data["key2"]).toBe("val2");

      const replicas = res.updatedNodes.filter((n) => n.role === "replica");
      replicas.forEach((r) => {
        expect(r.lagMs).toBeGreaterThan(0);
      });
    });

    it("throws error if no leader is available", () => {
      const crashedNodes: DbNode[] = [
        {
          id: "n1",
          name: "Node 1",
          role: "failed",
          region: "R1",
          color: "red",
          walOffset: 10,
          data: {},
          lagMs: 0,
        },
      ];
      expect(() => simulateWrite(crashedNodes, "k", "v", "sync")).toThrow(
        "No active leader"
      );
    });
  });

  describe("executeFailover & recoverNode", () => {
    it("promotes candidate replica with highest WAL offset", () => {
      const nodes: DbNode[] = [
        {
          id: "leader",
          name: "Primary",
          role: "leader",
          region: "R1",
          color: "green",
          walOffset: 105,
          data: {},
          lagMs: 0,
        },
        {
          id: "r1",
          name: "Replica 1",
          role: "replica",
          region: "R2",
          color: "blue",
          walOffset: 104,
          data: {},
          lagMs: 0,
        },
        {
          id: "r2",
          name: "Replica 2",
          role: "replica",
          region: "R3",
          color: "purple",
          walOffset: 105,
          data: {},
          lagMs: 0,
        },
      ];

      const res = executeFailover(nodes);
      expect(res.updatedNodes.find((n) => n.id === "leader")?.role).toBe(
        "failed"
      );
      expect(res.promotedNode?.id).toBe("r2"); // r2 had higher WAL offset
      expect(res.promotedNode?.role).toBe("leader");
    });

    it("recovers a failed node as replica and syncs WAL", () => {
      const nodes: DbNode[] = [
        {
          id: "leader",
          name: "Primary",
          role: "leader",
          region: "R1",
          color: "green",
          walOffset: 110,
          data: { a: "1" },
          lagMs: 0,
        },
        {
          id: "failed",
          name: "Old Primary",
          role: "failed",
          region: "R2",
          color: "red",
          walOffset: 100,
          data: {},
          lagMs: 0,
        },
      ];

      const res = recoverNode(nodes, "failed");
      expect(res.recoveredNode.role).toBe("replica");
      expect(res.recoveredNode.walOffset).toBe(110);
      expect(res.recoveredNode.data["a"]).toBe("1");
    });
  });
});
