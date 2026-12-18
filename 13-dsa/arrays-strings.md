---
title: Arrays & Strings
related:
  - dsa/README
  - dsa/hashing
  - dsa/sorting-searching
  - dsa/stacks-queues
---

# 📋 Arrays & Strings

<DifficultyBadge level="beginner" />

> The highest-frequency interview category. Most array problems reduce to **one of five patterns** — learn the patterns, not the problems.

---

## The 5 Core Patterns

```mermaid
mindmap
  root((Array Problems))
    Two Pointers
      Opposite ends
      Same direction / fast-slow
      Sorted input hint
    Sliding Window
      Fixed size k
      Variable size with condition
    Prefix / Suffix
      Product except self
      Range sums
    Kadane's
      Max subarray sum
    In-place Two Pass
      Move zeros
      Remove duplicates
```

### Pattern 1 — Two Pointers

Two indices moving through the array. Works when input is **sorted** or when you can partition in place.

| Variant        | When                                    | Example                   |
| -------------- | --------------------------------------- | ------------------------- |
| Opposite ends  | Sorted array, pair sum, palindrome      | `twoSum` (sorted variant) |
| Same direction | Fast pointer scans, slow pointer writes | `removeDuplicates`        |
| Fast/slow      | Cycle detection                         | linked list Floyd's       |

```javascript
// Two Sum — hash map version (works on UNSORTED input)
export function twoSum(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) return [seen.get(complement), i];
    seen.set(nums[i], i);
  }
  return [];
}
```

**Complexity:** `O(n)` time, `O(n)` space. Sorted-input variant: `O(n)` time, `O(1)` space with opposite pointers.

---

### Pattern 2 — Sliding Window

A window `[left, right]` that expands and contracts. Use when the problem asks about **contiguous** subarrays/substrings.

```mermaid
flowchart LR
    L[left pointer] --- W["window [left..right]"] --- R[right pointer]
    W -->|expand right| W2["grow while valid"]
    W2 -->|shrink left| W3["contract when invalid"]
```

```javascript
// Longest Substring Without Repeating Characters — O(n)
export function lengthOfLongestSubstring(s) {
  const window = new Set();
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    while (window.has(s[right])) {
      window.delete(s[left]);
      left++;
    }
    window.add(s[right]);
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

**Interview tell:** "contiguous", "substring", "subarray with property X" → sliding window. Fixed-size window (`maxSlidingWindow`) uses a monotonic deque instead.

---

### Pattern 3 — Prefix / Suffix Products

Compute "everything except self" by sweeping left-to-right storing prefix products, then right-to-left multiplying by suffix products.

```javascript
// Product of Array Except Self — O(n) time, O(1) extra space
export function productExceptSelf(nums) {
  const result = new Array(nums.length).fill(1);
  let prefix = 1;
  for (let i = 0; i < nums.length; i++) {
    result[i] = prefix;
    prefix *= nums[i];
  }
  let suffix = 1;
  for (let i = nums.length - 1; i >= 0; i--) {
    result[i] *= suffix;
    suffix *= nums[i];
  }
  return result;
}
```

**Why it works:** `result[i]` = (product of everything left of i) × (product of everything right of i). The trick interviewers probe: _no division allowed_, so you can't just divide total product.

---

### Pattern 4 — Kadane's Algorithm (Max Subarray)

Track the best sum ending _at_ each position. If the running sum goes negative, restart from the current element.

```javascript
// Maximum Subarray — O(n) time, O(1) space
export function maxSubArray(nums) {
  let best = nums[0];
  let current = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]); // extend or restart
    best = Math.max(best, current);
  }
  return best;
}
```

**Trace** `[-2, 1, -3, 4, -1, 2, 1, -5, 4]`:

```mermaid
flowchart LR
    A[-2] --> B["cur: max(1, -1)=1"] --> C["cur: max(-3,-2)=-2"] --> D["cur: max(4,2)=4"] --> E["cur: max(-1,3)=3"] --> F["cur: max(2,5)=5"] --> G["cur: max(1,6)=6"] --> H["cur: max(-5,1)=-5"] --> I["cur: max(4,-1)=4"]
    style G fill:#4ade80
```

Best = **6** (`[4, -1, 2, 1]`). Variant: **Maximum Product Subarray** tracks both max _and_ min because `negative × negative = positive` (see [dynamic-programming](./dynamic-programming.md)).

---

### Pattern 5 — In-Place Two Pass

When mutation is allowed and space must be `O(1)`, use a read/write pointer pair.

```javascript
// Move Zeroes — stable partition, O(n) time, O(1) space
export function moveZeros(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) nums[write++] = nums[read];
  }
  while (write < nums.length) nums[write++] = 0;
}

// Remove Duplicates (sorted) — returns new length
export function removeDuplicates(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[read - 1]) nums[write++] = nums[read];
  }
  return write;
}
```

---

## Bonus Pattern — Monotonic Deque (Sliding Window Max)

For **fixed-size** windows needing the max/min, a plain window scan is `O(n·k)`. A monotonic deque of _indices with decreasing values_ gives `O(n)`.

```javascript
// Sliding Window Maximum — O(n) time, O(k) space
export function maxSlidingWindow(nums, k) {
  const deque = []; // indices, values decreasing
  const result = [];
  for (let i = 0; i < nums.length; i++) {
    while (deque.length && deque[0] <= i - k) deque.shift(); // out of window
    while (deque.length && nums[deque[deque.length - 1]] <= nums[i])
      deque.pop();
    deque.push(i);
    if (i >= k - 1) result.push(nums[deque[0]]);
  }
  return result;
}
```

**Mental model:** the deque front is always the max of the current window; everything behind it is smaller and expires sooner.

---

## More Canonical Implementations

```javascript
// Best Time to Buy and Sell Stock — one transaction, O(n)
export function maxProfit(prices) {
  let minPrice = Infinity;
  let maxGain = 0;
  for (const price of prices) {
    minPrice = Math.min(minPrice, price);
    maxGain = Math.max(maxGain, price - minPrice);
  }
  return maxGain;
}

// Merge Sorted Array — fill from the back, O(m+n)
export function merge(nums1, m, nums2, n) {
  let i = m - 1;
  let j = n - 1;
  let k = m + n - 1;
  while (j >= 0) {
    if (i >= 0 && nums1[i] > nums2[j]) nums1[k--] = nums1[i--];
    else nums1[k--] = nums2[j--];
  }
}
```

---

## Interview Checklist

- [ ] Did I ask about input size and constraints?
- [ ] Is the input sorted? → two pointers or binary search.
- [ ] Is it about contiguous ranges? → sliding window.
- [ ] Do I need "everything except index i"? → prefix/suffix.
- [ ] Can I mutate the input? → in-place two pointers, `O(1)` space.
- [ ] Am I allowed extra space? → hash map for O(n) lookups.

> [!WARNING]
> The #1 mistake: jumping to nested loops (`O(n²)`) when a hash map gives `O(n)`. Always state the brute force first, then optimize — interviewers love hearing the progression.

## Test Coverage

All functions above are verified in `tests/dsa/dsa.spec.ts` — 11 test cases covering normal inputs, edge cases (empty arrays, all negatives, duplicates), and in-place mutation semantics.
