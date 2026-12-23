---
id: dsa-problem-sets-backtracking
title: Backtracking
slug: /dsa/problem-sets/backtracking
track: dsa
prerequisites: []
minutes: 17
tags: []
---

# Backtracking

## Core Concept

Backtracking explores all possible paths by building candidates incrementally and abandoning paths that can't lead to a valid solution.

**Template:**
```java
void backtrack(result, currentState, ...) {
    if (baseCase) { result.add(copy of currentState); return; }
    for (each choice) {
        make choice;
        backtrack(result, updatedState, ...);
        undo choice;         // <-- this is the "backtrack"
    }
}
```

**Key distinction from brute force:** Pruning — cutting off branches early instead of evaluating every leaf.

---

## Subsets

> **U:** All elements are distinct integers; return all 2^n subsets including the empty set; order of elements within a subset and order of subsets in result don't matter.
> **M:** "All subsets/combinations" → Backtracking: at each index choose include or skip (O(2^n · n))
> **R:** [1,2,3]: add []✓; i=0 add 1→[1]✓; i=1 add 2→[1,2]✓; i=2 add 3→[1,2,3]✓ back→[1,2]; back→[1]; i=2 add 3→[1,3]✓; back→[1]; back→[]; i=1 add 2→[2]✓; ... all 8 subsets ✓ · Edge: `[]` → `[[]]` ✓; single element → `[[],[x]]` ✓

**Problem:** Return all subsets of a unique integer array.

```java
public List<List<Integer>> subsets(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, 0, new ArrayList<>(), result);
    return result;
}

private void backtrack(int[] nums, int start, List<Integer> current, List<List<Integer>> result) {
    result.add(new ArrayList<>(current));  // add at every node, not just leaves
    for (int i = start; i < nums.length; i++) {
        current.add(nums[i]);
        backtrack(nums, i + 1, current, result);
        current.remove(current.size() - 1);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subsets II | Medium | Input has duplicates — sort + skip same element at same recursion level |
| Combination Sum | Medium | Pick elements summing to target, elements may be reused |
| Permutations | Medium | Order matters — all n! arrangements, use visited[] |
| Letter Case Permutation | Medium | Characters not integers — toggle letter case at each position |
| Count Subsets with Sum K | Medium | Count (not enumerate) — use DP instead of backtracking |

---

## Combination Sum

> **U:** Distinct positive candidates; can reuse the same element unlimited times; return all unique combinations summing to target; combinations are unordered ([2,3] same as [3,2]).
> **M:** "Combinations with reuse allowed" → Backtracking with same index `i` (not `i+1`) to allow repetition (O(2^target / min_candidate))
> **R:** candidates=[2,3], target=4: path=[2]→[2,2]→remaining=0 ADD [2,2]✓; back→[2]; [2,3]→remaining=-1 fail; back→[]; [3]→[3]→remaining=1→[3,3]→remaining=-2 fail; result=[[2,2]] ✓ · Edge: no valid combo → [] ✓; target equals single candidate → [[x]] ✓

**Problem:** Given an array of distinct positive integers (candidates) and a target integer, return all unique combinations where the chosen numbers sum to target. Each number may be used an unlimited number of times.

**Elements may be reused; pass same index `i` (not `i+1`) to allow repetition.**

```java
public List<List<Integer>> combinationSum(int[] candidates, int target) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(candidates, 0, target, new ArrayList<>(), result);
    return result;
}

private void backtrack(int[] cands, int start, int remaining, List<Integer> current, List<List<Integer>> result) {
    if (remaining == 0) { result.add(new ArrayList<>(current)); return; }
    if (remaining < 0) return;
    for (int i = start; i < cands.length; i++) {
        current.add(cands[i]);
        backtrack(cands, i, remaining - cands[i], current, result);  // i, not i+1
        current.remove(current.size() - 1);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum II | Medium | Each candidate used once; duplicates in input — sort + skip |
| Combination Sum III | Medium | Exactly k numbers from 1–9 summing to target |
| Subsets | Medium | No sum constraint — enumerate all 2^n subsets |
| Coin Change | Medium | DP: minimize coin count instead of enumerating combos |
| Partition Equal Subset Sum | Medium | DP: check if any subset sums to target/2 |

---

## Permutations

> **U:** All elements are distinct integers; return all n! permutations; every element used exactly once; output order doesn't matter; elements can be negative.
> **M:** "All permutations of distinct elements" → Backtracking with `used[]` boolean array, pick any unused element at each step (O(n!))
> **R:** [1,2,3]: pick 1→[1]; pick 2→[1,2]; pick 3→[1,2,3]✓; back→[1,2]; pick 1(used),2(used) done; back→[1]; pick 3→[1,3]; pick 2→[1,3,2]✓; ... all 6 permutations ✓ · Edge: `[1]` → `[[1]]` ✓; two elements → `[[1,2],[2,1]]` ✓

**Problem:** Given an array of distinct integers, return all possible permutations. You can return the answer in any order. Each element must appear in every permutation exactly once.

**Elements can appear in any order; track used elements with a boolean array.**

```java
public List<List<Integer>> permute(int[] nums) {
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);
    return result;
}

private void backtrack(int[] nums, boolean[] used, List<Integer> current, List<List<Integer>> result) {
    if (current.size() == nums.length) { result.add(new ArrayList<>(current)); return; }
    for (int i = 0; i < nums.length; i++) {
        if (used[i]) continue;
        used[i] = true;
        current.add(nums[i]);
        backtrack(nums, used, current, result);
        current.remove(current.size() - 1);
        used[i] = false;
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Permutations II | Medium | Input has duplicates — sort + skip same element at same level |
| Next Permutation | Medium | Find the next lexicographic permutation in-place (no backtracking) |
| Permutation in String | Medium | Sliding window to check if any permutation of p exists in s |
| K-th Permutation Sequence | Hard | Math/factoradic — find the kth permutation directly without generating all |
| Beautiful Arrangement | Medium | Permutation where position and value satisfy a divisibility constraint |

---

## Subsets II (with Duplicates)

> **U:** Array MAY contain duplicates; each element used at most once per subset; result must have no duplicate subsets; sort input first to group duplicates.
> **M:** "All subsets with duplicate input" → Sort + backtracking + skip `nums[i] == nums[i-1]` at same recursion depth (O(2^n · n))
> **R:** [1,2,2] sorted: add []✓; i=0 add 1→[1]✓; i=1 add 2→[1,2]✓; i=2 add 2→[1,2,2]✓; back; i=2: i>start(2>1) && nums[2]==nums[1]→SKIP; back→[1]✓; back; i=1 add 2→[2]✓; i=2 add 2→[2,2]✓; result=[[],[1],[1,2],[1,2,2],[2],[2,2]] ✓ · Edge: all same e.g.[1,1,1] → [[],[1],[1,1],[1,1,1]] ✓

**Problem:** Given an integer array nums that may contain duplicates, return all possible subsets (the power set). The solution set must not contain duplicate subsets. Sort the input before backtracking to group duplicates.

**Sort first. Skip duplicate elements at the same recursion depth.**

```java
public List<List<Integer>> subsetsWithDup(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> result = new ArrayList<>();
    backtrack(nums, 0, new ArrayList<>(), result);
    return result;
}

private void backtrack(int[] nums, int start, List<Integer> current, List<List<Integer>> result) {
    result.add(new ArrayList<>(current));
    for (int i = start; i < nums.length; i++) {
        if (i > start && nums[i] == nums[i - 1]) continue;  // skip dup at same level
        current.add(nums[i]);
        backtrack(nums, i + 1, current, result);
        current.remove(current.size() - 1);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subsets | Medium | No duplicates in input — simpler, no skip logic needed |
| Combination Sum II | Medium | Same sort + skip-dup pattern but constrained to target sum |
| Permutations II | Medium | Same skip-duplicate approach applied to permutations |
| Find All Duplicates in an Array | Medium | Detect duplicates differently — sign flip O(1) space |
| Unique Paths III | Hard | Grid backtracking with visit-once constraint, different domain |

---

## Combination Sum II (with Duplicates)

> **U:** Candidates may contain duplicates; each element used at most ONCE; return all unique combinations summing to target; sort input first; output must have no duplicate combinations.
> **M:** "Combinations with duplicates, each used once" → Sort + backtrack(i+1) + skip `cands[i]==cands[i-1]` at same level (O(2^n))
> **R:** candidates=[1,1,2], target=2: sort→[1,1,2]; path=[]: i=0(1)→rem=1; i=1(1)→[1,1] rem=0 ADD✓; back; i=2(2)→rem=-1 fail; back→[]; i=1(1): i=1>start=0 && 1==1→SKIP; i=2(2)→rem=0 ADD [2]✓; result=[[1,1],[2]] ✓ · Edge: no valid combo → [] ✓; target < min element → [] ✓

**Problem:** Given a collection of candidate numbers (may contain duplicates) and a target number, return all unique combinations where the candidates sum to target. Each candidate may only be used once in the combination.

**Sort + skip duplicates at same level + each element used once.**

```java
public List<List<Integer>> combinationSum2(int[] candidates, int target) {
    Arrays.sort(candidates);
    List<List<Integer>> result = new ArrayList<>();
    backtrack(candidates, 0, target, new ArrayList<>(), result);
    return result;
}

private void backtrack(int[] cands, int start, int remaining, List<Integer> current, List<List<Integer>> result) {
    if (remaining == 0) { result.add(new ArrayList<>(current)); return; }
    for (int i = start; i < cands.length; i++) {
        if (i > start && cands[i] == cands[i - 1]) continue;
        if (cands[i] > remaining) break;
        current.add(cands[i]);
        backtrack(cands, i + 1, remaining - cands[i], current, result);
        current.remove(current.size() - 1);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum | Medium | Same pattern but elements may be reused (pass `i` not `i+1`) |
| Combination Sum III | Medium | Exactly k numbers from 1–9 — no duplicates in input |
| Subsets II | Medium | Same sort + skip-dup logic but no sum constraint |
| Coin Change | Medium | DP: minimize number of coins (count not enumerate) |
| Partition Equal Subset Sum | Medium | DP: check if subset sums to half — boolean not enumeration |

---

## Word Search

> **U:** Grid of characters (may have duplicates); find if word exists as a path of adjacent (non-diagonal) cells; each cell used at most once per path; word must be contiguous; grid is not modified in final output.
> **M:** "Path existence on grid, no revisit" → DFS backtracking with in-place `'#'` visited marking, restore after (O(m·n·4^L))
> **R:** board=[["A","B"],["C","D"]], word="ABD": start (0,0)='A'=word[0]✓ mark '#'; go right(0,1)='B'=word[1]✓ mark '#'; go down(1,1)='D'=word[2]✓ → return true ✓ (restore marks on backtrack) · Edge: word longer than total cells → false ✓; word = single char → scan for it ✓

**Problem:** Given a 2D grid of characters and a string word, return true if word exists in the grid as a connected path of adjacent (horizontally or vertically) cells, where each cell may be used at most once.

**DFS on board with visited marking.**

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Search II | Hard | Multiple words simultaneously — Trie prunes dead paths early |
| Number of Islands | Medium | DFS/BFS on grid but counts components, no target path |
| Surrounded Regions | Medium | Mark reachable cells from border via DFS, then flip interiors |
| Unique Paths III | Hard | Must visit EVERY cell exactly once — stricter than Word Search |
| Path with Maximum Gold | Medium | Maximize sum along path; same in-place mark and restore pattern |

---

## Palindrome Partitioning

> **U:** Partition string s so EVERY substring is a palindrome; return all valid partitioning schemes; every scheme must cover the entire string; single characters are always palindromes.
> **M:** "Partition into valid groups" → Backtracking: try each prefix, check if palindrome, recurse on remainder (O(n·2^n))
> **R:** s="aab": try "a"(palin✓)→recurse "ab": try "a"✓→recurse "b"→ADD["a","a","b"]✓; try "ab"(not palin)→skip; try "aa"(palin✓)→recurse "b"→ADD["aa","b"]✓; try "aab"(not palin)→skip; result=[["a","a","b"],["aa","b"]] ✓ · Edge: single char → `[["x"]]` ✓; all same "aaa" → 4 partitions ✓

**Problem:** Given a string s, partition it such that every substring of the partition is a palindrome. Return all possible palindrome partitioning of s.

```java
public List<List<String>> partition(String s) {
    List<List<String>> result = new ArrayList<>();
    backtrack(s, 0, new ArrayList<>(), result);
    return result;
}

private void backtrack(String s, int start, List<String> current, List<List<String>> result) {
    if (start == s.length()) { result.add(new ArrayList<>(current)); return; }
    for (int end = start + 1; end <= s.length(); end++) {
        String sub = s.substring(start, end);
        if (isPalin(sub)) {
            current.add(sub);
            backtrack(s, end, current, result);
            current.remove(current.size() - 1);
        }
    }
}

private boolean isPalin(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) if (s.charAt(l++) != s.charAt(r--)) return false;
    return true;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindrome Partitioning II | Hard | Minimum cuts (not all partitions) — DP is better than backtracking |
| Word Break | Medium | Partition string into dictionary words — check each prefix |
| Restore IP Addresses | Medium | Partition into exactly 4 valid segments with numeric constraints |
| Generate Parentheses | Medium | Backtrack but generate strings, not partitions of an existing string |
| Unique Binary Search Trees II | Medium | Structural enumeration — all BST shapes for 1..n |

---

## Letter Combinations of a Phone Number

> **U:** Input is a string of digits 2-9; each digit maps to 2-4 letters (standard phone keypad); return all possible letter combinations; empty input → empty list (not list with empty string); no digit 0 or 1.
> **M:** "Enumerate combinations from multiple sets" → Backtracking: at each digit pick one letter, recurse on next digit (O(4^n · n))
> **R:** digits="23": digit 2→{a,b,c}, digit 3→{d,e,f}; pick 'a': recurse on '3'→"ad"✓"ae"✓"af"✓; pick 'b'→"bd"✓"be"✓"bf"✓; pick 'c'→"cd"✓"ce"✓"cf"✓; return all 9 ✓ · Edge: `""` → `[]` ✓; single digit "2" → `["a","b","c"]` ✓

**Problem:** Given a string containing digits from 2-9, return all possible letter combinations that the number could represent on a phone keypad. Return an empty list if the input is empty.

```java
private static final String[] KEYS = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};

public List<String> letterCombinations(String digits) {
    if (digits.isEmpty()) return new ArrayList<>();
    List<String> result = new ArrayList<>();
    backtrack(digits, 0, new StringBuilder(), result);
    return result;
}

private void backtrack(String digits, int idx, StringBuilder current, List<String> result) {
    if (idx == digits.length()) { result.add(current.toString()); return; }
    for (char c : KEYS[digits.charAt(idx) - '0'].toCharArray()) {
        current.append(c);
        backtrack(digits, idx + 1, current, result);
        current.deleteCharAt(current.length() - 1);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum | Medium | Pick numbers summing to target (pick-or-skip per element, not per digit) |
| Permutations | Medium | Same enumerate-all structure but elements not keyed to fixed sets |
| Generate Parentheses | Medium | Enumerate strings via backtrack with open/close count constraints |
| Binary Watch | Easy | Pick k bits from two sets (hours/minutes) — same multi-set enumeration |
| Generalized Abbreviation | Medium | At each character: keep it or abbreviate it — similar recursive branching |

---

## N-Queens (Hard)

> **U:** Place n queens on n×n board; no two queens share a row, column, or diagonal; return ALL valid arrangements as board strings; n ≥ 1; each row gets exactly one queen.
> **M:** "Place n items with multi-dimensional constraints" → Backtracking row-by-row, track cols/diag/anti-diag with sets for O(1) conflict check (O(n!))
> **R:** n=4: row=0 try col=1→place; row=1: col=1 blocked(same col); col=0: antiDiag(1+0=1)==(0+1=1) blocked; col=2: diag(1-2=-1)==(0-1=-1) blocked; col=3: diag=1-3=-2 ✓ antiDiag=1+3=4 ✓→place; row=2: ... continue until solutions found; n=4 has 2 solutions ✓ · Edge: n=1 → `[["Q"]]` ✓; n=2,3 → `[]` ✓

**Problem:** Place n queens on an n×n chessboard such that no two queens attack each other (same row, column, or diagonal). Return all distinct solutions, each represented as a list of strings where `'Q'` marks a queen and `'.'` marks an empty square.

**Track columns, diagonals, and anti-diagonals with sets.**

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| N-Queens II | Hard | Same algorithm, return only the count not all boards |
| Valid Sudoku | Medium | Same constraint-satisfaction — multi-dimensional conflict detection |
| Sudoku Solver | Hard | Backtrack to fill empty cells with the same row/col/box constraints |
| Beautiful Arrangement | Medium | Assign numbers to positions with divisibility constraints (smaller n) |
| Grid Illumination | Hard | Multi-cell attack pattern tracking — generalized conflict sets |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"What's the time complexity of backtracking in general?"*
   → Depends on the branching factor b and depth d: O(b^d). Pruning reduces average case dramatically but worst-case stays exponential. Always qualify: "exponential worst-case, pruned in practice."

2. *"Subsets with duplicates — why sort first?"*
   → Sorting groups duplicates together so the skip condition (`nums[i] == nums[i-1]`) works. Without sorting, the same value might appear non-adjacently and the skip would miss some.

3. *"Combination Sum — unlimited reuse vs Combination Sum II (each used once). What changes in the recursion?"*
   → Unlimited: recurse with `i` (same index allowed). Limited: recurse with `i+1` (move forward). Sort + skip-dup handles Combination Sum II's duplicates.

4. *"N-Queens diagonal detection — why `row - col` for diagonal and `row + col` for anti-diagonal?"*
   → All cells on the same main diagonal share the same `row - col` value. All cells on the same anti-diagonal share the same `row + col` value. Using sets gives O(1) conflict detection.

5. *"How many solutions does N-Queens have for N=8? How would an interviewer use this?"*
   → 92 solutions. They might ask you to count vs. list, or ask for the first solution — stopping early is a valid optimization (early return once you find one).

**Complexity and pruning:**

| Algorithm | Worst Case | With Pruning |
|---|---|---|
| Subsets | O(2^n) | Same (no pruning possible) |
| Permutations | O(n!) | Less with visited set |
| Combination Sum | O(n^(T/min)) | Cut branches when sum > target |
| N-Queens | O(n!) | ~O(n!) but heavily pruned |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindrome Partitioning | Medium | DFS cut + isPalindrome check |
| Restore IP Addresses | Medium | Backtrack with segment count constraint |
| Generate Parentheses | Medium | Track open/close count, prune invalid |
| Path Sum III | Medium | DFS with prefix sum (not pure backtracking) |
| Expression Add Operators | Hard | Insert +/-/× between digits, track value + last term |

---

## Pattern Recognition

```
"All subsets / combinations"        → Backtrack(start, pick or skip)
"All permutations"                  → Backtrack with visited set
"Avoid duplicates in result"        → Sort + skip if nums[i] == nums[i-1] at same level
"Can reuse elements"                → Recurse with same i, not i+1
"Place n items with constraints"    → N-Queens style (track conflict sets per dimension)
"Partition into valid groups"       → Try splitting + validate each part
```

**Diagonal key:** cells on the same diagonal share `row - col`; cells on the same anti-diagonal share `row + col`.
