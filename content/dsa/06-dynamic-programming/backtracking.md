---
id: dsa-dynamic-programming-backtracking
title: Backtracking
slug: /dsa/dynamic-programming/backtracking
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Backtracking

## What It Is

Backtracking is a systematic way to explore all possibilities by building a solution incrementally and abandoning branches that violate constraints.

**Mental model:** decision tree exploration. At each step, try all valid choices. After exploring a choice, undo it (backtrack) and try the next.

```
Decision tree for permutations of [1,2,3]:
         []
       / | \
      1  2  3
     /|  |  |\
    2 3  1   1 2
    | |  |   | |
    3 2  3   2 1
```

---

## The Backtracking Template

```java
void backtrack(List<List<Integer>> result, List<Integer> path, List<Integer> choices, ...) {
    // Base case: solution is complete
    if (isComplete(path)) {
        result.add(new ArrayList<>(path));   // COPY the path
        return;
    }

    for (int choice : choices) {
        if (isValid(choice, path)) {
            path.add(choice);                        // make choice
            backtrack(result, path, updatedChoices, ...);
            path.remove(path.size() - 1);           // undo choice (backtrack)
        }
    }
}
```

---

## Permutations

```java
// Efficient with used[] array
List<List<Integer>> permute(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    boolean[] used = new boolean[nums.length];
    backtrack(nums, used, new ArrayList<>(), result);
    return result;
}

void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> result) {
    if (path.size() == nums.length) {
        result.add(new ArrayList<>(path));
        return;
    }

    for (int i = 0; i < nums.length; i++) {
        if (!used[i]) {
            used[i] = true;
            path.add(nums[i]);
            backtrack(nums, used, path, result);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }
}
```

---

## Combinations

```java
List<List<Integer>> combine(int n, int k) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(1, n, k, new ArrayList<>(), result);
    return result;
}

void backtrack(int start, int n, int k, List<Integer> path, List<List<Integer>> result) {
    if (path.size() == k) {
        result.add(new ArrayList<>(path));
        return;
    }

    // Pruning: need k-path.size() more; can't get enough if start > n-(k-path.size())+1
    for (int i = start; i <= n - (k - path.size()) + 1; i++) {
        path.add(i);
        backtrack(i + 1, n, k, path, result);
        path.remove(path.size() - 1);
    }
}
```

---

## Subsets

```java
List<List<Integer>> subsets(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    result.add(new ArrayList<>());
    backtrack(0, nums, new ArrayList<>(), result);
    return result;
}

void backtrack(int start, int[] nums, List<Integer> path, List<List<Integer>> result) {
    for (int i = start; i < nums.length; i++) {
        path.add(nums[i]);
        result.add(new ArrayList<>(path));
        backtrack(i + 1, nums, path, result);
        path.remove(path.size() - 1);
    }
}
```

---

## Combination Sum (Reuse Allowed)

```java
List<List<Integer>> combinationSum(int[] candidates, int target) {
    List<List<Integer>> result = new ArrayList<>();
    Arrays.sort(candidates);
    backtrack(0, candidates, target, new ArrayList<>(), result);
    return result;
}

void backtrack(int start, int[] candidates, int remaining,
               List<Integer> path, List<List<Integer>> result) {
    if (remaining == 0) {
        result.add(new ArrayList<>(path));
        return;
    }

    for (int i = start; i < candidates.length; i++) {
        if (candidates[i] > remaining) break;  // pruning — sorted, so no point continuing
        path.add(candidates[i]);
        backtrack(i, candidates, remaining - candidates[i], path, result);  // i not i+1 (reuse allowed)
        path.remove(path.size() - 1);
    }
}
```

---

## Subsets II / Permutations II (With Duplicates)

Sort first, then skip over duplicates at the same level of the decision tree:

```java
List<List<Integer>> subsetsWithDup(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    Arrays.sort(nums);
    backtrack(0, nums, new ArrayList<>(), result);
    return result;
}

void backtrack(int start, int[] nums, List<Integer> path, List<List<Integer>> result) {
    result.add(new ArrayList<>(path));

    for (int i = start; i < nums.length; i++) {
        if (i > start && nums[i] == nums[i - 1]) continue;  // skip dup at same level
        path.add(nums[i]);
        backtrack(i + 1, nums, path, result);
        path.remove(path.size() - 1);
    }
}
```

---

## N-Queens

```java
List<List<String>> solveNQueens(int n) {
    List<List<String>> result = new ArrayList<>();
    char[][] board = new char[n][n];
    for (char[] row : board) Arrays.fill(row, '.');
    Set<Integer> cols = new HashSet<>(), posDiag = new HashSet<>(), negDiag = new HashSet<>();

    backtrack(0, n, board, cols, posDiag, negDiag, result);
    return result;
}

void backtrack(int row, int n, char[][] board,
               Set<Integer> cols, Set<Integer> posDiag, Set<Integer> negDiag,
               List<List<String>> result) {
    if (row == n) {
        List<String> solution = new ArrayList<>();
        for (char[] r : board) solution.add(new String(r));
        result.add(solution);
        return;
    }

    for (int col = 0; col < n; col++) {
        if (cols.contains(col) || posDiag.contains(row + col) || negDiag.contains(row - col))
            continue;

        cols.add(col); posDiag.add(row + col); negDiag.add(row - col);
        board[row][col] = 'Q';

        backtrack(row + 1, n, board, cols, posDiag, negDiag, result);

        cols.remove(col); posDiag.remove(row + col); negDiag.remove(row - col);
        board[row][col] = '.';
    }
}
```

---

## Word Search in Grid

```java
boolean exist(char[][] board, String word) {
    int rows = board.length, cols = board[0].length;

    for (int r = 0; r < rows; r++)
        for (int c = 0; c < cols; c++)
            if (dfs(board, word, r, c, 0)) return true;
    return false;
}

boolean dfs(char[][] board, String word, int r, int c, int i) {
    if (i == word.length()) return true;
    if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return false;
    if (board[r][c] != word.charAt(i)) return false;

    char temp = board[r][c];
    board[r][c] = '#';  // mark visited

    boolean found = dfs(board, word, r + 1, c, i + 1) || dfs(board, word, r - 1, c, i + 1) ||
                    dfs(board, word, r, c + 1, i + 1) || dfs(board, word, r, c - 1, i + 1);

    board[r][c] = temp;  // unmark (backtrack)
    return found;
}
```

---

## Backtracking Pruning Tips

1. **Sort the input** — enables early `break` when candidates exceed target
2. **Skip duplicates at the same decision level** — `if i > start and nums[i] == nums[i-1]: continue`
3. **Early termination** — check bounds before recursing
4. **Avoid copying whole arrays** — pass a start index instead of slicing

---

## Practice Problems

| Problem | Key pruning | Complexity |
|---------|-------------|------------|
| Subsets | None needed | O(2^n) |
| Subsets II | Skip dup at same level | O(2^n) |
| Permutations | Used[] array | O(n·n!) |
| Combination Sum | Sort + break early | O(2^target) |
| Combination Sum II | Skip dup + break | O(2^n) |
| N-Queens | Set-based conflict check | O(n!) |
| Word Search | In-place marking | O(m·n·4^L) |
| Palindrome Partitioning | Pre-check palindrome | O(n·2^n) |
