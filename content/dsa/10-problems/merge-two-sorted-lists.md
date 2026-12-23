---
id: merge-two-sorted-lists
title: Merge Two Sorted Lists
slug: /dsa/problems/merge-two-sorted-lists
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - linked-list
---

# Merge Two Sorted Lists

## Problem

`list1` and `list2` are linked lists already sorted in non-decreasing order. Splice their nodes together into a single sorted list and return its head.

## Examples

**Example 1**

```input
list1 = [1,2,4], list2 = [1,3,4]
```

```output
[1,1,2,3,4,4]
```

**Example 2**

```input
list1 = [], list2 = []
```

```output
[]
```

## Constraints

- Both lists are sorted in non-decreasing order

## Approach

> **U:** Both lists sorted ascending; return head of merged sorted list; modify in-place (don't create new nodes); either list can be null.
> **M:** "Merge two sorted sequences" → Dummy head + compare-and-advance pointer; attach remaining list at end (O(m+n), O(1) space)
> **R:** Trace `1→2→4`, `1→3→4`: attach l1=1; attach l2=1; attach l1=2; attach l2=3; attach l1=4; attach l2=4 → `1→1→2→3→4→4` ✓ · Edge: one list null → return other ✓

## Complexity

O(m+n) time, O(1) space.

## Solution

```java
public ListNode mergeTwoLists(ListNode l1, ListNode l2) {
    ListNode dummy = new ListNode(0), curr = dummy;
    while (l1 != null && l2 != null) {
        if (l1.val <= l2.val) { curr.next = l1; l1 = l1.next; }
        else { curr.next = l2; l2 = l2.next; }
        curr = curr.next;
    }
    curr.next = (l1 != null) ? l1 : l2;
    return dummy.next;
}
```

## Starter code

```java starter
class ListNode {
    int val; ListNode next;
    ListNode(int val) { this.val = val; }
}

class Solution {
    public ListNode mergeTwoLists(ListNode list1, ListNode list2) {

        return null;
    }

    static String listToStr(ListNode head) {
        StringBuilder sb = new StringBuilder("[");
        while (head != null) { sb.append(head.val); if (head.next != null) sb.append(","); head = head.next; }
        return sb.append("]").toString();
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        ListNode l1 = new ListNode(1); l1.next = new ListNode(2); l1.next.next = new ListNode(4);
        ListNode l2 = new ListNode(1); l2.next = new ListNode(3); l2.next.next = new ListNode(4);
        System.out.println(listToStr(s.mergeTwoLists(l1, l2)));     // [1,1,2,3,4,4]
        System.out.println(listToStr(s.mergeTwoLists(null, null))); // []
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge K Sorted Lists | Hard | Generalize to k lists — use a min-heap of size k |
| Sort List | Medium | Sort an unsorted linked list — merge sort bottom-up |
| Merge Sorted Array | Easy | Same in-place merge idea but on arrays, not linked lists |
