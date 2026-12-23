---
id: maximum-product-subarray
title: Maximum Product Subarray
slug: /dsa/problems/maximum-product-subarray
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Maximum Product Subarray

## Problem

Find the contiguous subarray with the largest product and return that product. The array may contain negative numbers and zeros.

## Approach

> **U:** Array of integers (can include 0 and negatives); return maximum product of any contiguous subarray; array non-empty.
> **M:** "Max over subarray with sign-flip risk" → Track both maxP and minP; a large negative × small negative can become new max
> **R:** `[2,3,-2,4]`: i=1: maxP=6,minP=2; i=2: maxP=-2,minP=-12; i=3: maxP=max(4,-8,-48)=4; overall max=`6` ✓ · Edge: `[-2]`→-2 ✓

**Track both max and min** (a negative × negative can become the new max).

## Solution

```java
public int maxProduct(int[] nums) {
    int maxP = nums[0], minP = nums[0], result = nums[0];
    for (int i = 1; i < nums.length; i++) {
        int tmp = maxP;
        maxP = Math.max(nums[i], Math.max(maxP * nums[i], minP * nums[i]));
        minP = Math.min(nums[i], Math.min(tmp * nums[i], minP * nums[i]));
        result = Math.max(result, maxP);
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Maximum Subarray | Easy | Same pattern but sum instead of product — only need one running var |
| Product of Array Except Self | Medium | Build prefix and suffix products — O(n) no division |
| Minimum Product Subarray | Medium | Flip: track min instead of max |
| Maximum Sum Circular Subarray | Medium | Circular — take max of standard max-subarray or total-min-subarray |
