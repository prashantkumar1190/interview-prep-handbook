---
id: contains-duplicate
title: Contains Duplicate
slug: /dsa/problems/contains-duplicate
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - arrays-hashing
---

# Contains Duplicate

## Problem

Decide whether the integer array `nums` holds any value more than once. Return `true` as soon as some value repeats, and `false` when all values are different.

## Examples

**Example 1**

```input
nums = [1,2,3,1]
```

```output
true
```

**Example 2**

```input
nums = [1,2,3,4]
```

```output
false
```

## Constraints

- 1 ≤ nums.length ≤ 10⁵
- −10⁹ ≤ nums[i] ≤ 10⁹

## Approach

> **U:** Array of ints; can be empty (return false); can have negatives; return bool — true if any value appears at least twice.
> **M:** "Have I seen X before?" → HashSet add-and-check (O(n))
> **R:** Trace `[1,2,3,1]`: add 1; add 2; add 3; try add 1 → `add()` returns false → `true` ✓ · Edge: `[]` → no iterations → `false` ✓

## Complexity

O(n) time, O(n) space.

## Solution

```java
public boolean containsDuplicate(int[] nums) {
    Set<Integer> seen = new HashSet<>();
    for (int n : nums) {
        if (!seen.add(n)) return true;  // add() returns false if already present
    }
    return false;
}
```

## Starter code

```java starter
import java.util.*;

class Solution {
    public boolean containsDuplicate(int[] nums) {

        return false;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.containsDuplicate(new int[]{1,2,3,1})); // true
        System.out.println(s.containsDuplicate(new int[]{1,2,3,4})); // false
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Contains Duplicate II | Easy | Duplicate must be within index distance k — sliding window set |
| Contains Duplicate III | Hard | Duplicate within value distance t — TreeSet range query O(log k) |
| Find the Duplicate Number | Medium | Only one duplicate in 1..n; must use O(1) space — Floyd's cycle |
| Find All Duplicates in an Array | Medium | Multiple duplicates; mark index negative as visited — O(1) space |
| Missing Number | Easy | XOR or Gauss sum to find the absent value |
