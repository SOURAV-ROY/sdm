/**
 * useCacheSim — Pure-logic algorithms for LRU/LFU/FIFO Cache Simulation (Task 2.2.4).
 *
 * Implements:
 *   • LRU (Least Recently Used)
 *   • LFU (Least Frequently Used)
 *   • FIFO (First In First Out)
 *   • Hit-rate tracking & eviction diffs
 */

export type CachePolicy = "LRU" | "LFU" | "FIFO";

export interface CacheEntry {
  key: string;
  value: string;
  accessCount: number;
  lastAccessed: number;
  insertedAt: number;
}

export interface OpResult {
  op: "GET" | "SET";
  key: string;
  value?: string;
  status: "HIT" | "MISS" | "INSERTED" | "UPDATED" | "EVICTED";
  evictedEntry?: CacheEntry;
  reason: string;
}

export class CacheSimulator {
  capacity: number;
  policy: CachePolicy;
  entries: Map<string, CacheEntry>;
  hits: number;
  misses: number;
  evictions: number;
  private seqCounter: number;

  constructor(capacity = 3, policy: CachePolicy = "LRU") {
    this.capacity = Math.max(1, capacity);
    this.policy = policy;
    this.entries = new Map();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
    this.seqCounter = 0;
  }

  get hitRate(): number {
    const total = this.hits + this.misses;
    if (total === 0) return 0;
    return Math.round((this.hits / total) * 100);
  }

  get(key: string): OpResult {
    const entry = this.entries.get(key);
    this.seqCounter++;

    if (entry) {
      this.hits++;
      entry.accessCount++;
      entry.lastAccessed = this.seqCounter;
      return {
        op: "GET",
        key,
        value: entry.value,
        status: "HIT",
        reason: `HIT: Found "${key}" (value: "${entry.value}", frequency: ${entry.accessCount})`,
      };
    }

    this.misses++;
    return {
      op: "GET",
      key,
      status: "MISS",
      reason: `MISS: Key "${key}" not present in cache`,
    };
  }

  set(key: string, value: string): OpResult {
    this.seqCounter++;
    const existing = this.entries.get(key);

    if (existing) {
      existing.value = value;
      existing.accessCount++;
      existing.lastAccessed = this.seqCounter;
      return {
        op: "SET",
        key,
        value,
        status: "UPDATED",
        reason: `UPDATED: Key "${key}" updated with value "${value}"`,
      };
    }

    let evicted: CacheEntry | undefined;

    if (this.entries.size >= this.capacity) {
      const victimKey = this.findVictimKey();
      if (victimKey) {
        evicted = this.entries.get(victimKey);
        this.entries.delete(victimKey);
        this.evictions++;
      }
    }

    const newEntry: CacheEntry = {
      key,
      value,
      accessCount: 1,
      lastAccessed: this.seqCounter,
      insertedAt: this.seqCounter,
    };
    this.entries.set(key, newEntry);

    if (evicted) {
      return {
        op: "SET",
        key,
        value,
        status: "EVICTED",
        evictedEntry: evicted,
        reason: `EVICTED "${evicted.key}" (${this.getEvictionReason(evicted)}) to make room for "${key}"`,
      };
    }

    return {
      op: "SET",
      key,
      value,
      status: "INSERTED",
      reason: `INSERTED: Key "${key}" stored in cache (${this.entries.size}/${this.capacity})`,
    };
  }

  private findVictimKey(): string | null {
    const list = Array.from(this.entries.values());
    if (list.length === 0) return null;

    if (this.policy === "LRU") {
      // Smallest lastAccessed (least recently touched)
      list.sort((a, b) => a.lastAccessed - b.lastAccessed);
      return list[0].key;
    }

    if (this.policy === "LFU") {
      // Smallest accessCount (least frequently used, tie-break with lastAccessed)
      list.sort((a, b) => {
        if (a.accessCount === b.accessCount) {
          return a.lastAccessed - b.lastAccessed;
        }
        return a.accessCount - b.accessCount;
      });
      return list[0].key;
    }

    // FIFO: Smallest insertedAt (oldest entry inserted)
    list.sort((a, b) => a.insertedAt - b.insertedAt);
    return list[0].key;
  }

  private getEvictionReason(e: CacheEntry): string {
    if (this.policy === "LRU") return "Least Recently Used";
    if (this.policy === "LFU")
      return `Least Frequently Used (${e.accessCount} uses)`;
    return "First In (oldest inserted)";
  }

  getEntriesInOrder(): CacheEntry[] {
    const list = Array.from(this.entries.values());
    if (this.policy === "LRU") {
      // Most recently used first
      return list.sort((a, b) => b.lastAccessed - a.lastAccessed);
    }
    if (this.policy === "LFU") {
      // Highest frequency first
      return list.sort((a, b) => b.accessCount - a.accessCount);
    }
    // FIFO: Most recent first
    return list.sort((a, b) => b.insertedAt - a.insertedAt);
  }

  clear() {
    this.entries.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
    this.seqCounter = 0;
  }
}
