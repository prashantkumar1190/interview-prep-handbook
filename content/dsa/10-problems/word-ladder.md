---
id: word-ladder
title: Word Ladder
slug: /dsa/problems/word-ladder
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - graphs
---

# Word Ladder

## Problem

Given a beginWord, endWord, and a word list, find the length of the shortest transformation sequence from beginWord to endWord, where each step changes exactly one character and every intermediate word must be in the word list. Return 0 if no such sequence exists.

## Approach

> **U:** Transform beginWord to endWord one char at a time; each intermediate word must exist in wordList; words are equal length, lowercase; each word usable once; return length of shortest sequence (including begin and end); return 0 if no path; endWord must be in wordList.
> **M:** "Shortest path in unweighted word graph" → BFS where each state=word, each edge=one-char substitution (O(M²·N) where M=word length, N=wordList size)
> **R:** `begin="hit", end="cog", list=["hot","dot","dog","lot","log","cog"]`: BFS: hit→hot; hot→dot,lot; dot→dog; dog→cog → sequence length `4` ✓ · Edge: endWord not in wordList → `0` immediately

**BFS where each state is a word.** Replace each character and check if it's in the word list.

## Solution

```java
public int ladderLength(String beginWord, String endWord, List<String> wordList) {
    Set<String> wordSet = new HashSet<>(wordList);
    if (!wordSet.contains(endWord)) return 0;
    Queue<String> q = new LinkedList<>();
    q.offer(beginWord);
    int steps = 1;
    while (!q.isEmpty()) {
        for (int size = q.size(); size > 0; size--) {
            String word = q.poll();
            if (word.equals(endWord)) return steps;
            char[] chars = word.toCharArray();
            for (int i = 0; i < chars.length; i++) {
                char orig = chars[i];
                for (char c = 'a'; c <= 'z'; c++) {
                    chars[i] = c;
                    String next = new String(chars);
                    if (wordSet.contains(next)) { q.offer(next); wordSet.remove(next); }
                }
                chars[i] = orig;
            }
        }
        steps++;
    }
    return 0;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Ladder II | Hard | Return all shortest transformation sequences, not just length |
| Minimum Genetic Mutation | Medium | Same BFS, 4-char strings with only A/C/G/T mutations |
| Open the Lock | Medium | BFS on 4-wheel combo lock state space |
| Jump Game III | Medium | BFS/DFS reachability on array indices |
