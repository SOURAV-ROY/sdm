/**
 * useLoadBalancer — Pure-logic helpers and algorithms for the
 * Load Balancer Visualizer (Task 2.2.2).
 *
 * Implements:
 *   • Round Robin
 *   • Weighted Round Robin
 *   • Least Connections
 *   • IP Hash (sticky routing)
 */

export type LBAlgorithm =
  | "round-robin"
  | "weighted"
  | "least-connections"
  | "ip-hash";

export interface LBServer {
  id: string;
  name: string;
  host: string;
  weight: number;
  activeConnections: number;
  totalRequests: number;
  color: string;
}

export interface LBRequest {
  id: number;
  clientIp: string;
  targetServerId: string;
  timestamp: number;
  durationMs: number;
  status: "in-flight" | "completed";
}

/**
 * Converts an IPv4 address string to an unsigned 32-bit integer.
 */
export function ipToInt(ip: string): number {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return 0;
  return (
    parts.reduce((acc, oct) => {
      const num = parseInt(oct, 10);
      return (acc << 8) + (isNaN(num) ? 0 : Math.max(0, Math.min(255, num)));
    }, 0) >>> 0
  );
}

/**
 * Selects the next server based on the chosen load balancing algorithm.
 */
export function selectServer(
  algorithm: LBAlgorithm,
  servers: LBServer[],
  state: { rrIndex: number; clientIp: string }
): { server: LBServer; nextRrIndex: number } {
  if (servers.length === 0) {
    throw new Error("No servers available in pool");
  }

  let chosen: LBServer;
  let nextIndex = state.rrIndex;

  switch (algorithm) {
    case "round-robin": {
      const idx = state.rrIndex % servers.length;
      chosen = servers[idx];
      nextIndex = (state.rrIndex + 1) % servers.length;
      break;
    }

    case "weighted": {
      // Build pool flat-mapped by weight, matching canonical example:
      // servers = [{ host: 's1', weight: 3 }, { host: 's2', weight: 2 }, { host: 's3', weight: 1 }]
      const pool: LBServer[] = [];
      for (const s of servers) {
        const w = Math.max(1, Math.round(s.weight));
        for (let i = 0; i < w; i++) {
          pool.push(s);
        }
      }
      if (pool.length === 0) {
        chosen = servers[0];
      } else {
        const idx = state.rrIndex % pool.length;
        chosen = pool[idx];
        nextIndex = (state.rrIndex + 1) % pool.length;
      }
      break;
    }

    case "least-connections": {
      chosen = servers.reduce((min, s) =>
        s.activeConnections < min.activeConnections ? s : min
      );
      break;
    }

    case "ip-hash": {
      const hash = ipToInt(state.clientIp);
      const idx = hash % servers.length;
      chosen = servers[idx];
      break;
    }
  }

  return { server: chosen, nextRrIndex: nextIndex };
}

/**
 * Returns default canonical 3 servers matching 02-scalability/load-balancing.md:
 * Server 1 (weight 3), Server 2 (weight 2), Server 3 (weight 1).
 */
export function createDefaultLBServers(): LBServer[] {
  return [
    {
      id: "s1",
      name: "Server 1",
      host: "s1:3001",
      weight: 3,
      activeConnections: 0,
      totalRequests: 0,
      color: "#10b981", // Emerald
    },
    {
      id: "s2",
      name: "Server 2",
      host: "s2:3002",
      weight: 2,
      activeConnections: 0,
      totalRequests: 0,
      color: "#3b82f6", // Blue
    },
    {
      id: "s3",
      name: "Server 3",
      host: "s3:3003",
      weight: 1,
      activeConnections: 0,
      totalRequests: 0,
      color: "#8b5cf6", // Purple
    },
  ];
}
