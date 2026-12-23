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

## Binary Search (Classic)

> **U:** Array sorted ascending, all distinct (or handle duplicates?); return index of target or -1; empty array → -1.
> **M:** "Sorted array, search for value" → Classic binary search with `l <= r`, converge mid pointer (O(log n))
> **R:** Trace `[-1,0,3,5,9,12], target=9`: l=0,r=5,m=2(val=3)<9→l=3; m=4(val=9)=target → `4` ✓ · Edge: target=13 → l>r → `-1` ✓

**Problem:** Given a sorted array of distinct integers and a target, return the index if found, or -1 if not.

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

**Complexity:** O(log n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find First and Last Position of Element | Medium | Two binary searches — first occurrence and last occurrence |
| Search Insert Position | Easy | Return insertion index when target not found |
| Guess Number Higher or Lower | Easy | Binary search on answer space (1..n) |
| Find Peak Element | Medium | Binary search without sorted guarantee — local peak |

---

## Search a 2D Matrix

> **U:** Rows and columns both sorted (each row's first > previous row's last); return bool; matrix non-empty; target may not exist.
> **M:** "2D sorted matrix acts as a flat sorted array" → Binary search on virtual index, `row=mid/cols, col=mid%cols` (O(log(m·n)))
> **R:** Trace `[[1,3,5,7],[10,11,16,20],[23,30,34,60]], target=3`: l=0,r=11,m=5→matrix[1][1]=11>3→r=4; m=2→matrix[0][2]=5>3→r=1; m=0→1<3→l=1; m=1→matrix[0][1]=3 → `true` ✓

**Problem:** Given an m×n matrix where rows and columns are both sorted (each row's first element > previous row's last), return true if target exists in the matrix.

**Approach:** Treat as one flat sorted array. `index / cols` = row, `index % cols` = column.

```java
public boolean searchMatrix(int[][] matrix, int target) {
    int rows = matrix.length, cols = matrix[0].length;
    int l = 0, r = rows * cols - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        int val = matrix[m / cols][m % cols];
        if (val == target) return true;
        else if (val < target) l = m + 1;
        else r = m - 1;
    }
    return false;
}
```

**Complexity:** O(log(m·n)) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Search a 2D Matrix II | Medium | Rows and cols sorted independently — start from top-right corner |
| Binary Search Classic | Easy | Same algorithm, just 1D |
| Find Minimum in Rotated Sorted Array | Medium | Binary search on a different invariant — no 2D mapping needed |

---

## Koko Eating Bananas

> **U:** piles[i] ≥ 1; h ≥ piles.length (always solvable); eat at most one pile per hour; return minimum integer speed k.
> **M:** "Minimize a value where feasibility is monotone" → Binary search on answer space [1, max(piles)]; check `sum(ceil(p/k)) ≤ h` (O(n log maxPiles))
> **R:** piles=[3,6,7,11], h=8: search [1,11]; k=6→hours=1+1+2+2=6≤8→result=6,r=5; k=3→hours=1+2+3+4=10>8→l=4; k=4→hours=1+2+2+3=8≤8→result=4,r=3→l>r → `4` ✓

**Problem:** Koko must eat all piles of bananas within h hours. Each hour she eats at most k bananas from one pile. Find the minimum eating speed k.

**Pattern:** Binary search on the answer (1 to max pile). Check: at speed k, can we finish in ≤ h hours?

```java
public int minEatingSpeed(int[] piles, int h) {
    int l = 1, r = 0;
    for (int p : piles) r = Math.max(r, p);
    int result = r;
    while (l <= r) {
        int k = l + (r - l) / 2;
        long hours = 0;
        for (int p : piles) hours += (p + k - 1) / k;  // ceil(p/k)
        if (hours <= h) { result = k; r = k - 1; }
        else l = k + 1;
    }
    return result;
}
```

**Complexity:** O(n log max(piles)) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Capacity to Ship Packages Within D Days | Medium | Binary search on ship capacity — same monotone feasibility pattern |
| Split Array Largest Sum | Hard | Binary search on max subarray sum — minimize the maximum |
| Minimum Number of Days to Make Bouquets | Medium | Binary search on days — bloom count feasibility |
| Find the Smallest Divisor Given a Threshold | Medium | Binary search on divisor — same ceil-sum pattern |

---

## Find Minimum in Rotated Sorted Array

> **U:** Array was originally sorted, then rotated by some unknown pivot; all distinct integers; return minimum value (not index); always has exactly one minimum.
> **M:** "Rotated sorted array, find boundary" → Modified binary search: if `nums[m] > nums[r]`, min is in right half; else converge left (use `l < r`) (O(log n))
> **R:** Trace `[3,4,5,1,2]`: l=0,r=4,m=2(val=5)>nums[4]=2→l=3; m=3(val=1)≤nums[4]=2→r=3; l=r=3 → `nums[3]=1` ✓ · Edge: not rotated `[1,2,3]` → converges to index 0 ✓

**Problem:** Given a sorted array rotated at an unknown pivot (all values distinct), find the minimum element.

**Key insight:** If `nums[m] > nums[r]`, the minimum is in the right half.

```java
public int findMin(int[] nums) {
    int l = 0, r = nums.length - 1;
    while (l < r) {
        int m = l + (r - l) / 2;
        if (nums[m] > nums[r]) l = m + 1;
        else r = m;
    }
    return nums[l];
}
```

**Complexity:** O(log n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Search in Rotated Sorted Array | Medium | Find a target (not min) — check which half is sorted |
| Find Minimum in Rotated Sorted Array II | Hard | Same problem but with duplicates — may degrade to O(n) |
| Rotation Count in Sorted Array | Easy | Rotation count = index of minimum element |

---

## Search in Rotated Sorted Array

> **U:** Array rotated at unknown pivot; all distinct; return index or -1; must be O(log n) — don't sort first.
> **M:** "Rotated array: one half always sorted" → Binary search checking which half is sorted, then whether target falls in it (O(log n))
> **R:** Trace `[4,5,6,7,0,1,2], target=0`: l=0,r=6,m=3(val=7); left sorted(nums[0]=4≤7), 0 not in [4,7]→l=4; m=5(val=1); right sorted(1≤2), 0 not in [1,2]→r=4; m=4(val=0)=target → `4` ✓

**Problem:** Given a rotated sorted array of distinct integers, return the index of target, or -1 if not found. Must run in O(log n).

**Key insight:** One half is always sorted. Check if target falls in the sorted half.

```java
public int search(int[] nums, int target) {
    int l = 0, r = nums.length - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (nums[m] == target) return m;
        if (nums[l] <= nums[m]) {           // left half is sorted
            if (nums[l] <= target && target < nums[m]) r = m - 1;
            else l = m + 1;
        } else {                            // right half is sorted
            if (nums[m] < target && target <= nums[r]) l = m + 1;
            else r = m - 1;
        }
    }
    return -1;
}
```

**Complexity:** O(log n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find Minimum in Rotated Sorted Array | Medium | Find min rather than target — different termination condition |
| Search in Rotated Sorted Array II | Medium | Same but with duplicates — `nums[l]==nums[m]` forces l++ |
| Search a 2D Matrix | Medium | 2D rotation of the same binary search principle |

---

## Time Based Key-Value Store

> **U:** `set` timestamps are strictly increasing per key (guaranteed); `get` returns latest value with timestamp ≤ given; if none exists return ""; keys are strings.
> **M:** "Find largest timestamp ≤ query timestamp" → Binary search on per-key timestamp list; track best valid mid (O(log n) per get)
> **R:** set("foo","bar",1), set("foo","bar2",4); get("foo",3): timestamps=[1,4]; m=0(ts=1)≤3→result=0,l=1; m=1(ts=4)>3→r=0; l>r → `vals[0]="bar"` ✓ · Edge: timestamp before any set → `""` ✓

**Problem:** Design a time-stamped key-value store supporting `set(key, value, timestamp)` and `get(key, timestamp)` — get returns the value associated with the largest timestamp ≤ the given timestamp, or `""` if none exists.

```java
class TimeMap {
    Map<String, List<int[]>> store = new HashMap<>();  // key → list of [timestamp, valueIndex]
    Map<String, List<String>> values = new HashMap<>();

    public void set(String key, String value, int timestamp) {
        store.computeIfAbsent(key, k -> new ArrayList<>()).add(new int[]{timestamp});
        values.computeIfAbsent(key, k -> new ArrayList<>()).add(value);
    }

    public String get(String key, int timestamp) {
        if (!store.containsKey(key)) return "";
        List<int[]> times = store.get(key);
        List<String> vals = values.get(key);
        int l = 0, r = times.size() - 1, result = -1;
        while (l <= r) {
            int m = l + (r - l) / 2;
            if (times.get(m)[0] <= timestamp) { result = m; l = m + 1; }
            else r = m - 1;
        }
        return result == -1 ? "" : vals.get(result);
    }
}
```

**Complexity:** O(1) set, O(log n) get per key (n = number of set calls for that key).

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Stock Price Fluctuation | Medium | Sorted map to find min/max/latest price — no binary search needed |
| Design Twitter | Medium | Timestamp ordering with heap — not binary search |
| Snapshot Array | Medium | Binary search on per-index snapshot list — same timestamp floor idea |

---

## Median of Two Sorted Arrays (Hard)

> **U:** Two sorted arrays of possibly different sizes; return exact median as double; can't merge then find (must be O(log min(m,n))); empty arrays handled via sentinel values.
> **M:** "Find kth element across two sorted arrays without merging" → Binary search partition on smaller array such that `max(left) ≤ min(right)` across both (O(log min(m,n)))
> **R:** nums1=[1,3], nums2=[2]: total=3, half=1; partition nums1 at i=0→maxL1=MIN,minR1=1; j=0→maxL2=MIN,minR2=2; adjust; i=1→maxL1=1,minR1=3; j=-1→maxL2=MIN,minR2=2; maxL1≤minR2 and maxL2≤minR1; odd total → min(3,2)=`2.0` ✓

**Problem:** Given two sorted arrays of sizes m and n, return the median of the combined sorted array in O(log min(m,n)) time — without merging them.

**Approach:** Binary search on partition in the smaller array to find the split where left half ≤ right half.

```java
public double findMedianSortedArrays(int[] nums1, int[] nums2) {
    if (nums1.length > nums2.length) return findMedianSortedArrays(nums2, nums1);
    int m = nums1.length, n = nums2.length, half = (m + n) / 2;
    int l = 0, r = m - 1;
    while (true) {
        int i = l + (r - l) / 2;
        int j = half - i - 2;
        int maxL1 = (i >= 0) ? nums1[i] : Integer.MIN_VALUE;
        int minR1 = (i + 1 < m) ? nums1[i + 1] : Integer.MAX_VALUE;
        int maxL2 = (j >= 0) ? nums2[j] : Integer.MIN_VALUE;
        int minR2 = (j + 1 < n) ? nums2[j + 1] : Integer.MAX_VALUE;
        if (maxL1 <= minR2 && maxL2 <= minR1) {
            if ((m + n) % 2 == 1) return Math.min(minR1, minR2);
            return (Math.max(maxL1, maxL2) + Math.min(minR1, minR2)) / 2.0;
        } else if (maxL1 > minR2) r = i - 1;
        else l = i + 1;
    }
}
```

**Mental model:** The median partitions both arrays so every element on the left ≤ every element on the right.

**Complexity:** O(log min(m,n)) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Smallest Element in a Sorted Matrix | Medium | 2D version — heap or binary search on value range |
| Find K-th Smallest Pair Distance | Hard | Binary search on answer (the distance value itself) |
| Merge Two Sorted Arrays | Easy | O(m+n) brute force baseline — median trivially found after merge |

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
