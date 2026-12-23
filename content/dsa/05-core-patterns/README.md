---
id: dsa-core-patterns-overview
title: Module 05 — Core Patterns
slug: /dsa/core-patterns/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 05 — Core Patterns

## Two Pointers

Use when working on a **sorted array or string** and need to find pairs/triplets or shrink a range.

**When to reach for it:** "find two elements that sum to X", "remove duplicates", "is this a palindrome"

**Template:** left starts at 0, right starts at end (or both at start for fast/slow)

**Problems:**
- Two Sum II (sorted input)
- 3Sum
- Container With Most Water
- Trapping Rain Water
- Valid Palindrome

---

## Sliding Window

Use when you need the **best/longest/shortest subarray or substring** satisfying a condition.

**Fixed window:** window size is given  
**Variable window:** expand right, shrink left when condition violated

**Key insight:** avoid nested loops — maintain window state incrementally

**Problems:**
- Longest Substring Without Repeating Characters
- Minimum Window Substring
- Permutation in String
- Fruit Into Baskets
- Sliding Window Maximum (use deque)

---

## Binary Search (Beyond Basics)

Binary search isn't just for sorted arrays. The real pattern: **search on the answer space**.

**Template:**
```java
int lo = minPossible, hi = maxPossible;
while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (feasible(mid)) {
        hi = mid;
    } else {
        lo = mid + 1;
    }
}
return lo;
```

**When to use:** "find the minimum X such that condition holds"

**Problems:**
- Find Minimum in Rotated Sorted Array
- Search in Rotated Sorted Array
- Koko Eating Bananas (search on answer)
- Capacity to Ship Packages (search on answer)
- Split Array Largest Sum

---

## Prefix Sums

Precompute cumulative sums so range queries become O(1).

**Problems:**
- Subarray Sum Equals K
- Range Sum Query
- Product of Array Except Self
