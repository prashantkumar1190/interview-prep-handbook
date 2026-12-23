---
id: clone-graph
title: Clone Graph
slug: /dsa/problems/clone-graph
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Clone Graph

## Problem

Given a reference to a node in a connected undirected graph, return a deep copy (clone) of the graph. Each node contains a value and a list of its neighbors.

## Approach

> **U:** Undirected connected graph; each node has val and neighbors list; return deep copy (same structure, all new nodes); no self-loops, no duplicate edges; node may be null.
> **M:** "Graph traversal + map original to clone" → BFS with HashMap<original, clone> (O(V+E))
> **R:** Node 1→[2,4], 2→[1,3]: BFS from 1, create clone(1); process neighbor 2 → create clone(2), wire edge; continue until all nodes cloned ✓ · Edge: `null` input → return `null`

**BFS with a HashMap** mapping original nodes to their clones.

## Solution

```java
public Node cloneGraph(Node node) {
    if (node == null) return null;
    Map<Node, Node> map = new HashMap<>();
    Queue<Node> q = new LinkedList<>();
    q.offer(node);
    map.put(node, new Node(node.val));
    while (!q.isEmpty()) {
        Node curr = q.poll();
        for (Node neighbor : curr.neighbors) {
            if (!map.containsKey(neighbor)) {
                map.put(neighbor, new Node(neighbor.val));
                q.offer(neighbor);
            }
            map.get(curr).neighbors.add(map.get(neighbor));
        }
    }
    return map.get(node);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Copy List with Random Pointer | Medium | Same clone+map concept but on a linked list |
| Clone N-ary Tree | Medium | Same BFS clone pattern on N-ary tree nodes |
| Find the Town Judge | Easy | In/out-degree analysis on directed graph |
| Graph Valid Tree | Medium | Check connectivity + acyclicity instead of cloning |
