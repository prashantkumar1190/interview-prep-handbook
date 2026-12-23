---
id: dsa-trees-tries
title: Tries (Prefix Trees)
slug: /dsa/trees/tries
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Tries (Prefix Trees)

## What It Is

A trie is a tree where each path from root to a node spells out a prefix. Each node represents one character.

```
Words: ["apple", "app", "api", "bat"]

        (root)
        /    \
       a      b
       |      |
       p      a
      / \      \
     p   i      t
     |   |     [bat]
     l   [api]
     |
     e
   [apple]
  [app] ←(app ends here too)
```

**Key properties:**
- Root represents empty string
- Each node stores whether it's the end of a valid word
- Shared prefixes share the same path → space efficient when many words share prefixes

---

## Complexity

| Operation | Time | Space |
|-----------|------|-------|
| Insert word of length m | O(m) | O(m) new nodes |
| Search word of length m | O(m) | O(1) |
| Starts-with prefix | O(m) | O(1) |
| Total space for n words avg length m | O(n·m) worst | O(alphabet·n·m) with array nodes |

Compare to hash set: O(1) average search but O(1) prefix search is impossible.

---

## Implementation

```java
class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean isEnd = false;  // marks a complete word
}

class Trie {
    private final TrieNode root = new TrieNode();

    void insert(String word) {
        TrieNode node = root;
        for (char c : word.toCharArray()) {
            int idx = c - 'a';
            if (node.children[idx] == null) node.children[idx] = new TrieNode();
            node = node.children[idx];
        }
        node.isEnd = true;
    }

    boolean search(String word) {
        TrieNode node = root;
        for (char c : word.toCharArray()) {
            int idx = c - 'a';
            if (node.children[idx] == null) return false;
            node = node.children[idx];
        }
        return node.isEnd;  // must be a complete word
    }

    boolean startsWith(String prefix) {
        TrieNode node = root;
        for (char c : prefix.toCharArray()) {
            int idx = c - 'a';
            if (node.children[idx] == null) return false;
            node = node.children[idx];
        }
        return true;  // any word with this prefix exists
    }
}
```

---

## Design Add and Search Words

Supports `.` wildcard — requires DFS:

```java
class WordDictionary {
    private final TrieNode root = new TrieNode();

    void addWord(String word) {
        TrieNode node = root;
        for (char c : word.toCharArray()) {
            int idx = c - 'a';
            if (node.children[idx] == null) node.children[idx] = new TrieNode();
            node = node.children[idx];
        }
        node.isEnd = true;
    }

    boolean search(String word) {
        return dfs(word, 0, root);
    }

    private boolean dfs(String word, int i, TrieNode node) {
        if (i == word.length()) return node.isEnd;

        char c = word.charAt(i);

        if (c == '.') {
            // Try all children
            for (TrieNode child : node.children) {
                if (child != null && dfs(word, i + 1, child)) return true;
            }
            return false;
        } else {
            int idx = c - 'a';
            if (node.children[idx] == null) return false;
            return dfs(word, i + 1, node.children[idx]);
        }
    }
}
```

---

## Word Search II (Trie + DFS Backtracking)

The hardest trie problem — find all words from a dictionary that exist in a 2D grid:

```java
// TrieNode extended with a `word` field for leaf nodes
class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean isEnd = false;
    String word = null;  // non-null at word-end nodes
}

List<String> findWords(char[][] board, String[] words) {
    // Build trie from words
    TrieNode root = new TrieNode();
    for (String word : words) {
        TrieNode node = root;
        for (char c : word.toCharArray()) {
            int idx = c - 'a';
            if (node.children[idx] == null) node.children[idx] = new TrieNode();
            node = node.children[idx];
        }
        node.word = word;  // store word at end node
    }

    int rows = board.length, cols = board[0].length;
    Set<String> result = new HashSet<>();

    for (int r = 0; r < rows; r++)
        for (int c = 0; c < cols; c++)
            dfs(board, r, c, root, result);

    return new ArrayList<>(result);
}

void dfs(char[][] board, int r, int c, TrieNode node, Set<String> result) {
    char ch = board[r][c];
    if (ch == '#') return;
    int idx = ch - 'a';
    if (node.children[idx] == null) return;

    TrieNode next = node.children[idx];
    if (next.word != null) result.add(next.word);

    board[r][c] = '#';   // mark visited
    int[][] dirs = {{0,1},{0,-1},{1,0},{-1,0}};
    for (int[] d : dirs) {
        int nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nr < board.length && nc >= 0 && nc < board[0].length)
            dfs(board, nr, nc, next, result);
    }
    board[r][c] = ch;    // unmark
}
```

---

## When to Use a Trie

| Use Case | Trie beats |
|----------|-----------|
| Autocomplete / prefix search | Hash set (can't do prefix queries) |
| Word validation with prefix check | Hash set (need separate prefix set) |
| Multiple words share long common prefix | Hash set (wastes memory) |
| Wildcard matching (`.`, `*`) | Regex is slower; trie DFS is explicit |

**Don't use trie when:**
- You only need exact word lookup (hash set is O(1), trie is O(m))
- Words share no common prefixes (trie wastes memory vs hash set)

---

## Trie with Array vs Dict for Children

```java
// Array-based (lowercase letters only) — faster constant
class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean isEnd = false;
}
// Access: node.children[c - 'a']

// Map-based — flexible for any character set
class TrieNode {
    Map<Character, TrieNode> children = new HashMap<>();
    boolean isEnd = false;
}
// Access: node.children.get(c)
```

For interviews, Map-based is cleaner and handles any character.

---

## Practice Problems

| Problem | Technique | Complexity |
|---------|-----------|------------|
| Implement Trie | Standard insert/search | O(m) per op |
| Design Add and Search Words | Trie + DFS for `.` | O(m) insert, O(26^m) search worst |
| Word Search II | Trie + backtracking DFS | O(M·N·4^L) |
| Longest Word in Dictionary | Trie + BFS level by level | O(total_chars) |
| Replace Words | Trie + prefix replacement | O(total_chars) |
| Autocomplete System | Trie with frequency tracking | O(query_len) |
