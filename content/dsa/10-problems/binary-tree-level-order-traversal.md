---
id: binary-tree-level-order-traversal
title: Binary Tree Level Order Traversal
slug: /dsa/problems/binary-tree-level-order-traversal
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - trees
---

# Binary Tree Level Order Traversal

## Problem

Return the values of the binary tree rooted at `root` one level at a time: a list for the root's level, then one for its children, and so on, with each level read from left to right.

## Examples

**Example 1**

```input
root = [3,9,20,null,null,15,7]
```

```output
[[3],[9,20],[15,7]]
```

**Example 2**

```input
root = [1]
```

```output
[[1]]
```

## Constraints

- The number of nodes is in range [0, 2000]

## Approach

> **U:** Return list of lists (each inner list = one level, left-to-right); null root → empty list; not flat — must be grouped by level.
> **M:** "Level-by-level result" → BFS with queue; snapshot queue size before processing each level (O(n))
> **R:** Trace `[3,9,20,null,null,15,7]`: q=[3]; level=[3]; q=[9,20]; level=[9,20]; q=[15,7]; level=[15,7] → `[[3],[9,20],[15,7]]` ✓ · Edge: null → [] ✓; single node → [[val]] ✓

## Complexity

O(n) time, O(w) space where w = max width.

## Solution

```java
public List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> q = new LinkedList<>();
    q.offer(root);
    while (!q.isEmpty()) {
        List<Integer> level = new ArrayList<>();
        int size = q.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = q.poll();
            level.add(node.val);
            if (node.left != null) q.offer(node.left);
            if (node.right != null) q.offer(node.right);
        }
        result.add(level);
    }
    return result;
}
```

## Starter code

```java starter
import java.util.*;

class TreeNode {
    int val; TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> res = new ArrayList<>();
        if (root == null) return res;
        Queue<TreeNode> queue = new LinkedList<>();
        queue.offer(root);
        // BFS loop

        return res;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(3);
        root.left = new TreeNode(9); root.right = new TreeNode(20);
        root.right.left = new TreeNode(15); root.right.right = new TreeNode(7);
        System.out.println(new Solution().levelOrder(root));              // [[3],[9,20],[15,7]]
        System.out.println(new Solution().levelOrder(new TreeNode(1)));   // [[1]]
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Zigzag Level Order | Medium | Alternate left-to-right and right-to-left direction per level |
| Binary Tree Right Side View | Medium | Only keep last node at each BFS level |
| Average of Levels in Binary Tree | Easy | Aggregate values per level instead of collecting them |
| Populating Next Right Pointers | Medium | Level-order but link nodes instead of collecting values |
