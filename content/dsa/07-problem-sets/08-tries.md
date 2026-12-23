---
id: dsa-problem-sets-tries
title: Tries
slug: /dsa/problem-sets/tries
track: dsa
prerequisites: []
minutes: 3
tags: []
---

# Tries

## Core Concept

A trie (prefix tree) stores strings as a tree where each node represents one character. It enables O(m) word insertion, search, and prefix queries where m is the word length.

```
insert("apple"), insert("app"), insert("apt")

      root
       |
       a
       |
       p
      / \
     p   t
     |
     l   e (endOfWord)
     |
     e (endOfWord)
```

**TrieNode structure:**
```java
class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean isEnd = false;
}
```

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Implement Trie (Prefix Tree)](../10-problems/implement-trie-prefix-tree.md) | Medium |
| [Design Add and Search Words Data Structure](../10-problems/design-add-and-search-words-data-structure.md) | Medium |
| [Word Search II](../10-problems/word-search-ii.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Can you implement autocomplete with a Trie?"*
   → Yes. Find the prefix node (standard `startsWith` traversal), then DFS from that node to collect all words. Store words at their end nodes to avoid re-traversal up the tree.

2. *"How do you count all words with a given prefix?"*
   → Add a `count` field to each `TrieNode` that increments on insert. Query `startsWith` prefix → return that node's count.

3. *"How do you handle deletion from a Trie?"*
   → Traverse to end of word, set `isEnd = false`. Optionally prune: walk back up and remove nodes that have no children and `isEnd = false`. Be careful not to delete shared prefixes.

4. *"What's the memory trade-off of Trie vs HashMap for string lookup?"*
   → HashMap: O(L) per lookup, O(total characters) space but no prefix sharing. Trie: O(L) per lookup, shares prefixes — better when many strings share prefixes (autocomplete, dictionaries), worse otherwise.

5. *"In Word Search II, why do we set `next.word = null` after finding a word?"*
   → To prevent adding the same word multiple times if the board contains multiple paths to it. The null check is a deduplication mechanism.

**Complexity reference:**

| Operation | Time | Space |
|---|---|---|
| Trie insert | O(L) | O(L) per word |
| Trie search/startsWith | O(L) | O(1) |
| Word Search II (DFS+Trie) | O(m×n×4^L) with pruning | O(W×L) for trie |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Replace Words | Medium | Trie find shortest prefix to replace full word |
| Longest Word in Dictionary | Medium | BFS or Trie — build incrementally |
| Map Sum Pairs | Medium | Trie with integer values, prefix sum |
| Search Suggestions System | Medium | Trie + collect top 3 at each prefix node |
| Stream of Characters | Hard | Reversed Trie to match suffixes in a stream |

---

## Pattern Recognition

```
"Prefix matching / autocomplete"       → Trie
"Search with wildcards (dots)"         → Trie + DFS backtracking on '.'
"Find words in a 2D grid"              → Trie + board DFS (prune dead branches)
"Group strings by shared prefix"       → Trie traversal
"Efficient prefix queries"             → Trie vs. sorting + binary search (simpler)
```
