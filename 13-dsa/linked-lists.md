---
title: Linked Lists
related:
  - dsa/README
  - dsa/arrays-strings
  - dsa/stacks-queues
  - dsa/trees
---

# 🔗 Linked Lists

<DifficultyBadge level="intermediate" />

> Linked lists are arrays' mischievous cousin — no random access, `O(1)` insertion at a known node, `O(n)` everything else. Interviewers use them to test **pointer discipline**.

---

## Anatomy

```mermaid
graph LR
    N1["1"] --> N2["2"] --> N3["3"] --> N4["4"] --> N5["5"] --> NULL((null))
```

```javascript
export class ListNode {
  /** @param {number} val @param {ListNode|null} [next] */
  constructor(val, next = null) {
    this.val = val;
    this.next = next;
  }
}

// Helpers used throughout this page and the test suite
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

export function listToArray(head) {
  const out = [];
  while (head) {
    out.push(head.val);
    head = head.next;
  }
  return out;
}
```

**Golden rule:** always keep a `prev`/`next` temp before rewiring — `curr.next = prev` destroys your only path forward if you don't save it first.

---

## Pattern 1 — Iterative Reversal

```javascript
// Reverse List — O(n) time, O(1) space
export function reverseList(head) {
  let prev = null;
  let curr = head;
  while (curr) {
    const next = curr.next; // save before rewiring
    curr.next = prev;
    prev = curr;
    curr = next;
  }
  return prev;
}
```

```mermaid
sequenceDiagram
    participant P as prev
    participant C as curr
    P->>C: next = curr.next (save)
    C->>P: curr.next = prev (rewire)
    P->>C: prev = curr, curr = next (advance)
```

---

## Pattern 2 — Fast & Slow Pointers (Floyd's Cycle)

Two pointers, one moving 2× speed. If a cycle exists, the fast pointer **must** lap the slow one — guaranteed `O(n)` time, `O(1)` space.

```javascript
// Has Cycle — O(n) time, O(1) space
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
```

### Finding the cycle _entry point_

```mermaid
graph LR
    subgraph Phase1 ["Phase 1: meet"]
    H((head)) --> A1 --> A2 --> M((meet))
    M -.-> B1 -.-> B2 -.-> M
    end
```

After they meet: reset one pointer to `head`, advance **both by one** — they meet exactly at the cycle entrance. Proof: distance from head to entrance equals distance from meet-point to entrance (mod cycle length).

```javascript
// Detect Cycle — return entry node or null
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
```

---

## Pattern 3 — Fast/Slow for Middle & Nth-from-End

```javascript
// Middle Node — slow lands on middle when fast hits the end
export function middleNode(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}

// Remove Nth From End — lead pointer n steps ahead, then move together
export function removeNthFromEnd(head, n) {
  const dummy = new ListNode(0, head); // dummy handles head-removal edge case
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
```

> [!TIP]
> The `dummy` node is the standard trick for "might delete the head" problems — it guarantees `slow` always has a valid `.next.next` to rewire.

---

## Pattern 4 — Merge Two Sorted Lists

```javascript
// Merge Two Sorted Lists — O(n+m) time, O(1) extra space via dummy head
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
  tail.next = l1 || l2; // attach remainder
  return dummy.next;
}
```

---

## Pattern 5 — Palindrome in O(1) Space

Three steps: find middle (fast/slow) → reverse second half → compare → optionally restore.

```javascript
// Palindrome Linked List — O(n) time, O(1) space
export function isPalindrome(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  let second = reverseList(slow); // reverse second half
  let first = head;
  while (second) {
    if (first.val !== second.val) return false;
    first = first.next;
    second = second.next;
  }
  return true;
}
```

```mermaid
graph LR
    A["1 → 2 → 2 → 1"] --> B["find mid"] --> C["reverse 2nd half"] --> D["compare pairwise"] --> E{"all equal?"}
    E -->|yes| F[true]
    E -->|no| G[false]
```

---

## Complexity Summary

| Operation                    | Time     | Space  | Notes                     |
| ---------------------------- | -------- | ------ | ------------------------- |
| Access i-th node             | `O(n)`   | —      | No random access          |
| Insert/delete at head        | `O(1)`   | —      | If you have the node      |
| Search                       | `O(n)`   | —      | Must traverse             |
| Reverse / Cycle / Palindrome | `O(n)`   | `O(1)` | Fast/slow pointers        |
| Merge sorted lists           | `O(n+m)` | `O(1)` | Dummy head + tail pointer |

## Interview Signals

| You hear…                           | Pattern                 |
| ----------------------------------- | ----------------------- |
| "cycle", "loop in list"             | Floyd's tortoise & hare |
| "middle node"                       | fast/slow               |
| "nth from end"                      | lead/lag pointers       |
| "reverse", "palindrome"             | iterative reversal      |
| "merge two sorted"                  | dummy head merge        |
| "copy / deep clone with random ptr" | HashMap original → copy |

> [!WARNING]
> Never store `visited` nodes in a `Set` for cycle detection in interviews — it works but is `O(n)` space. Floyd's is the expected answer; mention the Set approach only as a fallback.

## Test Coverage

8 test cases in `tests/dsa/dsa.spec.ts`: reversal round-trip, cycle detection (positive/negative/entry-point), merge, nth-from-end (including head removal), middle node (odd/even), palindrome (odd/even/single/empty).
