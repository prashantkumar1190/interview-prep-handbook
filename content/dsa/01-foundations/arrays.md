---
id: dsa-foundations-arrays
title: Arrays
slug: /dsa/foundations/arrays
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Arrays

## What It Is

An array is a contiguous block of memory where every element sits at a known offset. This is what makes random access O(1).

```
index:  0    1    2    3    4
value: [10,  20,  30,  40,  50]
addr:  100  104  108  112  116   (4 bytes per int)

arr[3] = base_addr + 3 * element_size = 100 + 12 = 112
```

No searching needed — the CPU computes the address directly.

---

## Complexity Reference

| Operation | Array (dynamic) | Notes |
|-----------|----------------|-------|
| Access by index | O(1) | Direct address calculation |
| Search (unsorted) | O(n) | Must scan |
| Search (sorted) | O(log n) | Binary search |
| Insert at end | O(1) amortized | Occasional O(n) copy when resizing |
| Insert at index i | O(n) | Shift elements right |
| Delete at end | O(1) | |
| Delete at index i | O(n) | Shift elements left |

---

## Key Techniques

### Two-Pass

When one pass isn't enough information, do two:

```java
// Product of array except self — can't use division
// Pass 1: left products
// Pass 2: right products
int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] result = new int[n];
    Arrays.fill(result, 1);

    int left = 1;
    for (int i = 0; i < n; i++) {
        result[i] = left;
        left *= nums[i];
    }

    int right = 1;
    for (int i = n - 1; i >= 0; i--) {
        result[i] *= right;
        right *= nums[i];
    }

    return result;
}
// Time O(n), Space O(1) (not counting output)
```

### In-Place Modification

Write results back into the input array to avoid O(n) extra space:

```java
// Remove duplicates from sorted array
int removeDuplicates(int[] nums) {
    int k = 1;  // write pointer
    for (int i = 1; i < nums.length; i++) {
        if (nums[i] != nums[i - 1]) {
            nums[k++] = nums[i];
        }
    }
    return k;
}
```

Pattern: maintain a **write pointer** that only advances when you have something worth keeping.

### Sorting as a Preprocessing Step

Sorting costs O(n log n) but often unlocks O(n) solutions afterward:

```java
// 3Sum — O(n²) instead of O(n³)
List<List<Integer>> threeSum(int[] nums) {
    Arrays.sort(nums);           // O(n log n)
    List<List<Integer>> result = new ArrayList<>();
    for (int i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] == nums[i - 1]) continue;  // skip duplicates
        int l = i + 1, r = nums.length - 1;
        while (l < r) {          // O(n) per i → total O(n²)
            int s = nums[i] + nums[l] + nums[r];
            if (s == 0) {
                result.add(Arrays.asList(nums[i], nums[l], nums[r]));
                while (l < r && nums[l] == nums[l + 1]) l++;
                while (l < r && nums[r] == nums[r - 1]) r--;
                l++; r--;
            } else if (s < 0) {
                l++;
            } else {
                r--;
            }
        }
    }
    return result;
}
```

### Kadane's Algorithm (Maximum Subarray)

The classic O(n) subarray pattern:

```java
int maxSubarray(int[] nums) {
    int maxSum = nums[0];
    int current = nums[0];
    for (int i = 1; i < nums.length; i++) {
        current = Math.max(nums[i], current + nums[i]);  // restart if current sum dragged negative
        maxSum = Math.max(maxSum, current);
    }
    return maxSum;
}
```

**Intuition:** at each position, choose: start fresh from here, or extend the existing subarray.

---

## Common Array Problems by Pattern

### "Find a pair/triplet that sums to X"
→ Sort first, then two pointers or hash map

### "Find max/min subarray of size K"
→ Sliding window

### "Find subarray with sum = K"
→ Prefix sums + hash map

### "Rearrange / rotate array"
→ Reverse trick or cycle detection

```java
// Rotate array right by k
void rotate(int[] nums, int k) {
    int n = nums.length;
    k = k % n;
    reverse(nums, 0, n - 1);    // reverse all
    reverse(nums, 0, k - 1);    // reverse first k
    reverse(nums, k, n - 1);    // reverse rest
}
// O(n) time, O(1) space

void reverse(int[] nums, int l, int r) {
    while (l < r) { int tmp = nums[l]; nums[l++] = nums[r]; nums[r--] = tmp; }
}
```

---

## Java Specifics

```java
// ArrayList (dynamic array) — use when size varies
List<Integer> nums = new ArrayList<>(Arrays.asList(3, 1, 4, 1, 5));

Collections.sort(nums);            // in-place sort, O(n log n)
new ArrayList<>(nums);             // copy of list, O(n)
Collections.reverse(nums);        // in-place reverse, O(n)
nums.add(x);                      // O(1) amortized append
nums.remove(nums.size() - 1);     // O(1) remove from end
nums.remove(0);                   // O(n) — shifts everything
nums.add(i, x);                   // O(n) insert at index
nums.subList(i, j);               // O(1) view (not a copy)

// int[] (primitive array) — use when size is fixed
int[] arr = new int[n];
Arrays.sort(arr);                 // O(n log n)
Arrays.copyOf(arr, n);            // copy first n elements, O(n)
Arrays.fill(arr, 0);              // fill all with value, O(n)
int[] copy = arr.clone();         // O(n) copy

// Iterate with index
for (int i = 0; i < nums.size(); i++) { /* use i and nums.get(i) */ }

// Enhanced for (no index)
for (int val : nums) { /* use val */ }

// Parallel iteration (no built-in zip — use index loop)
for (int i = 0; i < Math.min(a.length, b.length); i++) {
    // use a[i] and b[i]
}
```

---

## Pitfalls

**Pitfall 1: Modifying a list while iterating**
```java
// WRONG — ConcurrentModificationException
for (int x : nums) {
    if (x < 0) nums.remove((Integer) x);
}

// RIGHT — removeIf or collect new list
nums.removeIf(x -> x < 0);   // cleanest
```

**Pitfall 2: Arrays.asList returns fixed-size list**
```java
List<Integer> fixed = Arrays.asList(1, 2, 3);
fixed.add(4);   // UnsupportedOperationException!

// RIGHT — wrap in ArrayList
List<Integer> mutable = new ArrayList<>(Arrays.asList(1, 2, 3));
```

**Pitfall 3: int[] vs Integer[] with Collections**
```java
int[] arr = {1, 2, 3};
// Arrays.asList(arr) gives List<int[]> — NOT List<Integer>!
List<Integer> list = Arrays.stream(arr).boxed().collect(Collectors.toList()); // RIGHT
```

**Pitfall 4: Integer comparison with ==**
```java
Integer a = 128, b = 128;
a == b;        // false — different objects above cache range [-128, 127]
a.equals(b);   // true — always use equals() for Integer
```

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Two Sum | Hash map | O(n) |
| Contains Duplicate | Hash set | O(n) |
| Product of Array Except Self | Two-pass | O(n) |
| Maximum Subarray | Kadane's | O(n) |
| Rotate Array | Reverse trick | O(n) |
| 3Sum | Sort + two pointers | O(n²) |
| Merge Intervals | Sort + merge | O(n log n) |
