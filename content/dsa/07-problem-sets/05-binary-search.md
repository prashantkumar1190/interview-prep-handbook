---
id: dsa-problem-sets-binary-search
title: Binary Search
slug: /dsa/problem-sets/binary-search
track: dsa
prerequisites: []
minutes: 13
tags: []
---

# Binary Search

## Core Idea

Binary search eliminates half the search space each step, giving O(log n).

**Key template:**
```java
int l = 0, r = n - 1;
while (l <= r) {
    int m = l + (r - l) / 2;  // avoids overflow vs (l+r)/2
    if (condition(m)) return m;
    else if (tooSmall) l = m + 1;
    else r = m - 1;
}
```

**Two uses:**
1. Search a sorted array for a value
2. Binary search on the **answer space** — when you can check "is X feasible?" in O(n)

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Binary Search](../10-problems/binary-search.md) | Easy |
| [Search a 2D Matrix](../10-problems/search-a-2d-matrix.md) | Medium |
| [Koko Eating Bananas](../10-problems/koko-eating-bananas.md) | Medium |
| [Find Minimum in Rotated Sorted Array](../10-problems/find-minimum-in-rotated-sorted-array.md) | Medium |
| [Search in Rotated Sorted Array](../10-problems/search-in-rotated-sorted-array.md) | Medium |
| [Time Based Key-Value Store](../10-problems/time-based-key-value-store.md) | Medium |
| [Median of Two Sorted Arrays](../10-problems/median-of-two-sorted-arrays.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Classic binary search — what if the array has duplicates and you want the first/last occurrence?"*
   → For first occurrence: when `nums[m] == target`, set `r = m - 1` (don't return immediately). For last: set `l = m + 1`. This gives O(log n) with the same template.

2. *"Search in Rotated Array — what if there are duplicates?"*
   → Duplicates break the "one side is always sorted" guarantee. Worst case you must check both sides: O(n) worst case. That's why the problem specifies distinct integers.

3. *"Koko Eating Bananas — how did you decide to binary search on `k` (speed)?"*
   → The feasibility function `hours(k) ≤ h` is monotone: if k=X works, then k=X+1 also works. Any monotone yes/no function over a range is a candidate for binary search on the answer space.

4. *"Can you binary search on a non-array?"*
   → Yes — any monotone function. Classic examples: minimize maximum, find smallest value satisfying condition. The "search space" is the value range, not an array index.

5. *"What's the difference between `l <= r` and `l < r` as the loop condition?"*
   → `l <= r` is used when searching for a specific target (loop ends when l > r, all explored). `l < r` is used when converging on a boundary — the final answer is at index l = r.

**Complexity discussion:**

| Approach | Time | Space | When to use |
|---|---|---|---|
| Binary search (classic) | O(log n) | O(1) | Sorted array |
| Binary search on answer | O(n log n) | O(1) | Monotone feasibility check |
| Linear search | O(n) | O(1) | Unsorted, or one-time lookup |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find First and Last Position of Element | Medium | Two binary searches — first and last occurrence |
| Peak Index in a Mountain Array | Easy | Binary search on peak (not target) |
| Find Peak Element | Medium | Any local peak, not sorted array |
| Capacity to Ship Packages Within D Days | Medium | Binary search on answer (capacity) |
| Split Array Largest Sum | Hard | Binary search on answer (max sum) |

---

## Pattern Recognition

```
"Sorted array + find target"        → Classic binary search
"Rotated sorted array"              → Check which half is sorted, prune other
"Minimize/maximize a value"         → Binary search on answer space
"First true in monotone bool array" → l < r, converge to boundary
"Search 2D sorted matrix"           → Flatten index: row = m/cols, col = m%cols
"Time-indexed values, find ≤ t"     → Binary search on timestamp list
```
