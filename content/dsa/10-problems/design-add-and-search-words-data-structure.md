---
id: design-add-and-search-words-data-structure
title: Design Add and Search Words Data Structure
slug: /dsa/problems/design-add-and-search-words-data-structure
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - tries
---

# Design Add and Search Words Data Structure

## Problem

Design a data structure that supports adding words and searching for a word that may contain the wildcard `.`, which matches any single letter. All non-wildcard characters are lowercase English letters.

## Approach

> **U:** addWord stores exact words; search supports `.` wildcard (matches any single char); words only lowercase a-z; can a pattern be all dots? Yes — must try all 26 children recursively; return boolean only.
> **M:** "Search with wildcards (dots)" → Trie + DFS backtracking on `.`: try all 26 non-null children when encountering `.` (O(26^n) worst case for all-dot pattern, O(L) for exact match)
> **R:** addWord("bad"),addWord("dad"); search(".ad"): at '.', try all children → b→follow "ad"→isEnd=true → `true` ✓; search("b.."): b→try all→a→try all→d(isEnd=true) → `true` ✓ · Edge: pattern "." on empty trie → false ✓; pattern length > any stored word → false ✓

**`.` wildcard** matches any character. Use DFS with backtracking when encountering `.`.

## Complexity

O(L) for exact match, O(26^L) worst case for all-wildcard pattern; O(total characters) space.

## Solution

```java
class WordDictionary {
    private TrieNode root = new TrieNode();

    public void addWord(String word) {
        TrieNode curr = root;
        for (char c : word.toCharArray()) {
            int i = c - 'a';
            if (curr.children[i] == null) curr.children[i] = new TrieNode();
            curr = curr.children[i];
        }
        curr.isEnd = true;
    }

    public boolean search(String word) {
        return dfs(word, 0, root);
    }

    private boolean dfs(String word, int idx, TrieNode node) {
        if (idx == word.length()) return node.isEnd;
        char c = word.charAt(idx);
        if (c == '.') {
            for (TrieNode child : node.children) {
                if (child != null && dfs(word, idx + 1, child)) return true;
            }
            return false;
        } else {
            int i = c - 'a';
            if (node.children[i] == null) return false;
            return dfs(word, idx + 1, node.children[i]);
        }
    }

    private static class TrieNode {
        TrieNode[] children = new TrieNode[26];
        boolean isEnd = false;
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Implement Trie (Prefix Tree) | Medium | Same Trie structure without wildcard — simpler iterative traversal |
| Word Search II | Hard | Wildcard replaced by board DFS — matches path on a 2D grid instead |
| Wildcard Matching | Hard | Full wildcard matching (`*` and `?`) using DP instead of Trie |
| Regular Expression Matching | Hard | Regex `.` and `*` patterns — DP or recursion with memoization |
| Stream of Characters | Hard | Match a suffix of a character stream against stored words using reversed Trie |
