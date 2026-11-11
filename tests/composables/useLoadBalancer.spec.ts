import { describe, it, expect } from "vitest";
import {
  ipToInt,
  selectServer,
  createDefaultLBServers,
  type LBServer,
} from "../../.vitepress/theme/composables/useLoadBalancer";

describe("useLoadBalancer composable", () => {
  describe("ipToInt", () => {
    it("converts IPv4 strings to correct unsigned 32-bit integers", () => {
      // 192.168.1.1 = (192<<24) + (168<<16) + (1<<8) + 1 = 3232235777
      expect(ipToInt("192.168.1.1")).toBe(3232235777);
      expect(ipToInt("0.0.0.0")).toBe(0);
      expect(ipToInt("255.255.255.255")).toBe(4294967295);
    });

    it("handles invalid IP formats safely", () => {
      expect(ipToInt("")).toBe(0);
      expect(ipToInt("invalid.ip")).toBe(0);
      expect(ipToInt("192.168.1")).toBe(0);
    });
  });

  describe("selectServer algorithms", () => {
    const servers: LBServer[] = [
      {
        id: "s1",
        name: "S1",
        host: "s1:3001",
        weight: 3,
        activeConnections: 5,
        totalRequests: 0,
        color: "green",
      },
      {
        id: "s2",
        name: "S2",
        host: "s2:3002",
        weight: 2,
        activeConnections: 1,
        totalRequests: 0,
        color: "blue",
      },
      {
        id: "s3",
        name: "S3",
        host: "s3:3003",
        weight: 1,
        activeConnections: 9,
        totalRequests: 0,
        color: "purple",
      },
    ];

    it("round-robin cycles through servers sequentially", () => {
      const res1 = selectServer("round-robin", servers, {
        rrIndex: 0,
        clientIp: "1.1.1.1",
      });
      expect(res1.server.id).toBe("s1");
      expect(res1.nextRrIndex).toBe(1);

      const res2 = selectServer("round-robin", servers, {
        rrIndex: res1.nextRrIndex,
        clientIp: "1.1.1.1",
      });
      expect(res2.server.id).toBe("s2");
      expect(res2.nextRrIndex).toBe(2);

      const res3 = selectServer("round-robin", servers, {
        rrIndex: res2.nextRrIndex,
        clientIp: "1.1.1.1",
      });
      expect(res3.server.id).toBe("s3");
      expect(res3.nextRrIndex).toBe(0); // wraps around
    });

    it("weighted round robin distributes proportional to server weight", () => {
      // Pool with weights 3, 2, 1 gives: s1, s1, s1, s2, s2, s3 (total 6 slots)
      const counts: Record<string, number> = { s1: 0, s2: 0, s3: 0 };
      let idx = 0;
      for (let i = 0; i < 6; i++) {
        const res = selectServer("weighted", servers, {
          rrIndex: idx,
          clientIp: "1.1.1.1",
        });
        counts[res.server.id]++;
        idx = res.nextRrIndex;
      }
      expect(counts.s1).toBe(3);
      expect(counts.s2).toBe(2);
      expect(counts.s3).toBe(1);
    });

    it("least-connections picks server with minimum active connections", () => {
      const res = selectServer("least-connections", servers, {
        rrIndex: 0,
        clientIp: "1.1.1.1",
      });
      // s2 has 1 active connection vs s1 (5) and s3 (9)
      expect(res.server.id).toBe("s2");
    });

    it("ip-hash routes deterministically based on client IP", () => {
      const resA1 = selectServer("ip-hash", servers, {
        rrIndex: 0,
        clientIp: "192.168.1.10",
      });
      const resA2 = selectServer("ip-hash", servers, {
        rrIndex: 0,
        clientIp: "192.168.1.10",
      });
      expect(resA1.server.id).toBe(resA2.server.id);

      const resB = selectServer("ip-hash", servers, {
        rrIndex: 0,
        clientIp: "10.0.0.1",
      });
      expect(resB.server).toBeDefined();
    });

    it("throws error when server pool is empty", () => {
      expect(() =>
        selectServer("round-robin", [], { rrIndex: 0, clientIp: "1.1.1.1" })
      ).toThrow("No servers available");
    });
  });

  describe("createDefaultLBServers", () => {
    it("returns 3 canonical servers with weights 3, 2, 1", () => {
      const s = createDefaultLBServers();
      expect(s.length).toBe(3);
      expect(s[0].weight).toBe(3);
      expect(s[1].weight).toBe(2);
      expect(s[2].weight).toBe(1);
    });
  });
});
