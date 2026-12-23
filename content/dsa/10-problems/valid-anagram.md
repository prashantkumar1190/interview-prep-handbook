---
id: valid-anagram
title: Valid Anagram
slug: /dsa/problems/valid-anagram
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - arrays-hashing
---

# Valid Anagram

## Problem

Two strings `s` and `t` are anagrams when one is a rearrangement of the other: the same letters, each used the same number of times. Return `true` if `t` is an anagram of `s`, otherwise `false`.

## Examples

**Example 1**

```input
s = "anagram", t = "nagaram"
```

```output
true
```

**Example 2**

```input
s = "rat", t = "car"
```

```output
false
```

## Constraints

- 1 ≤ s.length, t.length ≤ 5×10⁴
- s and t consist of lowercase English letters

## Approach

> **U:** Lowercase English letters only (a-z); two separate strings; check if one is a rearrangement of the other; return bool.
> **M:** "Same char frequencies" → int[26] frequency array — increment for s, decrement for t (O(n))
> **R:** Trace `s="anagram", t="nagaram"`: both length 7; all counts cancel to 0 → `true` ✓ · Edge: `s="a", t="ab"` → lengths differ → `false` ✓

## Complexity

O(n) time, O(1) space (array size is fixed at 26).

## Solution

```java
public boolean isAnagram(String s, String t) {
    if (s.length() != t.length()) return false;
    int[] count = new int[26];
    for (char c : s.toCharArray()) count[c - 'a']++;
    for (char c : t.toCharArray()) {
        count[c - 'a']--;
        if (count[c - 'a'] < 0) return false;
    }
    return true;
}
```

## Starter code

```java starter
class Solution {
    public boolean isAnagram(String s, String t) {

        return false;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.isAnagram("anagram", "nagaram")); // true
        System.out.println(sol.isAnagram("rat", "car"));          // false
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Group Anagrams | Medium | Group all strings by anagram class — sorted form as hash key |
| Find All Anagrams in a String | Medium | Sliding window of size `p.length()` over s; return all start indices |
| Ransom Note | Easy | Same frequency check — can magazine chars cover ransom note |
| Minimum Steps to Make Two Strings Anagram | Medium | Count frequency differences; each difference = one swap |
| Palindrome Permutation | Easy | At most one char with odd count → valid palindrome anagram exists |
