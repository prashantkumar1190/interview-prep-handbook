---
id: dsa-graphs-bfs-dfs
title: BFS & DFS on Graphs
slug: /dsa/graphs/bfs-dfs
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# BFS & DFS on Graphs

## What It Is

A graph is a set of nodes (vertices) connected by edges. Unlike trees:
- **No single root** — start from any node
- **Cycles possible** — must track visited nodes
- **Disconnected components** — may need to loop over all nodes

```
Undirected:         Directed:
1 - 2 - 3          1 → 2 → 3
|   |               ↑       ↓
4 - 5               4 ← ─ ─ ┘
```

**Graph representations:**
```java
// Adjacency list (most common in problems)
Map<Integer, List<Integer>> graph = new HashMap<>();
graph.put(0, new ArrayList<>(Arrays.asList(1, 2)));
graph.put(1, new ArrayList<>(Arrays.asList(0, 3)));
graph.put(2, new ArrayList<>(Arrays.asList(0, 4)));
graph.put(3, new ArrayList<>(Arrays.asList(1)));
graph.put(4, new ArrayList<>(Arrays.asList(2)));

// From edge list (adjacency list as List<List<Integer>>)
List<List<Integer>> buildAdj(int n, int[][] edges) {
    List<List<Integer>> graph = new ArrayList<>();
    for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
    for (int[] edge : edges) {
        int u = edge[0], v = edge[1];
        graph.get(u).add(v);
        graph.get(v).add(u);   // undirected
    }
    return graph;
}

// Grid as implicit graph (4-directional neighbors)
int[][] dirs = {{0,1},{0,-1},{1,0},{-1,0}};
List<int[]> neighbors(int r, int c, int rows, int cols) {
    List<int[]> result = new ArrayList<>();
    for (int[] d : dirs) {
        int nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols)
            result.add(new int[]{nr, nc});
    }
    return result;
}
```

---

## BFS Template

Use BFS for: **shortest paths**, **level-by-level processing**, **minimum steps**.

```java
Set<Integer> bfs(List<List<Integer>> graph, int start) {
    Set<Integer> visited = new HashSet<>();
    visited.add(start);
    Deque<Integer> queue = new ArrayDeque<>();
    queue.offer(start);

    while (!queue.isEmpty()) {
        int node = queue.poll();

        for (int neighbor : graph.get(node)) {
            if (!visited.contains(neighbor)) {
                visited.add(neighbor);       // mark WHEN ENQUEUING
                queue.offer(neighbor);
            }
        }
    }

    return visited;
}
```

**BFS with distance tracking:**
```java
int bfsShortestPath(List<List<Integer>> graph, int start, int target) {
    Set<Integer> visited = new HashSet<>();
    visited.add(start);
    Deque<int[]> queue = new ArrayDeque<>();
    queue.offer(new int[]{start, 0});  // {node, distance}

    while (!queue.isEmpty()) {
        int[] cur = queue.poll();
        int node = cur[0], dist = cur[1];

        if (node == target) return dist;

        for (int neighbor : graph.get(node)) {
            if (!visited.contains(neighbor)) {
                visited.add(neighbor);
                queue.offer(new int[]{neighbor, dist + 1});
            }
        }
    }

    return -1;  // unreachable
}
```

---

## DFS Template

Use DFS for: **connected components**, **cycle detection**, **topological sort**, **backtracking**.

```java
// Recursive DFS
void dfs(List<List<Integer>> graph, int node, Set<Integer> visited) {
    visited.add(node);

    for (int neighbor : graph.get(node)) {
        if (!visited.contains(neighbor)) {
            dfs(graph, neighbor, visited);
        }
    }
}

// Iterative DFS (explicit stack)
void dfsIterative(List<List<Integer>> graph, int start) {
    Set<Integer> visited = new HashSet<>();
    Deque<Integer> stack = new ArrayDeque<>();
    stack.push(start);

    while (!stack.isEmpty()) {
        int node = stack.pop();
        if (visited.contains(node)) continue;
        visited.add(node);

        for (int neighbor : graph.get(node)) {
            if (!visited.contains(neighbor)) {
                stack.push(neighbor);
            }
        }
    }
}
```

---

## Common Graph Problems

### Number of Connected Components / Islands

```java
int numIslands(char[][] grid) {
    if (grid.length == 0) return 0;
    int rows = grid.length, cols = grid[0].length;
    int count = 0;

    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            if (grid[r][c] == '1') {
                dfsIsland(grid, r, c, rows, cols);
                count++;
            }
        }
    }
    return count;
}

void dfsIsland(char[][] grid, int r, int c, int rows, int cols) {
    if (r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c] != '1') return;
    grid[r][c] = '#';  // mark visited in-place
    dfsIsland(grid, r+1, c, rows, cols);
    dfsIsland(grid, r-1, c, rows, cols);
    dfsIsland(grid, r, c+1, rows, cols);
    dfsIsland(grid, r, c-1, rows, cols);
}
```

### Clone Graph

```java
Node cloneGraph(Node node) {
    if (node == null) return null;

    Map<Node, Node> cloned = new HashMap<>();
    return dfsClone(node, cloned);
}

Node dfsClone(Node n, Map<Node, Node> cloned) {
    if (cloned.containsKey(n)) return cloned.get(n);

    Node copy = new Node(n.val);
    cloned.put(n, copy);

    for (Node neighbor : n.neighbors) {
        copy.neighbors.add(dfsClone(neighbor, cloned));
    }

    return copy;
}
```

### Rotting Oranges (Multi-Source BFS)

Start BFS from all rotten oranges simultaneously:

```java
int orangesRotting(int[][] grid) {
    int rows = grid.length, cols = grid[0].length;
    Deque<int[]> queue = new ArrayDeque<>();
    int fresh = 0;

    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            if (grid[r][c] == 2) queue.offer(new int[]{r, c, 0});  // {row, col, time}
            else if (grid[r][c] == 1) fresh++;
        }
    }

    int maxTime = 0;
    int[][] dirs = {{0,1},{0,-1},{1,0},{-1,0}};

    while (!queue.isEmpty()) {
        int[] cur = queue.poll();
        int r = cur[0], c = cur[1], time = cur[2];
        for (int[] d : dirs) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {
                grid[nr][nc] = 2;
                fresh--;
                queue.offer(new int[]{nr, nc, time + 1});
                maxTime = Math.max(maxTime, time + 1);
            }
        }
    }

    return fresh == 0 ? maxTime : -1;
}
```

### Cycle Detection (Undirected)

```java
boolean hasCycle(List<List<Integer>> graph, int n) {
    Set<Integer> visited = new HashSet<>();

    for (int i = 0; i < n; i++) {
        if (!visited.contains(i)) {
            if (dfsCycle(graph, i, -1, visited)) return true;
        }
    }
    return false;
}

boolean dfsCycle(List<List<Integer>> graph, int node, int parent, Set<Integer> visited) {
    visited.add(node);
    for (int neighbor : graph.get(node)) {
        if (!visited.contains(neighbor)) {
            if (dfsCycle(graph, neighbor, node, visited)) return true;
        } else if (neighbor != parent) {  // visited but not parent = cycle
            return true;
        }
    }
    return false;
}
```

### Cycle Detection (Directed) — DFS with colors

```java
boolean hasCycleDirected(List<List<Integer>> graph, int n) {
    // 0 = unvisited, 1 = in current path, 2 = fully processed
    int[] color = new int[n];

    for (int i = 0; i < n; i++) {
        if (color[i] == 0 && dfsCycleDirected(graph, i, color)) return true;
    }
    return false;
}

boolean dfsCycleDirected(List<List<Integer>> graph, int node, int[] color) {
    if (color[node] == 1) return true;   // back edge = cycle
    if (color[node] == 2) return false;  // already processed

    color[node] = 1;
    for (int neighbor : graph.get(node)) {
        if (dfsCycleDirected(graph, neighbor, color)) return true;
    }
    color[node] = 2;
    return false;
}
```

---

## BFS vs DFS Decision Guide

| When | Use |
|------|-----|
| Shortest path (unweighted) | BFS |
| Level-by-level traversal | BFS |
| Find if path exists | Either (DFS simpler) |
| Cycle detection | DFS |
| Topological sort | DFS (or BFS Kahn's) |
| Connected components | DFS |
| Grid flood fill | Either |

---

## Practice Problems

| Problem | Algorithm | Complexity |
|---------|-----------|------------|
| Number of Islands | DFS flood fill | O(m·n) |
| Clone Graph | DFS with hash map | O(V+E) |
| Pacific Atlantic Water Flow | Multi-source BFS from both coasts | O(m·n) |
| Rotting Oranges | Multi-source BFS | O(m·n) |
| Walls and Gates | Multi-source BFS | O(m·n) |
| Course Schedule | DFS cycle detection | O(V+E) |
| Number of Connected Components | DFS or Union-Find | O(V+E) |
| Redundant Connection | Union-Find | O(n α(n)) |
| Word Ladder | BFS with word transformations | O(M²·N) |
