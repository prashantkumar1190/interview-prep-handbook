---
id: subsets
title: Subsets
slug: /dsa/problems/subsets
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Subsets

## Problem

Return all subsets of a unique integer array.

## Approach

> **U:** All elements are distinct integers; return all 2^n subsets including the empty set; order of elements within a subset and order of subsets in result don't matter.
> **M:** "All subsets/combinations" → Backtracking: at each index choose include or skip (O(2^n · n))
> **R:** [1,2,3]: add []✓; i=0 add 1→[1]✓; i=1 add 2→[1,2]✓; i=2 add 3→[1,2,3]✓ back→[1,2]; back→[1]; i=2 add 3→[1,3]✓; back→[1]; back→[]; i=1 add 2→[2]✓; ... all 8 subsets ✓ · Edge: `[]` → `[[]]` ✓; single element → `[[],[x]]` ✓

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subsets II | Medium | Input has duplicates — sort + skip same element at same recursion level |
| Combination Sum | Medium | Pick elements summing to target, elements may be reused |
| Permutations | Medium | Order matters — all n! arrangements, use visited[] |
| Letter Case Permutation | Medium | Characters not integers — toggle letter case at each position |
| Count Subsets with Sum K | Medium | Count (not enumerate) — use DP instead of backtracking |
