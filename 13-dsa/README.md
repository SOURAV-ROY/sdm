---
title: DSA for Interviews
related:
  - dsa/arrays-strings
  - dsa/hashing
  - dsa/linked-lists
  - dsa/stacks-queues
  - dsa/trees
---

# 🧮 Level 13 — DSA for Remote Job Interviews

<DifficultyBadge level="beginner" />

> **Crack your remote DSA interview with a structured path.** Every topic below ships with diagrams, JavaScript implementations you can run, and a Vitest suite that proves each algorithm works — `tests/dsa/dsa.spec.ts` (69 cases, all passing).

---

## Why DSA Still Matters for Remote Roles

Remote interviews strip away the whiteboard theater — interviewers care about **correctness under pressure**, **complexity reasoning**, and **clean communication**. DSA rounds test exactly that:

- Can you translate a fuzzy problem into a data structure?
- Can you defend your time/space trade-offs out loud?
- Can you write bug-free code without an IDE autocomplete crutch?

---

## The 10-Topic Interview Path

Follow the modules **in order** — each builds vocabulary the next assumes.

| #   | Topic                  | File                                                  | Interview Weight | Core Patterns                                           |
| --- | ---------------------- | ----------------------------------------------------- | ---------------- | ------------------------------------------------------- |
| 1   | Arrays & Strings       | [arrays-strings](./arrays-strings.md)                 | ⭐⭐⭐⭐⭐       | Two pointers, sliding window, Kadane's, prefix products |
| 2   | Hashing                | [hashing](./hashing.md)                               | ⭐⭐⭐⭐⭐       | Frequency maps, grouping keys, anagrams                 |
| 3   | Linked Lists           | [linked-lists](./linked-lists.md)                     | ⭐⭐⭐⭐         | Floyd's cycle, fast/slow pointers, reversal             |
| 4   | Stacks & Queues        | [stacks-queues](./stacks-queues.md)                   | ⭐⭐⭐⭐         | Monotonic stack, matching, amortized queues             |
| 5   | Trees & BSTs           | [trees](./trees.md)                                   | ⭐⭐⭐⭐⭐       | Traversals, BST bounds, divide & conquer                |
| 6   | Heaps                  | [heaps](./heaps.md)                                   | ⭐⭐⭐           | Kth largest, top-K, streaming median                    |
| 7   | Graphs                 | [graphs](./graphs.md)                                 | ⭐⭐⭐⭐⭐       | BFS/DFS, topo sort, Dijkstra, union-find                |
| 8   | Dynamic Programming    | [dynamic-programming](./dynamic-programming.md)       | ⭐⭐⭐⭐⭐       | Memoization vs tabulation, knapsack family              |
| 9   | Recursion/Backtracking | [recursion-backtracking](./recursion-backtracking.md) | ⭐⭐⭐⭐         | Subsets, permutations, pruning                          |
| 10  | Sorting & Searching    | [sorting-searching](./sorting-searching.md)           | ⭐⭐⭐⭐         | Binary search variants, quick/merge sort                |

---

## How to Use This Module

1. **Read** the topic page — diagrams first, then the "patterns" section.
2. **Run the code** — every `javascript` block is copied verbatim from `13-dsa/js/`. Import them in Node or paste into a scratch file.
3. **Break it** — the test suite at `tests/dsa/dsa.spec.ts` shows expected inputs/outputs for every function. Add your own edge cases.
4. **Say it out loud** — remote interviews are verbal. Practice narrating: "I'm using a hash map because lookup is O(1)…"

```bash
# Run the DSA test suite
npx vitest run tests/dsa/dsa.spec.ts
```

---

## Complexity Cheat Sheet

```mermaid
graph TD
    A["Problem Input Size n"] --> B{"n range?"}
    B -->|"n ≤ 20"| C["Brute force / backtracking OK — 2^n"]
    B -->|"n ≤ ~10^3"| D["O(n²) acceptable"]
    B -->|"n ≤ ~10^5"| E["Need O(n) or O(n log n)"]
    B -->|"n > 10^6"| F["Streaming / O(log n) per op — heaps, balanced trees"]
```

| Notation     | Name         | Feels like                | Example                  |
| ------------ | ------------ | ------------------------- | ------------------------ |
| `O(1)`       | Constant     | HashMap get/set           | `map.get(key)`           |
| `O(log n)`   | Logarithmic  | Binary search, heap ops   | `binarySearch`           |
| `O(n)`       | Linear       | Single pass, two pointers | `twoSum`, `maxSubArray`  |
| `O(n log n)` | Linearithmic | Sorting-based solutions   | `quickSort`, `mergeSort` |
| `O(n²)`      | Quadratic    | Nested loops over pairs   | naive all-pairs          |
| `O(2^n)`     | Exponential  | Subsets, recursion trees  | `subsets`, `permute`     |
| `O(n!)`      | Factorial    | All permutations          | `permute` output size    |

> [!TIP]
> Interviewers probe complexity verbally. Memorize this table — then practice saying _"this is O(n) because we visit each element once"_ until it's automatic.

---

## The Universal DSA Interview Framework

```mermaid
flowchart LR
    A[1. Clarify<br/>constraints, edge cases] --> B[2. Examples<br/>walk through input→output]
    B --> C[3. Approach<br/>name the pattern, state complexity]
    C --> D[4. Code<br/>narrate while typing]
    D --> E[5. Test<br/>dry-run on examples, edge cases]
    E --> F[6. Optimize<br/>only if asked or obvious win]
```

**Golden rules:**

- Always ask about input size — it dictates which complexity is acceptable.
- State your approach _before_ coding. Interviewers grade communication.
- After coding, trace one example by hand and check edge cases: empty input, single element, duplicates, negatives.
- If stuck >10 min, say so and propose a brute-force fallback, then optimize.

---

## Running the Code Yourself

All implementations live in `13-dsa/js/` as ES modules. Quick sanity check in Node:

```javascript
import { twoSum, maxSubArray } from "./13-dsa/js/arrays.js";

console.log(twoSum([2, 7, 11, 15], 9)); // [0, 1]
console.log(maxSubArray([-2, 1, -3, 4, -1, 2, 1, -5, 4])); // 6
```

Or let the test suite verify everything for you:

```bash
npx vitest run tests/dsa/dsa.spec.ts   # 69 tests, all passing
```

---

## Recommended 2-Week Sprint

| Days  | Focus                                                    |
| ----- | -------------------------------------------------------- |
| 1–2   | Arrays & Strings + Hashing (the highest-frequency pair)  |
| 3–4   | Linked Lists + Stacks & Queues                           |
| 5–6   | Trees & BSTs                                             |
| 7     | Heaps + Sorting & Searching                              |
| 8–9   | Graphs (BFS/DFS/topo) + Recursion/Backtracking           |
| 10    | Dynamic Programming (hardest — needs reps)               |
| 11–12 | Mixed timed practice: 1 problem per topic, narrate aloud |

Good luck — now go break some arrays. 💪
