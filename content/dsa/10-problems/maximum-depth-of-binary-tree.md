---
id: maximum-depth-of-binary-tree
title: Maximum Depth of Binary Tree
slug: /dsa/problems/maximum-depth-of-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Maximum Depth of Binary Tree

## Problem

Return the depth of the binary tree rooted at `root`: the number of nodes on the longest path that starts at the root and ends at a leaf. An empty tree has depth 0.

## Examples

**Example 1**

```input
root = [3,9,20,null,null,15,7]
```

```output
3
```

**Example 2**

```input
root = [1,null,2]
```

```output
2
```

## Constraints

- The number of nodes is in range [0, 10⁴]
- −100 ≤ Node.val ≤ 100

## Approach

> **U:** Depth = number of nodes on longest root-to-leaf path; null root → 0; confirm whether depth or height (same here).
> **M:** "Compute property at each node" → DFS postorder: depth = 1 + max(left, right) (O(n))
> **R:** Trace `[3,9,20,null,null,15,7]`: depth(15)=1, depth(7)=1, depth(20)=2, depth(9)=1, depth(3)=3 → `3` ✓ · Edge: null → 0 ✓; single node → 1 ✓

## Complexity

O(n) time, O(h) space.

## Solution

```java
public int maxDepth(TreeNode root) {
    if (root == null) return 0;
    return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}
```

## Starter code

```java starter
class TreeNode {
    int val; TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    public int maxDepth(TreeNode root) {

        return 0;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(3);
        root.left = new TreeNode(9);
        root.right = new TreeNode(20);
        root.right.left = new TreeNode(15);
        root.right.right = new TreeNode(7);
        System.out.println(new Solution().maxDepth(root));  // 3
        TreeNode root2 = new TreeNode(1);
        root2.right = new TreeNode(2);
        System.out.println(new Solution().maxDepth(root2)); // 2
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Minimum Depth of Binary Tree | Easy | Minimum to a *leaf* — null child ≠ leaf, requires careful base case |
| Balanced Binary Tree | Easy | Check depth difference ≤ 1 at every node, not just root |
| Diameter of Binary Tree | Easy | Max path uses left+right height sum, not just one side |
| Count Nodes in Complete Binary Tree | Medium | O(log²n) using binary search on the last level |
