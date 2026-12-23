---
id: group-anagrams
title: Group Anagrams
slug: /dsa/problems/group-anagrams
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Group Anagrams

## Problem

Given a list of strings `strs`, put strings that are anagrams of each other (same letters with the same counts, in any order) into the same group. Return the groups; neither the order of the groups nor the order inside a group matters.

## Examples

**Example 1**

```input
strs = ["eat","tea","tan","ate","nat","bat"]
```

```output
[["bat"],["nat","tan"],["ate","eat","tea"]]
```

**Example 2**

```input
strs = [""]
```

```output
[[""]]
```

## Constraints

- 1 ≤ strs.length ≤ 10⁴
- 0 ≤ strs[i].length ≤ 100

## Approach

> **U:** All lowercase letters; output order doesn't matter; groups can be size 1; empty string `""` is a valid input (anagram of itself).
> **M:** "Group by sorted form" → HashMap<SortedString, List> (O(n · k log k))
> **R:** Trace `["eat","tea","tan","ate","nat","bat"]`: "eat"→"aet", "tea"→"aet" (same group); "tan"→"ant", "nat"→"ant"; "bat"→"abt" → 3 groups ✓ · Edge: `[""]` → one group with one empty string ✓

**Key insight:** Anagrams have the same sorted form — use that as the hash key.

## Complexity

O(n · k log k) where k = max string length.

## Solution

```java
public List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> groups = new HashMap<>();
    for (String s : strs) {
        char[] chars = s.toCharArray();
        Arrays.sort(chars);
        String key = new String(chars);
        groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(groups.values());
}
```

## Starter code

```java starter
import java.util.*;

class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {

        return new ArrayList<>();
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.groupAnagrams(new String[]{"eat","tea","tan","ate","nat","bat"}));
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Anagram | Easy | Same idea — just check two strings instead of grouping many |
| Find All Anagrams in a String | Medium | Sliding window of size `p.length()` + frequency map comparison |
| Sort Characters By Frequency | Medium | Group by character frequency, not sorted form |
| Minimum Steps to Make Two Strings Anagram | Medium | Count char frequency diff — how many swaps needed |
| Palindrome Permutation | Easy | Check if any anagram of string is a palindrome (at most one odd-count char) |
