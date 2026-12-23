---
id: two-sum
title: Two Sum
slug: /dsa/problems/two-sum
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - arrays-hashing
---

# Two Sum

## Problem

You get an integer array `nums` and an integer `target`. Exactly one pair of different positions holds values that add up to `target`. Return those two positions (0-based) as an array, in either order. An element cannot be paired with itself.

## Examples

**Example 1**

```input
nums = [2,7,11,15], target = 9
```

```output
[0,1]
```

Explanation: nums[0] + nums[1] = 2 + 7 = 9

**Example 2**

```input
nums = [3,2,4], target = 6
```

```output
[1,2]
```

## Constraints

- 2 ≤ nums.length ≤ 10⁴
- −10⁹ ≤ nums[i], target ≤ 10⁹

## Hints

1. Try a brute-force O(n²) solution first — iterate every pair.
2. Can you trade space for time? Think about storing what you've already seen.
3. Use a HashMap: for each num, check if (target − num) already exists in the map.

## Approach

> **U:** Array unsorted; ints can be negative; exactly one solution guaranteed; return 0-based indices; can't reuse same element.
> **M:** "Find pair summing to target" → HashMap complement lookup (O(n))
> **R:** Trace `[2,7,11,15], target=9`: i=0 add 2→0; i=1 complement=2 found → `[0,1]` ✓ · Edge: `[3,3], target=6` → stores 3→0, finds 3 at next step → `[0,1]` ✓

Store each number's index as you scan. For each new number, check if its complement is already stored.

## Complexity

O(n) time, O(n) space.

## Solution

```java
public int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        int complement = target - nums[i];
        if (seen.containsKey(complement)) {
            return new int[]{seen.get(complement), i};
        }
        seen.put(nums[i], i);
    }
    return new int[]{};
}
```

```python
def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
```

**Why it works:** When we reach `nums[i]`, if `target - nums[i]` is in `seen`, we have our pair. Store index because the problem wants indices.

## Starter code

```java starter
import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        // O(n) approach: HashMap<value, index>

        return new int[]{};
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(Arrays.toString(s.twoSum(new int[]{2,7,11,15}, 9))); // [0,1]
        System.out.println(Arrays.toString(s.twoSum(new int[]{3,2,4}, 6)));      // [1,2]
    }
}
```

## Follow-ups

- What if the array is sorted — can you do O(1) space?
- What if there are multiple valid pairs?
- Follow-up: return the values instead of indices.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum II (sorted) | Easy | Input sorted → two pointers instead of hash map; O(1) space |
| 4Sum | Medium | Fix two outer loops O(n²), two pointers for inner pair |
| 3Sum | Medium | Fix one element, two pointers for remaining pair; dedup required |
| Subarray Sum Equals K | Medium | Prefix sum + hash map to count subarrays summing to k |
| Two Sum IV (BST) | Easy | BST traversal + hash set for complement lookup |
