---
id: longest-increasing-subsequence
title: Longest Increasing Subsequence
slug: /dsa/problems/longest-increasing-subsequence
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Longest Increasing Subsequence

## Problem

A subsequence keeps some elements of an array, in their original order, and drops the rest. Return the length of the longest subsequence of `nums` whose values strictly increase from left to right.

## Examples

**Example 1**

```input
nums = [10,9,2,5,3,7,101,18]
```

```output
4
```

Explanation: [2,3,7,101]

**Example 2**

```input
nums = [0,1,0,3,2,3]
```

```output
4
```

## Constraints

- 1 ≤ nums.length ≤ 2500
- −10⁴ ≤ nums[i] ≤ 10⁴

## Approach

> **U:** Array of integers; find length of longest strictly increasing subsequence (not necessarily contiguous); return length; at least 1 element.
> **M:** "Longest valid subsequence" → DP O(n²): dp[i]=LIS ending at index i; patience sort gives O(n log n)
> **R:** `[10,9,2,5,3,7]`: dp=[1,1,1,2,2,3]; max=`3` ✓ · Edge: `[1]`→1; all same values→1 ✓

**`dp[i]` = length of LIS ending at i.** O(n²); patience sort gives O(n log n).

## Solution

```java
public int lengthOfLIS(int[] nums) {
    int[] dp = new int[nums.length];
    Arrays.fill(dp, 1);
    int max = 1;
    for (int i = 1; i < nums.length; i++) {
        for (int j = 0; j < i; j++)
            if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
        max = Math.max(max, dp[i]);
    }
    return max;
}
```

## Starter code

```java starter
class Solution {
    public int lengthOfLIS(int[] nums) {
        // O(n²) DP or O(n log n) patience sorting

        return 0;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.lengthOfLIS(new int[]{10,9,2,5,3,7,101,18})); // 4
        System.out.println(s.lengthOfLIS(new int[]{0,1,0,3,2,3}));          // 4
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Longest Increasing Subsequences | Medium | Count how many LIS exist — DP with count array |
| Russian Doll Envelopes | Hard | 2D LIS — sort by width asc, height desc; LIS on heights |
| Largest Divisible Subset | Medium | LIS variant — subsequence where each pair is divisible |
| Longest Common Subsequence | Medium | LIS between two sequences simultaneously |
| Patience Sorting | Medium | O(n log n) with binary search on tails array |
