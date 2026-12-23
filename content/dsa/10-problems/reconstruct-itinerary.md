---
id: reconstruct-itinerary
title: Reconstruct Itinerary
slug: /dsa/problems/reconstruct-itinerary
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - advanced-graphs
---

# Reconstruct Itinerary

## Problem

Given a list of airline tickets represented as [from, to] pairs, reconstruct the itinerary starting from "JFK" using all tickets exactly once. If multiple valid itineraries exist, return the one that is lexicographically smallest.

## Approach

> **U:** List of airline tickets [from, to]; must use ALL tickets exactly once; start from "JFK"; if multiple valid itineraries exist, return lexicographically smallest; guaranteed at least one valid itinerary exists.
> **M:** "Eulerian path — visit every edge exactly once" → Hierholzer's post-order DFS on sorted (PriorityQueue) adjacency list (O(E log E))
> **R:** Tickets `[["JFK","ATL"],["JFK","SFO"],["ATL","JFK"],["SFO","ATL"]]`: PQ at JFK=[ATL,SFO]; DFS(JFK)→DFS(ATL)→DFS(JFK)→DFS(SFO)→dead end, prepend→["JFK","ATL","JFK","SFO","ATL"] ✓ · Edge: single ticket `[["JFK","A"]]` → `["JFK","A"]`

**Hierholzer's algorithm for Eulerian path.** Build adjacency list (sorted), DFS and append to result when no more outgoing edges.

## Solution

```java
public List<String> findItinerary(List<List<String>> tickets) {
    Map<String, PriorityQueue<String>> graph = new HashMap<>();
    for (List<String> ticket : tickets) {
        graph.computeIfAbsent(ticket.get(0), k -> new PriorityQueue<>()).offer(ticket.get(1));
    }
    List<String> result = new LinkedList<>();
    dfs("JFK", graph, result);
    return result;
}

private void dfs(String airport, Map<String, PriorityQueue<String>> graph, List<String> result) {
    PriorityQueue<String> neighbors = graph.getOrDefault(airport, new PriorityQueue<>());
    while (!neighbors.isEmpty()) {
        dfs(neighbors.poll(), graph, result);
    }
    ((LinkedList<String>) result).addFirst(airport);  // post-order: add after exhausting outgoing edges
}
```

**Key insight:** We build the path in reverse (post-order) so dead-end airports naturally appear last in the reversed result.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Course Schedule II | Medium | Topological sort on directed graph — no Eulerian constraint |
| Cracking the Safe | Hard | Eulerian circuit on De Bruijn graph — DFS all combinations |
| Valid Arrangement of Pairs | Hard | Eulerian path on arbitrary directed graph — same Hierholzer approach |
| Sequence Reconstruction | Medium | Verify unique topological ordering from given sequences |
