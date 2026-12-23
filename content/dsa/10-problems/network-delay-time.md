---
id: network-delay-time
title: Network Delay Time
slug: /dsa/problems/network-delay-time
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - advanced-graphs
---

# Network Delay Time

## Problem

Given a directed weighted graph with n nodes and a list of travel times, find how long it takes for a signal sent from node k to reach all other nodes. Return -1 if it is impossible for all nodes to receive the signal.

## Approach

> **U:** Directed weighted graph; edge [u,v,w] = signal travel time; signal sent from node k reaches all nodes; return time for all n nodes to receive; return -1 if any node unreachable; nodes labeled 1..n; weights positive.
> **M:** "Shortest path, non-negative weights" → Dijkstra from source k; answer = max of all shortest distances (O((V+E) log V))
> **R:** `times=[[2,1,1],[2,3,1],[3,4,1]], n=4, k=2`: dist[2]=0; process 2→dist[1]=1,dist[3]=1; process 1,3→dist[4]=2; max dist=2 → `2` ✓ · Edge: node unreachable (not in graph) → `-1`

**Dijkstra's algorithm:** Shortest path from source to all nodes.

## Solution

```java
public int networkDelayTime(int[][] times, int n, int k) {
    Map<Integer, List<int[]>> graph = new HashMap<>();
    for (int[] t : times) graph.computeIfAbsent(t[0], x -> new ArrayList<>()).add(new int[]{t[1], t[2]});

    int[] dist = new int[n + 1];
    Arrays.fill(dist, Integer.MAX_VALUE);
    dist[k] = 0;

    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{0, k});

    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int d = cur[0], node = cur[1];
        if (d > dist[node]) continue;  // stale entry
        for (int[] neighbor : graph.getOrDefault(node, new ArrayList<>())) {
            int newDist = dist[node] + neighbor[1];
            if (newDist < dist[neighbor[0]]) {
                dist[neighbor[0]] = newDist;
                heap.offer(new int[]{newDist, neighbor[0]});
            }
        }
    }

    int maxDist = 0;
    for (int i = 1; i <= n; i++) {
        if (dist[i] == Integer.MAX_VALUE) return -1;
        maxDist = Math.max(maxDist, dist[i]);
    }
    return maxDist;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Cheapest Flights Within K Stops | Medium | Dijkstra/Bellman-Ford with hop count constraint |
| Path with Minimum Effort | Medium | Dijkstra minimax — minimize max edge weight on path |
| Number of Ways to Arrive at Destination | Medium | Dijkstra + count shortest paths simultaneously |
| Find the City with the Smallest Number of Reachable Neighbors | Medium | Floyd-Warshall all-pairs shortest path |
