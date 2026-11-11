import { describe, it, expect } from "vitest";
import {
  hash32,
  hashToAngle,
  angleToPoint,
  pointToAngle,
  describeArc,
  normalizeAngle,
  findAssignedServer,
  buildVirtualNodes,
  calculateArcSegments,
  aggregateServerLoad,
  computeRemaps,
  getCanonicalState,
  type ServerNode,
  type DataKey,
} from "../../.vitepress/theme/composables/useConsistentHash";

describe("useConsistentHash composable", () => {
  describe("hash32 and hashToAngle", () => {
    it("produces deterministic 32-bit unsigned integers", () => {
      const h1 = hash32("user:42");
      const h2 = hash32("user:42");
      const h3 = hash32("user:43");
      expect(h1).toBe(h2);
      expect(h1).not.toBe(h3);
      expect(h1).toBeGreaterThanOrEqual(0);
      expect(h1).toBeLessThanOrEqual(0xffffffff);
    });

    it("maps hash values to angles within [0, 360)", () => {
      expect(hashToAngle(0)).toBe(0);
      expect(hashToAngle(0xffffffff)).toBeCloseTo(360, 1);
      const angle = hashToAngle(hash32("server:1"));
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThan(360);
    });
  });

  describe("Geometry helpers", () => {
    const CX = 200;
    const CY = 200;
    const R = 100;

    it("angleToPoint correctly maps cardinal directions", () => {
      // 0° is 12 o'clock (top)
      const top = angleToPoint(CX, CY, R, 0);
      expect(top.x).toBeCloseTo(200, 2);
      expect(top.y).toBeCloseTo(100, 2);

      // 90° is 3 o'clock (right)
      const right = angleToPoint(CX, CY, R, 90);
      expect(right.x).toBeCloseTo(300, 2);
      expect(right.y).toBeCloseTo(200, 2);

      // 180° is 6 o'clock (bottom)
      const bottom = angleToPoint(CX, CY, R, 180);
      expect(bottom.x).toBeCloseTo(200, 2);
      expect(bottom.y).toBeCloseTo(300, 2);

      // 270° is 9 o'clock (left)
      const left = angleToPoint(CX, CY, R, 270);
      expect(left.x).toBeCloseTo(100, 2);
      expect(left.y).toBeCloseTo(200, 2);
    });

    it("pointToAngle round-trips with angleToPoint", () => {
      for (const targetAngle of [0, 45, 90, 180, 270, 315]) {
        const pt = angleToPoint(CX, CY, R, targetAngle);
        const derived = pointToAngle(CX, CY, pt.x, pt.y);
        expect(derived).toBeCloseTo(targetAngle, 2);
      }
    });

    it("describeArc produces valid SVG arc path string", () => {
      const path = describeArc(CX, CY, R, 0, 90);
      expect(path).toContain("M 200 100");
      expect(path).toContain("A 100 100 0 0 1");
    });

    it("normalizeAngle normalizes angles into [0, 360)", () => {
      expect(normalizeAngle(370)).toBe(10);
      expect(normalizeAngle(-30)).toBe(330);
      expect(normalizeAngle(0)).toBe(0);
      expect(normalizeAngle(360)).toBe(0);
    });
  });

  describe("Ring lookup (findAssignedServer)", () => {
    const nodes = [
      { angle: 60, serverId: "s1" },
      { angle: 180, serverId: "s2" },
      { angle: 300, serverId: "s3" },
    ];

    it("assigns keys clockwise to the next server", () => {
      expect(findAssignedServer(30, nodes)).toBe("s1");
      expect(findAssignedServer(60, nodes)).toBe("s1");
      expect(findAssignedServer(90, nodes)).toBe("s2");
      expect(findAssignedServer(180, nodes)).toBe("s2");
      expect(findAssignedServer(200, nodes)).toBe("s3");
    });

    it("wraps around to the first server for keys beyond max node angle", () => {
      expect(findAssignedServer(320, nodes)).toBe("s1");
      expect(findAssignedServer(359, nodes)).toBe("s1");
    });

    it("returns null for an empty node list", () => {
      expect(findAssignedServer(50, [])).toBeNull();
    });
  });

  describe("Virtual nodes", () => {
    const servers: ServerNode[] = [
      { id: "s1", label: "Server 1", color: "#10b981", angle: 60 },
      { id: "s2", label: "Server 2", color: "#3b82f6", angle: 180 },
    ];

    it("creates 1 virtual node per server when vNodesPerServer=1", () => {
      const vnodes = buildVirtualNodes(servers, 1);
      expect(vnodes.length).toBe(2);
      expect(vnodes[0].serverId).toBe("s1");
      expect(vnodes[1].serverId).toBe("s2");
    });

    it("creates V virtual nodes per server when vNodesPerServer > 1", () => {
      const vnodes = buildVirtualNodes(servers, 3);
      expect(vnodes.length).toBe(6);
      const s1Nodes = vnodes.filter((v) => v.serverId === "s1");
      const s2Nodes = vnodes.filter((v) => v.serverId === "s2");
      expect(s1Nodes.length).toBe(3);
      expect(s2Nodes.length).toBe(3);
    });
  });

  describe("Arc segments and load aggregation", () => {
    const servers: ServerNode[] = [
      { id: "s1", label: "Server 1", color: "#10b981", angle: 90 },
      { id: "s2", label: "Server 2", color: "#3b82f6", angle: 270 },
    ];
    const ringNodes = [
      { angle: 90, serverId: "s1", color: "#10b981" },
      { angle: 270, serverId: "s2", color: "#3b82f6" },
    ];

    it("calculates arc segments totaling 100% of the ring", () => {
      const segs = calculateArcSegments(servers, ringNodes);
      expect(segs.length).toBe(2);
      const totalPct = segs.reduce((sum, s) => sum + s.percentage, 0);
      expect(totalPct).toBeCloseTo(100, 2);
    });

    it("aggregates server load correctly", () => {
      const segs = calculateArcSegments(servers, ringNodes);
      const keys: DataKey[] = [
        { id: "k1", label: "Key 1", angle: 30, assignedServerId: "s1" },
        { id: "k2", label: "Key 2", angle: 120, assignedServerId: "s2" },
      ];
      const stats = aggregateServerLoad(servers, segs, keys);
      expect(stats.length).toBe(2);
      expect(stats[0].keyCount).toBe(1);
      expect(stats[1].keyCount).toBe(1);
    });
  });

  describe("computeRemaps", () => {
    it("detects keys remapped to different servers", () => {
      const prev: DataKey[] = [
        { id: "k1", label: "Key A", angle: 30, assignedServerId: "s1" },
        { id: "k2", label: "Key B", angle: 100, assignedServerId: "s2" },
      ];
      const curr: DataKey[] = [
        { id: "k1", label: "Key A", angle: 30, assignedServerId: "s1" }, // unchanged
        { id: "k2", label: "Key B", angle: 100, assignedServerId: "s3" }, // remapped
      ];

      const remaps = computeRemaps(prev, curr);
      expect(remaps.length).toBe(1);
      expect(remaps[0].keyId).toBe("k2");
      expect(remaps[0].fromServerId).toBe("s2");
      expect(remaps[0].toServerId).toBe("s3");
    });
  });

  describe("getCanonicalState", () => {
    it("returns 3 physical servers and 4 canonical keys", () => {
      const { servers, keys } = getCanonicalState();
      expect(servers.length).toBe(3);
      expect(keys.length).toBe(4);
      expect(keys.map((k) => k.label)).toEqual([
        "Key A (user:120)",
        "Key B (user:300)",
        "Key C (user:600)",
        "Key D (user:800)",
      ]);
    });
  });
});
