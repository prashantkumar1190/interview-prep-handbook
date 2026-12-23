---
id: dsa-graphs-union-find
title: Union-Find (Disjoint Set Union)
slug: /dsa/graphs/union-find
track: dsa
prerequisites: []
minutes: 4
tags: []
---

# Union-Find (Disjoint Set Union)

## What It Is

Union-Find tracks which elements belong to the same connected component. It supports two operations efficiently:
- **Find(x):** which group does x belong to?
- **Union(x, y):** merge the groups containing x and y

Classic use cases: detecting cycles in undirected graphs, finding connected components, Kruskal's MST.

---

## Complexity

| Operation | Naive | With path compression + union by rank |
|-----------|-------|---------------------------------------|
| Find | O(n) | O(α(n)) ≈ O(1) amortized |
| Union | O(n) | O(α(n)) ≈ O(1) amortized |
| Space | O(n) | O(n) |

α(n) is the inverse Ackermann function — grows so slowly it's effectively constant for all practical inputs.

---

## Implementation

```java
class UnionFind {
    int[] parent;
    int[] rank;
    int components;

    UnionFind(int n) {
        parent = new int[n];
        rank = new int[n];
        components = n;
        for (int i = 0; i < n; i++) parent[i] = i;  // each node is its own parent
    }

    int find(int x) {
        if (parent[x] != x) {
            parent[x] = find(parent[x]);  // path compression
        }
        return parent[x];
    }

    boolean union(int x, int y) {
        int px = find(x), py = find(y);

        if (px == py) return false;  // already in same component

        // Union by rank — smaller tree goes under larger
        if (rank[px] < rank[py]) { int tmp = px; px = py; py = tmp; }

        parent[py] = px;
        if (rank[px] == rank[py]) rank[px]++;

        components--;
        return true;
    }

    boolean connected(int x, int y) {
        return find(x) == find(y);
    }
}
```

---

## Number of Connected Components

```java
int countComponents(int n, int[][] edges) {
    UnionFind uf = new UnionFind(n);
    for (int[] edge : edges) {
        uf.union(edge[0], edge[1]);
    }
    return uf.components;
}
```

---

## Redundant Connection (Cycle Detection)

The first edge whose endpoints are already in the same component creates a cycle:

```java
int[] findRedundantConnection(int[][] edges) {
    UnionFind uf = new UnionFind(edges.length + 1);  // 1-indexed nodes

    for (int[] edge : edges) {
        if (!uf.union(edge[0], edge[1])) {  // union returns false = already connected
            return edge;                     // this edge creates a cycle
        }
    }

    return new int[]{};
}
```

---

## Accounts Merge

Classic Union-Find on non-integer keys:

```java
// Map-based Union-Find for string keys
String find(Map<String, String> parent, String x) {
    if (!parent.get(x).equals(x)) {
        parent.put(x, find(parent, parent.get(x)));  // path compression
    }
    return parent.get(x);
}

void union(Map<String, String> parent, String x, String y) {
    parent.put(find(parent, x), find(parent, y));
}

List<List<String>> accountsMerge(List<List<String>> accounts) {
    Map<String, String> parent = new HashMap<>();
    Map<String, String> emailToName = new HashMap<>();

    for (List<String> account : accounts) {
        String name = account.get(0);
        for (int i = 1; i < account.size(); i++) {
            String email = account.get(i);
            emailToName.put(email, name);
            parent.putIfAbsent(email, email);
            parent.putIfAbsent(account.get(1), account.get(1));
            union(parent, email, account.get(1));  // union all to first email
        }
    }

    // Group emails by root
    Map<String, List<String>> components = new HashMap<>();
    for (String email : emailToName.keySet()) {
        String root = find(parent, email);
        components.computeIfAbsent(root, k -> new ArrayList<>()).add(email);
    }

    List<List<String>> result = new ArrayList<>();
    for (Map.Entry<String, List<String>> entry : components.entrySet()) {
        List<String> group = entry.getValue();
        Collections.sort(group);
        group.add(0, emailToName.get(entry.getKey()));
        result.add(group);
    }
    return result;
}
```

---

## Minimum Spanning Tree (Kruskal's)

```java
int kruskalMst(int n, int[][] edges) {
    // edges: int[]{weight, u, v}
    Arrays.sort(edges, (a, b) -> a[0] - b[0]);  // sort by weight
    UnionFind uf = new UnionFind(n);
    int mstCost = 0;

    for (int[] edge : edges) {
        if (uf.union(edge[1], edge[2])) {  // only add edge if it connects two components
            mstCost += edge[0];
        }
    }

    return uf.components == 1 ? mstCost : -1;  // -1 if graph disconnected
}
```

---

## When to Use Union-Find vs BFS/DFS

| Union-Find | BFS/DFS |
|------------|---------|
| "Are these two nodes connected?" | "Find the shortest path" |
| "How many components?" | "Find actual path" |
| Dynamic connectivity (edges added over time) | Static graph queries |
| Detecting cycles in undirected graph | Detecting cycles in directed graph |

**Key rule:** Union-Find can't find paths or give you the actual component members in sorted order without extra bookkeeping. Use it when you only need "are these connected?" or "how many components?"

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Number of Connected Components | Union all edges | O(n α(n)) |
| Redundant Connection | First union that returns False | O(n α(n)) |
| Accounts Merge | Union by shared email | O(n log n) sort |
| Satisfiability of Equality Equations | Union equal pairs, check unequal | O(n α(n)) |
| Most Stones Removed | Union by shared row/col | O(n α(n)) |
