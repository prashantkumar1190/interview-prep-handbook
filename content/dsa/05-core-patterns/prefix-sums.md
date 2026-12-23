---
id: dsa-core-patterns-prefix-sums
title: Prefix Sums
slug: /dsa/core-patterns/prefix-sums
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Prefix Sums

## What It Is

A prefix sum array where `prefix[i]` = sum of all elements from index 0 to i-1. This lets you answer "what is the sum of elements from index l to r?" in O(1) after O(n) preprocessing.

```
nums:   [3,  1,  4,  1,  5,  9,  2,  6]
prefix: [0,  3,  4,  8,  9, 14, 23, 25, 31]

Sum from index 2 to 5 = prefix[6] - prefix[2] = 23 - 4 = 19
Check: 4 + 1 + 5 + 9 = 19 ✓
```

**Formula:** `sum(l, r)` = `prefix[r+1] - prefix[l]`

---

## Complexity

| Operation | With prefix sum | Without |
|-----------|----------------|---------|
| Build | O(n) | — |
| Range sum query | O(1) | O(n) per query |
| Space | O(n) | O(1) |

Wins when you need multiple range queries on a static array.

---

## Basic Prefix Sum

```java
int[] buildPrefix(int[] nums) {
    int[] prefix = new int[nums.length + 1];
    for (int i = 0; i < nums.length; i++) {
        prefix[i + 1] = prefix[i] + nums[i];
    }
    return prefix;
}

int rangeSum(int[] prefix, int l, int r) {
    return prefix[r + 1] - prefix[l];
}
```

---

## Subarray Sum Equals K

Pairs prefix sums with a hash map to find subarrays summing to k:

```java
int subarraySum(int[] nums, int k) {
    int count = 0, prefix = 0;
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 1);  // prefix sum → how many times seen

    for (int n : nums) {
        prefix += n;

        // If (prefix - k) was seen before, those subarrays sum to k
        count += seen.getOrDefault(prefix - k, 0);

        seen.merge(prefix, 1, Integer::sum);
    }

    return count;
}
```

**Key insight:** `subarray(l, r) = k` ⟺ `prefix[r+1] - prefix[l] = k` ⟺ `prefix[r+1] - k = prefix[l]`. So for each `prefix[r+1]`, look up how many previous positions had `prefix = prefix[r+1] - k`.

**Why `{0: 1}`?** A prefix sum of 0 means the entire subarray from index 0 is a valid answer.

---

## Contiguous Array (Equal 0s and 1s)

Classic transform: treat 0 as -1. Then equal 0s and 1s → subarray sum = 0.

```java
int findMaxLength(int[] nums) {
    int prefix = 0, best = 0;
    // firstSeen[prefix_sum] = earliest index with that prefix sum
    Map<Integer, Integer> firstSeen = new HashMap<>();
    firstSeen.put(0, -1);

    for (int i = 0; i < nums.length; i++) {
        prefix += (nums[i] == 1) ? 1 : -1;

        if (firstSeen.containsKey(prefix)) {
            best = Math.max(best, i - firstSeen.get(prefix));
        } else {
            firstSeen.put(prefix, i);
        }
    }

    return best;
}
```

---

## Product Array Except Self

Prefix products (and suffix products) avoid division:

```java
int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] result = new int[n];
    Arrays.fill(result, 1);

    // result[i] = product of all elements to the left of i
    int left = 1;
    for (int i = 0; i < n; i++) {
        result[i] = left;
        left *= nums[i];
    }

    // Multiply in suffix products (right to left)
    int right = 1;
    for (int i = n - 1; i >= 0; i--) {
        result[i] *= right;
        right *= nums[i];
    }

    return result;
}
// O(n) time, O(1) extra space (output array doesn't count)
```

---

## 2D Prefix Sum

```java
int[][] build2dPrefix(int[][] matrix) {
    int rows = matrix.length, cols = matrix[0].length;
    int[][] prefix = new int[rows + 1][cols + 1];

    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            prefix[r+1][c+1] = (matrix[r][c]
                              + prefix[r][c+1]
                              + prefix[r+1][c]
                              - prefix[r][c]);
        }
    }
    return prefix;
}

int query2d(int[][] prefix, int r1, int c1, int r2, int c2) {
    return (prefix[r2+1][c2+1]
          - prefix[r1][c2+1]
          - prefix[r2+1][c1]
          + prefix[r1][c1]);
}
```

---

## Prefix Sum + Hash Map Patterns

| Problem type | Transform | Hash map stores |
|-------------|-----------|-----------------|
| Count subarrays with sum = k | — | {prefix → count} |
| Longest subarray with sum = k | — | {prefix → first index} |
| Equal 0s and 1s | 0 → -1 | {prefix → first index} |
| Subarray divisible by k | modular arithmetic | {prefix % k → first index} |
| Max subarray (Kadane's) | rolling max | — (no hash needed) |

### Subarray Divisible by K

```java
int subarraysDivByK(int[] nums, int k) {
    int count = 0, prefix = 0;
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 1);

    for (int n : nums) {
        prefix = ((prefix + n) % k + k) % k;  // +k handles negative mod in Java
        count += seen.getOrDefault(prefix, 0);
        seen.merge(prefix, 1, Integer::sum);
    }

    return count;
}
```

---

## Practice Problems

| Problem | Technique | Complexity |
|---------|-----------|------------|
| Range Sum Query | Prefix sum | O(1) query |
| Subarray Sum Equals K | Prefix + hash map | O(n) |
| Product of Array Except Self | Prefix + suffix products | O(n) |
| Contiguous Array | Prefix + hash (0→-1 transform) | O(n) |
| Subarray Sum Divisible by K | Prefix mod + hash | O(n) |
| Count of Range Sum | Merge sort / BIT | O(n log n) |
| 2D Range Sum Queries | 2D prefix sum | O(1) query |
