---
id: subsets-ii
title: Subsets II
slug: /dsa/problems/subsets-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Subsets II

## Problem

Given an integer array nums that may contain duplicates, return all possible subsets (the power set). The answer must not list the same subset twice: two subsets holding the same values, in any order, count as one. Return them in any order.

## Approach

> **U:** Array MAY contain duplicates; each element used at most once per subset; result must have no duplicate subsets; sort input first to group duplicates.
> **M:** "All subsets with duplicate input" → Sort + backtracking + skip `nums[i] == nums[i-1]` at same recursion depth (O(2^n · n))
> **R:** [1,2,2] sorted: add []✓; i=0 add 1→[1]✓; i=1 add 2→[1,2]✓; i=2 add 2→[1,2,2]✓; back; i=2: i>start(2>1) && nums[2]==nums[1]→SKIP; back→[1]✓; back; i=1 add 2→[2]✓; i=2 add 2→[2,2]✓; result=[[],[1],[1,2],[1,2,2],[2],[2,2]] ✓ · Edge: all same e.g.[1,1,1] → [[],[1],[1,1],[1,1,1]] ✓

**Sort first. Skip duplicate elements at the same recursion depth.**

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subsets | Medium | No duplicates in input — simpler, no skip logic needed |
| Combination Sum II | Medium | Same sort + skip-dup pattern but constrained to target sum |
| Permutations II | Medium | Same skip-duplicate approach applied to permutations |
| Find All Duplicates in an Array | Medium | Detect duplicates differently — sign flip O(1) space |
| Unique Paths III | Hard | Grid backtracking with visit-once constraint, different domain |
