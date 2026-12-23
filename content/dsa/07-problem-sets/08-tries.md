---
id: dsa-problem-sets-tries
title: Tries
slug: /dsa/problem-sets/tries
track: dsa
prerequisites: []
minutes: 9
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

## Implement Trie (Prefix Tree)

> **U:** Only lowercase a-z? (assume yes); need insert, search (exact match), startsWith (prefix check); empty string edge case — clarify; case sensitive.
> **M:** "Prefix queries / autocomplete" → Trie with TrieNode[26] children + isEnd flag; O(L) per operation where L = word length
> **R:** insert("app"): root→a→p→p(isEnd=true); search("app")→follow a,p,p isEnd=true→`true` ✓; search("ap")→follow a,p isEnd=false→`false` ✓; startsWith("ap")→follow a,p exists→`true` ✓ · Edge: search("") → root.isEnd (depends on whether "" was inserted) ✓

**Problem:** Design a data structure that supports inserting a word, searching for an exact word, and checking if any word in the structure starts with a given prefix. All words consist of lowercase English letters.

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

**Complexity:** O(L) per operation, O(total characters) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Design Add and Search Words Data Structure | Medium | Same Trie structure but search supports `.` wildcard requiring DFS |
| Search Suggestions System | Medium | After each character typed, return top 3 lexicographic matches from Trie |
| Map Sum Pairs | Medium | Trie nodes store integer values; prefix query sums all values under prefix node |
| Replace Words | Medium | Trie stores roots; replace each word in sentence with its shortest matching root |
| Longest Word in Dictionary | Medium | Build Trie then BFS — only extend from nodes where isEnd=true |

---

## Design Add and Search Words Data Structure

> **U:** addWord stores exact words; search supports `.` wildcard (matches any single char); words only lowercase a-z; can a pattern be all dots? Yes — must try all 26 children recursively; return boolean only.
> **M:** "Search with wildcards (dots)" → Trie + DFS backtracking on `.`: try all 26 non-null children when encountering `.` (O(26^n) worst case for all-dot pattern, O(L) for exact match)
> **R:** addWord("bad"),addWord("dad"); search(".ad"): at '.', try all children → b→follow "ad"→isEnd=true → `true` ✓; search("b.."): b→try all→a→try all→d(isEnd=true) → `true` ✓ · Edge: pattern "." on empty trie → false ✓; pattern length > any stored word → false ✓

**Problem:** Design a data structure that supports adding words and searching for a word that may contain the wildcard `.`, which matches any single letter. All non-wildcard characters are lowercase English letters.

**`.` wildcard** matches any character. Use DFS with backtracking when encountering `.`.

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

**Complexity:** O(L) for exact match, O(26^L) worst case for all-wildcard pattern; O(total characters) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Implement Trie (Prefix Tree) | Medium | Same Trie structure without wildcard — simpler iterative traversal |
| Word Search II | Hard | Wildcard replaced by board DFS — matches path on a 2D grid instead |
| Wildcard Matching | Hard | Full wildcard matching (`*` and `?`) using DP instead of Trie |
| Regular Expression Matching | Hard | Regex `.` and `*` patterns — DP or recursion with memoization |
| Stream of Characters | Hard | Match a suffix of a character stream against stored words using reversed Trie |

---

## Word Search II (Hard)

> **U:** Board cells reusable across different words but not within a single word path; words list may contain duplicates (handle by nulling `word` after finding); return all found words in any order; characters are lowercase a-z.
> **M:** "Find words in a 2D grid" → Build Trie from word list + DFS from every board cell traversing Trie simultaneously; mark visited with `'#'`; prune when trie path DNE (O(m·n·4^L))
> **R:** board=`[["e","a"],["t","x"]]`, words=["eat"]: DFS from (0,0)'e'→trie has 'e'; go right to (0,1)'a'→trie path "ea"; go down to (1,1) no, go back; actually try (1,0)'t'→"eat" found, word="eat" added, word=null → `["eat"]` ✓ · Edge: same word reachable via two paths → `word=null` prevents duplicate ✓; word not in board → not added ✓

**Problem:** Given an `m×n` board of characters and a list of words, return all words that can be constructed from sequentially adjacent cells on the board. Each cell may be used at most once per word.

**Approach:** Build a Trie from the word list. DFS the board, traversing the Trie simultaneously — prune when trie path doesn't exist.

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

**Complexity:** O(m·n·4^L) with Trie pruning, O(W·L) space for the Trie.

**Why Trie beats brute force:** Brute force DFS for each word = O(words × m × n × 4^L). Trie combines all words into one DFS pass and prunes dead paths instantly.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Search | Medium | Single word on a board — DFS without Trie (simpler setup) |
| Design Add and Search Words | Medium | Wildcard `.` search in a Trie without the 2D board |
| Boggle Game | Hard | Same board DFS but score-based (all valid words, not just listed ones) |
| Number of Distinct Islands | Medium | DFS flood-fill shapes on a grid — no Trie, just shape encoding |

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
