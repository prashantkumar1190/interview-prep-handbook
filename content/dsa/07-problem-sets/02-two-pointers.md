---
id: dsa-problem-sets-two-pointers
title: Two Pointers
slug: /dsa/problem-sets/two-pointers
track: dsa
prerequisites: []
minutes: 10
tags: []
---

# Two Pointers

## Core Idea

Use two indices that move toward each other (or in the same direction) to avoid nested loops.

**Works when:**
- Array is sorted (or can be sorted)
- You're looking for a pair/triplet that sums to a target
- You need to compare elements from both ends

---

## Valid Palindrome

> **U:** Ignore non-alphanumeric chars; case-insensitive; empty string (after filtering) is a palindrome; return bool — not indices.
> **M:** "Compare from both ends ignoring non-alphanumeric" → Two pointers converging inward with skip logic (O(n))
> **R:** Trace `"A man, a plan, a canal: Panama"`: skip punctuation/spaces; l='A', r='a' → match (case-insensitive); converge inward → all chars match → `true` ✓ · Edge: `"race a car"` → at some point 'e' vs 'c' → `false` ✓

**Problem:** A string is a palindrome if, after removing all non-alphanumeric characters and ignoring case, it reads the same forward and backward.

```java
public boolean isPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;
        while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
        if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r)))
            return false;
        l++; r--;
    }
    return true;
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Palindrome II | Easy | Allow one deletion — two pointers with one retry on mismatch |
| Palindromic Substrings | Medium | Count all palindromic substrings — expand around each center |
| Longest Palindromic Substring | Medium | Find the longest palindrome — expand around center O(n²) or Manacher O(n) |
| Palindrome Number | Easy | No string conversion; reverse half and compare |
| Find Closest Palindrome | Hard | Nearest palindromic number — string manipulation + edge cases |

---

## Two Sum II (Input Array is Sorted)

> **U:** Array sorted ascending; exactly one solution; return 1-indexed result; can't reuse same element; ints can be negative.
> **M:** "Sorted pair sum" → Two pointers converging: sum too small → move left right; sum too large → move right left (O(n))
> **R:** Trace `[2,7,11,15], target=9`: l=0,r=3 sum=17>9 → r--; l=0,r=2 sum=13>9 → r--; l=0,r=1 sum=9 → `[1,2]` ✓ · Edge: `[-3,0,3,4], target=0` → l=0,r=3 sum=1>0 r--; l=0,r=2 sum=0 → `[1,3]` ✓

**Problem:** Given a sorted array, find two numbers that add up to a target. Return their 1-indexed positions. Exactly one solution exists; each element may be used at most once.

**Approach:** Two pointers. If sum too small, move left pointer right. If too large, move right pointer left.

```java
public int[] twoSum(int[] numbers, int target) {
    int l = 0, r = numbers.length - 1;
    while (l < r) {
        int sum = numbers[l] + numbers[r];
        if (sum == target) return new int[]{l + 1, r + 1};  // 1-indexed
        else if (sum < target) l++;
        else r--;
    }
    return new int[]{};
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum (unsorted) | Easy | Input unsorted → hash map for O(n); two pointers won't work |
| 3Sum | Medium | Fix one element, two pointers for the remaining pair |
| 4Sum | Medium | Fix two outer elements O(n²), two pointers for inner pair |
| Two Sum Less Than K | Easy | Sorted; find maximum pair sum ≤ k using same two-pointer |
| Pair with Given Difference | Easy | Find two elements where `a - b == k`; sorted + two pointers |

---

## 3Sum

> **U:** Array unsorted; find all unique triplets summing to 0; no duplicate triplets in output; input can have duplicate values; return empty list if none found.
> **M:** "Sort + fix first element + two pointers for pair" → O(n log n) sort then O(n²) scan with duplicate skipping
> **R:** Trace `[-4,-1,-1,0,1,2]` (sorted): i=1 fix -1; l=2,r=5 sum=0 → `[-1,-1,2]` ✓; l++ skip dup; l=3,r=5 sum=1>0 r--; l=3,r=4 → `[-1,0,1]` ✓ · Edge: `[0,0,0]` → one triplet `[0,0,0]` ✓

**Problem:** Given an integer array, return all unique triplets `[nums[i], nums[j], nums[k]]` such that `i != j != k` and their sum is zero.

**Approach:** Sort first. Fix the first element with an outer loop, then use two pointers for the remaining pair. Skip duplicates at both levels.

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

**Complexity:** O(n²) time, O(1) extra space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum II | Easy | Same two-pointer logic without the outer fixed element |
| 4Sum | Medium | Add one more fixed outer loop; same dedup logic applies |
| 3Sum Closest | Medium | Track closest sum to target instead of exact zero |
| 3Sum Smaller | Medium | Count triplets with sum strictly less than target |
| Count Triplets That Can Form Two Arrays of Equal XOR | Medium | Different constraint — XOR instead of sum |

---

## Container With Most Water

> **U:** Array of non-negative heights; n ≥ 2; maximize water area = `min(h[l], h[r]) * (r - l)`; return max area as int.
> **M:** "Move the shorter side — it's the binding constraint" → Two pointers converging, always advance shorter side (O(n))
> **R:** Trace `[1,8,6,2,5,4,8,3,7]`: l=0 h=1, r=8 h=7; area=min(1,7)×8=8; h[l]<h[r]→l++; l=1 h=8, r=8 h=7; area=min(8,7)×7=49; h[l]>h[r]→r-- ... → `49` ✓ · Edge: `[1,1]` → area=1 ✓

**Problem:** Given an array of heights representing vertical lines, find two lines that together with the x-axis form a container that holds the most water. Return the maximum amount of water.

**Key insight:** Area = `min(height[l], height[r]) * (r - l)`. Always move the shorter side — the taller side can't help since width only shrinks.

```java
public int maxArea(int[] height) {
    int l = 0, r = height.length - 1, maxArea = 0;
    while (l < r) {
        int area = Math.min(height[l], height[r]) * (r - l);
        maxArea = Math.max(maxArea, area);
        if (height[l] < height[r]) l++;
        else r--;
    }
    return maxArea;
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Trapping Rain Water | Hard | Water trapped at every index, not just endpoints — prefix/suffix max needed |
| Largest Rectangle in Histogram | Hard | Monotonic stack; different shape of water (rectangle in bars) |
| Maximal Rectangle | Hard | 2D extension of histogram approach |
| Maximum Width Ramp | Medium | Different constraint — maximize index width `j - i` where `A[i] ≤ A[j]` |
| Swimming in Rising Water | Hard | Dijkstra or binary search; water level as constraint |

---

## Trapping Rain Water

> **U:** Array of non-negative heights (can be zero); compute total trapped water units; return int; O(n) time, O(1) space preferred.
> **M:** "Water at i = min(maxLeft, maxRight) - height[i]" → Two pointers tracking running max each side; advance the smaller side (O(n) O(1))
> **R:** Trace `[0,1,0,2,1,0,1,3,2,1,2,1]`: l=0 maxL=0, r=11 maxR=1; maxL≤maxR → l++, maxL=max(0,1)=1, water+=1-1=0; continue advancing... → `6` ✓ · Edge: `[3,0,0,2,0,4]` → 10 units ✓

**Problem:** Given an elevation map represented as an array of non-negative integers, compute how much water can be trapped after raining.

**Key insight:** Water at index `i` = `min(maxLeft, maxRight) - height[i]`. Move the smaller side — it's the binding constraint.

```java
public int trap(int[] height) {
    int l = 0, r = height.length - 1;
    int maxL = height[l], maxR = height[r];
    int water = 0;
    while (l < r) {
        if (maxL <= maxR) {
            l++;
            maxL = Math.max(maxL, height[l]);
            water += maxL - height[l];
        } else {
            r--;
            maxR = Math.max(maxR, height[r]);
            water += maxR - height[r];
        }
    }
    return water;
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Container With Most Water | Medium | Two endpoints only; no bars in between affect water |
| Product of Array Except Self | Medium | Same two-pass (prefix/suffix) strategy applied to products |
| Largest Rectangle in Histogram | Hard | Monotonic stack; find the max area rectangle instead of water |
| Maximum Width Ramp | Medium | Two pointers for index distance, not water units |
| Maximal Rectangle | Hard | 2D extension combining histogram and trapping water ideas |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"3Sum — what if you need all quadruplets (4Sum)?"*
   → Fix two outer loops (O(n²)), then two pointers for inner pair (O(n)). Total O(n³). Same duplicate-skip logic.

2. *"3Sum — why sort first? Can you do it without sorting?"*
   → Without sorting, two pointers don't work. Alternative: hash map O(n²) but tricky dedup. Sorting is cleaner. The O(n log n) sort doesn't worsen the O(n²) overall.

3. *"Trapping Rain Water — can you do it without two passes (prefix/suffix)?"*
   → Yes — the two-pointer approach shown here is already O(n) one-pass. The key insight is that the smaller side is the binding constraint regardless of what's between the pointers.

4. *"Container with Most Water — why move the shorter side?"*
   → Moving the taller side can only decrease width while keeping the same height constraint (the shorter). Moving the shorter side has a chance to increase the height constraint.

5. *"Can you do Valid Palindrome in O(1) space?"*
   → Yes — two pointers on the original string, skip non-alphanumeric. No copy needed.

**When asked to handle edge cases:**
- Two-pointer problems: check `l < r` termination strictly
- 3Sum: `i < nums.length - 2` to leave room for two more elements
- Empty array: return 0 or empty list immediately

**Complexity upgrade discussion:**

| Problem | Time | Space | Can optimize? |
|---|---|---|---|
| 3Sum | O(n²) | O(1) | O(n²) is optimal for exact answer |
| Trapping Rain Water | O(n) | O(1) | Already optimal |
| Container with Most Water | O(n) | O(1) | Already optimal |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| 4Sum | Medium | Two fixed pointers + two-pointer inner |
| Remove Duplicates from Sorted Array | Easy | Two pointers (slow/fast writer) |
| Move Zeroes | Easy | Partition non-zeroes to front |
| Sort Colors (Dutch National Flag) | Medium | Three pointers |
| Minimum Size Subarray Sum | Medium | Sliding window variant |

---

## Pattern Recognition

```
"Array is sorted, find pair/triple"  → Two pointers
"Skip duplicates at outer loop"      → if (i > 0 && nums[i] == nums[i-1]) continue
"Skip duplicates at inner loop"      → while (l < r && nums[l] == nums[l-1]) l++
"Palindrome check ignoring chars"    → Character.isLetterOrDigit() + toLowerCase()
"Water/area problems"                → Move the smaller/weaker side
```
