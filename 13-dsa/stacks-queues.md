---
title: Stacks & Queues
related:
  - dsa/README
  - dsa/arrays-strings
  - dsa/linked-lists
  - dsa/trees
---

# 📚 Stacks & Queues

<DifficultyBadge level="intermediate" />

> LIFO and FIFO — simple structures, but the **monotonic stack** pattern unlocks a whole family of "next greater element" interview problems.

---

## The Two Structures

```mermaid
graph LR
    subgraph Stack ["Stack (LIFO)"]
    S1[bottom] --> S2 --> S3 --> S4[top]
    S4 -.->|pop| S3
    end
    subgraph Queue ["Queue (FIFO)"]
    Q1[rear] --> Q2 --> Q3 --> Q4[front]
    Q1 -.->|enqueue| Q2
    Q4 -.->|dequeue| Q3
    end
```

```javascript
// Array-backed Stack — O(1) push/pop/peek
export class Stack {
  constructor() {
    this.items = [];
  }
  push(v) {
    this.items.push(v);
  }
  pop() {
    return this.items.pop();
  }
  peek() {
    return this.items[this.items.length - 1];
  }
  get size() {
    return this.items.length;
  }
  isEmpty() {
    return this.items.length === 0;
  }
}
```

In JS, plain arrays **are** stacks. For queues, `array.shift()` is `O(n)` — use an index pointer or the two-stack trick below.

---

## Queue via Two Stacks (Amortized O(1))

```javascript
// "in" stack takes pushes; when "out" empties, pour "in" reversed.
// Each element moves stacks at most twice → amortized O(1).
export class QueueWithStacks {
  constructor() {
    this.inStack = [];
    this.outStack = [];
  }
  enqueue(v) {
    this.inStack.push(v);
  }
  dequeue() {
    if (this.outStack.length === 0) {
      while (this.inStack.length) this.outStack.push(this.inStack.pop());
    }
    return this.outStack.pop();
  }
  front() {
    if (this.outStack.length === 0) {
      while (this.inStack.length) this.outStack.push(this.inStack.pop());
    }
    return this.outStack[this.outStack.length - 1];
  }
  isEmpty() {
    return this.inStack.length === 0 && this.outStack.length === 0;
  }
}
```

```mermaid
sequenceDiagram
    participant IN as inStack
    participant OUT as outStack
    Note over IN: enqueue 1,2,3
    IN->>OUT: dequeue → pour [3,2,1] reversed
    OUT->>OUT: pop 1 (FIFO!)
```

---

## Pattern 1 — Matching / Balancing

```javascript
// Valid Parentheses — O(n) time, O(n) space
export function isValidParentheses(s) {
  const pairs = { ")": "(", "}": "{", "]": "[" };
  const stack = [];
  for (const ch of s) {
    if (ch === "(" || ch === "{" || ch === "[") {
      stack.push(ch);
    } else {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}
```

The stack naturally handles **nesting**: `([)]` fails because `)` expects `(` on top but finds `[`. This "most-recent-unclosed" rule is the signature use of stacks.

---

## Pattern 2 — Monotonic Stack ⭐ (Interview Favorite)

Maintain a stack of indices with **monotonically increasing (or decreasing) values**. When a new element violates the order, pop — and the popped elements just found their "next greater/smaller" answer.

```mermaid
flowchart LR
    A["4"] --> B["5"] --> C["2"] --> D["25"]
    B -.->|5 > 4, pop 4| E["result[0]=5"]
    D -.->|25 pops 2| F["result[2]=25"]
```

```javascript
// Next Greater Element — O(n) time
// For each element: next element to its RIGHT that is greater, else -1
export function nextGreaterElement(nums) {
  const result = new Array(nums.length).fill(-1);
  const stack = []; // indices with decreasing values
  for (let i = 0; i < nums.length; i++) {
    while (stack.length && nums[i] > nums[stack[stack.length - 1]]) {
      result[stack.pop()] = nums[i];
    }
    stack.push(i);
  }
  return result;
}
```

### Daily Temperatures — same pattern, different question

```javascript
// For each day: days until a warmer temperature. O(n)
export function dailyTemperatures(temperatures) {
  const result = new Array(temperatures.length).fill(0);
  const stack = []; // indices with decreasing temps
  for (let i = 0; i < temperatures.length; i++) {
    while (
      stack.length &&
      temperatures[i] > temperatures[stack[stack.length - 1]]
    ) {
      const idx = stack.pop();
      result[idx] = i - idx;
    }
    stack.push(i);
  }
  return result;
}
```

### Largest Rectangle in Histogram — monotonic stack + sentinel

```javascript
// O(n) — sentinel height 0 flushes remaining bars at the end
export function largestRectangleArea(heights) {
  const stack = []; // indices with increasing heights
  let maxArea = 0;
  for (let i = 0; i <= heights.length; i++) {
    const h = i === heights.length ? 0 : heights[i];
    while (stack.length && h < heights[stack[stack.length - 1]]) {
      const height = heights[stack.pop()];
      const width = stack.length ? i - stack[stack.length - 1] - 1 : i;
      maxArea = Math.max(maxArea, height * width);
    }
    stack.push(i);
  }
  return maxArea;
}
```

**Why the sentinel works:** appending a virtual `0` at index `n` forces every remaining taller bar to pop, computing its area against the true right boundary.

---

## Pattern 3 — Postfix Evaluation (RPN)

```javascript
// Evaluate Reverse Polish Notation — O(n) time, O(n) space
export function evalRPN(tokens) {
  const stack = [];
  const ops = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => Math.trunc(a / b), // integer division, truncates toward 0
  };
  for (const t of tokens) {
    if (t in ops) {
      const b = stack.pop();
      const a = stack.pop();
      stack.push(ops[t](a, b));
    } else {
      stack.push(Number(t));
    }
  }
  return stack[0];
}
```

---

## When to Reach for What

| You hear…                            | Structure / Pattern        |
| ------------------------------------ | -------------------------- |
| "balanced", "valid parentheses"      | Stack matching             |
| "next greater/smaller element"       | Monotonic stack            |
| "daily temperatures", "largest rect" | Monotonic stack + sentinel |
| "implement queue using stacks"       | Two-stack amortized        |
| "undo", "back", "recent"             | Stack (call stack itself!) |
| "process in order, first-come-first" | Queue                      |
| "BFS on a graph"                     | Queue as frontier          |

> [!TIP]
> The monotonic stack is the #1 "tricky but fair" interview pattern. Practice the invariant out loud: _"my stack always holds indices in decreasing order of value"_ — saying the invariant is what separates memorized code from understanding.

## Test Coverage

7 test cases in `tests/dsa/dsa.spec.ts`: stack ops, FIFO ordering through two stacks, bracket matching (including `([)]`), temperatures, next-greater, histogram (with empty input), and RPN including truncating division.
