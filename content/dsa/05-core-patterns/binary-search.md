---
id: dsa-core-patterns-binary-search
title: Binary Search
slug: /dsa/core-patterns/binary-search
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Binary Search

## What It Is

Binary search finds a target in a sorted space by halving the search range each iteration. This turns O(n) linear scan into O(log n).

**The mental model:** "eliminate half the remaining candidates at each step."

---

## Complexity

| Operation | Complexity |
|-----------|-----------|
| Binary search | O(log n) |
| Space | O(1) iterative, O(log n) recursive |

n = 1,000,000 → O(log n) = ~20 iterations.

---

## The Bug-Free Template

Binary search has many subtle off-by-one variants. Use this exact template and understand the invariant:

```java
int binarySearch(int[] nums, int target) {
    int l = 0, r = nums.length - 1;

    while (l <= r) {
        int mid = l + (r - l) / 2;   // avoids overflow (use this, not (l+r)/2)

        if (nums[mid] == target) {
            return mid;
        } else if (nums[mid] < target) {
            l = mid + 1;
        } else {
            r = mid - 1;
        }
    }

    return -1;
}
```

**Invariant:** target, if it exists, is in `[l, r]`. When `l > r`, the range is empty.

---

## Find Leftmost / Rightmost Position

```java
int[] searchRange(int[] nums, int target) {
    return new int[]{findLeft(nums, target), findRight(nums, target)};
}

int findLeft(int[] nums, int target) {
    int l = 0, r = nums.length - 1, idx = -1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] == target) {
            idx = mid;
            r = mid - 1;   // keep searching left
        } else if (nums[mid] < target) {
            l = mid + 1;
        } else {
            r = mid - 1;
        }
    }
    return idx;
}

int findRight(int[] nums, int target) {
    int l = 0, r = nums.length - 1, idx = -1;
    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] == target) {
            idx = mid;
            l = mid + 1;   // keep searching right
        } else if (nums[mid] < target) {
            l = mid + 1;
        } else {
            r = mid - 1;
        }
    }
    return idx;
}
```

---

## Search in Rotated Sorted Array

```java
int searchRotated(int[] nums, int target) {
    int l = 0, r = nums.length - 1;

    while (l <= r) {
        int mid = l + (r - l) / 2;

        if (nums[mid] == target) return mid;

        // Determine which half is sorted
        if (nums[l] <= nums[mid]) {   // left half is sorted
            if (nums[l] <= target && target < nums[mid]) {
                r = mid - 1;
            } else {
                l = mid + 1;
            }
        } else {                       // right half is sorted
            if (nums[mid] < target && target <= nums[r]) {
                l = mid + 1;
            } else {
                r = mid - 1;
            }
        }
    }

    return -1;
}
```

---

## Binary Search on Answer

The most powerful application: when the answer itself can be binary searched.

**Recognition:** "find the minimum X such that condition(X) is true" or "find the maximum X such that condition(X) is true". The condition must be monotone.

```java
// Template: find minimum value where condition is True
int binarySearchAnswer(int lo, int hi) {
    int result = hi;

    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (condition(mid)) {
            result = mid;   // found a valid answer, try smaller
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }

    return result;
}
```

### Koko Eating Bananas

```java
int minEatingSpeed(int[] piles, int h) {
    int l = 1, r = Arrays.stream(piles).max().getAsInt();

    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (canFinish(piles, mid, h)) {
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }

    return l;
}

boolean canFinish(int[] piles, int speed, int h) {
    int hours = 0;
    for (int p : piles) {
        hours += (p + speed - 1) / speed;
    }
    return hours <= h;
}
```

### Minimum Capacity to Ship Packages in D Days

```java
int shipWithinDays(int[] weights, int days) {
    int l = Arrays.stream(weights).max().getAsInt();
    int r = Arrays.stream(weights).sum();

    while (l <= r) {
        int mid = l + (r - l) / 2;
        if (canShip(weights, mid, days)) {
            r = mid - 1;
        } else {
            l = mid + 1;
        }
    }

    return l;
}

boolean canShip(int[] weights, int cap, int days) {
    int d = 1, curr = 0;
    for (int w : weights) {
        if (curr + w > cap) {
            d++;
            curr = 0;
        }
        curr += w;
    }
    return d <= days;
}
```

---

## Find Minimum in Rotated Array

```java
int findMin(int[] nums) {
    int l = 0, r = nums.length - 1;

    while (l < r) {
        int mid = l + (r - l) / 2;
        if (nums[mid] > nums[r]) {
            l = mid + 1;   // minimum is in right half
        } else {
            r = mid;       // minimum is at mid or left of mid
        }
    }

    return nums[l];
}
```

---

## Common Mistakes

**Mistake 1: `(l + r) / 2` overflows in Java**
Java `int` overflows at ~2.1 billion. If `l` and `r` are both near `Integer.MAX_VALUE`, `l + r` wraps negative. Always use `l + (r - l) / 2`.

**Mistake 2: Infinite loop with `l <= r` and not moving the boundary**
If `condition(mid)` is True but you do `l = mid` (not `l = mid + 1`), you can get stuck. Always move by at least 1.

**Mistake 3: Wrong boundary for binary search on answer**
- `l = max(weights)` not 0 for ship packages (a package must fit in one trip)
- `r = max(piles)` not sum for Koko (eating faster than the biggest pile is pointless)

**Mistake 4: Off-by-one when finding leftmost/rightmost**
When you find target at mid, don't return immediately — record it and continue shrinking.

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Binary Search | Standard | O(log n) |
| Search in Rotated Sorted Array | Identify sorted half | O(log n) |
| Find Minimum in Rotated Array | Shrink toward min | O(log n) |
| Search a 2D Matrix | Treat as 1D array | O(log(m·n)) |
| Koko Eating Bananas | Search on answer | O(n log m) |
| Capacity to Ship Packages | Search on answer | O(n log S) |
| Median of Two Sorted Arrays | Binary search partition | O(log(min(m,n))) |
| Time Based Key-Value Store | Binary search in list | O(log n) |
