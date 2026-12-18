---
title: Sorting & Searching
related:
  - dsa/README
  - dsa/arrays-strings
  - dsa/heaps
  - dsa/dynamic-programming
---

# 🔍 Sorting & Searching

<DifficultyBadge level="intermediate" />

> Sorting is `O(n log n)` — the floor for comparison-based ordering. Searching a **sorted** array drops to `O(log n)` with binary search. Many "hard" problems are secretly "sort first, then two-pointer."

---

## Sorting Algorithms — The Big Four

| Algorithm | Best         | Average      | Worst        | Space      | Stable | Use when…                          |
| --------- | ------------ | ------------ | ------------ | ---------- | ------ | ---------------------------------- |
| Bubble    | `O(n)`       | `O(n²)`      | `O(n²)`      | `O(1)`     | ✅     | teaching only                      |
| Insertion | `O(n)`       | `O(n²)`      | `O(n²)`      | `O(1)`     | ✅     | nearly-sorted, tiny arrays         |
| Quick     | `O(n log n)` | `O(n log n)` | `O(n²)`      | `O(log n)` | ❌     | general-purpose, in-place          |
| Merge     | `O(n log n)` | `O(n log n)` | `O(n log n)` | `O(n)`     | ✅     | guaranteed, linked lists, external |

```mermaid
flowchart LR
    A["unsorted"] --> B{"choose"}
    B -->|"in-place, avg fast"| C["quickSort"]
    B -->|"guaranteed n log n"| D["mergeSort"]
    B -->|"nearly sorted / small"| E["insertionSort"]
    B -->|"teach only"| F["bubbleSort"]
```

### Quick Sort — partition around pivot

```javascript
// Quick Sort — average O(n log n), worst O(n²). Lomuto partition.
export function quickSort(arr) {
  const a = [...arr];
  const partition = (lo, hi) => {
    const pivot = a[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      if (a[j] <= pivot) {
        [a[i], a[j]] = [a[j], a[i]];
        i++;
      }
    }
    [a[i], a[hi]] = [a[hi], a[i]];
    return i;
  };
  const sort = (lo, hi) => {
    if (lo >= hi) return;
    const p = partition(lo, hi);
    sort(lo, p - 1);
    sort(p + 1, hi);
  };
  sort(0, a.length - 1);
  return a;
}
```

```mermaid
graph TD
    A["[5,2,9,1]"] --> B["pivot=1 → [1 | 5,2,9]"]
    B --> C["pivot=9 → [2,5 | 9]"]
    C --> D["sorted: 1,2,5,9"]
```

### Merge Sort — guaranteed `n log n`

```javascript
// Merge Sort — O(n log n) always, stable, O(n) extra space.
export function mergeSort(arr) {
  if (arr.length <= 1) return [...arr];
  const mid = arr.length >> 1;
  const left = mergeSort(arr.slice(0, mid));
  const right = mergeSort(arr.slice(mid));
  const merged = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) merged.push(left[i++]);
    else merged.push(right[j++]);
  }
  return [...merged, ...left.slice(i), ...right.slice(j)];
}
```

**When to choose merge over quick:** linked lists (no random access), guaranteed worst case, stability required, external sorting.

---

## Binary Search — Beyond the Basics

The template everyone knows:

```javascript
// Classic binary search — O(log n)
export function binarySearch(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}
```

### Variant 1 — Lower Bound (first ≥ target)

```javascript
// Search Insert Position — first index where target fits sorted
export function searchInsert(nums, target) {
  let lo = 0;
  let hi = nums.length; // exclusive bound — different invariant!
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
```

Note `lo < hi` (not `<=`) and `hi = nums.length` — this finds insertion point without ever checking equality.

### Variant 2 — Rotated Sorted Array

```javascript
// Search in Rotated Sorted Array — O(log n)
// One half is always sorted; figure out which, then which side target is on.
export function searchRotated(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[lo] <= nums[mid]) {
      // left half sorted
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      // right half sorted
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}
```

### Variant 3 — Find Peak Element

```javascript
// Any peak (greater than neighbors). O(log n) — compare mid with mid+1.
export function findPeakElement(nums) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] < nums[mid + 1])
      lo = mid + 1; // uphill → peak is right
    else hi = mid; // downhill → peak is left/mid
  }
  return lo;
}
```

---

## Binary Search on the Answer

When the search space is a **range of possible answers** rather than indices, binary-search the answer and check feasibility.

```javascript
// Example: split array largest sum — find min capacity so no subarray sum > cap
function canSplit(nums, cap, k) {
  let splits = 1;
  let sum = 0;
  for (const n of nums) {
    if (sum + n > cap) {
      splits++;
      sum = n;
    } else sum += n;
  }
  return splits <= k;
}
function splitArray(nums, k) {
  let lo = Math.max(...nums); // can't be smaller than biggest element
  let hi = nums.reduce((a, b) => a + b, 0); // never need more than total
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (canSplit(nums, mid, k)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
```

```mermaid
flowchart LR
    A["lo = max(nums)"] --> B{"mid feasible?<br/>canSplit"}
    B -->|yes| C["hi = mid — try smaller"]
    B -->|no| D["lo = mid + 1 — need bigger"]
    C --> E["lo == hi = answer"]
    D --> E
```

---

## Sort-Then-Two-Pointer — The Power Combo

Many problems become trivial after sorting:

```javascript
// 3Sum pattern (simplified): sort, fix one element, two-pointer the rest
function threeSum(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length - 2; i++) {
    if (i > 0 && sorted[i] === sorted[i - 1]) continue; // skip dup
    let lo = i + 1;
    let hi = sorted.length - 1;
    while (lo < hi) {
      const sum = sorted[i] + sorted[lo] + sorted[hi];
      if (sum === 0) {
        result.push([sorted[i], sorted[lo], sorted[hi]]);
        lo++;
        hi--;
        while (lo < hi && sorted[lo] === sorted[lo - 1]) lo++;
        while (lo < hi && sorted[hi] === sorted[hi + 1]) hi--;
      } else if (sum < 0) lo++;
      else hi--;
    }
  }
  return result;
}
```

```javascript
// K Closest Points — sort by squared distance (skip sqrt)
export function kClosest(points, k) {
  return [...points]
    .sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]))
    .slice(0, k);
}
```

---

## Interview Signals

| You hear…                         | Technique                |
| --------------------------------- | ------------------------ |
| "sorted array", "O(log n)"        | binary search            |
| "find the minimum/maximum X"      | binary search on answer  |
| "rotated", "shifted"              | modified binary search   |
| "peak", "mountain"                | compare neighbors        |
| "pair with sum", "two sum sorted" | opposite two pointers    |
| "3Sum", "triplets"                | sort + fix + two-pointer |
| "merge intervals"                 | sort by start, sweep     |

> [!TIP]
> For sorting questions, always state the complexity trade-off: _"QuickSort is `O(n log n)` average but `O(n²)` worst on sorted input with a bad pivot — MergeSort guarantees `n log n` at `O(n)` space."_ Naming the failure mode shows depth.

## Test Coverage

6 test cases in `tests/dsa/dsa.spec.ts`: binary search hit/miss, insertion position (middle/end), rotated array (found/not-found/single), peak element validity, all four sort implementations on the same input (plus non-mutation check), and k-closest by squared distance.
