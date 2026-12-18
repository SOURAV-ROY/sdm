import { describe, it, expect } from "vitest";
import {
  twoSum,
  containsDuplicate,
  maxSubArray,
  productExceptSelf,
  moveZeros,
  maxProfit,
  merge,
  removeDuplicates,
  maxSlidingWindow,
  lengthOfLongestSubstring,
} from "../../13-dsa/js/arrays.js";
import {
  groupAnagrams,
  topKFrequent,
  longestConsecutive,
  isAnagram,
  isValidSudoku,
  firstUniqChar,
} from "../../13-dsa/js/hashing.js";
import {
  arrayToList,
  listToArray,
  reverseList,
  hasCycle,
  detectCycle,
  mergeTwoLists,
  removeNthFromEnd,
  middleNode,
  isPalindrome,
  ListNode,
} from "../../13-dsa/js/linked-lists.js";
import {
  Stack,
  QueueWithStacks,
  isValidParentheses,
  dailyTemperatures,
  nextGreaterElement,
  largestRectangleArea,
  evalRPN,
} from "../../13-dsa/js/stacks-queues.js";
import {
  arrayToTree,
  inorder,
  preorder,
  postorder,
  levelOrder,
  maxDepth,
  isValidBST,
  lowestCommonAncestorBST,
  diameterOfBinaryTree,
  invertTree,
  isSymmetric,
  kthSmallest,
  TreeNode,
} from "../../13-dsa/js/trees.js";
import {
  Heap,
  findKthLargest,
  topKFrequentHeap,
  MedianFinder,
} from "../../13-dsa/js/heaps.js";
import {
  bfs,
  dfs,
  numIslands,
  canFinish,
  dijkstra,
  findRedundantConnection,
} from "../../13-dsa/js/graphs.js";
import {
  fib,
  climbStairs,
  coinChange,
  lengthOfLIS,
  houseRobber,
  knapsack,
  uniquePaths,
  editDistance,
  maxProduct,
} from "../../13-dsa/js/dynamic-programming.js";
import {
  subsets,
  permute,
  combinationSum,
  generateParenthesis,
  letterCombinations,
  partition,
} from "../../13-dsa/js/recursion-backtracking.js";
import {
  binarySearch,
  searchInsert,
  searchRotated,
  findPeakElement,
  bubbleSort,
  insertionSort,
  quickSort,
  mergeSort,
  kClosest,
} from "../../13-dsa/js/sorting-searching.js";

describe("arrays", () => {
  it("twoSum", () => {
    expect(twoSum([2, 7, 11, 15], 9)).toEqual([0, 1]);
    expect(twoSum([3, 2, 4], 6)).toEqual([1, 2]);
    expect(twoSum([3, 3], 6)).toEqual([0, 1]);
  });
  it("containsDuplicate", () => {
    expect(containsDuplicate([1, 2, 3, 1])).toBe(true);
    expect(containsDuplicate([1, 2, 3])).toBe(false);
  });
  it("maxSubArray", () => {
    expect(maxSubArray([-2, 1, -3, 4, -1, 2, 1, -5, 4])).toBe(6);
    expect(maxSubArray([-1, -2, -3])).toBe(-1);
    expect(maxSubArray([5])).toBe(5);
  });
  it("productExceptSelf", () => {
    expect(productExceptSelf([1, 2, 3, 4])).toEqual([24, 12, 8, 6]);
    const res = productExceptSelf([-1, 1, 0, -3, 3]);
    expect(res.filter((v) => v !== 0)).toEqual([9]);
    expect(res.length).toBe(5);
  });
  it("moveZeros", () => {
    const a = [0, 1, 0, 3, 12];
    moveZeros(a);
    expect(a).toEqual([1, 3, 12, 0, 0]);
    const b = [0, 0, 0];
    moveZeros(b);
    expect(b).toEqual([0, 0, 0]);
  });
  it("maxProfit", () => {
    expect(maxProfit([7, 1, 5, 3, 6, 4])).toBe(5);
    expect(maxProfit([7, 6, 4, 3, 1])).toBe(0);
  });
  it("merge sorted", () => {
    const a = [1, 2, 3, 0, 0, 0];
    merge(a, 3, [2, 5, 6], 3);
    expect(a).toEqual([1, 2, 2, 3, 5, 6]);
  });
  it("removeDuplicates", () => {
    const a = [1, 1, 2, 2, 3];
    const len = removeDuplicates(a);
    expect(len).toBe(3);
    expect(a.slice(0, len)).toEqual([1, 2, 3]);
  });
  it("maxSlidingWindow", () => {
    expect(maxSlidingWindow([1, 3, -1, -3, 5, 3, 6, 7], 3)).toEqual([
      3, 3, 5, 5, 6, 7,
    ]);
    expect(maxSlidingWindow([1], 1)).toEqual([1]);
  });
  it("lengthOfLongestSubstring", () => {
    expect(lengthOfLongestSubstring("abcabcbb")).toBe(3);
    expect(lengthOfLongestSubstring("bbbbb")).toBe(1);
    expect(lengthOfLongestSubstring("pwwkew")).toBe(3);
    expect(lengthOfLongestSubstring("")).toBe(0);
  });
});

describe("hashing", () => {
  it("groupAnagrams", () => {
    const res = groupAnagrams(["eat", "tea", "tan", "ate", "nat", "bat"]);
    expect(res.length).toBe(3);
    expect(res).toContainEqual(["eat", "tea", "ate"]);
  });
  it("topKFrequent", () => {
    expect(topKFrequent([1, 1, 1, 2, 2, 3], 2).sort()).toEqual([1, 2]);
    const top3 = topKFrequent([4, 4, 4, 3, 3, 2, 1], 3);
    expect(top3.length).toBe(3);
    expect(top3[0]).toBe(4);
  });
  it("longestConsecutive", () => {
    expect(longestConsecutive([100, 4, 200, 1, 3, 2])).toBe(4);
    expect(longestConsecutive([0, 3, 7, 2, 5, 8, 4, 6, 0, 1])).toBe(9);
    expect(longestConsecutive([])).toBe(0);
  });
  it("isAnagram", () => {
    expect(isAnagram("anagram", "nagaram")).toBe(true);
    expect(isAnagram("rat", "car")).toBe(false);
    expect(isAnagram("ab", "a")).toBe(false);
  });
  it("isValidSudoku", () => {
    const valid = [
      ["5", "3", ".", ".", "7", ".", ".", ".", "."],
      ["6", ".", ".", "1", "9", "5", ".", ".", "."],
      [".", "9", "8", ".", ".", ".", ".", "6", "."],
      ["8", ".", ".", ".", "6", ".", ".", ".", "3"],
      ["4", ".", ".", "8", ".", "3", ".", ".", "1"],
      ["7", ".", ".", ".", "2", ".", ".", ".", "6"],
      [".", "6", ".", ".", ".", ".", "2", "8", "."],
      [".", ".", ".", "4", "1", "9", ".", ".", "5"],
      [".", ".", ".", ".", "8", ".", ".", "7", "9"],
    ];
    expect(isValidSudoku(valid)).toBe(true);
    const invalid = valid.map((r) => [...r]);
    invalid[0][1] = "5";
    expect(isValidSudoku(invalid)).toBe(false);
  });
  it("firstUniqChar", () => {
    expect(firstUniqChar("leetcode")).toBe(0);
    expect(firstUniqChar("loveleetcode")).toBe(2);
    expect(firstUniqChar("aabb")).toBe(-1);
  });
});

describe("linked lists", () => {
  it("reverse + roundtrip", () => {
    const head = arrayToList([1, 2, 3, 4]);
    expect(listToArray(reverseList(head))).toEqual([4, 3, 2, 1]);
  });
  it("hasCycle / detectCycle", () => {
    const head = arrayToList([1, 2, 3, 4])!;
    expect(hasCycle(head)).toBe(false);
    head.next!.next!.next!.next = head.next; // cycle back to node 2
    expect(hasCycle(head)).toBe(true);
    expect(detectCycle(head)?.val).toBe(2);
  });
  it("detectCycle on acyclic list", () => {
    expect(detectCycle(arrayToList([1, 2, 3]))).toBeNull();
  });
  it("mergeTwoLists", () => {
    const l1 = arrayToList([1, 2, 4]);
    const l2 = arrayToList([1, 3, 4]);
    expect(listToArray(mergeTwoLists(l1, l2))).toEqual([1, 1, 2, 3, 4, 4]);
    expect(listToArray(mergeTwoLists(null, arrayToList([1])))).toEqual([1]);
  });
  it("removeNthFromEnd", () => {
    expect(
      listToArray(removeNthFromEnd(arrayToList([1, 2, 3, 4, 5])!, 2))
    ).toEqual([1, 2, 3, 5]);
    expect(listToArray(removeNthFromEnd(arrayToList([1])!, 1))).toEqual([]);
  });
  it("middleNode", () => {
    expect(middleNode(arrayToList([1, 2, 3, 4, 5]))?.val).toBe(3);
    expect(middleNode(arrayToList([1, 2, 3, 4]))?.val).toBe(3);
  });
  it("isPalindrome", () => {
    expect(isPalindrome(arrayToList([1, 2, 2, 1]))).toBe(true);
    expect(isPalindrome(arrayToList([1, 2]))).toBe(false);
    expect(isPalindrome(arrayToList([1]))).toBe(true);
    expect(isPalindrome(null)).toBe(true);
  });
  it("ListNode helper", () => {
    const n = new ListNode(7, new ListNode(8));
    expect(n.val).toBe(7);
    expect(n.next!.val).toBe(8);
  });
});

describe("stacks & queues", () => {
  it("Stack", () => {
    const s = new Stack();
    s.push(1);
    s.push(2);
    expect(s.peek()).toBe(2);
    expect(s.pop()).toBe(2);
    expect(s.size).toBe(1);
    expect(s.isEmpty()).toBe(false);
  });
  it("QueueWithStacks", () => {
    const q = new QueueWithStacks();
    q.enqueue(1);
    q.enqueue(2);
    q.enqueue(3);
    expect(q.dequeue()).toBe(1);
    expect(q.front()).toBe(2);
    q.enqueue(4);
    expect(q.dequeue()).toBe(2);
    expect(q.dequeue()).toBe(3);
    expect(q.dequeue()).toBe(4);
    expect(q.isEmpty()).toBe(true);
  });
  it("isValidParentheses", () => {
    expect(isValidParentheses("()[]{}")).toBe(true);
    expect(isValidParentheses("(]")).toBe(false);
    expect(isValidParentheses("([)]")).toBe(false);
    expect(isValidParentheses("{")).toBe(false);
  });
  it("dailyTemperatures", () => {
    expect(dailyTemperatures([73, 74, 75, 71, 69, 72, 76, 73])).toEqual([
      1, 1, 4, 2, 1, 1, 0, 0,
    ]);
    expect(dailyTemperatures([30, 40, 50, 60])).toEqual([1, 1, 1, 0]);
  });
  it("nextGreaterElement", () => {
    expect(nextGreaterElement([4, 5, 2, 25])).toEqual([5, 25, 25, -1]);
    expect(nextGreaterElement([9, 8, 7])).toEqual([-1, -1, -1]);
  });
  it("largestRectangleArea", () => {
    expect(largestRectangleArea([2, 1, 5, 6, 2, 3])).toBe(10);
    expect(largestRectangleArea([2, 4])).toBe(4);
    expect(largestRectangleArea([1, 1, 1, 1])).toBe(4);
    expect(largestRectangleArea([])).toBe(0);
  });
  it("evalRPN", () => {
    expect(evalRPN(["2", "1", "+", "3", "*"])).toBe(9);
    expect(evalRPN(["4", "13", "5", "/", "+"])).toBe(6); // 13/5 truncates to 2
    expect(
      evalRPN([
        "10",
        "6",
        "9",
        "3",
        "+",
        "-11",
        "*",
        "/",
        "*",
        "17",
        "+",
        "5",
        "+",
      ])
    ).toBe(22);
  });
});

describe("trees", () => {
  const tree = arrayToTree([4, 2, 7, 1, 3, 6, null, null, null, 5]);
  it("traversals", () => {
    expect(inorder(tree)).toEqual([1, 2, 5, 3, 4, 6, 7]);
    expect(preorder(tree)).toEqual([4, 2, 1, 3, 5, 7, 6]);
    expect(postorder(tree)).toEqual([1, 5, 3, 2, 6, 7, 4]);
    expect(levelOrder(tree)).toEqual([[4], [2, 7], [1, 3, 6], [5]]);
  });
  it("maxDepth", () => {
    expect(maxDepth(arrayToTree([3, 9, 20, null, null, 15, 7]))).toBe(3);
    expect(maxDepth(null)).toBe(0);
  });
  it("isValidBST", () => {
    expect(isValidBST(arrayToTree([2, 1, 3]))).toBe(true);
    expect(isValidBST(arrayToTree([5, 1, 4, null, null, 3, 6]))).toBe(false);
    expect(isValidBST(arrayToTree([1, 1]))).toBe(false);
  });
  it("lowestCommonAncestorBST", () => {
    const t = arrayToTree([6, 2, 8, 0, 4, 7, 9, null, null, 3, 5])!;
    const find = (node: TreeNode | null, v: number): TreeNode | null =>
      !node
        ? null
        : node.val === v
          ? node
          : (find(node.left, v) ?? find(node.right, v));
    const lca = lowestCommonAncestorBST(t, find(t, 2)!, find(t, 8)!);
    expect(lca!.val).toBe(6);
    const lca2 = lowestCommonAncestorBST(t, find(t, 2)!, find(t, 4)!);
    expect(lca2!.val).toBe(2);
  });
  it("diameterOfBinaryTree", () => {
    expect(diameterOfBinaryTree(arrayToTree([1, 2, 3, 4, 5]))).toBe(3);
    expect(diameterOfBinaryTree(arrayToTree([1, 2]))).toBe(1);
  });
  it("invertTree + isSymmetric", () => {
    const t = arrayToTree([4, 2, 7, 1, 3, 6, null, null, null, 5]);
    invertTree(t);
    expect(inorder(t)).toEqual([7, 6, 4, 3, 5, 2, 1]);
    expect(isSymmetric(arrayToTree([1, 2, 2, 3, 4, 4, 3]))).toBe(true);
    expect(isSymmetric(arrayToTree([1, 2, 2, null, 3, null, 3]))).toBe(false);
  });
  it("kthSmallest", () => {
    const t = arrayToTree([5, 3, 6, 2, 4, null, null, 1])!;
    expect(kthSmallest(t, 3)).toBe(3);
    expect(kthSmallest(t, 1)).toBe(1);
    expect(kthSmallest(t, 6)).toBe(6);
  });
});

describe("heaps", () => {
  it("Heap min-heap ordering", () => {
    const h = new Heap();
    [5, 1, 3, 8, 2].forEach((v) => h.push(v));
    expect(h.peek()).toBe(1);
    expect(h.pop()).toBe(1);
    expect(h.pop()).toBe(2);
    expect(h.size()).toBe(3);
    h.push(0);
    expect(h.pop()).toBe(0);
  });
  it("Heap max-heap via comparator", () => {
    const h = new Heap((a, b) => b - a);
    [3, 9, 1, 5].forEach((v) => h.push(v));
    expect(h.pop()).toBe(9);
    expect(h.pop()).toBe(5);
  });
  it("findKthLargest", () => {
    expect(findKthLargest([3, 2, 1, 5, 6, 4], 2)).toBe(5);
    expect(findKthLargest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4)).toBe(4);
  });
  it("topKFrequentHeap", () => {
    const res = topKFrequentHeap([1, 1, 1, 2, 2, 3], 2);
    expect(res.sort((a, b) => a - b)).toEqual([1, 2]);
  });
  it("MedianFinder", () => {
    const mf = new MedianFinder();
    mf.addNum(1);
    mf.addNum(2);
    expect(mf.findMedian()).toBe(1.5);
    mf.addNum(3);
    expect(mf.findMedian()).toBe(2);
    mf.addNum(4);
    expect(mf.findMedian()).toBe(2.5);
    mf.addNum(5);
    expect(mf.findMedian()).toBe(3);
    mf.addNum(-10);
    expect(mf.findMedian()).toBe(2.5); // stream: -10,1,2,3,4,5
  });
});

describe("graphs", () => {
  const graph = new Map([
    ["A", ["B", "C"]],
    ["B", ["D"]],
    ["C", ["D"]],
    ["D", []],
  ]);
  it("bfs / dfs", () => {
    expect(bfs(graph, "A")).toEqual(["A", "B", "C", "D"]);
    expect(dfs(graph, "A")).toEqual(["A", "B", "D", "C"]);
  });
  it("numIslands", () => {
    expect(
      numIslands([
        ["1", "1", "1", "1", "0"],
        ["1", "1", "0", "1", "0"],
        ["1", "1", "0", "0", "0"],
        ["0", "0", "0", "0", "0"],
      ])
    ).toBe(1);
    expect(numIslands([["1"], ["1"]])).toBe(1);
    expect(
      numIslands([
        ["0", "0"],
        ["0", "0"],
      ])
    ).toBe(0);
    expect(numIslands([["1", "0", "1"]])).toBe(2);
  });
  it("canFinish", () => {
    expect(canFinish(2, [[1, 0]])).toBe(true);
    expect(
      canFinish(2, [
        [1, 0],
        [0, 1],
      ])
    ).toBe(false);
    expect(
      canFinish(4, [
        [1, 0],
        [2, 1],
        [3, 2],
      ])
    ).toBe(true);
  });
  it("dijkstra", () => {
    const g = new Map([
      [
        "A",
        [
          ["B", 1],
          ["C", 4],
        ],
      ],
      [
        "B",
        [
          ["C", 2],
          ["D", 5],
        ],
      ],
      ["C", [["D", 1]]],
      ["D", []],
    ]);
    const dist = dijkstra(g, "A");
    expect(dist.get("A")).toBe(0);
    expect(dist.get("B")).toBe(1);
    expect(dist.get("C")).toBe(3);
    expect(dist.get("D")).toBe(4);
  });
  it("findRedundantConnection", () => {
    expect(
      findRedundantConnection([
        [1, 2],
        [1, 3],
        [2, 3],
      ])
    ).toEqual([2, 3]);
    expect(
      findRedundantConnection([
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 1],
        [1, 5],
      ])
    ).toEqual([4, 1]);
  });
});

describe("dynamic programming", () => {
  it("fib", () => {
    expect(fib(0)).toBe(0);
    expect(fib(1)).toBe(1);
    expect(fib(10)).toBe(55);
    expect(fib(20)).toBe(6765);
  });
  it("climbStairs", () => {
    expect(climbStairs(2)).toBe(2);
    expect(climbStairs(3)).toBe(3);
    expect(climbStairs(5)).toBe(8);
  });
  it("coinChange", () => {
    expect(coinChange([1, 2, 5], 11)).toBe(3);
    expect(coinChange([2], 3)).toBe(-1);
    expect(coinChange([1], 0)).toBe(0);
    expect(coinChange([186, 419, 83, 408], 6249)).toBe(20);
  });
  it("lengthOfLIS", () => {
    expect(lengthOfLIS([10, 9, 2, 5, 3, 7, 101, 18])).toBe(4);
    expect(lengthOfLIS([0, 1, 0, 3, 2, 3])).toBe(4);
    expect(lengthOfLIS([7, 7, 7, 7])).toBe(1);
  });
  it("houseRobber", () => {
    expect(houseRobber([1, 2, 3, 1])).toBe(4);
    expect(houseRobber([2, 7, 9, 3, 1])).toBe(12);
    expect(houseRobber([5])).toBe(5);
  });
  it("knapsack", () => {
    expect(knapsack([10, 20, 30], [60, 100, 120], 50)).toBe(220);
    expect(knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7)).toBe(9);
  });
  it("uniquePaths", () => {
    expect(uniquePaths(3, 7)).toBe(28);
    expect(uniquePaths(3, 2)).toBe(3);
    expect(uniquePaths(1, 1)).toBe(1);
  });
  it("editDistance", () => {
    expect(editDistance("horse", "ros")).toBe(3);
    expect(editDistance("intention", "execution")).toBe(5);
    expect(editDistance("", "abc")).toBe(3);
  });
  it("maxProduct", () => {
    expect(maxProduct([2, 3, -2, 4])).toBe(6);
    expect(maxProduct([-2, 0, -1])).toBe(0);
    expect(maxProduct([-2, -3, -4])).toBe(12); // (-2)*(-3)*(-4) is -24, but (-3)*(-4)=12
  });
});

describe("recursion & backtracking", () => {
  it("subsets", () => {
    const res = subsets([1, 2, 3]);
    expect(res.length).toBe(8);
    expect(res).toContainEqual([1, 2, 3]);
    expect(res).toContainEqual([]);
  });
  it("permute", () => {
    const res = permute([1, 2, 3]);
    expect(res.length).toBe(6);
    expect(res).toContainEqual([3, 1, 2]);
  });
  it("combinationSum", () => {
    const res = combinationSum([2, 3, 6, 7], 7);
    expect(res).toContainEqual([2, 2, 3]);
    expect(res).toContainEqual([7]);
    expect(res.length).toBe(2);
  });
  it("generateParenthesis", () => {
    expect(generateParenthesis(3).sort()).toEqual([
      "((()))",
      "(()())",
      "(())()",
      "()(())",
      "()()()",
    ]);
  });
  it("letterCombinations", () => {
    const res = letterCombinations("23");
    expect(res.length).toBe(9);
    expect(res).toContain("ad");
    expect(res).toContain("cf");
    expect(letterCombinations("")).toEqual([]);
  });
  it("partition", () => {
    const res = partition("aab");
    expect(res).toContainEqual(["a", "a", "b"]);
    expect(res).toContainEqual(["aa", "b"]);
  });
});

describe("sorting & searching", () => {
  it("binarySearch", () => {
    expect(binarySearch([-1, 0, 3, 5, 9, 12], 9)).toBe(4);
    expect(binarySearch([-1, 0, 3, 5, 9, 12], 2)).toBe(-1);
    expect(binarySearch([5], 5)).toBe(0);
  });
  it("searchInsert", () => {
    expect(searchInsert([1, 3, 5, 6], 5)).toBe(2);
    expect(searchInsert([1, 3, 5, 6], 2)).toBe(1);
    expect(searchInsert([1, 3, 5, 6], 7)).toBe(4);
  });
  it("searchRotated", () => {
    expect(searchRotated([4, 5, 6, 7, 0, 1, 2], 0)).toBe(4);
    expect(searchRotated([4, 5, 6, 7, 0, 1, 2], 3)).toBe(-1);
    expect(searchRotated([1], 0)).toBe(-1);
  });
  it("findPeakElement", () => {
    expect(findPeakElement([1, 2, 3, 1])).toBe(2);
    const peak = findPeakElement([1, 2, 1, 3, 5, 6, 4]);
    const nums = [1, 2, 1, 3, 5, 6, 4];
    expect(nums[peak]).toBeGreaterThan(nums[peak - 1] ?? -Infinity);
    expect(nums[peak]).toBeGreaterThan(nums[peak + 1] ?? -Infinity);
    expect(findPeakElement([2, 1])).toBe(0);
  });
  it("sorts", () => {
    const input = [5, 2, 9, 1, 5, 6];
    expect(bubbleSort(input)).toEqual([1, 2, 5, 5, 6, 9]);
    expect(insertionSort(input)).toEqual([1, 2, 5, 5, 6, 9]);
    expect(quickSort(input)).toEqual([1, 2, 5, 5, 6, 9]);
    expect(mergeSort(input)).toEqual([1, 2, 5, 5, 6, 9]);
    expect(input).toEqual([5, 2, 9, 1, 5, 6]); // non-mutating
  });
  it("kClosest", () => {
    expect(
      kClosest(
        [
          [1, 3],
          [-2, 2],
        ],
        1
      )
    ).toEqual([[-2, 2]]);
    expect(
      kClosest(
        [
          [3, 3],
          [5, -1],
          [-2, 4],
        ],
        2
      ).length
    ).toBe(2);
  });
});
