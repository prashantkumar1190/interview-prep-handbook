---
id: add-two-numbers
title: Add Two Numbers
slug: /dsa/problems/add-two-numbers
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - linked-list
---

# Add Two Numbers

## Problem

Two non-empty linked lists each hold a non-negative integer, one digit per node, with the least significant digit at the head. Return their sum as a linked list in the same reversed-digit form.

## Approach

> **U:** Two non-empty lists; each stores a non-negative number with its digits in reverse order (ones digit first), one digit per node; no leading zeros except the number 0 itself; return the sum as a list in the same format.
> **M:** "Add digit by digit, ones first" → walk both lists together with a carry, like grade-school addition (O(max(m, n)))
> **R:** Trace `2→4→3` + `5→6→4` (342 + 465): 2+5=7; 4+6=10 → 0 carry 1; 3+4+1=8 → `7→0→8` (807) ✓ · Edge: `9→9` + `1` → 0 c1, 0 c1, then the leftover carry → `0→0→1` ✓

Walk both lists at once. At each step add the two digits (treat a finished list as 0) and the carry; the new node gets `sum % 10` and the carry becomes `sum / 10`. Keep going while either list has nodes or the carry is non-zero, so a final carry becomes its own node. A dummy head avoids special-casing the first node.

## Complexity

O(max(m, n)) time; O(1) extra space besides the output list.

## Solution

```java
public ListNode addTwoNumbers(ListNode l1, ListNode l2) {
    ListNode dummy = new ListNode(0), tail = dummy;
    int carry = 0;
    while (l1 != null || l2 != null || carry != 0) {
        int sum = carry;
        if (l1 != null) { sum += l1.val; l1 = l1.next; }
        if (l2 != null) { sum += l2.val; l2 = l2.next; }
        tail.next = new ListNode(sum % 10);
        tail = tail.next;
        carry = sum / 10;
    }
    return dummy.next;
}
```
