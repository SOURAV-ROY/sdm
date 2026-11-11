/**
 * useConsistentHash — Pure-logic helpers and composable for the
 * Consistent Hashing Ring visualization (Task 2.2.1).
 *
 * Implements:
 *   • 32-bit FNV-1a integer hashing for reproducible string -> ring mapping
 *   • Clockwise ring lookup with wrap-around
 *   • Virtual nodes (v-nodes) distribution
 *   • Arc coverage & key redistribution tracking
 *   • Geometry helpers for SVG ring rendering (clock-wise, 12 o'clock = 0°)
 */

export interface ServerNode {
  id: string;
  label: string;
  color: string;
  angle: number; // 0..360 degrees
}

export interface VirtualNode {
  id: string;
  serverId: string;
  serverLabel: string;
  color: string;
  angle: number;
  replicaIndex: number;
}

export interface DataKey {
  id: string;
  label: string;
  angle: number;
  assignedServerId?: string;
  isCustom?: boolean;
}

export interface RemapEvent {
  keyId: string;
  keyLabel: string;
  fromServerId: string;
  toServerId: string;
}

export interface ArcSegment {
  serverId: string;
  color: string;
  startAngle: number;
  endAngle: number;
  arcLength: number; // in degrees
  percentage: number; // 0..100
}

/**
 * Palette for up to 8 servers, matching site design tokens.
 */
export const SERVER_COLORS = [
  "#10b981", // Server 1 - Emerald
  "#3b82f6", // Server 2 - Blue
  "#8b5cf6", // Server 3 - Purple
  "#f59e0b", // Server 4 - Amber
  "#ec4899", // Server 5 - Pink
  "#06b6d4", // Server 6 - Cyan
  "#ef4444", // Server 7 - Red
  "#14b8a6", // Server 8 - Teal
];

/**
 * 32-bit FNV-1a hash producing an unsigned 32-bit integer [0, 4294967295].
 */
export function hash32(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Maps a 32-bit hash to an angle [0, 360).
 */
export function hashToAngle(hash: number): number {
  return ((hash >>> 0) / 4294967296) * 360;
}

/**
 * Converts polar coordinates to SVG Cartesian coordinates.
 * 0° is 12 o'clock, increasing clockwise.
 */
export function angleToPoint(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/**
 * Converts SVG Cartesian coordinates to an angle in degrees [0, 360).
 * 12 o'clock is 0°, clockwise.
 */
export function pointToAngle(
  cx: number,
  cy: number,
  x: number,
  y: number
): number {
  const dx = x - cx;
  const dy = y - cy;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  return deg % 360;
}

/**
 * Generates an SVG path for an arc between two angles [0, 360) clockwise.
 */
export function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  let span = endAngle - startAngle;
  if (span < 0) span += 360;
  if (span >= 360) span = 359.999;

  const start = angleToPoint(cx, cy, radius, startAngle);
  const end = angleToPoint(cx, cy, radius, (startAngle + span) % 360);
  const largeArcFlag = span > 180 ? 1 : 0;

  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

/**
 * Normalizes an angle into [0, 360).
 */
export function normalizeAngle(angle: number): number {
  const mod = angle % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Given a key's angle and an array of nodes on the ring,
 * returns the assigned server ID (the first node reached going clockwise).
 */
export function findAssignedServer(
  keyAngle: number,
  ringNodes: Array<{ angle: number; serverId: string }>
): string | null {
  if (ringNodes.length === 0) return null;

  const normalizedKey = normalizeAngle(keyAngle);
  // Sort by angle ascending
  const sorted = [...ringNodes].sort(
    (a, b) => normalizeAngle(a.angle) - normalizeAngle(b.angle)
  );

  for (const node of sorted) {
    if (normalizeAngle(node.angle) >= normalizedKey) {
      return node.serverId;
    }
  }

  // Wrap-around to the first node with the lowest angle
  return sorted[0].serverId;
}

/**
 * Builds virtual nodes for a set of physical servers.
 * If vNodesPerServer is 1, each physical server has exactly 1 virtual node.
 */
export function buildVirtualNodes(
  servers: ServerNode[],
  vNodesPerServer = 1
): VirtualNode[] {
  const result: VirtualNode[] = [];

  for (const server of servers) {
    if (vNodesPerServer <= 1) {
      result.push({
        id: `${server.id}-v0`,
        serverId: server.id,
        serverLabel: server.label,
        color: server.color,
        angle: normalizeAngle(server.angle),
        replicaIndex: 0,
      });
    } else {
      for (let v = 0; v < vNodesPerServer; v++) {
        // Hash combination of server ID and replica index for realistic distribution
        const hash = hash32(`${server.id}:v${v}`);
        const offsetAngle =
          (server.angle + (360 / vNodesPerServer) * v + (hash % 20) - 10) % 360;
        result.push({
          id: `${server.id}-v${v}`,
          serverId: server.id,
          serverLabel: `${server.label}#${v + 1}`,
          color: server.color,
          angle: normalizeAngle(offsetAngle),
          replicaIndex: v,
        });
      }
    }
  }

  return result.sort((a, b) => a.angle - b.angle);
}

/**
 * Calculates arc ownership percentages for each server on the ring.
 */
export function calculateArcSegments(
  servers: ServerNode[],
  ringNodes: Array<{ angle: number; serverId: string; color: string }>
): ArcSegment[] {
  if (ringNodes.length === 0) return [];

  const sorted = [...ringNodes].sort(
    (a, b) => normalizeAngle(a.angle) - normalizeAngle(b.angle)
  );

  const segments: ArcSegment[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const currentNode = sorted[i];
    const prevNode = sorted[(i - 1 + sorted.length) % sorted.length];

    const startAngle = normalizeAngle(prevNode.angle);
    const endAngle = normalizeAngle(currentNode.angle);
    let span = endAngle - startAngle;
    if (span <= 0) span += 360;

    segments.push({
      serverId: currentNode.serverId,
      color: currentNode.color,
      startAngle,
      endAngle,
      arcLength: span,
      percentage: (span / 360) * 100,
    });
  }

  return segments;
}

/**
 * Aggregates server load statistics (arc percentage and key count).
 */
export function aggregateServerLoad(
  servers: ServerNode[],
  segments: ArcSegment[],
  keys: DataKey[]
): Array<{
  server: ServerNode;
  arcPercentage: number;
  keyCount: number;
  keyPercentage: number;
}> {
  const totalKeys = keys.length;

  return servers.map((server) => {
    const serverSegments = segments.filter((s) => s.serverId === server.id);
    const arcPercentage = serverSegments.reduce(
      (sum, s) => sum + s.percentage,
      0
    );
    const serverKeys = keys.filter((k) => k.assignedServerId === server.id);
    const keyCount = serverKeys.length;
    const keyPercentage = totalKeys > 0 ? (keyCount / totalKeys) * 100 : 0;

    return {
      server,
      arcPercentage: Math.round(arcPercentage * 10) / 10,
      keyCount,
      keyPercentage: Math.round(keyPercentage * 10) / 10,
    };
  });
}

/**
 * Compares two key assignments and returns the list of remapped keys.
 */
export function computeRemaps(
  previousKeys: DataKey[],
  currentKeys: DataKey[]
): RemapEvent[] {
  const prevMap = new Map(previousKeys.map((k) => [k.id, k.assignedServerId]));
  const remaps: RemapEvent[] = [];

  for (const curr of currentKeys) {
    const prevServer = prevMap.get(curr.id);
    if (
      prevServer &&
      curr.assignedServerId &&
      prevServer !== curr.assignedServerId
    ) {
      remaps.push({
        keyId: curr.id,
        keyLabel: curr.label,
        fromServerId: prevServer,
        toServerId: curr.assignedServerId,
      });
    }
  }

  return remaps;
}

/**
 * Canonical preset matching 02-scalability/load-balancing.md.
 */
export function getCanonicalState(): {
  servers: ServerNode[];
  keys: DataKey[];
} {
  const servers: ServerNode[] = [
    {
      id: "s1",
      label: "Server 1",
      color: SERVER_COLORS[0],
      angle: 65, // ~180 in canonical unit scale
    },
    {
      id: "s2",
      label: "Server 2",
      color: SERVER_COLORS[1],
      angle: 126, // ~350
    },
    {
      id: "s3",
      label: "Server 3",
      color: SERVER_COLORS[2],
      angle: 252, // ~700
    },
  ];

  const keys: DataKey[] = [
    { id: "k1", label: "Key A (user:120)", angle: 43 }, // routes to Server 1 (65°)
    { id: "k2", label: "Key B (user:300)", angle: 108 }, // routes to Server 2 (126°)
    { id: "k3", label: "Key C (user:600)", angle: 216 }, // routes to Server 3 (252°)
    { id: "k4", label: "Key D (user:800)", angle: 288 }, // wraps around to Server 1 (65°)
  ];

  return { servers, keys };
}
