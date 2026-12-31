---
id: cheapest-flights-within-k-stops
title: Cheapest Flights Within K Stops
slug: /dsa/problems/cheapest-flights-within-k-stops
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - advanced-graphs
---

# Cheapest Flights Within K Stops

## Problem

Given n cities, a list of directed flights with prices, and integers src, dst, and k, find the cheapest price to fly from src to dst with at most k stops. Return -1 if no such route exists.

## Approach

> **U:** n cities, directed weighted flights [from,to,price]; find cheapest price from src to dst with at most k stops (k+1 edges); return -1 if no such route; prices positive; at most one flight between any pair in one direction.
> **M:** "Shortest path with hop limit" → Modified Bellman-Ford: relax edges exactly k+1 rounds; use per-round copy to prevent intra-round chaining (O(k·E))
> **R:** `flights=[[0,1,100],[1,2,100],[0,2,500]], src=0, dst=2, k=1`: round 1: 0→1: tmp[1]=100; 0→2: tmp[2]=500; round 2: 1→2: tmp[2]=min(500,200)=200 → `200` ✓ · Edge: no path within k stops → `-1`; k=0 means direct flight only

**Modified Bellman-Ford:** Relax edges exactly k+1 times. Use a copy of distances per round to prevent chaining within a round.

## Solution

```java
public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
    int[] prices = new int[n];
    Arrays.fill(prices, Integer.MAX_VALUE);
    prices[src] = 0;

    for (int i = 0; i <= k; i++) {
        int[] tmp = Arrays.copyOf(prices, n);
        for (int[] f : flights) {
            int from = f[0], to = f[1], price = f[2];
            if (prices[from] != Integer.MAX_VALUE && prices[from] + price < tmp[to]) {
                tmp[to] = prices[from] + price;
            }
        }
        prices = tmp;
    }
    return prices[dst] == Integer.MAX_VALUE ? -1 : prices[dst];
}
```

**Why copy:** Without copying, an edge relaxed in round i could be used again within the same round (chain reaction), violating the "at most k stops" constraint.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Network Delay Time | Medium | Dijkstra — no hop constraint, just minimize total time |
| Minimum Cost to Reach Destination in Time | Hard | DP with explicit time constraint instead of hop count |
| Find the Cheapest K Flights Problem | Medium | Dijkstra with (cost, stops) state — O((V+E) log V) alternative |
| Jump Game VII | Medium | BFS with range jumps — reachability, not cost |
