---
id: copy-list-with-random-pointer
title: Copy List with Random Pointer
slug: /dsa/problems/copy-list-with-random-pointer
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - linked-list
---

# Copy List with Random Pointer

## Problem

Deep copy a linked list where each node has both a `next` and a `random` pointer. The random pointer can point to any node in the list or null. Return the head of the copied list.

## Approach

> **U:** Each node has `next` and `random` (can point to any node or null); return head of deep copy; don't modify original; O(n) space with HashMap is acceptable.
> **M:** "Copy graph with arbitrary cross-references" → Two-pass HashMap old→new: first pass create all nodes, second pass wire next and random (O(n) time, O(n) space)
> **R:** 1→2→null, random=[2,null]: pass1: map={1:1',2:2'}; pass2: 1'.next=2',1'.random=2'; 2'.next=null,2'.random=null → deep copy ✓ · Edge: head=null → null ✓

## Complexity

O(n) time, O(n) space for the HashMap.

## Solution

```java
public Node copyRandomList(Node head) {
    Map<Node, Node> oldToNew = new HashMap<>();
    Node curr = head;
    while (curr != null) {
        oldToNew.put(curr, new Node(curr.val));
        curr = curr.next;
    }
    curr = head;
    while (curr != null) {
        oldToNew.get(curr).next = oldToNew.get(curr.next);
        oldToNew.get(curr).random = oldToNew.get(curr.random);
        curr = curr.next;
    }
    return oldToNew.get(head);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Clone Graph | Medium | Same two-pass clone pattern — graph nodes not list nodes |
| Copy Binary Tree with Random Pointer | Medium | Tree version — same HashMap approach on tree structure |
