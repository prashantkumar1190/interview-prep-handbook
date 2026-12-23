---
id: dsa-core-patterns-two-pointers
title: Two Pointers
slug: /dsa/core-patterns/two-pointers
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Two Pointers

## What It Is

Two pointers is a technique where you maintain two indices into an array or string and move them based on some condition. It eliminates the need for nested loops in many problems.

**Core insight:** when elements are sorted or the structure has monotonicity, two pointers can explore the search space in a single pass.

---

## Two-Pointer Patterns

### Pattern 1: Opposite Ends (Converging)

Start one pointer at the left, one at the right. Move them toward each other.

```java
// Two Sum II — sorted array
int[] twoSumSorted(int[] numbers, int target) {
    int l = 0, r = numbers.length - 1;

    while (l < r) {
        int s = numbers[l] + numbers[r];
        if (s == target) {
            return new int[]{l + 1, r + 1};
        } else if (s < target) {
            l++;   // need larger sum
        } else {
            r--;   // need smaller sum
        }
    }

    return new int[]{};
}

// Valid Palindrome
boolean isPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;
        while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
        if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) {
            return false;
        }
        l++; r--;
    }
    return true;
}
```

### Pattern 2: Same Direction (Fast/Slow)

Both pointers start at the same end and move in the same direction at different speeds.

```java
// Remove Duplicates from Sorted Array
int removeDuplicates(int[] nums) {
    if (nums.length == 0) return 0;
    int write = 1;   // write pointer — where next unique goes

    for (int read = 1; read < nums.length; read++) {
        if (nums[read] != nums[read - 1]) {
            nums[write] = nums[read];
            write++;
        }
    }

    return write;
}

// Move Zeroes
void moveZeroes(int[] nums) {
    int write = 0;
    for (int read = 0; read < nums.length; read++) {
        if (nums[read] != 0) {
            nums[write] = nums[read];
            write++;
        }
    }

    while (write < nums.length) {
        nums[write] = 0;
        write++;
    }
}
```

### Pattern 3: Container With Most Water

```java
int maxArea(int[] height) {
    int l = 0, r = height.length - 1;
    int maxWater = 0;

    while (l < r) {
        int water = (r - l) * Math.min(height[l], height[r]);
        maxWater = Math.max(maxWater, water);

        // Move the shorter wall — moving the taller can only decrease width
        // and the min can only stay the same or decrease
        if (height[l] < height[r]) {
            l++;
        } else {
            r--;
        }
    }

    return maxWater;
}
```

### Pattern 4: Three Sum

Reduce 3-sum to 2-sum with a fixed first element:

```java
List<List<Integer>> threeSum(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> result = new ArrayList<>();

    for (int i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] == nums[i - 1]) continue;  // skip duplicates for first element

        int l = i + 1, r = nums.length - 1;

        while (l < r) {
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

---

## Trapping Rain Water (Two-Pointer)

Cleaner than the monotonic stack approach:

```java
int trap(int[] height) {
    int l = 0, r = height.length - 1;
    int leftMax = 0, rightMax = 0;
    int water = 0;

    while (l < r) {
        if (height[l] <= height[r]) {
            if (height[l] >= leftMax) {
                leftMax = height[l];
            } else {
                water += leftMax - height[l];
            }
            l++;
        } else {
            if (height[r] >= rightMax) {
                rightMax = height[r];
            } else {
                water += rightMax - height[r];
            }
            r--;
        }
    }

    return water;
}
```

**Key insight:** at each step, we process whichever side has the smaller boundary. We know the water at that position is determined by the smaller side's max — the other side will be at least as tall.

---

## When to Reach for Two Pointers

| Signal | Two-pointer type |
|--------|-----------------|
| Sorted array, find pair with property | Opposite ends |
| Remove elements in-place | Write pointer (same direction) |
| Palindrome check | Opposite ends |
| Linked list cycle | Fast/slow (covered in linked-lists.md) |
| Partitioning array | Same direction |

**Prerequisites:** usually works best when the array is sorted, or when moving a pointer in one direction strictly changes the value being optimized.

---

## Pitfalls

**Pitfall 1: Duplicate handling in 3-sum**
After finding a valid triple, skip over duplicates before moving pointers, or you'll return duplicate triples.

**Pitfall 2: Loop termination with `l < r` vs `l <= r`**
For converging pointers, use `l < r` — if they cross, there's no pair to check.

**Pitfall 3: Forgetting to sort**
Most opposite-ends two-pointer problems require a sorted array. Missing the sort = wrong answer.

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Two Sum II | Opposite ends | O(n) |
| Three Sum | Fixed + opposite ends | O(n²) |
| Container With Most Water | Opposite ends (converge shorter) | O(n) |
| Trapping Rain Water | Two pointers from edges | O(n) |
| Valid Palindrome | Opposite ends | O(n) |
| Move Zeroes | Write pointer | O(n) |
| Remove Duplicates | Write pointer | O(n) |
| Squares of Sorted Array | Opposite ends, fill from back | O(n) |
