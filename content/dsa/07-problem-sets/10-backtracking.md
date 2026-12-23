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

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Subsets](../10-problems/subsets.md) | Medium |
| [Combination Sum](../10-problems/combination-sum.md) | Medium |
| [Permutations](../10-problems/permutations.md) | Medium |
| [Subsets II](../10-problems/subsets-ii.md) | Medium |
| [Combination Sum II](../10-problems/combination-sum-ii.md) | Medium |
| [Word Search](../10-problems/word-search.md) | Medium |
| [Palindrome Partitioning](../10-problems/palindrome-partitioning.md) | Medium |
| [Letter Combinations of a Phone Number](../10-problems/letter-combinations-of-a-phone-number.md) | Medium |
| [N-Queens](../10-problems/n-queens.md) | Hard |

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
