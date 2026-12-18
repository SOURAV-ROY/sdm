// Dynamic Programming — canonical implementations used across the DSA docs.

/**
 * Fibonacci — memoized recursion. O(n) time, O(n) space.
 * @param {number} n
 * @returns {number}
 */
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

/** Climb Stairs — fibonacci in disguise. O(n) time, O(1) space. */
export function climbStairs(n) {
  let a = 1;
  let b = 1;
  for (let i = 2; i <= n; i++) {
    [a, b] = [b, a + b];
  }
  return b;
}

/**
 * Coin Change — fewest coins to make amount, or -1.
 * Bottom-up DP over amounts 0..amount. O(amount * coins).
 * @param {number[]} coins
 * @param {number} amount
 * @returns {number}
 */
export function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const coin of coins) {
      if (coin <= a) dp[a] = Math.min(dp[a], dp[a - coin] + 1);
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}

/**
 * Longest Increasing Subsequence — patience sorting O(n log n),
 * or O(n^2) DP. We use the O(n log n) tails-array approach.
 * @param {number[]} nums
 * @returns {number} length of LIS
 */
export function lengthOfLIS(nums) {
  const tails = []; // smallest tail of all increasing subseq of length i+1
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

/**
 * House Robber — max sum with no two adjacent houses. O(n) time, O(1) space.
 * @param {number[]} nums
 * @returns {number}
 */
export function houseRobber(nums) {
  let prev2 = 0;
  let prev1 = 0;
  for (const n of nums) {
    const curr = Math.max(prev1, prev2 + n);
    prev2 = prev1;
    prev1 = curr;
  }
  return prev1;
}

/**
 * 0/1 Knapsack — max value with weight capacity.
 * 2D DP: dp[i][w] = best using first i items with capacity w. O(n*w).
 * @param {number[]} weights
 * @param {number[]} values
 * @param {number} capacity
 * @returns {number}
 */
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

/**
 * Unique Paths — paths from top-left to bottom-right in m×n grid
 * moving only right/down. O(m*n) time/space; closed form is C(m+n-2, m-1).
 * @param {number} m rows
 * @param {number} n cols
 * @returns {number}
 */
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

/**
 * Edit Distance (Levenshtein) — min insert/delete/replace to turn a into b.
 * O(a.length * b.length) time and space.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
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

/**
 * Maximum Product Subarray — like Kadane's but tracks both max and min
 * because a negative × negative can become the max. O(n).
 * @param {number[]} nums
 * @returns {number}
 */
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
