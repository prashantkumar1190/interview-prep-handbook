---
id: binary-tree-right-side-view
title: Binary Tree Right Side View
slug: /dsa/problems/binary-tree-right-side-view
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - trees
---

# Binary Tree Right Side View

## Problem

Given the root of a binary tree, imagine standing to its right. Return the values of nodes visible from the right side, ordered from top to bottom.

## Approach

> **U:** Right side view = last visible node at each depth from the right; not just rightmost child (a left subtree node may be visible if right subtree is shorter); return list of values top-to-bottom.
> **M:** "Level-by-level result" → BFS; at each level record the last node polled (O(n))
> **R:** Trace `[1,2,3,null,5]`: level 0: last=1; level 1: nodes=[2,3], last=3; level 2: nodes=[5], last=5 → `[1,3,5]` ✓ · Edge: null → [] ✓; left-only tree `[1,2]` → [1,2] ✓

**BFS level order — take the last node at each level.**

## Complexity

O(n) time, O(w) space.

## Solution

```java
public List<Integer> rightSideView(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> q = new LinkedList<>();
    q.offer(root);
    while (!q.isEmpty()) {
        int size = q.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = q.poll();
            if (i == size - 1) result.add(node.val);
            if (node.left != null) q.offer(node.left);
            if (node.right != null) q.offer(node.right);
        }
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Left Side View | Easy | Same BFS pattern — take first node per level instead of last |
| Binary Tree Level Order Traversal | Medium | Collect all nodes per level, not just one |
| Binary Tree Zigzag Level Order | Medium | Alternate which end you read per level |
| Deepest Leaves Sum | Medium | Sum only the deepest level (similar BFS — track last level sum) |
