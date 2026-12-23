---
id: 3sum
title: 3Sum
slug: /dsa/problems/3sum
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - two-pointers
---

# 3Sum

## Problem

Find every distinct triple of values from the integer array `nums`, taken from three different positions, whose sum is zero. Return the triples as lists; two triples with the same values count as one, so the answer must not repeat a triple.

## Examples

**Example 1**

```input
nums = [-1,0,1,2,-1,-4]
```

```output
[[-1,-1,2],[-1,0,1]]
```

**Example 2**

```input
nums = [0,0,0]
```

```output
[[0,0,0]]
```

## Constraints

- 3 ≤ nums.length ≤ 3000
- −10⁵ ≤ nums[i] ≤ 10⁵

## Hints

1. Sort the array first — this enables skipping duplicates and using two pointers.
2. Fix one element (i) and use two pointers (lo=i+1, hi=end) to find pairs summing to -nums[i].
3. Skip duplicates: after finding a triplet, advance lo/hi past repeated values.

## Approach

> **U:** Array unsorted; find all unique triplets summing to 0; no duplicate triplets in output; input can have duplicate values; return empty list if none found.
> **M:** "Sort + fix first element + two pointers for pair" → O(n log n) sort then O(n²) scan with duplicate skipping
> **R:** Trace `[-4,-1,-1,0,1,2]` (sorted): i=1 fix -1; l=2,r=5 sum=0 → `[-1,-1,2]` ✓; l++ skip dup; l=3,r=5 sum=1>0 r--; l=3,r=4 → `[-1,0,1]` ✓ · Edge: `[0,0,0]` → one triplet `[0,0,0]` ✓

Sort first. Fix the first element with an outer loop, then use two pointers for the remaining pair. Skip duplicates at both levels.

## Complexity

O(n²) time, O(1) extra space.

## Solution

```java
public List<List<Integer>> threeSum(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> result = new ArrayList<>();
    for (int i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] == nums[i - 1]) continue;  // skip dup first element
        int l = i + 1, r = nums.length - 1;
        while (l < r) {
            int sum = nums[i] + nums[l] + nums[r];
            if (sum == 0) {
                result.add(Arrays.asList(nums[i], nums[l], nums[r]));
                l++;
                while (l < r && nums[l] == nums[l - 1]) l++;  // skip dup
            } else if (sum < 0) l++;
            else r--;
        }
    }
    return result;
}
```

## Starter code

```java starter
import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        List<List<Integer>> res = new ArrayList<>();
        // Sort first, then two-pointer

        return res;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.threeSum(new int[]{-1,0,1,2,-1,-4})); // [[-1,-1,2],[-1,0,1]]
        System.out.println(s.threeSum(new int[]{0,0,0}));           // [[0,0,0]]
    }
}
```

## Follow-ups

- How would you extend this to 4Sum?
- Why sort first rather than using a HashSet?

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum II | Easy | Same two-pointer logic without the outer fixed element |
| 4Sum | Medium | Add one more fixed outer loop; same dedup logic applies |
| 3Sum Closest | Medium | Track closest sum to target instead of exact zero |
| 3Sum Smaller | Medium | Count triplets with sum strictly less than target |
| Count Triplets That Can Form Two Arrays of Equal XOR | Medium | Different constraint — XOR instead of sum |
