// Recursion & Backtracking — canonical implementations used across the DSA docs.

/**
 * Subsets — all 2^n subsets of nums. O(n * 2^n) output size.
 * @param {number[]} nums
 * @returns {number[][]}
 */
export function subsets(nums) {
  const result = [];
  const walk = (start, path) => {
    result.push([...path]);
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);
      walk(i + 1, path);
      path.pop();
    }
  };
  walk(0, []);
  return result;
}

/**
 * Permutations — all n! orderings. O(n * n!).
 * @param {number[]} nums distinct elements
 * @returns {number[][]}
 */
export function permute(nums) {
  const result = [];
  const walk = (path, remaining) => {
    if (remaining.length === 0) {
      result.push([...path]);
      return;
    }
    for (let i = 0; i < remaining.length; i++) {
      path.push(remaining[i]);
      walk(path, [...remaining.slice(0, i), ...remaining.slice(i + 1)]);
      path.pop();
    }
  };
  walk([], nums);
  return result;
}

/**
 * Combination Sum — all unique combos where elements sum to target.
 * candidates may contain duplicates; results are unique sets.
 * @param {number[]} candidates
 * @param {number} target
 * @returns {number[][]}
 */
export function combinationSum(candidates, target) {
  const sorted = [...candidates].sort((a, b) => a - b);
  const result = [];
  const walk = (start, path, remaining) => {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < sorted.length; i++) {
      if (sorted[i] > remaining) break; // sorted → prune
      path.push(sorted[i]);
      walk(i, path, remaining - sorted[i]); // i, not i+1: reuse allowed
      path.pop();
    }
  };
  walk(0, [], target);
  return result;
}

/**
 * Generate Parentheses — all valid n pairs of parentheses. O(4^n / sqrt(n)).
 * @param {number} n
 * @returns {string[]}
 */
export function generateParenthesis(n) {
  const result = [];
  const walk = (open, close, path) => {
    if (path.length === 2 * n) {
      result.push(path);
      return;
    }
    if (open < n) walk(open + 1, close, path + "(");
    if (close < open) walk(open, close + 1, path + ")");
  };
  walk(0, 0, "");
  return result;
}

/**
 * Letter Combinations of a Phone Number — map digits to letters,
 * backtrack over the cartesian product. O(4^n) worst case.
 * @param {string} digits e.g. "23"
 * @returns {string[]}
 */
export function letterCombinations(digits) {
  if (!digits.length) return [];
  const map = [
    "",
    "",
    "abc",
    "def",
    "ghi",
    "jkl",
    "mno",
    "pqrs",
    "tuv",
    "wxyz",
  ];
  const result = [];
  const walk = (i, path) => {
    if (i === digits.length) {
      result.push(path);
      return;
    }
    for (const ch of map[Number(digits[i])]) {
      walk(i + 1, path + ch);
    }
  };
  walk(0, "");
  return result;
}

/**
 * Palindrome Partitioning — split s so every substring is a palindrome.
 * @param {string} s
 * @returns {string[][]}
 */
export function partition(s) {
  const result = [];
  const isPal = (str) => str === [...str].reverse().join("");
  const walk = (start, path) => {
    if (start === s.length) {
      result.push([...path]);
      return;
    }
    for (let end = start + 1; end <= s.length; end++) {
      const sub = s.slice(start, end);
      if (isPal(sub)) {
        path.push(sub);
        walk(end, path);
        path.pop();
      }
    }
  };
  walk(0, []);
  return result;
}
