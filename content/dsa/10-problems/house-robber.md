---
id: house-robber
title: House Robber
slug: /dsa/problems/house-robber
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# House Robber

## Problem

`nums[i]` is the amount of cash in house `i` along a street. You can take the cash from any set of houses as long as no two of them are next to each other. Return the largest total you can collect.

## Examples

**Example 1**

```input
nums = [1,2,3,1]
```

```output
4
```

Explanation: Rob house 1 (1) + house 3 (3) = 4

**Example 2**

```input
nums = [2,7,9,3,1]
```

```output
12
```

Explanation: Rob house 1+3+5 = 2+9+1 = 12

## Constraints

- 1 ≤ nums.length ≤ 100
- 0 ≤ nums[i] ≤ 400

## Hints

1. At each house, you choose: rob it (can't rob previous) or skip it (take prev best).
2. dp[i] = max(dp[i-1], dp[i-2] + nums[i]).
3. You only need the last two values, so use two variables instead of an array.

## Approach

> **U:** Array of non-negative ints (house values); cannot rob adjacent houses; return max profit; at least one house.
> **M:** "Max profit on linear sequence with skip constraint" → DP: curr = max(prev1, prev2 + nums[i]); roll two vars
> **R:** `[2,7,9,3,1]`: 0→2, max(2,7)=7, max(7,2+9)=11, max(11,7+3)=11, max(11,11+1)=`12` ✓ · Edge: `[1]`→1 ✓

**Can't rob adjacent houses.** `dp[i]` = max profit considering first i houses.

## Complexity

- Time: O(n)
- Space: O(1)

## Solution

```java
public int rob(int[] nums) {
    int prev2 = 0, prev1 = 0;
    for (int n : nums) { int curr = Math.max(prev1, prev2 + n); prev2 = prev1; prev1 = curr; }
    return prev1;
}
```

## Starter code

```java starter
class Solution {
    public int rob(int[] nums) {
        // dp[i] = max(dp[i-1], dp[i-2] + nums[i])

        return 0;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.rob(new int[]{1,2,3,1}));   // 4
        System.out.println(s.rob(new int[]{2,7,9,3,1})); // 12
    }
}
```

## Follow-ups

- What if houses are arranged in a circle? (LC 213 — House Robber II)
- What if it's a binary tree of houses? (LC 337 — House Robber III)

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| House Robber II | Medium | Same but houses form a circle — run twice on [0..n-2] and [1..n-1] |
| Delete and Earn | Medium | Reduce to robber: earn[i] = i * count(i), skip i-1 and i+1 |
| Min Cost Climbing Stairs | Easy | Same rolling-var pattern, minimize instead of maximize |
| Paint House | Medium | Three color choices per house; dp tracks color of previous |
| Maximum Sum of Non-Adjacent Elements | Easy | Same problem restated |
