// Graphs — canonical implementations used across the DSA docs.
// Graph representation: adjacency list — Map<node, node[]> or node[][].

/** Breadth-First Search — level by level. O(V + E). */
export function bfs(graph, start) {
  const visited = new Set([start]);
  const queue = [start];
  const order = [];
  while (queue.length) {
    const node = queue.shift();
    order.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return order;
}

/** Depth-First Search — recursive/stack. O(V + E). */
export function dfs(graph, start) {
  const visited = new Set();
  const order = [];
  const walk = (node) => {
    visited.add(node);
    order.push(node);
    for (const next of graph.get(node) ?? []) {
      if (!visited.has(next)) walk(next);
    }
  };
  walk(start);
  return order;
}

/**
 * Number of Islands — BFS/DFS flood fill on a grid. O(m*n).
 * @param {string[][]} grid 2D array of "1" (land) and "0" (water)
 * @returns {number}
 */
export function numIslands(grid) {
  if (!grid.length) return 0;
  const rows = grid.length;
  const cols = grid[0].length;
  let islands = 0;
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const bfs = (r, c) => {
    const queue = [[r, c]];
    grid[r][c] = "0"; // mark visited by sinking
    while (queue.length) {
      const [cr, cc] = queue.shift();
      for (const [dr, dc] of directions) {
        const nr = cr + dr;
        const nc = cc + dc;
        if (
          nr >= 0 &&
          nr < rows &&
          nc >= 0 &&
          nc < cols &&
          grid[nr][nc] === "1"
        ) {
          grid[nr][nc] = "0";
          queue.push([nr, nc]);
        }
      }
    }
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "1") {
        islands++;
        bfs(r, c);
      }
    }
  }
  return islands;
}

/**
 * Course Schedule — can all courses be finished? (cycle detection via topo sort)
 * @param {number} numCourses
 * @param {number[][]} prerequisites pairs [course, prerequisite]
 * @returns {boolean}
 */
export function canFinish(numCourses, prerequisites) {
  const adj = Array.from({ length: numCourses }, () => []);
  const indegree = new Array(numCourses).fill(0);
  for (const [course, prereq] of prerequisites) {
    adj[prereq].push(course);
    indegree[course]++;
  }
  const queue = [];
  for (let i = 0; i < numCourses; i++) {
    if (indegree[i] === 0) queue.push(i);
  }
  let visited = 0;
  while (queue.length) {
    const node = queue.shift();
    visited++;
    for (const next of adj[node]) {
      if (--indegree[next] === 0) queue.push(next);
    }
  }
  return visited === numCourses;
}

/**
 * Dijkstra's Algorithm — shortest path in a weighted graph.
 * adjacency: Map<node, Array<[neighbor, weight]>>
 * @returns {Map} distances from start
 */
export function dijkstra(graph, start) {
  const dist = new Map([[start, 0]]);
  const heap = new MinHeapByDist();
  heap.push([start, 0]);
  while (heap.size() > 0) {
    const [node, d] = heap.pop();
    if (d > (dist.get(node) ?? Infinity)) continue; // stale entry
    for (const [next, w] of graph.get(node) ?? []) {
      const nd = d + w;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        heap.push([next, nd]);
      }
    }
  }
  return dist;
}

/** Minimal binary min-heap storing [node, distance] pairs by distance. */
class MinHeapByDist {
  constructor() {
    this.items = [];
  }
  size() {
    return this.items.length;
  }
  push(item) {
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p][1] <= this.items[i][1]) break;
      [this.items[p], this.items[i]] = [this.items[i], this.items[p]];
      i = p;
    }
  }
  pop() {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length) {
      this.items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let s = i;
        if (l < this.items.length && this.items[l][1] < this.items[s][1]) s = l;
        if (r < this.items.length && this.items[r][1] < this.items[s][1]) s = r;
        if (s === i) break;
        [this.items[s], this.items[i]] = [this.items[i], this.items[s]];
        i = s;
      }
    }
    return top;
  }
}

/**
 * Redundant Connection — find the edge that forms a cycle using Union-Find.
 * @param {number[][]} edges pairs of 1-indexed node labels
 * @returns {number[]} the redundant edge
 */
export function findRedundantConnection(edges) {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    if (parent.get(x) !== x) parent.set(x, find(parent.get(x)));
    return parent.get(x);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    parent.set(ra, rb);
    return true;
  };
  for (const [a, b] of edges) {
    if (!union(a, b)) return [a, b];
  }
  return [];
}
