---
id: n-queens
title: N-Queens
slug: /dsa/problems/n-queens
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - backtracking
---

# N-Queens

## Problem

Place n queens on an n×n chessboard such that no two queens attack each other (same row, column, or diagonal). Return all distinct solutions, each represented as a list of strings where `'Q'` marks a queen and `'.'` marks an empty square.

## Approach

> **U:** Place n queens on n×n board; no two queens share a row, column, or diagonal; return ALL valid arrangements as board strings; n ≥ 1; each row gets exactly one queen.
> **M:** "Place n items with multi-dimensional constraints" → Backtracking row-by-row, track cols/diag/anti-diag with sets for O(1) conflict check (O(n!))
> **R:** n=4: row=0 try col=1→place; row=1: col=1 blocked(same col); col=0: antiDiag(1+0=1)==(0+1=1) blocked; col=2: diag(1-2=-1)==(0-1=-1) blocked; col=3: diag=1-3=-2 ✓ antiDiag=1+3=4 ✓→place; row=2: ... continue until solutions found; n=4 has 2 solutions ✓ · Edge: n=1 → `[["Q"]]` ✓; n=2,3 → `[]` ✓

**Track columns, diagonals, and anti-diagonals with sets.**

## Solution

```java
public List<List<String>> solveNQueens(int n) {
    List<List<String>> result = new ArrayList<>();
    backtrack(0, n, new HashSet<>(), new HashSet<>(), new HashSet<>(), new int[n], result);
    return result;
}

private void backtrack(int row, int n, Set<Integer> cols, Set<Integer> diag, Set<Integer> antiDiag, int[] queens, List<List<String>> result) {
    if (row == n) {
        List<String> board = new ArrayList<>();
        for (int q : queens) {
            char[] line = new char[n]; Arrays.fill(line, '.'); line[q] = 'Q';
            board.add(new String(line));
        }
        result.add(board);
        return;
    }
    for (int col = 0; col < n; col++) {
        if (cols.contains(col) || diag.contains(row - col) || antiDiag.contains(row + col)) continue;
        cols.add(col); diag.add(row - col); antiDiag.add(row + col);
        queens[row] = col;
        backtrack(row + 1, n, cols, diag, antiDiag, queens, result);
        cols.remove(col); diag.remove(row - col); antiDiag.remove(row + col);
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| N-Queens II | Hard | Same algorithm, return only the count not all boards |
| Valid Sudoku | Medium | Same constraint-satisfaction — multi-dimensional conflict detection |
| Sudoku Solver | Hard | Backtrack to fill empty cells with the same row/col/box constraints |
| Beautiful Arrangement | Medium | Assign numbers to positions with divisibility constraints (smaller n) |
| Grid Illumination | Hard | Multi-cell attack pattern tracking — generalized conflict sets |
