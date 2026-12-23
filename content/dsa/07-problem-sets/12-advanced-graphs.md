---
id: dsa-problem-sets-advanced-graphs
title: Advanced Graphs
slug: /dsa/problem-sets/advanced-graphs
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Advanced Graphs

## Core Concepts

**When to use which algorithm:**

| Algorithm | Use Case | Complexity |
|---|---|---|
| Dijkstra | Shortest path, non-negative weights | O((V+E) log V) |
| Bellman-Ford | Shortest path, negative weights / detect negative cycle | O(VE) |
| Prim / Kruskal | Minimum Spanning Tree | O(E log E) |
| Topological Sort | DAG ordering (prerequisite problems) | O(V+E) |
| Hierholzer | Eulerian path / circuit | O(E) |

---

## Reconstruct Itinerary

> **U:** List of airline tickets [from, to]; must use ALL tickets exactly once; start from "JFK"; if multiple valid itineraries exist, return lexicographically smallest; guaranteed at least one valid itinerary exists.
> **M:** "Eulerian path — visit every edge exactly once" → Hierholzer's post-order DFS on sorted (PriorityQueue) adjacency list (O(E log E))
> **R:** Tickets `[["JFK","ATL"],["JFK","SFO"],["ATL","JFK"],["SFO","ATL"]]`: PQ at JFK=[ATL,SFO]; DFS(JFK)→DFS(ATL)→DFS(JFK)→DFS(SFO)→dead end, prepend→["JFK","ATL","JFK","SFO","ATL"] ✓ · Edge: single ticket `[["JFK","A"]]` → `["JFK","A"]`

**Problem:** Given a list of airline tickets represented as [from, to] pairs, reconstruct the itinerary starting from "JFK" using all tickets exactly once. If multiple valid itineraries exist, return the one that is lexicographically smallest.

**Hierholzer's algorithm for Eulerian path.** Build adjacency list (sorted), DFS and append to result when no more outgoing edges.

```java
public List<String> findItinerary(List<List<String>> tickets) {
    Map<String, PriorityQueue<String>> graph = new HashMap<>();
    for (List<String> ticket : tickets) {
        graph.computeIfAbsent(ticket.get(0), k -> new PriorityQueue<>()).offer(ticket.get(1));
    }
    List<String> result = new LinkedList<>();
    dfs("JFK", graph, result);
    return result;
}

private void dfs(String airport, Map<String, PriorityQueue<String>> graph, List<String> result) {
    PriorityQueue<String> neighbors = graph.getOrDefault(airport, new PriorityQueue<>());
    while (!neighbors.isEmpty()) {
        dfs(neighbors.poll(), graph, result);
    }
    ((LinkedList<String>) result).addFirst(airport);  // post-order: add after exhausting outgoing edges
}
```

**Key insight:** We build the path in reverse (post-order) so dead-end airports naturally appear last in the reversed result.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Topological sort on directed graph — no Eulerian constraint |
| Cracking the Safe | Hard | Eulerian circuit on De Bruijn graph — DFS all combinations |
| Valid Arrangement of Pairs | Hard | Eulerian path on arbitrary directed graph — same Hierholzer approach |
| Sequence Reconstruction | Medium | Verify unique topological ordering from given sequences |

---

## Min Cost to Connect All Points (Prim's MST)

> **U:** Array of 2D points; cost between two points = Manhattan distance; connect ALL n points with minimum total cost (always possible, fully connected graph); return that total cost.
> **M:** "Minimum spanning tree, dense graph" → Prim's greedy with min-heap; start from any point; always pick cheapest edge to unvisited node (O(n² log n))
> **R:** 3 points `[[0,0],[2,2],[3,10]]`: dist(0→1)=4, dist(0→2)=13, dist(1→2)=9; MST: pick 0→1 (4), then 1→2 (9), total=13 ✓ · Edge: single point → `0`; two points → their Manhattan distance

**Problem:** Given an array of 2D points, return the minimum cost to connect all points, where the cost between two points is their Manhattan distance. Each pair of points must eventually be connected (directly or indirectly).

**Prim's algorithm:** Greedily grow the MST by always adding the cheapest edge from the current set.

```java
public int minCostConnectPoints(int[][] points) {
    int n = points.length;
    boolean[] inMST = new boolean[n];
    int[] minCost = new int[n];
    Arrays.fill(minCost, Integer.MAX_VALUE);
    minCost[0] = 0;
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{0, 0});  // [cost, node]
    int total = 0;
    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int cost = cur[0], node = cur[1];
        if (inMST[node]) continue;
        inMST[node] = true;
        total += cost;
        for (int next = 0; next < n; next++) {
            if (!inMST[next]) {
                int dist = Math.abs(points[node][0] - points[next][0]) + Math.abs(points[node][1] - points[next][1]);
                heap.offer(new int[]{dist, next});
            }
        }
    }
    return total;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Connecting Cities with Minimum Cost | Medium | Kruskal's on explicit edge list instead of implicit dense graph |
| Find Critical and Pseudo-Critical Edges in MST | Hard | Classify each edge as critical, pseudo-critical, or neither |
| Network Delay Time | Medium | Dijkstra single-source shortest path, not MST |
| Minimum Spanning Tree (Generic) | Medium | Same Kruskal's or Prim's on explicit weighted graph |

---

## Network Delay Time (Dijkstra)

> **U:** Directed weighted graph; edge [u,v,w] = signal travel time; signal sent from node k reaches all nodes; return time for all n nodes to receive; return -1 if any node unreachable; nodes labeled 1..n; weights positive.
> **M:** "Shortest path, non-negative weights" → Dijkstra from source k; answer = max of all shortest distances (O((V+E) log V))
> **R:** `times=[[2,1,1],[2,3,1],[3,4,1]], n=4, k=2`: dist[2]=0; process 2→dist[1]=1,dist[3]=1; process 1,3→dist[4]=2; max dist=2 → `2` ✓ · Edge: node unreachable (not in graph) → `-1`

**Problem:** Given a directed weighted graph with n nodes and a list of travel times, find how long it takes for a signal sent from node k to reach all other nodes. Return -1 if it is impossible for all nodes to receive the signal.

**Dijkstra's algorithm:** Shortest path from source to all nodes.

```java
public int networkDelayTime(int[][] times, int n, int k) {
    Map<Integer, List<int[]>> graph = new HashMap<>();
    for (int[] t : times) graph.computeIfAbsent(t[0], x -> new ArrayList<>()).add(new int[]{t[1], t[2]});

    int[] dist = new int[n + 1];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[k] = 0;

    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{0, k});

    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int d = cur[0], node = cur[1];
        if (d > dist[node]) continue;  // stale entry
        for (int[] neighbor : graph.getOrDefault(node, new ArrayList<>())) {
            int newDist = dist[node] + neighbor[1];
            if (newDist < dist[neighbor[0]]) {
                dist[neighbor[0]] = newDist;
                heap.offer(new int[]{newDist, neighbor[0]});
            }
        }
    }

    int maxDist = 0;
    for (int i = 1; i <= n; i++) {
        if (dist[i] == Integer.MAX_VALUE) return -1;
        maxDist = Math.max(maxDist, dist[i]);
    }
    return maxDist;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Cheapest Flights Within K Stops | Medium | Dijkstra/Bellman-Ford with hop count constraint |
| Path with Minimum Effort | Medium | Dijkstra minimax — minimize max edge weight on path |
| Number of Ways to Arrive at Destination | Medium | Dijkstra + count shortest paths simultaneously |
| Find the City with the Smallest Number of Reachable Neighbors | Medium | Floyd-Warshall all-pairs shortest path |

---

## Swim in Rising Water (Dijkstra / Binary Search)

> **U:** n×n grid where `grid[r][c]` = elevation (permutation of 0..n²-1); at time t, can swim in cells with elevation ≤ t; move 4-directionally; find minimum t to travel from (0,0) to (n-1,n-1).
> **M:** "Minimum bottleneck path (minimax — min of max elevation)" → Modified Dijkstra where cost=max elevation on path so far (O(n² log n))
> **R:** Grid `[[0,2],[1,3]]`: path (0,0)→(0,1)→(1,1): max(0,2,3)=3; path (0,0)→(1,0)→(1,1): max(0,1,3)=3; answer → `3` ✓ · Edge: n=1 → return `grid[0][0]`

**Problem:** In an n×n grid where each cell has a unique elevation, find the minimum time t such that you can travel from the top-left to the bottom-right. At time t, you can only enter cells with elevation ≤ t.

**Modified Dijkstra:** Treat each cell's value as the cost. Find min-max path from (0,0) to (n-1,n-1).

```java
public int swimInWater(int[][] grid) {
    int n = grid.length;
    int[][] dist = new int[n][n];
    for (int[] row : dist) Arrays.fill(row, Integer.MAX_VALUE);
    dist[0][0] = grid[0][0];
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{grid[0][0], 0, 0});
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int t = cur[0], r = cur[1], c = cur[2];
        if (r == n-1 && c == n-1) return t;
        if (t > dist[r][c]) continue;
        for (int[] d : dirs) {
            int nr = r+d[0], nc = c+d[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                int newT = Math.max(t, grid[nr][nc]);
                if (newT < dist[nr][nc]) { dist[nr][nc] = newT; heap.offer(new int[]{newT, nr, nc}); }
            }
        }
    }
    return -1;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path with Minimum Effort | Medium | Same minimax Dijkstra — minimize max height difference between cells |
| Minimum Cost to Reach Destination in Time | Hard | DP with time constraint + Dijkstra hybrid |
| Pacific Atlantic Water Flow | Medium | Multi-source BFS from borders, no minimax needed |
| Trapping Rain Water II | Hard | 3D elevation map — min-heap BFS from borders inward |

---

## Alien Dictionary (Topological Sort)

> **U:** Array of words sorted in an alien alphabet; derive character ordering from adjacent word comparisons (first differing char); return one valid char ordering; return "" if contradiction (cycle) or invalid input (longer word before its prefix); multiple valid answers accepted.
> **M:** "Build dependency graph from word pairs → topological sort" → Kahn's BFS on char ordering graph; cycle or remaining chars → return "" (O(total characters))
> **R:** `["wrt","wrf","er","ett","rftt"]`: wrt/wrf → t<f; wrf/er → w<e; er/ett → r<t; ett/rftt → e<r; topo sort → `"wertf"` ✓ · Edge: `["abc","ab"]` (longer before its prefix) → `""`

**Problem:** Given a sorted list of words in an alien language, derive the order of the alphabet characters. Return a string of unique characters in the inferred order, or "" if no valid order exists (cycle or invalid input like a longer word preceding its own prefix).

**Build ordering graph from adjacent words.** Find first differing character between consecutive words to establish ordering.

```java
public String alienOrder(String[] words) {
    Map<Character, Set<Character>> adj = new HashMap<>();
    Map<Character, Integer> inDegree = new HashMap<>();
    for (String w : words) for (char c : w.toCharArray()) { inDegree.put(c, 0); adj.put(c, new HashSet<>()); }

    for (int i = 0; i < words.length - 1; i++) {
        String w1 = words[i], w2 = words[i+1];
        if (w1.length() > w2.length() && w1.startsWith(w2)) return "";
        for (int j = 0; j < Math.min(w1.length(), w2.length()); j++) {
            if (w1.charAt(j) != w2.charAt(j)) {
                if (!adj.get(w1.charAt(j)).contains(w2.charAt(j))) {
                    adj.get(w1.charAt(j)).add(w2.charAt(j));
                    inDegree.merge(w2.charAt(j), 1, Integer::sum);
                }
                break;
            }
        }
    }

    Queue<Character> q = new LinkedList<>();
    for (char c : inDegree.keySet()) if (inDegree.get(c) == 0) q.offer(c);
    StringBuilder result = new StringBuilder();
    while (!q.isEmpty()) {
        char c = q.poll(); result.append(c);
        for (char nb : adj.get(c)) { inDegree.merge(nb, -1, Integer::sum); if (inDegree.get(nb) == 0) q.offer(nb); }
    }
    return result.length() == inDegree.size() ? result.toString() : "";
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Same topological sort — explicit edge list instead of word comparisons |
| Sequence Reconstruction | Medium | Verify that only one unique topological order exists |
| Minimum Height Trees | Medium | Topological sort from leaves inward to find root(s) |
| Sort Items by Groups Respecting Dependencies | Hard | Two-level topological sort (items + groups) |

---

## Cheapest Flights Within K Stops (Bellman-Ford variant)

> **U:** n cities, directed weighted flights [from,to,price]; find cheapest price from src to dst with at most k stops (k+1 edges); return -1 if no such route; prices positive; at most one flight between any pair in one direction.
> **M:** "Shortest path with hop limit" → Modified Bellman-Ford: relax edges exactly k+1 rounds; use per-round copy to prevent intra-round chaining (O(k·E))
> **R:** `flights=[[0,1,100],[1,2,100],[0,2,500]], src=0, dst=2, k=1`: round 1: 0→1: tmp[1]=100; 0→2: tmp[2]=500; round 2: 1→2: tmp[2]=min(500,200)=200 → `200` ✓ · Edge: no path within k stops → `-1`; k=0 means direct flight only

**Problem:** Given n cities, a list of directed flights with prices, and integers src, dst, and k, find the cheapest price to fly from src to dst with at most k stops. Return -1 if no such route exists.

**Modified Bellman-Ford:** Relax edges exactly k+1 times. Use a copy of distances per round to prevent chaining within a round.

```java
public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
    int[] prices = new int[n];
    Arrays.fill(prices, Integer.MAX_VALUE);
    prices[src] = 0;

    for (int i = 0; i <= k; i++) {
        int[] tmp = Arrays.copyOf(prices, n);
        for (int[] f : flights) {
            int from = f[0], to = f[1], price = f[2];
            if (prices[from] != Integer.MAX_VALUE && prices[from] + price < tmp[to]) {
                tmp[to] = prices[from] + price;
            }
        }
        prices = tmp;
    }
    return prices[dst] == Integer.MAX_VALUE ? -1 : prices[dst];
}
```

**Why copy:** Without copying, an edge relaxed in round i could be used again within the same round (chain reaction), violating the "at most k stops" constraint.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Network Delay Time | Medium | Dijkstra — no hop constraint, just minimize total time |
| Minimum Cost to Reach Destination in Time | Hard | DP with explicit time constraint instead of hop count |
| Find the Cheapest K Flights Problem | Medium | Dijkstra with (cost, stops) state — O((V+E) log V) alternative |
| Jump Game VII | Medium | BFS with range jumps — reachability, not cost |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Dijkstra vs Bellman-Ford — when do you pick each?"*
   → Dijkstra: non-negative weights only, O((V+E) log V). Bellman-Ford: handles negative edges, O(V×E). Bellman-Ford also detects negative cycles (if distance still decreases after V-1 rounds). For the K-stops problem, Bellman-Ford is preferred because we naturally bound to k+1 rounds.

2. *"Reconstruct Itinerary — why post-order and why insert at front?"*
   → Hierholzer's algorithm for Eulerian path: a node with no more outgoing edges must go at the end of the path. Post-order DFS appends to the front, building the path backwards. Using `LinkedList.addFirst` gives O(1) insertion vs O(n) for ArrayList.

3. *"Min Cost to Connect All Points — why Prim's instead of Kruskal's?"*
   → Both give O(n² log n) for dense graphs. Prim's works without sorting all edges first, using a greedy heap. For the Manhattan distance graph (fully connected), Kruskal requires generating all O(n²) edges first; Prim's lazily discovers them.

4. *"Alien Dictionary — what happens if two characters have no defined order?"*
   → Any valid topological ordering works — they're independent. If the result has fewer chars than the full alphabet (or fewer than seen in the input), there's a cycle → return "".

5. *"Swim in Rising Water — why model as Dijkstra instead of BFS?"*
   → BFS finds shortest path by hops. Here the "cost" is the max elevation on a path (minimax), not the sum. Dijkstra's greedy (always expand the min-cost frontier) correctly finds the minimum bottleneck path.

**Algorithm complexity summary:**

| Algorithm | Time | Space | Use Case |
|---|---|---|---|
| Dijkstra | O((V+E) log V) | O(V) | Non-negative weights, shortest path |
| Bellman-Ford | O(V×E) | O(V) | Negative edges, detect neg. cycles |
| Prim's MST | O(E log V) | O(V) | Minimum spanning tree |
| Kruskal's MST | O(E log E) | O(V) | MST when edges sorted |
| Hierholzer | O(V+E) | O(E) | Eulerian path/circuit |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path with Minimum Effort | Medium | Dijkstra minimax (min of max edge weight) |
| Minimum Spanning Tree (Generic) | Medium | Prim's or Kruskal's |
| Find the City with Fewest Reachable Neighbors | Medium | Floyd-Warshall or Dijkstra from each node |
| Course Schedule III | Hard | Greedy with max-heap (maximize courses taken) |
| Parallel Courses II | Hard | Bitmask DP on topological order |

---

## Pattern Recognition

```
"Shortest path, weighted non-negative"   → Dijkstra min-heap
"Shortest path, negative edges"          → Bellman-Ford
"Exactly k hops / stops"                 → Bellman-Ford, one round per hop
"Connect all points, min total cost"     → Prim's or Kruskal's MST
"Eulerian path / visit every edge once"  → Hierholzer's post-order DFS
"Find valid topological order"           → DFS or Kahn's BFS
"All-pairs shortest path"                → Floyd-Warshall O(V³)
```
