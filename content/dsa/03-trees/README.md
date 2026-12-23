---
id: dsa-trees-overview
title: Module 03 — Trees
slug: /dsa/trees/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 03 — Trees

## Concepts

### Binary Trees
- Traversals: inorder, preorder, postorder — iterative AND recursive
- Level-order (BFS with a queue)
- Height, depth, diameter
- DFS thinking: what do I return from each subtree? what do I pass down?

### Binary Search Trees (BSTs)
- BST property and why inorder gives sorted output
- Insert, delete, search — all O(h), where h = height
- Balanced vs unbalanced — why AVL/Red-Black trees exist (concept, not implementation)
- Validate a BST — the min/max bound trick

### Heaps / Priority Queues
- Max-heap and min-heap structure
- Insert and extract-min/max: O(log n)
- Heapify: O(n) — why it's not O(n log n)
- Use cases: top-K problems, merge K sorted lists, median of data stream

### Tries (Prefix Trees)
- When to use: autocomplete, spell check, prefix matching
- Insert and search: O(m) where m = word length
- Space cost — when it's worth it vs a hash set

## Key Insight for Tree Problems

Most tree problems = **pick a traversal + decide what each node returns/receives**.
Draw the recursion tree. What's the base case? What does each call return?

## Practice Problems

**Binary Tree:**
- Maximum Depth of Binary Tree
- Invert Binary Tree
- Diameter of Binary Tree
- Path Sum, Path Sum II
- Lowest Common Ancestor

**BST:**
- Validate BST
- Kth Smallest Element in BST
- Insert/Delete in BST

**Heap:**
- Kth Largest Element
- Top K Frequent Elements (heap approach)
- Merge K Sorted Lists
- Find Median from Data Stream

**Trie:**
- Implement Trie
- Word Search II
