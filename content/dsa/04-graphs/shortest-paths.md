---
id: dsa-graphs-shortest-paths
title: Shortest Paths
slug: /dsa/graphs/shortest-paths
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Shortest Paths

## What It Is

Shortest path algorithms find the minimum-cost path between nodes in a graph. The right algorithm depends on:
- **Weighted or unweighted?**
- **Negative weights?**
- **Single source or all pairs?**

---

## Algorithm Decision Tree

```
Unweighted graph (or all weights = 1)?
  → BFS  (O(V+E))

Weighted, non-negative weights?
  → Dijkstra  (O((V+E) log V))

Weighted, negative weights (no negative cycles)?
  → Bellman-Ford  (O(V·E))

All pairs shortest paths?
  → Floyd-Warshall  (O(V³))
```

---

## BFS — Unweighted Shortest Path

Already covered in bfs-dfs.md. BFS is optimal when all edges cost 1.

```java
int shortestPathBfs(Map<Integer, List<Integer>> graph, int start, int target) {
    Deque<int[]> queue = new ArrayDeque<>();  // [node, dist]
    Set<Integer> visited = new HashSet<>();
    queue.offer(new int[]{start, 0});
    visited.add(start);
    while (!queue.isEmpty()) {
        int[] curr = queue.poll();
        int node = curr[0], dist = curr[1];
        if (node == target) return dist;
        for (int neighbor : graph.getOrDefault(node, Collections.emptyList())) {
            if (!visited.contains(neighbor)) {
                visited.add(neighbor);
                queue.offer(new int[]{neighbor, dist + 1});
            }
        }
    }
    return -1;
}
```

---

## Dijkstra — Non-Negative Weights

**Key idea:** always process the node with the smallest known distance next. Use a min-heap.

```java
int[] dijkstra(Map<Integer, List<int[]>> graph, int n, int start) {
    // graph: node -> [[neighbor, weight], ...]
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[start] = 0;

    PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a[0] - b[0]); // (distance, node)
    pq.offer(new int[]{0, start});

    while (!pq.isEmpty()) {
        int[] curr = pq.poll();
        int d = curr[0], node = curr[1];

        if (d > dist[node]) continue;  // outdated entry

        for (int[] edge : graph.getOrDefault(node, Collections.emptyList())) {
            int neighbor = edge[0], weight = edge[1];
            int newDist = dist[node] + weight;
            if (newDist < dist[neighbor]) {
                dist[neighbor] = newDist;
                pq.offer(new int[]{newDist, neighbor});
            }
        }
    }

    return dist;
}
```

**Why skip stale entries?** Java's `PriorityQueue` doesn't support decrease-key, so we may push duplicate entries. Skip any entry where `d > dist[node]`.

---

## Network Delay Time (Dijkstra application)

```java
int networkDelayTime(int[][] times, int n, int k) {
    // times: [[u, v, w], ...]
    Map<Integer, List<int[]>> graph = new HashMap<>();
    for (int i = 1; i <= n; i++) graph.put(i, new ArrayList<>());
    for (int[] t : times) graph.get(t[0]).add(new int[]{t[1], t[2]});

    int[] dist = dijkstra(graph, n + 1, k);

    // Time for all nodes to receive = max distance
    int result = 0;
    for (int i = 1; i <= n; i++) {
        if (dist[i] == Integer.MAX_VALUE) return -1;
        result = Math.max(result, dist[i]);
    }
    return result;
}
```

---

## Swim in Rising Water (Dijkstra on grid)

```java
int swimInWater(int[][] grid) {
    int n = grid.length;
    int[][] dist = new int[n][n];
    for (int[] row : dist) Arrays.fill(row, Integer.MAX_VALUE);
    dist[0][0] = grid[0][0];

    PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a[0] - b[0]); // (cost, row, col)
    pq.offer(new int[]{grid[0][0], 0, 0});

    int[][] dirs = {{0,1},{0,-1},{1,0},{-1,0}};
    while (!pq.isEmpty()) {
        int[] curr = pq.poll();
        int d = curr[0], r = curr[1], c = curr[2];

        if (r == n - 1 && c == n - 1) return d;
        if (d > dist[r][c]) continue;

        for (int[] dir : dirs) {
            int nr = r + dir[0], nc = c + dir[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                int newD = Math.max(d, grid[nr][nc]);  // bottleneck path
                if (newD < dist[nr][nc]) {
                    dist[nr][nc] = newD;
                    pq.offer(new int[]{newD, nr, nc});
                }
            }
        }
    }
    return -1;
}
```

---

## Bellman-Ford — Negative Weights

**Key idea:** relax all edges V-1 times. If a Vth relaxation still improves, there's a negative cycle.

```java
int[] bellmanFord(int n, int[][] edges, int start) {
    // edges: [[u, v, weight]]
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[start] = 0;

    for (int i = 0; i < n - 1; i++) {
        for (int[] edge : edges) {
            int u = edge[0], v = edge[1], w = edge[2];
            if (dist[u] != Integer.MAX_VALUE && dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
            }
        }
    }

    // Check for negative cycles
    for (int[] edge : edges) {
        int u = edge[0], v = edge[1], w = edge[2];
        if (dist[u] != Integer.MAX_VALUE && dist[u] + w < dist[v]) {
            return null;  // negative cycle exists
        }
    }

    return dist;
}
```

**Complexity:** O(V·E) — much slower than Dijkstra.

---

## Cheapest Flights Within K Stops (Bellman-Ford variant)

```java
int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[src] = 0;

    for (int i = 0; i <= k; i++) {   // at most k+1 edges (k stops)
        int[] temp = dist.clone();    // use previous iteration's values
        for (int[] f : flights) {
            int u = f[0], v = f[1], price = f[2];
            if (dist[u] != Integer.MAX_VALUE && dist[u] + price < temp[v]) {
                temp[v] = dist[u] + price;
            }
        }
        dist = temp;
    }

    return dist[dst] == Integer.MAX_VALUE ? -1 : dist[dst];
}
```

The `temp = dist.copy()` is critical — prevents using updates from the current relaxation round (ensures exactly k+1 edges per path).

---

## Complexity Comparison

| Algorithm | Complexity | Weights | Use when |
|-----------|-----------|---------|----------|
| BFS | O(V+E) | Unweighted | All edges cost 1 |
| Dijkstra | O((V+E) log V) | Non-negative | Standard weighted shortest path |
| Bellman-Ford | O(V·E) | Any (detects negative cycles) | Negative weights |
| Floyd-Warshall | O(V³) | Any | All pairs shortest paths |

---

## Practice Problems

| Problem | Algorithm | Key insight |
|---------|-----------|-------------|
| Network Delay Time | Dijkstra | Single source, non-negative |
| Cheapest Flights Within K Stops | Bellman-Ford | K constraint = limited relaxations |
| Swim in Rising Water | Dijkstra | Cost = max on path |
| Path with Minimum Effort | Dijkstra | Cost = max edge on path |
| Path with Maximum Probability | Modified Dijkstra | Multiply probabilities, use max-heap |
| Find the City With Smallest Neighbors | Floyd-Warshall | All pairs |
