// Linked Lists — canonical implementations used across the DSA docs.

export class ListNode {
  /** @param {number} val @param {ListNode|null} [next] */
  constructor(val, next = null) {
    this.val = val;
    this.next = next;
  }
}

/** Build a linked list from an array. Returns the head node (or null). */
export function arrayToList(arr) {
  let head = null;
  let tail = null;
  for (const val of arr) {
    const node = new ListNode(val);
    if (!head) head = node;
    else tail.next = node;
    tail = node;
  }
  return head;
}

/** Convert a linked list back to an array. */
export function listToArray(head) {
  const out = [];
  while (head) {
    out.push(head.val);
    head = head.next;
  }
  return out;
}

/**
 * Reverse a linked list — iterative, O(n) time, O(1) space.
 * @param {ListNode|null} head
 * @returns {ListNode|null}
 */
export function reverseList(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    const next = curr.next;
    curr.next = prev;
    prev = curr;
    curr = next;
  }
  return prev;
}

/**
 * Linked List Cycle — Floyd's tortoise & hare. O(n) time, O(1) space.
 * @param {ListNode|null} head
 * @returns {boolean}
 */
export function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}

/**
 * Detect Cycle — return the node where the cycle begins (or null).
 * Phase 1: find meeting point. Phase 2: reset one pointer to head,
 * advance both one step at a time until they meet again.
 * @param {ListNode|null} head
 * @returns {ListNode|null}
 */
export function detectCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let p1 = head;
      let p2 = slow;
      while (p1 !== p2) {
        p1 = p1.next;
        p2 = p2.next;
      }
      return p1;
    }
  }
  return null;
}

/** Merge Two Sorted Lists — O(n+m) time, O(1) extra space via dummy head. */
export function mergeTwoLists(l1, l2) {
  const dummy = new ListNode(0);
  let tail = dummy;
  while (l1 && l2) {
    if (l1.val <= l2.val) {
      tail.next = l1;
      l1 = l1.next;
    } else {
      tail.next = l2;
      l2 = l2.next;
    }
    tail = tail.next;
  }
  tail.next = l1 || l2;
  return dummy.next;
}

/**
 * Remove Nth Node From End — two pointers n apart. O(n) time, O(1) space.
 * @param {ListNode} head
 * @param {number} n
 * @returns {ListNode|null} new head
 */
export function removeNthFromEnd(head, n) {
  const dummy = new ListNode(0, head);
  let fast = dummy;
  let slow = dummy;
  for (let i = 0; i <= n; i++) fast = fast.next;
  while (fast) {
    fast = fast.next;
    slow = slow.next;
  }
  slow.next = slow.next.next;
  return dummy.next;
}

/** Middle of the Linked List — slow/fast, return second middle on even length. */
export function middleNode(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}

/**
 * Palindrome Linked List — O(n) time, O(1) space.
 * Find middle, reverse second half, compare, (optionally restore).
 * @param {ListNode|null} head
 * @returns {boolean}
 */
export function isPalindrome(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  let second = reverseList(slow);
  let first = head;
  while (second) {
    if (first.val !== second.val) return false;
    first = first.next;
    second = second.next;
  }
  return true;
}
