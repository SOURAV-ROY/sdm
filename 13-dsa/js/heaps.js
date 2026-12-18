// Heaps & Priority Queues — canonical implementations used across the DSA docs.

/**
 * Binary Heap — generic, comparator-driven.
 * Default is a min-heap. Pass (a,b)=>a-b for min, (a,b)=>b-a for max.
 * O(log n) push/pop, O(1) peek.
 */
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

/** Kth Largest element — maintain a min-heap of size k. O(n log k). */
export function findKthLargest(nums, k) {
  const heap = new Heap((a, b) => a - b); // min-heap
  for (const n of nums) {
    heap.push(n);
    if (heap.size() > k) heap.pop();
  }
  return heap.peek();
}

/**
 * Top K Frequent — min-heap keyed on frequency. O(n log k).
 * @param {number[]} nums
 * @param {number} k
 * @returns {number[]}
 */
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

/**
 * Median of a Stream — two heaps: max-heap for lower half, min-heap for upper.
 * O(log n) per insertion, O(1) median query.
 */
export class MedianFinder {
  constructor() {
    this.lo = new Heap((a, b) => b - a); // max-heap
    this.hi = new Heap((a, b) => a - b); // min-heap
  }
  addNum(num) {
    this.lo.push(num);
    this.hi.push(this.lo.pop()); // move max of lo to hi
    if (this.hi.size() > this.lo.size()) {
      this.lo.push(this.hi.pop()); // rebalance
    }
  }
  findMedian() {
    if (this.lo.size() > this.hi.size()) return this.lo.peek();
    return (this.lo.peek() + this.hi.peek()) / 2;
  }
}
