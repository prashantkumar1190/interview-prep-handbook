---
id: dsa-core-patterns-sliding-window
title: Sliding Window
slug: /dsa/core-patterns/sliding-window
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Sliding Window

## What It Is

Sliding window maintains a contiguous subarray (or substring) and slides it across the input, expanding/shrinking based on a constraint. It converts O(n²) brute-force substring/subarray searches into O(n).

**Two types:**
1. **Fixed-size window:** window size is given, slide one step at a time
2. **Variable-size window:** expand right to include, shrink left to satisfy constraint

---

## Fixed-Size Window

```java
// Maximum sum subarray of size k
int maxSumFixed(int[] nums, int k) {
    int windowSum = 0;
    for (int i = 0; i < k; i++) windowSum += nums[i];
    int maxSum = windowSum;

    for (int i = k; i < nums.length; i++) {
        windowSum += nums[i] - nums[i - k];   // add right, remove left
        maxSum = Math.max(maxSum, windowSum);
    }

    return maxSum;
}

// Max average subarray of size k
double findMaxAverage(int[] nums, int k) {
    int window = 0;
    for (int i = 0; i < k; i++) window += nums[i];
    int best = window;

    for (int i = k; i < nums.length; i++) {
        window += nums[i] - nums[i - k];
        best = Math.max(best, window);
    }

    return (double) best / k;
}
```

---

## Variable-Size Window Template

The universal template:

```java
int variableWindow(String s /*, ...constraint... */) {
    int l = 0;
    // state = whatever tracks window validity
    int result = 0;

    for (int r = 0; r < s.length(); r++) {
        // Expand window: include s.charAt(r)
        // state = update(state, s.charAt(r));

        // Shrink window: while constraint violated, remove from left
        while (/* !valid(state) */ false) {
            // state = remove(state, s.charAt(l));
            l++;
        }

        // Update result with current valid window
        result = Math.max(result, r - l + 1);
    }

    return result;
}
```

---

## Core Problems

### Longest Substring Without Repeating Characters

```java
int lengthOfLongestSubstring(String s) {
    Map<Character, Integer> charIndex = new HashMap<>();  // char → most recent index
    int l = 0, result = 0;

    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        if (charIndex.containsKey(c) && charIndex.get(c) >= l) {
            l = charIndex.get(c) + 1;  // jump left past the duplicate
        }

        charIndex.put(c, r);
        result = Math.max(result, r - l + 1);
    }

    return result;
}
```

### Longest Repeating Character Replacement

```java
int characterReplacement(String s, int k) {
    // Insight: a valid window has (window size - max freq char) <= k
    Map<Character, Integer> count = new HashMap<>();
    int maxFreq = 0, l = 0, result = 0;

    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        count.merge(c, 1, Integer::sum);
        maxFreq = Math.max(maxFreq, count.get(c));

        // Shrink if we need more than k replacements
        if ((r - l + 1) - maxFreq > k) {
            count.merge(s.charAt(l), -1, Integer::sum);
            l++;
        }

        result = Math.max(result, r - l + 1);
    }

    return result;
}
```

**Key insight:** we don't need to update `max_freq` on shrink. If `max_freq` is an overestimate, the window still won't grow larger than it was when that max was set — so the answer won't be incorrect.

### Minimum Window Substring

```java
String minWindow(String s, String t) {
    Map<Character, Integer> need = new HashMap<>();
    for (char c : t.toCharArray()) need.merge(c, 1, Integer::sum);

    Map<Character, Integer> have = new HashMap<>();
    int formed = 0;           // how many chars satisfy their required count
    int required = need.size(); // distinct chars in t that must be satisfied

    int l = 0;
    String result = "";
    int minLen = Integer.MAX_VALUE;

    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        have.merge(c, 1, Integer::sum);
        if (need.containsKey(c) && have.get(c).equals(need.get(c))) {
            formed++;
        }

        // Shrink from left while window is valid
        while (formed == required) {
            if (r - l + 1 < minLen) {
                minLen = r - l + 1;
                result = s.substring(l, r + 1);
            }

            char leftC = s.charAt(l);
            have.merge(leftC, -1, Integer::sum);
            if (need.containsKey(leftC) && have.get(leftC) < need.get(leftC)) {
                formed--;
            }
            l++;
        }
    }

    return result;
}
```

### Sliding Window Maximum

Covered in [monotonic.md](../02-linear-structures/monotonic.md) — uses a monotonic deque.

### Permutation in String (Fixed Window + Frequency)

```java
boolean checkInclusion(String s1, String s2) {
    if (s1.length() > s2.length()) return false;

    int[] need = new int[26];
    int[] have = new int[26];

    for (char c : s1.toCharArray()) need[c - 'a']++;

    int k = s1.length();

    for (int r = 0; r < s2.length(); r++) {
        have[s2.charAt(r) - 'a']++;

        if (r >= k) have[s2.charAt(r - k) - 'a']--;

        if (Arrays.equals(have, need)) return true;
    }

    return false;
}
```

---

## When to Reach for Sliding Window

| Signal | Type |
|--------|------|
| "Find max/min subarray of size k" | Fixed window |
| "Find shortest/longest substring with constraint" | Variable window |
| "Count subarrays satisfying X" | Variable window + at-most trick |
| Contiguous subarray/substring (not subsequence) | Sliding window |

**Not sliding window when:** subsequences (non-contiguous), need global ordering, non-subarray structure.

---

## At-Most K → Exactly K Trick

Count subarrays with exactly k distinct = at-most(k) - at-most(k-1):

```java
int subarraysWithKDistinct(int[] nums, int k) {
    return atMost(nums, k) - atMost(nums, k - 1);
}

int atMost(int[] nums, int k) {
    Map<Integer, Integer> count = new HashMap<>();
    int l = 0, result = 0;
    for (int r = 0; r < nums.length; r++) {
        count.merge(nums[r], 1, Integer::sum);
        while (count.size() > k) {
            count.merge(nums[l], -1, Integer::sum);
            if (count.get(nums[l]) == 0) count.remove(nums[l]);
            l++;
        }
        result += r - l + 1;  // all subarrays ending at r
    }
    return result;
}
```

---

## Practice Problems

| Problem | Type | Complexity |
|---------|------|------------|
| Maximum Average Subarray I | Fixed window | O(n) |
| Longest Substring Without Repeating | Variable | O(n) |
| Longest Repeating Character Replacement | Variable + max freq | O(n) |
| Permutation in String | Fixed window + frequency | O(n) |
| Minimum Window Substring | Variable + formed counter | O(n) |
| Sliding Window Maximum | Variable + deque | O(n) |
| Fruits Into Baskets | Variable (2 types) | O(n) |
| Subarrays with K Distinct | At-most K trick | O(n) |
