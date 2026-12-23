---
id: valid-palindrome
title: Valid Palindrome
slug: /dsa/problems/valid-palindrome
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - two-pointers
---

# Valid Palindrome

## Problem

Lowercase every letter of the string `s` and throw away every character that is not a letter or digit. Return `true` if what remains reads the same from both ends, otherwise `false`.

## Examples

**Example 1**

```input
s = "A man, a plan, a canal: Panama"
```

```output
true
```

Explanation: "amanaplanacanalpanama" is a palindrome

**Example 2**

```input
s = "race a car"
```

```output
false
```

## Constraints

- 1 ≤ s.length ≤ 2×10⁵

## Hints

1. Strip all non-alphanumeric chars and lowercase — then compare forward/backward.
2. Can you avoid creating a new string? Use two pointers from both ends.
3. Move left pointer right until alphanumeric; move right pointer left until alphanumeric; compare.

## Approach

> **U:** Ignore non-alphanumeric chars; case-insensitive; empty string (after filtering) is a palindrome; return bool — not indices.
> **M:** "Compare from both ends ignoring non-alphanumeric" → Two pointers converging inward with skip logic (O(n))
> **R:** Trace `"A man, a plan, a canal: Panama"`: skip punctuation/spaces; l='A', r='a' → match (case-insensitive); converge inward → all chars match → `true` ✓ · Edge: `"race a car"` → at some point 'e' vs 'c' → `false` ✓

## Complexity

O(n) time, O(1) space.

## Solution

```java
public boolean isPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;
        while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
        if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r)))
            return false;
        l++; r--;
    }
    return true;
}
```

## Starter code

```java starter
class Solution {
    public boolean isPalindrome(String s) {

        return true;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.isPalindrome("A man, a plan, a canal: Panama")); // true
        System.out.println(sol.isPalindrome("race a car"));                       // false
    }
}
```

## Follow-ups

- What if the string contains Unicode characters?
- Follow-up (LC 680): Valid Palindrome II — can delete at most one character.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Palindrome II | Easy | Allow one deletion — two pointers with one retry on mismatch |
| Palindromic Substrings | Medium | Count all palindromic substrings — expand around each center |
| Longest Palindromic Substring | Medium | Find the longest palindrome — expand around center O(n²) or Manacher O(n) |
| Palindrome Number | Easy | No string conversion; reverse half and compare |
| Find Closest Palindrome | Hard | Nearest palindromic number — string manipulation + edge cases |
