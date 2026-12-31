---
id: remove-nth-node-from-end-of-list
title: Remove Nth Node From End of List
slug: /dsa/problems/remove-nth-node-from-end-of-list
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - linked-list
---

# Remove Nth Node From End of List

## Problem

Remove the nth node from the end of a linked list and return the head. Do it in one pass.

## Approach

> **U:** 1 ≤ n ≤ list length (n is always valid); return head (may change if removing first node — handle with dummy); remove in one pass.
> **M:** "Find position from end without knowing length" → Two-pointer gap of n+1 from dummy (so slow lands on node before target) (O(length), O(1) space)
> **R:** Trace `1→2→3→4→5`, n=2: fast advances n+1=3 steps past dummy → at node 3; advance both: slow→1,fast→4; slow→2,fast→5; slow→3,fast=null; slow.next=slow.next.next → removes 4 → `1→2→3→5` ✓

**Pattern:** Two pointers — advance fast pointer n steps ahead. When fast reaches end, slow is at the target.

## Complexity

O(n) time, O(1) space — single pass.

## Solution

```java
public ListNode removeNthFromEnd(ListNode head, int n) {
    ListNode dummy = new ListNode(0);
    dummy.next = head;
    ListNode fast = dummy, slow = dummy;
    for (int i = 0; i <= n; i++) fast = fast.next;
    while (fast != null) { fast = fast.next; slow = slow.next; }
    slow.next = slow.next.next;
    return dummy.next;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Remove Linked List Elements | Easy | Remove by value not position — single pointer |
| Delete Node in a Linked List | Easy | Only given the node itself to delete — copy value then skip |
| Middle of the Linked List | Easy | Fast/slow pointers — find middle not nth from end |
| Swapping Nodes in a Linked List | Medium | Find kth from start and kth from end — both need two-pointer |
