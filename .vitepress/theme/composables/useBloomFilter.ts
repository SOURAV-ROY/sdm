/**
 * useBloomFilter — Pure-logic algorithms for Bloom Filter Simulator (Task 2.2.11)
 * and Count-Min Sketch Comparison (Task 2.2.12).
 *
 * Implements:
 *   • Kirsch-Mitzenmacher double-hashing Bloom Filter
 *   • Exact vs Theoretical False-Positive Probability calculations
 *   • Multi-row Count-Min Sketch frequency estimation
 *   • Side-by-side probabilistic data structures comparison
 */

export interface BloomQueryResult {
  item: string;
  bitIndices: number[];
  exists: boolean; // all bits are 1
  isKnownInserted: boolean;
  verdict: "definitely-not" | "true-positive" | "false-positive";
}

export interface CMSQueryResult {
  item: string;
  rowIndices: number[];
  estimatedFrequency: number;
  actualFrequency: number;
}

/**
 * FNV-1a hash with seed.
 */
export function fnv1a(str: string, seed = 0): number {
  let hash = 2166136261 ^ seed;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Secondary hash function for Kirsch-Mitzenmacher optimization.
 */
export function djb2(str: string, seed = 0): number {
  let hash = 5381 ^ seed;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(hash);
}

/**
 * Generates k hash indices using Kirsch-Mitzenmacher optimization:
 *   gi(x) = (h1(x) + i * h2(x)) mod m
 */
export function getHashIndices(item: string, m: number, k: number): number[] {
  const h1 = fnv1a(item, 101);
  const h2 = djb2(item, 202) || 1; // ensure non-zero step

  const indices: number[] = [];
  for (let i = 0; i < k; i++) {
    const idx = (h1 + i * h2) % m;
    indices.push(idx);
  }
  return indices;
}

/**
 * Calculates theoretical false-positive probability p ≈ (1 - e^(-kn/m))^k
 */
export function calculateTheoreticalFpRate(
  m: number,
  k: number,
  n: number
): number {
  if (n === 0) return 0;
  const exponent = (-k * n) / m;
  const p = Math.pow(1 - Math.exp(exponent), k);
  return Math.min(1, Math.max(0, p));
}

/**
 * Bloom Filter Model
 */
export class BloomFilterModel {
  size: number; // m
  numHashes: number; // k
  bits: boolean[];
  insertedItems: Set<string>;

  constructor(size = 32, numHashes = 3) {
    this.size = size;
    this.numHashes = numHashes;
    this.bits = new Array(size).fill(false);
    this.insertedItems = new Set<string>();
  }

  add(item: string): number[] {
    const indices = getHashIndices(item, this.size, this.numHashes);
    indices.forEach((idx) => {
      this.bits[idx] = true;
    });
    this.insertedItems.add(item);
    return indices;
  }

  query(item: string): BloomQueryResult {
    const indices = getHashIndices(item, this.size, this.numHashes);
    const allSet = indices.every((idx) => this.bits[idx] === true);
    const isKnown = this.insertedItems.has(item);

    let verdict: BloomQueryResult["verdict"] = "definitely-not";
    if (allSet) {
      verdict = isKnown ? "true-positive" : "false-positive";
    }

    return {
      item,
      bitIndices: indices,
      exists: allSet,
      isKnownInserted: isKnown,
      verdict,
    };
  }

  getTheoreticalFp(): number {
    return calculateTheoreticalFpRate(
      this.size,
      this.numHashes,
      this.insertedItems.size
    );
  }

  reset(): void {
    this.bits.fill(false);
    this.insertedItems.clear();
  }
}

/**
 * Count-Min Sketch Model (Task 2.2.12)
 */
export class CountMinSketchModel {
  depth: number; // d: number of rows (hash functions)
  width: number; // w: number of columns
  table: number[][];
  actualFrequencies: Map<string, number>;

  constructor(depth = 3, width = 8) {
    this.depth = depth;
    this.width = width;
    this.table = Array.from({ length: depth }, () => new Array(width).fill(0));
    this.actualFrequencies = new Map<string, number>();
  }

  add(item: string, count = 1): number[] {
    const indices: number[] = [];
    for (let row = 0; row < this.depth; row++) {
      const col = fnv1a(item, row * 7919) % this.width;
      this.table[row][col] += count;
      indices.push(col);
    }
    this.actualFrequencies.set(
      item,
      (this.actualFrequencies.get(item) || 0) + count
    );
    return indices;
  }

  query(item: string): CMSQueryResult {
    const indices: number[] = [];
    let minEstimate = Infinity;

    for (let row = 0; row < this.depth; row++) {
      const col = fnv1a(item, row * 7919) % this.width;
      indices.push(col);
      minEstimate = Math.min(minEstimate, this.table[row][col]);
    }

    return {
      item,
      rowIndices: indices,
      estimatedFrequency: minEstimate === Infinity ? 0 : minEstimate,
      actualFrequency: this.actualFrequencies.get(item) || 0,
    };
  }

  reset(): void {
    this.table.forEach((row) => row.fill(0));
    this.actualFrequencies.clear();
  }
}
