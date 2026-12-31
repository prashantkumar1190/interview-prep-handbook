---
id: reverse-linked-list
title: Reverse Linked List
slug: /dsa/problems/reverse-linked-list
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - linked-list
---

# Reverse Linked List

## Problem

Given `head`, the first node of a singly linked list, reverse the direction of every link and return the node that is now first.

## Examples

**Example 1**

```input
head = [1,2,3,4,5]
```

```output
[5,4,3,2,1]
```

**Example 2**

```input
head = [1,2]
```

```output
[2,1]
```

## Constraints

- The number of nodes is in the range [0, 5000]
- −5000 ≤ Node.val ≤ 5000

## Hints

1. Iterative: keep prev=null, curr=head. At each step: save next, point curr.next=prev, advance both.
2. Recursive: reverseList(head.next) returns the new head; then head.next.next = head; head.next = null.
3. Draw it on paper — pointer manipulation is easier to verify visually.

## Approach

> **U:** Singly linked list; return new head (old tail); in-place O(1) extra space; handle null (empty) and single-node lists.
> **M:** "Iterative pointer swap" → Three pointers: prev=null, curr=head; redirect curr.next to prev each step (O(n), O(1) space)
> **R:** Trace `1→2→3→null`: prev=null,curr=1; nxt=2,1.next=null,prev=1,curr=2; nxt=3,2.next=1,prev=2,curr=3; 3.next=2,prev=3 → head=3 ✓ · Edge: null → null ✓; single node → same node ✓

## Complexity

O(n) time, O(1) space.

## Solution

```java
public ListNode reverseList(ListNode head) {
    ListNode prev = null, curr = head;
    while (curr != null) {
        ListNode nxt = curr.next;
        curr.next = prev;
        prev = curr;
        curr = nxt;
    }
    return prev;
}
```

## Starter code

```java starter
class ListNode {
    int val; ListNode next;
    ListNode(int val) { this.val = val; }
}

class Solution {
    public ListNode reverseList(ListNode head) {

        return null;
    }

    static String listToStr(ListNode head) {
        StringBuilder sb = new StringBuilder("[");
        while (head != null) { sb.append(head.val); if (head.next != null) sb.append(","); head = head.next; }
        return sb.append("]").toString();
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        ListNode h = new ListNode(1); h.next = new ListNode(2); h.next.next = new ListNode(3);
        h.next.next.next = new ListNode(4); h.next.next.next.next = new ListNode(5);
        System.out.println(listToStr(s.reverseList(h)));  // [5,4,3,2,1]
        ListNode h2 = new ListNode(1); h2.next = new ListNode(2);
        System.out.println(listToStr(s.reverseList(h2))); // [2,1]
    }
}
```

## Follow-ups

- Reverse only a sublist from position m to n (LC 92).
- Can you reverse in groups of k? (LC 25)

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reverse Linked List II | Medium | Reverse only the subrange [left, right] — connect back to rest |
| Reverse Nodes in k-Group | Hard | Reverse in chunks of k nodes — check k nodes remain before reversing |
| Palindrome Linked List | Easy | Reverse second half and compare element by element |
| Rotate List | Medium | Rotate by k positions — involves reverse as a sub-step |
