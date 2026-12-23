---
id: permutations
title: Permutations
slug: /dsa/problems/permutations
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Permutations

## Problem

Given an array of distinct integers, return all possible permutations. You can return the answer in any order. Each element must appear in every permutation exactly once.

## Approach

> **U:** All elements are distinct integers; return all n! permutations; every element used exactly once; output order doesn't matter; elements can be negative.
> **M:** "All permutations of distinct elements" → Backtracking with `used[]` boolean array, pick any unused element at each step (O(n!))
> **R:** [1,2,3]: pick 1→[1]; pick 2→[1,2]; pick 3→[1,2,3]✓; back→[1,2]; pick 1(used),2(used) done; back→[1]; pick 3→[1,3]; pick 2→[1,3,2]✓; ... all 6 permutations ✓ · Edge: `[1]` → `[[1]]` ✓; two elements → `[[1,2],[2,1]]` ✓

**Elements can appear in any order; track used elements with a boolean array.**

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Permutations II | Medium | Input has duplicates — sort + skip same element at same level |
| Next Permutation | Medium | Find the next lexicographic permutation in-place (no backtracking) |
| Permutation in String | Medium | Sliding window to check if any permutation of p exists in s |
| K-th Permutation Sequence | Hard | Math/factoradic — find the kth permutation directly without generating all |
| Beautiful Arrangement | Medium | Permutation where position and value satisfy a divisibility constraint |
