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

## Reverse Linked List

> **U:** Singly linked list; return new head (old tail); in-place O(1) extra space; handle null (empty) and single-node lists.
> **M:** "Iterative pointer swap" → Three pointers: prev=null, curr=head; redirect curr.next to prev each step (O(n), O(1) space)
> **R:** Trace `1→2→3→null`: prev=null,curr=1; nxt=2,1.next=null,prev=1,curr=2; nxt=3,2.next=1,prev=2,curr=3; 3.next=2,prev=3 → head=3 ✓ · Edge: null → null ✓; single node → same node ✓

**Problem:** Reverse a singly linked list in-place and return the new head.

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

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reverse Linked List II | Medium | Reverse only the subrange [left, right] — connect back to rest |
| Reverse Nodes in k-Group | Hard | Reverse in chunks of k nodes — check k nodes remain before reversing |
| Palindrome Linked List | Easy | Reverse second half and compare element by element |
| Rotate List | Medium | Rotate by k positions — involves reverse as a sub-step |

---

## Merge Two Sorted Lists

> **U:** Both lists sorted ascending; return head of merged sorted list; modify in-place (don't create new nodes); either list can be null.
> **M:** "Merge two sorted sequences" → Dummy head + compare-and-advance pointer; attach remaining list at end (O(m+n), O(1) space)
> **R:** Trace `1→2→4`, `1→3→4`: attach l1=1; attach l2=1; attach l1=2; attach l2=3; attach l1=4; attach l2=4 → `1→1→2→3→4→4` ✓ · Edge: one list null → return other ✓

**Problem:** Merge two sorted linked lists into one sorted list and return its head. Modify in-place (do not create new nodes).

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

**Complexity:** O(m+n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge K Sorted Lists | Hard | Generalize to k lists — use a min-heap of size k |
| Sort List | Medium | Sort an unsorted linked list — merge sort bottom-up |
| Merge Sorted Array | Easy | Same in-place merge idea but on arrays, not linked lists |

---

## Reorder List

> **U:** Reorder in-place: L0→Ln→L1→Ln-1→...; modify list directly (return void); list has ≥ 1 node; don't create new nodes.
> **M:** "Find middle + reverse + interleave" → Fast/slow pointer for midpoint; reverse second half; merge two halves alternating (O(n), O(1) space)
> **R:** Trace `1→2→3→4→5`: slow=3 (middle); second=4→5 reversed to 5→4; first=1→2→3, merge: 1→5→2→4→3 ✓ · Edge: 2 nodes `1→2` → no reverse needed → unchanged ✓

**Problem:** Reorder list L0→L1→...→Ln in-place as L0→Ln→L1→Ln-1→... without creating new nodes.

**Three steps:** find middle → reverse second half → merge alternating.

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

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reverse Linked List | Easy | Core sub-step used here — reverse second half |
| Palindrome Linked List | Easy | Also splits and reverses second half to compare |
| Merge Two Sorted Lists | Easy | Core sub-step for the interleave phase |

---

## Remove Nth Node From End

> **U:** 1 ≤ n ≤ list length (n is always valid); return head (may change if removing first node — handle with dummy); remove in one pass.
> **M:** "Find position from end without knowing length" → Two-pointer gap of n+1 from dummy (so slow lands on node before target) (O(length), O(1) space)
> **R:** Trace `1→2→3→4→5`, n=2: fast advances n+1=3 steps past dummy → at node 3; advance both: slow→1,fast→4; slow→2,fast→5; slow→3,fast=null; slow.next=slow.next.next → removes 4 → `1→2→3→5` ✓

**Problem:** Remove the nth node from the end of a linked list and return the head. Do it in one pass.

**Pattern:** Two pointers — advance fast pointer n steps ahead. When fast reaches end, slow is at the target.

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

**Complexity:** O(n) time, O(1) space — single pass.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Remove Linked List Elements | Easy | Remove by value not position — single pointer |
| Delete Node in a Linked List | Easy | Only given the node itself to delete — copy value then skip |
| Middle of the Linked List | Easy | Fast/slow pointers — find middle not nth from end |
| Swapping Nodes in a Linked List | Medium | Find kth from start and kth from end — both need two-pointer |

---

## Copy List with Random Pointer

> **U:** Each node has `next` and `random` (can point to any node or null); return head of deep copy; don't modify original; O(n) space with HashMap is acceptable.
> **M:** "Copy graph with arbitrary cross-references" → Two-pass HashMap old→new: first pass create all nodes, second pass wire next and random (O(n) time, O(n) space)
> **R:** 1→2→null, random=[2,null]: pass1: map={1:1',2:2'}; pass2: 1'.next=2',1'.random=2'; 2'.next=null,2'.random=null → deep copy ✓ · Edge: head=null → null ✓

**Problem:** Deep copy a linked list where each node has both a `next` and a `random` pointer. The random pointer can point to any node in the list or null. Return the head of the copied list.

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

**Complexity:** O(n) time, O(n) space for the HashMap.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Clone Graph | Medium | Same two-pass clone pattern — graph nodes not list nodes |
| Copy Binary Tree with Random Pointer | Medium | Tree version — same HashMap approach on tree structure |

---

## Find the Duplicate Number

> **U:** Array of n+1 integers in range [1,n]; exactly one duplicate (may appear multiple times); can't modify array; O(1) extra space required (rules out sort and HashSet).
> **M:** "Duplicate creates cycle in implicit linked list" → Floyd's cycle detection: treat nums[i] as pointer to nums[nums[i]]; cycle entry = duplicate (O(n), O(1) space)
> **R:** nums=[1,3,4,2,2]: phase1: slow=nums[0]=1,fast=nums[nums[0]]=3; slow=3,fast=nums[nums[3]]=nums[2]=4; slow=2,fast=nums[nums[4]]=nums[2]=4 — wait, slow=nums[3]=2,fast=nums[nums[2]]=nums[4]=2 → meet at 2; phase2: slow2=1,slow=2; slow2=nums[1]=3,slow=nums[2]=4; slow2=nums[3]=2,slow=nums[4]=2 → `2` ✓

**Problem:** Given n+1 integers all in [1,n] with exactly one duplicate, find the duplicate without modifying the array and using O(1) extra space.

**Pattern:** Floyd's cycle detection. Array values as "next" pointers — a duplicate creates a cycle.

```java
public int findDuplicate(int[] nums) {
    int slow = nums[0], fast = nums[0];
    // Phase 1: Find intersection inside cycle
    do {
        slow = nums[slow];
        fast = nums[nums[fast]];
    } while (slow != fast);
    // Phase 2: Find entry to cycle (the duplicate)
    int slow2 = nums[0];
    while (slow != slow2) {
        slow = nums[slow];
        slow2 = nums[slow2];
    }
    return slow;
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Linked List Cycle II | Medium | Same Floyd's algorithm — explicitly on a linked list not an array |
| Missing Number | Easy | XOR or Gauss sum — find missing rather than duplicate |
| Find All Duplicates in an Array | Medium | Multiple duplicates — sign-flip O(1) space trick |
| First Missing Positive | Hard | Cyclic sort to find missing — different O(1) trick |

---

## LRU Cache

> **U:** Fixed capacity; get(key) returns val or -1 and counts as recent use; put evicts LRU when at capacity; both ops must be O(1); key/value are ints ≥ 0.
> **M:** "O(1) access + O(1) ordered eviction" → HashMap for O(1) lookup + doubly linked list for O(1) move-to-front and evict-from-tail (O(1) all ops, O(capacity) space)
> **R:** capacity=2: put(1,1)→list:[1]; put(2,2)→list:[2,1]; get(1)=1→list:[1,2]; put(3,3)→evict LRU(2)→list:[3,1]; get(2)=-1 ✓; get(1)=1 ✓

**Problem:** Design a data structure for a Least Recently Used cache with O(1) `get(key)` and `put(key, value)` operations. When capacity is exceeded, evict the least recently used entry.

**Data structure:** Doubly linked list (O(1) removal) + HashMap (O(1) access).

```java
class LRUCache {
    private final int capacity;
    private final Map<Integer, Node> cache = new HashMap<>();
    private final Node head = new Node(0, 0);  // dummy head
    private final Node tail = new Node(0, 0);  // dummy tail

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail; tail.prev = head;
    }

    private void remove(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void insertFront(Node node) {
        node.next = head.next; node.prev = head;
        head.next.prev = node; head.next = node;
    }

    public int get(int key) {
        if (!cache.containsKey(key)) return -1;
        Node node = cache.get(key);
        remove(node); insertFront(node);
        return node.val;
    }

    public void put(int key, int value) {
        if (cache.containsKey(key)) remove(cache.get(key));
        Node node = new Node(key, value);
        cache.put(key, node);
        insertFront(node);
        if (cache.size() > capacity) {
            Node lru = tail.prev;
            remove(lru); cache.remove(lru.key);
        }
    }

    private static class Node {
        int key, val;
        Node prev, next;
        Node(int key, int val) { this.key = key; this.val = val; }
    }
}
```

**Complexity:** O(1) get and put. O(capacity) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| LFU Cache | Hard | Evict least-frequently-used (not least-recently) — requires frequency tracking |
| Design Twitter | Medium | HashMap + heap for most-recent tweets, not LRU ordering |
| All O(1) Data Structure | Hard | O(1) inc/dec/getMax/getMin — doubly linked list + HashMap same idea |

---

## Merge K Sorted Lists (Hard)

> **U:** k lists, each sorted ascending; return head of one merged sorted list; lists can be empty or null; k can be 0; total nodes = n.
> **M:** "K-way merge" → Min-heap of size k; pop min node, push its next; repeat until heap empty (O(n log k) time, O(k) heap space)
> **R:** lists=[1→4→5, 1→3→4, 2→6]: heap=[1(L1),1(L2),2(L3)]; pop 1(L1)→push 4; pop 1(L2)→push 3; pop 2(L3)→push 6; pop 3→push 4; pop 4,4,5,6 → `1→1→2→3→4→4→5→6` ✓

**Problem:** Merge k sorted linked lists into one sorted linked list and return its head.

**Approach:** Min-heap. Push first node of each list. Pop min, push its next.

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

**Complexity:** O(n log k) where n = total nodes, k = number of lists.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Two Sorted Lists | Easy | Two-list version — no heap needed, just two pointers |
| Sort List | Medium | Sort an unsorted linked list — merge sort approach |
| Find Median from Data Stream | Hard | Two-heap approach for streaming median — also processes chunks |
| Kth Smallest Element in a Sorted Matrix | Medium | Min-heap over k sorted rows — same k-way merge idea |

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
