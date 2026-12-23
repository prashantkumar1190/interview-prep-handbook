---
id: word-search-ii
title: Word Search II
slug: /dsa/problems/word-search-ii
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: hard
patterns:
  - tries
---

# Word Search II

## Problem

Given an `m×n` board of characters and a list of words, return all words that can be constructed from sequentially adjacent cells on the board. Each cell may be used at most once per word.

## Approach

> **U:** Board cells reusable across different words but not within a single word path; words list may contain duplicates (handle by nulling `word` after finding); return all found words in any order; characters are lowercase a-z.
> **M:** "Find words in a 2D grid" → Build Trie from word list + DFS from every board cell traversing Trie simultaneously; mark visited with `'#'`; prune when trie path DNE (O(m·n·4^L))
> **R:** board=`[["e","a"],["t","x"]]`, words=["eat"]: DFS from (0,0)'e'→trie has 'e'; go right to (0,1)'a'→trie path "ea"; go down to (1,1) no, go back; actually try (1,0)'t'→"eat" found, word="eat" added, word=null → `["eat"]` ✓ · Edge: same word reachable via two paths → `word=null` prevents duplicate ✓; word not in board → not added ✓

Build a Trie from the word list. DFS the board, traversing the Trie simultaneously — prune when trie path doesn't exist.

## Complexity

O(m·n·4^L) with Trie pruning, O(W·L) space for the Trie.

## Solution

```java
public List<String> findWords(char[][] board, String[] words) {
    TrieNode root = new TrieNode();
    for (String word : words) {
        TrieNode curr = root;
        for (char c : word.toCharArray()) {
            int i = c - 'a';
            if (curr.children[i] == null) curr.children[i] = new TrieNode();
            curr = curr.children[i];
        }
        curr.word = word;
    }

    List<String> result = new ArrayList<>();
    int m = board.length, n = board[0].length;
    for (int i = 0; i < m; i++)
        for (int j = 0; j < n; j++)
            dfs(board, i, j, root, result);
    return result;
}

private void dfs(char[][] board, int r, int c, TrieNode node, List<String> result) {
    if (r < 0 || r >= board.length || c < 0 || c >= board[0].length) return;
    char ch = board[r][c];
    if (ch == '#' || node.children[ch - 'a'] == null) return;

    TrieNode next = node.children[ch - 'a'];
    if (next.word != null) {
        result.add(next.word);
        next.word = null;  // avoid duplicates
    }

    board[r][c] = '#';  // mark visited
    dfs(board, r + 1, c, next, result);
    dfs(board, r - 1, c, next, result);
    dfs(board, r, c + 1, next, result);
    dfs(board, r, c - 1, next, result);
    board[r][c] = ch;  // restore
}

private static class TrieNode {
    TrieNode[] children = new TrieNode[26];
    String word = null;
}
```

**Why Trie beats brute force:** Brute force DFS for each word = O(words × m × n × 4^L). Trie combines all words into one DFS pass and prunes dead paths instantly.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Search | Medium | Single word on a board — DFS without Trie (simpler setup) |
| Design Add and Search Words | Medium | Wildcard `.` search in a Trie without the 2D board |
| Boggle Game | Hard | Same board DFS but score-based (all valid words, not just listed ones) |
| Number of Distinct Islands | Medium | DFS flood-fill shapes on a grid — no Trie, just shape encoding |
