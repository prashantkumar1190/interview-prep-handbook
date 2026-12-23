---
id: dsa-problem-sets-linked-list
title: Linked List
slug: /dsa/problem-sets/linked-list
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Linked List

## Core Concepts

```
Node: [val | next →]  →  [val | next →]  →  [val | null]
head                                          tail
```

**Common techniques:**
- **Dummy head:** simplifies edge cases when inserting/removing at the front
- **Fast/slow pointers:** find midpoint, detect cycles, find nth from end
- **Reverse in-place:** `prev=null; while(curr!=null){ next=curr.next; curr.next=prev; prev=curr; curr=next; }`

```java
class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
}
```

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Reverse Linked List](../10-problems/reverse-linked-list.md) | Easy |
| [Merge Two Sorted Lists](../10-problems/merge-two-sorted-lists.md) | Easy |
| [Reorder List](../10-problems/reorder-list.md) | Medium |
| [Remove Nth Node From End of List](../10-problems/remove-nth-node-from-end-of-list.md) | Medium |
| [Copy List with Random Pointer](../10-problems/copy-list-with-random-pointer.md) | Medium |
| [Add Two Numbers](../10-problems/add-two-numbers.md) | Medium |
| [Find the Duplicate Number](../10-problems/find-the-duplicate-number.md) | Medium |
| [LRU Cache](../10-problems/lru-cache.md) | Medium |
| [Merge K Sorted Lists](../10-problems/merge-k-sorted-lists.md) | Hard |
| [Reverse Nodes in K-Group](../10-problems/reverse-nodes-in-k-group.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Can you detect a cycle in a linked list? Find where it starts?"*
   → Slow/fast pointers detect a cycle in O(n) O(1). To find the start: when they meet, reset one pointer to head. Advance both one step at a time — they meet at the cycle start.

2. *"Why is LRU implemented as a doubly linked list + HashMap rather than just an OrderedMap?"*
   → Doubly linked gives O(1) removal from anywhere in the list (you have prev pointer). A single linked list requires O(n) traversal to find the node to remove.

3. *"Reverse K Groups — what changes from the basic reverse?"*
   → Need to: (a) check if k nodes remain before reversing, (b) connect the reversed subgroup back to the previous and next groups. Careful pointer juggling.

4. *"What is the time complexity of Merge K Sorted Lists with the divide-and-conquer approach?"*
   → Same O(n log k) — but O(1) extra space instead of O(k) heap space. Pair up lists, merge pairs recursively. log k levels × O(n) work per level.

5. *"Floyd's cycle detection — how does the phase 2 math work?"*
   → If the cycle starts at distance F from head, and the intersection point is at distance a into the cycle, then `F = C - a` (where C = cycle length). Moving slow2 from head and slow from intersection at the same pace, they meet at the cycle start.

**Complexity improvements:**

| Problem | Brute Force | Optimized |
|---|---|---|
| Find Duplicate | O(n) set, O(n) space | Floyd's cycle, O(1) space |
| Merge K Lists | O(nk) iterate | O(n log k) heap |
| Copy Random List | O(n) with map | O(1) extra: interleave original + copy nodes |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Linked List Cycle (detect only) | Easy | Fast/slow pointers — same logic, no phase 2 |
| Reverse Nodes in k-Group | Hard | Reverse in chunks, reconnect groups |
| Flatten a Multilevel Doubly Linked List | Medium | DFS/stack to flatten nested lists |
| Palindrome Linked List | Easy | Reverse second half, compare |
| Add Two Numbers | Medium | Digit-by-digit addition with carry |

---

## Pattern Recognition

```
"Find middle of list"              → Slow/fast pointers
"Detect cycle"                     → Floyd's: slow=1 step, fast=2 steps
"Find cycle start"                 → Phase 2: reset one pointer to head
"Remove from end"                  → Two pointers, n-step gap
"Merge/sort multiple lists"        → Min-heap of k heads
"Random pointer copy"              → HashMap old→new, two passes
"O(1) delete from anywhere"        → Doubly linked list
"Recently used ordering"           → DLL + HashMap (LRU pattern)
```
