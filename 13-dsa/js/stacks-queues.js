// Stacks & Queues — canonical implementations used across the DSA docs.

/** Array-backed stack. O(1) push/pop/peek. */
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

/**
 * Queue implemented with two stacks — amortized O(1) enqueue/dequeue.
 * "in" stack takes pushes; when empty, pour everything into "out" reversed.
 */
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

/**
 * Valid Parentheses — stack matching. O(n) time, O(n) space.
 * @param {string} s
 * @returns {boolean}
 */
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

/**
 * Daily Temperatures — for each day, days until a warmer temperature.
 * Monotonic decreasing stack of indices. O(n) time, O(n) space.
 * @param {number[]} temperatures
 * @returns {number[]}
 */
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

/**
 * Next Greater Element — for each element, the next element to its right
 * that is greater (else -1). Monotonic stack. O(n).
 * @param {number[]} nums
 * @returns {number[]}
 */
export function nextGreaterElement(nums) {
  const result = new Array(nums.length).fill(-1);
  const stack = []; // indices, decreasing values
  for (let i = 0; i < nums.length; i++) {
    while (stack.length && nums[i] > nums[stack[stack.length - 1]]) {
      result[stack.pop()] = nums[i];
    }
    stack.push(i);
  }
  return result;
}

/**
 * Largest Rectangle in Histogram — monotonic stack with sentinel.
 * For each bar, the stack holds bars with increasing heights; when a
 * shorter bar arrives, pop taller bars and compute their max area.
 * O(n) time.
 * @param {number[]} heights
 * @returns {number}
 */
export function largestRectangleArea(heights) {
  const stack = []; // indices with increasing heights
  let maxArea = 0;
  for (let i = 0; i <= heights.length; i++) {
    const h = i === heights.length ? 0 : heights[i]; // sentinel flushes stack
    while (stack.length && h < heights[stack[stack.length - 1]]) {
      const height = heights[stack.pop()];
      const width = stack.length ? i - stack[stack.length - 1] - 1 : i;
      maxArea = Math.max(maxArea, height * width);
    }
    stack.push(i);
  }
  return maxArea;
}

/**
 * Evaluate Reverse Polish Notation — stack of operands.
 * @param {string[]} tokens e.g. ["2","1","+","3","*"]
 * @returns {number}
 */
export function evalRPN(tokens) {
  const stack = [];
  const ops = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => Math.trunc(a / b),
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
