---
id: word-search
title: Word Search
slug: /dsa/problems/word-search
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Word Search

## Problem

Given a 2D grid of characters and a string word, return true if word exists in the grid as a connected path of adjacent (horizontally or vertically) cells, where each cell may be used at most once.

## Approach

> **U:** Grid of characters (may have duplicates); find if word exists as a path of adjacent (non-diagonal) cells; each cell used at most once per path; word must be contiguous; grid is not modified in final output.
> **M:** "Path existence on grid, no revisit" → DFS backtracking with in-place `'#'` visited marking, restore after (O(m·n·4^L))
> **R:** board=[["A","B"],["C","D"]], word="ABD": start (0,0)='A'=word[0]✓ mark '#'; go right(0,1)='B'=word[1]✓ mark '#'; go down(1,1)='D'=word[2]✓ → return true ✓ (restore marks on backtrack) · Edge: word longer than total cells → false ✓; word = single char → scan for it ✓

**DFS on board with visited marking.**

## Solution

```java
public boolean exist(char[][] board, String word) {
    int m = board.length, n = board[0].length;
    for (int i = 0; i < m; i++)
        for (int j = 0; j < n; j++)
            if (dfs(board, word, i, j, 0)) return true;
    return false;
}

private boolean dfs(char[][] board, String word, int r, int c, int idx) {
    if (idx == word.length()) return true;
    if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;
    if (board[r][c] != word.charAt(idx)) return false;
    char tmp = board[r][c];
    board[r][c] = '#';
    boolean found = dfs(board, word, r+1, c, idx+1) || dfs(board, word, r-1, c, idx+1)
                 || dfs(board, word, r, c+1, idx+1) || dfs(board, word, r, c-1, idx+1);
    board[r][c] = tmp;
    return found;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Search II | Hard | Multiple words simultaneously — Trie prunes dead paths early |
| Number of Islands | Medium | DFS/BFS on grid but counts components, no target path |
| Surrounded Regions | Medium | Mark reachable cells from border via DFS, then flip interiors |
| Unique Paths III | Hard | Must visit EVERY cell exactly once — stricter than Word Search |
| Path with Maximum Gold | Medium | Maximize sum along path; same in-place mark and restore pattern |
