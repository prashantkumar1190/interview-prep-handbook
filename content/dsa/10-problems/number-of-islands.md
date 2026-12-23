---
id: number-of-islands
title: Number of Islands
slug: /dsa/problems/number-of-islands
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - graphs
---

# Number of Islands

## Problem

`grid` is an `m x n` map where `'1'` is land and `'0'` is water. Land cells that touch horizontally or vertically belong to the same island, and everything outside the grid counts as water. Return how many islands the map contains.

## Examples

**Example 1**

```input
grid = [["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]
```

```output
1
```

**Example 2**

```input
grid = [["1","1","0","0","0"],["1","1","0","0","0"],["0","0","1","0","0"],["0","0","0","1","1"]]
```

```output
3
```

## Constraints

- m == grid.length, n == grid[i].length
- 1 ≤ m, n ≤ 300

## Hints

1. DFS/BFS from every '1' cell you haven't visited yet, sinking (marking '0') as you go.
2. Each time you kick off a DFS from an unvisited '1', increment the island count.
3. Alternatively, Union-Find: union adjacent land cells, count distinct components.

## Approach

> **U:** 2D grid of '1' (land) and '0' (water); islands are 4-directionally connected; can modify grid in-place to mark visited; return count of distinct islands.
> **M:** "Grid traversal, connected components" → BFS/DFS flood fill marking visited cells (O(m·n))
> **R:** Grid `[["1","1","0"],["0","1","0"],["0","0","1"]]`: (0,0)=1 → BFS floods (0,0),(0,1),(1,1) = 1 island; (2,2)=1 → 1 island → `2` ✓ · Edge: all '0' → `0`; all '1' (fully connected) → `1`

**BFS/DFS flood fill.** When you find a `'1'`, mark the entire island as visited.

## Complexity

- Time: O(m×n)
- Space: O(m×n) for call stack

## Solution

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

## Starter code

```java starter
class Solution {
    public int numIslands(char[][] grid) {
        int count = 0;
        for (int i = 0; i < grid.length; i++) {
            for (int j = 0; j < grid[0].length; j++) {
                if (grid[i][j] == '1') {
                    dfs(grid, i, j);
                    count++;
                }
            }
        }
        return count;
    }

    private void dfs(char[][] grid, int r, int c) {
        // Base case + mark visited + 4-directional DFS

    }

    public static void main(String[] args) {
        Solution s = new Solution();
        char[][] grid1 = {
            {'1','1','1','1','0'},
            {'1','1','0','1','0'},
            {'1','1','0','0','0'},
            {'0','0','0','0','0'}};
        System.out.println(s.numIslands(grid1)); // 1
        char[][] grid2 = {
            {'1','1','0','0','0'},
            {'1','1','0','0','0'},
            {'0','0','1','0','0'},
            {'0','0','0','1','1'}};
        System.out.println(s.numIslands(grid2)); // 3
    }
}
```

## Follow-ups

- What if the grid wraps around (toroidal)?
- Max area of island instead of count (LC 695).
- Count enclaved land (LC 1020).

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Max Area of Island | Medium | Same flood fill — return max size, not count |
| Surrounded Regions | Medium | BFS from edges; only flip fully enclosed regions |
| Pacific Atlantic Water Flow | Medium | Multi-source BFS from both borders, find intersection |
| Number of Provinces | Medium | Adjacency matrix instead of grid — same union-find logic |
| Walls and Gates | Medium | Multi-source BFS from all gates simultaneously |
