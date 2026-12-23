---
id: binary-search
title: Binary Search
slug: /dsa/problems/binary-search
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - binary-search
---

# Binary Search

## Problem

`nums` is sorted in increasing order and its values are distinct. Return the index of `target` in `nums`, or `-1` if it is not there. Aim for O(log n) comparisons.

## Examples

**Example 1**

```input
nums = [-1,0,3,5,9,12], target = 9
```

```output
4
```

**Example 2**

```input
nums = [-1,0,3,5,9,12], target = 2
```

```output
-1
```

## Constraints

- 1 ≤ nums.length ≤ 10⁴
- All nums are unique
- −10⁴ ≤ nums[i], target ≤ 10⁴

## Hints

1. Maintain lo and hi pointers; compute mid = lo + (hi-lo)/2 to avoid overflow.
2. If nums[mid] == target, return mid. If less, search right; if greater, search left.
3. Loop condition: lo <= hi.

## Approach

> **U:** Array sorted ascending, all distinct (or handle duplicates?); return index of target or -1; empty array → -1.
> **M:** "Sorted array, search for value" → Classic binary search with `l <= r`, converge mid pointer (O(log n))
> **R:** Trace `[-1,0,3,5,9,12], target=9`: l=0,r=5,m=2(val=3)<9→l=3; m=4(val=9)=target → `4` ✓ · Edge: target=13 → l>r → `-1` ✓

## Complexity

O(log n) time, O(1) space.

## Solution

```java
public int search(int[] nums, int target) {
    int l = 0, r = nums.length - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (nums[m] == target) return m;
        else if (nums[m] < target) l = m + 1;
        else r = m - 1;
    }
    return -1;
}
```

**Common bug:** `l < r` vs `l <= r`. Use `<=` when searching for a specific value.

## Starter code

```java starter
class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;

        return -1;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.search(new int[]{-1,0,3,5,9,12}, 9));  // 4
        System.out.println(s.search(new int[]{-1,0,3,5,9,12}, 2));  // -1
    }
}
```

## Follow-ups

- What if the array is rotated? (LC 33)
- How do you find the leftmost/rightmost occurrence of a duplicate target?

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find First and Last Position of Element | Medium | Two binary searches — first occurrence and last occurrence |
| Search Insert Position | Easy | Return insertion index when target not found |
| Guess Number Higher or Lower | Easy | Binary search on answer space (1..n) |
| Find Peak Element | Medium | Binary search without sorted guarantee — local peak |
