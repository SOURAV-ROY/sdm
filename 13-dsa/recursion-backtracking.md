---
title: Recursion & Backtracking
related:
  - dsa/README
  - dsa/trees
  - dsa/dynamic-programming
  - dsa/hashing
---

# 🔀 Recursion & Backtracking

<DifficultyBadge level="intermediate" />

> Backtracking = DFS through a **decision tree**: make a choice, recurse, undo the choice. The "undo" (`path.pop()`) is what separates backtracking from plain recursion.

---

## The Universal Template

```javascript
function backtrack(state, choices, path, result) {
  if (isSolution(state)) {
    result.push([...path]); // snapshot — path mutates!
    return;
  }
  for (const choice of choices) {
    if (!isValid(choice)) continue; // pruning
    path.push(choice); // choose
    backtrack(nextState, choices, path, result);
    path.pop(); // un-choose — CRITICAL
  }
}
```

```mermaid
graph TD
    A["choose"] --> B["recurse"] --> C{"dead end?"}
    C -->|yes| D["backtrack: pop"]
    C -->|no| E["next choice"]
    D --> E
```

**Complexity intuition:** if each level branches `b` ways and goes `d` deep, the tree has `O(b^d)` nodes. Pruning shrinks `b`.

---

## Pattern 1 — Subsets & Combinations

### All Subsets — `2^n` outputs

```javascript
// Subsets — every subset of nums. O(n·2^n) output.
export function subsets(nums) {
  const result = [];
  const walk = (start, path) => {
    result.push([...path]); // record EVERY node in the tree
    for (let i = start; i < nums.length; i++) {
      path.push(nums[i]);
      walk(i + 1, path); // i+1: each element used at most once
      path.pop();
    }
  };
  walk(0, []);
  return result;
}
```

`[1,2,3]` → `[[], [1], [1,2], [1,2,3], [1,3], [2], [2,3], [3]]` — 8 subsets for 3 elements.

### Combination Sum — reuse allowed, prune on sorted input

```javascript
// Unique combos summing to target. Elements may repeat in output.
export function combinationSum(candidates, target) {
  const sorted = [...candidates].sort((a, b) => a - b); // enables pruning
  const result = [];
  const walk = (start, path, remaining) => {
    if (remaining === 0) {
      result.push([...path]);
      return;
    }
    for (let i = start; i < sorted.length; i++) {
      if (sorted[i] > remaining) break; // sorted → everything after is worse
      path.push(sorted[i]);
      walk(i, path, remaining - sorted[i]); // i, NOT i+1: reuse allowed
      path.pop();
    }
  };
  walk(0, [], target);
  return result;
}
```

**The `i` vs `i+1` distinction is THE classic interview probe:**

| Call             | Meaning                        |
| ---------------- | ------------------------------ |
| `walk(i + 1, …)` | element used once (subsets)    |
| `walk(i, …)`     | element reusable (coin change) |

---

## Pattern 2 — Permutations — `n!` outputs

```javascript
// All permutations of distinct elements. O(n·n!).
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
```

For `n` elements: `n × (n-1) × … × 1 = n!` leaf paths. With duplicates, add a `used[]` boolean array or sort-and-skip to avoid duplicate outputs.

---

## Pattern 3 — Constraint Satisfaction (Generate Parentheses)

Track counts: can't close more than opened, can't open more than `n`.

```javascript
// All valid n-pair parentheses. O(4^n/√n) Catalan-many outputs.
export function generateParenthesis(n) {
  const result = [];
  const walk = (open, close, path) => {
    if (path.length === 2 * n) {
      result.push(path);
      return;
    }
    if (open < n) walk(open + 1, close, path + "("); // can always open
    if (close < open) walk(open, close + 1, path + ")"); // only close if balanced
  };
  walk(0, 0, "");
  return result;
}
```

`n=3` → `((()))`, `(()())`, `(())()`, `()(())`, `()()()` — exactly the Catalan number `C₃ = 5`.

---

## Pattern 4 — Cartesian Product (Letter Combinations)

```javascript
// Phone keypad: digit → letters, all combos. O(4^n) worst.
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
```

---

## Pattern 5 — Palindrome Partitioning

```javascript
// Split s into substrings that are ALL palindromes.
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
```

`"aab"` → `[["a","a","b"], ["aa","b"]]`. Optimization: expand around center for the palindrome check (`O(1)` amortized) instead of re-checking each substring.

---

## Pruning Cheat Sheet

| Prune when…                      | Saves                                            |
| -------------------------------- | ------------------------------------------------ |
| `sorted[i] > remaining`          | skip rest of loop (sorted)                       |
| `open > close`                   | invalid paren state                              |
| `path.length > target`           | subset too big                                   |
| duplicate candidates adjacent    | `if (i > start && nums[i]===nums[i-1]) continue` |
| remaining sum can't reach target | bound & bound                                    |

## Interview Signals

| You hear…                          | Backtracking shape           |
| ---------------------------------- | ---------------------------- |
| "all subsets / combinations"       | choose/skip binary recursion |
| "all permutations"                 | swap-based or remaining-list |
| "valid arrangements / parentheses" | constraint counters          |
| "partition into valid pieces"      | try each split point         |
| "N-queens, sudoku"                 | constraint propagation       |

> [!WARNING]
> Two classic bugs: (1) forgetting `path.pop()` → paths accumulate garbage; (2) pushing `path` directly instead of `[...path]` → all results alias the same array. Both are silent killers — the test suite catches them.

## Test Coverage

6 test cases in `tests/dsa/dsa.spec.ts`: subset count + membership, permutation count, combination sum with reuse + pruning, all 5 Catalan parenthesis strings for n=3, letter combos (9 for "23"), and palindrome partitioning.
