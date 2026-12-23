---
id: merge-k-sorted-lists
title: Merge K Sorted Lists
slug: /dsa/problems/merge-k-sorted-lists
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - linked-list
---

# Merge K Sorted Lists

## Problem

Merge k sorted linked lists into one sorted linked list and return its head.

## Approach

> **U:** k lists, each sorted ascending; return head of one merged sorted list; lists can be empty or null; k can be 0; total nodes = n.
> **M:** "K-way merge" → Min-heap of size k; pop min node, push its next; repeat until heap empty (O(n log k) time, O(k) heap space)
> **R:** lists=[1→4→5, 1→3→4, 2→6]: heap=[1(L1),1(L2),2(L3)]; pop 1(L1)→push 4; pop 1(L2)→push 3; pop 2(L3)→push 6; pop 3→push 4; pop 4,4,5,6 → `1→1→2→3→4→4→5→6` ✓

Min-heap. Push first node of each list. Pop min, push its next.

## Complexity

O(n log k) where n = total nodes, k = number of lists.

## Solution

```java
public ListNode mergeKLists(ListNode[] lists) {
    PriorityQueue<ListNode> heap = new PriorityQueue<>((a, b) -> a.val - b.val);
    for (ListNode node : lists) if (node != null) heap.offer(node);
    ListNode dummy = new ListNode(0), curr = dummy;
    while (!heap.isEmpty()) {
        ListNode node = heap.poll();
        curr.next = node; curr = curr.next;
        if (node.next != null) heap.offer(node.next);
    }
    return dummy.next;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Two Sorted Lists | Easy | Two-list version — no heap needed, just two pointers |
| Sort List | Medium | Sort an unsorted linked list — merge sort approach |
| Find Median from Data Stream | Hard | Two-heap approach for streaming median — also processes chunks |
| Kth Smallest Element in a Sorted Matrix | Medium | Min-heap over k sorted rows — same k-way merge idea |
