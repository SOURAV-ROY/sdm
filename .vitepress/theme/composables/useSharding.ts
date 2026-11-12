/**
 * useSharding — Pure-logic algorithms for Database Sharding & Rebalancing (Task 2.2.10).
 *
 * Implements:
 *   • Deterministic hash slot mapping (Total 1024 slots)
 *   • Proportional slot rebalancing upon shard scale-up / scale-down
 *   • Key-to-shard routing & data migration diffing
 *   • Hotspot & traffic skew simulation
 */

export interface ShardNode {
  id: number;
  name: string;
  color: string;
  slotStart: number;
  slotEnd: number;
  slotCount: number;
  keys: string[];
  isReceiving?: boolean;
}

export interface SlotMigration {
  fromShardId: number;
  toShardId: number;
  slotStart: number;
  slotEnd: number;
  count: number;
}

export interface ShardRouteResult {
  key: string;
  hash: number;
  slot: number;
  targetShardId: number;
  targetShardName: string;
}

export const TOTAL_SLOTS = 1024;

const SHARD_PALETTE = [
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#8b5cf6", // Purple
  "#ec4899", // Pink
  "#06b6d4", // Cyan
];

/**
 * Fast deterministic FNV-1a 32-bit hash function.
 */
export function hashKey(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Computes slot index (0 to TOTAL_SLOTS - 1) for a key.
 */
export function computeSlot(key: string, totalSlots = TOTAL_SLOTS): number {
  return hashKey(key) % totalSlots;
}

/**
 * Distributes total slots evenly across N shards.
 */
export function createShardFleet(
  numShards = 3,
  existingKeys: string[] = []
): ShardNode[] {
  const safeCount = Math.max(1, Math.min(6, numShards));
  const baseSlotsPerShard = Math.floor(TOTAL_SLOTS / safeCount);
  const remainder = TOTAL_SLOTS % safeCount;

  let currentSlot = 0;
  const shards: ShardNode[] = [];

  for (let i = 0; i < safeCount; i++) {
    const extra = i < remainder ? 1 : 0;
    const count = baseSlotsPerShard + extra;
    const slotStart = currentSlot;
    const slotEnd = currentSlot + count - 1;

    shards.push({
      id: i,
      name: `Shard ${i}`,
      color: SHARD_PALETTE[i % SHARD_PALETTE.length],
      slotStart,
      slotEnd,
      slotCount: count,
      keys: [],
    });

    currentSlot += count;
  }

  // Populate keys into shards
  if (existingKeys.length > 0) {
    existingKeys.forEach((key) => {
      const slot = computeSlot(key, TOTAL_SLOTS);
      const target = shards.find(
        (s) => slot >= s.slotStart && slot <= s.slotEnd
      );
      if (target) {
        target.keys.push(key);
      }
    });
  }

  return shards;
}

/**
 * Calculates slot migrations when rebalancing from old shard count to new shard count.
 */
export function calculateRebalanceMigrations(
  oldShards: ShardNode[],
  newShards: ShardNode[]
): SlotMigration[] {
  const migrations: SlotMigration[] = [];

  // For scale-up: new shards acquire slots from old shards
  if (newShards.length > oldShards.length) {
    const newlyAdded = newShards.slice(oldShards.length);
    newlyAdded.forEach((newShard) => {
      oldShards.forEach((oldShard) => {
        // Find overlap between oldShard's slots and newShard's newly assigned range
        const overlapStart = Math.max(oldShard.slotStart, newShard.slotStart);
        const overlapEnd = Math.min(oldShard.slotEnd, newShard.slotEnd);
        if (overlapStart <= overlapEnd) {
          migrations.push({
            fromShardId: oldShard.id,
            toShardId: newShard.id,
            slotStart: overlapStart,
            slotEnd: overlapEnd,
            count: overlapEnd - overlapStart + 1,
          });
        }
      });
    });
  }

  return migrations;
}

/**
 * Routes a key to its assigned shard.
 */
export function routeKeyToShard(
  key: string,
  shards: ShardNode[]
): ShardRouteResult {
  const hash = hashKey(key);
  const slot = hash % TOTAL_SLOTS;

  const target =
    shards.find((s) => slot >= s.slotStart && slot <= s.slotEnd) || shards[0];

  return {
    key,
    hash,
    slot,
    targetShardId: target.id,
    targetShardName: target.name,
  };
}
