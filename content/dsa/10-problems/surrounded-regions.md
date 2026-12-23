---
id: surrounded-regions
title: Surrounded Regions
slug: /dsa/problems/surrounded-regions
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Surrounded Regions

## Problem

Given a board of 'X' and 'O' cells, capture every region of 'O's that is completely surrounded by 'X's by flipping those 'O's to 'X'. A region that touches the edge of the board is not surrounded and stays as it is.

## Approach

> **U:** m × n board of 'X' and 'O'; a region of 'O's (4-directionally connected) is captured, i.e. flipped to 'X', only if no cell of it touches the border; modify the board in place; return nothing.
> **M:** "Which regions are NOT enclosed?" → flood fill from every border 'O' and mark it safe; flip everything else (O(m·n))
> **R:** Board `[[X,X,X,X],[X,O,O,X],[X,X,O,X],[X,O,X,X]]`: the only border 'O' is (3,1), so mark it safe; the inner 'O's at (1,1),(1,2),(2,2) never get marked → flip to 'X'; restore (3,1) → bottom-row 'O' survives ✓ · Edge: a 1 × n board → every cell is on the border → nothing flips ✓

Turn the question around: find the 'O's that can reach the border. Run a DFS from every 'O' on the border and mark each connected 'O' with a temporary `'#'`. Then sweep the board once: any remaining `'O'` was never reached, so it is enclosed and becomes `'X'`; every `'#'` goes back to `'O'`.

## Complexity

O(m·n) time; O(m·n) recursion depth in the worst case (a snake-shaped region). Switch the DFS to an explicit queue if the board can be large.

## Solution

```java
public void solve(char[][] board) {
    int m = board.length, n = board[0].length;
    for (int r = 0; r < m; r++) { mark(board, r, 0); mark(board, r, n - 1); }
    for (int c = 0; c < n; c++) { mark(board, 0, c); mark(board, m - 1, c); }
    for (int r = 0; r < m; r++)
        for (int c = 0; c < n; c++)
            board[r][c] = board[r][c] == '#' ? 'O' : 'X';
}

private void mark(char[][] board, int r, int c) {   // border-connected 'O' → '#'
    if (r < 0 || c < 0 || r >= board.length || c >= board[0].length || board[r][c] != 'O') return;
    board[r][c] = '#';
    mark(board, r + 1, c); mark(board, r - 1, c);
    mark(board, r, c + 1); mark(board, r, c - 1);
}
```
