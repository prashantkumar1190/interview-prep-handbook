---
id: alien-dictionary
title: Alien Dictionary
slug: /dsa/problems/alien-dictionary
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - advanced-graphs
---

# Alien Dictionary

## Problem

Given a sorted list of words in an alien language, derive the order of the alphabet characters. Return a string of unique characters in the inferred order, or "" if no valid order exists (cycle or invalid input like a longer word preceding its own prefix).

## Approach

> **U:** Array of words sorted in an alien alphabet; derive character ordering from adjacent word comparisons (first differing char); return one valid char ordering; return "" if contradiction (cycle) or invalid input (longer word before its prefix); multiple valid answers accepted.
> **M:** "Build dependency graph from word pairs → topological sort" → Kahn's BFS on char ordering graph; cycle or remaining chars → return "" (O(total characters))
> **R:** `["wrt","wrf","er","ett","rftt"]`: wrt/wrf → t<f; wrf/er → w<e; er/ett → r<t; ett/rftt → e<r; topo sort → `"wertf"` ✓ · Edge: `["abc","ab"]` (longer before its prefix) → `""`

**Build ordering graph from adjacent words.** Find first differing character between consecutive words to establish ordering.

## Solution

```java
public String alienOrder(String[] words) {
    Map<Character, Set<Character>> adj = new HashMap<>();
    Map<Character, Integer> inDegree = new HashMap<>();
    for (String w : words) for (char c : w.toCharArray()) { inDegree.put(c, 0); adj.put(c, new HashSet<>()); }

    for (int i = 0; i < words.length - 1; i++) {
        String w1 = words[i], w2 = words[i+1];
        if (w1.length() > w2.length() && w1.startsWith(w2)) return "";
        for (int j = 0; j < Math.min(w1.length(), w2.length()); j++) {
            if (w1.charAt(j) != w2.charAt(j)) {
                if (!adj.get(w1.charAt(j)).contains(w2.charAt(j))) {
                    adj.get(w1.charAt(j)).add(w2.charAt(j));
                    inDegree.merge(w2.charAt(j), 1, Integer::sum);
                }
                break;
            }
        }
    }

    Queue<Character> q = new LinkedList<>();
    for (char c : inDegree.keySet()) if (inDegree.get(c) == 0) q.offer(c);
    StringBuilder result = new StringBuilder();
    while (!q.isEmpty()) {
        char c = q.poll(); result.append(c);
        for (char nb : adj.get(c)) { inDegree.merge(nb, -1, Integer::sum); if (inDegree.get(nb) == 0) q.offer(nb); }
    }
    return result.length() == inDegree.size() ? result.toString() : "";
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Same topological sort — explicit edge list instead of word comparisons |
| Sequence Reconstruction | Medium | Verify that only one unique topological order exists |
| Minimum Height Trees | Medium | Topological sort from leaves inward to find root(s) |
| Sort Items by Groups Respecting Dependencies | Hard | Two-level topological sort (items + groups) |
