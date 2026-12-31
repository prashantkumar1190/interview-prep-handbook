---
id: valid-sudoku
title: Valid Sudoku
slug: /dsa/problems/valid-sudoku
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Valid Sudoku

## Problem

Determine if a 9×9 Sudoku board is valid. Each row, column, and 3×3 sub-box must contain the digits 1–9 without repetition (empty cells marked `.` are ignored).

## Approach

> **U:** Fixed 9×9 board with digits '1'–'9' or '.'; validate current state only (not solvable, just no repeats); each row, col, and 3×3 box must have no duplicates.
> **M:** "Track seen values per row/col/box" → HashSet with compound string keys (O(1) since fixed 9×9)
> **R:** Row with no duplicates passes; box index formula: `(r/3)*3+(c/3)` maps nine 3×3 boxes to 0–8 ✓ · Edge: same digit in two cells of same box → second `seen.add()` returns false → `false` ✓

## Complexity

O(1) time and space — board size is fixed at 9×9.

## Solution

```java
public boolean isValidSudoku(char[][] board) {
    Set<String> seen = new HashSet<>();
    for (int r = 0; r < 9; r++) {
        for (int c = 0; c < 9; c++) {
            char val = board[r][c];
            if (val == '.') continue;
            int box = (r / 3) * 3 + (c / 3);
            if (!seen.add(val + " row" + r) ||
                !seen.add(val + " col" + c) ||
                !seen.add(val + " box" + box)) {
                return false;
            }
        }
    }
    return true;
}
```

**Box index formula:** `(row / 3) * 3 + (col / 3)` maps each 3×3 box to 0-8.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sudoku Solver | Hard | Same validity rules; backtrack to fill empty cells |
| N-Queens | Hard | Same constraint-satisfaction concept on a chessboard |
| Magic Squares In Grid | Medium | Validate 3×3 sub-grids for a different numerical property |
| Find Valid Matrix Given Row and Column Sums | Medium | Construct a matrix satisfying row/column constraints |
| Check if Every Row and Column Contains All Numbers | Easy | Simpler n×n version without sub-box constraint |
