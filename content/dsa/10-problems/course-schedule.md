---
id: course-schedule
title: Course Schedule
slug: /dsa/problems/course-schedule
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - graphs
---

# Course Schedule

## Problem

There are `numCourses` courses, numbered from 0. Each pair `prerequisites[i] = [a, b]` says course `b` has to be finished before course `a`. Return `true` if some order lets you take every course, which is possible exactly when the prerequisites contain no cycle.

## Examples

**Example 1**

```input
numCourses = 2, prerequisites = [[1,0]]
```

```output
true
```

Explanation: Take 0, then 1

**Example 2**

```input
numCourses = 2, prerequisites = [[1,0],[0,1]]
```

```output
false
```

Explanation: Cycle: 0→1→0

## Constraints

- 1 ≤ numCourses ≤ 2000
- 0 ≤ prerequisites.length ≤ 5000

## Approach

> **U:** n courses 0..n-1; prerequisites[i]=[a,b] means take b before a; return true if all can be finished; may have no prerequisites; no duplicate edges; could have multiple valid orderings.
> **M:** "Topological sort cycle detection, directed graph" → DFS 3-state: 0=unvisited, 1=in-stack (cycle!), 2=done (O(V+E))
> **R:** `n=2, [[1,0]]`: DFS(0)→state=1; no deps→state=2; DFS(1)→state=1; neighbor 0 is state=2 (safe)→state=2 → `true` ✓ · Edge: `[[1,0],[0,1]]` → DFS(0)→1; DFS(1)→1; neighbor 0 is state=1 → cycle → `false`

**DFS with 3-state visited: 0=unvisited, 1=in-stack (cycle), 2=done.**

## Solution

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

## Starter code

```java starter
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < numCourses; i++) adj.add(new ArrayList<>());
        for (int[] pre : prerequisites) adj.get(pre[0]).add(pre[1]);
        // 0=unvisited, 1=visiting, 2=visited
        int[] state = new int[numCourses];
        for (int i = 0; i < numCourses; i++) {
            if (hasCycle(adj, state, i)) return false;
        }
        return true;
    }

    private boolean hasCycle(List<List<Integer>> adj, int[] state, int node) {
        // DFS cycle detection
        return false;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.canFinish(2, new int[][]{{1,0}}));       // true
        System.out.println(s.canFinish(2, new int[][]{{1,0},{0,1}})); // false
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Return the actual valid ordering, not just a bool |
| Find Eventual Safe States | Medium | Reverse graph + same 3-state DFS — find non-cycle nodes |
| Parallel Courses | Medium | Topo sort + BFS level counting for minimum semesters |
| Build a Matrix with Conditions | Hard | Two separate topo sorts (rows and cols) combined |
