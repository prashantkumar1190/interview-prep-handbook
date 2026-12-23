---
id: serialize-and-deserialize-binary-tree
title: Serialize and Deserialize Binary Tree
slug: /dsa/problems/serialize-and-deserialize-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - trees
---

# Serialize and Deserialize Binary Tree

## Problem

Design an algorithm to serialize a binary tree to a string and deserialize that string back to the original tree structure. There is no restriction on the format — you just need to be able to reconstruct the exact same tree.

## Approach

> **U:** Must handle any binary tree (not BST or balanced); serialize to a string and reconstruct exactly; null nodes must be represented; no built-in serialization; your choice of format.
> **M:** "Serialize/reconstruct" → preorder DFS with "N" for nulls; preorder + null-markers uniquely determine the tree (O(n))
> **R:** Trace `[1,2,3]`: serialize→"1,2,N,N,3,N,N,"; deserialize idx=0→node(1); idx=1→node(2); idx=2→N (left=null); idx=3→N (right=null); idx=4→node(3); idx=5,6→nulls → reconstructs `[1,2,3]` ✓ · Edge: null root → "N," → deserialize → null ✓

**Use preorder with `"N"` for null nodes.**

## Complexity

O(n) time, O(n) space.

## Solution

```java
public String serialize(TreeNode root) {
    StringBuilder sb = new StringBuilder();
    serializeDFS(root, sb);
    return sb.toString();
}

private void serializeDFS(TreeNode node, StringBuilder sb) {
    if (node == null) { sb.append("N,"); return; }
    sb.append(node.val).append(",");
    serializeDFS(node.left, sb);
    serializeDFS(node.right, sb);
}

int idx = 0;
String[] tokens;

public TreeNode deserialize(String data) {
    tokens = data.split(",");
    idx = 0;
    return deserializeDFS();
}

private TreeNode deserializeDFS() {
    if (tokens[idx].equals("N")) { idx++; return null; }
    TreeNode node = new TreeNode(Integer.parseInt(tokens[idx++]));
    node.left = deserializeDFS();
    node.right = deserializeDFS();
    return node;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Serialize and Deserialize BST | Medium | BST — encode more compactly using BST property (no null markers needed) |
| Find Duplicate Subtrees | Medium | Serialize subtrees as keys to find duplicates |
| Encode N-ary Tree to Binary Tree | Hard | Encode N children into left-child/right-sibling structure |
| Construct Binary Tree from Preorder and Inorder Traversal | Medium | Reconstruct without null markers using two traversal sequences |
