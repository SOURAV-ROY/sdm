// Hashing — canonical implementations used across the DSA docs.

/**
 * Group Anagrams — group strings that are anagrams of each other.
 * Key trick: sort each string, or count character frequencies as the key.
 * O(n * k log k) where k = max string length.
 * @param {string[]} strs
 * @returns {string[][]}
 */
export function groupAnagrams(strs) {
  const map = new Map();
  for (const s of strs) {
    const key = s.split("").sort().join("");
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }
  return [...map.values()];
}

/**
 * Top K Frequent Elements — O(n log k) using a min-heap of size k,
 * or O(n log n) by sorting frequency entries.
 * @param {number[]} nums
 * @param {number} k
 * @returns {number[]}
 */
export function topKFrequent(nums, k) {
  const freq = new Map();
  for (const n of nums) freq.set(n, (freq.get(n) ?? 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([num]) => num);
}

/**
 * Longest Consecutive Sequence — O(n) time, O(n) space.
 * Only start counting from numbers that have no predecessor (n-1 missing),
 * so each sequence is walked exactly once.
 * @param {number[]} nums
 * @returns {number}
 */
export function longestConsecutive(nums) {
  const set = new Set(nums);
  let best = 0;
  for (const n of set) {
    if (set.has(n - 1)) continue; // not a sequence start
    let length = 1;
    while (set.has(n + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}

/** Is Anagram — O(n) time, O(1) space for fixed alphabet (or O(k) for Map). */
export function isAnagram(s, t) {
  if (s.length !== t.length) return false;
  const count = new Array(26).fill(0);
  for (let i = 0; i < s.length; i++) {
    count[s.charCodeAt(i) - 97]++;
    count[t.charCodeAt(i) - 97]--;
  }
  return count.every((c) => c === 0);
}

/**
 * Valid Sudoku — validate a 9x9 board in O(1) (fixed size).
 * @param {string[][]} board 9x9 grid of "1"-"9" or "."
 * @returns {boolean}
 */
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

/**
 * First Unique Character — index of first non-repeating char, or -1.
 * @param {string} s
 * @returns {number}
 */
export function firstUniqChar(s) {
  const freq = new Map();
  for (const ch of s) freq.set(ch, (freq.get(ch) ?? 0) + 1);
  for (let i = 0; i < s.length; i++) {
    if (freq.get(s[i]) === 1) return i;
  }
  return -1;
}
