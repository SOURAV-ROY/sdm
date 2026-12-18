// Trees & BSTs — canonical implementations used across the DSA docs.

export class TreeNode {
  /** @param {number} val @param {TreeNode|null} [left] @param {TreeNode|null} [right] */
  constructor(val, left = null, right = null) {
    this.val = val;
    this.left = left;
    this.right = right;
  }
}

/** Build a binary tree from a level-order array (null = missing node). */
export function arrayToTree(arr) {
  if (!arr.length || arr[0] === null) return null;
  const root = new TreeNode(arr[0]);
  const queue = [root];
  let i = 1;
  while (queue.length && i < arr.length) {
    const node = queue.shift();
    if (i < arr.length && arr[i] !== null) {
      node.left = new TreeNode(arr[i]);
      queue.push(node.left);
    }
    i++;
    if (i < arr.length && arr[i] !== null) {
      node.right = new TreeNode(arr[i]);
      queue.push(node.right);
    }
    i++;
  }
  return root;
}

/** Inorder traversal (Left → Root → Right). Recursive. */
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

/** Preorder traversal (Root → Left → Right). */
export function preorder(root) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    out.push(node.val);
    walk(node.left);
    walk(node.right);
  };
  walk(root);
  return out;
}

/** Postorder traversal (Left → Right → Root). */
export function postorder(root) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    walk(node.left);
    walk(node.right);
    out.push(node.val);
  };
  walk(root);
  return out;
}

/** Level-order (BFS) traversal — returns array of levels. */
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

/** Maximum depth of a binary tree. O(n). */
export function maxDepth(root) {
  if (!root) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}

/**
 * Validate BST — inorder must be strictly increasing.
 * Uses min/max bounds passed down. O(n).
 * @param {TreeNode|null} root
 * @returns {boolean}
 */
export function isValidBST(root) {
  const walk = (node, min, max) => {
    if (!node) return true;
    if (node.val <= min || node.val >= max) return false;
    return walk(node.left, min, node.val) && walk(node.right, node.val, max);
  };
  return walk(root, -Infinity, Infinity);
}

/**
 * Lowest Common Ancestor in a BST — O(h) time, O(1) space.
 * Walk down: if both targets are smaller go left, both larger go right,
 * otherwise current node is the LCA.
 * @param {TreeNode} root
 * @param {TreeNode} p
 * @param {TreeNode} q
 * @returns {TreeNode|null}
 */
export function lowestCommonAncestorBST(root, p, q) {
  let curr = root;
  while (curr) {
    if (p.val < curr.val && q.val < curr.val) curr = curr.left;
    else if (p.val > curr.val && q.val > curr.val) curr = curr.right;
    else return curr;
  }
  return null;
}

/**
 * Diameter of Binary Tree — longest path between any two nodes.
 * Post-order: track each node's height while updating the best diameter.
 * @param {TreeNode|null} root
 * @returns {number}
 */
export function diameterOfBinaryTree(root) {
  let best = 0;
  const height = (node) => {
    if (!node) return 0;
    const left = height(node.left);
    const right = height(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
  };
  height(root);
  return best;
}

/** Invert a binary tree (mirror). O(n). */
export function invertTree(root) {
  if (!root) return null;
  [root.left, root.right] = [root.right, root.left];
  invertTree(root.left);
  invertTree(root.right);
  return root;
}

/** Check whether a binary tree is symmetric (mirror image). */
export function isSymmetric(root) {
  const mirror = (a, b) => {
    if (!a && !b) return true;
    if (!a || !b || a.val !== b.val) return false;
    return mirror(a.left, b.right) && mirror(a.right, b.left);
  };
  return !root || mirror(root.left, root.right);
}

/**
 * Kth Smallest in BST — iterative inorder with early stop. O(h + k).
 * @param {TreeNode} root
 * @param {number} k 1-indexed
 * @returns {number|null}
 */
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
