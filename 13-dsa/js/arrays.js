// Arrays & Strings — canonical implementations used across the DSA docs.
// All functions are pure unless noted; mutation is documented per function.

/**
 * Two Sum — return indices of two numbers that add to target. O(n) time, O(n) space.
 * @param {number[]} nums
 * @param {number} target
 * @returns {number[]} indices [i, j]
 */
export function twoSum(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) return [seen.get(complement), i];
    seen.set(nums[i], i);
  }
  return [];
}

/** Contains Duplicate — O(n) time using a Set. */
export function containsDuplicate(nums) {
  return new Set(nums).size !== nums.length;
}

/**
 * Maximum Subarray (Kadane's algorithm) — returns the max sum.
 * O(n) time, O(1) space. Handles all-negative arrays.
 * @param {number[]} nums
 * @returns {number}
 */
export function maxSubArray(nums) {
  let best = nums[0];
  let current = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    best = Math.max(best, current);
  }
  return best;
}

/**
 * Product of Array Except Self — O(n) time, O(1) extra space (output array aside).
 * Uses prefix products on the left pass and a running suffix product on the right.
 * @param {number[]} nums
 * @returns {number[]}
 */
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

/**
 * Move Zeroes — in-place, stable. O(n) time, O(1) space.
 * @param {number[]} nums mutated in place
 */
export function moveZeros(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) nums[write++] = nums[read];
  }
  while (write < nums.length) nums[write++] = 0;
}

/** Best Time to Buy and Sell Stock — single transaction. O(n). */
export function maxProfit(prices) {
  let minPrice = Infinity;
  let maxGain = 0;
  for (const price of prices) {
    minPrice = Math.min(minPrice, price);
    maxGain = Math.max(maxGain, price - minPrice);
  }
  return maxGain;
}

/**
 * Merge Sorted Array — merge nums2 into nums1 in-place.
 * nums1 has length m+n with m real elements; nums2 has length n.
 * Fill from the back so we never overwrite unread elements. O(m+n).
 */
export function merge(nums1, m, nums2, n) {
  let i = m - 1;
  let j = n - 1;
  let k = m + n - 1;
  while (j >= 0) {
    if (i >= 0 && nums1[i] > nums2[j]) nums1[k--] = nums1[i--];
    else nums1[k--] = nums2[j--];
  }
}

/** Remove Duplicates from Sorted Array — in-place, returns new length. O(n). */
export function removeDuplicates(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[read - 1]) nums[write++] = nums[read];
  }
  return write;
}

/**
 * Sliding Window Maximum — max of every size-k window.
 * Monotonic deque storing indices with decreasing values. O(n) time.
 * @param {number[]} nums
 * @param {number} k
 * @returns {number[]}
 */
export function maxSlidingWindow(nums, k) {
  const deque = []; // indices, values decreasing
  const result = [];
  for (let i = 0; i < nums.length; i++) {
    // Drop indices that slid out of the window
    while (deque.length && deque[0] <= i - k) deque.shift();
    // Drop indices whose values are <= current (they can never be max)
    while (deque.length && nums[deque[deque.length - 1]] <= nums[i])
      deque.pop();
    deque.push(i);
    if (i >= k - 1) result.push(nums[deque[0]]);
  }
  return result;
}

/**
 * Longest Substring Without Repeating Characters — sliding window + Set.
 * Returns the length of the longest valid substring. O(n).
 * @param {string} s
 * @returns {number}
 */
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
