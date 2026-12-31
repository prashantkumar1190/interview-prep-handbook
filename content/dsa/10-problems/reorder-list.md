---
id: reorder-list
title: Reorder List
slug: /dsa/problems/reorder-list
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - linked-list
---

# Reorder List

## Problem

Reorder list L0→L1→...→Ln in-place as L0→Ln→L1→Ln-1→... without creating new nodes.

## Approach

> **U:** Reorder in-place: L0→Ln→L1→Ln-1→...; modify list directly (return void); list has ≥ 1 node; don't create new nodes.
> **M:** "Find middle + reverse + interleave" → Fast/slow pointer for midpoint; reverse second half; merge two halves alternating (O(n), O(1) space)
> **R:** Trace `1→2→3→4→5`: slow=3 (middle); second=4→5 reversed to 5→4; first=1→2→3, merge: 1→5→2→4→3 ✓ · Edge: 2 nodes `1→2` → no reverse needed → unchanged ✓

**Three steps:** find middle → reverse second half → merge alternating.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public void reorderList(ListNode head) {
    // Step 1: Find middle
    ListNode slow = head, fast = head.next;
    while (fast != null && fast.next != null) {
        slow = slow.next; fast = fast.next.next;
    }
    // Step 2: Reverse second half
    ListNode second = slow.next;
    slow.next = null;
    ListNode prev = null;
    while (second != null) {
        ListNode nxt = second.next; second.next = prev; prev = second; second = nxt;
    }
    // Step 3: Merge alternating
    ListNode first = head;
    second = prev;
    while (second != null) {
        ListNode tmp1 = first.next, tmp2 = second.next;
        first.next = second; second.next = tmp1;
        first = tmp1; second = tmp2;
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reverse Linked List | Easy | Core sub-step used here — reverse second half |
| Palindrome Linked List | Easy | Also splits and reverses second half to compare |
| Merge Two Sorted Lists | Easy | Core sub-step for the interleave phase |
