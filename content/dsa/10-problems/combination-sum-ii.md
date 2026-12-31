---
id: combination-sum-ii
title: Combination Sum II
slug: /dsa/problems/combination-sum-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Combination Sum II

## Problem

Given a collection of candidate numbers (may contain duplicates) and a target number, return all unique combinations where the candidates sum to target. Each candidate may only be used once in the combination.

## Approach

> **U:** Candidates may contain duplicates; each element used at most ONCE; return all unique combinations summing to target; sort input first; output must have no duplicate combinations.
> **M:** "Combinations with duplicates, each used once" → Sort + backtrack(i+1) + skip `cands[i]==cands[i-1]` at same level (O(2^n))
> **R:** candidates=[1,1,2], target=2: sort→[1,1,2]; path=[]: i=0(1)→rem=1; i=1(1)→[1,1] rem=0 ADD✓; back; i=2(2)→rem=-1 fail; back→[]; i=1(1): i=1>start=0 && 1==1→SKIP; i=2(2)→rem=0 ADD [2]✓; result=[[1,1],[2]] ✓ · Edge: no valid combo → [] ✓; target < min element → [] ✓

**Sort + skip duplicates at same level + each element used once.**

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum | Medium | Same pattern but elements may be reused (pass `i` not `i+1`) |
| Combination Sum III | Medium | Exactly k numbers from 1–9 — no duplicates in input |
| Subsets II | Medium | Same sort + skip-dup logic but no sum constraint |
| Coin Change | Medium | DP: minimize number of coins (count not enumerate) |
| Partition Equal Subset Sum | Medium | DP: check if subset sums to half — boolean not enumeration |
