---
title: Heaps & Priority Queues
related:
  - dsa/README
  - dsa/hashing
  - dsa/graphs
  - dsa/sorting-searching
---

# ⛰️ Heaps & Priority Queues

<DifficultyBadge level="intermediate" />

> A heap gives you `O(log n)` insert/extract-min (or max) and `O(1)` peek — perfect for "top K", "kth largest", and streaming problems where sorting everything is wasteful.

---

## Anatomy — Array as Tree

```mermaid
graph TD
    A["1 (root)"] --> B["3"]
    A --> C["5"]
    B --> D["7"]
    B --> E["8"]
    C --> F["9"]
```

Stored as a flat array where node `i` has children `2i+1` and `2i+2`. Two invariants:

- **Heap property:** parent ≤ children (min-heap) or parent ≥ children (max-heap)
- **Complete tree:** filled left-to-right, no gaps — that's why the array works

```javascript
// Generic Heap — comparator-driven. Default: min-heap.
export class Heap {
  /** @param {(a:any,b:any)=>number} [compare] */
  constructor(compare = (a, b) => a - b) {
    this.heap = [];
    this.compare = compare;
  }
  size() {
    return this.heap.length;
  }
  peek() {
    return this.heap[0];
  }
  push(value) {
    this.heap.push(value);
    this.#siftUp(this.heap.length - 1);
  }
  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length) {
      this.heap[0] = last;
      this.#siftDown(0);
    }
    return top;
  }
  #siftUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(this.heap[i], this.heap[parent]) >= 0) break;
      [this.heap[i], this.heap[parent]] = [this.heap[parent], this.heap[i]];
      i = parent;
    }
  }
  #siftDown(i) {
    const n = this.heap.length;
    for (;;) {
      const left = 2 * i + 1;
      const right = left + 1;
      let smallest = i;
      if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0)
        smallest = left;
      if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0)
        smallest = right;
      if (smallest === i) break;
      [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
      i = smallest;
    }
  }
}
```

```mermaid
flowchart LR
    subgraph Push ["push(2) — sift up"]
    P1["append at end"] --> P2{"parent > 2?"} -->|yes| P3["swap, repeat"]
    end
    subgraph Pop ["pop() — sift down"]
    Q1["move last to root"] --> Q2{"child < parent?"} -->|yes| Q3["swap with smaller child"]
    end
```

---

## Pattern 1 — Kth Largest via Bounded Heap

Keep a **min-heap of size k**: every new element pushes in, and if the heap exceeds k, evict the minimum. The heap's root is always the kth largest seen so far.

```javascript
// Kth Largest — O(n log k) time, O(k) space
export function findKthLargest(nums, k) {
  const heap = new Heap((a, b) => a - b); // min-heap keeps smallest on top
  for (const n of nums) {
    heap.push(n);
    if (heap.size() > k) heap.pop(); // evict smallest — it's not top-k
  }
  return heap.peek();
}
```

```mermaid
flowchart LR
    N["stream: 3,2,1,5,6,4<br/>k=2"] --> H["min-heap {5,6}"]
    H --> R["root = 5 = 2nd largest ✓"]
```

**Why min-heap?** We want the k largest; the heap should always contain our current best-k, and the _minimum_ of that set is the boundary — evict it when a bigger number arrives.

---

## Pattern 2 — Top K Frequent

Same bounded-heap idea, but the heap orders by **frequency**, not value.

```javascript
// Top K Frequent — O(n log k)
export function topKFrequentHeap(nums, k) {
  const freq = new Map();
  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);
  const heap = new Heap((a, b) => a.freq - b.freq); // min by freq
  for (const [num, f] of freq) {
    heap.push({ num, freq: f });
    if (heap.size() > k) heap.pop();
  }
  return heap.heap.map((e) => e.num);
}
```

---

## Pattern 3 — Streaming Median (Two Heaps)

The classic "median of a data stream" — maintain the lower half in a **max-heap** and upper half in a **min-heap**, balanced in size.

```javascript
// MedianFinder — O(log n) add, O(1) median
export class MedianFinder {
  constructor() {
    this.lo = new Heap((a, b) => b - a); // max-heap: smaller half
    this.hi = new Heap((a, b) => a - b); // min-heap: larger half
  }
  addNum(num) {
    this.lo.push(num);
    this.hi.push(this.lo.pop()); // move lo's max into hi
    if (this.hi.size() > this.lo.size()) {
      this.lo.push(this.hi.pop()); // rebalance — lo always ≥ hi in size
    }
  }
  findMedian() {
    if (this.lo.size() > this.hi.size()) return this.lo.peek();
    return (this.lo.peek() + this.hi.peek()) / 2;
  }
}
```

```mermaid
flowchart LR
    subgraph Stream ["addNum sequence"]
    direction TB
    A["1"] --> B["2"] --> C["3"] --> D["4"]
    end
    Stream --> E["lo (max-heap): {1,2}<br/>hi (min-heap): {3,4}"]
    E --> F["median = (2+3)/2 = 2.5"]
```

**Invariant:** every element in `lo` ≤ every element in `hi`, and `|lo| = |hi|` or `|lo| = |hi| + 1`. Median is `lo.peek()` (odd count) or average of both roots (even).

---

## Heap vs Sort — The Interview Trade-off

| Approach             | Time         | Space  | When                              |
| -------------------- | ------------ | ------ | --------------------------------- |
| Sort all, take top k | `O(n log n)` | `O(1)` | Simple, n small                   |
| Heap of size k       | `O(n log k)` | `O(k)` | k << n, streaming                 |
| Quickselect (nth)    | `O(n)` avg   | `O(1)` | kth element only, no order needed |

> [!TIP]
> Say: _"I'll keep a min-heap of size k — each insert is `O(log k)` and I never store more than k elements, so space stays bounded even for huge streams."_ That's the senior answer.

## Test Coverage

5 test cases in `tests/dsa/dsa.spec.ts`: min/max heap ordering and pop sequence, kth-largest, top-K frequency, and the full median-stream sequence including negative numbers and even/odd counts.
