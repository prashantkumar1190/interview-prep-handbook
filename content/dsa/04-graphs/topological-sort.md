---
id: dsa-graphs-topological-sort
title: Topological Sort
slug: /dsa/graphs/topological-sort
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Topological Sort

## What It Is

Topological sort orders nodes in a DAG (directed acyclic graph) such that for every directed edge `u → v`, node `u` appears before `v` in the ordering.

**Only possible on DAGs** — a cycle makes topological sort impossible.

**Use cases:**
- Course prerequisites (take A before B)
- Task scheduling (task A must complete before B starts)
- Build systems (compile module A before B that depends on it)
- Package dependency resolution

---

## Two Algorithms

### Kahn's Algorithm (BFS-based)

**Intuition:** repeatedly remove nodes with no incoming edges.

```java
List<Integer> topoSortKahn(int n, int[][] edges) {
    Map<Integer, List<Integer>> graph = new HashMap<>();
    int[] inDegree = new int[n];
    for (int i = 0; i < n; i++) graph.put(i, new ArrayList<>());

    for (int[] e : edges) {
        graph.get(e[0]).add(e[1]);
        inDegree[e[1]]++;
    }

    // Start with all nodes that have no prerequisites
    Deque<Integer> queue = new ArrayDeque<>();
    for (int i = 0; i < n; i++) {
        if (inDegree[i] == 0) queue.offer(i);
    }

    List<Integer> order = new ArrayList<>();
    while (!queue.isEmpty()) {
        int node = queue.poll();
        order.add(node);
        for (int neighbor : graph.get(node)) {
            if (--inDegree[neighbor] == 0) queue.offer(neighbor);
        }
    }

    // If order doesn't contain all nodes, a cycle exists
    return order.size() == n ? order : new ArrayList<>();
}
```

### DFS-based (Post-order)

**Intuition:** DFS visits all dependencies before marking a node done. Reverse post-order = topological order.

```java
List<Integer> topoSortDfs(int n, int[][] edges) {
    Map<Integer, List<Integer>> graph = new HashMap<>();
    for (int i = 0; i < n; i++) graph.put(i, new ArrayList<>());
    for (int[] e : edges) graph.get(e[0]).add(e[1]);

    boolean[] visited = new boolean[n];
    List<Integer> result = new ArrayList<>();

    for (int i = 0; i < n; i++) {
        if (!visited[i]) dfsHelper(i, graph, visited, result);
    }

    Collections.reverse(result);
    return result;
}

void dfsHelper(int node, Map<Integer, List<Integer>> graph,
               boolean[] visited, List<Integer> result) {
    visited[node] = true;
    for (int neighbor : graph.get(node)) {
        if (!visited[neighbor]) dfsHelper(neighbor, graph, visited, result);
    }
    result.add(node);  // add AFTER all dependents are added
}
```

---

## Course Schedule I (Can you finish?)

```java
boolean canFinish(int numCourses, int[][] prerequisites) {
    Map<Integer, List<Integer>> graph = new HashMap<>();
    for (int i = 0; i < numCourses; i++) graph.put(i, new ArrayList<>());
    for (int[] p : prerequisites) {
        graph.get(p[1]).add(p[0]);  // p[1] must come before p[0]
    }

    // 0 = unvisited, 1 = in current path (cycle!), 2 = done
    int[] state = new int[numCourses];

    for (int i = 0; i < numCourses; i++) {
        if (!dfs(i, graph, state)) return false;
    }
    return true;
}

boolean dfs(int node, Map<Integer, List<Integer>> graph, int[] state) {
    if (state[node] == 1) return false;  // cycle
    if (state[node] == 2) return true;   // already processed

    state[node] = 1;
    for (int dep : graph.get(node)) {
        if (!dfs(dep, graph, state)) return false;
    }
    state[node] = 2;
    return true;
}
```

## Course Schedule II (Return order)

```java
int[] findOrder(int numCourses, int[][] prerequisites) {
    Map<Integer, List<Integer>> graph = new HashMap<>();
    for (int i = 0; i < numCourses; i++) graph.put(i, new ArrayList<>());
    for (int[] p : prerequisites) {
        graph.get(p[1]).add(p[0]);
    }

    int[] state = new int[numCourses];
    List<Integer> order = new ArrayList<>();

    for (int i = 0; i < numCourses; i++) {
        if (!dfs(i, graph, state, order)) return new int[0];
    }

    Collections.reverse(order);
    return order.stream().mapToInt(Integer::intValue).toArray();
}

boolean dfs(int node, Map<Integer, List<Integer>> graph, int[] state, List<Integer> order) {
    if (state[node] == 1) return false;
    if (state[node] == 2) return true;

    state[node] = 1;
    for (int dep : graph.get(node)) {
        if (!dfs(dep, graph, state, order)) return false;
    }
    state[node] = 2;
    order.add(node);
    return true;
}
```

---

## Alien Dictionary

Build ordering from sorted words, then topological sort:

```java
String alienOrder(String[] words) {
    Map<Character, Set<Character>> graph = new LinkedHashMap<>();
    Map<Character, Integer> inDegree = new LinkedHashMap<>();

    // Every character is a node
    for (String word : words) {
        for (char c : word.toCharArray()) {
            graph.putIfAbsent(c, new LinkedHashSet<>());
            inDegree.putIfAbsent(c, 0);
        }
    }

    // Compare adjacent words to get ordering constraints
    for (int i = 0; i < words.length - 1; i++) {
        String w1 = words[i], w2 = words[i + 1];
        int minLen = Math.min(w1.length(), w2.length());

        // Edge case: w1 is a prefix of w2 but longer → invalid
        if (w1.length() > w2.length() && w1.substring(0, minLen).equals(w2)) {
            return "";
        }

        for (int j = 0; j < minLen; j++) {
            char a = w1.charAt(j), b = w2.charAt(j);
            if (a != b) {
                if (!graph.get(a).contains(b)) {
                    graph.get(a).add(b);
                    inDegree.merge(b, 1, Integer::sum);
                }
                break;
            }
        }
    }

    // Kahn's topological sort
    Deque<Character> queue = new ArrayDeque<>();
    for (char c : inDegree.keySet()) {
        if (inDegree.get(c) == 0) queue.offer(c);
    }

    StringBuilder result = new StringBuilder();
    while (!queue.isEmpty()) {
        char c = queue.poll();
        result.append(c);
        for (char neighbor : graph.get(c)) {
            if (inDegree.merge(neighbor, -1, Integer::sum) == 0) {
                queue.offer(neighbor);
            }
        }
    }

    return result.length() == graph.size() ? result.toString() : "";
}
```

---

## Kahn's vs DFS

| | Kahn's (BFS) | DFS Post-order |
|--|-------------|---------------|
| Cycle detection | `len(order) < n` after loop | Coloring (0/1/2 state) |
| Order produced | Lexicographically earliest (with priority queue) | One valid topological order |
| Intuition | "Remove nodes with no prerequisites" | "Dependencies before dependents" |
| Implementation | Easier to remember, more explicit | Concise but subtle |

For interviews, Kahn's is usually cleaner for problems that give you prerequisites.

---

## Practice Problems

| Problem | Algorithm | Complexity |
|---------|-----------|------------|
| Course Schedule I | DFS cycle detection | O(V+E) |
| Course Schedule II | DFS or Kahn's | O(V+E) |
| Alien Dictionary | Kahn's on character graph | O(C) where C = total chars |
| Sequence Reconstruction | Kahn's + uniqueness check | O(V+E) |
| Minimum Height Trees | Kahn's from leaves inward | O(n) |
