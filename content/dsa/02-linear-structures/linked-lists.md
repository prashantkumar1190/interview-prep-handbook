---
id: dsa-linear-structures-linked-lists
title: Linked Lists
slug: /dsa/linear-structures/linked-lists
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Linked Lists

## What It Is

A linked list is a sequence of nodes where each node holds a value and a pointer to the next node. Unlike arrays, nodes are **not contiguous in memory**.

```
head
 │
 ▼
[1 | *] → [2 | *] → [3 | *] → [4 | null]
```

**Why use it over an array?**
- O(1) insert/delete at a known node (no shifting)
- Size is dynamic — no pre-allocation

**Why not?**
- O(n) random access (must traverse from head)
- Extra memory for pointers
- Poor cache locality

---

## Complexity

| Operation | Linked List | Array |
|-----------|------------|-------|
| Access by index | O(n) | O(1) |
| Insert at head | O(1) | O(n) |
| Insert at tail | O(1) with tail pointer | O(1) amortized |
| Insert at index i | O(n) | O(n) |
| Delete known node | O(1) | O(n) |
| Search | O(n) | O(n) |

---

## Node Definition

```java
class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

// Build: 1 → 2 → 3
ListNode head = new ListNode(1, new ListNode(2, new ListNode(3)));
```

---

## Essential Techniques

### Dummy Head Node

Eliminates special-casing for head operations:

```java
// Merge two sorted lists — dummy head simplifies logic
ListNode mergeTwoLists(ListNode l1, ListNode l2) {
    ListNode dummy = new ListNode(0);   // dummy head — we never check its value
    ListNode curr = dummy;

    while (l1 != null && l2 != null) {
        if (l1.val <= l2.val) {
            curr.next = l1;
            l1 = l1.next;
        } else {
            curr.next = l2;
            l2 = l2.next;
        }
        curr = curr.next;
    }

    curr.next = (l1 != null) ? l1 : l2;   // attach remaining list
    return dummy.next;                      // real head is dummy.next
}
```

### Reverse a Linked List

The fundamental operation — master this:

```java
ListNode reverseList(ListNode head) {
    ListNode prev = null;
    ListNode curr = head;

    while (curr != null) {
        ListNode nextNode = curr.next;    // save next
        curr.next = prev;                 // reverse pointer
        prev = curr;                      // advance prev
        curr = nextNode;                  // advance curr
    }

    return prev;   // prev is now the new head
}

// Trace on 1→2→3→null:
// prev=null, curr=1  → 1.next=null, prev=1, curr=2
// prev=1,    curr=2  → 2.next=1,    prev=2, curr=3
// prev=2,    curr=3  → 3.next=2,    prev=3, curr=null
// return 3 (new head: 3→2→1→null)
```

### Fast / Slow Pointers

Two pointers moving at different speeds. Classic uses:

```java
// Find middle of linked list
ListNode findMiddle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }
    return slow;   // slow is at middle when fast reaches end
}

// Detect cycle (Floyd's algorithm)
boolean hasCycle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
        if (slow == fast) return true;   // met in cycle
    }
    return false;
}

// Remove nth node from end
ListNode removeNthFromEnd(ListNode head, int n) {
    ListNode dummy = new ListNode(0, head);
    ListNode fast = dummy, slow = dummy;

    for (int i = 0; i <= n; i++) {   // advance fast n+1 steps
        fast = fast.next;
    }

    while (fast != null) {              // move both until fast reaches end
        slow = slow.next;
        fast = fast.next;
    }

    slow.next = slow.next.next;   // skip the nth-from-end node
    return dummy.next;
}
```

**Intuition for fast/slow:**
- When fast reaches end, slow is at middle (gap of n/2)
- For nth from end: fast is n steps ahead, so when fast hits end, slow is n from end

### Reorder List

Combines multiple techniques:

```java
void reorderList(ListNode head) {
    // 1→2→3→4→5 becomes 1→5→2→4→3

    // Step 1: find middle
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }

    // Step 2: reverse second half
    ListNode second = slow.next;
    slow.next = null;   // cut the list
    ListNode prev = null;
    while (second != null) {
        ListNode tmp = second.next;
        second.next = prev;
        prev = second;
        second = tmp;
    }
    second = prev;

    // Step 3: merge two halves
    ListNode first = head;
    while (second != null) {
        ListNode tmp1 = first.next;
        ListNode tmp2 = second.next;
        first.next = second;
        second.next = tmp1;
        first = tmp1;
        second = tmp2;
    }
}
```

---

## Doubly Linked List

Each node has `prev` and `next` pointers. Needed when you must traverse backward efficiently.

```java
class DLinkedNode {
    int key, val;
    DLinkedNode prev, next;
    DLinkedNode() {}
    DLinkedNode(int key, int val) { this.key = key; this.val = val; }
}
```

Used in LRU Cache — a doubly linked list + hash map combination.

---

## LRU Cache (Combined Data Structure)

The canonical linked list + hash map problem:

```java
class LRUCache {
    private int cap;
    private Map<Integer, DLinkedNode> cache = new HashMap<>();  // key → node

    // Sentinel head/tail — never removed
    private DLinkedNode head = new DLinkedNode();
    private DLinkedNode tail = new DLinkedNode();

    LRUCache(int capacity) {
        this.cap = capacity;
        head.next = tail;
        tail.prev = head;
    }

    private void remove(DLinkedNode node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void insertAtFront(DLinkedNode node) {   // most recently used = front
        node.next = head.next;
        node.prev = head;
        head.next.prev = node;
        head.next = node;
    }

    public int get(int key) {
        if (!cache.containsKey(key)) return -1;
        DLinkedNode node = cache.get(key);
        remove(node);
        insertAtFront(node);   // mark as recently used
        return node.val;
    }

    public void put(int key, int value) {
        if (cache.containsKey(key)) {
            remove(cache.get(key));
        }
        DLinkedNode node = new DLinkedNode(key, value);
        cache.put(key, node);
        insertAtFront(node);

        if (cache.size() > cap) {
            DLinkedNode lru = tail.prev;    // least recently used = back
            remove(lru);
            cache.remove(lru.key);
        }
    }
}
```

---

## Common Mistakes

**Mistake 1: Losing the next pointer before reassigning**
```java
// WRONG — lose the rest of the list
curr.next = prev;
curr = curr.next;   // curr.next is now prev, not the original next!

// RIGHT
ListNode nextNode = curr.next;    // save first
curr.next = prev;
curr = nextNode;
```

**Mistake 2: Forgetting null checks**
```java
// Always check node and node.next before accessing node.next.next
while (fast != null && fast.next != null) {   // both checks needed
    fast = fast.next.next;
}
```

**Mistake 3: Off-by-one in nth from end**
Most problems are cleaner with a dummy head. Add it whenever head might be deleted.

---

## Practice Problems

| Problem | Technique | Complexity |
|---------|-----------|------------|
| Reverse Linked List | Iterative pointer swap | O(n) time, O(1) space |
| Merge Two Sorted Lists | Dummy head | O(n+m) |
| Reorder List | Middle + reverse + merge | O(n) |
| Remove Nth From End | Fast/slow pointers | O(n) |
| Linked List Cycle | Floyd's algorithm | O(n) |
| Find Duplicate Number | Floyd's on array as linked list | O(n) |
| LRU Cache | Doubly linked list + hash map | O(1) all ops |
| Merge K Sorted Lists | Min-heap | O(n log k) |
