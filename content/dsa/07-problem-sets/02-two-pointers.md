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

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Valid Palindrome](../10-problems/valid-palindrome.md) | Easy |
| [Two Sum II](../10-problems/two-sum-ii.md) | Medium |
| [3Sum](../10-problems/3sum.md) | Medium |
| [Container With Most Water](../10-problems/container-with-most-water.md) | Medium |
| [Trapping Rain Water](../10-problems/trapping-rain-water.md) | Hard |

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
