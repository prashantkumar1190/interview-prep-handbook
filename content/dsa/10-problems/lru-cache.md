---
id: lru-cache
title: LRU Cache
slug: /dsa/problems/lru-cache
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - linked-list
---

# LRU Cache

## Problem

Build an `LRUCache` class that holds at most `capacity` key-value pairs. `get(key)` returns the stored value, or -1 if the key is absent. `put(key, value)` adds or updates a pair; if that pushes the cache past capacity, it first drops the pair that was used (read or written) least recently. Both operations should take O(1) time on average.

## Examples

**Example 1**

```input
LRUCache(2); put(1,1); put(2,2); get(1)→1; put(3,3); get(2)→-1; put(4,4); get(1)→-1; get(3)→3; get(4)→4
```

```output
1
-1
-1
3
4
```

Explanation: Key 2 was evicted (LRU) when capacity exceeded

## Constraints

- 1 ≤ capacity ≤ 3000
- 0 ≤ key, value ≤ 10⁴

## Approach

> **U:** Fixed capacity; get(key) returns val or -1 and counts as recent use; put evicts LRU when at capacity; both ops must be O(1); key/value are ints ≥ 0.
> **M:** "O(1) access + O(1) ordered eviction" → HashMap for O(1) lookup + doubly linked list for O(1) move-to-front and evict-from-tail (O(1) all ops, O(capacity) space)
> **R:** capacity=2: put(1,1)→list:[1]; put(2,2)→list:[2,1]; get(1)=1→list:[1,2]; put(3,3)→evict LRU(2)→list:[3,1]; get(2)=-1 ✓; get(1)=1 ✓

**Data structure:** Doubly linked list (O(1) removal) + HashMap (O(1) access).

## Complexity

O(1) get and put. O(capacity) space.

## Solution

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

## Starter code

```java starter
import java.util.*;

class LRUCache {
    // Use LinkedHashMap or doubly-linked list + HashMap

    public LRUCache(int capacity) {

    }

    public int get(int key) {
        return -1;
    }

    public void put(int key, int value) {

    }

    public static void main(String[] args) {
        LRUCache cache = new LRUCache(2);
        cache.put(1, 1); cache.put(2, 2);
        System.out.println(cache.get(1));  // 1
        cache.put(3, 3);
        System.out.println(cache.get(2));  // -1 (evicted)
        cache.put(4, 4);
        System.out.println(cache.get(1));  // -1 (evicted)
        System.out.println(cache.get(3));  // 3
        System.out.println(cache.get(4));  // 4
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| LFU Cache | Hard | Evict least-frequently-used (not least-recently) — requires frequency tracking |
| Design Twitter | Medium | HashMap + heap for most-recent tweets, not LRU ordering |
| All O(1) Data Structure | Hard | O(1) inc/dec/getMax/getMin — doubly linked list + HashMap same idea |
