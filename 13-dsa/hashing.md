---
title: Hashing
related:
  - dsa/README
  - dsa/arrays-strings
  - dsa/trees
  - dsa/graphs
---

# 🗝️ Hashing — Hash Maps & Sets

<DifficultyBadge level="beginner" />

> Hashing turns "search the array for X" from `O(n)` into `O(1)`. It's the single most leveraged technique in interviews — most "hard" problems are really "spot the hash key" problems.

---

## Why Hashing Wins

```mermaid
graph LR
    subgraph Without Hash
    A1[nums] --> B1["for each pair?<br/>O(n²)"]
    end
    subgraph With Hash
    A2[nums] --> C1["Map value→index<br/>O(n) build"]
    C1 --> D1["lookup complement<br/>O(1) per query"]
    end
```

| Operation              | Average | Worst (rare)                     |
| ---------------------- | ------- | -------------------------------- |
| `get` / `set` / `has`  | `O(1)`  | `O(n)` on hash collision attacks |
| Build map from n items | `O(n)`  | `O(n)`                           |

In JS, `Map` and `Set` are the tools. `Object` works too but `Map` preserves insertion order and handles any key type.

---

## The 4 Canonical Patterns

### 1. Frequency Counting

Count occurrences, then scan for the answer.

```javascript
// First Unique Character — O(n) time, O(k) space (k = alphabet size)
export function firstUniqChar(s) {
  const freq = new Map();
  for (const ch of s) freq.set(ch, (freq.get(ch) ?? 0) + 1);
  for (let i = 0; i < s.length; i++) {
    if (freq.get(s[i]) === 1) return i;
  }
  return -1;
}
```

### 2. Lookup While Iterating (Two Sum pattern)

Check the map _before_ inserting — this handles duplicates and self-pairs correctly.

```javascript
// Two Sum — hash map, O(n)
export function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) return [seen.get(complement), i];
    seen.set(nums[i], i);
  }
  return [];
}
```

### 3. Grouping by a Computed Key

The key insight for "group/anagram/duplicate" problems: **find a canonical representation** — a string or number that is identical for all equivalent items.

```javascript
// Group Anagrams — sort each string as the canonical key
export function groupAnagrams(strs) {
  const map = new Map();
  for (const s of strs) {
    const key = s.split("").sort().join(""); // "eat","tea","ate" → "aet"
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }
  return [...map.values()];
}
```

```mermaid
flowchart LR
    eat["eat"] --> k1["key: aet"]
    tea["tea"] --> k1
    ate["ate"] --> k1
    tan["tan"] --> k2["key: ant"]
    nat["nat"] --> k2
    bat["bat"] --> k3["key: abt"]
```

**Alternative key:** character frequency counts (`a:1,e:1,t:1`) — `O(k)` instead of `O(k log k)` per string.

### 4. Set for Existence / Uniqueness

```javascript
// Contains Duplicate — O(n)
export function containsDuplicate(nums) {
  return new Set(nums).size !== nums.length;
}

// Longest Consecutive Sequence — O(n) via Set
export function longestConsecutive(nums) {
  const set = new Set(nums);
  let best = 0;
  for (const n of set) {
    if (set.has(n - 1)) continue; // only count from sequence starts
    let length = 1;
    while (set.has(n + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}
```

The `set.has(n - 1)` guard is the trick: without it you recount overlapping sequences and drop to `O(n²)` worst case.

---

## Advanced: Hashing on Grids

### Valid Sudoku — three hash sets in one pass

```javascript
// Validate 9×9 Sudoku — O(1) (fixed size), three Sets per region type
export function isValidSudoku(board) {
  const rows = Array.from({ length: 9 }, () => new Set());
  const cols = Array.from({ length: 9 }, () => new Set());
  const boxes = Array.from({ length: 9 }, () => new Set());
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = board[r][c];
      if (v === ".") continue;
      const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      if (rows[r].has(v) || cols[c].has(v) || boxes[box].has(v)) return false;
      rows[r].add(v);
      cols[c].add(v);
      boxes[box].add(v);
    }
  }
  return true;
}
```

```mermaid
graph TD
    subgraph Box0 ["Box 0 (rows 0-2, cols 0-2)"]
    direction LR
    a["5 3 ."] --- b["6 . ."] --- c[". 9 8"]
    end
```

**Pattern:** when a problem has multiple "no-duplicate" constraints (rows, cols, boxes), give each constraint its own Set.

---

## Top-K via Hashing + Heap

Frequency counting finds _what_ is frequent; a heap finds the _top k_ in `O(n log k)` instead of sorting `O(n log n)`. See [heaps](./heaps.md) for `topKFrequentHeap`.

```javascript
// Top K Frequent — O(n log n) sort version (simpler, interview-fine for n ≤ 10^5)
export function topKFrequent(nums, k) {
  const freq = new Map();
  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([num]) => num);
}
```

---

## Interview Signals That Mean "Use a Hash Map"

| You hear…                          | Reach for…                          |
| ---------------------------------- | ----------------------------------- |
| "return indices of two numbers"    | `Map` value → index                 |
| "group / categorize / cluster"     | canonical key → `Map<key, list>`    |
| "have I seen this before?"         | `Set`                               |
| "count occurrences"                | `Map` value → count                 |
| "longest/shortest with uniqueness" | sliding window + `Set` (see arrays) |
| "given nums, find complement"      | `Map` seen-values                   |

> [!TIP]
> Say it explicitly in the interview: _"I'll trade `O(n)` extra space for `O(1)` lookups using a hash map."_ That sentence alone signals senior-level thinking.

## Test Coverage

6 test cases in `tests/dsa/dsa.spec.ts`: anagram grouping, top-K ties, consecutive sequences, character frequencies, Sudoku validity (positive + negative), first-unique index.
