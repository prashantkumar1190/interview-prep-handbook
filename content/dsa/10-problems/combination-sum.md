---
id: combination-sum
title: Combination Sum
slug: /dsa/problems/combination-sum
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Combination Sum

## Problem

Given an array of distinct positive integers (candidates) and a target integer, return all unique combinations where the chosen numbers sum to target. Each number may be used an unlimited number of times.

## Approach

> **U:** Distinct positive candidates; can reuse the same element unlimited times; return all unique combinations summing to target; combinations are unordered ([2,3] same as [3,2]).
> **M:** "Combinations with reuse allowed" → Backtracking with same index `i` (not `i+1`) to allow repetition (O(2^target / min_candidate))
> **R:** candidates=[2,3], target=4: path=[2]→[2,2]→remaining=0 ADD [2,2]✓; back→[2]; [2,3]→remaining=-1 fail; back→[]; [3]→[3]→remaining=1→[3,3]→remaining=-2 fail; result=[[2,2]] ✓ · Edge: no valid combo → [] ✓; target equals single candidate → [[x]] ✓

**Elements may be reused; pass same index `i` (not `i+1`) to allow repetition.**

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum II | Medium | Each candidate used once; duplicates in input — sort + skip |
| Combination Sum III | Medium | Exactly k numbers from 1–9 summing to target |
| Subsets | Medium | No sum constraint — enumerate all 2^n subsets |
| Coin Change | Medium | DP: minimize coin count instead of enumerating combos |
| Partition Equal Subset Sum | Medium | DP: check if any subset sums to target/2 |
