---
id: time-based-key-value-store
title: Time Based Key-Value Store
slug: /dsa/problems/time-based-key-value-store
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - binary-search
---

# Time Based Key-Value Store

## Problem

Design a time-stamped key-value store supporting `set(key, value, timestamp)` and `get(key, timestamp)` — get returns the value associated with the largest timestamp ≤ the given timestamp, or `""` if none exists.

## Approach

> **U:** `set` timestamps are strictly increasing per key (guaranteed); `get` returns latest value with timestamp ≤ given; if none exists return ""; keys are strings.
> **M:** "Find largest timestamp ≤ query timestamp" → Binary search on per-key timestamp list; track best valid mid (O(log n) per get)
> **R:** set("foo","bar",1), set("foo","bar2",4); get("foo",3): timestamps=[1,4]; m=0(ts=1)≤3→result=0,l=1; m=1(ts=4)>3→r=0; l>r → `vals[0]="bar"` ✓ · Edge: timestamp before any set → `""` ✓

## Complexity

O(1) set, O(log n) get per key (n = number of set calls for that key).

## Solution

```java
class TimeMap {
    Map<String, List<int[]>> store = new HashMap<>();  // key → list of [timestamp, valueIndex]
    Map<String, List<String>> values = new HashMap<>();

    public void set(String key, String value, int timestamp) {
        store.computeIfAbsent(key, k -> new ArrayList<>()).add(new int[]{timestamp});
        values.computeIfAbsent(key, k -> new ArrayList<>()).add(value);
    }

    public String get(String key, int timestamp) {
        if (!store.containsKey(key)) return "";
        List<int[]> times = store.get(key);
        List<String> vals = values.get(key);
        int l = 0, r = times.size() - 1, result = -1;
        while (l <= r) {
            int m = l + (r - l) / 2;
            if (times.get(m)[0] <= timestamp) { result = m; l = m + 1; }
            else r = m - 1;
        }
        return result == -1 ? "" : vals.get(result);
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Stock Price Fluctuation | Medium | Sorted map to find min/max/latest price — no binary search needed |
| Design Twitter | Medium | Timestamp ordering with heap — not binary search |
| Snapshot Array | Medium | Binary search on per-index snapshot list — same timestamp floor idea |
