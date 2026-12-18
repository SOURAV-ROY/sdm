---
title: Dynamic Programming
related:
  - dsa/README
  - dsa/arrays-strings
  - dsa/recursion-backtracking
  - dsa/trees
---

# ⚡ Dynamic Programming

<DifficultyBadge level="advanced" />

> DP is recursion + a notebook. If a problem has **optimal substructure** (big answer built from smaller answers) and **overlapping subproblems** (same subproblem solved repeatedly), memoize or tabulate it.

---

## The Two Steps (Say This in Interviews)

```mermaid
flowchart TD
    A["1. Define state<br/>dp[i] = best answer for prefix/suffix i"] --> B["2. Write recurrence<br/>dp[i] = f(dp[...smaller states...])"]
    B --> C["3. Choose order<br/>memoization (top-down) or tabulation (bottom-up)"]
    C --> D["4. Read answer<br/>dp[n] or memo[n]"]
```

|            | Memoization (top-down) | Tabulation (bottom-up)       |
| ---------- | ---------------------- | ---------------------------- |
| Style      | Recursive + cache      | Iterative loop               |
| Computes   | Only needed states     | All states (sometimes waste) |
| Stack risk | Deep recursion         | None                         |
| Best when  | Sparse state space     | Dense / interview-preferred  |

---

## Pattern 1 — Fibonacci Family (1D DP)

```javascript
// Fibonacci — memoized. O(n) time, O(n) space.
export function fib(n) {
  const memo = new Map();
  const solve = (i) => {
    if (i <= 1) return i;
    if (memo.has(i)) return memo.get(i);
    const val = solve(i - 1) + solve(i - 2);
    memo.set(i, val);
    return val;
  };
  return solve(n);
}

// Climb Stairs — same recurrence, O(1) space rolling vars
export function climbStairs(n) {
  let a = 1;
  let b = 1;
  for (let i = 2; i <= n; i++) {
    [a, b] = [b, a + b];
  }
  return b;
}
```

**Interview move:** when you see `dp[i] = dp[i-1] + dp[i-2]`, immediately ask "can I drop the array to two variables?" Space optimization is a classic follow-up.

---

## Pattern 2 — Coin Change (Unbounded Knapsack)

```javascript
// Fewest coins to make `amount`, or -1. O(amount × coins).
export function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0; // base: zero coins make zero
  for (let a = 1; a <= amount; a++) {
    for (const coin of coins) {
      if (coin <= a) dp[a] = Math.min(dp[a], dp[a - coin] + 1);
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}
```

```mermaid
flowchart LR
    dp0["dp[0]=0"] --> dp1["dp[1]=1<br/>(coin 1)"] --> dp2["dp[2]=1<br/>(coin 2)"] --> dp5["dp[5]=1<br/>(coin 5)"] --> dp11["dp[11]=3<br/>(5+5+1)"]
```

---

## Pattern 3 — LIS (Longest Increasing Subsequence)

The `O(n log n)` patience-sorting approach beats the intuitive `O(n²)` DP:

```javascript
// LIS length — O(n log n). tails[i] = smallest tail of an
// increasing subsequence of length i+1.
export function lengthOfLIS(nums) {
  const tails = [];
  for (const n of nums) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < n) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = n;
  }
  return tails.length;
}
```

**Why it works:** `tails` stays sorted, so binary search finds where `n` extends the longest subsequence. Only the _length_ matters — reconstructing the sequence needs parent pointers.

---

## Pattern 4 — House Robber (Adjacent Constraint)

```javascript
// Max sum with no two adjacent. O(n) time, O(1) space.
export function houseRobber(nums) {
  let prev2 = 0;
  let prev1 = 0;
  for (const n of nums) {
    const curr = Math.max(prev1, prev2 + n); // skip or take
    prev2 = prev1;
    prev1 = curr;
  }
  return prev1;
}
```

Recurrence: `dp[i] = max(dp[i-1], dp[i-2] + nums[i])` — "skip house i" vs "rob house i".

---

## Pattern 5 — 0/1 Knapsack (2D DP)

```javascript
// Max value, weight ≤ capacity. Each item: take or skip. O(n×W).
export function knapsack(weights, values, capacity) {
  const n = weights.length;
  const dp = Array.from({ length: n + 1 }, () =>
    new Array(capacity + 1).fill(0)
  );
  for (let i = 1; i <= n; i++) {
    for (let w = 0; w <= capacity; w++) {
      dp[i][w] = dp[i - 1][w]; // skip item i
      if (weights[i - 1] <= w) {
        dp[i][w] = Math.max(
          dp[i][w],
          dp[i - 1][w - weights[i - 1]] + values[i - 1]
        );
      }
    }
  }
  return dp[n][capacity];
}
```

```mermaid
flowchart TD
    subgraph DP ["dp[i][w] = best using first i items, capacity w"]
    direction TB
    S["skip: dp[i-1][w]"] --> M{"max"}
    T["take: dp[i-1][w-wi] + vi"] --> M
    end
```

---

## Pattern 6 — Grid Paths & Edit Distance

```javascript
// Unique Paths — m×n grid, right/down only. O(m×n).
export function uniquePaths(m, n) {
  const dp = Array.from({ length: m }, () => new Array(n).fill(0));
  dp[0].fill(1);
  for (let i = 0; i < m; i++) dp[i][0] = 1;
  for (let i = 1; i < m; i++) {
    for (let j = 1; j < n; j++) {
      dp[i][j] = dp[i - 1][j] + dp[i][j - 1];
    }
  }
  return dp[m - 1][n - 1];
}

// Edit Distance — min insert/delete/replace. O(a·b).
export function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}
```

---

## Pattern 7 — Max Product Subarray (Kadane's variant)

```javascript
// Track BOTH max and min running products — negatives flip signs.
export function maxProduct(nums) {
  let maxProd = nums[0];
  let currMax = nums[0];
  let currMin = nums[0];
  for (let i = 1; i < nums.length; i++) {
    const n = nums[i];
    const prevMax = currMax;
    const prevMin = currMin;
    currMax = Math.max(n, prevMax * n, prevMin * n);
    currMin = Math.min(n, prevMax * n, prevMin * n);
    maxProd = Math.max(maxProd, currMax);
  }
  return maxProd;
}
```

`[-2, -3, -4]` → max is `12` (`-3 × -4`), even though the full product is negative. That's why you must track `currMin`.

---

## DP Decision Tree

```mermaid
flowchart TD
    A["Problem smells like DP?"] --> B{"Optimal substructure?<br/>(answer from smaller answers)"}
    B -->|no| C["greedy / other"]
    B -->|yes| D{"Overlapping subproblems?<br/>(same state recomputed?)"}
    D -->|no| E["plain recursion / divide & conquer"]
    D -->|yes| F{"1D sequence?"}
    F -->|yes| G["dp[i] — fib, robber, LIS"]
    F -->|no| H{"2D grid / two strings?"}
    H -->|yes| I["dp[i][j] — paths, edit distance, LCS"]
    H -->|no| J{"items + capacity?"}
    J -->|yes| K["knapsack family"]
    J -->|no| L["state = index + flags/choices"]
```

## Test Coverage

8 test cases in `tests/dsa/dsa.spec.ts`: fib/climbStairs (including `fib(20)`), coin change (including impossible amount and large case), LIS (strictly increasing, duplicates), house robber, knapsack, unique paths, edit distance, and max product with negatives.
