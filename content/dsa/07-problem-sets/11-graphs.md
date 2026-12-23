---
id: dsa-problem-sets-graphs
title: Graphs
slug: /dsa/problem-sets/graphs
track: dsa
prerequisites: []
minutes: 19
tags: []
---

# Graphs

## Core Concepts

**Representations:**
- **Adjacency list:** `Map<Integer, List<Integer>> graph` — most common for sparse graphs
- **Adjacency matrix:** `int[][] adj` — for dense graphs or when edge weights needed

**Two traversal strategies:**
- **BFS** (queue): shortest path in unweighted graph, level-by-level exploration
- **DFS** (recursion or stack): connectivity, cycle detection, topological sort

**Visited tracking:** `boolean[] visited` or `Set<Integer>` — prevents infinite loops in cycles.

---

## Number of Islands

> **U:** 2D grid of '1' (land) and '0' (water); islands are 4-directionally connected; can modify grid in-place to mark visited; return count of distinct islands.
> **M:** "Grid traversal, connected components" → BFS/DFS flood fill marking visited cells (O(m·n))
> **R:** Grid `[["1","1","0"],["0","1","0"],["0","0","1"]]`: (0,0)=1 → BFS floods (0,0),(0,1),(1,1) = 1 island; (2,2)=1 → 1 island → `2` ✓ · Edge: all '0' → `0`; all '1' (fully connected) → `1`

**Problem:** Given a 2D grid of '1's (land) and '0's (water), count the number of islands. An island is surrounded by water and is formed by connecting adjacent land cells horizontally or vertically.

**BFS/DFS flood fill.** When you find a `'1'`, mark the entire island as visited.

```java
public int numIslands(char[][] grid) {
    int islands = 0;
    for (int r = 0; r < grid.length; r++)
        for (int c = 0; c < grid[0].length; c++)
            if (grid[r][c] == '1') { bfs(grid, r, c); islands++; }
    return islands;
}

private void bfs(char[][] grid, int r, int c) {
    Queue<int[]> q = new LinkedList<>();
    q.offer(new int[]{r, c});
    grid[r][c] = '0';
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!q.isEmpty()) {
        int[] cur = q.poll();
        for (int[] d : dirs) {
            int nr = cur[0] + d[0], nc = cur[1] + d[1];
            if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length && grid[nr][nc] == '1') {
                grid[nr][nc] = '0';
                q.offer(new int[]{nr, nc});
            }
        }
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Max Area of Island | Medium | Same flood fill — return max size, not count |
| Surrounded Regions | Medium | BFS from edges; only flip fully enclosed regions |
| Pacific Atlantic Water Flow | Medium | Multi-source BFS from both borders, find intersection |
| Number of Provinces | Medium | Adjacency matrix instead of grid — same union-find logic |
| Walls and Gates | Medium | Multi-source BFS from all gates simultaneously |

---

## Clone Graph

> **U:** Undirected connected graph; each node has val and neighbors list; return deep copy (same structure, all new nodes); no self-loops, no duplicate edges; node may be null.
> **M:** "Graph traversal + map original to clone" → BFS with HashMap<original, clone> (O(V+E))
> **R:** Node 1→[2,4], 2→[1,3]: BFS from 1, create clone(1); process neighbor 2 → create clone(2), wire edge; continue until all nodes cloned ✓ · Edge: `null` input → return `null`

**Problem:** Given a reference to a node in a connected undirected graph, return a deep copy (clone) of the graph. Each node contains a value and a list of its neighbors.

**BFS with a HashMap** mapping original nodes to their clones.

```java
public Node cloneGraph(Node node) {
    if (node == null) return null;
    Map<Node, Node> map = new HashMap<>();
    Queue<Node> q = new LinkedList<>();
    q.offer(node);
    map.put(node, new Node(node.val));
    while (!q.isEmpty()) {
        Node curr = q.poll();
        for (Node neighbor : curr.neighbors) {
            if (!map.containsKey(neighbor)) {
                map.put(neighbor, new Node(neighbor.val));
                q.offer(neighbor);
            }
            map.get(curr).neighbors.add(map.get(neighbor));
        }
    }
    return map.get(node);
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Copy List with Random Pointer | Medium | Same clone+map concept but on a linked list |
| Clone N-ary Tree | Medium | Same BFS clone pattern on N-ary tree nodes |
| Find the Town Judge | Easy | In/out-degree analysis on directed graph |
| Graph Valid Tree | Medium | Check connectivity + acyclicity instead of cloning |

---

## Max Area of Island

> **U:** Grid of 0 (water) and 1 (land); 4-directionally connected; return max island area (cell count); can modify in-place to mark visited; return 0 if no land.
> **M:** "Grid DFS flood fill returning size" → DFS marking visited as 0, accumulate count (O(m·n))
> **R:** Grid `[[0,1,0],[1,1,0],[0,1,0]]`: DFS from (0,1) → visits (0,1),(1,0),(1,1),(2,1) = area 4 → `4` ✓ · Edge: all 0 → `0`; single 1 → `1`

**Problem:** Given a binary 2D grid, return the maximum area of an island (group of connected 1s). Return 0 if there is no island. Each cell connects 4-directionally.

**DFS flood fill returning size.**

```java
public int maxAreaOfIsland(int[][] grid) {
    int maxArea = 0;
    for (int r = 0; r < grid.length; r++)
        for (int c = 0; c < grid[0].length; c++)
            maxArea = Math.max(maxArea, dfs(grid, r, c));
    return maxArea;
}

private int dfs(int[][] grid, int r, int c) {
    if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length || grid[r][c] == 0) return 0;
    grid[r][c] = 0;
    return 1 + dfs(grid, r+1, c) + dfs(grid, r-1, c) + dfs(grid, r, c+1) + dfs(grid, r, c-1);
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands | Medium | Count distinct islands, don't track size |
| Surrounded Regions | Medium | Flip enclosed regions in-place after BFS from borders |
| Coloring a Border | Medium | BFS flood fill that only marks outer border cells |
| Count Sub Islands | Medium | Two-grid flood fill — island in grid2 must fully overlap grid1 |

---

## Pacific Atlantic Water Flow

> **U:** Grid of heights; Pacific touches top/left edges, Atlantic touches bottom/right edges; water flows to equal or lower adjacent cells; return all cells from which water can reach BOTH oceans.
> **M:** "Multi-source BFS from boundaries inward (reverse flow)" → BFS from each ocean's border up-gradient, then intersect (O(m·n))
> **R:** Seed Pacific BFS from top/left borders (flow uphill in reverse); seed Atlantic BFS from bottom/right borders; cells in both visited sets → answer ✓ · Edge: 1×1 grid → `[[0,0]]` (reaches both oceans)

**Problem:** Given an m×n grid of heights, find all cells from which rainwater can flow to both the Pacific Ocean (top/left border) and the Atlantic Ocean (bottom/right border). Water flows to adjacent cells with equal or lower height.

**Two BFS from each ocean, mark reachable cells. Return intersection.**

```java
public List<List<Integer>> pacificAtlantic(int[][] heights) {
    int m = heights.length, n = heights[0].length;
    boolean[][] pac = new boolean[m][n], atl = new boolean[m][n];
    Queue<int[]> pq = new LinkedList<>(), aq = new LinkedList<>();
    for (int i = 0; i < m; i++) { pq.offer(new int[]{i, 0}); pac[i][0] = true; aq.offer(new int[]{i, n-1}); atl[i][n-1] = true; }
    for (int j = 0; j < n; j++) { pq.offer(new int[]{0, j}); pac[0][j] = true; aq.offer(new int[]{m-1, j}); atl[m-1][j] = true; }
    bfs(heights, pq, pac); bfs(heights, aq, atl);
    List<List<Integer>> result = new ArrayList<>();
    for (int r = 0; r < m; r++) for (int c = 0; c < n; c++)
        if (pac[r][c] && atl[r][c]) result.add(Arrays.asList(r, c));
    return result;
}

private void bfs(int[][] h, Queue<int[]> q, boolean[][] visited) {
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!q.isEmpty()) {
        int[] cur = q.poll();
        for (int[] d : dirs) {
            int nr = cur[0]+d[0], nc = cur[1]+d[1];
            if (nr>=0 && nr<h.length && nc>=0 && nc<h[0].length && !visited[nr][nc] && h[nr][nc] >= h[cur[0]][cur[1]]) {
                visited[nr][nc] = true; q.offer(new int[]{nr, nc});
            }
        }
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands | Medium | Single-source flood fill instead of multi-source from borders |
| Surrounded Regions | Medium | Multi-source BFS from borders, flip non-reachable interior cells |
| Swim in Rising Water | Hard | Dijkstra minimax instead of BFS — cost matters |
| Walls and Gates | Medium | Multi-source BFS — spread distance from gates outward |

---

## Rotting Oranges

> **U:** Grid of 0 (empty), 1 (fresh), 2 (rotten); each minute, rotten oranges rot all 4-adjacent fresh ones simultaneously; return min minutes to rot all fresh, or -1 if impossible (isolated fresh orange).
> **M:** "Multi-source BFS — spread from all rotten simultaneously" → BFS level = elapsed minutes (O(m·n))
> **R:** `[[2,1,1],[1,1,0],[0,1,1]]`: enqueue both 2s; min 1: rot (0,1),(1,0); min 2: rot (0,2),(1,1); min 3: rot (2,1); min 4: rot (2,2); fresh=0 → `4` ✓ · Edge: fresh orange at (1,0) surrounded by 0s → `-1`

**Problem:** In a grid of fresh (1) and rotten (2) oranges, every minute each rotten orange rots its 4-adjacent fresh neighbors simultaneously. Return the minimum minutes until no fresh orange remains, or -1 if impossible.

**Multi-source BFS.** Start from all rotten oranges simultaneously.

```java
public int orangesRotting(int[][] grid) {
    int m = grid.length, n = grid[0].length, fresh = 0, minutes = 0;
    Queue<int[]> q = new LinkedList<>();
    for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) {
        if (grid[r][c] == 2) q.offer(new int[]{r, c});
        else if (grid[r][c] == 1) fresh++;
    }
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!q.isEmpty() && fresh > 0) {
        minutes++;
        for (int i = q.size(); i > 0; i--) {
            int[] cur = q.poll();
            for (int[] d : dirs) {
                int nr = cur[0]+d[0], nc = cur[1]+d[1];
                if (nr>=0 && nr<m && nc>=0 && nc<n && grid[nr][nc] == 1) {
                    grid[nr][nc] = 2; fresh--; q.offer(new int[]{nr, nc});
                }
            }
        }
    }
    return fresh == 0 ? minutes : -1;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Walls and Gates | Medium | Same multi-source BFS — fill distances from all gates |
| 01 Matrix | Medium | Multi-source BFS from all 0s, find distance to nearest 0 |
| Shortest Path in Binary Matrix | Medium | Single-source BFS from (0,0) to (n-1,n-1) |
| Nearest Exit from Entrance in Maze | Medium | BFS from entrance, find nearest border cell |

---

## Course Schedule (Cycle Detection)

> **U:** n courses 0..n-1; prerequisites[i]=[a,b] means take b before a; return true if all can be finished; may have no prerequisites; no duplicate edges; could have multiple valid orderings.
> **M:** "Topological sort cycle detection, directed graph" → DFS 3-state: 0=unvisited, 1=in-stack (cycle!), 2=done (O(V+E))
> **R:** `n=2, [[1,0]]`: DFS(0)→state=1; no deps→state=2; DFS(1)→state=1; neighbor 0 is state=2 (safe)→state=2 → `true` ✓ · Edge: `[[1,0],[0,1]]` → DFS(0)→1; DFS(1)→1; neighbor 0 is state=1 → cycle → `false`

**Problem:** Given n courses and a list of prerequisite pairs, determine if it is possible to finish all courses. A pair [a, b] means you must take course b before course a. Return true if no cycle exists in the dependency graph.

**DFS with 3-state visited: 0=unvisited, 1=in-stack (cycle), 2=done.**

```java
public boolean canFinish(int numCourses, int[][] prerequisites) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < numCourses; i++) adj.add(new ArrayList<>());
    for (int[] pre : prerequisites) adj.get(pre[1]).add(pre[0]);
    int[] state = new int[numCourses];  // 0=unvisited, 1=visiting, 2=visited
    for (int i = 0; i < numCourses; i++)
        if (state[i] == 0 && hasCycle(adj, state, i)) return false;
    return true;
}

private boolean hasCycle(List<List<Integer>> adj, int[] state, int node) {
    state[node] = 1;
    for (int neighbor : adj.get(node)) {
        if (state[neighbor] == 1) return true;
        if (state[neighbor] == 0 && hasCycle(adj, state, neighbor)) return true;
    }
    state[node] = 2;
    return false;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Return the actual valid ordering, not just a bool |
| Find Eventual Safe States | Medium | Reverse graph + same 3-state DFS — find non-cycle nodes |
| Parallel Courses | Medium | Topo sort + BFS level counting for minimum semesters |
| Build a Matrix with Conditions | Hard | Two separate topo sorts (rows and cols) combined |

---

## Course Schedule II (Topological Sort)

> **U:** Same setup as Course Schedule; return one valid ordering of all courses, or [] if a cycle exists; multiple valid orderings may exist.
> **M:** "Topological sort with order" → DFS post-order: add node AFTER all its dependencies are visited; reverse at end (O(V+E))
> **R:** `n=4, [[1,0],[2,0],[3,1],[3,2]]`: post-order DFS adds nodes as 0,1,2,3 → reverse → `[0,2,1,3]` (or similar valid order) ✓ · Edge: cycle present → return `[]`

**Problem:** Given n courses and prerequisite pairs, return a valid order to finish all courses. If it is impossible (cycle exists), return an empty array. Multiple valid orderings may exist — return any one.

**Post-order DFS: add node to result AFTER visiting all its neighbors.**

```java
public int[] findOrder(int numCourses, int[][] prerequisites) {
    List<List<Integer>> adj = new ArrayList<>();
    for (int i = 0; i < numCourses; i++) adj.add(new ArrayList<>());
    for (int[] pre : prerequisites) adj.get(pre[1]).add(pre[0]);
    int[] state = new int[numCourses];
    List<Integer> order = new ArrayList<>();
    for (int i = 0; i < numCourses; i++)
        if (state[i] == 0 && !dfs(adj, state, i, order)) return new int[]{};
    int[] result = new int[numCourses];
    for (int i = 0; i < numCourses; i++) result[i] = order.get(numCourses - 1 - i);
    return result;
}

private boolean dfs(List<List<Integer>> adj, int[] state, int node, List<Integer> order) {
    state[node] = 1;
    for (int nb : adj.get(node)) {
        if (state[nb] == 1) return false;
        if (state[nb] == 0 && !dfs(adj, state, nb, order)) return false;
    }
    state[node] = 2;
    order.add(node);
    return true;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule | Medium | Just detect cycle, don't return the ordering |
| Alien Dictionary | Hard | Same topo sort — infer char ordering from sorted word list |
| Sequence Reconstruction | Medium | Verify that only one unique topo sort exists |
| Minimum Height Trees | Medium | Topological sort from leaves inward to find root(s) |

---

## Number of Connected Components in an Undirected Graph

> **U:** n nodes labeled 0..n-1; list of undirected edges; return number of connected components; graph may be disconnected; no self-loops; edges may appear in any order.
> **M:** "Connected components, dynamic merging" → Union-Find with path compression; start with n, decrement each successful union (O(V + E·α(V)))
> **R:** `n=5, [[0,1],[1,2],[3,4]]`: union(0,1)→4; union(1,2)→3; union(3,4)→2; node 4 isolated → `2` ✓ · Edge: no edges → `n`; all connected → `1`

**Problem:** Given n nodes labeled 0 through n-1 and a list of undirected edges, return the number of connected components in the graph.

**Union-Find (Disjoint Set Union) approach.**

```java
public int countComponents(int n, int[][] edges) {
    int[] parent = new int[n];
    for (int i = 0; i < n; i++) parent[i] = i;
    int components = n;
    for (int[] e : edges) {
        int pa = find(parent, e[0]), pb = find(parent, e[1]);
        if (pa != pb) { parent[pa] = pb; components--; }
    }
    return components;
}

private int find(int[] parent, int x) {
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Graph Valid Tree | Medium | n nodes, n-1 edges, no cycle, all connected → valid tree |
| Friend Circles (Number of Provinces) | Medium | Same union-find on adjacency matrix input |
| Accounts Merge | Medium | Union accounts sharing an email, then collect groups |
| Redundant Connection | Medium | Same union-find — detect which edge closes a cycle |

---

## Redundant Connection

> **U:** Undirected graph — n nodes and n edges (tree + exactly one extra edge); return the last edge that creates a cycle; if multiple valid answers, return the one appearing last in the input array; nodes are 1-indexed.
> **M:** "Cycle detection via Union-Find" → process edges in order; if both endpoints share a root → this edge is redundant (O(n·α(n)))
> **R:** `[[1,2],[1,3],[2,3]]`: union(1,2)→ok; union(1,3)→ok; union(2,3)→find(2)=find(3)=1 (same root) → return `[2,3]` ✓ · Edge: `[[1,2],[2,3],[3,1]]` → last edge `[3,1]` forms cycle → `[3,1]`

**Problem:** Given a connected undirected graph with n nodes and n edges (exactly one edge is redundant), find and return the edge that can be removed so the result is a tree. If multiple answers exist, return the last one in the input.

**Union-Find: return the edge that creates a cycle.**

```java
public int[] findRedundantConnection(int[][] edges) {
    int n = edges.length;
    int[] parent = new int[n + 1];
    for (int i = 1; i <= n; i++) parent[i] = i;
    for (int[] e : edges) {
        int pa = find(parent, e[0]), pb = find(parent, e[1]);
        if (pa == pb) return e;
        parent[pa] = pb;
    }
    return new int[]{};
}

private int find(int[] parent, int x) {
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Connected Components | Medium | Count components using the same union-find template |
| Graph Valid Tree | Medium | Check n-1 edges + no cycle = valid tree |
| Redundant Connection II | Hard | Directed graph variant — handle two-parent and cycle cases |
| Most Stones Removed with Same Row or Column | Medium | Union-find grouping stones by shared row/column |

---

## Word Ladder (Hard)

> **U:** Transform beginWord to endWord one char at a time; each intermediate word must exist in wordList; words are equal length, lowercase; each word usable once; return length of shortest sequence (including begin and end); return 0 if no path; endWord must be in wordList.
> **M:** "Shortest path in unweighted word graph" → BFS where each state=word, each edge=one-char substitution (O(M²·N) where M=word length, N=wordList size)
> **R:** `begin="hit", end="cog", list=["hot","dot","dog","lot","log","cog"]`: BFS: hit→hot; hot→dot,lot; dot→dog; dog→cog → sequence length `4` ✓ · Edge: endWord not in wordList → `0` immediately

**Problem:** Given a beginWord, endWord, and a word list, find the length of the shortest transformation sequence from beginWord to endWord, where each step changes exactly one character and every intermediate word must be in the word list. Return 0 if no such sequence exists.

**BFS where each state is a word.** Replace each character and check if it's in the word list.

```java
public int ladderLength(String beginWord, String endWord, List<String> wordList) {
    Set<String> wordSet = new HashSet<>(wordList);
    if (!wordSet.contains(endWord)) return 0;
    Queue<String> q = new LinkedList<>();
    q.offer(beginWord);
    int steps = 1;
    while (!q.isEmpty()) {
        for (int size = q.size(); size > 0; size--) {
            String word = q.poll();
            if (word.equals(endWord)) return steps;
            char[] chars = word.toCharArray();
            for (int i = 0; i < chars.length; i++) {
                char orig = chars[i];
                for (char c = 'a'; c <= 'z'; c++) {
                    chars[i] = c;
                    String next = new String(chars);
                    if (wordSet.contains(next)) { q.offer(next); wordSet.remove(next); }
                }
                chars[i] = orig;
            }
        }
        steps++;
    }
    return 0;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Ladder II | Hard | Return all shortest transformation sequences, not just length |
| Minimum Genetic Mutation | Medium | Same BFS, 4-char strings with only A/C/G/T mutations |
| Open the Lock | Medium | BFS on 4-wheel combo lock state space |
| Jump Game III | Medium | BFS/DFS reachability on array indices |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"BFS vs DFS for finding if a path exists — which should you use?"*
   → Both work for existence. BFS finds the **shortest path** (fewest edges). DFS uses less memory on sparse graphs (O(h) vs O(w)). If the graph is very wide, DFS is better; if path length matters, BFS.

2. *"Union-Find vs BFS for connected components — when to use each?"*
   → Union-Find is better when you're processing edges one at a time (dynamic connectivity). BFS/DFS is better when you have an adjacency list and want a single-pass. Union-Find can handle online queries (is A connected to B?) in near-O(1).

3. *"Topological sort — when does it fail and what does that mean?"*
   → It fails when there's a cycle (DFS detects state=1 → cycle). The 3-state DFS (0/1/2) is essential. Kahn's algorithm (BFS) also detects cycles: if the final order doesn't include all nodes, there's a cycle.

4. *"Pacific Atlantic Water Flow — why do you BFS from the ocean boundaries inward?"*
   → We want cells that can reach BOTH oceans. Instead of doing DFS from each cell (O(m×n) starts each O(m×n) traversal = O(m²×n²)), reverse direction: BFS outward from ocean borders finds all reachable cells in O(m×n) each.

5. *"Can Union-Find detect directed cycles?"*
   → No. Union-Find only works for undirected graphs. For directed cycles, use the DFS 3-state approach.

**Algorithm selector:**

| Need | Algorithm |
|---|---|
| Shortest path (unweighted) | BFS |
| Any path / cycle detection (undirected) | DFS or Union-Find |
| Cycle detection (directed) | DFS 3-state |
| Topological order | DFS post-order or Kahn's BFS |
| Dynamic connectivity | Union-Find |
| All cells reachable from multiple sources | Multi-source BFS |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands II | Hard | Dynamic Union-Find (add islands one by one) |
| Shortest Path in Binary Matrix | Medium | BFS with 8-directional movement |
| Graph Valid Tree | Medium | n-1 edges + no cycle = valid tree |
| Alien Dictionary | Hard | Build graph from adjacent word pairs, topo sort |
| Critical Connections (Bridges) | Hard | Tarjan's algorithm — DFS with low-link values |

---

## Pattern Recognition

```
"Count connected components"           → BFS/DFS from each unvisited node
"Shortest path, unweighted"            → BFS
"Cycle detection, undirected"          → DFS or Union-Find (find same root)
"Cycle detection, directed"            → DFS 3-state (0=unseen, 1=in-stack, 2=done)
"Dependencies / ordering"              → Topological sort (DFS or Kahn's)
"Flow from borders inward"             → BFS from boundary nodes
"Multiple simultaneous BFS sources"    → Multi-source BFS (add all to queue first)
"Dynamic edge merging"                 → Union-Find with path compression
```
