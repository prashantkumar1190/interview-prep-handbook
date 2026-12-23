---
id: implement-trie-prefix-tree
title: Implement Trie (Prefix Tree)
slug: /dsa/problems/implement-trie-prefix-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - tries
---

# Implement Trie (Prefix Tree)

## Problem

Design a data structure that supports inserting a word, searching for an exact word, and checking if any word in the structure starts with a given prefix. All words consist of lowercase English letters.

## Approach

> **U:** Only lowercase a-z? (assume yes); need insert, search (exact match), startsWith (prefix check); empty string edge case — clarify; case sensitive.
> **M:** "Prefix queries / autocomplete" → Trie with TrieNode[26] children + isEnd flag; O(L) per operation where L = word length
> **R:** insert("app"): root→a→p→p(isEnd=true); search("app")→follow a,p,p isEnd=true→`true` ✓; search("ap")→follow a,p isEnd=false→`false` ✓; startsWith("ap")→follow a,p exists→`true` ✓ · Edge: search("") → root.isEnd (depends on whether "" was inserted) ✓

## Complexity

O(L) per operation, O(total characters) space.

## Solution

```java
class Trie {
    private TrieNode root = new TrieNode();

    public void insert(String word) {
        TrieNode curr = root;
        for (char c : word.toCharArray()) {
            int i = c - 'a';
            if (curr.children[i] == null) curr.children[i] = new TrieNode();
            curr = curr.children[i];
        }
        curr.isEnd = true;
    }

    public boolean search(String word) {
        TrieNode curr = root;
        for (char c : word.toCharArray()) {
            int i = c - 'a';
            if (curr.children[i] == null) return false;
            curr = curr.children[i];
        }
        return curr.isEnd;
    }

    public boolean startsWith(String prefix) {
        TrieNode curr = root;
        for (char c : prefix.toCharArray()) {
            int i = c - 'a';
            if (curr.children[i] == null) return false;
            curr = curr.children[i];
        }
        return true;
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
| Design Add and Search Words Data Structure | Medium | Same Trie structure but search supports `.` wildcard requiring DFS |
| Search Suggestions System | Medium | After each character typed, return top 3 lexicographic matches from Trie |
| Map Sum Pairs | Medium | Trie nodes store integer values; prefix query sums all values under prefix node |
| Replace Words | Medium | Trie stores roots; replace each word in sentence with its shortest matching root |
| Longest Word in Dictionary | Medium | Build Trie then BFS — only extend from nodes where isEnd=true |
