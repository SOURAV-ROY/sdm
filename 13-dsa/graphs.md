---
title: Graphs
related:
  - dsa/README
  - dsa/trees
  - dsa/hashing
  - dsa/stacks-queues
  - dsa/heaps
---

# 🕸️ Graphs — BFS, DFS & Friends

<DifficultyBadge level="advanced" />

> Graphs are the highest-leverage "hard" interview topic: the same two traversals (BFS/DFS) plus three algorithms (topo sort, Dijkstra, union-find) cover ~80% of graph questions.

---

## Representations

```javascript
// Adjacency list — Map<node, neighbors[]> for unweighted
const graph = new Map([
  ["A", ["B", "C"]],
  ["B", ["D"]],
  ["C", ["D"]],
  ["D", []],
]);

// Weighted: Map<node, Array<[neighbor, weight]>>
const weighted = new Map([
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
]);
```

```mermaid
graph LR
    A((A)) --> B((B))
    A --> C((C))
    B --> D((D))
    C --> D
```

---

## BFS vs DFS — Know the Difference Cold

|             | BFS (queue)                             | DFS (stack/recursion)                            |
| ----------- | --------------------------------------- | ------------------------------------------------ |
| Order       | Level by level                          | Deep first                                       |
| Best for    | Shortest path (unweighted), level-order | Cycle detection, topo sort, connected components |
| Space       | `O(width)`                              | `O(depth)`                                       |
| Tree analog | level-order traversal                   | inorder/preorder                                 |

```javascript
// BFS — O(V + E)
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

// DFS — O(V + E)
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
```

> [!TIP]
> BFS finds the **shortest path in unweighted graphs** — the first time you reach a node IS the shortest distance. That's why interviewers love it for "minimum steps" problems.

---

## Grid Problems = Graph Problems

A 2D grid is a graph where cells are nodes and up/down/left/right are edges. Flood fill = DFS/BFS.

```javascript
// Number of Islands — O(m*n). "1"=land, "0"=water.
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
    grid[r][c] = "0"; // sink the land — marks visited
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
```

```mermaid
graph TD
    subgraph Grid ["1 1 0 0 / 1 1 0 1 / 0 0 1 0 / 1 0 0 1"]
    direction LR
    end
    Grid --> Count["islands = 4<br/>(each '1' region floods to '0')"]
```

---

## Topological Sort — Ordering with Dependencies

When edges mean "A must come before B" (prerequisites, build order), a valid ordering is a **topological sort**. Kahn's algorithm: repeatedly remove nodes with **in-degree 0**.

```javascript
// Course Schedule — can all courses be finished? O(V + E)
// If topo sort can't consume all nodes → cycle exists → impossible.
export function canFinish(numCourses, prerequisites) {
  const adj = Array.from({ length: numCourses }, () => []);
  const indegree = new Array(numCourses).fill(0);
  for (const [course, prereq] of prerequisites) {
    adj[prereq].push(course); // edge: prereq → course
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
```

```mermaid
graph LR
    P0(("prereq 0")) --> C1(("course 1"))
    C1 --> C2(("course 2"))
    C2 --> C3(("course 3"))
```

---

## Dijkstra — Shortest Path with Weights

BFS gives shortest path in **unweighted** graphs. With weights, use **Dijkstra**: a min-heap (priority queue) always expands the closest unvisited node.

```javascript
// Dijkstra — O((V + E) log V) with binary heap
// adjacency: Map<node, Array<[neighbor, weight]>>
export function dijkstra(graph, start) {
  const dist = new Map([[start, 0]]);
  const heap = new MinHeapByDist();
  heap.push([start, 0]);
  while (heap.size() > 0) {
    const [node, d] = heap.pop();
    if (d > (dist.get(node) ?? Infinity)) continue; // stale heap entry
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
```

The `if (d > dist.get(node)) continue;` line is critical — lazy deletion. Stale heap entries are skipped instead of removed.

```mermaid
graph LR
    A(("A")) -- "1" --> B(("B"))
    A -- "4" --> C(("C"))
    B -- "2" --> C
    B -- "5" --> D(("D"))
    C -- "1" --> D
```

Distances from A: `A=0, B=1, C=3, D=4` (A→B→C→D beats A→C→D).

---

## Union-Find (Disjoint Set Union)

Near-`O(1)` "are these connected?" with **path compression** + union by rank. Use for redundancy/cycle-in-undirected-graph problems.

```javascript
// Redundant Connection — the edge that closes a cycle. Nearly O(n).
export function findRedundantConnection(edges) {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    if (parent.get(x) !== x) parent.set(x, find(parent.get(x))); // path compression
    return parent.get(x);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false; // already connected → this edge is redundant
    parent.set(ra, rb);
    return true;
  };
  for (const [a, b] of edges) {
    if (!union(a, b)) return [a, b];
  }
  return [];
}
```

```mermaid
graph TD
    subgraph Before ["edges: 1-2, 1-3, 2-3"]
    1a((1)) --- 2a((2))
    1a --- 3a((3))
    end
    Before --> After["try 2-3: find(2)=find(3) → CYCLE → redundant"]
```

---

## Pattern Selection Cheat Sheet

| Problem type                        | Algorithm                       |
| ----------------------------------- | ------------------------------- |
| Shortest path, unweighted           | BFS                             |
| Connected components / cycle detect | DFS or Union-Find               |
| "minimum steps/levels"              | BFS                             |
| Dependency ordering / prerequisites | Topo sort (Kahn's)              |
| Weighted shortest path              | Dijkstra (non-negative weights) |
| Negative weights                    | Bellman-Ford                    |
| Grid flood / islands                | BFS or DFS                      |
| "are X and Y connected" (dynamic)   | Union-Find                      |

## Test Coverage

5 test cases in `tests/dsa/dsa.spec.ts`: BFS/DFS order on a diamond graph, island counting (1, 2, and 0-island grids), course scheduling (valid chain + cycle), Dijkstra distances on a weighted graph, and union-find redundant-edge detection.
