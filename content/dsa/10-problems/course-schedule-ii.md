---
id: course-schedule-ii
title: Course Schedule II
slug: /dsa/problems/course-schedule-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Course Schedule II

## Problem

Given n courses and prerequisite pairs, return a valid order to finish all courses. If it is impossible (cycle exists), return an empty array. Multiple valid orderings may exist — return any one.

## Approach

> **U:** Same setup as Course Schedule; return one valid ordering of all courses, or [] if a cycle exists; multiple valid orderings may exist.
> **M:** "Topological sort with order" → DFS post-order: add node AFTER all its dependencies are visited; reverse at end (O(V+E))
> **R:** `n=4, [[1,0],[2,0],[3,1],[3,2]]`: post-order DFS adds nodes as 0,1,2,3 → reverse → `[0,2,1,3]` (or similar valid order) ✓ · Edge: cycle present → return `[]`

**Post-order DFS: add node to result AFTER visiting all its neighbors.**

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule | Medium | Just detect cycle, don't return the ordering |
| Alien Dictionary | Hard | Same topo sort — infer char ordering from sorted word list |
| Sequence Reconstruction | Medium | Verify that only one unique topo sort exists |
| Minimum Height Trees | Medium | Topological sort from leaves inward to find root(s) |
