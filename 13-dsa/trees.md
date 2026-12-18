---
title: Trees & BSTs
related:
  - dsa/README
  - dsa/hashing
  - dsa/graphs
  - dsa/recursion-backtracking
---

# 🌳 Trees & Binary Search Trees

<DifficultyBadge level="intermediate" />

> Trees are recursion made visible. Almost every tree problem reduces to: **pick a traversal order**, **pass bounds down**, or **combine results from children** (post-order).

---

## Anatomy

```mermaid
graph TD
    A["4"] --> B["2"]
    A --> C["7"]
    B --> D["1"]
    B --> E["3"]
    C --> F["6"]
```

```javascript
export class TreeNode {
  /** @param {number} val @param {TreeNode|null} [left] @param {TreeNode|null} [right] */
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}
```

---

## The 4 Traversals — Know Them Cold

| Order                    | Sequence             | Use when…                                   |
| ------------------------ | -------------------- | ------------------------------------------- |
| **Inorder** (L,Root,R)   | sorted order for BST | BST validation, kth smallest, sorted output |
| **Preorder** (Root,L,R)  | root first           | serialize tree, prefix expressions          |
| **Postorder** (L,R,Root) | children first       | height/diameter, delete tree, expressions   |
| **Level-order** (BFS)    | row by row           | level-by-level problems, serialization      |

```javascript
// Inorder — Left → Root → Right
export function inorder(root) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    walk(node.left);
    out.push(node.val);
    walk(node.right);
  };
  walk(root);
  return out;
}

// Level-order — BFS with a queue
export function levelOrder(root) {
  if (!root) return [];
  const levels = [];
  let queue = [root];
  while (queue.length) {
    const level = [];
    const next = [];
    for (const node of queue) {
      level.push(node.val);
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    levels.push(level);
    queue = next;
  }
  return levels;
}
```

```mermaid
flowchart TD
    subgraph DFS ["DFS — depth first"]
    direction TB
    P1[preorder: 4,2,1,3,7,6]
    I1[inorder: 1,2,3,4,6,7]
    O1[postorder: 1,3,2,6,7,4]
    end
    subgraph BFS ["BFS — level order"]
    direction TB
    L1["[4] → [2,7] → [1,3,6]"]
    end
```

---

## BST Property — The Superpower

A **Binary Search Tree** orders every node: `left < node < right` recursively. This gives `O(h)` search/insert — `O(log n)` balanced, `O(n)` degenerate (a linked list in disguise).

```mermaid
graph TD
    R["8"] --> L["3"]
    R --> RR["10"]
    L --> LL["1"]
    L --> LR["6"]
    LR --> LRL["4"]
    LR --> LRR["7"]
    RR --> RRL["9"]
```

### Validate BST — bounds, not comparisons

The trap: comparing `node.left.val < node.val < node.right.val` is **wrong** — it misses violations against _ancestors_. Pass `(min, max)` bounds down:

```javascript
// Is Valid BST — O(n). Bounds tighten as you descend.
export function isValidBST(root) {
  const walk = (node, min, max) => {
    if (!node) return true;
    if (node.val <= min || node.val >= max) return false;
    return walk(node.left, min, node.val) && walk(node.right, node.val, max);
  };
  return walk(root, -Infinity, Infinity);
}
```

Counter-example that naive local comparison misses: `[5, 1, 4, null, null, 3, 6]`. Node `3` is `4`'s left child, so `3 < 4` passes a local check — but `3` lives in `5`'s right subtree, so it must be `> 5`. It isn't: violation. Only ancestor bounds catch this.

### LCA in a BST — O(h)

```javascript
// Lowest Common Ancestor (BST) — walk down, no recursion needed
export function lowestCommonAncestorBST(root, p, q) {
  let curr = root;
  while (curr) {
    if (p.val < curr.val && q.val < curr.val) curr = curr.left;
    else if (p.val > curr.val && q.val > curr.val) curr = curr.right;
    else return curr; // split point — one went left, one right (or curr is a target)
  }
  return null;
}
```

### Kth Smallest — inorder with early exit

```javascript
// Kth Smallest in BST — O(h + k), iterative inorder
export function kthSmallest(root, k) {
  const stack = [];
  let curr = root;
  let count = 0;
  while (curr || stack.length) {
    while (curr) {
      stack.push(curr);
      curr = curr.left;
    }
    curr = stack.pop();
    count++;
    if (count === k) return curr.val;
    curr = curr.right;
  }
  return null;
}
```

---

## Post-Order Magic — Problems Solved Bottom-Up

When a node's answer depends on its **children's** answers, use post-order: solve children first, combine at the parent.

### Diameter — longest path anywhere

```javascript
// Diameter of Binary Tree — O(n). Height returns up, diameter tracked globally.
export function diameterOfBinaryTree(root) {
  let best = 0;
  const height = (node) => {
    if (!node) return 0;
    const left = height(node.left);
    const right = height(node.right);
    best = Math.max(best, left + right); // path through this node
    return 1 + Math.max(left, right); // height reported upward
  };
  height(root);
  return best;
}
```

The diameter never needs the root — it might live entirely in a subtree. Tracking `best` globally while `height()` returns upward is the classic post-order trick.

### Mirror Problems

```javascript
// Invert tree (swap children recursively)
export function invertTree(root) {
  if (!root) return null;
  [root.left, root.right] = [root.right, root.left];
  invertTree(root.left);
  invertTree(root.right);
  return root;
}

// Symmetric check — compare mirror pairs
export function isSymmetric(root) {
  const mirror = (a, b) => {
    if (!a && !b) return true;
    if (!a || !b || a.val !== b.val) return false;
    return mirror(a.left, b.right) && mirror(a.right, b.left);
  };
  return !root || mirror(root.left, root.right);
}
```

---

## Iterative Traversal — The Stack Pattern

Recursion is elegant, but interviews sometimes ask for iterative versions (or you hit call-stack limits). The pattern: **explicit stack + "visited" flag or state**.

```javascript
// Iterative inorder using a stack — O(n) time/space
export function inorderIterative(root) {
  const out = [];
  const stack = [];
  let curr = root;
  while (curr || stack.length) {
    while (curr) {
      stack.push(curr);
      curr = curr.left; // go all the way left first
    }
    curr = stack.pop();
    out.push(curr.val);
    curr = curr.right;
  }
  return out;
}
```

```mermaid
flowchart LR
    A[root] -->|push, go left| B[left] -->|push, go left| C[leftmost]
    C -->|pop & visit| D["emit value"] -->|go right| E[right subtree]
```

---

## Quick Reference

| Problem                 | Pattern                 | Complexity |
| ----------------------- | ----------------------- | ---------- |
| Traversals              | recursion or stack      | `O(n)`     |
| Validate BST            | min/max bounds down     | `O(n)`     |
| LCA (BST)               | walk toward split       | `O(h)`     |
| Kth smallest            | inorder + early exit    | `O(h+k)`   |
| Diameter / height       | post-order, global best | `O(n)`     |
| Serialize / deserialize | preorder + null markers | `O(n)`     |
| Level-order             | BFS queue               | `O(n)`     |
| Max depth               | `1 + max(children)`     | `O(n)`     |

> [!TIP]
> When you see "binary tree", ask: _is it a BST?_ If yes, exploit ordering (`O(h)` instead of `O(n)`). If it's a general tree, think traversal order + post-order aggregation.

## Test Coverage

7 test cases in `tests/dsa/dsa.spec.ts`: all four traversals on one tree, max depth, BST validation (valid/invalid/duplicate), LCA (cross-subtree and ancestor cases), diameter, invert + symmetric checks, and kth-smallest ordering.
