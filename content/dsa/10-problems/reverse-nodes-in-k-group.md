---
id: reverse-nodes-in-k-group
title: Reverse Nodes in K-Group
slug: /dsa/problems/reverse-nodes-in-k-group
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - linked-list
---

# Reverse Nodes in K-Group

## Problem

Given a linked list and a positive integer k, reverse the nodes in consecutive groups of k and return the new head. If the last group has fewer than k nodes, leave it in its original order. Change the links, not the node values.

## Approach

> **U:** Singly linked list and a positive k ≤ length; reverse the nodes k at a time; a final group shorter than k stays as it is; relink nodes, don't just swap values.
> **M:** "Reverse a fixed-size chunk, then reconnect" → check that k nodes remain, reverse them in place, stitch the reversed chunk between the previous group's tail and the rest (O(n), O(1) space)
> **R:** Trace `1→2→3→4→5`, k=2: group 1–2 → `2→1`; group 3–4 → `4→3`; only 5 left (< k) → keep → `2→1→4→3→5` ✓ · Edge: k=1 → list unchanged ✓; k = length → whole list reversed ✓

Keep `groupPrev`, the node just before the current group (start with a dummy). Walk k steps from it to find the group's last node `kth`; if the list runs out first, stop. Reverse the group with the usual three-pointer loop, but start `prev` at `kth.next` so the reversed group's new tail already points at the rest of the list. Then hook `groupPrev.next` to `kth` (the new group head) and move `groupPrev` to the old group head, which is now the group's tail.

## Complexity

O(n) time (each node is visited a constant number of times), O(1) extra space.

## Solution

```java
public ListNode reverseKGroup(ListNode head, int k) {
    ListNode dummy = new ListNode(0);
    dummy.next = head;
    ListNode groupPrev = dummy;
    while (true) {
        ListNode kth = groupPrev;
        for (int i = 0; i < k && kth != null; i++) kth = kth.next;
        if (kth == null) break;                 // fewer than k nodes left
        ListNode groupNext = kth.next;
        ListNode prev = groupNext, curr = groupPrev.next;
        while (curr != groupNext) {             // reverse this group
            ListNode nxt = curr.next;
            curr.next = prev;
            prev = curr;
            curr = nxt;
        }
        ListNode oldHead = groupPrev.next;      // becomes the group's tail
        groupPrev.next = kth;
        groupPrev = oldHead;
    }
    return dummy.next;
}
```
