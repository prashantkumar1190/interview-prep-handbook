---
id: longest-substring-without-repeating-characters
title: Longest Substring Without Repeating Characters
slug: /dsa/problems/longest-substring-without-repeating-characters
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - sliding-window
---

# Longest Substring Without Repeating Characters

## Problem

Return the length of the longest contiguous piece of the string `s` in which no character appears twice.

## Examples

**Example 1**

```input
s = "abcabcbb"
```

```output
3
```

Explanation: "abc" has length 3

**Example 2**

```input
s = "bbbbb"
```

```output
1
```

**Example 3**

```input
s = "pwwkew"
```

```output
3
```

Explanation: "wke" has length 3

## Constraints

- 0 ≤ s.length ≤ 5×10⁴

## Hints

1. Use a sliding window with a HashSet to track characters in the current window.
2. When a duplicate is found, shrink from the left until the duplicate is removed.
3. Track window start with a pointer; use a HashMap to jump start directly to the right position.

## Approach

> **U:** String of ASCII chars (may include spaces, symbols); return length of longest substring with all unique chars; empty string returns 0.
> **M:** "Contiguous unique chars" → Variable sliding window + HashSet: expand right, shrink left on duplicate (O(n))
> **R:** Trace `"abcabcbb"`: add a,b,c → len=3; r=3 'a' in set → shrink left past 'a' → window="bca"; continue → `3` ✓ · Edge: `"bbbbb"` → window never grows past 1 → `1` ✓

Variable window. Expand right; when a duplicate enters, contract left until it's removed.

## Complexity

O(n) time, O(min(n, 128)) space for the character set.

## Solution

```java
public int lengthOfLongestSubstring(String s) {
    Set<Character> charSet = new HashSet<>();
    int l = 0, maxLen = 0;
    for (int r = 0; r < s.length(); r++) {
        while (charSet.contains(s.charAt(r))) {
            charSet.remove(s.charAt(l++));
        }
        charSet.add(s.charAt(r));
        maxLen = Math.max(maxLen, r - l + 1);
    }
    return maxLen;
}
```

## Starter code

```java starter
import java.util.*;

class Solution {
    public int lengthOfLongestSubstring(String s) {

        return 0;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.lengthOfLongestSubstring("abcabcbb")); // 3
        System.out.println(sol.lengthOfLongestSubstring("bbbbb"));    // 1
        System.out.println(sol.lengthOfLongestSubstring("pwwkew"));   // 3
    }
}
```

## Follow-ups

- What if the charset is only lowercase letters — can you use an array instead?
- What if you need to return the actual substring, not just the length?

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Substring with At Most K Distinct Characters | Medium | Allow k distinct types; map tracks counts |
| Fruit Into Baskets | Medium | At most 2 distinct fruit types — k=2 version |
| Minimum Window Substring | Hard | Variable window but must contain all chars of t |
| Longest Repeating Character Replacement | Medium | Allow k replacements to maximize window length |
| Maximum Erasure Value | Medium | Same structure; maximize sum not length |
